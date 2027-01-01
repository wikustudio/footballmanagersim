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
  computeStadiumDecayProfile,
  isSeatInClosedDecayBay,
  isSeatMissingDueToDecay,
  isSeatOnClosedBayFrontEdge,
} from './stadiumDecayVisuals';
import {
  ActiveRareStadiumEvent,
  Club,
  ClubKitVariant,
  MatchPhase,
  PitchDesignId,
  StadiumArchitectureStyle,
  StadiumFloodlightType,
  StadiumRoofMaterial,
  StadiumRoofType,
  StadiumScoreboardType,
  StadiumSeatPattern,
} from '../types';
import { renderKitPatternToCanvas, sanitizeKitHex } from './clubKitEngine';
import { releaseCanvasTextureMemory } from '../utils/webglSafety';
import {
  MatchTimeOfDay,
  PitchDesignConfig,
  SeatOccupancyProfile,
  StadiumArchitectureProfile,
  getClubCampusColors,
  getPitchDesign,
} from './liveSimVisualEngine';
import {
  buildStadiumSurroundings3D,
  isRectOverlappingRoadNetwork,
  resolveLightingMoodProfile,
} from './stadiumSurroundings3D';
import { buildStadiumAtmosphereUpgrades3D } from './stadiumAtmosphereUpgrades';
import { batchStaticStadiumMeshes } from './stadiumWebGLBatcher';
import {
  computeScoreboardPlacement,
  computeStandingSeamRoofSpec,
  createStandingSeamRoofCanvases,
  resolveEmptyBowlVenueState,
  resolveStadiumRoofRenderConfig,
  resolveStadiumRoofSurface,
  resolveStadiumRoofSurfaceSpec,
  resolveStadiumRoofSurfaceTint,
  shouldCutOlympiaMarathonGate,
} from './stadiumRoofArchitecture';
import { reconcileStadiumHardware } from './stadiumHardwareConstraints';
import {
  PixelPlayerTextureCache,
  resolvePixelSpriteAmbientTint,
  selectPixelSpriteState,
  type PixelPlayerPalette,
  type PixelSpritePose,
  type PixelSpriteView,
} from './pixelPlayerSprite';
import {
  USM98_PALETTE,
  createUsm98TarmacCanvas,
  createUsm98TurfCanvas,
  getUsm98ArchitecturalRampBytes,
  weatherUsm98Pigment,
} from './usm98DesignSystem';
import { resolvePlayerTunnelTierConfig } from './playerTunnelConfig';
import {
  type DugoutTierGrade,
  resolveBallKidCount,
  resolveDugoutTierConfig,
  resolvePitchWearProfile,
  shouldShowVarMonitor,
} from './match3DAtmosphereDetails';
import { applyColorStableSrgbMipmaps } from './srgbCanvasMipmaps';
import {
  SOFTENED_CROWD_BLACK_HEX,
  SOFTENED_CROWD_CHARCOAL_HEX,
  SOFTENED_CROWD_GOLD_HEX,
  SOFTENED_CROWD_NEUTRAL_HEX,
  SOFTENED_CROWD_WHITE_HEX,
  createCrowdTextureSet,
} from './crowdTextures';
import {
  createSculptedFanHeadGeometry,
  createSculptedFanScarfGeometry,
  createSculptedFanTorsoGeometry,
} from './fanCharacterGeometry';
import { IconicClubStadiumBlueprint } from './iconicClubStadiums';
import { buildEllipticalArcRibbonData } from './campusAndBowlGeometry';
import {
  RegionalFacadeStyle,
  RegionalRoofLandmark,
  RegionalStadiumArchetype,
  getRegionalBiomePalette,
  resolveCountryBiomeId,
} from './regionalStadiums';
import { resolveClubBannerTheme } from './fanSectionDesign';
import {
  computePerimeterBannerLayout,
  type PerimeterBannerPattern,
  type PerimeterBannerSlot,
} from './stadiumBannerCulture';
import {
  getLogoTextColor,
  paintClubCrestOnCanvasSlots,
  type CrestClubLike,
} from './clubCrestCanvas';
import {
  ExteriorAmenityTier,
  buildStadiumExteriorPlan,
  computeExteriorWalkerCount,
  isPointBlockedByExteriorAmenities,
} from './stadiumExteriorAmenities';
import { buildStadiumExterior3D } from './stadiumExterior3D';
import {
  buildStadiumStairWalkersPlan,
  computeActiveStairWalkerCount,
} from './stadiumStairWalkers';
import { buildStadiumStairWalkers3D } from './stadiumStairWalkers3D';
import {
  type FanCultureInvestmentLevel,
  getFanCultureInvestmentProfile,
} from './fanCultureInvestment';
import {
  ArenaMediaLevel,
  type AwayCurvaProfile,
  type ClubCurvaScaleContext,
  CrowdSection,
  FAN_3D_METRICS,
  FAN_FLAG_SIZES,
  type FanFlagKind,
  type FanFlagSpec,
  GoalCelebrationSide,
  type InstancedFanMotionSample,
  MAX_AWAY_SECURITY_STEWARDS,
  MAX_HOME_SECURITY_STEWARDS,
  PLAYER_3D_METRICS,
  RETRO_PLAYER_STYLE,
  StadiumDimensions3D,
  StadiumSeatLayoutBuffers,
  type UltraChantPhaseState,
  type UltraSecurityDeployment,
  buildStadiumSeatLayout,
  classifyHomeFlagKind,
  classifyHomeFlagKindWithVariation,
  computeAwayCurvaProfile,
  computePyroBurstEnvelope,
  computePyroSmokePuffTransform,
  type PyroSmokeTransformOutput,
  computeRoofSafeFlagScale,
  computeStadiumDimensions3D,
  computeUltraSecurityDeployment,
  computeUltraSecuritySlots,
  computeUltrasSectionTierScale,
  evaluateInstancedFanWave,
  hashDeterministic,
  isAwayStandingExtraOccupied,
  isFanOnAwaySide,
  isSeatOccupied,
  isStandingExtraOccupied,
  isWorldCupAwayHalfSeat,
  isCommercializedGoalLightShowAllowed,
  resolveArenaMediaLevel,
  resolveClubCurvaScaleProfile,
  resolveUltraChantPhase,
  getOvalRadialAisleAngles,
  writeYXZInstanceMatrix,
} from './stadiumWebGLCrowd';
import type {
  Player3DRuntimeKinematics,
  TacticalPhilosophy3DProfile,
} from './match3DSimEngine';
import { buildGoalNetGeometryBuffers } from './match3DVisualRig';
import type { MatchdayWeatherType } from './stadiumWeatherEngine';
import {
  DUSSELDORF_CONFETTI_PALETTE,
  buildPixelatedClubPalette,
  computeAwaySectionGeometryScale,
  computeStandingFanMetrics,
  getStadiumFanAllocationPolicy,
  isStandingSectionSeat,
  normalizeStadiumSeatPattern,
  resolveSeatPatternToneIndex,
} from './stadiumSeatPatternEngine';
import {
  hasGlassBoxedAwaySection,
  isBiggerSuperClubForOpenAway,
  resolveAwaySectionAllocationPct,
  resolveUltrasSectionAllocationPct,
} from './clubCurvaScale';
import {
  type PartialStadiumSectionSeatingMap,
  type StadiumSectionSeatingMap,
  type StadiumStandSectionId,
  areSectionSeatingMapsEqual,
  classifySeatToStandSection,
  isSeatOnAnyStandingSection,
  resolveSectionSeatingMap,
} from './stadiumStandingSections';

export interface CompetitionLedBoardConfig {
  title: string;
  subtitle: string;
  bg: string;
  secondaryBg: string;
  accent: string;
  text: string;
}

export interface WorldCupAtmosphereConfig {
  active: boolean;
  stageLabel?: string;
  year?: number;
  isFinal?: boolean;
  hostFlag?: string;
  homeCode?: string;
  awayCode?: string;
  competitionLed?: CompetitionLedBoardConfig;
}

export interface StadiumWebGLStructuralConfig {
  club: Club;
  capacity: number;
  stadiumName: string;
  arch: StadiumArchitectureProfile;
  iconicStadium: IconicClubStadiumBlueprint | null;
  regionalStadium?: RegionalStadiumArchetype | null;
  pitchDesignId?: PitchDesignId;
  stadiumStyle: StadiumArchitectureStyle;
  roofType?: StadiumRoofType;
  roofMaterial?: StadiumRoofMaterial;
  floodlightType?: StadiumFloodlightType;
  scoreboardType?: StadiumScoreboardType;
  stadiumColor?: string;
  stadiumSecondaryColor?: string;
  stadiumSeatPattern?: StadiumSeatPattern;
  ultrasStandingSection?: boolean;
  stadiumSectionSeating?: PartialStadiumSectionSeatingMap;
  awaySectionAllocationPct?: number;
  ultrasSectionAllocationPct?: number;
  stadiumPolicy?: string;
  vipHospitalityActive: boolean;
  activeSponsorName?: string;
  homeKit?: ClubKitVariant | null;
  awayKit?: ClubKitVariant | null;
  isModActive?: boolean;
  onFanCrestTextureUpdated?: (side: 'home' | 'away', mode: 'real' | 'default') => void;
  worldCupMode?: WorldCupAtmosphereConfig;
  trophiesWon?: number;
  isExpansionShowcase?: boolean;
  stadiumCondition?: number;
}

export interface StadiumWebGLLiveCrowdState {
  seatProfile: SeatOccupancyProfile;
  stadiumPolicy: string;
  emptyBowl: boolean;
  isMatchdayActive: boolean;
  opponentColor: string;
  isDaytime: boolean;
  isDerby?: boolean;
  matchdaySpreadSeed?: number;
  worldCupMode?: WorldCupAtmosphereConfig;
  rareStadiumEvent?: ActiveRareStadiumEvent | null;
  /** Visiting club context driving authentic country/tier/club-scaled Away Curva presence. */
  awayClub?: (ClubCurvaScaleContext & CrestClubLike & { stadiumPolicy?: string }) | null;
  /** World-space X threshold behind which seats/standing spots stay empty (e.g., behind a concert stage). */
  excludeSeatsBehindX?: number;
  /** Non-matchday arena showcase mode: hides football ultra props/stewards/scarves and styles event crowd. */
  nonMatchdayEvent?: 'concert_tour' | 'international_showcase' | 'esports_festival' | null;
  /** Stadium physical condition (10–100). Below 30% renders closed tarped bays, barriers, and missing seats. */
  stadiumCondition?: number;
}

export { FAN_FLAG_SIZES, classifyHomeFlagKind, type FanFlagKind, type FanFlagSpec };

export interface WavingFlagHandle {
  group: THREE.Group;
  cloth: THREE.Mesh;
  basePositions: Float32Array;
  phase: number;
  section: 'home' | 'away' | 'sideline';
  kind: FanFlagKind;
  clothWidth: number;
  maxSafeScale: number;
}

export interface PyroEmitterSpec {
  x: number;
  y: number;
  z: number;
  isAway: boolean;
  isUltrasOnly?: boolean;
  awayPyroOrdinal?: number;
  phase: number;
  color: THREE.Color;
  underRoof?: boolean;
  roofCeilingY?: number;
  inwardX?: number;
  inwardZ?: number;
  distToRoofLip?: number;
}

export interface Player3DHandle {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Mesh;
  shorts: THREE.Mesh;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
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
  sleeveMat: THREE.MeshToonMaterial;
  shortsMat: THREE.MeshToonMaterial;
  sockMat: THREE.MeshToonMaterial;
  pixelSpriteMesh?: THREE.Mesh;
  pixelSpriteMat?: THREE.MeshBasicMaterial;
  pixelPalette?: PixelPlayerPalette;
  pixelLastKey?: string;
}

export interface TouchlineActor3DHandle {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  head: THREE.Mesh;
  pixelSpriteMesh?: THREE.Mesh;
  pixelSpriteMat?: THREE.MeshBasicMaterial;
  pixelPalette?: PixelPlayerPalette;
  pixelLastKey?: string;
}

export interface Linesman3DHandle extends TouchlineActor3DHandle {
  flagGroup: THREE.Group;
  flagCloth: THREE.Mesh;
}

export interface Coach3DHandle extends TouchlineActor3DHandle {
  side: 'home' | 'away';
  tieMat: THREE.MeshToonMaterial;
}

export interface FourthOfficial3DHandle extends TouchlineActor3DHandle {
  boardGroup: THREE.Group;
}

export interface WarmupSub3DHandle extends TouchlineActor3DHandle {
  side: 'home' | 'away';
  bibMat: THREE.MeshToonMaterial;
  sleeveMat: THREE.MeshToonMaterial;
  shortsMat: THREE.MeshToonMaterial;
  sockMat: THREE.MeshToonMaterial;
}

export interface StadiumWebGLSceneRig {
  dims: StadiumDimensions3D;
  layout: StadiumSeatLayoutBuffers;
  mediaLevel: ArenaMediaLevel;
  occupiedFlags: Uint8Array;
  occupiedIndices: Int32Array;
  occupiedCount: number;
  awayStandingCount: number;
  awayAlwaysStanding: boolean;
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
  // Live 11v11 3D players + referee + touchline officials/coaches/subs + ball + shot arc + goal nets + lawn mower
  playersGroup: THREE.Group;
  homePlayers: Player3DHandle[];
  awayPlayers: Player3DHandle[];
  referee: Player3DHandle;
  linesmen: [Linesman3DHandle, Linesman3DHandle];
  coaches: [Coach3DHandle, Coach3DHandle];
  fourthOfficial: FourthOfficial3DHandle;
  warmupSubs: WarmupSub3DHandle[];
  ballGroup: THREE.Group;
  ballMesh: THREE.Mesh;
  ballShadow: THREE.Mesh;
  shotArcLine: THREE.Line;
  homeGoalNet: THREE.Mesh;
  awayGoalNet: THREE.Mesh;
  pitchMesh: THREE.Mesh;
  footballPitchProps: THREE.Object3D[];
  playerTunnelGroup: THREE.Group;
  mowerGroup: THREE.Group;
  // Zero-teardown updaters
  updateCrowdInPlace: (state: StadiumWebGLLiveCrowdState) => void;
  animateCrowdFrame: (
    tSec: number,
    isLive: boolean,
    isGoal: boolean,
    isUltrasPolicy: boolean,
    goalSide?: GoalCelebrationSide,
    ballState?: { x: number; z: number; active: boolean },
    fanCultureInvestment?: FanCultureInvestmentLevel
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
      goalSide?: GoalCelebrationSide;
      occPct: number;
      stadiumPolicy: string;
      fanCultureInvestment?: FanCultureInvestmentLevel;
      allowPyro?: boolean;
      isDerby?: boolean;
      ballX?: number;
      ballZ?: number;
      rareStadiumEvent?: ActiveRareStadiumEvent | null;
      weather?: MatchdayWeatherType;
      nonMatchdayEvent?: 'concert_tour' | 'international_showcase' | 'esports_festival' | null;
    }
  ) => void;
  updateTacticalOverlay: (
    visible: boolean,
    profile: TacticalPhilosophy3DProfile,
    homePlayers: ReadonlyArray<Player3DRuntimeKinematics>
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
  updateLightingForTimeOfDay: (
    scene: THREE.Scene,
    timeOrIsDay: boolean | MatchTimeOfDay,
    weather?: MatchdayWeatherType
  ) => void;
  setExpansionActive: (active: boolean) => void;
  trophyBannerCount: number;
  updateAwayTeamColors: (awayHex: string, awayClub?: CrestClubLike | null) => void;
  updateHomeKit: (kit?: ClubKitVariant | null) => void;
  updateAwayKit: (kit?: ClubKitVariant | null, fallbackAwayHex?: string) => void;
  updateStadiumColors: (primary?: string, secondary?: string) => void;
  updateSeatAppearance: (
    pattern: StadiumSeatPattern,
    ultrasStanding: boolean,
    sectionSeating?: PartialStadiumSectionSeatingMap
  ) => void;
  exteriorAmenityTier: ExteriorAmenityTier;
  exteriorAmenityCount: number;
  getActiveExteriorWalkerCount: () => number;
  getActiveStairWalkerCount: () => number;
  getSecurityDeployment: () => UltraSecurityDeployment;
  getAwayCurvaProfile: () => AwayCurvaProfile;
  getFanCrestStatus: () => { homeMode: 'real' | 'default'; awayMode: 'real' | 'default' };
  // Tier-authentic 3D match storytelling handles
  refereeCardMesh: THREE.Mesh;
  syncPixelPlayerSprite: (
    actor: Player3DHandle | TouchlineActor3DHandle,
    view: PixelSpriteView,
    pose: PixelSpritePose,
    flipX: boolean,
    camYawRad: number,
    camTiltXRad: number,
    cardColor?: 'yellow' | 'red' | null,
    propRaised?: boolean
  ) => void;
  syncCrewPixelSprites: (
    camYawRad: number,
    camTiltXRad: number,
    camDirX: number,
    camDirZ: number,
    elapsedSec: number,
    isLive: boolean,
    isGoal: boolean,
    emptyBowl?: boolean
  ) => void;
  crewPixelActorCount: number;
  refereeCardMat: THREE.MeshBasicMaterial;
  varScreenMat: THREE.MeshBasicMaterial | null;
  blimpGroup: THREE.Group;
  dugoutGrade: DugoutTierGrade;
  ballKidCount: number;
  updatePitchWear: (seasonProgress: number, isRain: boolean, isSnow?: boolean) => void;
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
  // Smooth 8-step USM98 architectural shading ramp (eliminates harsh 2-step cel banding
  // while keeping 100% static MeshToonMaterial vertex-color batching intact).
  const data = getUsm98ArchitecturalRampBytes();
  const tex = new THREE.DataTexture(data, 8, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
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
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    applyColorStableSrgbMipmaps(tex, canvas);
    tex.anisotropy = Math.min(4, maxAnisotropy);
    return tex;
  }

  // Base turf fill
  ctx.fillStyle = design.turfPrimary;
  ctx.fillRect(0, 0, w, h);

  // Distinct USM98 natural olive-forest mowed turf patterns for all 4 Pitch Design options
  const stripes = 14;
  const stripeW = w / stripes;
  if (pitchDesignId === 'classic_cut') {
    // Classic British Checkerboard: muted natural mowed olive-forest squares
    const rows = 8;
    const rowH = h / rows;
    ctx.fillStyle = '#526E44';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3D5632';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < stripes; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillRect(c * stripeW, r * rowH, stripeW, rowH);
        }
      }
    }
  } else if (pitchDesignId === 'continental_carpet') {
    // Continental Velvet Carpet: deep classic woven grid
    ctx.fillStyle = '#3D5A38';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#324A2E';
    for (let c = 0; c < stripes; c += 2) {
      ctx.fillRect(c * stripeW, 0, stripeW, h);
    }
    ctx.fillStyle = 'rgba(255,252,242,0.06)';
    const bands = 8;
    const bandH = h / bands;
    for (let r = 0; r < bands; r += 2) {
      ctx.fillRect(0, r * bandH, w, bandH);
    }
    // Muted slate-blue touchline frame border
    ctx.strokeStyle = '#354E6B';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, w - 18, h - 18);
  } else if (pitchDesignId === 'club_heritage') {
    // Club Heritage Surround: subtle diagonal heritage mow sheen + weathered club framing
    ctx.fillStyle = '#49653F';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.fillStyle = '#3B5332';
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
    ctx.strokeStyle = weatherUsm98Pigment(safeHex(clubPrimaryHex, '#1D4ED8'), 0.34, 0.08);
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, w - 22, h - 22);
  } else {
    // Classic Matchday Stripes (USM98 natural olive-forest mowed grass)
    ctx.fillStyle = '#4E6A42';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3E5734';
    for (let c = 0; c < stripes; c += 2) {
      ctx.fillRect(c * stripeW, 0, stripeW, h);
    }
  }

  // Subtle sunlit center sheen
  const sheen = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.52);
  sheen.addColorStop(0, 'rgba(255,250,235,0.08)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.09)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Regulation warm off-white chalk pitch markings
  const padX = 28;
  const padY = 24;
  const fw = w - padX * 2;
  const fh = h - padY * 2;
  ctx.strokeStyle = 'rgba(238,234,222,0.95)';
  ctx.fillStyle = 'rgba(238,234,222,0.95)';
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';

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
  // Exact geometric intersection angle so the penalty D-arc meets the vertical penalty box edge flush with zero gap
  const penArcAngle = Math.acos(Math.min(0.99, Math.max(0.05, (penW - penSpotOff) / penArcR)));

  // Left penalty area
  ctx.strokeRect(padX, h / 2 - penH / 2, penW, penH);
  ctx.strokeRect(padX, h / 2 - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + penSpotOff, h / 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + penSpotOff, h / 2, penArcR, -penArcAngle, penArcAngle);
  ctx.stroke();

  // Right penalty area
  ctx.strokeRect(w - padX - penW, h / 2 - penH / 2, penW, penH);
  ctx.strokeRect(w - padX - sixW, h / 2 - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(w - padX - penSpotOff, h / 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w - padX - penSpotOff, h / 2, penArcR, Math.PI - penArcAngle, Math.PI + penArcAngle);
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
  applyColorStableSrgbMipmaps(tex, canvas);
  tex.anisotropy = Math.min(4, maxAnisotropy);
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
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    applyColorStableSrgbMipmaps(tex, canvas);
    tex.anisotropy = Math.min(4, maxAnisotropy);
    return tex;
  }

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

  // Adaptive Olympic/municipal running-track proportions fitted cleanly inside (ovalRx, ovalRz):
  // Pitch is ±14.0 x ±9.2; inner curb clears touchlines cleanly and creates authentic D-zones behind goals!
  const isCompactTrack = ovalRz < 14.0;
  const isMidTrack = !isCompactTrack && ovalRz < 14.8;
  const innerTrackR = isCompactTrack ? 9.9 : isMidTrack ? 10.0 : 10.1;
  const laneCount = isCompactTrack ? 4 : isMidTrack ? 5 : 6;
  const laneWidth = isCompactTrack ? 0.62 : isMidTrack ? 0.64 : 0.68;
  const outerTrackR = innerTrackR + laneCount * laneWidth;
  const straightHalf = isCompactTrack
    ? Math.max(9.8, Math.min(10.6, ovalRx - outerTrackR - 0.65))
    : isMidTrack
    ? Math.max(10.2, Math.min(11.0, ovalRx - outerTrackR - 0.68))
    : 11.4;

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
  applyColorStableSrgbMipmaps(tex, canvas);
  tex.anisotropy = Math.min(4, maxAnisotropy);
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
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(3, 1);
    return tex;
  }

  const compLed = !worldCupMode?.active ? worldCupMode?.competitionLed : undefined;
  ctx.fillStyle = worldCupMode?.active
    ? '#0B132B'
    : compLed
    ? compLed.bg
    : '#0F172A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Diagonal club color stripes & crisp LED typography (World Cup, Competition-branded Cup/League, or standard matchday)
  const segments = worldCupMode?.active
    ? [
        { bg: '#0F172A', fg: '#FACC15', text: `WORLD CUP ${worldCupMode.year || ''}`.trim() },
        { bg: '#B45309', fg: '#FFFFFF', text: (worldCupMode.stageLabel || 'GLOBAL FINALS').toUpperCase().slice(0, 18) },
        { bg: primaryHex, fg: '#FFFFFF', text: clubName.toUpperCase().slice(0, 18) },
        { bg: '#1E3A8A', fg: '#FDE047', text: worldCupMode.isFinal ? 'GRAND FINAL' : 'FESTIVAL OF FOOTBALL' },
      ]
    : compLed
    ? [
        { bg: compLed.bg, fg: compLed.accent, text: compLed.title.toUpperCase().slice(0, 18) },
        { bg: compLed.secondaryBg, fg: compLed.text, text: (worldCupMode?.stageLabel || compLed.subtitle).toUpperCase().slice(0, 18) },
        { bg: primaryHex, fg: '#FFFFFF', text: clubName.toUpperCase().slice(0, 18) },
        { bg: compLed.bg, fg: compLed.text, text: compLed.subtitle.toUpperCase().slice(0, 18) },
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
    ctx.fillStyle = worldCupMode?.active
      ? '#FACC15'
      : compLed
      ? compLed.accent
      : '#FFFFFF';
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

interface CurvaBannerCrestOptions {
  club: CrestClubLike;
  isModActive: boolean;
  isDisposed: () => boolean;
  onUpdated?: (mode: 'real' | 'default') => void;
}

function createCurvaBannerTexture(
  label: string,
  primaryHex: string,
  secondaryHex: string,
  textHex: string,
  maxChars: number = 18,
  crestOpts?: CurvaBannerCrestOptions
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = secondaryHex;
  ctx.fillRect(0, 0, canvas.width, 12);
  ctx.fillRect(0, canvas.height - 12, canvas.width, 12);

  if (!crestOpts) {
    // Diagonal supporter chevrons at edges for non-crested event/zone banners
    ctx.fillStyle = secondaryHex;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(14 + i * 16, 18, 8, canvas.height - 36);
      ctx.fillRect(canvas.width - 22 - i * 16, 18, 8, canvas.height - 36);
    }
  } else {
    // Subtle vertical inner accent bars framing the twin club crests
    ctx.fillStyle = secondaryHex;
    ctx.fillRect(98, 16, 5, canvas.height - 32);
    ctx.fillRect(canvas.width - 103, 16, 5, canvas.height - 32);
  }

  const displayText = label.toUpperCase().slice(0, maxChars);
  const fontSize = crestOpts
    ? displayText.length > 20
      ? 24
      : displayText.length > 14
      ? 29
      : 35
    : displayText.length > 22
    ? 26
    : displayText.length > 16
    ? 32
    : 40;
  ctx.fillStyle = textHex;
  ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayText, canvas.width / 2, canvas.height / 2 + 1, crestOpts ? 298 : undefined);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  if (crestOpts) {
    const mode = paintClubCrestOnCanvasSlots({
      club: crestOpts.club,
      isModActive: crestOpts.isModActive,
      ctx,
      slots: [
        { cx: 52, cy: 48, radius: 33 },
        { cx: canvas.width - 52, cy: 48, radius: 33 },
      ],
      primaryOverride: primaryHex,
      isDisposed: crestOpts.isDisposed,
      onUpdated: (nextMode) => {
        tex.needsUpdate = true;
        crestOpts.onUpdated?.(nextMode);
      },
    });
    if (mode === 'real') {
      crestOpts.onUpdated?.('real');
    }
  }

  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a shared 256x160 club-crested waving flag texture (reused across all home flags
 * for zero extra draw calls or per-flag texture overhead).
 * Displays the club's real crest when `isModActive` is true, and its exact default club logo when OFF.
 */
function createClubFlagTexture(
  club: Club,
  primaryHex: string,
  secondaryHex: string,
  variant: 'primary' | 'secondary',
  maxAnisotropy: number,
  isDisposed: () => boolean,
  isModActive: boolean = false,
  onCrestUpdated?: (mode: 'real' | 'default') => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }
  const pri = safeHex(primaryHex, '#1D4ED8');
  const sec = safeHex(secondaryHex, '#F8FAFC');
  const altSec = sec.toLowerCase() === pri.toLowerCase() ? '#F8FAFC' : sec;

  if (variant === 'primary') {
    // Classic European curva flag: bold primary field + crisp diagonal secondary sash + hoist bar
    ctx.fillStyle = pri;
    ctx.fillRect(0, 0, 256, 160);

    ctx.fillStyle = altSec;
    ctx.beginPath();
    ctx.moveTo(0, 118);
    ctx.lineTo(192, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 42);
    ctx.lineTo(64, 160);
    ctx.lineTo(0, 160);
    ctx.closePath();
    ctx.fill();

    // Trim stripes framing the diagonal sash
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    // Vibrant 3-stripe & checkerboard hoist Ultras flag in club colors
    ctx.fillStyle = altSec;
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = pri;
    ctx.fillRect(0, 0, 256, 46);
    ctx.fillRect(0, 114, 256, 46);

    // Subtle checkered hoist band along pole edge
    const sq = 20;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? pri : altSec;
        ctx.fillRect(c * sq, r * sq, sq, sq);
      }
    }
  }

  // Subtle fabric fold shading for 3D depth
  const foldGrad = ctx.createLinearGradient(0, 0, 256, 0);
  foldGrad.addColorStop(0, 'rgba(0,0,0,0.14)');
  foldGrad.addColorStop(0.35, 'rgba(255,255,255,0.08)');
  foldGrad.addColorStop(0.7, 'rgba(0,0,0,0.08)');
  foldGrad.addColorStop(1, 'rgba(255,255,255,0.05)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, 256, 160);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  // Centered oversized club crest (real club logo when Mod ON, exact default logo when Mod OFF)
  const mode = paintClubCrestOnCanvasSlots({
    club,
    isModActive,
    ctx,
    slots: [{ cx: 134, cy: 80, radius: 52 }],
    primaryOverride: pri,
    isDisposed,
    onUpdated: (nextMode) => {
      tex.needsUpdate = true;
      onCrestUpdated?.(nextMode);
    },
  });
  if (mode === 'real') {
    onCrestUpdated?.('real');
  }

  tex.needsUpdate = true;
  return tex;
}

/**
 * Extracts a clean short club display name for curva banners, skipping numeric prefixes
 * and generic club type tokens (e.g. "1. FC Lok Stendal" -> "LOK STENDAL", "SC Bochum 1848" -> "BOCHUM").
 */
function getShortCurvaName(clubName: string): string {
  const skipTokens = new Set([
    'FC', 'SV', 'SC', 'VFB', 'VFL', 'TSV', 'FSV', 'SG', 'SPVGG', 'BSG', 'TSG',
    'AC', 'AS', 'SS', 'US', 'CD', 'UD', 'CF', 'CA', 'SK', 'FK', 'RB', 'BSC', 'ESV',
  ]);
  const tokens = (clubName || 'CURVA')
    .trim()
    .split(/\s+/)
    .filter((tok) => {
      const clean = tok.replace(/[^A-Za-z0-9ÄÖÜäöüß]/g, '').toUpperCase();
      if (!clean) return false;
      if (/^\d+$/.test(clean)) return false;
      return !skipTokens.has(clean);
    });
  if (tokens.length === 0) return (clubName || 'CURVA').toUpperCase().slice(0, 14);
  const first = tokens[0];
  if (tokens.length >= 2 && first.length <= 4 && (first.length + tokens[1].length + 1) <= 14) {
    return `${first} ${tokens[1]}`.toUpperCase();
  }
  return first.toUpperCase().slice(0, 14);
}

/**
 * Generates a shared 256x192 European Ultras Two-Stick Banner ("Doppelhalter") texture.
 * Displays the club's real crest when `isModActive` is true, and its exact default club logo when OFF.
 */
function createTwoStickBannerTexture(
  club: Club,
  primaryHex: string,
  secondaryHex: string,
  variant: 'stripes' | 'checks',
  maxAnisotropy: number,
  isDisposed: () => boolean,
  isModActive: boolean = false,
  onCrestUpdated?: (mode: 'real' | 'default') => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }
  const pri = safeHex(primaryHex, '#1D4ED8');
  const sec = safeHex(secondaryHex, '#F8FAFC');
  const altSec = sec.toLowerCase() === pri.toLowerCase() ? '#F8FAFC' : sec;

  if (variant === 'stripes') {
    // Clean bold tri-band club banner with subtle dark Ultras footer
    ctx.fillStyle = pri;
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = altSec;
    ctx.fillRect(0, 0, 38, 192);
    ctx.fillRect(218, 0, 38, 192);

    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(0, 158, 256, 34);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 16px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ULTRAS FIRST', 128, 175);
  } else {
    // Clean 4-quadrant European terrace banner (bold, calm, legible from any zoom!)
    ctx.fillStyle = pri;
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillRect(128, 96, 128, 96);
    ctx.fillStyle = altSec;
    ctx.fillRect(128, 0, 128, 96);
    ctx.fillRect(0, 96, 128, 96);

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(0, 158, 256, 34);
    ctx.fillStyle = '#FACC15';
    ctx.font = '900 15px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getShortCurvaName(club.name), 128, 175);
  }

  // Crisp subtle white stitched edge
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, 251, 187);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const mode = paintClubCrestOnCanvasSlots({
    club,
    isModActive,
    ctx,
    slots: [{ cx: 128, cy: 80, radius: 52 }],
    primaryOverride: pri,
    isDisposed,
    onUpdated: (nextMode) => {
      tex.needsUpdate = true;
      onCrestUpdated?.(nextMode);
    },
  });
  if (mode === 'real') {
    onCrestUpdated?.('real');
  }

  tex.needsUpdate = true;
  return tex;
}

function getAwayBannerContrastColors(awayHex: string): {
  primary: string;
  secondary: string;
  text: string;
} {
  const primary = safeHex(awayHex, '#DC2626');
  const text = getLogoTextColor(primary);
  const secondary = text === '#000000' ? '#0F172A' : '#F8FAFC';
  return { primary, secondary, text };
}

function paintAwayFlagCanvas(
  canvas: HTMLCanvasElement,
  awayHex: string,
  awayClub: CrestClubLike | null | undefined,
  isModActive: boolean,
  tex: THREE.CanvasTexture,
  isDisposed: () => boolean,
  onCrestUpdated?: (mode: 'real' | 'default') => void
): 'real' | 'default' {
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'default';
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (!awayClub) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.76);
    ctx.lineTo(w * 0.74, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.24);
    ctx.lineTo(w * 0.26, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(w * 0.53, h * 0.5, h * 0.23, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.4)';
    ctx.lineWidth = 4;
    ctx.stroke();
    tex.needsUpdate = true;
    return 'default';
  }

  const { primary, secondary } = getAwayBannerContrastColors(awayHex);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.74);
  ctx.lineTo(w * 0.75, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h * 0.26);
  ctx.lineTo(w * 0.25, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.22)';
  ctx.lineWidth = 4;
  ctx.stroke();

  const foldGrad = ctx.createLinearGradient(0, 0, w, 0);
  foldGrad.addColorStop(0, 'rgba(0,0,0,0.14)');
  foldGrad.addColorStop(0.35, 'rgba(255,255,255,0.08)');
  foldGrad.addColorStop(0.7, 'rgba(0,0,0,0.08)');
  foldGrad.addColorStop(1, 'rgba(255,255,255,0.05)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, w, h);

  const mode = paintClubCrestOnCanvasSlots({
    club: awayClub,
    isModActive,
    ctx,
    slots: [{ cx: Math.round(w * 0.52), cy: Math.round(h * 0.5), radius: Math.round(h * 0.32) }],
    primaryOverride: primary,
    isDisposed,
    onUpdated: (nextMode) => {
      tex.needsUpdate = true;
      onCrestUpdated?.(nextMode);
    },
  });
  tex.needsUpdate = true;
  if (mode === 'real') onCrestUpdated?.('real');
  return mode;
}

/**
 * Generates a shared away-sector waving flag texture (repainted in-place with the visiting club's
 * real or default club logo in updateAwayTeamColors without GPU texture reallocation).
 */
function createAwayFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  paintAwayFlagCanvas(canvas, '#DC2626', null, false, tex, () => false);
  return tex;
}

function paintAwayBannerCanvas(
  canvas: HTMLCanvasElement,
  awayHex: string,
  awayClub: CrestClubLike | null | undefined,
  isModActive: boolean,
  tex: THREE.CanvasTexture,
  isDisposed: () => boolean,
  onCrestUpdated?: (mode: 'real' | 'default') => void
): 'real' | 'default' {
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'default';
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (!awayClub) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);

    ctx.fillStyle = 'rgba(15,23,42,0.14)';
    for (let x = -40; x < w + 28; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, h - 14);
      ctx.lineTo(x + 24, 14);
      ctx.lineTo(x + 42, 14);
      ctx.lineTo(x + 18, h - 14);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(0, 14, w, 4);
    ctx.fillRect(0, h - 18, w, 4);

    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath();
    ctx.moveTo(w / 2, 22);
    ctx.lineTo(w / 2 + 26, h / 2);
    ctx.lineTo(w / 2, h - 22);
    ctx.lineTo(w / 2 - 26, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    tex.needsUpdate = true;
    return 'default';
  }

  const { primary, secondary, text } = getAwayBannerContrastColors(awayHex);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);
  ctx.fillRect(98, 16, 5, h - 32);
  ctx.fillRect(w - 103, 16, 5, h - 32);

  const label = `${getShortCurvaName(awayClub.name || 'AWAY')} AWAY`.slice(0, 22);
  const fontSize = label.length > 18 ? 24 : 30;
  ctx.fillStyle = text;
  ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2 + 1, 298);

  const mode = paintClubCrestOnCanvasSlots({
    club: awayClub,
    isModActive,
    ctx,
    slots: [
      { cx: 52, cy: 48, radius: 33 },
      { cx: w - 52, cy: 48, radius: 33 },
    ],
    primaryOverride: primary,
    isDisposed,
    onUpdated: (nextMode) => {
      tex.needsUpdate = true;
      onCrestUpdated?.(nextMode);
    },
  });
  tex.needsUpdate = true;
  if (mode === 'real') onCrestUpdated?.('real');
  return mode;
}

/**
 * Generates a crisp horizontal away-sector front-rail banner texture
 * (repainted in-place with visiting club crests in updateAwayTeamColors without texture rebuilds).
 */
function createAwayBannerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  paintAwayBannerCanvas(canvas, '#DC2626', null, false, tex, () => false);
  return tex;
}

function paintAwayTwoStickCanvas(
  canvas: HTMLCanvasElement,
  awayHex: string,
  awayClub: CrestClubLike | null | undefined,
  isModActive: boolean,
  tex: THREE.CanvasTexture,
  isDisposed: () => boolean,
  onCrestUpdated?: (mode: 'real' | 'default') => void
): 'real' | 'default' {
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'default';
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (!awayClub) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    ctx.fillRect(0, 0, 36, h);
    ctx.fillRect(w - 36, 0, 36, h);
    ctx.fillStyle = 'rgba(15,23,42,0.58)';
    ctx.fillRect(0, h - 36, w, 36);

    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, w - 5, h - 5);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.moveTo(w / 2, 26);
    ctx.lineTo(w / 2 + 46, 76);
    ctx.lineTo(w / 2, 128);
    ctx.lineTo(w / 2 - 46, 76);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.42)';
    ctx.lineWidth = 4;
    ctx.stroke();
    tex.needsUpdate = true;
    return 'default';
  }

  const { primary, secondary } = getAwayBannerContrastColors(awayHex);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, 36, h);
  ctx.fillRect(w - 36, 0, 36, h);

  ctx.fillStyle = 'rgba(15,23,42,0.86)';
  ctx.fillRect(0, h - 34, w, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 15px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(getShortCurvaName(awayClub.name || 'AWAY'), w / 2, h - 17, w - 24);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, w - 5, h - 5);

  const mode = paintClubCrestOnCanvasSlots({
    club: awayClub,
    isModActive,
    ctx,
    slots: [{ cx: Math.round(w / 2), cy: 78, radius: 50 }],
    primaryOverride: primary,
    isDisposed,
    onUpdated: (nextMode) => {
      tex.needsUpdate = true;
      onCrestUpdated?.(nextMode);
    },
  });
  tex.needsUpdate = true;
  if (mode === 'real') onCrestUpdated?.('real');
  return mode;
}

/**
 * Generates an Away Curva Two-Stick Banner ("Doppelhalter") texture
 * (repainted in-place with visiting club crests in updateAwayTeamColors without texture rebuilds).
 */
function createAwayTwoStickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  paintAwayTwoStickCanvas(canvas, '#DC2626', null, false, tex, () => false);
  return tex;
}

function createEtfeDiamondTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.5, 1.2);
    return tex;
  }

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

function createRegionalFacadeTexture(
  facadeStyle: RegionalFacadeStyle,
  baseHex: string,
  accentHex: string
): THREE.CanvasTexture | null {
  const texturedStyles = new Set<RegionalFacadeStyle>([
    'timber_pavilion',
    'terracotta_arcade',
    'corrugated_steel',
    'brutalist_ribs',
    'whitewashed_stucco',
    'calabash_ceramic',
    'bamboo_louver',
    'mosaic_concrete',
    'victorian_red_brick',
  ]);
  if (!texturedStyles.has(facadeStyle)) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (facadeStyle === 'timber_pavilion') {
    for (let x = 0; x < canvas.width; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? 'rgba(42,22,8,0.16)' : 'rgba(255,235,205,0.08)';
      ctx.fillRect(x, 0, 14, canvas.height);
      ctx.fillStyle = 'rgba(30,15,5,0.28)';
      ctx.fillRect(x + 14, 0, 2, canvas.height);
    }
    ctx.fillStyle = 'rgba(55,32,14,0.38)';
    ctx.fillRect(0, 24, canvas.width, 10);
    ctx.fillRect(0, 128, canvas.width, 12);
    ctx.fillRect(0, 218, canvas.width, 12);
  } else if (facadeStyle === 'bamboo_louver') {
    for (let y = 0; y < canvas.height; y += 36) {
      ctx.fillStyle = y % 72 === 0 ? 'rgba(255,244,220,0.14)' : 'rgba(50,30,10,0.14)';
      ctx.fillRect(0, y, canvas.width, 32);
      ctx.fillStyle = 'rgba(35,22,12,0.34)';
      ctx.fillRect(0, y + 32, canvas.width, 4);
    }
    for (let x = 0; x < canvas.width; x += 10) {
      ctx.fillStyle = 'rgba(40,24,10,0.22)';
      ctx.fillRect(x, 0, 2, canvas.height);
    }
  } else if (facadeStyle === 'terracotta_arcade') {
    const bayW = 64;
    for (let x = 0; x < canvas.width; x += bayW) {
      ctx.fillStyle = 'rgba(58,28,16,0.34)';
      ctx.beginPath();
      ctx.arc(x + bayW * 0.5, 118, bayW * 0.32, Math.PI, 0, false);
      ctx.lineTo(x + bayW * 0.82, 232);
      ctx.lineTo(x + bayW * 0.18, 232);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,220,0.48)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,245,232,0.38)';
    ctx.fillRect(0, 18, canvas.width, 14);
  } else if (facadeStyle === 'corrugated_steel') {
    for (let x = 0; x < canvas.width; x += 12) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, 0, 5, canvas.height);
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.fillRect(x + 6, 0, 5, canvas.height);
    }
    ctx.fillStyle = 'rgba(15,23,42,0.25)';
    ctx.fillRect(0, 84, canvas.width, 6);
    ctx.fillRect(0, 172, canvas.width, 6);
  } else if (facadeStyle === 'brutalist_ribs') {
    for (let x = 0; x < canvas.width; x += 32) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, 0, 10, canvas.height);
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.fillRect(x + 10, 0, 8, canvas.height);
    }
    ctx.fillStyle = 'rgba(15,23,42,0.18)';
    for (let y = 42; y < canvas.height; y += 64) {
      ctx.fillRect(0, y, canvas.width, 4);
    }
  } else if (facadeStyle === 'whitewashed_stucco') {
    ctx.fillStyle = 'rgba(180,145,105,0.22)';
    ctx.fillRect(0, 0, canvas.width, 26);
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, 26, canvas.width, 10);
    ctx.globalAlpha = 1;
    for (let x = 16; x < canvas.width; x += 64) {
      ctx.fillStyle = 'rgba(71,52,38,0.24)';
      ctx.fillRect(x, 82, 24, 52);
      ctx.fillRect(x, 166, 24, 52);
    }
  } else if (facadeStyle === 'calabash_ceramic') {
    const palette = ['#C26D32', '#D98A42', '#9E4B23', '#E4B169', '#7E3519', '#B9642D'];
    const tileW = 32;
    const tileH = 24;
    for (let row = 0; row < Math.ceil(canvas.height / tileH); row++) {
      const offset = (row % 2) * (tileW * 0.5);
      for (let col = -1; col < Math.ceil(canvas.width / tileW) + 1; col++) {
        const idx = Math.abs(row * 7 + col * 13) % palette.length;
        ctx.fillStyle = palette[idx];
        ctx.fillRect(col * tileW + offset, row * tileH, tileW - 2, tileH - 2);
      }
    }
    ctx.fillStyle = 'rgba(42,20,10,0.42)';
    ctx.fillRect(0, 114, canvas.width, 12);
  } else if (facadeStyle === 'mosaic_concrete') {
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.58;
    ctx.fillRect(0, 36, canvas.width, 32);
    ctx.fillRect(0, 156, canvas.width, 24);
    ctx.globalAlpha = 1;
    for (let x = 0; x < canvas.width; x += 48) {
      ctx.fillStyle = 'rgba(15,23,42,0.16)';
      ctx.fillRect(x, 0, 5, canvas.height);
    }
  } else if (facadeStyle === 'victorian_red_brick') {
    const bw = 28;
    const bh = 14;
    for (let row = 0; row < Math.ceil(canvas.height / bh); row++) {
      const shift = (row % 2) * (bw * 0.5);
      for (let col = -1; col < Math.ceil(canvas.width / bw) + 1; col++) {
        ctx.fillStyle = (row + col) % 3 === 0 ? '#8C3326' : '#A64234';
        ctx.fillRect(col * bw + shift, row * bh, bw - 2, bh - 2);
      }
    }
    ctx.fillStyle = '#E5DDD0';
    ctx.fillRect(0, 16, canvas.width, 12);
    ctx.fillRect(0, 126, canvas.width, 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

function createJumbotronSurface(
  width = 512,
  height = 256,
  anisotropy = 1
): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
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
  },
  panoramic = false
) {
  if (!ctx) return;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  if (params.emptyBowl) {
    // Powered-off matte dark LED display panel in non-matchday empty-bowl Venue mode
    ctx.fillStyle = '#090D14';
    ctx.fillRect(0, 0, w, h);

    // Subtle unlit LED cabinet tile grid
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
    ctx.lineWidth = 1;
    const stepX = panoramic ? 48 : 32;
    const stepY = panoramic ? 32 : 32;
    for (let x = stepX; x < w; x += stepX) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = stepY; y < h; y += stepY) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Soft subtle glass glare diagonal across unpowered display
    const sheen = ctx.createLinearGradient(0, 0, w * 0.65, h);
    sheen.addColorStop(0, 'rgba(148, 163, 184, 0.08)');
    sheen.addColorStop(0.45, 'rgba(148, 163, 184, 0.02)');
    sheen.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    // Crisp recessed outer bezel shadow
    ctx.strokeStyle = '#05070B';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    texture.needsUpdate = true;
    return;
  }

  ctx.fillStyle = '#0B1220';
  ctx.fillRect(0, 0, w, h);

  const bannerH = panoramic ? 38 : Math.round(h * 0.21);
  ctx.fillStyle = params.isGoal ? '#10B981' : params.isLive ? '#059669' : '#1E293B';
  ctx.fillRect(0, 0, w, bannerH);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = panoramic
    ? '900 22px Inter, system-ui, sans-serif'
    : '900 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    params.isGoal
      ? 'GOOOAL!'
      : params.isLive
      ? '● LIVE MATCH'
      : 'MATCHDAY',
    w / 2,
    bannerH / 2 + 1
  );

  if (panoramic) {
    // Dedicated single-row wide panoramic LED wall layout (zero aspect-ratio stretching!)
    const barY = bannerH + 14;
    const barH = h - bannerH - 28;
    const barW = 16;
    ctx.fillStyle = safeHex(params.homeColor, '#1D4ED8');
    ctx.fillRect(20, barY, barW, barH);
    ctx.fillStyle = safeHex(params.awayColor, '#DC2626');
    ctx.fillRect(w - 20 - barW, barY, barW, barH);

    const midY = bannerH + (h - bannerH) * 0.52;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '900 44px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(params.homeShort.slice(0, 5).toUpperCase(), 54, midY);
    ctx.textAlign = 'right';
    ctx.fillText(params.awayShort.slice(0, 5).toUpperCase(), w - 54, midY);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 84px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${params.userGoals} - ${params.oppGoals}`, w / 2, midY + 4);
  } else {
    // Crisp 2:1 HD jumbotron layout (512×256)
    const barTop = bannerH + 20;
    const barH = h - barTop - 26;
    ctx.fillStyle = safeHex(params.homeColor, '#1D4ED8');
    ctx.fillRect(22, barTop, 16, barH);
    ctx.fillStyle = safeHex(params.awayColor, '#DC2626');
    ctx.fillRect(w - 38, barTop, 16, barH);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '800 34px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(params.homeShort.slice(0, 4).toUpperCase(), 52, barTop + 38);
    ctx.textAlign = 'right';
    ctx.fillText(params.awayShort.slice(0, 4).toUpperCase(), w - 52, barTop + 38);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 90px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${params.userGoals} - ${params.oppGoals}`, w / 2, barTop + barH * 0.68);
  }

  texture.needsUpdate = true;
}

function createGoalNetTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cells = 4;
    const step = size / cells;

    // Subtle soft shadow behind twine for contrast against both bright sun and dark stands
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.30)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = 0; i <= cells; i++) {
      const p = i * step;
      ctx.moveTo(p + 1.5, 0);
      ctx.lineTo(p + 1.5, size);
      ctx.moveTo(0, p + 1.5);
      ctx.lineTo(size, p + 1.5);
    }
    ctx.stroke();

    // Crisp woven white nylon stadium twine
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    for (let i = 0; i <= cells; i++) {
      const p = i * step;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
    }
    ctx.stroke();

    // Subtle knotted mesh intersections
    ctx.fillStyle = 'rgba(248, 250, 252, 0.98)';
    for (let r = 0; r <= cells; r++) {
      for (let c = 0; c <= cells; c++) {
        ctx.beginPath();
        ctx.arc(c * step, r * step, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function buildGoalAssembly(
  matPost: THREE.Material,
  matStanchion: THREE.Material,
  matNet: THREE.Material,
  xSign: -1 | 1,
  pitchHalfX: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): { group: THREE.Group; netBox: THREE.Mesh } {
  const g = new THREE.Group();
  const goalW = 3.55;
  const goalH = 1.56;
  const topD = 0.94;
  const bottomD = 1.48;
  const postR = 0.064;
  const stanchionR = 0.032;
  const halfW = goalW * 0.5;

  // Smooth cylindrical aluminum goalposts, crossbar & welded top corner knuckles
  const postGeo = trackGeo(new THREE.CylinderGeometry(postR, postR, goalH, 12));
  const barGeo = trackGeo(new THREE.CylinderGeometry(postR, postR, goalW, 12));
  const cornerGeo = trackGeo(new THREE.SphereGeometry(postR * 1.06, 10, 8));

  const leftPost = new THREE.Mesh(postGeo, matPost);
  leftPost.position.set(0, goalH / 2, -halfW);
  const rightPost = new THREE.Mesh(postGeo, matPost);
  rightPost.position.set(0, goalH / 2, halfW);
  const crossbar = new THREE.Mesh(barGeo, matPost);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(0, goalH, 0);

  const leftCorner = new THREE.Mesh(cornerGeo, matPost);
  leftCorner.position.set(0, goalH, -halfW);
  const rightCorner = new THREE.Mesh(cornerGeo, matPost);
  rightCorner.position.set(0, goalH, halfW);

  // Authentic pro-stadium rear stanchions, roof support arms, sloped back stays & ground anchor frame
  const roofArmGeo = trackGeo(new THREE.CylinderGeometry(stanchionR, stanchionR, topD, 8));
  const groundSideGeo = trackGeo(new THREE.CylinderGeometry(stanchionR, stanchionR, bottomD, 8));
  const backGroundBarGeo = trackGeo(new THREE.CylinderGeometry(stanchionR, stanchionR, goalW, 8));
  const backTopBarGeo = trackGeo(new THREE.CylinderGeometry(stanchionR * 0.85, stanchionR * 0.85, goalW, 8));

  const strutMeshes: THREE.Mesh[] = [];
  for (const zSide of [-1, 1] as const) {
    const zPos = zSide * halfW;
    // Top roof bracket arm
    const roofArm = new THREE.Mesh(roofArmGeo, matStanchion);
    roofArm.rotation.z = Math.PI / 2;
    roofArm.position.set(xSign * (topD * 0.5), goalH - 0.02, zPos);
    strutMeshes.push(roofArm);

    // Bottom side ground bar
    const groundSide = new THREE.Mesh(groundSideGeo, matStanchion);
    groundSide.rotation.z = Math.PI / 2;
    groundSide.position.set(xSign * (bottomD * 0.5), 0.025, zPos);
    strutMeshes.push(groundSide);

    // Sloped rear stay from top stanchion corner down to rear ground corner
    const rearStay = createStrutBetween(
      new THREE.Vector3(xSign * topD, goalH - 0.02, zPos),
      new THREE.Vector3(xSign * bottomD, 0.025, zPos),
      stanchionR,
      matStanchion
    );
    trackGeo(rearStay.geometry);
    strutMeshes.push(rearStay);

    // Outer stadium tension pole behind back corners (clean European top-flight look)
    const tensionPole = createStrutBetween(
      new THREE.Vector3(xSign * (bottomD + 0.24), 0.0, zPos * 1.03),
      new THREE.Vector3(xSign * (topD + 0.14), goalH + 0.14, zPos * 1.03),
      stanchionR * 0.72,
      matStanchion
    );
    trackGeo(tensionPole.geometry);
    strutMeshes.push(tensionPole);
  }

  // Rear bottom & top horizontal net tension bars
  const backGroundBar = new THREE.Mesh(backGroundBarGeo, matStanchion);
  backGroundBar.rotation.x = Math.PI / 2;
  backGroundBar.position.set(xSign * bottomD, 0.025, 0);
  const backTopBar = new THREE.Mesh(backTopBarGeo, matStanchion);
  backTopBar.rotation.x = Math.PI / 2;
  backTopBar.position.set(xSign * topD, goalH - 0.02, 0);
  strutMeshes.push(backGroundBar, backTopBar);

  // Open-front 4-panel tapered woven goal net BufferGeometry (Back + Roof + Left/Right Sides)
  const netBuffers = buildGoalNetGeometryBuffers(
    goalW - 0.05,
    goalH - 0.02,
    topD,
    bottomD,
    xSign
  );
  const netGeo = trackGeo(new THREE.BufferGeometry());
  netGeo.setAttribute('position', new THREE.BufferAttribute(netBuffers.positions, 3));
  netGeo.setAttribute('uv', new THREE.BufferAttribute(netBuffers.uvs, 2));
  netGeo.setIndex(new THREE.BufferAttribute(netBuffers.indices, 1));
  netGeo.computeVertexNormals();

  const netBox = new THREE.Mesh(netGeo, matNet);
  netBox.renderOrder = 3;
  netBox.userData = {
    basePositions: netBuffers.basePositions,
    pinWeights: netBuffers.pinWeights,
    xSign,
    isDirty: false,
  };

  g.add(leftPost, rightPost, crossbar, leftCorner, rightCorner, ...strutMeshes, netBox);
  g.position.set(xSign * pitchHalfX, 0.02, 0);
  return { group: g, netBox };
}

/**
 * Compact hinged/folded goal frame laid neatly behind each goal line when the stadium
 * is in non-matchday empty-bowl maintenance mode (only lawn mower active).
 */
function buildFoldedGoalAssembly(
  matPost: THREE.Material,
  matStanchion: THREE.Material,
  matNet: THREE.Material,
  xSign: -1 | 1,
  pitchHalfX: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const goalW = 3.55;
  const goalH = 1.56;
  const postR = 0.062;
  const stanchionR = 0.03;
  const halfW = goalW * 0.5;
  const layY = postR + 0.035;

  // Main goal frame folded flat backward onto the goal-apron behind the goal line
  const postGeo = trackGeo(new THREE.CylinderGeometry(postR, postR, goalH, 10));
  const barGeo = trackGeo(new THREE.CylinderGeometry(postR, postR, goalW, 10));
  const cornerGeo = trackGeo(new THREE.SphereGeometry(postR * 1.05, 8, 6));

  for (const zSide of [-1, 1] as const) {
    const post = new THREE.Mesh(postGeo, matPost);
    post.rotation.z = Math.PI / 2;
    post.position.set(xSign * (goalH * 0.5 + 0.08), layY, zSide * halfW);
    g.add(post);

    const corner = new THREE.Mesh(cornerGeo, matPost);
    corner.position.set(xSign * (goalH + 0.08), layY, zSide * halfW);
    g.add(corner);

    // Collapsed rear support arm folded parallel along the frame
    const arm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(stanchionR, stanchionR, 1.32, 6)),
      matStanchion
    );
    arm.rotation.z = Math.PI / 2;
    arm.position.set(xSign * 0.78, layY + 0.075, zSide * (halfW - 0.08));
    g.add(arm);
  }

  // Folded crossbar resting flat behind the goal line
  const crossbar = new THREE.Mesh(barGeo, matPost);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(xSign * (goalH + 0.08), layY, 0);
  g.add(crossbar);

  // Rear ground bar tucked beneath the folded frame
  const groundBar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(stanchionR, stanchionR, goalW - 0.06, 6)),
    matStanchion
  );
  groundBar.rotation.x = Math.PI / 2;
  groundBar.position.set(xSign * 0.14, 0.032, 0);
  g.add(groundBar);

  // Neatly gathered/draped white goal net folded inside the collapsed frame
  const netBundle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 0.11, goalW - 0.24)),
    matNet
  );
  netBundle.position.set(xSign * 0.88, 0.095, 0);
  netBundle.renderOrder = 3;
  g.add(netBundle);

  g.position.set(xSign * pitchHalfX, 0.02, 0);
  return g;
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

function addInkOutline(
  mesh: THREE.Mesh,
  outlineMat: THREE.MeshBasicMaterial,
  scale: number = RETRO_PLAYER_STYLE.outlineScale
): THREE.Mesh {
  const hull = new THREE.Mesh(mesh.geometry, outlineMat);
  hull.scale.setScalar(scale);
  mesh.add(hull);
  return mesh;
}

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
  sharedGeos: SharedPlayerGeos,
  shadowMat: THREE.MeshBasicMaterial,
  groundRingOuterMat: THREE.MeshBasicMaterial,
  groundRingInnerMat: THREE.MeshBasicMaterial,
  hairMat: THREE.MeshToonMaterial,
  bootMat: THREE.MeshToonMaterial,
  bootSoleMat: THREE.MeshToonMaterial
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
  const sleeveMat =
    side === 'home' && !isGk
      ? trackMat(new THREE.MeshToonMaterial({ color: jerseyCol, gradientMap: toonGrad }))
      : jerseyMat;
  const shortsMat = trackMat(
    new THREE.MeshToonMaterial({ color: shortsCol, gradientMap: toonGrad })
  );
  const skinMat = trackMat(
    new THREE.MeshToonMaterial({ color: skinHex, gradientMap: toonGrad })
  );
  // Bright white default socks match retro pixel-action look until team kit sync overrides
  const sockMat =
    side === 'referee'
      ? shortsMat
      : trackMat(new THREE.MeshToonMaterial({ color: RETRO_PLAYER_STYLE.defaultSockColor, gradientMap: toonGrad }));
  const trimCol =
    side === 'referee'
      ? '#0F172A'
      : isGk
      ? '#FFFFFF'
      : side === 'home'
      ? homeSecondary === homePrimary
        ? '#F4F1EA'
        : homeSecondary
      : awaySecondary === awayPrimary
      ? '#F4F1EA'
      : awaySecondary;
  const trimMat = trackMat(
    new THREE.MeshToonMaterial({ color: trimCol, gradientMap: toonGrad })
  );
  const gloveMat = isGk
    ? trackMat(
        new THREE.MeshToonMaterial({
          color: side === 'home' ? '#F8FAFC' : '#FEF08A',
          gradientMap: toonGrad,
        })
      )
    : skinMat;

  // Ground contact shadow + slim readability ring (keeps navy boots + white sole highlight visible)
  const shadow = new THREE.Mesh(sharedGeos.shadow, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.038;

  const groundRingOuter = new THREE.Mesh(sharedGeos.groundRingOuter, groundRingOuterMat);
  groundRingOuter.rotation.x = -Math.PI / 2;
  groundRingOuter.position.y = 0.041;

  const groundRingInner = new THREE.Mesh(sharedGeos.groundRingInner, groundRingInnerMat);
  groundRingInner.rotation.x = -Math.PI / 2;
  groundRingInner.position.y = 0.043;

  // Two-Segment Articulated Retro Blocky Legs (shorts -> exposed skin knee -> white sock + cuff -> navy boot + sole)
  const buildLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.36, 0);
    const thigh = addInkOutline(new THREE.Mesh(sharedGeos.thighCuff, shortsMat), sharedGeos.inkOutlineMat, 1.12);
    thigh.position.y = -0.05;
    const thighSkin = addInkOutline(new THREE.Mesh(sharedGeos.kneeJoint, skinMat), sharedGeos.inkOutlineMat, 1.10);
    thighSkin.position.y = -0.128;
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.175, 0);
    const sockTop = new THREE.Mesh(sharedGeos.sockCuff, trimMat);
    sockTop.position.y = 0.008;
    const shin = addInkOutline(new THREE.Mesh(sharedGeos.shin, sockMat), sharedGeos.inkOutlineMat, 1.12);
    shin.position.y = -0.072;
    const boot = addInkOutline(new THREE.Mesh(sharedGeos.boot, bootMat), sharedGeos.inkOutlineMat, 1.11);
    boot.position.set(0, -0.148, 0.04);
    const bootSole = new THREE.Mesh(sharedGeos.bootSole, bootSoleMat);
    bootSole.position.set(0, -0.184, 0.04);
    kneePivot.add(sockTop, shin, boot, bootSole);
    legPivot.add(thigh, thighSkin, kneePivot);
    return { legPivot, kneePivot };
  };
  const { legPivot: leftLegPivot, kneePivot: leftKneePivot } = buildLeg(-0.102);
  const { legPivot: rightLegPivot, kneePivot: rightKneePivot } = buildLeg(0.102);

  // Boxy Retro Shorts & Flat-Faced Jersey Torso
  const shorts = addInkOutline(new THREE.Mesh(sharedGeos.shorts, shortsMat), sharedGeos.inkOutlineMat, 1.09);
  shorts.position.y = 0.43;

  const waistBand = new THREE.Mesh(sharedGeos.waistBand, trimMat);
  waistBand.position.y = 0.525;

  const torso = addInkOutline(new THREE.Mesh(sharedGeos.torso, jerseyMat), sharedGeos.inkOutlineMat, 1.09);
  torso.position.y = 0.72;

  const collar = new THREE.Mesh(sharedGeos.collar, trimMat);
  collar.position.set(0, 0.922, 0.012);

  const neck = addInkOutline(new THREE.Mesh(sharedGeos.neck, skinMat), sharedGeos.inkOutlineMat, 1.08);
  neck.position.y = 0.955;

  // Articulated Blocky Arms (short sleeve + contrast cuff + skin forearm + square hand / oversized GK glove)
  const buildArm = (xOff: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOff, 0.885, 0);
    const shoulder = addInkOutline(new THREE.Mesh(sharedGeos.shoulderCap, sleeveMat), sharedGeos.inkOutlineMat, 1.11);
    const sleeveUpper = addInkOutline(new THREE.Mesh(sharedGeos.sleeveUpper, sleeveMat), sharedGeos.inkOutlineMat, 1.11);
    sleeveUpper.position.y = -0.064;
    const sleeveCuff = new THREE.Mesh(sharedGeos.sleeveCuff, trimMat);
    sleeveCuff.position.y = -0.118;
    const forearm = addInkOutline(new THREE.Mesh(sharedGeos.forearm, isGk ? sleeveMat : skinMat), sharedGeos.inkOutlineMat, 1.11);
    forearm.position.y = -0.195;
    const hand = addInkOutline(new THREE.Mesh(sharedGeos.hand, gloveMat), sharedGeos.inkOutlineMat, 1.12);
    hand.position.y = -0.285;
    if (isGk) {
      hand.scale.set(1.42, 1.48, 1.12);
    }
    armPivot.add(shoulder, sleeveUpper, sleeveCuff, forearm, hand);
    return armPivot;
  };
  const leftArmPivot = buildArm(-0.258);
  const rightArmPivot = buildArm(0.258);

  // Oversized Blocky Head + Wide Stepped Curly Hair Crown + Back Nape + Brow Fringe + Pixel Eyes
  const head = addInkOutline(new THREE.Mesh(sharedGeos.head, skinMat), sharedGeos.inkOutlineMat, 1.09);
  head.position.y = 1.10;

  const hairCrown = addInkOutline(new THREE.Mesh(sharedGeos.hair, hairMat), sharedGeos.inkOutlineMat, 1.09);
  hairCrown.position.set(0, 1.246, -0.014);

  const hairBack = addInkOutline(new THREE.Mesh(sharedGeos.hairBack, hairMat), sharedGeos.inkOutlineMat, 1.09);
  hairBack.position.set(0, 1.125, -0.118);

  const hairFringe = new THREE.Mesh(sharedGeos.hairFringe, hairMat);
  hairFringe.position.set(0, 1.205, 0.128);

  const leftEye = new THREE.Mesh(sharedGeos.eye, sharedGeos.eyeMat);
  leftEye.position.set(-0.068, 1.10, 0.152);
  const rightEye = new THREE.Mesh(sharedGeos.eye, sharedGeos.eyeMat);
  rightEye.position.set(0.068, 1.10, 0.152);

  bodyPivot.add(
    leftLegPivot,
    rightLegPivot,
    shorts,
    waistBand,
    torso,
    collar,
    neck,
    leftArmPivot,
    rightArmPivot,
    head,
    hairCrown,
    hairBack,
    hairFringe,
    leftEye,
    rightEye
  );
  group.add(shadow, groundRingOuter, groundRingInner, bodyPivot);

  return {
    group,
    bodyPivot,
    torso,
    shorts,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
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
    sleeveMat,
    shortsMat,
    sockMat,
  };
}

const PIXEL_PLAYER_SPRITE_WORLD_SIZE = 1.44;
const PIXEL_PLAYER_SPRITE_BASE_Y = 0.03 + PIXEL_PLAYER_SPRITE_WORLD_SIZE * 0.48;

function attachPixelPlayerSprite(
  actor: Player3DHandle | TouchlineActor3DHandle,
  palette: PixelPlayerPalette,
  spriteGeo: THREE.PlaneGeometry,
  pixelCache: PixelPlayerTextureCache,
  trackMat: <T extends THREE.Material>(m: T) => T,
  hideExtras?: THREE.Object3D[],
  ambientTintHex = '#F4EFE4',
  collectMats?: THREE.MeshBasicMaterial[]
): void {
  const tex = pixelCache.getTexture('front', 'idle', palette);
  const mat = trackMat(
    new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(ambientTintHex),
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: true,
      fog: true,
    })
  );
  if (collectMats) collectMats.push(mat);
  const mesh = new THREE.Mesh(spriteGeo, mat);
  mesh.position.set(0, PIXEL_PLAYER_SPRITE_BASE_Y, 0);
  mesh.rotation.order = 'YXZ';
  mesh.renderOrder = 3;
  // Hide the old blocky Minecraft rig while keeping all pivot handles intact for tests/APIs
  actor.bodyPivot.visible = false;
  if (hideExtras) {
    for (const ex of hideExtras) ex.visible = false;
  }
  actor.group.add(mesh);
  actor.pixelSpriteMesh = mesh;
  actor.pixelSpriteMat = mat;
  actor.pixelPalette = { ...palette };
  actor.pixelLastKey = '';
}

function createCheckeredFlagTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#F97316';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillRect(32, 32, 32, 32);
    ctx.strokeStyle = 'rgba(15,23,42,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 62, 62);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function createLedSubBoardTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 122, 58);
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#EF4444';
    ctx.fillText('11', 36, 34);
    ctx.fillStyle = '#22C55E';
    ctx.fillText('17', 92, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type SharedPlayerGeos = {
  shadow: THREE.CircleGeometry;
  groundRingOuter: THREE.RingGeometry;
  groundRingInner: THREE.RingGeometry;
  thighCuff: THREE.BoxGeometry;
  kneeJoint: THREE.BoxGeometry;
  shin: THREE.BoxGeometry;
  sockCuff: THREE.BoxGeometry;
  boot: THREE.BoxGeometry;
  bootSole: THREE.BoxGeometry;
  shorts: THREE.BoxGeometry;
  waistBand: THREE.BoxGeometry;
  torso: THREE.BoxGeometry;
  collar: THREE.BoxGeometry;
  neck: THREE.BoxGeometry;
  shoulderCap: THREE.BoxGeometry;
  sleeveUpper: THREE.BoxGeometry;
  sleeveCuff: THREE.BoxGeometry;
  forearm: THREE.BoxGeometry;
  hand: THREE.BoxGeometry;
  arm: THREE.BoxGeometry;
  head: THREE.BoxGeometry;
  hair: THREE.BoxGeometry;
  hairBack: THREE.BoxGeometry;
  hairFringe: THREE.BoxGeometry;
  eye: THREE.BoxGeometry;
  inkOutlineMat: THREE.MeshBasicMaterial;
  eyeMat: THREE.MeshBasicMaterial;
};

function buildArticulatedTouchlineBase(
  torsoMat: THREE.Material,
  sleeveMat: THREE.Material,
  shortsMat: THREE.Material,
  sockMat: THREE.Material,
  skinHex: string,
  toonGrad: THREE.DataTexture,
  trackMat: <T extends THREE.Material>(m: T) => T,
  sharedGeos: SharedPlayerGeos,
  shadowMat: THREE.MeshBasicMaterial,
  hairMat: THREE.MeshToonMaterial,
  bootMat: THREE.MeshToonMaterial
): TouchlineActor3DHandle {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();

  const skinMat = trackMat(
    new THREE.MeshToonMaterial({ color: skinHex, gradientMap: toonGrad })
  );
  // Suit trousers (when shortsMat === sockMat) stay trouser-colored across the knee; athletes show skin knee
  const kneeMat = shortsMat === sockMat ? shortsMat : skinMat;

  // Subtle turf contact shadow only
  const shadow = new THREE.Mesh(sharedGeos.shadow, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.036;

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.102, 0.36, 0);
  const leftThigh = addInkOutline(new THREE.Mesh(sharedGeos.thighCuff, shortsMat), sharedGeos.inkOutlineMat, 1.12);
  leftThigh.position.y = -0.05;
  const leftKneeCap = addInkOutline(new THREE.Mesh(sharedGeos.kneeJoint, kneeMat), sharedGeos.inkOutlineMat, 1.10);
  leftKneeCap.position.y = -0.128;
  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -0.175, 0);
  const leftShin = addInkOutline(new THREE.Mesh(sharedGeos.shin, sockMat), sharedGeos.inkOutlineMat, 1.12);
  leftShin.position.y = -0.072;
  const leftBoot = addInkOutline(new THREE.Mesh(sharedGeos.boot, bootMat), sharedGeos.inkOutlineMat, 1.11);
  leftBoot.position.set(0, -0.148, 0.04);
  leftKneePivot.add(leftShin, leftBoot);
  leftLegPivot.add(leftThigh, leftKneeCap, leftKneePivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.102, 0.36, 0);
  const rightThigh = addInkOutline(new THREE.Mesh(sharedGeos.thighCuff, shortsMat), sharedGeos.inkOutlineMat, 1.12);
  rightThigh.position.y = -0.05;
  const rightKneeCap = addInkOutline(new THREE.Mesh(sharedGeos.kneeJoint, kneeMat), sharedGeos.inkOutlineMat, 1.10);
  rightKneeCap.position.y = -0.128;
  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -0.175, 0);
  const rightShin = addInkOutline(new THREE.Mesh(sharedGeos.shin, sockMat), sharedGeos.inkOutlineMat, 1.12);
  rightShin.position.y = -0.072;
  const rightBoot = addInkOutline(new THREE.Mesh(sharedGeos.boot, bootMat), sharedGeos.inkOutlineMat, 1.11);
  rightBoot.position.set(0, -0.148, 0.04);
  rightKneePivot.add(rightShin, rightBoot);
  rightLegPivot.add(rightThigh, rightKneeCap, rightKneePivot);

  const shorts = addInkOutline(new THREE.Mesh(sharedGeos.shorts, shortsMat), sharedGeos.inkOutlineMat, 1.09);
  shorts.position.y = 0.43;

  const torso = addInkOutline(new THREE.Mesh(sharedGeos.torso, torsoMat), sharedGeos.inkOutlineMat, 1.09);
  torso.position.y = 0.72;

  const collar = new THREE.Mesh(sharedGeos.collar, shortsMat);
  collar.position.set(0, 0.922, 0.012);

  const neck = addInkOutline(new THREE.Mesh(sharedGeos.neck, skinMat), sharedGeos.inkOutlineMat, 1.08);
  neck.position.y = 0.955;

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.258, 0.885, 0);
  const leftShoulder = addInkOutline(new THREE.Mesh(sharedGeos.shoulderCap, sleeveMat), sharedGeos.inkOutlineMat, 1.11);
  const leftArm = addInkOutline(new THREE.Mesh(sharedGeos.arm, sleeveMat), sharedGeos.inkOutlineMat, 1.11);
  leftArm.position.y = -0.145;
  const leftHand = addInkOutline(new THREE.Mesh(sharedGeos.hand, skinMat), sharedGeos.inkOutlineMat, 1.12);
  leftHand.position.y = -0.285;
  leftArmPivot.add(leftShoulder, leftArm, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.258, 0.885, 0);
  const rightShoulder = addInkOutline(new THREE.Mesh(sharedGeos.shoulderCap, sleeveMat), sharedGeos.inkOutlineMat, 1.11);
  const rightArm = addInkOutline(new THREE.Mesh(sharedGeos.arm, sleeveMat), sharedGeos.inkOutlineMat, 1.11);
  rightArm.position.y = -0.145;
  const rightHand = addInkOutline(new THREE.Mesh(sharedGeos.hand, skinMat), sharedGeos.inkOutlineMat, 1.12);
  rightHand.position.y = -0.285;
  rightArmPivot.add(rightShoulder, rightArm, rightHand);

  const head = addInkOutline(new THREE.Mesh(sharedGeos.head, skinMat), sharedGeos.inkOutlineMat, 1.09);
  head.position.y = 1.10;

  const hairCrown = addInkOutline(new THREE.Mesh(sharedGeos.hair, hairMat), sharedGeos.inkOutlineMat, 1.09);
  hairCrown.position.set(0, 1.246, -0.014);

  const hairBack = addInkOutline(new THREE.Mesh(sharedGeos.hairBack, hairMat), sharedGeos.inkOutlineMat, 1.09);
  hairBack.position.set(0, 1.125, -0.118);

  const hairFringe = new THREE.Mesh(sharedGeos.hairFringe, hairMat);
  hairFringe.position.set(0, 1.205, 0.128);

  const leftEye = new THREE.Mesh(sharedGeos.eye, sharedGeos.eyeMat);
  leftEye.position.set(-0.068, 1.10, 0.152);
  const rightEye = new THREE.Mesh(sharedGeos.eye, sharedGeos.eyeMat);
  rightEye.position.set(0.068, 1.10, 0.152);

  bodyPivot.add(
    leftLegPivot,
    rightLegPivot,
    shorts,
    torso,
    collar,
    neck,
    leftArmPivot,
    rightArmPivot,
    head,
    hairCrown,
    hairBack,
    hairFringe,
    leftEye,
    rightEye
  );
  group.add(shadow, bodyPivot);

  return {
    group,
    bodyPivot,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftArmPivot,
    rightArmPivot,
    head,
  };
}

function buildLinesman3D(
  skinHex: string,
  toonGrad: THREE.DataTexture,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  sharedGeos: SharedPlayerGeos,
  shadowMat: THREE.MeshBasicMaterial,
  hairMat: THREE.MeshToonMaterial,
  bootMat: THREE.MeshToonMaterial,
  flagStickMat: THREE.MeshToonMaterial,
  flagClothMat: THREE.MeshBasicMaterial
): Linesman3DHandle {
  const shirtMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#FACC15', gradientMap: toonGrad })
  );
  const darkMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#0F172A', gradientMap: toonGrad })
  );
  const base = buildArticulatedTouchlineBase(
    shirtMat,
    shirtMat,
    darkMat,
    darkMat,
    skinHex,
    toonGrad,
    trackMat,
    sharedGeos,
    shadowMat,
    hairMat,
    bootMat
  );

  const collarBadge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.25)),
    darkMat
  );
  collarBadge.position.set(0, 0.89, 0.01);
  base.bodyPivot.add(collarBadge);

  // Composite Offside Flag attached to Right Hand
  const flagGroup = new THREE.Group();
  flagGroup.position.set(0, -0.30, 0.03);

  const stick = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.68, 6)),
    flagStickMat
  );
  stick.position.set(0, -0.28, 0);

  const flagCloth = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.48, 0.34)),
    flagClothMat
  );
  flagCloth.position.set(0, -0.46, 0.23);
  flagCloth.rotation.y = Math.PI / 2;

  flagGroup.add(stick, flagCloth);
  base.rightArmPivot.add(flagGroup);

  return {
    ...base,
    flagGroup,
    flagCloth,
  };
}

function buildCoach3D(
  side: 'home' | 'away',
  clubAccentHex: string,
  skinHex: string,
  toonGrad: THREE.DataTexture,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  sharedGeos: SharedPlayerGeos,
  shadowMat: THREE.MeshBasicMaterial,
  hairMat: THREE.MeshToonMaterial,
  bootMat: THREE.MeshToonMaterial
): Coach3DHandle {
  const suitHex = side === 'home' ? '#334155' : '#475569';
  const suitMat = trackMat(
    new THREE.MeshToonMaterial({ color: suitHex, gradientMap: toonGrad })
  );
  const trouserMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#1E293B', gradientMap: toonGrad })
  );
  const shirtWhiteMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap: toonGrad })
  );
  const tieMat = trackMat(
    new THREE.MeshToonMaterial({ color: safeHex(clubAccentHex, '#2563EB'), gradientMap: toonGrad })
  );

  const base = buildArticulatedTouchlineBase(
    suitMat,
    suitMat,
    trouserMat,
    trouserMat,
    skinHex,
    toonGrad,
    trackMat,
    sharedGeos,
    shadowMat,
    hairMat,
    bootMat
  );

  const shirtFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.29, 0.032)),
    shirtWhiteMat
  );
  shirtFront.position.set(0, 0.77, 0.115);
  const tie = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.068, 0.26, 0.038)),
    tieMat
  );
  tie.position.set(0, 0.74, 0.128);
  base.bodyPivot.add(shirtFront, tie);

  // Tactical clipboard held in left hand (high-contrast white frame + green pitch sheet)
  const boardMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#E2E8F0', gradientMap: toonGrad })
  );
  const pitchSheetMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#22C55E' })
  );
  const clipboard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.026)),
    boardMat
  );
  clipboard.position.set(0.04, -0.32, 0.10);
  clipboard.rotation.x = -0.55;
  const sheet = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.16, 0.22)),
    pitchSheetMat
  );
  sheet.position.set(0, 0, 0.016);
  clipboard.add(sheet);
  base.leftArmPivot.add(clipboard);

  return {
    ...base,
    side,
    tieMat,
  };
}

function buildFourthOfficial3D(
  skinHex: string,
  toonGrad: THREE.DataTexture,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  sharedGeos: SharedPlayerGeos,
  shadowMat: THREE.MeshBasicMaterial,
  hairMat: THREE.MeshToonMaterial,
  bootMat: THREE.MeshToonMaterial,
  ledBoardTex: THREE.CanvasTexture | null
): FourthOfficial3DHandle {
  const officialBlackMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#111827', gradientMap: toonGrad })
  );
  const yellowTrimMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#FACC15', gradientMap: toonGrad })
  );

  const base = buildArticulatedTouchlineBase(
    officialBlackMat,
    officialBlackMat,
    officialBlackMat,
    officialBlackMat,
    skinHex,
    toonGrad,
    trackMat,
    sharedGeos,
    shadowMat,
    hairMat,
    bootMat
  );

  const trim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.07, 0.23)),
    yellowTrimMat
  );
  trim.position.set(0, 0.88, 0);
  base.bodyPivot.add(trim);

  const boardGroup = new THREE.Group();
  boardGroup.position.set(0, 0.72, 0.24);
  const casing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.58, 0.32, 0.048)),
    officialBlackMat
  );
  const screenMat = trackMat(
    new THREE.MeshBasicMaterial(
      ledBoardTex ? { map: ledBoardTex } : { color: '#22C55E' }
    )
  );
  const frontScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.50, 0.24)),
    screenMat
  );
  frontScreen.position.set(0, 0, 0.028);
  const backScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.50, 0.24)),
    screenMat
  );
  backScreen.position.set(0, 0, -0.026);
  backScreen.rotation.y = Math.PI;

  boardGroup.add(casing, frontScreen, backScreen);
  base.bodyPivot.add(boardGroup);

  return {
    ...base,
    boardGroup,
  };
}

function buildWarmupSub3D(
  side: 'home' | 'away',
  teamPrimaryHex: string,
  teamShortsHex: string,
  skinHex: string,
  toonGrad: THREE.DataTexture,
  trackMat: <T extends THREE.Material>(m: T) => T,
  sharedGeos: SharedPlayerGeos,
  shadowMat: THREE.MeshBasicMaterial,
  hairMat: THREE.MeshToonMaterial,
  bootMat: THREE.MeshToonMaterial
): WarmupSub3DHandle {
  const bibMat = trackMat(
    new THREE.MeshToonMaterial({
      color: side === 'home' ? '#A3E635' : '#FB923C',
      gradientMap: toonGrad,
    })
  );
  const sleeveMat = trackMat(
    new THREE.MeshToonMaterial({ color: safeHex(teamPrimaryHex, '#2563EB'), gradientMap: toonGrad })
  );
  const shortsMat = trackMat(
    new THREE.MeshToonMaterial({ color: safeHex(teamShortsHex, '#FFFFFF'), gradientMap: toonGrad })
  );
  const sockMat = trackMat(
    new THREE.MeshToonMaterial({ color: safeHex(teamPrimaryHex, '#2563EB'), gradientMap: toonGrad })
  );

  const base = buildArticulatedTouchlineBase(
    bibMat,
    sleeveMat,
    shortsMat,
    sockMat,
    skinHex,
    toonGrad,
    trackMat,
    sharedGeos,
    shadowMat,
    hairMat,
    bootMat
  );

  return {
    ...base,
    side,
    bibMat,
    sleeveMat,
    shortsMat,
    sockMat,
  };
}

function buildSeatedDugoutFigure3D(
  torsoMat: THREE.MeshToonMaterial,
  shortsMat: THREE.MeshToonMaterial,
  skinHex: string,
  toonGrad: THREE.DataTexture,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  sharedGeos: SharedPlayerGeos,
  hairMat: THREE.MeshToonMaterial
): THREE.Group {
  const g = new THREE.Group();
  const skinMat = trackMat(
    new THREE.MeshToonMaterial({ color: skinHex, gradientMap: toonGrad })
  );
  const thighs = addInkOutline(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.30)), shortsMat),
    sharedGeos.inkOutlineMat,
    1.09
  );
  thighs.position.set(0, 0.08, 0.10);
  const shins = addInkOutline(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.26, 0.12)), shortsMat),
    sharedGeos.inkOutlineMat,
    1.09
  );
  shins.position.set(0, -0.08, 0.24);
  const torso = addInkOutline(new THREE.Mesh(sharedGeos.torso, torsoMat), sharedGeos.inkOutlineMat, 1.09);
  torso.position.set(0, 0.34, 0);
  const head = addInkOutline(new THREE.Mesh(sharedGeos.head, skinMat), sharedGeos.inkOutlineMat, 1.09);
  head.position.set(0, 0.72, 0);
  const hairCrown = addInkOutline(new THREE.Mesh(sharedGeos.hair, hairMat), sharedGeos.inkOutlineMat, 1.09);
  hairCrown.position.set(0, 0.866, -0.014);
  const hairBack = addInkOutline(new THREE.Mesh(sharedGeos.hairBack, hairMat), sharedGeos.inkOutlineMat, 1.09);
  hairBack.position.set(0, 0.745, -0.118);
  const hairFringe = new THREE.Mesh(sharedGeos.hairFringe, hairMat);
  hairFringe.position.set(0, 0.825, 0.128);
  g.add(thighs, shins, torso, head, hairCrown, hairBack, hairFringe);
  g.scale.setScalar(0.88);
  return g;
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

  let sceneDisposed = false;
  let isBuildingScene = true;
  const isSceneDisposed = () => sceneDisposed;

  const isModActive = Boolean(config.isModActive);
  let homeCrestMode: 'real' | 'default' = 'default';
  let awayCrestMode: 'real' | 'default' = 'default';
  const handleHomeCrestUpdated = (mode: 'real' | 'default') => {
    if (mode === 'real') homeCrestMode = 'real';
    if (!isBuildingScene) {
      config.onFanCrestTextureUpdated?.('home', homeCrestMode);
    }
  };
  let isUpdatingAwayCrestsSync = false;
  const handleAwayCrestUpdated = (mode: 'real' | 'default') => {
    if (mode === 'real') awayCrestMode = 'real';
    if (!isBuildingScene && !isUpdatingAwayCrestsSync) {
      config.onFanCrestTextureUpdated?.('away', awayCrestMode);
    }
  };
  const homeBannerCrestOpts: CurvaBannerCrestOptions | undefined = config.worldCupMode?.active
    ? undefined
    : {
        club: config.club,
        isModActive,
        isDisposed: isSceneDisposed,
        onUpdated: handleHomeCrestUpdated,
      };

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
  const regional = config.regionalStadium ?? null;
  const effectiveFacadeStyle: RegionalFacadeStyle =
    iconic?.facadeStyle ?? regional?.facadeStyle ?? 'standard';
  const effectiveRoofLandmark: RegionalRoofLandmark | undefined =
    iconic?.roofStyle ??
    (regional?.roofLandmark && regional.roofLandmark !== 'none'
      ? regional.roofLandmark
      : undefined);
  const isBombonera = Boolean(
    iconic?.asymmetricForegroundPalcos || (!iconic && regional?.asymmetricForegroundPalcos)
  );
  const isOpenAirCauldron = Boolean(
    iconic?.openAirCauldron || (!iconic && regional?.openAirCauldron)
  );
  const hasSouthAmericanVipBalconies = Boolean(
    !isBombonera &&
      (iconic?.southAmericanVipBalconies || (!iconic && regional?.southAmericanVipBalconies))
  );
  const isBaseballConversion = Boolean(
    iconic?.isBaseballConversion || (!iconic && regional?.isBaseballConversion)
  );
  const biomePal = getRegionalBiomePalette(
    resolveCountryBiomeId(config.club.country, regional?.biome)
  );
  const dims = computeStadiumDimensions3D(config.arch, isBombonera);
  const fanAllocPolicy = getStadiumFanAllocationPolicy(config.club.country);
  const resolvedAwayAllocPct = config.worldCupMode?.active
    ? 10
    : resolveAwaySectionAllocationPct(config.awaySectionAllocationPct, config.club.country);
  const resolvedUltrasAllocPct =
    !config.worldCupMode?.active && fanAllocPolicy.ultrasAllocationAllowed
      ? resolveUltrasSectionAllocationPct(config.ultrasSectionAllocationPct, config.club.country)
      : undefined;
  const awayAllocGeom = computeAwaySectionGeometryScale(resolvedAwayAllocPct);
  const clubCurvaContext = {
    ...config.club,
    effectiveCapacity: config.capacity,
    ultrasSectionAllocationPct: resolvedUltrasAllocPct,
  };
  const ultrasTierProfile = computeUltrasSectionTierScale(
    config.club.tier,
    config.worldCupMode?.active,
    config.stadiumPolicy,
    clubCurvaContext
  );
  const layout = buildStadiumSeatLayout(
    dims,
    config.club.tier,
    config.worldCupMode?.active,
    config.stadiumPolicy,
    clubCurvaContext,
    config.worldCupMode?.active ? undefined : resolvedAwayAllocPct
  );

  const resolveStadiumPalette = (rawPrimary?: string, rawSecondary?: string) => {
    const hasCustom = Boolean(rawPrimary && /^#[0-9A-Fa-f]{6}$/.test(rawPrimary.trim()));
    const primaryHex = hasCustom ? rawPrimary!.trim() : '';
    const secondaryHex = (() => {
      if (!hasCustom) return '';
      if (rawSecondary && /^#[0-9A-Fa-f]{6}$/.test(rawSecondary.trim())) {
        return rawSecondary.trim();
      }
      const baseCol = new THREE.Color(primaryHex);
      const luma = baseCol.r * 0.299 + baseCol.g * 0.587 + baseCol.b * 0.114;
      const derived =
        luma > 0.28
          ? baseCol.clone().lerp(new THREE.Color('#0F172A'), 0.36)
          : baseCol.clone().lerp(new THREE.Color('#F8FAFC'), 0.38);
      return '#' + derived.getHexString();
    })();

    const rawAccentP = hasCustom ? primaryHex : iconic?.accentPrimary || bannerTheme.primary;
    const rawAccentS = hasCustom ? secondaryHex : iconic?.accentSecondary || bannerTheme.secondary;
    // Weather raw digital club pigments into authentic 1998 painted stadium tones (preserves identity!)
    const accentP = weatherUsm98Pigment(rawAccentP, 0.34, 0.08);
    const accentS = weatherUsm98Pigment(rawAccentS, 0.3, 0.08);
    const glow = hasCustom ? primaryHex : iconic?.nightGlowColor || bannerTheme.primary;
    const wallHex = hasCustom
      ? weatherUsm98Pigment(
          new THREE.Color(primaryHex).lerp(new THREE.Color('#A8A49A'), 0.42).getStyle(),
          0.35,
          0.08
        )
      : !iconic && regional?.wallHex
      ? weatherUsm98Pigment(regional.wallHex, 0.25, 0.06)
      : effectiveFacadeStyle === 'colonnade_oval'
      ? '#D8D1C2'
      : effectiveFacadeStyle === 'victorian_red_brick'
      ? '#924839'
      : effectiveFacadeStyle === 'solar_panel_oval'
      ? '#344B66'
      : effectiveFacadeStyle === 'metallic_louvers'
      ? '#B7B4AA'
      : effectiveFacadeStyle === 'glazed_crimson_oval'
      ? '#9C423A'
      : effectiveFacadeStyle === 'timber_pavilion'
      ? '#8F6A47'
      : effectiveFacadeStyle === 'bamboo_louver'
      ? '#BFA482'
      : effectiveFacadeStyle === 'terracotta_arcade'
      ? '#C2926F'
      : effectiveFacadeStyle === 'calabash_ceramic'
      ? '#AC6636'
      : effectiveFacadeStyle === 'whitewashed_stucco'
      ? '#E2DBD0'
      : effectiveFacadeStyle === 'corrugated_steel'
      ? '#8F8D84'
      : effectiveFacadeStyle === 'brutalist_ribs'
      ? '#9A978E'
      : '#9B988F';

    const rawSeatP = hasCustom ? primaryHex : bannerTheme.primary;
    const rawSeatS = hasCustom ? secondaryHex : bannerTheme.secondary;

    return {
      hasCustom,
      customPrimaryHex: primaryHex,
      customSecondaryHex: secondaryHex,
      accentPrimary: accentP,
      accentSecondary: accentS,
      nightGlowHex: glow,
      exteriorWallHex: wallHex,
      fasciaPrimaryHex: hasCustom ? accentP : weatherUsm98Pigment(safeHex(iconic?.tierBandColors?.[0], rawAccentP), 0.34, 0.08),
      fasciaSecondaryHex: hasCustom ? accentS : weatherUsm98Pigment(safeHex(iconic?.tierBandColors?.[1], rawAccentS), 0.3, 0.08),
      rimEdgeHex: hasCustom ? accentS : weatherUsm98Pigment(safeHex(iconic?.tierBandColors?.[1], rawAccentS), 0.32, 0.08),
      seatPrimaryHex: weatherUsm98Pigment(rawSeatP, 0.38, 0.07),
      seatSecondaryHex: weatherUsm98Pigment(rawSeatS, 0.34, 0.07),
    };
  };

  const initialPalette = resolveStadiumPalette(config.stadiumColor, config.stadiumSecondaryColor);
  const hasCustomStadiumColor = initialPalette.hasCustom;
  const customPrimaryHex = initialPalette.customPrimaryHex;
  const customSecondaryHex = initialPalette.customSecondaryHex;

  let currentAccentPrimary = initialPalette.accentPrimary;
  let currentNightGlowHex = initialPalette.nightGlowHex;
  let lastIsDaytime = true;
  let currentLightingMode: MatchTimeOfDay = 'day';
  let currentWeather: MatchdayWeatherType = 'clear';

  const accentPrimary = initialPalette.accentPrimary;
  const accentSecondary = initialPalette.accentSecondary;
  const nightGlowHex = initialPalette.nightGlowHex;
  const userExplicitRoof = Boolean(config.roofType && config.roofType !== 'auto');
  const userExplicitLights = Boolean(config.floodlightType && config.floodlightType !== 'auto');
  const rawCustomRoof: StadiumRoofType =
    config.roofType && config.roofType !== 'auto'
      ? config.roofType
      : !iconic && regional?.defaultRoofType
      ? regional.defaultRoofType
      : 'auto';
  const rawCustomLights: StadiumFloodlightType =
    config.floodlightType && config.floodlightType !== 'auto'
      ? config.floodlightType
      : !iconic && regional?.defaultFloodlightType
      ? regional.defaultFloodlightType
      : 'auto';
  const rawCustomBoard: StadiumScoreboardType =
    config.scoreboardType && config.scoreboardType !== 'auto'
      ? config.scoreboardType
      : !iconic && regional?.defaultScoreboardType
      ? regional.defaultScoreboardType
      : 'auto';
  const hasAllFourStands = Boolean(
    dims.hasTopStand &&
      dims.hasBottomStand &&
      dims.hasHomeEndStand &&
      dims.hasAwayEndStand &&
      !isBombonera
  );
  const reconciledHardware = reconcileStadiumHardware({
    capacity: config.capacity,
    autoHasRoof: Boolean(dims.hasRoofCanopy && !isOpenAirCauldron),
    hasAllFourStands,
    roofType: rawCustomRoof,
    roofMaterial: config.roofMaterial,
    floodlightType: rawCustomLights,
    scoreboardType: rawCustomBoard,
  });
  const customRoof: StadiumRoofType = reconciledHardware.roofType;
  const customRoofMaterial: StadiumRoofMaterial = reconciledHardware.roofMaterial;
  const customLights: StadiumFloodlightType = reconciledHardware.floodlightType;
  const customBoard: StadiumScoreboardType = reconciledHardware.scoreboardType;
  const isGeordieAsymGlobal =
    effectiveRoofLandmark === 'asymmetric_geordie_cantilever' && !userExplicitRoof;
  const hasOlympiaMarathonGate = shouldCutOlympiaMarathonGate({
    roofLandmark: effectiveRoofLandmark,
    userExplicitRoof,
    iconicStadiumId: iconic?.id,
  });
  const effectiveHasRoof = reconciledHardware.effectiveHasRoof;

  // =========================================================================
  // 1. LIGHTING RIG (Zero real-time shadows, clean stylized sunlit/floodlit)
  // =========================================================================
  const ambientLight = new THREE.AmbientLight(USM98_PALETTE.dayAmbient, 0.58);
  const hemiLight = new THREE.HemisphereLight(USM98_PALETTE.dayHemiSky, USM98_PALETTE.dayHemiGround, 0.54);
  const sunLight = new THREE.DirectionalLight(USM98_PALETTE.daySun, 1.44);
  sunLight.position.set(28, 46, 26);
  const rimLight = new THREE.DirectionalLight(USM98_PALETTE.dayRim, 0.42);
  rimLight.position.set(-34, 24, -28);
  scene.add(ambientLight, hemiLight, sunLight, rimLight);

  const dayBgColor = new THREE.Color(dims.isAmateurGround ? '#6EA37E' : biomePal.daySkyHex);
  const nightBgColor = new THREE.Color('#0B1526');
  const dayFogColor = new THREE.Color(dims.isAmateurGround ? '#74A984' : biomePal.dayFogHex);
  const nightFogColor = new THREE.Color('#0F1C33');

  const nightGlowMaterials: THREE.MeshBasicMaterial[] = [];
  const floodlightGlowMaterials: THREE.MeshBasicMaterial[] = [];
  let etfeShellMat: THREE.MeshToonMaterial | null = null;

  // =========================================================================
  // 2. OVERSIZED 340×340 SEAMLESS GROUND PLANE & STADIUM CAMPUS PLAZA
  // =========================================================================
  const usmTurfCanvas = createUsm98TurfCanvas(Math.abs(config.club?.id || 17) + 2);
  let usmTurfTex: THREE.CanvasTexture | null = null;
  if (usmTurfCanvas) {
    usmTurfTex = trackTex(new THREE.CanvasTexture(usmTurfCanvas));
    usmTurfTex.colorSpace = THREE.SRGBColorSpace;
    usmTurfTex.wrapS = THREE.RepeatWrapping;
    usmTurfTex.wrapT = THREE.RepeatWrapping;
    usmTurfTex.repeat.set(18, 18);
    usmTurfTex.anisotropy = 4;
  }
  const groundMat = makeToon(
    dims.isAmateurGround ? biomePal.amateurGroundHex : biomePal.groundHex,
    usmTurfTex ? { map: usmTurfTex } : undefined
  );
  const groundPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(340, 340)), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.14;
  scene.add(groundPlane);

  // Build deterministic tier-matched exterior wall entrances, amenities & walking-fan pool (identical in Matchday & Venue!)
  const exteriorPlan = buildStadiumExteriorPlan({
    dims,
    capacity: config.capacity,
    clubTier: config.club.tier,
    hasBottomStand: dims.hasBottomStand,
    isBombonera,
  });

  // Outer paved stadium plaza apron (USM98 weathered tarmac/paving slab texture tinted by regional biome)
  const plazaW = exteriorPlan.footprint.plazaRx * 2;
  const plazaD = exteriorPlan.footprint.plazaRz * 2;
  const usmTarmacCanvas = createUsm98TarmacCanvas(Math.abs(config.club?.id || 17) + 5);
  let usmTarmacTex: THREE.CanvasTexture | null = null;
  if (usmTarmacCanvas) {
    usmTarmacTex = trackTex(new THREE.CanvasTexture(usmTarmacCanvas));
    usmTarmacTex.colorSpace = THREE.SRGBColorSpace;
    usmTarmacTex.wrapS = THREE.RepeatWrapping;
    usmTarmacTex.wrapT = THREE.RepeatWrapping;
    usmTarmacTex.repeat.set(8, 8);
    usmTarmacTex.anisotropy = 4;
  }
  const plazaMat = makeToon(
    dims.isAmateurGround ? biomePal.amateurPlazaHex : biomePal.plazaHex,
    usmTarmacTex ? { map: usmTarmacTex } : undefined
  );
  let plazaMesh: THREE.Mesh;
  if (dims.isOvalTrackBowl || dims.isRoundedBowl) {
    const plazaGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 0.14, 64));
    plazaMesh = new THREE.Mesh(plazaGeo, plazaMat);
    plazaMesh.scale.set(
      exteriorPlan.footprint.plazaRx,
      1,
      exteriorPlan.footprint.plazaRz
    );
    plazaMesh.position.y = -0.07;
  } else {
    plazaMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(plazaW, 0.14, plazaD)),
      plazaMat
    );
    plazaMesh.position.y = -0.07;
  }
  scene.add(plazaMesh);

  // Shared cohesive crowd & seat micro-textures (torso 2×2 knit atlas, head hair/face map,
  // woven fringed football scarf, matte molded stadium chair) reused across bowl, stairs, plaza & sidewalk fans.
  const crowdTextures = createCrowdTextureSet(maxAnisotropy);
  const seatTex = trackTex(crowdTextures.seatTex);
  const torsoTex = trackTex(crowdTextures.torsoTex);
  const headTex = trackTex(crowdTextures.headTex);
  const scarfTex = trackTex(crowdTextures.scarfTex);

  // Build 3D composite exterior amenities + GPU-instanced walking fans
  const exteriorRig = buildStadiumExterior3D({
    scene,
    plan: exteriorPlan,
    primaryHex: initialPalette.accentPrimary,
    secondaryHex: initialPalette.accentSecondary,
    awayPrimaryHex: '#DC2626',
    plazaHex: dims.isAmateurGround ? biomePal.amateurPlazaHex : biomePal.plazaHex,
    makeToon,
    trackGeo,
    trackMat,
    trackTex,
    torsoTex,
    headTex,
    nightGlowMaterials,
  });

  // Build GPU-instanced surrounding regional district, continuous perimeter ring boulevards,
  // animated neighborhood traffic & sidewalk pedestrians, streetlights, and soft shade strips
  const surroundingsRig = buildStadiumSurroundings3D(scene, {
    dims,
    club: config.club,
    biomePal,
    capacity: config.capacity,
    clubTier: config.club.tier,
    country: config.club.country,
    clubSeed: `${config.club.id ?? config.club.name}:${config.stadiumName}`,
    hasRoof: effectiveHasRoof,
    outerRx: exteriorPlan.footprint.shellRx,
    outerRz: exteriorPlan.footprint.shellRz,
    plazaRx: exteriorPlan.footprint.plazaRx,
    plazaRz: exteriorPlan.footprint.plazaRz,
    primaryHex: initialPalette.accentPrimary,
    secondaryHex: initialPalette.accentSecondary,
    toonGrad,
    trackGeo,
    trackMat,
    trackTex,
    torsoTex,
    headTex,
  });

  // Build GPU-instanced interior staircase & aisle walkers (3 draw calls, scaled by league/tier/capacity)
  const stairWalkersPlan = buildStadiumStairWalkersPlan({
    dims,
    homeStandingFootprint: layout.homeStandingFootprint,
    awaySectionFootprint: layout.awaySectionFootprint,
    capacity: config.capacity,
    tier: config.club.tier,
    country: config.club.country,
    isWorldCup: Boolean(config.worldCupMode?.active),
  });
  const stairWalkersRig = buildStadiumStairWalkers3D({
    scene,
    plan: stairWalkersPlan,
    primaryHex: initialPalette.accentPrimary,
    secondaryHex: initialPalette.accentSecondary,
    awayPrimaryHex: '#DC2626',
    makeToon,
    trackGeo,
    torsoTex,
    headTex,
  });

  // Stylized regional campus trees framing the outer boulevard verge (strictly clear of all roads, amenities & waterfront)
  const treeCount = dims.isAmateurGround ? 30 : 26;
  const distPlan = surroundingsRig.plan;
  const treeRingX = distPlan.ringRoadX + distPlan.roadHalfWidth + 2.4;
  const treeRingZ = distPlan.ringRoadZ + distPlan.roadHalfWidth + 2.4;
  const resolveClearTreeCoord = (a: number, jitter: number): [number, number] => {
    let tx = Math.cos(a) * treeRingX * jitter;
    let tz = Math.sin(a) * treeRingZ * jitter;
    // Keep strictly outside perimeter road rectangle & all outer grid road segments
    if (Math.abs(tx) < treeRingX - 0.6 && Math.abs(tz) < treeRingZ - 0.6) {
      if (Math.abs(Math.cos(a)) >= Math.abs(Math.sin(a))) {
        tx = Math.sign(tx || 1) * (treeRingX + 0.6);
      } else {
        tz = Math.sign(tz || 1) * (treeRingZ + 0.6);
      }
    }
    for (let step = 0; step < 5; step++) {
      const blockedAmenity = isPointBlockedByExteriorAmenities(tx, tz, exteriorPlan.amenities, 1.5);
      const blockedRoad = isRectOverlappingRoadNetwork(tx, tz, 1.2, 1.2, distPlan.roadSegments, 0.9);
      if (!blockedAmenity && !blockedRoad) break;
      tx += Math.cos(a) * 3.8;
      tz += Math.sin(a) * 3.8;
    }
    // Never place trees in coastal waterfront sea (-Z beyond seawall)
    if (distPlan.hasWaterfront && tz < -(distPlan.ringRoadZ + distPlan.roadHalfWidth + 1.8)) {
      tz = distPlan.ringRoadZ + distPlan.roadHalfWidth + 3.2 + Math.abs(Math.sin(a)) * 6.0;
    }
    return [tx, tz];
  };
  const trunkMat = makeToon(biomePal.trunkHex);
  const canopyMat = makeToon(biomePal.canopyHex);
  let campusCanopyAccentMat: THREE.MeshToonMaterial | null = null;
  const dummy = new THREE.Object3D();

  if (biomePal.foliageType === 'pine') {
    const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.0, 5));
    const pineConeGeo = trackGeo(new THREE.ConeGeometry(0.88, 2.35, 6));
    const pineUpperGeo = trackGeo(new THREE.ConeGeometry(0.62, 1.55, 6));
    const trunkInst = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, treeCount);
    const lowerInst = new THREE.InstancedMesh(pineConeGeo, canopyMat, treeCount);
    campusCanopyAccentMat = makeToon(biomePal.canopyAccentHex || biomePal.canopyHex);
    const upperInst = new THREE.InstancedMesh(
      pineUpperGeo,
      campusCanopyAccentMat,
      treeCount
    );
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + 0.17;
      const jitter = 1 + (hashDeterministic(i * 17.3) - 0.5) * 0.22;
      const [tx, tz] = resolveClearTreeCoord(a, jitter);
      const s = 0.88 + hashDeterministic(i * 41.1) * 0.52;
      dummy.position.set(tx, 0.45 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 1.7 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      lowerInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 2.65 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      upperInst.setMatrixAt(i, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    lowerInst.instanceMatrix.needsUpdate = true;
    upperInst.instanceMatrix.needsUpdate = true;
    scene.add(trunkInst, lowerInst, upperInst);
  } else if (biomePal.foliageType === 'palm') {
    const palmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.22, 2.8, 6));
    const frondGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.12, 0.34));
    frondGeo.translate(0.74, 0, 0);
    const trunkInst = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, treeCount);
    const frondInst = new THREE.InstancedMesh(frondGeo, canopyMat, treeCount * 5);
    let frondIdx = 0;
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + 0.17;
      const jitter = 1 + (hashDeterministic(i * 17.3) - 0.5) * 0.22;
      const [tx, tz] = resolveClearTreeCoord(a, jitter);
      const s = 0.85 + hashDeterministic(i * 41.1) * 0.5;
      const lean = (hashDeterministic(i * 29.7) - 0.5) * 0.18;
      dummy.position.set(tx, 1.35 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(lean, a, lean * 0.6);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      const crownX = tx + Math.sin(lean * 0.6) * 1.15 * s;
      const crownY = 2.65 * s;
      const crownZ = tz + Math.sin(lean) * 1.15 * s;
      for (let f = 0; f < 5; f++) {
        const fa = a + (f / 5) * Math.PI * 2;
        dummy.position.set(crownX, crownY, crownZ);
        dummy.scale.set(s, s, s);
        dummy.rotation.set(0, fa, -0.34);
        dummy.updateMatrix();
        frondInst.setMatrixAt(frondIdx++, dummy.matrix);
      }
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    scene.add(trunkInst, frondInst);
  } else if (biomePal.foliageType === 'acacia') {
    const acaciaTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 1.7, 5));
    const acaciaCrownGeo = trackGeo(new THREE.CylinderGeometry(1.55, 1.05, 0.42, 7));
    const trunkInst = new THREE.InstancedMesh(acaciaTrunkGeo, trunkMat, treeCount);
    const canopyInst = new THREE.InstancedMesh(acaciaCrownGeo, canopyMat, treeCount);
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + 0.17;
      const jitter = 1 + (hashDeterministic(i * 17.3) - 0.5) * 0.22;
      const [tx, tz] = resolveClearTreeCoord(a, jitter);
      const s = 0.85 + hashDeterministic(i * 41.1) * 0.52;
      dummy.position.set(tx, 0.8 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 1.75 * s, tz);
      dummy.scale.set(s * 1.18, s, s * 1.05);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    scene.add(trunkInst, canopyInst);
  } else if (biomePal.foliageType === 'sakura_cypress') {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.23, 1.15, 5));
    const crownGeo = trackGeo(new THREE.DodecahedronGeometry(0.92, 0));
    const accentMat = makeToon(biomePal.canopyAccentHex || '#F3A8BC');
    campusCanopyAccentMat = accentMat;
    const accentCount = Math.floor(treeCount / 2);
    const primaryCount = treeCount - accentCount;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const primaryInst = new THREE.InstancedMesh(crownGeo, canopyMat, primaryCount);
    const accentInst = new THREE.InstancedMesh(crownGeo, accentMat, Math.max(1, accentCount));
    let pIdx = 0;
    let aIdx = 0;
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + 0.17;
      const jitter = 1 + (hashDeterministic(i * 17.3) - 0.5) * 0.22;
      const [tx, tz] = resolveClearTreeCoord(a, jitter);
      const s = 0.85 + hashDeterministic(i * 41.1) * 0.5;
      dummy.position.set(tx, 0.52 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      const isAccent = i % 2 === 1 && aIdx < accentCount;
      dummy.position.set(tx, 1.52 * s, tz);
      dummy.scale.set(s * (isAccent ? 1.08 : 0.84), s * (isAccent ? 1.0 : 1.48), s * (isAccent ? 1.08 : 0.84));
      dummy.updateMatrix();
      if (isAccent) {
        accentInst.setMatrixAt(aIdx++, dummy.matrix);
      } else {
        primaryInst.setMatrixAt(pIdx++, dummy.matrix);
      }
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    primaryInst.instanceMatrix.needsUpdate = true;
    accentInst.instanceMatrix.needsUpdate = true;
    scene.add(trunkInst, primaryInst, accentInst);
  } else {
    const treeTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 1.1, 5));
    const treeCanopyGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 0));
    const trunkInst = new THREE.InstancedMesh(treeTrunkGeo, trunkMat, treeCount);
    const canopyInst = new THREE.InstancedMesh(treeCanopyGeo, canopyMat, treeCount);
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + 0.17;
      const jitter = 1 + (hashDeterministic(i * 17.3) - 0.5) * 0.22;
      const [tx, tz] = resolveClearTreeCoord(a, jitter);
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
  }

  // =========================================================================
  // 3. PITCH SURROUND, RUNNING TRACK, TURF, GOALS, DUGOUTS & SCROLLING LEDS
  // =========================================================================
  const apronHex =
    design.apronColor === 'CLUB_PRIMARY'
      ? hasCustomStadiumColor
        ? customPrimaryHex
        : bannerTheme.primary
      : design.apronColor;

  let apronPaintMat: THREE.MeshToonMaterial | null = null;
  if (dims.isOvalTrackBowl) {
    const ovalFloorGeo = trackGeo(new THREE.CircleGeometry(1, 72));
    if (dims.hasRunningTrack) {
      // True continuous elliptical oval running-track floor with crisp painted lanes + D-zones!
      const trackHex = safeHex(iconic?.trackColor || regional?.trackColor, '#B4533C');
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
      // Re-map UVs linearly across [-1, 1] x [-1, 1] so the elliptical scale maps 1:1 to canvas coordinates
      const pos = ovalFloorGeo.attributes.position as THREE.BufferAttribute;
      const uv = ovalFloorGeo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + 1) * 0.5, (pos.getY(i) + 1) * 0.5);
      }
      uv.needsUpdate = true;

      const ovalFloorMesh = new THREE.Mesh(
        ovalFloorGeo,
        trackMat(new THREE.MeshBasicMaterial({ map: athleticsTrackTex, fog: false }))
      );
      ovalFloorMesh.rotation.x = -Math.PI / 2;
      ovalFloorMesh.scale.set(dims.ovalInnerRx + 0.8, dims.ovalInnerRz + 0.8, 1);
      ovalFloorMesh.position.y = 0.008;
      scene.add(ovalFloorMesh);
    } else {
      // Compact small-scale football-specific oval surround (no athletics lanes)
      const ovalApronMat = makeToon(apronHex);
      if (design.apronColor === 'CLUB_PRIMARY') {
        apronPaintMat = ovalApronMat;
      }
      const ovalFloorMesh = new THREE.Mesh(ovalFloorGeo, ovalApronMat);
      ovalFloorMesh.rotation.x = -Math.PI / 2;
      ovalFloorMesh.scale.set(dims.ovalInnerRx + 0.8, dims.ovalInnerRz + 0.8, 1);
      ovalFloorMesh.position.y = 0.006;
      scene.add(ovalFloorMesh);

      // Subtle elliptical concrete inner perimeter walkway ring hugging the pitch surround
      const curbRingGeo = trackGeo(new THREE.RingGeometry(0.92, 0.995, 64));
      const curbRingMesh = new THREE.Mesh(curbRingGeo, makeToon('#94A3B8'));
      curbRingMesh.rotation.x = -Math.PI / 2;
      curbRingMesh.scale.set(dims.ovalInnerRx, dims.ovalInnerRz, 1);
      curbRingMesh.position.y = 0.011;
      scene.add(curbRingMesh);
    }
  } else {
    const apronMat = makeToon(apronHex);
    if (design.apronColor === 'CLUB_PRIMARY') {
      apronPaintMat = apronMat;
    }
    const apronMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry((dims.standInnerX + 1.2) * 2, (dims.standInnerZ + 1.2) * 2)),
      apronMat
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
    createPitchTexture(
      design,
      config.pitchDesignId,
      maxAnisotropy,
      hasCustomStadiumColor ? customPrimaryHex : bannerTheme.primary
    )
  );
  const pitchMat = trackMat(new THREE.MeshBasicMaterial({ map: pitchTex, fog: false }));
  const pitchMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(dims.pitchHalfX * 2, dims.pitchHalfZ * 2)),
    pitchMat
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.02;
  scene.add(pitchMesh);

  // Subtle wet-turf / winter frost sheen overlay (offset with polygonOffset to prevent Z-fighting)
  const pitchWeatherSheenMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: 0,
      polygonOffsetUnits: -1,
    })
  );
  const pitchWeatherSheen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(dims.pitchHalfX * 2, dims.pitchHalfZ * 2)),
    pitchWeatherSheenMat
  );
  pitchWeatherSheen.rotation.x = -Math.PI / 2;
  pitchWeatherSheen.position.y = 0.032;
  pitchWeatherSheen.visible = false;
  scene.add(pitchWeatherSheen);

  // 3D Pro Stadium Goals + Open-Front Woven Nets & Stanchions
  // Align goalposts & corner flags directly onto the painted white pitch lines (accounting for canvas padX=28/1024, padY=24/680)
  const paintedGoalLineX = dims.pitchHalfX * (1 - (2 * 28) / 1024);
  const paintedTouchLineZ = dims.pitchHalfZ * (1 - (2 * 24) / 680);
  const postMat = makeToon('#FFFFFF');
  const stanchionMat = makeToon('#CBD5E1');
  const goalNetTex = createGoalNetTexture();
  if (goalNetTex) trackTex(goalNetTex);
  const netMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      map: goalNetTex ?? undefined,
      transparent: true,
      opacity: goalNetTex ? 0.92 : 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      alphaTest: goalNetTex ? 0.08 : 0,
    })
  );
  const homeGoalAsm = buildGoalAssembly(postMat, stanchionMat, netMat, -1, paintedGoalLineX, trackGeo);
  const awayGoalAsm = buildGoalAssembly(postMat, stanchionMat, netMat, 1, paintedGoalLineX, trackGeo);
  const foldedGoalsGroup = new THREE.Group();
  foldedGoalsGroup.name = 'folded-goals-group';
  foldedGoalsGroup.add(
    buildFoldedGoalAssembly(postMat, stanchionMat, netMat, -1, paintedGoalLineX, trackGeo),
    buildFoldedGoalAssembly(postMat, stanchionMat, netMat, 1, paintedGoalLineX, trackGeo)
  );
  foldedGoalsGroup.visible = false;
  scene.add(homeGoalAsm.group, awayGoalAsm.group, foldedGoalsGroup);
  const footballPitchProps: THREE.Object3D[] = [homeGoalAsm.group, awayGoalAsm.group, foldedGoalsGroup];

  // Corner Flags squarely on the 4 painted corner arcs
  const poleMat = makeToon('#F8FAFC');
  const cornerFlagMat = makeToon(accentPrimary);
  const cornerCoords: Array<[number, number]> = [
    [-paintedGoalLineX, -paintedTouchLineZ],
    [paintedGoalLineX, -paintedTouchLineZ],
    [-paintedGoalLineX, paintedTouchLineZ],
    [paintedGoalLineX, paintedTouchLineZ],
  ];
  const cfPoleGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5));
  const cfClothGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.03));
  for (const [cx, cz] of cornerCoords) {
    const pole = new THREE.Mesh(cfPoleGeo, poleMat);
    pole.position.set(cx, 0.45, cz);
    const cloth = new THREE.Mesh(cfClothGeo, cornerFlagMat);
    cloth.position.set(cx + 0.16, 0.78, cz);
    scene.add(pole, cloth);
    footballPitchProps.push(pole, cloth);
  }

  // =========================================================================
  // NORTH TOUCHLINE COMPOSITE PLAYER ENTRANCE TUNNEL (TIER-SCALED PREMIUM -> GRASSROOTS)
  // =========================================================================
  const playerTunnelGroup = new THREE.Group();
  playerTunnelGroup.name = 'player-entrance-tunnel';

  const tunnelCfg = resolvePlayerTunnelTierConfig(config.club.tier, dims.isAmateurGround);
  playerTunnelGroup.userData.tunnelGrade = tunnelCfg.grade;

  const tunnelStandZ = dims.isOvalTrackBowl ? -dims.ovalInnerRz : -dims.standInnerZ;
  const tunnelPitchEdgeZ = -(dims.pitchHalfZ + 0.12);
  const tunnelMouthW = tunnelCfg.mouthWidth;
  const tunnelMouthH = tunnelCfg.mouthHeight;

  const tunnelDarkVoidMat = trackMat(new THREE.MeshBasicMaterial({ color: '#050811' }));
  // Match tunnel architecture to the stadium's primary color with shaded depth contrast
  const tunnelBaseHex = safeHex(
    hasCustomStadiumColor ? customPrimaryHex : accentPrimary,
    bannerTheme.primary
  );
  const tunnelShadeRef = new THREE.Color('#0F172A');
  const tunnelConcreteHex = '#' + new THREE.Color(tunnelBaseHex)
    .lerp(
      tunnelShadeRef,
      tunnelCfg.grade === 'flagship' ? 0.32 : tunnelCfg.grade === 'pro' ? 0.24 : 0.16
    )
    .getHexString();
  const tunnelDeepHex = '#' + new THREE.Color(tunnelBaseHex)
    .lerp(tunnelShadeRef, 0.48)
    .getHexString();
  const tunnelConcreteMat = makeToon(tunnelConcreteHex);
  const tunnelTrimMat = makeToon(accentPrimary);
  const tunnelCanopyMat = makeToon(accentPrimary);
  const tunnelCanopyStripeMat = makeToon(accentSecondary === accentPrimary ? '#F8FAFC' : accentSecondary);
  const tunnelSteelMat = makeToon(tunnelCfg.hasBrassTrim ? '#E2E8F0' : '#CBD5E1');
  const tunnelBrassMat = makeToon('#D97706');
  const tunnelObsidianMat = makeToon(tunnelDeepHex);
  const tunnelCarpetMat = makeToon(
    safeHex(
      hasCustomStadiumColor ? customPrimaryHex : bannerTheme.primary,
      tunnelCfg.grade === 'grassroots' ? '#334155' : '#B91C1C'
    )
  );
  const tunnelCarpetBorderMat = makeToon(tunnelCfg.carpetBorderGold ? '#FACC15' : '#F8FAFC');
  const tunnelGlassMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#BAE6FD',
      gradientMap: toonGrad,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  const canopyShellMat = trackMat(
    new THREE.MeshToonMaterial({
      color: accentPrimary,
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    })
  );

  // 1. Embedded Portal Archway + Dark Recessed Entrance Throat at North Stand Wall
  const portalCenterZ = tunnelStandZ - 0.34;
  const portalBackBox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(tunnelMouthW + 0.36, tunnelMouthH + 0.24, 1.05)),
    tunnelConcreteMat
  );
  portalBackBox.position.set(0, (tunnelMouthH + 0.24) * 0.5, portalCenterZ - 0.26);
  playerTunnelGroup.add(portalBackBox);

  // Dark recessed tunnel mouth facing the pitch
  const darkThroat = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(tunnelMouthW - 0.16, tunnelMouthH - 0.10, 0.58)),
    tunnelDarkVoidMat
  );
  darkThroat.position.set(0, (tunnelMouthH - 0.10) * 0.5 + 0.03, tunnelStandZ - 0.10);
  playerTunnelGroup.add(darkThroat);

  // Warm interior recessed ceiling light strip inside Tier 1 & Tier 2 tunnel mouth
  if (tunnelCfg.grade === 'flagship' || tunnelCfg.grade === 'pro') {
    const innerGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF3C7' }));
    nightGlowMaterials.push(innerGlowMat);
    const innerCeilingStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tunnelMouthW - 0.38, 0.06, 0.38)),
      innerGlowMat
    );
    innerCeilingStrip.position.set(0, tunnelMouthH - 0.10, tunnelStandZ + 0.04);
    playerTunnelGroup.add(innerCeilingStrip);
  }

  // Left & Right Architectural Portal Jamb Piers + Stepped Chamfers / LED Blades (Tier 1)
  const jambW =
    tunnelCfg.grade === 'flagship'
      ? 0.26
      : tunnelCfg.grade === 'pro'
      ? 0.22
      : tunnelCfg.grade === 'regional'
      ? 0.18
      : 0.16;
  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(jambW, tunnelMouthH + 0.24, 0.64)),
      tunnelConcreteMat
    );
    jamb.position.set(sx * (tunnelMouthW * 0.5 + jambW * 0.36), (tunnelMouthH + 0.24) * 0.5, tunnelStandZ + 0.06);
    const jambStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, tunnelMouthH + 0.14, 0.68)),
      tunnelTrimMat
    );
    jambStripe.position.set(sx * (tunnelMouthW * 0.5 + 0.02), (tunnelMouthH + 0.14) * 0.5, tunnelStandZ + 0.08);
    playerTunnelGroup.add(jamb, jambStripe);

    if (tunnelCfg.hasBrassTrim) {
      // Flagship stepped brushed-gold inner bezel & plinth base
      const brassTrim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, tunnelMouthH + 0.20, 0.72)),
        tunnelBrassMat
      );
      brassTrim.position.set(sx * (tunnelMouthW * 0.5 + jambW * 0.68), (tunnelMouthH + 0.20) * 0.5, tunnelStandZ + 0.08);
      const plinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(jambW + 0.09, 0.16, 0.76)),
        tunnelObsidianMat
      );
      plinth.position.set(sx * (tunnelMouthW * 0.5 + jambW * 0.36), 0.08, tunnelStandZ + 0.08);
      playerTunnelGroup.add(brassTrim, plinth);
    }

    if (tunnelCfg.hasLedBlades) {
      // Illuminated vertical architectural LED light blades flanking flagship tunnel portal
      const bladeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF9C3' }));
      nightGlowMaterials.push(bladeMat);
      const ledBlade = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.045, tunnelMouthH - 0.10, 0.06)),
        bladeMat
      );
      ledBlade.position.set(sx * (tunnelMouthW * 0.5 + 0.10), tunnelMouthH * 0.52, tunnelStandZ + 0.41);
      playerTunnelGroup.add(ledBlade);
    }
  }

  // Portal Header Lintel Fascia (Crisp proportional marquee in Tier 1-2; slim painted bar in Tier 3+)
  const lintelH =
    tunnelCfg.grade === 'flagship'
      ? 0.34
      : tunnelCfg.grade === 'pro'
      ? 0.28
      : tunnelCfg.grade === 'regional'
      ? 0.24
      : 0.20;
  const portalLintel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(tunnelMouthW + jambW * 2.05, lintelH, 0.72)),
    tunnelCfg.grade === 'flagship' ? tunnelObsidianMat : tunnelTrimMat
  );
  portalLintel.position.set(0, tunnelMouthH + lintelH * 0.54, tunnelStandZ + 0.08);
  playerTunnelGroup.add(portalLintel);

  if (tunnelCfg.hasBrassTrim) {
    // Sleek gold crown cornice + glowing bottom lip strip across the flagship marquee
    const crownCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tunnelMouthW + jambW * 2.18, 0.06, 0.78)),
      tunnelBrassMat
    );
    crownCap.position.set(0, tunnelMouthH + lintelH + 0.04, tunnelStandZ + 0.09);
    const ledLipMat = trackMat(new THREE.MeshBasicMaterial({ color: accentPrimary }));
    nightGlowMaterials.push(ledLipMat);
    const ledLip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tunnelMouthW + jambW * 1.85, 0.045, 0.06)),
      ledLipMat
    );
    ledLip.position.set(0, tunnelMouthH + 0.04, tunnelStandZ + 0.44);
    playerTunnelGroup.add(crownCap, ledLip);
  }

  // Portal Header Signboard (Crest-flanked premium marquee in Tier 1-2, crisp plain text in Tier 3+)
  const tunnelSignTex = trackTex(
    createCurvaBannerTexture(
      tunnelCfg.signLabel,
      tunnelCfg.grade === 'flagship' ? tunnelDeepHex : accentPrimary,
      tunnelCfg.hasBrassTrim ? '#F59E0B' : safeHex(accentSecondary, '#F8FAFC'),
      '#FFFFFF',
      18,
      tunnelCfg.hasCrestMarquee ? homeBannerCrestOpts : undefined
    )
  );
  const signW = tunnelCfg.grade === 'flagship' ? tunnelMouthW + 0.36 : tunnelMouthW + 0.22;
  const signH =
    tunnelCfg.grade === 'flagship'
      ? 0.30
      : tunnelCfg.grade === 'pro'
      ? 0.25
      : tunnelCfg.grade === 'regional'
      ? 0.21
      : 0.18;
  const tunnelSignBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(signW, signH)),
    trackMat(new THREE.MeshBasicMaterial({ map: tunnelSignTex }))
  );
  tunnelSignBoard.position.set(0, tunnelMouthH + lintelH * 0.54, tunnelStandZ + 0.46);
  playerTunnelGroup.add(tunnelSignBoard);

  // 2. Pitchside Walkout Canopy — low-profile elliptical vault tucked cleanly below mouthHeight
  const canopyStartZ = tunnelStandZ + 0.28;
  const maxCanopyEndZ = dims.isOvalTrackBowl
    ? tunnelStandZ + 2.35
    : Math.min(tunnelPitchEdgeZ - 0.52, tunnelStandZ + 1.48);
  const fullCanopySpan = Math.max(0.75, maxCanopyEndZ - canopyStartZ);
  const canopyLen = Math.max(0.48, fullCanopySpan * tunnelCfg.canopyExtendFactor);
  const canopyEndZ = canopyStartZ + canopyLen;
  const canopyCenterZ = (canopyStartZ + canopyEndZ) * 0.5;
  const canopyW = tunnelMouthW * (tunnelCfg.grade === 'flagship' ? 0.88 : 0.84);
  const canopyRadius = canopyW * 0.5;
  // Squash arch vertically so apex stays strictly below portal lintel (never balloons above mouth!)
  const archSquashY = 0.38;
  const archRise = canopyRadius * archSquashY;
  const canopySpringY = Math.max(0.78, tunnelMouthH - archRise - 0.12);

  if (tunnelCfg.hasGlassCanopy) {
    // TIER 1 FLAGSHIP: Sculpted smoked-glass & brushed-aluminum cantilevered walkout pavilion
    const vaultGrp = new THREE.Group();
    vaultGrp.position.set(0, canopySpringY, canopyCenterZ);
    vaultGrp.scale.set(1, archSquashY, 1);
    const glassVault = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          canopyRadius,
          canopyRadius,
          canopyLen,
          16,
          1,
          true,
          0,
          Math.PI
        )
      ),
      tunnelGlassMat
    );
    glassVault.rotation.x = Math.PI / 2;
    glassVault.rotation.y = Math.PI / 2;
    vaultGrp.add(glassVault);
    playerTunnelGroup.add(vaultGrp);

    // Center club-colored spine crest beam along top of low-profile glass pavilion
    const spineBeam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.08, canopyLen + 0.10)),
      tunnelCanopyMat
    );
    spineBeam.position.set(0, canopySpringY + archRise + 0.02, canopyCenterZ);
    playerTunnelGroup.add(spineBeam);

    // Glazed smoked-glass side balustrades + obsidian base curbs + brushed brass handrails
    const curbH = 0.16;
    const glassWallH = Math.max(0.55, canopySpringY - curbH);
    for (const sx of [-1, 1]) {
      const curb = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, curbH, canopyLen + 0.06)),
        tunnelObsidianMat
      );
      curb.position.set(sx * canopyRadius, curbH * 0.5, canopyCenterZ);
      const glassWall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, glassWallH, canopyLen)),
        tunnelGlassMat
      );
      glassWall.position.set(sx * canopyRadius, curbH + glassWallH * 0.5, canopyCenterZ);
      const topRail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.10, 0.06, canopyLen + 0.08)),
        tunnelBrassMat
      );
      topRail.position.set(sx * canopyRadius, curbH + glassWallH, canopyCenterZ);
      playerTunnelGroup.add(curb, glassWall, topRail);
    }

    // Brushed-aluminum & gold architectural arch ribs matched to elliptical vault
    const flagshipRibCount = dims.isOvalTrackBowl ? 5 : 4;
    const hoopGeo = trackGeo(new THREE.TorusGeometry(canopyRadius + 0.03, 0.04, 6, 16, Math.PI));
    for (let r = 0; r <= flagshipRibCount; r++) {
      const f = r / flagshipRibCount;
      const hz = canopyStartZ + f * canopyLen;
      const hoop = new THREE.Mesh(
        hoopGeo,
        r === flagshipRibCount ? tunnelBrassMat : r % 2 === 0 ? tunnelSteelMat : tunnelCanopyMat
      );
      hoop.position.set(0, canopySpringY, hz);
      hoop.scale.set(1, archSquashY, 1);
      playerTunnelGroup.add(hoop);
    }
  } else if (tunnelCfg.hasAccordionCanopy) {
    // TIER 2 PRO & TIER 3-4 REGIONAL: Low-profile retractable ribbed accordion pitchside tunnel
    const ribCount =
      tunnelCfg.grade === 'regional'
        ? 3
        : dims.isOvalTrackBowl
        ? 5
        : 4;
    const vaultGrp = new THREE.Group();
    vaultGrp.position.set(0, canopySpringY, canopyCenterZ);
    vaultGrp.scale.set(1, archSquashY, 1);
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
      canopyShellMat
    );
    canopyShell.rotation.x = Math.PI / 2;
    canopyShell.rotation.y = Math.PI / 2;
    vaultGrp.add(canopyShell);
    playerTunnelGroup.add(vaultGrp);

    for (const sx of [-1, 1]) {
      const skirt = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, canopySpringY, canopyLen)),
        tunnelCanopyMat
      );
      skirt.position.set(sx * canopyRadius, canopySpringY * 0.5, canopyCenterZ);
      playerTunnelGroup.add(skirt);
    }

    const hoopGeo = trackGeo(new THREE.TorusGeometry(canopyRadius + 0.025, 0.035, 5, 14, Math.PI));
    for (let r = 0; r <= ribCount; r++) {
      const f = r / ribCount;
      const hz = canopyStartZ + f * canopyLen;
      const hoop = new THREE.Mesh(hoopGeo, r % 2 === 0 ? tunnelSteelMat : tunnelCanopyStripeMat);
      hoop.position.set(0, canopySpringY, hz);
      hoop.scale.set(1, archSquashY, 1);
      playerTunnelGroup.add(hoop);
    }
  } else {
    // TIER 5+ / GRASSROOTS: Simple flat metal rain hood overhang tucked strictly below the PLAYERS signboard
    const rainHood = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tunnelMouthW + 0.16, 0.065, canopyLen + 0.06)),
      tunnelObsidianMat
    );
    rainHood.position.set(0, tunnelMouthH - 0.04, canopyCenterZ + 0.14);
    rainHood.rotation.x = 0.06;
    playerTunnelGroup.add(rainHood);

    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.028, 0.032, tunnelMouthH - 0.02, 6)),
        tunnelObsidianMat
      );
      post.position.set(sx * (canopyRadius + 0.04), (tunnelMouthH - 0.02) * 0.5, canopyEndZ);
      const rail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.04, 0.045, canopyLen)),
        tunnelObsidianMat
      );
      rail.position.set(sx * (canopyRadius + 0.04), 0.52, canopyCenterZ);
      playerTunnelGroup.add(post, rail);
    }
  }

  // 3. Pitch Walkout Carpet + VIP Stanchions & Press Plinths (Tier 1-2)
  const carpetStartZ = tunnelStandZ - 0.12;
  const carpetEndZ = tunnelPitchEdgeZ;
  const carpetLen = Math.max(1.1, carpetEndZ - carpetStartZ);
  const carpetCenterZ = (carpetStartZ + carpetEndZ) * 0.5;
  const carpetW = canopyW * (tunnelCfg.grade === 'grassroots' ? 0.72 : 0.86);
  const carpetMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(carpetW, carpetLen)),
    tunnelCarpetMat
  );
  carpetMesh.rotation.x = -Math.PI / 2;
  carpetMesh.position.set(0, 0.032, carpetCenterZ);
  playerTunnelGroup.add(carpetMesh);

  for (const sx of [-1, 1]) {
    const trimLine = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(tunnelCfg.grade === 'flagship' ? 0.09 : 0.06, carpetLen)),
      tunnelCarpetBorderMat
    );
    trimLine.rotation.x = -Math.PI / 2;
    trimLine.position.set(sx * (carpetW * 0.5 + 0.04), 0.034, carpetCenterZ);
    playerTunnelGroup.add(trimLine);
  }

  // VIP Brass/Chrome Walkout Stanchions & Velvet Ropes (Tier 1 & Tier 2 only)
  if (tunnelCfg.hasVipStanchions && tunnelCfg.stanchionPairs > 0) {
    const stanchionStartZ = canopyEndZ + 0.12;
    const stanchionEndZ = Math.max(stanchionStartZ + 0.32, tunnelPitchEdgeZ - 0.22);
    const postMat = tunnelCfg.hasBrassTrim ? tunnelBrassMat : tunnelSteelMat;
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.048, 0.44, 7));
    const finialGeo = trackGeo(new THREE.SphereGeometry(0.048, 7, 6));
    const ropeSpan = stanchionEndZ - stanchionStartZ;

    for (const sx of [-1, 1]) {
      const px = sx * (carpetW * 0.5 + 0.18);
      for (let i = 0; i < tunnelCfg.stanchionPairs; i++) {
        const t = tunnelCfg.stanchionPairs === 1 ? 0.5 : i / (tunnelCfg.stanchionPairs - 1);
        const pz = stanchionStartZ + t * ropeSpan;
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, 0.22, pz);
        const finial = new THREE.Mesh(finialGeo, postMat);
        finial.position.set(px, 0.46, pz);
        playerTunnelGroup.add(post, finial);
      }
      if (ropeSpan > 0.22) {
        const rope = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.028, 0.032, ropeSpan)),
          tunnelTrimMat
        );
        rope.position.set(px, 0.36, (stanchionStartZ + stanchionEndZ) * 0.5);
        playerTunnelGroup.add(rope);
      }
    }
  }

  // Flanking Dark-Glass Sponsor/Press Plinths (Tier 1 Flagship only, strictly inside tunnelClearHalf = 2.35)
  if (tunnelCfg.hasPressPlinths) {
    for (const sx of [-1, 1]) {
      const plinthX = sx * Math.min(1.62, canopyRadius + 0.46);
      const pressBoard = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.58, 0.10)),
        tunnelObsidianMat
      );
      pressBoard.position.set(plinthX, 0.29, tunnelStandZ + 0.54);
      const pressAccent = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.08, 0.12)),
        tunnelBrassMat
      );
      pressAccent.position.set(plinthX, 0.54, tunnelStandZ + 0.54);
      playerTunnelGroup.add(pressBoard, pressAccent);
    }
  }

  // Match Ball Plinth at Halfway Touchline (Illuminated flagship pedestal in Tier 1 -> modest painted stand in Tier 3+)
  const ballPlinthH = tunnelCfg.hasIlluminatedBallPlinth ? 0.42 : tunnelCfg.grade === 'grassroots' ? 0.30 : 0.36;
  const ballPlinth = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.15, ballPlinthH, 8)),
    tunnelCfg.hasIlluminatedBallPlinth ? tunnelObsidianMat : tunnelSteelMat
  );
  ballPlinth.position.set(canopyW * 0.58 + 0.12, ballPlinthH * 0.5, tunnelPitchEdgeZ - 0.22);
  playerTunnelGroup.add(ballPlinth);
  footballPitchProps.push(ballPlinth);

  if (tunnelCfg.hasIlluminatedBallPlinth) {
    const collarMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FDE047' }));
    nightGlowMaterials.push(collarMat);
    const collar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10)),
      collarMat
    );
    collar.position.set(canopyW * 0.58 + 0.12, ballPlinthH + 0.015, tunnelPitchEdgeZ - 0.22);
    playerTunnelGroup.add(collar);
    footballPitchProps.push(collar);
  }

  scene.add(playerTunnelGroup);

  // Tier-authentic Home & Away Team Dugouts flanking the Player Entrance Tunnel
  const dugoutCfg = resolveDugoutTierConfig(config.club.tier, dims.isAmateurGround);
  const dugoutMat = makeToon(
    dugoutCfg.grade === 'grassroots'
      ? '#78350F'
      : dugoutCfg.grade === 'regional'
      ? '#475569'
      : '#1E293B'
  );
  const dugoutSeatMat = makeToon(
    dugoutCfg.grade === 'grassroots' ? '#92400E' : accentPrimary
  );
  const dugoutGlassMat = trackMat(
    new THREE.MeshToonMaterial({
      color: dugoutCfg.grade === 'flagship' ? '#94A3B8' : '#CBD5E1',
      gradientMap: toonGrad,
      transparent: true,
      opacity: dugoutCfg.grade === 'flagship' ? 0.68 : 0.72,
    })
  );
  const dugoutRoofMat = makeToon(
    dugoutCfg.grade === 'regional'
      ? '#64748B'
      : dugoutCfg.grade === 'grassroots'
      ? '#7C2D12'
      : accentPrimary
  );
  const dugoutLedMat = dugoutCfg.hasLedTrim
    ? trackMat(new THREE.MeshBasicMaterial({ color: accentSecondary === accentPrimary ? '#38BDF8' : accentSecondary }))
    : null;
  const dugoutZ = -(dims.pitchHalfZ + 0.96);
  const waterCrateMat = makeToon('#0284C7');
  const bottleCapMat = makeToon('#E0F2FE');
  const ballBagMat = makeToon('#0F172A');
  const coneMat = makeToon('#F97316');
  const sharedCrateGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.24, 0.30));
  const sharedBottleGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 6));
  const sharedConeGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.18, 6));
  const sharedBagGeo = trackGeo(new THREE.CylinderGeometry(0.20, 0.18, 0.44, 8));
  const sharedWoodSlatGeo = trackGeo(new THREE.BoxGeometry(dugoutCfg.roofWidth - 0.1, 0.14, 0.09));
  const sharedTechAreaMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F8FAFC' }));

  for (const dx of [-4.65, 4.65]) {
    const rw = dugoutCfg.roofWidth;
    const rh = dugoutCfg.roofHeight;
    // Human-scale shelter canopy giving seated bench players clean headroom under the roof
    if (dugoutCfg.hasWoodenShelter) {
      // Rustic grassroots wooden lean-to back slats + timber posts + compact sloped rain awning
      const postGeo = trackGeo(new THREE.BoxGeometry(0.09, rh, 0.09));
      const postL = new THREE.Mesh(postGeo, dugoutMat);
      postL.position.set(dx - rw * 0.44, rh * 0.5, dugoutZ - 0.38);
      const postR = new THREE.Mesh(postGeo, dugoutMat);
      postR.position.set(dx + rw * 0.44, rh * 0.5, dugoutZ - 0.38);
      const slatLo = new THREE.Mesh(sharedWoodSlatGeo, dugoutSeatMat);
      slatLo.position.set(dx, 0.56, dugoutZ - 0.38);
      const slatHi = new THREE.Mesh(sharedWoodSlatGeo, dugoutSeatMat);
      slatHi.position.set(dx, 0.88, dugoutZ - 0.38);
      const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw - 0.25, 0.12, 0.52)), dugoutSeatMat);
      bench.position.set(dx, 0.32, dugoutZ - 0.04);
      const legL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.10, 0.30, 0.42)), dugoutMat);
      legL.position.set(dx - rw * 0.36, 0.15, dugoutZ - 0.04);
      const legR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.10, 0.30, 0.42)), dugoutMat);
      legR.position.set(dx + rw * 0.36, 0.15, dugoutZ - 0.04);
      const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw, 0.08, 0.96)), dugoutRoofMat);
      awning.position.set(dx, rh, dugoutZ + 0.02);
      awning.rotation.x = 0.14;
      scene.add(postL, postR, slatLo, slatHi, bench, legL, legR, awning);
      footballPitchProps.push(postL, postR, slatLo, slatHi, bench, legL, legR, awning);
    } else if (dugoutCfg.hasCorrugatedRoof) {
      // Regional painted corrugated-steel shelter + timber slat bench (no glass side walls)
      const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw - 0.08, rh - 0.06, 0.12)), dugoutMat);
      backWall.position.set(dx, (rh - 0.06) * 0.5, dugoutZ - 0.40);
      const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw - 0.28, 0.34, 0.56)), dugoutSeatMat);
      bench.position.set(dx, 0.17, dugoutZ - 0.04);
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw, 0.10, 1.06)), dugoutRoofMat);
      canopy.position.set(dx, rh, dugoutZ + 0.04);
      canopy.rotation.x = 0.11;
      const ribMat = makeToon('#334155');
      const rib1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw, 0.035, 0.08)), ribMat);
      rib1.position.set(dx, rh + 0.055, dugoutZ - 0.22);
      rib1.rotation.x = 0.11;
      const rib2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw, 0.035, 0.08)), ribMat);
      rib2.position.set(dx, rh + 0.055, dugoutZ + 0.20);
      rib2.rotation.x = 0.11;
      scene.add(backWall, bench, canopy, rib1, rib2);
      footballPitchProps.push(backWall, bench, canopy, rib1, rib2);
    } else {
      // Pro & Flagship smoked-glass dugout shelters (+ LED trim & padded club seats in Tier 1)
      const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw - 0.1, rh - 0.04, 0.14)), dugoutMat);
      backWall.position.set(dx, (rh - 0.04) * 0.5, dugoutZ - 0.42);
      const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw - 0.3, 0.38, 0.62)), dugoutSeatMat);
      bench.position.set(dx, 0.19, dugoutZ - 0.04);
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw, 0.12, 1.12)), dugoutRoofMat);
      canopy.position.set(dx, rh, dugoutZ + 0.06);
      const sideGlassL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, rh - 0.08, 0.98)), dugoutGlassMat);
      sideGlassL.position.set(dx - (rw * 0.5 - 0.09), (rh - 0.04) * 0.5, dugoutZ);
      const sideGlassR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, rh - 0.08, 0.98)), dugoutGlassMat);
      sideGlassR.position.set(dx + (rw * 0.5 - 0.09), (rh - 0.04) * 0.5, dugoutZ);
      scene.add(backWall, bench, canopy, sideGlassL, sideGlassR);
      footballPitchProps.push(backWall, bench, canopy, sideGlassL, sideGlassR);

      if (dugoutCfg.hasPaddedSeats) {
        const seatPadGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.52, 0.10));
        const seatPadMat = makeToon('#0F172A');
        for (const ox of [-1.05, -0.35, 0.35, 1.05]) {
          const pad = new THREE.Mesh(seatPadGeo, seatPadMat);
          pad.position.set(dx + ox, 0.56, dugoutZ - 0.30);
          scene.add(pad);
          footballPitchProps.push(pad);
        }
      }
      if (dugoutLedMat) {
        const ledStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rw - 0.12, 0.055, 0.04)), dugoutLedMat);
        ledStrip.position.set(dx, rh - 0.04, dugoutZ + 0.62);
        scene.add(ledStrip);
        footballPitchProps.push(ledStrip);
      }
    }

    // Grassroots/Touchline props: water crate (all tiers), ball bag + training cones (lower tiers)
    const sideSign = dx < 0 ? -1 : 1;
    const propX = dx + sideSign * (rw * 0.5 + 0.42);
    if (dugoutCfg.hasWaterCrate) {
      const crate = new THREE.Mesh(sharedCrateGeo, waterCrateMat);
      crate.position.set(propX, 0.12, dugoutZ + 0.16);
      const b1 = new THREE.Mesh(sharedBottleGeo, bottleCapMat);
      b1.position.set(propX - 0.09, 0.28, dugoutZ + 0.16);
      const b2 = new THREE.Mesh(sharedBottleGeo, bottleCapMat);
      b2.position.set(propX + 0.09, 0.28, dugoutZ + 0.16);
      scene.add(crate, b1, b2);
      footballPitchProps.push(crate, b1, b2);
    }
    if (dugoutCfg.hasBallBag) {
      const bag = new THREE.Mesh(sharedBagGeo, ballBagMat);
      bag.position.set(propX + sideSign * 0.36, 0.22, dugoutZ - 0.12);
      bag.rotation.z = sideSign * 0.18;
      scene.add(bag);
      footballPitchProps.push(bag);
    }
    if (dugoutCfg.hasTrainingCones) {
      const cOffs = [-0.18, 0.04, 0.24];
      for (let ci = 0; ci < cOffs.length; ci++) {
        const cone = new THREE.Mesh(sharedConeGeo, coneMat);
        cone.position.set(propX + sideSign * (0.28 + cOffs[ci] * 0.7), 0.09, dugoutZ + 0.42 + (ci % 2) * 0.14);
        scene.add(cone);
        footballPitchProps.push(cone);
      }
    }

    // Painted White Technical Area box directly in front of each dugout (FIFA Law 1)
    const taWidth = 3.20;
    const taZFront = -(dims.pitchHalfZ + 0.16);
    const taZBack = -(dims.pitchHalfZ + 0.62);
    const taDepth = Math.abs(taZBack - taZFront);
    const taZMid = (taZFront + taZBack) * 0.5;
    const taLineW = 0.055;
    const taFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(taWidth, taLineW)), sharedTechAreaMat);
    taFront.rotation.x = -Math.PI / 2;
    taFront.position.set(dx, 0.028, taZFront);
    const taBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(taWidth, taLineW)), sharedTechAreaMat);
    taBack.rotation.x = -Math.PI / 2;
    taBack.position.set(dx, 0.028, taZBack);
    const taLeft = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(taLineW, taDepth)), sharedTechAreaMat);
    taLeft.rotation.x = -Math.PI / 2;
    taLeft.position.set(dx - taWidth * 0.5, 0.028, taZMid);
    const taRight = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(taLineW, taDepth)), sharedTechAreaMat);
    taRight.rotation.x = -Math.PI / 2;
    taRight.position.set(dx + taWidth * 0.5, 0.028, taZMid);
    scene.add(taFront, taBack, taLeft, taRight);
    footballPitchProps.push(taFront, taBack, taLeft, taRight);
  }

  // Subtle Pitch Wear Decals (goalmouths, penalty spots, center circle; ZERO polygonOffset slope bias!)
  let wearTex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const wc = document.createElement('canvas');
    wc.width = 64;
    wc.height = 64;
    const wctx = wc.getContext('2d');
    if (wctx) {
      const grad = wctx.createRadialGradient(32, 32, 3, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      wctx.fillStyle = grad;
      wctx.fillRect(0, 0, 64, 64);
    }
    wearTex = trackTex(new THREE.CanvasTexture(wc));
    wearTex.colorSpace = THREE.SRGBColorSpace;
  }
  const wearGoalMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#7A6340',
      map: wearTex,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    })
  );
  const wearSpotMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#7A6340',
      map: wearTex,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    })
  );
  const wearCenterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#7A6340',
      map: wearTex,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
    })
  );
  const wearGoalGeo = trackGeo(new THREE.PlaneGeometry(2.6, 4.9));
  const wearSpotGeo = trackGeo(new THREE.PlaneGeometry(1.7, 1.7));
  const wearCenterGeo = trackGeo(new THREE.PlaneGeometry(5.2, 4.8));
  for (const s of [-1, 1]) {
    const gm = new THREE.Mesh(wearGoalGeo, wearGoalMat);
    gm.rotation.x = -Math.PI / 2;
    gm.position.set(s * (paintedGoalLineX - 0.95), 0.024, 0);
    const sp = new THREE.Mesh(wearSpotGeo, wearSpotMat);
    sp.rotation.x = -Math.PI / 2;
    sp.position.set(s * (paintedGoalLineX - 3.65), 0.024, 0);
    scene.add(gm, sp);
    footballPitchProps.push(gm, sp);
  }
  const wcMesh = new THREE.Mesh(wearCenterGeo, wearCenterMat);
  wcMesh.rotation.x = -Math.PI / 2;
  wcMesh.position.set(0, 0.024, 0);
  scene.add(wcMesh);
  footballPitchProps.push(wcMesh);

  let lastWearKey = '';
  const updatePitchWear = (seasonProgress: number, isRain: boolean, isSnow = false) => {
    const p = resolvePitchWearProfile({ tier: config.club.tier, seasonProgress, isRain, isSnow });
    const key = `${p.goalmouthOpacity}|${p.penaltySpotOpacity}|${p.centerOpacity}|${p.tintHex}`;
    if (key === lastWearKey) return;
    lastWearKey = key;
    wearGoalMat.opacity = p.goalmouthOpacity;
    wearSpotMat.opacity = p.penaltySpotOpacity;
    wearCenterMat.opacity = p.centerOpacity;
    wearGoalMat.color.set(p.tintHex);
    wearSpotMat.color.set(p.tintHex);
    wearCenterMat.color.set(p.tintHex);
  };
  updatePitchWear(0.35, false, false);

  // Pitchside VAR Review Monitor (Tier 1-2 only, beside the 4th official)
  let varScreenMat: THREE.MeshBasicMaterial | null = null;
  if (shouldShowVarMonitor(config.club.tier, dims.isAmateurGround)) {
    const varGroup = new THREE.Group();
    varGroup.position.set(-1.95, 0, -(dims.pitchHalfZ + 0.72));
    const standMat = makeToon('#0F172A');
    const pedestal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.88, 0.14)), standMat);
    pedestal.position.y = 0.44;
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.38)), standMat);
    base.position.y = 0.03;
    const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.46, 0.22)), standMat);
    hood.position.set(0, 0.94, 0.04);
    hood.rotation.x = -0.22;
    varScreenMat = trackMat(new THREE.MeshBasicMaterial({ color: '#1E293B' }));
    const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.56, 0.34)), varScreenMat);
    screen.position.set(0, 0.94, 0.155);
    screen.rotation.x = -0.22;
    varGroup.add(base, pedestal, hood, screen);
    scene.add(varGroup);
    footballPitchProps.push(varGroup);
  }

  // Lightweight Aerial Camera Blimp (toggled on & orbited during Tier 1 marquee derbies/finals/World Cup)
  const blimpGroup = new THREE.Group();
  blimpGroup.visible = false;
  const blimpHullMat = makeToon('#F8FAFC');
  const blimpAccentMat = makeToon(accentPrimary);
  const blimpGondolaMat = makeToon('#1E293B');
  const blimpGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38BDF8' }));
  const hull = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.15, 14, 10)), blimpHullMat);
  hull.scale.set(2.25, 0.88, 0.92);
  const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.22, 1.98)), blimpAccentMat);
  stripe.position.y = 0.02;
  const finGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.72, 0.08));
  const finTop = new THREE.Mesh(finGeo, blimpAccentMat);
  finTop.position.set(-2.05, 0.65, 0);
  const finBot = new THREE.Mesh(finGeo, blimpAccentMat);
  finBot.position.set(-2.05, -0.58, 0);
  const finL = new THREE.Mesh(finGeo, blimpAccentMat);
  finL.rotation.x = Math.PI / 2;
  finL.position.set(-2.05, 0, 0.68);
  const finR = new THREE.Mesh(finGeo, blimpAccentMat);
  finR.rotation.x = Math.PI / 2;
  finR.position.set(-2.05, 0, -0.68);
  const gondola = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.34, 0.42)), blimpGondolaMat);
  gondola.position.set(0.1, -1.08, 0);
  const bellyLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.08, 0.44)), blimpGlowMat);
  bellyLed.position.set(0.1, -1.21, 0);
  blimpGroup.add(hull, stripe, finTop, finBot, finL, finR, gondola, bellyLed);
  blimpGroup.position.set(0, dims.standHeight + 13.5, 0);
  scene.add(blimpGroup);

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
    // On rectangular bowls, match the 0.44-0.46m parapet rail height so banners drape cleanly right at the rail lip.
    const ledH = dims.isOvalTrackBowl ? 0.58 : 0.44;
    const ledY = dims.isOvalTrackBowl ? 0.32 : 0.22;
    const halfNorthLedSpan = Math.max(4, dims.pitchHalfX - 1.7);
    const northLedLeft = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(halfNorthLedSpan, ledH)),
      ledMat
    );
    northLedLeft.position.set(-(1.95 + halfNorthLedSpan * 0.5), ledY, ledNorthZ);
    const northLedRight = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(halfNorthLedSpan, ledH)),
      ledMat
    );
    northLedRight.position.set(1.95 + halfNorthLedSpan * 0.5, ledY, ledNorthZ);
    scene.add(northLedLeft, northLedRight);

    const homeLed = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(dims.pitchHalfZ * 2 + 0.6, ledH)),
      ledMat
    );
    homeLed.rotation.y = Math.PI / 2;
    homeLed.position.set(-ledEndX, ledY, 0);
    scene.add(homeLed);

    const awayLed = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(dims.pitchHalfZ * 2 + 0.6, ledH)),
      ledMat
    );
    awayLed.rotation.y = -Math.PI / 2;
    awayLed.position.set(ledEndX, ledY, 0);
    scene.add(awayLed);
  }

  // =========================================================================
  // 4. 3D STADIUM SLEEK ARCHITECTURAL BOWL, TIERS, PARAPETS & EXTERIOR CLADDING
  // =========================================================================
  // Warm poured-concrete terrace bowl (matches USM98 North Star) with positive polygonOffset
  // so seats, fans, stair treads, and terrace risers never z-fight against sloped concrete geometry
  const concreteStepMat = makeToon('#9E9B92', {
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const curvaBannerMaterials: THREE.MeshBasicMaterial[] = [];
  const capoDrumMeshes: THREE.Mesh[] = [];
  const defaultCurvaBannerTex = trackTex(
    createCurvaBannerTexture(
      `${getShortCurvaName(config.club.name)} CURVA`,
      bannerTheme.primary,
      bannerTheme.secondary,
      bannerTheme.bannerText,
      18,
      homeBannerCrestOpts
    )
  );
  defaultCurvaBannerTex.anisotropy = maxAnisotropy;
  const rareCurvaBannerTexCache = new Map<string, THREE.CanvasTexture>();
  const getRareCurvaBannerTex = (event?: ActiveRareStadiumEvent | null): THREE.CanvasTexture => {
    if (!event) return defaultCurvaBannerTex;
    const cacheKey = `${event.type}:${event.bannerText}`;
    const cached = rareCurvaBannerTexCache.get(cacheKey);
    if (cached) return cached;
    let tex: THREE.CanvasTexture;
    if (event.type === 'ultra_strike') {
      // Stark black-on-white protest banner with crimson warning bars
      tex = trackTex(
        createCurvaBannerTexture(event.bannerText || 'CURVA BOYCOTT · DIRECTOR OUT', '#F8FAFC', '#DC2626', '#0F172A', 30)
      );
    } else if (event.type === 'stadium_ban') {
      // Dark disciplinary closed-doors banner
      tex = trackTex(
        createCurvaBannerTexture(event.bannerText || 'CLOSED DOORS · STADIUM BAN', '#0F172A', '#E11D48', '#F8FAFC', 30)
      );
    } else if (event.type === 'corporate_sponsor_summit') {
      // Luxury obsidian & champagne-gold VIP Gala banner for Executive Hospitality Sponsor Summit
      tex = trackTex(
        createCurvaBannerTexture(event.bannerText || 'GLOBAL SPONSOR SUMMIT · VIP GALA', '#111827', '#F59E0B', '#FEF3C7', 28)
      );
    } else {
      // Royal championship gold commemorative banner for Club Legend Testimonial
      tex = trackTex(
        createCurvaBannerTexture(event.bannerText || 'CLUB LEGEND TESTIMONIAL', '#78350F', '#FACC15', '#FEF9C3', 30)
      );
    }
    tex.anisotropy = maxAnisotropy;
    rareCurvaBannerTexCache.set(cacheKey, tex);
    return tex;
  };

  // Club-matched or user-customized exterior stadium cladding; authentic original facades for iconic venues unless custom color is active!
  const exteriorWallHex = initialPalette.exteriorWallHex;

  let exteriorWallMat: THREE.MeshToonMaterial;
  let currentEtfeTex: THREE.Texture | null = null;
  let hasTexturedRegionalFacade = false;
  if (effectiveFacadeStyle === 'etfe_diamond_cushions') {
    const etfeAccent = hasCustomStadiumColor
      ? customPrimaryHex
      : iconic?.accentPrimary || bannerTheme.primary;
    currentEtfeTex = trackTex(createEtfeDiamondTexture(etfeAccent));
    etfeShellMat = trackMat(
      new THREE.MeshToonMaterial({
        map: currentEtfeTex,
        color: '#FFFFFF',
        emissive: new THREE.Color(
          safeHex(hasCustomStadiumColor ? nightGlowHex : iconic?.nightGlowColor || bannerTheme.primary, '#DC2626')
        ),
        emissiveIntensity: 0.22,
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    );
    exteriorWallMat = etfeShellMat;
  } else {
    const regionalTex = createRegionalFacadeTexture(
      effectiveFacadeStyle,
      exteriorWallHex,
      accentPrimary
    );
    if (regionalTex) {
      hasTexturedRegionalFacade = true;
      const trackedRegionalTex = trackTex(regionalTex);
      exteriorWallMat = trackMat(
        new THREE.MeshToonMaterial({
          map: trackedRegionalTex,
          color: '#FFFFFF',
          gradientMap: toonGrad,
          side: THREE.DoubleSide,
        })
      );
    } else {
      exteriorWallMat = makeToon(exteriorWallHex, { side: THREE.DoubleSide });
    }
  }
  const fasciaPrimaryMat = makeToon(initialPalette.fasciaPrimaryHex);
  const fasciaSecondaryMat = makeToon(initialPalette.fasciaSecondaryHex);
  const trimSteelMat = makeToon('#838078');
  const trussDarkSteelMat = makeToon('#6E6C64');
  const trussChordLightMat = makeToon('#B5B2A8');
  const rimSilverMat = makeToon('#DDDAD0');
  // Outer roof lip accent matches the stadium's custom or club palette (never hardcoded cyan)
  const rimEdgeMat = makeToon(initialPalette.rimEdgeHex);

  // Distinct Architectural Roof Surface Materials (white membrane, brushed aluminium, or translucent glass)
  const activeRoofSurface = resolveStadiumRoofSurface({
    customRoof,
    roofMaterial: customRoofMaterial,
    clubId: config.club?.id,
    clubName: config.club?.name,
    roofLandmark: effectiveRoofLandmark,
    isRoundedBowl: dims.isRoundedBowl,
    isOvalTrackBowl: dims.isOvalTrackBowl,
    tier: config.club?.tier,
  });
  const roofSurfaceSpec = resolveStadiumRoofSurfaceSpec(activeRoofSurface);
  const roofCanvases = createStandingSeamRoofCanvases(
    Math.abs((config.club?.id || 17) * 7 + (config.club?.tier || 1) * 13),
    activeRoofSurface
  );
  let roofAlbedoTex: THREE.CanvasTexture | null = null;
  let roofBumpTex: THREE.CanvasTexture | null = null;
  let roofSoffitTex: THREE.CanvasTexture | null = null;
  if (roofCanvases) {
    roofAlbedoTex = trackTex(new THREE.CanvasTexture(roofCanvases.albedo));
    roofAlbedoTex.colorSpace = THREE.SRGBColorSpace;
    roofAlbedoTex.wrapS = THREE.RepeatWrapping;
    roofAlbedoTex.wrapT = THREE.ClampToEdgeWrapping;
    roofAlbedoTex.repeat.set(3, 1);
    roofAlbedoTex.anisotropy = 4;

    roofBumpTex = trackTex(new THREE.CanvasTexture(roofCanvases.bump));
    roofBumpTex.wrapS = THREE.RepeatWrapping;
    roofBumpTex.wrapT = THREE.ClampToEdgeWrapping;
    roofBumpTex.repeat.set(3, 1);
    roofBumpTex.anisotropy = 4;

    roofSoffitTex = trackTex(new THREE.CanvasTexture(roofCanvases.soffit));
    roofSoffitTex.colorSpace = THREE.SRGBColorSpace;
    roofSoffitTex.wrapS = THREE.RepeatWrapping;
    roofSoffitTex.wrapT = THREE.ClampToEdgeWrapping;
    roofSoffitTex.repeat.set(3, 1);
  }
  const roofRenderCfg = resolveStadiumRoofRenderConfig(activeRoofSurface);
  const glassRoofMeshes: THREE.Object3D[] = [];
  const roofMetalDeckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: roofSurfaceSpec.color,
      map: roofAlbedoTex || undefined,
      bumpMap: roofBumpTex || undefined,
      bumpScale: roofBumpTex ? roofSurfaceSpec.bumpScale : 0,
      emissive: new THREE.Color(roofSurfaceSpec.emissive),
      emissiveIntensity: roofSurfaceSpec.emissiveIntensity,
      roughness: roofSurfaceSpec.roughness,
      metalness: roofSurfaceSpec.metalness,
      transparent: roofSurfaceSpec.transparent,
      opacity: roofSurfaceSpec.opacity,
      depthWrite: !roofSurfaceSpec.transparent,
      polygonOffset: roofRenderCfg.polygonOffset,
      polygonOffsetFactor: roofRenderCfg.polygonOffsetFactor,
      polygonOffsetUnits: roofRenderCfg.polygonOffsetUnits,
      side: THREE.DoubleSide,
    })
  );
  const roofSoffitDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: roofSurfaceSpec.soffitColor,
      map: roofSoffitTex || undefined,
      roughness: activeRoofSurface === 'glass' ? 0.32 : 0.88,
      metalness: activeRoofSurface === 'glass' ? 0.2 : 0.08,
      transparent: activeRoofSurface === 'glass',
      opacity: activeRoofSurface === 'glass' ? 0.28 : 1,
      depthWrite: activeRoofSurface !== 'glass',
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      side: THREE.DoubleSide,
    })
  );
  const roofFasciaMat = makeToon(roofSurfaceSpec.fasciaColor);
  const roofRidgeMat = makeToon(roofSurfaceSpec.ridgeColor);
  const roofRibMat = makeToon(roofSurfaceSpec.ribColor);

  // Helper to build a curved vertical banner ribbon hugging the elliptical oval inner parapet
  const buildOvalArcBannerGeo = (
    rx: number,
    rz: number,
    thetaStart: number,
    thetaEnd: number,
    yBottom: number,
    yTop: number,
    segments = 12
  ): THREE.BufferGeometry => {
    const data = buildEllipticalArcRibbonData(rx, rz, thetaStart, thetaEnd, yBottom, yTop, segments);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geo.setIndex(data.indices);
    return trackGeo(geo);
  };

  // Curved banner ribbon whose bottom/top follow a variable elliptical height function (upper-tier & top-railing banners)
  const buildOvalSlopedArcBannerGeo = (
    rx: number,
    rz: number,
    thetaStart: number,
    thetaEnd: number,
    evalYBottom: (sinT: number) => number,
    evalYTop: (sinT: number) => number,
    segments = 10
  ): THREE.BufferGeometry => {
    const positions = new Float32Array((segments + 1) * 2 * 3);
    const uvs = new Float32Array((segments + 1) * 2 * 2);
    const indices: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const theta = thetaStart + u * (thetaEnd - thetaStart);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const x = cosT * rx;
      const z = sinT * rz;
      const yb = evalYBottom(sinT);
      const yt = evalYTop(sinT);
      const bIdx = i * 2;
      positions[bIdx * 3] = x;
      positions[bIdx * 3 + 1] = yb;
      positions[bIdx * 3 + 2] = z;
      uvs[bIdx * 2] = u;
      uvs[bIdx * 2 + 1] = 0;

      const tIdx = bIdx + 1;
      positions[tIdx * 3] = x;
      positions[tIdx * 3 + 1] = yt;
      positions[tIdx * 3 + 2] = z;
      uvs[tIdx * 2] = u;
      uvs[tIdx * 2 + 1] = 1;

      if (i < segments) {
        const a = bIdx;
        const b = bIdx + 2;
        const c = bIdx + 1;
        const d = bIdx + 3;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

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

  // Helper to build a pitched standing-seam curved/elliptical architectural roof deck with fascia,
  // shadowed underside soffit, raised ridge spine, and transverse radial structural bay ribs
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
    closedU = false,
    opts?: {
      thickness?: number;
      pitchRise?: number;
      ridgeExtraH?: number;
      ribCount?: number;
    }
  ) => {
    const useSeamMat = roofMat === rimSilverMat ? roofMetalDeckMat : roofMat;
    const thickness = opts?.thickness ?? 0.36;
    const pitchRise = opts?.pitchRise ?? 0.54;
    const ridgeExtraH = opts?.ridgeExtraH ?? 0.14;

    // 1. Pitched top standing-seam metal / glazed skylight roof deck
    const topDeck = buildLoftedRingMesh(
      uSegs,
      2,
      (u, v) => {
        const a = evalArc(u);
        if (v === 0) return [a.inX, a.y + thickness * 0.48, a.inZ];
        return [a.outX, a.y + thickness * 0.48 + pitchRise, a.outZ];
      },
      flipWinding,
      useSeamMat,
      closedU
    );
    if (useSeamMat === roofMetalDeckMat && roofRenderCfg.renderOrder > 0) {
      topDeck.renderOrder = roofRenderCfg.renderOrder;
      glassRoofMeshes.push(topDeck);
    }
    scene.add(topDeck);

    // 2. Shadowed underside soffit ceiling deck (omitted on translucent glass roofs to avoid double-shaded interior tint)
    if (!roofRenderCfg.skipSoffit) {
      const botDeck = buildLoftedRingMesh(
        uSegs,
        2,
        (u, v) => {
          const a = evalArc(u);
          if (v === 0) return [a.inX, a.y - thickness * 0.46, a.inZ];
          return [a.outX, a.y - thickness * 0.25 + pitchRise * 0.72, a.outZ];
        },
        !flipWinding,
        roofSoffitDarkMat,
        closedU
      );
      scene.add(botDeck);
    }

    // Helper for clean non-coplanar radial nudge on rim & halo strips (eliminates edge flickering / z-fighting)
    const radialNudge = (x: number, z: number, delta: number): [number, number] => {
      const len = Math.hypot(x, z) || 1;
      return [x + (x / len) * delta, z + (z / len) * delta];
    };

    // 3. Thick architectural outer parapet / rear fascia sealing the elevated roof edge
    const outerFascia = buildLoftedRingMesh(
      uSegs,
      2,
      (u, v) => {
        const a = evalArc(u);
        if (v === 0) return [a.outX, a.y - thickness * 0.35 + pitchRise * 0.7, a.outZ];
        return [a.outX, a.y + thickness * 0.56 + pitchRise + ridgeExtraH, a.outZ];
      },
      flipWinding,
      roofFasciaMat,
      closedU
    );
    scene.add(outerFascia);

    // 4. Crisp front leading fascia overhang + subtle club-color inner trim strip (radially offset to prevent z-fighting)
    const frontFascia = buildLoftedRingMesh(
      uSegs,
      2,
      (u, v) => {
        const a = evalArc(u);
        return [a.inX, a.y + (v === 0 ? -thickness * 0.55 : thickness * 0.52), a.inZ];
      },
      !flipWinding,
      roofFasciaMat,
      closedU
    );
    scene.add(frontFascia);

    const halo = buildLoftedRingMesh(
      uSegs,
      2,
      (u, v) => {
        const a = evalArc(u);
        const [hx, hz] = radialNudge(a.inX, a.inZ, -0.045);
        return [hx, a.y - thickness * 0.56 + (v === 0 ? -0.14 : 0.08), hz];
      },
      !flipWinding,
      haloMat,
      closedU
    );
    scene.add(halo);

    // 5. Crisp metallic outer gutter / highlight rim (radially offset outward so it never z-fights outerFascia)
    const outerRim = buildLoftedRingMesh(
      uSegs,
      2,
      (u, v) => {
        const a = evalArc(u);
        const [rx, rz] = radialNudge(a.outX, a.outZ, 0.055);
        return [rx, a.y + thickness * 0.52 + pitchRise + ridgeExtraH - 0.14 + (v === 0 ? 0.0 : 0.12), rz];
      },
      flipWinding,
      rimEdgeMat,
      closedU
    );
    scene.add(outerRim);

    // 6. Raised radial transverse portal ribs evenly distributed across closed rings and open arcs (including both ends)
    const ribCount =
      opts?.ribCount ??
      (closedU ? (uSegs >= 84 ? 24 : 18) : Math.min(8, Math.max(3, Math.floor(uSegs / 3))));
    const ribLoopCount = closedU ? ribCount : ribCount + 1;
    for (let r = 0; r < ribLoopCount; r++) {
      const u = closedU
        ? Math.round((r / ribCount) * uSegs) % uSegs
        : Math.round((r / ribCount) * uSegs);
      const a = evalArc(Math.min(u, uSegs));
      const pIn = new THREE.Vector3(a.inX, a.y + thickness * 0.54, a.inZ);
      const pOut = new THREE.Vector3(a.outX, a.y + thickness * 0.54 + pitchRise, a.outZ);
      const mid = pIn.clone().add(pOut).multiplyScalar(0.5);
      const dx = pOut.x - pIn.x;
      const dy = pOut.y - pIn.y;
      const dz = pOut.z - pIn.z;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 0.2) continue;
      const rib = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, 0.16, len + 0.08)),
        roofRibMat
      );
      rib.position.copy(mid);
      rib.lookAt(pOut);
      scene.add(rib);
    }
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
  const roofInnerX = (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) + dims.standDepth * 0.18;
  const roofInnerZ = (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) + dims.standDepth * 0.18;

  const nightHaloMat = trackMat(
    new THREE.MeshBasicMaterial({ color: safeHex(nightGlowHex, accentPrimary), side: THREE.DoubleSide })
  );
  nightGlowMaterials.push(nightHaloMat);

  if (dims.isOvalTrackBowl && dims.isSmallOvalVenue) {
    // =========================================================================
    // AUTHENTIC SMALL-SCALE OVAL VENUE (1k-9.9k MUNICIPAL TRACK / COMPACT OVAL)
    // Open-arc grassy oval banking (strictly outside stand arc — zero stand overlap!)
    // + curved North Main Stand arc (+ West Curve at 5k+)
    // =========================================================================
    const ovalSegs = 64;
    const smallArcStart = dims.hasHomeEndStand ? 0.78 * Math.PI : 1.22 * Math.PI;
    const smallArcEnd = 1.78 * Math.PI;
    const bermHeight = dims.isAmateurGround ? 0.92 : 1.18;
    const bermDepth = Math.min(2.75, dims.standDepth * 0.62);
    const bermGrassMat = makeToon(dims.isAmateurGround ? biomePal.amateurGroundHex : '#4F825A');
    const bermRailMat = makeToon('#E2E8F0');

    // 1. Open-Arc Curved Oval Grassy Embankment (Wallanlage / Wał Ziemny)
    // Spans strictly the non-stand arc [smallArcEnd .. smallArcStart + 2π] so grass never clips through concrete stands or seats.
    const bermArcStart = smallArcEnd + 0.004;
    const bermArcEnd = smallArcStart + Math.PI * 2 - 0.004;
    const bermArcSegs = 40;
    const bermMesh = buildLoftedRingMesh(
      bermArcSegs,
      5,
      (u, v) => {
        const theta = bermArcStart + (u / bermArcSegs) * (bermArcEnd - bermArcStart);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        // Close the very end cross-sections cleanly down to ground behind the stand gable end-caps
        const endCapScale = u === 0 || u === bermArcSegs ? 0 : 1;
        let d = 0;
        let y = 0;
        if (v === 0) {
          d = 0;
          y = 0;
        } else if (v === 1) {
          d = 0.08;
          y = 0.36 * endCapScale;
        } else if (v === 2) {
          d = bermDepth * 0.65;
          y = bermHeight * endCapScale;
        } else if (v === 3) {
          d = bermDepth;
          y = bermHeight * 0.82 * endCapScale;
        } else {
          d = bermDepth + 0.72;
          y = 0;
        }
        return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
      },
      false,
      bermGrassMat,
      false
    );
    scene.add(bermMesh);

    // 2. Continuous 360° Club-Colored Low Inner Pitchside Oval Parapet + White Top Rail
    const innerParapet = buildLoftedRingMesh(
      ovalSegs,
      4,
      (u, v) => {
        const theta = (u / ovalSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const d = v === 0 || v === 1 ? -0.16 : 0.1;
        const y = v === 0 || v === 3 ? 0 : 0.48;
        return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
      },
      false,
      fasciaPrimaryMat,
      true
    );
    const innerTopRail = buildLoftedRingMesh(
      ovalSegs,
      2,
      (u, v) => {
        const theta = (u / ovalSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const d = v === 0 ? -0.14 : 0.08;
        return [cosT * (dims.ovalInnerRx + d), 0.51, sinT * (dims.ovalInnerRz + d)];
      },
      false,
      bermRailMat,
      true
    );
    scene.add(innerParapet, innerTopRail);

    // 3. Sweeping Curved Small-Scale Oval Stand Arc (North Main at <5k; West Bend + North Main at 5k-9.9k)
    const standArcSegs = dims.hasHomeEndStand ? 44 : 28;
    const standRfStops = [0.0, 0.46, 0.5, 0.72, 0.76, 1.0];
    const outerD = dims.standDepth + 0.55;

    const curvedStandDeck = buildLoftedRingMesh(
      standArcSegs,
      standRfStops.length + 4,
      (u, v) => {
        const theta = smallArcStart + (u / standArcSegs) * (smallArcEnd - smallArcStart);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        let d = 0;
        let y = 0;
        if (v === 0) {
          d = 0;
          y = 0;
        } else if (v === 1) {
          d = 0;
          y = 0.4;
        } else if (v >= 2 && v < 2 + standRfStops.length) {
          const rf = standRfStops[v - 2];
          d = deckProfileDepth(rf);
          y = deckProfileY(rf, dims.standHeight);
        } else if (v === 2 + standRfStops.length) {
          d = outerD;
          y = dims.standHeight + 0.55;
        } else {
          d = outerD;
          y = 0;
        }
        return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
      },
      false,
      concreteStepMat,
      false
    );
    scene.add(curvedStandDeck);

    // Modest curved exterior facade wall & club trim belt backing the stand arc
    const curvedExtWall = buildLoftedRingMesh(
      standArcSegs,
      4,
      (u, v) => {
        const theta = smallArcStart + (u / standArcSegs) * (smallArcEnd - smallArcStart);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const d = v === 0 || v === 1 ? dims.standDepth + 0.48 : outerD + 0.12;
        const y = v === 0 || v === 3 ? 0 : dims.standHeight + 0.52;
        return [cosT * (dims.ovalInnerRx + d), y, sinT * (dims.ovalInnerRz + d)];
      },
      false,
      exteriorWallMat,
      false
    );
    const curvedExtBelt = buildLoftedRingMesh(
      standArcSegs,
      2,
      (u, v) => {
        const theta = smallArcStart + (u / standArcSegs) * (smallArcEnd - smallArcStart);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const d = outerD + 0.18;
        return [
          cosT * (dims.ovalInnerRx + d),
          dims.standHeight * 0.72 + (v === 0 ? 0.14 : -0.14),
          sinT * (dims.ovalInnerRz + d),
        ];
      },
      false,
      fasciaPrimaryMat,
      false
    );
    scene.add(curvedExtWall, curvedExtBelt);

    // Solid radial masonry gable end-caps sealing both ends of the open curved stand arc cleanly
    const capShape = new THREE.Shape();
    capShape.moveTo(0, 0);
    capShape.lineTo(outerD + 0.1, 0);
    capShape.lineTo(outerD + 0.1, dims.standHeight + 0.55);
    capShape.lineTo(deckProfileDepth(1.0), deckProfileY(1.0, dims.standHeight));
    capShape.lineTo(deckProfileDepth(0.0), deckProfileY(0.0, dims.standHeight));
    capShape.lineTo(0, 0.4);
    capShape.closePath();
    const capGeo = trackGeo(new THREE.ExtrudeGeometry(capShape, { depth: 0.24, bevelEnabled: false }));
    capGeo.translate(0, 0, -0.12);
    for (const endTheta of [smallArcStart, smallArcEnd]) {
      const cosT = Math.cos(endTheta);
      const sinT = Math.sin(endTheta);
      const capMesh = new THREE.Mesh(capGeo, exteriorWallMat);
      capMesh.position.set(cosT * dims.ovalInnerRx, 0, sinT * dims.ovalInnerRz);
      capMesh.rotation.y = -endTheta;
      scene.add(capMesh);
    }

    // Slender structural ribs framing the curved exterior wall
    const ribCount = dims.hasHomeEndStand ? 12 : 8;
    const hasSmallRoof =
      customRoof !== 'open_air' && (effectiveHasRoof || config.arch.hasMainStandShedRoof);
    const ribGeo = trackGeo(new THREE.BoxGeometry(0.22, 1, 0.22));
    for (let i = 0; i <= ribCount; i++) {
      const theta = smallArcStart + (i / ribCount) * (smallArcEnd - smallArcStart);
      const isNorthRoofSpan = theta >= 1.24 * Math.PI && theta <= 1.76 * Math.PI;
      const h = dims.standHeight + (hasSmallRoof && isNorthRoofSpan ? 1.42 : 0.62);
      const rib = new THREE.Mesh(ribGeo, trussDarkSteelMat);
      rib.scale.set(1, h, 1);
      rib.position.set(
        Math.cos(theta) * (dims.ovalInnerRx + outerD + 0.18),
        h / 2,
        Math.sin(theta) * (dims.ovalInnerRz + outerD + 0.18)
      );
      rib.rotation.y = -theta;
      scene.add(rib);
    }

    // Full-depth curved cantilevered main-stand canopy roof covering the main seating arc
    if (hasSmallRoof) {
      const roofStart = 1.24 * Math.PI;
      const roofEnd = 1.76 * Math.PI;
      const roofSegs = 24;
      const smallOvalSpec = computeStandingSeamRoofSpec({
        family: 'small_oval',
        standDepth: dims.standDepth,
        spanLen: dims.ovalInnerRx * 1.4,
        isAmateurGround: dims.isAmateurGround,
      });
      buildCurvedRoofArc(
        roofSegs,
        (u) => {
          const theta = roofStart + (u / roofSegs) * (roofEnd - roofStart);
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const outD = outerD + 0.45;
          const inD = Math.max(0.32, outD - smallOvalSpec.canopyDepth);
          return {
            inX: cosT * (dims.ovalInnerRx + inD),
            inZ: sinT * (dims.ovalInnerRz + inD),
            outX: cosT * (dims.ovalInnerRx + outD),
            outZ: sinT * (dims.ovalInnerRz + outD),
            y: dims.standHeight + 1.42,
          };
        },
        false,
        roofMetalDeckMat,
        nightHaloMat,
        false,
        {
          thickness: smallOvalSpec.edgeThickness,
          pitchRise: smallOvalSpec.pitchRise,
          ridgeExtraH: 0.14,
        }
      );
    }

    // Semi-pro small oval (5k-9.9k): Home Curva curved crest banner & capo drum on West bend!
    if (dims.hasHomeEndStand) {
      const curvaBannerMat = trackMat(new THREE.MeshBasicMaterial({ map: defaultCurvaBannerTex }));
      curvaBannerMaterials.push(curvaBannerMat);
      const ovalBannerW = Math.max(3.0, 9.5 * ultrasTierProfile.spanFrac);
      const ovalCurvaHalfArc = Math.min(0.32, (ovalBannerW * 0.5) / Math.max(8, dims.ovalInnerRz));
      const curvaBanner = new THREE.Mesh(
        buildOvalArcBannerGeo(
          dims.ovalInnerRx - 0.22,
          dims.ovalInnerRz - 0.22,
          Math.PI - ovalCurvaHalfArc,
          Math.PI + ovalCurvaHalfArc,
          0.06,
          0.54,
          12
        ),
        curvaBannerMat
      );
      scene.add(curvaBanner);
      footballPitchProps.push(curvaBanner);

      const drumMat = makeToon(bannerTheme.secondary);
      const drum = new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(
            0.28 * ultrasTierProfile.capoScale,
            0.28 * ultrasTierProfile.capoScale,
            0.4 * ultrasTierProfile.capoScale,
            8
          )
        ),
        drumMat
      );
      drum.position.set(-(dims.ovalInnerRx - 0.6), 0.32 * ultrasTierProfile.capoScale, 0);
      capoDrumMeshes.push(drum);
      scene.add(drum);
    }

    // Crisp radial concrete stairs + safety nosing strips inside the small oval's seat aisles
    const smallOvalAisleAngles = getOvalRadialAisleAngles(dims);
    const smallStairMat = makeToon('#94A3B8');
    const smallNosingMat = makeToon('#FDE047');
    const smallStairSteps = dims.isAmateurGround ? 5 : 8;
    const smallTreadGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.08, 0.56));
    const smallNoseGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.1));
    for (const theta of smallOvalAisleAngles) {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      for (let st = 0; st < smallStairSteps; st++) {
        const rf = 0.04 + (st / Math.max(1, smallStairSteps - 1)) * 0.92;
        const d = deckProfileDepth(rf);
        const sx = cosT * (dims.ovalInnerRx + d);
        const sz = sinT * (dims.ovalInnerRz + d);
        // Keep central North tunnel mouth unobstructed on bottom rows
        if (sinT < -0.5 && rf < 0.24 && Math.abs(sx) < 2.2) continue;
        const sy = deckProfileY(rf, dims.standHeight) + 0.06;
        const tread = new THREE.Mesh(smallTreadGeo, smallStairMat);
        tread.position.set(sx, sy, sz);
        tread.rotation.y = Math.atan2(-sx, -sz);
        const nose = new THREE.Mesh(smallNoseGeo, smallNosingMat);
        nose.position.set(cosT * (dims.ovalInnerRx + d - 0.24), sy + 0.03, sinT * (dims.ovalInnerRz + d - 0.24));
        nose.rotation.y = tread.rotation.y;
        scene.add(tread, nose);
      }
    }
  } else if (dims.isOvalTrackBowl) {
    // =========================================================================
    // TRUE CONTINUOUS 360-DEGREE ELLIPTICAL OVAL STADIUM BOWL (OLYMPIC TRACK)
    // =========================================================================
    const ovalSegs = 72;
    const evalOvalMaxH = (sinT: number) =>
      dims.standHeight + (dims.southHeight - dims.standHeight) * Math.max(0, sinT) * 0.65;

    // 1. Continuous 360° Sloped Concrete Seating Bowl (exact tier-step stops matching oval seat coordinates!)
    const ovalRfStops = [0.0, 0.46, 0.5, 0.72, 0.76, 1.0];
    // Profile stations: inner-base, inner-lip, 6 sloped terrace stops, outer-top, outer-base
    const ovalDeckMesh = buildLoftedRingMesh(
      ovalSegs,
      ovalRfStops.length + 4,
      (u, v) => {
        const theta = (u / ovalSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const maxH = evalOvalMaxH(sinT);
        const outerD = dims.standDepth + 0.55;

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
          y = maxH + 0.45;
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

    // 3B. Crisp 360° Radial Concrete Staircases + Safety Nosing Strips aligned with seat aisles!
    const fullOvalAisleAngles = getOvalRadialAisleAngles(dims);
    const ovalStairMat = makeToon('#94A3B8');
    const ovalNosingMat = makeToon('#FDE047');
    const ovalStairSteps = Math.max(8, Math.min(18, Math.round(dims.standDepth * 1.45)));
    const ovalTreadGeo = trackGeo(new THREE.BoxGeometry(0.72, 0.09, 0.56));
    const ovalNoseGeo = trackGeo(new THREE.BoxGeometry(0.74, 0.045, 0.11));
    for (const theta of fullOvalAisleAngles) {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const maxH = evalOvalMaxH(sinT);
      const rotY = Math.atan2(-cosT * dims.ovalInnerRx, -sinT * dims.ovalInnerRz);
      for (let st = 0; st < ovalStairSteps; st++) {
        const rf = 0.03 + (st / Math.max(1, ovalStairSteps - 1)) * 0.94;
        if (dims.hasUpperRing && Math.abs(rf - 0.48) < 0.03) continue;
        if (dims.hasThirdTier && Math.abs(rf - 0.74) < 0.03) continue;
        const d = deckProfileDepth(rf);
        const sx = cosT * (dims.ovalInnerRx + d);
        const sz = sinT * (dims.ovalInnerRz + d);
        if (sinT < -0.5 && rf < 0.22 && Math.abs(sx) < 2.2) continue;
        const sy = deckProfileY(rf, maxH) + 0.065;
        const tread = new THREE.Mesh(ovalTreadGeo, ovalStairMat);
        tread.position.set(sx, sy, sz);
        tread.rotation.y = rotY;
        const nose = new THREE.Mesh(ovalNoseGeo, ovalNosingMat);
        nose.position.set(
          cosT * (dims.ovalInnerRx + d - 0.24),
          sy + 0.035,
          sinT * (dims.ovalInnerRz + d - 0.24)
        );
        nose.rotation.y = rotY;
        scene.add(tread, nose);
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
    const isLimestoneColonnade =
      effectiveFacadeStyle === 'colonnade_oval' || effectiveFacadeStyle === 'terracotta_arcade';
    const pillarCount = isLimestoneColonnade ? 36 : 24;
    const pillarMat =
      effectiveFacadeStyle === 'terracotta_arcade'
        ? makeToon('#DFBA97')
        : isLimestoneColonnade
        ? makeToon('#EAE2D3')
        : rimSilverMat;
    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.28, 1, 0.28));
    for (let i = 0; i < pillarCount; i++) {
      const theta = (i / pillarCount) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const h = evalOvalMaxH(sinT) + (effectiveHasRoof ? 1.55 : 0.65);
      const px = cosT * (dims.ovalInnerRx + dims.standDepth + 1.05);
      const pz = sinT * (dims.ovalInnerRz + dims.standDepth + 1.05);
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.scale.set(1, h, 1);
      pillar.position.set(px, h / 2, pz);
      pillar.rotation.y = -theta;
      scene.add(pillar);
    }

    // Home Curva Bold Crested Banner & Capo Drums along West (-X) oval inner curve (tier-scaled!)
    const curvaBannerMat = trackMat(new THREE.MeshBasicMaterial({ map: defaultCurvaBannerTex }));
    curvaBannerMaterials.push(curvaBannerMat);
    const ovalBannerW = Math.max(3.2, 11.0 * ultrasTierProfile.spanFrac);
    const ovalCurvaHalfArc = Math.min(0.42, (ovalBannerW * 0.5) / Math.max(8, dims.ovalInnerRz));
    const curvaBanner = new THREE.Mesh(
      buildOvalArcBannerGeo(
        dims.ovalInnerRx - 0.24,
        dims.ovalInnerRz - 0.24,
        Math.PI - ovalCurvaHalfArc,
        Math.PI + ovalCurvaHalfArc,
        0.06,
        0.6,
        14
      ),
      curvaBannerMat
    );
    scene.add(curvaBanner);
    footballPitchProps.push(curvaBanner);

    const drumMat = makeToon(bannerTheme.secondary);
    const ovalDrumOffsets = ultrasTierProfile.hasDualDrums
      ? [-1.4 * ultrasTierProfile.capoScale, 1.4 * ultrasTierProfile.capoScale]
      : [0];
    for (const dz of ovalDrumOffsets) {
      const drum = new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(
            0.32 * ultrasTierProfile.capoScale,
            0.32 * ultrasTierProfile.capoScale,
            0.45 * ultrasTierProfile.capoScale,
            8
          )
        ),
        drumMat
      );
      drum.position.set(-(dims.ovalInnerRx - 0.65), 0.35 * ultrasTierProfile.capoScale, dz);
      capoDrumMeshes.push(drum);
      scene.add(drum);
    }

    // 5. Full-Coverage Elliptical Standing-Seam Architectural Roof Ring (sightline-safe slim South lip)
    if (effectiveHasRoof) {
      const roofDeckMat = roofMetalDeckMat;
      const hasMarathonGate = hasOlympiaMarathonGate;
      const startAngle = hasMarathonGate ? 0.19 * Math.PI : 0;
      const endAngle = hasMarathonGate ? (2 - 0.19) * Math.PI : Math.PI * 2;
      const roofArcSegs = hasMarathonGate ? (dims.isColossus ? 80 : 60) : dims.isColossus ? 96 : 72;
      const mainOvalSpec = computeStandingSeamRoofSpec({
        family: 'oval_track',
        standDepth: dims.standDepth,
        spanLen: dims.ovalInnerRx * 2,
        isSouth: false,
      });

      buildCurvedRoofArc(
        roofArcSegs,
        (u) => {
          const theta = startAngle + (u / roofArcSegs) * (endAngle - startAngle);
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const maxH = evalOvalMaxH(sinT);
          const rimDepth = mainOvalSpec.canopyDepth;
          const outD = dims.standDepth + 1.15;
          const inD = Math.max(0.35, outD - rimDepth);
          return {
            inX: cosT * (dims.ovalInnerRx + inD),
            inZ: sinT * (dims.ovalInnerRz + inD),
            outX: cosT * (dims.ovalInnerRx + outD),
            outZ: sinT * (dims.ovalInnerRz + outD),
            y: maxH + 1.65,
          };
        },
        false,
        roofDeckMat,
        nightHaloMat,
        !hasMarathonGate,
        {
          thickness: mainOvalSpec.edgeThickness,
          pitchRise: mainOvalSpec.pitchRise,
          ridgeExtraH: 0.18,
        }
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
    includeUpperFascia: boolean,
    roofSupportHeight = height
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
    const wallTopH = effectiveHasRoof ? Math.max(height, roofSupportHeight) : height;
    const backWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, wallTopH + 0.48, length + 0.14)),
      exteriorWallMat
    );
    backWall.position.set(depth + 0.68, (wallTopH + 0.48) / 2, 0);
    standGroup.add(backWall);

    // Crisp low-profile pitchside parapet in club primary
    const frontWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.46, length)),
      fasciaPrimaryMat
    );
    frontWall.position.set(0.04, 0.23, 0);
    standGroup.add(frontWall);

    // Crisp thin tier fascia strips aligned dead-center on the concrete concourse step risers
    if (includeUpperFascia && dims.hasUpperRing) {
      const midD = (deckProfileDepth(0.46) + deckProfileDepth(0.5)) * 0.5;
      const midY = (deckProfileY(0.46, height) + deckProfileY(0.5, height)) * 0.5 + 0.06;
      const band = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.18, 0.3, length - 0.2)),
        fasciaSecondaryMat
      );
      band.position.set(midD, midY, 0);
      standGroup.add(band);

      if (dims.hasThirdTier) {
        const thirdD = (deckProfileDepth(0.72) + deckProfileDepth(0.76)) * 0.5;
        const thirdY = (deckProfileY(0.72, height) + deckProfileY(0.76, height)) * 0.5 + 0.06;
        const thirdBand = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.18, 0.28, length - 0.2)),
          fasciaPrimaryMat
        );
        thirdBand.position.set(thirdD, thirdY, 0);
        standGroup.add(thirdBand);
      }
    }

    // Slender structural perimeter steel bay columns + crisp thin club-color accent line
    const ribCount = Math.max(3, Math.floor(length / 5.2));
    const colH = effectiveHasRoof ? wallTopH + 1.85 : height + 0.56;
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
    extBelt.position.set(depth + 0.8, wallTopH + 0.28, 0);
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
    const southSupportH = isGeordieAsymGlobal ? dims.southHeight : dims.standHeight;
    buildStandWedge(
      dims.straightHalfX * 2,
      dims.standDepth,
      dims.southHeight,
      0,
      dims.standInnerZ,
      -Math.PI / 2,
      true,
      southSupportH
    );
  }

  // Home Curva End (-X, slopes outward toward -X -> rotY = Math.PI)
  if (dims.hasHomeEndStand) {
    const len = dims.isSemiProGround ? dims.straightHalfZ * 1.7 : dims.straightHalfZ * 2;
    buildStandWedge(len, dims.standDepth, dims.standHeight, -dims.standInnerX, 0, Math.PI, true);

    // Home Curva Bold Crested Banner & Capo Drum Platform (cleanly above pitchside LED hoarding!)
    const curvaBannerMat = trackMat(new THREE.MeshBasicMaterial({ map: defaultCurvaBannerTex }));
    curvaBannerMaterials.push(curvaBannerMat);
    const rectBannerW = Math.max(3.0, len * 0.72 * ultrasTierProfile.spanFrac);
    const rectBannerH = 0.56 + 0.18 * ultrasTierProfile.spanFrac;
    const curvaBanner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(rectBannerW, rectBannerH)),
      curvaBannerMat
    );
    curvaBanner.rotation.y = Math.PI / 2;
    const bannerBaseY = dims.isAmateurGround ? 0.04 : 0.42;
    curvaBanner.position.set(-(dims.standInnerX - 0.09), bannerBaseY + rectBannerH * 0.5, 0);
    scene.add(curvaBanner);
    footballPitchProps.push(curvaBanner);

    // Capo stand + bass drum(s) tucked cleanly on the Home Curva front parapet BEHIND the LED hoarding
    // (never sitting on the pitch apron behind the goal net!)
    const drumMat = makeToon(bannerTheme.secondary);
    const rectDrumOffsets = ultrasTierProfile.hasDualDrums
      ? [-1.45 * ultrasTierProfile.capoScale, 1.45 * ultrasTierProfile.capoScale]
      : [0];
    for (const dz of rectDrumOffsets) {
      const drum = new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(
            0.21 * ultrasTierProfile.capoScale,
            0.21 * ultrasTierProfile.capoScale,
            0.34 * ultrasTierProfile.capoScale,
            8
          )
        ),
        drumMat
      );
      drum.position.set(
        -(dims.standInnerX + 0.12),
        (dims.isAmateurGround ? 0.32 : 0.64) + 0.17 * ultrasTierProfile.capoScale,
        dz
      );
      capoDrumMeshes.push(drum);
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

  // =========================================================================
  // 4B. SOUTH AMERICAN TIERED VIP LOUNGES & EXTERIOR BALCONIES (4-STAND BOWLS)
  //     Distinct from Boca's 3-sided Palcos cliff wall: keeps all 4 stands intact
  //     while crowning main stands with cantilevered executive *palcos* balconies!
  // =========================================================================
  if (hasSouthAmericanVipBalconies && !dims.isAmateurGround) {
    const saVipGroup = new THREE.Group();
    saVipGroup.name = 'SouthAmericanVipBalconies';
    const balconySlabMat = makeToon('#E2E8F0');
    const balconyWallMat = makeToon('#334155');
    const balconyRailMat = makeToon(accentPrimary);
    const balconyTrimMat = makeToon(accentSecondary);
    const balconyGlassMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#FEF3C7', side: THREE.DoubleSide })
    );
    nightGlowMaterials.push(balconyGlassMat);

    if (dims.isOvalTrackBowl) {
      // Sweeping 2-deck cantilevered executive balcony gallery along North & South oval upper rim
      const arcs: Array<{ startT: number; endT: number; tiers: number }> = [
        { startT: -Math.PI * 0.77, endT: -Math.PI * 0.23, tiers: 2 },
        { startT: Math.PI * 0.28, endT: Math.PI * 0.72, tiers: 1 },
      ];
      const segs = 20;
      for (const arc of arcs) {
        for (let deckIdx = 0; deckIdx < arc.tiers; deckIdx++) {
          const isSouth = arc.startT > 0;
          const baseH =
            (isSouth ? dims.southHeight : dims.standHeight) + 0.15 + deckIdx * 0.96;
          const innerD = dims.standDepth + 0.05;
          const outerD = dims.standDepth + 1.05;
          const deckH = 0.78;

          const body = buildLoftedRingMesh(
            segs,
            4,
            (u, v) => {
              const t = arc.startT + (u / segs) * (arc.endT - arc.startT);
              const d = v === 0 || v === 1 ? innerD : outerD;
              const y = v === 0 || v === 3 ? baseH : baseH + deckH;
              return [Math.cos(t) * (dims.ovalInnerRx + d), y, Math.sin(t) * (dims.ovalInnerRz + d)];
            },
            false,
            balconyWallMat
          );
          const glass = buildLoftedRingMesh(
            segs,
            2,
            (u, v) => {
              const t = arc.startT + (u / segs) * (arc.endT - arc.startT);
              const d = innerD - 0.06;
              return [
                Math.cos(t) * (dims.ovalInnerRx + d),
                v === 0 ? baseH + 0.16 : baseH + deckH - 0.12,
                Math.sin(t) * (dims.ovalInnerRz + d),
              ];
            },
            true,
            balconyGlassMat
          );
          const slab = buildLoftedRingMesh(
            segs,
            2,
            (u, v) => {
              const t = arc.startT + (u / segs) * (arc.endT - arc.startT);
              const d = v === 0 ? innerD - 0.48 : outerD + 0.34;
              return [
                Math.cos(t) * (dims.ovalInnerRx + d),
                baseH + 0.04,
                Math.sin(t) * (dims.ovalInnerRz + d),
              ];
            },
            true,
            balconySlabMat
          );
          const rail = buildLoftedRingMesh(
            segs,
            2,
            (u, v) => {
              const t = arc.startT + (u / segs) * (arc.endT - arc.startT);
              const d = innerD - 0.46;
              return [
                Math.cos(t) * (dims.ovalInnerRx + d),
                v === 0 ? baseH + 0.04 : baseH + 0.32,
                Math.sin(t) * (dims.ovalInnerRz + d),
              ];
            },
            true,
            deckIdx === 0 ? balconyRailMat : balconyTrimMat
          );
          saVipGroup.add(body, glass, slab, rail);
        }
      }
    } else {
      // Multi-tier cantilevered South American VIP lounges & exterior balconies crowning North (and South) main stands
      const buildVipBalconyDeck = (
        span: number,
        baseY: number,
        centerZ: number,
        facingDir: 1 | -1,
        tierCount: number
      ) => {
        const deckW = span;
        const deckD = 1.24;
        const levelH = 0.88;
        const bayCount = Math.max(6, Math.floor(deckW / 2.4));

        for (let lv = 0; lv < tierCount; lv++) {
          const ly = baseY + lv * (levelH + 0.08);
          // Main executive suite box
          const suiteShell = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(deckW, levelH, deckD)),
            balconyWallMat
          );
          suiteShell.position.set(0, ly + levelH * 0.5, centerZ);

          // Cantilevered pitch-facing & exterior-facing concrete balcony floor slab
          const floorSlab = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(deckW + 0.52, 0.14, deckD + 0.96)),
            balconySlabMat
          );
          floorSlab.position.set(0, ly + 0.05, centerZ + facingDir * 0.08);

          // Glowing panoramic VIP glass windows (pitch-facing AND exterior terrace side!)
          const innerGlass = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(deckW - 0.45, levelH * 0.66, 0.1)),
            balconyGlassMat
          );
          innerGlass.position.set(0, ly + levelH * 0.52, centerZ + facingDir * (deckD * 0.5 + 0.04));

          const outerGlass = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(deckW - 0.65, levelH * 0.62, 0.1)),
            balconyGlassMat
          );
          outerGlass.position.set(0, ly + levelH * 0.52, centerZ - facingDir * (deckD * 0.5 + 0.04));

          // Crisp club-colored balcony parapet railings on both inner & outer cantilevered decks
          const railMat = lv % 2 === 0 ? balconyRailMat : balconyTrimMat;
          const innerRail = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(deckW + 0.5, 0.28, 0.1)),
            railMat
          );
          innerRail.position.set(0, ly + 0.24, centerZ + facingDir * (deckD * 0.5 + 0.46));

          const outerRail = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(deckW + 0.5, 0.28, 0.1)),
            railMat
          );
          outerRail.position.set(0, ly + 0.24, centerZ - facingDir * (deckD * 0.5 + 0.34));

          saVipGroup.add(suiteShell, floorSlab, innerGlass, outerGlass, innerRail, outerRail);

          // Vertical concrete suite dividers separating individual palcos balconies
          const divGeo = trackGeo(new THREE.BoxGeometry(0.14, levelH + 0.06, deckD + 0.72));
          for (let b = 0; b <= bayCount; b++) {
            const bx = -deckW * 0.5 + (b / bayCount) * deckW;
            const div = new THREE.Mesh(divGeo, balconySlabMat);
            div.position.set(bx, ly + levelH * 0.5, centerZ + facingDir * 0.06);
            saVipGroup.add(div);
          }
        }

        // Top overhanging sunshade cornice & central TV/press booth crown
        const topY = baseY + tierCount * (levelH + 0.08);
        const capSlab = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(deckW + 0.7, 0.16, deckD + 1.1)),
          balconySlabMat
        );
        capSlab.position.set(0, topY + 0.06, centerZ + facingDir * 0.1);
        const capTrim = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(deckW + 0.74, 0.12, 0.14)),
          balconyRailMat
        );
        capTrim.position.set(0, topY + 0.14, centerZ + facingDir * (deckD * 0.5 + 0.58));
        saVipGroup.add(capSlab, capTrim);
      };

      const northSpan = dims.straightHalfX * 1.72;
      const northZ = -(dims.standInnerZ + dims.standDepth + 0.12);
      if (dims.hasTopStand) {
        buildVipBalconyDeck(northSpan, dims.standHeight + 0.35, northZ, 1, 2);
      }
      if (dims.hasBottomStand) {
        const southSpan = dims.straightHalfX * 1.48;
        const southZ = dims.standInnerZ + dims.standDepth + 0.12;
        buildVipBalconyDeck(southSpan, dims.southHeight + 0.32, southZ, -1, 1);
      }
    }

    scene.add(saVipGroup);
  }

  // =========================================================================
  // 4C. RARE US BASEBALL-STADIUM SOCCER CONVERSION (e.g. NYCFC / YANKEE STADIUM)
  //     Adds authentic infield clay apron, classic deep-green outfield wall with
  //     yellow home-run coping rail, Yankee-style upper-deck frieze, and ballpark board!
  // =========================================================================
  if (isBaseballConversion && !dims.isAmateurGround) {
    const bpGroup = new THREE.Group();
    bpGroup.name = 'USBaseballConversionFeatures';

    const infieldClayMat = makeToon('#C48A5A');
    const warningTrackMat = makeToon('#A97149');
    const outfieldGreenMat = makeToon('#14532D');
    const homeRunRailMat = makeToon('#FACC15');
    const friezeWhiteMat = makeToon('#F1F5F9');
    const ballparkDarkMat = makeToon('#0F172A');
    const ballparkGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    nightGlowMaterials.push(ballparkGlowMat);

    // 1. Authentic baseball warning track & open NE corner infield clay cutout (strictly outside pitch lines & inside stand walls)
    const wallX = (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) - 0.16;
    const warningW = Math.max(0.75, Math.min(1.15, wallX - dims.pitchHalfX - 0.55));
    const warningStrip = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(warningW, dims.pitchHalfZ * 2 + 1.2)),
      warningTrackMat
    );
    warningStrip.rotation.x = -Math.PI / 2;
    warningStrip.position.set(wallX - warningW * 0.5 - 0.18, 0.017, 0);
    bpGroup.add(warningStrip);

    // Subtle infield clay arc tucked cleanly inside the open NE corner apron (never crossing touchlines or stand concrete)
    if (!dims.isOvalTrackBowl) {
      const cornerClayR = Math.max(
        1.1,
        Math.min(1.85, Math.min(dims.standInnerX - dims.pitchHalfX, dims.standInnerZ - dims.pitchHalfZ) * 0.85)
      );
      const infieldArc = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(cornerClayR, 18, 0, Math.PI * 0.55)),
        infieldClayMat
      );
      infieldArc.rotation.x = -Math.PI / 2;
      infieldArc.rotation.z = Math.PI * 0.98;
      infieldArc.position.set(dims.pitchHalfX + 0.45, 0.019, -(dims.pitchHalfZ + 0.45));
      bpGroup.add(infieldArc);
    }

    // 2. Classic deep-green ballpark outfield wall + bright yellow home-run coping rail along East end (+X)
    const wallSpan = dims.isOvalTrackBowl ? dims.pitchHalfZ * 1.55 : dims.straightHalfZ * 1.88;
    const greenWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 1.28, wallSpan)),
      outfieldGreenMat
    );
    greenWall.position.set(wallX, 0.64, 0);
    const yellowCoping = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.34, 0.14, wallSpan + 0.08)),
      homeRunRailMat
    );
    yellowCoping.position.set(wallX, 1.32, 0);
    bpGroup.add(greenWall, yellowCoping);

    // Crisp white ballpark outfield distance markers (314 / 385 / 408 / 318)
    const distTex = trackTex(
      createCurvaBannerTexture('314  ·  385  ·  408  ·  318', '#14532D', '#FACC15', '#FFFFFF', 26)
    );
    const distPanel = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(Math.min(wallSpan * 0.72, 11.2), 0.54)),
      trackMat(new THREE.MeshBasicMaterial({ map: distTex }))
    );
    distPanel.rotation.y = -Math.PI / 2;
    distPanel.position.set(wallX - 0.16, 0.84, 0);
    bpGroup.add(distPanel);

    // 3. Classic Yankee-style white upper-deck architectural frieze hugging the North grandstand roof overhang
    if (!dims.isOvalTrackBowl) {
      const northFriezeSpan = dims.straightHalfX * 2 + 0.2;
      const friezeZ = -(dims.standInnerZ + dims.standDepth * 0.22);
      const friezeY = dims.standHeight + 1.05;
      const friezeBeam = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(northFriezeSpan, 0.48, 0.22)),
        friezeWhiteMat
      );
      friezeBeam.position.set(0, friezeY, friezeZ);
      bpGroup.add(friezeBeam);
      // Scalloped gothic-arch frieze teeth along the upper-deck rim
      const toothCount = Math.max(10, Math.floor(northFriezeSpan / 1.4));
      const toothGeo = trackGeo(new THREE.BoxGeometry(0.4, 0.42, 0.24));
      for (let t = 0; t < toothCount; t++) {
        const tx =
          -northFriezeSpan * 0.47 +
          (t / Math.max(1, toothCount - 1)) * (northFriezeSpan * 0.94);
        const tooth = new THREE.Mesh(toothGeo, friezeWhiteMat);
        tooth.position.set(tx, friezeY - 0.38, friezeZ);
        bpGroup.add(tooth);
      }
    }

    // 4. Towering classic ballpark center-field scoreboard anchored directly into the East outfield stand rear wall
    const boardX =
      (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) + dims.standDepth + 0.32;
    const boardBaseY = dims.awayHeight + 0.65;
    const pylonBottomY = dims.awayHeight * 0.55;
    const pylonTopY = boardBaseY + 2.6;
    const pylonH = Math.max(2.6, pylonTopY - pylonBottomY);
    for (const bz of [-3.3, 3.3]) {
      const pylon = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.44, pylonH, 0.44)),
        ballparkDarkMat
      );
      pylon.position.set(boardX, pylonBottomY + pylonH * 0.5, bz);
      bpGroup.add(pylon);
    }
    const boardHousing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.55, 2.95, 8.4)),
      ballparkDarkMat
    );
    boardHousing.position.set(boardX, boardBaseY + 2.95, 0);
    const boardTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.62, 0.26, 8.6)),
      friezeWhiteMat
    );
    boardTrim.position.set(boardX, boardBaseY + 4.48, 0);
    const boardScreen = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(7.6, 2.2)),
      ballparkGlowMat
    );
    boardScreen.rotation.y = -Math.PI / 2;
    boardScreen.position.set(boardX - 0.3, boardBaseY + 2.95, 0);
    bpGroup.add(boardHousing, boardTrim, boardScreen);

    scene.add(bpGroup);
  }

  // Smooth Lofted Curved Corner Bowl Connectors — exact height match under corner seats (ZERO clipping!)
  if (dims.hasCorners) {
    const quadrants: Array<{ sx: -1 | 1; sz: -1 | 1; skip: boolean }> = [
      { sx: 1, sz: 1, skip: isBombonera },
      { sx: -1, sz: 1, skip: isBombonera },
      { sx: -1, sz: -1, skip: false },
      { sx: 1, sz: -1, skip: false },
    ];
    const innerR = dims.isRoundedBowl ? dims.cornerInnerR : 0.12;
    const deckOuterR = innerR + dims.standDepth + 0.55;
    const arcSegs = 14;
    const cornerRfStops = [0.0, 0.46, 0.5, 0.72, 0.76, 1.0];

    for (const q of quadrants) {
      if (q.skip) continue;
      const endH = q.sx === 1 ? dims.awayHeight : dims.standHeight;
      const sideH = q.sz === 1 ? dims.southHeight : dims.standHeight;
      const flip = q.sx * q.sz < 0;
      const ox = q.sx * dims.straightHalfX;
      const oz = q.sz * dims.straightHalfZ;

      const evalCornerMaxH = (theta: number) =>
        endH + (sideH - endH) * (theta / (Math.PI * 0.5));

      // Smooth lofted curved seating terrace (matches buildStandWedge stops & outer lip flush!)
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
            r = deckOuterR;
            y = maxH + 0.45;
          } else {
            r = deckOuterR;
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

      // Curved exterior architectural facade wall strictly outside cornerDeck (zero coplanar flicker!)
      const cornerExtWall = buildLoftedRingMesh(
        arcSegs,
        4,
        (u, v) => {
          const theta = (u / arcSegs) * (Math.PI * 0.5);
          const maxH = evalCornerMaxH(theta) + 0.48;
          const r = v === 0 || v === 1 ? deckOuterR + 0.03 : deckOuterR + 0.31;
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
          const r = deckOuterR + 0.35;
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
    const isGeordieAsym = isGeordieAsymGlobal;
    const northRoofY = isGeordieAsym ? roofY + 2.1 : roofY;
    const homeRoofY = isGeordieAsym ? roofY + 1.7 : roofY;
    const awayRoofY = isGeordieAsym ? roofY - 0.18 : roofY;
    const southRoofY = isGeordieAsym ? dims.southHeight + 1.25 : roofY;

    const useTrussRoof =
      customRoof === 'truss_canopy'
        ? true
        : customRoof === 'floating_ring' || customRoof === 'cable_tension' || customRoof === 'arch_crown'
        ? false
        : !dims.isRoundedBowl;

    if (useTrussRoof) {
      // NORTH-STAR ARCHITECTURAL PITCHED STANDING-SEAM ROOFS OVER STEEL TRUSSES (English Box / Traditional Stands)
      const buildOpenTrussStandRoof = (
        spanLen: number,
        trussDepth: number,
        x: number,
        y: number,
        z: number,
        rotY: number,
        isSouthStand = false
      ) => {
        const spec = computeStandingSeamRoofSpec({
          family: 'box_truss',
          standDepth: dims.standDepth,
          spanLen,
          isSouth: isSouthStand,
          isAmateurGround: dims.isAmateurGround,
        });
        const tg = new THREE.Group();
        const chordH = 0.62;
        const barThick = 0.14;
        const halfL = spanLen * 0.5;
        const deckSlope = Math.atan2(spec.pitchRise, trussDepth);
        const slopedDeckLen = Math.sqrt(trussDepth * trussDepth + spec.pitchRise * spec.pitchRise) + 0.18;
        const midDeckY = chordH + 0.14 + spec.pitchRise * 0.5;

        // 1. Pitched standing-seam sheet metal / glass skylight roof deck
        const roofDeck = new THREE.Mesh(
          trackGeo(
            new THREE.BoxGeometry(
              spanLen + (dims.hasCorners ? (roofRenderCfg.skipSoffit ? -0.06 : -0.02) : 0.16),
              roofRenderCfg.skipSoffit ? 0.06 : spec.edgeThickness * 0.52,
              slopedDeckLen
            )
          ),
          roofMetalDeckMat
        );
        roofDeck.position.set(0, midDeckY, 0);
        // Local -Z is outer rear wall (elevated ridge), +Z is pitch-facing overhang (lower gutter lip)
        roofDeck.rotation.x = deckSlope;
        if (roofRenderCfg.renderOrder > 0) {
          roofDeck.renderOrder = roofRenderCfg.renderOrder;
          glassRoofMeshes.push(roofDeck);
        }
        tg.add(roofDeck);

        // 2. Dark shadowed underside soffit panel (omitted on translucent glass to avoid double interior shading)
        if (!roofRenderCfg.skipSoffit) {
          const soffitPanel = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(spanLen - 0.04, 0.08, slopedDeckLen - 0.22)),
            roofSoffitDarkMat
          );
          soffitPanel.position.set(0, midDeckY - spec.edgeThickness * 0.36, 0);
          soffitPanel.rotation.x = deckSlope;
          tg.add(soffitPanel);
        }

        // 3. Crisp elevated rear parapet / ridge spine beam (local -Z outer wall edge)
        const ridgeBeam = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(spanLen + 0.24, spec.ridgeBeamHeight + spec.edgeThickness * 0.55, 0.28)),
          roofRidgeMat
        );
        ridgeBeam.position.set(0, chordH + spec.pitchRise + spec.ridgeBeamHeight * 0.48, -trussDepth * 0.5 + 0.06);
        tg.add(ridgeBeam);

        // 4. Solid front cantilevered fascia lip + slim metallic gutter edge (local +Z pitch edge)
        const frontFascia = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(spanLen + 0.24, spec.edgeThickness + 0.14, 0.24)),
          roofFasciaMat
        );
        frontFascia.position.set(0, chordH + 0.06, trussDepth * 0.5 - 0.04);
        tg.add(frontFascia);

        const frontGutterEdge = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(spanLen + 0.26, 0.1, 0.28)),
          rimEdgeMat
        );
        frontGutterEdge.position.set(0, chordH + spec.edgeThickness * 0.52 + 0.12, trussDepth * 0.5 + 0.02);
        tg.add(frontGutterEdge);

        // 5. Closed architectural side gable fascia caps framing each stand block cleanly
        for (const sx of [-1, 1]) {
          const sideCap = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.2, spec.edgeThickness + 0.22, slopedDeckLen + 0.06)),
            roofFasciaMat
          );
          sideCap.position.set(sx * (halfL + 0.08), midDeckY + 0.04, 0);
          sideCap.rotation.x = deckSlope;
          tg.add(sideCap);
        }

        // 6. Raised transverse portal bay ribs running on top of the standing-seam roof deck
        const bayW = spanLen / spec.bayCount;
        for (let b = 0; b <= spec.bayCount; b++) {
          const bx = -halfL + b * bayW;
          const topRib = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(spec.ribWidth, spec.ribHeight, slopedDeckLen + 0.04)),
            roofRibMat
          );
          topRib.position.set(bx, midDeckY + spec.edgeThickness * 0.28 + spec.ribHeight * 0.42, 0);
          topRib.rotation.x = deckSlope;
          tg.add(topRib);
        }

        // 7. Exposed front/rear steel truss lattice & cross rafters tucked cleanly beneath the roof deck
        for (const dz of [-trussDepth * 0.5 + 0.12, trussDepth * 0.5 - 0.14]) {
          const botChord = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(spanLen, barThick, barThick)),
            trussDarkSteelMat
          );
          botChord.position.set(0, 0, dz);
          tg.add(botChord);

          const postCount = Math.max(5, Math.min(12, Math.round(spanLen / 3.0)));
          const postW = spanLen / postCount;
          for (let b = 0; b <= postCount; b++) {
            const bx = -halfL + b * postW;
            const post = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.11, chordH, 0.11)),
              trussDarkSteelMat
            );
            post.position.set(bx, chordH * 0.5, dz);
            tg.add(post);
            if (b < postCount) {
              const diagA = new THREE.Vector3(bx, b % 2 === 0 ? 0 : chordH, dz);
              const diagB = new THREE.Vector3(bx + postW, b % 2 === 0 ? chordH : 0, dz);
              tg.add(createStrutBetween(diagA, diagB, 0.048, trussChordLightMat));
            }
          }
        }

        const rafterCount = Math.max(4, Math.round(spanLen / 4.2));
        for (let r = 0; r <= rafterCount; r++) {
          const rx = -halfL + (r / rafterCount) * spanLen;
          const rafterBot = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.12, 0.12, trussDepth)),
            trussDarkSteelMat
          );
          rafterBot.position.set(rx, 0, 0);
          tg.add(rafterBot);
          if (r > 0 && r < rafterCount) {
            const lamp = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.45, 0.12, 0.24)),
              trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }))
            );
            lamp.position.set(rx, -0.07, trussDepth * 0.34);
            tg.add(lamp);
          }
        }

        // Crisp club-color fascia accent strip tucked cleanly under the front overhang
        const accentRail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(spanLen + 0.18, 0.15, 0.14)),
          nightHaloMat
        );
        accentRail.position.set(0, chordH - spec.edgeThickness * 0.42 - 0.14, trussDepth * 0.5 - 0.02);
        tg.add(accentRail);

        tg.position.set(x, y, z);
        tg.rotation.y = rotY;
        scene.add(tg);
      };

      const mainTrussSpec = computeStandingSeamRoofSpec({
        family: 'box_truss',
        standDepth: dims.standDepth,
        spanLen: dims.straightHalfX * 2,
        isSouth: false,
        isAmateurGround: dims.isAmateurGround,
      });
      const southTrussSpec = computeStandingSeamRoofSpec({
        family: 'box_truss',
        standDepth: dims.standDepth,
        spanLen: dims.straightHalfX * 2,
        isSouth: true,
        isAmateurGround: dims.isAmateurGround,
      });
      const trussD = mainTrussSpec.canopyDepth;
      const southTrussD = southTrussSpec.canopyDepth;
      const outerZ = dims.standInnerZ + dims.standDepth + 0.72;
      const outerX = dims.standInnerX + dims.standDepth + 0.72;
      const fullSpanX = dims.isAmateurGround ? dims.pitchHalfX * 1.76 : dims.straightHalfX * 2 + 0.68;
      const fullSpanZ = dims.straightHalfZ * 2 + 0.68;

      if (dims.hasTopStand) {
        buildOpenTrussStandRoof(fullSpanX, trussD, 0, northRoofY - 0.2, -(outerZ - trussD * 0.5), 0, false);
      }
      if (dims.hasHomeEndStand) {
        buildOpenTrussStandRoof(fullSpanZ, trussD, -(outerX - trussD * 0.5), homeRoofY - 0.2, 0, Math.PI / 2, false);
      }
      if (dims.hasAwayEndStand && !hasOlympiaMarathonGate) {
        buildOpenTrussStandRoof(fullSpanZ, trussD, outerX - trussD * 0.5, awayRoofY - 0.2, 0, -Math.PI / 2, false);
      }
      if (dims.hasBottomStand && !isBombonera) {
        buildOpenTrussStandRoof(fullSpanX, southTrussD, 0, southRoofY - 0.2, outerZ - southTrussD * 0.5, Math.PI, true);
      }

      // Complete all 4 curved corner truss roof wraps whenever the bowl has corner seating (60k+ box, modern bowl, or truss_canopy on rounded bowls)
      if (dims.hasCorners) {
        const innerR = dims.isRoundedBowl ? dims.cornerInnerR : 0.12;
        const outerRoofR = innerR + dims.standDepth + 0.72;
        const cornerArcSegs = dims.isColossus ? 20 : 14;
        const trussCornerQuadrants: Array<{
          sx: -1 | 1;
          sz: -1 | 1;
          skip: boolean;
          yEnd: number;
          ySide: number;
          dEnd: number;
          dSide: number;
        }> = [
          {
            sx: -1,
            sz: -1,
            skip: !dims.hasHomeEndStand || !dims.hasTopStand,
            yEnd: homeRoofY,
            ySide: northRoofY,
            dEnd: trussD,
            dSide: trussD,
          },
          {
            sx: 1,
            sz: -1,
            skip: !dims.hasAwayEndStand || !dims.hasTopStand || hasOlympiaMarathonGate,
            yEnd: awayRoofY,
            ySide: northRoofY,
            dEnd: trussD,
            dSide: trussD,
          },
          {
            sx: -1,
            sz: 1,
            skip: isBombonera || !dims.hasHomeEndStand || !dims.hasBottomStand,
            yEnd: homeRoofY,
            ySide: southRoofY,
            dEnd: trussD,
            dSide: southTrussD,
          },
          {
            sx: 1,
            sz: 1,
            skip:
              isBombonera ||
              !dims.hasAwayEndStand ||
              !dims.hasBottomStand ||
              hasOlympiaMarathonGate,
            yEnd: awayRoofY,
            ySide: southRoofY,
            dEnd: trussD,
            dSide: southTrussD,
          },
        ];

        const trussCornerPostGeo = trackGeo(new THREE.BoxGeometry(0.28, 1, 0.28));
        for (const cq of trussCornerQuadrants) {
          if (cq.skip) continue;
          const ox = cq.sx * dims.straightHalfX;
          const oz = cq.sz * dims.straightHalfZ;
          buildCurvedRoofArc(
            cornerArcSegs,
            (u) => {
              const f = u / cornerArcSegs;
              const theta = f * (Math.PI * 0.5);
              const curRimD = cq.dEnd + (cq.dSide - cq.dEnd) * f;
              const rIn = Math.max(0.08, outerRoofR - curRimD);
              return {
                inX: ox + cq.sx * Math.cos(theta) * rIn,
                inZ: oz + cq.sz * Math.sin(theta) * rIn,
                outX: ox + cq.sx * Math.cos(theta) * outerRoofR,
                outZ: oz + cq.sz * Math.sin(theta) * outerRoofR,
                // Matches buildOpenTrussStandRoof world deck height: (standRoofY - 0.2) + chordH(0.62) + 0.05
                y: cq.yEnd + (cq.ySide - cq.yEnd) * f + 0.47,
              };
            },
            cq.sx * cq.sz < 0,
            roofMetalDeckMat,
            nightHaloMat,
            false,
            {
              thickness: mainTrussSpec.edgeThickness,
              pitchRise: mainTrussSpec.pitchRise,
              ridgeExtraH: 0.2,
              ribCount: dims.isColossus ? 7 : 5,
            }
          );
          for (const cf of [0.32, 0.68]) {
            const theta = cf * (Math.PI * 0.5);
            const colY = cq.yEnd + (cq.ySide - cq.yEnd) * cf + 0.47;
            const post = new THREE.Mesh(trussCornerPostGeo, trussDarkSteelMat);
            post.scale.set(1, colY, 1);
            post.position.set(
              ox + cq.sx * Math.cos(theta) * (outerRoofR - 0.06),
              colY * 0.5,
              oz + cq.sz * Math.sin(theta) * (outerRoofR - 0.06)
            );
            scene.add(post);
          }
        }
      }
    } else {
      // PITCHED STANDING-SEAM ARCHITECTURAL ROOF SHELLS (Rounded Bowls & Modern Mega Arenas!)
      const roofDeckMat = roofMetalDeckMat;
      const buildRimCanopy = (
        w: number,
        d: number,
        x: number,
        y: number,
        z: number,
        edgeDir: 'N' | 'S' | 'W' | 'E'
      ) => {
        const isSouth = edgeDir === 'S';
        const isNS = edgeDir === 'N' || edgeDir === 'S';
        const span = isNS ? w : d;
        const depth = isNS ? d : w;
        const spec = computeStandingSeamRoofSpec({
          family: 'rounded_bowl',
          standDepth: dims.standDepth,
          spanLen: span,
          isSouth,
        });
        const rotY =
          edgeDir === 'N' ? 0 : edgeDir === 'S' ? Math.PI : edgeDir === 'W' ? Math.PI / 2 : -Math.PI / 2;
        const deckSlope = Math.atan2(spec.pitchRise, depth);
        const slopedLen = Math.sqrt(depth * depth + spec.pitchRise * spec.pitchRise) + 0.1;
        const cg = new THREE.Group();

        // 1. Pitched standing-seam metal / glazed skylight top deck
        const slab = new THREE.Mesh(
          trackGeo(
            new THREE.BoxGeometry(
              span,
              roofRenderCfg.skipSoffit ? 0.06 : spec.edgeThickness * 0.55,
              slopedLen
            )
          ),
          roofDeckMat
        );
        slab.position.set(0, spec.pitchRise * 0.5 + 0.14, 0);
        slab.rotation.x = deckSlope;
        if (roofRenderCfg.renderOrder > 0) {
          slab.renderOrder = roofRenderCfg.renderOrder;
          glassRoofMeshes.push(slab);
        }
        cg.add(slab);

        // 2. Shadowed underside soffit ceiling (omitted on translucent glass roofs to prevent double shading)
        if (!roofRenderCfg.skipSoffit) {
          const soffit = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(span - 0.08, 0.08, slopedLen - 0.18)),
            roofSoffitDarkMat
          );
          soffit.position.set(0, spec.pitchRise * 0.5 - 0.05, 0);
          soffit.rotation.x = deckSlope;
          cg.add(soffit);
        }

        // 3. Elevated outer rear ridge / parapet spine beam
        const rearRidge = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(span, spec.ridgeBeamHeight + spec.edgeThickness * 0.5, 0.24)),
          roofRidgeMat
        );
        rearRidge.position.set(0, spec.pitchRise + spec.ridgeBeamHeight * 0.44 + 0.08, -depth * 0.5 + 0.06);
        cg.add(rearRidge);

        // 4. Crisp front fascia overhang + club-color inner trim + metallic outer drip edge
        const frontFascia = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(span, spec.edgeThickness + 0.08, 0.2)),
          roofFasciaMat
        );
        frontFascia.position.set(0, 0.06, depth * 0.5 - 0.04);
        cg.add(frontFascia);

        const trim = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(span, 0.18, 0.16)),
          nightHaloMat
        );
        trim.position.set(0, -spec.edgeThickness * 0.45 - 0.05, depth * 0.5 - 0.02);
        cg.add(trim);

        const outerEdge = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(span, 0.12, 0.22)),
          rimEdgeMat
        );
        outerEdge.position.set(0, spec.pitchRise + spec.ridgeBeamHeight + 0.08, -depth * 0.5 + 0.05);
        cg.add(outerEdge);

        // 5. Raised transverse portal bay ribs dividing each stand into crisp bays
        const bayW = span / spec.bayCount;
        for (let b = 0; b <= spec.bayCount; b++) {
          const bx = -span * 0.5 + b * bayW;
          const rib = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(spec.ribWidth, spec.ribHeight, slopedLen + 0.02)),
            roofRibMat
          );
          rib.position.set(bx, spec.pitchRise * 0.5 + 0.14 + spec.edgeThickness * 0.28 + spec.ribHeight * 0.42, 0);
          rib.rotation.x = deckSlope;
          cg.add(rib);
        }

        cg.position.set(x, y, z);
        cg.rotation.y = rotY;
        scene.add(cg);
      };

      // Fuller architectural roof canopy (~42% of stand depth on N/W/E, slim sightline-safe South canopy)
      const mainRoundedSpec = computeStandingSeamRoofSpec({
        family: 'rounded_bowl',
        standDepth: dims.standDepth,
        spanLen: dims.straightHalfX * 2,
        isSouth: false,
      });
      const southRoundedSpec = computeStandingSeamRoofSpec({
        family: 'rounded_bowl',
        standDepth: dims.standDepth,
        spanLen: dims.straightHalfX * 2,
        isSouth: true,
      });
      const rimD = mainRoundedSpec.canopyDepth;
      const southRimD = southRoundedSpec.canopyDepth;
      const ringOuterZ = dims.standInnerZ + dims.standDepth + 0.95;
      const ringOuterX = dims.standInnerX + dims.standDepth + 0.95;

      const straightSpanPad = dims.hasCorners ? (roofRenderCfg.skipSoffit ? -0.06 : -0.02) : 0.12;
      buildRimCanopy(
        dims.straightHalfX * 2 + straightSpanPad,
        rimD,
        0,
        northRoofY,
        -(ringOuterZ - rimD * 0.5),
        'N'
      );
      if (dims.hasBottomStand && !isBombonera) {
        buildRimCanopy(
          dims.straightHalfX * 2 + straightSpanPad,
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
          dims.straightHalfZ * 2 + straightSpanPad,
          -(ringOuterX - rimD * 0.5),
          homeRoofY,
          0,
          'W'
        );
      }
      if (dims.hasAwayEndStand && !hasOlympiaMarathonGate) {
        buildRimCanopy(
          rimD,
          dims.straightHalfZ * 2 + straightSpanPad,
          ringOuterX - rimD * 0.5,
          awayRoofY,
          0,
          'E'
        );
      }

      // Smooth Curved Corner Standing-Seam Roof Wraps + Grounded Corner Columns!
      if (dims.hasCorners) {
        const innerR = dims.isRoundedBowl ? dims.cornerInnerR : 0.12;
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
            skip: hasOlympiaMarathonGate,
            yEnd: awayRoofY,
            ySide: northRoofY,
            dEnd: rimD,
            dSide: rimD,
          },
          { sx: -1, sz: 1, skip: isBombonera, yEnd: homeRoofY, ySide: southRoofY, dEnd: rimD, dSide: southRimD },
          {
            sx: 1,
            sz: 1,
            skip: isBombonera || hasOlympiaMarathonGate,
            yEnd: awayRoofY,
            ySide: southRoofY,
            dEnd: rimD,
            dSide: southRimD,
          },
        ];

        const cornerArcSegs = dims.isColossus ? 20 : 14;
        const cornerPostGeo = trackGeo(new THREE.BoxGeometry(0.28, 1, 0.28));
        for (const cq of cornerQuadrants) {
          if (cq.skip) continue;
          const ox = cq.sx * dims.straightHalfX;
          const oz = cq.sz * dims.straightHalfZ;
          buildCurvedRoofArc(
            cornerArcSegs,
            (u) => {
              const f = u / cornerArcSegs;
              const theta = f * (Math.PI * 0.5);
              const curRimD = cq.dEnd + (cq.dSide - cq.dEnd) * f;
              const rIn = Math.max(0.08, outerRoofR - curRimD);
              return {
                inX: ox + cq.sx * Math.cos(theta) * rIn,
                inZ: oz + cq.sz * Math.sin(theta) * rIn,
                outX: ox + cq.sx * Math.cos(theta) * outerRoofR,
                outZ: oz + cq.sz * Math.sin(theta) * outerRoofR,
                // Matches buildRimCanopy top surface height flush to within 0.003 units
                y: cq.yEnd + (cq.ySide - cq.yEnd) * f + 0.06,
              };
            },
            cq.sx * cq.sz < 0,
            roofDeckMat,
            nightHaloMat,
            false,
            {
              thickness: mainRoundedSpec.edgeThickness,
              pitchRise: mainRoundedSpec.pitchRise,
              ridgeExtraH: 0.2,
              ribCount: dims.isColossus ? 7 : 5,
            }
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

    // --- 1. ULTRAS FIRST STRATEGY: Proportional safe-standing barriers, recessed Capo & drum stand,
    // crisp ULTRAS FIRST front banner, back-rail blueprint flags & airy GPU-instanced two-stick banners! ---
    const isCompactStand =
      !dims.isOvalTrackBowl && (dims.standDepth < 5.0 || dims.standHeight < 5.2 || dims.isSemiProGround);
    const steelRailMat = makeToon('#CBD5E1');
    const darkMetalMat = makeToon('#334155');
    const drumSkinMat = makeToon('#F8FAFC');
    const pyroBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FF5A1F' }));
    const shortClubLabel = getShortCurvaName(config.club.name);
    const ultrasBannerTex = trackTex(
      createCurvaBannerTexture(
        `${shortClubLabel} · ULTRAS`,
        bannerTheme.primary,
        bannerTheme.secondary,
        bannerTheme.bannerText,
        22,
        homeBannerCrestOpts
      )
    );
    const ultraSpan = endSpan * ultrasTierProfile.spanFrac;
    const ultrasBannerWidth = dims.isOvalTrackBowl
      ? Math.max(3.2, Math.min(endSpan * 0.7, 9.2) * ultrasTierProfile.spanFrac)
      : Math.max(3.2, ultraSpan * 0.9);
    const ultrasBannerHeight = Math.min(
      1.18,
      Math.max(0.68, dims.standHeight * 0.23 * (0.76 + 0.24 * ultrasTierProfile.spanFrac))
    );
    const ultrasBannerMat = trackMat(
      new THREE.MeshBasicMaterial({ map: ultrasBannerTex, side: THREE.DoubleSide })
    );
    const showOvalWestUltras = !dims.isSmallOvalVenue || dims.hasHomeEndStand;
    if (dims.isOvalTrackBowl) {
      if (showOvalWestUltras) {
        const ultrasHalfArc = Math.min(0.38, (ultrasBannerWidth * 0.5) / Math.max(8, dims.ovalInnerRz));
        const ultrasBanner = new THREE.Mesh(
          buildOvalArcBannerGeo(
            dims.ovalInnerRx - 0.26,
            dims.ovalInnerRz - 0.26,
            Math.PI - ultrasHalfArc,
            Math.PI + ultrasHalfArc,
            0.06,
            0.6,
            14
          ),
          ultrasBannerMat
        );
        policyGroups.ultras.add(ultrasBanner);
      }
    } else {
      const ultrasBanner = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(ultrasBannerWidth, ultrasBannerHeight)),
        ultrasBannerMat
      );
      ultrasBanner.rotation.y = Math.PI / 2;
      const uBannerBaseY = dims.isAmateurGround ? 0.36 : 0.64;
      ultrasBanner.position.set(-(homeEdgeX - 0.09), uBannerBaseY + ultrasBannerHeight * 0.5, 0);
      policyGroups.ultras.add(ultrasBanner);
    }

    // Safe-standing metallic crush barrier rails tiered up the active Home Curva (ellipse-aligned on oval bowls!)
    // Grouped separately so they hide automatically when the dedicated Safe-Standing Terrace is installed.
    const policyUltrasRails = new THREE.Group();
    const policyFootprint = layout.homeStandingFootprint;
    if (dims.isOvalTrackBowl) {
      if (showOvalWestUltras) {
        const segs = Math.max(2, Math.round(5 * ultrasTierProfile.spanFrac));
        const railHalfArc = policyFootprint.enabled
          ? Math.max(0.18, policyFootprint.halfArcRad * 0.72)
          : 0.32 * ultrasTierProfile.spanFrac;
        const arcStart = Math.PI - railHalfArc;
        const arcEnd = Math.PI + railHalfArc;
        const maxRailRf = policyFootprint.enabled ? policyFootprint.maxRowFrac : ultrasTierProfile.depthFrac;
        const ovalRailRows = Math.max(1, Math.round(3 * Math.min(1, maxRailRf)));
        for (let r = 0; r < ovalRailRows; r++) {
          const rf =
            ovalRailRows === 1
              ? Math.min(0.28, maxRailRf * 0.55)
              : 0.16 + (r / (ovalRailRows - 1)) * Math.max(0.18, maxRailRf * 0.64);
          const d = deckProfileDepth(rf);
          for (let s = 0; s < segs; s++) {
            const t0 = arcStart + (s / segs) * (arcEnd - arcStart);
            const t1 = arcStart + ((s + 1) / segs) * (arcEnd - arcStart);
            const tMid = (t0 + t1) * 0.5;
            const localH =
              dims.standHeight +
              (dims.southHeight - dims.standHeight) * Math.max(0, Math.sin(tMid)) * 0.65;
            const ry = deckProfileY(rf, localH) + 0.48;
            const x0 = Math.cos(t0) * (dims.ovalInnerRx + d);
            const z0 = Math.sin(t0) * (dims.ovalInnerRz + d);
            const x1 = Math.cos(t1) * (dims.ovalInnerRx + d);
            const z1 = Math.sin(t1) * (dims.ovalInnerRz + d);
            const segLen = Math.hypot(x1 - x0, z1 - z0);
            const rail = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.1, 0.1, segLen)),
              steelRailMat
            );
            rail.position.set((x0 + x1) * 0.5, ry, (z0 + z1) * 0.5);
            rail.rotation.y = Math.atan2(x1 - x0, z1 - z0);
            policyUltrasRails.add(rail);
          }
        }
      }
    } else {
      const baseRailRows = isCompactStand ? 2 : 3;
      const maxRailRf = policyFootprint.enabled ? policyFootprint.maxRowFrac : ultrasTierProfile.depthFrac;
      const railRows = Math.max(1, Math.round(baseRailRows * Math.min(1, maxRailRf)));
      const railSpan = policyFootprint.enabled
        ? Math.max(2.2, policyFootprint.standingSpan - 0.56)
        : Math.max(2.6, ultraSpan * 0.84);
      for (let r = 0; r < railRows; r++) {
        const rf =
          railRows === 1
            ? Math.min(0.26, maxRailRf * 0.55)
            : 0.18 + (r / (railRows - 1)) * Math.max(0.16, maxRailRf * 0.62);
        const d = deckProfileDepth(rf);
        const ry = deckProfileY(rf, dims.standHeight) + 0.48;
        const rail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.1, 0.1, railSpan)),
          steelRailMat
        );
        rail.position.set(-(homeEdgeX + d), ry, 0);
        policyUltrasRails.add(rail);
      }
    }
    policyGroups.ultras.add(policyUltrasRails);
    (policyGroups.ultras.userData as Record<string, unknown>).policyUltrasRails = policyUltrasRails;

    // Compact Capo Megaphone Podium + Bass Drum(s) recessed cleanly onto the front terrace parapet
    // Scales smoothly from a modest grassroots capo spot to a commanding Tier 1 double-drum stage!
    if (!dims.isOvalTrackBowl || showOvalWestUltras) {
      const capoS = ultrasTierProfile.capoScale;
      const capoX = -(homeEdgeX + 0.18);
      const capoY = ultrasBannerHeight + 0.36;
      const capoStage = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.76 * capoS, 0.52 * capoS, (ultrasTierProfile.hasDualDrums ? 2.15 : 1.28) * capoS)),
        darkMetalMat
      );
      capoStage.position.set(capoX, capoY - 0.1 * capoS, 0);
      const drumShellGeo = trackGeo(new THREE.CylinderGeometry(0.24 * capoS, 0.24 * capoS, 0.3 * capoS, 10));
      const drumShellMat = makeToon(bannerTheme.primary);
      const capoDrumOffsets = ultrasTierProfile.hasDualDrums ? [-0.68 * capoS, 0.68 * capoS] : [0.34 * capoS];
      for (const dz of capoDrumOffsets) {
        const drumShell = new THREE.Mesh(drumShellGeo, drumShellMat);
        drumShell.rotation.z = Math.PI / 2;
        drumShell.position.set(capoX + 0.06, capoY + 0.32 * capoS, dz);
        const drumHead = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.21 * capoS, 0.21 * capoS, 0.32 * capoS, 10)),
          drumSkinMat
        );
        drumHead.rotation.z = Math.PI / 2;
        drumHead.position.set(capoX + 0.06, capoY + 0.32 * capoS, dz);
        policyGroups.ultras.add(drumShell, drumHead);
      }
      const megaphoneCone = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.16 * capoS, 0.34 * capoS, 8)),
        drumSkinMat
      );
      megaphoneCone.rotation.z = -Math.PI / 2;
      megaphoneCone.position.set(capoX + 0.22, capoY + 0.42 * capoS, ultrasTierProfile.hasDualDrums ? 0 : -0.24 * capoS);
      policyGroups.ultras.add(capoStage, megaphoneCone);
    }

    // Sleek low-profile pyro rig boxes strictly flanking outside the goalposts (tier-scaled: 0 in T9-11, 2 in T5-8, 4 in T1-4)
    if (ultrasTierProfile.pyroRigBoxCount > 0) {
      const rigBoxGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.32, 0.38));
      const rigBeaconGeo = trackGeo(new THREE.SphereGeometry(0.15, 6, 6));
      if (dims.isOvalTrackBowl) {
        if (showOvalWestUltras) {
          const ovalRigOffsets =
            ultrasTierProfile.pyroRigBoxCount >= 4
              ? [-0.34 * ultrasTierProfile.spanFrac, -0.18 * ultrasTierProfile.spanFrac, 0.18 * ultrasTierProfile.spanFrac, 0.34 * ultrasTierProfile.spanFrac]
              : [-0.22 * ultrasTierProfile.spanFrac, 0.22 * ultrasTierProfile.spanFrac];
          for (const thetaOff of ovalRigOffsets) {
            const theta = Math.PI + thetaOff;
            const rx = Math.cos(theta) * (dims.ovalInnerRx - 0.32);
            const rz = Math.sin(theta) * (dims.ovalInnerRz - 0.32);
            const rigBox = new THREE.Mesh(rigBoxGeo, darkMetalMat);
            rigBox.position.set(rx, 0.2, rz);
            const beacon = new THREE.Mesh(rigBeaconGeo, pyroBeaconMat);
            beacon.position.set(rx, 0.46, rz);
            policyGroups.ultras.add(rigBox, beacon);
          }
        }
      } else {
        const outerPz = Math.max(3.1, Math.min(ultraSpan * 0.44, 5.4));
        const innerPz = Math.max(3.0, outerPz * 0.66);
        const rectRigZ =
          ultrasTierProfile.pyroRigBoxCount >= 4
            ? [-outerPz, -innerPz, innerPz, outerPz]
            : [-outerPz, outerPz];
        for (const pz of rectRigZ) {
          const rigBox = new THREE.Mesh(rigBoxGeo, darkMetalMat);
          rigBox.position.set(-(homeEdgeX - 0.18), 0.2, pz);
          const beacon = new THREE.Mesh(rigBeaconGeo, pyroBeaconMat);
          beacon.position.set(-(homeEdgeX - 0.18), 0.45, pz);
          policyGroups.ultras.add(rigBox, beacon);
        }
      }
    }

    // Shared club-logo flag materials (reused by both blueprint terrace flags & live waving matchday flags!)
    const homeFlagPriTex = trackTex(
      createClubFlagTexture(
        config.club,
        bannerTheme.primary,
        bannerTheme.secondary,
        'primary',
        maxAnisotropy,
        isSceneDisposed,
        isModActive,
        handleHomeCrestUpdated
      )
    );
    const homeFlagSecTex = trackTex(
      createClubFlagTexture(
        config.club,
        bannerTheme.primary,
        bannerTheme.secondary,
        'secondary',
        maxAnisotropy,
        isSceneDisposed,
        isModActive,
        handleHomeCrestUpdated
      )
    );
    const sharedHomeFlagPriMat = trackMat(
      new THREE.MeshToonMaterial({
        map: homeFlagPriTex,
        color: '#FFFFFF',
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    );
    const sharedHomeFlagSecMat = trackMat(
      new THREE.MeshToonMaterial({
        map: homeFlagSecTex,
        color: '#FFFFFF',
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    );
    (policyGroups.ultras.userData as Record<string, unknown>).sharedHomeFlagPriMat = sharedHomeFlagPriMat;
    (policyGroups.ultras.userData as Record<string, unknown>).sharedHomeFlagSecMat = sharedHomeFlagSecMat;

    // Tasteful back-rail club-crested blueprint flags scaled to the tier's ultra section footprint
    // (hidden during live matchday so they never double-stack with waving flags!)
    const blueprintBackFlags = new THREE.Group();
    const backFlagSeed = Math.abs(
      (config.club?.id || 17) * 19 + Math.round(hashDeterministic((config.club?.name?.length || 5) * 13.7) * 97)
    );
    const backFlagCount = Math.min(isCompactStand ? 3 : 5, Math.max(3, ultrasTierProfile.maxBackFlags));
    const backFlagDepthRf = Math.min(0.84, Math.max(0.28, ultrasTierProfile.depthFrac * 0.78));
    const mainBpSpec = FAN_FLAG_SIZES.main;
    const shortBpSpec = FAN_FLAG_SIZES.short;
    const uMainPoleGeo = trackGeo(
      new THREE.CylinderGeometry(mainBpSpec.poleRadiusTop, mainBpSpec.poleRadiusBottom, mainBpSpec.poleHeight, 5)
    );
    const uMainClothGeo = trackGeo(new THREE.PlaneGeometry(mainBpSpec.clothWidth, mainBpSpec.clothHeight));
    uMainClothGeo.translate(mainBpSpec.clothHalfSpanX, 0, 0);
    const uShortPoleGeo = trackGeo(
      new THREE.CylinderGeometry(shortBpSpec.poleRadiusTop, shortBpSpec.poleRadiusBottom, shortBpSpec.poleHeight, 5)
    );
    const uShortClothGeo = trackGeo(new THREE.PlaneGeometry(shortBpSpec.clothWidth, shortBpSpec.clothHeight));
    uShortClothGeo.translate(shortBpSpec.clothHalfSpanX, 0, 0);
    const bpRoofBottomY =
      effectiveHasRoof && !(dims.isOvalTrackBowl && dims.isSmallOvalVenue)
        ? roofY - 0.34
        : null;
    for (let i = 0; i < backFlagCount; i++) {
      const f = backFlagCount === 1 ? 0.5 : i / (backFlagCount - 1);
      const kind = classifyHomeFlagKindWithVariation(i, backFlagCount, backFlagSeed);
      const spec = kind === 'main' ? mainBpSpec : shortBpSpec;
      const rf = kind === 'main' ? Math.min(0.22, backFlagDepthRf) : backFlagDepthRf;
      let fx: number;
      let fy: number;
      let fz: number;
      let clothRotY: number;
      if (dims.isOvalTrackBowl) {
        const halfArc = 0.36 * ultrasTierProfile.spanFrac;
        const theta = showOvalWestUltras
          ? Math.PI - halfArc + f * halfArc * 2
          : -Math.PI * 0.72 + f * Math.PI * 0.24;
        const d = deckProfileDepth(rf);
        fx = Math.cos(theta) * (dims.ovalInnerRx + d);
        fz = Math.sin(theta) * (dims.ovalInnerRz + d);
        fy = deckProfileY(rf, dims.standHeight) + 0.08;
        clothRotY = Math.atan2(-fx, -fz) - Math.PI * 0.22;
      } else {
        const halfZ = ultraSpan * 0.36;
        fz = -halfZ + f * halfZ * 2;
        fx = -(homeEdgeX + deckProfileDepth(rf));
        fy = deckProfileY(rf, dims.standHeight);
        clothRotY = Math.PI * 0.22;
      }
      const poleTopLocal = Math.max(
        spec.poleCenterY + spec.poleHeight * 0.5,
        spec.clothCenterY + spec.clothHeight * 0.5
      );
      const bpScale = Math.min(1.0, computeRoofSafeFlagScale(fy, bpRoofBottomY, poleTopLocal, 0.3));
      const bpGrp = new THREE.Group();
      const pole = new THREE.Mesh(kind === 'main' ? uMainPoleGeo : uShortPoleGeo, steelRailMat);
      pole.position.y = spec.poleCenterY;
      const cloth = new THREE.Mesh(
        kind === 'main' ? uMainClothGeo : uShortClothGeo,
        i % 2 === 0 ? sharedHomeFlagPriMat : sharedHomeFlagSecMat
      );
      cloth.rotation.y = clothRotY;
      cloth.position.y = spec.clothCenterY;
      bpGrp.add(pole, cloth);
      bpGrp.position.set(fx, fy, fz);
      bpGrp.scale.setScalar(bpScale);
      blueprintBackFlags.add(bpGrp);
    }
    policyGroups.ultras.add(blueprintBackFlags);
    (policyGroups.ultras.userData as Record<string, unknown>).blueprintBackFlags = blueprintBackFlags;

    // GPU-Instanced European Two-Stick Banners ("Doppelhalter") scaled proportionally to stand size!
    // Uses just 3 InstancedMeshes total (poles + 2 banner variants) with generous breathing room so fans stay visible!
    const twoStickTexA = trackTex(
      createTwoStickBannerTexture(
        config.club,
        bannerTheme.primary,
        bannerTheme.secondary,
        'stripes',
        maxAnisotropy,
        isSceneDisposed,
        isModActive,
        handleHomeCrestUpdated
      )
    );
    const twoStickTexB = trackTex(
      createTwoStickBannerTexture(
        config.club,
        bannerTheme.primary,
        bannerTheme.secondary,
        'checks',
        maxAnisotropy,
        isSceneDisposed,
        isModActive,
        handleHomeCrestUpdated
      )
    );
    const twoStickMatA = trackMat(
      new THREE.MeshToonMaterial({
        map: twoStickTexA,
        color: '#FFFFFF',
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    );
    const twoStickMatB = trackMat(
      new THREE.MeshToonMaterial({
        map: twoStickTexB,
        color: '#FFFFFF',
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
      })
    );
    const twoStickPoleMat = makeToon('#F8FAFC');
    const homeTwoStickSpec = FAN_FLAG_SIZES.homeDoppelhalter;
    const twoStickPoleGeo = trackGeo(
      new THREE.CylinderGeometry(
        homeTwoStickSpec.poleRadiusTop,
        homeTwoStickSpec.poleRadiusBottom,
        homeTwoStickSpec.poleHeight,
        5
      )
    );
    const twoStickClothGeo = trackGeo(
      new THREE.PlaneGeometry(homeTwoStickSpec.clothWidth, homeTwoStickSpec.clothHeight)
    );

    const baseTwoStickMax = isCompactStand ? 5 : dims.hasUpperRing ? 10 : 8;
    const TWO_STICK_COUNT = Math.max(2, Math.min(baseTwoStickMax, ultrasTierProfile.maxTwoStickBanners));
    const twoStickRows = TWO_STICK_COUNT <= 3 ? 1 : isCompactStand ? 1 : 2;
    const twoStickSpecs: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      phase: number;
      variant: 0 | 1;
      variantIdx: number;
    }> = [];
    let tsIdxA = 0;
    let tsIdxB = 0;
    for (let i = 0; i < TWO_STICK_COUNT; i++) {
      const row = i % twoStickRows;
      const col = Math.floor(i / twoStickRows);
      const colCount = Math.ceil(TWO_STICK_COUNT / twoStickRows);
      const frac = (col + 0.5) / colCount;
      const rawRf =
        twoStickRows === 1
          ? 0.42 + (i % 2 === 0 ? -0.1 : 0.14)
          : 0.24 + row * 0.34;
      const rf = Math.min(0.82, Math.max(0.14, rawRf * ultrasTierProfile.depthFrac));
      const variant: 0 | 1 = i % 2 === 0 ? 0 : 1;
      const variantIdx = variant === 0 ? tsIdxA++ : tsIdxB++;
      if (dims.isOvalTrackBowl) {
        const halfArc = 0.4 * ultrasTierProfile.spanFrac;
        const theta = showOvalWestUltras
          ? Math.PI - halfArc + frac * halfArc * 2 + (row % 2 === 0 ? -0.02 : 0.02)
          : -Math.PI * 0.72 + frac * Math.PI * 0.28 + (row % 2 === 0 ? -0.02 : 0.02);
        const d = deckProfileDepth(rf);
        const bx = Math.cos(theta) * (dims.ovalInnerRx + d);
        const bz = Math.sin(theta) * (dims.ovalInnerRz + d);
        const by = deckProfileY(rf, dims.standHeight) + 0.36;
        twoStickSpecs.push({
          x: bx,
          y: by,
          z: bz,
          rotY: Math.atan2(-bx, -bz),
          phase: i * 0.89,
          variant,
          variantIdx,
        });
      } else {
        const halfZ = ultraSpan * 0.38;
        const bx = -(homeEdgeX + deckProfileDepth(rf));
        const by = deckProfileY(rf, dims.standHeight) + 0.2;
        const bz = -halfZ + frac * halfZ * 2 + (row === 1 ? 0.24 : 0);
        twoStickSpecs.push({
          x: bx,
          y: by,
          z: bz,
          rotY: Math.PI / 2,
          phase: i * 0.89,
          variant,
          variantIdx,
        });
      }
    }

    const ultrasTwoStickPoleMesh = new THREE.InstancedMesh(
      twoStickPoleGeo,
      twoStickPoleMat,
      TWO_STICK_COUNT * 2
    );
    const ultrasTwoStickClothA = new THREE.InstancedMesh(
      twoStickClothGeo,
      twoStickMatA,
      Math.max(1, tsIdxA)
    );
    const ultrasTwoStickClothB = new THREE.InstancedMesh(
      twoStickClothGeo,
      twoStickMatB,
      Math.max(1, tsIdxB)
    );
    ultrasTwoStickPoleMesh.frustumCulled = false;
    ultrasTwoStickClothA.frustumCulled = false;
    ultrasTwoStickClothB.frustumCulled = false;

    const placeTwoStickBanners = (
      tSec: number,
      bounceAmp: number,
      drumPhase?: number,
      swayWeight: number = 0
    ) => {
      const halfSpan = homeTwoStickSpec.clothHalfSpanX;
      const basePhase = typeof drumPhase === 'number' ? drumPhase : tSec * 4.8;
      for (let i = 0; i < twoStickSpecs.length; i++) {
        const sp = twoStickSpecs[i];
        const rawBeat = Math.sin(basePhase - sp.phase * 0.45);
        const groundedBounce = rawBeat > 0 ? Math.pow(rawBeat, 0.8) : 0;
        const lift = bounceAmp > 0 ? groundedBounce * bounceAmp * (1 - swayWeight * 0.55) : 0;
        const swayAmp = bounceAmp > 0 ? 0.05 + swayWeight * 0.14 : 0;
        const swayZ = Math.sin(basePhase * 0.5 - sp.phase * 0.3) * swayAmp;
        const cosR = Math.cos(sp.rotY);
        const sinR = Math.sin(sp.rotY);

        // Twin slender vertical poles flanking left & right edges of the banner
        for (let p = 0; p < 2; p++) {
          const side = p === 0 ? -halfSpan : halfSpan;
          dummy.position.set(
            sp.x + cosR * side,
            sp.y + homeTwoStickSpec.poleCenterY + lift,
            sp.z - sinR * side
          );
          dummy.rotation.set(0, sp.rotY, swayZ);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          ultrasTwoStickPoleMesh.setMatrixAt(i * 2 + p, dummy.matrix);
        }

        // Banner cloth held cleanly above the terrace fans
        dummy.position.set(sp.x, sp.y + homeTwoStickSpec.clothCenterY + lift, sp.z);
        dummy.rotation.set(0, sp.rotY, swayZ);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (sp.variant === 0) {
          ultrasTwoStickClothA.setMatrixAt(sp.variantIdx, dummy.matrix);
        } else {
          ultrasTwoStickClothB.setMatrixAt(sp.variantIdx, dummy.matrix);
        }
      }
      ultrasTwoStickPoleMesh.instanceMatrix.needsUpdate = true;
      ultrasTwoStickClothA.instanceMatrix.needsUpdate = true;
      ultrasTwoStickClothB.instanceMatrix.needsUpdate = true;
    };
    placeTwoStickBanners(0, 0);
    policyGroups.ultras.add(ultrasTwoStickPoleMesh, ultrasTwoStickClothA, ultrasTwoStickClothB);
    (policyGroups.ultras.userData as Record<string, unknown>).animateTwoStickBanners = placeTwoStickBanners;

    // --- 2. FAMILY STRATEGY: Bright FAMILY ZONE flanking North banners, cheerful plaza family pavilion tents & friendly end banner ---
    const tunnelClearHalf = 2.35;
    const northWingSpan = Math.max(4.6, sideSpan * 0.44 - tunnelClearHalf);
    const northWingCenterX = tunnelClearHalf + northWingSpan * 0.5;

    const familyBannerTex = trackTex(
      createCurvaBannerTexture('FAMILY ZONE · ALL AGES', '#0284C7', '#FBBF24', '#FFFFFF')
    );
    const familyBannerMat = trackMat(new THREE.MeshBasicMaterial({ map: familyBannerTex }));
    const familyEndTex = trackTex(
      createCurvaBannerTexture(
        `${getShortCurvaName(config.club.name)} FANS`,
        '#0EA5E9',
        '#34D399',
        '#FFFFFF',
        18,
        homeBannerCrestOpts
      )
    );
    const familyEndMat = trackMat(new THREE.MeshBasicMaterial({ map: familyEndTex }));
    if (dims.isOvalTrackBowl) {
      const ovalNorthWingArcs: Array<[number, number]> = [
        [-Math.PI * 0.5 - 0.44, -Math.PI * 0.5 - 0.12],
        [-Math.PI * 0.5 + 0.12, -Math.PI * 0.5 + 0.36],
      ];
      for (const [aStart, aEnd] of ovalNorthWingArcs) {
        policyGroups.family.add(
          new THREE.Mesh(
            buildOvalArcBannerGeo(dims.ovalInnerRx - 0.26, dims.ovalInnerRz - 0.26, aStart, aEnd, 0.06, 0.6, 12),
            familyBannerMat
          )
        );
      }
      policyGroups.family.add(
        new THREE.Mesh(
          buildOvalArcBannerGeo(dims.ovalInnerRx - 0.26, dims.ovalInnerRz - 0.26, Math.PI - 0.34, Math.PI + 0.34, 0.06, 0.6, 14),
          familyEndMat
        )
      );
    } else {
      const familyBannerGeo = trackGeo(new THREE.PlaneGeometry(northWingSpan, 0.56));
      for (const sx of [-1, 1]) {
        const fb = new THREE.Mesh(familyBannerGeo, familyBannerMat);
        fb.position.set(sx * northWingCenterX, dims.isAmateurGround ? 0.30 : 0.68, -(northEdgeZ - 0.12));
        policyGroups.family.add(fb);
      }

      const familyEndBanner = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(endSpan * 0.78, 0.56)),
        familyEndMat
      );
      familyEndBanner.rotation.y = Math.PI / 2;
      familyEndBanner.position.set(-(homeEdgeX - 0.12), dims.isAmateurGround ? 0.30 : 0.68, 0);
      policyGroups.family.add(familyEndBanner);
    }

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
    if (dims.isOvalTrackBowl) {
      const ovalNorthWingArcs: Array<[number, number]> = [
        [-Math.PI * 0.5 - 0.44, -Math.PI * 0.5 - 0.12],
        [-Math.PI * 0.5 + 0.12, -Math.PI * 0.5 + 0.36],
      ];
      for (const [aStart, aEnd] of ovalNorthWingArcs) {
        policyGroups.commercial.add(
          new THREE.Mesh(
            buildOvalArcBannerGeo(dims.ovalInnerRx - 0.26, dims.ovalInnerRz - 0.26, aStart, aEnd, 0.06, 0.6, 12),
            commBannerMat
          )
        );
      }
      if (dims.hasBottomStand && !isBombonera) {
        policyGroups.commercial.add(
          new THREE.Mesh(
            buildOvalArcBannerGeo(dims.ovalInnerRx - 0.26, dims.ovalInnerRz - 0.26, Math.PI * 0.5 - 0.44, Math.PI * 0.5 + 0.44, 0.06, 0.6, 14),
            commBannerMat
          )
        );
      }
    } else {
      const commNorthGeo = trackGeo(new THREE.PlaneGeometry(northWingSpan, 0.56));
      for (const sx of [-1, 1]) {
        const cb = new THREE.Mesh(commNorthGeo, commBannerMat);
        cb.position.set(sx * northWingCenterX, dims.isAmateurGround ? 0.30 : 0.68, -(northEdgeZ - 0.12));
        policyGroups.commercial.add(cb);
      }

      if (dims.hasBottomStand && !isBombonera) {
        const commBannerS = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(sideSpan * 0.82, 0.54)),
          commBannerMat
        );
        commBannerS.rotation.y = Math.PI;
        commBannerS.position.set(0, 0.28, northEdgeZ - 0.12);
        policyGroups.commercial.add(commBannerS);
      }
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
  // 5C-2. DEDICATED ULTRAS SAFE-STANDING TERRACE (STEHPLATZ CRUSH BARRIERS)
  // Independent architectural feature toggled via Venue -> Color & Seating.
  // Built from `layout.homeStandingFootprint` (single source of truth shared with
  // seat removal & standingExtra fans) so stepped dark concrete, continuous sloped
  // side divider kerbs/handrails, and galvanized crush barriers never overlap seats.
  // =========================================================================
  const ultrasStandingGroup = new THREE.Group();
  const standingFootprint = layout.homeStandingFootprint;
  if (dims.hasHomeEndStand && standingFootprint.enabled) {
    const homeEdgeX = dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX;
    const standingSpan = standingFootprint.standingSpan;
    const maxRf = standingFootprint.isFullHeight ? 1.0 : 0.465;
    const terraceConcreteMat = makeToon('#748194', {
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const terraceRiserMat = makeToon('#556072', {
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const dividerKerbMat = makeToon('#475569');
    const steelTopRailMat = makeToon('#E2E8F0');
    const steelLowerBarMat = makeToon('#64748B');
    const stanchionPostMat = makeToon('#334155');
    const safetyStepMat = makeToon('#F59E0B');

    const baseBarrierRows = dims.isAmateurGround
      ? 3
      : dims.isSemiProGround
      ? 5
      : dims.isMegaArena
      ? 7
      : 6;
    const barrierRows = Math.max(3, Math.round(baseBarrierRows * maxRf));

    if (dims.isOvalTrackBowl) {
      // Exact match to oval HomeCurva angular span (cosT < -0.62 -> Math.PI ± 0.90 rad) scaled by tier
      // and foreground South height taper so solid lofted deck, risers & rails hug the ellipse flush!
      const arcStart = Math.PI - 0.86;
      const arcEnd = Math.PI + 0.86;
      const effArcStart = Math.PI - standingFootprint.halfArcRad;
      const effArcEnd = Math.PI + standingFootprint.halfArcRad;
      const segs = Math.max(4, standingFootprint.ovalSegs);
      const deckU = Math.max(10, segs * 2);
      const deckStops = standingFootprint.isFullHeight
        ? dims.hasUpperRing
          ? dims.hasThirdTier
            ? [0.0, 0.46, 0.5, 0.72, 0.76, 1.0]
            : [0.0, 0.46, 0.5, 1.0]
          : [0.0, 0.5, 1.0]
        : [0.0, 0.23, maxRf];

      // 1. Solid continuous sloped concrete terrace deck (+0.035 Y clearance above base wedge, zero Z-fighting)
      const ovalTerraceDeck = buildLoftedRingMesh(
        deckU,
        deckStops.length,
        (u, v) => {
          const theta = effArcStart + (u / deckU) * (effArcEnd - effArcStart);
          const rf = deckStops[v];
          const d = rf === 0 ? 0.08 : deckProfileDepth(rf) + (v === deckStops.length - 1 ? 0.16 : 0);
          const localH =
            dims.standHeight +
            (dims.southHeight - dims.standHeight) * Math.max(0, Math.sin(theta)) * 0.65;
          const y = deckProfileY(rf, localH) + 0.035;
          return [Math.cos(theta) * (dims.ovalInnerRx + d), y, Math.sin(theta) * (dims.ovalInnerRz + d)];
        },
        false,
        terraceConcreteMat,
        false
      );
      ultrasStandingGroup.add(ovalTerraceDeck);

      // 2. Crisp curved concrete step risers across the full depth of the standing terrace
      const ovalStepRows = Math.max(6, Math.round(dims.standDepth * 1.35 * maxRf));
      for (let sr = 0; sr < ovalStepRows; sr++) {
        const rf = (sr / Math.max(1, ovalStepRows - 1)) * maxRf;
        const d = deckProfileDepth(rf);
        for (let s = 0; s < segs; s++) {
          const t0 = effArcStart + (s / segs) * (effArcEnd - effArcStart);
          const t1 = effArcStart + ((s + 1) / segs) * (effArcEnd - effArcStart);
          const tMid = (t0 + t1) * 0.5;
          const localH =
            dims.standHeight +
            (dims.southHeight - dims.standHeight) * Math.max(0, Math.sin(tMid)) * 0.65;
          const baseY = deckProfileY(rf, localH);
          const x0 = Math.cos(t0) * (dims.ovalInnerRx + d);
          const z0 = Math.sin(t0) * (dims.ovalInnerRz + d);
          const x1 = Math.cos(t1) * (dims.ovalInnerRx + d);
          const z1 = Math.sin(t1) * (dims.ovalInnerRz + d);
          const segLen = Math.hypot(x1 - x0, z1 - z0);
          const yaw = Math.atan2(x1 - x0, z1 - z0);
          const riser = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.18, 0.085, segLen * 1.01)),
            sr % 2 === 0 ? terraceRiserMat : terraceConcreteMat
          );
          riser.position.set((x0 + x1) * 0.5, baseY + 0.055, (z0 + z1) * 0.5);
          riser.rotation.y = yaw;
          ultrasStandingGroup.add(riser);
        }
      }

      // 3. Radial steel divider handrails framing compact oval standing blocks against flanking bucket seats
      if (!standingFootprint.isFullWidth) {
        const radialPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.58, 0.08));
        for (const edgeTheta of [effArcStart, effArcEnd]) {
          const cosE = Math.cos(edgeTheta);
          const sinE = Math.sin(edgeTheta);
          const edgeH =
            dims.standHeight +
            (dims.southHeight - dims.standHeight) * Math.max(0, sinE) * 0.65;
          for (let k = 0; k < deckStops.length - 1; k++) {
            const rfA = deckStops[k];
            const rfB = deckStops[k + 1];
            const dA = rfA === 0 ? 0.14 : deckProfileDepth(rfA);
            const dB = deckProfileDepth(rfB) + (k + 1 === deckStops.length - 1 ? 0.12 : 0);
            const pA = new THREE.Vector3(
              cosE * (dims.ovalInnerRx + dA),
              deckProfileY(rfA, edgeH) + 0.56,
              sinE * (dims.ovalInnerRz + dA)
            );
            const pB = new THREE.Vector3(
              cosE * (dims.ovalInnerRx + dB),
              deckProfileY(rfB, edgeH) + 0.56,
              sinE * (dims.ovalInnerRz + dB)
            );
            ultrasStandingGroup.add(createStrutBetween(pA, pB, 0.065, steelTopRailMat));
            const kA = pA.clone();
            kA.y -= 0.36;
            const kB = pB.clone();
            kB.y -= 0.36;
            ultrasStandingGroup.add(createStrutBetween(kA, kB, 0.11, dividerKerbMat));
          }
          const postCount = Math.max(3, Math.round(5 * maxRf));
          for (let p = 0; p < postCount; p++) {
            const rf = (p / Math.max(1, postCount - 1)) * maxRf;
            const d = rf === 0 ? 0.16 : deckProfileDepth(rf);
            const post = new THREE.Mesh(radialPostGeo, stanchionPostMat);
            post.position.set(
              cosE * (dims.ovalInnerRx + d),
              deckProfileY(rf, edgeH) + 0.29,
              sinE * (dims.ovalInnerRz + d)
            );
            ultrasStandingGroup.add(post);
          }
        }
      }

      // 4. Tiered galvanized steel crush barriers cleanly inset inside the oval standing terrace
      const postGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.44, 0.075));
      const gangwayStepGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.52));
      const railArcStart = standingFootprint.isFullWidth ? effArcStart : effArcStart + 0.014;
      const railArcEnd = standingFootprint.isFullWidth ? effArcEnd : effArcEnd - 0.014;
      const ovalRfStart = 0.09;
      const ovalRfEnd = Math.max(ovalRfStart + 0.12, maxRf - 0.08);
      for (let r = 0; r < barrierRows; r++) {
        const rf = ovalRfStart + (r / Math.max(1, barrierRows - 1)) * (ovalRfEnd - ovalRfStart);
        const d = deckProfileDepth(rf);

        for (let s = 0; s < segs; s++) {
          const t0 = railArcStart + (s / segs) * (railArcEnd - railArcStart);
          const t1 = railArcStart + ((s + 1) / segs) * (railArcEnd - railArcStart);
          const tMid = (t0 + t1) * 0.5;
          const localH =
            dims.standHeight +
            (dims.southHeight - dims.standHeight) * Math.max(0, Math.sin(tMid)) * 0.65;
          const baseY = deckProfileY(rf, localH);
          const topRailY = baseY + 0.44;
          const midRailY = baseY + 0.24;

          const x0 = Math.cos(t0) * (dims.ovalInnerRx + d);
          const z0 = Math.sin(t0) * (dims.ovalInnerRz + d);
          const x1 = Math.cos(t1) * (dims.ovalInnerRx + d);
          const z1 = Math.sin(t1) * (dims.ovalInnerRz + d);
          const segLen = Math.hypot(x1 - x0, z1 - z0);
          const yaw = Math.atan2(x1 - x0, z1 - z0);
          const mx = (x0 + x1) * 0.5;
          const mz = (z0 + z1) * 0.5;

          // Leave crisp break gaps at the two radial gangways once the ultra section grows wide enough
          if (segs >= 8 && (s === Math.floor(segs * 0.27) || s === Math.floor(segs * 0.72))) {
            const marker = new THREE.Mesh(gangwayStepGeo, safetyStepMat);
            marker.position.set(mx, baseY + 0.085, mz);
            marker.rotation.y = yaw;
            ultrasStandingGroup.add(marker);
            continue;
          }

          const topBar = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.08, 0.08, segLen * 0.94)),
            steelTopRailMat
          );
          topBar.position.set(mx, topRailY, mz);
          topBar.rotation.y = yaw;

          const midBar = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.06, 0.055, segLen * 0.94)),
            steelLowerBarMat
          );
          midBar.position.set(mx, midRailY, mz);
          midBar.rotation.y = yaw;

          const postLocalH =
            dims.standHeight +
            (dims.southHeight - dims.standHeight) * Math.max(0, Math.sin(t0)) * 0.65;
          const postBaseY = deckProfileY(rf, postLocalH);
          const post = new THREE.Mesh(postGeo, stanchionPostMat);
          post.position.set(x0, postBaseY + 0.22, z0);

          ultrasStandingGroup.add(topBar, midBar, post);
        }
      }
      // Keep arcStart / arcEnd referenced cleanly for oval geometry parity checks
      void (arcEnd - arcStart);
    } else {
      // Rectangular & Continental curved bowls:
      // 1. Solid continuous sloped concrete terrace deck matching `deckProfileDepth`/`deckProfileY`
      //    so zero light-grey base-stand slivers ever peek through between rows!
      const deckStops = standingFootprint.isFullHeight
        ? dims.hasUpperRing
          ? dims.hasThirdTier
            ? [0.0, 0.46, 0.5, 0.72, 0.76, 1.0]
            : [0.0, 0.46, 0.5, 1.0]
          : [0.0, 1.0]
        : [0.0, maxRf];

      const dFront = 0.08;
      const dBack = standingFootprint.isFullHeight
        ? deckProfileDepth(1.0) + 0.22
        : deckProfileDepth(0.46) + 0.06;
      const yFront = deckProfileY(0.0, dims.standHeight);
      const yBack = deckProfileY(standingFootprint.isFullHeight ? 1.0 : 0.46, dims.standHeight);

      const terraceShape = new THREE.Shape();
      terraceShape.moveTo(dFront, yFront - 0.1);
      for (let k = 1; k < deckStops.length; k++) {
        const rf = deckStops[k];
        const dk = k === deckStops.length - 1 ? dBack : deckProfileDepth(rf);
        terraceShape.lineTo(dk, deckProfileY(rf, dims.standHeight) - 0.12);
      }
      terraceShape.lineTo(dBack, yBack + 0.035);
      for (let k = deckStops.length - 1; k >= 0; k--) {
        const rf = deckStops[k];
        terraceShape.lineTo(deckProfileDepth(rf), deckProfileY(rf, dims.standHeight) + 0.035);
      }
      terraceShape.lineTo(dFront, yFront + 0.035);
      terraceShape.closePath();

      const terraceDeckGeo = trackGeo(
        new THREE.ExtrudeGeometry(terraceShape, {
          depth: standingSpan,
          bevelEnabled: false,
        })
      );
      terraceDeckGeo.translate(0, 0, -standingSpan * 0.5);
      const terraceDeckMesh = new THREE.Mesh(terraceDeckGeo, terraceConcreteMat);
      terraceDeckMesh.position.set(-homeEdgeX, 0, 0);
      terraceDeckMesh.rotation.y = Math.PI;
      ultrasStandingGroup.add(terraceDeckMesh);

      // 2. Crisp alternating concrete terrace risers along every row of the standing slope
      const stepCount = Math.max(6, Math.round(dims.standDepth * 1.48 * maxRf));
      const stepSpan = Math.max(1.2, standingSpan - 0.08);
      const riserGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.085, stepSpan));
      for (let s = 0; s < stepCount; s++) {
        const rf = (s / Math.max(1, stepCount - 1)) * maxRf;
        const d = deckProfileDepth(rf);
        const baseY = deckProfileY(rf, dims.standHeight);
        const riser = new THREE.Mesh(
          riserGeo,
          s % 2 === 0 ? terraceRiserMat : terraceConcreteMat
        );
        riser.position.set(-(homeEdgeX + d), baseY + 0.055, 0);
        ultrasStandingGroup.add(riser);
      }

      // 3. Continuous sloped concrete divider kerb walls + galvanized steel handrails at ±halfSpanZ
      //    when flanked by seated wing blocks (guaranteed >= 0.31 clearance from outside bucket seats!)
      if (!standingFootprint.isFullWidth) {
        const kerbShape = new THREE.Shape();
        kerbShape.moveTo(dFront, yFront - 0.02);
        for (let k = 1; k < deckStops.length; k++) {
          const rf = deckStops[k];
          const dk = k === deckStops.length - 1 ? dBack : deckProfileDepth(rf);
          kerbShape.lineTo(dk, deckProfileY(rf, dims.standHeight) - 0.02);
        }
        kerbShape.lineTo(dBack, yBack + 0.32);
        for (let k = deckStops.length - 1; k >= 0; k--) {
          const rf = deckStops[k];
          kerbShape.lineTo(deckProfileDepth(rf), deckProfileY(rf, dims.standHeight) + 0.32);
        }
        kerbShape.lineTo(dFront, yFront + 0.32);
        kerbShape.closePath();

        const kerbGeo = trackGeo(
          new THREE.ExtrudeGeometry(kerbShape, {
            depth: 0.12,
            bevelEnabled: false,
          })
        );
        kerbGeo.translate(0, 0, -0.06);

        const fencePostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.34, 0.08));
        const fencePostsPerSide = Math.max(4, Math.round(6 * maxRf));

        for (const sideSign of [-1, 1]) {
          const fz = sideSign * standingFootprint.halfSpanZ;
          const kerbMesh = new THREE.Mesh(kerbGeo, dividerKerbMat);
          kerbMesh.position.set(-homeEdgeX, 0, fz);
          kerbMesh.rotation.y = Math.PI;
          ultrasStandingGroup.add(kerbMesh);

          // Continuous galvanized steel top handrail & stanchions seated atop the concrete kerb
          for (let k = 0; k < deckStops.length - 1; k++) {
            const rfA = deckStops[k];
            const rfB = deckStops[k + 1];
            const dA = k === 0 ? dFront + 0.06 : deckProfileDepth(rfA);
            const dB = k + 1 === deckStops.length - 1 ? dBack - 0.04 : deckProfileDepth(rfB);
            const pA = new THREE.Vector3(-(homeEdgeX + dA), deckProfileY(rfA, dims.standHeight) + 0.56, fz);
            const pB = new THREE.Vector3(-(homeEdgeX + dB), deckProfileY(rfB, dims.standHeight) + 0.56, fz);
            ultrasStandingGroup.add(createStrutBetween(pA, pB, 0.065, steelTopRailMat));
          }
          for (let f = 0; f < fencePostsPerSide; f++) {
            const rf = (f / Math.max(1, fencePostsPerSide - 1)) * maxRf;
            const d = f === 0 ? dFront + 0.1 : deckProfileDepth(rf);
            const baseY = deckProfileY(rf, dims.standHeight);
            const fencePost = new THREE.Mesh(fencePostGeo, stanchionPostMat);
            fencePost.position.set(-(homeEdgeX + d), baseY + 0.42, fz);
            ultrasStandingGroup.add(fencePost);
          }
        }
      }

      // 4. Crisp horizontal concrete + steel parapet coping bar when lower-tier standing meets an upper seated tier
      if (!standingFootprint.isFullHeight) {
        const topBeam = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.16, 0.24, standingSpan + 0.08)),
          dividerKerbMat
        );
        topBeam.position.set(-(homeEdgeX + dBack), yBack + 0.14, 0);
        const topRail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.08, 0.08, standingSpan + 0.08)),
          steelTopRailMat
        );
        topRail.position.set(-(homeEdgeX + dBack), yBack + 0.34, 0);
        ultrasStandingGroup.add(topBeam, topRail);
      }

      // 5. Twin amber-yellow vertical stair gangway markers once terrace expands beyond a single central block
      const hasMultiBayStanding = standingFootprint.hasMultiBay;
      const gangwayZ = standingFootprint.gangwayZ;
      if (hasMultiBayStanding) {
        const aisleOffsetsZ = [-gangwayZ, gangwayZ];
        const gangwayStepGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.56));
        const gangwayRows = barrierRows + 2;
        for (const az of aisleOffsetsZ) {
          for (let g = 0; g < gangwayRows; g++) {
            const rf = 0.06 + (g / Math.max(1, gangwayRows - 1)) * (maxRf - 0.1);
            const d = deckProfileDepth(rf);
            const baseY = deckProfileY(rf, dims.standHeight);
            const marker = new THREE.Mesh(gangwayStepGeo, safetyStepMat);
            marker.position.set(-(homeEdgeX + d), baseY + 0.085, az);
            ultrasStandingGroup.add(marker);
          }
        }
      }

      // 6. Tiered galvanized steel safe-standing crush barrier rows cleanly inset inside the standing block
      const sideInset = standingFootprint.isFullWidth ? 0.22 : 0.28;
      const usableHalfZ = Math.max(0.8, standingFootprint.halfSpanZ - sideInset);
      const gangwayHalfGap = 0.42;
      const blockSegments: Array<{ zCenter: number; span: number }> = hasMultiBayStanding
        ? [
            {
              zCenter: (-usableHalfZ + -(gangwayZ + gangwayHalfGap)) * 0.5,
              span: Math.max(0.6, usableHalfZ - (gangwayZ + gangwayHalfGap)),
            },
            {
              zCenter: 0,
              span: Math.max(0.8, (gangwayZ - gangwayHalfGap) * 2),
            },
            {
              zCenter: (gangwayZ + gangwayHalfGap + usableHalfZ) * 0.5,
              span: Math.max(0.6, usableHalfZ - (gangwayZ + gangwayHalfGap)),
            },
          ]
        : [{ zCenter: 0, span: Math.max(1.0, usableHalfZ * 2) }];
      const postGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.44, 0.08));
      const rfStart = 0.1;
      const rfEnd = Math.max(rfStart + 0.14, maxRf - 0.08);

      for (let r = 0; r < barrierRows; r++) {
        const rf = rfStart + (r / Math.max(1, barrierRows - 1)) * (rfEnd - rfStart);
        // Avoid placing a crush barrier directly on top of the 2nd-tier fascia step in multi-tier full-wall mode
        if (dims.hasUpperRing && Math.abs(rf - 0.48) < 0.045) continue;
        const d = deckProfileDepth(rf);
        const baseY = deckProfileY(rf, dims.standHeight);
        const rx = -(homeEdgeX + d);

        for (const seg of blockSegments) {
          if (seg.span < 0.5) continue;
          const topBar = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.085, 0.085, seg.span)),
            steelTopRailMat
          );
          topBar.position.set(rx, baseY + 0.44, seg.zCenter);

          const midBar = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.06, 0.055, seg.span)),
            steelLowerBarMat
          );
          midBar.position.set(rx, baseY + 0.24, seg.zCenter);

          ultrasStandingGroup.add(topBar, midBar);

          for (const pFrac of [-0.46, 0, 0.46]) {
            const post = new THREE.Mesh(postGeo, stanchionPostMat);
            post.position.set(rx, baseY + 0.22, seg.zCenter + seg.span * pFrac);
            ultrasStandingGroup.add(post);
          }
        }
      }
    }
  }
  scene.add(ultrasStandingGroup);
  ultrasStandingGroup.visible = Boolean(config.ultrasStandingSection) && dims.hasHomeEndStand;

  // =========================================================================
  // 5C-1B. SEATED HOME CURVA ARCHITECTURAL BOUNDARY FRAME
  // Visible when Ultras Safe-Standing is OFF in ultras-allocation countries so
  // dragging the Ultras Curva scaler produces immediate, clear 3D visual feedback
  // even on all-seater configurations (sleek balustrade centered strictly in seat
  // gaps with flush mitered corners and zero fascia/chair clipping).
  // =========================================================================
  const ultrasSeatedFrameGroup = new THREE.Group();
  if (
    dims.hasHomeEndStand &&
    standingFootprint.enabled &&
    fanAllocPolicy.ultrasAllocationAllowed &&
    !config.worldCupMode?.active
  ) {
    const seatedRailMat = makeToon('#E2E8F0');
    const seatedKerbMat = makeToon('#475569');
    const seatedPostMat = makeToon('#334155');
    const seatedMaxRf = standingFootprint.isFullHeight ? 1.0 : 0.46;
    const seatedStops = standingFootprint.isFullHeight
      ? dims.hasUpperRing
        ? dims.hasThirdTier
          ? [0.0, 0.46, 0.5, 0.72, 0.76, 1.0]
          : [0.0, 0.46, 0.5, 1.0]
        : [0.0, 1.0]
      : [0.0, seatedMaxRf];
    const railH = 0.36;
    const lowerRailH = 0.16;

    if (dims.isOvalTrackBowl) {
      const effArcStart = Math.PI - standingFootprint.halfArcRad;
      const effArcEnd = Math.PI + standingFootprint.halfArcRad;
      const segs = Math.max(4, standingFootprint.ovalSegs);
      const dFront = 0.24;
      for (let s = 0; s < segs; s++) {
        const t0 = effArcStart + (s / segs) * (effArcEnd - effArcStart);
        const t1 = effArcStart + ((s + 1) / segs) * (effArcEnd - effArcStart);
        const tMid = (t0 + t1) * 0.5;
        const localH =
          dims.standHeight +
          (dims.southHeight - dims.standHeight) * Math.max(0, Math.sin(tMid)) * 0.65;
        const y0 = deckProfileY(0.0, localH) + railH;
        const x0 = Math.cos(t0) * (dims.ovalInnerRx + dFront);
        const z0 = Math.sin(t0) * (dims.ovalInnerRz + dFront);
        const x1 = Math.cos(t1) * (dims.ovalInnerRx + dFront);
        const z1 = Math.sin(t1) * (dims.ovalInnerRz + dFront);
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const rail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.055, 0.055, segLen * 1.01)),
          seatedRailMat
        );
        rail.position.set((x0 + x1) * 0.5, y0, (z0 + z1) * 0.5);
        rail.rotation.y = Math.atan2(x1 - x0, z1 - z0);
        ultrasSeatedFrameGroup.add(rail);
      }
      if (!standingFootprint.isFullWidth) {
        for (const edgeTheta of [effArcStart, effArcEnd]) {
          const cosE = Math.cos(edgeTheta);
          const sinE = Math.sin(edgeTheta);
          const edgeH =
            dims.standHeight +
            (dims.southHeight - dims.standHeight) * Math.max(0, sinE) * 0.65;
          for (let k = 0; k < seatedStops.length - 1; k++) {
            const rfA = seatedStops[k];
            const rfB = seatedStops[k + 1];
            const dA = rfA === 0 ? dFront : deckProfileDepth(rfA);
            const dB = deckProfileDepth(rfB) + (k + 1 === seatedStops.length - 1 ? 0.02 : 0);
            const pA = new THREE.Vector3(
              cosE * (dims.ovalInnerRx + dA),
              deckProfileY(rfA, edgeH) + railH,
              sinE * (dims.ovalInnerRz + dA)
            );
            const pB = new THREE.Vector3(
              cosE * (dims.ovalInnerRx + dB),
              deckProfileY(rfB, edgeH) + railH,
              sinE * (dims.ovalInnerRz + dB)
            );
            ultrasSeatedFrameGroup.add(createStrutBetween(pA, pB, 0.03, seatedRailMat));
          }
        }
      }
    } else {
      const homeEdgeX = dims.standInnerX;
      // Centered strictly in the empty gap between inner and outer seat columns so ZERO chairs are impaled
      const seatedHalfZ = standingFootprint.isFullWidth
        ? standingFootprint.halfSpanZ
        : standingFootprint.seatedHalfSpanZ;
      const seatedSpan = seatedHalfZ * 2;
      const yFront = deckProfileY(0.0, dims.standHeight);
      const yBack = deckProfileY(seatedMaxRf, dims.standHeight);
      const dFront = 0.24;
      const dBack = standingFootprint.isFullHeight
        ? deckProfileDepth(1.0) + 0.06
        : deckProfileDepth(seatedMaxRf) + 0.02;

      // Sleek front-fence capo rail spanning the exact seated frame width (flush corner join at ±seatedHalfZ)
      const frontBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.052, 0.052, seatedSpan + 0.052)),
        seatedRailMat
      );
      frontBar.position.set(-(homeEdgeX + dFront), yFront + railH, 0);
      ultrasSeatedFrameGroup.add(frontBar);

      if (!standingFootprint.isFullWidth) {
        const postGeo = trackGeo(new THREE.BoxGeometry(0.042, railH - 0.02, 0.042));
        for (const sideSign of [-1, 1]) {
          const fz = sideSign * seatedHalfZ;
          for (let k = 0; k < seatedStops.length - 1; k++) {
            const rfA = seatedStops[k];
            const rfB = seatedStops[k + 1];
            const dA = k === 0 ? dFront : deckProfileDepth(rfA);
            const dB = k + 1 === seatedStops.length - 1 ? dBack : deckProfileDepth(rfB);
            const pA = new THREE.Vector3(-(homeEdgeX + dA), deckProfileY(rfA, dims.standHeight) + railH, fz);
            const pB = new THREE.Vector3(-(homeEdgeX + dB), deckProfileY(rfB, dims.standHeight) + railH, fz);
            ultrasSeatedFrameGroup.add(createStrutBetween(pA, pB, 0.026, seatedRailMat));
            const kA = new THREE.Vector3(-(homeEdgeX + dA), deckProfileY(rfA, dims.standHeight) + lowerRailH, fz);
            const kB = new THREE.Vector3(-(homeEdgeX + dB), deckProfileY(rfB, dims.standHeight) + lowerRailH, fz);
            ultrasSeatedFrameGroup.add(createStrutBetween(kA, kB, 0.022, seatedKerbMat));
          }
          const postCount = Math.max(3, Math.round(5 * seatedMaxRf));
          for (let p = 0; p < postCount; p++) {
            const rf = (p / Math.max(1, postCount - 1)) * seatedMaxRf;
            const d = p === 0 ? dFront : p === postCount - 1 ? dBack : deckProfileDepth(rf);
            const post = new THREE.Mesh(postGeo, seatedPostMat);
            post.position.set(-(homeEdgeX + d), deckProfileY(rf, dims.standHeight) + railH * 0.5, fz);
            ultrasSeatedFrameGroup.add(post);
          }
        }
      }

      if (!standingFootprint.isFullHeight) {
        const upperRail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.052, 0.052, seatedSpan + 0.052)),
          seatedRailMat
        );
        upperRail.position.set(-(homeEdgeX + dBack), yBack + railH, 0);
        ultrasSeatedFrameGroup.add(upperRail);
      }
    }
  }
  scene.add(ultrasSeatedFrameGroup);
  ultrasSeatedFrameGroup.visible =
    !config.ultrasStandingSection &&
    dims.hasHomeEndStand &&
    fanAllocPolicy.ultrasAllocationAllowed &&
    !config.worldCupMode?.active;

  // =========================================================================
  // 5C-2. AWAY SECTOR SEGREGATION BARRIER & PERMANENT STANDING AWAY TERRACE
  // Built from `layout.awaySectionFootprint` (single source of truth shared with
  // AwayEnd seats & awayStandingExtra fans). Scales smoothly across 5%-15%
  // (compact lower-tier cage at 5%-7% on multi-tier bowls -> full-height block
  // expanding cleanly to 38% of North stand at 15%). In Germany & standing-culture
  // nations, Away is ALWAYS architectural concrete safe-standing terracing.
  // =========================================================================
  const awaySectionAlwaysStanding =
    fanAllocPolicy.awaySectionAllowed &&
    fanAllocPolicy.awayAlwaysStanding &&
    !config.worldCupMode?.active &&
    (dims.hasAwayEndStand || dims.hasTopStand);

  const isBiggerSuperClubAwayOpen = isBiggerSuperClubForOpenAway({
    tier: config.club.tier,
    capacity: config.capacity ?? config.club.stadium,
    ovr: (config.club as { ovr?: number }).ovr,
  });
  const useGlassBoxAway = hasGlassBoxedAwaySection({
    country: config.club.country,
    tier: config.club.tier,
    capacity: config.capacity ?? config.club.stadium,
    ovr: (config.club as { ovr?: number }).ovr,
    worldCupActive: Boolean(config.worldCupMode?.active),
    awaySectionAllowed: fanAllocPolicy.awaySectionAllowed,
  });

  const awayFp = layout.awaySectionFootprint;
  if (fanAllocPolicy.awaySectionAllowed && !config.worldCupMode?.active && awayFp.enabled) {
    const awaySegGroup = new THREE.Group();
    const awayMinRf = awayFp.minRowFrac ?? 0.0;
    const awayMaxRf = awayFp.isFullHeight ? 1.0 : awayMinRf > 0.05 ? 1.0 : 0.465;
    const awayDeckStops = awayFp.isFullHeight
      ? dims.hasUpperRing
        ? dims.hasThirdTier
          ? [0.0, 0.46, 0.5, 0.72, 0.76, 1.0]
          : [0.0, 0.46, 0.5, 1.0]
        : [0.0, 1.0]
      : [0.0, awayMaxRf];

    const segKerbMat = makeToon('#475569');
    const segPostMat = makeToon('#1E293B');
    const segGlassMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#DBEAFE',
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
      })
    );
    const segTopRailMat = makeToon('#E2E8F0');
    const segAccentTrimMat = makeToon('#38BDF8');

    const segSteps = Math.max(3, Math.min(8, Math.round(dims.standDepth * 0.65 * awayMaxRf)));
    if (dims.isOvalTrackBowl) {
      const dividerTheta = awayFp.dividerTheta;
      const awayArcStart = awayFp.awayArcStart;
      const awayArcEnd = awayFp.awayArcEnd;

      // Helper to build a sloped glass side wall along any radial oval angle
      const addOvalRadialGlassWall = (wallTheta: number) => {
        const cosW = Math.cos(wallTheta);
        const sinW = Math.sin(wallTheta);
        const ovalSegPostGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.86, 0.09));
        for (let k = 0; k < awayDeckStops.length - 1; k++) {
          const rfA = awayDeckStops[k];
          const rfB = awayDeckStops[k + 1];
          const dA = rfA === 0 ? 0.12 : deckProfileDepth(rfA);
          const dB = deckProfileDepth(rfB) + (k + 1 === awayDeckStops.length - 1 ? 0.14 : 0);
          const pA = new THREE.Vector3(
            cosW * (dims.ovalInnerRx + dA),
            deckProfileY(rfA, dims.standHeight) + 0.84,
            sinW * (dims.ovalInnerRz + dA)
          );
          const pB = new THREE.Vector3(
            cosW * (dims.ovalInnerRx + dB),
            deckProfileY(rfB, dims.standHeight) + 0.84,
            sinW * (dims.ovalInnerRz + dB)
          );
          awaySegGroup.add(createStrutBetween(pA, pB, 0.08, segTopRailMat));
          const kA = pA.clone();
          kA.y -= 0.60;
          const kB = pB.clone();
          kB.y -= 0.60;
          awaySegGroup.add(createStrutBetween(kA, kB, 0.12, segKerbMat));
        }

        for (let i = 0; i < segSteps; i++) {
          const rf0 = (i / segSteps) * awayMaxRf;
          const rf1 = ((i + 1) / segSteps) * awayMaxRf;
          const rfMid = (rf0 + rf1) * 0.5;
          const d0 = deckProfileDepth(rf0);
          const d1 = deckProfileDepth(rf1);
          const dMid = deckProfileDepth(rfMid);
          const yMid = deckProfileY(rfMid, dims.standHeight) + 0.46;
          const segLen = Math.max(0.35, d1 - d0);
          const px = cosW * (dims.ovalInnerRx + dMid);
          const pz = sinW * (dims.ovalInnerRz + dMid);
          const panel = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.065, 0.72, segLen * 0.98)),
            segGlassMat
          );
          panel.position.set(px, yMid, pz);
          panel.rotation.y = Math.atan2(cosW, sinW);
          const post = new THREE.Mesh(ovalSegPostGeo, segPostMat);
          post.position.set(
            cosW * (dims.ovalInnerRx + d0),
            deckProfileY(rf0, dims.standHeight) + 0.42,
            sinW * (dims.ovalInnerRz + d0)
          );
          awaySegGroup.add(panel, post);
        }
      };

      if (useGlassBoxAway) {
        // Side 1 (inner divider facing home fans) + Side 2 (outer boundary enclosing the away box)
        addOvalRadialGlassWall(dividerTheta);
        if (awayArcEnd > awayArcStart + 0.08) {
          addOvalRadialGlassWall(awayArcEnd);
        }
      }

      if (awayArcEnd > awayArcStart + 0.04) {
        const arcSegs = Math.max(4, Math.min(12, Math.round((awayArcEnd - awayArcStart) * 14)));

        // Side 3: Front-row Away Sector perimeter rail & tinted glass front screen (when boxed)
        for (let s = 0; s < arcSegs; s++) {
          const t0 = awayArcStart + (s / arcSegs) * (awayArcEnd - awayArcStart);
          const t1 = awayArcStart + ((s + 1) / arcSegs) * (awayArcEnd - awayArcStart);
          const dFront = 0.14;
          const x0 = Math.cos(t0) * (dims.ovalInnerRx + dFront);
          const z0 = Math.sin(t0) * (dims.ovalInnerRz + dFront);
          const x1 = Math.cos(t1) * (dims.ovalInnerRx + dFront);
          const z1 = Math.sin(t1) * (dims.ovalInnerRz + dFront);
          const segLen = Math.hypot(x1 - x0, z1 - z0);
          const yaw = Math.atan2(x1 - x0, z1 - z0);
          const trim = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.11, 0.11, segLen * 1.02)),
            segAccentTrimMat
          );
          trim.position.set((x0 + x1) * 0.5, deckProfileY(0.0, dims.standHeight) + 0.52, (z0 + z1) * 0.5);
          trim.rotation.y = yaw;
          awaySegGroup.add(trim);
          if (useGlassBoxAway) {
            const frontGlass = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.06, 0.52, segLen * 1.02)),
              segGlassMat
            );
            frontGlass.position.set((x0 + x1) * 0.5, deckProfileY(0.0, dims.standHeight) + 0.30, (z0 + z1) * 0.5);
            frontGlass.rotation.y = yaw;
            awaySegGroup.add(frontGlass);
          }
        }

        // Side 4: Upper/rear glass boundary enclosing the top side of the away box
        if (useGlassBoxAway || !awayFp.isFullHeight) {
          const dTop = deckProfileDepth(awayMaxRf) + 0.14;
          const yTop = deckProfileY(awayMaxRf, dims.standHeight);
          for (let s = 0; s < arcSegs; s++) {
            const t0 = awayArcStart + (s / arcSegs) * (awayArcEnd - awayArcStart);
            const t1 = awayArcStart + ((s + 1) / arcSegs) * (awayArcEnd - awayArcStart);
            const x0 = Math.cos(t0) * (dims.ovalInnerRx + dTop);
            const z0 = Math.sin(t0) * (dims.ovalInnerRz + dTop);
            const x1 = Math.cos(t1) * (dims.ovalInnerRx + dTop);
            const z1 = Math.sin(t1) * (dims.ovalInnerRz + dTop);
            const segLen = Math.hypot(x1 - x0, z1 - z0);
            const yaw = Math.atan2(x1 - x0, z1 - z0);
            const bar = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.14, 0.22, segLen * 1.02)),
              segKerbMat
            );
            bar.position.set((x0 + x1) * 0.5, yTop + 0.16, (z0 + z1) * 0.5);
            bar.rotation.y = yaw;
            awaySegGroup.add(bar);
            if (useGlassBoxAway) {
              const rearGlass = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(0.06, 0.68, segLen * 1.02)),
                segGlassMat
              );
              rearGlass.position.set((x0 + x1) * 0.5, yTop + 0.52, (z0 + z1) * 0.5);
              rearGlass.rotation.y = yaw;
              const rearRail = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(0.09, 0.08, segLen * 1.02)),
                segTopRailMat
              );
              rearRail.position.set((x0 + x1) * 0.5, yTop + 0.86, (z0 + z1) * 0.5);
              rearRail.rotation.y = yaw;
              awaySegGroup.add(rearGlass, rearRail);
            }
          }
        }

        // Permanent Safe-Standing Away Terrace for oval stadiums in standing-culture countries
        if (awaySectionAlwaysStanding) {
          const awayConcreteMat = makeToon('#748194', {
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
          });
          const awayRiserMat = makeToon('#556072', {
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
          });
          const awayRailTopMat = makeToon('#E2E8F0');
          const awayRailMidMat = makeToon('#64748B');
          const awayPostMat = makeToon('#334155');

          const ringPositions: number[] = [];
          const ringIndices: number[] = [];
          const ringStride = awayDeckStops.length;

          for (let s = 0; s <= arcSegs; s++) {
            const theta = awayArcStart + (s / arcSegs) * (awayArcEnd - awayArcStart);
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            for (let k = 0; k < awayDeckStops.length; k++) {
              const rf = awayDeckStops[k];
              const d =
                k === 0
                  ? 0.08
                  : k === awayDeckStops.length - 1
                  ? deckProfileDepth(awayMaxRf) + 0.16
                  : deckProfileDepth(rf);
              ringPositions.push(
                cosT * (dims.ovalInnerRx + d),
                deckProfileY(rf, dims.standHeight) + 0.035,
                sinT * (dims.ovalInnerRz + d)
              );
            }
          }
          for (let s = 0; s < arcSegs; s++) {
            for (let k = 0; k < awayDeckStops.length - 1; k++) {
              const a = s * ringStride + k;
              const b = (s + 1) * ringStride + k;
              const c = (s + 1) * ringStride + (k + 1);
              const dIdx = s * ringStride + (k + 1);
              ringIndices.push(a, dIdx, c, a, c, b);
            }
          }
          const awayOvalDeckGeo = trackGeo(new THREE.BufferGeometry());
          awayOvalDeckGeo.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(ringPositions, 3)
          );
          awayOvalDeckGeo.setIndex(ringIndices);
          awayOvalDeckGeo.computeVertexNormals();
          awaySegGroup.add(new THREE.Mesh(awayOvalDeckGeo, awayConcreteMat));

          const awayStepCount = Math.max(4, Math.round(dims.standDepth * 1.25 * awayMaxRf));
          for (let sr = 0; sr < awayStepCount; sr++) {
            const rf = (sr / Math.max(1, awayStepCount - 1)) * awayMaxRf;
            const d = deckProfileDepth(rf);
            const baseY = deckProfileY(rf, dims.standHeight);
            for (let s = 0; s < arcSegs; s++) {
              const t0 = awayArcStart + (s / arcSegs) * (awayArcEnd - awayArcStart);
              const t1 = awayArcStart + ((s + 1) / arcSegs) * (awayArcEnd - awayArcStart);
              const x0 = Math.cos(t0) * (dims.ovalInnerRx + d);
              const z0 = Math.sin(t0) * (dims.ovalInnerRz + d);
              const x1 = Math.cos(t1) * (dims.ovalInnerRx + d);
              const z1 = Math.sin(t1) * (dims.ovalInnerRz + d);
              const segLen = Math.hypot(x1 - x0, z1 - z0);
              const riser = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(0.16, 0.08, segLen * 1.02)),
                sr % 2 === 0 ? awayRiserMat : awayConcreteMat
              );
              riser.position.set((x0 + x1) * 0.5, baseY + 0.055, (z0 + z1) * 0.5);
              riser.rotation.y = Math.atan2(x1 - x0, z1 - z0);
              awaySegGroup.add(riser);
            }
          }

          const baseAwayBarriers = dims.isAmateurGround ? 3 : dims.isMegaArena ? 6 : 5;
          const awayBarrierRows = Math.max(3, Math.round(baseAwayBarriers * awayMaxRf));
          const awayPostGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.44, 0.075));
          const awayRfStart = 0.09;
          const awayRfEnd = Math.max(awayRfStart + 0.12, awayMaxRf - 0.07);
          for (let r = 0; r < awayBarrierRows; r++) {
            const rf = awayRfStart + (r / Math.max(1, awayBarrierRows - 1)) * (awayRfEnd - awayRfStart);
            if (dims.hasUpperRing && Math.abs(rf - 0.48) < 0.045) continue;
            const d = deckProfileDepth(rf);
            const baseY = deckProfileY(rf, dims.standHeight);
            for (let s = 0; s < arcSegs; s++) {
              const t0 = awayArcStart + (s / arcSegs) * (awayArcEnd - awayArcStart);
              const t1 = awayArcStart + ((s + 1) / arcSegs) * (awayArcEnd - awayArcStart);
              const x0 = Math.cos(t0) * (dims.ovalInnerRx + d);
              const z0 = Math.sin(t0) * (dims.ovalInnerRz + d);
              const x1 = Math.cos(t1) * (dims.ovalInnerRx + d);
              const z1 = Math.sin(t1) * (dims.ovalInnerRz + d);
              const segLen = Math.hypot(x1 - x0, z1 - z0);
              const yaw = Math.atan2(x1 - x0, z1 - z0);
              const mx = (x0 + x1) * 0.5;
              const mz = (z0 + z1) * 0.5;

              const topBar = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(0.08, 0.08, segLen * 0.94)),
                awayRailTopMat
              );
              topBar.position.set(mx, baseY + 0.44, mz);
              topBar.rotation.y = yaw;

              const midBar = new THREE.Mesh(
                trackGeo(new THREE.BoxGeometry(0.06, 0.055, segLen * 0.94)),
                awayRailMidMat
              );
              midBar.position.set(mx, baseY + 0.24, mz);
              midBar.rotation.y = yaw;

              const post = new THREE.Mesh(awayPostGeo, awayPostMat);
              post.position.set(x0, baseY + 0.22, z0);

              awaySegGroup.add(topBar, midBar, post);
            }
          }
        }
      }
    } else if (awayFp.stand === 'east_end') {
      // Authentic corner away sector behind the opposing East Goal Stand (+X, z < 0),
      // tucked cleanly into the upper tier on multi-tier bowls when awayMinRf > 0.
      const dividerZ = awayFp.dividerZ;
      const awaySpanZ = awayFp.awaySpanZ;
      const awayCenterZ = awayFp.awayCenterZ;
      const eastH = dims.awayHeight;
      const eastStops =
        awayMinRf > 0.05
          ? dims.hasThirdTier && awayMinRf < 0.72
            ? [awayMinRf, 0.72, 0.76, 1.0]
            : [awayMinRf, 1.0]
          : awayDeckStops;
      const dFront = awayMinRf > 0.05 ? deckProfileDepth(awayMinRf) - 0.04 : 0.08;
      const dBack = deckProfileDepth(1.0) + 0.16;
      const yFront = deckProfileY(awayMinRf, eastH);
      const yBack = deckProfileY(1.0, eastH);

      // 1. Sloped concrete divider kerbs + steel top handrails + tinted glass panels enclosing BOTH sides
      const eastOuterZ = awayCenterZ - awaySpanZ * 0.5;
      if (useGlassBoxAway) {
        const eastKerbShape = new THREE.Shape();
        eastKerbShape.moveTo(dFront, yFront - 0.02);
        for (let k = 1; k < eastStops.length; k++) {
          const rf = eastStops[k];
          const dk = k === eastStops.length - 1 ? dBack : deckProfileDepth(rf);
          eastKerbShape.lineTo(dk, deckProfileY(rf, eastH) - 0.02);
        }
        eastKerbShape.lineTo(dBack, yBack + 0.30);
        for (let k = eastStops.length - 1; k >= 0; k--) {
          const rf = eastStops[k];
          eastKerbShape.lineTo(deckProfileDepth(rf), deckProfileY(rf, eastH) + 0.30);
        }
        eastKerbShape.lineTo(dFront, yFront + 0.30);
        eastKerbShape.closePath();

        const eastKerbGeo = trackGeo(
          new THREE.ExtrudeGeometry(eastKerbShape, { depth: 0.12, bevelEnabled: false })
        );
        eastKerbGeo.translate(0, 0, -0.06);
        const eastSegSteps = Math.max(2, Math.min(7, Math.round(dims.standDepth * 0.65 * (1.0 - awayMinRf))));
        const postGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.86, 0.09));

        for (const zSide of [dividerZ, eastOuterZ]) {
          const eastKerbMesh = new THREE.Mesh(eastKerbGeo, segKerbMat);
          eastKerbMesh.position.set(dims.standInnerX, 0, zSide);
          awaySegGroup.add(eastKerbMesh);

          for (let k = 0; k < eastStops.length - 1; k++) {
            const rfA = eastStops[k];
            const rfB = eastStops[k + 1];
            const dA = k === 0 ? dFront + 0.04 : deckProfileDepth(rfA);
            const dB = k + 1 === eastStops.length - 1 ? dBack - 0.04 : deckProfileDepth(rfB);
            const pA = new THREE.Vector3(dims.standInnerX + dA, deckProfileY(rfA, eastH) + 0.88, zSide);
            const pB = new THREE.Vector3(dims.standInnerX + dB, deckProfileY(rfB, eastH) + 0.88, zSide);
            awaySegGroup.add(createStrutBetween(pA, pB, 0.085, segTopRailMat));
          }

          for (let i = 0; i < eastSegSteps; i++) {
            const rf0 = awayMinRf + (i / eastSegSteps) * (1.0 - awayMinRf);
            const rf1 = awayMinRf + ((i + 1) / eastSegSteps) * (1.0 - awayMinRf);
            const rfMid = (rf0 + rf1) * 0.5;
            const d0 = deckProfileDepth(rf0);
            const d1 = deckProfileDepth(rf1);
            const dMid = deckProfileDepth(rfMid);
            const segLen = Math.max(0.32, d1 - d0);
            const panel = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(segLen * 0.96, 0.68, 0.06)),
              segGlassMat
            );
            panel.position.set(dims.standInnerX + dMid, deckProfileY(rfMid, eastH) + 0.54, zSide);
            const post = new THREE.Mesh(postGeo, segPostMat);
            post.position.set(dims.standInnerX + d0, deckProfileY(rf0, eastH) + 0.44, zSide);
            awaySegGroup.add(panel, post);
          }
        }
      }

      // 2. Front parapet accent trim & front/rear tinted glass box sides spanning exact `awaySpanZ`
      if (awaySpanZ > 0.6) {
        const frontTrim = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.12, 0.14, awaySpanZ)),
          segAccentTrimMat
        );
        frontTrim.position.set(dims.standInnerX + dFront + 0.04, yFront + 0.52, awayCenterZ);
        awaySegGroup.add(frontTrim);

        if (awayMinRf > 0.05) {
          const lowerRail = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.1, 0.24, awaySpanZ + 0.08)),
            segKerbMat
          );
          lowerRail.position.set(dims.standInnerX + dFront, yFront + 0.16, awayCenterZ);
          awaySegGroup.add(lowerRail);
        }

        if (useGlassBoxAway) {
          const frontGlass = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.06, 0.56, awaySpanZ + 0.04)),
            segGlassMat
          );
          frontGlass.position.set(dims.standInnerX + dFront + 0.02, yFront + 0.34, awayCenterZ);
          const rearGlass = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.06, 0.68, awaySpanZ + 0.06)),
            segGlassMat
          );
          rearGlass.position.set(dims.standInnerX + dBack, yBack + 0.54, awayCenterZ);
          const rearTopRail = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.09, 0.08, awaySpanZ + 0.08)),
            segTopRailMat
          );
          rearTopRail.position.set(dims.standInnerX + dBack, yBack + 0.88, awayCenterZ);
          awaySegGroup.add(frontGlass, rearGlass, rearTopRail);
        }
      }

      // 3. Permanent Safe-Standing Away Terrace behind opposing goal in standing-culture nations
      if (awaySectionAlwaysStanding && awaySpanZ > 0.6) {
        const awayConcreteMat = makeToon('#748194', {
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
        const awayRiserMat = makeToon('#556072', {
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
        const awayRailTopMat = makeToon('#E2E8F0');
        const awayRailMidMat = makeToon('#64748B');
        const awayPostMat = makeToon('#334155');

        const eastAwayShape = new THREE.Shape();
        eastAwayShape.moveTo(dFront, yFront - 0.1);
        for (let k = 1; k < eastStops.length; k++) {
          const rf = eastStops[k];
          const dk = k === eastStops.length - 1 ? dBack : deckProfileDepth(rf);
          eastAwayShape.lineTo(dk, deckProfileY(rf, eastH) - 0.12);
        }
        eastAwayShape.lineTo(dBack, yBack + 0.035);
        for (let k = eastStops.length - 1; k >= 0; k--) {
          const rf = eastStops[k];
          eastAwayShape.lineTo(deckProfileDepth(rf), deckProfileY(rf, eastH) + 0.035);
        }
        eastAwayShape.lineTo(dFront, yFront + 0.035);
        eastAwayShape.closePath();

        const eastDeckGeo = trackGeo(
          new THREE.ExtrudeGeometry(eastAwayShape, { depth: awaySpanZ, bevelEnabled: false })
        );
        eastDeckGeo.translate(0, 0, -awaySpanZ * 0.5);
        const eastDeckMesh = new THREE.Mesh(eastDeckGeo, awayConcreteMat);
        eastDeckMesh.position.set(dims.standInnerX, 0, awayCenterZ);
        awaySegGroup.add(eastDeckMesh);

        const spanRf = Math.max(0.18, 1.0 - awayMinRf);
        const awayStepCount = Math.max(3, Math.round(dims.standDepth * 1.42 * spanRf));
        const awayRiserGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.085, Math.max(0.55, awaySpanZ - 0.08)));
        for (let s = 0; s < awayStepCount; s++) {
          const rf = awayMinRf + (s / Math.max(1, awayStepCount - 1)) * spanRf;
          const d = deckProfileDepth(rf);
          const riser = new THREE.Mesh(awayRiserGeo, s % 2 === 0 ? awayRiserMat : awayConcreteMat);
          riser.position.set(dims.standInnerX + d, deckProfileY(rf, eastH) + 0.055, awayCenterZ);
          awaySegGroup.add(riser);
        }

        const baseAwayBarriers = dims.isAmateurGround ? 3 : dims.isSemiProGround ? 5 : dims.isMegaArena ? 7 : 6;
        const awayBarrierRows = Math.max(2, Math.round(baseAwayBarriers * spanRf));
        const railSpanZ = Math.max(0.55, awaySpanZ - 0.34);
        const railPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.44, 0.08));
        const topBarGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.085, railSpanZ));
        const midBarGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.055, railSpanZ));
        const awayRfStart = awayMinRf + Math.min(0.07, spanRf * 0.22);
        const awayRfEnd = Math.max(awayRfStart + 0.08, 0.95);
        for (let r = 0; r < awayBarrierRows; r++) {
          const rf = awayRfStart + (r / Math.max(1, awayBarrierRows - 1)) * (awayRfEnd - awayRfStart);
          if (dims.hasUpperRing && Math.abs(rf - 0.48) < 0.045) continue;
          const d = deckProfileDepth(rf);
          const baseY = deckProfileY(rf, eastH);
          const rx = dims.standInnerX + d;
          const topBar = new THREE.Mesh(topBarGeo, awayRailTopMat);
          topBar.position.set(rx, baseY + 0.44, awayCenterZ);
          const midBar = new THREE.Mesh(midBarGeo, awayRailMidMat);
          midBar.position.set(rx, baseY + 0.24, awayCenterZ);
          awaySegGroup.add(topBar, midBar);
          for (const pFrac of [-0.45, 0, 0.45]) {
            const p = new THREE.Mesh(railPostGeo, awayPostMat);
            p.position.set(rx, baseY + 0.22, awayCenterZ + railSpanZ * pFrac);
            awaySegGroup.add(p);
          }
        }
      }
    } else {
      const dividerX = awayFp.dividerX;
      const awaySpanX = awayFp.awaySpanX;
      const awayCenterX = awayFp.awayCenterX;
      const dFront = 0.08;
      const dBack = awayFp.isFullHeight
        ? deckProfileDepth(1.0) + 0.2
        : deckProfileDepth(0.46) + 0.06;
      const yFront = deckProfileY(0.0, dims.standHeight);
      const yBack = deckProfileY(awayFp.isFullHeight ? 1.0 : 0.46, dims.standHeight);

      // 1. Continuous sloped concrete divider kerbs + steel stanchions + tinted safety-glass screens on BOTH sides
      const northOuterX = awayCenterX + awaySpanX * 0.5;
      if (useGlassBoxAway) {
        const kerbShape = new THREE.Shape();
        kerbShape.moveTo(dFront, yFront - 0.02);
        for (let k = 1; k < awayDeckStops.length; k++) {
          const rf = awayDeckStops[k];
          const dk = k === awayDeckStops.length - 1 ? dBack : deckProfileDepth(rf);
          kerbShape.lineTo(dk, deckProfileY(rf, dims.standHeight) - 0.02);
        }
        kerbShape.lineTo(dBack, yBack + 0.30);
        for (let k = awayDeckStops.length - 1; k >= 0; k--) {
          const rf = awayDeckStops[k];
          kerbShape.lineTo(deckProfileDepth(rf), deckProfileY(rf, dims.standHeight) + 0.30);
        }
        kerbShape.lineTo(dFront, yFront + 0.30);
        kerbShape.closePath();

        const kerbGeo = trackGeo(
          new THREE.ExtrudeGeometry(kerbShape, {
            depth: 0.12,
            bevelEnabled: false,
          })
        );
        kerbGeo.translate(0, 0, -0.06);
        const postGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.86, 0.09));

        for (const xSide of [dividerX, northOuterX]) {
          const kerbMesh = new THREE.Mesh(kerbGeo, segKerbMat);
          kerbMesh.position.set(xSide, 0, -dims.standInnerZ);
          kerbMesh.rotation.y = Math.PI / 2;
          awaySegGroup.add(kerbMesh);

          for (let k = 0; k < awayDeckStops.length - 1; k++) {
            const rfA = awayDeckStops[k];
            const rfB = awayDeckStops[k + 1];
            const dA = k === 0 ? dFront + 0.04 : deckProfileDepth(rfA);
            const dB = k + 1 === awayDeckStops.length - 1 ? dBack - 0.04 : deckProfileDepth(rfB);
            const pA = new THREE.Vector3(xSide, deckProfileY(rfA, dims.standHeight) + 0.88, -(dims.standInnerZ + dA));
            const pB = new THREE.Vector3(xSide, deckProfileY(rfB, dims.standHeight) + 0.88, -(dims.standInnerZ + dB));
            awaySegGroup.add(createStrutBetween(pA, pB, 0.085, segTopRailMat));
          }

          for (let i = 0; i < segSteps; i++) {
            const rf0 = (i / segSteps) * awayMaxRf;
            const rf1 = ((i + 1) / segSteps) * awayMaxRf;
            const rfMid = (rf0 + rf1) * 0.5;
            const d0 = deckProfileDepth(rf0);
            const d1 = deckProfileDepth(rf1);
            const dMid = deckProfileDepth(rfMid);
            const yMid = deckProfileY(rfMid, dims.standHeight) + 0.54;
            const segLen = Math.max(0.32, d1 - d0);
            const panel = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.06, 0.68, segLen * 0.96)),
              segGlassMat
            );
            panel.position.set(xSide, yMid, -(dims.standInnerZ + dMid));
            const post = new THREE.Mesh(postGeo, segPostMat);
            post.position.set(xSide, deckProfileY(rf0, dims.standHeight) + 0.44, -(dims.standInnerZ + d0));
            awaySegGroup.add(panel, post);
          }
        }
      }

      // 2. Front-row Away Sector pitchside trim + front & rear glass box walls spanning exact `awaySpanX`
      if (awaySpanX > 0.6) {
        const frontTrim = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(awaySpanX, 0.12, 0.12)),
          segAccentTrimMat
        );
        frontTrim.position.set(awayCenterX, yFront + 0.52, -(dims.standInnerZ + 0.12));
        awaySegGroup.add(frontTrim);

        // Horizontal upper parapet coping bar separating compact 5%-7% lower away pocket from upper seated home tier
        if (!awayFp.isFullHeight || useGlassBoxAway) {
          const topBeam = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(awaySpanX + 0.08, 0.24, 0.16)),
            segKerbMat
          );
          topBeam.position.set(awayCenterX, yBack + 0.14, -(dims.standInnerZ + dBack));
          const topRail = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(awaySpanX + 0.08, 0.08, 0.08)),
            segTopRailMat
          );
          topRail.position.set(awayCenterX, yBack + 0.34, -(dims.standInnerZ + dBack));
          awaySegGroup.add(topBeam, topRail);
        }

        if (useGlassBoxAway) {
          const frontGlass = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(awaySpanX + 0.04, 0.56, 0.06)),
            segGlassMat
          );
          frontGlass.position.set(awayCenterX, yFront + 0.34, -(dims.standInnerZ + 0.10));
          const rearGlass = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(awaySpanX + 0.06, 0.68, 0.06)),
            segGlassMat
          );
          rearGlass.position.set(awayCenterX, yBack + 0.54, -(dims.standInnerZ + dBack));
          const rearTopRail = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(awaySpanX + 0.08, 0.08, 0.09)),
            segTopRailMat
          );
          rearTopRail.position.set(awayCenterX, yBack + 0.88, -(dims.standInnerZ + dBack));
          awaySegGroup.add(frontGlass, rearGlass, rearTopRail);
        }
      }

      // 3. Permanent Safe-Standing Away Terrace for rectangular/continental bowls in standing-culture countries
      if (awaySectionAlwaysStanding && awaySpanX > 0.6) {
        const awayConcreteMat = makeToon('#748194', {
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
        const awayRiserMat = makeToon('#556072', {
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
        const awayRailTopMat = makeToon('#E2E8F0');
        const awayRailMidMat = makeToon('#64748B');
        const awayPostMat = makeToon('#334155');

        const awayShape = new THREE.Shape();
        awayShape.moveTo(dFront, yFront - 0.1);
        for (let k = 1; k < awayDeckStops.length; k++) {
          const rf = awayDeckStops[k];
          const dk = k === awayDeckStops.length - 1 ? dBack : deckProfileDepth(rf);
          awayShape.lineTo(dk, deckProfileY(rf, dims.standHeight) - 0.12);
        }
        awayShape.lineTo(dBack, yBack + 0.035);
        for (let k = awayDeckStops.length - 1; k >= 0; k--) {
          const rf = awayDeckStops[k];
          awayShape.lineTo(deckProfileDepth(rf), deckProfileY(rf, dims.standHeight) + 0.035);
        }
        awayShape.lineTo(dFront, yFront + 0.035);
        awayShape.closePath();

        const awayDeckGeo = trackGeo(
          new THREE.ExtrudeGeometry(awayShape, {
            depth: awaySpanX,
            bevelEnabled: false,
          })
        );
        awayDeckGeo.translate(0, 0, -awaySpanX * 0.5);
        const awayDeckMesh = new THREE.Mesh(awayDeckGeo, awayConcreteMat);
        awayDeckMesh.position.set(awayCenterX, 0, -dims.standInnerZ);
        awayDeckMesh.rotation.y = Math.PI / 2;
        awaySegGroup.add(awayDeckMesh);

        // Stepped concrete terrace risers
        const awayStepCount = Math.max(5, Math.round(dims.standDepth * 1.42 * awayMaxRf));
        const awayRiserGeo = trackGeo(new THREE.BoxGeometry(Math.max(0.55, awaySpanX - 0.08), 0.085, 0.18));
        for (let s = 0; s < awayStepCount; s++) {
          const rf = (s / Math.max(1, awayStepCount - 1)) * awayMaxRf;
          const d = deckProfileDepth(rf);
          const baseY = deckProfileY(rf, dims.standHeight);
          const riser = new THREE.Mesh(
            awayRiserGeo,
            s % 2 === 0 ? awayRiserMat : awayConcreteMat
          );
          riser.position.set(awayCenterX, baseY + 0.055, -(dims.standInnerZ + d));
          awaySegGroup.add(riser);
        }

        // Tiered galvanized steel safe-standing crush barrier rows
        const baseAwayBarriers = dims.isAmateurGround ? 3 : dims.isSemiProGround ? 5 : dims.isMegaArena ? 7 : 6;
        const awayBarrierRows = Math.max(3, Math.round(baseAwayBarriers * awayMaxRf));
        const railSpanX = Math.max(0.55, awaySpanX - 0.34);
        const railPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.44, 0.08));
        const topBarGeo = trackGeo(new THREE.BoxGeometry(railSpanX, 0.085, 0.085));
        const midBarGeo = trackGeo(new THREE.BoxGeometry(railSpanX, 0.055, 0.06));
        const awayRfStart = 0.09;
        const awayRfEnd = Math.max(awayRfStart + 0.12, awayMaxRf - 0.07);
        for (let r = 0; r < awayBarrierRows; r++) {
          const rf = awayRfStart + (r / Math.max(1, awayBarrierRows - 1)) * (awayRfEnd - awayRfStart);
          if (dims.hasUpperRing && Math.abs(rf - 0.48) < 0.045) continue;
          const d = deckProfileDepth(rf);
          const baseY = deckProfileY(rf, dims.standHeight);
          const rz = -(dims.standInnerZ + d);

          const topBar = new THREE.Mesh(topBarGeo, awayRailTopMat);
          topBar.position.set(awayCenterX, baseY + 0.44, rz);
          const midBar = new THREE.Mesh(midBarGeo, awayRailMidMat);
          midBar.position.set(awayCenterX, baseY + 0.24, rz);
          awaySegGroup.add(topBar, midBar);

          for (const pFrac of [-0.45, 0, 0.45]) {
            const p = new THREE.Mesh(railPostGeo, awayPostMat);
            p.position.set(awayCenterX + railSpanX * pFrac, baseY + 0.22, rz);
            awaySegGroup.add(p);
          }
        }
      }
    }
    scene.add(awaySegGroup);
  }

  // =========================================================================
  // 5D. TIER 2 & TIER 1 BROADCAST & PRESS MEDIA INSTALLATIONS
  // Tier 2: Pitchside TV camera rigs + operators, press photographers, North TV Press Box, OB satellite truck
  // Tier 1: All Tier 2 media + Animated 4-cable overhead Spidercam, dual goal-end camera cranes,
  //         live touchline broadcast studio desk, expanded press banks & full OB uplink compound!
  // =========================================================================
  // =========================================================================
  // Shared Holistic Pixel-Art Sprite Registry (Players, Refs, Coaches, Subs,
  // Security Stewards, TV Camera Crew, Press Photographers, Presenters, Ball Kids)
  // =========================================================================
  interface CrewPixelActor {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    palette: PixelPlayerPalette;
    facingRad: number;
    baseY: number;
    scale: number;
    bobAmp: number;
    bobFreq: number;
    phase: number;
    lastKey: string;
    ownerRoot?: THREE.Object3D;
    isSteward?: boolean;
  }

  const pixelSpriteCache = new PixelPlayerTextureCache(trackTex, 512);
  const pixelSpriteMaterials: THREE.MeshBasicMaterial[] = [];
  const initialPixelAmbientHex = resolvePixelSpriteAmbientTint(currentLightingMode, currentWeather);
  const pixelSpriteGeo = trackGeo(
    new THREE.PlaneGeometry(PIXEL_PLAYER_SPRITE_WORLD_SIZE, PIXEL_PLAYER_SPRITE_WORLD_SIZE)
  );
  const crewSpritesGroup = new THREE.Group();
  crewSpritesGroup.name = 'crew-pixel-sprites';
  scene.add(crewSpritesGroup);
  const crewPixelActors: CrewPixelActor[] = [];

  const registerCrewPixelActor = (opts: {
    x: number;
    y?: number;
    z: number;
    facingRad: number;
    palette: PixelPlayerPalette;
    scale?: number;
    bobAmp?: number;
    bobFreq?: number;
    phase?: number;
    ownerRoot?: THREE.Object3D;
    isSteward?: boolean;
    visible?: boolean;
  }): CrewPixelActor => {
    const scale = opts.scale ?? 1.0;
    const baseY = (opts.y ?? 0) + 0.02 + PIXEL_PLAYER_SPRITE_WORLD_SIZE * 0.48 * scale;
    const tex = pixelSpriteCache.getTexture('front', 'idle', opts.palette);
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(initialPixelAmbientHex),
        transparent: true,
        alphaTest: 0.02,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: true,
        fog: true,
      })
    );
    pixelSpriteMaterials.push(mat);
    const mesh = new THREE.Mesh(pixelSpriteGeo, mat);
    mesh.position.set(opts.x, baseY, opts.z);
    mesh.scale.set(scale, scale, 1);
    mesh.rotation.order = 'YXZ';
    mesh.renderOrder = 3;
    mesh.visible = opts.visible ?? true;
    crewSpritesGroup.add(mesh);

    const entry: CrewPixelActor = {
      mesh,
      mat,
      palette: { ...opts.palette },
      facingRad: opts.facingRad,
      baseY,
      scale,
      bobAmp: opts.bobAmp ?? 0.012,
      bobFreq: opts.bobFreq ?? 1.8,
      phase: opts.phase ?? crewPixelActors.length * 1.13,
      lastKey: '',
      ownerRoot: opts.ownerRoot,
      isSteward: opts.isSteward,
    };
    crewPixelActors.push(entry);
    return entry;
  };

  const mediaLevel = resolveArenaMediaLevel(config.club.tier);
  const pressFlashCoords: Array<{ x: number; y: number; z: number }> = [];
  let spidercamPod: THREE.Group | null = null;
  let spidercamCableGeo: THREE.BufferGeometry | null = null;
  let spidercamAnchors: Array<[number, number, number]> = [];
  let spidercamBaseY = Math.max(9.0, Math.min(13.8, dims.standHeight * 0.86 + 1.8));
  const spidercamState = { curX: 0, curZ: -1.4 };
  const craneArms: Array<{ pivot: THREE.Group; baseYaw: number; phase: number }> = [];
  const tallyLedMats: THREE.MeshBasicMaterial[] = [];
  const matchdayMediaGroup = new THREE.Group();
  matchdayMediaGroup.name = 'matchday-broadcast-gear';
  scene.add(matchdayMediaGroup);

  if (mediaLevel === 'tier3' || mediaLevel === 'tier2' || mediaLevel === 'tier1') {
    const mediaGroup = matchdayMediaGroup;
    // Harmonized matte broadcast hardware colors matching the softened stadium & pixel-art palette
    const camDarkMat = makeToon('#202938');
    const camSlateMat = makeToon('#434F5E');
    const camSilverMat = makeToon('#C6CBD0');
    const camWhiteMat = makeToon('#DDDCD4');
    const truckAccentMat = makeToon(mediaLevel === 'tier1' ? '#4C93B8' : '#CFA049');
    const studioBlueMat = trackMat(new THREE.MeshBasicMaterial({ color: '#5DA6C8' }));
    const liveRedLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#D96456' }));
    tallyLedMats.push(liveRedLedMat);

    // Shared geometries for pitchside TV camera rigs & press photographers
    const tripodLegGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.032, 1.15, 5));
    const camBodyGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.56));
    const camLensGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.11, 0.42, 8));
    const camHoodGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.12));
    const tallyLedGeo = trackGeo(new THREE.SphereGeometry(0.055, 6, 6));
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

      // Camera operator standing behind the rig as a softened pixel-art sprite
      const yaw = Math.atan2(lookAtX - x, lookAtZ - z);
      const opX = x - Math.sin(yaw) * 0.58;
      const opZ = z - Math.cos(yaw) * 0.58;
      registerCrewPixelActor({
        x: opX,
        y: 0,
        z: opZ,
        facingRad: yaw,
        scale: 0.96,
        bobAmp: 0.01,
        bobFreq: 1.5,
        palette: {
          role: 'camera_op',
          jerseyHex: '#D68649',
          shortsHex: '#252E3D',
          sockHex: '#252E3D',
          skinHex: SKIN_HEX[(crewPixelActors.length + 1) % SKIN_HEX.length],
          hairHex: RETRO_PLAYER_STYLE.hairPalette[crewPixelActors.length % RETRO_PLAYER_STYLE.hairPalette.length],
          trimHex: '#2D3746',
        },
      });

      mediaGroup.add(rigGroup);
    };

    // Pitchside Broadcast TV Camera Rigs (2 in Tier 3, 4 in Tier 2 & Tier 1)
    const northCamZ = -(dims.pitchHalfZ + (dims.isOvalTrackBowl ? 1.15 : 0.94));
    const southCamZ = dims.pitchHalfZ + (dims.isOvalTrackBowl ? 1.15 : 0.86);
    buildBroadcastCameraRig(-10.6, northCamZ, 0, 0);
    buildBroadcastCameraRig(10.6, northCamZ, 0, 0);
    if (mediaLevel !== 'tier3') {
      buildBroadcastCameraRig(-9.6, southCamZ, 0, 0);
      buildBroadcastCameraRig(9.6, southCamZ, 0, 0);
    }

    // Elevated Steel Broadcast Camera Stand Platforms (starting Tier 3 and up!)
    const buildCameraStandPlatform = (x: number, baseY: number, z: number, facingYaw: number, towerH = 1.6) => {
      const cg = new THREE.Group();
      cg.position.set(x, baseY, z);
      cg.rotation.y = facingYaw;
      const legGeo = trackGeo(new THREE.BoxGeometry(0.11, towerH, 0.11));
      for (const lx of [-0.62, 0.62]) {
        for (const lz of [-0.52, 0.52]) {
          const leg = new THREE.Mesh(legGeo, camSlateMat);
          leg.position.set(lx, towerH * 0.5, lz);
          cg.add(leg);
        }
      }
      const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.14, 1.32)), camDarkMat);
      deck.position.set(0, towerH, 0);
      const railFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.54, 0.08, 0.08)), camSilverMat);
      railFront.position.set(0, towerH + 0.62, 0.62);
      const railBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.54, 0.08, 0.08)), camSilverMat);
      railBack.position.set(0, towerH + 0.62, -0.62);
      const railPostGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.62, 0.07));
      for (const rx of [-0.72, 0.72]) {
        const pf = new THREE.Mesh(railPostGeo, camSlateMat);
        pf.position.set(rx, towerH + 0.31, 0.62);
        const pb = new THREE.Mesh(railPostGeo, camSlateMat);
        pb.position.set(rx, towerH + 0.31, -0.62);
        cg.add(pf, pb);
      }
      const camBody = new THREE.Mesh(camBodyGeo, camSlateMat);
      camBody.position.set(0, towerH + 0.78, 0.24);
      const camLens = new THREE.Mesh(camLensGeo, camWhiteMat);
      camLens.rotation.x = Math.PI / 2;
      camLens.position.set(0, towerH + 0.78, 0.62);
      const tally = new THREE.Mesh(tallyLedGeo, liveRedLedMat);
      tally.position.set(0, towerH + 0.96, 0.28);
      const opWorldX = x - Math.sin(facingYaw) * 0.28;
      const opWorldZ = z - Math.cos(facingYaw) * 0.28;
      registerCrewPixelActor({
        x: opWorldX,
        y: baseY + towerH + 0.08,
        z: opWorldZ,
        facingRad: facingYaw,
        scale: 0.92,
        bobAmp: 0.008,
        bobFreq: 1.4,
        palette: {
          role: 'camera_op',
          jerseyHex: '#D68649',
          shortsHex: '#252E3D',
          sockHex: '#252E3D',
          skinHex: SKIN_HEX[crewPixelActors.length % SKIN_HEX.length],
          hairHex: RETRO_PLAYER_STYLE.hairPalette[(crewPixelActors.length + 1) % RETRO_PLAYER_STYLE.hairPalette.length],
          trimHex: '#2D3746',
        },
      });
      cg.add(deck, railFront, railBack, camBody, camLens, tally);
      mediaGroup.add(cg);
    };

    const camStandInnerZ = dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ;
    const camPlatformZ = -(camStandInnerZ + dims.standDepth * 0.90);
    const camPlatformY = dims.hasTopStand ? dims.standHeight + 0.05 : 0;
    const camPlatformTowerH = dims.hasTopStand ? 1.15 : 3.2;
    const camSpreadX = mediaLevel === 'tier1' ? 6.4 : mediaLevel === 'tier2' ? 5.6 : 4.8;
    buildCameraStandPlatform(-camSpreadX, camPlatformY, camPlatformZ, 0, camPlatformTowerH);
    buildCameraStandPlatform(camSpreadX, camPlatformY, camPlatformZ, 0, camPlatformTowerH);
    if (dims.hasBottomStand && !isBombonera && mediaLevel !== 'tier3') {
      const southCamRimZ = (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) + dims.standDepth * 0.90;
      buildCameraStandPlatform(0, dims.southHeight + 0.05, southCamRimZ, Math.PI, 1.05);
    }

    // Press Photographer Banks behind both goals (4 in Tier 3 & Tier 2, 8 in Tier 1)
    const buildPhotographer = (x: number, z: number, aimX: number, aimZ: number, skinIdx: number) => {
      const pg = new THREE.Group();
      pg.position.set(x, 0, z);
      pg.lookAt(aimX, 0, aimZ);

      const stool = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.26, 0.34)), camDarkMat);
      stool.position.set(0, 0.13, -0.05);
      const tele = new THREE.Mesh(teleLensGeo, camWhiteMat);
      tele.rotation.x = Math.PI / 2;
      tele.position.set(0, 0.62, 0.32);
      const monopod = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 0.60, 5)),
        camSlateMat
      );
      monopod.position.set(0, 0.30, 0.34);
      pg.add(stool, tele, monopod);
      registerCrewPixelActor({
        x,
        y: 0.02,
        z,
        facingRad: Math.atan2(aimX - x, aimZ - z),
        scale: 0.78,
        bobAmp: 0.006,
        bobFreq: 1.9,
        palette: {
          role: 'photographer',
          jerseyHex: '#CEB24C',
          shortsHex: '#252E3D',
          sockHex: '#252E3D',
          skinHex: SKIN_HEX[skinIdx % SKIN_HEX.length],
          hairHex: RETRO_PLAYER_STYLE.hairPalette[skinIdx % RETRO_PLAYER_STYLE.hairPalette.length],
          trimHex: '#2D3746',
        },
      });
      mediaGroup.add(pg);
      pressFlashCoords.push({ x, y: 0.72, z });
    };

    const photoX = dims.pitchHalfX + (dims.isOvalTrackBowl ? 1.65 : 1.18);
    const photoZs = mediaLevel === 'tier1' ? [-6.6, -4.1, 4.1, 6.6] : [-4.8, 4.8];
    photoZs.forEach((pz, idx) => {
      buildPhotographer(-photoX, pz, -dims.pitchHalfX + 4, 0, idx);
      buildPhotographer(photoX, pz, dims.pitchHalfX - 4, 0, idx + 2);
    });

    // Elevated North Stand TV Commentary & Press Box Gantry (Tier 3, Tier 2, and Tier 1!)
    {
      const pressBoxW = mediaLevel === 'tier1' ? 6.8 : mediaLevel === 'tier2' ? 5.2 : 4.2;
      const pressBoxH = mediaLevel === 'tier3' ? 0.84 : 0.92;
      const pressBoxD = mediaLevel === 'tier3' ? 1.18 : 1.32;
      const northInnerZ = dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ;
      const pressBoxX = 0;
      const pressBoxZ = -(northInnerZ + dims.standDepth * (dims.hasTopStand ? 0.92 : 0.5));
      const pressBoxY = dims.hasTopStand ? dims.standHeight + 0.22 : 2.8;

      const pbGroup = new THREE.Group();
      pbGroup.position.set(pressBoxX, pressBoxY, pressBoxZ);

      if (!dims.hasTopStand) {
        const stiltGeo = trackGeo(new THREE.BoxGeometry(0.16, pressBoxY, 0.16));
        for (const sx of [-pressBoxW * 0.42, pressBoxW * 0.42]) {
          for (const sz of [-pressBoxD * 0.36, pressBoxD * 0.36]) {
            const stilt = new THREE.Mesh(stiltGeo, camSlateMat);
            stilt.position.set(sx, -pressBoxY * 0.5, sz);
            pbGroup.add(stilt);
          }
        }
      }

      const shell = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pressBoxW, pressBoxH, pressBoxD)),
        camDarkMat
      );
      shell.position.y = pressBoxH * 0.5;
      const glass = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pressBoxW - 0.4, pressBoxH * 0.44, 0.12)),
        studioBlueMat
      );
      glass.position.set(0, pressBoxH * 0.46, pressBoxD * 0.5 + 0.03);
      const roofCap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pressBoxW + 0.26, 0.12, pressBoxD + 0.26)),
        camSilverMat
      );
      roofCap.position.set(0, pressBoxH + 0.06, 0.06);

      const pressSignTex = trackTex(
        createCurvaBannerTexture(
          mediaLevel === 'tier1'
            ? 'WORLD FEED · PRESS BOX'
            : mediaLevel === 'tier2'
            ? 'LIVE TV · PRESS BOX'
            : 'PRESS · MEDIA STAND',
          '#0F172A',
          mediaLevel === 'tier1' ? '#0EA5E9' : mediaLevel === 'tier2' ? '#F59E0B' : '#22C55E',
          '#FFFFFF'
        )
      );
      const pressSign = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(pressBoxW - 0.36, 0.34)),
        trackMat(new THREE.MeshBasicMaterial({ map: pressSignTex }))
      );
      pressSign.position.set(0, pressBoxH - 0.12, pressBoxD * 0.5 + 0.1);
      pbGroup.add(shell, glass, roofCap, pressSign);

      // Broadcast gantry cameras perched on the Press Box balcony
      const camXs = mediaLevel === 'tier3' ? [0] : [-pressBoxW * 0.3, pressBoxW * 0.3];
      for (const gx of camXs) {
        const gCam = new THREE.Mesh(camBodyGeo, camSlateMat);
        gCam.position.set(gx, 0.28, pressBoxD * 0.5 + 0.24);
        const gLens = new THREE.Mesh(camLensGeo, camWhiteMat);
        gLens.rotation.x = Math.PI / 2;
        gLens.position.set(gx, 0.28, pressBoxD * 0.5 + 0.58);
        const gLed = new THREE.Mesh(tallyLedGeo, liveRedLedMat);
        gLed.position.set(gx, 0.44, pressBoxD * 0.5 + 0.34);
        pbGroup.add(gCam, gLens, gLed);
      }
      // Permanent architectural Press Box shell stays mounted on North stand even when empty
      scene.add(pbGroup);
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
    if (mediaLevel === 'tier2' || mediaLevel === 'tier1') {
      buildObTruck(-4.6, obSouthZ, Math.PI * 0.5 - 0.14);
    }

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

      // Two studio presenters behind the broadcast desk as softened pixel-art sprites
      for (let p = 0; p < 2; p++) {
        const px = p === 0 ? -0.58 : 0.58;
        registerCrewPixelActor({
          x: px,
          y: 0.28,
          z: studioZ + 0.12,
          facingRad: Math.PI,
          scale: 0.90,
          bobAmp: 0.012,
          bobFreq: 1.7 + p * 0.25,
          palette: {
            role: 'presenter',
            jerseyHex: p === 0 ? '#2E466C' : '#3E4857',
            shortsHex: '#202938',
            sockHex: '#202938',
            skinHex: SKIN_HEX[(p * 2) % SKIN_HEX.length],
            hairHex: RETRO_PLAYER_STYLE.hairPalette[p % RETRO_PLAYER_STYLE.hairPalette.length],
            trimHex: '#E4E2DA',
          },
        });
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
            color: '#94A3B8',
            transparent: true,
            opacity: 0.22,
          })
        )
      );
      spidercamCables.frustumCulled = false;
      mediaGroup.add(spidercamCables);
    }
  }

  // --- ICONIC & REGIONAL 3D SKYLINE LANDMARKS (100% Grounded, Perimeter-Exact, Zero Floating Primitives) ---
  const landmarkSteelMat = makeToon('#F8FAFC');
  const landmarkAccentMat = makeToon(accentPrimary);
  const landmarkSecondaryMat = makeToon(accentSecondary);

  const rimOuterX =
    (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) + dims.standDepth + 0.95;
  const rimOuterZ =
    (dims.isOvalTrackBowl ? dims.ovalInnerRz : dims.standInnerZ) + dims.standDepth + 0.95;
  const rimDepth = Math.max(1.25, Math.min(2.15, dims.standDepth * 0.23));
  const rimMidX = rimOuterX - rimDepth * 0.5;
  const rimMidZ = rimOuterZ - rimDepth * 0.5;
  const southRoofDeckY = isGeordieAsymGlobal ? dims.southHeight + 1.25 : roofY;
  const roofDeckTopY = effectiveHasRoof ? roofY + 0.11 : dims.standHeight + 0.86;
  const southDeckTopY = effectiveHasRoof ? southRoofDeckY + 0.11 : dims.southHeight + 0.86;

  // Samples exact (x, y, z) on the stadium roof centerline for oval, rounded, and rectangular bowls
  const sampleRoofRim = (theta: number) => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    let x: number;
    let z: number;
    if (dims.isOvalTrackBowl) {
      x = c * rimMidX;
      z = s * rimMidZ;
    } else {
      const exp = dims.isRoundedBowl ? 4 : 12;
      const denom = Math.pow(
        Math.pow(Math.abs(c), exp) + Math.pow(Math.abs(s), exp),
        1 / exp
      );
      x = (c / Math.max(0.001, denom)) * rimMidX;
      z = (s / Math.max(0.001, denom)) * rimMidZ;
    }
    const southBlend = dims.isOvalTrackBowl
      ? Math.max(0, s) * 0.65
      : Math.max(0, Math.min(1, (z / Math.max(1, rimMidZ) - 0.55) / 0.45));
    const y = roofDeckTopY + (southDeckTopY - roofDeckTopY) * southBlend;
    return { x, y, z, isSouth: southBlend > 0.35 };
  };

  // Shared builder for sleek, grounded architectural trapezoidal floodlight paddle pods (zero ConeGeometry pyramids!)
  const buildGroundedHaloPaddles = () => {
    const paddleCount = 12;
    const housingMatP = makeToon('#1E293B');
    const bezelMatP = makeToon('#475569');
    const lampMatP = trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    floodlightGlowMaterials.push(lampMatP);
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 1.45, 6));

    // Tapered triangular/trapezoidal luminaire shell evocative of modern Olympic stadium roof paddles
    const housingShape = new THREE.Shape();
    housingShape.moveTo(-1.18, -0.44);
    housingShape.lineTo(1.18, -0.44);
    housingShape.lineTo(0.76, 0.56);
    housingShape.lineTo(-0.76, 0.56);
    housingShape.closePath();
    const housingGeo = trackGeo(
      new THREE.ExtrudeGeometry(housingShape, { depth: 0.24, bevelEnabled: false })
    );
    housingGeo.translate(0, 0, -0.12);

    const bezelShape = new THREE.Shape();
    bezelShape.moveTo(-1.26, -0.5);
    bezelShape.lineTo(1.26, -0.5);
    bezelShape.lineTo(0.84, 0.64);
    bezelShape.lineTo(-0.84, 0.64);
    bezelShape.closePath();
    const bezelGeo = trackGeo(
      new THREE.ExtrudeGeometry(bezelShape, { depth: 0.1, bevelEnabled: false })
    );
    bezelGeo.translate(0, 0, -0.14);

    const lensShape = new THREE.Shape();
    lensShape.moveTo(-0.98, -0.3);
    lensShape.lineTo(0.98, -0.3);
    lensShape.lineTo(0.62, 0.42);
    lensShape.lineTo(-0.62, 0.42);
    lensShape.closePath();
    const lensGeo = trackGeo(
      new THREE.ExtrudeGeometry(lensShape, { depth: 0.08, bevelEnabled: false })
    );
    lensGeo.translate(0, 0, 0.1);

    for (let i = 0; i < paddleCount; i++) {
      const a = (i / paddleCount) * Math.PI * 2;
      const pt = sampleRoofRim(a);
      const podH = isGeordieAsymGlobal && pt.isSouth ? 0.95 : 1.45;
      const grp = new THREE.Group();
      grp.position.set(pt.x, pt.y, pt.z);
      grp.lookAt(0, pt.y, 0);

      // Twin grounded support legs welded directly onto roof rim deck
      for (const lx of [-0.62, 0.62]) {
        const leg = new THREE.Mesh(legGeo, bezelMatP);
        leg.scale.y = podH / 1.45;
        leg.position.set(lx, podH * 0.5 - 0.05, -0.06);
        grp.add(leg);
      }

      // Angled sleek trapezoidal LED luminaire head facing the pitch
      const head = new THREE.Group();
      head.position.set(0, podH + 0.18, 0.04);
      head.rotation.x = isGeordieAsymGlobal && pt.isSouth ? 0.24 : 0.34;
      const housing = new THREE.Mesh(housingGeo, housingMatP);
      const bezel = new THREE.Mesh(bezelGeo, bezelMatP);
      const lens = new THREE.Mesh(lensGeo, lampMatP);
      head.add(housing, bezel, lens);
      grp.add(head);
      scene.add(grp);
    }
  };

  // Classic Old Steel Lattice Floodlight Tower (tapered 4-leg open truss + X-braces + concrete footing + hooded lamp bank)
  const buildOldSteelLatticeFloodlightTower = (
    fx: number,
    fz: number,
    towerH: number,
    bankW: number,
    bankH: number,
    lampMatOverride?: THREE.MeshBasicMaterial
  ) => {
    const steelLegMat = makeToon('#47505A');
    const steelBraceMat = makeToon('#3B434C');
    const footingMat = makeToon('#767A7F');
    const lampFaceMat =
      lampMatOverride || trackMat(new THREE.MeshBasicMaterial({ color: '#E2E8F0' }));
    if (!lampMatOverride) floodlightGlowMaterials.push(lampFaceMat);

    const pylonGrp = new THREE.Group();
    const baseHalf = dims.isAmateurGround ? 0.56 : 0.92;
    const topHalf = dims.isAmateurGround ? 0.24 : 0.38;
    const footingH = 0.72;
    const bays = dims.isAmateurGround ? 4 : 6;
    const mastStartY = footingH;
    const mastTopY = Math.max(mastStartY + 2.5, towerH);

    // 1. Concrete pedestal plinth grounded flush
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(baseHalf * 2.38, footingH, baseHalf * 2.38)),
      footingMat
    );
    plinth.position.set(fx, footingH * 0.5, fz);
    pylonGrp.add(plinth);

    const cornerAt = (t: number, sx: number, sz: number) => {
      const hw = baseHalf + (topHalf - baseHalf) * t;
      return new THREE.Vector3(
        fx + sx * hw,
        mastStartY + (mastTopY - mastStartY) * t,
        fz + sz * hw
      );
    };

    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];

    // 2. Four tapered corner steel angle-iron legs
    for (const [sx, sz] of corners) {
      pylonGrp.add(
        createStrutBetween(
          cornerAt(0, sx, sz),
          cornerAt(1, sx, sz),
          dims.isAmateurGround ? 0.055 : 0.085,
          steelLegMat
        )
      );
    }

    // 3. Horizontal perimeter collars + crisp diagonal X-bracing on every bay face
    for (let b = 0; b < bays; b++) {
      const t0 = b / bays;
      const t1 = (b + 1) / bays;
      for (let e = 0; e < 4; e++) {
        const [sxA, szA] = corners[e];
        const [sxB, szB] = corners[(e + 1) % 4];
        const p0A = cornerAt(t0, sxA, szA);
        const p0B = cornerAt(t0, sxB, szB);
        const p1A = cornerAt(t1, sxA, szA);
        const p1B = cornerAt(t1, sxB, szB);

        pylonGrp.add(
          createStrutBetween(p1A, p1B, dims.isAmateurGround ? 0.032 : 0.048, steelBraceMat)
        );
        pylonGrp.add(
          createStrutBetween(p0A, p1B, dims.isAmateurGround ? 0.024 : 0.036, steelBraceMat)
        );
        pylonGrp.add(
          createStrutBetween(p0B, p1A, dims.isAmateurGround ? 0.024 : 0.036, steelBraceMat)
        );
      }
    }

    // 4. Maintenance steel platform & top rail collar
    const platW = topHalf * 2.9;
    const platform = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(platW, 0.14, platW)),
      steelBraceMat
    );
    platform.position.set(fx, mastTopY, fz);
    pylonGrp.add(platform);

    // 5. Angled industrial steel floodlight headframe facing pitch center
    const headGrp = new THREE.Group();
    headGrp.position.set(fx, mastTopY + bankH * 0.58 + 0.12, fz);
    headGrp.lookAt(0, 0, 0);

    // Backing truss frame & perimeter steel rim (NO glowing glass box!)
    const backGrid = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(bankW + 0.28, bankH + 0.26, 0.16)),
      steelBraceMat
    );
    backGrid.position.z = -0.1;
    headGrp.add(backGrid);

    const hoodTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(bankW + 0.34, 0.12, 0.42)),
      steelLegMat
    );
    hoodTop.position.set(0, bankH * 0.5 + 0.12, 0.06);
    headGrp.add(hoodTop);

    const cols = dims.isAmateurGround ? 3 : 5;
    const rows = dims.isAmateurGround ? 2 : 3;
    const cellW = bankW / cols;
    const cellH = bankH / rows;
    const podW = cellW * 0.78;
    const podH = cellH * 0.72;
    const podGeo = trackGeo(new THREE.BoxGeometry(podW, podH, 0.18));
    const lensGeo = trackGeo(new THREE.BoxGeometry(podW * 0.82, podH * 0.74, 0.06));

    for (let r = 0; r < rows; r++) {
      const py = -bankH * 0.5 + (r + 0.5) * cellH;
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bankW + 0.18, 0.06, 0.1)),
        steelLegMat
      );
      bar.position.set(0, py, -0.01);
      headGrp.add(bar);
      for (let c = 0; c < cols; c++) {
        const px = -bankW * 0.5 + (c + 0.5) * cellW;
        const housing = new THREE.Mesh(podGeo, steelLegMat);
        housing.position.set(px, py, 0.04);
        const lens = new THREE.Mesh(lensGeo, lampFaceMat);
        lens.position.set(px, py, 0.13);
        headGrp.add(housing, lens);
      }
    }

    pylonGrp.add(headGrp);
    scene.add(pylonGrp);
  };

  // Heavy Twin-Mast Portal H-Tower (distinct silhouette: dual parallel columns, cross-bracing, catwalk, splayed dual lamp wings, aviation beacons)
  const buildTwinMastHTower = (
    fx: number,
    fz: number,
    towerH: number,
    lampMatOverride?: THREE.MeshBasicMaterial
  ) => {
    const steelMainMat = makeToon('#525C68');
    const steelBraceMat = makeToon('#3B444E');
    const trimAccentMat = makeToon('#94A3B8');
    const footingMat = makeToon('#767A7F');
    const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#EF4444' }));
    const lampFaceMat =
      lampMatOverride || trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    if (!lampMatOverride) floodlightGlowMaterials.push(lampFaceMat);

    const grp = new THREE.Group();
    grp.position.set(fx, 0, fz);
    // Orient portal plane perpendicular to line toward pitch center so both masts & wings frame the bowl
    grp.lookAt(0, 0, 0);

    const footingH = 0.78;
    const mastSep = dims.isAmateurGround ? 0.56 : 0.92;
    const mastTopY = Math.max(footingH + 3.2, towerH);
    const mastSpanH = mastTopY - footingH;
    const colHalfD = dims.isAmateurGround ? 0.16 : 0.24;

    // 1. Wide concrete strip plinth grounded flush
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(mastSep * 2 + 1.4, footingH, 1.55)),
      footingMat
    );
    plinth.position.set(0, footingH * 0.5, 0);
    grp.add(plinth);

    // 2. Dual parallel braced steel portal masts (front & back vertical chords + web ties)
    const chordR = dims.isAmateurGround ? 0.06 : 0.088;
    const flangeGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.08, colHalfD * 2 + 0.16));
    for (const sx of [-1, 1] as const) {
      const mx = sx * mastSep;
      for (const sz of [-1, 1] as const) {
        grp.add(
          createStrutBetween(
            new THREE.Vector3(mx, footingH, sz * colHalfD),
            new THREE.Vector3(mx, mastTopY, sz * colHalfD),
            chordR,
            steelMainMat
          )
        );
      }
      // Side gusset collar bands & diagonal depth webbing
      const colBays = dims.isAmateurGround ? 4 : 6;
      for (let b = 0; b <= colBays; b++) {
        const y = footingH + (b / colBays) * mastSpanH;
        const flange = new THREE.Mesh(flangeGeo, steelBraceMat);
        flange.position.set(mx, y, 0);
        grp.add(flange);
        if (b < colBays) {
          const yNext = footingH + ((b + 1) / colBays) * mastSpanH;
          grp.add(
            createStrutBetween(
              new THREE.Vector3(mx, y, -colHalfD),
              new THREE.Vector3(mx, yNext, colHalfD),
              0.032,
              steelBraceMat
            ),
            createStrutBetween(
              new THREE.Vector3(mx, y, colHalfD),
              new THREE.Vector3(mx, yNext, -colHalfD),
              0.032,
              steelBraceMat
            )
          );
        }
      }
    }

    // 3. Horizontal H-portal tie beams & diagonal X-bracing spanning between the twin masts
    const crossLevels = dims.isAmateurGround ? 3 : 4;
    for (let i = 1; i <= crossLevels; i++) {
      const y0 = footingH + ((i - 1) / crossLevels) * mastSpanH;
      const y1 = footingH + (i / crossLevels) * mastSpanH;
      const tie = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(mastSep * 2 + 0.24, 0.14, 0.28)),
        steelBraceMat
      );
      tie.position.set(0, y1, 0);
      grp.add(tie);
      grp.add(
        createStrutBetween(
          new THREE.Vector3(-mastSep, y0, 0),
          new THREE.Vector3(mastSep, y1, 0),
          0.036,
          steelBraceMat
        ),
        createStrutBetween(
          new THREE.Vector3(mastSep, y0, 0),
          new THREE.Vector3(-mastSep, y1, 0),
          0.036,
          steelBraceMat
        )
      );
    }

    // 4. Mid-height maintenance catwalk deck + front safety handrail
    const catY = footingH + mastSpanH * 0.56;
    const catwalk = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(mastSep * 2 + 0.9, 0.12, 0.78)),
      trimAccentMat
    );
    catwalk.position.set(0, catY, 0.18);
    const catRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(mastSep * 2 + 0.9, 0.06, 0.06)),
      steelMainMat
    );
    catRail.position.set(0, catY + 0.42, 0.54);
    grp.add(catwalk, catRail);
    for (const sx of [-1, 0, 1] as const) {
      const post = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, 0.44, 0.05)),
        steelMainMat
      );
      post.position.set(sx * (mastSep + 0.22), catY + 0.22, 0.54);
      grp.add(post);
    }

    // 5. Heavy cantilevered crown bridge carrying TWO splayed angled lamp wings with open center gap
    const wingW = dims.isAmateurGround ? 1.15 : 1.78;
    const wingH = dims.isAmateurGround ? 0.92 : 1.38;
    const bridgeW = mastSep * 2 + wingW * 1.18;
    const bridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(bridgeW, 0.24, 0.48)),
      steelMainMat
    );
    bridge.position.set(0, mastTopY + 0.08, 0.08);
    grp.add(bridge);

    const cols = 3;
    const rows = 2;
    const cellW = wingW / cols;
    const cellH = wingH / rows;
    const podGeo = trackGeo(new THREE.BoxGeometry(cellW * 0.76, cellH * 0.72, 0.18));
    const lensGeo = trackGeo(new THREE.BoxGeometry(cellW * 0.62, cellH * 0.56, 0.06));
    const hoodGeo = trackGeo(new THREE.BoxGeometry(wingW + 0.18, 0.09, 0.34));
    const backGeo = trackGeo(new THREE.BoxGeometry(wingW + 0.14, wingH + 0.14, 0.12));

    for (const sx of [-1, 1] as const) {
      const wing = new THREE.Group();
      wing.position.set(sx * (mastSep + 0.28), mastTopY + wingH * 0.6 + 0.18, 0.2);
      wing.rotation.y = -sx * 0.24;
      wing.rotation.x = 0.18;

      const back = new THREE.Mesh(backGeo, steelBraceMat);
      back.position.z = -0.08;
      const hood = new THREE.Mesh(hoodGeo, steelMainMat);
      hood.position.set(0, wingH * 0.5 + 0.08, 0.06);
      wing.add(back, hood);

      for (let r = 0; r < rows; r++) {
        const py = -wingH * 0.5 + (r + 0.5) * cellH;
        for (let c = 0; c < cols; c++) {
          const px = -wingW * 0.5 + (c + 0.5) * cellW;
          const housing = new THREE.Mesh(podGeo, steelMainMat);
          housing.position.set(px, py, 0.04);
          const lens = new THREE.Mesh(lensGeo, lampFaceMat);
          lens.position.set(px, py, 0.12);
          wing.add(housing, lens);
        }
      }
      grp.add(wing);

      // 6. Dual upper steel finials with red aviation warning beacons
      const finial = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.03, 0.055, 1.15, 6)),
        trimAccentMat
      );
      finial.position.set(sx * mastSep, mastTopY + wingH + 0.72, -0.08);
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 6)), beaconMat);
      beacon.position.set(sx * mastSep, mastTopY + wingH + 1.32, -0.08);
      grp.add(finial, beacon);
    }

    scene.add(grp);
  };

  const hasRoofLandmarkCrown =
    Boolean(effectiveRoofLandmark) && effectiveHasRoof && !userExplicitRoof;

  if (effectiveHasRoof && !userExplicitRoof && effectiveRoofLandmark === 'corner_stay_masts') {
    // Etihad Stadium / José Alvalade / Cable-Stayed Regional Bowls: Soaring exterior stay masts + tension cables
    const mastH = roofY + 8.6;
    const mastGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, mastH, 8));
    const mastPos: Array<[number, number]> = dims.isOvalTrackBowl
      ? [
          [-rimOuterX * 0.78, -rimOuterZ * 0.86],
          [rimOuterX * 0.78, -rimOuterZ * 0.86],
          [-rimOuterX * 0.78, rimOuterZ * 0.86],
          [rimOuterX * 0.78, rimOuterZ * 0.86],
          [0, -rimOuterZ - 1.5],
          [0, rimOuterZ + 1.5],
        ]
      : [
          [-rimOuterX - 1.1, -rimOuterZ - 1.0],
          [rimOuterX + 1.1, -rimOuterZ - 1.0],
          [-rimOuterX - 1.1, rimOuterZ + 1.0],
          [rimOuterX + 1.1, rimOuterZ + 1.0],
          [0, -rimOuterZ - 1.7],
          [0, rimOuterZ + 1.7],
        ];
    const cableMat = makeToon('#CBD5E1');
    for (const [mx, mz] of mastPos) {
      const mast = new THREE.Mesh(mastGeo, landmarkSteelMat);
      mast.position.set(mx, mastH / 2, mz);
      scene.add(mast);

      const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 8, 6)), landmarkAccentMat);
      cap.position.set(mx, mastH + 0.1, mz);
      scene.add(cap);

      const top = new THREE.Vector3(mx, mastH - 0.3, mz);
      const targetY = mz > 0 ? southRoofDeckY + 0.12 : roofDeckTopY + 0.08;
      const inwardX = mx === 0 ? 0 : Math.sign(mx) * (rimMidX * (dims.isOvalTrackBowl ? 0.68 : 0.82));
      const inwardZ = Math.sign(mz) * (rimMidZ * (dims.isOvalTrackBowl ? 0.76 : 0.88));
      const anchors =
        mx === 0
          ? [
              new THREE.Vector3(-5.8, targetY, Math.sign(mz) * rimMidZ),
              new THREE.Vector3(0, targetY, Math.sign(mz) * rimMidZ),
              new THREE.Vector3(5.8, targetY, Math.sign(mz) * rimMidZ),
            ]
          : [
              new THREE.Vector3(inwardX, targetY, inwardZ),
              new THREE.Vector3(inwardX * 0.7, targetY, inwardZ),
              new THREE.Vector3(inwardX, targetY, inwardZ * 0.62),
            ];
      for (const a of anchors) {
        scene.add(createStrutBetween(top, a, 0.055, cableMat));
      }
    }
  } else if (effectiveHasRoof && !userExplicitRoof && effectiveRoofLandmark === 'yellow_pylon_suspension') {
    // Signal Iduna Park (Dortmund): 8 iconic towering bright-yellow stay pylons!
    const yellowMat = makeToon('#FDE047');
    const cableMat = makeToon('#FEF08A');
    const pylonH = roofY + 9.2;
    const pylonGeo = trackGeo(new THREE.BoxGeometry(0.65, pylonH, 0.65));
    const xs = [-rimOuterX * 0.55, 0, rimOuterX * 0.55];
    const coords: Array<[number, number]> = [
      ...xs.map((x): [number, number] => [x, -rimOuterZ - 1.35]),
      ...xs.map((x): [number, number] => [x, rimOuterZ + 1.35]),
      [-rimOuterX - 1.35, 0],
      [rimOuterX + 1.35, 0],
    ];
    for (const [px, pz] of coords) {
      const pylon = new THREE.Mesh(pylonGeo, yellowMat);
      pylon.position.set(px, pylonH / 2, pz);
      scene.add(pylon);
      const top = new THREE.Vector3(px, pylonH - 0.4, pz);
      const anchor = new THREE.Vector3(
        px * 0.76,
        pz > 0 ? southRoofDeckY + 0.15 : roofDeckTopY + 0.15,
        pz * 0.76
      );
      scene.add(createStrutBetween(top, anchor, 0.08, cableMat));
    }
  } else if (
    effectiveHasRoof &&
    !userExplicitRoof &&
    (effectiveRoofLandmark === 'luz_quad_arches' ||
      effectiveRoofLandmark === 'veltins_twin_arches' ||
      effectiveRoofLandmark === 'anfield_twin_arches' ||
      effectiveRoofLandmark === 'twin_wing_arches' ||
      effectiveRoofLandmark === 'bernabeu_sky_truss')
  ) {
    // Grounded soaring tubular steel roof arch anchored cleanly onto the stadium roof rim
    const archMat =
      effectiveRoofLandmark === 'luz_quad_arches' || effectiveRoofLandmark === 'anfield_twin_arches'
        ? landmarkAccentMat
        : landmarkSteelMat;
    const archHeight = roofY + 5.2;
    const makeArch = (a: THREE.Vector3, mid: THREE.Vector3, b: THREE.Vector3, radius = 0.28) => {
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const tube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 24, radius, 8, false)), archMat);
      scene.add(tube);
    };
    const nSpanX = dims.isOvalTrackBowl ? rimMidX * 0.68 : rimMidX - 0.8;
    const nEndZ = dims.isOvalTrackBowl
      ? -Math.sqrt(Math.max(0.1, 1 - Math.pow(nSpanX / rimMidX, 2))) * rimMidZ
      : -rimMidZ;
    makeArch(
      new THREE.Vector3(-nSpanX, roofDeckTopY - 0.05, nEndZ),
      new THREE.Vector3(0, archHeight, -rimMidZ),
      new THREE.Vector3(nSpanX, roofDeckTopY - 0.05, nEndZ),
      0.28
    );
    // Low-profile South outer rim arch (hugs the low South perimeter without slicing across the pitch)
    const sEndZ = -nEndZ;
    makeArch(
      new THREE.Vector3(-nSpanX * 0.94, southDeckTopY - 0.05, sEndZ),
      new THREE.Vector3(0, southDeckTopY + 1.45, rimMidZ),
      new THREE.Vector3(nSpanX * 0.94, southDeckTopY - 0.05, sEndZ),
      0.19
    );
    if (effectiveRoofLandmark === 'luz_quad_arches') {
      const sideSpanZ = dims.isOvalTrackBowl ? rimMidZ * 0.64 : rimMidZ - 0.8;
      const sideEndX = dims.isOvalTrackBowl
        ? Math.sqrt(Math.max(0.1, 1 - Math.pow(sideSpanZ / rimMidZ, 2))) * rimMidX
        : rimMidX;
      makeArch(
        new THREE.Vector3(-sideEndX, roofDeckTopY - 0.05, -sideSpanZ),
        new THREE.Vector3(-rimMidX, roofY + 3.2, 0),
        new THREE.Vector3(-sideEndX, southDeckTopY - 0.05, sideSpanZ),
        0.23
      );
      makeArch(
        new THREE.Vector3(sideEndX, roofDeckTopY - 0.05, -sideSpanZ),
        new THREE.Vector3(rimMidX, roofY + 3.2, 0),
        new THREE.Vector3(sideEndX, southDeckTopY - 0.05, sideSpanZ),
        0.23
      );
    }
  } else if (
    effectiveHasRoof &&
    !userExplicitRoof &&
    (effectiveRoofLandmark === 'san_siro_red_girders' || effectiveFacadeStyle === 'helical_ramps')
  ) {
    // San Siro / Brutalist Concrete Giant: 4 colossal cylindrical corner towers + bold protruding roof girders!
    const towerH = roofY + 3.8;
    const towerGeo = trackGeo(new THREE.CylinderGeometry(1.75, 1.95, towerH, 12));
    const redGirderMat = makeToon(iconic ? '#DC2626' : accentPrimary);
    const tx = dims.isOvalTrackBowl ? rimOuterX * 0.78 : rimOuterX + 0.35;
    const tz = dims.isOvalTrackBowl ? rimOuterZ * 0.84 : rimOuterZ + 0.35;
    const corners: Array<[number, number]> = [
      [-tx, -tz],
      [tx, -tz],
      [-tx, tz],
      [tx, tz],
    ];
    for (const [cx, cz] of corners) {
      const tower = new THREE.Mesh(towerGeo, concreteStepMat);
      tower.position.set(cx, towerH / 2, cz);
      scene.add(tower);
    }
    const girderN = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tx * 2 + 2.8, 1.15, 1.15)),
      redGirderMat
    );
    girderN.position.set(0, roofY + 1.5, -tz);
    const girderS = girderN.clone();
    girderS.position.set(0, southRoofDeckY + 1.25, tz);
    const girderW = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.15, 1.15, tz * 2 + 2.8)),
      redGirderMat
    );
    girderW.position.set(-tx, roofY + 1.5, 0);
    const girderE = girderW.clone();
    girderE.position.x = tx;
    scene.add(girderN, girderS, girderW, girderE);
  } else if (effectiveHasRoof && !userExplicitRoof && effectiveRoofLandmark === 'magdeburg_steel_canopy') {
    // 1. FC Magdeburg Avnet Arena / Compact Steel Box: 4 grounded angled white structural corner struts!
    const cornerScaleX = dims.isOvalTrackBowl ? 0.76 : 1.0;
    const cornerScaleZ = dims.isOvalTrackBowl ? 0.82 : 1.0;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const base = new THREE.Vector3(
        sx * (rimOuterX * cornerScaleX + 1.8),
        0,
        sz * (rimOuterZ * cornerScaleZ + 1.8)
      );
      const targetY = sz > 0 ? southRoofDeckY : roofY;
      const tip = new THREE.Vector3(
        sx * (rimMidX * cornerScaleX),
        targetY + 2.8,
        sz * (rimMidZ * cornerScaleZ)
      );
      scene.add(createStrutBetween(base, tip, 0.3, landmarkSteelMat));
      scene.add(
        createStrutBetween(
          tip,
          new THREE.Vector3(
            sx * (rimMidX * cornerScaleX * 0.92),
            targetY + 0.15,
            sz * (rimMidZ * cornerScaleZ * 0.92)
          ),
          0.13,
          landmarkAccentMat
        )
      );
    }
  } else if (effectiveHasRoof && !userExplicitRoof && effectiveRoofLandmark === 'twin_needle_pylons') {
    // Allianz Stadium / Twin-Needle Regional Bowls: 2 iconic tall white stayed needle pylons!
    const mastH = roofY + 11.4;
    const mastGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.34, mastH, 8));
    const cableSpan = Math.min(11.5, rimMidX * 0.52);
    for (const sz of [-1, 1]) {
      const mz = sz * (rimOuterZ + 1.45);
      const pylon = new THREE.Mesh(mastGeo, landmarkSteelMat);
      pylon.position.set(0, mastH / 2, mz);
      scene.add(pylon);
      const top = new THREE.Vector3(0, mastH - 0.5, mz);
      const anchorY = sz > 0 ? southDeckTopY + 0.1 : roofDeckTopY + 0.1;
      scene.add(
        createStrutBetween(top, new THREE.Vector3(-cableSpan, anchorY, sz * rimMidZ), 0.07, landmarkSteelMat),
        createStrutBetween(top, new THREE.Vector3(cableSpan, anchorY, sz * rimMidZ), 0.07, landmarkSteelMat)
      );
    }
  } else if (effectiveHasRoof && !userExplicitRoof && effectiveRoofLandmark === 'craven_gable_pavilion') {
    // Grounded Extruded Archibald Leitch / Timber Heritage Gable Pavilion (ZERO ConeGeometry, zero Clock Tower overlap!)
    const gableWallMat = makeToon(
      effectiveFacadeStyle === 'timber_pavilion'
        ? '#9A6F46'
        : effectiveFacadeStyle === 'victorian_red_brick'
        ? '#9E3E30'
        : '#E2DDD4'
    );
    const slateRoofMat = makeToon('#334155');
    const trimWhiteMat = makeToon('#F8FAFC');
    const windowGoldMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF3C7' }));
    nightGlowMaterials.push(windowGoldMat);

    const buildGroundedGablePavilion = (cx: number, w: number, h: number) => {
      const g = new THREE.Group();
      const depth = Math.min(1.65, rimDepth * 0.88);
      const halfW = w * 0.5;

      // 1. Extruded triangular heritage pediment wall resting directly on the North roof deck
      const pedShape = new THREE.Shape();
      pedShape.moveTo(-halfW, 0);
      pedShape.lineTo(halfW, 0);
      pedShape.lineTo(0, h);
      pedShape.closePath();
      const pedGeo = trackGeo(
        new THREE.ExtrudeGeometry(pedShape, {
          depth,
          bevelEnabled: false,
        })
      );
      pedGeo.translate(0, 0, -depth * 0.5);
      const pedMesh = new THREE.Mesh(pedGeo, gableWallMat);
      g.add(pedMesh);

      // 2. Grounded horizontal base plinth beam & corner posts anchoring flush into the roof truss/slab
      const basePlinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.36, 0.28, depth + 0.24)),
        trimWhiteMat
      );
      basePlinth.position.set(0, 0.04, 0);
      g.add(basePlinth);

      for (const sx of [-1, 1] as const) {
        const post = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.24, 0.72, depth * 0.85)),
          trimWhiteMat
        );
        post.position.set(sx * (halfW - 0.14), -0.24, 0);
        g.add(post);
      }

      // 3. Pitched overhanging charcoal slate roof slopes + crisp white verge fascia boards
      const slopeLen = Math.hypot(halfW + 0.32, h + 0.14);
      const slopeAngle = Math.atan2(h, halfW);
      const roofSlopeGeo = trackGeo(new THREE.BoxGeometry(slopeLen, 0.16, depth + 0.44));
      const vergeTrimGeo = trackGeo(new THREE.BoxGeometry(slopeLen + 0.06, 0.12, 0.14));
      for (const sx of [-1, 1] as const) {
        const slope = new THREE.Mesh(roofSlopeGeo, slateRoofMat);
        slope.position.set(sx * (halfW * 0.5 + 0.04), h * 0.5 + 0.12, 0);
        slope.rotation.z = -sx * slopeAngle;
        g.add(slope);

        for (const sz of [-1, 1] as const) {
          const verge = new THREE.Mesh(vergeTrimGeo, trimWhiteMat);
          verge.position.set(sx * (halfW * 0.5 + 0.04), h * 0.5 + 0.02, sz * (depth * 0.5 + 0.18));
          verge.rotation.z = -sx * slopeAngle;
          g.add(verge);
        }
      }

      // 4. Classic semicircular/oval heritage medallion window on front & rear pediment faces
      const winFrame = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(h * 0.24, h * 0.24, depth + 0.12, 16)),
        trimWhiteMat
      );
      winFrame.rotation.x = Math.PI / 2;
      winFrame.position.set(0, h * 0.44, 0);
      const winGlass = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(h * 0.17, h * 0.17, depth + 0.16, 16)),
        windowGoldMat
      );
      winGlass.rotation.x = Math.PI / 2;
      winGlass.position.set(0, h * 0.44, 0);
      g.add(winFrame, winGlass);

      // Position squarely atop the pitched North roof deck centerline (never sunk into standing-seam ribs!)
      const gableIsTruss = !dims.isOvalTrackBowl && !dims.isRoundedBowl;
      const gableDeckLift = gableIsTruss ? 0.72 : 0.34;
      g.position.set(cx, roofDeckTopY + gableDeckLift, -rimMidZ);
      scene.add(g);
    };

    // If Heritage Clock Tower sits at x = 0, cleanly flank it with twin balanced Heritage Dormer Gables!
    if (customBoard === 'retro_clock') {
      const flankX = Math.max(5.8, Math.min(dims.straightHalfX * 0.54, 10.6));
      buildGroundedGablePavilion(-flankX, 4.8, 1.72);
      buildGroundedGablePavilion(flankX, 4.8, 1.72);
    } else {
      const gableW = Math.min(8.2, Math.max(5.4, dims.straightHalfX * 0.44));
      buildGroundedGablePavilion(0, gableW, 2.2);
    }
  } else if (effectiveHasRoof && !userExplicitRoof && effectiveRoofLandmark === 'curved_eave_pagoda') {
    // Grounded Sweeping Japanese / East-Asian Timber-and-Slate Eave Cornice (hugged flush to exact roof perimeter!)
    const eaveMat = makeToon('#9C6E44');
    const eaveSlateMat = makeToon('#334155');
    const eaveTrimMat = landmarkAccentMat;
    const bracketGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.52, 0.24));

    if (dims.isOvalTrackBowl) {
      // Continuous sweeping elliptical cedar eave rim wrapping North, West & East (open cleanly on South)
      const segs = 28;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const theta = -Math.PI * 0.94 + t * (Math.PI * 0.88);
        const rimPt = sampleRoofRim(theta);
        const endLift = Math.pow(Math.abs(t * 2 - 1), 2.4) * 0.48;
        pts.push(new THREE.Vector3(rimPt.x, rimPt.y + 0.34 + endLift, rimPt.z));
      }
      const eaveCurve = new THREE.CatmullRomCurve3(pts);
      const mainBeam = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(eaveCurve, 36, 0.24, 6, false)),
        eaveMat
      );
      const ridgeTrim = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(eaveCurve, 32, 0.11, 6, false)),
        eaveTrimMat
      );
      ridgeTrim.position.y = 0.22;
      scene.add(mainBeam, ridgeTrim);

      // Grounded vertical cedar bracket rafters anchoring the eave directly into the roof deck
      for (let i = 0; i <= segs; i += 2) {
        const pt = pts[i];
        const postH = Math.max(0.32, pt.y - roofDeckTopY + 0.08);
        const post = new THREE.Mesh(bracketGeo, eaveSlateMat);
        post.scale.y = postH / 0.52;
        post.position.set(pt.x, roofDeckTopY + postH * 0.5 - 0.06, pt.z);
        post.lookAt(0, roofDeckTopY + postH * 0.5, 0);
        scene.add(post);
      }
    } else {
      // Mitered cedar-and-slate upturned eaves seated flush on North, West & East roof edges
      const addGroundedEaveEdge = (span: number, x: number, z: number, rotY: number) => {
        const g = new THREE.Group();
        const half = span * 0.5;
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-half, 0.72, 0),
          new THREE.Vector3(0, 0.28, 0),
          new THREE.Vector3(half, 0.72, 0)
        );
        const timber = new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(curve, 20, 0.24, 6, false)),
          eaveMat
        );
        const slateCap = new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(curve, 18, 0.12, 6, false)),
          eaveTrimMat
        );
        slateCap.position.y = 0.2;
        g.add(timber, slateCap);

        const brackets = Math.max(6, Math.round(span / 3.4));
        for (let b = 0; b <= brackets; b++) {
          const u = b / brackets;
          const pt = curve.getPoint(u);
          const post = new THREE.Mesh(bracketGeo, eaveSlateMat);
          post.scale.y = (pt.y + 0.08) / 0.52;
          post.position.set(pt.x, pt.y * 0.5 - 0.04, 0);
          g.add(post);
        }
        g.position.set(x, roofDeckTopY, z);
        g.rotation.y = rotY;
        scene.add(g);
      };
      addGroundedEaveEdge(dims.straightHalfX * 2, 0, -rimMidZ, 0);
      addGroundedEaveEdge(dims.straightHalfZ * 2, -rimMidX, 0, Math.PI / 2);
      addGroundedEaveEdge(dims.straightHalfZ * 2, rimMidX, 0, -Math.PI / 2);
    }
  } else if (effectiveHasRoof && !userExplicitRoof && effectiveRoofLandmark === 'lotus_petal_ring') {
    // Grounded Sculpted White Architectural Scalloped Shell Crown (ExtrudeGeometry arches seated flush on roof rim — ZERO ConeGeometry!)
    const petalCount = 16;
    const petalMat = makeToon('#F8FAFC');
    const petalTrimMat = makeToon('#CBD5E1');
    const archShape = new THREE.Shape();
    archShape.moveTo(-1.45, 0);
    archShape.quadraticCurveTo(0, 2.55, 1.45, 0);
    archShape.closePath();
    const petalGeo = trackGeo(
      new THREE.ExtrudeGeometry(archShape, {
        depth: 0.24,
        bevelEnabled: false,
      })
    );
    petalGeo.translate(0, 0, -0.12);

    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * Math.PI * 2;
      const pt = sampleRoofRim(a);
      ringPts.push(new THREE.Vector3(pt.x, pt.y + 0.14, pt.z));
      const yScale = pt.isSouth ? 0.38 : 0.92;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.scale.set(1.0, yScale, 1.0);
      petal.position.set(pt.x, pt.y - 0.04, pt.z);
      petal.lookAt(0, pt.y - 0.04, 0);
      scene.add(petal);
    }
    // Continuous sleek perimeter tension ring tying every scalloped crest cleanly together
    const tieCurve = new THREE.CatmullRomCurve3(ringPts, true);
    const tieRing = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(tieCurve, 64, 0.14, 6, true)),
      petalTrimMat
    );
    scene.add(tieRing);
  } else if (effectiveHasRoof && !userExplicitRoof && effectiveRoofLandmark === 'tension_sail_wings') {
    // Grounded Twin-Pylon Tension-Sail Arch Crown anchored flush into North roof rim & ground plinths
    const sailMat = makeToon('#F8FAFC');
    const mastMat = makeToon('#CBD5E1');
    const sailSpan = dims.isOvalTrackBowl ? rimMidX * 0.68 : dims.straightHalfX * 0.94;
    const evalNorthZ = (x: number) =>
      dims.isOvalTrackBowl
        ? -Math.sqrt(Math.max(0.15, 1 - Math.pow(x / rimMidX, 2))) * rimMidZ
        : -rimMidZ;

    // Arch touches down flush onto roofDeckTopY at both outer tips and at x=0 (zero floating ends!)
    const sailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-sailSpan, roofDeckTopY, evalNorthZ(-sailSpan)),
      new THREE.Vector3(-sailSpan * 0.46, roofDeckTopY + 2.35, evalNorthZ(-sailSpan * 0.46)),
      new THREE.Vector3(0, roofDeckTopY + 0.25, evalNorthZ(0)),
      new THREE.Vector3(sailSpan * 0.46, roofDeckTopY + 2.35, evalNorthZ(sailSpan * 0.46)),
      new THREE.Vector3(sailSpan, roofDeckTopY, evalNorthZ(sailSpan)),
    ]);
    const sailTube = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(sailCurve, 36, 0.28, 8, false)),
      sailMat
    );
    scene.add(sailTube);

    const plinthGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.8, 1.1));
    for (const sx of [-0.46, 0.46]) {
      const mx = sx * sailSpan;
      const mz = evalNorthZ(mx) - 1.35;
      const plinth = new THREE.Mesh(plinthGeo, landmarkAccentMat);
      plinth.position.set(mx * 1.04, 0.4, mz - 0.3);
      scene.add(plinth);

      const peak = new THREE.Vector3(mx, roofDeckTopY + 4.1, mz + 0.15);
      const base = new THREE.Vector3(mx * 1.04, 0.4, mz - 0.3);
      scene.add(createStrutBetween(base, peak, 0.22, mastMat));
      scene.add(
        createStrutBetween(
          peak,
          new THREE.Vector3(mx, roofDeckTopY + 2.35, evalNorthZ(mx)),
          0.075,
          landmarkAccentMat
        ),
        createStrutBetween(
          peak,
          new THREE.Vector3(mx * 0.55, roofDeckTopY + 0.15, evalNorthZ(mx * 0.55)),
          0.055,
          mastMat
        ),
        createStrutBetween(
          peak,
          new THREE.Vector3(mx * 1.42, roofDeckTopY + 0.15, evalNorthZ(mx * 1.42)),
          0.055,
          mastMat
        )
      );
    }
  }

  // =========================================================================
  // 5E. CUSTOM ARCHITECTURAL ROOF CROWN OVERRIDES (Cable-Stayed Masts & Sky Arch)
  // =========================================================================
  if (
    effectiveHasRoof &&
    customRoof === 'cable_tension' &&
    (!hasRoofLandmarkCrown || userExplicitRoof)
  ) {
    const mastH = roofY + 6.0;
    const mastGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, mastH, 8));
    const cableMat = makeToon('#CBD5E1');
    const tipMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    nightGlowMaterials.push(tipMat);
    const mastPos: Array<[number, number]> = dims.isOvalTrackBowl
      ? [
          [-rimOuterX * 0.78, -rimOuterZ * 0.86],
          [rimOuterX * 0.78, -rimOuterZ * 0.86],
          [-rimOuterX * 0.78, rimOuterZ * 0.86],
          [rimOuterX * 0.78, rimOuterZ * 0.86],
          [0, -rimOuterZ - 1.3],
          [0, rimOuterZ + 1.3],
        ]
      : [
          [-rimOuterX - 1.1, -rimOuterZ - 1.0],
          [rimOuterX + 1.1, -rimOuterZ - 1.0],
          [-rimOuterX - 1.1, rimOuterZ + 1.0],
          [rimOuterX + 1.1, rimOuterZ + 1.0],
          [0, -rimOuterZ - 1.7],
          [0, rimOuterZ + 1.7],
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
      const targetY = mz > 0 ? southRoofDeckY + 0.12 : roofDeckTopY + 0.08;
      const inwardX = mx === 0 ? 0 : Math.sign(mx) * (rimMidX * (dims.isOvalTrackBowl ? 0.68 : 0.82));
      const inwardZ = Math.sign(mz) * (rimMidZ * (dims.isOvalTrackBowl ? 0.76 : 0.88));
      const anchors =
        mx === 0
          ? [
              new THREE.Vector3(-5.8, targetY, Math.sign(mz) * rimMidZ),
              new THREE.Vector3(0, targetY, Math.sign(mz) * rimMidZ),
              new THREE.Vector3(5.8, targetY, Math.sign(mz) * rimMidZ),
            ]
          : [
              new THREE.Vector3(inwardX, targetY, inwardZ),
              new THREE.Vector3(inwardX * 0.68, targetY, inwardZ),
              new THREE.Vector3(inwardX, targetY, inwardZ * 0.62),
            ];
      for (const a of anchors) {
        scene.add(createStrutBetween(top, a, 0.055, cableMat));
      }
    }
  } else if (
    effectiveHasRoof &&
    customRoof === 'arch_crown' &&
    (!hasRoofLandmarkCrown || userExplicitRoof)
  ) {
    // Signature Illuminated Parabolic Sky Arch soaring cleanly behind and above the North stand ridge
    // so it frames the Heritage Clock Tower, Panoramic LED Wall, and Dual Jumbotrons with zero overlap.
    const archSpanX = Math.max(dims.pitchHalfX + 4.5, rimOuterX * 0.88);
    const archZ = -(rimOuterZ + 0.95);
    const archPeakY = roofY + 9.4;
    const archBaseZ = archZ - 0.65;
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-archSpanX, 0.6, archBaseZ),
      new THREE.Vector3(-archSpanX * 0.68, roofY + 5.6, archZ - 0.15),
      new THREE.Vector3(0, archPeakY, archZ + 0.25),
      new THREE.Vector3(archSpanX * 0.68, roofY + 5.6, archZ - 0.15),
      new THREE.Vector3(archSpanX, 0.6, archBaseZ),
    ]);
    const archMain = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(archCurve, 44, 0.46, 10, false)),
      landmarkSteelMat
    );
    const archGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    nightGlowMaterials.push(archGlowMat);
    const archGlowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-archSpanX * 0.92, 2.4, archBaseZ + 0.34),
      new THREE.Vector3(-archSpanX * 0.64, roofY + 5.15, archZ + 0.26),
      new THREE.Vector3(0, archPeakY - 0.48, archZ + 0.56),
      new THREE.Vector3(archSpanX * 0.64, roofY + 5.15, archZ + 0.26),
      new THREE.Vector3(archSpanX * 0.92, 2.4, archBaseZ + 0.34),
    ]);
    const archGlow = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(archGlowCurve, 36, 0.18, 6, false)),
      archGlowMat
    );
    scene.add(archMain, archGlow);

    // Concrete arch abutment plinths + taut hanger cables dropping strictly to the rear outer roof edge
    const plinthGeo = trackGeo(new THREE.BoxGeometry(1.6, 1.4, 1.8));
    for (const sx of [-1, 1] as const) {
      const plinth = new THREE.Mesh(plinthGeo, landmarkAccentMat);
      plinth.position.set(sx * archSpanX, 0.7, archBaseZ);
      scene.add(plinth);
    }
    const hangerMat = makeToon('#CBD5E1');
    for (let h = 1; h <= 7; h++) {
      const pt = archCurve.getPoint(h / 8);
      const anchor = new THREE.Vector3(pt.x * 0.9, roofDeckTopY + 0.08, -(rimOuterZ - 0.05));
      scene.add(createStrutBetween(pt, anchor, 0.045, hangerMat));
    }
  }

  // Landmark default light fixtures (only when user leaves Floodlights on Club Default / Auto)
  if (!userExplicitLights) {
    if (effectiveRoofLandmark === 'koln_corner_light_towers') {
      const towerH = roofY + 7.2;
      const tx = dims.isOvalTrackBowl ? rimOuterX * 0.78 : rimOuterX + 0.75;
      const tz = dims.isOvalTrackBowl ? rimOuterZ * 0.86 : rimOuterZ + 0.75;
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        buildOldSteelLatticeFloodlightTower(sx * tx, sz * tz, towerH, 3.0, 1.85);
      }
    } else if (effectiveHasRoof && effectiveRoofLandmark === 'london_stadium_halo') {
      buildGroundedHaloPaddles();
    }
  }

  // =========================================================================
  // 5F. STADIUM FLOODLIGHT SYSTEM (Auto / Classic Pylons / Roof LEDs / Twin-Mast H-Towers / Halo Paddles / LED Gantries)
  // =========================================================================
  const resolvedLights: StadiumFloodlightType =
    customLights !== 'auto'
      ? customLights
      : !iconic?.suppressCornerFloodlightPylons &&
        !regional?.suppressCornerFloodlightPylons &&
        effectiveRoofLandmark !== 'koln_corner_light_towers' &&
        effectiveRoofLandmark !== 'london_stadium_halo'
      ? 'classic_pylons'
      : 'auto';

  if (resolvedLights === 'classic_pylons') {
    const flH = dims.isAmateurGround ? 9.8 : roofY + 6.8;
    const flCoords: Array<[number, number]> = dims.isOvalTrackBowl
      ? [
          [-(rimOuterX * 0.76), -(rimOuterZ * 0.84)],
          [rimOuterX * 0.76, -(rimOuterZ * 0.84)],
          [-(rimOuterX * 0.76), rimOuterZ * 0.84],
          [rimOuterX * 0.76, rimOuterZ * 0.84],
        ]
      : [
          [-rimOuterX - 0.85, -rimOuterZ - 0.85],
          [rimOuterX + 0.85, -rimOuterZ - 0.85],
          [-rimOuterX - 0.85, rimOuterZ + 0.85],
          [rimOuterX + 0.85, rimOuterZ + 0.85],
        ];
    const bankW = dims.isAmateurGround ? 1.85 : 3.05;
    const bankH = dims.isAmateurGround ? 1.15 : 1.85;
    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#E2E8F0' }));
    floodlightGlowMaterials.push(lampMat);
    for (const [fx, fz] of flCoords) {
      buildOldSteelLatticeFloodlightTower(fx, fz, flH, bankW, bankH, lampMat);
    }
  } else if (resolvedLights === 'modern_ring') {
    // Sleek integrated pole-free LED halo bars mounted along the inner pitch-facing roof fascia lip
    // (or grounded along stand parapets when open-air), clearly visible from broadcast & pitch angles.
    const ledBarMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    floodlightGlowMaterials.push(ledBarMat);
    const barHousingMat = makeToon('#1E293B');
    const useTrussForLights =
      customRoof === 'truss_canopy'
        ? true
        : customRoof === 'floating_ring' || customRoof === 'cable_tension' || customRoof === 'arch_crown'
        ? false
        : !dims.isRoundedBowl;

    if (dims.isOvalTrackBowl) {
      const ovalSpec = computeStandingSeamRoofSpec({
        family: dims.isSmallOvalVenue ? 'small_oval' : 'oval_track',
        standDepth: dims.standDepth,
        spanLen: dims.isSmallOvalVenue ? dims.ovalInnerRx * 1.4 : dims.ovalInnerRx * 2,
        isSouth: false,
        isAmateurGround: dims.isAmateurGround,
      });
      const outD = dims.standDepth + (dims.isSmallOvalVenue ? 0.45 : 1.15);
      const inD = effectiveHasRoof ? Math.max(0.35, outD - ovalSpec.canopyDepth) : dims.standDepth + 0.15;
      const rx = dims.ovalInnerRx + inD;
      const rz = dims.ovalInnerRz + inD;
      const lightY = effectiveHasRoof
        ? dims.standHeight + (dims.isSmallOvalVenue ? 1.46 : 1.66)
        : dims.standHeight + 0.96;
      const count = dims.isSmallOvalVenue ? (dims.hasHomeEndStand ? 14 : 10) : 28;
      const arcMin = dims.isSmallOvalVenue
        ? dims.hasHomeEndStand
          ? Math.PI * 0.82
          : Math.PI * 1.24
        : 0;
      const arcSpan = dims.isSmallOvalVenue ? Math.PI * 1.76 - arcMin : Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = dims.isSmallOvalVenue
          ? arcMin + ((i + 0.5) / count) * arcSpan
          : (i / count) * Math.PI * 2;
        const bx = Math.cos(a) * rx;
        const bz = Math.sin(a) * rz;
        const fixture = new THREE.Group();
        fixture.position.set(bx, lightY, bz);
        fixture.lookAt(0, lightY * 0.35, 0);
        const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 0.32, 0.28)), barHousingMat);
        const face = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.2, 0.14)), ledBarMat);
        face.position.z = 0.14;
        const topLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.1, 0.22)), ledBarMat);
        topLip.position.set(0, 0.18, 0.04);
        fixture.add(back, face, topLip);
        scene.add(fixture);
      }
    } else {
      let innerEdgeZ = dims.standInnerZ + dims.standDepth + 0.18;
      let southInnerEdgeZ = innerEdgeZ;
      let innerEdgeX = dims.standInnerX + dims.standDepth + 0.18;
      let northLightY = dims.standHeight + 0.96;
      let homeLightY = northLightY;
      let awayLightY = northLightY;
      let southLightY = dims.southHeight + 0.96;

      if (effectiveHasRoof) {
        if (useTrussForLights) {
          const mainTrussSpecL = computeStandingSeamRoofSpec({
            family: 'box_truss',
            standDepth: dims.standDepth,
            spanLen: dims.straightHalfX * 2,
            isSouth: false,
            isAmateurGround: dims.isAmateurGround,
          });
          const southTrussSpecL = computeStandingSeamRoofSpec({
            family: 'box_truss',
            standDepth: dims.standDepth,
            spanLen: dims.straightHalfX * 2,
            isSouth: true,
            isAmateurGround: dims.isAmateurGround,
          });
          const outerZ = dims.standInnerZ + dims.standDepth + 0.72;
          const outerX = dims.standInnerX + dims.standDepth + 0.72;
          innerEdgeZ = outerZ - mainTrussSpecL.canopyDepth - 0.04;
          southInnerEdgeZ = outerZ - southTrussSpecL.canopyDepth - 0.04;
          innerEdgeX = outerX - mainTrussSpecL.canopyDepth - 0.04;
          northLightY = (isGeordieAsymGlobal ? roofY + 2.1 : roofY) + 0.56;
          homeLightY = (isGeordieAsymGlobal ? roofY + 1.7 : roofY) + 0.56;
          awayLightY = (isGeordieAsymGlobal ? roofY - 0.18 : roofY) + 0.56;
          southLightY = southRoofDeckY + 0.56;
        } else {
          const mainRoundSpecL = computeStandingSeamRoofSpec({
            family: 'rounded_bowl',
            standDepth: dims.standDepth,
            spanLen: dims.straightHalfX * 2,
            isSouth: false,
          });
          const southRoundSpecL = computeStandingSeamRoofSpec({
            family: 'rounded_bowl',
            standDepth: dims.standDepth,
            spanLen: dims.straightHalfX * 2,
            isSouth: true,
          });
          const ringOuterZ = dims.standInnerZ + dims.standDepth + 0.95;
          const ringOuterX = dims.standInnerX + dims.standDepth + 0.95;
          innerEdgeZ = ringOuterZ - mainRoundSpecL.canopyDepth - 0.04;
          southInnerEdgeZ = ringOuterZ - southRoundSpecL.canopyDepth - 0.04;
          innerEdgeX = ringOuterX - mainRoundSpecL.canopyDepth - 0.04;
          northLightY = (isGeordieAsymGlobal ? roofY + 2.1 : roofY) + 0.16;
          homeLightY = (isGeordieAsymGlobal ? roofY + 1.7 : roofY) + 0.16;
          awayLightY = (isGeordieAsymGlobal ? roofY - 0.18 : roofY) + 0.16;
          southLightY = southRoofDeckY + 0.16;
        }
      }

      const spanX = dims.isAmateurGround
        ? Math.max(10, dims.pitchHalfX * 1.66)
        : Math.max(12, dims.straightHalfX * 1.94);
      const spanZ = Math.max(8, dims.straightHalfZ * 1.88);
      const addLedStrip = (x: number, y: number, z: number, len: number, rotY: number) => {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        g.rotation.y = rotY;
        // Dark fascia bezel backing
        const h = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.34, 0.34)), barHousingMat);
        // Pitch-facing glowing LED bar
        const f = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len - 0.32, 0.2, 0.16)), ledBarMat);
        f.position.z = 0.16;
        // Slim top-lip luminous strip so the LED ring reads cleanly from isometric broadcast views
        const topGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len - 0.28, 0.11, 0.24)), ledBarMat);
        topGlow.position.set(0, 0.2, 0.05);
        // Subtle dark rib dividers every ~4.5m for architectural fixture cadence
        const segCount = Math.max(2, Math.round(len / 4.8));
        for (let s = 1; s < segCount; s++) {
          const sx = -len * 0.5 + (s / segCount) * len;
          const div = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.4, 0.4)), barHousingMat);
          div.position.set(sx, 0.03, 0.06);
          g.add(div);
        }
        g.add(h, f, topGlow);
        scene.add(g);
      };

      if (dims.hasTopStand) {
        addLedStrip(0, northLightY, -innerEdgeZ, spanX, 0);
      }
      if (dims.hasBottomStand && !isBombonera) {
        addLedStrip(0, southLightY, southInnerEdgeZ, spanX, Math.PI);
      }
      if (dims.hasHomeEndStand) {
        addLedStrip(-innerEdgeX, homeLightY, 0, spanZ, Math.PI / 2);
      }
      if (dims.hasAwayEndStand && !hasOlympiaMarathonGate) {
        addLedStrip(innerEdgeX, awayLightY, 0, spanZ, -Math.PI / 2);
      }
    }
  } else if (
    resolvedLights === 'twin_towers' &&
    (userExplicitLights || effectiveRoofLandmark !== 'koln_corner_light_towers')
  ) {
    // 4 Heavy Twin-Mast Steel H-Towers with dual splayed lamp wings, catwalk & aviation beacons
    const towerH = roofY + 8.0;
    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    floodlightGlowMaterials.push(lampMat);
    const coords: Array<[number, number]> = dims.isOvalTrackBowl
      ? [
          [-(rimOuterX * 0.78), -(rimOuterZ * 0.86)],
          [rimOuterX * 0.78, -(rimOuterZ * 0.86)],
          [-(rimOuterX * 0.78), rimOuterZ * 0.86],
          [rimOuterX * 0.78, rimOuterZ * 0.86],
        ]
      : [
          [-rimOuterX - 0.95, -rimOuterZ - 0.95],
          [rimOuterX + 0.95, -rimOuterZ - 0.95],
          [-rimOuterX - 0.95, rimOuterZ + 0.95],
          [rimOuterX + 0.95, rimOuterZ + 0.95],
        ];
    for (const [tx, tz] of coords) {
      buildTwinMastHTower(tx, tz, towerH, lampMat);
    }
  } else if (
    resolvedLights === 'halo_paddles' &&
    (userExplicitLights || effectiveRoofLandmark !== 'london_stadium_halo')
  ) {
    buildGroundedHaloPaddles();
  } else if (resolvedLights === 'led_gantries') {
    // Grounded Broadcast Sideline Steel Light Gantries with truss double-chord bridge & hooded fixtures
    const useTrussForGantry =
      effectiveHasRoof &&
      !dims.isOvalTrackBowl &&
      (customRoof === 'truss_canopy' ||
        (customRoof !== 'floating_ring' &&
          customRoof !== 'cable_tension' &&
          customRoof !== 'arch_crown' &&
          !dims.isRoundedBowl));
    const ridgeLift = effectiveHasRoof ? (useTrussForGantry ? 1.18 : 0.68) : 0;
    const gantrySpan = Math.max(18, dims.straightHalfX * 1.86);
    const gantryBaseY = roofDeckTopY + ridgeLift;
    const southBaseY = southDeckTopY + ridgeLift;
    const legH = 2.85;
    const legEmbed = 1.35;
    const gantryZ = rimMidZ;
    const steelMatG = makeToon('#475569');
    const housingMatG = makeToon('#1E293B');
    const hoodMatG = makeToon('#334155');
    const lampMatG = trackMat(new THREE.MeshBasicMaterial({ color: '#FEFCE8' }));
    floodlightGlowMaterials.push(lampMatG);
    for (const sz of [-1, 1] as const) {
      if (sz < 0 && !dims.hasTopStand) continue;
      if (sz > 0 && (!dims.hasBottomStand || isBombonera)) continue;
      const zPos = sz * gantryZ;
      const baseY = sz > 0 && !dims.isOvalTrackBowl ? southBaseY : gantryBaseY;
      const yPos = baseY + legH;
      const g = new THREE.Group();

      // Double-chord horizontal steel truss bridge (upper & lower beam + web struts)
      const upperBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gantrySpan, 0.24, 0.42)), steelMatG);
      upperBeam.position.set(0, yPos + 0.26, zPos);
      const lowerBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gantrySpan, 0.22, 0.36)), steelMatG);
      lowerBeam.position.set(0, yPos - 0.16, zPos);
      g.add(upperBeam, lowerBeam);
      const webCount = Math.max(8, Math.round(gantrySpan / 2.2));
      for (let w = 0; w <= webCount; w++) {
        const wx = -gantrySpan * 0.5 + (w / webCount) * gantrySpan;
        const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.44, 0.12)), steelMatG);
        strut.position.set(wx, yPos + 0.05, zPos);
        g.add(strut);
      }

      // 4 anchored steel columns extending cleanly into the roof deck with base collars
      for (const frac of [-0.46, -0.16, 0.16, 0.46]) {
        const lx = frac * gantrySpan;
        const totalLegH = legH + legEmbed;
        const leg = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.12, 0.17, totalLegH, 6)),
          steelMatG
        );
        leg.position.set(lx, baseY + legH * 0.5 - legEmbed * 0.5, zPos);
        const plate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.14, 0.56)), housingMatG);
        plate.position.set(lx, baseY + 0.02, zPos);
        g.add(leg, plate);
      }

      // 7 hooded broadcast floodlight pods mounted forward of the truss bridge aimed at midfield
      for (let k = -3; k <= 3; k++) {
        const px = k * (gantrySpan / 7.4);
        const podGrp = new THREE.Group();
        podGrp.position.set(px, yPos + 0.02, zPos - sz * 0.42);
        podGrp.lookAt(px * 0.85, 0, 0);

        const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.34)), steelMatG);
        bracket.position.set(0, 0, -0.2);
        const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.62, 0.24)), housingMatG);
        const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.09, 0.36)), hoodMatG);
        hood.position.set(0, 0.32, 0.08);
        const lens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.4, 0.09)), lampMatG);
        lens.position.set(0, -0.02, 0.12);
        podGrp.add(bracket, housing, hood, lens);
        g.add(podGrp);
      }
      scene.add(g);
    }
  }

  // =========================================================================
  // 6. DYNAMIC 3D SCOREBOARD SYSTEM (Corner / Dual / 360° Center Cube / Retro Clock / Panoramic Wall)
  // =========================================================================
  const jumbo = createJumbotronSurface(512, 256, maxAnisotropy);
  const ribbonJumbo = createJumbotronSurface(768, 192, maxAnisotropy);
  trackTex(jumbo.texture);
  trackTex(ribbonJumbo.texture);
  const jumboScreenMat = trackMat(new THREE.MeshBasicMaterial({ map: jumbo.texture }));
  const ribbonScreenMat = trackMat(new THREE.MeshBasicMaterial({ map: ribbonJumbo.texture }));
  const scoreboardHaloMats: THREE.MeshBasicMaterial[] = [];
  let lastScoreboardEmptyBowl = false;
  const boardHousingMat = makeToon('#0F172A');
  const boardTrimMat = makeToon(accentPrimary);
  const boardSteelMat = makeToon('#94A3B8');

  const scoreboardRoofFamily = dims.isOvalTrackBowl
    ? (dims.isSmallOvalVenue ? 'small_oval' : 'oval_track')
    : customRoof === 'truss_canopy'
    ? 'box_truss'
    : customRoof === 'floating_ring' || customRoof === 'cable_tension' || customRoof === 'arch_crown'
    ? 'rounded_bowl'
    : dims.isRoundedBowl
    ? 'rounded_bowl'
    : 'box_truss';
  const boardHasArchCrown =
    effectiveHasRoof &&
    customRoof === 'arch_crown' &&
    (!hasRoofLandmarkCrown || userExplicitRoof);
  const northHasRoof = dims.isSmallOvalVenue
    ? customRoof !== 'open_air' && (effectiveHasRoof || Boolean(config.arch.hasMainStandShedRoof))
    : effectiveHasRoof;
  const boardPlacement = computeScoreboardPlacement({
    boardType: customBoard,
    family: scoreboardRoofFamily,
    hasRoof: northHasRoof,
    standHeight: dims.standHeight,
    standDepth: dims.standDepth,
    standInnerZ: dims.standInnerZ,
    straightHalfX: dims.straightHalfX,
    ovalInnerRx: dims.ovalInnerRx,
    ovalInnerRz: dims.ovalInnerRz,
    isAmateurGround: dims.isAmateurGround,
    isGeordieAsym: isGeordieAsymGlobal,
    hasArchCrown: boardHasArchCrown,
    spanLen: dims.isOvalTrackBowl ? dims.ovalInnerRx * 2 : dims.straightHalfX * 2,
  });

  const buildJumbotronUnit = (
    w: number,
    h: number,
    legLen: number,
    screenMat: THREE.Material = jumboScreenMat,
    mountOpts?: {
      mountMode?: 'open_air_ridge' | 'under_roof_fascia' | 'center_suspended';
      hangerLen?: number;
      tiltDownRad?: number;
    }
  ): THREE.Group => {
    const grp = new THREE.Group();
    const cabinet = new THREE.Group();
    const frameBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.42, h + 0.36, 0.34)),
      boardHousingMat
    );
    const topTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.48, 0.2, 0.42)),
      boardTrimMat
    );
    topTrim.position.y = (h + 0.36) * 0.5 + 0.1;
    const screenPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), screenMat);
    screenPlane.position.z = 0.18;
    cabinet.add(frameBox, topTrim, screenPlane);

    const mountMode = mountOpts?.mountMode ?? 'open_air_ridge';
    if (mountMode === 'under_roof_fascia') {
      // Suspended cleanly beneath the North roof inner fascia via twin vertical steel drop-hangers
      cabinet.rotation.x = mountOpts?.tiltDownRad ?? 0.12;
      const safeHangerH = Math.max(0.16, mountOpts?.hangerLen ?? 0.22);
      const hangerGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, safeHangerH + 0.16, 6));
      const plateGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.42));
      const frameTopLocalY = (h + 0.36) * 0.5;
      for (const sx of [-1, 1] as const) {
        const hx = sx * (w * 0.34);
        const hanger = new THREE.Mesh(hangerGeo, boardSteelMat);
        hanger.position.set(hx, frameTopLocalY + safeHangerH * 0.5 - 0.04, -0.02);
        const ceilingPlate = new THREE.Mesh(plateGeo, boardHousingMat);
        ceilingPlate.position.set(hx, frameTopLocalY + safeHangerH, -0.02);
        grp.add(hanger, ceilingPlate);
      }
      grp.add(cabinet);
      return grp;
    }

    // Open-air ridge mount: grounded steel support legs ending strictly flush on northRidgeTopY
    const safeLegH = Math.max(0.28, legLen);
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, safeLegH, 6));
    const footGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.46));
    const frameBottomLocalY = -((h + 0.36) * 0.5);
    for (const sx of [-1, 1] as const) {
      const legX = sx * (w * 0.32);
      const leg = new THREE.Mesh(legGeo, boardSteelMat);
      leg.position.set(legX, frameBottomLocalY - safeLegH * 0.5, -0.04);
      const foot = new THREE.Mesh(footGeo, boardHousingMat);
      foot.position.set(legX, frameBottomLocalY - safeLegH + 0.06, -0.04);
      grp.add(leg, foot);
    }
    grp.add(cabinet);
    return grp;
  };

  if (customBoard === 'dual_jumbotron') {
    for (const sx of [-1, 1] as const) {
      const unit = buildJumbotronUnit(
        boardPlacement.screenW,
        boardPlacement.screenH,
        boardPlacement.legLen,
        jumboScreenMat,
        {
          mountMode: boardPlacement.mountMode,
          hangerLen: boardPlacement.hangerLen,
          tiltDownRad: boardPlacement.tiltDownRad,
        }
      );
      unit.position.set(sx * boardPlacement.xOffset, boardPlacement.y, boardPlacement.z);
      unit.lookAt(0, boardPlacement.y, 18);
      unit.rotation.y = Math.max(
        -boardPlacement.maxYawRad,
        Math.min(boardPlacement.maxYawRad, unit.rotation.y)
      );
      scene.add(unit);
    }
  } else if (customBoard === 'center_halo') {
    // 360° Suspended 4-Sided Center-Field Arena Cube suspended high above midfield!
    const cubeY = boardPlacement.y;
    const cubeW = boardPlacement.screenW;
    const cubeH = boardPlacement.screenH;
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

    // Glowing upper & lower club-color LED rings framing the suspended cube (dimmed when powered off)
    const haloRingMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    nightGlowMaterials.push(haloRingMat);
    scoreboardHaloMats.push(haloRingMat);
    const upperRingLocalY = cubeH * 0.5 + 0.24;
    const lowerRingLocalY = -(cubeH * 0.5 + 0.24);
    for (const ry of [upperRingLocalY, lowerRingLocalY]) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(cubeW + 0.65, 0.22, cubeW + 0.65)),
        haloRingMat
      );
      ring.position.y = ry;
      cubeGrp.add(ring);
    }

    // Structural steel top rigging spider frame & corner shackles on the cube
    const rigSteelMat = makeToon('#475569');
    const shackleMat = makeToon('#1E293B');
    const rigCrownY = upperRingLocalY + 0.16;
    const rigSpan = cubeW * 0.96;
    const rigBarXGeo = trackGeo(new THREE.BoxGeometry(rigSpan, 0.14, 0.16));
    const rigBarZGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.14, rigSpan));
    for (const s of [-1, 1] as const) {
      const bx = new THREE.Mesh(rigBarXGeo, rigSteelMat);
      bx.position.set(0, rigCrownY, s * (rigSpan * 0.48));
      const bz = new THREE.Mesh(rigBarZGeo, rigSteelMat);
      bz.position.set(s * (rigSpan * 0.48), rigCrownY, 0);
      cubeGrp.add(bx, bz);
    }
    const shackleGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.32));
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const topShackle = new THREE.Mesh(shackleGeo, shackleMat);
      topShackle.position.set(sx * (cubeW * 0.46), rigCrownY + 0.08, sz * (cubeW * 0.46));
      const botShackle = new THREE.Mesh(shackleGeo, shackleMat);
      botShackle.position.set(sx * (cubeW * 0.46), lowerRingLocalY - 0.08, sz * (cubeW * 0.46));
      cubeGrp.add(topShackle, botShackle);
    }
    scene.add(cubeGrp);

    // 4 grounded roof-rim steel anchor masts + back-stay braces + dual-tier tension cables
    // Sampled directly on sampleRoofRim(theta) so cables NEVER float on box, rounded, or oval roofs!
    const suspMat = makeToon('#CBD5E1');
    const mastPlateGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.24, 0.76));
    const mastShoeGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.2, 0.56));
    const mastCapGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.26, 0.42));
    const ridgeSlopeLift = Math.max(0, boardPlacement.northRidgeTopY - roofDeckTopY) * 0.76;
    const cubeUpperWorldY = cubeY + rigCrownY + 0.12;
    const cubeLowerWorldY = cubeY + lowerRingLocalY - 0.08;
    const anchorThetas = [
      Math.PI * 0.25,
      Math.PI * 0.75,
      Math.PI * 1.25,
      Math.PI * 1.75,
    ];

    for (const theta of anchorThetas) {
      const pt = sampleRoofRim(theta);
      const sx = pt.x >= 0 ? 1 : -1;
      const sz = pt.z >= 0 ? 1 : -1;
      const deckSurfaceY = pt.y + (isGeordieAsymGlobal && pt.isSouth ? ridgeSlopeLift * 0.45 : ridgeSlopeLift);
      const mastTopY = Math.max(deckSurfaceY + 2.6, cubeUpperWorldY + 1.85);
      const mastBaseY = pt.y - 0.65;
      const mastH = mastTopY - mastBaseY;

      // Grounded steel anchor pylon embedded deep into the structural roof truss
      const mast = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.22, mastH, 8)),
        rigSteelMat
      );
      mast.position.set(pt.x, mastBaseY + mastH * 0.5, pt.z);
      scene.add(mast);

      // Roof-deck bolted gusset base plate & cable saddle cap
      const plate = new THREE.Mesh(mastPlateGeo, shackleMat);
      plate.position.set(pt.x, deckSurfaceY + 0.04, pt.z);
      const cap = new THREE.Mesh(mastCapGeo, shackleMat);
      cap.position.set(pt.x, mastTopY, pt.z);
      scene.add(plate, cap);

      // Angled outer structural back-stay brace anchored onto the outer roof deck beam
      const radialLen = Math.hypot(pt.x, pt.z) || 1;
      const outStep = Math.min(1.15, Math.max(0.65, rimDepth * 0.44));
      const outX = pt.x + (pt.x / radialLen) * outStep;
      const outZ = pt.z + (pt.z / radialLen) * outStep;
      const outerShoe = new THREE.Mesh(mastShoeGeo, shackleMat);
      outerShoe.position.set(outX, deckSurfaceY + 0.02, outZ);
      scene.add(outerShoe);
      scene.add(
        createStrutBetween(
          new THREE.Vector3(pt.x, mastTopY - 0.16, pt.z),
          new THREE.Vector3(outX, deckSurfaceY - 0.15, outZ),
          0.095,
          rigSteelMat
        )
      );

      // Primary upper tension cable from mast crown DOWN to cube top shackle
      scene.add(
        createStrutBetween(
          new THREE.Vector3(pt.x, mastTopY - 0.1, pt.z),
          new THREE.Vector3(sx * (cubeW * 0.46), cubeUpperWorldY, sz * (cubeW * 0.46)),
          0.062,
          suspMat
        )
      );

      // Lower anti-sway stabilizer cable from cube bottom shackle OUT to mast roof collar
      scene.add(
        createStrutBetween(
          new THREE.Vector3(sx * (cubeW * 0.46), cubeLowerWorldY, sz * (cubeW * 0.46)),
          new THREE.Vector3(pt.x, deckSurfaceY + 0.22, pt.z),
          0.044,
          suspMat
        )
      );
    }
  } else if (customBoard === 'retro_clock') {
    // Grounded 9-Part Heritage Clock Tower Pavilion + Double-Sided 512px Brass Clock + Extruded Gabled Roof
    const clockCanvas = document.createElement('canvas');
    clockCanvas.width = 512;
    clockCanvas.height = 512;
    const cctx = clockCanvas.getContext('2d');
    if (cctx) {
      // Full-bleed warm cream enamel background (zero dark corner bleed around circle rim)
      cctx.fillStyle = '#FEFCE8';
      cctx.fillRect(0, 0, 512, 512);

      // Subtle inner ivory radial warmth
      const grad = cctx.createRadialGradient(256, 256, 36, 256, 256, 246);
      grad.addColorStop(0, '#FFFDF5');
      grad.addColorStop(0.84, '#FEF3C7');
      grad.addColorStop(1, '#FDE68A');
      cctx.fillStyle = grad;
      cctx.beginPath();
      cctx.arc(256, 256, 248, 0, Math.PI * 2);
      cctx.fill();

      // Club / stadium accent outer trim ring & crisp inner chapter ring
      cctx.lineWidth = 22;
      cctx.strokeStyle = safeHex(accentPrimary, '#B91C1C');
      cctx.beginPath();
      cctx.arc(256, 256, 236, 0, Math.PI * 2);
      cctx.stroke();

      cctx.lineWidth = 4;
      cctx.strokeStyle = '#92400E';
      cctx.beginPath();
      cctx.arc(256, 256, 214, 0, Math.PI * 2);
      cctx.stroke();

      // 60 fine minute ticks & 12 crisp hour markers (extra bold at 12, 3, 6, 9)
      for (let m = 0; m < 60; m++) {
        const a = (m / 60) * Math.PI * 2 - Math.PI / 2;
        const isQuarter = m % 15 === 0;
        const isHour = m % 5 === 0;
        const innerR = isQuarter ? 164 : isHour ? 176 : 196;
        const outerR = 208;
        cctx.strokeStyle = isQuarter ? '#0F172A' : isHour ? '#1E293B' : '#64748B';
        cctx.lineWidth = isQuarter ? 14 : isHour ? 8 : 3;
        cctx.lineCap = 'round';
        cctx.beginPath();
        cctx.moveTo(256 + Math.cos(a) * innerR, 256 + Math.sin(a) * innerR);
        cctx.lineTo(256 + Math.cos(a) * outerR, 256 + Math.sin(a) * outerR);
        cctx.stroke();
      }

      // Classic 15:00 (3:00 PM) matchday kickoff hands (tapered heritage pointers)
      cctx.lineCap = 'round';
      cctx.strokeStyle = '#0F172A';
      // Minute hand pointing to 12
      cctx.lineWidth = 14;
      cctx.beginPath();
      cctx.moveTo(256, 282);
      cctx.lineTo(256, 102);
      cctx.stroke();
      // Hour hand pointing to 3
      cctx.lineWidth = 18;
      cctx.beginPath();
      cctx.moveTo(234, 256);
      cctx.lineTo(372, 256);
      cctx.stroke();

      // Brass center spindle cap
      cctx.beginPath();
      cctx.arc(256, 256, 20, 0, Math.PI * 2);
      cctx.fillStyle = '#B45309';
      cctx.fill();
      cctx.beginPath();
      cctx.arc(256, 256, 10, 0, Math.PI * 2);
      cctx.fillStyle = '#FCD34D';
      cctx.fill();
    }
    const clockTex = trackTex(new THREE.CanvasTexture(clockCanvas));
    clockTex.colorSpace = THREE.SRGBColorSpace;
    clockTex.anisotropy = maxAnisotropy;
    const clockFaceMat = trackMat(new THREE.MeshBasicMaterial({ map: clockTex }));

    const retroGrp = new THREE.Group();
    const masonryMat = makeToon('#334155');
    const limestoneMat = makeToon('#E2E8F0');
    const brassMat = makeToon('#D97706');
    const bronzeBezelMat = makeToon('#1E293B');

    if (boardPlacement.mountMode === 'under_roof_fascia') {
      // Roofed stadium: Authentic Heritage Clock-End Gantry suspended cleanly UNDER the North roof inner fascia lip
      // so every spectator inside the bowl has a clear sightline (never protruding above the roof!)
      const gW = boardPlacement.screenW;
      const gH = boardPlacement.screenH;
      const gantryCabinet = new THREE.Group();
      gantryCabinet.rotation.x = boardPlacement.tiltDownRad;

      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gW, gH - 0.24, 0.46)), masonryMat);
      const topCornice = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(gW + 0.26, 0.14, 0.58)),
        limestoneMat
      );
      topCornice.position.y = (gH - 0.24) * 0.5 + 0.06;
      const botCornice = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(gW + 0.22, 0.12, 0.54)),
        limestoneMat
      );
      botCornice.position.y = -((gH - 0.24) * 0.5 + 0.05);
      const brassRibbon = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(gW + 0.14, 0.08, 0.52)),
        brassMat
      );
      brassRibbon.position.y = (gH - 0.24) * 0.5 - 0.02;

      const screenW = gW * 0.58;
      const screenH = (gH - 0.24) * 0.78;
      const screenX = -gW * 0.16;
      const screenBezel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(screenW + 0.16, screenH + 0.14, 0.08)),
        bronzeBezelMat
      );
      screenBezel.position.set(screenX, 0, 0.24);
      const vintageScreen = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(screenW, screenH)),
        jumboScreenMat
      );
      vintageScreen.position.set(screenX, 0, 0.29);

      const clockR = Math.min(0.76, (gH - 0.34) * 0.46);
      const clockX = gW * 0.32;
      const bezel = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(clockR + 0.08, clockR + 0.08, 0.12, 28)),
        brassMat
      );
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(clockX, 0, 0.25);
      const dial = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(clockR, 32)), clockFaceMat);
      dial.position.set(clockX, 0, 0.32);

      gantryCabinet.add(body, topCornice, botCornice, brassRibbon, screenBezel, vintageScreen, bezel, dial);

      // Twin vertical wrought-steel drop-hangers bolted upward into the North roof inner fascia
      const safeHangerH = Math.max(0.16, boardPlacement.hangerLen);
      const hangerGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, safeHangerH + 0.16, 6));
      const plateGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.42));
      const gantryTopLocalY = gH * 0.5;
      for (const sx of [-1, 1] as const) {
        const hx = sx * (gW * 0.36);
        const hanger = new THREE.Mesh(hangerGeo, boardSteelMat);
        hanger.position.set(hx, gantryTopLocalY + safeHangerH * 0.5 - 0.04, -0.02);
        const ceilingPlate = new THREE.Mesh(plateGeo, boardHousingMat);
        ceilingPlate.position.set(hx, gantryTopLocalY + safeHangerH, -0.02);
        retroGrp.add(hanger, ceilingPlate);
      }
      retroGrp.add(gantryCabinet);
      retroGrp.position.set(0, boardPlacement.y, boardPlacement.z);
      scene.add(retroGrp);
    } else {
      // Open-air stadium: Full Grounded 9-Part Heritage Clock Tower Pavilion + Double-Sided 512px Brass Clock + Extruded Gabled Roof
      // 1. Grounded masonry sub-base + twin structural piers descending into open-air crown wall
      const pierGeo = trackGeo(new THREE.BoxGeometry(0.86, 2.95, 1.04));
      if (boardPlacement.showDeepSubPiers) {
        const subBaseApron = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(6.48, 0.56, 1.04)),
          masonryMat
        );
        subBaseApron.position.set(0, -0.28, 0);
        retroGrp.add(subBaseApron);

        for (const sx of [-1, 1] as const) {
          const pier = new THREE.Mesh(pierGeo, masonryMat);
          pier.position.set(sx * 2.35, -1.475, 0);
          retroGrp.add(pier);
        }
      }

      // 2. Limestone base plinth deck (y = 0.00..0.32)
      const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.85, 0.32, 1.28)), limestoneMat);
      plinth.position.set(0, 0.16, 0);
      retroGrp.add(plinth);

      // 3. Lower vintage scoreboard pavilion + corner pilasters + front recessed screen + rear architectural accent
      const pavilionBody = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(6.4, 2.7, 1.06)),
        masonryMat
      );
      pavilionBody.position.set(0, 1.67, 0);
      retroGrp.add(pavilionBody);

      const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.38, 2.7, 1.18));
      for (const sx of [-1, 1] as const) {
        const pilaster = new THREE.Mesh(pilasterGeo, limestoneMat);
        pilaster.position.set(sx * 3.02, 1.67, 0);
        retroGrp.add(pilaster);
      }

      const screenBezel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(5.64, 2.22, 0.08)),
        bronzeBezelMat
      );
      screenBezel.position.set(0, 1.67, 0.54);
      const vintageScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.4, 2.0)), jumboScreenMat);
      vintageScreen.position.set(0, 1.67, 0.6);
      const rearCrestBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(5.2, 0.44, 0.06)),
        boardTrimMat
      );
      rearCrestBand.position.set(0, 1.67, -0.55);
      retroGrp.add(screenBezel, vintageScreen, rearCrestBand);

      // 4. Mid limestone cornice + gold brass belt (y = 3.02..3.30 — clean separation between screen & clock!)
      const midCornice = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(6.92, 0.18, 1.34)),
        limestoneMat
      );
      midCornice.position.set(0, 3.11, 0);
      const goldBelt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.72, 0.1, 1.26)), brassMat);
      goldBelt.position.set(0, 3.25, 0);
      retroGrp.add(midCornice, goldBelt);

      // 5. Upper clock belfry shaft (y = 3.30..5.66) + flanking heritage parapet wings & brass corner orbs
      const belfryShaft = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.24, 2.36, 1.12)),
        masonryMat
      );
      belfryShaft.position.set(0, 4.48, 0);
      retroGrp.add(belfryShaft);

      const wingGeo = trackGeo(new THREE.BoxGeometry(1.48, 0.6, 0.96));
      const wingCapGeo = trackGeo(new THREE.BoxGeometry(1.56, 0.12, 1.04));
      const cornerOrbGeo = trackGeo(new THREE.SphereGeometry(0.14, 10, 10));
      for (const sx of [-1, 1] as const) {
        const wing = new THREE.Mesh(wingGeo, masonryMat);
        wing.position.set(sx * 2.36, 3.6, 0);
        const wingCap = new THREE.Mesh(wingCapGeo, boardTrimMat);
        wingCap.position.set(sx * 2.36, 3.96, 0);
        const orb = new THREE.Mesh(cornerOrbGeo, brassMat);
        orb.position.set(sx * 3.02, 4.16, 0);
        retroGrp.add(wing, wingCap, orb);
      }

      // 6. Double-sided 3D brass clock bezels + crisp 512px enamel dials (y = 3.50..5.46 — zero clipping!)
      const bezelGeo = trackGeo(new THREE.CylinderGeometry(0.98, 0.98, 0.14, 32));
      const dialGeo = trackGeo(new THREE.CircleGeometry(0.87, 36));
      for (const sz of [1, -1] as const) {
        const bezel = new THREE.Mesh(bezelGeo, brassMat);
        bezel.rotation.x = Math.PI / 2;
        bezel.position.set(0, 4.48, sz * 0.58);
        const dial = new THREE.Mesh(dialGeo, clockFaceMat);
        dial.position.set(0, 4.48, sz * 0.665);
        if (sz < 0) dial.rotation.y = Math.PI;
        retroGrp.add(bezel, dial);
      }

      // 7. Limestone eaves + true symmetric ExtrudeGeometry gabled heritage roof + brass finial spire
      const eaves = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.62, 0.14, 1.32)), limestoneMat);
      eaves.position.set(0, 5.66, 0);
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-1.92, 0);
      gableShape.lineTo(0, 1.22);
      gableShape.lineTo(1.92, 0);
      gableShape.closePath();
      const gableGeo = trackGeo(
        new THREE.ExtrudeGeometry(gableShape, { depth: 1.42, bevelEnabled: false })
      );
      gableGeo.translate(0, 0, -0.71);
      gableGeo.computeVertexNormals();
      const gableRoof = new THREE.Mesh(gableGeo, boardTrimMat);
      gableRoof.position.set(0, 5.73, 0);

      const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.08, 0.56, 10)), brassMat);
      spire.position.set(0, 7.23, 0);
      const spireOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 12, 12)), brassMat);
      spireOrb.position.set(0, 7.56, 0);
      retroGrp.add(eaves, gableRoof, spire, spireOrb);

      const clockScale = dims.isAmateurGround ? 0.58 : dims.isSmallOvalVenue ? 0.7 : 1.0;
      if (clockScale < 1) {
        retroGrp.scale.setScalar(clockScale);
      }
      retroGrp.position.set(0, boardPlacement.y, boardPlacement.z);
      scene.add(retroGrp);
    }
  } else if (customBoard === 'ribbon_wall') {
    // Extra-Wide Panoramic Cinema LED Broadcast Wall (under North roof inner lip when roofed, or crowning ridge when open-air)
    const wallW = boardPlacement.screenW;
    const wallH = boardPlacement.screenH;
    const wallGrp = buildJumbotronUnit(wallW, wallH, boardPlacement.legLen, ribbonScreenMat, {
      mountMode: boardPlacement.mountMode,
      hangerLen: boardPlacement.hangerLen,
      tiltDownRad: boardPlacement.tiltDownRad,
    });
    const wingMat = trackMat(new THREE.MeshBasicMaterial({ color: nightGlowHex }));
    nightGlowMaterials.push(wingMat);
    scoreboardHaloMats.push(wingMat);
    const wingHost = (wallGrp.children[wallGrp.children.length - 1] as THREE.Object3D) ?? wallGrp;
    for (const sx of [-1, 1] as const) {
      const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, wallH + 0.36, 0.42)), wingMat);
      wing.position.set(sx * (wallW * 0.5 + 0.42), 0, 0.04);
      wingHost.add(wing);
    }
    wallGrp.position.set(0, boardPlacement.y, boardPlacement.z);
    scene.add(wallGrp);
  } else {
    // Default / Classic Corner Jumbotron
    const jumboFrame = buildJumbotronUnit(
      boardPlacement.screenW,
      boardPlacement.screenH,
      boardPlacement.legLen,
      jumboScreenMat,
      {
        mountMode: boardPlacement.mountMode,
        hangerLen: boardPlacement.hangerLen,
        tiltDownRad: boardPlacement.tiltDownRad,
      }
    );
    jumboFrame.position.set(boardPlacement.xOffset, boardPlacement.y, boardPlacement.z);
    jumboFrame.lookAt(0, boardPlacement.y, 20);
    jumboFrame.rotation.y = Math.max(
      -boardPlacement.maxYawRad,
      Math.min(boardPlacement.maxYawRad, jumboFrame.rotation.y)
    );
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
    createSculptedFanTorsoGeometry(
      FAN_3D_METRICS.torsoWidth,
      FAN_3D_METRICS.torsoHeight,
      FAN_3D_METRICS.torsoDepth,
      8
    )
  );
  const headGeo = trackGeo(createSculptedFanHeadGeometry(FAN_3D_METRICS.headRadius, 8, 6));
  const scarfGeo = trackGeo(
    createSculptedFanScarfGeometry(
      FAN_3D_METRICS.scarfWidth,
      FAN_3D_METRICS.scarfHeight,
      FAN_3D_METRICS.scarfDepth,
      4
    )
  );

  const seatMat = makeToon('#FFFFFF', { map: seatTex });
  const torsoMat = makeToon('#FFFFFF', { map: torsoTex });
  const headMat = makeToon('#FFFFFF', { map: headTex });
  const scarfMat = makeToon('#FFFFFF', { map: scarfTex });

  const standingExtra = layout.standingExtra;
  const awayStandingExtra = layout.awayStandingExtra;
  const homeExtraOffset = layout.count;
  const awayExtraOffset = layout.count + standingExtra.count;
  const awayScarfOffset = layout.scarfCount + standingExtra.scarfCount;
  const totalFanCapacity = Math.max(
    1,
    layout.count + standingExtra.count + awayStandingExtra.count
  );
  const totalScarfCapacity = Math.max(
    1,
    layout.scarfCount + standingExtra.scarfCount + awayStandingExtra.scarfCount
  );

  const seatMesh = new THREE.InstancedMesh(seatGeo, seatMat, Math.max(1, layout.count));
  const fanTorsoMesh = new THREE.InstancedMesh(torsoGeo, torsoMat, totalFanCapacity);
  const fanHeadMesh = new THREE.InstancedMesh(headGeo, headMat, totalFanCapacity);
  const scarfMesh = new THREE.InstancedMesh(scarfGeo, scarfMat, totalScarfCapacity);

  seatMesh.frustumCulled = false;
  fanTorsoMesh.frustumCulled = false;
  fanHeadMesh.frustumCulled = false;
  scarfMesh.frustumCulled = false;

  // Pre-populate static seat transforms & vibrant club-colored stadium chairs ONCE.
  // Alternating aisle-divided section blocks use rich club primary vs. harmonious deeper/secondary club tones
  // so every stadium proudly matches its club's colors with zero muddied black slabs!
  // Fan Strategy changes banners/props/atmosphere only and NEVER alters seat colors.
  const seatShadeRef = new THREE.Color('#1E293B');
  const primarySeatCol = new THREE.Color();
  const secondarySeatCol = new THREE.Color();
  const seatBaseColor = new THREE.Color();
  const seatAltBlockColor = new THREE.Color();
  const seatCurvaAccentColor = new THREE.Color();
  const confettiSeatColors = DUSSELDORF_CONFETTI_PALETTE.map((h) => new THREE.Color(h));
  const pixelClubSeatColors = Array.from({ length: 6 }, () => new THREE.Color());
  const crowdSkinSoftener = new THREE.Color('#CFAF92');
  const skinColors = SKIN_HEX.map((h) => new THREE.Color(h).lerp(crowdSkinSoftener, 0.14));

  let currentSeatPrimaryHex = initialPalette.seatPrimaryHex;
  let currentSeatSecondaryHex = initialPalette.seatSecondaryHex;
  let currentSeatPattern: StadiumSeatPattern = normalizeStadiumSeatPattern(config.stadiumSeatPattern);
  let currentSectionSeating: StadiumSectionSeatingMap = resolveSectionSeatingMap(
    config.stadiumSectionSeating,
    config.ultrasStandingSection,
    config.club.country
  );
  let currentUltrasStanding = currentSectionSeating.home_end === 'standing';
  let currentStadiumCondition =
    typeof config.stadiumCondition === 'number' && Number.isFinite(config.stadiumCondition)
      ? Math.round(config.stadiumCondition)
      : 100;

  // Classify every seat into its convertible stand section once per bowl build.
  const seatStandSections: StadiumStandSectionId[] = new Array(layout.count);
  for (let i = 0; i < layout.count; i++) {
    seatStandSections[i] = classifySeatToStandSection(
      layout.section[i] as CrowdSection,
      layout.x[i],
      layout.z[i],
      dims,
      layout.inHomeStandingTerrace[i] === 1
    );
  }

  // Lightweight instanced concrete step risers & galvanized steel crush barriers
  // rendered cleanly over ANY stand set to 'standing' outside homeStandingFootprint.
  const terraceStepGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.14, 0.58));
  const terraceStepMat = makeToon('#FFFFFF', {
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const terraceStepMesh = new THREE.InstancedMesh(
    terraceStepGeo,
    terraceStepMat,
    Math.max(1, layout.count)
  );
  terraceStepMesh.frustumCulled = false;
  terraceStepMesh.visible = false;
  terraceStepMesh.count = 0;

  const terraceRailGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.068, 0.068));
  const terraceRailMat = makeToon('#E2E8F0');
  const terraceRailMesh = new THREE.InstancedMesh(
    terraceRailGeo,
    terraceRailMat,
    Math.max(1, Math.ceil(layout.count * 0.65))
  );
  terraceRailMesh.frustumCulled = false;
  terraceRailMesh.visible = false;
  terraceRailMesh.count = 0;

  const terracePostGeo = trackGeo(new THREE.BoxGeometry(0.062, 0.34, 0.062));
  const terracePostMat = makeToon('#334155');
  const terracePostMesh = new THREE.InstancedMesh(
    terracePostGeo,
    terracePostMat,
    Math.max(1, Math.ceil(layout.count * 0.45))
  );
  terracePostMesh.frustumCulled = false;
  terracePostMesh.visible = false;
  terracePostMesh.count = 0;

  const terraceConcreteLightCol = new THREE.Color('#748194');
  const terraceConcreteDarkCol = new THREE.Color('#5A6577');
  scene.add(terraceStepMesh, terraceRailMesh, terracePostMesh);

  // Lightweight instanced overlays for severe stadium decay (<30% condition only).
  let maxSeatAbsX = 8;
  for (let i = 0; i < layout.count; i++) {
    const ax = Math.abs(layout.x[i]);
    if (ax > maxSeatAbsX) maxSeatAbsX = ax;
  }
  const decayTarpGeo = new THREE.BoxGeometry(0.76, 0.14, 0.68);
  const decayTarpMat = makeToon('#FFFFFF');
  const maxDecayTarps = Math.max(1, Math.ceil(layout.count * 0.45));
  const decayTarpMesh = new THREE.InstancedMesh(decayTarpGeo, decayTarpMat, maxDecayTarps);
  decayTarpMesh.frustumCulled = false;
  decayTarpMesh.visible = false;
  decayTarpMesh.count = 0;

  const decayBarrierGeo = new THREE.BoxGeometry(0.96, 0.34, 0.30);
  const decayBarrierMat = makeToon('#FFFFFF');
  const maxDecayBarriers = Math.max(1, Math.ceil(layout.count * 0.14));
  const decayBarrierMesh = new THREE.InstancedMesh(decayBarrierGeo, decayBarrierMat, maxDecayBarriers);
  decayBarrierMesh.frustumCulled = false;
  decayBarrierMesh.visible = false;
  decayBarrierMesh.count = 0;

  const decayWeatheredConcreteCol = new THREE.Color('#4B5563');
  const decayDarkSlateCol = new THREE.Color('#374151');
  const decayTarpPalette = [
    new THREE.Color('#334155'),
    new THREE.Color('#475569'),
    new THREE.Color('#28313E'),
    new THREE.Color('#3F4A59'),
  ];
  const decayBarrierAmberCol = new THREE.Color('#F59E0B');
  const decayBarrierDarkCol = new THREE.Color('#18191F');
  const decayTempCol = new THREE.Color();

  const applyDecayWeatheringPass = () => {
    const decayProfile = computeStadiumDecayProfile(currentStadiumCondition);
    if ((!decayProfile.isDecayed && decayProfile.patinaFactor <= 0) || !seatMesh.instanceColor) return;
    for (let i = 0; i < layout.count; i++) {
      seatMesh.getColorAt(i, decayTempCol);
      if (decayProfile.isDecayed) {
        const sec = layout.section[i] as CrowdSection;
        const inClosed = isSeatInClosedDecayBay({
          sec,
          x: layout.x[i],
          rowFrac: layout.rowFrac[i],
          isWing: layout.isWing[i],
          condition: currentStadiumCondition,
          maxAbsX: maxSeatAbsX,
        });
        if (inClosed) {
          decayTempCol.lerp(decayDarkSlateCol, Math.min(0.88, decayProfile.weatheringFactor + 0.25));
        } else {
          decayTempCol.lerp(decayWeatheredConcreteCol, decayProfile.weatheringFactor * 0.42);
        }
      } else {
        // Gentle sun-fade/patina on aging open bowls (30%–84%), slightly stronger on higher rows.
        const rowWear = 0.72 + layout.rowFrac[i] * 0.56;
        decayTempCol.lerp(decayWeatheredConcreteCol, Math.min(0.32, decayProfile.patinaFactor * rowWear));
      }
      seatMesh.setColorAt(i, decayTempCol);
    }
    seatMesh.instanceColor.needsUpdate = true;
  };

  const applyDecayOverlays = (condition: number) => {
    const decayProfile = computeStadiumDecayProfile(condition);
    if (!decayProfile.isDecayed) {
      decayTarpMesh.visible = false;
      decayTarpMesh.count = 0;
      decayBarrierMesh.visible = false;
      decayBarrierMesh.count = 0;
      return;
    }

    let tarpCount = 0;
    let barrierCount = 0;
    for (let i = 0; i < layout.count; i++) {
      const sec = layout.section[i] as CrowdSection;
      const x = layout.x[i];
      const y = layout.y[i];
      const z = layout.z[i];
      const rowFrac = layout.rowFrac[i];
      const rotY = layout.rotY[i];

      if (
        tarpCount < maxDecayTarps &&
        isSeatInClosedDecayBay({
          sec,
          x,
          rowFrac,
          isWing: layout.isWing[i],
          condition,
          maxAbsX: maxSeatAbsX,
        })
      ) {
        dummy.position.set(x, y + FAN_3D_METRICS.seatOffsetY + 0.16, z);
        dummy.rotation.set(0, rotY, 0);
        // Slightly expand horizontally to form a continuous draped safety sheet across adjacent seats.
        dummy.scale.set(Math.max(1.02, layout.seatScaleX[i] * 1.18), 1, 1.14);
        dummy.updateMatrix();
        decayTarpMesh.setMatrixAt(tarpCount, dummy.matrix);
        decayTarpMesh.setColorAt(tarpCount, decayTarpPalette[Math.abs(Math.floor(x * 0.4 + z * 0.4)) % decayTarpPalette.length]);
        tarpCount++;
      }

      if (
        barrierCount < maxDecayBarriers &&
        isSeatOnClosedBayFrontEdge({
          sec,
          x,
          rowFrac,
          condition,
          maxAbsX: maxSeatAbsX,
        })
      ) {
        dummy.position.set(x, y + FAN_3D_METRICS.seatOffsetY + 0.38, z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(Math.max(1.04, layout.seatScaleX[i] * 1.18), 1, 1);
        dummy.updateMatrix();
        decayBarrierMesh.setMatrixAt(barrierCount, dummy.matrix);
        decayBarrierMesh.setColorAt(
          barrierCount,
          barrierCount % 2 === 0 ? decayBarrierAmberCol : decayBarrierDarkCol
        );
        barrierCount++;
      }
    }

    decayTarpMesh.count = tarpCount;
    decayTarpMesh.visible = tarpCount > 0;
    decayTarpMesh.instanceMatrix.needsUpdate = true;
    if (decayTarpMesh.instanceColor) decayTarpMesh.instanceColor.needsUpdate = true;

    decayBarrierMesh.count = barrierCount;
    decayBarrierMesh.visible = barrierCount > 0;
    decayBarrierMesh.instanceMatrix.needsUpdate = true;
    if (decayBarrierMesh.instanceColor) decayBarrierMesh.instanceColor.needsUpdate = true;
  };

  // Physical stadium chairs always belong to the host venue — the guest section's
  // plastic seats NEVER adopt the visiting team's color (only travelling fans' jerseys,
  // scarves, flags, and banners carry the guest club's colors).
  const applySeatColorsInPlace = (
    primaryHex: string,
    secondaryHex: string,
    pattern: StadiumSeatPattern = currentSeatPattern
  ) => {
    currentSeatPrimaryHex = primaryHex;
    currentSeatSecondaryHex = secondaryHex;
    currentSeatPattern = normalizeStadiumSeatPattern(pattern);

    const resolvedPri = safeHex(primaryHex, bannerTheme.primary);
    const resolvedSec = safeHex(secondaryHex, bannerTheme.secondary);
    const highlightSeatedAway =
      !awaySectionAlwaysStanding &&
      fanAllocPolicy.awaySectionAllowed &&
      !config.worldCupMode?.active;
    const awaySeatColA = new THREE.Color('#64748B');
    const awaySeatColB = new THREE.Color('#475569');
    const highlightSeatedUltras =
      !currentUltrasStanding &&
      fanAllocPolicy.ultrasAllocationAllowed &&
      !config.worldCupMode?.active;

    if (currentSeatPattern === 'confetti') {
      for (let i = 0; i < layout.count; i++) {
        const sec = layout.section[i] as CrowdSection;
        if (highlightSeatedAway && sec === CrowdSection.AwayEnd) {
          seatMesh.setColorAt(i, layout.seatBlock[i] === 1 ? awaySeatColB : awaySeatColA);
          continue;
        }
        const idx = resolveSeatPatternToneIndex(
          'confetti',
          sec,
          layout.seatBlock[i],
          layout.rowFrac[i],
          layout.x[i],
          layout.z[i],
          i
        );
        seatMesh.setColorAt(i, confettiSeatColors[idx]);
      }
      applyDecayWeatheringPass();
      if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
      return;
    }

    if (currentSeatPattern === 'pixelated') {
      const pixelHexes = buildPixelatedClubPalette(resolvedPri, resolvedSec);
      for (let p = 0; p < pixelClubSeatColors.length; p++) {
        pixelClubSeatColors[p].set(pixelHexes[p] || resolvedPri);
      }
      for (let i = 0; i < layout.count; i++) {
        const sec = layout.section[i] as CrowdSection;
        if (highlightSeatedAway && sec === CrowdSection.AwayEnd) {
          seatMesh.setColorAt(i, layout.seatBlock[i] === 1 ? awaySeatColB : awaySeatColA);
          continue;
        }
        const idx = resolveSeatPatternToneIndex(
          'pixelated',
          sec,
          layout.seatBlock[i],
          layout.rowFrac[i],
          layout.x[i],
          layout.z[i],
          i
        );
        seatMesh.setColorAt(i, pixelClubSeatColors[idx % pixelClubSeatColors.length]);
      }
      applyDecayWeatheringPass();
      if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
      return;
    }

    primarySeatCol.set(weatherUsm98Pigment(resolvedPri, 0.56, 0.14));
    secondarySeatCol.set(weatherUsm98Pigment(resolvedSec, 0.48, 0.12));
    const secLuma =
      secondarySeatCol.r * 0.299 + secondarySeatCol.g * 0.587 + secondarySeatCol.b * 0.114;
    seatBaseColor.copy(primarySeatCol).lerp(seatShadeRef, 0.16);
    const seatColorDist = Math.hypot(
      primarySeatCol.r - secondarySeatCol.r,
      primarySeatCol.g - secondarySeatCol.g,
      primarySeatCol.b - secondarySeatCol.b
    );
    if (secLuma < 0.8 && seatColorDist > 0.25) {
      seatAltBlockColor.copy(secondarySeatCol).lerp(seatShadeRef, 0.22);
    } else {
      seatAltBlockColor.copy(primarySeatCol).lerp(seatShadeRef, 0.3);
    }
    seatCurvaAccentColor
      .copy(primarySeatCol)
      .lerp(seatShadeRef, highlightSeatedUltras ? 0.42 : 0.08);

    for (let i = 0; i < layout.count; i++) {
      const sec = layout.section[i] as CrowdSection;
      if (highlightSeatedAway && sec === CrowdSection.AwayEnd) {
        seatMesh.setColorAt(i, layout.seatBlock[i] === 1 ? awaySeatColB : awaySeatColA);
      } else if (highlightSeatedUltras && layout.inHomeStandingTerrace[i] === 1) {
        seatMesh.setColorAt(i, seatCurvaAccentColor);
      } else if (sec === CrowdSection.HomeCurva) {
        seatMesh.setColorAt(i, layout.seatBlock[i] === 1 ? seatBaseColor : seatCurvaAccentColor);
      } else {
        seatMesh.setColorAt(i, layout.seatBlock[i] === 1 ? seatAltBlockColor : seatBaseColor);
      }
    }
    applyDecayWeatheringPass();
    if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
  };

  const isBaseSeatOnStandingTerrace = (seatIdx: number, ultrasStanding: boolean): boolean => {
    const sec = layout.section[seatIdx] as CrowdSection;
    const effectiveMap: StadiumSectionSeatingMap =
      currentSectionSeating.home_end === (ultrasStanding ? 'standing' : 'seated')
        ? currentSectionSeating
        : { ...currentSectionSeating, home_end: ultrasStanding ? 'standing' : 'seated' };
    return isSeatOnAnyStandingSection(
      sec,
      seatStandSections[seatIdx],
      layout.inHomeStandingTerrace[seatIdx] === 1,
      effectiveMap,
      awaySectionAlwaysStanding
    );
  };

  const applySeatMatricesForStanding = (ultrasStanding: boolean) => {
    currentUltrasStanding = Boolean(ultrasStanding);
    currentSectionSeating = {
      ...currentSectionSeating,
      home_end: currentUltrasStanding ? 'standing' : 'seated',
    };
    ultrasStandingGroup.visible = currentUltrasStanding && dims.hasHomeEndStand;
    ultrasSeatedFrameGroup.visible =
      !currentUltrasStanding &&
      dims.hasHomeEndStand &&
      fanAllocPolicy.ultrasAllocationAllowed &&
      !config.worldCupMode?.active;
    const policyRails = (policyGroups.ultras.userData as Record<string, unknown>).policyUltrasRails as
      | THREE.Group
      | undefined;
    if (policyRails) {
      policyRails.visible = !currentUltrasStanding;
    }
    const decayProfile = computeStadiumDecayProfile(currentStadiumCondition);
    let stepIdx = 0;
    let railIdx = 0;
    let postIdx = 0;
    const stepCap = terraceStepMesh.instanceMatrix.count;
    const railCap = terraceRailMesh.instanceMatrix.count;
    const postCap = terracePostMesh.instanceMatrix.count;
    for (let i = 0; i < layout.count; i++) {
      const sec = layout.section[i] as CrowdSection;
      const hiddenByStanding = isBaseSeatOnStandingTerrace(i, currentUltrasStanding);
      const hiddenByDecay =
        !hiddenByStanding &&
        decayProfile.isDecayed &&
        !isSeatInClosedDecayBay({
          sec,
          x: layout.x[i],
          rowFrac: layout.rowFrac[i],
          isWing: layout.isWing[i],
          condition: currentStadiumCondition,
          maxAbsX: maxSeatAbsX,
        }) &&
        isSeatMissingDueToDecay({
          index: i,
          sec,
          x: layout.x[i],
          z: layout.z[i],
          rowFrac: layout.rowFrac[i],
          condition: currentStadiumCondition,
        });
      if (hiddenByStanding || hiddenByDecay) {
        dummy.position.set(layout.x[i], layout.y[i] + FAN_3D_METRICS.seatOffsetY, layout.z[i]);
        dummy.rotation.set(0, layout.rotY[i], 0);
        dummy.scale.set(0, 0, 0);
      } else {
        dummy.position.set(layout.x[i], layout.y[i] + FAN_3D_METRICS.seatOffsetY, layout.z[i]);
        dummy.rotation.set(0, layout.rotY[i], 0);
        dummy.scale.set(layout.seatScaleX[i], 1, 1);
      }
      dummy.updateMatrix();
      seatMesh.setMatrixAt(i, dummy.matrix);

      // Render raw concrete terrace risers + steel crush barriers for standing seats
      // outside the dedicated Home Curva slab (which already draws its own solid concrete deck).
      const needsGenericTerraceMesh =
        hiddenByStanding &&
        !(currentUltrasStanding && layout.inHomeStandingTerrace[i] === 1) &&
        !(awaySectionAlwaysStanding && sec === CrowdSection.AwayEnd);
      if (needsGenericTerraceMesh) {
        const sx = layout.x[i];
        const sy = layout.y[i];
        const sz = layout.z[i];
        const rotY = layout.rotY[i];
        const rowBand = Math.round(layout.rowFrac[i] * 14);
        if (stepIdx < stepCap) {
          dummy.position.set(sx, sy + 0.03, sz);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(Math.max(1.0, layout.seatScaleX[i] * 1.08), 1, 1);
          dummy.updateMatrix();
          terraceStepMesh.setMatrixAt(stepIdx, dummy.matrix);
          terraceStepMesh.setColorAt(
            stepIdx,
            rowBand % 2 === 0 ? terraceConcreteLightCol : terraceConcreteDarkCol
          );
          stepIdx++;
        }
        // Place galvanized steel crush-barrier rails every ~2 rows for authentic terrace rhythm
        if (rowBand % 2 === 1 && railIdx < railCap) {
          const sinR = Math.sin(rotY);
          const cosR = Math.cos(rotY);
          const fwdOff = 0.22;
          const rx = sx + sinR * fwdOff;
          const rz = sz + cosR * fwdOff;
          dummy.position.set(rx, sy + 0.31, rz);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(Math.max(0.95, layout.seatScaleX[i] * 1.06), 1, 1);
          dummy.updateMatrix();
          terraceRailMesh.setMatrixAt(railIdx, dummy.matrix);
          railIdx++;

          if (i % 2 === 0 && postIdx < postCap) {
            dummy.position.set(rx, sy + 0.16, rz);
            dummy.rotation.set(0, rotY, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            terracePostMesh.setMatrixAt(postIdx, dummy.matrix);
            postIdx++;
          }
        }
      }
    }
    seatMesh.instanceMatrix.needsUpdate = true;

    terraceStepMesh.count = stepIdx;
    terraceStepMesh.visible = stepIdx > 0;
    terraceStepMesh.instanceMatrix.needsUpdate = true;
    if (terraceStepMesh.instanceColor) terraceStepMesh.instanceColor.needsUpdate = true;

    terraceRailMesh.count = railIdx;
    terraceRailMesh.visible = railIdx > 0;
    terraceRailMesh.instanceMatrix.needsUpdate = true;

    terracePostMesh.count = postIdx;
    terracePostMesh.visible = postIdx > 0;
    terracePostMesh.instanceMatrix.needsUpdate = true;
  };

  for (let i = 0; i < layout.count; i++) {
    fanHeadMesh.setColorAt(i, skinColors[layout.skinIndex[i] % skinColors.length]);
  }
  dummy.position.set(0, 0, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let e = 0; e < standingExtra.count; e++) {
    const mIdx = homeExtraOffset + e;
    fanHeadMesh.setColorAt(mIdx, skinColors[standingExtra.skinIndex[e] % skinColors.length]);
    fanTorsoMesh.setMatrixAt(mIdx, dummy.matrix);
    fanHeadMesh.setMatrixAt(mIdx, dummy.matrix);
    const sLocal = standingExtra.seatToScarf[e];
    if (sLocal >= 0) {
      scarfMesh.setMatrixAt(layout.scarfCount + sLocal, dummy.matrix);
    }
  }
  for (let ae = 0; ae < awayStandingExtra.count; ae++) {
    const mIdx = awayExtraOffset + ae;
    fanHeadMesh.setColorAt(mIdx, skinColors[awayStandingExtra.skinIndex[ae] % skinColors.length]);
    fanTorsoMesh.setMatrixAt(mIdx, dummy.matrix);
    fanHeadMesh.setMatrixAt(mIdx, dummy.matrix);
    const sLocal = awayStandingExtra.seatToScarf[ae];
    if (sLocal >= 0) {
      scarfMesh.setMatrixAt(awayScarfOffset + sLocal, dummy.matrix);
    }
  }
  if (fanHeadMesh.instanceColor) fanHeadMesh.instanceColor.needsUpdate = true;
  applySeatMatricesForStanding(currentUltrasStanding);
  applySeatColorsInPlace(currentSeatPrimaryHex, currentSeatSecondaryHex, currentSeatPattern);
  applyDecayOverlays(currentStadiumCondition);

  const applyStadiumPolicyVisuals = (
    policy: string,
    rareEvent?: ActiveRareStadiumEvent | null,
    nonMatchdayEvent?: 'concert_tour' | 'international_showcase' | 'esports_festival' | null
  ) => {
    const normalized =
      policy === 'ultras' || policy === 'family' || policy === 'commercial' ? policy : 'balanced';
    const isBan = rareEvent?.type === 'stadium_ban';
    const isStrike = rareEvent?.type === 'ultra_strike';
    const isNonMatchday = Boolean(nonMatchdayEvent);
    policyGroups.ultras.visible = !isNonMatchday && !isBan && !isStrike && normalized === 'ultras';
    policyGroups.balanced.visible = !isNonMatchday && !isBan && normalized === 'balanced';
    policyGroups.family.visible = !isNonMatchday && !isBan && normalized === 'family';
    policyGroups.commercial.visible = !isNonMatchday && !isBan && normalized === 'commercial';

    const targetBannerTex = getRareCurvaBannerTex(rareEvent);
    for (let b = 0; b < curvaBannerMaterials.length; b++) {
      if (curvaBannerMaterials[b].map !== targetBannerTex) {
        curvaBannerMaterials[b].map = targetBannerTex;
        curvaBannerMaterials[b].needsUpdate = true;
      }
    }
    const showCapoDrums = !isNonMatchday && !isBan && !isStrike;
    for (let d = 0; d < capoDrumMeshes.length; d++) {
      capoDrumMeshes[d].visible = showCapoDrums;
    }
  };
  applyStadiumPolicyVisuals(config.stadiumPolicy || 'balanced', null);

  // =========================================================================
  // WRAPAROUND 3D PERIMETER RAILING BANNERS ("Zaunfahnen" / club flags)
  // Full-stadium draping in terrace cultures; clean corporate ends in US/CAN/UK/AUS.
  // Scales dynamically by tier, attendance/fillRatio, policy, derby, and club size.
  // =========================================================================
  const perimeterRailBannerGroup = new THREE.Group();
  perimeterRailBannerGroup.name = 'perimeterRailBannerGroup';
  const perimeterRailBannerEntries: Array<{ slotId: string; mesh: THREE.Mesh }> = [];
  const perimeterRailBannerMaterials: THREE.MeshBasicMaterial[] = [];

  const createPerimeterRailBannerTexture = (
    pattern: PerimeterBannerPattern,
    colorVariant: 0 | 1 | 2
  ): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const pri = bannerTheme.primary;
      const sec = bannerTheme.secondary;
      const dark = '#111827';
      const bg = colorVariant === 0 ? pri : colorVariant === 1 ? sec : dark;
      const fg = colorVariant === 0 ? sec : colorVariant === 1 ? pri : pri;
      const trim = colorVariant === 2 ? sec : '#F8FAFC';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 64);

      if (pattern === 'h_band') {
        ctx.fillStyle = fg;
        ctx.fillRect(0, 18, 256, 28);
        ctx.fillStyle = trim;
        ctx.fillRect(0, 15, 256, 3);
        ctx.fillRect(0, 46, 256, 3);
      } else if (pattern === 'tri_stripe') {
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, 256, 21);
        ctx.fillRect(0, 43, 256, 21);
        ctx.fillStyle = trim;
        ctx.fillRect(0, 21, 256, 2);
        ctx.fillRect(0, 41, 256, 2);
      } else if (pattern === 'bordered_cloth') {
        ctx.strokeStyle = fg;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, 248, 56);
        ctx.fillStyle = trim;
        ctx.fillRect(22, 24, 212, 16);
        ctx.fillStyle = bg;
        ctx.fillRect(30, 28, 196, 8);
      } else {
        // vertical_bars
        for (let x = 0; x < 256; x += 32) {
          ctx.fillStyle = (x / 32) % 2 === 0 ? bg : fg;
          ctx.fillRect(x, 0, 32, 64);
        }
        ctx.fillStyle = bg;
        ctx.fillRect(72, 18, 112, 28);
        ctx.strokeStyle = trim;
        ctx.lineWidth = 3;
        ctx.strokeRect(72, 18, 112, 28);
      }

      // Subtle hanging fabric pleat shading & top rail grommet line
      const grad = ctx.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, 'rgba(0,0,0,0.22)');
      grad.addColorStop(0.18, 'rgba(255,255,255,0.08)');
      grad.addColorStop(0.85, 'rgba(0,0,0,0.06)');
      grad.addColorStop(1, 'rgba(0,0,0,0.26)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 64);

      // Subtle dark vertical cloth crease hints
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(62, 0, 3, 64);
      ctx.fillRect(128, 0, 3, 64);
      ctx.fillRect(192, 0, 3, 64);

      // Crisp short club monogram stamp on center
      const tag = getShortCurvaName(config.club.name).slice(0, 8);
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(tag, 128, 33);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(tag, 128, 33);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  const railBannerMatMap = new Map<string, THREE.MeshBasicMaterial>();
  const getRailBannerMat = (slot: PerimeterBannerSlot): THREE.MeshBasicMaterial => {
    const key = `${slot.pattern}:${slot.colorVariant}`;
    const cached = railBannerMatMap.get(key);
    if (cached) return cached;
    const tex = trackTex(createPerimeterRailBannerTexture(slot.pattern, slot.colorVariant));
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      })
    );
    railBannerMatMap.set(key, mat);
    perimeterRailBannerMaterials.push(mat);
    return mat;
  };

  // Pre-build maximum possible slots for this stadium's country/tier/shape; runtime toggles visibility only!
  const maxBannerPlan = computePerimeterBannerLayout({
    country: config.club.country,
    tier: config.club.tier,
    capacity: config.capacity ?? config.club.stadium,
    fillRatio: 1.0,
    curvaCategory: 'standard',
    stadiumPolicy: 'ultras',
    hasUpperRing: dims.hasUpperRing,
    isDerby: true,
    seed: config.club.id ?? config.club.name,
  });

  const ovalLowerBaseY = dims.isSmallOvalVenue ? 0.04 : 0.06;
  const ovalLowerH = dims.isSmallOvalVenue ? 0.42 : 0.56;
  const rectSouthBaseY = 0.04;
  const rectSouthH = 0.44;
  const rectLedBaseY = dims.isAmateurGround ? 0.04 : 0.42;
  const rectLedH = dims.isAmateurGround ? 0.42 : 0.44;
  const upperRailRf = 0.48;
  const evalOvalMaxHLocal = (sinT: number) =>
    dims.standHeight + (dims.southHeight - dims.standHeight) * Math.max(0, sinT) * 0.65;

  for (const slot of maxBannerPlan.banners) {
    const mat = getRailBannerMat(slot);
    let mesh: THREE.Mesh | null = null;

    if (dims.isOvalTrackBowl) {
      // Drape directly OVER the elliptical inner parapet railing (ovalInnerRx/Rz - 0.18, y = 0..0.62)
      const rxBase = dims.ovalInnerRx - (dims.isSmallOvalVenue ? 0.21 : 0.23);
      const rzBase = dims.ovalInnerRz - (dims.isSmallOvalVenue ? 0.21 : 0.23);
      const bandD = dims.standDepth * upperRailRf;
      const rxUpper = dims.ovalInnerRx + bandD - 0.15;
      const rzUpper = dims.ovalInnerRz + bandD - 0.15;
      const rxTop = dims.ovalInnerRx + dims.standDepth + 0.56;
      const rzTop = dims.ovalInnerRz + dims.standDepth + 0.56;
      const h = ovalLowerH * slot.heightScale;

      if (slot.zone === 'home_end_wings' && dims.hasHomeEndStand) {
        const wingAngle = Math.PI + slot.centerFrac * 0.64;
        const halfArc = Math.min(0.085, slot.widthFrac * 0.65);
        mesh = new THREE.Mesh(
          trackGeo(buildOvalArcBannerGeo(rxBase, rzBase, wingAngle - halfArc, wingAngle + halfArc, ovalLowerBaseY, ovalLowerBaseY + h, 8)),
          mat
        );
      } else if (slot.zone === 'north_side' && dims.hasTopStand) {
        const centerAngle = -Math.PI * 0.5 + slot.centerFrac * (Math.PI * 0.34);
        const halfArc = Math.min(0.10, slot.widthFrac * 0.72);
        mesh = new THREE.Mesh(
          trackGeo(buildOvalArcBannerGeo(rxBase, rzBase, centerAngle - halfArc, centerAngle + halfArc, ovalLowerBaseY, ovalLowerBaseY + h, 8)),
          mat
        );
      } else if (slot.zone === 'south_side' && dims.hasBottomStand) {
        const centerAngle = Math.PI * 0.5 - slot.centerFrac * (Math.PI * 0.35);
        const halfArc = Math.min(0.10, slot.widthFrac * 0.72);
        mesh = new THREE.Mesh(
          trackGeo(buildOvalArcBannerGeo(rxBase, rzBase, centerAngle - halfArc, centerAngle + halfArc, ovalLowerBaseY, ovalLowerBaseY + h, 8)),
          mat
        );
      } else if (slot.zone === 'upper_north' && dims.hasTopStand && dims.hasUpperRing) {
        const centerAngle = -Math.PI * 0.5 + slot.centerFrac * (Math.PI * 0.30);
        const halfArc = Math.min(0.11, slot.widthFrac * 0.78);
        mesh = new THREE.Mesh(
          buildOvalSlopedArcBannerGeo(
            rxUpper,
            rzUpper,
            centerAngle - halfArc,
            centerAngle + halfArc,
            (sinT) => deckProfileY(upperRailRf, evalOvalMaxHLocal(sinT)) - 0.18,
            (sinT) => deckProfileY(upperRailRf, evalOvalMaxHLocal(sinT)) + 0.34,
            8
          ),
          mat
        );
      } else if (slot.zone === 'upper_south' && dims.hasBottomStand && dims.hasUpperRing) {
        const centerAngle = Math.PI * 0.5 - slot.centerFrac * (Math.PI * 0.30);
        const halfArc = Math.min(0.11, slot.widthFrac * 0.78);
        mesh = new THREE.Mesh(
          buildOvalSlopedArcBannerGeo(
            rxUpper,
            rzUpper,
            centerAngle - halfArc,
            centerAngle + halfArc,
            (sinT) => deckProfileY(upperRailRf, evalOvalMaxHLocal(sinT)) - 0.18,
            (sinT) => deckProfileY(upperRailRf, evalOvalMaxHLocal(sinT)) + 0.34,
            8
          ),
          mat
        );
      } else if (slot.zone === 'upper_home' && dims.hasHomeEndStand && dims.hasUpperRing) {
        const centerAngle = Math.PI + slot.centerFrac * 0.28;
        const halfArc = Math.min(0.11, slot.widthFrac * 0.70);
        mesh = new THREE.Mesh(
          buildOvalSlopedArcBannerGeo(
            rxUpper,
            rzUpper,
            centerAngle - halfArc,
            centerAngle + halfArc,
            (sinT) => deckProfileY(upperRailRf, evalOvalMaxHLocal(sinT)) - 0.18,
            (sinT) => deckProfileY(upperRailRf, evalOvalMaxHLocal(sinT)) + 0.34,
            8
          ),
          mat
        );
      } else if (slot.zone === 'top_north' && dims.hasTopStand) {
        const centerAngle = -Math.PI * 0.5 + slot.centerFrac * (Math.PI * 0.30);
        const halfArc = Math.min(0.11, slot.widthFrac * 0.78);
        mesh = new THREE.Mesh(
          buildOvalSlopedArcBannerGeo(
            rxTop,
            rzTop,
            centerAngle - halfArc,
            centerAngle + halfArc,
            (sinT) => evalOvalMaxHLocal(sinT) + 0.08,
            (sinT) => evalOvalMaxHLocal(sinT) + 0.56,
            8
          ),
          mat
        );
      } else if (slot.zone === 'top_south' && dims.hasBottomStand) {
        const centerAngle = Math.PI * 0.5 - slot.centerFrac * (Math.PI * 0.30);
        const halfArc = Math.min(0.11, slot.widthFrac * 0.78);
        mesh = new THREE.Mesh(
          buildOvalSlopedArcBannerGeo(
            rxTop,
            rzTop,
            centerAngle - halfArc,
            centerAngle + halfArc,
            (sinT) => evalOvalMaxHLocal(sinT) + 0.08,
            (sinT) => evalOvalMaxHLocal(sinT) + 0.56,
            8
          ),
          mat
        );
      } else if (slot.zone === 'top_home' && dims.hasHomeEndStand) {
        const centerAngle = Math.PI + slot.centerFrac * 0.30;
        const halfArc = Math.min(0.12, slot.widthFrac * 0.72);
        mesh = new THREE.Mesh(
          buildOvalSlopedArcBannerGeo(
            rxTop,
            rzTop,
            centerAngle - halfArc,
            centerAngle + halfArc,
            (sinT) => evalOvalMaxHLocal(sinT) + 0.08,
            (sinT) => evalOvalMaxHLocal(sinT) + 0.56,
            8
          ),
          mat
        );
      }
    } else {
      // Rectangular stadium geometry (English box, modern arena, German Fußballstadion, lower-tier grounds)
      const sideHalfX = dims.straightHalfX * 0.96;
      const endHalfZ = (dims.isSemiProGround ? dims.straightHalfZ * 0.85 : dims.straightHalfZ) * 0.96;
      const midBandD = (deckProfileDepth(0.46) + deckProfileDepth(0.5)) * 0.5 - 0.14;
      const midBandY = (deckProfileY(0.46, dims.standHeight) + deckProfileY(0.5, dims.standHeight)) * 0.5 + 0.06;
      const southMidBandY = (deckProfileY(0.46, dims.southHeight) + deckProfileY(0.5, dims.southHeight)) * 0.5 + 0.06;
      const topRailD = dims.standDepth + 0.52;

      if (slot.zone === 'home_end_wings' && dims.hasHomeEndStand) {
        const w = Math.max(1.2, endHalfZ * 2 * slot.widthFrac * 0.95);
        const h = rectLedH * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = Math.PI / 2;
        mesh.position.set(-(dims.standInnerX - 0.11), rectLedBaseY + h * 0.5, slot.centerFrac * endHalfZ);
      } else if (slot.zone === 'north_side' && dims.hasTopStand) {
        const w = Math.max(1.8, sideHalfX * 2 * slot.widthFrac * 1.12);
        const h = rectLedH * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = 0;
        mesh.position.set(slot.centerFrac * sideHalfX, rectLedBaseY + h * 0.5, -(dims.standInnerZ - 0.11));
      } else if (slot.zone === 'south_side' && dims.hasBottomStand && !isBombonera) {
        // South stand has no pitchside LED hoarding, so drape directly OVER the 0..0.46 front railing!
        const w = Math.max(1.8, sideHalfX * 2 * slot.widthFrac * 1.12);
        const h = rectSouthH * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = Math.PI;
        mesh.position.set(slot.centerFrac * sideHalfX, rectSouthBaseY + h * 0.5, dims.standInnerZ - 0.12);
      } else if (slot.zone === 'upper_north' && dims.hasTopStand && dims.hasUpperRing) {
        const w = Math.max(2.2, sideHalfX * 2 * slot.widthFrac * 1.18);
        const h = 0.36 * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = 0;
        mesh.position.set(slot.centerFrac * sideHalfX, midBandY, -(dims.standInnerZ + midBandD));
      } else if (slot.zone === 'upper_south' && dims.hasBottomStand && dims.hasUpperRing && !isBombonera) {
        const w = Math.max(2.2, sideHalfX * 2 * slot.widthFrac * 1.18);
        const h = 0.36 * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = Math.PI;
        mesh.position.set(slot.centerFrac * sideHalfX, southMidBandY, dims.standInnerZ + midBandD);
      } else if (slot.zone === 'upper_home' && dims.hasHomeEndStand && dims.hasUpperRing) {
        const w = Math.max(1.8, endHalfZ * 2 * slot.widthFrac * 1.05);
        const h = 0.38 * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = Math.PI / 2;
        mesh.position.set(-(dims.standInnerX + midBandD), midBandY, slot.centerFrac * endHalfZ);
      } else if (slot.zone === 'top_north' && dims.hasTopStand) {
        const w = Math.max(2.2, sideHalfX * 2 * slot.widthFrac * 1.12);
        const h = 0.44 * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = 0;
        mesh.position.set(slot.centerFrac * sideHalfX, dims.standHeight + 0.04 + h * 0.5, -(dims.standInnerZ + topRailD));
      } else if (slot.zone === 'top_south' && dims.hasBottomStand && !isBombonera) {
        const w = Math.max(2.2, sideHalfX * 2 * slot.widthFrac * 1.12);
        const h = 0.44 * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = Math.PI;
        mesh.position.set(slot.centerFrac * sideHalfX, dims.southHeight + 0.04 + h * 0.5, dims.standInnerZ + topRailD);
      } else if (slot.zone === 'top_home' && dims.hasHomeEndStand) {
        const w = Math.max(1.8, endHalfZ * 2 * slot.widthFrac * 1.05);
        const h = 0.46 * slot.heightScale;
        mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
        mesh.rotation.y = Math.PI / 2;
        mesh.position.set(-(dims.standInnerX + topRailD), dims.standHeight + 0.04 + h * 0.5, slot.centerFrac * endHalfZ);
      }
    }

    if (mesh) {
      perimeterRailBannerGroup.add(mesh);
      perimeterRailBannerEntries.push({ slotId: slot.id, mesh });
    }
  }
  scene.add(perimeterRailBannerGroup);

  const applyPerimeterBannerVisibility = (params: {
    fillRatio: number;
    stadiumPolicy: string;
    curvaCategory: ReturnType<typeof resolveClubCurvaScaleProfile>['category'];
    isDerby: boolean;
    rareEvent?: ActiveRareStadiumEvent | null;
    nonMatchdayEvent?: 'concert_tour' | 'international_showcase' | 'esports_festival' | null;
  }) => {
    if (perimeterRailBannerEntries.length === 0) return;
    const plan = computePerimeterBannerLayout({
      country: config.club.country,
      tier: config.club.tier,
      capacity: config.capacity ?? config.club.stadium,
      fillRatio: params.fillRatio,
      curvaCategory: params.curvaCategory,
      stadiumPolicy: params.stadiumPolicy,
      hasUpperRing: dims.hasUpperRing,
      isDerby: params.isDerby,
      isClosedDoors: params.rareEvent?.type === 'stadium_ban',
      isUltraStrike: params.rareEvent?.type === 'ultra_strike',
      isNonMatchday: Boolean(params.nonMatchdayEvent),
      seed: config.club.id ?? config.club.name,
    });
    const activeIds = new Set(plan.banners.map((b) => b.id));
    for (let i = 0; i < perimeterRailBannerEntries.length; i++) {
      const entry = perimeterRailBannerEntries[i];
      entry.mesh.visible = activeIds.has(entry.slotId);
    }
  };
  applyPerimeterBannerVisibility({
    fillRatio: 0.78,
    stadiumPolicy: config.stadiumPolicy || 'balanced',
    curvaCategory: resolveClubCurvaScaleProfile(clubCurvaContext).category,
    isDerby: false,
    rareEvent: null,
    nonMatchdayEvent: null,
  });

  scene.add(seatMesh, fanTorsoMesh, fanHeadMesh, scarfMesh, decayTarpMesh, decayBarrierMesh);

  const totalFanSlots = layout.count + standingExtra.count + awayStandingExtra.count;
  const occupiedFlags = new Uint8Array(totalFanSlots);
  const occupiedIndices = new Int32Array(totalFanSlots);
  const occupiedScarfIndices = new Int32Array(
    layout.scarfCount + standingExtra.scarfCount + awayStandingExtra.scarfCount
  );
  const fanCosRot = new Float32Array(totalFanSlots);
  const fanSinRot = new Float32Array(totalFanSlots);
  for (let i = 0; i < layout.count; i++) {
    fanCosRot[i] = Math.cos(layout.rotY[i]);
    fanSinRot[i] = Math.sin(layout.rotY[i]);
  }
  for (let e = 0; e < standingExtra.count; e++) {
    fanCosRot[homeExtraOffset + e] = Math.cos(standingExtra.rotY[e]);
    fanSinRot[homeExtraOffset + e] = Math.sin(standingExtra.rotY[e]);
  }
  for (let ae = 0; ae < awayStandingExtra.count; ae++) {
    fanCosRot[awayExtraOffset + ae] = Math.cos(awayStandingExtra.rotY[ae]);
    fanSinRot[awayExtraOffset + ae] = Math.sin(awayStandingExtra.rotY[ae]);
  }
  // Zero-allocation per-frame smoothed kinematics cache shared between torso/head and overhead scarf passes
  const cachedHop = new Float32Array(totalFanSlots);
  const cachedSway = new Float32Array(totalFanSlots);
  const cachedLean = new Float32Array(totalFanSlots);
  const cachedSquash = new Float32Array(totalFanSlots);
  cachedSquash.fill(1);
  const cachedScarfLift = new Float32Array(totalFanSlots);
  const cachedScarfTilt = new Float32Array(totalFanSlots);
  const cachedHeadYaw = new Float32Array(totalFanSlots);
  let crowdMotionPrimed = false;
  let lastCrowdTSec = -1;
  let smoothHomeBeatHz = 1.95;
  let smoothAwayBeatHz = 1.95 * 0.94;
  let integratedHomeDrumPhase = 0;
  let integratedAwayDrumPhase = 0;
  let smoothBallDanger = 0;
  let smoothHomeBannerAmp = 0.16;
  const crowdDummy = new THREE.Object3D();
  crowdDummy.rotation.order = 'YXZ';
  let occupiedCount = 0;
  let awayStandingOccupiedCount = 0;
  let occupiedScarfCount = 0;

  const tempColor = new THREE.Color();
  const homePriCol = new THREE.Color(bannerTheme.primary);
  const homeSecCol = new THREE.Color(bannerTheme.secondary);
  const homeTertCol = new THREE.Color(bannerTheme.spectatorTertiary);
  const whiteCol = new THREE.Color(SOFTENED_CROWD_WHITE_HEX);
  const darkCol = new THREE.Color('#27313F');
  const mainStandBlackCol = new THREE.Color(SOFTENED_CROWD_BLACK_HEX);
  const mainStandCharcoalCol = new THREE.Color(SOFTENED_CROWD_CHARCOAL_HEX);
  const neutralCrowdPalette: THREE.Color[] = SOFTENED_CROWD_NEUTRAL_HEX.map(
    (hex) => new THREE.Color(hex)
  );
  const wcGoldCol = new THREE.Color(SOFTENED_CROWD_GOLD_HEX);

  const awayBannerMaterials: THREE.MeshToonMaterial[] = [];
  const awayBannerMeshes: THREE.Mesh[] = [];

  let currentAwayEndFill = 0.65;
  let currentWorldCupActive = Boolean(config.worldCupMode?.active);
  let currentWorldCupFinal = Boolean(config.worldCupMode?.isFinal);
  let currentAwayCurvaProfile: AwayCurvaProfile = computeAwayCurvaProfile({
    hostCountry: config.club.country,
    tier: config.club.tier,
    worldCupActive: Boolean(config.worldCupMode?.active),
    awayEndFill: 0.65,
  });
  let lastCrowdState: StadiumWebGLLiveCrowdState | null = null;

  // =========================================================================
  // 7B. SCALING MATCHDAY SECURITY STEWARDS (ORANGE HI-VIS & BLACK TACTICAL VESTS)
  // Pooled 8-part composite stewards standing on the touchline/track apron facing
  // Home Ultras and Away Ultras. Scales up & down dynamically with league tier,
  // stadium capacity, ultras policy, derby risk, and crowd turnout (zero teardown).
  // =========================================================================
  interface SecurityStewardActor {
    root: THREE.Group;
    bodyGroup: THREE.Group;
    headPivot: THREE.Group;
    vestMesh: THREE.Mesh;
    lowerBandMesh: THREE.Mesh;
    upperBandMesh: THREE.Mesh;
    capMesh: THREE.Mesh;
    phase: number;
    spriteActor: CrewPixelActor;
  }

  const securityGroup = new THREE.Group();
  securityGroup.name = 'ultra-security-cordons';
  scene.add(securityGroup);

  const secTrouserMat = makeToon('#202938');
  const secJacketMat = makeToon('#2F3948');
  const secOrangeVestMat = makeToon('#D47F42');
  const secBlackVestMat = makeToon('#2D3542');
  const secOrangeStripeMat = makeToon('#DEDCD4');
  const secBlackStripeMat = makeToon('#BCC2C7');
  const secCapOrangeMat = makeToon('#2F3948');
  const secCapBlackMat = makeToon('#1E2530');
  const secShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#1E2822',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
  );
  const secSkinMats = SKIN_HEX.map((hex) => makeToon(hex));

  const secShadowGeo = trackGeo(new THREE.CircleGeometry(0.27, 10));
  const secLegGeo = trackGeo(new THREE.BoxGeometry(0.105, 0.38, 0.12));
  const secInnerTorsoGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.40, 0.19));
  const secVestGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.35, 0.22));
  const secLowerBandGeo = trackGeo(new THREE.BoxGeometry(0.375, 0.068, 0.232));
  const secUpperBandGeo = trackGeo(new THREE.BoxGeometry(0.375, 0.05, 0.232));
  const secArmGeo = trackGeo(new THREE.BoxGeometry(0.088, 0.34, 0.095));
  const secHeadGeo = trackGeo(new THREE.SphereGeometry(0.125, 7, 7));
  const secCapCrownGeo = trackGeo(new THREE.CylinderGeometry(0.122, 0.132, 0.062, 8));
  const secCapVisorGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.024, 0.11));

  const createStewardActor = (skinIdx: number): SecurityStewardActor => {
    const root = new THREE.Group();
    root.visible = false;

    const shadow = new THREE.Mesh(secShadowGeo, secShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const legL = new THREE.Mesh(secLegGeo, secTrouserMat);
    legL.position.set(-0.075, 0.19, 0);
    const legR = new THREE.Mesh(secLegGeo, secTrouserMat);
    legR.position.set(0.075, 0.19, 0);

    const innerTorso = new THREE.Mesh(secInnerTorsoGeo, secJacketMat);
    innerTorso.position.set(0, 0.58, 0);

    const vestMesh = new THREE.Mesh(secVestGeo, secOrangeVestMat);
    vestMesh.position.set(0, 0.585, 0);

    const lowerBandMesh = new THREE.Mesh(secLowerBandGeo, secOrangeStripeMat);
    lowerBandMesh.position.set(0, 0.51, 0);

    const upperBandMesh = new THREE.Mesh(secUpperBandGeo, secOrangeStripeMat);
    upperBandMesh.position.set(0, 0.665, 0);

    const armL = new THREE.Mesh(secArmGeo, secJacketMat);
    armL.position.set(-0.215, 0.56, 0.02);
    armL.rotation.z = 0.08;
    const armR = new THREE.Mesh(secArmGeo, secJacketMat);
    armR.position.set(0.215, 0.56, 0.02);
    armR.rotation.z = -0.08;

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.91, 0);
    const headMesh = new THREE.Mesh(secHeadGeo, secSkinMats[skinIdx % secSkinMats.length]);
    const capMesh = new THREE.Mesh(secCapCrownGeo, secCapOrangeMat);
    capMesh.position.set(0, 0.085, 0);
    const visorMesh = new THREE.Mesh(secCapVisorGeo, secCapBlackMat);
    visorMesh.position.set(0, 0.068, 0.1);
    headPivot.add(headMesh, capMesh, visorMesh);

    bodyGroup.add(legL, legR, innerTorso, vestMesh, lowerBandMesh, upperBandMesh, armL, armR, headPivot);
    bodyGroup.visible = false; // replaced visually by holistic softened pixel sprite
    securityGroup.add(root);

    const spriteActor = registerCrewPixelActor({
      x: 0,
      y: 0,
      z: 0,
      facingRad: 0,
      scale: 0.96,
      bobAmp: 0.008,
      bobFreq: 1.4,
      phase: skinIdx * 0.9,
      ownerRoot: root,
      isSteward: true,
      visible: false,
      palette: {
        role: 'steward',
        jerseyHex: '#D47F42',
        shortsHex: '#202938',
        sockHex: '#202938',
        skinHex: SKIN_HEX[skinIdx % SKIN_HEX.length],
        hairHex: RETRO_PLAYER_STYLE.hairPalette[skinIdx % RETRO_PLAYER_STYLE.hairPalette.length],
        trimHex: '#2A3342',
      },
    });

    return {
      root,
      bodyGroup,
      headPivot,
      vestMesh,
      lowerBandMesh,
      upperBandMesh,
      capMesh,
      phase: skinIdx * 0.9,
      spriteActor,
    };
  };

  const homeStewardPool: SecurityStewardActor[] = Array.from(
    { length: MAX_HOME_SECURITY_STEWARDS },
    (_, i) => createStewardActor(i)
  );
  const awayStewardPool: SecurityStewardActor[] = Array.from(
    { length: MAX_AWAY_SECURITY_STEWARDS },
    (_, i) => createStewardActor(i + 2)
  );

  let currentSecurityDeployment: UltraSecurityDeployment = computeUltraSecurityDeployment({
    tier: config.club.tier,
    capacity: config.capacity,
    stadiumPolicy: config.stadiumPolicy,
    worldCupActive: Boolean(config.worldCupMode?.active),
    emptyBowl: true,
    isMatchdayActive: false,
  });

  const applyStewardPool = (
    pool: SecurityStewardActor[],
    slots: ReturnType<typeof computeUltraSecuritySlots>['homeSlots'],
    vests: UltraSecurityDeployment['homeVests']
  ) => {
    for (let i = 0; i < pool.length; i++) {
      const actor = pool[i];
      if (i < slots.length) {
        const slot = slots[i];
        const isBlack = vests[i] === 'black';
        const vestHex = isBlack ? '#353E4B' : '#D47F42';
        actor.root.visible = true;
        actor.root.position.set(slot.x, 0, slot.z);
        actor.root.rotation.set(0, slot.rotY, 0);
        actor.vestMesh.material = isBlack ? secBlackVestMat : secOrangeVestMat;
        actor.lowerBandMesh.material = isBlack ? secBlackStripeMat : secOrangeStripeMat;
        actor.upperBandMesh.material = isBlack ? secBlackStripeMat : secOrangeStripeMat;
        actor.capMesh.material = isBlack ? secCapBlackMat : secCapOrangeMat;
        actor.phase = slot.phase;
        actor.spriteActor.mesh.visible = true;
        actor.spriteActor.mesh.position.set(slot.x, actor.spriteActor.baseY, slot.z);
        actor.spriteActor.facingRad = slot.rotY;
        actor.spriteActor.phase = slot.phase;
        if (actor.spriteActor.palette.jerseyHex !== vestHex) {
          actor.spriteActor.palette.jerseyHex = vestHex;
          actor.spriteActor.lastKey = '';
        }
      } else {
        actor.root.visible = false;
        actor.spriteActor.mesh.visible = false;
      }
    }
  };

  const updateCrowdInPlace = (state: StadiumWebGLLiveCrowdState) => {
    lastCrowdState = state;
    const rareEvt = state.rareStadiumEvent ?? null;
    const rareType = rareEvt?.type ?? null;
    const isLegendMode = rareType === 'club_legend_testimonial';
    const nonMatchdayEvent = state.nonMatchdayEvent ?? null;
    const excludeBehindX =
      typeof state.excludeSeatsBehindX === 'number' && Number.isFinite(state.excludeSeatsBehindX)
        ? state.excludeSeatsBehindX
        : null;
    const nextCond =
      typeof state.stadiumCondition === 'number' && Number.isFinite(state.stadiumCondition)
        ? Math.round(state.stadiumCondition)
        : 100;
    const prevDecay = computeStadiumDecayProfile(currentStadiumCondition);
    const nextDecay = computeStadiumDecayProfile(nextCond);
    if (nextCond !== currentStadiumCondition) {
      currentStadiumCondition = nextCond;
      if (prevDecay.isDecayed || nextDecay.isDecayed) {
        applySeatMatricesForStanding(currentUltrasStanding);
        applySeatColorsInPlace(currentSeatPrimaryHex, currentSeatSecondaryHex, currentSeatPattern);
        applyDecayOverlays(currentStadiumCondition);
      } else if (prevDecay.patinaFactor !== nextDecay.patinaFactor) {
        applySeatColorsInPlace(currentSeatPrimaryHex, currentSeatSecondaryHex, currentSeatPattern);
      }
    }
    applyStadiumPolicyVisuals(state.stadiumPolicy, rareEvt, nonMatchdayEvent);
    applyPerimeterBannerVisibility({
      fillRatio: state.seatProfile.totalRatio,
      stadiumPolicy: state.stadiumPolicy,
      curvaCategory: resolveClubCurvaScaleProfile(clubCurvaContext).category,
      isDerby: Boolean(state.isDerby),
      rareEvent: rareEvt,
      nonMatchdayEvent,
    });

    const isWC = Boolean(state.worldCupMode?.active || config.worldCupMode?.active);
    currentWorldCupActive = isWC;
    currentWorldCupFinal = Boolean(state.worldCupMode?.isFinal || config.worldCupMode?.isFinal);
    currentAwayEndFill = state.seatProfile.awayEndFill;

    // Resolve authentic country, tier, regional proximity, and visiting-club Away Curva profile for this matchday
    const baseAwayCurva = computeAwayCurvaProfile({
      hostCountry: config.club.country,
      homeClub: config.club,
      awayClub: state.awayClub,
      tier: config.club.tier,
      awayStadiumPolicy: state.awayClub?.stadiumPolicy,
      isDerby: state.isDerby,
      worldCupActive: isWC,
      awayEndFill: state.seatProfile.awayEndFill,
    });
    currentAwayCurvaProfile =
      !isWC && (!fanAllocPolicy.awaySectionAllowed || config.awaySectionAllocationPct != null)
        ? {
            ...baseAwayCurva,
            spanFrac: Number(Math.max(0.22, Math.min(1.0, baseAwayCurva.spanFrac * awayAllocGeom.spanMult)).toFixed(2)),
            bannerWidthScale: Number(
              Math.max(0.36, Math.min(1.32, baseAwayCurva.bannerWidthScale * awayAllocGeom.bannerWidthMult)).toFixed(2)
            ),
          }
        : baseAwayCurva;

    // Scale security steward cordons up/down in front of Home Ultras & Away Ultras (hidden on empty-bowl & non-matchday arena shows)
    if (nonMatchdayEvent || state.emptyBowl) {
      applyStewardPool(homeStewardPool, [], []);
      applyStewardPool(awayStewardPool, [], []);
      securityGroup.visible = false;
    } else {
      securityGroup.visible = true;
      const homeCurvaScale = resolveClubCurvaScaleProfile(clubCurvaContext);
      currentSecurityDeployment = computeUltraSecurityDeployment({
        tier: config.club.tier,
        capacity: config.capacity,
        stadiumPolicy: state.stadiumPolicy,
        isDerby: state.isDerby,
        worldCupActive: isWC,
        emptyBowl: state.emptyBowl,
        isMatchdayActive: state.isMatchdayActive,
        rareEventType: rareType,
        homeEndFill: state.seatProfile.homeEndFill,
        awayEndFill: state.seatProfile.awayEndFill,
        homeCurvaScaleMult: homeCurvaScale.spanMult,
        awayCurvaScaleMult: currentAwayCurvaProfile.spanFrac,
        awayCurvaCulture: currentAwayCurvaProfile.culture,
      });
      const activeUltrasProfile = computeUltrasSectionTierScale(
        config.club.tier,
        isWC,
        state.stadiumPolicy,
        clubCurvaContext
      );
      const { homeSlots, awaySlots } = computeUltraSecuritySlots(
        dims,
        activeUltrasProfile,
        currentSecurityDeployment.homeCount,
        currentSecurityDeployment.awayCount,
        isWC,
        awayFp
      );
      applyStewardPool(homeStewardPool, homeSlots, currentSecurityDeployment.homeVests);
      applyStewardPool(awayStewardPool, awaySlots, currentSecurityDeployment.awayVests);
    }

    const resolvedAwayHex = safeHex(state.opponentColor, '#DC2626');
    const awayPriCol = new THREE.Color(resolvedAwayHex);
    const awayTintCol = awayPriCol.clone().lerp(whiteCol, 0.22);
    const awayDeepCol = awayPriCol.clone().lerp(darkCol, 0.24);
    const isNeutralClubFinal = !isWC && currentWorldCupFinal;
    const showAwaySectionIdentity = !nonMatchdayEvent && !state.emptyBowl && rareType !== 'stadium_ban' && !isWC;
    const showAwayBanners =
      showAwaySectionIdentity &&
      (isNeutralClubFinal || (currentAwayCurvaProfile.showFrontBanners && currentAwayEndFill >= 0.02));
    for (let b = 0; b < awayBannerMeshes.length; b++) {
      if (awayBannerMeshes.length === 1) {
        awayBannerMeshes[b].visible = showAwayBanners;
        awayBannerMeshes[b].scale.set(isNeutralClubFinal ? 1.0 : currentAwayCurvaProfile.bannerWidthScale, 1, 1);
      } else {
        awayBannerMeshes[b].visible =
          showAwayBanners && (isNeutralClubFinal || b === 0 || currentAwayCurvaProfile.bannerWidthScale >= 0.66);
      }
    }
    const spreadSeed = state.matchdaySpreadSeed ?? 0;

    // Non-matchday event crowd palettes (no home/away football club ultra split)
    const eventPalette: THREE.Color[] | null =
      nonMatchdayEvent === 'concert_tour'
        ? [
            new THREE.Color('#1E293B'),
            new THREE.Color('#334155'),
            new THREE.Color('#F8FAFC'),
            new THREE.Color('#EC4899'),
            new THREE.Color('#38BDF8'),
            new THREE.Color('#A855F7'),
            new THREE.Color('#FACC15'),
            new THREE.Color('#475569'),
          ]
        : nonMatchdayEvent === 'esports_festival'
        ? [
            new THREE.Color('#0F172A'),
            new THREE.Color('#1E293B'),
            new THREE.Color('#0891B2'),
            new THREE.Color('#C026D3'),
            new THREE.Color('#38BDF8'),
            new THREE.Color('#E2E8F0'),
          ]
        : nonMatchdayEvent === 'international_showcase'
        ? [
            new THREE.Color('#1D4ED8'),
            new THREE.Color('#DC2626'),
            new THREE.Color('#F8FAFC'),
            new THREE.Color('#FACC15'),
            new THREE.Color('#0F172A'),
            new THREE.Color('#475569'),
          ]
        : null;

    occupiedCount = 0;
    awayStandingOccupiedCount = 0;
    occupiedScarfCount = 0;
    const standingCurvaMetrics = computeStandingFanMetrics(CrowdSection.HomeCurva, true);

    const activeDecayProfile = computeStadiumDecayProfile(currentStadiumCondition);
    for (let i = 0; i < layout.count; i++) {
      const blockedByStage = excludeBehindX !== null && layout.x[i] < excludeBehindX;
      const blockedByDecay =
        activeDecayProfile.isDecayed &&
        (isSeatInClosedDecayBay({
          sec: layout.section[i] as CrowdSection,
          x: layout.x[i],
          rowFrac: layout.rowFrac[i],
          isWing: layout.isWing[i],
          condition: currentStadiumCondition,
          maxAbsX: maxSeatAbsX,
        }) ||
          isSeatMissingDueToDecay({
            index: i,
            sec: layout.section[i] as CrowdSection,
            x: layout.x[i],
            z: layout.z[i],
            rowFrac: layout.rowFrac[i],
            condition: currentStadiumCondition,
          }));
      const occ =
        !blockedByStage &&
        !blockedByDecay &&
        isSeatOccupied(
          layout,
          i,
          state.seatProfile,
          state.stadiumPolicy,
          state.emptyBowl,
          spreadSeed,
          isWC,
          rareType,
          currentAwayCurvaProfile,
          isNeutralClubFinal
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

      // Assign vibrant supporter jersey colors per section (50/50 bowl split on World Cup & Neutral Club Finals)
      if (eventPalette) {
        tempColor.copy(eventPalette[(i * 7 + bucket * 3) % eventPalette.length]);
      } else if (isWC) {
        const isAwayNationSide = isWorldCupAwayHalfSeat(layout.x[i], sec);
        if (isAwayNationSide) {
          if (bucket === 0) tempColor.copy(awayPriCol);
          else if (bucket === 1) tempColor.copy(awayTintCol);
          else if (bucket === 2) tempColor.copy(i % 7 === 0 ? wcGoldCol : whiteCol);
          else tempColor.copy(awayPriCol);
        } else {
          if (bucket === 0) tempColor.copy(homePriCol);
          else if (bucket === 1) tempColor.copy(homeSecCol);
          else if (bucket === 2) tempColor.copy(i % 7 === 0 ? wcGoldCol : whiteCol);
          else tempColor.copy(homePriCol);
        }
      } else if (isNeutralClubFinal) {
        const isAwayFinalistHalf = isWorldCupAwayHalfSeat(layout.x[i], sec);
        if (isAwayFinalistHalf) {
          if (bucket === 0) tempColor.copy(awayPriCol);
          else if (bucket === 1) tempColor.copy(awayTintCol);
          else if (bucket === 2) tempColor.copy(awayDeepCol);
          else tempColor.copy(i % 6 === 0 ? whiteCol : awayPriCol);
        } else {
          if (bucket === 0) tempColor.copy(homePriCol);
          else if (bucket === 1) tempColor.copy(homeSecCol);
          else if (bucket === 2) tempColor.copy(homeTertCol);
          else tempColor.copy(i % 6 === 0 ? whiteCol : homePriCol);
        }
      } else if (sec === CrowdSection.AwayEnd) {
        if (bucket === 0) tempColor.copy(awayPriCol);
        else if (bucket === 1) tempColor.copy(awayTintCol);
        else if (bucket === 2) tempColor.copy(awayDeepCol);
        else tempColor.copy(i % 8 === 0 ? whiteCol : awayPriCol);
      } else if (
        isBiggerSuperClubAwayOpen &&
        fanAllocPolicy.awaySectionAllowed &&
        sec === CrowdSection.CornerAway &&
        hashDeterministic(i * 19.7 + 3.1) < 0.16 * currentAwayEndFill
      ) {
        // Bigger super clubs have no glass cage; visiting fans naturally disperse with slight overage
        if (bucket === 0) tempColor.copy(awayPriCol);
        else if (bucket === 1) tempColor.copy(awayTintCol);
        else tempColor.copy(awayDeepCol);
      } else if (sec === CrowdSection.HomeCurva) {
        if (isLegendMode && i % 4 === 0) tempColor.copy(wcGoldCol);
        else {
          const seatMix = ((i * 73 + bucket * 29) % 100 + 100) % 100;
          if (seatMix < 52) tempColor.copy(homePriCol);
          else if (seatMix < 76) tempColor.copy(homeSecCol);
          else if (seatMix < 88) tempColor.copy(homeTertCol);
          else tempColor.copy(seatMix % 2 === 0 ? mainStandBlackCol : mainStandCharcoalCol);
        }
      } else if (sec === CrowdSection.NorthMain) {
        // Main Stand: strictly home team colors and some black
        if (isLegendMode && i % 5 === 0) tempColor.copy(wcGoldCol);
        else {
          const seatMix = ((i * 61 + bucket * 31) % 100 + 100) % 100;
          if (seatMix < 46) tempColor.copy(homePriCol);
          else if (seatMix < 72) tempColor.copy(homeSecCol);
          else if (seatMix < 80) tempColor.copy(homeTertCol);
          else tempColor.copy(seatMix % 3 === 0 ? mainStandCharcoalCol : mainStandBlackCol);
        }
      } else {
        // Other home stands (SouthMain, corners): home-leaning (~54%) blended with realistic neutral spectator attire (~46%)
        if (isLegendMode && i % 5 === 0) tempColor.copy(wcGoldCol);
        else {
          const seatMix = ((i * 89 + bucket * 37) % 100 + 100) % 100;
          if (seatMix < 32) tempColor.copy(homePriCol);
          else if (seatMix < 48) tempColor.copy(homeSecCol);
          else if (seatMix < 54) tempColor.copy(homeTertCol);
          else {
            const neutralIdx = ((i * 19 + bucket * 7) % neutralCrowdPalette.length + neutralCrowdPalette.length) % neutralCrowdPalette.length;
            tempColor.copy(neutralCrowdPalette[neutralIdx]);
          }
        }
      }
      fanTorsoMesh.setColorAt(i, tempColor);

      const standMetrics =
        !nonMatchdayEvent &&
        ((sec === CrowdSection.AwayEnd &&
          !isWC &&
          !isNeutralClubFinal &&
          (awaySectionAlwaysStanding || currentAwayCurvaProfile.allowAwayStanding)) ||
          isBaseSeatOnStandingTerrace(i, currentUltrasStanding))
          ? standingCurvaMetrics
          : computeStandingFanMetrics(sec, false);
      dummy.position.set(layout.x[i], layout.y[i] + standMetrics.torsoOffsetY, layout.z[i]);
      dummy.rotation.set(0, layout.rotY[i], 0);
      dummy.scale.set(standMetrics.torsoScaleX, standMetrics.torsoScaleY, 1);
      dummy.updateMatrix();
      fanTorsoMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(layout.x[i], layout.y[i] + standMetrics.headOffsetY, layout.z[i]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fanHeadMesh.setMatrixAt(i, dummy.matrix);

      const sIdx = layout.seatToScarf[i];
      if (sIdx >= 0) {
        if (nonMatchdayEvent) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          scarfMesh.setMatrixAt(sIdx, dummy.matrix);
        } else {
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
                  : awayTintCol
                : bucket % 2 === 0
                ? homePriCol
                : homeSecCol
            );
          } else if (isNeutralClubFinal) {
            const isAwayFinalistHalf = isWorldCupAwayHalfSeat(layout.x[i], sec);
            scarfMesh.setColorAt(
              sIdx,
              isAwayFinalistHalf
                ? bucket % 2 === 0
                  ? awayPriCol
                  : awayTintCol
                : bucket % 2 === 0
                ? homePriCol
                : homeSecCol
            );
          } else if (isLegendMode && sec !== CrowdSection.AwayEnd) {
            // Golden commemorative testimonial scarves woven across the home crowd
            scarfMesh.setColorAt(
              sIdx,
              sIdx % 2 === 0 ? wcGoldCol : bucket % 2 === 0 ? homePriCol : homeSecCol
            );
          } else {
            scarfMesh.setColorAt(
              sIdx,
              sec === CrowdSection.AwayEnd
                ? bucket % 2 === 0
                  ? awayPriCol
                  : awayTintCol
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
    }

    // Extra dense standing-terrace Home Curva supporters (active strictly when ultrasStandingSection is ON)
    for (let e = 0; e < standingExtra.count; e++) {
      const mIdx = homeExtraOffset + e;
      const blockedByStage = excludeBehindX !== null && standingExtra.x[e] < excludeBehindX;
      const occ =
        !blockedByStage &&
        isStandingExtraOccupied(
          layout,
          e,
          state.seatProfile,
          state.stadiumPolicy,
          state.emptyBowl,
          currentUltrasStanding,
          spreadSeed,
          isWC,
          rareType
        );
      occupiedFlags[mIdx] = occ ? 1 : 0;

      if (!occ) {
        dummy.position.set(standingExtra.x[e], standingExtra.y[e], standingExtra.z[e]);
        dummy.rotation.set(0, standingExtra.rotY[e], 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        fanTorsoMesh.setMatrixAt(mIdx, dummy.matrix);
        fanHeadMesh.setMatrixAt(mIdx, dummy.matrix);
        const sLocal = standingExtra.seatToScarf[e];
        if (sLocal >= 0) {
          scarfMesh.setMatrixAt(layout.scarfCount + sLocal, dummy.matrix);
        }
        continue;
      }

      occupiedIndices[occupiedCount++] = mIdx;
      const bucket = standingExtra.colorBucket[e];
      if (eventPalette) {
        tempColor.copy(eventPalette[(e * 5 + bucket * 3) % eventPalette.length]);
      } else if (isWC) {
        if (bucket === 0) tempColor.copy(homePriCol);
        else if (bucket === 1) tempColor.copy(homeSecCol);
        else if (bucket === 2) tempColor.copy(e % 7 === 0 ? wcGoldCol : whiteCol);
        else tempColor.copy(homePriCol);
      } else {
        if (isLegendMode && e % 4 === 0) tempColor.copy(wcGoldCol);
        else {
          const seatMix = ((e * 73 + bucket * 29) % 100 + 100) % 100;
          if (seatMix < 52) tempColor.copy(homePriCol);
          else if (seatMix < 76) tempColor.copy(homeSecCol);
          else if (seatMix < 88) tempColor.copy(homeTertCol);
          else tempColor.copy(seatMix % 2 === 0 ? mainStandBlackCol : mainStandCharcoalCol);
        }
      }
      fanTorsoMesh.setColorAt(mIdx, tempColor);

      // Subtle individual height variance so the packed standing wall looks organic rather than flat
      const hJitter = ((e * 17) % 11 - 5) * 0.005;
      dummy.position.set(
        standingExtra.x[e],
        standingExtra.y[e] + standingCurvaMetrics.torsoOffsetY + hJitter,
        standingExtra.z[e]
      );
      dummy.rotation.set(0, standingExtra.rotY[e], 0);
      dummy.scale.set(standingCurvaMetrics.torsoScaleX, standingCurvaMetrics.torsoScaleY, 1);
      dummy.updateMatrix();
      fanTorsoMesh.setMatrixAt(mIdx, dummy.matrix);

      dummy.position.set(
        standingExtra.x[e],
        standingExtra.y[e] + standingCurvaMetrics.headOffsetY + hJitter,
        standingExtra.z[e]
      );
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fanHeadMesh.setMatrixAt(mIdx, dummy.matrix);

      const sLocal = standingExtra.seatToScarf[e];
      if (sLocal >= 0) {
        const sGlobal = layout.scarfCount + sLocal;
        if (nonMatchdayEvent) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          scarfMesh.setMatrixAt(sGlobal, dummy.matrix);
        } else {
          occupiedScarfIndices[occupiedScarfCount++] = sGlobal;
          if (isWC) {
            scarfMesh.setColorAt(
              sGlobal,
              sGlobal % 5 === 0 ? wcGoldCol : bucket % 2 === 0 ? homePriCol : homeSecCol
            );
          } else if (isLegendMode) {
            scarfMesh.setColorAt(
              sGlobal,
              sGlobal % 2 === 0 ? wcGoldCol : bucket % 2 === 0 ? homePriCol : homeSecCol
            );
          } else {
            scarfMesh.setColorAt(sGlobal, bucket % 2 === 0 ? homePriCol : homeSecCol);
          }
          dummy.position.set(
            standingExtra.x[e],
            standingExtra.y[e] + standingCurvaMetrics.scarfOffsetY + hJitter,
            standingExtra.z[e]
          );
          dummy.rotation.set(0, standingExtra.rotY[e], 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          scarfMesh.setMatrixAt(sGlobal, dummy.matrix);
        }
      }
    }

    // Extra dense standing-terrace Away Curva supporters (active dynamically per country, tier & visiting club)
    for (let ae = 0; ae < awayStandingExtra.count; ae++) {
      const mIdx = awayExtraOffset + ae;
      const blockedByStage =
        Boolean(nonMatchdayEvent) || (excludeBehindX !== null && awayStandingExtra.x[ae] < excludeBehindX);
      const occ =
        !blockedByStage &&
        isAwayStandingExtraOccupied(
          layout,
          ae,
          state.seatProfile,
          state.emptyBowl,
          currentAwayCurvaProfile,
          spreadSeed,
          isWC,
          rareType,
          isNeutralClubFinal
        );
      occupiedFlags[mIdx] = occ ? 1 : 0;

      if (!occ) {
        dummy.position.set(awayStandingExtra.x[ae], awayStandingExtra.y[ae], awayStandingExtra.z[ae]);
        dummy.rotation.set(0, awayStandingExtra.rotY[ae], 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        fanTorsoMesh.setMatrixAt(mIdx, dummy.matrix);
        fanHeadMesh.setMatrixAt(mIdx, dummy.matrix);
        const sLocal = awayStandingExtra.seatToScarf[ae];
        if (sLocal >= 0) {
          scarfMesh.setMatrixAt(awayScarfOffset + sLocal, dummy.matrix);
        }
        continue;
      }

      occupiedIndices[occupiedCount++] = mIdx;
      awayStandingOccupiedCount += 1;
      const bucket = awayStandingExtra.colorBucket[ae];
      if (bucket === 0) tempColor.copy(awayPriCol);
      else if (bucket === 1) tempColor.copy(awayTintCol);
      else if (bucket === 2) tempColor.copy(awayDeepCol);
      else tempColor.copy(ae % 7 === 0 ? whiteCol : awayPriCol);
      fanTorsoMesh.setColorAt(mIdx, tempColor);

      const hJitter = ((ae * 19) % 11 - 5) * 0.005;
      dummy.position.set(
        awayStandingExtra.x[ae],
        awayStandingExtra.y[ae] + standingCurvaMetrics.torsoOffsetY + hJitter,
        awayStandingExtra.z[ae]
      );
      dummy.rotation.set(0, awayStandingExtra.rotY[ae], 0);
      dummy.scale.set(standingCurvaMetrics.torsoScaleX, standingCurvaMetrics.torsoScaleY, 1);
      dummy.updateMatrix();
      fanTorsoMesh.setMatrixAt(mIdx, dummy.matrix);

      dummy.position.set(
        awayStandingExtra.x[ae],
        awayStandingExtra.y[ae] + standingCurvaMetrics.headOffsetY + hJitter,
        awayStandingExtra.z[ae]
      );
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fanHeadMesh.setMatrixAt(mIdx, dummy.matrix);

      const sLocal = awayStandingExtra.seatToScarf[ae];
      if (sLocal >= 0) {
        const sGlobal = awayScarfOffset + sLocal;
        occupiedScarfIndices[occupiedScarfCount++] = sGlobal;
        scarfMesh.setColorAt(sGlobal, bucket % 2 === 0 ? awayPriCol : awayTintCol);
        dummy.position.set(
          awayStandingExtra.x[ae],
          awayStandingExtra.y[ae] + standingCurvaMetrics.scarfOffsetY + hJitter,
          awayStandingExtra.z[ae]
        );
        dummy.rotation.set(0, awayStandingExtra.rotY[ae], 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        scarfMesh.setMatrixAt(sGlobal, dummy.matrix);
      }
    }

    fanTorsoMesh.instanceMatrix.needsUpdate = true;
    fanHeadMesh.instanceMatrix.needsUpdate = true;
    scarfMesh.instanceMatrix.needsUpdate = true;
    if (fanTorsoMesh.instanceColor) fanTorsoMesh.instanceColor.needsUpdate = true;
    if (scarfMesh.instanceColor) scarfMesh.instanceColor.needsUpdate = true;

    // Repaint confetti ribbons for World Cup / Neutral Finals (both finalists + gold), Legend Testimonial, or Home club
    if (confettiMesh) {
      if (isWC || currentWorldCupFinal) {
        for (let i = 0; i < CONFETTI_COUNT; i++) {
          confettiMesh.setColorAt(
            i,
            i % 4 === 0 ? wcGoldCol : i % 4 === 1 ? homePriCol : i % 4 === 2 ? awayPriCol : whiteCol
          );
        }
      } else if (isLegendMode) {
        for (let i = 0; i < CONFETTI_COUNT; i++) {
          confettiMesh.setColorAt(
            i,
            i % 2 === 0 ? wcGoldCol : i % 4 === 1 ? homePriCol : whiteCol
          );
        }
      } else {
        for (let i = 0; i < CONFETTI_COUNT; i++) {
          confettiMesh.setColorAt(
            i,
            i % 3 === 0 ? homePriCol : i % 3 === 1 ? homeSecCol : whiteCol
          );
        }
      }
      if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
    }

    rig.occupiedCount = occupiedCount;
    rig.awayStandingCount = awayStandingOccupiedCount;
    rig.occupiedScarfCount = occupiedScarfCount;
    crowdMotionPrimed = false;
  };

  const fanMotionScratch: InstancedFanMotionSample = {
    jumpY: 0,
    scarfLift: 0,
    scarfTilt: 0,
    bodySway: 0,
    pitchLean: 0,
    squashY: 1,
    headYaw: 0,
  };
  const crowdHomeChantScratch: UltraChantPhaseState = {
    routine: 'bounce',
    bounceWeight: 1,
    swayWeight: 0,
    scarfWeight: 0,
    callResponseWeight: 0,
    drumBeatPulse: 0,
    drumPhase: 0,
  };
  const crowdAwayChantScratch: UltraChantPhaseState = {
    routine: 'bounce',
    bounceWeight: 1,
    swayWeight: 0,
    scarfWeight: 0,
    callResponseWeight: 0,
    drumBeatPulse: 0,
    drumPhase: 0,
  };
  const standingMetricsConst = computeStandingFanMetrics(CrowdSection.HomeCurva, true);
  const seatedMetricsConst = computeStandingFanMetrics(CrowdSection.NorthMain, false);

  const animateCrowdFrame = (
    tSec: number,
    isLive: boolean,
    isGoal: boolean,
    isUltrasPolicy: boolean,
    goalSide?: GoalCelebrationSide,
    ballState?: { x: number; z: number; active: boolean },
    fanCultureInvestment?: FanCultureInvestmentLevel
  ) => {
    if (occupiedCount === 0) return;

    const rawDt = lastCrowdTSec >= 0 ? tSec - lastCrowdTSec : 0.016;
    const dt = rawDt > 0.0005 && rawDt < 0.25 ? rawDt : 0.016;
    lastCrowdTSec = tSec;

    const cultureProfile = getFanCultureInvestmentProfile(fanCultureInvestment);
    const effectiveGoalSide: GoalCelebrationSide = isGoal
      ? goalSide === undefined
        ? 'home'
        : goalSide
      : null;

    const ballActive = Boolean(ballState?.active);
    const ballX = ballState?.x ?? 0;
    const ballZ = ballState?.z ?? 0;
    const rawBallDanger =
      ballActive && isLive
        ? Math.max(0, Math.min(1, (Math.abs(ballX) / Math.max(1, dims.pitchHalfX) - 0.36) / 0.54))
        : 0;

    const awayChantIntensity = currentAwayCurvaProfile.ultraChantIntensity;
    const homeCelebrating = effectiveGoalSide === 'home';
    const awayCelebrating = effectiveGoalSide === 'away';

    // Continuous beat-frequency smoothing & phase integration so idle <-> live <-> goal
    // transitions smoothly accelerate/decelerate the drumline with ZERO phase snaps
    const targetHomeHz = homeCelebrating ? 2.85 : isLive ? 2.35 : 1.95;
    const targetAwayHz = (awayCelebrating ? 2.85 : isLive ? 2.35 : 1.95) * 0.94;
    if (!crowdMotionPrimed) {
      smoothHomeBeatHz = targetHomeHz;
      smoothAwayBeatHz = targetAwayHz;
      integratedHomeDrumPhase = tSec * smoothHomeBeatHz * Math.PI * 2;
      integratedAwayDrumPhase = tSec * smoothAwayBeatHz * Math.PI * 2;
      smoothBallDanger = rawBallDanger;
    } else {
      const hzAlpha = 1 - Math.exp(-dt * 4.5);
      smoothHomeBeatHz += (targetHomeHz - smoothHomeBeatHz) * hzAlpha;
      smoothAwayBeatHz += (targetAwayHz - smoothAwayBeatHz) * hzAlpha;
      integratedHomeDrumPhase += dt * smoothHomeBeatHz * Math.PI * 2;
      integratedAwayDrumPhase += dt * smoothAwayBeatHz * Math.PI * 2;
      smoothBallDanger += (rawBallDanger - smoothBallDanger) * (1 - Math.exp(-dt * 5.5));
    }

    resolveUltraChantPhase(
      tSec,
      isLive,
      homeCelebrating,
      0,
      crowdHomeChantScratch,
      integratedHomeDrumPhase
    );
    resolveUltraChantPhase(
      tSec * 0.94,
      isLive,
      awayCelebrating,
      18.0,
      crowdAwayChantScratch,
      integratedAwayDrumPhase
    );

    // Frame-rate-independent per-fan temporal damping for silky-smooth C-infinity transitions
    const hopAlpha = crowdMotionPrimed ? 1 - Math.exp(-dt * 24) : 1;
    const swayAlpha = crowdMotionPrimed ? 1 - Math.exp(-dt * 14) : 1;
    const leanAlpha = crowdMotionPrimed ? 1 - Math.exp(-dt * 12) : 1;
    const squashAlpha = crowdMotionPrimed ? 1 - Math.exp(-dt * 22) : 1;
    const scarfAlpha = crowdMotionPrimed ? 1 - Math.exp(-dt * 9.5) : 1;
    const headYawAlpha = crowdMotionPrimed ? 1 - Math.exp(-dt * 10) : 1;

    const torsoArr = fanTorsoMesh.instanceMatrix.array as Float32Array;
    const headArr = fanHeadMesh.instanceMatrix.array as Float32Array;
    const scarfArr = scarfMesh.instanceMatrix.array as Float32Array;

    for (let k = 0; k < occupiedCount; k++) {
      const mIdx = occupiedIndices[k];
      const isAwayExtra = mIdx >= awayExtraOffset;
      const isHomeExtra = !isAwayExtra && mIdx >= homeExtraOffset;
      const idx = isAwayExtra
        ? mIdx - awayExtraOffset
        : isHomeExtra
        ? mIdx - homeExtraOffset
        : mIdx;
      const sec = isAwayExtra
        ? CrowdSection.AwayEnd
        : isHomeExtra
        ? CrowdSection.HomeCurva
        : (layout.section[idx] as CrowdSection);
      const bx = isAwayExtra
        ? awayStandingExtra.x[idx]
        : isHomeExtra
        ? standingExtra.x[idx]
        : layout.x[idx];
      const by = isAwayExtra
        ? awayStandingExtra.y[idx]
        : isHomeExtra
        ? standingExtra.y[idx]
        : layout.y[idx];
      const bz = isAwayExtra
        ? awayStandingExtra.z[idx]
        : isHomeExtra
        ? standingExtra.z[idx]
        : layout.z[idx];
      const rot = isAwayExtra
        ? awayStandingExtra.rotY[idx]
        : isHomeExtra
        ? standingExtra.rotY[idx]
        : layout.rotY[idx];
      const bAngle = isAwayExtra
        ? awayStandingExtra.bowlAngle[idx]
        : isHomeExtra
        ? standingExtra.bowlAngle[idx]
        : layout.bowlAngle[idx];
      const ph = isAwayExtra
        ? awayStandingExtra.phase[idx]
        : isHomeExtra
        ? standingExtra.phase[idx]
        : layout.phase[idx];
      const fq = isAwayExtra
        ? awayStandingExtra.freq[idx]
        : isHomeExtra
        ? standingExtra.freq[idx]
        : layout.freq[idx];
      const rf = isAwayExtra
        ? awayStandingExtra.rowFrac[idx]
        : isHomeExtra
        ? standingExtra.rowFrac[idx]
        : layout.rowFrac[idx];

      const isAwayFan = isFanOnAwaySide(sec, bx, currentWorldCupActive, currentWorldCupFinal);
      const motion = evaluateInstancedFanWave(
        bAngle,
        ph,
        fq,
        sec,
        tSec,
        isLive,
        isGoal,
        isUltrasPolicy,
        rf,
        effectiveGoalSide,
        isAwayFan,
        smoothBallDanger,
        awayChantIntensity,
        fanMotionScratch,
        crowdHomeChantScratch,
        crowdAwayChantScratch,
        cultureProfile.mainStandEnergyMult,
        cultureProfile.scarfBalanceMult
      );
      const isStandingFan =
        (sec === CrowdSection.AwayEnd &&
          !currentWorldCupActive &&
          (isAwayExtra || awaySectionAlwaysStanding || currentAwayCurvaProfile.allowAwayStanding)) ||
        isHomeExtra ||
        (!isAwayExtra && isBaseSeatOnStandingTerrace(idx, currentUltrasStanding));
      const standMetrics = isStandingFan ? standingMetricsConst : seatedMetricsConst;
      const targetHop = motion.jumpY * (isStandingFan ? 0.92 * standMetrics.hopMultiplier : 1.08);
      const hJitter = isAwayExtra
        ? (((idx * 19) % 11) - 5) * 0.005
        : isHomeExtra
        ? (((idx * 17) % 11) - 5) * 0.005
        : 0;

      // General seated fans subtly track the live match ball across the pitch with smooth head yaw
      let targetHeadYaw = motion.headYaw;
      if (
        ballActive &&
        isLive &&
        !isGoal &&
        sec !== CrowdSection.HomeCurva &&
        sec !== CrowdSection.AwayEnd
      ) {
        let dYaw = Math.atan2(ballX - bx, ballZ - bz) - rot;
        if (dYaw > Math.PI) dYaw -= Math.PI * 2;
        else if (dYaw < -Math.PI) dYaw += Math.PI * 2;
        const clampedBallYaw = Math.max(-0.38, Math.min(0.38, dYaw));
        targetHeadYaw = clampedBallYaw * 0.68 + motion.headYaw * 0.32;
      }

      // Smoothly damp every channel so routine changes, goal bursts, and ball shifts flow like liquid
      const hop = crowdMotionPrimed
        ? cachedHop[mIdx] + (targetHop - cachedHop[mIdx]) * hopAlpha
        : targetHop;
      const bodySway = crowdMotionPrimed
        ? cachedSway[mIdx] + (motion.bodySway - cachedSway[mIdx]) * swayAlpha
        : motion.bodySway;
      const pitchLean = crowdMotionPrimed
        ? cachedLean[mIdx] + (motion.pitchLean - cachedLean[mIdx]) * leanAlpha
        : motion.pitchLean;
      const squashY = crowdMotionPrimed
        ? cachedSquash[mIdx] + (motion.squashY - cachedSquash[mIdx]) * squashAlpha
        : motion.squashY;
      const scarfLift = crowdMotionPrimed
        ? cachedScarfLift[mIdx] + (motion.scarfLift - cachedScarfLift[mIdx]) * scarfAlpha
        : motion.scarfLift;
      const scarfTilt = crowdMotionPrimed
        ? cachedScarfTilt[mIdx] + (motion.scarfTilt - cachedScarfTilt[mIdx]) * scarfAlpha
        : motion.scarfTilt;
      const effectiveHeadYaw = crowdMotionPrimed
        ? cachedHeadYaw[mIdx] + (targetHeadYaw - cachedHeadYaw[mIdx]) * headYawAlpha
        : targetHeadYaw;

      cachedHop[mIdx] = hop;
      cachedSway[mIdx] = bodySway;
      cachedLean[mIdx] = pitchLean;
      cachedSquash[mIdx] = squashY;
      cachedScarfLift[mIdx] = scarfLift;
      cachedScarfTilt[mIdx] = scarfTilt;
      cachedHeadYaw[mIdx] = effectiveHeadYaw;

      const cosR = fanCosRot[mIdx];
      const sinR = fanSinRot[mIdx];
      // Broadcast-readable lateral shoulder sway, smoothstep stand-up elongation, and elastic knee-dip cushion
      const hipShift = -bodySway * 0.34;
      const riseU = !isStandingFan ? Math.max(0, Math.min(1, (hop - 0.03) / 0.28)) : 0;
      const seatedRiseScaleY = 1 + riseU * riseU * (3 - 2 * riseU) * 0.30;
      const effectiveSquashY = squashY * seatedRiseScaleY;
      const kneeDip = squashY < 1 ? (squashY - 1) * 0.26 : 0;
      const torsoBaseY = by + standMetrics.torsoOffsetY + hJitter + hop + kneeDip;
      const squashX = 1 + (1 - squashY) * 0.42;

      // Direct inline 4x4 matrix write (3x-5x faster than Object3D/Euler/Quaternion.compose)
      const matOff = mIdx * 16;
      writeYXZInstanceMatrix(
        torsoArr,
        matOff,
        bx + cosR * hipShift,
        torsoBaseY,
        bz - sinR * hipShift,
        pitchLean,
        cosR,
        sinR,
        bodySway,
        standMetrics.torsoScaleX * squashX,
        standMetrics.torsoScaleY * effectiveSquashY,
        1
      );

      // Connected head transform with subtle buoyant apex follow-through for liquid jump feel
      const neckLen = (standMetrics.headOffsetY - standMetrics.torsoOffsetY) * effectiveSquashY;
      const headFollowLift = Math.min(0.048, hop * 0.13);
      const sinSway = Math.sin(bodySway);
      const cosSway = Math.cos(bodySway);
      const sinLean = Math.sin(pitchLean);
      const cosLean = Math.cos(pitchLean);
      const localRight = hipShift - sinSway * neckLen;
      const localFwd = sinLean * neckLen;
      const headOffsetY = cosSway * cosLean * neckLen + headFollowLift;

      // Combine rot + effectiveHeadYaw cleanly via angle-addition (avoids 2 extra trig lookups when yaw≈0)
      const cosHY = Math.cos(effectiveHeadYaw);
      const sinHY = Math.sin(effectiveHeadYaw);
      const headCosY = cosR * cosHY - sinR * sinHY;
      const headSinY = sinR * cosHY + cosR * sinHY;

      writeYXZInstanceMatrix(
        headArr,
        matOff,
        bx + cosR * localRight + sinR * localFwd,
        torsoBaseY + headOffsetY,
        bz - sinR * localRight + cosR * localFwd,
        pitchLean * 0.72,
        headCosY,
        headSinY,
        bodySway * 0.65,
        1,
        1,
        1
      );
    }
    crowdMotionPrimed = true;

    for (let k = 0; k < occupiedScarfCount; k++) {
      const sGlobal = occupiedScarfIndices[k];
      const isAwayExtra = sGlobal >= awayScarfOffset;
      const isHomeExtra = !isAwayExtra && sGlobal >= layout.scarfCount;
      const idx = isAwayExtra
        ? awayStandingExtra.scarfSeatIndex[sGlobal - awayScarfOffset]
        : isHomeExtra
        ? standingExtra.scarfSeatIndex[sGlobal - layout.scarfCount]
        : layout.scarfSeatIndex[sGlobal];
      const mIdx = isAwayExtra
        ? awayExtraOffset + idx
        : isHomeExtra
        ? homeExtraOffset + idx
        : idx;
      const sec = isAwayExtra
        ? CrowdSection.AwayEnd
        : isHomeExtra
        ? CrowdSection.HomeCurva
        : (layout.section[idx] as CrowdSection);
      const bx = isAwayExtra
        ? awayStandingExtra.x[idx]
        : isHomeExtra
        ? standingExtra.x[idx]
        : layout.x[idx];
      const by = isAwayExtra
        ? awayStandingExtra.y[idx]
        : isHomeExtra
        ? standingExtra.y[idx]
        : layout.y[idx];
      const bz = isAwayExtra
        ? awayStandingExtra.z[idx]
        : isHomeExtra
        ? standingExtra.z[idx]
        : layout.z[idx];
      const ph = isAwayExtra
        ? awayStandingExtra.phase[idx]
        : isHomeExtra
        ? standingExtra.phase[idx]
        : layout.phase[idx];
      const fq = isAwayExtra
        ? awayStandingExtra.freq[idx]
        : isHomeExtra
        ? standingExtra.freq[idx]
        : layout.freq[idx];

      const scarfLift = cachedScarfLift[mIdx];
      const scarfTilt = cachedScarfTilt[mIdx];
      const standMetrics =
        (sec === CrowdSection.AwayEnd &&
          !currentWorldCupActive &&
          (isAwayExtra || awaySectionAlwaysStanding || currentAwayCurvaProfile.allowAwayStanding)) ||
        isHomeExtra ||
        (!isAwayExtra && isBaseSeatOnStandingTerrace(idx, currentUltrasStanding))
          ? standingMetricsConst
          : seatedMetricsConst;
      const hJitter = isAwayExtra
        ? (((idx * 19) % 11) - 5) * 0.005
        : isHomeExtra
        ? (((idx * 17) % 11) - 5) * 0.005
        : 0;

      // Smooth scarf-raise curve so scarves glide cleanly overhead without abrupt pop-in
      const raiseNorm = Math.max(0, Math.min(1, (scarfLift - 0.14) / 0.86));
      const smoothRaise = raiseNorm * raiseNorm * (3 - 2 * raiseNorm);
      const cosR = fanCosRot[mIdx];
      const sinR = fanSinRot[mIdx];
      const scarfOff = sGlobal * 16;

      if (smoothRaise <= 0.01) {
        scarfArr[scarfOff] = 0;
        scarfArr[scarfOff + 1] = 0;
        scarfArr[scarfOff + 2] = 0;
        scarfArr[scarfOff + 3] = 0;
        scarfArr[scarfOff + 4] = 0;
        scarfArr[scarfOff + 5] = 0;
        scarfArr[scarfOff + 6] = 0;
        scarfArr[scarfOff + 7] = 0;
        scarfArr[scarfOff + 8] = 0;
        scarfArr[scarfOff + 9] = 0;
        scarfArr[scarfOff + 10] = 0;
        scarfArr[scarfOff + 11] = 0;
        scarfArr[scarfOff + 12] = bx;
        scarfArr[scarfOff + 13] = by + standMetrics.scarfOffsetY + hJitter;
        scarfArr[scarfOff + 14] = bz;
        scarfArr[scarfOff + 15] = 1;
      } else {
        const hop = cachedHop[mIdx];
        const bodySway = cachedSway[mIdx];
        const pitchLean = cachedLean[mIdx];
        const squashY = cachedSquash[mIdx];
        const armReach = (standMetrics.scarfOffsetY - standMetrics.torsoOffsetY) * squashY + smoothRaise * 0.22;
        const localRight = -bodySway * 0.22 - Math.sin(bodySway) * armReach;
        const localFwd = Math.sin(pitchLean) * (armReach * 0.65);
        const chantNod = Math.sin(tSec * 4.6 * fq + ph) * 0.14 * smoothRaise;

        writeYXZInstanceMatrix(
          scarfArr,
          scarfOff,
          bx + cosR * localRight + sinR * localFwd,
          by + standMetrics.torsoOffsetY + hJitter + hop + Math.cos(bodySway) * armReach,
          bz - sinR * localRight + cosR * localFwd,
          pitchLean * 0.5 + chantNod,
          cosR,
          sinR,
          bodySway * 0.75 + scarfTilt * (0.65 + smoothRaise * 0.65),
          0.45 + smoothRaise * 0.65,
          0.55 + smoothRaise * 0.55,
          0.8 + smoothRaise * 0.25
        );
      }
    }

    fanTorsoMesh.instanceMatrix.needsUpdate = true;
    fanHeadMesh.instanceMatrix.needsUpdate = true;
    scarfMesh.instanceMatrix.needsUpdate = true;

    // Alert, grounded pitchside security posture: steady stance with slow crowd-scanning head turns
    const scanRate = isGoal ? 1.55 : isLive ? 0.82 : 0.52;
    const scanAmp = isGoal ? 0.38 : 0.26;
    for (let i = 0; i < homeStewardPool.length; i++) {
      const st = homeStewardPool[i];
      if (!st.root.visible) continue;
      st.headPivot.rotation.y = Math.sin(tSec * scanRate + st.phase) * scanAmp;
      st.bodyGroup.rotation.z = Math.sin(tSec * 0.45 + st.phase) * 0.022;
    }
    for (let i = 0; i < awayStewardPool.length; i++) {
      const st = awayStewardPool[i];
      if (!st.root.visible) continue;
      st.headPivot.rotation.y = Math.sin(tSec * scanRate + st.phase) * scanAmp;
      st.bodyGroup.rotation.z = Math.sin(tSec * 0.45 + st.phase) * 0.022;
    }
  };

  // =========================================================================
  // 8. LIVING 3D ATMOSPHERE: CLUB-CRESTED WAVING FLAGS, PYRO FLARES, SMOKE, CONFETTI, FLASHES
  // =========================================================================
  const flags: WavingFlagHandle[] = [];
  const mainFlagPoleGeo = trackGeo(
    new THREE.CylinderGeometry(
      FAN_FLAG_SIZES.main.poleRadiusTop,
      FAN_FLAG_SIZES.main.poleRadiusBottom,
      FAN_FLAG_SIZES.main.poleHeight,
      5
    )
  );
  const shortFlagPoleGeo = trackGeo(
    new THREE.CylinderGeometry(
      FAN_FLAG_SIZES.short.poleRadiusTop,
      FAN_FLAG_SIZES.short.poleRadiusBottom,
      FAN_FLAG_SIZES.short.poleHeight,
      5
    )
  );
  const flagPoleMat = makeToon('#F8FAFC');

  // Reuse the 2 shared club-logo home flag materials + 1 shared tintable away flag material + 1 gold WC material!
  const homeFlagPriMat = (policyGroups.ultras.userData as Record<string, unknown>)
    .sharedHomeFlagPriMat as THREE.MeshToonMaterial;
  const homeFlagSecMat = (policyGroups.ultras.userData as Record<string, unknown>)
    .sharedHomeFlagSecMat as THREE.MeshToonMaterial;
  const awayFlagTex = trackTex(createAwayFlagTexture(maxAnisotropy));
  const sharedAwayFlagMat = trackMat(
    new THREE.MeshToonMaterial({
      map: awayFlagTex,
      color: '#DC2626',
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    })
  );
  const wcGoldFlagMat = makeToon('#FACC15', { side: THREE.DoubleSide });

  const getFlagRoofBottomY = (section: 'home' | 'away' | 'sideline'): number | null => {
    if (!effectiveHasRoof) return null;
    if (dims.isOvalTrackBowl) {
      if (dims.isSmallOvalVenue) {
        return section === 'sideline' ? dims.standHeight + 1.18 : null;
      }
      return dims.standHeight + 1.32;
    }
    if (section === 'home') {
      return dims.hasHomeEndStand ? roofY - 0.34 : null;
    }
    if (section === 'away') {
      if (awayFp.enabled && awayFp.stand === 'east_end') {
        if (!dims.hasAwayEndStand || hasOlympiaMarathonGate) return null;
        return roofY - 0.34;
      }
      return dims.hasTopStand ? roofY - 0.34 : null;
    }
    return dims.hasTopStand ? roofY - 0.34 : null;
  };

  const homeCurvaFlagSeed = Math.abs(
    (config.club?.id || 17) * 19 + Math.round(hashDeterministic((config.club?.name?.length || 5) * 13.7) * 97)
  );
  const awayCurvaFlagSeed = homeCurvaFlagSeed + 1;

  const addWavingFlag = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    clothMat: THREE.MeshToonMaterial,
    section: 'home' | 'away' | 'sideline',
    phase: number,
    kind: FanFlagKind = 'main'
  ) => {
    const spec = FAN_FLAG_SIZES[kind];
    const poleTopLocalY = Math.max(
      spec.poleCenterY + spec.poleHeight * 0.5,
      spec.clothCenterY + spec.clothHeight * 0.5
    );
    const maxSafeScale = computeRoofSafeFlagScale(
      y,
      getFlagRoofBottomY(section),
      poleTopLocalY,
      0.32
    );
    const g = new THREE.Group();
    const pole = new THREE.Mesh(kind === 'main' ? mainFlagPoleGeo : shortFlagPoleGeo, flagPoleMat);
    pole.position.y = spec.poleCenterY;
    const clothGeo = trackGeo(new THREE.PlaneGeometry(spec.clothWidth, spec.clothHeight, 5, 1));
    clothGeo.translate(spec.clothHalfSpanX, 0, 0);
    const cloth = new THREE.Mesh(clothGeo, clothMat);
    cloth.position.set(0, spec.clothCenterY, 0);
    g.add(pole, cloth);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.scale.setScalar(Math.min(1.0, maxSafeScale));
    scene.add(g);

    const posAttr = clothGeo.attributes.position as THREE.BufferAttribute;
    flags.push({
      group: g,
      cloth,
      basePositions: new Float32Array(posAttr.array),
      phase,
      section,
      kind,
      clothWidth: spec.clothWidth,
      maxSafeScale,
    });
  };

  const awayBannerTex = trackTex(createAwayBannerTexture(maxAnisotropy));
  const sharedAwayBannerMat = trackMat(
    new THREE.MeshToonMaterial({
      map: awayBannerTex,
      color: '#DC2626',
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    })
  );
  awayBannerMaterials.push(sharedAwayBannerMat);

  // Away Curva Two-Stick Banners ("Doppelhalter", 2 GPU-instanced draw calls, center-first ordering)
  const awayTwoStickTex = trackTex(createAwayTwoStickTexture(maxAnisotropy));
  const sharedAwayTwoStickMat = trackMat(
    new THREE.MeshToonMaterial({
      map: awayTwoStickTex,
      color: '#DC2626',
      gradientMap: toonGrad,
      side: THREE.DoubleSide,
    })
  );
  awayBannerMaterials.push(sharedAwayTwoStickMat);
  const awayTwoStickPoleMat = makeToon('#F8FAFC');
  const awayTwoStickSpec = FAN_FLAG_SIZES.awayDoppelhalter;
  const awayTwoStickPoleGeo = trackGeo(
    new THREE.CylinderGeometry(
      awayTwoStickSpec.poleRadiusTop,
      awayTwoStickSpec.poleRadiusBottom,
      awayTwoStickSpec.poleHeight,
      5
    )
  );
  const awayTwoStickClothGeo = trackGeo(
    new THREE.PlaneGeometry(awayTwoStickSpec.clothWidth, awayTwoStickSpec.clothHeight)
  );
  const awayTwoStickSpecs: Array<{
    x: number;
    y: number;
    z: number;
    rotY: number;
    phase: number;
  }> = [];

  // Single Away Curva Bass Drum accent positioned behind the front rail of the Away Sector
  const awayDrumShellMat = makeToon('#DC2626');
  awayBannerMaterials.push(awayDrumShellMat);
  const awayDrumSkinMat = makeToon('#F8FAFC');
  const awayDrumGroup = new THREE.Group();
  awayDrumGroup.visible = false;

  // Single shared away flag material tracked for instant zero-teardown opponent color sync
  const awayFlagMaterials: THREE.MeshToonMaterial[] = [sharedAwayFlagMat];
  if (dims.isOvalTrackBowl) {
    // Oval-aligned Home Curva club-logo flags (scaled cleanly by league tier & centered inside the active ultra section!)
    const showOvalWestFlags = !dims.isSmallOvalVenue || dims.hasHomeEndStand;
    const homeFlagCount = showOvalWestFlags ? ultrasTierProfile.maxHomeFlags : Math.min(3, ultrasTierProfile.maxHomeFlags);
    const flagHalfArc = 0.42 * ultrasTierProfile.spanFrac;
    for (let i = 0; i < homeFlagCount; i++) {
      const f = homeFlagCount === 1 ? 0.5 : i / (homeFlagCount - 1);
      const kind = classifyHomeFlagKindWithVariation(i, homeFlagCount, homeCurvaFlagSeed);
      const theta = showOvalWestFlags
        ? Math.PI - flagHalfArc + f * flagHalfArc * 2
        : -Math.PI * 0.74 + f * Math.PI * 0.24;
      const rawRf = Math.min(0.84, (0.20 + (i % 3) * 0.20) * ultrasTierProfile.depthFrac);
      const rf = kind === 'main' ? Math.min(0.20, rawRf) : rawRf;
      const d = deckProfileDepth(rf);
      const fx = Math.cos(theta) * (dims.ovalInnerRx + d);
      const fz = Math.sin(theta) * (dims.ovalInnerRz + d);
      const fy = deckProfileY(rf, dims.standHeight) + 0.28;
      addWavingFlag(
        fx,
        fy,
        fz,
        Math.atan2(-fx, -fz) - Math.PI * 0.25,
        i % 2 === 0 ? homeFlagPriMat : homeFlagSecMat,
        'home',
        i * 0.9,
        kind
      );
    }
    // Oval-aligned Away Curva flags (varied 1, 2, or 3 big flags + short flanking flags)
    const ovalAwayFlagOffsets = [0, -0.10, 0.10, -0.19, 0.19];
    const ovalAwayFlagRfs = [0.20, 0.22, 0.44, 0.48, 0.26];
    for (let i = 0; i < ovalAwayFlagOffsets.length; i++) {
      const kind = classifyHomeFlagKindWithVariation(i, ovalAwayFlagOffsets.length, awayCurvaFlagSeed);
      const theta = -0.94 + ovalAwayFlagOffsets[i];
      const rf = kind === 'main' ? Math.min(0.20, ovalAwayFlagRfs[i]) : ovalAwayFlagRfs[i];
      const d = deckProfileDepth(rf);
      const fx = Math.cos(theta) * (dims.ovalInnerRx + d);
      const fz = Math.sin(theta) * (dims.ovalInnerRz + d);
      const fy = deckProfileY(rf, dims.standHeight) + 0.28;
      addWavingFlag(
        fx,
        fy,
        fz,
        Math.atan2(-fx, -fz) - Math.PI * 0.25,
        sharedAwayFlagMat,
        'away',
        i * 1.1 + 2.0,
        kind
      );
    }
    // Oval-aligned Away Two-Stick Banner slots (up to 6, ordered center-first)
    const ovalTwoStickOffsets = [0, -0.08, 0.08, -0.15, 0.15, 0.04];
    const ovalTwoStickRfs = [0.22, 0.32, 0.30, 0.24, 0.42, 0.48];
    for (let i = 0; i < ovalTwoStickOffsets.length; i++) {
      const theta = -0.94 + ovalTwoStickOffsets[i];
      const rf = ovalTwoStickRfs[i];
      const d = deckProfileDepth(rf);
      const tx = Math.cos(theta) * (dims.ovalInnerRx + d);
      const tz = Math.sin(theta) * (dims.ovalInnerRz + d);
      const ty = deckProfileY(rf, dims.standHeight) + 0.18;
      awayTwoStickSpecs.push({
        x: tx,
        y: ty,
        z: tz,
        rotY: Math.atan2(-tx, -tz),
        phase: i * 1.15 + 0.7,
      });
    }
    // Oval Away Drum accent behind front rail
    {
      const theta = -0.94;
      const d = deckProfileDepth(0.08);
      const dx = Math.cos(theta) * (dims.ovalInnerRx + d);
      const dz = Math.sin(theta) * (dims.ovalInnerRz + d);
      const dy = deckProfileY(0.08, dims.standHeight) + 0.30;
      const drumShell = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 10)),
        awayDrumShellMat
      );
      drumShell.rotation.x = Math.PI / 2;
      const drumHead = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.295, 10)),
        awayDrumSkinMat
      );
      drumHead.rotation.x = Math.PI / 2;
      awayDrumGroup.add(drumShell, drumHead);
      awayDrumGroup.position.set(dx, dy, dz);
      awayDrumGroup.rotation.y = Math.atan2(-dx, -dz);
      scene.add(awayDrumGroup);
    }
    const ovalAwayBannerArcs: Array<[number, number]> = [
      [-1.12, -0.76],
      [-1.22, -1.12],
    ];
    for (const [arcStart, arcEnd] of ovalAwayBannerArcs) {
      const bannerGeo = buildOvalArcBannerGeo(
        dims.ovalInnerRx - 0.24,
        dims.ovalInnerRz - 0.24,
        arcStart,
        arcEnd,
        0.06,
        0.6,
        12
      );
      const bannerMesh = new THREE.Mesh(bannerGeo, sharedAwayBannerMat);
      scene.add(bannerMesh);
      awayBannerMeshes.push(bannerMesh);
    }
    // Oval-aligned North Main home sideline club-logo flags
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
        i % 2 === 0 ? homeFlagPriMat : homeFlagSecMat,
        'sideline',
        i * 1.3,
        'short'
      );
    }
  } else {
    if (dims.hasHomeEndStand) {
      const maxForStand = dims.isSemiProGround || dims.standDepth < 5.0 ? 4 : 7;
      const homeFlagCount = Math.min(maxForStand, ultrasTierProfile.maxHomeFlags);
      const compactFlagTighten = homeFlagCount <= 3 ? 0.72 : 1.0;
      const flagHalfZ = Math.max(
        0.95,
        (dims.straightHalfZ - 1.6) * ultrasTierProfile.spanFrac * compactFlagTighten
      );
      for (let i = 0; i < homeFlagCount; i++) {
        const f = homeFlagCount === 1 ? 0.5 : i / (homeFlagCount - 1);
        const kind = classifyHomeFlagKindWithVariation(i, homeFlagCount, homeCurvaFlagSeed);
        const rawRf = Math.min(0.84, (0.20 + (i % 2) * 0.26) * ultrasTierProfile.depthFrac);
        const rf = kind === 'main' ? Math.min(0.19, rawRf) : rawRf;
        const fx = -(dims.standInnerX + deckProfileDepth(rf));
        const fy = deckProfileY(rf, dims.standHeight) + 0.24;
        const fz = -flagHalfZ + f * flagHalfZ * 2;
        addWavingFlag(
          fx,
          fy,
          fz,
          Math.PI * 0.25,
          i % 2 === 0 ? homeFlagPriMat : homeFlagSecMat,
          'home',
          i * 0.9,
          kind
        );
      }
    }

    // Dynamic Away Curva waving flags, two-sticks, drum & front-rail banner
    if (awayFp.enabled && awayFp.stand === 'east_end' && dims.hasAwayEndStand) {
      const eastH = dims.awayHeight;
      const baseRf = awayFp.minRowFrac ?? 0.0;
      const spanRf = Math.max(0.18, 1.0 - baseRf);
      const awayMidZ = awayFp.awayCenterZ;
      const awayHalfSpanZ = Math.max(0.8, awayFp.awaySpanZ * 0.46);
      const flagOffsets = dims.isAmateurGround ? [0, -0.58, 0.58] : [0, -0.44, 0.44, -0.82, 0.82];
      const flagRfs = [0.18, 0.34, 0.52, 0.44, 0.26];
      for (let i = 0; i < flagOffsets.length; i++) {
        const kind = classifyHomeFlagKindWithVariation(i, flagOffsets.length, awayCurvaFlagSeed);
        const rawRf = Math.min(0.95, baseRf + flagRfs[i] * spanRf);
        const rf = kind === 'main' ? Math.min(0.22, rawRf) : rawRf;
        const fx = dims.standInnerX + deckProfileDepth(rf);
        const fy = deckProfileY(rf, eastH) + 0.26;
        const fz = awayMidZ + flagOffsets[i] * awayHalfSpanZ;
        addWavingFlag(fx, fy, fz, -Math.PI * 0.5, sharedAwayFlagMat, 'away', i * 1.1 + 2.0, kind);
      }

      if (!dims.isAmateurGround) {
        const twoStickOffsets = [0, -0.34, 0.34, -0.66, 0.66, 0.14];
        const twoStickRfs = [0.20, 0.34, 0.36, 0.26, 0.52, 0.62];
        for (let i = 0; i < twoStickOffsets.length; i++) {
          const rf = Math.min(0.94, baseRf + twoStickRfs[i] * spanRf);
          const tx = dims.standInnerX + deckProfileDepth(rf);
          const ty = deckProfileY(rf, eastH) + 0.42;
          const tz = awayMidZ + twoStickOffsets[i] * awayHalfSpanZ;
          awayTwoStickSpecs.push({ x: tx, y: ty, z: tz, rotY: -Math.PI / 2, phase: i * 1.15 + 0.7 });
        }

        const drumShell = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 10)),
          awayDrumShellMat
        );
        drumShell.rotation.z = Math.PI / 2;
        const drumHead = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.295, 10)),
          awayDrumSkinMat
        );
        drumHead.rotation.z = Math.PI / 2;
        awayDrumGroup.add(drumShell, drumHead);
        awayDrumGroup.position.set(
          dims.standInnerX + deckProfileDepth(baseRf) + 0.34,
          deckProfileY(baseRf, eastH) + 0.62,
          awayMidZ
        );
        scene.add(awayDrumGroup);
      }

      const bannerSpan = Math.max(2.2, awayFp.awaySpanZ * 0.9);
      const bannerHeight = dims.isAmateurGround ? 0.68 : baseRf > 0.55 ? 0.78 : 0.92;
      const awayBannerGeo = trackGeo(new THREE.PlaneGeometry(bannerSpan, bannerHeight));
      const awayBannerMesh = new THREE.Mesh(awayBannerGeo, sharedAwayBannerMat);
      awayBannerMesh.rotation.y = -Math.PI / 2;
      awayBannerMesh.position.set(
        dims.standInnerX + deckProfileDepth(baseRf) - 0.1,
        deckProfileY(baseRf, eastH) + (baseRf > 0.05 ? 0.56 : 0.78),
        awayMidZ
      );
      scene.add(awayBannerMesh);
      awayBannerMeshes.push(awayBannerMesh);
    } else if (dims.hasTopStand) {
      const northHalfSpan = dims.isAmateurGround ? dims.pitchHalfX * 0.72 : dims.straightHalfX - 0.4;
      const awayMinX = northHalfSpan * 0.64;
      const awayMaxX = northHalfSpan * 0.96;
      const awayMidX = (awayMinX + awayMaxX) * 0.5;
      const awayHalfSpan = Math.max(0.8, (awayMaxX - awayMinX) * 0.5);

      const flagOffsets = dims.isAmateurGround ? [0, -0.58, 0.58] : [0, -0.44, 0.44, -0.84, 0.84];
      const flagRfs = dims.isAmateurGround ? [0.34, 0.46, 0.26] : [0.34, 0.24, 0.48, 0.54, 0.28];
      for (let i = 0; i < flagOffsets.length; i++) {
        const kind = classifyHomeFlagKindWithVariation(i, flagOffsets.length, awayCurvaFlagSeed);
        const rf = kind === 'main' ? Math.min(0.20, flagRfs[i]) : flagRfs[i];
        const fx = awayMidX + flagOffsets[i] * awayHalfSpan;
        const fy = (dims.isAmateurGround ? 0.55 : 0.78) + rf * Math.max(0.8, dims.standHeight - 1.1);
        const fz = -(dims.standInnerZ + 0.6 + rf * Math.max(1.2, dims.standDepth - 1.4));
        addWavingFlag(fx, fy, fz, 0, sharedAwayFlagMat, 'away', i * 1.1 + 2.0, kind);
      }

      if (!dims.isAmateurGround) {
        const twoStickOffsets = [0, -0.34, 0.34, -0.68, 0.68, 0.14];
        const twoStickRfs = [0.22, 0.32, 0.30, 0.24, 0.42, 0.48];
        for (let i = 0; i < twoStickOffsets.length; i++) {
          const rf = twoStickRfs[i];
          const tx = awayMidX + twoStickOffsets[i] * awayHalfSpan;
          const ty = 0.76 + rf * Math.max(0.8, dims.standHeight - 1.1);
          const tz = -(dims.standInnerZ + 0.65 + rf * Math.max(1.2, dims.standDepth - 1.4));
          awayTwoStickSpecs.push({ x: tx, y: ty, z: tz, rotY: 0, phase: i * 1.15 + 0.7 });
        }

        const drumShell = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 10)),
          awayDrumShellMat
        );
        drumShell.rotation.x = Math.PI / 2;
        const drumHead = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.295, 10)),
          awayDrumSkinMat
        );
        drumHead.rotation.x = Math.PI / 2;
        awayDrumGroup.add(drumShell, drumHead);
        awayDrumGroup.position.set(awayMidX, 0.86, -(dims.standInnerZ + 0.36));
        scene.add(awayDrumGroup);
      }

      const bannerSpan = Math.max(2.6, (northHalfSpan * 0.98) - (northHalfSpan * 0.62));
      const bannerMidX = (northHalfSpan * 0.62 + northHalfSpan * 0.98) * 0.5;
      const bannerHeight = dims.isAmateurGround ? 0.68 : 0.94;
      const awayBannerGeo = trackGeo(new THREE.PlaneGeometry(bannerSpan, bannerHeight));
      const awayBannerMesh = new THREE.Mesh(awayBannerGeo, sharedAwayBannerMat);
      awayBannerMesh.position.set(
        bannerMidX,
        dims.isAmateurGround ? 0.58 : 0.78,
        -(dims.standInnerZ - 0.08)
      );
      scene.add(awayBannerMesh);
      awayBannerMeshes.push(awayBannerMesh);
    }

    // North Main home sideline club-logo flags (span symmetrically when away is in East Goal Stand)
    if (dims.hasTopStand && !dims.isAmateurGround) {
      const northAwayActive = awayFp.enabled && awayFp.stand === 'north';
      const xStart = -dims.straightHalfX * 0.76;
      const xSpan = dims.straightHalfX * (northAwayActive ? 1.24 : 1.52);
      for (let i = 0; i < 4; i++) {
        const fx = xStart + (i / 3) * xSpan;
        addWavingFlag(
          fx,
          1.1 + (i % 2) * 1.4,
          -(dims.standInnerZ + 1.4 + (i % 2) * 1.8),
          0,
          i % 2 === 0 ? homeFlagPriMat : homeFlagSecMat,
          'sideline',
          i * 1.3,
          'short'
        );
      }
    }
  }

  const awayTwoStickPoleMesh =
    awayTwoStickSpecs.length > 0
      ? new THREE.InstancedMesh(awayTwoStickPoleGeo, awayTwoStickPoleMat, awayTwoStickSpecs.length * 2)
      : null;
  const awayTwoStickClothMesh =
    awayTwoStickSpecs.length > 0
      ? new THREE.InstancedMesh(awayTwoStickClothGeo, sharedAwayTwoStickMat, awayTwoStickSpecs.length)
      : null;
  if (awayTwoStickPoleMesh && awayTwoStickClothMesh) {
    awayTwoStickPoleMesh.frustumCulled = false;
    awayTwoStickClothMesh.frustumCulled = false;
    awayTwoStickPoleMesh.visible = false;
    awayTwoStickClothMesh.visible = false;
    scene.add(awayTwoStickPoleMesh, awayTwoStickClothMesh);
  }
  const awayTwoStickDummy = new THREE.Object3D();

  // World Cup Dual-Nation Vibrant Festival Flags (East Goal End + Golden Championship Flags across the bowl!)
  if (config.worldCupMode?.active) {
    if (dims.isOvalTrackBowl) {
      for (let i = 0; i < 7; i++) {
        const f = i / 6;
        const theta = -0.42 + f * 0.84;
        const isGold = i % 3 === 1;
        const kind: FanFlagKind = isGold ? 'main' : 'short';
        const rf = isGold ? 0.26 : 0.24 + (i % 3) * 0.22;
        const d = deckProfileDepth(rf);
        const fx = Math.cos(theta) * (dims.ovalInnerRx + d);
        const fz = Math.sin(theta) * (dims.ovalInnerRz + d);
        const fy = deckProfileY(rf, dims.standHeight) + 0.35;
        addWavingFlag(
          fx,
          fy,
          fz,
          Math.atan2(-fx, -fz) - Math.PI * 0.25,
          isGold ? wcGoldFlagMat : sharedAwayFlagMat,
          'away',
          i * 0.95 + 1.4,
          kind
        );
      }
    } else if (dims.hasAwayEndStand) {
      for (let i = 0; i < 7; i++) {
        const f = i / 6;
        const isGold = i % 3 === 1;
        const kind: FanFlagKind = isGold ? 'main' : 'short';
        const rf = isGold ? 0.24 : 0.25 + (i % 3) * 0.22;
        const fx = dims.standInnerX + 0.8 + rf * (dims.standDepth - 1.5);
        const fy = 0.85 + rf * (dims.standHeight - 1.1);
        const fz = -(dims.straightHalfZ - 1.4) + f * (dims.straightHalfZ - 1.4) * 2;
        addWavingFlag(
          fx,
          fy,
          fz,
          -Math.PI * 0.75,
          isGold ? wcGoldFlagMat : sharedAwayFlagMat,
          'away',
          i * 0.95 + 1.4,
          kind
        );
      }
    }
  }

  // Pyro Emitters (tier-scaled Home Curva emitters — 2 in grassroots T10-11 growing to 10 in T1 + 2 Away)
  // Rendered inside the single GPU-instanced pyroFlareMesh & smokeMesh (0 extra draw calls!)
  // Each emitter records exact overhead roof clearance metadata so rising smoke deflects beneath
  // the soffit canopy and curls upward into the open bowl sky only after clearing the inner roof lip.
  const pyroEmitters: PyroEmitterSpec[] = [];
  const homePyroCore = ultrasTierProfile.pyroCoreCount;
  const homePyroTotal = homePyroCore + ultrasTierProfile.pyroUltrasExtraCount;
  if (dims.isOvalTrackBowl) {
    const hasSmallRoofForPyro =
      customRoof !== 'open_air' && (effectiveHasRoof || config.arch.hasMainStandShedRoof);
    const ovalRoofSpec = computeStandingSeamRoofSpec({
      family: dims.isSmallOvalVenue ? 'small_oval' : 'oval_track',
      standDepth: dims.standDepth,
      spanLen: dims.isSmallOvalVenue ? dims.ovalInnerRx * 1.4 : dims.ovalInnerRx * 2,
      isSouth: false,
      isAmateurGround: dims.isAmateurGround,
    });
    const ovalOutD = dims.standDepth + (dims.isSmallOvalVenue ? 0.45 : 1.15);
    const ovalInD = Math.max(0.32, ovalOutD - ovalRoofSpec.canopyDepth);
    const hasMarathonGate = hasOlympiaMarathonGate;
    const isAngleUnderOvalRoof = (rawTheta: number) => {
      const twoPi = Math.PI * 2;
      const norm = ((rawTheta % twoPi) + twoPi) % twoPi;
      if (dims.isSmallOvalVenue) {
        return hasSmallRoofForPyro && norm >= 1.24 * Math.PI && norm <= 1.76 * Math.PI;
      }
      if (!effectiveHasRoof) return false;
      if (hasMarathonGate) {
        return norm >= 0.19 * Math.PI && norm <= (2 - 0.19) * Math.PI;
      }
      return true;
    };
    const buildOvalRoofMeta = (theta: number, d: number, emX: number, emZ: number) => {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const lipX = cosT * (dims.ovalInnerRx + ovalInD);
      const lipZ = sinT * (dims.ovalInnerRz + ovalInD);
      const covered = isAngleUnderOvalRoof(theta) && d > ovalInD;
      const maxH = dims.isSmallOvalVenue ? dims.standHeight : evalOvalMaxHLocal(sinT);
      const roofCeilY = maxH + (dims.isSmallOvalVenue ? 1.42 : 1.65) - 0.12;
      return {
        underRoof: covered,
        roofCeilingY: roofCeilY,
        inwardX: -cosT,
        inwardZ: -sinT,
        distToRoofLip: covered ? Math.max(0, Math.hypot(emX - lipX, emZ - lipZ)) : 0,
      };
    };

    const showOvalWestPyro = !dims.isSmallOvalVenue || dims.hasHomeEndStand;
    const pyroHalfArc = 0.46 * ultrasTierProfile.spanFrac;
    for (let i = 0; i < homePyroTotal; i++) {
      const f = (i + 0.5) / homePyroTotal;
      const theta = showOvalWestPyro
        ? Math.PI - pyroHalfArc + f * pyroHalfArc * 2
        : -Math.PI * 0.74 + f * Math.PI * 0.28;
      const rf = Math.min(0.75, (0.14 + (i % 3) * 0.2) * ultrasTierProfile.depthFrac);
      const d = deckProfileDepth(rf);
      const emX = Math.cos(theta) * (dims.ovalInnerRx + d);
      const emZ = Math.sin(theta) * (dims.ovalInnerRz + d);
      pyroEmitters.push({
        x: emX,
        y: deckProfileY(rf, dims.standHeight) + 0.52,
        z: emZ,
        isAway: false,
        isUltrasOnly: i >= homePyroCore,
        phase: i * 0.87,
        color: new THREE.Color(
          i % 3 === 0 ? bannerTheme.smokePrimary : i % 3 === 1 ? '#FF5A1F' : '#FACC15'
        ),
        ...buildOvalRoofMeta(theta, d, emX, emZ),
      });
    }
    const ovalAwayPyroOffsets = [0, -0.13, 0.13];
    for (let i = 0; i < ovalAwayPyroOffsets.length; i++) {
      const theta = -0.94 + ovalAwayPyroOffsets[i];
      const rf = i === 0 ? 0.22 : 0.28;
      const d = deckProfileDepth(rf);
      const emX = Math.cos(theta) * (dims.ovalInnerRx + d);
      const emZ = Math.sin(theta) * (dims.ovalInnerRz + d);
      pyroEmitters.push({
        x: emX,
        y: deckProfileY(rf, dims.standHeight) + 0.5,
        z: emZ,
        isAway: true,
        awayPyroOrdinal: i,
        phase: i * 1.45 + 0.7,
        color: new THREE.Color('#FB7185'),
        ...buildOvalRoofMeta(theta, d, emX, emZ),
      });
    }
  } else {
    const useTrussForPyro =
      customRoof === 'truss_canopy'
        ? true
        : customRoof === 'floating_ring' || customRoof === 'cable_tension' || customRoof === 'arch_crown'
        ? false
        : !dims.isRoundedBowl;
    const rectRoofSpec = computeStandingSeamRoofSpec({
      family: useTrussForPyro ? 'box_truss' : 'rounded_bowl',
      standDepth: dims.standDepth,
      spanLen: dims.straightHalfX * 2,
      isSouth: false,
      isAmateurGround: dims.isAmateurGround,
    });
    const rectOuterPad = useTrussForPyro ? 0.72 : 0.95;
    const rectLipX = dims.standInnerX + dims.standDepth + rectOuterPad - rectRoofSpec.canopyDepth;
    const rectLipZ = dims.standInnerZ + dims.standDepth + rectOuterPad - rectRoofSpec.canopyDepth;
    const ceilLift = useTrussForPyro ? 0.18 : -0.12;
    const northPyroCeilY = (isGeordieAsymGlobal ? roofY + 2.1 : roofY) + ceilLift;
    const homePyroCeilY = (isGeordieAsymGlobal ? roofY + 1.7 : roofY) + ceilLift;
    const awayPyroCeilY = (isGeordieAsymGlobal ? roofY - 0.18 : roofY) + ceilLift;

    if (dims.hasHomeEndStand) {
      const pyroHalfZ = Math.max(1.2, (dims.straightHalfZ - 1.2) * ultrasTierProfile.spanFrac);
      for (let i = 0; i < homePyroTotal; i++) {
        const f = (i + 0.5) / homePyroTotal;
        const z = -pyroHalfZ + f * pyroHalfZ * 2;
        const rf = Math.min(0.75, (0.14 + (i % 3) * 0.2) * ultrasTierProfile.depthFrac);
        const emX = -(dims.standInnerX + deckProfileDepth(rf));
        const covered = effectiveHasRoof && Math.abs(emX) > rectLipX;
        pyroEmitters.push({
          x: emX,
          y: deckProfileY(rf, dims.standHeight) + 0.48,
          z,
          isAway: false,
          isUltrasOnly: i >= homePyroCore,
          phase: i * 0.87,
          color: new THREE.Color(
            i % 3 === 0 ? bannerTheme.smokePrimary : i % 3 === 1 ? '#FF5A1F' : '#FACC15'
          ),
          underRoof: covered,
          roofCeilingY: homePyroCeilY,
          inwardX: 1,
          inwardZ: 0,
          distToRoofLip: covered ? Math.max(0, Math.abs(emX) - rectLipX) : 0,
        });
      }
    }
    if (awayFp.enabled && awayFp.stand === 'east_end' && dims.hasAwayEndStand && !dims.isAmateurGround) {
      const eastH = dims.awayHeight;
      const baseRf = awayFp.minRowFrac ?? 0.0;
      const spanRf = Math.max(0.18, 1.0 - baseRf);
      const awayMidZ = awayFp.awayCenterZ;
      const awayHalfSpanZ = Math.max(0.75, awayFp.awaySpanZ * 0.42);
      const eastAwayPyroOffsets = [0, -0.68, 0.68];
      const eastAwayPyroRfs = [0.24, 0.42, 0.36];
      const eastHasRoof = effectiveHasRoof && !hasOlympiaMarathonGate;
      for (let i = 0; i < eastAwayPyroOffsets.length; i++) {
        const rf = Math.min(0.92, baseRf + eastAwayPyroRfs[i] * spanRf);
        const emX = dims.standInnerX + deckProfileDepth(rf);
        const covered = eastHasRoof && Math.abs(emX) > rectLipX;
        pyroEmitters.push({
          x: emX,
          y: deckProfileY(rf, eastH) + 0.50,
          z: awayMidZ + eastAwayPyroOffsets[i] * awayHalfSpanZ,
          isAway: true,
          awayPyroOrdinal: i,
          phase: i * 1.45 + 0.7,
          color: new THREE.Color('#FB7185'),
          underRoof: covered,
          roofCeilingY: awayPyroCeilY,
          inwardX: -1,
          inwardZ: 0,
          distToRoofLip: covered ? Math.max(0, Math.abs(emX) - rectLipX) : 0,
        });
      }
    } else if (dims.hasTopStand && !dims.isAmateurGround) {
      const awayMinX = dims.straightHalfX * 0.65;
      const awayMaxX = dims.straightHalfX * 0.93;
      const awayMidX = (awayMinX + awayMaxX) * 0.5;
      const awayHalfSpan = (awayMaxX - awayMinX) * 0.5;
      const rectAwayPyroOffsets = [0, -0.68, 0.68];
      for (let i = 0; i < rectAwayPyroOffsets.length; i++) {
        const x = awayMidX + rectAwayPyroOffsets[i] * awayHalfSpan;
        const emZ = -(dims.standInnerZ + (i === 0 ? 1.35 : 1.95));
        const covered = effectiveHasRoof && Math.abs(emZ) > rectLipZ;
        pyroEmitters.push({
          x,
          y: i === 0 ? 1.45 : 1.72,
          z: emZ,
          isAway: true,
          awayPyroOrdinal: i,
          phase: i * 1.45 + 0.7,
          color: new THREE.Color('#FB7185'),
          underRoof: covered,
          roofCeilingY: northPyroCeilY,
          inwardX: 0,
          inwardZ: 1,
          distToRoofLip: covered ? Math.max(0, Math.abs(emZ) - rectLipZ) : 0,
        });
      }
    }
  }

  const pyroFlareMesh = new THREE.InstancedMesh(
    trackGeo(new THREE.SphereGeometry(0.36, 8, 8)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' })),
    Math.max(1, pyroEmitters.length)
  );
  pyroFlareMesh.frustumCulled = false;
  scene.add(pyroFlareMesh);

  // Rising 3D Pyro Smoke Plumes (96 instanced translucent club-colored & bengalo clouds — single draw call!)
  const SMOKE_COUNT = 96;
  const smokeMesh = new THREE.InstancedMesh(
    trackGeo(new THREE.DodecahedronGeometry(0.58, 1)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.42,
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

  // =========================================================================
  // 8B. DYNAMIC MATCHDAY WEATHER (RAIN, SNOW, VOLUMETRIC FLOODLIGHT BEAMS)
  // =========================================================================
  const weatherSpanX = Math.max(dims.pitchHalfX * 5.2, 118);
  const weatherSpanZ = Math.max(dims.pitchHalfZ * 5.8, 102);
  const weatherMaxY = dims.standHeight + 16;

  // Lightweight falling rain streaks across stadium + neighborhood (pre-allocated LineSegments buffer, zero GC per frame)
  const RAIN_COUNT = 340;
  const rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
  const rainSeedX = new Float32Array(RAIN_COUNT);
  const rainSeedY = new Float32Array(RAIN_COUNT);
  const rainSeedZ = new Float32Array(RAIN_COUNT);
  const rainSpeed = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainSeedX[i] = (hashDeterministic(i * 19.3 + 1.1) - 0.5) * weatherSpanX;
    rainSeedY[i] = hashDeterministic(i * 23.7 + 2.3) * weatherMaxY;
    rainSeedZ[i] = (hashDeterministic(i * 29.1 + 3.7) - 0.5) * weatherSpanZ;
    rainSpeed[i] = 17 + hashDeterministic(i * 37.9 + 4.9) * 8;
  }
  const rainGeo = trackGeo(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = trackMat(
    new THREE.LineBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  // Winter snow flurries across stadium + neighborhood (pre-allocated Points buffer, zero GC per frame)
  const SNOW_COUNT = 320;
  const snowPositions = new Float32Array(SNOW_COUNT * 3);
  const snowSeedX = new Float32Array(SNOW_COUNT);
  const snowSeedY = new Float32Array(SNOW_COUNT);
  const snowSeedZ = new Float32Array(SNOW_COUNT);
  const snowPhase = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowSeedX[i] = (hashDeterministic(i * 41.3 + 5.1) - 0.5) * weatherSpanX;
    snowSeedY[i] = hashDeterministic(i * 47.7 + 6.3) * weatherMaxY;
    snowSeedZ[i] = (hashDeterministic(i * 53.1 + 7.7) - 0.5) * weatherSpanZ;
    snowPhase[i] = hashDeterministic(i * 59.9 + 8.9) * Math.PI * 2;
  }
  const snowGeo = trackGeo(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = trackMat(
    new THREE.PointsMaterial({
      color: '#F8FAFC',
      size: 0.42,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  snowPoints.visible = false;
  scene.add(snowPoints);

  // Volumetric Floodlight Beams (4 soft translucent cones angled from corner towers toward center pitch)
  const floodlightBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FEF9C3',
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  const floodlightBeamGroup = new THREE.Group();
  const beamGeo = trackGeo(new THREE.CylinderGeometry(0.65, 9.2, 1, 10, 1, true));
  const beamTarget = new THREE.Vector3();
  const beamOrigin = new THREE.Vector3();
  const beamDir = new THREE.Vector3();
  const beamUp = new THREE.Vector3(0, -1, 0);
  const beamCorners: Array<[number, number, number, number]> = [
    [-(dims.standInnerX + dims.standDepth * 0.6), -(dims.standInnerZ + dims.standDepth * 0.55), -dims.pitchHalfX * 0.25, -dims.pitchHalfZ * 0.12],
    [dims.standInnerX + dims.standDepth * 0.6, -(dims.standInnerZ + dims.standDepth * 0.55), dims.pitchHalfX * 0.25, -dims.pitchHalfZ * 0.12],
    [-(dims.standInnerX + dims.standDepth * 0.6), dims.standInnerZ + dims.standDepth * 0.55, -dims.pitchHalfX * 0.25, dims.pitchHalfZ * 0.12],
    [dims.standInnerX + dims.standDepth * 0.6, dims.standInnerZ + dims.standDepth * 0.55, dims.pitchHalfX * 0.25, dims.pitchHalfZ * 0.12],
  ];
  const beamTopY = dims.standHeight + (dims.isAmateurGround ? 8.5 : 13.5);
  for (let b = 0; b < beamCorners.length; b++) {
    const [bx, bz, tx, tz] = beamCorners[b];
    beamOrigin.set(bx, beamTopY, bz);
    beamTarget.set(tx, 0.2, tz);
    beamDir.copy(beamTarget).sub(beamOrigin);
    const len = beamDir.length();
    const beamMesh = new THREE.Mesh(beamGeo, floodlightBeamMat);
    beamMesh.position.copy(beamOrigin).addScaledVector(beamDir, 0.5);
    beamMesh.scale.set(1, len, 1);
    beamMesh.quaternion.setFromUnitVectors(beamUp, beamDir.clone().normalize());
    floodlightBeamGroup.add(beamMesh);
  }
  floodlightBeamGroup.visible = false;
  scene.add(floodlightBeamGroup);

  let baseSunIntensity = 1.42;
  let baseAmbientIntensity = 0.68;

  // Pre-allocated scratch structs & dirty-state caches for zero-GC atmosphere ticks
  const atmHomeChantScratch: UltraChantPhaseState = {
    routine: 'bounce',
    bounceWeight: 1,
    swayWeight: 0,
    scarfWeight: 0,
    callResponseWeight: 0,
    drumBeatPulse: 0,
    drumPhase: 0,
  };
  const atmAwayChantScratch: UltraChantPhaseState = {
    routine: 'bounce',
    bounceWeight: 1,
    swayWeight: 0,
    scarfWeight: 0,
    callResponseWeight: 0,
    drumBeatPulse: 0,
    drumPhase: 0,
  };
  const pyroEnvScratch = { flareIntensity: 0, smokeIntensity: 0 };
  const smokeTransformScratch: PyroSmokeTransformOutput = { x: 0, y: 0, z: 0, scaleXZ: 0, scaleY: 0 };
  const emitterSmokeCache = new Float32Array(Math.max(1, pyroEmitters.length));
  let lastTallyPulseOn: boolean | null = null;
  let lastPitchWeatherState = '';
  let lastLampHex = '';
  let lastLampIntensityStrobe = false;

  const totalHomeFlagSlots = flags.reduce((acc, fl) => acc + (fl.section === 'home' ? 1 : 0), 0);

  // Build reactive matchday drama (goal LED burst, rising home tifo with real club logo when mod is active) & career legacy (trophy banners, expansion crane)
  const atmosphereUpgrades = buildStadiumAtmosphereUpgrades3D(scene, {
    dims,
    club: config.worldCupMode?.active ? null : config.club,
    isModActive,
    isDisposed: isSceneDisposed,
    onCrestUpdated: handleHomeCrestUpdated,
    maxAnisotropy,
    clubName: config.club.name,
    primaryHex: initialPalette.accentPrimary,
    secondaryHex: initialPalette.accentSecondary,
    trophiesWon: config.trophiesWon ?? 0,
    hasRoof: effectiveHasRoof,
    outerRx: exteriorPlan.footprint.shellRx,
    outerRz: exteriorPlan.footprint.shellRz,
    ledMat,
    baseLedTexture: ledTexture,
    etfeShellMat,
    nightGlowMaterials,
    toonGrad,
    trackGeo,
    trackMat,
    trackTex,
  });
  atmosphereUpgrades.setExpansionActive(Boolean(config.isExpansionShowcase));

  const animateAtmosphereFrame = (
    tSec: number,
    dt: number,
    opts: {
      emptyBowl: boolean;
      isMatchdayActive: boolean;
      isDaytime: boolean;
      isLive: boolean;
      isGoal: boolean;
      goalSide?: GoalCelebrationSide;
      occPct: number;
      stadiumPolicy: string;
      fanCultureInvestment?: FanCultureInvestmentLevel;
      allowPyro?: boolean;
      isDerby?: boolean;
      ballX?: number;
      ballZ?: number;
      rareStadiumEvent?: ActiveRareStadiumEvent | null;
      weather?: MatchdayWeatherType;
      nonMatchdayEvent?: 'concert_tour' | 'international_showcase' | 'esports_festival' | null;
    }
  ) => {
    const cultureProfile = getFanCultureInvestmentProfile(opts.fanCultureInvestment);
    const isCommercialLightShow = isCommercializedGoalLightShowAllowed(
      config.club.tier,
      currentWorldCupActive
    );
    // Scroll digital LED perimeter boards only in commercialized Tier 1-2 / World Cup football
    if (isCommercialLightShow) {
      ledTexture.offset.x = (ledTexture.offset.x + dt * (opts.isLive ? 0.28 : 0.14)) % 1;
    }

    const rareType = opts.rareStadiumEvent?.type ?? null;
    const isNonMatchday = Boolean(opts.nonMatchdayEvent);
    const isStadiumBan = rareType === 'stadium_ban';
    const isUltraStrike = rareType === 'ultra_strike';
    const isLegendMode = rareType === 'club_legend_testimonial';

    // Empty-bowl Venue state: ONLY the lawn mower is active; hide all crew/people, matchday broadcast gear,
    // fold goals cleanly down, and keep non-matchday arena shows free of football pitch crew/goals.
    const venueState = resolveEmptyBowlVenueState(opts.emptyBowl);
    crewSpritesGroup.visible = !isNonMatchday && venueState.showCrewSprites;
    matchdayMediaGroup.visible = !isNonMatchday && venueState.showMatchdayBroadcast;
    ballKidsGroup.visible = !isNonMatchday && venueState.showCrewSprites;
    if (!isNonMatchday) {
      homeGoalAsm.group.visible = venueState.showUprightGoals;
      awayGoalAsm.group.visible = venueState.showUprightGoals;
      foldedGoalsGroup.visible = venueState.showFoldedGoals;
    }
    if (opts.emptyBowl || isNonMatchday) {
      securityGroup.visible = false;
    }

    // Exterior matchday walking fans: scale smoothly with occupancy; strictly 0 in Venue emptyBowl mode
    const activeWalkers = computeExteriorWalkerCount({
      maxWalkers: exteriorRig.maxWalkers,
      occPct: opts.occPct,
      emptyBowl: opts.emptyBowl,
      isMatchdayActive: opts.isMatchdayActive,
      isStadiumBan,
      isUltraStrike,
    });
    exteriorRig.animateWalkers(tSec, activeWalkers);
    surroundingsRig.animate(tSec, { emptyBowl: opts.emptyBowl });

    atmosphereUpgrades.animate(tSec, dt, {
      emptyBowl: opts.emptyBowl,
      isMatchdayActive: opts.isMatchdayActive && !isNonMatchday,
      occPct: opts.occPct,
      isLive: opts.isLive,
      isGoal: opts.isGoal,
      goalSide: opts.goalSide,
      isDerby: opts.isDerby,
      isStadiumBan,
      isUltraStrike,
    });

    const isWC = currentWorldCupActive;
    const effectiveGoalSide: GoalCelebrationSide = opts.isGoal
      ? opts.goalSide === undefined
        ? 'home'
        : opts.goalSide
      : null;

    // Interior staircase & aisle walkers: scale smoothly by league, tier, capacity, live attendance & fan culture investment
    const baseActiveStairWalkers = computeActiveStairWalkerCount({
      maxWalkers: stairWalkersRig.maxWalkers,
      occPct: opts.occPct,
      emptyBowl: opts.emptyBowl,
      isMatchdayActive: opts.isMatchdayActive && !isNonMatchday,
      isLive: opts.isLive,
      isGoal: opts.isGoal,
      isDerby: opts.isDerby,
      isStadiumBan,
      isUltraStrike,
    });
    const activeStairWalkers =
      baseActiveStairWalkers > 0
        ? Math.min(
            stairWalkersRig.maxWalkers,
            Math.max(1, Math.round(baseActiveStairWalkers * cultureProfile.stairWalkerMult))
          )
        : 0;
    stairWalkersRig.animateWalkers(tSec, activeStairWalkers, opts.isGoal, effectiveGoalSide);
    const isHomeGoal = effectiveGoalSide === 'home';
    const isAwayGoal = effectiveGoalSide === 'away';
    const isUltrasPolicy = !isNonMatchday && opts.stadiumPolicy === 'ultras' && !isUltraStrike && !isStadiumBan;
    const showCrowdFx =
      !isNonMatchday &&
      !opts.emptyBowl &&
      !isStadiumBan &&
      opts.isMatchdayActive &&
      (opts.occPct > 15 || isUltrasPolicy || isWC || isLegendMode);
    const isUltras = isUltrasPolicy || isWC || cultureProfile.level === 'fortress';
    const countryAllowsPyro = opts.allowPyro !== false;
    const pyroEnabled =
      showCrowdFx &&
      countryAllowsPyro &&
      pyroEmitters.length > 0 &&
      (opts.isDerby || opts.isGoal || opts.isLive || isUltras || opts.occPct >= 55);

    // 0. Ultras First Two-Stick Banners ("Doppelhalter") & Capo Bass Drums synchronized to continuous ultra phase
    const ultraChant = resolveUltraChantPhase(
      tSec,
      opts.isLive,
      isHomeGoal,
      0,
      atmHomeChantScratch,
      crowdMotionPrimed ? integratedHomeDrumPhase : undefined
    );
    const blueprintBackFlags = (policyGroups.ultras.userData as Record<string, unknown>)
      .blueprintBackFlags as THREE.Group | undefined;
    if (blueprintBackFlags) {
      blueprintBackFlags.visible = !isNonMatchday && !showCrowdFx && !isUltraStrike && !isStadiumBan;
    }
    const animateTwoStickBanners = (policyGroups.ultras.userData as Record<string, unknown>)
      .animateTwoStickBanners as
      | ((t: number, amp: number, drumPhase?: number, swayWeight?: number) => void)
      | undefined;
    if (isUltrasPolicy && animateTwoStickBanners) {
      // Home curva banners smoothly swell on home goals and settle gently when conceding an away goal
      const targetBounceAmp = showCrowdFx
        ? isHomeGoal
          ? 0.45
          : isAwayGoal
          ? 0.04
          : opts.isLive
          ? 0.28
          : 0.16
        : 0.06;
      smoothHomeBannerAmp += (targetBounceAmp - smoothHomeBannerAmp) * (1 - Math.exp(-Math.max(0.001, dt) * 7.0));
      animateTwoStickBanners(
        tSec,
        smoothHomeBannerAmp,
        ultraChant.drumPhase,
        isAwayGoal ? 0 : ultraChant.swayWeight
      );
    }
    // Pulse Capo bass drums in rhythm with the Home Curva chant tempo
    const drumPulseActive = showCrowdFx && !isUltraStrike && !isStadiumBan && !isAwayGoal;
    const drumScale = drumPulseActive
      ? 1 + ultraChant.drumBeatPulse * (isHomeGoal ? 0.18 : opts.isLive ? 0.13 : 0.085)
      : 1;
    for (let d = 0; d < capoDrumMeshes.length; d++) {
      capoDrumMeshes[d].scale.setScalar(drumScale);
    }

    // 0B. Away Curva Two-Stick Banners ("Doppelhalter") & Away Bass Drum (independent chant tempo)
    const isSplitNeutral = isWC || currentWorldCupFinal;
    const effectiveAwayTurnout = currentWorldCupFinal
      ? 1.0
      : currentAwayEndFill * currentAwayCurvaProfile.turnoutScale;
    const awayChant = resolveUltraChantPhase(
      tSec * 0.94 + 1.3,
      opts.isLive,
      isAwayGoal,
      0,
      atmAwayChantScratch,
      crowdMotionPrimed ? integratedAwayDrumPhase + 1.3 : undefined
    );
    const awayDrumVisible =
      showCrowdFx &&
      !isWC &&
      !isStadiumBan &&
      (currentWorldCupFinal ||
        (currentAwayCurvaProfile.hasAwayCurva &&
          currentAwayCurvaProfile.sizeTier !== 'tiny' &&
          effectiveAwayTurnout >= 0.18));
    awayDrumGroup.visible = awayDrumVisible;
    if (awayDrumVisible) {
      const awayDrumScale = !isHomeGoal
        ? 1 + awayChant.drumBeatPulse * (isAwayGoal ? 0.18 : opts.isLive ? 0.12 : 0.075)
        : 1;
      awayDrumGroup.scale.setScalar(awayDrumScale);
    }
    if (awayTwoStickPoleMesh && awayTwoStickClothMesh) {
      const awayTwoTurnoutCap =
        effectiveAwayTurnout >= 0.64
          ? 6
          : effectiveAwayTurnout >= 0.44
          ? 4
          : effectiveAwayTurnout >= 0.26
          ? 2
          : effectiveAwayTurnout >= 0.14
          ? 1
          : 0;
      const activeAwayTwoSticks =
        showCrowdFx && !isWC && !isStadiumBan
          ? currentWorldCupFinal
            ? awayTwoStickSpecs.length
            : Math.min(awayTwoStickSpecs.length, currentAwayCurvaProfile.maxAwayTwoSticks, awayTwoTurnoutCap)
          : 0;
      const showAwayTwoSticks = activeAwayTwoSticks > 0;
      awayTwoStickPoleMesh.visible = showAwayTwoSticks;
      awayTwoStickClothMesh.visible = showAwayTwoSticks;
      if (showAwayTwoSticks) {
        const awayBounceAmp = isAwayGoal ? 0.40 : isHomeGoal ? 0.03 : opts.isLive ? 0.24 : 0.13;
        const swayW = isHomeGoal ? 0 : awayChant.swayWeight;
        for (let i = 0; i < awayTwoStickSpecs.length; i++) {
          if (i >= activeAwayTwoSticks) {
            awayTwoStickDummy.scale.set(0, 0, 0);
            awayTwoStickDummy.updateMatrix();
            awayTwoStickClothMesh.setMatrixAt(i, awayTwoStickDummy.matrix);
            awayTwoStickPoleMesh.setMatrixAt(i * 2, awayTwoStickDummy.matrix);
            awayTwoStickPoleMesh.setMatrixAt(i * 2 + 1, awayTwoStickDummy.matrix);
            continue;
          }
          const sp = awayTwoStickSpecs[i];
          const bounce = Math.abs(Math.sin(awayChant.drumPhase + sp.phase)) * awayBounceAmp;
          const sway = Math.sin(tSec * 2.4 + sp.phase) * (0.05 + swayW * 0.09);
          const cosR = Math.cos(sp.rotY);
          const sinR = Math.sin(sp.rotY);
          const poleOffset = awayTwoStickSpec.clothHalfSpanX;
          const baseY = sp.y + awayTwoStickSpec.poleCenterY + bounce;

          awayTwoStickDummy.position.set(
            sp.x,
            baseY + (awayTwoStickSpec.clothCenterY - awayTwoStickSpec.poleCenterY),
            sp.z
          );
          awayTwoStickDummy.rotation.set(0, sp.rotY, sway);
          awayTwoStickDummy.scale.set(1, 1, 1);
          awayTwoStickDummy.updateMatrix();
          awayTwoStickClothMesh.setMatrixAt(i, awayTwoStickDummy.matrix);

          awayTwoStickDummy.position.set(sp.x - cosR * poleOffset, baseY, sp.z + sinR * poleOffset);
          awayTwoStickDummy.rotation.set(0, sp.rotY, sway);
          awayTwoStickDummy.scale.set(1, 1, 1);
          awayTwoStickDummy.updateMatrix();
          awayTwoStickPoleMesh.setMatrixAt(i * 2, awayTwoStickDummy.matrix);

          awayTwoStickDummy.position.set(sp.x + cosR * poleOffset, baseY, sp.z - sinR * poleOffset);
          awayTwoStickDummy.rotation.set(0, sp.rotY, sway);
          awayTwoStickDummy.scale.set(1, 1, 1);
          awayTwoStickDummy.updateMatrix();
          awayTwoStickPoleMesh.setMatrixAt(i * 2 + 1, awayTwoStickDummy.matrix);
        }
        awayTwoStickPoleMesh.instanceMatrix.needsUpdate = true;
        awayTwoStickClothMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // 1. Waving 3D Club-Logo Cloth Flags (side-aware + dynamically scaled Away Curva flags)
    const awayFlagTurnoutCap =
      effectiveAwayTurnout >= 0.68
        ? 5
        : effectiveAwayTurnout >= 0.48
        ? 4
        : effectiveAwayTurnout >= 0.30
        ? 3
        : effectiveAwayTurnout >= 0.16
        ? 2
        : effectiveAwayTurnout >= 0.04
        ? 1
        : 0;
    const allowedAwayFlags = isSplitNeutral
      ? 99
      : Math.min(currentAwayCurvaProfile.maxAwayFlags, awayFlagTurnoutCap);
    const allowedHomeFlags =
      isSplitNeutral || isLegendMode
        ? totalHomeFlagSlots
        : Math.max(
            1,
            Math.min(
              totalHomeFlagSlots,
              Math.round(totalHomeFlagSlots * Math.min(1, cultureProfile.flagCountMult))
            )
          );
    const allowedSidelineFlags =
      isSplitNeutral || isLegendMode ? 99 : cultureProfile.sidelineFlagCount;
    let awayFlagSeen = 0;
    let homeFlagSeen = 0;
    let sidelineFlagSeen = 0;
    for (let f = 0; f < flags.length; f++) {
      const fl = flags[f];
      let visible = showCrowdFx;
      if (visible && isUltraStrike && fl.section === 'home') {
        visible = false;
      }
      if (visible && fl.section === 'home') {
        homeFlagSeen += 1;
        if (homeFlagSeen > allowedHomeFlags) visible = false;
      }
      if (visible && fl.section === 'sideline') {
        sidelineFlagSeen += 1;
        if (sidelineFlagSeen > allowedSidelineFlags) visible = false;
      }
      if (visible && fl.section === 'away') {
        awayFlagSeen += 1;
        if (awayFlagSeen > allowedAwayFlags) visible = false;
      }
      fl.group.visible = visible;
      if (!visible) continue;
      const flagIsAway = fl.section === 'away';
      const flagCelebrating = (isHomeGoal && !flagIsAway) || (isAwayGoal && flagIsAway);
      const flagConceding = (isHomeGoal && flagIsAway) || (isAwayGoal && !flagIsAway);
      // Scale home/sideline flags subtly with Fan Culture Investment (Minimal smaller, Fortress towering)
      const cultureFlagScale =
        cultureProfile.level === 'fortress'
          ? 1.14
          : cultureProfile.level === 'passionate'
          ? 1.07
          : cultureProfile.level === 'minimal'
          ? 0.86
          : 1.0;
      const flagScale = flagIsAway
        ? currentWorldCupFinal
          ? 1.08
          : currentAwayCurvaProfile.sizeTier === 'big'
          ? 1.06
          : currentAwayCurvaProfile.sizeTier === 'medium'
          ? 0.96
          : 0.84
        : ((isUltrasPolicy || isLegendMode) && fl.section === 'home' ? 1.12 : 1.0) * cultureFlagScale;
      fl.group.scale.setScalar(Math.min(flagScale, fl.maxSafeScale));
      const isShortFlag = fl.kind === 'short';
      const baseSwaySpeed = flagCelebrating
        ? 6.6
        : flagConceding
        ? 1.1
        : isUltras || isLegendMode
        ? 5.4
        : opts.isLive
        ? 4.4
        : 2.9;
      const swaySpeed = baseSwaySpeed * (isShortFlag ? 1.18 : 0.88);
      const swayAmp =
        (flagCelebrating ? 0.26 : flagConceding ? 0.03 : isUltras || isLegendMode ? 0.2 : 0.13) *
        (isShortFlag ? 0.92 : 1.08);
      fl.group.rotation.z = Math.sin(tSec * swaySpeed + fl.phase) * swayAmp;
      const posAttr = fl.cloth.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = fl.basePositions;
      const clothW = Math.max(0.5, fl.clothWidth);
      const baseWaveAmp = flagCelebrating
        ? 0.28
        : flagConceding
        ? 0.04
        : isUltras || isLegendMode
        ? 0.22
        : 0.16;
      const waveFreq =
        (flagCelebrating
          ? 12.0
          : flagConceding
          ? 2.4
          : isUltras || isLegendMode
          ? 8.8
          : 7.2) * (isShortFlag ? 1.14 : 0.92);
      for (let v = 0; v < posAttr.count; v++) {
        const bx = base[v * 3];
        const normX = bx / clothW;
        const amp = normX * 1.28 * baseWaveAmp;
        arr[v * 3 + 2] = Math.sin(tSec * waveFreq - normX * 5.2 + fl.phase) * amp;
      }
      posAttr.needsUpdate = true;
    }

    // 2. Intermittent On-and-Off Glowing Pyro Flares + Rising 3D Smoke Plumes
    // Skip dead matrix loops & GPU uploads completely when pyro is disabled (e.g. empty bowl / calm)
    if (!pyroEnabled) {
      pyroFlareMesh.visible = false;
      smokeMesh.visible = false;
    } else {
      const awayPyroAllowed =
        isWC ||
        (currentAwayCurvaProfile.maxAwayPyro > 0 &&
          (isAwayGoal || (!isHomeGoal && effectiveAwayTurnout >= 0.46)));
      let anyFlareActive = false;
      let anySmokeActive = false;
      for (let i = 0; i < pyroEmitters.length; i++) {
        const em = pyroEmitters[i];
        const emCelebrating = (isHomeGoal && !em.isAway) || (isAwayGoal && em.isAway);
        const emStunned = (isHomeGoal && em.isAway) || (isAwayGoal && !em.isAway);
        const awayOrdinalBlocked =
          em.isAway &&
          !isWC &&
          typeof em.awayPyroOrdinal === 'number' &&
          em.awayPyroOrdinal >= currentAwayCurvaProfile.maxAwayPyro;
        const emitterBlocked =
          emStunned ||
          awayOrdinalBlocked ||
          (isUltraStrike && !em.isAway) ||
          (em.isAway && !awayPyroAllowed) ||
          (em.isUltrasOnly && !isUltras);
        if (emitterBlocked) {
          emitterSmokeCache[i] = 0;
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          pyroFlareMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const env = computePyroBurstEnvelope(
          tSec,
          emCelebrating,
          isUltras,
          (em.phase % 1.2) * 0.65,
          pyroEnvScratch
        );
        emitterSmokeCache[i] = env.smokeIntensity;
        if (env.smokeIntensity > 0.02) anySmokeActive = true;
        if (env.flareIntensity <= 0.02) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          pyroFlareMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        anyFlareActive = true;
        const pulse =
          (0.78 +
            Math.sin(tSec * 15 + em.phase) * 0.3 +
            (emCelebrating || isUltras ? 0.38 : 0)) *
          env.flareIntensity;
        dummy.position.set(em.x, em.y + 0.36, em.z);
        dummy.rotation.set(0, tSec * 3.4, 0);
        dummy.scale.set(pulse, pulse, pulse);
        dummy.updateMatrix();
        pyroFlareMesh.setMatrixAt(i, dummy.matrix);
        pyroFlareMesh.setColorAt(i, em.color);
      }
      pyroFlareMesh.visible = anyFlareActive;
      if (anyFlareActive) {
        pyroFlareMesh.instanceMatrix.needsUpdate = true;
        if (pyroFlareMesh.instanceColor) pyroFlareMesh.instanceColor.needsUpdate = true;
      }

      smokeMesh.visible = anySmokeActive;
      if (anySmokeActive) {
        const emLen = pyroEmitters.length;
        for (let i = 0; i < SMOKE_COUNT; i++) {
          const emIdx = i % emLen;
          const smokeInt = emitterSmokeCache[emIdx];
          if (smokeInt <= 0.02) {
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            smokeMesh.setMatrixAt(i, dummy.matrix);
            continue;
          }
          const em = pyroEmitters[emIdx];
          const emCelebrating = (isHomeGoal && !em.isAway) || (isAwayGoal && em.isAway);
          const life =
            (tSec * (emCelebrating ? 0.48 : isUltras ? 0.36 : 0.3) +
              (i / SMOKE_COUNT) * 3.7 +
              em.phase) %
            1;
          const puff = computePyroSmokePuffTransform(
            {
              emX: em.x,
              emY: em.y,
              emZ: em.z,
              life,
              tSec,
              puffIndex: i,
              isAway: em.isAway,
              isCelebrating: emCelebrating,
              isUltras,
              smokeIntensity: smokeInt,
              underRoof: em.underRoof,
              roofCeilingY: em.roofCeilingY,
              inwardX: em.inwardX,
              inwardZ: em.inwardZ,
              distToRoofLip: em.distToRoofLip,
              baseRadius: 0.58,
            },
            smokeTransformScratch
          );
          dummy.position.set(puff.x, puff.y, puff.z);
          dummy.rotation.set(life * 2, life * 1.5, i);
          dummy.scale.set(puff.scaleXZ, puff.scaleY, puff.scaleXZ);
          dummy.updateMatrix();
          smokeMesh.setMatrixAt(i, dummy.matrix);
          smokeMesh.setColorAt(i, em.color);
        }
        smokeMesh.instanceMatrix.needsUpdate = true;
        if (smokeMesh.instanceColor) smokeMesh.instanceColor.needsUpdate = true;
      }
    }

    // 3. Tumbling Club Confetti Ribbons (scaled cleanly by Fan Culture Investment; skip loop when hidden)
    const fullArenaConfetti =
      isSplitNeutral || isLegendMode || (isHomeGoal && cultureProfile.level === 'fortress');
    const homeGoalConfetti = isHomeGoal || (isSplitNeutral && isAwayGoal);
    const showConfetti =
      showCrowdFx &&
      !isUltraStrike &&
      (!isAwayGoal || isSplitNeutral) &&
      (homeGoalConfetti ||
        (cultureProfile.level !== 'minimal' && (isUltras || opts.isLive || fullArenaConfetti)));
    confettiMesh.visible = showConfetti;
    if (showConfetti) {
      const confettiRate = homeGoalConfetti ? 0.58 : fullArenaConfetti ? 0.42 : 0.28;
      const activeConfettiCount = Math.max(
        18,
        Math.min(
          CONFETTI_COUNT,
          Math.round(CONFETTI_COUNT * Math.min(1, homeGoalConfetti ? Math.max(0.55, cultureProfile.confettiIntensity) : cultureProfile.confettiIntensity * 0.72))
        )
      );
      const confettiScale =
        (homeGoalConfetti
          ? 1.45
          : currentWorldCupFinal || isLegendMode
          ? 1.28
          : isWC
          ? 1.15
          : 0.85) * Math.max(0.7, Math.min(1.32, 0.78 + cultureProfile.confettiIntensity * 0.26));
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        if (i >= activeConfettiCount) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          confettiMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const seed = i * 11.7;
        const fall = (tSec * confettiRate + hashDeterministic(seed)) % 1;
        const cx = fullArenaConfetti
          ? (hashDeterministic(seed + 1) - 0.5) * (dims.standInnerX * 2.35)
          : -(dims.standInnerX + 1.2) +
            (hashDeterministic(seed + 1) - 0.35) * (homeGoalConfetti ? 12 : 6.5);
        const cz = fullArenaConfetti
          ? (hashDeterministic(seed + 2) - 0.5) * (dims.standInnerZ * 2.35)
          : (hashDeterministic(seed + 2) - 0.5) * dims.straightHalfZ * 2.1;
        const cy = 1.2 + (1 - fall) * (dims.standHeight + (fullArenaConfetti ? 6.5 : 4.2));
        dummy.position.set(cx + Math.sin(tSec * 3.2 + i) * 0.65, cy, cz);
        dummy.rotation.set(tSec * 4 + i, tSec * 3.1 + i * 0.7, tSec * 2.2);
        dummy.scale.set(confettiScale, confettiScale, confettiScale);
        dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, dummy.matrix);
      }
      confettiMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Camera Flashes across stands (skip loop & GPU upload completely when crowd FX are hidden)
    flashMesh.visible = showCrowdFx;
    if (showCrowdFx) {
      for (let i = 0; i < FLASH_COUNT; i++) {
        const sp = flashSpots[i];
        const flashIsAway = isSplitNeutral ? sp.x > 0 : sp.x > dims.standInnerX * 0.82;
        const flashCelebrating = (isHomeGoal && !flashIsAway) || (isAwayGoal && flashIsAway);
        const flashConceding = (isHomeGoal && flashIsAway) || (isAwayGoal && !flashIsAway);
        const v = Math.sin(tSec * sp.speed + sp.phase);
        const threshold = flashCelebrating
          ? 0.68
          : flashConceding
          ? 0.97
          : isWC || isLegendMode
          ? 0.76
          : !opts.isDaytime
          ? 0.84
          : 0.92;
        const active = v > threshold;
        const s = active
          ? ((v - threshold) / (1 - threshold)) *
            (flashCelebrating
              ? 1.55
              : flashConceding
              ? 0.45
              : isWC || isLegendMode
              ? 1.4
              : !opts.isDaytime
              ? 1.25
              : 0.9)
          : 0;
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.rotation.set(0, tSec * 4, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        flashMesh.setMatrixAt(i, dummy.matrix);
      }
      flashMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Tier 1 Broadcast Motion (Overhead 4-Cable Spidercam, Goal-End Jib Cranes & Uplink Tally Pulse)
    if (tallyLedMats.length > 0) {
      const pulseOn = Math.sin(tSec * (opts.isLive ? 7.5 : 3.2)) > -0.2;
      if (pulseOn !== lastTallyPulseOn) {
        lastTallyPulseOn = pulseOn;
        const tallyHex = pulseOn ? '#EF4444' : '#7F1D1D';
        for (let i = 0; i < tallyLedMats.length; i++) {
          tallyLedMats[i].color.set(tallyHex);
        }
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

    // 6. Dynamic Matchday Weather (Rain streaks + wet-turf sheen, Winter snow, Volumetric Floodlight Beams)
    const activeWeather: MatchdayWeatherType = opts.emptyBowl ? 'clear' : opts.weather ?? 'clear';
    if (activeWeather !== currentWeather) {
      updateLightingForTimeOfDay(scene, currentLightingMode, activeWeather);
    }
    const isRain = activeWeather === 'rain';
    const isSnow = activeWeather === 'snow';
    const isHaze = activeWeather === 'floodlight_haze';

    rainLines.visible = isRain;
    if (isRain) {
      const attr = rainGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const y = weatherMaxY - ((rainSeedY[i] + tSec * rainSpeed[i]) % weatherMaxY);
        const x = rainSeedX[i] + (weatherMaxY - y) * 0.08;
        const z = rainSeedZ[i];
        const idx = i * 6;
        arr[idx] = x;
        arr[idx + 1] = y;
        arr[idx + 2] = z;
        arr[idx + 3] = x + 0.16;
        arr[idx + 4] = y - 1.45;
        arr[idx + 5] = z;
      }
      attr.needsUpdate = true;
    }

    snowPoints.visible = isSnow;
    if (isSnow) {
      const attr = snowGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < SNOW_COUNT; i++) {
        const y = weatherMaxY - ((snowSeedY[i] + tSec * 3.1) % weatherMaxY);
        const idx = i * 3;
        arr[idx] = snowSeedX[i] + Math.sin(tSec * 1.4 + snowPhase[i]) * 1.4;
        arr[idx + 1] = y;
        arr[idx + 2] = snowSeedZ[i] + Math.cos(tSec * 1.1 + snowPhase[i]) * 1.1;
      }
      attr.needsUpdate = true;
    }

    // Wet-turf sheen in rain / frosty snow dusting in winter (only mutate material colors on state transition)
    const pitchWeatherKey = isRain ? (opts.isDaytime ? 'rain-d' : 'rain-n') : isSnow ? 'snow' : 'clear';
    if (pitchWeatherKey !== lastPitchWeatherState) {
      lastPitchWeatherState = pitchWeatherKey;
      if (isRain) {
        pitchWeatherSheen.visible = true;
        pitchWeatherSheenMat.color.set(opts.isDaytime ? '#94C5E0' : '#7BAFD4');
        pitchWeatherSheenMat.opacity = opts.isDaytime ? 0.12 : 0.16;
        pitchMat.color.set('#C8DDD8');
      } else if (isSnow) {
        pitchWeatherSheen.visible = true;
        pitchWeatherSheenMat.color.set('#F1F5F9');
        pitchWeatherSheenMat.opacity = 0.24;
        pitchMat.color.set('#E2EEF6');
      } else {
        pitchWeatherSheen.visible = false;
        pitchMat.color.set('#FFFFFF');
      }
    }

    // Volumetric floodlight beams in haze (any time of day), night rain, night derby, or goal light show
    const goalAllowed =
      (isHomeGoal || (isAwayGoal && isWC)) && !isStadiumBan && !isUltraStrike && !opts.emptyBowl;
    const goalLightShowActive = goalAllowed && isCommercialLightShow;
    const showBeams =
      !opts.emptyBowl &&
      (isHaze ||
        (!opts.isDaytime && (isRain || opts.isDerby || goalLightShowActive)) ||
        (currentLightingMode === 'dusk' && (isRain || opts.isDerby)));
    floodlightBeamGroup.visible = showBeams;
    if (showBeams) {
      const beamPulse = goalLightShowActive ? 0.055 * (0.5 + 0.5 * Math.sin(tSec * 14)) : 0;
      const baseBeamOpacity = isHaze
        ? currentLightingMode === 'night'
          ? 0.105
          : currentLightingMode === 'dusk'
          ? 0.078
          : 0.048
        : isRain
        ? 0.045
        : 0.055;
      floodlightBeamMat.opacity = baseBeamOpacity + beamPulse;
    }

    // 7. Commercialized Goal-Moment Floodlight Flicker / Strobe (strictly Tier 1-2 & World Cup only)
    if (goalLightShowActive) {
      lastLampIntensityStrobe = true;
      const flash = 0.5 + 0.5 * Math.sin(tSec * 16);
      sunLight.intensity = baseSunIntensity + flash * 0.34;
      ambientLight.intensity = baseAmbientIntensity + flash * 0.14;
      const lampHex = flash > 0.55 ? '#FFFFFF' : '#FEF08A';
      if (lampHex !== lastLampHex) {
        lastLampHex = lampHex;
        for (let i = 0; i < floodlightGlowMaterials.length; i++) {
          floodlightGlowMaterials[i].color.set(lampHex);
        }
      }
    } else {
      if (lastLampIntensityStrobe) {
        lastLampIntensityStrobe = false;
        sunLight.intensity = baseSunIntensity;
        ambientLight.intensity = baseAmbientIntensity;
      }
      const floodlightsLit = currentLightingMode !== 'day' || isRain || isSnow || isHaze;
      const steadyLampHex = floodlightsLit ? '#FEF08A' : '#E2E8F0';
      if (steadyLampHex !== lastLampHex) {
        lastLampHex = steadyLampHex;
        for (let i = 0; i < floodlightGlowMaterials.length; i++) {
          floodlightGlowMaterials[i].color.set(steadyLampHex);
        }
      }
    }
  };

  // =========================================================================
  // 9. LIVE 11v11 ARTICULATED 3D PLAYERS, REFEREE, BALL, SHOT ARC & MOWER
  // =========================================================================
  const playersGroup = new THREE.Group();
  const sharedPlayerGeos: SharedPlayerGeos = (() => {
    const mkBox = (s: readonly [number, number, number]) =>
      trackGeo(new THREE.BoxGeometry(s[0], s[1], s[2]));
    return {
      shadow: trackGeo(new THREE.CircleGeometry(PLAYER_3D_METRICS.shadowRadius * 0.90, 14)),
      groundRingOuter: trackGeo(
        new THREE.RingGeometry(
          PLAYER_3D_METRICS.shadowRadius * 0.90,
          PLAYER_3D_METRICS.shadowRadius * 1.04,
          18
        )
      ),
      groundRingInner: trackGeo(
        new THREE.RingGeometry(
          PLAYER_3D_METRICS.shadowRadius * 0.78,
          PLAYER_3D_METRICS.shadowRadius * 0.90,
          18
        )
      ),
      thighCuff: mkBox(RETRO_PLAYER_STYLE.thighSize),
      kneeJoint: mkBox(RETRO_PLAYER_STYLE.kneeSize),
      shin: mkBox(RETRO_PLAYER_STYLE.shinSize),
      sockCuff: mkBox(RETRO_PLAYER_STYLE.sockCuffSize),
      boot: mkBox(RETRO_PLAYER_STYLE.bootSize),
      bootSole: mkBox(RETRO_PLAYER_STYLE.bootSoleSize),
      shorts: mkBox(RETRO_PLAYER_STYLE.shortsSize),
      waistBand: mkBox(RETRO_PLAYER_STYLE.waistBandSize),
      torso: mkBox(RETRO_PLAYER_STYLE.torsoSize),
      collar: mkBox(RETRO_PLAYER_STYLE.collarSize),
      neck: mkBox(RETRO_PLAYER_STYLE.neckSize),
      shoulderCap: mkBox(RETRO_PLAYER_STYLE.shoulderSize),
      sleeveUpper: mkBox(RETRO_PLAYER_STYLE.sleeveUpperSize),
      sleeveCuff: mkBox(RETRO_PLAYER_STYLE.sleeveCuffSize),
      forearm: mkBox(RETRO_PLAYER_STYLE.forearmSize),
      hand: mkBox(RETRO_PLAYER_STYLE.handSize),
      arm: mkBox(RETRO_PLAYER_STYLE.fullArmSize),
      head: mkBox(RETRO_PLAYER_STYLE.headSize),
      hair: mkBox(RETRO_PLAYER_STYLE.hairCrownSize),
      hairBack: mkBox(RETRO_PLAYER_STYLE.hairBackSize),
      hairFringe: mkBox(RETRO_PLAYER_STYLE.hairFringeSize),
      eye: mkBox(RETRO_PLAYER_STYLE.eyeSize),
      inkOutlineMat: trackMat(
        new THREE.MeshBasicMaterial({
          color: RETRO_PLAYER_STYLE.outlineColor,
          side: THREE.BackSide,
        })
      ),
      eyeMat: trackMat(new THREE.MeshBasicMaterial({ color: RETRO_PLAYER_STYLE.eyeColor })),
    };
  })();
  const playerShadowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#1E2B20', transparent: true, opacity: 0.24, depthWrite: false })
  );
  const playerGroundRingOuterMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#1B2620', transparent: true, opacity: 0.13, depthWrite: false })
  );
  const playerGroundRingInnerMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#EAE5DA', transparent: true, opacity: 0.15, depthWrite: false })
  );
  const hairMatDark = makeToon(RETRO_PLAYER_STYLE.hairPalette[0]);
  const hairMatBrown = makeToon(RETRO_PLAYER_STYLE.hairPalette[1]);
  const hairMatChestnut = makeToon(RETRO_PLAYER_STYLE.hairPalette[2]);
  const hairMatBlonde = makeToon(RETRO_PLAYER_STYLE.hairPalette[3]);
  const hairPalette = [hairMatDark, hairMatBrown, hairMatChestnut, hairMatBlonde, hairMatDark];
  const bootMat = makeToon(RETRO_PLAYER_STYLE.bootColor);
  const bootSoleMat = makeToon(RETRO_PLAYER_STYLE.bootSoleColor);

  const defaultHomeShortsHex =
    bannerTheme.secondary === bannerTheme.primary ? '#FFFFFF' : bannerTheme.secondary;
  const syncPixelPlayerSprite = (
    actor: Player3DHandle | TouchlineActor3DHandle,
    view: PixelSpriteView,
    pose: PixelSpritePose,
    flipX: boolean,
    camYawRad: number,
    camTiltXRad: number,
    cardColor?: 'yellow' | 'red' | null,
    propRaised?: boolean
  ) => {
    const mesh = actor.pixelSpriteMesh;
    const mat = actor.pixelSpriteMat;
    const pal = actor.pixelPalette;
    if (!mesh || !mat || !pal) return;
    mesh.rotation.set(camTiltXRad, camYawRad, 0);
    mesh.scale.set(flipX ? -1 : 1, 1, 1);
    const nextCard = cardColor ?? null;
    const nextRaised = Boolean(propRaised);
    const stateKey = `${view}|${pose}|${nextCard ?? ''}|${nextRaised ? 1 : 0}`;
    if (actor.pixelLastKey !== stateKey) {
      actor.pixelLastKey = stateKey;
      const tex = pixelSpriteCache.getTexture(view, pose, {
        ...pal,
        cardColor: nextCard,
        propRaised: nextRaised,
      });
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
    }
  };

  const syncCrewPixelSprites = (
    camYawRad: number,
    camTiltXRad: number,
    camDirX: number,
    camDirZ: number,
    elapsedSec: number,
    isLive: boolean,
    isGoal: boolean,
    emptyBowl = false
  ) => {
    if (emptyBowl) {
      crewSpritesGroup.visible = false;
      return;
    }
    for (let i = 0; i < crewPixelActors.length; i++) {
      const entry = crewPixelActors[i];
      if (entry.ownerRoot && !entry.ownerRoot.visible) {
        entry.mesh.visible = false;
        continue;
      }
      entry.mesh.visible = true;
      const goalBoost = entry.isSteward && isGoal ? 1.5 : 1.0;
      const bob =
        Math.sin(elapsedSec * entry.bobFreq * goalBoost + entry.phase) *
        entry.bobAmp *
        (isLive ? 1.2 : 0.75);
      entry.mesh.position.y = entry.baseY + bob;
      entry.mesh.rotation.set(camTiltXRad, camYawRad, 0);

      const sel = selectPixelSpriteState({
        facingRad: entry.facingRad,
        camDirX,
        camDirZ,
        speed: 0,
        stridePhase: 0,
        kickTimer: 0,
        diveBlend: 0,
        armsUp: 0,
        role: entry.palette.role,
      });
      entry.mesh.scale.set(sel.flipX ? -entry.scale : entry.scale, entry.scale, 1);

      const key = `${sel.view}|${entry.palette.role}|${entry.palette.jerseyHex}`;
      if (entry.lastKey !== key) {
        entry.lastKey = key;
        const tex = pixelSpriteCache.getTexture(sel.view, 'idle', entry.palette);
        if (entry.mat.map !== tex) {
          entry.mat.map = tex;
          entry.mat.needsUpdate = true;
        }
      }
    }
  };

  const homePlayers: Player3DHandle[] = [];
  const awayPlayers: Player3DHandle[] = [];
  for (let i = 0; i < 11; i++) {
    const homeSkin = SKIN_HEX[(i * 3) % SKIN_HEX.length];
    const homeHair = RETRO_PLAYER_STYLE.hairPalette[i % hairPalette.length % RETRO_PLAYER_STYLE.hairPalette.length];
    const hp = buildCompositePlayer3D(
      'home',
      i === 0,
      bannerTheme.primary,
      bannerTheme.secondary,
      '#DC2626',
      '#FFFFFF',
      homeSkin,
      toonGrad,
      trackMat,
      sharedPlayerGeos,
      playerShadowMat,
      playerGroundRingOuterMat,
      playerGroundRingInnerMat,
      hairPalette[i % hairPalette.length],
      bootMat,
      bootSoleMat
    );
    attachPixelPlayerSprite(
      hp,
      {
        role: i === 0 ? 'gk' : 'outfield',
        jerseyHex: i === 0 ? '#F59E0B' : bannerTheme.primary,
        jerseySecondaryHex: i === 0 ? '#FEF3C7' : bannerTheme.secondary,
        shortsHex: i === 0 ? '#0F172A' : defaultHomeShortsHex,
        sockHex: i === 0 ? '#0F172A' : RETRO_PLAYER_STYLE.defaultSockColor,
        skinHex: homeSkin,
        hairHex: homeHair,
        gloveHex: '#F8FAFC',
      },
      pixelSpriteGeo,
      pixelSpriteCache,
      trackMat,
      undefined,
      initialPixelAmbientHex,
      pixelSpriteMaterials
    );
    homePlayers.push(hp);
    playersGroup.add(hp.group);

    const awaySkin = SKIN_HEX[(i * 5 + 1) % SKIN_HEX.length];
    const awayHair =
      RETRO_PLAYER_STYLE.hairPalette[(i + 2) % hairPalette.length % RETRO_PLAYER_STYLE.hairPalette.length];
    const ap = buildCompositePlayer3D(
      'away',
      i === 0,
      bannerTheme.primary,
      bannerTheme.secondary,
      '#DC2626',
      '#FFFFFF',
      awaySkin,
      toonGrad,
      trackMat,
      sharedPlayerGeos,
      playerShadowMat,
      playerGroundRingOuterMat,
      playerGroundRingInnerMat,
      hairPalette[(i + 2) % hairPalette.length],
      bootMat,
      bootSoleMat
    );
    attachPixelPlayerSprite(
      ap,
      {
        role: i === 0 ? 'gk' : 'outfield',
        jerseyHex: i === 0 ? '#38BDF8' : '#DC2626',
        jerseySecondaryHex: i === 0 ? '#E0F2FE' : '#FFFFFF',
        shortsHex: i === 0 ? '#0F172A' : '#FFFFFF',
        sockHex: i === 0 ? '#0F172A' : RETRO_PLAYER_STYLE.defaultSockColor,
        skinHex: awaySkin,
        hairHex: awayHair,
        gloveHex: '#FEF08A',
      },
      pixelSpriteGeo,
      pixelSpriteCache,
      trackMat,
      undefined,
      initialPixelAmbientHex,
      pixelSpriteMaterials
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
    bootMat,
    bootSoleMat
  );
  attachPixelPlayerSprite(
    referee,
    {
      role: 'referee',
      jerseyHex: '#FACC15',
      trimHex: '#0F172A',
      shortsHex: '#0F172A',
      sockHex: '#0F172A',
      skinHex: SKIN_HEX[1],
      hairHex: RETRO_PLAYER_STYLE.hairPalette[0],
    },
    pixelSpriteGeo,
    pixelSpriteCache,
    trackMat,
    undefined,
    initialPixelAmbientHex,
    pixelSpriteMaterials
  );
  const refereeCardMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide })
  );
  const refereeCardMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.025)),
    refereeCardMat
  );
  refereeCardMesh.position.set(0.02, -0.58, 0.08);
  refereeCardMesh.visible = false;
  referee.rightArmPivot.add(refereeCardMesh);
  playersGroup.add(referee.group);

  // =========================================================================
  // 9A. TOUCHLINE ACTORS: LINESMEN, HEAD COACHES, FOURTH OFFICIAL, WARMUP SUBS & BENCH
  // =========================================================================
  const checkeredFlagTex = createCheckeredFlagTexture();
  if (checkeredFlagTex) trackTex(checkeredFlagTex);
  const flagStickMat = makeToon('#E2E8F0');
  const flagClothMat = trackMat(
    new THREE.MeshBasicMaterial(
      checkeredFlagTex
        ? { map: checkeredFlagTex, side: THREE.DoubleSide }
        : { color: '#FACC15', side: THREE.DoubleSide }
    )
  );
  const linesmanNorth = buildLinesman3D(
    SKIN_HEX[0],
    toonGrad,
    trackGeo,
    trackMat,
    sharedPlayerGeos,
    playerShadowMat,
    hairMatBrown,
    bootMat,
    flagStickMat,
    flagClothMat
  );
  const linesmanSouth = buildLinesman3D(
    SKIN_HEX[2],
    toonGrad,
    trackGeo,
    trackMat,
    sharedPlayerGeos,
    playerShadowMat,
    hairMatDark,
    bootMat,
    flagStickMat,
    flagClothMat
  );
  attachPixelPlayerSprite(
    linesmanNorth,
    {
      role: 'linesman',
      jerseyHex: '#FACC15',
      trimHex: '#F97316',
      shortsHex: '#0F172A',
      sockHex: '#0F172A',
      skinHex: SKIN_HEX[0],
      hairHex: RETRO_PLAYER_STYLE.hairPalette[1],
    },
    pixelSpriteGeo,
    pixelSpriteCache,
    trackMat,
    undefined,
    initialPixelAmbientHex,
    pixelSpriteMaterials
  );
  attachPixelPlayerSprite(
    linesmanSouth,
    {
      role: 'linesman',
      jerseyHex: '#FACC15',
      trimHex: '#F97316',
      shortsHex: '#0F172A',
      sockHex: '#0F172A',
      skinHex: SKIN_HEX[2],
      hairHex: RETRO_PLAYER_STYLE.hairPalette[0],
    },
    pixelSpriteGeo,
    pixelSpriteCache,
    trackMat,
    undefined,
    initialPixelAmbientHex,
    pixelSpriteMaterials
  );
  const linesmen: [Linesman3DHandle, Linesman3DHandle] = [linesmanNorth, linesmanSouth];
  playersGroup.add(linesmanNorth.group, linesmanSouth.group);

  // Two Head Coaches pacing inside the North Technical Areas
  const coachHome = buildCoach3D(
    'home',
    bannerTheme.primary,
    SKIN_HEX[1],
    toonGrad,
    trackGeo,
    trackMat,
    sharedPlayerGeos,
    playerShadowMat,
    hairMatDark,
    bootMat
  );
  const coachAway = buildCoach3D(
    'away',
    '#DC2626',
    SKIN_HEX[3],
    toonGrad,
    trackGeo,
    trackMat,
    sharedPlayerGeos,
    playerShadowMat,
    hairMatBrown,
    bootMat
  );
  attachPixelPlayerSprite(
    coachHome,
    {
      role: 'coach',
      jerseyHex: bannerTheme.primary,
      shortsHex: '#1E293B',
      sockHex: '#1E293B',
      skinHex: SKIN_HEX[1],
      hairHex: RETRO_PLAYER_STYLE.hairPalette[0],
      trimHex: '#FFFFFF',
    },
    pixelSpriteGeo,
    pixelSpriteCache,
    trackMat,
    undefined,
    initialPixelAmbientHex,
    pixelSpriteMaterials
  );
  attachPixelPlayerSprite(
    coachAway,
    {
      role: 'coach',
      jerseyHex: '#DC2626',
      shortsHex: '#1E293B',
      sockHex: '#1E293B',
      skinHex: SKIN_HEX[3],
      hairHex: RETRO_PLAYER_STYLE.hairPalette[1],
      trimHex: '#FFFFFF',
    },
    pixelSpriteGeo,
    pixelSpriteCache,
    trackMat,
    undefined,
    initialPixelAmbientHex,
    pixelSpriteMaterials
  );
  const coaches: [Coach3DHandle, Coach3DHandle] = [coachHome, coachAway];
  playersGroup.add(coachHome.group, coachAway.group);

  // Fourth Official between the two dugouts with glowing LED Substitution Board
  const ledSubTex = createLedSubBoardTexture();
  if (ledSubTex) trackTex(ledSubTex);
  const fourthOfficial = buildFourthOfficial3D(
    SKIN_HEX[4],
    toonGrad,
    trackGeo,
    trackMat,
    sharedPlayerGeos,
    playerShadowMat,
    hairMatDark,
    bootMat,
    ledSubTex
  );
  attachPixelPlayerSprite(
    fourthOfficial,
    {
      role: 'fourth_official',
      jerseyHex: '#1E293B',
      trimHex: '#FACC15',
      shortsHex: '#0F172A',
      sockHex: '#0F172A',
      skinHex: SKIN_HEX[4],
      hairHex: RETRO_PLAYER_STYLE.hairPalette[0],
    },
    pixelSpriteGeo,
    pixelSpriteCache,
    trackMat,
    undefined,
    initialPixelAmbientHex,
    pixelSpriteMaterials
  );
  playersGroup.add(fourthOfficial.group);

  // Four Animated Warming-Up Substitutes (2 Home in lime bibs, 2 Away in orange bibs)
  const homeDefaultShorts =
    bannerTheme.secondary === bannerTheme.primary ? '#FFFFFF' : bannerTheme.secondary;
  const warmupSubs: WarmupSub3DHandle[] = [
    buildWarmupSub3D(
      'home',
      bannerTheme.primary,
      homeDefaultShorts,
      SKIN_HEX[0],
      toonGrad,
      trackMat,
      sharedPlayerGeos,
      playerShadowMat,
      hairMatDark,
      bootMat
    ),
    buildWarmupSub3D(
      'home',
      bannerTheme.primary,
      homeDefaultShorts,
      SKIN_HEX[2],
      toonGrad,
      trackMat,
      sharedPlayerGeos,
      playerShadowMat,
      hairMatBlonde,
      bootMat
    ),
    buildWarmupSub3D(
      'away',
      '#DC2626',
      '#1E293B',
      SKIN_HEX[1],
      toonGrad,
      trackMat,
      sharedPlayerGeos,
      playerShadowMat,
      hairMatBrown,
      bootMat
    ),
    buildWarmupSub3D(
      'away',
      '#DC2626',
      '#1E293B',
      SKIN_HEX[4],
      toonGrad,
      trackMat,
      sharedPlayerGeos,
      playerShadowMat,
      hairMatDark,
      bootMat
    ),
  ];
  const subConfigs: Array<{ skin: string; hair: string; side: 'home' | 'away' }> = [
    { skin: SKIN_HEX[0], hair: RETRO_PLAYER_STYLE.hairPalette[0], side: 'home' },
    { skin: SKIN_HEX[2], hair: RETRO_PLAYER_STYLE.hairPalette[3], side: 'home' },
    { skin: SKIN_HEX[1], hair: RETRO_PLAYER_STYLE.hairPalette[1], side: 'away' },
    { skin: SKIN_HEX[4], hair: RETRO_PLAYER_STYLE.hairPalette[0], side: 'away' },
  ];
  warmupSubs.forEach((sub, idx) => {
    const sc = subConfigs[idx];
    attachPixelPlayerSprite(
      sub,
      {
        role: 'sub',
        jerseyHex: sc.side === 'home' ? bannerTheme.primary : '#C64C4C',
        bibHex: sc.side === 'home' ? '#98C456' : '#D5844A',
        trimHex: sc.side === 'home' ? bannerTheme.primary : '#C64C4C',
        shortsHex: sc.side === 'home' ? homeDefaultShorts : '#252E3D',
        sockHex: sc.side === 'home' ? bannerTheme.primary : '#C64C4C',
        skinHex: sc.skin,
        hairHex: sc.hair,
      },
      pixelSpriteGeo,
      pixelSpriteCache,
      trackMat,
      undefined,
      initialPixelAmbientHex,
      pixelSpriteMaterials
    );
    playersGroup.add(sub.group);
  });

  // Populated Seated Dugout Bench Figures (3 Home + 3 Away as softened pixel-art sprites tucked cleanly under the canopy)
  const dugoutBenchY = 0.08;
  const dugoutBenchZ = -(dims.pitchHalfZ + 0.96) - 0.04;
  const benchOffsets = [-0.95, 0.0, 0.95];
  const dugoutHomePixelActors: CrewPixelActor[] = [];
  const dugoutAwayPixelActors: CrewPixelActor[] = [];
  for (let bIdx = 0; bIdx < 3; bIdx++) {
    dugoutHomePixelActors.push(
      registerCrewPixelActor({
        x: -4.65 + benchOffsets[bIdx],
        y: dugoutBenchY,
        z: dugoutBenchZ,
        facingRad: 0,
        scale: 0.74,
        bobAmp: 0.008,
        bobFreq: 1.5 + bIdx * 0.2,
        ownerRoot: playersGroup,
        palette: {
          role: bIdx === 2 ? 'coach' : 'sub',
          jerseyHex: bannerTheme.primary,
          bibHex: '#92BD5A',
          shortsHex: '#202938',
          sockHex: '#202938',
          skinHex: SKIN_HEX[(bIdx * 2 + 1) % SKIN_HEX.length],
          hairHex: RETRO_PLAYER_STYLE.hairPalette[bIdx % RETRO_PLAYER_STYLE.hairPalette.length],
          trimHex: '#E8E6DE',
        },
      })
    );
    dugoutAwayPixelActors.push(
      registerCrewPixelActor({
        x: 4.65 + benchOffsets[bIdx],
        y: dugoutBenchY,
        z: dugoutBenchZ,
        facingRad: 0,
        scale: 0.74,
        bobAmp: 0.008,
        bobFreq: 1.6 + bIdx * 0.2,
        ownerRoot: playersGroup,
        palette: {
          role: bIdx === 0 ? 'coach' : 'sub',
          jerseyHex: '#C64C4C',
          bibHex: '#D5844A',
          shortsHex: '#202938',
          sockHex: '#202938',
          skinHex: SKIN_HEX[(bIdx * 3 + 2) % SKIN_HEX.length],
          hairHex: RETRO_PLAYER_STYLE.hairPalette[(bIdx + 2) % RETRO_PLAYER_STYLE.hairPalette.length],
          trimHex: '#E8E6DE',
        },
      })
    );
  }

  // Tier-scaled Ball Kids crouching behind endlines/corners with spare match balls (6 T1, 4 T2-3, 0 below)
  const ballKidsGroup = new THREE.Group();
  ballKidsGroup.name = 'ball-kids-group';
  scene.add(ballKidsGroup);
  footballPitchProps.push(ballKidsGroup);
  const ballKidCount = resolveBallKidCount(config.club.tier, dims.isAmateurGround);
  if (ballKidCount > 0) {
    const bkBallMat = makeToon('#DFDDD4');
    const bkBallGeo = trackGeo(new THREE.SphereGeometry(0.145, 7, 7));
    const bkShadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#1E2822',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    );
    const bkShadowGeo = trackGeo(new THREE.CircleGeometry(0.24, 10));
    const bkEndX = dims.pitchHalfX + (dims.isOvalTrackBowl ? 1.15 : 0.72);
    const bkNorthZ = -(dims.pitchHalfZ + (dims.isOvalTrackBowl ? 1.05 : 0.76));
    const bkSouthZ = dims.pitchHalfZ + (dims.isOvalTrackBowl ? 1.05 : 0.72);
    const bkPositions: Array<[number, number, number]> =
      ballKidCount >= 6
        ? [
            [-bkEndX, -3.2, Math.PI * 0.5],
            [-bkEndX, 3.2, Math.PI * 0.5],
            [bkEndX, -3.2, -Math.PI * 0.5],
            [bkEndX, 3.2, -Math.PI * 0.5],
            [-dims.pitchHalfX * 0.72, bkSouthZ, Math.PI],
            [dims.pitchHalfX * 0.72, bkSouthZ, Math.PI],
          ]
        : [
            [-bkEndX, -3.4, Math.PI * 0.5],
            [bkEndX, -3.4, -Math.PI * 0.5],
            [-dims.pitchHalfX * 0.68, bkNorthZ, 0],
            [dims.pitchHalfX * 0.68, bkSouthZ, Math.PI],
          ];
    for (let k = 0; k < bkPositions.length; k++) {
      const [kx, kz, kRot] = bkPositions[k];
      const kidBase = new THREE.Group();
      kidBase.position.set(kx, 0, kz);
      const bkShadow = new THREE.Mesh(bkShadowGeo, bkShadowMat);
      bkShadow.rotation.x = -Math.PI / 2;
      bkShadow.position.y = 0.015;
      const spareBall = new THREE.Mesh(bkBallGeo, bkBallMat);
      spareBall.position.set(Math.sin(kRot) * 0.28, 0.145, Math.cos(kRot) * 0.28);
      kidBase.add(bkShadow, spareBall);
      ballKidsGroup.add(kidBase);

      registerCrewPixelActor({
        x: kx,
        y: 0,
        z: kz,
        facingRad: kRot,
        scale: 0.78,
        bobAmp: 0.01,
        bobFreq: 2.0,
        ownerRoot: kidBase,
        palette: {
          role: 'ball_kid',
          jerseyHex: bannerTheme.primary,
          bibHex: '#92BD5A',
          shortsHex: '#202938',
          sockHex: '#202938',
          skinHex: SKIN_HEX[(k * 2) % SKIN_HEX.length],
          hairHex: RETRO_PLAYER_STYLE.hairPalette[k % RETRO_PLAYER_STYLE.hairPalette.length],
          trimHex: '#E8E6DE',
        },
      });
    }
  }

  // Checkered Retro 3D Soccer Ball with Dark Ink Outline + Ground Shadow
  const ballGroup = new THREE.Group();
  const matchBallTex = createRetroFootballTexture();
  if (matchBallTex) trackTex(matchBallTex);
  const ballMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(RETRO_PLAYER_STYLE.ballRadius, 12, 10)),
    trackMat(
      new THREE.MeshToonMaterial(
        matchBallTex
          ? { color: '#FFFFFF', map: matchBallTex, gradientMap: toonGrad }
          : { color: '#FFFFFF', gradientMap: toonGrad }
      )
    )
  );
  addInkOutline(ballMesh, sharedPlayerGeos.inkOutlineMat, RETRO_PLAYER_STYLE.ballOutlineScale);
  const ballShadow = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.26, 8)),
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

  // =========================================================================
  // 9B. 3D TACTICAL TURF OVERLAY (Formation Links, Pressing Line & Zone Wash)
  // =========================================================================
  const tacticalOverlayGroup = new THREE.Group();
  tacticalOverlayGroup.visible = false;

  // 11 formation links (22 vertices) connecting Home backline, midfield, frontline & spine
  const TACTICAL_LINKS: ReadonlyArray<readonly [number, number]> = [
    [1, 2],
    [2, 3],
    [3, 4],
    [5, 6],
    [6, 7],
    [5, 7],
    [8, 10],
    [9, 10],
    [2, 6],
    [3, 6],
    [6, 10],
  ];
  const tactLinkPositions = new Float32Array(TACTICAL_LINKS.length * 2 * 3);
  const tactLinkGeo = trackGeo(new THREE.BufferGeometry());
  tactLinkGeo.setAttribute('position', new THREE.BufferAttribute(tactLinkPositions, 3));
  const tactLinkMat = trackMat(
    new THREE.LineBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  const tactLinkLines = new THREE.LineSegments(tactLinkGeo, tactLinkMat);
  tactLinkLines.frustumCulled = false;
  tacticalOverlayGroup.add(tactLinkLines);

  // Pressing engagement threshold line spanning touchline-to-touchline
  const pressLinePositions = new Float32Array(2 * 3);
  const pressLineGeo = trackGeo(new THREE.BufferGeometry());
  pressLineGeo.setAttribute('position', new THREE.BufferAttribute(pressLinePositions, 3));
  const pressLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: '#F97316',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  const pressLine = new THREE.Line(pressLineGeo, pressLineMat);
  pressLine.frustumCulled = false;
  tacticalOverlayGroup.add(pressLine);

  // Translucent tactical zone wash (high-press zone or deep compact shell)
  const pressZoneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 0,
      polygonOffsetUnits: -2,
    })
  );
  const pressZoneMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1, dims.pitchHalfZ * 1.94)), pressZoneMat);
  pressZoneMesh.rotation.x = -Math.PI / 2;
  pressZoneMesh.position.y = 0.05;
  tacticalOverlayGroup.add(pressZoneMesh);

  // Subtle tactical ring halos beneath Home outfield players (indices 1..10)
  const tactHaloGeo = trackGeo(new THREE.RingGeometry(0.46, 0.62, 16));
  const tactHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const tactHalos: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const h = new THREE.Mesh(tactHaloGeo, tactHaloMat);
    h.rotation.x = -Math.PI / 2;
    h.position.y = 0.058;
    tactHalos.push(h);
    tacticalOverlayGroup.add(h);
  }
  playersGroup.add(tacticalOverlayGroup);

  const updateTacticalOverlay = (
    visible: boolean,
    profile: TacticalPhilosophy3DProfile,
    homeKin: ReadonlyArray<Player3DRuntimeKinematics>
  ) => {
    tacticalOverlayGroup.visible = visible;
    if (!visible || homeKin.length < 11) return;

    tactLinkMat.color.set(profile.accentHex);
    pressLineMat.color.set(profile.accentHex);
    pressZoneMat.color.set(profile.accentHex);
    tactHaloMat.color.set(profile.accentHex);

    const linkAttr = tactLinkGeo.attributes.position as THREE.BufferAttribute;
    const linkArr = linkAttr.array as Float32Array;
    for (let i = 0; i < TACTICAL_LINKS.length; i++) {
      const a = homeKin[TACTICAL_LINKS[i][0]];
      const b = homeKin[TACTICAL_LINKS[i][1]];
      const o = i * 6;
      linkArr[o] = a.x;
      linkArr[o + 1] = 0.062;
      linkArr[o + 2] = a.z;
      linkArr[o + 3] = b.x;
      linkArr[o + 4] = 0.062;
      linkArr[o + 5] = b.z;
    }
    linkAttr.needsUpdate = true;

    for (let i = 0; i < 10; i++) {
      const p = homeKin[i + 1];
      tactHalos[i].position.set(p.x, 0.058, p.z);
    }

    const lineX = profile.pressLineX * dims.pitchHalfX;
    const pAttr = pressLineGeo.attributes.position as THREE.BufferAttribute;
    const pArr = pAttr.array as Float32Array;
    pArr[0] = lineX;
    pArr[1] = 0.068;
    pArr[2] = -dims.pitchHalfZ * 0.97;
    pArr[3] = lineX;
    pArr[4] = 0.068;
    pArr[5] = dims.pitchHalfZ * 0.97;
    pAttr.needsUpdate = true;

    // For deep-block tactics highlight the compact defending zone; for high-press highlight the pressing trap zone
    const isDeepBlock = profile.key === 'low_block' || profile.key === 'direct_counter';
    const zoneStartX = isDeepBlock ? -dims.pitchHalfX : lineX;
    const zoneEndX = isDeepBlock ? lineX : dims.pitchHalfX;
    const zoneWidth = Math.max(1.2, zoneEndX - zoneStartX);
    pressZoneMesh.scale.set(zoneWidth, 1, 1);
    pressZoneMesh.position.set((zoneStartX + zoneEndX) * 0.5, 0.05, 0);
  };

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
  const updateLightingForTimeOfDay = (
    targetScene: THREE.Scene,
    timeOrIsDay: boolean | MatchTimeOfDay,
    weather?: MatchdayWeatherType
  ) => {
    const mode: MatchTimeOfDay =
      typeof timeOrIsDay === 'boolean' ? (timeOrIsDay ? 'day' : 'night') : timeOrIsDay;
    const activeWeather: MatchdayWeatherType = weather ?? currentWeather;
    currentLightingMode = mode;
    currentWeather = activeWeather;
    lastIsDaytime = mode !== 'night';

    const isWcLight = Boolean(currentWorldCupActive || config.worldCupMode?.active);
    const mood = resolveLightingMoodProfile(mode, isWcLight, activeWeather);
    const isClearDay = mode === 'day' && activeWeather === 'clear';

    if (isClearDay) {
      targetScene.background = dayBgColor;
      targetScene.fog = new THREE.Fog(dayFogColor, mood.fogNear, mood.fogFar);
    } else if (mode === 'night' && activeWeather === 'clear') {
      targetScene.background = nightBgColor;
      targetScene.fog = new THREE.Fog(nightFogColor, mood.fogNear, mood.fogFar);
    } else {
      targetScene.background = new THREE.Color(mood.bgHex);
      targetScene.fog = new THREE.Fog(new THREE.Color(mood.fogHex), mood.fogNear, mood.fogFar);
    }

    baseAmbientIntensity = mood.ambientIntensity;
    ambientLight.intensity = baseAmbientIntensity;
    ambientLight.color.set(mood.ambientHex);
    hemiLight.intensity = mood.hemiIntensity;
    hemiLight.color.set(mood.hemiSkyHex);
    hemiLight.groundColor.set(mood.hemiGroundHex);
    baseSunIntensity = mood.sunIntensity;
    sunLight.intensity = baseSunIntensity;
    sunLight.color.set(mood.sunHex);
    sunLight.position.set(mood.sunPosition[0], mood.sunPosition[1], mood.sunPosition[2]);
    rimLight.intensity = mood.rimIntensity;
    rimLight.color.set(mood.rimHex);

    if (isClearDay) {
      groundMat.color.set(dims.isAmateurGround ? biomePal.amateurGroundHex : biomePal.groundHex);
      plazaMat.color.set(dims.isAmateurGround ? biomePal.amateurPlazaHex : biomePal.plazaHex);
      canopyMat.color.set(biomePal.canopyHex);
      if (campusCanopyAccentMat) {
        campusCanopyAccentMat.color.set(biomePal.canopyAccentHex || biomePal.canopyHex);
      }
    } else {
      groundMat.color.set(dims.isAmateurGround ? mood.groundAmateurHex : mood.groundHex);
      plazaMat.color.set(dims.isAmateurGround ? mood.plazaAmateurHex : mood.plazaHex);
      canopyMat.color.set(mood.canopyHex);
      if (campusCanopyAccentMat) {
        campusCanopyAccentMat.color.set(
          activeWeather === 'snow'
            ? mode === 'night'
              ? '#8CA6C2'
              : mode === 'dusk'
              ? '#CBD8E8'
              : '#EBF4FC'
            : mood.canopyHex
        );
      }
    }

    concreteStepMat.color.set(mood.concreteHex);
    rimSilverMat.color.set(mood.rimSilverHex);
    const roofDeckTint = resolveStadiumRoofSurfaceTint(activeRoofSurface, mode);
    roofMetalDeckMat.color.set(roofDeckTint.color);
    roofMetalDeckMat.emissive.set(roofDeckTint.emissive);
    roofMetalDeckMat.emissiveIntensity = roofDeckTint.emissiveIntensity;

    if (etfeShellMat) {
      etfeShellMat.emissiveIntensity = mood.etfeEmissiveIntensity;
    }
    for (const m of floodlightGlowMaterials) {
      m.color.set(mood.floodlightGlowHex);
    }
    for (const m of nightGlowMaterials) {
      if (lastScoreboardEmptyBowl && scoreboardHaloMats.includes(m)) {
        m.color.set('#1E293B');
      } else {
        m.color.set(mood.useNightGlowColor ? currentNightGlowHex : currentAccentPrimary);
      }
    }
    const spriteAmbientHex = resolvePixelSpriteAmbientTint(mode, activeWeather);
    for (const m of pixelSpriteMaterials) {
      m.color.set(spriteAmbientHex);
    }
    surroundingsRig.updateTimeOfDay(mode, isWcLight, activeWeather);
    exteriorRig.setNightLampPoolOpacity(mood.lampPoolOpacity);
  };

  const updateStadiumColors = (primary?: string, secondary?: string) => {
    const pal = resolveStadiumPalette(primary, secondary);
    currentAccentPrimary = pal.accentPrimary;
    currentNightGlowHex = pal.nightGlowHex;

    // 1. Exterior cladding / ETFE shell
    if (etfeShellMat && effectiveFacadeStyle === 'etfe_diamond_cushions') {
      const nextEtfeTex = trackTex(
        createEtfeDiamondTexture(
          pal.hasCustom ? pal.customPrimaryHex : iconic?.accentPrimary || bannerTheme.primary
        )
      );
      etfeShellMat.map = nextEtfeTex;
      etfeShellMat.emissive.set(
        safeHex(
          pal.hasCustom ? pal.nightGlowHex : iconic?.nightGlowColor || bannerTheme.primary,
          '#DC2626'
        )
      );
      etfeShellMat.needsUpdate = true;
      if (currentEtfeTex) {
        currentEtfeTex.dispose();
        releaseCanvasTextureMemory(currentEtfeTex);
      }
      currentEtfeTex = nextEtfeTex;
    } else if (!hasTexturedRegionalFacade || pal.hasCustom) {
      exteriorWallMat.color.set(pal.exteriorWallHex);
    }

    // 2. Fascia bands, roof edge, corner flags, dugouts, tunnel, landmarks & scoreboard trim
    fasciaPrimaryMat.color.set(pal.fasciaPrimaryHex);
    fasciaSecondaryMat.color.set(pal.fasciaSecondaryHex);
    rimEdgeMat.color.set(pal.rimEdgeHex);
    cornerFlagMat.color.set(pal.accentPrimary);
    tunnelTrimMat.color.set(pal.accentPrimary);
    tunnelCanopyMat.color.set(pal.accentPrimary);
    canopyShellMat.color.set(pal.accentPrimary);
    tunnelCanopyStripeMat.color.set(
      pal.accentSecondary === pal.accentPrimary ? '#F8FAFC' : pal.accentSecondary
    );
    tunnelCarpetMat.color.set(
      safeHex(pal.hasCustom ? pal.customPrimaryHex : bannerTheme.primary, '#B91C1C')
    );
    dugoutSeatMat.color.set(pal.accentPrimary);
    dugoutRoofMat.color.set(pal.accentPrimary);
    landmarkAccentMat.color.set(pal.accentPrimary);
    landmarkSecondaryMat.color.set(pal.accentSecondary);
    boardTrimMat.color.set(pal.accentPrimary);
    if (apronPaintMat) {
      apronPaintMat.color.set(pal.hasCustom ? pal.customPrimaryHex : bannerTheme.primary);
    }

    // 3. Architectural night/day LED accents
    const glowColor = lastIsDaytime ? currentAccentPrimary : currentNightGlowHex;
    for (const m of nightGlowMaterials) {
      m.color.set(glowColor);
    }

    // 4. Instanced stadium bowl seating colors (in-place buffer update, < 0.3ms)
    applySeatColorsInPlace(pal.seatPrimaryHex, pal.seatSecondaryHex, currentSeatPattern);
    exteriorRig.updateClubColors(pal.accentPrimary, pal.accentSecondary);
    surroundingsRig.updateClubColors(pal.accentPrimary, pal.accentSecondary);
    stairWalkersRig.updateClubColors(pal.accentPrimary, pal.accentSecondary);
  };

  const updateSeatAppearance = (
    pattern: StadiumSeatPattern,
    ultrasStanding: boolean,
    sectionSeating?: PartialStadiumSectionSeatingMap
  ) => {
    const nextPattern = normalizeStadiumSeatPattern(pattern);
    const nextMap = resolveSectionSeatingMap(
      sectionSeating,
      ultrasStanding,
      config.club.country
    );
    const nextStanding = nextMap.home_end === 'standing';
    const standingChanged =
      nextStanding !== currentUltrasStanding ||
      !areSectionSeatingMapsEqual(nextMap, currentSectionSeating);
    currentSectionSeating = nextMap;
    applySeatMatricesForStanding(nextStanding);
    applySeatColorsInPlace(currentSeatPrimaryHex, currentSeatSecondaryHex, nextPattern);
    // When toggling Safe-Standing or any stand section ON/OFF, immediately spawn/hide standing supporters in-place!
    if (standingChanged && lastCrowdState) {
      updateCrowdInPlace(lastCrowdState);
      return;
    }
    // Otherwise refresh standing fan poses for any already-occupied supporters across all stands
    if (occupiedCount > 0) {
      for (let k = 0; k < occupiedCount; k++) {
        const mIdx = occupiedIndices[k];
        if (mIdx >= layout.count) continue;
        const sec = layout.section[mIdx] as CrowdSection;
        const standMetrics = isBaseSeatOnStandingTerrace(mIdx, currentUltrasStanding)
          ? computeStandingFanMetrics(CrowdSection.HomeCurva, true)
          : computeStandingFanMetrics(sec, false);
        dummy.position.set(layout.x[mIdx], layout.y[mIdx] + standMetrics.torsoOffsetY, layout.z[mIdx]);
        dummy.rotation.set(0, layout.rotY[mIdx], 0);
        dummy.scale.set(standMetrics.torsoScaleX, standMetrics.torsoScaleY, 1);
        dummy.updateMatrix();
        fanTorsoMesh.setMatrixAt(mIdx, dummy.matrix);

        dummy.position.set(layout.x[mIdx], layout.y[mIdx] + standMetrics.headOffsetY, layout.z[mIdx]);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        fanHeadMesh.setMatrixAt(mIdx, dummy.matrix);
      }
      fanTorsoMesh.instanceMatrix.needsUpdate = true;
      fanHeadMesh.instanceMatrix.needsUpdate = true;
    }
  };

  let lastAwayCrestSig = '';
  let awayCrestPaintEpoch = 0;
  const scratchAwayCol = new THREE.Color();

  const updateAwayTeamColors = (awayHex: string, awayClub?: CrestClubLike | null) => {
    const resolvedHex = safeHex(awayHex, '#DC2626');
    const col = scratchAwayCol.set(resolvedHex);

    const effectiveAwayClub = config.worldCupMode?.active ? null : awayClub ?? null;
    const awayCrestSig = effectiveAwayClub
      ? `club|${effectiveAwayClub.id ?? ''}|${effectiveAwayClub.name ?? ''}|${resolvedHex}|${isModActive ? '1' : '0'}`
      : `plain|${resolvedHex}`;

    if (awayCrestSig !== lastAwayCrestSig) {
      lastAwayCrestSig = awayCrestSig;
      awayCrestPaintEpoch += 1;
      const myEpoch = awayCrestPaintEpoch;
      const isStaleOrDisposed = () => isSceneDisposed() || myEpoch !== awayCrestPaintEpoch;

      awayCrestMode = 'default';
      const flagCanvas = awayFlagTex.image as HTMLCanvasElement | undefined;
      const bannerCanvas = awayBannerTex.image as HTMLCanvasElement | undefined;
      const twoStickCanvas = awayTwoStickTex.image as HTMLCanvasElement | undefined;

      isUpdatingAwayCrestsSync = true;
      try {
        if (flagCanvas) {
          const m = paintAwayFlagCanvas(
            flagCanvas,
            resolvedHex,
            effectiveAwayClub,
            isModActive,
            awayFlagTex,
            isStaleOrDisposed,
            handleAwayCrestUpdated
          );
          if (m === 'real') awayCrestMode = 'real';
        }
        if (bannerCanvas) {
          const m = paintAwayBannerCanvas(
            bannerCanvas,
            resolvedHex,
            effectiveAwayClub,
            isModActive,
            awayBannerTex,
            isStaleOrDisposed,
            handleAwayCrestUpdated
          );
          if (m === 'real') awayCrestMode = 'real';
        }
        if (twoStickCanvas) {
          const m = paintAwayTwoStickCanvas(
            twoStickCanvas,
            resolvedHex,
            effectiveAwayClub,
            isModActive,
            awayTwoStickTex,
            isStaleOrDisposed,
            handleAwayCrestUpdated
          );
          if (m === 'real') awayCrestMode = 'real';
        }
      } finally {
        isUpdatingAwayCrestsSync = false;
      }
      if (!isBuildingScene) {
        config.onFanCrestTextureUpdated?.('away', awayCrestMode);
      }
    }

    // When full-color away club crests are painted directly onto the away canvases, keep the
    // cloth material white so real & default crests never get color-multiplied by awayHex!
    if (effectiveAwayClub) {
      sharedAwayFlagMat.color.set('#FFFFFF');
      sharedAwayBannerMat.color.set('#FFFFFF');
      sharedAwayTwoStickMat.color.set('#FFFFFF');
      awayDrumShellMat.color.copy(col);
    } else {
      for (const m of awayFlagMaterials) {
        m.color.copy(col);
      }
      for (const m of awayBannerMaterials) {
        m.color.copy(col);
      }
    }

    for (const em of pyroEmitters) {
      if (em.isAway) em.color.copy(col);
    }
    for (const p of awayPlayers) {
      if (!p.isGk && !p.jerseyMat.map) p.jerseyMat.color.copy(col);
      if (!p.isGk && p.pixelPalette && !p.pixelPalette.kitPattern) {
        p.pixelPalette.jerseyHex = resolvedHex;
        p.pixelLastKey = '';
      }
    }
    coachAway.tieMat.color.copy(col);
    if (coachAway.pixelPalette) {
      coachAway.pixelPalette.jerseyHex = resolvedHex;
      coachAway.pixelLastKey = '';
    }
    for (const d of dugoutAwayPixelActors) {
      d.palette.jerseyHex = resolvedHex;
      d.lastKey = '';
    }
    for (const sub of warmupSubs) {
      if (sub.side === 'away') {
        sub.sleeveMat.color.copy(col);
        sub.sockMat.color.copy(col);
        if (sub.pixelPalette) {
          sub.pixelPalette.jerseyHex = resolvedHex;
          sub.pixelPalette.sockHex = resolvedHex;
          sub.pixelLastKey = '';
        }
      }
    }
    exteriorRig.updateAwayColor(resolvedHex);
    stairWalkersRig.updateAwayColor(resolvedHex);
  };

  let homeKitCanvas: HTMLCanvasElement | null = null;
  let homeKitCtx: CanvasRenderingContext2D | null = null;
  let homeKitTexture: THREE.CanvasTexture | null = null;

  const updateHomeKit = (kit?: ClubKitVariant | null) => {
    if (!kit) {
      const defaultShorts =
        bannerTheme.secondary === bannerTheme.primary ? '#FFFFFF' : bannerTheme.secondary;
      for (const p of homePlayers) {
        if (p.isGk) continue;
        if (p.jerseyMat.map) {
          p.jerseyMat.map = null;
          p.jerseyMat.needsUpdate = true;
        }
        p.jerseyMat.color.set(bannerTheme.primary);
        p.sleeveMat.color.set(bannerTheme.primary);
        p.shortsMat.color.set(defaultShorts);
        p.sockMat.color.set(bannerTheme.primary);
        if (p.pixelPalette) {
          p.pixelPalette.jerseyHex = bannerTheme.primary;
          p.pixelPalette.jerseySecondaryHex = bannerTheme.secondary;
          p.pixelPalette.kitPattern = undefined;
          p.pixelPalette.shortsHex = defaultShorts;
          p.pixelPalette.sockHex = bannerTheme.primary;
          p.pixelLastKey = '';
        }
      }
      coachHome.tieMat.color.set(bannerTheme.primary);
      if (coachHome.pixelPalette) {
        coachHome.pixelPalette.jerseyHex = bannerTheme.primary;
        coachHome.pixelLastKey = '';
      }
      for (const d of dugoutHomePixelActors) {
        d.palette.jerseyHex = bannerTheme.primary;
        d.lastKey = '';
      }
      for (const sub of warmupSubs) {
        if (sub.side === 'home') {
          sub.sleeveMat.color.set(bannerTheme.primary);
          sub.shortsMat.color.set(defaultShorts);
          sub.sockMat.color.set(bannerTheme.primary);
          if (sub.pixelPalette) {
            sub.pixelPalette.jerseyHex = bannerTheme.primary;
            sub.pixelPalette.shortsHex = defaultShorts;
            sub.pixelPalette.sockHex = bannerTheme.primary;
            sub.pixelLastKey = '';
          }
        }
      }
      return;
    }

    const primaryHex = sanitizeKitHex(kit.primaryColor, bannerTheme.primary);
    const shortsHex = sanitizeKitHex(kit.shortsColor, '#FFFFFF');
    const socksHex = sanitizeKitHex(kit.socksColor, primaryHex);

    if (typeof document !== 'undefined') {
      if (!homeKitCanvas) {
        homeKitCanvas = document.createElement('canvas');
        homeKitCanvas.width = 128;
        homeKitCanvas.height = 128;
        homeKitCtx = homeKitCanvas.getContext('2d');
        homeKitTexture = trackTex(new THREE.CanvasTexture(homeKitCanvas));
        homeKitTexture.colorSpace = THREE.SRGBColorSpace;
        homeKitTexture.magFilter = THREE.NearestFilter;
        homeKitTexture.minFilter = THREE.LinearMipmapLinearFilter;
      }
      if (homeKitCtx && homeKitTexture) {
        renderKitPatternToCanvas(homeKitCtx, 128, 128, kit);
        homeKitTexture.needsUpdate = true;
      }
    }

    for (const p of homePlayers) {
      if (p.isGk) continue;
      if (homeKitTexture) {
        if (p.jerseyMat.map !== homeKitTexture) {
          p.jerseyMat.map = homeKitTexture;
          p.jerseyMat.needsUpdate = true;
        }
        p.jerseyMat.color.set('#FFFFFF');
      } else {
        p.jerseyMat.color.set(primaryHex);
      }
      p.sleeveMat.color.set(primaryHex);
      p.shortsMat.color.set(shortsHex);
      p.sockMat.color.set(socksHex);
      if (p.pixelPalette) {
        p.pixelPalette.jerseyHex = primaryHex;
        p.pixelPalette.jerseySecondaryHex = sanitizeKitHex(kit.secondaryColor, primaryHex);
        p.pixelPalette.trimHex = sanitizeKitHex(kit.trimColor, '#F8FAFC');
        p.pixelPalette.kitPattern = kit.pattern;
        p.pixelPalette.shortsHex = shortsHex;
        p.pixelPalette.sockHex = socksHex;
        p.pixelLastKey = '';
      }
    }
    coachHome.tieMat.color.set(primaryHex);
    if (coachHome.pixelPalette) {
      coachHome.pixelPalette.jerseyHex = primaryHex;
      coachHome.pixelLastKey = '';
    }
    for (const d of dugoutHomePixelActors) {
      d.palette.jerseyHex = primaryHex;
      d.lastKey = '';
    }
    for (const sub of warmupSubs) {
      if (sub.side === 'home') {
        sub.sleeveMat.color.set(primaryHex);
        sub.shortsMat.color.set(shortsHex);
        sub.sockMat.color.set(socksHex);
        if (sub.pixelPalette) {
          sub.pixelPalette.jerseyHex = primaryHex;
          sub.pixelPalette.shortsHex = shortsHex;
          sub.pixelPalette.sockHex = socksHex;
          sub.pixelLastKey = '';
        }
      }
    }
  };

  let awayKitCanvas: HTMLCanvasElement | null = null;
  let awayKitCtx: CanvasRenderingContext2D | null = null;
  let awayKitTexture: THREE.CanvasTexture | null = null;

  const updateAwayKit = (kit?: ClubKitVariant | null, fallbackAwayHex?: string) => {
    if (!kit) {
      const colHex = safeHex(fallbackAwayHex, '#DC2626');
      for (const p of awayPlayers) {
        if (p.isGk) continue;
        if (p.jerseyMat.map) {
          p.jerseyMat.map = null;
          p.jerseyMat.needsUpdate = true;
        }
        p.jerseyMat.color.set(colHex);
        p.sleeveMat.color.set(colHex);
        p.shortsMat.color.set('#1E293B');
        p.sockMat.color.set(colHex);
        if (p.pixelPalette) {
          p.pixelPalette.jerseyHex = colHex;
          p.pixelPalette.jerseySecondaryHex = '#FFFFFF';
          p.pixelPalette.kitPattern = undefined;
          p.pixelPalette.shortsHex = '#1E293B';
          p.pixelPalette.sockHex = colHex;
          p.pixelLastKey = '';
        }
      }
      coachAway.tieMat.color.set(colHex);
      if (coachAway.pixelPalette) {
        coachAway.pixelPalette.jerseyHex = colHex;
        coachAway.pixelLastKey = '';
      }
      for (const d of dugoutAwayPixelActors) {
        d.palette.jerseyHex = colHex;
        d.lastKey = '';
      }
      for (const sub of warmupSubs) {
        if (sub.side === 'away') {
          sub.sleeveMat.color.set(colHex);
          sub.shortsMat.color.set('#1E293B');
          sub.sockMat.color.set(colHex);
          if (sub.pixelPalette) {
            sub.pixelPalette.jerseyHex = colHex;
            sub.pixelPalette.shortsHex = '#1E293B';
            sub.pixelPalette.sockHex = colHex;
            sub.pixelLastKey = '';
          }
        }
      }
      return;
    }

    const primaryHex = sanitizeKitHex(kit.primaryColor, safeHex(fallbackAwayHex, '#DC2626'));
    const shortsHex = sanitizeKitHex(kit.shortsColor, '#1E293B');
    const socksHex = sanitizeKitHex(kit.socksColor, primaryHex);

    if (typeof document !== 'undefined') {
      if (!awayKitCanvas) {
        awayKitCanvas = document.createElement('canvas');
        awayKitCanvas.width = 128;
        awayKitCanvas.height = 128;
        awayKitCtx = awayKitCanvas.getContext('2d');
        awayKitTexture = trackTex(new THREE.CanvasTexture(awayKitCanvas));
        awayKitTexture.colorSpace = THREE.SRGBColorSpace;
        awayKitTexture.magFilter = THREE.NearestFilter;
        awayKitTexture.minFilter = THREE.LinearMipmapLinearFilter;
      }
      if (awayKitCtx && awayKitTexture) {
        renderKitPatternToCanvas(awayKitCtx, 128, 128, kit);
        awayKitTexture.needsUpdate = true;
      }
    }

    for (const p of awayPlayers) {
      if (p.isGk) continue;
      if (awayKitTexture) {
        if (p.jerseyMat.map !== awayKitTexture) {
          p.jerseyMat.map = awayKitTexture;
          p.jerseyMat.needsUpdate = true;
        }
        p.jerseyMat.color.set('#FFFFFF');
      } else {
        p.jerseyMat.color.set(primaryHex);
      }
      p.sleeveMat.color.set(primaryHex);
      p.shortsMat.color.set(shortsHex);
      p.sockMat.color.set(socksHex);
      if (p.pixelPalette) {
        p.pixelPalette.jerseyHex = primaryHex;
        p.pixelPalette.jerseySecondaryHex = sanitizeKitHex(kit.secondaryColor, primaryHex);
        p.pixelPalette.trimHex = sanitizeKitHex(kit.trimColor, '#F8FAFC');
        p.pixelPalette.kitPattern = kit.pattern;
        p.pixelPalette.shortsHex = shortsHex;
        p.pixelPalette.sockHex = socksHex;
        p.pixelLastKey = '';
      }
    }
    coachAway.tieMat.color.set(primaryHex);
    if (coachAway.pixelPalette) {
      coachAway.pixelPalette.jerseyHex = primaryHex;
      coachAway.pixelLastKey = '';
    }
    for (const d of dugoutAwayPixelActors) {
      d.palette.jerseyHex = primaryHex;
      d.lastKey = '';
    }
    for (const sub of warmupSubs) {
      if (sub.side === 'away') {
        sub.sleeveMat.color.set(primaryHex);
        sub.shortsMat.color.set(shortsHex);
        sub.sockMat.color.set(socksHex);
        if (sub.pixelPalette) {
          sub.pixelPalette.jerseyHex = primaryHex;
          sub.pixelPalette.shortsHex = shortsHex;
          sub.pixelPalette.sockHex = socksHex;
          sub.pixelLastKey = '';
        }
      }
    }
  };

  const initialHomeKit = config.homeKit ?? config.club.customKit?.home ?? null;
  if (initialHomeKit) {
    updateHomeKit(initialHomeKit);
  }
  if (config.awayKit) {
    updateAwayKit(config.awayKit);
  }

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
    lastScoreboardEmptyBowl = params.emptyBowl;
    paintJumbotron(jumbo.ctx, jumbo.texture, params, false);
    paintJumbotron(ribbonJumbo.ctx, ribbonJumbo.texture, params, true);
    const haloHex = params.emptyBowl ? '#1E293B' : currentNightGlowHex;
    for (let i = 0; i < scoreboardHaloMats.length; i++) {
      scoreboardHaloMats[i].color.set(haloHex);
    }
  };

  const dispose = () => {
    if (sceneDisposed) {
      try {
        scene.clear();
      } catch {
        // Ignore teardown errors
      }
      return;
    }
    sceneDisposed = true;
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

    for (const g of seenGeos) {
      try {
        g.dispose();
      } catch {
        // Ignore already-disposed geometry
      }
    }
    for (const m of seenMats) {
      try {
        m.dispose();
      } catch {
        // Ignore already-disposed material
      }
    }
    for (const t of seenTex) {
      try {
        t.dispose();
      } catch {
        // Ignore already-disposed texture
      }
      releaseCanvasTextureMemory(t);
    }
    scene.clear();
  };

  const rig: StadiumWebGLSceneRig = {
    dims,
    layout,
    mediaLevel,
    occupiedFlags,
    occupiedIndices,
    occupiedCount: 0,
    awayStandingCount: 0,
    awayAlwaysStanding: awaySectionAlwaysStanding,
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
    linesmen,
    coaches,
    fourthOfficial,
    warmupSubs,
    ballGroup,
    ballMesh,
    ballShadow,
    shotArcLine,
    homeGoalNet: homeGoalAsm.netBox,
    awayGoalNet: awayGoalAsm.netBox,
    pitchMesh,
    footballPitchProps,
    playerTunnelGroup,
    mowerGroup,
    updateCrowdInPlace,
    animateCrowdFrame,
    animateAtmosphereFrame,
    updateTacticalOverlay,
    updateJumbotron,
    updateLightingForTimeOfDay,
    setExpansionActive: atmosphereUpgrades.setExpansionActive,
    trophyBannerCount: atmosphereUpgrades.trophyBannerCount,
    updateAwayTeamColors,
    updateHomeKit,
    updateAwayKit,
    updateStadiumColors,
    updateSeatAppearance,
    exteriorAmenityTier: exteriorPlan.tier,
    exteriorAmenityCount: exteriorPlan.amenities.length,
    getActiveExteriorWalkerCount: exteriorRig.getActiveWalkerCount,
    getActiveStairWalkerCount: stairWalkersRig.getActiveWalkerCount,
    getSecurityDeployment: () => currentSecurityDeployment,
    getAwayCurvaProfile: () => currentAwayCurvaProfile,
    getFanCrestStatus: () => ({ homeMode: homeCrestMode, awayMode: awayCrestMode }),
    refereeCardMesh,
    refereeCardMat,
    syncPixelPlayerSprite,
    syncCrewPixelSprites,
    crewPixelActorCount: crewPixelActors.length,
    varScreenMat,
    blimpGroup,
    dugoutGrade: dugoutCfg.grade,
    ballKidCount,
    updatePitchWear,
    dispose,
  };

  // Batch static stadium/surroundings geometry into far fewer draw calls and freeze
  // static transform matrices while preserving all animated groups & mutable materials.
  const excludedForBatch: Array<THREE.Object3D | null | undefined> = [
    playersGroup,
    mowerGroup,
    blimpGroup,
    ballGroup,
    shotArcLine,
    homeGoalAsm.group,
    awayGoalAsm.group,
    foldedGoalsGroup,
    matchdayMediaGroup,
    ballKidsGroup,
    ...glassRoofMeshes,
    playerTunnelGroup,
    pitchMesh,
    pitchWeatherSheen,
    refereeCardMesh,
    rainLines,
    snowPoints,
    floodlightBeamGroup,
    securityGroup,
    crewSpritesGroup,
    tacticalOverlayGroup,
    spidercamPod,
    awayDrumGroup,
    awayTwoStickPoleMesh,
    awayTwoStickClothMesh,
    seatMesh,
    fanTorsoMesh,
    fanHeadMesh,
    scarfMesh,
    pyroFlareMesh,
    smokeMesh,
    confettiMesh,
    flashMesh,
    exteriorRig.walkersGroup,
    stairWalkersRig.group,
    policyGroups.ultras,
    policyGroups.balanced,
    policyGroups.family,
    policyGroups.commercial,
    ultrasStandingGroup,
    ultrasSeatedFrameGroup,
    ...capoDrumMeshes,
    ...craneArms.map((c) => c.pivot),
    ...awayBannerMeshes,
    perimeterRailBannerGroup,
    ...footballPitchProps,
    ...flags.map((f) => f.group),
  ];
  const mutableForBatch: Array<THREE.Material | null | undefined> = [
    groundMat,
    plazaMat,
    canopyMat,
    campusCanopyAccentMat,
    concreteStepMat,
    rimSilverMat,
    roofMetalDeckMat,
    exteriorWallMat,
    fasciaPrimaryMat,
    fasciaSecondaryMat,
    rimEdgeMat,
    cornerFlagMat,
    tunnelTrimMat,
    tunnelCanopyMat,
    canopyShellMat,
    tunnelCanopyStripeMat,
    tunnelCarpetMat,
    dugoutSeatMat,
    dugoutRoofMat,
    landmarkAccentMat,
    landmarkSecondaryMat,
    boardTrimMat,
    apronPaintMat,
    etfeShellMat,
    varScreenMat,
    refereeCardMat,
    ledMat,
    ...curvaBannerMaterials,
    ...perimeterRailBannerMaterials,
    ...tallyLedMats,
    ...exteriorRig.mutableMaterials,
    ...surroundingsRig.mutableMaterials,
    ...nightGlowMaterials,
    ...floodlightGlowMaterials,
  ];
  batchStaticStadiumMeshes(scene, {
    excludedObjects: excludedForBatch,
    mutableMaterials: mutableForBatch,
    freezeStaticMatrices: true,
    bakeVertexColors: true,
  });

  // Batch static interiors of each policy group independently so policy visibility toggles stay exact
  const blueprintBackFlagsObj = (policyGroups.ultras.userData as Record<string, unknown>)
    .blueprintBackFlags as THREE.Object3D | undefined;
  const policyUltrasRailsObj = (policyGroups.ultras.userData as Record<string, unknown>)
    .policyUltrasRails as THREE.Object3D | undefined;
  const ultrasExcludedForBatch = [blueprintBackFlagsObj, policyUltrasRailsObj].filter(
    (obj): obj is THREE.Object3D => Boolean(obj)
  );
  for (const pgKey of ['ultras', 'balanced', 'family', 'commercial'] as const) {
    batchStaticStadiumMeshes(policyGroups[pgKey], {
      excludedObjects: pgKey === 'ultras' ? ultrasExcludedForBatch : [],
      mutableMaterials: [homeFlagPriMat, homeFlagSecMat, ...mutableForBatch],
      freezeStaticMatrices: true,
      bakeVertexColors: true,
    });
  }

  // Merge rigid child meshes on articulated players/staff/officials (e.g. head+hair, boot+sole,
  // thigh+knee) while keeping limb pivot rotations and kit color mutations 100% intact!
  const actorMutableMats = new Set<THREE.Material>();
  for (const p of [...homePlayers, ...awayPlayers]) {
    actorMutableMats.add(p.jerseyMat);
    actorMutableMats.add(p.sleeveMat);
    actorMutableMats.add(p.shortsMat);
    actorMutableMats.add(p.sockMat);
  }
  for (const c of coaches) {
    actorMutableMats.add(c.tieMat);
  }
  for (const sub of warmupSubs) {
    actorMutableMats.add(sub.sleeveMat);
    actorMutableMats.add(sub.shortsMat);
    actorMutableMats.add(sub.sockMat);
  }
  const actorGroups: Array<{
    group?: THREE.Object3D;
    bodyPivot?: THREE.Object3D;
    pixelSpriteMesh?: THREE.Mesh;
    pixelSpriteMat?: THREE.MeshBasicMaterial;
    leftLegPivot?: THREE.Object3D;
    rightLegPivot?: THREE.Object3D;
    leftKneePivot?: THREE.Object3D;
    rightKneePivot?: THREE.Object3D;
    leftArmPivot?: THREE.Object3D;
    rightArmPivot?: THREE.Object3D;
  }> = [
    ...homePlayers,
    ...awayPlayers,
    referee,
    ...linesmen,
    ...coaches,
    fourthOfficial,
    ...warmupSubs,
  ];
  for (const actor of actorGroups) {
    if (actor.pixelSpriteMat) actorMutableMats.add(actor.pixelSpriteMat);
    const pivots = [
      actor.group,
      actor.bodyPivot,
      actor.leftLegPivot,
      actor.rightLegPivot,
      actor.leftKneePivot,
      actor.rightKneePivot,
      actor.leftArmPivot,
      actor.rightArmPivot,
    ];
    for (const pivot of pivots) {
      if (!pivot) continue;
      batchStaticStadiumMeshes(pivot, {
        excludedObjects: actor.pixelSpriteMesh ? [actor.pixelSpriteMesh] : [],
        mutableMaterials: actorMutableMats,
        freezeStaticMatrices: true,
        bakeVertexColors: true,
        directChildrenOnly: true,
      });
    }
  }

  // Batch pooled ultra-security stewards: merge legL+legR+innerTorso+armL+armR (5 -> 1)
  // and head+visor (2 -> 1) while preserving orange/black hi-vis swaps, body sway, and head turns!
  for (const s of [...homeStewardPool, ...awayStewardPool]) {
    batchStaticStadiumMeshes(s.bodyGroup, {
      excludedObjects: [s.headPivot, s.vestMesh, s.lowerBandMesh, s.upperBandMesh],
      mutableMaterials: [secOrangeVestMat, secBlackVestMat, secOrangeStripeMat, secBlackStripeMat],
      freezeStaticMatrices: true,
      bakeVertexColors: true,
      directChildrenOnly: true,
    });
    batchStaticStadiumMeshes(s.headPivot, {
      excludedObjects: [s.capMesh],
      mutableMaterials: [secCapOrangeMat, secCapBlackMat],
      freezeStaticMatrices: true,
      bakeVertexColors: true,
      directChildrenOnly: true,
    });
    // Freeze static transforms on the remaining steward meshes (vest, bands, cap)
    for (const m of [s.vestMesh, s.lowerBandMesh, s.upperBandMesh, s.capMesh]) {
      m.updateMatrix();
      m.matrixAutoUpdate = false;
    }
  }

  isBuildingScene = false;
  return rig;
}
