import * as THREE from 'three';

export interface MipLevelDimension {
  width: number;
  height: number;
}

/**
 * Computes the exact WebGL2 mipmap pyramid dimensions from base `(width, height)`
 * down to `(1, 1)` using `Math.max(1, Math.floor(prev / 2))` per axis.
 */
export function computeMipChainDimensions(
  width: number,
  height: number
): MipLevelDimension[] {
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));
  const dims: MipLevelDimension[] = [{ width: safeW, height: safeH }];
  let w = safeW;
  let h = safeH;
  while (w > 1 || h > 1) {
    w = Math.max(1, Math.floor(w / 2));
    h = Math.max(1, Math.floor(h / 2));
    dims.push({ width: w, height: h });
  }
  return dims;
}

/**
 * Generates an explicit sRGB canvas mipmap chain via HTML5 2D `drawImage` downsampling.
 *
 * Why this matters:
 * WebGL2 `gl.generateMipmap` on `SRGB8_ALPHA8` textures (especially NPOT dimensions such as
 * 1024x680 or 1024x640) suffers from a driver/ANGLE/SwiftShader double-sRGB darkening bug where
 * mip levels >= 1 are written as linear bytes into an sRGB texture and decoded a second time on
 * sample—causing the pitch to noticeably darken/shift color whenever the user zooms out.
 * Supplying pre-downsampled sRGB canvas mipmaps bypasses `gl.generateMipmap` completely while
 * preserving smooth trilinear + anisotropic filtering on pitch lines at every zoom level.
 */
export function buildSrgbCanvasMipmaps(
  baseCanvas: HTMLCanvasElement
): HTMLCanvasElement[] {
  if (typeof document === 'undefined') return [];
  const dims = computeMipChainDimensions(baseCanvas.width, baseCanvas.height);
  if (dims.length <= 1) return [baseCanvas];

  const chain: HTMLCanvasElement[] = [baseCanvas];
  let prev: HTMLCanvasElement = baseCanvas;

  for (let i = 1; i < dims.length; i++) {
    const { width, height } = dims[i];
    const mip = document.createElement('canvas');
    mip.width = width;
    mip.height = height;
    const ctx = mip.getContext('2d');
    if (!ctx) {
      return [];
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(prev, 0, 0, width, height);
    chain.push(mip);
    prev = mip;
  }

  return chain;
}

/**
 * Attaches color-stable sRGB canvas mipmaps to a `THREE.CanvasTexture` and disables
 * WebGL `gl.generateMipmap` so zooming in and out never shifts pitch/turf brightness or hue.
 */
export function applyColorStableSrgbMipmaps(
  texture: THREE.CanvasTexture,
  baseCanvas: HTMLCanvasElement
): THREE.CanvasTexture {
  texture.colorSpace = THREE.SRGBColorSpace;
  const mipmaps = buildSrgbCanvasMipmaps(baseCanvas);
  texture.generateMipmaps = false;
  if (mipmaps.length > 0) {
    texture.mipmaps = mipmaps as unknown as THREE.Texture['mipmaps'];
    texture.minFilter = THREE.LinearMipmapLinearFilter;
  } else {
    texture.minFilter = THREE.LinearFilter;
  }
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
