import { describe, it, expect } from 'vitest';
import fs from 'fs';
import {
  computeMatchdayAwayTurnoutFactor,
  computeSeatOccupancyProfile,
  computeStadiumArchitecture,
} from '../engine/liveSimVisualEngine';
import {
  CrowdSection,
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
  isSeatOccupied,
  isWorldCupAwayHalfSeat,
} from '../engine/stadiumWebGLCrowd';
import { getHostNation } from '../engine/internationalEngine';
import {
  getWorldCupMatchVenue,
  resolveWorldCupVenueHardware,
} from '../engine/worldCupStadiums';

describe('Matchday Crowd Spread, Dynamic Away Turnout, 3D Campus & World Cup Atmosphere', () => {
  it('fluctuates away-fan turnout realistically across fixtures while staying deterministic', () => {
    const opponents = [
      'SC Freiburg',
      'FC Augsburg',
      'Borussia Dortmund',
      'SV Sandhausen',
      'VfL Bochum',
      'FC Bayern Munich',
      'TSG Hoffenheim',
      'SV Wehen Wiesbaden',
      'Eintracht Frankfurt',
      'SpVgg Greuther Fürth',
      '1. FC Heidenheim',
      'FC St. Pauli',
    ];
    const factors = opponents.map((opp, idx) =>
      computeMatchdayAwayTurnoutFactor(idx + 1, opp, false)
    );

    const minFactor = Math.min(...factors);
    const maxFactor = Math.max(...factors);
    expect(minFactor).toBeLessThan(0.45);
    expect(maxFactor).toBeGreaterThan(0.84);
    expect(maxFactor - minFactor).toBeGreaterThan(0.45);

    // Deterministic for same matchday + opponent
    expect(computeMatchdayAwayTurnoutFactor(3, 'Borussia Dortmund', false)).toBe(
      computeMatchdayAwayTurnoutFactor(3, 'Borussia Dortmund', false)
    );

    // World Cup always has huge dual-nation turnout
    expect(computeMatchdayAwayTurnoutFactor(1, 'Brazil', true)).toBeGreaterThanOrEqual(0.95);
  });

  it('produces visible away-section variance and arena-wide organic crowd spread in 3D seat occupancy', () => {
    const arch = computeStadiumArchitecture(28000, 'continental_bowl');
    const dims = computeStadiumDimensions3D(arch, true);
    const layout = buildStadiumSeatLayout(dims);

    // Compare sparse away trip vs packed away trip at identical total attendance (65%)
    const sparseProfile = computeSeatOccupancyProfile(18200, 28000, true, {
      awayTurnoutFactor: 0.22,
    });
    const packedProfile = computeSeatOccupancyProfile(18200, 28000, true, {
      awayTurnoutFactor: 0.98,
    });

    let sparseAwayCount = 0;
    let packedAwayCount = 0;
    let totalAwaySeats = 0;
    for (let i = 0; i < layout.count; i++) {
      if (layout.section[i] === CrowdSection.AwayEnd) {
        totalAwaySeats++;
        if (isSeatOccupied(layout, i, sparseProfile, 'balanced', false, 11, false)) {
          sparseAwayCount++;
        }
        if (isSeatOccupied(layout, i, packedProfile, 'balanced', false, 11, false)) {
          packedAwayCount++;
        }
      }
    }

    expect(totalAwaySeats).toBeGreaterThan(20);
    expect(packedAwayCount).toBeGreaterThan(sparseAwayCount * 2);

    // Compare arena-wide organic pocket spread across two different matchdays with similar attendance
    const md1Profile = computeSeatOccupancyProfile(16800, 28000, true, { awayTurnoutFactor: 0.6 });
    const md2Profile = computeSeatOccupancyProfile(17100, 28000, true, { awayTurnoutFactor: 0.6 });
    let changedSeats = 0;
    let wingOccupied = 0;
    for (let i = 0; i < layout.count; i++) {
      const occ1 = isSeatOccupied(layout, i, md1Profile, 'balanced', false, 101, false);
      const occ2 = isSeatOccupied(layout, i, md2Profile, 'balanced', false, 307, false);
      if (occ1 !== occ2) changedSeats++;
      if (layout.isWing[i] === 1 && occ1) wingOccupied++;
    }
    expect(changedSeats).toBeGreaterThan(40);
    expect(wingOccupied).toBeGreaterThan(25);
  });

  it('splits World Cup 3D crowds 50/50 between competing nations and assigns distinct venue hardware', () => {
    expect(isWorldCupAwayHalfSeat(-12, CrowdSection.NorthMain)).toBe(false);
    expect(isWorldCupAwayHalfSeat(12, CrowdSection.NorthMain)).toBe(true);
    expect(isWorldCupAwayHalfSeat(-5, CrowdSection.HomeCurva)).toBe(false);
    expect(isWorldCupAwayHalfSeat(-5, CrowdSection.AwayEnd)).toBe(true);

    const wembley = resolveWorldCupVenueHardware('Wembley Stadium', 'continental_bowl', 90000);
    expect(wembley.roofType).toBe('arch_crown');

    const lusail = resolveWorldCupVenueHardware('Lusail Iconic Stadium', 'continental_bowl', 88966);
    expect(lusail.roofType).toBe('floating_ring');
    expect(lusail.floodlightType).toBe('halo_paddles');

    const berlin = getWorldCupMatchVenue(getHostNation(2006), 'final', 2006);
    expect(berlin.roofType).toBeTruthy();
    expect(berlin.floodlightType).toBeTruthy();
    expect(berlin.scoreboardType).toBeTruthy();
  });

  it('wires WebGL2 3D Training Pitch, Commercial HQ L1-L5, and World Cup 3D Showcase cleanly', () => {
    const campusSrc = fs.readFileSync('src/components/ClubCampus3D.tsx', 'utf-8');
    const wcModalSrc = fs.readFileSync('src/components/InternationalTournamentModal.tsx', 'utf-8');
    const wcArenaSrc = fs.readFileSync('src/components/WorldCupLiveMatchArena.tsx', 'utf-8');

    expect(campusSrc).toContain('ClubCampusWebGL3D');
    expect(campusSrc).toContain('campus-tod-toggle-');
    expect(campusSrc).not.toContain('backdrop-blur-md');

    expect(wcModalSrc).toContain('wc-host-stadium-showcase');
    expect(wcModalSrc).toContain('wc-venue-tab-');
    expect(wcModalSrc).toContain('worldCupMode={{');

    expect(wcArenaSrc).toContain('roofType={venue.roofType}');
    expect(wcArenaSrc).toContain('floodlightType={venue.floodlightType}');
    expect(wcArenaSrc).toContain('scoreboardType={venue.scoreboardType}');
    expect(wcArenaSrc).toContain('worldCupMode={{');
    expect(wcArenaSrc).not.toContain('backdrop-blur-xs');
  });
});
