import { mkKit, type OfficialClubKitSpec } from './officialKitTypes';

/**
 * Official mod Home & Away jerseys + front-of-shirt sponsors for the Tier 2 expansion:
 * - Austria Tier 2 (2. Liga, 1619–1636)
 * - Switzerland Tier 2 (Challenge League, 1719–1736)
 * - Slovakia Tier 2 (2. Liga, 3419–3436)
 * - Croatia Tier 2 (Prva NL, 3519–3536)
 * - Greece Tier 2 (Super League 2, 3619–3636)
 * Strictly gated behind `isModActive === true`.
 */
export const OFFICIAL_KITS_TIER2_EXPANSION: Record<number, OfficialClubKitSpec> = {
  // === AUT Tier 2: 2. Liga (1619–1636) ===
  1619: mkKit('UNIQA', ['vertical_stripes', 'crew', '#003366', '#FFD100', '#003366', '#003366', '#FFD100'], ['solid', 'v_neck', '#F8FAFC', '#003366', '#FFD100', '#F8FAFC', '#F8FAFC']), // First Vienna FC
  1620: mkKit('MGG', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // Grazer AK 1902
  1621: mkKit('TIWAG', ['solid', 'crew', '#007A33', '#18191F', '#F8FAFC', '#18191F', '#007A33'], ['solid', 'v_neck', '#18191F', '#007A33', '#F8FAFC', '#18191F', '#18191F']), // FC Wacker Innsbruck
  1622: mkKit('MURAUER', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#CC0000'], ['solid', 'v_neck', '#0F172A', '#CC0000', '#F8FAFC', '#0F172A', '#0F172A']), // Kapfenberger SV 1919
  1623: mkKit('WIEN ENERGIE', ['vertical_stripes', 'crew', '#003399', '#F8FAFC', '#003399', '#003399', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#38BDF8', '#F8FAFC', '#18191F', '#18191F']), // Floridsdorfer AC
  1624: mkKit('ERTL GLAS', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // SKU Amstetten
  1625: mkKit('MAXGLAN', ['solid', 'crew', '#660099', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#660099'], ['solid', 'v_neck', '#F8FAFC', '#660099', '#18191F', '#F8FAFC', '#F8FAFC']), // SV Austria Salzburg
  1626: mkKit('STIEGL', ['vertical_stripes', 'crew', '#CC0000', '#18191F', '#F8FAFC', '#18191F', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // ASK Voitsberg
  1627: mkKit('WELS ENERGIE', ['solid', 'crew', '#C8102E', '#F8FAFC', '#F8FAFC', '#18191F', '#C8102E'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F']), // FC Hertha Wels
  1628: mkKit('HYPO NÖ', ['solid', 'crew', '#FACC15', '#003366', '#003366', '#003366', '#FACC15'], ['solid', 'v_neck', '#003366', '#FACC15', '#F8FAFC', '#003366', '#003366']), // SV Stripfing
  1629: mkKit('BAUWELT', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#008000'], ['solid', 'v_neck', '#18191F', '#008000', '#F8FAFC', '#18191F', '#18191F']), // SV Mattersburg
  1630: mkKit('PANONNIA', ['solid', 'crew', '#007A3D', '#F8FAFC', '#F8FAFC', '#007A3D', '#007A3D'], ['solid', 'v_neck', '#F8FAFC', '#007A3D', '#18191F', '#F8FAFC', '#F8FAFC']), // SC Neusiedl am See 1919
  1631: mkKit('KÖSTENDORF', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#FACC15', '#003399', '#18191F', '#003399', '#003399']), // Union Gurten
  1632: mkKit('SILBERSTADT', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#CC0000', '#18191F', '#18191F'], ['solid', 'v_neck', '#38BDF8', '#0F172A', '#F8FAFC', '#0F172A', '#38BDF8']), // SC Schwaz
  1633: mkKit('BILLA', ['solid', 'crew', '#0066CC', '#F8FAFC', '#F8FAFC', '#0066CC', '#0066CC'], ['solid', 'v_neck', '#F8FAFC', '#0066CC', '#18191F', '#F8FAFC', '#F8FAFC']), // SC Wiener Viktoria
  1634: mkKit('LICHT L', ['solid', 'crew', '#0055A4', '#F8FAFC', '#F8FAFC', '#0055A4', '#0055A4'], ['solid', 'v_neck', '#FACC15', '#0055A4', '#18191F', '#0055A4', '#0055A4']), // SV Lafnitz
  1635: mkKit('STEYR MOTORS', ['vertical_stripes', 'crew', '#CC0000', '#F8FAFC', '#18191F', '#18191F', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // SK Vorwärts Steyr
  1636: mkKit('OTTAKRINGER', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15']), // Wiener Sport-Club

  // === SUI Tier 2: Challenge League (1719–1736) ===
  1719: mkKit('VAUDOISE', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // FC Stade Lausanne Ouchy
  1720: mkKit('WEBER', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#CC0000', '#F8FAFC', '#F8FAFC', '#18191F', '#CC0000']), // FC Wil 1900
  1721: mkKit('SIG', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // Étoile Carouge FC
  1722: mkKit('MIGROS', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F']), // FC Stade Nyonnais
  1723: mkKit('RAIFFEISEN', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#0F172A', '#38BDF8', '#F8FAFC', '#0F172A', '#0F172A']), // FC Rapperswil-Jona
  1724: mkKit('KRIENS BAHN', ['vertical_stripes', 'crew', '#008000', '#F8FAFC', '#18191F', '#008000', '#008000'], ['solid', 'v_neck', '#18191F', '#008000', '#F8FAFC', '#18191F', '#18191F']), // SC Kriens
  1725: mkKit('NESTLÉ', ['solid', 'crew', '#FACC15', '#003399', '#003399', '#003399', '#FACC15'], ['solid', 'v_neck', '#003399', '#FACC15', '#F8FAFC', '#003399', '#003399']), // FC Vevey-Sports
  1726: mkKit('OMEGA', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#CC0000'], ['solid', 'v_neck', '#18191F', '#CC0000', '#F8FAFC', '#18191F', '#18191F']), // FC Biel-Bienne
  1727: mkKit('TICINO', ['solid', 'crew', '#003399', '#CC0000', '#F8FAFC', '#003399', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#CC0000', '#F8FAFC', '#F8FAFC']), // FC Chiasso
  1728: mkKit('AXA', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#18191F', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // FC Baden
  1729: mkKit('ST GALLER', ['vertical_stripes', 'crew', '#008000', '#F8FAFC', '#008000', '#008000', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#008000', '#F8FAFC', '#18191F', '#18191F']), // SC Brühl
  1730: mkKit('ZUGER KB', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#0F172A', '#CC0000', '#F8FAFC', '#0F172A', '#0F172A']), // SC Cham
  1731: mkKit('AARGAUER', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // FC Wohlen
  1732: mkKit('JURA', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F']), // SR Delémont
  1733: mkKit('GRUYÈRE', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // FC Bulle
  1734: mkKit('BEKB', ['solid', 'crew', '#0066CC', '#F8FAFC', '#F8FAFC', '#0066CC', '#0066CC'], ['solid', 'v_neck', '#FACC15', '#0066CC', '#18191F', '#0066CC', '#0066CC']), // FC Breitenrain
  1735: mkKit('BCV', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#F8FAFC', '#F8FAFC']), // FC Bavois
  1736: mkKit('LUGANO NET', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#18191F', '#008000', '#F8FAFC', '#18191F', '#18191F']), // FC Paradiso

  // === SVK Tier 2: 2. Liga (3419–3436) ===
  3419: mkKit('SLOVALCO', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // FK Pohronie
  3420: mkKit('CONTINENTAL', ['solid', 'crew', '#0066CC', '#F8FAFC', '#F8FAFC', '#0066CC', '#0066CC'], ['solid', 'v_neck', '#FACC15', '#0066CC', '#18191F', '#0066CC', '#0066CC']), // MŠK Púchov
  3421: mkKit('MYJAVA', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#CC0000', '#F8FAFC', '#F8FAFC', '#18191F', '#CC0000']), // TJ Spartak Myjava
  3422: mkKit('NIKÉ', ['solid', 'crew', '#0066CC', '#F8FAFC', '#F8FAFC', '#0066CC', '#0066CC'], ['solid', 'v_neck', '#F8FAFC', '#0066CC', '#18191F', '#F8FAFC', '#F8FAFC']), // ŠKF Sereď
  3423: mkKit('TATRY', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#0F172A', '#CC0000', '#F8FAFC', '#0F172A', '#0F172A']), // MFK Tatran Liptovský Mikuláš
  3424: mkKit('FLUMINENSE', ['vertical_stripes', 'crew', '#003399', '#F8FAFC', '#CC0000', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // ŠTK 1914 Šamorín
  3425: mkKit('CHEMES', ['solid', 'crew', '#003399', '#FACC15', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#FACC15', '#003399', '#18191F', '#003399', '#003399']), // FK Humenné
  3426: mkKit('POVAŽIE', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // MŠK Považská Bystrica
  3427: mkKit('MALŽENICE', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#18191F', '#008000', '#F8FAFC', '#18191F', '#18191F']), // OFK Malženice
  3428: mkKit('REDFOX', ['solid', 'crew', '#CC0000', '#18191F', '#F8FAFC', '#18191F', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // Stará Ľubovňa Redfox FC
  3429: mkKit('SLAVOJ', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#FACC15', '#003399', '#18191F', '#003399', '#003399']), // FK Slavoj Trebišov
  3430: mkKit('BUČINA', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#0F172A', '#38BDF8', '#F8FAFC', '#0F172A', '#0F172A']), // MFK Zvolen
  3431: mkKit('ŠARIŠ', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // Partizán Bardejov
  3432: mkKit('ZVS', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#FACC15', '#003399', '#18191F', '#003399', '#003399']), // MFK Dubnica
  3433: mkKit('AQUACITY', ['solid', 'crew', '#003399', '#38BDF8', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // FK Poprad
  3434: mkKit('BUKÓZA', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#F8FAFC', '#F8FAFC']), // MFK Vranov nad Topľou
  3435: mkKit('ORAVA', ['solid', 'crew', '#0066CC', '#F8FAFC', '#F8FAFC', '#0066CC', '#0066CC'], ['solid', 'v_neck', '#F8FAFC', '#0066CC', '#18191F', '#F8FAFC', '#F8FAFC']), // MFK Dolný Kubín
  3436: mkKit('TIPOS', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#18191F', '#CC0000', '#F8FAFC', '#18191F', '#18191F']), // FK Rača Bratislava

  // === CRO Tier 2: Prva NL (3519–3536) ===
  3519: mkKit('SUPERSPORT', ['solid', 'crew', '#0066CC', '#F8FAFC', '#F8FAFC', '#0066CC', '#0066CC'], ['solid', 'v_neck', '#F8FAFC', '#0066CC', '#18191F', '#F8FAFC', '#F8FAFC']), // NK Dugopolje
  3520: mkKit('INA', ['vertical_stripes', 'crew', '#CC0000', '#F8FAFC', '#CC0000', '#CC0000', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#CC0000', '#F8FAFC', '#18191F', '#18191F']), // HNK Segesta Sisak
  3521: mkKit('DALMACIJA', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#0F172A', '#CC0000', '#F8FAFC', '#0F172A', '#0F172A']), // NK Zagora Unešić
  3522: mkKit('KUTJEVO', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // NK Slavonija Požega
  3523: mkKit('ZAGREB', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#FACC15', '#003399', '#18191F', '#003399', '#003399']), // NK Jarun Zagreb
  3524: mkKit('CEMEX', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // NK Solin
  3525: mkKit('LIBURNIA', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#CC0000', '#F8FAFC', '#F8FAFC', '#18191F', '#CC0000']), // NK Opatija
  3526: mkKit('PSK', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // NK Kustošija
  3527: mkKit('SIGET', ['solid', 'crew', '#18191F', '#CC0000', '#F8FAFC', '#18191F', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#CC0000', '#F8FAFC', '#F8FAFC']), // NK Hrvatski Dragovoljac
  3528: mkKit('ZAPREŠIĆ', ['solid', 'crew', '#FACC15', '#003399', '#003399', '#003399', '#FACC15'], ['solid', 'v_neck', '#003399', '#FACC15', '#F8FAFC', '#003399', '#003399']), // NK Inter Zaprešić
  3529: mkKit('BJELOVAR', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#0F172A', '#CC0000', '#F8FAFC', '#0F172A', '#0F172A']), // NK Mladost Ždralovi
  3530: mkKit('KRON', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // NK Bjelovar
  3531: mkKit('LUKA PLOČE', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#FACC15', '#003399', '#18191F', '#003399', '#003399']), // NK Jadran Luka Ploče
  3532: mkKit('ĐURO ĐAKOVIĆ', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // NK Marsonia Slavonski Brod
  3533: mkKit('ADRIATIC', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // HNK Zadar
  3534: mkKit('TRNJE', ['solid', 'crew', '#0066CC', '#F8FAFC', '#F8FAFC', '#0066CC', '#0066CC'], ['solid', 'v_neck', '#F8FAFC', '#0066CC', '#18191F', '#F8FAFC', '#F8FAFC']), // NK Trnje Zagreb
  3535: mkKit('GROBNIK', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#18191F', '#CC0000', '#F8FAFC', '#18191F', '#18191F']), // NK Grobničan
  3536: mkKit('OSJEČKO', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#18191F', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // NK Zrinski Osječko 1664

  // === GRE Tier 2: Super League 2 (3619–3636) ===
  3619: mkKit('KIFISIA', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // AE Kifisia FC
  3620: mkKit('BETSSON', ['vertical_stripes', 'crew', '#CC0000', '#003399', '#F8FAFC', '#003399', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#003399', '#F8FAFC', '#F8FAFC']), // Panionios FC
  3621: mkKit('MESSINIA', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15']), // Kalamata FC
  3622: mkKit('SMYRNI', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // Apollon Smyrnis
  3623: mkKit('THRACE', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#18191F', '#CC0000', '#F8FAFC', '#18191F', '#18191F']), // Xanthi FC
  3624: mkKit('CRETA', ['solid', 'crew', '#0066CC', '#F8FAFC', '#F8FAFC', '#0066CC', '#0066CC'], ['solid', 'v_neck', '#F8FAFC', '#0066CC', '#18191F', '#F8FAFC', '#F8FAFC']), // Chania FC
  3625: mkKit('ATTICA', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // Egaleo FC
  3626: mkKit('ELPEDISON', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#0F172A', '#CC0000', '#F8FAFC', '#0F172A', '#0F172A']), // GS Ilioupoli
  3627: mkKit('VOLOS PORT', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // Niki Volos FC
  3628: mkKit('MACEDONIA', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#F8FAFC', '#008000', '#18191F', '#F8FAFC', '#F8FAFC']), // Makedonikos FC
  3629: mkKit('CHALASTRA', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#18191F', '#CC0000', '#F8FAFC', '#18191F', '#18191F']), // Kampaniakos FC
  3630: mkKit('THESSALIA', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F']), // Anagennisi Karditsa
  3631: mkKit('RHODES', ['vertical_stripes', 'crew', '#003399', '#CC0000', '#F8FAFC', '#003399', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#CC0000', '#F8FAFC', '#F8FAFC']), // Diagoras Rodos
  3632: mkKit('PATRAS', ['vertical_stripes', 'crew', '#CC0000', '#18191F', '#F8FAFC', '#18191F', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // Panachaiki FC
  3633: mkKit('AEGEAN', ['solid', 'crew', '#003399', '#F8FAFC', '#F8FAFC', '#003399', '#003399'], ['solid', 'v_neck', '#F8FAFC', '#003399', '#18191F', '#F8FAFC', '#F8FAFC']), // Kavala FC
  3634: mkKit('ARGOS', ['solid', 'crew', '#008000', '#F8FAFC', '#F8FAFC', '#008000', '#008000'], ['solid', 'v_neck', '#18191F', '#008000', '#F8FAFC', '#18191F', '#18191F']), // Panargiakos FC
  3635: mkKit('OPAP', ['vertical_stripes', 'crew', '#CC0000', '#F8FAFC', '#CC0000', '#CC0000', '#F8FAFC'], ['solid', 'v_neck', '#0F172A', '#CC0000', '#F8FAFC', '#0F172A', '#0F172A']), // Olympiacos Volou FC
  3636: mkKit('PLATANIAS', ['solid', 'crew', '#CC0000', '#F8FAFC', '#F8FAFC', '#CC0000', '#CC0000'], ['solid', 'v_neck', '#F8FAFC', '#CC0000', '#18191F', '#F8FAFC', '#F8FAFC']), // Platanias FC
};
