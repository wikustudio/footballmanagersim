/**
 * Regional Stadium Universe Catalog & Resolver (80 Distinct Archetypes: 20 per Region).
 *
 * Strictly gates stadium architectures by geographic region:
 * - Europe (`europe`): 20 archetypes (5 small, 5 medium, 5 large, 5 colossus)
 * - Americas (`americas`): 20 archetypes (5 small, 5 medium, 5 large, 5 colossus)
 * - APAC (`apac`): 20 archetypes (5 small, 5 medium, 5 large, 5 colossus)
 * - Africa (`africa`): 20 archetypes (5 small, 5 medium, 5 large, 5 colossus)
 *
 * Pure logic module (no React/DOM/Three.js runtime dependencies) so it can be
 * exhaustively unit-tested via `node:test` and shared across 3D WebGL, UI dock,
 * away-stadium simulation, and World Cup international venues.
 */

import type {
  Club,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumRoofType,
  StadiumScoreboardType,
} from '../types';
import type { IconicFacadeStyle, IconicRoofStyle } from './iconicClubStadiums';

export type StadiumRegionId = 'europe' | 'americas' | 'apac' | 'africa';
export type StadiumSizeBand = 'small' | 'medium' | 'large' | 'colossus';

export type RegionalBiomeId =
  | 'european_park'
  | 'alpine_pine'
  | 'mediterranean_stone'
  | 'british_brick_town'
  | 'americas_urban'
  | 'latin_tropical'
  | 'andean_highland'
  | 'apac_zen_park'
  | 'pacific_coastal'
  | 'african_savanna'
  | 'maghreb_terracotta'
  | 'african_red_earth';

export type RegionalFoliageType = 'broadleaf' | 'pine' | 'palm' | 'acacia' | 'sakura_cypress';

export type RegionalFacadeStyle =
  | IconicFacadeStyle
  | 'timber_pavilion'
  | 'terracotta_arcade'
  | 'corrugated_steel'
  | 'brutalist_ribs'
  | 'whitewashed_stucco'
  | 'calabash_ceramic'
  | 'bamboo_louver'
  | 'mosaic_concrete'
  | 'portal_glass_box'
  | 'concrete_cauldron'
  | 'concrete_palcos_box';

export type RegionalRoofLandmark =
  | IconicRoofStyle
  | 'curved_eave_pagoda'
  | 'lotus_petal_ring'
  | 'tension_sail_wings'
  | 'none';

export interface RegionalBiomePalette {
  id: RegionalBiomeId;
  groundHex: string;
  amateurGroundHex: string;
  plazaHex: string;
  amateurPlazaHex: string;
  daySkyHex: string;
  dayFogHex: string;
  foliageType: RegionalFoliageType;
  trunkHex: string;
  canopyHex: string;
  canopyAccentHex?: string;
}

export interface RegionalStadiumArchetype {
  id: string;
  region: StadiumRegionId;
  name: string;
  shortName: string;
  tagline: string;
  sizeBand: StadiumSizeBand;
  minCapacity: number;
  maxCapacity: number;
  baseStyle: StadiumArchitectureStyle;
  facadeStyle: RegionalFacadeStyle;
  roofLandmark: RegionalRoofLandmark;
  defaultRoofType: StadiumRoofType;
  defaultFloodlightType: StadiumFloodlightType;
  defaultScoreboardType: StadiumScoreboardType;
  biome: RegionalBiomeId;
  wallHex?: string;
  trimHex?: string;
  trackColor?: string;
  openAirCauldron?: boolean;
  asymmetricForegroundPalcos?: boolean;
  /** Authentic South American multi-tier VIP lounges & cantilevered exterior balconies (all 4 stands intact) */
  southAmericanVipBalconies?: boolean;
  /** Rare US ballpark-to-soccer conversion (infield dirt cutout, green outfield wall, classic frieze & scoreboard) */
  isBaseballConversion?: boolean;
  suppressCornerFloodlightPylons?: boolean;
}

export interface RegionDisplayMeta {
  id: StadiumRegionId;
  name: string;
  shortName: string;
  badgeLabel: string;
  description: string;
}

export const STADIUM_REGION_META: Record<StadiumRegionId, RegionDisplayMeta> = {
  europe: {
    id: 'europe',
    name: 'Europe',
    shortName: 'Europe',
    badgeLabel: 'Europe Exclusive',
    description:
      'Terraced football grounds, Victorian brick boxes, Alpine timber parks, Mediterranean bowls, and UEFA cathedrals.',
  },
  americas: {
    id: 'americas',
    name: 'Americas',
    shortName: 'Americas',
    badgeLabel: 'Americas Exclusive',
    description:
      'Barrio concrete cauldrons, MLS soccer-specific canopies, Andean terraces, and monumental Copa Libertadores bowls.',
  },
  apac: {
    id: 'apac',
    name: 'Asia-Pacific',
    shortName: 'APAC',
    badgeLabel: 'APAC Exclusive',
    description:
      'Suburban J-League parks, Australian coastal ovals, timber-louver pavilions, and curved-eave East Asian mega-arenas.',
  },
  africa: {
    id: 'africa',
    name: 'Africa',
    shortName: 'Africa',
    badgeLabel: 'Africa Exclusive',
    description:
      'Red-earth community pitches, whitewashed Maghreb grounds, savanna concrete cauldrons, and ceramic-shell CAF flagship bowls.',
  },
};

export const STADIUM_SIZE_BAND_META: Record<
  StadiumSizeBand,
  { id: StadiumSizeBand; label: string; rangeLabel: string; previewCap: number }
> = {
  small: { id: 'small', label: 'Small', rangeLabel: '1k–8k', previewCap: 4800 },
  medium: { id: 'medium', label: 'Medium', rangeLabel: '8k–24k', previewCap: 16500 },
  large: { id: 'large', label: 'Large', rangeLabel: '24k–52k', previewCap: 38000 },
  colossus: { id: 'colossus', label: 'Mega', rangeLabel: '52k+', previewCap: 74000 },
};

export const REGIONAL_BIOME_PALETTES: Record<RegionalBiomeId, RegionalBiomePalette> = {
  european_park: {
    id: 'european_park',
    groundHex: '#4C7A63',
    amateurGroundHex: '#4E885D',
    plazaHex: '#CBD5E1',
    amateurPlazaHex: '#669B70',
    daySkyHex: '#5E85B2',
    dayFogHex: '#658CB8',
    foliageType: 'broadleaf',
    trunkHex: '#6B4F3B',
    canopyHex: '#3B7A57',
  },
  alpine_pine: {
    id: 'alpine_pine',
    groundHex: '#3E6B55',
    amateurGroundHex: '#43745A',
    plazaHex: '#D4DCE3',
    amateurPlazaHex: '#6A9477',
    daySkyHex: '#5982B3',
    dayFogHex: '#6890BD',
    foliageType: 'pine',
    trunkHex: '#5C4030',
    canopyHex: '#23533A',
    canopyAccentHex: '#2F684A',
  },
  mediterranean_stone: {
    id: 'mediterranean_stone',
    groundHex: '#6C8A53',
    amateurGroundHex: '#769658',
    plazaHex: '#E5D9C3',
    amateurPlazaHex: '#CBB99B',
    daySkyHex: '#5B92C9',
    dayFogHex: '#6D9FD0',
    foliageType: 'sakura_cypress',
    trunkHex: '#7A5B43',
    canopyHex: '#486B3B',
    canopyAccentHex: '#5E804A',
  },
  british_brick_town: {
    id: 'british_brick_town',
    groundHex: '#457158',
    amateurGroundHex: '#4A7C5E',
    plazaHex: '#B6C0CC',
    amateurPlazaHex: '#6B9275',
    daySkyHex: '#6887A8',
    dayFogHex: '#7391B0',
    foliageType: 'broadleaf',
    trunkHex: '#5D4534',
    canopyHex: '#35664B',
  },
  americas_urban: {
    id: 'americas_urban',
    groundHex: '#4C7C5E',
    amateurGroundHex: '#528762',
    plazaHex: '#D6DBE0',
    amateurPlazaHex: '#7D9E7C',
    daySkyHex: '#5A8CC2',
    dayFogHex: '#6997C9',
    foliageType: 'broadleaf',
    trunkHex: '#6C503B',
    canopyHex: '#3C754F',
  },
  latin_tropical: {
    id: 'latin_tropical',
    groundHex: '#4E8C52',
    amateurGroundHex: '#579859',
    plazaHex: '#E6D8BE',
    amateurPlazaHex: '#C7B692',
    daySkyHex: '#5293CE',
    dayFogHex: '#67A3D6',
    foliageType: 'palm',
    trunkHex: '#8A6B4A',
    canopyHex: '#2E7D3E',
    canopyAccentHex: '#3F964E',
  },
  andean_highland: {
    id: 'andean_highland',
    groundHex: '#698153',
    amateurGroundHex: '#748E5A',
    plazaHex: '#CEC6B8',
    amateurPlazaHex: '#B5AC9B',
    daySkyHex: '#5B89BD',
    dayFogHex: '#719BC8',
    foliageType: 'pine',
    trunkHex: '#6A4E3A',
    canopyHex: '#3A6340',
  },
  apac_zen_park: {
    id: 'apac_zen_park',
    groundHex: '#4B8260',
    amateurGroundHex: '#518D66',
    plazaHex: '#DCE2E8',
    amateurPlazaHex: '#8FB095',
    daySkyHex: '#6393C4',
    dayFogHex: '#74A1CE',
    foliageType: 'sakura_cypress',
    trunkHex: '#6B4C3E',
    canopyHex: '#3C7E58',
    canopyAccentHex: '#F3A8BC',
  },
  pacific_coastal: {
    id: 'pacific_coastal',
    groundHex: '#568D61',
    amateurGroundHex: '#5E9968',
    plazaHex: '#E8DEC7',
    amateurPlazaHex: '#D1C3A5',
    daySkyHex: '#4F95CF',
    dayFogHex: '#66A5D8',
    foliageType: 'palm',
    trunkHex: '#8F714F',
    canopyHex: '#348349',
    canopyAccentHex: '#459958',
  },
  african_savanna: {
    id: 'african_savanna',
    groundHex: '#9A8855',
    amateurGroundHex: '#A6935D',
    plazaHex: '#DECBA7',
    amateurPlazaHex: '#CBB58B',
    daySkyHex: '#6495C6',
    dayFogHex: '#83A9CE',
    foliageType: 'acacia',
    trunkHex: '#6D4F35',
    canopyHex: '#4D6B36',
    canopyAccentHex: '#607F43',
  },
  maghreb_terracotta: {
    id: 'maghreb_terracotta',
    groundHex: '#898B56',
    amateurGroundHex: '#94965F',
    plazaHex: '#ECE0CB',
    amateurPlazaHex: '#D9C8AA',
    daySkyHex: '#5C92C9',
    dayFogHex: '#76A4D1',
    foliageType: 'palm',
    trunkHex: '#8D6E4C',
    canopyHex: '#3D7540',
    canopyAccentHex: '#508950',
  },
  african_red_earth: {
    id: 'african_red_earth',
    groundHex: '#A56A46',
    amateurGroundHex: '#B2744E',
    plazaHex: '#D7A97C',
    amateurPlazaHex: '#C59163',
    daySkyHex: '#6A94C0',
    dayFogHex: '#8BAAC9',
    foliageType: 'acacia',
    trunkHex: '#63442E',
    canopyHex: '#496833',
    canopyAccentHex: '#5B7C41',
  },
};

// =============================================================================
// 80 REGIONAL STADIUM ARCHETYPES (20 EUROPE · 20 AMERICAS · 20 APAC · 20 AFRICA)
// =============================================================================

export const EUROPE_STADIUM_CATALOG: ReadonlyArray<RegionalStadiumArchetype> = [
  // --- EUROPE: SMALL (1k–8k) ---
  {
    id: 'eu_wallanlage_terrace',
    region: 'europe',
    name: 'German Wallanlage Park',
    shortName: 'Wallanlage',
    tagline: 'Tree-lined earthen terrace banks with classic corner masts',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'timber_pavilion',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'european_park',
    wallHex: '#8C6239',
    openAirCauldron: true,
  },
  {
    id: 'eu_english_parish_ground',
    region: 'europe',
    name: 'English Parish Ground',
    shortName: 'Parish Box',
    tagline: 'Red-brick non-league ground with pitched gable main stand',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofLandmark: 'craven_gable_pavilion',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'british_brick_town',
    wallHex: '#9E3E30',
  },
  {
    id: 'eu_alpine_timber_park',
    region: 'europe',
    name: 'Alpine Timber Park',
    shortName: 'Alpine Park',
    tagline: 'Cedar-clad mountain pavilion surrounded by tall conifers',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'timber_pavilion',
    roofLandmark: 'craven_gable_pavilion',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'alpine_pine',
    wallHex: '#9A6F46',
  },
  {
    id: 'eu_iberian_municipal_campo',
    region: 'europe',
    name: 'Iberian Municipal Campo',
    shortName: 'Campo Local',
    tagline: 'Sunlit stucco terrace walls with terracotta trim & open skies',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'mediterranean_stone',
    wallHex: '#EDE6D8',
    openAirCauldron: true,
  },
  {
    id: 'eu_nordic_forest_track',
    region: 'europe',
    name: 'Nordic Forest Track',
    shortName: 'Nordic Oval',
    tagline: 'Pine-ringed athletics pitch with brick-red cinder running lanes',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'olympic_track',
    facadeStyle: 'timber_pavilion',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'alpine_pine',
    wallHex: '#7E5E42',
    trackColor: '#B4533C',
    openAirCauldron: true,
  },

  // --- EUROPE: MEDIUM (8k–24k) ---
  {
    id: 'eu_victorian_brick_box',
    region: 'europe',
    name: 'Victorian Brick Box',
    shortName: 'Brick Box',
    tagline: 'Heritage red-brick facade with crisp lattice steel trusses',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofLandmark: 'craven_gable_pavilion',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'british_brick_town',
    wallHex: '#9E3E30',
  },
  {
    id: 'eu_german_kurve_arena',
    region: 'europe',
    name: 'German Kurve Arena',
    shortName: 'Kurve Box',
    tagline: 'Compact cantilevered steel box with angled corner struts',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'portal_glass_box',
    roofLandmark: 'magdeburg_steel_canopy',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'classic_corner',
    biome: 'european_park',
  },
  {
    id: 'eu_italian_comunale_oval',
    region: 'europe',
    name: 'Italian Comunale Oval',
    shortName: 'Comunale',
    tagline: 'Travertine stone colonnade surrounding a classic athletics track',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'olympic_track',
    facadeStyle: 'terracotta_arcade',
    roofLandmark: 'none',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'mediterranean_stone',
    wallHex: '#D8B392',
    trackColor: '#B4533C',
  },
  {
    id: 'eu_lowlands_glass_box',
    region: 'europe',
    name: 'Benelux Glass Cauldron',
    shortName: 'Glass Box',
    tagline: 'Tight steep rectangular stands wrapped in sleek metallic louvers',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'none',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'european_park',
    wallHex: '#CBD5E1',
  },
  {
    id: 'eu_central_steel_bowl',
    region: 'europe',
    name: 'Central Euro Steel Bowl',
    shortName: 'Steel Bowl',
    tagline: 'Ribbed concrete bowl with glowing corner glass floodlight towers',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'brutalist_ribs',
    roofLandmark: 'koln_corner_light_towers',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'classic_corner',
    biome: 'alpine_pine',
    wallHex: '#94A3B8',
    suppressCornerFloodlightPylons: true,
  },

  // --- EUROPE: LARGE (24k–52k) ---
  {
    id: 'eu_british_cantilever_fortress',
    region: 'europe',
    name: 'British Cantilever Fortress',
    shortName: 'Cantilever',
    tagline: 'Steep touchline stands crowned by twin steel roof arches',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofLandmark: 'anfield_twin_arches',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'british_brick_town',
    wallHex: '#9B3C2E',
  },
  {
    id: 'eu_bundesliga_glass_arena',
    region: 'europe',
    name: 'Bundesliga Glass Arena',
    shortName: 'Glass Arena',
    tagline: 'Four-stand rectangular German arena with illuminated glass corner towers',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'english_box',
    facadeStyle: 'portal_glass_box',
    roofLandmark: 'koln_corner_light_towers',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'center_halo',
    biome: 'european_park',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'eu_mediterranean_terracotta_bowl',
    region: 'europe',
    name: 'Continental Athletics Oval',
    shortName: 'Athletics Oval',
    tagline: 'Classic European athletics stadium with running track and stone arcades',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'olympic_track',
    facadeStyle: 'terracotta_arcade',
    roofLandmark: 'twin_wing_arches',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'mediterranean_stone',
    wallHex: '#D5A77E',
    trackColor: '#B4533C',
  },
  {
    id: 'eu_french_cable_stayed_arena',
    region: 'europe',
    name: 'Continental Cable-Stayed Bowl',
    shortName: 'Cable Bowl',
    tagline: 'Soaring exterior corner stay masts suspending a crisp halo ring',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'none',
    defaultRoofType: 'cable_tension',
    defaultFloodlightType: 'halo_paddles',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'european_park',
    wallHex: '#CBD5E1',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'eu_turkish_stepped_cauldron',
    region: 'europe',
    name: 'Anatolian Stepped Fortress',
    shortName: 'Stepped Bowl',
    tagline: 'Intimidating twin-needle tension pylons over a steep vocal bowl',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofLandmark: 'twin_needle_pylons',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'mediterranean_stone',
    suppressCornerFloodlightPylons: true,
  },

  // --- EUROPE: COLOSSUS (52k+) ---
  {
    id: 'eu_etfe_cushion_cathedral',
    region: 'europe',
    name: 'ETFE Cushion Cathedral',
    shortName: 'ETFE Dome',
    tagline: 'Illuminated diamond-quilted membrane shell glowing at night',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'etfe_diamond_cushions',
    roofLandmark: 'none',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'center_halo',
    biome: 'european_park',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'eu_euro_sky_arch_national',
    region: 'europe',
    name: 'Euro Sky-Arch Cathedral',
    shortName: 'Sky Arch',
    tagline: 'Monumental illuminated parabolic arch spanning a 3-tier bowl',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'none',
    defaultRoofType: 'arch_crown',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'british_brick_town',
    wallHex: '#D1D9E4',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'eu_heritage_olympic_colonnade',
    region: 'europe',
    name: 'Imperial Olympic Colonnade',
    shortName: 'Olympic Bowl',
    tagline: 'Monumental limestone colonnade, blue track & marathon gate',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'olympic_track',
    facadeStyle: 'colonnade_oval',
    roofLandmark: 'olympiastadion_cantilever',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'halo_paddles',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'european_park',
    wallHex: '#E2DACB',
    trackColor: '#2563EB',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'eu_san_siro_girder_giant',
    region: 'europe',
    name: 'Lombard Helical Giant',
    shortName: 'Helical Giant',
    tagline: 'Four colossal spiral concrete corner towers & bold roof girders',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'english_box',
    facadeStyle: 'helical_ramps',
    roofLandmark: 'san_siro_red_girders',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'mediterranean_stone',
    wallHex: '#CBD5E1',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'eu_iberian_quad_arch_bowl',
    region: 'europe',
    name: 'Iberian Quad-Arch Colossus',
    shortName: 'Quad Arch',
    tagline: 'Four sweeping structural roof arches cradling a sunlit mega-bowl',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofLandmark: 'luz_quad_arches',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'halo_paddles',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'mediterranean_stone',
    suppressCornerFloodlightPylons: true,
  },
];

export const AMERICAS_STADIUM_CATALOG: ReadonlyArray<RegionalStadiumArchetype> = [
  // --- AMERICAS: SMALL (1k–8k) ---
  {
    id: 'am_barrio_concrete_terrace',
    region: 'americas',
    name: 'Barrio Concrete Terrace',
    shortName: 'Barrio Park',
    tagline: 'Painted concrete neighborhood terraces shaded by palms',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'mosaic_concrete',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'latin_tropical',
    wallHex: '#E0C8A8',
    openAirCauldron: true,
  },
  {
    id: 'am_usl_modular_bleachers',
    region: 'americas',
    name: 'USL Modular Steel Park',
    shortName: 'Modular Park',
    tagline: 'Galvanized corrugated steel stands with crisp sideline masts',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'corrugated_steel',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'americas_urban',
    wallHex: '#8E9BAA',
    openAirCauldron: true,
  },
  {
    id: 'am_andean_highland_ground',
    region: 'americas',
    name: 'Andean Highland Terrace',
    shortName: 'Andean Park',
    tagline: 'High-altitude stone-faced concrete banks in mountain air',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'brutalist_ribs',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'andean_highland',
    wallHex: '#B9B1A3',
    openAirCauldron: true,
  },
  {
    id: 'am_hacienda_clay_ground',
    region: 'americas',
    name: 'Hacienda Stucco Ground',
    shortName: 'Hacienda',
    tagline: 'Warm lime-white stucco walls & terracotta arches under open skies',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'english_box',
    facadeStyle: 'terracotta_arcade',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'latin_tropical',
    wallHex: '#D8A27C',
    openAirCauldron: true,
  },
  {
    id: 'am_collegiate_turf_oval',
    region: 'americas',
    name: 'Collegiate Track Bowl',
    shortName: 'Campus Oval',
    tagline: 'University athletics oval with open bleacher curves & track',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'olympic_track',
    facadeStyle: 'corrugated_steel',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'americas_urban',
    wallHex: '#94A3B8',
    trackColor: '#B4533C',
    openAirCauldron: true,
  },

  // --- AMERICAS: MEDIUM (8k–24k) ---
  {
    id: 'am_mls_compact_canopy',
    region: 'americas',
    name: 'MLS Soccer-Specific Park',
    shortName: 'MLS Park',
    tagline: 'Steep supporters-end box wrapped in modern steel & twin wings',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'tension_sail_wings',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'americas_urban',
    wallHex: '#CBD5E1',
  },
  {
    id: 'am_brazilian_municipal_bowl',
    region: 'americas',
    name: 'Estádio Municipal Bowl',
    shortName: 'Municipal',
    tagline: 'Sunlit concrete oval surrounded by tall tropical palms',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'mosaic_concrete',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'latin_tropical',
    wallHex: '#DFD2BE',
    openAirCauldron: true,
  },
  {
    id: 'am_argentine_cancha_box',
    region: 'americas',
    name: 'Rioplatense Steep Cancha',
    shortName: 'Cancha Box',
    tagline: 'Tight vertical concrete terraces stacked right on the touchline',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'brutalist_ribs',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'americas_urban',
    wallHex: '#B8C0C8',
    openAirCauldron: true,
    southAmericanVipBalconies: true,
  },
  {
    id: 'am_pacific_northwest_timber',
    region: 'americas',
    name: 'Cascadia Timber Box',
    shortName: 'Cascadia Box',
    tagline: 'Cedar-beamed North American ground nestled among tall pines',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'timber_pavilion',
    roofLandmark: 'craven_gable_pavilion',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'alpine_pine',
    wallHex: '#8E6440',
  },
  {
    id: 'am_colombian_mountain_oval',
    region: 'americas',
    name: 'Cordillera Athletics Bowl',
    shortName: 'Cordillera',
    tagline: 'High-altitude ribbed concrete oval with vibrant track surround',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'olympic_track',
    facadeStyle: 'brutalist_ribs',
    roofLandmark: 'tension_sail_wings',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'andean_highland',
    wallHex: '#C5BEB2',
    trackColor: '#C25A3C',
  },

  // --- AMERICAS: LARGE (24k–52k) ---
  {
    id: 'am_sudamericano_vip_balcony',
    region: 'americas',
    name: 'Sudamericano VIP Balcony Bowl',
    shortName: 'VIP Balconies',
    tagline: 'Four-stand South American cauldron crowned with tiered VIP lounges & balconies',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'english_box',
    facadeStyle: 'concrete_palcos_box',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'americas_urban',
    wallHex: '#CBD5E1',
    openAirCauldron: true,
    southAmericanVipBalconies: true,
  },
  {
    id: 'am_mls_wing_canopy_arena',
    region: 'americas',
    name: 'MLS Wing-Canopy Arena',
    shortName: 'Wing Arena',
    tagline: 'Modern North American sculpted glass & wing-canopy soccer stadium',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'portal_glass_box',
    roofLandmark: 'tension_sail_wings',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'americas_urban',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'am_libertadores_open_cauldron',
    region: 'americas',
    name: 'Libertadores Concrete Bowl',
    shortName: 'Libertadores',
    tagline: 'Sweeping South American concrete cauldron with stacked executive balcony suites',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'concrete_cauldron',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'latin_tropical',
    wallHex: '#CBD5E1',
    openAirCauldron: true,
    southAmericanVipBalconies: true,
  },
  {
    id: 'am_mexican_volcano_bowl',
    region: 'americas',
    name: 'Altiplano Terracotta Bowl',
    shortName: 'Altiplano',
    tagline: 'Steep stepped concrete caldera with twin steel skyline arches',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'terracotta_arcade',
    roofLandmark: 'twin_wing_arches',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'halo_paddles',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'andean_highland',
    wallHex: '#D5A079',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'am_usa_baseball_conversion',
    region: 'americas',
    name: 'Ballpark Soccer Conversion',
    shortName: 'Ballpark Field',
    tagline: 'Rare US major-league baseball park adapted with outfield wall & diamond apron',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'english_box',
    facadeStyle: 'colonnade_oval',
    roofLandmark: 'none',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'americas_urban',
    wallHex: '#E2DACB',
    isBaseballConversion: true,
  },

  // --- AMERICAS: COLOSSUS (52k+) ---
  {
    id: 'am_maracana_spoke_colossus',
    region: 'americas',
    name: 'Carioca Radial Colossus',
    shortName: 'Carioca Giant',
    tagline: 'Sweeping sunlit tension-ring mega-bowl framed by tall royal palms',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'colonnade_oval',
    roofLandmark: 'lotus_petal_ring',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'latin_tropical',
    wallHex: '#EAE3D5',
    southAmericanVipBalconies: true,
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'am_aztec_steep_crater',
    region: 'americas',
    name: 'Aztec Concrete Crater',
    shortName: 'Aztec Crater',
    tagline: 'Towering ribbed brutalist megastructure with soaring wing beams',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'brutalist_ribs',
    roofLandmark: 'san_siro_red_girders',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'andean_highland',
    wallHex: '#C2C8CE',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'am_north_american_sky_dome',
    region: 'americas',
    name: 'North American Sky-Arch Dome',
    shortName: 'Sky-Arch Dome',
    tagline: 'Futuristic glass-and-steel mega-bowl with glowing sky arch & halo',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'solar_panel_oval',
    roofLandmark: 'none',
    defaultRoofType: 'arch_crown',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'center_halo',
    biome: 'americas_urban',
    wallHex: '#2A4A73',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'am_monumental_plate_oval',
    region: 'americas',
    name: 'Monumental River Bowl',
    shortName: 'Monumental',
    tagline: 'Immense multi-tier South American athletics & football colosseum',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'olympic_track',
    facadeStyle: 'mosaic_concrete',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'twin_towers',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'americas_urban',
    wallHex: '#DCE1E6',
    trackColor: '#475569',
    openAirCauldron: true,
    southAmericanVipBalconies: true,
  },
  {
    id: 'am_americas_solar_cathedral',
    region: 'americas',
    name: 'Solar-Sail Mega Cathedral',
    shortName: 'Solar Mega',
    tagline: 'Illuminated ETFE diamond dome with four structural quad arches',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'etfe_diamond_cushions',
    roofLandmark: 'luz_quad_arches',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'center_halo',
    biome: 'americas_urban',
    suppressCornerFloodlightPylons: true,
  },
];

export const APAC_STADIUM_CATALOG: ReadonlyArray<RegionalStadiumArchetype> = [
  // --- APAC: SMALL (1k–8k) ---
  {
    id: 'ap_suburban_jpark_ground',
    region: 'apac',
    name: 'Suburban J-Park Ground',
    shortName: 'J-Park',
    tagline: 'Manicured neighborhood park pitch framed by cherry-blossom groves',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'bamboo_louver',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'apac_zen_park',
    wallHex: '#C7A983',
    openAirCauldron: true,
  },
  {
    id: 'ap_australian_coastal_oval',
    region: 'apac',
    name: 'Australian Coastal Oval',
    shortName: 'Coastal Oval',
    tagline: 'Sun-drenched Pacific oval ringed by sandy paths & palm trees',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'olympic_track',
    facadeStyle: 'corrugated_steel',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'pacific_coastal',
    wallHex: '#94A3B8',
    trackColor: '#C99668',
    openAirCauldron: true,
  },
  {
    id: 'ap_pacific_timber_pavilion',
    region: 'apac',
    name: 'Pacific Timber Pavilion',
    shortName: 'Timber Park',
    tagline: 'Natural timber-slat community ground with angled steel canopy',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'english_box',
    facadeStyle: 'timber_pavilion',
    roofLandmark: 'curved_eave_pagoda',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'pacific_coastal',
    wallHex: '#A67C52',
  },
  {
    id: 'ap_civic_athletics_park',
    region: 'apac',
    name: 'Civic Athletics Park',
    shortName: 'Civic Oval',
    tagline: 'Clean East Asian municipal track stadium with blue running lanes',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'olympic_track',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'apac_zen_park',
    wallHex: '#E8EDF2',
    trackColor: '#2563EB',
    openAirCauldron: true,
  },
  {
    id: 'ap_asean_palm_ground',
    region: 'apac',
    name: 'Monsoon Palm Ground',
    shortName: 'Palm Ground',
    tagline: 'Open-air tropical hillside terraces surrounded by coastal palms',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'pacific_coastal',
    wallHex: '#ECE6DA',
    openAirCauldron: true,
  },

  // --- APAC: MEDIUM (8k–24k) ---
  {
    id: 'ap_jleague_compact_box',
    region: 'apac',
    name: 'J-League Compact Box',
    shortName: 'J-League Box',
    tagline: 'Intimate dedicated football box with sweeping curved roof eaves',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'bamboo_louver',
    roofLandmark: 'curved_eave_pagoda',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'apac_zen_park',
    wallHex: '#C9AE89',
  },
  {
    id: 'ap_aleague_rectangular_park',
    region: 'apac',
    name: 'A-League Rectangular Bowl',
    shortName: 'A-League Box',
    tagline: 'Crisp Australian waterfront football box with twin sail wings',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'tension_sail_wings',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'pacific_coastal',
    wallHex: '#CFD8E3',
  },
  {
    id: 'ap_kleague_wave_bowl',
    region: 'apac',
    name: 'K-League Wave Bowl',
    shortName: 'Wave Bowl',
    tagline: 'Sculpted membrane wing canopy overlooking an emerald zen park',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'portal_glass_box',
    roofLandmark: 'tension_sail_wings',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'apac_zen_park',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_tropical_monsoon_oval',
    region: 'apac',
    name: 'Monsoon Athletics Oval',
    shortName: 'Monsoon Oval',
    tagline: 'Covered tropical oval arena with turquoise Olympic running track',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'olympic_track',
    facadeStyle: 'brutalist_ribs',
    roofLandmark: 'twin_wing_arches',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'pacific_coastal',
    wallHex: '#D1D5DB',
    trackColor: '#0D9488',
  },
  {
    id: 'ap_harbour_glass_box',
    region: 'apac',
    name: 'Harbour Glass Cauldron',
    shortName: 'Harbour Box',
    tagline: 'Solar-tinted glazed rectangular box with four corner light towers',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'solar_panel_oval',
    roofLandmark: 'koln_corner_light_towers',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'pacific_coastal',
    wallHex: '#2A4C72',
    suppressCornerFloodlightPylons: true,
  },

  // --- APAC: LARGE (24k–52k) ---
  {
    id: 'ap_samurai_eave_arena',
    region: 'apac',
    name: 'Samurai Curved-Eave Arena',
    shortName: 'Samurai Eave',
    tagline: 'Architectural cedar louver facade topped by sweeping curved eaves',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'bamboo_louver',
    roofLandmark: 'curved_eave_pagoda',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'apac_zen_park',
    wallHex: '#C9AD86',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_shinkansen_metallic_veil',
    region: 'apac',
    name: 'Shinkansen Metallic Veil',
    shortName: 'Metallic Veil',
    tagline: 'Aerodynamic silver louver shell with twin tension cable needles',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'twin_needle_pylons',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'apac_zen_park',
    wallHex: '#D5DEE8',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_australian_rectangular_cauldron',
    region: 'apac',
    name: 'Southern Cross Rectangular Bowl',
    shortName: 'Southern Cross',
    tagline: 'High-tech scalloped tension-sail canopy over steep rectangular stands',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'english_box',
    facadeStyle: 'portal_glass_box',
    roofLandmark: 'lotus_petal_ring',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'halo_paddles',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'pacific_coastal',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_east_asian_floating_halo',
    region: 'apac',
    name: 'East Asian Floating Halo',
    shortName: 'Floating Halo',
    tagline: 'Illuminated translucent shell with a suspended center-ring board',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'etfe_diamond_cushions',
    roofLandmark: 'london_stadium_halo',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'center_halo',
    biome: 'apac_zen_park',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_monsoon_dual_wing_stadium',
    region: 'apac',
    name: 'Monsoon Dual-Wing Bowl',
    shortName: 'Dual Wing',
    tagline: 'Soaring twin cantilever wings shielding fans from tropical skies',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'tension_sail_wings',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'pacific_coastal',
    wallHex: '#EDF0F4',
    suppressCornerFloodlightPylons: true,
  },

  // --- APAC: COLOSSUS (52k+) ---
  {
    id: 'ap_tokyo_bamboo_national',
    region: 'apac',
    name: 'National Bamboo-Eave Bowl',
    shortName: 'Bamboo Mega',
    tagline: 'Layered cedar-louver national stadium with sweeping timber eaves',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'olympic_track',
    facadeStyle: 'bamboo_louver',
    roofLandmark: 'curved_eave_pagoda',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'apac_zen_park',
    wallHex: '#C5A67E',
    trackColor: '#B4533C',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_lotus_petal_mega_arena',
    region: 'apac',
    name: 'Lotus-Petal Mega Arena',
    shortName: 'Lotus Arena',
    tagline: 'Scalloped white lotus-petal membrane crown with glowing ring lights',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'etfe_diamond_cushions',
    roofLandmark: 'lotus_petal_ring',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'center_halo',
    biome: 'apac_zen_park',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_yokohama_olympic_giant',
    region: 'apac',
    name: 'Pacific Multi-Ring Olympic',
    shortName: 'Pacific Oval',
    tagline: 'Colossal multi-ring athletics bowl with blue track & corner masts',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'olympic_track',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'none',
    defaultRoofType: 'cable_tension',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'apac_zen_park',
    wallHex: '#D8E0E8',
    trackColor: '#2563EB',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_melbourne_great_colosseum',
    region: 'apac',
    name: 'Antipodean Grand Colosseum',
    shortName: 'Grand Oval',
    tagline: 'Iconic southern-hemisphere super-bowl flanked by soaring light towers',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'solar_panel_oval',
    roofLandmark: 'koln_corner_light_towers',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'pacific_coastal',
    wallHex: '#284A70',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'ap_pacific_sky_arch_dome',
    region: 'apac',
    name: 'Pacific Sky-Arch Mega Dome',
    shortName: 'Pacific Arch',
    tagline: 'Futuristic parabolic sky-arch cathedral overlooking coastal palms',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'none',
    defaultRoofType: 'arch_crown',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'center_halo',
    biome: 'pacific_coastal',
    wallHex: '#D7E0E9',
    suppressCornerFloodlightPylons: true,
  },
];

export const AFRICA_STADIUM_CATALOG: ReadonlyArray<RegionalStadiumArchetype> = [
  // --- AFRICA: SMALL (1k–8k) ---
  {
    id: 'af_red_earth_community_pitch',
    region: 'africa',
    name: 'Red-Earth Community Pitch',
    shortName: 'Red-Earth',
    tagline: 'Warm laterite surrounds & flat-top acacias framing open terraces',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'corrugated_steel',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'african_red_earth',
    wallHex: '#B97A50',
    openAirCauldron: true,
  },
  {
    id: 'af_savanna_acacia_park',
    region: 'africa',
    name: 'Savanna Acacia Park',
    shortName: 'Savanna Park',
    tagline: 'Golden ochre parkland ground with simple concrete touchline banks',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'african_savanna',
    wallHex: '#E6D8BE',
    openAirCauldron: true,
  },
  {
    id: 'af_maghreb_whitewashed_ground',
    region: 'africa',
    name: 'Maghreb Whitewashed Ground',
    shortName: 'Maghreb Park',
    tagline: 'Crisp lime-white arched walls shaded by North African oasis palms',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'english_box',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'maghreb_terracotta',
    wallHex: '#F3ECE0',
    openAirCauldron: true,
  },
  {
    id: 'af_coastal_palm_township',
    region: 'africa',
    name: 'Coastal Palm Township Park',
    shortName: 'Township',
    tagline: 'Vibrant painted concrete community ground beneath coastal palms',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'open_terrace',
    facadeStyle: 'mosaic_concrete',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'maghreb_terracotta',
    wallHex: '#DEC29E',
    openAirCauldron: true,
  },
  {
    id: 'af_highland_cinder_oval',
    region: 'africa',
    name: 'Highland Clay Track Ground',
    shortName: 'Clay Oval',
    tagline: 'Open-air athletics oval with warm ochre running lanes',
    sizeBand: 'small',
    minCapacity: 1000,
    maxCapacity: 8000,
    baseStyle: 'olympic_track',
    facadeStyle: 'terracotta_arcade',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'retro_clock',
    biome: 'african_red_earth',
    wallHex: '#CC8B5E',
    trackColor: '#C27849',
    openAirCauldron: true,
  },

  // --- AFRICA: MEDIUM (8k–24k) ---
  {
    id: 'af_west_african_concrete_bowl',
    region: 'africa',
    name: 'West African Concrete Bowl',
    shortName: 'Sahel Bowl',
    tagline: 'Sun-baked ribbed concrete bowl on rich red-earth grounds',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'brutalist_ribs',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'african_red_earth',
    wallHex: '#D6B99B',
    openAirCauldron: true,
  },
  {
    id: 'af_atlas_terracotta_box',
    region: 'africa',
    name: 'Atlas Terracotta Cauldron',
    shortName: 'Atlas Box',
    tagline: 'Tight rectangular North African box with arched sandstone colonnades',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'terracotta_arcade',
    roofLandmark: 'tension_sail_wings',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'maghreb_terracotta',
    wallHex: '#D8A47A',
  },
  {
    id: 'af_east_african_highland_oval',
    region: 'africa',
    name: 'Rift Valley Athletics Bowl',
    shortName: 'Rift Oval',
    tagline: 'Classic savanna athletics bowl framed by flat-crown acacia trees',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'olympic_track',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'african_savanna',
    wallHex: '#E5DAC5',
    trackColor: '#B4533C',
    openAirCauldron: true,
  },
  {
    id: 'af_southern_sunshade_box',
    region: 'africa',
    name: 'Highveld Sun-Shade Box',
    shortName: 'Highveld Box',
    tagline: 'Steep rugby-and-football steel box with crisp truss shade roof',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'english_box',
    facadeStyle: 'corrugated_steel',
    roofLandmark: 'magdeburg_steel_canopy',
    defaultRoofType: 'truss_canopy',
    defaultFloodlightType: 'led_gantries',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'african_savanna',
    wallHex: '#9AA5B1',
  },
  {
    id: 'af_sahel_sandstone_colonnade',
    region: 'africa',
    name: 'Sahel Sandstone Colonnade',
    shortName: 'Sandstone',
    tagline: 'Warm carved sandstone arches encircling a lively regional bowl',
    sizeBand: 'medium',
    minCapacity: 8000,
    maxCapacity: 24000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'colonnade_oval',
    roofLandmark: 'none',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'classic_corner',
    biome: 'african_savanna',
    wallHex: '#DFCAA4',
  },

  // --- AFRICA: LARGE (24k–52k) ---
  {
    id: 'af_moroccan_sculpted_arena',
    region: 'africa',
    name: 'Moroccan Sculpted Bowl',
    shortName: 'Maghreb Bowl',
    tagline: 'Flowing ivory-and-terracotta colonnade topped by tension sail wings',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'tension_sail_wings',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'maghreb_terracotta',
    wallHex: '#EFE7D8',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'af_dakar_cable_ring_arena',
    region: 'africa',
    name: 'Atlantic Cable-Ring Arena',
    shortName: 'Cable Ring',
    tagline: 'Modern West African stayed-mast bowl with crisp white halo ring',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'metallic_louvers',
    roofLandmark: 'none',
    defaultRoofType: 'cable_tension',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'african_red_earth',
    wallHex: '#D6DDE4',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'af_casablanca_steep_cauldron',
    region: 'africa',
    name: 'Casablanca Steep Cauldron',
    shortName: 'Casa Bowl',
    tagline: 'Open-air double-tier concrete amphitheatre roaring beneath floodlights',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'concrete_cauldron',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'classic_pylons',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'maghreb_terracotta',
    wallHex: '#E3D9C8',
    openAirCauldron: true,
  },
  {
    id: 'af_kigali_savanna_pavilion',
    region: 'africa',
    name: 'Savanna Ceramic Pavilion',
    shortName: 'Ceramic Bowl',
    tagline: 'Warm ochre mosaic pottery facade with scalloped shade-petal roof',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'calabash_ceramic',
    roofLandmark: 'lotus_petal_ring',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'african_savanna',
    wallHex: '#C67B3E',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'af_lagos_national_track',
    region: 'africa',
    name: 'Equatorial National Track',
    shortName: 'National Oval',
    tagline: 'Grand ribbed brutalist athletics stadium surrounded by red earth',
    sizeBand: 'large',
    minCapacity: 24000,
    maxCapacity: 52000,
    baseStyle: 'olympic_track',
    facadeStyle: 'brutalist_ribs',
    roofLandmark: 'twin_wing_arches',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'twin_towers',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'african_red_earth',
    wallHex: '#CFC4B4',
    trackColor: '#B4533C',
    suppressCornerFloodlightPylons: true,
  },

  // --- AFRICA: COLOSSUS (52k+) ---
  {
    id: 'af_calabash_ceramic_colossus',
    region: 'africa',
    name: 'Calabash Ceramic Colossus',
    shortName: 'Calabash Giant',
    tagline: 'Iconic ochre-and-terracotta pottery shell inspired by African heritage',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'calabash_ceramic',
    roofLandmark: 'lotus_petal_ring',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'african_savanna',
    wallHex: '#C26D32',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'af_cairo_open_mega_cauldron',
    region: 'africa',
    name: 'Nile Open-Air Mega Bowl',
    shortName: 'Nile Giant',
    tagline: 'Colossal sunlit sandstone-and-concrete amphitheatre with athletics track',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'olympic_track',
    facadeStyle: 'colonnade_oval',
    roofLandmark: 'none',
    defaultRoofType: 'open_air',
    defaultFloodlightType: 'twin_towers',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'maghreb_terracotta',
    wallHex: '#E8DCC6',
    trackColor: '#2563EB',
    openAirCauldron: true,
  },
  {
    id: 'af_durban_sky_arch_cathedral',
    region: 'africa',
    name: 'Indian Ocean Sky-Arch Bowl',
    shortName: 'Ocean Arch',
    tagline: 'Soaring white parabolic arch rising dramatically over coastal palms',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'whitewashed_stucco',
    roofLandmark: 'none',
    defaultRoofType: 'arch_crown',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'center_halo',
    biome: 'maghreb_terracotta',
    wallHex: '#F2ECE2',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'af_cape_membrane_crown',
    region: 'africa',
    name: 'Cape Membrane Crown Bowl',
    shortName: 'Cape Crown',
    tagline: 'Translucent illuminated membrane bowl with four monumental roof arches',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'etfe_diamond_cushions',
    roofLandmark: 'luz_quad_arches',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'halo_paddles',
    defaultScoreboardType: 'ribbon_wall',
    biome: 'african_savanna',
    suppressCornerFloodlightPylons: true,
  },
  {
    id: 'af_abidjan_golden_arcade_giant',
    region: 'africa',
    name: 'Equatorial Grand Arcade Bowl',
    shortName: 'Grand Arcade',
    tagline: 'Monumental terracotta arch colonnade with twin needle tension masts',
    sizeBand: 'colossus',
    minCapacity: 52000,
    maxCapacity: 150000,
    baseStyle: 'continental_bowl',
    facadeStyle: 'terracotta_arcade',
    roofLandmark: 'twin_needle_pylons',
    defaultRoofType: 'floating_ring',
    defaultFloodlightType: 'modern_ring',
    defaultScoreboardType: 'dual_jumbotron',
    biome: 'african_red_earth',
    wallHex: '#CF8F62',
    suppressCornerFloodlightPylons: true,
  },
];

export const REGIONAL_STADIUM_CATALOG: ReadonlyArray<RegionalStadiumArchetype> = [
  ...EUROPE_STADIUM_CATALOG,
  ...AMERICAS_STADIUM_CATALOG,
  ...APAC_STADIUM_CATALOG,
  ...AFRICA_STADIUM_CATALOG,
];

const REGIONAL_BY_REGION: Record<StadiumRegionId, ReadonlyArray<RegionalStadiumArchetype>> = {
  europe: EUROPE_STADIUM_CATALOG,
  americas: AMERICAS_STADIUM_CATALOG,
  apac: APAC_STADIUM_CATALOG,
  africa: AFRICA_STADIUM_CATALOG,
};

const REGIONAL_BY_ID: Map<string, RegionalStadiumArchetype> = new Map(
  REGIONAL_STADIUM_CATALOG.map((item) => [item.id, item])
);

// =============================================================================
// COUNTRY -> REGION MAPPING (All 21 Playable Countries + World Cup Nations)
// =============================================================================

const AMERICAS_COUNTRY_CODES = new Set([
  'USA', 'CAN', 'MEX', 'BRA', 'ARG', 'COL', 'ECU',
  'URU', 'CHI', 'PER', 'PAR', 'VEN', 'BOL',
  'CRC', 'PAN', 'JAM', 'HON', 'SLV', 'GUA', 'TRI', 'HAI', 'CUB', 'DOM', 'NCA',
]);

const APAC_COUNTRY_CODES = new Set([
  'JPN', 'AUS', 'KOR', 'CHN', 'KSA', 'QAT', 'UAE', 'IRN', 'IRQ', 'UZB',
  'THA', 'VIE', 'IND', 'IDN', 'MAS', 'SGP', 'PHI', 'NZL', 'JOR', 'OMA',
  'BHR', 'KUW', 'SYR', 'LBN', 'PLE', 'PRK', 'HKG', 'TPE', 'FIJ', 'PNG', 'NCL',
]);

const AFRICA_COUNTRY_CODES = new Set([
  'MAR', 'EGY', 'SEN', 'NGA', 'CMR', 'GHA', 'CIV', 'ALG', 'TUN', 'RSA',
  'MLI', 'BFA', 'COD', 'ZAM', 'KEN', 'TAN', 'ANG', 'GAB', 'GUI', 'CPV',
  'UGA', 'ZIM', 'ETH', 'SUD', 'LBY', 'BEN', 'TOG', 'NAM', 'MOZ', 'MAD',
  'EQG', 'MTN', 'GAM', 'RWA', 'BDI', 'BOT', 'MWI', 'SLE', 'LBR', 'NIG',
]);

const EUROPE_COUNTRY_CODES = new Set([
  'GER', 'ENG', 'ESP', 'ITA', 'POR', 'FRA', 'TUR', 'SCO', 'WAL', 'POL',
  'AUT', 'SUI', 'NED', 'BEL', 'CRO', 'DEN', 'SWE', 'NOR', 'GRE', 'CZE',
  'SRB', 'UKR', 'IRL', 'NIR', 'ROU', 'HUN', 'FIN', 'ISL', 'SVK', 'SVN',
  'BUL', 'GEO', 'ALB', 'BIH', 'MKD', 'MNE', 'ISR', 'CYP', 'LUX', 'EST',
  'LVA', 'LTU', 'MLT', 'KAZ', 'ARM', 'AZE', 'BLR', 'RUS', 'FRO', 'AND', 'SMR',
]);

/**
 * Resolves any club or international nation code to its geographic stadium region.
 */
export function resolveClubStadiumRegion(country?: string | null): StadiumRegionId {
  const code = String(country || 'GER').trim().toUpperCase();
  if (AMERICAS_COUNTRY_CODES.has(code)) return 'americas';
  if (APAC_COUNTRY_CODES.has(code)) return 'apac';
  if (AFRICA_COUNTRY_CODES.has(code)) return 'africa';
  if (EUROPE_COUNTRY_CODES.has(code)) return 'europe';
  return 'europe';
}

export function getRegionDisplayMeta(region: StadiumRegionId): RegionDisplayMeta {
  return STADIUM_REGION_META[region];
}

/**
 * Strictly returns ONLY the 20 regional stadium archetypes exclusive to `region`.
 */
export function getRegionalStadiumCatalog(
  region: StadiumRegionId
): ReadonlyArray<RegionalStadiumArchetype> {
  return REGIONAL_BY_REGION[region];
}

export function getRegionalStadiumById(id?: string | null): RegionalStadiumArchetype | null {
  if (!id) return null;
  return REGIONAL_BY_ID.get(id) ?? null;
}

/**
 * Strict regional gate: returns true ONLY when `blueprintId` exists AND belongs to `region`.
 */
export function isRegionalStadiumAllowedForRegion(
  blueprintId: string | null | undefined,
  region: StadiumRegionId
): boolean {
  if (!blueprintId) return false;
  const found = REGIONAL_BY_ID.get(blueprintId);
  return Boolean(found && found.region === region);
}

/**
 * Maps a stadium seating capacity to one of the 4 regional size bands.
 */
export function resolveStadiumSizeBand(capacity: number): StadiumSizeBand {
  const cap = Math.max(500, Math.round(capacity || 10000));
  if (cap < 8000) return 'small';
  if (cap < 24000) return 'medium';
  if (cap < 52000) return 'large';
  return 'colossus';
}

function hashClubRegionalSeed(club: Pick<Club, 'id' | 'name' | 'country' | 'stadiumName'>): number {
  const key = `${club.country || 'GER'}|${club.id ?? 0}|${(club.name || '').toLowerCase()}|${(club.stadiumName || '').toLowerCase()}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export const COUNTRY_AUTHENTIC_ARCHETYPES: Record<
  string,
  Partial<Record<StadiumSizeBand, ReadonlyArray<string>>>
> = {
  // --- EUROPE ---
  ENG: {
    small: ['eu_english_parish_ground'],
    medium: ['eu_victorian_brick_box'],
    large: ['eu_british_cantilever_fortress'],
    colossus: ['eu_euro_sky_arch_national', 'eu_etfe_cushion_cathedral'],
  },
  SCO: {
    small: ['eu_english_parish_ground'],
    medium: ['eu_victorian_brick_box'],
    large: ['eu_british_cantilever_fortress'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  WAL: {
    small: ['eu_english_parish_ground'],
    medium: ['eu_victorian_brick_box'],
    large: ['eu_british_cantilever_fortress'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  GER: {
    small: ['eu_wallanlage_terrace', 'eu_nordic_forest_track', 'eu_alpine_timber_park'],
    medium: ['eu_german_kurve_arena', 'eu_italian_comunale_oval'],
    large: ['eu_bundesliga_glass_arena', 'eu_mediterranean_terracotta_bowl'],
    colossus: ['eu_heritage_olympic_colonnade', 'eu_etfe_cushion_cathedral'],
  },
  AUT: {
    small: ['eu_alpine_timber_park', 'eu_nordic_forest_track', 'eu_wallanlage_terrace'],
    medium: ['eu_central_steel_bowl', 'eu_german_kurve_arena'],
    large: ['eu_bundesliga_glass_arena'],
    colossus: ['eu_etfe_cushion_cathedral'],
  },
  SUI: {
    small: ['eu_alpine_timber_park', 'eu_nordic_forest_track'],
    medium: ['eu_central_steel_bowl', 'eu_german_kurve_arena'],
    large: ['eu_bundesliga_glass_arena'],
    colossus: ['eu_etfe_cushion_cathedral'],
  },
  POL: {
    small: ['eu_nordic_forest_track', 'eu_wallanlage_terrace'],
    medium: ['eu_german_kurve_arena', 'eu_central_steel_bowl', 'eu_lowlands_glass_box'],
    large: ['eu_bundesliga_glass_arena', 'eu_french_cable_stayed_arena'],
    colossus: ['eu_euro_sky_arch_national', 'eu_etfe_cushion_cathedral'],
  },
  SVK: {
    small: ['eu_wallanlage_terrace', 'eu_alpine_timber_park'],
    medium: ['eu_central_steel_bowl', 'eu_german_kurve_arena', 'eu_lowlands_glass_box'],
    large: ['eu_bundesliga_glass_arena', 'eu_french_cable_stayed_arena'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  CZE: {
    small: ['eu_wallanlage_terrace', 'eu_alpine_timber_park'],
    medium: ['eu_central_steel_bowl', 'eu_german_kurve_arena'],
    large: ['eu_bundesliga_glass_arena'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  HUN: {
    small: ['eu_wallanlage_terrace', 'eu_nordic_forest_track'],
    medium: ['eu_central_steel_bowl', 'eu_german_kurve_arena'],
    large: ['eu_bundesliga_glass_arena'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  CRO: {
    small: ['eu_iberian_municipal_campo', 'eu_nordic_forest_track'],
    medium: ['eu_italian_comunale_oval', 'eu_central_steel_bowl'],
    large: ['eu_mediterranean_terracotta_bowl', 'eu_turkish_stepped_cauldron'],
    colossus: ['eu_iberian_quad_arch_bowl', 'eu_heritage_olympic_colonnade'],
  },
  GRE: {
    small: ['eu_iberian_municipal_campo'],
    medium: ['eu_italian_comunale_oval', 'eu_central_steel_bowl'],
    large: ['eu_mediterranean_terracotta_bowl', 'eu_turkish_stepped_cauldron'],
    colossus: ['eu_heritage_olympic_colonnade', 'eu_iberian_quad_arch_bowl'],
  },
  SRB: {
    small: ['eu_iberian_municipal_campo', 'eu_wallanlage_terrace'],
    medium: ['eu_italian_comunale_oval', 'eu_central_steel_bowl'],
    large: ['eu_turkish_stepped_cauldron', 'eu_mediterranean_terracotta_bowl'],
    colossus: ['eu_heritage_olympic_colonnade'],
  },
  ITA: {
    small: ['eu_nordic_forest_track', 'eu_iberian_municipal_campo'],
    medium: ['eu_italian_comunale_oval', 'eu_german_kurve_arena', 'eu_central_steel_bowl'],
    large: ['eu_mediterranean_terracotta_bowl'],
    colossus: ['eu_san_siro_girder_giant', 'eu_heritage_olympic_colonnade'],
  },
  ESP: {
    small: ['eu_iberian_municipal_campo', 'eu_nordic_forest_track'],
    medium: ['eu_italian_comunale_oval', 'eu_german_kurve_arena', 'eu_central_steel_bowl'],
    large: ['eu_mediterranean_terracotta_bowl', 'eu_turkish_stepped_cauldron'],
    colossus: ['eu_iberian_quad_arch_bowl', 'eu_etfe_cushion_cathedral'],
  },
  POR: {
    small: ['eu_iberian_municipal_campo', 'eu_nordic_forest_track'],
    medium: ['eu_italian_comunale_oval', 'eu_lowlands_glass_box', 'eu_central_steel_bowl'],
    large: ['eu_mediterranean_terracotta_bowl', 'eu_french_cable_stayed_arena'],
    colossus: ['eu_iberian_quad_arch_bowl', 'eu_euro_sky_arch_national'],
  },
  FRA: {
    small: ['eu_wallanlage_terrace', 'eu_nordic_forest_track'],
    medium: ['eu_lowlands_glass_box', 'eu_german_kurve_arena', 'eu_italian_comunale_oval', 'eu_central_steel_bowl'],
    large: ['eu_french_cable_stayed_arena', 'eu_bundesliga_glass_arena'],
    colossus: ['eu_euro_sky_arch_national', 'eu_etfe_cushion_cathedral'],
  },
  NED: {
    small: ['eu_wallanlage_terrace', 'eu_nordic_forest_track'],
    medium: ['eu_lowlands_glass_box'],
    large: ['eu_french_cable_stayed_arena', 'eu_bundesliga_glass_arena'],
    colossus: ['eu_etfe_cushion_cathedral'],
  },
  BEL: {
    small: ['eu_wallanlage_terrace', 'eu_nordic_forest_track'],
    medium: ['eu_lowlands_glass_box'],
    large: ['eu_french_cable_stayed_arena'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  TUR: {
    small: ['eu_iberian_municipal_campo', 'eu_nordic_forest_track'],
    medium: ['eu_central_steel_bowl', 'eu_german_kurve_arena', 'eu_italian_comunale_oval'],
    large: ['eu_turkish_stepped_cauldron'],
    colossus: ['eu_san_siro_girder_giant', 'eu_euro_sky_arch_national'],
  },
  SWE: {
    small: ['eu_nordic_forest_track', 'eu_alpine_timber_park'],
    medium: ['eu_central_steel_bowl', 'eu_lowlands_glass_box', 'eu_italian_comunale_oval'],
    large: ['eu_bundesliga_glass_arena'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  NOR: {
    small: ['eu_nordic_forest_track', 'eu_alpine_timber_park'],
    medium: ['eu_central_steel_bowl', 'eu_lowlands_glass_box', 'eu_italian_comunale_oval'],
    large: ['eu_bundesliga_glass_arena'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  DEN: {
    small: ['eu_nordic_forest_track', 'eu_alpine_timber_park'],
    medium: ['eu_lowlands_glass_box', 'eu_italian_comunale_oval', 'eu_central_steel_bowl'],
    large: ['eu_bundesliga_glass_arena'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  FIN: {
    small: ['eu_nordic_forest_track', 'eu_alpine_timber_park'],
    medium: ['eu_central_steel_bowl', 'eu_lowlands_glass_box'],
    large: ['eu_bundesliga_glass_arena'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  IRL: {
    small: ['eu_english_parish_ground'],
    medium: ['eu_victorian_brick_box'],
    large: ['eu_british_cantilever_fortress'],
    colossus: ['eu_euro_sky_arch_national'],
  },
  // --- AMERICAS ---
  USA: {
    small: ['am_usl_modular_bleachers', 'am_collegiate_turf_oval'],
    medium: ['am_mls_compact_canopy', 'am_pacific_northwest_timber'],
    large: ['am_mls_wing_canopy_arena'],
    colossus: ['am_north_american_sky_dome', 'am_americas_solar_cathedral'],
  },
  CAN: {
    small: ['am_usl_modular_bleachers', 'am_collegiate_turf_oval'],
    medium: ['am_pacific_northwest_timber', 'am_mls_compact_canopy'],
    large: ['am_mls_wing_canopy_arena'],
    colossus: ['am_north_american_sky_dome'],
  },
  BRA: {
    small: ['am_barrio_concrete_terrace', 'am_hacienda_clay_ground'],
    medium: ['am_brazilian_municipal_bowl'],
    large: ['am_libertadores_open_cauldron', 'am_sudamericano_vip_balcony'],
    colossus: ['am_maracana_spoke_colossus'],
  },
  ARG: {
    small: ['am_barrio_concrete_terrace'],
    medium: ['am_argentine_cancha_box'],
    large: ['am_sudamericano_vip_balcony', 'am_libertadores_open_cauldron'],
    colossus: ['am_monumental_plate_oval'],
  },
  URU: {
    small: ['am_barrio_concrete_terrace'],
    medium: ['am_argentine_cancha_box'],
    large: ['am_sudamericano_vip_balcony', 'am_libertadores_open_cauldron'],
    colossus: ['am_monumental_plate_oval'],
  },
  PAR: {
    small: ['am_barrio_concrete_terrace', 'am_hacienda_clay_ground'],
    medium: ['am_argentine_cancha_box', 'am_brazilian_municipal_bowl'],
    large: ['am_sudamericano_vip_balcony', 'am_libertadores_open_cauldron'],
    colossus: ['am_monumental_plate_oval', 'am_maracana_spoke_colossus'],
  },
  CHI: {
    small: ['am_andean_highland_ground', 'am_barrio_concrete_terrace'],
    medium: ['am_colombian_mountain_oval', 'am_argentine_cancha_box'],
    large: ['am_sudamericano_vip_balcony', 'am_libertadores_open_cauldron'],
    colossus: ['am_monumental_plate_oval'],
  },
  PER: {
    small: ['am_andean_highland_ground', 'am_barrio_concrete_terrace'],
    medium: ['am_colombian_mountain_oval', 'am_brazilian_municipal_bowl'],
    large: ['am_libertadores_open_cauldron', 'am_sudamericano_vip_balcony'],
    colossus: ['am_monumental_plate_oval', 'am_maracana_spoke_colossus'],
  },
  BOL: {
    small: ['am_andean_highland_ground'],
    medium: ['am_colombian_mountain_oval'],
    large: ['am_mexican_volcano_bowl', 'am_libertadores_open_cauldron'],
    colossus: ['am_aztec_steep_crater', 'am_monumental_plate_oval'],
  },
  MEX: {
    small: ['am_hacienda_clay_ground', 'am_andean_highland_ground'],
    medium: ['am_colombian_mountain_oval', 'am_brazilian_municipal_bowl'],
    large: ['am_mexican_volcano_bowl', 'am_libertadores_open_cauldron'],
    colossus: ['am_aztec_steep_crater'],
  },
  COL: {
    small: ['am_andean_highland_ground'],
    medium: ['am_colombian_mountain_oval'],
    large: ['am_sudamericano_vip_balcony', 'am_libertadores_open_cauldron', 'am_mexican_volcano_bowl'],
    colossus: ['am_aztec_steep_crater', 'am_maracana_spoke_colossus'],
  },
  ECU: {
    small: ['am_andean_highland_ground'],
    medium: ['am_colombian_mountain_oval'],
    large: ['am_sudamericano_vip_balcony', 'am_mexican_volcano_bowl', 'am_libertadores_open_cauldron'],
    colossus: ['am_aztec_steep_crater'],
  },
  // --- APAC ---
  JPN: {
    small: ['ap_suburban_jpark_ground', 'ap_pacific_timber_pavilion'],
    medium: ['ap_jleague_compact_box', 'ap_harbour_glass_box'],
    large: ['ap_samurai_eave_arena', 'ap_shinkansen_metallic_veil'],
    colossus: ['ap_tokyo_bamboo_national', 'ap_yokohama_olympic_giant'],
  },
  AUS: {
    small: ['ap_australian_coastal_oval'],
    medium: ['ap_aleague_rectangular_park', 'ap_harbour_glass_box'],
    large: ['ap_australian_rectangular_cauldron'],
    colossus: ['ap_melbourne_great_colosseum', 'ap_pacific_sky_arch_dome'],
  },
  NZL: {
    small: ['ap_australian_coastal_oval'],
    medium: ['ap_aleague_rectangular_park', 'ap_harbour_glass_box'],
    large: ['ap_australian_rectangular_cauldron'],
    colossus: ['ap_pacific_sky_arch_dome'],
  },
  KOR: {
    small: ['ap_civic_athletics_park', 'ap_suburban_jpark_ground', 'ap_pacific_timber_pavilion'],
    medium: ['ap_kleague_wave_bowl', 'ap_tropical_monsoon_oval', 'ap_harbour_glass_box'],
    large: ['ap_east_asian_floating_halo'],
    colossus: ['ap_lotus_petal_mega_arena'],
  },
  CHN: {
    small: ['ap_civic_athletics_park'],
    medium: ['ap_kleague_wave_bowl'],
    large: ['ap_east_asian_floating_halo'],
    colossus: ['ap_lotus_petal_mega_arena'],
  },
  IDN: {
    small: ['ap_asean_palm_ground'],
    medium: ['ap_tropical_monsoon_oval'],
    large: ['ap_monsoon_dual_wing_stadium'],
    colossus: ['ap_pacific_sky_arch_dome'],
  },
  IND: {
    small: ['ap_asean_palm_ground', 'ap_civic_athletics_park'],
    medium: ['ap_tropical_monsoon_oval', 'ap_kleague_wave_bowl'],
    large: ['ap_monsoon_dual_wing_stadium'],
    colossus: ['ap_pacific_sky_arch_dome', 'ap_lotus_petal_mega_arena'],
  },
  THA: {
    small: ['ap_asean_palm_ground'],
    medium: ['ap_tropical_monsoon_oval'],
    large: ['ap_monsoon_dual_wing_stadium'],
    colossus: ['ap_pacific_sky_arch_dome'],
  },
  KSA: {
    small: ['ap_civic_athletics_park'],
    medium: ['ap_harbour_glass_box'],
    large: ['ap_east_asian_floating_halo', 'ap_monsoon_dual_wing_stadium'],
    colossus: ['ap_pacific_sky_arch_dome', 'ap_lotus_petal_mega_arena'],
  },
  QAT: {
    small: ['ap_civic_athletics_park'],
    medium: ['ap_harbour_glass_box'],
    large: ['ap_east_asian_floating_halo'],
    colossus: ['ap_lotus_petal_mega_arena', 'ap_pacific_sky_arch_dome'],
  },
  // --- AFRICA ---
  MAR: {
    small: ['af_maghreb_whitewashed_ground'],
    medium: ['af_atlas_terracotta_box'],
    large: ['af_moroccan_sculpted_arena', 'af_casablanca_steep_cauldron'],
    colossus: ['af_cairo_open_mega_cauldron'],
  },
  EGY: {
    small: ['af_maghreb_whitewashed_ground'],
    medium: ['af_atlas_terracotta_box'],
    large: ['af_casablanca_steep_cauldron'],
    colossus: ['af_cairo_open_mega_cauldron'],
  },
  TUN: {
    small: ['af_maghreb_whitewashed_ground'],
    medium: ['af_atlas_terracotta_box'],
    large: ['af_moroccan_sculpted_arena'],
    colossus: ['af_cairo_open_mega_cauldron'],
  },
  ALG: {
    small: ['af_maghreb_whitewashed_ground'],
    medium: ['af_atlas_terracotta_box'],
    large: ['af_casablanca_steep_cauldron'],
    colossus: ['af_cairo_open_mega_cauldron'],
  },
  RSA: {
    small: ['af_savanna_acacia_park'],
    medium: ['af_southern_sunshade_box'],
    large: ['af_kigali_savanna_pavilion'],
    colossus: ['af_calabash_ceramic_colossus', 'af_durban_sky_arch_cathedral', 'af_cape_membrane_crown'],
  },
  NGA: {
    small: ['af_red_earth_community_pitch'],
    medium: ['af_west_african_concrete_bowl'],
    large: ['af_lagos_national_track', 'af_dakar_cable_ring_arena'],
    colossus: ['af_abidjan_golden_arcade_giant'],
  },
  SEN: {
    small: ['af_red_earth_community_pitch'],
    medium: ['af_west_african_concrete_bowl'],
    large: ['af_dakar_cable_ring_arena'],
    colossus: ['af_abidjan_golden_arcade_giant'],
  },
  GHA: {
    small: ['af_red_earth_community_pitch'],
    medium: ['af_west_african_concrete_bowl'],
    large: ['af_lagos_national_track'],
    colossus: ['af_abidjan_golden_arcade_giant'],
  },
  CIV: {
    small: ['af_red_earth_community_pitch'],
    medium: ['af_west_african_concrete_bowl'],
    large: ['af_dakar_cable_ring_arena'],
    colossus: ['af_abidjan_golden_arcade_giant'],
  },
  CMR: {
    small: ['af_red_earth_community_pitch'],
    medium: ['af_west_african_concrete_bowl'],
    large: ['af_lagos_national_track'],
    colossus: ['af_abidjan_golden_arcade_giant'],
  },
};

/**
 * Deterministically resolves a club's real-life regional stadium archetype:
 * 1. If `explicitBlueprintId` (or `club.stadiumBlueprintId`) is provided AND belongs to the club's region, return it.
 *    Cross-region blueprint IDs are strictly rejected and fall back to the club's own region!
 * 2. Otherwise, pick the authentic pre-defined country + capacity archetype for the club's real-life region,
 *    keeping every league visually authentic across all 80 regional designs.
 */
export function resolveClubRegionalStadium(
  club: Pick<
    Club,
    'id' | 'name' | 'country' | 'stadium' | 'stadiumName' | 'stadiumStyle' | 'stadiumBlueprintId'
  >,
  effectiveCapacity?: number,
  explicitBlueprintId?: string | null,
  preferredBaseStyle?: StadiumArchitectureStyle | null
): RegionalStadiumArchetype {
  const region = resolveClubStadiumRegion(club.country);
  const candidateExplicit = explicitBlueprintId ?? club.stadiumBlueprintId;
  if (candidateExplicit && isRegionalStadiumAllowedForRegion(candidateExplicit, region)) {
    return REGIONAL_BY_ID.get(candidateExplicit)!;
  }

  const catalog = REGIONAL_BY_REGION[region];
  const cap = Math.max(500, Math.round(effectiveCapacity ?? club.stadium ?? 12000));
  const sizeBand = resolveStadiumSizeBand(cap);
  const country = String(club.country || '').toUpperCase();
  const bandPool = catalog.filter(
    (item) => item.sizeBand === sizeBand && (!item.isBaseballConversion || country === 'USA')
  );
  const seed = hashClubRegionalSeed(club);

  // 1. Prefer real-life country-accurate authentic stadium archetypes for this capacity band
  const desiredBase = preferredBaseStyle ?? club.stadiumStyle ?? null;
  const authenticIds = COUNTRY_AUTHENTIC_ARCHETYPES[country]?.[sizeBand];
  const authenticPool = (authenticIds || [])
    .map((id) => REGIONAL_BY_ID.get(id))
    .filter((x): x is RegionalStadiumArchetype => Boolean(x && x.region === region));

  // Rare US baseball-stadium conversion (~10% of large non-iconic US clubs; never in Canada or South America!)
  if (country === 'USA' && sizeBand === 'large' && seed % 10 === 0) {
    const ballpark = REGIONAL_BY_ID.get('am_usa_baseball_conversion');
    if (ballpark && (!desiredBase || desiredBase === 'english_box' || desiredBase === 'continental_bowl')) {
      return ballpark;
    }
  }

  if (desiredBase) {
    // First look for a country-authentic blueprint that matches the club's true architectural shape
    // (e.g., German running-track stadium vs German 4-stand rectangular arena vs English open-corner box)
    const authenticMatchingBase = authenticPool.filter((item) => item.baseStyle === desiredBase);
    if (authenticMatchingBase.length > 0) {
      return authenticMatchingBase[seed % authenticMatchingBase.length];
    }
    // Keep US & Canadian clubs strictly inside modern North American stadiums (never fall into South American VIP concrete or baseball conversions!)
    if ((country === 'USA' || country === 'CAN') && authenticPool.length > 0) {
      return authenticPool[seed % authenticPool.length];
    }
    // Never leak US baseball-conversion into South American / Mexican clubs
    const styleInBand = bandPool.filter(
      (item) => item.baseStyle === desiredBase && (!item.isBaseballConversion || country === 'USA')
    );
    if (styleInBand.length > 0) {
      return styleInBand[seed % styleInBand.length];
    }
  }

  if (authenticPool.length > 0) {
    return authenticPool[seed % authenticPool.length];
  }

  // 2. Match explicit legacy baseStyle across region if no same-band match existed
  let pool = bandPool;
  if (desiredBase) {
    const styleInRegion = catalog.filter(
      (item) => item.baseStyle === desiredBase && (!item.isBaseballConversion || country === 'USA')
    );
    if (styleInRegion.length > 0) {
      pool = styleInRegion;
    }
  }

  return pool[seed % pool.length];
}

/**
 * Returns ONLY the curated, size-appropriate remodel blueprints for a club's Venue Studio
 * (3–4 realistic alternative stadiums matching the club's region and current capacity band,
 * excluding the club's already-pre-defined authentic default ground).
 */
export function getCuratedRegionalRemodelOptions(
  club: Pick<
    Club,
    'id' | 'name' | 'country' | 'stadium' | 'stadiumName' | 'stadiumStyle' | 'stadiumBlueprintId'
  >,
  effectiveCapacity?: number,
  explicitBlueprintId?: string | null,
  preferredBaseStyle?: StadiumArchitectureStyle | null
): ReadonlyArray<RegionalStadiumArchetype> {
  const region = resolveClubStadiumRegion(club.country);
  const cap = Math.max(500, Math.round(effectiveCapacity ?? club.stadium ?? 12000));
  const sizeBand = resolveStadiumSizeBand(cap);
  const defaultArchetype = resolveClubRegionalStadium(
    { ...club, stadiumBlueprintId: undefined },
    cap,
    null,
    preferredBaseStyle
  );

  // Only show the alternative archetypes in this club's own region AND current capacity tier (max 4),
  // keeping rare US baseball-conversion stadiums strictly scoped to USA clubs
  const isUsaClub = (club.country || '').trim().toUpperCase() === 'USA';
  const sameBandAlternatives = REGIONAL_BY_REGION[region].filter(
    (item) =>
      item.sizeBand === sizeBand &&
      item.id !== defaultArchetype.id &&
      (!item.isBaseballConversion || isUsaClub)
  );

  const result: RegionalStadiumArchetype[] = [...sameBandAlternatives];

  // If the player previously commissioned a valid same-region blueprint from another band before expanding, keep it visible
  const activeId = explicitBlueprintId ?? club.stadiumBlueprintId;
  if (
    activeId &&
    activeId !== defaultArchetype.id &&
    isRegionalStadiumAllowedForRegion(activeId, region) &&
    !result.some((item) => item.id === activeId)
  ) {
    const activeBp = REGIONAL_BY_ID.get(activeId);
    if (activeBp) {
      result.unshift(activeBp);
    }
  }

  return result;
}

/**
 * Resolves the authentic geographic biome for any country (all 36 base + mod nations
 * and World Cup / custom mod countries) so clubs never inherit another nation's sky,
 * terrain, or foliage from a shared stadium blueprint (e.g., Benfica/Galatasaray
 * never get British grey brick skies, and Indian/Indonesian clubs never get Japanese sakura).
 */
export function resolveCountryBiomeId(
  country?: string | null,
  fallbackBiome?: RegionalBiomeId | null
): RegionalBiomeId {
  const code = String(country || '').trim().toUpperCase();
  if (!code) return fallbackBiome ?? 'european_park';

  // British Isles
  if (code === 'ENG' || code === 'SCO' || code === 'WAL' || code === 'IRL' || code === 'NIR') {
    return 'british_brick_town';
  }
  // Nordic & Alpine Pine
  if (
    code === 'NOR' ||
    code === 'SWE' ||
    code === 'FIN' ||
    code === 'ISL' ||
    code === 'AUT' ||
    code === 'SUI'
  ) {
    return 'alpine_pine';
  }
  // Mediterranean & Adriatic / Aegean
  if (
    code === 'ESP' ||
    code === 'ITA' ||
    code === 'POR' ||
    code === 'GRE' ||
    code === 'CRO' ||
    code === 'TUR' ||
    code === 'CYP' ||
    code === 'MLT' ||
    code === 'MNE' ||
    code === 'ALB'
  ) {
    return 'mediterranean_stone';
  }
  // Central / Western / Eastern / Benelux / Danish European Park
  if (EUROPE_COUNTRY_CODES.has(code)) {
    return 'european_park';
  }
  // North America
  if (code === 'USA' || code === 'CAN') {
    return fallbackBiome === 'alpine_pine' ? 'alpine_pine' : 'americas_urban';
  }
  // Andean & Mexican Highlands
  if (code === 'COL' || code === 'ECU' || code === 'BOL' || code === 'MEX' || code === 'CHI') {
    return 'andean_highland';
  }
  // Tropical South & Central America / Caribbean
  if (code === 'BRA' || code === 'PAR' || code === 'PER' || code === 'VEN' || code === 'CRC' || code === 'PAN' || code === 'JAM' || code === 'HON') {
    return 'latin_tropical';
  }
  // Rioplatense (Argentina / Uruguay)
  if (code === 'ARG' || code === 'URU') {
    return 'americas_urban';
  }
  // East Asia (Japan, Korea, China)
  if (code === 'JPN' || code === 'KOR' || code === 'CHN' || code === 'TPE' || code === 'HKG' || code === 'PRK') {
    return 'apac_zen_park';
  }
  // Tropical South & Southeast Asia (Indonesia, India, Thailand, Vietnam, Malaysia, Singapore, Philippines)
  if (code === 'IDN' || code === 'IND' || code === 'THA' || code === 'VIE' || code === 'MAS' || code === 'SGP' || code === 'PHI') {
    return 'latin_tropical';
  }
  // Oceania
  if (code === 'AUS' || code === 'NZL' || code === 'FIJ' || code === 'PNG' || code === 'NCL') {
    return 'pacific_coastal';
  }
  // Middle East & North Africa (Maghreb / Gulf sandstone + palms)
  if (
    code === 'MAR' ||
    code === 'EGY' ||
    code === 'ALG' ||
    code === 'TUN' ||
    code === 'LBY' ||
    code === 'KSA' ||
    code === 'QAT' ||
    code === 'UAE' ||
    code === 'IRN' ||
    code === 'IRQ' ||
    code === 'JOR' ||
    code === 'OMA' ||
    code === 'BHR' ||
    code === 'KUW' ||
    code === 'SYR' ||
    code === 'LBN' ||
    code === 'PLE' ||
    code === 'UZB'
  ) {
    return 'maghreb_terracotta';
  }
  // Southern & Eastern African Savanna (acacia)
  if (
    code === 'RSA' ||
    code === 'KEN' ||
    code === 'TAN' ||
    code === 'ZAM' ||
    code === 'ZIM' ||
    code === 'BOT' ||
    code === 'NAM' ||
    code === 'RWA' ||
    code === 'ETH' ||
    code === 'UGA' ||
    code === 'MOZ' ||
    code === 'MWI'
  ) {
    return 'african_savanna';
  }
  // West & Central African Red Earth
  if (AFRICA_COUNTRY_CODES.has(code)) {
    return 'african_red_earth';
  }

  return fallbackBiome ?? 'european_park';
}

export function getRegionalBiomePalette(biome?: RegionalBiomeId | null): RegionalBiomePalette {
  if (biome && REGIONAL_BIOME_PALETTES[biome]) {
    return REGIONAL_BIOME_PALETTES[biome];
  }
  return REGIONAL_BIOME_PALETTES.european_park;
}

export function isRegionalBlueprintOwned(
  blueprintId: string | 'auto',
  defaultBlueprintId: string,
  currentExplicitId?: string | null,
  unlockedBlueprints?: string[]
): boolean {
  if (blueprintId === 'auto') return true;
  if (blueprintId === defaultBlueprintId) return true;
  if (currentExplicitId && blueprintId === currentExplicitId) return true;
  if (unlockedBlueprints && unlockedBlueprints.includes(blueprintId)) return true;
  return false;
}
