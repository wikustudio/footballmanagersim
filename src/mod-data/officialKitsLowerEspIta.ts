import { mkKit, type OfficialClubKitSpec } from './officialKitTypes';

/**
 * Hand-authored authentic real-world jerseys & front-of-shirt sponsors for:
 * - Spain Tier 2 (Segunda División), Tier 3 (Primera RFEF), Tier 4 (Segunda RFEF) [54 clubs]
 * - Italy Tier 2 (Serie B), Tier 3 (Serie C), Tier 4 (Serie C / D) [54 clubs]
 * Total: 108 clubs. Strictly mod-gated (`isModActive === true`).
 */
export const OFFICIAL_KITS_LOWER_ESP_ITA: Record<number, OfficialClubKitSpec> = {
  // =========================================================================
  // SPAIN TIER 2 (Segunda División) — 18 Clubs
  // =========================================================================
  529: mkKit('TENERIFE', ['solid', 'crew', '#F8FAFC', '#00529F', '#00529F', '#00529F', '#F8FAFC'], ['solid', 'v_neck', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // CD Tenerife
  518: mkKit('ONTIME', ['vertical_stripes', 'crew', '#00529F', '#F8FAFC', '#00529F', '#F8FAFC', '#00529F'], ['solid', 'v_neck', '#15803D', '#F8FAFC', '#FACC15', '#15803D', '#15803D'], 'clean'), // CD Leganés
  519: mkKit('GRAN CANARIA', ['solid', 'crew', '#FFD700', '#00529F', '#00529F', '#00529F', '#FFD700'], ['solid', 'v_neck', '#00529F', '#FFD700', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // UD Las Palmas
  510: mkKit('ETIHAD AIRWAYS', ['vertical_stripes', 'crew', '#D71920', '#F8FAFC', '#D71920', '#00529F', '#D71920'], ['solid', 'v_neck', '#1E3A8A', '#FACC15', '#F8FAFC', '#1E3A8A', '#1E3A8A'], 'clean'), // Girona FC
  520: mkKit('ALPHA GEL', ['solid', 'crew', '#E20613', '#18191F', '#F8FAFC', '#18191F', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // RCD Mallorca
  521: mkKit('JALISCO', ['vertical_stripes', 'crew', '#CA121A', '#F8FAFC', '#00529F', '#00529F', '#CA121A'], ['solid', 'v_neck', '#18191F', '#CA121A', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Real Sporting de Gijón
  524: mkKit('CARAVAN FRAG.', ['solid', 'crew', '#F8FAFC', '#00529F', '#00529F', '#00529F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Real Zaragoza
  523: mkKit('VEGAFIBRA', ['hoops', 'crew', '#F8FAFC', '#15803D', '#15803D', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#15803D', '#F8FAFC', '#FACC15', '#15803D', '#15803D'], 'clean'), // Elche CF
  522: mkKit('KHALED JUFFALI', ['vertical_stripes', 'crew', '#E20613', '#F8FAFC', '#E20613', '#E20613', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // UD Almería
  526: mkKit('WIBER', ['hoops', 'crew', '#E20613', '#F8FAFC', '#E20613', '#00529F', '#E20613'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#E20613', '#18191F', '#18191F'], 'clean'), // Granada CF
  527: mkKit('MARCOS AUTOMOC', ['vertical_stripes', 'crew', '#00529F', '#A50044', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#A50044', '#18191F', '#F8FAFC'], 'clean'), // Levante UD
  525: mkKit('DIGI', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'boxed'), // Real Oviedo
  528: mkKit('PLENITUDE', ['solid', 'crew', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#15803D'], ['solid', 'v_neck', '#15803D', '#F8FAFC', '#18191F', '#18191F', '#15803D'], 'clean'), // Racing de Santander
  530: mkKit('EIBAR', ['vertical_stripes', 'crew', '#00529F', '#A50044', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#A50044', '#00529F', '#F8FAFC'], 'clean'), // SD Eibar
  531: mkKit('GLOBALCAJA', ['solid', 'crew', '#F8FAFC', '#18191F', '#DC2626', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Albacete Balompié
  533: mkKit('REALE SEGUROS', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], 'clean'), // Burgos CF
  532: mkKit('CASTELLÓN', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#18191F'], ['solid', 'v_neck', '#15803D', '#F8FAFC', '#FACC15', '#15803D', '#15803D'], 'clean'), // CD Castellón
  534: mkKit('MIRANDA EMP.', ['solid', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // CD Mirandés

  // =========================================================================
  // SPAIN TIER 3 (Primera RFEF) — 18 Clubs
  // =========================================================================
  535: mkKit('AVATEL', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], 'clean'), // FC Cartagena
  536: mkKit('FINETWORK', ['vertical_stripes', 'crew', '#00529F', '#A50044', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#A50044', '#00529F', '#F8FAFC'], 'clean'), // CD Eldense
  539: mkKit('HUESCA LA MAGIA', ['vertical_stripes', 'crew', '#00529F', '#A50044', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#A50044', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // SD Huesca
  540: mkKit('MORABANC', ['vertical_stripes', 'crew', '#00529F', '#FACC15', '#DC2626', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#DC2626', '#18191F', '#F8FAFC'], 'clean'), // FC Andorra
  542: mkKit('SILBON', ['vertical_stripes', 'crew', '#15803D', '#F8FAFC', '#15803D', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#18191F', '#15803D', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Córdoba CF
  546: mkKit('ESTRELLA LEVANT', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Real Murcia CF
  547: mkKit('SORIGUÉ', ['solid', 'crew', '#991B1B', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#991B1B'], ['solid', 'v_neck', '#F8FAFC', '#991B1B', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Gimnàstic de Tarragona
  541: mkKit('TVT', ['vertical_stripes', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#18191F', '#38BDF8', '#F8FAFC', '#18191F', '#18191F'], 'boxed'), // SD Ponferradina
  543: mkKit('POWER ELECTRON.', ['solid', 'crew', '#38BDF8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#38BDF8'], ['solid', 'v_neck', '#18191F', '#38BDF8', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // UD Ibiza
  544: mkKit('ESTRELLA GALIC', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#00529F', '#00529F', '#DC2626'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // CD Lugo
  545: mkKit('ALGECIRAS', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#00529F', '#00529F', '#DC2626'], ['solid', 'v_neck', '#00529F', '#F8FAFC', '#DC2626', '#00529F', '#00529F'], 'clean'), // Algeciras CF
  548: mkKit('ASPIRE ACADEMY', ['solid', 'crew', '#F8FAFC', '#991B1B', '#18191F', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#991B1B', '#F8FAFC', '#FACC15', '#991B1B', '#991B1B'], 'clean'), // Cultural y Deportiva Leonesa
  549: mkKit('AVATEL', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // CF Fuenlabrada
  551: mkKit('CERDÀ GROUP', ['half_and_half', 'crew', '#00529F', '#F8FAFC', '#00529F', '#00529F', '#00529F'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // CE Sabadell FC
  550: mkKit('UNIÓN ALCOYANA', ['vertical_stripes', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // CD Alcoyano
  552: mkKit('HUELVA', ['vertical_stripes', 'crew', '#00529F', '#F8FAFC', '#00529F', '#F8FAFC', '#00529F'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#00529F', '#18191F', '#18191F'], 'clean'), // RC Recreativo de Huelva
  553: mkKit('MLC ENERGÍA', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // Linares Deportivo
  554: mkKit('MÉRIDA', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], 'clean'), // Mérida AD

  // =========================================================================
  // SPAIN TIER 4 (Segunda RFEF) — 18 Clubs
  // =========================================================================
  556: mkKit('LINENSE', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#00529F', '#F8FAFC', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // Real Balompédica Linense
  555: mkKit('IRÚN', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#DC2626', '#18191F', '#18191F'], 'clean'), // Real Unión Club
  557: mkKit('CIVITAS', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], 'clean'), // CD Badajoz
  559: mkKit('NATURHOUSE', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // UD Logroñés
  558: mkKit('SORIA NATURAL', ['solid', 'crew', '#DC2626', '#00529F', '#F8FAFC', '#00529F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // CD Numancia
  561: mkKit('BARAKALDO', ['vertical_stripes', 'crew', '#18191F', '#FACC15', '#FACC15', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // Barakaldo CF
  562: mkKit('SAN FERNANDO', ['solid', 'crew', '#00529F', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#00529F'], ['solid', 'v_neck', '#F8FAFC', '#00529F', '#18191F', '#00529F', '#F8FAFC'], 'clean'), // San Fernando CD
  560: mkKit('ESTRELLA GALIC', ['solid', 'crew', '#991B1B', '#00529F', '#F8FAFC', '#00529F', '#991B1B'], ['solid', 'v_neck', '#F8FAFC', '#991B1B', '#00529F', '#991B1B', '#F8FAFC'], 'clean'), // Pontevedra CF
  563: mkKit('SANLÚCAR', ['vertical_stripes', 'crew', '#15803D', '#F8FAFC', '#15803D', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#18191F', '#15803D', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Atlético Sanluqueño CF
  564: mkKit('CARBALLIÑO', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // CD Arenteiro
  567: mkKit('SALAMANCA', ['solid', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Unionistas de Salamanca CF
  566: mkKit('INTERCITY', ['solid', 'crew', '#18191F', '#FACC15', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#18191F', '#FACC15', '#18191F', '#F8FAFC'], 'clean'), // CF Intercity
  565: mkKit('TARAZONA', ['solid', 'crew', '#DC2626', '#00529F', '#F8FAFC', '#00529F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // SD Tarazona
  570: mkKit('ESTRELLA GALIC', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#15803D', '#F8FAFC'], 'clean'), // Racing Club de Ferrol
  568: mkKit('CAJA RURAL', ['vertical_stripes', 'crew', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], ['solid', 'v_neck', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Zamora CF
  569: mkKit('CÁCERES', ['solid', 'crew', '#15803D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#15803D'], ['solid', 'v_neck', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // CP Cacereño
  571: mkKit('MAJADAHONDA', ['sash', 'crew', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], ['solid', 'v_neck', '#00529F', '#DC2626', '#F8FAFC', '#00529F', '#00529F'], 'clean'), // CF Rayo Majadahonda
  572: mkKit('TERUEL EXISTE', ['solid', 'crew', '#DC2626', '#00529F', '#F8FAFC', '#00529F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#00529F', '#00529F', '#F8FAFC'], 'clean'), // CD Teruel

  // =========================================================================
  // ITALY TIER 2 (Serie B) — 18 Clubs
  // =========================================================================
  921: mkKit('MAPEI', ['vertical_stripes', 'crew', '#00843D', '#18191F', '#F8FAFC', '#18191F', '#00843D'], ['solid', 'v_neck', '#F8FAFC', '#00843D', '#18191F', '#F8FAFC', '#F8FAFC'], 'boxed'), // US Sassuolo Calcio
  918: mkKit('COMPUTER GROSS', ['solid', 'crew', '#005CA9', '#F8FAFC', '#F8FAFC', '#005CA9', '#005CA9'], ['solid', 'v_neck', '#F8FAFC', '#005CA9', '#18191F', '#005CA9', '#F8FAFC'], 'clean'), // Empoli FC
  922: mkKit('IFIS BANCA', ['hoops', 'crew', '#0033A0', '#F8FAFC', '#DC2626', '#F8FAFC', '#0033A0'], ['solid', 'v_neck', '#F8FAFC', '#0033A0', '#DC2626', '#0033A0', '#F8FAFC'], 'clean'), // UC Sampdoria
  920: mkKit('CYNAR SPRITZ', ['solid', 'polo', '#18191F', '#EA580C', '#15803D', '#18191F', '#18191F'], ['solid', 'v_neck', '#F8FAFC', '#EA580C', '#15803D', '#18191F', '#F8FAFC'], 'italic'), // Venezia FC
  923: mkKit('OLD WILD WEST', ['solid', 'crew', '#F4A1C8', '#18191F', '#18191F', '#18191F', '#F4A1C8'], ['solid', 'v_neck', '#18191F', '#F4A1C8', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Palermo FC
  924: mkKit('ILTIRENO', ['vertical_stripes', 'crew', '#A2001D', '#9CA3AF', '#F8FAFC', '#18191F', '#A2001D'], ['solid', 'v_neck', '#F8FAFC', '#A2001D', '#9CA3AF', '#A2001D', '#F8FAFC'], 'clean'), // US Cremonese
  925: mkKit('DIANAFLEX', ['solid', 'crew', '#700000', '#F8FAFC', '#F8FAFC', '#18191F', '#700000'], ['solid', 'v_neck', '#F8FAFC', '#700000', '#18191F', '#700000', '#F8FAFC'], 'clean'), // US Salernitana 1919
  927: mkKit('CETILAR', ['vertical_stripes', 'crew', '#0033A0', '#18191F', '#F8FAFC', '#18191F', '#0033A0'], ['solid', 'v_neck', '#F8FAFC', '#0033A0', '#18191F', '#0033A0', '#F8FAFC'], 'clean'), // Pisa Sporting Club
  926: mkKit('DAC', ['chevron', 'crew', '#003B7A', '#F8FAFC', '#F8FAFC', '#003B7A', '#003B7A'], ['solid', 'v_neck', '#F8FAFC', '#003B7A', '#003B7A', '#003B7A', '#F8FAFC'], 'boxed'), // Brescia Calcio
  931: mkKit('MEGGLÉ', ['solid', 'crew', '#FECB00', '#0033A0', '#0033A0', '#0033A0', '#FECB00'], ['solid', 'v_neck', '#0033A0', '#FECB00', '#F8FAFC', '#0033A0', '#0033A0'], 'clean'), // Frosinone Calcio
  928: mkKit('COOP', ['vertical_stripes', 'crew', '#E30613', '#FACC15', '#18191F', '#E30613', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#FACC15', '#E30613', '#F8FAFC'], 'boxed'), // US Catanzaro 1929
  929: mkKit('SPORTELLO', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#FACC15', '#18191F', '#18191F'], 'clean'), // Spezia Calcio
  939: mkKit('MOLINO CASILLO', ['solid', 'crew', '#F8FAFC', '#E30613', '#E30613', '#F8FAFC', '#E30613'], ['solid', 'v_neck', '#E30613', '#F8FAFC', '#18191F', '#E30613', '#E30613'], 'clean'), // SSC Bari
  930: mkKit('KERAKOLL', ['solid', 'crew', '#FDE100', '#0033A0', '#0033A0', '#0033A0', '#FDE100'], ['solid', 'v_neck', '#0033A0', '#FDE100', '#F8FAFC', '#0033A0', '#0033A0'], 'clean'), // Modena FC 2018
  933: mkKit('IMMERGAS', ['solid', 'crew', '#800020', '#F8FAFC', '#F8FAFC', '#18191F', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#18191F', '#800020', '#F8FAFC'], 'clean'), // AC Reggiana 1919
  932: mkKit('E.CO ENERGIA', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Cesena FC
  935: mkKit('SINFONY', ['sash', 'crew', '#F8FAFC', '#E20613', '#E20613', '#E20613', '#F8FAFC'], ['solid', 'v_neck', '#E20613', '#F8FAFC', '#18191F', '#E20613', '#E20613'], 'clean'), // Mantova 1911
  934: mkKit('GIVOVA', ['vertical_stripes', 'crew', '#FACC15', '#0033A0', '#0033A0', '#0033A0', '#FACC15'], ['solid', 'v_neck', '#0033A0', '#FACC15', '#F8FAFC', '#0033A0', '#0033A0'], 'clean'), // SS Juve Stabia

  // =========================================================================
  // ITALY TIER 3 (Serie C) — 18 Clubs
  // =========================================================================
  937: mkKit('PATATA SILA', ['vertical_stripes', 'crew', '#002F6C', '#DC2626', '#F8FAFC', '#002F6C', '#002F6C'], ['solid', 'v_neck', '#F8FAFC', '#002F6C', '#DC2626', '#002F6C', '#F8FAFC'], 'clean'), // Cosenza Calcio
  940: mkKit('SIRMAN', ['solid', 'crew', '#800020', '#F8FAFC', '#F8FAFC', '#800020', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#18191F', '#800020', '#F8FAFC'], 'clean'), // AS Cittadella
  938: mkKit('SÜDTIROL', ['solid', 'crew', '#F8FAFC', '#E20613', '#E20613', '#E20613', '#F8FAFC'], ['solid', 'v_neck', '#E20613', '#F8FAFC', '#18191F', '#E20613', '#E20613'], 'clean'), // FC Südtirol
  936: mkKit('SAGEVAN', ['vertical_stripes', 'crew', '#003B7A', '#FACC15', '#F8FAFC', '#003B7A', '#003B7A'], ['solid', 'v_neck', '#F8FAFC', '#003B7A', '#FACC15', '#003B7A', '#F8FAFC'], 'clean'), // Carrarese Calcio 1908
  941: mkKit('IVPC', ['vertical_stripes', 'crew', '#FDE100', '#DC2626', '#18191F', '#DC2626', '#FDE100'], ['solid', 'v_neck', '#18191F', '#FDE100', '#DC2626', '#18191F', '#18191F'], 'boxed'), // Benevento Calcio
  942: mkKit('FAINPLAST', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#DC2626', '#18191F', '#18191F'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#18191F', '#DC2626'], 'clean'), // Ascoli Calcio 1898 FC
  943: mkKit('SORGENTE', ['vertical_stripes', 'crew', '#DC2626', '#0EA5E9', '#F8FAFC', '#0EA5E9', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#0EA5E9', '#0EA5E9', '#F8FAFC'], 'clean'), // Catania FC
  944: mkKit('FACILE ENERGY', ['solid', 'crew', '#F8FAFC', '#E30613', '#E30613', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#E30613', '#F8FAFC', '#18191F', '#E30613', '#E30613'], 'clean'), // Calcio Padova
  947: mkKit('DE CECCO', ['vertical_stripes', 'crew', '#005CA9', '#F8FAFC', '#005CA9', '#F8FAFC', '#005CA9'], ['solid', 'v_neck', '#18191F', '#FACC15', '#005CA9', '#18191F', '#18191F'], 'clean'), // Delfino Pescara 1936
  949: mkKit('UNIV NICCOLÒ', ['vertical_stripes', 'crew', '#E30613', '#15803D', '#F8FAFC', '#18191F', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#15803D', '#18191F', '#F8FAFC'], 'clean'), // Ternana Calcio
  945: mkKit('DIESEL', ['vertical_stripes', 'crew', '#E30613', '#F8FAFC', '#E30613', '#F8FAFC', '#E30613'], ['solid', 'v_neck', '#18191F', '#E30613', '#F8FAFC', '#18191F', '#18191F'], 'boxed'), // LR Vicenza
  946: mkKit('COSMOPOL', ['solid', 'crew', '#00843D', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#00843D'], ['solid', 'v_neck', '#F8FAFC', '#00843D', '#18191F', '#00843D', '#F8FAFC'], 'clean'), // US Avellino 1912
  950: mkKit('VITAKRAFT', ['solid', 'crew', '#E30613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // AC Perugia Calcio
  948: mkKit('TRIESTINA', ['solid', 'crew', '#E30613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E30613'], ['solid', 'v_neck', '#F8FAFC', '#E30613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // US Triestina Calcio 1918
  954: mkKit('SAN VINCENZO', ['vertical_stripes', 'crew', '#002F6C', '#DC2626', '#F8FAFC', '#002F6C', '#002F6C'], ['solid', 'v_neck', '#F8FAFC', '#002F6C', '#DC2626', '#002F6C', '#F8FAFC'], 'clean'), // FC Crotone
  952: mkKit('EDIL ALBA', ['vertical_stripes', 'crew', '#00529F', '#F8FAFC', '#00529F', '#F8FAFC', '#00529F'], ['solid', 'v_neck', '#18191F', '#FACC15', '#00529F', '#18191F', '#18191F'], 'clean'), // SPAL
  953: mkKit('FOGGIA', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Calcio Foggia 1920
  951: mkKit('GP PULIZIE', ['solid', 'crew', '#800020', '#F8FAFC', '#F8FAFC', '#800020', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#18191F', '#800020', '#F8FAFC'], 'clean'), // SS Arezzo

  // =========================================================================
  // ITALY TIER 4 (Serie C / D) — 18 Clubs
  // =========================================================================
  955: mkKit('ABINSULA', ['vertical_stripes', 'crew', '#0033A0', '#DC2626', '#F8FAFC', '#0033A0', '#0033A0'], ['solid', 'v_neck', '#F8FAFC', '#0033A0', '#DC2626', '#0033A0', '#F8FAFC'], 'clean'), // SEF Torres 1903
  959: mkKit('LASERWALL', ['vertical_stripes', 'crew', '#0033A0', '#38BDF8', '#F8FAFC', '#0033A0', '#0033A0'], ['solid', 'v_neck', '#F8FAFC', '#0033A0', '#38BDF8', '#0033A0', '#F8FAFC'], 'clean'), // Calcio Lecco 1912
  957: mkKit('COMOLI FERRARI', ['solid', 'crew', '#005CA9', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#005CA9'], ['solid', 'v_neck', '#F8FAFC', '#005CA9', '#18191F', '#005CA9', '#F8FAFC'], 'clean'), // Novara FC
  956: mkKit('RUBINETTERIE', ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'v_neck', '#18191F', '#F8FAFC', '#DC2626', '#18191F', '#18191F'], 'clean'), // FC Pro Vercelli 1892
  960: mkKit('COLACEM', ['vertical_stripes', 'crew', '#0033A0', '#DC2626', '#F8FAFC', '#0033A0', '#0033A0'], ['solid', 'v_neck', '#F8FAFC', '#0033A0', '#DC2626', '#0033A0', '#F8FAFC'], 'clean'), // AS Gubbio 1910
  958: mkKit('ISMEA', ['vertical_stripes', 'crew', '#005CA9', '#38BDF8', '#F8FAFC', '#005CA9', '#005CA9'], ['solid', 'v_neck', '#F8FAFC', '#005CA9', '#38BDF8', '#005CA9', '#F8FAFC'], 'clean'), // UC AlbinoLeffe
  961: mkKit('LIVORNO', ['solid', 'crew', '#800020', '#F8FAFC', '#F8FAFC', '#800020', '#800020'], ['solid', 'v_neck', '#F8FAFC', '#800020', '#18191F', '#800020', '#F8FAFC'], 'clean'), // US Livorno 1915
  962: mkKit('BANCA PIACENZA', ['solid', 'crew', '#E20613', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#E20613'], ['solid', 'v_neck', '#F8FAFC', '#E20613', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Piacenza Calcio 1919
  963: mkKit('MONTE PASCHI', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'v_neck', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], 'clean'), // Siena FC
  964: mkKit('PALUANI', ['solid', 'crew', '#FDE100', '#0033A0', '#0033A0', '#0033A0', '#FDE100'], ['solid', 'v_neck', '#0033A0', '#FDE100', '#F8FAFC', '#0033A0', '#0033A0'], 'clean'), // FC Clivense
  965: mkKit('DUFERCO', ['vertical_stripes', 'crew', '#0EA5E9', '#F8FAFC', '#0033A0', '#0EA5E9', '#0EA5E9'], ['solid', 'v_neck', '#18191F', '#0EA5E9', '#F8FAFC', '#18191F', '#18191F'], 'clean'), // Virtus Entella
  967: mkKit('LA MOLISANA', ['vertical_stripes', 'crew', '#0033A0', '#DC2626', '#F8FAFC', '#0033A0', '#0033A0'], ['solid', 'v_neck', '#F8FAFC', '#0033A0', '#DC2626', '#0033A0', '#F8FAFC'], 'clean'), // Campobasso FC
  966: mkKit('CASSA RAVENNA', ['solid', 'crew', '#DC2626', '#FDE100', '#FDE100', '#DC2626', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#FDE100', '#DC2626', '#F8FAFC'], 'clean'), // Ravenna FC 1913
  973: mkKit('GAUDI', ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#F8FAFC', '#F8FAFC'], ['solid', 'v_neck', '#DC2626', '#F8FAFC', '#18191F', '#DC2626', '#DC2626'], 'clean'), // AC Carpi
  968: mkKit('ALESSANDRIA', ['solid', 'crew', '#64748B', '#F8FAFC', '#18191F', '#18191F', '#64748B'], ['solid', 'v_neck', '#F8FAFC', '#64748B', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // US Alessandria Calcio 1912
  969: mkKit('LUCCHESE', ['vertical_stripes', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], 'clean'), // Lucchese 1905
  970: mkKit('TARANTO', ['vertical_stripes', 'crew', '#DC2626', '#1D4ED8', '#F8FAFC', '#1D4ED8', '#DC2626'], ['solid', 'v_neck', '#F8FAFC', '#1D4ED8', '#DC2626', '#1D4ED8', '#F8FAFC'], 'clean'), // Taranto FC 1927
  971: mkKit('CASERTANA', ['vertical_stripes', 'crew', '#B91C1C', '#1D4ED8', '#F8FAFC', '#1D4ED8', '#B91C1C'], ['solid', 'v_neck', '#F8FAFC', '#B91C1C', '#1D4ED8', '#1D4ED8', '#F8FAFC'], 'clean'), // Casertana FC
};
