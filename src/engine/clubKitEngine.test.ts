import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURATED_SPONSOR_PRESETS,
  KIT_COLLAR_PRESETS,
  KIT_PATTERN_PRESETS,
  KIT_PROVIDER_PRESETS,
  computeColorContrastRatio,
  createDefaultClubKit,
  hasKitClash,
  normalizeClubKit,
  pickContrastingTone,
  randomizeClubKitVariant,
  renderKitPatternToCanvas,
  resolveKitProviderDisplay,
  resolveKitProviderId,
  resolveKitSponsorDisplay,
  sanitizeKitHex,
  suggestNonClashingAwayKit,
} from './clubKitEngine';

test('resolveKitSponsorDisplay handles none, club_sponsor, preset, custom, and legacy showSponsor kits', () => {
  const base = createDefaultClubKit('#DC2626').home;

  const synced = resolveKitSponsorDisplay({ ...base, sponsorMode: 'club_sponsor' }, 'Alpen Air', 'Bavaria München');
  assert.equal(synced.visible, true);
  assert.equal(synced.label, 'ALPEN AIR');

  const preset = resolveKitSponsorDisplay(
    { ...base, sponsorMode: 'preset', sponsorText: CURATED_SPONSOR_PRESETS[1].name, sponsorStyle: 'boxed' },
    'Alpen Air',
    'Bavaria München'
  );
  assert.equal(preset.visible, true);
  assert.equal(preset.label, 'VOLTIX');
  assert.equal(preset.style, 'boxed');

  const custom = resolveKitSponsorDisplay(
    { ...base, sponsorMode: 'custom', sponsorText: '  Fly   Munich  ', sponsorStyle: 'italic' },
    undefined,
    'Bavaria München'
  );
  assert.equal(custom.visible, true);
  assert.equal(custom.label, 'FLY   MUNICH');
  assert.equal(custom.style, 'italic');

  const none = resolveKitSponsorDisplay({ ...base, sponsorMode: 'none' }, 'Alpen Air', 'Bavaria München');
  assert.equal(none.visible, false);
  assert.equal(none.label, '');

  const legacyOff = resolveKitSponsorDisplay(
    { ...base, sponsorMode: undefined, showSponsor: false },
    'Alpen Air',
    'Bavaria München'
  );
  assert.equal(legacyOff.visible, false);
});

test('sanitizeKitHex normalizes 3-digit, 6-digit, missing hash, and invalid strings safely', () => {
  assert.equal(sanitizeKitHex('dc2626'), '#DC2626');
  assert.equal(sanitizeKitHex('#0af'), '#00AAFF');
  assert.equal(sanitizeKitHex('  #1d4ed8  '), '#1D4ED8');
  assert.equal(sanitizeKitHex('not-a-color', '#059669'), '#059669');
  assert.equal(sanitizeKitHex(undefined, 'bad-fallback'), '#1D4ED8');
});

test('createDefaultClubKit derives non-clashing Home and Away kits for dark, saturated, and light clubs', () => {
  const clubColors = ['#DC2626', '#1D4ED8', '#F8FAFC', '#111827', '#FACC15', '#059669'];
  for (const hex of clubColors) {
    const kit = createDefaultClubKit(hex);
    assert.equal(kit.home.primaryColor, hex);
    assert.equal(
      hasKitClash(kit.home, kit.away),
      false,
      `Default Home & Away kits must not clash for club color ${hex}`
    );
    assert.ok(
      computeColorContrastRatio(kit.home.primaryColor, kit.away.primaryColor) >= 1.65,
      `Expected clean contrast between Home and Away for ${hex}`
    );
  }
});

test('hasKitClash flags nearly identical primary colors and suggestNonClashingAwayKit resolves it', () => {
  const base = createDefaultClubKit('#DC2626');
  const clashingAway = { ...base.away, primaryColor: '#CC1F1F' };
  assert.equal(hasKitClash(base.home, clashingAway), true);

  const fixedAway = suggestNonClashingAwayKit(base.home);
  assert.equal(hasKitClash(base.home, fixedAway), false);
});

test('normalizeClubKit safely hydrates legacy/partial saves and invalid pattern/collar values', () => {
  const hydrated = normalizeClubKit(
    {
      home: {
        pattern: 'invalid_pattern' as never,
        collar: 'invalid_collar' as never,
        primaryColor: '059669',
        secondaryColor: 'bad',
        trimColor: '#fff',
        shortsColor: '#111',
        socksColor: '#059669',
        showCrest: false,
        showSponsor: true,
      },
    },
    '#DC2626'
  );

  assert.equal(hydrated.home.pattern, 'solid');
  assert.equal(hydrated.home.collar, 'crew');
  assert.equal(hydrated.home.primaryColor, '#059669');
  assert.equal(hydrated.home.trimColor, '#FFFFFF');
  assert.equal(hydrated.home.shortsColor, '#111111');
  assert.equal(hydrated.home.showCrest, false);
  // Missing away kit falls back cleanly to default derived from club color
  assert.equal(hydrated.away.pattern, 'center_band');
});

test('randomizeClubKitVariant produces valid presets and keeps away kits distinct from home color', () => {
  const validPatterns = new Set(KIT_PATTERN_PRESETS.map((p) => p.id));
  const validCollars = new Set(KIT_COLLAR_PRESETS.map((c) => c.id));

  for (let seed = 1; seed <= 12; seed++) {
    const home = randomizeClubKitVariant('#1D4ED8', 'home', seed);
    const away = randomizeClubKitVariant('#1D4ED8', 'away', seed);
    assert.ok(validPatterns.has(home.pattern));
    assert.ok(validCollars.has(home.collar));
    assert.ok(validPatterns.has(away.pattern));
    assert.ok(validCollars.has(away.collar));
    assert.equal(home.primaryColor, '#1D4ED8');
    assert.equal(hasKitClash(home, away), false);
  }
});

test('pickContrastingTone selects dark text on light kits and white text on dark kits', () => {
  assert.equal(pickContrastingTone('#F8FAFC'), '#18191F');
  assert.equal(pickContrastingTone('#FACC15'), '#18191F');
  assert.equal(pickContrastingTone('#1E3A8A'), '#F8FAFC');
  assert.equal(pickContrastingTone('#18191F'), '#F8FAFC');
});

test('renderKitPatternToCanvas draws every supported kit pattern without throwing', () => {
  let fillRectCalls = 0;
  let fillCalls = 0;
  const mockCtx = {
    fillStyle: '',
    save() {},
    restore() {},
    fillRect() {
      fillRectCalls += 1;
    },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {
      fillCalls += 1;
    },
  } as unknown as CanvasRenderingContext2D;

  const base = createDefaultClubKit('#DC2626').home;
  for (const preset of KIT_PATTERN_PRESETS) {
    renderKitPatternToCanvas(mockCtx, 128, 128, { ...base, pattern: preset.id });
  }
  // V-neck collar path test too
  renderKitPatternToCanvas(mockCtx, 128, 128, { ...base, pattern: 'sash', collar: 'v_neck' });

  assert.ok(fillRectCalls >= KIT_PATTERN_PRESETS.length * 2, 'Expected base and trim fillRect calls');
  assert.ok(fillCalls >= 3, 'Expected vector path fills for sash, chevron, and v-neck collar');
});

test('KIT_PROVIDER_PRESETS exposes 15 distinct equipment providers plus none with mod-gated real names', () => {
  const realProviders = KIT_PROVIDER_PRESETS.filter((p) => p.id !== 'none');
  assert.ok(realProviders.length >= 15, `Expected at least 15 equipment providers, got ${realProviders.length}`);
  assert.ok(KIT_PROVIDER_PRESETS.some((p) => p.id === 'none'), 'Expected a clean none provider option');

  const ids = new Set(KIT_PROVIDER_PRESETS.map((p) => p.id));
  assert.equal(ids.size, KIT_PROVIDER_PRESETS.length, 'Provider IDs must be unique');

  // Licensing safeguard: base mode uses brand-safe names, mod mode unlocks real equipment brand names
  assert.equal(resolveKitProviderDisplay('dreistreifen', false).name, 'DreiStreifen');
  assert.equal(resolveKitProviderDisplay('dreistreifen', true).name, 'Adidas');
  assert.equal(resolveKitProviderDisplay('apex', false).name, 'Apex');
  assert.equal(resolveKitProviderDisplay('apex', true).name, 'Nike');
  assert.equal(resolveKitProviderDisplay('valkyr', false).name, 'Valkyr');
  assert.equal(resolveKitProviderDisplay('valkyr', true).name, 'Hummel');
  assert.equal(resolveKitProviderDisplay('none', true).name, 'None');

  // Legacy / invalid providers normalize cleanly while valid selections persist
  assert.equal(resolveKitProviderId(undefined), 'apex');
  assert.equal(resolveKitProviderId('bogus_brand' as never), 'apex');
  const hydrated = normalizeClubKit(
    {
      home: { ...createDefaultClubKit('#DC2626').home, provider: 'diamante' },
      away: { ...createDefaultClubKit('#DC2626').away, provider: 'invalid_maker' as never },
    },
    '#DC2626'
  );
  assert.equal(hydrated.home.provider, 'diamante');
  assert.equal(hydrated.away.provider, 'apex');

  const awaySuggested = suggestNonClashingAwayKit(hydrated.home);
  assert.equal(awaySuggested.provider, 'diamante');
});
