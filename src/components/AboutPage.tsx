import React, { useState } from 'react';
import { Club, Language } from '../types';
import { ALL_CLUBS } from '../data/clubsData';
import { DatabaseModal } from './DatabaseModal';
import { SEO_FAQ_ITEMS } from '../utils/seoMetadata';

interface AboutPageProps {
  clubsDb?: Club[];
  lang: Language;
  hasActiveGame?: boolean;
  onStartCareer?: () => void;
  onUpdateClubsDb?: (clubs: Club[], isModActive: boolean, isCustomJson?: boolean) => void;
}

type AboutTab = 'overview' | 'roadmap' | 'guide' | 'updates';

const OVERVIEW_PILLARS = [
  {
    title: '1,206 Clubs (1,782 w/ Mod) Across 21–36 Nations',
    body: 'Climb authentic promotion and relegation pyramids across 67 base divisions (99 with the Real-Name Mod) in Germany (11 tiers), England (7 tiers), Spain, Italy, Portugal, France, the USA, Brazil, Argentina, Japan, Turkey, Scotland, Switzerland, Austria, Croatia, Slovakia, and Greece.',
  },
  {
    title: '325 Iconic 3D Stadiums & Live Match Engine',
    body: 'Watch matchdays unfold in real-time 3D WebGL venues with day/night floodlights, weather, ultras and away fan allocations, custom stadium expansions, and Decision Day title showdowns.',
  },
  {
    title: 'Tactics, Transfers, Youth Academy & Finances',
    body: 'Master tactical philosophies, hire head coaches, negotiate signings, graduate U19 wonderkids, pitch sponsors, manage club debt or launch an IPO while keeping the board confident.',
  },
  {
    title: 'Domestic Cups, Continental Glory & World Cup',
    body: 'Chase national cups, Supercups, European and global continental crowns, and international World Cup glory across 35-season dynasties, Endless Mode, or historical eras from 1950 to 2026.',
  },
] as const;

const ROADMAP_2027_MILESTONES = [
  {
    id: 'morocco',
    quarter: 'Phase 1 · 2027',
    title: 'Morocco',
    scope: 'Domestic Pyramid & Cup',
    summary:
      'Playable Moroccan divisions with fierce Casablanca and Rabat derbies, passionate ultras culture, and iconic North African grounds.',
  },
  {
    id: 'algeria',
    quarter: 'Phase 2 · 2027',
    title: 'Algeria',
    scope: 'Domestic Pyramid & Cup',
    summary:
      'Playable Algerian league tiers bringing historic Maghreb clubs, electric stadium atmospheres, and dramatic title races.',
  },
  {
    id: 'south-africa',
    quarter: 'Phase 3 · 2027',
    title: 'South Africa',
    scope: 'Domestic Pyramid & Cup',
    summary:
      'Playable South African football pyramid featuring landmark championship venues, Soweto derby nights, and youth talent pipelines.',
  },
  {
    id: 'afcl',
    quarter: 'Milestone · 2027',
    title: 'African Champions League',
    scope: 'Continental Competition',
    summary:
      'Full continental group and knockout tournament uniting Africa’s top qualifiers for continental silverware and global prestige.',
  },
] as const;

const TACTICAL_PHILOSOPHIES = [
  {
    name: 'Gegenpress',
    modifier: '+28% Goals Scored · +22% Conceded',
    note: 'Relentless high-line pressing built for high-tempo chaos and dramatic scorelines.',
  },
  {
    name: 'Possession',
    modifier: '+10% Goals Scored · -10% Conceded',
    note: 'Structured control that limits volatility and favors technically superior squads.',
  },
  {
    name: 'Direct Counter',
    modifier: '+12% Goals Scored · -15% Conceded',
    note: 'Compact low block springing vertical transitions—deadly as an underdog or away from home.',
  },
  {
    name: 'Wing Play',
    modifier: '+18% Goals Scored · +8% Conceded',
    note: 'Stretches the pitch wide with overlapping fullbacks and constant box delivery.',
  },
  {
    name: 'Catenaccio',
    modifier: '-12% Goals Scored · -28% Conceded',
    note: 'Lockdown defensive discipline designed to grind out 1-0 wins and protect leads.',
  },
] as const;

const RELEASE_ARCHIVE = [
  {
    version: 'v3.5 Archive',
    headline: 'Benelux Mod Leagues, 3D Arena Events & Matchday Realism',
    points: [
      'CR27 Community Mod added 108 Dutch and Belgian clubs across Eredivisie, Jupiler Pro League, and Tiers 2–3 with domestic cups and UEFA qualification.',
      'Host Global Stadium Concerts, NFL Showcases, or Esports Finals previewed live inside your club\'s own 3D venue.',
      'Customizable Away Section (5%–15%) and Ultras Curva allocations with permanent safe-standing away terraces and action bell tracking.',
    ],
  },
  {
    version: 'v3.4 Archive',
    headline: 'Competition Broadcast Branding, Capo-Led 3D Crowds & Dynamic AI Leagues',
    points: [
      'Bespoke broadcast scorebugs and LED ribbons across European cups, domestic cups, Supercups, and Decision Day.',
      'Capo-led ultras choreography (bounce, sway, scarf wall, drums) contrasted with realistic seated stands.',
      'Upgraded AI title-race fluctuations, small lower-tier oval venues, and 18-club desktop standings.',
    ],
  },
  {
    version: 'v3.3 Archive',
    headline: 'Club Kit Designer, Living 3D Ultras & Matchday Atmosphere',
    points: [
      'Board Club Studio for custom Home & Away kits with 8 patterns, collar cuts, sponsor modes, and clash guard.',
      'Side-aware home/away goal celebrations, tier-scaled ultra sections, custom stadium paint, and safe-standing terraces.',
    ],
  },
  {
    version: 'v3.1 Archive',
    headline: '3D World Cup Arenas, Live Campus Grounds & Dynamic Matchdays',
    points: [
      'Real-time 3D Squad Training Complex and Level 1–5 Commercial HQ campus.',
      '6-venue World Cup Host Tour with 50/50 dual-nation crowds, plus stadium roof, floodlight, and scoreboard customization.',
    ],
  },
  {
    version: 'v3.0 Archive',
    headline: '3D Broadcast Workspace, Live Stadium & Unified Standings Engine',
    points: [
      '5-tab editorial workspace (Overview, Squad, Finance, Venue, Board) with Quick-Action search.',
      'Unified 34-matchday standings engine guaranteeing 100% parity between live play, Decision Day, and Archive.',
    ],
  },
  {
    version: 'v2.6 Archive',
    headline: 'Global Champions Almanac, World Cup Lore & Era Realism',
    points: [
      'Historical champions almanac from 1950 onward, full 1930+ World Cup archive, and decade-locked coach timelines.',
      'Senior-only cup eligibility rules and Billionaire/Consortium Takeover windfalls.',
    ],
  },
  {
    version: 'v2.3 Archive',
    headline: 'Executive Poaching, Giant Offers & Save Integrity',
    points: [
      'Proactive rival headhunting after breakout promotions or titles with +15% transfer war chests or loyalty morale boosts.',
    ],
  },
  {
    version: 'v2.2 Archive',
    headline: 'Multi-Nation Expansion, Club History & Continental Cup Depth',
    points: [
      'Expanded multi-tier global pyramids, deep club history records, and balanced domestic/continental cup progression.',
    ],
  },
] as const;

/**
 * Clean editorial schematic visualizing the 2027 African expansion route
 * (Morocco -> Algeria -> South Africa -> African Champions League).
 */
const RoadmapAfricaVisual: React.FC = () => (
  <div className="bg-[#FAF9F6] border border-[#E6E3DC] rounded-2xl p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div className="text-xs font-extrabold text-[#18191F]">
        2027 Expansion Map · Africa Track
      </div>
      <div className="text-[11px] font-medium text-[#6B7280] tabular-nums">
        3 New Nations · 1 Continental Cup
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
      {/* Minimalist Editorial Vector Map of Africa with Connected Nodes */}
      <div className="md:col-span-5 flex items-center justify-center">
        <svg
          viewBox="0 0 320 270"
          role="img"
          aria-label="2027 Roadmap visual map connecting Morocco, Algeria, South Africa, and the African Champions League"
          className="w-full max-w-[280px] h-auto"
        >
          {/* Subtle latitude / longitude gridlines */}
          <g stroke="#E6E3DC" strokeWidth="0.75" strokeDasharray="3 4" opacity="0.8">
            <line x1="20" y1="68" x2="300" y2="68" />
            <line x1="20" y1="138" x2="300" y2="138" />
            <line x1="20" y1="208" x2="300" y2="208" />
            <line x1="100" y1="16" x2="100" y2="254" />
            <line x1="190" y1="16" x2="190" y2="254" />
          </g>

          {/* Stylized Africa Continent Silhouette */}
          <path
            d="M 106 34 L 138 28 L 170 34 L 204 42 L 222 58 L 238 86 L 260 100 L 252 126 L 232 146 L 222 178 L 208 206 L 184 236 L 160 242 L 146 226 L 138 194 L 132 160 L 118 134 L 84 128 L 62 112 L 58 84 L 74 56 L 94 40 Z"
            fill="#EFECE4"
            stroke="#D6D1C4"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Madagascar */}
          <path
            d="M 244 176 L 254 172 L 256 196 L 246 206 L 240 194 Z"
            fill="#EFECE4"
            stroke="#D6D1C4"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Curved Expansion Route Arcs */}
          <path
            d="M 96 48 Q 118 32 138 44"
            fill="none"
            stroke="#047857"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <path
            d="M 138 44 Q 198 118 168 228"
            fill="none"
            stroke="#047857"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <path
            d="M 96 48 Q 108 150 168 228"
            fill="none"
            stroke="#18191F"
            strokeWidth="1.25"
            opacity="0.22"
          />

          {/* Continental Cup Hub Node (Central Africa / CAF Hub) */}
          <g transform="translate(174, 134)">
            <circle r="17" fill="#18191F" />
            <circle r="21" fill="none" stroke="#18191F" strokeWidth="1" opacity="0.25" />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="9"
              fontWeight="800"
              fontFamily="system-ui, sans-serif"
            >
              AFCL
            </text>
          </g>

          {/* Morocco Node */}
          <g transform="translate(96, 48)">
            <circle r="6.5" fill="#BE123C" stroke="#FFFFFF" strokeWidth="2" />
            <text
              x="-12"
              y="-10"
              textAnchor="end"
              fill="#18191F"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="system-ui, sans-serif"
            >
              Morocco
            </text>
          </g>

          {/* Algeria Node */}
          <g transform="translate(138, 44)">
            <circle r="6.5" fill="#047857" stroke="#FFFFFF" strokeWidth="2" />
            <text
              x="12"
              y="-8"
              textAnchor="start"
              fill="#18191F"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="system-ui, sans-serif"
            >
              Algeria
            </text>
          </g>

          {/* South Africa Node */}
          <g transform="translate(168, 228)">
            <circle r="6.5" fill="#B45309" stroke="#FFFFFF" strokeWidth="2" />
            <text
              x="14"
              y="4"
              textAnchor="start"
              fill="#18191F"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="system-ui, sans-serif"
            >
              South Africa
            </text>
          </g>
        </svg>
      </div>

      {/* Horizontal / Vertical Visual Timeline Track */}
      <div className="md:col-span-7 space-y-3">
        <div className="relative pl-5 border-l border-[#D6D1C4] space-y-3.5">
          {/* Live Anchor */}
          <div className="relative">
            <span
              className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-[#18191F] ring-4 ring-[#FAF9F6]"
              aria-hidden="true"
            />
            <div className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
              Live Now · v3.7
            </div>
            <div className="text-xs font-extrabold text-[#18191F]">
              21 Nations · 1,206 Clubs (1,782 w/ Mod) · 325 3D Stadiums
            </div>
            <p className="text-[11px] text-[#4B5563] mt-0.5">
              67 base / 99 mod divisions across Europe, Americas &amp; Asia, 3D matchdays &amp; World Cup.
            </p>
          </div>

          {/* 2027 Milestones */}
          {ROADMAP_2027_MILESTONES.map((step) => (
            <div key={step.id} className="relative">
              <span
                className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-emerald-700 ring-4 ring-[#FAF9F6]"
                aria-hidden="true"
              />
              <div className="flex flex-wrap items-baseline gap-x-2 text-[11px] text-[#6B7280]">
                <span className="font-semibold text-emerald-800 tabular-nums">{step.quarter}</span>
                <span aria-hidden="true">·</span>
                <span>{step.scope}</span>
              </div>
              <div className="text-xs font-extrabold text-[#18191F] mt-0.5">{step.title}</div>
              <p className="text-[11px] text-[#4B5563] mt-0.5 leading-relaxed">{step.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

export const AboutPage: React.FC<AboutPageProps> = ({
  lang,
  hasActiveGame = false,
  onStartCareer,
  clubsDb = [],
  onUpdateClubsDb,
}) => {
  const [showDbModal, setShowDbModal] = useState(false);
  const [activeTab, setActiveTab] = useState<AboutTab>('overview');

  const tabs: { id: AboutTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'roadmap', label: '2027 Roadmap' },
    { id: 'guide', label: 'Game Guide' },
    { id: 'updates', label: 'Patch Notes' },
  ];

  const renderRoadmapSection = () => (
    <section
      aria-label="2027 Roadmap"
      className="bg-white border border-[#E6E3DC] rounded-[24px] p-5 sm:p-7"
      data-testid="about-roadmap-2027"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
        <div>
          <div className="text-xs font-semibold text-emerald-800">
            Roadmap 2027 · Planned Expansion
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#18191F] tracking-tight mt-0.5">
            African Leagues &amp; Continental Glory
          </h2>
        </div>
        <div className="text-xs text-[#6B7280]">
          Morocco · Algeria · South Africa · African Champions League
        </div>
      </div>

      <RoadmapAfricaVisual />

      {/* Community Involvement Footer */}
      <div className="mt-5 pt-4 border-t border-[#EAE7E0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-[#18191F]">
            Want to get involved?
          </div>
          <p className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
            Leave comments, club requests, and feedback on Reddit to help shape the 2027 Roadmap.
          </p>
        </div>
        <a
          href="https://www.reddit.com/r/FootballManagerSim/"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18191F] hover:bg-[#2A2C35] text-white text-xs font-bold transition active:scale-95 whitespace-nowrap"
        >
          <i className="fa-brands fa-reddit text-[#FF6B35] text-sm" aria-hidden="true"></i>
          <span>Comment on Reddit</span>
          <i className="fa-solid fa-arrow-up-right-from-square text-[10px] opacity-75" aria-hidden="true"></i>
        </a>
      </div>
    </section>
  );

  const renderFaqSection = () => (
    <section
      aria-label="Frequently Asked Questions"
      className="bg-white border border-[#E6E3DC] rounded-[24px] p-5 sm:p-7"
      data-testid="about-faq-section"
    >
      <div className="mb-4">
        <div className="text-xs font-semibold text-[#6B7280]">Quick Answers</div>
        <h2 className="text-lg sm:text-xl font-extrabold text-[#18191F] tracking-tight mt-0.5">
          Frequently Asked Questions
        </h2>
      </div>
      <div className="divide-y divide-[#EAE7E0]">
        {SEO_FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group py-3 first:pt-0 last:pb-0">
            <summary className="list-none flex items-center justify-between gap-3 cursor-pointer text-xs sm:text-sm font-bold text-[#18191F] select-none">
              <span>{item.question}</span>
              <i
                className="fa-solid fa-chevron-down text-[11px] text-[#6B6A64] transition-transform duration-150 group-open:rotate-180 shrink-0"
                aria-hidden="true"
              />
            </summary>
            <p className="mt-2 text-xs sm:text-[13px] text-[#4B5563] leading-relaxed pr-4">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );

  return (
    <div className="w-full max-w-4xl px-4 sm:px-6 mt-6 sm:mt-10 mx-auto pb-20 text-[#18191F]">
      {/* Clean Editorial Header */}
      <header className="text-center mb-8 sm:mb-10">
        <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#5E5D57] mb-3">
          <span>About &amp; Rulebook</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#6B7280] tabular-nums">v3.7</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{ALL_CLUBS.length.toLocaleString()} Clubs</span>
        </div>

        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#18191F] tracking-tight leading-[1.12] text-balance mb-3.5">
          35 Seasons. Full Game Mechanics.
        </h1>

        <p className="text-sm sm:text-base text-[#4B5563] max-w-2xl mx-auto leading-relaxed mb-6">
          Step into the shoes of a Sporting Director. Build squads, set tactics, expand 3D stadiums, and guide any club from lower-tier roots to global glory.
        </p>

        {clubsDb && clubsDb.length > 0 && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setShowDbModal(true)}
              className="bg-white hover:bg-[#EFECE4] text-[#18191F] border border-[#E6E3DC] px-4 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-2 cursor-pointer"
            >
              <i className="fa-solid fa-database text-sky-700" aria-hidden="true"></i>
              <span>Browse Global Database</span>
              <span className="text-[#6B7280] font-semibold tabular-nums">
                ({ALL_CLUBS.length.toLocaleString()})
              </span>
            </button>
          </div>
        )}
      </header>

      {/* Clean 4-Tab Segmented Control (2x2 on narrow mobile so all 4 tabs stay visible without clipping) */}
      <div className="flex justify-center mb-7 sm:mb-8">
        <div
          role="tablist"
          aria-label="About sections"
          className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[#EAE7E0]/80 rounded-2xl w-full sm:w-auto max-w-full"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer text-center ${
                activeTab === tab.id
                  ? 'bg-white text-[#18191F] shadow-2xs'
                  : 'text-[#52525B] hover:text-[#18191F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Tab Content — Focused, Calm, Zero Clutter */}
      <div className="space-y-6">
        {activeTab === 'overview' && (
          <>
            {/* Overview Section (Integrated from Homepage) */}
            <section
              aria-label="About Football Manager Sim"
              className="bg-white border border-[#E6E3DC] rounded-[24px] p-5 sm:p-7"
              data-testid="about-overview-section"
            >
              <div className="mb-5">
                <div className="text-xs font-semibold text-[#6B7280]">Overview</div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#18191F] tracking-tight mt-0.5">
                  A Complete Free Browser Football Manager
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5563] mt-1.5 max-w-2xl leading-relaxed">
                  Built for fast sessions and multi-decade Road to Glory saves on desktop, Chromebook, and mobile—no installs, paywalls, or logins.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 pt-4 border-t border-[#EAE7E0]">
                {OVERVIEW_PILLARS.map((pillar) => (
                  <article key={pillar.title}>
                    <h3 className="text-sm font-extrabold text-[#18191F] mb-1">
                      {pillar.title}
                    </h3>
                    <p className="text-xs text-[#4B5563] leading-relaxed">{pillar.body}</p>
                  </article>
                ))}
              </div>
            </section>

            {/* Visualized 2027 Roadmap */}
            {renderRoadmapSection()}

            {/* FAQ */}
            {renderFaqSection()}
          </>
        )}

        {activeTab === 'roadmap' && (
          <>
            {renderRoadmapSection()}
            {renderFaqSection()}
          </>
        )}

        {activeTab === 'guide' && (
          <section
            aria-label="Game Guide & Rules"
            className="bg-white border border-[#E6E3DC] rounded-[24px] p-5 sm:p-7"
            data-testid="about-guide-section"
          >
            <div className="mb-5">
              <div className="text-xs font-semibold text-[#6B7280]">Core Systems</div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#18191F] tracking-tight mt-0.5">
                Sporting Director Rulebook
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563] mt-1 leading-relaxed">
                Expand any chapter below for exact modifiers, financial rules, and competition regulations.
              </p>
            </div>

            <div className="divide-y divide-[#EAE7E0]">
              {/* 01. Career Loop */}
              <details open className="group py-4 first:pt-0">
                <summary className="list-none flex items-center justify-between gap-3 cursor-pointer text-sm font-extrabold text-[#18191F] select-none">
                  <span>01. 35-Season Career Loop &amp; Endless Mode</span>
                  <i
                    className="fa-solid fa-chevron-down text-xs text-[#6B6A64] transition-transform duration-150 group-open:rotate-180 shrink-0"
                    aria-hidden="true"
                  />
                </summary>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#4B5563] leading-relaxed">
                  <div>
                    <div className="font-bold text-[#18191F] mb-1">Off-Season Strategy</div>
                    Plan squad wages, negotiate transfers, pitch sponsors, upgrade facilities, and scale your 3D stadium before kickoff.
                  </div>
                  <div>
                    <div className="font-bold text-[#18191F] mb-1">Matchday &amp; Decision Day</div>
                    Follow live 3D fixtures, make halftime tactical calls, navigate board dilemmas, and fight for titles or survival on Decision Day.
                  </div>
                  <div>
                    <div className="font-bold text-[#18191F] mb-1">Hall of Fame &amp; Endless Mode</div>
                    After 35 seasons, your career score (up to ~584,500 pts) enters the Global Leaderboard, and you can keep playing indefinitely in Endless Mode.
                  </div>
                </div>
              </details>

              {/* 02. Tactics & Match Engine */}
              <details open className="group py-4">
                <summary className="list-none flex items-center justify-between gap-3 cursor-pointer text-sm font-extrabold text-[#18191F] select-none">
                  <span>02. Tactics, Philosophies &amp; Head Coaches</span>
                  <i
                    className="fa-solid fa-chevron-down text-xs text-[#6B6A64] transition-transform duration-150 group-open:rotate-180 shrink-0"
                    aria-hidden="true"
                  />
                </summary>
                <div className="mt-3 space-y-3">
                  <div className="divide-y divide-[#F0EDE6] border border-[#EAE7E0] rounded-2xl px-4">
                    {TACTICAL_PHILOSOPHIES.map((t) => (
                      <div
                        key={t.name}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#18191F]">{t.name}</span>
                          <span className="text-[#4B5563] ml-2">{t.note}</span>
                        </div>
                        <span className="font-semibold text-[#18191F] tabular-nums whitespace-nowrap shrink-0">
                          {t.modifier}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-[#4B5563] leading-relaxed">
                    Align your Head Coach with your tactical philosophy and Club DNA for Synergy bonuses. Mismatched dogmatic coaches risk dressing-room friction, while Talent Magnets boost marquee transfers and Youth Developers accelerate academy graduates.
                  </p>
                </div>
              </details>

              {/* 03. Facilities & Academy */}
              <details className="group py-4">
                <summary className="list-none flex items-center justify-between gap-3 cursor-pointer text-sm font-extrabold text-[#18191F] select-none">
                  <span>03. Youth Academy, Medical Center &amp; Squad Morale</span>
                  <i
                    className="fa-solid fa-chevron-down text-xs text-[#6B6A64] transition-transform duration-150 group-open:rotate-180 shrink-0"
                    aria-hidden="true"
                  />
                </summary>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#4B5563] leading-relaxed">
                  <div>
                    <div className="font-bold text-[#18191F] mb-1">Youth Academy (Lvl 1–5)</div>
                    Graduates Local, Top, and Generational prospects. Level 3 unlocks +1 OVR graduation boosts, Level 4 adds Golden Boy rolls, and Level 5 grants a 25% sell-on dividend.
                  </div>
                  <div>
                    <div className="font-bold text-[#18191F] mb-1">Medical Center (Lvl 1–5)</div>
                    Protects your squad from off-season wear-and-tear decay—80% protection at Level 4 and 100% decay immunity at Level 5.
                  </div>
                  <div>
                    <div className="font-bold text-[#18191F] mb-1">Squad Morale</div>
                    Superstars (&gt;85 OVR) demand balance and ambition. If morale drops below 40%, top transfer targets will decline negotiations.
                  </div>
                </div>
              </details>

              {/* 04. Economy, Debt & Regulations */}
              <details className="group py-4 last:pb-0">
                <summary className="list-none flex items-center justify-between gap-3 cursor-pointer text-sm font-extrabold text-[#18191F] select-none">
                  <span>04. Finances, 3-Year Insolvency, Stadiums &amp; Reserve Sides</span>
                  <i
                    className="fa-solid fa-chevron-down text-xs text-[#6B6A64] transition-transform duration-150 group-open:rotate-180 shrink-0"
                    aria-hidden="true"
                  />
                </summary>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#4B5563] leading-relaxed">
                  <div>
                    <div className="font-bold text-[#18191F] mb-1">Debt &amp; 3-Year Insolvency</div>
                    Finishing in the red triggers 5% interest and league point deductions (-3 pts Year 1, -6 pts Year 2, -9 pts Year 3). Three consecutive debt years trigger an Insolvency Crisis.
                  </div>
                  <div>
                    <div className="font-bold text-[#18191F] mb-1">Stadium Standards (Tier 1–3)</div>
                    League 3 requires 10,000 seats, League 2 requires 15,000, and League 1 requires 25,000. Undersized venues pay lease fees and lose home-crowd edge.
                  </div>
                  <div className="sm:col-span-2">
                    <div className="font-bold text-[#18191F] mb-1">Reserve Sides (&apos;II&apos; Teams)</div>
                    Reserve clubs receive parent-club grants but cannot promote into Tier 1, cannot enter senior domestic/continental cups, and have capped attendance.
                  </div>
                </div>
              </details>
            </div>
          </section>
        )}

        {activeTab === 'updates' && (
          <div className="space-y-6">
            {/* Latest Release Spotlight */}
            <section
              className="bg-white border border-[#E6E3DC] rounded-[24px] p-5 sm:p-7"
              data-testid="about-v37-spotlight"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <div>
                  <div className="text-xs font-semibold text-emerald-800">
                    v3.7 Spotlight · Latest Release
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#18191F] tracking-tight mt-0.5">
                    Instant Modals, Wage &amp; Campus Realism &amp; Global AI Balance
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 pt-4 border-t border-[#EAE7E0] text-xs text-[#4B5563] leading-relaxed">
                <div>
                  <h3 className="text-sm font-bold text-[#18191F] mb-1">
                    Instant Zero-Latency Modals
                  </h3>
                  <p>
                    Transfer Market, Stadium Expansion, Financial Ledger, Coach Market, OVR Breakdown, and all core gameplay modals now open instantaneously with no loading spinner delays, backed by hardened timeout safeguards on secondary views.
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#18191F] mb-1">
                    Realistic Rookie Youth Wages
                  </h3>
                  <p>
                    Academy call-ups promoted above a 24-man squad now earn rookie wages (~25% of a senior slot) instead of multiplying the full superstar payroll, while intentional 95+ OVR FFP gravity keeps elite Champions League stakes sharp.
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#18191F] mb-1">
                    Campus Upgrades &amp; Ledger Reliability
                  </h3>
                  <p>
                    Direct campus upgrade access inside Expand &amp; Campus alongside resilient Financial Ledger rendering that cleanly guards legacy IPO and invalid pipeline entries against NaN or crash errors.
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#18191F] mb-1">
                    AI Parity, Tier Realism &amp; Accessibility
                  </h3>
                  <p>
                    Dynamic runaway-leader fatigue and chasing-pack parity break long-term single-club monopolies, Wales Tier 1 economics align with peer European leagues, Base Mode aliases stay clean, and every modal meets dialog/Escape and compact viewport standards.
                  </p>
                </div>
              </div>
            </section>

            {/* Compact Collapsible Release Archive */}
            <section
              className="bg-white border border-[#E6E3DC] rounded-[24px] p-5 sm:p-7"
              data-testid="about-release-archive"
            >
              <div className="mb-4">
                <div className="text-xs font-semibold text-[#6B7280]">History</div>
                <h2 className="text-lg font-extrabold text-[#18191F] tracking-tight mt-0.5">
                  Previous Releases
                </h2>
              </div>

              <div className="divide-y divide-[#EAE7E0]">
                {RELEASE_ARCHIVE.map((rel) => (
                  <details key={rel.version} className="group py-3 first:pt-0 last:pb-0">
                    <summary className="list-none flex items-center justify-between gap-3 cursor-pointer select-none">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
                        <span className="text-xs font-extrabold text-[#18191F] tabular-nums whitespace-nowrap">
                          {rel.version}
                        </span>
                        <span className="text-xs text-[#4B5563]">{rel.headline}</span>
                      </div>
                      <i
                        className="fa-solid fa-chevron-down text-[11px] text-[#6B6A64] transition-transform duration-150 group-open:rotate-180 shrink-0"
                        aria-hidden="true"
                      />
                    </summary>
                    <ul className="mt-2 space-y-1 text-xs text-[#4B5563] leading-relaxed pl-3 list-disc">
                      {rel.points.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Career Launch Action */}
      {onStartCareer && (
        <div className="text-center mt-10">
          <button
            type="button"
            onClick={onStartCareer}
            className="inline-flex items-center gap-2.5 bg-[#18191F] hover:bg-[#2A2C35] text-white font-bold text-sm py-3 px-7 rounded-2xl transition active:scale-95 shadow-xs cursor-pointer group"
          >
            <span>
              {hasActiveGame ? 'Return to Club Workspace' : 'Start Your Career'}
            </span>
            <i
              className="fa-solid fa-arrow-right text-xs group-hover:translate-x-0.5 transition-transform"
              aria-hidden="true"
            ></i>
          </button>
        </div>
      )}

      {showDbModal && clubsDb && clubsDb.length > 0 && (
        <DatabaseModal
          clubs={clubsDb}
          lang={lang}
          onClose={() => setShowDbModal(false)}
          onUpdateClubsDb={onUpdateClubsDb}
        />
      )}
    </div>
  );
};
