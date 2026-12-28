import { getCountryMult } from '../data/gameConstants';

export interface StadiumOption {
  seats: number;
  cost: number;
  fanBoost: number;
  labelEn: string;
  labelDe: string;
  descEn: string;
  descDe: string;
  isMegaProject?: boolean;
}

export const getStadiumOptions = (
  tier: number,
  country: string = 'GER',
  _baseOvr: number = 50,
  _clWins: number = 0,
  currentCap: number = 2000,
  _mode: string = 'standard',
): StadiumOption[] => {
  const countryMult = getCountryMult(country);
  const tierMult =
    tier === 1
      ? 1.0
      : tier === 2
      ? 0.6
      : tier === 3
      ? 0.3
      : tier === 4
      ? 0.15
      : tier === 5
      ? 0.08
      : tier === 6
      ? 0.04
      : 0.02;
  const mult = countryMult * tierMult;

  const options: StadiumOption[] = [];

  const base2500 = 15000;
  const base5000 = 35000;
  const base10000 = 80000;

  const fanBoost2500 =
    tier === 1 ? 1200 : tier === 2 ? 800 : tier === 3 ? 600 : tier === 4 ? 400 : 250;
  const fanBoost5000 =
    tier === 1 ? 2800 : tier === 2 ? 1800 : tier === 3 ? 1300 : tier === 4 ? 900 : 600;
  const fanBoost10000 =
    tier === 1 ? 6500 : tier === 2 ? 4200 : tier === 3 ? 3000 : tier === 4 ? 2000 : 1400;

  const rawOptions = [
    {
      seats: 2500,
      cost: Math.floor(base2500 * mult),
      fanBoost: fanBoost2500,
      labelEn: 'Compact Extension',
      labelDe: 'Kompakt-Erweiterung',
      descEn: 'Quick modular stand expansion to add immediate seating capacity.',
      descDe: 'Schneller modularer Tribuenenausbau fuer sofortige Kapazitaetssteigerung.',
    },
    {
      seats: 5000,
      cost: Math.floor(base5000 * mult),
      fanBoost: fanBoost5000,
      labelEn: 'Major Stand',
      labelDe: 'Haupt-Tribuenenrang',
      descEn: 'Full grandstand upgrade with covered seating & improved concessions.',
      descDe: 'Grosser Tribuenenausbau mit Ueberdachung & neuer Gastronomie.',
    },
    {
      seats: 10000,
      cost: Math.floor(base10000 * mult),
      fanBoost: fanBoost10000,
      labelEn: 'Arena Structure',
      labelDe: 'Arena-Oberrang Komplex',
      descEn: 'Massive double-tier stadium expansion with VIP suites & modern roof.',
      descDe: 'Massiver doppelstoeckiger Arena-Ausbau mit VIP-Logen & Dachkonstruktion.',
    },
  ];

  rawOptions.forEach((opt) => {
    let seatsToAdd = opt.seats;
    if (currentCap + seatsToAdd > 100000) {
      seatsToAdd = 100000 - currentCap;
    }
    if (seatsToAdd > 0) {
      options.push({ ...opt, seats: seatsToAdd });
    }
  });

  if (currentCap >= 80000 && currentCap < 150000) {
    options.push({
      seats: 150000 - currentCap,
      cost: Math.floor(600000 * mult),
      fanBoost: 50000,
      labelEn: 'Global Mega-Stadium',
      labelDe: 'Globales Mega-Stadion',
      descEn:
        'Build a futuristic 150,000-seat architectural marvel. Becomes a global tourist destination, massively expanding your worldwide fanbase!',
      descDe:
        'Ein futuristisches 150.000-Plaetze-Wunderwerk. Wird zur globalen Touristenattraktion und vergroessert die weltweite Fanbasis massiv!',
      isMegaProject: true,
    });
  }

  return options;
};
