import { Club, GameState } from '../types';
import { CANADIAN_MLS_CLUB_IDS, isReserveClub } from '../data/gameConstants';
import { simplifyClubName } from './moddingEngine';

export type RivalState = NonNullable<GameState['currentRival']>;

export interface IconicDerbyEntry {
  derbyName: string;
  country: string;
  clubAKeywords: string[];
  clubBKeywords: string[];
  descEn: string;
}

export const ICONIC_DERBIES: IconicDerbyEntry[] = [
  // Germany
  {
    derbyName: 'Revierderby',
    country: 'GER',
    clubAKeywords: ['borussia dortmund', 'prussia dortmund', 'westphalia yellow', 'bvb'],
    clubBKeywords: ['schalke', 'gelsenkirchen', 'ruhr royal'],
    descEn: 'The fiery Revierderby divides the Ruhr valley—supporters demand total supremacy over their closest foes.',
  },
  {
    derbyName: 'Der Klassiker',
    country: 'GER',
    clubAKeywords: ['fc bayern münchen', 'fc bayern munchen', 'bayern munich', 'bavaria münchen', 'bavaria munchen', 'munich red'],
    clubBKeywords: ['borussia dortmund', 'prussia dortmund', 'westphalia yellow', 'bvb'],
    descEn: 'Germany’s marquee heavyweight showdown—national bragging rights and title momentum are always on the line.',
  },
  {
    derbyName: 'Hamburger Stadtderby',
    country: 'GER',
    clubAKeywords: ['hamburger sv', 'hanseat hamburg', 'hsv', 'hamburg blue'],
    clubBKeywords: ['st. pauli', 'st pauli', 'kiez'],
    descEn: 'The electric Hamburg city clash pitting Volkspark heritage against Millerntor counter-culture.',
  },
  {
    derbyName: 'Nordderby',
    country: 'GER',
    clubAKeywords: ['werder bremen', 'weser bremen', 'bremen green'],
    clubBKeywords: ['hamburger sv', 'hanseat hamburg', 'hsv', 'hamburg blue'],
    descEn: 'Northern Germany’s oldest and fiercest football rivalry—every duel echoes across the Weser and Elbe.',
  },
  {
    derbyName: 'Berliner Stadtderby',
    country: 'GER',
    clubAKeywords: ['hertha bsc', 'spree berlin', 'berlin blue'],
    clubBKeywords: ['union berlin', 'köpenick', 'berlin iron'],
    descEn: 'East meets West in the German capital—an unforgettable clash of city pride and terrace passion.',
  },
  {
    derbyName: 'Rheinderby',
    country: 'GER',
    clubAKeywords: ['1. fc köln', '1. fc koln', 'domstadt köln', 'domstadt koln', 'fc cologne'],
    clubBKeywords: ['gladbach', 'mönchengladbach', 'monchengladbach', 'leverkusen', 'rhine red-black', 'fortuna düsseldorf', 'fortuna dusseldorf', 'rhine düsseldorf 95', 'rhine dusseldorf 95'],
    descEn: 'A bitter Rhineland derby steeped in decades of history, noise, and local pride.',
  },
  {
    derbyName: 'Rheinderby',
    country: 'GER',
    clubAKeywords: ['fortuna düsseldorf', 'fortuna dusseldorf', 'rhine düsseldorf 95', 'rhine dusseldorf 95'],
    clubBKeywords: ['1. fc köln', '1. fc koln', 'domstadt köln', 'domstadt koln', 'fc cologne', 'gladbach', 'mönchengladbach', 'monchengladbach', 'leverkusen', 'rhine red-black'],
    descEn: 'A fierce Rhineland clash between neighboring cities where local pride eclipses the league table.',
  },
  {
    derbyName: 'Niedersachsen-Derby',
    country: 'GER',
    clubAKeywords: ['hannover 96'],
    clubBKeywords: ['braunschweig'],
    descEn: 'Lower Saxony’s fiercest historical clash—bragging rights between Hannover and Braunschweig run generations deep.',
  },
  {
    derbyName: 'Münchner Stadtderby',
    country: 'GER',
    clubAKeywords: ['1860', 'münchen 1860', 'munich 1860', 'münchen sechzig'],
    clubBKeywords: ['fc bayern münchen', 'fc bayern munchen', 'bayern munich', 'bavaria münchen', 'bavaria munchen', 'munich red', 'unterhaching'],
    descEn: 'Blue versus Red in Bavaria’s capital—a fiercely contested city rivalry.',
  },
  {
    derbyName: 'Frankenderby',
    country: 'GER',
    clubAKeywords: ['1. fc nürnberg', '1. fc nurnberg', 'franken nürnberg', 'franken nurnberg', 'nuremberg'],
    clubBKeywords: ['fürth', 'furth', 'greuther'],
    descEn: 'One of Germany’s oldest and most intense local derbies across Franconia.',
  },
  {
    derbyName: 'Leipziger Derby',
    country: 'GER',
    clubAKeywords: ['lok leipzig', 'lokomotive leipzig', 'leipzig lok'],
    clubBKeywords: ['chemie leipzig', 'leipzig chemie', 'rb leipzig', 'leipzig rasen', 'rasen leipzig'],
    descEn: 'Raw terrace intensity in Saxony—bragging rights in Leipzig are never given lightly.',
  },
  // England
  {
    derbyName: 'North London Derby',
    country: 'ENG',
    clubAKeywords: ['arsenal', 'north london red'],
    clubBKeywords: ['tottenham', 'spurs', 'north east london', 'north london white'],
    descEn: 'The ferocious North London Derby—supporters measure entire seasons by bragging rights across N5 and N17.',
  },
  {
    derbyName: 'Merseyside Derby',
    country: 'ENG',
    clubAKeywords: ['=liverpool', 'liverpool fc', 'liverpool red', 'merseyside red'],
    clubBKeywords: ['everton', 'liverpool blue', 'merseyside blue'],
    descEn: 'Separated by Stanley Park, the Merseyside Derby divides families and fills both ends with relentless noise.',
  },
  {
    derbyName: 'North West Derby',
    country: 'ENG',
    clubAKeywords: ['=liverpool', 'liverpool fc', 'liverpool red', 'merseyside red'],
    clubBKeywords: ['=manchester united', '=manchester united fc', 'man united', '=manchester red'],
    descEn: 'English football’s titanic rivalry between its two most decorated clubs.',
  },
  {
    derbyName: 'Manchester Derby',
    country: 'ENG',
    clubAKeywords: ['=manchester united', '=manchester united fc', 'man united', '=manchester red'],
    clubBKeywords: ['manchester city', 'man city', 'manchester blue'],
    descEn: 'Red versus Blue for supremacy across Manchester—high stakes, loud away ends, and zero margin for error.',
  },
  {
    derbyName: 'West London Derby',
    country: 'ENG',
    clubAKeywords: ['chelsea', 'west london blue'],
    clubBKeywords: ['fulham', 'brentford', 'qpr', 'queens park'],
    descEn: 'Local supremacy across West London where every point and chant carries extra bite.',
  },
  {
    derbyName: 'Tyne-Wear Derby',
    country: 'ENG',
    clubAKeywords: ['newcastle', 'tyneside'],
    clubBKeywords: ['sunderland', 'wearside'],
    descEn: 'North East football at fever pitch—an unforgettable derby atmosphere built on pure regional devotion.',
  },
  {
    derbyName: 'Second City Derby',
    country: 'ENG',
    clubAKeywords: ['aston villa', 'birmingham claret'],
    clubBKeywords: ['birmingham city', 'birmingham blue'],
    descEn: 'A bruising Midlands showdown for control of Birmingham.',
  },
  {
    derbyName: 'Steel City Derby',
    country: 'ENG',
    clubAKeywords: ['sheffield united', 'sheffield red'],
    clubBKeywords: ['sheffield wednesday', 'sheffield blue'],
    descEn: 'Two historic Yorkshire giants colliding in front of packed, bouncing stands.',
  },
  {
    derbyName: 'East Midlands Derby',
    country: 'ENG',
    clubAKeywords: ['nottingham forest', '=nottingham'],
    clubBKeywords: ['derby county', 'leicester'],
    descEn: 'A fierce East Midlands battle where local pride outweighs league position.',
  },
  // Spain
  {
    derbyName: 'El Clásico',
    country: 'ESP',
    clubAKeywords: ['real madrid', 'madrid blancos', 'madrid blanco', 'madrid white'],
    clubBKeywords: ['=barcelona', 'fc barcelona', 'barcelona rojo', 'catalunya fc'],
    descEn: 'The world’s most watched club rivalry—trophies, prestige, and history collide every single meeting.',
  },
  {
    derbyName: 'El Derbi Madrileño',
    country: 'ESP',
    clubAKeywords: ['atlético madrid', 'atletico madrid', 'madrid rojiblanco'],
    clubBKeywords: ['real madrid', 'madrid blancos', 'madrid blanco', 'madrid white'],
    descEn: 'A fierce Madrid capital battle of grit, pride, and city supremacy.',
  },
  {
    derbyName: 'El Gran Derbi',
    country: 'ESP',
    clubAKeywords: ['=sevilla', 'sevilla fc', 'sevilla rojo', 'sevilla rojiblanco'],
    clubBKeywords: ['real betis', 'betis', 'sevilla verde'],
    descEn: 'Seville splits cleanly down the middle in Spain’s most passionate city derby.',
  },
  {
    derbyName: 'Euskal Derbia',
    country: 'ESP',
    clubAKeywords: ['athletic club', 'athletic bilbao', '=bilbao'],
    clubBKeywords: ['real sociedad', '=san sebastián', '=san sebastian', 'donostia'],
    descEn: 'The proud Basque Country derby uniting fierce sporting rivalry with electric stadium culture.',
  },
  {
    derbyName: 'Derbi Barceloní',
    country: 'ESP',
    clubAKeywords: ['espanyol', 'barcelona azul', 'barcelona blue'],
    clubBKeywords: ['=barcelona', 'fc barcelona', 'catalunya fc'],
    descEn: 'A tense Catalan city derby where underdogs relish spoiling the giant’s season.',
  },
  // Italy
  {
    derbyName: 'Derby della Madonnina',
    country: 'ITA',
    clubAKeywords: ['ac milan', 'milano rossonero', 'lombardia red-black', 'milan (r)'],
    clubBKeywords: ['inter milan', 'internazionale', 'milano nerazzurro', 'lombardia blue-black', 'milan (b)'],
    descEn: 'Shared home, divided city—San Siro roars under choreographed curva displays and pyro heat.',
  },
  {
    derbyName: 'Derby della Capitale',
    country: 'ITA',
    clubAKeywords: ['as roma', 'roma giallorosso', 'capitale red-yellow'],
    clubBKeywords: ['lazio', 'roma biancoceleste', 'capitale sky'],
    descEn: 'Rome stops completely when Curva Sud and Curva Nord collide at Stadio Olimpico.',
  },
  {
    derbyName: "Derby d'Italia",
    country: 'ITA',
    clubAKeywords: ['juventus', 'torino bianconero', 'piemonte black-white'],
    clubBKeywords: ['inter milan', 'internazionale', 'milano nerazzurro', 'lombardia blue-black'],
    descEn: 'Italian football’s fierce northern clash between two historic title heavyweights.',
  },
  {
    derbyName: 'Derby della Mole',
    country: 'ITA',
    clubAKeywords: ['=torino', 'torino fc', 'torino granata', 'piemonte granata'],
    clubBKeywords: ['juventus', 'torino bianconero', 'piemonte black-white'],
    descEn: 'Turin’s proud historic city derby fought with relentless grit.',
  },
  {
    derbyName: 'Derby del Sole',
    country: 'ITA',
    clubAKeywords: ['napoli', 'campania blue'],
    clubBKeywords: ['as roma', 'roma giallorosso', 'capitale red-yellow', 'juventus', 'torino bianconero'],
    descEn: 'Passionate southern fire and volcanic stadium noise whenever these rivals meet.',
  },
  // France
  {
    derbyName: 'Le Classique',
    country: 'FRA',
    clubAKeywords: ['=paris', 'paris saint-germain', 'psg', 'paris blue'],
    clubBKeywords: ['=marseille', 'olympique de marseille', 'marseille sky-blue'],
    descEn: 'Paris versus Marseille—France’s fiercest cultural and sporting collision.',
  },
  {
    derbyName: 'Derby Rhône-Alpes',
    country: 'FRA',
    clubAKeywords: ['=lyon', 'olympique lyonnais'],
    clubBKeywords: ['saint-étienne', 'saint-etienne', '=marseille', 'olympique de marseille'],
    descEn: 'A thunderous French rivalry drenched in terrace banners, flares, and regional pride.',
  },
  // Netherlands
  {
    derbyName: 'De Klassieker',
    country: 'NED',
    clubAKeywords: ['ajax', 'amsterdam'],
    clubBKeywords: ['feyenoord', 'rotterdam'],
    descEn: 'Amsterdam against Rotterdam—Dutch football’s most intense and uncompromising derby.',
  },
  {
    derbyName: 'De Topper',
    country: 'NED',
    clubAKeywords: ['psv', 'eindhoven'],
    clubBKeywords: ['ajax', 'amsterdam'],
    descEn: 'A high-tempo Eredivisie clash that regularly swings the Dutch title race.',
  },
  {
    derbyName: 'Rotterdamse Derby',
    country: 'NED',
    clubAKeywords: ['feyenoord'],
    clubBKeywords: ['sparta rotterdam', 'excelsior'],
    descEn: 'Cross-city bragging rights in Rotterdam as De Kuip meets Het Kasteel and Woudestein.',
  },
  // Belgium
  {
    derbyName: 'De Topper (Belgium)',
    country: 'BEL',
    clubAKeywords: ['club brugge'],
    clubBKeywords: ['anderlecht'],
    descEn: 'Belgium’s historic heavyweight showdown between Bruges and Brussels for national supremacy.',
  },
  {
    derbyName: 'Brugse Derby',
    country: 'BEL',
    clubAKeywords: ['club brugge'],
    clubBKeywords: ['cercle brugge'],
    descEn: 'Two fierce neighbors sharing the Jan Breydelstadion in a heated West Flanders clash.',
  },
  {
    derbyName: 'Brusselse Derby',
    country: 'BEL',
    clubAKeywords: ['anderlecht'],
    clubBKeywords: ['union saint-gilloise', 'rwd molenbeek'],
    descEn: 'The battle for Brussels as historic giants collide with Union’s modern renaissance.',
  },
  {
    derbyName: 'Antwerp Derby',
    country: 'BEL',
    clubAKeywords: ['royal antwerp'],
    clubBKeywords: ['beerschot'],
    descEn: 'The oldest and fiercest city rivalry in Belgian football—Bosuil against Kiel.',
  },
  {
    derbyName: 'Le Clasico Belge',
    country: 'BEL',
    clubAKeywords: ['standard liège', 'standard liege'],
    clubBKeywords: ['anderlecht'],
    descEn: 'Wallonia versus Brussels—Sclessin erupts whenever Anderlecht come to town.',
  },
  // Portugal
  {
    derbyName: 'Derby de Lisboa',
    country: 'POR',
    clubAKeywords: ['s.l. benfica', 'sl benfica', '=benfica', 'lisboa vermelho', 'lisbon red'],
    clubBKeywords: ['sporting cp', 'sporting lisbon', 'lisboa verde', 'lisbon green'],
    descEn: 'Lisbon turns Red and Green as Portugal’s capital rivals battle for eternal supremacy.',
  },
  {
    derbyName: 'O Clássico',
    country: 'POR',
    clubAKeywords: ['fc porto', '=porto', 'porto azul', 'douro blue'],
    clubBKeywords: ['s.l. benfica', 'sl benfica', '=benfica', 'lisboa vermelho', 'lisbon red'],
    descEn: 'North versus South in Portugal’s defining title showdown.',
  },
  // Scotland
  {
    derbyName: 'Old Firm',
    country: 'SCO',
    clubAKeywords: ['=celtic', '=celtic fc', 'glasgow green'],
    clubBKeywords: ['=rangers', '=rangers fc', 'glasgow blue'],
    descEn: 'Glasgow’s legendary Old Firm—one of the loudest, most pressurized derbies in world football.',
  },
  // Argentina
  {
    derbyName: 'Superclásico',
    country: 'ARG',
    clubAKeywords: ['boca juniors', 'la boca', 'buenos aires blue-gold'],
    clubBKeywords: ['river plate', '=núñez', '=nunez', 'buenos aires red-white'],
    descEn: 'World football’s ultimate cauldron—Buenos Aires shakes from kick-off to final whistle.',
  },
  {
    derbyName: 'Clásico de Avellaneda',
    country: 'ARG',
    clubAKeywords: ['=ca independiente', '=independiente', 'avellaneda rojo', 'avellaneda red'],
    clubBKeywords: ['racing club', '=racing', 'avellaneda celeste', 'avellaneda sky'],
    descEn: 'Two stadiums separated by just 300 meters—pure Argentine neighborhood passion.',
  },
  // Brazil
  {
    derbyName: 'Fla-Flu',
    country: 'BRA',
    clubAKeywords: ['flamengo', 'rio red-black'],
    clubBKeywords: ['fluminense', 'rio tricolor'],
    descEn: 'Rio de Janeiro’s iconic Maracanã spectacle—flags, drums, and unforgettable drama.',
  },
  {
    derbyName: 'Derby Paulista',
    country: 'BRA',
    clubAKeywords: ['corinthians', 'sao paulo black'],
    clubBKeywords: ['palmeiras', 'sao paulo green'],
    descEn: 'São Paulo’s oldest heavyweight clash where every tackle ignites the terraces.',
  },
  // Ecuador
  {
    derbyName: 'Clásico del Astillero',
    country: 'ECU',
    clubAKeywords: ['barcelona sc', 'guayaquil amarilla'],
    clubBKeywords: ['emelec', 'cs emelec', 'guayaquil azul'],
    descEn: 'Guayaquil’s Immortal Clásico del Astillero—yellow against electric blue under roaring stands.',
  },
  {
    derbyName: 'Superclásico de Quito',
    country: 'ECU',
    clubAKeywords: ['ldu quito', 'liga de quito', 'quito blanca'],
    clubBKeywords: ['aucas', 'quito oro', 'el nacional', 'quito roja'],
    descEn: 'High-altitude passion in Quito—pride of the Ecuadorian capital is contested on every ball.',
  },
  // Turkey
  {
    derbyName: 'Intercontinental Derby',
    country: 'TUR',
    clubAKeywords: ['galatasaray', 'istanbul red-yellow'],
    clubBKeywords: ['fenerbahçe', 'fenerbahce', 'istanbul yellow-navy'],
    descEn: 'Europe meets Asia across the Bosphorus in one of football’s most deafening cauldrons.',
  },
  // Poland
  {
    derbyName: 'Derby Polski',
    country: 'POL',
    clubAKeywords: ['legia', 'warszawa wojskowi', 'warsaw'],
    clubBKeywords: ['lech poznań', 'lech poznan', 'poznań kolejorz', 'poznan kolejorz', 'wisła kraków', 'wisla krakow'],
    descEn: 'Thunderous Polish ultras culture, massive choreographies, and zero quarter asked or given.',
  },
  // Greece
  {
    derbyName: 'Derby of the Eternal Enemies',
    country: 'GRE',
    clubAKeywords: ['olympiacos', 'olympiakos', 'piraeus'],
    clubBKeywords: ['panathinaikos', 'athens green'],
    descEn: 'Athens and Piraeus collide in a fierce Mediterranean derby fueled by unyielding supporter loyalty.',
  },
  // Mexico
  {
    derbyName: 'El Súper Clásico',
    country: 'MEX',
    clubAKeywords: ['club américa', 'club america', 'américa'],
    clubBKeywords: ['chivas', 'guadalajara'],
    descEn: 'Mexico’s biggest football spectacle—two national institutions battling for pride.',
  },
  // USA & Canada
  {
    derbyName: 'El Tráfico',
    country: 'USA',
    clubAKeywords: ['lafc', 'los angeles fc', 'socal black-gold'],
    clubBKeywords: ['la galaxy', 'galaxy', 'los angeles galaxy'],
    descEn: 'Los Angeles ignites in MLS’s high-scoring, drama-soaked city derby.',
  },
  {
    derbyName: 'Canadian Classique',
    country: 'CAN',
    clubAKeywords: ['toronto'],
    clubBKeywords: ['montreal', 'montréal', 'vancouver'],
    descEn: 'The 401 Derby / Canadian Classique—national bragging rights and Voyageurs pride on the line.',
  },
  {
    derbyName: 'CPL Title Classic',
    country: 'CAN',
    clubAKeywords: ['forge fc'],
    clubBKeywords: ['cavalry fc'],
    descEn: 'The defining Canadian Premier League rivalry pits Hamilton steel against Calgary grit.',
  },
  {
    derbyName: '905 Derby',
    country: 'CAN',
    clubAKeywords: ['forge fc'],
    clubBKeywords: ['york united'],
    descEn: 'Greater Toronto area bragging rights are on the line whenever Forge meets York United.',
  },
  {
    derbyName: 'Al Classico',
    country: 'CAN',
    clubAKeywords: ['cavalry fc'],
    clubBKeywords: ['fc edmonton'],
    descEn: 'Alberta divides between Calgary and Edmonton in Canada’s fiercest provincial derby.',
  },
  {
    derbyName: 'Salish Sea Derby',
    country: 'CAN',
    clubAKeywords: ['pacific fc'],
    clubBKeywords: ['vancouver fc'],
    descEn: 'Vancouver Island meets the Lower Mainland in British Columbia’s coastal clash.',
  },
  {
    derbyName: 'Cascadia Cup Derby',
    country: 'USA',
    clubAKeywords: ['seattle sounders', 'sounders', 'vancouver whitecaps', 'vancouver white'],
    clubBKeywords: ['portland timbers', 'portland green', 'timbers'],
    descEn: 'The Pacific Northwest’s loudest supporter rivalry with towering tifos and electric away ends.',
  },
  // Japan
  {
    derbyName: 'Osaka Derby',
    country: 'JPN',
    clubAKeywords: ['gamba osaka'],
    clubBKeywords: ['cerezo osaka'],
    descEn: 'Synchronized supporter chants and stunning card choreographies define Osaka’s city showdown.',
  },
  {
    derbyName: 'Tokyo Derby',
    country: 'JPN',
    clubAKeywords: ['fc tokyo'],
    clubBKeywords: ['tokyo verdy', 'kawasaki', 'yokohama'],
    descEn: 'A vibrant Japanese capital clash driven by relentless supporter energy.',
  },
  // Chile
  {
    derbyName: 'Superclásico Chileno',
    country: 'CHI',
    clubAKeywords: ['colo-colo', 'colo colo'],
    clubBKeywords: ['universidad de chile'],
    descEn: 'Chile’s defining showdown between Los Albos and La U divides Santiago from Monumental to Nacional.',
  },
  {
    derbyName: 'Clásico Universitario',
    country: 'CHI',
    clubAKeywords: ['universidad de chile'],
    clubBKeywords: ['universidad católica', 'universidad catolica'],
    descEn: 'Decades of university pride and tactical intensity power Chile’s oldest classic.',
  },
  {
    derbyName: 'Clásico Porteño',
    country: 'CHI',
    clubAKeywords: ['everton de viña del mar', 'everton de vina del mar'],
    clubBKeywords: ['santiago wanderers'],
    descEn: 'A fierce coastal clash between Viña del Mar and Valparaíso.',
  },
  // Colombia
  {
    derbyName: 'Clásico Capitalino',
    country: 'COL',
    clubAKeywords: ['millonarios', 'bogotá azul', 'bogota azul'],
    clubBKeywords: ['santa fe', 'bogotá rojo', 'bogota rojo'],
    descEn: 'El Campín erupts in blue versus red whenever Bogotá’s historic giants meet.',
  },
  {
    derbyName: 'Clásico Paisa',
    country: 'COL',
    clubAKeywords: ['atlético nacional', 'atletico nacional', 'medellín verde', 'medellin verde'],
    clubBKeywords: ['independiente medellín', 'independiente medellin', 'medellín rojo', 'medellin rojo'],
    descEn: 'Medellín splits right down the middle in Colombia’s loudest city derby.',
  },
  {
    derbyName: 'Clásico Vallecaucano',
    country: 'COL',
    clubAKeywords: ['américa de cali', 'america de cali', 'cali rojo'],
    clubBKeywords: ['deportivo cali', 'cali verde'],
    descEn: 'Red versus green in Cali—passionate terraces and decades of trophy battles.',
  },
  {
    derbyName: 'Superclásico Colombiano',
    country: 'COL',
    clubAKeywords: ['atlético nacional', 'atletico nacional', 'medellín verde', 'medellin verde'],
    clubBKeywords: ['millonarios', 'bogotá azul', 'bogota azul'],
    descEn: 'Colombia’s marquee rivalry between its two most storied national champions.',
  },
  // Bolivia
  {
    derbyName: 'Clásico Paceño',
    country: 'BOL',
    clubAKeywords: ['club bolívar', 'club bolivar'],
    clubBKeywords: ['the strongest'],
    descEn: 'High-altitude passion at Hernando Siles as La Paz divides between Bolívar and El Tigre.',
  },
  {
    derbyName: 'Clásico Cruceño',
    country: 'BOL',
    clubAKeywords: ['oriente petrolero'],
    clubBKeywords: ['club blooming'],
    descEn: 'Santa Cruz roars in Bolivia’s fiercest lowland derby.',
  },
  {
    derbyName: 'Clásico Cochabambino',
    country: 'BOL',
    clubAKeywords: ['jorge wilstermann'],
    clubBKeywords: ['club aurora'],
    descEn: 'Cochabamba’s oldest rivalry sparks pride and fierce terrace atmosphere.',
  },
  // Peru
  {
    derbyName: 'Superclásico Peruano',
    country: 'PER',
    clubAKeywords: ['universitario de deportes'],
    clubBKeywords: ['alianza lima'],
    descEn: 'Peru’s titanic clash between La U and Alianza splits Lima in two.',
  },
  {
    derbyName: 'Clásico del Cusco',
    country: 'PER',
    clubAKeywords: ['cienciano'],
    clubBKeywords: ['cusco fc'],
    descEn: 'High-altitude city pride lights up Estadio Garcilaso in Cusco.',
  },
  // Paraguay
  {
    derbyName: 'Superclásico Paraguayo',
    country: 'PAR',
    clubAKeywords: ['club olimpia'],
    clubBKeywords: ['cerro porteño', 'cerro porteno'],
    descEn: 'Decades of dominance and thunderous Asunción crowds define Paraguay’s greatest rivalry.',
  },
  {
    derbyName: 'Clásico Blanco y Negro',
    country: 'PAR',
    clubAKeywords: ['club olimpia'],
    clubBKeywords: ['club libertad'],
    descEn: 'Two Asunción heavyweights collide for title control in Paraguay.',
  },
  // South Korea
  {
    derbyName: 'Super Match',
    country: 'KOR',
    clubAKeywords: ['fc seoul'],
    clubBKeywords: ['suwon samsung bluewings'],
    descEn: 'South Korea’s flagship rivalry packs stadiums with fierce noise and iconic tifos.',
  },
  {
    derbyName: 'Hyundai Derby',
    country: 'KOR',
    clubAKeywords: ['jeonbuk hyundai motors'],
    clubBKeywords: ['ulsan hd fc'],
    descEn: 'Modern K League titans clash in a high-stakes battle for Korean supremacy.',
  },
  {
    derbyName: 'Suwon Derby',
    country: 'KOR',
    clubAKeywords: ['suwon samsung bluewings'],
    clubBKeywords: ['suwon fc'],
    descEn: 'City bragging rights ignite across Suwon whenever Bluewings meet Suwon FC.',
  },
  // Indonesia
  {
    derbyName: 'El Clasico Indonesia',
    country: 'IDN',
    clubAKeywords: ['persija jakarta'],
    clubBKeywords: ['persib bandung'],
    descEn: 'One of Southeast Asia’s loudest rivalries pits Jakarta against Bandung.',
  },
  {
    derbyName: 'Derbi Jawa Timur',
    country: 'IDN',
    clubAKeywords: ['persebaya surabaya'],
    clubBKeywords: ['arema fc'],
    descEn: 'East Java stands still for this fierce regional clash between Surabaya and Malang.',
  },
  // India
  {
    derbyName: 'Kolkata Derby',
    country: 'IND',
    clubAKeywords: ['mohun bagan'],
    clubBKeywords: ['east bengal'],
    descEn: 'Over a century of heritage fills Salt Lake Stadium in India’s biggest football match.',
  },
  // Croatia
  {
    derbyName: 'Eternal Derby',
    country: 'CRO',
    clubAKeywords: ['dinamo zagreb'],
    clubBKeywords: ['hajduk split'],
    descEn: 'Zagreb meets Split in Croatia’s fierce clash of pride, pyro, and national titles.',
  },
  // Denmark
  {
    derbyName: 'New Firm Derby',
    country: 'DEN',
    clubAKeywords: ['fc copenhagen'],
    clubBKeywords: ['brøndby', 'brondby'],
    descEn: 'Copenhagen divides between Parken and Brøndby Stadion in Denmark’s fiercest derby.',
  },
  // Norway
  {
    derbyName: 'Eliteserien Classic',
    country: 'NOR',
    clubAKeywords: ['rosenborg'],
    clubBKeywords: ['molde'],
    descEn: 'Trondheim and Molde battle for Norwegian top-flight dominance.',
  },
  {
    derbyName: 'Bergen vs Oslo Classic',
    country: 'NOR',
    clubAKeywords: ['sk brann'],
    clubBKeywords: ['vålerenga', 'valerenga'],
    descEn: 'Passionate west-vs-east supporter culture lights up Brann Stadion and Intility Arena.',
  },
  // Sweden
  {
    derbyName: 'Tvillingderbyt',
    country: 'SWE',
    clubAKeywords: ['aik solna'],
    clubBKeywords: ['djurgårdens', 'djurgardens'],
    descEn: 'Stockholm’s twin clubs wage an electric battle of tifos, chants, and city pride.',
  },
  {
    derbyName: 'Stockholmsderby',
    country: 'SWE',
    clubAKeywords: ['hammarby'],
    clubBKeywords: ['djurgårdens', 'djurgardens'],
    descEn: 'Both ends shake at 3Arena when Södermalm meets Östermalm in Stockholm.',
  },
  {
    derbyName: 'Klassikermötet',
    country: 'SWE',
    clubAKeywords: ['malmö ff', 'malmo ff'],
    clubBKeywords: ['ifk göteborg', 'ifk goteborg'],
    descEn: 'Sweden’s two most storied champions clash in a timeless southern showdown.',
  },
  // Austria
  {
    derbyName: 'Wiener Derby',
    country: 'AUT',
    clubAKeywords: ['rapid wien', 'wien hütteldorf', 'wien hutteldorf'],
    clubBKeywords: ['austria wien', 'wien favoriten'],
    descEn: 'Green versus violet in Vienna—Europe’s most played city derby outside Britain.',
  },
  {
    derbyName: 'Linzer Derby',
    country: 'AUT',
    clubAKeywords: ['=lask', 'linz froschberg'],
    clubBKeywords: ['blau-weiß linz', 'blau-weiss linz', 'linz donaupark'],
    descEn: 'Steel-city intensity splits Linz between black-white and blue-white.',
  },
  // Switzerland
  {
    derbyName: 'Zürcher Derby',
    country: 'SUI',
    clubAKeywords: ['fc zürich', 'fc zurich', 'zürich letzigrund', 'zurich letzigrund'],
    clubBKeywords: ['grasshopper', 'zürich hardturm', 'zurich hardturm'],
    descEn: 'Both clubs share Letzigrund for Zürich’s fiery city clash.',
  },
  {
    derbyName: 'Swiss Klassiker',
    country: 'SUI',
    clubAKeywords: ['fc basel', 'basel st. jakob'],
    clubBKeywords: ['young boys', 'bern wankdorf'],
    descEn: 'Switzerland’s marquee heavyweight showdown between Basel and Bern.',
  },
  // Slovakia
  {
    derbyName: 'Tradičné Derby',
    country: 'SVK',
    clubAKeywords: ['slovan bratislava'],
    clubBKeywords: ['spartak trnava'],
    descEn: 'Slovakia’s fiercest historical clash pits Bratislava against neighboring Trnava.',
  },
  // Australia
  {
    derbyName: 'Melbourne Derby',
    country: 'AUS',
    clubAKeywords: ['melbourne victory', 'melbourne olympic park'],
    clubBKeywords: ['melbourne city', 'melbourne bundoora'],
    descEn: 'AAMI Park erupts in navy versus sky blue for Melbourne’s biggest night.',
  },
  {
    derbyName: 'Sydney Derby',
    country: 'AUS',
    clubAKeywords: ['=sydney fc', 'sydney moore park'],
    clubBKeywords: ['western sydney wanderers', 'western sydney parramatta'],
    descEn: 'Harbour City vs Western Sydney—electric tifos and relentless A-League noise.',
  },
  // Wales
  {
    derbyName: 'Cymru Title Clash',
    country: 'WAL',
    clubAKeywords: ['the new saints', 'croesoswallt'],
    clubBKeywords: ["connah's quay", 'connahs quay'],
    descEn: 'The defining modern rivalry at the summit of the Cymru Premier.',
  },
];

const matchesAnyKeyword = (name: string, keywords: string[]): boolean => {
  const lower = (name || '').toLowerCase().trim();
  if (!lower) return false;
  const simplified = simplifyClubName(lower);
  return keywords.some((kw) => {
    const k = kw.toLowerCase();
    if (k.startsWith('=')) {
      const exact = k.slice(1);
      return lower === exact;
    }
    return lower.includes(k) || simplified.includes(k);
  });
};

export function findIconicDerbyMatch(
  currentClub: Club,
  allClubs: Club[]
): { rival: Club; derbyName: string; descEn: string } | null {
  if (currentClub.isReserve || isReserveClub(currentClub.name)) {
    return null;
  }
  const country = (currentClub.country || 'GER').toUpperCase();
  const isCanadianMLS =
    country === 'USA' &&
    (CANADIAN_MLS_CLUB_IDS.includes(currentClub.id) ||
      CANADIAN_MLS_CLUB_IDS.includes(Number(currentClub.id)) ||
      /toronto|montr[eé]al|vancouver/i.test(currentClub.name || ''));

  for (const entry of ICONIC_DERBIES) {
    const countryMatches =
      entry.country === country ||
      (entry.country === 'CAN' && isCanadianMLS);
    if (!countryMatches) continue;

    const isA = matchesAnyKeyword(currentClub.name, entry.clubAKeywords);
    const isB = !isA && matchesAnyKeyword(currentClub.name, entry.clubBKeywords);
    if (!isA && !isB) continue;

    const targetKeywords = isA ? entry.clubBKeywords : entry.clubAKeywords;
    const pool = allClubs.filter(
      (c) =>
        c.id !== currentClub.id &&
        !c.isReserve &&
        !isReserveClub(c.name) &&
        ((c.country || 'GER').toUpperCase() === country ||
          (entry.country === 'CAN' && isCanadianMLS)) &&
        matchesAnyKeyword(c.name, targetKeywords)
    );
    if (pool.length === 0) continue;

    // Prefer same-tier rival first so league derby happens immediately, otherwise closest tier
    pool.sort((a, b) => {
      const distA = Math.abs((a.tier || 1) - (currentClub.tier || 1));
      const distB = Math.abs((b.tier || 1) - (currentClub.tier || 1));
      if (distA !== distB) return distA - distB;
      return (b.baseOvr || 70) - (a.baseOvr || 70);
    });

    const best = pool[0];
    if (best) {
      return {
        rival: best,
        derbyName: entry.derbyName,
        descEn: entry.descEn,
      };
    }
  }

  return null;
}

export function matchIconicDerbyBetweenClubs(
  clubAName?: string,
  clubBName?: string,
  country?: string
): { derbyName: string; descEn: string } | null {
  const a = (clubAName || '').trim();
  const b = (clubBName || '').trim();
  if (!a || !b) return null;
  const ctry = (country || '').toUpperCase();

  for (const entry of ICONIC_DERBIES) {
    if (ctry && entry.country !== ctry && !(entry.country === 'CAN' && ctry === 'USA')) {
      continue;
    }
    const pairAB =
      matchesAnyKeyword(a, entry.clubAKeywords) && matchesAnyKeyword(b, entry.clubBKeywords);
    const pairBA =
      matchesAnyKeyword(a, entry.clubBKeywords) && matchesAnyKeyword(b, entry.clubAKeywords);
    if (pairAB || pairBA) {
      return { derbyName: entry.derbyName, descEn: entry.descEn };
    }
  }
  return null;
}

export function resolveDerbyName(
  clubName?: string,
  rivalName?: string,
  country?: string,
  storedDerbyName?: string
): string {
  if (storedDerbyName && storedDerbyName.trim().length > 0) {
    return storedDerbyName.trim();
  }
  const a = (clubName || '').trim();
  const b = (rivalName || '').trim();
  const ctry = (country || 'GER').toUpperCase();

  const iconic = matchIconicDerbyBetweenClubs(a, b, ctry);
  if (iconic) {
    return iconic.derbyName;
  }

  if (
    (/toronto|montr[eé]al|vancouver/i.test(a) && /toronto|montr[eé]al|vancouver/i.test(b)) ||
    ctry === 'CAN'
  ) {
    return 'Canadian Classique';
  }

  // Country-flavored regional derby title fallback
  if (ctry === 'GER' || ctry === 'AUT' || ctry === 'SUI') return 'Regional Derby';
  if (ctry === 'ESP' || ctry === 'ARG' || ctry === 'ECU' || ctry === 'COL' || ctry === 'MEX' || ctry === 'URU' || ctry === 'CHI') {
    return 'El Clásico Regional';
  }
  if (ctry === 'ITA') return 'Derby Regionale';
  if (ctry === 'FRA') return 'Le Derby Régional';
  if (ctry === 'BRA' || ctry === 'POR') return 'Clássico Regional';
  return 'Local Derby';
}

export interface RivalryStorySummary {
  derbyName: string;
  rivalryTitle: string;
  streakText: string;
  tone: 'dominant' | 'even' | 'nemesis' | 'curse_breaker';
  totalMatches: number;
  recentResults: ('W' | 'D' | 'L')[];
  lastMeetingText: string | null;
}

export function computeRivalryStory(
  rival: Partial<RivalState> | null | undefined,
  clubName?: string,
  country?: string,
  currentYear?: number
): RivalryStorySummary {
  const wins = rival?.wins || 0;
  const draws = rival?.draws || 0;
  const losses = rival?.losses || 0;
  const totalMatches = wins + draws + losses;
  const recentResults = Array.isArray(rival?.recentResults) ? rival.recentResults.slice(-5) : [];
  const streakType = rival?.currentStreakType;
  const streakCount = rival?.currentStreakCount || 0;
  const derbyName = resolveDerbyName(clubName, rival?.name, country, rival?.derbyName);

  // Count trailing unbeaten run from recentResults
  let unbeatenRun = 0;
  for (let i = recentResults.length - 1; i >= 0; i--) {
    if (recentResults[i] === 'W' || recentResults[i] === 'D') unbeatenRun++;
    else break;
  }

  let winlessRun = 0;
  for (let i = recentResults.length - 1; i >= 0; i--) {
    if (recentResults[i] === 'L' || recentResults[i] === 'D') winlessRun++;
    else break;
  }

  let rivalryTitle = 'Fresh Rivalry';
  let tone: RivalryStorySummary['tone'] = 'even';

  if (rival?.curseBrokenYear && currentYear && rival.curseBrokenYear === currentYear) {
    rivalryTitle = 'Curse Breaker';
    tone = 'curse_breaker';
  } else if (streakType === 'W' && streakCount >= 3) {
    rivalryTitle = 'Derby King';
    tone = 'dominant';
  } else if (streakType === 'L' && streakCount >= 3) {
    rivalryTitle = 'Historical Nemesis';
    tone = 'nemesis';
  } else if (totalMatches >= 6 && wins / totalMatches >= 0.65) {
    rivalryTitle = 'City Dominator';
    tone = 'dominant';
  } else if (totalMatches >= 6 && losses / totalMatches >= 0.6) {
    rivalryTitle = 'Historical Nemesis';
    tone = 'nemesis';
  } else if (streakType === 'L' && streakCount === 2) {
    rivalryTitle = 'Awakening Nemesis';
    tone = 'nemesis';
  } else if (unbeatenRun >= 4) {
    rivalryTitle = 'Derby Fortress';
    tone = 'dominant';
  } else if (totalMatches >= 2 && wins > losses) {
    rivalryTitle = 'Upper Hand';
    tone = 'dominant';
  } else if (totalMatches >= 2 && losses > wins) {
    rivalryTitle = 'Chasing Revenge';
    tone = 'nemesis';
  } else if (totalMatches > 0) {
    rivalryTitle = 'Fierce Parity';
    tone = 'even';
  }

  let streakText = 'First clash ahead';
  if (streakType === 'W' && streakCount >= 2) {
    streakText = `${streakCount}-Match Win Streak`;
  } else if (streakType === 'L' && streakCount >= 2) {
    streakText = `${streakCount}-Match Losing Streak`;
  } else if (unbeatenRun >= 3) {
    streakText = `${unbeatenRun} Unbeaten in Derbies`;
  } else if (winlessRun >= 3) {
    streakText = `${winlessRun} Without a Derby Win`;
  } else if (totalMatches > 0) {
    streakText = `H2H ${wins}W–${draws}D–${losses}L`;
  }

  const lastMeetingText =
    rival?.lastMeetingScore && rival?.lastMeetingResult
      ? `Last meeting: ${rival.lastMeetingScore} (${rival.lastMeetingResult}${rival.lastMeetingYear ? ` · ${rival.lastMeetingYear}` : ''})`
      : null;

  return {
    derbyName,
    rivalryTitle,
    streakText,
    tone,
    totalMatches,
    recentResults,
    lastMeetingText,
  };
}

export function recordDerbyOutcome(
  rival: RivalState,
  outcome: {
    result: 'W' | 'D' | 'L';
    userGoals?: number;
    oppGoals?: number;
    year: number;
  }
): { updated: RivalState; brokeNemesisCurse: boolean } {
  const prevType = rival.currentStreakType;
  const prevCount = rival.currentStreakCount || 0;
  const brokeNemesisCurse =
    outcome.result === 'W' && prevType === 'L' && prevCount >= 3;

  const nextStreakCount = prevType === outcome.result ? prevCount + 1 : 1;
  const nextBestWinStreak =
    outcome.result === 'W'
      ? Math.max(rival.bestWinStreak || 0, nextStreakCount)
      : rival.bestWinStreak || 0;

  const prevRecent = Array.isArray(rival.recentResults) ? rival.recentResults : [];
  const nextRecent = [...prevRecent, outcome.result].slice(-5);

  const scoreStr =
    typeof outcome.userGoals === 'number' && typeof outcome.oppGoals === 'number'
      ? `${outcome.userGoals}–${outcome.oppGoals}`
      : rival.lastMeetingScore;

  return {
    updated: {
      ...rival,
      wins: rival.wins + (outcome.result === 'W' ? 1 : 0),
      draws: rival.draws + (outcome.result === 'D' ? 1 : 0),
      losses: rival.losses + (outcome.result === 'L' ? 1 : 0),
      recentResults: nextRecent,
      currentStreakType: outcome.result,
      currentStreakCount: nextStreakCount,
      bestWinStreak: nextBestWinStreak,
      lastMeetingScore: scoreStr,
      lastMeetingResult: outcome.result,
      lastMeetingYear: outcome.year,
      curseBrokenYear: brokeNemesisCurse ? outcome.year : rival.curseBrokenYear,
    },
    brokeNemesisCurse,
  };
}

export function isFixtureAgainstRival(
  fixture: { opponentId?: number; opponentName?: string } | null | undefined,
  rival: { id?: number; name?: string } | null | undefined
): boolean {
  if (!fixture || !rival) return false;
  if (rival.id != null && fixture.opponentId != null && Number(fixture.opponentId) === Number(rival.id)) {
    return true;
  }
  const fName = (fixture.opponentName || '').trim().toLowerCase();
  const rName = (rival.name || '').trim().toLowerCase();
  if (!fName || !rName) return false;
  return fName === rName || simplifyClubName(fName) === simplifyClubName(rName);
}

/**
 * Computes a strong, tier-aware derby attendance surge—especially dramatic in lower leagues
 * where a half-empty municipal ground turns into a packed derby cauldron.
 */
export function computeDerbyAttendanceBoost(params: {
  tier: number;
  baseAttendance: number;
  stadiumCapacity: number;
}): { boostedAttendance: number; boostPct: number } {
  const cap = Math.max(100, Math.round(params.stadiumCapacity || 5000));
  const base = Math.max(25, Math.min(cap, Math.round(params.baseAttendance || cap * 0.5)));
  const tier = Math.max(1, Math.round(params.tier || 1));

  // Lower leagues experience a massive relative surge on derby day; top-flight derbies push near sellout
  const multiplier =
    tier >= 5
      ? 1.72
      : tier === 4
      ? 1.58
      : tier === 3
      ? 1.44
      : tier === 2
      ? 1.28
      : 1.16;

  // Also ensure a minimum derby fill floor so small lower-league grounds visibly pack out
  const minFillFloor =
    tier >= 4 ? 0.78 : tier === 3 ? 0.84 : tier === 2 ? 0.89 : 0.94;

  const multiplied = Math.round(base * multiplier);
  const floorVal = Math.round(cap * minFillFloor);
  const boostedAttendance = Math.min(cap, Math.max(base, multiplied, floorVal));
  const boostPct = base > 0 ? Math.max(0, Math.round(((boostedAttendance - base) / base) * 100)) : 0;

  return { boostedAttendance, boostPct };
}

/**
 * Arranges the 17 division opponents deterministically per season year so that
 * the club's active arch-rival fixture always lands cleanly in the mid-half window
 * (MD 4–14 and MD 21–31) instead of MD 1 (button press) or MD 17/34 (halfway/Decision Day transition).
 */
export function arrangeDivisionFixtureOrder<T extends { id?: number; name: string }>(
  opponents: T[],
  userClubName: string,
  _country: string,
  rival: { id?: number; name?: string } | null | undefined,
  year: number
): T[] {
  if (!Array.isArray(opponents) || opponents.length <= 4) {
    return opponents.slice();
  }
  const len = opponents.length;
  // Deterministic Fisher-Yates shuffle seeded by year + club name
  let seed = (Math.abs(Math.round(year || 2026)) * 2654435761) >>> 0;
  for (let i = 0; i < userClubName.length; i++) {
    seed = ((seed * 31) ^ userClubName.charCodeAt(i)) >>> 0;
  }
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const ordered = opponents.slice();
  for (let i = len - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  }

  const isArchRivalOpp = (opp: T): boolean =>
    isFixtureAgainstRival({ opponentId: opp.id, opponentName: opp.name }, rival);

  // Ensure the active arch-rival fixture lands in the sweet-spot middle window [3 .. len-4]
  // (e.g., for 17 opponents: idx 3..13 => MD 4..14 in 1st half, MD 21..31 in 2nd half)
  const minSlot = Math.min(3, len - 1);
  const maxSlot = Math.max(minSlot, len - 4);
  for (let i = 0; i < len; i++) {
    if (!isArchRivalOpp(ordered[i])) continue;
    if (i >= minSlot && i <= maxSlot) continue;
    let swapIdx = -1;
    const preferredCenter = Math.min(
      maxSlot,
      Math.max(minSlot, 5 + (Math.abs(year + i) % Math.max(1, maxSlot - minSlot - 1)))
    );
    for (let offset = 0; offset <= maxSlot - minSlot; offset++) {
      const candidate = minSlot + ((preferredCenter - minSlot + offset) % (maxSlot - minSlot + 1));
      if (!isArchRivalOpp(ordered[candidate])) {
        swapIdx = candidate;
        break;
      }
    }
    if (swapIdx >= 0) {
      [ordered[i], ordered[swapIdx]] = [ordered[swapIdx], ordered[i]];
    }
  }

  return ordered;
}

export const RIVAL_DRIFT_SEASONS_THRESHOLD = 3;

export interface OrganicRivalryEvolutionResult {
  updatedRival: RivalState;
  forgedNewRival: boolean;
  previousRivalName?: string;
  forgeReason?: string;
}

/**
 * Tracks seasons spent apart from the active arch rival and organically forges a new
 * arch rival from close same-tier competitors after 3+ consecutive seasons in different divisions.
 */
export function evaluateOrganicRivalryEvolution(params: {
  userClub: Club;
  currentRival: RivalState;
  rivalIsPaused: boolean;
  nextTier: number;
  userFinalPos: number;
  divisionTablePeers?: Array<{ id?: number; name: string; pos: number; ovr?: number; pts?: number }>;
  allClubs: Club[];
  livingTiers?: Record<string | number, number>;
  completedYear: number;
}): OrganicRivalryEvolutionResult {
  const {
    userClub,
    currentRival,
    rivalIsPaused,
    nextTier,
    userFinalPos,
    divisionTablePeers = [],
    allClubs,
    livingTiers,
    completedYear,
  } = params;

  const country = (userClub.country || 'GER').toUpperCase();

  const resolveClubActiveTier = (club: Club): number => {
    const low = (club.name || '').toLowerCase().trim();
    const clubCtry = (club.country || country).toUpperCase();
    return (
      (club.id != null ? livingTiers?.[club.id] : undefined) ??
      livingTiers?.[`${clubCtry}_${low}`] ??
      livingTiers?.[low] ??
      club.tier
    );
  };

  // Shared a division this season -> reset separation counter cleanly
  if (!rivalIsPaused) {
    return {
      updatedRival: { ...currentRival, seasonsApart: 0 },
      forgedNewRival: false,
    };
  }

  // Check if current arch rival is reuniting with the user in nextTier next season
  const rivalLower = (currentRival.name || '').toLowerCase().trim();
  const currentRivalClub = allClubs.find(
    (c) =>
      c.id === currentRival.id ||
      (rivalLower && (c.name || '').toLowerCase().trim() === rivalLower)
  );
  const rivalNextTier = currentRivalClub ? resolveClubActiveTier(currentRivalClub) : undefined;
  if (rivalNextTier === nextTier) {
    return {
      updatedRival: { ...currentRival, seasonsApart: 0 },
      forgedNewRival: false,
    };
  }

  const nextSeasonsApart = (currentRival.seasonsApart || 0) + 1;
  if (nextSeasonsApart < RIVAL_DRIFT_SEASONS_THRESHOLD) {
    return {
      updatedRival: { ...currentRival, seasonsApart: nextSeasonsApart },
      forgedNewRival: false,
    };
  }

  // 3+ seasons apart and still in different divisions: find closest same-tier competitor in nextTier
  const isReserveLike = (c: Club): boolean =>
    Boolean(c.isReserve) || /\b(ii|iii|u21|u23|b|reserves)\s*$/i.test(c.name || '');

  const sameCountryNextTier = allClubs.filter(
    (c) =>
      c.id !== userClub.id &&
      c.id !== currentRival.id &&
      (c.country || 'GER').toUpperCase() === country &&
      resolveClubActiveTier(c) === nextTier
  );
  const nonReservePool = sameCountryNextTier.filter((c) => !isReserveLike(c));
  const candidates = nonReservePool.length > 0 ? nonReservePool : sameCountryNextTier;

  if (candidates.length === 0) {
    return {
      updatedRival: { ...currentRival, seasonsApart: nextSeasonsApart },
      forgedNewRival: false,
    };
  }

  // Build quick lookup from final division table positions (if user stayed in same tier)
  const peerById = new Map<number, { pos: number; pts?: number }>();
  const peerByName = new Map<string, { pos: number; pts?: number }>();
  for (const p of divisionTablePeers) {
    if (p.id != null) peerById.set(Number(p.id), { pos: p.pos, pts: p.pts });
    if (p.name) peerByName.set(p.name.toLowerCase().trim(), { pos: p.pos, pts: p.pts });
  }

  // Priority 1: Real-world iconic derby partner sharing nextTier
  const iconicCandidates = candidates
    .map((club) => ({
      club,
      iconic: matchIconicDerbyBetweenClubs(userClub.name, club.name, country),
    }))
    .filter((entry): entry is { club: Club; iconic: { derbyName: string; descEn: string } } => Boolean(entry.iconic));

  let chosenClub: Club;
  let derbyName: string;
  let descEn: string;
  let forgeReason: string;

  if (iconicCandidates.length > 0) {
    iconicCandidates.sort((a, b) => {
      const ovrDistA = Math.abs((a.club.baseOvr || 70) - (userClub.baseOvr || 70));
      const ovrDistB = Math.abs((b.club.baseOvr || 70) - (userClub.baseOvr || 70));
      return ovrDistA - ovrDistB;
    });
    const pick = iconicCandidates[0];
    chosenClub = pick.club;
    derbyName = pick.iconic.derbyName;
    descEn = pick.iconic.descEn;
    forgeReason = `After ${nextSeasonsApart} seasons apart from ${currentRival.name}, ${chosenClub.name} emerged as your defining ${derbyName} arch rival.`;
  } else {
    // Priority 2: Closest competitive table & OVR competitor in nextTier
    const scored = candidates.map((club) => {
      const peer =
        peerById.get(Number(club.id)) ||
        peerByName.get((club.name || '').toLowerCase().trim());
      const posGap = peer ? Math.abs(peer.pos - userFinalPos) : 6;
      const ovrGap = Math.abs((club.baseOvr || 70) - (userClub.baseOvr || 70));
      const titleBattleBonus =
        peer && userFinalPos <= 4 && peer.pos <= 4 ? 14 : 0;
      const closeTableBonus = peer ? Math.max(0, 12 - posGap * 3) : 0;
      const closeOvrBonus = Math.max(0, 12 - ovrGap * 1.4);
      const score = titleBattleBonus + closeTableBonus + closeOvrBonus;
      return { club, peer, score };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.club.baseOvr || 70) - (a.club.baseOvr || 70);
    });

    const best = scored[0];
    chosenClub = best.club;
    const isTopFlightTitleClash =
      nextTier === 1 && userFinalPos <= 3 && (best.peer ? best.peer.pos <= 4 : (chosenClub.baseOvr || 70) >= (userClub.baseOvr || 70) - 4);
    const isPromotionClash =
      nextTier >= 2 && userFinalPos <= 6 && (best.peer ? best.peer.pos <= 6 : true);

    derbyName = isTopFlightTitleClash
      ? 'Title Rivalry'
      : isPromotionClash
      ? 'Promotion Rivalry'
      : resolveDerbyName(userClub.name, chosenClub.name, country);
    descEn = isTopFlightTitleClash
      ? `Forged through relentless top-of-the-table clashes with ${chosenClub.name} after ${currentRival.name} drifted into another division.`
      : isPromotionClash
      ? `Born out of heated promotion-race duels against ${chosenClub.name} while ${currentRival.name} remained in another tier.`
      : `A fierce new division rivalry forged against close competitors ${chosenClub.name} after ${nextSeasonsApart} seasons apart from ${currentRival.name}.`;
    forgeReason = `After ${nextSeasonsApart} seasons apart from ${currentRival.name}, close division battles forged a new arch rivalry with ${chosenClub.name}.`;
  }

  return {
    updatedRival: {
      id: chosenClub.id,
      name: chosenClub.name,
      wins: 0,
      draws: 0,
      losses: 0,
      derbyName,
      recentResults: [],
      currentStreakCount: 0,
      bestWinStreak: 0,
      seasonsApart: 0,
      forgedYear: completedYear,
      descEn,
      descDe: descEn,
    },
    forgedNewRival: true,
    previousRivalName: currentRival.name,
    forgeReason,
  };
}

/**
 * Slowed inline live-sim cadence for derby matchdays:
 * 1.50s spotlight in 1X mode and 1.15s in 2X mode (unmistakable 1.0–1.5s beat, always skippable).
 */
export function getLiveSimStepDurationMs(params: {
  isDerby: boolean;
  isFastMode: boolean;
}): number {
  if (params.isDerby) {
    return params.isFastMode ? 1150 : 1500;
  }
  return params.isFastMode ? 42 : 105;
}
