/**
 * Procedural Three.js WebGL2 Interactive 3D Boardroom Builder for Football Manager Sim.
 *
 * Scales across three distinct architectural room tiers matching club stature:
 * - 'simple' (Tier 4+): Humble back-room club office with plain wooden table, folding chairs,
 *   cork whiteboard, modest wall shelf, small park-view window & single pendant dome lamp.
 * - 'modern' (Tier 2–3): Contemporary meeting room with light oak flooring, sleek white &
 *   aluminum conference table, frameless KPI TV, floating trophy shelves & linear LED bars.
 * - 'executive' (Tier 1): Flagship luxury suite with herringbone parquet, panoramic stadium
 *   curtain wall, walnut & brass-inlay table, illuminated trophy cabinet & brass chandelier.
 *
 * Zero per-frame heap allocations & full zero-leak GPU resource disposal.
 */

import * as THREE from 'three';
import type { ActiveRareStadiumEvent, Club } from '../types';
import { getClubCampusColors } from './liveSimVisualEngine';
import type { CampusWebGLSceneRig } from './campusWebGLBuilder';
import { releaseCanvasTextureMemory } from '../utils/webglSafety';
import {
  USM98_PALETTE,
  createUsm98BrickCanvas,
  createUsm98WoodPanelCanvas,
  getUsm98ArchitecturalRampBytes,
  weatherUsm98Pigment,
} from './usm98DesignSystem';
import {
  CAMPUS_SOFT_PALETTE,
  createDirectorHeadTexture,
  createUpholsteryTexture,
  createWoodGrainTexture,
  createWovenRugTexture,
} from './campusAndBoardroomTextures';

import {
  resolveBoardroomMood,
  resolveBoardroomTierStyle,
  getBoardroomTierLabel,
  type BoardroomMood,
  type BoardroomTierStyle,
} from './boardroomMood';
export {
  resolveBoardroomMood,
  resolveBoardroomTierStyle,
  getBoardroomTierLabel,
  type BoardroomMood,
  type BoardroomTierStyle,
};

export interface CampusBoardroomWebGLConfig {
  club: Club;
  managerName: string;
  clubImpactScore: number;
  trophyCount: number;
  roadmapGoalsDone: number;
  roadmapGoalsTotal: number;
  boardConfidence: number;
  hasUltimatum?: boolean;
  activeRareStadiumEvent?: ActiveRareStadiumEvent | null;
}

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

function createFloorPlankTexture(style: BoardroomTierStyle): THREE.CanvasTexture {
  const rep = style === 'simple' ? 2.4 : style === 'modern' ? 2.8 : 3.0;
  return createWoodGrainTexture(style, rep, rep);
}

function createWindowPanoramaTexture(
  primaryHex: string,
  mood: BoardroomMood,
  isDaytime: boolean,
  style: BoardroomTierStyle
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  if (!isDaytime) {
    grad.addColorStop(0, mood === 'tense' ? '#1E1322' : '#0E1729');
    grad.addColorStop(0.62, mood === 'tense' ? '#381C28' : '#1A2944');
    grad.addColorStop(1, '#263346');
  } else if (mood === 'tense') {
    grad.addColorStop(0, '#5B6A7D');
    grad.addColorStop(0.55, '#8F9EAD');
    grad.addColorStop(1, '#C5CCD4');
  } else {
    grad.addColorStop(0, '#78A7CE');
    grad.addColorStop(0.56, '#C4DAEA');
    grad.addColorStop(1, '#EFE5CC');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  // Layered soft atmospheric clouds in daylight
  if (isDaytime) {
    ctx.fillStyle = mood === 'tense' ? 'rgba(218, 224, 232, 0.26)' : 'rgba(248, 244, 236, 0.44)';
    [
      [140, 88, 120, 22],
      [215, 78, 86, 20],
      [485, 64, 150, 24],
      [560, 56, 95, 18],
      [820, 96, 130, 22],
    ].forEach(([cx, cy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // Subtle calm stars on clear night
    ctx.fillStyle = 'rgba(235, 232, 222, 0.45)';
    for (let s = 0; s < 36; s++) {
      const sx = ((s * 179 + 41) % 980) + 22;
      const sy = ((s * 83 + 19) % 140) + 18;
      ctx.fillRect(sx, sy, s % 3 === 0 ? 2.5 : 1.5, s % 3 === 0 ? 2.5 : 1.5);
    }
  }

  const drawTowerWindows = (x: number, y: number, w: number, h: number, seedBase: number) => {
    const cols = Math.max(2, Math.floor((w - 10) / 10));
    const rows = Math.max(3, Math.floor((h - 24) / 14));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = ((r * 13 + c * 7 + seedBase) % 5) > (isDaytime ? 5 : 1);
        if (!isDaytime && lit) {
          ctx.fillStyle = (r + c) % 4 === 0 ? 'rgba(182, 214, 236, 0.55)' : 'rgba(244, 216, 146, 0.62)';
          ctx.fillRect(x + 6 + c * 10, y + 10 + r * 14, 5, 6);
        } else if (isDaytime) {
          ctx.fillStyle = 'rgba(238, 242, 246, 0.16)';
          ctx.fillRect(x + 6 + c * 10, y + 10 + r * 14, 5, 8);
        }
      }
    }
  };

  if (style === 'simple') {
    // Humble local park / training pitch & layered trees outside the clubhouse window
    ctx.fillStyle = isDaytime ? '#5B7C40' : '#1E3A24';
    ctx.fillRect(0, 268, 1024, 116);
    ctx.fillStyle = isDaytime ? '#6B8B49' : '#25442A';
    ctx.fillRect(0, 294, 1024, 90);
    // Layered softer canopy tree silhouettes
    for (let i = 0; i < 11; i++) {
      const tx = 54 + i * 96;
      const ty = 250 + (i % 2) * 12;
      const tr = 44 + (i % 3) * 12;
      ctx.fillStyle = isDaytime ? '#3C5A34' : '#152A1B';
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isDaytime ? '#4D7040' : '#1B3422';
      ctx.beginPath();
      ctx.arc(tx - tr * 0.18, ty - tr * 0.16, tr * 0.68, 0, Math.PI * 2);
      ctx.fill();
    }
    // Simple low wooden grandstand roof + single pitch goalpost
    ctx.fillStyle = isDaytime ? '#4A5568' : '#222E3E';
    ctx.fillRect(340, 232, 344, 48);
    ctx.fillStyle = primaryHex;
    ctx.fillRect(340, 232, 344, 9);
    ctx.strokeStyle = isDaytime ? CAMPUS_SOFT_PALETTE.offWhite : '#8E9BAA';
    ctx.lineWidth = 4;
    ctx.strokeRect(476, 286, 72, 34);
  } else if (style === 'modern') {
    const towers: Array<[number, number, number, number]> = [
      [50, 224, 70, 160],
      [140, 240, 62, 144],
      [820, 218, 72, 166],
      [908, 236, 68, 148],
    ];
    towers.forEach(([x, y, w, h], idx) => {
      ctx.fillStyle = isDaytime ? 'rgba(72, 86, 106, 0.28)' : 'rgba(18, 28, 44, 0.78)';
      ctx.fillRect(x, y, w, h);
      drawTowerWindows(x, y, w, h, idx * 3 + 1);
    });

    ctx.fillStyle = isDaytime ? '#3C4859' : '#162132';
    ctx.fillRect(240, 250, 544, 134);
    ctx.fillStyle = primaryHex;
    ctx.fillRect(240, 266, 544, 14);
    ctx.fillStyle = isDaytime ? 'rgba(84, 148, 86, 0.34)' : 'rgba(64, 132, 92, 0.24)';
    ctx.fillRect(280, 326, 464, 58);

    [300, 724].forEach((mx) => {
      ctx.strokeStyle = isDaytime ? '#4E5D70' : '#6F7F92';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(mx, 250);
      ctx.lineTo(mx, 186);
      ctx.stroke();
      ctx.fillStyle = isDaytime ? CAMPUS_SOFT_PALETTE.offWhite : '#F4DF96';
      ctx.fillRect(mx - 12, 178, 24, 10);
      if (!isDaytime) {
        const glow = ctx.createRadialGradient(mx, 183, 4, mx, 183, 68);
        glow.addColorStop(0, 'rgba(244, 223, 150, 0.45)');
        glow.addColorStop(1, 'rgba(244, 223, 150, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mx, 183, 68, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  } else {
    const towers: Array<[number, number, number, number]> = [
      [40, 210, 56, 174],
      [110, 180, 48, 204],
      [172, 230, 62, 154],
      [790, 195, 52, 189],
      [858, 168, 60, 216],
      [930, 215, 58, 169],
    ];
    towers.forEach(([x, y, w, h], idx) => {
      ctx.fillStyle = isDaytime ? 'rgba(60, 74, 94, 0.25)' : 'rgba(16, 26, 42, 0.82)';
      ctx.fillRect(x, y, w, h);
      drawTowerWindows(x, y, w, h, idx * 5 + 2);
    });

    const bowlY = 236;
    ctx.fillStyle = isDaytime ? '#3C4859' : '#142032';
    ctx.beginPath();
    ctx.moveTo(235, 384);
    ctx.lineTo(265, bowlY + 12);
    ctx.quadraticCurveTo(512, bowlY - 32, 759, bowlY + 12);
    ctx.lineTo(789, 384);
    ctx.closePath();
    ctx.fill();

    // Subtle arched roof ribs
    ctx.strokeStyle = isDaytime ? 'rgba(234, 230, 221, 0.2)' : 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    for (let rx = 290; rx <= 734; rx += 56) {
      ctx.beginPath();
      ctx.moveTo(rx, bowlY + 18);
      ctx.lineTo(rx, 384);
      ctx.stroke();
    }

    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(268, bowlY + 42);
    ctx.quadraticCurveTo(512, bowlY + 8, 756, bowlY + 42);
    ctx.stroke();

    const masts = [285, 420, 604, 739];
    for (const mx of masts) {
      ctx.strokeStyle = isDaytime ? '#4E5D70' : '#6F7F92';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(mx, bowlY + 10);
      ctx.lineTo(mx, bowlY - 68);
      ctx.stroke();

      ctx.fillStyle = isDaytime ? CAMPUS_SOFT_PALETTE.offWhite : '#F4DF96';
      ctx.fillRect(mx - 14, bowlY - 76, 28, 11);

      if (!isDaytime) {
        const glow = ctx.createRadialGradient(mx, bowlY - 70, 4, mx, bowlY - 70, 74);
        glow.addColorStop(0, 'rgba(244, 223, 150, 0.48)');
        glow.addColorStop(1, 'rgba(244, 223, 150, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mx, bowlY - 70, 74, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = isDaytime ? 'rgba(84, 148, 86, 0.3)' : 'rgba(64, 132, 92, 0.24)';
    ctx.fillRect(280, 326, 464, 58);
  }

  // Soft horizon atmospheric haze strip
  const haze = ctx.createLinearGradient(0, 310, 0, 384);
  haze.addColorStop(0, 'rgba(235, 232, 222, 0)');
  haze.addColorStop(1, isDaytime ? 'rgba(235, 232, 222, 0.22)' : 'rgba(18, 28, 44, 0.32)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 310, 1024, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBoardroomScreenTexture(
  clubName: string,
  primaryHex: string,
  impactScore: number,
  confidence: number,
  roadmapDone: number,
  roadmapTotal: number,
  mood: BoardroomMood,
  style: BoardroomTierStyle
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  if (style === 'simple') {
    // Dry-erase committee whiteboard aesthetic for lower-league clubs (Tier 4+)
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 18px Inter, system-ui, sans-serif';
    ctx.fillText(`${clubName.toUpperCase().slice(0, 20)} · COMMITTEE NOTES`, 18, 27);

    // Marker-drawn boxes & notes
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 62, 148, 86);
    ctx.strokeRect(182, 62, 148, 86);
    ctx.strokeRect(344, 62, 148, 86);

    ctx.fillStyle = '#475569';
    ctx.font = '700 12px Inter, system-ui, sans-serif';
    ctx.fillText('TRUST', 34, 86);
    ctx.fillText('IMPACT', 196, 86);
    ctx.fillText('GOALS', 358, 86);

    ctx.fillStyle = mood === 'tense' ? '#DC2626' : '#0F172A';
    ctx.font = '900 30px ui-monospace, monospace';
    ctx.fillText(`${Math.round(confidence)}%`, 34, 130);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillText(`${Math.round(impactScore)}`, 196, 130);
    ctx.fillStyle = '#15803D';
    ctx.fillText(`${roadmapDone}/${roadmapTotal}`, 358, 130);

    // Pinned paper note & hand-drawn marker bar
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(22, 172, 118, 56);
    ctx.fillStyle = '#1E293B';
    ctx.font = '700 12px Inter, system-ui, sans-serif';
    ctx.fillText('NEXT MEETING', 30, 194);
    ctx.fillText('Budget check', 30, 214);

    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(160, 188, 330, 20);
    const fillW = Math.max(20, Math.min(330, (confidence / 100) * 330));
    ctx.fillStyle = mood === 'tense' ? '#DC2626' : mood === 'confident' ? '#16A34A' : '#D97706';
    ctx.fillRect(160, 188, fillW, 20);
  } else {
    ctx.fillStyle = '#111A28';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = mood === 'tense' ? '#8B2626' : primaryHex;
    ctx.fillRect(0, 0, 512, 46);

    ctx.fillStyle = CAMPUS_SOFT_PALETTE.offWhite;
    ctx.font = '800 20px Inter, system-ui, sans-serif';
    const suffix = style === 'modern' ? 'CLUB BRIEF' : 'EXECUTIVE BRIEF';
    ctx.fillText(`${clubName.toUpperCase().slice(0, 22)} · ${suffix}`, 18, 30);

    const tiles = [
      { label: 'BOARD CONFIDENCE', val: `${Math.round(confidence)}%`, color: mood === 'tense' ? '#E47B7B' : '#5EC29A' },
      { label: 'CLUB IMPACT', val: `${Math.round(impactScore)}/100`, color: '#78B2D4' },
      { label: 'ROADMAP', val: `${roadmapDone}/${roadmapTotal}`, color: '#E2C05C' },
    ];
    tiles.forEach((t, i) => {
      const x = 18 + i * 162;
      ctx.fillStyle = '#1A2436';
      ctx.fillRect(x, 66, 150, 92);
      ctx.strokeStyle = 'rgba(234,230,221,0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 66, 150, 92);

      ctx.fillStyle = '#9BA6B4';
      ctx.font = '700 12px Inter, system-ui, sans-serif';
      ctx.fillText(t.label, x + 12, 92);

      ctx.fillStyle = t.color;
      ctx.font = '900 30px ui-monospace, monospace';
      ctx.fillText(t.val, x + 12, 138);
    });

    ctx.fillStyle = '#1F2B3D';
    ctx.fillRect(18, 182, 368, 18);
    const fillW = Math.max(24, Math.min(368, (confidence / 100) * 368));
    ctx.fillStyle = mood === 'tense' ? '#CC4B4B' : mood === 'confident' ? '#3CA87B' : '#D49A3A';
    ctx.fillRect(18, 182, fillW, 18);

    // Mini confidence sparkline bar chart
    const bars = [0.48, 0.56, 0.52, 0.68, 0.74, Math.max(0.22, Math.min(1, confidence / 100))];
    bars.forEach((bv, bi) => {
      const bh = Math.round(bv * 30);
      ctx.fillStyle = bi === bars.length - 1 ? '#E2C05C' : 'rgba(120, 178, 212, 0.6)';
      ctx.fillRect(404 + bi * 14, 210 - bh, 10, bh);
    });

    ctx.fillStyle = '#C6CFD8';
    ctx.font = '700 13px Inter, system-ui, sans-serif';
    const statusCopy =
      mood === 'tense'
        ? 'BOARD ALERT · EMERGENCY MANDATE REVIEW'
        : mood === 'confident'
        ? style === 'modern'
          ? 'BOARD STATUS · PROMOTION MOMENTUM'
          : 'BOARD STATUS · FULL EXECUTIVE BACKING'
        : 'BOARD STATUS · STEADY GOVERNANCE';
    ctx.fillText(statusCopy, 18, 232);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const DIRECTOR_SKINS = CAMPUS_SOFT_PALETTE.skinTones;
const DIRECTOR_HAIRS = ['#3D2C22', '#5A4434', '#262930', '#7D6A58', '#4B3A2C'];

export function buildBoardroomWebGLScene(
  scene: THREE.Scene,
  config: CampusBoardroomWebGLConfig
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

  const tierStyle = resolveBoardroomTierStyle(config.club.tier);
  const gradientMap = trackTex(createToonGradientTexture());
  const clubColors = getClubCampusColors(config.club);
  const primaryHex = weatherUsm98Pigment(safeHex(clubColors.primary, '#1D4ED8'), 0.34, 0.08);
  const secondaryHex = weatherUsm98Pigment(safeHex(clubColors.secondary, '#F8FAFC'), 0.3, 0.08);
  const mood = resolveBoardroomMood({
    boardConfidence: config.boardConfidence,
    hasUltimatum: config.hasUltimatum,
    rareEventType: config.activeRareStadiumEvent?.type ?? null,
  });

  const makeToon = (color: string, extra?: THREE.MeshToonMaterialParameters) =>
    trackMat(new THREE.MeshToonMaterial({ color, gradientMap, ...extra }));

  // 1. Lighting Rig (matched USM98 warm heritage lighting)
  const ambientLight = new THREE.AmbientLight(USM98_PALETTE.dayAmbient, 0.58);
  const hemiLight = new THREE.HemisphereLight(USM98_PALETTE.dayHemiSky, USM98_PALETTE.woodWalnut, 0.54);
  const keyLight = new THREE.DirectionalLight(USM98_PALETTE.daySun, 1.32);
  keyLight.position.set(12, 22, 16);
  const rimLight = new THREE.DirectionalLight(USM98_PALETTE.dayRim, 0.42);
  rimLight.position.set(-14, 14, -10);
  const moodPointLight = new THREE.PointLight(
    mood === 'tense' ? '#EF4444' : mood === 'confident' ? '#FDE68A' : '#E0F2FE',
    mood === 'tense' ? 1.8 : tierStyle === 'simple' ? 0.85 : 1.1,
    24
  );
  moodPointLight.position.set(0, tierStyle === 'simple' ? 4.4 : 6.2, 0);
  scene.add(ambientLight, hemiLight, keyLight, rimLight, moodPointLight);

  // 2. Room Dimensions & Floor scaled per Club Tier
  const roomW = tierStyle === 'simple' ? 12.2 : tierStyle === 'modern' ? 14.6 : 16.4;
  const roomD = tierStyle === 'simple' ? 9.8 : tierStyle === 'modern' ? 11.4 : 12.6;
  const wallH = tierStyle === 'simple' ? 5.0 : tierStyle === 'modern' ? 5.9 : 6.8;

  const plinthColor = tierStyle === 'simple' ? '#475569' : tierStyle === 'modern' ? '#334155' : '#1E293B';
  const plinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW + 1.0, 0.72, roomD + 1.0)),
    makeToon(plinthColor)
  );
  plinth.position.set(0, -0.36, 0);
  scene.add(plinth);

  const floorTex = trackTex(createFloorPlankTexture(tierStyle));
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: tierStyle === 'simple' ? 0.68 : tierStyle === 'modern' ? 0.5 : 0.42,
      metalness: tierStyle === 'simple' ? 0.02 : 0.08,
    })
  );
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  scene.add(floor);

  // Woven textured rug scaled per tier (none in simple office)
  if (tierStyle === 'modern') {
    const rugTex = trackTex(createWovenRugTexture('modern', primaryHex));
    const rug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.0, 0.032, 5.6)),
      makeToon('#FFFFFF', { map: rugTex })
    );
    rug.position.set(0.5, 0.02, 0.35);
    scene.add(rug);
  } else if (tierStyle === 'executive') {
    const rugTex = trackTex(createWovenRugTexture('executive', primaryHex));
    const rug = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(10.8, 0.042, 6.8)),
      makeToon('#FFFFFF', { map: rugTex })
    );
    rug.position.set(0.6, 0.026, 0.4);
    scene.add(rug);
  }

  // Materials tuned per tier in cohesive USM98 warm architectural palette
  const wallMat = makeToon(
    tierStyle === 'simple'
      ? USM98_PALETTE.plasterOffice
      : tierStyle === 'modern'
      ? '#DFE3E8'
      : USM98_PALETTE.plasterWarm
  );
  const woodBaseHex =
    tierStyle === 'simple'
      ? USM98_PALETTE.woodOak
      : tierStyle === 'modern'
      ? '#9A7957'
      : USM98_PALETTE.woodMahogany;
  const wainscotCanvas = createUsm98WoodPanelCanvas(woodBaseHex, (config.club.id || 7) + 3);
  let wainscotTex: THREE.CanvasTexture | null = null;
  if (wainscotCanvas) {
    wainscotTex = trackTex(new THREE.CanvasTexture(wainscotCanvas));
    wainscotTex.colorSpace = THREE.SRGBColorSpace;
    wainscotTex.wrapS = THREE.RepeatWrapping;
    wainscotTex.wrapT = THREE.ClampToEdgeWrapping;
    wainscotTex.repeat.set(3, 1);
  }
  const officeBrickCanvas =
    tierStyle === 'simple' ? createUsm98BrickCanvas(USM98_PALETTE.brickRed, (config.club.id || 7) + 5) : null;
  let officeBrickTex: THREE.CanvasTexture | null = null;
  if (officeBrickCanvas) {
    officeBrickTex = trackTex(new THREE.CanvasTexture(officeBrickCanvas));
    officeBrickTex.colorSpace = THREE.SRGBColorSpace;
    officeBrickTex.wrapS = THREE.RepeatWrapping;
    officeBrickTex.wrapT = THREE.RepeatWrapping;
    officeBrickTex.repeat.set(3, 1.5);
  }
  const trimMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: tierStyle === 'modern' ? '#94A3B8' : '#334155',
      roughness: tierStyle === 'simple' ? 0.58 : 0.3,
      metalness: tierStyle === 'simple' ? 0.25 : tierStyle === 'modern' ? 0.65 : 0.55,
    })
  );
  const walnutTex = trackTex(createWoodGrainTexture('table_walnut', 2.0, 1.2));
  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutTex,
      color: tierStyle === 'simple' ? '#D6BC9B' : tierStyle === 'modern' ? '#E4CEB2' : '#B59173',
      roughness: tierStyle === 'simple' ? 0.62 : 0.38,
      metalness: 0.05,
    })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: CAMPUS_SOFT_PALETTE.brass, roughness: 0.28, metalness: 0.68 })
  );
  const whiteTableMat = trackMat(
    new THREE.MeshStandardMaterial({ color: CAMPUS_SOFT_PALETTE.offWhite, roughness: 0.32, metalness: 0.06 })
  );

  // 3. Back Wall & Window (-Z)
  const dayPanoTex = trackTex(createWindowPanoramaTexture(primaryHex, mood, true, tierStyle));
  const nightPanoTex = trackTex(createWindowPanoramaTexture(primaryHex, mood, false, tierStyle));
  const panoMat = trackMat(new THREE.MeshBasicMaterial({ map: dayPanoTex }));

  let moodStripMat: THREE.MeshBasicMaterial | null = null;
  if (tierStyle === 'simple') {
    // Solid cream clubhouse wall with a modest single framed window
    const backSolid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW + 0.5, wallH, 0.38)), wallMat);
    backSolid.position.set(0, wallH / 2, -roomD / 2);
    scene.add(backSolid);

    const winW = 5.4;
    const winH = 2.3;
    const winY = 2.75;
    const winFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.3, winH + 0.3, 0.22)), trimMetalMat);
    winFrame.position.set(0.6, winY, -roomD / 2 + 0.16);
    const winPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(winW, winH)), panoMat);
    winPane.position.set(0.6, winY, -roomD / 2 + 0.29);
    const winMullionV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, winH, 0.1)), trimMetalMat);
    winMullionV.position.set(0.6, winY, -roomD / 2 + 0.28);
    scene.add(winFrame, winPane, winMullionV);

    // Baseboard trim
    const baseboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, 0.24, 0.12)), walnutMat);
    baseboard.position.set(0, 0.12, -roomD / 2 + 0.22);
    scene.add(baseboard);
  } else if (tierStyle === 'modern') {
    // Wide modern ribbon window with aluminum mullions overlooking mid-tier stand
    const backHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW + 0.5, 0.95, 0.4)), wallMat);
    backHeader.position.set(0, wallH - 0.48, -roomD / 2);
    const backSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW + 0.5, 1.35, 0.44)), wallMat);
    backSill.position.set(0, 0.68, -roomD / 2);
    const backPillarL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, wallH, 0.42)), wallMat);
    backPillarL.position.set(-roomW / 2 + 0.6, wallH / 2, -roomD / 2);
    const backPillarR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, wallH, 0.42)), wallMat);
    backPillarR.position.set(roomW / 2 - 0.6, wallH / 2, -roomD / 2);
    scene.add(backHeader, backSill, backPillarL, backPillarR);

    const panoMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW - 2.4, wallH - 2.2)), panoMat);
    panoMesh.position.set(0, 1.32 + (wallH - 2.2) / 2, -roomD / 2 - 0.02);
    scene.add(panoMesh);

    const mullionGeo = trackGeo(new THREE.BoxGeometry(0.1, wallH - 2.2, 0.16));
    [-3.0, 0, 3.0].forEach((mx) => {
      const m = new THREE.Mesh(mullionGeo, trimMetalMat);
      m.position.set(mx, 1.32 + (wallH - 2.2) / 2, -roomD / 2 + 0.06);
      scene.add(m);
    });

    moodStripMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: mood === 'tense' ? '#EF4444' : mood === 'confident' ? '#34D399' : '#38BDF8',
      })
    );
    const modernStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW - 2.6, 0.09, 0.12)), moodStripMat);
    modernStrip.position.set(0, wallH - 1.0, -roomD / 2 + 0.18);
    scene.add(modernStrip);
  } else {
    // Tier 1 Executive full panoramic stadium curtain wall
    const backHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW + 0.6, 0.9, 0.42)), wallMat);
    backHeader.position.set(0, wallH - 0.45, -roomD / 2);
    const backSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW + 0.6, 1.15, 0.48)), walnutMat);
    backSill.position.set(0, 0.58, -roomD / 2);
    const backPillarL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, wallH, 0.46)), wallMat);
    backPillarL.position.set(-roomW / 2 + 0.35, wallH / 2, -roomD / 2);
    const backPillarR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, wallH, 0.46)), wallMat);
    backPillarR.position.set(roomW / 2 - 0.35, wallH / 2, -roomD / 2);
    scene.add(backHeader, backSill, backPillarL, backPillarR);

    const panoMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW - 1.6, wallH - 1.9)), panoMat);
    panoMesh.position.set(0, 1.15 + (wallH - 1.9) / 2, -roomD / 2 - 0.04);
    scene.add(panoMesh);

    const mullionGeo = trackGeo(new THREE.BoxGeometry(0.12, wallH - 1.95, 0.18));
    [-4.2, 0, 4.2].forEach((mx) => {
      const mullion = new THREE.Mesh(mullionGeo, trimMetalMat);
      mullion.position.set(mx, 1.15 + (wallH - 1.95) / 2, -roomD / 2 + 0.06);
      scene.add(mullion);
    });

    moodStripMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: mood === 'tense' ? '#EF4444' : mood === 'confident' ? '#FDE047' : '#38BDF8',
      })
    );
    const moodStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW - 1.4, 0.14, 0.16)), moodStripMat);
    moodStrip.position.set(0, wallH - 0.96, -roomD / 2 + 0.2);
    scene.add(moodStrip);
  }

  // 4. Left Wall (-X): USM98 Brick Accent (simple) / Raised Timber Wainscoting (modern & executive) + Screen
  const leftWallMat =
    tierStyle === 'simple' && officeBrickTex
      ? makeToon('#FFFFFF', { map: officeBrickTex })
      : wallMat;
  const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, wallH, roomD + 0.4)), leftWallMat);
  leftWall.position.set(-roomW / 2, wallH / 2, 0);
  scene.add(leftWall);

  // Classic raised wood wainscoting dado band grounding the boardroom walls
  if (wainscotTex) {
    const dadoMat = makeToon('#FFFFFF', { map: wainscotTex });
    const dadoLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.45, roomD)), dadoMat);
    dadoLeft.position.set(-roomW / 2 + 0.22, 0.725, 0);
    scene.add(dadoLeft);
  }

  if (tierStyle === 'executive') {
    const slatGeo = trackGeo(new THREE.BoxGeometry(0.14, wallH - 0.5, 0.18));
    for (let i = 0; i < 12; i++) {
      const slat = new THREE.Mesh(slatGeo, walnutMat);
      slat.position.set(-roomW / 2 + 0.25, wallH / 2, -roomD / 2 + 0.65 + i * 0.42);
      scene.add(slat);
    }
  } else if (tierStyle === 'modern') {
    // Sleek club-accent vertical feature strip beside the screen
    const featureBand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, wallH - 0.3, 0.45)),
      makeToon(primaryHex)
    );
    featureBand.position.set(-roomW / 2 + 0.24, wallH / 2, -0.15);
    scene.add(featureBand);
  }

  // Wall Screen / Committee Whiteboard
  const screenTex = trackTex(
    createBoardroomScreenTexture(
      config.club.name,
      primaryHex,
      config.clubImpactScore,
      config.boardConfidence,
      config.roadmapGoalsDone,
      config.roadmapGoalsTotal,
      mood,
      tierStyle
    )
  );
  const scrW = tierStyle === 'simple' ? 3.5 : tierStyle === 'modern' ? 4.2 : 4.7;
  const scrH = tierStyle === 'simple' ? 1.9 : tierStyle === 'modern' ? 2.25 : 2.55;
  const scrY = tierStyle === 'simple' ? 2.85 : tierStyle === 'modern' ? 3.35 : 3.85;
  const scrZ = tierStyle === 'simple' ? -1.8 : tierStyle === 'modern' ? -2.4 : -3.1;
  const screenFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, scrH, scrW)),
    tierStyle === 'simple' ? makeToon('#94A3B8') : trimMetalMat
  );
  screenFrame.position.set(-roomW / 2 + 0.3, scrY, scrZ);
  const screenFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(scrW - 0.24, scrH - 0.24)),
    trackMat(new THREE.MeshBasicMaterial({ map: screenTex }))
  );
  screenFace.rotation.y = Math.PI / 2;
  screenFace.position.set(-roomW / 2 + 0.41, scrY, scrZ);
  scene.add(screenFrame, screenFace);

  // Trophies scaled by tier (Simple wall shelf max 2 | Modern floating shelves max 6 | Executive lit cabinet max 8)
  const trophyGoldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: CAMPUS_SOFT_PALETTE.goldTrophy, roughness: 0.26, metalness: 0.76 })
  );
  const trophySilverMat = trackMat(
    new THREE.MeshStandardMaterial({ color: CAMPUS_SOFT_PALETTE.silverTrophy, roughness: 0.24, metalness: 0.78 })
  );
  const trophyPlinthMat = makeToon(CAMPUS_SOFT_PALETTE.charcoal);
  const trophiesList: THREE.Group[] = [];

  const spawnTrophyCup = (parent: THREE.Object3D, y: number, z: number, isGold: boolean, scale = 1) => {
    const cup = new THREE.Group();
    const metalMat = isGold ? trophyGoldMat : trophySilverMat;
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.2, 10)), trophyPlinthMat);
    base.position.y = 0.1;
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.12, 0.36, 8)), metalMat);
    stem.position.y = 0.36;
    const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.14, 0.44, 12)), metalMat);
    bowl.position.y = 0.72;
    const handleL = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.03, 6, 10)), metalMat);
    handleL.position.set(0, 0.74, -0.25);
    const handleR = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.03, 6, 10)), metalMat);
    handleR.position.set(0, 0.74, 0.25);
    cup.add(base, stem, bowl, handleL, handleR);
    cup.scale.setScalar(scale);
    cup.position.set(0.06, y, z);
    parent.add(cup);
    trophiesList.push(cup);
  };

  if (tierStyle === 'simple') {
    // Simple wooden wall shelf + club pennant + modest cup(s)
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(-roomW / 2 + 0.55, 0, 2.05);
    const plank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.12, 3.0)), walnutMat);
    plank.position.y = 2.6;
    [-1.1, 1.1].forEach((bz) => {
      const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.3, 0.1)), trimMetalMat);
      bracket.position.set(-0.08, 2.42, bz);
      shelfGroup.add(bracket);
    });
    shelfGroup.add(plank);

    // Club pennant hanging right below shelf
    const pennant = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.9, 0.65)), makeToon(primaryHex));
    pennant.position.set(-0.3, 1.75, 0);
    shelfGroup.add(pennant);

    const shown = Math.min(2, Math.max(0, Math.round(config.trophyCount)));
    if (shown > 0) {
      for (let t = 0; t < shown; t++) {
        spawnTrophyCup(shelfGroup, 2.66, shown === 1 ? 0 : t === 0 ? -0.6 : 0.6, t === 0, 0.78);
      }
    } else {
      // Framed small team photo / plaque
      const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.55, 0.45)), brassMat);
      plaque.position.set(0.0, 2.95, 0);
      shelfGroup.add(plaque);
    }
    scene.add(shelfGroup);
  } else if (tierStyle === 'modern') {
    // Modern minimalist floating credenza & twin glass shelves (up to 6 trophies)
    const modernCab = new THREE.Group();
    modernCab.position.set(-roomW / 2 + 0.55, 0, 2.25);
    const credenza = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.85, 4.4)), makeToon('#1E293B'));
    credenza.position.y = 0.44;
    const credTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.08, 4.44)), whiteTableMat);
    credTop.position.y = 0.88;
    const shelfMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.22, metalness: 0.35, transparent: true, opacity: 0.8 })
    );
    const sh1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.07, 4.2)), shelfMat);
    sh1.position.y = 2.25;
    const sh2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.07, 4.2)), shelfMat);
    sh2.position.y = 3.55;
    modernCab.add(credenza, credTop, sh1, sh2);

    const shown = Math.min(6, Math.max(0, Math.round(config.trophyCount)));
    const slots: Array<[number, number, boolean]> = [
      [2.29, -1.25, true],
      [2.29, 0, false],
      [2.29, 1.25, true],
      [3.59, -1.25, false],
      [3.59, 0, true],
      [3.59, 1.25, false],
    ];
    for (let t = 0; t < shown; t++) {
      spawnTrophyCup(modernCab, slots[t][0], slots[t][1], slots[t][2], 0.88);
    }
    if (shown === 0) {
      const shield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.65, 0.52)), makeToon(primaryHex));
      shield.position.set(0.06, 2.65, 0);
      modernCab.add(shield);
    }
    scene.add(modernCab);
  } else {
    // Tier 1 Executive full recessed illuminated 3D trophy cabinet (up to 8 trophies)
    const cabinetGroup = new THREE.Group();
    cabinetGroup.position.set(-roomW / 2 + 0.55, 0, 2.65);
    const cabBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 1.05, 5.4)), walnutMat);
    cabBase.position.y = 0.53;
    const cabBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 4.35, 5.2)), makeToon('#1E293B'));
    cabBack.position.set(-0.46, 3.22, 0);
    const cabTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.22, 5.4)), walnutMat);
    cabTop.position.y = 5.42;
    const cabSideL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 4.35, 0.16)), walnutMat);
    cabSideL.position.set(0, 3.22, -2.62);
    const cabSideR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 4.35, 0.16)), walnutMat);
    cabSideR.position.set(0, 3.22, 2.62);
    const shelfMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.72 })
    );
    const shelf1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.07, 5.05)), shelfMat);
    shelf1.position.set(0, 2.45, 0);
    const shelf2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.07, 5.05)), shelfMat);
    shelf2.position.set(0, 3.92, 0);
    const cabGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    const cabGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.08, 4.9)), cabGlowMat);
    cabGlow.position.set(0.24, 5.26, 0);
    const shelfEdge1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.04, 4.95)), cabGlowMat);
    shelfEdge1.position.set(0.42, 2.45, 0);
    const shelfEdge2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.04, 4.95)), cabGlowMat);
    shelfEdge2.position.set(0.42, 3.92, 0);
    cabinetGroup.add(cabBase, cabBack, cabTop, cabSideL, cabSideR, shelf1, shelf2, cabGlow, shelfEdge1, shelfEdge2);

    const shownTrophies = Math.min(8, Math.max(0, Math.round(config.trophyCount)));
    const trophySlots: Array<[number, number, boolean]> = [
      [2.49, -1.75, true],
      [2.49, -0.58, false],
      [2.49, 0.58, true],
      [2.49, 1.75, false],
      [3.96, -1.75, false],
      [3.96, -0.58, true],
      [3.96, 0.58, false],
      [3.96, 1.75, true],
    ];
    for (let t = 0; t < shownTrophies; t++) {
      spawnTrophyCup(cabinetGroup, trophySlots[t][0], trophySlots[t][1], trophySlots[t][2], 1.0);
    }
    if (shownTrophies === 0) {
      const plinthPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.16, 1.05)), trophyPlinthMat);
      plinthPad.position.set(0.06, 2.56, 0);
      const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 0.62)), brassMat);
      plaque.position.set(0.06, 3.0, 0);
      const crestPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.44, 0.38)), makeToon(primaryHex));
      crestPlate.position.set(0.08, 3.0, 0);
      cabinetGroup.add(plinthPad, plaque, crestPlate);
    }
    scene.add(cabinetGroup);
  }

  // 5. Centerpiece Table scaled per Tier
  const tableGroup = new THREE.Group();
  const paperMat = makeToon(CAMPUS_SOFT_PALETTE.offWhite);
  const laptopMat = makeToon('#0F172A');
  const laptopScreenMat = trackMat(
    new THREE.MeshBasicMaterial({ color: mood === 'tense' ? '#FCA5A5' : '#BAE6FD' })
  );

  if (tierStyle === 'simple') {
    tableGroup.position.set(0.55, 0, 0.35);
    // Simple plain wooden utility table with 4 tubular steel legs
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.14, 2.25)), walnutMat);
    top.position.y = 1.38;
    const legGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.32, 0.16));
    [
      [-2.1, -0.9],
      [2.1, -0.9],
      [-2.1, 0.9],
      [2.1, 0.9],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, trimMetalMat);
      leg.position.set(lx, 0.66, lz);
      tableGroup.add(leg);
    });
    // Paper match sheets + coffee mugs + clipboard (humble back-office props)
    const mugMat = makeToon(primaryHex);
    [
      [-1.3, -0.5],
      [0.2, 0.5],
      [1.4, -0.45],
    ].forEach(([px, pz]) => {
      const sheet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.02, 0.72)), paperMat);
      sheet.position.set(px, 1.47, pz);
      const mug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8)), mugMat);
      mug.position.set(px + 0.42, 1.54, pz + 0.12);
      tableGroup.add(sheet, mug);
    });
    tableGroup.add(top);
  } else if (tierStyle === 'modern') {
    tableGroup.position.set(0.55, 0, 0.35);
    // Sleek matte-white conference table with brushed aluminum trestles & center power strip
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.6, 0.16, 2.8)), whiteTableMat);
    top.position.y = 1.42;
    const rim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.68, 0.08, 2.88)), trimMetalMat);
    rim.position.y = 1.34;
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.025, 0.28)), makeToon('#334155'));
    strip.position.y = 1.51;
    [-2.0, 2.0].forEach((px) => {
      const trestle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.3, 1.65)), trimMetalMat);
      trestle.position.set(px, 0.65, 0);
      const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.08, 1.95)), trimMetalMat);
      foot.position.set(px, 0.04, 0);
      tableGroup.add(trestle, foot);
    });
    tableGroup.add(top, rim, strip);
    // Modern laptops + glass water carafe & tumblers centerpiece
    [
      [-1.85, -0.82, 0],
      [0.3, -0.82, 0],
      [-0.75, 0.82, Math.PI],
      [1.45, 0.82, Math.PI],
    ].forEach(([lx, lz, rot]) => {
      const lap = new THREE.Group();
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.04, 0.42)), laptopMat);
      const lid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.4, 0.04)), laptopMat);
      lid.position.set(0, 0.2, -0.2);
      lid.rotation.x = -0.18;
      const scr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.54, 0.32)), laptopScreenMat);
      scr.position.set(0, 0.2, -0.17);
      scr.rotation.x = -0.18;
      lap.add(base, lid, scr);
      lap.position.set(lx, 1.52, lz);
      lap.rotation.y = rot;
      tableGroup.add(lap);
    });
    const carafeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#B7D8E8', transparent: true, opacity: 0.72, roughness: 0.14 }));
    const carafe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 0.34, 10)), carafeMat);
    carafe.position.set(0.2, 1.67, 0);
    const tumblerGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.12, 8));
    [-0.18, 0.56].forEach((gx) => {
      const gl = new THREE.Mesh(tumblerGeo, carafeMat);
      gl.position.set(gx, 1.56, 0.06);
      tableGroup.add(gl);
    });
    tableGroup.add(carafe);
  } else {
    tableGroup.position.set(0.9, 0, 0.4);
    // Grand beveled walnut & brass-inlay executive table on twin bronze pedestals
    const tableTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.24, 3.3)), walnutMat);
    tableTop.position.y = 1.48;
    const tableEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.96, 0.12, 3.46)), trimMetalMat);
    tableEdge.position.y = 1.38;
    const tableInlay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.03, 0.85)), brassMat);
    tableInlay.position.y = 1.61;
    [-2.35, 2.35].forEach((px) => {
      const ped = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.32, 1.85)), trimMetalMat);
      ped.position.set(px, 0.66, 0);
      const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.1, 2.25)), brassMat);
      foot.position.set(px, 0.05, 0);
      tableGroup.add(ped, foot);
    });
    tableGroup.add(tableTop, tableEdge, tableInlay);

    [
      [-2.4, -0.95, 0],
      [0.0, -0.95, 0],
      [2.4, -0.95, 0],
      [-1.4, 0.95, Math.PI],
      [1.4, 0.95, Math.PI],
    ].forEach(([lx, lz, rot]) => {
      const lap = new THREE.Group();
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.46)), laptopMat);
      const lid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.44, 0.04)), laptopMat);
      lid.position.set(0, 0.22, -0.22);
      lid.rotation.x = -0.18;
      const scr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.6, 0.36)), laptopScreenMat);
      scr.position.set(0, 0.22, -0.19);
      scr.rotation.x = -0.18;
      const dossier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.03, 0.56)), paperMat);
      dossier.position.set(0.65, 0, 0.05);
      // Stitched leather desk blotter mat & brass nameplate in executive suite
      const blotter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.015, 0.68)), makeToon('#252C38'));
      blotter.position.set(0.22, -0.01, 0.02);
      const nameplate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.06)), brassMat);
      nameplate.position.set(-0.28, 0.04, -0.34);
      lap.add(blotter, base, lid, scr, dossier, nameplate);
      lap.position.set(lx, 1.62, lz);
      lap.rotation.y = rot;
      tableGroup.add(lap);
    });
  }
  scene.add(tableGroup);

  // 6. Chairs (stitched leather/fabric texture) & Detailed Seated Directors scaled per Tier
  const chairBaseHex =
    tierStyle === 'simple' ? '#4B5768' : tierStyle === 'modern' ? '#384354' : '#262E3B';
  const chairTex = trackTex(createUpholsteryTexture(chairBaseHex));
  const chairMat = makeToon('#FFFFFF', { map: chairTex });
  const chairChromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: tierStyle === 'simple' ? '#6D7A8A' : '#C6CFD9',
      roughness: tierStyle === 'simple' ? 0.52 : 0.25,
      metalness: tierStyle === 'simple' ? 0.28 : 0.68,
    })
  );
  const suitMat = makeToon(tierStyle === 'simple' ? '#3A4656' : '#222A37');
  const chairmanSuitMat = makeToon('#2B3342');
  const tieMat = makeToon(primaryHex);
  const shirtMat = makeToon(CAMPUS_SOFT_PALETTE.offWhite);

  const directors: Array<{
    torsoPivot: THREE.Group;
    head: THREE.Mesh;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    phase: number;
    isChairman: boolean;
  }> = [];

  const seatConfigs: Array<{ x: number; z: number; rotY: number; isChairman?: boolean }> =
    tierStyle === 'simple'
      ? [
          { x: 0.55 + 2.9, z: 0.35, rotY: -Math.PI / 2, isChairman: true },
          { x: 0.55 - 1.25, z: 0.35 - 1.65, rotY: 0 },
          { x: 0.55 + 1.15, z: 0.35 - 1.65, rotY: 0 },
          { x: 0.55, z: 0.35 + 1.65, rotY: Math.PI },
        ]
      : tierStyle === 'modern'
      ? [
          { x: 0.55 + 3.85, z: 0.35, rotY: -Math.PI / 2, isChairman: true },
          { x: 0.55 - 1.8, z: 0.35 - 1.9, rotY: 0 },
          { x: 0.55 + 0.55, z: 0.35 - 1.9, rotY: 0 },
          { x: 0.55 - 0.85, z: 0.35 + 1.9, rotY: Math.PI },
          { x: 0.55 + 1.4, z: 0.35 + 1.9, rotY: Math.PI },
        ]
      : [
          { x: 0.9 + 4.45, z: 0.4, rotY: -Math.PI / 2, isChairman: true },
          { x: 0.9 - 2.35, z: 0.4 - 2.15, rotY: 0 },
          { x: 0.9, z: 0.4 - 2.15, rotY: 0 },
          { x: 0.9 + 2.35, z: 0.4 - 2.15, rotY: 0 },
          { x: 0.9 - 1.35, z: 0.4 + 2.15, rotY: Math.PI },
          { x: 0.9 + 1.35, z: 0.4 + 2.15, rotY: Math.PI },
        ];

  const seatedCount = tierStyle === 'simple' ? 3 : tierStyle === 'modern' ? 4 : 5;
  seatConfigs.forEach((sc, idx) => {
    const seatGroup = new THREE.Group();
    if (tierStyle === 'simple') {
      // Simple four-legged office chair
      const cLegGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.78, 0.08));
      [
        [-0.3, -0.3],
        [0.3, -0.3],
        [-0.3, 0.3],
        [0.3, 0.3],
      ].forEach(([cx, cz]) => {
        const cl = new THREE.Mesh(cLegGeo, chairChromeMat);
        cl.position.set(cx, 0.39, cz);
        seatGroup.add(cl);
      });
      const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.12, 0.7)), chairMat);
      cushion.position.y = 0.79;
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.78, 0.1)), chairMat);
      back.position.set(0, 1.24, -0.31);
      seatGroup.add(cushion, back);
    } else if (tierStyle === 'modern') {
      // Sleek mid-back swivel chair
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 0.74, 8)), chairChromeMat);
      stem.position.y = 0.4;
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.42, 0.07, 8)), chairChromeMat);
      base.position.y = 0.05;
      const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.8, 0.15, 0.76)), chairMat);
      cushion.position.y = 0.8;
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 1.05, 0.12)), chairMat);
      back.position.set(0, 1.38, -0.34);
      seatGroup.add(stem, base, cushion, back);
    } else {
      // Executive high-back leather chair
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.78, 8)), chairChromeMat);
      stem.position.y = 0.42;
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.48, 0.08, 10)), chairChromeMat);
      base.position.y = 0.06;
      const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.18, 0.84)), chairMat);
      cushion.position.y = 0.84;
      const back = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.88, 0.96, 0.18)),
        sc.isChairman ? makeToon('#111827') : chairMat
      );
      back.position.set(0, 1.34, -0.36);
      if (sc.isChairman) {
        const crestBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.1, 0.2)), brassMat);
        crestBar.position.set(0, 1.82, -0.36);
        seatGroup.add(crestBar);
      }
      seatGroup.add(stem, base, cushion, back);
    }

    if (idx < seatedCount) {
      const skinHex = DIRECTOR_SKINS[idx % DIRECTOR_SKINS.length];
      const hairHex = DIRECTOR_HAIRS[idx % DIRECTOR_HAIRS.length];
      const activeSuitMat = sc.isChairman ? chairmanSuitMat : suitMat;

      const torsoPivot = new THREE.Group();
      torsoPivot.position.set(0, tierStyle === 'simple' ? 0.88 : 0.94, -0.02);

      const torso = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.62, 0.82, 0.34)),
        activeSuitMat
      );
      torso.position.y = 0.41;
      const shirtV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.36)), shirtMat);
      shirtV.position.set(0, 0.62, 0.01);
      // Tailored jacket lapels & Chairman pocket square
      const lapelGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.36, 0.37));
      const lapelL = new THREE.Mesh(lapelGeo, activeSuitMat);
      lapelL.position.set(-0.12, 0.62, 0.015);
      lapelL.rotation.z = -0.22;
      const lapelR = new THREE.Mesh(lapelGeo, activeSuitMat);
      lapelR.position.set(0.12, 0.62, 0.015);
      lapelR.rotation.z = 0.22;
      torsoPivot.add(torso, shirtV, lapelL, lapelR);
      if (sc.isChairman) {
        const pocketSq = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.06, 0.37)), tieMat);
        pocketSq.position.set(0.17, 0.56, 0.018);
        torsoPivot.add(pocketSq);
      }
      if (tierStyle !== 'simple' || sc.isChairman) {
        const tie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.44, 0.37)), tieMat);
        tie.position.set(0, 0.54, 0.02);
        torsoPivot.add(tie);
      }

      const neck = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.095, 0.11, 0.12, 8)),
        makeToon(skinHex)
      );
      neck.position.y = 0.86;
      const headTex = trackTex(createDirectorHeadTexture(hairHex, skinHex));
      const head = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.23, 14, 12)),
        makeToon('#FFFFFF', { map: headTex })
      );
      head.position.y = 1.08;

      const armGeo = trackGeo(new THREE.BoxGeometry(0.175, 0.54, 0.175));
      armGeo.translate(0, -0.23, 0);
      const handGeo = trackGeo(new THREE.SphereGeometry(0.08, 8, 8));
      const skinHandMat = makeToon(skinHex);
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.39, 0.72, 0.04);
      const lHand = new THREE.Mesh(handGeo, skinHandMat);
      lHand.position.y = -0.51;
      leftArm.add(new THREE.Mesh(armGeo, activeSuitMat), lHand);
      leftArm.rotation.x = -0.82;

      const rightArm = new THREE.Group();
      rightArm.position.set(0.39, 0.72, 0.04);
      const rHand = new THREE.Mesh(handGeo, skinHandMat);
      rHand.position.y = -0.51;
      rightArm.add(new THREE.Mesh(armGeo, activeSuitMat), rHand);
      rightArm.rotation.x = -0.82;

      torsoPivot.add(neck, head, leftArm, rightArm);
      seatGroup.add(torsoPivot);

      directors.push({
        torsoPivot,
        head,
        leftArm,
        rightArm,
        phase: idx * 1.35,
        isChairman: Boolean(sc.isChairman),
      });
    }

    seatGroup.position.set(sc.x, 0.03, sc.z);
    seatGroup.rotation.y = sc.rotY;
    scene.add(seatGroup);
  });

  // 7. Ceiling Fixture scaled per Tier
  const diffuserMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F6EAC4' }));
  if (tierStyle === 'simple') {
    const shade = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.75, 0.45, 10)),
      makeToon('#334155')
    );
    shade.position.set(0.55, 4.15, 0.35);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 8, 8)), diffuserMat);
    bulb.position.set(0.55, 3.92, 0.35);
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6)), trimMetalMat);
    cord.position.set(0.55, 4.65, 0.35);
    scene.add(shade, bulb, cord);
  } else if (tierStyle === 'modern') {
    // Twin sleek matte-black linear pendant LED bars raised clear of window sightline
    [-0.55, 0.55].forEach((lz) => {
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.1, 0.14)), makeToon('#0F172A'));
      bar.position.set(0.55, 5.45, 0.35 + lz);
      const diff = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.04, 0.1)), diffuserMat);
      diff.position.set(0.55, 5.39, 0.35 + lz);
      [-1.5, 1.5].forEach((rx) => {
        const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 6)), trimMetalMat);
        rod.position.set(0.55 + rx, 5.72, 0.35 + lz);
        scene.add(rod);
      });
      scene.add(bar, diff);
    });
  } else {
    // Executive linear suspended brass chandelier raised clear of panoramic skyline window
    const chandelier = new THREE.Group();
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 0.16, 0.36)), brassMat);
    const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.06, 0.26)), diffuserMat);
    diffuser.position.y = -0.09;
    [-2.2, 2.2].forEach((rx) => {
      const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.72, 6)), brassMat);
      rod.position.set(rx, 0.38, 0);
      chandelier.add(rod);
    });
    chandelier.add(bar, diffuser);
    chandelier.position.set(0.9, 6.08, 0.4);
    scene.add(chandelier);
  }

  // Multi-cluster Indoor Ficus Planter (ceramic pot, dark soil, trunk stem & varied matte leaf clusters)
  const potScale = tierStyle === 'simple' ? 0.74 : tierStyle === 'modern' ? 0.92 : 1.02;
  const plantX = roomW / 2 - 1.15;
  const plantZ = -roomD / 2 + 1.15;
  const planterGroup = new THREE.Group();
  const pot = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.5 * potScale, 0.36 * potScale, 0.92 * potScale, 12)),
    makeToon(tierStyle === 'simple' ? '#9B653A' : '#3C4655')
  );
  pot.position.y = 0.46 * potScale;
  const rim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.49 * potScale, 0.045 * potScale, 6, 16)),
    makeToon(tierStyle === 'simple' ? '#B0784A' : '#4C5868')
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.91 * potScale;
  const soil = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.44 * potScale, 12)),
    makeToon('#3E3026')
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.89 * potScale;
  const stem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055 * potScale, 0.085 * potScale, 0.95 * potScale, 7)),
    makeToon('#644834')
  );
  stem.position.y = 1.24 * potScale;
  const leafDark = makeToon('#2D5A36');
  const leafMid = makeToon('#3B7244');
  const leafGeo = trackGeo(new THREE.IcosahedronGeometry(0.42 * potScale, 1));
  [
    [0, 1.88, 0, 1.05, leafMid],
    [-0.32, 1.62, 0.16, 0.82, leafDark],
    [0.3, 1.66, -0.14, 0.84, leafMid],
    [0.12, 1.98, 0.24, 0.72, leafDark],
    [-0.18, 1.92, -0.24, 0.74, leafMid],
  ].forEach(([lx, ly, lz, sc, mat]) => {
    const puff = new THREE.Mesh(leafGeo, mat as THREE.Material);
    puff.position.set((lx as number) * potScale, (ly as number) * potScale, (lz as number) * potScale);
    puff.scale.setScalar(sc as number);
    planterGroup.add(puff);
  });
  planterGroup.add(pot, rim, soil, stem);
  planterGroup.position.set(plantX, 0.01, plantZ);
  scene.add(planterGroup);

  // Day / Night Switcher
  const dayBg = new THREE.Color(mood === 'tense' ? '#94A3B8' : '#E8E3D9');
  const nightBg = new THREE.Color('#0B1120');

  const updateLightingForTimeOfDay = (targetScene: THREE.Scene, isDaytime: boolean) => {
    targetScene.background = isDaytime ? dayBg : nightBg;
    targetScene.fog = new THREE.Fog(isDaytime ? (mood === 'tense' ? '#94A3B8' : '#E8E3D9') : '#0B1120', 42, 95);
    ambientLight.intensity = isDaytime ? (mood === 'tense' ? 0.54 : 0.72) : 0.34;
    hemiLight.intensity = isDaytime ? 0.56 : 0.26;
    keyLight.intensity = isDaytime ? (mood === 'tense' ? 0.98 : 1.32) : 0.72;
    keyLight.color.set(isDaytime ? (mood === 'tense' ? '#FECACA' : USM98_PALETTE.daySun) : '#DBEAFE');
    moodPointLight.intensity = isDaytime
      ? mood === 'tense'
        ? 1.9
        : tierStyle === 'simple'
        ? 0.8
        : 0.95
      : mood === 'tense'
      ? 2.6
      : 1.65;
    panoMat.map = isDaytime ? dayPanoTex : nightPanoTex;
    panoMat.needsUpdate = true;
    diffuserMat.color.set(isDaytime ? '#F6EAC4' : '#EFDA88');
  };

  const animateFrame = (tSec: number) => {
    if (mood === 'tense' && moodStripMat) {
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 4.2);
      moodStripMat.color.set(pulse > 0.5 ? '#EF4444' : '#991B1B');
      moodPointLight.intensity = 1.6 + pulse * 1.1;
    }

    for (let i = 0; i < directors.length; i++) {
      const d = directors[i];
      if (mood === 'tense') {
        d.torsoPivot.rotation.x = 0.16 + Math.sin(tSec * 2.2 + d.phase) * 0.05;
        d.head.rotation.y = Math.sin(tSec * 3.1 + d.phase) * 0.28;
        d.rightArm.rotation.x = -0.95 - Math.abs(Math.sin(tSec * 3.4 + d.phase)) * 0.36;
      } else if (mood === 'confident') {
        d.torsoPivot.rotation.x = Math.sin(tSec * 1.1 + d.phase) * 0.03;
        d.head.rotation.x = Math.sin(tSec * 2.1 + d.phase) * 0.1;
        d.head.rotation.y = Math.sin(tSec * 0.8 + d.phase) * 0.14;
        d.rightArm.rotation.x = -0.82 - (d.isChairman ? Math.sin(tSec * 1.6) * 0.16 : 0);
      } else {
        d.torsoPivot.rotation.x = 0.06 + Math.sin(tSec * 1.3 + d.phase) * 0.03;
        d.head.rotation.y = Math.sin(tSec * 1.2 + d.phase) * 0.2;
        d.rightArm.rotation.x = -0.84;
      }
    }

    for (let t = 0; t < trophiesList.length; t++) {
      trophiesList[t].rotation.y = Math.sin(tSec * 0.7 + t * 0.8) * 0.18;
    }
  };

  return {
    sceneKind: 'boardroom',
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
