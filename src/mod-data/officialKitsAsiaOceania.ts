import { mkKit, type OfficialClubKitSpec } from './officialKitTypes';

/**
 * Official mod-only kits & real-world front-of-shirt sponsors for Asia & Oceania Tier 1 clubs:
 * JPN (18), KOR (18), AUS (18), IDN (18), IND (18) = 90 clubs.
 * Strictly gated behind `isModActive === true`.
 */
export const OFFICIAL_KITS_ASIA_OCEANIA: Record<number, OfficialClubKitSpec> = {
  // ── JAPAN — J1 League (18) ──
  2001: mkKit('RAKUTEN', ['solid', 'crew', '#9B002B', '#18191F', '#F8FAFC', '#18191F', '#9B002B'], ['solid', 'crew', '#F8FAFC', '#9B002B', '#9B002B', '#18191F', '#F8FAFC']), // Vissel Kobe
  2002: mkKit('NISSAN', ['solid', 'v_neck', '#003DA5', '#E60012', '#F8FAFC', '#F8FAFC', '#E60012'], ['solid', 'v_neck', '#F8FAFC', '#003DA5', '#003DA5', '#003DA5', '#F8FAFC']), // Yokohama F. Marinos
  2003: mkKit('FUJITSU', ['vertical_stripes', 'crew', '#00A0E9', '#18191F', '#F8FAFC', '#18191F', '#00A0E9'], ['solid', 'crew', '#F8FAFC', '#00A0E9', '#18191F', '#18191F', '#F8FAFC']), // Kawasaki Frontale
  2004: mkKit('POLUS', ['solid', 'crew', '#D71920', '#18191F', '#F8FAFC', '#F8FAFC', '#18191F'], ['solid', 'crew', '#F8FAFC', '#D71920', '#18191F', '#18191F', '#F8FAFC']), // Urawa Red Diamonds
  2005: mkKit('LIXIL', ['solid', 'v_neck', '#990026', '#1E3A8A', '#D4AF37', '#1E3A8A', '#990026'], ['solid', 'v_neck', '#F8FAFC', '#990026', '#990026', '#990026', '#F8FAFC']), // Kashima Antlers
  2006: mkKit('EDION', ['solid', 'crew', '#522D80', '#3B1E5E', '#F8FAFC', '#522D80', '#522D80'], ['solid', 'crew', '#F8FAFC', '#522D80', '#522D80', '#18191F', '#F8FAFC']), // Sanfrecce Hiroshima
  2007: mkKit('PANASONIC', ['vertical_stripes', 'crew', '#0033A0', '#18191F', '#F8FAFC', '#18191F', '#0033A0'], ['solid', 'crew', '#F8FAFC', '#0033A0', '#0033A0', '#0033A0', '#F8FAFC']), // Gamba Osaka
  2008: mkKit('YANMAR', ['solid', 'v_neck', '#E51A7A', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#E51A7A'], ['solid', 'v_neck', '#F8FAFC', '#E51A7A', '#1E3A8A', '#1E3A8A', '#F8FAFC']), // Cerezo Osaka
  2009: mkKit('TOKYO GAS', ['vertical_stripes', 'crew', '#0033A0', '#E60012', '#F8FAFC', '#0033A0', '#0033A0'], ['solid', 'crew', '#F8FAFC', '#0033A0', '#E60012', '#18191F', '#F8FAFC']), // FC Tokyo
  2010: mkKit('TOYOTA', ['solid', 'crew', '#E60012', '#F59E0B', '#FACC15', '#E60012', '#E60012'], ['solid', 'crew', '#F8FAFC', '#E60012', '#18191F', '#18191F', '#F8FAFC']), // Nagoya Grampus
  2011: mkKit('CYBERAGENT', ['solid', 'crew', '#004EA2', '#D4AF37', '#F8FAFC', '#004EA2', '#004EA2'], ['solid', 'crew', '#F8FAFC', '#004EA2', '#D4AF37', '#18191F', '#F8FAFC']), // FC Machida Zelvia
  2012: mkKit('KYOCERA', ['solid', 'crew', '#6D2077', '#18191F', '#F8FAFC', '#6D2077', '#6D2077'], ['solid', 'crew', '#F8FAFC', '#6D2077', '#6D2077', '#6D2077', '#F8FAFC']), // Kyoto Sanga FC
  2013: mkKit('HITACHI', ['solid', 'v_neck', '#FFD100', '#18191F', '#18191F', '#18191F', '#FFD100'], ['solid', 'v_neck', '#18191F', '#FFD100', '#FFD100', '#18191F', '#18191F']), // Kashiwa Reysol
  2014: mkKit('SHIN NIHON', ['solid', 'crew', '#0C2340', '#CBD5E1', '#F8FAFC', '#0C2340', '#0C2340'], ['solid', 'crew', '#F8FAFC', '#0C2340', '#0C2340', '#0C2340', '#F8FAFC']), // Avispa Fukuoka
  2015: mkKit('MELDIA', ['solid', 'crew', '#65B32E', '#004EA2', '#F8FAFC', '#004EA2', '#65B32E'], ['solid', 'crew', '#F8FAFC', '#65B32E', '#004EA2', '#004EA2', '#F8FAFC']), // Shonan Bellmare
  2016: mkKit('ISHIYA', ['vertical_stripes', 'crew', '#D71920', '#18191F', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#D71920', '#18191F', '#18191F', '#F8FAFC']), // Hokkaido Consadole Sapporo
  2017: mkKit('KIMURA', ['solid', 'crew', '#009FE3', '#EC4899', '#F8FAFC', '#009FE3', '#009FE3'], ['solid', 'crew', '#F8FAFC', '#009FE3', '#EC4899', '#18191F', '#F8FAFC']), // Sagan Tosu
  2018: mkKit('KAMEDA', ['solid', 'crew', '#F37021', '#004EA2', '#F8FAFC', '#004EA2', '#F37021'], ['solid', 'crew', '#F8FAFC', '#F37021', '#004EA2', '#004EA2', '#F8FAFC']), // Albirex Niigata

  // ── SOUTH KOREA — K League 1 (18) ──
  3701: mkKit('HD HYUNDAI', ['vertical_stripes', 'crew', '#004098', '#FFD100', '#F8FAFC', '#004098', '#004098'], ['solid', 'crew', '#F8FAFC', '#004098', '#FFD100', '#004098', '#F8FAFC']), // Ulsan HD FC
  3702: mkKit('HYUNDAI', ['solid', 'v_neck', '#00843D', '#18191F', '#F8FAFC', '#00843D', '#00843D'], ['solid', 'v_neck', '#F8FAFC', '#00843D', '#00843D', '#18191F', '#F8FAFC']), // Jeonbuk Hyundai Motors
  3703: mkKit('GS SHOP', ['vertical_stripes', 'crew', '#D71920', '#18191F', '#D4AF37', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#D71920', '#18191F', '#18191F', '#F8FAFC']), // FC Seoul
  3704: mkKit('POSCO', ['hoops', 'crew', '#B91C1C', '#18191F', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#B91C1C', '#18191F', '#18191F', '#F8FAFC']), // Pohang Steelers
  3705: mkKit('SAMSUNG', ['solid', 'crew', '#004EA2', '#DC2626', '#F8FAFC', '#004EA2', '#004EA2'], ['solid', 'crew', '#F8FAFC', '#004EA2', '#DC2626', '#004EA2', '#F8FAFC']), // Suwon Samsung Bluewings
  3706: mkKit('SHINHAN BANK', ['vertical_stripes', 'crew', '#0047AB', '#18191F', '#F8FAFC', '#18191F', '#0047AB'], ['solid', 'crew', '#F8FAFC', '#0047AB', '#18191F', '#18191F', '#F8FAFC']), // Incheon United
  3707: mkKit('HIGH1', ['solid', 'crew', '#F37021', '#18191F', '#F8FAFC', '#18191F', '#F37021'], ['solid', 'crew', '#F8FAFC', '#F37021', '#F37021', '#18191F', '#F8FAFC']), // Gangwon FC
  3708: mkKit('SK ENERGY', ['solid', 'crew', '#F58220', '#18191F', '#F8FAFC', '#F58220', '#F58220'], ['solid', 'crew', '#F8FAFC', '#F58220', '#18191F', '#18191F', '#F8FAFC']), // Jeju SK FC
  3709: mkKit('HANA BANK', ['solid', 'crew', '#8C1D40', '#009688', '#F8FAFC', '#8C1D40', '#8C1D40'], ['solid', 'crew', '#F8FAFC', '#8C1D40', '#009688', '#8C1D40', '#F8FAFC']), // Daejeon Hana Citizen
  3710: mkKit('GWANGJU BANK', ['solid', 'v_neck', '#FACC15', '#8C1D40', '#8C1D40', '#8C1D40', '#FACC15'], ['solid', 'v_neck', '#8C1D40', '#FACC15', '#FACC15', '#18191F', '#8C1D40']), // Gwangju FC
  3711: mkKit('GIMCHEON', ['solid', 'crew', '#DC2626', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#1E3A8A', '#1E3A8A', '#F8FAFC']), // Gimcheon Sangmu FC
  3712: mkKit('IM BANK', ['solid', 'crew', '#38BDF8', '#1E3A8A', '#F8FAFC', '#38BDF8', '#38BDF8'], ['solid', 'crew', '#1E3A8A', '#38BDF8', '#F8FAFC', '#1E3A8A', '#1E3A8A']), // Daegu FC
  3713: mkKit('SEONGNAM', ['solid', 'crew', '#18191F', '#D4AF37', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC']), // Seongnam FC
  3714: mkKit('HDC IPARK', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#18191F', '#F8FAFC']), // Busan IPark
  3715: mkKit('SUWON', ['vertical_stripes', 'crew', '#DC2626', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#1E3A8A'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#1E3A8A', '#1E3A8A', '#F8FAFC']), // Suwon FC
  3716: mkKit('POSCO', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'crew', '#18191F', '#FACC15', '#FACC15', '#18191F', '#18191F']), // Jeonnam Dragons
  3717: mkKit('BNK BANK', ['sash', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC']), // Gyeongnam FC
  3718: mkKit('ANYANG', ['solid', 'crew', '#5B21B6', '#F8FAFC', '#F8FAFC', '#5B21B6', '#5B21B6'], ['solid', 'crew', '#F8FAFC', '#5B21B6', '#5B21B6', '#5B21B6', '#F8FAFC']), // FC Anyang

  // ── AUSTRALIA — A-League Men (18) ──
  1801: mkKit('MACQUARIE UNI', ['solid', 'crew', '#38BDF8', '#0F172A', '#F8FAFC', '#0F172A', '#38BDF8'], ['solid', 'crew', '#0F172A', '#38BDF8', '#38BDF8', '#0F172A', '#0F172A']), // Sydney FC
  1802: mkKit('ETIHAD', ['solid', 'crew', '#6CABDD', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#6CABDD'], ['solid', 'crew', '#18191F', '#6CABDD', '#6CABDD', '#18191F', '#18191F']), // Melbourne City FC
  1803: mkKit('TURKISH AIRLINES', ['chevron', 'v_neck', '#0F1F4B', '#F8FAFC', '#F8FAFC', '#0F1F4B', '#0F1F4B'], ['chevron', 'v_neck', '#F8FAFC', '#0F1F4B', '#0F1F4B', '#0F1F4B', '#F8FAFC']), // Melbourne Victory FC
  1804: mkKit('FLINDERS UNI', ['solid', 'crew', '#DC2626', '#0F172A', '#FACC15', '#DC2626', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#0F172A', '#0F172A', '#F8FAFC']), // Adelaide United FC
  1805: mkKit('VOLT', ['hoops', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC']), // Western Sydney Wanderers FC
  1806: mkKit('MATE', ['solid', 'crew', '#FACC15', '#0F172A', '#0F172A', '#0F172A', '#FACC15'], ['solid', 'crew', '#0F172A', '#FACC15', '#FACC15', '#0F172A', '#0F172A']), // Central Coast Mariners FC
  1807: mkKit('OPPO', ['vertical_stripes', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#18191F'], ['solid', 'crew', '#18191F', '#FACC15', '#FACC15', '#18191F', '#18191F']), // Wellington Phoenix FC
  1808: mkKit('OUTRIGGER', ['solid', 'crew', '#EA580C', '#18191F', '#F8FAFC', '#18191F', '#EA580C'], ['solid', 'crew', '#F8FAFC', '#EA580C', '#18191F', '#18191F', '#F8FAFC']), // Brisbane Roar FC
  1809: mkKit('LA VIDA HOMES', ['solid', 'crew', '#6D28D9', '#F97316', '#F8FAFC', '#6D28D9', '#6D28D9'], ['solid', 'crew', '#F8FAFC', '#6D28D9', '#F97316', '#6D28D9', '#F8FAFC']), // Perth Glory FC
  1810: mkKit('AMPCONTROL', ['solid', 'crew', '#F59E0B', '#0F172A', '#0F172A', '#0F172A', '#F59E0B'], ['solid', 'crew', '#0F172A', '#F59E0B', '#DC2626', '#0F172A', '#0F172A']), // Newcastle Jets FC
  1811: mkKit('PENNYWISE', ['solid', 'crew', '#18191F', '#D97706', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#18191F', '#D97706', '#18191F', '#F8FAFC']), // Macarthur FC
  1812: mkKit('SHARP', ['vertical_stripes', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#15803D', '#18191F', '#18191F', '#F8FAFC']), // Western United FC
  1813: mkKit('ANCHOR', ['vertical_stripes', 'crew', '#1D4ED8', '#18191F', '#F8FAFC', '#18191F', '#1D4ED8'], ['solid', 'crew', '#F8FAFC', '#1D4ED8', '#18191F', '#18191F', '#F8FAFC']), // Auckland FC
  1814: mkKit('CARLOANS', ['solid', 'crew', '#1D4ED8', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#1D4ED8'], ['solid', 'crew', '#F8FAFC', '#1D4ED8', '#1D4ED8', '#1D4ED8', '#F8FAFC']), // South Melbourne FC
  1815: mkKit('OLYMPIC', ['vertical_stripes', 'crew', '#1D4ED8', '#F8FAFC', '#1D4ED8', '#1D4ED8', '#1D4ED8'], ['solid', 'crew', '#18191F', '#1D4ED8', '#F8FAFC', '#18191F', '#18191F']), // Sydney Olympic FC
  1816: mkKit('CLUB FIVE DOCK', ['solid', 'crew', '#7F1D1D', '#1D4ED8', '#F8FAFC', '#1D4ED8', '#7F1D1D'], ['solid', 'crew', '#F8FAFC', '#7F1D1D', '#1D4ED8', '#7F1D1D', '#F8FAFC']), // APIA Leichhardt FC
  1817: mkKit('CLUB MARCONI', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#F8FAFC', '#0284C7'], ['solid', 'crew', '#18191F', '#0284C7', '#F8FAFC', '#18191F', '#18191F']), // Marconi Stallions FC
  1818: mkKit('PRESTON', ['solid', 'crew', '#DC2626', '#FACC15', '#FACC15', '#DC2626', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#FACC15', '#18191F', '#F8FAFC']), // Preston Lions FC

  // ── INDONESIA — Liga 1 (18) ──
  2801: mkKit('INDOSAT', ['solid', 'crew', '#1D4ED8', '#F8FAFC', '#F8FAFC', '#1D4ED8', '#1D4ED8'], ['solid', 'crew', '#F8FAFC', '#1D4ED8', '#1D4ED8', '#1D4ED8', '#F8FAFC']), // Persib Bandung
  2802: mkKit('BANK DKI', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#18191F', '#F8FAFC']), // Persija Jakarta
  2803: mkKit('INDOMIE', ['solid', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC']), // Bali United FC
  2804: mkKit('HONDA', ['solid', 'crew', '#881337', '#F8FAFC', '#D4AF37', '#881337', '#881337'], ['solid', 'crew', '#F8FAFC', '#881337', '#881337', '#881337', '#F8FAFC']), // PSM Makassar
  2805: mkKit('KAPAL API', ['solid', 'crew', '#15803D', '#FACC15', '#F8FAFC', '#15803D', '#15803D'], ['solid', 'crew', '#F8FAFC', '#15803D', '#FACC15', '#15803D', '#F8FAFC']), // Persebaya Surabaya
  2806: mkKit('INDOMILK', ['solid', 'crew', '#1D4ED8', '#DC2626', '#F8FAFC', '#1D4ED8', '#1D4ED8'], ['solid', 'crew', '#F8FAFC', '#1D4ED8', '#DC2626', '#1D4ED8', '#F8FAFC']), // Arema FC
  2807: mkKit('PUPUK KALTIM', ['solid', 'crew', '#EA580C', '#18191F', '#F8FAFC', '#18191F', '#EA580C'], ['solid', 'crew', '#F8FAFC', '#EA580C', '#EA580C', '#18191F', '#F8FAFC']), // Borneo FC Samarinda
  2808: mkKit('POJOK SATU', ['hoops', 'crew', '#DC2626', '#F8FAFC', '#DC2626', '#DC2626', '#DC2626'], ['solid', 'crew', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F']), // Madura United FC
  2809: mkKit('ATHLETICA', ['solid', 'crew', '#6D28D9', '#FACC15', '#F8FAFC', '#6D28D9', '#6D28D9'], ['solid', 'crew', '#F8FAFC', '#6D28D9', '#FACC15', '#6D28D9', '#F8FAFC']), // Persik Kediri
  2810: mkKit('NEX PARABOLA', ['solid', 'crew', '#1D4ED8', '#F8FAFC', '#F8FAFC', '#1D4ED8', '#1D4ED8'], ['solid', 'crew', '#F8FAFC', '#1D4ED8', '#1D4ED8', '#1D4ED8', '#F8FAFC']), // PSIS Semarang
  2811: mkKit('JHL GROUP', ['solid', 'crew', '#18191F', '#D4AF37', '#D4AF37', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#18191F', '#D4AF37', '#18191F', '#F8FAFC']), // Dewa United FC
  2812: mkKit('AMM', ['solid', 'crew', '#15803D', '#18191F', '#F8FAFC', '#18191F', '#15803D'], ['solid', 'crew', '#F8FAFC', '#15803D', '#15803D', '#18191F', '#F8FAFC']), // PSS Sleman
  2813: mkKit('INDOMILK', ['solid', 'crew', '#7C3AED', '#F8FAFC', '#F8FAFC', '#7C3AED', '#7C3AED'], ['solid', 'crew', '#F8FAFC', '#7C3AED', '#7C3AED', '#7C3AED', '#F8FAFC']), // Persita Tangerang
  2814: mkKit('FREE FIRE', ['solid', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC']), // Persis Solo
  2815: mkKit('HASNUR GROUP', ['solid', 'crew', '#FACC15', '#1D4ED8', '#1D4ED8', '#1D4ED8', '#FACC15'], ['solid', 'crew', '#1D4ED8', '#FACC15', '#FACC15', '#1D4ED8', '#1D4ED8']), // Barito Putera
  2816: mkKit('SEMEN PADANG', ['solid', 'crew', '#DC2626', '#FACC15', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#FACC15', '#18191F', '#F8FAFC']), // Semen Padang FC
  2817: mkKit('MINERAL TERNATE', ['solid', 'crew', '#DC2626', '#18191F', '#F8FAFC', '#18191F', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC']), // Malut United FC
  2818: mkKit('NUSA TUNA', ['solid', 'crew', '#0284C7', '#F8FAFC', '#F8FAFC', '#0284C7', '#0284C7'], ['solid', 'crew', '#F8FAFC', '#0284C7', '#0284C7', '#0284C7', '#F8FAFC']), // PSBS Biak

  // ── INDIA — Indian Super League (18) ──
  2901: mkKit('RPSG', ['hoops', 'crew', '#800020', '#006B3C', '#F8FAFC', '#800020', '#800020'], ['solid', 'crew', '#F8FAFC', '#800020', '#006B3C', '#800020', '#F8FAFC']), // Mohun Bagan Super Giant
  2902: mkKit('ETIHAD', ['solid', 'crew', '#38BDF8', '#1E3A8A', '#F8FAFC', '#38BDF8', '#38BDF8'], ['solid', 'crew', '#1E3A8A', '#38BDF8', '#F8FAFC', '#1E3A8A', '#1E3A8A']), // Mumbai City FC
  2903: mkKit('MEDIMIX', ['solid', 'crew', '#FACC15', '#1D4ED8', '#1D4ED8', '#1D4ED8', '#FACC15'], ['solid', 'crew', '#1D4ED8', '#FACC15', '#FACC15', '#1D4ED8', '#1D4ED8']), // Kerala Blasters FC
  2904: mkKit('JSW', ['solid', 'crew', '#1D4ED8', '#DC2626', '#F8FAFC', '#1D4ED8', '#1D4ED8'], ['solid', 'crew', '#F8FAFC', '#1D4ED8', '#DC2626', '#1D4ED8', '#F8FAFC']), // Bengaluru FC
  2905: mkKit('DELTIN', ['solid', 'crew', '#EA580C', '#1D4ED8', '#F8FAFC', '#EA580C', '#EA580C'], ['solid', 'crew', '#F8FAFC', '#EA580C', '#1D4ED8', '#1D4ED8', '#F8FAFC']), // FC Goa
  2906: mkKit('EMAMI', ['half_and_half', 'crew', '#DC2626', '#FACC15', '#18191F', '#18191F', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#FACC15', '#18191F', '#F8FAFC']), // East Bengal FC
  2907: mkKit('ODISHA', ['solid', 'crew', '#6D28D9', '#18191F', '#F8FAFC', '#18191F', '#6D28D9'], ['solid', 'crew', '#F8FAFC', '#6D28D9', '#6D28D9', '#18191F', '#F8FAFC']), // Odisha FC
  2908: mkKit('APOLLO TYRES', ['solid', 'crew', '#1D4ED8', '#FACC15', '#F8FAFC', '#1D4ED8', '#1D4ED8'], ['solid', 'crew', '#F8FAFC', '#1D4ED8', '#FACC15', '#1D4ED8', '#F8FAFC']), // Chennaiyin FC
  2909: mkKit('TATA STEEL', ['solid', 'crew', '#DC2626', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#1E3A8A', '#1E3A8A', '#F8FAFC']), // Jamshedpur FC
  2910: mkKit('MEGHALAYA', ['solid', 'crew', '#F8FAFC', '#DC2626', '#18191F', '#18191F', '#F8FAFC'], ['solid', 'crew', '#18191F', '#DC2626', '#F8FAFC', '#18191F', '#18191F']), // NorthEast United FC
  2911: mkKit('BCG', ['vertical_stripes', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#18191F'], ['solid', 'crew', '#18191F', '#FACC15', '#FACC15', '#18191F', '#18191F']), // Hyderabad FC
  2912: mkKit('ROUNDGLASS', ['solid', 'crew', '#EA580C', '#1E3A8A', '#F8FAFC', '#1E3A8A', '#EA580C'], ['solid', 'crew', '#F8FAFC', '#EA580C', '#1E3A8A', '#1E3A8A', '#F8FAFC']), // Punjab FC
  2913: mkKit('BUNKERHILL', ['vertical_stripes', 'crew', '#18191F', '#F8FAFC', '#18191F', '#18191F', '#18191F'], ['solid', 'crew', '#F8FAFC', '#18191F', '#18191F', '#18191F', '#F8FAFC']), // Mohammedan SC
  2914: mkKit('CHURCHILL', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#18191F', '#F8FAFC']), // Churchill Brothers FC
  2915: mkKit('GOKULAM', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'crew', '#18191F', '#FACC15', '#FACC15', '#18191F', '#18191F']), // Gokulam Kerala FC
  2916: mkKit('NECTAR', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#18191F', '#F8FAFC']), // Aizawl FC
  2917: mkKit('HOTEL CHINAR', ['solid', 'crew', '#FACC15', '#18191F', '#18191F', '#18191F', '#FACC15'], ['solid', 'crew', '#18191F', '#FACC15', '#FACC15', '#18191F', '#18191F']), // Real Kashmir FC
  2918: mkKit('MEGHALAYA', ['solid', 'crew', '#DC2626', '#F8FAFC', '#F8FAFC', '#DC2626', '#DC2626'], ['solid', 'crew', '#F8FAFC', '#DC2626', '#DC2626', '#18191F', '#F8FAFC']), // Shillong Lajong FC
};
