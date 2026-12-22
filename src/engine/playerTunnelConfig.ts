/**
 * Pure tier-scaling configuration for the Main North Player Tunnel Entrance.
 *
 * - Tier 1 (non-amateur): 'flagship' — Ultra-premium dark architectural stone & gold portal,
 *   illuminated LED light blades, smoked-glass & brushed-aluminum cantilever walkout pavilion,
 *   crest-flanked header marquee, brass VIP stanchions, media plinths & illuminated ball pedestal.
 * - Tier 2 (non-amateur): 'pro' — Refined modern dark-slate & club-accent portal, crest marquee,
 *   sleek ribbed telescopic canopy, chrome stanchions & steel ball plinth.
 * - Tier 3–4 (non-amateur): 'regional' — Noticeably scaled-down painted concrete/brick doorway,
 *   short simple canvas awning, narrow walkout mat, zero LED blades or brass stanchions.
 * - Tier 5+ or amateur ground (<10k): 'grassroots' — Humble changing-room entrance with flat
 *   metal rain hood, basic iron railings, narrow dark walkway mat, modest ball stand.
 */

export type PlayerTunnelGrade = 'flagship' | 'pro' | 'regional' | 'grassroots';

export interface PlayerTunnelTierConfig {
  grade: PlayerTunnelGrade;
  mouthWidth: number;
  mouthHeight: number;
  canopyExtendFactor: number;
  hasGlassCanopy: boolean;
  hasAccordionCanopy: boolean;
  hasFlatRainHood: boolean;
  hasLedBlades: boolean;
  hasCrestMarquee: boolean;
  hasVipStanchions: boolean;
  stanchionPairs: number;
  hasBrassTrim: boolean;
  hasPressPlinths: boolean;
  hasIlluminatedBallPlinth: boolean;
  carpetBorderGold: boolean;
  signLabel: string;
}

export function resolvePlayerTunnelTierConfig(
  clubTier?: number,
  isAmateurGround: boolean = false
): PlayerTunnelTierConfig {
  const tier = typeof clubTier === 'number' && Number.isFinite(clubTier) ? Math.max(1, Math.floor(clubTier)) : 2;

  if (isAmateurGround || tier >= 5) {
    return {
      grade: 'grassroots',
      mouthWidth: 2.35,
      mouthHeight: 1.78,
      canopyExtendFactor: 0.42,
      hasGlassCanopy: false,
      hasAccordionCanopy: false,
      hasFlatRainHood: true,
      hasLedBlades: false,
      hasCrestMarquee: false,
      hasVipStanchions: false,
      stanchionPairs: 0,
      hasBrassTrim: false,
      hasPressPlinths: false,
      hasIlluminatedBallPlinth: false,
      carpetBorderGold: false,
      signLabel: 'PLAYERS',
    };
  }

  if (tier >= 3) {
    return {
      grade: 'regional',
      mouthWidth: 2.75,
      mouthHeight: 2.02,
      canopyExtendFactor: 0.65,
      hasGlassCanopy: false,
      hasAccordionCanopy: true,
      hasFlatRainHood: false,
      hasLedBlades: false,
      hasCrestMarquee: false,
      hasVipStanchions: false,
      stanchionPairs: 0,
      hasBrassTrim: false,
      hasPressPlinths: false,
      hasIlluminatedBallPlinth: false,
      carpetBorderGold: false,
      signLabel: 'PLAYERS TUNNEL',
    };
  }

  if (tier === 2) {
    return {
      grade: 'pro',
      mouthWidth: 3.28,
      mouthHeight: 2.42,
      canopyExtendFactor: 0.92,
      hasGlassCanopy: false,
      hasAccordionCanopy: true,
      hasFlatRainHood: false,
      hasLedBlades: false,
      hasCrestMarquee: true,
      hasVipStanchions: true,
      stanchionPairs: 2,
      hasBrassTrim: false,
      hasPressPlinths: false,
      hasIlluminatedBallPlinth: false,
      carpetBorderGold: false,
      signLabel: 'PLAYERS TUNNEL',
    };
  }

  // Tier 1 Flagship Ultra-Premium Main Entrance
  return {
    grade: 'flagship',
    mouthWidth: 3.62,
    mouthHeight: 2.62,
    canopyExtendFactor: 1.0,
    hasGlassCanopy: true,
    hasAccordionCanopy: false,
    hasFlatRainHood: false,
    hasLedBlades: true,
    hasCrestMarquee: true,
    hasVipStanchions: true,
    stanchionPairs: 4,
    hasBrassTrim: true,
    hasPressPlinths: true,
    hasIlluminatedBallPlinth: true,
    carpetBorderGold: true,
    signLabel: 'PLAYERS TUNNEL',
  };
}
