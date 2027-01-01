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
import {
  PixelPlayerPalette,
  PixelPlayerTextureCache,
  PixelSpritePose,
  PixelSpriteRole,
  resolvePixelSpriteAmbientTint,
  selectPixelSpriteState,
} from './pixelPlayerSprite';
import {
  CAMPUS_SOFT_PALETTE,
  createClubFlagTexture,
  createLimestonePlazaTexture,
  createSolarPanelTexture,
  createWaterRippleTexture,
  createWovenNetTexture,
} from './campusAndBoardroomTextures';

export interface CampusCameraBillboardInfo {
  yawRad: number;
  tiltXRad: number;
  dirX: number;
  dirZ: number;
}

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
  animateFrame: (
    tSec: number,
    dt: number,
    isDaytime: boolean,
    camInfo?: CampusCameraBillboardInfo
  ) => void;
  dispose: () => void;
}

interface PixelSpriteActor {
  group: THREE.Group;
  spriteMesh: THREE.Mesh;
  spriteMat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
  palette: PixelPlayerPalette;
  baseScale: number;
  facingRad: number;
  lastKey: string;
  propGroup?: THREE.Group;
}

interface WavingClothFlag {
  group: THREE.Group;
  cloth: THREE.Mesh;
  basePositions: Float32Array;
  phase: number;
}

const SKIN_TONES = CAMPUS_SOFT_PALETTE.skinTones;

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

  // Subtle multi-tone mowed-blade turf micro-grain & organic blade flecks
  ctx.fillStyle = '#1D331E';
  ctx.globalAlpha = 0.065;
  for (let i = 0; i < 1200; i++) {
    const gx = padX - turfPad + hashDeterministic(i * 19.3) * (pw + turfPad * 2);
    const gy = padY - turfPad + hashDeterministic(i * 37.1) * (ph + turfPad * 2);
    ctx.fillRect(gx, gy, 3 + (i % 3), 1.6);
  }
  ctx.fillStyle = '#D9E8BE';
  ctx.globalAlpha = 0.045;
  for (let i = 0; i < 650; i++) {
    const gx = padX - turfPad + hashDeterministic(i * 53.7 + 7) * (pw + turfPad * 2);
    const gy = padY - turfPad + hashDeterministic(i * 29.9 + 13) * (ph + turfPad * 2);
    ctx.fillRect(gx, gy, 2.5, 1.5);
  }

  // Subtle worn soil/scuff patches in both goalmouths, penalty spots & rondo circle
  const drawWearPatch = (wx: number, wy: number, rx: number, ry: number, alpha: number) => {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
    g.addColorStop(0, `rgba(128, 106, 72, ${alpha})`);
    g.addColorStop(1, 'rgba(128, 106, 72, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawWearPatch(padX + 26, h / 2, 34, 48, 0.24);
  drawWearPatch(w - padX - 26, h / 2, 34, 48, 0.26);
  drawWearPatch(padX + 102, h / 2, 22, 16, 0.14);
  drawWearPatch(w - padX - 102, h / 2, 22, 16, 0.16);
  drawWearPatch(w * 0.36, h * 0.5, 62, 54, 0.12);
  ctx.globalAlpha = 1;

  // Softened touchline drainage / warm chalk rim
  ctx.strokeStyle = 'rgba(42, 56, 38, 0.22)';
  ctx.lineWidth = 6;
  ctx.strokeRect(padX - 14, padY - 14, pw + 28, ph + 28);

  // Softened off-white chalk pitch markings (blended to stadium pixel aesthetic)
  const chalkMain = design.lineColor ? design.lineColor.replace('255,255,255', '236,232,222') : CAMPUS_SOFT_PALETTE.chalkLine;
  ctx.strokeStyle = chalkMain;
  ctx.lineWidth = 4.2;
  ctx.strokeRect(padX, padY, pw, ph);

  // Corner quadrant arcs
  const cornerR = 16;
  ctx.beginPath();
  ctx.arc(padX, padY, cornerR, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX, padY, cornerR, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX, h - padY, cornerR, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, h - padY, cornerR, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  // Halfway line + center circle + spot
  ctx.beginPath();
  ctx.moveTo(w / 2, padY);
  ctx.lineTo(w / 2, h - padY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = CAMPUS_SOFT_PALETTE.offWhite;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 5.5, 0, Math.PI * 2);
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
  ctx.arc(padX + 102, h / 2, 4.8, 0, Math.PI * 2);
  ctx.arc(w - padX - 102, h / 2, 4.8, 0, Math.PI * 2);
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
  ctx.strokeStyle = CAMPUS_SOFT_PALETTE.chalkSoft;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.36, h * 0.5, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle painted club emblem touchline accent strip along North edge
  ctx.fillStyle = clubColors.primary;
  ctx.globalAlpha = 0.14;
  ctx.fillRect(padX + 20, padY - 18, pw - 40, 11);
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

  // Softened architectural anodized cladding frame & mullions
  ctx.fillStyle = isNight ? '#111926' : '#CBD3DC';
  ctx.fillRect(0, 0, 512, 512);

  const safeCols = Math.max(2, Math.floor(Number.isFinite(cols) ? cols : 6));
  const safeRows = Math.max(2, Math.floor(Number.isFinite(rows) ? rows : 4));
  const cellW = 512 / safeCols;
  const cellH = 512 / safeRows;
  const padX = Math.max(6, cellW * 0.15);
  const padY = Math.max(8, cellH * 0.21);

  for (let r = 0; r < safeRows; r++) {
    // Horizontal architectural spandrel slab band + subtle cornice lip
    ctx.fillStyle = isNight ? '#0B111C' : '#6F7D8C';
    ctx.fillRect(0, r * cellH, 512, padY * 0.78);
    ctx.fillStyle = isNight ? 'rgba(255,255,255,0.04)' : 'rgba(244,240,232,0.45)';
    ctx.fillRect(0, r * cellH + padY * 0.72, 512, 2);

    for (let c = 0; c < safeCols; c++) {
      const seed = hashDeterministic(r * 41.7 + c * 17.3 + 5.1);
      const wx = c * cellW + padX * 0.5;
      const wy = r * cellH + padY * 0.92;
      const ww = cellW - padX;
      const wh = cellH - padY * 1.36;

      if (isNight) {
        const lit = seed > 0.34;
        if (lit) {
          const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          if (seed > 0.84) {
            // Soft executive conference cool glow
            grad.addColorStop(0, '#D4E6F2');
            grad.addColorStop(1, '#6BA3C7');
          } else if (seed > 0.58) {
            // Warm architectural interior office glow
            grad.addColorStop(0, '#F6ECC9');
            grad.addColorStop(1, '#D49E48');
          } else {
            // Dim warm occupied room
            grad.addColorStop(0, '#C8B48A');
            grad.addColorStop(1, '#7D633A');
          }
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = '#142032';
        }
      } else {
        // Cohesive softened slate-sky architectural glass (no neon cyan glare)
        const grad = ctx.createLinearGradient(wx, wy, wx + ww * 0.4, wy + wh);
        grad.addColorStop(0, seed > 0.5 ? '#C4D7E6' : '#B2C9DC');
        grad.addColorStop(0.52, '#7196B5');
        grad.addColorStop(1, '#486884');
        ctx.fillStyle = grad;
      }
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle interior blind / floor-plate shadow band
      if (!isNight && seed > 0.45) {
        ctx.fillStyle = 'rgba(34, 48, 64, 0.14)';
        ctx.fillRect(wx, wy, ww, wh * (0.18 + (seed - 0.45) * 0.36));
      } else if (isNight && seed > 0.42) {
        ctx.fillStyle = 'rgba(20, 26, 36, 0.24)';
        ctx.fillRect(wx, wy + wh * 0.68, ww, wh * 0.32);
      }

      // Soft vertical mullion split & gentle sky reflection streak in daylight
      ctx.fillStyle = isNight ? 'rgba(10,16,26,0.38)' : 'rgba(60,76,94,0.28)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      if (!isNight) {
        ctx.fillStyle = 'rgba(242, 240, 234, 0.22)';
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.14, wy);
        ctx.lineTo(wx + ww * 0.4, wy);
        ctx.lineTo(wx + ww * 0.15, wy + wh);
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
  ctx.fillStyle = '#E5C15C';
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
  ctx.fillStyle = CAMPUS_SOFT_PALETTE.offWhite;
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

function createPixelSpriteActor(
  pixelCache: PixelPlayerTextureCache,
  planeGeo: THREE.PlaneGeometry,
  shadowGeo: THREE.CircleGeometry,
  shadowMat: THREE.MeshBasicMaterial,
  role: PixelSpriteRole,
  jerseyHex: string,
  shortsHex: string,
  skinHex: string,
  scale: number,
  trackMat: <T extends THREE.Material>(m: T) => T,
  opts?: {
    jerseySecondaryHex?: string;
    sockHex?: string;
    hairHex?: string;
    trimHex?: string;
    bibHex?: string;
    gloveHex?: string;
    propRaised?: boolean;
    ambientHex?: string;
  }
): PixelSpriteActor {
  const group = new THREE.Group();
  const palette: PixelPlayerPalette = {
    role,
    jerseyHex,
    jerseySecondaryHex: opts?.jerseySecondaryHex,
    shortsHex,
    sockHex: opts?.sockHex ?? CAMPUS_SOFT_PALETTE.offWhite,
    skinHex,
    hairHex:
      opts?.hairHex ??
      PERSON_HAIR_PALETTE[
        Math.abs(Math.round((jerseyHex.charCodeAt(1) + skinHex.charCodeAt(2)) % PERSON_HAIR_PALETTE.length))
      ],
    trimHex: opts?.trimHex,
    bibHex: opts?.bibHex,
    gloveHex: opts?.gloveHex,
    propRaised: opts?.propRaised,
  };

  const initialTex = pixelCache.getTexture('front', 'idle', palette);
  const spriteMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: initialTex,
      color: new THREE.Color(opts?.ambientHex ?? '#FFFFFF'),
      transparent: true,
      alphaTest: 0.18,
      side: THREE.DoubleSide,
      depthWrite: true,
    })
  );
  const spriteMesh = new THREE.Mesh(planeGeo, spriteMat);
  spriteMesh.rotation.order = 'YXZ';
  spriteMesh.scale.set(scale, scale, 1);
  spriteMesh.position.y = 0.88 * scale;
  spriteMesh.renderOrder = 2;

  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  shadowMesh.scale.set(scale * 0.92, scale * 0.72, 1);

  group.add(shadowMesh, spriteMesh);
  return {
    group,
    spriteMesh,
    spriteMat,
    shadowMesh,
    palette,
    baseScale: scale,
    facingRad: 0,
    lastKey: `front|idle|${role}|${jerseyHex}`,
  };
}

function updatePixelSpriteActor(
  actor: PixelSpriteActor,
  pixelCache: PixelPlayerTextureCache,
  camInfo: CampusCameraBillboardInfo,
  state: {
    speed: number;
    stridePhase: number;
    kickTimer?: number;
    diveBlend?: number;
    armsUp?: number;
    bobY?: number;
    tiltZ?: number;
    scaleMult?: number;
  }
): void {
  const sel = selectPixelSpriteState({
    facingRad: actor.facingRad,
    camDirX: camInfo.dirX,
    camDirZ: camInfo.dirZ,
    speed: state.speed,
    stridePhase: state.stridePhase,
    kickTimer: state.kickTimer ?? 0,
    diveBlend: state.diveBlend ?? 0,
    armsUp: state.armsUp ?? 0,
    role: actor.palette.role,
  });

  const s = actor.baseScale * (state.scaleMult ?? 1);
  actor.spriteMesh.position.y = 0.88 * s + (state.bobY ?? 0);
  actor.spriteMesh.rotation.set(camInfo.tiltXRad, camInfo.yawRad, state.tiltZ ?? 0);
  actor.spriteMesh.scale.set(sel.flipX ? -s : s, s, 1);

  const shadowFactor = Math.max(0.55, 1 - (state.bobY ?? 0) * 0.65);
  actor.shadowMesh.scale.set(s * 0.92 * shadowFactor, s * 0.72 * shadowFactor, 1);

  const key = `${sel.view}|${sel.pose}|${actor.palette.role}|${actor.palette.jerseyHex}`;
  if (actor.lastKey !== key) {
    actor.lastKey = key;
    const tex = pixelCache.getTexture(sel.view, sel.pose as PixelSpritePose, actor.palette);
    if (actor.spriteMat.map !== tex) {
      actor.spriteMat.map = tex;
      actor.spriteMat.needsUpdate = true;
    }
  }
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

  // 5. 3D Soft-White Goalposts, Diagonal Stanchions & Woven Mesh Nets (West & East ends)
  const postMat = makeToon(CAMPUS_SOFT_PALETTE.offWhite);
  const postSleeveMat = makeToon(primaryHex);
  const goalNetTex = trackTex(createWovenNetTexture('goal', 6, 3));
  const netMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: goalNetTex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const addGoal = (signX: number) => {
    const g = new THREE.Group();
    const gx = signX * (pitchW / 2 - 1.55);
    const goalH = 1.62;
    const goalW = 4.2;
    const goalD = 1.25;
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, goalH, 8));
    const sleeveGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.24, 8));
    const barGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, goalW, 8));
    const stanGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.042, goalD * 1.15, 6));
    const p1 = new THREE.Mesh(postGeo, postMat);
    p1.position.set(0, goalH / 2, -goalW / 2);
    const p2 = new THREE.Mesh(postGeo, postMat);
    p2.position.set(0, goalH / 2, goalW / 2);
    const s1 = new THREE.Mesh(sleeveGeo, postSleeveMat);
    s1.position.set(0, 0.12, -goalW / 2);
    const s2 = new THREE.Mesh(sleeveGeo, postSleeveMat);
    s2.position.set(0, 0.12, goalW / 2);
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, goalH, 0);
    // Back stanchion support frames
    [-goalW / 2, goalW / 2].forEach((sz) => {
      const groundBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(goalD, 0.05, 0.05)), postMat);
      groundBar.position.set(signX * (goalD / 2), 0.03, sz);
      const backBar = new THREE.Mesh(stanGeo, postMat);
      backBar.rotation.z = signX * 0.56;
      backBar.position.set(signX * (goalD * 0.72), goalH * 0.52, sz);
      g.add(groundBar, backBar);
    });
    // Crisp woven mesh net faces (back, roof, 2 sides — open facing pitch!)
    const backNet = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(goalW, goalH)), netMat);
    backNet.rotation.y = Math.PI / 2;
    backNet.position.set(signX * goalD, goalH / 2, 0);
    const topNet = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(goalD, goalW)), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(signX * (goalD / 2), goalH, 0);
    const sideNetL = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(goalD, goalH)), netMat);
    sideNetL.position.set(signX * (goalD / 2), goalH / 2, -goalW / 2);
    const sideNetR = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(goalD, goalH)), netMat);
    sideNetR.position.set(signX * (goalD / 2), goalH / 2, goalW / 2);
    g.add(p1, p2, s1, s2, bar, backNet, topNet, sideNetL, sideNetR);
    g.position.set(gx, 0.02, 0);
    scene.add(g);
  };
  addGoal(-1);
  addGoal(1);

  // Ball-stop netting fences behind both goals (woven chain-link texture)
  const fencePostMat = makeToon('#4A5568');
  const fenceNetTex = trackTex(createWovenNetTexture('fence', 18, 5));
  const fenceMeshMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: fenceNetTex,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  [-1, 1].forEach((sx) => {
    const fx = sx * (pitchW / 2 + 1.45);
    const netPanel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 3.6)), fenceMeshMat);
    netPanel.rotation.y = Math.PI / 2;
    netPanel.position.set(fx, 1.85, 0);
    scene.add(netPanel);
    for (let k = -2; k <= 2; k++) {
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 3.8, 6)), fencePostMat);
      pole.position.set(fx, 1.9, k * 3.5);
      scene.add(pole);
    }
  });

  // Corner flags + touchline coach props (tactics board & water crate)
  const cornerFlagPoleMat = makeToon(CAMPUS_SOFT_PALETTE.offWhite);
  const cornerFlagClothMat = makeToon(primaryHex, { side: THREE.DoubleSide });
  const cornerFlags: THREE.Mesh[] = [];
  const cfPoleGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.028, 1.05, 6));
  const cfClothGeo = trackGeo(new THREE.PlaneGeometry(0.36, 0.24));
  cfClothGeo.translate(0.18, 0, 0);
  [
    [-pitchW / 2 + 1.48, -pitchD / 2 + 1.18],
    [pitchW / 2 - 1.48, -pitchD / 2 + 1.18],
    [-pitchW / 2 + 1.48, pitchD / 2 - 1.18],
    [pitchW / 2 - 1.48, pitchD / 2 - 1.18],
  ].forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(cfPoleGeo, cornerFlagPoleMat);
    pole.position.set(cx, 0.54, cz);
    const cloth = new THREE.Mesh(cfClothGeo, cornerFlagClothMat);
    cloth.position.set(cx, 0.94, cz);
    scene.add(pole, cloth);
    cornerFlags.push(cloth);
  });

  // Coach folding tactics whiteboard on tripod + water bottle crate beside dugout
  const easelGroup = new THREE.Group();
  const easelBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.78, 0.06)), makeToon(CAMPUS_SOFT_PALETTE.offWhite));
  easelBoard.position.y = 1.25;
  const easelPitch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.62, 0.07)), makeToon('#4E6E47'));
  easelPitch.position.y = 1.25;
  const easelLegGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.32, 6));
  const easelLegMat = makeToon('#475569');
  [
    [-0.36, 0.14, 0.12],
    [0.36, 0.14, -0.12],
    [0, -0.26, 0],
  ].forEach(([lx, lz, rz]) => {
    const leg = new THREE.Mesh(easelLegGeo, easelLegMat);
    leg.position.set(lx, 0.62, lz);
    leg.rotation.z = rz;
    easelGroup.add(leg);
  });
  easelGroup.add(easelBoard, easelPitch);
  easelGroup.position.set(4.1, 0.02, -5.0);
  easelGroup.rotation.y = 0.25;
  scene.add(easelGroup);

  const crateGroup = new THREE.Group();
  const crateBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.26, 0.44)), makeToon(primaryHex));
  crateBody.position.y = 0.14;
  const bottleGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 6));
  const bottleMat = makeToon(CAMPUS_SOFT_PALETTE.bibCyan);
  [-0.2, 0, 0.2].forEach((bx) => {
    [-0.09, 0.09].forEach((bz) => {
      const b = new THREE.Mesh(bottleGeo, bottleMat);
      b.position.set(bx, 0.3, bz);
      crateGroup.add(b);
    });
  });
  crateGroup.add(crateBody);
  crateGroup.position.set(-2.6, 0.02, -(pitchD / 2 + 0.1));
  scene.add(crateGroup);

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
  const coneMat = makeToon(CAMPUS_SOFT_PALETTE.coneOrange);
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

  // Shared softened pixel-art sprite texture cache, geometry & ground shadow disc
  const pixelSpriteCache = new PixelPlayerTextureCache(trackTex, 320);
  const spritePlaneGeo = trackGeo(new THREE.PlaneGeometry(1.78, 1.78));
  const spriteShadowGeo = trackGeo(new THREE.CircleGeometry(0.46, 14));
  const spriteShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#1A241E',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  const trainingActors: PixelSpriteActor[] = [];
  const defaultCamInfo: CampusCameraBillboardInfo = {
    yawRad: 0,
    tiltXRad: -0.45,
    dirX: 0,
    dirZ: -1,
  };
  let lastCamInfo: CampusCameraBillboardInfo = defaultCamInfo;
  const initAmbientHex = resolvePixelSpriteAmbientTint('day', 'clear');

  const spawnTrainingActor = (
    role: PixelSpriteRole,
    jerseyHex: string,
    shortsHex: string,
    skinHex: string,
    scale: number,
    opts?: {
      jerseySecondaryHex?: string;
      sockHex?: string;
      hairHex?: string;
      trimHex?: string;
      bibHex?: string;
      gloveHex?: string;
      propRaised?: boolean;
    }
  ) => {
    const a = createPixelSpriteActor(
      pixelSpriteCache,
      spritePlaneGeo,
      spriteShadowGeo,
      spriteShadowMat,
      role,
      jerseyHex,
      shortsHex,
      skinHex,
      scale,
      trackMat,
      { ...opts, ambientHex: initAmbientHex }
    );
    trainingActors.push(a);
    return a;
  };

  // Group A: 6 Passing/Positional Drill Players (Club Kit) + 1..3 Pressers (Softened Lime Bibs)
  const rondoRing: PixelSpriteActor[] = [];
  for (let i = 0; i < 6; i++) {
    const p = spawnTrainingActor(
      'outfield',
      primaryHex,
      secondaryHex,
      SKIN_TONES[i % SKIN_TONES.length],
      playerScale,
      { sockHex: secondaryHex }
    );
    const ang = (i / 6) * Math.PI * 2;
    p.group.position.set(
      rondoCenter.x + Math.cos(ang) * rondoRadius,
      0.02,
      rondoCenter.z + Math.sin(ang) * rondoRadius
    );
    p.facingRad = Math.atan2(rondoCenter.x - p.group.position.x, rondoCenter.z - p.group.position.z);
    scene.add(p.group);
    rondoRing.push(p);
  }
  const presserCount = tacticProfile.pressersCount;
  const rondoPressers: PixelSpriteActor[] = [];
  for (let i = 0; i < presserCount; i++) {
    const p = spawnTrainingActor(
      'sub',
      CAMPUS_SOFT_PALETTE.bibLime,
      CAMPUS_SOFT_PALETTE.charcoal,
      SKIN_TONES[(i + 2) % SKIN_TONES.length],
      playerScale,
      { bibHex: CAMPUS_SOFT_PALETTE.bibLime, sockHex: CAMPUS_SOFT_PALETTE.charcoal }
    );
    scene.add(p.group);
    rondoPressers.push(p);
  }

  // Group B: 3 Touchline Shuttle Sprinters
  const sprinters: PixelSpriteActor[] = [];
  for (let i = 0; i < 3; i++) {
    const p = spawnTrainingActor(
      i === 1 ? 'sub' : 'outfield',
      i === 1 ? CAMPUS_SOFT_PALETTE.bibCyan : primaryHex,
      CAMPUS_SOFT_PALETTE.charcoal,
      SKIN_TONES[(i + 1) % SKIN_TONES.length],
      playerScale,
      { bibHex: i === 1 ? CAMPUS_SOFT_PALETTE.bibCyan : undefined, sockHex: CAMPUS_SOFT_PALETTE.offWhite }
    );
    scene.add(p.group);
    sprinters.push(p);
  }

  // Group C: East Penalty Box Finishing Drill (Striker + Coach + Diving Goalkeeper!)
  const striker = spawnTrainingActor('outfield', primaryHex, secondaryHex, SKIN_TONES[0], playerScale, {
    hairHex: '#4A3426',
    sockHex: secondaryHex,
  });
  const coach = spawnTrainingActor(
    'coach',
    CAMPUS_SOFT_PALETTE.charcoal,
    CAMPUS_SOFT_PALETTE.slateDark,
    SKIN_TONES[1],
    playerScale,
    { hairHex: '#4A5568', propRaised: true }
  );
  const goalkeeper = spawnTrainingActor(
    'gk',
    CAMPUS_SOFT_PALETTE.gkGold,
    CAMPUS_SOFT_PALETTE.charcoal,
    SKIN_TONES[3],
    playerScale,
    { sockHex: CAMPUS_SOFT_PALETTE.charcoal, hairHex: '#2B313B', gloveHex: CAMPUS_SOFT_PALETTE.offWhite }
  );
  coach.group.position.set(5.4, 0.02, -4.4);
  coach.facingRad = Math.PI * 0.25;
  scene.add(striker.group, coach.group, goalkeeper.group);

  // Group D: Youth Academy Incubator Prospects (Softened Cyan Academy Bibs)
  const youthTotal = Math.min(5, Math.max(0, Math.round(config.youthCount ?? 0)));
  const youthPlayers: Array<{ actor: PixelSpriteActor; baseX: number; baseZ: number; phase: number }> = [];
  for (let i = 0; i < youthTotal; i++) {
    const yp = spawnTrainingActor(
      'sub',
      CAMPUS_SOFT_PALETTE.bibCyan,
      CAMPUS_SOFT_PALETTE.charcoal,
      SKIN_TONES[(i + 1) % SKIN_TONES.length],
      0.82,
      { bibHex: CAMPUS_SOFT_PALETTE.bibCyan, sockHex: CAMPUS_SOFT_PALETTE.offWhite }
    );
    const bx = -10.8 + (i % 3) * 1.9;
    const bz = -6.2 + Math.floor(i / 3) * 1.65;
    yp.group.position.set(bx, 0.02, bz);
    scene.add(yp.group);
    youthPlayers.push({ actor: yp, baseX: bx, baseZ: bz, phase: i * 1.3 });
  }

  // Group E: Medical Wing Rehab Joggers (Softened Orange Medical Recovery Vests)
  const rehabTotal = Math.min(3, Math.max(0, Math.round(config.activeInjuryCount ?? 0)));
  const rehabJoggers: Array<{ actor: PixelSpriteActor; laneZ: number; phase: number }> = [];
  for (let i = 0; i < rehabTotal; i++) {
    const rp = spawnTrainingActor(
      'sub',
      CAMPUS_SOFT_PALETTE.bibOrange,
      CAMPUS_SOFT_PALETTE.slateDark,
      SKIN_TONES[(i + 3) % SKIN_TONES.length],
      0.9,
      { bibHex: CAMPUS_SOFT_PALETTE.bibOrange, sockHex: CAMPUS_SOFT_PALETTE.offWhite }
    );
    scene.add(rp.group);
    rehabJoggers.push({ actor: rp, laneZ: -9.8 + i * 0.65, phase: i * 1.9 });
  }

  // Group F: Tier 1 Open-Session Fans + Optional Training Complex L1/L2 Expansions
  const tcUpgrades = normalizeCampusUpgrades(config.campusUpgrades);
  const tcLevel = tcUpgrades.trainingComplex;

  if (tcLevel >= 1) {
    // L1: Second Floodlit Mini-Pitch & Rebound Board on the West Apron
    const miniGroup = new THREE.Group();
    const miniTurf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.6, 0.08, 12.6)),
      makeToon('#497343', tpTurfTex ? { map: tpTurfTex } : undefined)
    );
    const miniLineMat = makeToon(CAMPUS_SOFT_PALETTE.offWhite);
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
    const miniGoalMat = makeToon(CAMPUS_SOFT_PALETTE.offWhite);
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
      makeToon(CAMPUS_SOFT_PALETTE.offWhite)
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
    actor: PixelSpriteActor;
    baseY: number;
    phase: number;
    holdsScarf: boolean;
    holdsFlag: boolean;
    facingYaw: number;
    cheerBias: number;
  }> = [];
  if (fanCount > 0) {
    const railMat = makeToon('#3A4656');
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
    const scarfSecondaryMat = makeToon(secondaryHex === primaryHex ? CAMPUS_SOFT_PALETTE.gkGold : secondaryHex);
    const poleMat = makeToon(CAMPUS_SOFT_PALETTE.slateLight);

    const countToSpawn = Math.min(fanSlots.length, fanCount);
    for (let i = 0; i < countToSpawn; i++) {
      const slot = fanSlots[i];
      const topColor = casualTops[i % casualTops.length];
      const pantColor = casualTrousers[i % casualTrousers.length];
      const scale = 0.88 + (i % 3) * 0.04;
      const fan = spawnTrainingActor(
        i % 4 === 0 ? 'steward' : 'presenter',
        topColor,
        pantColor,
        SKIN_TONES[(i + 1) % SKIN_TONES.length],
        scale,
        {
          hairHex: PERSON_HAIR_PALETTE[i % PERSON_HAIR_PALETTE.length],
          sockHex: pantColor,
          trimHex: i % 2 === 0 ? primaryHex : secondaryHex,
        }
      );

      // Add subtle raised club scarf banner or pennant for open-training atmosphere
      const holdsScarf = i === 1 || i === 5 || i === 9 || i === 12;
      const holdsFlag = !holdsScarf && (i === 2 || i === 6);
      if (holdsScarf) {
        const banner = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.92 * scale, 0.2 * scale, 0.04 * scale)),
          i % 2 === 1 ? scarfPrimaryMat : scarfSecondaryMat
        );
        banner.position.set(0, 1.72 * scale, 0.06 * scale);
        fan.propGroup = new THREE.Group();
        fan.propGroup.add(banner);
        fan.group.add(fan.propGroup);
      } else if (holdsFlag) {
        const pg = new THREE.Group();
        const staff = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.05 * scale, 5)),
          poleMat
        );
        staff.position.set(0.32 * scale, 1.48 * scale, 0.04 * scale);
        const flag = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.46 * scale, 0.26 * scale, 0.03 * scale)),
          scarfPrimaryMat
        );
        flag.position.set(0.55 * scale, 1.84 * scale, 0.04 * scale);
        pg.add(staff, flag);
        fan.propGroup = pg;
        fan.group.add(pg);
      }

      fan.group.position.set(slot.x, 0.06, slot.z);
      fan.facingRad = slot.yaw;
      scene.add(fan.group);

      trainingFans.push({
        actor: fan,
        baseY: 0.06,
        phase: i * 1.15,
        holdsScarf,
        holdsFlag,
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
    const tintHex = resolvePixelSpriteAmbientTint(isDaytime ? 'day' : 'night', 'clear');
    for (let i = 0; i < trainingActors.length; i++) {
      trainingActors[i].spriteMat.color.set(tintHex);
    }
  };

  const animateFrame = (
    tSec: number,
    dt: number,
    _isDaytime: boolean,
    camInfo?: CampusCameraBillboardInfo
  ) => {
    const cam = camInfo ?? lastCamInfo;
    lastCamInfo = cam;
    boardTex.offset.x = (boardTex.offset.x + dt * 0.04) % 1;

    // Gentle breeze on corner flags
    for (let i = 0; i < cornerFlags.length; i++) {
      cornerFlags[i].rotation.y = Math.sin(tSec * 2.6 + i * 1.3) * 0.25 + 0.35;
    }

    // 1. Passing Rondo / Tactical Philosophy Drill
    const passDuration = Math.max(0.62, 1.12 * tacticProfile.passTempoMult);
    const passIdx = Math.floor(tSec / passDuration);
    const passFrac = (tSec % passDuration) / passDuration;
    const fromIdx = (passIdx * 2) % 6;
    const toIdx = ((passIdx + 1) * 2 + (passIdx % 3 === 0 ? 1 : 0)) % 6;

    const ringRotOffset = tacticProfile.key === 'total_football' ? tSec * 0.22 : 0;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + ringRotOffset;
      const p = rondoRing[i];
      p.group.position.set(
        rondoCenter.x + Math.cos(ang) * rondoRadius,
        0.02,
        rondoCenter.z + Math.sin(ang) * rondoRadius
      );
      p.facingRad = Math.atan2(rondoCenter.x - p.group.position.x, rondoCenter.z - p.group.position.z);
    }

    const fromP = rondoRing[fromIdx].group.position;
    const toP = rondoRing[toIdx].group.position;
    const bx = fromP.x + (toP.x - fromP.x) * passFrac;
    const bz = fromP.z + (toP.z - fromP.z) * passFrac;
    const passArc = tacticProfile.key === 'tiki_taka' ? 0.14 : tacticProfile.key === 'direct_counter' ? 0.56 : 0.34;
    const by = 0.24 + Math.sin(passFrac * Math.PI) * passArc;
    rondoBall.position.set(bx, by, bz);

    rondoRing.forEach((p, idx) => {
      updatePixelSpriteActor(p, pixelSpriteCache, cam, {
        speed: idx === fromIdx ? 0.3 : 0.2,
        stridePhase: tSec * 4.5 + idx * 1.1,
        kickTimer: idx === fromIdx && passFrac < 0.24 ? 0.24 - passFrac : 0,
        bobY: Math.abs(Math.sin(tSec * 3.8 + idx)) * 0.04,
      });
    });

    // 1..3 softened lime-bib pressers chasing the Rondo ball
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
      p.facingRad = Math.atan2(bx - targetX, bz - targetZ);
      updatePixelSpriteActor(p, pixelSpriteCache, cam, {
        speed: 1.8 * speedMult,
        stridePhase: tSec * 9.5 * speedMult + idx * 2,
        bobY: Math.abs(Math.sin(tSec * 9.5 * speedMult + idx * 2)) * 0.05,
      });
    });

    // 2. Touchline Cone Slalom & Shuttle Sprints
    const sprintSpeed = 0.34 * tacticProfile.sprintMult;
    sprinters.forEach((p, idx) => {
      const cycle = (tSec * sprintSpeed + idx * 0.33) % 1;
      const forward = cycle < 0.5;
      const u = forward ? cycle * 2 : (1 - cycle) * 2;
      const sx = -11.2 + u * 12.2;
      const sz = 5.6 + Math.sin(u * Math.PI * 5) * 0.72 + (idx - 1) * 0.95;
      p.group.position.set(sx, 0.02, sz);
      p.facingRad = forward ? Math.PI / 2 : -Math.PI / 2;
      updatePixelSpriteActor(p, pixelSpriteCache, cam, {
        speed: 2.2 * tacticProfile.sprintMult,
        stridePhase: tSec * 12.0 * tacticProfile.sprintMult + idx * 1.7,
        bobY: Math.abs(Math.sin(tSec * 12.0 * tacticProfile.sprintMult + idx * 1.7)) * 0.06,
      });
    });

    // 2B. Youth Academy Prospects quick footwork drills near Academy Wing
    for (let i = 0; i < youthPlayers.length; i++) {
      const yp = youthPlayers[i];
      const step = Math.sin(tSec * 2.2 + yp.phase) * 0.65;
      yp.actor.group.position.set(yp.baseX + step, 0.02, yp.baseZ + Math.cos(tSec * 1.8 + yp.phase) * 0.35);
      yp.actor.facingRad = Math.cos(tSec * 2.2 + yp.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      updatePixelSpriteActor(yp.actor, pixelSpriteCache, cam, {
        speed: 1.2,
        stridePhase: tSec * 8.2 + yp.phase,
        bobY: Math.abs(Math.sin(tSec * 8.2 + yp.phase)) * 0.04,
      });
    }

    // 2C. Medical Rehab Joggers doing steady recovery laps outside Medical Wing
    for (let i = 0; i < rehabJoggers.length; i++) {
      const rj = rehabJoggers[i];
      const wave = Math.sin(tSec * 0.42 + rj.phase);
      const dir = Math.cos(tSec * 0.42 + rj.phase);
      rj.actor.group.position.set(10.2 + wave * 3.1, 0.02, rj.laneZ);
      rj.actor.facingRad = dir >= 0 ? Math.PI / 2 : -Math.PI / 2;
      updatePixelSpriteActor(rj.actor, pixelSpriteCache, cam, {
        speed: 0.9,
        stridePhase: tSec * 5.2 + rj.phase,
        bobY: Math.abs(Math.sin(tSec * 5.2 + rj.phase)) * 0.035,
      });
    }

    // Coach standing attentively holding clipboard near finishing drill
    updatePixelSpriteActor(coach, pixelSpriteCache, cam, {
      speed: 0,
      stridePhase: 0,
      bobY: Math.sin(tSec * 2.4) * 0.015,
    });

    // 3. East Penalty Box Shooting & Goalkeeper Diving Drill
    const shotCycle = (tSec % 3.6) / 3.6;
    const goalX = pitchW / 2 - 1.55;
    if (shotCycle < 0.42) {
      const f = shotCycle / 0.42;
      const sx = 5.0 + f * 3.4;
      const sz = 1.4 - f * 1.1;
      striker.group.position.set(sx, 0.02, sz);
      striker.facingRad = Math.PI / 2;
      updatePixelSpriteActor(striker, pixelSpriteCache, cam, {
        speed: 1.8,
        stridePhase: tSec * 10,
        bobY: Math.abs(Math.sin(tSec * 10)) * 0.05,
      });
      shotBall.position.set(8.6, 0.24, 0.2);
      goalkeeper.group.position.set(goalX - 0.55, 0.02, Math.sin(tSec * 3.5) * 0.45);
      goalkeeper.facingRad = -Math.PI / 2;
      updatePixelSpriteActor(goalkeeper, pixelSpriteCache, cam, {
        speed: 0.7,
        stridePhase: tSec * 5,
      });
    } else if (shotCycle < 0.76) {
      const f = (shotCycle - 0.42) / 0.34;
      const aimZ = Math.floor(tSec / 3.6) % 2 === 0 ? 1.35 : -1.35;
      const bx2 = 8.6 + f * (goalX - 8.2);
      const bz2 = 0.2 + f * (aimZ - 0.2);
      const by2 = 0.24 + Math.sin(f * Math.PI) * 1.22;
      shotBall.position.set(bx2, by2, bz2);
      striker.group.position.set(8.4 + f * 0.8, 0.02, 0.3);
      striker.facingRad = Math.PI / 2;
      updatePixelSpriteActor(striker, pixelSpriteCache, cam, {
        speed: 0.2,
        stridePhase: f * 4,
        kickTimer: f < 0.45 ? 0.3 : 0,
      });

      const diveSign = aimZ > 0 ? 1 : -1;
      const divePeak = Math.sin(Math.min(1, f * 1.25) * Math.PI);
      goalkeeper.group.position.set(goalX - 0.55, 0.02, diveSign * f * 1.25);
      goalkeeper.facingRad = -Math.PI / 2;
      updatePixelSpriteActor(goalkeeper, pixelSpriteCache, cam, {
        speed: 1.5,
        stridePhase: f * 6,
        diveBlend: divePeak,
        bobY: divePeak * 0.36,
      });
    } else {
      const f = (shotCycle - 0.76) / 0.24;
      striker.group.position.set(9.2 - f * 4.2, 0.02, 0.3 + f * 1.1);
      striker.facingRad = -Math.PI / 2;
      updatePixelSpriteActor(striker, pixelSpriteCache, cam, {
        speed: 1.1,
        stridePhase: tSec * 7.5,
        bobY: Math.abs(Math.sin(tSec * 7.5)) * 0.04,
      });
      goalkeeper.group.position.set(goalX - 0.55, 0.02, 0);
      goalkeeper.facingRad = -Math.PI / 2;
      updatePixelSpriteActor(goalkeeper, pixelSpriteCache, cam, {
        speed: 0,
        stridePhase: 0,
      });
      shotBall.position.set(8.6, 0.24, 0.2);
    }

    // 4. Tier 1 Open-Session Fans swaying, waving scarves & cheering shots
    const isCheeringShot = shotCycle >= 0.56 && shotCycle < 0.78;
    for (let i = 0; i < trainingFans.length; i++) {
      const f = trainingFans[i];
      const sway = Math.sin(tSec * 2.1 + f.phase);
      const cheerBounce = isCheeringShot
        ? Math.abs(Math.sin(tSec * 8.5 + f.phase)) * 0.14 * f.cheerBias
        : Math.abs(sway) * 0.025;
      f.actor.group.position.y = f.baseY;
      f.actor.facingRad = f.facingYaw;
      updatePixelSpriteActor(f.actor, pixelSpriteCache, cam, {
        speed: 0,
        stridePhase: 0,
        armsUp: isCheeringShot && (f.holdsScarf || i % 2 === 0) ? 0.8 : 0,
        bobY: cheerBounce,
      });
      if (f.actor.propGroup) {
        f.actor.propGroup.rotation.y = cam.yawRad;
        f.actor.propGroup.position.y = cheerBounce + (f.holdsFlag ? Math.sin(tSec * 4.5 + f.phase) * 0.04 : 0);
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

  // Travertine / Limestone Architectural Plaza Plinth with proper paver texture (not road tarmac!)
  const plazaW = 19 + lvl * 2.4;
  const plazaD = 15.5 + lvl * 0.9;
  const plazaPaverTex = trackTex(createLimestonePlazaTexture(Math.round(plazaW / 3.6), Math.round(plazaD / 3.6)));
  const plinthMat = makeToon('#FFFFFF', { map: plazaPaverTex });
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
    // Rooftop HVAC & skylight trim for architectural realism
    const eHvac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.36, 0.85)), makeToon(CAMPUS_SOFT_PALETTE.slateLight));
    eHvac.position.set(ex - ew * 0.22, 0.38 + eh + 0.4, -2.5);
    const eSkylight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.16, 1.1)), towerGlassMat);
    eSkylight.position.set(ex + ew * 0.18, 0.38 + eh + 0.3, -1.4);
    // Glazed Skybridge connecting Main Tower to East Wing
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 1.1, 1.6)), towerGlassMat);
    bridge.position.set(mainW / 2 + 0.65, 0.38 + Math.min(eh - 0.9, 2.6), -2.0);
    scene.add(eastWing, eastGlass, eastRoof, eHvac, eSkylight, bridge);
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
    const wHvac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.34, 0.8)), makeToon(CAMPUS_SOFT_PALETTE.slateLight));
    wHvac.position.set(wx + ww * 0.2, 0.38 + wh + 0.39, -2.45);
    const bridgeW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 1.1, 1.6)), towerGlassMat);
    bridgeW.position.set(-(mainW / 2 + 0.65), 0.38 + Math.min(wh - 0.9, 2.6), -2.0);
    scene.add(westWing, westGlass, westRoof, wHvac, bridgeW);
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

  // 7. L4+ Executive Reflecting Pool (animated caustic shimmer) & Woven Cloth Club Flags
  let waterMat: THREE.MeshStandardMaterial | null = null;
  let waterTex: THREE.CanvasTexture | null = null;
  if (spec.hasReflectionPool || lvl >= 4) {
    const basin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.24, 3.2)), stoneMat);
    basin.position.set(0, 0.44, 4.4);
    waterTex = trackTex(createWaterRippleTexture());
    waterMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: waterTex,
        color: '#88C8E6',
        roughness: 0.18,
        metalness: 0.35,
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
  const flagPoleMat = makeToon(CAMPUS_SOFT_PALETTE.slateLight);
  const flagTexA = trackTex(createClubFlagTexture(primaryHex, secondaryHex));
  const flagTexB = trackTex(
    createClubFlagTexture(secondaryHex === '#18191F' ? CAMPUS_SOFT_PALETTE.brass : secondaryHex, primaryHex)
  );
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
    const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 8)), goldAccentMat);
    finial.position.y = 4.45;
    const clothGeo = trackGeo(new THREE.PlaneGeometry(1.85, 1.05, 5, 1));
    clothGeo.translate(0.925, 0, 0);
    const clothMat = makeToon('#FFFFFF', {
      map: idx % 2 === 0 ? flagTexA : flagTexB,
      side: THREE.DoubleSide,
    });
    const cloth = new THREE.Mesh(clothGeo, clothMat);
    cloth.position.set(0, 3.7, 0);
    g.add(pole, finial, cloth);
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

  // 7B. Late-Game Visible Campus Upgrades (Photovoltaic Solar Microgrid L1/L2)
  const hqUpgrades = normalizeCampusUpgrades(config.campusUpgrades);
  let windTurbineRotor: THREE.Group | null = null;

  if (hqUpgrades.greenSolarCampus >= 1) {
    // L1: Photovoltaic Solar Arrays with crisp cell-grid & busbar texture
    const solarTex = trackTex(createSolarPanelTexture());
    const solarPanelMat = trackMat(
      new THREE.MeshStandardMaterial({ map: solarTex, color: '#DCE6F2', roughness: 0.28, metalness: 0.45 })
    );
    const solarFrameMat = makeToon(CAMPUS_SOFT_PALETTE.slateLight);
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
      const charger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.15, 0.28)), makeToon(CAMPUS_SOFT_PALETTE.offWhite));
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
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.36, 13.5, 10)), makeToon(CAMPUS_SOFT_PALETTE.offWhite));
    mast.position.set(turbineX, 6.75, turbineZ);
    const hubGroup = new THREE.Group();
    hubGroup.position.set(turbineX, 13.5, turbineZ + 0.35);
    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.72, 10)), makeToon('#2D9A72'));
    nose.rotation.x = Math.PI / 2;
    hubGroup.add(nose);
    for (let b = 0; b < 3; b++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 3.6, 0.08)), makeToon(CAMPUS_SOFT_PALETTE.offWhite));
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

  // 9. Living Detailed Club-Livery Team Coach Bus & Executive Sedan with Ground Shadows
  const vehicleShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#171E28',
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    })
  );
  const busGroup = new THREE.Group();
  const busShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.3, 2.1)), vehicleShadowMat);
  busShadow.rotation.x = -Math.PI / 2;
  busShadow.position.y = 0.04;
  const busBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 1.58, 1.78)), clubAccentMat);
  busBody.position.y = 1.04;
  const busStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.86, 0.22, 1.82)),
    makeToon(secondaryHex === '#18191F' ? CAMPUS_SOFT_PALETTE.brass : secondaryHex)
  );
  busStripe.position.y = 0.78;
  const busRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.16, 1.68)), makeToon(CAMPUS_SOFT_PALETTE.offWhite));
  busRoof.position.y = 1.9;
  const busAcPod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.18, 0.95)), makeToon(CAMPUS_SOFT_PALETTE.slateLight));
  busAcPod.position.set(-0.6, 2.04, 0);
  const busGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.56, 1.83)), makeToon('#243347'));
  busGlass.position.y = 1.36;
  const busFrontGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.88, 1.56)), makeToon('#243347'));
  busFrontGlass.position.set(2.91, 1.3, 0);
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12));
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.27, 8));
  hubGeo.rotateX(Math.PI / 2);
  const wheelMat = makeToon('#252C36');
  const hubMat = makeToon(CAMPUS_SOFT_PALETTE.slateLight);
  [
    [-1.95, 0.9],
    [-1.95, -0.9],
    [1.85, 0.9],
    [1.85, -0.9],
  ].forEach(([wx, wz]) => {
    const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
    wMesh.position.set(wx, 0.36, wz);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.set(wx, 0.36, wz);
    busGroup.add(wMesh, hub);
  });
  const headlightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F6E8A6' }));
  const taillightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#C84B4B' }));
  [-0.56, 0.56].forEach((hz) => {
    const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.16, 0.24)), headlightMat);
    hl.position.set(2.92, 0.62, hz);
    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.16, 0.22)), taillightMat);
    tl.position.set(-2.92, 0.62, hz);
    busGroup.add(hl, tl);
  });
  busGroup.add(busShadow, busBody, busStripe, busRoof, busAcPod, busGlass, busFrontGlass);
  busGroup.position.set(-14, 0.03, 10.15);
  scene.add(busGroup);

  // Executive Sedan gliding in opposite lane (with wheels, alloy hubs, glass & lights)
  const carGroup = new THREE.Group();
  const carShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.0, 1.55)), vehicleShadowMat);
  carShadow.rotation.x = -Math.PI / 2;
  carShadow.position.y = 0.04;
  const carBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.5, 1.24)), makeToon('#2E3A4B'));
  carBase.position.y = 0.48;
  const carCabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.42, 1.1)), makeToon('#3B4B5F'));
  carCabin.position.set(0.12, 0.9, 0);
  const carGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.46, 0.28, 1.14)), makeToon('#6E8FA8'));
  carGlass.position.set(0.12, 0.88, 0);
  const carWheelGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10));
  carWheelGeo.rotateX(Math.PI / 2);
  [
    [-0.86, 0.62],
    [-0.86, -0.62],
    [0.86, 0.62],
    [0.86, -0.62],
  ].forEach(([cx, cz]) => {
    const cw = new THREE.Mesh(carWheelGeo, wheelMat);
    cw.position.set(cx, 0.24, cz);
    carGroup.add(cw);
  });
  [-0.38, 0.38].forEach((hz) => {
    const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.2)), headlightMat);
    hl.position.set(-1.36, 0.48, hz);
    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.2)), taillightMat);
    tl.position.set(1.36, 0.48, hz);
    carGroup.add(hl, tl);
  });
  carGroup.add(carShadow, carBase, carCabin, carGlass);
  carGroup.position.set(16, 0.03, 12.65);
  scene.add(carGroup);

  // 10. Softened Pixel-Art Strolling Supporters & Club Executives on the Plaza
  const hqPixelCache = new PixelPlayerTextureCache(trackTex, 180);
  const hqSpritePlaneGeo = trackGeo(new THREE.PlaneGeometry(1.78, 1.78));
  const hqShadowGeo = trackGeo(new THREE.CircleGeometry(0.46, 12));
  const hqShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#20262E',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  const hqActors: PixelSpriteActor[] = [];
  const defaultHqCam: CampusCameraBillboardInfo = {
    yawRad: 0,
    tiltXRad: -0.45,
    dirX: 0,
    dirZ: -1,
  };
  let lastHqCam: CampusCameraBillboardInfo = defaultHqCam;
  const hqInitAmbient = resolvePixelSpriteAmbientTint('day', 'clear');

  const isUltraStrikeHQ = config.activeRareStadiumEvent?.type === 'ultra_strike';
  const isVipGalaHQ =
    config.activeRareStadiumEvent?.type === 'corporate_sponsor_summit' ||
    Boolean(config.isProsperous && config.isPublic && !config.financialDistress && !isUltraStrikeHQ);
  const isAusterityHQ = Boolean(config.financialDistress) && !isVipGalaHQ;

  const walkers: Array<{ actor: PixelSpriteActor; pathX: number; pathZ: number; spanX: number; speed: number; phase: number }> = [];
  const walkerCount = isAusterityHQ
    ? Math.max(2, 2 + Math.floor(lvl / 2))
    : isVipGalaHQ
    ? 6 + lvl
    : 4 + lvl;
  for (let i = 0; i < walkerCount; i++) {
    const isFan = isVipGalaHQ ? i % 3 === 0 : i % 2 === 0;
    const actor = createPixelSpriteActor(
      hqPixelCache,
      hqSpritePlaneGeo,
      hqShadowGeo,
      hqShadowMat,
      isFan ? 'outfield' : 'presenter',
      isFan ? primaryHex : isVipGalaHQ ? CAMPUS_SOFT_PALETTE.charcoal : CAMPUS_SOFT_PALETTE.slateDark,
      isFan ? secondaryHex : CAMPUS_SOFT_PALETTE.charcoal,
      SKIN_TONES[i % SKIN_TONES.length],
      0.84,
      trackMat,
      {
        hairHex: PERSON_HAIR_PALETTE[(i + 1) % PERSON_HAIR_PALETTE.length],
        trimHex: isVipGalaHQ ? CAMPUS_SOFT_PALETTE.brass : primaryHex,
        sockHex: CAMPUS_SOFT_PALETTE.charcoal,
        ambientHex: hqInitAmbient,
      }
    );
    hqActors.push(actor);
    scene.add(actor.group);
    walkers.push({
      actor,
      pathX: (i - walkerCount / 2) * 2.2,
      pathZ: 2.3 + (i % 3) * 1.75,
      spanX: 3.2 + (i % 3) * 1.3,
      speed: 0.36 + (i % 4) * 0.09,
      phase: i * 1.45,
    });
  }

  // 10B. Ultra Strike Supporter Protest Pickets Outside HQ Entrance
  const protesters: Array<{ actor: PixelSpriteActor; baseX: number; baseZ: number; phase: number }> = [];
  if (isUltraStrikeHQ) {
    const signBoardMat = makeToon(CAMPUS_SOFT_PALETTE.offWhite);
    const signBarMat = makeToon('#B84040');
    const stickMat = makeToon('#6D4C32');
    for (let i = 0; i < 6; i++) {
      const pr = createPixelSpriteActor(
        hqPixelCache,
        hqSpritePlaneGeo,
        hqShadowGeo,
        hqShadowMat,
        'presenter',
        CAMPUS_SOFT_PALETTE.charcoal,
        '#303846',
        SKIN_TONES[i % SKIN_TONES.length],
        0.86,
        trackMat,
        {
          hairHex: PERSON_HAIR_PALETTE[(i + 2) % PERSON_HAIR_PALETTE.length],
          trimHex: '#B84040',
          ambientHex: hqInitAmbient,
        }
      );
      const placardGroup = new THREE.Group();
      const stick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 1.35, 5)), stickMat);
      stick.position.y = 0.65;
      const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.5, 0.06)), signBoardMat);
      board.position.y = 1.28;
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.12, 0.08)), signBarMat);
      bar.position.y = 1.28;
      placardGroup.add(stick, board, bar);
      placardGroup.position.set(0.32, 0.86, 0.1);
      pr.propGroup = placardGroup;
      pr.group.add(placardGroup);

      const px = -4.2 + i * 1.68;
      const pz = plazaD / 2 + 1.55 + (i % 2) * 0.45;
      pr.group.position.set(px, 0.02, pz);
      pr.facingRad = Math.PI;
      hqActors.push(pr);
      scene.add(pr.group);
      protesters.push({ actor: pr, baseX: px, baseZ: pz, phase: i * 1.1 });
    }
  }

  // 10C. VIP Sponsor Summit / Prosperity Gala Red Carpet + Animated Executive Helicopter!
  let vipHeliGroup: THREE.Group | null = null;
  let vipHeliRotor: THREE.Group | null = null;
  let vipTailRotor: THREE.Group | null = null;
  const heliHoverY = mainH + (lvl >= 5 ? 5.6 : 4.2);
  if (isVipGalaHQ) {
    const carpetMat = makeToon('#9E2A2B');
    const carpet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.06, 6.2)), carpetMat);
    carpet.position.set(0, 0.41, plazaD / 2 - 2.3);
    const goldEdgeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 6.2)), goldAccentMat);
    goldEdgeL.position.set(-1.32, 0.41, plazaD / 2 - 2.3);
    const goldEdgeR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 6.2)), goldAccentMat);
    goldEdgeR.position.set(1.32, 0.41, plazaD / 2 - 2.3);
    scene.add(carpet, goldEdgeL, goldEdgeR);

    vipHeliGroup = new THREE.Group();
    const fuselage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.95, 1.15)), slateMat);
    const cockpit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.05, 0.7, 1.06)),
      makeToon('#5B82A1')
    );
    cockpit.position.set(0.95, 0.06, 0);
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.66, 0.16, 1.2)), goldAccentMat);
    const tailBoom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.28, 0.26)), slateMat);
    tailBoom.position.set(-2.1, 0.12, 0);
    const tailFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.85, 0.12)), goldAccentMat);
    tailFin.position.set(-3.05, 0.38, 0);
    vipTailRotor = new THREE.Group();
    vipTailRotor.position.set(-3.05, 0.42, 0.18);
    const tBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.08, 0.04)), makeToon(CAMPUS_SOFT_PALETTE.offWhite));
    vipTailRotor.add(tBlade);

    const skidGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.08, 0.08));
    [-0.56, 0.56].forEach((sz) => {
      const skid = new THREE.Mesh(skidGeo, goldAccentMat);
      skid.position.set(0.1, -0.68, sz);
      vipHeliGroup!.add(skid);
    });
    vipHeliRotor = new THREE.Group();
    vipHeliRotor.position.set(0, 0.62, 0);
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 6)), slateMat);
    const blade1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.05, 0.16)), makeToon(CAMPUS_SOFT_PALETTE.offWhite));
    blade1.position.y = 0.12;
    const blade2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.05, 4.4)), makeToon(CAMPUS_SOFT_PALETTE.offWhite));
    blade2.position.y = 0.12;
    vipHeliRotor.add(mast, blade1, blade2);

    vipHeliGroup.add(fuselage, cockpit, stripe, tailBoom, tailFin, vipTailRotor, vipHeliRotor);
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
      waterMat.color.set(isDaytime ? '#9AD1EB' : '#2C6A94');
      waterMat.emissive.set(isDaytime ? '#000000' : isVipGalaHQ ? '#C9A242' : '#4C8EB4');
      waterMat.emissiveIntensity = isDaytime ? 0 : 0.28;
    }
    for (const m of bollardGlowMats) {
      m.color.set(isDaytime ? (isVipGalaHQ ? '#EFE098' : CAMPUS_SOFT_PALETTE.offWhite) : isAusterityHQ ? '#8896A6' : '#F4DF86');
    }
    const hqTint = resolvePixelSpriteAmbientTint(isDaytime ? 'day' : 'night', 'clear');
    for (let i = 0; i < hqActors.length; i++) {
      hqActors[i].spriteMat.color.set(hqTint);
    }
  };

  const animateFrame = (
    tSec: number,
    dt: number,
    _isDaytime: boolean,
    camInfo?: CampusCameraBillboardInfo
  ) => {
    const cam = camInfo ?? lastHqCam;
    lastHqCam = cam;

    // Scroll LED Valuation Ticker
    if (tickerTex) {
      tickerTex.offset.x = (tickerTex.offset.x + dt * (isVipGalaHQ ? 0.2 : 0.14)) % 1;
    }

    // Subtle animated water shimmer in executive reflecting pool
    if (waterTex) {
      waterTex.offset.x = (waterTex.offset.x + dt * 0.032) % 1;
      waterTex.offset.y = (waterTex.offset.y + dt * 0.018) % 1;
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
      beaconMat.color.set(on ? '#DC4A4A' : '#6F2626');
    }

    // Team Coach Bus & Executive Sedan gliding along front boulevard
    const busCycle = (tSec * 0.085) % 1;
    busGroup.position.x = -34 + busCycle * 68;
    const carCycle = (tSec * 0.14 + 0.4) % 1;
    carGroup.position.x = 34 - carCycle * 68;

    // Strolling pixel-art supporters & executives on travertine plaza
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const wave = Math.sin(tSec * w.speed + w.phase);
      const deriv = Math.cos(tSec * w.speed + w.phase);
      w.actor.group.position.set(w.pathX + wave * w.spanX, 0.38, w.pathZ);
      w.actor.facingRad = deriv >= 0 ? Math.PI / 2 : -Math.PI / 2;
      updatePixelSpriteActor(w.actor, hqPixelCache, cam, {
        speed: 0.9,
        stridePhase: tSec * 6.8 + w.phase,
        bobY: Math.abs(Math.sin(tSec * 6.8 + w.phase)) * 0.03,
      });
    }

    // Ultra Strike HQ Protest Pickets bobbing placards
    for (let i = 0; i < protesters.length; i++) {
      const pr = protesters[i];
      const chant = Math.abs(Math.sin(tSec * 4.8 + pr.phase));
      updatePixelSpriteActor(pr.actor, hqPixelCache, cam, {
        speed: 0,
        stridePhase: 0,
        armsUp: chant > 0.4 ? 0.7 : 0,
        bobY: chant * 0.08,
      });
      if (pr.actor.propGroup) {
        pr.actor.propGroup.rotation.y = cam.yawRad;
        pr.actor.propGroup.position.y = 0.86 + chant * 0.16;
      }
    }

    // Executive VIP Helicopter gentle arrival hover + spinning main & tail rotors
    if (vipHeliGroup && vipHeliRotor) {
      vipHeliRotor.rotation.y += dt * 18;
      if (vipTailRotor) vipTailRotor.rotation.z += dt * 26;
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
