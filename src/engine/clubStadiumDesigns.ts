/**
 * Curated real-world stadium architecture designs for Tier 2, Tier 3, and historic
 * lower-league clubs across all leagues in the database, plus country-, tier-, and
 * capacity-authentic fallback classification so EVERY club receives a realistic
 * football stadium style instead of random running tracks.
 */

import type { Club, StadiumArchitectureStyle } from '../types';
import { LOWER_TIER_CLUB_STADIUM_STYLES } from './lowerTierStadiumDesigns';

export const EXTENDED_CLUB_STADIUM_STYLES: Record<string, StadiumArchitectureStyle> = {
  ...LOWER_TIER_CLUB_STADIUM_STYLES,
  // === GER Tier 2 (2. Bundesliga — 18 clubs) ===
  'GER:16': 'english_box',      // VfL Bochum — Vonovia Ruhrstadion
  'GER:9':  'english_box',      // 1. FC Heidenheim — Voith-Arena
  'GER:29': 'english_box',      // SV Elversberg — Waldstadion Kaiserlinde
  'GER:23': 'english_box',      // Karlsruher SC — BBBank Wildpark (modern pure football arena)
  'GER:17': 'english_box',      // FC St. Pauli — Millerntor-Stadion
  'GER:20': 'english_box',      // SV Darmstadt 98 — Stadion am Böllenfalltor
  'GER:18': 'english_box',      // Holstein Kiel — Holstein-Stadion
  'GER:27': 'olympic_track',    // Hertha BSC — Olympiastadion Berlin
  'GER:24': 'continental_bowl', // Hannover 96 — Heinz von Heiden Arena
  'GER:26': 'english_box',      // SpVgg Greuther Fürth — Sportpark Ronhof
  'GER:30': 'olympic_track',    // 1. FC Nürnberg — Max-Morlock-Stadion
  'GER:31': 'english_box',      // 1. FC Kaiserslautern — Fritz-Walter-Stadion
  'GER:32': 'english_box',      // 1. FC Magdeburg — Avnet Arena
  'GER:33': 'olympic_track',    // Eintracht Braunschweig — Eintracht-Stadion
  'GER:40': 'english_box',      // VfL Osnabrück — Stadion an der Bremer Brücke
  'GER:43': 'english_box',      // SG Dynamo Dresden — Rudolf-Harbig-Stadion
  'GER:46': 'english_box',      // DSC Arminia Bielefeld — SchücoArena
  'GER:47': 'english_box',      // FC Energie Cottbus — LEAG Energie Stadion

  // === GER Tier 3 (3. Liga — 18 clubs) ===
  'GER:21': 'english_box',      // Fortuna Düsseldorf — Merkur Spiel-Arena
  'GER:36': 'english_box',      // SSV Jahn Regensburg — Jahnstadion Regensburg
  'GER:35': 'english_box',      // SC Preußen Münster — Preußenstadion
  'GER:41': 'english_box',      // F.C. Hansa Rostock — Ostseestadion
  'GER:44': 'english_box',      // Rot-Weiss Essen — Stadion an der Hafenstraße
  'GER:42': 'english_box',      // SV Wehen Wiesbaden — BRITA-Arena
  'GER:48': 'english_box',      // Alemannia Aachen — Tivoli
  'GER:52': 'english_box',      // SV Waldhof Mannheim — Carl-Benz-Stadion
  'GER:55': 'english_box',      // 1. FC Saarbrücken — Ludwigsparkstadion
  'GER:51': 'english_box',      // FC Ingolstadt 04 — Audi Sportpark
  'GER:39': 'english_box',      // VfB Stuttgart II — WIRmachenDRUCK / Gazi-Stadion
  'GER:54': 'english_box',      // FC Viktoria Köln — Sportpark Höhenberg
  'GER:37': 'olympic_track',    // Borussia Dortmund II — Stadion Rote Erde
  'GER:53': 'english_box',      // SC Verl — Sportclub Arena
  'GER:61': 'english_box',      // FC Carl Zeiss Jena — Ernst-Abbe-Sportfeld (rebuilt football arena)
  'GER:74': 'english_box',      // FSV Frankfurt — PSD Bank Arena
  'GER:57': 'olympic_track',    // SC Fortuna Köln — Südstadion
  'GER:38': 'open_terrace',     // Hannover 96 II — Eilenriedestadion

  // === GER Tier 4 & Notable Lower-Tier Shared/Historic Venues ===
  'GER:84': 'olympic_track',    // Greifswalder FC — Volksstadion
  'GER:90': 'english_box',      // Hallescher FC — Leuna-Chemie-Stadion
  'GER:92': 'english_box',      // MSV Duisburg — Schauinsland-Reisen-Arena
  'GER:60': 'olympic_track',    // Wuppertaler SV — Stadion am Zoo
  'GER:65': 'english_box',      // Kickers Offenbach — Stadion am Bieberer Berg
  'GER:34': 'olympic_track',    // SSV Ulm 1846 — Donaustadion
  'GER:50': 'english_box',      // FC Erzgebirge Aue — Erzgebirgsstadion
  'GER:49': 'english_box',      // SV Sandhausen — Hardtwaldstadion
  'GER:56': 'english_box',      // SpVgg Unterhaching — Sportpark Unterhaching
  'GER:45': 'english_box',      // TSV 1860 München — Grünwalder Stadion
  'GER:79': 'olympic_track',    // SpVgg Bayreuth — Hans-Walter-Wild-Stadion
  'GER:85': 'olympic_track',    // VSG Altglienicke — Jahnsportpark / municipal
  'GER:68': 'olympic_track',    // SC Rot-Weiß Oberhausen — Stadion Niederrhein
  'GER:75': 'olympic_track',    // FC 08 Homburg — Waldstadion Homburg
  'GER:115': 'english_box',     // FC Bayern München II — Grünwalder Stadion
  'GER:94': 'english_box',      // FC Würzburger Kickers — Akon Arena
  'GER:62': 'open_terrace',     // 1. FC Lokomotive Leipzig — Bruno-Plache-Stadion
  'GER:93': 'english_box',      // VfB Lübeck — Stadion an der Lohmühle
  'GER:91': 'english_box',      // 1. FC Magdeburg II — Avnet Arena (shared first-team arena)

  // === ENG Tier 2 (EFL Championship — 18 clubs) ===
  'ENG:718': 'english_box',      // Ipswich Town — Portman Road
  'ENG:710': 'olympic_track',    // West Ham United — London Stadium
  'ENG:717': 'english_box',      // Wolverhampton Wanderers — Molineux Stadium
  'ENG:731': 'continental_bowl', // Hull City — MKM Stadium
  'ENG:720': 'continental_bowl', // Southampton FC — St Mary's Stadium
  'ENG:723': 'english_box',      // Sheffield United — Bramall Lane
  'ENG:722': 'english_box',      // Burnley FC — Turf Moor
  'ENG:725': 'continental_bowl', // Sunderland AFC — Stadium of Light
  'ENG:727': 'continental_bowl', // Middlesbrough FC — Riverside Stadium
  'ENG:728': 'english_box',      // West Bromwich Albion — The Hawthorns
  'ENG:724': 'english_box',      // Luton Town — Kenilworth Road
  'ENG:732': 'english_box',      // Blackburn Rovers — Ewood Park
  'ENG:737': 'english_box',      // Birmingham City — St Andrew's
  'ENG:729': 'english_box',      // Norwich City — Carrow Road
  'ENG:730': 'english_box',      // Watford FC — Vicarage Road
  'ENG:738': 'english_box',      // Sheffield Wednesday — Hillsborough
  'ENG:741': 'continental_bowl', // Derby County — Pride Park Stadium
  'ENG:768': 'continental_bowl', // Cardiff City — Cardiff City Stadium

  // === ENG Tier 3 (EFL League One — 18 clubs) ===
  'ENG:735': 'english_box',      // Stoke City — bet365 Stadium
  'ENG:733': 'english_box',      // Bristol City — Ashton Gate
  'ENG:736': 'english_box',      // Preston North End — Deepdale
  'ENG:734': 'continental_bowl', // Swansea City — Swansea.com Stadium
  'ENG:743': 'english_box',      // Portsmouth FC — Fratton Park
  'ENG:744': 'english_box',      // Millwall FC — The Den
  'ENG:740': 'english_box',      // Queens Park Rangers — Loftus Road
  'ENG:739': 'english_box',      // Plymouth Argyle — Home Park
  'ENG:742': 'english_box',      // Oxford United — Kassam Stadium
  'ENG:745': 'english_box',      // Wrexham AFC — Racecourse Ground
  'ENG:746': 'continental_bowl', // Huddersfield Town — John Smith's Stadium
  'ENG:747': 'continental_bowl', // Bolton Wanderers — Toughsheet Community Stadium
  'ENG:748': 'english_box',      // Charlton Athletic — The Valley
  'ENG:749': 'english_box',      // Barnsley FC — Oakwell
  'ENG:750': 'english_box',      // Blackpool FC — Bloomfield Road
  'ENG:752': 'english_box',      // Wigan Athletic — Brick Community Stadium
  'ENG:751': 'continental_bowl', // Reading FC — Select Car Leasing Stadium
  'ENG:753': 'english_box',      // Peterborough United — Weston Homes Stadium

  // === ESP Tier 2 (LaLiga Hypermotion — 18 clubs) ===
  'ESP:529': 'english_box',      // CD Tenerife — Heliodoro Rodríguez López
  'ESP:518': 'english_box',      // CD Leganés — Butarque
  'ESP:519': 'continental_bowl', // UD Las Palmas — Estadio Gran Canaria
  'ESP:510': 'english_box',      // Girona FC — Montilivi
  'ESP:520': 'english_box',      // RCD Mallorca — Son Moix (rebuilt pure football)
  'ESP:521': 'english_box',      // Real Sporting de Gijón — El Molinón
  'ESP:524': 'english_box',      // Real Zaragoza — La Romareda
  'ESP:523': 'continental_bowl', // Elche CF — Martínez Valero
  'ESP:522': 'continental_bowl', // UD Almería — UD Almería Stadium
  'ESP:526': 'english_box',      // Granada CF — Nuevo Los Cármenes
  'ESP:527': 'english_box',      // Levante UD — Ciutat de València
  'ESP:525': 'english_box',      // Real Oviedo — Carlos Tartiere
  'ESP:528': 'english_box',      // Racing de Santander — El Sardinero
  'ESP:530': 'english_box',      // SD Eibar — Ipurua
  'ESP:531': 'english_box',      // Albacete Balompié — Carlos Belmonte
  'ESP:533': 'english_box',      // Burgos CF — El Plantío
  'ESP:532': 'english_box',      // CD Castellón — Castalia
  'ESP:534': 'english_box',      // CD Mirandés — Anduva

  // === ESP Tier 3 (Primera Federación — 18 clubs) ===
  'ESP:535': 'english_box',      // FC Cartagena — Cartagonova
  'ESP:536': 'english_box',      // CD Eldense — Nuevo Pepico Amat
  'ESP:539': 'english_box',      // SD Huesca — El Alcoraz
  'ESP:540': 'english_box',      // FC Andorra — Estadi Nacional
  'ESP:542': 'english_box',      // Córdoba CF — Nuevo Arcángel
  'ESP:546': 'continental_bowl', // Real Murcia CF — Enrique Roca de Murcia
  'ESP:547': 'english_box',      // Gimnàstic de Tarragona — Nou Estadi
  'ESP:541': 'english_box',      // SD Ponferradina — El Toralín
  'ESP:543': 'english_box',      // UD Ibiza — Can Misses
  'ESP:544': 'english_box',      // CD Lugo — Anxo Carro
  'ESP:545': 'english_box',      // Algeciras CF — Nuevo Mirador
  'ESP:548': 'english_box',      // Cultural Leonesa — Reino de León
  'ESP:549': 'english_box',      // CF Fuenlabrada — Fernando Torres
  'ESP:551': 'english_box',      // CE Sabadell — Nova Creu Alta
  'ESP:550': 'open_terrace',     // CD Alcoyano — El Collao
  'ESP:552': 'english_box',      // Recreativo de Huelva — Nuevo Colombino
  'ESP:553': 'open_terrace',     // Linares Deportivo — Linarejos
  'ESP:554': 'open_terrace',     // Mérida AD — Romano José Fouto

  // === ITA Tier 2 (Serie B — 18 clubs) ===
  'ITA:921': 'english_box',      // US Sassuolo — Mapei Stadium
  'ITA:918': 'olympic_track',    // Empoli FC — Stadio Carlo Castellani
  'ITA:922': 'english_box',      // UC Sampdoria — Stadio Luigi Ferraris (Marassi)
  'ITA:920': 'english_box',      // Venezia FC — Stadio Pier Luigi Penzo
  'ITA:923': 'continental_bowl', // Palermo FC — Stadio Renzo Barbera
  'ITA:924': 'english_box',      // US Cremonese — Stadio Giovanni Zini
  'ITA:925': 'continental_bowl', // US Salernitana — Stadio Arechi
  'ITA:927': 'english_box',      // Pisa SC — Arena Garibaldi
  'ITA:926': 'english_box',      // Brescia Calcio — Stadio Mario Rigamonti
  'ITA:931': 'english_box',      // Frosinone Calcio — Stadio Benito Stirpe
  'ITA:928': 'olympic_track',    // US Catanzaro — Stadio Nicola Ceravolo
  'ITA:929': 'english_box',      // Spezia Calcio — Stadio Alberto Picco
  'ITA:939': 'olympic_track',    // SSC Bari — Stadio San Nicola
  'ITA:930': 'english_box',      // Modena FC — Stadio Alberto Braglia
  'ITA:933': 'english_box',      // AC Reggiana — Mapei Stadium
  'ITA:932': 'english_box',      // Cesena FC — Orogel Stadium Dino Manuzzi
  'ITA:935': 'english_box',      // Mantova 1911 — Stadio Danilo Martelli
  'ITA:934': 'english_box',      // SS Juve Stabia — Stadio Romeo Menti

  // === ITA Tier 3 (Serie C — 18 clubs) ===
  'ITA:937': 'olympic_track',    // Cosenza Calcio — Stadio San Vito-Gigi Marulla
  'ITA:940': 'english_box',      // AS Cittadella — Stadio Pier Cesare Tombolato
  'ITA:938': 'english_box',      // FC Südtirol — Stadio Druso
  'ITA:936': 'english_box',      // Carrarese Calcio — Stadio dei Marmi
  'ITA:941': 'english_box',      // Benevento Calcio — Stadio Ciro Vigorito
  'ITA:942': 'english_box',      // Ascoli Calcio — Stadio Cino e Lillo Del Duca
  'ITA:943': 'olympic_track',    // Catania FC — Stadio Angelo Massimino
  'ITA:944': 'olympic_track',    // Calcio Padova — Stadio Euganeo
  'ITA:947': 'olympic_track',    // Delfino Pescara — Stadio Adriatico
  'ITA:949': 'continental_bowl', // Ternana Calcio — Stadio Libero Liberati
  'ITA:945': 'english_box',      // LR Vicenza — Stadio Romeo Menti
  'ITA:946': 'continental_bowl', // US Avellino — Stadio Partenio-Lombardi
  'ITA:950': 'english_box',      // AC Perugia — Stadio Renato Curi
  'ITA:948': 'english_box',      // US Triestina — Stadio Nereo Rocco
  'ITA:954': 'english_box',      // FC Crotone — Stadio Ezio Scida
  'ITA:952': 'english_box',      // SPAL — Stadio Paolo Mazza
  'ITA:953': 'english_box',      // Calcio Foggia — Stadio Pino Zaccheria
  'ITA:951': 'english_box',      // SS Arezzo — Stadio Città di Arezzo

  // === FRA Tier 2 (Ligue 2 — 18 clubs) ===
  'FRA:415': 'english_box',      // AJ Auxerre — Stade de l'Abbé-Deschamps
  'FRA:420': 'english_box',      // FC Metz — Stade Saint-Symphorien
  'FRA:421': 'english_box',      // FC Lorient — Stade du Moustoir
  'FRA:422': 'english_box',      // Clermont Foot — Stade Gabriel-Montpied
  'FRA:425': 'continental_bowl', // Girondins de Bordeaux — Matmut Atlantique
  'FRA:424': 'english_box',      // ES Troyes AC — Stade de l'Aube
  'FRA:423': 'english_box',      // EA Guingamp — Stade de Roudourou
  'FRA:427': 'continental_bowl', // SM Caen — Stade Michel d'Ornano
  'FRA:426': 'english_box',      // SC Bastia — Stade Armand-Cesari
  'FRA:430': 'continental_bowl', // Grenoble Foot 38 — Stade des Alpes
  'FRA:428': 'english_box',      // Amiens SC — Stade Crédit Agricole la Licorne
  'FRA:429': 'open_terrace',     // Rodez AF — Stade Paul-Lignon
  'FRA:431': 'english_box',      // Stade Lavallois — Stade Francis Le Basser
  'FRA:434': 'english_box',      // AC Ajaccio — Stade Michel-Moretti
  'FRA:433': 'open_terrace',     // USL Dunkerque — Stade Marcel-Tribut
  'FRA:432': 'open_terrace',     // Pau FC — Nouste Camp
  'FRA:435': 'olympic_track',    // FC Annecy — Parc des Sports d'Annecy
  'FRA:436': 'open_terrace',     // Red Star FC — Stade Bauer

  // === FRA Tier 3 (National — 18 clubs) ===
  'FRA:437': 'english_box',      // FC Sochaux — Stade Auguste-Bonal
  'FRA:439': 'continental_bowl', // Valenciennes FC — Stade du Hainaut
  'FRA:438': 'english_box',      // Dijon FCO — Stade Gaston-Gérard
  'FRA:442': 'english_box',      // Nîmes Olympique — Stade des Antonins
  'FRA:441': 'english_box',      // US Orléans — Stade de la Source
  'FRA:440': 'olympic_track',    // FC Versailles 78 — Stade Jean-Bouin / Montbauron
  'FRA:450': 'english_box',      // AS Nancy Lorraine — Stade Marcel-Picot
  'FRA:443': 'english_box',      // LB Châteauroux — Stade Gaston-Petit
  'FRA:444': 'english_box',      // FC Rouen — Stade Robert-Diochon
  'FRA:445': 'open_terrace',     // US Concarneau — Stade Guy-Piriou
  'FRA:449': 'continental_bowl', // Le Mans FC — Stade Marie-Marvingt
  'FRA:446': 'english_box',      // US Boulogne — Stade de la Libération
  'FRA:448': 'english_box',      // Quevilly-Rouen — Stade Robert-Diochon
  'FRA:447': 'open_terrace',     // FC Villefranche — Stade Armand-Chouffet
  'FRA:454': 'english_box',      // FC Martigues — Stade Francis-Turcan
  'FRA:451': 'open_terrace',     // Bourg-en-Bresse — Stade Marcel-Verchère
  'FRA:452': 'open_terrace',     // Aubagne FC — Stade de Lattre-de-Tassigny
  'FRA:453': 'open_terrace',     // Marignane Gignac — Stade Saint-Exupéry

  // === POR Tier 2 & 3 (Liga Portugal 2 & Liga 3 — 36 clubs) ===
  'POR:221': 'english_box',      // GD Chaves — Estádio Municipal Eng. Manuel Branco Teixeira
  'POR:218': 'english_box',      // SC Farense — Estádio de São Luís
  'POR:220': 'english_box',      // FC Vizela — Estádio do FC Vizela
  'POR:223': 'english_box',      // Paços de Ferreira — Estádio Capital do Móvel
  'POR:222': 'english_box',      // Portimonense SC — Estádio Municipal de Portimão
  'POR:224': 'olympic_track',    // Académico de Viseu — Estádio do Fontelo
  'POR:226': 'olympic_track',    // UD Leiria — Estádio Dr. Magalhães Pessoa
  'POR:225': 'open_terrace',     // SCU Torreense — Manuel Marques
  'POR:228': 'english_box',      // CD Feirense — Estádio Marcolino de Castro
  'POR:234': 'open_terrace',     // SL Benfica B — Benfica Campus
  'POR:235': 'open_terrace',     // FC Porto B — Estádio Luís Filipe Menezes
  'POR:227': 'open_terrace',     // CD Mafra — Estádio Municipal de Mafra
  'POR:230': 'english_box',      // Leixões SC — Estádio do Mar
  'POR:231': 'english_box',      // FC Alverca — Complexo Desportivo FC Alverca
  'POR:229': 'english_box',      // FC Penafiel — Estádio Municipal 25 de Abril
  'POR:236': 'continental_bowl', // CF Os Belenenses — Estádio do Restelo
  'POR:232': 'english_box',      // FC Felgueiras — Estádio Dr. Machado de Matos
  'POR:233': 'open_terrace',     // UD Oliveirense — Estádio Carlos Osório
  'POR:238': 'olympic_track',    // Académica de Coimbra — Estádio Cidade de Coimbra
  'POR:237': 'open_terrace',     // Sporting CP B — Estádio Aurélio Pereira
  'POR:239': 'english_box',      // Varzim SC — Estádio do Varzim
  'POR:241': 'english_box',      // Lusitânia Lourosa
  'POR:240': 'open_terrace',     // SC Covilhã
  'POR:242': 'olympic_track',    // Real SC
  'POR:244': 'english_box',      // CD Trofense
  'POR:243': 'open_terrace',     // Amarante FC
  'POR:253': 'open_terrace',     // SC Braga B
  'POR:246': 'olympic_track',    // Caldas SC
  'POR:245': 'open_terrace',     // AD Sanjoanense
  'POR:254': 'open_terrace',     // Vitória SC B
  'POR:247': 'open_terrace',     // UD Santarém
  'POR:248': 'open_terrace',     // Santa Maria FC
  'POR:249': 'open_terrace',     // SU 1º de Dezembro
  'POR:250': 'open_terrace',     // SC Vianense
  'POR:251': 'open_terrace',     // Louletano DC
  'POR:252': 'open_terrace',     // AD Mação

  // === USA Tier 2 (MLS/USL — 18 clubs, modern soccer-specific grounds) ===
  'USA:1016': 'english_box',      // Austin Bold / Q2-style
  'USA:1023': 'continental_bowl', // Minnesota United — Allianz Field
  'USA:1014': 'english_box',      // Philadelphia Union — Subaru Park
  'USA:1015': 'english_box',      // Toronto FC — BMO Field
  'USA:1003': 'continental_bowl', // Chicago Fire — Soldier Field / SeatGeek
  'USA:1010': 'continental_bowl', // New England Revolution
  'USA:1006': 'english_box',      // D.C. United — Audi Field
  'USA:1008': 'english_box',      // CF Montréal — Stade Saputo
  'USA:1018': 'english_box',      // FC Dallas — Toyota Stadium
  'USA:1020': 'english_box',      // Sporting Kansas City — Children's Mercy Park
  'USA:1017': 'english_box',      // Colorado Rapids — Dick's Sporting Goods Park
  'USA:1027': 'english_box',      // San Jose Earthquakes — PayPal Park
  'USA:1038': 'english_box',      // Louisville City FC — Lynn Family Stadium
  'USA:1043': 'english_box',      // Tampa Bay Rowdies — Al Lang Stadium
  'USA:1033': 'open_terrace',     // Charleston Battery — Patriots Point
  'USA:1031': 'continental_bowl', // Birmingham Legion — Protective Stadium
  'USA:1066': 'english_box',      // Sacramento Republic — Heart Health Park
  'USA:1034': 'open_terrace',     // Detroit City FC — Keyworth Stadium

  // === SCO Tier 2 (18 clubs — classic British tight grounds & lower-league terraces) ===
  'SCO:1219': 'english_box',      // Inverness CT — Caledonian Stadium
  'SCO:1220': 'english_box',      // Queen's Park — Lesser Hampden / Hampden
  'SCO:1221': 'open_terrace',     // Arbroath FC — Gayfield Park
  'SCO:1222': 'english_box',      // Greenock Morton — Cappielow Park
  'SCO:1223': 'english_box',      // Airdrieonians — Excelsior Stadium
  'SCO:1224': 'english_box',      // Hamilton Academical — New Douglas Park
  'SCO:1225': 'open_terrace',     // Cove Rangers — Balmoral Stadium
  'SCO:1226': 'english_box',      // Queen of the South — Palmerston Park
  'SCO:1227': 'open_terrace',     // Alloa Athletic — Recreation Park
  'SCO:1228': 'open_terrace',     // Montrose FC — Links Park
  'SCO:1229': 'open_terrace',     // Kelty Hearts — New Central Park
  'SCO:1230': 'open_terrace',     // Annan Athletic — Galabank
  'SCO:1231': 'open_terrace',     // Stirling Albion — Forthbank
  'SCO:1232': 'open_terrace',     // Edinburgh City — Meadowbank
  'SCO:1233': 'open_terrace',     // Peterhead FC — Balmoor
  'SCO:1234': 'open_terrace',     // Forfar Athletic — Station Park
  'SCO:1235': 'open_terrace',     // Dumbarton FC — Dumbarton Football Stadium
  'SCO:1236': 'english_box',      // Clyde FC — Broadwood / New Douglas

  // === BRA Tier 2 (Série B — 18 clubs) ===
  'BRA:1419': 'continental_bowl', // Goiás EC — Serra Dourada / Serrinha
  'BRA:1420': 'english_box',      // EC Juventude — Alfredo Jaconi
  'BRA:1421': 'english_box',      // Coritiba — Couto Pereira
  'BRA:1422': 'continental_bowl', // Ceará SC — Arena Castelão
  'BRA:1423': 'continental_bowl', // Sport Recife — Ilha do Retiro
  'BRA:1424': 'english_box',      // Atlético Goianiense — Antônio Accioly
  'BRA:1425': 'english_box',      // Vila Nova — OBA
  'BRA:1426': 'english_box',      // Criciúma EC — Heriberto Hülse
  'BRA:1427': 'continental_bowl', // Guarani FC — Brinco de Ouro
  'BRA:1428': 'continental_bowl', // Ponte Preta — Moisés Lucarelli
  'BRA:1429': 'continental_bowl', // CRB — Rei Pelé
  'BRA:1430': 'english_box',      // Avaí FC — Ressacada
  'BRA:1431': 'english_box',      // Chapecoense — Arena Condá
  'BRA:1432': 'english_box',      // Ituano FC — Novelli Júnior
  'BRA:1433': 'english_box',      // Mirassol FC — Campos Maia
  'BRA:1434': 'english_box',      // Novorizontino — Jorge Ismael de Biasi
  'BRA:1435': 'continental_bowl', // Sampaio Corrêa — Castelão (São Luís)
  'BRA:1436': 'open_terrace',     // Tombense FC — Almeidão

  // === ARG Tier 2 (18 clubs — passionate Argentine pure-football boxes) ===
  'ARG:1919': 'continental_bowl', // Godoy Cruz — Malvinas Argentinas
  'ARG:1920': 'english_box',      // CA Tigre — José Dellagiovanna
  'ARG:1921': 'english_box',      // CA Platense — Ciudad de Vicente López
  'ARG:1922': 'open_terrace',     // Barracas Central — Claudio Tapia
  'ARG:1923': 'english_box',      // CA Unión — 15 de Abril
  'ARG:1924': 'english_box',      // Instituto AC Córdoba — Monumental de Alta Córdoba
  'ARG:1925': 'english_box',      // CA Sarmiento — Eva Perón
  'ARG:1926': 'continental_bowl', // Central Córdoba — Madre de Ciudades
  'ARG:1927': 'open_terrace',     // Deportivo Riestra — Guillermo Laza
  'ARG:1928': 'english_box',      // Independiente Rivadavia — Bautista Gargantini
  'ARG:1929': 'english_box',      // San Martín de Tucumán — La Ciudadela
  'ARG:1930': 'english_box',      // Quilmes AC — Centenario
  'ARG:1931': 'english_box',      // Ferro Carril Oeste — Arquitecto Ricardo Etcheverri
  'ARG:1932': 'english_box',      // San Martín (SJ) — Hilario Sánchez
  'ARG:1933': 'english_box',      // Gimnasia de Jujuy — 23 de Agosto
  'ARG:1934': 'english_box',      // Chacarita Juniors — Chacarita Juniors
  'ARG:1935': 'english_box',      // Nueva Chicago — República de Mataderos
  'ARG:1936': 'english_box',      // CA Patronato — Presbítero Bartolomé Grella

  // === JPN Tier 2 (J2 League — 18 clubs) ===
  'JPN:2019': 'olympic_track',    // Tokyo Verdy — Ajinomoto Stadium
  'JPN:2020': 'english_box',      // Júbilo Iwata — Yamaha Stadium
  'JPN:2021': 'english_box',      // Shimizu S-Pulse — IAI Stadium Nihondaira
  'JPN:2022': 'english_box',      // Yokohama FC — NHK Spring Mitsuzawa
  'JPN:2023': 'english_box',      // V-Varen Nagasaki — Peace Stadium
  'JPN:2024': 'olympic_track',    // Fagiano Okayama — City Light Stadium
  'JPN:2025': 'english_box',      // Vegalta Sendai — Yurtec Stadium Sendai
  'JPN:2026': 'english_box',      // JEF United Chiba — Fukuda Denshi Arena
  'JPN:2027': 'olympic_track',    // Montedio Yamagata — ND Soft Stadium
  'JPN:2028': 'olympic_track',    // Ventforet Kofu — JIT Recycle Ink Stadium
  'JPN:2029': 'olympic_track',    // Oita Trinita — Resonac Dome Oita
  'JPN:2030': 'olympic_track',    // Blaublitz Akita — Soyu Stadium
  'JPN:2031': 'olympic_track',    // Renofa Yamaguchi — Ishin Me-Life Stadium
  'JPN:2032': 'olympic_track',    // Tokushima Vortis — Pocarisweat Stadium
  'JPN:2033': 'olympic_track',    // Mito HollyHock — K's denki Stadium
  'JPN:2034': 'english_box',      // Tochigi SC — Kanseki / Green Stadium
  'JPN:2035': 'olympic_track',    // Roasso Kumamoto — Egao Kenko Stadium
  'JPN:2036': 'olympic_track',    // Ehime FC — Ningineer Stadium

  // === ECU Tier 2 (Serie B — 18 clubs) ===
  'ECU:868': 'open_terrace',      // CS Patria
  'ECU:869': 'olympic_track',     // Cumbayá FC — Olímpico Atahualpa
  'ECU:870': 'olympic_track',     // Imbabura SC — Olímpico de Ibarra
  'ECU:871': 'english_box',       // Independiente Juniors — Banco Guayaquil
  'ECU:872': 'continental_bowl',  // CD Everest — Modelo
  'ECU:874': 'olympic_track',     // Leones del Norte
  'ECU:873': 'open_terrace',      // Chacaritas FC
  'ECU:877': 'olympic_track',     // CD Espoli — Olímpico Atahualpa
  'ECU:875': 'olympic_track',     // San Antonio FC — Olímpico de Ibarra
  'ECU:876': 'olympic_track',     // Vargas Torres — Folke Anderson
  'ECU:879': 'olympic_track',     // LDU Portoviejo — Reales Tamarindos
  'ECU:880': 'olympic_track',     // CD Olmedo — Olímpico de Riobamba
  'ECU:878': 'open_terrace',      // Búhos ULVR FC
  'ECU:883': 'olympic_track',     // Fuerza Amarilla — 9 de Mayo
  'ECU:881': 'olympic_track',     // Cuniburo FC
  'ECU:882': 'open_terrace',      // Santa Rita
  'ECU:885': 'olympic_track',     // Deportivo Quevedo — 7 de Octubre
  'ECU:884': 'open_terrace',      // Rocafuerte FC

  // === TUR Tier 2 & 3 (1. Lig & 2. Lig — 36 clubs) ===
  'TUR:2419': 'continental_bowl', // Kocaelispor — Yıldız Entegre Kocaeli Stadyumu
  'TUR:2420': 'continental_bowl', // Amed SFK — Diyarbakır Stadyumu
  'TUR:2421': 'english_box',      // Gençlerbirliği — Eryaman Stadyumu
  'TUR:2422': 'olympic_track',    // Fatih Karagümrük — Atatürk Olympic
  'TUR:2423': 'english_box',      // İstanbulspor — Esenyurt Necmi Kadıoğlu
  'TUR:2424': 'english_box',      // Bandırmaspor
  'TUR:2425': 'olympic_track',    // Erzurumspor FK — Kazım Karabekir
  'TUR:2426': 'english_box',      // Boluspor — Bolu Atatürk
  'TUR:2427': 'english_box',      // Iğdır FK
  'TUR:2428': 'continental_bowl', // Çorum FK — Çorum Şehir Stadyumu
  'TUR:2429': 'english_box',      // Ümraniyespor — Ümraniye Şehir
  'TUR:2430': 'english_box',      // Esenler Erokspor
  'TUR:2431': 'continental_bowl', // Sakaryaspor — Yeni Sakarya Atatürk
  'TUR:2432': 'english_box',      // Ankara Keçiörengücü — Aktepe
  'TUR:2433': 'english_box',      // Manisa FK
  'TUR:2434': 'english_box',      // Pendikspor
  'TUR:2435': 'english_box',      // MKE Ankaragücü — Eryaman
  'TUR:2436': 'olympic_track',    // Şanlıurfaspor — 11 Nisan
  'TUR:2437': 'continental_bowl', // Bursaspor — Yüzüncü Yıl Atatürk (Timsah)
  'TUR:2438': 'continental_bowl', // Eskişehirspor — Yeni Eskişehir
  'TUR:2439': 'english_box',      // Altay SK — Alsancak Mustafa Denizli
  'TUR:2440': 'english_box',      // Altınordu FK
  'TUR:2441': 'english_box',      // Bucaspor 1928 — Yeni Buca
  'TUR:2442': 'olympic_track',    // Karşıyaka SK — İzmir Atatürk
  'TUR:2443': 'olympic_track',    // Balıkesirspor — Balıkesir Atatürk
  'TUR:2444': 'olympic_track',    // Denizlispor — Denizli Atatürk
  'TUR:2445': 'continental_bowl', // Mersin İdman Yurdu — Mersin Stadyumu
  'TUR:2446': 'english_box',      // Akhisarspor — Spor Toto Akhisar
  'TUR:2447': 'english_box',      // Kardemir Karabükspor
  'TUR:2448': 'continental_bowl', // Orduspor — Yeni Ordu
  'TUR:2449': 'continental_bowl', // Giresunspor — Çotanak
  'TUR:2450': 'english_box',      // Elazığspor — Yeni Elazığ
  'TUR:2451': 'open_terrace',     // Vanspor FK
  'TUR:2452': 'open_terrace',     // Kastamonuspor 1966
  'TUR:2453': 'open_terrace',     // Zonguldak Kömürspor
  'TUR:2454': 'continental_bowl', // Afyonspor — Zafer Stadyumu

  // === NED Tier 2 (Keuken Kampioen Divisie — 18 clubs) ===
  'NED:3819': 'english_box',      // SBV Excelsior — Woudestein
  'NED:3820': 'english_box',      // FC Volendam — Kras Stadion
  'NED:3821': 'continental_bowl', // Vitesse — GelreDome
  'NED:3822': 'continental_bowl', // ADO Den Haag — Bingoal Stadion
  'NED:3823': 'english_box',      // SC Cambuur — Kooi Stadion
  'NED:3824': 'english_box',      // De Graafschap — De Vijverberg
  'NED:3825': 'continental_bowl', // Roda JC Kerkrade — Parkstad Limburg Stadion
  'NED:3826': 'english_box',      // FC Emmen — De Oude Meerdijk
  'NED:3827': 'open_terrace',     // FC Dordrecht — Krommedijk
  'NED:3828': 'english_box',      // VVV-Venlo — De Koel
  'NED:3829': 'english_box',      // MVV Maastricht — De Geusselt
  'NED:3830': 'open_terrace',     // Helmond Sport — GS Staalwerken Stadion
  'NED:3831': 'open_terrace',     // FC Eindhoven — Jan Louwers Stadion
  'NED:3832': 'english_box',      // FC Den Bosch — De Vliert
  'NED:3833': 'open_terrace',     // SC Telstar — 711 Stadion
  'NED:3834': 'open_terrace',     // TOP Oss — Frans Heesen Stadion
  'NED:3835': 'open_terrace',     // Jong Ajax — Sportpark De Toekomst
  'NED:3836': 'open_terrace',     // Jong PSV — De Herdgang

  // === NED Tier 3 (Tweede Divisie — 18 clubs) ===
  'NED:3837': 'open_terrace',     // SV Spakenburg — Sportpark De Westmaat
  'NED:3838': 'open_terrace',     // Quick Boys — Sportpark Nieuw Zuid
  'NED:3839': 'open_terrace',     // VV Katwijk — Sportpark De Krom
  'NED:3840': 'open_terrace',     // AFC Amsterdam — Sportpark Goed Genoeg
  'NED:3841': 'open_terrace',     // De Treffers — Sportpark Zuid
  'NED:3842': 'open_terrace',     // HHC Hardenberg — Sportpark De Boshoek
  'NED:3843': 'open_terrace',     // Rijnsburgse Boys — Sportpark Middelmors
  'NED:3844': 'open_terrace',     // Koninklijke HFC — Spanjaardslaan
  'NED:3845': 'open_terrace',     // VV Noordwijk — Sportpark Duinwetering
  'NED:3846': 'open_terrace',     // GVVV Veenendaal — Sportpark Panhuis
  'NED:3847': 'open_terrace',     // Barendrecht — Sportpark De Bongerd
  'NED:3848': 'open_terrace',     // RKAV Volendam — Hein Koning Stadion
  'NED:3849': 'open_terrace',     // Excelsior Maassluis — Sportpark Dijkpolder
  'NED:3850': 'open_terrace',     // ACV Assen — ICT Specialist Arena
  'NED:3851': 'open_terrace',     // ADO '20 Heemskerk — Sportpark De Vlotter
  'NED:3852': 'open_terrace',     // Scheveningen — Sportpark Houtrust
  'NED:3853': 'open_terrace',     // Jong AZ — AFAS Trainingscomplex
  'NED:3854': 'open_terrace',     // Jong Sparta Rotterdam — Het Kasteel / Nieuw Terbregge

  // === BEL Tier 2 (Challenger Pro League — 18 clubs) ===
  'BEL:3919': 'english_box',      // KAS Eupen — Kehrwegstadion
  'BEL:3920': 'english_box',      // Lommel SK — Soevereinstadion
  'BEL:3921': 'english_box',      // SK Beveren — Freethielstadion
  'BEL:3922': 'english_box',      // RAAL La Louvière — Easi Arena
  'BEL:3923': 'open_terrace',     // Patro Eisden Maasmechelen — Patrostadion
  'BEL:3924': 'open_terrace',     // RFC Liège — Stade de Rocourt
  'BEL:3925': 'english_box',      // Lierse Kempenzonen — Het Lisp
  'BEL:3926': 'english_box',      // KSC Lokeren-Temse — Daknamstadion
  'BEL:3927': 'english_box',      // RFC Seraing — Stade du Pairay
  'BEL:3928': 'open_terrace',     // Francs Borains — Stade Robert Urbain
  'BEL:3929': 'english_box',      // KMSK Deinze — Dakota Arena
  'BEL:3930': 'english_box',      // KV Oostende — Diaz Arena
  'BEL:3931': 'open_terrace',     // Royal Excelsior Virton — Stade Yvan Georges
  'BEL:3932': 'open_terrace',     // KFC Dessel Sport — Armand Melisstadion
  'BEL:3933': 'open_terrace',     // Club NXT — The NEST
  'BEL:3934': 'open_terrace',     // RSCA Futures — RSCA Academy Ground
  'BEL:3935': 'open_terrace',     // Jong KRC Genk — Leunenstadion
  'BEL:3936': 'open_terrace',     // SL16 FC — Académie Robert Louis-Dreyfus

  // === BEL Tier 3 (Eerste Nationale — 18 clubs) ===
  'BEL:3937': 'english_box',      // Olympic Charleroi — Stade de la Neuville
  'BEL:3938': 'english_box',      // RAEC Mons — Stade Charles Tondreau
  'BEL:3939': 'open_terrace',     // Knokke FC — Stadion Olivier
  'BEL:3940': 'open_terrace',     // KVK Tienen — Bergéstadion
  'BEL:3941': 'open_terrace',     // KVV Thes Sport — Gemeentelijk Sportpark
  'BEL:3942': 'open_terrace',     // KSK Heist — Gemeentelijk Sportcentrum
  'BEL:3943': 'open_terrace',     // Hoogstraten VV — Seminarie
  'BEL:3944': 'olympic_track',    // Sporting Hasselt — Stedelijk Sportstadion
  'BEL:3945': 'open_terrace',     // KFC Merelbeke — Molenkouter
  'BEL:3946': 'open_terrace',     // KVK Ninove — De Kloppers
  'BEL:3947': 'open_terrace',     // R. Cappellen FC — Jos Van Wellenstadion
  'BEL:3948': 'open_terrace',     // K. Lyra-Lierse — Luc De Rijckstadion
  'BEL:3949': 'open_terrace',     // Union Namur — Stade Communal
  'BEL:3950': 'open_terrace',     // RUS Binche — Stade Aimé Vachaudez
  'BEL:3951': 'english_box',      // RCS Tubize-Braine — Stade Leburton
  'BEL:3952': 'open_terrace',     // URSL Visé — Stade de la Cité de l'Oie
  'BEL:3953': 'open_terrace',     // Jong KAA Gent — Chillax Arena
  'BEL:3954': 'open_terrace',     // Young Reds Antwerp — Bosuil Training Complex

  // === AUT Tier 2 (2. Liga — 18 clubs) ===
  'AUT:1619': 'olympic_track',    // First Vienna FC — Naturarena Hohe Warte
  'AUT:1620': 'english_box',      // Grazer AK 1902 — Merkur Arena
  'AUT:1621': 'english_box',      // FC Wacker Innsbruck — Tivoli Stadion Tirol
  'AUT:1622': 'olympic_track',    // Kapfenberger SV 1919 — Franz-Fekete-Stadion
  'AUT:1623': 'open_terrace',     // Floridsdorfer AC — FAC-Platz
  'AUT:1624': 'open_terrace',     // SKU Amstetten — Ertl Glas-Stadion
  'AUT:1625': 'open_terrace',     // SV Austria Salzburg — Max Aicher Stadion
  'AUT:1626': 'open_terrace',     // ASK Voitsberg — Hans-Blümel-Stadion
  'AUT:1627': 'open_terrace',     // FC Hertha Wels — Huber Arena
  'AUT:1628': 'open_terrace',     // SV Stripfing — Sportplatz Stripfing
  'AUT:1629': 'english_box',      // SV Mattersburg — Pappelstadion
  'AUT:1630': 'open_terrace',     // SC Neusiedl am See 1919 — Sportzentrum Neusiedl
  'AUT:1631': 'open_terrace',     // Union Gurten — Park21-Arena
  'AUT:1632': 'olympic_track',    // SC Schwaz — Silberstadt Arena
  'AUT:1633': 'open_terrace',     // SC Wiener Viktoria — Sportplatz Wiener Viktoria
  'AUT:1634': 'open_terrace',     // SV Lafnitz — Fußballarena Lafnitz
  'AUT:1635': 'english_box',      // SK Vorwärts Steyr — Liwest Arena
  'AUT:1636': 'open_terrace',     // Wiener Sport-Club — Sportclub-Platz

  // === SUI Tier 2 (Challenge League — 18 clubs) ===
  'SUI:1719': 'olympic_track',    // FC Stade Lausanne Ouchy — Stade Olympique de la Pontaise
  'SUI:1720': 'open_terrace',     // FC Wil 1900 — Bergholz (Lidl Arena)
  'SUI:1721': 'open_terrace',     // Étoile Carouge FC — Stade de la Fontenette
  'SUI:1722': 'open_terrace',     // FC Stade Nyonnais — Centre Sportif de Colovray
  'SUI:1723': 'open_terrace',     // FC Rapperswil-Jona — Stadion Grünfeld
  'SUI:1724': 'open_terrace',     // SC Kriens — Stadion Kleinfeld
  'SUI:1725': 'olympic_track',    // FC Vevey-Sports — Stade de Copet
  'SUI:1726': 'english_box',      // FC Biel-Bienne — Tissot Arena
  'SUI:1727': 'olympic_track',    // FC Chiasso — Stadio Comunale Riva IV
  'SUI:1728': 'open_terrace',     // FC Baden — Stadion Esp
  'SUI:1729': 'open_terrace',     // SC Brühl — Paul-Grüninger-Stadion
  'SUI:1730': 'open_terrace',     // SC Cham — Stadion Eizmoos
  'SUI:1731': 'open_terrace',     // FC Wohlen — Stadion Niedermatten
  'SUI:1732': 'open_terrace',     // SR Delémont — La Blancherie
  'SUI:1733': 'open_terrace',     // FC Bulle — Stade de Bouleyres
  'SUI:1734': 'open_terrace',     // FC Breitenrain — Spitalacker
  'SUI:1735': 'open_terrace',     // FC Bavois — Terrain des Peupliers
  'SUI:1736': 'open_terrace',     // FC Paradiso — Campo Pian Scairolo

  // === SVK Tier 2 (2. Liga — 18 clubs) ===
  'SVK:3419': 'english_box',      // FK Pohronie — Mestský štadión Žiar nad Hronom
  'SVK:3420': 'olympic_track',    // MŠK Púchov — Mestský štadión Púchov
  'SVK:3421': 'english_box',      // TJ Spartak Myjava — Štadión Myjava
  'SVK:3422': 'open_terrace',     // ŠKF Sereď — Štadión ŠKF Sereď
  'SVK:3423': 'open_terrace',     // MFK Tatran Liptovský Mikuláš — Štadión Okoličné
  'SVK:3424': 'open_terrace',     // ŠTK 1914 Šamorín — Pomlé Stadium
  'SVK:3425': 'olympic_track',    // FK Humenné — Štadión Humenné
  'SVK:3426': 'olympic_track',    // MŠK Považská Bystrica — Mestský štadión
  'SVK:3427': 'open_terrace',     // OFK Malženice — Štadión Malženice
  'SVK:3428': 'open_terrace',     // Stará Ľubovňa Redfox FC — Mestský štadión
  'SVK:3429': 'open_terrace',     // FK Slavoj Trebišov — Mestský štadión
  'SVK:3430': 'open_terrace',     // MFK Zvolen — Štadión Zvolen
  'SVK:3431': 'olympic_track',    // Partizán Bardejov — Mestský štadión Bardejov
  'SVK:3432': 'olympic_track',    // MFK Dubnica — Mestský štadión Dubnica
  'SVK:3433': 'english_box',      // FK Poprad — NTC Poprad
  'SVK:3434': 'open_terrace',     // MFK Vranov nad Topľou — Mestský štadión
  'SVK:3435': 'open_terrace',     // MFK Dolný Kubín — Štadión MFK
  'SVK:3436': 'open_terrace',     // FK Rača Bratislava — Štadión Rača

  // === CRO Tier 2 (Prva NL — 18 clubs) ===
  'CRO:3519': 'english_box',      // NK Dugopolje — Stadion Hrvatski vitezovi
  'CRO:3520': 'olympic_track',    // HNK Segesta Sisak — Gradski stadion Sisak
  'CRO:3521': 'open_terrace',     // NK Zagora Unešić — Borovište
  'CRO:3522': 'open_terrace',     // NK Slavonija Požega — Stadion Slavonije
  'CRO:3523': 'open_terrace',     // NK Jarun Zagreb — Igralište NK Jarun
  'CRO:3524': 'open_terrace',     // NK Solin — Stadion pokraj Jadra
  'CRO:3525': 'open_terrace',     // NK Opatija — Stadion Opatija
  'CRO:3526': 'open_terrace',     // NK Kustošija — Stadion Kustošija
  'CRO:3527': 'english_box',      // NK Hrvatski Dragovoljac — Stadion NŠC Stjepan Spajić
  'CRO:3528': 'english_box',      // NK Inter Zaprešić — Stadion Ivan Laljak-Ivić
  'CRO:3529': 'open_terrace',     // NK Mladost Ždralovi — Igralište Brdo
  'CRO:3530': 'open_terrace',     // NK Bjelovar — Gradski stadion Bjelovar
  'CRO:3531': 'open_terrace',     // NK Jadran Luka Ploče — Jadranovo
  'CRO:3532': 'olympic_track',    // NK Marsonia Slavonski Brod — Stadion uz Savu
  'CRO:3533': 'english_box',      // HNK Zadar — Stadion Stanovi
  'CRO:3534': 'open_terrace',     // NK Trnje Zagreb — Igralište Trnje
  'CRO:3535': 'open_terrace',     // NK Grobničan — Stadion Adelija Beba Haramija
  'CRO:3536': 'open_terrace',     // NK Zrinski Osječko 1664 — Igralište Bara

  // === GRE Tier 2 (Super League 2 — 18 clubs) ===
  'GRE:3619': 'olympic_track',    // AE Kifisia FC — Zirineio Municipal Stadium
  'GRE:3620': 'english_box',      // Panionios FC — Nea Smyrni Stadium
  'GRE:3621': 'olympic_track',    // Kalamata FC — Kalamata Municipal Stadium
  'GRE:3622': 'english_box',      // Apollon Smyrnis — Georgios Kamaras Stadium
  'GRE:3623': 'english_box',      // Xanthi FC — Xanthi FC Arena
  'GRE:3624': 'olympic_track',    // Chania FC — Perivolia Municipal Stadium
  'GRE:3625': 'english_box',      // Egaleo FC — Stavros Mavrothalassitis Stadium
  'GRE:3626': 'open_terrace',     // GS Ilioupoli — Ilioupoli Municipal Stadium
  'GRE:3627': 'olympic_track',    // Niki Volos FC — Panthessaliko / Pantelis Magoulas
  'GRE:3628': 'open_terrace',     // Makedonikos FC — Makedonikos Stadium
  'GRE:3629': 'open_terrace',     // Kampaniakos FC — Chalastra Stadium
  'GRE:3630': 'olympic_track',    // Anagennisi Karditsa — Karditsa Municipal Stadium
  'GRE:3631': 'olympic_track',    // Diagoras Rodos — Diagoras Stadium
  'GRE:3632': 'olympic_track',    // Panachaiki FC — Kostas Davourlis Stadium
  'GRE:3633': 'olympic_track',    // Kavala FC — Anthi Karagianni Stadium
  'GRE:3634': 'open_terrace',     // Panargiakos FC — Argos Municipal Stadium
  'GRE:3635': 'olympic_track',    // Olympiacos Volou FC — Panthessaliko / EAK Volou
  'GRE:3636': 'open_terrace',     // Platanias FC — Maleme Municipal Stadium
};

/**
 * Resolves curated real-world stadium style for Tier 2, Tier 3, and notable lower-tier clubs.
 */
export const resolveCuratedExtendedStadiumStyle = (
  club?: Partial<Club> | null
): StadiumArchitectureStyle | null => {
  if (!club || club.id == null) return null;
  const country = (club.country || 'GER').toUpperCase();
  const key = `${country}:${club.id}`;
  return EXTENDED_CLUB_STADIUM_STYLES[key] ?? null;
};

/**
 * Country-, tier-, and capacity-authentic fallback stadium architecture resolver
 * for lower-league and custom clubs not in the curated Tier 1–4 registries.
 * Eliminates unrealistic random running tracks in football-first nations (ENG/SCO/WAL/ESP/ARG/USA)
 * while preserving authentic open terraces at grassroots venues and regional athletics tracks
 * where municipal multi-sport grounds genuinely dominate (e.g. German/Italian/Japanese towns).
 */
export const resolveAuthenticFallbackStadiumStyle = (
  club?: Partial<Club> | null
): StadiumArchitectureStyle => {
  const nameLower = (club?.name || '').toLowerCase();
  const country = (club?.country || 'GER').toUpperCase();
  const cap = club?.stadium || 15000;
  const tier = club?.tier || 3;

  // Deterministic bucket (0..99) for natural variety within country-authentic bounds
  const seedStr = `${club?.id ?? 0}-${nameLower}-${country}`;
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bucket = (h >>> 0) % 100;

  // British Isles (ENG, SCO, WAL, IRL): tight 4-stand open-corner football boxes & grassroots open terraces — NEVER random Olympic tracks
  if (country === 'ENG' || country === 'SCO' || country === 'WAL' || country === 'IRL') {
    if (cap < 4500) return 'open_terrace';
    if (cap < 8500 && tier >= 5 && bucket < 55) return 'open_terrace';
    if (cap >= 55000 && bucket >= 60) return 'continental_bowl';
    return 'english_box';
  }

  // Benelux (NED, BEL): football-specific compact boxes, closed modern bowls, and sportpark open terraces
  if (country === 'NED' || country === 'BEL') {
    if (cap < 5500 || tier >= 3) return 'open_terrace';
    if (cap >= 20000) return bucket < 65 ? 'continental_bowl' : 'english_box';
    return 'english_box';
  }

  // North America & Australia (USA, CAN, AUS): soccer-specific boxes, modern bowls, or open terraces
  if (country === 'USA' || country === 'CAN' || country === 'AUS') {
    if (cap < 5500) return 'open_terrace';
    if (cap >= 25000) return 'continental_bowl';
    return 'english_box';
  }

  // Spain, Portugal, Argentina, Brazil, Colombia, Mexico: pure football grounds & open terraces at lower tiers
  if (
    country === 'ESP' ||
    country === 'POR' ||
    country === 'ARG' ||
    country === 'BRA' ||
    country === 'COL' ||
    country === 'MEX'
  ) {
    if (cap < 5000) return 'open_terrace';
    if (cap < 10000) return bucket < 45 ? 'open_terrace' : 'english_box';
    if (cap >= 32000) return bucket < 68 ? 'continental_bowl' : 'english_box';
    return bucket < 72 ? 'english_box' : 'continental_bowl';
  }

  // Germany, Austria, Switzerland, Poland:
  // Real-world Central & Eastern European lower-tier venues skew strongly toward municipal athletics ovals
  // (Leichtathletikstadion / Stadion Miejski) and compact curved bowls alongside classic terraces.
  if (country === 'GER' || country === 'AUT' || country === 'SUI' || country === 'POL') {
    if (cap < 4500) {
      if (bucket < 44) return 'olympic_track';
      if (bucket < 64) return 'continental_bowl';
      return 'open_terrace';
    }
    if (cap < 15000) {
      if (bucket < 42) return 'olympic_track';
      if (bucket < 62) return 'continental_bowl';
      if (bucket < 80) return 'open_terrace';
      return 'english_box';
    }
    if (cap < 36000) {
      if (bucket < 32) return 'olympic_track';
      if (bucket < 82) return 'english_box';
      return 'continental_bowl';
    }
    if (bucket < 24) return 'olympic_track';
    if (bucket < 66) return 'english_box';
    return 'continental_bowl';
  }

  // France & Turkey: small open terraces, small municipal ovals, medium football boxes, modern bowls
  if (country === 'FRA' || country === 'TUR') {
    if (cap < 5000) return bucket < 35 ? 'olympic_track' : 'open_terrace';
    if (cap < 16000) return bucket < 26 ? 'olympic_track' : bucket < 42 ? 'continental_bowl' : bucket < 64 ? 'open_terrace' : 'english_box';
    if (cap >= 28000) return 'continental_bowl';
    return 'english_box';
  }

  // Italy, Japan, Ecuador (higher authentic share of municipal athletics-track oval venues)
  if (country === 'ITA' || country === 'JPN' || country === 'ECU') {
    if (cap < 4500) return bucket < 52 ? 'olympic_track' : 'open_terrace';
    if (cap < 20000) return bucket < 44 ? 'olympic_track' : bucket < 60 ? 'continental_bowl' : 'english_box';
    return bucket < 42 ? 'olympic_track' : 'continental_bowl';
  }

  // Default global fallback (includes Eastern/Northern Europe, Asia, Africa small municipal ovals)
  if (cap < 5000) return bucket < 42 ? 'olympic_track' : 'open_terrace';
  if (cap < 15000) return bucket < 36 ? 'olympic_track' : bucket < 56 ? 'continental_bowl' : 'english_box';
  if (cap < 25000) return 'english_box';
  return 'continental_bowl';
};
