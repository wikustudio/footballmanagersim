/**
 * GPU-Instanced 3D Staircase & Aisle Walkers for Football Manager Sim.
 *
 * Renders up to 78 spectators walking up and down stadium staircases in just
 * 3 InstancedMesh draw calls (legs, torso, head) with zero per-frame allocations,
 * calibrated directly to `FAN_3D_METRICS` standing scale so walkers stand naturally
 * taller than seated fans right beside them without overlapping any seats.
 */

import * as THREE from 'three';
import { type GoalCelebrationSide } from './stadiumWebGLCrowd';
import {
  type StadiumStairWalkersPlan,
  type StairWalkerPose,
  evaluateStairWalkerPose,
} from './stadiumStairWalkers';
import {
  createSculptedFanHeadGeometry,
  createSculptedFanLegsGeometry,
  createSculptedFanTorsoGeometry,
} from './fanCharacterGeometry';

export interface StadiumStairWalkers3DRig {
  group: THREE.Group;
  maxWalkers: number;
  getActiveWalkerCount: () => number;
  animateWalkers: (
    tSec: number,
    activeCount: number,
    isGoal: boolean,
    goalSide: GoalCelebrationSide
  ) => void;
  updateClubColors: (primaryHex: string, secondaryHex: string) => void;
  updateAwayColor: (awayHex: string) => void;
}

export interface BuildStadiumStairWalkers3DParams {
  scene: THREE.Scene;
  plan: StadiumStairWalkersPlan;
  primaryHex: string;
  secondaryHex: string;
  awayPrimaryHex: string;
  makeToon: (hex: string, opts?: THREE.MeshToonMaterialParameters) => THREE.MeshToonMaterial;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  torsoTex?: THREE.Texture;
  headTex?: THREE.Texture;
}

const STAIR_SKIN_TONES = ['#E6CEA0', '#DFBA90', '#CCA074', '#AD7750', '#7D5438'];

export function buildStadiumStairWalkers3D(
  params: BuildStadiumStairWalkers3DParams
): StadiumStairWalkers3DRig {
  const { scene, plan, primaryHex, secondaryHex, awayPrimaryHex, makeToon, trackGeo } = params;
  const maxWalkers = plan.walkers.length;

  const group = new THREE.Group();
  group.name = 'StadiumStairWalkers';

  if (maxWalkers === 0 || plan.aisles.length === 0) {
    group.visible = false;
    scene.add(group);
    return {
      group,
      maxWalkers: 0,
      getActiveWalkerCount: () => 0,
      animateWalkers: () => {},
      updateClubColors: () => {},
      updateAwayColor: () => {},
    };
  }

  // Standing spectator scale calibrated directly against FAN_3D_METRICS (sculpted organic silhouette)
  const legsGeo = trackGeo(createSculptedFanLegsGeometry(0.18, 0.24, 0.13, 8));
  const torsoGeo = trackGeo(createSculptedFanTorsoGeometry(0.24, 0.31, 0.16, 12));
  const headGeo = trackGeo(createSculptedFanHeadGeometry(0.102, 12, 10));

  const legsMat = makeToon('#293342');
  const torsoInstMat = makeToon('#F6F4EF', params.torsoTex ? { map: params.torsoTex } : undefined);
  const headInstMat = makeToon('#F6F4EF', params.headTex ? { map: params.headTex } : undefined);

  const legsInst = new THREE.InstancedMesh(legsGeo, legsMat, maxWalkers);
  const torsoInst = new THREE.InstancedMesh(torsoGeo, torsoInstMat, maxWalkers);
  const headInst = new THREE.InstancedMesh(headGeo, headInstMat, maxWalkers);

  legsInst.frustumCulled = false;
  torsoInst.frustumCulled = false;
  headInst.frustumCulled = false;

  const scratchColor = new THREE.Color();
  const homePriCol = new THREE.Color(primaryHex);
  const homeSecCol = new THREE.Color(secondaryHex);
  const awayPriCol = new THREE.Color(awayPrimaryHex);
  const casualDarkCol = new THREE.Color('#3D4756');
  const casualLightCol = new THREE.Color('#C4C7C4');

  const paintWalkerColors = () => {
    for (let i = 0; i < maxWalkers; i++) {
      const w = plan.walkers[i];
      if (w.colorBucket === 0) {
        scratchColor.copy(homePriCol);
      } else if (w.colorBucket === 1) {
        scratchColor.copy(homeSecCol);
      } else if (w.colorBucket === 3) {
        scratchColor.copy(awayPriCol);
      } else {
        scratchColor.copy(i % 2 === 0 ? casualDarkCol : casualLightCol);
      }
      torsoInst.setColorAt(i, scratchColor);

      scratchColor.set(STAIR_SKIN_TONES[w.skinIndex % STAIR_SKIN_TONES.length]);
      headInst.setColorAt(i, scratchColor);
    }
    if (torsoInst.instanceColor) torsoInst.instanceColor.needsUpdate = true;
    if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
  };
  paintWalkerColors();

  legsInst.count = 0;
  torsoInst.count = 0;
  headInst.count = 0;
  group.visible = false;

  group.add(legsInst, torsoInst, headInst);
  scene.add(group);

  const dummy = new THREE.Object3D();
  const scratchPose: StairWalkerPose = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    bobY: 0,
    strideSwing: 0,
    scale: 0,
    isPausing: false,
    isCelebrating: false,
  };
  let currentActiveCount = 0;

  const animateWalkers = (
    tSec: number,
    activeCount: number,
    isGoal: boolean,
    goalSide: GoalCelebrationSide
  ) => {
    const clamped = Math.max(0, Math.min(maxWalkers, Math.round(activeCount)));
    currentActiveCount = clamped;

    if (clamped <= 0) {
      group.visible = false;
      legsInst.count = 0;
      torsoInst.count = 0;
      headInst.count = 0;
      return;
    }

    group.visible = true;
    legsInst.count = clamped;
    torsoInst.count = clamped;
    headInst.count = clamped;

    for (let i = 0; i < clamped; i++) {
      const w = plan.walkers[i];
      const aisle = plan.aisles[w.aisleIndex];
      evaluateStairWalkerPose(plan.dims, w, aisle, tSec, isGoal, goalSide, scratchPose);

      const s = scratchPose.scale;
      if (s <= 0.005) {
        dummy.position.set(0, -50, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        legsInst.setMatrixAt(i, dummy.matrix);
        torsoInst.setMatrixAt(i, dummy.matrix);
        headInst.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const px = scratchPose.x;
      const py = scratchPose.y;
      const pz = scratchPose.z;
      const yaw = scratchPose.yaw;
      const bob = scratchPose.bobY;

      // Legs
      dummy.position.set(px, py + 0.12 * s + bob * 0.45, pz);
      dummy.rotation.set(scratchPose.strideSwing * 0.28, yaw, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      legsInst.setMatrixAt(i, dummy.matrix);

      // Torso
      dummy.position.set(px, py + 0.37 * s + bob, pz);
      dummy.rotation.set(scratchPose.pitch, yaw, scratchPose.strideSwing * 0.07);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      torsoInst.setMatrixAt(i, dummy.matrix);

      // Head
      dummy.position.set(px, py + 0.61 * s + bob * 1.12, pz);
      dummy.rotation.set(scratchPose.pitch * 0.5, yaw, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
    }

    legsInst.instanceMatrix.needsUpdate = true;
    torsoInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
  };

  const updateClubColors = (newPrimaryHex: string, newSecondaryHex: string) => {
    homePriCol.set(newPrimaryHex);
    homeSecCol.set(newSecondaryHex);
    paintWalkerColors();
  };

  const updateAwayColor = (newAwayHex: string) => {
    awayPriCol.set(newAwayHex);
    paintWalkerColors();
  };

  return {
    group,
    maxWalkers,
    getActiveWalkerCount: () => currentActiveCount,
    animateWalkers,
    updateClubColors,
    updateAwayColor,
  };
}
