import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  DUSSELDORF_CONFETTI_PALETTE,
  PIXELATED_AWAY_PALETTE,
  STADIUM_SEAT_PATTERN_OPTIONS,
  ULTRAS_STANDING_METRICS,
  buildPixelatedClubPalette,
  computeStandingFanMetrics,
  getStadiumSeatPatternMeta,
  isStandingSectionSeat,
  normalizeStadiumSeatPattern,
  resolveSeatPatternToneIndex,
} from '../engine/stadiumSeatPatternEngine';
import {
  CrowdSection,
  FAN_3D_METRICS,
  PLAYER_3D_METRICS,
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
} from '../engine/stadiumWebGLCrowd';
import { computeStadiumArchitecture } from '../engine/liveSimVisualEngine';

describe('Stadium Seat Layout Patterns (Classic, Pixelated Mosaic, Düsseldorf Confetti) & Ultras Safe-Standing Terrace', () => {
  it('normalizes valid seat patterns and falls back safely to classic on invalid inputs', () => {
    expect(normalizeStadiumSeatPattern('classic')).toBe('classic');
    expect(normalizeStadiumSeatPattern('pixelated')).toBe('pixelated');
    expect(normalizeStadiumSeatPattern('confetti')).toBe('confetti');
    expect(normalizeStadiumSeatPattern(undefined)).toBe('classic');
    expect(normalizeStadiumSeatPattern('unknown_pattern')).toBe('classic');
    expect(STADIUM_SEAT_PATTERN_OPTIONS.map((o) => o.id)).toEqual([
      'classic',
      'pixelated',
      'confetti',
    ]);
    expect(getStadiumSeatPatternMeta('confetti').shortName).toBe('Confetti');
    expect(getStadiumSeatPatternMeta('pixelated').shortName).toBe('Pixel');
  });

  it('builds a distinct 6-tone pixelated club mosaic palette for any primary/secondary pair', () => {
    const redPalette = buildPixelatedClubPalette('#DC2626', '#1E293B');
    const bluePalette = buildPixelatedClubPalette('#2563EB', '#FFFFFF');

    expect(redPalette).toHaveLength(6);
    expect(bluePalette).toHaveLength(6);
    for (const hex of [...redPalette, ...bluePalette]) {
      expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    }
    // Distinct tones (not collapsed to a single flat swatch)
    expect(new Set(redPalette).size).toBeGreaterThanOrEqual(5);
    expect(new Set(bluePalette).size).toBeGreaterThanOrEqual(5);
    expect(redPalette[1]).not.toBe(bluePalette[1]);
  });

  it('distributes Düsseldorf confetti seating across all 8 vibrant colors deterministically', () => {
    const arch = computeStadiumArchitecture(54000, 'continental_bowl');
    const dims = computeStadiumDimensions3D(arch, false);
    const layout = buildStadiumSeatLayout(dims);

    expect(layout.rowFrac.length).toBe(layout.count);

    const bucketCounts = new Array<number>(DUSSELDORF_CONFETTI_PALETTE.length).fill(0);
    for (let i = 0; i < layout.count; i++) {
      const idx = resolveSeatPatternToneIndex(
        'confetti',
        layout.section[i] as CrowdSection,
        layout.seatBlock[i],
        layout.rowFrac[i],
        layout.x[i],
        layout.z[i],
        i
      );
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(DUSSELDORF_CONFETTI_PALETTE.length);
      bucketCounts[idx]++;

      // Pure deterministic check
      const repeat = resolveSeatPatternToneIndex(
        'confetti',
        layout.section[i] as CrowdSection,
        layout.seatBlock[i],
        layout.rowFrac[i],
        layout.x[i],
        layout.z[i],
        i
      );
      expect(repeat).toBe(idx);
    }

    // Every one of the 8 confetti colors must appear visibly across the stadium bowl
    for (const c of bucketCounts) {
      expect(c).toBeGreaterThan(layout.count * 0.04);
    }
  });

  it('produces a genuine vertical pixelated gradient from lower to upper tiers and slate mosaic in AwayEnd', () => {
    const arch = computeStadiumArchitecture(50000, 'english_box');
    const dims = computeStadiumDimensions3D(arch, false);
    const layout = buildStadiumSeatLayout(dims);

    let lowerDeepCount = 0;
    let lowerTotal = 0;
    let upperLightCount = 0;
    let upperTotal = 0;
    const awayBuckets = new Set<number>();

    for (let i = 0; i < layout.count; i++) {
      const sec = layout.section[i] as CrowdSection;
      const rf = layout.rowFrac[i];
      const idx = resolveSeatPatternToneIndex(
        'pixelated',
        sec,
        layout.seatBlock[i],
        rf,
        layout.x[i],
        layout.z[i],
        i
      );

      if (sec === CrowdSection.AwayEnd) {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(PIXELATED_AWAY_PALETTE.length);
        awayBuckets.add(idx);
      } else if (rf < 0.3) {
        lowerTotal++;
        if (idx === 0 || idx === 1) lowerDeepCount++;
      } else if (rf > 0.75) {
        upperTotal++;
        if (idx === 4 || idx === 5) upperLightCount++;
      }
    }

    expect(lowerTotal).toBeGreaterThan(50);
    expect(upperTotal).toBeGreaterThan(50);
    // Lower tier leans deep/core club tones (> 50%), upper tier leans light/chalk mosaic (> 40%)
    expect(lowerDeepCount / lowerTotal).toBeGreaterThan(0.5);
    expect(upperLightCount / upperTotal).toBeGreaterThan(0.4);
    expect(awayBuckets.size).toBeGreaterThanOrEqual(3);
  });

  it('applies Ultras Safe-Standing exclusively to HomeCurva with calibrated taller standing fans', () => {
    expect(isStandingSectionSeat(CrowdSection.HomeCurva, true)).toBe(true);
    expect(isStandingSectionSeat(CrowdSection.HomeCurva, false)).toBe(false);
    expect(isStandingSectionSeat(CrowdSection.NorthMain, true)).toBe(false);
    expect(isStandingSectionSeat(CrowdSection.SouthMain, true)).toBe(false);
    expect(isStandingSectionSeat(CrowdSection.AwayEnd, true)).toBe(false);
    expect(isStandingSectionSeat(CrowdSection.CornerHome, true)).toBe(false);

    const standing = computeStandingFanMetrics(CrowdSection.HomeCurva, true);
    const seated = computeStandingFanMetrics(CrowdSection.NorthMain, true);

    expect(standing.isStanding).toBe(true);
    expect(seated.isStanding).toBe(false);
    expect(standing.torsoOffsetY).toBeGreaterThan(seated.torsoOffsetY);
    expect(standing.headOffsetY).toBeGreaterThan(seated.headOffsetY);
    expect(standing.torsoScaleY).toBeGreaterThan(1);
    expect(standing.hopMultiplier).toBeGreaterThan(1.2);
    // Standing spectators must still stay strictly shorter than 11v11 pitch athletes
    expect(ULTRAS_STANDING_METRICS.standingHeight).toBeGreaterThan(FAN_3D_METRICS.seatedHeight);
    expect(ULTRAS_STANDING_METRICS.standingHeight).toBeLessThan(PLAYER_3D_METRICS.totalHeight);
  });

  it('wires zero-teardown seat pattern & standing terrace updates cleanly across builder, WebGL3D, Dock & App', () => {
    const builderSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
    const webglSrc = fs.readFileSync('src/components/StadiumWebGL3D.tsx', 'utf-8');
    const dockSrc = fs.readFileSync('src/components/StadiumConfiguratorDock.tsx', 'utf-8');
    const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');

    expect(builderSrc).toContain('updateSeatAppearance');
    expect(builderSrc).toContain('ultrasStandingGroup');
    expect(webglSrc).toContain('rig.updateSeatAppearance(');
    expect(webglSrc).toContain("data-seat-pattern");
    expect(webglSrc).toContain("data-ultras-standing");
    // Must not force WebGL context teardown when switching seat pattern or standing section
    const structuralKeyMatch = webglSrc.match(/const structuralKey = \[[\s\S]*?\]\.join\(/);
    expect(structuralKeyMatch).toBeTruthy();
    expect(structuralKeyMatch?.[0]).not.toContain('stadiumSeatPattern');
    expect(structuralKeyMatch?.[0]).not.toContain('ultrasStandingSection');

    expect(dockSrc).toContain('infra-seat-pattern-btn-');
    expect(dockSrc).toContain('infra-ultras-standing-toggle');
    expect(dockSrc).toContain('Standing Active');
    expect(dockSrc).not.toContain('Stehplatz');
    expect(dockSrc).not.toContain('Düsseldorf');
    expect(appSrc).toContain('stadiumSeatPattern: normalizeStadiumSeatPattern');
    expect(appSrc).toContain('ultrasStandingSection: Boolean(state.ultrasStandingSection)');

    // Prevent double-stacked steel rails when Ultras First policy and Standing Terrace are both enabled
    expect(builderSrc).toContain('policyUltrasRails');
    expect(builderSrc).toContain('policyRails.visible = !currentUltrasStanding');
    // Oval track bowl standing terrace must match full HomeCurva angular span and South height taper
    expect(builderSrc).toContain('const arcStart = Math.PI - 0.86;');
    expect(builderSrc).toContain('const arcEnd = Math.PI + 0.86;');
  });

  it('uses clean generic labels without Düsseldorf or Stehplatz wording in user-facing pattern metadata', () => {
    for (const opt of STADIUM_SEAT_PATTERN_OPTIONS) {
      expect(opt.name).not.toMatch(/düsseldorf|dusseldorf|stehplatz/i);
      expect(opt.shortName).not.toMatch(/düsseldorf|dusseldorf|stehplatz/i);
      expect(opt.desc).not.toMatch(/düsseldorf|dusseldorf|stehplatz/i);
    }
  });

  it('keeps lower-tier Ultras standing section compact and expands it monotonically as the club climbs tiers', () => {
    const arch = computeStadiumArchitecture(15500, 'english_box');
    const dims = computeStadiumDimensions3D(arch, false);

    const standingCountAtTier = (tier: number) => {
      const layout = buildStadiumSeatLayout(dims, tier, false);
      let standing = 0;
      for (let i = 0; i < layout.count; i++) {
        if (isStandingSectionSeat(layout.section[i] as CrowdSection, true)) {
          standing++;
        }
      }
      return standing;
    };

    const t11 = standingCountAtTier(11);
    const t8 = standingCountAtTier(8);
    const t5 = standingCountAtTier(5);
    const t3 = standingCountAtTier(3);
    const t1 = standingCountAtTier(1);

    expect(t11).toBeGreaterThan(0);
    expect(t11).toBeLessThan(t8);
    expect(t8).toBeLessThan(t5);
    expect(t5).toBeLessThan(t3);
    expect(t3).toBeLessThan(t1);
    expect(t11).toBeLessThan(t1 * 0.25);
  });
});


