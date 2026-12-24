import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  applyColorStableSrgbMipmaps,
  computeMipChainDimensions,
} from './srgbCanvasMipmaps';

test('computeMipChainDimensions generates complete WebGL2 mip pyramid down to 1x1', () => {
  const pitchDims = computeMipChainDimensions(1024, 680);
  assert.equal(pitchDims.length, Math.floor(Math.log2(1024)) + 1);
  assert.deepEqual(pitchDims[0], { width: 1024, height: 680 });
  assert.deepEqual(pitchDims[1], { width: 512, height: 340 });
  assert.deepEqual(pitchDims[2], { width: 256, height: 170 });
  assert.deepEqual(pitchDims[3], { width: 128, height: 85 });
  assert.deepEqual(pitchDims[4], { width: 64, height: 42 });
  assert.deepEqual(pitchDims[pitchDims.length - 1], { width: 1, height: 1 });

  const trainingDims = computeMipChainDimensions(1024, 640);
  assert.equal(trainingDims.length, 11);
  assert.deepEqual(trainingDims[0], { width: 1024, height: 640 });
  assert.deepEqual(trainingDims[trainingDims.length - 1], { width: 1, height: 1 });

  const tinyDims = computeMipChainDimensions(1, 1);
  assert.deepEqual(tinyDims, [{ width: 1, height: 1 }]);
});

test('applyColorStableSrgbMipmaps disables WebGL generateMipmaps and sets SRGBColorSpace', () => {
  const fakeCanvas = { width: 1024, height: 680 } as HTMLCanvasElement;
  const tex = new THREE.CanvasTexture(fakeCanvas);
  applyColorStableSrgbMipmaps(tex, fakeCanvas);

  assert.equal(tex.colorSpace, THREE.SRGBColorSpace);
  assert.equal(tex.generateMipmaps, false);
  assert.equal(tex.magFilter, THREE.LinearFilter);
  // In headless Node (no DOM document), safely falls back to LinearFilter instead of gl.generateMipmap
  assert.equal(tex.minFilter, THREE.LinearFilter);
});

test('3D stadium pitch, running track, campus pitch, and ground overlays prevent zoom-dependent color shift and depth bleed', () => {
  const stadiumSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/engine/stadiumWebGLBuilder.ts'),
    'utf8'
  );
  const surroundingsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/engine/stadiumSurroundings3D.ts'),
    'utf8'
  );
  const campusSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/engine/campusWebGLBuilder.ts'),
    'utf8'
  );

  // Color-stable linear-light mipmaps & fog-free pitch rendering
  assert.match(stadiumSrc, /applyColorStableSrgbMipmaps\(tex,\s*canvas\)/);
  assert.match(
    stadiumSrc,
    /new THREE\.MeshBasicMaterial\(\{\s*map:\s*pitchTex,\s*fog:\s*false\s*\}\)/
  );
  assert.match(campusSrc, /applyColorStableSrgbMipmaps\(tex,\s*canvas\)/);
  assert.match(
    campusSrc,
    /new THREE\.MeshBasicMaterial\(\{\s*map:\s*pitchTex,\s*fog:\s*false\s*\}\)/
  );

  // Under-stadium ground contact shadow must NEVER use polygonOffset (slope bias pulls it through
  // the pitch at wide orthographic zoom or far perspective distance) and must leave the pitch core clear.
  const contactShadowBlock = surroundingsSrc.match(
    /const contactShadowMat = trackMat\([\s\S]*?\n\s*\);/
  );
  assert.ok(contactShadowBlock, 'contactShadowMat definition should exist');
  assert.doesNotMatch(contactShadowBlock[0], /polygonOffset/);
  assert.match(
    surroundingsSrc,
    /createSoftRadialShadowTexture[\s\S]*?addColorStop\(0\.0,\s*'rgba\(9,\s*15,\s*28,\s*0\.0\)'\)/
  );

  // Zero slope-dependent polygonOffsetFactor on all horizontal ground/pitch decals
  for (const [label, src] of [
    ['stadiumWebGLBuilder.ts', stadiumSrc],
    ['stadiumSurroundings3D.ts', surroundingsSrc],
    ['campusWebGLBuilder.ts', campusSrc],
  ] as const) {
    const matches = src.match(/polygonOffsetFactor\s*:\s*[^,\n]+/g) || [];
    for (const m of matches) {
      assert.match(
        m,
        /polygonOffsetFactor\s*:\s*0\b/,
        `${label} must not use non-zero slope bias (${m}) that shifts depth with camera zoom`
      );
    }
  }
});
