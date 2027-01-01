import * as THREE from 'three';
import type { ArenaNonMatchdayEventOffer } from './macroRealismEngine';
import type { StadiumWebGLSceneRig } from './stadiumWebGLBuilder';
import { releaseCanvasTextureMemory } from '../utils/webglSafety';

export type ArenaEvent3DId = ArenaNonMatchdayEventOffer['id'];

export type ShowcaseMatchupId =
  | 'dallas_houston'
  | 'new_england_denver'
  | 'ireland_new_zealand';

export interface ShowcaseTeamBranding {
  name: string;
  short: string;
  endZoneText: string;
  primaryHex: string;
  secondaryHex: string;
  pantsHex: string;
  helmetHex: string;
}

export interface ShowcaseMatchupSpec {
  id: ShowcaseMatchupId;
  sport: 'nfl' | 'rugby';
  label: string;
  headline: string;
  subtitle: string;
  badgeLabel: string;
  accentHex: string;
  secondaryAccentHex: string;
  featureTags: string[];
  home: ShowcaseTeamBranding;
  away: ShowcaseTeamBranding;
  score: [number, number];
}

export const SHOWCASE_MATCHUPS: readonly ShowcaseMatchupSpec[] = [
  {
    id: 'dallas_houston',
    sport: 'nfl',
    label: 'Dallas vs. Houston',
    headline: 'NFL Showcase: Dallas vs. Houston',
    subtitle: 'Texas Derby 100-yard NFL gridiron, yellow slingshot uprights, painted end zones & live 11v11 scrimmage',
    badgeLabel: 'NFL SHOWCASE',
    accentHex: '#38BDF8',
    secondaryAccentHex: '#EF4444',
    featureTags: ['Dallas vs. Houston (NFL)', '100-Yard Gridiron Turf', 'Slingshot Uprights'],
    home: {
      name: 'Dallas',
      short: 'DAL',
      endZoneText: 'DALLAS',
      primaryHex: '#041E42',
      secondaryHex: '#A5ACAF',
      pantsHex: '#CBD5E1',
      helmetHex: '#D8DEE6',
    },
    away: {
      name: 'Houston',
      short: 'HOU',
      endZoneText: 'HOUSTON',
      primaryHex: '#A71930',
      secondaryHex: '#03202F',
      pantsHex: '#F8FAFC',
      helmetHex: '#03202F',
    },
    score: [21, 17],
  },
  {
    id: 'new_england_denver',
    sport: 'nfl',
    label: 'New England vs. Denver',
    headline: 'NFL Showcase: New England vs. Denver',
    subtitle: 'AFC Clash 100-yard NFL gridiron, yellow slingshot uprights, painted end zones & live 11v11 scrimmage',
    badgeLabel: 'NFL SHOWCASE',
    accentHex: '#FB4F14',
    secondaryAccentHex: '#1D4ED8',
    featureTags: ['New England vs. Denver (NFL)', '100-Yard Gridiron Turf', 'Slingshot Uprights'],
    home: {
      name: 'New England',
      short: 'NE',
      endZoneText: 'NEW ENGLAND',
      primaryHex: '#002244',
      secondaryHex: '#C60C30',
      pantsHex: '#CBD5E1',
      helmetHex: '#D6DCE5',
    },
    away: {
      name: 'Denver',
      short: 'DEN',
      endZoneText: 'DENVER',
      primaryHex: '#FB4F14',
      secondaryHex: '#002244',
      pantsHex: '#F8FAFC',
      helmetHex: '#002244',
    },
    score: [24, 20],
  },
  {
    id: 'ireland_new_zealand',
    sport: 'rugby',
    label: 'Ireland vs. New Zealand',
    headline: 'Rugby Test Showcase: Ireland vs. New Zealand',
    subtitle: 'International Rugby Union test turf, white H-shaped goalposts, 22m lines & live 15v15 backline action',
    badgeLabel: 'RUGBY SHOWCASE',
    accentHex: '#16A34A',
    secondaryAccentHex: '#E2E8F0',
    featureTags: ['Ireland vs. New Zealand (Rugby)', 'White H-Posts & 22m Turf', 'Live 15v15 Test Match'],
    home: {
      name: 'Ireland',
      short: 'IRE',
      endZoneText: 'IRELAND',
      primaryHex: '#169B62',
      secondaryHex: '#FFFFFF',
      pantsHex: '#F8FAFC',
      helmetHex: '#169B62',
    },
    away: {
      name: 'New Zealand',
      short: 'NZL',
      endZoneText: 'NEW ZEALAND',
      primaryHex: '#111827',
      secondaryHex: '#E2E8F0',
      pantsHex: '#111827',
      helmetHex: '#111827',
    },
    score: [22, 19],
  },
] as const;

export function getShowcaseMatchupSpec(id?: ShowcaseMatchupId | null): ShowcaseMatchupSpec {
  if (id) {
    const found = SHOWCASE_MATCHUPS.find((m) => m.id === id);
    if (found) return found;
  }
  return SHOWCASE_MATCHUPS[0];
}

/**
 * Pure lucky-draw selector for the International NFL / Rugby Showcase.
 * Draws uniformly among Dallas vs. Houston (NFL), New England vs. Denver (NFL),
 * and Ireland vs. New Zealand (Rugby).
 */
export function drawShowcaseMatchup(rng: () => number = Math.random): ShowcaseMatchupSpec {
  const raw = Number(rng());
  const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999, raw)) : 0;
  const idx = Math.floor(clamped * SHOWCASE_MATCHUPS.length);
  return SHOWCASE_MATCHUPS[idx] || SHOWCASE_MATCHUPS[0];
}

export interface ArenaEventCameraPreset {
  id: 'broadcast' | 'focal' | 'pitch_side' | 'aerial';
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface ArenaEvent3DConfig {
  eventId: ArenaEvent3DId;
  headline: string;
  subtitle: string;
  badgeLabel: string;
  isDaytime: boolean;
  accentHex: string;
  secondaryAccentHex: string;
  cameraPresets: ArenaEventCameraPreset[];
  featureTags: string[];
  showcaseMatchup?: ShowcaseMatchupSpec;
}

export interface ArenaEvent3DOverlayHandle {
  group: THREE.Group;
  update: (tSec: number, dt: number) => void;
  dispose: () => void;
}

export interface ArenaEvent3DBuildOptions {
  clubName: string;
  stadiumName: string;
  primaryHex: string;
  secondaryHex: string;
  maxAnisotropy?: number;
  showcaseMatchupId?: ShowcaseMatchupId | null;
}

export const CONCERT_STAGE_OFFSET_FROM_WEST_EDGE = 4.8;

/**
 * World-space X threshold behind which bowl spectators have an obstructed view
 * behind the West-end concert mega-stage backdrop and angled IMAG wing screens.
 * Any seat or standing terrace spot with x < cutoff MUST remain unoccupied.
 */
export function computeConcertBehindStageCutoffX(pitchHalfX: number): number {
  const stageX = -pitchHalfX + CONCERT_STAGE_OFFSET_FROM_WEST_EDGE;
  return stageX + 3.4;
}

export function getArenaEvent3DConfig(
  eventId: ArenaEvent3DId,
  showcaseMatchupId?: ShowcaseMatchupId | null
): ArenaEvent3DConfig {
  if (eventId === 'concert_tour') {
    return {
      eventId,
      headline: 'Global Stadium Concert Tour',
      subtitle: 'Sold-out mega-stage, sweeping light rigs, pyro jets, catwalk B-stage, and packed pitch-floor fans',
      badgeLabel: 'LIVE CONCERT',
      isDaytime: false,
      accentHex: '#EC4899',
      secondaryAccentHex: '#38BDF8',
      featureTags: ['Mega-Stage & IMAG Wings', 'Pitch Floor Standing Crowd', 'Pyro & Lightshow Catwalk'],
      cameraPresets: [
        { id: 'broadcast', label: 'Bowl View', position: [34, 21, 29], target: [-6, 2.8, 0] },
        { id: 'focal', label: 'Main Stage', position: [10, 8.5, 16], target: [-15, 4.2, 0] },
        { id: 'pitch_side', label: 'Floor Crowd', position: [21, 5.2, -13], target: [-11, 3.6, 0] },
        { id: 'aerial', label: 'Aerial', position: [8, 42, 32], target: [-2, 1, 0] },
      ],
    };
  }
  if (eventId === 'international_showcase') {
    const matchup = getShowcaseMatchupSpec(showcaseMatchupId);
    const isRugby = matchup.sport === 'rugby';
    return {
      eventId,
      headline: matchup.headline,
      subtitle: matchup.subtitle,
      badgeLabel: matchup.badgeLabel,
      isDaytime: true,
      accentHex: matchup.accentHex,
      secondaryAccentHex: matchup.secondaryAccentHex,
      featureTags: matchup.featureTags,
      showcaseMatchup: matchup,
      cameraPresets: [
        { id: 'broadcast', label: 'Broadcast', position: [4, 22, 36], target: [0, 1.2, 0] },
        {
          id: 'focal',
          label: isRugby ? 'Scrum & Backs' : 'Scrimmage',
          position: [14, 9.5, 16],
          target: [-2, 1.4, 0],
        },
        {
          id: 'pitch_side',
          label: isRugby ? 'Try Zone' : 'End Zone',
          position: [-32, 9.0, 12],
          target: [8, 2.2, 0],
        },
        {
          id: 'aerial',
          label: isRugby ? 'Tactical Aerial' : 'All-22 Aerial',
          position: [0, 44, 26],
          target: [0, 0, 0],
        },
      ],
    };
  }
  return {
    eventId: 'esports_festival',
    headline: 'Esports & Music World Finals',
    subtitle: 'Center-pitch championship stage, glass pro booths, suspended 4-sided Jumbotron & flanking pitch LED walls',
    badgeLabel: 'ESPORTS FINALS',
    isDaytime: false,
    accentHex: '#06B6D4',
    secondaryAccentHex: '#A855F7',
    featureTags: ['Pitch Big Screens & Gantry', 'Pro Soundproof Booths', 'Floor Arena Seating'],
    cameraPresets: [
      { id: 'broadcast', label: 'Arena View', position: [27, 19, 30], target: [0, 3.8, 0] },
      { id: 'focal', label: 'Center Stage', position: [12, 8.8, 17], target: [0, 3.4, 0] },
      { id: 'pitch_side', label: 'Big Screens', position: [-20, 9.5, 22], target: [2, 4.6, -2] },
      { id: 'aerial', label: 'Aerial', position: [0, 42, 30], target: [0, 2, 0] },
    ],
  };
}

function safeHex(hex: string | undefined, fallback: string): string {
  if (!hex) return fallback;
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }
  return fallback;
}

function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createConcertLedTexture(stadiumName: string, primaryHex: string): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  redraw: (tSec: number) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const cleanVenue = (stadiumName || 'ARENA LIVE').toUpperCase().slice(0, 28);

  const redraw = (tSec: number) => {
    const grad = ctx.createLinearGradient(0, 0, 768, 384);
    grad.addColorStop(0, '#140529');
    grad.addColorStop(0.45, '#591255');
    grad.addColorStop(0.75, '#1d1649');
    grad.addColorStop(1, '#08263d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 384);

    // Warm sunset / stage spotlight halo radial bloom behind centerpiece
    const pulse = 0.85 + 0.15 * Math.sin(tSec * 3.1);
    const rad = ctx.createRadialGradient(384, 152, 16, 384, 152, 230 * pulse);
    rad.addColorStop(0, 'rgba(244, 114, 182, 0.42)');
    rad.addColorStop(0.5, 'rgba(56, 189, 248, 0.18)');
    rad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 768, 384);

    // Subtle geometric concert stage LED mesh lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 768; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 384);
      ctx.stroke();
    }

    // Sweeping aurora ribbons
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.strokeStyle =
        i % 3 === 0
          ? 'rgba(244,114,182,0.52)'
          : i % 3 === 1
          ? 'rgba(56,189,248,0.48)'
          : 'rgba(250,204,21,0.34)';
      ctx.lineWidth = 7;
      for (let x = 0; x <= 768; x += 24) {
        const y = 76 + i * 32 + Math.sin(x * 0.014 + tSec * 2.4 + i * 1.2) * 20;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Mirrored spectrum equalizer bars across lower band
    const bars = 36;
    const barW = 768 / bars;
    for (let b = 0; b < bars; b++) {
      const distCenter = Math.abs(b - bars * 0.5) / (bars * 0.5);
      const wave = 0.22 + 0.78 * Math.abs(Math.sin(tSec * 4.2 + b * 0.45)) * (1.1 - distCenter * 0.45);
      const h = 20 + wave * 96;
      const barGrad = ctx.createLinearGradient(0, 378 - h, 0, 378);
      barGrad.addColorStop(0, b % 3 === 0 ? '#fde047' : '#f472b6');
      barGrad.addColorStop(1, b % 2 === 0 ? '#ec4899' : '#38bdf8');
      ctx.fillStyle = barGrad;
      ctx.fillRect(b * barW + 3, 378 - h, barW - 6, h);
    }

    // Crisp editorial concert tour marquee
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(148, 86, 472, 132);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(148, 86, 472, 132);

    ctx.fillStyle = '#fde047';
    ctx.font = '800 18px Inter, system-ui, sans-serif';
    ctx.fillText('● SOLD OUT STADIUM SHOW', 384, 114);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 50px Inter, system-ui, sans-serif';
    ctx.fillText('WORLD TOUR LIVE', 384, 166);

    ctx.fillStyle = '#bae6fd';
    ctx.font = '800 21px Inter, system-ui, sans-serif';
    ctx.fillText(cleanVenue, 384, 200);

    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 748, 364);

    texture.needsUpdate = true;
  };

  redraw(0);
  return { canvas, ctx, texture, redraw };
}

function createProtectiveFloorTexture(darkMode: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = darkMode ? '#0f1625' : '#1d2431';
  ctx.fillRect(0, 0, 512, 512);

  // Interlocking stadium turf-protection tiles
  const step = 32;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = darkMode
        ? alt ? '#151f32' : '#0f1726'
        : alt ? '#242d3e' : '#1c2432';
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  if (darkMode) {
    // Subtle neon cyan/violet circuit lanes
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.36)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 476, 476);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.beginPath();
    ctx.arc(256, 256, 128, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.needsUpdate = true;
  return tex;
}

function createNflPitchTexture(
  matchup: ShowcaseMatchupSpec,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base perimeter apron
  ctx.fillStyle = '#1e542a';
  ctx.fillRect(0, 0, 2048, 1024);

  const padX = 76;
  const padY = 64;
  const fieldW = 2048 - padX * 2; // 120 yards total (10 + 100 + 10)
  const fieldH = 1024 - padY * 2;
  const ydPx = fieldW / 120;

  // Alternating 5-yard lush emerald grass stripes across the 100-yard playing field
  for (let i = 0; i < 20; i++) {
    const x = padX + (10 + i * 5) * ydPx;
    ctx.fillStyle = i % 2 === 0 ? '#2f823f' : '#287437';
    ctx.fillRect(x, padY, 5 * ydPx + 1, fieldH);
  }

  // Subtle turf grain depth across field
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let row = 0; row < 12; row++) {
    if (row % 2 === 0) {
      ctx.fillRect(padX + 10 * ydPx, padY + row * (fieldH / 12), 100 * ydPx, fieldH / 12);
    }
  }

  // Painted West End Zone (Home Team)
  ctx.fillStyle = matchup.home.primaryHex;
  ctx.fillRect(padX, padY, 10 * ydPx, fieldH);
  ctx.fillStyle = 'rgba(255,255,255,0.11)';
  for (let s = -4; s < 14; s++) {
    ctx.beginPath();
    ctx.moveTo(padX, padY + s * 76);
    ctx.lineTo(padX + 10 * ydPx, padY + s * 76 + 44);
    ctx.lineTo(padX + 10 * ydPx, padY + s * 76 + 62);
    ctx.lineTo(padX, padY + s * 76 + 18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = matchup.home.secondaryHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(padX + 8, padY + 8, 10 * ydPx - 16, fieldH - 16);

  // Painted East End Zone (Away Team)
  ctx.fillStyle = matchup.away.primaryHex;
  ctx.fillRect(padX + 110 * ydPx, padY, 10 * ydPx, fieldH);
  ctx.fillStyle = 'rgba(255,255,255,0.11)';
  for (let s = -4; s < 14; s++) {
    ctx.beginPath();
    ctx.moveTo(padX + 110 * ydPx, padY + s * 76 + 44);
    ctx.lineTo(padX + 120 * ydPx, padY + s * 76);
    ctx.lineTo(padX + 120 * ydPx, padY + s * 76 + 18);
    ctx.lineTo(padX + 110 * ydPx, padY + s * 76 + 62);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = matchup.away.secondaryHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(padX + 110 * ydPx + 8, padY + 8, 10 * ydPx - 16, fieldH - 16);

  // Vertical End Zone Text (Home & Away Teams)
  ctx.save();
  ctx.translate(padX + 5 * ydPx, 512);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = matchup.home.secondaryHex;
  ctx.lineWidth = 5;
  ctx.font = matchup.home.endZoneText.length > 9 ? '900 66px Inter, system-ui, sans-serif' : '900 80px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(matchup.home.endZoneText, 0, 0);
  ctx.fillText(matchup.home.endZoneText, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(padX + 115 * ydPx, 512);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = matchup.away.secondaryHex;
  ctx.lineWidth = 5;
  ctx.font = matchup.away.endZoneText.length > 9 ? '900 66px Inter, system-ui, sans-serif' : '900 80px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(matchup.away.endZoneText, 0, 0);
  ctx.fillText(matchup.away.endZoneText, 0, 0);
  ctx.restore();

  // Outer thick white sideline & end-line border
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(padX, padY, fieldW, fieldH);

  // Solid white 5-yard & 10-yard lines
  for (let yd = 0; yd <= 100; yd += 5) {
    const x = padX + (10 + yd) * ydPx;
    ctx.beginPath();
    ctx.lineWidth = yd === 0 || yd === 50 || yd === 100 ? 8 : 5;
    ctx.moveTo(x, padY);
    ctx.lineTo(x, padY + fieldH);
    ctx.stroke();
  }

  // NFL Hash Marks
  ctx.fillStyle = '#ffffff';
  const hashTopInner = padY + fieldH * 0.38;
  const hashBotInner = padY + fieldH * 0.62;
  for (let yd = 1; yd < 100; yd++) {
    if (yd % 5 === 0) continue;
    const x = padX + (10 + yd) * ydPx;
    ctx.fillRect(x - 2, padY + 12, 4, 18);
    ctx.fillRect(x - 2, padY + fieldH - 30, 4, 18);
    ctx.fillRect(x - 2, hashTopInner - 10, 4, 20);
    ctx.fillRect(x - 2, hashBotInner - 10, 4, 20);
  }

  // Crisp stenciled Yard Line Numerals
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let yd = 10; yd <= 90; yd += 10) {
    const label = String(yd <= 50 ? yd : 100 - yd);
    const x = padX + (10 + yd) * ydPx;
    ctx.fillText(label, x, padY + fieldH * 0.82);
    ctx.save();
    ctx.translate(x, padY + fieldH * 0.18);
    ctx.rotate(Math.PI);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  // Midfield Shield Logo at 50-yard line
  const cx = padX + 60 * ydPx;
  const cy = padY + fieldH * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, -90);
  ctx.lineTo(76, -60);
  ctx.lineTo(66, 36);
  ctx.lineTo(0, 94);
  ctx.lineTo(-66, 36);
  ctx.lineTo(-76, -60);
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.fillStyle = matchup.away.primaryHex;
  ctx.fillRect(-52, -46, 104, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px Inter, system-ui, sans-serif';
  ctx.fillText('NFL', 0, 16);
  ctx.fillStyle = '#facc15';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(`${matchup.home.short} · ${matchup.away.short}`, 0, 52);
  ctx.restore();

  // Team sideline bench zone stripes
  ctx.fillStyle = matchup.home.primaryHex;
  ctx.fillRect(padX + 25 * ydPx, padY - 26, 70 * ydPx, 14);
  ctx.fillStyle = matchup.away.primaryHex;
  ctx.fillRect(padX + 25 * ydPx, padY + fieldH + 12, 70 * ydPx, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy || 4));
  tex.needsUpdate = true;
  return tex;
}

function createRugbyPitchTexture(
  matchup: ShowcaseMatchupSpec,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Rich rugby union outer apron
  ctx.fillStyle = '#1b532b';
  ctx.fillRect(0, 0, 2048, 1024);

  const padX = 76;
  const padY = 64;
  const fieldW = 2048 - padX * 2;
  const fieldH = 1024 - padY * 2;
  const inGoalW = fieldW * 0.105; // West & East try zones
  const playX0 = padX + inGoalW;
  const playW = fieldW - inGoalW * 2;

  // Alternating lush emerald Rugby turf mowing bands
  const stripes = 16;
  for (let i = 0; i < stripes; i++) {
    const x = padX + (i / stripes) * fieldW;
    ctx.fillStyle = i % 2 === 0 ? '#2f8541' : '#287738';
    ctx.fillRect(x, padY, fieldW / stripes + 1, fieldH);
  }

  // Painted In-Goal Try Zones (Ireland Emerald vs New Zealand All Blacks Charcoal)
  ctx.fillStyle = matchup.home.primaryHex;
  ctx.fillRect(padX, padY, inGoalW, fieldH);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(padX + 10, padY + 10, inGoalW - 20, fieldH - 20);

  ctx.fillStyle = matchup.away.primaryHex;
  ctx.fillRect(padX + fieldW - inGoalW, padY, inGoalW, fieldH);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(padX + fieldW - inGoalW + 10, padY + 10, inGoalW - 20, fieldH - 20);

  // Vertical Try Zone lettering
  ctx.save();
  ctx.translate(padX + inGoalW * 0.5, 512);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 76px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(matchup.home.endZoneText, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(padX + fieldW - inGoalW * 0.5, 512);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(matchup.away.endZoneText, 0, 0);
  ctx.restore();

  // Solid white outer touchlines & dead-ball lines
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.strokeRect(padX, padY, fieldW, fieldH);

  // Solid Try lines, 22-meter lines, and Halfway line
  const solidFracs = [0, 0.22, 0.5, 0.78, 1];
  for (const frac of solidFracs) {
    const x = playX0 + playW * frac;
    ctx.beginPath();
    ctx.lineWidth = frac === 0 || frac === 1 || frac === 0.5 ? 8 : 6;
    ctx.moveTo(x, padY);
    ctx.lineTo(x, padY + fieldH);
    ctx.stroke();
  }

  // Dashed 5m lines & 10m lines (authentic World Rugby Law 1 pitch markings)
  ctx.save();
  ctx.setLineDash([22, 22]);
  ctx.lineWidth = 5;
  for (const frac of [0.05, 0.4, 0.6, 0.95]) {
    const x = playX0 + playW * frac;
    ctx.beginPath();
    ctx.moveTo(x, padY + 24);
    ctx.lineTo(x, padY + fieldH - 24);
    ctx.stroke();
  }
  // 5m & 15m horizontal touch channels
  for (const zFrac of [0.07, 0.21, 0.79, 0.93]) {
    const y = padY + fieldH * zFrac;
    ctx.beginPath();
    ctx.moveTo(playX0 + playW * 0.05, y);
    ctx.lineTo(playX0 + playW * 0.95, y);
    ctx.stroke();
  }
  ctx.restore();

  // Stenciled "22" and "50" Rugby field numbers
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '900 54px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [frac, txt] of [
    [0.22, '22'],
    [0.5, '50'],
    [0.78, '22'],
  ] as const) {
    const x = playX0 + playW * frac;
    ctx.fillText(txt, x, padY + fieldH * 0.86);
    ctx.save();
    ctx.translate(x, padY + fieldH * 0.14);
    ctx.rotate(Math.PI);
    ctx.fillText(txt, 0, 0);
    ctx.restore();
  }

  // Center International Rugby Test Match Emblem
  const cx = playX0 + playW * 0.5;
  const cy = padY + fieldH * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(-58, -32, 58, 22);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, -32, 58, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px Inter, system-ui, sans-serif';
  ctx.fillText('TEST', 0, 14);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 17px Inter, system-ui, sans-serif';
  ctx.fillText('IRE · NZL', 0, 44);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy || 4));
  tex.needsUpdate = true;
  return tex;
}

function createEsportsScreenTexture(
  variant: 'jumbotron' | 'wing_left' | 'wing_right',
  stadiumName: string
): {
  texture: THREE.CanvasTexture;
  redraw: (tSec: number) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const venue = (stadiumName || 'ARENA').toUpperCase().slice(0, 26);

  const redraw = (tSec: number) => {
    const bg = ctx.createLinearGradient(0, 0, 768, 384);
    bg.addColorStop(0, '#04091a');
    bg.addColorStop(0.5, '#0c162b');
    bg.addColorStop(1, '#1a0a2e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 768, 384);

    // Crisp tactical HUD grid
    ctx.strokeStyle = 'rgba(6,182,212,0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 768; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 384);
      ctx.stroke();
    }
    for (let y = 64; y < 384; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(768, y);
      ctx.stroke();
    }

    // Top broadcast esports match ticker bar
    ctx.fillStyle = '#071b30';
    ctx.fillRect(0, 0, 768, 66);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(0, 62, 384, 4);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(384, 62, 384, 4);

    ctx.textAlign = 'center';
    ctx.font = '900 30px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('ALPHA   2', 160, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px Inter, system-ui, sans-serif';
    const secs = Math.floor(tSec) % 60;
    ctx.fillText(`MAP 3 · 24:${String(secs).padStart(2, '0')}`, 384, 42);
    ctx.font = '900 30px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#e879f9';
    ctx.fillText('1   OMEGA', 608, 44);

    if (variant === 'jumbotron') {
      // Live animated arena clash core + pulsing dual-ring radar
      const pulse = 54 + Math.sin(tSec * 4) * 10;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(384, 196, pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(384, 196, pulse * 0.68, tSec * 2.2, tSec * 2.2 + Math.PI * 1.45);
      ctx.stroke();

      // Team draft portrait cards flanking centerpiece
      for (let i = 0; i < 5; i++) {
        const y = 96 + i * 38;
        ctx.fillStyle = 'rgba(8, 145, 178, 0.35)';
        ctx.fillRect(28, y, 136, 28);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(28, y, 6, 28);

        ctx.fillStyle = 'rgba(192, 38, 211, 0.35)';
        ctx.fillRect(604, y, 136, 28);
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(734, y, 6, 28);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 40px Inter, system-ui, sans-serif';
      ctx.fillText('WORLD FINALS LIVE', 384, 206);

      // Dynamic gold/momentum comparison bars
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(46, 306, 290 + Math.sin(tSec * 2.2) * 20, 20);
      ctx.fillStyle = '#d946ef';
      ctx.fillRect(432, 306, 276 + Math.cos(tSec * 2.2) * 20, 20);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 18px Inter, system-ui, sans-serif';
      ctx.fillText(`${venue} · CHAMPIONSHIP STAGE`, 384, 358);
    } else {
      // Tactical minimap + player telemetry feed for flanking pitch big screens
      ctx.fillStyle = '#091226';
      ctx.fillRect(36, 92, 272, 252);
      ctx.strokeStyle = variant === 'wing_left' ? '#22d3ee' : '#e879f9';
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 92, 272, 252);

      // Diagonal lanes on tactical minimap
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(52, 326);
      ctx.lineTo(292, 108);
      ctx.stroke();

      for (let p = 0; p < 5; p++) {
        const ax = 76 + ((p * 42 + Math.sin(tSec * 1.6 + p) * 24) % 180);
        const ay = 132 + ((p * 39 + Math.cos(tSec * 1.4 + p) * 22) % 175);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(ax, ay, 7, 0, Math.PI * 2);
        ctx.fill();

        const ox = 278 - ((p * 35 + Math.cos(tSec * 1.7 + p) * 24) % 175);
        const oy = 314 - ((p * 36 + Math.sin(tSec * 1.5 + p) * 22) % 170);
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(ox, oy, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 28px Inter, system-ui, sans-serif';
      ctx.fillText(variant === 'wing_left' ? 'TEAM ALPHA · LIVE POV' : 'TEAM OMEGA · LIVE POV', 344, 130);

      for (let i = 0; i < 5; i++) {
        const y = 160 + i * 36;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(344, y, 376, 20);
        const pct = 0.44 + 0.46 * Math.abs(Math.sin(tSec * 2 + i * 0.9));
        ctx.fillStyle = variant === 'wing_left' ? '#06b6d4' : '#e879f9';
        ctx.fillRect(344, y, Math.round(376 * pct), 20);
      }
    }

    texture.needsUpdate = true;
  };

  redraw(0);
  return { texture, redraw };
}

/**
 * Creates a crisp broadcast scoreboard graphic texture for the showcase pitchside/sideline media boards.
 */
function createShowcaseBannerTexture(matchup: ShowcaseMatchupSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 768, 128);
  ctx.fillStyle = matchup.home.primaryHex;
  ctx.fillRect(0, 0, 220, 128);
  ctx.fillStyle = matchup.away.primaryHex;
  ctx.fillRect(548, 0, 220, 128);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px Inter, system-ui, sans-serif';
  ctx.fillText(matchup.home.name.toUpperCase(), 110, 64);
  ctx.fillText(matchup.away.name.toUpperCase(), 658, 64);

  ctx.fillStyle = '#facc15';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText(matchup.badgeLabel, 384, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px monospace';
  ctx.fillText(`${matchup.score[0]} - ${matchup.score[1]}`, 384, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Attaches a bespoke 3D non-matchday arena event setup (Concert, NFL/Rugby Showcase, or Esports Finals)
 * directly inside the club's real 3D stadium scene while cleanly hiding football pitch props.
 */
export function attachArenaEvent3DOverlay(
  scene: THREE.Scene,
  rig: StadiumWebGLSceneRig,
  eventId: ArenaEvent3DId,
  opts: ArenaEvent3DBuildOptions
): ArenaEvent3DOverlayHandle {
  // Hide football-specific pitch elements while preserving the club's real 3D stands, roof, floodlights, and crowd
  for (const prop of rig.footballPitchProps) {
    prop.visible = false;
  }
  rig.playersGroup.visible = false;
  rig.ballGroup.visible = false;
  rig.mowerGroup.visible = false;
  rig.shotArcLine.visible = false;

  const group = new THREE.Group();
  group.name = `arena-event-overlay-${eventId}`;
  scene.add(group);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  const { pitchHalfX, pitchHalfZ } = rig.dims;
  const primaryHex = safeHex(opts.primaryHex, '#2563EB');
  const maxAniso = opts.maxAnisotropy ?? 4;

  const updaters: Array<(tSec: number, dt: number) => void> = [];

  if (eventId === 'concert_tour') {
    // 1. Protective pitch floor tiles
    const floorTex = trackTex(createProtectiveFloorTexture(false));
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.82,
        metalness: 0.08,
      })
    );
    const floorMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(pitchHalfX * 2, pitchHalfZ * 2)),
      floorMat
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.06;
    group.add(floorMesh);

    // 2. Composite Concert Mega-Stage at West end
    const stageX = -pitchHalfX + CONCERT_STAGE_OFFSET_FROM_WEST_EDGE;
    const stageDeckWidthZ = Math.min(15.6, Math.max(11.4, pitchHalfZ * 1.44));
    const stageHalfZ = stageDeckWidthZ * 0.5;
    const wingScreenZ = Math.min(stageHalfZ + 2.35, Math.max(stageHalfZ + 1.15, pitchHalfZ - 0.85));
    const stageGroup = new THREE.Group();
    stageGroup.position.set(stageX, 0.06, 0);
    group.add(stageGroup);

    const darkSteelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.45, metalness: 0.65 })
    );
    const trussMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.35, metalness: 0.8 })
    );
    const neonPinkMat = trackMat(new THREE.MeshBasicMaterial({ color: '#EC4899' }));
    const neonCyanMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38BDF8' }));
    const warmGoldMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FDE047' }));

    // Main stage deck + illuminated floor strip
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 1.5, stageDeckWidthZ)), darkSteelMat);
    deck.position.set(0, 0.75, 0);
    stageGroup.add(deck);

    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.28, stageDeckWidthZ + 0.05)), neonPinkMat);
    fascia.position.set(3.62, 1.32, 0);
    stageGroup.add(fascia);

    // 4 Corner Truss Towers + Overhead Lighting Rig Canopy
    const towerGeo = trackGeo(new THREE.BoxGeometry(0.55, 9.8, 0.55));
    const towerZ = stageHalfZ - 0.4;
    for (const [tx, tz] of [
      [-3.1, -towerZ],
      [3.1, -towerZ],
      [-3.1, towerZ],
      [3.1, towerZ],
    ] as const) {
      const tower = new THREE.Mesh(towerGeo, trussMat);
      tower.position.set(tx, 1.5 + 4.9, tz);
      stageGroup.add(tower);
    }

    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.65, stageDeckWidthZ + 0.8)), darkSteelMat);
    canopy.position.set(0, 11.3, 0);
    stageGroup.add(canopy);
    const roofTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.24, stageDeckWidthZ + 0.85)), neonCyanMat);
    roofTrim.position.set(3.82, 11.2, 0);
    stageGroup.add(roofTrim);

    // Giant Central Animated Concert LED Backdrop Screen + Opaque Back Wall
    const ledAnim = createConcertLedTexture(opts.stadiumName, primaryHex);
    trackTex(ledAnim.texture);
    const screenMat = trackMat(new THREE.MeshBasicMaterial({ map: ledAnim.texture }));
    const mainScreenW = Math.min(13.2, stageDeckWidthZ - 2.2);
    const mainScreenBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 7.5, mainScreenW + 0.3)), darkSteelMat);
    mainScreenBack.position.set(-2.7, 5.7, 0);
    stageGroup.add(mainScreenBack);
    const mainScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mainScreenW, 7.3)), screenMat);
    mainScreen.rotation.y = Math.PI / 2;
    mainScreen.position.set(-2.5, 5.7, 0);
    stageGroup.add(mainScreen);

    // Flanking IMAG Wing Screens angled toward side stands + Line-Array PA stacks
    const wingW = Math.min(4.8, Math.max(3.4, (pitchHalfZ - stageHalfZ) * 1.45));
    const wingScreenGeo = trackGeo(new THREE.BoxGeometry(0.35, 5.2, wingW));
    for (const side of [-1, 1] as const) {
      const wingFrame = new THREE.Mesh(wingScreenGeo, darkSteelMat);
      wingFrame.position.set(1.2, 5.8, side * wingScreenZ);
      wingFrame.rotation.y = side * 0.26;
      stageGroup.add(wingFrame);

      const wingFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(wingW - 0.35, 4.7)), screenMat);
      wingFace.rotation.y = Math.PI / 2 + side * 0.26;
      wingFace.position.set(1.2 + Math.cos(side * 0.26) * 0.22, 5.8, side * wingScreenZ - Math.sin(side * 0.26) * 0.22);
      stageGroup.add(wingFace);

      const pa = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 3.2, 1.05)), darkSteelMat);
      pa.position.set(3.2, 8.2, side * (stageHalfZ + 0.25));
      stageGroup.add(pa);
    }

    // Center Runway Catwalk + Octagonal Midfield B-Stage
    const catwalkLen = Math.min(13.5, pitchHalfX * 0.62);
    const catwalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(catwalkLen, 1.05, 2.3)), darkSteelMat);
    catwalk.position.set(3.6 + catwalkLen * 0.5, 0.525, 0);
    stageGroup.add(catwalk);

    const catwalkTrimL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(catwalkLen, 0.12, 0.12)), neonCyanMat);
    catwalkTrimL.position.set(3.6 + catwalkLen * 0.5, 1.06, -1.14);
    const catwalkTrimR = catwalkTrimL.clone();
    catwalkTrimR.position.z = 1.14;
    stageGroup.add(catwalkTrimL, catwalkTrimR);

    const bStage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.25, 3.45, 1.12, 8)), darkSteelMat);
    bStage.position.set(3.6 + catwalkLen + 2.4, 0.56, 0);
    stageGroup.add(bStage);
    const bStageRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.28, 0.11, 8, 24)), neonPinkMat);
    bStageRing.rotation.x = Math.PI / 2;
    bStageRing.position.set(3.6 + catwalkLen + 2.4, 1.14, 0);
    stageGroup.add(bStageRing);

    // Stage Instruments (Drum Riser, Amps, Keyboard Rig) + Animated Pyro Flame Jets
    const drumRiser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.45, 3.2)), darkSteelMat);
    drumRiser.position.set(-0.6, 1.72, 0);
    const kickDrum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.46, 12)), warmGoldMat);
    kickDrum.rotation.z = Math.PI / 2;
    kickDrum.position.set(-0.1, 2.32, 0);
    stageGroup.add(drumRiser, kickDrum);

    const pyroJets: THREE.Mesh[] = [];
    const pyroGeo = trackGeo(new THREE.ConeGeometry(0.32, 1.6, 8));
    pyroGeo.translate(0, 0.8, 0);
    const pyroMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#FB923C',
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    for (const pz of [-stageHalfZ + 1.4, -2.6, 2.6, stageHalfZ - 1.4]) {
      const jet = new THREE.Mesh(pyroGeo, pyroMat);
      jet.position.set(3.55, 1.52, pz);
      stageGroup.add(jet);
      pyroJets.push(jet);
    }

    // Stylized Band Performers on Stage & Catwalk B-Stage
    const performerColors = ['#F8FAFC', '#F472B6', '#38BDF8', '#FDE047'];
    const performerCoords: Array<[number, number, number]> = [
      [3.6 + catwalkLen + 2.4, 1.12, 0], // Lead vocalist on B-stage
      [1.35, 1.5, -2.8],
      [1.35, 1.5, 2.8],
      [-0.6, 1.95, 0], // Drummer on riser
    ];
    const pBodyGeo = trackGeo(new THREE.CapsuleGeometry(0.22, 0.68, 4, 8));
    const pHeadGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 8));
    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F1C27D', roughness: 0.7 }));
    performerCoords.forEach(([px, py, pz], idx) => {
      const pMat = trackMat(new THREE.MeshStandardMaterial({ color: performerColors[idx % performerColors.length], roughness: 0.45 }));
      const body = new THREE.Mesh(pBodyGeo, pMat);
      body.position.set(px, py + 0.56, pz);
      const head = new THREE.Mesh(pHeadGeo, skinMat);
      head.position.set(px, py + 1.15, pz);
      stageGroup.add(body, head);
    });

    // FOH Sound & Lighting Mixing Tent on East pitch
    const fohX = pitchHalfX * 0.45;
    const fohBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.6, 4.4)), darkSteelMat);
    fohBase.position.set(fohX, 0.36, 0);
    const fohCanopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.22, 4.8)), trussMat);
    fohCanopy.position.set(fohX, 3.1, 0);
    group.add(fohBase, fohCanopy);
    for (const [lx, lz] of [[-1.6, -2.0], [1.6, -2.0], [-1.6, 2.0], [1.6, 2.0]]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6)), trussMat);
      leg.position.set(fohX + lx, 1.8, lz);
      group.add(leg);
    }

    // 6 Sweeping Volumetric Concert Spotlight Beams
    const beamColors = ['#EC4899', '#38BDF8', '#FACC15', '#A855F7', '#EC4899', '#38BDF8'];
    const beamGeo = trackGeo(new THREE.ConeGeometry(2.8, 24, 14, 1, true));
    beamGeo.translate(0, -12, 0);
    const beamPivots: Array<{ pivot: THREE.Group; baseYaw: number; phase: number }> = [];
    for (let i = 0; i < 6; i++) {
      const pivot = new THREE.Group();
      const zOff = -6.5 + i * 2.6;
      pivot.position.set(stageX + 3.4, 11.0, zOff);
      const bMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: beamColors[i],
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      const cone = new THREE.Mesh(beamGeo, bMat);
      pivot.add(cone);
      group.add(pivot);
      beamPivots.push({ pivot, baseYaw: -0.35 + (i / 5) * 0.7, phase: i * 1.1 });
    }

    // 3. Dense GPU-Instanced Fans on the Pitch + Glowing Phone Lightsticks
    const rand = seededRandom(202607);
    const fanCoords: Array<{ x: number; z: number; phase: number; color: THREE.Color }> = [];
    const palette = [
      new THREE.Color('#E2E8F0'),
      new THREE.Color('#DB5D99'),
      new THREE.Color('#4BA8D8'),
      new THREE.Color('#E2C04F'),
      new THREE.Color('#9B6FD6'),
      new THREE.Color('#334155'),
      new THREE.Color('#1E293B'),
      new THREE.Color(primaryHex),
    ];

    const minFanX = stageX + 4.8;
    const maxFanX = pitchHalfX - 1.6;
    const maxFanZ = pitchHalfZ - 1.4;
    const bStageWorldX = stageX + 3.6 + catwalkLen + 2.4;

    for (let i = 0; i < 1650; i++) {
      const fx = minFanX + rand() * (maxFanX - minFanX);
      const fz = (rand() * 2 - 1) * maxFanZ;
      if (fx < bStageWorldX - 2.6 && Math.abs(fz) < 1.95) continue;
      const dB = Math.hypot(fx - bStageWorldX, fz);
      if (dB < 3.95) continue;
      if (Math.abs(fx - fohX) < 2.6 && Math.abs(fz) < 3.0) continue;
      fanCoords.push({
        x: fx,
        z: fz,
        phase: rand() * Math.PI * 2,
        color: palette[Math.floor(rand() * palette.length)],
      });
    }

    const fanCount = fanCoords.length;
    const fanTorsoGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.54, 0.22));
    const fanHeadGeo = trackGeo(new THREE.SphereGeometry(0.13, 6, 6));
    const phoneGlowGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.05));

    const fanTorsoMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.78 }));
    const fanHeadMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E8BC82', roughness: 0.82 }));
    const phoneGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));

    const torsoInst = new THREE.InstancedMesh(fanTorsoGeo, fanTorsoMat, fanCount);
    const headInst = new THREE.InstancedMesh(fanHeadGeo, fanHeadMat, fanCount);
    const lightCount = Math.min(fanCount, Math.floor(fanCount * 0.45));
    const lightInst = new THREE.InstancedMesh(phoneGlowGeo, phoneGlowMat, lightCount);

    const dummy = new THREE.Object3D();
    const lightColors = [
      new THREE.Color('#FFFBEB'),
      new THREE.Color('#F472B6'),
      new THREE.Color('#38BDF8'),
      new THREE.Color('#FDE047'),
    ];
    for (let i = 0; i < fanCount; i++) {
      const f = fanCoords[i];
      const yaw = Math.atan2(-f.z, stageX - f.x);
      dummy.position.set(f.x, 0.42, f.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      torsoInst.setMatrixAt(i, dummy.matrix);
      torsoInst.setColorAt(i, f.color);

      dummy.position.set(f.x, 0.82, f.z);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);

      if (i < lightCount) {
        dummy.position.set(f.x, 1.08, f.z);
        dummy.updateMatrix();
        lightInst.setMatrixAt(i, dummy.matrix);
        lightInst.setColorAt(i, lightColors[i % lightColors.length]);
      }
    }
    torsoInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    lightInst.instanceMatrix.needsUpdate = true;
    if (torsoInst.instanceColor) torsoInst.instanceColor.needsUpdate = true;
    if (lightInst.instanceColor) lightInst.instanceColor.needsUpdate = true;
    group.add(torsoInst, headInst, lightInst);

    let lastLedRedraw = -1;
    updaters.push((tSec) => {
      if (tSec - lastLedRedraw > 0.12) {
        ledAnim.redraw(tSec);
        lastLedRedraw = tSec;
      }
      for (const b of beamPivots) {
        b.pivot.rotation.z = 0.72 + Math.sin(tSec * 1.15 + b.phase) * 0.28;
        b.pivot.rotation.x = Math.cos(tSec * 0.85 + b.phase) * 0.36;
      }
      for (let i = 0; i < pyroJets.length; i++) {
        const burst = Math.max(0.15, Math.pow(Math.abs(Math.sin(tSec * 2.2 + i * 0.7)), 3));
        pyroJets[i].scale.set(0.8 + burst * 0.35, burst * 1.35, 0.8 + burst * 0.35);
      }
      const bounce = Math.abs(Math.sin(tSec * 4.2)) * 0.08;
      torsoInst.position.y = bounce;
      headInst.position.y = bounce;
      lightInst.position.y = bounce * 1.5;
    });
  } else if (eventId === 'international_showcase') {
    const matchup = getShowcaseMatchupSpec(opts.showcaseMatchupId);
    const isRugby = matchup.sport === 'rugby';

    // 1. Custom Turf Plane (Authentic 100-Yard NFL Gridiron OR World Rugby Union Test Pitch)
    const fieldTex = trackTex(
      isRugby
        ? createRugbyPitchTexture(matchup, maxAniso)
        : createNflPitchTexture(matchup, maxAniso)
    );
    const fieldPitchMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: fieldTex,
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    const fieldPitch = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(pitchHalfX * 2, pitchHalfZ * 2)),
      fieldPitchMat
    );
    fieldPitch.rotation.x = -Math.PI / 2;
    fieldPitch.position.y = 0.055;
    group.add(fieldPitch);

    // Pitchside Broadcast Matchup Ribbon Boards (North & South sidelines)
    const bannerTex = trackTex(createShowcaseBannerTexture(matchup));
    const bannerMat = trackMat(new THREE.MeshBasicMaterial({ map: bannerTex }));
    const sidelineBoardGeo = trackGeo(new THREE.BoxGeometry(10.5, 0.95, 0.16));
    const sidelineBoardFaceGeo = trackGeo(new THREE.PlaneGeometry(10.2, 0.86));
    const darkBackingMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.6 }));
    for (const zSide of [-1, 1] as const) {
      const bg = new THREE.Group();
      const bz = zSide * (pitchHalfZ + 0.72);
      const back = new THREE.Mesh(sidelineBoardGeo, darkBackingMat);
      back.position.set(0, 0.54, bz);
      const face = new THREE.Mesh(sidelineBoardFaceGeo, bannerMat);
      face.position.set(0, 0.54, bz - zSide * 0.095);
      face.rotation.y = zSide > 0 ? Math.PI : 0;
      bg.add(back, face);
      group.add(bg);
    }

    const endLineX = pitchHalfX * (1 - (2 * 76) / 2048);
    const sidelineZ = pitchHalfZ * (1 - (2 * 64) / 1024);

    if (isRugby) {
      // 2A. Authentic Tall White H-Shaped Rugby Union Goalposts on the Try Lines (Ireland vs New Zealand)
      const tryLineX = endLineX * (1 - 2 * 0.105);
      const whitePostMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35, metalness: 0.18 }));
      const homePadMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.home.primaryHex, roughness: 0.7 }));
      const awayPadMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.away.primaryHex, roughness: 0.7 }));

      const buildRugbyHPosts = (xSign: -1 | 1) => {
        const g = new THREE.Group();
        const postSpan = 3.8;
        const postH = 8.4;
        const crossbarY = 2.3;
        const padMat = xSign < 0 ? homePadMat : awayPadMat;

        for (const zSide of [-1, 1] as const) {
          const pz = zSide * (postSpan * 0.5);
          const upright = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.085, 0.1, postH, 10)),
            whitePostMat
          );
          upright.position.set(0, postH * 0.5, pz);
          const pad = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 1.55, 10)),
            padMat
          );
          pad.position.set(0, 0.78, pz);
          g.add(upright, pad);
        }
        const crossbar = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.085, 0.085, postSpan, 10)),
          whitePostMat
        );
        crossbar.rotation.x = Math.PI / 2;
        crossbar.position.set(0, crossbarY, 0);
        g.add(crossbar);
        g.position.set(xSign * tryLineX, 0.055, 0);
        return g;
      };
      group.add(buildRugbyHPosts(-1), buildRugbyHPosts(1));

      // Corner & 22m Rugby Flags
      const flagPoleGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 6));
      const flagClothGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.04));
      const flagRedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#EF4444' }));
      for (const fx of [-endLineX, -tryLineX, tryLineX, endLineX]) {
        for (const fz of [-sidelineZ, sidelineZ]) {
          const pole = new THREE.Mesh(flagPoleGeo, whitePostMat);
          pole.position.set(fx, 0.62, fz);
          const cloth = new THREE.Mesh(flagClothGeo, flagRedMat);
          cloth.position.set(fx + 0.16, 1.04, fz);
          group.add(pole, cloth);
        }
      }

      // 3A. 15v15 Rugby Union Players (Ireland Emerald vs New Zealand All Blacks) with Scrum & Backline
      const homeJerseyMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.home.primaryHex, roughness: 0.58 }));
      const awayJerseyMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.away.primaryHex, roughness: 0.58 }));
      const homeShortsMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.home.pantsHex, roughness: 0.65 }));
      const awayShortsMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.away.pantsHex, roughness: 0.65 }));
      const headMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E8BC82', roughness: 0.72 }));
      const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: '#27272A', roughness: 0.85 }));
      const shadowMat = trackMat(
        new THREE.MeshBasicMaterial({ color: '#0B1F12', transparent: true, opacity: 0.28, depthWrite: false })
      );

      const torsoGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.52, 0.52));
      const legsGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.13, 0.52, 6));
      const headGeo = trackGeo(new THREE.SphereGeometry(0.17, 8, 8));
      const hairCapGeo = trackGeo(new THREE.SphereGeometry(0.175, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55));
      const shadowGeo = trackGeo(new THREE.CircleGeometry(0.34, 10));

      const buildRugbyPlayer = (x: number, z: number, facingX: number, isHome: boolean) => {
        const pg = new THREE.Group();
        const sh = new THREE.Mesh(shadowGeo, shadowMat);
        sh.rotation.x = -Math.PI / 2;
        sh.position.y = 0.02;
        const legs = new THREE.Mesh(legsGeo, isHome ? homeShortsMat : awayShortsMat);
        legs.position.y = 0.26;
        const jersey = new THREE.Mesh(torsoGeo, isHome ? homeJerseyMat : awayJerseyMat);
        jersey.position.y = 0.76;
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 1.18;
        const hair = new THREE.Mesh(hairCapGeo, hairMat);
        hair.position.y = 1.21;
        pg.add(sh, legs, jersey, head, hair);
        pg.position.set(x, 0.06, z);
        pg.rotation.y = facingX > 0 ? 0 : Math.PI;
        group.add(pg);
      };

      const scrumX = -1.6;
      const scrumZ = -2.2;
      // 8-man Home (Ireland) Scrum Pack + 7 Backs
      const ireCoords: Array<[number, number]> = [
        [scrumX - 0.65, scrumZ - 0.7],
        [scrumX - 0.65, scrumZ],
        [scrumX - 0.65, scrumZ + 0.7],
        [scrumX - 1.45, scrumZ - 0.4],
        [scrumX - 1.45, scrumZ + 0.4],
        [scrumX - 1.55, scrumZ - 1.1],
        [scrumX - 1.55, scrumZ + 1.1],
        [scrumX - 2.2, scrumZ],
        // Scrum-half, Fly-half, Centers, Wings, Fullback
        [scrumX - 2.6, scrumZ + 1.6],
        [scrumX - 4.4, scrumZ + 3.4],
        [scrumX - 3.6, scrumZ + 5.8],
        [scrumX - 2.5, scrumZ + 7.9],
        [scrumX - 1.4, scrumZ + 10.1],
        [scrumX - 3.1, scrumZ - 6.2],
        [scrumX - 9.2, 0.4],
      ];
      for (const [rx, rz] of ireCoords) buildRugbyPlayer(rx, rz, 1, true);

      // 8-man Away (New Zealand) Scrum Pack + 7 Backs
      const nzlCoords: Array<[number, number]> = [
        [scrumX + 0.65, scrumZ - 0.7],
        [scrumX + 0.65, scrumZ],
        [scrumX + 0.65, scrumZ + 0.7],
        [scrumX + 1.45, scrumZ - 0.4],
        [scrumX + 1.45, scrumZ + 0.4],
        [scrumX + 1.55, scrumZ - 1.1],
        [scrumX + 1.55, scrumZ + 1.1],
        [scrumX + 2.2, scrumZ],
        [scrumX + 2.5, scrumZ + 1.6],
        [scrumX + 4.3, scrumZ + 3.6],
        [scrumX + 3.9, scrumZ + 6.1],
        [scrumX + 3.0, scrumZ + 8.3],
        [scrumX + 2.2, scrumZ + 10.2],
        [scrumX + 3.2, scrumZ - 6.0],
        [scrumX + 9.4, 0.6],
      ];
      for (const [nx, nz] of nzlCoords) buildRugbyPlayer(nx, nz, -1, false);

      // 4A. Animated Spiraling White Rugby Ball Spin-Pass Arc (Fly-Half -> Outside Center!)
      const ballGroup = new THREE.Group();
      const rugbyLeatherMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.42 }));
      const rugbyStripeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#16A34A' }));
      const ballMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.26, 10, 10)), rugbyLeatherMat);
      ballMesh.scale.set(1.5, 0.92, 0.92);
      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.03, 6, 14)), rugbyStripeMat);
      band.rotation.y = Math.PI / 2;
      ballGroup.add(ballMesh, band);
      group.add(ballGroup);

      const startPos = new THREE.Vector3(scrumX - 4.4, 1.35, scrumZ + 3.4);
      const endPos = new THREE.Vector3(scrumX - 1.4, 1.45, scrumZ + 10.1);
      const arcPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const p = new THREE.Vector3().lerpVectors(startPos, endPos, u);
        p.y += Math.sin(u * Math.PI) * 3.2;
        arcPts.push(p);
      }
      const arcLine = new THREE.Line(
        trackGeo(new THREE.BufferGeometry().setFromPoints(arcPts)),
        trackMat(new THREE.LineBasicMaterial({ color: '#F8FAFC', transparent: true, opacity: 0.6 }))
      );
      group.add(arcLine);

      updaters.push((tSec) => {
        const u = (tSec * 0.55) % 1;
        ballGroup.position.lerpVectors(startPos, endPos, u);
        ballGroup.position.y += Math.sin(u * Math.PI) * 3.2;
        ballGroup.rotation.x = tSec * 12;
        ballGroup.rotation.y = Math.atan2(endPos.z - startPos.z, endPos.x - startPos.x);
      });
    } else {
      // 2B. Authentic Yellow NFL Slingshot Field Goal Uprights at both end lines
      const uprightYellowMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35, metalness: 0.3 })
      );
      const homePadMat = trackMat(
        new THREE.MeshStandardMaterial({ color: matchup.home.primaryHex, roughness: 0.7 })
      );
      const awayPadMat = trackMat(
        new THREE.MeshStandardMaterial({ color: matchup.away.primaryHex, roughness: 0.7 })
      );
      const windRibbonMat = trackMat(
        new THREE.MeshBasicMaterial({ color: '#EF4444', side: THREE.DoubleSide })
      );

      const buildSlingshotUpright = (xSign: -1 | 1) => {
        const g = new THREE.Group();
        const pad = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 2.2, 10)),
          xSign < 0 ? homePadMat : awayPadMat
        );
        pad.position.set(xSign * 0.85, 1.1, 0);
        const basePost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 2.7, 10)), uprightYellowMat);
        basePost.position.set(xSign * 0.85, 1.35, 0);
        const gooseneck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.95, 10)), uprightYellowMat);
        gooseneck.rotation.z = Math.PI / 2;
        gooseneck.position.set(xSign * 0.42, 2.65, 0);
        const crossbarW = 4.6;
        const crossbar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.095, crossbarW, 10)), uprightYellowMat);
        crossbar.rotation.x = Math.PI / 2;
        crossbar.position.set(0, 2.65, 0);
        const poleH = 6.4;
        for (const zSide of [-1, 1] as const) {
          const up = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, poleH, 10)), uprightYellowMat);
          up.position.set(0, 2.65 + poleH * 0.5, zSide * (crossbarW * 0.5));
          const ribbon = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.55, 0.16)), windRibbonMat);
          ribbon.position.set(xSign * -0.25, 2.65 + poleH - 0.12, zSide * (crossbarW * 0.5));
          g.add(up, ribbon);
        }
        g.add(pad, basePost, gooseneck, crossbar);
        g.position.set(xSign * endLineX, 0.055, 0);
        return g;
      };
      group.add(buildSlingshotUpright(-1), buildSlingshotUpright(1));

      // Orange Pylons at all 4 end-zone corners + 1st-Down Chain Markers
      const pylonMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F97316' }));
      const pylonGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.52, 0.18));
      const goalLineInnerX = endLineX * (50 / 60);
      for (const px of [-endLineX, -goalLineInnerX, goalLineInnerX, endLineX]) {
        for (const pz of [-sidelineZ, sidelineZ]) {
          const pylon = new THREE.Mesh(pylonGeo, pylonMat);
          pylon.position.set(px, 0.31, pz);
          group.add(pylon);
        }
      }

      // 3B. 22 Upgraded NFL Football Players with Matchup Team Jerseys, Helmets & Contact Shadows
      const offJerseyMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.home.primaryHex, roughness: 0.55 }));
      const defJerseyMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.away.primaryHex, roughness: 0.55 }));
      const offPantsMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.home.pantsHex, roughness: 0.65 }));
      const defPantsMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.away.pantsHex, roughness: 0.65 }));
      const offHelmetMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.home.helmetHex, roughness: 0.24, metalness: 0.5 }));
      const defHelmetMat = trackMat(new THREE.MeshStandardMaterial({ color: matchup.away.helmetHex, roughness: 0.24, metalness: 0.5 }));
      const shadowMat = trackMat(
        new THREE.MeshBasicMaterial({ color: '#0B1F12', transparent: true, opacity: 0.28, depthWrite: false })
      );

      const torsoGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.52, 0.64));
      const legsGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.54, 6));
      const helmetGeo = trackGeo(new THREE.SphereGeometry(0.2, 8, 8));
      const shadowGeo = trackGeo(new THREE.CircleGeometry(0.36, 10));

      const buildNflPlayer = (x: number, z: number, facingX: number, isOffense: boolean) => {
        const pg = new THREE.Group();
        const sh = new THREE.Mesh(shadowGeo, shadowMat);
        sh.rotation.x = -Math.PI / 2;
        sh.position.y = 0.02;
        const legs = new THREE.Mesh(legsGeo, isOffense ? offPantsMat : defPantsMat);
        legs.position.y = 0.27;
        const pads = new THREE.Mesh(torsoGeo, isOffense ? offJerseyMat : defJerseyMat);
        pads.position.y = 0.78;
        const helmet = new THREE.Mesh(helmetGeo, isOffense ? offHelmetMat : defHelmetMat);
        helmet.position.y = 1.22;
        pg.add(sh, legs, pads, helmet);
        pg.position.set(x, 0.06, z);
        pg.rotation.y = facingX > 0 ? 0 : Math.PI;
        group.add(pg);
        return pg;
      };

      const losX = -3.2;
      const offCoords: Array<[number, number]> = [
        [losX - 0.6, 0],
        [losX - 0.7, -1.1],
        [losX - 0.7, 1.1],
        [losX - 0.9, -2.2],
        [losX - 0.9, 2.2],
        [losX - 1.1, 3.5],
        [losX - 3.6, 0],
        [losX - 4.0, -1.6],
        [losX - 0.8, -8.4],
        [losX - 1.5, -5.2],
        [losX - 0.8, 8.2],
      ];
      for (const [ox, oz] of offCoords) buildNflPlayer(ox, oz, 1, true);

      const defCoords: Array<[number, number]> = [
        [losX + 0.7, -0.8],
        [losX + 0.7, 0.8],
        [losX + 0.8, -2.5],
        [losX + 0.8, 2.5],
        [losX + 3.2, -2.2],
        [losX + 3.0, 0],
        [losX + 3.2, 2.4],
        [losX + 2.2, -8.2],
        [losX + 2.2, 8.0],
        [losX + 7.2, -3.5],
        [losX + 7.2, 3.5],
      ];
      for (const [dx, dz] of defCoords) buildNflPlayer(dx, dz, -1, false);

      // 4B. Animated Spiraling NFL Football Pass Arc
      const ballGroup = new THREE.Group();
      const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.45 }));
      const laceMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
      const ballMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 10)), leatherMat);
      ballMesh.scale.set(1.55, 0.88, 0.88);
      const laces = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.06)), laceMat);
      laces.position.y = 0.2;
      ballGroup.add(ballMesh, laces);
      group.add(ballGroup);

      const startPos = new THREE.Vector3(losX - 3.6, 1.55, 0);
      const endPos = new THREE.Vector3(losX + 10.5, 1.65, -7.8);
      const arcPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const p = new THREE.Vector3().lerpVectors(startPos, endPos, u);
        p.y += Math.sin(u * Math.PI) * 5.8;
        arcPts.push(p);
      }
      const arcLine = new THREE.Line(
        trackGeo(new THREE.BufferGeometry().setFromPoints(arcPts)),
        trackMat(new THREE.LineBasicMaterial({ color: '#FACC15', transparent: true, opacity: 0.55 }))
      );
      group.add(arcLine);

      updaters.push((tSec) => {
        const u = (tSec * 0.45) % 1;
        ballGroup.position.lerpVectors(startPos, endPos, u);
        ballGroup.position.y += Math.sin(u * Math.PI) * 5.8;
        ballGroup.rotation.x = tSec * 14;
        ballGroup.rotation.y = Math.atan2(endPos.z - startPos.z, endPos.x - startPos.x);
      });
    }
  } else {
    // =========================================================================
    // ESPORTS & MUSIC WORLD FINALS — Pitch Championship Stage + GIANT BIG SCREENS
    // =========================================================================
    const floorTex = trackTex(createProtectiveFloorTexture(true));
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.6, metalness: 0.22 })
    );
    const floorMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(pitchHalfX * 2, pitchHalfZ * 2)),
      floorMat
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.06;
    group.add(floorMesh);

    const obsidianMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.35, metalness: 0.7 })
    );
    const steelTrussMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.38, metalness: 0.85 })
    );
    const boothGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#93C5FD',
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    const cyanGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#06B6D4' }));
    const magentaGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#E879F9' }));
    const goldMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.22, metalness: 0.85 })
    );

    // 2. Octagonal Championship Center Stage at (0, 0, 0) + Outer Pulsing Floor Ring
    const centerStage = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(6.8, 7.4, 0.92, 8)),
      obsidianMat
    );
    centerStage.position.set(0, 0.52, 0);
    group.add(centerStage);

    const stageRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(6.95, 0.14, 8, 8)), cyanGlowMat);
    stageRim.rotation.x = Math.PI / 2;
    stageRim.rotation.z = Math.PI / 8;
    stageRim.position.set(0, 1.0, 0);
    group.add(stageRim);

    const outerFloorRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(7.75, 0.08, 8, 8)), magentaGlowMat);
    outerFloorRing.rotation.x = Math.PI / 2;
    outerFloorRing.rotation.z = Math.PI / 8;
    outerFloorRing.position.set(0, 0.1, 0);
    group.add(outerFloorRing);

    // Glowing Illuminated Entrance Walkways (East & West)
    for (const xSign of [-1, 1] as const) {
      const walkway = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.22, 2.2)), obsidianMat);
      walkway.position.set(xSign * 9.8, 0.17, 0);
      const strip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(7.2, 0.06, 0.26)),
        xSign < 0 ? cyanGlowMat : magentaGlowMat
      );
      strip.position.set(xSign * 9.8, 0.3, 0);
      group.add(walkway, strip);
    }

    // Center Championship Trophy Pedestal + Rotating Dual Holo Rings
    const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.7, 0.95, 1.1, 8)), obsidianMat);
    pedestal.position.set(0, 1.52, 0);
    const trophyCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.44, 0.2, 0.98, 12)), goldMat);
    trophyCup.position.set(0, 2.55, 0);
    const holoRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.15, 0.06, 8, 24)), cyanGlowMat);
    holoRing.position.set(0, 2.6, 0);
    const holoRingInner = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.86, 0.045, 8, 24)), magentaGlowMat);
    holoRingInner.position.set(0, 2.6, 0);
    group.add(pedestal, trophyCup, holoRing, holoRingInner);

    // Two Pro-Team Soundproof Glass Player Booths (TEAM ALPHA Cyan vs TEAM OMEGA Magenta)
    const deskGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.78, 5.2));
    const monitorGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.68));
    const boothTopGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.28, 5.7));
    const boothGlassGeo = trackGeo(new THREE.BoxGeometry(1.42, 1.9, 5.5));
    const playerHeadGeo = trackGeo(new THREE.SphereGeometry(0.14, 8, 8));
    const playerSkinMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E8BC82', roughness: 0.72 }));

    for (const side of [-1, 1] as const) {
      const bx = side * 3.8;
      const accentMat = side < 0 ? cyanGlowMat : magentaGlowMat;
      const desk = new THREE.Mesh(deskGeo, obsidianMat);
      desk.position.set(bx, 1.38, 0);
      const header = new THREE.Mesh(boothTopGeo, accentMat);
      header.position.set(bx, 3.15, 0);
      const glassBox = new THREE.Mesh(boothGlassGeo, boothGlassMat);
      glassBox.position.set(bx, 2.05, 0);
      glassBox.renderOrder = 8;
      group.add(desk, header, glassBox);

      for (const lz of [-2.65, 2.65]) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.1, 0.18)), steelTrussMat);
        post.position.set(bx, 2.05, lz);
        group.add(post);
      }

      const jerseyMat = trackMat(
        new THREE.MeshStandardMaterial({ color: side < 0 ? '#0891B2' : '#C026D3', roughness: 0.5 })
      );
      for (let m = 0; m < 5; m++) {
        const mz = -1.9 + m * 0.95;
        const mon = new THREE.Mesh(monitorGeo, accentMat);
        mon.position.set(bx - side * 0.22, 1.96, mz);
        const player = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.17, 0.44, 4, 6)),
          jerseyMat
        );
        player.position.set(bx + side * 0.35, 1.5, mz);
        const head = new THREE.Mesh(playerHeadGeo, playerSkinMat);
        head.position.set(bx + side * 0.35, 1.96, mz);
        group.add(mon, player, head);
      }
    }

    // 3. Towering 4-Sided Suspended Pitch Jumbotron Truss Gantry
    const jumboAnim = createEsportsScreenTexture('jumbotron', opts.stadiumName);
    trackTex(jumboAnim.texture);
    const jumboScreenMat = trackMat(new THREE.MeshBasicMaterial({ map: jumboAnim.texture }));

    const gantryH = 9.4;
    const gantryLegs: Array<[number, number]> = [
      [-5.6, -5.6],
      [5.6, -5.6],
      [-5.6, 5.6],
      [5.6, 5.6],
    ];
    for (const [gx, gz] of gantryLegs) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, gantryH, 0.45)), steelTrussMat);
      leg.position.set(gx, gantryH * 0.5 + 0.06, gz);
      group.add(leg);
    }
    const beamXGeo = trackGeo(new THREE.BoxGeometry(11.6, 0.45, 0.45));
    const beamZGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.45, 11.6));
    for (const s of [-1, 1] as const) {
      const bx = new THREE.Mesh(beamXGeo, steelTrussMat);
      bx.position.set(0, gantryH + 0.06, s * 5.6);
      const bz = new THREE.Mesh(beamZGeo, steelTrussMat);
      bz.position.set(s * 5.6, gantryH + 0.06, 0);
      group.add(bx, bz);
    }

    const cubeCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 3.6, 6.8)), obsidianMat);
    cubeCore.position.set(0, 6.9, 0);
    group.add(cubeCore);
    const jumboFaceGeo = trackGeo(new THREE.PlaneGeometry(6.4, 3.2));
    const jumboFaces: Array<{ pos: [number, number, number]; rotY: number }> = [
      { pos: [0, 6.9, 3.44], rotY: 0 },
      { pos: [0, 6.9, -3.44], rotY: Math.PI },
      { pos: [3.44, 6.9, 0], rotY: Math.PI / 2 },
      { pos: [-3.44, 6.9, 0], rotY: -Math.PI / 2 },
    ];
    for (const f of jumboFaces) {
      const face = new THREE.Mesh(jumboFaceGeo, jumboScreenMat);
      face.position.set(...f.pos);
      face.rotation.y = f.rotY;
      group.add(face);
    }
    const cubeGlowTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.0, 0.16, 7.0)), cyanGlowMat);
    cubeGlowTop.position.set(0, 8.75, 0);
    const cubeGlowBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.0, 0.16, 7.0)), magentaGlowMat);
    cubeGlowBot.position.set(0, 5.05, 0);
    group.add(cubeGlowTop, cubeGlowBot);

    const strutGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 1, 6));
    const upVec = new THREE.Vector3(0, 1, 0);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const a = new THREE.Vector3(sx * 3.3, 8.75, sz * 3.3);
      const b = new THREE.Vector3(sx * 5.5, gantryH + 0.02, sz * 5.5);
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const strut = new THREE.Mesh(strutGeo, steelTrussMat);
      strut.position.copy(a).addScaledVector(dir, 0.5);
      strut.scale.set(1, len, 1);
      strut.quaternion.setFromUnitVectors(upVec, dir.normalize());
      group.add(strut);
    }

    // Two Flanking Pitch-Side Panoramic LED Big Screens
    const wingLeftAnim = createEsportsScreenTexture('wing_left', opts.stadiumName);
    const wingRightAnim = createEsportsScreenTexture('wing_right', opts.stadiumName);
    trackTex(wingLeftAnim.texture);
    trackTex(wingRightAnim.texture);
    const wingLeftMat = trackMat(new THREE.MeshBasicMaterial({ map: wingLeftAnim.texture, side: THREE.DoubleSide }));
    const wingRightMat = trackMat(new THREE.MeshBasicMaterial({ map: wingRightAnim.texture, side: THREE.DoubleSide }));

    const buildPitchBigScreen = (
      xPos: number,
      zPos: number,
      rotY: number,
      screenMat: THREE.Material,
      accentMat: THREE.Material
    ) => {
      const sg = new THREE.Group();
      sg.position.set(xPos, 0.06, zPos);
      sg.rotation.y = rotY;
      for (const lx of [-4.6, 4.6]) {
        const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.4, 2.2)), obsidianMat);
        foot.position.set(lx, 0.2, 0);
        const mast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 7.6, 0.42)), steelTrussMat);
        mast.position.set(lx, 3.8, 0);
        sg.add(foot, mast);
      }
      const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 5.4, 0.36)), obsidianMat);
      housing.position.set(0, 5.2, 0);
      const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.18, 0.42)), accentMat);
      topBar.position.set(0, 7.95, 0);
      const botBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.18, 0.42)), accentMat);
      botBar.position.set(0, 2.45, 0);
      const frontLed = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.1, 4.9)), screenMat);
      frontLed.position.set(0, 5.2, 0.21);
      const backLed = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.1, 4.9)), screenMat);
      backLed.rotation.y = Math.PI;
      backLed.position.set(0, 5.2, -0.21);
      sg.add(housing, topBar, botBar, frontLed, backLed);
      group.add(sg);
    };

    const wingX = Math.min(15.2, pitchHalfX * 0.64);
    buildPitchBigScreen(-wingX, -pitchHalfZ * 0.28, 0.46, wingLeftMat, cyanGlowMat);
    buildPitchBigScreen(wingX, -pitchHalfZ * 0.28, -0.46, wingRightMat, magentaGlowMat);

    // 4. Organized Pitch-Level Floor Spectator Seating & Cheering Esports Crowd
    const floorSeatCoords: Array<{ x: number; z: number; team: 0 | 1 }> = [];
    for (const zSign of [-1, 1] as const) {
      for (let row = 0; row < 5; row++) {
        const z = zSign * (7.9 + row * 1.15);
        if (Math.abs(z) > pitchHalfZ - 1.2) continue;
        for (let col = -12; col <= 12; col++) {
          const x = col * 0.85;
          if (Math.abs(x) > pitchHalfX - 2.2) continue;
          floorSeatCoords.push({ x, z, team: x < 0 ? 0 : 1 });
        }
      }
    }
    const screenCenterZ = -pitchHalfZ * 0.28;
    for (const xSign of [-1, 1] as const) {
      for (let row = 0; row < 4; row++) {
        const x = xSign * (9.2 + row * 1.25);
        if (Math.abs(x) > pitchHalfX - 1.8) continue;
        for (let col = -6; col <= 6; col++) {
          const z = col * 0.9;
          if (Math.abs(z) < 2.1 || Math.abs(z) > pitchHalfZ - 1.4) continue;
          if (Math.abs(x - xSign * wingX) < 5.2 && Math.abs(z - screenCenterZ) < 2.1) continue;
          floorSeatCoords.push({ x, z, team: xSign < 0 ? 0 : 1 });
        }
      }
    }

    const specCount = floorSeatCoords.length;
    const specBodyGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.52, 0.24));
    const specHeadGeo = trackGeo(new THREE.SphereGeometry(0.13, 6, 6));
    const stickGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 5));

    const specBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.72 }));
    const specHeadMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E2B49A', roughness: 0.8 }));
    const stickMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));

    const specBodyInst = new THREE.InstancedMesh(specBodyGeo, specBodyMat, specCount);
    const specHeadInst = new THREE.InstancedMesh(specHeadGeo, specHeadMat, specCount);
    const stickInst = new THREE.InstancedMesh(stickGeo, stickMat, specCount);

    const dummy = new THREE.Object3D();
    const alphaCol = new THREE.Color('#0891B2');
    const omegaCol = new THREE.Color('#C026D3');
    const darkHoodie = new THREE.Color('#1E293B');
    const cyanStick = new THREE.Color('#22D3EE');
    const pinkStick = new THREE.Color('#F472B6');

    for (let i = 0; i < specCount; i++) {
      const s = floorSeatCoords[i];
      const yaw = Math.atan2(-s.z, -s.x);
      dummy.position.set(s.x, 0.42, s.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      specBodyInst.setMatrixAt(i, dummy.matrix);
      specBodyInst.setColorAt(i, i % 3 === 0 ? darkHoodie : s.team === 0 ? alphaCol : omegaCol);

      dummy.position.set(s.x, 0.79, s.z);
      dummy.updateMatrix();
      specHeadInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, 1.04, s.z);
      dummy.rotation.set(0.18, yaw, 0.15);
      dummy.updateMatrix();
      stickInst.setMatrixAt(i, dummy.matrix);
      stickInst.setColorAt(i, s.team === 0 ? cyanStick : pinkStick);
    }
    specBodyInst.instanceMatrix.needsUpdate = true;
    specHeadInst.instanceMatrix.needsUpdate = true;
    stickInst.instanceMatrix.needsUpdate = true;
    if (specBodyInst.instanceColor) specBodyInst.instanceColor.needsUpdate = true;
    if (stickInst.instanceColor) stickInst.instanceColor.needsUpdate = true;
    group.add(specBodyInst, specHeadInst, stickInst);

    // 4 Sweeping Arena Laser Beams from top of Gantry
    const laserGeo = trackGeo(new THREE.ConeGeometry(1.9, 22, 12, 1, true));
    laserGeo.translate(0, -11, 0);
    const lasers: Array<{ pivot: THREE.Group; phase: number }> = [];
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Group();
      const [lx, lz] = gantryLegs[i];
      p.position.set(lx, gantryH + 0.1, lz);
      const lMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? '#06B6D4' : '#E879F9',
          transparent: true,
          opacity: 0.15,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      p.add(new THREE.Mesh(laserGeo, lMat));
      group.add(p);
      lasers.push({ pivot: p, phase: i * 1.57 });
    }

    let lastScreenRedraw = -1;
    updaters.push((tSec) => {
      holoRing.rotation.y = tSec * 1.8;
      holoRing.rotation.x = Math.sin(tSec * 1.3) * 0.45;
      holoRingInner.rotation.y = -tSec * 2.2;
      holoRingInner.rotation.z = Math.cos(tSec * 1.1) * 0.5;
      stickInst.position.y = Math.abs(Math.sin(tSec * 3.8)) * 0.1;
      for (const l of lasers) {
        l.pivot.rotation.z = Math.sin(tSec * 0.9 + l.phase) * 0.55;
        l.pivot.rotation.x = Math.cos(tSec * 0.75 + l.phase) * 0.55;
      }
      if (tSec - lastScreenRedraw > 0.16) {
        jumboAnim.redraw(tSec);
        wingLeftAnim.redraw(tSec);
        wingRightAnim.redraw(tSec);
        lastScreenRedraw = tSec;
      }
    });
  }

  const update = (tSec: number, dt: number) => {
    for (const fn of updaters) {
      fn(tSec, dt);
    }
  };

  const dispose = () => {
    try {
      scene.remove(group);
    } catch {
      // Ignore detach errors during scene teardown
    }
    for (const g of geos) {
      try {
        g.dispose();
      } catch {
        // Ignore already-disposed geometry
      }
    }
    for (const m of mats) {
      try {
        m.dispose();
      } catch {
        // Ignore already-disposed material
      }
    }
    for (const t of texs) {
      try {
        t.dispose();
      } catch {
        // Ignore already-disposed texture
      }
      releaseCanvasTextureMemory(t);
    }
  };

  return { group, update, dispose };
}
