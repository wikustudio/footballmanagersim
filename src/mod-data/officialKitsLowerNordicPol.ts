import { mkKit, type OfficialClubKitSpec } from './officialKitTypes';

/**
 * Hand-authored authentic real-world jerseys & front-of-shirt sponsors for:
 * - Poland Tier 2 (I liga), Tier 3 (II liga) [36 clubs]
 * - Denmark Tier 2 (1. Division) [18 clubs]
 * - Norway Tier 2 (OBOS-ligaen) [18 clubs]
 * - Sweden Tier 2 (Superettan) [18 clubs]
 * Total: 90 clubs. Strictly mod-gated (`isModActive === true`).
 */
export const OFFICIAL_KITS_LOWER_NORDIC_POL: Record<number, OfficialClubKitSpec> = {
  // =========================================================================
  // POLAND TIER 2 (I liga) — 18 Clubs
  // =========================================================================
  1519: mkKit('GDYNIA', ['solid', 'crew', '#FDE047', '#00529F', '#00529F', '#00529F', '#FDE047'], ['solid', 'v_neck', '#00529F', '#FDE047', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Arka Gdynia
  1520: mkKit('ENERGA', ['vertical_stripes', 'crew', '#15803D', '#F8FAFC', '#15803D', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#18191F', '#15803D', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Lechia Gdańsk
  1521: mkKit('PERŁA', ['solid', 'crew', '#FACC15', '#00529F', '#00529F', '#00529F', '#FACC15'], ['solid', 'v_neck', '#00529F', '#FACC15', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Motor Lublin
  1522: mkKit('STS', ['solid', 'crew', '#FACC15', '#15803D', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#15803D', '#18191F', '#18191F'], 'boxed'), // GKS Katowice
  1523: mkKit('BRUK-BET', ['solid', 'crew', '#EA580C', '#00529F', '#F8FAFC', '#00529F', '#EA580C'], ['solid', 'v_neck', '#F8FAFC', '#EA580C', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // Bruk-Bet Termalica Nieciecza
  1524: mkKit('ORLEN', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#DC2626', '#2563EB', '#F8FAFC'], 'clean'), // Wisła Płock
  1525: mkKit('BOGDANKA', ['solid', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Górnik Łęczna
  1526: mkKit('OPOLE', ['solid', 'crew', '#2563EB', '#DC2626', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#DC2626', '#2563EB', '#F8FAFC'], 'clean'), // Odra Opole
  1527: mkKit('DSA', ['solid', 'crew', '#2563EB', '#15803D', '#DC2626', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#DC2626', '#2563EB', '#F8FAFC'], 'clean'), // Miedź Legnica
  1528: mkKit('SII POLSKA', ['solid', 'crew', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#DC2626', '#18191F', '#F8FAFC'], 'clean'), // Polonia Warszawa
  1529: mkKit('TYCHY', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#DC2626', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // GKS Tychy
  1530: mkKit('PRUSZKÓW', ['solid', 'crew', '#EAB308', '#DC2626', '#DC2626', '#DC2626', '#EAB308'], ['solid', 'v_neck', '#18191F', '#EAB308', '#DC2626', '#18191F', '#18191F'], 'clean'), // Znicz Pruszków
  1531: mkKit('KGHM', ['solid', 'crew', '#F97316', '#18191F', '#F8FAFC', '#18191F', '#F97316'], ['solid', 'v_neck', '#F8FAFC', '#F97316', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Chrobry Głogów
  1532: mkKit('BIELSKO', ['solid', 'crew', '#DC2626', '#2563EB', '#F8FAFC', '#2563EB', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#2563EB', '#2563EB', '#F8FAFC'], 'clean'), // Podbeskidzie Bielsko-Biała
  1533: mkKit('FIBERHOST', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Stal Rzeszów
  1534: mkKit('RESOVIA', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Resovia Rzeszów
  1535: mkKit('KOŁOBRZEG', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#0284C7', '#0284C7'], ['solid', 'v_neck', '#F8FAFC', '#0284C7', '#18191F', '#0284C7', '#F8FAFC'], 'clean'), // Kotwica Kołobrzeg
  1536: mkKit('SIEDLCE', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Pogoń Siedlce

  // =========================================================================
  // POLAND TIER 3 (II liga) — 18 Clubs
  // =========================================================================
  1537: mkKit('APTEKA SŁONECZ', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Wieczysta Kraków
  1538: mkKit('NOWA HUTA', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#0284C7', '#0284C7'], ['solid', 'v_neck', '#F8FAFC', '#0284C7', '#18191F', '#0284C7', '#F8FAFC'], 'clean'), // Hutnik Kraków
  1539: mkKit('BYTOM', ['vertical_stripes', 'crew', '#2563EB', '#DC2626', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#DC2626', '#2563EB', '#F8FAFC'], 'clean'), // Polonia Bytom
  1540: mkKit('CHOJNICE', ['solid', 'crew', '#FACC15', '#DC2626', '#DC2626', '#DC2626', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#DC2626', '#18191F', '#18191F'], 'clean'), // Chojniczanka Chojnice
  1541: mkKit('KALISZ', ['solid', 'crew', '#2563EB', '#F8FAFC', '#15803D', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#15803D', '#2563EB', '#F8FAFC'], 'clean'), // KKS 1925 Kalisz
  1542: mkKit('GRUDZIĄDZ', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // Olimpia Grudziądz
  1543: mkKit('ELBLĄG', ['solid', 'crew', '#EAB308', '#F8FAFC', '#2563EB', '#2563EB', '#EAB308'], ['solid', 'v_neck', '#2563EB', '#EAB308', '#F8FAFC', '#2563EB', '#2563EB'], 'clean'), // Olimpia Elbląg
  1544: mkKit('SOSNOWIEC', ['solid', 'crew', '#DC2626', '#15803D', '#F8FAFC', '#15803D', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#15803D', '#15803D', '#F8FAFC'], 'clean'), // Zagłębie Sosnowiec
  1545: mkKit('NOWY SĄCZ', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Sandecja Nowy Sącz
  1546: mkKit('OLSZTYN', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Stomil Olsztyn
  1547: mkKit('JSW', ['solid', 'crew', '#15803D', '#18191F', '#FACC15', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // GKS Jastrzębie
  1548: mkKit('GRODZISK', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Pogoń Grodzisk Mazowiecki
  1549: mkKit('SKOLWIN', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Świt Szczecin
  1550: mkKit('REKORD SI', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // Rekord Bielsko-Biała
  1551: mkKit('AZOTY PUŁAWY', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Wisła Puławy
  1552: mkKit('CZĘSTOCHOWA', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Skra Częstochowa
  1553: mkKit('STĘŻYCA', ['solid', 'crew', '#15803D', '#FACC15', '#F8FAFC', '#15803D', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#FACC15', '#15803D', '#F8FAFC'], 'clean'), // Radunia Stężyca
  1554: mkKit('NIEPOŁOMICE', ['solid', 'crew', '#EAB308', '#15803D', '#15803D', '#15803D', '#EAB308'], ['solid', 'v_neck', '#15803D', '#EAB308', '#F8FAFC', '#15803D', '#15803D'], 'clean'), // Puszcza Niepołomice

  // =========================================================================
  // DENMARK TIER 2 (1. Division) — 18 Clubs
  // =========================================================================
  2519: mkKit('HILLERØD', ['solid', 'crew', '#F97316', '#18191F', '#F8FAFC', '#18191F', '#F97316'], ['solid', 'v_neck', '#F8FAFC', '#F97316', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Hillerød Fodbold
  2520: mkKit('ØSTERBRO', ['solid', 'crew', '#F8FAFC', '#00529F', '#00529F', '#00529F', '#F8FAFC'], ['solid', 'v_neck', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // B.93 Copenhagen
  2521: mkKit('CAPELLI', ['vertical_stripes', 'crew', '#2563EB', '#18191F', '#F8FAFC', '#18191F', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // HB Køge
  2522: mkKit('SPAR NORD', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Vendsyssel FF
  2523: mkKit('DS GRUPPEN', ['solid', 'crew', '#EAB308', '#00529F', '#00529F', '#00529F', '#EAB308'], ['solid', 'v_neck', '#00529F', '#EAB308', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Hobro IK
  2524: mkKit('HELSINGØR', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#0284C7', '#0284C7'], ['solid', 'v_neck', '#F8FAFC', '#0284C7', '#18191F', '#0284C7', '#F8FAFC'], 'clean'), // FC Helsingør
  2525: mkKit('MØNS BANK', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // Næstved Boldklub
  2526: mkKit('AMAGER', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Fremad Amager
  2527: mkKit('SPAR SKIVE', ['solid', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#18191F', '#EAB308', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Skive IK
  2528: mkKit('AARHUS', ['vertical_stripes', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#EAB308', '#18191F', '#F8FAFC'], 'clean'), // Aarhus Fremad
  2529: mkKit('BRABRAND', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Brabrand IF
  2530: mkKit('MIDDELFART', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Middelfart Boldklub
  2531: mkKit('LOLLANDS BANK', ['solid', 'crew', '#1E3A8A', '#F8FAFC', '#F8FAFC', '#1E3A8A', '#1E3A8A'], ['solid', 'v_neck', '#F8FAFC', '#1E3A8A', '#18191F', '#1E3A8A', '#F8FAFC'], 'clean'), // Nykøbing FC
  2532: mkKit('VALBY', ['vertical_stripes', 'crew', '#DC2626', '#2563EB', '#F8FAFC', '#2563EB', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#2563EB', '#2563EB', '#F8FAFC'], 'clean'), // BK Frem
  2533: mkKit('SPAREKASSEN THY', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Thisted FC
  2534: mkKit('HOLSTEBRO', ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#DC2626', '#F8FAFC'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#DC2626', '#DC2626'], 'clean'), // Holstebro BK
  2535: mkKit('GLADSAXE', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // Akademisk Boldklub (AB)
  2536: mkKit('FREDERIKSBERG', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // FA 2000

  // =========================================================================
  // NORWAY TIER 2 (OBOS-ligaen) — 18 Clubs
  // =========================================================================
  2619: mkKit('LERUM', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Sogndal Fotball
  2620: mkKit('MÅLØY', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Kongsvinger IL
  2621: mkKit('SPAREBANKEN SØR', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // IK Start
  2622: mkKit('KOTENG', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Ranheim Fotball
  2623: mkKit('SPAREBANK 1', ['solid', 'crew', '#78350F', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#78350F'], ['solid', 'v_neck', '#F8FAFC', '#78350F', '#18191F', '#78350F', '#F8FAFC'], 'clean'), // Mjøndalen IF
  2624: mkKit('NAMMO', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Raufoss IL
  2625: mkKit('JÆREN', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Bryne FK
  2626: mkKit('MOSS', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Moss FK
  2627: mkKit('ØSTER HUS', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#0284C7', '#0284C7'], ['solid', 'v_neck', '#F8FAFC', '#0284C7', '#18191F', '#0284C7', '#F8FAFC'], 'clean'), // Sandnes Ulf
  2628: mkKit('ÅSANE', ['solid', 'crew', '#F97316', '#18191F', '#F8FAFC', '#18191F', '#F97316'], ['solid', 'v_neck', '#F8FAFC', '#F97316', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Åsane Fotball
  2629: mkKit('OBOS', ['solid', 'crew', '#DC2626', '#F8FAFC', '#00529F', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'boxed'), // Lyn 1896 FK
  2630: mkKit('EIGERSUND', ['vertical_stripes', 'crew', '#EAB308', '#18191F', '#18191F', '#18191F', '#EAB308'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#EAB308', '#18191F', '#F8FAFC'], 'clean'), // Egersunds IK
  2631: mkKit('LEVANGER', ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#DC2626', '#F8FAFC'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#DC2626', '#DC2626'], 'clean'), // Levanger FK
  2632: mkKit('ULSTEIN', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // IL Hødd
  2633: mkKit('OBOS', ['solid', 'crew', '#DC2626', '#00529F', '#F8FAFC', '#00529F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'boxed'), // Skeid Fotball
  2634: mkKit('TELEMARK', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Notodden FK
  2635: mkKit('HAUGESUND', ['solid', 'crew', '#DC2626', '#00529F', '#F8FAFC', '#00529F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // Vard Haugesund
  2636: mkKit('TROMSØ', ['solid', 'crew', '#2563EB', '#DC2626', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#DC2626', '#2563EB', '#F8FAFC'], 'clean'), // Tromsdalen UIL

  // =========================================================================
  // SWEDEN TIER 2 (Superettan) — 18 Clubs
  // =========================================================================
  2719: mkKit('VISMA', ['solid', 'crew', '#DC2626', '#00529F', '#F8FAFC', '#00529F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // Östers IF
  2720: mkKit('OHLSSONS', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], 'clean'), // Landskrona BoIS
  2721: mkKit('GÖTEBORG', ['solid', 'crew', '#1E3A8A', '#F8FAFC', '#F8FAFC', '#1E3A8A', '#1E3A8A'], ['solid', 'v_neck', '#F8FAFC', '#1E3A8A', '#18191F', '#1E3A8A', '#F8FAFC'], 'clean'), // Utsiktens BK
  2722: mkKit('SANDVIK', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Sandvikens IF
  2723: mkKit('SSAB', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // IK Brage
  2724: mkKit('TRELLEBORG', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'clean'), // Trelleborgs FF
  2725: mkKit('GÄVLE', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#0284C7', '#0284C7'], ['solid', 'v_neck', '#F8FAFC', '#0284C7', '#18191F', '#0284C7', '#F8FAFC'], 'clean'), // Gefle IF
  2726: mkKit('SERNEKE', ['solid', 'crew', '#DC2626', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#1E3A8A', '#1E3A8A', '#F8FAFC'], 'clean'), // Örgryte IS
  2727: mkKit('SCA', ['solid', 'crew', '#2563EB', '#F8FAFC', '#F8FAFC', '#2563EB', '#2563EB'], ['solid', 'v_neck', '#F8FAFC', '#2563EB', '#18191F', '#2563EB', '#F8FAFC'], 'boxed'), // GIF Sundsvall
  2728: mkKit('SKÖVDE', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Skövde AIK
  2729: mkKit('VARBERG', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Varbergs BoIS
  2730: mkKit('JÖNKÖPING', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // Jönköpings Södra IF
  2731: mkKit('ESKILSTUNA', ['solid', 'crew', '#EA580C', '#18191F', '#F8FAFC', '#18191F', '#EA580C'], ['solid', 'v_neck', '#F8FAFC', '#EA580C', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // AFC Eskilstuna
  2732: mkKit('FALKENBERG', ['solid', 'crew', '#FACC15', '#F8FAFC', '#18191F', '#F8FAFC', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Falkenbergs FF
  2733: mkKit('TROLLHÄTTAN', ['solid', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // FC Trollhättan
  2734: mkKit('LUND', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Lunds BK
  2735: mkKit('SÖDERTÄLJE', ['solid', 'crew', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Nordic United FC
  2736: mkKit('BAUHAUS', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'boxed'), // IF Brommapojkarna
};
