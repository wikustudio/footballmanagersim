import { mkKit, type OfficialClubKitSpec } from './officialKitTypes';

/**
 * Hand-authored authentic real-world jerseys & front-of-shirt sponsors for:
 * - Argentina Tier 2 (Primera Nacional) [18 clubs]
 * - Brazil Tier 2 (Série B) [18 clubs]
 * - Ecuador Tier 2 (Serie B) [18 clubs]
 * - USA Tier 2 & Tier 3 (MLS / USL Championship / USL League One) [36 clubs]
 * - Japan Tier 2 (J2 League) [18 clubs]
 * - South Korea Tier 2 (K League 2) [18 clubs]
 * Total: 126 clubs. Strictly mod-gated (`isModActive === true`).
 */
export const OFFICIAL_KITS_LOWER_AMERICAS_ASIA: Record<number, OfficialClubKitSpec> = {
  // =========================================================================
  // ARGENTINA TIER 2 (Primera Nacional) — 18 Clubs
  // =========================================================================
  1919: mkKit('CATA INTERN.', ['vertical_stripes', 'crew', '#00529F', '#F8FAFC', '#00529F', '#00529F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#00529F', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Godoy Cruz
  1920: mkKit('BANCO MACRO', ['hoops', 'crew', '#00529F', '#DC2626', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#DC2626', '#00529F', '#F8FAFC'], 'clean'), // Club Atlético Tigre
  1921: mkKit('ESCO', ['hoops', 'crew', '#F8FAFC', '#78350F', '#78350F', '#78350F', '#F8FAFC'], ['solid', 'v_neck', '#78350F', '#F8FAFC', '#F8FAFC', '#78350F', '#78350F'], 'clean'), // CA Platense
  1922: mkKit('SUR FINANZAS', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#DC2626', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // CA Barracas Central
  1923: mkKit('OSPAT', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // CA Unión
  1924: mkKit('BANCOR', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Instituto AC Córdoba
  1925: mkKit('NALDO', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // CA Sarmiento
  1926: mkKit('SANTIAGO EST.', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#38BDF8', '#18191F', '#F8FAFC', '#18191F', '#38BDF8'], 'clean'), // CA Central Córdoba
  1927: mkKit('SPEED UNLIMITED', ['solid', 'crew', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // Deportivo Riestra
  1928: mkKit('MENDOZA', ['solid', 'crew', '#0033A0', '#F8FAFC', '#F8FAFC', '#0033A0', '#0033A0'], ['solid', 'v_neck', '#F8FAFC', '#0033A0', '#18191F', '#0033A0', '#F8FAFC'], 'clean'), // Independiente Rivadavia
  1929: mkKit('TUCUMÁN', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // San Martín de Tucumán
  1930: mkKit('CERVEZA QUILMES', ['solid', 'crew', '#F8FAFC', '#00529F', '#00529F', '#00529F', '#F8FAFC'], ['solid', 'v_neck', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Quilmes AC
  1931: mkKit('CABALLITO', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // Club Ferro Carril Oeste
  1932: mkKit('SAN JUAN', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // CA San Martín (SJ)
  1933: mkKit('BANCO MACRO', ['solid', 'crew', '#38BDF8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#38BDF8'], ['solid', 'v_neck', '#18191F', '#38BDF8', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Gimnasia y Esgrima de Jujuy
  1934: mkKit('CHACARITA', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // CA Chacarita Juniors
  1935: mkKit('MATADEROS', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // CA Nueva Chicago
  1936: mkKit('BERSS', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // CA Patronato

  // =========================================================================
  // BRAZIL TIER 2 (Série B) — 18 Clubs
  // =========================================================================
  1419: mkKit('ESPORTES SORTE', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#008000', '#F8FAFC'], 'clean'), // Goiás EC
  1420: mkKit('STAKE', ['vertical_stripes', 'crew', '#008000', '#F8FAFC', '#008000', '#F8FAFC', '#008000'], ['solid', 'v_neck', '#18191F', '#008000', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // EC Juventude
  1421: mkKit('REALS BET', ['hoops', 'crew', '#F8FAFC', '#008000', '#008000', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#008000', '#F8FAFC', '#18191F', '#008000', '#008000'], 'clean'), // Coritiba FBC
  1422: mkKit('ESPORTES SORTE', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], 'clean'), // Ceará SC
  1423: mkKit('BETVIP', ['hoops', 'crew', '#C8102E', '#18191F', '#FACC15', '#18191F', '#C8102E'], ['solid', 'v_neck', '#F8FAFC', '#C8102E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Sport Club do Recife
  1424: mkKit('BLAZE', ['hoops', 'crew', '#C8102E', '#18191F', '#F8FAFC', '#18191F', '#C8102E'], ['solid', 'v_neck', '#F8FAFC', '#C8102E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Atlético Goianiense
  1425: mkKit('CHAMPION', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Vila Nova FC
  1426: mkKit('ESTRELABET', ['hoops', 'crew', '#FFC000', '#18191F', '#F8FAFC', '#18191F', '#FFC000'], ['solid', 'v_neck', '#F8FAFC', '#FFC000', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Criciúma EC
  1427: mkKit('DPA', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#008000', '#F8FAFC'], 'clean'), // Guarani FC
  1428: mkKit('ESTRELABET', ['sash', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // AA Ponte Preta
  1429: mkKit('CHAMPION', ['hoops', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#DC2626', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // CRB
  1430: mkKit('PIXBET', ['vertical_stripes', 'crew', '#00529F', '#F8FAFC', '#00529F', '#00529F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#00529F', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Avaí FC
  1431: mkKit('AURORA', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#008000', '#F8FAFC'], 'clean'), // Chapecoense
  1432: mkKit('BETFAST', ['vertical_stripes', 'crew', '#C8102E', '#18191F', '#F8FAFC', '#18191F', '#C8102E'], ['solid', 'v_neck', '#F8FAFC', '#C8102E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Ituano FC
  1433: mkKit('GUARANÁ POTY', ['solid', 'crew', '#FFC000', '#008000', '#008000', '#008000', '#FFC000'], ['solid', 'v_neck', '#008000', '#FFC000', '#F8FAFC', '#008000', '#008000'], 'clean'), // Mirassol FC
  1434: mkKit('SICREDI', ['solid', 'crew', '#FFC000', '#18191F', '#18191F', '#18191F', '#FFC000'], ['solid', 'v_neck', '#18191F', '#FFC000', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Grêmio Novorizontino
  1435: mkKit('MARANHÃO', ['vertical_stripes', 'crew', '#15803D', '#FACC15', '#DC2626', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#DC2626', '#15803D', '#F8FAFC'], 'clean'), // Sampaio Corrêa FC
  1436: mkKit('TOMBOS', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Tombense FC

  // =========================================================================
  // ECUADOR TIER 2 (Serie B) — 18 Clubs
  // =========================================================================
  868: mkKit('GUAYAS', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // CS Patria
  869: mkKit('QUITO', ['solid', 'crew', '#2563EB', '#F8FAFC', '#FACC15', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Cumbayá FC
  870: mkKit('IBARRA', ['solid', 'crew', '#16A34A', '#F8FAFC', '#F8FAFC', '#16A34A', '#16A34A'], ['solid', 'v_neck', '#F8FAFC', '#16A34A', '#18191F', '#16A34A', '#F8FAFC'], 'clean'), // Imbabura SC
  871: mkKit('BANCO GUAYAQUIL', ['vertical_stripes', 'crew', '#1E3A8A', '#18191F', '#F472B6', '#18191F', '#1E3A8A'], ['solid', 'v_neck', '#F472B6', '#18191F', '#F8FAFC', '#18191F', '#F472B6'], 'clean'), // Independiente Juniors
  872: mkKit('EVEREST', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#0284C7', '#0284C7'], ['solid', 'v_neck', '#F8FAFC', '#0284C7', '#18191F', '#0284C7', '#F8FAFC'], 'clean'), // CD Everest
  874: mkKit('ATUNTAQUI', ['solid', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#18191F', '#EAB308', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Leones del Norte
  873: mkKit('PELILEO', ['solid', 'crew', '#2563EB', '#DC2626', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#DC2626', '#2563EB', '#F8FAFC'], 'clean'), // Chacaritas FC
  877: mkKit('ESPOLI', ['solid', 'crew', '#881337', '#F8FAFC', '#F8FAFC', '#881337', '#881337'], ['solid', 'v_neck', '#F8FAFC', '#881337', '#18191F', '#881337', '#F8FAFC'], 'clean'), // CD Espoli
  875: mkKit('IBARRA', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // San Antonio FC
  876: mkKit('ESMERALDAS', ['solid', 'crew', '#16A34A', '#FACC15', '#F8FAFC', '#16A34A', '#16A34A'], ['solid', 'v_neck', '#F8FAFC', '#16A34A', '#FACC15', '#16A34A', '#F8FAFC'], 'clean'), // Vargas Torres
  879: mkKit('MANABÍ', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#008000', '#F8FAFC'], 'clean'), // LDU Portoviejo
  880: mkKit('RIOBAMBA', ['solid', 'crew', '#00529F', '#DC2626', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#DC2626', '#00529F', '#F8FAFC'], 'clean'), // CD Olmedo
  878: mkKit('ULVR', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#008000', '#F8FAFC'], 'clean'), // Búhos ULVR FC
  883: mkKit('MACHALA', ['solid', 'crew', '#FFD700', '#18191F', '#18191F', '#18191F', '#FFD700'], ['solid', 'v_neck', '#18191F', '#FFD700', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Fuerza Amarilla SC
  881: mkKit('CAYAMBE', ['solid', 'crew', '#008000', '#FACC15', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#FACC15', '#008000', '#F8FAFC'], 'clean'), // Cuniburo FC
  882: mkKit('VINCES', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Santa Rita
  885: mkKit('QUEVEDO', ['solid', 'crew', '#DC2626', '#00529F', '#F8FAFC', '#00529F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // Deportivo Quevedo
  884: mkKit('ROCAFUERTE', ['solid', 'crew', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // Rocafuerte FC

  // =========================================================================
  // USA TIER 2 (MLS Clubs + Top USL Championship) — 18 Clubs
  // =========================================================================
  1016: mkKit('YETI', ['vertical_stripes', 'crew', '#00B140', '#18191F', '#F8FAFC', '#18191F', '#00B140'], ['solid', 'v_neck', '#F8FAFC', '#00B140', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Austin Bold FC / Austin FC
  1023: mkKit('TARGET', ['solid', 'crew', '#18191F', '#9BC2E6', '#9BC2E6', '#18191F', '#18191F'], ['solid', 'v_neck', '#9BC2E6', '#18191F', '#F8FAFC', '#18191F', '#9BC2E6'], 'clean'), // Minnesota United FC
  1014: mkKit('BIMBO', ['center_band', 'crew', '#002D55', '#D4AF37', '#D4AF37', '#002D55', '#002D55'], ['solid', 'v_neck', '#F8FAFC', '#002D55', '#38BDF8', '#002D55', '#F8FAFC'], 'clean'), // Philadelphia Union
  1015: mkKit('BMO', ['solid', 'crew', '#B81D24', '#18191F', '#F8FAFC', '#B81D24', '#B81D24'], ['solid', 'v_neck', '#F8FAFC', '#B81D24', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // Toronto FC
  1003: mkKit('CARVANA', ['center_band', 'crew', '#C8102E', '#F8FAFC', '#0A2240', '#C8102E', '#C8102E'], ['solid', 'v_neck', '#F8FAFC', '#0A2240', '#C8102E', '#0A2240', '#F8FAFC'], 'clean'), // Chicago Fire FC
  1010: mkKit('UNITEDHEALTH', ['solid', 'crew', '#0A2240', '#C8102E', '#F8FAFC', '#0A2240', '#0A2240'], ['solid', 'v_neck', '#F8FAFC', '#0A2240', '#C8102E', '#0A2240', '#F8FAFC'], 'clean'), // New England Revolution
  1006: mkKit('GUIDEHOUSE', ['solid', 'crew', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#DC2626', '#18191F', '#F8FAFC'], 'clean'), // D.C. United
  1008: mkKit('BMO', ['vertical_stripes', 'crew', '#00529B', '#18191F', '#F8FAFC', '#18191F', '#00529B'], ['solid', 'v_neck', '#F8FAFC', '#00529B', '#18191F', '#00529B', '#F8FAFC'], 'boxed'), // CF Montréal
  1018: mkKit('CHILDREN\'S', ['hoops', 'crew', '#E31837', '#002B5C', '#F8FAFC', '#E31837', '#E31837'], ['solid', 'v_neck', '#F8FAFC', '#002B5C', '#E31837', '#002B5C', '#F8FAFC'], 'clean'), // FC Dallas
  1020: mkKit('COMPASS MIN.', ['hoops', 'crew', '#002F65', '#91B0D5', '#F8FAFC', '#002F65', '#002F65'], ['solid', 'v_neck', '#F8FAFC', '#002F65', '#91B0D5', '#002F65', '#F8FAFC'], 'clean'), // Sporting Kansas City
  1017: mkKit('UCHEALTH', ['solid', 'crew', '#862633', '#9BC2E6', '#F8FAFC', '#862633', '#862633'], ['solid', 'v_neck', '#9BC2E6', '#862633', '#F8FAFC', '#862633', '#9BC2E6'], 'clean'), // Colorado Rapids
  1027: mkKit('INTERMEDIA', ['solid', 'crew', '#0051BA', '#18191F', '#F8FAFC', '#18191F', '#0051BA'], ['solid', 'v_neck', '#F8FAFC', '#0051BA', '#18191F', '#0051BA', '#F8FAFC'], 'clean'), // San Jose Earthquakes
  1038: mkKit('GE APPLIANCES', ['solid', 'crew', '#502D7F', '#FACC15', '#F8FAFC', '#502D7F', '#502D7F'], ['solid', 'v_neck', '#F8FAFC', '#502D7F', '#FACC15', '#502D7F', '#F8FAFC'], 'clean'), // Louisville City FC
  1043: mkKit('SEMINOLE', ['hoops', 'crew', '#006837', '#FACC15', '#F8FAFC', '#006837', '#006837'], ['solid', 'v_neck', '#F8FAFC', '#006837', '#FACC15', '#006837', '#F8FAFC'], 'clean'), // Tampa Bay Rowdies
  1033: mkKit('MUSC HEALTH', ['vertical_stripes', 'crew', '#FDB913', '#18191F', '#18191F', '#18191F', '#FDB913'], ['solid', 'v_neck', '#18191F', '#FDB913', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Charleston Battery
  1031: mkKit('BIRMINGHAM', ['solid', 'crew', '#18191F', '#D4AF37', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#D4AF37', '#18191F', '#F8FAFC'], 'clean'), // Birmingham Legion FC
  1066: mkKit('UC DAVIS HEALTH', ['solid', 'crew', '#8B2332', '#F8FAFC', '#D4AF37', '#8B2332', '#8B2332'], ['solid', 'v_neck', '#F8FAFC', '#8B2332', '#18191F', '#8B2332', '#F8FAFC'], 'clean'), // Sacramento Republic FC
  1034: mkKit('METRO DETROIT', ['solid', 'crew', '#7A1F3D', '#D4AF37', '#F8FAFC', '#7A1F3D', '#7A1F3D'], ['solid', 'v_neck', '#F8FAFC', '#7A1F3D', '#D4AF37', '#7A1F3D', '#F8FAFC'], 'clean'), // Detroit City FC

  // =========================================================================
  // USA TIER 3 (USL Championship / League One) — 18 Clubs
  // =========================================================================
  1036: mkKit('HONDA', ['solid', 'crew', '#002D62', '#DC2626', '#F8FAFC', '#002D62', '#002D62'], ['solid', 'v_neck', '#F8FAFC', '#002D62', '#DC2626', '#002D62', '#F8FAFC'], 'clean'), // Indy Eleven
  1040: mkKit('AHN', ['solid', 'crew', '#FDB913', '#18191F', '#18191F', '#18191F', '#FDB913'], ['solid', 'v_neck', '#18191F', '#FDB913', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Pittsburgh Riverhounds SC
  1041: mkKit('AMICA', ['solid', 'crew', '#00205B', '#FACC15', '#F8FAFC', '#00205B', '#00205B'], ['solid', 'v_neck', '#F8FAFC', '#00205B', '#FACC15', '#00205B', '#F8FAFC'], 'clean'), // Rhode Island FC
  1045: mkKit('SOUTHWEST UNIV', ['solid', 'crew', '#152238', '#38BDF8', '#F8FAFC', '#152238', '#152238'], ['solid', 'v_neck', '#38BDF8', '#152238', '#F8FAFC', '#152238', '#38BDF8'], 'clean'), // El Paso Locomotive FC
  1044: mkKit('CENTURA HEALTH', ['solid', 'crew', '#003366', '#38BDF8', '#F8FAFC', '#003366', '#003366'], ['solid', 'v_neck', '#F8FAFC', '#003366', '#38BDF8', '#003366', '#F8FAFC'], 'clean'), // Colorado Springs Switchbacks
  1032: mkKit('BROOKLYN', ['solid', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Brooklyn FC
  1039: mkKit('HELICON', ['solid', 'crew', '#002D62', '#00A3E0', '#EA580C', '#002D62', '#002D62'], ['solid', 'v_neck', '#F8FAFC', '#00A3E0', '#002D62', '#002D62', '#F8FAFC'], 'clean'), // Miami FC
  1046: mkKit('PLAZA HOTEL', ['solid', 'crew', '#18191F', '#F472B6', '#38BDF8', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#F472B6', '#18191F', '#F8FAFC'], 'clean'), // Las Vegas Lights FC
  1048: mkKit('ALVARADO ST.', ['solid', 'crew', '#003366', '#00A3E0', '#F8FAFC', '#003366', '#003366'], ['solid', 'v_neck', '#F8FAFC', '#00A3E0', '#003366', '#003366', '#F8FAFC'], 'clean'), // Monterey Bay FC
  1035: mkKit('TRINITY HEALTH', ['solid', 'crew', '#15803D', '#0033A0', '#F8FAFC', '#0033A0', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#0033A0', '#0033A0', '#F8FAFC'], 'clean'), // Hartford Athletic
  1042: mkKit('RPFG', ['solid', 'crew', '#003366', '#FACC15', '#F8FAFC', '#003366', '#003366'], ['solid', 'v_neck', '#F8FAFC', '#003366', '#FACC15', '#003366', '#F8FAFC'], 'clean'), // Jacksonville Armada FC
  1058: mkKit('EMIRATES', ['solid', 'crew', '#F8FAFC', '#006837', '#FACC15', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#006837', '#FACC15', '#F8FAFC', '#006837', '#006837'], 'clean'), // New York Cosmos
  1047: mkKit('UK HEALTHCARE', ['solid', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Lexington SC
  1037: mkKit('CORAS', ['solid', 'crew', '#C8102E', '#18191F', '#F8FAFC', '#18191F', '#C8102E'], ['solid', 'v_neck', '#F8FAFC', '#C8102E', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Loudoun United FC
  1064: mkKit('CHI HEALTH', ['solid', 'crew', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // Union Omaha
  1056: mkKit('PRISMA HEALTH', ['solid', 'crew', '#006837', '#003366', '#F8FAFC', '#003366', '#006837'], ['solid', 'v_neck', '#F8FAFC', '#006837', '#003366', '#003366', '#F8FAFC'], 'clean'), // Greenville Triumph SC
  1061: mkKit('UKROP\'S', ['solid', 'crew', '#E31B23', '#F8FAFC', '#F8FAFC', '#E31B23', '#E31B23'], ['solid', 'v_neck', '#F8FAFC', '#E31B23', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Richmond Kickers
  1055: mkKit('DAIRYLAND', ['solid', 'crew', '#38BDF8', '#F472B6', '#F8FAFC', '#38BDF8', '#38BDF8'], ['solid', 'v_neck', '#F472B6', '#18191F', '#F8FAFC', '#18191F', '#F472B6'], 'clean'), // Forward Madison FC

  // =========================================================================
  // JAPAN TIER 2 (J2 League) — 18 Clubs
  // =========================================================================
  2019: mkKit('NICIGAS', ['solid', 'crew', '#008000', '#D4AF37', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#D4AF37', '#008000', '#F8FAFC'], 'clean'), // Tokyo Verdy
  2020: mkKit('YAMAHA', ['solid', 'crew', '#38BDF8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#38BDF8'], ['solid', 'v_neck', '#F8FAFC', '#38BDF8', '#1E3A8A', '#1E3A8A', '#F8FAFC'], 'clean'), // Júbilo Iwata
  2021: mkKit('SUZUYO', ['solid', 'crew', '#F97316', '#18191F', '#F8FAFC', '#F97316', '#F97316'], ['solid', 'v_neck', '#F8FAFC', '#F97316', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Shimizu S-Pulse
  2022: mkKit('ONODERA GROUP', ['solid', 'crew', '#0EA5E9', '#F8FAFC', '#F8FAFC', '#0EA5E9', '#0EA5E9'], ['solid', 'v_neck', '#F8FAFC', '#0EA5E9', '#1E3A8A', '#0EA5E9', '#F8FAFC'], 'clean'), // Yokohama FC
  2023: mkKit('JAPANET', ['solid', 'crew', '#00529F', '#F97316', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#F97316', '#00529F', '#F8FAFC'], 'clean'), // V-Varen Nagasaki
  2024: mkKit('GROP', ['solid', 'crew', '#800020', '#F8FAFC', '#F8FAFC', '#800020', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#18191F', '#800020', '#F8FAFC'], 'clean'), // Fagiano Okayama
  2025: mkKit('IRIS OHYAMA', ['solid', 'crew', '#FACC15', '#00529F', '#00529F', '#00529F', '#FACC15'], ['solid', 'v_neck', '#F8FAFC', '#FACC15', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // Vegalta Sendai
  2026: mkKit('FUJI ELECTRIC', ['solid', 'crew', '#FACC15', '#15803D', '#DC2626', '#15803D', '#FACC15'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#FACC15', '#15803D', '#F8FAFC'], 'clean'), // JEF United Chiba
  2027: mkKit('ABeam', ['vertical_stripes', 'crew', '#00529F', '#F8FAFC', '#FACC15', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#FACC15', '#00529F', '#F8FAFC'], 'clean'), // Montedio Yamagata
  2028: mkKit('HAKUBAKU', ['solid', 'crew', '#00529F', '#DC2626', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#DC2626', '#00529F', '#F8FAFC'], 'clean'), // Ventforet Kofu
  2029: mkKit('DAIHATSU KYUSHU', ['solid', 'crew', '#00529F', '#F8FAFC', '#FACC15', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#FACC15', '#00529F', '#F8FAFC'], 'clean'), // Oita Trinita
  2030: mkKit('TDK', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'boxed'), // Blaublitz Akita
  2031: mkKit('UPR', ['solid', 'crew', '#F97316', '#18191F', '#F8FAFC', '#18191F', '#F97316'], ['solid', 'v_neck', '#F8FAFC', '#F97316', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Renofa Yamaguchi FC
  2032: mkKit('POCARI SWEAT', ['vertical_stripes', 'crew', '#00529F', '#15803D', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#15803D', '#00529F', '#F8FAFC'], 'clean'), // Tokushima Vortis
  2033: mkKit('K\'S DENKI', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // Mito HollyHock
  2034: mkKit('TKC', ['solid', 'crew', '#FACC15', '#00529F', '#00529F', '#00529F', '#FACC15'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#FACC15', '#00529F', '#F8FAFC'], 'clean'), // Tochigi SC
  2035: mkKit('HIRATA', ['solid', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Roasso Kumamoto
  2036: mkKit('NINGINEER', ['solid', 'crew', '#F97316', '#00529F', '#F8FAFC', '#00529F', '#F97316'], ['solid', 'v_neck', '#F8FAFC', '#F97316', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // Ehime FC

  // =========================================================================
  // SOUTH KOREA TIER 2 (K League 2) — 18 Clubs
  // =========================================================================
  3719: mkKit('E-LAND', ['solid', 'crew', '#002060', '#D4AF37', '#F8FAFC', '#002060', '#002060'], ['solid', 'v_neck', '#F8FAFC', '#002060', '#D4AF37', '#002060', '#F8FAFC'], 'clean'), // Seoul E-Land FC
  3720: mkKit('BUCHEON', ['solid', 'crew', '#CC0000', '#18191F', '#F8FAFC', '#18191F', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Bucheon FC 1995
  3721: mkKit('ASAN CITY', ['solid', 'crew', '#003399', '#FACC15', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#FACC15', '#003399', '#F8FAFC'], 'clean'), // Chungnam Asan FC
  3722: mkKit('GIMPO CITY', ['solid', 'crew', '#15803D', '#002060', '#F8FAFC', '#002060', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#002060', '#002060', '#F8FAFC'], 'clean'), // Gimpo FC
  3723: mkKit('CHEONGJU', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#003399', '#F8FAFC'], 'clean'), // Chungbuk Cheongju FC
  3724: mkKit('ANSAN', ['solid', 'crew', '#008000', '#F8FAFC', '#FACC15', '#008000', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#008000', '#F8FAFC'], 'clean'), // Ansan Greeners FC
  3725: mkKit('CHEONAN', ['solid', 'crew', '#38BDF8', '#003399', '#F8FAFC', '#003399', '#38BDF8'], ['solid', 'v_neck', '#F8FAFC', '#38BDF8', '#003399', '#003399', '#F8FAFC'], 'clean'), // Cheonan City FC
  3726: mkKit('HWASEONG', ['solid', 'crew', '#FF6600', '#18191F', '#F8FAFC', '#18191F', '#FF6600'], ['solid', 'v_neck', '#F8FAFC', '#FF6600', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Hwaseong FC
  3727: mkKit('SIHEUNG', ['solid', 'crew', '#0033AA', '#F8FAFC', '#F8FAFC', '#0033AA', '#0033AA'], ['solid', 'v_neck', '#F8FAFC', '#0033AA', '#18191F', '#0033AA', '#F8FAFC'], 'clean'), // Siheung Citizen FC
  3728: mkKit('GIMHAE', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Gimhae FC
  3729: mkKit('KORAIL', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#003399', '#F8FAFC'], 'clean'), // Daejeon Korail FC
  3730: mkKit('GANGNEUNG', ['solid', 'crew', '#FACC15', '#003399', '#003399', '#003399', '#FACC15'], ['solid', 'v_neck', '#003399', '#FACC15', '#F8FAFC', '#003399', '#003399'], 'clean'), // Gangneung Citizen FC
  3731: mkKit('KHNP', ['solid', 'crew', '#CC0000', '#003399', '#F8FAFC', '#003399', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#003399', '#003399', '#F8FAFC'], 'boxed'), // Gyeongju KHNP
  3732: mkKit('PAJU', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Paju Citizen FC
  3733: mkKit('CHANGWON', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#003399', '#F8FAFC'], 'clean'), // Changwon City FC
  3734: mkKit('ULSAN', ['solid', 'crew', '#008080', '#F8FAFC', '#F8FAFC', '#008080', '#008080'], ['solid', 'v_neck', '#F8FAFC', '#008080', '#18191F', '#008080', '#F8FAFC'], 'clean'), // Ulsan Citizen FC
  3735: mkKit('MOKPO', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#003399', '#F8FAFC'], 'clean'), // FC Mokpo
  3736: mkKit('YANGPYEONG', ['solid', 'crew', '#0033AA', '#F8FAFC', '#F8FAFC', '#0033AA', '#0033AA'], ['solid', 'v_neck', '#F8FAFC', '#0033AA', '#18191F', '#0033AA', '#F8FAFC'], 'clean'), // Yangpyeong FC
};
