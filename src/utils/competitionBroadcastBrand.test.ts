import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { resolveCompetitionBroadcastBrand } from '../engine/competitionBroadcastBrand';
import { getCompetitionLogoSourcePair, REAL_SUPERCUP_URLS } from './competitionLogos';
import { BASE_GAME_COUNTRIES, MOD_ONLY_COUNTRIES } from '../data/gameConstants';

const ALL_34_COUNTRIES = [...BASE_GAME_COUNTRIES, ...MOD_ONLY_COUNTRIES];

describe('Competition Broadcast Branding System (All 34 Countries, Tiers 1–7, Continental, Cups & Supercups)', () => {
  it('applies iconic UEFA Champions League Starball midnight navy branding for European CL ties', () => {
    const qf = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'cl',
      competitionName: 'Euro Champions Cup',
      country: 'GER',
      tier: 1,
      isFinal: false,
    });
    expect(qf.id).toBe('cl_uefa');
    expect(qf.motif).toBe('starball');
    expect(qf.shellBgHex).toBe('#040B26');
    expect(qf.accentHex).toBe('#3B82F6');
    expect(qf.ledBoardBg).toBe('#050F38');
    expect(qf.ledBoardSubtitle).toBe('CHAMPIONS NIGHT');

    const finalBrand = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'cl',
      competitionName: 'UEFA Champions League',
      country: 'ESP',
      tier: 1,
      isFinal: true,
    });
    expect(finalBrand.id).toBe('cl_uefa');
    expect(finalBrand.ledBoardSubtitle).toBe('ROAD TO GLORY');
    expect(finalBrand.tagline).toBe('European Final');
  });

  it('distinguishes all 4 continental regions across CL, EL, and ECL without European label leaks', () => {
    // CONMEBOL (Brazil / Argentina)
    const lib = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'cl',
      competitionName: 'Copa Libertadores',
      country: 'BRA',
      isFinal: true,
    });
    expect(lib.id).toBe('cl_conmebol');
    expect(lib.ledBoardSubtitle).toBe('FINAL ETERNA');

    const sud = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'el',
      competitionName: 'Copa Sudamericana',
      country: 'BRA',
    });
    expect(sud.id).toBe('el_conmebol');
    expect(sud.tagline).toBe('Sudamericana');
    expect(sud.ledBoardSubtitle).not.toContain('EUROPA');

    const rec = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'ecl',
      competitionName: 'Recopa Sudamericana',
      country: 'ARG',
      isFinal: true,
    });
    expect(rec.id).toBe('ecl_conmebol');
    expect(rec.ledBoardSubtitle).toBe('RECOPA FINAL');
    expect(rec.ledBoardSubtitle).not.toContain('EUROPEAN');

    // CONCACAF (USA / Mexico)
    const ccc = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'cl',
      competitionName: 'Concacaf Champions Cup',
      country: 'USA',
    });
    expect(ccc.id).toBe('cl_concacaf');
    expect(ccc.ledBoardSubtitle).toBe('CONCACAF NIGHT');

    const leaguesCup = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'el',
      competitionName: 'Leagues Cup',
      country: 'MEX',
    });
    expect(leaguesCup.id).toBe('el_concacaf');
    expect(leaguesCup.ledBoardSubtitle).toBe('LEAGUES KNOCKOUT');

    const concacafChall = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'ecl',
      competitionName: 'Campeones Cup',
      country: 'USA',
      isFinal: true,
    });
    expect(concacafChall.id).toBe('ecl_concacaf');
    expect(concacafChall.ledBoardSubtitle).not.toContain('EUROPEAN');

    // AFC (Japan / Korea / Australia)
    const afcElite = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'cl',
      competitionName: 'AFC Champions League',
      country: 'JPN',
    });
    expect(afcElite.id).toBe('cl_afc');
    expect(afcElite.ledBoardSubtitle).toBe('ASIAN CHAMPIONS');

    const afcCup = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'el',
      competitionName: 'AFC Cup',
      country: 'KOR',
    });
    expect(afcCup.id).toBe('el_afc');
    expect(afcCup.ledBoardSubtitle).toBe('AFC KNOCKOUT');

    const afcChall = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'ecl',
      competitionName: 'AFC Challenge League',
      country: 'AUS',
      isFinal: true,
    });
    expect(afcChall.id).toBe('ecl_afc');
    expect(afcChall.ledBoardSubtitle).not.toContain('EUROPEAN');
  });

  it('gives UEFA Europa League, Conference League, and Club World Cup distinct broadcast identities', () => {
    const el = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'el',
      competitionName: 'UEFA Europa League',
      country: 'ENG',
    });
    expect(el.id).toBe('el');
    expect(el.motif).toBe('europa_waves');
    expect(el.accentHex).toBe('#F97316');
    expect(el.ledBoardSubtitle).toBe('EUROPA KNOCKOUT');

    const ecl = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'ecl',
      competitionName: 'UEFA Conference League',
      country: 'ITA',
      isFinal: true,
    });
    expect(ecl.id).toBe('ecl');
    expect(ecl.motif).toBe('conference_rays');
    expect(ecl.accentHex).toBe('#10B981');
    expect(ecl.ledBoardSubtitle).toBe('EUROPEAN FINAL');

    const cwc = resolveCompetitionBroadcastBrand({
      competitionKind: 'continental',
      competitionId: 'cwc',
      competitionName: 'Global Club Cup',
      country: 'GER',
      isFinal: true,
    });
    expect(cwc.id).toBe('cwc');
    expect(cwc.motif).toBe('global_meridian');
    expect(cwc.accentHex).toBe('#EAB308');
    expect(cwc.ledBoardSubtitle).toBe('WORLD CHAMPIONS');
  });

  it('gives authentic branding and non-leaking emblems for Supercups across all 34 countries', () => {
    expect(ALL_34_COUNTRIES.length).toBe(34);

    for (const country of ALL_34_COUNTRIES) {
      const brand = resolveCompetitionBroadcastBrand({
        competitionKind: 'supercup',
        competitionId: 'supercup',
        competitionName: `${country} Supercup`,
        country,
        tier: 1,
        isFinal: true,
      });

      expect(brand.id).toBe(`supercup_${country.toLowerCase()}`);
      expect(brand.tagline.length).toBeGreaterThan(0);
      expect(brand.tagline.length).toBeLessThanOrEqual(22);
      expect(brand.ledBoardTitle.length).toBeGreaterThan(0);
      expect(brand.ledBoardSubtitle.length).toBeGreaterThan(0);

      // Never leak Wembley/Berlin into other nations
      if (country !== 'ENG') {
        expect(brand.ledBoardSubtitle).not.toContain('WEMBLEY');
      }

      // Supercup logos: countries without a dedicated Wikimedia URL must NEVER fall back to UEFA Super Cup!
      const logoOn = getCompetitionLogoSourcePair({
        kind: 'supercup',
        country,
        isModActive: true,
      });
      const logoOff = getCompetitionLogoSourcePair({
        kind: 'supercup',
        country,
        isModActive: false,
      });

      expect(logoOn.primary.length).toBeGreaterThan(0);
      expect(logoOn.fallback.startsWith('data:image/svg+xml;utf8,')).toBe(true);
      expect(logoOff.primary.startsWith('data:image/svg+xml;utf8,')).toBe(true);

      if (REAL_SUPERCUP_URLS[country]) {
        expect(logoOn.primary).toBe(REAL_SUPERCUP_URLS[country]);
      } else {
        expect(logoOn.primary).not.toBe(REAL_SUPERCUP_URLS.UEFA);
        expect(logoOn.primary.startsWith('data:image/svg+xml;utf8,')).toBe(true);
      }
    }
  });

  it('keeps lower tiers (Tiers 2–7) tier-authentic without leaking Tier 1 top-flight branding', () => {
    // Tier 1 ENG gets Premier League Imperial Purple
    const engT1 = resolveCompetitionBroadcastBrand({
      competitionKind: 'league',
      competitionId: 'title',
      competitionName: 'Premier League',
      country: 'ENG',
      tier: 1,
      ddType: 'title',
    });
    expect(engT1.accentHex).toBe('#D946EF');

    // Tier 2 ENG (Championship) and Tier 5 ENG (National League) must NOT inherit Premier League magenta or "PREMIER DECIDER"
    const engT2 = resolveCompetitionBroadcastBrand({
      competitionKind: 'league',
      competitionId: 'title',
      competitionName: 'Championship',
      country: 'ENG',
      tier: 2,
      ddType: 'title',
    });
    expect(engT2.id).toBe('league_eng_t2');
    expect(engT2.accentHex).not.toBe('#D946EF');
    expect(engT2.ledBoardTitle).toBe('CHAMPIONSHIP');

    const engT6 = resolveCompetitionBroadcastBrand({
      competitionKind: 'league',
      competitionId: 'title',
      competitionName: 'National League North',
      country: 'ENG',
      tier: 6,
      ddType: 'title',
    });
    expect(engT6.id).toBe('league_eng_t6');
    expect(engT6.tagline).toBe('Regional Finale');
    expect(engT6.ledBoardSubtitle).toBe('REGIONAL DECIDER');

    // Tier 7 GER (Kreisliga) must NOT inherit Bundesliga top-flight subtitle
    const gerT7 = resolveCompetitionBroadcastBrand({
      competitionKind: 'league',
      competitionId: 'relegation',
      competitionName: 'Kreisliga',
      country: 'GER',
      tier: 7,
      ddType: 'relegation',
    });
    expect(gerT7.id).toBe('league_ger_t7');
    expect(gerT7.tagline).toBe('Pyramid Survival');
    expect(gerT7.ledBoardSubtitle).toBe('SURVIVAL FINALE');
  });

  it('resolves clean domestic cup and Tier 1 league branding for all 34 countries without missing fields', () => {
    for (const country of ALL_34_COUNTRIES) {
      const leagueBrand = resolveCompetitionBroadcastBrand({
        competitionKind: 'league',
        competitionId: 'title',
        competitionName: `${country} League`,
        country,
        tier: 1,
        ddType: 'title',
      });
      expect(leagueBrand.id).toBe(`league_${country.toLowerCase()}_t1`);
      expect(leagueBrand.tagline.length).toBeLessThanOrEqual(22);
      expect(leagueBrand.shellBgHex).toMatch(/^#[0-9A-F]{6}$/i);

      const cupBrand = resolveCompetitionBroadcastBrand({
        competitionKind: 'cup',
        competitionId: 'dfb',
        competitionName: `${country} Cup`,
        country,
        tier: 1,
        isFinal: true,
      });
      expect(cupBrand.id.startsWith('cup_')).toBe(true);
      expect(cupBrand.tagline.length).toBeLessThanOrEqual(22);
      expect(cupBrand.ledBoardTitle.length).toBeGreaterThan(0);

      // Playoff overrides work in every country
      const promo = resolveCompetitionBroadcastBrand({
        competitionKind: 'league',
        competitionId: 'promotion_playoff',
        competitionName: `${country} Division 2`,
        country,
        tier: 2,
        ddType: 'promotion_playoff',
      });
      expect(promo.id).toBe('dd_promotion_playoff');

      const relPlayoff = resolveCompetitionBroadcastBrand({
        competitionKind: 'league',
        competitionId: 'relegation',
        competitionName: `${country} League`,
        country,
        tier: 1,
        ddType: 'relegation',
        isCrossTierPlayoff: true,
      });
      expect(relPlayoff.id).toBe('dd_relegation_playoff');
    }
  });

  it('wires competition branding through ClubLiveMatchArena, 3D LED boards, CupRunModal, DecisionDayModal, and SupercupModal', () => {
    const arenaSrc = fs.readFileSync('src/components/ClubLiveMatchArena.tsx', 'utf-8');
    const webglSrc = fs.readFileSync('src/engine/stadiumWebGLBuilder.ts', 'utf-8');
    const cupSrc = fs.readFileSync('src/components/CupRunModal.tsx', 'utf-8');
    const ddSrc = fs.readFileSync('src/components/DecisionDayModal.tsx', 'utf-8');
    const scSrc = fs.readFileSync('src/components/SupercupModal.tsx', 'utf-8');

    expect(arenaSrc).toContain('resolveCompetitionBroadcastBrand');
    expect(arenaSrc).toContain('BroadcastMotifBackdrop');
    expect(arenaSrc).toContain('competitionLed:');
    expect(arenaSrc).toContain('data-competition-brand={brand.id}');
    expect(arenaSrc).toContain('showTierBadgeFallback={true}');

    expect(webglSrc).toContain('CompetitionLedBoardConfig');
    expect(webglSrc).toContain('worldCupMode?.competitionLed');

    expect(cupSrc).toContain('resolveCompetitionBroadcastBrand');
    expect(cupSrc).toContain('data-competition-brand={liveBrand.id}');

    expect(ddSrc).toContain('resolveCompetitionBroadcastBrand');
    expect(ddSrc).toContain('ddType={normalizedDdType}');
    expect(ddSrc).toContain('isCrossTierPlayoff={Boolean(isCrossTierPlayoff)}');
    expect(ddSrc).toContain('data-testid="dd-stage2-comp-logo"');

    expect(scSrc).toContain('resolveCompetitionBroadcastBrand');
    expect(scSrc).toContain('ClubLiveMatchArena');
    expect(scSrc).toContain('competitionKind="supercup"');
    expect(scSrc).toContain('data-competition-brand={supercupBrand.id}');
  });
});
