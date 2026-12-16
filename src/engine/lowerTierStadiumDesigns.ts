/**
 * Complete curated real-world & near-original stadium architecture registry for ALL
 * remaining Tier 2 through Tier 11 clubs across both the base database and the
 * Real-Name Mod expansion (ENG T4-T7, GER T5-T11, ESP T4-T6, ITA T4-T6, FRA T4-T5,
 * POR T4-T6, USA T3-T5, POL T2-T5, DEN T2, NOR T2, SWE T2, KOR T2).
 *
 * Keyed strictly by `${COUNTRY}:${CLUB_ID}` so every club resolves identically
 * in unlicensed base mode and real-name mod mode with zero substring collisions.
 */

import type { StadiumArchitectureStyle } from '../types';

export const LOWER_TIER_CLUB_STADIUM_STYLES: Record<string, StadiumArchitectureStyle> = {
  // === ENG Tier 4 (EFL League Two / Upper Pyramid — 18 clubs) ===
  'ENG:754': 'english_box',      // Rotherham United — New York Stadium
  'ENG:755': 'english_box',      // Stockport County — Edgeley Park
  'ENG:756': 'english_box',      // Lincoln City — LNER Stadium (Sincil Bank)
  'ENG:758': 'english_box',      // Wycombe Wanderers — Adams Park
  'ENG:757': 'english_box',      // Stevenage FC — Lamex Stadium (Broadhall Way)
  'ENG:763': 'english_box',      // Bristol Rovers — Memorial Stadium
  'ENG:760': 'english_box',      // Leyton Orient — Gaughan Group Stadium (Brisbane Road)
  'ENG:762': 'english_box',      // Mansfield Town — One Call Stadium (Field Mill)
  'ENG:759': 'english_box',      // Exeter City — St James Park
  'ENG:761': 'english_box',      // Northampton Town — Sixfields Stadium
  'ENG:764': 'english_box',      // Shrewsbury Town — Croud Meadow
  'ENG:766': 'english_box',      // Cambridge United — Abbey Stadium
  'ENG:765': 'english_box',      // Burton Albion — Pirelli Stadium
  'ENG:767': 'english_box',      // Crawley Town — Broadfield Stadium
  'ENG:772': 'continental_bowl', // Milton Keynes Dons — Stadium MK (modern enclosed sunken bowl)
  'ENG:769': 'english_box',      // Notts County — Meadow Lane
  'ENG:775': 'english_box',      // Bradford City — University of Bradford Stadium (Valley Parade)
  'ENG:774': 'english_box',      // Doncaster Rovers — Eco-Power Stadium

  // === ENG Tier 5 (EFL League Two / Lower — 18 clubs) ===
  'ENG:773': 'english_box',      // Gillingham FC — Priestfield Stadium
  'ENG:776': 'english_box',      // Chesterfield FC — SMH Group Stadium
  'ENG:771': 'english_box',      // AFC Wimbledon — Cherry Red Records Stadium (Plough Lane)
  'ENG:770': 'english_box',      // Salford City — Peninsula Stadium (Moor Lane)
  'ENG:777': 'english_box',      // Carlisle United — Brunton Park
  'ENG:779': 'english_box',      // Tranmere Rovers — Prenton Park
  'ENG:780': 'english_box',      // Swindon Town — County Ground
  'ENG:778': 'english_box',      // Port Vale — Vale Park
  'ENG:781': 'english_box',      // Walsall FC — Poundland Bescot Stadium
  'ENG:782': 'english_box',      // Crewe Alexandra — Mornflake Stadium (Gresty Road)
  'ENG:783': 'english_box',      // Cheltenham Town — Whaddon Road
  'ENG:786': 'english_box',      // Grimsby Town — Blundell Park
  'ENG:787': 'english_box',      // Newport County — Rodney Parade
  'ENG:791': 'english_box',      // Fleetwood Town — Highbury Stadium
  'ENG:785': 'open_terrace',     // Barrow AFC — SO Legal Stadium (Holker Street)
  'ENG:784': 'open_terrace',     // Harrogate Town — Exercise Stadium (Wetherby Road)
  'ENG:789': 'english_box',      // Colchester United — JobServe Community Stadium
  'ENG:790': 'english_box',      // Morecambe FC — Mazuma Mobile Stadium

  // === ENG Tier 6 (National League — 18 clubs) ===
  'ENG:788': 'open_terrace',     // Accrington Stanley — Wham Stadium (Crown Ground)
  'ENG:792': 'open_terrace',     // Bromley FC — Hayes Lane
  'ENG:793': 'english_box',      // Oldham Athletic — Boundary Park
  'ENG:816': 'open_terrace',     // Hampton & Richmond Borough — Beveree Stadium
  'ENG:796': 'english_box',      // Southend United — Roots Hall
  'ENG:794': 'english_box',      // Rochdale AFC — Crown Oil Arena (Spotland)
  'ENG:795': 'english_box',      // York City — LNER Community Stadium
  'ENG:798': 'english_box',      // Barnet FC — The Hive Stadium
  'ENG:800': 'olympic_track',    // Gateshead FC — Gateshead International Stadium (real athletics track!)
  'ENG:801': 'open_terrace',     // Altrincham FC — J. Davidson Stadium (Moss Lane)
  'ENG:799': 'open_terrace',     // Solihull Moors — ARMCO Arena (Damson Park)
  'ENG:797': 'open_terrace',     // Forest Green Rovers — The New Lawn
  'ENG:804': 'english_box',      // FC Halifax Town — The Shay
  'ENG:806': 'english_box',      // Hartlepool United — Prestige Group Stadium (Victoria Park)
  'ENG:805': 'open_terrace',     // Aldershot Town — EBB Stadium (Recreation Ground)
  'ENG:802': 'open_terrace',     // Dagenham & Redbridge — Victoria Road
  'ENG:803': 'open_terrace',     // Eastleigh FC — Silverlake Stadium
  'ENG:808': 'english_box',      // Yeovil Town — Huish Park

  // === ENG Tier 7 (National League North & South — 18 clubs) ===
  'ENG:807': 'open_terrace',     // Woking FC — Laithwaite Community Stadium (Kingfield)
  'ENG:815': 'open_terrace',     // Sutton United — VBS Community Stadium (Gander Green Lane)
  'ENG:810': 'open_terrace',     // Boston United — Jakemans Community Stadium
  'ENG:809': 'open_terrace',     // Tamworth FC — The Lamb Ground
  'ENG:814': 'open_terrace',     // Ebbsfleet United — Kuflink Stadium (Stonebridge Road)
  'ENG:811': 'open_terrace',     // Braintree Town — Cressing Road
  'ENG:813': 'open_terrace',     // Wealdstone FC — Grosvenor Vale
  'ENG:812': 'open_terrace',     // Maidenhead United — York Road
  'ENG:819': 'open_terrace',     // King's Lynn Town — The Walks
  'ENG:818': 'english_box',      // Kidderminster Harriers — Aggborough Stadium
  'ENG:820': 'open_terrace',     // Southport FC — Haig Avenue
  'ENG:817': 'open_terrace',     // FC United of Manchester — Broadhurst Park
  'ENG:822': 'english_box',      // Chester FC — Deva Stadium
  'ENG:821': 'open_terrace',     // Hereford FC — Edgar Street
  'ENG:823': 'open_terrace',     // Spennymoor Town — The Brewery Field
  'ENG:825': 'open_terrace',     // Chorley FC — Victory Park
  'ENG:824': 'open_terrace',     // Farsley Celtic — The Citadel
  'ENG:826': 'open_terrace',     // Darlington FC — Blackwell Meadows

  // === GER Tier 5 (Regionalliga — 18 clubs) ===
  'GER:70':  'olympic_track',    // BFC Dynamo — Sportforum Hohenschönhausen
  'GER:58':  'open_terrace',     // 1. FC Bocholt — Stadion am Hünting
  'GER:82':  'open_terrace',     // SV Rödinghausen — Häcker Wiehenstadion
  'GER:64':  'english_box',      // Chemnitzer FC — Stadion an der Gellertstraße
  'GER:76':  'olympic_track',    // KSV Hessen Kassel — Auestadion
  'GER:69':  'english_box',      // SV Meppen — Hänsch-Arena
  'GER:66':  'english_box',      // SV Babelsberg 03 — Karl-Liebknecht-Stadion
  'GER:63':  'english_box',      // FSV Zwickau — GGZ-Arena
  'GER:78':  'english_box',      // SV Wacker Burghausen — Wacker-Arena
  'GER:112': 'english_box',      // 1. FSV Mainz 05 II — Bruchwegstadion
  'GER:95':  'open_terrace',     // BSG Chemie Leipzig — Alfred-Kunze-Sportpark
  'GER:59':  'open_terrace',     // TSV Steinbach Haiger — SIBRE-Sportzentrum Haarwasen
  'GER:80':  'open_terrace',     // DJK Vilzing — Manfred-Zollner-Stadion
  'GER:113': 'open_terrace',     // Eintracht Frankfurt II — Ahorn Camp Sportpark
  'GER:100': 'open_terrace',     // VfB Lübeck II — Sportplatz an der Lohmühle
  'GER:114': 'olympic_track',    // 1. FC Schweinfurt 05 — Sachs-Stadion
  'GER:81':  'english_box',      // TSV 1860 München II — Grünwalder Stadion
  'GER:77':  'english_box',      // VfR Aalen — Centus Arena

  // === GER Tier 6 (Regionalliga / Oberliga — 17 clubs) ===
  'GER:67':  'english_box',      // FC Gütersloh — Ohlendorf Stadion im Heidewald
  'GER:106': 'english_box',      // Borussia Mönchengladbach II — Grenzlandstadion
  'GER:117': 'olympic_track',    // 1. FC Nürnberg II — Max-Morlock-Platz / Valznerweiher
  'GER:83':  'olympic_track',    // 1. FC Düren — Westkampfbahn
  'GER:105': 'english_box',      // 1. FC Köln II — Franz-Kremer-Stadion
  'GER:99':  'olympic_track',    // Hertha BSC II — Stadion auf dem Wurfplatz
  'GER:111': 'olympic_track',    // SG Barockstadt Fulda-Lehnerz — Stadion der Stadt Fulda
  'GER:102': 'open_terrace',     // FC Teutonia 05 Ottensen — Stadion Hoheluft
  'GER:96':  'olympic_track',    // FC Viktoria 1889 Berlin — Stadion Lichterfelde
  'GER:73':  'open_terrace',     // SGV Freiberg — Wasenstadion
  'GER:101': 'open_terrace',     // SV Drochtersen/Assel — Kehdinger Stadion
  'GER:107': 'english_box',      // FC Schalke 04 II — Parkstadion
  'GER:88':  'open_terrace',     // SC Weiche Flensburg 08 — Manfred-Werner-Stadion
  'GER:109': 'english_box',      // SC Paderborn 07 II — Home Deluxe Arena
  'GER:71':  'olympic_track',    // FV Illertissen — Vöhlinstadion
  'GER:108': 'olympic_track',    // Fortuna Düsseldorf II — Paul-Janes-Stadion
  'GER:87':  'open_terrace',     // TuS Blau-Weiß Lohne — Heinz-Dettmer-Stadion

  // === GER Tier 7 (Oberliga — 18 clubs) ===
  'GER:103': 'english_box',      // FC Eintracht Norderstedt 03 — Edmund-Plambeck-Stadion
  'GER:110': 'open_terrace',     // FC-Astoria Walldorf — Dietmar-Hopp-Sportpark
  'GER:118': 'open_terrace',     // TSV Aubstadt — NGN-Arena
  'GER:104': 'open_terrace',     // SC Wiedenbrück — Jahnstadion
  'GER:97':  'english_box',      // ZFC Meuselwitz — bluechip-Arena
  'GER:121': 'open_terrace',     // SpVgg Ansbach 09 — Xaver-Bertsch-Sportpark
  'GER:98':  'olympic_track',    // FSV 63 Luckenwalde — Werner-Seelenbinder-Stadion
  'GER:116': 'olympic_track',    // FC Augsburg II — Rosenaustadion
  'GER:119': 'open_terrace',     // TSV Buchbach — SMR-Arena
  'GER:89':  'open_terrace',     // SSV Jeddeloh II — 53acht-Arena
  'GER:120': 'olympic_track',    // FC Eintracht Bamberg — Fuchs-Park-Stadion
  'GER:72':  'open_terrace',     // Bremer SV — Stadion am Panzenberg
  'GER:86':  'olympic_track',    // FC Eilenburg — Ilburg-Stadion
  'GER:180': 'english_box',      // SG Sonnenhof Großaspach — WIRmachenDRUCK Arena
  'GER:151': 'olympic_track',    // SV Atlas Delmenhorst — Städtisches Stadion an der Düsternortstraße
  'GER:124': 'english_box',      // SV Stuttgarter Kickers — GAZi-Stadion auf der Waldau
  'GER:160': 'open_terrace',     // SC Düsseldorf-West — BZA Schorlemerstraße
  'GER:152': 'olympic_track',    // VfV 06 Hildesheim — Friedrich-Ebert-Stadion

  // === GER Tier 8 (Oberliga / Verbandsliga — 18 clubs) ===
  'GER:169': 'english_box',      // FK Pirmasens — Sportpark Husterhöhe
  'GER:125': 'open_terrace',     // Altona 93 — Adolf-Jäger-Kampfbahn
  'GER:181': 'olympic_track',    // 1. Göppinger SV — Stadion Hohenstaufenstraße
  'GER:174': 'open_terrace',     // FC Bayern Alzenau — Mairec Arena
  'GER:140': 'open_terrace',     // SV Lichtenberg 47 — Hans-Zoschke-Stadion
  'GER:188': 'open_terrace',     // VfB Eichstätt — Liqui-Moly-Stadion
  'GER:168': 'open_terrace',     // SC Preußen Münster II — Preußen-Sportpark
  'GER:137': 'olympic_track',    // SV Eintracht Trier 05 — Moselstadion
  'GER:128': 'olympic_track',    // TuS Koblenz — Stadion Oberwerth
  'GER:159': 'olympic_track',    // Eimsbütteler TV — Stadion Hoheluft / ETV Sportzentrum
  'GER:123': 'olympic_track',    // 1. FC Lok Stendal — Stadion am Hölzchen
  'GER:185': 'olympic_track',    // TSV Schwaben Augsburg — Ernst-Lehner-Stadion
  'GER:182': 'olympic_track',    // 1. CfR Pforzheim — Holzhof-Stadion
  'GER:150': 'open_terrace',     // TuS Bersenbrück — Hasestadion
  'GER:172': 'open_terrace',     // SV Gonsenheim — Wildpark-Sportanlage
  'GER:139': 'olympic_track',    // VFC Plauen — Vogtlandstadion
  'GER:122': 'olympic_track',    // Brandenburger SC Süd 05 — Werner-Seelenbinder-Sportplatz
  'GER:132': 'olympic_track',    // Bonner SC — Sportpark Nord

  // === GER Tier 9 (Verbandsliga / Landesliga — 18 clubs) ===
  'GER:145': 'olympic_track',    // Bischofswerdaer FV 08 — Volksbank Sportpark
  'GER:175': 'olympic_track',    // KSV Baunatal — Parkstadion Baunatal
  'GER:143': 'open_terrace',     // VfB Auerbach — VfB-Stadion
  'GER:187': 'open_terrace',     // FC Pipinsried — NAT-Arena
  'GER:148': 'open_terrace',     // TSB Flensburg — Eckener Platz
  'GER:153': 'open_terrace',     // Lupo Martini Wolfsburg — Lupo Stadio
  'GER:166': 'open_terrace',     // ASC 09 Dortmund — Waldstadion Aplerbeck
  'GER:129': 'olympic_track',    // VfR Mannheim — Rhein-Neckar-Stadion
  'GER:138': 'olympic_track',    // VfB Germania Halberstadt — Friedensstadion
  'GER:147': 'open_terrace',     // FC Kilia Kiel — Kilia-Platz
  'GER:133': 'english_box',      // VfR Wormatia Worms — EWR-Arena
  'GER:142': 'olympic_track',    // FSV Optik Rathenow — Stadion Vogelgesang
  'GER:149': 'open_terrace',     // Heeslinger SC — Waldstadion Heeslingen
  'GER:158': 'open_terrace',     // Niendorfer TSV — Sachsenweg
  'GER:136': 'english_box',      // Borussia Neunkirchen — Ellenfeldstadion
  'GER:154': 'open_terrace',     // SV Arminia Hannover — Rudolf-Kalweit-Stadion
  'GER:144': 'olympic_track',    // FSV Budissa Bautzen — Stadion Müllerwiese
  'GER:131': 'open_terrace',     // FC Nöttingen — Kleiner Arena

  // === GER Tier 10 (Landesliga / Bezirksliga — 18 clubs) ===
  'GER:141': 'olympic_track',    // Berliner AK 07 — Poststadion
  'GER:135': 'olympic_track',    // Schwarz-Weiß Essen — Uhlenkrugstadion
  'GER:146': 'open_terrace',     // VfL Halle 96 — HWG-Stadion am Zoo
  'GER:130': 'english_box',      // KFC Uerdingen 05 — Grotenburg-Stadion
  'GER:1087': 'olympic_track',   // Sportfreunde Siegen — Leimbachstadion
  'GER:1093': 'olympic_track',   // FSV Wacker 90 Nordhausen — Albert-Kuntz-Sportpark
  'GER:162': 'open_terrace',     // SpVg Schonnebeck — Schetters Busch
  'GER:163': 'open_terrace',     // VfB 03 Hilden — Hoffeldstraße
  'GER:164': 'open_terrace',     // Sportfreunde Baumberg — MEGA-Stadion
  'GER:134': 'olympic_track',    // SG Wattenscheid 09 — Lohrheidestadion
  'GER:1092': 'olympic_track',   // Offenburger FV — Karl-Heitz-Stadion
  'GER:155': 'olympic_track',    // OSC Bremerhaven — Nordsee-Stadion
  'GER:161': 'olympic_track',    // Ratingen 04/19 — Stadion Ratingen
  'GER:165': 'open_terrace',     // SV Schermbeck — Volksbank Arena
  'GER:157': 'open_terrace',     // TSV Buchholz 08 — Otto-Koch-Kampfbahn
  'GER:156': 'open_terrace',     // SG Aumund-Vegesack — Stadion Vegesack
  'GER:167': 'open_terrace',     // SG Finnentrop/Bamenohl — H&R Arena
  'GER:1089': 'olympic_track',   // Tennis Borussia Berlin — Mommsenstadion

  // === GER Tier 11 (Kreisliga / Grassroots — 18 clubs) ===
  'GER:126': 'olympic_track',    // CFC Hertha 06 — Sportplatz Brahestraße / Sömmering
  'GER:127': 'olympic_track',    // SSV Reutlingen 05 — Stadion an der Kreuzeiche
  'GER:186': 'open_terrace',     // TSV 1874 Kottern — ABT-Arena
  'GER:184': 'olympic_track',    // TSV Landsberg — 3C-Sportpark
  'GER:189': 'open_terrace',     // ATSV Erlangen — Sportanlage ATSV
  'GER:171': 'open_terrace',     // TuS Mechtersheim — Stadion an der Kirschenallee
  'GER:170': 'open_terrace',     // FV Engers 07 — Stadion am Wasserturm
  'GER:177': 'open_terrace',     // SC Waldgirmes — Stadion in den Lahnauen
  'GER:183': 'olympic_track',    // BSG Stahl Brandenburg — Stadion am Quenz
  'GER:173': 'open_terrace',     // FSV Jägersburg — Alois-Omlor-Sportpark
  'GER:178': 'open_terrace',     // FC Eddersheim — Sportplatz an der Staustufe
  'GER:179': 'open_terrace',     // FSV Fernwald — Sportplatz Oppenröder Straße
  'GER:1086': 'olympic_track',   // FC Einheit Wernigerode — Mannsbergstadion
  'GER:1090': 'open_terrace',    // TSV Vestenbergsgreuth — Sportplatz Vestenbergsgreuth
  'GER:1085': 'olympic_track',   // SV Dessau 05 — Paul-Greifzu-Stadion
  'GER:1091': 'olympic_track',   // 1. Suhler SV 06 — Stadion der Freundschaft
  'GER:1095': 'open_terrace',    // Arminia Magdeburg — Sportplatz Bodenweg
  'GER:1096': 'english_box',     // FC Memmingen — Memminger Arena

  // === ESP Tier 4 (Segunda Federación — 18 clubs) ===
  'ESP:556': 'english_box',      // Real Balompédica Linense — Estadio Ciudad de La Línea
  'ESP:555': 'english_box',      // Real Unión Club — Stadium Gal
  'ESP:557': 'english_box',      // CD Badajoz — Estadio Nuevo Vivero
  'ESP:559': 'english_box',      // UD Logroñés — Estadio Las Gaunas
  'ESP:558': 'english_box',      // CD Numancia — Nuevo Estadio Los Pajaritos
  'ESP:561': 'english_box',      // Barakaldo CF — Estadio de Lasesarre
  'ESP:562': 'olympic_track',    // San Fernando CD — Estadio Iberoamericano 2010
  'ESP:560': 'english_box',      // Pontevedra CF — Estadio Municipal de Pasarón
  'ESP:563': 'open_terrace',     // Atlético Sanluqueño CF — Estadio El Palmar
  'ESP:564': 'open_terrace',     // CD Arenteiro — Estadio de Espiñedo
  'ESP:567': 'english_box',      // Unionistas de Salamanca CF — Estadio Reina Sofía
  'ESP:566': 'open_terrace',     // CF Intercity — Estadio Antonio Solana
  'ESP:565': 'open_terrace',     // SD Tarazona — Estadio Municipal de Tarazona
  'ESP:570': 'english_box',      // Racing Club de Ferrol — Estadio de A Malata
  'ESP:568': 'english_box',      // Zamora CF — Estadio Ruta de la Plata
  'ESP:569': 'english_box',      // CP Cacereño — Estadio Príncipe Felipe
  'ESP:571': 'open_terrace',     // CF Rayo Majadahonda — Cerro del Espino
  'ESP:572': 'open_terrace',     // CD Teruel — Estadio Pinilla

  // === ESP Tier 5 (Segunda/Tercera Federación — 18 clubs) ===
  'ESP:573': 'english_box',      // CE Europa — Nou Sardenya
  'ESP:574': 'english_box',      // UE Sant Andreu — Narcís Sala
  'ESP:575': 'open_terrace',     // Marbella FC — Banús Football Center
  'ESP:576': 'english_box',      // SD Logroñés — Estadio Las Gaunas
  'ESP:577': 'english_box',      // Real Avilés Industrial — Román Suárez Puerta
  'ESP:580': 'english_box',      // CD Tudelano — Estadio Ciudad de Tudela
  'ESP:578': 'open_terrace',     // CD Guadalajara — Estadio Pedro Escartín
  'ESP:579': 'open_terrace',     // Yeclano Deportivo — La Constitución
  'ESP:581': 'open_terrace',     // CF Talavera de la Reina — El Prado
  'ESP:582': 'english_box',      // CF Badalona — Estadi Municipal de Badalona
  'ESP:583': 'open_terrace',     // Coruxo FC — Campo do Vao
  'ESP:586': 'english_box',      // RS Gimnástica de Torrelavega — El Malecón
  'ESP:584': 'open_terrace',     // Orihuela CF — Los Arcos
  'ESP:585': 'open_terrace',     // Juventud de Torremolinos CF — El Pozuelo
  'ESP:589': 'open_terrace',     // CD Estepona FS — Francisco Muñoz Pérez
  'ESP:587': 'open_terrace',     // UE Olot — Estadi Municipal d'Olot
  'ESP:590': 'open_terrace',     // UD San Sebastián de los Reyes — Matapiñonera
  'ESP:588': 'open_terrace',     // SD Ejea — Municipal de Luchán

  // === ESP Tier 6 (Tercera Federación — 18 clubs) ===
  'ESP:592': 'english_box',      // CD Extremadura — Estadio Francisco de la Hera
  'ESP:603': 'open_terrace',     // CD Toledo — Salto del Caballo
  'ESP:598': 'open_terrace',     // Sestao River Club — Las Llanas
  'ESP:604': 'open_terrace',     // CD San Roque de Lepe — Ciudad de Lepe
  'ESP:591': 'open_terrace',     // CD Coria — La Isla
  'ESP:593': 'open_terrace',     // Águilas FC — El Rubial
  'ESP:599': 'open_terrace',     // Club Portugalete — La Florida
  'ESP:600': 'open_terrace',     // Arosa SC — A Lomba
  'ESP:606': 'open_terrace',     // Gimnástica Segoviana CF — La Albuera
  'ESP:607': 'open_terrace',     // Mar Menor FC — El Pitín
  'ESP:608': 'open_terrace',     // UD Alzira — Luis Suñer Picó
  'ESP:602': 'english_box',      // Terrassa FC — Estadi Olímpic de Terrassa
  'ESP:594': 'open_terrace',     // Utebo FC — Santa Ana
  'ESP:595': 'open_terrace',     // Gernika Club — Urbieta
  'ESP:597': 'open_terrace',     // CD Náxara — La Salera
  'ESP:605': 'open_terrace',     // CD Guijuelo — Municipal Luis Ramos
  'ESP:596': 'open_terrace',     // Deportivo Aragón — Ciudad Deportiva
  'ESP:601': 'open_terrace',     // UD Llanera — Pepe Quimarán

  // === ITA Tier 4 (Serie C/D — 18 clubs) ===
  'ITA:955': 'english_box',      // SEF Torres 1903 — Stadio Vanni Sanna
  'ITA:959': 'english_box',      // Calcio Lecco 1912 — Stadio Rigamonti-Ceppi
  'ITA:957': 'english_box',      // Novara FC — Stadio Silvio Piola
  'ITA:956': 'english_box',      // FC Pro Vercelli 1892 — Stadio Silvio Piola
  'ITA:960': 'english_box',      // AS Gubbio 1910 — Stadio Pietro Barbetti
  'ITA:958': 'open_terrace',     // UC AlbinoLeffe — AlbinoLeffe Stadium
  'ITA:961': 'english_box',      // US Livorno 1915 — Stadio Armando Picchi
  'ITA:962': 'english_box',      // Piacenza Calcio 1919 — Stadio Leonardo Garilli
  'ITA:963': 'english_box',      // Siena FC — Stadio Artemio Franchi
  'ITA:964': 'olympic_track',    // FC Clivense — Stadio Marcantonio Bentegodi
  'ITA:965': 'english_box',      // Virtus Entella — Stadio Comunale di Chiavari
  'ITA:967': 'continental_bowl', // Campobasso FC — Stadio Avicor (Nuovo Romagnoli)
  'ITA:966': 'english_box',      // Ravenna FC 1913 — Stadio Bruno Benelli
  'ITA:973': 'english_box',      // AC Carpi — Stadio Sandro Cabassi
  'ITA:968': 'english_box',      // US Alessandria Calcio 1912 — Stadio Giuseppe Moccagatta
  'ITA:969': 'english_box',      // Lucchese 1905 — Stadio Porta Elisa
  'ITA:970': 'continental_bowl', // Taranto FC 1927 — Stadio Erasmo Iacovone
  'ITA:971': 'olympic_track',    // Casertana FC — Stadio Alberto Pinto

  // === ITA Tier 5 (Serie D — 18 clubs) ===
  'ITA:976': 'english_box',      // Latina Calcio 1932 — Stadio Domenico Francioni
  'ITA:977': 'english_box',      // SS Monopoli 1966 — Stadio Vito Simone Veneziani
  'ITA:974': 'olympic_track',    // Aurora Pro Patria 1919 — Stadio Carlo Speroni
  'ITA:972': 'open_terrace',     // AS Giana Erminio — Stadio Città di Gorgonzola
  'ITA:978': 'olympic_track',    // Alcione Milano 1952 — Arena Civica Gianni Brera
  'ITA:975': 'open_terrace',     // FC Arzignano Valchiampo — Stadio Tommaso Dal Molin
  'ITA:979': 'open_terrace',     // Dolomiti Bellunesi — Stadio Zugni Tauro
  'ITA:980': 'open_terrace',     // AC Ospitaletto — Stadio Gino Corioni
  'ITA:981': 'english_box',      // LFA Reggio Calabria — Stadio Oreste Granillo
  'ITA:982': 'english_box',      // US Pistoiese 1921 — Stadio Marcello Melani
  'ITA:983': 'olympic_track',    // Nocerina 1910 — Stadio San Francesco d'Assisi
  'ITA:984': 'english_box',      // AC Prato — Stadio Lungobisenzio
  'ITA:985': 'olympic_track',    // US Grosseto 1912 — Stadio Carlo Zecchini
  'ITA:986': 'olympic_track',    // Città di Varese — Stadio Franco Ossola
  'ITA:993': 'english_box',      // FC Trapani 1905 — Stadio Provinciale
  'ITA:987': 'open_terrace',     // Sanremese Calcio — Stadio Comunale di Sanremo
  'ITA:988': 'olympic_track',    // Chieti FC 1922 — Stadio Guido Angelini
  'ITA:989': 'olympic_track',    // SS Barletta 1922 — Stadio Cosimo Puttilli

  // === ITA Tier 6 (Eccellenza — 18 clubs) ===
  'ITA:996': 'continental_bowl', // ACR Messina — Stadio San Filippo-Franco Scoglio
  'ITA:991': 'english_box',      // Fidelis Andria 2018 — Stadio degli Ulivi
  'ITA:990': 'english_box',      // L'Aquila 1927 — Stadio Gran Sasso d'Italia
  'ITA:992': 'english_box',      // Siracusa Calcio 1924 — Stadio Nicola De Simone
  'ITA:994': 'olympic_track',    // SSD Città di Gela — Stadio Vincenzo Presti
  'ITA:995': 'olympic_track',    // SSD Ischia Calcio — Stadio Enzo Mazzella
  'ITA:999': 'open_terrace',     // Trastevere Calcio — Trastevere Stadium
  'ITA:1101': 'open_terrace',    // 1913 Seregno Calcio — Stadio Ferruccio
  'ITA:1000': 'olympic_track',   // FC Lamezia Terme — Stadio Guido D'Ippolito
  'ITA:997': 'olympic_track',    // Foligno Calcio — Stadio Enzo Blasone
  'ITA:1102': 'open_terrace',    // Casale FBC — Stadio Natale Palli
  'ITA:998': 'open_terrace',     // Ghiviborgo VDS — Stadio Carraia
  'ITA:1103': 'open_terrace',    // AC Fanfulla 1874 — Stadio Dossenina
  'ITA:1105': 'olympic_track',   // Asti Calcio FC — Stadio Censin Bosia
  'ITA:1104': 'open_terrace',    // AC Crema 1908 — Stadio Giuseppe Voltini
  'ITA:1106': 'open_terrace',    // ASD Chieri — Stadio Piero De Paoli
  'ITA:1107': 'open_terrace',    // AC Gozzano — Stadio Alfredo d'Albertas
  'ITA:1108': 'open_terrace',    // AC Bra — Stadio Attilio Bravi

  // === FRA Tier 4 (National 2 — 18 clubs) ===
  'FRA:455': 'english_box',      // AS Cannes — Stade Pierre-de-Coubertin
  'FRA:457': 'olympic_track',    // Le Puy Foot 43 Auvergne — Stade Charles-Massot
  'FRA:456': 'open_terrace',     // FC Fleury 91 — Stade Walter-Felder
  'FRA:459': 'open_terrace',     // US Avranches — Stade René-Fenouillère
  'FRA:460': 'olympic_track',    // US Créteil-Lusitanos — Stade Dominique-Duvauchelle
  'FRA:461': 'olympic_track',    // SAS Épinal — Stade de la Colombière
  'FRA:463': 'olympic_track',    // Racing Club de France Football — Stade Yves-du-Manoir
  'FRA:462': 'open_terrace',     // FC Chambly Oise — Stade Walter-Luzi
  'FRA:458': 'open_terrace',     // US Saint-Malo — Stade de Marville
  'FRA:468': 'english_box',      // Sporting Club Toulon — Stade de Bon Rencontre
  'FRA:467': 'olympic_track',    // Bourges Foot 18 — Stade Jacques-Rimbault
  'FRA:464': 'open_terrace',     // Vendée Les Herbiers Football — Stade Massabielle
  'FRA:465': 'open_terrace',     // Étoile Fréjus Saint-Raphaël — Stade Louis-Hon
  'FRA:466': 'open_terrace',     // GOAL FC — Stade Ludovic-Giuly
  'FRA:470': 'open_terrace',     // US Thionville Lusitanos — Stade de Guentrange
  'FRA:471': 'olympic_track',    // La Roche VF — Stade Henri-Desgrange
  'FRA:472': 'olympic_track',    // Stade Briochin — Stade Fred-Aubert
  'FRA:469': 'open_terrace',     // Hyères FC — Stade Perruc

  // === FRA Tier 5 (National 3 — 18 clubs) ===
  'FRA:473': 'open_terrace',     // IC Croix Football — Stade Henri-Seigneur
  'FRA:476': 'english_box',      // SR Colmar — Colmar Stadium
  'FRA:474': 'open_terrace',     // FC Dieppe — Stade Jean-Dasnias
  'FRA:475': 'olympic_track',    // FCSR Haguenau — Parc des Sports de Haguenau
  'FRA:480': 'open_terrace',     // Saint-Pryvé Saint-Hilaire FC — Stade du Grand Clos
  'FRA:478': 'open_terrace',     // US Chantilly — Stade des Bourgognes
  'FRA:479': 'open_terrace',     // FC Borgo — Complexe Sportif Paul-Natali
  'FRA:477': 'open_terrace',     // ASC Biesheim — Stade Municipal de Biesheim
  'FRA:489': 'olympic_track',    // Lyon La Duchère — Stade de Balmont
  'FRA:483': 'open_terrace',     // US Lusitanos Saint-Maur — Stade Adolphe-Chéron
  'FRA:482': 'open_terrace',     // AS Furiani-Agliani — Stade Erbajolo
  'FRA:481': 'open_terrace',     // Entente Feignies Aulnoye FC — Complexe Didier-Eloy
  'FRA:488': 'open_terrace',     // Aviron Bayonnais FC — Stade Didier-Deschamps
  'FRA:486': 'open_terrace',     // Le Poiré-sur-Vie VF — Stade de l'Idonnière
  'FRA:484': 'open_terrace',     // FC Montlouis — Stade Eugène-Cholet
  'FRA:485': 'open_terrace',     // US du Valois — Stade Municipal
  'FRA:487': 'open_terrace',     // GSI Pontivy — Stade du Faubourg de Verdun
  'FRA:490': 'open_terrace',     // GFA Rumilly-Vallières — Stade des Grangettes

  // === POR Tier 4 (Campeonato de Portugal — 18 clubs) ===
  'POR:255': 'english_box',      // Vitória F.C. (Setúbal) — Estádio do Bonfim
  'POR:256': 'open_terrace',     // F.C. Barreirense — Campo da Verderena
  'POR:1094': 'open_terrace',    // Amora F.C. — Estádio da Medideira
  'POR:257': 'open_terrace',     // S.U. Sintrense — Estádio do Sport União Sintrense
  'POR:258': 'open_terrace',     // Grupo Desportivo Fabril — Estádio Alfredo da Silva
  'POR:259': 'open_terrace',     // Gondomar S.C. — Estádio de São Miguel
  'POR:260': 'open_terrace',     // S.C. Espinho — Estádio Comendador Manuel Violas
  'POR:261': 'english_box',      // S.C. Olhanense 1912 — Estádio José Arcanjo
  'POR:262': 'open_terrace',     // Almada A.C. — Campo de Jogos do Pragal
  'POR:263': 'open_terrace',     // Sertanense F.C. — Campo de Jogos Dr. Marques dos Santos
  'POR:264': 'open_terrace',     // C.O. Montijo — Campo da Liberdade
  'POR:265': 'open_terrace',     // G.U. Montemor — Parque Desportivo
  'POR:266': 'open_terrace',     // U.F.C.I. Tomar — Estádio Municipal de Tomar
  'POR:267': 'open_terrace',     // Forjães S.C. — Estádio Horácio Queirós
  'POR:268': 'open_terrace',     // C.D. Estarreja — Estádio Dr. Tavares da Silva
  'POR:272': 'open_terrace',     // Pevidém S.C. — Parque de Jogos Albano Martins Coelho Lima
  'POR:269': 'open_terrace',     // C.D. Montalegre — Estádio Dr. Diogo Alves Vaz Pereira
  'POR:271': 'open_terrace',     // Seixal 1925 — Estádio do Bravo

  // === POR Tier 5 (Distritais / Historic Clubs — 18 clubs) ===
  'POR:270': 'open_terrace',     // Gondomar S.C. B
  'POR:289': 'continental_bowl', // S.C. Beira-Mar — Estádio Municipal de Aveiro (Euro 2004)
  'POR:288': 'open_terrace',     // C.D. Olivais e Moscavide — Estádio Alfredo Marques Augusto
  'POR:293': 'english_box',      // Lusitano de Évora — Campo Estrela
  'POR:290': 'open_terrace',     // S.C. Salgueiros — Complexo Desportivo Campanhã
  'POR:273': 'open_terrace',     // Real S.C. Massamá
  'POR:291': 'english_box',      // Naval 1893 — Estádio Municipal José Bento Pessoa
  'POR:292': 'english_box',      // F.C. Tirsense — Estádio Abel Alves de Figueiredo
  'POR:295': 'open_terrace',     // C.F. União (Madeira) — Centro Desportivo da Madeira
  'POR:275': 'open_terrace',     // G.S. Loures — Campo José da Silva Faria
  'POR:274': 'open_terrace',     // G.C. Corroios
  'POR:296': 'olympic_track',    // O Elvas C.A.D. — Estádio Municipal de Atletismo de Elvas
  'POR:294': 'english_box',      // S.C. Campomaiorense — Estádio Capitão César Correia
  'POR:276': 'open_terrace',     // F.C. Maia Lidador — Estádio Prof. Dr. José Vieira de Carvalho
  'POR:277': 'open_terrace',     // Ermesinde S.C. 1936
  'POR:298': 'open_terrace',     // Juventude S.C. Évora — Estádio Sanches de Miranda
  'POR:299': 'open_terrace',     // Rebordosa A.C. — Complexo Desportivo de Azevido
  'POR:286': 'open_terrace',     // Clube Oriental de Lisboa — Campo Eng. Carlos Salema

  // === POR Tier 6 (Distritais — 18 clubs) ===
  'POR:278': 'open_terrace',     // C.D. Arronches e Benfica
  'POR:279': 'open_terrace',     // Sport Abrantes e Benfica
  'POR:280': 'open_terrace',     // C.F. Os Nisas
  'POR:281': 'open_terrace',     // Santa Marta de Penaguião
  'POR:297': 'open_terrace',     // A.C. Caminhense
  'POR:300': 'open_terrace',     // G.D. Bragança — Estádio Municipal de Bragança
  'POR:301': 'open_terrace',     // S.C. Mirandela — Estádio São Sebastião
  'POR:282': 'open_terrace',     // ACD São Teotónio
  'POR:283': 'open_terrace',     // S.C. Nogueirense
  'POR:302': 'open_terrace',     // Mortágua F.C.
  'POR:284': 'open_terrace',     // C.R.C. Carrazeda de Ansiães
  'POR:285': 'open_terrace',     // S.C. Figueiró dos Vinhos
  'POR:303': 'open_terrace',     // C.D. Rabo de Peixe / Ribeira Grande
  'POR:304': 'open_terrace',     // S.C. Praiense — Estádio Municipal da Praia da Vitória
  'POR:287': 'open_terrace',     // G.D. Fernão Ferro
  'POR:305': 'open_terrace',     // C.D. Rabo de Peixe
  'POR:306': 'open_terrace',     // S.C. Olhanense 1912 B
  'POR:307': 'open_terrace',     // Lusitano Évora B

  // === USA Tier 3 (USL Championship — 18 clubs) ===
  'USA:1036': 'olympic_track',   // Indy Eleven — Michael A. Carroll Stadium (track & field stadium)
  'USA:1040': 'english_box',     // Pittsburgh Riverhounds SC — Highmark Stadium
  'USA:1041': 'english_box',     // Rhode Island FC — Centreville Bank Stadium
  'USA:1045': 'english_box',     // El Paso Locomotive FC — Southwest University Park
  'USA:1044': 'english_box',     // Colorado Springs Switchbacks FC — Weidner Field
  'USA:1032': 'english_box',     // Brooklyn FC — Maimonides Park
  'USA:1039': 'continental_bowl',// Miami FC — Pitbull Stadium (FIU)
  'USA:1046': 'english_box',     // Las Vegas Lights FC — Cashman Field
  'USA:1048': 'english_box',     // Monterey Bay FC — Cardinale Stadium
  'USA:1035': 'english_box',     // Hartford Athletic — Trinity Health Stadium
  'USA:1042': 'english_box',     // Jacksonville Armada FC — Hodges Stadium / Soccer Park
  'USA:1058': 'english_box',     // New York Cosmos — Mitchel Athletic Complex / Soccer Park
  'USA:1047': 'english_box',     // Lexington SC — Lexington SC Stadium
  'USA:1037': 'english_box',     // Loudoun United FC — Segra Field
  'USA:1064': 'english_box',     // Union Omaha — Werner Park
  'USA:1056': 'english_box',     // Greenville Triumph SC — Paladin Stadium
  'USA:1061': 'english_box',     // Richmond Kickers — City Stadium
  'USA:1055': 'open_terrace',    // Forward Madison FC — Breese Stevens Field

  // === USA Tier 4 (USL League One — 18 clubs) ===
  'USA:1051': 'english_box',     // Charlotte Independence — American Legion Memorial Stadium
  'USA:1059': 'english_box',     // One Knoxville SC — Covenant Health Park
  'USA:1052': 'english_box',     // Chattanooga Red Wolves SC — CHI Memorial Stadium
  'USA:1063': 'english_box',     // Spokane Velocity FC — ONE Spokane Stadium
  'USA:1049': 'english_box',     // Boise Cutthroats FC — Expo Idaho Soccer Park
  'USA:1060': 'english_box',     // Portland Timbers 2 — Providence Park / Hillsboro
  'USA:1050': 'open_terrace',    // Lancaster Inferno FC
  'USA:1057': 'english_box',     // FC Naples — Paradise Coast Sports Complex
  'USA:1062': 'open_terrace',    // Sarasota Paradise — Premier Sports Campus
  'USA:1065': 'open_terrace',    // Westchester Flames FC — City Park Stadium
  'USA:1054': 'english_box',     // Fort Wayne FC — Fort Wayne FC Park
  'USA:1053': 'open_terrace',    // Corpus Christi FC — Corpus Christi Sports Complex
  'USA:1072': 'english_box',     // Annapolis Blues FC — Navy-Marine Corps Memorial Stadium
  'USA:1069': 'open_terrace',    // Des Moines Menace — Valley Stadium
  'USA:1070': 'open_terrace',    // Ballard FC — Interbay Stadium
  'USA:1076': 'open_terrace',    // FC London Ontario — Tricar Field
  'USA:1080': 'open_terrace',    // Peoria City — Shea Stadium
  'USA:1082': 'open_terrace',    // FC Tucson — Kino North Stadium

  // === USA Tier 5 (USL League Two / Semi-Pro — 18 clubs) ===
  'USA:1074': 'open_terrace',    // Lionsbridge FC — TowneBank Stadium
  'USA:1071': 'open_terrace',    // Flint City Bucks — Atwood Stadium
  'USA:1067': 'open_terrace',    // Vermont Green FC — Virtue Field
  'USA:1077': 'open_terrace',    // Long Island Rough Riders — Mitchel Athletic Complex
  'USA:1078': 'open_terrace',    // West Chester United SC — Kildare's Field
  'USA:1079': 'open_terrace',    // Asheville City SC — Greenwood Field
  'USA:1081': 'open_terrace',    // Minneapolis City SC — Edor Nelson Field
  'USA:1083': 'open_terrace',    // Little Rock Rangers — War Memorial / Scott Field
  'USA:1084': 'open_terrace',    // Laredo Heat SC — PEG Energy Stadium
  'USA:1075': 'open_terrace',    // FC Delco — Conshohocken Proving Grounds
  'USA:1068': 'open_terrace',    // Ocean City Nor'easters — Carey Stadium
  'USA:1111': 'english_box',     // South Georgia Tormenta FC — Tormenta Stadium
  'USA:1109': 'open_terrace',    // Windsor City FC — Acumen Stadium
  'USA:1110': 'open_terrace',    // Central Valley Fuego FC — Fresno State Soccer Stadium
  'USA:1073': 'open_terrace',    // Christos FC — Under Armour Performance Center
  'USA:1112': 'english_box',     // North Carolina FC — WakeMed Soccer Park
  'USA:1113': 'open_terrace',    // Michigan Stars FC — Romeo Stadium
  'USA:1114': 'open_terrace',    // Montgomery United FC — Emory Folmar YMCA

  // === POL Tier 2 (Betclic 1. Liga — 18 clubs) ===
  'POL:1519': 'english_box',      // Arka Gdynia — Stadion Miejski w Gdyni
  'POL:1520': 'continental_bowl', // Lechia Gdańsk — Polsat Plus Arena Gdańsk (Euro 2012 amber bowl)
  'POL:1521': 'english_box',      // Motor Lublin — Arena Lublin
  'POL:1522': 'english_box',      // GKS Katowice — Arena Katowice / Bukowa
  'POL:1523': 'english_box',      // Bruk-Bet Termalica Nieciecza — Stadion Sportowy Bruk-Bet
  'POL:1524': 'english_box',      // Wisła Płock — Orlen Stadion
  'POL:1525': 'english_box',      // Górnik Łęczna — Stadion Górnika Łęczna
  'POL:1526': 'english_box',      // Odra Opole — Stadion Opolski (Itaka Arena)
  'POL:1527': 'english_box',      // Miedź Legnica — Stadion im. Orła Białego
  'POL:1528': 'english_box',      // Polonia Warszawa — Stadion Polonii przy Konwiktorskiej
  'POL:1529': 'english_box',      // GKS Tychy — Stadion Miejski w Tychach
  'POL:1530': 'open_terrace',     // Znicz Pruszków — Stadion MZOS Znicz
  'POL:1531': 'open_terrace',     // Chrobry Głogów — Stadion GOS w Głogowie
  'POL:1532': 'english_box',      // Podbeskidzie Bielsko-Biała — Stadion Miejski w Bielsku-Białej
  'POL:1533': 'olympic_track',    // Stal Rzeszów — Stadion Miejski "Stal" w Rzeszowie
  'POL:1534': 'olympic_track',    // Resovia Rzeszów — Stadion Miejski "Stal" / Resovia
  'POL:1535': 'open_terrace',     // Kotwica Kołobrzeg — Stadion im. Sebastiana Karpiniuka
  'POL:1536': 'open_terrace',     // Pogoń Siedlce — Stadion ROSRRiT

  // === POL Tier 3 (Betclic 2. Liga — 18 clubs) ===
  'POL:1537': 'open_terrace',     // Wieczysta Kraków — Stadion przy ul. Chałupnika
  'POL:1538': 'olympic_track',    // Hutnik Kraków — Stadion Suche Stawy (small oval)
  'POL:1539': 'open_terrace',     // Polonia Bytom — Stadion przy ul. Piłkarskiej
  'POL:1540': 'open_terrace',     // Chojniczanka Chojnice — Stadion Miejski Chojniczanka 1930
  'POL:1541': 'olympic_track',    // KKS 1925 Kalisz — Stadion Miejski w Kaliszu
  'POL:1542': 'olympic_track',    // Olimpia Grudziądz — Stadion Centralny im. Bronisława Malinowskiego
  'POL:1543': 'olympic_track',    // Olimpia Elbląg — Stadion Miejski w Elblągu
  'POL:1544': 'english_box',      // Zagłębie Sosnowiec — ArcelorMittal Park
  'POL:1545': 'english_box',      // Sandecja Nowy Sącz — Stadion im. Ojca Władysława Augustynka
  'POL:1546': 'olympic_track',    // Stomil Olsztyn — Stadion OSiR w Olsztynie
  'POL:1547': 'olympic_track',    // GKS Jastrzębie — Stadion Miejski w Jastrzębiu-Zdroju
  'POL:1548': 'open_terrace',     // Pogoń Grodzisk Mazowiecki — Stadion Miejski
  'POL:1549': 'open_terrace',     // Świt Szczecin — Obiekt Sportowy Skolwin
  'POL:1550': 'open_terrace',     // Rekord Bielsko-Biała — Centrum Sportu Rekord
  'POL:1551': 'olympic_track',    // Wisła Puławy — Stadion MOSiR w Puławach
  'POL:1552': 'open_terrace',     // Skra Częstochowa — Loretańska
  'POL:1553': 'open_terrace',     // Radunia Stężyca — Arena Radunia
  'POL:1554': 'open_terrace',     // Puszcza Niepołomice — Stadion Miejski w Niepołomicach

  // === POL Tier 4 (3. Liga — 18 clubs) ===
  'POL:1555': 'olympic_track',    // Zawisza Bydgoszcz — Stadion im. Zdzisława Krzyszkowiaka
  'POL:1556': 'olympic_track',    // Elana Toruń — Stadion Miejski im. Grzegorza Duneckiego
  'POL:1557': 'english_box',      // Bałtyk Gdynia — Narodowy Stadion Rugby / Gdyński
  'POL:1558': 'english_box',      // Siarka Tarnobrzeg — Stadion Miejski w Tarnobrzegu
  'POL:1559': 'english_box',      // KSZO Ostrowiec Świętokrzyski — Miejski Stadion Sportowy KSZO
  'POL:1560': 'open_terrace',     // Avia Świdnik — Stadion Miejski w Świdniku
  'POL:1561': 'olympic_track',    // Chełmianka Chełm — Stadion Miejski w Chełmie
  'POL:1562': 'olympic_track',    // Unia Tarnów — Stadion Miejski "Jaskółcze Gniazdo"
  'POL:1563': 'open_terrace',     // Świt Nowy Dwór Mazowiecki — Stadion Miejski
  'POL:1564': 'olympic_track',    // Broń Radom — Stadion MOSiR w Radomiu
  'POL:1565': 'olympic_track',    // Lechia Zielona Góra — Stadion MOSiR w Zielonej Górze
  'POL:1566': 'olympic_track',    // Karkonosze Jelenia Góra — Stadion Miejski
  'POL:1567': 'open_terrace',     // MKS Kluczbork — Stadion Miejski w Kluczborku
  'POL:1568': 'olympic_track',    // Stal Brzeg — Stadion Miejski w Brzegu
  'POL:1569': 'olympic_track',    // Stilon Gorzów Wielkopolski — Stadion OSiR przy Olimpijskiej
  'POL:1570': 'olympic_track',    // Błękitni Stargard — Stadion Miejski w Stargardzie
  'POL:1571': 'open_terrace',     // Flota Świnoujście — Stadion Miejski w Świnoujściu
  'POL:1572': 'olympic_track',    // Warta Sieradz — Stadion MOSiR w Sieradzu

  // === POL Tier 5 (4. Liga — 18 clubs) ===
  'POL:1573': 'olympic_track',    // Gwardia Koszalin — Stadion im. Stanisława Figasa
  'POL:1574': 'olympic_track',    // Gryf Słupsk — Stadion 650-lecia
  'POL:1575': 'open_terrace',     // Warmia Olsztyn — Stadion przy al. Sybiraków
  'POL:1576': 'open_terrace',     // Wigry Suwałki — Stadion Miejski w Suwałkach
  'POL:1577': 'open_terrace',     // Mazovia Mińsk Mazowiecki — Stadion MOSiR
  'POL:1578': 'olympic_track',    // Narew Ostrołęka — Stadion Miejski w Ostrołęce
  'POL:1579': 'olympic_track',    // Hetman Zamość — Stadion OSiR w Zamościu
  'POL:1580': 'open_terrace',     // Podhale Nowy Targ — Stadion Miejski im. Józefa Piłsudskiego
  'POL:1581': 'olympic_track',    // Beskid Andrychów — Stadion Miejski w Andrychowie
  'POL:1582': 'open_terrace',     // Szombierki Bytom — Stadion Szombierek
  'POL:1583': 'olympic_track',    // ROW 1964 Rybnik — Stadion Miejski w Rybniku
  'POL:1584': 'olympic_track',    // Górnik Wałbrzych — Stadion Tysiąclecia
  'POL:1585': 'olympic_track',    // Moto-Jelcz Oława — Stadion OCKF
  'POL:1586': 'olympic_track',    // Polonia Świdnica — Stadion OSiR w Świdnicy
  'POL:1587': 'open_terrace',     // Carina Gubin — Stadion Miejski w Gubinie
  'POL:1588': 'open_terrace',     // Chemik Police — Stadion OSiR przy Siedleckiej
  'POL:1589': 'olympic_track',    // Cuiavia Inowrocław — Stadion Miejski im. Inowrocławskich Olimpijczyków
  'POL:1590': 'open_terrace',     // Kotwica Kórnik — Stadion OSiR

  // === DEN Tier 2 (NordicBet Liga & 2. Division — 18 clubs) ===
  'DEN:2519': 'open_terrace',     // Hillerød Fodbold — Hillerød Stadion
  'DEN:2520': 'olympic_track',    // B.93 Copenhagen — Østerbro Stadion
  'DEN:2521': 'open_terrace',     // HB Køge — Capelli Sport Stadion
  'DEN:2522': 'english_box',      // Vendsyssel FF — Nord Energi Arena (Hjørring)
  'DEN:2523': 'english_box',      // Hobro IK — DS Arena
  'DEN:2524': 'open_terrace',     // FC Helsingør — Helsingør Stadion
  'DEN:2525': 'olympic_track',    // Næstved Boldklub — Tintshop Park (Næstved Stadion)
  'DEN:2526': 'english_box',      // Fremad Amager — Sundby Idrætspark
  'DEN:2527': 'olympic_track',    // Skive IK — Hancock Arena
  'DEN:2528': 'open_terrace',     // Aarhus Fremad — Riisvangen Stadion
  'DEN:2529': 'open_terrace',     // Brabrand IF — Brabrand Stadion
  'DEN:2530': 'open_terrace',     // Middelfart Boldklub — Middelfart Stadion
  'DEN:2531': 'olympic_track',    // Nykøbing FC — Lollands Bank Park
  'DEN:2532': 'olympic_track',    // BK Frem — Valby Idrætspark
  'DEN:2533': 'olympic_track',    // Thisted FC — Sparekassen Thy Arena
  'DEN:2534': 'olympic_track',    // Holstebro BK — Holstebro Idrætspark
  'DEN:2535': 'olympic_track',    // Akademisk Boldklub (AB) — Gladsaxe Stadion
  'DEN:2536': 'open_terrace',     // FA 2000 — Frederiksberg Idrætspark

  // === NOR Tier 2 (OBOS-ligaen — 18 clubs) ===
  'NOR:2619': 'english_box',      // Sogndal Fotball — Fosshaugane Campus
  'NOR:2620': 'english_box',      // Kongsvinger IL — Gjemselund Stadion
  'NOR:2621': 'english_box',      // IK Start — Sparebanken Sør Arena
  'NOR:2622': 'open_terrace',     // Ranheim Fotball — EXTRA Arena
  'NOR:2623': 'english_box',      // Mjøndalen IF — Consto Arena
  'NOR:2624': 'open_terrace',     // Raufoss IL — NAMMO Stadion
  'NOR:2625': 'english_box',      // Bryne FK — Bryne Stadion
  'NOR:2626': 'olympic_track',    // Moss FK — Melløs Stadion
  'NOR:2627': 'english_box',      // Sandnes Ulf — Øster Hus Arena
  'NOR:2628': 'open_terrace',     // Åsane Fotball — Åsane Arena
  'NOR:2629': 'olympic_track',    // Lyn 1896 FK — Bislett Stadion (iconic Oslo track stadium)
  'NOR:2630': 'open_terrace',     // Egersunds IK — B&G Parken
  'NOR:2631': 'open_terrace',     // Levanger FK — TOBB Arena Levanger
  'NOR:2632': 'open_terrace',     // IL Hødd — Høddvoll Stadion
  'NOR:2633': 'open_terrace',     // Skeid Fotball — Nordre Åsen
  'NOR:2634': 'open_terrace',     // Notodden FK — Optime Arena
  'NOR:2635': 'olympic_track',    // Vard Haugesund — Haugesund Sparebank Arena / Sakkestad
  'NOR:2636': 'open_terrace',     // Tromsdalen UIL — TUIL Arena

  // === SWE Tier 2 (Superettan — 18 clubs) ===
  'SWE:2719': 'english_box',      // Östers IF — Visma Arena
  'SWE:2720': 'english_box',      // Landskrona BoIS — Landskrona IP
  'SWE:2721': 'open_terrace',     // Utsiktens BK — Bravida Arena / Ruddalen
  'SWE:2722': 'open_terrace',     // Sandvikens IF — Jernvallen
  'SWE:2723': 'english_box',      // IK Brage — Borlänge Energi Arena (Domnarvsvallen)
  'SWE:2724': 'english_box',      // Trelleborgs FF — Vångavallen
  'SWE:2725': 'english_box',      // Gefle IF — Gavlevallen
  'SWE:2726': 'english_box',      // Örgryte IS — Gamla Ullevi
  'SWE:2727': 'english_box',      // GIF Sundsvall — NP3 Arena
  'SWE:2728': 'olympic_track',    // Skövde AIK — Södermalms IP
  'SWE:2729': 'open_terrace',     // Varbergs BoIS — Påskbergsvallen
  'SWE:2730': 'english_box',      // Jönköpings Södra IF — Stadsparksvallen
  'SWE:2731': 'english_box',      // AFC Eskilstuna — Tunavallen
  'SWE:2732': 'english_box',      // Falkenbergs FF — Falcon Alkoholfri Arena
  'SWE:2733': 'olympic_track',    // FC Trollhättan — Edsborgs IP
  'SWE:2734': 'open_terrace',     // Lunds BK — Klostergårdens IP
  'SWE:2735': 'open_terrace',     // Nordic United FC — Södertälje Fotbollsarena
  'SWE:2736': 'open_terrace',     // IF Brommapojkarna — Grimsta IP

  // === KOR Tier 2 (K League 2 & K3 — 18 clubs) ===
  'KOR:3719': 'olympic_track',    // Seoul E-Land FC — Mokdong Stadium
  'KOR:3720': 'olympic_track',    // Bucheon FC 1995 — Bucheon Stadium
  'KOR:3721': 'olympic_track',    // Chungnam Asan FC — Yi Sun-sin Stadium
  'KOR:3722': 'english_box',      // Gimpo FC — Gimpo Solteo Football Field (pure football box!)
  'KOR:3723': 'olympic_track',    // Chungbuk Cheongju FC — Cheongju Stadium
  'KOR:3724': 'olympic_track',    // Ansan Greeners FC — Ansan Wa~ Stadium
  'KOR:3725': 'olympic_track',    // Cheonan City FC — Cheonan Stadium
  'KOR:3726': 'olympic_track',    // Hwaseong FC — Hwaseong Stadium
  'KOR:3727': 'olympic_track',    // Siheung Citizen FC — Jeongwang Sports Park
  'KOR:3728': 'olympic_track',    // Gimhae FC — Gimhae Stadium
  'KOR:3729': 'olympic_track',    // Daejeon Korail FC — Daejeon Hanbat Sports Complex
  'KOR:3730': 'olympic_track',    // Gangneung Citizen FC — Gangneung Stadium
  'KOR:3731': 'olympic_track',    // Gyeongju KHNP — Gyeongju Civic Stadium
  'KOR:3732': 'olympic_track',    // Paju Citizen FC — Paju Stadium
  'KOR:3733': 'english_box',      // Changwon City FC — Changwon Football Center (pure football!)
  'KOR:3734': 'olympic_track',    // Ulsan Citizen FC — Ulsan Stadium
  'KOR:3735': 'english_box',      // FC Mokpo — Mokpo International Football Center
  'KOR:3736': 'open_terrace',     // Yangpyeong FC — Mulmalgeun Yangpyeong Stadium
};
