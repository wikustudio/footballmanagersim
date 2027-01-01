/**
 * Procedural 3D Stadium Exterior Amenities & GPU-Instanced Walking Fans Builder.
 *
 * Builds composite multi-part stylized 2-step toon amenities around the stadium exterior
 * matching the venue's physical scale tier (grassroots -> colossus) and club palette,
 * plus 4-draw-call GPU-instanced walking fans whose count scales smoothly with matchday
 * occupancy and drops strictly to 0 in Venue mode (`emptyBowl === true`).
 */

import * as THREE from 'three';
import {
  ExteriorAmenityPlacement,
  ExteriorWallEntrancePlacement,
  ExteriorWalkerPose,
  ExteriorWalkerSpec,
  StadiumExteriorPlan,
  evaluateExteriorWalkerPose,
} from './stadiumExteriorAmenities';
import {
  USM98_PALETTE,
  createUsm98AwningCanvas,
  createUsm98BrickCanvas,
  createUsm98ShingleRoofCanvas,
  weatherUsm98Pigment,
} from './usm98DesignSystem';

import {
  createSculptedFanHeadGeometry,
  createSculptedFanLegsGeometry,
  createSculptedFanTorsoGeometry,
} from './fanCharacterGeometry';

export interface Exterior3DBuilderContext {
  scene: THREE.Scene;
  plan: StadiumExteriorPlan;
  primaryHex: string;
  secondaryHex: string;
  awayPrimaryHex: string;
  plazaHex: string;
  makeToon: (colorHex: string) => THREE.MeshToonMaterial;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  trackTex?: <T extends THREE.Texture>(tex: T) => T;
  torsoTex?: THREE.Texture;
  headTex?: THREE.Texture;
  nightGlowMaterials: THREE.MeshBasicMaterial[];
}

export interface StadiumExterior3DRig {
  group: THREE.Group;
  walkersGroup: THREE.Group;
  maxWalkers: number;
  getActiveWalkerCount: () => number;
  animateWalkers: (tSec: number, activeCount: number) => void;
  updateClubColors: (primaryHex: string, secondaryHex: string) => void;
  updateAwayColor: (awayPrimaryHex: string) => void;
  setNightLampPoolOpacity: (opacity: number) => void;
  mutableMaterials: THREE.Material[];
}

const SKIN_TONES = ['#F7D5B8', '#EDC3A1', '#D69E72', '#B57B52', '#8D5534', '#FCE0C6'] as const;
const CAR_COLORS = ['#E2E8F0', '#334155', '#1D4ED8', '#B91C1C', '#0F766E', '#64748B', '#D97706', '#F8FAFC'] as const;

export function buildStadiumExterior3D(ctx: Exterior3DBuilderContext): StadiumExterior3DRig {
  const {
    scene,
    plan,
    primaryHex,
    secondaryHex,
    awayPrimaryHex,
    makeToon,
    trackGeo,
    trackMat,
    trackTex,
    nightGlowMaterials,
  } = ctx;

  const group = new THREE.Group();
  group.name = 'StadiumExteriorAmenities';

  const weatheredPrimary = weatherUsm98Pigment(primaryHex, 0.34, 0.08);
  const weatheredSecondary = weatherUsm98Pigment(secondaryHex, 0.3, 0.08);
  const weatheredAway = weatherUsm98Pigment(awayPrimaryHex, 0.34, 0.08);

  const clubPrimaryMat = makeToon(weatheredPrimary);
  const clubSecondaryMat = makeToon(weatheredSecondary);
  const awayPrimaryMat = makeToon(weatheredAway);
  const concreteLightMat = makeToon('#CFCBC0');
  const concreteMidMat = makeToon('#B5B0A3');
  const stonePlinthMat = makeToon('#8C887E');
  const asphaltMat = makeToon('#52504A');
  const darkMetalMat = makeToon('#323438');
  const steelMat = makeToon('#8F8D85');
  const timberMat = makeToon('#8A603E');
  const timberDarkMat = makeToon('#573B26');
  const roofTerracottaMat = makeToon(USM98_PALETTE.terracottaRoof);
  const roofSlateBlueMat = makeToon('#4E6782');
  const creamMat = makeToon('#ECE7DA');
  const waterMat = makeToon('#4B7D92');
  const goldAccentMat = makeToon('#C89B42');
  const safetyYellowMat = makeToon('#C9A43D');
  const glassDarkMat = makeToon('#304152');
  const portalRecessMat = makeToon('#1E2228');

  // Procedural USM98 brick, terracotta roof tile & red/cream awning textures
  const bindCanvasTex = (
    canvas: HTMLCanvasElement | null,
    repeatX = 1,
    repeatY = 1
  ): THREE.CanvasTexture | undefined => {
    if (!canvas) return undefined;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (trackTex) trackTex(tex);
    return tex;
  };
  const brickWallTex = bindCanvasTex(createUsm98BrickCanvas(USM98_PALETTE.brickRed, 11), 2, 1);
  const shingleRoofTex = bindCanvasTex(createUsm98ShingleRoofCanvas(USM98_PALETTE.terracottaRoof, 13), 2, 1);
  const redAwningTex = bindCanvasTex(createUsm98AwningCanvas(USM98_PALETTE.awningRed, USM98_PALETTE.awningCream), 1, 1);
  const clubBrickMat = makeToon('#FFFFFF');
  if (brickWallTex) clubBrickMat.map = brickWallTex;
  else clubBrickMat.color.set(USM98_PALETTE.brickRed);
  const tiledRoofMat = makeToon('#FFFFFF');
  if (shingleRoofTex) tiledRoofMat.map = shingleRoofTex;
  else tiledRoofMat.color.set(USM98_PALETTE.terracottaRoof);
  const stripedAwningMat = makeToon('#FFFFFF');
  if (redAwningTex) stripedAwningMat.map = redAwningTex;
  else stripedAwningMat.color.set(USM98_PALETTE.awningRed);
  const vintageRedMat = makeToon('#9C443B');
  const vintageGreenMat = makeToon('#446C4B');

  const warmGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F5E4B8' }));
  const lampGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F7EBC0' }));
  const signGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: weatheredPrimary }));
  nightGlowMaterials.push(warmGlowMat, lampGlowMat, signGlowMat);

  // Soft radial warm ground light pool under plaza lamp posts (toggled by time-of-day)
  let plazaLampPoolTex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g2d = c.getContext('2d');
    if (g2d) {
      const grad = g2d.createRadialGradient(32, 32, 2, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 240, 178, 0.85)');
      grad.addColorStop(0.45, 'rgba(253, 224, 130, 0.36)');
      grad.addColorStop(1, 'rgba(253, 224, 130, 0)');
      g2d.fillStyle = grad;
      g2d.fillRect(0, 0, 64, 64);
    }
    plazaLampPoolTex = new THREE.CanvasTexture(c);
    plazaLampPoolTex.colorSpace = THREE.SRGBColorSpace;
    if (trackTex) trackTex(plazaLampPoolTex);
  }
  const plazaLampPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FDE68A',
      map: plazaLampPoolTex ?? undefined,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const plazaLampPoolGeo = trackGeo(new THREE.CircleGeometry(2.25, 14));
  plazaLampPoolGeo.rotateX(-Math.PI / 2);

  const carMats = CAR_COLORS.map((hex) => makeToon(hex));

  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8));
  wheelGeo.rotateZ(Math.PI / 2);
  const carWheelGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 7));
  carWheelGeo.rotateZ(Math.PI / 2);
  const carBodyGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.34, 1.82));
  const carCabinGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.26, 0.96));
  const postSlimGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 6));
  const umbrellaPoleGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.12, 5));
  const umbrellaTopGeo = trackGeo(new THREE.ConeGeometry(0.58, 0.25, 8));
  const tableTopGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 8));
  const tableBaseGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.05, 6));
  const stoolGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.095, 0.28, 6));

  const addUmbrellaTable = (parent: THREE.Group, lx: number, lz: number, mat: THREE.Material) => {
    const base = new THREE.Mesh(tableBaseGeo, darkMetalMat);
    base.position.set(lx, 0.025, lz);
    const pole = new THREE.Mesh(umbrellaPoleGeo, darkMetalMat);
    pole.position.set(lx, 0.56, lz);
    const table = new THREE.Mesh(tableTopGeo, creamMat);
    table.position.set(lx, 0.48, lz);
    const canopy = new THREE.Mesh(umbrellaTopGeo, mat);
    canopy.position.set(lx, 1.2, lz);
    parent.add(base, pole, table, canopy);
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2 + 0.45;
      const stool = new THREE.Mesh(stoolGeo, s % 2 === 0 ? mat : darkMetalMat);
      stool.position.set(lx + Math.cos(ang) * 0.48, 0.14, lz + Math.sin(ang) * 0.48);
      parent.add(stool);
    }
  };

  // =========================================================================
  // 0. FLUSH ARCHITECTURAL STADIUM EXTERIOR WALL ENTRANCES (MATCHDAY & VENUE)
  //    Local +Z points strictly outward from the stadium facade wall!
  // =========================================================================
  for (let i = 0; i < plan.entrances.length; i++) {
    const ent: ExteriorWallEntrancePlacement = plan.entrances[i];
    const eg = new THREE.Group();
    eg.name = `StadiumWallEntrance_${ent.id}`;
    eg.position.set(ent.x, 0, ent.z);
    eg.rotation.y = ent.rotY;

    const w = ent.width;
    const h = ent.height;
    const d = ent.depth;
    const accentMat = ent.isAwayGate ? awayPrimaryMat : clubPrimaryMat;
    const trimMat = ent.isAwayGate ? creamMat : clubSecondaryMat;

    // 1. Wide concrete entry landing & threshold steps seated on ground
    const lowerStep = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.85, 0.1, d + 0.92)),
      stonePlinthMat
    );
    lowerStep.position.set(0, 0.05, d * 0.42 + 0.22);
    const upperStep = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.42, 0.12, d + 0.42)),
      concreteMidMat
    );
    upperStep.position.set(0, 0.16, d * 0.38);
    eg.add(lowerStep, upperStep);

    // 2. Outer architectural surround piers anchored flush into the stadium wall (-0.28..+d*0.58)
    const pierW = ent.style === 'monumental_vestibule' ? 0.58 : ent.style === 'grand_portal' ? 0.48 : 0.38;
    const frameDepth = d * 0.62 + 0.28;
    const pierMat = ent.style === 'heritage_gate' ? roofTerracottaMat : concreteLightMat;
    for (const sx of [-1, 1]) {
      const pier = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pierW, h + 0.14, frameDepth)),
        pierMat
      );
      pier.position.set(sx * (w * 0.5 - pierW * 0.35), (h + 0.14) * 0.5, frameDepth * 0.5 - 0.28);
      eg.add(pier);

      // Vertical club accent stripe on each entrance pier
      const pierAccent = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(pierW * 0.38, h * 0.86, 0.1)),
        accentMat
      );
      pierAccent.position.set(sx * (w * 0.5 - pierW * 0.35), h * 0.46, frameDepth - 0.26);
      eg.add(pierAccent);
    }

    // 3. Recessed dark concourse aperture + warm illuminated interior lobby glow
    const openingW = Math.max(1.4, w - pierW * 1.9);
    const openingH = Math.max(1.05, h * 0.72);
    const recessBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(openingW, openingH, 0.24)),
      portalRecessMat
    );
    recessBack.position.set(0, 0.22 + openingH * 0.5, 0.06);
    const warmConcourse = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(openingW * 0.9, openingH * 0.82, 0.08)),
      warmGlowMat
    );
    warmConcourse.position.set(0, 0.22 + openingH * 0.48, 0.19);
    eg.add(recessBack, warmConcourse);

    // 4. Glazed entrance doors & metallic mullions splitting entry bays
    const doorBays = ent.style === 'monumental_vestibule' ? 4 : ent.style === 'grand_portal' ? 3 : 2;
    const mullionGeo = trackGeo(new THREE.BoxGeometry(0.08, openingH, 0.14));
    for (let b = 0; b <= doorBays; b++) {
      const mx = -openingW * 0.5 + (b / doorBays) * openingW;
      const mullion = new THREE.Mesh(mullionGeo, darkMetalMat);
      mullion.position.set(mx, 0.22 + openingH * 0.5, 0.25);
      eg.add(mullion);
    }
    // Horizontal door transom bar
    const transom = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(openingW + 0.08, 0.1, 0.16)),
      darkMetalMat
    );
    transom.position.set(0, 0.22 + openingH * 0.76, 0.26);
    eg.add(transom);

    // 5. Bold club-colored lintel fascia header & cantilevered weather canopy
    const lintelH = ent.style === 'monumental_vestibule' ? 0.56 : ent.style === 'grand_portal' ? 0.46 : 0.36;
    const lintel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.34, lintelH, frameDepth + 0.16)),
      accentMat
    );
    lintel.position.set(0, h + 0.02, frameDepth * 0.5 - 0.22);
    eg.add(lintel);

    const canopyDepth = d + 0.36;
    const canopy = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.58, 0.16, canopyDepth)),
      ent.style === 'heritage_gate' ? darkMetalMat : glassDarkMat
    );
    canopy.position.set(0, h + lintelH * 0.42, canopyDepth * 0.5 - 0.22);
    canopy.rotation.x = 0.06;
    eg.add(canopy);

    // Crisp secondary trim lip & illuminated gate-number sign strip across canopy front
    const canopyLip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.62, 0.12, 0.14)),
      trimMat
    );
    canopyLip.position.set(0, h + lintelH * 0.36, canopyDepth - 0.22);
    const gateSignGlow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.58, 0.18, 0.1)),
      ent.isAwayGate ? warmGlowMat : signGlowMat
    );
    gateSignGlow.position.set(0, h + lintelH * 0.56, canopyDepth - 0.18);
    eg.add(canopyLip, gateSignGlow);

    // 6. Monumental / Grand portal diagonal steel canopy tie-rods & exterior turnstile bollards
    if (ent.style === 'monumental_vestibule' || ent.style === 'grand_portal') {
      for (const sx of [-1, 1]) {
        const tieRod = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.04, 0.04, canopyDepth * 0.9, 5)),
          steelMat
        );
        tieRod.rotation.x = Math.PI * 0.34;
        tieRod.position.set(sx * (w * 0.42), h + lintelH * 0.72, canopyDepth * 0.48 - 0.1);
        eg.add(tieRod);
      }
      // Low stainless entry bollards framing the concourse doors
      const bollardCount = ent.style === 'monumental_vestibule' ? 4 : 3;
      const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 0.52, 6));
      for (let b = 0; b < bollardCount; b++) {
        const bx = -openingW * 0.36 + (b / Math.max(1, bollardCount - 1)) * (openingW * 0.72);
        const bollard = new THREE.Mesh(bollardGeo, steelMat);
        bollard.position.set(bx, 0.44, d * 0.66);
        eg.add(bollard);
      }
    }

    group.add(eg);
  }

  for (let idx = 0; idx < plan.amenities.length; idx++) {
    const item: ExteriorAmenityPlacement = plan.amenities[idx];
    const g = new THREE.Group();
    g.position.set(item.x, 0, item.z);
    g.rotation.y = item.rotY;
    g.scale.setScalar(item.scale);

    switch (item.kind) {
      case 'clubhouse': {
        // Classic USM98 brick pub/clubhouse with terracotta pitched roof, striped awning & timber benches
        const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.55, 0.18, 3.15)), stonePlinthMat);
        plinth.position.y = 0.09;
        const walls = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 1.58, 2.4)), clubBrickMat);
        walls.position.set(0, 0.96, -0.1);
        const roofL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.38, 0.18, 1.68)), tiledRoofMat);
        roofL.position.set(0, 2.02, -0.7);
        roofL.rotation.x = -0.4;
        const roofR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.38, 0.18, 1.68)), tiledRoofMat);
        roofR.position.set(0, 2.02, 0.5);
        roofR.rotation.x = 0.4;
        const ridgeCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.42, 0.12, 0.18)), stonePlinthMat);
        ridgeCap.position.set(0, 2.34, -0.1);
        const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.72, 0.42)), clubBrickMat);
        chimney.position.set(-1.3, 2.32, -0.48);
        const win1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.62, 0.08)), warmGlowMat);
        win1.position.set(-0.98, 1.02, 1.12);
        const win2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.62, 0.08)), warmGlowMat);
        win2.position.set(0.98, 1.02, 1.12);
        const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 1.15, 0.1)), timberDarkMat);
        door.position.set(0, 0.74, 1.12);
        const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.96, 0.1, 0.92)), stripedAwningMat);
        awning.position.set(0, 1.48, 1.46);
        awning.rotation.x = 0.25;
        // Two wooden pub picnic benches flanking entrance
        for (const bx of [-1.2, 1.2]) {
          const benchTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.07, 0.5)), timberMat);
          benchTop.position.set(bx, 0.42, 2.25);
          const benchSeatL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.06, 0.18)), timberDarkMat);
          benchSeatL.position.set(bx, 0.24, 1.9);
          const benchSeatR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.06, 0.18)), timberDarkMat);
          benchSeatR.position.set(bx, 0.24, 2.6);
          g.add(benchTop, benchSeatL, benchSeatR);
        }
        g.add(plinth, walls, roofL, roofR, ridgeCap, chimney, win1, win2, door, awning);
        addUmbrellaTable(g, -1.65, 2.02, vintageRedMat);
        addUmbrellaTable(g, 1.65, 2.02, clubPrimaryMat);
        break;
      }

      case 'megastore': {
        // Two-tone cream & brick USM98 megastore with pitched slate-blue roof & crisp shopfront
        const isTwoStory = plan.tier === 'professional' || plan.tier === 'colossus';
        const h = isTwoStory ? 2.85 : 2.05;
        const w = isTwoStory ? 5.6 : 4.5;
        const d = isTwoStory ? 3.2 : 2.65;

        const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.5, 0.18, d + 0.72)), stonePlinthMat);
        base.position.y = 0.09;
        const lowerBrick = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.04, h * 0.36, d + 0.04)), clubBrickMat);
        lowerBrick.position.y = 0.18 + h * 0.18;
        const shell = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), creamMat);
        shell.position.y = 0.18 + h * 0.5;
        const glassFront = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(w * 0.84, h * 0.56, 0.12)),
          warmGlowMat
        );
        glassFront.position.set(0, 0.18 + h * 0.4, d * 0.5 + 0.03);
        for (const mx of [-0.3, 0, 0.3]) {
          const mull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, h * 0.58, 0.16)), darkMetalMat);
          mull.position.set(mx * w, 0.18 + h * 0.4, d * 0.5 + 0.05);
          g.add(mull);
        }
        // Pitched slate-blue corrugated megastore roof (echoes the USM98 foreground blue-roofed shop)
        const pitchRoofF = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.45, 0.16, d * 0.62)), roofSlateBlueMat);
        pitchRoofF.position.set(0, 0.18 + h + 0.28, d * 0.24);
        pitchRoofF.rotation.x = 0.32;
        const pitchRoofB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.45, 0.16, d * 0.62)), roofSlateBlueMat);
        pitchRoofB.position.set(0, 0.18 + h + 0.28, -d * 0.24);
        pitchRoofB.rotation.x = -0.32;
        const canopyAwning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.28, 0.1, 0.78)), clubPrimaryMat);
        canopyAwning.position.set(0, 0.18 + h * 0.72, d * 0.5 + 0.34);
        canopyAwning.rotation.x = 0.22;
        const signBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.66, 0.34, 0.16)), signGlowMat);
        signBar.position.set(0, 0.18 + h * 0.86, d * 0.5 + 0.14);
        for (const sx of [-1, 1]) {
          const pil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, h, 0.34)), clubPrimaryMat);
          pil.position.set(sx * (w * 0.5 - 0.12), 0.18 + h * 0.5, d * 0.5 + 0.06);
          g.add(pil);
        }
        g.add(base, shell, lowerBrick, glassFront, pitchRoofF, pitchRoofB, canopyAwning, signBar);
        break;
      }

      case 'food_kiosk': {
        // Vintage USM98 fast-food kiosk with yellow/red/green marquee fascia & striped awning
        const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.55, 0.12, 2.6)), stonePlinthMat);
        pad.position.y = 0.06;
        const kioskAccentMat = idx % 3 === 0 ? safetyYellowMat : idx % 3 === 1 ? vintageRedMat : vintageGreenMat;
        const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.78, 0.88, 1.62)), creamMat);
        counter.position.set(0, 0.56, -0.1);
        const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.82, 0.3, 1.66)), kioskAccentMat);
        stripe.position.set(0, 0.38, -0.1);
        const hatchBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.58, 0.76, 1.28)), darkMetalMat);
        hatchBack.position.set(0, 1.36, -0.2);
        const menuGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.28, 0.08)), warmGlowMat);
        menuGlow.position.set(0, 1.46, 0.46);
        for (const px of [-1.25, 1.25]) {
          for (const pz of [-0.82, 0.62]) {
            const p = new THREE.Mesh(postSlimGeo, darkMetalMat);
            p.position.set(px, 1.12, pz);
            g.add(p);
          }
        }
        const aw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.16, 0.12, 2.24)), stripedAwningMat);
        aw.position.set(0, 1.86, 0.04);
        aw.rotation.x = 0.18;
        // Bold USM98 marquee header band (yellow/red/green contrasting signboard)
        const marqueeBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.72, 0.46, 0.24)), kioskAccentMat);
        marqueeBox.position.set(0, 2.18, 0.5);
        const marqueeRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.78, 0.08, 0.28)), darkMetalMat);
        marqueeRim.position.set(0, 2.42, 0.5);
        const marqueeTextBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.16, 0.06)), warmGlowMat);
        marqueeTextBar.position.set(0, 2.18, 0.63);
        g.add(pad, counter, stripe, hatchBack, menuGlow, aw, marqueeBox, marqueeRim, marqueeTextBar);
        addUmbrellaTable(g, -1.52, 1.42, kioskAccentMat);
        addUmbrellaTable(g, 1.52, 1.42, clubPrimaryMat);
        break;
      }

      case 'snack_van': {
        const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.28, 1.38)), creamMat);
        hull.position.set(0, 0.94, 0);
        const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.64, 0.28, 1.42)), clubPrimaryMat);
        stripe.position.set(0, 0.76, 0);
        const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 1.05, 1.32)), clubPrimaryMat);
        cab.position.set(1.58, 0.82, 0);
        const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.46, 1.12)), glassDarkMat);
        windshield.position.set(1.94, 1.0, 0);
        const serveWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.56, 0.1)), warmGlowMat);
        serveWin.position.set(-0.2, 1.16, 0.69);
        const hatchAwning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.08, 0.65)), clubSecondaryMat);
        hatchAwning.position.set(-0.2, 1.56, 0.96);
        hatchAwning.rotation.x = 0.26;
        for (const wx of [-0.82, 1.28]) {
          for (const wz of [-0.68, 0.68]) {
            const w = new THREE.Mesh(wheelGeo, darkMetalMat);
            w.rotation.y = Math.PI / 2;
            w.position.set(wx, 0.28, wz);
            g.add(w);
          }
        }
        g.add(hull, stripe, cab, windshield, serveWin, hatchAwning);
        break;
      }

      case 'ticket_booth': {
        const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.12, 1.7)), stonePlinthMat);
        plinth.position.y = 0.06;
        const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 1.55, 1.3)), concreteLightMat);
        body.position.y = 0.9;
        const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.54, 0.1)), warmGlowMat);
        win.position.set(0, 1.12, 0.65);
        const ledge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.08, 0.34)), darkMetalMat);
        ledge.position.set(0, 0.82, 0.78);
        const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.18, 1.85)), clubPrimaryMat);
        roof.position.set(0, 1.74, 0.14);
        const roofBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.34, 0.09, 0.12)), clubSecondaryMat);
        roofBand.position.set(0, 1.86, 1.02);
        g.add(plinth, body, win, ledge, roof, roofBand);
        break;
      }

      case 'turnstile_gate': {
        const span = 3.5;
        for (const sx of [-1, 1]) {
          const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 2.25, 0.58)), concreteMidMat);
          pylon.position.set(sx * (span * 0.5), 1.125, 0);
          const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.22, 0.64)), clubPrimaryMat);
          cap.position.set(sx * (span * 0.5), 2.32, 0);
          g.add(pylon, cap);
        }
        const header = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span + 0.65, 0.44, 0.54)), clubPrimaryMat);
        header.position.y = 2.38;
        const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span + 0.7, 0.12, 0.58)), clubSecondaryMat);
        trim.position.y = 2.64;
        const lightBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span * 0.75, 0.1, 0.14)), warmGlowMat);
        lightBar.position.set(0, 2.12, 0.22);
        for (const tx of [-0.85, 0, 0.85]) {
          const consoleMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 0.76)), steelMat);
          consoleMesh.position.set(tx, 0.36, 0);
          g.add(consoleMesh);
        }
        g.add(header, trim, lightBar);
        break;
      }

      case 'fan_plaza_fountain': {
        const outerRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.25, 2.4, 0.34, 18)), concreteLightMat);
        outerRim.position.y = 0.17;
        const water = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.92, 1.92, 0.08, 18)), waterMat);
        water.position.y = 0.32;
        const centerPedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.62, 1.1, 10)), stonePlinthMat);
        centerPedestal.position.y = 0.72;
        const upperBasin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.92, 0.44, 0.24, 12)), concreteLightMat);
        upperBasin.position.y = 1.24;
        const monumentBall = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.42, 0)), goldAccentMat);
        monumentBall.position.y = 1.72;
        const ringAccent = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.68, 0.05, 6, 16)), clubPrimaryMat);
        ringAccent.rotation.x = Math.PI / 2;
        ringAccent.position.y = 1.38;
        g.add(outerRim, water, centerPedestal, upperBasin, monumentBall, ringAccent);
        for (let b = 0; b < 4; b++) {
          const ba = (b / 4) * Math.PI * 2 + Math.PI / 4;
          const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.34, 0.38)), concreteMidMat);
          bench.position.set(Math.cos(ba) * 2.95, 0.17, Math.sin(ba) * 2.95);
          bench.rotation.y = -ba + Math.PI / 2;
          g.add(bench);
        }
        break;
      }

      case 'fan_stage_screen': {
        const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.36, 1.85)), darkMetalMat);
        deck.position.y = 0.18;
        const deckTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.84, 0.1, 1.89)), clubPrimaryMat);
        deckTrim.position.y = 0.34;
        for (const sx of [-1.55, 1.55]) {
          const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 3.0, 0.24)), steelMat);
          col.position.set(sx, 1.68, -0.42);
          g.add(col);
        }
        const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.55, 1.85, 0.24)), darkMetalMat);
        bezel.position.set(0, 2.35, -0.4);
        const screen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.22, 1.54, 0.08)), signGlowMat);
        screen.position.set(0, 2.35, -0.26);
        const roofBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.85, 0.22, 0.42)), clubSecondaryMat);
        roofBar.position.set(0, 3.36, -0.4);
        g.add(deck, deckTrim, bezel, screen, roofBar);
        break;
      }

      case 'team_bus_home':
      case 'team_bus_away': {
        const isAway = item.kind === 'team_bus_away';
        const busPrimary = isAway ? awayPrimaryMat : clubPrimaryMat;
        const busStripe = isAway ? creamMat : clubSecondaryMat;

        // Grounded painted VIP Coach Bay tarmac pad & crisp white parking bay lines
        const bayPad = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.55, 0.06, 6.25)),
          asphaltMat
        );
        bayPad.position.y = 0.03;
        const bayBorderL = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.08, 0.02, 6.05)),
          creamMat
        );
        bayBorderL.position.set(-1.18, 0.07, 0);
        const bayBorderR = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.08, 0.02, 6.05)),
          creamMat
        );
        bayBorderR.position.set(1.18, 0.07, 0);
        const bayStopBar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.38, 0.02, 0.1)),
          isAway ? safetyYellowMat : busPrimary
        );
        bayStopBar.position.set(0, 0.07, 2.98);

        // Lower chassis bumper skirt + sculpted main coach hull
        const chassisSkirt = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.74, 0.3, 5.45)),
          darkMetalMat
        );
        chassisSkirt.position.set(0, 0.44, 0);

        const body = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.72, 1.54, 5.42)),
          busPrimary
        );
        body.position.set(0, 1.24, 0);

        // White aerodynamic roof cap + dual rooftop HVAC pods
        const roofCap = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.62, 0.14, 5.22)),
          creamMat
        );
        roofCap.position.set(0, 2.04, -0.04);
        const hvacRear = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.06, 0.2, 1.55)),
          concreteLightMat
        );
        hvacRear.position.set(0, 2.18, -1.05);
        const hvacMid = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.92, 0.16, 1.1)),
          concreteLightMat
        );
        hvacMid.position.set(0, 2.16, 0.85);

        // Bold twin horizontal team livery stripe & central crest badge panel on both sides
        const stripe = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.78, 0.26, 5.46)),
          busStripe
        );
        stripe.position.set(0, 1.0, 0);
        const sideBadgePlate = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.8, 0.42, 1.28)),
          creamMat
        );
        sideBadgePlate.position.set(0, 1.02, 0.15);
        const sideBadgeCore = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.82, 0.28, 0.96)),
          busPrimary
        );
        sideBadgeCore.position.set(0, 1.02, 0.15);

        // Panoramic tinted side windows + sleek dark window mullions
        const sideGlass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.76, 0.56, 4.72)),
          glassDarkMat
        );
        sideGlass.position.set(0, 1.56, 0.1);
        for (const mz of [-1.45, -0.45, 0.55, 1.55]) {
          const mullion = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(1.78, 0.58, 0.08)),
            darkMetalMat
          );
          mullion.position.set(0, 1.56, mz);
          g.add(mullion);
        }

        // Swept front windshield + illuminated LED destination header + side mirrors
        const frontGlass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.56, 0.78, 0.12)),
          glassDarkMat
        );
        frontGlass.position.set(0, 1.5, 2.68);
        const destLed = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.18, 0.13, 0.08)),
          warmGlowMat
        );
        destLed.position.set(0, 1.92, 2.71);
        for (const mx of [-0.94, 0.94]) {
          const mirror = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.12, 0.26, 0.14)),
            darkMetalMat
          );
          mirror.position.set(mx, 1.48, 2.62);
          g.add(mirror);
        }

        // Warm front headlights + ruby rear tail lights
        const tailLightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F43F5E' }));
        nightGlowMaterials.push(tailLightMat);
        for (const hx of [-0.58, 0.58]) {
          const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.14, 0.08)), warmGlowMat);
          hl.position.set(hx, 0.72, 2.72);
          const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.08)), tailLightMat);
          tl.position.set(hx, 0.76, -2.72);
          g.add(hl, tl);
        }

        // 6 heavy coach tires with metallic alloy hubcaps
        const hubGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.25, 8));
        hubGeo.rotateZ(Math.PI / 2);
        for (const wz of [-1.85, -0.96, 1.76]) {
          for (const wx of [-0.85, 0.85]) {
            const w = new THREE.Mesh(wheelGeo, darkMetalMat);
            w.position.set(wx, 0.32, wz);
            const hub = new THREE.Mesh(hubGeo, steelMat);
            hub.position.set(wx, 0.32, wz);
            g.add(w, hub);
          }
        }

        g.add(
          bayPad,
          bayBorderL,
          bayBorderR,
          bayStopBar,
          chassisSkirt,
          body,
          roofCap,
          hvacRear,
          hvacMid,
          stripe,
          sideBadgePlate,
          sideBadgeCore,
          sideGlass,
          frontGlass,
          destLed
        );
        break;
      }

      case 'transit_station': {
        const platform = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.24, 7.6)), concreteMidMat);
        platform.position.y = 0.12;
        const safetyEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.04, 7.55)), safetyYellowMat);
        safetyEdge.position.set(1.16, 0.25, 0);
        for (const pz of [-2.8, -0.95, 0.95, 2.8]) {
          const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.2, 0.18)), steelMat);
          col.position.set(-0.55, 1.22, pz);
          g.add(col);
        }
        const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.14, 7.8)), glassDarkMat);
        canopy.position.set(-0.08, 2.38, 0);
        canopy.rotation.z = -0.08;
        const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.24, 7.82)), clubPrimaryMat);
        fascia.position.set(1.24, 2.32, 0);
        const signGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.18, 2.4)), warmGlowMat);
        signGlow.position.set(1.31, 2.32, 0);

        const tramBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 1.38, 6.2)), creamMat);
        tramBody.position.set(2.15, 0.9, 0);
        const tramStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.46, 0.28, 6.24)), clubPrimaryMat);
        tramStripe.position.set(2.15, 0.62, 0);
        const tramWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.48, 5.45)), glassDarkMat);
        tramWin.position.set(2.15, 1.18, 0);
        g.add(platform, safetyEdge, canopy, fascia, signGlow, tramBody, tramStripe, tramWin);
        break;
      }

      case 'parking_lot': {
        const totalCars = Math.max(4, item.carCount ?? 8);
        const cols = Math.ceil(totalCars / 2);
        const lotW = Math.max(5.4, cols * 1.32 + 1.1);
        const lotD = 5.6;

        const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(lotW, 0.08, lotD)), asphaltMat);
        pad.position.y = 0.04;
        const border = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(lotW + 0.26, 0.06, lotD + 0.26)), stonePlinthMat);
        border.position.y = 0.02;
        g.add(border, pad);

        const stripeGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.02, 1.95));
        for (let c = 0; c <= cols; c++) {
          const sx = -lotW * 0.5 + 0.55 + c * ((lotW - 1.1) / cols);
          for (const rz of [-1.58, 1.58]) {
            const st = new THREE.Mesh(stripeGeo, creamMat);
            st.position.set(sx, 0.09, rz);
            g.add(st);
          }
        }

        let placed = 0;
        for (let r = 0; r < 2 && placed < totalCars; r++) {
          const rz = r === 0 ? -1.6 : 1.6;
          for (let c = 0; c < cols && placed < totalCars; c++) {
            const cx = -lotW * 0.5 + 0.55 + (c + 0.5) * ((lotW - 1.1) / cols);
            const car = new THREE.Group();
            car.position.set(cx, 0.08, rz);
            car.rotation.y = r === 0 ? 0 : Math.PI;
            const cMat = carMats[(placed * 3 + idx) % carMats.length];
            const cBody = new THREE.Mesh(carBodyGeo, cMat);
            cBody.position.y = 0.3;
            const cCabin = new THREE.Mesh(carCabinGeo, glassDarkMat);
            cCabin.position.set(0, 0.58, -0.06);
            const cRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.06, 0.78)), cMat);
            cRoof.position.set(0, 0.72, -0.06);
            car.add(cBody, cCabin, cRoof);
            for (const wx of [-0.46, 0.46]) {
              for (const wz of [-0.56, 0.56]) {
                const cw = new THREE.Mesh(carWheelGeo, darkMetalMat);
                cw.position.set(wx, 0.16, wz);
                car.add(cw);
              }
            }
            g.add(car);
            placed++;
          }
        }
        break;
      }

      case 'bike_rack': {
        const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.08, 1.4)), concreteMidMat);
        pad.position.y = 0.04;
        g.add(pad);
        const hoopGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.035, 5, 10, Math.PI));
        for (let b = 0; b < 5; b++) {
          const bx = -1.0 + b * 0.5;
          const hoop = new THREE.Mesh(hoopGeo, steelMat);
          hoop.position.set(bx, 0.08, 0);
          hoop.rotation.y = Math.PI / 2;
          g.add(hoop);
          if (b % 2 === 0) {
            const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.34, 0.85)), clubPrimaryMat);
            frame.position.set(bx + 0.1, 0.32, 0.05);
            g.add(frame);
          }
        }
        break;
      }

      case 'lamp_post': {
        const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 0.24, 6)), darkMetalMat);
        base.position.y = 0.12;
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 2.75, 6)), darkMetalMat);
        pole.position.y = 1.5;
        const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.07, 0.52)), darkMetalMat);
        arm.position.set(0, 2.86, 0.22);
        const globe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 7, 6)), lampGlowMat);
        globe.position.set(0, 2.78, 0.44);
        const lightPool = new THREE.Mesh(plazaLampPoolGeo, plazaLampPoolMat);
        lightPool.position.set(0, 0.03, 0.22);
        g.add(base, pole, arm, globe, lightPool);
        break;
      }

      case 'plaza_flagpole': {
        const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.22, 7)), stonePlinthMat);
        plinth.position.y = 0.11;
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.06, 3.85, 6)), steelMat);
        pole.position.y = 2.04;
        const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 6, 5)), goldAccentMat);
        finial.position.y = 4.0;
        const pennant = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.04, 1.35, 0.52)),
          idx % 2 === 0 ? clubPrimaryMat : clubSecondaryMat
        );
        pennant.position.set(0, 3.15, 0.28);
        g.add(plinth, pole, finial, pennant);
        break;
      }
    }

    group.add(g);
  }

  scene.add(group);

  // =========================================================================
  // 2. GPU-INSTANCED WALKING EXTERIOR FANS (4 Draw Calls, Zero Allocations)
  // =========================================================================
  const sortedWalkers: ExteriorWalkerSpec[] = [...plan.walkers].sort(
    (a, b) => a.activationThreshold - b.activationThreshold
  );
  const maxWalkers = sortedWalkers.length;

  const walkersGroup = new THREE.Group();
  walkersGroup.name = 'StadiumExteriorWalkers';

  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.2, 8));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#0F172A',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );

  // Calibrated standing human scale (~0.94 units tall: sculpted rounded silhouette, zero blocky voxel edges)
  const legsGeo = trackGeo(createSculptedFanLegsGeometry(0.21, 0.34, 0.15, 8));
  const torsoGeo = trackGeo(createSculptedFanTorsoGeometry(0.3, 0.38, 0.19, 14));
  const headGeo = trackGeo(createSculptedFanHeadGeometry(0.126, 12, 10));

  const legsMat = makeToon('#1E293B');
  const torsoInstMat = makeToon('#FFFFFF');
  if (ctx.torsoTex) {
    torsoInstMat.map = ctx.torsoTex;
    torsoInstMat.needsUpdate = true;
  }
  const headInstMat = makeToon('#FFFFFF');
  if (ctx.headTex) {
    headInstMat.map = ctx.headTex;
    headInstMat.needsUpdate = true;
  }

  const shadowInst = new THREE.InstancedMesh(shadowGeo, shadowMat, Math.max(1, maxWalkers));
  const legsInst = new THREE.InstancedMesh(legsGeo, legsMat, Math.max(1, maxWalkers));
  const torsoInst = new THREE.InstancedMesh(torsoGeo, torsoInstMat, Math.max(1, maxWalkers));
  const headInst = new THREE.InstancedMesh(headGeo, headInstMat, Math.max(1, maxWalkers));

  shadowInst.frustumCulled = false;
  legsInst.frustumCulled = false;
  torsoInst.frustumCulled = false;
  headInst.frustumCulled = false;

  const scratchColor = new THREE.Color();
  const homePriCol = new THREE.Color(primaryHex);
  const homeSecCol = new THREE.Color(secondaryHex);
  const awayPriCol = new THREE.Color(awayPrimaryHex);
  const casualDarkCol = new THREE.Color('#334155');
  const casualLightCol = new THREE.Color('#E2E8F0');

  const paintWalkerColors = () => {
    for (let i = 0; i < maxWalkers; i++) {
      const w = sortedWalkers[i];
      if (w.colorBucket === 0) scratchColor.copy(homePriCol);
      else if (w.colorBucket === 1) scratchColor.copy(homeSecCol);
      else if (w.colorBucket === 2) scratchColor.copy(awayPriCol);
      else if (w.colorBucket === 3) scratchColor.copy(casualDarkCol);
      else scratchColor.copy(casualLightCol);
      torsoInst.setColorAt(i, scratchColor);

      scratchColor.set(SKIN_TONES[w.skinIndex % SKIN_TONES.length]);
      headInst.setColorAt(i, scratchColor);
    }
    if (torsoInst.instanceColor) torsoInst.instanceColor.needsUpdate = true;
    if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
  };
  paintWalkerColors();

  shadowInst.count = 0;
  legsInst.count = 0;
  torsoInst.count = 0;
  headInst.count = 0;
  walkersGroup.visible = false;

  walkersGroup.add(shadowInst, legsInst, torsoInst, headInst);
  scene.add(walkersGroup);

  const dummy = new THREE.Object3D();
  const scratchPose: ExteriorWalkerPose = { x: 0, z: 0, yaw: 0, bobY: 0, strideSwing: 0 };
  let currentActiveCount = 0;

  const animateWalkers = (tSec: number, activeCount: number) => {
    const clamped = Math.max(0, Math.min(maxWalkers, Math.round(activeCount)));
    currentActiveCount = clamped;

    if (clamped <= 0) {
      walkersGroup.visible = false;
      shadowInst.count = 0;
      legsInst.count = 0;
      torsoInst.count = 0;
      headInst.count = 0;
      return;
    }

    walkersGroup.visible = true;
    shadowInst.count = clamped;
    legsInst.count = clamped;
    torsoInst.count = clamped;
    headInst.count = clamped;

    for (let i = 0; i < clamped; i++) {
      const w = sortedWalkers[i];
      evaluateExteriorWalkerPose(w, plan.footprint, tSec, scratchPose);
      const hs = w.heightScale;

      dummy.position.set(scratchPose.x, 0.022, scratchPose.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(hs * 1.12, 1, hs * 1.12);
      dummy.updateMatrix();
      shadowInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(scratchPose.x, 0.17 * hs + scratchPose.bobY * 0.45, scratchPose.z);
      dummy.rotation.set(scratchPose.strideSwing * 0.22, scratchPose.yaw, 0);
      dummy.scale.set(hs, hs, hs);
      dummy.updateMatrix();
      legsInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(scratchPose.x, 0.52 * hs + scratchPose.bobY, scratchPose.z);
      dummy.rotation.set(0.06, scratchPose.yaw, scratchPose.strideSwing * 0.06);
      dummy.scale.set(hs, hs, hs);
      dummy.updateMatrix();
      torsoInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(scratchPose.x, 0.83 * hs + scratchPose.bobY * 1.15, scratchPose.z);
      dummy.rotation.set(0, scratchPose.yaw, 0);
      dummy.scale.set(hs, hs, hs);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
    }

    shadowInst.instanceMatrix.needsUpdate = true;
    legsInst.instanceMatrix.needsUpdate = true;
    torsoInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
  };

  const updateClubColors = (newPrimaryHex: string, newSecondaryHex: string) => {
    const wp = weatherUsm98Pigment(newPrimaryHex, 0.34, 0.08);
    const ws = weatherUsm98Pigment(newSecondaryHex, 0.3, 0.08);
    clubPrimaryMat.color.set(wp);
    clubSecondaryMat.color.set(ws);
    signGlowMat.color.set(wp);
    homePriCol.set(wp);
    homeSecCol.set(ws);
    paintWalkerColors();
  };

  const updateAwayColor = (newAwayHex: string) => {
    const wa = weatherUsm98Pigment(newAwayHex, 0.34, 0.08);
    awayPrimaryMat.color.set(wa);
    awayPriCol.set(wa);
    paintWalkerColors();
  };

  const setNightLampPoolOpacity = (opacity: number) => {
    plazaLampPoolMat.opacity = Math.max(0, Math.min(1, opacity));
    plazaLampPoolMat.visible = opacity > 0.01;
  };

  return {
    group,
    walkersGroup,
    maxWalkers,
    getActiveWalkerCount: () => currentActiveCount,
    animateWalkers,
    updateClubColors,
    updateAwayColor,
    setNightLampPoolOpacity,
    mutableMaterials: [clubPrimaryMat, clubSecondaryMat, awayPrimaryMat, signGlowMat],
  };
}
