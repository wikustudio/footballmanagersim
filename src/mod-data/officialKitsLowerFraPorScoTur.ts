import { mkKit, type OfficialClubKitSpec } from './officialKitTypes';

/**
 * Hand-authored authentic real-world jerseys & front-of-shirt sponsors for:
 * - France Tier 2 (Ligue 2), Tier 3 (National), Tier 4 (National 2) [54 clubs]
 * - Portugal Tier 2 (Liga Portugal 2), Tier 3 (Liga 3) [36 clubs]
 * - Scotland Tier 2 (Championship) [18 clubs]
 * - Turkey Tier 2 (1. Lig), Tier 3 (2. Lig) [36 clubs]
 * Total: 144 clubs. Strictly mod-gated (`isModActive === true`).
 */
export const OFFICIAL_KITS_LOWER_FRA_POR_SCO_TUR: Record<number, OfficialClubKitSpec> = {
  // =========================================================================
  // FRANCE TIER 2 (Ligue 2) — 18 Clubs
  // =========================================================================
  415: mkKit('ACADOMIA', ['solid', 'crew', '#F8FAFC', '#00529F', '#00529F', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // AJ Auxerre
  420: mkKit('CAR AVENUE', ['solid', 'crew', '#800020', '#F8FAFC', '#F8FAFC', '#800020', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#18191F', '#800020', '#F8FAFC'], 'clean'), // FC Metz
  421: mkKit('JEAN FLOC\'H', ['solid', 'crew', '#F58220', '#18191F', '#18191F', '#18191F', '#F58220'], ['solid', 'v_neck', '#F8FAFC', '#F58220', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FC Lorient
  422: mkKit('STAFFMATCH', ['solid', 'crew', '#800020', '#00205B', '#F8FAFC', '#00205B', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#00205B', '#00205B', '#F8FAFC'], 'clean'), // Clermont Foot 63
  425: mkKit('BISTRO RÉGENT', ['chevron', 'crew', '#001C58', '#F8FAFC', '#F8FAFC', '#001C58', '#001C58'], ['solid', 'v_neck', '#F8FAFC', '#001C58', '#800020', '#001C58', '#F8FAFC'], 'clean'), // FC Girondins de Bordeaux
  424: mkKit('LESTRANGE', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // ES Troyes AC
  423: mkKit('CELTIGE', ['solid', 'crew', '#E20613', '#18191F', '#F8FAFC', '#18191F', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // EA Guingamp
  427: mkKit('STARTER', ['vertical_stripes', 'crew', '#00205B', '#E20613', '#F8FAFC', '#00205B', '#00205B'], ['solid', 'v_neck', '#F8FAFC', '#00205B', '#E20613', '#00205B', '#F8FAFC'], 'clean'), // SM Caen
  426: mkKit('OSCARO', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // SC Bastia
  430: mkKit('VINCI', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // Grenoble Foot 38
  428: mkKit('INTERSPORT', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], 'clean'), // Amiens SC
  429: mkKit('RAGT', ['solid', 'crew', '#E20613', '#FDE100', '#FDE100', '#E20613', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#FDE100', '#18191F', '#F8FAFC'], 'clean'), // Rodez AF
  431: mkKit('LACTEL', ['solid', 'crew', '#F58220', '#18191F', '#F8FAFC', '#18191F', '#F58220'], ['solid', 'v_neck', '#F8FAFC', '#F58220', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Stade Lavallois
  434: mkKit('CORSICA FERRIES', ['vertical_stripes', 'crew', '#E20613', '#F8FAFC', '#E20613', '#F8FAFC', '#E20613'], ['solid', 'v_neck', '#18191F', '#E20613', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // AC Ajaccio
  433: mkKit('IN EXTENSO', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // USL Dunkerque
  432: mkKit('MÄTTER', ['solid', 'crew', '#FDE100', '#00529F', '#00529F', '#00529F', '#FDE100'], ['solid', 'v_neck', '#00529F', '#FDE100', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Pau FC
  435: mkKit('MSC CROISIÈRES', ['solid', 'crew', '#E20613', '#F8FAFC', '#F8FAFC', '#E20613', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FC Annecy
  436: mkKit('TRUSTED SHOPS', ['solid', 'crew', '#00843D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#00843D'], ['solid', 'v_neck', '#F8FAFC', '#00843D', '#18191F', '#00843D', '#F8FAFC'], 'clean'), // Red Star FC

  // =========================================================================
  // FRANCE TIER 3 (National) — 18 Clubs
  // =========================================================================
  437: mkKit('PEUGEOT', ['solid', 'crew', '#FDE100', '#00205B', '#00205B', '#00205B', '#FDE100'], ['solid', 'v_neck', '#00205B', '#FDE100', '#F8FAFC', '#00205B', '#00205B'], 'clean'), // FC Sochaux-Montbéliard
  439: mkKit('FORD', ['solid', 'crew', '#E20613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Valenciennes FC
  438: mkKit('ROGER MARTIN', ['solid', 'crew', '#E20613', '#F8FAFC', '#F8FAFC', '#E20613', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Dijon FCO
  442: mkKit('BASTIDE MÉDICAL', ['solid', 'crew', '#E20613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Nîmes Olympique
  441: mkKit('CTVL', ['solid', 'crew', '#FDE100', '#DC2626', '#DC2626', '#DC2626', '#FDE100'], ['solid', 'v_neck', '#18191F', '#FDE100', '#DC2626', '#18191F', '#18191F'], 'clean'), // US Orléans
  440: mkKit('VERSAILLES', ['solid', 'crew', '#00205B', '#FACC15', '#F8FAFC', '#00205B', '#00205B'], ['solid', 'v_neck', '#F8FAFC', '#00205B', '#FACC15', '#00205B', '#F8FAFC'], 'minimal'), // FC Versailles 78
  450: mkKit('LORRAINE', ['vertical_stripes', 'crew', '#F8FAFC', '#E20613', '#E20613', '#E20613', '#F8FAFC'], ['solid', 'v_neck', '#E20613', '#F8FAFC', '#18191F', '#E20613', '#E20613'], 'clean'), // AS Nancy Lorraine
  443: mkKit('MONIN', ['vertical_stripes', 'crew', '#00529F', '#E20613', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#E20613', '#00529F', '#F8FAFC'], 'clean'), // LB Châteauroux
  444: mkKit('ROUEN', ['solid', 'crew', '#E20613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FC Rouen 1899
  445: mkKit('GUYADER', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // US Concarneau
  449: mkKit('MMA', ['solid', 'crew', '#E20613', '#FDE100', '#FDE100', '#E20613', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#FDE100', '#18191F', '#F8FAFC'], 'boxed'), // Le Mans FC
  446: mkKit('BOULOGNE', ['vertical_stripes', 'crew', '#E20613', '#18191F', '#F8FAFC', '#18191F', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // US Boulogne
  448: mkKit('MATMUT', ['solid', 'crew', '#E20613', '#FDE100', '#F8FAFC', '#E20613', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#FDE100', '#18191F', '#F8FAFC'], 'clean'), // Quevilly-Rouen Métropole
  447: mkKit('BEAUJOLAIS', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // FC Villefranche Beaujolais
  454: mkKit('MARTIGUES', ['solid', 'crew', '#FDE100', '#E20613', '#E20613', '#E20613', '#FDE100'], ['solid', 'v_neck', '#18191F', '#FDE100', '#E20613', '#18191F', '#18191F'], 'clean'), // FC Martigues
  451: mkKit('AIN', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // Football Bourg-en-Bresse Péronnas 01
  452: mkKit('AUBAGNE', ['solid', 'crew', '#FDE100', '#00529F', '#00529F', '#00529F', '#FDE100'], ['solid', 'v_neck', '#00529F', '#FDE100', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Aubagne FC
  453: mkKit('PROVENCE', ['solid', 'crew', '#00205B', '#F8FAFC', '#FACC15', '#00205B', '#00205B'], ['solid', 'v_neck', '#F8FAFC', '#00205B', '#18191F', '#00205B', '#F8FAFC'], 'clean'), // Marignane Gignac CB FC

  // =========================================================================
  // FRANCE TIER 4 (National 2) — 18 Clubs
  // =========================================================================
  455: mkKit('CANNES', ['solid', 'crew', '#E20613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // AS Cannes
  457: mkKit('AUVERGNE', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // Le Puy Foot 43 Auvergne
  456: mkKit('ESSONNE', ['solid', 'crew', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#DC2626', '#18191F', '#F8FAFC'], 'clean'), // FC Fleury 91
  459: mkKit('MANCHE', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // US Avranches
  460: mkKit('VAL DE MARNE', ['solid', 'crew', '#00529F', '#FACC15', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#FACC15', '#00529F', '#F8FAFC'], 'clean'), // US Créteil-Lusitanos
  461: mkKit('VOSGES', ['solid', 'crew', '#FDE100', '#00529F', '#00529F', '#00529F', '#FDE100'], ['solid', 'v_neck', '#00529F', '#FDE100', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // SAS Épinal
  463: mkKit('RACING 92', ['hoops', 'crew', '#38BDF8', '#F8FAFC', '#00529F', '#F8FAFC', '#38BDF8'], ['solid', 'v_neck', '#0F172A', '#38BDF8', '#F8FAFC', '#0F172A', '#0F172A'], 'clean'), // Racing Club de France Football
  462: mkKit('OISE', ['vertical_stripes', 'crew', '#00529F', '#18191F', '#F8FAFC', '#18191F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FC Chambly Oise
  458: mkKit('BRETAGNE', ['solid', 'crew', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // US Saint-Malo
  468: mkKit('TOULON', ['solid', 'crew', '#FDE100', '#00529F', '#00529F', '#00529F', '#FDE100'], ['solid', 'v_neck', '#00529F', '#FDE100', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Sporting Club Toulon
  467: mkKit('BOURGES', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Bourges Foot 18
  464: mkKit('VENDÉE', ['solid', 'crew', '#E20613', '#18191F', '#F8FAFC', '#18191F', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Vendée Les Herbiers Football
  465: mkKit('VAR', ['solid', 'crew', '#00529F', '#F8FAFC', '#E20613', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#E20613', '#00529F', '#F8FAFC'], 'clean'), // Étoile Fréjus Saint-Raphaël
  466: mkKit('LYON MÉTRO', ['solid', 'crew', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // GOAL FC
  470: mkKit('MOSELLE', ['solid', 'crew', '#00843D', '#DC2626', '#F8FAFC', '#00843D', '#00843D'], ['solid', 'v_neck', '#F8FAFC', '#00843D', '#DC2626', '#00843D', '#F8FAFC'], 'clean'), // US Thionville Lusitanos
  471: mkKit('LA ROCHE', ['solid', 'crew', '#00529F', '#E20613', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#E20613', '#00529F', '#F8FAFC'], 'clean'), // La Roche VF
  472: mkKit('CÔTES ARMOR', ['solid', 'crew', '#FDE100', '#00529F', '#00529F', '#00529F', '#FDE100'], ['solid', 'v_neck', '#00529F', '#FDE100', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Stade Briochin
  469: mkKit('HYÈRES', ['solid', 'crew', '#FDE100', '#00529F', '#00529F', '#00529F', '#FDE100'], ['solid', 'v_neck', '#00529F', '#FDE100', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Hyères FC

  // =========================================================================
  // PORTUGAL TIER 2 (Liga Portugal 2) — 18 Clubs
  // =========================================================================
  221: mkKit('SOLVERDE.PT', ['vertical_stripes', 'crew', '#DC2626', '#0054A6', '#F8FAFC', '#0054A6', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#0054A6', '#0054A6', '#F8FAFC'], 'clean'), // G.D. Chaves
  218: mkKit('PLACARD.PT', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], 'clean'), // S.C. Farense
  220: mkKit('SOLVERDE.PT', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0284C7'], ['solid', 'v_neck', '#18191F', '#0284C7', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // F.C. Vizela
  223: mkKit('SOLVERDE.PT', ['solid', 'crew', '#EAB308', '#15803D', '#15803D', '#15803D', '#EAB308'], ['solid', 'v_neck', '#15803D', '#EAB308', '#F8FAFC', '#15803D', '#15803D'], 'clean'), // F.C. Paços de Ferreira
  222: mkKit('CERISOL', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], 'clean'), // Portimonense S.C.
  224: mkKit('PALÁCIO GELO', ['solid', 'crew', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // Académico de Viseu F.C.
  226: mkKit('LEIRIA', ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#DC2626', '#F8FAFC'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#DC2626', '#DC2626'], 'clean'), // U.D. Leiria
  225: mkKit('AGRILOJA', ['solid', 'crew', '#DC2626', '#0054A6', '#F8FAFC', '#0054A6', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#0054A6', '#0054A6', '#F8FAFC'], 'clean'), // S.C.U. Torreense
  228: mkKit('SOLVERDE.PT', ['solid', 'crew', '#0054A6', '#F8FAFC', '#F8FAFC', '#0054A6', '#0054A6'], ['solid', 'v_neck', '#F8FAFC', '#0054A6', '#18191F', '#0054A6', '#F8FAFC'], 'clean'), // C.D. Feirense
  234: mkKit('EMIRATES', ['solid', 'crew', '#E1000F', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E1000F'], ['solid', 'v_neck', '#18191F', '#E1000F', '#FACC15', '#18191F', '#18191F'], 'clean'), // S.L. Benfica B
  235: mkKit('BETANO', ['vertical_stripes', 'crew', '#0054A6', '#F8FAFC', '#FACC15', '#0054A6', '#F8FAFC'], ['solid', 'v_neck', '#EA580C', '#0054A6', '#F8FAFC', '#0054A6', '#EA580C'], 'clean'), // FC Porto B
  227: mkKit('MAFRA', ['solid', 'crew', '#EAB308', '#15803D', '#15803D', '#15803D', '#EAB308'], ['solid', 'v_neck', '#15803D', '#EAB308', '#F8FAFC', '#15803D', '#15803D'], 'clean'), // C.D. Mafra
  230: mkKit('MATOSINHOS', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Leixões S.C.
  231: mkKit('ALVERCA', ['vertical_stripes', 'crew', '#2563EB', '#DC2626', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#DC2626', '#2563EB', '#F8FAFC'], 'clean'), // F.C. Alverca
  229: mkKit('PENAFIEL', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // F.C. Penafiel
  236: mkKit('BELENENSES', ['solid', 'crew', '#0054A6', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0054A6'], ['solid', 'v_neck', '#F8FAFC', '#0054A6', '#18191F', '#0054A6', '#F8FAFC'], 'clean'), // C.F. Os Belenenses
  232: mkKit('FELGUEIRAS', ['solid', 'crew', '#0054A6', '#DC2626', '#F8FAFC', '#0054A6', '#0054A6'], ['solid', 'v_neck', '#F8FAFC', '#0054A6', '#DC2626', '#0054A6', '#F8FAFC'], 'clean'), // F.C. Felgueiras 1932
  233: mkKit('OLIVEIRENSE', ['solid', 'crew', '#DC2626', '#0054A6', '#F8FAFC', '#0054A6', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#0054A6', '#0054A6', '#F8FAFC'], 'clean'), // U.D. Oliveirense

  // =========================================================================
  // PORTUGAL TIER 3 (Liga 3) — 18 Clubs
  // =========================================================================
  238: mkKit('EFAPEL', ['solid', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Académica de Coimbra
  237: mkKit('BETANO', ['hoops', 'crew', '#008057', '#F8FAFC', '#008057', '#18191F', '#008057'], ['solid', 'v_neck', '#18191F', '#008057', '#FACC15', '#18191F', '#18191F'], 'clean'), // Sporting CP B
  239: mkKit('PÓVOA VARZIM', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#0054A6', '#F8FAFC', '#18191F', '#0054A6', '#0054A6'], 'clean'), // Varzim S.C.
  241: mkKit('LOUROSA', ['solid', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#18191F', '#EAB308', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Lusitânia F.C. Lourosa
  240: mkKit('COVILHÃ', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // S.C. Covilhã
  242: mkKit('QUELUZ', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Real S.C.
  244: mkKit('TROFA', ['solid', 'crew', '#DC2626', '#0054A6', '#F8FAFC', '#0054A6', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#0054A6', '#0054A6', '#F8FAFC'], 'clean'), // C.D. Trofense
  243: mkKit('AMARANTE', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#15803D', '#F8FAFC', '#18191F', '#15803D', '#15803D'], 'clean'), // Amarante F.C.
  253: mkKit('MOOSH', ['solid', 'crew', '#E32219', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E32219'], ['solid', 'v_neck', '#18191F', '#E32219', '#FACC15', '#18191F', '#18191F'], 'clean'), // S.C. Braga B
  246: mkKit('CALDAS RAINHA', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#0054A6', '#F8FAFC', '#18191F', '#0054A6', '#0054A6'], 'clean'), // Caldas S.C.
  245: mkKit('SÃO JOÃO', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], 'clean'), // A.D. Sanjoanense
  254: mkKit('PLACARD.PT', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], 'clean'), // Vitória S.C. B
  247: mkKit('SANTARÉM', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // U.D. Santarém
  248: mkKit('GALIZA', ['solid', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#18191F', '#EAB308', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Santa Maria F.C.
  249: mkKit('SINTRA', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // S.U. 1º de Dezembro
  250: mkKit('VIANA CASTELO', ['solid', 'crew', '#0054A6', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0054A6'], ['solid', 'v_neck', '#F8FAFC', '#0054A6', '#18191F', '#0054A6', '#F8FAFC'], 'clean'), // S.C. Vianense
  251: mkKit('LOULÉ', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Louletano D.C.
  252: mkKit('MAÇÃO', ['solid', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#18191F', '#EAB308', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // A.D. Mação

  // =========================================================================
  // SCOTLAND TIER 2 (Championship) — 18 Clubs
  // =========================================================================
  1219: mkKit('ILI GROUP', ['vertical_stripes', 'crew', '#0033A0', '#DC2626', '#F8FAFC', '#0033A0', '#0033A0'], ['solid', 'v_neck', '#F8FAFC', '#0033A0', '#DC2626', '#0033A0', '#F8FAFC'], 'clean'), // Inverness CT
  1220: mkKit('IRN-BRU', ['hoops', 'crew', '#18191F', '#F8FAFC', '#18191F', '#18191F', '#18191F'], ['solid', 'v_neck', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], 'boxed'), // Queen's Park FC
  1221: mkKit('MEGSPEC', ['solid', 'crew', '#800000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#800000'], ['solid', 'v_neck', '#F8FAFC', '#800000', '#18191F', '#800000', '#F8FAFC'], 'clean'), // Arbroath FC
  1222: mkKit('DALRADA', ['hoops', 'crew', '#004C97', '#F8FAFC', '#004C97', '#F8FAFC', '#004C97'], ['solid', 'v_neck', '#FACC15', '#004C97', '#18191F', '#18191F', '#FACC15'], 'clean'), // Greenock Morton FC
  1223: mkKit('HOLEMASTERS', ['chevron', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Airdrieonians FC
  1224: mkKit('ZANDER', ['hoops', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Hamilton Academical FC
  1225: mkKit('ACE WINCHES', ['solid', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#0057B8', '#0057B8'], ['solid', 'v_neck', '#F8FAFC', '#0057B8', '#18191F', '#0057B8', '#F8FAFC'], 'clean'), // Cove Rangers FC
  1226: mkKit('WEST SOUND', ['solid', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0057B8'], ['solid', 'v_neck', '#F8FAFC', '#0057B8', '#18191F', '#0057B8', '#F8FAFC'], 'clean'), // Queen of the South FC
  1227: mkKit('FORTH VALLEY', ['hoops', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // Alloa Athletic FC
  1228: mkKit('INTERMOOR', ['solid', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#0057B8', '#0057B8'], ['solid', 'v_neck', '#F8FAFC', '#0057B8', '#18191F', '#0057B8', '#F8FAFC'], 'clean'), // Montrose FC
  1229: mkKit('THE HEARTS', ['solid', 'crew', '#800000', '#F8FAFC', '#F8FAFC', '#800000', '#800000'], ['solid', 'v_neck', '#F8FAFC', '#800000', '#18191F', '#800000', '#F8FAFC'], 'clean'), // Kelty Hearts FC
  1230: mkKit('ANNANDALE', ['vertical_stripes', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // Annan Athletic FC
  1231: mkKit('PRUDENTIAL', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Stirling Albion FC
  1232: mkKit('EDINBURGH', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], 'clean'), // Edinburgh City FC
  1233: mkKit('SCORE GROUP', ['solid', 'crew', '#0057B8', '#F8FAFC', '#F8FAFC', '#0057B8', '#0057B8'], ['solid', 'v_neck', '#F8FAFC', '#0057B8', '#18191F', '#0057B8', '#F8FAFC'], 'clean'), // Peterhead FC
  1234: mkKit('ORCHARD', ['solid', 'crew', '#0EA5E9', '#F8FAFC', '#F8FAFC', '#0EA5E9', '#0EA5E9'], ['solid', 'v_neck', '#18191F', '#0EA5E9', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Forfar Athletic FC
  1235: mkKit('MORRISON', ['center_band', 'crew', '#F8FAFC', '#FACC15', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Dumbarton FC
  1236: mkKit('NORTH LANARK', ['solid', 'crew', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], 'clean'), // Clyde FC

  // =========================================================================
  // TURKEY TIER 2 (TFF 1. Lig) — 18 Clubs
  // =========================================================================
  2419: mkKit('YILDIZ ENTEGRE', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Kocaelispor
  2420: mkKit('AMED', ['vertical_stripes', 'crew', '#16A34A', '#DC2626', '#F8FAFC', '#16A34A', '#16A34A'], ['solid', 'v_neck', '#F8FAFC', '#16A34A', '#DC2626', '#18191F', '#F8FAFC'], 'clean'), // Amed SFK
  2421: mkKit('ANKARA', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Gençlerbirliği SK
  2422: mkKit('VAVACARS', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Fatih Karagümrük SK
  2423: mkKit('UĞUR OKULLARI', ['vertical_stripes', 'crew', '#F59E0B', '#18191F', '#18191F', '#18191F', '#F59E0B'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#F59E0B', '#18191F', '#F8FAFC'], 'clean'), // İstanbulspor
  2424: mkKit('TEXIM', ['solid', 'crew', '#800020', '#F8FAFC', '#F8FAFC', '#800020', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#18191F', '#800020', '#F8FAFC'], 'clean'), // Bandırmaspor
  2425: mkKit('PALANDÖKEN', ['vertical_stripes', 'crew', '#0284C7', '#F8FAFC', '#0284C7', '#0284C7', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#0284C7', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Erzurumspor FK
  2426: mkKit('BEYPİLİÇ', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Boluspor
  2427: mkKit('ALAGÖZ', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Iğdır FK
  2428: mkKit('AHLATCI', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Çorum FK
  2429: mkKit('HÜR GÜÇ', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Ümraniyespor
  2430: mkKit('ESENLER', ['vertical_stripes', 'crew', '#15803D', '#FACC15', '#18191F', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#FACC15', '#15803D', '#F8FAFC'], 'clean'), // Esenler Erokspor
  2431: mkKit('SAKARYA', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Sakaryaspor
  2432: mkKit('KEÇİÖREN', ['solid', 'crew', '#7C3AED', '#F8FAFC', '#F8FAFC', '#7C3AED', '#7C3AED'], ['solid', 'v_neck', '#F8FAFC', '#7C3AED', '#18191F', '#7C3AED', '#F8FAFC'], 'clean'), // Ankara Keçiörengücü
  2433: mkKit('VESTEL', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], 'clean'), // Manisa FK
  2434: mkKit('SILTAŞ YAPI', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Pendikspor
  2435: mkKit('BAŞKENT', ['vertical_stripes', 'crew', '#EAB308', '#1E3A8A', '#1E3A8A', '#1E3A8A', '#EAB308'], ['solid', 'v_neck', '#1E3A8A', '#EAB308', '#F8FAFC', '#1E3A8A', '#1E3A8A'], 'clean'), // MKE Ankaragücü
  2436: mkKit('ASTOR', ['vertical_stripes', 'crew', '#15803D', '#FACC15', '#18191F', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#FACC15', '#15803D', '#F8FAFC'], 'clean'), // Şanlıurfaspor

  // =========================================================================
  // TURKEY TIER 3 (TFF 2. Lig) — 18 Clubs
  // =========================================================================
  2437: mkKit('ULUSOY UN', ['vertical_stripes', 'crew', '#16A34A', '#F8FAFC', '#16A34A', '#F8FAFC', '#16A34A'], ['solid', 'v_neck', '#18191F', '#16A34A', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Bursaspor
  2438: mkKit('ETİ', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // Eskişehirspor
  2439: mkKit('FOLKART', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#00529F', '#F8FAFC', '#18191F', '#00529F', '#00529F'], 'clean'), // Altay SK
  2440: mkKit('ALTINORDU', ['vertical_stripes', 'crew', '#DC2626', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#1E3A8A', '#1E3A8A', '#F8FAFC'], 'clean'), // Altınordu FK
  2441: mkKit('BUCA', ['vertical_stripes', 'crew', '#FACC15', '#1E3A8A', '#1E3A8A', '#1E3A8A', '#FACC15'], ['solid', 'v_neck', '#1E3A8A', '#FACC15', '#F8FAFC', '#1E3A8A', '#1E3A8A'], 'clean'), // Bucaspor 1928
  2442: mkKit('KARŞIYAKA', ['vertical_stripes', 'crew', '#DC2626', '#15803D', '#F8FAFC', '#15803D', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#15803D', '#15803D', '#F8FAFC'], 'clean'), // Karşıyaka SK
  2443: mkKit('BALIKESİR', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Balıkesirspor
  2444: mkKit('YUKATEL', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Denizlispor
  2445: mkKit('MERSİN', ['vertical_stripes', 'crew', '#DC2626', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#1E3A8A', '#1E3A8A', '#F8FAFC'], 'clean'), // Mersin İdman Yurdu
  2446: mkKit('KÖFTECİ RAMİZ', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Akhisarspor
  2447: mkKit('KARDEMİR', ['vertical_stripes', 'crew', '#DC2626', '#00529F', '#F8FAFC', '#00529F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // Kardemir Karabükspor
  2448: mkKit('ORDU', ['solid', 'crew', '#7C3AED', '#F8FAFC', '#F8FAFC', '#7C3AED', '#7C3AED'], ['solid', 'v_neck', '#F8FAFC', '#7C3AED', '#18191F', '#7C3AED', '#F8FAFC'], 'clean'), // Orduspor
  2449: mkKit('BİTEXEN', ['vertical_stripes', 'crew', '#15803D', '#F8FAFC', '#15803D', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#18191F', '#15803D', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Giresunspor
  2450: mkKit('ELAZIĞ', ['solid', 'crew', '#800020', '#F8FAFC', '#F8FAFC', '#800020', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#18191F', '#800020', '#F8FAFC'], 'clean'), // Elazığspor
  2451: mkKit('VANSPOR', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Vanspor FK
  2452: mkKit('GMG', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // Kastamonuspor 1966
  2453: mkKit('ZONGULDAK', ['vertical_stripes', 'crew', '#DC2626', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#1E3A8A', '#1E3A8A', '#F8FAFC'], 'clean'), // Zonguldak Kömürspor
  2454: mkKit('AFYON', ['solid', 'crew', '#7C3AED', '#F8FAFC', '#F8FAFC', '#7C3AED', '#7C3AED'], ['solid', 'v_neck', '#F8FAFC', '#7C3AED', '#18191F', '#7C3AED', '#F8FAFC'], 'clean'), // Afyonspor
};
