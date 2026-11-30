/**
 * Procedural Three.js WebGL2 Stadium Scene Builder for Football Manager Sim.
 *
 * Uses stylized flat-vector 2-step MeshToonMaterial shading + NoToneMapping + SRGBColorSpace,
 * 4 GPU-instanced crowd draw calls (seat, torso, head, raised scarf), real-time 3D cloth flags,
 * glowing Ultras/Away pyro flares + instanced curling smoke, camera flashes, tumbling confetti,
 * live 11v11 3D players + ball, iconic Tier 1 club stadium 3D landmarks, and full zero-leak disposal.
 */

import * as THREE from 'three';
import {
  Club,
  MatchPhase,
  PitchDesignId,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumRoofType,
  StadiumScoreboardType,
} from '../types';
import {
  PitchDesignConfig,
  SeatOccupancyProfile,
  StadiumArchitectureProfile,
  getClubCampusColors,
  getPitchDesign,
} from './liveSimVisualEngine';
import { IconicClubStadiumBlueprint } from './iconicClubStadiums';
import { resolveClubBannerTheme } from './fanSectionDesign';
import {
  ArenaMediaLevel,
  CrowdSection,
  FAN_3D_METRICS,
  PLAYER_3D_METRICS,
  StadiumDimensions3D,
  StadiumSeatLayoutBuffers,
  buildStadiumSeatLayout,
  computeStadiumDimensions3D,
  evaluateInstancedFanWave,
  hashDeterministic,
  isSeatOccupied,
  isWorldCupAwayHalfSeat,
  resolveArenaMediaLevel,
} from './stadiumWebGLCrowd';

export interface WorldCupAtmosphereConfig {
  active: boolean;
  stageLabel?: string;
  year?: number;
  isFinal?: boolean;
  hostFlag?: string;
  homeCode?: string;
  awayCode?: string;
}

export interface StadiumWebGLStructuralConfig {
  club: Club;
  capacity: number;
  stadiumName: string;
  arch: StadiumArchitectureProfile;
  iconicStadium: IconicClubStadiumBlueprint | null;
  pitchDesignId?: PitchDesignId;
  stadiumStyle: StadiumArchitectureStyle;
  roofType?: StadiumRoofType;
  floodlightType?: StadiumFloodlightType;
  scoreboardType?: StadiumScoreboardType;
  vipHospitalityActive: boolean;
  activeSponsorName?: string;
  worldCupMode?: WorldCupAtmosphereConfig;
}

export interface StadiumWebGLLiveCrowdState {
  seatProfile: SeatOccupancyProfile;
  stadiumPolicy: string;
  emptyBowl: boolean;
  isMatchdayActive: boolean;
  opponentColor: string;
  isDaytime: boolean;
  matchdaySpreadSeed?: number;
  worldCupMode?: WorldCupAtmosphereConfig;
}

export interface WavingFlagHandle {
  group: THREE.Group;
  cloth: THREE.Mesh;
  basePositions: Float32Array;
  phase: number;
  section: 'home' | 'away' | 'sideline';
}

export interface PyroEmitterSpec {
  x: number;
  y: number;
  z: number;
  isAway: boolean;
  phase: number;
  color: THREE.Color;
}

export interface Player3DHandle {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Mesh;
  shorts: THREE.Mesh;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  head: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  facing: number;
  isGk: boolean;
  side: 'home' | 'away' | 'referee';
  jerseyMat: THREE.MeshToonMaterial;
  shortsMat: THREE.MeshToonMaterial;
}

export interface StadiumWebGLSceneRig {
  dims: StadiumDimensions3D;
  layout: StadiumSeatLayoutBuffers;
  mediaLevel: ArenaMediaLevel;
  occupiedFlags: Uint8Array;
  occupiedIndices: Int32Array;
  occupiedCount: number;
  occupiedScarfIndices: Int32Array;
  occupiedScarfCount: number;
  // Core lights & environment refs for zero-teardown Day/Night updates
  ambientLight: THREE.AmbientLight;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  groundMat: THREE.MeshToonMaterial;
  dayBgColor: THREE.Color;
  nightBgColor: THREE.Color;
  dayFogColor: THREE.Color;
  nightFogColor: THREE.Color;
  nightGlowMaterials: THREE.MeshBasicMaterial[];
  floodlightGlowMaterials: THREE.MeshBasicMaterial[];
  etfeShellMat: THREE.MeshToonMaterial | null;
  // 4 GPU-instanced crowd meshes
  seatMesh: THREE.InstancedMesh;
  fanTorsoMesh: THREE.InstancedMesh;
  fanHeadMesh: THREE.InstancedMesh;
  scarfMesh: THREE.InstancedMesh;
  // Living stadium atmosphere actors
  flags: WavingFlagHandle[];
  pyroFlareMesh: THREE.InstancedMesh;
  pyroEmitters: PyroEmitterSpec[];
  smokeMesh: THREE.InstancedMesh;
  confettiMesh: THREE.InstancedMesh;
  flashMesh: THREE.InstancedMesh;
  flashSpots: Array<{ x: number; y: number; z: number; phase: number; speed: number }>;
  // Dynamic scrolling LED boards & live jumbotron
  ledTexture: THREE.CanvasTexture;
  jumbotronCanvas: HTMLCanvasElement;
  jumbotronCtx: CanvasRenderingContext2D | null;
  jumbotronTexture: THREE.CanvasTexture;
  // Live 11v11 3D players + referee + ball + shot arc + goal nets + lawn mower
  playersGroup: THREE.Group;
  homePlayers: Player3DHandle[];
  awayPlayers: Player3DHandle[];
  referee: Player3DHandle;
  ballGroup: THREE.Group;
  ballMesh: THREE.Mesh;
  ballShadow: THREE.Mesh;
  shotArcLine: THREE.Line;
  homeGoalNet: THREE.Mesh;
  awayGoalNet: THREE.Mesh;
  playerTunnelGroup: THREE.Group;
  mowerGroup: THREE.Group;
  // Zero-teardown updaters
  updateCrowdInPlace: (state: StadiumWebGLLiveCrowdState) => void;
  animateCrowdFrame: (
    tSec: number,
    isLive: boolean,
    isGoal: boolean,
    isUltrasPolicy: boolean
  ) => void;
  animateAtmosphereFrame: (
    tSec: number,
    dt: number,
    opts: {
      emptyBowl: boolean;
      isMatchdayActive: boolean;
      isDaytime: boolean;
      isLive: boolean;
      isGoal: boolean;
      occPct: number;
      stadiumPolicy: string;
      ballX?: number;
      ballZ?: number;
    }
  ) => void;
  updateJumbotron: (params: {
    homeShort: string;
    awayShort: string;
    userGoals: number;
    oppGoals: number;
    homeColor: string;
    awayColor: string;
    isLive: boolean;
    isGoal: boolean;
    emptyBowl: boolean;
  }) => void;
  updateLightingForTimeOfDay: (scene: THREE.Scene, isDaytime: boolean) => void;
  updateAwayTeamColors: (awayHex: string) => void;
  dispose: () => void;
}

const SKIN_HEX = ['#FDE68A', '#F3C998', '#D99B66', '#B87344', '#7C4B2C'];

function safeHex(raw?: string | null, fallback = '#DC2626'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed}`;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[0]}${trimmed[0]}${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}`;
  }
  return fallback;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function createTwoStepToonGradient(): THREE.DataTexture {
  // Crisp 2-step stylized toon ramp: rich shadow band (0.74) -> bright lit band (1.0)
  const data = new Uint8Array([
    188, 188, 188, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createPitchTexture(
  design: PitchDesignConfig,
  pitchDesignId: PitchDesignId | undefined,
  maxAnisotropy: number,
  clubPrimaryHex = '#1D4ED8'
): THREE.CanvasTexture {
  const w = 1024;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base turf fill
  ctx.fillStyle = design.turfPrimary;
  ctx.fillRect(0, 0, w, h);

  // Distinct high-contrast mowed turf patterns for all 4 Pitch Design options
  const stripes = 14;
  const stripeW = w / stripes;
  if (pitchDesignId === 'classic_cut') {
    // British Checkerboard Turf: crisp high-contrast meadow squares
    const rows = 8;
    const rowH = h / rows;
    ctx.fillStyle = '#3DB462';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#227D42';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < stripes; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillRect(c * stripeW, r * rowH, stripeW, rowH);
        }
      }
    }
  } else if (pitchDesignId === 'continental_carpet') {
    // Continental Velvet Carpet: deep UEFA-style woven horizontal + vertical broadcast grid
    ctx.fillStyle = '#1E7F4E';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#14623B';
    for (let c = 0; c < stripes; c += 2) {
      ctx.fillRect(c * stripeW, 0, stripeW, h);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    const bands = 8;
    const bandH = h / bands;
    for (let r = 0; r < bands; r += 2) {
      ctx.fillRect(0, r * bandH, w, bandH);
    }
    // Royal-cobalt UEFA touchline frame border right along outer grass edge
    ctx.strokeStyle = '#1E467A';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, w - 18, h - 18);
  } else if (pitchDesignId === 'club_heritage') {
    // Club Heritage Surround: bold diagonal heritage mow sheen + club-colored touchline perimeter framing
    ctx.fillStyle = '#2A9152';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.fillStyle = '#1F7540';
    for (let c = -8; c < stripes + 8; c += 2) {
      ctx.beginPath();
      ctx.moveTo(c * stripeW, 0);
      ctx.lineTo((c + 1) * stripeW, 0);
      ctx.lineTo((c + 1 - 4) * stripeW, h);
      ctx.lineTo((c - 4) * stripeW, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Bold club-primary perimeter framing border around outer turf edge
    ctx.strokeStyle = safeHex(clubPrimaryHex, '#1D4ED8');
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, w - 22, h - 22);
  } else {
    // Mowed Matchday Stripes (emerald_stripe): crisp sunlit emerald vertical stripes
    ctx.fillStyle = '#33A65E';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#238247';
    for (let c = 0; c < stripes; c += 2) {
      ctx.fillRect(c * stripeW, 0, stripeW, h);
    }
  }

  // Subtle sunlit center sheen
  const sheen = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.52);
  sheen.addColorStop(0, 'rgba(255,255,255,0.09)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.07)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Regulation crisp white pitch markings
  const padX = 28;
  const padY = 24;
  const fw = w - padX * 2;
  const fh = h - padY * 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4.2;

  // Outer touchlines & goal lines
  ctx.strokeRect(padX, padY, fw, fh);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(w / 2, padY);
  ctx.lineTo(w / 2, h - padY);
  ctx.stroke();

  // Center circle & spot
  const centerR = fh * 0.142;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, centerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & 6-yard boxes
  const penW = fw * 0.158;
  const penH = fh * 0.58;
  const sixW = fw * 0.056;
  const sixH = fh * 0.27;
  const penSpotOff = fw * 0.106;
  const penArcR = centerR * 0.94;

  // Left penalty area
  ctx.strokeRect(padX, h / 2 - penH / 2, penW, penH);
  ctx.strokeRect(padX, h / 2 - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + penSpotOff, h / 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + penSpotOff, h / 2, penArcR, -0.64, 0.64);
  ctx.stroke();

  // Right penalty area
  ctx.strokeRect(w - padX - penW, h / 2 - penH / 2, penW, penH);
  ctx.strokeRect(w - padX - sixW, h / 2 - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(w - padX - penSpotOff, h / 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w - padX - penSpotOff, h / 2, penArcR, Math.PI - 0.64, Math.PI + 0.64);
  ctx.stroke();

  // Corner arcs
  const cornerR = 16;
  ctx.beginPath();
  ctx.arc(padX, padY, cornerR, 0, Math.PI * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX, padY, cornerR, Math.PI * 0.5, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - padX, h - padY, cornerR, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, h - padY, cornerR, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a high-resolution true oval athletics running track + green infield + D-zones
 * texture mapped linearly onto the elliptical oval bowl floor `(±ovalInnerRx, ±ovalInnerRz)`.
 */
function createAthleticsTrackTexture(
  trackHex: string,
  turfHex: string,
  apronHex: string,
  ovalRx: number,
  ovalRz: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const worldRx = ovalRx + 0.8;
  const worldRz = ovalRz + 0.8;
  const toX = (wx: number) => ((wx + worldRx) / (worldRx * 2)) * w;
  const toY = (wz: number) => ((wz + worldRz) / (worldRz * 2)) * h;
  const sx = w / (worldRx * 2);
  const sy = h / (worldRz * 2);

  // Outer track perimeter deck (subtle dark apron / track verge)
  ctx.fillStyle = apronHex;
  ctx.fillRect(0, 0, w, h);

  // Helper to trace a true world-space stadium capsule (2 straightaways + 2 true semicircular turns)
  const traceCapsule = (straightHalf: number, radius: number) => {
    const segs = 48;
    ctx.beginPath();
    // Right semicircle (-PI/2 -> +PI/2)
    for (let i = 0; i <= segs; i++) {
      const a = -Math.PI / 2 + (i / segs) * Math.PI;
      const px = toX(straightHalf + Math.cos(a) * radius);
      const py = toY(Math.sin(a) * radius);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    // Left semicircle (+PI/2 -> +3PI/2)
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI / 2 + (i / segs) * Math.PI;
      const px = toX(-straightHalf + Math.cos(a) * radius);
      const py = toY(Math.sin(a) * radius);
      ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // True 400m Olympic track proportions fitted cleanly inside (ovalRx=26.2, ovalRz=15.2)
  // Pitch is ±14.0 x ±9.2; track inner curb at R=10.1 clears touchlines cleanly and creates true D-zones behind goals!
  const straightHalf = 11.4;
  const innerTrackR = 10.1;
  const laneCount = 6;
  const laneWidth = 0.68;
  const outerTrackR = innerTrackR + laneCount * laneWidth; // 14.18 -> X reaches ±25.58, Z reaches ±14.18!

  // Outer running track concrete curb halo
  traceCapsule(straightHalf, outerTrackR + 0.45);
  ctx.fillStyle = '#CBD5E1';
  ctx.fill();

  // Main Mondo / synthetic running track surface
  traceCapsule(straightHalf, outerTrackR);
  ctx.fillStyle = trackHex;
  ctx.fill();

  // Subtle sun sheen across track
  const trackSheen = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.14, w * 0.5, h * 0.5, w * 0.52);
  trackSheen.addColorStop(0, 'rgba(255,255,255,0.06)');
  trackSheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = trackSheen;
  ctx.fill();

  // Crisp white painted lane dividers (6 running lanes)
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  for (let l = 0; l <= laneCount; l++) {
    const r = innerTrackR + l * laneWidth;
    traceCapsule(straightHalf, r);
    ctx.lineWidth = l === 0 || l === laneCount ? 3.2 : 1.75;
    ctx.stroke();
  }

  // White finish line & staggered start ticks along both straightaways
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(toX(straightHalf - 0.2), toY(-innerTrackR));
  ctx.lineTo(toX(straightHalf - 0.2), toY(-outerTrackR));
  ctx.stroke();

  ctx.lineWidth = 2.0;
  for (let l = 0; l < laneCount; l++) {
    const rMid = innerTrackR + (l + 0.5) * laneWidth;
    const stagX = -straightHalf + 1.2 + l * 0.55;
    ctx.beginPath();
    ctx.moveTo(toX(stagX), toY(rMid - laneWidth * 0.42));
    ctx.lineTo(toX(stagX), toY(rMid + laneWidth * 0.42));
    ctx.stroke();
  }

  // Green stadium infield + semicircular D-zones inside inner track curb
  traceCapsule(straightHalf, innerTrackR - 0.14);
  ctx.fillStyle = turfHex;
  ctx.fill();

  // Athletics D-zone arcs (high jump & javelin runways behind both goals)
  ctx.fillStyle = trackHex;
  ctx.globalAlpha = 0.85;
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.ellipse(
      toX(dir * 16.4),
      toY(0),
      3.5 * sx,
      5.6 * sy,
      0,
      dir === 1 ? -Math.PI / 2 : Math.PI / 2,
      dir === 1 ? Math.PI / 2 : Math.PI * 1.5
    );
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Inner white running-track curb ring
  traceCapsule(straightHalf, innerTrackR);
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 3.4;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createLedBoardTexture(
  clubName: string,
  sponsorName: string | undefined,
  primaryHex: string,
  secondaryHex: string,
  worldCupMode?: WorldCupAtmosphereConfig
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = worldCupMode?.active ? '#0B132B' : '#0F172A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Diagonal club color stripes & crisp LED typography (or Championship Gold World Cup festival ribbon!)
  const segments = worldCupMode?.active
    ? [
        { bg: '#0F172A', fg: '#FACC15', text: `WORLD CUP ${worldCupMode.year || ''}`.trim() },
        { bg: '#B45309', fg: '#FFFFFF', text: (worldCupMode.stageLabel || 'GLOBAL FINALS').toUpperCase().slice(0, 18) },
        { bg: primaryHex, fg: '#FFFFFF', text: clubName.toUpperCase().slice(0, 18) },
        { bg: '#1E3A8A', fg: '#FDE047', text: worldCupMode.isFinal ? 'GRAND FINAL' : 'FESTIVAL OF FOOTBALL' },
      ]
    : [
        { bg: primaryHex, fg: '#FFFFFF', text: clubName.toUpperCase().slice(0, 18) },
        { bg: '#111827', fg: secondaryHex === '#18191F' ? '#F8FAFC' : secondaryHex, text: (sponsorName || 'MATCHDAY LIVE').toUpperCase().slice(0, 18) },
        { bg: primaryHex, fg: '#FFFFFF', text: 'FOOTBALL SIM' },
        { bg: '#1E293B', fg: '#FDE047', text: 'OFFICIAL ARENA' },
      ];

  const segW = canvas.width / segments.length;
  segments.forEach((seg, i) => {
    const sx = i * segW;
    ctx.fillStyle = seg.bg;
    ctx.fillRect(sx, 8, segW - 4, canvas.height - 16);
    ctx.fillStyle = worldCupMode?.active ? '#FACC15' : '#FFFFFF';
    ctx.fillRect(sx, 4, segW - 4, 4);
    ctx.fillRect(sx, canvas.height - 8, segW - 4, 4);

    ctx.fillStyle = seg.fg;
    ctx.font = '900 32px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seg.text, sx + segW / 2, canvas.height / 2 + 1);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

function createCurvaBannerTexture(
  label: string,
  primaryHex: string,
  secondaryHex: string,
  textHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = secondaryHex;
  ctx.fillRect(0, 0, canvas.width, 14);
  ctx.fillRect(0, canvas.height - 14, canvas.width, 14);

  // Diagonal supporter chevrons at edges
  ctx.fillStyle = secondaryHex;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(14 + i * 16, 18, 8, canvas.height - 36);
    ctx.fillRect(canvas.width - 22 - i * 16, 18, 8, canvas.height - 36);
  }

  ctx.fillStyle = textHex;
  ctx.font = '900 40px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase().slice(0, 18), canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEtfeDiamondTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const dx = 32;
  const dy = 24;
  for (let row = -1; row < canvas.height / dy + 2; row++) {
    for (let col = -1; col < canvas.width / dx + 2; col++) {
      const cx = col * dx + (row % 2 === 0 ? 0 : dx / 2);
      const cy = row * dy;
      const isLit = (row + col) % 3 !== 0;
      ctx.beginPath();
      ctx.moveTo(cx, cy - dy * 0.9);
      ctx.lineTo(cx + dx * 0.48, cy);
      ctx.lineTo(cx, cy + dy * 0.9);
      ctx.lineTo(cx - dx * 0.48, cy);
      ctx.closePath();
      ctx.fillStyle = isLit ? accentHex : '#E2E8F0';
      ctx.globalAlpha = isLit ? 0.82 : 0.9;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.2);
  tex.needsUpdate = true;
  return tex;
}

function createJumbotronSurface(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

function paintJumbotron(
  ctx: CanvasRenderingContext2D | null,
  texture: THREE.CanvasTexture,
  params: {
    homeShort: string;
    awayShort: string;
    userGoals: number;
    oppGoals: number;
    homeColor: string;
    awayColor: string;
    isLive: boolean;
    isGoal: boolean;
    emptyBowl: boolean;
  }
) {
  if (!ctx) return;
  const w = 384;
  const h = 192;

  ctx.fillStyle = '#0B1220';
  ctx.fillRect(0, 0, w, h);

  // Subtle top bar
  ctx.fillStyle = params.isGoal ? '#10B981' : params.isLive ? '#059669' : '#1E293B';
  ctx.fillRect(0, 0, w, 40);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    params.emptyBowl
      ? 'STADIUM BLUEPRINT'
      : params.isGoal
      ? 'GOOOAL!'
      : params.isLive
      ? '● LIVE MATCH'
      : 'MATCHDAY',
    w / 2,
    21
  );

  // Home & Away color bars
  ctx.fillStyle = safeHex(params.homeColor, '#1D4ED8');
  ctx.fillRect(16, 56, 12, 112);
  ctx.fillStyle = safeHex(params.awayColor, '#DC2626');
  ctx.fillRect(w - 28, 56, 12, 112);

  // Team codes
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '800 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(params.homeShort.slice(0, 4).toUpperCase(), 38, 86);
  ctx.textAlign = 'right';
  ctx.fillText(params.awayShort.slice(0, 4).toUpperCase(), w - 38, 86);

  // Big crisp digital score
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 66px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${params.userGoals} - ${params.oppGoals}`, w / 2, 134);

  texture.needsUpdate = true;
}

function buildGoalAssembly(
  matPost: THREE.Material,
  matNet: THREE.Material,
  xSign: -1 | 1,
  pitchHalfX: number
): { group: THREE.Group; netBox: THREE.Mesh } {
  const g = new THREE.Group();
  const goalW = 3.45;
  const goalH = 1.52;
  const goalD = 1.25;
  const postR = 0.06;

  const postGeo = new THREE.CylinderGeometry(postR, postR, goalH, 6);
  const barGeo = new THREE.CylinderGeometry(postR, postR, goalW, 6);

  const leftPost = new THREE.Mesh(postGeo, matPost);
  leftPost.position.set(0, goalH / 2, -goalW / 2);
  const rightPost = new THREE.Mesh(postGeo, matPost);
  rightPost.position.set(0, goalH / 2, goalW / 2);
  const crossbar = new THREE.Mesh(barGeo, matPost);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(0, goalH, 0);

  // Net volume (clean translucent white cage behind goal line)
  const netBox = new THREE.Mesh(new THREE.BoxGeometry(goalD, goalH - 0.04, goalW - 0.04), matNet);
  netBox.position.set(xSign * (goalD / 2), goalH / 2, 0);

  g.add(leftPost, rightPost, crossbar, netBox);
  g.position.set(xSign * pitchHalfX, 0.02, 0);
  return { group: g, netBox };
}

function createStrutBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 6);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function buildCompositePlayer3D(
  side: 'home' | 'away' | 'referee',
  isGk: boolean,
  homePrimary: string,
  homeSecondary: string,
  awayPrimary: string,
  awaySecondary: string,
  skinHex: string,
  toonGrad: THREE.DataTexture,
  trackMat: <T extends THREE.Material>(m: T) => T,
  sharedGeos: {
    shadow: THREE.CircleGeometry;
    groundRingOuter: THREE.RingGeometry;
    groundRingInner: THREE.RingGeometry;
    leg: THREE.BoxGeometry;
    boot: THREE.BoxGeometry;
    shorts: THREE.BoxGeometry;
    torso: THREE.BoxGeometry;
    arm: THREE.BoxGeometry;
    head: THREE.SphereGeometry;
    hair: THREE.SphereGeometry;
  },
  shadowMat: THREE.MeshBasicMaterial,
  groundRingOuterMat: THREE.MeshBasicMaterial,
  groundRingInnerMat: THREE.MeshBasicMaterial,
  hairMat: THREE.MeshToonMaterial,
  bootMat: THREE.MeshToonMaterial
): Player3DHandle {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();

  const jerseyCol =
    side === 'referee'
      ? '#FACC15'
      : isGk
      ? side === 'home'
        ? '#F59E0B'
        : '#38BDF8'
      : side === 'home'
      ? homePrimary
      : awayPrimary;
  const shortsCol =
    side === 'referee'
      ? '#0F172A'
      : isGk
      ? '#0F172A'
      : side === 'home'
      ? homeSecondary === homePrimary
        ? '#FFFFFF'
        : homeSecondary
      : awaySecondary === awayPrimary
      ? '#FFFFFF'
      : awaySecondary;

  const jerseyMat = trackMat(
    new THREE.MeshToonMaterial({ color: jerseyCol, gradientMap: toonGrad })
  );
  const shortsMat = trackMat(
    new THREE.MeshToonMaterial({ color: shortsCol, gradientMap: toonGrad })
  );
  const skinMat = trackMat(
    new THREE.MeshToonMaterial({ color: skinHex, gradientMap: toonGrad })
  );
  const sockMat = side === 'referee' ? shortsMat : jerseyMat;

  // Ground contact shadow + crisp high-contrast broadcast ground ring flush on turf
  const shadow = new THREE.Mesh(sharedGeos.shadow, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.038;

  const groundRingOuter = new THREE.Mesh(sharedGeos.groundRingOuter, groundRingOuterMat);
  groundRingOuter.rotation.x = -Math.PI / 2;
  groundRingOuter.position.y = 0.042;

  const groundRingInner = new THREE.Mesh(sharedGeos.groundRingInner, groundRingInnerMat);
  groundRingInner.rotation.x = -Math.PI / 2;
  groundRingInner.position.y = 0.044;

  // Articulated Left & Right Legs (pivoted at hips y = 0.32)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.095, 0.32, 0);
  const leftLeg = new THREE.Mesh(sharedGeos.leg, sockMat);
  leftLeg.position.y = -0.15;
  const leftBoot = new THREE.Mesh(sharedGeos.boot, bootMat);
  leftBoot.position.set(0, -0.29, 0.035);
  leftLegPivot.add(leftLeg, leftBoot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.095, 0.32, 0);
  const rightLeg = new THREE.Mesh(sharedGeos.leg, sockMat);
  rightLeg.position.y = -0.15;
  const rightBoot = new THREE.Mesh(sharedGeos.boot, bootMat);
  rightBoot.position.set(0, -0.29, 0.035);
  rightLegPivot.add(rightLeg, rightBoot);

  // Athletic Shorts & Sculpted Jersey Torso
  const shorts = new THREE.Mesh(sharedGeos.shorts, shortsMat);
  shorts.position.y = 0.40;

  const torso = new THREE.Mesh(sharedGeos.torso, jerseyMat);
  torso.position.y = 0.72;

  // Articulated Left & Right Arms (pivoted at shoulders y = 0.88)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.265, 0.88, 0);
  const leftArm = new THREE.Mesh(sharedGeos.arm, jerseyMat);
  leftArm.position.y = -0.15;
  leftArmPivot.add(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.265, 0.88, 0);
  const rightArm = new THREE.Mesh(sharedGeos.arm, jerseyMat);
  rightArm.position.y = -0.15;
  rightArmPivot.add(rightArm);

  // Head + Hair Cap (standing total height ~1.24 units, strictly larger than seated fans!)
  const head = new THREE.Mesh(sharedGeos.head, skinMat);
  head.position.y = 1.07;

  const hair = new THREE.Mesh(sharedGeos.hair, hairMat);
  hair.position.set(0, 1.11, -0.02);
  hair.scale.set(1.03, 0.72, 1.04);

  bodyPivot.add(leftLegPivot, rightLegPivot, shorts, torso, leftArmPivot, rightArmPivot, head, hair);
  group.add(shadow, groundRingOuter, groundRingInner, bodyPivot);

  return {
    group,
    bodyPivot,
    torso,
    shorts,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    head,
    x: 0,
    y: 0,
    z: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    facing: side === 'home' ? Math.PI / 2 : -Math.PI / 2,
    isGk,
    side,
    jerseyMat,
    shortsMat,
  };
}

/**
 * Builds the entire stylized 3D WebGL2 stadium scene + 4 InstancedMesh crowd batches +
 * living atmosphere actors + iconic club stadium landmarks + 11v11 live players.
 */
export function buildStadiumWebGLScene(
  scene: THREE.Scene,
  config: StadiumWebGLStructuralConfig,
  maxAnisotropy: number
): StadiumWebGLSceneRig {
  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];
  const disposablesTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposablesTex.push(t);
    return t;
  };

  const toonGrad = trackTex(createTwoStepToonGradient());
  const makeToon = (color: THREE.ColorRepresentation, extra?: THREE.MeshToonMaterialParameters) =>
    trackMat(new THREE.MeshToonMaterial({ color, gradientMap: toonGrad, ...extra }));

  const clubColors = getClubCampusColors(config.club);
  const bannerTheme = resolveClubBannerTheme(clubColors);
  const design = getPitchDesign(config.pitchDesignId);
  const iconic = config.iconicStadium;
  const isBombonera = Boolean(iconic?.asymmetricForegroundPalcos);
  const dims = computeStadiumDimensions3D(config.arch, isBombonera);
  const layout = buildStadiumSeatLayout(dims);

  const accentPrimary = iconic?.accentPrimary || bannerTheme.primary;
  const accentSecondary = iconic?.accentSecondary || bannerTheme.secondary;
  const nightGlowHex = iconic?.nightGlowColor || bannerTheme.primary;
  const customRoof: StadiumRoofType = config.roofType || 'auto';
  const customLights: StadiumFloodlightType = config.floodlightType || 'auto';
  const customBoard: StadiumScoreboardType = config.scoreboardType || 'auto';
  const effectiveHasRoof =
    customRoof === 'open_air'
      ? false
      : customRoof !== 'auto'
      ? true
      : dims.hasRoofCanopy && !iconic?.openAirCauldron;

  // =========================================================================
  // 1. LIGHTING RIG (Zero real-time shadows, clean stylized sunlit/floodlit)
  // =========================================================================
  const ambientLight = new THREE.AmbientLight('#FFFFFF', 0.65);
  const hemiLight = new THREE.HemisphereLight('#E0F2FE', '#3B5E48', 0.55);
  const sunLight = new THREE.DirectionalLight('#FFF7E6', 1.38);
  sunLight.position.set(28, 46, 26);
  const rimLight = new THREE.DirectionalLight('#BFDBFE', 0.48);
  rimLight.position.set(-34, 24, -28);
  scene.add(ambientLight, hemiLight, sunLight, rimLight);

  const dayBgColor = new THREE.Color(dims.isAmateurGround ? '#6EA37E' : '#5E85B2');
  const nightBgColor = new THREE.Color('#0B1526');
  const dayFogColor = new THREE.Color(dims.isAmateurGround ? '#74A984' : '#658CB8');
  const nightFogColor = new THREE.Color('#0F1C33');

  const nightGlowMaterials: THREE.MeshBasicMaterial[] = [];
  const floodlightGlowMaterials: THREE.MeshBasicMaterial[] = [];
  let etfeShellMat: THREE.MeshToonMaterial | null = null;

  // =========================================================================
  // 2. OVERSIZED 340×340 SEAMLESS GROUND PLANE & STADIUM CAMPUS PLAZA
  // =========================================================================
  const groundMat = makeToon(dims.isAmateurGround ? '#4E885D' : '#4C7A63');
  const groundPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(340, 340)), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.14;
  scene.add(groundPlane);

  // Outer paved stadium plaza apron (bright architectural paving framing the venue cleanly)
  const plazaW = (dims.standInnerX + dims.standDepth + 6.5) * 2;
  const plazaD = (dims.standInnerZ + dims.standDepth + 6.5) * 2;
  const plazaMat = makeToon(dims.isAmateurGround ? '#669B70' : '#CBD5E1');
  let plazaMesh: THREE.Mesh;
  if (dims.isOvalTrackBowl) {
    const plazaGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 0.14, 64));
    plazaMesh = new THREE.Mesh(plazaGeo, plazaMat);
    plazaMesh.scale.set(
      dims.ovalInnerRx + dims.standDepth + 6.8,
      1,
      dims.ovalInnerRz + dims.standDepth + 6.8
    );
    plazaMesh.position.y = -0.07;
  } else {
    plazaMesh = new THREE.Mesh(
      trackGeo(
        dims.isRoundedBowl
          ? new THREE.CylinderGeometry(Math.max(plazaW, plazaD) * 0.54, Math.max(plazaW, plazaD) * 0.55, 0.14, 48)
          : new THREE.BoxGeometry(plazaW, 0.14, plazaD)
      ),
      plazaMat
    );
    plazaMesh.position.y = -0.07;
    if (dims.isRoundedBowl) {
      plazaMesh.scale.set(1.12, 1, 0.86);
    }
  }
  scene.add(plazaMesh);

  // Stylized campus park trees around outer avenues (adds scale & charm when orbiting)
  const treeTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 1.1, 5));
  const treeCanopyGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 0));
  const trunkMat = makeToon('#6B4F3B');
  const canopyMat = makeToon('#3B7A57');
  const treeCount = dims.isAmateurGround ? 28 : 22;
  const treeRingX = (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) + dims.standDepth + 9.5;
  const treeRingZ = (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) + dims.standDepth + 9.5;
  const trunkInst = new THREE.InstancedMesh(treeTrunkGeo, trunkMat, treeCount);
  const canopyInst = new THREE.InstancedMesh(treeCanopyGeo, canopyMat, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const a = (i / treeCount) * Math.PI * 2 + 0.17;
    const jitter = 1 + (hashDeterministic(i * 17.3) - 0.5) * 0.22;
    const tx = Math.cos(a) * treeRingX * jitter;
    const tz = Math.sin(a) * treeRingZ * jitter;
    const s = 0.85 + hashDeterministic(i * 41.1) * 0.5;
    dummy.position.set(tx, 0.48 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 1.45 * s, tz);
    dummy.scale.set(s * 1.05, s * 1.15, s * 1.05);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  scene.add(trunkInst, canopyInst);

  // =========================================================================
  // 3. PITCH SURROUND, RUNNING TRACK, TURF, GOALS, DUGOUTS & SCROLLING LEDS
  // =========================================================================
  const apronHex =
    design.apronColor === 'CLUB_PRIMARY' ? bannerTheme.primary : design.apronColor;

  if (dims.isOvalTrackBowl) {
    // True continuous elliptical oval running-track floor with 6 crisp painted lanes + D-zones!
    const trackHex = safeHex(iconic?.trackColor, '#B4533C');
    const ovalVergeHex = safeHex(apronHex, '#334155');
    const athleticsTrackTex = trackTex(
      createAthleticsTrackTexture(
        trackHex,
        design.turfPrimary,
        ovalVergeHex,
        dims.ovalInnerRx,
        dims.ovalInnerRz,
        maxAnisotropy
      )
    );
    const ovalFloorGeo = trackGeo(new THREE.CircleGeometry(1, 72));
    // Re-map UVs linearly across [-1, 1] x [-1, 1] so the elliptical scale maps 1:1 to canvas coordinates
    const pos = ovalFloorGeo.attributes.position as THREE.BufferAttribute;
    const uv = ovalFloorGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + 1) * 0.5, (pos.getY(i) + 1) * 0.5);
    }
    uv.needsUpdate = true;

    const ovalFloorMesh = new THREE.Mesh(
      ovalFloorGeo,
      trackMat(new THREE.MeshBasicMaterial({ map: athleticsTrackTex }))
    );
    ovalFloorMesh.rotation.x = -Math.PI / 2;
    ovalFloorMesh.scale.set(dims.ovalInnerRx + 0.8, dims.ovalInnerRz + 0.8, 1);
    ovalFloorMesh.position.y = 0.008;
    scene.add(ovalFloorMesh);
  } else {
    const apronMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry((dims.standInnerX + 1.2) * 2, (dims.standInnerZ + 1.2) * 2)),
      makeToon(apronHex)
    );
    apronMesh.rotation.x = -Math.PI / 2;
    apronMesh.position.y = 0.005;
    scene.add(apronMesh);

    if (dims.hasRunningTrack) {
      const trackHex = safeHex(iconic?.trackColor, '#B4533C');
      const trackRing = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(11.4, 15.2, 56)),
        makeToon(trackHex)
      );
      trackRing.rotation.x = -Math.PI / 2;
      trackRing.scale.set(1.28, 0.86, 1);
      trackRing.position.y = 0.012;
      scene.add(trackRing);
    }
  }

  // Regulation Pitch Surface
  const pitchTex = trackTex(
    createPitchTexture(design, config.pitchDesignId, maxAnisotropy, bannerTheme.primary)
  );
  const pitchMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(dims.pitchHalfX * 2, dims.pitchHalfZ * 2)),
    trackMat(new THREE.MeshBasicMaterial({ map: pitchTex }))
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.02;
  scene.add(pitchMesh);

  // 3D Goals + Nets
  const postMat = makeToon('#F8FAFC');
  const netMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.34,
      wireframe: true,
    })
  );
  const homeGoalAsm = buildGoalAssembly(postMat, netMat, -1, dims.pitchHalfX);
  const awayGoalAsm = buildGoalAssembly(postMat, netMat, 1, dims.pitchHalfX);
  scene.add(homeGoalAsm.group, awayGoalAsm.group);

  // Corner Flags
  const poleMat = makeToon('#F8FAFC');
  const cornerFlagMat = makeToon(accentPrimary);
  const cornerCoords: Array<[number, number]> = [
    [-dims.pitchHalfX + 0.15, -dims.pitchHalfZ + 0.15],
    [dims.pitchHalfX - 0.15, -dims.pitchHalfZ + 0.15],
    [-dims.pitchHalfX + 0.15, dims.pitchHalfZ - 0.15],
    [dims.pitchHalfX - 0.15, dims.pitchHalfZ - 0.15],
  ];
  const cfPoleGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5));
  const cfClothGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.03));
  for (const [cx, cz] of cornerCoords) {
    const pole = new THREE.Mesh(cfPoleGeo, poleMat);
    pole.position.set(cx, 0.45, cz);
    const cloth = new THREE.Mesh(cfClothGeo, cornerFlagMat);
    cloth.position.set(cx + 0.16, 0.78, cz);
    scene.add(pole, cloth);
  }

  // =========================================================================
  // NORTH TOUCHLINE COMPOSITE PLAYER ENTRANCE TUNNEL & TEAM DUGOUTS
  // =========================================================================
  const playerTunnelGroup = new THREE.Group();
  playerTunnelGroup.name = 'player-entrance-tunnel';

  const tunnelStandZ = dims.isOvalTrackBowl ? -dims.ovalInnerRz : -dims.standInnerZ;
  const tunnelPitchEdgeZ = -(dims.pitchHalfZ + 0.12);
  const tunnelMouthW = dims.isAmateurGround ? 2.5 : 3.2;
  const tunnelMouthH = dims.isAmateurGround ? 1.85 : 2.35;

  const tunnelDarkVoidMat = trackMat(new THREE.MeshBasicMaterial({ color: '#070B14' }));
  const tunnelConcreteMat = makeToon('#CBD5E1');
  const tunnelTrimMat = makeToon(accentPrimary);
  const tunnelCanopyMat = makeToon(accentPrimary);
  const tunnelCanopyStripeMat = makeToon(accentSecondary === accentPrimary ? '#F8FAFC' : accentSecondary);
  const tunnelSteelMat = makeToon('#E2E8F0');
  const tunnelCarpetMat = makeToon(safeHex(bannerTheme.primary, '#B91C1C'));
  const tunnelCarpetBorderMat = makeToon('#F8FAFC');

  // 1. Embedded Concrete Portal Archway + Dark Recessed Entrance Throat at North Stand Wall
  const portalCenterZ = tunnelStandZ - 0.42;
  const portalBackBox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(tunnelMouthW + 0.56, tunnelMouthH + 0.34, 1.55)),
    tunnelConcreteMat
  );
  portalBackBox.position.set(0, (tunnelMouthH + 0.34) * 0.5, portalCenterZ - 0.32);
  playerTunnelGroup.add(portalBackBox);

  // Dark recessed tunnel mouth facing the pitch
  const darkThroat = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(tunnelMouthW - 0.24, tunnelMouthH - 0.16, 0.75)),
    tunnelDarkVoidMat
  );
  darkThroat.position.set(0, (tunnelMouthH - 0.16) * 0.5 + 0.04, tunnelStandZ - 0.12);
  playerTunnelGroup.add(darkThroat);

  // Left & Right Architectural Portal Jamb Piers + Club Accent Lintel Fascia
  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, tunnelMouthH + 0.38, 0.85)),
      tunnelConcreteMat
    );
    jamb.position.set(sx * (tunnelMouthW * 0.5 + 0.12), (tunnelMouthH + 0.38) * 0.5, tunnelStandZ + 0.08);
    const jambStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, tunnelMouthH + 0.2, 0.9)),
      tunnelTrimMat
    );
    jambStripe.position.set(sx * (tunnelMouthW * 0.5 + 0.02), (tunnelMouthH + 0.2) * 0.5, tunnelStandZ + 0.1);
    playerTunnelGroup.add(jamb, jambStripe);
  }
  const portalLintel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(tunnelMouthW + 0.76, 0.42, 0.96)),
    tunnelTrimMat
  );
  portalLintel.position.set(0, tunnelMouthH + 0.24, tunnelStandZ + 0.1);
  playerTunnelGroup.add(portalLintel);

  // Crisp Procedural "PLAYERS TUNNEL" Portal Header Sign
  const tunnelSignTex = trackTex(
    createCurvaBannerTexture(
      'PLAYERS TUNNEL',
      accentPrimary,
      safeHex(accentSecondary, '#F8FAFC'),
      '#FFFFFF'
    )
  );
  const tunnelSignBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(tunnelMouthW + 0.38, 0.44)),
    trackMat(new THREE.MeshBasicMaterial({ map: tunnelSignTex }))
  );
  tunnelSignBoard.position.set(0, tunnelMouthH + 0.25, tunnelStandZ + 0.6);
  playerTunnelGroup.add(tunnelSignBoard);

  // 2. Retractable Ribbed Accordion Pitchside Tunnel Canopy (extending from stand wall toward touchline)
  const canopyStartZ = tunnelStandZ + 0.32;
  const canopyEndZ = dims.isOvalTrackBowl
    ? tunnelStandZ + 2.65
    : Math.min(tunnelPitchEdgeZ - 0.55, tunnelStandZ + 1.55);
  const canopyLen = Math.max(0.85, canopyEndZ - canopyStartZ);
  const canopyCenterZ = (canopyStartZ + canopyEndZ) * 0.5;
  const canopyW = tunnelMouthW * 0.84;
  const canopyH = tunnelMouthH * 0.82;
  const canopyRadius = canopyW * 0.5;
  const ribCount = dims.isOvalTrackBowl ? 6 : 4;

  // Vaulted half-cylinder accordion roof + alternating club-color rib hoops
  const canopyShell = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(
        canopyRadius,
        canopyRadius,
        canopyLen,
        12,
        1,
        true,
        0,
        Math.PI
      )
    ),
    trackMat(
      new THREE.MeshToonMaterial({
        color: accentPrimary,
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    )
  );
  canopyShell.rotation.x = Math.PI / 2;
  canopyShell.rotation.y = Math.PI / 2;
  canopyShell.position.set(0, canopyH * 0.48, canopyCenterZ);
  playerTunnelGroup.add(canopyShell);

  // Side skirt walls of the retractable accordion tunnel
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, canopyH * 0.52, canopyLen)),
      tunnelCanopyMat
    );
    skirt.position.set(sx * canopyRadius, canopyH * 0.26, canopyCenterZ);
    playerTunnelGroup.add(skirt);
  }

  // Ribbed metallic accordion frame hoops
  const hoopGeo = trackGeo(new THREE.TorusGeometry(canopyRadius + 0.03, 0.045, 5, 14, Math.PI));
  for (let r = 0; r <= ribCount; r++) {
    const f = r / ribCount;
    const hz = canopyStartZ + f * canopyLen;
    const hoop = new THREE.Mesh(hoopGeo, r % 2 === 0 ? tunnelSteelMat : tunnelCanopyStripeMat);
    hoop.position.set(0, canopyH * 0.48, hz);
    playerTunnelGroup.add(hoop);
  }

  // 3. Club-Colored Turf Entrance Walkway Carpet leading straight from tunnel mouth to halfway touchline
  const carpetStartZ = tunnelStandZ - 0.15;
  const carpetEndZ = tunnelPitchEdgeZ;
  const carpetLen = Math.max(1.2, carpetEndZ - carpetStartZ);
  const carpetCenterZ = (carpetStartZ + carpetEndZ) * 0.5;
  const carpetMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(canopyW * 0.88, carpetLen)),
    tunnelCarpetMat
  );
  carpetMesh.rotation.x = -Math.PI / 2;
  carpetMesh.position.set(0, 0.032, carpetCenterZ);
  playerTunnelGroup.add(carpetMesh);

  // Crisp white flanking trim lines & match ball plinth at halfway line
  for (const sx of [-1, 1]) {
    const trimLine = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.1, carpetLen)),
      tunnelCarpetBorderMat
    );
    trimLine.rotation.x = -Math.PI / 2;
    trimLine.position.set(sx * (canopyW * 0.44 + 0.05), 0.034, carpetCenterZ);
    playerTunnelGroup.add(trimLine);
  }
  const ballPlinth = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.52, 8)),
    tunnelSteelMat
  );
  ballPlinth.position.set(canopyW * 0.58, 0.28, tunnelPitchEdgeZ - 0.25);
  playerTunnelGroup.add(ballPlinth);

  scene.add(playerTunnelGroup);

  // Upgraded Home & Away Team Dugouts flanking the Player Entrance Tunnel
  const dugoutMat = makeToon('#1E293B');
  const dugoutSeatMat = makeToon(accentPrimary);
  const dugoutGlassMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#CBD5E1',
      gradientMap: toonGrad,
      transparent: true,
      opacity: 0.72,
    })
  );
  const dugoutRoofMat = makeToon(accentPrimary);
  const dugoutZ = -(dims.pitchHalfZ + 0.96);
  for (const dx of [-4.65, 4.65]) {
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.88, 0.14)), dugoutMat);
    backWall.position.set(dx, 0.44, dugoutZ - 0.42);
    const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.42, 0.62)), dugoutSeatMat);
    bench.position.set(dx, 0.22, dugoutZ - 0.04);
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 0.12, 1.08)), dugoutRoofMat);
    canopy.position.set(dx, 0.92, dugoutZ + 0.04);
    const sideGlassL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.84, 0.96)), dugoutGlassMat);
    sideGlassL.position.set(dx - 1.66, 0.44, dugoutZ);
    const sideGlassR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.84, 0.96)), dugoutGlassMat);
    sideGlassR.position.set(dx + 1.66, 0.44, dugoutZ);
    scene.add(backWall, bench, canopy, sideGlassL, sideGlassR);
  }

  // Scrolling Pitchside LED Advertising Boards (split cleanly on North touchline to frame the Player Entrance Tunnel!)
  const ledTexture = trackTex(
    createLedBoardTexture(
      config.club.name,
      config.activeSponsorName,
      bannerTheme.primary,
      bannerTheme.secondary,
      config.worldCupMode
    )
  );
  const ledMat = trackMat(new THREE.MeshBasicMaterial({ map: ledTexture }));
  if (!dims.isAmateurGround) {
    // On oval running-track stadiums, place LED boards tightly around the pitch infield so they never block the track
    const ledNorthZ = dims.isOvalTrackBowl ? -(dims.pitchHalfZ + 0.58) : -(dims.standInnerZ - 0.18);
    const ledEndX = dims.isOvalTrackBowl ? dims.pitchHalfX + 0.92 : dims.standInnerX - 0.18;

    // Split North LED board left & right of midfield so Player Entrance Tunnel opens cleanly onto the pitch
    const halfNorthLedSpan = Math.max(4, dims.pitchHalfX - 1.7);
    const northLedLeft = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(halfNorthLedSpan, 0.58)),
      ledMat
    );
    northLedLeft.position.set(-(1.95 + halfNorthLedSpan * 0.5), 0.32, ledNorthZ);
    const northLedRight = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(halfNorthLedSpan, 0.58)),
      ledMat
    );
    northLedRight.position.set(1.95 + halfNorthLedSpan * 0.5, 0.32, ledNorthZ);
    scene.add(northLedLeft, northLedRight);

    const homeLed = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(dims.pitchHalfZ * 2 + 0.6, 0.58)),
      ledMat
    );
    homeLed.rotation.y = Math.PI / 2;
    homeLed.position.set(-ledEndX, 0.32, 0);
    scene.add(homeLed);

    const awayLed = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(dims.pitchHalfZ * 2 + 0.6, 0.58)),
      ledMat
    );
    awayLed.rotation.y = -Math.PI / 2;
    awayLed.position.set(ledEndX, 0.32, 0);
    scene.add(awayLed);
  }

  // =========================================================================
  // 4. 3D STADIUM SLEEK ARCHITECTURAL BOWL, TIERS, PARAPETS & EXTERIOR CLADDING
  // =========================================================================
  // Bright sunlit architectural concrete terrace bowl (never an all-black pit!)
  const concreteStepMat = makeToon('#B4C0CE');

  // Club-matched exterior stadium cladding for standard stadiums; authentic original facades for iconic venues!
  const clubFacadeColor = new THREE.Color(bannerTheme.primary);
  const clubFacadeLuma =
    clubFacadeColor.r * 0.299 + clubFacadeColor.g * 0.587 + clubFacadeColor.b * 0.114;
  const defaultClubWallHex =
    clubFacadeLuma > 0.85
      ? '#' + new THREE.Color(bannerTheme.secondary).lerp(new THREE.Color('#F1F5F9'), 0.28).getHexString()
      : '#' + clubFacadeColor.clone().lerp(new THREE.Color('#F8FAFC'), 0.22).getHexString();

  const exteriorWallHex =
    iconic?.facadeStyle === 'colonnade_oval'
      ? '#E2DACB'
      : iconic?.facadeStyle === 'victorian_red_brick'
      ? '#9E3E30'
      : iconic?.facadeStyle === 'solar_panel_oval'
      ? '#27446B'
      : iconic?.facadeStyle === 'metallic_louvers'
      ? '#CBD5E1'
      : iconic?.facadeStyle === 'glazed_crimson_oval'
      ? '#B91C1C'
      : defaultClubWallHex;

  let exteriorWallMat: THREE.MeshToonMaterial;
  if (iconic?.facadeStyle === 'etfe_diamond_cushions') {
    const etfeTex = trackTex(createEtfeDiamondTexture(iconic.accentPrimary));
    etfeShellMat = trackMat(
      new THREE.MeshToonMaterial({
        map: etfeTex,
        color: '#FFFFFF',
        emissive: new THREE.Color(safeHex(iconic.nightGlowColor, '#DC2626')),
        emissiveIntensity: 0.22,
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    );
    exteriorWallMat = etfeShellMat;
  } else {
    exteriorWallMat = makeToon(exteriorWallHex, { side: THREE.DoubleSide });
  }
  const fasciaPrimaryMat = makeToon(safeHex(iconic?.tierBandColors?.[0], accentPrimary));
  const fasciaSecondaryMat = makeToon(safeHex(iconic?.tierBandColors?.[1], accentSecondary));
  const trimSteelMat = makeToon('#94A3B8');
  const trussDarkSteelMat = makeToon('#94A3B8');
  const trussChordLightMat = makeToon('#CBD5E1');
  const rimSilverMat = makeToon('#E8EEF5');
  // Outer roof lip accent matches the club's own secondary/primary palette (never hardcoded cyan)
  const rimEdgeMat = makeToon(safeHex(iconic?.tierBandColors?.[1], accentSecondary));

  // Helper to build a smooth lofted curved/elliptical 3D surface from (uSegs+1) x (vCount) rings
  const buildLoftedRingMesh = (
    uSegs: number,
    vCount: number,
    evalPoint: (uIdx: number, vIdx: number) => [number, number, number],
    flipWinding: boolean,
    mat: THREE.Material,
    closedU = false
  ): THREE.Mesh => {
    const uCols = closedU ? uSegs : uSegs + 1;
    const positions = new Float32Array(uCols * vCount * 3);
    const uvs = new Float32Array(uCols * vCount * 2);
    for (let u = 0; u < uCols; u++) {
      const uNorm = u / Math.max(1, uSegs);
      for (let v = 0; v < vCount; v++) {
        const [px, py, pz] = evalPoint(u, v);
        const idx = (u * vCount + v) * 3;
        positions[idx] = px;
        positions[idx + 1] = py;
        positions[idx + 2] = pz;
        const uvIdx = (u * vCount + v) * 2;
        uvs[uvIdx] = uNorm;
        uvs[uvIdx + 1] = v / Math.max(1, vCount - 1);
      }
    }
    const indices: number[] = [];
    for (let u = 0; u < uSegs; u++) {
      const uNext = closedU ? (u + 1) % uSegs : u + 1;
      for (let v = 0; v < vCount - 1; v++) {
        const a = u * vCount + v;
        const b = uNext * vCount + v;
        const c = u * vCount + (v + 1);
        const d = uNext * vCount + (v + 1);
        if (!flipWinding) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  };

  // Helper to build a razor-sleek floating curved/elliptical architectural roof ring + club inner accent strip
  const buildCurvedRoofArc = (
    uSegs: number,
    evalArc: (uIdx: number) => {
      inX: number;
      inZ: number;
      outX: number;
      outZ: number;
      y: number;
    },
    flipWinding: boolean,
    roofMat: THREE.Material,
    haloMat: THREE.Material,
    closedU = false
  ) => {
    const thickness = 0.22;
    // Sleek 5-station floating rim profile: inner-bot -> inner-top -> outer-top -> outer-bot -> inner-bot
    const canopy = buildLoftedRingMesh(
      uSegs,
      5,
      (u, v) => {
        const a = evalArc(u);
        if (v === 0 || v === 4) return [a.inX, a.y - thickness * 0.5, a.inZ];
        if (v === 1) return [a.inX, a.y + thickness * 0.5, a.inZ];
        if (v === 2) return [a.outX, a.y + thickness * 0.5, a.outZ];
        return [a.outX, a.y - thickness * 0.5, a.outZ];
      },
      flipWinding,
      roofMat,
      closedU
    );
    scene.add(canopy);

    // Crisp vibrant club-color inner fascia ribbon lining the floating ring
    const halo = buildLoftedRingMesh(
      uSegs,
      2,
      (u, v) => {
        const a = evalArc(u);
        return [a.inX, a.y - thickness * 0.5 + (v === 0 ? -0.18 : 0.14), a.inZ];
      },
      !flipWinding,
      haloMat,
      closedU
    );
    scene.add(halo);

    // Subtle crisp metallic highlight edge along outer lip
    const outerRim = buildLoftedRingMesh(
      uSegs,
      2,
      (u, v) => {
        const a = evalArc(u);
        return [a.outX, a.y - thickness * 0.5 + (v === 0 ? -0.06 : 0.08), a.outZ];
      },
      flipWinding,
      rimEdgeMat,
      closedU
    );
    scene.add(outerRim);
  };

  // Exact terrace deck height curve matching `tierOffsetY` in stadiumWebGLCrowd.ts minus 0.14 clearance
  const deckProfileY = (rf: number, maxH: number) => {
    const base = 0.42 + rf * (maxH - 0.65);
    if (!dims.hasUpperRing) return base;
    let extra = rf >= 0.48 ? 0.32 : 0;
    if (dims.hasThirdTier && rf >= 0.74) extra += 0.3;
    return base + extra;
  };
  const deckProfileDepth = (rf: number) => {
    const d = 0.48 + rf * (dims.standDepth - 0.85);
    if (!dims.hasUpperRing) return d;
    let extra = rf >= 0.48 ? 0.24 : 0;
    if (dims.hasThirdTier && rf >= 0.74) extra += 0.22;
    return d + extra;
  };

  const roofY = dims.standHeight + 1.65;
  const roofOuterX = (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) + dims.standDepth + 1.4;
  const roofOuterZ = (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) + dims.standDepth + 1.4;
  const roofInnerX = (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) + dims.standDepth * 0.62;
  const roofInnerZ = (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) + dims.standDepth * 0.62;

  const nightHaloMat = trackMat(
    new THREE.MeshBasicMaterial({ color: safeHex(nightGlowHex, accentPrimary), side: THREE.DoubleSide })
  );
  nightGlowMaterials.push(nightHaloMat);

  if (dims.isOvalTrackBowl) {
    // =========================================================================
    // TRUE CONTINUOUS 360-DEGREE ELLIPTICAL OVAL STADIUM BOWL (OLYMPIC TRACK)
    // =========================================================================
    const ovalSegs = 72;
    const evalOvalMaxH = (sinT: number) =>
      dims.standHeight + (dims.southHeight - dims.standHeight) * Math.max(0, sinT) * 0.65;

    // 1. Continuous 360° Sloped Concrete Seating Bowl (exact match to oval seat coordinates!)
    const ovalRfStops = [0, 0.25, 0.5, 0.53, 0.78, 1.0];
    // Profile stations: inner-base, inner-lip, 6 sloped terrace stops, outer-top, outer-base
    const ovalDeckMesh = buildLoftedRingMesh(
      ovalSegs,
      ovalRfStops.length + 4,
      (u, v) => {
        const theta = (u / ovalSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const maxH = evalOvalMaxH(sinT);
        const outerD = dims.standDepth + 0.95;

        let d = 0;
        let y = 0;
        if (v === 0) {
          d = 0;
          y = 0;
        } else if (v === 1) {
          d = 0;
          y = 0.42;
        } else if (v >= 2 && v < 2 + ovalRfStops.length) {
          const rf = ovalRfStops[v - 2];
          d = deckProfileDepth(rf);
          y = deckProfileY(rf, maxH);
        } else if (v === 2 + ovalRfStops.length) {
          d = outerD;
          y = maxH + 0.85;
        } else {
          d = outerD;
          y = 0;
        }
        return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
      },
      false,
      concreteStepMat,
      true
    );
    scene.add(ovalDeckMesh);

    // 2. Continuous 360° Club-Colored Inner Pitchside Parapet Wall
    const innerParapet = buildLoftedRingMesh(
      ovalSegs,
      4,
      (u, v) => {
        const theta = (u / ovalSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const d = v === 0 || v === 1 ? -0.18 : 0.12;
        const y = v === 0 || v === 3 ? 0 : 0.62;
        return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
      },
      false,
      fasciaPrimaryMat,
      true
    );
    scene.add(innerParapet);

    // 3. Continuous 360° Upper-Tier (and 3rd-Tier Colossus) Concourse Fascia Bands
    if (dims.hasUpperRing) {
      const tierStops = dims.hasThirdTier ? [0.48, 0.74] : [0.48];
      for (let ti = 0; ti < tierStops.length; ti++) {
        const stopRf = tierStops[ti];
        const bandD = dims.standDepth * stopRf;
        const bandMat = ti === 0 ? fasciaSecondaryMat : fasciaPrimaryMat;
        const midBand = buildLoftedRingMesh(
          ovalSegs,
          2,
          (u, v) => {
            const theta = (u / ovalSegs) * Math.PI * 2;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            const maxH = evalOvalMaxH(sinT);
            const baseY = deckProfileY(stopRf, maxH);
            return [
              cosT * (dims.ovalInnerRx + bandD),
              v === 0 ? baseY - 0.16 : baseY + 0.34,
              sinT * (dims.ovalInnerRz + bandD),
            ];
          },
          true,
          bandMat,
          true
        );
        scene.add(midBand);
      }
    }

    // 4. Sleek Continuous 360° Elliptical Exterior Architectural Facade Wall + Trim Belt + Slender Columns
    const extOuterD = dims.standDepth + 0.92;
    const extInnerD = dims.standDepth + 0.62;
    const ovalExtWall = buildLoftedRingMesh(
      ovalSegs,
      4,
      (u, v) => {
        const theta = (u / ovalSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const maxH = evalOvalMaxH(sinT) + 0.48;
        const d = v === 0 || v === 1 ? extInnerD : extOuterD;
        const y = v === 0 || v === 3 ? 0 : maxH;
        return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
      },
      false,
      exteriorWallMat,
      true
    );
    scene.add(ovalExtWall);

    const ovalExtBelt = buildLoftedRingMesh(
      ovalSegs,
      2,
      (u, v) => {
        const theta = (u / ovalSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const maxH = evalOvalMaxH(sinT);
        const d = dims.standDepth + 0.98;
        return [
          cosT * (dims.ovalInnerRx + d),
          maxH * 0.72 + (v === 0 ? 0.16 : -0.16),
          sinT * (dims.ovalInnerRz + d),
        ];
      },
      false,
      fasciaPrimaryMat,
      true
    );
    scene.add(ovalExtBelt);

    // Slender architectural colonnade / floating-roof support columns around the oval perimeter
    const isLimestoneColonnade = iconic?.facadeStyle === 'colonnade_oval';
    const pillarCount = isLimestoneColonnade ? 36 : 24;
    const pillarMat = isLimestoneColonnade ? makeToon('#EAE2D3') : rimSilverMat;
    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.28, 1, 0.28));
    for (let i = 0; i < pillarCount; i++) {
      const theta = (i / pillarCount) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const southSlim = Math.max(0, sinT);
      const h = evalOvalMaxH(sinT) + (effectiveHasRoof ? 1.55 - southSlim * 0.38 : 0.65);
      const px = cosT * (dims.ovalInnerRx + dims.standDepth + 1.05);
      const pz = sinT * (dims.ovalInnerRz + dims.standDepth + 1.05);
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.scale.set(1, h, 1);
      pillar.position.set(px, h / 2, pz);
      pillar.rotation.y = -theta;
      scene.add(pillar);
    }

    // Home Curva Bold Crested Banner & Capo Drums along West (-X) oval inner curve
    const bannerTex = trackTex(
      createCurvaBannerTexture(
        `${config.club.name.split(' ')[0]} CURVA`,
        bannerTheme.primary,
        bannerTheme.secondary,
        bannerTheme.bannerText
      )
    );
    const curvaBanner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(11.0, 1.05)),
      trackMat(new THREE.MeshBasicMaterial({ map: bannerTex }))
    );
    curvaBanner.rotation.y = Math.PI / 2;
    curvaBanner.position.set(-(dims.ovalInnerRx - 0.16), 0.72, 0);
    scene.add(curvaBanner);

    const drumMat = makeToon(bannerTheme.secondary);
    for (const dz of [-1.4, 1.4]) {
      const drum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.45, 8)), drumMat);
      drum.position.set(-(dims.ovalInnerRx - 0.65), 0.35, dz);
      scene.add(drum);
    }

    // 5. Sleek Floating Elliptical Architectural Roof Rim Ring (leaves entire upper tier & crowd wide open!)
    if (effectiveHasRoof) {
      const roofDeckMat = rimSilverMat;
      const hasMarathonGate = iconic?.roofStyle === 'olympiastadion_cantilever';
      const startAngle = hasMarathonGate ? 0.19 * Math.PI : 0;
      const endAngle = hasMarathonGate ? (2 - 0.19) * Math.PI : Math.PI * 2;
      const roofArcSegs = hasMarathonGate ? 60 : 72;

      buildCurvedRoofArc(
        roofArcSegs,
        (u) => {
          const theta = startAngle + (u / roofArcSegs) * (endAngle - startAngle);
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const maxH = evalOvalMaxH(sinT);
          const southSlim = Math.max(0, sinT);
          const rimDepth = Math.min(2.15, Math.max(1.15, dims.standDepth * (0.24 - southSlim * 0.09)));
          const outD = dims.standDepth + 1.15;
          const inD = outD - rimDepth;
          return {
            inX: cosT * (dims.ovalInnerRx + inD),
            inZ: sinT * (dims.ovalInnerRz + inD),
            outX: cosT * (dims.ovalInnerRx + outD),
            outZ: sinT * (dims.ovalInnerRz + outD),
            y: maxH + 1.65 - southSlim * 0.38,
          };
        },
        false,
        roofDeckMat,
        nightHaloMat,
        !hasMarathonGate
      );

      // Olympiastadion Signature: Twin monumental Marathon Gate stone pylons + Olympic cauldron on +X!
      if (hasMarathonGate) {
        const pylonMat = makeToon('#DDD4C3');
        const pylonH = dims.standHeight + 4.8;
        const pylonGeo = trackGeo(new THREE.BoxGeometry(2.2, pylonH, 1.8));
        for (const sz of [-1, 1]) {
          const gateAngle = sz * 0.18 * Math.PI;
          const gx = Math.cos(gateAngle) * (dims.ovalInnerRx + dims.standDepth + 1.2);
          const gz = Math.sin(gateAngle) * (dims.ovalInnerRz + dims.standDepth + 1.2);
          const pylon = new THREE.Mesh(pylonGeo, pylonMat);
          pylon.position.set(gx, pylonH / 2, gz);
          scene.add(pylon);
        }
        // Monumental Olympic Tripod & Glowing Cauldron centered in the Marathon Gate opening
        const cauldronX = dims.ovalInnerRx + dims.standDepth + 1.8;
        const bowl = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(1.15, 0.55, 0.85, 12)),
          makeToon('#475569')
        );
        bowl.position.set(cauldronX, dims.standHeight * 0.72, 0);
        const flame = new THREE.Mesh(
          trackGeo(new THREE.OctahedronGeometry(0.65, 0)),
          trackMat(new THREE.MeshBasicMaterial({ color: '#FB923C' }))
        );
        flame.position.set(cauldronX, dims.standHeight * 0.72 + 0.85, 0);
        const pedestal = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.45, 0.75, dims.standHeight * 0.72, 8)),
          pylonMat
        );
        pedestal.position.set(cauldronX, dims.standHeight * 0.36, 0);
        scene.add(pedestal, bowl, flame);
      }
    }
  } else {
  // =========================================================================
  // STANDARD RECTANGULAR / ROUNDED-CORNER BOWL ARCHITECTURE
  // =========================================================================

  // Helper to extrude a sleek sloped tiered stadium stand block (calibrated cleanly below seat buckets!)
  const buildStandWedge = (
    length: number,
    depth: number,
    height: number,
    posX: number,
    posZ: number,
    rotY: number,
    includeUpperFascia: boolean
  ) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(depth + 0.55, 0);
    shape.lineTo(depth + 0.55, height + 0.45);
    shape.lineTo(depth + 0.08, height + 0.45);
    // Step down cleanly along exact deckProfile stops so every straight-stand row sits flush!
    const stops = [1.0, 0.76, 0.72, 0.5, 0.46, 0.0];
    for (const rf of stops) {
      shape.lineTo(deckProfileDepth(rf), deckProfileY(rf, height));
    }
    shape.lineTo(0, 0.38);
    shape.closePath();

    const geo = trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: length,
        bevelEnabled: false,
      })
    );
    // Center along Z extrusion axis
    geo.translate(0, 0, -length / 2);

    const standGroup = new THREE.Group();
    const deck = new THREE.Mesh(geo, concreteStepMat);
    standGroup.add(deck);

    // Slim dark-slate architectural outer facade panel
    const backWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, height + 0.48, length + 0.14)),
      exteriorWallMat
    );
    backWall.position.set(depth + 0.68, (height + 0.48) / 2, 0);
    standGroup.add(backWall);

    // Crisp low-profile pitchside parapet in club primary
    const frontWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.46, length)),
      fasciaPrimaryMat
    );
    frontWall.position.set(0.04, 0.23, 0);
    standGroup.add(frontWall);

    // Crisp thin tier fascia strips (2nd tier & 3rd-tier colossus)
    if (includeUpperFascia && dims.hasUpperRing) {
      const midD = depth * 0.48;
      const midY = 0.42 + height * 0.48;
      const band = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.18, 0.32, length - 0.2)),
        fasciaSecondaryMat
      );
      band.position.set(midD, midY, 0);
      standGroup.add(band);

      if (dims.hasThirdTier) {
        const thirdD = depth * 0.74;
        const thirdY = 0.42 + height * 0.74 + 0.42;
        const thirdBand = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.18, 0.3, length - 0.2)),
          fasciaPrimaryMat
        );
        thirdBand.position.set(thirdD, thirdY, 0);
        standGroup.add(thirdBand);
      }
    }

    // Slender structural perimeter steel bay columns + crisp thin club-color accent line
    const ribCount = Math.max(3, Math.floor(length / 5.2));
    const colH = effectiveHasRoof ? height + 1.85 : height + 0.56;
    const ribGeo = trackGeo(new THREE.BoxGeometry(0.24, colH, 0.24));
    for (let i = 0; i <= ribCount; i++) {
      const f = i / ribCount;
      const rz = -length / 2 + f * length;
      const rib = new THREE.Mesh(ribGeo, dims.isRoundedBowl ? rimSilverMat : trussDarkSteelMat);
      rib.position.set(depth + 0.84, colH / 2, rz);
      standGroup.add(rib);
    }
    const extBelt = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.24, length + 0.16)),
      fasciaPrimaryMat
    );
    extBelt.position.set(depth + 0.8, height + 0.28, 0);
    standGroup.add(extBelt);

    standGroup.position.set(posX, 0, posZ);
    standGroup.rotation.y = rotY;
    scene.add(standGroup);
  };

  // North Main Stand (-Z, slopes outward toward -Z -> rotY = +Math.PI/2)
  if (dims.hasTopStand) {
    const len = dims.isAmateurGround ? dims.pitchHalfX * 1.5 : dims.straightHalfX * 2;
    buildStandWedge(len, dims.standDepth, dims.standHeight, 0, -dims.standInnerZ, Math.PI / 2, true);
  }

  // South Main Stand (+Z, slopes outward toward +Z -> rotY = -Math.PI/2)
  if (dims.hasBottomStand && !isBombonera) {
    buildStandWedge(
      dims.straightHalfX * 2,
      dims.standDepth,
      dims.southHeight,
      0,
      dims.standInnerZ,
      -Math.PI / 2,
      true
    );
  }

  // Home Curva End (-X, slopes outward toward -X -> rotY = Math.PI)
  if (dims.hasHomeEndStand) {
    const len = dims.isSemiProGround ? dims.straightHalfZ * 1.7 : dims.straightHalfZ * 2;
    buildStandWedge(len, dims.standDepth, dims.standHeight, -dims.standInnerX, 0, Math.PI, true);

    // Home Curva Bold Crested Banner & Capo Drum Platform!
    const bannerTex = trackTex(
      createCurvaBannerTexture(
        `${config.club.name.split(' ')[0]} CURVA`,
        bannerTheme.primary,
        bannerTheme.secondary,
        bannerTheme.bannerText
      )
    );
    const curvaBanner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(len * 0.72, 1.05)),
      trackMat(new THREE.MeshBasicMaterial({ map: bannerTex }))
    );
    curvaBanner.rotation.y = Math.PI / 2;
    curvaBanner.position.set(-(dims.standInnerX - 0.16), 0.72, 0);
    scene.add(curvaBanner);

    // Capo stand + twin bass drums right in front of the Home Curva
    const drumMat = makeToon(bannerTheme.secondary);
    for (const dz of [-1.2, 1.2]) {
      const drum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.45, 8)), drumMat);
      drum.position.set(-(dims.standInnerX - 0.55), 0.35, dz);
      scene.add(drum);
    }
  }

  // Away End (+X, slopes outward toward +X -> rotY = 0)
  if (dims.hasAwayEndStand) {
    buildStandWedge(
      dims.straightHalfZ * 2,
      dims.standDepth,
      dims.awayHeight,
      dims.standInnerX,
      0,
      0,
      true
    );
  }

  // LA BOMBONERA SIGNATURE: Sheer 3-story Royal Blue & Gold Palcos VIP Tower Wall on +Z!
  if (isBombonera) {
    const wallLen = dims.straightHalfX * 2 + 5.5;
    const wallH = dims.standHeight + 3.2;
    const palcosGroup = new THREE.Group();
    const blueWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(wallLen, wallH, 2.8)),
      makeToon('#0038A8')
    );
    blueWall.position.set(0, wallH / 2, dims.standInnerZ + 1.5);
    palcosGroup.add(blueWall);

    // 3 iconic golden horizontal VIP balcony tiers + glowing box windows
    for (let floor = 0; floor < 3; floor++) {
      const fy = 2.1 + floor * (wallH * 0.27);
      const goldStripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(wallLen + 0.18, 0.52, 3.05)),
        makeToon('#F5C400')
      );
      goldStripe.position.set(0, fy, dims.standInnerZ + 1.45);
      palcosGroup.add(goldStripe);

      const glassRow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(wallLen - 1.2, 0.85, 0.25)),
        trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }))
      );
      glassRow.position.set(0, fy + 0.72, dims.standInnerZ + 0.08);
      palcosGroup.add(glassRow);
    }
    scene.add(palcosGroup);
  }

  // Smooth Lofted Curved Corner Bowl Connectors — exact height match under corner seats (ZERO clipping!)
  if (dims.hasCorners) {
    const quadrants: Array<{ sx: -1 | 1; sz: -1 | 1; skip: boolean }> = [
      { sx: 1, sz: 1, skip: isBombonera },
      { sx: -1, sz: 1, skip: isBombonera },
      { sx: -1, sz: -1, skip: false },
      { sx: 1, sz: -1, skip: false },
    ];
    const innerR = dims.isRoundedBowl ? dims.cornerInnerR : 0.4;
    const outerR = innerR + dims.standDepth + 0.95;
    const arcSegs = 14;
    const cornerRfStops = [0, 0.25, 0.5, 0.53, 0.78, 1.0];

    for (const q of quadrants) {
      if (q.skip) continue;
      const endH = q.sx === 1 ? dims.awayHeight : dims.standHeight;
      const sideH = q.sz === 1 ? dims.southHeight : dims.standHeight;
      const flip = q.sx * q.sz < 0;
      const ox = q.sx * dims.straightHalfX;
      const oz = q.sz * dims.straightHalfZ;

      const evalCornerMaxH = (theta: number) =>
        endH + (sideH - endH) * (theta / (Math.PI * 0.5));

      // Smooth lofted curved seating terrace (matches endH -> sideH slope seamlessly!)
      const cornerDeck = buildLoftedRingMesh(
        arcSegs,
        cornerRfStops.length + 4,
        (u, v) => {
          const theta = (u / arcSegs) * (Math.PI * 0.5);
          const maxH = evalCornerMaxH(theta);
          let r = innerR;
          let y = 0;
          if (v === 0) {
            r = innerR;
            y = 0;
          } else if (v === 1) {
            r = innerR;
            y = 0.38;
          } else if (v >= 2 && v < 2 + cornerRfStops.length) {
            const rf = cornerRfStops[v - 2];
            r = innerR + deckProfileDepth(rf);
            y = deckProfileY(rf, maxH);
          } else if (v === 2 + cornerRfStops.length) {
            r = outerR;
            y = maxH + 0.85;
          } else {
            r = outerR;
            y = 0;
          }
          return [ox + q.sx * Math.cos(theta) * r, y, oz + q.sz * Math.sin(theta) * r];
        },
        flip,
        concreteStepMat
      );
      scene.add(cornerDeck);

      // Curved front pitchside parapet wall connecting straight parapets cleanly
      const cornerParapet = buildLoftedRingMesh(
        arcSegs,
        4,
        (u, v) => {
          const theta = (u / arcSegs) * (Math.PI * 0.5);
          const r = v === 0 || v === 1 ? innerR - 0.14 : innerR + 0.14;
          const y = v === 0 || v === 3 ? 0 : 0.58;
          return [ox + q.sx * Math.cos(theta) * r, y, oz + q.sz * Math.sin(theta) * r];
        },
        flip,
        fasciaPrimaryMat
      );
      scene.add(cornerParapet);

      // Curved exterior architectural facade wall matching height blend cleanly
      const cornerExtWall = buildLoftedRingMesh(
        arcSegs,
        4,
        (u, v) => {
          const theta = (u / arcSegs) * (Math.PI * 0.5);
          const maxH = evalCornerMaxH(theta) + 0.48;
          const r = v === 0 || v === 1 ? outerR - 0.38 : outerR - 0.08;
          const y = v === 0 || v === 3 ? 0 : maxH;
          return [ox + q.sx * Math.cos(theta) * r, y, oz + q.sz * Math.sin(theta) * r];
        },
        flip,
        exteriorWallMat
      );
      scene.add(cornerExtWall);

      // Curved sleek club-colored exterior top trim
      const cornerBelt = buildLoftedRingMesh(
        arcSegs,
        2,
        (u, v) => {
          const theta = (u / arcSegs) * (Math.PI * 0.5);
          const maxH = evalCornerMaxH(theta);
          const r = outerR - 0.02;
          return [
            ox + q.sx * Math.cos(theta) * r,
            maxH + 0.28 + (v === 0 ? 0.14 : -0.14),
            oz + q.sz * Math.sin(theta) * r,
          ];
        },
        flip,
        fasciaPrimaryMat
      );
      scene.add(cornerBelt);
    }
  }

  // Note: Allianz ETFE diamond cushion facade is applied directly to exteriorWallMat above
  // so it hugs every straight stand wall and curved corner flush with zero cylinder clipping!

  // =========================================================================
  // 5. SLEEK ARCHITECTURAL FLOATING ROOF RING (ROUNDED) & OPEN STEEL TRUSSES (BOX)
  // =========================================================================
  if (effectiveHasRoof) {
    const isGeordieAsym = iconic?.roofStyle === 'asymmetric_geordie_cantilever';
    const northRoofY = isGeordieAsym ? roofY + 2.1 : roofY;
    const homeRoofY = isGeordieAsym ? roofY + 1.7 : roofY;
    const awayRoofY = roofY - 0.18;
    const southRoofY = dims.southHeight + 1.25;

    const useTrussRoof =
      customRoof === 'truss_canopy'
        ? true
        : customRoof === 'floating_ring' || customRoof === 'cable_tension' || customRoof === 'arch_crown'
        ? false
        : !dims.isRoundedBowl;

    if (useTrussRoof) {
      // OPEN-LATTICE ARCHITECTURAL STEEL ROOF TRUSSES (English Box / Smaller Arenas!)
      const buildOpenTrussStandRoof = (
        spanLen: number,
        trussDepth: number,
        x: number,
        y: number,
        z: number,
        rotY: number
      ) => {
        const tg = new THREE.Group();
        const chordH = 0.68;
        const barThick = 0.15;
        const halfL = spanLen * 0.5;

        // Front pitch-facing & rear top/bottom truss chords (open skeletal lattice!)
        for (const dz of [-trussDepth * 0.5, trussDepth * 0.5]) {
          const topChord = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(spanLen, barThick, barThick)),
            trussChordLightMat
          );
          topChord.position.set(0, chordH, dz);
          const botChord = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(spanLen, barThick, barThick)),
            trussDarkSteelMat
          );
          botChord.position.set(0, 0, dz);
          tg.add(topChord, botChord);

          // Crisp vertical + diagonal Warren lattice web struts along the front & rear girders
          const bays = Math.max(6, Math.round(spanLen / 2.2));
          const bayW = spanLen / bays;
          for (let b = 0; b <= bays; b++) {
            const bx = -halfL + b * bayW;
            const post = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.11, chordH, 0.11)),
              trussDarkSteelMat
            );
            post.position.set(bx, chordH * 0.5, dz);
            tg.add(post);
            if (b < bays) {
              const diagA = new THREE.Vector3(bx, b % 2 === 0 ? 0 : chordH, dz);
              const diagB = new THREE.Vector3(bx + bayW, b % 2 === 0 ? chordH : 0, dz);
              tg.add(createStrutBetween(diagA, diagB, 0.052, trussChordLightMat));
            }
          }
        }

        // Cross-span steel cantilever rafters connecting rear girder to front girder + warm downlight pods
        const rafterCount = Math.max(4, Math.round(spanLen / 4.2));
        for (let r = 0; r <= rafterCount; r++) {
          const rx = -halfL + (r / rafterCount) * spanLen;
          const rafter = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.15, 0.15, trussDepth + 0.15)),
            trussChordLightMat
          );
          rafter.position.set(rx, chordH, 0);
          tg.add(rafter);
          const rafterBot = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.12, 0.12, trussDepth + 0.1)),
            trussDarkSteelMat
          );
          rafterBot.position.set(rx, 0, 0);
          tg.add(rafterBot);
          // Warm stadium underside light fixture
          if (r > 0 && r < rafterCount) {
            const lamp = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.45, 0.14, 0.28)),
              trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }))
            );
            lamp.position.set(rx, -0.08, trussDepth * 0.35);
            tg.add(lamp);
          }
        }

        // Crisp club-color inner trim strip tucked cleanly along the rear truss edge
        const accentRail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(spanLen, 0.16, 0.12)),
          nightHaloMat
        );
        accentRail.position.set(0, -0.22, -trussDepth * 0.5);
        tg.add(accentRail);

        tg.position.set(x, y, z);
        tg.rotation.y = rotY;
        scene.add(tg);
      };

      const trussD = Math.max(1.4, Math.min(2.4, dims.standDepth * 0.28));
      const outerZ = dims.standInnerZ + dims.standDepth + 0.72;
      const outerX = dims.standInnerX + dims.standDepth + 0.72;

      if (dims.hasTopStand) {
        const len = dims.isAmateurGround ? dims.pitchHalfX * 1.5 : dims.straightHalfX * 2;
        buildOpenTrussStandRoof(len, trussD, 0, northRoofY - 0.2, -(outerZ - trussD * 0.5), 0);
      }
      if (dims.hasHomeEndStand) {
        const len = dims.isSemiProGround ? dims.straightHalfZ * 1.7 : dims.straightHalfZ * 2;
        buildOpenTrussStandRoof(len, trussD, -(outerX - trussD * 0.5), homeRoofY - 0.2, 0, Math.PI / 2);
      }
      if (dims.hasAwayEndStand && iconic?.roofStyle !== 'olympiastadion_cantilever') {
        buildOpenTrussStandRoof(dims.straightHalfZ * 2, trussD, outerX - trussD * 0.5, awayRoofY - 0.2, 0, -Math.PI / 2);
      }
      if (dims.hasBottomStand && !isBombonera) {
        // Ultra-slim foreground steel truss bar keeps broadcast sightlines 100% open
        buildOpenTrussStandRoof(dims.straightHalfX * 2, 1.15, 0, southRoofY - 0.15, outerZ - 0.58, Math.PI);
      }
    } else {
      // SLEEK FLOATING CURVED ARCHITECTURAL ROOF RING (Rounded Bowls & Modern Mega Arenas!)
      const roofDeckMat = rimSilverMat;
      const buildRimCanopy = (
        w: number,
        d: number,
        x: number,
        y: number,
        z: number,
        edgeDir: 'N' | 'S' | 'W' | 'E'
      ) => {
        const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.22, d)), roofDeckMat);
        slab.position.set(x, y, z);
        scene.add(slab);

        // Crisp club-color inner fascia ribbon along pitch-facing lip
        const isNS = edgeDir === 'N' || edgeDir === 'S';
        const trim = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(isNS ? w : 0.2, 0.24, isNS ? 0.2 : d)),
          nightHaloMat
        );
        // Subtle crisp metallic highlight edge along outer lip
        const outerEdge = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(isNS ? w : 0.14, 0.14, isNS ? 0.14 : d)),
          rimEdgeMat
        );
        if (edgeDir === 'N') {
          trim.position.set(x, y - 0.08, z + d / 2 - 0.08);
          outerEdge.position.set(x, y - 0.06, z - d / 2 + 0.05);
        } else if (edgeDir === 'S') {
          trim.position.set(x, y - 0.08, z - d / 2 + 0.08);
          outerEdge.position.set(x, y - 0.06, z + d / 2 - 0.05);
        } else if (edgeDir === 'W') {
          trim.position.set(x + w / 2 - 0.08, y - 0.08, z);
          outerEdge.position.set(x - w / 2 + 0.05, y - 0.06, z);
        } else {
          trim.position.set(x - w / 2 + 0.08, y - 0.08, z);
          outerEdge.position.set(x + w / 2 - 0.05, y - 0.06, z);
        }
        scene.add(trim, outerEdge);
      };

      // Razor-sleek floating outer ring (~22% of stand depth) leaves 100% of seating, aisles & VIP ribbons visible!
      const rimD = Math.max(1.25, Math.min(2.15, dims.standDepth * 0.23));
      const southRimD = 1.1;
      const ringOuterZ = dims.standInnerZ + dims.standDepth + 0.95;
      const ringOuterX = dims.standInnerX + dims.standDepth + 0.95;

      buildRimCanopy(
        dims.straightHalfX * 2 + 0.12,
        rimD,
        0,
        northRoofY,
        -(ringOuterZ - rimD * 0.5),
        'N'
      );
      if (dims.hasBottomStand && !isBombonera) {
        buildRimCanopy(
          dims.straightHalfX * 2 + 0.12,
          southRimD,
          0,
          southRoofY,
          ringOuterZ - southRimD * 0.5,
          'S'
        );
      }
      if (dims.hasHomeEndStand) {
        buildRimCanopy(
          rimD,
          dims.straightHalfZ * 2 + 0.12,
          -(ringOuterX - rimD * 0.5),
          homeRoofY,
          0,
          'W'
        );
      }
      if (dims.hasAwayEndStand && iconic?.roofStyle !== 'olympiastadion_cantilever') {
        buildRimCanopy(
          rimD,
          dims.straightHalfZ * 2 + 0.12,
          ringOuterX - rimD * 0.5,
          awayRoofY,
          0,
          'E'
        );
      }

      // Smooth Curved Corner Floating Roof Rim Connectors + Slender Corner Columns!
      if (dims.hasCorners) {
        const innerR = dims.cornerInnerR;
        const outerRoofR = innerR + dims.standDepth + 0.95;
        const cornerQuadrants: Array<{
          sx: -1 | 1;
          sz: -1 | 1;
          skip: boolean;
          yEnd: number;
          ySide: number;
          dEnd: number;
          dSide: number;
        }> = [
          { sx: -1, sz: -1, skip: false, yEnd: homeRoofY, ySide: northRoofY, dEnd: rimD, dSide: rimD },
          {
            sx: 1,
            sz: -1,
            skip: iconic?.roofStyle === 'olympiastadion_cantilever',
            yEnd: awayRoofY,
            ySide: northRoofY,
            dEnd: rimD,
            dSide: rimD,
          },
          { sx: -1, sz: 1, skip: isBombonera, yEnd: homeRoofY, ySide: southRoofY, dEnd: rimD, dSide: southRimD },
          {
            sx: 1,
            sz: 1,
            skip: isBombonera || iconic?.roofStyle === 'olympiastadion_cantilever',
            yEnd: awayRoofY,
            ySide: southRoofY,
            dEnd: rimD,
            dSide: southRimD,
          },
        ];

        const cornerPostGeo = trackGeo(new THREE.BoxGeometry(0.28, 1, 0.28));
        for (const cq of cornerQuadrants) {
          if (cq.skip) continue;
          const ox = cq.sx * dims.straightHalfX;
          const oz = cq.sz * dims.straightHalfZ;
          buildCurvedRoofArc(
            14,
            (u) => {
              const f = u / 14;
              const theta = f * (Math.PI * 0.5);
              const curRimD = cq.dEnd + (cq.dSide - cq.dEnd) * f;
              const rIn = outerRoofR - curRimD;
              return {
                inX: ox + cq.sx * Math.cos(theta) * rIn,
                inZ: oz + cq.sz * Math.sin(theta) * rIn,
                outX: ox + cq.sx * Math.cos(theta) * outerRoofR,
                outZ: oz + cq.sz * Math.sin(theta) * outerRoofR,
                y: cq.yEnd + (cq.ySide - cq.yEnd) * f,
              };
            },
            cq.sx * cq.sz < 0,
            roofDeckMat,
            nightHaloMat,
            false
          );
          // 2 slender exterior support columns holding up the floating corner ring
          for (const cf of [0.32, 0.68]) {
            const theta = cf * (Math.PI * 0.5);
            const colY = cq.yEnd + (cq.ySide - cq.yEnd) * cf;
            const post = new THREE.Mesh(cornerPostGeo, rimSilverMat);
            post.scale.set(1, colY, 1);
            post.position.set(
              ox + cq.sx * Math.cos(theta) * (outerRoofR - 0.08),
              colY * 0.5,
              oz + cq.sz * Math.sin(theta) * (outerRoofR - 0.08)
            );
            scene.add(post);
          }
        }
      }
    }
  }
  }

  // =========================================================================
  // 5B. SLEEK LOW-PROFILE ILLUMINATED GLASS VIP SKYBOX RIBBONS
  // =========================================================================
  if (config.vipHospitalityActive) {
    const vipGroup = new THREE.Group();
    const vipFrameMat = makeToon('#1E293B');
    const vipLedgeMat = makeToon('#94A3B8');
    const vipGoldMat = makeToon('#F59E0B', { side: THREE.DoubleSide });
    const vipGlassMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#FEF3C7', side: THREE.DoubleSide })
    );
    const vipSignTex = trackTex(
      createCurvaBannerTexture('VIP EXECUTIVE SUITES', '#0F172A', '#F59E0B', '#FEF08A')
    );
    const vipSignMat = trackMat(
      new THREE.MeshBasicMaterial({ map: vipSignTex, side: THREE.DoubleSide })
    );

    if (dims.isOvalTrackBowl) {
      // Sleek curved illuminated glass VIP ribbon tucked along the upper concourse ledge!
      const vipSegs = 22;
      const startT = -0.76 * Math.PI;
      const endT = -0.24 * Math.PI;
      const vipD = dims.hasUpperRing ? dims.standDepth * 0.49 : dims.standDepth * 0.85;
      const baseH = dims.hasUpperRing
        ? deckProfileY(0.49, dims.standHeight) + 0.12
        : dims.standHeight + 0.16;
      const boxH = 0.78;
      const boxDepth = 0.88;

      const vipShell = buildLoftedRingMesh(
        vipSegs,
        5,
        (u, v) => {
          const theta = startT + (u / vipSegs) * (endT - startT);
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const d = v === 0 || v === 1 || v === 4 ? vipD - 0.08 : vipD + boxDepth;
          const y = v === 0 || v === 3 || v === 4 ? baseH : baseH + boxH;
          return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
        },
        false,
        vipFrameMat
      );
      vipGroup.add(vipShell);

      const vipGlass = buildLoftedRingMesh(
        vipSegs,
        2,
        (u, v) => {
          const theta = startT + (u / vipSegs) * (endT - startT);
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const d = vipD - 0.14;
          const y = v === 0 ? baseH + 0.14 : baseH + boxH - 0.12;
          return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
        },
        true,
        vipGlassMat
      );
      vipGroup.add(vipGlass);

      for (const gy of [baseH + 0.05, baseH + boxH + 0.04]) {
        const goldRim = buildLoftedRingMesh(
          vipSegs,
          2,
          (u, v) => {
            const theta = startT + (u / vipSegs) * (endT - startT);
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            const d = vipD - 0.18;
            return [cosT * (dims.ovalInnerRx + d), gy + (v === 0 ? -0.06 : 0.06), sinT * (dims.ovalInnerRz + d)];
          },
          true,
          vipGoldMat
        );
        vipGroup.add(goldRim);
      }

      const mullionGeo = trackGeo(new THREE.BoxGeometry(0.14, boxH - 0.12, 0.2));
      for (let m = 0; m <= 12; m++) {
        const theta = startT + (m / 12) * (endT - startT);
        const mx = Math.cos(theta) * (dims.ovalInnerRx + vipD - 0.15);
        const mz = Math.sin(theta) * (dims.ovalInnerRz + vipD - 0.15);
        const mullion = new THREE.Mesh(mullionGeo, vipFrameMat);
        mullion.position.set(mx, baseH + boxH * 0.5, mz);
        mullion.rotation.y = -theta + Math.PI / 2;
        vipGroup.add(mullion);
      }

      const signBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 0.56)), vipSignMat);
      signBoard.position.set(0, baseH + boxH + 0.34, -(dims.ovalInnerRz + vipD - 0.16));
      vipGroup.add(signBoard);
    } else {
      // Sleek Segmented Illuminated Glass VIP Ribbon Suites tucked cleanly along the upper concourse!
      const northSpan = dims.isAmateurGround
        ? dims.pitchHalfX * 1.02
        : dims.straightHalfX * 1.66;
      const boxH = dims.isAmateurGround ? 0.82 : 0.84;
      const boxD = dims.isAmateurGround ? 0.92 : 0.96;
      const northY = dims.isAmateurGround
        ? dims.standHeight + 0.32
        : dims.hasUpperRing
        ? 0.42 + dims.standHeight * 0.49 + 0.08
        : dims.standHeight + 0.16;
      const northZ = dims.isAmateurGround
        ? -(dims.standInnerZ + dims.standDepth * 0.72)
        : -(dims.standInnerZ + (dims.hasUpperRing ? dims.standDepth * 0.5 : dims.standDepth * 0.82));

      const buildSleekVipRibbon = (len: number, y: number, z: number, facingSouth: boolean) => {
        const g = new THREE.Group();
        const dir = facingSouth ? 1 : -1;

        const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, boxH, boxD)), vipFrameMat);
        body.position.set(0, y + boxH / 2, z);
        g.add(body);

        const glass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(len - 0.4, boxH - 0.26, 0.12)),
          vipGlassMat
        );
        glass.position.set(0, y + boxH / 2, z + dir * (boxD / 2 + 0.03));
        g.add(glass);

        // Sleek brushed-silver architectural concourse ledge + warm gold pinstripe
        const roofTrim = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(len + 0.24, 0.12, boxD + 0.28)),
          vipLedgeMat
        );
        roofTrim.position.set(0, y + boxH + 0.06, z + dir * 0.08);
        g.add(roofTrim);

        const balcony = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(len + 0.28, 0.11, boxD + 0.34)),
          vipGoldMat
        );
        balcony.position.set(0, y + 0.04, z + dir * 0.14);
        g.add(balcony);

        // Crisp dark suite dividers splitting the ribbon into luxury skybox bays
        const bays = Math.max(5, Math.floor(len / 2.2));
        const mulGeo = trackGeo(new THREE.BoxGeometry(0.14, boxH - 0.12, 0.18));
        for (let b = 0; b <= bays; b++) {
          const mx = -len / 2 + 0.2 + (b / bays) * (len - 0.4);
          const mul = new THREE.Mesh(mulGeo, vipFrameMat);
          mul.position.set(mx, y + boxH / 2, z + dir * (boxD / 2 + 0.06));
          g.add(mul);
        }

        const sign = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(Math.min(len * 0.44, 5.4), 0.52)),
          vipSignMat
        );
        sign.position.set(0, y + boxH + 0.36, z + dir * (boxD / 2 + 0.08));
        if (!facingSouth) sign.rotation.y = Math.PI;
        g.add(sign);

        vipGroup.add(g);
      };

      if (dims.hasTopStand) {
        buildSleekVipRibbon(northSpan, northY, northZ, true);
      }
      if (dims.hasBottomStand && !isBombonera && !dims.isAmateurGround) {
        const southY = dims.hasUpperRing
          ? 0.42 + dims.southHeight * 0.49 + 0.08
          : dims.southHeight + 0.14;
        const southZ =
          dims.standInnerZ + (dims.hasUpperRing ? dims.standDepth * 0.5 : dims.standDepth * 0.82);
        buildSleekVipRibbon(dims.straightHalfX * 1.4, southY, southZ, false);
      }
    }

    scene.add(vipGroup);
  }

  // =========================================================================
  // 5C. ZERO-TEARDOWN 3D FAN STRATEGY INSTALLATIONS (ULTRAS / BALANCED / FAMILY / COMMERCIAL)
  // Visible BOTH in empty Infrastructure Blueprint AND on Matchday!
  // =========================================================================
  const policyGroups: Record<'ultras' | 'balanced' | 'family' | 'commercial', THREE.Group> = {
    ultras: new THREE.Group(),
    balanced: new THREE.Group(),
    family: new THREE.Group(),
    commercial: new THREE.Group(),
  };

  {
    const homeEdgeX = dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX;
    const northEdgeZ = dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ;
    const endSpan = dims.isOvalTrackBowl ? 12.5 : Math.max(8, dims.straightHalfZ * 1.75);
    const sideSpan = dims.isOvalTrackBowl ? 20.0 : Math.max(12, dims.straightHalfX * 1.7);

    // --- 1. ULTRAS STRATEGY: Safe-standing steel crush barriers, giant ULTRAS CURVA banner, draped terrace flags & pyro launch rigs ---
    const steelRailMat = makeToon('#CBD5E1');
    const darkMetalMat = makeToon('#334155');
    const pyroBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FF5A1F' }));
    const ultrasBannerTex = trackTex(
      createCurvaBannerTexture('ULTRAS CURVA · SAFE STANDING', bannerTheme.primary, bannerTheme.secondary, bannerTheme.bannerText)
    );
    const ultrasBanner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(endSpan * 0.92, 1.55)),
      trackMat(new THREE.MeshBasicMaterial({ map: ultrasBannerTex }))
    );
    ultrasBanner.rotation.y = Math.PI / 2;
    ultrasBanner.position.set(-(homeEdgeX - 0.26), 1.12, 0);
    policyGroups.ultras.add(ultrasBanner);

    // Safe-standing metallic crush barrier rails tiered up the Home Curva
    for (let r = 0; r < 4; r++) {
      const rf = 0.18 + r * 0.22;
      const d = deckProfileDepth(rf);
      const ry = deckProfileY(rf, dims.standHeight) + 0.55;
      const rail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.12, endSpan * 0.86)),
        steelRailMat
      );
      rail.position.set(-(homeEdgeX + d), ry, 0);
      policyGroups.ultras.add(rail);
    }

    // Elevated Capo Megaphone Podium + Pyro Launch Rig Stations along Home Curva front
    const capoStage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.85, 2.8)), darkMetalMat);
    capoStage.position.set(-(homeEdgeX - 0.72), 0.45, 0);
    policyGroups.ultras.add(capoStage);
    for (const pz of [-4.2, -1.8, 1.8, 4.2]) {
      const rigBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.42, 0.55)), darkMetalMat);
      rigBox.position.set(-(homeEdgeX - 0.62), 0.25, pz);
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 6, 6)), pyroBeaconMat);
      beacon.position.set(-(homeEdgeX - 0.62), 0.56, pz);
      policyGroups.ultras.add(rigBox, beacon);
    }

    // Permanent draped terrace flags mounted along the Home Curva upper rail (visible in empty blueprint!)
    const uPoleGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 5));
    const uClothGeo = trackGeo(new THREE.PlaneGeometry(2.1, 1.3));
    const uPriMat = makeToon(bannerTheme.primary, { side: THREE.DoubleSide });
    const uSecMat = makeToon(bannerTheme.secondary, { side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      const fz = -endSpan * 0.42 + f * endSpan * 0.84;
      const fx = -(homeEdgeX + dims.standDepth * 0.72);
      const fy = dims.standHeight * 0.78;
      const pole = new THREE.Mesh(uPoleGeo, steelRailMat);
      pole.position.set(fx, fy + 1.8, fz);
      const cloth = new THREE.Mesh(uClothGeo, i % 2 === 0 ? uPriMat : uSecMat);
      cloth.rotation.y = Math.PI * 0.35;
      cloth.position.set(fx + 0.85, fy + 2.85, fz);
      policyGroups.ultras.add(pole, cloth);
    }

    // --- 2. FAMILY STRATEGY: Bright FAMILY ZONE flanking North banners, cheerful plaza family pavilion tents & friendly end banner ---
    const tunnelClearHalf = 2.35;
    const northWingSpan = Math.max(4.6, sideSpan * 0.44 - tunnelClearHalf);
    const northWingCenterX = tunnelClearHalf + northWingSpan * 0.5;

    const familyBannerTex = trackTex(
      createCurvaBannerTexture('FAMILY ZONE · ALL AGES', '#0284C7', '#FBBF24', '#FFFFFF')
    );
    const familyBannerMat = trackMat(new THREE.MeshBasicMaterial({ map: familyBannerTex }));
    const familyBannerGeo = trackGeo(new THREE.PlaneGeometry(northWingSpan, 1.18));
    for (const sx of [-1, 1]) {
      const fb = new THREE.Mesh(familyBannerGeo, familyBannerMat);
      fb.position.set(sx * northWingCenterX, 1.28, -(northEdgeZ - 0.24));
      policyGroups.family.add(fb);
    }

    const familyEndTex = trackTex(
      createCurvaBannerTexture(`${config.club.name.split(' ')[0]} FANS`, '#0EA5E9', '#34D399', '#FFFFFF')
    );
    const familyEndBanner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(endSpan * 0.78, 1.2)),
      trackMat(new THREE.MeshBasicMaterial({ map: familyEndTex }))
    );
    familyEndBanner.rotation.y = Math.PI / 2;
    familyEndBanner.position.set(-(homeEdgeX - 0.26), 1.02, 0);
    policyGroups.family.add(familyEndBanner);

    // Cheerful striped Family Fun-Zone Pavilion Tents on the outer stadium plaza!
    const tentColors = ['#38BDF8', '#34D399', '#FBBF24'];
    const tentBaseMat = makeToon('#F8FAFC');
    const plazaOffZ = northEdgeZ + dims.standDepth + 4.4;
    for (let t = 0; t < 3; t++) {
      const tx = -9 + t * 9;
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.5, 2.6)), tentBaseMat);
      base.position.set(tx, 0.75, -plazaOffZ);
      const roof = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(2.45, 1.65, 4)),
        makeToon(tentColors[t])
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.set(tx, 2.3, -plazaOffZ);
      policyGroups.family.add(base, roof);
    }

    // --- 3. COMMERCIAL STRATEGY: Golden EXECUTIVE CLUB flanking corporate banners & hospitality plaza lounges ---
    const commBannerTex = trackTex(
      createCurvaBannerTexture('EXECUTIVE CLUB · HOSPITALITY', '#0F172A', '#F59E0B', '#FDE047')
    );
    const commBannerMat = trackMat(new THREE.MeshBasicMaterial({ map: commBannerTex }));
    const commNorthGeo = trackGeo(new THREE.PlaneGeometry(northWingSpan, 1.18));
    for (const sx of [-1, 1]) {
      const cb = new THREE.Mesh(commNorthGeo, commBannerMat);
      cb.position.set(sx * northWingCenterX, 1.28, -(northEdgeZ - 0.24));
      policyGroups.commercial.add(cb);
    }

    if (dims.hasBottomStand && !isBombonera) {
      const commBannerS = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(sideSpan * 0.82, 1.2)),
        commBannerMat
      );
      commBannerS.rotation.y = Math.PI;
      commBannerS.position.set(0, 1.24, northEdgeZ - 0.24);
      policyGroups.commercial.add(commBannerS);
    }

    // Twin golden-trimmed Corporate Hospitality Welcome Lounges on outer stadium plaza
    const corpWallMat = makeToon('#1E293B');
    const corpGoldMat = makeToon('#F59E0B');
    const corpGlassMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    for (const cx of [-8.5, 8.5]) {
      const lounge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 2.1, 3.0)), corpWallMat);
      lounge.position.set(cx, 1.05, -plazaOffZ);
      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.3, 3.3)), corpGoldMat);
      trim.position.set(cx, 2.2, -plazaOffZ);
      const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 1.1, 0.16)), corpGlassMat);
      glass.position.set(cx, 1.1, -plazaOffZ + 1.54);
      policyGroups.commercial.add(lounge, trim, glass);
    }
  }

  scene.add(policyGroups.ultras, policyGroups.balanced, policyGroups.family, policyGroups.commercial);
  policyGroups.ultras.visible = false;
  policyGroups.balanced.visible = true;
  policyGroups.family.visible = false;
  policyGroups.commercial.visible = false;

  // =========================================================================
  // 5D. TIER 2 & TIER 1 BROADCAST & PRESS MEDIA INSTALLATIONS
  // Tier 2: Pitchside TV camera rigs + operators, press photographers, North TV Press Box, OB satellite truck
  // Tier 1: All Tier 2 media + Animated 4-cable overhead Spidercam, dual goal-end camera cranes,
  //         live touchline broadcast studio desk, expanded press banks & full OB uplink compound!
  // =========================================================================
  const mediaLevel = resolveArenaMediaLevel(config.club.tier);
  const pressFlashCoords: Array<{ x: number; y: number; z: number }> = [];
  let spidercamPod: THREE.Group | null = null;
  let spidercamCableGeo: THREE.BufferGeometry | null = null;
  let spidercamAnchors: Array<[number, number, number]> = [];
  let spidercamBaseY = Math.max(9.0, Math.min(13.8, dims.standHeight * 0.86 + 1.8));
  const spidercamState = { curX: 0, curZ: -1.4 };
  const craneArms: Array<{ pivot: THREE.Group; baseYaw: number; phase: number }> = [];
  const tallyLedMats: THREE.MeshBasicMaterial[] = [];

  if (mediaLevel === 'tier2' || mediaLevel === 'tier1') {
    const mediaGroup = new THREE.Group();
    const camDarkMat = makeToon('#0F172A');
    const camSlateMat = makeToon('#334155');
    const camSilverMat = makeToon('#CBD5E1');
    const camWhiteMat = makeToon('#F8FAFC');
    const pressVestMat = makeToon('#FACC15');
    const crewVestMat = makeToon('#FB923C');
    const truckAccentMat = makeToon(mediaLevel === 'tier1' ? '#0EA5E9' : '#F59E0B');
    const studioBlueMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38BDF8' }));
    const liveRedLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#EF4444' }));
    tallyLedMats.push(liveRedLedMat);

    // Shared geometries for pitchside TV camera rigs & press photographers
    const tripodLegGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.032, 1.15, 5));
    const camBodyGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.56));
    const camLensGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.11, 0.42, 8));
    const camHoodGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.12));
    const tallyLedGeo = trackGeo(new THREE.SphereGeometry(0.055, 6, 6));
    const crewTorsoGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.44, 0.2));
    const crewHeadGeo = trackGeo(new THREE.SphereGeometry(0.135, 6, 6));
    const crewLegGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.42, 0.12));
    const teleLensGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 0.44, 7));

    // Helper: Composite Pitchside Broadcast TV Camera Rig + Operator
    const buildBroadcastCameraRig = (x: number, z: number, lookAtX: number, lookAtZ: number) => {
      const rigGroup = new THREE.Group();
      rigGroup.position.set(x, 0, z);
      rigGroup.lookAt(lookAtX, 0, lookAtZ);

      // 3 tripod legs meeting at y = 1.05
      for (let l = 0; l < 3; l++) {
        const a = (l / 3) * Math.PI * 2 + 0.4;
        const leg = new THREE.Mesh(tripodLegGeo, camSlateMat);
        leg.position.set(Math.cos(a) * 0.22, 0.54, Math.sin(a) * 0.22);
        leg.rotation.z = Math.cos(a) * 0.34;
        leg.rotation.x = -Math.sin(a) * 0.34;
        rigGroup.add(leg);
      }

      // Broadcast camera head + silver shoulder plate + telephoto lens + matte hood + red LIVE tally
      const body = new THREE.Mesh(camBodyGeo, camDarkMat);
      body.position.set(0, 1.18, 0);
      const stripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.34, 0.07, 0.34)),
        camSilverMat
      );
      stripe.position.set(0, 1.2, 0.02);
      const lens = new THREE.Mesh(camLensGeo, camSlateMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 1.18, 0.42);
      const hood = new THREE.Mesh(camHoodGeo, camDarkMat);
      hood.position.set(0, 1.18, 0.64);
      const tally = new THREE.Mesh(tallyLedGeo, liveRedLedMat);
      tally.position.set(0, 1.36, 0.16);
      rigGroup.add(body, stripe, lens, hood, tally);

      // Camera operator standing behind the rig wearing high-vis broadcast vest
      const opZ = -0.58;
      const legL = new THREE.Mesh(crewLegGeo, camDarkMat);
      legL.position.set(-0.08, 0.21, opZ);
      const legR = new THREE.Mesh(crewLegGeo, camDarkMat);
      legR.position.set(0.08, 0.21, opZ);
      const torso = new THREE.Mesh(crewTorsoGeo, crewVestMat);
      torso.position.set(0, 0.66, opZ);
      const head = new THREE.Mesh(crewHeadGeo, makeToon(SKIN_HEX[1]));
      head.position.set(0, 1.02, opZ);
      const headset = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.12)),
        camDarkMat
      );
      headset.position.set(0, 1.03, opZ);
      rigGroup.add(legL, legR, torso, head, headset);

      mediaGroup.add(rigGroup);
    };

    // 4 Pitchside Broadcast TV Camera Rigs (strictly clear of dugouts at x=±4.65 and North tunnel at |x|<2.35!)
    const northCamZ = -(dims.pitchHalfZ + (dims.isOvalTrackBowl ? 1.15 : 0.94));
    const southCamZ = dims.pitchHalfZ + (dims.isOvalTrackBowl ? 1.15 : 0.86);
    buildBroadcastCameraRig(-10.6, northCamZ, 0, 0);
    buildBroadcastCameraRig(10.6, northCamZ, 0, 0);
    buildBroadcastCameraRig(-9.6, southCamZ, 0, 0);
    buildBroadcastCameraRig(9.6, southCamZ, 0, 0);

    // Press Photographer Banks behind both goals (4 in Tier 2, 8 in Tier 1)
    const buildPhotographer = (x: number, z: number, aimX: number, aimZ: number, skinIdx: number) => {
      const pg = new THREE.Group();
      pg.position.set(x, 0, z);
      pg.lookAt(aimX, 0, aimZ);

      const stool = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.28, 0.34)), camDarkMat);
      stool.position.set(0, 0.14, -0.05);
      const torso = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.38, 0.22)),
        pressVestMat
      );
      torso.position.set(0, 0.46, 0);
      const head = new THREE.Mesh(crewHeadGeo, makeToon(SKIN_HEX[skinIdx % SKIN_HEX.length]));
      head.position.set(0, 0.78, 0.04);
      const tele = new THREE.Mesh(teleLensGeo, camWhiteMat);
      tele.rotation.x = Math.PI / 2;
      tele.position.set(0, 0.66, 0.32);
      const monopod = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 0.64, 5)),
        camSlateMat
      );
      monopod.position.set(0, 0.32, 0.34);
      pg.add(stool, torso, head, tele, monopod);
      mediaGroup.add(pg);
      pressFlashCoords.push({ x, y: 0.72, z });
    };

    const photoX = dims.pitchHalfX + (dims.isOvalTrackBowl ? 1.65 : 1.18);
    const photoZs = mediaLevel === 'tier1' ? [-6.6, -4.1, 4.1, 6.6] : [-4.8, 4.8];
    photoZs.forEach((pz, idx) => {
      buildPhotographer(-photoX, pz, -dims.pitchHalfX + 4, 0, idx);
      buildPhotographer(photoX, pz, dims.pitchHalfX - 4, 0, idx + 2);
    });

    // Sleek Elevated North Stand TV Commentary & Press Box Gantry centered on the halfway line!
    if (dims.hasTopStand) {
      const pressBoxW = mediaLevel === 'tier1' ? 7.2 : 5.4;
      const pressBoxH = 1.32;
      const pressBoxD = 1.45;
      const northInnerZ = dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ;
      const pressBoxX = 0;
      const pressBoxZ = -(northInnerZ + dims.standDepth * 0.94);
      const pressBoxY = dims.standHeight + (dims.isAmateurGround ? 0.65 : 0.68);

      const pbGroup = new THREE.Group();
      pbGroup.position.set(pressBoxX, pressBoxY, pressBoxZ);

      const shell = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pressBoxW, pressBoxH, pressBoxD)),
        camDarkMat
      );
      shell.position.y = pressBoxH * 0.5;
      const glass = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pressBoxW - 0.4, pressBoxH * 0.54, 0.14)),
        studioBlueMat
      );
      glass.position.set(0, pressBoxH * 0.54, pressBoxD * 0.5 + 0.03);
      const roofCap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pressBoxW + 0.32, 0.16, pressBoxD + 0.36)),
        camSilverMat
      );
      roofCap.position.set(0, pressBoxH + 0.08, 0.08);

      const pressSignTex = trackTex(
        createCurvaBannerTexture(
          mediaLevel === 'tier1' ? 'WORLD FEED · PRESS BOX' : 'LIVE TV · PRESS BOX',
          '#0F172A',
          mediaLevel === 'tier1' ? '#0EA5E9' : '#F59E0B',
          '#FFFFFF'
        )
      );
      const pressSign = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(pressBoxW - 0.3, 0.58)),
        trackMat(new THREE.MeshBasicMaterial({ map: pressSignTex }))
      );
      pressSign.position.set(0, pressBoxH + 0.45, pressBoxD * 0.5 + 0.12);
      pbGroup.add(shell, glass, roofCap, pressSign);

      // Twin broadcast gantry cameras perched on the Press Box balcony
      for (const gx of [-pressBoxW * 0.3, pressBoxW * 0.3]) {
        const gCam = new THREE.Mesh(camBodyGeo, camSlateMat);
        gCam.position.set(gx, 0.34, pressBoxD * 0.5 + 0.28);
        const gLens = new THREE.Mesh(camLensGeo, camWhiteMat);
        gLens.rotation.x = Math.PI / 2;
        gLens.position.set(gx, 0.34, pressBoxD * 0.5 + 0.64);
        const gLed = new THREE.Mesh(tallyLedGeo, liveRedLedMat);
        gLed.position.set(gx, 0.52, pressBoxD * 0.5 + 0.38);
        pbGroup.add(gCam, gLens, gLed);
      }
      mediaGroup.add(pbGroup);
    }

    // Helper: Composite Outside Broadcast (OB) TV Satellite Uplink Truck
    const buildObTruck = (x: number, z: number, rotY: number) => {
      const truck = new THREE.Group();
      truck.position.set(x, 0, z);
      truck.rotation.y = rotY;

      // Trailer body + cab + broadcast livery stripe + windshield
      const trailer = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.75, 1.85, 4.1)),
        camWhiteMat
      );
      trailer.position.set(0, 1.24, -0.45);
      const stripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.81, 0.36, 4.14)),
        truckAccentMat
      );
      stripe.position.set(0, 1.38, -0.45);
      const cab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.68, 1.48, 1.32)),
        camDarkMat
      );
      cab.position.set(0, 1.04, 2.22);
      const windshield = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.46, 0.56, 0.12)),
        studioBlueMat
      );
      windshield.position.set(0, 1.26, 2.86);

      // 6 wheels grounded flush at y = 0.34
      const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 10));
      for (const wz of [-1.85, -0.75, 2.05]) {
        for (const wx of [-0.88, 0.88]) {
          const w = new THREE.Mesh(wheelGeo, camDarkMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, 0.34, wz);
          truck.add(w);
        }
      }

      // Roof-mounted parabolic satellite uplink dish pointing skyward
      const dishPedestal = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.62, 8)),
        camSlateMat
      );
      dishPedestal.position.set(0, 2.46, -0.95);
      const dish = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.92, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42)),
        camSilverMat
      );
      dish.position.set(0, 2.92, -0.95);
      dish.rotation.x = Math.PI * 0.72;
      dish.rotation.z = 0.24;
      const feedHorn = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.04, 0.06, 0.72, 6)),
        camDarkMat
      );
      feedHorn.position.set(0.12, 3.22, -0.68);
      feedHorn.rotation.x = 0.55;

      truck.add(trailer, stripe, cab, windshield, dishPedestal, dish, feedHorn);
      mediaGroup.add(truck);
    };

    const obSouthZ =
      (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) +
      (dims.hasBottomStand ? dims.standDepth : 2.2) +
      3.1;

    // Tier 2+: Primary OB Satellite TV Truck parked in the unobstructed foreground South broadcast compound
    buildObTruck(-4.6, obSouthZ, Math.PI * 0.5 - 0.14);

    // =========================================================================
    // TIER 1 GLOBAL BROADCAST MEGA-PACKAGE
    // =========================================================================
    if (mediaLevel === 'tier1') {
      // 1. 2nd OB Uplink Truck + Tall Telescopic Microwave Broadcast Uplink Mast with Blinking Beacon
      buildObTruck(3.8, obSouthZ + 0.2, -Math.PI * 0.5 + 0.12);

      const mastH = Math.max(8.8, dims.standHeight * 0.72 + 2.4);
      const mastX = 8.4;
      const mastZ = obSouthZ - 0.3;
      const mastBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.15, 0.7, 1.15)),
        camSlateMat
      );
      mastBase.position.set(mastX, 0.35, mastZ);
      const mastPole = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.08, 0.2, mastH, 8)),
        camSilverMat
      );
      mastPole.position.set(mastX, mastH * 0.5 + 0.35, mastZ);
      const mastDish = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.55, 0.16, 0.38, 10)),
        camWhiteMat
      );
      mastDish.rotation.z = Math.PI * 0.38;
      mastDish.position.set(mastX - 0.35, mastH - 0.4, mastZ);
      const mastBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#EF4444' }));
      tallyLedMats.push(mastBeaconMat);
      const mastBeacon = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.24, 8, 8)),
        mastBeaconMat
      );
      mastBeacon.position.set(mastX, mastH + 0.55, mastZ);
      mediaGroup.add(mastBase, mastPole, mastDish, mastBeacon);

      // 2. Pitchside Live Broadcast Studio Desk (South midfield touchline apron)
      const studioZ = dims.pitchHalfZ + (dims.isOvalTrackBowl ? 1.55 : 0.94);
      const studioGroup = new THREE.Group();
      studioGroup.position.set(0, 0, studioZ);
      const deskBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.6, 0.72, 0.62)),
        camDarkMat
      );
      deskBase.position.y = 0.36;
      const deskLed = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.45, 0.14, 0.66)),
        studioBlueMat
      );
      deskLed.position.y = 0.48;
      const deskTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.75, 0.08, 0.74)),
        camWhiteMat
      );
      deskTop.position.y = 0.74;
      studioGroup.add(deskBase, deskLed, deskTop);

      // Two studio presenters behind the broadcast desk
      for (let p = 0; p < 2; p++) {
        const px = p === 0 ? -0.58 : 0.58;
        const pTorso = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, 0.42, 0.2)),
          makeToon(p === 0 ? '#1E3A8A' : '#334155')
        );
        pTorso.position.set(px, 0.92, 0.1);
        const pHead = new THREE.Mesh(crewHeadGeo, makeToon(SKIN_HEX[p * 2]));
        pHead.position.set(px, 1.24, 0.1);
        studioGroup.add(pTorso, pHead);
      }
      mediaGroup.add(studioGroup);

      // 3. Dual Goal-End Counterweighted Broadcast Camera Cranes (Jimmy Jibs)
      const craneX = dims.pitchHalfX + (dims.isOvalTrackBowl ? 2.15 : 1.32);
      const craneZ = -(dims.pitchHalfZ - 0.85);
      for (const side of [-1, 1] as const) {
        const baseGroup = new THREE.Group();
        baseGroup.position.set(side * craneX, 0, craneZ);

        const dolly = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.95, 0.28, 0.95)),
          camDarkMat
        );
        dolly.position.y = 0.14;
        const post = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 1.55, 8)),
          camSlateMat
        );
        post.position.y = 0.92;
        baseGroup.add(dolly, post);

        const armPivot = new THREE.Group();
        armPivot.position.y = 1.68;
        const baseYaw = side < 0 ? 0.65 : Math.PI - 0.65;
        armPivot.rotation.y = baseYaw;

        const boom = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(3.6, 0.12, 0.12)),
          camSilverMat
        );
        boom.position.set(0.75, 0.62, 0);
        boom.rotation.z = 0.34;
        const counterWeight = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.42, 0.34, 0.36)),
          camDarkMat
        );
        counterWeight.position.set(-0.98, 0.05, 0);
        const jibCam = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.38)),
          camDarkMat
        );
        jibCam.position.set(2.35, 1.08, 0);
        const jibLed = new THREE.Mesh(tallyLedGeo, liveRedLedMat);
        jibLed.position.set(2.35, 1.26, 0);

        armPivot.add(boom, counterWeight, jibCam, jibLed);
        baseGroup.add(armPivot);
        mediaGroup.add(baseGroup);
        craneArms.push({ pivot: armPivot, baseYaw, phase: side < 0 ? 0 : 1.7 });
      }

      // 4. Animated 4-Cable Overhead Spidercam Aerial Camera System!
      const anchorX = dims.isOvalTrackBowl
        ? (dims.ovalInnerRx + dims.standDepth * 0.4) * 0.78
        : dims.standInnerX + dims.standDepth * 0.45;
      const anchorZ = dims.isOvalTrackBowl
        ? (dims.ovalInnerRz + dims.standDepth * 0.4) * 0.78
        : dims.standInnerZ + dims.standDepth * 0.45;
      const anchorY = Math.max(dims.standHeight + 1.4, 11.4);
      spidercamBaseY = Math.max(8.4, Math.min(anchorY - 2.4, dims.standHeight * 0.82 + 1.8));
      spidercamAnchors = [
        [-anchorX, anchorY, -anchorZ],
        [anchorX, anchorY, -anchorZ],
        [-anchorX, anchorY, anchorZ],
        [anchorX, anchorY, anchorZ],
      ];

      spidercamPod = new THREE.Group();
      const podRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.46, 0.06, 6, 16)),
        camWhiteMat
      );
      podRing.rotation.x = Math.PI / 2;
      const podCore = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.28, 10, 8)),
        camDarkMat
      );
      podCore.position.y = -0.24;
      const podLens = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.26, 8)),
        camSlateMat
      );
      podLens.position.set(0, -0.46, 0.08);
      podLens.rotation.x = 0.35;
      const podLed = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.085, 6, 6)),
        liveRedLedMat
      );
      podLed.position.set(0, 0.14, 0);
      spidercamPod.add(podRing, podCore, podLens, podLed);
      spidercamPod.position.set(0, spidercamBaseY, -1.4);
      mediaGroup.add(spidercamPod);

      // 4 taut steel corner cables converging dynamically onto the Spidercam pod (zero-allocation update!)
      spidercamCableGeo = trackGeo(new THREE.BufferGeometry());
      const cablePositions = new Float32Array(8 * 3);
      for (let c = 0; c < 4; c++) {
        const [ax, ay, az] = spidercamAnchors[c];
        cablePositions[c * 6 + 0] = ax;
        cablePositions[c * 6 + 1] = ay;
        cablePositions[c * 6 + 2] = az;
        cablePositions[c * 6 + 3] = 0;
        cablePositions[c * 6 + 4] = spidercamBaseY + 0.06;
        cablePositions[c * 6 + 5] = -1.4;
      }
      spidercamCableGeo.setAttribute('position', new THREE.BufferAttribute(cablePositions, 3));
      const spidercamCables = new THREE.LineSegments(
        spidercamCableGeo,
        trackMat(
          new THREE.LineBasicMaterial({
            color: '#E2E8F0',
            transparent: true,
            opacity: 0.58,
          })
        )
      );
      spidercamCables.frustumCulled = false;
      mediaGroup.add(spidercamCables);
    }

    scene.add(mediaGroup);
  }

  // --- ICONIC 3D SKYLINE LANDMARKS ---
  const landmarkSteelMat = makeToon('#F8FAFC');
  const landmarkAccentMat = makeToon(accentPrimary);
  const landmarkSecondaryMat = makeToon(accentSecondary);

  if (iconic?.roofStyle === 'corner_stay_masts') {
    // Etihad Stadium / José Alvalade: Soaring exterior corner stay masts + real 3D tension cables!
    const mastH = roofY + 8.8;
    const mastGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, mastH, 8));
    const mastPos: Array<[number, number]> = [
      [-roofOuterX - 1.4, -roofOuterZ - 1.2],
      [roofOuterX + 1.4, -roofOuterZ - 1.2],
      [-roofOuterX - 1.4, roofOuterZ + 1.2],
      [roofOuterX + 1.4, roofOuterZ + 1.2],
      [0, -roofOuterZ - 2.0],
      [0, roofOuterZ + 2.0],
    ];
    const cableMat = makeToon('#CBD5E1');
    for (const [mx, mz] of mastPos) {
      const mast = new THREE.Mesh(mastGeo, landmarkSteelMat);
      mast.position.set(mx, mastH / 2, mz);
      scene.add(mast);

      const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 8, 6)), landmarkAccentMat);
      cap.position.set(mx, mastH + 0.1, mz);
      scene.add(cap);

      // 3 taut suspension cables pulling the roof ring up to the mast spire
      const top = new THREE.Vector3(mx, mastH - 0.3, mz);
      const inwardX = mx === 0 ? 0 : Math.sign(mx) * (roofInnerX + 2.2);
      const inwardZ = Math.sign(mz) * (roofInnerZ + 2.0);
      const anchors =
        mx === 0
          ? [
              new THREE.Vector3(-6, roofY + 0.2, inwardZ),
              new THREE.Vector3(0, roofY + 0.2, inwardZ),
              new THREE.Vector3(6, roofY + 0.2, inwardZ),
            ]
          : [
              new THREE.Vector3(inwardX, roofY + 0.2, inwardZ),
              new THREE.Vector3(inwardX * 0.65, roofY + 0.2, inwardZ),
              new THREE.Vector3(inwardX, roofY + 0.2, inwardZ * 0.55),
            ];
      for (const a of anchors) {
        scene.add(createStrutBetween(top, a, 0.055, cableMat));
      }
    }
  } else if (iconic?.roofStyle === 'yellow_pylon_suspension') {
    // Signal Iduna Park (Dortmund): 8 iconic towering bright-yellow stay pylons!
    const yellowMat = makeToon('#FDE047');
    const cableMat = makeToon('#FEF08A');
    const pylonH = roofY + 9.4;
    const pylonGeo = trackGeo(new THREE.BoxGeometry(0.65, pylonH, 0.65));
    const xs = [-roofOuterX * 0.55, 0, roofOuterX * 0.55];
    const coords: Array<[number, number]> = [
      ...xs.map((x): [number, number] => [x, -roofOuterZ - 1.5]),
      ...xs.map((x): [number, number] => [x, roofOuterZ + 1.5]),
      [-roofOuterX - 1.5, 0],
      [roofOuterX + 1.5, 0],
    ];
    for (const [px, pz] of coords) {
      const pylon = new THREE.Mesh(pylonGeo, yellowMat);
      pylon.position.set(px, pylonH / 2, pz);
      scene.add(pylon);
      const top = new THREE.Vector3(px, pylonH - 0.4, pz);
      const anchor = new THREE.Vector3(px * 0.68, roofY + 0.2, pz * 0.68);
      scene.add(createStrutBetween(top, anchor, 0.08, cableMat));
    }
  } else if (
    iconic?.roofStyle === 'luz_quad_arches' ||
    iconic?.roofStyle === 'veltins_twin_arches' ||
    iconic?.roofStyle === 'anfield_twin_arches' ||
    iconic?.roofStyle === 'twin_wing_arches' ||
    iconic?.roofStyle === 'bernabeu_sky_truss'
  ) {
    // Sleek soaring tubular steel roof arch on the North backdrop + low-profile South outer cornice
    // so the broadcast sightline over the green pitch stays 100% unobstructed!
    const archMat =
      iconic.roofStyle === 'luz_quad_arches' || iconic.roofStyle === 'anfield_twin_arches'
        ? landmarkAccentMat
        : landmarkSteelMat;
    const archHeight = roofY + 5.8;
    const makeArch = (a: THREE.Vector3, mid: THREE.Vector3, b: THREE.Vector3, radius = 0.28) => {
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const tube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 24, radius, 8, false)), archMat);
      scene.add(tube);
    };
    makeArch(
      new THREE.Vector3(-roofOuterX + 1.2, roofY - 0.6, -roofOuterZ + 0.8),
      new THREE.Vector3(0, archHeight, -roofOuterZ + 1.2),
      new THREE.Vector3(roofOuterX - 1.2, roofY - 0.6, -roofOuterZ + 0.8),
      0.3
    );
    // Low-profile South outer rim arch (hugs the low South perimeter without slicing across the pitch)
    makeArch(
      new THREE.Vector3(-roofOuterX + 1.4, dims.southHeight + 0.7, roofOuterZ - 0.4),
      new THREE.Vector3(0, dims.southHeight + 1.85, roofOuterZ + 0.15),
      new THREE.Vector3(roofOuterX - 1.4, dims.southHeight + 0.7, roofOuterZ - 0.4),
      0.2
    );
    if (iconic.roofStyle === 'luz_quad_arches') {
      makeArch(
        new THREE.Vector3(-roofOuterX + 0.8, roofY - 0.6, -roofOuterZ + 1.2),
        new THREE.Vector3(-roofOuterX + 1.0, roofY + 3.4, 0),
        new THREE.Vector3(-roofOuterX + 0.8, dims.southHeight + 0.8, roofOuterZ - 1.2),
        0.24
      );
      makeArch(
        new THREE.Vector3(roofOuterX - 0.8, roofY - 0.6, -roofOuterZ + 1.2),
        new THREE.Vector3(roofOuterX - 1.0, roofY + 3.4, 0),
        new THREE.Vector3(roofOuterX - 0.8, dims.southHeight + 0.8, roofOuterZ - 1.2),
        0.24
      );
    }
  } else if (iconic?.roofStyle === 'san_siro_red_girders' || iconic?.facadeStyle === 'helical_ramps') {
    // San Siro: 4 colossal cylindrical corner towers + iconic protruding red roof girders!
    const towerH = roofY + 4.4;
    const towerGeo = trackGeo(new THREE.CylinderGeometry(1.85, 2.05, towerH, 12));
    const redGirderMat = makeToon('#DC2626');
    const corners: Array<[number, number]> = [
      [-roofOuterX - 0.4, -roofOuterZ - 0.4],
      [roofOuterX + 0.4, -roofOuterZ - 0.4],
      [-roofOuterX - 0.4, roofOuterZ + 0.4],
      [roofOuterX + 0.4, roofOuterZ + 0.4],
    ];
    for (const [cx, cz] of corners) {
      const tower = new THREE.Mesh(towerGeo, concreteStepMat);
      tower.position.set(cx, towerH / 2, cz);
      scene.add(tower);
    }
    const girderN = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(roofOuterX * 2 + 5.4, 1.35, 1.35)),
      redGirderMat
    );
    girderN.position.set(0, roofY + 1.8, -roofOuterZ - 0.4);
    const girderS = girderN.clone();
    girderS.position.z = roofOuterZ + 0.4;
    const girderW = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.35, 1.35, roofOuterZ * 2 + 5.4)),
      redGirderMat
    );
    girderW.position.set(-roofOuterX - 0.4, roofY + 1.8, 0);
    const girderE = girderW.clone();
    girderE.position.x = roofOuterX + 0.4;
    scene.add(girderN, girderS, girderW, girderE);
  } else if (iconic?.roofStyle === 'magdeburg_steel_canopy') {
    // 1. FC Magdeburg Avnet Arena: 4 bold angled white structural corner struts!
    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [sx, sz] of corners) {
      const base = new THREE.Vector3(sx * (roofOuterX + 2.2), 0, sz * (roofOuterZ + 2.2));
      const tip = new THREE.Vector3(sx * (roofInnerX + 1.5), roofY + 3.2, sz * (roofInnerZ + 1.5));
      scene.add(createStrutBetween(base, tip, 0.34, landmarkSteelMat));
      scene.add(
        createStrutBetween(
          tip,
          new THREE.Vector3(sx * (roofInnerX + 0.4), roofY + 0.2, sz * (roofInnerZ + 0.4)),
          0.14,
          landmarkAccentMat
        )
      );
    }
  } else if (iconic?.roofStyle === 'koln_corner_light_towers') {
    // RheinEnergieStadion: 4 tall glowing rectangular glass/steel corner light towers
    const towerH = roofY + 8.6;
    const towerGeo = trackGeo(new THREE.BoxGeometry(1.5, towerH, 1.5));
    const glowCapGeo = trackGeo(new THREE.BoxGeometry(1.7, 3.2, 1.7));
    const capMat = trackMat(new THREE.MeshBasicMaterial({ color: iconic.nightGlowColor }));
    nightGlowMaterials.push(capMat);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const t = new THREE.Mesh(towerGeo, landmarkSteelMat);
      t.position.set(sx * (roofOuterX + 0.6), towerH / 2, sz * (roofOuterZ + 0.6));
      const cap = new THREE.Mesh(glowCapGeo, capMat);
      cap.position.set(sx * (roofOuterX + 0.6), towerH - 1.2, sz * (roofOuterZ + 0.6));
      scene.add(t, cap);
    }
  } else if (iconic?.roofStyle === 'twin_needle_pylons') {
    // Allianz Stadium (Juventus): 2 iconic tall white stayed needle pylons!
    const mastH = roofY + 12.2;
    const mastGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.34, mastH, 8));
    for (const sz of [-1, 1]) {
      const mz = sz * (roofOuterZ + 1.6);
      const pylon = new THREE.Mesh(mastGeo, landmarkSteelMat);
      pylon.position.set(0, mastH / 2, mz);
      scene.add(pylon);
      const top = new THREE.Vector3(0, mastH - 0.5, mz);
      scene.add(
        createStrutBetween(top, new THREE.Vector3(-12, roofY + 0.3, sz * (roofInnerZ + 1.5)), 0.07, landmarkSteelMat),
        createStrutBetween(top, new THREE.Vector3(12, roofY + 0.3, sz * (roofInnerZ + 1.5)), 0.07, landmarkSteelMat)
      );
    }
  } else if (iconic?.roofStyle === 'london_stadium_halo') {
    // London Stadium: Ring of 12 iconic inward-leaning triangular Olympic floodlight paddles
    const paddleGeo = trackGeo(new THREE.ConeGeometry(1.3, 4.2, 3));
    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    floodlightGlowMaterials.push(lampMat);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const px = Math.cos(a) * (roofOuterX - 0.4);
      const pz = Math.sin(a) * (roofOuterZ - 0.4);
      const p = new THREE.Mesh(paddleGeo, lampMat);
      p.position.set(px, roofY + 2.2, pz);
      p.lookAt(0, roofY + 0.5, 0);
      scene.add(p);
    }
  } else if (iconic?.roofStyle === 'craven_gable_pavilion') {
    // Heritage Archibald Leitch pitched gable pediment crowning North Stand
    const gable = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(4.6, 2.8, 3)),
      landmarkAccentMat
    );
    gable.rotation.y = Math.PI / 6;
    gable.scale.set(2.2, 1, 0.45);
    gable.position.set(0, roofY + 1.6, -(roofInnerZ + 1.5));
    scene.add(gable);
  }

  // =========================================================================
  // 5E. CUSTOM ARCHITECTURAL ROOF CROWN OVERRIDES (Cable-Stayed Masts & Sky Arch)
  // =========================================================================
  if (customRoof === 'cable_tension' && iconic?.roofStyle !== 'corner_stay_masts') {
    const mastH = roofY + 6.0;
    const mastGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, mastH, 8));
    const cableMat = makeToon('#CBD5E1');
    const tipMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    nightGlowMaterials.push(tipMat);
    const mastPos: Array<[number, number]> = dims.isOvalTrackBowl
      ? [
          [-roofOuterX * 0.78, -roofOuterZ * 0.86],
          [roofOuterX * 0.78, -roofOuterZ * 0.86],
          [-roofOuterX * 0.78, roofOuterZ * 0.86],
          [roofOuterX * 0.78, roofOuterZ * 0.86],
          [0, -roofOuterZ - 1.3],
          [0, roofOuterZ + 1.3],
        ]
      : [
          [-roofOuterX - 1.2, -roofOuterZ - 1.1],
          [roofOuterX + 1.2, -roofOuterZ - 1.1],
          [-roofOuterX - 1.2, roofOuterZ + 1.1],
          [roofOuterX + 1.2, roofOuterZ + 1.1],
          [0, -roofOuterZ - 1.8],
          [0, roofOuterZ + 1.8],
        ];
    for (const [mx, mz] of mastPos) {
      const mast = new THREE.Mesh(mastGeo, landmarkSteelMat);
      mast.position.set(mx, mastH / 2, mz);
      const collar = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.55, 8)),
        landmarkAccentMat
      );
      collar.position.set(mx, 0.28, mz);
      const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 8, 6)), tipMat);
      finial.position.set(mx, mastH + 0.14, mz);
      scene.add(mast, collar, finial);

      const top = new THREE.Vector3(mx, mastH - 0.35, mz);
      const inwardX = mx === 0 ? 0 : Math.sign(mx) * (roofInnerX + 2.0);
      const inwardZ = Math.sign(mz) * (roofInnerZ + 1.8);
      const anchors =
        mx === 0
          ? [
              new THREE.Vector3(-5.8, roofY + 0.2, inwardZ),
              new THREE.Vector3(0, roofY + 0.2, inwardZ),
              new THREE.Vector3(5.8, roofY + 0.2, inwardZ),
            ]
          : [
              new THREE.Vector3(inwardX, roofY + 0.2, inwardZ),
              new THREE.Vector3(inwardX * 0.65, roofY + 0.2, inwardZ),
              new THREE.Vector3(inwardX, roofY + 0.2, inwardZ * 0.55),
            ];
      for (const a of anchors) {
        scene.add(createStrutBetween(top, a, 0.055, cableMat));
      }
    }
  } else if (customRoof === 'arch_crown') {
    // Signature Illuminated Parabolic Sky Arch soaring cleanly over the North stand!
    const archSpanX = Math.max(dims.pitchHalfX + 4.5, roofOuterX * 0.86);
    const archZ = -(roofInnerZ + dims.standDepth * 0.45);
    const archPeakY = roofY + 7.2;
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-archSpanX, 0.6, archZ - 1.2),
      new THREE.Vector3(-archSpanX * 0.68, roofY + 4.4, archZ - 0.5),
      new THREE.Vector3(0, archPeakY, archZ + 0.3),
      new THREE.Vector3(archSpanX * 0.68, roofY + 4.4, archZ - 0.5),
      new THREE.Vector3(archSpanX, 0.6, archZ - 1.2),
    ]);
    const archMain = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(archCurve, 44, 0.46, 10, false)),
      landmarkSteelMat
    );
    const archGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    nightGlowMaterials.push(archGlowMat);
    const archGlowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-archSpanX * 0.92, 2.2, archZ - 0.9),
      new THREE.Vector3(-archSpanX * 0.64, roofY + 6.0, archZ - 0.1),
      new THREE.Vector3(0, archPeakY - 0.55, archZ + 0.72),
      new THREE.Vector3(archSpanX * 0.64, roofY + 6.0, archZ - 0.1),
      new THREE.Vector3(archSpanX * 0.92, 2.2, archZ - 0.9),
    ]);
    const archGlow = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(archGlowCurve, 36, 0.18, 6, false)),
      archGlowMat
    );
    scene.add(archMain, archGlow);

    // Concrete arch abutment plinths + taut hanger cables dropping to the North roof edge
    const plinthGeo = trackGeo(new THREE.BoxGeometry(1.6, 1.4, 1.8));
    for (const sx of [-1, 1] as const) {
      const plinth = new THREE.Mesh(plinthGeo, landmarkAccentMat);
      plinth.position.set(sx * archSpanX, 0.7, archZ - 1.2);
      scene.add(plinth);
    }
    const hangerMat = makeToon('#CBD5E1');
    for (let h = 1; h <= 7; h++) {
      const pt = archCurve.getPoint(h / 8);
      const anchor = new THREE.Vector3(pt.x * 0.92, roofY + 0.15, -(roofInnerZ + 1.4));
      scene.add(createStrutBetween(pt, anchor, 0.045, hangerMat));
    }
  }

  // =========================================================================
  // 5F. STADIUM FLOODLIGHT SYSTEM (Auto / Classic Pylons / Roof LEDs / Glass Towers / Halo Paddles / LED Gantries)
  // =========================================================================
  const resolvedLights: StadiumFloodlightType =
    customLights !== 'auto'
      ? customLights
      : !iconic?.suppressCornerFloodlightPylons && iconic?.roofStyle !== 'koln_corner_light_towers'
      ? 'classic_pylons'
      : 'auto';

  if (resolvedLights === 'classic_pylons') {
    const flH = dims.isAmateurGround ? 9.8 : roofY + 7.0;
    const flGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.3, flH, 6));
    const baseGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.8, 0.95));
    const poleMatFl = makeToon('#94A3B8');
    const housingMat = makeToon('#1E293B');
    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF9C3' }));
    floodlightGlowMaterials.push(lampMat);
    const flCoords: Array<[number, number]> = dims.isOvalTrackBowl
      ? [
          [-(roofOuterX * 0.76), -(roofOuterZ * 0.84)],
          [roofOuterX * 0.76, -(roofOuterZ * 0.84)],
          [-(roofOuterX * 0.76), roofOuterZ * 0.84],
          [roofOuterX * 0.76, roofOuterZ * 0.84],
        ]
      : [
          [-roofOuterX - 0.8, -roofOuterZ - 0.8],
          [roofOuterX + 0.8, -roofOuterZ - 0.8],
          [-roofOuterX - 0.8, roofOuterZ + 0.8],
          [roofOuterX + 0.8, roofOuterZ + 0.8],
        ];
    const bankW = dims.isAmateurGround ? 1.55 : 2.9;
    const bankH = dims.isAmateurGround ? 0.95 : 1.75;
    for (const [fx, fz] of flCoords) {
      const pylonGrp = new THREE.Group();
      const base = new THREE.Mesh(baseGeo, housingMat);
      base.position.set(fx, 0.4, fz);
      const pole = new THREE.Mesh(flGeo, poleMatFl);
      pole.position.set(fx, flH / 2, fz);
      const headGrp = new THREE.Group();
      headGrp.position.set(fx, flH + 0.38, fz);
      headGrp.lookAt(0, 0, 0);
      const housing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bankW + 0.24, bankH + 0.22, 0.32)),
        housingMat
      );
      const bank = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bankW, bankH, 0.14)),
        lampMat
      );
      bank.position.z = 0.14;
      headGrp.add(housing, bank);
      pylonGrp.add(base, pole, headGrp);
      scene.add(pylonGrp);
    }
  } else if (resolvedLights === 'modern_ring') {
    // Sleek integrated pole-free roof-rim LED light bars around all 4 sides / oval perimeter
    const ledBarMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    floodlightGlowMaterials.push(ledBarMat);
    const barHousingMat = makeToon('#1E293B');
    const lightY = roofY - 0.28;
    if (dims.isOvalTrackBowl) {
      const count = 24;
      const rx = dims.ovalInnerRx + dims.standDepth * 0.82;
      const rz = dims.ovalInnerRz + dims.standDepth * 0.82;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const bx = Math.cos(a) * rx;
        const bz = Math.sin(a) * rz;
        const fixture = new THREE.Group();
        fixture.position.set(bx, lightY, bz);
        fixture.lookAt(0, 0, 0);
        const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.34, 0.24)), barHousingMat);
        const face = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.22, 0.12)), ledBarMat);
        face.position.z = 0.12;
        fixture.add(back, face);
        scene.add(fixture);
      }
    } else {
      const spanX = Math.max(12, dims.straightHalfX * 1.75);
      const spanZ = Math.max(8, dims.straightHalfZ * 1.65);
      const edgeZ = dims.standInnerZ + dims.standDepth * 0.86;
      const edgeX = dims.standInnerX + dims.standDepth * 0.86;
      const addLedStrip = (x: number, y: number, z: number, len: number, rotY: number) => {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        g.rotation.y = rotY;
        const h = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.36, 0.36)), barHousingMat);
        const f = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len - 0.4, 0.22, 0.16)), ledBarMat);
        f.position.z = 0.16;
        g.add(h, f);
        scene.add(g);
      };
      addLedStrip(0, lightY, -edgeZ, spanX, 0);
      addLedStrip(0, Math.max(dims.southHeight + 0.9, lightY - 1.2), edgeZ, spanX, Math.PI);
      addLedStrip(-edgeX, lightY, 0, spanZ, Math.PI / 2);
      addLedStrip(edgeX, lightY, 0, spanZ, -Math.PI / 2);
    }
  } else if (resolvedLights === 'twin_towers') {
    // 4 Monumental Glowing Architectural Glass Corner Light Towers (club-tinted glow!)
    const towerH = roofY + 8.8;
    const towerGeo = trackGeo(new THREE.BoxGeometry(1.45, towerH, 1.45));
    const glowCapGeo = trackGeo(new THREE.BoxGeometry(1.68, 3.3, 1.68));
    const lanternMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    const topLampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF9C3' }));
    nightGlowMaterials.push(lanternMat);
    floodlightGlowMaterials.push(topLampMat);
    const coords: Array<[number, number]> = dims.isOvalTrackBowl
      ? [
          [-(roofOuterX * 0.78), -(roofOuterZ * 0.86)],
          [roofOuterX * 0.78, -(roofOuterZ * 0.86)],
          [-(roofOuterX * 0.78), roofOuterZ * 0.86],
          [roofOuterX * 0.78, roofOuterZ * 0.86],
        ]
      : [
          [-roofOuterX - 0.7, -roofOuterZ - 0.7],
          [roofOuterX + 0.7, -roofOuterZ - 0.7],
          [-roofOuterX - 0.7, roofOuterZ + 0.7],
          [roofOuterX + 0.7, roofOuterZ + 0.7],
        ];
    for (const [tx, tz] of coords) {
      const grp = new THREE.Group();
      const shaft = new THREE.Mesh(towerGeo, landmarkSteelMat);
      shaft.position.set(tx, towerH / 2, tz);
      const glowBand = new THREE.Mesh(glowCapGeo, lanternMat);
      glowBand.position.set(tx, towerH - 1.6, tz);
      const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.55, 1.85)), topLampMat);
      crown.position.set(tx, towerH + 0.25, tz);
      grp.add(shaft, glowBand, crown);
      scene.add(grp);
    }
  } else if (resolvedLights === 'halo_paddles') {
    // 12 Iconic Olympic Inward-Tilted Triangular Light Paddles crowning the entire bowl!
    const paddleGeo = trackGeo(new THREE.ConeGeometry(1.28, 4.1, 3));
    const strutGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 2.2, 6));
    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    const frameMatP = makeToon('#334155');
    floodlightGlowMaterials.push(lampMat);
    const rx = roofOuterX - 0.25;
    const rz = roofOuterZ - 0.25;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const px = Math.cos(a) * rx;
      const pz = Math.sin(a) * rz;
      const strut = new THREE.Mesh(strutGeo, frameMatP);
      strut.position.set(px, roofY + 0.9, pz);
      const p = new THREE.Mesh(paddleGeo, lampMat);
      p.position.set(px, roofY + 2.35, pz);
      p.lookAt(0, roofY + 0.4, 0);
      scene.add(strut, p);
    }
  } else if (resolvedLights === 'led_gantries') {
    // Broadcast Sideline Steel Light Gantries spanning North & South touchline roofs!
    const gantrySpan = Math.max(18, dims.straightHalfX * 1.9);
    const gantryY = roofY + 3.2;
    const gantryZ = dims.isOvalTrackBowl
      ? dims.ovalInnerRz + dims.standDepth * 0.84
      : dims.standInnerZ + dims.standDepth * 0.88;
    const steelMatG = makeToon('#475569');
    const lampMatG = trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    floodlightGlowMaterials.push(lampMatG);
    for (const sz of [-1, 1] as const) {
      const zPos = sz * gantryZ;
      const yPos = sz > 0 && !dims.isOvalTrackBowl ? Math.max(dims.southHeight + 2.6, gantryY - 1.5) : gantryY;
      const g = new THREE.Group();
      // Main overhead light bridge beam + 4 vertical support legs
      const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gantrySpan, 0.48, 0.56)), steelMatG);
      beam.position.set(0, yPos, zPos);
      g.add(beam);
      for (const frac of [-0.46, -0.16, 0.16, 0.46]) {
        const lx = frac * gantrySpan;
        const legH = 2.6;
        const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, legH, 6)), steelMatG);
        leg.position.set(lx, yPos - legH * 0.5, zPos);
        g.add(leg);
      }
      // 7 Angled LED floodlight luminaire pods facing the pitch
      for (let k = -3; k <= 3; k++) {
        const px = k * (gantrySpan / 7.5);
        const pod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.52, 0.28)), lampMatG);
        pod.position.set(px, yPos - 0.18, zPos - sz * 0.32);
        pod.lookAt(px, 0, 0);
        g.add(pod);
      }
      scene.add(g);
    }
  }

  // =========================================================================
  // 6. DYNAMIC 3D SCOREBOARD SYSTEM (Corner / Dual / 360° Center Cube / Retro Clock / Panoramic Wall)
  // =========================================================================
  const jumbo = createJumbotronSurface();
  const jumboScreenMat = trackMat(new THREE.MeshBasicMaterial({ map: jumbo.texture }));
  const boardHousingMat = makeToon('#0F172A');
  const boardTrimMat = makeToon(accentPrimary);
  const boardSteelMat = makeToon('#94A3B8');
  const northOuterZ =
    (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) + dims.standDepth + 0.4;

  const buildJumbotronUnit = (w: number, h: number): THREE.Group => {
    const grp = new THREE.Group();
    const frameBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.42, h + 0.36, 0.34)),
      boardHousingMat
    );
    const topTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.48, 0.2, 0.42)),
      boardTrimMat
    );
    topTrim.position.y = (h + 0.36) * 0.5 + 0.1;
    const screenPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), jumboScreenMat);
    screenPlane.position.z = 0.18;
    // Twin vertical steel support legs beneath frame
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.15, 2.2, 6));
    for (const sx of [-1, 1] as const) {
      const leg = new THREE.Mesh(legGeo, boardSteelMat);
      leg.position.set(sx * (w * 0.32), -(h * 0.5 + 1.15), -0.06);
      grp.add(leg);
    }
    grp.add(frameBox, topTrim, screenPlane);
    return grp;
  };

  if (customBoard === 'dual_jumbotron') {
    const offX = dims.isAmateurGround ? 5.4 : Math.min(dims.straightHalfX * 0.72, 10.6);
    const yPos = roofY + (dims.isAmateurGround ? 2.15 : 1.85);
    for (const sx of [-1, 1] as const) {
      const unit = buildJumbotronUnit(5.4, 2.65);
      unit.position.set(sx * offX, yPos, -northOuterZ);
      unit.lookAt(0, 1.8, 16);
      scene.add(unit);
    }
  } else if (customBoard === 'center_halo') {
    // 360° Suspended 4-Sided Center-Field Arena Cube suspended high above midfield!
    const cubeY = Math.max(roofY + 4.8, 12.6);
    const cubeW = 5.0;
    const cubeH = 2.65;
    const cubeGrp = new THREE.Group();
    cubeGrp.position.set(0, cubeY, 0);

    const core = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cubeW + 0.25, cubeH + 0.25, cubeW + 0.25)),
      boardHousingMat
    );
    cubeGrp.add(core);

    // 4-sided live LED screens facing N, S, E, W
    const faceGeo = trackGeo(new THREE.PlaneGeometry(cubeW - 0.16, cubeH - 0.18));
    const faceOffsets: Array<[number, number, number, number]> = [
      [0, 0, cubeW * 0.5 + 0.15, 0],
      [0, 0, -(cubeW * 0.5 + 0.15), Math.PI],
      [cubeW * 0.5 + 0.15, 0, 0, Math.PI / 2],
      [-(cubeW * 0.5 + 0.15), 0, 0, -Math.PI / 2],
    ];
    for (const [fx, fy, fz, ry] of faceOffsets) {
      const screen = new THREE.Mesh(faceGeo, jumboScreenMat);
      screen.position.set(fx, fy, fz);
      screen.rotation.y = ry;
      cubeGrp.add(screen);
    }

    // Glowing upper & lower club-color LED rings framing the suspended cube
    const haloRingMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    nightGlowMaterials.push(haloRingMat);
    for (const ry of [cubeH * 0.5 + 0.24, -(cubeH * 0.5 + 0.24)]) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(cubeW + 0.65, 0.22, cubeW + 0.65)),
        haloRingMat
      );
      ring.position.y = ry;
      cubeGrp.add(ring);
    }
    scene.add(cubeGrp);

    // 4 taut diagonal steel cables suspending the midfield cube to the 4 outer corners
    const suspMat = makeToon('#CBD5E1');
    const anchorX = roofOuterX * 0.82;
    const anchorZ = roofOuterZ * 0.82;
    const anchorY = Math.max(roofY + 1.8, cubeY - 1.2);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      scene.add(
        createStrutBetween(
          new THREE.Vector3(sx * (cubeW * 0.45), cubeY + cubeH * 0.5, sz * (cubeW * 0.45)),
          new THREE.Vector3(sx * anchorX, anchorY, sz * anchorZ),
          0.05,
          suspMat
        )
      );
    }
  } else if (customBoard === 'retro_clock') {
    // Heritage Clock Tower Pavilion + Procedural Analog Clock Face + Vintage Scoreboard
    const clockCanvas = document.createElement('canvas');
    clockCanvas.width = 256;
    clockCanvas.height = 256;
    const cctx = clockCanvas.getContext('2d');
    if (cctx) {
      cctx.fillStyle = '#0F172A';
      cctx.fillRect(0, 0, 256, 256);
      cctx.beginPath();
      cctx.arc(128, 128, 114, 0, Math.PI * 2);
      cctx.fillStyle = '#FEFCE8';
      cctx.fill();
      cctx.lineWidth = 10;
      cctx.strokeStyle = safeHex(accentPrimary, '#B91C1C');
      cctx.stroke();
      // 12 crisp clock hour ticks
      cctx.strokeStyle = '#0F172A';
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        cctx.lineWidth = h % 3 === 0 ? 7 : 3.5;
        cctx.beginPath();
        cctx.moveTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82);
        cctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
        cctx.stroke();
      }
      // Classic matchday kickoff hands (3:00 / 15:00)
      cctx.lineWidth = 8;
      cctx.beginPath();
      cctx.moveTo(128, 128);
      cctx.lineTo(128, 54);
      cctx.moveTo(128, 128);
      cctx.lineTo(186, 128);
      cctx.stroke();
      cctx.beginPath();
      cctx.arc(128, 128, 10, 0, Math.PI * 2);
      cctx.fillStyle = '#0F172A';
      cctx.fill();
    }
    const clockTex = trackTex(new THREE.CanvasTexture(clockCanvas));
    clockTex.colorSpace = THREE.SRGBColorSpace;
    const clockFaceMat = trackMat(new THREE.MeshBasicMaterial({ map: clockTex }));

    const retroGrp = new THREE.Group();
    const brickMat = makeToon('#334155');
    const towerBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 3.3, 0.9)), brickMat);
    const pediment = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.4, 1.8, 3)), boardTrimMat);
    pediment.rotation.y = Math.PI / 6;
    pediment.scale.set(1.05, 1, 0.25);
    pediment.position.set(0, 2.55, 0);
    const clockDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.12, 24)), clockFaceMat);
    clockDisc.position.set(0, 2.2, 0.48);
    const vintageScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.5, 2.45)), jumboScreenMat);
    vintageScreen.position.set(0, -0.12, 0.48);
    const goldTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.7, 0.22, 1.05)),
      makeToon('#F59E0B')
    );
    goldTrim.position.y = 1.65;
    retroGrp.add(towerBody, pediment, goldTrim, clockDisc, vintageScreen);
    retroGrp.position.set(0, roofY + 2.05, -northOuterZ);
    scene.add(retroGrp);
  } else if (customBoard === 'ribbon_wall') {
    // Extra-Wide Panoramic Cinema LED Broadcast Wall crowning the North Stand!
    const wallW = Math.min(13.2, Math.max(8.8, dims.straightHalfX * 1.15));
    const wallH = 2.85;
    const wallGrp = buildJumbotronUnit(wallW, wallH);
    const wingMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    nightGlowMaterials.push(wingMat);
    for (const sx of [-1, 1] as const) {
      const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, wallH + 0.36, 0.42)), wingMat);
      wing.position.set(sx * (wallW * 0.5 + 0.42), 0, 0.04);
      wallGrp.add(wing);
    }
    wallGrp.position.set(0, roofY + 2.0, -northOuterZ);
    scene.add(wallGrp);
  } else {
    // Default / Classic Corner Jumbotron
    const jumboFrame = buildJumbotronUnit(5.2, 2.5);
    const jumboX = dims.isAmateurGround ? 4.6 : Math.min(dims.straightHalfX * 0.68, 9.6);
    jumboFrame.position.set(
      jumboX,
      roofY + (dims.isAmateurGround ? 2.1 : 1.75),
      -northOuterZ
    );
    jumboFrame.lookAt(0, 2.0, 20);
    scene.add(jumboFrame);
  }

  // =========================================================================
  // 7. 4 GPU-INSTANCED CROWD DRAW CALLS (Molded Stadium Chairs, Torsos, Heads, Scarves)
  // Calibrated strictly smaller than standing 11v11 pitch players!
  // =========================================================================
  // Build a crisp molded L-profile stadium chair (seat pan + angled backrest) so rows fill cleanly
  // with zero awkward gaps between rows while staying a single GPU-instanced draw call!
  const chairProfile = new THREE.Shape();
  const halfD = FAN_3D_METRICS.seatDepth * 0.5;
  const panH = FAN_3D_METRICS.seatHeight * 0.46;
  const backH = FAN_3D_METRICS.seatHeight;
  const backThick = FAN_3D_METRICS.seatDepth * 0.28;
  chairProfile.moveTo(-halfD, -panH * 0.5);
  chairProfile.lineTo(halfD, -panH * 0.5);
  chairProfile.lineTo(halfD, panH * 0.5);
  chairProfile.lineTo(-halfD + backThick, panH * 0.5);
  chairProfile.lineTo(-halfD + backThick * 0.85, backH);
  chairProfile.lineTo(-halfD, backH);
  chairProfile.closePath();
  const seatGeo = trackGeo(
    new THREE.ExtrudeGeometry(chairProfile, {
      depth: FAN_3D_METRICS.seatWidth,
      bevelEnabled: false,
    })
  );
  // Rotate so X = seat width, Y = vertical height, +Z = seat pan facing pitch, -Z = backrest!
  seatGeo.translate(0, 0, -FAN_3D_METRICS.seatWidth * 0.5);
  seatGeo.rotateY(-Math.PI / 2);
  seatGeo.computeVertexNormals();

  const torsoGeo = trackGeo(
    new THREE.BoxGeometry(FAN_3D_METRICS.torsoWidth, FAN_3D_METRICS.torsoHeight, FAN_3D_METRICS.torsoDepth)
  );
  const headGeo = trackGeo(new THREE.SphereGeometry(FAN_3D_METRICS.headRadius, 6, 6));
  const scarfGeo = trackGeo(
    new THREE.BoxGeometry(FAN_3D_METRICS.scarfWidth, FAN_3D_METRICS.scarfHeight, FAN_3D_METRICS.scarfDepth)
  );

  const seatMat = makeToon('#FFFFFF');
  const torsoMat = makeToon('#FFFFFF');
  const headMat = makeToon('#FFFFFF');
  const scarfMat = makeToon('#FFFFFF');

  const seatMesh = new THREE.InstancedMesh(seatGeo, seatMat, Math.max(1, layout.count));
  const fanTorsoMesh = new THREE.InstancedMesh(torsoGeo, torsoMat, Math.max(1, layout.count));
  const fanHeadMesh = new THREE.InstancedMesh(headGeo, headMat, Math.max(1, layout.count));
  const scarfMesh = new THREE.InstancedMesh(scarfGeo, scarfMat, Math.max(1, layout.scarfCount));

  seatMesh.frustumCulled = false;
  fanTorsoMesh.frustumCulled = false;
  fanHeadMesh.frustumCulled = false;
  scarfMesh.frustumCulled = false;

  // Pre-populate static seat transforms & vibrant club-colored stadium chairs ONCE.
  // Alternating aisle-divided section blocks use rich club primary vs. harmonious deeper/secondary club tones
  // so every stadium proudly matches its club's colors with zero muddied black slabs!
  // Fan Strategy changes banners/props/atmosphere only and NEVER alters seat colors.
  const primarySeatRaw = new THREE.Color(bannerTheme.primary);
  const secondarySeatRaw = new THREE.Color(bannerTheme.secondary);
  const secLuma =
    secondarySeatRaw.r * 0.299 + secondarySeatRaw.g * 0.587 + secondarySeatRaw.b * 0.114;
  const seatBaseColor = primarySeatRaw.clone().lerp(new THREE.Color('#1E293B'), 0.16);
  const seatColorDist = Math.hypot(
    primarySeatRaw.r - secondarySeatRaw.r,
    primarySeatRaw.g - secondarySeatRaw.g,
    primarySeatRaw.b - secondarySeatRaw.b
  );
  const seatAltBlockColor =
    secLuma < 0.8 && seatColorDist > 0.25
      ? secondarySeatRaw.clone().lerp(new THREE.Color('#1E293B'), 0.22)
      : primarySeatRaw.clone().lerp(new THREE.Color('#1E293B'), 0.30);
  const seatCurvaAccentColor = primarySeatRaw.clone().lerp(new THREE.Color('#1E293B'), 0.08);
  const awaySeatColor = new THREE.Color('#64748B');
  const skinColors = SKIN_HEX.map((h) => new THREE.Color(h));

  for (let i = 0; i < layout.count; i++) {
    dummy.position.set(layout.x[i], layout.y[i] + FAN_3D_METRICS.seatOffsetY, layout.z[i]);
    dummy.rotation.set(0, layout.rotY[i], 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    seatMesh.setMatrixAt(i, dummy.matrix);
    fanHeadMesh.setColorAt(i, skinColors[layout.skinIndex[i] % skinColors.length]);

    const sec = layout.section[i] as CrowdSection;
    if (sec === CrowdSection.AwayEnd) {
      seatMesh.setColorAt(i, awaySeatColor);
    } else if (sec === CrowdSection.HomeCurva) {
      seatMesh.setColorAt(i, layout.seatBlock[i] === 1 ? seatBaseColor : seatCurvaAccentColor);
    } else {
      seatMesh.setColorAt(i, layout.seatBlock[i] === 1 ? seatAltBlockColor : seatBaseColor);
    }
  }
  seatMesh.instanceMatrix.needsUpdate = true;
  if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
  if (fanHeadMesh.instanceColor) fanHeadMesh.instanceColor.needsUpdate = true;

  const applyStadiumPolicyVisuals = (policy: string) => {
    const normalized =
      policy === 'ultras' || policy === 'family' || policy === 'commercial' ? policy : 'balanced';
    policyGroups.ultras.visible = normalized === 'ultras';
    policyGroups.balanced.visible = normalized === 'balanced';
    policyGroups.family.visible = normalized === 'family';
    policyGroups.commercial.visible = normalized === 'commercial';
  };
  applyStadiumPolicyVisuals('balanced');

  scene.add(seatMesh, fanTorsoMesh, fanHeadMesh, scarfMesh);

  const occupiedFlags = new Uint8Array(layout.count);
  const occupiedIndices = new Int32Array(layout.count);
  const occupiedScarfIndices = new Int32Array(layout.scarfCount);
  let occupiedCount = 0;
  let occupiedScarfCount = 0;

  const tempColor = new THREE.Color();
  const homePriCol = new THREE.Color(bannerTheme.primary);
  const homeSecCol = new THREE.Color(bannerTheme.secondary);
  const homeTertCol = new THREE.Color(bannerTheme.spectatorTertiary);
  const whiteCol = new THREE.Color('#F8FAFC');
  const darkCol = new THREE.Color('#1E293B');
  const wcGoldCol = new THREE.Color('#FACC15');

  let currentAwayEndFill = 0.65;
  let currentWorldCupActive = Boolean(config.worldCupMode?.active);
  let currentWorldCupFinal = Boolean(config.worldCupMode?.isFinal);

  const updateCrowdInPlace = (state: StadiumWebGLLiveCrowdState) => {
    applyStadiumPolicyVisuals(state.stadiumPolicy);

    const isWC = Boolean(state.worldCupMode?.active || config.worldCupMode?.active);
    currentWorldCupActive = isWC;
    currentWorldCupFinal = Boolean(state.worldCupMode?.isFinal || config.worldCupMode?.isFinal);
    currentAwayEndFill = state.seatProfile.awayEndFill;

    const awayPriCol = new THREE.Color(safeHex(state.opponentColor, '#DC2626'));
    const awaySecCol = awayPriCol.clone().lerp(whiteCol, 0.72);
    const spreadSeed = state.matchdaySpreadSeed ?? 0;

    occupiedCount = 0;
    occupiedScarfCount = 0;

    for (let i = 0; i < layout.count; i++) {
      const occ = isSeatOccupied(
        layout,
        i,
        state.seatProfile,
        state.stadiumPolicy,
        state.emptyBowl,
        spreadSeed,
        isWC
      );
      occupiedFlags[i] = occ ? 1 : 0;

      if (!occ) {
        dummy.position.set(layout.x[i], layout.y[i], layout.z[i]);
        dummy.rotation.set(0, layout.rotY[i], 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        fanTorsoMesh.setMatrixAt(i, dummy.matrix);
        fanHeadMesh.setMatrixAt(i, dummy.matrix);
        const sIdx = layout.seatToScarf[i];
        if (sIdx >= 0) {
          scarfMesh.setMatrixAt(sIdx, dummy.matrix);
        }
        continue;
      }

      occupiedIndices[occupiedCount++] = i;
      const sec = layout.section[i] as CrowdSection;
      const bucket = layout.colorBucket[i];

      // Assign vibrant supporter jersey colors per section (or 50/50 Dual-Nation World Cup carnival!)
      if (isWC) {
        const isAwayNationSide = isWorldCupAwayHalfSeat(layout.x[i], sec);
        if (isAwayNationSide) {
          if (bucket === 0) tempColor.copy(awayPriCol);
          else if (bucket === 1) tempColor.copy(awaySecCol);
          else if (bucket === 2) tempColor.copy(i % 7 === 0 ? wcGoldCol : whiteCol);
          else tempColor.copy(awayPriCol);
        } else {
          if (bucket === 0) tempColor.copy(homePriCol);
          else if (bucket === 1) tempColor.copy(homeSecCol);
          else if (bucket === 2) tempColor.copy(i % 7 === 0 ? wcGoldCol : whiteCol);
          else tempColor.copy(homePriCol);
        }
      } else if (sec === CrowdSection.AwayEnd) {
        if (bucket === 0) tempColor.copy(awayPriCol);
        else if (bucket === 1) tempColor.copy(awaySecCol);
        else tempColor.copy(whiteCol);
      } else if (sec === CrowdSection.HomeCurva) {
        if (bucket === 0) tempColor.copy(homePriCol);
        else if (bucket === 1) tempColor.copy(homeSecCol);
        else if (bucket === 2) tempColor.copy(homeTertCol);
        else tempColor.copy(whiteCol);
      } else {
        if (bucket === 0) tempColor.copy(homePriCol);
        else if (bucket === 1) tempColor.copy(homeSecCol);
        else if (bucket === 2) tempColor.copy(whiteCol);
        else tempColor.copy(darkCol);
      }
      fanTorsoMesh.setColorAt(i, tempColor);

      dummy.position.set(layout.x[i], layout.y[i] + FAN_3D_METRICS.torsoOffsetY, layout.z[i]);
      dummy.rotation.set(0, layout.rotY[i], 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fanTorsoMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(layout.x[i], layout.y[i] + FAN_3D_METRICS.headOffsetY, layout.z[i]);
      dummy.updateMatrix();
      fanHeadMesh.setMatrixAt(i, dummy.matrix);

      const sIdx = layout.seatToScarf[i];
      if (sIdx >= 0) {
        occupiedScarfIndices[occupiedScarfCount++] = sIdx;
        if (isWC) {
          const isAwayNationSide = isWorldCupAwayHalfSeat(layout.x[i], sec);
          scarfMesh.setColorAt(
            sIdx,
            sIdx % 5 === 0
              ? wcGoldCol
              : isAwayNationSide
              ? bucket % 2 === 0
                ? awayPriCol
                : awaySecCol
              : bucket % 2 === 0
              ? homePriCol
              : homeSecCol
          );
        } else {
          scarfMesh.setColorAt(
            sIdx,
            sec === CrowdSection.AwayEnd
              ? bucket % 2 === 0
                ? awayPriCol
                : awaySecCol
              : bucket % 2 === 0
              ? homePriCol
              : homeSecCol
          );
        }
        dummy.position.set(layout.x[i], layout.y[i] + FAN_3D_METRICS.scarfOffsetY, layout.z[i]);
        dummy.rotation.set(0, layout.rotY[i], 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        scarfMesh.setMatrixAt(sIdx, dummy.matrix);
      }
    }

    fanTorsoMesh.instanceMatrix.needsUpdate = true;
    fanHeadMesh.instanceMatrix.needsUpdate = true;
    scarfMesh.instanceMatrix.needsUpdate = true;
    if (fanTorsoMesh.instanceColor) fanTorsoMesh.instanceColor.needsUpdate = true;
    if (scarfMesh.instanceColor) scarfMesh.instanceColor.needsUpdate = true;

    // Repaint confetti ribbons in World Cup mode to vibrant Dual-Nation + Championship Gold!
    if (isWC && confettiMesh) {
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        confettiMesh.setColorAt(
          i,
          i % 4 === 0 ? wcGoldCol : i % 4 === 1 ? homePriCol : i % 4 === 2 ? awayPriCol : whiteCol
        );
      }
      if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
    }

    rig.occupiedCount = occupiedCount;
    rig.occupiedScarfCount = occupiedScarfCount;
  };

  const animateCrowdFrame = (
    tSec: number,
    isLive: boolean,
    isGoal: boolean,
    isUltrasPolicy: boolean
  ) => {
    if (occupiedCount === 0) return;

    for (let k = 0; k < occupiedCount; k++) {
      const i = occupiedIndices[k];
      const { jumpY } = evaluateInstancedFanWave(
        layout.bowlAngle[i],
        layout.phase[i],
        layout.freq[i],
        layout.section[i] as CrowdSection,
        tSec,
        isLive,
        isGoal,
        isUltrasPolicy
      );
      const bx = layout.x[i];
      const by = layout.y[i];
      const bz = layout.z[i];
      const rot = layout.rotY[i];
      const hop = jumpY * 0.92;

      dummy.position.set(bx, by + FAN_3D_METRICS.torsoOffsetY + hop, bz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fanTorsoMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, by + FAN_3D_METRICS.headOffsetY + hop, bz);
      dummy.updateMatrix();
      fanHeadMesh.setMatrixAt(i, dummy.matrix);
    }

    for (let k = 0; k < occupiedScarfCount; k++) {
      const sIdx = occupiedScarfIndices[k];
      const i = layout.scarfSeatIndex[sIdx];
      const { jumpY, scarfLift, scarfTilt } = evaluateInstancedFanWave(
        layout.bowlAngle[i],
        layout.phase[i],
        layout.freq[i],
        layout.section[i] as CrowdSection,
        tSec,
        isLive,
        isGoal,
        isUltrasPolicy
      );
      const visible = scarfLift > 0.22;
      dummy.position.set(
        layout.x[i],
        layout.y[i] + FAN_3D_METRICS.scarfOffsetY + jumpY * 0.92 + scarfLift * 0.16,
        layout.z[i]
      );
      dummy.rotation.set(0, layout.rotY[i], scarfTilt * 1.15);
      const s = visible ? 0.8 + scarfLift * 0.24 : 0;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      scarfMesh.setMatrixAt(sIdx, dummy.matrix);
    }

    fanTorsoMesh.instanceMatrix.needsUpdate = true;
    fanHeadMesh.instanceMatrix.needsUpdate = true;
    scarfMesh.instanceMatrix.needsUpdate = true;
  };

  // =========================================================================
  // 8. LIVING 3D ATMOSPHERE: WAVING CLOTH FLAGS, PYRO FLARES, SMOKE, CONFETTI, FLASHES
  // =========================================================================
  const flags: WavingFlagHandle[] = [];
  const flagPoleGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 3.2, 5));
  const flagPoleMat = makeToon('#F8FAFC');

  const addWavingFlag = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    colorHex: string,
    section: 'home' | 'away' | 'sideline',
    phase: number
  ) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(flagPoleGeo, flagPoleMat);
    pole.position.y = 1.6;
    const clothGeo = trackGeo(new THREE.PlaneGeometry(2.05, 1.22, 5, 1));
    clothGeo.translate(1.025, 0, 0);
    const clothMat = makeToon(colorHex, { side: THREE.DoubleSide });
    const cloth = new THREE.Mesh(clothGeo, clothMat);
    cloth.position.set(0, 2.55, 0);
    g.add(pole, cloth);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    scene.add(g);

    const posAttr = clothGeo.attributes.position as THREE.BufferAttribute;
    flags.push({
      group: g,
      cloth,
      basePositions: new Float32Array(posAttr.array),
      phase,
      section,
    });
  };

  // Home Curva giant waving flags (-X)
  const awayFlagMaterials: THREE.MeshToonMaterial[] = [];
  if (dims.isOvalTrackBowl) {
    // Oval-aligned Home Curva flags (West curve theta ~ PI)
    const homeFlagCount = 9;
    for (let i = 0; i < homeFlagCount; i++) {
      const f = i / (homeFlagCount - 1);
      const theta = Math.PI - 0.44 + f * 0.88;
      const rf = 0.22 + (i % 3) * 0.24;
      const d = deckProfileDepth(rf);
      const fx = Math.cos(theta) * (dims.ovalInnerRx + d);
      const fz = Math.sin(theta) * (dims.ovalInnerRz + d);
      const fy = deckProfileY(rf, dims.standHeight) + 0.35;
      addWavingFlag(
        fx,
        fy,
        fz,
        Math.atan2(-fx, -fz) - Math.PI * 0.25,
        i % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary,
        'home',
        i * 0.9
      );
    }
    // Oval-aligned Away Sector flags (far-right North sideline block, not behind goal)
    const awayFlagCount = 3;
    for (let i = 0; i < awayFlagCount; i++) {
      const f = i / Math.max(1, awayFlagCount - 1);
      const theta = -1.12 + f * 0.36;
      const rf = 0.28 + (i % 2) * 0.26;
      const d = deckProfileDepth(rf);
      const fx = Math.cos(theta) * (dims.ovalInnerRx + d);
      const fz = Math.sin(theta) * (dims.ovalInnerRz + d);
      const fy = deckProfileY(rf, dims.standHeight) + 0.35;
      addWavingFlag(fx, fy, fz, Math.atan2(-fx, -fz) - Math.PI * 0.25, '#DC2626', 'away', i * 1.1 + 2.0);
      awayFlagMaterials.push(flags[flags.length - 1].cloth.material as THREE.MeshToonMaterial);
    }
    // Oval-aligned North Main home sideline flags (left & center blocks, clear of right-side away sector)
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const theta = -Math.PI * 0.74 + f * Math.PI * 0.32;
      const rf = 0.24 + (i % 2) * 0.22;
      const d = deckProfileDepth(rf);
      const fx = Math.cos(theta) * (dims.ovalInnerRx + d);
      const fz = Math.sin(theta) * (dims.ovalInnerRz + d);
      const fy = deckProfileY(rf, dims.standHeight) + 0.35;
      addWavingFlag(
        fx,
        fy,
        fz,
        0,
        i % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary,
        'sideline',
        i * 1.3
      );
    }
  } else {
    if (dims.hasHomeEndStand) {
      const homeFlagCount = dims.isSemiProGround ? 5 : 9;
      for (let i = 0; i < homeFlagCount; i++) {
        const f = i / Math.max(1, homeFlagCount - 1);
        const rf = 0.25 + (i % 3) * 0.24;
        const fx = -(dims.standInnerX + 0.8 + rf * (dims.standDepth - 1.5));
        const fy = 0.85 + rf * (dims.standHeight - 1.1);
        const fz = -(dims.straightHalfZ - 1.4) + f * (dims.straightHalfZ - 1.4) * 2;
        addWavingFlag(
          fx,
          fy,
          fz,
          Math.PI * 0.25,
          i % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary,
          'home',
          i * 0.9
        );
      }
    }

    // Compact Away Sector waving flags (far-right block of North Main sideline, -Z)
    if (dims.hasTopStand && !dims.isAmateurGround) {
      const awayFlagCount = 3;
      const awayMinX = dims.straightHalfX * 0.64;
      const awayMaxX = dims.straightHalfX * 0.94;
      for (let i = 0; i < awayFlagCount; i++) {
        const f = i / Math.max(1, awayFlagCount - 1);
        const rf = 0.28 + (i % 2) * 0.28;
        const fx = awayMinX + f * (awayMaxX - awayMinX);
        const fy = 0.85 + rf * (dims.standHeight - 1.1);
        const fz = -(dims.standInnerZ + 0.8 + rf * (dims.standDepth - 1.5));
        addWavingFlag(fx, fy, fz, 0, '#DC2626', 'away', i * 1.1 + 2.0);
        awayFlagMaterials.push(flags[flags.length - 1].cloth.material as THREE.MeshToonMaterial);
      }
    }

    // North Main home sideline accent flags (left & center home blocks, clear of right-side away sector)
    if (dims.hasTopStand && !dims.isAmateurGround) {
      for (let i = 0; i < 4; i++) {
        const fx = -dims.straightHalfX * 0.78 + (i / 3) * dims.straightHalfX * 1.24;
        addWavingFlag(
          fx,
          1.1 + (i % 2) * 1.4,
          -(dims.standInnerZ + 1.4 + (i % 2) * 1.8),
          0,
          i % 2 === 0 ? bannerTheme.primary : bannerTheme.secondary,
          'sideline',
          i * 1.3
        );
      }
    }
  }

  // World Cup Dual-Nation Vibrant Festival Flags (East Goal End + Golden Championship Flags across the bowl!)
  if (config.worldCupMode?.active) {
    if (dims.isOvalTrackBowl) {
      for (let i = 0; i < 7; i++) {
        const f = i / 6;
        const theta = -0.42 + f * 0.84;
        const rf = 0.24 + (i % 3) * 0.22;
        const d = deckProfileDepth(rf);
        const fx = Math.cos(theta) * (dims.ovalInnerRx + d);
        const fz = Math.sin(theta) * (dims.ovalInnerRz + d);
        const fy = deckProfileY(rf, dims.standHeight) + 0.35;
        const isGold = i % 3 === 1;
        addWavingFlag(
          fx,
          fy,
          fz,
          Math.atan2(-fx, -fz) - Math.PI * 0.25,
          isGold ? '#FACC15' : '#DC2626',
          'away',
          i * 0.95 + 1.4
        );
        if (!isGold) {
          awayFlagMaterials.push(flags[flags.length - 1].cloth.material as THREE.MeshToonMaterial);
        }
      }
    } else if (dims.hasAwayEndStand) {
      for (let i = 0; i < 7; i++) {
        const f = i / 6;
        const rf = 0.25 + (i % 3) * 0.22;
        const fx = dims.standInnerX + 0.8 + rf * (dims.standDepth - 1.5);
        const fy = 0.85 + rf * (dims.standHeight - 1.1);
        const fz = -(dims.straightHalfZ - 1.4) + f * (dims.straightHalfZ - 1.4) * 2;
        const isGold = i % 3 === 1;
        addWavingFlag(
          fx,
          fy,
          fz,
          -Math.PI * 0.75,
          isGold ? '#FACC15' : '#DC2626',
          'away',
          i * 0.95 + 1.4
        );
        if (!isGold) {
          awayFlagMaterials.push(flags[flags.length - 1].cloth.material as THREE.MeshToonMaterial);
        }
      }
    }
  }

  // Pyro Emitters (Home Curva + Away End)
  const pyroEmitters: PyroEmitterSpec[] = [];
  if (dims.isOvalTrackBowl) {
    for (let i = 0; i < 6; i++) {
      const f = (i + 0.5) / 6;
      const theta = Math.PI - 0.42 + f * 0.84;
      const rf = 0.16 + (i % 2) * 0.22;
      const d = deckProfileDepth(rf);
      pyroEmitters.push({
        x: Math.cos(theta) * (dims.ovalInnerRx + d),
        y: deckProfileY(rf, dims.standHeight) + 0.5,
        z: Math.sin(theta) * (dims.ovalInnerRz + d),
        isAway: false,
        phase: i * 1.05,
        color: new THREE.Color(i % 2 === 0 ? bannerTheme.smokePrimary : '#FF6B2B'),
      });
    }
    for (let i = 0; i < 2; i++) {
      const f = (i + 0.5) / 2;
      const theta = -1.10 + f * 0.32;
      const d = deckProfileDepth(0.2);
      pyroEmitters.push({
        x: Math.cos(theta) * (dims.ovalInnerRx + d),
        y: deckProfileY(0.2, dims.standHeight) + 0.5,
        z: Math.sin(theta) * (dims.ovalInnerRz + d),
        isAway: true,
        phase: i * 1.6 + 0.7,
        color: new THREE.Color('#FB7185'),
      });
    }
  } else {
    if (dims.hasHomeEndStand) {
      const count = 6;
      for (let i = 0; i < count; i++) {
        const f = (i + 0.5) / count;
        const z = -(dims.straightHalfZ - 1.5) + f * (dims.straightHalfZ - 1.5) * 2;
        const rf = 0.16 + (i % 2) * 0.22;
        pyroEmitters.push({
          x: -(dims.standInnerX + 0.7 + rf * (dims.standDepth - 1.4)),
          y: 1.0 + rf * (dims.standHeight - 1.2),
          z,
          isAway: false,
          phase: i * 1.05,
          color: new THREE.Color(i % 2 === 0 ? bannerTheme.smokePrimary : '#FF6B2B'),
        });
      }
    }
    if (dims.hasTopStand && !dims.isAmateurGround) {
      const awayMinX = dims.straightHalfX * 0.66;
      const awayMaxX = dims.straightHalfX * 0.92;
      for (let i = 0; i < 2; i++) {
        const f = (i + 0.5) / 2;
        const x = awayMinX + f * (awayMaxX - awayMinX);
        pyroEmitters.push({
          x,
          y: 1.45,
          z: -(dims.standInnerZ + 1.4),
          isAway: true,
          phase: i * 1.6 + 0.7,
          color: new THREE.Color('#FB7185'),
        });
      }
    }
  }

  const pyroFlareMesh = new THREE.InstancedMesh(
    trackGeo(new THREE.SphereGeometry(0.32, 8, 8)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' })),
    Math.max(1, pyroEmitters.length)
  );
  pyroFlareMesh.frustumCulled = false;
  scene.add(pyroFlareMesh);

  // Rising 3D Pyro Smoke Plumes (72 instanced translucent club-colored clouds)
  const SMOKE_COUNT = 72;
  const smokeMesh = new THREE.InstancedMesh(
    trackGeo(new THREE.DodecahedronGeometry(0.56, 1)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    ),
    SMOKE_COUNT
  );
  smokeMesh.frustumCulled = false;
  scene.add(smokeMesh);

  // Tumbling Club Confetti Ribbons (96 instanced pieces)
  const CONFETTI_COUNT = 96;
  const confettiMesh = new THREE.InstancedMesh(
    trackGeo(new THREE.PlaneGeometry(0.28, 0.14)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide })),
    CONFETTI_COUNT
  );
  confettiMesh.frustumCulled = false;
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    confettiMesh.setColorAt(
      i,
      i % 3 === 0 ? homePriCol : i % 3 === 1 ? homeSecCol : whiteCol
    );
  }
  if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  scene.add(confettiMesh);

  // Camera Flashes across all stands (+ dedicated Tier 2 / Tier 1 pitchside press photographer flashes!)
  const standFlashCount = 48;
  const flashSpots: Array<{ x: number; y: number; z: number; phase: number; speed: number }> = [];
  for (let i = 0; i < standFlashCount; i++) {
    const idx = Math.floor(hashDeterministic(i * 73.1 + 11) * Math.max(1, layout.count));
    flashSpots.push({
      x: layout.count > 0 ? layout.x[idx] : 0,
      y: layout.count > 0 ? layout.y[idx] + 0.65 : 2,
      z: layout.count > 0 ? layout.z[idx] : -14,
      phase: hashDeterministic(i * 43.7) * Math.PI * 2,
      speed: 2.2 + hashDeterministic(i * 19.3) * 3.8,
    });
  }
  for (let i = 0; i < pressFlashCoords.length; i++) {
    const pc = pressFlashCoords[i];
    flashSpots.push({
      x: pc.x,
      y: pc.y + 0.18,
      z: pc.z,
      phase: hashDeterministic(i * 59.3 + 5) * Math.PI * 2,
      speed: 4.2 + hashDeterministic(i * 23.1) * 4.5,
    });
  }
  const FLASH_COUNT = flashSpots.length;
  const flashMesh = new THREE.InstancedMesh(
    trackGeo(new THREE.OctahedronGeometry(0.22, 0)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' })),
    FLASH_COUNT
  );
  flashMesh.frustumCulled = false;
  scene.add(flashMesh);

  const animateAtmosphereFrame = (
    tSec: number,
    dt: number,
    opts: {
      emptyBowl: boolean;
      isMatchdayActive: boolean;
      isDaytime: boolean;
      isLive: boolean;
      isGoal: boolean;
      occPct: number;
      stadiumPolicy: string;
      ballX?: number;
      ballZ?: number;
    }
  ) => {
    // Scroll LED boards continuously
    ledTexture.offset.x = (ledTexture.offset.x + dt * (opts.isLive ? 0.28 : 0.14)) % 1;

    const isWC = currentWorldCupActive;
    const showCrowdFx = !opts.emptyBowl && opts.isMatchdayActive && (opts.occPct > 15 || isWC);
    const isUltras = opts.stadiumPolicy === 'ultras' || isWC;
    const pyroEnabled =
      showCrowdFx &&
      pyroEmitters.length > 0 &&
      (opts.isGoal || opts.isLive || isUltras || opts.occPct >= 55);

    // 1. Waving 3D Cloth Flags (vertex ripple + pole sway; away flag count scales with away turnout!)
    const allowedAwayFlags = isWC
      ? 99
      : currentAwayEndFill >= 0.62
      ? 3
      : currentAwayEndFill >= 0.30
      ? 2
      : currentAwayEndFill >= 0.14
      ? 1
      : 0;
    let awayFlagSeen = 0;
    for (let f = 0; f < flags.length; f++) {
      const fl = flags[f];
      let visible = showCrowdFx;
      if (visible && fl.section === 'away') {
        awayFlagSeen += 1;
        if (awayFlagSeen > allowedAwayFlags) visible = false;
      }
      fl.group.visible = visible;
      if (!visible) continue;
      const swaySpeed = opts.isGoal ? 6.2 : isWC ? 5.1 : opts.isLive ? 4.4 : 2.9;
      fl.group.rotation.z = Math.sin(tSec * swaySpeed + fl.phase) * (opts.isGoal ? 0.24 : isWC ? 0.18 : 0.13);
      const posAttr = fl.cloth.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = fl.basePositions;
      for (let v = 0; v < posAttr.count; v++) {
        const bx = base[v * 3];
        const amp = (bx / 1.45) * (opts.isGoal ? 0.26 : isWC ? 0.21 : 0.16);
        arr[v * 3 + 2] = Math.sin(tSec * (opts.isGoal ? 11.5 : 7.2) - bx * 3.6 + fl.phase) * amp;
      }
      posAttr.needsUpdate = true;
    }

    // 2. Glowing Pyro Flares + Rising 3D Smoke Plumes (away pyro scales with away turnout!)
    const awayPyroAllowed = isWC || opts.isGoal || currentAwayEndFill >= 0.56;
    for (let i = 0; i < pyroEmitters.length; i++) {
      const em = pyroEmitters[i];
      if (!pyroEnabled || (em.isAway && !awayPyroAllowed)) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        pyroFlareMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const pulse = 0.72 + Math.sin(tSec * 14 + em.phase) * 0.28 + (opts.isGoal || isWC ? 0.35 : 0);
      dummy.position.set(em.x, em.y + 0.35, em.z);
      dummy.rotation.set(0, tSec * 3, 0);
      dummy.scale.set(pulse, pulse, pulse);
      dummy.updateMatrix();
      pyroFlareMesh.setMatrixAt(i, dummy.matrix);
      pyroFlareMesh.setColorAt(i, em.color);
    }
    pyroFlareMesh.instanceMatrix.needsUpdate = true;
    if (pyroFlareMesh.instanceColor) pyroFlareMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < SMOKE_COUNT; i++) {
      const em = pyroEmitters.length > 0 ? pyroEmitters[i % pyroEmitters.length] : null;
      if (!pyroEnabled || !em || (em.isAway && !awayPyroAllowed)) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        smokeMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const life = ((tSec * (opts.isGoal ? 0.45 : 0.3) + (i / SMOKE_COUNT) * 3.7 + em.phase) % 1);
      const rise = life * (opts.isGoal ? 6.4 : 4.5);
      const driftX = (em.isAway ? -1 : 1) * life * 1.8 + Math.sin(tSec * 1.4 + i) * 0.38;
      const driftZ = Math.cos(tSec * 1.1 + i * 0.7) * 0.55 * life;
      const puffScale = Math.sin(life * Math.PI) * (0.62 + life * 1.42) * (isUltras || opts.isGoal ? 1.15 : 0.85);
      dummy.position.set(em.x + driftX, em.y + 0.52 + rise, em.z + driftZ);
      dummy.rotation.set(life * 2, life * 1.5, i);
      dummy.scale.set(puffScale, puffScale * 0.85, puffScale);
      dummy.updateMatrix();
      smokeMesh.setMatrixAt(i, dummy.matrix);
      smokeMesh.setColorAt(i, em.color);
    }
    smokeMesh.instanceMatrix.needsUpdate = true;
    if (smokeMesh.instanceColor) smokeMesh.instanceColor.needsUpdate = true;

    // 3. Tumbling Club Confetti Ribbons (or Full-Arena World Cup Golden Carnival Showers!)
    const showConfetti = showCrowdFx && (opts.isGoal || isUltras || opts.isLive || isWC);
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      if (!showConfetti) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const seed = i * 11.7;
      const fall = ((tSec * (opts.isGoal ? 0.58 : isWC ? 0.42 : 0.28) + hashDeterministic(seed)) % 1);
      const cx = isWC
        ? (hashDeterministic(seed + 1) - 0.5) * (dims.standInnerX * 2.35)
        : -(dims.standInnerX + 1.2) +
          (hashDeterministic(seed + 1) - 0.35) * (opts.isGoal ? 12 : 6.5);
      const cz = isWC
        ? (hashDeterministic(seed + 2) - 0.5) * (dims.standInnerZ * 2.35)
        : (hashDeterministic(seed + 2) - 0.5) * dims.straightHalfZ * 2.1;
      const cy = 1.2 + (1 - fall) * (dims.standHeight + (isWC ? 6.5 : 4.2));
      dummy.position.set(cx + Math.sin(tSec * 3.2 + i) * 0.65, cy, cz);
      dummy.rotation.set(tSec * 4 + i, tSec * 3.1 + i * 0.7, tSec * 2.2);
      const s = opts.isGoal ? 1.45 : currentWorldCupFinal ? 1.3 : isWC ? 1.15 : 0.85;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      confettiMesh.setMatrixAt(i, dummy.matrix);
    }
    confettiMesh.instanceMatrix.needsUpdate = true;

    // 4. Camera Flashes across all stands (amplified for vibrant World Cup atmosphere!)
    for (let i = 0; i < FLASH_COUNT; i++) {
      const sp = flashSpots[i];
      if (!showCrowdFx) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        flashMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const v = Math.sin(tSec * sp.speed + sp.phase);
      const threshold = opts.isGoal ? 0.70 : isWC ? 0.78 : !opts.isDaytime ? 0.84 : 0.92;
      const active = v > threshold;
      const s = active
        ? ((v - threshold) / (1 - threshold)) * (opts.isGoal ? 1.55 : isWC ? 1.4 : !opts.isDaytime ? 1.25 : 0.9)
        : 0;
      dummy.position.set(sp.x, sp.y, sp.z);
      dummy.rotation.set(0, tSec * 4, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      flashMesh.setMatrixAt(i, dummy.matrix);
    }
    flashMesh.instanceMatrix.needsUpdate = true;

    // 5. Tier 1 Broadcast Motion (Overhead 4-Cable Spidercam, Goal-End Jib Cranes & Uplink Tally Pulse)
    if (tallyLedMats.length > 0) {
      const pulseOn = Math.sin(tSec * (opts.isLive ? 7.5 : 3.2)) > -0.2;
      for (let i = 0; i < tallyLedMats.length; i++) {
        tallyLedMats[i].color.set(pulseOn ? '#EF4444' : '#7F1D1D');
      }
    }
    if (spidercamPod && spidercamCableGeo && spidercamAnchors.length === 4) {
      const targetX =
        !opts.emptyBowl && opts.isMatchdayActive && typeof opts.ballX === 'number'
          ? Math.max(-dims.pitchHalfX * 0.72, Math.min(dims.pitchHalfX * 0.72, opts.ballX * 0.62))
          : Math.sin(tSec * 0.35) * 5.2;
      const targetZ =
        !opts.emptyBowl && opts.isMatchdayActive && typeof opts.ballZ === 'number'
          ? Math.max(-dims.pitchHalfZ * 0.65, Math.min(dims.pitchHalfZ * 0.65, opts.ballZ * 0.54 - 1.0))
          : Math.cos(tSec * 0.28) * 3.0 - 0.8;
      const damp = 1 - Math.exp(-dt * 3.2);
      spidercamState.curX += (targetX - spidercamState.curX) * damp;
      spidercamState.curZ += (targetZ - spidercamState.curZ) * damp;
      const podY = spidercamBaseY + Math.sin(tSec * 1.4) * 0.16;

      spidercamPod.position.set(spidercamState.curX, podY, spidercamState.curZ);
      spidercamPod.rotation.y = Math.atan2(
        (opts.ballX ?? 0) - spidercamState.curX,
        (opts.ballZ ?? 0) - spidercamState.curZ
      );

      const cableAttr = spidercamCableGeo.attributes.position as THREE.BufferAttribute;
      for (let c = 0; c < 4; c++) {
        cableAttr.setXYZ(c * 2 + 1, spidercamState.curX, podY + 0.06, spidercamState.curZ);
      }
      cableAttr.needsUpdate = true;
    }
    for (let c = 0; c < craneArms.length; c++) {
      const ca = craneArms[c];
      const sweep = Math.sin(tSec * (opts.isLive ? 1.15 : 0.45) + ca.phase) * 0.28;
      ca.pivot.rotation.y = ca.baseYaw + sweep;
    }
  };

  // =========================================================================
  // 9. LIVE 11v11 ARTICULATED 3D PLAYERS, REFEREE, BALL, SHOT ARC & MOWER
  // =========================================================================
  const playersGroup = new THREE.Group();
  const sharedPlayerGeos = {
    shadow: trackGeo(new THREE.CircleGeometry(PLAYER_3D_METRICS.shadowRadius * 0.88, 12)),
    groundRingOuter: trackGeo(
      new THREE.RingGeometry(
        PLAYER_3D_METRICS.shadowRadius * 0.88,
        PLAYER_3D_METRICS.shadowRadius * 1.12,
        16
      )
    ),
    groundRingInner: trackGeo(
      new THREE.RingGeometry(
        PLAYER_3D_METRICS.shadowRadius * 0.68,
        PLAYER_3D_METRICS.shadowRadius * 0.88,
        16
      )
    ),
    leg: trackGeo(
      new THREE.BoxGeometry(
        PLAYER_3D_METRICS.legWidth,
        PLAYER_3D_METRICS.legHeight,
        PLAYER_3D_METRICS.legDepth
      )
    ),
    boot: trackGeo(new THREE.BoxGeometry(0.125, 0.08, 0.18)),
    shorts: trackGeo(
      new THREE.BoxGeometry(
        PLAYER_3D_METRICS.shortsWidth,
        PLAYER_3D_METRICS.shortsHeight,
        PLAYER_3D_METRICS.shortsDepth
      )
    ),
    torso: trackGeo(
      new THREE.BoxGeometry(
        PLAYER_3D_METRICS.torsoWidth,
        PLAYER_3D_METRICS.torsoHeight,
        PLAYER_3D_METRICS.torsoDepth
      )
    ),
    arm: trackGeo(
      new THREE.BoxGeometry(
        PLAYER_3D_METRICS.armWidth,
        PLAYER_3D_METRICS.armHeight,
        PLAYER_3D_METRICS.armDepth
      )
    ),
    head: trackGeo(new THREE.SphereGeometry(PLAYER_3D_METRICS.headRadius, 8, 8)),
    hair: trackGeo(new THREE.SphereGeometry(PLAYER_3D_METRICS.headRadius, 7, 6)),
  };
  const playerShadowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#0F172A', transparent: true, opacity: 0.34 })
  );
  const playerGroundRingOuterMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#0B111E', transparent: true, opacity: 0.85 })
  );
  const playerGroundRingInnerMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#F8FAFC', transparent: true, opacity: 0.92 })
  );
  const hairMatDark = makeToon('#1E293B');
  const hairMatBrown = makeToon('#5B3A29');
  const hairMatBlonde = makeToon('#CA8A04');
  const hairPalette = [hairMatDark, hairMatBrown, hairMatDark, hairMatBlonde, hairMatBrown];
  const bootMat = makeToon('#0F172A');

  const homePlayers: Player3DHandle[] = [];
  const awayPlayers: Player3DHandle[] = [];
  for (let i = 0; i < 11; i++) {
    const hp = buildCompositePlayer3D(
      'home',
      i === 0,
      bannerTheme.primary,
      bannerTheme.secondary,
      '#DC2626',
      '#FFFFFF',
      SKIN_HEX[(i * 3) % SKIN_HEX.length],
      toonGrad,
      trackMat,
      sharedPlayerGeos,
      playerShadowMat,
      playerGroundRingOuterMat,
      playerGroundRingInnerMat,
      hairPalette[i % hairPalette.length],
      bootMat
    );
    homePlayers.push(hp);
    playersGroup.add(hp.group);

    const ap = buildCompositePlayer3D(
      'away',
      i === 0,
      bannerTheme.primary,
      bannerTheme.secondary,
      '#DC2626',
      '#FFFFFF',
      SKIN_HEX[(i * 5 + 1) % SKIN_HEX.length],
      toonGrad,
      trackMat,
      sharedPlayerGeos,
      playerShadowMat,
      playerGroundRingOuterMat,
      playerGroundRingInnerMat,
      hairPalette[(i + 2) % hairPalette.length],
      bootMat
    );
    awayPlayers.push(ap);
    playersGroup.add(ap.group);
  }

  // Match Official / Referee tracking midfield play
  const referee = buildCompositePlayer3D(
    'referee',
    false,
    bannerTheme.primary,
    bannerTheme.secondary,
    '#DC2626',
    '#FFFFFF',
    SKIN_HEX[1],
    toonGrad,
    trackMat,
    sharedPlayerGeos,
    playerShadowMat,
    playerGroundRingOuterMat,
    playerGroundRingInnerMat,
    hairMatDark,
    bootMat
  );
  playersGroup.add(referee.group);

  // 3D Soccer Ball + Ground Shadow
  const ballGroup = new THREE.Group();
  const ballMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.22, 10, 10)),
    makeToon('#FFFFFF')
  );
  const ballShadow = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.24, 8)),
    playerShadowMat
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.045;
  ballGroup.add(ballMesh, ballShadow);
  playersGroup.add(ballGroup);

  // Shot trajectory arc line
  const shotArcGeo = trackGeo(new THREE.BufferGeometry());
  shotArcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18 * 3), 3));
  const shotArcLine = new THREE.Line(
    shotArcGeo,
    trackMat(new THREE.LineBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.9 }))
  );
  shotArcLine.visible = false;
  playersGroup.add(shotArcLine);

  scene.add(playersGroup);

  // Empty-Bowl 3D Ride-On Lawn Mower (Infrastructure preview mode)
  const mowerGroup = new THREE.Group();
  const mowerBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.48, 0.72)), makeToon('#16A34A'));
  mowerBody.position.y = 0.38;
  const mowerSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.42, 0.42)), makeToon('#FACC15'));
  mowerSeat.position.set(-0.22, 0.72, 0);
  const mowerRoller = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.95, 8)),
    makeToon('#334155')
  );
  mowerRoller.rotation.x = Math.PI / 2;
  mowerRoller.position.set(0.58, 0.2, 0);
  mowerGroup.add(mowerBody, mowerSeat, mowerRoller);
  mowerGroup.visible = false;
  scene.add(mowerGroup);

  // =========================================================================
  // 10. DAY/NIGHT & OPPONENT COLOR ZERO-TEARDOWN UPDATERS
  // =========================================================================
  const updateLightingForTimeOfDay = (targetScene: THREE.Scene, isDaytime: boolean) => {
    targetScene.background = isDaytime ? dayBgColor : nightBgColor;
    targetScene.fog = new THREE.Fog(isDaytime ? dayFogColor : nightFogColor, 95, 220);

    const isWcLight = Boolean(currentWorldCupActive || config.worldCupMode?.active);
    ambientLight.intensity = isDaytime ? 0.68 : (isWcLight ? 0.36 : 0.26);
    ambientLight.color.set(isDaytime ? '#FFFFFF' : (isWcLight ? '#DBEAFE' : '#93C5FD'));
    hemiLight.intensity = isDaytime ? 0.56 : (isWcLight ? 0.30 : 0.22);
    hemiLight.color.set(isDaytime ? '#E0F2FE' : '#60A5FA');
    hemiLight.groundColor.set(isDaytime ? '#3B5E48' : '#0F172A');
    sunLight.intensity = isDaytime ? 1.42 : (isWcLight ? 0.96 : 0.78);
    sunLight.color.set(isDaytime ? '#FFF7E6' : '#E0F2FE');
    rimLight.intensity = isDaytime ? 0.46 : 0.48;
    groundMat.color.set(
      dims.isAmateurGround
        ? isDaytime
          ? '#4E885D'
          : '#162A24'
        : isDaytime
        ? '#4C7A63'
        : '#121E30'
    );
    plazaMat.color.set(
      dims.isAmateurGround
        ? isDaytime
          ? '#669B70'
          : '#1F362E'
        : isDaytime
        ? '#CBD5E1'
        : '#334155'
    );
    concreteStepMat.color.set(isDaytime ? '#B4C0CE' : '#526074');
    rimSilverMat.color.set(isDaytime ? '#E8EEF5' : '#94A3B8');
    canopyMat.color.set(isDaytime ? '#3B7A57' : '#1B3B2E');

    if (etfeShellMat) {
      etfeShellMat.emissiveIntensity = isDaytime ? 0.14 : 0.88;
    }
    for (const m of floodlightGlowMaterials) {
      m.color.set(isDaytime ? '#E2E8F0' : '#FEF08A');
    }
    for (const m of nightGlowMaterials) {
      m.color.set(isDaytime ? accentPrimary : nightGlowHex);
    }
  };

  const updateAwayTeamColors = (awayHex: string) => {
    const col = new THREE.Color(safeHex(awayHex, '#DC2626'));
    for (const m of awayFlagMaterials) {
      m.color.copy(col);
    }
    for (const em of pyroEmitters) {
      if (em.isAway) em.color.copy(col);
    }
    for (const p of awayPlayers) {
      if (!p.isGk) p.jerseyMat.color.copy(col);
    }
  };

  const updateJumbotron = (params: {
    homeShort: string;
    awayShort: string;
    userGoals: number;
    oppGoals: number;
    homeColor: string;
    awayColor: string;
    isLive: boolean;
    isGoal: boolean;
    emptyBowl: boolean;
  }) => {
    paintJumbotron(jumbo.ctx, jumbo.texture, params);
  };

  const dispose = () => {
    const seenGeos = new Set<THREE.BufferGeometry>(disposablesGeo);
    const seenMats = new Set<THREE.Material>(disposablesMat);
    const seenTex = new Set<THREE.Texture>(disposablesTex);

    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && mesh.geometry instanceof THREE.BufferGeometry) {
        seenGeos.add(mesh.geometry);
      }
      const mat = (mesh as unknown as { material?: THREE.Material | THREE.Material[] }).material;
      if (Array.isArray(mat)) {
        for (const m of mat) if (m) seenMats.add(m);
      } else if (mat) {
        seenMats.add(mat);
      }
    });

    for (const m of seenMats) {
      const matAny = m as unknown as Record<string, unknown>;
      for (const slot of ['map', 'emissiveMap', 'alphaMap', 'gradientMap']) {
        const tex = matAny[slot];
        if (tex && tex instanceof THREE.Texture) {
          seenTex.add(tex);
        }
      }
    }

    for (const g of seenGeos) g.dispose();
    for (const m of seenMats) m.dispose();
    for (const t of seenTex) t.dispose();
    scene.clear();
  };

  const rig: StadiumWebGLSceneRig = {
    dims,
    layout,
    mediaLevel,
    occupiedFlags,
    occupiedIndices,
    occupiedCount: 0,
    occupiedScarfIndices,
    occupiedScarfCount: 0,
    ambientLight,
    hemiLight,
    sunLight,
    rimLight,
    groundMat,
    dayBgColor,
    nightBgColor,
    dayFogColor,
    nightFogColor,
    nightGlowMaterials,
    floodlightGlowMaterials,
    etfeShellMat,
    seatMesh,
    fanTorsoMesh,
    fanHeadMesh,
    scarfMesh,
    flags,
    pyroFlareMesh,
    pyroEmitters,
    smokeMesh,
    confettiMesh,
    flashMesh,
    flashSpots,
    ledTexture,
    jumbotronCanvas: jumbo.canvas,
    jumbotronCtx: jumbo.ctx,
    jumbotronTexture: jumbo.texture,
    playersGroup,
    homePlayers,
    awayPlayers,
    referee,
    ballGroup,
    ballMesh,
    ballShadow,
    shotArcLine,
    homeGoalNet: homeGoalAsm.netBox,
    awayGoalNet: awayGoalAsm.netBox,
    playerTunnelGroup,
    mowerGroup,
    updateCrowdInPlace,
    animateCrowdFrame,
    animateAtmosphereFrame,
    updateJumbotron,
    updateLightingForTimeOfDay,
    updateAwayTeamColors,
    dispose,
  };

  return rig;
}
