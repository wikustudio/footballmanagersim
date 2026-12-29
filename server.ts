import express from 'express';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import crypto from 'crypto';
import * as dotenv from 'dotenv';
dotenv.config();



import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { validateSponsorContent, sanitizeExternalHttpUrl } from './src/utils/sponsorModeration.ts';
import { encodeSafeLogoForMetadata, isSafeHttpLogoUrl, resolveLogoUrl } from './src/utils/sponsorPresets.ts';
import { sanitizeLeaderboardManagerName } from './src/utils/leaderboardCalibration.ts';

const ALLOWED_PAID_PACKAGES = new Set(['30_days', '90_days', '1_year', '1_day', '1_week', '1_month']);
const STRICT_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const stripHeaderBreaks = (val: unknown, maxLen: number): string =>
  String(val ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);

function resolveSafeClientOrigin(req: express.Request, requestedOrigin?: unknown): string {
  const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  const reqProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim().toLowerCase();
  const fallbackOrigin = reqHost ? `${reqProto === 'https' ? 'https' : 'http'}://${reqHost}` : 'http://localhost:3000';

  const candidates = [typeof requestedOrigin === 'string' ? requestedOrigin : '', typeof req.headers.origin === 'string' ? req.headers.origin : ''];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      const host = parsed.host.toLowerCase();
      const hostname = parsed.hostname.toLowerCase();
      const isAllowed =
        (reqHost && host === reqHost) ||
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === 'footballmanagersim.com' ||
        hostname.endsWith('.footballmanagersim.com') ||
        hostname.endsWith('.run.app');
      if (isAllowed) return parsed.origin;
    } catch {
      // Ignore invalid origin strings
    }
  }
  return fallbackOrigin;
}

const stripeKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeKey ? new Stripe(stripeKey) : null;

const DEFAULT_SUPABASE_URL = 'https://grrhlhhinmjglnvmmbzb.supabase.co';

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabaseServer = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

async function getUniqueActiveSponsorCapacity(nowIso: string) {
  if (!supabaseServer) return null;
  const { data, error } = await supabaseServer
    .from('press_sponsors')
    .select('brand_name, package_type')
    .eq('is_active', true)
    .gt('expires_at', nowIso)
    .limit(500);
  if (error || !Array.isArray(data)) return null;
  const uniqueFree = new Set<string>();
  const uniquePaid = new Set<string>();
  for (const row of data) {
    const key = String(row.brand_name || '').toLowerCase().trim();
    if (!key) continue;
    if (row.package_type === 'free_48h') uniqueFree.add(key);
    else uniquePaid.add(key);
  }
  return { uniqueFree, uniquePaid };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(compression());
  const PORT = process.env.NGINX_PORT
    ? Number(process.env.DEFAULT_APP_PORT || 3000)
    : Number(process.env.PORT || 3000);

  // Player-friendly per-IP rate limiters to protect public POST endpoints from abuse/spam loops
  const sponsorApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many sponsor requests. Please try again in a few minutes.' },
  });
  const highscoreApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many leaderboard submissions. Please wait a moment.' },
  });
  const feedbackApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many feedback submissions. Please try again shortly.' },
  });
  const summaryApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many career summary requests. Please wait a moment.' },
  });
  const imageProxyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 150,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many image requests. Please wait a moment.' },
  });

  // Strict allowlist for same-origin image proxying (used to embed real crests/trophies into exported PNG cards)
  const ALLOWED_IMAGE_PROXY_HOSTS = new Set([
    'upload.wikimedia.org',
    'thumb.wikimedia.org',
    'commons.wikimedia.org',
    'en.wikipedia.org',
    'de.wikipedia.org',
    'cdn.jsdelivr.net',
  ]);
  const ALLOWED_IMAGE_CONTENT_TYPES = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
    'image/svg+xml',
  ]);
  const MAX_PROXY_IMAGE_BYTES = 2 * 1024 * 1024;
  const IMAGE_PROXY_CACHE_TTL_MS = 60 * 60 * 1000;
  const IMAGE_PROXY_CACHE_MAX = 120;
  const imageProxyCache = new Map<string, { data: Buffer; contentType: string; expiresAt: number }>();

  const validateAllowedImageUrl = (raw: string): URL | null => {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:') return null;
      if (parsed.username || parsed.password) return null;
      if (parsed.port && parsed.port !== '443') return null;
      const host = parsed.hostname.toLowerCase();
      if (!ALLOWED_IMAGE_PROXY_HOSTS.has(host)) return null;
      return parsed;
    } catch {
      return null;
    }
  };

  app.get('/api/image-proxy', imageProxyLimiter, async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const initialUrl = validateAllowedImageUrl(rawUrl);
    if (!initialUrl) {
      return res.status(400).json({ error: 'Unsupported image URL' });
    }

    const cacheKey = initialUrl.toString();
    const cached = imageProxyCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', 'sandbox');
      return res.send(cached.data);
    }

    try {
      let currentUrl: URL = initialUrl;
      let upstream: Response | null = null;
      for (let hop = 0; hop < 4; hop++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          upstream = await fetch(currentUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            headers: {
              'User-Agent': 'FootballManagerSim/3.7 (card-export)',
              Accept: 'image/png,image/webp,image/jpeg,image/svg+xml,image/*;q=0.8',
            },
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }

        if (upstream.status >= 300 && upstream.status < 400) {
          const location = upstream.headers.get('location');
          if (!location) {
            return res.status(502).json({ error: 'Invalid redirect from image host' });
          }
          const nextUrl = validateAllowedImageUrl(new URL(location, currentUrl).toString());
          if (!nextUrl) {
            return res.status(403).json({ error: 'Redirect target not allowed' });
          }
          currentUrl = nextUrl;
          continue;
        }
        break;
      }

      if (!upstream || !upstream.ok) {
        return res.status(502).json({ error: 'Upstream image fetch failed' });
      }

      const rawContentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_IMAGE_CONTENT_TYPES.has(rawContentType)) {
        return res.status(415).json({ error: 'Unsupported image content type' });
      }

      const declaredLen = Number(upstream.headers.get('content-length') || 0);
      if (declaredLen > MAX_PROXY_IMAGE_BYTES) {
        return res.status(413).json({ error: 'Image exceeds maximum size' });
      }

      const arrBuf = await upstream.arrayBuffer();
      if (arrBuf.byteLength === 0 || arrBuf.byteLength > MAX_PROXY_IMAGE_BYTES) {
        return res.status(413).json({ error: 'Invalid image payload size' });
      }

      const buf = Buffer.from(arrBuf);
      const safeContentType = rawContentType === 'image/jpg' ? 'image/jpeg' : rawContentType;

      if (imageProxyCache.size >= IMAGE_PROXY_CACHE_MAX) {
        const oldestKey = imageProxyCache.keys().next().value;
        if (oldestKey) imageProxyCache.delete(oldestKey);
      }
      imageProxyCache.set(cacheKey, {
        data: buf,
        contentType: safeContentType,
        expiresAt: Date.now() + IMAGE_PROXY_CACHE_TTL_MS,
      });

      res.setHeader('Content-Type', safeContentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', 'sandbox');
      return res.send(buf);
    } catch {
      return res.status(504).json({ error: 'Image proxy request timed out' });
    }
  });

  // Stripe webhook requires raw body for signature verification
  app.post('/api/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!stripe || !webhookSecret || !sig) {
      return res.status(200).json({ received: true, note: 'Webhook received without active stripe/secret' });
    }

    let event: Stripe.Event | null = null;
    if (sig && webhookSecret) {
      try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
      } catch (err: any) {
        console.warn('Signature verification with configured secret failed, verifying via Stripe API:', err.message);
      }
    }

    // Direct Stripe API verification fallback: guarantees valid payment even if whsec signing secret is new/different
    if (!event) {
      try {
        const rawString = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
        const parsed = JSON.parse(rawString);
        if (parsed.type === 'checkout.session.completed' && parsed.data?.object?.id) {
          const verified = await stripe.checkout.sessions.retrieve(parsed.data.object.id);
          if (verified && (verified.payment_status === 'paid' || verified.status === 'complete')) {
            event = {
              ...parsed,
              data: { object: verified }
            } as Stripe.Event;
          }
        }
      } catch (parseErr: any) {
        console.error('Webhook verification error:', parseErr.message);
        return res.status(400).send(`Webhook Error: ${parseErr.message}`);
      }
    }

    if (!event) {
      return res.status(400).send('Unable to verify Stripe webhook authenticity');
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const metadata = session.metadata || {};
      const { brandName, logoUrl, linkUrl, packageType, tagline } = metadata;

      const safePackageType = ALLOWED_PAID_PACKAGES.has(String(packageType || '')) ? String(packageType) : '30_days';
      const safeBrandName = stripHeaderBreaks(brandName, 80);
      const safeTagline = stripHeaderBreaks(tagline || safeBrandName, 140);

      if (safeBrandName && supabaseServer) {
        const moderation = validateSponsorContent({ brandName: safeBrandName, tagline: safeTagline, linkUrl });
        if (!moderation.isValid) {
          console.warn(`[Stripe Webhook] Blocked prohibited content: ${moderation.reason}`);
          return res.json({ received: true, blocked: true, reason: moderation.reason });
        }

        const durationDays = safePackageType === '1_year' || safePackageType === '1_month' ? 365 : (safePackageType === '90_days' || safePackageType === '1_week') ? 90 : 30;
        const now = new Date();
        const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
        const resolvedLogo = resolveLogoUrl(logoUrl);
        const normalizedWebhookLink =
          sanitizeExternalHttpUrl(linkUrl, 'https://footballmanagersim.com') || 'https://footballmanagersim.com';

        try {
          const { data: existing } = await supabaseServer
            .from('press_sponsors')
            .select('id')
            .ilike('brand_name', safeBrandName)
            .eq('is_active', true)
            .gt('expires_at', now.toISOString())
            .limit(1);

          if (existing && existing.length > 0) {
            await supabaseServer
              .from('press_sponsors')
              .update({
                logo_url: resolvedLogo,
                link_url: normalizedWebhookLink,
                package_type: safePackageType,
                tagline: safeTagline,
                expires_at: expiresAt.toISOString(),
                is_active: true
              })
              .eq('id', existing[0].id);
            console.log(`[Stripe Webhook] Refreshed active sponsor: ${safeBrandName} (${safePackageType})`);
          } else {
            await supabaseServer.from('press_sponsors').insert({
              brand_name: safeBrandName,
              logo_url: resolvedLogo,
              link_url: normalizedWebhookLink,
              package_type: safePackageType,
              tagline: safeTagline,
              starts_at: now.toISOString(),
              expires_at: expiresAt.toISOString(),
              is_active: true,
            });
            console.log(`[Stripe Webhook] Successfully recorded sponsor: ${safeBrandName} (${safePackageType})`);
          }
        } catch (dbErr) {
          console.error('[Stripe Webhook] Error writing sponsor to Supabase:', dbErr);
        }
      }
    }

    res.json({ received: true });
  });

  // Informative endpoint for browser/GET requests to /api/stripe-webhook
  app.get('/api/stripe-webhook', (req, res) => {
    res.json({
      status: 'active',
      service: 'Football Manager Sim Stripe Webhook Handler',
      method: 'POST',
      acceptedEvent: 'checkout.session.completed',
      message: 'This endpoint processes automated server-to-server webhook notifications directly from Stripe.'
    });
  });

  app.use(express.json({ limit: '1mb' }));

  // API routes FIRST
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      hasStripe: Boolean(stripe),
      hasSupabase: Boolean(supabaseServer)
    });
  });

  // Create Stripe Checkout Session
  app.post('/api/create-checkout-session', sponsorApiLimiter, async (req, res) => {
    try {
      const {
        packageType = '1_day',
        brandName,
        logoUrl,
        linkUrl,
        tagline,
        slotNumber,
        origin
      } = req.body;

      if (!brandName || !linkUrl) {
        return res.status(400).json({ error: 'brandName and linkUrl are required' });
      }
      if (packageType !== 'free_48h' && !ALLOWED_PAID_PACKAGES.has(String(packageType))) {
        return res.status(400).json({ error: 'Invalid sponsorship package selected' });
      }

      const safeBrandName = stripHeaderBreaks(brandName, 80);
      const safeTagline = stripHeaderBreaks(tagline || safeBrandName, 140);
      const safeLinkUrl = sanitizeExternalHttpUrl(linkUrl);
      if (!safeBrandName || !safeLinkUrl) {
        return res.status(400).json({ error: 'Please enter a valid brand name and external http(s) URL' });
      }

      const moderation = validateSponsorContent({ brandName: safeBrandName, tagline: safeTagline, linkUrl: safeLinkUrl });
      if (!moderation.isValid) {
        return res.status(400).json({ error: moderation.reason });
      }

      if (supabaseServer) {
        const nowIso = new Date().toISOString();
        const cap = await getUniqueActiveSponsorCapacity(nowIso);
        const normBrand = safeBrandName.toLowerCase().trim();
        if (cap) {
          if (packageType === 'free_48h') {
            if (cap.uniquePaid.has(normBrand) || cap.uniqueFree.has(normBrand)) {
              return res.status(409).json({
                error: 'An active sponsor slot already exists for this brand.'
              });
            }
            if (cap.uniqueFree.size >= 2) {
              return res.status(409).json({
                error: 'Community Spotlight (48h free trial) slots are currently at full capacity (2/2 active slots). Please wait for a trial slot to expire or choose an Official Partner package.'
              });
            }
          } else {
            if (!cap.uniquePaid.has(normBrand) && cap.uniquePaid.size >= 18) {
              return res.status(409).json({
                error: 'The Press Conference Wall is currently at full capacity (18/18 active paid slots). Please check back once an active sponsor slot expires.'
              });
            }
          }
        }
      }

      const clientOrigin = resolveSafeClientOrigin(req, origin);
      const packages: Record<string, { name: string; amount: number; days: number }> = {
        '30_days': { name: '30-Day Official Partner Slot', amount: 99, days: 30 },
        '90_days': { name: '90-Day Seasonal Headline Partner Slot', amount: 249, days: 90 },
        '1_year': { name: '1-Year Annual Executive Partner Slot', amount: 499, days: 365 },
        // Legacy aliases
        '1_day': { name: '30-Day Official Partner Slot', amount: 99, days: 30 },
        '1_week': { name: '90-Day Seasonal Headline Partner Slot', amount: 249, days: 90 },
        '1_month': { name: '1-Year Annual Executive Partner Slot', amount: 499, days: 365 }
      };

      const selectedPkg = packages[packageType] || packages['30_days'];
      const safeMetadataLogo = encodeSafeLogoForMetadata(logoUrl);
      const safeStripeImageUrl = typeof logoUrl === 'string' ? isSafeHttpLogoUrl(logoUrl.trim()) : null;

      if (stripe) {
        const metadata: Record<string, string> = {
          brandName: safeBrandName,
          logoUrl: safeMetadataLogo,
          linkUrl: safeLinkUrl.substring(0, 400),
          packageType: String(packageType),
          tagline: safeTagline
        };
        if (slotNumber) {
          metadata.slotNumber = String(slotNumber).slice(0, 10);
        }

        const slotParam = slotNumber ? `&slot=${encodeURIComponent(String(slotNumber).slice(0, 10))}` : '';
        const session = await stripe.checkout.sessions.create({
          payment_method_types: ['card'],
          mode: 'payment',
          line_items: [
            {
              price_data: {
                currency: 'eur',
                product_data: {
                  name: selectedPkg.name,
                  description: `Football Manager Sim - Press Conference Wall Placement (${selectedPkg.days} day${selectedPkg.days > 1 ? 's' : ''}) for ${safeBrandName}`,
                  images: safeStripeImageUrl ? [safeStripeImageUrl] : undefined
                },
                unit_amount: selectedPkg.amount
              },
              quantity: 1
            }
          ],
          metadata,
          success_url: `${clientOrigin}/?view=leaderboard&sponsor_status=success&session_id={CHECKOUT_SESSION_ID}&brand=${encodeURIComponent(safeBrandName)}&pkg=${encodeURIComponent(String(packageType))}${slotParam}&link=${encodeURIComponent(safeLinkUrl)}&logo=${encodeURIComponent(safeMetadataLogo)}`,
          cancel_url: `${clientOrigin}/?view=leaderboard&sponsor_status=cancelled`
        });

        return res.json({ checkoutUrl: session.url, sessionId: session.id, isLiveStripe: true });
      } else {
        // Fallback demo mode when STRIPE_SECRET_KEY is not yet populated
        const mockSessionId = `test_session_${Date.now()}`;
        const slotParam = slotNumber ? `&slot=${encodeURIComponent(String(slotNumber).slice(0, 10))}` : '';
        const demoCheckoutUrl = `${clientOrigin}/?view=leaderboard&sponsor_status=success&session_id=${mockSessionId}&brand=${encodeURIComponent(safeBrandName)}&logo=${encodeURIComponent(safeMetadataLogo)}&link=${encodeURIComponent(safeLinkUrl)}&pkg=${encodeURIComponent(String(packageType))}${slotParam}&demo=true`;
        return res.json({
          checkoutUrl: demoCheckoutUrl,
          sessionId: mockSessionId,
          isLiveStripe: false,
          note: 'Stripe API key not configured; redirected via test preview flow'
        });
      }
    } catch (error: any) {
      console.error('Error creating checkout session:', error);
      res.status(500).json({ error: 'Failed to initialize payment session' });
    }
  });

  // Verify and activate sponsor after Stripe return
  app.post('/api/confirm-sponsor-session', sponsorApiLimiter, async (req, res) => {
    try {
      const { sessionId, brandName, logoUrl, linkUrl, packageType, tagline } = req.body || {};

      let verifiedBrand = stripHeaderBreaks(brandName, 80);
      let verifiedLogo = logoUrl;
      let verifiedLink = linkUrl;
      let verifiedPackage = String(packageType || '30_days');
      let verifiedTagline = stripHeaderBreaks(tagline || verifiedBrand, 140);

      // Free 48h community spotlight bypasses Stripe
      const isFreeCommunity = verifiedPackage === 'free_48h';
      if (!isFreeCommunity && !ALLOWED_PAID_PACKAGES.has(verifiedPackage)) {
        return res.status(400).json({ error: 'Invalid sponsorship package type' });
      }

      if (!isFreeCommunity) {
        if (!stripe || typeof sessionId !== 'string' || !sessionId || sessionId.startsWith('test_session_')) {
          return res.status(403).json({ error: 'Missing or invalid Stripe payment session' });
        }

        try {
          const session = await stripe.checkout.sessions.retrieve(sessionId);
          if (session.payment_status !== 'paid' && session.status !== 'complete') {
            return res.status(403).json({ error: 'Stripe payment has not been completed' });
          }

          if (session.metadata) {
            verifiedBrand = stripHeaderBreaks(session.metadata.brandName || verifiedBrand, 80);
            verifiedLogo = session.metadata.logoUrl || verifiedLogo;
            verifiedLink = session.metadata.linkUrl || verifiedLink;
            if (session.metadata.packageType && ALLOWED_PAID_PACKAGES.has(session.metadata.packageType)) {
              verifiedPackage = session.metadata.packageType;
            }
            verifiedTagline = stripHeaderBreaks(session.metadata.tagline || verifiedBrand, 140);
          }
        } catch (sErr: any) {
          console.warn('Could not verify Stripe session:', sErr.message);
          return res.status(403).json({ error: 'Stripe session validation failed' });
        }
      }

      if (!verifiedBrand) {
        return res.status(400).json({ error: 'Invalid or missing sponsor brand data' });
      }

      const moderation = validateSponsorContent({
        brandName: verifiedBrand,
        tagline: verifiedTagline,
        linkUrl: verifiedLink
      });
      if (!moderation.isValid) {
        return res.status(400).json({ error: moderation.reason });
      }

      const durationDays = isFreeCommunity
        ? 2
        : (verifiedPackage === '1_year' || verifiedPackage === '1_month' ? 365 : (verifiedPackage === '90_days' || verifiedPackage === '1_week') ? 90 : 30);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const finalResolvedLogo = resolveLogoUrl(verifiedLogo);
      const normalizedVerifiedLink =
        sanitizeExternalHttpUrl(verifiedLink, 'https://footballmanagersim.com') || 'https://footballmanagersim.com';

      const sponsorData = {
        brand_name: verifiedBrand,
        logo_url: finalResolvedLogo,
        link_url: normalizedVerifiedLink,
        package_type: verifiedPackage,
        tagline: verifiedTagline,
        starts_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        is_active: true
      };

      if (supabaseServer) {
        try {
          const cap = await getUniqueActiveSponsorCapacity(now.toISOString());
          const normVerifiedBrand = verifiedBrand.toLowerCase().trim();

          // Prevent free_48h from ever overwriting an existing active paid OR free sponsor slot
          if (isFreeCommunity) {
            if (cap && (cap.uniquePaid.has(normVerifiedBrand) || cap.uniqueFree.has(normVerifiedBrand))) {
              return res.status(409).json({
                error: 'An active sponsor slot already exists for this brand.'
              });
            }
            if (cap && cap.uniqueFree.size >= 2) {
              return res.status(409).json({
                error: 'Community Spotlight (48h free trial) slots are currently at full capacity (2/2 active slots). Please wait for a trial slot to expire or choose an Official Partner package.'
              });
            }
          }

          const { data: existing } = await supabaseServer
            .from('press_sponsors')
            .select('id, package_type')
            .ilike('brand_name', verifiedBrand)
            .eq('is_active', true)
            .gt('expires_at', now.toISOString())
            .limit(1);

          if (existing && existing.length > 0) {
            if (isFreeCommunity) {
              return res.status(409).json({
                error: 'An active sponsor slot already exists for this brand.'
              });
            }
            const { data, error } = await supabaseServer
              .from('press_sponsors')
              .update(sponsorData)
              .eq('id', existing[0].id)
              .select('*')
              .single();

            if (!error && data) {
              return res.json({ success: true, sponsor: data });
            }
          } else {
            if (!isFreeCommunity && cap && !cap.uniquePaid.has(normVerifiedBrand) && cap.uniquePaid.size >= 18) {
              return res.status(409).json({
                error: 'The Press Conference Wall is currently at full capacity (18/18 active paid slots).'
              });
            }

            const { data, error } = await supabaseServer
              .from('press_sponsors')
              .insert(sponsorData)
              .select('*')
              .single();

            if (!error && data) {
              return res.json({ success: true, sponsor: data });
            }
          }
        } catch (dbErr) {
          console.warn('Supabase insertion error on confirmation:', dbErr);
        }
      }

      // Return verified sponsor for local client activation
      return res.json({
        success: true,
        sponsor: {
          id: `confirmed-${Date.now()}`,
          ...sponsorData,
          created_at: now.toISOString()
        }
      });
    } catch (error: any) {
      console.error('Error confirming sponsor session:', error);
      res.status(500).json({ error: 'Confirmation failed' });
    }
  });

  // Authenticated Highscore Submission with Salted Signature Verification
  const HIGHSCORE_SALT = 'FMS_AUTHENTICATED_LEADERBOARD_SALT_2026_V1';

  app.post('/api/submit-highscore', highscoreApiLimiter, async (req, res) => {
    try {
      const {
        managerName,
        clubName,
        score,
        trophies,
        seasonsPlayed = 35,
        trophiesWon = trophies ?? 0,
        careerWins = 0,
        date,
        start_tier,
        signature
      } = req.body;

      if (!managerName || !clubName || typeof score !== 'number') {
        return res.status(400).json({ error: 'Invalid score payload structure' });
      }

      // Verify salted hash signature
      const normClub = String(clubName || '').trim().toLowerCase();
      const normManager = String(managerName || '').trim().toLowerCase();
      const expectedSig = crypto
        .createHash('sha256')
        .update(`${score}:${normClub}:${normManager}:${HIGHSCORE_SALT}`)
        .digest('hex');

      if (!signature || signature !== expectedSig) {
        return res.status(403).json({ error: 'Highscore rejected: signature mismatch / unauthenticated payload' });
      }

      // Server-side mathematical plausibility check:
      // Verify score, seasonsPlayed, trophiesWon, and careerWins are finite integers within realistic per-season ceilings
      const numScore = Number(score);
      const numSeasons = Number(seasonsPlayed ?? 35);
      const numTrophies = Number(trophiesWon ?? trophies ?? 0);
      const numWins = Number(careerWins ?? 0);

      const areFiniteIntegers =
        Number.isFinite(numScore) && Number.isInteger(numScore) &&
        Number.isFinite(numSeasons) && Number.isInteger(numSeasons) &&
        Number.isFinite(numTrophies) && Number.isInteger(numTrophies) &&
        Number.isFinite(numWins) && Number.isInteger(numWins);

      if (!areFiniteIntegers) {
        return res.status(403).json({ error: 'Highscore rejected: non-finite or non-integer career metrics' });
      }

      // Realistic per-season ceilings (Standard Career max = 35 seasons; up to 6 trophies/season, 45 wins/season, 65,000 pts/season)
      const withinSeasonBounds = numSeasons >= 1 && numSeasons <= 35;
      const maxPlausibleTrophies = Math.min(210, numSeasons * 6);
      const maxPlausibleWins = numSeasons * 45;
      const maxPlausibleScore = Math.min(2000000, numSeasons * 65000);

      if (
        !withinSeasonBounds ||
        numScore < 0 || numScore > maxPlausibleScore ||
        numTrophies < 0 || numTrophies > maxPlausibleTrophies ||
        numWins < 0 || numWins > maxPlausibleWins
      ) {
        return res.status(403).json({
          error: 'Highscore rejected: failed server-side mathematical plausibility check against per-season ceilings'
        });
      }

      const safeScore = Math.max(0, Math.min(2000000, Math.round(numScore)));
      const safeTrophies = Math.max(0, Math.min(210, Math.round(numTrophies)));
      const safeManager = sanitizeLeaderboardManagerName(stripHeaderBreaks(managerName, 50));
      const safeClub = stripHeaderBreaks(clubName, 50);
      const safeDate = new Date().toISOString();
      const rawTierNum = Number(start_tier);
      const safeTier = Number.isFinite(rawTierNum) ? Math.max(1, Math.min(11, Math.round(rawTierNum))) : 1;

      const record = {
        managerName: safeManager,
        clubName: safeClub,
        score: safeScore,
        trophies: safeTrophies,
        date: safeDate,
        start_tier: safeTier
      };

      if (supabaseServer) {
        try {
          const { error } = await supabaseServer.from('highscores').insert(record);
          if (error) {
            console.warn('Supabase service_role highscore insert error:', error.message);
          }
        } catch (dbErr) {
          console.warn('Supabase highscore db exception:', dbErr);
        }
      }

      return res.json({ success: true, highscore: record });
    } catch (err: any) {
      console.error('Highscore submission exception:', err);
      res.status(500).json({ error: 'Internal error' });
    }
  });

  app.post('/api/generate-career-summary', summaryApiLimiter, async (req, res) => {
    try {
      const {
        managerName,
        directorName,
        clubName,
        managedClubs,
        seasons = 0,
        matches = 0,
        wins = 0,
        winPct = 0,
        trophies = 0,
        clTrophies = 0,
        managerRep = 50,
        morale = 75
      } = req.body || {};

      const resolvedManager = stripHeaderBreaks(
        (typeof managerName === 'string' && managerName.trim()) ||
        (typeof directorName === 'string' && directorName.trim()) ||
        'The Manager',
        60
      );
      const safeClub = stripHeaderBreaks(clubName, 60) || 'the club';
      const validClubs = Array.isArray(managedClubs)
        ? managedClubs.map((c: unknown) => stripHeaderBreaks(c, 50)).filter(Boolean)
        : [];
      const clubsList = validClubs.length > 0 ? validClubs.slice(0, 3).join(', ') : safeClub;
      const safeSeasons = Math.max(0, Math.min(100, Math.round(Number(seasons) || 0)));
      const safeMatches = Math.max(0, Math.min(5000, Math.round(Number(matches) || 0)));
      const safeWins = Math.max(0, Math.min(5000, Math.round(Number(wins) || 0)));
      const safeWinPct = Math.max(0, Math.min(100, Math.round(Number(winPct) || 0)));
      const safeTrophies = Math.max(0, Math.min(300, Math.round(Number(trophies) || 0)));
      const safeClTrophies = Math.max(0, Math.min(100, Math.round(Number(clTrophies) || 0)));
      const safeRep = Math.max(0, Math.min(100, Math.round(Number(managerRep) || 50)));
      const safeMorale = Math.max(0, Math.min(100, Math.round(Number(morale) || 75)));

      const seasonWord = safeSeasons === 1 ? 'season' : 'seasons';
      const trophyWord = safeTrophies === 1 ? 'trophy' : 'trophies';
      const clWord = safeClTrophies === 1 ? 'European Cup' : 'European Cups';
      let summary = '';

      if (safeClTrophies >= 3 && safeWinPct >= 58) {
        summary = `${resolvedManager} built a generational dynasty: ${safeTrophies} ${trophyWord}, ${safeClTrophies} ${clWord}, and a ${safeWinPct}% win rate across ${safeSeasons} ${seasonWord}. Statues outside ${safeClub} feel inevitable.`;
      } else if (safeTrophies >= 10 && safeWinPct >= 58) {
        summary = `${safeSeasons === 1 ? 'One whirlwind season' : `${safeSeasons} ruthless ${seasonWord}`}, ${safeTrophies} ${trophyWord}, and a ${safeWinPct}% win rate. ${safeClub}’s trophy room may never be the same.`;
      } else if (safeSeasons <= 3 && safeTrophies === 0 && safeWinPct < 45) {
        summary = `${safeSeasons} ${seasonWord}, zero silverware, and a rough ${safeWinPct}% win rate at ${safeClub}. The boardroom thanked ${resolvedManager} for the memories and changed the locks.`;
      } else if (safeSeasons <= 3 && safeWinPct >= 55) {
        summary = `Short spell, sharp impact: ${safeSeasons} ${seasonWord}, a ${safeWinPct}% win rate, and ${safeTrophies} ${trophyWord} at ${safeClub}. Left the dugout with fans wanting an encore.`;
      } else if (safeTrophies >= 8) {
        summary = `Silverware followed ${resolvedManager} everywhere — ${safeTrophies} ${trophyWord} across ${safeSeasons} ${seasonWord} and ${clubsList}. Closed the book at ${safeClub} with a ${safeRep}/100 legacy.`;
      } else if (safeWinPct >= 52) {
        summary = `Dependable and sharp over ${safeSeasons} ${seasonWord}: ${safeWins} wins (${safeWinPct}%), ${safeTrophies} ${trophyWord}, and steady progress at ${safeClub}.`;
      } else if (safeTrophies === 0) {
        summary = `${safeSeasons} ${seasonWord} across ${clubsList} with plenty of drama, a ${safeWinPct}% win rate, and an empty cabinet. Football rarely forgets a chaotic ride.`;
      } else {
        summary = `A hard-fought ${safeSeasons}-season run through ${clubsList}, finishing at ${safeClub} with ${safeTrophies} ${trophyWord} and a ${safeWinPct}% win rate.`;
      }

      res.json({ text: summary });
    } catch (error) {
      console.error("Error generating summary:", error);
      res.status(500).json({ error: 'Failed to generate summary' });
    }
  });

  // Feedback & Crash Report submission endpoint (recipient email kept strictly server-side, no API key required)
  const FEEDBACK_RECIPIENT_EMAIL = 'kuehnewilly@gmail.com';
  app.post('/api/feedback', feedbackApiLimiter, async (req, res) => {
    try {
      const { type, subject, title, description, contactEmail, diagnostics, crashReport, crashLogs } = req.body || {};
      const reportTypeLabel = type === 'feature' ? 'Feature Request' : 'Bug / Crash Report';
      const safeTitle = stripHeaderBreaks(title || 'Untitled Report', 160) || 'Untitled Report';
      const emailSubject = stripHeaderBreaks(subject || `[FMS v3.7 ${reportTypeLabel}] ${safeTitle}`, 200);
      const safeDescription = String(description || '(No additional details provided)').slice(0, 4000);
      const safeDiagnostics = String(diagnostics || '(No diagnostics attached)').slice(0, 8000);
      const rawContact = stripHeaderBreaks(contactEmail || '', 120);
      const safeContactEmail = STRICT_EMAIL_RE.test(rawContact) ? rawContact : undefined;
      const submittedAt = new Date().toISOString();

      const crashSummary = crashReport && typeof crashReport === 'object'
        ? `${stripHeaderBreaks(crashReport.context || 'Crash', 80)}: ${stripHeaderBreaks(crashReport.message || 'Unknown error', 300)}${
            crashReport.clubName ? ` (${stripHeaderBreaks(crashReport.clubName, 60)}, Tier ${Number(crashReport.tier) || 0}, Year ${Number(crashReport.year) || 0}, Phase: ${stripHeaderBreaks(crashReport.seasonPhase || '', 30)})` : ''
          }${crashReport.stack ? `\n\nStack:\n${String(crashReport.stack).slice(0, 4000)}` : ''}`.slice(0, 6000)
        : 'None';

      const payloadSummary = {
        to: FEEDBACK_RECIPIENT_EMAIL,
        type: reportTypeLabel,
        subject: emailSubject,
        title: safeTitle,
        contactEmail: safeContactEmail || 'anonymous',
        description: safeDescription,
        diagnostics: safeDiagnostics,
        crashSummary,
        crashCount: Array.isArray(crashLogs) ? Math.min(crashLogs.length, 100) : (crashReport ? 1 : 0),
        timestamp: submittedAt
      };

      console.log(`[Feedback Report Routed to ${FEEDBACK_RECIPIENT_EMAIL}]:`, payloadSummary);

      // 1. Save to Supabase `feedback_reports` table
      let supabaseSaved = false;
      try {
        const DEFAULT_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdycmhsaGhpbm1qZ2xudm1tYnpiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc1MDM3ODYsImV4cCI6MjEwMzA3OTc4Nn0.rqONT4AeXhmFNL-r9nrMc7V35cSDloCiELILkk1roYY';
        const sbClient = supabaseServer || createClient(supabaseUrl, process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_ANON_KEY);
        const { error } = await sbClient.from('feedback_reports').insert({
          report_type: type === 'feature' ? 'feature' : 'bug',
          subject: emailSubject,
          title: safeTitle,
          description: safeDescription,
          contact_email: safeContactEmail || 'anonymous',
          diagnostics: safeDiagnostics,
          crash_summary: crashSummary,
          crash_report: crashReport || null,
          recipient_email: FEEDBACK_RECIPIENT_EMAIL,
          created_at: submittedAt
        });
        supabaseSaved = !error;
      } catch (sbErr) {
        console.warn('Supabase feedback_reports insert warning:', sbErr);
      }

      // 2. Deliver email (Resend if RESEND_API_KEY configured, else FormSubmit fallback)
      let emailDelivered = false;
      const resendApiKey = process.env.RESEND_API_KEY;
      if (resendApiKey) {
        try {
          const resendRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              from: 'Football Manager Sim <onboarding@resend.dev>',
              to: [FEEDBACK_RECIPIENT_EMAIL],
              reply_to: safeContactEmail,
              subject: emailSubject,
              text: [
                `Report Type: ${reportTypeLabel}`,
                `Title: ${safeTitle}`,
                `User Email: ${safeContactEmail || 'anonymous'}`,
                `Timestamp: ${submittedAt}`,
                '',
                '--- DESCRIPTION ---',
                safeDescription,
                '',
                '--- DIAGNOSTICS ---',
                safeDiagnostics,
                '',
                '--- CRASH DETAILS ---',
                crashSummary
              ].join('\n')
            })
          });
          emailDelivered = resendRes.ok;
        } catch (resendErr) {
          console.warn('Resend email warning:', resendErr);
        }
      }

      if (!emailDelivered) {
        try {
          const originHeader = resolveSafeClientOrigin(req);
          const refererHeader = `${originHeader}/`;

          const formSubmitPayload: Record<string, string> = {
            _subject: emailSubject,
            _template: 'table',
            _captcha: 'false',
            Report_Type: reportTypeLabel,
            Summary: safeTitle,
            User_Email: safeContactEmail || 'anonymous',
            Description: safeDescription,
            Diagnostics: safeDiagnostics,
            Crash_Details: crashSummary,
            Timestamp: submittedAt
          };
          if (safeContactEmail) {
            formSubmitPayload._replyto = safeContactEmail;
          }

          const relayRes = await fetch(`https://formsubmit.co/ajax/${FEEDBACK_RECIPIENT_EMAIL}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              'Origin': originHeader,
              'Referer': refererHeader,
              'User-Agent': 'Mozilla/5.0 (compatible; FootballManagerSim/3.7)'
            },
            body: JSON.stringify(formSubmitPayload)
          });

          emailDelivered = relayRes.ok;
        } catch (relayErr) {
          console.warn('FormSubmit relay warning:', relayErr);
        }
      }

      res.json({ ok: true, supabaseSaved, delivered: emailDelivered });
    } catch (err) {
      console.error('Error recording feedback:', err);
      res.status(500).json({ error: 'Failed to record feedback' });
    }
  });

  const distPath = path.join(process.cwd(), 'dist');
  const distIndexPath = path.join(distPath, 'index.html');

  const getLatestSourceMtimeMs = (): number => {
    let latest = 0;
    const visit = (target: string) => {
      try {
        const st = fs.statSync(target);
        if (st.isDirectory()) {
          for (const entry of fs.readdirSync(target)) {
            if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue;
            visit(path.join(target, entry));
          }
        } else if (st.mtimeMs > latest) {
          latest = st.mtimeMs;
        }
      } catch {
        // Ignore transient fs errors
      }
    };
    visit(path.join(process.cwd(), 'index.html'));
    visit(path.join(process.cwd(), 'src'));
    return latest;
  };

  let freshDistCache: { checkedAt: number; fresh: boolean } = { checkedAt: 0, fresh: false };
  const isFreshDistAvailable = (): boolean => {
    const now = Date.now();
    if (now - freshDistCache.checkedAt < 2000) {
      return freshDistCache.fresh;
    }
    let fresh = false;
    try {
      if (fs.existsSync(distIndexPath)) {
        const distMtime = fs.statSync(distIndexPath).mtimeMs;
        const srcMtime = getLatestSourceMtimeMs();
        fresh = distMtime >= srcMtime;
      }
    } catch {
      fresh = false;
    }
    freshDistCache = { checkedAt: now, fresh };
    return fresh;
  };

  const distAssetsMiddleware = express.static(path.join(distPath, 'assets'), {
    maxAge: '1y',
    immutable: true,
  });
  const distStaticMiddleware = express.static(distPath, {
    index: false,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html') || filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  });

  // Vite middleware for development (with automatic compiled dist/ fast path when dist is fresher than src/)
  if (process.env.NODE_ENV !== 'production') {
    let viteServerPromise: Promise<Awaited<ReturnType<typeof createViteServer>>> | null = null;
    const getViteServer = () => {
      if (!viteServerPromise) {
        viteServerPromise = createViteServer({
          server: {
            middlewareMode: true,
            allowedHosts: true,
            hmr: false,
          },
          appType: 'spa',
        }).catch((err) => {
          viteServerPromise = null;
          throw err;
        });
      }
      return viteServerPromise;
    };

    app.use('/assets', (req, res, next) => {
      if (isFreshDistAvailable()) {
        return distAssetsMiddleware(req, res, next);
      }
      next();
    });

    app.use((req, res, next) => {
      if (
        req.method === 'GET' &&
        !req.path.startsWith('/api/') &&
        !req.path.startsWith('/src/') &&
        !req.path.startsWith('/@') &&
        !req.path.startsWith('/node_modules/') &&
        isFreshDistAvailable()
      ) {
        if (req.path === '/' || req.path === '/index.html') {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          return res.sendFile(distIndexPath);
        }
        return distStaticMiddleware(req, res, () => {
          if (req.headers.accept?.includes('text/html') && !path.extname(req.path)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            return res.sendFile(distIndexPath);
          }
          next();
        });
      }
      next();
    });

    app.use((req, res, next) => {
      if (req.method === 'GET') {
        if (req.path === '/' || req.headers.accept?.includes('text/html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (req.path.startsWith('/src/')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      }
      next();
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await getViteServer();
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`);
      if (!isFreshDistAvailable()) {
        void getViteServer().catch((err) => {
          console.error('Background Vite initialization error:', err);
        });
      }
    });
  } else {
    app.use('/assets', distAssetsMiddleware);
    app.use(distStaticMiddleware);
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(distIndexPath);
    });

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`);
    });
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
