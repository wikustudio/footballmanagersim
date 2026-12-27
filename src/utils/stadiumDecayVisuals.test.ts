import { describe, expect, it } from 'vitest';
import {
  computeStadiumDecayProfile,
  isSeatInClosedDecayBay,
  isSeatMissingDueToDecay,
  isSeatOnClosedBayFrontEdge,
} from '../engine/stadiumDecayVisuals';
import {
  getStadiumConditionAttendanceMultiplier,
  getStadiumConditionUpkeepMultiplier,
} from '../data/gameConstants';
import {
  buildDynastyPulseSummary,
  computeStadiumAgingStep,
  computeStadiumRefurbCostK,
} from '../engine/lateEraEventsEngine';

describe('stadiumDecayVisuals', () => {
  it('shows zero decay and zero closed sections at 30% and above', () => {
    for (const cond of [undefined, 100, 68, 45, 35, 30]) {
      const profile = computeStadiumDecayProfile(cond);
      expect(profile.isDecayed).toBe(false);
      expect(profile.isClosedSections).toBe(false);
      expect(profile.closedSectionCount).toBe(0);
      expect(profile.missingSeatRatio).toBe(0);
      expect(profile.badgeLabel).toBeNull();

      expect(
        isSeatInClosedDecayBay({ sec: 2, x: 20, rowFrac: 0.75, condition: cond, maxAbsX: 40 })
      ).toBe(false);
      expect(
        isSeatOnClosedBayFrontEdge({ sec: 2, x: 20, rowFrac: 0.42, condition: cond, maxAbsX: 40 })
      ).toBe(false);
      expect(
        isSeatMissingDueToDecay({ index: 12, sec: 2, x: 10, z: 20, rowFrac: 0.7, condition: cond })
      ).toBe(false);
    }

    expect(computeStadiumDecayProfile(100).patinaFactor).toBe(0);
    expect(computeStadiumDecayProfile(85).patinaFactor).toBe(0);
    expect(computeStadiumDecayProfile(70).patinaFactor).toBeGreaterThan(0);
    expect(computeStadiumDecayProfile(45).patinaFactor).toBeGreaterThan(
      computeStadiumDecayProfile(70).patinaFactor
    );
    expect(computeStadiumDecayProfile(30).patinaFactor).toBeCloseTo(0.24, 3);
  });

  it('closes 1 bay at 20%-29% and 2 opposite bays plus corner below 20%', () => {
    const p25 = computeStadiumDecayProfile(25);
    expect(p25.isDecayed).toBe(true);
    expect(p25.isClosedSections).toBe(true);
    expect(p25.closedSectionCount).toBe(1);
    expect(p25.badgeLabel).toBe('Closed Sections');
    expect(
      isSeatInClosedDecayBay({ sec: 2, x: 20, rowFrac: 0.75, condition: 25, maxAbsX: 40 })
    ).toBe(true);
    expect(
      isSeatInClosedDecayBay({ sec: 3, x: -20, rowFrac: 0.75, condition: 25, maxAbsX: 40 })
    ).toBe(false);

    const p15 = computeStadiumDecayProfile(15);
    expect(p15.isDecayed).toBe(true);
    expect(p15.closedSectionCount).toBe(2);
    expect(p15.missingSeatRatio).toBeGreaterThan(p25.missingSeatRatio);
    expect(
      isSeatInClosedDecayBay({ sec: 2, x: 20, rowFrac: 0.75, condition: 15, maxAbsX: 40 })
    ).toBe(true);
    expect(
      isSeatInClosedDecayBay({ sec: 3, x: -20, rowFrac: 0.75, condition: 15, maxAbsX: 40 })
    ).toBe(true);
    expect(
      isSeatInClosedDecayBay({ sec: 5, x: 35, rowFrac: 0.55, condition: 15, maxAbsX: 40 })
    ).toBe(true);
    expect(
      isSeatOnClosedBayFrontEdge({ sec: 2, x: 20, rowFrac: 0.34, condition: 15, maxAbsX: 40 })
    ).toBe(true);
  });

  it('produces clustered missing seats below 30% that scale up with severity', () => {
    let missing28 = 0;
    let missing12 = 0;
    for (let i = 0; i < 1200; i++) {
      const sec = i % 4;
      const x = ((i % 40) - 20) * 2.1;
      const z = (Math.floor(i / 40) - 15) * 1.9;
      const rowFrac = (i % 10) / 10;
      if (isSeatMissingDueToDecay({ index: i, sec, x, z, rowFrac, condition: 28 })) missing28++;
      if (isSeatMissingDueToDecay({ index: i, sec, x, z, rowFrac, condition: 12 })) missing12++;
    }
    expect(missing28).toBeGreaterThan(40);
    expect(missing12).toBeGreaterThan(missing28);
  });

  it('extends stadiumCondition floor to 10 across upkeep, attendance, aging, refurb, and pulse summary', () => {
    expect(getStadiumConditionUpkeepMultiplier(85)).toBe(1.0);
    expect(getStadiumConditionUpkeepMultiplier(40)).toBeCloseTo(1.35, 3);
    expect(getStadiumConditionUpkeepMultiplier(10)).toBeCloseTo(1.60, 3);

    expect(getStadiumConditionAttendanceMultiplier(70)).toBe(1.0);
    expect(getStadiumConditionAttendanceMultiplier(40)).toBeCloseTo(0.90, 3);
    expect(getStadiumConditionAttendanceMultiplier(10)).toBeCloseTo(0.65, 3);

    const aged = computeStadiumAgingStep({
      stadium: 50000,
      lastRefurbYear: 2020,
      year: 2045,
      currentCondition: 22,
      tier: 1,
      country: 'GER',
    });
    expect(aged.nextCondition).toBe(19);

    const floorStep = computeStadiumAgingStep({
      stadium: 50000,
      lastRefurbYear: 2020,
      year: 2055,
      currentCondition: 11,
      tier: 1,
      country: 'GER',
    });
    expect(floorStep.nextCondition).toBe(10);

    const costAt15 = computeStadiumRefurbCostK({ stadium: 50000, tier: 1, country: 'GER', condition: 15 });
    const costAt40 = computeStadiumRefurbCostK({ stadium: 50000, tier: 1, country: 'GER', condition: 40 });
    expect(costAt15).toBeGreaterThan(costAt40);

    const pulse = buildDynastyPulseSummary({
      state: {
        club: { id: 1, name: 'Test FC', country: 'GER', tier: 1, stadium: 50000, baseOvr: 84 } as any,
        year: 2045,
        startYear: 2026,
        stadiumCondition: 15,
      } as any,
      tier: 1,
    });
    expect(pulse.stadiumCondition).toBe(15);
    expect(pulse.upkeepSurchargePct).toBeGreaterThan(35);
    expect(pulse.attendanceDragPct).toBeGreaterThan(10);
  });
});
