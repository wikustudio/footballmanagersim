import test from 'node:test';
import assert from 'node:assert/strict';
import { getBaseModClubs } from './moddingEngine';
import {
  KIT_COLLAR_PRESETS,
  KIT_PATTERN_PRESETS,
  createDefaultClubKit,
  getDefaultOrOfficialClubKit,
  getOfficialModClubSponsor,
  hasKitClash,
  hasOfficialModClubKit,
  resolveEffectiveClubKit,
  resolveEffectiveHomeKitVariant,
  resolveKitSponsorDisplay,
  resolveOpponentMatchKitVariant,
} from './clubKitEngine';
import {
  OFFICIAL_MOD_CLUB_KITS,
  buildOfficialClubKitConfig,
  getOfficialModClubKitSpec,
  resolveOfficialModClubKitSpec,
} from '../mod-data/officialClubKits';

const VALID_HEX = /^#[0-9A-F]{6}$/i;
const VALID_PATTERNS = new Set(KIT_PATTERN_PRESETS.map((p) => p.id));
const VALID_COLLARS = new Set(KIT_COLLAR_PRESETS.map((c) => c.id));

test('100% of all 1,584 playable clubs resolve official mod kits, with 1,224 hand-authored bespoke clubs covering every Tier 1, Tier 2, Tier 3, top Tier 4 & ENG/GER Tier 5', () => {
  const modClubs = getBaseModClubs();
  assert.equal(modClubs.length, 1584, 'Expected 1,584 total mod clubs');

  // Verify all Tier 1, Tier 2, Tier 3 worldwide + ENG/GER/ESP/ITA/FRA Tier 4 + ENG/GER Tier 5 are hand-authored
  const bespokeRequired = modClubs.filter(
    (c) =>
      c.tier === 1 ||
      c.tier === 2 ||
      c.tier === 3 ||
      (c.tier === 4 && ['ENG', 'GER', 'ESP', 'ITA', 'FRA'].includes(c.country)) ||
      (c.tier === 5 && ['ENG', 'GER'].includes(c.country))
  );
  assert.equal(bespokeRequired.length, 1224, 'Expected 1,224 hand-authored bespoke clubs');

  const missingBespoke: string[] = [];
  for (const club of bespokeRequired) {
    if (!getOfficialModClubKitSpec(club.id)) {
      missingBespoke.push(`${club.country}-T${club.tier}:${club.id}:${club.name}`);
    }
  }
  assert.deepEqual(
    missingBespoke,
    [],
    `Missing hand-authored bespoke kits for: ${missingBespoke.join(', ')}`
  );
  assert.equal(Object.keys(OFFICIAL_MOD_CLUB_KITS).length, 1224);

  // Verify 100% of all 1,584 clubs resolve via resolveOfficialModClubKitSpec / hasOfficialModClubKit
  const missingAny: string[] = [];
  for (const club of modClubs) {
    if (!hasOfficialModClubKit(club, true) || !resolveOfficialModClubKitSpec(club)) {
      missingAny.push(`${club.country}-T${club.tier}:${club.id}:${club.name}`);
    }
  }
  assert.deepEqual(missingAny, [], `Missing mod kit coverage for: ${missingAny.join(', ')}`);
});

test('every single one of all 1,584 resolved official mod kits has valid hex colors, valid patterns/collars, <=16-char sponsor, and zero home/away clash', () => {
  const modClubs = getBaseModClubs();

  const sponsorErrors: string[] = [];
  const hexErrors: string[] = [];
  const patternErrors: string[] = [];
  const clashErrors: string[] = [];

  for (const club of modClubs) {
    const label = `${club.country}-T${club.tier}:${club.id}:${club.name}`;
    const spec = resolveOfficialModClubKitSpec(club);
    assert.ok(spec, `Expected spec for ${label}`);

    if (!spec.sponsor || spec.sponsor.trim().length === 0 || spec.sponsor.length > 16) {
      sponsorErrors.push(`${label} -> "${spec.sponsor}" (len=${spec.sponsor?.length ?? 0})`);
    }

    const built = buildOfficialClubKitConfig(spec);
    for (const [slotName, variant] of [
      ['home', built.home],
      ['away', built.away],
    ] as const) {
      if (!VALID_PATTERNS.has(variant.pattern)) {
        patternErrors.push(`${label}.${slotName} invalid pattern ${variant.pattern}`);
      }
      if (!VALID_COLLARS.has(variant.collar)) {
        patternErrors.push(`${label}.${slotName} invalid collar ${variant.collar}`);
      }
      for (const hex of [
        variant.primaryColor,
        variant.secondaryColor,
        variant.trimColor,
        variant.shortsColor,
        variant.socksColor,
      ]) {
        if (!VALID_HEX.test(hex)) {
          hexErrors.push(`${label}.${slotName} invalid hex ${hex}`);
        }
      }
    }

    if (hasKitClash(built.home, built.away)) {
      clashErrors.push(
        `${label} home=${built.home.primaryColor} vs away=${built.away.primaryColor}`
      );
    }
  }

  assert.deepEqual(sponsorErrors, [], `Invalid sponsors: ${sponsorErrors.join('; ')}`);
  assert.deepEqual(patternErrors, [], `Invalid patterns/collars: ${patternErrors.join('; ')}`);
  assert.deepEqual(hexErrors, [], `Invalid hex values: ${hexErrors.join('; ')}`);
  assert.deepEqual(clashErrors, [], `Home/Away clashes found: ${clashErrors.join('; ')}`);
});

test('strict mod gating: zero official kits or sponsors leak across ANY of the 1,584 clubs when isModActive is false', () => {
  const modClubs = getBaseModClubs();

  for (const club of modClubs) {
    assert.equal(hasOfficialModClubKit(club, false), false);
    assert.equal(getOfficialModClubSponsor(club, false), undefined);
    assert.equal(resolveEffectiveHomeKitVariant(club, false), null);
    assert.equal(resolveOpponentMatchKitVariant(club, null, false), null);
  }

  for (const sample of [modClubs[0], modClubs[100], modClubs[700], modClubs[1400]]) {
    const generic = resolveEffectiveClubKit(sample, false);
    const expectedDefault = createDefaultClubKit(sample.color);
    assert.deepEqual(generic, expectedDefault);
    assert.equal(generic.home.sponsorMode, 'club_sponsor');
    assert.equal(generic.home.sponsorText, '');
  }
});

test('iconic Tier 1, lower-tier European/global clubs, Reserve B-teams, and grassroots heritage clubs resolve authentic jerseys & sponsors when Mod is ON', () => {
  const modClubs = getBaseModClubs();
  const findClub = (query: string, country?: string) => {
    const found = modClubs.find(
      (c) =>
        (!country || c.country === country) &&
        c.name.toLowerCase().includes(query.toLowerCase())
    );
    assert.ok(found, `Expected to find mod club matching "${query}"`);
    return found;
  };

  // Tier 1 icons
  const bayernClub = findClub('Bayern', 'GER');
  const bayern = resolveEffectiveClubKit(bayernClub, true);
  assert.equal(bayern.home.sponsorText, 'TELEKOM');
  assert.equal(resolveKitSponsorDisplay(bayern.home, undefined, bayernClub.name).label, 'TELEKOM');
  assert.equal(getOfficialModClubSponsor(findClub('Manchester City', 'ENG'), true), 'ETIHAD');
  assert.equal(getOfficialModClubSponsor(findClub('Real Madrid', 'ESP'), true), 'EMIRATES');

  // Expanded England Lower Tiers (T2, T3, T4, T5)
  assert.equal(getOfficialModClubSponsor(findClub('West Ham', 'ENG'), true), 'BETWAY');
  assert.equal(getOfficialModClubSponsor(findClub('Sunderland', 'ENG'), true), 'SPREADEX');
  assert.equal(getOfficialModClubSponsor(findClub('Wrexham', 'ENG'), true), 'UNITED AIRLINES');
  assert.equal(getOfficialModClubSponsor(findClub('Notts County', 'ENG'), true), 'JOHN PYE');

  // Expanded Germany Lower Tiers (T2, T3, T4, T5)
  assert.equal(getOfficialModClubSponsor(findClub('Hertha', 'GER'), true), 'CHECK24');
  assert.equal(getOfficialModClubSponsor(findClub('Hansa Rostock', 'GER'), true), '28 BLACK');
  assert.equal(getOfficialModClubSponsor(findClub('1860 München', 'GER'), true), 'DIE BAYERISCHE');
  const duisburg = resolveEffectiveClubKit(findClub('MSV Duisburg', 'GER'), true);
  assert.equal(duisburg.home.pattern, 'hoops');
  assert.equal(duisburg.home.sponsorText, 'TRINKGUT');

  // Expanded Spain, Italy, France, Portugal, Scotland, Americas & Asia Lower Tiers
  assert.equal(getOfficialModClubSponsor(findClub('Girona', 'ESP'), true), 'ETIHAD AIRWAYS');
  assert.equal(getOfficialModClubSponsor(findClub('Sassuolo', 'ITA'), true), 'MAPEI');
  assert.equal(getOfficialModClubSponsor(findClub('Bordeaux', 'FRA'), true), 'BISTRO RÉGENT');
  assert.equal(getOfficialModClubSponsor(findClub('Sochaux', 'FRA'), true), 'PEUGEOT');
  assert.equal(getOfficialModClubSponsor(findClub('Queen\'s Park', 'SCO'), true), 'IRN-BRU');
  assert.equal(getOfficialModClubSponsor(findClub('Philadelphia Union', 'USA'), true), 'BIMBO');
  assert.equal(getOfficialModClubSponsor(findClub('Júbilo Iwata', 'JPN'), true), 'YAMAHA');
  assert.equal(getOfficialModClubSponsor(findClub('Quilmes', 'ARG'), true), 'CERVEZA QUILMES');

  // Reserve / II / B-Team parent inheritance
  const gladbachII = modClubs.find((c) => c.id === 106)!;
  const gladbach = modClubs.find((c) => c.id === 14)!;
  assert.equal(
    getOfficialModClubSponsor(gladbachII, true),
    getOfficialModClubSponsor(gladbach, true)
  );
  const schalkeII = modClubs.find((c) => c.id === 107)!;
  const schalke = modClubs.find((c) => c.id === 28)!;
  assert.equal(
    getOfficialModClubSponsor(schalkeII, true),
    getOfficialModClubSponsor(schalke, true)
  );
  const timbers2 = modClubs.find((c) => c.id === 1060)!;
  const timbers = modClubs.find((c) => c.id === 1024)!;
  assert.equal(
    getOfficialModClubSponsor(timbers2, true),
    getOfficialModClubSponsor(timbers, true)
  );
  assert.equal(getOfficialModClubSponsor(findClub('Benfica B', 'POR'), true), 'EMIRATES');

  // Grassroots heritage synthesis (GER T6 TuS Blau-Weiß Lohne -> blue & white stripes)
  const bwLohne = modClubs.find((c) => c.id === 87)!;
  const bwLohneKit = resolveEffectiveClubKit(bwLohne, true);
  assert.equal(bwLohneKit.home.pattern, 'vertical_stripes');
  assert.equal(bwLohneKit.home.primaryColor, '#1D4ED8');
  assert.equal(bwLohneKit.home.secondaryColor, '#F8FAFC');
  assert.ok(bwLohneKit.home.sponsorText && bwLohneKit.home.sponsorText.length <= 16);
});

test('user-saved customKit overrides official mod default, while Reset Default restores official mod kit', () => {
  const customKit = {
    home: {
      pattern: 'chevron' as const,
      collar: 'polo' as const,
      primaryColor: '#7C3AED',
      secondaryColor: '#FACC15',
      trimColor: '#F8FAFC',
      shortsColor: '#18191F',
      socksColor: '#7C3AED',
      showCrest: true,
      showSponsor: true,
      sponsorMode: 'custom' as const,
      sponsorText: 'MY BRAND',
      sponsorStyle: 'boxed' as const,
    },
    away: createDefaultClubKit('#7C3AED').away,
  };

  const effective = resolveEffectiveClubKit({ id: 1, color: '#DC052D', customKit }, true);
  assert.equal(effective.home.pattern, 'chevron');
  assert.equal(effective.home.sponsorText, 'MY BRAND');

  const restored = getDefaultOrOfficialClubKit({ id: 1, color: '#DC052D' }, true);
  assert.equal(restored.home.sponsorText, 'TELEKOM');
  assert.equal(restored.home.primaryColor, '#DC052D');
});

test('resolveOpponentMatchKitVariant picks opponent Home kit normally and switches to Away kit on color clash', () => {
  const modClubs = getBaseModClubs();
  const bayernClub = modClubs.find((c) => c.name.includes('Bayern'))!;
  const bvbClub = modClubs.find((c) => c.name.includes('Dortmund'))!;
  const unionClub = modClubs.find((c) => c.name.includes('Union Berlin'))!;
  const wrexhamClub = modClubs.find((c) => c.name.includes('Wrexham'))!;

  const bayernHome = resolveEffectiveHomeKitVariant(bayernClub, true);
  assert.ok(bayernHome);

  // Bayern (red) vs Borussia Dortmund (yellow) -> Dortmund wears Home yellow
  const bvbKit = resolveOpponentMatchKitVariant(bvbClub, bayernHome, true);
  assert.ok(bvbKit);
  assert.equal(bvbKit.primaryColor, '#FDE100');

  // Bayern (red) vs Union Berlin (red) -> Union Berlin automatically switches to non-clashing Away kit!
  const unionKit = resolveOpponentMatchKitVariant(unionClub, bayernHome, true);
  assert.ok(unionKit);
  assert.equal(hasKitClash(bayernHome, unionKit), false);

  // Lower-tier opponent (Wrexham, red) vs Bayern (red) -> Wrexham switches to non-clashing Away kit!
  const wrexhamKit = resolveOpponentMatchKitVariant(wrexhamClub, bayernHome, true);
  assert.ok(wrexhamKit);
  assert.equal(hasKitClash(bayernHome, wrexhamKit), false);

  // When Mod is OFF, opponent kit is always null
  assert.equal(resolveOpponentMatchKitVariant(bvbClub, bayernHome, false), null);
});
