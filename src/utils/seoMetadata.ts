export interface SeoMetadataPayload {
  title: string;
  description: string;
}

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export const SEO_CANONICAL_ORIGIN = 'https://footballmanagersim.com';

export const SEO_DEFAULTS: SeoMetadataPayload = {
  title: 'Football Manager Sim – Free Online Football Manager Game',
  description:
    'Play Football Manager Sim free in your browser. Manage 1,206 clubs across 21 nations with 3D stadiums, tactics, transfers, youth academy & 35-season careers.',
};

/**
 * Visible landing-page FAQ entries kept in 1:1 parity with index.html FAQPage JSON-LD
 * to satisfy Google Search Central structured-data visibility guidelines.
 */
export const SEO_FAQ_ITEMS: readonly SeoFaqItem[] = [
  {
    question: 'Is Football Manager Sim free to play in a browser?',
    answer:
      'Yes. Football Manager Sim is 100% free to play directly in any modern browser with no downloads, subscriptions, or account sign-up required.',
  },
  {
    question: 'How many clubs, leagues, and countries are playable?',
    answer:
      'You can manage any of 1,206 clubs across 21 football nations and 67 league divisions, including multi-tier pyramids in England (7 tiers), Germany (11 tiers), Spain, Italy, Portugal, France, the USA, Brazil, Argentina, Japan, Turkey, and Scotland.',
  },
  {
    question: 'Does Football Manager Sim include 3D stadiums and a live match engine?',
    answer:
      'Yes. Every matchday plays out inside a real-time 3D WebGL stadium featuring 325 iconic real-world venues, custom stadium expansions, roof and floodlight upgrades, away and ultras section controls, weather effects, and final-day Decision Day drama.',
  },
  {
    question: 'How long is Career Mode and can I play Road to Glory?',
    answer:
      'Standard Career Mode runs for 35 seasons with optional Endless Mode afterward. You can start in the lower tiers for a Road to Glory climb, pick historical eras from 1950 to 2026, or take over a global giant immediately.',
  },
  {
    question: 'Can I play Football Manager Sim on Chromebook, mobile, or tablet?',
    answer:
      'Yes. Football Manager Sim is optimized for laptops, Chromebooks, iOS, and Android with responsive mobile layouts, local save persistence, and installable Progressive Web App (PWA) support.',
  },
  {
    question: 'Which cups and international tournaments can I win?',
    answer:
      'Clubs compete for league titles, domestic cups, national Supercups, and continental trophies across Europe, the Americas, and Asia, alongside international World Cup tournaments.',
  },
] as const;

export type SeoViewContext = 'landing' | 'game' | 'about' | 'leaderboard';

/**
 * Resolves tailored document title & meta description for each primary SPA view
 * while staying within SERP snippet bounds.
 */
export function resolveViewSeoMetadata(
  view: SeoViewContext,
  opts?: { clubName?: string; seasonYear?: number }
): SeoMetadataPayload {
  if (view === 'about') {
    return {
      title: 'Guide & Features | Football Manager Sim',
      description:
        'Explore the 1,206-club world database, 21 nations, 3D stadium studio, tactics, transfers, and career rules in Football Manager Sim.',
    };
  }
  if (view === 'leaderboard') {
    return {
      title: 'Global Hall of Fame | Football Manager Sim',
      description:
        'Compare top 35-season managerial dynasties, trophy hauls, and Road to Glory saves on the Football Manager Sim global leaderboard.',
    };
  }
  if (view === 'game' && opts?.clubName) {
    const yearSuffix = opts.seasonYear ? ` (${opts.seasonYear})` : '';
    return {
      title: `${opts.clubName}${yearSuffix} | Football Manager Sim`,
      description: SEO_DEFAULTS.description,
    };
  }
  return SEO_DEFAULTS;
}

/**
 * Synchronizes document title, meta description, OpenGraph, Twitter, and canonical tags
 * cleanly inside the SPA runtime without duplicating head tags.
 */
export function applyDocumentSeoMetadata(
  view: SeoViewContext,
  opts?: { clubName?: string; seasonYear?: number }
): void {
  if (typeof document === 'undefined') return;
  const meta = resolveViewSeoMetadata(view, opts);
  if (document.title !== meta.title) {
    document.title = meta.title;
  }

  const setMetaContent = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el && el.getAttribute('content') !== content) {
      el.setAttribute('content', content);
    }
  };

  setMetaContent('meta[name="description"]', meta.description);
  setMetaContent('meta[property="og:title"]', meta.title);
  setMetaContent('meta[property="og:description"]', meta.description);
  setMetaContent('meta[name="twitter:title"]', meta.title);
  setMetaContent('meta[name="twitter:description"]', meta.description);

  const canonicalUrl = `${SEO_CANONICAL_ORIGIN}/`;
  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl && canonicalEl.getAttribute('href') !== canonicalUrl) {
    canonicalEl.setAttribute('href', canonicalUrl);
  }
  setMetaContent('meta[property="og:url"]', canonicalUrl);
}
