# Agent Guidelines

- **Translations:** No further German translations are needed. Default to English for all new UI text, features, and content.

## UI, UX & Product Guidance (Grounded in Player Analytics)

- **Compact Laptop & Chromebook First (78% Desktop Share):** Most desktop players play on compact vertical-height screens (`1366×768`, `1536×864`, `1280×720`, plus significant Chrome OS / Edge traffic). Keep dashboards, headers, and modals vertically tight (`max-h-[90vh]` with clean internal scroll), avoid multi-row header sprawl, and keep primary actions visible above the fold at `768px` height.
- **Mobile Parity (~20% of Players, ~56 min Avg Engagement):** Mobile players (`390×844`, `393×852`, `360×800`) engage nearly as deeply as desktop players (~83% engagement rate). Treat mobile layouts as first-class: generous tap targets, zero horizontal overflow, legible compact stat rows, and clean touch controls on 3D/venue views.
- **Browser Auto-Translate Resilience:** Meaningful audiences in Spanish, Portuguese, Indonesian, French, Italian, Vietnamese, and Turkish play via browser auto-translate. Keep UI strings concise and self-contained, avoid splitting sentences across sibling inline elements inside interactive controls, and preserve the `Node.prototype.removeChild` / `insertBefore` DOM guards in `src/main.tsx`.
- **Road-to-Glory & Long-Career Immersion:** Players average 8+ seasons per career, with heavy play in English lower-league Road-to-Glory clubs alongside top global clubs. Keep lower-tier economics, stadium upgrades, facility progression, and board copy tier-authentic, and guard all club-name matchers by country, reserve status, and exact/disambiguated names so arch-rivals and lower-tier clubs never inherit the wrong stadium, bio, derby, or events.
- **Retention & Feature Discovery:** Players play intensely on Days 0–2 (~60–78 min/day) with steeper drop-off by Day 7. Keep career resumption frictionless, make high-value features (Venue/Stadium expansion, Real-Name Mod, Facilities, Job Market) clearly discoverable, and surface clear multi-season progression hooks.
- **Analytics Hygiene:** Never duplicate `gtag('config')` or hardcode another product's Measurement ID. Route all gameplay events through `trackEvent()` in `src/analytics.ts` (never inside React `setState` updaters), preserve Google Consent Mode v2 compliance, and keep `initGA()` idempotent.

