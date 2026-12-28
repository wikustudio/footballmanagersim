/**
 * Geographic regional proximity model for realistic visiting supporter turnout.
 *
 * Particularly important in continental-distance leagues (MLS/USA, Canada, Australia)
 * where cross-country flights yield small hardy road pockets, while regional corridors
 * and neighboring rivalries (e.g. Toronto–Montréal, Toronto–New York, Montréal–New York,
 * Seattle–Portland–Vancouver, LA–LA, Columbus–Cincinnati, NY–Philadelphia, Sydney–Western Sydney)
 * bring lively traveling contingents that pack the compact guest pocket.
 *
 * All city matchers are strictly country-scoped so homonymous cities never collide
 * across nations (e.g. London Ontario vs London UK, Perth AUS vs Perth SCO).
 */

export interface TravelClubRef {
  id?: number | string;
  name?: string | null;
  country?: string | null;
  tier?: number | null;
}

export type AwayTravelProximityBand =
  | 'same_metro'
  | 'short_drive'
  | 'regional_corridor'
  | 'mid_distance'
  | 'long_haul'
  | 'unknown';

export interface RegionalAwayProximityResult {
  known: boolean;
  distanceKm: number | null;
  band: AwayTravelProximityBand;
  /** Target fill multiplier inside a compact continental-league guest pocket (0.34..1.00) */
  continentalTurnoutTarget: number;
  /** Secondary turnout multiplier for away curva prop/fill density (0.58..1.00) */
  curvaDensityScale: number;
  /** Extra turnout boost for regional trips in non-continental leagues (1.0..1.18) */
  regionalBoostMult: number;
  /** True for same-metro, short-drive, or regional-corridor trips (<= 650 km) */
  isRegionalClose: boolean;
  /** True for high-passion cross-border / regional away corridors (e.g. Toronto <-> Montreal) */
  isPassionateCorridor: boolean;
}

interface GeoCityPoint {
  lat: number;
  lon: number;
  regionKey: string;
}

const NORTH_AMERICA_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  // Canadian MLS + CPL major hubs
  { keywords: ['toronto', 'york ontario', 'york united', 'vaughan', 'barrie', 'simcoe county', 'guelph'], point: { lat: 43.6532, lon: -79.3832, regionKey: 'toronto' } },
  { keywords: ['hamilton', 'forge'], point: { lat: 43.2557, lon: -79.8711, regionKey: 'hamilton' } },
  { keywords: ['london ontario', 'london'], point: { lat: 42.9849, lon: -81.2453, regionKey: 'london_on' } },
  { keywords: ['montreal', 'montréal', 'cf montreal', 'cf montréal', 'laval', 'saint-laurent'], point: { lat: 45.5017, lon: -73.5673, regionKey: 'montreal' } },
  { keywords: ['ottawa', 'atletico ottawa', 'atlético ottawa'], point: { lat: 45.4215, lon: -75.6972, regionKey: 'ottawa' } },
  { keywords: ['halifax', 'hfx'], point: { lat: 44.6488, lon: -63.5752, regionKey: 'halifax' } },
  { keywords: ['winnipeg', 'valour'], point: { lat: 49.8951, lon: -97.1384, regionKey: 'winnipeg' } },
  { keywords: ['calgary', 'cavalry'], point: { lat: 51.0447, lon: -114.0719, regionKey: 'calgary' } },
  { keywords: ['edmonton'], point: { lat: 53.5461, lon: -113.4938, regionKey: 'edmonton' } },
  { keywords: ['vancouver', 'burnaby', 'tss rovers', 'langley'], point: { lat: 49.2827, lon: -123.1207, regionKey: 'vancouver' } },
  { keywords: ['victoria', 'langford', 'pacific fc'], point: { lat: 48.4284, lon: -123.3656, regionKey: 'victoria' } },
  { keywords: ['kamloops', 'rivers fc'], point: { lat: 50.6745, lon: -120.3273, regionKey: 'kamloops' } },

  // US Northeast & Mid-Atlantic
  { keywords: ['new york', 'nycfc', 'nyrb', 'red bulls', 'brooklyn', 'westchester'], point: { lat: 40.7128, lon: -74.0060, regionKey: 'new_york' } },
  { keywords: ['new england', 'boston', 'foxborough', 'pawtucket'], point: { lat: 42.3601, lon: -71.0589, regionKey: 'boston' } },
  { keywords: ['hartford'], point: { lat: 41.7658, lon: -72.6734, regionKey: 'hartford' } },
  { keywords: ['burlington'], point: { lat: 44.4759, lon: -73.2121, regionKey: 'burlington' } },
  { keywords: ['philadelphia'], point: { lat: 39.9526, lon: -75.1652, regionKey: 'philadelphia' } },
  { keywords: ['lancaster'], point: { lat: 40.0379, lon: -76.3055, regionKey: 'lancaster' } },
  { keywords: ['washington', 'd.c. united', 'dc united', 'loudoun', 'annapolis'], point: { lat: 38.9072, lon: -77.0369, regionKey: 'washington' } },
  { keywords: ['richmond', 'newport news'], point: { lat: 37.5407, lon: -77.4360, regionKey: 'richmond' } },
  { keywords: ['pittsburgh'], point: { lat: 40.4406, lon: -79.9959, regionKey: 'pittsburgh' } },

  // US Midwest & Great Lakes
  { keywords: ['columbus'], point: { lat: 39.9612, lon: -82.9988, regionKey: 'columbus' } },
  { keywords: ['cincinnati'], point: { lat: 39.1031, lon: -84.5120, regionKey: 'cincinnati' } },
  { keywords: ['detroit', 'flint'], point: { lat: 42.3314, lon: -83.0458, regionKey: 'detroit' } },
  { keywords: ['chicago'], point: { lat: 41.8781, lon: -87.6298, regionKey: 'chicago' } },
  { keywords: ['indianapolis', 'fort wayne'], point: { lat: 39.7684, lon: -86.1581, regionKey: 'indianapolis' } },
  { keywords: ['louisville', 'lexington'], point: { lat: 38.2527, lon: -85.7585, regionKey: 'louisville' } },
  { keywords: ['madison'], point: { lat: 43.0731, lon: -89.4012, regionKey: 'madison' } },
  { keywords: ['peoria'], point: { lat: 40.6936, lon: -89.5890, regionKey: 'peoria' } },
  { keywords: ['minnesota', 'minneapolis', 'st. paul'], point: { lat: 44.9778, lon: -93.2650, regionKey: 'minnesota' } },
  { keywords: ['des moines'], point: { lat: 41.5868, lon: -93.6250, regionKey: 'des_moines' } },
  { keywords: ['omaha'], point: { lat: 41.2565, lon: -95.9345, regionKey: 'omaha' } },
  { keywords: ['st. louis', 'saint louis'], point: { lat: 38.6270, lon: -90.1994, regionKey: 'st_louis' } },
  { keywords: ['kansas'], point: { lat: 39.0997, lon: -94.5786, regionKey: 'kansas_city' } },

  // US Southeast & Florida
  { keywords: ['atlanta'], point: { lat: 33.7490, lon: -84.3880, regionKey: 'atlanta' } },
  { keywords: ['charlotte'], point: { lat: 35.2271, lon: -80.8431, regionKey: 'charlotte' } },
  { keywords: ['greenville', 'charleston'], point: { lat: 34.8526, lon: -82.3940, regionKey: 'carolinas' } },
  { keywords: ['nashville'], point: { lat: 36.1627, lon: -86.7816, regionKey: 'nashville' } },
  { keywords: ['knoxville', 'chattanooga'], point: { lat: 35.9606, lon: -83.9207, regionKey: 'east_tennessee' } },
  { keywords: ['birmingham'], point: { lat: 33.5186, lon: -86.8104, regionKey: 'birmingham_al' } },
  { keywords: ['orlando'], point: { lat: 28.5383, lon: -81.3792, regionKey: 'orlando' } },
  { keywords: ['tampa', 'sarasota'], point: { lat: 27.9506, lon: -82.4572, regionKey: 'tampa' } },
  { keywords: ['jacksonville'], point: { lat: 30.3322, lon: -81.6557, regionKey: 'jacksonville' } },
  { keywords: ['miami', 'fort lauderdale', 'naples'], point: { lat: 25.7617, lon: -80.1918, regionKey: 'miami' } },

  // US Texas & Mountain West
  { keywords: ['austin'], point: { lat: 30.2672, lon: -97.7431, regionKey: 'austin' } },
  { keywords: ['houston'], point: { lat: 29.7604, lon: -95.3698, regionKey: 'houston' } },
  { keywords: ['dallas'], point: { lat: 32.7767, lon: -96.7970, regionKey: 'dallas' } },
  { keywords: ['corpus christi'], point: { lat: 27.8006, lon: -97.3964, regionKey: 'corpus_christi' } },
  { keywords: ['el paso'], point: { lat: 31.7619, lon: -106.4850, regionKey: 'el_paso' } },
  { keywords: ['colorado springs'], point: { lat: 38.8339, lon: -104.8214, regionKey: 'colorado_springs' } },
  { keywords: ['colorado', 'denver'], point: { lat: 39.7392, lon: -104.9903, regionKey: 'denver' } },
  { keywords: ['salt lake'], point: { lat: 40.7608, lon: -111.8910, regionKey: 'salt_lake' } },
  { keywords: ['boise'], point: { lat: 43.6150, lon: -116.2023, regionKey: 'boise' } },
  { keywords: ['las vegas'], point: { lat: 36.1699, lon: -115.1398, regionKey: 'las_vegas' } },
  { keywords: ['tucson', 'phoenix'], point: { lat: 32.2226, lon: -110.9747, regionKey: 'arizona' } },

  // US West Coast & Cascadia
  { keywords: ['seattle', 'sounders'], point: { lat: 47.6062, lon: -122.3321, regionKey: 'seattle' } },
  { keywords: ['spokane'], point: { lat: 47.6588, lon: -117.4260, regionKey: 'spokane' } },
  { keywords: ['portland', 'timbers'], point: { lat: 45.5152, lon: -122.6784, regionKey: 'portland' } },
  { keywords: ['los angeles', 'lafc', 'la galaxy', 'galaxy', 'socal'], point: { lat: 34.0522, lon: -118.2437, regionKey: 'los_angeles' } },
  { keywords: ['san diego'], point: { lat: 32.7157, lon: -117.1611, regionKey: 'san_diego' } },
  { keywords: ['san jose', 'monterey'], point: { lat: 37.3382, lon: -121.8863, regionKey: 'san_jose' } },
  { keywords: ['sacramento'], point: { lat: 38.5816, lon: -121.4944, regionKey: 'sacramento' } },
];

const AUSTRALIA_NZ_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['sydney', 'moore park', 'parramatta', 'campbelltown', 'macarthur', 'belmore', 'leichhardt', 'bossley', 'marconi'], point: { lat: -33.8688, lon: 151.2093, regionKey: 'sydney' } },
  { keywords: ['gosford', 'central coast'], point: { lat: -33.4269, lon: 151.3417, regionKey: 'gosford' } },
  { keywords: ['newcastle'], point: { lat: -32.9283, lon: 151.7817, regionKey: 'newcastle_au' } },
  { keywords: ['melbourne', 'western united', 'bundoora', 'olympic park', 'tarneit', 'albert park', 'preston'], point: { lat: -37.8136, lon: 144.9631, regionKey: 'melbourne' } },
  { keywords: ['brisbane', 'milton'], point: { lat: -27.4705, lon: 153.0260, regionKey: 'brisbane' } },
  { keywords: ['adelaide', 'hindmarsh'], point: { lat: -34.9285, lon: 138.6007, regionKey: 'adelaide' } },
  { keywords: ['perth', 'swan river'], point: { lat: -31.9505, lon: 115.8605, regionKey: 'perth_au' } },
  { keywords: ['wellington', 'nix'], point: { lat: -41.2865, lon: 174.7762, regionKey: 'wellington' } },
  { keywords: ['auckland', 'mount smart'], point: { lat: -36.8485, lon: 174.7633, regionKey: 'auckland' } },
];

const JAPAN_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['tokyo', 'machida', 'verdy', 'chiba', 'kashiwa', 'urawa', 'kawasaki', 'yokohama', 'shonan', 'kofu', 'mito', 'tochigi'], point: { lat: 35.6762, lon: 139.6503, regionKey: 'kanto' } },
  { keywords: ['osaka', 'gamba', 'cerezo', 'kobe', 'kyoto'], point: { lat: 34.6937, lon: 135.5023, regionKey: 'kansai' } },
  { keywords: ['nagoya', 'iwata', 'shimizu'], point: { lat: 35.1815, lon: 136.9066, regionKey: 'chubu' } },
  { keywords: ['sapporo', 'consadole'], point: { lat: 43.0618, lon: 141.3545, regionKey: 'hokkaido' } },
  { keywords: ['sendai', 'vegalta'], point: { lat: 38.2682, lon: 140.8694, regionKey: 'sendai' } },
  { keywords: ['yamagata', 'montedio'], point: { lat: 38.2554, lon: 140.3396, regionKey: 'yamagata' } },
  { keywords: ['akita', 'blaublitz'], point: { lat: 39.7200, lon: 140.1026, regionKey: 'akita' } },
  { keywords: ['niigata', 'albirex'], point: { lat: 37.9162, lon: 139.0364, regionKey: 'niigata' } },
  { keywords: ['kashima', 'antlers'], point: { lat: 35.9656, lon: 140.6448, regionKey: 'kashima' } },
  { keywords: ['hiroshima', 'sanfrecce'], point: { lat: 34.3853, lon: 132.4553, regionKey: 'hiroshima' } },
  { keywords: ['okayama', 'fagiano'], point: { lat: 34.6551, lon: 133.9195, regionKey: 'okayama' } },
  { keywords: ['yamaguchi', 'renofa'], point: { lat: 34.1785, lon: 131.4737, regionKey: 'yamaguchi' } },
  { keywords: ['tokushima', 'vortis'], point: { lat: 34.0703, lon: 134.5548, regionKey: 'tokushima' } },
  { keywords: ['ehime'], point: { lat: 33.8392, lon: 132.7657, regionKey: 'ehime' } },
  { keywords: ['fukuoka', 'avispa'], point: { lat: 33.5902, lon: 130.4017, regionKey: 'fukuoka' } },
  { keywords: ['tosu', 'sagan'], point: { lat: 33.3778, lon: 130.5061, regionKey: 'tosu' } },
  { keywords: ['nagasaki', 'v-varen'], point: { lat: 32.7503, lon: 129.8777, regionKey: 'nagasaki' } },
  { keywords: ['oita', 'trinita'], point: { lat: 33.2382, lon: 131.6126, regionKey: 'oita' } },
  { keywords: ['kumamoto', 'roasso'], point: { lat: 32.8031, lon: 130.7079, regionKey: 'kumamoto' } },
];

const KOREA_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['seoul', 'seongnam', 'anyang', 'bucheon', 'incheon', 'suwon', 'ansan', 'gimpo', 'hwaseong', 'siheung', 'paju', 'yangpyeong'], point: { lat: 37.5665, lon: 126.9780, regionKey: 'seoul_metro' } },
  { keywords: ['ulsan'], point: { lat: 35.5384, lon: 129.3114, regionKey: 'ulsan' } },
  { keywords: ['busan'], point: { lat: 35.1796, lon: 129.0756, regionKey: 'busan' } },
  { keywords: ['pohang'], point: { lat: 36.0190, lon: 129.3435, regionKey: 'pohang' } },
  { keywords: ['gyeongju'], point: { lat: 35.8562, lon: 129.2247, regionKey: 'gyeongju' } },
  { keywords: ['daegu'], point: { lat: 35.8714, lon: 128.6014, regionKey: 'daegu' } },
  { keywords: ['gimcheon'], point: { lat: 36.1398, lon: 128.1136, regionKey: 'gimcheon' } },
  { keywords: ['daejeon', 'cheongju', 'asan', 'cheonan'], point: { lat: 36.3504, lon: 127.3845, regionKey: 'chungcheong' } },
  { keywords: ['jeonbuk', 'jeonju'], point: { lat: 35.8242, lon: 127.1480, regionKey: 'jeonju' } },
  { keywords: ['gwangju'], point: { lat: 35.1595, lon: 126.8526, regionKey: 'gwangju' } },
  { keywords: ['jeonnam', 'mokpo'], point: { lat: 34.9367, lon: 127.6959, regionKey: 'jeonnam' } },
  { keywords: ['gangwon', 'gangneung'], point: { lat: 37.7519, lon: 128.8761, regionKey: 'gangwon' } },
  { keywords: ['gyeongnam', 'changwon', 'gimhae'], point: { lat: 35.2280, lon: 128.6811, regionKey: 'gyeongnam' } },
  { keywords: ['jeju'], point: { lat: 33.4996, lon: 126.5312, regionKey: 'jeju' } },
];

const INDIA_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['mohun bagan', 'east bengal', 'mohammedan'], point: { lat: 22.5726, lon: 88.3639, regionKey: 'kolkata' } },
  { keywords: ['mumbai'], point: { lat: 19.0760, lon: 72.8777, regionKey: 'mumbai' } },
  { keywords: ['goa', 'churchill'], point: { lat: 15.2993, lon: 74.1240, regionKey: 'goa' } },
  { keywords: ['kerala blasters', 'kochi'], point: { lat: 9.9312, lon: 76.2673, regionKey: 'kochi' } },
  { keywords: ['gokulam'], point: { lat: 11.2588, lon: 75.7804, regionKey: 'kozhikode' } },
  { keywords: ['bengaluru'], point: { lat: 12.9716, lon: 77.5946, regionKey: 'bengaluru' } },
  { keywords: ['chennaiyin'], point: { lat: 13.0827, lon: 80.2707, regionKey: 'chennai' } },
  { keywords: ['hyderabad'], point: { lat: 17.3850, lon: 78.4867, regionKey: 'hyderabad' } },
  { keywords: ['odisha'], point: { lat: 20.2961, lon: 85.8245, regionKey: 'bhubaneswar' } },
  { keywords: ['jamshedpur'], point: { lat: 22.8046, lon: 86.2029, regionKey: 'jamshedpur' } },
  { keywords: ['punjab'], point: { lat: 28.6139, lon: 77.2090, regionKey: 'delhi_punjab' } },
  { keywords: ['kashmir'], point: { lat: 34.0837, lon: 74.7973, regionKey: 'srinagar' } },
  { keywords: ['northeast', 'guwahati'], point: { lat: 26.1445, lon: 91.7362, regionKey: 'guwahati' } },
  { keywords: ['shillong'], point: { lat: 25.5788, lon: 91.8933, regionKey: 'shillong' } },
  { keywords: ['aizawl'], point: { lat: 23.7271, lon: 92.7176, regionKey: 'aizawl' } },
];

const INDONESIA_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['jakarta', 'persija', 'dewa', 'persita', 'tangerang'], point: { lat: -6.2088, lon: 106.8456, regionKey: 'jakarta' } },
  { keywords: ['bandung', 'persib'], point: { lat: -6.9175, lon: 107.6191, regionKey: 'bandung' } },
  { keywords: ['semarang', 'psis'], point: { lat: -6.9667, lon: 110.4167, regionKey: 'semarang' } },
  { keywords: ['solo', 'persis', 'sleman', 'pss'], point: { lat: -7.7956, lon: 110.3695, regionKey: 'yogyakarta_solo' } },
  { keywords: ['surabaya', 'persebaya', 'madura'], point: { lat: -7.2575, lon: 112.7521, regionKey: 'surabaya' } },
  { keywords: ['arema', 'malang'], point: { lat: -7.9666, lon: 112.6326, regionKey: 'malang' } },
  { keywords: ['kediri', 'persik'], point: { lat: -7.8480, lon: 112.0178, regionKey: 'kediri' } },
  { keywords: ['bali'], point: { lat: -8.5400, lon: 115.3200, regionKey: 'bali' } },
  { keywords: ['padang', 'semen'], point: { lat: -0.9471, lon: 100.4172, regionKey: 'padang' } },
  { keywords: ['borneo', 'samarinda'], point: { lat: -0.5022, lon: 117.1536, regionKey: 'samarinda' } },
  { keywords: ['barito'], point: { lat: -3.3186, lon: 114.5944, regionKey: 'banjarmasin' } },
  { keywords: ['makassar', 'psm'], point: { lat: -5.1477, lon: 119.4327, regionKey: 'makassar' } },
  { keywords: ['malut', 'ternate'], point: { lat: 0.7893, lon: 127.3770, regionKey: 'ternate' } },
  { keywords: ['biak', 'psbs'], point: { lat: -1.1833, lon: 136.0833, regionKey: 'biak' } },
];

const BRAZIL_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['flamengo', 'fluminense', 'vasco', 'botafogo'], point: { lat: -22.9068, lon: -43.1729, regionKey: 'rio' } },
  { keywords: ['palmeiras', 'corinthians', 'sao paulo', 'são paulo', 'santos', 'bragantino'], point: { lat: -23.5505, lon: -46.6333, regionKey: 'sao_paulo' } },
  { keywords: ['atletico mineiro', 'atlético mineiro', 'cruzeiro', 'america mineiro', 'américa mineiro'], point: { lat: -19.9167, lon: -43.9345, regionKey: 'belo_horizonte' } },
  { keywords: ['gremio', 'grêmio', 'internacional', 'juventude'], point: { lat: -30.0346, lon: -51.2177, regionKey: 'porto_alegre' } },
  { keywords: ['bahia', 'vitoria', 'vitória'], point: { lat: -12.9714, lon: -38.5014, regionKey: 'salvador' } },
  { keywords: ['fortaleza', 'ceara', 'ceará'], point: { lat: -3.7319, lon: -38.5267, regionKey: 'fortaleza' } },
  { keywords: ['sport recife', 'nautico', 'santa cruz'], point: { lat: -8.0476, lon: -34.8770, regionKey: 'recife' } },
  { keywords: ['athletico paranaense', 'coritiba'], point: { lat: -25.4284, lon: -49.2733, regionKey: 'curitiba' } },
  { keywords: ['cuiaba', 'cuiabá'], point: { lat: -15.6014, lon: -56.0979, regionKey: 'cuiaba' } },
  { keywords: ['goias', 'goiás', 'atletico goianiense', 'vila nova'], point: { lat: -16.6869, lon: -49.2648, regionKey: 'goiania' } },
  { keywords: ['criciuma', 'criciúma', 'avai', 'avaí', 'chapecoense'], point: { lat: -27.5954, lon: -48.5480, regionKey: 'santa_catarina' } },
];

const ARGENTINA_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['boca', 'river', 'racing', 'independiente', 'san lorenzo', 'velez', 'vélez', 'huracan', 'huracán', 'lanus', 'lanús', 'banfield', 'defensa', 'argentinos', 'platense', 'tigre', 'barracas', 'estudiantes', 'gimnasia'], point: { lat: -34.6037, lon: -58.3816, regionKey: 'buenos_aires' } },
  { keywords: ['rosario', 'newell'], point: { lat: -32.9442, lon: -60.6505, regionKey: 'rosario' } },
  { keywords: ['talleres', 'belgrano', 'instituto'], point: { lat: -31.4201, lon: -64.1888, regionKey: 'cordoba' } },
  { keywords: ['tucuman', 'tucumán'], point: { lat: -26.8083, lon: -65.2176, regionKey: 'tucuman' } },
  { keywords: ['godoy cruz', 'mendoza'], point: { lat: -32.8895, lon: -68.8458, regionKey: 'mendoza' } },
  { keywords: ['santa fe', 'colon', 'colón', 'union'], point: { lat: -31.6107, lon: -60.6973, regionKey: 'santa_fe' } },
];

const MEXICO_CITIES: ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }> = [
  { keywords: ['america', 'américa', 'cruz azul', 'pumas', 'toluca', 'pachuca', 'queretaro', 'querétaro', 'puebla'], point: { lat: 19.4326, lon: -99.1332, regionKey: 'cdmx' } },
  { keywords: ['guadalajara', 'chivas', 'atlas', 'necaxa', 'leon', 'león', 'san luis'], point: { lat: 20.6597, lon: -103.3496, regionKey: 'guadalajara' } },
  { keywords: ['monterrey', 'tigres', 'santos laguna'], point: { lat: 25.6866, lon: -100.3161, regionKey: 'monterrey' } },
  { keywords: ['tijuana'], point: { lat: 32.5149, lon: -117.0382, regionKey: 'tijuana' } },
  { keywords: ['juarez', 'juárez'], point: { lat: 31.6904, lon: -106.4245, regionKey: 'juarez' } },
  { keywords: ['mazatlan', 'mazatlán'], point: { lat: 23.2494, lon: -106.4111, regionKey: 'mazatlan' } },
];

/**
 * High-passion regional away travel corridors where supporters travel in much stronger
 * numbers than raw mileage alone suggests (e.g. Toronto <-> Montreal 401 Derby / Canadian Classique,
 * Cascadia Cup triangle, Northeast I-95 corridor, Hell is Real Ohio derby, Texas & Florida derbies).
 */
const PASSIONATE_CORRIDOR_PAIRS: ReadonlySet<string> = new Set([
  'montreal|toronto',
  'montreal|new_york',
  'montreal|boston',
  'montreal|ottawa',
  'new_york|toronto',
  'new_york|philadelphia',
  'new_york|boston',
  'new_york|washington',
  'philadelphia|washington',
  'portland|seattle',
  'seattle|vancouver',
  'portland|vancouver',
  'cincinnati|columbus',
  'miami|orlando',
  'austin|houston',
  'austin|dallas',
  'dallas|houston',
  'atlanta|charlotte',
  'atlanta|nashville',
  'los_angeles|san_diego',
  'los_angeles|san_jose',
  'chicago|st_louis',
  'kansas_city|st_louis',
  'calgary|edmonton',
  'hamilton|toronto',
  'gosford|sydney',
  'newcastle_au|sydney',
  'auckland|wellington',
  'bandung|jakarta',
  'malang|surabaya',
  'kansai|kanto',
  'fukuoka|tosu',
  'busan|ulsan',
  'rio|sao_paulo',
  'buenos_aires|rosario',
  'cdmx|guadalajara',
]);

function makePairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function normalizeName(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function resolveClubTravelCoordinates(club?: TravelClubRef | null): GeoCityPoint | null {
  if (!club) return null;
  const country = String(club.country || '').trim().toUpperCase();
  const name = normalizeName(club.name);
  if (!name) return null;

  if (country === 'USA' || country === 'CAN') {
    for (const entry of NORTH_AMERICA_CITIES) {
      for (const kw of entry.keywords) {
        const normKw = normalizeName(kw);
        if (name.includes(normKw)) {
          return entry.point;
        }
      }
    }
    return null;
  }

  if (country === 'AUS' || country === 'NZL') {
    for (const entry of AUSTRALIA_NZ_CITIES) {
      for (const kw of entry.keywords) {
        const normKw = normalizeName(kw);
        if (name.includes(normKw)) {
          return entry.point;
        }
      }
    }
    return null;
  }

  const tableMap: Record<string, ReadonlyArray<{ keywords: readonly string[]; point: GeoCityPoint }>> = {
    JPN: JAPAN_CITIES,
    KOR: KOREA_CITIES,
    IND: INDIA_CITIES,
    IDN: INDONESIA_CITIES,
    BRA: BRAZIL_CITIES,
    ARG: ARGENTINA_CITIES,
    MEX: MEXICO_CITIES,
  };
  const table = tableMap[country];
  if (table) {
    for (const entry of table) {
      for (const kw of entry.keywords) {
        if (name.includes(normalizeName(kw))) {
          return entry.point;
        }
      }
    }
  }

  return null;
}

export function haversineDistanceKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

/**
 * Computes deterministic geographic travel proximity and away-turnout targets
 * for a host vs visiting club matchup.
 */
export function computeRegionalAwayProximity(
  homeClub?: TravelClubRef | null,
  awayClub?: TravelClubRef | null
): RegionalAwayProximityResult {
  const homePt = resolveClubTravelCoordinates(homeClub);
  const awayPt = resolveClubTravelCoordinates(awayClub);

  if (!homePt || !awayPt) {
    return {
      known: false,
      distanceKm: null,
      band: 'unknown',
      continentalTurnoutTarget: 0.44,
      curvaDensityScale: 0.64,
      regionalBoostMult: 1.0,
      isRegionalClose: false,
      isPassionateCorridor: false,
    };
  }

  const distKm = haversineDistanceKm(homePt, awayPt);
  const sameMetro = homePt.regionKey === awayPt.regionKey || distKm <= 80;
  const pairKey = makePairKey(homePt.regionKey, awayPt.regionKey);
  const isPassionateCorridor = sameMetro || PASSIONATE_CORRIDOR_PAIRS.has(pairKey);

  // Special marquee Canadian 401 Derby boost (Montréal <-> Toronto): famously heavy away travel
  const isCanadianClassique = pairKey === 'montreal|toronto';

  if (sameMetro) {
    return {
      known: true,
      distanceKm: distKm,
      band: 'same_metro',
      continentalTurnoutTarget: 0.98,
      curvaDensityScale: 0.96,
      regionalBoostMult: 1.18,
      isRegionalClose: true,
      isPassionateCorridor: true,
    };
  }

  if (distKm <= 380) {
    const t = Math.max(0, Math.min(1, (distKm - 80) / 300));
    const baseTarget = 0.92 - t * 0.14 + (isPassionateCorridor ? 0.06 : 0);
    return {
      known: true,
      distanceKm: distKm,
      band: 'short_drive',
      continentalTurnoutTarget: Number(Math.min(0.98, baseTarget).toFixed(3)),
      curvaDensityScale: Number(Math.min(0.95, 0.88 - t * 0.08 + (isPassionateCorridor ? 0.05 : 0)).toFixed(3)),
      regionalBoostMult: 1.14,
      isRegionalClose: true,
      isPassionateCorridor,
    };
  }

  if (distKm <= 650) {
    const t = Math.max(0, Math.min(1, (distKm - 380) / 270));
    const corridorBonus = isCanadianClassique ? 0.22 : isPassionateCorridor ? 0.10 : 0;
    const baseTarget = 0.74 - t * 0.14 + corridorBonus;
    const baseDensity = 0.78 - t * 0.08 + (isCanadianClassique ? 0.16 : isPassionateCorridor ? 0.08 : 0);
    return {
      known: true,
      distanceKm: distKm,
      band: 'regional_corridor',
      continentalTurnoutTarget: Number(Math.min(0.96, baseTarget).toFixed(3)),
      curvaDensityScale: Number(Math.min(0.94, baseDensity).toFixed(3)),
      regionalBoostMult: isCanadianClassique ? 1.16 : 1.09,
      isRegionalClose: true,
      isPassionateCorridor,
    };
  }

  if (distKm <= 1250) {
    const t = Math.max(0, Math.min(1, (distKm - 650) / 600));
    const baseTarget = 0.58 - t * 0.14 + (isPassionateCorridor ? 0.06 : 0);
    return {
      known: true,
      distanceKm: distKm,
      band: 'mid_distance',
      continentalTurnoutTarget: Number(Math.max(0.42, baseTarget).toFixed(3)),
      curvaDensityScale: Number(Math.max(0.62, 0.72 - t * 0.08).toFixed(3)),
      regionalBoostMult: 1.03,
      isRegionalClose: false,
      isPassionateCorridor,
    };
  }

  // Long-haul cross-continental flight (> 1,250 km): compact hardy away pocket
  const longT = Math.max(0, Math.min(1, (distKm - 1250) / 2800));
  return {
    known: true,
    distanceKm: distKm,
    band: 'long_haul',
    continentalTurnoutTarget: Number((0.44 - longT * 0.10).toFixed(3)),
    curvaDensityScale: Number((0.62 - longT * 0.06).toFixed(3)),
    regionalBoostMult: 1.0,
    isRegionalClose: false,
    isPassionateCorridor: false,
  };
}
