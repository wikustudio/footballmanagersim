/**
 * Procedural Three.js WebGL2 Interactive 3D Boardroom Builder for Football Manager Sim.
 *
 * Architectural open-corner cutaway diorama featuring:
 * - Herringbone oak parquet flooring, club-accent executive rug, walnut acoustic wall slats
 * - Panoramic window overlooking a live club stadium skyline silhouette (reacts to Day/Night & Board Mood)
 * - Recessed illuminated 3D Trophy Cabinet populated with composite metallic trophies matching won silverware
 * - Live Executive KPI & Board Confidence wall display
 * - Composite beveled walnut conference table with brass inlay, dossiers, laptops & executive chairs
 * - Animated Board Directors whose posture & room accent lighting react to Board Confidence / Ultimatums
 * - Zero per-frame heap allocations & full zero-leak GPU resource disposal
 */

import * as THREE from 'three';
import type { ActiveRareStadiumEvent, Club } from '../types';
import { getClubCampusColors } from './liveSimVisualEngine';
import type { CampusWebGLSceneRig } from './campusWebGLBuilder';
import { releaseCanvasTextureMemory } from '../utils/webglSafety';

export type BoardroomMood = 'confident' | 'neutral' | 'tense';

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

export function resolveBoardroomMood(params: {
  boardConfidence: number;
  hasUltimatum?: boolean;
  rareEventType?: string | null;
}): BoardroomMood {
  if (
    params.hasUltimatum ||
    params.boardConfidence < 42 ||
    params.rareEventType === 'ultra_strike' ||
    params.rareEventType === 'stadium_ban'
  ) {
    return 'tense';
  }
  if (params.boardConfidence >= 68) {
    return 'confident';
  }
  return 'neutral';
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
  const data = new Uint8Array([156, 156, 156, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createHerringboneOakTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.2, 2.2);
    return tex;
  }

  ctx.fillStyle = '#B8895A';
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 64;
  const plankH = 24;
  const tones = ['#C49464', '#B58454', '#A87749', '#BD8E5E', '#CE9F70'];

  for (let row = 0; row < 24; row++) {
    for (let col = 0; col < 10; col++) {
      const x = col * plankW + (row % 2 === 0 ? 0 : -plankW / 2);
      const y = row * plankH;
      ctx.fillStyle = tones[(row * 7 + col * 3) % tones.length];
      ctx.fillRect(x, y, plankW - 2, plankH - 2);
      ctx.strokeStyle = 'rgba(72, 44, 20, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, y, plankW - 2, plankH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 2.2);
  tex.needsUpdate = true;
  return tex;
}

function createStadiumPanoramaTexture(
  primaryHex: string,
  mood: BoardroomMood,
  isDaytime: boolean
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
    grad.addColorStop(0, mood === 'tense' ? '#1E1122' : '#091124');
    grad.addColorStop(0.62, mood === 'tense' ? '#3B1826' : '#162544');
    grad.addColorStop(1, '#1E293B');
  } else if (mood === 'tense') {
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.55, '#94A3B8');
    grad.addColorStop(1, '#CBD5E1');
  } else {
    grad.addColorStop(0, '#60A5FA');
    grad.addColorStop(0.58, '#BAE6FD');
    grad.addColorStop(1, '#FEF3C7');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  // Soft distant city skyline silhouette
  ctx.fillStyle = isDaytime ? 'rgba(51, 65, 85, 0.22)' : 'rgba(15, 23, 42, 0.72)';
  const towers = [
    [40, 210, 56, 174],
    [110, 180, 48, 204],
    [172, 230, 62, 154],
    [790, 195, 52, 189],
    [858, 168, 60, 216],
    [930, 215, 58, 169],
  ];
  for (const [x, y, w, h] of towers) {
    ctx.fillRect(x, y, w, h);
  }

  // Hero Club Stadium Bowl Silhouette centered outside the panoramic glass!
  const bowlY = 236;
  ctx.fillStyle = isDaytime ? '#334155' : '#0F172A';
  ctx.beginPath();
  ctx.moveTo(235, 384);
  ctx.lineTo(265, bowlY + 12);
  ctx.quadraticCurveTo(512, bowlY - 32, 759, bowlY + 12);
  ctx.lineTo(789, 384);
  ctx.closePath();
  ctx.fill();

  // Illuminated club accent fascia along stadium facade
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(268, bowlY + 42);
  ctx.quadraticCurveTo(512, bowlY + 8, 756, bowlY + 42);
  ctx.stroke();

  // Four stadium floodlight masts + glow halos
  const masts = [285, 420, 604, 739];
  for (const mx of masts) {
    ctx.strokeStyle = isDaytime ? '#475569' : '#64748B';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mx, bowlY + 10);
    ctx.lineTo(mx, bowlY - 68);
    ctx.stroke();

    ctx.fillStyle = isDaytime ? '#F8FAFC' : '#FEF08A';
    ctx.fillRect(mx - 14, bowlY - 76, 28, 11);

    if (!isDaytime) {
      const glow = ctx.createRadialGradient(mx, bowlY - 70, 4, mx, bowlY - 70, 72);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mx, bowlY - 70, 72, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Green turf horizon glow inside bowl opening
  ctx.fillStyle = isDaytime ? 'rgba(34, 197, 94, 0.25)' : 'rgba(52, 211, 153, 0.22)';
  ctx.fillRect(280, 326, 464, 58);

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
  mood: BoardroomMood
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

  ctx.fillStyle = '#0B1220';
  ctx.fillRect(0, 0, 512, 256);

  // Top header bar
  ctx.fillStyle = mood === 'tense' ? '#991B1B' : primaryHex;
  ctx.fillRect(0, 0, 512, 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 20px Inter, system-ui, sans-serif';
  ctx.fillText(`${clubName.toUpperCase().slice(0, 22)} · EXECUTIVE BRIEF`, 18, 30);

  // Metric tiles
  const tiles = [
    { label: 'BOARD CONFIDENCE', val: `${Math.round(confidence)}%`, color: mood === 'tense' ? '#F87171' : '#34D399' },
    { label: 'CLUB IMPACT', val: `${Math.round(impactScore)}/100`, color: '#38BDF8' },
    { label: 'ROADMAP', val: `${roadmapDone}/${roadmapTotal}`, color: '#FACC15' },
  ];
  tiles.forEach((t, i) => {
    const x = 18 + i * 162;
    ctx.fillStyle = '#151F32';
    ctx.fillRect(x, 66, 150, 92);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 66, 150, 92);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 12px Inter, system-ui, sans-serif';
    ctx.fillText(t.label, x + 12, 92);

    ctx.fillStyle = t.color;
    ctx.font = '900 30px ui-monospace, monospace';
    ctx.fillText(t.val, x + 12, 138);
  });

  // Confidence bar along bottom
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(18, 184, 476, 20);
  const fillW = Math.max(24, Math.min(476, (confidence / 100) * 476));
  ctx.fillStyle = mood === 'tense' ? '#EF4444' : mood === 'confident' ? '#10B981' : '#F59E0B';
  ctx.fillRect(18, 184, fillW, 20);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 14px Inter, system-ui, sans-serif';
  const statusCopy =
    mood === 'tense'
      ? 'BOARD ALERT · EMERGENCY MANDATE REVIEW'
      : mood === 'confident'
      ? 'BOARD STATUS · FULL EXECUTIVE BACKING'
      : 'BOARD STATUS · STEADY GOVERNANCE';
  ctx.fillText(statusCopy, 18, 232);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const DIRECTOR_SKINS = ['#FDE68A', '#F3C998', '#D99B66', '#B87344', '#7C4B2C'];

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

  const gradientMap = trackTex(createToonGradientTexture());
  const clubColors = getClubCampusColors(config.club);
  const primaryHex = safeHex(clubColors.primary, '#1D4ED8');
  const secondaryHex = safeHex(clubColors.secondary, '#F8FAFC');
  const mood = resolveBoardroomMood({
    boardConfidence: config.boardConfidence,
    hasUltimatum: config.hasUltimatum,
    rareEventType: config.activeRareStadiumEvent?.type ?? null,
  });

  const makeToon = (color: string, extra?: THREE.MeshToonMaterialParameters) =>
    trackMat(new THREE.MeshToonMaterial({ color, gradientMap, ...extra }));

  // 1. Lighting Rig (Mood-reactive warm oak vs tense alert lighting)
  const ambientLight = new THREE.AmbientLight('#FFFFFF', 0.65);
  const hemiLight = new THREE.HemisphereLight('#FFFBEB', '#475569', 0.55);
  const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.25);
  keyLight.position.set(12, 22, 16);
  const rimLight = new THREE.DirectionalLight('#93C5FD', 0.48);
  rimLight.position.set(-14, 14, -10);
  const moodPointLight = new THREE.PointLight(
    mood === 'tense' ? '#EF4444' : mood === 'confident' ? '#FDE68A' : '#E0F2FE',
    mood === 'tense' ? 1.8 : 1.1,
    24
  );
  moodPointLight.position.set(0, 6.2, 0);
  scene.add(ambientLight, hemiLight, keyLight, rimLight, moodPointLight);

  // 2. Architectural Cutaway Room Plinth & Herringbone Oak Floor
  const roomW = 16.4;
  const roomD = 12.6;
  const wallH = 6.8;

  const plinthMat = makeToon('#1E293B');
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW + 1.2, 0.75, roomD + 1.2)), plinthMat);
  plinth.position.set(0, -0.38, 0);
  scene.add(plinth);

  const oakTex = trackTex(createHerringboneOakTexture());
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: oakTex,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  scene.add(floor);

  // Deep Executive Woven Carpet under Conference Table
  const rugBorderMat = makeToon(primaryHex);
  const rugInnerMat = makeToon('#1E293B');
  const rugOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.04, 6.8)), rugBorderMat);
  rugOuter.position.set(0.6, 0.025, 0.4);
  const rugInner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.2, 0.05, 6.2)), rugInnerMat);
  rugInner.position.set(0.6, 0.03, 0.4);
  scene.add(rugOuter, rugInner);

  // 3. Back Panoramic Stadium Skyline Wall (-Z)
  const wallMat = makeToon('#F4F1EA');
  const bronzeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.32, metalness: 0.55 })
  );
  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.36, metalness: 0.08 })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.25, metalness: 0.75 })
  );

  // Back structural frame around panoramic glass
  const backHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW + 0.6, 0.9, 0.42)), wallMat);
  backHeader.position.set(0, wallH - 0.45, -roomD / 2);
  const backSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW + 0.6, 1.15, 0.48)), walnutMat);
  backSill.position.set(0, 0.58, -roomD / 2);
  const backPillarL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, wallH, 0.46)), wallMat);
  backPillarL.position.set(-roomW / 2 + 0.35, wallH / 2, -roomD / 2);
  const backPillarR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, wallH, 0.46)), wallMat);
  backPillarR.position.set(roomW / 2 - 0.35, wallH / 2, -roomD / 2);
  scene.add(backHeader, backSill, backPillarL, backPillarR);

  // Panoramic Stadium Panorama Canvas (Day + Night swappable!)
  const dayPanoTex = trackTex(createStadiumPanoramaTexture(primaryHex, mood, true));
  const nightPanoTex = trackTex(createStadiumPanoramaTexture(primaryHex, mood, false));
  const panoMat = trackMat(new THREE.MeshBasicMaterial({ map: dayPanoTex }));
  const panoMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW - 1.6, wallH - 1.9)), panoMat);
  panoMesh.position.set(0, 1.15 + (wallH - 1.9) / 2, -roomD / 2 - 0.04);
  scene.add(panoMesh);

  // Sleek vertical bronze window mullions
  const mullionGeo = trackGeo(new THREE.BoxGeometry(0.12, wallH - 1.95, 0.18));
  [-4.2, 0, 4.2].forEach((mx) => {
    const mullion = new THREE.Mesh(mullionGeo, bronzeMat);
    mullion.position.set(mx, 1.15 + (wallH - 1.95) / 2, -roomD / 2 + 0.06);
    scene.add(mullion);
  });

  // Mood LED Cove Strip along top window header
  const moodStripMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: mood === 'tense' ? '#EF4444' : mood === 'confident' ? '#FDE047' : '#38BDF8',
    })
  );
  const moodStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW - 1.4, 0.14, 0.16)), moodStripMat);
  moodStrip.position.set(0, wallH - 0.96, -roomD / 2 + 0.2);
  scene.add(moodStrip);

  // 4. Left Executive Wall (-X): Acoustic Walnut Slats + Live KPI Display + 3D Trophy Cabinet!
  const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, wallH, roomD + 0.4)), wallMat);
  leftWall.position.set(-roomW / 2, wallH / 2, 0);
  scene.add(leftWall);

  // Acoustic walnut timber slats along back half of left wall
  const slatGeo = trackGeo(new THREE.BoxGeometry(0.14, wallH - 0.5, 0.18));
  for (let i = 0; i < 12; i++) {
    const slat = new THREE.Mesh(slatGeo, walnutMat);
    slat.position.set(-roomW / 2 + 0.25, wallH / 2, -roomD / 2 + 0.65 + i * 0.42);
    scene.add(slat);
  }

  // Live Executive Boardroom KPI Wall Screen
  const screenTex = trackTex(
    createBoardroomScreenTexture(
      config.club.name,
      primaryHex,
      config.clubImpactScore,
      config.boardConfidence,
      config.roadmapGoalsDone,
      config.roadmapGoalsTotal,
      mood
    )
  );
  const screenFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 2.55, 4.7)), bronzeMat);
  screenFrame.position.set(-roomW / 2 + 0.34, 3.85, -3.1);
  const screenFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.45, 2.3)),
    trackMat(new THREE.MeshBasicMaterial({ map: screenTex }))
  );
  screenFace.rotation.y = Math.PI / 2;
  screenFace.position.set(-roomW / 2 + 0.47, 3.85, -3.1);
  scene.add(screenFrame, screenFace);

  // Recessed 3D Trophy Showcase Cabinet on front half of left wall!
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
  // Two illuminated glass shelves inside cabinet
  const shelfMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.72 })
  );
  const shelf1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.07, 5.05)), shelfMat);
  shelf1.position.set(0, 2.45, 0);
  const shelf2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.07, 5.05)), shelfMat);
  shelf2.position.set(0, 3.92, 0);
  // Warm cabinet accent strip + subtle glass shelf LED edges
  const cabGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
  const cabGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.08, 4.9)), cabGlowMat);
  cabGlow.position.set(0.24, 5.26, 0);
  const shelfEdge1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.04, 4.95)), cabGlowMat);
  shelfEdge1.position.set(0.42, 2.45, 0);
  const shelfEdge2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.04, 4.95)), cabGlowMat);
  shelfEdge2.position.set(0.42, 3.92, 0);
  cabinetGroup.add(cabBase, cabBack, cabTop, cabSideL, cabSideR, shelf1, shelf2, cabGlow, shelfEdge1, shelfEdge2);

  // Populate Composite 3D Trophies Matching Actual Won Silverware (up to 8 trophies across 2 shelves!)
  const trophyGoldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.22, metalness: 0.82 })
  );
  const trophySilverMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.2, metalness: 0.85 })
  );
  const trophyPlinthMat = makeToon('#0F172A');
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
  const trophiesList: THREE.Group[] = [];
  for (let t = 0; t < shownTrophies; t++) {
    const [sy, sz, isGold] = trophySlots[t];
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
    cup.position.set(0.06, sy, sz);
    cabinetGroup.add(cup);
    trophiesList.push(cup);
  }
  // If 0 trophies won so far, display a polished brass club heritage shield + plinth on the lower shelf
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

  // 5. Centerpiece — Composite Beveled Walnut Executive Conference Table
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0.9, 0, 0.4);

  const tableTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.24, 3.3)), walnutMat);
  tableTop.position.y = 1.48;
  const tableEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.96, 0.12, 3.46)), bronzeMat);
  tableEdge.position.y = 1.38;
  const tableInlay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.03, 0.85)), brassMat);
  tableInlay.position.y = 1.61;
  // Twin architectural steel pedestals
  [-2.35, 2.35].forEach((px) => {
    const ped = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.32, 1.85)), bronzeMat);
    ped.position.set(px, 0.66, 0);
    const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.1, 2.25)), brassMat);
    foot.position.set(px, 0.05, 0);
    tableGroup.add(ped, foot);
  });

  // Tabletop Props: Sleek Laptops + Leather Dossiers + Club Centerpiece
  const laptopMat = makeToon('#0F172A');
  const laptopScreenMat = trackMat(
    new THREE.MeshBasicMaterial({ color: mood === 'tense' ? '#FCA5A5' : '#BAE6FD' })
  );
  const paperMat = makeToon('#F8FAFC');
  const propSlots: Array<[number, number, number]> = [
    [-2.4, -0.95, 0],
    [0.0, -0.95, 0],
    [2.4, -0.95, 0],
    [-1.4, 0.95, Math.PI],
    [1.4, 0.95, Math.PI],
  ];
  propSlots.forEach(([lx, lz, rot]) => {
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
    lap.add(base, lid, scr, dossier);
    lap.position.set(lx, 1.62, lz);
    lap.rotation.y = rot;
    tableGroup.add(lap);
  });
  scene.add(tableGroup);

  // 6. Executive Leather Chairs + Animated Seated Board Directors!
  const chairLeatherMat = makeToon('#1E293B');
  const chairChromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.22, metalness: 0.72 })
  );
  const suitMat = makeToon('#0F172A');
  const chairmanSuitMat = makeToon('#1E293B');
  const tieMat = makeToon(primaryHex);
  const shirtMat = makeToon(secondaryHex === '#18191F' ? '#F8FAFC' : '#FFFFFF');

  const directors: Array<{
    torsoPivot: THREE.Group;
    head: THREE.Mesh;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    phase: number;
    isChairman: boolean;
  }> = [];

  const seatConfigs: Array<{ x: number; z: number; rotY: number; isChairman?: boolean }> = [
    { x: 0.9 + 4.45, z: 0.4, rotY: -Math.PI / 2, isChairman: true }, // Head of table (Chairman)
    { x: 0.9 - 2.35, z: 0.4 - 2.15, rotY: 0 },
    { x: 0.9, z: 0.4 - 2.15, rotY: 0 },
    { x: 0.9 + 2.35, z: 0.4 - 2.15, rotY: 0 },
    { x: 0.9 - 1.35, z: 0.4 + 2.15, rotY: Math.PI },
    { x: 0.9 + 1.35, z: 0.4 + 2.15, rotY: Math.PI },
  ];

  seatConfigs.forEach((sc, idx) => {
    const seatGroup = new THREE.Group();
    // Composite Leather Executive Chair
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.78, 8)), chairChromeMat);
    stem.position.y = 0.42;
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.48, 0.08, 10)), chairChromeMat);
    base.position.y = 0.06;
    const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.18, 0.84)), chairLeatherMat);
    cushion.position.y = 0.84;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 1.32, 0.18)), chairLeatherMat);
    back.position.set(0, 1.52, -0.36);
    seatGroup.add(stem, base, cushion, back);

    // Seated Board Director (skip 1 chair at front-right for clean visual breathing room if needed; seat 5 directors)
    if (idx < 5) {
      const torsoPivot = new THREE.Group();
      torsoPivot.position.set(0, 0.96, -0.02);

      const torso = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.64, 0.84, 0.36)),
        sc.isChairman ? chairmanSuitMat : suitMat
      );
      torso.position.y = 0.42;
      const shirtV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.38)), shirtMat);
      shirtV.position.set(0, 0.64, 0.01);
      const tie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.44, 0.39)), tieMat);
      tie.position.set(0, 0.56, 0.02);

      const head = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.23, 10, 10)),
        makeToon(DIRECTOR_SKINS[idx % DIRECTOR_SKINS.length])
      );
      head.position.y = 1.08;

      const armGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.58, 0.18));
      armGeo.translate(0, -0.24, 0);
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.42, 0.74, 0.04);
      leftArm.add(new THREE.Mesh(armGeo, sc.isChairman ? chairmanSuitMat : suitMat));
      leftArm.rotation.x = -0.82;

      const rightArm = new THREE.Group();
      rightArm.position.set(0.42, 0.74, 0.04);
      rightArm.add(new THREE.Mesh(armGeo, sc.isChairman ? chairmanSuitMat : suitMat));
      rightArm.rotation.x = -0.82;

      torsoPivot.add(torso, shirtV, tie, head, leftArm, rightArm);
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

    seatGroup.position.set(sc.x, 0.04, sc.z);
    seatGroup.rotation.y = sc.rotY;
    scene.add(seatGroup);
  });

  // 7. Linear Suspended Brass Chandelier above Conference Table
  const chandelier = new THREE.Group();
  const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 0.14, 0.34)), brassMat);
  const diffuserMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF9C3' }));
  const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.06, 0.24)), diffuserMat);
  diffuser.position.y = -0.08;
  [-2.2, 2.2].forEach((rx) => {
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6)), bronzeMat);
    rod.position.set(rx, 0.8, 0);
    chandelier.add(rod);
  });
  chandelier.add(bar, diffuser);
  chandelier.position.set(0.9, 5.25, 0.4);
  scene.add(chandelier);

  // Decorative Executive Planter in back-right corner
  const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.5, 0.36, 0.95, 10)), makeToon('#334155'));
  pot.position.set(roomW / 2 - 1.3, 0.48, -roomD / 2 + 1.3);
  const foliage = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.85, 0)), makeToon('#15803D'));
  foliage.position.set(roomW / 2 - 1.3, 1.65, -roomD / 2 + 1.3);
  scene.add(pot, foliage);

  // Day / Night Switcher
  const dayBg = new THREE.Color(mood === 'tense' ? '#334155' : '#1E293B');
  const nightBg = new THREE.Color('#0B1120');

  const updateLightingForTimeOfDay = (targetScene: THREE.Scene, isDaytime: boolean) => {
    targetScene.background = isDaytime ? dayBg : nightBg;
    targetScene.fog = new THREE.Fog(isDaytime ? (mood === 'tense' ? '#334155' : '#1E293B') : '#0B1120', 42, 95);
    ambientLight.intensity = isDaytime ? (mood === 'tense' ? 0.54 : 0.72) : 0.34;
    hemiLight.intensity = isDaytime ? 0.56 : 0.26;
    keyLight.intensity = isDaytime ? (mood === 'tense' ? 0.98 : 1.32) : 0.72;
    keyLight.color.set(isDaytime ? (mood === 'tense' ? '#FECACA' : '#FFF7ED') : '#DBEAFE');
    moodPointLight.intensity = isDaytime ? (mood === 'tense' ? 1.9 : 0.95) : mood === 'tense' ? 2.6 : 1.65;
    panoMat.map = isDaytime ? dayPanoTex : nightPanoTex;
    panoMat.needsUpdate = true;
    diffuserMat.color.set(isDaytime ? '#FEF9C3' : '#FDE047');
  };

  const animateFrame = (tSec: number) => {
    // Subtle trophy gleam pulse & mood cove strip heartbeat during tense reviews
    if (mood === 'tense') {
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 4.2);
      moodStripMat.color.set(pulse > 0.5 ? '#EF4444' : '#991B1B');
      moodPointLight.intensity = 1.6 + pulse * 1.1;
    }

    // Animated board directors reacting to confidence / ultimatum mood
    for (let i = 0; i < directors.length; i++) {
      const d = directors[i];
      if (mood === 'tense') {
        // Leaning forward intently, shaking heads & gesturing during crisis meetings
        d.torsoPivot.rotation.x = 0.16 + Math.sin(tSec * 2.2 + d.phase) * 0.05;
        d.head.rotation.y = Math.sin(tSec * 3.1 + d.phase) * 0.28;
        d.rightArm.rotation.x = -0.95 - Math.abs(Math.sin(tSec * 3.4 + d.phase)) * 0.36;
      } else if (mood === 'confident') {
        // Calm upright posture, approving nods
        d.torsoPivot.rotation.x = Math.sin(tSec * 1.1 + d.phase) * 0.03;
        d.head.rotation.x = Math.sin(tSec * 2.1 + d.phase) * 0.1;
        d.head.rotation.y = Math.sin(tSec * 0.8 + d.phase) * 0.14;
        d.rightArm.rotation.x = -0.82 - (d.isChairman ? Math.sin(tSec * 1.6) * 0.16 : 0);
      } else {
        // Measured deliberation & reviewing dossiers
        d.torsoPivot.rotation.x = 0.06 + Math.sin(tSec * 1.3 + d.phase) * 0.03;
        d.head.rotation.y = Math.sin(tSec * 1.2 + d.phase) * 0.2;
        d.rightArm.rotation.x = -0.84;
      }
    }

    // Subtle gleaming slow rotation on top-shelf trophies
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
