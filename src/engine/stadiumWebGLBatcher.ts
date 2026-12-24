import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchStaticStadiumMeshesOptions {
  /** Subtrees (and all of their descendants) that are mutated/animated at runtime and must NOT be merged. */
  excludedObjects?: Iterable<THREE.Object3D | null | undefined>;
  /** Materials whose properties (e.g. color/emissive/map) are mutated at runtime; Pass 1 still merges meshes sharing the exact same material instance, while Pass 2/3 never merge across distinct mutable materials. */
  mutableMaterials?: Iterable<THREE.Material | null | undefined>;
  /** Freeze matrixAutoUpdate = false on remaining static meshes outside excluded subtrees. Default: true. */
  freezeStaticMatrices?: boolean;
  /**
   * Merge differently-colored opaque untextured static MeshToon/Basic/Lambert/Standard
   * meshes into shared vertex-colored draw calls (preserving exact colors, gradientMap
   * toon ramps, shadows, and lighting). Default: true.
   */
  bakeVertexColors?: boolean;
  /**
   * If true, only batch direct THREE.Mesh children of `root` (never recursing into child
   * THREE.Groups), ideal for merging rigid sub-parts on articulated player/staff pivots
   * without disturbing limb rotation pivots. Default: false.
   */
  directChildrenOnly?: boolean;
}

export interface BatchStaticStadiumMeshesResult {
  mergedMeshCount: number;
  sourceMeshesRemoved: number;
  batchedGroup: THREE.Group;
  drawCallsSaved: number;
  frozenMatricesCount: number;
}

const TEXTURE_SLOT_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
] as const;

function flipGeometryTriangleWinding(geo: THREE.BufferGeometry): void {
  const index = geo.getIndex();
  if (index) {
    const arr = index.array as Uint16Array | Uint32Array | number[];
    for (let i = 0; i + 2 < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
    return;
  }
  const attrs = geo.attributes;
  for (const key of Object.keys(attrs)) {
    const attr = attrs[key];
    if (!(attr instanceof THREE.BufferAttribute)) continue;
    const itemSize = attr.itemSize;
    const arr = attr.array as Float32Array | Uint16Array | Uint32Array | number[];
    for (let i = 0; i + 2 < attr.count; i += 3) {
      const b1 = (i + 1) * itemSize;
      const b2 = (i + 2) * itemSize;
      for (let k = 0; k < itemSize; k++) {
        const tmp = arr[b1 + k];
        arr[b1 + k] = arr[b2 + k];
        arr[b2 + k] = tmp;
      }
    }
    attr.needsUpdate = true;
  }
}

function getAttributeSignature(geo: THREE.BufferGeometry, ignoreUv = false): string {
  const keys = Object.keys(geo.attributes)
    .filter((k) => !(ignoreUv && k === 'uv'))
    .sort();
  return keys
    .map((k) => {
      const attr = geo.attributes[k];
      const itemSize = (attr as THREE.BufferAttribute).itemSize ?? 0;
      const normalized = (attr as THREE.BufferAttribute).normalized ? 1 : 0;
      return `${k}:${itemSize}:${normalized}`;
    })
    .join(',');
}

function hasAnyTextureSlot(mat: THREE.Material): boolean {
  const rec = mat as unknown as Record<string, unknown>;
  for (const slot of TEXTURE_SLOT_KEYS) {
    if (rec[slot]) return true;
  }
  return false;
}

function isSimpleSolidMaterial(
  mat: THREE.Material,
  mutableSet: Set<THREE.Material>
): boolean {
  if (mutableSet.has(mat)) return false;
  if (mat.transparent) return false;
  if (mat.vertexColors) return false;
  if (mat.userData?.__noBatch) return false;
  if (hasAnyTextureSlot(mat)) return false;
  if (mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return false;

  const type = mat.type;
  if (
    type !== 'MeshToonMaterial' &&
    type !== 'MeshStandardMaterial' &&
    type !== 'MeshLambertMaterial' &&
    type !== 'MeshBasicMaterial'
  ) {
    return false;
  }

  const m = mat as THREE.Material & {
    flatShading?: boolean;
    wireframe?: boolean;
  };
  if (m.flatShading || m.wireframe) return false;
  return true;
}

function getImmutableSolidMaterialKey(
  mat: THREE.Material,
  mutableSet: Set<THREE.Material>
): string | null {
  if (!isSimpleSolidMaterial(mat, mutableSet)) return null;

  const m = mat as THREE.Material & {
    color?: THREE.Color;
    emissive?: THREE.Color;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    gradientMap?: THREE.Texture | null;
    fog?: boolean;
  };

  const colorHex = m.color ? m.color.getHexString() : 'none';
  const emissiveHex = m.emissive ? m.emissive.getHexString() : 'none';
  const emInt = typeof m.emissiveIntensity === 'number' ? m.emissiveIntensity.toFixed(3) : '0';
  const rough = typeof m.roughness === 'number' ? m.roughness.toFixed(3) : 'n';
  const metal = typeof m.metalness === 'number' ? m.metalness.toFixed(3) : 'n';
  const gradUuid = m.gradientMap ? m.gradientMap.uuid : 'none';

  return [
    mat.type,
    colorHex,
    emissiveHex,
    emInt,
    rough,
    metal,
    gradUuid,
    mat.side,
    mat.depthWrite ? 1 : 0,
    mat.depthTest ? 1 : 0,
    m.fog !== false ? 1 : 0,
    mat.toneMapped ? 1 : 0,
    mat.alphaTest.toFixed(3),
    mat.opacity.toFixed(3),
    mat.polygonOffset ? `${mat.polygonOffsetFactor}:${mat.polygonOffsetUnits}` : '0',
  ].join('|');
}

/**
 * Returns a bucket key for Pass-3 vertex-color batching of untextured opaque solid
 * materials with distinct colors. Only accepts black/zero emissive so toon/lit shading
 * matches pixel-for-pixel.
 */
function getVertexColorBatchKey(
  mat: THREE.Material,
  mutableSet: Set<THREE.Material>
): string | null {
  if (!isSimpleSolidMaterial(mat, mutableSet)) return null;

  const m = mat as THREE.Material & {
    color?: THREE.Color;
    emissive?: THREE.Color;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    gradientMap?: THREE.Texture | null;
    fog?: boolean;
  };
  if (!m.color) return null;
  // Skip non-black emissive so glow/neon materials stay exact
  if (m.emissive && m.emissive.getHex() !== 0 && (m.emissiveIntensity ?? 1) > 0) {
    return null;
  }

  const rough = typeof m.roughness === 'number' ? m.roughness.toFixed(3) : 'n';
  const metal = typeof m.metalness === 'number' ? m.metalness.toFixed(3) : 'n';
  const gradUuid = m.gradientMap ? m.gradientMap.uuid : 'none';

  return [
    mat.type,
    rough,
    metal,
    gradUuid,
    mat.side,
    mat.depthWrite ? 1 : 0,
    mat.depthTest ? 1 : 0,
    m.fog !== false ? 1 : 0,
    mat.toneMapped ? 1 : 0,
    mat.alphaTest.toFixed(3),
    mat.opacity.toFixed(3),
    mat.polygonOffset ? `${mat.polygonOffsetFactor}:${mat.polygonOffsetUnits}` : '0',
  ].join('|');
}

function createVertexColorClone(source: THREE.Material): THREE.Material {
  const cloned = source.clone() as THREE.Material & {
    color?: THREE.Color;
    vertexColors: boolean;
  };
  if (cloned.color) cloned.color.setRGB(1, 1, 1);
  cloned.vertexColors = true;
  cloned.needsUpdate = true;
  return cloned;
}

function bakeSolidColorAttribute(geo: THREE.BufferGeometry, color: THREE.Color): void {
  const pos = geo.getAttribute('position');
  if (!pos) return;
  const arr = new Float32Array(pos.count * 3);
  const r = color.r;
  const g = color.g;
  const b = color.b;
  for (let i = 0; i < pos.count; i++) {
    const o = i * 3;
    arr[o] = r;
    arr[o + 1] = g;
    arr[o + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

function isObjectExcluded(
  obj: THREE.Object3D,
  stopAt: THREE.Object3D,
  excludedSet: Set<THREE.Object3D>
): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (excludedSet.has(cur) || cur.userData?.__noBatch) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Merges static non-animated stadium meshes into far fewer draw calls while
 * preserving exact visual output, winding order (including negative-scale
 * mirrors), shadows, lighting updates, toon gradient ramps, and dynamic material
 * mutations.
 *
 * Also freezes `matrixAutoUpdate = false` on remaining static meshes so Three.js
 * avoids recomputing unchanged world/normal matrices on every rendered frame.
 */
export function batchStaticStadiumMeshes(
  root: THREE.Object3D,
  options: BatchStaticStadiumMeshesOptions = {}
): BatchStaticStadiumMeshesResult {
  const excludedSet = new Set<THREE.Object3D>();
  if (options.excludedObjects) {
    for (const obj of options.excludedObjects) {
      if (obj) excludedSet.add(obj);
    }
  }
  const mutableSet = new Set<THREE.Material>();
  if (options.mutableMaterials) {
    for (const mat of options.mutableMaterials) {
      if (mat) mutableSet.add(mat);
    }
  }
  const freezeStaticMatrices = options.freezeStaticMatrices !== false;
  const bakeVertexColors = options.bakeVertexColors !== false;
  const directChildrenOnly = Boolean(options.directChildrenOnly);

  root.updateMatrixWorld(true);
  const invRootMatrix = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  const collectCandidates = (items: THREE.Object3D[]) => {
    const out: THREE.Mesh[] = [];
    for (const obj of items) {
      if (!(obj instanceof THREE.Mesh)) continue;
      if ((obj as THREE.InstancedMesh).isInstancedMesh) continue;
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) continue;
      if (isObjectExcluded(obj, root, excludedSet)) continue;
      if (!obj.visible) continue;
      if (obj.morphTargetInfluences && obj.morphTargetInfluences.length > 0) continue;
      if (Array.isArray(obj.material)) continue;
      if (obj.renderOrder !== 0) continue;
      if (obj.material.transparent) continue;
      if (!obj.geometry || !obj.geometry.getAttribute('position')) continue;
      out.push(obj);
    }
    return out;
  };

  let allNonExcludedStaticMeshes: THREE.Mesh[];
  if (directChildrenOnly) {
    allNonExcludedStaticMeshes = collectCandidates(root.children);
  } else {
    const traversed: THREE.Mesh[] = [];
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) return;
      if (isObjectExcluded(obj, root, excludedSet)) return;
      if (!obj.visible) return;
      if (obj.morphTargetInfluences && obj.morphTargetInfluences.length > 0) return;
      if (Array.isArray(obj.material)) return;
      if (obj.renderOrder !== 0) return;
      if (obj.material.transparent) return;
      if (!obj.geometry || !obj.geometry.getAttribute('position')) return;
      traversed.push(obj);
    });
    allNonExcludedStaticMeshes = traversed;
  }

  const buckets = new Map<
    string,
    { material: THREE.Material; vertexColor: boolean; meshes: THREE.Mesh[] }
  >();

  for (const obj of allNonExcludedStaticMeshes) {
    const mat = obj.material as THREE.Material;
    const castBit = obj.castShadow ? 1 : 0;
    const recvBit = obj.receiveShadow ? 1 : 0;
    const layersMask = obj.layers.mask;

    // Pass 3: differently-colored untextured opaque solid materials -> 1 vertex-colored draw call!
    const vcKey = bakeVertexColors ? getVertexColorBatchKey(mat, mutableSet) : null;
    if (vcKey) {
      const attrSig = getAttributeSignature(obj.geometry, true);
      const bucketKey = `VC:${vcKey}#${attrSig}#${castBit}${recvBit}#${layersMask}`;
      let bucket = buckets.get(bucketKey);
      if (!bucket) {
        bucket = { material: mat, vertexColor: true, meshes: [] };
        buckets.set(bucketKey, bucket);
      }
      bucket.meshes.push(obj);
      continue;
    }

    // Pass 2: identical immutable solid materials; Pass 1 fallback: exact material uuid.
    const attrSig = getAttributeSignature(obj.geometry, false);
    const solidKey = getImmutableSolidMaterialKey(mat, mutableSet);
    const matKey = solidKey ? `S:${solidKey}` : `U:${mat.uuid}`;
    const bucketKey = `${matKey}#${attrSig}#${castBit}${recvBit}#${layersMask}`;

    let bucket = buckets.get(bucketKey);
    if (!bucket) {
      bucket = { material: mat, vertexColor: false, meshes: [] };
      buckets.set(bucketKey, bucket);
    }
    bucket.meshes.push(obj);
  }

  const batchedGroup = new THREE.Group();
  batchedGroup.name = directChildrenOnly ? 'RigidBatchedPivotMeshes' : 'StaticBatchedStadiumMeshes';
  batchedGroup.matrixAutoUpdate = false;

  const removedMeshes = new Set<THREE.Mesh>();
  const sourceGeosToMaybeDispose = new Set<THREE.BufferGeometry>();
  let mergedMeshCount = 0;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    let hasIndexed = false;
    let hasNonIndexed = false;
    for (const m of bucket.meshes) {
      if (m.geometry.index) hasIndexed = true;
      else hasNonIndexed = true;
    }
    const mustDeindex = hasIndexed && hasNonIndexed;

    // If every mesh in a vertex-color bucket happens to share the exact same material color,
    // skip allocating a vertex-color attribute and just reuse that material directly!
    let useVertexColor = bucket.vertexColor;
    if (useVertexColor) {
      const firstHex = ((bucket.meshes[0].material as { color?: THREE.Color }).color)?.getHex();
      const allSameColor = bucket.meshes.every(
        (m) => ((m.material as { color?: THREE.Color }).color)?.getHex() === firstHex
      );
      if (allSameColor) useVertexColor = false;
    }

    const prepared: THREE.BufferGeometry[] = [];
    const preparedMeshes: THREE.Mesh[] = [];
    let failed = false;

    for (const m of bucket.meshes) {
      try {
        let g = m.geometry.clone();
        if (mustDeindex && g.index) {
          const nonIdx = g.toNonIndexed();
          g.dispose();
          g = nonIdx;
        }
        // Drop unused uv attribute when baking untextured vertex-colored solids so boxes/spheres/cylinders merge cleanly
        if (bucket.vertexColor && g.getAttribute('uv')) {
          g.deleteAttribute('uv');
        }
        // Compute transform relative to `root` so nested dynamic roots (e.g. player pivots) remain exact!
        relMatrix.multiplyMatrices(invRootMatrix, m.matrixWorld);
        g.applyMatrix4(relMatrix);
        if (relMatrix.determinant() < 0) {
          flipGeometryTriangleWinding(g);
        }
        if (useVertexColor && !Array.isArray(m.material)) {
          const col = (m.material as THREE.Material & { color: THREE.Color }).color;
          bakeSolidColorAttribute(g, col);
        }
        prepared.push(g);
        preparedMeshes.push(m);
      } catch {
        failed = true;
        break;
      }
    }

    if (failed || prepared.length < 2) {
      for (const g of prepared) g.dispose();
      continue;
    }

    const merged = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();

    if (!merged) continue;
    merged.computeBoundingSphere();

    const template = preparedMeshes[0];
    const finalMat = useVertexColor ? createVertexColorClone(bucket.material) : bucket.material;
    const batchedMesh = new THREE.Mesh(merged, finalMat);
    batchedMesh.castShadow = template.castShadow;
    batchedMesh.receiveShadow = template.receiveShadow;
    batchedMesh.layers.mask = template.layers.mask;
    batchedMesh.matrixAutoUpdate = false;
    batchedMesh.updateMatrix();
    if (directChildrenOnly) {
      root.add(batchedMesh);
    } else {
      batchedGroup.add(batchedMesh);
    }
    mergedMeshCount += 1;

    for (const m of preparedMeshes) {
      removedMeshes.add(m);
      sourceGeosToMaybeDispose.add(m.geometry);
      if (m.parent) {
        m.parent.remove(m);
      }
    }
  }

  if (!directChildrenOnly && mergedMeshCount > 0) {
    batchedGroup.updateMatrix();
    root.add(batchedGroup);
  }

  // Safely dispose only source geometries no longer referenced anywhere inside `root`
  // (when directChildrenOnly is true, caller owns shared geometries so skip disposal!)
  if (!directChildrenOnly && sourceGeosToMaybeDispose.size > 0) {
    const stillUsedGeos = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      const geo = (obj as { geometry?: unknown }).geometry;
      if (geo instanceof THREE.BufferGeometry) {
        stillUsedGeos.add(geo);
      }
    });
    for (const geo of sourceGeosToMaybeDispose) {
      if (!stillUsedGeos.has(geo)) {
        try {
          geo.dispose();
        } catch {
          // Ignore already-disposed geometry
        }
      }
    }
  }

  let frozenMatricesCount = 0;
  if (freezeStaticMatrices) {
    for (const m of allNonExcludedStaticMeshes) {
      if (removedMeshes.has(m)) continue;
      if (m.matrixAutoUpdate) {
        m.updateMatrix();
        m.matrixAutoUpdate = false;
        frozenMatricesCount += 1;
      }
    }
    if (!directChildrenOnly) {
      const hasExcludedDescendant = (obj: THREE.Object3D): boolean => {
        if (excludedSet.has(obj) || obj.userData?.__noBatch) return true;
        for (const ch of obj.children) {
          if (hasExcludedDescendant(ch)) return true;
        }
        return false;
      };
      root.traverse((obj) => {
        if (obj === root || obj === batchedGroup) return;
        if (!(obj instanceof THREE.Group)) return;
        if (!obj.matrixAutoUpdate) return;
        if (isObjectExcluded(obj, root, excludedSet) || hasExcludedDescendant(obj)) return;
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
        frozenMatricesCount += 1;
      });
    }
  }

  return {
    mergedMeshCount,
    sourceMeshesRemoved: removedMeshes.size,
    batchedGroup,
    drawCallsSaved: Math.max(0, removedMeshes.size - mergedMeshCount),
    frozenMatricesCount,
  };
}
