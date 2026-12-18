import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  SEO_CANONICAL_ORIGIN,
  SEO_DEFAULTS,
  SEO_FAQ_ITEMS,
  resolveViewSeoMetadata,
} from './seoMetadata';

test('SEO metadata files remove outdated 198-club claims and reflect 1,206 clubs across 21 nations', () => {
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
    assert.equal(
      /198[- ]club/i.test(content),
      false,
      `${label} must not reference outdated 198-club pyramid copy`
    );
  }

  assert.ok(
    SEO_DEFAULTS.title.length >= 30 && SEO_DEFAULTS.title.length <= 60,
    `Title length (${SEO_DEFAULTS.title.length}) should stay within 30–60 chars`
  );
  assert.ok(
    SEO_DEFAULTS.description.length >= 120 && SEO_DEFAULTS.description.length <= 160,
    `Meta description length (${SEO_DEFAULTS.description.length}) should stay within 120–160 chars`
  );

  assert.equal(metadataJson.name, 'Football Manager Sim');
  assert.equal(metadataJson.description, SEO_DEFAULTS.description);
  assert.ok(indexHtml.includes(`<title>${SEO_DEFAULTS.title}</title>`));
  assert.ok(indexHtml.includes('1,206 clubs across 21 nations'));
  assert.ok(manifestJson.description.includes('1,206 clubs across 21 nations'));

  const viewportMatch = indexHtml.match(/<meta\s+name="viewport"\s+content="([^"]+)"/i);
  assert.ok(viewportMatch, 'viewport meta tag must exist');
  assert.equal(/user-scalable\s*=\s*no/i.test(viewportMatch[1]), false);
  assert.equal(/maximum-scale\s*=\s*1(\.0)?/i.test(viewportMatch[1]), false);

  assert.equal(/<header[^>]*display:\s*none/i.test(indexHtml), false);

  assert.ok(sitemapXml.includes(`${SEO_CANONICAL_ORIGIN}/`));
  assert.ok(sitemapXml.includes(`${SEO_CANONICAL_ORIGIN}/assets/og-card.png`));
  assert.ok(robotsTxt.includes(`Sitemap: ${SEO_CANONICAL_ORIGIN}/sitemap.xml`));
});

test('OpenGraph 1200x630 social card asset exists with exact PNG header dimensions', () => {
  const ogBuf = fs.readFileSync('public/assets/og-card.png');
  assert.equal(ogBuf.toString('hex', 0, 8), '89504e470d0a1a0a', 'og-card.png must be a valid PNG');
  const width = ogBuf.readUInt32BE(16);
  const height = ogBuf.readUInt32BE(20);
  assert.equal(width, 1200, 'og-card.png width must be 1200px');
  assert.equal(height, 630, 'og-card.png height must be 630px');
});

test('Schema.org JSON-LD graph parses cleanly and maintains 1:1 parity with visible FAQ items', () => {
  const indexHtml = fs.readFileSync('index.html', 'utf-8');
  const ldMatch = indexHtml.match(
    /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i
  );
  assert.ok(ldMatch, 'JSON-LD script tag must exist in index.html');
  const schema = JSON.parse(ldMatch[1]);
  assert.equal(schema['@context'], 'https://schema.org');
  assert.ok(Array.isArray(schema['@graph']), 'JSON-LD must contain @graph array');

  const gameNode = schema['@graph'].find(
    (n: Record<string, unknown>) => Array.isArray(n['@type']) && (n['@type'] as string[]).includes('VideoGame')
  );
  assert.ok(gameNode, 'VideoGame + WebApplication node must exist');
  assert.equal(gameNode.softwareVersion, '3.5');
  assert.equal(gameNode.offers?.price, '0');
  assert.ok(gameNode.description.includes('1,206 clubs across 21 nations'));
  assert.equal(gameNode.aggregateRating, undefined, 'Must not include unverified self-serving AggregateRating');

  const faqNode = schema['@graph'].find((n: Record<string, unknown>) => n['@type'] === 'FAQPage');
  assert.ok(faqNode, 'FAQPage node must exist');
  assert.equal(faqNode.mainEntity.length, SEO_FAQ_ITEMS.length);
  for (let i = 0; i < SEO_FAQ_ITEMS.length; i++) {
    assert.equal(faqNode.mainEntity[i].name, SEO_FAQ_ITEMS[i].question);
    assert.equal(faqNode.mainEntity[i].acceptedAnswer.text, SEO_FAQ_ITEMS[i].answer);
  }
});

test('resolveViewSeoMetadata returns tailored titles within SERP limits', () => {
  assert.equal(resolveViewSeoMetadata('landing').title, SEO_DEFAULTS.title);
  assert.equal(resolveViewSeoMetadata('about').title, 'Guide & Features | Football Manager Sim');
  assert.equal(
    resolveViewSeoMetadata('leaderboard').title,
    'Global Hall of Fame | Football Manager Sim'
  );
  assert.equal(
    resolveViewSeoMetadata('game', { clubName: 'Arsenal FC', seasonYear: 2028 }).title,
    'Arsenal FC (2028) | Football Manager Sim'
  );
});

test('Overview & FAQ live on AboutPage (not homepage) alongside 2027 Roadmap and Reddit link', () => {
  const onboardingSrc = fs.readFileSync('src/components/Onboarding.tsx', 'utf-8');
  const aboutSrc = fs.readFileSync('src/components/AboutPage.tsx', 'utf-8');

  assert.equal(
    onboardingSrc.includes('A Complete Free Browser Football Manager'),
    false,
    'Homepage must not render the long-form overview section'
  );
  assert.equal(
    onboardingSrc.includes('SEO_FAQ_ITEMS'),
    false,
    'Homepage must not render the FAQ accordion'
  );

  assert.ok(aboutSrc.includes('A Complete Free Browser Football Manager'));
  assert.ok(aboutSrc.includes('SEO_FAQ_ITEMS'));
  assert.ok(aboutSrc.includes('Roadmap 2027'));
  assert.ok(aboutSrc.includes('Morocco'));
  assert.ok(aboutSrc.includes('Algeria'));
  assert.ok(aboutSrc.includes('South Africa'));
  assert.ok(aboutSrc.includes('African Champions League'));
  assert.ok(aboutSrc.includes('https://www.reddit.com/r/FootballManagerSim/'));
});
