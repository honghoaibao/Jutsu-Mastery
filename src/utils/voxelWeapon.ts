import * as THREE from 'three';
import { getWeaponProfile } from './bedrockGeo';

export interface VoxelMeshBuffers {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  solidPixels: number;
  triangleCount: number;
}

function srgbToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Downsamples an RGBA buffer to <= maxDim cleanly using nearest-neighbor/alpha-aware pick
 * so greedy extrusion stays crisp and ultra-fast (< 900 triangles even for 64x64 sprites).
 */
export function downsampleAlphaMask(
  src: Uint8ClampedArray | number[],
  srcW: number,
  srcH: number,
  maxDim = 32
): { width: number; height: number; rgba: Uint8ClampedArray } {
  if (srcW <= maxDim && srcH <= maxDim) {
    return {
      width: srcW,
      height: srcH,
      rgba: src instanceof Uint8ClampedArray ? src : new Uint8ClampedArray(src),
    };
  }
  const scale = Math.max(srcW / maxDim, srcH / maxDim);
  const dstW = Math.max(1, Math.round(srcW / scale));
  const dstH = Math.max(1, Math.round(srcH / scale));
  const rgba = new Uint8ClampedArray(dstW * dstH * 4);

  for (let y = 0; y < dstH; y++) {
    const sy0 = Math.floor((y * srcH) / dstH);
    const sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * srcH) / dstH));
    for (let x = 0; x < dstW; x++) {
      const sx0 = Math.floor((x * srcW) / dstW);
      const sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * srcW) / dstW));

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aMax = 0;
      let count = 0;

      for (let sy = sy0; sy < sy1 && sy < srcH; sy++) {
        for (let sx = sx0; sx < sx1 && sx < srcW; sx++) {
          const i = (sy * srcW + sx) * 4;
          const a = src[i + 3];
          if (a > aMax) aMax = a;
          if (a > 32) {
            rSum += src[i];
            gSum += src[i + 1];
            bSum += src[i + 2];
            count++;
          }
        }
      }

      const o = (y * dstW + x) * 4;
      if (count > 0 && aMax > 32) {
        rgba[o] = Math.round(rSum / count);
        rgba[o + 1] = Math.round(gSum / count);
        rgba[o + 2] = Math.round(bSum / count);
        rgba[o + 3] = 255;
      }
    }
  }

  return { width: dstW, height: dstH, rgba };
}

/**
 * Pure beveled voxel extruder: converts any pixel-art weapon sprite into a solid,
 * thick 3D weapon mesh oriented along Bedrock's weapon plane (X = thickness, Y = height, Z = -u forward).
 * Emits ONLY exposed faces (front/back + stepped bevel edges + outer perimeter),
 * keeping draw calls = 1 and zero alpha-test discard overhead!
 */
export function buildExtrudedVoxelBuffers(
  rgba: Uint8ClampedArray | number[],
  width: number,
  height: number,
  opts: {
    sizeY: number;
    sizeZ: number;
    originY: number;
    originZ: number;
    baseDepth: number;
    bevelDepth: number;
    alphaThreshold?: number;
  }
): VoxelMeshBuffers {
  const alphaThr = opts.alphaThreshold ?? 32;
  const solid = new Uint8Array(width * height);
  let solidPixels = 0;

  for (let i = 0; i < width * height; i++) {
    if (rgba[i * 4 + 3] > alphaThr) {
      solid[i] = 1;
      solidPixels++;
    }
  }

  // Interior pixels surrounded by solid 4-neighbors get extra spine thickness for a beveled blade look
  const halfThick = new Float32Array(width * height);
  const isSolid = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && solid[y * width + x] === 1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (!solid[idx]) continue;
      const n4 =
        (isSolid(x - 1, y) ? 1 : 0) +
        (isSolid(x + 1, y) ? 1 : 0) +
        (isSolid(x, y - 1) ? 1 : 0) +
        (isSolid(x, y + 1) ? 1 : 0);
      const isDeep =
        n4 === 4 &&
        isSolid(x - 1, y - 1) &&
        isSolid(x + 1, y - 1) &&
        isSolid(x - 1, y + 1) &&
        isSolid(x + 1, y + 1);
      const depth =
        opts.baseDepth +
        (isDeep ? opts.bevelDepth : n4 === 4 ? opts.bevelDepth * 0.55 : 0);
      halfThick[idx] = depth * 0.5;
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pushQuad = (
    v0: [number, number, number],
    v1: [number, number, number],
    v2: [number, number, number],
    v3: [number, number, number],
    nx: number,
    ny: number,
    nz: number,
    r: number,
    g: number,
    b: number,
    shade = 1.0
  ) => {
    const base = positions.length / 3;
    positions.push(...v0, ...v1, ...v2, ...v3);
    for (let i = 0; i < 4; i++) {
      normals.push(nx, ny, nz);
      colors.push(r * shade, g * shade, b * shade);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const pixelSizeZ = opts.sizeZ / width;
  const pixelSizeY = opts.sizeY / height;

  // Map PNG (x, y) to weapon card coords matching Bedrock east/west convention:
  // u=0 (left / handle) -> z1 (back), u=W (right / blade tip) -> z0 (front / -Z)
  // y=0 (top of PNG) -> y1 (top), y=H (bottom of PNG) -> y0 (bottom)
  const zBackAt = (x: number) => opts.originZ + opts.sizeZ - x * pixelSizeZ;
  const zFrontAt = (x: number) => opts.originZ + opts.sizeZ - (x + 1) * pixelSizeZ;
  const yTopAt = (y: number) => opts.originY + opts.sizeY - y * pixelSizeY;
  const yBotAt = (y: number) => opts.originY + opts.sizeY - (y + 1) * pixelSizeY;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (!solid[idx]) continue;

      const p = idx * 4;
      const lr = srgbToLinear(rgba[p]);
      const lg = srgbToLinear(rgba[p + 1]);
      const lb = srgbToLinear(rgba[p + 2]);
      const ht = halfThick[idx];

      const z0 = zFrontAt(x); // smaller Z (forward tip direction)
      const z1 = zBackAt(x);  // larger Z (back handle direction)
      const y0 = yBotAt(y);   // bottom
      const y1 = yTopAt(y);   // top

      // +X (east) outer face — CCW outward [+1, 0, 0]
      pushQuad(
        [ht, y0, z1],
        [ht, y0, z0],
        [ht, y1, z0],
        [ht, y1, z1],
        1, 0, 0,
        lr, lg, lb,
        1.0
      );

      // -X (west) outer face — CCW outward [-1, 0, 0]
      pushQuad(
        [-ht, y0, z0],
        [-ht, y0, z1],
        [-ht, y1, z1],
        [-ht, y1, z0],
        -1, 0, 0,
        lr, lg, lb,
        0.96
      );

      // Neighbor thickness checks for perimeter AND stepped bevel shoulders
      const htLeft = x > 0 ? halfThick[y * width + (x - 1)] : 0;   // toward z1 (+Z)
      const htRight = x < width - 1 ? halfThick[y * width + (x + 1)] : 0; // toward z0 (-Z)
      const htUp = y > 0 ? halfThick[(y - 1) * width + x] : 0;     // toward y1 (+Y)
      const htDown = y < height - 1 ? halfThick[(y + 1) * width + x] : 0; // toward y0 (-Y)

      // +Z back edge (neighbor x-1)
      if (ht > htLeft) {
        pushQuad(
          [-ht, y0, z1],
          [ht, y0, z1],
          [ht, y1, z1],
          [-ht, y1, z1],
          0, 0, 1,
          lr, lg, lb,
          0.78
        );
      }

      // -Z front edge (neighbor x+1)
      if (ht > htRight) {
        pushQuad(
          [ht, y0, z0],
          [-ht, y0, z0],
          [-ht, y1, z0],
          [ht, y1, z0],
          0, 0, -1,
          lr, lg, lb,
          0.84
        );
      }

      // +Y top edge (neighbor y-1)
      if (ht > htUp) {
        pushQuad(
          [-ht, y1, z1],
          [ht, y1, z1],
          [ht, y1, z0],
          [-ht, y1, z0],
          0, 1, 0,
          lr, lg, lb,
          1.06
        );
      }

      // -Y bottom edge (neighbor y+1)
      if (ht > htDown) {
        pushQuad(
          [-ht, y0, z0],
          [ht, y0, z0],
          [ht, y0, z1],
          [-ht, y0, z1],
          0, -1, 0,
          lr, lg, lb,
          0.68
        );
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
    solidPixels,
    triangleCount: indices.length / 3,
  };
}

const voxelGeoCache = new Map<string, Promise<THREE.BufferGeometry | null>>();

/**
 * Loads a weapon PNG once, extrudes a beveled 3D voxel BufferGeometry, and caches it globally
 * so repeated switches & dual-wield cloning are 0ms instant!
 */
export function loadVoxelWeaponGeometry(
  textureUrl: string,
  itemId?: string | null
): Promise<THREE.BufferGeometry | null> {
  const key = `${itemId ?? 'default'}::${textureUrl}`;
  const cached = voxelGeoCache.get(key);
  if (cached) return cached;

  const promise = new Promise<THREE.BufferGeometry | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 64;
        canvas.height = img.naturalHeight || 64;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const ds = downsampleAlphaMask(imgData.data, canvas.width, canvas.height, 24);
        const prof = getWeaponProfile(itemId);
        const buf = buildExtrudedVoxelBuffers(ds.rgba, ds.width, ds.height, {
          sizeY: prof.sizeY,
          sizeZ: prof.sizeZ,
          originY: prof.originY,
          originZ: prof.originZ,
          baseDepth: prof.baseDepth,
          bevelDepth: prof.bevelDepth,
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(buf.positions, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(buf.normals, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(buf.colors, 3));
        geo.setIndex(new THREE.BufferAttribute(buf.indices, 1));
        geo.computeBoundingSphere();
        resolve(geo);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = textureUrl;
  });

  voxelGeoCache.set(key, promise);
  return promise;
}
