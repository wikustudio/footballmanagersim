import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStandingsZoneMap,
  getStandingsZoneLegendItems,
  resolveOverviewStandingsRowZoneStyle,
  resolveStandingsRowPresentation,
} from './standingsEngine';

const makeRows = (count: number, overrides: Record<number, { name: string; isReserve?: boolean }> = {}) =>
  Array.from({ length: count }, (_, idx) => ({
    name: overrides[idx]?.name ?? `Club ${idx + 1}`,
    isReserve: overrides[idx]?.isReserve ?? false,
  }));

test('Tier 1 Top-5 UEFA (GER) assigns champion, champions_league, euro_quali, neutral, and relegation zones', () => {
  const rows = makeRows(18);
  const zones = computeStandingsZoneMap({ rows, tier: 1, country: 'GER', maxTier: 6 });

  assert.equal(zones.get(0), 'champion');
  assert.equal(zones.get(1), 'champions_league');
  assert.equal(zones.get(2), 'champions_league');
  assert.equal(zones.get(3), 'champions_league');
  assert.equal(zones.get(4), 'euro_quali');
  assert.equal(zones.get(5), 'euro_quali');
  assert.equal(zones.get(6), 'euro_quali');
  assert.equal(zones.get(7), undefined);
  assert.equal(zones.get(14), undefined);
  assert.equal(zones.get(15), 'relegation');
  assert.equal(zones.get(16), 'relegation');
  assert.equal(zones.get(17), 'relegation');

  const legend = getStandingsZoneLegendItems({ tier: 1, country: 'GER', maxTier: 6, compact: true });
  assert.deepEqual(
    legend.map((i) => i.key),
    ['champion', 'champions_league', 'euro_quali', 'relegation']
  );
});

test('Tier 1 non-Top-5 UEFA (POL) merges CL into Champion spot and colors European spots & relegation', () => {
  const rows = makeRows(18);
  const zones = computeStandingsZoneMap({ rows, tier: 1, country: 'POL', maxTier: 3 });

  assert.equal(zones.get(0), 'champion');
  assert.equal(zones.get(1), 'euro_quali');
  assert.equal(zones.get(5), 'euro_quali');
  assert.equal(zones.get(6), undefined);
  assert.equal(zones.get(15), 'relegation');
  assert.equal(zones.get(17), 'relegation');

  const legend = getStandingsZoneLegendItems({ tier: 1, country: 'POL', maxTier: 3, compact: true });
  assert.deepEqual(
    legend.map((i) => i.key),
    ['champion', 'euro_quali', 'relegation']
  );
});

test('Tier 1 single-tier country omits relegation zone where not applicable', () => {
  const rows = makeRows(18);
  const walZones = computeStandingsZoneMap({ rows, tier: 1, country: 'WAL', maxTier: 1 });
  assert.equal(walZones.get(0), 'champion');
  assert.equal(walZones.get(1), 'euro_quali');
  assert.equal(walZones.get(15), undefined);
  assert.equal(walZones.get(17), undefined);

  const walLegend = getStandingsZoneLegendItems({ tier: 1, country: 'WAL', maxTier: 1, compact: false });
  assert.equal(
    walLegend.some((i) => i.key === 'relegation'),
    false
  );

  const usaZones = computeStandingsZoneMap({ rows, tier: 1, country: 'USA', maxTier: 1 });
  assert.equal(usaZones.get(0), 'champion');
  assert.equal(usaZones.get(3), 'champions_league');
  assert.equal(usaZones.get(6), 'euro_quali');
  assert.equal(usaZones.get(17), undefined);
});

test('Lower tiers color promotion, playoff (1 or 4 spots), reserve skips, and relegation only above pyramid floor', () => {
  // England Tier 2 (of 5): 2 auto promo, 4 playoff (3rd-6th), 3 relegation
  const engTier2 = computeStandingsZoneMap({ rows: makeRows(18), tier: 2, country: 'ENG', maxTier: 5 });
  assert.equal(engTier2.get(0), 'auto_promo');
  assert.equal(engTier2.get(1), 'auto_promo');
  assert.equal(engTier2.get(2), 'playoff');
  assert.equal(engTier2.get(5), 'playoff');
  assert.equal(engTier2.get(6), undefined);
  assert.equal(engTier2.get(15), 'relegation');
  assert.equal(engTier2.get(17), 'relegation');

  // Poland Tier 2 (of 3) with a barred reserve team in 1st: #2 and #3 inherit auto_promo, #4 inherits playoff
  const polRows = makeRows(18, { 0: { name: 'Legia II', isReserve: true } });
  const polTier2 = computeStandingsZoneMap({
    rows: polRows,
    tier: 2,
    country: 'POL',
    maxTier: 3,
    canPromoteReserve: (name) => !name.includes('II'),
  });
  assert.equal(polTier2.get(0), undefined);
  assert.equal(polTier2.get(1), 'auto_promo');
  assert.equal(polTier2.get(2), 'auto_promo');
  assert.equal(polTier2.get(3), 'playoff');
  assert.equal(polTier2.get(4), undefined);
  assert.equal(polTier2.get(15), 'relegation');

  // Bottom tier (England Tier 5 of 5): Promotion + Playoff, NO Relegation
  const engBottom = computeStandingsZoneMap({ rows: makeRows(18), tier: 5, country: 'ENG', maxTier: 5 });
  assert.equal(engBottom.get(0), 'auto_promo');
  assert.equal(engBottom.get(2), 'playoff');
  assert.equal(engBottom.get(5), 'playoff');
  assert.equal(engBottom.get(15), undefined);
  assert.equal(engBottom.get(17), undefined);

  const bottomLegend = getStandingsZoneLegendItems({ tier: 5, country: 'ENG', maxTier: 5, compact: true });
  assert.deepEqual(
    bottomLegend.map((i) => i.key),
    ['auto_promo', 'playoff']
  );
});

test('Overview and Full Table row styles distinguish champion gold vs CL blue vs Europe sky vs relegation rose', () => {
  const champOverview = resolveOverviewStandingsRowZoneStyle({ status: 'champion', isUser: false, country: 'GER' });
  const clOverview = resolveOverviewStandingsRowZoneStyle({ status: 'champions_league', isUser: false, country: 'GER' });
  const euroOverview = resolveOverviewStandingsRowZoneStyle({ status: 'euro_quali', isUser: false, country: 'GER' });
  const relOverview = resolveOverviewStandingsRowZoneStyle({ status: 'relegation', isUser: false, country: 'GER' });
  const userInCl = resolveOverviewStandingsRowZoneStyle({ status: 'champions_league', isUser: true, country: 'GER' });

  assert.match(champOverview.rowClass, /border-l-amber-500/);
  assert.match(clOverview.rowClass, /border-l-blue-600/);
  assert.match(euroOverview.rowClass, /border-l-sky-500/);
  assert.match(relOverview.rowClass, /border-l-rose-500/);
  assert.match(userInCl.rowClass, /bg-\[#18191F\]/);
  assert.match(userInCl.rowClass, /border-l-blue-400/);

  const clFull = resolveStandingsRowPresentation({
    status: 'champions_league',
    cannotPromote: false,
    isUser: false,
    isRival: false,
    rowIndex: 1,
    legendLabels: {
      champTooltip: 'Champ',
      primaryTooltip: 'CL',
      secondaryTooltip: 'Euro',
      relegation: 'Rel',
    },
  });
  assert.match(clFull.consequenceBorder, /border-l-blue-600/);
});
