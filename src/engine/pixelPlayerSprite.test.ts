import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PIXEL_SPRITE_SIZE,
  PIXEL_SPRITE_TEX_SIZE,
  getPixelTemplate,
  rasterizePixelPlayerRGBA,
  resolvePixelSpriteAmbientTint,
  selectPixelSpriteState,
  upscaleSoftPixelSpriteRGBA,
  type PixelSpritePose,
  type PixelSpriteView,
} from './pixelPlayerSprite';

const VIEWS: PixelSpriteView[] = ['front', 'back', 'side'];
const POSES: PixelSpritePose[] = ['idle', 'run1', 'run2', 'kick', 'celebrate', 'dive'];

test('every pixel player template is strictly 28×28 with non-empty silhouette', () => {
  for (const view of VIEWS) {
    for (const pose of POSES) {
      const tpl = getPixelTemplate(view, pose);
      assert.equal(tpl.length, PIXEL_SPRITE_SIZE, `${view}/${pose} must have 28 rows`);
      let filled = 0;
      for (let r = 0; r < tpl.length; r++) {
        assert.equal(
          tpl[r].length,
          PIXEL_SPRITE_SIZE,
          `${view}/${pose} row ${r} must be 28 chars, got ${tpl[r].length}`
        );
        for (const ch of tpl[r]) {
          if (ch !== '.') filled++;
        }
      }
      assert.ok(filled >= 120, `${view}/${pose} silhouette too sparse (${filled} pixels)`);
    }
  }
});

test('rasterizePixelPlayerRGBA produces soft sel-out outline, harmonized kit colors, and no harsh white glare', () => {
  const rgba = rasterizePixelPlayerRGBA('front', 'idle', {
    role: 'outfield',
    jerseyHex: '#E11D48',
    jerseySecondaryHex: '#FFFFFF',
    kitPattern: 'stripes',
    shortsHex: '#0F172A',
    sockHex: '#FFFFFF',
    skinHex: '#F1C27D',
    hairHex: '#241811',
  });
  assert.equal(rgba.length, PIXEL_SPRITE_SIZE * PIXEL_SPRITE_SIZE * 4);

  let opaque = 0;
  let softOutline = 0;
  let hasWarmRedJersey = false;
  let maxChannel = 0;
  let hasHardBlackOutline = false;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];
    if (a === 255) {
      opaque++;
      maxChannel = Math.max(maxChannel, r, g, b);
      if (r === 22 && g === 29 && b === 49) hasHardBlackOutline = true;
      if (r > 140 && g < 110 && b < 130) hasWarmRedJersey = true;
    } else if (a >= 150) {
      softOutline++;
    }
  }
  assert.ok(opaque > 150, `Expected solid player interior (>150 px), got ${opaque}`);
  assert.ok(softOutline > 35, `Expected soft colored sel-out outline (>35 px), got ${softOutline}`);
  assert.equal(hasHardBlackOutline, false, 'Must not draw harsh opaque pure-navy outline');
  assert.ok(maxChannel <= 232, `Expected softened highlights (<=232), got ${maxChannel}`);
  assert.ok(hasWarmRedJersey, 'Expected harmonized kit jersey color in rasterized RGBA buffer');
});

test('upscaleSoftPixelSpriteRGBA produces 56×56 texture with softly eased edges', () => {
  const base = rasterizePixelPlayerRGBA('front', 'run1', {
    role: 'outfield',
    jerseyHex: '#2563EB',
    shortsHex: '#FFFFFF',
    sockHex: '#2563EB',
    skinHex: '#F1C27D',
    hairHex: '#241811',
  });
  const upscaled = upscaleSoftPixelSpriteRGBA(base);
  assert.equal(upscaled.length, PIXEL_SPRITE_TEX_SIZE * PIXEL_SPRITE_TEX_SIZE * 4);

  let softEdgeCount = 0;
  let solidCoreCount = 0;
  const edgeAlphas = new Set<number>();
  for (let i = 3; i < upscaled.length; i += 4) {
    const a = upscaled[i];
    if (a === 255) solidCoreCount++;
    else if (a > 0) {
      softEdgeCount++;
      edgeAlphas.add(a);
    }
  }
  assert.ok(solidCoreCount > 250, 'Upscaled sprite must keep crisp opaque pixel cores');
  assert.ok(softEdgeCount > 120, 'Upscaled sprite must include softly blended outer edge pixels');
  assert.ok(edgeAlphas.size >= 4, `Expected smooth alpha gradation (>=4 levels), got ${edgeAlphas.size}`);
});

test('resolvePixelSpriteAmbientTint adapts sprites to day, dusk, night, rain, and snow lighting', () => {
  const dayClear = resolvePixelSpriteAmbientTint('day', 'clear');
  const dayRain = resolvePixelSpriteAmbientTint('day', 'rain');
  const daySnow = resolvePixelSpriteAmbientTint('day', 'snow');
  const duskClear = resolvePixelSpriteAmbientTint('dusk', 'clear');
  const nightClear = resolvePixelSpriteAmbientTint('night', 'clear');
  const nightRain = resolvePixelSpriteAmbientTint('night', 'rain');

  const distinct = new Set([dayClear, dayRain, daySnow, duskClear, nightClear, nightRain]);
  assert.equal(distinct.size, 6, 'Each lighting/weather state should return a distinct ambient tint');
});

test('rasterizePixelPlayerRGBA produces distinct textures for card, striped kit, and back vs front', () => {
  const frontIdle = rasterizePixelPlayerRGBA('front', 'idle', {
    role: 'outfield',
    jerseyHex: '#2563EB',
    shortsHex: '#FFFFFF',
    sockHex: '#2563EB',
    skinHex: '#F1C27D',
    hairHex: '#1E2438',
  });
  const backIdle = rasterizePixelPlayerRGBA('back', 'idle', {
    role: 'outfield',
    jerseyHex: '#2563EB',
    shortsHex: '#FFFFFF',
    sockHex: '#2563EB',
    skinHex: '#F1C27D',
    hairHex: '#1E2438',
  });
  const refNoCard = rasterizePixelPlayerRGBA('front', 'idle', {
    role: 'referee',
    jerseyHex: '#FACC15',
    shortsHex: '#0F172A',
    sockHex: '#0F172A',
    skinHex: '#F1C27D',
    hairHex: '#1E2438',
    cardColor: null,
  });
  const refRedCard = rasterizePixelPlayerRGBA('front', 'idle', {
    role: 'referee',
    jerseyHex: '#FACC15',
    shortsHex: '#0F172A',
    sockHex: '#0F172A',
    skinHex: '#F1C27D',
    hairHex: '#1E2438',
    cardColor: 'red',
  });

  assert.notDeepEqual(frontIdle, backIdle);
  assert.notDeepEqual(refNoCard, refRedCard);
});

test('selectPixelSpriteState picks front, back, left/right side, and poses accurately', () => {
  // Camera looking north (-Z): toward camera is +Z. Player facing +Z (facing=0) shows front.
  const front = selectPixelSpriteState({
    facingRad: 0,
    camDirX: 0,
    camDirZ: -1,
    speed: 0,
    stridePhase: 0,
    kickTimer: 0,
    diveBlend: 0,
    armsUp: 0,
  });
  assert.equal(front.view, 'front');
  assert.equal(front.pose, 'idle');

  const back = selectPixelSpriteState({
    facingRad: Math.PI,
    camDirX: 0,
    camDirZ: -1,
    speed: 3.5,
    stridePhase: 0.4,
    kickTimer: 0,
    diveBlend: 0,
    armsUp: 0,
  });
  assert.equal(back.view, 'back');
  assert.equal(back.pose, 'run1');

  const sideRight = selectPixelSpriteState({
    facingRad: Math.PI / 2,
    camDirX: 0,
    camDirZ: -1,
    speed: 3.5,
    stridePhase: -0.4,
    kickTimer: 0,
    diveBlend: 0,
    armsUp: 0,
  });
  assert.equal(sideRight.view, 'side');
  assert.equal(sideRight.flipX, false);
  assert.equal(sideRight.pose, 'run2');

  const sideLeft = selectPixelSpriteState({
    facingRad: -Math.PI / 2,
    camDirX: 0,
    camDirZ: -1,
    speed: 1.0,
    stridePhase: 0,
    kickTimer: 0.25,
    diveBlend: 0,
    armsUp: 0,
  });
  assert.equal(sideLeft.view, 'side');
  assert.equal(sideLeft.flipX, true);
  assert.equal(sideLeft.pose, 'kick');

  const dive = selectPixelSpriteState({
    facingRad: 0,
    camDirX: 0,
    camDirZ: -1,
    speed: 0,
    stridePhase: 0,
    kickTimer: 0,
    diveBlend: 0.8,
    armsUp: 0,
  });
  assert.equal(dive.pose, 'dive');
  assert.equal(dive.view, 'side');

  const celebrate = selectPixelSpriteState({
    facingRad: 0,
    camDirX: 0,
    camDirZ: -1,
    speed: 0,
    stridePhase: 0,
    kickTimer: 0,
    diveBlend: 0,
    armsUp: 0.9,
  });
  assert.equal(celebrate.pose, 'celebrate');
});

test('all holistic touchline & stadium crew roles render distinct softened pixel sprites without harsh white glare', () => {
  const base = {
    shortsHex: '#202938',
    sockHex: '#202938',
    skinHex: '#E6CEA0',
    hairHex: '#2B221D',
    trimHex: '#2D3746',
  };

  const roles = [
    { role: 'steward' as const, jerseyHex: '#D47F42' },
    { role: 'camera_op' as const, jerseyHex: '#D68649' },
    { role: 'photographer' as const, jerseyHex: '#CEB24C' },
    { role: 'presenter' as const, jerseyHex: '#2E466C', trimHex: '#E4E2DA' },
    { role: 'ball_kid' as const, jerseyHex: '#2563EB', bibHex: '#92BD5A', trimHex: '#E8E6DE' },
    { role: 'sub' as const, jerseyHex: '#2563EB', bibHex: '#98C456', trimHex: '#2563EB' },
    { role: 'coach' as const, jerseyHex: '#2563EB', trimHex: '#E8E6DE' },
    { role: 'fourth_official' as const, jerseyHex: '#253142', trimHex: '#DFB948', propRaised: true },
  ];

  const buffers = new Map<string, Uint8Array>();
  for (const r of roles) {
    const rgba = rasterizePixelPlayerRGBA('front', 'idle', { ...base, ...r });
    assert.equal(rgba.length, PIXEL_SPRITE_SIZE * PIXEL_SPRITE_SIZE * 4);
    let opaque = 0;
    let softOutline = 0;
    let maxChannel = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] === 255) {
        opaque++;
        maxChannel = Math.max(maxChannel, rgba[i], rgba[i + 1], rgba[i + 2]);
      } else if (rgba[i + 3] >= 150) {
        softOutline++;
      }
    }
    assert.ok(opaque >= 140, `${r.role} must have solid readable interior (got ${opaque})`);
    assert.ok(softOutline >= 35, `${r.role} must have soft sel-out outline (got ${softOutline})`);
    assert.ok(maxChannel <= 232, `${r.role} highlights must stay softened (<=232, got ${maxChannel})`);
    buffers.set(r.role, rgba);
  }

  // Ensure every crew role is visually distinct from every other role
  const roleKeys = Array.from(buffers.keys());
  for (let i = 0; i < roleKeys.length; i++) {
    for (let j = i + 1; j < roleKeys.length; j++) {
      assert.notDeepEqual(
        buffers.get(roleKeys[i]),
        buffers.get(roleKeys[j]),
        `${roleKeys[i]} and ${roleKeys[j]} should render distinct pixel sprites`
      );
    }
  }

  // Orange vs black tactical steward vests must differ
  const orangeSteward = rasterizePixelPlayerRGBA('front', 'idle', { ...base, role: 'steward', jerseyHex: '#D47F42' });
  const blackSteward = rasterizePixelPlayerRGBA('front', 'idle', { ...base, role: 'steward', jerseyHex: '#353E4B' });
  assert.notDeepEqual(orangeSteward, blackSteward, 'Orange and black security stewards must render distinct vests');
});
