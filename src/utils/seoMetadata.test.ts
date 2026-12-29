import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  SEO_CANONICAL_ORIGIN,
  SEO_DEFAULTS,
  SEO_FAQ_ITEMS,
  resolveViewSeoMetadata,
} from './seoMetadata';

describe('SEO Metadata & Structured Data', () => {
  it('removes outdated 198-club claims and reflects 1,206 clubs across 21 nations', () => {
    const indexHtml = fs.readFileSync('index.html', 'utf-8');
    const metadataJson = JSON.parse(fs.readFileSync('metadata.json', 'utf-8'));
    const manifestJson = JSON.parse(fs.readFileSync('public/manifest.json', 'utf-8'));
    const sitemapXml = fs.readFileSync('public/sitemap.xml', 'utf-8');
    const robotsTxt = fs.readFileSync('public/robots.txt', 'utf-8');

    for (const [label, content] of [
      ['index.html', indexHtml],
      ['metadata.json', JSON.stringify(metadataJson)],
      ['public/manifest.json', JSON.stringify(manifestJson)],
      ['public/sitemap.xml', sitemapXml],
      ['public/robots.txt', robotsTxt],
    ] as const) {
      expect(/198[- ]club/i.test(content), `${label} must not reference outdated 198-club copy`).toBe(false);
    }

    expect(SEO_DEFAULTS.title.length).toBeGreaterThanOrEqual(30);
    expect(SEO_DEFAULTS.title.length).toBeLessThanOrEqual(60);
    expect(SEO_DEFAULTS.description.length).toBeGreaterThanOrEqual(120);
    expect(SEO_DEFAULTS.description.length).toBeLessThanOrEqual(160);

    expect(metadataJson.name).toBe('Football Manager Sim');
    expect(metadataJson.description).toBe(SEO_DEFAULTS.description);
    expect(indexHtml).toContain(`<title>${SEO_DEFAULTS.title}</title>`);
    expect(indexHtml).toContain('1,206 clubs across 21 nations');
    expect(manifestJson.description).toContain('1,206 clubs across 21 nations');

    const viewportMatch = indexHtml.match(/<meta\s+name="viewport"\s+content="([^"]+)"/i);
    expect(viewportMatch).toBeTruthy();
    expect(/user-scalable\s*=\s*no/i.test(viewportMatch![1])).toBe(false);
    expect(/maximum-scale\s*=\s*1(\.0)?/i.test(viewportMatch![1])).toBe(false);

    expect(/<header[^>]*display:\s*none/i.test(indexHtml)).toBe(false);

    expect(sitemapXml).toContain(`${SEO_CANONICAL_ORIGIN}/`);
    expect(sitemapXml).toContain(`${SEO_CANONICAL_ORIGIN}/assets/og-card.png`);
    expect(sitemapXml).toContain('<lastmod>2026-12-29</lastmod>');
    expect(indexHtml).toContain(`<meta name="twitter:url" content="${SEO_CANONICAL_ORIGIN}/" />`);
    expect(robotsTxt).toContain(`Sitemap: ${SEO_CANONICAL_ORIGIN}/sitemap.xml`);
  });

  it('ships a valid 1200x630 OpenGraph PNG social card asset', () => {
    const ogBuf = fs.readFileSync('public/assets/og-card.png');
    expect(ogBuf.toString('hex', 0, 8)).toBe('89504e470d0a1a0a');
    expect(ogBuf.readUInt32BE(16)).toBe(1200);
    expect(ogBuf.readUInt32BE(20)).toBe(630);
  });

  it('parses Schema.org JSON-LD graph cleanly with 1:1 parity to visible FAQ items', () => {
    const indexHtml = fs.readFileSync('index.html', 'utf-8');
    const ldMatch = indexHtml.match(
      /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i
    );
    expect(ldMatch).toBeTruthy();
    const schema = JSON.parse(ldMatch![1]);
    expect(schema['@context']).toBe('https://schema.org');
    expect(Array.isArray(schema['@graph'])).toBe(true);

    const gameNode = schema['@graph'].find(
      (n: Record<string, unknown>) =>
        Array.isArray(n['@type']) && (n['@type'] as string[]).includes('VideoGame')
    );
    expect(gameNode).toBeTruthy();
    expect(gameNode.softwareVersion).toBe('3.7');
    expect(gameNode.dateModified).toBe('2026-12-29');
    expect(gameNode.offers?.price).toBe('0');
    expect(gameNode.description).toContain('1,206 clubs across 21 nations');
    expect(gameNode.aggregateRating).toBeUndefined();

    const faqNode = schema['@graph'].find((n: Record<string, unknown>) => n['@type'] === 'FAQPage');
    expect(faqNode).toBeTruthy();
    expect(faqNode.mainEntity.length).toBe(SEO_FAQ_ITEMS.length);
    for (let i = 0; i < SEO_FAQ_ITEMS.length; i++) {
      expect(faqNode.mainEntity[i].name).toBe(SEO_FAQ_ITEMS[i].question);
      expect(faqNode.mainEntity[i].acceptedAnswer.text).toBe(SEO_FAQ_ITEMS[i].answer);
    }
  });

  it('returns tailored view titles within SERP limits', () => {
    expect(resolveViewSeoMetadata('landing').title).toBe(SEO_DEFAULTS.title);
    expect(resolveViewSeoMetadata('about').title).toBe('Guide & Features | Football Manager Sim');
    expect(resolveViewSeoMetadata('leaderboard').title).toBe('Global Hall of Fame | Football Manager Sim');
    expect(resolveViewSeoMetadata('game', { clubName: 'Arsenal FC', seasonYear: 2028 }).title).toBe(
      'Arsenal FC (2028) | Football Manager Sim'
    );
  });

  it('keeps Overview & FAQ on AboutPage (not homepage) alongside 2027 Roadmap and Reddit link', () => {
    const onboardingSrc = fs.readFileSync('src/components/Onboarding.tsx', 'utf-8');
    const aboutSrc = fs.readFileSync('src/components/AboutPage.tsx', 'utf-8');

    expect(onboardingSrc).not.toContain('A Complete Free Browser Football Manager');
    expect(onboardingSrc).not.toContain('SEO_FAQ_ITEMS');

    expect(aboutSrc).toContain('A Complete Free Browser Football Manager');
    expect(aboutSrc).toContain('SEO_FAQ_ITEMS');
    expect(aboutSrc).toContain('Roadmap 2027');
    expect(aboutSrc).toContain('Morocco');
    expect(aboutSrc).toContain('Algeria');
    expect(aboutSrc).toContain('South Africa');
    expect(aboutSrc).toContain('African Champions League');
    expect(aboutSrc).toContain('https://www.reddit.com/r/FootballManagerSim/');
  });
});
