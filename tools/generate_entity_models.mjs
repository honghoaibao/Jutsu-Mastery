import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const TEX_OUT = path.join(ROOT, 'addon', 'Naruto_RP', 'textures', 'entity');
const GEO_OUT = path.join(ROOT, 'addon', 'Naruto_RP', 'models', 'entity');
fs.mkdirSync(TEX_OUT, { recursive: true });
fs.mkdirSync(GEO_OUT, { recursive: true });

// HD 2x texel density: UV space is 128x128, PNG canvas is 256x256 (2x2 crisp pixel-art per Bedrock unit)
const UV_SIZE = 128;
const SCALE = 2;
const PNG_SIZE = UV_SIZE * SCALE;

// Precompute CRC32 for PNG encoding
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function writeRgbaPng(filePath, w, h, pixels) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    pixels.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

// Color utilities
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}
function shadeHex(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v) => clampByte(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  return `#${f(r).toString(16).padStart(2, '0')}${f(g).toString(16).padStart(2, '0')}${f(b).toString(16).padStart(2, '0')}`;
}
function hash2(x, y, seed = 1) {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function makeCanvas(size = PNG_SIZE) {
  const buf = Buffer.alloc(size * size * 4, 0);
  const px = (x, y, hex, a = 255) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || yi < 0 || xi >= size || yi >= size) return;
    const [r, g, b] = hexToRgb(hex);
    const i = (yi * size + xi) * 4;
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  };
  const rect = (x, y, w, h, hex, a = 255) => {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) px(xx, yy, hex, a);
    }
  };
  // Smooth cel-shaded fill with subtle gradient (zero harsh speckle grain)
  const fillShaded = (x, y, w, h, baseHex, opts = {}) => {
    const { noise = 0.01, seed = 7, topLight = 0.06, botDark = -0.09, edgeDark = 0 } = opts;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        let amt = 0;
        const ny = h > 1 ? dy / (h - 1) : 0.5;
        amt += (1 - ny) * topLight + ny * botDark;
        if (edgeDark && (dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1)) amt += edgeDark;
        if (noise > 0) amt += (hash2(x + dx, y + dy, seed) - 0.5) * noise * 2;
        px(x + dx, y + dy, shadeHex(baseHex, amt));
      }
    }
  };
  // Smooth vertical anime hair strand highlights & shadows
  const paintHair = (x, y, w, h, baseHex, opts = {}) => {
    const { topLight = 0.09, botDark = -0.14, sheenY = 0.28, smooth = false } = opts;
    const hi = shadeHex(baseHex, 0.16);
    const midHi = shadeHex(baseHex, 0.08);
    const lo = shadeHex(baseHex, smooth ? -0.05 : -0.09);
    const sheenRow = Math.round(h * sheenY);
    for (let dy = 0; dy < h; dy++) {
      const ny = h > 1 ? dy / (h - 1) : 0.5;
      for (let dx = 0; dx < w; dx++) {
        let col = shadeHex(baseHex, (1 - ny) * topLight + ny * botDark);
        if (!smooth) {
          const mod = dx % 4;
          if (mod === 0 && dy > 1) col = lo;
          else if (mod === 2 && Math.abs(dy - sheenRow) <= 1 && w >= 6 && h >= 6) col = hi;
          else if (mod === 1 && Math.abs(dy - sheenRow) <= 1 && w >= 6 && h >= 6) col = midHi;
        }
        px(x + dx, y + dy, col);
      }
    }
  };
  // Subtle tailored cloth fold lines
  const paintClothFolds = (x, y, w, h, baseHex, creaseAmt = -0.12) => {
    const hi = shadeHex(baseHex, 0.08);
    const lo = shadeHex(baseHex, creaseAmt);
    for (let dx = 2; dx < w - 2; dx += 5) {
      rect(x + dx, y + 2, 1, Math.max(1, h - 4), lo);
      if (dx + 1 < w - 1) rect(x + dx + 1, y + 2, 1, Math.max(1, h - 4), hi);
    }
  };
  const ditherStripe = (x, y, w, h, hexA, hexB, vertical = false, period = 2) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const idx = vertical ? dx : dy;
        px(x + dx, y + dy, (Math.floor(idx / period) % 2 === 0) ? hexA : hexB);
      }
    }
  };
  let clipRect = null;
  const pxClipped = (x, y, hex, a = 255) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (clipRect) {
      if (xi < clipRect.x || yi < clipRect.y || xi >= clipRect.x + clipRect.w || yi >= clipRect.y + clipRect.h) return;
    }
    px(xi, yi, hex, a);
  };
  const withClip = (r, fn) => {
    const prev = clipRect;
    clipRect = { x: r.x, y: r.y, w: r.w, h: r.h };
    try { fn(r); } finally { clipRect = prev; }
  };
  // Organic curved-strand hair fill with soft arched anime crown sheen (zero rigid barcode stripes!)
  const paintOrganicHair = (x, y, w, h, baseHex, opts = {}) => {
    const { topLight = 0.14, botDark = -0.18, sheenY = 0.30, drift = 1.4, seed = 11, alphaMask = null } = opts;
    for (let dy = 0; dy < h; dy++) {
      const ny = h > 1 ? dy / (h - 1) : 0.5;
      for (let dx = 0; dx < w; dx++) {
        if (alphaMask && !alphaMask(dx, dy, w, h)) continue;
        const nx = w > 1 ? dx / (w - 1) : 0.5;
        const wave = Math.sin(ny * Math.PI * 1.1 + nx * 1.6 + seed * 0.7) * drift;
        const strandCoord = dx + wave;
        const s1 = Math.sin(strandCoord * 0.85 + seed);
        const s2 = Math.sin(strandCoord * 2.1 + ny * 2.4 + seed * 1.3) * 0.35;
        const strand = s1 * 0.65 + s2;
        const crownArc = sheenY + Math.cos((nx - 0.5) * Math.PI) * -0.07;
        const sheenDist = Math.abs(ny - crownArc);
        const sheen = Math.max(0, 1 - sheenDist / 0.17);
        let amt = (1 - ny) * topLight + ny * botDark;
        amt += strand * 0.10;
        amt += sheen * sheen * (0.20 + Math.max(0, s1) * 0.12);
        if (ny > 0.82) amt -= (ny - 0.82) * 0.45;
        pxClipped(x + dx, y + dy, shadeHex(baseHex, amt));
      }
    }
  };
  // Tapered anime hair spike/lock painter on alpha-cutout card face (zero boxy corners!)
  const paintHairSpike = (f, baseHex, shape = 'sweep_left', seed = 1) => {
    withClip(f, (r) => {
      const w = r.w;
      const h = r.h;
      const hi = shadeHex(baseHex, 0.24);
      const lo = shadeHex(baseHex, -0.22);
      const rim = shadeHex(baseHex, -0.32);
      for (let dy = 0; dy < h; dy++) {
        const ny = h > 1 ? dy / (h - 1) : 0; // 0 = top, 1 = bottom
        for (let dx = 0; dx < w; dx++) {
          const nx = w > 1 ? dx / (w - 1) : 0; // 0 = left, 1 = right
          let inside = false;
          let tipDist = 1;
          let ridge = 0.5;
          if (shape === 'kakashi_sweep') {
            // Sweeps from bottom-left base (rooted near headband/crown) arching UP-RIGHT to razor-sharp tip
            // (On ns north face: x=0 is +X viewer's left, x=1 is -X viewer's right = Kakashi's left eye!)
            const t = 1 - ny; // 0 = base (bottom), 1 = tip (top)
            const centerX = 0.26 + Math.pow(t, 1.15) * 0.62 + Math.sin(t * Math.PI) * -0.06;
            const halfW = (1 - Math.pow(t, 1.35)) * 0.34 + 0.01;
            const dist = Math.abs(nx - centerX);
            if (t >= 0 && t <= 0.99 && dist <= halfW) {
              inside = true;
              tipDist = (halfW - dist) / Math.max(0.01, halfW);
              ridge = Math.sin((nx - centerX) * 14 + t * 5 + seed);
            }
          } else if (shape === 'kakashi_sweep_wide') {
            // Fuller dual-tuft crest sweeping cleanly toward -X (viewer's right)
            const t = 1 - ny;
            const c1 = 0.22 + Math.pow(t, 1.1) * 0.68;
            const hw1 = (1 - Math.pow(t, 1.3)) * 0.28 + 0.01;
            const t2 = (t - 0.05) / 0.72;
            const c2 = 0.38 + Math.pow(Math.max(0, t2), 1.15) * 0.42;
            const hw2 = t2 >= 0 && t2 <= 1 ? (1 - Math.pow(t2, 1.35)) * 0.24 : -1;
            const d1 = Math.abs(nx - c1);
            const d2 = Math.abs(nx - c2);
            if (d1 <= hw1 || d2 <= hw2) {
              inside = true;
              tipDist = Math.max(
                d1 <= hw1 ? (hw1 - d1) / Math.max(0.01, hw1) : 0,
                d2 <= hw2 ? (hw2 - d2) / Math.max(0.01, hw2) : 0
              );
              ridge = Math.sin((nx - c1) * 16 + t * 4 + seed);
            }
          } else if (shape === 'kakashi_back') {
            // Side-profile ew card: x=0 is BACK (z1), x=1 is FRONT (z0) — sweeps UP and BACK!
            const t = 1 - ny;
            const c1 = 0.64 - Math.pow(t, 1.15) * 0.56;
            const hw1 = (1 - Math.pow(t, 1.3)) * 0.31 + 0.01;
            const t2 = (t - 0.08) / 0.70;
            const c2 = 0.42 - Math.pow(Math.max(0, t2), 1.2) * 0.38;
            const hw2 = t2 >= 0 && t2 <= 1 ? (1 - Math.pow(t2, 1.4)) * 0.22 : -1;
            const d1 = Math.abs(nx - c1);
            const d2 = Math.abs(nx - c2);
            if (d1 <= hw1 || d2 <= hw2) {
              inside = true;
              tipDist = Math.max(
                d1 <= hw1 ? (hw1 - d1) / Math.max(0.01, hw1) : 0,
                d2 <= hw2 ? (hw2 - d2) / Math.max(0.01, hw2) : 0
              );
              ridge = Math.sin((nx - c1) * 16 + t * 6 + seed);
            }
          } else if (shape === 'kakashi_nape') {
            // Jagged hanging downward wisps at back of neck (ns card)
            const t = ny; // 0 = top (root), 1 = bottom (tips)
            const s1 = Math.abs(nx - (0.20 + t * 0.05)) <= (1 - Math.pow(t, 1.35)) * 0.20;
            const s2 = Math.abs(nx - (0.50 - t * 0.03)) <= (1 - Math.pow(t * 0.92, 1.25)) * 0.23;
            const s3 = Math.abs(nx - (0.80 - t * 0.05)) <= (1 - Math.pow(t * 1.05, 1.35)) * 0.19;
            if (s1 || s2 || s3) {
              inside = true;
              tipDist = 0.65 - t * 0.35;
              ridge = Math.sin(nx * 18 + t * 4 + seed);
            }
          } else if (shape === 'sakura_crown') {
            // Soft rounded cherry-blossom hair dome curve emerging smoothly above red headband
            const dxC = (nx - 0.5) / 0.50;
            const dyC = (ny - 1.0) / 0.92;
            if (dxC * dxC + dyC * dyC <= 1.0) {
              inside = true;
              tipDist = Math.max(0, 1.0 - Math.sqrt(dxC * dxC + dyC * dyC));
              ridge = Math.sin((nx - 0.5) * 14 + ny * 3 + seed);
            }
          } else if (shape === 'sakura_lock') {
            // Graceful chin-length kunoichi cheek lock tapering softly & curling slightly forward/inward at tip!
            // (ew card: x=1 is FRONT z0, x=0 is BACK z1)
            const t = ny; // 0 = top (temple), 1 = bottom (chin tip)
            const centerX = 0.64 - Math.sin(t * Math.PI * 0.85) * 0.10 + Math.pow(t, 2.2) * 0.16;
            const halfW = (1 - Math.pow(t, 1.6)) * 0.30 + (t < 0.2 ? 0.06 : 0);
            const dist = Math.abs(nx - centerX);
            if (t >= 0 && t <= 0.97 && dist <= halfW) {
              inside = true;
              tipDist = (halfW - dist) / Math.max(0.01, halfW);
              ridge = Math.sin((nx - centerX) * 16 + t * 5 + seed);
            }
          } else if (shape === 'sakura_back') {
            // Soft bouncy layered bob curl with gentle outward-tapered lower points (3 soft petals)
            const t = ny;
            const p1 = Math.abs(nx - (0.18 - t * 0.06)) <= (1 - Math.pow(t * 0.96, 1.55)) * 0.22;
            const p2 = Math.abs(nx - (0.50 + Math.sin(t * 2.5) * 0.02)) <= (1 - Math.pow(t * 0.90, 1.45)) * 0.26;
            const p3 = Math.abs(nx - (0.82 + t * 0.06)) <= (1 - Math.pow(t * 0.96, 1.55)) * 0.22;
            if (p1 || p2 || p3) {
              inside = true;
              tipDist = 0.68 - t * 0.35;
              ridge = Math.sin(nx * 14 + ny * 3 + seed);
            }
          }
          if (!inside) continue;
          let col = baseHex;
          const sheenBand = shape.startsWith('sakura')
            ? Math.max(0, 1 - Math.abs(ny - 0.36) / 0.20)
            : Math.max(0, 1 - Math.abs(ny - 0.44) / 0.22);
          let amt = (1 - ny) * 0.14 - ny * 0.12 + ridge * 0.09 + sheenBand * 0.16;
          if (tipDist < 0.20) col = rim;
          else if (amt > 0.16) col = hi;
          else if (amt < -0.14) col = lo;
          else col = shadeHex(baseHex, amt);
          pxClipped(r.x + dx, r.y + dy, col);
        }
      }
    });
  };
  return { buf, px, pxClipped, withClip, rect, fillShaded, paintHair, paintOrganicHair, paintHairSpike, paintClothFolds, ditherStripe };
}

// Compute exact Minecraft Box-UV rectangles in UV_SIZE units
function boxRects(u, v, w, h, d) {
  return {
    up: { u: u + d, v, w, h: d },
    down: { u: u + d + w, v, w, h: d },
    east: { u, v: v + d, w: d, h },
    north: { u: u + d, v: v + d, w, h },
    west: { u: u + d + w, v: v + d, w: d, h },
    south: { u: u + 2 * d + w, v: v + d, w, h },
  };
}

// Non-overlapping Box-UV packer inside UV_SIZE x UV_SIZE (reserves classic 0..64, 0..64 humanoid zone)
class UVPacker {
  constructor() {
    this.used = [{ x: 0, y: 0, w: 64, h: 64 }]; // classic humanoid body zone
  }
  overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  alloc(boxW, boxH, boxD) {
    const bw = 2 * boxD + 2 * boxW;
    const bh = boxD + boxH;
    // Scan cleanly for free spot
    for (let y = 0; y <= UV_SIZE - bh; y++) {
      for (let x = 0; x <= UV_SIZE - bw; x++) {
        const cand = { x, y, w: bw + 1, h: bh + 1 };
        let ok = true;
        for (const r of this.used) {
          if (this.overlaps(cand, r)) {
            ok = false;
            x = r.x + r.w - 1;
            break;
          }
        }
        if (ok) {
          this.used.push({ x, y, w: Math.min(bw + 1, UV_SIZE - x), h: Math.min(bh + 1, UV_SIZE - y) });
          return [x, y];
        }
      }
    }
    throw new Error(`UVPacker overflow for box ${boxW}x${boxH}x${boxD} (footprint ${bw}x${bh})`);
  }
  allocRect(rw, rh) {
    for (let y = 0; y <= UV_SIZE - rh; y++) {
      for (let x = 0; x <= UV_SIZE - rw; x++) {
        const cand = { x, y, w: rw + 1, h: rh + 1 };
        let ok = true;
        for (const r of this.used) {
          if (this.overlaps(cand, r)) {
            ok = false;
            x = r.x + r.w - 1;
            break;
          }
        }
        if (ok) {
          this.used.push({ x, y, w: Math.min(rw + 1, UV_SIZE - x), h: Math.min(rh + 1, UV_SIZE - y) });
          return [x, y];
        }
      }
    }
    throw new Error(`UVPacker overflow for rect ${rw}x${rh}`);
  }
}

// Helper to build a character cleanly (geometry + HD 256x256 texture in lockstep)
function createEntityBuilder(id, geoIdentifier) {
  const c = makeCanvas(PNG_SIZE);
  const packer = new UVPacker();
  const bones = new Map();

  const ensureBone = (name, pivot, parent) => {
    if (!bones.has(name)) {
      bones.set(name, { name, ...(parent ? { parent } : {}), pivot, cubes: [] });
    }
    return bones.get(name);
  };

  // Standard animation-compatible humanoid skeleton (exact match to naruto_player.animation.json)
  ensureBone('waist', [0, 12, 0]);
  ensureBone('body', [0, 24, 0], 'waist');
  ensureBone('head', [0, 24, 0], 'body');
  ensureBone('rightArm', [-5, 22, 0], 'body');
  ensureBone('leftArm', [5, 22, 0], 'body');
  ensureBone('rightLeg', [-1.9, 12, 0]);
  ensureBone('leftLeg', [1.9, 12, 0]);

  const paintBox = (uv, w, h, d, baseHex, opts = {}, customPainter = null) => {
    const rects = boxRects(uv[0], uv[1], w, h, d);
    const faceShade = {
      up: opts.upShade ?? 0.08,
      north: opts.northShade ?? 0.03,
      east: opts.sideShade ?? -0.04,
      west: opts.sideShade ?? -0.06,
      south: opts.backShade ?? -0.07,
      down: opts.downShade ?? -0.18,
    };
    const faceCanvas = {};
    for (const [face, r] of Object.entries(rects)) {
      const sx = r.u * SCALE;
      const sy = r.v * SCALE;
      const sw = r.w * SCALE;
      const sh = r.h * SCALE;
      const col = shadeHex(baseHex, faceShade[face]);
      if (opts.isHair) {
        c.paintHair(sx, sy, sw, sh, col, { topLight: opts.topLight ?? 0.09, botDark: opts.botDark ?? -0.12, smooth: Boolean(opts.smoothHair) });
      } else {
        c.fillShaded(sx, sy, sw, sh, col, {
          noise: opts.noise ?? 0.008,
          seed: opts.seed ?? (uv[0] * 13 + uv[1] * 7),
          topLight: opts.topLight ?? 0.05,
          botDark: opts.botDark ?? -0.08,
          edgeDark: opts.edgeDark ?? 0,
        });
      }
      faceCanvas[face] = { x: sx, y: sy, w: sw, h: sh };
    }
    if (customPainter) customPainter(c, faceCanvas);
  };

  // Add a sculpted box with automatic non-overlapping integer UV packing
  const addBox = (boneName, origin, size, opts = {}, customPainter = null) => {
    const bone = bones.get(boneName);
    if (!bone) throw new Error(`Unknown bone: ${boneName}`);
    const uvW = Math.max(1, Math.round(size[0]));
    const uvH = Math.max(1, Math.round(size[1]));
    const uvD = Math.max(1, Math.round(size[2]));
    const uv = opts.uv ?? packer.alloc(uvW, uvH, uvD);
    // Emit exact Bedrock 1.12.0 per-face UVs whenever exactSize is fractional so Box-UV never shifts into transparent/neighbor pixels!
    const cubeUv = opts.exactSize
      ? (() => {
          const r = boxRects(uv[0], uv[1], uvW, uvH, uvD);
          return {
            north: { uv: [r.north.u, r.north.v], uv_size: [r.north.w, r.north.h] },
            south: { uv: [r.south.u, r.south.v], uv_size: [r.south.w, r.south.h] },
            east: { uv: [r.east.u, r.east.v], uv_size: [r.east.w, r.east.h] },
            west: { uv: [r.west.u, r.west.v], uv_size: [r.west.w, r.west.h] },
            up: { uv: [r.up.u, r.up.v], uv_size: [r.up.w, r.up.h] },
            down: { uv: [r.down.u, r.down.v], uv_size: [r.down.w, r.down.h] },
          };
        })()
      : uv;
    const cube = {
      origin,
      size: opts.exactSize ?? [uvW, uvH, uvD],
      uv: cubeUv,
      ...(opts.inflate !== undefined ? { inflate: opts.inflate } : {}),
      ...(opts.pivot ? { pivot: opts.pivot } : {}),
      ...(opts.rotation ? { rotation: opts.rotation } : {}),
    };
    bone.cubes.push(cube);
    if (opts.color) {
      paintBox(uv, uvW, uvH, uvD, opts.color, opts, customPainter);
    }
    return { uv, rects: boxRects(uv[0], uv[1], uvW, uvH, uvD) };
  };

  // Standard Minecraft outer `hat` layer at [32, 0] (transparent outside painted locks -> zero z-fighting!)
  const addHatLayer = (inflate = 0.45, painter = null) => {
    const bone = bones.get('head');
    const uv = [32, 0];
    const rects = boxRects(uv[0], uv[1], 8, 8, 8);
    bone.cubes.push({
      origin: [-4, 24, -4],
      size: [8, 8, 8],
      inflate,
      uv,
    });
    const faceCanvas = {};
    for (const [face, r] of Object.entries(rects)) {
      faceCanvas[face] = { x: r.u * SCALE, y: r.v * SCALE, w: r.w * SCALE, h: r.h * SCALE };
    }
    if (painter) painter(c, faceCanvas);
  };

  // Thin watertight Per-Face UV alpha-cutout slab (thickness 0.08 avoids RenderDragon z-fighting & culling)
  const addAlphaCard = (boneName, origin, plane, w, h, opts = {}, painter = null) => {
    const bone = bones.get(boneName);
    if (!bone) throw new Error(`Unknown bone: ${boneName}`);
    const uvW = Math.max(4, Math.ceil(w * 2));
    const uvH = Math.max(4, Math.ceil(h * 2));
    const [u, v] = packer.allocRect(uvW, uvH);
    const faceRect = { x: u * SCALE, y: v * SCALE, w: uvW * SCALE, h: uvH * SCALE };
    const uvObj =
      plane === 'ew'
        ? {
            east: { uv: [u, v], uv_size: [uvW, uvH] },
            west: { uv: [u, v], uv_size: [uvW, uvH] },
          }
        : {
            north: { uv: [u, v], uv_size: [uvW, uvH] },
            south: { uv: [u, v], uv_size: [uvW, uvH] },
          };
    const CARD_T = 0.08;
    const slabOrigin =
      plane === 'ew'
        ? [+(origin[0] - CARD_T / 2).toFixed(4), origin[1], origin[2]]
        : [origin[0], origin[1], +(origin[2] - CARD_T / 2).toFixed(4)];
    const size = plane === 'ew' ? [CARD_T, h, w] : [w, h, CARD_T];
    bone.cubes.push({
      origin: slabOrigin,
      size,
      uv: uvObj,
      ...(opts.pivot ? { pivot: opts.pivot } : {}),
      ...(opts.rotation ? { rotation: opts.rotation } : {}),
    });
    if (painter) painter(c, faceRect);
  };

  // Standard 6 humanoid core cubes placed at classic Minecraft UVs (0..64, 0..64)
  const addBaseHumanoid = (pal) => {
    addBox('head', [-4, 24, -4], [8, 8, 8], { uv: [0, 0], color: pal.skin, noise: 0, topLight: 0.03, botDark: -0.05 }, (cv, f) => {
      const h = pal.hair;
      const hDark = shadeHex(h, -0.18);
      // Soft chin & cheek-edge shading for smooth 3D anime face feel
      cv.rect(f.north.x, f.north.y + 15, f.north.w, 1, shadeHex(pal.skin, -0.08));
      cv.rect(f.north.x, f.north.y + 14, 1, 2, shadeHex(pal.skin, -0.06));
      cv.rect(f.north.x + 15, f.north.y + 14, 1, 2, shadeHex(pal.skin, -0.06));

      // Smooth anime hair base on crown, back, and sides
      if (!pal.noBaseHair) {
        cv.paintHair(f.up.x, f.up.y, f.up.w, f.up.h, shadeHex(h, 0.06), { topLight: 0.08, botDark: -0.06, sheenY: 0.35 });
        const backDrop = pal.backHairDrop ?? f.south.h - (pal.backHairShort ? 4 : 1);
        cv.paintHair(f.south.x, f.south.y, f.south.w, backDrop, h, { sheenY: 0.28 });
        for (const side of [f.east, f.west]) {
          const drop = pal.sideHairDrop ?? 9;
          cv.paintHair(side.x, side.y, side.w, drop, h, { sheenY: 0.3 });
          if (drop > 2) cv.rect(side.x, side.y + drop - 1, side.w, 1, hDark);
          if (!pal.hideEars) {
            const ex = side === f.east ? side.x + 6 : side.x + 8;
            cv.rect(ex, side.y + 9, 2, 3, shadeHex(pal.skin, -0.1));
            cv.px(ex + (side === f.east ? 1 : 0), side.y + 10, shadeHex(pal.skin, -0.18));
          }
        }
      }
      if (pal.drawBangs !== false) {
        cv.paintHair(f.north.x, f.north.y, f.north.w, 4, h, { sheenY: 0.45 });
        cv.rect(f.north.x + 2, f.north.y + 4, 2, 1, h);
        cv.rect(f.north.x + 12, f.north.y + 4, 2, 1, h);
        cv.rect(f.north.x, f.north.y + 4, 1, 3, hDark);
        cv.rect(f.north.x + 15, f.north.y + 4, 1, 3, hDark);
      }

      const fx = f.north.x;
      const fy = f.north.y;
      const eyeY = pal.eyeY ?? 8;
      const browHex = pal.brow ?? shadeHex(h, -0.32);
      const sclera = pal.sclera ?? '#F8FAFC';
      const iris = pal.iris ?? '#1E293B';
      const irisTop = shadeHex(iris, -0.25);
      const irisBot = shadeHex(iris, 0.22);
      const pupil = pal.pupil ?? '#0F172A';

      // Soft cheek blush
      if (pal.blush) {
        cv.rect(fx + 2, fy + eyeY + 4, 2, 1, '#F2AEAE');
        cv.rect(fx + 12, fy + eyeY + 4, 2, 1, '#F2AEAE');
      }

      // Eyebrows
      if (pal.drawBrows !== false) {
        if (!pal.skipLeftEye) cv.rect(fx + 2, fy + eyeY - 2, 4, 1, browHex);
        if (!pal.skipRightEye) cv.rect(fx + 10, fy + eyeY - 2, 4, 1, browHex);
      }

      const drawEye = (ex, skip = false, isViewerLeft = true) => {
        if (skip) return;
        const style = pal.eyeStyle ?? 'anime';
        if (style === 'closed_smile') {
          // Warm happy closed arc eyes (iconic Teuchi!)
          cv.px(ex, fy + eyeY + 1, '#374151');
          cv.rect(ex + 1, fy + eyeY, 2, 1, '#1F2937');
          cv.px(ex + 3, fy + eyeY + 1, '#374151');
          return;
        }
        if (style === 'narrow_stern') {
          // Sharp stern eyes (Ibiki)
          cv.rect(ex, fy + eyeY, 4, 1, '#0F172A');
          cv.rect(ex, fy + eyeY + 1, 4, 1, sclera);
          const ix = isViewerLeft ? ex + 1 : ex + 1;
          cv.rect(ix, fy + eyeY + 1, 2, 1, iris);
          cv.px(ix + (isViewerLeft ? 1 : 0), fy + eyeY + 1, pupil);
          cv.rect(ex, fy + eyeY + 2, 4, 1, shadeHex(pal.skin, -0.16));
          return;
        }
        if (style === 'relaxed') {
          // Cool relaxed half-lidded eye (Kakashi)
          cv.rect(ex, fy + eyeY, 4, 1, '#0F172A');
          cv.rect(ex, fy + eyeY + 1, 4, 1, sclera);
          const ix = isViewerLeft ? ex + 2 : ex;
          cv.rect(ix, fy + eyeY + 1, 2, 1, irisTop);
          cv.rect(ex, fy + eyeY + 2, 4, 1, sclera);
          cv.rect(ix, fy + eyeY + 2, 2, 1, irisBot);
          cv.px(ix, fy + eyeY + 1, '#FFFFFF');
          cv.rect(ex, fy + eyeY + 3, 4, 1, shadeHex(pal.skin, -0.1));
          return;
        }
        // Classic smooth anime eye with gradient iris & specular catchlight
        const eH = pal.eyeHeight ?? 3;
        cv.rect(ex, fy + eyeY, 4, 1, '#1A1E29');
        cv.rect(ex, fy + eyeY + 1, 4, eH - 1, sclera);
        const ix = isViewerLeft ? ex + 2 : ex;
        cv.rect(ix, fy + eyeY + 1, 2, 1, irisTop);
        if (eH >= 3) {
          cv.rect(ix, fy + eyeY + 2, 2, 1, irisBot);
          cv.px(ix + 1, fy + eyeY + 2, pupil);
        } else {
          cv.px(ix + 1, fy + eyeY + 1, pupil);
        }
        cv.px(ix, fy + eyeY + 1, '#FFFFFF');
        cv.rect(ex, fy + eyeY + eH, 4, 1, shadeHex(pal.skin, -0.09));
      };
      drawEye(fx + 2, pal.skipLeftEye, true);
      drawEye(fx + 10, pal.skipRightEye, false);

      // Subtle nose shadow
      cv.px(fx + 7, fy + 11, shadeHex(pal.skin, -0.11));

      // Smooth subtle mouth
      if (pal.mouth !== null) {
        const mCol = pal.mouth ?? '#B57063';
        cv.rect(fx + 7, fy + 13, 2, 1, mCol);
        cv.px(fx + 6, fy + 13, shadeHex(mCol, 0.25));
        cv.px(fx + 9, fy + 13, shadeHex(mCol, 0.25));
      }

      if (pal.onHead) pal.onHead(cv, f);
    });

    addBox('body', [-4, 12, -2], [8, 12, 4], { uv: [16, 16], color: pal.torso, noise: 0.006 }, (cv, f) => {
      cv.paintClothFolds(f.north.x, f.north.y, f.north.w, f.north.h, pal.torso, -0.09);
      cv.paintClothFolds(f.south.x, f.south.y, f.south.w, f.south.h, shadeHex(pal.torso, -0.07), -0.1);
      if (pal.belt) {
        for (const face of [f.north, f.south, f.east, f.west]) {
          cv.fillShaded(face.x, face.y + 18, face.w, 4, pal.belt, { noise: 0, topLight: 0.1, botDark: -0.14 });
          cv.rect(face.x, face.y + 18, face.w, 1, shadeHex(pal.belt, 0.18));
        }
        if (pal.buckle !== null) {
          cv.rect(f.north.x + 6, f.north.y + 18, 4, 4, pal.buckle ?? '#94A3B8');
          cv.rect(f.north.x + 7, f.north.y + 19, 2, 2, shadeHex(pal.belt, -0.22));
        }
      }
      if (pal.onBody) pal.onBody(cv, f);
    });

    const paintArm = (cv, f, isRight) => {
      const skinHand = pal.hand ?? pal.skin;
      const handH = pal.handH ?? 6;
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.fillShaded(face.x, face.y + f.north.h - handH, face.w, handH, skinHand, { noise: 0, topLight: 0.04, botDark: -0.08 });
        if (pal.cuff) {
          cv.rect(face.x, face.y + f.north.h - handH - 2, face.w, 2, pal.cuff);
        }
      }
      cv.fillShaded(f.down.x, f.down.y, f.down.w, f.down.h, shadeHex(skinHand, -0.12), { noise: 0 });
      if (pal.nailColor) {
        // Subtle nail polish tip on bottom front edge
        cv.rect(f.north.x + 1, f.north.y + f.north.h - 2, 2, 1, pal.nailColor);
        cv.rect(f.north.x + 5, f.north.y + f.north.h - 2, 2, 1, pal.nailColor);
      }
      if (pal.onArm) pal.onArm(cv, f, isRight);
    };
    addBox('rightArm', [-8, 12, -2], [4, 12, 4], { uv: [40, 16], color: pal.sleeve, noise: 0.006 }, (cv, f) => paintArm(cv, f, true));
    addBox('leftArm', [4, 12, -2], [4, 12, 4], { uv: [32, 48], color: pal.sleeve, noise: 0.006 }, (cv, f) => paintArm(cv, f, false));

    const paintLeg = (cv, f, isRight) => {
      const bootH = pal.bootH ?? 6;
      const bootColor = pal.boots;
      const skinFoot = pal.sandalSkin ?? pal.skin;
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.fillShaded(face.x, face.y + f.north.h - bootH, face.w, bootH, bootColor, { noise: 0, topLight: 0.08, botDark: -0.12 });
        if (!pal.closedBoots) {
          cv.rect(face.x + 1, face.y + f.north.h - 2, face.w - 2, 2, skinFoot);
          cv.rect(face.x + 3, face.y + f.north.h - 2, 2, 1, bootColor); // sandal thong strap
          if (pal.nailColor && face === f.north) {
            cv.px(face.x + 1, face.y + f.north.h - 1, pal.nailColor);
            cv.px(face.x + 6, face.y + f.north.h - 1, pal.nailColor);
          }
        }
        if (pal.legWrap) {
          cv.ditherStripe(face.x, face.y + f.north.h - bootH - 4, face.w, 4, pal.legWrap, shadeHex(pal.legWrap, -0.12), false, 1);
        }
      }
      cv.fillShaded(f.down.x, f.down.y, f.down.w, f.down.h, '#0D111A', { noise: 0 });
      if (pal.onLeg) pal.onLeg(cv, f, isRight);
    };
    addBox('rightLeg', [-3.9, 0, -2], [4, 12, 4], { uv: [0, 16], color: pal.pants, noise: 0.006 }, (cv, f) => paintLeg(cv, f, true));
    addBox('leftLeg', [-0.1, 0, -2], [4, 12, 4], { uv: [16, 48], color: pal.pants, noise: 0.006 }, (cv, f) => paintLeg(cv, f, false));
  };

  // Clean brushed-silver Konoha forehead protector (crisp Leaf spiral, zero blotchy checkerboard!)
  const drawKonohaBand = (cv, rect, clothHex, plateHex = '#DCE4EE', yOff = 0, heightPx = 4, plateInset = 3) => {
    cv.fillShaded(rect.x, rect.y + yOff, rect.w, heightPx, clothHex, { noise: 0, topLight: 0.08, botDark: -0.1 });
    const px = rect.x + plateInset;
    const py = rect.y + yOff;
    const pw = rect.w - plateInset * 2;
    cv.fillShaded(px, py, pw, heightPx, plateHex, { noise: 0, topLight: 0.16, botDark: -0.14, edgeDark: -0.12 });
    // Subtle clean top specular sheen line
    cv.rect(px + 1, py, Math.max(2, pw - 2), 1, '#F1F5F9');
    // Subtle corner rivets only on taller plates so small bands stay clean & crisp
    if (heightPx >= 4) {
      cv.px(px + 1, py + 1, '#64748B');
      cv.px(px + pw - 2, py + 1, '#64748B');
      cv.px(px + 1, py + heightPx - 2, '#64748B');
      cv.px(px + pw - 2, py + heightPx - 2, '#64748B');
    }
    // Minimal crisp Konoha Leaf spiral with breathing room around it
    const cx = Math.floor(px + pw / 2);
    const cy = Math.floor(py + heightPx / 2);
    cv.px(cx, cy - 1, '#334155');
    cv.px(cx - 1, cy, '#334155');
    cv.px(cx + 1, cy, '#334155');
    if (heightPx >= 4) cv.px(cx, cy + 1, '#334155');
  };

  const finish = (bounds = { w: 2.5, h: 3.2, offY: 1.4 }) => {
    const geo = {
      format_version: '1.12.0',
      'minecraft:geometry': [
        {
          description: {
            identifier: geoIdentifier,
            texture_width: UV_SIZE,
            texture_height: UV_SIZE,
            visible_bounds_width: bounds.w,
            visible_bounds_height: bounds.h,
            visible_bounds_offset: [0, bounds.offY, 0],
          },
          bones: Array.from(bones.values()),
        },
      ],
    };
    const geoPath = path.join(GEO_OUT, `${id}.geo.json`);
    const texPath = path.join(TEX_OUT, `${id}.png`);
    fs.writeFileSync(geoPath, JSON.stringify(geo, null, 2) + '\n', 'utf8');
    writeRgbaPng(texPath, PNG_SIZE, PNG_SIZE, c.buf);
    const cubeCount = Array.from(bones.values()).reduce((s, b) => s + b.cubes.length, 0);
    console.log(`Built ${id}: ${bones.size} bones, ${cubeCount} cubes -> ${path.relative(ROOT, geoPath)} + ${PNG_SIZE}x${PNG_SIZE} PNG`);
  };

  return { c, addBox, addHatLayer, addAlphaCard, addBaseHumanoid, drawKonohaBand, finish };
}

// =========================================================================
// 1. HOKAGE TSUNADE (npc_hokage) — Canon Shippuden Fifth Hokage
// =========================================================================
{
  const b = createEntityBuilder('npc_hokage', 'geometry.naruto_npc_hokage');
  b.addBaseHumanoid({
    skin: '#F7D2B4',
    hair: '#F4CE52',
    iris: '#9C6226',
    pupil: '#451A03',
    mouth: '#C85D6E', // signature rosy lip gloss
    blush: true,
    eyeY: 8,
    eyeHeight: 3,
    brow: '#B88922',
    torso: '#A7B1C0', // canon light grey-lavender kimono blouse
    sleeve: '#2E6F4E', // sage/forest green haori 3/4 sleeves
    hand: '#F7D2B4',
    handH: 8, // exposed graceful forearms below 3/4 sleeves
    cuff: '#1B4332',
    nailColor: '#E11D48', // canon bright red nail polish on hands & toes
    pants: '#344052', // canon dark blue-slate straight trousers
    boots: '#1A2232', // dark blue-black open-toed low-heel sandals
    bootH: 5,
    belt: '#2E3A4C', // dark blue-grey obi sash
    buckle: null, // traditional tied obi (no belt buckle!)
    sideHairDrop: 12,
    backHairDrop: 14,
    hideEars: true,
    onHead(cv, f) {
      // Soft top blonde hairline + gracefully parted diagonal curtain bangs framing Byakugo forehead seal
      cv.fillShaded(f.north.x + 5, f.north.y + 1, 6, 6, '#F7D2B4', { noise: 0, topLight: 0.03, botDark: -0.04 });
      cv.paintHair(f.north.x, f.north.y, f.north.w, 1, '#F4CE52', { smooth: true });
      cv.paintHair(f.north.x, f.north.y + 1, 5, 4, '#F4CE52', { sheenY: 0.45 });
      cv.paintHair(f.north.x + 11, f.north.y + 1, 5, 4, '#F4CE52', { sheenY: 0.45 });
      // Tapered curving outer curtain strands sweeping smoothly past temples
      cv.rect(f.north.x + 4, f.north.y + 1, 2, 1, '#F4CE52');
      cv.rect(f.north.x + 10, f.north.y + 1, 2, 1, '#F4CE52');
      cv.rect(f.north.x + 5, f.north.y + 2, 1, 1, '#E9C144');
      cv.rect(f.north.x + 10, f.north.y + 2, 1, 1, '#E9C144');
      cv.rect(f.north.x, f.north.y + 5, 3, 2, '#E9C144');
      cv.rect(f.north.x + 13, f.north.y + 5, 3, 2, '#E9C144');
      cv.rect(f.north.x + 3, f.north.y + 5, 1, 1, '#E2B638');
      cv.rect(f.north.x + 12, f.north.y + 5, 1, 1, '#E2B638');
      cv.rect(f.north.x, f.north.y + 7, 1, 3, '#DFB53A');
      cv.rect(f.north.x + 15, f.north.y + 7, 1, 3, '#DFB53A');
      // Sharp iconic violet diamond Byakugo no In seal centered on forehead
      cv.px(f.north.x + 7, f.north.y + 3, '#A78BFA');
      cv.px(f.north.x + 8, f.north.y + 3, '#A78BFA');
      cv.rect(f.north.x + 6, f.north.y + 4, 4, 1, '#6D28D9');
      cv.px(f.north.x + 7, f.north.y + 4, '#7C3AED');
      cv.px(f.north.x + 7, f.north.y + 5, '#4C1D95');
      cv.px(f.north.x + 8, f.north.y + 5, '#5B21B6');
    },
    onBody(cv, f) {
      // Clean kimono V-neck wrap revealing upper neckline & Hashirama's emerald crystal necklace!
      cv.rect(f.north.x + 5, f.north.y, 6, 3, '#F7D2B4');
      cv.rect(f.north.x + 6, f.north.y + 3, 4, 2, '#EBC09D');
      // Dark blue-grey kimono wrap lapel lines crossing diagonally
      cv.rect(f.north.x + 3, f.north.y, 2, 12, '#7D889A');
      cv.rect(f.north.x + 11, f.north.y, 2, 12, '#7D889A');
      cv.rect(f.north.x + 4, f.north.y + 3, 2, 3, '#6C788B');
      cv.rect(f.north.x + 10, f.north.y + 3, 2, 3, '#6C788B');
      // First Hokage's iconic teal-emerald crystal necklace!
      cv.px(f.north.x + 5, f.north.y, '#1F2937');
      cv.px(f.north.x + 10, f.north.y, '#1F2937');
      cv.px(f.north.x + 6, f.north.y + 1, '#1F2937');
      cv.px(f.north.x + 9, f.north.y + 1, '#1F2937');
      cv.rect(f.north.x + 7, f.north.y + 2, 2, 3, '#10B981');
      cv.px(f.north.x + 7, f.north.y + 2, '#6EE7B7');
      cv.px(f.north.x + 8, f.north.y + 4, '#047857');
      // Wide traditional dark obi waist wrap with subtle sash folds
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.fillShaded(face.x, face.y + 14, face.w, 8, '#2E3A4C', { noise: 0, topLight: 0.08, botDark: -0.14 });
        cv.rect(face.x, face.y + 15, face.w, 1, '#475569');
        cv.rect(face.x, face.y + 19, face.w, 1, '#1E293B');
      }
      // Subtle knot bow accent at back of obi
      cv.rect(f.south.x + 5, f.south.y + 15, 6, 4, '#3B4A61');
      cv.rect(f.south.x + 7, f.south.y + 16, 2, 2, '#1E293B');
    },
    onArm(cv, f) {
      // Wide sage-green haori sleeve cuff band
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.rect(face.x, face.y + 12, face.w, 2, '#1B4332');
        cv.rect(face.x, face.y + 11, face.w, 1, '#40916C');
      }
    },
  });

  // Soft rounded crown sheen (NO overhanging flat square lid!) + delicate flush cheek-framing bangs connecting cleanly to crown
  b.addBox('head', [-3.65, 31.85, -3.65], [7, 1, 7], { exactSize: [7.3, 0.55, 7.3], color: '#F6D665', isHair: true, smoothHair: true });
  b.addBox('head', [-4.22, 23.6, -3.95], [1, 8, 2], { exactSize: [0.7, 8.0, 1.45], color: '#F5CE4E', isHair: true, smoothHair: true, pivot: [-3.9, 31.4, -3.2], rotation: [0, 0, 2] });
  b.addBox('head', [3.52, 23.6, -3.95], [1, 8, 2], { exactSize: [0.7, 8.0, 1.45], color: '#F5CE4E', isHair: true, smoothHair: true, pivot: [3.9, 31.4, -3.2], rotation: [0, 0, -2] });
  // Smooth nape hair sheet gathering gracefully toward the twin low ponytails
  b.addBox('head', [-3.9, 24.4, 3.35], [8, 6, 1], { exactSize: [7.8, 5.8, 0.85], color: '#ECC241', isHair: true, smoothHair: true });
  // Canon TWO continuous straight low ponytails with violet ties — shifted cleanly OUTWARD so the entire 賭 kanji stays 100% unobstructed!
  for (const sign of [-1, 1]) {
    const tieX = sign < 0 ? -4.7 : 3.0;
    const tailX = sign < 0 ? -4.85 : 2.95;
    b.addBox('head', [tieX, 24.6, 3.6], [2, 2, 1], { exactSize: [1.7, 1.4, 1.25], color: '#4C1D95', noise: 0 });
    b.addBox('head', [tailX, 13.8, 3.9], [2, 11, 1], { exactSize: [1.9, 11.2, 1.2], color: '#F4CE52', isHair: true, smoothHair: true, pivot: [sign * 3.85, 25.0, 4.4], rotation: [4.5, 0, sign * 4] }, (cv, f) => {
      // Soft tapered tip shadow on bottom 3 rows
      cv.rect(f.south.x, f.south.y + f.south.h - 3, f.south.w, 3, '#DCAC30');
      cv.rect(f.north.x, f.north.y + f.north.h - 3, f.north.w, 3, '#DCAC30');
    });
  }

  // Open Sage-Green Fifth Hokage Haori Cloak (sleeker drape so ponytails stay 100% clear behind it!)
  b.addBox('body', [-4.6, 23, 1.9], [9, 3, 1], { exactSize: [9.2, 2.6, 1], color: '#24583D', pivot: [0, 23.2, 2.4], rotation: [-10, 0, 0] }, (cv, f) => {
    cv.rect(f.north.x, f.north.y, f.north.w, 1, '#40916C');
  });
  b.addBox('body', [-4.6, 23, -2], [1, 3, 4], { exactSize: [1, 2.5, 4.4], color: '#24583D', pivot: [-4.1, 23.2, 0.2], rotation: [0, 0, -8] });
  b.addBox('body', [3.6, 23, -2], [1, 3, 4], { exactSize: [1, 2.5, 4.4], color: '#24583D', pivot: [4.1, 23.2, 0.2], rotation: [0, 0, 8] });
  // Tapered open front haori panels (smooth sage green, zero chunky white stripe!)
  b.addBox('body', [-4.3, 8.5, -2.45], [3, 15, 1], { exactSize: [2.7, 15.2, 0.9], color: '#2E6F4E', pivot: [-3, 23.8, -2], rotation: [-3, 0, 1] }, (cv, f) => {
    cv.paintClothFolds(f.north.x, f.north.y, f.north.w, f.north.h, '#2E6F4E', -0.1);
    cv.rect(f.north.x + f.north.w - 1, f.north.y, 1, f.north.h, '#1B4332');
  });
  b.addBox('body', [1.6, 8.5, -2.45], [3, 15, 1], { exactSize: [2.7, 15.2, 0.9], color: '#2E6F4E', pivot: [3, 23.8, -2], rotation: [-3, 0, -1] }, (cv, f) => {
    cv.paintClothFolds(f.north.x, f.north.y, f.north.w, f.north.h, '#2E6F4E', -0.1);
    cv.rect(f.north.x, f.north.y, 1, f.north.h, '#1B4332');
  });
  // Iconic back haori panel with clean black circular crest + sharp white 賭 (gamble) kanji!
  b.addBox('body', [-4.8, 4.5, 2.1], [10, 19, 1], { exactSize: [9.6, 19, 0.9], color: '#2E6F4E', pivot: [0, 23.5, 2.4], rotation: [3, 0, 0] }, (cv, f) => {
    cv.paintClothFolds(f.south.x, f.south.y, f.south.w, f.south.h, '#2E6F4E', -0.09);
    const cx = f.south.x + Math.floor(f.south.w / 2);
    const cy = f.south.y + 17;
    // Crisp dark rounded-circle emblem with subtle trim
    cv.rect(cx - 5, cy - 6, 10, 12, '#0F172A');
    cv.rect(cx - 6, cy - 4, 12, 8, '#0F172A');
    cv.rect(cx - 5, cy - 5, 10, 10, '#111827');
    // Sharp legible white strokes for 賭 (left radical 貝 + right radical 者)
    cv.rect(cx - 4, cy - 3, 1, 5, '#F8FAFC');
    cv.rect(cx - 2, cy - 3, 1, 5, '#F8FAFC');
    cv.px(cx - 3, cy - 3, '#F8FAFC');
    cv.px(cx - 3, cy - 1, '#F8FAFC');
    cv.px(cx - 3, cy + 1, '#F8FAFC');
    cv.px(cx - 4, cy + 3, '#F8FAFC');
    cv.px(cx - 2, cy + 3, '#F8FAFC');
    cv.rect(cx, cy - 3, 4, 1, '#F8FAFC');
    cv.rect(cx + 2, cy - 4, 1, 3, '#F8FAFC');
    cv.rect(cx, cy - 1, 4, 1, '#F8FAFC');
    cv.rect(cx + 1, cy + 1, 3, 3, '#F8FAFC');
    cv.px(cx + 2, cy + 2, '#111827');
    // Clean bottom hem
    cv.rect(f.south.x, f.south.y + f.south.h - 2, f.south.w, 2, '#1B4332');
  });
  // Smooth side haori drapes
  b.addBox('body', [-4.8, 6.5, -2], [1, 17, 4], { exactSize: [0.9, 17, 4.4], color: '#24583D', pivot: [-4.4, 23, 0.2], rotation: [0, 0, 3] });
  b.addBox('body', [3.9, 6.5, -2], [1, 17, 4], { exactSize: [0.9, 17, 4.4], color: '#24583D', pivot: [4.4, 23, 0.2], rotation: [0, 0, -3] });

  b.finish({ w: 2.5, h: 3.3, offY: 1.45 });
}

// =========================================================================
// 2. THƯƠNG NHÂN TENTEN (npc_merchant) — Canon Shippuden White Qipao & Red Hakama!
// =========================================================================
{
  const b = createEntityBuilder('npc_merchant', 'geometry.naruto_npc_merchant');
  b.addBaseHumanoid({
    skin: '#F5CBB0',
    hair: '#4E3224', // dark chocolate brown
    iris: '#5C3419', // warm brown eyes
    pupil: '#1C0D04',
    mouth: '#D06E78',
    blush: true,
    eyeY: 8,
    eyeHeight: 3,
    brow: '#3B2318',
    torso: '#F3F5F8', // CANON Shippuden WHITE Chinese qipao blouse!
    sleeve: '#F3F5F8', // WHITE long sleeves with red cuff trim
    hand: '#F5CBB0',
    handH: 5,
    pants: '#B91C1C', // CANON Shippuden RED puffy hakama trousers!
    boots: '#111827', // black open-toed shinobi sandals
    bootH: 5,
    legWrap: '#F1F5F9', // white shinobi bandages
    belt: '#991B1B', // deep crimson waist sash
    buckle: null,
    sideHairDrop: 10,
    onHead(cv, f) {
      // Soft dark-brown bangs beneath headband
      cv.paintHair(f.north.x, f.north.y, f.north.w, 3, '#4E3224', { sheenY: 0.4 });
      cv.rect(f.north.x, f.north.y + 5, 2, 3, '#4E3224');
      cv.rect(f.north.x + 14, f.north.y + 5, 2, 3, '#4E3224');
      // CANON Shippuden BLACK Konoha forehead protector with crisp silver plate
      b.drawKonohaBand(cv, f.north, '#1D222D', '#D1D5DB', 2, 4);
      cv.fillShaded(f.east.x, f.east.y + 2, f.east.w, 4, '#1D222D', { noise: 0 });
      cv.fillShaded(f.west.x, f.west.y + 2, f.west.w, 4, '#1D222D', { noise: 0 });
      cv.fillShaded(f.south.x, f.south.y + 2, f.south.w, 4, '#1D222D', { noise: 0 });
    },
    onBody(cv, f) {
      // Crisp crimson-red Chinese qipao trim, mandarin collar band & frog buttons!
      cv.rect(f.north.x, f.north.y, f.north.w, 2, '#B91C1C');
      cv.rect(f.north.x + 7, f.north.y + 2, 2, 16, '#B91C1C');
      // Diagonal traditional qipao overlap trim
      for (let i = 0; i < 4; i++) {
        cv.rect(f.north.x + 8 + i, f.north.y + 2 + i, 2, 1, '#DC2626');
      }
      // Red frog button knots
      cv.rect(f.north.x + 6, f.north.y + 5, 4, 1, '#991B1B');
      cv.rect(f.north.x + 6, f.north.y + 9, 4, 1, '#991B1B');
      cv.rect(f.north.x + 6, f.north.y + 13, 4, 1, '#991B1B');
      // Subtle gold fastener dot on buttons
      cv.px(f.north.x + 8, f.north.y + 5, '#F59E0B');
      cv.px(f.north.x + 8, f.north.y + 9, '#F59E0B');
      cv.px(f.north.x + 8, f.north.y + 13, '#F59E0B');
      // Back shoulder seam & crimson hem
      cv.rect(f.south.x, f.south.y, f.south.w, 2, '#B91C1C');
    },
    onArm(cv, f) {
      // Crisp crimson cuffs + CANON Shippuden BLACK fingerless gloves!
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.rect(face.x, face.y + 12, face.w, 2, '#B91C1C'); // red sleeve cuff trim
        cv.fillShaded(face.x, face.y + 14, face.w, 5, '#1D222D', { noise: 0, topLight: 0.08, botDark: -0.1 });
        cv.rect(face.x, face.y + 19, face.w, 2, '#F5CBB0'); // exposed fingertips
      }
    },
    onLeg(cv, f) {
      // White bandage thigh strap wrapping upper red hakama pants
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.ditherStripe(face.x, face.y + 1, face.w, 3, '#F1F5F9', '#CBD5E1', false, 1);
      }
    },
  });

  // Smooth rounded twin Chinese odango hair buns tucked neatly at upper head corners (NOT floating!)
  for (const sign of [-1, 1]) {
    const bx = sign < 0 ? -5.8 : 2.8;
    b.addBox('head', [bx, 28.6, -1.6], [3, 3, 3], { exactSize: [2.8, 3.0, 2.8], color: '#4E3224', isHair: true }, (cv, f) => {
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.rect(face.x, face.y + 4, face.w, 1, '#B91C1C'); // neat red hair-bun band
      }
    });
    // Compact side tuft peeking neatly under buns
    b.addBox('head', [sign < 0 ? -4.7 : 3.9, 25.0, -3.9], [1, 4, 2], { exactSize: [0.85, 3.6, 1.4], color: '#5A3A2A', isHair: true });
  }
  // Trailing black headband knot tails behind head
  b.addBox('head', [-1.4, 25.5, 4.0], [1, 4, 1], { exactSize: [0.9, 4.2, 0.8], color: '#1D222D', pivot: [-1, 29.2, 4.0], rotation: [20, 0, -14] });
  b.addBox('head', [0.5, 25.0, 4.0], [1, 5, 1], { exactSize: [0.9, 4.8, 0.8], color: '#272E3B', pivot: [1, 29.2, 4.0], rotation: [24, 0, 12] });
  // Crisp red mandarin high collar
  b.addBox('body', [-3.2, 23, -2.2], [6, 2, 4], { exactSize: [6.4, 1.6, 4.4], color: '#B91C1C', noise: 0 });
  // Flared white-and-red qipao bottom flaps over red hakama pants!
  b.addBox('body', [-4.1, 9.5, -2.35], [8, 4, 1], { exactSize: [8.2, 3.6, 0.85], color: '#F3F5F8', pivot: [0, 13, -2], rotation: [-7, 0, 0] }, (cv, f) => {
    cv.rect(f.north.x, f.north.y + 6, f.north.w, 2, '#B91C1C');
    cv.rect(f.north.x + 7, f.north.y, 2, 8, '#B91C1C');
  });
  b.addBox('body', [-4.1, 9.5, 1.5], [8, 4, 1], { exactSize: [8.2, 3.6, 0.85], color: '#F3F5F8', pivot: [0, 13, 2], rotation: [7, 0, 0] }, (cv, f) => {
    cv.rect(f.south.x, f.south.y + 6, f.south.w, 2, '#B91C1C');
  });
  // Giant canon weapon-summoning scroll strapped diagonally across back (olive-tan parchment + dark green/gold caps!)
  b.addBox('body', [-2, 11.5, 2.3], [4, 19, 3], { exactSize: [3.6, 19, 3.2], color: '#EFE3C8', pivot: [0, 19.5, 3.8], rotation: [0, 0, -32] }, (cv, f) => {
    for (const face of [f.north, f.south, f.east, f.west]) {
      // Olive-green outer casing band & gold trim rings
      cv.fillShaded(face.x, face.y + 3, face.w, 30, '#D9C5A0', { noise: 0, topLight: 0.08, botDark: -0.1 });
      cv.rect(face.x, face.y + 4, face.w, 3, '#4D6B45');
      cv.rect(face.x, face.y + 7, face.w, 1, '#D97706');
      cv.rect(face.x, face.y + 28, face.w, 3, '#4D6B45');
      cv.rect(face.x, face.y + 27, face.w, 1, '#D97706');
      // Center sealing kanji band
      cv.rect(face.x, face.y + 15, face.w, 6, '#365314');
      cv.rect(face.x + 2, face.y + 16, 4, 4, '#FEF3C7');
      cv.px(face.x + 3, face.y + 17, '#1F2937');
      cv.px(face.x + 4, face.y + 18, '#1F2937');
    }
    cv.fillShaded(f.up.x, f.up.y, f.up.w, f.up.h, '#78350F', { noise: 0 });
    cv.fillShaded(f.down.x, f.down.y, f.down.w, f.down.h, '#78350F', { noise: 0 });
  });
  // Hip ninja weapon pouch & right thigh holster
  b.addBox('body', [3.7, 10.5, -1.3], [2, 3, 3], { exactSize: [1.6, 2.8, 2.6], color: '#451A03' });
  b.addBox('rightLeg', [-4.5, 6.2, -1.3], [1, 3, 3], { exactSize: [0.9, 2.8, 2.6], color: '#1D222D' });

  b.finish({ w: 2.5, h: 3.3, offY: 1.45 });
}

// =========================================================================
// 3. CHỦ QUÁN ICHIRAKU / TEUCHI (npc_ramen) — Canon Ramen Chef with Closed Smiling Eyes!
// =========================================================================
{
  const b = createEntityBuilder('npc_ramen', 'geometry.naruto_npc_ramen');
  b.addBaseHumanoid({
    skin: '#F1C6A1',
    hair: '#4B5563', // salt-and-pepper dark grey hair
    eyeStyle: 'closed_smile', // ICONIC permanently closed warm smiling eyes!
    drawBrows: true,
    eyeY: 8,
    brow: '#374151',
    mouth: '#9A4834',
    torso: '#F8FAFC', // crisp white Japanese chef happi tunic
    sleeve: '#F8FAFC',
    hand: '#F1C6A1',
    handH: 9, // rolled-up sleeves for cooking ramen!
    cuff: '#CBD5E1',
    pants: '#374151', // medium dark charcoal trousers
    boots: '#452414', // dark brown kitchen clogs/shoes
    bootH: 5,
    closedBoots: true,
    belt: '#1E3A5F', // deep indigo apron sash
    buckle: null,
    sideHairDrop: 8,
    backHairDrop: 10,
    onHead(cv, f) {
      // Friendly warm smile + subtle laugh lines
      cv.px(f.north.x + 2, f.north.y + 10, '#DCA57E');
      cv.px(f.north.x + 13, f.north.y + 10, '#DCA57E');
      cv.rect(f.north.x + 5, f.north.y + 13, 6, 1, '#9A4834');
      cv.rect(f.north.x + 6, f.north.y + 14, 4, 1, '#F8FAFC'); // cheerful grin
      cv.px(f.north.x + 5, f.north.y + 12, '#DC9F7C');
      cv.px(f.north.x + 10, f.north.y + 12, '#DC9F7C');
      // Crisp white headband rim (hachimaki)
      for (const face of [f.north, f.east, f.west, f.south]) {
        cv.fillShaded(face.x, face.y + 1, face.w, 4, '#F8FAFC', { noise: 0, topLight: 0.05, botDark: -0.08 });
        cv.rect(face.x, face.y + 4, face.w, 1, '#DC2626'); // crisp red Ichiraku trim stripe
      }
      // Subtle peeking side hair tufts under cap
      cv.rect(f.east.x + 2, f.east.y + 5, 10, 3, '#4B5563');
      cv.rect(f.west.x + 4, f.west.y + 5, 10, 3, '#4B5563');
      cv.rect(f.south.x, f.south.y + 5, f.south.w, 5, '#4B5563');
    },
    onBody(cv, f) {
      // Crisp Japanese crossed white chef lapel & warm neck V-opening
      cv.rect(f.north.x + 5, f.north.y, 6, 3, '#F1C6A1');
      cv.rect(f.north.x + 4, f.north.y, 2, 7, '#CBD5E1');
      cv.rect(f.north.x + 10, f.north.y, 2, 7, '#CBD5E1');
      cv.rect(f.north.x + 5, f.north.y + 3, 6, 2, '#E2E8F0');
      cv.rect(f.north.x + 7, f.north.y + 5, 2, 4, '#1E3A5F'); // crisp indigo inner collar trim
      // Small crimson Ichiraku ramen crest badge on left chest
      cv.rect(f.north.x + 10, f.north.y + 7, 3, 3, '#DC2626');
      cv.px(f.north.x + 11, f.north.y + 8, '#FEF3C7');
    },
    onArm(cv, f) {
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.rect(face.x, face.y + 10, face.w, 2, '#E2E8F0'); // rolled white cuff fold
      }
    },
  });

  // Compact, realistic Japanese Ichiraku ramen chef cap (low-profile, NOT a giant French tower!)
  b.addBox('head', [-4, 30.8, -4], [8, 2, 8], { inflate: 0.35, color: '#F8FAFC', noise: 0 }, (cv, f) => {
    for (const face of [f.north, f.south, f.east, f.west]) {
      cv.rect(face.x, face.y + 3, face.w, 1, '#DC2626');
    }
    // Crisp Ichiraku red swirl emblem on front center of chef cap!
    const cx = f.north.x + 8;
    cv.rect(cx - 2, f.north.y, 4, 3, '#DC2626');
    cv.rect(cx - 1, f.north.y + 1, 2, 1, '#FEF3C7');
  });
  b.addBox('head', [-3.6, 32.5, -3.6], [7, 2, 7], { exactSize: [7.2, 2.0, 7.2], color: '#F1F5F9', noise: 0 }, (cv, f) => {
    for (const face of [f.north, f.south, f.east, f.west]) {
      for (let x = 2; x < face.w - 1; x += 4) {
        cv.rect(face.x + x, face.y + 1, 1, face.h - 1, '#CBD5E1');
      }
    }
  });
  // Tied hachimaki bandana tails behind head
  b.addBox('head', [-1.2, 27.5, 4.1], [1, 3, 1], { exactSize: [0.9, 3.0, 0.8], color: '#F8FAFC', pivot: [-0.8, 30.5, 4.1], rotation: [18, 0, -14] });
  b.addBox('head', [0.4, 27.2, 4.1], [1, 3, 1], { exactSize: [0.9, 3.2, 0.8], color: '#E2E8F0', pivot: [0.8, 30.5, 4.1], rotation: [22, 0, 12] });

  // Authentic deep indigo-navy ramen-ya waist apron (contrasts crisply with white chef shirt!)
  b.addBox('body', [-4.1, 12.2, -2.3], [8, 2, 5], { exactSize: [8.2, 1.8, 4.6], color: '#1E3A5F', noise: 0 }, (cv, f) => {
    cv.rect(f.north.x, f.north.y, f.north.w, 1, '#F8FAFC'); // crisp white apron drawstring
  });
  b.addBox('body', [-4.1, 4.8, -2.4], [8, 8, 1], { exactSize: [8.2, 8.0, 0.85], color: '#1E3A5F', pivot: [0, 12.6, -2], rotation: [-6.5, 0, 0] }, (cv, f) => {
    cv.paintClothFolds(f.north.x, f.north.y, f.north.w, f.north.h, '#1E3A5F', -0.14);
    // Front pocket seam
    cv.rect(f.north.x + 10, f.north.y + 3, 5, 1, '#3B5E8C');
    cv.rect(f.north.x + 10, f.north.y + 3, 1, 5, '#294973');
    cv.rect(f.north.x + 14, f.north.y + 3, 1, 5, '#294973');
    // Subtle white ramen logo stripe near bottom hem
    cv.rect(f.north.x, f.north.y + f.north.h - 2, f.north.w, 1, '#E2E8F0');
  });
  // White kitchen dish towel tucked neatly at waist hip
  b.addBox('body', [-4.7, 8.2, -1.2], [1, 5, 2], { exactSize: [0.9, 4.8, 2.4], color: '#F8FAFC', pivot: [-4.2, 12.6, 0], rotation: [0, 0, 6] });

  b.finish({ w: 2.5, h: 3.35, offY: 1.45 });
}

// =========================================================================
// 4. SƯ PHỤ KAKASHI (npc_sensei) — Canon Shippuden Copy Ninja
// =========================================================================
{
  const b = createEntityBuilder('npc_sensei', 'geometry.naruto_npc_sensei');
  b.addBaseHumanoid({
    skin: '#F3CEB4',
    hair: '#CBD5E1',
    iris: '#1F2937',
    pupil: '#0F172A',
    mouth: null, // covered seamlessly by navy face mask
    eyeY: 7,
    eyeStyle: 'relaxed',
    drawBrows: false,
    skipRightEye: true, // viewer's right = Kakashi's left eye covered by slanted headband
    torso: '#3B6653', // smooth canon Konoha Jonin flak vest green
    sleeve: '#1D2638', // dark navy shinobi shirt
    hand: '#161C28', // dark fingerless combat gloves
    handH: 5,
    cuff: null,
    pants: '#1D2638',
    boots: '#141923',
    bootH: 6,
    belt: '#141923',
    buckle: '#64748B',
    sideHairDrop: 11,
    backHairDrop: 11,
    hideEars: true,
    onHead(cv, f) {
      // Full rich ash-silver hair across top, sides, and back (zero flat Oreo band!)
      cv.paintHair(f.up.x, f.up.y, f.up.w, f.up.h, '#C5D0DC', { smooth: true, topLight: 0.1, botDark: -0.06 });
      cv.paintHair(f.south.x, f.south.y, f.south.w, 12, '#B2BFCF', { smooth: true, topLight: 0.08, botDark: -0.14 });
      for (const side of [f.east, f.west]) {
        cv.paintHair(side.x, side.y, side.w, 12, '#BCC8D8', { smooth: true, topLight: 0.08, botDark: -0.12 });
      }
      // Subtle silver hair hairline along very top of forehead
      cv.paintHair(f.north.x, f.north.y, f.north.w, 2, '#C0CCDA', { smooth: true });
      cv.rect(f.north.x, f.north.y + 2, 1, 4, '#C5D0DC');
      cv.rect(f.north.x + 15, f.north.y + 2, 1, 3, '#BCC8D8');

      // Calm sharp angled silver-slate eyebrows (no painted eyepatch cloth underneath 3D headband!)
      cv.rect(f.north.x + 2, f.north.y + 5, 3, 1, '#58677E');
      cv.rect(f.north.x + 4, f.north.y + 6, 2, 1, '#475569');
      cv.rect(f.north.x + 11, f.north.y + 5, 3, 1, '#58677E');
      cv.rect(f.north.x + 10, f.north.y + 6, 2, 1, '#475569');

      // Canon manga left eye beneath the 3D diagonal headband: clean skin + faint vertical scar + calm closed eyelid
      cv.rect(f.north.x + 10, f.north.y + 8, 4, 1, '#5A3F32');
      cv.px(f.north.x + 12, f.north.y + 6, '#C98F78');
      cv.px(f.north.x + 12, f.north.y + 7, '#BE826A');
      cv.px(f.north.x + 12, f.north.y + 9, '#BE826A');
      cv.px(f.north.x + 12, f.north.y + 10, '#C98F78');

      // Slate-navy base backing beneath the 3D mask (zero skin leaks from any angle!)
      cv.fillShaded(f.north.x, f.north.y + 11, f.north.w, 5, '#222F45', { noise: 0, topLight: 0.06, botDark: -0.14 });
      for (const face of [f.east, f.west, f.south]) {
        cv.fillShaded(face.x, face.y + 11, face.w, 5, '#1D283C', { noise: 0, topLight: 0.04, botDark: -0.14 });
      }
      cv.fillShaded(f.down.x, f.down.y, f.down.w, f.down.h, '#161F30', { noise: 0 });
    },
    onBody(cv, f) {
      // Dark navy undershirt collar & V-opening
      cv.fillShaded(f.north.x + 4, f.north.y, 8, 3, '#1D2638', { noise: 0 });
      cv.rect(f.north.x + 5, f.north.y + 3, 6, 1, '#2B4C3E');
      // Crisp center zipper seam down flak vest
      cv.rect(f.north.x + 7, f.north.y + 3, 2, 15, '#264437');
      cv.rect(f.north.x + 8, f.north.y + 3, 1, 15, '#94A3B8');
      cv.rect(f.north.x + 7, f.north.y + 4, 2, 2, '#CBD5E1'); // zipper pull
      // Subtle vest chest flap seams
      cv.rect(f.north.x + 1, f.north.y + 11, 5, 1, '#2B4C3E');
      cv.rect(f.north.x + 10, f.north.y + 11, 5, 1, '#2B4C3E');
      // Crisp rounded red Uzumaki spiral emblem on back of Jonin vest
      const cx = f.south.x + 8;
      const cy = f.south.y + 9;
      cv.rect(cx - 3, cy - 4, 6, 8, '#DC2626');
      cv.rect(cx - 4, cy - 3, 8, 6, '#DC2626');
      cv.rect(cx - 2, cy - 2, 4, 4, '#3B6653');
      cv.rect(cx - 1, cy - 1, 2, 2, '#DC2626');
      cv.px(cx + 1, cy - 2, '#DC2626');
      cv.px(cx - 3, cy + 2, '#EF4444');
    },
    onArm(cv, f, isRight) {
      // Exposed fingertip tips on black fingerless combat gloves
      cv.rect(f.north.x + 1, f.north.y + f.north.h - 1, 6, 1, '#F3CEB4');
      cv.rect(f.down.x + 1, f.down.y + 1, f.down.w - 2, 2, '#E6BA9C');
      // Subtle red Konoha swirl shoulder patch on outer upper sleeve
      const patchFace = isRight ? f.east : f.west;
      cv.rect(patchFace.x + 2, patchFace.y + 3, 4, 4, '#DC2626');
      cv.rect(patchFace.x + 3, patchFace.y + 4, 2, 2, '#3B6653');
      cv.px(patchFace.x + 3, patchFace.y + 4, '#F8FAFC');
    },
    onLeg(cv, f, isRight) {
      // Crisp white thigh strap around right leg (character's right = viewer's left)
      if (isRight) {
        for (const face of [f.north, f.south, f.east, f.west]) {
          cv.rect(face.x, face.y + 7, face.w, 2, '#E2E8F0');
        }
      }
      // Subtle ankle wrap trim above open-toed dark sandals
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.rect(face.x, face.y + f.north.h - 9, face.w, 3, '#111827');
      }
    },
  });

  // === 3D FITTED SLATE-NAVY FACE MASK + SUBTLE NOSE BRIDGE + NECK COWL ===
  b.addBox('head', [-4.12, 23.90, -4.12], [8, 3, 8], { exactSize: [8.24, 2.78, 8.24], color: '#27344B', noise: 0, topLight: 0.1, botDark: -0.14 }, (cv, f) => {
    // Crisp fabric upper rim hugging cheeks & nose bridge
    cv.rect(f.north.x, f.north.y, f.north.w, 1, '#3C5073');
    cv.rect(f.north.x + 5, f.north.y, 6, 1, '#4B638C');
    // Subtle taut cloth fold creases across front chin/mouth area
    cv.rect(f.north.x + 1, f.north.y + 2, f.north.w - 2, 1, '#1E293D');
    cv.rect(f.north.x + 3, f.north.y + 4, f.north.w - 6, 1, '#192335');
    for (const face of [f.east, f.west, f.south]) {
      cv.rect(face.x, face.y, face.w, 1, '#32425E');
    }
  });
  // Subtle sculpted nose-bridge ridge right at top center of mask
  b.addBox('head', [-1.0, 26.35, -4.22], [2, 1, 1], { exactSize: [2.0, 0.50, 0.14], color: '#344665', noise: 0 }, (cv, f) => {
    cv.rect(f.north.x, f.north.y, f.north.w, 1, '#4A618A');
  });
  // Seamless high-collar dark navy neck gaiter closing gap between mask and green flak vest
  b.addBox('body', [-3.65, 22.8, -2.3], [7, 2, 5], { exactSize: [7.3, 1.35, 4.6], color: '#202B3F', noise: 0 });

  // === CLEAN 3D DIAGONAL KONOHA HEADBAND (NO redundant cheek flap, NO jutting corners!) ===
  // 1. Slanted front cloth band sweeping cleanly (-20°) from right temple DOWN over left eye socket
  b.addBox('head', [-4.10, 27.78, -4.26], [8, 3, 1], { exactSize: [7.90, 2.55, 0.30], color: '#22304A', noise: 0, pivot: [0, 29.15, -4.11], rotation: [0, 0, -20] }, (cv, f) => {
    cv.rect(f.north.x, f.north.y, f.north.w, 1, '#314466');
    cv.rect(f.north.x, f.north.y + 2, f.north.w, 1, '#1B273C');
    cv.rect(f.north.x, f.north.y + f.north.h - 1, f.north.w, 1, '#141D2E');
    cv.rect(f.up.x, f.up.y, f.up.w, f.up.h, '#2B3B59');
  });
  // 2. Slim Left & Right side cloth straps curving gently around skull (flush 0.20 thick, zero earmuff bulge!)
  b.addBox('head', [-4.16, 27.45, -4.06], [1, 2, 8], { exactSize: [0.20, 2.00, 8.12], color: '#1F2C44', noise: 0, pivot: [-4.06, 28.45, 0], rotation: [10, 0, 0] }, (cv, f) => {
    cv.rect(f.west.x, f.west.y, f.west.w, 1, '#2E4060');
    cv.rect(f.west.x, f.west.y + f.west.h - 1, f.west.w, 1, '#141D2E');
  });
  b.addBox('head', [3.96, 28.55, -4.06], [1, 2, 8], { exactSize: [0.20, 1.95, 8.12], color: '#1F2C44', noise: 0, pivot: [4.06, 29.55, 0], rotation: [-8, 0, 0] }, (cv, f) => {
    cv.rect(f.east.x, f.east.y, f.east.w, 1, '#2E4060');
    cv.rect(f.east.x, f.east.y + f.east.h - 1, f.east.w, 1, '#141D2E');
  });
  // Back cloth band tucked cleanly inside rear hairline
  b.addBox('head', [-4.06, 28.00, 3.88], [8, 2, 1], { exactSize: [8.12, 2.00, 0.24], color: '#1C273D', noise: 0 });

  // 3. High-detail brushed-steel Konoha metal plate (20×8 actual pixels, welded flush to slanted headband over LEFT eye!)
  b.addBox('head', [-3.40, 27.68, -4.46], [10, 4, 1], { exactSize: [4.85, 2.35, 0.24], color: '#CBD5E1', noise: 0, pivot: [0, 29.15, -4.11], rotation: [0, 0, -20] }, (cv, f) => {
    const x = f.north.x;
    const y = f.north.y;
    const w = f.north.w; // 20px
    const h = f.north.h; // 8px
    cv.fillShaded(x, y, w, h, '#DCE4EE', { noise: 0, topLight: 0.16, botDark: -0.18, edgeDark: -0.14 });
    cv.rect(x + 1, y, w - 2, 1, '#F8FAFC');
    cv.rect(x + 1, y + h - 1, w - 2, 1, '#64748B');
    cv.rect(x, y, 1, h, '#94A3B8');
    cv.rect(x + w - 1, y, 1, h, '#64748B');
    for (let i = 0; i < h; i++) {
      cv.px(x + 4 + i, y + i, '#F1F5F9');
      cv.px(x + 5 + i, y + i, '#F8FAFC');
    }
    // 6 crisp shinobi rivets (3 left, 3 right)
    for (const ry of [1, 3, 6]) {
      cv.px(x + 2, y + ry, '#334155');
      cv.px(x + w - 3, y + ry, '#334155');
    }
    // Engraved Konoha Leaf spiral + outward tail pointing viewer's RIGHT
    const ink = '#1E293B';
    const bev = '#475569';
    cv.rect(x + 7, y + 1, 4, 1, ink);
    cv.rect(x + 6, y + 2, 1, 4, ink);
    cv.rect(x + 7, y + 6, 4, 1, ink);
    cv.rect(x + 11, y + 2, 1, 4, ink);
    cv.rect(x + 8, y + 3, 2, 1, ink);
    cv.px(x + 9, y + 4, ink);
    cv.px(x + 8, y + 4, bev);
    cv.px(x + 12, y + 3, ink);
    cv.px(x + 13, y + 2, ink);
    cv.px(x + 12, y + 4, bev);
    cv.px(x + 5, y + 3, '#F8FAFC');
    cv.px(x + 7, y + 2, '#94A3B8');
  });

  // === NATURAL ANIME KAKASHI ANTI-GRAVITY SILVER SPIKY HAIR (Zero stacked Lego bricks, zero stiff rear boards!) ===
  // 1. Clean inflated outer hat layer hugging top & back skull behind the slanted headband (transparent elsewhere -> zero z-fighting!)
  b.addHatLayer(0.42, (cv, fc) => {
    const H = '#C7D2DF';
    // Crown top with arched anime sheen
    cv.paintOrganicHair(fc.up.x, fc.up.y, fc.up.w, fc.up.h, '#DCE4EE', { sheenY: 0.45, drift: 1.5, seed: 71 });
    // Back skull with jagged tapered nape wisps
    cv.paintOrganicHair(fc.south.x, fc.south.y, fc.south.w, 12, '#B6C3D4', {
      sheenY: 0.25,
      drift: 1.2,
      seed: 72,
      alphaMask: (dx, dy, w, h) => {
        if (dy < 8) return true;
        const notch = Math.round(Math.sin(dx * 1.15) * 1.6 + Math.cos(dx * 0.6) * 1.0);
        return dy < 10 + notch;
      },
    });
    // Left & right upper skull sides with sleek tapered temple wisps (never bulky earmuffs!)
    for (const side of [fc.east, fc.west]) {
      const isEast = side === fc.east; // east = +X viewer's left (exposed eye side)
      cv.paintOrganicHair(side.x, side.y, side.w, 11, '#BFCBDA', {
        sheenY: 0.28,
        drift: 1.1,
        seed: isEast ? 73 : 74,
        alphaMask: (dx, dy, w, h) => {
          const frontDist = isEast ? w - 1 - dx : dx; // 0 = front temple
          if (dy < 4) return true;
          if (frontDist < 4) return dy < 8 + (frontDist === 0 ? 1 : 0);
          return dy < 9 + Math.round(Math.sin(dx * 1.2) * 1.2);
        },
      });
    }
    // Delicate wispy hairline tucked right along top edge above the slanted headband (matches -20° slant!)
    cv.paintOrganicHair(fc.north.x, fc.north.y, fc.north.w, 6, H, {
      sheenY: 0.35,
      drift: 1.0,
      seed: 75,
      alphaMask: (dx, dy) => {
        // Headband slopes DOWN from left (+X, dx=0) to right (-X, dx=15)
        const maxH = Math.round(1.5 + (dx / 15) * 3.0);
        return dy < maxH;
      },
    });
  });

  // 2. Iconic asymmetric sweeping Kakashi spikes (crossed ns + ew alpha-cutout cards -> razor-sharp 360° silhouette!)
  // Main tall anti-gravity crest sweeping UP & toward his covered LEFT eye (-X = viewer's right!)
  b.addAlphaCard('head', [-5.0, 31.0, -1.6], 'ns', 9.6, 6.8, { pivot: [-0.2, 31.8, -1.6], rotation: [-10, 0, -6] }, (cv, f) => {
    cv.paintHairSpike(f, '#E2E8F0', 'kakashi_sweep_wide', 81);
  });
  // Secondary front-angled spike fanning further left (-X) for classic Copy Ninja silhouette
  b.addAlphaCard('head', [-5.8, 30.8, -0.3], 'ns', 8.8, 5.8, { pivot: [-1.2, 31.6, -0.3], rotation: [-14, 14, -14] }, (cv, f) => {
    cv.paintHairSpike(f, '#CBD5E1', 'kakashi_sweep', 82);
  });
  // Third rear-upper crown spike adding crisp layered volume from front & back
  b.addAlphaCard('head', [-4.6, 31.0, 1.5], 'ns', 8.6, 5.9, { pivot: [-0.3, 31.7, 1.5], rotation: [16, -8, -8] }, (cv, f) => {
    cv.paintHairSpike(f, '#D5DDE8', 'kakashi_sweep_wide', 83);
  });
  // Side-profile sweeping spikes (ew cards -> awesome spiky anti-gravity sweep in 3/4 & side views!)
  b.addAlphaCard('head', [0.0, 31.0, -3.5], 'ew', 8.8, 6.4, { pivot: [0.0, 31.8, 0.8], rotation: [0, 0, -14] }, (cv, f) => {
    cv.paintHairSpike(f, '#DCE4EE', 'kakashi_back', 84);
  });
  b.addAlphaCard('head', [-2.2, 30.8, -3.0], 'ew', 8.0, 5.4, { pivot: [-2.2, 31.5, 0.9], rotation: [0, -18, -22] }, (cv, f) => {
    cv.paintHairSpike(f, '#C5D0DC', 'kakashi_back', 85);
  });
  b.addAlphaCard('head', [2.1, 30.8, -3.0], 'ew', 7.4, 4.9, { pivot: [2.1, 31.5, 0.6], rotation: [0, 16, 12] }, (cv, f) => {
    cv.paintHairSpike(f, '#CBD5E1', 'kakashi_back', 86);
  });
  // Soft tapered rear nape wisps draping cleanly over the back headband (zero flat rectangular boards!)
  b.addAlphaCard('head', [-4.3, 25.4, 4.35], 'ns', 8.6, 5.4, { pivot: [0, 30.6, 4.2], rotation: [10, 0, 0] }, (cv, f) => {
    cv.paintHairSpike(f, '#B4C1D1', 'kakashi_nape', 87);
  });

  // High padded Jonin flak vest collar hugging neck smoothly
  b.addBox('body', [-4.4, 22.8, 1.7], [9, 3, 1], { exactSize: [8.8, 2.8, 0.9], color: '#3B6653', noise: 0, pivot: [0, 23, 2.1], rotation: [-6, 0, 0] });
  b.addBox('body', [-4.4, 22.8, -2.0], [1, 3, 4], { exactSize: [0.9, 2.6, 4.0], color: '#335948', noise: 0 });
  b.addBox('body', [3.5, 22.8, -2.0], [1, 3, 4], { exactSize: [0.9, 2.6, 4.0], color: '#335948', noise: 0 });

  // Twin crisp 3D Jonin scroll pouches on front chest with subtle flap shadow
  const paintPouch = (cv, f) => {
    cv.rect(f.north.x, f.north.y + 3, f.north.w, 1, '#1A3429');
    cv.rect(f.north.x, f.north.y, f.north.w, 3, '#3F6E59');
  };
  b.addBox('body', [-3.7, 16.5, -2.75], [3, 4, 1], { exactSize: [2.8, 3.8, 0.85], color: '#305444', noise: 0 }, paintPouch);
  b.addBox('body', [0.9, 16.5, -2.75], [3, 4, 1], { exactSize: [2.8, 3.8, 0.85], color: '#305444', noise: 0 }, paintPouch);

  // Rear hip pouch & right-thigh kunai holster
  b.addBox('body', [-2.5, 11.2, 2.0], [5, 3, 2], { exactSize: [4.8, 2.8, 1.5], color: '#182030', noise: 0 });
  b.addBox('rightLeg', [-4.35, 6.2, -1.3], [1, 3, 3], { exactSize: [0.85, 3.0, 2.6], color: '#182030', noise: 0 });

  // Crisp metallic Tekko hand-guard plates on backs of fingerless gloves
  b.addBox('rightArm', [-8.25, 13.6, -1.4], [1, 3, 3], { exactSize: [0.45, 2.6, 2.8], color: '#B6C2D2', noise: 0 });
  b.addBox('leftArm', [7.8, 13.6, -1.4], [1, 3, 3], { exactSize: [0.45, 2.6, 2.8], color: '#B6C2D2', noise: 0 });

  b.finish({ w: 2.5, h: 3.4, offY: 1.5 });
}

// =========================================================================
// 5. GIÁM KHẢO KỲ THI / IBIKI MORINO (exam_proctor) — Canon Konoha Intel
// =========================================================================
{
  const b = createEntityBuilder('exam_proctor', 'geometry.naruto_exam_proctor');
  b.addBaseHumanoid({
    skin: '#E3B694',
    hair: '#1A202C',
    iris: '#1E293B',
    pupil: '#020617',
    mouth: null, // custom stern frown below
    eyeY: 8,
    eyeStyle: 'narrow_stern',
    drawBrows: false,
    drawBangs: false,
    torso: '#1D232E', // smooth dark black/charcoal Intel trench coat
    sleeve: '#171C26',
    hand: '#E3B694',
    handH: 5,
    cuff: '#2D4F43', // subtle dark green Intel cuff trim
    pants: '#11151E',
    boots: '#0B0E14',
    bootH: 7,
    closedBoots: true,
    belt: '#3B261A', // subtle tailored dark leather belt
    buckle: '#94A3B8',
    hideEars: true,
    onHead(cv, f) {
      // Full dark Konoha Intelligence bandana cap wrapping scalp seamlessly
      cv.fillShaded(f.up.x, f.up.y, f.up.w, f.up.h, '#141923', { noise: 0, topLight: 0.08, botDark: -0.1 });
      cv.fillShaded(f.south.x, f.south.y, f.south.w, 12, '#141923', { noise: 0, topLight: 0.06, botDark: -0.14 });
      cv.fillShaded(f.east.x, f.east.y, f.east.w, 7, '#141923', { noise: 0, topLight: 0.05, botDark: -0.12 });
      cv.fillShaded(f.west.x, f.west.y, f.west.w, 7, '#141923', { noise: 0, topLight: 0.05, botDark: -0.12 });
      cv.fillShaded(f.north.x, f.north.y, f.north.w, 6, '#141923', { noise: 0, topLight: 0.06, botDark: -0.1 });
      // Crisp subtle seam band & metallic Konoha forehead plate
      b.drawKonohaBand(cv, f.north, '#1A2130', '#A3B1C2', 2, 4);

      const fx = f.north.x;
      const fy = f.north.y;
      // Heavy furrowed stern brows sloping sharply downward toward center bridge
      cv.rect(fx + 2, fy + 6, 3, 1, '#111827');
      cv.rect(fx + 4, fy + 7, 2, 1, '#111827');
      cv.rect(fx + 11, fy + 6, 3, 1, '#111827');
      cv.rect(fx + 10, fy + 7, 2, 1, '#111827');
      cv.px(fx + 7, fy + 7, '#B58262'); // stern brow furrow crease
      cv.px(fx + 8, fy + 7, '#B58262');

      // Iconic stern grim downturned frown mouth (NOT smiling!)
      cv.rect(fx + 6, fy + 13, 4, 1, '#7A4A3E');
      cv.px(fx + 5, fy + 14, '#7A4A3E');
      cv.px(fx + 10, fy + 14, '#7A4A3E');
      cv.rect(fx + 6, fy + 14, 4, 1, '#C59373'); // lower lip shadow

      // Unmistakable pale-pink/brown healed slash & stitch scars across face & temples
      // Clean diagonal scar across his RIGHT cheek (viewer left)
      cv.px(fx + 2, fy + 10, '#C88E7B');
      cv.px(fx + 3, fy + 11, '#A46A5A');
      cv.px(fx + 4, fy + 11, '#C88E7B');
      cv.px(fx + 4, fy + 12, '#A46A5A');
      cv.px(fx + 5, fy + 12, '#C88E7B');
      // Subtle vertical scar across bridge/LEFT eye & cheek (viewer right)
      cv.px(fx + 11, fy + 7, '#A46A5A');
      cv.px(fx + 11, fy + 11, '#A46A5A');
      cv.px(fx + 11, fy + 12, '#C88E7B');
      cv.px(fx + 12, fy + 12, '#C88E7B');
      cv.px(fx + 13, fy + 11, '#A46A5A');
      // Side temple/jaw healed puncture scars
      cv.px(f.east.x + 9, f.east.y + 10, '#A46A5A');
      cv.px(f.east.x + 11, f.east.y + 11, '#C88E7B');
      cv.px(f.west.x + 5, f.west.y + 10, '#A46A5A');
      cv.px(f.west.x + 3, f.west.y + 11, '#C88E7B');
    },
    onBody(cv, f) {
      // Tailored Konoha Intel double-breasted trench coat front (NO diagonal orange glitch!)
      cv.fillShaded(f.north.x + 5, f.north.y, 6, 4, '#2A3344', { noise: 0, topLight: 0.08, botDark: -0.1 }); // dark inner collar
      // Dark lapel V-fold lines
      cv.px(f.north.x + 4, f.north.y + 1, '#11151E');
      cv.px(f.north.x + 5, f.north.y + 2, '#11151E');
      cv.px(f.north.x + 6, f.north.y + 3, '#11151E');
      cv.px(f.north.x + 11, f.north.y + 1, '#11151E');
      cv.px(f.north.x + 10, f.north.y + 2, '#11151E');
      cv.px(f.north.x + 9, f.north.y + 3, '#11151E');
      // Clean vertical center coat closure seam
      cv.rect(f.north.x + 7, f.north.y + 4, 2, 14, '#11151E');
      // Double-breasted subtle pewter buttons
      for (const by of [6, 10, 14]) {
        cv.px(f.north.x + 5, f.north.y + by, '#64748B');
        cv.px(f.north.x + 10, f.north.y + by, '#64748B');
      }
      // Subtle center back seam & shoulder yoke on trench coat
      cv.rect(f.south.x, f.south.y + 5, f.south.w, 1, '#11151E');
      cv.rect(f.south.x + 7, f.south.y + 6, 2, 12, '#11151E');
    },
  });

  // Trailing flat dark bandana knot tails behind head
  b.addBox('head', [-1.4, 25.4, 3.85], [1, 5, 1], { exactSize: [1.1, 4.6, 0.55], color: '#141923', noise: 0, pivot: [-0.9, 29.2, 3.9], rotation: [20, 0, -13] });
  b.addBox('head', [0.4, 24.9, 3.85], [1, 5, 1], { exactSize: [1.1, 5.2, 0.55], color: '#1E2534', noise: 0, pivot: [0.9, 29.2, 3.9], rotation: [24, 0, 11] });

  // Tall stiff upturned dark trench-coat collar hugging neck cleanly
  b.addBox('body', [-4.4, 22.8, 1.7], [9, 4, 1], { exactSize: [8.8, 3.6, 0.9], color: '#171C26', noise: 0, pivot: [0, 23, 2.1], rotation: [-8, 0, 0] });
  b.addBox('body', [-4.4, 22.8, -2.0], [1, 4, 5], { exactSize: [0.9, 3.5, 4.6], color: '#171C26', noise: 0, pivot: [-4, 23, 0.3], rotation: [0, 0, -7] });
  b.addBox('body', [3.5, 22.8, -2.0], [1, 4, 5], { exactSize: [0.9, 3.5, 4.6], color: '#171C26', noise: 0, pivot: [4, 23, 0.3], rotation: [0, 0, 7] });

  // Smooth tailored trench-coat shoulder epaulets with tiny metallic button
  const paintEpaulet = (cv, f) => {
    cv.px(f.up.x + 2, f.up.y + 4, '#94A3B8');
    cv.px(f.up.x + f.up.w - 3, f.up.y + 4, '#94A3B8');
  };
  b.addBox('rightArm', [-8.3, 21.6, -2.3], [5, 1, 5], { exactSize: [4.6, 0.9, 4.6], color: '#1D232E', noise: 0 }, paintEpaulet);
  b.addBox('leftArm', [3.7, 21.6, -2.3], [5, 1, 5], { exactSize: [4.6, 0.9, 4.6], color: '#1D232E', noise: 0 }, paintEpaulet);

  // Smooth flared lower trench-coat panels with crisp back vent slit
  b.addBox('body', [-4.3, 3.6, -2.4], [3, 10, 1], { exactSize: [3.2, 10.2, 0.85], color: '#171C26', noise: 0, pivot: [-2.8, 13.5, -2.0], rotation: [-5, 0, 2] });
  b.addBox('body', [1.1, 3.6, -2.4], [3, 10, 1], { exactSize: [3.2, 10.2, 0.85], color: '#171C26', noise: 0, pivot: [2.8, 13.5, -2.0], rotation: [-5, 0, -2] });
  b.addBox('body', [-4.3, 3.2, 1.9], [9, 11, 1], { exactSize: [8.6, 10.6, 0.85], color: '#141923', noise: 0, pivot: [0, 13.5, 2.0], rotation: [6, 0, 0] }, (cv, f) => {
    cv.rect(f.south.x + 7, f.south.y + 10, 2, 12, '#0B0E14'); // crisp back vent slit!
  });
  b.addBox('body', [-4.5, 3.6, -2.0], [1, 10, 4], { exactSize: [0.85, 10.2, 4.2], color: '#1A202C', noise: 0, pivot: [-4.1, 13.5, 0.1], rotation: [0, 0, 4] });
  b.addBox('body', [3.65, 3.6, -2.0], [1, 10, 4], { exactSize: [0.85, 10.2, 4.2], color: '#1A202C', noise: 0, pivot: [4.1, 13.5, 0.1], rotation: [0, 0, -4] });

  b.finish({ w: 2.5, h: 3.3, offY: 1.45 });
}

// =========================================================================
// 6. Y NHẪN SAKURA HARUNO (npc_medic) — Canon Shippuden Sleeveless + Pink Skirt
// =========================================================================
{
  const b = createEntityBuilder('npc_medic', 'geometry.naruto_npc_medic');
  b.addBaseHumanoid({
    skin: '#F9D8C2',
    hair: '#F497BC', // authentic cherry-blossom bubblegum pink
    iris: '#10B981', // vivid emerald-green eyes
    pupil: '#064E3B',
    mouth: '#DE5D7E',
    blush: true,
    eyeY: 8,
    eyeHeight: 3,
    brow: '#C84B82',
    drawBangs: false, // custom Shippuden swept bangs exposing proud forehead & Byakugo seal
    torso: '#C91E3C', // canon Shippuden bright crimson-red sleeveless tunic
    sleeve: '#F9D8C2', // bare arms
    hand: '#181C26', // black fingerless shinobi gloves
    handH: 5,
    cuff: null,
    pants: '#181C26', // tight black bike shorts under pale pink split apron
    boots: '#12161F', // sleek knee-high black open-toed shinobi boots
    bootH: 11,
    belt: '#F1F5F9', // canon wide white/off-white utility waist belt
    buckle: null, // clean wrapped sash (no chunky square buckle!)
    sideHairDrop: 12,
    backHairDrop: 14,
    hideEars: true,
    onHead(cv, f) {
      // Soft cherry-blossom pink hairline under the raised 3D crimson headband
      cv.paintHair(f.north.x, f.north.y, f.north.w, 4, '#F497BC', { smooth: true, topLight: 0.1, botDark: -0.06 });
      // Soft parted diagonal bangs sweeping cleanly outward past temples, exposing proud forehead
      cv.paintHair(f.north.x, f.north.y + 4, 4, 2, '#F497BC', { smooth: true });
      cv.paintHair(f.north.x + 12, f.north.y + 4, 4, 2, '#F497BC', { smooth: true });
      cv.rect(f.north.x, f.north.y + 6, 2, 3, '#F497BC');
      cv.rect(f.north.x + 14, f.north.y + 6, 2, 3, '#F497BC');
      cv.px(f.north.x + 4, f.north.y + 4, '#F9B6D0');
      cv.px(f.north.x + 11, f.north.y + 4, '#F9B6D0');
      // Subtle crisp violet Byakugo diamond mark centered below headband
      cv.px(f.north.x + 7, f.north.y + 5, '#7C3AED');
      cv.px(f.north.x + 8, f.north.y + 5, '#A78BFA');
      cv.px(f.north.x + 7, f.north.y + 6, '#6D28D9');
      cv.px(f.north.x + 8, f.north.y + 6, '#7C3AED');
    },
    onBody(cv, f) {
      // Crisp white inner collar edge & center front zipper with subtle dark-crimson seam lines
      cv.rect(f.north.x + 5, f.north.y, 6, 1, '#F8FAFC');
      cv.rect(f.north.x + 6, f.north.y + 1, 1, 17, '#9F1631');
      cv.rect(f.north.x + 9, f.north.y + 1, 1, 17, '#9F1631');
      cv.rect(f.north.x + 7, f.north.y + 1, 2, 17, '#F8FAFC');
      cv.rect(f.north.x + 7, f.north.y + 2, 2, 1, '#CBD5E1');
      // Subtle sleeveless armhole contour STRICTLY INSIDE east/west 8px width (fixes huge chest stain!)
      cv.rect(f.east.x + 1, f.east.y, 6, 10, '#A81834');
      cv.rect(f.west.x + 1, f.west.y, 6, 10, '#A81834');
      // Clean wide white utility belt fold line across waist
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.rect(face.x, face.y + 20, face.w, 1, '#CBD5E1');
      }
      // Clean rounded circular WHITE Haruno clan crest on upper back of tunic!
      const cx = f.south.x + 8;
      const cy = f.south.y + 9;
      cv.rect(cx - 3, cy - 4, 6, 8, '#F8FAFC');
      cv.rect(cx - 4, cy - 3, 8, 6, '#F8FAFC');
      cv.rect(cx - 2, cy - 2, 4, 4, '#C91E3C');
      cv.px(cx - 1, cy - 3, '#F8FAFC');
    },
    onArm(cv, f) {
      // Exposed bare-skin fingertips peeking out of black fingerless gloves
      cv.rect(f.north.x + 1, f.north.y + f.north.h - 1, 6, 1, '#F9D8C2');
      cv.rect(f.down.x + 1, f.down.y + 1, f.down.w - 2, 2, '#EAC0A7');
    },
    onLeg(cv, f, isRight) {
      // Bare thigh skin band between black bike shorts (top) and sleek knee-high black shinobi boots (bottom)
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.fillShaded(face.x, face.y + 5, face.w, 8, '#F9D8C2', { noise: 0, topLight: 0.04, botDark: -0.06 });
        // Sleek dark-charcoal boot cuff rim (canon Shippuden knee-high boots, no bright pink ring!)
        cv.rect(face.x, face.y + 13, face.w, 1, '#2B3242');
        if (isRight) {
          // Subtle black kunoichi thigh strap on right leg
          cv.rect(face.x, face.y + 8, face.w, 2, '#1E2430');
        }
      }
    },
  });

  // === CANON SHIPPUDEN SAKURA SOFT BOUNCY CHERRY-BLOSSOM BOB + SLEEK RED HEADBAND ===
  // 1. Lush rounded pink hat shell with organic anime sheen & swept temple bangs exposing Byakugo seal!
  b.addHatLayer(0.45, (cv, fc) => {
    const H = '#F497BC';
    // Crown top with soft sakura-pink arched sheen halo
    cv.paintOrganicHair(fc.up.x, fc.up.y, fc.up.w, fc.up.h, '#F9A8CB', { sheenY: 0.42, drift: 1.5, seed: 91 });
    // Rounded bouncy back bob curving cleanly down with soft outward-layered tips
    cv.paintOrganicHair(fc.south.x, fc.south.y, fc.south.w, 13, '#EC7FAB', {
      sheenY: 0.28,
      drift: 1.2,
      seed: 92,
      alphaMask: (dx, dy) => {
        if (dy < 10) return true;
        return dy < 11 + Math.round(Math.sin(dx * 0.95) * 1.4);
      },
    });
    // Smooth side bob curving gracefully downward along cheeks & temples
    for (const side of [fc.east, fc.west]) {
      const isEast = side === fc.east;
      cv.paintOrganicHair(side.x, side.y, side.w, 14, H, {
        sheenY: 0.30,
        drift: 1.1,
        seed: isEast ? 93 : 94,
        alphaMask: (dx, dy, w) => {
          const frontDist = isEast ? w - 1 - dx : dx;
          if (dy < 9) return true;
          if (frontDist < 4) return dy < 13 - Math.floor(frontDist * 0.25); // gentle chin-length cheek lock
          return dy < 11 + Math.round(Math.sin(dx * 0.8) * 1.2);
        },
      });
    }
    // Swept diagonal bangs parting outward to proudly frame forehead & violet Byakugo diamond!
    cv.paintOrganicHair(fc.north.x, fc.north.y, fc.north.w, 11, H, {
      sheenY: 0.32,
      drift: 0.9,
      seed: 95,
      alphaMask: (dx, dy) => {
        if (dy < 3) return true;
        // Center forehead opening (exposes Byakugo diamond cleanly)
        if (dx >= 4 && dx <= 11) return false;
        // Soft curved side wisps sweeping past outer brows
        if (dx === 3 || dx === 12) return dy < 5;
        if (dx === 2 || dx === 13) return dy < 7;
        if (dx === 1 || dx === 14) return dy < 10;
        return dy < 11;
      },
    });
  });

  // 2. Soft rounded cherry-blossom top-crown volume curves (eliminates flat bottle-cap head!)
  b.addAlphaCard('head', [-4.3, 31.0, -1.0], 'ns', 8.6, 2.7, { pivot: [0, 31.2, -1.0], rotation: [12, 0, 0] }, (cv, f) => {
    cv.paintHairSpike(f, '#F9A8CB', 'sakura_crown', 96);
  });
  b.addAlphaCard('head', [-4.3, 31.0, 1.4], 'ns', 8.6, 2.4, { pivot: [0, 31.2, 1.4], rotation: [-10, 0, 0] }, (cv, f) => {
    cv.paintHairSpike(f, '#F497BC', 'sakura_crown', 101);
  });
  b.addAlphaCard('head', [0.0, 31.0, -4.1], 'ew', 8.2, 2.6, { pivot: [0, 31.2, 0.0], rotation: [0, 0, 0] }, (cv, f) => {
    cv.paintHairSpike(f, '#F7A1C5', 'sakura_crown', 97);
  });

  // 3. Sleek 3D crimson-red Konoha headband nestled slightly lower so lush pink hair crowns cleanly above it
  b.addBox('head', [-4.24, 29.40, -4.24], [8, 1, 8], { exactSize: [8.48, 1.08, 8.48], color: '#D62839', noise: 0, topLight: 0.1, botDark: -0.1 });
  b.addBox('head', [-2.05, 29.26, -4.44], [4, 2, 1], { exactSize: [4.1, 1.36, 0.24], color: '#E2E8F0', noise: 0 }, (cv, f) => {
    cv.fillShaded(f.north.x, f.north.y, f.north.w, f.north.h, '#E2E8F0', { noise: 0, topLight: 0.16, botDark: -0.14, edgeDark: -0.12 });
    cv.rect(f.north.x + 1, f.north.y, Math.max(2, f.north.w - 2), 1, '#F8FAFC');
    const cx = Math.floor(f.north.x + f.north.w / 2);
    const cy = Math.floor(f.north.y + f.north.h / 2);
    cv.px(cx, cy - 1, '#334155');
    cv.px(cx - 1, cy, '#334155');
    cv.px(cx + 1, cy, '#334155');
  });

  // 4. Delicate face-hugging curved cheek locks (ew alpha cards, zero stiff floating pink sticks!)
  b.addAlphaCard('head', [-4.45, 23.6, -4.35], 'ew', 3.4, 6.4, { pivot: [-4.4, 29.6, -2.6], rotation: [0, 8, 6] }, (cv, f) => {
    cv.paintHairSpike(f, '#F497BC', 'sakura_lock', 98);
  });
  b.addAlphaCard('head', [4.45, 23.6, -4.35], 'ew', 3.4, 6.4, { pivot: [4.4, 29.6, -2.6], rotation: [0, -8, -6] }, (cv, f) => {
    cv.paintHairSpike(f, '#F497BC', 'sakura_lock', 99);
  });

  // 5. Soft bouncy layered back bob curls with gentle outward-flipped ends (Haruno crest stays 100% open!)
  b.addAlphaCard('head', [-4.5, 23.3, 4.35], 'ns', 9.0, 6.2, { pivot: [0, 29.4, 4.25], rotation: [12, 0, 0] }, (cv, f) => {
    cv.paintHairSpike(f, '#EC7FAB', 'sakura_back', 100);
  });

  // 6. Tied crimson-red headband knot & graceful trailing ribbons draped outside the soft bob
  b.addBox('head', [-0.65, 29.6, 4.20], [1, 1, 1], { exactSize: [1.3, 1.10, 0.55], color: '#B91C2C', noise: 0 });
  b.addBox('head', [-1.25, 25.8, 4.45], [1, 4, 1], { exactSize: [0.85, 4.2, 0.30], color: '#D62839', noise: 0, pivot: [-0.8, 29.9, 4.45], rotation: [18, 0, -14] });
  b.addBox('head', [0.35, 25.4, 4.45], [1, 5, 1], { exactSize: [0.85, 4.8, 0.30], color: '#B01E2E', noise: 0, pivot: [0.8, 29.9, 4.45], rotation: [20, 0, 14] });

  // Sleek low crimson high-collar rim (white zipper notch visible at center front!)
  b.addBox('body', [-3.7, 23.0, -2.25], [7, 1, 5], { exactSize: [7.4, 1.35, 4.5], color: '#B91C36', noise: 0 }, (cv, f) => {
    cv.rect(f.north.x + 6, f.north.y, 2, f.north.h, '#F8FAFC');
  });

  // Canon Shippuden soft pale-rose SPLIT TWO-PANEL front apron-skirt revealing black biker shorts!
  const paintApron = (cv, f, faceKey) => {
    const face = f[faceKey];
    cv.rect(face.x, face.y + face.h - 2, face.w, 2, '#DC79A0');
  };
  b.addBox('body', [-4.15, 8.3, -2.35], [3, 5, 1], { exactSize: [3.4, 5.0, 0.75], color: '#F092B6', noise: 0, pivot: [-2.4, 13.3, -2.0], rotation: [-10, 0, 2] }, (cv, f) => paintApron(cv, f, 'north'));
  b.addBox('body', [0.75, 8.3, -2.35], [3, 5, 1], { exactSize: [3.4, 5.0, 0.75], color: '#F092B6', noise: 0, pivot: [2.4, 13.3, -2.0], rotation: [-10, 0, -2] }, (cv, f) => paintApron(cv, f, 'north'));
  b.addBox('body', [-4.15, 8.3, 1.6], [8, 5, 1], { exactSize: [8.3, 4.9, 0.75], color: '#F092B6', noise: 0, pivot: [0, 13.2, 2.0], rotation: [10, 0, 0] }, (cv, f) => paintApron(cv, f, 'south'));

  // White medical hip pouch with crisp vivid emerald-green medical cross!
  b.addBox('body', [3.7, 10.6, -1.5], [2, 3, 3], { exactSize: [1.6, 2.8, 2.8], color: '#F8FAFC', noise: 0 }, (cv, f) => {
    cv.rect(f.west.x + 2, f.west.y + 1, 2, 4, '#10B981');
    cv.rect(f.west.x + 1, f.west.y + 2, 4, 2, '#10B981');
    cv.rect(f.north.x + 1, f.north.y + 1, 2, 1, '#CBD5E1');
  });

  // CANON Shippuden PINK elbow guards with darker-rose trim straps!
  const paintElbow = (cv, f) => {
    for (const face of [f.north, f.south, f.east, f.west]) {
      cv.rect(face.x, face.y, face.w, 1, '#C94A7F');
      cv.rect(face.x, face.y + face.h - 1, face.w, 1, '#C94A7F');
    }
  };
  b.addBox('rightArm', [-8.28, 16.4, -1.5], [1, 2, 3], { exactSize: [0.6, 2.4, 2.8], color: '#EC6CA0', noise: 0 }, paintElbow);
  b.addBox('leftArm', [7.68, 16.4, -1.5], [1, 2, 3], { exactSize: [0.6, 2.4, 2.8], color: '#EC6CA0', noise: 0 }, paintElbow);

  b.finish({ w: 2.5, h: 3.3, offY: 1.45 });
}

// =========================================================================
// 7. WHITE ZETSU (white_zetsu) — ICONIC SCULPTED VENUS FLYTRAP SHELL!
// =========================================================================
{
  const b = createEntityBuilder('white_zetsu', 'geometry.naruto_white_zetsu');
  b.addBaseHumanoid({
    skin: '#E5E9F0',
    hair: '#D8DEE9',
    iris: '#FACC15',
    pupil: '#FEF08A',
    sclera: '#1E293B', // eerie dark sockets!
    mouth: '#334155',
    eyeY: 7,
    eyeHeight: 3,
    brow: '#94A3B8',
    drawBangs: false,
    hideEars: true,
    torso: '#E2E8F0',
    sleeve: '#E2E8F0',
    hand: '#CBD5E1',
    handH: 5,
    pants: '#DCE3EC',
    boots: '#2F6F4E', // moss-green plant base feet
    bootH: 4,
    closedBoots: true,
    belt: null,
    sideHairDrop: 0,
    onHead(cv, f) {
      // Sculpted eerie pale Zetsu face with organic cheek seams & sinister grin
      cv.fillShaded(f.up.x, f.up.y, f.up.w, f.up.h, '#DCE3EC', { noise: 0.08 });
      cv.fillShaded(f.south.x, f.south.y, f.south.w, f.south.h, '#CBD5E1', { noise: 0.08 });
      // Subtle organic rib lines along temples & cheeks
      cv.rect(f.north.x + 1, f.north.y + 1, 1, 14, '#CBD5E1');
      cv.rect(f.north.x + 14, f.north.y + 1, 1, 14, '#CBD5E1');
      cv.rect(f.north.x + 7, f.north.y + 1, 2, 4, '#CBD5E1');
      // Eerie curved dark grin
      cv.rect(f.north.x + 4, f.north.y + 12, 8, 2, '#1E293B');
      cv.px(f.north.x + 3, f.north.y + 11, '#334155');
      cv.px(f.north.x + 12, f.north.y + 11, '#334155');
      // Pale tooth slits in grin
      cv.px(f.north.x + 5, f.north.y + 12, '#E2E8F0');
      cv.px(f.north.x + 7, f.north.y + 12, '#E2E8F0');
      cv.px(f.north.x + 9, f.north.y + 12, '#E2E8F0');
      cv.px(f.north.x + 11, f.north.y + 12, '#E2E8F0');
    },
    onBody(cv, f) {
      // Organic vertical white-muscle striations & subtle green plant veins creeping from collar
      for (const face of [f.north, f.south]) {
        cv.rect(face.x + 7, face.y, 2, face.h, '#CBD5E1');
        cv.rect(face.x + 3, face.y + 4, 1, 12, '#C0CAD6');
        cv.rect(face.x + 12, face.y + 4, 1, 12, '#C0CAD6');
      }
      // Subtle swirling moss roots near shoulders
      cv.rect(f.north.x, f.north.y, f.north.w, 3, '#3F8F5F');
      cv.rect(f.south.x, f.south.y, f.south.w, 3, '#3F8F5F');
      cv.rect(f.east.x, f.east.y, f.east.w, 3, '#3F8F5F');
      cv.rect(f.west.x, f.west.y, f.west.w, 3, '#3F8F5F');
      // Green spiral bio-seam on abdomen
      cv.rect(f.north.x + 6, f.north.y + 12, 4, 1, '#4ADE80');
      cv.rect(f.north.x + 9, f.north.y + 13, 1, 4, '#22C55E');
      cv.rect(f.north.x + 6, f.north.y + 16, 4, 1, '#16A34A');
      cv.rect(f.north.x + 6, f.north.y + 14, 1, 2, '#15803D');
    },
  });

  // === SIGNATURE 3D VENUS FLYTRAP SHELL (cradling Zetsu's head!) ===
  const leafPaint = (cv, f) => {
    for (const face of [f.north, f.south, f.east, f.west]) {
      // Outer leaf rib veins
      cv.rect(face.x + Math.floor(face.w / 2), face.y, 1, face.h, '#14532D');
      cv.rect(face.x, face.y + face.h - 2, face.w, 2, '#166534');
      // Pale inner mouth rim along front facing edge
      cv.rect(f.east.x, f.east.y, 1, f.east.h, '#86EFAC');
    }
  };
  // Thick green organic plant collar around neck/shoulders
  b.addBox('body', [-5, 22, -3], [10, 2, 6], { color: '#2F855A', noise: 0.08 });
  // Back central curved leaf wall
  b.addBox('head', [-5, 22, 4], [10, 12, 2], { color: '#22C55E', noise: 0.1, pivot: [0, 23, 4], rotation: [14, 0, 0] }, (cv, f) => {
    cv.rect(f.south.x + 9, f.south.y, 2, f.south.h, '#14532D');
    cv.rect(f.south.x + 4, f.south.y + 4, 1, 14, '#15803D');
    cv.rect(f.south.x + 15, f.south.y + 4, 1, 14, '#15803D');
  });
  // Left & Right giant flared Venus flytrap outer shells cupping cleanly around head!
  b.addBox('head', [-7.2, 22, -4], [3, 13, 9], { color: '#2F855A', noise: 0.1, pivot: [-4.8, 23, 0], rotation: [0, -8, 16] }, leafPaint);
  b.addBox('head', [4.2, 22, -4], [3, 13, 9], { color: '#2F855A', noise: 0.1, pivot: [4.8, 23, 0], rotation: [0, 8, -16] }, leafPaint);
  // Upper curved tips curving INWARD smoothly like a real clam-shell Venus flytrap!
  b.addBox('head', [-6.4, 33.2, -3], [2, 5, 7], { color: '#4ADE80', noise: 0.1, pivot: [-5.4, 33.5, 0], rotation: [-6, 0, -28] });
  b.addBox('head', [4.4, 33.2, -3], [2, 5, 7], { color: '#4ADE80', noise: 0.1, pivot: [5.4, 33.5, 0], rotation: [-6, 0, 28] });
  // Serrated pale Venus flytrap teeth tucked flush along both open front rims!
  for (let i = 0; i < 3; i++) {
    const ty = 24.8 + i * 3.0;
    b.addBox('head', [-6.4, ty, -4.5], [1, 1, 1], { exactSize: [1.8, 1.1, 1.1], color: '#ECFDF5', pivot: [-5.8, ty, -4], rotation: [0, 22, -16] });
    b.addBox('head', [4.6, ty, -4.5], [1, 1, 1], { exactSize: [1.8, 1.1, 1.1], color: '#ECFDF5', pivot: [5.8, ty, -4], rotation: [0, -22, 16] });
  }
  // Organic plant spike crest behind shoulder
  b.addBox('body', [-4, 17, 2.2], [8, 5, 1], { color: '#16A34A', pivot: [0, 21, 2.5], rotation: [18, 0, 0] });

  b.finish({ w: 2.8, h: 3.6, offY: 1.55 });
}

// =========================================================================
// 8. UẾ THỔ CHUYỂN SINH / EDO NINJA (edo_ninja) — FULL CUSTOM SCULPT + SKIN!
// =========================================================================
{
  const b = createEntityBuilder('edo_ninja', 'geometry.naruto_edo_ninja');
  b.addBaseHumanoid({
    skin: '#B7BCC4', // pale cracked corpse ash skin
    hair: '#374151',
    iris: '#FDE68A',
    pupil: '#FFFFFF',
    sclera: '#020617', // iconic Edo Tensei black sclera!
    mouth: '#4B5563',
    eyeY: 8,
    eyeHeight: 3,
    brow: '#111827',
    torso: '#1F2937',
    sleeve: '#1F2937',
    hand: '#9CA3AF',
    handH: 6,
    cuff: '#7F1D1D',
    pants: '#111827',
    boots: '#090C12',
    bootH: 6,
    belt: '#7F1D1D',
    buckle: '#64748B',
    sideHairDrop: 9,
    onHead(cv, f) {
      // Iconic Edo Tensei paper-crack fissures across forehead & cheeks!
      const cracks = [
        [2, 5], [3, 6], [3, 7], [4, 11], [5, 12], [6, 13],
        [13, 6], [12, 7], [11, 12], [10, 13], [12, 14],
        [7, 3], [8, 4], [8, 5],
      ];
      for (const [x, y] of cracks) {
        cv.px(f.north.x + x, f.north.y + y, '#3F4652');
      }
      // Subtle floating Edo ash flecks
      cv.px(f.north.x + 1, f.north.y + 12, '#6B7280');
      cv.px(f.north.x + 14, f.north.y + 11, '#6B7280');
    },
    onBody(cv, f) {
      // Cracked sternum & tattered crimson armor sash
      cv.rect(f.north.x + 4, f.north.y + 2, 8, 2, '#991B1B');
      cv.rect(f.north.x + 5, f.north.y + 6, 6, 1, '#7F1D1D');
      cv.px(f.north.x + 7, f.north.y + 8, '#475569');
      cv.px(f.north.x + 8, f.north.y + 10, '#475569');
    },
  });

  // Wild swept-back dark Edo hair spikes
  b.addBox('head', [-4, 31, -4], [8, 2, 8], { inflate: 0.35, color: '#374151', noise: 0.1 });
  b.addBox('head', [-3.5, 25, 2.5], [7, 7, 3], { color: '#1F2937', noise: 0.1, pivot: [0, 30, 3], rotation: [20, 0, 0] });
  b.addBox('head', [-4.8, 24, -1], [1, 7, 4], { color: '#374151', pivot: [-4.3, 30, 0], rotation: [6, 0, -10] });
  b.addBox('head', [3.8, 24, -1], [1, 7, 4], { color: '#374151', pivot: [4.3, 30, 0], rotation: [6, 0, 10] });

  // Tarnished Warring-States crimson/iron samurai shoulder pauldrons & chest plates!
  for (const [bone, ox, s] of [['rightArm', -8.6, -1], ['leftArm', 3.6, 1]]) {
    b.addBox(bone, [ox, 20.5, -2.5], [5, 2, 5], { color: '#7F1D1D', pivot: [s * 5.6, 22, 0], rotation: [0, 0, s * -12] }, (cv, f) => {
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.rect(face.x, face.y + face.h - 1, face.w, 1, '#94A3B8');
      }
    });
    b.addBox(bone, [ox, 18.2, -2.5], [5, 2, 5], { color: '#991B1B', pivot: [s * 5.6, 20, 0], rotation: [0, 0, s * -16] });
  }
  // Raised iron collar & crimson chest cuirass (clean integer UV with inflate)
  b.addBox('body', [-4, 22.8, 1.8], [8, 3, 1], { inflate: 0.2, color: '#7F1D1D' });
  b.addBox('body', [-4, 16, -2.6], [8, 7, 1], { inflate: 0.2, color: '#7F1D1D', noise: 0.08 }, (cv, f) => {
    cv.rect(f.north.x + 1, f.north.y + 1, f.north.w - 2, 1, '#94A3B8');
    cv.rect(f.north.x + 1, f.north.y + 6, f.north.w - 2, 1, '#475569');
    cv.rect(f.north.x + 1, f.north.y + 11, f.north.w - 2, 1, '#475569');
  });
  // Glowing yellow Edo sealing talisman tag pinned on upper back!
  b.addBox('body', [-1.5, 16, 2.2], [3, 6, 1], { color: '#FEF08A', pivot: [0, 22, 2.4], rotation: [12, 0, 0] }, (cv, f) => {
    cv.rect(f.south.x + 2, f.south.y + 2, 2, 8, '#1E293B');
    cv.px(f.south.x + 1, f.south.y + 5, '#1E293B');
    cv.px(f.south.x + 4, f.south.y + 7, '#1E293B');
  });
  // Tattered armored waist skirt plates
  b.addBox('body', [-4.2, 7.5, -2.6], [3, 6, 1], { color: '#7F1D1D', pivot: [-3, 13.5, -2], rotation: [-10, 0, 6] });
  b.addBox('body', [1.2, 7.5, -2.6], [3, 6, 1], { color: '#7F1D1D', pivot: [3, 13.5, -2], rotation: [-10, 0, -6] });
  b.addBox('body', [-4.2, 6.5, 2.2], [8.4, 7, 1], { color: '#1F2937', pivot: [0, 13.5, 2.2], rotation: [12, 0, 0] });

  b.finish({ w: 2.8, h: 3.4, offY: 1.5 });
}
