import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStadiumDimensions3D } from './stadiumWebGLCrowd';
import { computeStadiumArchitecture } from './liveSimVisualEngine';
import {
  resolveExteriorAmenityTier,
  computeExteriorWalkerCount,
  buildStadiumExteriorPlan,
  evaluateExteriorWalkerPose,
  isPointBlockedByExteriorAmenities,
  ExteriorWalkerPose,
} from './stadiumExteriorAmenities';

const makeDims = (
  capacity: number,
  style: 'english_box' | 'olympic_track' | 'continental_bowl' = 'english_box'
) => {
  const arch = computeStadiumArchitecture(capacity, style);
  return computeStadiumDimensions3D(arch, false);
};

test('Exterior amenity tier scales cleanly from grassroots to colossus stadiums', () => {
  const grassrootsDims = makeDims(2200, 'english_box');
  const regionalDims = makeDims(11000, 'english_box');
  const proDims = makeDims(32000, 'continental_bowl');
  const colossusDims = makeDims(74667, 'olympic_track');

  assert.equal(resolveExteriorAmenityTier(grassrootsDims, 2200, 7), 'grassroots');
  assert.equal(resolveExteriorAmenityTier(regionalDims, 11000, 3), 'regional');
  assert.equal(resolveExteriorAmenityTier(proDims, 32000, 1), 'professional');
  assert.equal(resolveExteriorAmenityTier(colossusDims, 74667, 1), 'colossus');

  const gPlan = buildStadiumExteriorPlan({ dims: grassrootsDims, capacity: 2200, clubTier: 7 });
  const rPlan = buildStadiumExteriorPlan({ dims: regionalDims, capacity: 11000, clubTier: 3 });
  const pPlan = buildStadiumExteriorPlan({ dims: proDims, capacity: 32000, clubTier: 1 });
  const cPlan = buildStadiumExteriorPlan({ dims: colossusDims, capacity: 74667, clubTier: 1 });

  assert.ok(gPlan.maxWalkers < rPlan.maxWalkers);
  assert.ok(rPlan.maxWalkers < pPlan.maxWalkers);
  assert.ok(pPlan.maxWalkers < cPlan.maxWalkers);
  assert.ok(gPlan.amenities.length < pPlan.amenities.length);
  assert.ok(pPlan.amenities.length < cPlan.amenities.length);

  assert.ok(gPlan.amenities.some((a) => a.kind === 'clubhouse'));
  assert.ok(gPlan.amenities.some((a) => a.kind === 'snack_van'));
  assert.ok(cPlan.amenities.some((a) => a.kind === 'megastore'));
  assert.ok(cPlan.amenities.some((a) => a.kind === 'fan_plaza_fountain'));
  assert.ok(cPlan.amenities.some((a) => a.kind === 'transit_station'));

  for (const [label, plan] of [
    ['grassroots', gPlan],
    ['regional', rPlan],
    ['professional', pPlan],
    ['colossus', cPlan],
  ] as const) {
    assert.ok(
      plan.amenities.some((a) => a.kind === 'team_bus_home'),
      `${label}: missing team_bus_home`
    );
    assert.ok(
      plan.amenities.some((a) => a.kind === 'team_bus_away'),
      `${label}: missing team_bus_away`
    );
  }
});

test('Walking fan count drops strictly to 0 in Venue emptyBowl mode and scales monotonically with occupancy', () => {
  assert.equal(
    computeExteriorWalkerCount({
      maxWalkers: 140,
      occPct: 95,
      emptyBowl: true,
      isMatchdayActive: false,
    }),
    0
  );
  assert.equal(
    computeExteriorWalkerCount({
      maxWalkers: 140,
      occPct: 95,
      emptyBowl: true,
      isMatchdayActive: true,
    }),
    0
  );
  assert.equal(
    computeExteriorWalkerCount({
      maxWalkers: 96,
      occPct: 80,
      emptyBowl: false,
      isMatchdayActive: true,
      isStadiumBan: true,
    }),
    0
  );

  const emptyish = computeExteriorWalkerCount({
    maxWalkers: 100,
    occPct: 5,
    emptyBowl: false,
    isMatchdayActive: true,
  });
  const quarter = computeExteriorWalkerCount({
    maxWalkers: 100,
    occPct: 25,
    emptyBowl: false,
    isMatchdayActive: true,
  });
  const half = computeExteriorWalkerCount({
    maxWalkers: 100,
    occPct: 50,
    emptyBowl: false,
    isMatchdayActive: true,
  });
  const sellout = computeExteriorWalkerCount({
    maxWalkers: 100,
    occPct: 98,
    emptyBowl: false,
    isMatchdayActive: true,
  });

  assert.ok(emptyish > 0 && emptyish < quarter);
  assert.ok(quarter < half);
  assert.ok(half < sellout);
  assert.ok(sellout >= 95);
});

test('Exterior amenities and walking fans stay strictly outside stadium walls across oval and rectangular layouts', () => {
  const configs = [
    { dims: makeDims(74667, 'olympic_track'), capacity: 74667, tier: 2 },
    { dims: makeDims(42000, 'continental_bowl'), capacity: 42000, tier: 1 },
    { dims: makeDims(14000, 'english_box'), capacity: 14000, tier: 3 },
    { dims: makeDims(2800, 'english_box'), capacity: 2800, tier: 8 },
  ];

  const pose: ExteriorWalkerPose = { x: 0, z: 0, yaw: 0, bobY: 0, strideSwing: 0 };

  for (const cfg of configs) {
    const plan = buildStadiumExteriorPlan({
      dims: cfg.dims,
      capacity: cfg.capacity,
      clubTier: cfg.tier,
    });
    const { shellRx, shellRz } = plan.footprint;

    for (const a of plan.amenities) {
      const normDist = Math.hypot(a.x / shellRx, a.z / shellRz);
      assert.ok(
        normDist > 1.04,
        `Amenity ${a.id} (${a.kind}) at (${a.x}, ${a.z}) clipped inside shell (${shellRx}, ${shellRz})`
      );
      assert.equal(isPointBlockedByExteriorAmenities(a.x, a.z, plan.amenities), true);
    }

    for (const w of plan.walkers) {
      for (const tSec of [0, 3.5, 14.2]) {
        evaluateExteriorWalkerPose(w, plan.footprint, tSec, pose);
        assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.z) && Number.isFinite(pose.yaw));
        const radialNorm = Math.hypot(pose.x / shellRx, pose.z / shellRz);
        assert.ok(
          radialNorm >= 1.01,
          `Walker ${w.id} (${w.mode}) at t=${tSec} clipped stadium wall (norm=${radialNorm.toFixed(3)})`
        );
      }
    }

    const planAgain = buildStadiumExteriorPlan({
      dims: cfg.dims,
      capacity: cfg.capacity,
      clubTier: cfg.tier,
    });
    assert.deepEqual(plan.amenities, planAgain.amenities);
  }
});

test('Major exterior amenities have zero pairwise overlap and stay inside the paved plaza apron across all tiers', () => {
  const configs = [
    { name: 'grassroots-box', dims: makeDims(2800, 'english_box'), capacity: 2800, tier: 8 },
    { name: 'regional-box', dims: makeDims(14000, 'english_box'), capacity: 14000, tier: 3 },
    { name: 'pro-bowl', dims: makeDims(36000, 'continental_bowl'), capacity: 36000, tier: 1 },
    { name: 'colossus-oval', dims: makeDims(74667, 'olympic_track'), capacity: 74667, tier: 2 },
    { name: 'colossus-box', dims: makeDims(68000, 'english_box'), capacity: 68000, tier: 1 },
  ];

  const bodyRadius: Record<string, number> = {
    clubhouse: 2.3,
    megastore: 2.8,
    food_kiosk: 1.9,
    snack_van: 1.8,
    ticket_booth: 1.3,
    turnstile_gate: 1.8,
    fan_plaza_fountain: 2.5,
    fan_stage_screen: 2.0,
    team_bus_home: 2.3,
    team_bus_away: 2.3,
    transit_station: 3.4,
    parking_lot: 4.0,
    bike_rack: 1.4,
  };

  for (const cfg of configs) {
    const plan = buildStadiumExteriorPlan({
      dims: cfg.dims,
      capacity: cfg.capacity,
      clubTier: cfg.tier,
    });
    const major = plan.amenities.filter((a) => a.kind !== 'lamp_post' && a.kind !== 'plaza_flagpole');

    for (let i = 0; i < major.length; i++) {
      const a = major[i];
      const plazaNorm = plan.footprint.isOval
        ? Math.hypot(a.x / plan.footprint.plazaRx, a.z / plan.footprint.plazaRz)
        : Math.max(Math.abs(a.x) / plan.footprint.plazaRx, Math.abs(a.z) / plan.footprint.plazaRz);
      assert.ok(
        plazaNorm <= 0.94,
        `${cfg.name}: ${a.id} (${a.kind}) overhangs plaza edge (plazaNorm=${plazaNorm.toFixed(3)})`
      );

      for (let j = i + 1; j < major.length; j++) {
        const b = major[j];
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        const minDist = (bodyRadius[a.kind] ?? 1.5) * a.scale + (bodyRadius[b.kind] ?? 1.5) * b.scale;
        assert.ok(
          dist >= minDist,
          `${cfg.name}: ${a.id} and ${b.id} overlap (dist=${dist.toFixed(2)} < minDist=${minDist.toFixed(2)})`
        );
      }
    }
  }
});

test('Every stadium generates flush exterior wall entrances scaled by tier with clear South-Center OB bay', () => {
  const cases = [
    { name: 'grassroots', dims: makeDims(2400, 'english_box'), capacity: 2400, tier: 8, isBombonera: false, minEntrances: 2 },
    { name: 'regional', dims: makeDims(14000, 'english_box'), capacity: 14000, tier: 3, isBombonera: false, minEntrances: 4 },
    { name: 'pro-bowl', dims: makeDims(36000, 'continental_bowl'), capacity: 36000, tier: 1, isBombonera: false, minEntrances: 6 },
    { name: 'colossus-oval', dims: makeDims(74667, 'olympic_track'), capacity: 74667, tier: 1, isBombonera: false, minEntrances: 8 },
    {
      name: 'bombonera',
      dims: computeStadiumDimensions3D(computeStadiumArchitecture(54000, 'english_box'), true),
      capacity: 54000,
      tier: 1,
      isBombonera: true,
      minEntrances: 6,
    },
  ];

  for (const c of cases) {
    const plan = buildStadiumExteriorPlan({
      dims: c.dims,
      capacity: c.capacity,
      clubTier: c.tier,
      hasBottomStand: c.dims.hasBottomStand,
      isBombonera: c.isBombonera,
    });

    assert.ok(
      plan.entrances.length >= c.minEntrances,
      `${c.name}: expected >= ${c.minEntrances} wall entrances, got ${plan.entrances.length}`
    );

    for (const ent of plan.entrances) {
      assert.ok(Number.isFinite(ent.x) && Number.isFinite(ent.z) && Number.isFinite(ent.rotY));
      assert.ok(ent.width > 0 && ent.height > 1.0 && ent.depth > 0.5);
      // South entrances must leave South-Center OB broadcast bay (|x| < 2.2) completely clear
      if (ent.side === 'south') {
        assert.ok(
          Math.abs(ent.x) >= 2.5,
          `${c.name}: south entrance ${ent.id} at x=${ent.x} intrudes on South-Center OB bay`
        );
      }
      // Outward normal check: (sin(rotY), cos(rotY)) must point outward from stadium center (dot > 0)
      const dot = ent.x * Math.sin(ent.rotY) + ent.z * Math.cos(ent.rotY);
      assert.ok(
        dot > 0,
        `${c.name}: entrance ${ent.id} is not facing outward from stadium wall (dot=${dot.toFixed(2)})`
      );
    }
  }
});

