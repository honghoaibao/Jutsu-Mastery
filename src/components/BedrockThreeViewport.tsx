import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  bedrockRotToThreeRad,
  computeBoxUVRects,
  normalizeFaceUV,
  type FaceKey,
  type RectUV,
} from '../utils/bedrockGeo';
import {
  applyCompiledBoneTransform,
  compileAnimationBones,
  type BoneTransform,
  type CompiledAnimationBones,
  type MolangContext,
} from '../utils/assetUtils';
import { loadVoxelWeaponGeometry } from '../utils/voxelWeapon';

export interface GeoCube {
  origin: [number, number, number];
  size: [number, number, number];
  pivot?: [number, number, number];
  rotation?: [number, number, number];
  inflate?: number;
  uv?: number[] | Partial<Record<FaceKey, { uv: [number, number]; uv_size: [number, number] }>>;
}

export interface GeoBone {
  name: string;
  parent?: string;
  pivot?: [number, number, number];
  rotation?: [number, number, number];
  cubes?: GeoCube[];
}

export interface GeoModelSpec {
  itemId?: string | null;
  modelId?: string | null;
  bones: GeoBone[];
  textureUrl?: string | null;
  leftItemId?: string | null;
  leftTextureUrl?: string | null;
  textureWidth?: number;
  textureHeight?: number;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

export interface BedrockThreeViewportProps {
  mode: 'model' | 'rig';
  model?: GeoModelSpec | null;
  /** Optional 64x64 Minecraft skin PNG URL to wrap around the rig humanoid */
  skinUrl?: string | null;
  /** Optional custom Bedrock .geo.json rig model (e.g. sculpted NPCs/monsters) for rig mode */
  rigModel?: GeoModelSpec | null;
  showMannequin?: boolean;
  wireframe?: boolean;
  autoRotate?: boolean;
  /** Render flat weapon sprites as beveled true-3D extruded voxel models */
  extrudeWeapons?: boolean;
  /** Show/equip weapon as a pair across both hands */
  dualWield?: boolean;
  cameraPreset?: CameraPreset | null;
  // Animation playback (rig mode)
  animationBones?: Record<string, unknown> | null;
  animationLength?: number | null;
  playing?: boolean;
  loop?: boolean;
  speed?: number;
  scrubRequest?: { time: number; nonce: number } | null;
  /** Called directly on DOM refs (avoid React setState to keep 60fps!) */
  onTimeTick?: (t: number, duration: number) => void;
  onAnimationEnded?: () => void;
  equippedWeapon?: GeoModelSpec | null;
  equippedArmor?: GeoModelSpec | null;
  height?: number;
  testId?: string;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

const FLAT_CARD_MODELS = new Set([
  'weapon_heavy',
  'weapon_kabutowari_hammer',
  'weapon_kunai',
  'weapon_throwable',
  'item_prop',
]);

function isFlatWeaponSpec(spec?: GeoModelSpec | null): boolean {
  if (!spec) return false;
  if (spec.modelId && FLAT_CARD_MODELS.has(spec.modelId)) return true;
  // Fallback geometry check: single thin cube with east/west UV only
  let totalCubes = 0;
  let thinEW = false;
  for (const b of spec.bones) {
    for (const c of b.cubes ?? []) {
      totalCubes++;
      if (
        c.size[0] <= 1.0 &&
        c.uv &&
        !Array.isArray(c.uv) &&
        Boolean(c.uv.east) &&
        Boolean(c.uv.west) &&
        !c.uv.north &&
        !c.uv.south
      ) {
        thinEW = true;
      }
    }
  }
  return totalCubes === 1 && thinEW;
}

// Pre-allocated helpers to keep GC silent
const _box3 = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _scratchTransform: BoneTransform = {
  rotation: { x: 0, y: 0, z: 0 },
  position: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
};
const _scratchMolangCtx: MolangContext = {
  animTime: 0,
  lifeTime: 1.5,
  distanceMoved: 0,
  groundSpeed: 1,
};

// Module-level pixel texture cache (never disposed per mount so switching models is 0ms!)
const textureCache = new Map<string, Promise<THREE.Texture | null>>();

function loadPixelTextureCached(url: string): Promise<THREE.Texture | null> {
  const existing = textureCache.get(url);
  if (existing) return existing;
  const promise = new Promise<THREE.Texture | null>((resolve) => {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (tex) => {
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
  textureCache.set(url, promise);
  return promise;
}

function buildFaceQuad(
  positions: number[],
  normals: number[],
  uvs: number[],
  indices: number[],
  v0: [number, number, number],
  v1: [number, number, number],
  v2: [number, number, number],
  v3: [number, number, number],
  normal: [number, number, number],
  uv: { u0: number; v0: number; u1: number; v1: number }
) {
  const base = positions.length / 3;
  positions.push(...v0, ...v1, ...v2, ...v3);
  for (let i = 0; i < 4; i++) normals.push(...normal);
  uvs.push(uv.u0, uv.v0, uv.u1, uv.v0, uv.u1, uv.v1, uv.u0, uv.v1);
  indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/**
 * Exact Minecraft Bedrock BufferGeometry for a cube with Box-UV or Per-Face UV.
 */
function buildBedrockCubeGeometry(
  cube: GeoCube,
  texW: number,
  texH: number
): THREE.BufferGeometry {
  const [ox, oy, oz] = cube.origin;
  const [sx, sy, sz] = cube.size;
  const inf = cube.inflate ?? 0;

  const x0 = ox - inf;
  const y0 = oy - inf;
  const z0 = oz - inf;
  const x1 = ox + sx + inf;
  const y1 = oy + sy + inf;
  const z1 = oz + sz + inf;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const getFaceRect = (face: FaceKey): RectUV | null => {
    if (Array.isArray(cube.uv) && cube.uv.length >= 2) {
      const boxRects = computeBoxUVRects(cube.uv[0], cube.uv[1], sx, sy, sz);
      return boxRects[face];
    }
    if (cube.uv && !Array.isArray(cube.uv) && typeof cube.uv === 'object') {
      const f = cube.uv[face];
      if (!f || !Array.isArray(f.uv) || !Array.isArray(f.uv_size)) return null;
      return { u: f.uv[0], v: f.uv[1], uw: f.uv_size[0], vh: f.uv_size[1] };
    }
    return null;
  };

  const northRect = getFaceRect('north');
  const southRect = getFaceRect('south');
  const eastRect = getFaceRect('east');
  const westRect = getFaceRect('west');
  const upRect = getFaceRect('up');
  const downRect = getFaceRect('down');

  const isThinEWCard =
    sx <= 1.0 &&
    !northRect &&
    !southRect &&
    !upRect &&
    !downRect &&
    Boolean(eastRect) &&
    Boolean(westRect);
  const isThinNSCard =
    sz <= 1.0 &&
    !eastRect &&
    !westRect &&
    !upRect &&
    !downRect &&
    Boolean(northRect) &&
    Boolean(southRect);

  if (northRect) {
    const uv = normalizeFaceUV(northRect, texW, texH);
    buildFaceQuad(positions, normals, uvs, indices, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv);
  }
  if (southRect) {
    const raw = normalizeFaceUV(southRect, texW, texH);
    const uv = isThinNSCard ? { u0: raw.u1, v0: raw.v0, u1: raw.u0, v1: raw.v1 } : raw;
    buildFaceQuad(positions, normals, uvs, indices, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv);
  }
  if (eastRect) {
    const uv = normalizeFaceUV(eastRect, texW, texH);
    buildFaceQuad(positions, normals, uvs, indices, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv);
  }
  if (westRect) {
    const raw = normalizeFaceUV(westRect, texW, texH);
    const uv = isThinEWCard ? { u0: raw.u1, v0: raw.v0, u1: raw.u0, v1: raw.v1 } : raw;
    buildFaceQuad(positions, normals, uvs, indices, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv);
  }
  if (upRect) {
    const uv = normalizeFaceUV(upRect, texW, texH);
    // Align front edge (z0) with top of north face (v0) and x1/x0 horizontally with north
    buildFaceQuad(positions, normals, uvs, indices, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [0, 1, 0], uv);
  }
  if (downRect) {
    const uv = normalizeFaceUV(downRect, texW, texH);
    // Align front edge (z0) with bottom of north face (v1) and x1/x0 horizontally with north
    buildFaceQuad(positions, normals, uvs, indices, [x1, y0, z1], [x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [0, -1, 0], uv);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  geo.userData.isThinEWCard = isThinEWCard || isThinNSCard;
  return geo;
}

// Shared procedural shinobi mannequin textures (created once per app session!)
let sharedShinobiTex: Record<'headFront' | 'skin' | 'cloth' | 'belt' | 'boots', THREE.CanvasTexture> | null = null;

function getShinobiTextures() {
  if (sharedShinobiTex) return sharedShinobiTex;
  const make = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    draw(canvas.getContext('2d')!);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  sharedShinobiTex = {
    headFront: make((ctx) => {
      ctx.fillStyle = '#1E2533'; ctx.fillRect(0, 0, 16, 4);
      ctx.fillStyle = '#24324B'; ctx.fillRect(0, 4, 16, 3);
      ctx.fillStyle = '#A8B3C5'; ctx.fillRect(3, 4, 10, 3);
      ctx.fillStyle = '#475569'; ctx.fillRect(7, 5, 2, 1);
      ctx.fillStyle = '#DFBA98'; ctx.fillRect(0, 7, 16, 9);
      ctx.fillStyle = '#C99B78'; ctx.fillRect(7, 11, 2, 2);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(3, 8, 3, 2); ctx.fillRect(10, 8, 3, 2);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(4, 8, 2, 2); ctx.fillRect(10, 8, 2, 2);
      ctx.fillStyle = '#2A3447'; ctx.fillRect(0, 14, 16, 2);
    }),
    skin: make((ctx) => {
      ctx.fillStyle = '#DFBA98'; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#D1A985'; ctx.fillRect(0, 0, 16, 2);
    }),
    cloth: make((ctx) => {
      ctx.fillStyle = '#263246'; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#1D2738'; ctx.fillRect(0, 0, 2, 16); ctx.fillRect(14, 0, 2, 16);
      ctx.fillStyle = '#334155'; ctx.fillRect(4, 2, 8, 1); ctx.fillRect(6, 6, 4, 1);
    }),
    belt: make((ctx) => {
      ctx.fillStyle = '#1B2230'; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#E14D2A'; ctx.fillRect(0, 12, 16, 3);
    }),
    boots: make((ctx) => {
      ctx.fillStyle = '#151B27'; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#334155'; ctx.fillRect(2, 10, 12, 2);
    }),
  };
  return sharedShinobiTex;
}

function buildMannequinRig(ghost = false): {
  root: THREE.Group;
  bones: Map<string, THREE.Group>;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const tex = getShinobiTextures();

  const mk = (map: THREE.Texture) => {
    const m = new THREE.MeshLambertMaterial({ map });
    if (ghost) {
      m.transparent = true;
      m.opacity = 0.44;
      m.color.set('#94A3B8');
      m.depthWrite = false;
    }
    return m;
  };

  const headMats = [mk(tex.cloth), mk(tex.cloth), mk(tex.cloth), mk(tex.skin), mk(tex.cloth), mk(tex.headFront)];
  const bodyMat = mk(tex.belt);
  const armMat = mk(tex.cloth);
  const legMat = mk(tex.boots);
  disposables.push(...headMats, bodyMat, armMat, legMat);

  const root = new THREE.Group();
  root.rotation.y = Math.PI; // Turn Bedrock -Z front face toward viewer (+Z)

  const bones = new Map<string, THREE.Group>();
  const makeBone = (
    name: string,
    parent: THREE.Group,
    pivot: [number, number, number],
    parentPivot: [number, number, number]
  ) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(pivot[0] - parentPivot[0], pivot[1] - parentPivot[1], pivot[2] - parentPivot[2]);
    g.userData.basePos = g.position.clone();
    parent.add(g);
    bones.set(name, g);
    return g;
  };

  const addBox = (
    parent: THREE.Group,
    parentPivot: [number, number, number],
    origin: [number, number, number],
    size: [number, number, number],
    mat: THREE.Material | THREE.Material[]
  ) => {
    const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      origin[0] + size[0] / 2 - parentPivot[0],
      origin[1] + size[1] / 2 - parentPivot[1],
      origin[2] + size[2] / 2 - parentPivot[2]
    );
    parent.add(mesh);
  };

  const waist = makeBone('waist', root, [0, 12, 0], [0, 0, 0]);
  const body = makeBone('body', waist, [0, 24, 0], [0, 12, 0]);
  const head = makeBone('head', body, [0, 24, 0], [0, 24, 0]);
  const rightArm = makeBone('rightArm', body, [-5, 22, 0], [0, 24, 0]);
  const leftArm = makeBone('leftArm', body, [5, 22, 0], [0, 24, 0]);
  // In Minecraft Bedrock player geometry, legs are direct children of root (NOT waist!)
  // so legs stay planted during torso leans and waist twists.
  const rightLeg = makeBone('rightLeg', root, [-1.9, 12, 0], [0, 0, 0]);
  const leftLeg = makeBone('leftLeg', root, [1.9, 12, 0], [0, 0, 0]);
  makeBone('rightItem', rightArm, [-6, 13.5, -1.5], [-5, 22, 0]);
  makeBone('leftItem', leftArm, [6, 13.5, -1.5], [5, 22, 0]);

  addBox(body, [0, 24, 0], [-4, 12, -2], [8, 12, 4], bodyMat);
  addBox(head, [0, 24, 0], [-4, 24, -4], [8, 8, 8], headMats);
  addBox(rightArm, [-5, 22, 0], [-8, 12, -2], [4, 12, 4], armMat);
  addBox(leftArm, [5, 22, 0], [4, 12, -2], [4, 12, 4], armMat);
  addBox(rightLeg, [-1.9, 12, 0], [-3.9, 0, -2], [4, 12, 4], legMat);
  addBox(leftLeg, [1.9, 12, 0], [-0.1, 0, -2], [4, 12, 4], legMat);

  return { root, bones, disposables };
}

/**
 * Builds a standard Minecraft Bedrock geometry.humanoid.custom (64x64 Box-UV)
 * wrapped in a real PNG skin texture, including outer hat/jacket/sleeve/pants overlays.
 */
function buildSkinnedHumanoidRig(
  skinTex: THREE.Texture,
  wireframe = false
): {
  root: THREE.Group;
  bones: Map<string, THREE.Group>;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const baseMat = new THREE.MeshLambertMaterial({
    map: skinTex,
    alphaTest: 0.1,
    wireframe,
  });
  const overlayMat = new THREE.MeshLambertMaterial({
    map: skinTex,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    wireframe,
  });
  disposables.push(baseMat, overlayMat);

  const root = new THREE.Group();
  root.rotation.y = Math.PI; // Bedrock -Z front faces viewer (+Z)

  const bones = new Map<string, THREE.Group>();
  const makeBone = (
    name: string,
    parent: THREE.Group,
    pivot: [number, number, number],
    parentPivot: [number, number, number]
  ) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(pivot[0] - parentPivot[0], pivot[1] - parentPivot[1], pivot[2] - parentPivot[2]);
    g.userData.basePos = g.position.clone();
    parent.add(g);
    bones.set(name, g);
    return g;
  };

  const addSkinnedBox = (
    parent: THREE.Group,
    parentPivot: [number, number, number],
    origin: [number, number, number],
    size: [number, number, number],
    uv: [number, number],
    inflate = 0,
    isOverlay = false
  ) => {
    const geo = buildBedrockCubeGeometry({ origin, size, uv, inflate }, 64, 64);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, isOverlay ? overlayMat : baseMat);
    mesh.position.set(-parentPivot[0], -parentPivot[1], -parentPivot[2]);
    parent.add(mesh);
  };

  const waist = makeBone('waist', root, [0, 12, 0], [0, 0, 0]);
  const body = makeBone('body', waist, [0, 24, 0], [0, 12, 0]);
  const head = makeBone('head', body, [0, 24, 0], [0, 24, 0]);
  const rightArm = makeBone('rightArm', body, [-5, 22, 0], [0, 24, 0]);
  const leftArm = makeBone('leftArm', body, [5, 22, 0], [0, 24, 0]);
  const rightLeg = makeBone('rightLeg', root, [-1.9, 12, 0], [0, 0, 0]);
  const leftLeg = makeBone('leftLeg', root, [1.9, 12, 0], [0, 0, 0]);
  makeBone('rightItem', rightArm, [-6, 13.5, -1.5], [-5, 22, 0]);
  makeBone('leftItem', leftArm, [6, 13.5, -1.5], [5, 22, 0]);

  // Base layer
  addSkinnedBox(body, [0, 24, 0], [-4, 12, -2], [8, 12, 4], [16, 16]);
  addSkinnedBox(head, [0, 24, 0], [-4, 24, -4], [8, 8, 8], [0, 0]);
  addSkinnedBox(rightArm, [-5, 22, 0], [-8, 12, -2], [4, 12, 4], [40, 16]);
  addSkinnedBox(leftArm, [5, 22, 0], [4, 12, -2], [4, 12, 4], [32, 48]);
  addSkinnedBox(rightLeg, [-1.9, 12, 0], [-3.9, 0, -2], [4, 12, 4], [0, 16]);
  addSkinnedBox(leftLeg, [1.9, 12, 0], [-0.1, 0, -2], [4, 12, 4], [16, 48]);

  // Outer overlay layers (hat / jacket / sleeves / pants)
  addSkinnedBox(head, [0, 24, 0], [-4, 24, -4], [8, 8, 8], [32, 0], 0.5, true);
  addSkinnedBox(body, [0, 24, 0], [-4, 12, -2], [8, 12, 4], [16, 32], 0.25, true);
  addSkinnedBox(rightArm, [-5, 22, 0], [-8, 12, -2], [4, 12, 4], [40, 32], 0.25, true);
  addSkinnedBox(leftArm, [5, 22, 0], [4, 12, -2], [4, 12, 4], [48, 48], 0.25, true);
  addSkinnedBox(rightLeg, [-1.9, 12, 0], [-3.9, 0, -2], [4, 12, 4], [0, 32], 0.25, true);
  addSkinnedBox(leftLeg, [1.9, 12, 0], [-0.1, 0, -2], [4, 12, 4], [0, 48], 0.25, true);

  return { root, bones, disposables };
}

function buildModelMeshes(
  spec: GeoModelSpec,
  texture: THREE.Texture | null,
  wireframe: boolean
): {
  group: THREE.Group;
  boneGroups: Map<string, THREE.Group>;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const texW = spec.textureWidth ?? 64;
  const texH = spec.textureHeight ?? 64;

  const mat = new THREE.MeshLambertMaterial({
    map: texture ?? undefined,
    color: texture ? 0xffffff : 0x94a3b8,
    alphaTest: texture ? 0.25 : 0,
    side: THREE.DoubleSide,
    wireframe,
  });
  const cardMat = new THREE.MeshLambertMaterial({
    map: texture ?? undefined,
    color: texture ? 0xffffff : 0x94a3b8,
    alphaTest: texture ? 0.25 : 0,
    side: THREE.FrontSide,
    wireframe,
  });
  disposables.push(mat, cardMat);

  const root = new THREE.Group();
  const boneMap = new Map<string, GeoBone>();
  const boneGroups = new Map<string, THREE.Group>();
  for (const b of spec.bones) boneMap.set(b.name, b);

  const getOrCreateBoneGroup = (name: string): THREE.Group => {
    const existing = boneGroups.get(name);
    if (existing) return existing;
    const bone = boneMap.get(name);
    const pivot = bone?.pivot ?? [0, 0, 0];
    const g = new THREE.Group();
    g.name = name;
    if (bone?.parent && boneMap.has(bone.parent)) {
      const parentBone = boneMap.get(bone.parent)!;
      const pPiv = parentBone.pivot ?? [0, 0, 0];
      const pGroup = getOrCreateBoneGroup(bone.parent);
      g.position.set(pivot[0] - pPiv[0], pivot[1] - pPiv[1], pivot[2] - pPiv[2]);
      pGroup.add(g);
    } else {
      g.position.set(pivot[0], pivot[1], pivot[2]);
      root.add(g);
    }
    if (bone?.rotation) {
      g.rotation.order = 'ZYX';
      const [rx, ry, rz] = bedrockRotToThreeRad(bone.rotation);
      g.rotation.set(rx, ry, rz);
    } else {
      g.rotation.order = 'ZYX';
    }
    g.userData.basePos = g.position.clone();
    g.userData.baseRot = g.rotation.clone();
    boneGroups.set(name, g);
    return g;
  };

  for (const bone of spec.bones) {
    const bGroup = getOrCreateBoneGroup(bone.name);
    const bPiv = bone.pivot ?? [0, 0, 0];
    for (const cube of bone.cubes ?? []) {
      const geo = buildBedrockCubeGeometry(cube, texW, texH);
      disposables.push(geo);
      const mesh = new THREE.Mesh(geo, geo.userData.isThinEWCard ? cardMat : mat);

      if (cube.rotation) {
        const cPiv = cube.pivot ?? [
          cube.origin[0] + cube.size[0] / 2,
          cube.origin[1] + cube.size[1] / 2,
          cube.origin[2] + cube.size[2] / 2,
        ];
        const pivGrp = new THREE.Group();
        pivGrp.position.set(cPiv[0] - bPiv[0], cPiv[1] - bPiv[1], cPiv[2] - bPiv[2]);
        pivGrp.rotation.order = 'ZYX';
        const [rx, ry, rz] = bedrockRotToThreeRad(cube.rotation);
        pivGrp.rotation.set(rx, ry, rz);
        mesh.position.set(-cPiv[0], -cPiv[1], -cPiv[2]);
        pivGrp.add(mesh);
        bGroup.add(pivGrp);
      } else {
        mesh.position.set(-bPiv[0], -bPiv[1], -bPiv[2]);
        bGroup.add(mesh);
      }
    }
  }

  return { group: root, boneGroups, disposables };
}

async function buildWeaponObject(
  spec: GeoModelSpec,
  extrudeWeapons: boolean,
  wireframe: boolean
): Promise<{
  group: THREE.Group;
  boneGroups: Map<string, THREE.Group>;
  disposables: Array<{ dispose: () => void }>;
}> {
  const disposables: Array<{ dispose: () => void }> = [];
  if (extrudeWeapons && spec.textureUrl && isFlatWeaponSpec(spec)) {
    const voxelGeo = await loadVoxelWeaponGeometry(spec.textureUrl, spec.itemId);
    if (voxelGeo) {
      const mat = new THREE.MeshLambertMaterial({
        vertexColors: true,
        wireframe,
      });
      disposables.push(mat);
      const mesh = new THREE.Mesh(voxelGeo, mat);
      const itemMesh = new THREE.Group();
      itemMesh.name = 'item_mesh';
      itemMesh.rotation.order = 'ZYX';
      itemMesh.userData.basePos = new THREE.Vector3();
      itemMesh.userData.baseRot = new THREE.Euler(0, 0, 0, 'ZYX');
      itemMesh.add(mesh);

      const holdRoot = new THREE.Group();
      holdRoot.name = 'hold_root';
      holdRoot.rotation.order = 'ZYX';
      holdRoot.userData.basePos = new THREE.Vector3();
      holdRoot.userData.baseRot = new THREE.Euler(0, 0, 0, 'ZYX');
      holdRoot.add(itemMesh);

      const boneGroups = new Map<string, THREE.Group>([
        ['hold_root', holdRoot],
        ['item_mesh', itemMesh],
      ]);
      return { group: holdRoot, boneGroups, disposables };
    }
  }
  const tex = spec.textureUrl ? await loadPixelTextureCached(spec.textureUrl) : null;
  const built = buildModelMeshes(spec, tex, wireframe);
  return { group: built.group, boneGroups: built.boneGroups, disposables: built.disposables };
}

export function BedrockThreeViewport({
  mode,
  model,
  skinUrl = null,
  rigModel = null,
  showMannequin = false,
  wireframe = false,
  autoRotate = false,
  extrudeWeapons = true,
  dualWield = false,
  cameraPreset,
  animationBones,
  animationLength,
  playing = true,
  loop = true,
  speed = 1,
  scrubRequest = null,
  onTimeTick,
  onAnimationEnded,
  equippedWeapon,
  equippedArmor,
  height = 420,
  testId = 'bedrock-three-viewport',
}: BedrockThreeViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [rigVersion, setRigVersion] = useState(0);
  const [readyCount, setReadyCount] = useState(0);

  // Stable primitive keys avoid tearing down & rebuilding the 3D weapon when combo clips change!
  const modelKey = model
    ? `${model.modelId ?? ''}|${model.itemId ?? ''}|${model.textureUrl ?? ''}|${model.leftTextureUrl ?? ''}|${model.bones.length}`
    : '';
  const rigModelKey = rigModel
    ? `${rigModel.modelId ?? ''}|${rigModel.textureUrl ?? ''}|${rigModel.bones.length}|${rigModel.textureWidth ?? 64}x${rigModel.textureHeight ?? 64}`
    : '';
  const weaponKey = equippedWeapon
    ? `${equippedWeapon.modelId ?? ''}|${equippedWeapon.itemId ?? ''}|${equippedWeapon.textureUrl ?? ''}|${equippedWeapon.leftTextureUrl ?? ''}`
    : '';
  const armorKey = equippedArmor
    ? `${equippedArmor.modelId ?? ''}|${equippedArmor.itemId ?? ''}|${equippedArmor.textureUrl ?? ''}`
    : '';

  const modelRef = useRef(model);
  modelRef.current = model;
  const rigModelRef = useRef(rigModel);
  rigModelRef.current = rigModel;
  const weaponRef = useRef(equippedWeapon);
  weaponRef.current = equippedWeapon;
  const armorRef = useRef(equippedArmor);
  armorRef.current = equippedArmor;

  const compiledAnimRef = useRef<CompiledAnimationBones | null>(null);
  const lastCompiledSrcRef = useRef<Record<string, unknown> | null | undefined>(undefined);
  if (lastCompiledSrcRef.current !== animationBones) {
    lastCompiledSrcRef.current = animationBones;
    compiledAnimRef.current = compileAnimationBones(animationBones);
  }

  const propsRef = useRef({
    mode,
    wireframe,
    autoRotate,
    animationBones,
    animationLength,
    playing,
    loop,
    speed,
    onTimeTick,
    onAnimationEnded,
  });
  propsRef.current = {
    mode,
    wireframe,
    autoRotate,
    animationBones,
    animationLength,
    playing,
    loop,
    speed,
    onTimeTick,
    onAnimationEnded,
  };

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    contentGroup: THREE.Group;
    requestRender: () => void;
    transitionActive: boolean;
    rigBones: Map<string, THREE.Group> | null;
    weaponBoneMaps: Array<Map<string, THREE.Group>>;
    weaponVersion: number;
    rightItemAnchor: THREE.Group | null;
    leftItemAnchor: THREE.Group | null;
    animTime: number;
    endedNotified: boolean;
    disposables: Array<{ dispose: () => void }>;
    weaponDisposables: Array<{ dispose: () => void }>;
    armorDisposables: Array<{ dispose: () => void }>;
    armorGroupsMounted: THREE.Group[];
  } | null>(null);

  // Mount WebGL renderer once (fast MeshLambertMaterial lighting, NO PMREM/shadow-map stalls!)
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'default',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.shadowMap.enabled = false;
    renderer.setSize(mount.clientWidth || 640, height);
    mount.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E131B');

    const camera = new THREE.PerspectiveCamera(40, (mount.clientWidth || 640) / height, 0.5, 400);
    camera.position.set(24, 24, 48);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 8;
    controls.maxDistance = 140;
    controls.target.set(0, 14, 0);
    controls.update();

    // Fast crisp Minecraft-style 4-point lighting (zero PMREM overhead!)
    const hemi = new THREE.HemisphereLight('#F1F5F9', '#475569', 1.38);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    keyLight.position.set(28, 48, 40);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#E2E8F0', 0.85);
    fillLight.position.set(-28, 18, 30);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#93C5FD', 0.72);
    rimLight.position.set(-22, 24, -34);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(64, 16, '#334155', '#1E293B');
    grid.position.y = -0.05;
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.42;
    });
    scene.add(grid);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const sctx = shadowCanvas.getContext('2d')!;
    const sgrad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    sgrad.addColorStop(0, 'rgba(0,0,0,0.45)');
    sgrad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 64, 64);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.01;
    scene.add(shadowDisc);

    const contentGroup = new THREE.Group();
    scene.add(contentGroup);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastEmitTs = 0;
    let lastClockTs = performance.now();

    let lastPosedTime = -1;
    let lastPosedAnim: CompiledAnimationBones | null = null;
    let lastPosedRig: Map<string, THREE.Group> | null = null;
    let lastPosedWeaponVersion = -1;

    const poseBoneMap = (
      boneMap: Map<string, THREE.Group>,
      compiled: CompiledAnimationBones | null,
      t: number,
      skipItems: boolean
    ) => {
      for (const [bName, bGroup] of boneMap.entries()) {
        if (skipItems && (bName === 'rightItem' || bName === 'leftItem')) continue;
        const basePos = bGroup.userData.basePos as THREE.Vector3 | undefined;
        const baseRot = bGroup.userData.baseRot as THREE.Euler | undefined;
        const cBone = compiled?.get(bName);

        if (cBone) {
          applyCompiledBoneTransform(cBone, t, _scratchMolangCtx, _scratchTransform);
          const [rx, ry, rz] = bedrockRotToThreeRad([
            _scratchTransform.rotation.x,
            _scratchTransform.rotation.y,
            _scratchTransform.rotation.z,
          ]);
          bGroup.rotation.order = 'ZYX';
          if (baseRot) {
            bGroup.rotation.set(baseRot.x + rx, baseRot.y + ry, baseRot.z + rz);
          } else {
            bGroup.rotation.set(rx, ry, rz);
          }
          if (basePos) {
            bGroup.position.set(
              basePos.x + _scratchTransform.position.x,
              basePos.y + _scratchTransform.position.y,
              basePos.z + _scratchTransform.position.z
            );
          }
          bGroup.scale.set(
            _scratchTransform.scale.x,
            _scratchTransform.scale.y,
            _scratchTransform.scale.z
          );
        } else {
          if (basePos) bGroup.position.copy(basePos);
          bGroup.rotation.order = 'ZYX';
          if (baseRot) {
            bGroup.rotation.copy(baseRot);
          } else {
            bGroup.rotation.set(0, 0, 0);
          }
          bGroup.scale.set(1, 1, 1);
        }
      }
    };

    const applyAnimationPose = (t: number, force = false) => {
      const ctxObj = sceneRef.current;
      if (!ctxObj?.rigBones) return;
      const compiled = compiledAnimRef.current;
      if (
        !force &&
        t === lastPosedTime &&
        compiled === lastPosedAnim &&
        ctxObj.rigBones === lastPosedRig &&
        ctxObj.weaponVersion === lastPosedWeaponVersion
      ) {
        return;
      }
      lastPosedTime = t;
      lastPosedAnim = compiled;
      lastPosedRig = ctxObj.rigBones;
      lastPosedWeaponVersion = ctxObj.weaponVersion;

      _scratchMolangCtx.animTime = t;
      _scratchMolangCtx.lifeTime = t + 1.5;
      _scratchMolangCtx.distanceMoved = t * 3.8;
      _scratchMolangCtx.groundSpeed = 1;

      poseBoneMap(ctxObj.rigBones, compiled, t, true);
      for (const wMap of ctxObj.weaponBoneMaps) {
        poseBoneMap(wMap, compiled, t, false);
      }
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        timerId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 16);
        } else {
          gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        }
      };
      timerId = window.setTimeout(poll, 16);
    };

    let renderBusy = false;
    let renderDirty = false;
    let userOrbiting = false;
    let inViewport = true;
    let pageVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let hasDrawnOnce = false;

    const tick = () => {
      if (disposed) return;
      if (hasDrawnOnce && (!inViewport || !pageVisible)) {
        renderBusy = false;
        return;
      }
      hasDrawnOnce = true;

      const now = performance.now();
      const dt = Math.min(0.05, (now - lastClockTs) / 1000);
      lastClockTs = now;
      const p = propsRef.current;
      const ctxObj = sceneRef.current;

      if (ctxObj?.transitionActive) {
        const k = 1 - Math.exp(-9 * dt);
        camera.position.lerp(_targetCamPos, k);
        controls.target.lerp(_targetLook, k);
        if (
          camera.position.distanceTo(_targetCamPos) < 0.08 &&
          controls.target.distanceTo(_targetLook) < 0.08
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLook);
          ctxObj.transitionActive = false;
        }
      }

      if (p.mode === 'rig' && ctxObj) {
        const dur = p.animationLength && p.animationLength > 0 ? p.animationLength : 2.0;
        if (p.playing) {
          ctxObj.animTime += dt * p.speed;
          if (ctxObj.animTime >= dur) {
            if (p.loop) {
              ctxObj.animTime = ctxObj.animTime % dur;
              ctxObj.endedNotified = false;
            } else {
              ctxObj.animTime = dur;
              if (!ctxObj.endedNotified) {
                ctxObj.endedNotified = true;
                p.onAnimationEnded?.();
              }
            }
          }
          if (p.onTimeTick && now - lastEmitTs > 45) {
            lastEmitTs = now;
            p.onTimeTick(ctxObj.animTime, dur);
          }
        }
        applyAnimationPose(ctxObj.animTime);
      }

      controls.autoRotate = p.autoRotate && !isSoftwareGl;
      controls.autoRotateSpeed = p.mode === 'rig' ? 1.4 : 2.0;
      const changed = controls.update();
      renderer.render(scene, camera);

      const shouldLoop =
        inViewport &&
        pageVisible &&
        ((p.mode === 'rig' && p.playing) ||
          (p.autoRotate && !isSoftwareGl) ||
          Boolean(ctxObj?.transitionActive) ||
          (changed && !isSoftwareGl && userOrbiting));

      const done = () => {
        renderBusy = false;
        if (disposed) return;
        if ((renderDirty || shouldLoop) && inViewport && pageVisible) {
          renderDirty = false;
          if (isSoftwareGl && shouldLoop) afterDraw(tick);
          else rafId = requestAnimationFrame(tick);
        }
      };

      if (isSoftwareGl && !shouldLoop) afterDraw(done);
      else done();
    };

    const requestRender = () => {
      if (disposed) return;
      if (hasDrawnOnce && (!inViewport || !pageVisible)) {
        renderDirty = true;
        return;
      }
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      pageVisible = !document.hidden;
      if (pageVisible && inViewport) {
        lastClockTs = performance.now();
        requestRender();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries.some((e) => e.isIntersecting);
              if (visible !== inViewport) {
                inViewport = visible;
                if (inViewport && pageVisible) {
                  lastClockTs = performance.now();
                  requestRender();
                }
              }
            },
            { threshold: 0.01 }
          )
        : null;
    io?.observe(mount);

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      userOrbiting = true;
      if (sceneRef.current) sceneRef.current.transitionActive = false;
    });
    controls.addEventListener('end', () => {
      userOrbiting = false;
    });

    sceneRef.current = {
      renderer,
      scene,
      camera,
      controls,
      contentGroup,
      requestRender,
      transitionActive: false,
      rigBones: null,
      weaponBoneMaps: [],
      weaponVersion: 0,
      rightItemAnchor: null,
      leftItemAnchor: null,
      animTime: 0,
      endedNotified: false,
      disposables: [],
      weaponDisposables: [],
      armorDisposables: [],
      armorGroupsMounted: [],
    };

    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const w = mount.clientWidth || 640;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
      requestRender();
    });
    ro.observe(mount);

    requestRender();

    return () => {
      disposed = true;
      ro.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      shadowTex.dispose();
      shadowDisc.geometry.dispose();
      (shadowDisc.material as THREE.Material).dispose();
      grid.geometry.dispose();
      gridMats.forEach((m) => m.dispose());
      sceneRef.current?.disposables.forEach((d) => d.dispose());
      sceneRef.current?.weaponDisposables.forEach((d) => d.dispose());
      sceneRef.current?.armorDisposables.forEach((d) => d.dispose());
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
  }, [height]);

  // Build scene contents whenever model/mode/mannequin/wireframe/extrudeWeapons/dualWield changes
  useEffect(() => {
    const ctxObj = sceneRef.current;
    const currentModel = modelRef.current;
    if (!ctxObj) return;
    let cancelled = false;

    const clearContent = () => {
      while (ctxObj.contentGroup.children.length > 0) {
        ctxObj.contentGroup.remove(ctxObj.contentGroup.children[0]);
      }
      ctxObj.disposables.forEach((d) => d.dispose());
      ctxObj.disposables = [];
      ctxObj.rigBones = null;
      ctxObj.weaponBoneMaps = [];
      ctxObj.weaponVersion += 1;
      ctxObj.rightItemAnchor = null;
      ctxObj.leftItemAnchor = null;
      ctxObj.armorGroupsMounted = [];
    };

    const populate = async () => {
      if (mode === 'rig') {
        const customRig = rigModelRef.current;
        if (customRig) {
          const rigTex = customRig.textureUrl ? await loadPixelTextureCached(customRig.textureUrl) : null;
          if (cancelled) return;
          clearContent();
          const built = buildModelMeshes(customRig, rigTex, wireframe);
          const root = new THREE.Group();
          root.rotation.y = Math.PI; // Bedrock -Z front faces viewer (+Z)
          root.add(built.group);

          // Ensure item anchor bones exist if animations reference them
          const rArm = built.boneGroups.get('rightArm');
          if (rArm && !built.boneGroups.has('rightItem')) {
            const ri = new THREE.Group();
            ri.name = 'rightItem';
            ri.position.set(-1, -8.5, -1.5);
            ri.userData.basePos = ri.position.clone();
            rArm.add(ri);
            built.boneGroups.set('rightItem', ri);
          }
          const lArm = built.boneGroups.get('leftArm');
          if (lArm && !built.boneGroups.has('leftItem')) {
            const li = new THREE.Group();
            li.name = 'leftItem';
            li.position.set(1, -8.5, -1.5);
            li.userData.basePos = li.position.clone();
            lArm.add(li);
            built.boneGroups.set('leftItem', li);
          }

          ctxObj.disposables.push(...built.disposables);
          ctxObj.contentGroup.add(root);
          ctxObj.rigBones = built.boneGroups;
          ctxObj.rightItemAnchor = built.boneGroups.get('rightItem') ?? null;
          ctxObj.leftItemAnchor = built.boneGroups.get('leftItem') ?? null;

          root.updateMatrixWorld(true);
          _box3.setFromObject(root);
          _box3.getSize(_size);
          _box3.getCenter(_center);
          const maxDim = Math.max(28, _size.y, _size.x * 1.15, _size.z * 1.15);
          const dist = maxDim * 1.9;
          ctxObj.controls.target.set(_center.x, _center.y, _center.z);
          ctxObj.camera.position.set(_center.x + dist * 0.36, _center.y + dist * 0.14, _center.z + dist * 0.92);
          ctxObj.controls.update();
          setRigVersion((v) => v + 1);
          setReadyCount((c) => c + 1);
          ctxObj.requestRender();
          return;
        }

        const skinTex = skinUrl ? await loadPixelTextureCached(skinUrl) : null;
        if (cancelled) return;
        clearContent();
        const rig = skinTex
          ? buildSkinnedHumanoidRig(skinTex, wireframe)
          : buildMannequinRig(false);
        ctxObj.disposables.push(...rig.disposables);
        ctxObj.contentGroup.add(rig.root);
        ctxObj.rigBones = rig.bones;
        ctxObj.rightItemAnchor = rig.bones.get('rightItem') ?? null;
        ctxObj.leftItemAnchor = rig.bones.get('leftItem') ?? null;

        ctxObj.controls.target.set(0, 14.5, 0);
        ctxObj.camera.position.set(28, 25, 62);
        ctxObj.controls.update();
        setRigVersion((v) => v + 1);
        setReadyCount((c) => c + 1);
        ctxObj.requestRender();
        return;
      }

      if (!currentModel) {
        clearContent();
        setReadyCount((c) => c + 1);
        ctxObj.requestRender();
        return;
      }

      const isFlatWep = isFlatWeaponSpec(currentModel);
      const useVoxel = extrudeWeapons && isFlatWep && Boolean(currentModel.textureUrl);

      let holderContent: THREE.Group;
      let newDisposables: Array<{ dispose: () => void }> = [];

      if (useVoxel) {
        const primary = await buildWeaponObject(currentModel, true, wireframe);
        if (cancelled) {
          primary.disposables.forEach((d) => d.dispose());
          return;
        }
        newDisposables = [...primary.disposables];
        holderContent = new THREE.Group();

        if (dualWield) {
          let leftMesh: THREE.Group;
          if (currentModel.leftTextureUrl) {
            const leftBuilt = await buildWeaponObject(
              {
                ...currentModel,
                itemId: currentModel.leftItemId ?? currentModel.itemId,
                textureUrl: currentModel.leftTextureUrl,
              },
              true,
              wireframe
            );
            if (cancelled) {
              newDisposables.forEach((d) => d.dispose());
              leftBuilt.disposables.forEach((d) => d.dispose());
              return;
            }
            newDisposables.push(...leftBuilt.disposables);
            leftMesh = leftBuilt.group;
          } else {
            leftMesh = primary.group.clone(true);
          }

          // Dramatic clearly-separated twin-weapon showcase (positive scale keeps normals outward!)
          const rightGrp = new THREE.Group();
          const leftGrp = new THREE.Group();

          rightGrp.add(primary.group);
          rightGrp.position.set(10.5, 0, 0);
          rightGrp.rotation.set(0, 0.22, -0.06);

          leftGrp.add(leftMesh);
          leftGrp.position.set(-10.5, 0, 0);
          leftGrp.rotation.set(0, -0.22, 0.06);

          holderContent.add(rightGrp, leftGrp);
        } else {
          holderContent.add(primary.group);
        }
      } else {
        const tex = currentModel.textureUrl
          ? await loadPixelTextureCached(currentModel.textureUrl)
          : null;
        if (cancelled) return;
        const built = buildModelMeshes(currentModel, tex, wireframe);
        newDisposables = built.disposables;
        holderContent = built.group;
      }

      clearContent();
      ctxObj.disposables.push(...newDisposables);

      const holder = new THREE.Group();
      holder.rotation.y = Math.PI; // Rotate Bedrock -Z front face toward camera (+Z)

      if (showMannequin) {
        const ghost = buildMannequinRig(true);
        ghost.root.rotation.y = 0; // holder already rotates PI
        ctxObj.disposables.push(...ghost.disposables);
        holder.add(ghost.root);
      }

      holder.add(holderContent);
      ctxObj.contentGroup.add(holder);

      holder.updateMatrixWorld(true);
      _box3.setFromObject(holder);
      _box3.getSize(_size);
      _box3.getCenter(_center);

      if (!showMannequin && _box3.min.y !== Infinity) {
        holder.position.y -= _box3.min.y;
        holder.updateMatrixWorld(true);
        _box3.setFromObject(holder);
        _box3.getCenter(_center);
      }

      const maxDim = Math.max(8, _size.x, _size.y, _size.z);
      const dist = maxDim * 2.05;
      ctxObj.controls.target.copy(_center);
      ctxObj.camera.position.set(
        _center.x + dist * 0.62,
        _center.y + dist * 0.30,
        _center.z + dist * 0.85
      );
      ctxObj.controls.update();
      setReadyCount((c) => c + 1);
      ctxObj.requestRender();
    };

    populate();
    return () => {
      cancelled = true;
    };
  }, [mode, modelKey, rigModelKey, skinUrl, showMannequin, wireframe, extrudeWeapons, dualWield]);

  // Attach/update real 3D weapon(s) on rig rightItem (+ leftItem when dualWield is ON!)
  useEffect(() => {
    const ctxObj = sceneRef.current;
    const wep = weaponRef.current;
    if (!ctxObj || mode !== 'rig' || !ctxObj.rightItemAnchor) return;
    let cancelled = false;

    const clearWeapons = () => {
      while (ctxObj.rightItemAnchor!.children.length > 0) {
        ctxObj.rightItemAnchor!.remove(ctxObj.rightItemAnchor!.children[0]);
      }
      if (ctxObj.leftItemAnchor) {
        while (ctxObj.leftItemAnchor.children.length > 0) {
          ctxObj.leftItemAnchor.remove(ctxObj.leftItemAnchor.children[0]);
        }
      }
      ctxObj.weaponBoneMaps = [];
      ctxObj.weaponVersion += 1;
      ctxObj.weaponDisposables.forEach((d) => d.dispose());
      ctxObj.weaponDisposables = [];
    };

    if (!wep) {
      clearWeapons();
      ctxObj.requestRender();
      return;
    }

    (async () => {
      const built = await buildWeaponObject(wep, extrudeWeapons, wireframe);
      if (cancelled || !ctxObj.rightItemAnchor) {
        built.disposables.forEach((d) => d.dispose());
        return;
      }

      let leftBuilt: Awaited<ReturnType<typeof buildWeaponObject>> | null = null;
      const allDisposables = [...built.disposables];
      if (dualWield && ctxObj.leftItemAnchor) {
        const leftSpec = wep.leftTextureUrl
          ? {
              ...wep,
              itemId: wep.leftItemId ?? wep.itemId,
              textureUrl: wep.leftTextureUrl,
            }
          : wep;
        leftBuilt = await buildWeaponObject(leftSpec, extrudeWeapons, wireframe);
        if (cancelled || !ctxObj.leftItemAnchor) {
          allDisposables.forEach((d) => d.dispose());
          leftBuilt.disposables.forEach((d) => d.dispose());
          return;
        }
        allDisposables.push(...leftBuilt.disposables);
      }

      clearWeapons();
      ctxObj.weaponDisposables.push(...allDisposables);

      // Match addon naruto_weapons.animation.json third_person hold_root transform on an outer wrapper
      // so inner hold_root / item_mesh / prop sub-bones animate cleanly relative to the grip!
      const applyHoldTransform = (grp: THREE.Group, modelId?: string | null) => {
        grp.rotation.order = 'ZYX';
        if (modelId === 'weapon_heavy' || modelId === 'weapon_kabutowari_hammer') {
          const [rx, ry, rz] = bedrockRotToThreeRad([12, 0, 0]);
          grp.rotation.set(rx, ry, rz);
          grp.position.set(0, 0.5, -1.0);
          grp.scale.setScalar(0.85);
        } else if (modelId === 'weapon_kunai') {
          const [rx, ry, rz] = bedrockRotToThreeRad([10, 0, 0]);
          grp.rotation.set(rx, ry, rz);
          grp.position.set(0, 0.2, -0.5);
          grp.scale.setScalar(0.78);
        } else if (modelId === 'weapon_throwable') {
          grp.rotation.set(0, 0, 0);
          grp.position.set(0, 0.5, -0.5);
          grp.scale.setScalar(0.72);
        } else {
          grp.rotation.set(0, 0, 0);
          grp.position.set(0, 0, 0);
          grp.scale.setScalar(0.9);
        }
      };

      const rightWrapper = new THREE.Group();
      applyHoldTransform(rightWrapper, wep.modelId);
      rightWrapper.add(built.group);
      ctxObj.rightItemAnchor.add(rightWrapper);
      ctxObj.weaponBoneMaps.push(built.boneGroups);

      if (leftBuilt && ctxObj.leftItemAnchor) {
        const leftWrapper = new THREE.Group();
        applyHoldTransform(leftWrapper, wep.modelId);
        leftWrapper.add(leftBuilt.group);
        ctxObj.leftItemAnchor.add(leftWrapper);
        ctxObj.weaponBoneMaps.push(leftBuilt.boneGroups);
      }

      ctxObj.weaponVersion += 1;
      ctxObj.requestRender();
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, weaponKey, wireframe, extrudeWeapons, dualWield, rigVersion]);

  // Attach/update real armor model onto rig matching bones
  useEffect(() => {
    const ctxObj = sceneRef.current;
    const arm = armorRef.current;
    if (!ctxObj || mode !== 'rig' || !ctxObj.rigBones) return;
    let cancelled = false;

    const clearArmor = () => {
      for (const grp of ctxObj.armorGroupsMounted) {
        grp.parent?.remove(grp);
      }
      ctxObj.armorGroupsMounted = [];
      ctxObj.armorDisposables.forEach((d) => d.dispose());
      ctxObj.armorDisposables = [];
    };

    if (!arm) {
      clearArmor();
      ctxObj.requestRender();
      return;
    }

    (async () => {
      const tex = arm.textureUrl ? await loadPixelTextureCached(arm.textureUrl) : null;
      if (cancelled || !ctxObj.rigBones) return;
      clearArmor();
      const built = buildModelMeshes(arm, tex, wireframe);
      ctxObj.armorDisposables.push(...built.disposables);
      for (const [bName, bGrp] of built.boneGroups.entries()) {
        const target = ctxObj.rigBones.get(bName);
        if (target && !bGrp.parent?.name) {
          bGrp.position.set(0, 0, 0);
          target.add(bGrp);
          ctxObj.armorGroupsMounted.push(bGrp);
        }
      }
      ctxObj.requestRender();
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, armorKey, wireframe, rigVersion]);

  const lastScrubNonceRef = useRef(-1);
  useEffect(() => {
    const ctxObj = sceneRef.current;
    if (!ctxObj) return;
    if (scrubRequest && scrubRequest.nonce !== lastScrubNonceRef.current) {
      lastScrubNonceRef.current = scrubRequest.nonce;
      ctxObj.animTime = scrubRequest.time;
      ctxObj.endedNotified = false;
    }
    ctxObj.requestRender();
  }, [playing, scrubRequest, autoRotate, animationBones, animationLength, speed, loop]);

  useEffect(() => {
    const ctxObj = sceneRef.current;
    if (!ctxObj || !cameraPreset) return;
    _targetCamPos.set(...cameraPreset.position);
    _targetLook.set(...cameraPreset.target);
    ctxObj.transitionActive = true;
    ctxObj.requestRender();
  }, [cameraPreset]);

  if (contextLost) {
    return (
      <div
        style={{ height }}
        className="w-full rounded-md border border-[#1F2937] bg-[#0E131B] flex flex-col items-center justify-center p-6 text-center text-sm text-slate-400"
      >
        <p className="text-slate-200 font-medium">Bối cảnh đồ họa 3D tạm gián đoạn.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-3 px-3.5 py-2 rounded bg-[#18202C] border border-[#2B3748] text-xs text-slate-100 hover:bg-[#1F2937] cursor-pointer"
        >
          Tải lại khung 3D
        </button>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid={testId}
      data-ready-count={readyCount}
      style={{ height }}
      className="w-full rounded-md border border-[#1F2937] bg-[#0E131B] overflow-hidden relative cursor-grab active:cursor-grabbing"
    />
  );
}
