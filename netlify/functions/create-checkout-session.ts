import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { validateSponsorContent, sanitizeExternalHttpUrl } from '../../src/utils/sponsorModeration';
import { encodeSafeLogoForMetadata, isSafeHttpLogoUrl } from '../../src/utils/sponsorPresets';

const DEFAULT_SUPABASE_URL = 'https://grrhlhhinmjglnvmmbzb.supabase.co';
const ALLOWED_PAID_PACKAGES = new Set(['30_days', '90_days', '1_year', '1_day', '1_week', '1_month']);
const stripHeaderBreaks = (val: unknown, maxLen: number): string =>
  String(val ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);

function resolveSafeNetlifyOrigin(requestedOrigin?: unknown, headerOrigin?: unknown): string {
  const candidates = [
    typeof requestedOrigin === 'string' ? requestedOrigin : '',
    typeof headerOrigin === 'string' ? headerOrigin : ''
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      const hostname = parsed.hostname.toLowerCase();
      const isAllowed =
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === 'footballmanagersim.com' ||
        hostname.endsWith('.footballmanagersim.com') ||
        hostname.endsWith('.netlify.app') ||
        hostname.endsWith('.run.app');
      if (isAllowed) return parsed.origin;
    } catch {
      // Ignore invalid origin strings
    }
  }
  return 'https://footballmanagersim.com';
}

const stripeKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeKey ? new Stripe(stripeKey) : null;

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = (supabaseUrl && supabaseServiceRoleKey)
  ? createClient(supabaseUrl, supabaseServiceRoleKey)
  : null;

export const handler = async (event: any) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const {
      packageType = '30_days',
      brandName,
      logoUrl = '',
      linkUrl,
      tagline,
      slotNumber,
      origin
    } = JSON.parse(event.body || '{}');

    if (!brandName || !linkUrl) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'brandName and linkUrl are required' })
      };
    }

    if (packageType !== 'free_48h' && !ALLOWED_PAID_PACKAGES.has(String(packageType))) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Invalid sponsorship package selected' })
      };
    }

    const safeBrandName = stripHeaderBreaks(brandName, 80);
    const safeTagline = stripHeaderBreaks(tagline || safeBrandName, 140);
    const safeLinkUrl = sanitizeExternalHttpUrl(linkUrl);
    if (!safeBrandName || !safeLinkUrl) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Please enter a valid brand name and external http(s) URL' })
      };
    }

    const moderation = validateSponsorContent({ brandName: safeBrandName, tagline: safeTagline, linkUrl: safeLinkUrl });
    if (!moderation.isValid) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: moderation.reason, autoFiltered: true })
      };
    }

    // Two-Pool Unique-Brand Capacity Check: Up to 18 active paid sponsors, max 2 active free_48h sponsors
    if (supabase) {
      const nowIso = new Date().toISOString();
      const { data: activeRows, error: capErr } = await supabase
        .from('press_sponsors')
        .select('brand_name, package_type')
        .eq('is_active', true)
        .gt('expires_at', nowIso)
        .limit(500);

      if (!capErr && Array.isArray(activeRows)) {
        const uniqueFree = new Set<string>();
        const uniquePaid = new Set<string>();
        for (const r of activeRows) {
          const k = String(r.brand_name || '').toLowerCase().trim();
          if (!k) continue;
          if (r.package_type === 'free_48h') uniqueFree.add(k);
          else uniquePaid.add(k);
        }
        const normBrand = safeBrandName.toLowerCase().trim();
        if (packageType === 'free_48h') {
          if (uniquePaid.has(normBrand) || uniqueFree.has(normBrand)) {
            return {
              statusCode: 409,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ error: 'An active sponsor slot already exists for this brand.' })
            };
          }
          if (uniqueFree.size >= 2) {
            return {
              statusCode: 409,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                error: 'Community Spotlight (48h free trial) slots are currently at full capacity (2/2 active slots). Please wait for a trial slot to expire or choose an Official Partner package.'
              })
            };
          }
        } else {
          if (!uniquePaid.has(normBrand) && uniquePaid.size >= 18) {
            return {
              statusCode: 409,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                error: 'The Press Conference Wall is currently at full capacity (18/18 active paid slots). No new slots can be purchased until an active slot expires.'
              })
            };
          }
        }
      }
    }

    if (!stripe) {
      return {
        statusCode: 500,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Stripe secret key is not configured on the server' })
      };
    }

    const packages: Record<string, { name: string; amount: number; days: number }> = {
      '30_days': { name: '30-Day Official Partner Slot', amount: 99, days: 30 },
      '90_days': { name: '90-Day Seasonal Headline Partner Slot', amount: 249, days: 90 },
      '1_year': { name: '1-Year Annual Executive Partner Slot', amount: 499, days: 365 },
      '1_day': { name: '30-Day Official Partner Slot', amount: 99, days: 30 },
      '1_week': { name: '90-Day Seasonal Headline Partner Slot', amount: 249, days: 90 },
      '1_month': { name: '1-Year Annual Executive Partner Slot', amount: 499, days: 365 }
    };

    const selectedPkg = packages[packageType] || packages['30_days'];
    const safeMetadataLogo = encodeSafeLogoForMetadata(logoUrl);
    const safeStripeImageUrl = typeof logoUrl === 'string' ? isSafeHttpLogoUrl(logoUrl.trim()) : null;
    const safeOrigin = resolveSafeNetlifyOrigin(origin, event.headers?.origin || event.headers?.Origin);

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
              description: `Football Manager Sim - Press Placement (${selectedPkg.days} day${selectedPkg.days > 1 ? 's' : ''}) for ${safeBrandName}`,
              images: safeStripeImageUrl ? [safeStripeImageUrl] : undefined
            },
            unit_amount: selectedPkg.amount
          },
          quantity: 1
        }
      ],
      metadata,
      success_url: `${safeOrigin}/?view=leaderboard&sponsor_status=success&session_id={CHECKOUT_SESSION_ID}&brand=${encodeURIComponent(
        safeBrandName
      )}&pkg=${encodeURIComponent(String(packageType))}${slotParam}&link=${encodeURIComponent(safeLinkUrl)}&logo=${encodeURIComponent(safeMetadataLogo)}`,
      cancel_url: `${safeOrigin}/?view=leaderboard&sponsor_status=cancelled`
    });

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({ checkoutUrl: session.url, sessionId: session.id, isLiveStripe: true })
    };
  } catch (error: any) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Failed to create checkout session' })
    };
  }
};
