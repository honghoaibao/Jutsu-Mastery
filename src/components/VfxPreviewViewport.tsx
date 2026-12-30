import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { computeParticleBudget, type VfxEffectSpec, type VfxPattern } from '../data/vfxCatalog';
import type { CameraPreset } from './BedrockThreeViewport';

export interface VfxPreviewViewportProps {
  effect: VfxEffectSpec;
  playing: boolean;
  loop: boolean;
  speed: number;
  mobileMode: boolean;
  replayNonce: number;
  cameraPreset?: CameraPreset | null;
  /** Throttled imperative DOM callback (never triggers 60Hz React state updates) */
  onTimeTick?: (t: number, duration: number) => void;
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

const MAX_PARTICLES = 220;
const RING_COUNT = 3;
const SLASH_COUNT = 4;

interface ParticleSeed {
  angle: number;
  radius: number;
  heightSeed: number;
  speedMul: number;
  phase: number;
  useSecondary: boolean;
}

const PARTICLE_SEEDS: ParticleSeed[] = Array.from({ length: MAX_PARTICLES }, (_, i) => {
  const s1 = Math.sin(i * 12.9898) * 43758.5453;
  const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
  const s3 = Math.sin(i * 39.425 + 4.1) * 19531.1234;
  const f1 = s1 - Math.floor(s1);
  const f2 = s2 - Math.floor(s2);
  const f3 = s3 - Math.floor(s3);
  return {
    angle: f1 * Math.PI * 2,
    radius: 0.25 + f2 * 1.45,
    heightSeed: f3,
    speedMul: 0.65 + ((i * 7) % 11) * 0.08,
    phase: ((i * 19) % 100) / 100,
    useSecondary: i % 3 === 0,
  };
});

// Pre-allocated scratch helpers (zero GC inside render tick)
const _colorPrimary = new THREE.Color();
const _colorSecondary = new THREE.Color();
const _colorMix = new THREE.Color();
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function createRadialGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.82)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowDisc(radius: number): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 24),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  return mesh;
}

function buildShinobiCaster(): { group: THREE.Group; rightArm: THREE.Mesh; leftArm: THREE.Mesh; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6bfa0, roughness: 0.78, metalness: 0.04 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.65, metalness: 0.12 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.85, metalness: 0.05 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8, metalness: 0.05 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.25 });
  disposables.push(skinMat, vestMat, pantsMat, hairMat, plateMat);

  const shadow = createContactShadowDisc(0.7);
  disposables.push(shadow.geometry, shadow.material as THREE.Material);
  group.add(shadow);

  const legGeo = new THREE.BoxGeometry(0.21, 0.72, 0.23);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.14, 0.36, -0.05);
  leftLeg.rotation.x = 0.14;
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.14, 0.36, 0.08);
  rightLeg.rotation.x = -0.16;

  const torsoGeo = new THREE.BoxGeometry(0.54, 0.72, 0.28);
  const torso = new THREE.Mesh(torsoGeo, vestMat);
  torso.position.set(0, 1.04, 0);

  const collarGeo = new THREE.BoxGeometry(0.58, 0.14, 0.32);
  const collar = new THREE.Mesh(collarGeo, vestMat);
  collar.position.set(0, 1.38, 0);

  const armGeo = new THREE.BoxGeometry(0.19, 0.62, 0.20);
  const leftArm = new THREE.Mesh(armGeo, vestMat);
  leftArm.position.set(-0.38, 1.12, 0.16);
  leftArm.rotation.set(-0.85, 0, -0.14);

  const rightArm = new THREE.Mesh(armGeo, vestMat);
  rightArm.position.set(0.38, 1.12, 0.22);
  rightArm.rotation.set(-1.05, 0, 0.14);

  const headGeo = new THREE.BoxGeometry(0.46, 0.46, 0.46);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.66, 0);

  const hairGeo = new THREE.BoxGeometry(0.50, 0.20, 0.50);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 1.84, -0.01);

  const plateGeo = new THREE.BoxGeometry(0.30, 0.11, 0.05);
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(0, 1.72, 0.24);

  disposables.push(legGeo, torsoGeo, collarGeo, armGeo, headGeo, hairGeo, plateGeo);
  group.add(leftLeg, rightLeg, torso, collar, leftArm, rightArm, head, hair, plate);
  return { group, rightArm, leftArm, disposables };
}

function buildTargetDummy(): { group: THREE.Group; bodyMesh: THREE.Mesh; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.85, metalness: 0.05 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.2 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe14d2a, roughness: 0.4, metalness: 0.15 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.1 });
  disposables.push(woodMat, armorMat, ringMat, coreMat);

  const shadow = createContactShadowDisc(0.75);
  disposables.push(shadow.geometry, shadow.material as THREE.Material);
  group.add(shadow);

  const baseGeo = new THREE.CylinderGeometry(0.42, 0.52, 0.14, 16);
  const base = new THREE.Mesh(baseGeo, woodMat);
  base.position.set(0, 0.07, 0);

  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.72, 12);
  const post = new THREE.Mesh(postGeo, woodMat);
  post.position.set(0, 0.44, 0);

  const bodyGeo = new THREE.BoxGeometry(0.56, 0.76, 0.34);
  const bodyMesh = new THREE.Mesh(bodyGeo, armorMat);
  bodyMesh.position.set(0, 1.12, 0);

  const shoulderGeo = new THREE.BoxGeometry(0.86, 0.18, 0.26);
  const shoulders = new THREE.Mesh(shoulderGeo, woodMat);
  shoulders.position.set(0, 1.38, 0);

  const headGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
  const head = new THREE.Mesh(headGeo, woodMat);
  head.position.set(0, 1.72, 0);

  const bullseyeGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16);
  const bullseye = new THREE.Mesh(bullseyeGeo, ringMat);
  bullseye.rotation.x = Math.PI / 2;
  bullseye.position.set(0, 1.14, -0.18);

  const innerDotGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16);
  const innerDot = new THREE.Mesh(innerDotGeo, coreMat);
  innerDot.rotation.x = Math.PI / 2;
  innerDot.position.set(0, 1.14, -0.185);

  disposables.push(baseGeo, postGeo, bodyGeo, shoulderGeo, headGeo, bullseyeGeo, innerDotGeo);
  group.add(base, post, bodyMesh, shoulders, head, bullseye, innerDot);
  return { group, bodyMesh, disposables };
}

function hasPattern(patterns: VfxPattern[], target: VfxPattern): boolean {
  return patterns.includes(target);
}

export function VfxPreviewViewport({
  effect,
  playing,
  loop,
  speed,
  mobileMode,
  replayNonce,
  cameraPreset,
  onTimeTick,
  height = 460,
  testId = 'vfx-3d-canvas',
}: VfxPreviewViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({
    effect,
    playing,
    loop,
    speed,
    mobileMode,
    onTimeTick,
  });
  propsRef.current = { effect, playing, loop, speed, mobileMode, onTimeTick };

  const runtimeRef = useRef<{
    simTime: number;
    transitionActive: boolean;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const domCanvas = renderer.domElement;
    domCanvas.style.display = 'block';
    domCanvas.style.width = '100%';
    domCanvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(domCanvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    domCanvas.addEventListener('webglcontextlost', onContextLost);
    domCanvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0e131b);
    scene.fog = new THREE.FogExp2(0x0e131b, 0.032);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    camera.position.set(4.8, 3.2, 5.8);

    const controls = new OrbitControls(camera, domCanvas);
    controls.enableDamping = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.set(0, 1.05, 0.05);
    controls.update();

    // Calibrated Warm Key + Cool Fill + Dynamic Impact PointLight
    const hemi = new THREE.HemisphereLight(0x88b4f0, 0x161f2d, 0.95);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffe6cc, 2.0);
    keyLight.position.set(5.5, 9.0, 4.5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-5.0, 4.5, -5.0);
    scene.add(rimLight);
    const vfxPointLight = new THREE.PointLight(0xffffff, 2.4, 9.5, 1.6);
    vfxPointLight.position.set(0, 1.2, 0.2);
    scene.add(vfxPointLight);

    // Ground floor & concentric dojo ring
    const floorGeo = new THREE.PlaneGeometry(24, 24);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x111824, roughness: 0.92, metalness: 0.05 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    scene.add(floorMesh);

    const grid = new THREE.GridHelper(16, 16, 0x263245, 0x18212f);
    grid.position.y = 0.006;
    scene.add(grid);

    const arenaRingGeo = new THREE.RingGeometry(3.2, 3.28, 48);
    const arenaRingMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arenaRing = new THREE.Mesh(arenaRingGeo, arenaRingMat);
    arenaRing.rotation.x = -Math.PI / 2;
    arenaRing.position.y = 0.022;
    scene.add(arenaRing);

    // Caster & Target Dummy
    const caster = buildShinobiCaster();
    caster.group.position.set(0, 0, -2.2);
    scene.add(caster.group);

    const dummy = buildTargetDummy();
    dummy.group.position.set(0, 0, 2.2);
    scene.add(dummy.group);

    // Pre-allocated VFX Pool (zero per-frame allocations!)
    const glowTex = createRadialGlowTexture();
    const pPositions = new Float32Array(MAX_PARTICLES * 3);
    const pColors = new Float32Array(MAX_PARTICLES * 3);
    const pGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pPositions, 3);
    const colAttr = new THREE.BufferAttribute(pColors, 3);
    pGeo.setAttribute('position', posAttr);
    pGeo.setAttribute('color', colAttr);
    const pMat = new THREE.PointsMaterial({
      size: 0.42,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pointsMesh = new THREE.Points(pGeo, pMat);
    pointsMesh.frustumCulled = false;
    scene.add(pointsMesh);

    const rings: THREE.Mesh[] = [];
    const ringGeo = new THREE.TorusGeometry(1.0, 0.045, 10, 40);
    for (let i = 0; i < RING_COUNT; i++) {
      const m = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.rotation.x = Math.PI / 2;
      m.visible = false;
      scene.add(m);
      rings.push(m);
    }

    const slashArcs: THREE.Mesh[] = [];
    const slashGeo = new THREE.RingGeometry(0.68, 1.38, 24, 1, -Math.PI * 0.44, Math.PI * 0.88);
    for (let i = 0; i < SLASH_COUNT; i++) {
      const m = new THREE.Mesh(
        slashGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.visible = false;
      scene.add(m);
      slashArcs.push(m);
    }

    const orbCoreGeo = new THREE.SphereGeometry(0.32, 18, 14);
    const orbCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbCore = new THREE.Mesh(orbCoreGeo, orbCoreMat);

    const orbShellGeo = new THREE.SphereGeometry(0.52, 14, 10);
    const orbShellMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.48,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbShell = new THREE.Mesh(orbShellGeo, orbShellMat);
    const orbGroup = new THREE.Group();
    orbGroup.add(orbCore, orbShell);
    orbGroup.visible = false;
    scene.add(orbGroup);

    const beamGeo = new THREE.CylinderGeometry(0.14, 0.24, 4.4, 14, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(0, 1.15, 0);
    beamMesh.visible = false;
    scene.add(beamMesh);

    const pillarGeo = new THREE.CylinderGeometry(0.9, 1.25, 4.8, 20, 1, true);
    pillarGeo.translate(0, 2.4, 0);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
    pillarMesh.visible = false;
    scene.add(pillarMesh);

    const domeGeo = new THREE.SphereGeometry(1.7, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const domeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const domeMesh = new THREE.Mesh(domeGeo, domeMat);
    domeMesh.visible = false;
    scene.add(domeMesh);

    const wallGeo = new THREE.BoxGeometry(2.6, 1.85, 0.26);
    wallGeo.translate(0, 0.925, 0);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x1e293b,
      roughness: 0.55,
      metalness: 0.15,
      transparent: true,
      opacity: 0.9,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.set(0, 0, -0.75);
    wallMesh.visible = false;
    scene.add(wallMesh);

    const meteorCoreGeo = new THREE.IcosahedronGeometry(0.92, 1);
    const meteorCoreMat = new THREE.MeshStandardMaterial({
      color: 0x3b2d26,
      emissive: 0xea580c,
      emissiveIntensity: 0.85,
      roughness: 0.85,
      metalness: 0.1,
    });
    const meteorShellGeo = new THREE.IcosahedronGeometry(1.12, 1);
    const meteorShellMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.55,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const meteorGroup = new THREE.Group();
    meteorGroup.add(new THREE.Mesh(meteorCoreGeo, meteorCoreMat), new THREE.Mesh(meteorShellGeo, meteorShellMat));
    meteorGroup.visible = false;
    scene.add(meteorGroup);

    const updateVfxFrame = (simTime: number) => {
      const { effect: eff, mobileMode: isMob } = propsRef.current;
      const dur = eff.durationSec > 0 ? eff.durationSec : 2.0;
      const u = Math.max(0, Math.min(1, (simTime % dur) / dur));

      _colorPrimary.set(eff.primaryColor);
      _colorSecondary.set(eff.secondaryColor);

      const isSelfMode = eff.group === 'mode';
      const isMelee = eff.group === 'weapon';
      const focusZ = isSelfMode ? -2.2 : 2.2;
      const patterns = eff.patterns;

      // Subtle caster gesture
      caster.rightArm.rotation.x = -1.05 - Math.sin(u * Math.PI * 2) * 0.35;
      caster.leftArm.rotation.x = -0.85 - Math.cos(u * Math.PI * 2) * 0.25;
      if (isMelee) {
        const lunge = Math.sin(Math.min(1, u * 1.4) * Math.PI);
        caster.group.position.z = -2.2 + lunge * 2.55;
      } else {
        caster.group.position.z = -2.2;
      }

      // Target dummy impact recoil
      const impactEnv = u > 0.45 && u < 0.85 ? Math.sin(((u - 0.45) / 0.4) * Math.PI) : 0;
      const hitPulse = isSelfMode ? 0 : impactEnv;
      dummy.group.position.z = 2.2 + hitPulse * 0.24;
      dummy.group.rotation.x = hitPulse * 0.16;

      // Lighting tint
      vfxPointLight.color.copy(_colorPrimary);
      vfxPointLight.position.set(0, 1.3, isSelfMode ? -2.0 : THREE.MathUtils.lerp(-1.2, 2.2, Math.min(1, u * 1.35)));
      vfxPointLight.intensity = 1.6 + Math.sin(u * Math.PI) * 2.6;

      // 1. Orb projectile or aura core
      if (hasPattern(patterns, 'orb')) {
        orbGroup.visible = true;
        orbCoreMat.color.copy(_colorSecondary);
        orbShellMat.color.copy(_colorPrimary);
        const travelT = Math.min(1, u / 0.65);
        const z = isSelfMode ? -2.2 : THREE.MathUtils.lerp(-1.5, 2.2, travelT);
        const scale = u < 0.65 ? 0.55 + Math.sin(u * Math.PI) * 0.85 : Math.max(0.01, (1 - (u - 0.65) / 0.35) * 1.6);
        orbGroup.position.set(0, 1.15 + Math.sin(u * Math.PI * 3) * 0.08, z);
        orbGroup.scale.setScalar(scale);
        orbShell.rotation.y = simTime * 4.5;
        orbShell.rotation.x = simTime * 2.4;
      } else {
        orbGroup.visible = false;
      }

      // 2. Helix beam
      if (hasPattern(patterns, 'helix_beam')) {
        beamMesh.visible = true;
        const beamPulse = Math.sin(u * Math.PI);
        beamMat.color.copy(_colorPrimary);
        beamMat.opacity = beamPulse * 0.68;
        const radiusScale = 0.5 + beamPulse * 0.95;
        beamMesh.scale.set(radiusScale, radiusScale, 1);
        beamMesh.rotation.z = simTime * 6.0;
      } else {
        beamMesh.visible = false;
      }

      // 3. Shockwave Rings
      const useRings = hasPattern(patterns, 'shockwave_ring') || hasPattern(patterns, 'radial_burst');
      for (let i = 0; i < RING_COUNT; i++) {
        const ring = rings[i];
        const rMat = ring.material as THREE.MeshBasicMaterial;
        if (!useRings) {
          ring.visible = false;
          continue;
        }
        const phase = (u + i * 0.22) % 1;
        const ringActive = isMelee ? phase : Math.max(0, (phase - 0.15) / 0.85);
        if (ringActive <= 0.02) {
          ring.visible = false;
          continue;
        }
        ring.visible = true;
        const radius = 0.4 + ringActive * 2.9;
        ring.scale.set(radius, radius, 1);
        ring.position.set(0, 0.14 + (i === 1 ? 0.55 : 0), focusZ);
        rMat.color.copy(i % 2 === 0 ? _colorPrimary : _colorSecondary);
        rMat.opacity = (1 - ringActive) * 0.85;
      }

      // 4. Slash Arcs (great for Kabutowari Axe + Hammer combo & Wind blades!)
      const useSlashes = hasPattern(patterns, 'slash_arc');
      const isKabutowari = eff.id === 'weapon:kabutowari';
      for (let i = 0; i < SLASH_COUNT; i++) {
        const arc = slashArcs[i];
        const sMat = arc.material as THREE.MeshBasicMaterial;
        if (!useSlashes) {
          arc.visible = false;
          continue;
        }
        const slot = (u * SLASH_COUNT - i * 0.85);
        const localT = slot - Math.floor(slot);
        const active = u >= i * 0.14 && u <= Math.min(1, i * 0.14 + 0.55);
        if (!active) {
          arc.visible = false;
          continue;
        }
        arc.visible = true;
        const isHammerHit = isKabutowari && (i === 1 || i === 3);
        sMat.color.copy(isHammerHit ? _colorSecondary : _colorPrimary);
        sMat.opacity = Math.sin(localT * Math.PI) * 0.92;
        const dirSign = i % 2 === 0 ? 1 : -1;
        arc.position.set(dirSign * 0.08, 1.18 + (i === 3 ? 0.16 : 0), isMelee ? 1.85 : focusZ);
        arc.rotation.set(
          Math.PI * 0.22 * dirSign,
          0.35 * dirSign,
          -Math.PI * 0.35 + localT * Math.PI * 1.1 * dirSign
        );
        const sc = 0.88 + localT * 0.52;
        arc.scale.set(sc, sc, sc);
      }

      // 5. Pillar
      if (hasPattern(patterns, 'pillar')) {
        pillarMesh.visible = true;
        const pEnv = Math.sin(u * Math.PI);
        pillarMesh.position.set(0, 0, focusZ);
        pillarMesh.scale.set(0.65 + pEnv * 0.55, 0.2 + pEnv * 0.95, 0.65 + pEnv * 0.55);
        pillarMesh.rotation.y = simTime * 2.2;
        pillarMat.color.copy(_colorPrimary);
        pillarMat.opacity = pEnv * 0.42;
      } else {
        pillarMesh.visible = false;
      }

      // 6. Dome
      if (hasPattern(patterns, 'dome')) {
        domeMesh.visible = true;
        const dEnv = 0.65 + Math.sin(u * Math.PI) * 0.35;
        domeMesh.position.set(0, 0, isSelfMode ? -2.2 : focusZ);
        domeMesh.scale.setScalar(dEnv);
        domeMesh.rotation.y = simTime * 0.9;
        domeMat.color.copy(_colorPrimary);
        domeMat.opacity = 0.42 + Math.sin(u * Math.PI) * 0.25;
      } else {
        domeMesh.visible = false;
      }

      // 7. Wall Barrier
      if (hasPattern(patterns, 'wall_barrier')) {
        wallMesh.visible = true;
        const rise = Math.min(1, u * 3.2);
        wallMesh.scale.set(1, Math.max(0.05, rise), 1);
        wallMat.color.copy(_colorPrimary);
        wallMat.emissive.copy(_colorSecondary);
        wallMat.emissiveIntensity = 0.35;
        wallMat.opacity = u > 0.85 ? (1 - u) / 0.15 * 0.9 : 0.9;
      } else {
        wallMesh.visible = false;
      }

      // 8. Meteor
      if (hasPattern(patterns, 'meteor')) {
        meteorGroup.visible = true;
        const dropT = Math.min(1, u / 0.68);
        const eased = dropT * dropT;
        meteorGroup.position.set(0, THREE.MathUtils.lerp(4.1, 1.05, eased), 2.2);
        meteorGroup.rotation.set(simTime * 1.4, simTime * 1.8, 0);
        const scale = u < 0.72 ? 1.0 : Math.max(0.01, 1 - (u - 0.72) / 0.28);
        meteorGroup.scale.setScalar(scale);
        meteorCoreMat.emissive.copy(_colorPrimary);
        meteorShellMat.color.copy(_colorSecondary);
      } else {
        meteorGroup.visible = false;
      }

      // 9. GPU Point Cloud Particles (capped smoothly for software WebGL / Mobile VFX)
      const activeParticles = computeParticleBudget(eff.particleCount, isMob);
      const isHelix = hasPattern(patterns, 'helix_beam');
      const isVortex = hasPattern(patterns, 'vortex');
      const isPillar = hasPattern(patterns, 'pillar');
      const isClone = hasPattern(patterns, 'clone_poof');

      for (let i = 0; i < activeParticles; i++) {
        const seed = PARTICLE_SEEDS[i];
        const age = (u * seed.speedMul + seed.phase) % 1;
        let px = 0;
        let py = 0.8;
        let pz = focusZ;

        if (isHelix) {
          const z = THREE.MathUtils.lerp(-1.7, 2.2, age);
          const r = 0.22 + Math.sin(age * Math.PI) * 0.65 * seed.radius * 0.6;
          const theta = seed.angle + age * 12.0;
          px = Math.cos(theta) * r;
          py = 1.15 + Math.sin(theta) * r;
          pz = z;
        } else if (isVortex) {
          const r = (1 - age) * (0.6 + seed.radius * 1.35);
          const theta = seed.angle + age * 10.5;
          px = Math.cos(theta) * r;
          py = 0.25 + seed.heightSeed * 1.85;
          pz = focusZ + Math.sin(theta) * r;
        } else if (isPillar || isSelfMode) {
          const r = 0.35 + seed.radius * 0.85;
          const theta = seed.angle + simTime * 2.2 * seed.speedMul;
          px = Math.cos(theta) * r;
          py = age * 3.8;
          pz = focusZ + Math.sin(theta) * r;
        } else if (isClone) {
          const burst = age * (0.6 + seed.radius * 1.1);
          px = Math.cos(seed.angle) * burst;
          py = 0.5 + (seed.heightSeed - 0.2) * 1.7 + Math.sin(age * Math.PI) * 0.45;
          pz = (isMelee ? 1.4 : focusZ) + Math.sin(seed.angle) * burst;
        } else {
          // Radial / Impact explosion from target or melee impact point
          const burstR = age * (0.7 + seed.radius * 1.55);
          px = Math.cos(seed.angle) * burstR;
          py = 1.05 + (seed.heightSeed - 0.45) * 1.9 + Math.sin(age * Math.PI) * 0.6;
          pz = focusZ + Math.sin(seed.angle) * burstR;
        }

        const idx3 = i * 3;
        pPositions[idx3] = px;
        pPositions[idx3 + 1] = Math.max(0.05, py);
        pPositions[idx3 + 2] = pz;

        _colorMix.copy(seed.useSecondary ? _colorSecondary : _colorPrimary);
        const fade = Math.sin(age * Math.PI);
        pColors[idx3] = _colorMix.r * fade;
        pColors[idx3 + 1] = _colorMix.g * fade;
        pColors[idx3 + 2] = _colorMix.b * fade;
      }

      pGeo.setDrawRange(0, activeParticles);
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    };

    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastEmitTs = 0;
    let lastClockTs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        timerId = window.setTimeout(cb, 20);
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
      const rt = runtimeRef.current;

      if (rt?.transitionActive) {
        const k = 1 - Math.exp(-9 * dt);
        camera.position.lerp(_targetCamPos, k);
        controls.target.lerp(_targetLook, k);
        if (
          camera.position.distanceTo(_targetCamPos) < 0.06 &&
          controls.target.distanceTo(_targetLook) < 0.06
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLook);
          rt.transitionActive = false;
        }
      }

      const dur = p.effect.durationSec > 0 ? p.effect.durationSec : 2.0;
      if (rt && p.playing) {
        rt.simTime += dt * p.speed;
        if (rt.simTime >= dur) {
          rt.simTime = p.loop ? rt.simTime % dur : dur;
        }
        if (p.onTimeTick && now - lastEmitTs > 50) {
          lastEmitTs = now;
          p.onTimeTick(rt.simTime, dur);
        }
      }

      updateVfxFrame(rt ? rt.simTime : 0);
      controls.update();
      renderer.render(scene, camera);

      const shouldLoop = inViewport && pageVisible && (p.playing || Boolean(rt?.transitionActive));
      if (isSoftwareGl) {
        renderBusy = false;
        if ((shouldLoop || renderDirty) && inViewport && pageVisible) {
          renderDirty = false;
          renderBusy = true;
          afterDraw(() => {
            if (!disposed) tick();
          });
        }
      } else if (shouldLoop) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (hasDrawnOnce && (!inViewport || !pageVisible)) {
        renderDirty = true;
        return;
      }
      if (isSoftwareGl) {
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        afterDraw(() => {
          if (!disposed) tick();
        });
      } else {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tick);
      }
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
    io?.observe(container);

    runtimeRef.current = {
      simTime: 0.32,
      transitionActive: false,
      requestRender,
    };

    const handleControlChange = () => requestRender();
    controls.addEventListener('change', handleControlChange);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        renderer.setSize(w, height);
        camera.aspect = w / height;
        camera.updateProjectionMatrix();
        requestRender();
      }
    });
    ro.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Immediate first frame draw so thumbnail/initial state is sharp
    updateVfxFrame(0.32);
    renderer.render(scene, camera);
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      ro.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      domCanvas.removeEventListener('webglcontextlost', onContextLost);
      domCanvas.removeEventListener('webglcontextrestored', onContextRestored);

      caster.disposables.forEach((d) => d.dispose());
      dummy.disposables.forEach((d) => d.dispose());
      floorGeo.dispose();
      floorMat.dispose();
      arenaRingGeo.dispose();
      arenaRingMat.dispose();
      glowTex.dispose();
      pGeo.dispose();
      pMat.dispose();
      ringGeo.dispose();
      rings.forEach((r) => (r.material as THREE.Material).dispose());
      slashGeo.dispose();
      slashArcs.forEach((s) => (s.material as THREE.Material).dispose());
      orbCoreGeo.dispose();
      orbCoreMat.dispose();
      orbShellGeo.dispose();
      orbShellMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      pillarGeo.dispose();
      pillarMat.dispose();
      domeGeo.dispose();
      domeMat.dispose();
      wallGeo.dispose();
      wallMat.dispose();
      meteorCoreGeo.dispose();
      meteorCoreMat.dispose();
      meteorShellGeo.dispose();
      meteorShellMat.dispose();
      renderer.dispose();
      runtimeRef.current = null;
    };
  }, [height]);

  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    rt.simTime = 0.05;
    rt.requestRender();
  }, [effect.id, replayNonce]);

  useEffect(() => {
    runtimeRef.current?.requestRender();
  }, [playing, loop, speed, mobileMode]);

  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt || !cameraPreset) return;
    _targetCamPos.set(...cameraPreset.position);
    _targetLook.set(...cameraPreset.target);
    rt.transitionActive = true;
    rt.requestRender();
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
          Tải lại khung hiệu ứng
        </button>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid={testId}
      data-vfx-id={effect.id}
      style={{ height }}
      className="w-full rounded-md border border-[#1F2937] bg-[#0E131B] overflow-hidden relative cursor-grab active:cursor-grabbing"
    />
  );
}
