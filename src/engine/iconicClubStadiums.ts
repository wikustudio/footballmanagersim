import { Club, StadiumArchitectureStyle } from '../types';
import { isReserveClub } from '../data/gameConstants';
import { GLOBAL_ICONIC_CLUB_STADIUMS } from './iconicClubStadiumsGlobal';
import { LOWER_TIER_ICONIC_CLUB_STADIUMS } from './iconicLowerTierStadiums';

/**
 * Composable 3D exterior facade architectural modules rendered in StadiumBowl3D's
 * 2.5D projected vector SVG art style. New Tier 1 clubs can reuse any facade style
 * declaratively without writing bespoke JSX.
 */
export type IconicFacadeStyle =
  | 'etfe_diamond_cushions' // Allianz Arena (Bayern): inflated diamond-quilted ETFE cushion shell
  | 'palcos_vip_wall'       // La Bombonera (Boca): sheer vertical 3-story flat Palcos VIP tower cliff on +v side
  | 'metallic_louvers'      // Santiago Bernabéu (Real Madrid): sleek horizontal metallic louvered carapace
  | 'helical_ramps'         // San Siro (Inter / AC Milan): iconic cylindrical spiral corner ramp towers
  | 'concrete_porticos'     // Parc des Princes (PSG): scalloped curved concrete cantilevered porticos
  | 'colonnade_oval'        // Maracanã / Monumental / Olympiastadion: monumental rhythmic stone/concrete colonnade oval
  | 'perforated_veil'       // Tottenham Hotspur / BayArena / Merkur Spiel-Arena: sculpted perforated metallic veil
  | 'glazed_crimson_oval'   // Estádio da Luz / Emirates / Metropolitano / Volksparkstadion: modern glazed oval with structural ribs
  | 'glazed_truss'          // Anfield / Old Trafford / Westfalenstadion / RheinEnergieStadion: heritage brick/glazed box
  | 'magdeburg_portal_glass'// Avnet Arena (1. FC Magdeburg) / Rudolf-Harbig / Europa-Park: crisp white angled steel portal frames & illuminated club-glass bays
  | 'solar_panel_oval'      // Weserstadion (Werder Bremen): signature dark-blue photovoltaic solar panel facade grid
  | 'victorian_red_brick'   // Villa Park / Craven Cottage / Goodison Park / Hillsborough / Bramall Lane / Turf Moor: heritage Victorian red-brick arched facade with stone lintels
  | 'standard';

/**
 * Composable 3D roof & skyline landmark modules rendered above the stadium bowl.
 */
export type IconicRoofStyle =
  | 'etfe_torus_oculus'        // Allianz Arena: seamless frosted diamond torus oculus ring
  | 'luz_quad_arches'          // Estádio da Luz: 4 soaring sweeping steel roof arches anchored to corner piers
  | 'open_cauldron'            // La Bombonera / Mâs Monumental: open-air steep concrete cauldron (no roof canopy)
  | 'yellow_pylon_suspension'  // Signal Iduna Park (Dortmund): 8 iconic tall bright-yellow exterior stay pylons
  | 'san_siro_red_girders'     // San Siro: protruding crimson-red overhead space-frame steel roof girders
  | 'bernabeu_sky_truss'       // Santiago Bernabéu: sleek silver wraparound roof + twin longitudinal sky-trusses
  | 'camp_nou_canopy'          // Camp Nou: colossal open-bowl cauldron with grand asymmetric main cantilever canopy
  | 'anfield_twin_arches'      // Anfield: soaring crimson arched steel roof trusses over main & road stands
  | 'old_trafford_trusses'     // Old Trafford / Alte Försterei / Millerntor: bold exposed cantilevered roof trusses
  | 'spoke_cable_ring'         // Maracanã / Metropolitano / Frankfurt / Stuttgart / HSV / Leverkusen: radial tension-spoke cable roof
  | 'wave_membrane'            // Stade Vélodrome: undulating sculpted translucent wave roof with curved steel ribs
  | 'twin_wing_arches'         // Estádio do Dragão / Emirates / Borussia-Park / RB Leipzig: twin sweeping arched sideline wing roofs
  | 'concrete_crown'           // Parc des Princes: sculpted curved concrete roof ribs crowning the oval
  | 'twin_needle_pylons'       // Allianz Stadium (Juventus): 2 soaring white stayed steel needle pylons
  | 'corner_stay_masts'        // José Alvalade / Etihad: exterior cable-stayed roof masts on corners/sides
  | 'magdeburg_steel_canopy'   // Avnet Arena (1. FC Magdeburg) / Dresden / Freiburg: crisp cantilevered white steel roof ring & 4 angled corner roof struts
  | 'koln_corner_light_towers' // RheinEnergieStadion (1. FC Köln) / Betzenberg (FCK): 4 towering illuminated rectangular corner light towers
  | 'veltins_twin_arches'      // VELTINS-Arena (Schalke 04) / Merkur Spiel-Arena (Düsseldorf): twin longitudinal steel box-girder roof arches
  | 'olympiastadion_cantilever'// Olympiastadion Berlin (Hertha BSC): floating cantilevered glass-steel roof ring with historic Marathon Gate gap
  | 'werder_solar_canopy'      // Weserstadion (Werder Bremen): photovoltaic solar roof rim paired with classic corner floodlight towers
  | 'stamford_shed_canopy'     // Stamford Bridge (Chelsea): signature white tubular cantilevered roof trusses & blue Shed End canopy trim
  | 'asymmetric_geordie_cantilever' // St James' Park (Newcastle United): iconic soaring asymmetric L-shaped Milburn/Leazes cantilever super-roof
  | 'craven_gable_pavilion'    // Craven Cottage / Villa Park / Goodison Park / Turf Moor: Archibald Leitch pitched gable pediment roof & heritage balcony lattice
  | 'london_stadium_halo'      // London Stadium (West Ham United): circular white tension-cable halo ringed by inward-leaning triangular Olympic floodlight paddles
  | 'standard';

export interface IconicClubStadiumBlueprint {
  id: string;
  displayLandmarkName: string;
  shortTag: string;
  city: string;
  country: string;
  /** Exact `${COUNTRY}:${CLUB_ID}` keys from clubsData.ts (works in both base & real-name mod modes). */
  clubKeys: string[];
  /** Case-insensitive real-name / stadium-name fallback patterns (never applied to reserve/B/II teams). */
  nameAliases: string[];
  baseStyle: StadiumArchitectureStyle;
  facadeStyle: IconicFacadeStyle;
  roofStyle: IconicRoofStyle;
  /** Disables 1970s German Wallanlage earth berm & retro concrete/lattice masts for modern bowls. */
  suppressClassicGermanLook: boolean;
  /** Disables generic 4-corner floodlight masts when real stadium uses integrated roof-ring lighting. */
  suppressCornerFloodlightPylons: boolean;
  /** Renders open-air bowl without overhead roof canopy (La Bombonera, Mâs Monumental). */
  openAirCauldron?: boolean;
  /** La Bombonera signature: replaces deep sloped foreground stand with narrow sheer Palcos VIP tower wall. */
  asymmetricForegroundPalcos?: boolean;
  /** Authentic South American multi-tier VIP lounges & cantilevered exterior balconies (all 4 stands intact). */
  southAmericanVipBalconies?: boolean;
  /** Rare US baseball-stadium soccer conversion (infield clay apron, green outfield wall, classic frieze & board). */
  isBaseballConversion?: boolean;
  /**
   * Explicit real-world corner architecture override:
   * - `true`: continuous filled corners even on `english_box` stadiums under 55,000 seats (e.g. Magdeburg Avnet Arena, Freiburg, Dresden, Gladbach, Köln, Düsseldorf, Chelsea, Newcastle).
   * - `false`: authentic 4 separate stands with open corners (e.g. St. Pauli Millerntor, Union Berlin Alte Försterei, Villa Park, Craven Cottage).
   */
  filledCorners?: boolean;
  /** Authentic architectural primary trim / structural steel / lighting accent color. */
  accentPrimary: string;
  /** Authentic architectural secondary stripe / trim color. */
  accentSecondary: string;
  /** Nighttime signature architectural illumination hue (e.g. Allianz Arena ruby red). */
  nightGlowColor: string;
  /** Optional subtle inner tier fascia band colors (e.g. Boca blue & gold, Barça blaugrana, FCM Blau-Weiß). */
  tierBandColors?: [string, string];
  /** Optional custom athletics running track surface color (e.g. Hertha BSC Olympiastadion royal-blue Mondo track). */
  trackColor?: string;
  /** Optional custom athletics running track outer border color. */
  trackStrokeColor?: string;
}

/**
 * Extensible Registry of Real-World 3D Iconic Tier 1 Club Stadiums.
 * Wave 1 ships 19 unmistakable global landmarks covering 21 major Tier 1 clubs
 * (led by Bayern Munich, SL Benfica, and Boca Juniors), built on composable 3D
 * primitives so expanding to remaining Tier 1 clubs is pure declarative data.
 */
export const ICONIC_CLUB_STADIUMS: ReadonlyArray<IconicClubStadiumBlueprint> = [
  // =========================================================================
  // FLAGSHIP TRIO — BAYERN MUNICH, SL BENFICA, BOCA JUNIORS
  // =========================================================================
  {
    id: 'allianz_arena',
    displayLandmarkName: 'Allianz Arena',
    shortTag: 'ETFE Diamond Shell',
    city: 'Munich',
    country: 'GER',
    clubKeys: ['GER:1'],
    nameAliases: ['bayern', 'bavaria münchen', 'bavaria munchen', 'allianz arena'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'etfe_diamond_cushions',
    roofStyle: 'etfe_torus_oculus',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#DC052D',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#EF233C',
  },
  {
    id: 'estadio_da_luz',
    displayLandmarkName: 'Estádio da Luz',
    shortTag: 'Quad-Arch Cathedral',
    city: 'Lisbon',
    country: 'POR',
    clubKeys: ['POR:202'],
    nameAliases: ['benfica', 'lisboa vermelho', 'estádio da luz', 'estadio da luz'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'luz_quad_arches',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E1000F',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E1000F', '#F8FAFC'],
  },
  {
    id: 'la_bombonera',
    displayLandmarkName: 'La Bombonera',
    shortTag: 'Steep Cauldron & Palcos Wall',
    city: 'Buenos Aires',
    country: 'ARG',
    clubKeys: ['ARG:1902'],
    nameAliases: ['boca juniors', 'la boca', 'bombonera', 'alberto j. armando'],
    baseStyle: 'english_box',
    facadeStyle: 'palcos_vip_wall',
    roofStyle: 'open_cauldron',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    openAirCauldron: true,
    asymmetricForegroundPalcos: true,
    filledCorners: true,
    accentPrimary: '#0038A8',
    accentSecondary: '#F5C400',
    nightGlowColor: '#F5C400',
    tierBandColors: ['#0038A8', '#F5C400'],
  },

  // =========================================================================
  // WAVE 1 GLOBAL TIER 1 ICONS
  // =========================================================================
  {
    id: 'westfalenstadion',
    displayLandmarkName: 'Signal Iduna Park',
    shortTag: '8 Yellow Suspension Pylons',
    city: 'Dortmund',
    country: 'GER',
    clubKeys: ['GER:3'],
    nameAliases: ['borussia dortmund', 'prussia dortmund', 'westfalenstadion', 'signal iduna'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'yellow_pylon_suspension',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#FDE100',
    accentSecondary: '#18181B',
    nightGlowColor: '#FDE100',
    tierBandColors: ['#FDE100', '#18181B'],
  },
  {
    id: 'santiago_bernabeu',
    displayLandmarkName: 'Santiago Bernabéu',
    shortTag: 'Metallic Louvered Carapace',
    city: 'Madrid',
    country: 'ESP',
    clubKeys: ['ESP:501'],
    nameAliases: ['real madrid', 'madrid blanco', 'bernabéu', 'bernabeu'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'metallic_louvers',
    roofStyle: 'bernabeu_sky_truss',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E2E8F0',
    accentSecondary: '#F59E0B',
    nightGlowColor: '#F8FAFC',
  },
  {
    id: 'camp_nou',
    displayLandmarkName: 'Camp Nou',
    shortTag: 'Colossal Blaugrana Bowl',
    city: 'Barcelona',
    country: 'ESP',
    clubKeys: ['ESP:502'],
    nameAliases: ['fc barcelona', 'barcelona', 'camp nou', 'spotify camp nou'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'camp_nou_canopy',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#004D98',
    accentSecondary: '#A50044',
    nightGlowColor: '#A50044',
    tierBandColors: ['#004D98', '#A50044'],
  },
  {
    id: 'metropolitano',
    displayLandmarkName: 'Riyadh Air Metropolitano',
    shortTag: 'Tension Membrane Halo',
    city: 'Madrid',
    country: 'ESP',
    clubKeys: ['ESP:503'],
    nameAliases: ['atlético madrid', 'atletico madrid', 'madrid rojo y blanco', 'metropolitano'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#CB3524',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#EF4444',
  },
  {
    id: 'san_siro',
    displayLandmarkName: 'San Siro',
    shortTag: 'Helical Towers & Red Girders',
    city: 'Milan',
    country: 'ITA',
    clubKeys: ['ITA:902', 'ITA:903'],
    nameAliases: ['inter milan', 'ac milan', 'milano nerazzurro', 'milano rossonero', 'san siro', 'giuseppe meazza'],
    baseStyle: 'english_box',
    facadeStyle: 'helical_ramps',
    roofStyle: 'san_siro_red_girders',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#C8102E',
    accentSecondary: '#CBD5E1',
    nightGlowColor: '#DC2626',
  },
  {
    id: 'allianz_stadium_turin',
    displayLandmarkName: 'Allianz Stadium',
    shortTag: 'Twin White Needle Pylons',
    city: 'Turin',
    country: 'ITA',
    clubKeys: ['ITA:901'],
    nameAliases: ['juventus', 'torino bianconero', 'juventus stadium'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'perforated_veil',
    roofStyle: 'twin_needle_pylons',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#F8FAFC',
    accentSecondary: '#18181B',
    nightGlowColor: '#E2E8F0',
  },
  {
    id: 'anfield',
    displayLandmarkName: 'Anfield',
    shortTag: 'Crimson Arched Main Truss',
    city: 'Liverpool',
    country: 'ENG',
    clubKeys: ['ENG:703'],
    nameAliases: ['liverpool fc', 'liverpool red', 'anfield'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'anfield_twin_arches',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#C8102E',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#DC2626',
    tierBandColors: ['#C8102E', '#FFFFFF'],
  },
  {
    id: 'old_trafford',
    displayLandmarkName: 'Old Trafford',
    shortTag: 'Crimson Cantilever Trusses',
    city: 'Manchester',
    country: 'ENG',
    clubKeys: ['ENG:705'],
    nameAliases: ['manchester united', 'manchester red', 'old trafford'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'old_trafford_trusses',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#DA020E',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#DC2626',
    tierBandColors: ['#DA020E', '#1E293B'],
  },
  {
    id: 'emirates_stadium',
    displayLandmarkName: 'Emirates Stadium',
    shortTag: 'Silver Elliptical Wing Arches',
    city: 'London',
    country: 'ENG',
    clubKeys: ['ENG:702'],
    nameAliases: ['arsenal', 'north london red', 'emirates stadium'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'twin_wing_arches',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#EF0107',
    accentSecondary: '#E2E8F0',
    nightGlowColor: '#EF4444',
  },
  {
    id: 'tottenham_stadium',
    displayLandmarkName: 'Tottenham Hotspur Stadium',
    shortTag: 'Perforated Metallic Veil',
    city: 'London',
    country: 'ENG',
    clubKeys: ['ENG:706'],
    nameAliases: ['tottenham', 'north london white'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'perforated_veil',
    roofStyle: 'bernabeu_sky_truss',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#132257',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#60A5FA',
  },
  {
    id: 'etihad_stadium',
    displayLandmarkName: 'Etihad Stadium',
    shortTag: 'Cable-Stayed Mast Crown',
    city: 'Manchester',
    country: 'ENG',
    clubKeys: ['ENG:701'],
    nameAliases: ['manchester city', 'manchester blue', 'etihad stadium'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'corner_stay_masts',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#6CABDD',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#38BDF8',
  },
  {
    id: 'mas_monumental',
    displayLandmarkName: 'Estadio Mâs Monumental',
    shortTag: 'Colossal Open-Air Oval',
    city: 'Buenos Aires',
    country: 'ARG',
    clubKeys: ['ARG:1901'],
    nameAliases: ['river plate', 'núñez', 'nunez', 'monumental'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'open_cauldron',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    openAirCauldron: true,
    southAmericanVipBalconies: true,
    accentPrimary: '#E21B22',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#F8FAFC', '#E21B22'],
  },
  {
    id: 'maracana',
    displayLandmarkName: 'Maracanã',
    shortTag: 'Radial Tension-Spoke Ring',
    city: 'Rio de Janeiro',
    country: 'BRA',
    clubKeys: ['BRA:1402', 'BRA:1404'],
    nameAliases: ['flamengo', 'fluminense', 'rio mengão', 'rio mengao', 'rio flu', 'maracanã', 'maracana'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    southAmericanVipBalconies: true,
    accentPrimary: '#E2E8F0',
    accentSecondary: '#38BDF8',
    nightGlowColor: '#38BDF8',
  },
  {
    id: 'parc_des_princes',
    displayLandmarkName: 'Parc des Princes',
    shortTag: 'Sculpted Concrete Porticos',
    city: 'Paris',
    country: 'FRA',
    clubKeys: ['FRA:401'],
    nameAliases: ['paris saint-germain', 'psg', 'parc des princes'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'concrete_porticos',
    roofStyle: 'concrete_crown',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#001C58',
    accentSecondary: '#DA291C',
    nightGlowColor: '#3B82F6',
  },
  {
    id: 'stade_velodrome',
    displayLandmarkName: 'Stade Vélodrome',
    shortTag: 'Undulating Wave Membrane',
    city: 'Marseille',
    country: 'FRA',
    clubKeys: ['FRA:403'],
    nameAliases: ['olympique de marseille', 'marseille', 'vélodrome', 'velodrome'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'wave_membrane',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#00A3E0',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#38BDF8',
  },
  {
    id: 'estadio_do_dragao',
    displayLandmarkName: 'Estádio do Dragão',
    shortTag: 'Translucent Twin Wing Arches',
    city: 'Porto',
    country: 'POR',
    clubKeys: ['POR:203'],
    nameAliases: ['fc porto', 'porto azul', 'estádio do dragão', 'estadio do dragao'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'twin_wing_arches',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#0054A6',
    accentSecondary: '#E0F2FE',
    nightGlowColor: '#3B82F6',
  },
  {
    id: 'jose_alvalade',
    displayLandmarkName: 'Estádio José Alvalade',
    shortTag: '4 Corner Stay Masts',
    city: 'Lisbon',
    country: 'POR',
    clubKeys: ['POR:201'],
    nameAliases: ['sporting cp', 'sporting lisbon', 'lisboa verde', 'josé alvalade', 'jose alvalade'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'corner_stay_masts',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#008057',
    accentSecondary: '#FACC15',
    nightGlowColor: '#22C55E',
    tierBandColors: ['#008057', '#FACC15'],
  },

  // =========================================================================
  // GERMAN WAVE — 1. FC MAGDEBURG & MAJOR GERMAN FOOTBALL LANDMARKS
  // =========================================================================
  {
    id: 'avnet_arena_magdeburg',
    displayLandmarkName: 'Avnet Arena (MDCC-Arena)',
    shortTag: 'Blau-Weiß Steel Portal Cauldron',
    city: 'Magdeburg',
    country: 'GER',
    clubKeys: ['GER:32', 'GER:91'],
    nameAliases: ['1. fc magdeburg', '1. fc magdeburg ii', 'fc magdeburg', 'fc elbe magdeburg', 'fc elbe magdeburg ii', 'avnet arena', 'mdcc-arena', 'mdcc arena'],
    baseStyle: 'english_box',
    facadeStyle: 'magdeburg_portal_glass',
    roofStyle: 'magdeburg_steel_canopy',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#0054A6',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#2563EB',
    tierBandColors: ['#0054A6', '#FFFFFF'],
  },
  {
    id: 'veltins_arena',
    displayLandmarkName: 'VELTINS-Arena',
    shortTag: 'Twin Box-Girder Dome Arches',
    city: 'Gelsenkirchen',
    country: 'GER',
    clubKeys: ['GER:28'],
    nameAliases: ['fc schalke 04', 'schalke 04', 'schalke', 'knappen gelsenkirchen', 'veltins-arena', 'veltins arena', 'arena aufschalke'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'veltins_twin_arches',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#004B93',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#2563EB',
    tierBandColors: ['#004B93', '#FFFFFF'],
  },
  {
    id: 'deutsche_bank_park',
    displayLandmarkName: 'Deutsche Bank Park',
    shortTag: 'Waldstadion Radial Spoke Roof',
    city: 'Frankfurt',
    country: 'GER',
    clubKeys: ['GER:6'],
    nameAliases: ['eintracht frankfurt', 'concordia frankfurt', 'waldstadion', 'deutsche bank park'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E1000F',
    accentSecondary: '#18181B',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E1000F', '#18181B'],
  },
  {
    id: 'mhparena_stuttgart',
    displayLandmarkName: 'MHPArena',
    shortTag: 'Tension-Sail Membrane Bowl',
    city: 'Stuttgart',
    country: 'GER',
    clubKeys: ['GER:5'],
    nameAliases: ['vfb stuttgart', 'vfl stuttgart', 'mhparena', 'neckarstadion', 'mercedes-benz arena'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E32219',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E32219', '#FFFFFF'],
  },
  {
    id: 'volksparkstadion',
    displayLandmarkName: 'Volksparkstadion',
    shortTag: 'Radial Cable Membrane Bowl',
    city: 'Hamburg',
    country: 'GER',
    clubKeys: ['GER:22'],
    nameAliases: ['hamburger sv', 'hsv', 'hanseat hamburg', 'volksparkstadion'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#0053A0',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#3B82F6',
    tierBandColors: ['#0053A0', '#FFFFFF'],
  },
  {
    id: 'olympiastadion_berlin',
    displayLandmarkName: 'Olympiastadion Berlin',
    shortTag: 'Blue Track & Travertine Colonnade',
    city: 'Berlin',
    country: 'GER',
    clubKeys: ['GER:27'],
    nameAliases: ['hertha bsc', 'hertha berlin', 'spree berlin west', 'olympiastadion berlin'],
    baseStyle: 'olympic_track',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'olympiastadion_cantilever',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#00529C',
    accentSecondary: '#E7DFD1',
    nightGlowColor: '#3B82F6',
    tierBandColors: ['#00529C', '#F8FAFC'],
    trackColor: '#1D5FD6',
    trackStrokeColor: '#0F3A8A',
  },
  {
    id: 'rheinenergiestadion',
    displayLandmarkName: 'RheinEnergieStadion',
    shortTag: '4 Illuminated Corner Light Towers',
    city: 'Cologne',
    country: 'GER',
    clubKeys: ['GER:19'],
    nameAliases: ['1. fc köln', '1. fc koln', 'fc köln', 'domstadt köln', 'rheinenergiestadion', 'müngersdorfer'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'koln_corner_light_towers',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E2001A',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E2001A', '#FFFFFF'],
  },
  {
    id: 'borussia_park',
    displayLandmarkName: 'BORUSSIA-PARK',
    shortTag: 'Emerald-Lit Steel Arch Box',
    city: 'Mönchengladbach',
    country: 'GER',
    clubKeys: ['GER:14'],
    nameAliases: ['borussia mönchengladbach', 'borussia monchengladbach', 'prussia mönchengladbach', 'borussia-park', 'borussia park'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'twin_wing_arches',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#16A34A',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#22C55E',
    tierBandColors: ['#18181B', '#16A34A'],
  },
  {
    id: 'weserstadion',
    displayLandmarkName: 'Weserstadion',
    shortTag: 'Solar Panel Facade & Classic Masts',
    city: 'Bremen',
    country: 'GER',
    clubKeys: ['GER:10'],
    nameAliases: ['werder bremen', 'sv werder bremen', 'weser bremen', 'weserstadion'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'solar_panel_oval',
    roofStyle: 'werder_solar_canopy',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    accentPrimary: '#1B7C3D',
    accentSecondary: '#E2E8F0',
    nightGlowColor: '#22C55E',
    tierBandColors: ['#1B7C3D', '#FFFFFF'],
  },
  {
    id: 'red_bull_arena_leipzig',
    displayLandmarkName: 'Red Bull Arena',
    shortTag: 'Zentralstadion Twin Roof Arches',
    city: 'Leipzig',
    country: 'GER',
    clubKeys: ['GER:4'],
    nameAliases: ['rb leipzig', 'fc rasen leipzig', 'red bull arena', 'zentralstadion'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'twin_wing_arches',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#DD011D',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#DD011D', '#F8FAFC'],
  },
  {
    id: 'bayarena_leverkusen',
    displayLandmarkName: 'BayArena',
    shortTag: 'Floating Macrolon Halo Canopy',
    city: 'Leverkusen',
    country: 'GER',
    clubKeys: ['GER:2'],
    nameAliases: ['bayer 04 leverkusen', 'bayer leverkusen', 'sv leverkusen 04', 'bayarena'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'perforated_veil',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E32219',
    accentSecondary: '#18181B',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E32219', '#18181B'],
  },
  {
    id: 'europa_park_stadion',
    displayLandmarkName: 'Europa-Park Stadion',
    shortTag: 'Cantilevered Solar Steel Box',
    city: 'Freiburg',
    country: 'GER',
    clubKeys: ['GER:7'],
    nameAliases: ['sc freiburg', 'breisgau freiburg', 'europa-park stadion'],
    baseStyle: 'english_box',
    facadeStyle: 'magdeburg_portal_glass',
    roofStyle: 'magdeburg_steel_canopy',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#D71920',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#D71920', '#18181B'],
  },
  {
    id: 'alte_foersterei',
    displayLandmarkName: 'Stadion An der Alten Försterei',
    shortTag: 'Eisern Red Steel Standing Cauldron',
    city: 'Berlin',
    country: 'GER',
    clubKeys: ['GER:15'],
    nameAliases: ['union berlin', '1. fc union berlin', 'eisern köpenick', 'alte försterei', 'alte foersterei'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'old_trafford_trusses',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#D4001A',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#D4001A', '#FFFFFF'],
  },
  {
    id: 'fritz_walter_stadion',
    displayLandmarkName: 'Fritz-Walter-Stadion',
    shortTag: 'Betzenberg Corner Steel Towers',
    city: 'Kaiserslautern',
    country: 'GER',
    clubKeys: ['GER:31'],
    nameAliases: ['1. fc kaiserslautern', 'kaiserslautern', 'pfalz kaiserslautern', 'fritz-walter-stadion', 'betzenberg'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'koln_corner_light_towers',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E30613',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E30613', '#FFFFFF'],
  },
  {
    id: 'rudolf_harbig_stadion',
    displayLandmarkName: 'Rudolf-Harbig-Stadion',
    shortTag: 'K-Block Gold & Black Portal Box',
    city: 'Dresden',
    country: 'GER',
    clubKeys: ['GER:43'],
    nameAliases: ['dynamo dresden', 'sg dynamo dresden', 'saxonia dresden', 'rudolf-harbig-stadion'],
    baseStyle: 'english_box',
    facadeStyle: 'magdeburg_portal_glass',
    roofStyle: 'magdeburg_steel_canopy',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#F2A900',
    accentSecondary: '#18181B',
    nightGlowColor: '#F59E0B',
    tierBandColors: ['#F2A900', '#18181B'],
  },
  {
    id: 'millerntor_stadion',
    displayLandmarkName: 'Millerntor-Stadion',
    shortTag: 'Kiez Steel Truss & Heritage Masts',
    city: 'Hamburg',
    country: 'GER',
    clubKeys: ['GER:17'],
    nameAliases: ['fc st. pauli', 'st. pauli', 'kiez hamburg st. pauli', 'millerntor'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'old_trafford_trusses',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    accentPrimary: '#6B3E26',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#F59E0B',
    tierBandColors: ['#5F3319', '#FFFFFF'],
  },
  {
    id: 'max_morlock_stadion',
    displayLandmarkName: 'Max-Morlock-Stadion',
    shortTag: 'Octagonal Bowl & Classic Masts',
    city: 'Nuremberg',
    country: 'GER',
    clubKeys: ['GER:30'],
    nameAliases: ['1. fc nürnberg', '1. fc nurnberg', 'franken nürnberg', 'max-morlock-stadion', 'frankenstadion'],
    baseStyle: 'olympic_track',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    accentPrimary: '#A6192E',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#DC2626',
    tierBandColors: ['#A6192E', '#FFFFFF'],
  },
  {
    id: 'heinz_von_heiden_arena',
    displayLandmarkName: 'Heinz von Heiden Arena',
    shortTag: 'Floating Translucent Canopy Ring',
    city: 'Hanover',
    country: 'GER',
    clubKeys: ['GER:24'],
    nameAliases: ['hannover 96', 'sv hannover 96', 'niedersachsenstadion', 'heinz von heiden arena'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#15803D',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#22C55E',
    tierBandColors: ['#15803D', '#18181B'],
  },
  {
    id: 'merkur_spiel_arena',
    displayLandmarkName: 'MERKUR SPIEL-ARENA',
    shortTag: 'Twin Box-Girder Retractable Arena',
    city: 'Düsseldorf',
    country: 'GER',
    clubKeys: ['GER:21'],
    nameAliases: ['fortuna düsseldorf', 'fortuna dusseldorf', 'rhine düsseldorf 95', 'merkur spiel-arena', 'esprit arena'],
    baseStyle: 'english_box',
    facadeStyle: 'perforated_veil',
    roofStyle: 'veltins_twin_arches',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E30613',
    accentSecondary: '#F8FAFC',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E30613', '#FFFFFF'],
  },

  // =========================================================================
  // ENGLAND WAVE — COMPLETE PREMIER LEAGUE TIER 1 (18/18) + HISTORIC EFL CATHEDRALS
  // =========================================================================
  {
    id: 'stamford_bridge',
    displayLandmarkName: 'Stamford Bridge',
    shortTag: 'Shed End Tubular Cantilever',
    city: 'London',
    country: 'ENG',
    clubKeys: ['ENG:704'],
    nameAliases: ['chelsea', 'west london blue', 'stamford bridge'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'stamford_shed_canopy',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#034694',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#2563EB',
    tierBandColors: ['#034694', '#FFFFFF'],
  },
  {
    id: 'st_james_park',
    displayLandmarkName: "St James' Park",
    shortTag: 'Asymmetric Geordie Cantilever',
    city: 'Newcastle upon Tyne',
    country: 'ENG',
    clubKeys: ['ENG:708'],
    nameAliases: ['newcastle united', 'newcastle black-white', "st james' park", 'st james park'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'asymmetric_geordie_cantilever',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#18181B',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#E2E8F0',
    tierBandColors: ['#18181B', '#FFFFFF'],
  },
  {
    id: 'villa_park',
    displayLandmarkName: 'Villa Park',
    shortTag: 'Holte End Victorian Brick Cathedral',
    city: 'Birmingham',
    country: 'ENG',
    clubKeys: ['ENG:707'],
    nameAliases: ['aston villa', 'birmingham claret', 'villa park'],
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofStyle: 'craven_gable_pavilion',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#670E36',
    accentSecondary: '#95BFE5',
    nightGlowColor: '#95BFE5',
    tierBandColors: ['#670E36', '#95BFE5'],
  },
  {
    id: 'goodison_park',
    displayLandmarkName: 'Goodison Park',
    shortTag: 'Leitch Heritage Timber & Brick Box',
    city: 'Liverpool',
    country: 'ENG',
    clubKeys: ['ENG:714'],
    nameAliases: ['everton', 'liverpool blue', 'goodison park', 'bramley-moore'],
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofStyle: 'craven_gable_pavilion',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#003399',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#3B82F6',
    tierBandColors: ['#003399', '#FFFFFF'],
  },
  {
    id: 'elland_road',
    displayLandmarkName: 'Elland Road',
    shortTag: 'East Stand Cantilever Fortress',
    city: 'Leeds',
    country: 'ENG',
    clubKeys: ['ENG:721'],
    nameAliases: ['leeds united', 'elland road'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'old_trafford_trusses',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#FFCD00',
    accentSecondary: '#1D428A',
    nightGlowColor: '#FACC15',
    tierBandColors: ['#FFFFFF', '#1D428A'],
  },
  {
    id: 'coventry_building_society_arena',
    displayLandmarkName: 'Coventry Building Society Arena',
    shortTag: 'Sky Blue Modern Bowl',
    city: 'Coventry',
    country: 'ENG',
    clubKeys: ['ENG:726'],
    nameAliases: ['coventry city', 'coventry building society arena', 'ricoh arena'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'magdeburg_steel_canopy',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#00A3E0',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#38BDF8',
    tierBandColors: ['#00A3E0', '#FFFFFF'],
  },
  {
    id: 'king_power_stadium',
    displayLandmarkName: 'King Power Stadium',
    shortTag: 'Foxes Continuous Blue Bowl',
    city: 'Leicester',
    country: 'ENG',
    clubKeys: ['ENG:719'],
    nameAliases: ['leicester city', 'king power stadium', 'filbert way'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#003090',
    accentSecondary: '#FDBE11',
    nightGlowColor: '#3B82F6',
    tierBandColors: ['#003090', '#FDBE11'],
  },
  {
    id: 'amex_stadium',
    displayLandmarkName: 'Amex Stadium',
    shortTag: 'South Downs Sculpted Twin-Arch Bowl',
    city: 'Brighton',
    country: 'ENG',
    clubKeys: ['ENG:709'],
    nameAliases: ['brighton & hove albion', 'brighton and hove albion', 'amex stadium', 'falmer stadium'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'perforated_veil',
    roofStyle: 'twin_wing_arches',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#0057B8',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#38BDF8',
    tierBandColors: ['#0057B8', '#FFFFFF'],
  },
  {
    id: 'city_ground',
    displayLandmarkName: 'City Ground',
    shortTag: 'Trentside Garibaldi Box',
    city: 'Nottingham',
    country: 'ENG',
    clubKeys: ['ENG:715'],
    nameAliases: ['nottingham forest', 'city ground'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'old_trafford_trusses',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#DD0000',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#DD0000', '#FFFFFF'],
  },
  {
    id: 'craven_cottage',
    displayLandmarkName: 'Craven Cottage',
    shortTag: 'Thameside Victorian Brick & Gable Pavilion',
    city: 'London',
    country: 'ENG',
    clubKeys: ['ENG:712'],
    nameAliases: ['fulham fc', 'craven cottage'],
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofStyle: 'craven_gable_pavilion',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#18181B',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#F8FAFC',
    tierBandColors: ['#18181B', '#FFFFFF'],
  },
  {
    id: 'selhurst_park',
    displayLandmarkName: 'Selhurst Park',
    shortTag: 'South London Floodlit Cauldron',
    city: 'London',
    country: 'ENG',
    clubKeys: ['ENG:711'],
    nameAliases: ['crystal palace', 'south london red-blue', 'selhurst park'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'old_trafford_trusses',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    accentPrimary: '#1B458F',
    accentSecondary: '#C4122E',
    nightGlowColor: '#3B82F6',
    tierBandColors: ['#1B458F', '#C4122E'],
  },
  {
    id: 'gtech_community_stadium',
    displayLandmarkName: 'Gtech Community Stadium',
    shortTag: 'Modern West London Portal Box',
    city: 'London',
    country: 'ENG',
    clubKeys: ['ENG:713'],
    nameAliases: ['brentford fc', 'gtech community stadium', 'brentford community stadium'],
    baseStyle: 'english_box',
    facadeStyle: 'magdeburg_portal_glass',
    roofStyle: 'magdeburg_steel_canopy',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E30613',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E30613', '#FFFFFF'],
  },
  {
    id: 'vitality_stadium',
    displayLandmarkName: 'Vitality Stadium',
    shortTag: 'Dean Court Compact Cherries Box',
    city: 'Bournemouth',
    country: 'ENG',
    clubKeys: ['ENG:716'],
    nameAliases: ['afc bournemouth', 'vitality stadium', 'dean court'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'magdeburg_steel_canopy',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#DA291C',
    accentSecondary: '#18181B',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#DA291C', '#18181B'],
  },
  // Historic EFL Championship / Major English Cathedrals
  {
    id: 'london_stadium',
    displayLandmarkName: 'London Stadium',
    shortTag: 'Olympic Tension Halo & Light Paddles',
    city: 'London',
    country: 'ENG',
    clubKeys: ['ENG:710'],
    nameAliases: ['west ham united', 'east london claret', 'london stadium'],
    baseStyle: 'olympic_track',
    facadeStyle: 'perforated_veil',
    roofStyle: 'london_stadium_halo',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#7A263A',
    accentSecondary: '#1BB1E7',
    nightGlowColor: '#1BB1E7',
    tierBandColors: ['#7A263A', '#1BB1E7'],
    trackColor: '#2B5B3F',
    trackStrokeColor: '#7A263A',
  },
  {
    id: 'stadium_of_light',
    displayLandmarkName: 'Stadium of Light',
    shortTag: 'Wearside Red-and-White Bowl',
    city: 'Sunderland',
    country: 'ENG',
    clubKeys: ['ENG:725'],
    nameAliases: ['sunderland afc', 'stadium of light'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'twin_wing_arches',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#EB172B',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#EB172B', '#FFFFFF'],
  },
  {
    id: 'hillsborough_stadium',
    displayLandmarkName: 'Hillsborough Stadium',
    shortTag: 'Historic South Yorkshire Floodlit Ground',
    city: 'Sheffield',
    country: 'ENG',
    clubKeys: ['ENG:738'],
    nameAliases: ['sheffield wednesday', 'sheffield blue', 'hillsborough'],
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofStyle: 'old_trafford_trusses',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    accentPrimary: '#0033A0',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#3B82F6',
    tierBandColors: ['#0033A0', '#FFFFFF'],
  },
  {
    id: 'riverside_stadium',
    displayLandmarkName: 'Riverside Stadium',
    shortTag: 'Teesside Modern Bowl',
    city: 'Middlesbrough',
    country: 'ENG',
    clubKeys: ['ENG:727'],
    nameAliases: ['middlesbrough fc', 'riverside stadium'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'magdeburg_steel_canopy',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E00000',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#E00000', '#FFFFFF'],
  },
  {
    id: 'pride_park_stadium',
    displayLandmarkName: 'Pride Park Stadium',
    shortTag: 'East Midlands Continuous Bowl',
    city: 'Derby',
    country: 'ENG',
    clubKeys: ['ENG:741'],
    nameAliases: ['derby county', 'pride park'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'magdeburg_steel_canopy',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#18181B',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#E2E8F0',
    tierBandColors: ['#18181B', '#FFFFFF'],
  },
  {
    id: 'st_marys_stadium',
    displayLandmarkName: "St Mary's Stadium",
    shortTag: 'Solent Continuous Red Bowl',
    city: 'Southampton',
    country: 'ENG',
    clubKeys: ['ENG:720'],
    nameAliases: ['southampton fc', "st mary's stadium", 'st marys stadium'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'glazed_crimson_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#D71920',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#D71920', '#FFFFFF'],
  },
  {
    id: 'molineux_stadium',
    displayLandmarkName: 'Molineux Stadium',
    shortTag: 'Old Gold Arched Cantilever Box',
    city: 'Wolverhampton',
    country: 'ENG',
    clubKeys: ['ENG:717'],
    nameAliases: ['wolverhampton wanderers', 'molineux'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'anfield_twin_arches',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#FDB913',
    accentSecondary: '#18181B',
    nightGlowColor: '#F59E0B',
    tierBandColors: ['#FDB913', '#18181B'],
  },
  {
    id: 'bramall_lane',
    displayLandmarkName: 'Bramall Lane',
    shortTag: 'Oldest Major Football Ground',
    city: 'Sheffield',
    country: 'ENG',
    clubKeys: ['ENG:723'],
    nameAliases: ['sheffield united', 'sheffield red', 'bramall lane'],
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofStyle: 'old_trafford_trusses',
    filledCorners: true,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#EE2737',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#EF4444',
    tierBandColors: ['#EE2737', '#FFFFFF'],
  },
  {
    id: 'ewood_park',
    displayLandmarkName: 'Ewood Park',
    shortTag: 'Lancashire Blue-and-White Twin Arches',
    city: 'Blackburn',
    country: 'ENG',
    clubKeys: ['ENG:732'],
    nameAliases: ['blackburn rovers', 'ewood park'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'anfield_twin_arches',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#009EE0',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#38BDF8',
    tierBandColors: ['#009EE0', '#FFFFFF'],
  },
  {
    id: 'portman_road',
    displayLandmarkName: 'Portman Road',
    shortTag: 'Suffolk Heritage Floodlit Box',
    city: 'Ipswich',
    country: 'ENG',
    clubKeys: ['ENG:718'],
    nameAliases: ['ipswich town', 'portman road'],
    baseStyle: 'english_box',
    facadeStyle: 'glazed_truss',
    roofStyle: 'old_trafford_trusses',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    accentPrimary: '#0044AA',
    accentSecondary: '#FFFFFF',
    nightGlowColor: '#3B82F6',
    tierBandColors: ['#0044AA', '#FFFFFF'],
  },
  {
    id: 'turf_moor',
    displayLandmarkName: 'Turf Moor',
    shortTag: 'Lancashire Claret Brick & Gable Box',
    city: 'Burnley',
    country: 'ENG',
    clubKeys: ['ENG:722'],
    nameAliases: ['burnley fc', 'turf moor'],
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofStyle: 'craven_gable_pavilion',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    accentPrimary: '#6C1D45',
    accentSecondary: '#99D6EA',
    nightGlowColor: '#99D6EA',
    tierBandColors: ['#6C1D45', '#99D6EA'],
  },
  {
    id: 'kenilworth_road',
    displayLandmarkName: 'Kenilworth Road',
    shortTag: 'Terraced Brick Oak Road Box',
    city: 'Luton',
    country: 'ENG',
    clubKeys: ['ENG:724'],
    nameAliases: ['luton town', 'kenilworth road'],
    baseStyle: 'english_box',
    facadeStyle: 'victorian_red_brick',
    roofStyle: 'craven_gable_pavilion',
    filledCorners: false,
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    accentPrimary: '#F78F1E',
    accentSecondary: '#002D62',
    nightGlowColor: '#FB923C',
    tierBandColors: ['#F78F1E', '#002D62'],
  },
  // =========================================================================
  // ITALIAN & SOUTH AMERICAN LANDMARKS (LAZIO/ROMA, LDU QUITO, BARCELONA SC)
  // =========================================================================
  {
    id: 'stadio_olimpico',
    displayLandmarkName: 'Stadio Olimpico',
    shortTag: 'Foro Italico Olympic Bowl',
    city: 'Rome',
    country: 'ITA',
    clubKeys: ['ITA:906', 'ITA:907'],
    nameAliases: ['lazio', 'as roma', 'roma biancoceleste', 'roma giallorosso', 'stadio olimpico'],
    baseStyle: 'olympic_track',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'spoke_cable_ring',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: true,
    accentPrimary: '#E2E8F0',
    accentSecondary: '#94A3B8',
    nightGlowColor: '#F8FAFC',
    trackColor: '#B84A39',
    trackStrokeColor: '#F8FAFC',
  },
  {
    id: 'estadio_rodrigo_paz_delgado',
    displayLandmarkName: 'Estadio Rodrigo Paz Delgado',
    shortTag: 'La Casa Blanca',
    city: 'Quito',
    country: 'ECU',
    clubKeys: ['ECU:851'],
    nameAliases: ['ldu quito', 'liga de quito', 'quito blanca', 'casa blanca', 'rodrigo paz delgado'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'concrete_porticos',
    roofStyle: 'magdeburg_steel_canopy',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    southAmericanVipBalconies: true,
    accentPrimary: '#F8FAFC',
    accentSecondary: '#1D4ED8',
    nightGlowColor: '#F8FAFC',
    tierBandColors: ['#F8FAFC', '#DC2626'],
  },
  {
    id: 'estadio_monumental_guayaquil',
    displayLandmarkName: 'Estadio Monumental Banco Pichincha',
    shortTag: 'Coloso de América Cauldron',
    city: 'Guayaquil',
    country: 'ECU',
    clubKeys: ['ECU:852'],
    nameAliases: ['barcelona sc', 'guayaquil amarilla', 'monumental banco pichincha', 'isidro romero carbo'],
    baseStyle: 'continental_bowl',
    facadeStyle: 'colonnade_oval',
    roofStyle: 'open_cauldron',
    suppressClassicGermanLook: true,
    suppressCornerFloodlightPylons: false,
    openAirCauldron: true,
    southAmericanVipBalconies: true,
    accentPrimary: '#FACC15',
    accentSecondary: '#111827',
    nightGlowColor: '#FACC15',
    tierBandColors: ['#FACC15', '#DC2626'],
  },
  ...GLOBAL_ICONIC_CLUB_STADIUMS,
  ...LOWER_TIER_ICONIC_CLUB_STADIUMS,
];

// Fast O(1) lookup table keyed by `${COUNTRY}:${CLUB_ID}`
const ICONIC_BY_CLUB_KEY: Record<string, IconicClubStadiumBlueprint> = {};
for (const bp of ICONIC_CLUB_STADIUMS) {
  for (const key of bp.clubKeys) {
    ICONIC_BY_CLUB_KEY[key] = bp;
  }
}

/**
 * Resolves a club's authentic real-world 3D stadium blueprint when eligible.
 * - Matches exact `${COUNTRY}:${ID}` first (immune to unlicensed vs real-name mods).
 * - Falls back to exact/alias name matching for modded or custom clubs (tier 1 / >= 15,000 seats,
 *   or >= 10,000 seats for exact club-keyed compact Premier League / EFL landmarks like Vitality Stadium & Kenilworth Road).
 * - Strictly excludes reserve/B/II/U23 teams and small amateur grounds (< 5,000 seats).
 * - Respects explicit user architectural style overrides when incompatible with the landmark's base style.
 */
// Reserve sides that genuinely play their home matches in the first team's main arena
const SHARED_RESERVE_ICONIC_KEYS = new Set<string>(['GER:91']);

export const resolveIconicClubStadium = (
  club?: Partial<Club> | null,
  explicitOverrideStyle?: StadiumArchitectureStyle | null,
  effectiveCapacity?: number
): IconicClubStadiumBlueprint | null => {
  if (!club) return null;

  const clubKey =
    club.country && club.id !== undefined && club.id !== null
      ? `${club.country.toUpperCase()}:${club.id}`
      : null;
  const clubName = (club.name || '').trim();
  const isSharedSeniorArenaReserve =
    (clubKey !== null && SHARED_RESERVE_ICONIC_KEYS.has(clubKey)) ||
    /^(1\.\s*fc|fc\s+elbe)\s+magdeburg\s+ii$/i.test(clubName);

  if (clubName && isReserveClub(clubName) && !isSharedSeniorArenaReserve) {
    return null;
  }

  const cap = effectiveCapacity ?? club.stadium ?? 0;
  // Amateur / non-league grounds (< 5,000 seats) never inherit major stadium landmarks
  if (cap > 0 && cap < 5000) {
    return null;
  }

  let matched: IconicClubStadiumBlueprint | null = null;

  if (club.country && club.id !== undefined && club.id !== null) {
    const key = `${club.country.toUpperCase()}:${club.id}`;
    const exact = ICONIC_BY_CLUB_KEY[key] || null;
    if (exact && (cap === 0 || cap >= 5000)) {
      matched = exact;
    }
  }

  // Name/stadium fallback only when no direct ID match was found and club isn't a different known lower-tier club.
  // When club.id === -1 (neutral Cup Final / Supercup / away override venue), only match against the venue's
  // stadiumName so the user's club name (e.g. Liverpool at Wembley, Bayern at Olympiastadion) never hijacks it.
  const isNeutralOrOverrideVenue = club.id === -1;
  if (!matched && (isNeutralOrOverrideVenue ? Boolean(club.stadiumName) : Boolean(clubName))) {
    const matchClubName = isNeutralOrOverrideVenue ? '' : clubName;
    const haystack = isNeutralOrOverrideVenue
      ? (club.stadiumName || '').toLowerCase()
      : `${clubName} ${club.stadiumName || ''}`.toLowerCase();
    const clubCountryUpper = club.country ? club.country.toUpperCase() : null;
    // Avoid false positives on generic lower-tier city clubs (e.g. "Barcelona Azul y Blanco", "Paris Charléty", "Manchester United Red" Tier 7)
    const isLikelySeniorIcon = isNeutralOrOverrideVenue || club.tier === undefined || club.tier <= 2 || cap >= 35000;
    const isCompactIconAlias =
      haystack.includes('bournemouth') ||
      haystack.includes('vitality stadium') ||
      haystack.includes('dean court') ||
      haystack.includes('luton town') ||
      haystack.includes('kenilworth road');
    const minFallbackCap = isCompactIconAlias ? 10000 : 15000;

    const hasWholeAlias = (text: string, alias: string): boolean => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:[^\\p{L}\\p{N}]|$)`, 'iu').test(text);
    };

    if (isLikelySeniorIcon && (cap === 0 || cap >= minFallbackCap)) {
      for (const bp of ICONIC_CLUB_STADIUMS) {
        if (!isNeutralOrOverrideVenue && clubCountryUpper && clubCountryUpper !== bp.country) {
          continue;
        }
        if (
          bp.nameAliases.some((alias) => {
            if (alias === 'barcelona') {
              return matchClubName.toLowerCase() === 'barcelona' || hasWholeAlias(haystack, 'fc barcelona') || hasWholeAlias(haystack, 'camp nou');
            }
            if (alias === 'marseille') {
              return matchClubName.toLowerCase() === 'marseille' || hasWholeAlias(haystack, 'olympique de marseille') || hasWholeAlias(haystack, 'velodrome') || hasWholeAlias(haystack, 'vélodrome');
            }
            if (alias === 'manchester united') {
              return matchClubName.toLowerCase() === 'manchester united' || matchClubName.toLowerCase() === 'manchester united fc' || hasWholeAlias(haystack, 'old trafford');
            }
            return hasWholeAlias(haystack, alias);
          })
        ) {
          matched = bp;
          break;
        }
      }
    }
  }

  if (!matched) return null;

  // Respect explicit user architectural style override if they deliberately picked a different archetype
  const activeOverride = explicitOverrideStyle ?? club.stadiumStyle ?? null;
  if (activeOverride && activeOverride !== matched.baseStyle) {
    return null;
  }

  return matched;
};

export const getIconicStadiumCount = (): number => ICONIC_CLUB_STADIUMS.length;
