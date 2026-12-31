/**
 * Procedural Three.js WebGL2 Campus Scene Builder for Football Manager Sim:
 *   1. Squad 3D Training Pitch Complex (live Rondo, Sprint Cones, Finishing + GK Diving drills,
 *      modern club performance pavilion scaling with Academy/Medical level, dugouts, floodlights, trees).
 *   2. Commercial 3D Club HQ Campus (scales across Commercial Levels 1–5 with multi-part architectural
 *      glass towers, RoomEnvironment reflections, East/West wings, live scrolling LED valuation ticker,
 *      reflecting pool, waving 3D cloth club flags, flagship sky-crown & helipad, strolling fans & club team bus).
 *
 * Mirrors StadiumWebGL3D's crisp architectural toon/PBR aesthetic, Day/Night floodlight system,
 * SRGBColorSpace procedural CanvasTextures, and strict zero-leak GPU resource disposal.
 */

import * as THREE from 'three';
import { ActiveRareStadiumEvent, CampusUpgrades, Club, PitchDesignId } from '../types';
import {
  getClubCampusColors,
  getPitchDesign,
} from './liveSimVisualEngine';
import { HqScaleSpec } from './campusAndBowlGeometry';
import { hashDeterministic, RETRO_PLAYER_STYLE } from './stadiumWebGLCrowd';
import { resolveTacticalPhilosophyProfile } from './match3DSimEngine';
import { releaseCanvasTextureMemory } from '../utils/webglSafety';
import { applyColorStableSrgbMipmaps } from './srgbCanvasMipmaps';
import { resolvePracticeFieldFanCount } from './boardroomMood';
import { normalizeCampusUpgrades } from './campusUpgrades';
import { createStandingSeamRoofCanvases } from './stadiumRoofArchitecture';
import {
  USM98_PALETTE,
  createUsm98AwningCanvas,
  createUsm98BrickCanvas,
  createUsm98ShingleRoofCanvas,
  createUsm98TarmacCanvas,
  createUsm98TurfCanvas,
  getUsm98ArchitecturalRampBytes,
  weatherUsm98Pigment,
} from './usm98DesignSystem';

export interface CampusTrainingWebGLConfig {
  club: Club;
  pitchDesignId?: PitchDesignId;
  academyLevel: number;
  medicalLevel: number;
  activeTactic: string;
  youthCount?: number;
  activeInjuryCount?: number;
  campusUpgrades?: CampusUpgrades;
}

export interface CampusHQWebGLConfig {
  club: Club;
  hqSpec: HqScaleSpec;
  commercialLevel: number;
  valuationLabel: string;
  revenueLabel: string;
  isPublic: boolean;
  activeRareStadiumEvent?: ActiveRareStadiumEvent | null;
  financialDistress?: boolean;
  isProsperous?: boolean;
  campusUpgrades?: CampusUpgrades;
}

export interface CampusWebGLSceneRig {
  sceneKind: 'training' | 'hq' | 'boardroom';
  updateLightingForTimeOfDay: (scene: THREE.Scene, isDaytime: boolean) => void;
  animateFrame: (tSec: number, dt: number, isDaytime: boolean) => void;
  dispose: () => void;
}

interface ArticulatedPerson {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bodyPivot: THREE.Group;
}

interface WavingClothFlag {
  group: THREE.Group;
  cloth: THREE.Mesh;
  basePositions: Float32Array;
  phase: number;
}

const SKIN_TONES = ['#FDE68A', '#F3C998', '#D99B66', '#B87344', '#7C4B2C'];

function safeHex(raw?: string | null, fallback = '#1D4ED8'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed}`;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return fallback;
}

function createToonGradientTexture(): THREE.DataTexture {
  // Smooth 8-step USM98 architectural shading ramp (eliminates harsh 2-step cel banding)
  const data = getUsm98ArchitecturalRampBytes();
  const tex = new THREE.DataTexture(data, 8, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createTrainingPitchTexture(
  club: Club,
  pitchDesignId?: PitchDesignId
): THREE.CanvasTexture {
  const design = getPitchDesign(pitchDesignId);
  const clubColors = getClubCampusColors(club);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    applyColorStableSrgbMipmaps(tex, canvas);
    tex.anisotropy = 4;
    return tex;
  }

  const w = canvas.width;
  const h = canvas.height;
  const turfPrimary = weatherUsm98Pigment(design.turfPrimary || '#4E6A42', 0.34, 0.1);
  const turfStripe = weatherUsm98Pigment(design.turfStripe || '#3E5734', 0.34, 0.1);
  const apronHex = design.apronColor === 'CLUB_PRIMARY'
    ? weatherUsm98Pigment(clubColors.primary, 0.34, 0.08)
    : weatherUsm98Pigment(design.apronColor || '#465F3A', 0.3, 0.08);

  // Outer touchline apron rim
  ctx.fillStyle = apronHex;
  ctx.fillRect(0, 0, w, h);

  // Inner mowed grass pitch stripes matching StadiumWebGL3D's PitchDesignConfig
  const padX = 56;
  const padY = 44;
  const pw = w - padX * 2;
  const ph = h - padY * 2;
  const turfPad = 24;
  ctx.fillStyle = turfPrimary;
  ctx.fillRect(padX - turfPad, padY - turfPad, pw + turfPad * 2, ph + turfPad * 2);

  const stripeCount = 14;
  const sw = (pw + turfPad * 2) / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? turfPrimary : turfStripe;
    ctx.fillRect(padX - turfPad + i * sw, padY - turfPad, sw + 0.6, ph + turfPad * 2);
  }
  if (design.id === 'continental_carpet') {
    const rowCount = 8;
    const sh = (ph + turfPad * 2) / rowCount;
    ctx.globalAlpha = 0.22;
    for (let r = 0; r < rowCount; r++) {
      for (let c = 0; c < stripeCount; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = turfStripe;
          ctx.fillRect(padX - turfPad + c * sw, padY - turfPad + r * sh, sw, sh);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // Subtle turf grain
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#064E3B';
  for (let i = 0; i < 420; i++) {
    const gx = padX - turfPad + hashDeterministic(i * 19.3) * (pw + turfPad * 2);
    const gy = padY - turfPad + hashDeterministic(i * 37.1) * (ph + turfPad * 2);
    ctx.fillRect(gx, gy, 4, 2);
  }
  ctx.globalAlpha = 1;

  // Crisp white chalk pitch markings
  ctx.strokeStyle = design.lineColor || 'rgba(255,255,255,0.94)';
  ctx.lineWidth = 4.5;
  ctx.strokeRect(padX, padY, pw, ph);

  // Halfway line + center circle + spot
  ctx.beginPath();
  ctx.moveTo(w / 2, padY);
  ctx.lineTo(w / 2, h - padY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 6, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & 6-yard boxes (both ends)
  const penW = 148;
  const penH = 310;
  const sixW = 54;
  const sixH = 146;
  ctx.strokeRect(padX, h / 2 - penH / 2, penW, penH);
  ctx.strokeRect(w - padX - penW, h / 2 - penH / 2, penW, penH);
  ctx.strokeRect(padX, h / 2 - sixH / 2, sixW, sixH);
  ctx.strokeRect(w - padX - sixW, h / 2 - sixH / 2, sixW, sixH);

  // Penalty spots & D arcs
  ctx.beginPath();
  ctx.arc(padX + 102, h / 2, 5, 0, Math.PI * 2);
  ctx.arc(w - padX - 102, h / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(padX + 102, h / 2, 68, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX - 102, h / 2, 68, Math.PI - 0.78, Math.PI + 0.78);
  ctx.stroke();

  // Training rondo tactical chalk ring near center-left
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.36, h * 0.5, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle painted club emblem touchline accent strip along North edge
  ctx.fillStyle = clubColors.primary;
  ctx.globalAlpha = 0.16;
  ctx.fillRect(padX + 20, padY - 18, pw - 40, 12);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  applyColorStableSrgbMipmaps(tex, canvas);
  tex.anisotropy = 4;
  return tex;
}

function createTouchlineBoardTexture(
  clubName: string,
  primaryHex: string,
  secondaryHex: string,
  subtitle: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    return tex;
  }

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const blocks = [
    { bg: primaryHex, fg: '#FFFFFF', text: clubName.toUpperCase().slice(0, 18) },
    { bg: '#18191F', fg: '#F8FAFC', text: subtitle.toUpperCase().slice(0, 18) },
    { bg: primaryHex, fg: '#FFFFFF', text: 'TRAINING COMPLEX' },
    { bg: secondaryHex === '#FFFFFF' ? '#1E293B' : secondaryHex, fg: '#FFFFFF', text: 'PERFORMANCE LAB' },
  ];
  const bw = canvas.width / blocks.length;
  blocks.forEach((b, idx) => {
    const x = idx * bw;
    ctx.fillStyle = b.bg;
    ctx.fillRect(x + 2, 8, bw - 4, canvas.height - 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 2, 4, bw - 4, 4);
    ctx.fillRect(x + 2, canvas.height - 8, bw - 4, 4);
    ctx.fillStyle = b.fg;
    ctx.font = '900 28px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, x + bw / 2, canvas.height / 2 + 1);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

function createFacadeWindowTexture(
  isNight: boolean,
  accentHex: string,
  cols: number,
  rows: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  // Base architectural cladding frame & dark mullions
  ctx.fillStyle = isNight ? '#0B1220' : '#E2E8F0';
  ctx.fillRect(0, 0, 512, 512);

  const safeCols = Math.max(2, Math.floor(Number.isFinite(cols) ? cols : 6));
  const safeRows = Math.max(2, Math.floor(Number.isFinite(rows) ? rows : 4));
  const cellW = 512 / safeCols;
  const cellH = 512 / safeRows;
  const padX = Math.max(6, cellW * 0.16);
  const padY = Math.max(8, cellH * 0.22);

  for (let r = 0; r < safeRows; r++) {
    // Horizontal architectural spandrel slab band
    ctx.fillStyle = isNight ? '#070D19' : '#64748B';
    ctx.fillRect(0, r * cellH, 512, padY * 0.78);
    for (let c = 0; c < safeCols; c++) {
      const seed = hashDeterministic(r * 41.7 + c * 17.3 + 5.1);
      const wx = c * cellW + padX * 0.5;
      const wy = r * cellH + padY * 0.92;
      const ww = cellW - padX;
      const wh = cellH - padY * 1.38;

      if (isNight) {
        const lit = seed > 0.34;
        if (lit) {
          const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          if (seed > 0.84) {
            // Executive conference room cool glow
            grad.addColorStop(0, '#E0F2FE');
            grad.addColorStop(1, '#38BDF8');
          } else {
            // Warm architectural interior office glow
            grad.addColorStop(0, '#FEF9C3');
            grad.addColorStop(1, '#F59E0B');
          }
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = '#0F1B30';
        }
      } else {
        const grad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        grad.addColorStop(0, seed > 0.48 ? '#E0F2FE' : '#BAE6FD');
        grad.addColorStop(0.5, '#38BDF8');
        grad.addColorStop(1, '#1D4ED8');
        ctx.fillStyle = grad;
      }
      ctx.fillRect(wx, wy, ww, wh);

      // Crisp diagonal sky reflection streak in daylight
      if (!isNight) {
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.14, wy);
        ctx.lineTo(wx + ww * 0.44, wy);
        ctx.lineTo(wx + ww * 0.16, wy + wh);
        ctx.lineTo(wx, wy + wh);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Subtle club accent trim along top cornice
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createClubSignTexture(
  title: string,
  subtitle: string,
  primaryHex: string,
  isNight: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  ctx.fillStyle = isNight ? '#0B1220' : '#18191F';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top & bottom club color bars
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, canvas.width, 16);
  ctx.fillRect(0, canvas.height - 14, canvas.width, 14);

  // Club badge dot on left
  ctx.fillStyle = primaryHex;
  ctx.beginPath();
  ctx.arc(64, canvas.height / 2, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 32px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'FC', 64, canvas.height / 2 + 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px Inter, system-ui, sans-serif';
  ctx.fillText(title.toUpperCase().slice(0, 20), 122, 68);

  ctx.fillStyle = isNight ? '#FDE047' : '#CBD5E1';
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle.toUpperCase().slice(0, 32), 124, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHqTickerTexture(
  clubName: string,
  valuationLabel: string,
  revenueLabel: string,
  isPublic: boolean,
  primaryHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(1.6, 1);
    return tex;
  }

  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, 1024, 80);
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 1024, 6);
  ctx.fillRect(0, 74, 1024, 6);

  const text = `${clubName.toUpperCase()} HQ  ◆  VALUATION ${valuationLabel}  ◆  EST. REV ${revenueLabel}  ◆  ${
    isPublic ? 'PUBLIC PLC LISTED' : 'COMMERCIAL CAMPUS'
  }  ◆  `;
  ctx.fillStyle = '#FACC15';
  ctx.font = '800 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 16, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1.6, 1);
  tex.needsUpdate = true;
  return tex;
}

const PERSON_HAIR_PALETTE = RETRO_PLAYER_STYLE.hairPalette;

function createRetroFootballTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = RETRO_PLAYER_STYLE.outlineColor;
  const cell = 16;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      if ((row + col) % 2 === 0) {
        ctx.fillRect(col * cell + 2, row * cell + 2, cell - 4, cell - 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function buildArticulatedPerson(
  jerseyHex: string,
  shortsHex: string,
  skinHex: string,
  scale: number,
  gradientMap: THREE.DataTexture,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  opts?: {
    isGoalkeeper?: boolean;
    isCoach?: boolean;
    isCasual?: boolean;
    sockHex?: string;
    hairHex?: string;
  }
): ArticulatedPerson {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const isGk = Boolean(opts?.isGoalkeeper);
  const isCoach = Boolean(opts?.isCoach);
  const isCasual = Boolean(opts?.isCasual);
  const isFullLength = isCoach || isCasual;

  const jerseyMat = trackMat(new THREE.MeshToonMaterial({ color: jerseyHex, gradientMap }));
  const shortsMat = trackMat(new THREE.MeshToonMaterial({ color: shortsHex, gradientMap }));
  const skinMat = trackMat(new THREE.MeshToonMaterial({ color: skinHex, gradientMap }));
  const hairCol = opts?.hairHex ?? PERSON_HAIR_PALETTE[Math.abs(Math.round((jerseyHex.charCodeAt(1) + skinHex.charCodeAt(2)) % PERSON_HAIR_PALETTE.length))];
  const hairMat = trackMat(new THREE.MeshToonMaterial({ color: hairCol, gradientMap }));
  const bootMat = trackMat(new THREE.MeshToonMaterial({ color: RETRO_PLAYER_STYLE.bootColor, gradientMap }));
  const bootSoleMat = trackMat(new THREE.MeshToonMaterial({ color: RETRO_PLAYER_STYLE.bootSoleColor, gradientMap }));
  const inkOutlineMat = trackMat(new THREE.MeshBasicMaterial({ color: RETRO_PLAYER_STYLE.outlineColor, side: THREE.BackSide }));
  const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: RETRO_PLAYER_STYLE.eyeColor }));
  const trimHex = isCoach
    ? '#475569'
    : shortsHex.toLowerCase() === jerseyHex.toLowerCase()
    ? '#F4F1EA'
    : shortsHex;
  const trimMat = trackMat(new THREE.MeshToonMaterial({ color: trimHex, gradientMap }));
  const sockMat = isFullLength
    ? shortsMat
    : trackMat(new THREE.MeshToonMaterial({ color: opts?.sockHex ?? RETRO_PLAYER_STYLE.defaultSockColor, gradientMap }));
  const gloveMat = isGk
    ? trackMat(new THREE.MeshToonMaterial({ color: '#F8FAFC', gradientMap }))
    : skinMat;

  const addOutlinedBox = (
    size: readonly [number, number, number],
    mat: THREE.Material,
    outlineScale: number = RETRO_PLAYER_STYLE.outlineScale
  ) => {
    const geo = trackGeo(new THREE.BoxGeometry(size[0] * scale, size[1] * scale, size[2] * scale));
    const mesh = new THREE.Mesh(geo, mat);
    const hull = new THREE.Mesh(geo, inkOutlineMat);
    hull.scale.setScalar(outlineScale);
    mesh.add(hull);
    return mesh;
  };

  // Ground contact shadow disc
  const shadow = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.36 * scale, 14)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#0F172A', transparent: true, opacity: 0.28, depthWrite: false }))
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Legs (boxy shorts thigh -> exposed skin knee gap -> bright white sock + cuff stripe -> chunky navy boot + sole)
  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff * scale, 0.43 * scale, 0);
    const thigh = addOutlinedBox(RETRO_PLAYER_STYLE.thighSize, shortsMat, 1.12);
    thigh.position.y = -0.055 * scale;
    const knee = addOutlinedBox(RETRO_PLAYER_STYLE.kneeSize, isFullLength ? shortsMat : skinMat, 1.10);
    knee.position.y = -0.145 * scale;
    const shin = addOutlinedBox(RETRO_PLAYER_STYLE.shinSize, sockMat, 1.12);
    shin.position.y = -0.268 * scale;
    const boot = addOutlinedBox(RETRO_PLAYER_STYLE.bootSize, bootMat, 1.11);
    boot.position.set(0, -0.375 * scale, 0.044 * scale);
    const sole = new THREE.Mesh(
      trackGeo(
        new THREE.BoxGeometry(
          RETRO_PLAYER_STYLE.bootSoleSize[0] * scale,
          RETRO_PLAYER_STYLE.bootSoleSize[1] * scale,
          RETRO_PLAYER_STYLE.bootSoleSize[2] * scale
        )
      ),
      bootSoleMat
    );
    sole.position.set(0, -0.422 * scale, 0.044 * scale);
    pivot.add(thigh, knee, shin, boot, sole);
    if (!isFullLength) {
      const cuff = new THREE.Mesh(
        trackGeo(
          new THREE.BoxGeometry(
            RETRO_PLAYER_STYLE.sockCuffSize[0] * scale,
            RETRO_PLAYER_STYLE.sockCuffSize[1] * scale,
            RETRO_PLAYER_STYLE.sockCuffSize[2] * scale
          )
        ),
        trimMat
      );
      cuff.position.y = -0.195 * scale;
      pivot.add(cuff);
    }
    bodyPivot.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-0.112);
  const rightLeg = makeLeg(0.112);

  // Boxy Retro Shorts + Waistband + Flat-Faced Jersey Torso + Contrast Collar + Neck
  const shorts = addOutlinedBox(RETRO_PLAYER_STYLE.shortsSize, shortsMat, 1.09);
  shorts.position.y = 0.50 * scale;

  const waist = new THREE.Mesh(
    trackGeo(
      new THREE.BoxGeometry(
        RETRO_PLAYER_STYLE.waistBandSize[0] * scale,
        RETRO_PLAYER_STYLE.waistBandSize[1] * scale,
        RETRO_PLAYER_STYLE.waistBandSize[2] * scale
      )
    ),
    trimMat
  );
  waist.position.y = 0.605 * scale;

  const torso = addOutlinedBox(RETRO_PLAYER_STYLE.torsoSize, jerseyMat, 1.09);
  torso.position.y = 0.815 * scale;

  const collar = new THREE.Mesh(
    trackGeo(
      new THREE.BoxGeometry(
        RETRO_PLAYER_STYLE.collarSize[0] * scale,
        RETRO_PLAYER_STYLE.collarSize[1] * scale,
        RETRO_PLAYER_STYLE.collarSize[2] * scale
      )
    ),
    trimMat
  );
  collar.position.set(0, 1.022 * scale, 0.015 * scale);

  const neck = addOutlinedBox(RETRO_PLAYER_STYLE.neckSize, skinMat, 1.08);
  neck.position.y = 1.055 * scale;

  // Articulated Blocky Arms (short sleeve + contrast cuff + skin forearm + square hand / oversized GK glove)
  const makeArm = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff * scale, 0.985 * scale, 0);
    const shoulder = addOutlinedBox(RETRO_PLAYER_STYLE.shoulderSize, jerseyMat, 1.11);
    const upper = addOutlinedBox(RETRO_PLAYER_STYLE.sleeveUpperSize, jerseyMat, 1.11);
    upper.position.y = -0.068 * scale;
    const cuff = new THREE.Mesh(
      trackGeo(
        new THREE.BoxGeometry(
          RETRO_PLAYER_STYLE.sleeveCuffSize[0] * scale,
          RETRO_PLAYER_STYLE.sleeveCuffSize[1] * scale,
          RETRO_PLAYER_STYLE.sleeveCuffSize[2] * scale
        )
      ),
      trimMat
    );
    cuff.position.y = -0.125 * scale;
    const forearm = addOutlinedBox(RETRO_PLAYER_STYLE.forearmSize, isGk || isFullLength ? jerseyMat : skinMat, 1.11);
    forearm.position.y = -0.205 * scale;
    const hand = addOutlinedBox(RETRO_PLAYER_STYLE.handSize, gloveMat, 1.12);
    hand.position.y = -0.305 * scale;
    if (isGk) {
      hand.scale.set(1.42, 1.48, 1.12);
    }
    pivot.add(shoulder, upper, cuff, forearm, hand);
    bodyPivot.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-0.278);
  const rightArm = makeArm(0.278);

  // Oversized Blocky Head + Wide Stepped Curly Hair Crown + Back Nape + Brow Fringe + Pixel Eyes
  const head = addOutlinedBox(RETRO_PLAYER_STYLE.headSize, skinMat, 1.09);
  head.position.y = 1.215 * scale;

  const hairCrown = addOutlinedBox(RETRO_PLAYER_STYLE.hairCrownSize, hairMat, 1.09);
  hairCrown.position.set(0, 1.375 * scale, -0.015 * scale);

  const hairBack = addOutlinedBox(RETRO_PLAYER_STYLE.hairBackSize, hairMat, 1.09);
  hairBack.position.set(0, 1.245 * scale, -0.122 * scale);

  const hairFringe = new THREE.Mesh(
    trackGeo(
      new THREE.BoxGeometry(
        RETRO_PLAYER_STYLE.hairFringeSize[0] * scale,
        RETRO_PLAYER_STYLE.hairFringeSize[1] * scale,
        RETRO_PLAYER_STYLE.hairFringeSize[2] * scale
      )
    ),
    hairMat
  );
  hairFringe.position.set(0, 1.33 * scale, 0.132 * scale);

  const eyeGeo = trackGeo(
    new THREE.BoxGeometry(
      RETRO_PLAYER_STYLE.eyeSize[0] * scale,
      RETRO_PLAYER_STYLE.eyeSize[1] * scale,
      RETRO_PLAYER_STYLE.eyeSize[2] * scale
    )
  );
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.072 * scale, 1.215 * scale, 0.156 * scale);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.072 * scale, 1.215 * scale, 0.156 * scale);

  bodyPivot.add(shorts, waist, torso, collar, neck, head, hairCrown, hairBack, hairFringe, leftEye, rightEye);

  return { group, leftLeg, rightLeg, leftArm, rightArm, bodyPivot };
}

function addInstancedTreeGrove(
  scene: THREE.Scene,
  positions: Array<{ x: number; z: number; scale: number; isPine?: boolean }>,
  gradientMap: THREE.DataTexture,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
) {
  if (positions.length === 0) return;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 1.35, 6));
  const trunkMat = trackMat(new THREE.MeshToonMaterial({ color: '#6B4423', gradientMap }));
  const canopyGeo = trackGeo(new THREE.DodecahedronGeometry(1.15, 0));
  const canopyMat = trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap }));

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, positions.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const greens = ['#3F563B', '#4B6342', '#576E48', '#334832'];

  positions.forEach((p, idx) => {
    dummy.position.set(p.x, 0.65 * p.scale, p.z);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.set(p.scale, p.scale, p.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, (p.isPine ? 2.05 : 1.92) * p.scale, p.z);
    dummy.scale.set(p.scale * (p.isPine ? 0.88 : 1.08), p.scale * (p.isPine ? 1.38 : 1.05), p.scale * (p.isPine ? 0.88 : 1.08));
    dummy.updateMatrix();
    canopies.setMatrixAt(idx, dummy.matrix);

    col.set(greens[idx % greens.length]);
    canopies.setColorAt(idx, col);
  });

  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  scene.add(trunks, canopies);
}

/**
 * ============================================================================
 * 1. SQUAD 3D TRAINING PITCH COMPLEX BUILDER
 * ============================================================================
 */
export function buildTrainingPitchWebGLScene(
  scene: THREE.Scene,
  config: CampusTrainingWebGLConfig
): CampusWebGLSceneRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const gradientMap = trackTex(createToonGradientTexture());
  const clubColors = getClubCampusColors(config.club);
  const primaryHex = weatherUsm98Pigment(safeHex(clubColors.primary, '#1D4ED8'), 0.34, 0.08);
  const secondaryHex = weatherUsm98Pigment(safeHex(clubColors.secondary, '#F8FAFC'), 0.3, 0.08);

  const makeToon = (color: string, extra?: THREE.MeshToonMaterialParameters) =>
    trackMat(new THREE.MeshToonMaterial({ color, gradientMap, ...extra }));

  // 1. Lights (matched USM98 warm overcast daylight rig)
  const ambientLight = new THREE.AmbientLight(USM98_PALETTE.dayAmbient, 0.58);
  const hemiLight = new THREE.HemisphereLight(USM98_PALETTE.dayHemiSky, USM98_PALETTE.dayHemiGround, 0.54);
  const sunLight = new THREE.DirectionalLight(USM98_PALETTE.daySun, 1.38);
  sunLight.position.set(22, 34, 18);
  const rimLight = new THREE.DirectionalLight(USM98_PALETTE.dayRim, 0.42);
  rimLight.position.set(-24, 16, -20);
  scene.add(ambientLight, hemiLight, sunLight, rimLight);

  // 2. Ground Park Apron + Training Complex Perimeter (USM98 natural mowed turf & weathered tarmac)
  const tpTurfCanvas = createUsm98TurfCanvas((config.club.id || 11) + 3);
  let tpTurfTex: THREE.CanvasTexture | null = null;
  if (tpTurfCanvas) {
    tpTurfTex = trackTex(new THREE.CanvasTexture(tpTurfCanvas));
    tpTurfTex.colorSpace = THREE.SRGBColorSpace;
    tpTurfTex.wrapS = THREE.RepeatWrapping;
    tpTurfTex.wrapT = THREE.RepeatWrapping;
    tpTurfTex.repeat.set(12, 12);
    tpTurfTex.anisotropy = 4;
  }
  const groundMat = makeToon(
    USM98_PALETTE.turfLawn,
    tpTurfTex ? { map: tpTurfTex } : undefined
  );
  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(140, 140)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  scene.add(ground);

  // Weathered tarmac service walkway & apron around north pavilion & touchline
  const tpTarmacCanvas = createUsm98TarmacCanvas((config.club.id || 11) + 9);
  let tpTarmacTex: THREE.CanvasTexture | null = null;
  if (tpTarmacCanvas) {
    tpTarmacTex = trackTex(new THREE.CanvasTexture(tpTarmacCanvas));
    tpTarmacTex.colorSpace = THREE.SRGBColorSpace;
    tpTarmacTex.wrapS = THREE.RepeatWrapping;
    tpTarmacTex.wrapT = THREE.RepeatWrapping;
    tpTarmacTex.repeat.set(6, 2);
    tpTarmacTex.anisotropy = 4;
  }
  const pathMat = makeToon(
    USM98_PALETTE.limestonePlaza,
    tpTarmacTex ? { map: tpTarmacTex } : undefined
  );
  const northWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 0.08, 7.5)), pathMat);
  northWalk.position.set(0, 0.0, -13.6);
  scene.add(northWalk);

  // Low USM98 red-brick perimeter wall with stone coping along south touchline & east/west edges
  const tpWallBrickMat = makeToon(USM98_PALETTE.brickRed);
  const tpWallCopingMat = makeToon(USM98_PALETTE.curbStone);
  const lowWallDefs: Array<[number, number, number, number]> = [
    [-11.8, 11.4, 12.6, 0.42],
    [11.8, 11.4, 12.6, 0.42],
    [-18.2, -1.2, 0.42, 25.4],
    [18.2, -1.2, 0.42, 25.4],
  ];
  for (const [wx, wz, ww, wd] of lowWallDefs) {
    const wBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, 0.68, wd)), tpWallBrickMat);
    wBody.position.set(wx, 0.34, wz);
    const wCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww + 0.12, 0.12, wd + 0.12)), tpWallCopingMat);
    wCap.position.set(wx, 0.72, wz);
    scene.add(wBody, wCap);
  }

  // 3. Striped Training Pitch
  const pitchW = 28;
  const pitchD = 17.5;
  const pitchTex = trackTex(createTrainingPitchTexture(config.club, config.pitchDesignId));
  const pitchMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(pitchW, pitchD)),
    trackMat(new THREE.MeshBasicMaterial({ map: pitchTex, fog: false }))
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.02;
  scene.add(pitchMesh);

  // 4. Club-Colored Touchline Perimeter Boards (North & South)
  const boardTex = trackTex(
    createTouchlineBoardTexture(config.club.name, primaryHex, secondaryHex, config.activeTactic)
  );
  const boardMat = trackMat(new THREE.MeshBasicMaterial({ map: boardTex }));
  const northBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 0.72, 0.18)), boardMat);
  northBoard.position.set(0, 0.36, -(pitchD / 2 + 0.55));
  scene.add(northBoard);

  // 5. 3D White Goalposts & Translucent Nets (West & East ends)
  const postMat = makeToon('#F8FAFC');
  const netMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.26,
      wireframe: true,
    })
  );
  const addGoal = (signX: number) => {
    const g = new THREE.Group();
    const gx = signX * (pitchW / 2 - 1.55);
    const goalH = 1.62;
    const goalW = 4.2;
    const goalD = 1.25;
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, goalH, 8));
    const barGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, goalW, 8));
    const p1 = new THREE.Mesh(postGeo, postMat);
    p1.position.set(0, goalH / 2, -goalW / 2);
    const p2 = new THREE.Mesh(postGeo, postMat);
    p2.position.set(0, goalH / 2, goalW / 2);
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, goalH, 0);
    const netBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(goalD, goalH, goalW)), netMat);
    netBox.position.set(signX * (goalD / 2), goalH / 2, 0);
    g.add(p1, p2, bar, netBox);
    g.position.set(gx, 0.02, 0);
    scene.add(g);
  };
  addGoal(-1);
  addGoal(1);

  // Ball-stop netting fences behind both goals
  const fencePostMat = makeToon('#475569');
  const fenceMeshMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#334155',
      transparent: true,
      opacity: 0.2,
      wireframe: true,
    })
  );
  [-1, 1].forEach((sx) => {
    const fx = sx * (pitchW / 2 + 1.45);
    const netPanel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 3.6, 14, 4)), fenceMeshMat);
    netPanel.rotation.y = Math.PI / 2;
    netPanel.position.set(fx, 1.85, 0);
    scene.add(netPanel);
    for (let k = -2; k <= 2; k++) {
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 3.8, 6)), fencePostMat);
      pole.position.set(fx, 1.9, k * 3.5);
      scene.add(pole);
    }
  });

  // 6. USM98 Architectural Clubhouse Training Pavilion (brick walls + North-Star standing-seam metal roof!)
  const pavilionGroup = new THREE.Group();
  pavilionGroup.position.set(0, 0, -14.2);

  const brickCanvas = createUsm98BrickCanvas(USM98_PALETTE.brickRed, (config.club.id || 11) + 4);
  let brickTex: THREE.CanvasTexture | null = null;
  if (brickCanvas) {
    brickTex = trackTex(new THREE.CanvasTexture(brickCanvas));
    brickTex.colorSpace = THREE.SRGBColorSpace;
    brickTex.wrapS = THREE.RepeatWrapping;
    brickTex.wrapT = THREE.RepeatWrapping;
    brickTex.repeat.set(3, 1);
  }
  const tpRoofCanvases = createStandingSeamRoofCanvases((config.club.id || 11) * 5);
  let tpRoofAlbedo: THREE.CanvasTexture | null = null;
  let tpRoofBump: THREE.CanvasTexture | null = null;
  if (tpRoofCanvases) {
    tpRoofAlbedo = trackTex(new THREE.CanvasTexture(tpRoofCanvases.albedo));
    tpRoofAlbedo.colorSpace = THREE.SRGBColorSpace;
    tpRoofAlbedo.wrapS = THREE.RepeatWrapping;
    tpRoofAlbedo.wrapT = THREE.ClampToEdgeWrapping;
    tpRoofAlbedo.repeat.set(3, 1);
    tpRoofAlbedo.anisotropy = 4;

    tpRoofBump = trackTex(new THREE.CanvasTexture(tpRoofCanvases.bump));
    tpRoofBump.wrapS = THREE.RepeatWrapping;
    tpRoofBump.wrapT = THREE.ClampToEdgeWrapping;
    tpRoofBump.repeat.set(3, 1);
  }
  const pavilionRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: tpRoofAlbedo || undefined,
      bumpMap: tpRoofBump || undefined,
      bumpScale: tpRoofBump ? 0.12 : 0,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveIntensity: 0.08,
      roughness: 0.6,
      metalness: 0.06,
    })
  );
  const concreteMat = makeToon(
    brickTex ? '#FFFFFF' : USM98_PALETTE.stuccoCream,
    brickTex ? { map: brickTex } : undefined
  );
  const stuccoTrimMat = makeToon(USM98_PALETTE.stuccoCream);
  const darkTrimMat = makeToon(USM98_PALETTE.slateTrim);
  const accentMat = makeToon(primaryHex);
  const dayGlassTex = trackTex(createFacadeWindowTexture(false, primaryHex, 6, 2));
  const nightGlassTex = trackTex(createFacadeWindowTexture(true, primaryHex, 6, 2));
  const pavilionGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: dayGlassTex,
      emissiveMap: null,
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.28,
      metalness: 0.12,
    })
  );

  // Central Training Hall with pitched standing-seam corrugated roof, fascia & transverse portal bay ribs
  const hallW = 13.5 + Math.min(4, config.academyLevel * 0.8);
  const hallH = 3.2 + (config.academyLevel >= 3 ? 1.1 : 0);
  const hallBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hallW, hallH, 4.4)), concreteMat);
  hallBody.position.set(0, hallH / 2, 0);
  const hallBaseTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hallW + 0.18, 0.36, 4.58)), stuccoTrimMat);
  hallBaseTrim.position.set(0, 0.18, 0);
  const hallGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(hallW - 1.2, hallH - 0.8)), pavilionGlassMat);
  hallGlass.position.set(0, hallH / 2 - 0.05, 2.22);
  const hallRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hallW + 1.15, 0.32, 5.7)), pavilionRoofMat);
  hallRoof.position.set(0, hallH + 0.38, 0.2);
  hallRoof.rotation.x = 0.095;
  const hallFascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hallW + 1.2, 0.34, 0.24)), makeToon(USM98_PALETTE.roofFascia));
  hallFascia.position.set(0, hallH + 0.14, 2.95);
  const hallRidge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hallW + 1.2, 0.36, 0.28)), makeToon(USM98_PALETTE.roofRidge));
  hallRidge.position.set(0, hallH + 0.66, -2.55);
  const hallStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hallW + 1.16, 0.18, 0.2)), accentMat);
  hallStripe.position.set(0, hallH - 0.06, 2.96);
  pavilionGroup.add(hallBody, hallBaseTrim, hallGlass, hallRoof, hallFascia, hallRidge, hallStripe);

  // Raised transverse standing-seam bay ribs across the pavilion roof
  const ribCount = 8;
  for (let b = 0; b <= ribCount; b++) {
    const rx = -(hallW + 1.0) / 2 + (b / ribCount) * (hallW + 1.0);
    const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.12, 5.72)), makeToon(USM98_PALETTE.roofRib));
    rib.position.set(rx, hallH + 0.56, 0.2);
    rib.rotation.x = 0.095;
    pavilionGroup.add(rib);
  }

  // Club Signboard anchored cleanly atop Pavilion fascia with steel mounting struts
  const daySignTex = trackTex(
    createClubSignTexture(config.club.name, `TRAINING COMPLEX · AC LV.${config.academyLevel}`, primaryHex, false)
  );
  const nightSignTex = trackTex(
    createClubSignTexture(config.club.name, `TRAINING COMPLEX · AC LV.${config.academyLevel}`, primaryHex, true)
  );
  const signMat = trackMat(new THREE.MeshBasicMaterial({ map: daySignTex }));
  const signMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.3, 0.24)), signMat);
  signMesh.position.set(0, hallH + 1.25, 2.38);
  [-2.4, 2.4].forEach((sx) => {
    const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.9, 0.14)), darkTrimMat);
    strut.position.set(sx, hallH + 0.72, 2.36);
    pavilionGroup.add(strut);
  });
  pavilionGroup.add(signMesh);

  // Classic USM98 terracotta shingle roof texture for flanking Medical & Youth Academy wings
  const shingleCanvas = createUsm98ShingleRoofCanvas(USM98_PALETTE.terracottaRoof, 12);
  let shingleTex: THREE.CanvasTexture | null = null;
  if (shingleCanvas) {
    shingleTex = trackTex(new THREE.CanvasTexture(shingleCanvas));
    shingleTex.colorSpace = THREE.SRGBColorSpace;
    shingleTex.wrapS = THREE.RepeatWrapping;
    shingleTex.wrapT = THREE.RepeatWrapping;
    shingleTex.repeat.set(2, 1);
  }
  const wingRoofMat = makeToon(
    shingleTex ? '#FFFFFF' : USM98_PALETTE.slateRoof,
    shingleTex ? { map: shingleTex } : undefined
  );

  // Medical & Sports Science Wing (right wing, grows with medicalLevel)
  if (config.medicalLevel >= 1) {
    const medW = 5.4 + Math.min(2.6, config.medicalLevel * 0.45);
    const medBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(medW, 2.6, 3.8)), concreteMat);
    medBody.position.set(hallW / 2 + medW / 2 + 0.4, 1.3, 0.2);
    const medGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(medW - 0.9, 1.7)), pavilionGlassMat);
    medGlass.position.set(hallW / 2 + medW / 2 + 0.4, 1.3, 2.12);
    const medCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(medW + 0.55, 0.28, 4.35)), wingRoofMat);
    medCap.position.set(hallW / 2 + medW / 2 + 0.4, 2.76, 0.2);
    medCap.rotation.x = 0.06;
    const medTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(medW + 0.58, 0.14, 0.18)), makeToon('#2563EB'));
    medTrim.position.set(hallW / 2 + medW / 2 + 0.4, 2.58, 2.34);
    pavilionGroup.add(medBody, medGlass, medCap, medTrim);
  }

  // Youth Academy Wing (left wing, appears at academyLevel >= 2)
  if (config.academyLevel >= 2) {
    const acW = 5.2 + Math.min(2.6, config.academyLevel * 0.4);
    const acBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(acW, 2.7, 3.8)), concreteMat);
    acBody.position.set(-(hallW / 2 + acW / 2 + 0.4), 1.35, 0.2);
    const acGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(acW - 0.9, 1.7)), pavilionGlassMat);
    acGlass.position.set(-(hallW / 2 + acW / 2 + 0.4), 1.35, 2.12);
    const acCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(acW + 0.55, 0.28, 4.35)), wingRoofMat);
    acCap.position.set(-(hallW / 2 + acW / 2 + 0.4), 2.86, 0.2);
    acCap.rotation.x = 0.06;
    const acTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(acW + 0.58, 0.14, 0.18)), accentMat);
    acTrim.position.set(-(hallW / 2 + acW / 2 + 0.4), 2.68, 2.34);
    pavilionGroup.add(acBody, acGlass, acCap, acTrim);
  }
  scene.add(pavilionGroup);

  // 7. USM98 Dugout Shelter with Striped Awning + Tactical Analysis Camera Tower
  const dgAwningCanvas = createUsm98AwningCanvas(primaryHex, USM98_PALETTE.awningCream);
  let dgAwningTex: THREE.CanvasTexture | null = null;
  if (dgAwningCanvas) {
    dgAwningTex = trackTex(new THREE.CanvasTexture(dgAwningCanvas));
    dgAwningTex.colorSpace = THREE.SRGBColorSpace;
  }
  const dugout = new THREE.Group();
  const dgBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 1.4, 0.14)), darkTrimMat);
  dgBack.position.set(0, 0.7, -0.55);
  const dgRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.65, 0.14, 1.35)),
    dgAwningTex ? makeToon('#FFFFFF', { map: dgAwningTex }) : accentMat
  );
  dgRoof.position.set(0, 1.44, 0);
  dgRoof.rotation.x = 0.08;
  const dgBench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.34, 0.45)), makeToon(USM98_PALETTE.woodOak));
  dgBench.position.set(0, 0.24, -0.2);
  dugout.add(dgBack, dgRoof, dgBench);
  dugout.position.set(-5.8, 0, -(pitchD / 2 + 1.55));
  scene.add(dugout);

  // Tactical Camera Scaffolding Tower (South midfield edge)
  const tower = new THREE.Group();
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6));
  [
    [-0.55, -0.55],
    [0.55, -0.55],
    [-0.55, 0.55],
    [0.55, 0.55],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, fencePostMat);
    leg.position.set(lx, 2.2, lz);
    tower.add(leg);
  });
  const plat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.18, 1.5)), darkTrimMat);
  plat.position.y = 4.45;
  const camBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.62)), accentMat);
  camBody.position.set(0, 5.1, -0.2);
  tower.add(plat, camBody);
  tower.position.set(0, 0, pitchD / 2 + 2.2);
  scene.add(tower);

  // 8. Four Corner Training Floodlight Masts
  const floodGlowMats: THREE.MeshBasicMaterial[] = [];
  const pylonCoords = [
    [-15.4, -10.2],
    [15.4, -10.2],
    [-15.4, 10.2],
    [15.4, 10.2],
  ];
  pylonCoords.forEach(([px, pz]) => {
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 9.8, 7)), makeToon('#94A3B8'));
    mast.position.set(px, 4.9, pz);
    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.72, 0.34)), darkTrimMat);
    head.position.set(px, 9.9, pz);
    head.lookAt(0, 0, 0);
    const glowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#E2E8F0' }));
    floodGlowMats.push(glowMat);
    const lamp = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.56, 0.52)), glowMat);
    lamp.position.set(0, 0, 0.19);
    head.add(lamp);
    scene.add(mast, head);
  });

  // 9. Agility Cones (South-West Sprint Lane)
  const coneGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.36, 7));
  const coneMat = makeToon('#F97316');
  for (let i = 0; i < 6; i++) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(-10.5 + i * 2.1, 0.18, 5.6 + (i % 2 === 0 ? -0.45 : 0.45));
    scene.add(cone);
  }

  // 10. Perimeter Tree Grove
  const trees: Array<{ x: number; z: number; scale: number; isPine?: boolean }> = [];
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const rx = 21.5 + (i % 3) * 2.8;
    const rz = 16.5 + ((i + 1) % 3) * 2.4;
    const tx = Math.cos(angle) * rx;
    const tz = Math.sin(angle) * rz;
    // Keep front camera sightline & pavilion frontage clear
    if (tz < -10.5 && Math.abs(tx) < 14.5) continue;
    if (tz > 12.5 && Math.abs(tx) < 9.5) continue;
    trees.push({ x: tx, z: tz, scale: 0.9 + (i % 4) * 0.22, isPine: i % 2 === 0 });
  }
  addInstancedTreeGrove(scene, trees, gradientMap, trackGeo, trackMat);

  // 11. Live Animated 3D Squad Training Drills (Driven by Active Tactical Philosophy!)
  const tacticProfile = resolveTacticalPhilosophyProfile(config.activeTactic);
  const playerScale = 0.96;
  const rondoCenter = new THREE.Vector3(-4.0, 0.02, -0.4);
  const rondoRadius =
    tacticProfile.key === 'tiki_taka'
      ? 2.45
      : tacticProfile.key === 'gegenpress'
      ? 2.85
      : tacticProfile.key === 'low_block'
      ? 3.1
      : 3.25;

  // Philosophy-tinted tactical training grid / drill ring on the grass (offset with polygonOffset)
  const drillZoneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: tacticProfile.accentHex,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 0,
      polygonOffsetUnits: -1,
    })
  );
  const drillRingMesh = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(rondoRadius - 0.16, rondoRadius + 0.16, 28)),
    drillZoneMat
  );
  drillRingMesh.rotation.x = -Math.PI / 2;
  drillRingMesh.position.set(rondoCenter.x, 0.042, rondoCenter.z);
  scene.add(drillRingMesh);

  // Philosophy-specific training apparatus (Counter sprint gates OR Low-Block defensive mannequins)
  if (tacticProfile.key === 'direct_counter' || tacticProfile.key === 'gegenpress') {
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.55, 6));
    const poleMat = makeToon(tacticProfile.accentHex);
    [-6.5, -1.5, 3.5].forEach((gx) => {
      [-1.1, 1.1].forEach((gz) => {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(gx, 0.78, 5.2 + gz);
        scene.add(pole);
      });
    });
  } else if (tacticProfile.key === 'low_block') {
    // 3 Compact defensive wall training mannequins in front of the West goal
    const dummyGeo = trackGeo(new THREE.BoxGeometry(0.46, 1.5, 0.22));
    const dummyMat = makeToon('#94A3B8');
    [-1.4, 0, 1.4].forEach((dz) => {
      const m = new THREE.Mesh(dummyGeo, dummyMat);
      m.position.set(-9.2, 0.76, dz);
      scene.add(m);
    });
  }

  // Group A: 6 Passing/Positional Drill Players (Club Kit) + 1..3 Pressers (Neon Yellow Bibs)
  const rondoRing: ArticulatedPerson[] = [];
  for (let i = 0; i < 6; i++) {
    const p = buildArticulatedPerson(
      primaryHex,
      secondaryHex,
      SKIN_TONES[i % SKIN_TONES.length],
      playerScale,
      gradientMap,
      trackGeo,
      trackMat
    );
    const ang = (i / 6) * Math.PI * 2;
    p.group.position.set(
      rondoCenter.x + Math.cos(ang) * rondoRadius,
      0.02,
      rondoCenter.z + Math.sin(ang) * rondoRadius
    );
    p.group.rotation.y = Math.atan2(rondoCenter.x - p.group.position.x, rondoCenter.z - p.group.position.z);
    scene.add(p.group);
    rondoRing.push(p);
  }
  const presserCount = tacticProfile.pressersCount;
  const rondoPressers: ArticulatedPerson[] = [];
  for (let i = 0; i < presserCount; i++) {
    const p = buildArticulatedPerson(
      '#BEF264',
      '#0F172A',
      SKIN_TONES[(i + 2) % SKIN_TONES.length],
      playerScale,
      gradientMap,
      trackGeo,
      trackMat
    );
    scene.add(p.group);
    rondoPressers.push(p);
  }

  // Group B: 3 Touchline Shuttle Sprinters
  const sprinters: ArticulatedPerson[] = [];
  for (let i = 0; i < 3; i++) {
    const p = buildArticulatedPerson(
      i === 1 ? '#38BDF8' : primaryHex,
      '#0F172A',
      SKIN_TONES[(i + 1) % SKIN_TONES.length],
      playerScale,
      gradientMap,
      trackGeo,
      trackMat
    );
    scene.add(p.group);
    sprinters.push(p);
  }

  // Group C: East Penalty Box Finishing Drill (Striker + Coach + Diving Goalkeeper!)
  const striker = buildArticulatedPerson(primaryHex, secondaryHex, SKIN_TONES[0], playerScale, gradientMap, trackGeo, trackMat, { hairHex: '#4A3121' });
  const coach = buildArticulatedPerson('#18191F', '#18191F', SKIN_TONES[1], playerScale, gradientMap, trackGeo, trackMat, { isCoach: true, hairHex: '#334155' });
  const goalkeeper = buildArticulatedPerson('#FACC15', '#111827', SKIN_TONES[3], playerScale, gradientMap, trackGeo, trackMat, { isGoalkeeper: true, sockHex: '#111827', hairHex: '#1E293B' });
  coach.group.position.set(5.4, 0.02, -4.4);
  coach.group.rotation.y = Math.PI * 0.25;
  scene.add(striker.group, coach.group, goalkeeper.group);

  // Group D: Youth Academy Incubator Prospects (distinct Cyan Academy Bibs, scaling with youthCount!)
  const youthTotal = Math.min(5, Math.max(0, Math.round(config.youthCount ?? 0)));
  const youthPlayers: Array<{ person: ArticulatedPerson; baseX: number; baseZ: number; phase: number }> = [];
  for (let i = 0; i < youthTotal; i++) {
    const yp = buildArticulatedPerson(
      '#38BDF8',
      '#0F172A',
      SKIN_TONES[(i + 1) % SKIN_TONES.length],
      0.82,
      gradientMap,
      trackGeo,
      trackMat
    );
    const bx = -10.8 + (i % 3) * 1.9;
    const bz = -6.2 + Math.floor(i / 3) * 1.65;
    yp.group.position.set(bx, 0.02, bz);
    scene.add(yp.group);
    youthPlayers.push({ person: yp, baseX: bx, baseZ: bz, phase: i * 1.3 });
  }

  // Group E: Medical Wing Rehab Joggers (distinct Orange Medical Recovery Vests when active injuries exist)
  const rehabTotal = Math.min(3, Math.max(0, Math.round(config.activeInjuryCount ?? 0)));
  const rehabJoggers: Array<{ person: ArticulatedPerson; laneZ: number; phase: number }> = [];
  for (let i = 0; i < rehabTotal; i++) {
    const rp = buildArticulatedPerson(
      '#FB923C',
      '#1E293B',
      SKIN_TONES[(i + 3) % SKIN_TONES.length],
      0.92,
      gradientMap,
      trackGeo,
      trackMat
    );
    scene.add(rp.group);
    rehabJoggers.push({ person: rp, laneZ: -9.8 + i * 0.65, phase: i * 1.9 });
  }

  // Group F: Tier 1 Open-Session Fans + Optional Training Complex L1/L2 Expansions
  const tcUpgrades = normalizeCampusUpgrades(config.campusUpgrades);
  const tcLevel = tcUpgrades.trainingComplex;

  if (tcLevel >= 1) {
    // L1: Second Floodlit Mini-Pitch & Rebound Board on the West Apron
    const miniGroup = new THREE.Group();
    const miniTurf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.6, 0.08, 12.6)),
      makeToon('#16A34A')
    );
    const miniLineMat = makeToon('#F8FAFC');
    const borderN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.0, 0.09, 0.14)), miniLineMat);
    borderN.position.set(0, 0.01, -5.8);
    const borderS = borderN.clone();
    borderS.position.z = 5.8;
    const borderW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.09, 11.7)), miniLineMat);
    borderW.position.set(-3.95, 0.01, 0);
    const borderE = borderW.clone();
    borderE.position.x = 3.95;
    const midLine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.0, 0.09, 0.12)), miniLineMat);
    midLine.position.set(0, 0.01, 0);
    // Miniature goals at both ends
    const miniGoalMat = makeToon('#F8FAFC');
    [-5.9, 5.9].forEach((gz) => {
      const barTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.1, 0.1)), miniGoalMat);
      barTop.position.set(0, 1.0, gz);
      const pL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 1.0, 0.1)), miniGoalMat);
      pL.position.set(-1.3, 0.5, gz);
      const pR = pL.clone();
      pR.position.x = 1.3;
      miniGroup.add(barTop, pL, pR);
    });
    // Twin low LED masts
    [-6.0, 6.0].forEach((lz) => {
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 5.6, 6)), makeToon('#64748B'));
      pole.position.set(-4.5, 2.8, lz);
      const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.36, 0.2)), darkTrimMat);
      lamp.position.set(-4.5, 5.65, lz);
      miniGroup.add(pole, lamp);
    });
    // Club-accent rebound wall
    const rebound = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 1.1, 8.6)), accentMat);
    rebound.position.set(-4.55, 0.55, 0);
    miniGroup.add(miniTurf, borderN, borderS, borderW, borderE, midLine, rebound);
    miniGroup.position.set(-21.2, 0.02, 0.4);
    scene.add(miniGroup);
  }

  if (tcLevel >= 2) {
    // L2: Geodesic Indoor Recovery Dome on the East Apron
    const domeGroup = new THREE.Group();
    const domeBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.45, 4.6, 0.55, 20)), concreteMat);
    domeBase.position.y = 0.27;
    const domeShell = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(4.25, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
      makeToon('#F8FAFC')
    );
    domeShell.position.y = 0.52;
    const domeBand = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(4.26, 0.14, 6, 24)),
      accentMat
    );
    domeBand.rotation.x = Math.PI / 2;
    domeBand.position.y = 0.6;
    const arch1 = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(4.28, 0.08, 6, 20, Math.PI)),
      accentMat
    );
    arch1.position.y = 0.52;
    const arch2 = arch1.clone();
    arch2.rotation.y = Math.PI / 2;
    const domeDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 1.85, 0.5)), darkTrimMat);
    domeDoor.position.set(-3.9, 1.0, 1.2);
    domeDoor.rotation.y = Math.PI / 2;
    domeGroup.add(domeBase, domeShell, domeBand, arch1, arch2, domeDoor);
    domeGroup.position.set(20.6, 0.02, -1.6);
    scene.add(domeGroup);

    // L2: Covered Open-Session Fan Viewing Bleacher Stand (South-East touchline)
    const standGroup = new THREE.Group();
    const stDeck1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.35, 1.2)), makeToon('#CBD5E1'));
    stDeck1.position.set(0, 0.18, 0.4);
    const stDeck2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.68, 1.0)), makeToon('#94A3B8'));
    stDeck2.position.set(0, 0.34, 1.25);
    const stRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.18, 2.55)), accentMat);
    stRoof.position.set(0, 2.85, 0.9);
    stRoof.rotation.x = 0.08;
    [-3.6, 0, 3.6].forEach((px) => {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.8, 0.14)), darkTrimMat);
      post.position.set(px, 1.4, 1.85);
      standGroup.add(post);
    });
    standGroup.add(stDeck1, stDeck2, stRoof);
    standGroup.position.set(6.2, 0.02, pitchD / 2 + 2.55);
    scene.add(standGroup);
  }

  const fanCount = resolvePracticeFieldFanCount(config.club.tier, config.academyLevel, tcLevel);
  const trainingFans: Array<{
    person: ArticulatedPerson;
    baseY: number;
    phase: number;
    holdsScarf: boolean;
    holdsFlag: boolean;
    lookTargetX: number;
    lookTargetZ: number;
    facingYaw: number;
    cheerBias: number;
  }> = [];
  if (fanCount > 0) {
    const railMat = makeToon('#334155');
    const curbMat = makeToon('#E2E8F0');
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.72, 6));
    const barGeo = trackGeo(new THREE.BoxGeometry(7.2, 0.08, 0.08));
    const curbGeo = trackGeo(new THREE.BoxGeometry(7.6, 0.12, 1.35));

    // South-West & South-East low spectator rails (leaving central camera tower at x=0 completely clear)
    [-6.6, 6.2].forEach((rx) => {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(rx, 0.02, pitchD / 2 + 1.48);
      scene.add(curb);
      const railBar = new THREE.Mesh(barGeo, railMat);
      railBar.position.set(rx, 0.68, pitchD / 2 + 0.92);
      scene.add(railBar);
      [-3.3, -1.1, 1.1, 3.3].forEach((po) => {
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(rx + po, 0.36, pitchD / 2 + 0.92);
        scene.add(post);
      });
    });

    // Subtle North-East fan standing pad behind the advertising board facing the finishing drill
    const nePad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.1, 1.45)), curbMat);
    nePad.position.set(6.0, 0.02, -(pitchD / 2 + 1.45));
    scene.add(nePad);

    const casualTops = [primaryHex, '#1E293B', secondaryHex === '#FFFFFF' ? '#E2E8F0' : secondaryHex, '#334155', primaryHex, '#475569'];
    const casualTrousers = ['#1E293B', '#334155', '#0F172A', '#3F3F46'];

    // Up to 14 distinct supporter spots clearly visible from all 3 camera angles
    const fanSlots: Array<{ x: number; z: number; yaw: number; lookX: number; lookZ: number }> = [
      // South-West rail watching Rondo & sprint lane
      { x: -9.0, z: pitchD / 2 + 1.48, yaw: Math.PI, lookX: -4.0, lookZ: 0 },
      { x: -7.5, z: pitchD / 2 + 1.56, yaw: Math.PI - 0.18, lookX: -4.0, lookZ: 0 },
      { x: -5.9, z: pitchD / 2 + 1.45, yaw: Math.PI - 0.1, lookX: -3.5, lookZ: 0 },
      { x: -4.3, z: pitchD / 2 + 1.58, yaw: Math.PI + 0.12, lookX: -3.5, lookZ: 0 },
      // South-East rail watching finishing drill
      { x: 3.7, z: pitchD / 2 + 1.48, yaw: Math.PI + 0.28, lookX: 8.8, lookZ: 0 },
      { x: 5.2, z: pitchD / 2 + 1.58, yaw: Math.PI + 0.35, lookX: 9.2, lookZ: 0 },
      { x: 6.7, z: pitchD / 2 + 1.46, yaw: Math.PI + 0.42, lookX: 9.5, lookZ: 0 },
      { x: 8.3, z: pitchD / 2 + 1.54, yaw: Math.PI + 0.52, lookX: 10.2, lookZ: 0 },
      // North-East touchline behind north board peeking over at finishing drill
      { x: 2.8, z: -(pitchD / 2 + 1.42), yaw: 0.2, lookX: 7.5, lookZ: 0 },
      { x: 4.5, z: -(pitchD / 2 + 1.48), yaw: 0.35, lookX: 8.8, lookZ: 0 },
      { x: 6.2, z: -(pitchD / 2 + 1.4), yaw: 0.4, lookX: 9.2, lookZ: 0 },
      { x: 7.9, z: -(pitchD / 2 + 1.48), yaw: 0.25, lookX: 10.0, lookZ: 0 },
      { x: 9.5, z: -(pitchD / 2 + 1.42), yaw: -0.1, lookX: 10.2, lookZ: 0 },
      { x: -3.2, z: pitchD / 2 + 1.72, yaw: Math.PI, lookX: -3.0, lookZ: 0 },
      // Extra 6 Covered Stand seats unlocked at Training Complex Level 2
      { x: 3.1, z: pitchD / 2 + 3.65, yaw: Math.PI + 0.15, lookX: 7.5, lookZ: 0 },
      { x: 4.3, z: pitchD / 2 + 3.65, yaw: Math.PI + 0.18, lookX: 8.2, lookZ: 0 },
      { x: 5.5, z: pitchD / 2 + 3.65, yaw: Math.PI + 0.22, lookX: 8.8, lookZ: 0 },
      { x: 6.7, z: pitchD / 2 + 3.65, yaw: Math.PI + 0.25, lookX: 9.2, lookZ: 0 },
      { x: 7.9, z: pitchD / 2 + 3.65, yaw: Math.PI + 0.28, lookX: 9.5, lookZ: 0 },
      { x: 9.1, z: pitchD / 2 + 3.65, yaw: Math.PI + 0.35, lookX: 9.8, lookZ: 0 },
    ];

    const scarfPrimaryMat = makeToon(primaryHex);
    const scarfSecondaryMat = makeToon(secondaryHex === primaryHex ? '#FACC15' : secondaryHex);
    const capMat = makeToon(primaryHex);
    const pennantMat = makeToon(primaryHex);
    const poleMat = makeToon('#E2E8F0');

    const countToSpawn = Math.min(fanSlots.length, fanCount);
    for (let i = 0; i < countToSpawn; i++) {
      const slot = fanSlots[i];
      const topColor = casualTops[i % casualTops.length];
      const pantColor = casualTrousers[i % casualTrousers.length];
      const scale = 0.88 + (i % 3) * 0.05;
      const fan = buildArticulatedPerson(
        topColor,
        pantColor,
        SKIN_TONES[(i + 1) % SKIN_TONES.length],
        scale,
        gradientMap,
        trackGeo,
        trackMat,
        { isCasual: true, hairHex: PERSON_HAIR_PALETTE[i % PERSON_HAIR_PALETTE.length] }
      );

      // Add supporter scarf draped around the neck for half the fans
      if (i % 2 === 0) {
        const scarf = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.46 * scale, 0.09 * scale, 0.28 * scale)),
          i % 4 === 0 ? scarfPrimaryMat : scarfSecondaryMat
        );
        scarf.position.y = 1.03 * scale;
        fan.bodyPivot.add(scarf);
      }

      // Add club cap on every third fan
      if (i % 3 === 0) {
        const capBrim = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32 * scale, 0.05 * scale, 0.36 * scale)),
          capMat
        );
        capBrim.position.set(0, 1.25 * scale, 0.08 * scale);
        fan.bodyPivot.add(capBrim);
      }

      // 4 fans raise a club scarf or mini pennant overhead to clearly read as open-training supporters
      const holdsScarf = i === 1 || i === 5 || i === 9 || i === 12;
      const holdsFlag = !holdsScarf && (i === 2 || i === 6);
      if (holdsScarf) {
        const banner = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.95 * scale, 0.22 * scale, 0.04 * scale)),
          i % 2 === 1 ? scarfPrimaryMat : scarfSecondaryMat
        );
        banner.position.set(0, 1.52 * scale, 0.04 * scale);
        fan.bodyPivot.add(banner);
        fan.leftArm.rotation.x = -2.4;
        fan.rightArm.rotation.x = -2.4;
      } else if (holdsFlag) {
        const staff = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.05 * scale, 5)),
          poleMat
        );
        // Arm points along local -Y; raising rotation.x near -PI points this straight overhead
        staff.position.set(0, -0.78 * scale, 0);
        const flag = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.46 * scale, 0.28 * scale, 0.03 * scale)),
          pennantMat
        );
        flag.position.set(0.24 * scale, -1.16 * scale, 0);
        fan.rightArm.add(staff, flag);
        fan.rightArm.rotation.x = -2.85;
      }

      fan.group.position.set(slot.x, 0.06, slot.z);
      fan.group.rotation.y = slot.yaw;
      scene.add(fan.group);

      trainingFans.push({
        person: fan,
        baseY: 0.06,
        phase: i * 1.15,
        holdsScarf,
        holdsFlag,
        lookTargetX: slot.lookX,
        lookTargetZ: slot.lookZ,
        facingYaw: slot.yaw,
        cheerBias: i >= 4 ? 1 : 0.45,
      });
    }
  }

  // Two Live Checkered Retro 3D Footballs with Dark Ink Outline (Rondo ball + Finishing drill ball)
  const ballTex = createRetroFootballTexture();
  if (ballTex) trackTex(ballTex);
  const ballGeo = trackGeo(new THREE.SphereGeometry(RETRO_PLAYER_STYLE.ballRadius, 12, 10));
  const ballMat = trackMat(
    new THREE.MeshToonMaterial(
      ballTex
        ? { color: '#FFFFFF', map: ballTex, gradientMap }
        : { color: '#FFFFFF', gradientMap }
    )
  );
  const ballOutlineMat = trackMat(
    new THREE.MeshBasicMaterial({ color: RETRO_PLAYER_STYLE.outlineColor, side: THREE.BackSide })
  );
  const rondoBall = new THREE.Mesh(ballGeo, ballMat);
  const rondoHalo = new THREE.Mesh(ballGeo, ballOutlineMat);
  rondoHalo.scale.setScalar(RETRO_PLAYER_STYLE.ballOutlineScale);
  rondoBall.add(rondoHalo);
  const shotBall = new THREE.Mesh(ballGeo, ballMat);
  const shotHalo = new THREE.Mesh(ballGeo, ballOutlineMat);
  shotHalo.scale.setScalar(RETRO_PLAYER_STYLE.ballOutlineScale);
  shotBall.add(shotHalo);
  scene.add(rondoBall, shotBall);

  // Day/Night updater
  const dayBg = new THREE.Color('#D8E2EA');
  const nightBg = new THREE.Color('#0B1424');
  const updateLightingForTimeOfDay = (targetScene: THREE.Scene, isDaytime: boolean) => {
    targetScene.background = isDaytime ? dayBg : nightBg;
    targetScene.fog = new THREE.Fog(isDaytime ? '#D8E2EA' : '#0B1424', 52, 118);
    ambientLight.intensity = isDaytime ? 0.72 : 0.34;
    hemiLight.intensity = isDaytime ? 0.56 : 0.28;
    sunLight.intensity = isDaytime ? 1.24 : 0.78;
    sunLight.color.set(isDaytime ? USM98_PALETTE.daySun : '#DBEAFE');
    rimLight.intensity = isDaytime ? 0.42 : 0.55;
    groundMat.color.set(isDaytime ? USM98_PALETTE.turfLawn : '#243628');
    pavilionRoofMat.color.set(isDaytime ? '#FFFFFF' : '#B5C4D4');
    pavilionRoofMat.emissiveIntensity = isDaytime ? 0.08 : 0.14;
    pavilionGlassMat.map = isDaytime ? dayGlassTex : nightGlassTex;
    pavilionGlassMat.emissiveMap = isDaytime ? null : nightGlassTex;
    pavilionGlassMat.emissive.set(isDaytime ? '#000000' : '#FFFFFF');
    pavilionGlassMat.emissiveIntensity = isDaytime ? 0 : 0.72;
    pavilionGlassMat.needsUpdate = true;
    signMat.map = isDaytime ? daySignTex : nightSignTex;
    signMat.needsUpdate = true;
    for (const m of floodGlowMats) {
      m.color.set(isDaytime ? '#E2E8F0' : '#FEF08A');
    }
  };

  const animateStride = (p: ArticulatedPerson, phase: number, amp: number) => {
    const s = Math.sin(phase) * amp;
    p.leftLeg.rotation.x = s;
    p.rightLeg.rotation.x = -s;
    p.leftArm.rotation.x = -s * 0.85;
    p.rightArm.rotation.x = s * 0.85;
  };

  const animateFrame = (tSec: number, dt: number) => {
    boardTex.offset.x = (boardTex.offset.x + dt * 0.04) % 1;

    // 1. Passing Rondo / Tactical Philosophy Drill
    const passDuration = Math.max(0.62, 1.12 * tacticProfile.passTempoMult);
    const passIdx = Math.floor(tSec / passDuration);
    const passFrac = (tSec % passDuration) / passDuration;
    const fromIdx = (passIdx * 2) % 6;
    const toIdx = ((passIdx + 1) * 2 + (passIdx % 3 === 0 ? 1 : 0)) % 6;

    // Total Football rotates ring positions smoothly; Tiki-Taka plays rapid flat ground passes
    const ringRotOffset = tacticProfile.key === 'total_football' ? tSec * 0.22 : 0;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + ringRotOffset;
      const p = rondoRing[i];
      p.group.position.set(
        rondoCenter.x + Math.cos(ang) * rondoRadius,
        0.02,
        rondoCenter.z + Math.sin(ang) * rondoRadius
      );
      p.group.rotation.y = Math.atan2(rondoCenter.x - p.group.position.x, rondoCenter.z - p.group.position.z);
    }

    const fromP = rondoRing[fromIdx].group.position;
    const toP = rondoRing[toIdx].group.position;
    const bx = fromP.x + (toP.x - fromP.x) * passFrac;
    const bz = fromP.z + (toP.z - fromP.z) * passFrac;
    const passArc = tacticProfile.key === 'tiki_taka' ? 0.14 : tacticProfile.key === 'direct_counter' ? 0.56 : 0.34;
    const by = 0.24 + Math.sin(passFrac * Math.PI) * passArc;
    rondoBall.position.set(bx, by, bz);

    rondoRing.forEach((p, idx) => {
      animateStride(p, tSec * 4.5 + idx * 1.1, idx === fromIdx && passFrac < 0.25 ? 0.65 : 0.14);
      p.bodyPivot.position.y = Math.abs(Math.sin(tSec * 3.8 + idx)) * 0.06;
    });

    // 1..3 neon-bib pressers chasing the Rondo ball (3-man swarm for Gegenpress!)
    rondoPressers.forEach((p, idx) => {
      const spread = idx === 0 ? 0.56 : idx === 1 ? -0.35 : 0.22;
      const speedMult = tacticProfile.sprintMult;
      const targetX =
        rondoCenter.x +
        (bx - rondoCenter.x) * spread +
        Math.cos(tSec * 1.65 * speedMult + idx * 2.1) * 0.68;
      const targetZ =
        rondoCenter.z +
        (bz - rondoCenter.z) * spread +
        Math.sin(tSec * 1.65 * speedMult + idx * 2.1) * 0.68;
      p.group.position.set(targetX, 0.02, targetZ);
      p.group.rotation.y = Math.atan2(bx - targetX, bz - targetZ);
      animateStride(p, tSec * 9.5 * speedMult + idx * 2, 0.58);
    });

    // 2. Touchline Cone Slalom & Shuttle Sprints (faster explosive bursts in Direct Counter / Gegenpress!)
    const sprintSpeed = 0.34 * tacticProfile.sprintMult;
    sprinters.forEach((p, idx) => {
      const cycle = ((tSec * sprintSpeed + idx * 0.33) % 1);
      const forward = cycle < 0.5;
      const u = forward ? cycle * 2 : (1 - cycle) * 2;
      const sx = -11.2 + u * 12.2;
      const sz = 5.6 + Math.sin(u * Math.PI * 5) * 0.72 + (idx - 1) * 0.95;
      p.group.position.set(sx, 0.02, sz);
      p.group.rotation.y = forward ? Math.PI / 2 : -Math.PI / 2;
      animateStride(p, tSec * 12.0 * tacticProfile.sprintMult + idx * 1.7, 0.72);
    });

    // 2B. Youth Academy Prospects quick footwork drills near Academy Wing
    for (let i = 0; i < youthPlayers.length; i++) {
      const yp = youthPlayers[i];
      const step = Math.sin(tSec * 2.2 + yp.phase) * 0.65;
      yp.person.group.position.set(yp.baseX + step, 0.02, yp.baseZ + Math.cos(tSec * 1.8 + yp.phase) * 0.35);
      yp.person.group.rotation.y = Math.cos(tSec * 2.2 + yp.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      animateStride(yp.person, tSec * 8.2 + yp.phase, 0.44);
    }

    // 2C. Medical Rehab Joggers doing steady recovery laps outside Medical Wing
    for (let i = 0; i < rehabJoggers.length; i++) {
      const rj = rehabJoggers[i];
      const wave = Math.sin(tSec * 0.42 + rj.phase);
      const dir = Math.cos(tSec * 0.42 + rj.phase);
      rj.person.group.position.set(10.2 + wave * 3.1, 0.02, rj.laneZ);
      rj.person.group.rotation.y = dir >= 0 ? Math.PI / 2 : -Math.PI / 2;
      animateStride(rj.person, tSec * 5.2 + rj.phase, 0.32);
    }

    // 3. East Penalty Box Shooting & Goalkeeper Diving Drill
    const shotCycle = (tSec % 3.6) / 3.6;
    const goalX = pitchW / 2 - 1.55;
    if (shotCycle < 0.42) {
      // Striker run-up
      const f = shotCycle / 0.42;
      const sx = 5.0 + f * 3.4;
      const sz = 1.4 - f * 1.1;
      striker.group.position.set(sx, 0.02, sz);
      striker.group.rotation.y = Math.PI / 2;
      animateStride(striker, tSec * 10, 0.65);
      shotBall.position.set(8.6, 0.24, 0.2);
      goalkeeper.group.position.set(goalX - 0.55, 0.02, Math.sin(tSec * 3.5) * 0.45);
      goalkeeper.group.rotation.y = -Math.PI / 2;
      goalkeeper.bodyPivot.rotation.z = 0;
      animateStride(goalkeeper, tSec * 5, 0.16);
    } else if (shotCycle < 0.76) {
      // Ball rockets into corner + GK full-stretch dive!
      const f = (shotCycle - 0.42) / 0.34;
      const aimZ = Math.floor(tSec / 3.6) % 2 === 0 ? 1.35 : -1.35;
      const bx2 = 8.6 + f * (goalX - 8.2);
      const bz2 = 0.2 + f * (aimZ - 0.2);
      const by2 = 0.24 + Math.sin(f * Math.PI) * 1.22;
      shotBall.position.set(bx2, by2, bz2);
      striker.group.position.set(8.4 + f * 0.8, 0.02, 0.3);
      animateStride(striker, f * 4, 0.35);

      const diveSign = aimZ > 0 ? 1 : -1;
      const divePeak = Math.sin(Math.min(1, f * 1.25) * Math.PI);
      goalkeeper.group.position.set(goalX - 0.55, 0.02 + divePeak * 0.45, diveSign * f * 1.25);
      goalkeeper.bodyPivot.rotation.z = diveSign * divePeak * 1.15;
    } else {
      // Reset & jog back
      const f = (shotCycle - 0.76) / 0.24;
      striker.group.position.set(9.2 - f * 4.2, 0.02, 0.3 + f * 1.1);
      striker.group.rotation.y = -Math.PI / 2;
      animateStride(striker, tSec * 7.5, 0.45);
      goalkeeper.group.position.set(goalX - 0.55, 0.02, 0);
      goalkeeper.bodyPivot.rotation.z = 0;
      shotBall.position.set(8.6, 0.24, 0.2);
    }

    // 4. Tier 1 Open-Session Fans swaying, waving scarves & cheering shots
    const isCheeringShot = shotCycle >= 0.56 && shotCycle < 0.78;
    for (let i = 0; i < trainingFans.length; i++) {
      const f = trainingFans[i];
      const sway = Math.sin(tSec * 2.1 + f.phase);
      const cheerBounce = isCheeringShot
        ? Math.abs(Math.sin(tSec * 8.5 + f.phase)) * 0.16 * f.cheerBias
        : Math.abs(sway) * 0.03;
      f.person.group.position.y = f.baseY + cheerBounce;
      f.person.group.rotation.y = f.facingYaw + sway * 0.09;
      if (f.holdsScarf) {
        f.person.bodyPivot.rotation.z = sway * (isCheeringShot ? 0.12 : 0.05);
        f.person.leftArm.rotation.x = -2.45 + Math.sin(tSec * 5.2 + f.phase) * 0.16;
        f.person.rightArm.rotation.x = -2.45 - Math.sin(tSec * 5.2 + f.phase) * 0.16;
      } else if (f.holdsFlag) {
        f.person.bodyPivot.rotation.z = sway * (isCheeringShot ? 0.09 : 0.04);
        f.person.leftArm.rotation.x = isCheeringShot ? -1.8 - Math.abs(sway) * 0.3 : Math.sin(tSec * 2.4 + f.phase) * 0.1;
        f.person.rightArm.rotation.x = -2.85 + Math.sin(tSec * (isCheeringShot ? 6.8 : 3.2) + f.phase) * (isCheeringShot ? 0.24 : 0.14);
        f.person.rightArm.rotation.z = Math.sin(tSec * (isCheeringShot ? 5.2 : 2.6) + f.phase) * 0.18;
      } else if (isCheeringShot && i % 2 === 0) {
        f.person.leftArm.rotation.x = -1.9 - Math.abs(sway) * 0.35;
        f.person.rightArm.rotation.x = -1.9 - Math.abs(sway) * 0.35;
      } else {
        f.person.leftArm.rotation.x = Math.sin(tSec * 2.6 + f.phase) * 0.12;
        f.person.rightArm.rotation.x = -Math.sin(tSec * 2.6 + f.phase) * 0.12;
      }
    }
  };

  return {
    sceneKind: 'training',
    updateLightingForTimeOfDay,
    animateFrame,
    dispose: () => {
      geometries.forEach((g) => {
        try {
          g.dispose();
        } catch {
          // Ignore already-disposed geometry
        }
      });
      materials.forEach((m) => {
        try {
          m.dispose();
        } catch {
          // Ignore already-disposed material
        }
      });
      textures.forEach((t) => {
        try {
          t.dispose();
        } catch {
          // Ignore already-disposed texture
        }
        releaseCanvasTextureMemory(t);
      });
      scene.clear();
    },
  };
}

/**
 * ============================================================================
 * 2. COMMERCIAL 3D CLUB HQ CAMPUS BUILDER (SCALES L1 -> L5)
 * ============================================================================
 */
export function buildCommercialHQWebGLScene(
  scene: THREE.Scene,
  config: CampusHQWebGLConfig
): CampusWebGLSceneRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const gradientMap = trackTex(createToonGradientTexture());
  const clubColors = getClubCampusColors(config.club);
  const primaryHex = weatherUsm98Pigment(safeHex(clubColors.primary, '#1D4ED8'), 0.34, 0.08);
  const secondaryHex = weatherUsm98Pigment(safeHex(clubColors.secondary, '#F8FAFC'), 0.3, 0.08);
  const lvl = Math.max(1, Math.min(5, config.commercialLevel));
  const spec = config.hqSpec;

  const makeToon = (color: string, extra?: THREE.MeshToonMaterialParameters) =>
    trackMat(new THREE.MeshToonMaterial({ color, gradientMap, ...extra }));

  // 1. Lights (matched USM98 warm overcast daylight rig)
  const ambientLight = new THREE.AmbientLight(USM98_PALETTE.dayAmbient, 0.58);
  const hemiLight = new THREE.HemisphereLight(USM98_PALETTE.dayHemiSky, USM98_PALETTE.dayHemiGround, 0.54);
  const sunLight = new THREE.DirectionalLight(USM98_PALETTE.daySun, 1.4);
  sunLight.position.set(22, 34, 20);
  const rimLight = new THREE.DirectionalLight(USM98_PALETTE.dayRim, 0.42);
  rimLight.position.set(-22, 18, -18);
  scene.add(ambientLight, hemiLight, sunLight, rimLight);

  // 2. Ground Park + Weathered Tarmac Boulevard + Limestone Plaza Plinth (USM98)
  const hqTurfCanvas = createUsm98TurfCanvas((config.club.id || 13) + 1);
  let hqTurfTex: THREE.CanvasTexture | null = null;
  if (hqTurfCanvas) {
    hqTurfTex = trackTex(new THREE.CanvasTexture(hqTurfCanvas));
    hqTurfTex.colorSpace = THREE.SRGBColorSpace;
    hqTurfTex.wrapS = THREE.RepeatWrapping;
    hqTurfTex.wrapT = THREE.RepeatWrapping;
    hqTurfTex.repeat.set(14, 14);
    hqTurfTex.anisotropy = 4;
  }
  const lawnMat = makeToon(USM98_PALETTE.turfLawn, hqTurfTex ? { map: hqTurfTex } : undefined);
  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(140, 140)), lawnMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  scene.add(ground);

  // Executive Boulevard Road along front (+Z)
  const hqRoadCanvas = createUsm98TarmacCanvas((config.club.id || 13) + 6);
  let hqRoadTex: THREE.CanvasTexture | null = null;
  if (hqRoadCanvas) {
    hqRoadTex = trackTex(new THREE.CanvasTexture(hqRoadCanvas));
    hqRoadTex.colorSpace = THREE.SRGBColorSpace;
    hqRoadTex.wrapS = THREE.RepeatWrapping;
    hqRoadTex.wrapT = THREE.RepeatWrapping;
    hqRoadTex.repeat.set(8, 2);
    hqRoadTex.anisotropy = 4;
  }
  const roadMat = makeToon(USM98_PALETTE.tarmacBase, hqRoadTex ? { map: hqRoadTex } : undefined);
  const road = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(84, 0.06, 5.4)), roadMat);
  road.position.set(0, 0.0, 11.4);
  scene.add(road);
  const dashMat = makeToon(USM98_PALETTE.tarmacLine);
  for (let i = -8; i <= 8; i++) {
    const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.08, 0.16)), dashMat);
    dash.position.set(i * 4.5, 0.01, 11.4);
    scene.add(dash);
  }

  // Low USM98 red-brick perimeter wall with stone coping along the boulevard edge
  const hqBrickWallMat = makeToon(USM98_PALETTE.brickRed);
  const hqCapMat = makeToon(USM98_PALETTE.curbStone);
  for (const sx of [-1, 1]) {
    const wallLen = 14.5;
    const wx = sx * (4.8 + wallLen * 0.5);
    const wallBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallLen, 0.72, 0.44)), hqBrickWallMat);
    wallBody.position.set(wx, 0.36, 8.2);
    const wallCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallLen + 0.12, 0.12, 0.54)), hqCapMat);
    wallCap.position.set(wx, 0.76, 8.2);
    const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 1.08, 0.76)), hqBrickWallMat);
    pier.position.set(sx * 4.75, 0.54, 8.2);
    const pierCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.14, 0.92)), hqCapMat);
    pierCap.position.set(sx * 4.75, 1.12, 8.2);
    scene.add(wallBody, wallCap, pier, pierCap);
  }

  // Travertine / Limestone Architectural Plaza Plinth with paving texture
  const plazaW = 19 + lvl * 2.4;
  const plazaD = 15.5 + lvl * 0.9;
  const plinthMat = makeToon(
    USM98_PALETTE.limestonePlaza,
    hqRoadTex ? { map: hqRoadTex } : undefined
  );
  const plinthEdgeMat = makeToon(USM98_PALETTE.curbStone);
  const plaza = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(plazaW, 0.38, plazaD)), plinthMat);
  plaza.position.set(0, 0.19, -0.4);
  const steps = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.4, 0.2, 1.4)), plinthEdgeMat);
  steps.position.set(0, 0.1, plazaD / 2 + 0.15);
  scene.add(plaza, steps);

  // 3. Shared Architectural Glass, Brick, Stucco & Standing-Seam Roof Materials (Day + Night swappable!)
  const floorRows = Math.max(3, spec.centralFloors || lvl + 2);
  const dayWinTex = trackTex(createFacadeWindowTexture(false, primaryHex, 6, floorRows));
  const nightWinTex = trackTex(createFacadeWindowTexture(true, primaryHex, 6, floorRows));
  const towerGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: dayWinTex,
      emissiveMap: null,
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.28,
      metalness: 0.12,
    })
  );
  const hqBrickCanvas = createUsm98BrickCanvas(USM98_PALETTE.brickRed, (config.club.id || 13) + 8);
  let hqBrickTex: THREE.CanvasTexture | null = null;
  if (hqBrickCanvas) {
    hqBrickTex = trackTex(new THREE.CanvasTexture(hqBrickCanvas));
    hqBrickTex.colorSpace = THREE.SRGBColorSpace;
    hqBrickTex.wrapS = THREE.RepeatWrapping;
    hqBrickTex.wrapT = THREE.RepeatWrapping;
    hqBrickTex.repeat.set(3, 1);
  }
  const hqRoofCanvases = createStandingSeamRoofCanvases((config.club.id || 13) * 9);
  let hqRoofAlbedo: THREE.CanvasTexture | null = null;
  let hqRoofBump: THREE.CanvasTexture | null = null;
  if (hqRoofCanvases) {
    hqRoofAlbedo = trackTex(new THREE.CanvasTexture(hqRoofCanvases.albedo));
    hqRoofAlbedo.colorSpace = THREE.SRGBColorSpace;
    hqRoofAlbedo.wrapS = THREE.RepeatWrapping;
    hqRoofAlbedo.wrapT = THREE.ClampToEdgeWrapping;
    hqRoofAlbedo.repeat.set(2, 1);
    hqRoofAlbedo.anisotropy = 4;

    hqRoofBump = trackTex(new THREE.CanvasTexture(hqRoofCanvases.bump));
    hqRoofBump.wrapS = THREE.RepeatWrapping;
    hqRoofBump.wrapT = THREE.ClampToEdgeWrapping;
    hqRoofBump.repeat.set(2, 1);
  }
  const hqRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: hqRoofAlbedo || undefined,
      bumpMap: hqRoofBump || undefined,
      bumpScale: hqRoofBump ? 0.12 : 0,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveIntensity: 0.08,
      roughness: 0.6,
      metalness: 0.06,
    })
  );
  const stoneMat = makeToon(USM98_PALETTE.stuccoCream);
  const podiumBrickMat = makeToon(
    hqBrickTex ? '#FFFFFF' : USM98_PALETTE.brickRed,
    hqBrickTex ? { map: hqBrickTex } : undefined
  );
  const hqAwningCanvas = createUsm98AwningCanvas(primaryHex, USM98_PALETTE.awningCream);
  let hqAwningTex: THREE.CanvasTexture | null = null;
  if (hqAwningCanvas) {
    hqAwningTex = trackTex(new THREE.CanvasTexture(hqAwningCanvas));
    hqAwningTex.colorSpace = THREE.SRGBColorSpace;
  }
  const slateMat = makeToon(USM98_PALETTE.slateTrim);
  const clubAccentMat = makeToon(primaryHex);
  const goldAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: USM98_PALETTE.brassTrim, roughness: 0.36, metalness: 0.2 })
  );

  // 4. Central Club HQ Tower (scales smoothly with L1 -> L5!)
  const mainW = 7.4 + lvl * 0.78;
  const mainD = 5.6 + lvl * 0.35;
  const mainH = 3.2 + lvl * 2.05; // L1: 5.25 -> L5: 13.45!
  const towerGroup = new THREE.Group();
  towerGroup.position.set(0, 0.38, -2.4);

  // Classic Brick Podium Lobby Base (matches USM98 clubhouse warmth!)
  const podiumH = 1.65;
  const podium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainW + 1.2, podiumH, mainD + 1.0)), podiumBrickMat);
  podium.position.y = podiumH / 2;
  // Glazed Lobby Frontage & Club Flagship Megastore Windows
  const lobbyGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(mainW + 0.4, podiumH - 0.35, 0.14)),
    towerGlassMat
  );
  lobbyGlass.position.set(0, podiumH / 2 - 0.04, (mainD + 1.0) / 2 + 0.02);
  // Classic Striped Club-Shop Entrance Awning Canopy
  const awning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 0.24, 2.2)),
    hqAwningTex ? makeToon('#FFFFFF', { map: hqAwningTex }) : clubAccentMat
  );
  awning.position.set(0, podiumH + 0.12, (mainD + 1.0) / 2 + 1.0);
  awning.rotation.x = 0.08;
  // Architectural Canopy Columns
  [-2.3, 2.3].forEach((cx) => {
    const colMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, podiumH, 8)), slateMat);
    colMesh.position.set(cx, podiumH / 2, (mainD + 1.0) / 2 + 1.85);
    towerGroup.add(colMesh);
  });

  // Main Tower Core & Curtain Wall
  const coreH = mainH - podiumH;
  const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainW, coreH, mainD)), stoneMat);
  core.position.y = podiumH + coreH / 2;

  // Front & Back Curtain Wall Glass Panels
  const frontGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mainW - 0.7, coreH - 0.55)), towerGlassMat);
  frontGlass.position.set(0, podiumH + coreH / 2, mainD / 2 + 0.04);
  const backGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mainW - 0.7, coreH - 0.55)), towerGlassMat);
  backGlass.rotation.y = Math.PI;
  backGlass.position.set(0, podiumH + coreH / 2, -(mainD / 2 + 0.04));
  // Left & Right Curtain Wall Glass Panels
  const sideGlassL = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mainD - 0.7, coreH - 0.55)), towerGlassMat);
  sideGlassL.rotation.y = -Math.PI / 2;
  sideGlassL.position.set(-(mainW / 2 + 0.04), podiumH + coreH / 2, 0);
  const sideGlassR = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mainD - 0.7, coreH - 0.55)), towerGlassMat);
  sideGlassR.rotation.y = Math.PI / 2;
  sideGlassR.position.set(mainW / 2 + 0.04, podiumH + coreH / 2, 0);

  // Corner Vertical Architectural Stone Pilasters
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sx, sz]) => {
    const pilaster = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, coreH + 0.2, 0.46)), stoneMat);
    pilaster.position.set(sx * (mainW / 2 - 0.14), podiumH + coreH / 2, sz * (mainD / 2 - 0.14));
    towerGroup.add(pilaster);
  });

  // Cornice Parapet, Slim Club Accent Fascia Band & Exposed Standing-Seam Silver-White Roof Deck (North Star!)
  const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainW + 0.5, 0.34, mainD + 0.5)), makeToon(USM98_PALETTE.roofFascia));
  parapet.position.y = mainH + 0.17;
  const crownRibbon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainW + 0.58, 0.18, mainD + 0.58)), clubAccentMat);
  crownRibbon.position.y = mainH + 0.09;
  const hqRoofDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainW + 0.42, 0.24, mainD + 0.42)), hqRoofMat);
  hqRoofDeck.position.y = mainH + 0.44;
  towerGroup.add(hqRoofDeck);
  const hqRibCount = 6;
  for (let b = 0; b <= hqRibCount; b++) {
    const rx = -(mainW + 0.3) / 2 + (b / hqRibCount) * (mainW + 0.3);
    const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.11, mainD + 0.44)), makeToon(USM98_PALETTE.roofRib));
    rib.position.set(rx, mainH + 0.58, 0);
    towerGroup.add(rib);
  }

  // Rooftop Illuminated Club HQ Monument Sign
  const signSubtitle = `${spec.title || 'CLUB HQ'} · LV.${lvl}`;
  const daySignTex = trackTex(createClubSignTexture(config.club.name, signSubtitle, primaryHex, false));
  const nightSignTex = trackTex(createClubSignTexture(config.club.name, signSubtitle, primaryHex, true));
  const signMat = trackMat(new THREE.MeshBasicMaterial({ map: daySignTex }));
  const roofSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(Math.min(7.6, mainW * 0.86), 1.35, 0.28)), signMat);
  roofSign.position.set(0, mainH + 1.28, mainD / 2 - 0.25);

  towerGroup.add(
    podium,
    lobbyGlass,
    awning,
    core,
    frontGlass,
    backGlass,
    sideGlassL,
    sideGlassR,
    parapet,
    crownRibbon,
    roofSign
  );

  // L5 Flagship Sky-Crown Extension + Illuminated Golden Helipad & Pulsing Beacon!
  let beaconMat: THREE.MeshBasicMaterial | null = null;
  if (spec.hasSkyCrown || lvl >= 5) {
    const crownW = mainW * 0.62;
    const crownD = mainD * 0.62;
    const crownH = 2.6;
    const skyCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(crownW, crownH, crownD)), towerGlassMat);
    skyCrown.position.set(0, mainH + 0.5 + crownH / 2, -0.35);
    const skyRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(crownW + 0.35, 0.22, crownD + 0.35)), goldAccentMat);
    skyRim.position.set(0, mainH + 0.5 + crownH + 0.11, -0.35);
    towerGroup.add(skyCrown, skyRim);

    // Helipad Pad + "H" Ring
    const heliY = mainH + 0.5 + crownH + 0.26;
    const heliDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.85, 0.14, 20)), slateMat);
    heliDisc.position.set(0, heliY, -0.35);
    const heliRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.25, 1.48, 24)), goldAccentMat);
    heliRing.rotation.x = -Math.PI / 2;
    heliRing.position.set(0, heliY + 0.09, -0.35);
    const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.1, 2.2, 6)), slateMat);
    spire.position.set(crownW / 2 - 0.3, heliY + 1.1, -(crownD / 2 - 0.1));
    beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#EF4444' }));
    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), beaconMat);
    beacon.position.set(crownW / 2 - 0.3, heliY + 2.24, -(crownD / 2 - 0.1));
    towerGroup.add(heliDisc, heliRing, spire, beacon);
  }
  scene.add(towerGroup);

  // 5. L2+ East Commercial & Media Wing + Glazed Skybridge
  if (spec.hasEastWing || lvl >= 2) {
    const ew = 4.8 + (lvl - 2) * 0.45;
    const eh = 3.2 + (lvl - 2) * 1.1;
    const ed = 4.4;
    const ex = mainW / 2 + ew / 2 + 1.3;
    const eastWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ew, eh, ed)), stoneMat);
    eastWing.position.set(ex, 0.38 + eh / 2, -1.8);
    const eastGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(ew - 0.65, eh - 0.55)), towerGlassMat);
    eastGlass.position.set(ex, 0.38 + eh / 2, -1.8 + ed / 2 + 0.04);
    const eastRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ew + 0.3, 0.24, ed + 0.3)), clubAccentMat);
    eastRoof.position.set(ex, 0.38 + eh + 0.12, -1.8);
    // Glazed Skybridge connecting Main Tower to East Wing
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 1.1, 1.6)), towerGlassMat);
    bridge.position.set(mainW / 2 + 0.65, 0.38 + Math.min(eh - 0.9, 2.6), -2.0);
    scene.add(eastWing, eastGlass, eastRoof, bridge);
  }

  // 6. L3+ West Hospitality & Sponsor Pavilion + Live Scrolling LED Valuation Ticker!
  let tickerTex: THREE.CanvasTexture | null = null;
  if (spec.hasWestWing || lvl >= 3) {
    const ww = 4.6 + (lvl - 3) * 0.55;
    const wh = 3.6 + (lvl - 3) * 1.05;
    const wd = 4.4;
    const wx = -(mainW / 2 + ww / 2 + 1.3);
    const westWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, wh, wd)), stoneMat);
    westWing.position.set(wx, 0.38 + wh / 2, -1.8);
    const westGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(ww - 0.65, wh - 0.55)), towerGlassMat);
    westGlass.position.set(wx, 0.38 + wh / 2, -1.8 + wd / 2 + 0.04);
    const westRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww + 0.3, 0.24, wd + 0.3)), clubAccentMat);
    westRoof.position.set(wx, 0.38 + wh + 0.12, -1.8);
    const bridgeW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 1.1, 1.6)), towerGlassMat);
    bridgeW.position.set(-(mainW / 2 + 0.65), 0.38 + Math.min(wh - 0.9, 2.6), -2.0);
    scene.add(westWing, westGlass, westRoof, bridgeW);
  }

  if (spec.hasTicker || lvl >= 3) {
    tickerTex = trackTex(
      createHqTickerTexture(config.club.name, config.valuationLabel, config.revenueLabel, config.isPublic, primaryHex)
    );
    const tickerMat = trackMat(new THREE.MeshBasicMaterial({ map: tickerTex }));
    const tickerMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainW + 1.32, 0.54, 0.14)), tickerMat);
    tickerMesh.position.set(0, 0.38 + podiumH + 0.34, -2.4 + (mainD + 1.0) / 2 + 0.04);
    scene.add(tickerMesh);
  }

  // 7. L4+ Executive Reflecting Pool & Waving 3D Cloth Club Flags
  let waterMat: THREE.MeshStandardMaterial | null = null;
  if (spec.hasReflectionPool || lvl >= 4) {
    const basin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.24, 3.2)), stoneMat);
    basin.position.set(0, 0.44, 4.4);
    waterMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0EA5E9',
        roughness: 0.12,
        metalness: 0.55,
      })
    );
    const water = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.0, 2.65)), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.58, 4.4);
    scene.add(basin, water);
  }

  const flags: WavingClothFlag[] = [];
  const flagCount = lvl >= 4 ? 4 : lvl >= 2 ? 2 : 1;
  const flagPoleGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 4.4, 6));
  const flagPoleMat = makeToon('#E2E8F0');
  const flagXPositions =
    flagCount === 1
      ? [-5.8]
      : flagCount === 2
      ? [-6.8, 6.8]
      : [-8.4, -5.6, 5.6, 8.4];
  flagXPositions.forEach((fx, idx) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(flagPoleGeo, flagPoleMat);
    pole.position.y = 2.2;
    const clothGeo = trackGeo(new THREE.PlaneGeometry(1.85, 1.05, 5, 1));
    clothGeo.translate(0.925, 0, 0);
    const clothMat = makeToon(idx % 2 === 0 ? primaryHex : secondaryHex === '#18191F' ? '#FACC15' : secondaryHex, {
      side: THREE.DoubleSide,
    });
    const cloth = new THREE.Mesh(clothGeo, clothMat);
    cloth.position.set(0, 3.7, 0);
    g.add(pole, cloth);
    g.position.set(fx, 0.38, 4.8);
    scene.add(g);
    const posAttr = clothGeo.attributes.position as THREE.BufferAttribute;
    flags.push({
      group: g,
      cloth,
      basePositions: new Float32Array(posAttr.array),
      phase: idx * 1.35,
    });
  });

  // 7B. Late-Game Visible Campus Upgrades (Solar Microgrid L1/L2 & Heritage Museum Plaza L1/L2)
  const hqUpgrades = normalizeCampusUpgrades(config.campusUpgrades);
  let windTurbineRotor: THREE.Group | null = null;

  if (hqUpgrades.greenSolarCampus >= 1) {
    // L1: Photovoltaic Solar Arrays + EV Charging Bays
    const solarPanelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.25, metalness: 0.65 })
    );
    const solarFrameMat = makeToon('#CBD5E1');
    const mountSolarBank = (sx: number, sy: number, sz: number, cols: number, rows: number) => {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.08, 0.8)), solarPanelMat);
          panel.position.set(sx + (c - (cols - 1) / 2) * 1.32, sy, sz + (r - (rows - 1) / 2) * 1.05);
          panel.rotation.x = 0.28;
          scene.add(panel);
        }
      }
    };
    if (spec.hasEastWing || lvl >= 2) {
      const ew = 4.8 + (lvl - 2) * 0.45;
      const eh = 3.2 + (lvl - 2) * 1.1;
      const ex = mainW / 2 + ew / 2 + 1.3;
      mountSolarBank(ex, 0.38 + eh + 0.42, -1.8, 3, 2);
    } else {
      const pgRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.12, 3.0)), solarFrameMat);
      pgRoof.position.set(mainW / 2 + 3.4, 2.3, -1.2);
      scene.add(pgRoof);
      [-1.8, 1.8].forEach((px) => {
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 6)), slateMat);
        post.position.set(mainW / 2 + 3.4 + px, 1.3, -1.2);
        scene.add(post);
      });
      mountSolarBank(mainW / 2 + 3.4, 2.52, -1.2, 3, 2);
    }

    // 3 EV Charging Bays on front-east roadside edge
    const evGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: '#10B981' }));
    [0, 1.25, 2.5].forEach((off) => {
      const charger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.15, 0.28)), makeToon('#F8FAFC'));
      charger.position.set(plazaW / 2 - 4.6 + off, 0.95, plazaD / 2 - 0.85);
      const glow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.3)), evGreenMat);
      glow.position.set(plazaW / 2 - 4.6 + off, 1.35, plazaD / 2 - 0.85);
      scene.add(charger, glow);
    });
  }

  if (hqUpgrades.greenSolarCampus >= 2) {
    // L2: Rotating Zero-Carbon Wind Turbine Mast on back-east lawn + extra solar bank
    const turbineX = plazaW / 2 + 2.8;
    const turbineZ = -5.8;
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.36, 13.5, 10)), makeToon('#F8FAFC'));
    mast.position.set(turbineX, 6.75, turbineZ);
    const hubGroup = new THREE.Group();
    hubGroup.position.set(turbineX, 13.5, turbineZ + 0.35);
    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.72, 10)), makeToon('#10B981'));
    nose.rotation.x = Math.PI / 2;
    hubGroup.add(nose);
    for (let b = 0; b < 3; b++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 3.6, 0.08)), makeToon('#F8FAFC'));
      blade.position.y = 1.85;
      bladeWrap.add(blade);
      hubGroup.add(bladeWrap);
    }
    scene.add(mast, hubGroup);
    windTurbineRotor = hubGroup;
  }

  if (hqUpgrades.heritagePlaza >= 1) {
    // L1: Glass-and-Bronze Club Heritage Museum Pavilion on front-west plaza
    const musGroup = new THREE.Group();
    const bronzeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.38, metalness: 0.65 })
    );
    const musBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.28, 3.1)), stoneMat);
    musBase.position.y = 0.14;
    const musGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.7, 1.9, 2.6)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.72 }))
    );
    musGlass.position.y = 1.22;
    const musRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 0.28, 3.4)), bronzeMat);
    musRoof.position.y = 2.28;
    const musTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.16, 3.5)), clubAccentMat);
    musTrim.position.y = 2.48;
    // Mini golden trophy pedestal glowing inside the glass museum box
    const innerPlinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 0.65, 8)), slateMat);
    innerPlinth.position.y = 0.6;
    const innerCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.12, 0.52, 10)), goldAccentMat);
    innerCup.position.y = 1.2;
    musGroup.add(musBase, musGlass, musRoof, musTrim, innerPlinth, innerCup);
    musGroup.position.set(-(plazaW / 2 - 3.6), 0.38, 4.1);
    scene.add(musGroup);
  }

  if (hqUpgrades.heritagePlaza >= 2) {
    // L2: Golden Statue Monument Promenade & Twin Fountain on front-east plaza
    const promGroup = new THREE.Group();
    const ftnBasin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.9, 0.32, 16)), stoneMat);
    ftnBasin.position.y = 0.16;
    const ftnWater = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.48, 1.48, 0.08, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.1, metalness: 0.55 }))
    );
    ftnWater.position.y = 0.31;
    const monPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.3, 1.1)), slateMat);
    monPlinth.position.y = 0.92;
    const statueBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 1.35, 8)), goldAccentMat);
    statueBody.position.y = 2.15;
    const statueHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 10)), goldAccentMat);
    statueHead.position.y = 3.0;
    const archL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 2.8, 0.22)), clubAccentMat);
    archL.position.set(-2.15, 1.4, 0);
    const archR = archL.clone();
    archR.position.x = 2.15;
    const archTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.52, 0.28, 0.32)), goldAccentMat);
    archTop.position.set(0, 2.86, 0);
    promGroup.add(ftnBasin, ftnWater, monPlinth, statueBody, statueHead, archL, archR, archTop);
    promGroup.position.set(plazaW / 2 - 3.9, 0.38, 4.1);
    scene.add(promGroup);
  }

  // Plaza Lighting Bollards (glow warmly at night!)
  const bollardGlowMats: THREE.MeshBasicMaterial[] = [];
  [-7.5, -3.8, 3.8, 7.5].forEach((bx) => {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 6)), slateMat);
    post.position.set(bx, 0.95, plazaD / 2 - 0.9);
    const bulbMat = trackMat(new THREE.MeshBasicMaterial({ color: '#E2E8F0' }));
    bollardGlowMats.push(bulbMat);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), bulbMat);
    bulb.position.set(bx, 1.56, plazaD / 2 - 0.9);
    scene.add(post, bulb);
  });

  // 8. Landscaped Courtyard Trees
  const hqTrees: Array<{ x: number; z: number; scale: number; isPine?: boolean }> = [];
  const halfPlazaX = plazaW / 2 + 2.4;
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const tx = side * (halfPlazaX + (row % 3) * 2.2);
    const tz = -9.5 + row * 2.35;
    if (tz > 7.5 && tz < 14.5) continue;
    hqTrees.push({ x: tx, z: tz, scale: 0.92 + (i % 3) * 0.22, isPine: i % 3 === 0 });
  }
  for (let i = -3; i <= 3; i++) {
    hqTrees.push({ x: i * 4.4, z: -11.5 - (Math.abs(i) % 2) * 2.2, scale: 1.15, isPine: true });
  }
  addInstancedTreeGrove(scene, hqTrees, gradientMap, trackGeo, trackMat);

  // 9. Living 3D Club-Livery Team Coach Bus & Executive Sedans on Boulevard
  const busGroup = new THREE.Group();
  const busBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 1.65, 1.78)), clubAccentMat);
  busBody.position.y = 1.05;
  const busRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.16, 1.68)), makeToon('#F8FAFC'));
  busRoof.position.y = 1.94;
  const busGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.62, 1.82)), makeToon('#0F172A'));
  busGlass.position.y = 1.32;
  const busFrontGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.92, 1.56)), makeToon('#0F172A'));
  busFrontGlass.position.set(2.91, 1.28, 0);
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10));
  wheelGeo.rotateX(Math.PI / 2);
  const wheelMat = makeToon('#0F172A');
  [
    [-1.95, 0.9],
    [-1.95, -0.9],
    [1.85, 0.9],
    [1.85, -0.9],
  ].forEach(([wx, wz]) => {
    const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
    wMesh.position.set(wx, 0.36, wz);
    busGroup.add(wMesh);
  });
  const headlightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
  [-0.56, 0.56].forEach((hz) => {
    const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.18, 0.26)), headlightMat);
    hl.position.set(2.92, 0.65, hz);
    busGroup.add(hl);
  });
  busGroup.add(busBody, busRoof, busGlass, busFrontGlass);
  busGroup.position.set(-14, 0.03, 10.15);
  scene.add(busGroup);

  // Executive Sedan gliding in opposite lane
  const carGroup = new THREE.Group();
  const carBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.56, 1.24)), makeToon('#1E293B'));
  carBase.position.y = 0.48;
  const carCabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.44, 1.12)), makeToon('#38BDF8'));
  carCabin.position.set(0.1, 0.92, 0);
  carGroup.add(carBase, carCabin);
  carGroup.position.set(16, 0.03, 12.65);
  scene.add(carGroup);

  // 10. Strolling 3D Supporters & Club Executives on the Plaza (Reacts to Club Health, VIP Gala & Ultra Strike!)
  const isUltraStrikeHQ = config.activeRareStadiumEvent?.type === 'ultra_strike';
  const isVipGalaHQ =
    config.activeRareStadiumEvent?.type === 'corporate_sponsor_summit' ||
    Boolean(config.isProsperous && config.isPublic && !config.financialDistress && !isUltraStrikeHQ);
  const isAusterityHQ = Boolean(config.financialDistress) && !isVipGalaHQ;

  const walkers: Array<{ person: ArticulatedPerson; pathX: number; pathZ: number; spanX: number; speed: number; phase: number }> = [];
  const walkerCount = isAusterityHQ
    ? Math.max(2, 2 + Math.floor(lvl / 2))
    : isVipGalaHQ
    ? 6 + lvl
    : 4 + lvl;
  for (let i = 0; i < walkerCount; i++) {
    const isFan = isVipGalaHQ ? i % 3 === 0 : i % 2 === 0;
    const p = buildArticulatedPerson(
      isFan ? primaryHex : isVipGalaHQ ? '#0F172A' : '#1E293B',
      isFan ? secondaryHex : isVipGalaHQ ? '#F59E0B' : '#0F172A',
      SKIN_TONES[i % SKIN_TONES.length],
      0.78,
      gradientMap,
      trackGeo,
      trackMat,
      { isCasual: !isFan, hairHex: PERSON_HAIR_PALETTE[(i + 1) % PERSON_HAIR_PALETTE.length] }
    );
    scene.add(p.group);
    walkers.push({
      person: p,
      pathX: (i - walkerCount / 2) * 2.2,
      pathZ: 2.3 + (i % 3) * 1.75,
      spanX: 3.2 + (i % 3) * 1.3,
      speed: 0.36 + (i % 4) * 0.09,
      phase: i * 1.45,
    });
  }

  // 10B. Ultra Strike Supporter Protest Pickets Outside HQ Entrance!
  const protesters: Array<{ person: ArticulatedPerson; baseX: number; baseZ: number; phase: number }> = [];
  if (isUltraStrikeHQ) {
    const signBoardMat = makeToon('#F8FAFC');
    const signBarMat = makeToon('#DC2626');
    const stickMat = makeToon('#78350F');
    for (let i = 0; i < 6; i++) {
      const pr = buildArticulatedPerson(
        '#0F172A',
        '#DC2626',
        SKIN_TONES[i % SKIN_TONES.length],
        0.82,
        gradientMap,
        trackGeo,
        trackMat,
        { isCasual: true, hairHex: PERSON_HAIR_PALETTE[(i + 2) % PERSON_HAIR_PALETTE.length] }
      );
      // Raised protest placard held in right hand
      const placardGroup = new THREE.Group();
      const stick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 5)), stickMat);
      stick.position.y = 0.65;
      const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.52, 0.06)), signBoardMat);
      board.position.y = 1.25;
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.12, 0.08)), signBarMat);
      bar.position.y = 1.25;
      placardGroup.add(stick, board, bar);
      placardGroup.position.set(0.32, 0.9, 0.14);
      pr.group.add(placardGroup);

      const px = -4.2 + i * 1.68;
      const pz = plazaD / 2 + 1.55 + (i % 2) * 0.45;
      pr.group.position.set(px, 0.02, pz);
      pr.group.rotation.y = Math.PI; // Facing the HQ building!
      scene.add(pr.group);
      protesters.push({ person: pr, baseX: px, baseZ: pz, phase: i * 1.1 });
    }
  }

  // 10C. VIP Sponsor Summit / Prosperity Gala Red Carpet + Animated Executive Helicopter!
  let vipHeliGroup: THREE.Group | null = null;
  let vipHeliRotor: THREE.Group | null = null;
  const heliHoverY = mainH + (lvl >= 5 ? 5.6 : 4.2);
  if (isVipGalaHQ) {
    // Crimson & Gold VIP Carpet up the HQ entrance steps
    const carpetMat = makeToon('#B91C1C');
    const carpet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.06, 6.2)), carpetMat);
    carpet.position.set(0, 0.41, plazaD / 2 - 2.3);
    const goldEdgeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 6.2)), goldAccentMat);
    goldEdgeL.position.set(-1.32, 0.41, plazaD / 2 - 2.3);
    const goldEdgeR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 6.2)), goldAccentMat);
    goldEdgeR.position.set(1.32, 0.41, plazaD / 2 - 2.3);
    scene.add(carpet, goldEdgeL, goldEdgeR);

    // Composite Executive VIP Helicopter hovering smoothly above HQ skyline
    vipHeliGroup = new THREE.Group();
    const fuselage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.95, 1.15)), slateMat);
    const cockpit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.05, 0.7, 1.06)),
      makeToon('#38BDF8')
    );
    cockpit.position.set(0.95, 0.06, 0);
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.66, 0.16, 1.2)), goldAccentMat);
    const tailBoom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.28, 0.26)), slateMat);
    tailBoom.position.set(-2.1, 0.12, 0);
    const tailFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.85, 0.12)), goldAccentMat);
    tailFin.position.set(-3.05, 0.38, 0);
    const skidGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.08, 0.08));
    [-0.56, 0.56].forEach((sz) => {
      const skid = new THREE.Mesh(skidGeo, goldAccentMat);
      skid.position.set(0.1, -0.68, sz);
      vipHeliGroup!.add(skid);
    });
    vipHeliRotor = new THREE.Group();
    vipHeliRotor.position.set(0, 0.62, 0);
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 6)), slateMat);
    const blade1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.05, 0.16)), makeToon('#E2E8F0'));
    blade1.position.y = 0.12;
    const blade2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.05, 4.4)), makeToon('#E2E8F0'));
    blade2.position.y = 0.12;
    vipHeliRotor.add(mast, blade1, blade2);

    vipHeliGroup.add(fuselage, cockpit, stripe, tailBoom, tailFin, vipHeliRotor);
    vipHeliGroup.position.set(4.5, heliHoverY, -1.5);
    scene.add(vipHeliGroup);
  }

  // Day / Night Switcher
  const dayBg = new THREE.Color(isAusterityHQ ? '#CBD5E1' : '#DCEAF6');
  const nightBg = new THREE.Color('#0B1424');
  const updateLightingForTimeOfDay = (targetScene: THREE.Scene, isDaytime: boolean) => {
    targetScene.background = isDaytime ? dayBg : nightBg;
    targetScene.fog = new THREE.Fog(
      isDaytime ? (isAusterityHQ ? '#CBD5E1' : '#DCEAF6') : '#0B1424',
      54,
      122
    );
    ambientLight.intensity = isDaytime ? (isAusterityHQ ? 0.56 : 0.72) : isAusterityHQ ? 0.22 : 0.32;
    hemiLight.intensity = isDaytime ? (isAusterityHQ ? 0.44 : 0.56) : 0.25;
    sunLight.intensity = isDaytime ? (isAusterityHQ ? 0.96 : 1.28) : isAusterityHQ ? 0.44 : 0.62;
    sunLight.color.set(isDaytime ? (isVipGalaHQ ? '#FEF3C7' : USM98_PALETTE.daySun) : '#93C5FD');
    rimLight.intensity = isDaytime ? 0.45 : isVipGalaHQ ? 0.85 : 0.65;
    lawnMat.color.set(isDaytime ? (isAusterityHQ ? '#5B6A4D' : USM98_PALETTE.turfLawn) : '#243628');
    hqRoofMat.color.set(isDaytime ? '#FFFFFF' : '#B5C4D4');
    hqRoofMat.emissiveIntensity = isDaytime ? 0.08 : 0.14;
    towerGlassMat.map = isDaytime ? dayWinTex : nightWinTex;
    towerGlassMat.emissiveMap = isDaytime ? null : nightWinTex;
    towerGlassMat.emissive.set(isDaytime ? '#000000' : isVipGalaHQ ? '#FEF3C7' : '#FFFFFF');
    towerGlassMat.emissiveIntensity = isDaytime ? 0 : isAusterityHQ ? 0.34 : isVipGalaHQ ? 0.94 : 0.76;
    towerGlassMat.needsUpdate = true;
    signMat.map = isDaytime ? daySignTex : nightSignTex;
    signMat.needsUpdate = true;
    if (waterMat) {
      waterMat.color.set(isDaytime ? '#0EA5E9' : '#0369A1');
      waterMat.emissive.set(isDaytime ? '#000000' : isVipGalaHQ ? '#FACC15' : '#38BDF8');
      waterMat.emissiveIntensity = isDaytime ? 0 : 0.28;
    }
    for (const m of bollardGlowMats) {
      m.color.set(isDaytime ? (isVipGalaHQ ? '#FDE047' : '#E2E8F0') : isAusterityHQ ? '#94A3B8' : '#FDE047');
    }
  };

  const animateFrame = (tSec: number, dt: number) => {
    // Scroll LED Valuation Ticker
    if (tickerTex) {
      tickerTex.offset.x = (tickerTex.offset.x + dt * (isVipGalaHQ ? 0.2 : 0.14)) % 1;
    }

    // Waving 3D Cloth Club Flags
    for (let f = 0; f < flags.length; f++) {
      const fl = flags[f];
      const posAttr = fl.cloth.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = fl.basePositions;
      for (let v = 0; v < posAttr.count; v++) {
        const bx = base[v * 3];
        const amp = (bx / 1.45) * 0.18;
        arr[v * 3 + 2] = Math.sin(tSec * 6.5 - bx * 3.4 + fl.phase) * amp;
      }
      posAttr.needsUpdate = true;
    }

    // L5 Aviation Beacon Pulse
    if (beaconMat) {
      const on = Math.sin(tSec * 4.5) > 0;
      beaconMat.color.set(on ? '#EF4444' : '#7F1D1D');
    }

    // Team Coach Bus & Executive Sedan gliding along front boulevard
    const busCycle = ((tSec * 0.085) % 1);
    busGroup.position.x = -34 + busCycle * 68;
    const carCycle = ((tSec * 0.14 + 0.4) % 1);
    carGroup.position.x = 34 - carCycle * 68;

    // Strolling supporters & staff on plaza
    walkers.forEach((w) => {
      const wave = Math.sin(tSec * w.speed + w.phase);
      const deriv = Math.cos(tSec * w.speed + w.phase);
      w.person.group.position.set(w.pathX + wave * w.spanX, 0.38, w.pathZ);
      w.person.group.rotation.y = deriv >= 0 ? Math.PI / 2 : -Math.PI / 2;
      const stride = Math.sin(tSec * 6.8 + w.phase) * 0.42;
      w.person.leftLeg.rotation.x = stride;
      w.person.rightLeg.rotation.x = -stride;
      w.person.leftArm.rotation.x = -stride * 0.8;
      w.person.rightArm.rotation.x = stride * 0.8;
    });

    // Ultra Strike HQ Protest Pickets bobbing placards
    for (let i = 0; i < protesters.length; i++) {
      const pr = protesters[i];
      const chant = Math.abs(Math.sin(tSec * 4.8 + pr.phase));
      pr.person.bodyPivot.position.y = chant * 0.14;
      pr.person.leftArm.rotation.x = -2.2 - chant * 0.35;
      pr.person.rightArm.rotation.x = -2.4 - chant * 0.3;
    }

    // Executive VIP Helicopter gentle arrival hover + spinning rotor blades
    if (vipHeliGroup && vipHeliRotor) {
      vipHeliRotor.rotation.y += dt * 18;
      const angle = tSec * 0.35;
      vipHeliGroup.position.x = Math.cos(angle) * 4.8;
      vipHeliGroup.position.z = -1.8 + Math.sin(angle) * 2.4;
      vipHeliGroup.position.y = heliHoverY + Math.sin(tSec * 1.8) * 0.38;
      const dx = -Math.sin(angle) * 4.8;
      const dz = Math.cos(angle) * 2.4;
      vipHeliGroup.rotation.y = Math.atan2(-dz, dx);
    }

    // Green Solar Microgrid L2 Wind Turbine rotation
    if (windTurbineRotor) {
      windTurbineRotor.rotation.z -= dt * 1.45;
    }
  };

  return {
    sceneKind: 'hq',
    updateLightingForTimeOfDay,
    animateFrame,
    dispose: () => {
      geometries.forEach((g) => {
        try {
          g.dispose();
        } catch {
          // Ignore already-disposed geometry
        }
      });
      materials.forEach((m) => {
        try {
          m.dispose();
        } catch {
          // Ignore already-disposed material
        }
      });
      textures.forEach((t) => {
        try {
          t.dispose();
        } catch {
          // Ignore already-disposed texture
        }
        releaseCanvasTextureMemory(t);
      });
      scene.clear();
    },
  };
}
