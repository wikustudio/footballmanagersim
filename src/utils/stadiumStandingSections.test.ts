import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  classifySeatToStandSection,
  computeSectionSeatConversionCostK,
  createAllSeatedSectionMap,
  createAllStandingSectionMap,
  getAvailableStandSections,
  getDefaultSectionSeatingForNewClub,
  isSeatOnAnyStandingSection,
  resolveSectionSeatingMap,
  serializeStandingSectionsKey,
  summarizeStandingSections,
} from '../engine/stadiumStandingSections';
import { computeStadiumArchitecture } from '../engine/liveSimVisualEngine';
import {
  CrowdSection,
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
} from '../engine/stadiumWebGLCrowd';

test('new grassroots lower-tier small grounds start as complete all-standing stadiums', () => {
  const grassroots = getDefaultSectionSeatingForNewClub('ENG', 6, 4500, false);
  assert.deepEqual(grassroots, createAllStandingSectionMap());

  const bigClub = getDefaultSectionSeatingForNewClub('ENG', 1, 60000, false);
  assert.deepEqual(bigClub, createAllSeatedSectionMap());

  const gerTier1 = getDefaultSectionSeatingForNewClub('GER', 1, 52000, true);
  assert.equal(gerTier1.home_end, 'standing');
  assert.equal(gerTier1.north, 'seated');
  assert.equal(gerTier1.south, 'seated');
  assert.equal(gerTier1.east_end, 'seated');
  assert.equal(gerTier1.corners, 'seated');
});

test('legacy saves without stadiumSectionSeating remain backward compatible', () => {
  const mapOn = resolveSectionSeatingMap(undefined, true, 'GER');
  assert.equal(mapOn.home_end, 'standing');
  assert.equal(mapOn.north, 'seated');
  assert.equal(mapOn.south, 'seated');

  const mapOff = resolveSectionSeatingMap(undefined, false, 'GER');
  assert.equal(mapOff.home_end, 'seated');
  assert.equal(mapOff.north, 'seated');
});

test('section-by-section conversion updates only the targeted stand across rectangular and oval bowls', () => {
  const styles: Array<{ style: 'english_box' | 'continental_bowl' | 'olympic_track'; cap: number }> = [
    { style: 'english_box', cap: 18000 },
    { style: 'continental_bowl', cap: 42000 },
    { style: 'olympic_track', cap: 35000 },
  ];

  for (const cfg of styles) {
    const arch = computeStadiumArchitecture(cfg.cap, cfg.style);
    const dims = computeStadiumDimensions3D(arch, false);
    const layout = buildStadiumSeatLayout(dims);
    const allStanding = createAllStandingSectionMap();
    const southSeated = { ...allStanding, south: 'seated' as const };

    let southSeatedCount = 0;
    let standingCount = 0;

    for (let i = 0; i < layout.count; i++) {
      const stand = classifySeatToStandSection(
        layout.section[i] as CrowdSection,
        layout.x[i],
        layout.z[i],
        dims,
        layout.inHomeStandingTerrace[i] === 1
      );
      const isStandingAll = isSeatOnAnyStandingSection(
        layout.section[i] as CrowdSection,
        stand,
        layout.inHomeStandingTerrace[i] === 1,
        allStanding,
        false
      );
      assert.equal(isStandingAll, true, `All-standing should hide every seat in ${cfg.style}`);

      const isStandingAfterSouth = isSeatOnAnyStandingSection(
        layout.section[i] as CrowdSection,
        stand,
        layout.inHomeStandingTerrace[i] === 1,
        southSeated,
        false
      );
      if (stand === 'south') {
        assert.equal(isStandingAfterSouth, false, `South seat should be seated in ${cfg.style}`);
        southSeatedCount++;
      } else {
        assert.equal(isStandingAfterSouth, true, `Non-south stand ${stand} must stay standing in ${cfg.style}`);
        standingCount++;
      }
    }

    assert.ok(southSeatedCount > 20, `Expected south stand seats in ${cfg.style}`);
    assert.ok(standingCount > 50, `Expected remaining standing terrace seats in ${cfg.style}`);
  }
});

test('conversion costs scale sensibly by tier and summary tracks comfort yield bonus', () => {
  const lowCost = computeSectionSeatConversionCostK('south', 4000, 6, 1.0);
  const midCost = computeSectionSeatConversionCostK('south', 18000, 3, 1.0);
  const topCost = computeSectionSeatConversionCostK('south', 60000, 1, 1.0);
  assert.ok(lowCost < midCost);
  assert.ok(midCost < topCost);

  const arch = computeStadiumArchitecture(22000, 'english_box');
  const dims = computeStadiumDimensions3D(arch, false);
  const available = getAvailableStandSections(dims);

  const allStandSummary = summarizeStandingSections(createAllStandingSectionMap(), available);
  assert.equal(allStandSummary.isAllStanding, true);
  assert.equal(allStandSummary.comfortTicketBonusPct, 0);

  const allSeatSummary = summarizeStandingSections(createAllSeatedSectionMap(), available);
  assert.equal(allSeatSummary.isAllSeater, true);
  assert.equal(allSeatSummary.comfortTicketBonusPct, 8);

  const partial = { ...createAllStandingSectionMap(), south: 'seated' as const };
  const partialSummary = summarizeStandingSections(partial, available);
  assert.equal(partialSummary.isAllStanding, false);
  assert.equal(partialSummary.isAllSeater, false);
  assert.equal(partialSummary.seatedCount, 1);
  assert.equal(serializeStandingSectionsKey(partial), 'home_end,north,east_end,corners');
});
