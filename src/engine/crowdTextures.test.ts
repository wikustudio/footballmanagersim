import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CROWD_HEAD_TEX_HEIGHT,
  CROWD_HEAD_TEX_WIDTH,
  CROWD_SCARF_TEX_HEIGHT,
  CROWD_SCARF_TEX_WIDTH,
  CROWD_SEAT_TEX_SIZE,
  CROWD_TORSO_TEX_SIZE,
  SOFTENED_CROWD_NEUTRAL_HEX,
  applyCrowdTorsoAtlasUVs,
  rasterizeCrowdHeadRGBA,
  rasterizeCrowdScarfRGBA,
  rasterizeCrowdTorsoRGBA,
  rasterizeStadiumSeatRGBA,
} from './crowdTextures';

function lumaAt(buf: Uint8Array, width: number, x: number, y: number): number {
  const idx = (y * width + x) * 4;
  return 0.299 * buf[idx] + 0.587 * buf[idx + 1] + 0.114 * buf[idx + 2];
}

function stats(buf: Uint8Array): { minL: number; maxL: number; avgL: number; opaqueCount: number } {
  let minL = 255;
  let maxL = 0;
  let sumL = 0;
  let opaqueCount = 0;
  const total = buf.length / 4;
  for (let i = 0; i < total; i++) {
    const r = buf[i * 4];
    const g = buf[i * 4 + 1];
    const b = buf[i * 4 + 2];
    const a = buf[i * 4 + 3];
    if (a === 255) opaqueCount++;
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    if (l < minL) minL = l;
    if (l > maxL) maxL = l;
    sumL += l;
  }
  return { minL, maxL, avgL: sumL / total, opaqueCount };
}

test('crowd torso 2x2 atlas is opaque, bright-neutral, and shades collar, sleeves, and hem', () => {
  const size = CROWD_TORSO_TEX_SIZE;
  const buf = rasterizeCrowdTorsoRGBA(size);
  assert.equal(buf.length, size * size * 4);

  const s = stats(buf);
  assert.equal(s.opaqueCount, size * size);
  assert.ok(s.minL >= 145 && s.maxL <= 250, `Expected softened neutral range, got ${s.minL}..${s.maxL}`);
  assert.ok(s.avgL >= 200 && s.avgL <= 238, `Expected bright base for instanceColor tinting, got ${s.avgL}`);

  // Front (+Z) quadrant top-left: chest center brighter than collar opening & waist hem
  const chest = lumaAt(buf, size, 16, 12);
  const collar = lumaAt(buf, size, 16, 2);
  const hem = lumaAt(buf, size, 16, 30);
  const sleeveSeam = lumaAt(buf, size, 5, 16);
  assert.ok(chest > collar + 30, `Chest (${chest}) should be brighter than collar (${collar})`);
  assert.ok(chest > hem + 25, `Chest (${chest}) should be brighter than waist hem (${hem})`);
  assert.ok(chest > sleeveSeam + 20, `Chest (${chest}) should contrast sleeve seam (${sleeveSeam})`);

  // Top (+Y) quadrant bottom-right: shoulder highlights brighter than center neck opening
  const neckTop = lumaAt(buf, size, 48, 48);
  const shoulderTop = lumaAt(buf, size, 38, 48);
  assert.ok(shoulderTop > neckTop + 35, `Shoulder (${shoulderTop}) should be brighter than neck (${neckTop})`);
});

test('applyCrowdTorsoAtlasUVs remaps all 6 BoxGeometry faces into padded 2x2 quadrants', () => {
  const box = new THREE.BoxGeometry(1, 1, 1);
  applyCrowdTorsoAtlasUVs(box, CROWD_TORSO_TEX_SIZE);
  const uv = box.attributes.uv;
  assert.equal(uv.count, 24);

  for (let face = 0; face < 6; face++) {
    const base = face * 4;
    let minU = 1;
    let maxU = 0;
    let minV = 1;
    let maxV = 0;
    for (let k = 0; k < 4; k++) {
      const u = uv.getX(base + k);
      const v = uv.getY(base + k);
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    assert.ok(minU > 0 && maxU < 1 && minV > 0 && maxV < 1, `Face ${face} must stay padded inside [0,1]`);
    assert.ok(maxU - minU < 0.49 && maxV - minV < 0.49, `Face ${face} must fit inside a single quadrant`);
  }

  // Front (+Z = face 4) sits in top-left quadrant, back (-Z = face 5) sits in top-right quadrant
  assert.ok(uv.getX(4 * 4) < 0.5 && uv.getY(4 * 4) > 0.5);
  assert.ok(uv.getX(5 * 4) > 0.5 && uv.getY(5 * 4) > 0.5);
  box.dispose();
});

test('crowd head equirectangular map separates dark hair crown from bright +Z face skin', () => {
  const buf = rasterizeCrowdHeadRGBA(CROWD_HEAD_TEX_WIDTH, CROWD_HEAD_TEX_HEIGHT);
  assert.equal(buf.length, CROWD_HEAD_TEX_WIDTH * CROWD_HEAD_TEX_HEIGHT * 4);

  const s = stats(buf);
  assert.equal(s.opaqueCount, CROWD_HEAD_TEX_WIDTH * CROWD_HEAD_TEX_HEIGHT);
  assert.ok(s.minL >= 78 && s.maxL <= 250, `Expected softened range, got ${s.minL}..${s.maxL}`);

  // Crown (y=2) and back-of-head hair (u=0.75, y=10) are much darker than front face (u=0.25, y=16)
  const frontFace = lumaAt(buf, CROWD_HEAD_TEX_WIDTH, 16, 16);
  const hairCrown = lumaAt(buf, CROWD_HEAD_TEX_WIDTH, 16, 2);
  const hairBack = lumaAt(buf, CROWD_HEAD_TEX_WIDTH, 48, 10);
  const chin = lumaAt(buf, CROWD_HEAD_TEX_WIDTH, 16, 30);

  assert.ok(frontFace > hairCrown + 95, `Face (${frontFace}) should be brighter than hair crown (${hairCrown})`);
  assert.ok(frontFace > hairBack + 85, `Face (${frontFace}) should be brighter than back hair (${hairBack})`);
  assert.ok(frontFace > chin + 20, `Face (${frontFace}) should be brighter than chin AO (${chin})`);
});

test('crowd scarf woven knit map has distinct stripes, center motif, and fringed ends', () => {
  const buf = rasterizeCrowdScarfRGBA(CROWD_SCARF_TEX_WIDTH, CROWD_SCARF_TEX_HEIGHT);
  assert.equal(buf.length, CROWD_SCARF_TEX_WIDTH * CROWD_SCARF_TEX_HEIGHT * 4);

  const s = stats(buf);
  assert.equal(s.opaqueCount, CROWD_SCARF_TEX_WIDTH * CROWD_SCARF_TEX_HEIGHT);
  assert.ok(s.minL >= 125 && s.maxL <= 250);

  // Mid-height white band vs wide contrasting stripe
  const centerBand = lumaAt(buf, CROWD_SCARF_TEX_WIDTH, 64, 16);
  const wideStripe = lumaAt(buf, CROWD_SCARF_TEX_WIDTH, 44, 16);
  const baseWool = lumaAt(buf, CROWD_SCARF_TEX_WIDTH, 32, 16);
  assert.ok(baseWool > wideStripe + 30, `Base wool (${baseWool}) should contrast bar stripe (${wideStripe})`);
  assert.ok(centerBand > wideStripe + 12, `Center diamond motif (${centerBand}) should stand out over stripe (${wideStripe})`);

  // Left fringed tassel edge alternates light cord & dark gap vertically
  let minFringe = 255;
  let maxFringe = 0;
  for (let y = 0; y < CROWD_SCARF_TEX_HEIGHT; y++) {
    const l = lumaAt(buf, CROWD_SCARF_TEX_WIDTH, 2, y);
    minFringe = Math.min(minFringe, l);
    maxFringe = Math.max(maxFringe, l);
  }
  assert.ok(maxFringe - minFringe >= 45, `Fringe edge should show distinct tassel strands, got delta ${maxFringe - minFringe}`);
});

test('stadium seat molded map stays bright-neutral for all seat patterns and shows rim relief', () => {
  const buf = rasterizeStadiumSeatRGBA(CROWD_SEAT_TEX_SIZE);
  assert.equal(buf.length, CROWD_SEAT_TEX_SIZE * CROWD_SEAT_TEX_SIZE * 4);

  const s = stats(buf);
  assert.equal(s.opaqueCount, CROWD_SEAT_TEX_SIZE * CROWD_SEAT_TEX_SIZE);
  assert.ok(s.minL >= 190 && s.maxL <= 252, `Seat map must stay bright-neutral, got ${s.minL}..${s.maxL}`);
  assert.ok(s.avgL >= 220, `Seat map average luma must preserve seat colors, got ${s.avgL}`);

  const center = lumaAt(buf, CROWD_SEAT_TEX_SIZE, 22, 16);
  const rim = lumaAt(buf, CROWD_SEAT_TEX_SIZE, 1, 16);
  assert.ok(center > rim + 12, `Seat interior (${center}) should shade subtly down to rim (${rim})`);
});

test('softened crowd neutral palette avoids pure black or blinding white', () => {
  for (const hex of SOFTENED_CROWD_NEUTRAL_HEX) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    assert.ok(luma >= 32 && luma <= 232, `Palette swatch ${hex} should stay softened (luma=${luma})`);
  }
});
