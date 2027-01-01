/**
 * Sculpted Organic 3D Fan Character Geometries
 *
 * Replaces blocky Minecraft-style `BoxGeometry` and 5-segment polyhedron fans
 * inside the stands, on stadium staircases, across exterior matchday plazas,
 * and along neighborhood sidewalks with smooth, rounded anatomical silhouettes
 * while preserving the exact same GPU `InstancedMesh` draw-call budgets and
 * `FAN_3D_METRICS` scale bounds.
 */

import * as THREE from 'three';

function appendPartGeometry(
  positions: number[],
  normals: number[],
  uvs: number[],
  indices: number[],
  part: THREE.BufferGeometry
): void {
  const posAttr = part.attributes.position;
  const normAttr = part.attributes.normal;
  const uvAttr = part.attributes.uv;
  const baseVertex = positions.length / 3;

  for (let i = 0; i < posAttr.count; i++) {
    positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    if (normAttr) {
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
    } else {
      normals.push(0, 1, 0);
    }
    if (uvAttr) {
      uvs.push(uvAttr.getX(i), uvAttr.getY(i));
    } else {
      uvs.push(0.5, 0.5);
    }
  }

  if (part.index) {
    const idxArr = part.index.array;
    for (let i = 0; i < idxArr.length; i++) {
      indices.push(baseVertex + idxArr[i]);
    }
  } else {
    for (let i = 0; i < posAttr.count; i++) {
      indices.push(baseVertex + i);
    }
  }
}

/**
 * Builds a smooth, rounded anatomical human torso + sloped shoulders + relaxed upper arms
 * with tapered waist and collar neckline, centered at `(0, 0, 0)` within the exact
 * `[width, height, depth]` envelope.
 *
 * UVs map cleanly onto the 2×2 `crowdTextures.torsoTex` atlas:
 * - Front (+Z) hemisphere -> Top-Left front jersey quadrant (`u: 0.03..0.47, v: 0.53..0.97`)
 * - Back  (-Z) hemisphere -> Top-Right back jersey quadrant (`u: 0.53..0.97, v: 0.53..0.97`)
 */
export function createSculptedFanTorsoGeometry(
  width: number,
  height: number,
  depth: number,
  radialSegments = 14
): THREE.BufferGeometry {
  const segs = Math.max(8, radialSegments);
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const halfD = depth * 0.5;

  // Vertical profile from rounded waist hem to smooth collar neckline:
  // [yNorm, rxScale, rzScale, armPinch]
  const rings: ReadonlyArray<readonly [number, number, number, number]> = [
    [-0.96, 0.72, 0.76, 0.00], // rounded waist hem
    [-0.58, 0.80, 0.86, 0.03], // tapered lower waist
    [-0.10, 0.90, 0.96, 0.06], // mid-ribcage + relaxed forearms
    [0.34, 1.00, 1.00, 0.08],  // full chest & upper-arm silhouette
    [0.66, 0.96, 0.88, 0.05],  // rounded deltoid shoulder curve
    [0.86, 0.68, 0.64, 0.00],  // natural trapezius shoulder slope
    [0.98, 0.38, 0.42, 0.00],  // smooth collar neckline ring
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringStride = segs + 1;

  for (let r = 0; r < rings.length; r++) {
    const [yNorm, rxScale, rzScale, armPinch] = rings[r];
    const y = yNorm * halfH;
    // vNorm: 0 at collar top, 1 at waist hem bottom (Canvas 2D style, flipped for Three.js UV)
    const vFromTop = (1 - yNorm) * 0.5;
    const atlasV = 0.97 - vFromTop * 0.44; // maps into top half (0.53..0.97) of 2×2 atlas

    for (let s = 0; s <= segs; s++) {
      const frac = s / segs;
      const theta = frac * Math.PI * 2; // 0 = +X, PI/2 = +Z (front), PI = -X, 3PI/2 = -Z (back)
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Subtle super-ellipse & arm-torso furrow so chest reads naturally rounded while sides suggest relaxed arms
      const armWave = armPinch > 0 ? 1 - armPinch * Math.pow(Math.sin(2 * theta), 2) : 1;
      // Gentle forward chest rounding on +Z side
      const chestForward = sinT > 0 && yNorm > -0.1 && yNorm < 0.7 ? 1 + 0.08 * sinT : 1;

      const px = cosT * halfW * rxScale * armWave;
      const pz = sinT * halfD * rzScale * armWave * chestForward;
      positions.push(px, y, pz);

      // Map +Z front into left tile [0.03..0.47] and -Z back into right tile [0.53..0.97]
      const xFrac = Math.max(0, Math.min(1, (cosT + 1) * 0.5));
      const atlasU = sinT >= 0 ? 0.03 + xFrac * 0.44 : 0.53 + (1 - xFrac) * 0.44;
      uvs.push(atlasU, atlasV);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * ringStride + s;
      const b = a + 1;
      const c = (r + 1) * ringStride + s;
      const d = c + 1;

      // Winding order ensures outward-facing normals around +Y axis
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Single shared bottom cap pole (-halfH) and top neck cap pole (+halfH) for manifold outward normals
  const botPoleIdx = positions.length / 3;
  positions.push(0, -halfH, 0);
  uvs.push(0.25, 0.53);
  for (let s = 0; s < segs; s++) {
    indices.push(botPoleIdx, s, s + 1);
  }

  const topPoleIdx = positions.length / 3;
  const topRingStart = (rings.length - 1) * ringStride;
  positions.push(0, halfH, 0);
  uvs.push(0.25, 0.97);
  for (let s = 0; s < segs; s++) {
    indices.push(topRingStart + s, topPoleIdx, topRingStart + s + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth, gently ovoid human head with subtle jawline taper and clean
 * equirectangular UVs matching `crowdTextures.headTex` (hair crown, hairline,
 * soft front face facing `+Z`, ears, and chin AO).
 */
export function createSculptedFanHeadGeometry(
  radius: number,
  widthSegments = 12,
  heightSegments = 10
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, Math.max(8, widthSegments), Math.max(6, heightSegments));
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const yNorm = radius > 0 ? y / radius : 0;
    // Slight cranial elongation & subtle cheek/jaw taper below equator
    const jawTaper = yNorm < 0 ? 1 - Math.abs(yNorm) * 0.14 : 1 + yNorm * 0.02;
    x = x * 0.94 * jawTaper;
    y = y * 1.06;
    z = z * 0.97 * (yNorm < -0.25 && z > 0 ? 0.96 : 1.0);

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted paired human trousers/legs (two distinct tapered rounded leg
 * cylinders joined by a compact rounded hip/pelvis cap and subtle shoe bases)
 * merged into ONE single `BufferGeometry` so exterior plaza walkers, staircase
 * walkers, and sidewalk pedestrians never look like Minecraft blocks.
 */
export function createSculptedFanLegsGeometry(
  width: number,
  height: number,
  depth: number,
  radialSegments = 8
): THREE.BufferGeometry {
  const segs = Math.max(6, radialSegments);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const legH = height * 0.86;
  const legTopR = Math.min(width * 0.24, depth * 0.42);
  const legBotR = legTopR * 0.72;
  const legOffsetX = width * 0.24;
  const strideOffsetZ = depth * 0.16;

  // Left leg (slightly forward)
  const leftLeg = new THREE.CylinderGeometry(legTopR, legBotR, legH, segs, 1);
  leftLeg.rotateX(-0.08);
  leftLeg.translate(-legOffsetX, -height * 0.07, strideOffsetZ);
  appendPartGeometry(positions, normals, uvs, indices, leftLeg);
  leftLeg.dispose();

  // Right leg (slightly back)
  const rightLeg = new THREE.CylinderGeometry(legTopR, legBotR, legH, segs, 1);
  rightLeg.rotateX(0.08);
  rightLeg.translate(legOffsetX, -height * 0.07, -strideOffsetZ);
  appendPartGeometry(positions, normals, uvs, indices, rightLeg);
  rightLeg.dispose();

  // Rounded hip/pelvis cap joining the tops of both legs smoothly under the jacket hem
  const hipGeo = new THREE.SphereGeometry(1, segs, 5);
  hipGeo.scale(width * 0.46, height * 0.22, depth * 0.44);
  hipGeo.translate(0, height * 0.34, 0);
  appendPartGeometry(positions, normals, uvs, indices, hipGeo);
  hipGeo.dispose();

  // Subtle rounded shoe caps at base of each foot
  for (const side of [-1, 1]) {
    const shoe = new THREE.SphereGeometry(1, 6, 4);
    shoe.scale(legBotR * 1.05, height * 0.09, depth * 0.36);
    shoe.translate(
      side * legOffsetX,
      -height * 0.45,
      (side < 0 ? strideOffsetZ : -strideOffsetZ) + depth * 0.09
    );
    appendPartGeometry(positions, normals, uvs, indices, shoe);
    shoe.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  merged.setIndex(indices);
  return merged;
}

/**
 * Builds a softly arched, natural woven fabric fan scarf (curved across X with
 * subtle drape sag & rounded depth) replacing the flat rectangular scarf plank.
 */
export function createSculptedFanScarfGeometry(
  width: number,
  height: number,
  depth: number,
  widthSegments = 6
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth, Math.max(4, widthSegments), 2, 1);
  const pos = geo.attributes.position;
  const halfW = Math.max(0.001, width * 0.5);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const xNorm = x / halfW; // -1..1
    const arch = (1 - xNorm * xNorm) * height * 0.34;
    const tipTaper = 1 - Math.abs(xNorm) * 0.14;
    y = y * tipTaper + arch;
    z = z + Math.sin(xNorm * Math.PI) * depth * 0.25;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
