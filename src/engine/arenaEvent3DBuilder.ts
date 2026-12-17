import * as THREE from 'three';
import type { ArenaNonMatchdayEventOffer } from './macroRealismEngine';
import type { StadiumWebGLSceneRig } from './stadiumWebGLBuilder';
import { releaseCanvasTextureMemory } from '../utils/webglSafety';

export type ArenaEvent3DId = ArenaNonMatchdayEventOffer['id'];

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

export function getArenaEvent3DConfig(eventId: ArenaEvent3DId): ArenaEvent3DConfig {
  if (eventId === 'concert_tour') {
    return {
      eventId,
      headline: 'Global Stadium Concert Tour',
      subtitle: 'Sold-out mega-stage, sweeping light rigs, catwalk B-stage, and packed pitch-floor fans',
      badgeLabel: 'LIVE CONCERT',
      isDaytime: false,
      accentHex: '#EC4899',
      secondaryAccentHex: '#38BDF8',
      featureTags: ['Mega-Stage & IMAG Wings', 'Pitch Floor Standing Crowd', 'Lightshow & Catwalk'],
      cameraPresets: [
        { id: 'broadcast', label: 'Bowl View', position: [34, 21, 29], target: [-6, 2.8, 0] },
        { id: 'focal', label: 'Main Stage', position: [10, 8.5, 16], target: [-15, 4.2, 0] },
        { id: 'pitch_side', label: 'Floor Crowd', position: [21, 5.2, -13], target: [-11, 3.6, 0] },
        { id: 'aerial', label: 'Aerial', position: [8, 42, 32], target: [-2, 1, 0] },
      ],
    };
  }
  if (eventId === 'international_showcase') {
    return {
      eventId,
      headline: 'International NFL / Gridiron Showcase',
      subtitle: 'Full 100-yard NFL gridiron turf, yellow slingshot uprights, painted end zones & live scrimmage',
      badgeLabel: 'NFL SHOWCASE',
      isDaytime: true,
      accentHex: '#F59E0B',
      secondaryAccentHex: '#2563EB',
      featureTags: ['100-Yard Gridiron Turf', 'Slingshot Uprights', 'Live 11v11 Scrimmage'],
      cameraPresets: [
        { id: 'broadcast', label: 'Broadcast', position: [4, 22, 36], target: [0, 1.2, 0] },
        { id: 'focal', label: 'Scrimmage', position: [14, 9.5, 16], target: [-2, 1.4, 0] },
        { id: 'pitch_side', label: 'End Zone', position: [-32, 9.0, 12], target: [8, 2.2, 0] },
        { id: 'aerial', label: 'All-22 Aerial', position: [0, 44, 26], target: [0, 0, 0] },
      ],
    };
  }
  return {
    eventId: 'esports_festival',
    headline: 'Esports & Music World Finals',
    subtitle: 'Center-pitch championship stage, pro player booths, suspended 4-sided Jumbotron & flanking pitch LED walls',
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
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const cleanVenue = (stadiumName || 'ARENA LIVE').toUpperCase().slice(0, 26);

  const redraw = (tSec: number) => {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#1e0636');
    grad.addColorStop(0.5, '#6d1260');
    grad.addColorStop(1, '#082f49');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Sweeping aurora ribbons
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(236,72,153,0.45)' : 'rgba(56,189,248,0.42)';
      ctx.lineWidth = 8;
      for (let x = 0; x <= 512; x += 24) {
        const y = 70 + i * 28 + Math.sin(x * 0.018 + tSec * 2.6 + i * 1.4) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Equalizer spectrum bars across bottom
    const bars = 28;
    const barW = 512 / bars;
    for (let b = 0; b < bars; b++) {
      const wave = 0.28 + 0.72 * Math.abs(Math.sin(tSec * 4.4 + b * 0.55));
      const h = 18 + wave * 68;
      ctx.fillStyle = b % 3 === 0 ? '#f472b6' : b % 3 === 1 ? '#38bdf8' : '#facc15';
      ctx.fillRect(b * barW + 3, 252 - h, barW - 6, h);
    }

    // Center headline
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px Inter, system-ui, sans-serif';
    ctx.fillText('WORLD TOUR LIVE', 256, 108);

    ctx.fillStyle = '#fde047';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(cleanVenue, 256, 142);

    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 240);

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
  ctx.fillStyle = darkMode ? '#111827' : '#1e2532';
  ctx.fillRect(0, 0, 512, 512);

  // Interlocking stadium turf-protection tiles
  const step = 32;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = darkMode
        ? alt ? '#172033' : '#111827'
        : alt ? '#252e3f' : '#1c2432';
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  if (darkMode) {
    // Subtle neon cyan circuit lanes
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 476, 476);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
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
  clubName: string,
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base perimeter apron
  ctx.fillStyle = '#1f5c2e';
  ctx.fillRect(0, 0, 2048, 1024);

  const padX = 76;
  const padY = 64;
  const fieldW = 2048 - padX * 2; // 120 yards total (10 + 100 + 10)
  const fieldH = 1024 - padY * 2;
  const ydPx = fieldW / 120;

  // Alternating 5-yard lush emerald grass stripes across the 100-yard playing field
  for (let i = 0; i < 20; i++) {
    const x = padX + (10 + i * 5) * ydPx;
    ctx.fillStyle = i % 2 === 0 ? '#2b823b' : '#257534';
    ctx.fillRect(x, padY, 5 * ydPx + 1, fieldH);
  }

  // Painted West End Zone (0..10 yds) — International Showcase Navy/Crimson
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(padX, padY, 10 * ydPx, fieldH);
  // Diagonal hash accent strips inside end zone
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let s = -4; s < 14; s++) {
    ctx.beginPath();
    ctx.moveTo(padX, padY + s * 80);
    ctx.lineTo(padX + 10 * ydPx, padY + s * 80 + 50);
    ctx.lineTo(padX + 10 * ydPx, padY + s * 80 + 70);
    ctx.lineTo(padX, padY + s * 80 + 20);
    ctx.closePath();
    ctx.fill();
  }

  // Painted East End Zone (110..120 yds) — Club Primary / Crimson
  ctx.fillStyle = primaryHex === '#FFFFFF' ? '#b91c1c' : primaryHex;
  ctx.fillRect(padX + 110 * ydPx, padY, 10 * ydPx, fieldH);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(padX + 110 * ydPx + 8, padY + 8, 10 * ydPx - 16, fieldH - 16);

  // Vertical End Zone Text
  ctx.save();
  ctx.translate(padX + 5 * ydPx, 512);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.font = '900 72px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('INTERNATIONAL', 0, 0);
  ctx.fillText('INTERNATIONAL', 0, 0);
  ctx.restore();

  const shortClub = (clubName || 'SHOWCASE').toUpperCase().slice(0, 14);
  ctx.save();
  ctx.translate(padX + 115 * ydPx, 512);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = secondaryHex === primaryHex ? '#facc15' : secondaryHex;
  ctx.lineWidth = 4;
  ctx.font = '900 72px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(shortClub, 0, 0);
  ctx.fillText(shortClub, 0, 0);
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

  // NFL Hash Marks (every 1 yard, 4 rows: top sideline, top inner hash, bottom inner hash, bottom sideline)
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

  // Crisp stenciled Yard Line Numerals (10, 20, 30, 40, 50, 40, 30, 20, 10)
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let yd = 10; yd <= 90; yd += 10) {
    const label = String(yd <= 50 ? yd : 100 - yd);
    const x = padX + (10 + yd) * ydPx;
    // Bottom numbers
    ctx.fillText(label, x, padY + fieldH * 0.82);
    // Top numbers (inverted like broadcast NFL field)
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
  ctx.moveTo(0, -88);
  ctx.lineTo(74, -58);
  ctx.lineTo(64, 34);
  ctx.lineTo(0, 92);
  ctx.lineTo(-64, 34);
  ctx.lineTo(-74, -58);
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Red & blue shield bands
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-52, -46, 104, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px Inter, system-ui, sans-serif';
  ctx.fillText('NFL', 0, 18);
  ctx.fillStyle = '#facc15';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText('SERIES', 0, 52);
  ctx.restore();

  // Sideline team bench area border boxes
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(padX + 25 * ydPx, padY - 22, 70 * ydPx, 10);
  ctx.fillRect(padX + 25 * ydPx, padY + fieldH + 12, 70 * ydPx, 10);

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
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const venue = (stadiumName || 'ARENA').toUpperCase().slice(0, 22);

  const redraw = (tSec: number) => {
    // Deep cyber background
    const bg = ctx.createLinearGradient(0, 0, 512, 256);
    bg.addColorStop(0, '#04091a');
    bg.addColorStop(0.5, '#0f172a');
    bg.addColorStop(1, '#1a0b2e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle grid
    ctx.strokeStyle = 'rgba(6,182,212,0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }

    // Top broadcast HUD bar
    ctx.fillStyle = '#082f49';
    ctx.fillRect(0, 0, 512, 46);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(0, 44, 256, 3);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(256, 44, 256, 3);

    ctx.textAlign = 'center';
    ctx.font = '900 22px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('ALPHA  2', 110, 31);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px Inter, system-ui, sans-serif';
    const secs = Math.floor(tSec) % 60;
    ctx.fillText(`MAP 3 · 24:${String(secs).padStart(2, '0')}`, 256, 29);
    ctx.font = '900 22px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#e879f9';
    ctx.fillText('1  OMEGA', 402, 31);

    if (variant === 'jumbotron') {
      // Live battle feed & pulsing objective ring
      const pulse = 36 + Math.sin(tSec * 4) * 8;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(256, 134, pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(256, 134, pulse * 0.65, tSec * 2, tSec * 2 + Math.PI * 1.4);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 28px Inter, system-ui, sans-serif';
      ctx.fillText('GRAND FINALS LIVE', 256, 142);

      // Bottom team health/gold bars
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(36, 206, 195 + Math.sin(tSec * 2.2) * 14, 14);
      ctx.fillStyle = '#d946ef';
      ctx.fillRect(281, 206, 180 + Math.cos(tSec * 2.2) * 14, 14);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 13px Inter, system-ui, sans-serif';
      ctx.fillText(venue, 256, 242);
    } else {
      // Tactical minimap + player telemetry feed for flanking pitch big screens
      ctx.fillStyle = '#0b132b';
      ctx.fillRect(26, 66, 184, 166);
      ctx.strokeStyle = variant === 'wing_left' ? '#22d3ee' : '#e879f9';
      ctx.lineWidth = 3;
      ctx.strokeRect(26, 66, 184, 166);

      // Animated player dots on minimap
      for (let p = 0; p < 5; p++) {
        const ax = 55 + ((p * 29 + Math.sin(tSec * 1.6 + p) * 18) % 120);
        const ay = 92 + ((p * 27 + Math.cos(tSec * 1.4 + p) * 16) % 115);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(ax, ay, 5, 0, Math.PI * 2);
        ctx.fill();

        const ox = 185 - ((p * 23 + Math.cos(tSec * 1.7 + p) * 18) % 115);
        const oy = 212 - ((p * 24 + Math.sin(tSec * 1.5 + p) * 16) % 115);
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(ox, oy, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Right-hand telemetry bars
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 20px Inter, system-ui, sans-serif';
      ctx.fillText(variant === 'wing_left' ? 'TEAM ALPHA POV' : 'TEAM OMEGA POV', 232, 92);

      for (let i = 0; i < 5; i++) {
        const y = 114 + i * 24;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(232, y, 248, 14);
        const pct = 0.45 + 0.45 * Math.abs(Math.sin(tSec * 2 + i * 0.9));
        ctx.fillStyle = variant === 'wing_left' ? '#06b6d4' : '#e879f9';
        ctx.fillRect(232, y, Math.round(248 * pct), 14);
      }
    }

    texture.needsUpdate = true;
  };

  redraw(0);
  return { texture, redraw };
}

/**
 * Attaches a bespoke 3D non-matchday arena event setup (Concert, NFL Showcase, or Esports Finals)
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
  const secondaryHex = safeHex(opts.secondaryHex, '#FACC15');
  const maxAniso = opts.maxAnisotropy ?? 4;

  const updaters: Array<(tSec: number, dt: number) => void> = [];

  if (eventId === 'concert_tour') {
    // 1. Protective pitch floor tiles
    const floorTex = trackTex(createProtectiveFloorTexture(false));
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.85,
        metalness: 0.05,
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
    const neonPinkMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#EC4899' })
    );
    const neonCyanMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#38BDF8' })
    );

    // Main stage deck
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 1.5, stageDeckWidthZ)), darkSteelMat);
    deck.position.set(0, 0.75, 0);
    stageGroup.add(deck);

    // Front glowing LED apron strip along stage deck
    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.28, stageDeckWidthZ + 0.05)), neonPinkMat);
    fascia.position.set(3.62, 1.32, 0);
    stageGroup.add(fascia);

    // 4 Corner Truss Towers + Roof Canopy
    const towerGeo = trackGeo(new THREE.BoxGeometry(0.55, 9.6, 0.55));
    const towerZ = stageHalfZ - 0.4;
    const towerCoords: Array<[number, number]> = [
      [-3.1, -towerZ],
      [3.1, -towerZ],
      [-3.1, towerZ],
      [3.1, towerZ],
    ];
    for (const [tx, tz] of towerCoords) {
      const tower = new THREE.Mesh(towerGeo, trussMat);
      tower.position.set(tx, 1.5 + 4.8, tz);
      stageGroup.add(tower);
    }

    // Overhead Stage Roof Canopy + Front Lighting Truss
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.65, stageDeckWidthZ + 0.8)), darkSteelMat);
    canopy.position.set(0, 11.1, 0);
    stageGroup.add(canopy);
    const roofTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.22, stageDeckWidthZ + 0.85)), neonCyanMat);
    roofTrim.position.set(3.82, 11.0, 0);
    stageGroup.add(roofTrim);

    // Giant Central Animated Concert LED Backdrop Screen + Opaque Black Back Wall (clean back-of-house finish)
    const ledAnim = createConcertLedTexture(opts.stadiumName, primaryHex);
    trackTex(ledAnim.texture);
    const screenMat = trackMat(new THREE.MeshBasicMaterial({ map: ledAnim.texture }));
    const mainScreenW = Math.min(13.2, stageDeckWidthZ - 2.2);
    const mainScreenBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 7.35, mainScreenW + 0.3)), darkSteelMat);
    mainScreenBack.position.set(-2.7, 5.6, 0);
    stageGroup.add(mainScreenBack);
    const mainScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mainScreenW, 7.2)), screenMat);
    mainScreen.rotation.y = Math.PI / 2;
    mainScreen.position.set(-2.5, 5.6, 0);
    stageGroup.add(mainScreen);

    // Flanking IMAG Wing Screens angled toward the side stands (kept strictly inside pitch apron)
    const wingW = Math.min(4.8, Math.max(3.4, (pitchHalfZ - stageHalfZ) * 1.45));
    const wingScreenGeo = trackGeo(new THREE.BoxGeometry(0.35, 5.1, wingW));
    for (const side of [-1, 1] as const) {
      const wingFrame = new THREE.Mesh(wingScreenGeo, darkSteelMat);
      wingFrame.position.set(1.2, 5.8, side * wingScreenZ);
      wingFrame.rotation.y = side * 0.26;
      stageGroup.add(wingFrame);

      const wingFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(wingW - 0.35, 4.65)), screenMat);
      wingFace.rotation.y = Math.PI / 2 + side * 0.26;
      wingFace.position.set(1.2 + Math.cos(side * 0.26) * 0.22, 5.8, side * wingScreenZ - Math.sin(side * 0.26) * 0.22);
      stageGroup.add(wingFace);

      // Hanging Line-Array PA Speakers
      const pa = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 3.1, 1.05)), darkSteelMat);
      pa.position.set(3.2, 8.2, side * (stageHalfZ + 0.25));
      stageGroup.add(pa);
    }

    // Center Runway Catwalk + Octagonal Midfield B-Stage
    const catwalkLen = Math.min(13.5, pitchHalfX * 0.62);
    const catwalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(catwalkLen, 1.05, 2.2)), darkSteelMat);
    catwalk.position.set(3.6 + catwalkLen * 0.5, 0.525, 0);
    stageGroup.add(catwalk);

    const catwalkTrimL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(catwalkLen, 0.12, 0.12)), neonCyanMat);
    catwalkTrimL.position.set(3.6 + catwalkLen * 0.5, 1.06, -1.1);
    const catwalkTrimR = catwalkTrimL.clone();
    catwalkTrimR.position.z = 1.1;
    stageGroup.add(catwalkTrimL, catwalkTrimR);

    const bStage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.4, 1.12, 8)), darkSteelMat);
    bStage.position.set(3.6 + catwalkLen + 2.4, 0.56, 0);
    stageGroup.add(bStage);
    const bStageRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.22, 0.1, 8, 24)), neonPinkMat);
    bStageRing.rotation.x = Math.PI / 2;
    bStageRing.position.set(3.6 + catwalkLen + 2.4, 1.13, 0);
    stageGroup.add(bStageRing);

    // Band Performers on Stage & Catwalk (Composite silhouettes)
    const performerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.4 }));
    const performerCoords: Array<[number, number, number]> = [
      [3.6 + catwalkLen + 2.4, 1.12, 0], // Lead vocalist on B-stage!
      [1.2, 1.5, -2.8],
      [1.2, 1.5, 2.8],
      [-0.6, 1.5, 0],
    ];
    const pBodyGeo = trackGeo(new THREE.CapsuleGeometry(0.22, 0.72, 4, 8));
    const pHeadGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 8));
    for (const [px, py, pz] of performerCoords) {
      const body = new THREE.Mesh(pBodyGeo, performerMat);
      body.position.set(px, py + 0.58, pz);
      const head = new THREE.Mesh(pHeadGeo, performerMat);
      head.position.set(px, py + 1.18, pz);
      stageGroup.add(body, head);
    }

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
      pivot.position.set(stageX + 3.4, 10.8, zOff);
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

    // 3. Dense GPU-Instanced Fans on the Pitch + Glowing Phone Lightsticks!
    const rand = seededRandom(202607);
    const fanCoords: Array<{ x: number; z: number; phase: number; color: THREE.Color }> = [];
    const palette = [
      new THREE.Color('#F8FAFC'),
      new THREE.Color('#EC4899'),
      new THREE.Color('#38BDF8'),
      new THREE.Color('#FACC15'),
      new THREE.Color('#A855F7'),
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
      // Exclude catwalk corridor
      if (fx < bStageWorldX - 2.6 && Math.abs(fz) < 1.95) continue;
      // Exclude B-stage circle
      const dB = Math.hypot(fx - bStageWorldX, fz);
      if (dB < 3.95) continue;
      // Exclude FOH sound tent
      if (Math.abs(fx - fohX) < 2.6 && Math.abs(fz) < 3.0) continue;
      fanCoords.push({
        x: fx,
        z: fz,
        phase: rand() * Math.PI * 2,
        color: palette[Math.floor(rand() * palette.length)],
      });
    }

    const fanCount = fanCoords.length;
    const fanTorsoGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.56, 0.22));
    const fanHeadGeo = trackGeo(new THREE.SphereGeometry(0.13, 6, 6));
    const phoneGlowGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.05));

    const fanTorsoMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.75 }));
    const fanHeadMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F1C27D', roughness: 0.8 }));
    const phoneGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));

    const torsoInst = new THREE.InstancedMesh(fanTorsoGeo, fanTorsoMat, fanCount);
    const headInst = new THREE.InstancedMesh(fanHeadGeo, fanHeadMat, fanCount);
    const lightCount = Math.min(fanCount, Math.floor(fanCount * 0.42));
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
      // Gentle rhythmic bounce on pitch crowd & phone lightsticks
      const bounce = Math.abs(Math.sin(tSec * 4.2)) * 0.08;
      torsoInst.position.y = bounce;
      headInst.position.y = bounce;
      lightInst.position.y = bounce * 1.5;
    });
  } else if (eventId === 'international_showcase') {
    // 1. Custom 100-Yard NFL Gridiron Pitch Plane (replaces football pitch cleanly)
    const nflTex = trackTex(createNflPitchTexture(opts.clubName, primaryHex, secondaryHex, maxAniso));
    const nflPitchMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: nflTex,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    const nflPitch = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(pitchHalfX * 2, pitchHalfZ * 2)),
      nflPitchMat
    );
    nflPitch.rotation.x = -Math.PI / 2;
    nflPitch.position.y = 0.055;
    group.add(nflPitch);

    // 2. Authentic Yellow NFL Slingshot Field Goal Uprights at both end lines
    const uprightYellowMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35, metalness: 0.3 })
    );
    const padBlueMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.7 })
    );
    const windRibbonMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#EF4444', side: THREE.DoubleSide })
    );

    const endLineX = pitchHalfX * (1 - (2 * 76) / 2048);
    const buildSlingshotUpright = (xSign: -1 | 1) => {
      const g = new THREE.Group();
      // Main base post with protective foam pad
      const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 2.2, 10)), padBlueMat);
      pad.position.set(xSign * 0.85, 1.1, 0);
      const basePost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 2.7, 10)), uprightYellowMat);
      basePost.position.set(xSign * 0.85, 1.35, 0);
      // Horizontal gooseneck reaching forward to the end line
      const gooseneck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.95, 10)), uprightYellowMat);
      gooseneck.rotation.z = Math.PI / 2;
      gooseneck.position.set(xSign * 0.42, 2.65, 0);
      // Crossbar (18.5 ft width scaled to pitch)
      const crossbarW = 4.6;
      const crossbar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.095, crossbarW, 10)), uprightYellowMat);
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(0, 2.65, 0);
      // Left & Right Tall Uprights + Wind Ribbons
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
    const sidelineZ = pitchHalfZ * (1 - (2 * 64) / 1024);
    for (const px of [-endLineX, -goalLineInnerX, goalLineInnerX, endLineX]) {
      for (const pz of [-sidelineZ, sidelineZ]) {
        const pylon = new THREE.Mesh(pylonGeo, pylonMat);
        pylon.position.set(px, 0.31, pz);
        group.add(pylon);
      }
    }

    // 3. 22 Composite 3D NFL Football Players in Live Scrimmage Formation
    const offJerseyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.55 }));
    const defJerseyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.55 }));
    const whitePantsMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.65 }));
    const goldHelmetMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.25, metalness: 0.5 }));
    const navyHelmetMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.25, metalness: 0.5 }));

    const torsoGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.52, 0.62)); // Wide football shoulder pads!
    const legsGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.54, 6));
    const helmetGeo = trackGeo(new THREE.SphereGeometry(0.2, 8, 8));

    const buildNflPlayer = (x: number, z: number, facingX: number, isOffense: boolean) => {
      const pg = new THREE.Group();
      const legs = new THREE.Mesh(legsGeo, whitePantsMat);
      legs.position.y = 0.27;
      const pads = new THREE.Mesh(torsoGeo, isOffense ? offJerseyMat : defJerseyMat);
      pads.position.y = 0.78;
      const helmet = new THREE.Mesh(helmetGeo, isOffense ? navyHelmetMat : goldHelmetMat);
      helmet.position.y = 1.22;
      pg.add(legs, pads, helmet);
      pg.position.set(x, 0.06, z);
      pg.rotation.y = facingX > 0 ? 0 : Math.PI;
      group.add(pg);
      return pg;
    };

    const losX = -3.2; // Line of Scrimmage around 42-yard line
    // 11 Offensive Players (5 O-Line, QB in shotgun, RB, TE, 3 WRs)
    const offCoords: Array<[number, number]> = [
      [losX - 0.6, 0],
      [losX - 0.7, -1.1],
      [losX - 0.7, 1.1],
      [losX - 0.9, -2.2],
      [losX - 0.9, 2.2],
      [losX - 1.1, 3.5], // TE
      [losX - 3.6, 0], // QB
      [losX - 4.0, -1.6], // RB
      [losX - 0.8, -8.4], // WR1
      [losX - 1.5, -5.2], // Slot WR
      [losX - 0.8, 8.2], // WR2
    ];
    for (const [ox, oz] of offCoords) buildNflPlayer(ox, oz, 1, true);

    // 11 Defensive Players (4 D-Line, 3 Linebackers, 2 Cornerbacks, 2 Safeties)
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

    // 4. Animated Spiraling NFL Football Pass Arc (QB -> Deep WR!)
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
  } else {
    // =========================================================================
    // ESPORTS & MUSIC WORLD FINALS — Pitch Championship Stage + GIANT BIG SCREENS ON THE PITCH
    // =========================================================================
    // 1. Dark Slate Protective Arena Floor with Neon Cyber Lanes
    const floorTex = trackTex(createProtectiveFloorTexture(true));
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65, metalness: 0.2 })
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
    const cyanGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#06B6D4' }));
    const magentaGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#E879F9' }));
    const goldMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.22, metalness: 0.85 })
    );

    // 2. Octagonal Championship Center Stage at (0, 0, 0)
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

    // Center Championship Trophy Pedestal + Rotating Holo Ring
    const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.7, 0.95, 1.1, 8)), obsidianMat);
    pedestal.position.set(0, 1.52, 0);
    const trophyCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.2, 0.95, 12)), goldMat);
    trophyCup.position.set(0, 2.55, 0);
    const holoRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.15, 0.06, 8, 24)), cyanGlowMat);
    holoRing.position.set(0, 2.6, 0);
    group.add(pedestal, trophyCup, holoRing);

    // Two Pro-Team Soundproof Player Booths (TEAM ALPHA Cyan vs TEAM OMEGA Magenta)
    const deskGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.78, 5.2));
    const monitorGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.65));
    const boothTopGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.28, 5.6));
    for (const side of [-1, 1] as const) {
      const bx = side * 3.8;
      const accentMat = side < 0 ? cyanGlowMat : magentaGlowMat;
      const desk = new THREE.Mesh(deskGeo, obsidianMat);
      desk.position.set(bx, 1.38, 0);
      const header = new THREE.Mesh(boothTopGeo, accentMat);
      header.position.set(bx, 3.15, 0);
      group.add(desk, header);

      for (const lz of [-2.6, 2.6]) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.1, 0.18)), steelTrussMat);
        post.position.set(bx, 2.05, lz);
        group.add(post);
      }

      // 5 Pro Gaming Monitors + Players
      for (let m = 0; m < 5; m++) {
        const mz = -1.9 + m * 0.95;
        const mon = new THREE.Mesh(monitorGeo, accentMat);
        mon.position.set(bx - side * 0.22, 1.96, mz);
        const player = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.18, 0.48, 4, 6)),
          obsidianMat
        );
        player.position.set(bx + side * 0.35, 1.55, mz);
        group.add(mon, player);
      }
    }

    // 3. ADDITIONAL GIANT BIG SCREENS RIGHT ON THE PITCH!
    // (A) Towering 4-Sided Suspended Pitch Jumbotron Truss Gantry right over center stage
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
    // Overhead truss crown beams
    const beamXGeo = trackGeo(new THREE.BoxGeometry(11.6, 0.45, 0.45));
    const beamZGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.45, 11.6));
    for (const s of [-1, 1] as const) {
      const bx = new THREE.Mesh(beamXGeo, steelTrussMat);
      bx.position.set(0, gantryH + 0.06, s * 5.6);
      const bz = new THREE.Mesh(beamZGeo, steelTrussMat);
      bz.position.set(s * 5.6, gantryH + 0.06, 0);
      group.add(bx, bz);
    }

    // 4-sided Central Jumbotron Cube suspended at y = 6.9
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

    // (B) TWO MASSIVE FLANKING PITCH-SIDE PANORAMIC LED BIG SCREENS right on the pitch!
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
      // Twin steel pitch-mounted truss feet
      for (const lx of [-4.6, 4.6]) {
        const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.4, 2.2)), obsidianMat);
        foot.position.set(lx, 0.2, 0);
        const mast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 7.6, 0.42)), steelTrussMat);
        mast.position.set(lx, 3.8, 0);
        sg.add(foot, mast);
      }
      // Screen backing housing + glowing neon frame + double-sided panoramic LED screen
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
    // North & South seated audience blocks facing center stage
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
    // East & West flank seating blocks behind walkways (clear of flanking pitch big-screen truss feet)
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

    const specBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7 }));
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
