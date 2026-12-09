import { mkKit, type OfficialClubKitSpec } from './officialKitTypes';

/**
 * Hand-authored authentic real-world jerseys & front-of-shirt sponsors for:
 * - England Tier 2 (Championship), Tier 3 (League One), Tier 4 (League Two), Tier 5 (National League) [72 clubs]
 * - Germany Tier 3 (3. Liga), Tier 4 (Regionalliga), Tier 5 (Oberliga / Regionalliga) [54 clubs]
 * Total: 126 clubs. Strictly mod-gated (`isModActive === true`).
 */
export const OFFICIAL_KITS_LOWER_ENG_GER: Record<number, OfficialClubKitSpec> = {
  // =========================================================================
  // ENGLAND TIER 2 (Championship) — 18 Clubs
  // =========================================================================
  718: mkKit('+-=÷× TOUR', ['pinstripes', 'polo', '#0033A0', '#1D4ED8', '#F8FAFC', '#F8FAFC', '#0033A0'], ['solid', 'crew', '#5C2232', '#F8FAFC', '#F8FAFC', '#5C2232', '#5C2232'], 'boxed'), // Ipswich Town
  710: mkKit('BETWAY', ['solid', 'crew', '#7A263A', '#1BB1E7', '#1BB1E7', '#F8FAFC', '#7A263A'], ['solid', 'v_neck', '#F8FAFC', '#7A263A', '#1BB1E7', '#7A263A', '#F8FAFC'], 'clean'), // West Ham United
  717: mkKit('DEBET', ['solid', 'crew', '#FDB913', '#18191F', '#18191F', '#18191F', '#FDB913'], ['solid', 'v_neck', '#18191F', '#FDB913', '#FDB913', '#18191F', '#18191F'], 'clean'), // Wolverhampton Wanderers
  731: mkKit('CORENDON', ['vertical_stripes', 'crew', '#F58220', '#18191F', '#18191F', '#18191F', '#F58220'], ['solid', 'v_neck', '#F8FAFC', '#F58220', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Hull City
  720: mkKit('ROLLBIT', ['vertical_stripes', 'crew', '#D71920', '#F8FAFC', '#18191F', '#18191F', '#D71920'], ['solid', 'v_neck', '#FACC15', '#1E3A8A', '#1E3A8A', '#1E3A8A', '#FACC15'], 'clean'), // Southampton FC
  723: mkKit('MANEKI', ['vertical_stripes', 'crew', '#EE2737', '#F8FAFC', '#18191F', '#18191F', '#EE2737'], ['solid', 'v_neck', '#F8FAFC', '#EE2737', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Sheffield United
  722: mkKit('96.COM', ['solid', 'crew', '#6C1D45', '#99D6EA', '#99D6EA', '#F8FAFC', '#6C1D45'], ['solid', 'v_neck', '#14532D', '#F8FAFC', '#FACC15', '#14532D', '#14532D'], 'clean'), // Burnley FC
  725: mkKit('SPREADEX', ['vertical_stripes', 'crew', '#EB172B', '#F8FAFC', '#18191F', '#18191F', '#EB172B'], ['solid', 'v_neck', '#1E3A8A', '#F8FAFC', '#38BDF8', '#1E3A8A', '#1E3A8A'], 'clean'), // Sunderland AFC
  727: mkKit('UNIBET', ['center_band', 'crew', '#E00000', '#F8FAFC', '#F8FAFC', '#E00000', '#E00000'], ['solid', 'v_neck', '#1E3A8A', '#38BDF8', '#F8FAFC', '#1E3A8A', '#1E3A8A'], 'clean'), // Middlesbrough FC
  728: mkKit('IDEAL HEATING', ['vertical_stripes', 'crew', '#122244', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#122244'], ['solid', 'v_neck', '#FACC15', '#14532D', '#14532D', '#14532D', '#FACC15'], 'boxed'), // West Bromwich Albion
  724: mkKit('UTILITA', ['solid', 'crew', '#F78F1E', '#002D62', '#F8FAFC', '#002D62', '#F78F1E'], ['solid', 'v_neck', '#F8FAFC', '#F78F1E', '#002D62', '#002D62', '#F8FAFC'], 'clean'), // Luton Town
  732: mkKit('WATSON RAMSBOTT', ['half_and_half', 'polo', '#009EE0', '#F8FAFC', '#DC2626', '#F8FAFC', '#009EE0'], ['solid', 'crew', '#18191F', '#FACC15', '#FACC15', '#18191F', '#18191F'], 'minimal'), // Blackburn Rovers
  737: mkKit('UNDEFEATED', ['solid', 'crew', '#0000CC', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0000CC'], ['solid', 'v_neck', '#F8FAFC', '#0000CC', '#18191F', '#0000CC', '#F8FAFC'], 'clean'), // Birmingham City
  729: mkKit('BLAKELY', ['solid', 'crew', '#FFF200', '#00A650', '#00A650', '#00A650', '#FFF200'], ['solid', 'v_neck', '#18191F', '#FFF200', '#00A650', '#18191F', '#18191F'], 'clean'), // Norwich City
  730: mkKit('MRQ', ['solid', 'crew', '#FBEE23', '#18191F', '#DC2626', '#18191F', '#FBEE23'], ['solid', 'v_neck', '#1E3A8A', '#FBEE23', '#F8FAFC', '#1E3A8A', '#1E3A8A'], 'boxed'), // Watford FC
  738: mkKit('MOCKBA MODULAR', ['vertical_stripes', 'crew', '#0057B8', '#F8FAFC', '#18191F', '#18191F', '#0057B8'], ['solid', 'v_neck', '#FACC15', '#18191F', '#0057B8', '#18191F', '#FACC15'], 'clean'), // Sheffield Wednesday
  741: mkKit('FANHUB', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#0F172A', '#38BDF8', '#F8FAFC', '#0F172A', '#0F172A'], 'clean'), // Derby County
  768: mkKit('VISIT MALAYSIA', ['solid', 'crew', '#0070B5', '#F8FAFC', '#F8FAFC', '#0070B5', '#0070B5'], ['solid', 'v_neck', '#F8FAFC', '#0070B5', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Cardiff City

  // =========================================================================
  // ENGLAND TIER 3 (League One) — 18 Clubs
  // =========================================================================
  735: mkKit('BET365', ['vertical_stripes', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#FACC15', '#FACC15', '#18191F', '#18191F'], 'clean'), // Stoke City
  733: mkKit('ROBINS TV', ['solid', 'crew', '#E30613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#14532D', '#E30613', '#14532D', '#F8FAFC'], 'clean'), // Bristol City
  736: mkKit('PAR GROUP', ['solid', 'crew', '#F8FAFC', '#1E3A8A', '#1E3A8A', '#1E3A8A', '#F8FAFC'], ['solid', 'v_neck', '#1E3A8A', '#FACC15', '#F8FAFC', '#1E3A8A', '#1E3A8A'], 'clean'), // Preston North End
  734: mkKit('REVIVA COFFEE', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#008080', '#18191F', '#F8FAFC', '#18191F', '#008080'], 'clean'), // Swansea City
  743: mkKit('UNIV PORTSMOUTH', ['solid', 'crew', '#001489', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#001489', '#DC2626', '#001489', '#F8FAFC'], 'minimal'), // Portsmouth FC
  744: mkKit('MY GUILTREE', ['solid', 'crew', '#00194A', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#00194A'], ['solid', 'v_neck', '#FACC15', '#00194A', '#18191F', '#00194A', '#FACC15'], 'clean'), // Millwall FC
  740: mkKit('COPYBET', ['hoops', 'crew', '#1D5BA4', '#F8FAFC', '#1D5BA4', '#F8FAFC', '#1D5BA4'], ['solid', 'v_neck', '#18191F', '#F472B6', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Queens Park Rangers
  739: mkKit('CLASSIC BUILDER', ['solid', 'crew', '#004D25', '#F8FAFC', '#F8FAFC', '#004D25', '#004D25'], ['solid', 'v_neck', '#F8FAFC', '#004D25', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Plymouth Argyle
  742: mkKit('BANGKOK GLASS', ['solid', 'crew', '#F7EC13', '#00205B', '#00205B', '#00205B', '#F7EC13'], ['solid', 'v_neck', '#00205B', '#F7EC13', '#F8FAFC', '#00205B', '#00205B'], 'clean'), // Oxford United
  745: mkKit('UNITED AIRLINES', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Wrexham AFC
  746: mkKit('UTILITA', ['vertical_stripes', 'crew', '#0E63AD', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0E63AD'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Huddersfield Town
  747: mkKit('VICTORIAN PLUMB', ['solid', 'crew', '#F8FAFC', '#1E3A8A', '#DC2626', '#1E3A8A', '#F8FAFC'], ['solid', 'v_neck', '#1E3A8A', '#F8FAFC', '#DC2626', '#1E3A8A', '#1E3A8A'], 'clean'), // Bolton Wanderers
  748: mkKit('RSK', ['solid', 'crew', '#D4021D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#D4021D'], ['solid', 'v_neck', '#18191F', '#D4021D', '#F8FAFC', '#18191F', '#18191F'], 'boxed'), // Charlton Athletic
  749: mkKit('RAPID RESPONSE', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E03A3E'], ['solid', 'v_neck', '#F8FAFC', '#E03A3E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Barnsley FC
  750: mkKit('TREADFIRST', ['solid', 'crew', '#F58220', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#F58220'], ['solid', 'v_neck', '#18191F', '#F58220', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Blackpool FC
  752: mkKit('SMURFIT WESTRCK', ['vertical_stripes', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#0057B8', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Wigan Athletic
  751: mkKit('SELECT CAR', ['hoops', 'crew', '#004494', '#F8FAFC', '#004494', '#004494', '#F8FAFC'], ['solid', 'v_neck', '#FACC15', '#004494', '#18191F', '#18191F', '#FACC15'], 'clean'), // Reading FC
  753: mkKit('MICK GEORGE', ['solid', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0057B8'], ['solid', 'v_neck', '#18191F', '#38BDF8', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Peterborough United

  // =========================================================================
  // ENGLAND TIER 4 (League Two) — 18 Clubs
  // =========================================================================
  754: mkKit('ROTHERHAM HOSP', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Rotherham United
  755: mkKit('VITA GROUP', ['solid', 'crew', '#004C97', '#F8FAFC', '#F8FAFC', '#004C97', '#F8FAFC'], ['solid', 'v_neck', '#F8FAFC', '#004C97', '#18191F', '#004C97', '#F8FAFC'], 'clean'), // Stockport County
  756: mkKit('BRANSTON', ['vertical_stripes', 'crew', '#E03A3E', '#F8FAFC', '#18191F', '#18191F', '#E03A3E'], ['solid', 'v_neck', '#0F172A', '#38BDF8', '#F8FAFC', '#0F172A', '#0F172A'], 'clean'), // Lincoln City
  758: mkKit('ORIGIN DOORS', ['half_and_half', 'crew', '#002B5C', '#7CB9E8', '#F8FAFC', '#002B5C', '#002B5C'], ['solid', 'v_neck', '#F8FAFC', '#002B5C', '#7CB9E8', '#002B5C', '#F8FAFC'], 'clean'), // Wycombe Wanderers
  757: mkKit('XCAD NETWORK', ['vertical_stripes', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#E03A3E', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Stevenage FC
  763: mkKit('FANHUB', ['half_and_half', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0057B8'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Bristol Rovers
  760: mkKit('EAST LONDON', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#E03A3E', '#E03A3E'], ['solid', 'v_neck', '#F8FAFC', '#E03A3E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Leyton Orient
  762: mkKit('ONE CALL', ['solid', 'crew', '#F7EC13', '#0057B8', '#0057B8', '#0057B8', '#F7EC13'], ['solid', 'v_neck', '#18191F', '#F7EC13', '#F8FAFC', '#18191F', '#18191F'], 'boxed'), // Mansfield Town
  759: mkKit('HEL PERFORMANCE', ['vertical_stripes', 'crew', '#E03A3E', '#F8FAFC', '#18191F', '#18191F', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Exeter City
  761: mkKit('UNIV NORTHAMPTN', ['solid', 'crew', '#6C1D45', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#6C1D45'], ['solid', 'v_neck', '#F8FAFC', '#6C1D45', '#18191F', '#6C1D45', '#F8FAFC'], 'minimal'), // Northampton Town
  764: mkKit('MORRIS PROPERTY', ['vertical_stripes', 'crew', '#0057B8', '#FACC15', '#F8FAFC', '#0057B8', '#FACC15'], ['solid', 'v_neck', '#F8FAFC', '#0057B8', '#FACC15', '#0057B8', '#F8FAFC'], 'clean'), // Shrewsbury Town
  766: mkKit('BROOKS', ['solid', 'crew', '#F58220', '#18191F', '#18191F', '#18191F', '#F58220'], ['solid', 'v_neck', '#F8FAFC', '#F58220', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Cambridge United
  765: mkKit('PRESTEC', ['solid', 'crew', '#F7EC13', '#18191F', '#18191F', '#18191F', '#F7EC13'], ['solid', 'v_neck', '#18191F', '#F7EC13', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Burton Albion
  767: mkKit('THE PEOPLE PENS', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#E03A3E', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#E03A3E', '#18191F', '#18191F'], 'clean'), // Crawley Town
  772: mkKit('SUZUKI', ['solid', 'crew', '#F8FAFC', '#18191F', '#DC2626', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Milton Keynes Dons
  769: mkKit('JOHN PYE', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], ['solid', 'v_neck', '#0EA5E9', '#F8FAFC', '#18191F', '#0EA5E9', '#0EA5E9'], 'clean'), // Notts County
  775: mkKit('JCT600', ['vertical_stripes', 'crew', '#6C1D45', '#F59E0B', '#18191F', '#18191F', '#6C1D45'], ['solid', 'v_neck', '#F8FAFC', '#6C1D45', '#F59E0B', '#6C1D45', '#F8FAFC'], 'boxed'), // Bradford City
  774: mkKit('ECO-POWER', ['hoops', 'crew', '#E03A3E', '#F8FAFC', '#E03A3E', '#F8FAFC', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Doncaster Rovers

  // =========================================================================
  // ENGLAND TIER 5 (National League) — 18 Clubs
  // =========================================================================
  773: mkKit('BAUERVILL', ['solid', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#0057B8', '#0057B8'], ['solid', 'v_neck', '#F8FAFC', '#0057B8', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Gillingham FC
  776: mkKit('LEENGATE', ['solid', 'crew', '#004C97', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#004C97'], ['solid', 'v_neck', '#FACC15', '#004C97', '#18191F', '#18191F', '#FACC15'], 'clean'), // Chesterfield FC
  771: mkKit('SPORTS INTERACT', ['solid', 'crew', '#0033A0', '#FACC15', '#FACC15', '#0033A0', '#0033A0'], ['solid', 'v_neck', '#FACC15', '#0033A0', '#18191F', '#0033A0', '#FACC15'], 'clean'), // AFC Wimbledon
  770: mkKit('FIREBLADE', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#18191F', '#F8FAFC', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#E03A3E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Salford City
  777: mkKit('AQUA PURA', ['solid', 'crew', '#0057B8', '#F8FAFC', '#DC2626', '#F8FAFC', '#0057B8'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Carlisle United
  779: mkKit('ESSAR', ['solid', 'crew', '#F8FAFC', '#0057B8', '#0057B8', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#0F172A', '#10B981', '#F8FAFC', '#0F172A', '#0F172A'], 'clean'), // Tranmere Rovers
  780: mkKit('MI VENTURES', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Swindon Town
  778: mkKit('SYNECTICS', ['solid', 'crew', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Port Vale
  781: mkKit('POUNDLAND', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#14532D', '#E03A3E', '#E03A3E'], ['solid', 'v_neck', '#F8FAFC', '#E03A3E', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // Walsall FC
  782: mkKit('MORNINGSIDE', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#38BDF8', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Crewe Alexandra
  783: mkKit('MIRA SHOWERS', ['vertical_stripes', 'crew', '#E03A3E', '#F8FAFC', '#18191F', '#18191F', '#E03A3E'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Cheltenham Town
  786: mkKit('MYENERGI', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#DC2626', '#18191F', '#DC2626'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], 'clean'), // Grimsby Town
  787: mkKit('PURE VANS', ['solid', 'crew', '#F59E0B', '#18191F', '#18191F', '#18191F', '#F59E0B'], ['solid', 'v_neck', '#18191F', '#F59E0B', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Newport County
  791: mkKit('BES UTILITIES', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E03A3E'], ['solid', 'v_neck', '#0F172A', '#38BDF8', '#F8FAFC', '#0F172A', '#0F172A'], 'clean'), // Fleetwood Town
  785: mkKit('JF HORNBY', ['solid', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0057B8'], ['solid', 'v_neck', '#F8FAFC', '#0057B8', '#18191F', '#0057B8', '#F8FAFC'], 'clean'), // Barrow AFC
  784: mkKit('STRATA', ['vertical_stripes', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // Harrogate Town
  789: mkKit('WORKHORSE', ['vertical_stripes', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#0057B8', '#0057B8'], ['solid', 'v_neck', '#FACC15', '#0057B8', '#18191F', '#18191F', '#FACC15'], 'clean'), // Colchester United
  790: mkKit('MAZDA', ['solid', 'crew', '#E03A3E', '#F8FAFC', '#18191F', '#18191F', '#E03A3E'], ['solid', 'v_neck', '#F8FAFC', '#E03A3E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Morecambe FC

  // =========================================================================
  // GERMANY TIER 3 (3. Liga) — 18 Clubs
  // =========================================================================
  21: mkKit('TARGOBANK', ['solid', 'crew', '#E30613', '#F8FAFC', '#F8FAFC', '#E30613', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Fortuna Düsseldorf
  36: mkKit('NETTO', ['solid', 'crew', '#E30613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // SSV Jahn Regensburg
  35: mkKit('FIEGE', ['solid', 'crew', '#007A3D', '#18191F', '#F8FAFC', '#18191F', '#007A3D'], ['solid', 'v_neck', '#F8FAFC', '#007A3D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // SC Preußen Münster
  41: mkKit('28 BLACK', ['solid', 'crew', '#0053A0', '#F8FAFC', '#E30613', '#F8FAFC', '#0053A0'], ['solid', 'v_neck', '#F8FAFC', '#0053A0', '#E30613', '#0053A0', '#F8FAFC'], 'boxed'), // F.C. Hansa Rostock
  44: mkKit('IFM', ['solid', 'crew', '#E30613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // Rot-Weiss Essen
  42: mkKit('BRITA', ['vertical_stripes', 'crew', '#E30613', '#18191F', '#FACC15', '#18191F', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // SV Wehen Wiesbaden
  48: mkKit('GEBÄUDEREINIG.', ['vertical_stripes', 'crew', '#F2A900', '#18191F', '#18191F', '#18191F', '#F2A900'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#F2A900', '#18191F', '#F8FAFC'], 'clean'), // Alemannia Aachen
  52: mkKit('SUNTAT', ['vertical_stripes', 'crew', '#0054A6', '#18191F', '#F8FAFC', '#18191F', '#0054A6'], ['solid', 'v_neck', '#F8FAFC', '#0054A6', '#18191F', '#0054A6', '#F8FAFC'], 'clean'), // SV Waldhof Mannheim
  55: mkKit('VICTORS', ['vertical_stripes', 'crew', '#0054A6', '#18191F', '#F8FAFC', '#18191F', '#0054A6'], ['solid', 'v_neck', '#F8FAFC', '#0054A6', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // 1. FC Saarbrücken
  51: mkKit('AUDI SCHANZER', ['vertical_stripes', 'crew', '#E30613', '#18191F', '#F8FAFC', '#18191F', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FC Ingolstadt 04
  39: mkKit('WINAMAX', ['center_band', 'crew', '#F8FAFC', '#E32219', '#E32219', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#E32219', '#F8FAFC', '#18191F', '#E32219', '#E32219'], 'clean'), // VfB Stuttgart II
  54: mkKit('ETL', ['vertical_stripes', 'crew', '#E30613', '#18191F', '#F8FAFC', '#18191F', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // FC Viktoria Köln
  37: mkKit('1&1', ['solid', 'crew', '#FDE100', '#18191F', '#18191F', '#18191F', '#FDE100'], ['solid', 'v_neck', '#18191F', '#FDE100', '#FDE100', '#18191F', '#18191F'], 'boxed'), // Borussia Dortmund II
  53: mkKit('BECKHOFF', ['solid', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#DC2626', '#18191F', '#F8FAFC'], 'clean'), // SC Verl
  61: mkKit('ELF5', ['solid', 'crew', '#1D4ED8', '#FACC15', '#F8FAFC', '#1D4ED8', '#1D4ED8'], ['solid', 'v_neck', '#F8FAFC', '#1D4ED8', '#FACC15', '#1D4ED8', '#F8FAFC'], 'clean'), // FC Carl Zeiss Jena
  74: mkKit('FRANKFURTER', ['vertical_stripes', 'crew', '#18191F', '#1D4ED8', '#F8FAFC', '#18191F', '#1D4ED8'], ['solid', 'v_neck', '#F8FAFC', '#1D4ED8', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FSV Frankfurt
  57: mkKit('HIT', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // SC Fortuna Köln
  38: mkKit('HEISE', ['solid', 'crew', '#DC2626', '#18191F', '#15803D', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Hannover 96 II

  // =========================================================================
  // GERMANY TIER 4 (Regionalliga) — 18 Clubs
  // =========================================================================
  84: mkKit('STADTWERKE HGW', ['solid', 'crew', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Greifswalder FC
  90: mkKit('SUNMAKER', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Hallescher FC
  92: mkKit('TRINKGUT', ['hoops', 'crew', '#0054A6', '#F8FAFC', '#0054A6', '#0054A6', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#0054A6', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // MSV Duisburg
  60: mkKit('EMKA', ['solid', 'crew', '#DC2626', '#1D4ED8', '#F8FAFC', '#1D4ED8', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#1D4ED8', '#1D4ED8', '#F8FAFC'], 'clean'), // Wuppertaler SV
  65: mkKit('EVO', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // Kickers Offenbach
  34: mkKit('HUSQVARNA', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], 'clean'), // SSV Ulm 1846
  50: mkKit('ERZGEBIRGSSPARK', ['solid', 'crew', '#6B2D88', '#F8FAFC', '#F8FAFC', '#6B2D88', '#6B2D88'], ['solid', 'v_neck', '#F8FAFC', '#6B2D88', '#18191F', '#6B2D88', '#F8FAFC'], 'clean'), // FC Erzgebirge Aue
  49: mkKit('WEINGUT', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // SV Sandhausen
  56: mkKit('ALPENBAUER', ['solid', 'crew', '#E30613', '#0054A6', '#F8FAFC', '#0054A6', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#0054A6', '#E30613', '#0054A6', '#F8FAFC'], 'clean'), // SpVgg Unterhaching
  45: mkKit('DIE BAYERISCHE', ['vertical_stripes', 'crew', '#0091D3', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0091D3'], ['solid', 'v_neck', '#18191F', '#FACC15', '#0091D3', '#18191F', '#18191F'], 'clean'), // TSV 1860 München
  79: mkKit('MAISELS WEISSE', ['solid', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#18191F', '#EAB308', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // SpVgg Bayreuth
  85: mkKit('ALBA BERLIN', ['solid', 'crew', '#1D4ED8', '#F8FAFC', '#F8FAFC', '#1D4ED8', '#1D4ED8'], ['solid', 'v_neck', '#F8FAFC', '#1D4ED8', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // VSG Altglienicke
  68: mkKit('EVO OBERHAUSEN', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // SC Rot-Weiß Oberhausen
  75: mkKit('ALLGÄUER LATSCH', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // FC 08 Homburg
  115: mkKit('TELEKOM', ['solid', 'crew', '#DC052D', '#F8FAFC', '#F8FAFC', '#DC052D', '#DC052D'], ['solid', 'v_neck', '#F8FAFC', '#DC052D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FC Bayern München II
  94: mkKit('FLYERALARM', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // FC Würzburger Kickers
  62: mkKit('ETL', ['solid', 'crew', '#EAB308', '#1D4ED8', '#1D4ED8', '#1D4ED8', '#EAB308'], ['solid', 'v_neck', '#1D4ED8', '#EAB308', '#F8FAFC', '#1D4ED8', '#1D4ED8'], 'boxed'), // 1. FC Lokomotive Leipzig
  93: mkKit('H. & J. BRÜGGEN', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // VfB Lübeck

  // =========================================================================
  // GERMANY TIER 5 (Regionalliga / Oberliga) — 18 Clubs
  // =========================================================================
  70: mkKit('STARK PARTNER', ['solid', 'crew', '#B91C1C', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#B91C1C'], ['solid', 'v_neck', '#F8FAFC', '#B91C1C', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // BFC Dynamo
  58: mkKit('FLENDER', ['solid', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // 1. FC Bocholt
  82: mkKit('HÄCKER KÜCHEN', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // SV Rödinghausen
  64: mkKit('EINS ENERGIE', ['solid', 'crew', '#38BDF8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#38BDF8'], ['solid', 'v_neck', '#18191F', '#38BDF8', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Chemnitzer FC
  76: mkKit('KASSELER', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // KSV Hessen Kassel
  69: mkKit('KIK XXL', ['solid', 'crew', '#1D4ED8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#1D4ED8'], ['solid', 'v_neck', '#F8FAFC', '#1D4ED8', '#18191F', '#1D4ED8', '#F8FAFC'], 'boxed'), // SV Meppen
  66: mkKit('ENERGIE POTSDAM', ['solid', 'crew', '#1D4ED8', '#F8FAFC', '#F8FAFC', '#1D4ED8', '#1D4ED8'], ['solid', 'v_neck', '#F8FAFC', '#1D4ED8', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // SV Babelsberg 03
  63: mkKit('OMNI GROUP', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FSV Zwickau
  78: mkKit('WACKER', ['solid', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // SV Wacker Burghausen
  112: mkKit('KÖMMERLING', ['solid', 'crew', '#C3141E', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#C3141E'], ['solid', 'v_neck', '#F8FAFC', '#C3141E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // 1. FSV Mainz 05 II
  95: mkKit('LEIPZIGER', ['vertical_stripes', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // BSG Chemie Leipzig
  59: mkKit('SIBRE', ['solid', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // TSV Steinbach Haiger
  80: mkKit('ZUBLER', ['solid', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#18191F', '#EAB308', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // DJK Vilzing
  113: mkKit('INDEED', ['vertical_stripes', 'crew', '#E1000F', '#18191F', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#E1000F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Eintracht Frankfurt II
  100: mkKit('H. & J. BRÜGGEN', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // VfB Lübeck II
  114: mkKit('WOLF MÖBEL', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // 1. FC Schweinfurt 05
  81: mkKit('DIE BAYERISCHE', ['vertical_stripes', 'crew', '#0091D3', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0091D3'], ['solid', 'v_neck', '#18191F', '#FACC15', '#0091D3', '#18191F', '#18191F'], 'clean'), // TSV 1860 München II
  77: mkKit('PROWIN', ['solid', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // VfR Aalen
};
