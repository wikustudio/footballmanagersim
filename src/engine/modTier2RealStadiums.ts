/**
 * Exact club-ID -> real-world stadium name registry for Real-Name Mod Tier 1 & Tier 2 clubs
 * that are not already covered by KNOWN_CLUB_STADIUMS or ICONIC_CLUB_STADIUMS.
 *
 * Strict guarantees:
 * - Only consulted when Real-Name Mod is active (`overrideModActive || isRealModActiveFlag()`).
 * - Matched strictly by exact `club.id` AND matching `club.country` so zero cross-club,
 *   arch-rival, reserve, or base-mode substring collisions can ever occur.
 * - Bundled into the `stadium-data` leaf chunk (`vite.config.ts`) so it adds 0 bytes to `index-*.js`.
 */

export interface ModRealStadiumEntry {
  country: string;
  stadium: string;
}

export const MOD_TIER2_REAL_STADIUMS: Readonly<Record<number, ModRealStadiumEntry>> = {
  // === ARG (17) ===
  1919: { country: 'ARG', stadium: 'Estadio Feliciano Gambarte' },
  1920: { country: 'ARG', stadium: 'Estadio José Dellagiovanna' },
  1921: { country: 'ARG', stadium: 'Estadio Ciudad de Vicente López' },
  1922: { country: 'ARG', stadium: 'Estadio Claudio Chiqui Tapia' },
  1923: { country: 'ARG', stadium: 'Estadio 15 de Abril' },
  1924: { country: 'ARG', stadium: 'Estadio Presidente Perón (Córdoba)' },
  1925: { country: 'ARG', stadium: 'Estadio Eva Perón' },
  1927: { country: 'ARG', stadium: 'Estadio Guillermo Laza' },
  1928: { country: 'ARG', stadium: 'Estadio Bautista Gargantini' },
  1929: { country: 'ARG', stadium: 'Estadio La Ciudadela' },
  1930: { country: 'ARG', stadium: 'Estadio Centenario Ciudad de Quilmes' },
  1931: { country: 'ARG', stadium: 'Estadio Arquitecto Ricardo Etcheverri' },
  1932: { country: 'ARG', stadium: 'Estadio Ingeniero Hilario Sánchez' },
  1933: { country: 'ARG', stadium: 'Estadio 23 de Agosto' },
  1934: { country: 'ARG', stadium: 'Estadio de Chacarita Juniors' },
  1935: { country: 'ARG', stadium: 'Estadio República de Mataderos' },
  1936: { country: 'ARG', stadium: 'Estadio Presbítero Bartolomé Grella' },

  // === BEL (14) ===
  3919: { country: 'BEL', stadium: 'Kehrwegstadion' },
  3920: { country: 'BEL', stadium: 'Soevereinstadion' },
  3921: { country: 'BEL', stadium: 'Freethiel Stadion' },
  3922: { country: 'BEL', stadium: 'Stade du Tivoli' },
  3923: { country: 'BEL', stadium: 'Gemeentelijk Sportstadion' },
  3924: { country: 'BEL', stadium: 'Stade de Rocourt' },
  3925: { country: 'BEL', stadium: 'Herman Vanderpoortenstadion' },
  3926: { country: 'BEL', stadium: 'Daknamstadion' },
  3927: { country: 'BEL', stadium: 'Stade du Pairay' },
  3928: { country: 'BEL', stadium: 'Stade Robert Urbain' },
  3929: { country: 'BEL', stadium: 'Dakota Arena' },
  3930: { country: 'BEL', stadium: 'Diaz Arena' },
  3931: { country: 'BEL', stadium: 'Stade Yvan Georges' },
  3932: { country: 'BEL', stadium: 'Armand Melis Stadion' },

  // === BRA (15) ===
  1419: { country: 'BRA', stadium: 'Estádio da Serrinha' },
  1420: { country: 'BRA', stadium: 'Estádio Alfredo Jaconi' },
  1424: { country: 'BRA', stadium: 'Estádio Antônio Accioly' },
  1425: { country: 'BRA', stadium: 'Estádio Onésio Brasileiro Alvarenga' },
  1426: { country: 'BRA', stadium: 'Estádio Heriberto Hülse' },
  1427: { country: 'BRA', stadium: 'Estádio Brinco de Ouro' },
  1428: { country: 'BRA', stadium: 'Estádio Moisés Lucarelli' },
  1429: { country: 'BRA', stadium: 'Estádio Rei Pelé' },
  1430: { country: 'BRA', stadium: 'Estádio da Ressacada' },
  1431: { country: 'BRA', stadium: 'Arena Condá' },
  1432: { country: 'BRA', stadium: 'Estádio Novelli Júnior' },
  1433: { country: 'BRA', stadium: 'Estádio José Maria de Campos Maia' },
  1434: { country: 'BRA', stadium: 'Estádio Jorge Ismael de Biasi' },
  1435: { country: 'BRA', stadium: 'Estádio Castelão (São Luís)' },
  1436: { country: 'BRA', stadium: 'Estádio Antônio Guimarães de Almeida' },

  // === DEN (17) ===
  2519: { country: 'DEN', stadium: 'Secma Ground' },
  2520: { country: 'DEN', stadium: 'Østerbro Stadion' },
  2521: { country: 'DEN', stadium: 'Capelli Sport Stadion' },
  2522: { country: 'DEN', stadium: 'Nord Energi Arena' },
  2523: { country: 'DEN', stadium: 'DS Arena' },
  2525: { country: 'DEN', stadium: 'Tintshop Park' },
  2526: { country: 'DEN', stadium: 'Sundby Idrætspark' },
  2527: { country: 'DEN', stadium: 'Hancock Arena' },
  2528: { country: 'DEN', stadium: 'Riisvangen Stadion' },
  2529: { country: 'DEN', stadium: 'Brabrand Stadion' },
  2530: { country: 'DEN', stadium: 'Middelfart Stadion' },
  2531: { country: 'DEN', stadium: 'Lollands Bank Park' },
  2532: { country: 'DEN', stadium: 'Valby Idrætspark' },
  2533: { country: 'DEN', stadium: 'Sparekassen Thy Arena' },
  2534: { country: 'DEN', stadium: 'Holstebro Idrætspark' },
  2535: { country: 'DEN', stadium: 'Gladsaxe Stadion' },
  2536: { country: 'DEN', stadium: 'Frederiksberg Idrætspark' },

  // === ECU (14) ===
  868: { country: 'ECU', stadium: 'Estadio Alejandro Ponce Noboa' },
  869: { country: 'ECU', stadium: 'Estadio Olímpico Atahualpa' },
  870: { country: 'ECU', stadium: 'Estadio Olímpico de Ibarra' },
  873: { country: 'ECU', stadium: 'Estadio Ciudad de Pelileo' },
  874: { country: 'ECU', stadium: 'Estadio Municipal de Atuntaqui' },
  875: { country: 'ECU', stadium: 'Estadio Olímpico de Ibarra' },
  876: { country: 'ECU', stadium: 'Estadio Folke Anderson' },
  878: { country: 'ECU', stadium: 'Estadio Modelo Alberto Spencer' },
  879: { country: 'ECU', stadium: 'Estadio Reales Tamarindos' },
  881: { country: 'ECU', stadium: 'Estadio Olímpico Atahualpa' },
  882: { country: 'ECU', stadium: 'Estadio 14 de Junio' },
  883: { country: 'ECU', stadium: 'Estadio 9 de Mayo' },
  884: { country: 'ECU', stadium: 'Estadio Alejandro Ponce Noboa' },
  885: { country: 'ECU', stadium: 'Estadio 7 de Octubre' },

  // === ENG (2) ===
  706: { country: 'ENG', stadium: 'Tottenham Hotspur Stadium' },
  768: { country: 'ENG', stadium: 'Cardiff City Stadium' },

  // === ESP (5) ===
  510: { country: 'ESP', stadium: 'Estadi Montilivi' },
  522: { country: 'ESP', stadium: 'UD Almería Stadium' },
  526: { country: 'ESP', stadium: 'Estadio Nuevo Los Cármenes' },
  531: { country: 'ESP', stadium: 'Estadio Carlos Belmonte' },
  533: { country: 'ESP', stadium: 'Estadio El Plantío' },

  // === FRA (10) ===
  422: { country: 'FRA', stadium: 'Stade Gabriel-Montpied' },
  423: { country: 'FRA', stadium: 'Stade de Roudourou' },
  424: { country: 'FRA', stadium: 'Stade de l\'Aube' },
  428: { country: 'FRA', stadium: 'Stade de la Licorne' },
  429: { country: 'FRA', stadium: 'Stade Paul-Lignon' },
  430: { country: 'FRA', stadium: 'Stade des Alpes' },
  431: { country: 'FRA', stadium: 'Stade Francis Le Basser' },
  432: { country: 'FRA', stadium: 'Nouste Camp' },
  433: { country: 'FRA', stadium: 'Stade Marcel-Tribut' },
  436: { country: 'FRA', stadium: 'Stade Bauer' },

  // === ITA (11) ===
  918: { country: 'ITA', stadium: 'Stadio Carlo Castellani' },
  924: { country: 'ITA', stadium: 'Stadio Giovanni Zini' },
  926: { country: 'ITA', stadium: 'Stadio Mario Rigamonti' },
  927: { country: 'ITA', stadium: 'Arena Garibaldi' },
  928: { country: 'ITA', stadium: 'Stadio Nicola Ceravolo' },
  929: { country: 'ITA', stadium: 'Stadio Alberto Picco' },
  930: { country: 'ITA', stadium: 'Stadio Alberto Braglia' },
  931: { country: 'ITA', stadium: 'Stadio Benito Stirpe' },
  932: { country: 'ITA', stadium: 'Stadio Dino Manuzzi' },
  934: { country: 'ITA', stadium: 'Stadio Romeo Menti' },
  935: { country: 'ITA', stadium: 'Stadio Danilo Martelli' },

  // === NED (8) ===
  3812: { country: 'NED', stadium: 'Fortuna Sittard Stadion' },
  3819: { country: 'NED', stadium: 'Van Donge & De Roo Stadion' },
  3822: { country: 'NED', stadium: 'Bingoal Stadion' },
  3825: { country: 'NED', stadium: 'Parkstad Limburg Stadion' },
  3828: { country: 'NED', stadium: 'Covebo Stadion - De Koel' },
  3829: { country: 'NED', stadium: 'De Geusselt' },
  3830: { country: 'NED', stadium: 'GS Staalwerken Stadion' },
  3834: { country: 'NED', stadium: 'Frans Heesen Stadion' },

  // === NOR (17) ===
  2619: { country: 'NOR', stadium: 'Fosshaugane Campus' },
  2620: { country: 'NOR', stadium: 'Gjemselund Stadion' },
  2621: { country: 'NOR', stadium: 'Sparebanken Sør Arena' },
  2622: { country: 'NOR', stadium: 'EXTRA Arena' },
  2623: { country: 'NOR', stadium: 'Consto Arena' },
  2624: { country: 'NOR', stadium: 'NAMMO Stadion' },
  2625: { country: 'NOR', stadium: 'Bryne Stadion' },
  2626: { country: 'NOR', stadium: 'Melløs Stadion' },
  2627: { country: 'NOR', stadium: 'Øster Hus Arena' },
  2628: { country: 'NOR', stadium: 'Åsane Arena' },
  2630: { country: 'NOR', stadium: 'Idrettsparken (Egersund)' },
  2631: { country: 'NOR', stadium: 'TOBB Arena Levanger' },
  2632: { country: 'NOR', stadium: 'Høddvoll Stadion' },
  2633: { country: 'NOR', stadium: 'Nordre Åsen' },
  2634: { country: 'NOR', stadium: 'Optime Arena' },
  2635: { country: 'NOR', stadium: 'Haugesund Sparebank Arena' },
  2636: { country: 'NOR', stadium: 'TUIL Arena' },

  // === POL (14) ===
  1522: { country: 'POL', stadium: 'Stadion Miejski przy ul. Bukowej' },
  1523: { country: 'POL', stadium: 'Stadion Sportowy Bruk-Bet Termalica' },
  1524: { country: 'POL', stadium: 'Orlen Stadion' },
  1525: { country: 'POL', stadium: 'Stadion Górnika Łęczna' },
  1526: { country: 'POL', stadium: 'Itaka Arena' },
  1527: { country: 'POL', stadium: 'Stadion Miejski im. Orła Białego' },
  1528: { country: 'POL', stadium: 'Stadion Polonii Warszawa' },
  1530: { country: 'POL', stadium: 'Stadion MZOS Znicz' },
  1531: { country: 'POL', stadium: 'Stadion GOS w Głogowie' },
  1532: { country: 'POL', stadium: 'Stadion Miejski (Bielsko-Biała)' },
  1533: { country: 'POL', stadium: 'Stadion Miejski Stal w Rzeszowie' },
  1534: { country: 'POL', stadium: 'Stadion Miejski Stal w Rzeszowie' },
  1535: { country: 'POL', stadium: 'Stadion im. Sebastiana Karpiniuka' },
  1536: { country: 'POL', stadium: 'Stadion ROSRRiT w Siedlcach' },

  // === POR (14) ===
  218: { country: 'POR', stadium: 'Estádio de São Luís' },
  220: { country: 'POR', stadium: 'Estádio do FC Vizela' },
  221: { country: 'POR', stadium: 'Estádio Municipal Eng. Manuel Branco Teixeira' },
  222: { country: 'POR', stadium: 'Estádio Municipal de Portimão' },
  223: { country: 'POR', stadium: 'Estádio Capital do Móvel' },
  224: { country: 'POR', stadium: 'Estádio Municipal do Fontelo' },
  225: { country: 'POR', stadium: 'Estádio Manuel Marques' },
  227: { country: 'POR', stadium: 'Estádio Municipal de Mafra' },
  228: { country: 'POR', stadium: 'Estádio Marcolino de Castro' },
  229: { country: 'POR', stadium: 'Estádio Municipal 25 de Abril' },
  230: { country: 'POR', stadium: 'Estádio do Mar' },
  231: { country: 'POR', stadium: 'Complexo Desportivo do FC Alverca' },
  232: { country: 'POR', stadium: 'Estádio Dr. Machado de Matos' },
  233: { country: 'POR', stadium: 'Estádio Carlos Osório' },

  // === SCO (18) ===
  1219: { country: 'SCO', stadium: 'Caledonian Stadium' },
  1220: { country: 'SCO', stadium: 'Lesser Hampden' },
  1221: { country: 'SCO', stadium: 'Gayfield Park' },
  1222: { country: 'SCO', stadium: 'Cappielow Park' },
  1223: { country: 'SCO', stadium: 'Excelsior Stadium' },
  1224: { country: 'SCO', stadium: 'New Douglas Park' },
  1225: { country: 'SCO', stadium: 'Balmoral Stadium' },
  1226: { country: 'SCO', stadium: 'Palmerston Park' },
  1227: { country: 'SCO', stadium: 'Indodrill Stadium' },
  1228: { country: 'SCO', stadium: 'Links Park' },
  1229: { country: 'SCO', stadium: 'New Central Park' },
  1230: { country: 'SCO', stadium: 'Galabank' },
  1231: { country: 'SCO', stadium: 'Forthbank Stadium' },
  1232: { country: 'SCO', stadium: 'Meadowbank Stadium' },
  1233: { country: 'SCO', stadium: 'Balmoor Stadium' },
  1234: { country: 'SCO', stadium: 'Station Park' },
  1235: { country: 'SCO', stadium: 'Dumbarton Football Stadium' },
  1236: { country: 'SCO', stadium: 'New Douglas Park' },

  // === SWE (16) ===
  2719: { country: 'SWE', stadium: 'Visma Arena' },
  2720: { country: 'SWE', stadium: 'Landskrona IP' },
  2721: { country: 'SWE', stadium: 'Bravida Arena' },
  2722: { country: 'SWE', stadium: 'Jernvallen' },
  2723: { country: 'SWE', stadium: 'Borlänge Energi Arena' },
  2724: { country: 'SWE', stadium: 'Vångavallen' },
  2725: { country: 'SWE', stadium: 'Gavlevallen' },
  2727: { country: 'SWE', stadium: 'NP3 Arena' },
  2728: { country: 'SWE', stadium: 'Södermalms IP' },
  2729: { country: 'SWE', stadium: 'Påskbergsvallen' },
  2730: { country: 'SWE', stadium: 'Stadsparksvallen' },
  2731: { country: 'SWE', stadium: 'Tunavallen' },
  2732: { country: 'SWE', stadium: 'Falcon Alkoholfri Arena' },
  2734: { country: 'SWE', stadium: 'Klostergårdens IP' },
  2735: { country: 'SWE', stadium: 'Södertälje Fotbollsarena' },
  2736: { country: 'SWE', stadium: 'Grimsta IP' },

  // === TUR (17) ===
  2420: { country: 'TUR', stadium: 'Diyarbakır Stadyumu' },
  2421: { country: 'TUR', stadium: 'Eryaman Stadyumu' },
  2422: { country: 'TUR', stadium: 'Atatürk Olympic Stadium' },
  2423: { country: 'TUR', stadium: 'Necmi Kadıoğlu Stadyumu' },
  2424: { country: 'TUR', stadium: 'Bandırma 17 Eylül Stadyumu' },
  2425: { country: 'TUR', stadium: 'Kazım Karabekir Stadyumu' },
  2426: { country: 'TUR', stadium: 'Bolu Atatürk Stadyumu' },
  2427: { country: 'TUR', stadium: 'Iğdır Şehir Stadyumu' },
  2428: { country: 'TUR', stadium: 'Çorum Şehir Stadyumu' },
  2429: { country: 'TUR', stadium: 'Ümraniye Belediyesi Şehir Stadyumu' },
  2430: { country: 'TUR', stadium: 'Esenler Erokspor Stadyumu' },
  2431: { country: 'TUR', stadium: 'Yeni Sakarya Atatürk Stadyumu' },
  2432: { country: 'TUR', stadium: 'Aktepe Stadyumu' },
  2433: { country: 'TUR', stadium: 'Mümin Özkasap Stadyumu' },
  2434: { country: 'TUR', stadium: 'Pendik Stadyumu' },
  2435: { country: 'TUR', stadium: 'Eryaman Stadyumu' },
  2436: { country: 'TUR', stadium: '11 Nisan Stadyumu' },

  // === USA (8) ===
  1010: { country: 'USA', stadium: 'Gillette Stadium' },
  1016: { country: 'USA', stadium: 'Bold Stadium' },
  1017: { country: 'USA', stadium: 'Dick\'s Sporting Goods Park' },
  1031: { country: 'USA', stadium: 'Protective Stadium' },
  1033: { country: 'USA', stadium: 'Patriots Point Soccer Complex' },
  1034: { country: 'USA', stadium: 'Keyworth Stadium' },
  1043: { country: 'USA', stadium: 'Al Lang Stadium' },
  1066: { country: 'USA', stadium: 'Heart Health Park' },
};

export function resolveModTier2RealStadium(
  clubId?: number | null,
  country?: string | null
): string | null {
  if (typeof clubId !== 'number' || !Number.isFinite(clubId)) return null;
  const entry = MOD_TIER2_REAL_STADIUMS[clubId];
  if (!entry) return null;
  if (country && entry.country !== country.trim().toUpperCase()) return null;
  return entry.stadium;
}
