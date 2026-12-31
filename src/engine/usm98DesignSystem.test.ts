import test from 'node:test';
import assert from 'node:assert/strict';
import {
  USM98_PALETTE,
  getUsm98ArchitecturalRampBytes,
  resolveUsm98RoofDeckTint,
  weatherUsm98Pigment,
  createUsm98TarmacCanvas,
  createUsm98BrickCanvas,
  createUsm98TurfCanvas,
} from './usm98DesignSystem';

test('USM98 architectural ramp provides smooth multi-step shading without harsh 2-step cel banding', () => {
  const bytes = getUsm98ArchitecturalRampBytes();
  assert.equal(bytes.length, 8 * 4, 'Expected 8 RGBA texels for smooth architectural ramp');
  // Strictly monotonic brightness from warm shadow to crisp highlight
  for (let i = 1; i < 8; i++) {
    assert.ok(bytes[i * 4] > bytes[(i - 1) * 4], 'Ramp brightness must increase smoothly');
  }
  assert.ok(bytes[0] >= 120 && bytes[0] <= 155, 'Shadows should stay readable and warm');
  assert.equal(bytes[7 * 4], 255, 'Peak sunlit texel should hit full white');
});

test('USM98 roof deck tint keeps silver-white roofs crisp in Day and naturally shifted at Dusk/Night', () => {
  const day = resolveUsm98RoofDeckTint('day');
  const dusk = resolveUsm98RoofDeckTint('dusk');
  const night = resolveUsm98RoofDeckTint('night');

  assert.equal(day.color, '#FFFFFF');
  assert.ok(day.emissiveIntensity >= 0.05 && day.emissiveIntensity <= 0.15);
  assert.notEqual(dusk.color, day.color);
  assert.notEqual(night.color, day.color);
});

test('USM98 weatherUsm98Pigment desaturates raw primary hexes while preserving club hue identity', () => {
  const blue = weatherUsm98Pigment('#0000FF');
  const red = weatherUsm98Pigment('#FF0000');
  const yellow = weatherUsm98Pigment('#FACC15');
  const fallback = weatherUsm98Pigment('not-a-color');

  assert.match(blue, /^#[0-9a-f]{6}$/i);
  assert.match(red, /^#[0-9a-f]{6}$/i);
  assert.match(yellow, /^#[0-9a-f]{6}$/i);
  assert.equal(fallback, USM98_PALETTE.concreteWall);

  // Blue remains blue-dominant, red remains red-dominant, and neither is pure neon 0/255
  const br = parseInt(blue.slice(1, 3), 16);
  const bb = parseInt(blue.slice(5, 7), 16);
  assert.ok(bb > br && br > 20 && bb < 245, `Expected weathered slate blue, got ${blue}`);

  const rr = parseInt(red.slice(1, 3), 16);
  const rb = parseInt(red.slice(5, 7), 16);
  assert.ok(rr > rb && rb > 20 && rr < 245, `Expected weathered brick red, got ${red}`);
});

test('USM98 palette uses warm sunlit architectural tones and canvas generators fail safely in Node', () => {
  assert.match(USM98_PALETTE.roofSilverLight, /^#[0-9A-F]{6}$/i);
  assert.match(USM98_PALETTE.brickRed, /^#[0-9A-F]{6}$/i);
  assert.match(USM98_PALETTE.tarmacBase, /^#[0-9A-F]{6}$/i);
  assert.equal(createUsm98TarmacCanvas(), null);
  assert.equal(createUsm98BrickCanvas(), null);
  assert.equal(createUsm98TurfCanvas(), null);
});
