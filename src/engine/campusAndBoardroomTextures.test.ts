import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMPUS_SOFT_PALETTE,
  rasterizeClubFlagRGBA,
  rasterizeDirectorHeadRGBA,
  rasterizeLimestonePlazaRGBA,
  rasterizeSolarPanelRGBA,
  rasterizeUpholsteryRGBA,
  rasterizeWaterRippleRGBA,
  rasterizeWoodGrainRGBA,
  rasterizeWovenNetRGBA,
  rasterizeWovenRugRGBA,
} from './campusAndBoardroomTextures';

test('woven net rasterizer produces translucent cords with empty cells for goal and fence styles', () => {
  const goal = rasterizeWovenNetRGBA(64, 'goal');
  assert.equal(goal.length, 64 * 64 * 4);
  let opaqueGoal = 0;
  let clearGoal = 0;
  for (let i = 3; i < goal.length; i += 4) {
    if (goal[i] > 120) opaqueGoal++;
    else if (goal[i] === 0) clearGoal++;
  }
  assert.ok(opaqueGoal > 400 && clearGoal > 1800, `goal net ratio off: ${opaqueGoal}/${clearGoal}`);

  const fence = rasterizeWovenNetRGBA(64, 'fence');
  assert.equal(fence.length, 64 * 64 * 4);
  let opaqueFence = 0;
  let clearFence = 0;
  for (let i = 3; i < fence.length; i += 4) {
    if (fence[i] > 120) opaqueFence++;
    else if (fence[i] === 0) clearFence++;
  }
  assert.ok(opaqueFence > 350 && clearFence > 2000, `fence net ratio off: ${opaqueFence}/${clearFence}`);
});

test('limestone plaza, solar panel, and water ripple rasterizers produce varied opaque textures', () => {
  const plaza = rasterizeLimestonePlazaRGBA(128);
  const solar = rasterizeSolarPanelRGBA(128);
  const water = rasterizeWaterRippleRGBA(128);
  for (const buf of [plaza, solar, water]) {
    assert.equal(buf.length, 128 * 128 * 4);
    let minLuma = 255;
    let maxLuma = 0;
    for (let i = 0; i < buf.length; i += 4) {
      assert.equal(buf[i + 3], 255);
      const l = (buf[i] + buf[i + 1] + buf[i + 2]) / 3;
      if (l < minLuma) minLuma = l;
      if (l > maxLuma) maxLuma = l;
    }
    assert.ok(maxLuma - minLuma > 35, `expected rich tonal variation, got ${maxLuma - minLuma}`);
  }
});

test('wood grain variants produce distinct tonal textures including executive herringbone', () => {
  const simple = rasterizeWoodGrainRGBA(128, 'simple');
  const modern = rasterizeWoodGrainRGBA(128, 'modern');
  const exec = rasterizeWoodGrainRGBA(128, 'executive');
  const walnut = rasterizeWoodGrainRGBA(128, 'table_walnut');

  const avgR = (b: Uint8Array) => {
    let s = 0;
    for (let i = 0; i < b.length; i += 4) s += b[i];
    return s / (b.length / 4);
  };
  assert.ok(avgR(simple) > avgR(walnut) + 50, 'pine floor should be brighter than walnut table');
  assert.ok(avgR(modern) > avgR(exec) + 20, 'pale ash should be brighter than executive oak');
  assert.ok(avgR(exec) > avgR(walnut) + 30, 'executive parquet should be brighter than walnut table');
});

test('club flag, woven rug, upholstery, and director head rasterizers honor club colors and soft tones', () => {
  const flag = rasterizeClubFlagRGBA(64, 32, '#B91C1C', '#EAE6DD');
  assert.equal(flag.length, 64 * 32 * 4);
  // Top stripe should lean red, middle band should be brighter off-white
  const topR = flag[(4 * 64 + 24) * 4];
  const topG = flag[(4 * 64 + 24) * 4 + 1];
  const midG = flag[(16 * 64 + 24) * 4 + 1];
  assert.ok(topR > topG + 50 && midG > 190);

  const rugExec = rasterizeWovenRugRGBA(128, 'executive', '#991B1B');
  const rugMod = rasterizeWovenRugRGBA(128, 'modern', '#1D4ED8');
  assert.equal(rugExec.length, 128 * 128 * 4);
  assert.equal(rugMod.length, 128 * 128 * 4);
  assert.ok(rugExec[(2 * 128 + 64) * 4] > rugExec[(2 * 128 + 64) * 4 + 2] + 35, 'executive rug border reflects club red');

  const leather = rasterizeUpholsteryRGBA(64, '#2C3645');
  assert.equal(leather.length, 64 * 64 * 4);
  assert.equal(leather[3], 255);

  const head = rasterizeDirectorHeadRGBA(64, 32, '#3D2C22', CAMPUS_SOFT_PALETTE.skinTones[0]);
  assert.equal(head.length, 64 * 32 * 4);
  // Crown (y=2) must be darker hair than cheek/forehead center (y=18, x=16)
  const crownLuma = head[(2 * 64 + 16) * 4];
  const faceLuma = head[(18 * 64 + 16) * 4];
  assert.ok(faceLuma > crownLuma + 80, `hair crown (${crownLuma}) should be darker than face (${faceLuma})`);
});
