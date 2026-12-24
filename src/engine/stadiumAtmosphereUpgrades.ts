/**
 * Reactive Matchday Drama & Career Legacy 3D Upgrades:
 *  1. Cached Goal-Celebration LED Perimeter Texture ("GOAL!" chevron burst, zero per-frame alloc)
 *  2. Choreographed Home Curva Rising Tifo Banner (smooth damped unfurl on kickoff/derbies/home goals)
 *  3. Championship Trophy Rafter Banners suspended inside the bowl proportional to trophies won
 *  4. Animated Stadium Expansion Tower Crane & Scaffolding Rig when previewing/completing expansions
 *
 * Pure helpers have zero DOM/WebGL dependencies so they can be verified via `node:test`.
 */

import * as THREE from 'three';
import type { GoalCelebrationSide, StadiumDimensions3D } from './stadiumWebGLCrowd';
import { paintClubCrestOnCanvasSlots, type CrestClubLike } from './clubCrestCanvas';

export interface TrophyBannerSpec {
  index: number;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  primaryHex: string;
  trimHex: string;
  isGoldChampionship: boolean;
}

export interface TifoDeploymentInput {
  emptyBowl: boolean;
  isMatchdayActive: boolean;
  occPct: number;
  isDerby?: boolean;
  isGoal: boolean;
  goalSide?: GoalCelebrationSide;
  isLive: boolean;
  isStadiumBan?: boolean;
  isUltraStrike?: boolean;
  tSec: number;
}

/**
 * Pure deterministic layout for championship banners hanging from the main North
 * stand upper fascia / roof edge (or heritage honor poles on open-air lower-tier grounds).
 */
export function computeTrophyBannerSpecs(params: {
  trophiesWon: number;
  clubPrimary: string;
  clubSecondary: string;
  pitchHalfX: number;
  standInnerZ: number;
  standDepth: number;
  standHeight: number;
  isOvalTrackBowl: boolean;
  ovalInnerRz: number;
  hasRoof: boolean;
}): TrophyBannerSpec[] {
  const count = Math.max(0, Math.min(8, Math.floor(params.trophiesWon || 0)));
  if (count === 0) return [];

  const spanX = Math.min(params.pitchHalfX * 1.42, 22);
  const northEdgeZ = -(
    (params.isOvalTrackBowl ? params.ovalInnerRz : params.standInnerZ) +
    params.standDepth * (params.hasRoof ? 0.56 : 0.78)
  );
  const bannerY = params.hasRoof
    ? Math.max(4.4, params.standHeight + 1.05)
    : Math.max(3.6, params.standHeight + 1.35);

  const specs: TrophyBannerSpec[] = [];
  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const x = (frac - 0.5) * spanX;
    // Alternate gold major championship banners with club-colored cup pennants
    const isGold = i % 2 === 0 || count === 1;
    specs.push({
      index: i,
      x,
      y: bannerY,
      z: northEdgeZ,
      width: 1.28,
      height: 2.15,
      primaryHex: isGold ? '#D97706' : params.clubPrimary,
      trimHex: isGold ? '#FDE68A' : params.clubSecondary,
      isGoldChampionship: isGold,
    });
  }
  return specs;
}

/**
 * Smooth target deployment [0..1] for the Home Curva Rising Tifo Banner:
 *  - Only unfurls briefly for genuinely special moments: home goal celebrations
 *    and short live derby pulse windows
 *  - Stays hidden (0) during pre-match (even on derbies), routine matchdays,
 *    empty bowls, bans/strikes, and between live derby windows
 */
export function computeTifoTargetDeployment(input: TifoDeploymentInput): number {
  if (
    input.emptyBowl ||
    !input.isMatchdayActive ||
    input.isStadiumBan ||
    input.isUltraStrike ||
    input.occPct < 0.35
  ) {
    return 0;
  }
  if (input.isGoal && input.goalSide !== 'away') {
    return 1.0;
  }
  // During live play, surge briefly during derby windows, then lower cleanly
  if (input.isDerby && input.isLive && input.tSec % 36 < 4.5) {
    return 0.85;
  }
  return 0.0;
}

/**
 * Smooth celebratory pulse factor [0..1] for goal LED & facade bursts.
 */
export function computeGoalPulseWave(tSec: number, isGoal: boolean): number {
  if (!isGoal) return 0;
  return 0.5 + 0.5 * Math.sin(tSec * 12.5);
}

/**
 * Creates a cached 512x64 "GOAL!" celebratory perimeter LED CanvasTexture once per scene.
 */
export function createGoalLedBoardTexture(
  clubName: string,
  primaryHex: string,
  secondaryHex: string
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = primaryHex || '#DC2626';
  ctx.fillRect(0, 0, 512, 64);

  // Celebratory diagonal chevrons
  ctx.fillStyle = secondaryHex || '#FACC15';
  for (let x = -64; x < 576; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 22, 64);
    ctx.lineTo(x + 42, 0);
    ctx.lineTo(x + 20, 0);
    ctx.closePath();
    ctx.globalAlpha = 0.24;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Bright top/bottom gold flash borders
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(0, 0, 512, 5);
  ctx.fillRect(0, 59, 512, 5);

  const label = (clubName || 'GOAL').toUpperCase().slice(0, 14);
  ctx.font = '900 30px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`★ GOAL! ★  ${label}  ★ GOAL! ★`, 256, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHomeTifoTexture(
  clubName: string,
  primaryHex: string,
  secondaryHex: string,
  crestOpts?: {
    club?: CrestClubLike | null;
    isModActive?: boolean;
    isDisposed?: () => boolean;
    onCrestUpdated?: (mode: 'real' | 'default') => void;
    maxAnisotropy?: number;
  }
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const pri = primaryHex || '#DC2626';
  const sec = secondaryHex && secondaryHex.toLowerCase() !== pri.toLowerCase() ? secondaryHex : '#FFFFFF';

  // Club primary background
  ctx.fillStyle = pri;
  ctx.fillRect(0, 0, 512, 320);

  // Bold diagonal secondary supporter sash
  ctx.fillStyle = sec;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(0, 236);
  ctx.lineTo(512, 40);
  ctx.lineTo(512, 124);
  ctx.lineTo(0, 320);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Subtle vertical cloth-drape shading for authentic stadium tifo depth
  const drapeGrad = ctx.createLinearGradient(0, 0, 512, 0);
  drapeGrad.addColorStop(0, 'rgba(15, 23, 42, 0.18)');
  drapeGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.08)');
  drapeGrad.addColorStop(0.5, 'rgba(15, 23, 42, 0.12)');
  drapeGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.07)');
  drapeGrad.addColorStop(1, 'rgba(15, 23, 42, 0.18)');
  ctx.fillStyle = drapeGrad;
  ctx.fillRect(0, 0, 512, 320);

  // Subtle golden supporter frame border
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 308);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 480, 288);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (crestOpts?.maxAnisotropy) {
    tex.anisotropy = crestOpts.maxAnisotropy;
  }

  // Paint the club crest right in the center of the tifo banner:
  // - When Real-Name Mod is ON, renders the real club logo cleanly inside a luminous medallion
  // - When Mod is OFF (or offline fallback), renders the exact procedural club crest
  if (crestOpts?.club) {
    // Decorative outer gold halo ring framing the crest medallion
    ctx.beginPath();
    ctx.arc(256, 158, 86, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    const mode = paintClubCrestOnCanvasSlots({
      club: crestOpts.club,
      isModActive: Boolean(crestOpts.isModActive),
      ctx,
      slots: [{ cx: 256, cy: 158, radius: 74 }],
      primaryOverride: pri,
      isDisposed: crestOpts.isDisposed || (() => false),
      onUpdated: (nextMode) => {
        tex.needsUpdate = true;
        crestOpts.onCrestUpdated?.(nextMode);
      },
    });
    if (mode === 'real') {
      crestOpts.onCrestUpdated?.('real');
    }
  } else {
    // Fallback monogram medallion when no club object is passed
    ctx.beginPath();
    ctx.arc(256, 158, 72, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    const words = (clubName || 'FC').trim().split(/\s+/);
    const mono =
      words.length >= 2
        ? `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase()
        : (words[0] || 'FC').slice(0, 3).toUpperCase();
    ctx.font = '900 56px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mono, 256, 160);
  }

  tex.needsUpdate = true;
  return tex;
}

function createTrophyBannerTexture(
  primaryHex: string,
  trimHex: string,
  isGold: boolean,
  ordinal: number
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 64, 128);

  // Outer trim
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 58, 122);

  // Stylized star / trophy cup silhouette
  ctx.fillStyle = isGold ? '#FEF08A' : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(32, 46, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(28, 56, 8, 16);
  ctx.fillRect(20, 72, 24, 6);

  // Trophy ordinal roman/numeral mark
  ctx.font = '900 18px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${ordinal}`, 32, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface StadiumAtmosphereUpgradesHandle {
  goalLedTexture: THREE.CanvasTexture | null;
  trophyBannerCount: number;
  setExpansionActive: (active: boolean) => void;
  animate: (
    tSec: number,
    dt: number,
    opts: {
      emptyBowl: boolean;
      isMatchdayActive: boolean;
      occPct: number;
      isLive: boolean;
      isGoal: boolean;
      goalSide?: GoalCelebrationSide;
      isDerby?: boolean;
      isStadiumBan?: boolean;
      isUltraStrike?: boolean;
    }
  ) => void;
}

/**
 * Builds and wires the zero-GC Goal LED texture, Home Curva rising tifo curtain,
 * Championship Trophy Rafter Banners, and Stadium Expansion Construction Crane.
 */
export function buildStadiumAtmosphereUpgrades3D(
  scene: THREE.Scene,
  params: {
    dims: StadiumDimensions3D;
    club?: CrestClubLike | null;
    isModActive?: boolean;
    isDisposed?: () => boolean;
    onCrestUpdated?: (mode: 'real' | 'default') => void;
    maxAnisotropy?: number;
    clubName: string;
    primaryHex: string;
    secondaryHex: string;
    trophiesWon: number;
    hasRoof: boolean;
    outerRx: number;
    outerRz: number;
    ledMat: THREE.MeshBasicMaterial;
    baseLedTexture: THREE.CanvasTexture;
    etfeShellMat: THREE.MeshToonMaterial | null;
    nightGlowMaterials: THREE.MeshBasicMaterial[];
    toonGrad: THREE.DataTexture;
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
    trackMat: <T extends THREE.Material>(m: T) => T;
    trackTex: <T extends THREE.Texture>(t: T) => T;
  }
): StadiumAtmosphereUpgradesHandle {
  const { dims, toonGrad, trackGeo, trackMat, trackTex } = params;

  // 1. Cached Goal-Celebration LED Texture (swapped onto ledMat on goals with zero allocations)
  const goalLedTexture = createGoalLedBoardTexture(
    params.clubName,
    params.primaryHex,
    params.secondaryHex
  );
  if (goalLedTexture) trackTex(goalLedTexture);

  // 2. Championship Trophy Rafter Banners inside the Bowl
  const bannerSpecs = computeTrophyBannerSpecs({
    trophiesWon: params.trophiesWon,
    clubPrimary: params.primaryHex,
    clubSecondary: params.secondaryHex,
    pitchHalfX: dims.pitchHalfX,
    standInnerZ: dims.standInnerZ,
    standDepth: dims.standDepth,
    standHeight: dims.standHeight,
    isOvalTrackBowl: dims.isOvalTrackBowl,
    ovalInnerRz: dims.ovalInnerRz,
    hasRoof: params.hasRoof,
  });

  const bannerGroup = new THREE.Group();
  bannerGroup.name = 'trophy-rafter-banners';
  const bannerMeshes: THREE.Mesh[] = [];
  if (bannerSpecs.length > 0) {
    const bGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 6));
    const poleMat = trackMat(
      new THREE.MeshToonMaterial({ color: '#CBD5E1', gradientMap: toonGrad })
    );
    // Reuse 2 textures (gold & club) so we only allocate at most 2 tiny 64x128 canvases!
    const goldTex = createTrophyBannerTexture('#D97706', '#FDE68A', true, Math.max(1, params.trophiesWon));
    const clubTex = createTrophyBannerTexture(params.primaryHex, params.secondaryHex, false, Math.max(1, params.trophiesWon));
    if (goldTex) trackTex(goldTex);
    if (clubTex) trackTex(clubTex);
    const goldMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: goldTex || undefined,
        color: goldTex ? '#FFFFFF' : '#F59E0B',
        side: THREE.DoubleSide,
      })
    );
    const clubMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: clubTex || undefined,
        color: clubTex ? '#FFFFFF' : params.primaryHex,
        side: THREE.DoubleSide,
      })
    );

    for (let i = 0; i < bannerSpecs.length; i++) {
      const sp = bannerSpecs[i];
      const mesh = new THREE.Mesh(bGeo, sp.isGoldChampionship ? goldMat : clubMat);
      mesh.position.set(sp.x, sp.y, sp.z);
      mesh.scale.set(sp.width, sp.height, 1);
      mesh.userData.__noBatch = true;
      bannerGroup.add(mesh);
      bannerMeshes.push(mesh);

      if (!params.hasRoof) {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(sp.x, sp.y - 0.65, sp.z - 0.14);
        bannerGroup.add(pole);
      }
    }
    scene.add(bannerGroup);
  }

  // 3. Choreographed Home Curva Rising Tifo Curtain (West/Home End)
  let tifoMesh: THREE.Mesh | null = null;
  let tifoBaseY = 2.6;
  let tifoFullHeight = 5.2;
  let tifoCurrentFactor = 0;
  if (!dims.isAmateurGround) {
    const tifoTex = createHomeTifoTexture(
      params.clubName,
      params.primaryHex,
      params.secondaryHex,
      {
        club: params.club,
        isModActive: params.isModActive,
        isDisposed: params.isDisposed,
        onCrestUpdated: params.onCrestUpdated,
        maxAnisotropy: params.maxAnisotropy,
      }
    );
    if (tifoTex) trackTex(tifoTex);
    const tifoWidth = Math.min(dims.pitchHalfZ * 1.15, 11.8);
    tifoFullHeight = Math.max(3.8, Math.min(dims.standHeight * 0.68, 6.4));
    const homeEdgeX = -(
      (dims.isOvalTrackBowl ? dims.ovalInnerRx : dims.standInnerX) +
      dims.standDepth * 0.30
    );
    tifoBaseY = 2.65 + dims.standHeight * 0.44;

    const tifoMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: tifoTex || undefined,
        color: tifoTex ? '#FFFFFF' : params.primaryHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      })
    );
    tifoMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(tifoWidth, tifoFullHeight)), tifoMat);
    // Face +X toward the pitch and match the Home End stand rake so it sits cleanly over supporters
    tifoMesh.position.set(homeEdgeX, tifoBaseY, 0);
    tifoMesh.rotation.order = 'YXZ';
    tifoMesh.rotation.y = Math.PI / 2;
    tifoMesh.rotation.x = -0.68;
    tifoMesh.renderOrder = 4;
    tifoMesh.visible = false;
    tifoMesh.userData.__noBatch = true;
    scene.add(tifoMesh);
  }

  // 4. Stadium Expansion Tower Crane & Corner Scaffolding Rig (toggled on expansion/preview)
  const craneGroup = new THREE.Group();
  craneGroup.name = 'stadium-expansion-crane';
  const craneYellowMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#EAB308', gradientMap: toonGrad })
  );
  const craneDarkMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#334155', gradientMap: toonGrad })
  );
  const craneRedMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#EF4444', gradientMap: toonGrad })
  );

  const craneHeight = Math.max(18, dims.standHeight + 11);
  // Concrete base pad
  const basePad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.8, 3.2)), craneDarkMat);
  basePad.position.y = 0.4;
  // Vertical lattice tower mast
  const mast = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.15, craneHeight, 1.15)),
    craneYellowMat
  );
  mast.position.y = craneHeight * 0.5 + 0.5;
  // Operator cab
  const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 1.5, 1.8)), craneDarkMat);
  cab.position.set(0.7, craneHeight - 1.2, 0);

  // Rotating Jib assembly
  const jibPivot = new THREE.Group();
  jibPivot.position.set(0, craneHeight + 0.4, 0);
  const mainBoom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.5, 0.9, 0.85)), craneYellowMat);
  mainBoom.position.set(5.4, 0, 0);
  const counterBoom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 0.85, 0.9)), craneYellowMat);
  counterBoom.position.set(-3.4, 0, 0);
  const counterweight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.5, 1.5)), craneDarkMat);
  counterweight.position.set(-5.8, -0.1, 0);
  const apexMast = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.65, 3.4, 4)), craneYellowMat);
  apexMast.position.set(0, 2.0, 0);
  const beaconTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 6, 6)), craneRedMat);
  beaconTip.position.set(0, 3.85, 0);
  const cable = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 7.2, 4)),
    craneDarkMat
  );
  cable.position.set(10.8, -3.8, 0);
  const hookBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.6, 0.5)), craneRedMat);
  hookBlock.position.set(10.8, -7.5, 0);
  jibPivot.add(mainBoom, counterBoom, counterweight, apexMast, beaconTip, cable, hookBlock);

  // Compact corner scaffolding accent near base
  const scaffold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 4.6, 1.2)), craneDarkMat);
  scaffold.position.set(-3.6, 2.3, 2.6);

  craneGroup.add(basePad, mast, cab, jibPivot, scaffold);
  craneGroup.position.set(params.outerRx + 4.8, -0.07, -(params.outerRz + 3.8));
  craneGroup.visible = false;
  craneGroup.userData.__noBatch = true;
  scene.add(craneGroup);

  let lastUsingGoalLed = false;
  let savedEtfeEmissive = params.etfeShellMat ? params.etfeShellMat.emissiveIntensity : 0.14;
  let wasGoalActive = false;

  const setExpansionActive = (active: boolean) => {
    craneGroup.visible = active;
  };

  const animate: StadiumAtmosphereUpgradesHandle['animate'] = (tSec, dt, opts) => {
    // 1. Goal-reactive LED perimeter swap & exterior pulse (zero allocations)
    const showGoalLed = !opts.emptyBowl && opts.isGoal && Boolean(goalLedTexture);
    if (showGoalLed !== lastUsingGoalLed) {
      lastUsingGoalLed = showGoalLed;
      params.ledMat.map = showGoalLed && goalLedTexture ? goalLedTexture : params.baseLedTexture;
      params.ledMat.needsUpdate = true;
    }
    if (showGoalLed && goalLedTexture) {
      goalLedTexture.offset.x = (goalLedTexture.offset.x + dt * 0.92) % 1;
    }

    // Subtle exterior ETFE goal celebration pulse
    if (params.etfeShellMat) {
      if (opts.isGoal && !opts.emptyBowl) {
        if (!wasGoalActive) {
          savedEtfeEmissive = params.etfeShellMat.emissiveIntensity;
        }
        const pulse = computeGoalPulseWave(tSec, true);
        params.etfeShellMat.emissiveIntensity = Math.min(1.45, savedEtfeEmissive + 0.35 + pulse * 0.45);
      } else if (wasGoalActive) {
        params.etfeShellMat.emissiveIntensity = savedEtfeEmissive;
      }
    }
    wasGoalActive = opts.isGoal && !opts.emptyBowl;

    // 2. Gentle breeze sway on championship trophy banners
    if (bannerMeshes.length > 0) {
      for (let i = 0; i < bannerMeshes.length; i++) {
        bannerMeshes[i].rotation.x = Math.sin(tSec * 2.1 + i * 0.85) * 0.06;
      }
    }

    // 3. Smooth damped Home Curva Rising Tifo unfurl
    if (tifoMesh) {
      const target = computeTifoTargetDeployment({
        emptyBowl: opts.emptyBowl,
        isMatchdayActive: opts.isMatchdayActive,
        occPct: opts.occPct,
        isDerby: opts.isDerby,
        isGoal: opts.isGoal,
        goalSide: opts.goalSide,
        isLive: opts.isLive,
        isStadiumBan: opts.isStadiumBan,
        isUltraStrike: opts.isUltraStrike,
        tSec,
      });
      if (opts.emptyBowl || !opts.isMatchdayActive || (!opts.isLive && !opts.isGoal)) {
        tifoCurrentFactor = 0;
        tifoMesh.visible = false;
      } else {
        const alpha = 1 - Math.exp(-dt * 4.2);
        tifoCurrentFactor += (target - tifoCurrentFactor) * alpha;
        if (tifoCurrentFactor < 0.025) {
          tifoMesh.visible = false;
        } else {
          tifoMesh.visible = true;
          tifoMesh.scale.set(1, Math.max(0.05, tifoCurrentFactor), 1);
          tifoMesh.position.y = tifoBaseY - (1 - tifoCurrentFactor) * (tifoFullHeight * 0.35);
          tifoMesh.rotation.x = -0.68 + Math.sin(tSec * 2.8) * 0.045;
        }
      }
    }

    // 4. Slowly sweeping construction tower crane jib when expansion rig is visible
    if (craneGroup.visible) {
      jibPivot.rotation.y = Math.sin(tSec * 0.32) * 0.78 - 0.55;
      hookBlock.position.y = -7.5 + Math.sin(tSec * 0.65) * 0.85;
    }
  };

  return {
    goalLedTexture,
    trophyBannerCount: bannerSpecs.length,
    setExpansionActive,
    animate,
  };
}
