import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { batchStaticStadiumMeshes } from './stadiumWebGLBatcher';

test('batchStaticStadiumMeshes merges shared-material, identical solid, and differently-colored vertex-color meshes while protecting excluded subtrees and mutable materials', () => {
  const scene = new THREE.Scene();

  const staticGroup = new THREE.Group();
  const sharedMat = new THREE.MeshToonMaterial({ color: '#475569' });
  const m1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
  m1.position.set(2, 0, 0);
  const m2 = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), sharedMat);
  m2.position.set(-2, 0, 0);
  // Mirrored mesh (negative scale) must preserve flipped winding cleanly
  const m3 = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), sharedMat);
  m3.scale.set(-1, 1, 1);
  m3.position.set(0, 1, 0);
  staticGroup.add(m1, m2, m3);
  scene.add(staticGroup);

  // Separate MeshToonMaterial instances with DIFFERENT colors (Pass 3 vertex-color batch!)
  const toonRed = new THREE.MeshToonMaterial({ color: '#ef4444' });
  const toonBlue = new THREE.MeshToonMaterial({ color: '#3b82f6' });
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), toonRed);
  const t2 = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), toonBlue);
  scene.add(t1, t2);

  // Mutable material with distinct instances must NOT merge across instances
  const mutA = new THREE.MeshBasicMaterial({ color: '#ff0000' });
  const mutB = new THREE.MeshBasicMaterial({ color: '#ff0000' });
  const mutMeshA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mutA);
  const mutMeshB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mutB);
  scene.add(mutMeshA, mutMeshB);

  // Excluded dynamic group must stay untouched and keep matrixAutoUpdate = true
  const dynamicGroup = new THREE.Group();
  const dynMeshA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
  const dynMeshB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
  dynamicGroup.add(dynMeshA, dynMeshB);
  scene.add(dynamicGroup);

  // Tagged __noBatch mesh must stay untouched
  const flaggedMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
  flaggedMesh.userData.__noBatch = true;
  scene.add(flaggedMesh);

  // Transparent mesh must stay untouched
  const glassMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.4 });
  const glass1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glassMat);
  const glass2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glassMat);
  scene.add(glass1, glass2);

  const res = batchStaticStadiumMeshes(scene, {
    excludedObjects: [dynamicGroup],
    mutableMaterials: [mutA, mutB],
  });

  // 3 shared + 2 red/blue = 5 static meshes merged into 1 single vertex-colored MeshToonMaterial draw call!
  assert.equal(res.mergedMeshCount, 1);
  assert.equal(res.sourceMeshesRemoved, 5);
  assert.equal(res.drawCallsSaved, 4);

  const mergedMesh = res.batchedGroup.children[0] as THREE.Mesh;
  const mergedMat = mergedMesh.material as THREE.MeshToonMaterial;
  assert.equal(mergedMat.vertexColors, true);
  assert.ok(mergedMesh.geometry.getAttribute('color'));
  assert.equal(mergedMesh.geometry.getAttribute('position').count > 0, true);

  // Dynamic group & flagged mesh & mutable distinct mats & transparent mats all remain intact
  assert.equal(dynamicGroup.children.length, 2);
  assert.equal(dynMeshA.matrixAutoUpdate, true);
  assert.equal(flaggedMesh.parent, scene);
  assert.equal(mutMeshA.parent, scene);
  assert.equal(mutMeshB.parent, scene);
  assert.equal(glass1.parent, scene);
  assert.equal(glass2.parent, scene);

  // Static untouched meshes have frozen matrices
  assert.equal(mutMeshA.matrixAutoUpdate, false);
  assert.equal(mutMeshB.matrixAutoUpdate, false);
  assert.equal(res.batchedGroup.matrixAutoUpdate, false);
  assert.equal(staticGroup.matrixAutoUpdate, false);
});

test('batchStaticStadiumMeshes directChildrenOnly merges rigid pivot parts without disturbing child Groups', () => {
  const pivot = new THREE.Group();
  const childPivot = new THREE.Group();
  const matA = new THREE.MeshToonMaterial({ color: '#111827' });
  const matB = new THREE.MeshToonMaterial({ color: '#f8fafc' });
  const mutMat = new THREE.MeshToonMaterial({ color: '#ef4444' });

  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.16), matA);
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.16), matB);
  const sock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.1), mutMat);
  const nested = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), matA);
  childPivot.add(nested);
  pivot.add(boot, sole, sock, childPivot);

  const res = batchStaticStadiumMeshes(pivot, {
    directChildrenOnly: true,
    mutableMaterials: [mutMat],
    bakeVertexColors: true,
  });

  // boot + sole merged into 1 child mesh on pivot; sock & childPivot untouched
  assert.equal(res.mergedMeshCount, 1);
  assert.equal(res.sourceMeshesRemoved, 2);
  assert.equal(childPivot.children.length, 1);
  assert.equal(sock.parent, pivot);
});

test('batchStaticStadiumMeshes skips InstancedMesh and hidden meshes safely', () => {
  const scene = new THREE.Scene();
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, 10);
  const hidden1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  hidden1.visible = false;
  const hidden2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  hidden2.visible = false;
  scene.add(inst, hidden1, hidden2);

  const res = batchStaticStadiumMeshes(scene);
  assert.equal(res.mergedMeshCount, 0);
  assert.equal(res.sourceMeshesRemoved, 0);
  assert.equal(inst.parent, scene);
  assert.equal(hidden1.parent, scene);
  assert.equal(hidden2.parent, scene);
});

test('batchStaticStadiumMeshes never freezes matrixAutoUpdate on nested Groups inside excluded or __noBatch ancestors', () => {
  const scene = new THREE.Scene();
  const mat = new THREE.MeshToonMaterial({ color: '#1d4ed8' });

  // Mirror playersGroup -> playerGroup -> bodyPivot -> leftLegPivot -> mesh
  const playersGroup = new THREE.Group();
  const playerGroup = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const leftLegPivot = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.25), mat);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), mat);
  leftLegPivot.add(leg);
  bodyPivot.add(torso, leftLegPivot);
  playerGroup.add(bodyPivot);
  playersGroup.add(playerGroup);
  scene.add(playersGroup);

  // Also test a __noBatch ancestor group with nested child group
  const noBatchAncestor = new THREE.Group();
  noBatchAncestor.userData.__noBatch = true;
  const noBatchChild = new THREE.Group();
  noBatchChild.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  noBatchAncestor.add(noBatchChild);
  scene.add(noBatchAncestor);

  // Control: unrelated static group SHOULD still be frozen
  const staticStand = new THREE.Group();
  staticStand.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat));
  scene.add(staticStand);

  batchStaticStadiumMeshes(scene, {
    excludedObjects: [playersGroup],
    freezeStaticMatrices: true,
  });

  // Excluded ancestor and every descendant pivot must remain unfrozen so runtime poses move world positions!
  assert.equal(playersGroup.matrixAutoUpdate, true);
  assert.equal(playerGroup.matrixAutoUpdate, true);
  assert.equal(bodyPivot.matrixAutoUpdate, true);
  assert.equal(leftLegPivot.matrixAutoUpdate, true);
  assert.equal(torso.matrixAutoUpdate, true);
  assert.equal(leg.matrixAutoUpdate, true);

  assert.equal(noBatchAncestor.matrixAutoUpdate, true);
  assert.equal(noBatchChild.matrixAutoUpdate, true);

  // Confirm moving playerGroup actually moves torso's world position
  playerGroup.position.set(-12.5, 0, 3.2);
  scene.updateMatrixWorld(true);
  const worldPos = new THREE.Vector3();
  torso.getWorldPosition(worldPos);
  assert.ok(Math.abs(worldPos.x - -12.5) < 1e-5);
  assert.ok(Math.abs(worldPos.z - 3.2) < 1e-5);

  // Control static group is still frozen
  assert.equal(staticStand.matrixAutoUpdate, false);
});

test('batchStaticStadiumMeshes directChildrenOnly continues past multi-material siblings', () => {
  const pivot = new THREE.Group();
  const matA = new THREE.MeshToonMaterial({ color: '#111827' });
  const matB = new THREE.MeshToonMaterial({ color: '#f8fafc' });

  const multi = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [matA, matB]);
  const sib1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), matA);
  const sib2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), matB);
  pivot.add(multi, sib1, sib2);

  const res = batchStaticStadiumMeshes(pivot, {
    directChildrenOnly: true,
    bakeVertexColors: true,
  });

  // multi is skipped untouched, while sib1 + sib2 still batch together!
  assert.equal(multi.parent, pivot);
  assert.equal(res.mergedMeshCount, 1);
  assert.equal(res.sourceMeshesRemoved, 2);
});
