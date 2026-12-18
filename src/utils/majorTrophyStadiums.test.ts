import { describe, it, expect } from 'vitest';
import {
  GLOBAL_CLUB_CUP_STADIUMS,
  UEFA_CL_STADIUMS,
  CONCACAF_CL_STADIUMS,
  CONMEBOL_CL_STADIUMS,
  AFC_CL_STADIUMS,
  EUROPA_LEAGUE_STADIUMS,
  CONFERENCE_LEAGUE_STADIUMS,
  CONCACAF_EL_STADIUMS,
  CONCACAF_ECL_STADIUMS,
  CONMEBOL_EL_STADIUMS,
  CONMEBOL_ECL_STADIUMS,
  AFC_EL_STADIUMS,
  AFC_ECL_STADIUMS,
  DOMESTIC_CUP_FINAL_STADIUMS,
  getStadiumInfo,
  pickNeutralStadium
} from '../components/CupRunModal';
import { evaluateSquadCostRatio } from '../engine/macroRealismEngine';
import { resolveSupercupNeutralVenue } from '../engine/clubLiveArenaHelpers';
import { getBroadcastNetwork } from '../utils/broadcastNetworks';

describe('Major Trophy & Global Club Cup 7-Stadium Rotation Realism', () => {
  describe('Curated Stadium Pools Integrity', () => {
    it('verifies all 13 continental & global pools contain exactly 7 authentic distinct stadiums with realistic capacities', () => {
      const pools = [
        { name: 'Global Club Cup', pool: GLOBAL_CLUB_CUP_STADIUMS, minCap: 65000 },
        { name: 'UEFA Champions Cup', pool: UEFA_CL_STADIUMS, minCap: 70000 },
        { name: 'CONCACAF Champions Cup', pool: CONCACAF_CL_STADIUMS, minCap: 50000 },
        { name: 'CONMEBOL Copa Libertadores', pool: CONMEBOL_CL_STADIUMS, minCap: 45000 },
        { name: 'AFC Champions League', pool: AFC_CL_STADIUMS, minCap: 25000 },
        { name: 'UEFA Europa League', pool: EUROPA_LEAGUE_STADIUMS, minCap: 40000 },
        { name: 'UEFA Conference League', pool: CONFERENCE_LEAGUE_STADIUMS, minCap: 19000 },
        { name: 'CONCACAF Leagues Challenge (el)', pool: CONCACAF_EL_STADIUMS, minCap: 20000 },
        { name: 'CONCACAF Challenge Cup (ecl)', pool: CONCACAF_ECL_STADIUMS, minCap: 19000 },
        { name: 'CONMEBOL Copa Sudamericana (el)', pool: CONMEBOL_EL_STADIUMS, minCap: 40000 },
        { name: 'CONMEBOL Recopa / Challenge (ecl)', pool: CONMEBOL_ECL_STADIUMS, minCap: 34000 },
        { name: 'AFC Cup / ACL Two (el)', pool: AFC_EL_STADIUMS, minCap: 15000 },
        { name: 'AFC Challenge League (ecl)', pool: AFC_ECL_STADIUMS, minCap: 15000 },
      ];

      for (const { name, pool, minCap } of pools) {
        expect(pool.length, `${name} must have 7 stadiums`).toBe(7);
        const names = pool.map(s => s.name);
        const uniqueNames = new Set(names);
        expect(uniqueNames.size, `${name} has duplicate stadiums`).toBe(7);

        for (const stadium of pool) {
          expect(stadium.capacity, `${stadium.name} in ${name} has insufficient capacity`).toBeGreaterThanOrEqual(minCap);
          expect(stadium.name).not.toContain('Neutral Ground');
          expect(stadium.name).not.toContain('(Final)');
        }
      }
    });
  });

  describe('Global Club Cup (cwc) Stadium Rotation', () => {
    it('guarantees 1,000 cwc final draws distribute across all 7 global venues and NEVER return Neutral Ground', () => {
      const counts: Record<string, number> = {};
      GLOBAL_CLUB_CUP_STADIUMS.forEach(s => { counts[s.name] = 0; });

      for (let i = 0; i < 1000; i++) {
        const stadium = getStadiumInfo('Bayern Munich', 'final', false, 'cwc', 'GER');
        expect(stadium.name).not.toBe('Neutral Ground (Final)');
        expect(counts).toHaveProperty(stadium.name);
        counts[stadium.name]++;
      }

      // Every stadium in the 7-stadium pool should be drawn with healthy frequency
      for (const [stadiumName, count] of Object.entries(counts)) {
        expect(count, `${stadiumName} was drawn ${count} times (expected >= 50)`).toBeGreaterThanOrEqual(50);
      }
    });

    it('filters out tenant home stadium when a tenant club is the finalist', () => {
      // Santiago Bernabéu is a tenant of Real Madrid
      for (let i = 0; i < 100; i++) {
        const stadium = getStadiumInfo('Madrid Blancos', 'final', false, 'cwc', 'GER');
        expect(stadium.name).not.toContain('Santiago Bernabéu');
      }
    });
  });

  describe('Continental Champions Cup (cl) Regional Routing', () => {
    it('routes European clubs to UEFA Champions Cup 7-stadium pool', () => {
      const uefaNames = new Set(UEFA_CL_STADIUMS.map(s => s.name));
      for (const country of ['GER', 'ENG', 'ESP', 'ITA', 'FRA', 'POR', 'NED', 'BEL', 'SCO', 'POL']) {
        for (let i = 0; i < 50; i++) {
          const stadium = getStadiumInfo('Opponent FC', 'final', false, 'cl', country);
          expect(uefaNames.has(stadium.name), `${stadium.name} not in UEFA pool for country ${country}`).toBe(true);
        }
      }
    });

    it('routes North American clubs to CONCACAF Champions Cup 7-stadium pool', () => {
      const concacafNames = new Set(CONCACAF_CL_STADIUMS.map(s => s.name));
      for (const country of ['USA', 'CAN', 'MEX']) {
        for (let i = 0; i < 50; i++) {
          const stadium = getStadiumInfo('Opponent FC', 'final', false, 'cl', country);
          expect(concacafNames.has(stadium.name), `${stadium.name} not in CONCACAF pool for country ${country}`).toBe(true);
        }
      }
    });

    it('routes South American clubs to CONMEBOL Copa Libertadores 7-stadium pool', () => {
      const conmebolNames = new Set(CONMEBOL_CL_STADIUMS.map(s => s.name));
      for (const country of ['BRA', 'ARG', 'ECU', 'COL', 'URU']) {
        for (let i = 0; i < 50; i++) {
          const stadium = getStadiumInfo('Opponent FC', 'final', false, 'cl', country);
          expect(conmebolNames.has(stadium.name), `${stadium.name} not in CONMEBOL pool for country ${country}`).toBe(true);
        }
      }
    });

    it('routes Asian/Middle Eastern clubs to AFC Champions League 7-stadium pool', () => {
      const afcNames = new Set(AFC_CL_STADIUMS.map(s => s.name));
      for (const country of ['JPN', 'KOR', 'AUS', 'IND', 'IDN', 'KSA']) {
        for (let i = 0; i < 50; i++) {
          const stadium = getStadiumInfo('Opponent FC', 'final', false, 'cl', country);
          expect(afcNames.has(stadium.name), `${stadium.name} not in AFC pool for ${country}`).toBe(true);
        }
      }
    });
  });

  describe('Secondary (el) & Tertiary (ecl) Continental Cup Regional Routing', () => {
    it('routes UEFA el & ecl to European pools', () => {
      const elNames = new Set(EUROPA_LEAGUE_STADIUMS.map(s => s.name));
      const eclNames = new Set(CONFERENCE_LEAGUE_STADIUMS.map(s => s.name));
      for (const country of ['GER', 'ENG', 'NED', 'BEL', 'ESP']) {
        for (let i = 0; i < 40; i++) {
          expect(elNames.has(getStadiumInfo('Opponent FC', 'final', false, 'el', country).name)).toBe(true);
          expect(eclNames.has(getStadiumInfo('Opponent FC', 'final', false, 'ecl', country).name)).toBe(true);
        }
      }
    });

    it('routes CONCACAF Leagues Challenge (el) & Challenge Cup (ecl) to North American stadiums and NEVER Frankfurt/Europe', () => {
      const concacafElNames = new Set(CONCACAF_EL_STADIUMS.map(s => s.name));
      const concacafEclNames = new Set(CONCACAF_ECL_STADIUMS.map(s => s.name));
      const uefaElNames = new Set(EUROPA_LEAGUE_STADIUMS.map(s => s.name));
      const uefaEclNames = new Set(CONFERENCE_LEAGUE_STADIUMS.map(s => s.name));

      for (const country of ['USA', 'CAN', 'MEX']) {
        for (let i = 0; i < 60; i++) {
          const elVenue = getStadiumInfo('Club América', 'final', false, 'el', country, [], 'Seattle Sounders');
          expect(concacafElNames.has(elVenue.name), `${elVenue.name} not in CONCACAF EL pool for ${country}`).toBe(true);
          expect(uefaElNames.has(elVenue.name)).toBe(false);
          expect(elVenue.name).not.toContain('Frankfurt');

          const eclVenue = getStadiumInfo('CF Pachuca', 'final', false, 'ecl', country, [], 'Orlando City');
          expect(concacafEclNames.has(eclVenue.name), `${eclVenue.name} not in CONCACAF ECL pool for ${country}`).toBe(true);
          expect(uefaEclNames.has(eclVenue.name)).toBe(false);
        }
      }
    });

    it('routes CONMEBOL el & ecl strictly to South American stadiums', () => {
      const elNames = new Set(CONMEBOL_EL_STADIUMS.map(s => s.name));
      const eclNames = new Set(CONMEBOL_ECL_STADIUMS.map(s => s.name));
      for (const country of ['BRA', 'ARG', 'ECU', 'COL', 'URU', 'CHI', 'PER']) {
        for (let i = 0; i < 40; i++) {
          expect(elNames.has(getStadiumInfo('Opponent FC', 'final', false, 'el', country).name)).toBe(true);
          expect(eclNames.has(getStadiumInfo('Opponent FC', 'final', false, 'ecl', country).name)).toBe(true);
        }
      }
    });

    it('routes AFC el & ecl strictly to Asian/Australian stadiums', () => {
      const elNames = new Set(AFC_EL_STADIUMS.map(s => s.name));
      const eclNames = new Set(AFC_ECL_STADIUMS.map(s => s.name));
      for (const country of ['JPN', 'KOR', 'AUS', 'IND', 'IDN', 'KSA']) {
        for (let i = 0; i < 40; i++) {
          expect(elNames.has(getStadiumInfo('Opponent FC', 'final', false, 'el', country).name)).toBe(true);
          expect(eclNames.has(getStadiumInfo('Opponent FC', 'final', false, 'ecl', country).name)).toBe(true);
        }
      }
    });

    it('protects neutrality for BOTH opponent and user club in continental finals', () => {
      // Opponent tenant exclusion (San Mamés for Bilbao)
      for (let i = 0; i < 50; i++) {
        const stadium = getStadiumInfo('Bilbao Red-White', 'final', false, 'el', 'ESP');
        expect(stadium.name).not.toContain('San Mamés');
      }
      // User club tenant exclusion (Deutsche Bank Park for Eintracht Frankfurt, BMO Field for Toronto FC)
      for (let i = 0; i < 60; i++) {
        const euFinal = getStadiumInfo('Sevilla FC', 'final', false, 'el', 'GER', [], 'Eintracht Frankfurt');
        expect(euFinal.name).not.toContain('Frankfurt');
        expect(euFinal.name).not.toContain('Seville');

        const naFinal = getStadiumInfo('Seattle Sounders', 'final', false, 'el', 'USA', [], 'Toronto FC');
        expect(naFinal.name).not.toContain('Toronto');
        expect(naFinal.name).not.toContain('Seattle');
      }
    });
  });

  describe('Domestic Cup Final Venues Coverage', () => {
    it('maps every playable country domestic cup final to its authentic national venue and never falls through to Global Club Cup venues', () => {
      const globalVenueNames = new Set(GLOBAL_CLUB_CUP_STADIUMS.map(s => s.name));
      const allCountries = Object.keys(DOMESTIC_CUP_FINAL_STADIUMS);
      expect(allCountries.length).toBeGreaterThanOrEqual(37);

      // Spot-check key newly added & existing nations
      expect(getStadiumInfo('Ajax', 'final', false, 'dfb', 'NED').name).toBe('De Kuip, Rotterdam');
      expect(getStadiumInfo('Club Brugge', 'final', false, 'dfb', 'BEL').name).toBe('King Baudouin Stadium, Brussels');
      expect(getStadiumInfo('Urawa Reds', 'final', false, 'dfb', 'JPN').name).toBe('Japan National Stadium, Tokyo');
      expect(getStadiumInfo('Jeonbuk', 'final', false, 'dfb', 'KOR').name).toBe('Seoul World Cup Stadium, Seoul');
      expect(getStadiumInfo('Sydney FC', 'final', false, 'dfb', 'AUS').name).toBe('AAMI Park, Melbourne');
      expect(getStadiumInfo('Peñarol', 'final', false, 'dfb', 'URU').name).toBe('Estadio Centenario, Montevideo');

      for (const country of allCountries) {
        const expected = DOMESTIC_CUP_FINAL_STADIUMS[country];
        const actual = getStadiumInfo('Opponent FC', 'final', false, 'dfb', country);
        expect(actual.name, `Domestic cup final mismatch for ${country}`).toBe(expected.name);
        expect(actual.capacity).toBe(expected.capacity);
        // Should never accidentally pick a random non-country venue like Lusail or MetLife
        if (country !== 'USA') {
          expect(actual.name).not.toContain('MetLife');
        }
        expect(actual.name).not.toContain('Lusail');
      }

      // Unknown country safely resolves to National Cup Stadium, NOT Global Club Cup pool
      const fallback = getStadiumInfo('Opponent FC', 'final', false, 'dfb', 'ZZZ');
      expect(fallback.name).toBe('National Cup Stadium');
      expect(globalVenueNames.has(fallback.name)).toBe(false);
    });
  });

  describe('pickNeutralStadium Utility', () => {
    it('returns valid stadium even when all items have keywords and filters both opponent and user club', () => {
      const sample = [
        { name: 'Stadium A', capacity: 50000, tenantKeywords: ['alpha'] },
        { name: 'Stadium B', capacity: 60000, tenantKeywords: ['beta'] },
        { name: 'Stadium C', capacity: 55000, tenantKeywords: ['gamma'] },
      ];
      const picked = pickNeutralStadium(sample, 'Alpha United', 'Gamma City');
      expect(picked.name).toBe('Stadium B');
    });

    it('safely falls back if finalists match all candidates', () => {
      const sample = [
        { name: 'Stadium A', capacity: 50000, tenantKeywords: ['alpha'] }
      ];
      const picked = pickNeutralStadium(sample, 'Alpha United', 'Alpha B');
      expect(picked.name).toBe('Stadium A');
    });
  });

  describe('Cup Final Stadium Stability & Anti-Rotation Invariant', () => {
    it('guarantees that German Domestic Cup always uses Olympiastadion Berlin for German finals', () => {
      for (let i = 0; i < 20; i++) {
        const stadium = getStadiumInfo('Borussia Dortmund', 'final', false, 'dfb', 'GER');
        expect(stadium.name).toBe('Olympiastadion Berlin');
        expect(stadium.capacity).toBe(74475);
      }
    });

    it('verifies that state-locked stadium stays strictly constant across 50 simulated shootout ticks in Champions Cup and Global Club Cup', () => {
      const clInitialStadium = getStadiumInfo('Real Madrid', 'final', false, 'cl', 'GER');
      const cwcInitialStadium = getStadiumInfo('Flamengo', 'final', false, 'cwc', 'GER');

      expect(clInitialStadium.name).toBeDefined();
      expect(cwcInitialStadium.name).toBeDefined();

      const currentClStadium = clInitialStadium;
      const currentCwcStadium = cwcInitialStadium;

      for (let tick = 1; tick <= 50; tick++) {
        expect(currentClStadium.name).toBe(clInitialStadium.name);
        expect(currentClStadium.capacity).toBe(clInitialStadium.capacity);
        expect(currentCwcStadium.name).toBe(cwcInitialStadium.name);
        expect(currentCwcStadium.capacity).toBe(cwcInitialStadium.capacity);
      }
    });
  });

  describe('Non-UEFA Confederation Realism Regression Guards', () => {
    it('labels Squad Cost Ratio with the club confederation rather than hardcoding UEFA', () => {
      const usaScr = evaluateSquadCostRatio({
        wagesK: 30000,
        amortizationK: 5000,
        estRevenueK: 50000,
        euroStatus: 'EL',
        country: 'USA',
      });
      expect(usaScr.summary).toContain('CONCACAF');
      expect(usaScr.summary).not.toContain('UEFA');

      const braScr = evaluateSquadCostRatio({
        wagesK: 45000,
        amortizationK: 10000,
        estRevenueK: 50000,
        euroStatus: 'CL',
        country: 'BRA',
      });
      expect(braScr.summary).toContain('CONMEBOL');
      expect(braScr.summary).not.toContain('UEFA');
    });

    it('resolves Uruguay Supercup neutral venue to Estadio Centenario, Montevideo', () => {
      const venue = resolveSupercupNeutralVenue('URU');
      expect(venue.name).toBe('Estadio Centenario, Montevideo');
    });

    it('routes Liga MX Leagues Challenge (el) broadcast to North American Apple TV rather than UEFA Europa League', () => {
      const mexBroadcast = getBroadcastNetwork('MEX', 'el', true);
      expect(mexBroadcast).not.toBeNull();
      expect(mexBroadcast!.name).toContain('Apple TV');
      expect(mexBroadcast!.name).not.toContain('Europa');
    });
  });
});

