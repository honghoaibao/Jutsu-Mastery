import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const TEX_OUT = path.join(ROOT, 'addon', 'Naruto_RP', 'textures', 'entity');
const GEO_OUT = path.join(ROOT, 'addon', 'Naruto_RP', 'models', 'entity');
fs.mkdirSync(TEX_OUT, { recursive: true });
fs.mkdirSync(GEO_OUT, { recursive: true });

// Ultra-HD 4x texel density: UV space 128x128, PNG canvas 512x512 (32x32 crisp pixels per head face!)
const UV_SIZE = 128;
const SCALE = 4;
const PNG_SIZE = UV_SIZE * SCALE;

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
  fs.writeFileSync(
    filePath,
    Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })), pngChunk('IEND', Buffer.alloc(0))])
  );
}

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
  let clip = null;

  const setClip = (r) => {
    clip = r ? { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h } : null;
  };
  const withClip = (r, fn) => {
    const prev = clip;
    setClip(r);
    fn(r);
    clip = prev;
  };

  const px = (x, y, hex, a = 255) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || yi < 0 || xi >= size || yi >= size) return;
    if (clip && (xi < clip.x0 || xi >= clip.x1 || yi < clip.y0 || yi >= clip.y1)) return;
    const [r, g, b] = hexToRgb(hex);
    const i = (yi * size + xi) * 4;
    if (a >= 255) {
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
      buf[i + 3] = 255;
    } else {
      const t = a / 255;
      buf[i] = clampByte(r * t + buf[i] * (1 - t));
      buf[i + 1] = clampByte(g * t + buf[i + 1] * (1 - t));
      buf[i + 2] = clampByte(b * t + buf[i + 2] * (1 - t));
      buf[i + 3] = 255;
    }
  };

  const rect = (x, y, w, h, hex, a = 255) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = Math.floor(x + w);
    const y1 = Math.floor(y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) px(xx, yy, hex, a);
    }
  };

  const line = (x0, y0, x1, y1, hex, thickness = 1) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const r = Math.max(0, Math.floor((thickness - 1) / 2));
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      const y = y0 + ((y1 - y0) * i) / steps;
      if (thickness <= 1) px(Math.round(x), Math.round(y), hex);
      else rect(Math.round(x) - r, Math.round(y) - r, thickness, thickness, hex);
    }
  };

  const ellipse = (cx, cy, rx, ry, hex, a = 255) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / Math.max(0.5, rx);
        const dy = (y - cy) / Math.max(0.5, ry);
        if (dx * dx + dy * dy <= 1.0) px(x, y, hex, a);
      }
    }
  };

  const strokeCircle = (cx, cy, radius, thickness, hex) => {
    const rIn = Math.max(0, radius - thickness * 0.5);
    const rOut = radius + thickness * 0.5;
    for (let y = Math.floor(cy - rOut - 1); y <= Math.ceil(cy + rOut + 1); y++) {
      for (let x = Math.floor(cx - rOut - 1); x <= Math.ceil(cx + rOut + 1); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d >= rIn && d <= rOut) px(x, y, hex);
      }
    }
  };

  const fillShaded = (x, y, w, h, baseHex, opts = {}) => {
    const { topLight = 0.07, botDark = -0.1, noise = 0.012, seed = 7, edgeDark = 0 } = opts;
    for (let dy = 0; dy < h; dy++) {
      const ny = h > 1 ? dy / (h - 1) : 0.5;
      for (let dx = 0; dx < w; dx++) {
        let amt = (1 - ny) * topLight + ny * botDark;
        if (edgeDark && (dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1)) amt += edgeDark;
        if (noise > 0) amt += (hash2(x + dx, y + dy, seed) - 0.5) * noise * 2;
        px(x + dx, y + dy, shadeHex(baseHex, amt));
      }
    }
  };

  /**
   * Natural organic anime hair strand painter (no rigid barcode stripes!).
   * Supports subtle strand drift, soft cel-shaded depth, and curved crown sheen halo.
   */
  const paintHair = (x, y, w, h, baseHex, sheenY = 0.34, opts = {}) => {
    const { drift = 0, edgeShadow = true, strandWidth = 4.2, seed = 13 } = opts;
    const hi = shadeHex(baseHex, 0.24);
    const midHi = shadeHex(baseHex, 0.11);
    const lo = shadeHex(baseHex, -0.13);
    const deepLo = shadeHex(baseHex, -0.25);
    const sheenCenter = h * sheenY;
    for (let dy = 0; dy < h; dy++) {
      const ny = h > 1 ? dy / (h - 1) : 0.5;
      const sway = Math.sin(ny * Math.PI) * drift;
      for (let dx = 0; dx < w; dx++) {
        const nx = w > 1 ? dx / (w - 1) : 0.5;
        // Organic curved strand cluster phase
        const u = dx + sway + Math.sin(ny * 4.5 + dx * 0.15) * 0.9;
        const strandIdx = Math.floor(u / strandWidth);
        const strandPos = ((u % strandWidth) + strandWidth) % strandWidth / strandWidth;
        const toneJitter = (hash2(strandIdx, 3, seed) - 0.5) * 0.08;

        let amt = (1 - ny) * 0.08 + ny * -0.16 + toneJitter;
        if (edgeShadow && (dx === 0 || dx === w - 1)) amt -= 0.06;

        let col = shadeHex(baseHex, amt);
        // Subtle crevice between hair lock clusters (soft, NOT a rigid black stripe)
        if (strandPos < 0.13) {
          col = ny > 0.55 ? deepLo : lo;
        } else if (strandPos > 0.34 && strandPos < 0.72 && h >= 10) {
          // Soft arched anime hair halo highlight
          const arch = Math.sin(nx * Math.PI) * (h * 0.07);
          const distToSheen = Math.abs(dy - (sheenCenter + arch));
          if (distToSheen < 1.35) col = hi;
          else if (distToSheen < 2.8) col = midHi;
        }
        px(x + dx, y + dy, col);
      }
    }
  };

  /**
   * Paint a tapered anime hair spike / lock onto an alpha-cutout card.
   * All pixels outside the tapered curved silhouette remain 100% transparent!
   */
  const paintHairSpike = (rectObj, baseHex, shape = 'up_back', seed = 17) => {
    const { x, y, w, h } = rectObj;
    const hi = shadeHex(baseHex, 0.26);
    const lo = shadeHex(baseHex, -0.2);
    const mid = baseHex;
    for (let dy = 0; dy < h; dy++) {
      const ny = h > 1 ? dy / (h - 1) : 0.5; // 0=top, 1=bottom
      for (let dx = 0; dx < w; dx++) {
        const nx = w > 1 ? dx / (w - 1) : 0.5; // 0=left, 1=right
        let inside = false;
        let shadeT = 0;
        if (shape === 'up_back') {
          // Root at bottom-right (front-low), curving UP & tapering sharply toward top-left (back-high)
          const t = 1 - ny; // 0=bottom root, 1=top tip
          const cx = 0.62 - Math.pow(t, 1.15) * 0.48;
          const halfW = (1 - Math.pow(t, 0.9)) * 0.44 + 0.03;
          const dist = Math.abs(nx - cx);
          inside = dist <= halfW && t <= 0.98;
          shadeT = (1 - dist / Math.max(0.05, halfW)) * 0.6 + (1 - ny) * 0.4;
        } else if (shape === 'back_sweep') {
          // Thick root on right (front side of head), sweeps gracefully left (back) tapering to a sharp point
          const t = 1 - nx; // 0=front root, 1=back tip
          const cy = 0.68 - Math.sin(t * Math.PI * 0.68) * 0.46;
          const halfH = (1 - Math.pow(t, 1.05)) * 0.42 + 0.02;
          const dist = Math.abs(ny - cy);
          inside = dist <= halfH && t <= 0.98;
          shadeT = (1 - ny) * 0.65 + (1 - t) * 0.35;
        } else if (shape === 'down_lock') {
          // Root at top, slender tapered side lock curving subtly inward at bottom tip
          const cx = 0.5 + Math.sin(ny * Math.PI * 0.7) * 0.08;
          const halfW = (1 - Math.pow(ny, 1.35)) * 0.46 + 0.02;
          const dist = Math.abs(nx - cx);
          inside = dist <= halfW && ny <= 0.98;
          shadeT = (1 - ny) * 0.55 + (1 - dist / Math.max(0.05, halfW)) * 0.45;
        } else if (shape === 'fan_up') {
          // Symmetric flame-like spike rooted at bottom, tapered cleanly to top
          const t = 1 - ny;
          const sway = (hash2(seed, 5, 3) - 0.5) * 0.16 * t;
          const cx = 0.5 + sway;
          const halfW = (1 - Math.pow(t, 0.95)) * 0.46 + 0.02;
          const dist = Math.abs(nx - cx);
          inside = dist <= halfW && t <= 0.98;
          shadeT = t * 0.45 + (1 - dist / Math.max(0.05, halfW)) * 0.55;
        } else if (shape === 'deidara_tail') {
          // Arched ponytail sweeping from top-right down-left cleanly behind head
          const t = (1 - nx) * 0.55 + ny * 0.45;
          const arcY = 0.18 + Math.pow(1 - nx, 1.15) * 0.66;
          const halfH = Math.sin(Math.min(1, t) * Math.PI * 0.92) * 0.36 + 0.04;
          const dist = Math.abs(ny - arcY);
          inside = dist <= halfH && t >= 0.0 && t <= 0.98;
          shadeT = (1 - ny) * 0.5 + (1 - Math.abs(nx - 0.5)) * 0.5;
        }
        if (inside) {
          let col = mid;
          if (shadeT > 0.78) col = hi;
          else if (shadeT > 0.56) col = shadeHex(baseHex, 0.12);
          else if (shadeT < 0.32) col = lo;
          // Crisp dark hairline outline at outer edge (very subtle anime shading)
          px(x + dx, y + dy, col);
        }
      }
    }
  };

  const paintClothFolds = (x, y, w, h, baseHex) => {
    const hi = shadeHex(baseHex, 0.08);
    const lo = shadeHex(baseHex, -0.16);
    for (let dx = 4; dx < w - 3; dx += 7) {
      rect(x + dx, y + 2, 1, Math.max(1, h - 4), lo, 180);
      rect(x + dx + 1, y + 2, 1, Math.max(1, h - 4), hi, 130);
    }
    // Soft woven sheen lines
    for (let dy = 3; dy < h - 2; dy += 8) {
      rect(x + 1, y + dy, Math.max(1, w - 2), 1, hi, 45);
    }
  };

  /**
   * Authentic Akatsuki Cloud (3-lobe swirling cloud with crisp white outline & crimson body).
   * Always automatically clipped to the current face rectangle so ZERO seams ever break!
   */
  const drawAkatsukiCloud = (cx, cy, s = 1.0, flipX = false) => {
    const dir = flipX ? -1 : 1;
    const WHITE = '#F8FAFC';
    const CRIMSON = '#D01F2E';
    const DEEP_RED = '#941120';
    const BRIGHT_RED = '#E63946';

    const lobes = [
      { ox: -3.2 * dir, oy: 0.9, rx: 3.1, ry: 2.3 },
      { ox: 0.0, oy: -1.1, rx: 3.7, ry: 2.9 },
      { ox: 3.4 * dir, oy: 1.0, rx: 3.0, ry: 2.1 },
    ];
    const pad = 1.35 * s;

    // 1) Crisp white outer border
    for (const l of lobes) {
      ellipse(cx + l.ox * s, cy + l.oy * s, l.rx * s + pad, l.ry * s + pad, WHITE);
    }
    rect(cx - 5.4 * s, cy + 0.6 * s, 10.8 * s, 2.9 * s + pad * 0.4, WHITE);

    // 2) Inner crimson fill
    for (const l of lobes) {
      ellipse(cx + l.ox * s, cy + l.oy * s, l.rx * s, l.ry * s, CRIMSON);
    }
    rect(cx - 5.1 * s, cy + 0.8 * s, 10.2 * s, 2.2 * s, CRIMSON);

    // 3) Top anime highlight lobe
    ellipse(cx - 0.5 * s * dir, cy - 2.0 * s, 2.0 * s, 0.95 * s, BRIGHT_RED);
    ellipse(cx - 3.3 * s * dir, cy + 0.2 * s, 1.3 * s, 0.8 * s, BRIGHT_RED);

    // 4) Iconic inner Akatsuki cloud curl / bottom shadow
    ellipse(cx + 0.4 * s * dir, cy + 1.8 * s, 3.2 * s, 0.85 * s, DEEP_RED);
    line(
      cx - 2.8 * s * dir,
      cy + 0.7 * s,
      cx + 1.4 * s * dir,
      cy - 0.2 * s,
      WHITE,
      Math.max(1, Math.round(0.7 * s))
    );
    ellipse(cx + 2.8 * s * dir, cy + 0.9 * s, 0.85 * s, 0.85 * s, DEEP_RED);
  };

  /**
   * Draw an authentic anime eye (sclera, crisp dark upper lash, iris ring, pupil & glossy highlight).
   */
  const drawAnimeEye = (x, y, w, h, opts = {}) => {
    const {
      sclera = '#F8FAFC',
      iris = '#111827',
      pupil = '#09090B',
      lash = '#0F172A',
      brow = null,
      glint = '#FFFFFF',
      angryDir = 0, // -1 tilts down-right (left eye), +1 tilts down-left (right eye)
      rinnegan = false,
      sharingan = false,
    } = opts;

    // Eyebrow
    if (brow) {
      if (angryDir !== 0) {
        line(x - 1, y - 3 + (angryDir > 0 ? 1 : -1), x + w, y - 3 + (angryDir > 0 ? -1 : 1), brow, 2);
      } else {
        rect(x - 1, y - 3, w + 2, 2, brow);
      }
    }
    // Dark lash top border
    rect(x - 1, y - 1, w + 2, 2, lash);
    // Sclera
    rect(x, y + 1, w, Math.max(2, h - 1), sclera);
    // Soft shadow under upper eyelid
    rect(x, y + 1, w, 1, shadeHex(sclera, -0.18));

    const cx = x + w / 2 - 0.5;
    const cy = y + h / 2 + 0.5;

    if (rinnegan) {
      strokeCircle(cx, cy, Math.max(2, h * 0.42), 1, '#4C1D95');
      strokeCircle(cx, cy, Math.max(1, h * 0.2), 1, '#581C87');
      px(cx, cy, '#1E1B4B');
      px(x + 1, y + 1, glint);
    } else if (sharingan) {
      ellipse(cx, cy, Math.max(2, h * 0.44), Math.max(2, h * 0.44), '#DC2626');
      strokeCircle(cx, cy, Math.max(1.8, h * 0.28), 1, '#09090B');
      px(cx, cy, '#09090B');
      // 3 crisp tomoe dots
      px(cx, cy - 2, '#09090B');
      px(cx - 2, cy + 1, '#09090B');
      px(cx + 2, cy + 1, '#09090B');
      px(x + 1, y + 1, glint);
    } else {
      // Iris & pupil
      const irX = Math.max(2, Math.floor(w * 0.42));
      const irY = Math.max(2, Math.floor(h * 0.52));
      ellipse(cx, cy, irX, irY, shadeHex(iris, -0.15));
      ellipse(cx, cy, Math.max(1, irX - 0.7), Math.max(1, irY - 0.6), iris);
      rect(Math.floor(cx), Math.floor(cy) - 1, 2, 2, pupil);
      px(Math.floor(cx) - 1, y + 1, glint);
    }
    // Lower crisp eye rim
    rect(x, y + h, w, 1, shadeHex(lash, 0.25), 180);
  };

  return { buf, px, rect, line, ellipse, strokeCircle, fillShaded, paintHair, paintHairSpike, paintClothFolds, drawAkatsukiCloud, drawAnimeEye, withClip };
}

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

class UVPacker {
  constructor() {
    this.used = [{ x: 0, y: 0, w: 64, h: 64 }];
  }
  overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  alloc(boxW, boxH, boxD) {
    const bw = 2 * boxD + 2 * boxW;
    const bh = boxD + boxH;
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
    throw new Error(`UVPacker overflow for ${boxW}x${boxH}x${boxD}`);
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

function createAkatsukiBuilder(id, geoIdentifier) {
  const c = makeCanvas(PNG_SIZE);
  const packer = new UVPacker();
  const bones = new Map();

  const ensureBone = (name, pivot, parent) => {
    if (!bones.has(name)) {
      bones.set(name, { name, ...(parent ? { parent } : {}), pivot, cubes: [] });
    }
    return bones.get(name);
  };
  ensureBone('waist', [0, 12, 0]);
  ensureBone('body', [0, 24, 0], 'waist');
  ensureBone('head', [0, 24, 0], 'body');
  ensureBone('rightArm', [-5, 22, 0], 'body');
  ensureBone('leftArm', [5, 22, 0], 'body');
  ensureBone('rightLeg', [-1.9, 12, 0]);
  ensureBone('leftLeg', [1.9, 12, 0]);

  const paintBox = (uv, w, h, d, baseHex, opts = {}, painter = null) => {
    const rects = boxRects(uv[0], uv[1], w, h, d);
    const faceShade = {
      up: opts.upShade ?? 0.08,
      north: opts.northShade ?? 0.02,
      east: opts.sideShade ?? -0.04,
      west: opts.sideShade ?? -0.06,
      south: opts.backShade ?? -0.07,
      down: opts.downShade ?? -0.18,
    };
    const fc = {};
    for (const [face, r] of Object.entries(rects)) {
      const sx = r.u * SCALE;
      const sy = r.v * SCALE;
      const sw = r.w * SCALE;
      const sh = r.h * SCALE;
      const fRect = { x: sx, y: sy, w: sw, h: sh };
      c.withClip(fRect, () => {
        const col = shadeHex(baseHex, faceShade[face]);
        if (opts.isHair) c.paintHair(sx, sy, sw, sh, col, opts.sheenY ?? 0.3);
        else c.fillShaded(sx, sy, sw, sh, col, { noise: opts.noise ?? 0.01, seed: uv[0] * 17 + uv[1] * 11, edgeDark: opts.edgeDark ?? 0 });
        if (opts.isCloth) c.paintClothFolds(sx, sy, sw, sh, col);
      });
      fc[face] = fRect;
    }
    if (painter) {
      painter(c, fc);
    }
  };

  /**
   * Add a sculpted cube with strict integer UV sizing (no UV smear/bleeding!).
   * Keep size values integer whenever possible for crisp pixel alignment.
   */
  const addBox = (boneName, origin, size, opts = {}, painter = null) => {
    const bone = bones.get(boneName);
    const uvW = Math.max(1, Math.round(size[0]));
    const uvH = Math.max(1, Math.round(size[1]));
    const uvD = Math.max(1, Math.round(size[2]));
    const uv = opts.uv ?? packer.alloc(uvW, uvH, uvD);
    paintBox(uv, uvW, uvH, uvD, opts.color ?? '#171923', opts, painter);
    bone.cubes.push({
      origin,
      size,
      uv,
      ...(opts.inflate ? { inflate: opts.inflate } : {}),
      ...(opts.pivot ? { pivot: opts.pivot } : {}),
      ...(opts.rotation ? { rotation: opts.rotation } : {}),
    });
  };

  /**
   * Standard Minecraft outer head shell (`hat` UV slot [32, 0], inflate: 0.45).
   * Starts 100% transparent so hair bangs/locks/hoods float cleanly with ZERO z-fighting!
   */
  const addHatLayer = (inflate = 0.45, painter = null) => {
    const uv = [32, 0];
    const rects = boxRects(uv[0], uv[1], 8, 8, 8);
    const fc = {};
    for (const [face, r] of Object.entries(rects)) {
      fc[face] = { x: r.u * SCALE, y: r.v * SCALE, w: r.w * SCALE, h: r.h * SCALE };
    }
    if (painter) painter(c, fc);
    bones.get('head').cubes.push({
      origin: [-4, 24, -4],
      size: [8, 8, 8],
      uv,
      inflate,
    });
  };

  /**
   * Thin watertight double-sided alpha-cutout slab using Per-Face UV.
   * Thickness 0.08 avoids coplanar z-fighting and GPU face culling in Bedrock RenderDragon
   * while matching the web 3D preview identically.
   * plane: 'ew' (faces left/right, size [0.08, H, D]) or 'ns' (faces front/back, size [W, H, 0.08])
   */
  const addAlphaCard = (boneName, origin, plane, w, h, opts = {}, painter = null) => {
    const bone = bones.get(boneName);
    const uw = Math.max(1, Math.round(w));
    const vh = Math.max(1, Math.round(h));
    const [u, v] = packer.allocRect(uw, vh);
    const rectObj = { x: u * SCALE, y: v * SCALE, w: uw * SCALE, h: vh * SCALE };
    if (painter) {
      c.withClip(rectObj, (f) => painter(c, f));
    }
    const CARD_T = 0.08;
    const slabOrigin =
      plane === 'ew'
        ? [+(origin[0] - CARD_T / 2).toFixed(4), origin[1], origin[2]]
        : [origin[0], origin[1], +(origin[2] - CARD_T / 2).toFixed(4)];
    const size = plane === 'ew' ? [CARD_T, h, w] : [w, h, CARD_T];
    const uvMap =
      plane === 'ew'
        ? {
            east: { uv: [u, v], uv_size: [uw, vh] },
            west: { uv: [u, v], uv_size: [uw, vh] },
          }
        : {
            north: { uv: [u, v], uv_size: [uw, vh] },
            south: { uv: [u, v], uv_size: [uw, vh] },
          };
    bone.cubes.push({
      origin: slabOrigin,
      size,
      uv: uvMap,
      ...(opts.pivot ? { pivot: opts.pivot } : {}),
      ...(opts.rotation ? { rotation: opts.rotation } : {}),
    });
  };

  const CLOAK = '#161821';
  const CLOAK_INNER = '#A31621';
  const CLOAK_RIM = '#C81E2B';
  const CLOAK_DARK = '#0E1016';
  const ZIPPER = '#CBD5E1';

  const paintBaseHumanoid = (cfg) => {
    const skin = cfg.skin;
    const hair = cfg.hair;
    const ringColor = cfg.ringColor ?? '#FACC15';
    const ringHand = cfg.ringHand ?? 'right';
    const nailColor = cfg.nailColor ?? '#3B0764';

    // 1. HEAD (32x32 crisp pixels per face!)
    addBox('head', [-4, 24, -4], [8, 8, 8], { uv: [0, 0], color: skin, noise: 0.008 }, (cv, fc) => {
      // Hair base covering crown, back & sides (natural soft hairline instead of razor-straight horizontal cut!)
      cv.withClip(fc.up, (f) => cv.paintHair(f.x, f.y, f.w, f.h, hair, 0.44, { strandWidth: 4.5, drift: 1.5 }));
      cv.withClip(fc.south, (f) => cv.paintHair(f.x, f.y, f.w, f.h, shadeHex(hair, -0.06), 0.34, { strandWidth: 4.5, drift: -1.0 }));
      cv.withClip(fc.east, (f) => {
        if (!cfg.noSideHairBase) {
          cv.paintHair(f.x, f.y, f.w, 18, hair, 0.32, { drift: 1.8 });
          // Tapered sideburn hugging front cheek edge + soft curve over ear
          cv.paintHair(f.x + 22, f.y + 12, 10, 12, hair, 0.4, { drift: 1.0 });
          cv.paintHair(f.x, f.y + 12, 12, 18, shadeHex(hair, -0.06), 0.38, { drift: -1.2 });
        }
        // Subtle ear accent tucked behind sideburn
        if (!cfg.hideEars) {
          cv.rect(f.x + 13, f.y + 17, 5, 7, shadeHex(skin, -0.08));
          cv.rect(f.x + 15, f.y + 19, 2, 3, shadeHex(skin, -0.24));
        }
      });
      cv.withClip(fc.west, (f) => {
        if (!cfg.noSideHairBase) {
          cv.paintHair(f.x, f.y, f.w, 18, shadeHex(hair, -0.04), 0.32, { drift: -1.8 });
          cv.paintHair(f.x, f.y + 12, 10, 12, shadeHex(hair, -0.04), 0.4, { drift: -1.0 });
          cv.paintHair(f.x + 20, f.y + 12, 12, 18, shadeHex(hair, -0.08), 0.38, { drift: 1.2 });
        }
        if (!cfg.hideEars) {
          cv.rect(f.x + 14, f.y + 17, 5, 7, shadeHex(skin, -0.1));
          cv.rect(f.x + 15, f.y + 19, 2, 3, shadeHex(skin, -0.26));
        }
      });

      // Front face (clipped strictly to fc.north = 32x32)
      cv.withClip(fc.north, (f) => {
        // Subtle jawline & neck shadow
        cv.rect(f.x, f.y + 29, f.w, 3, shadeHex(skin, -0.14));
        cv.rect(f.x + 1, f.y + 30, f.w - 2, 2, shadeHex(skin, -0.22));
        // Hair fringe across forehead
        if (!cfg.noDefaultFringe) {
          cv.paintHair(f.x, f.y, f.w, 8, hair, 0.38, { drift: 1.2, edgeShadow: false });
          // Soft ambient occlusion under hairline
          cv.rect(f.x, f.y + 8, f.w, 1, shadeHex(skin, -0.2), 140);
        }

        // Custom nose shadow
        cv.rect(f.x + 15, f.y + 21, 2, 2, shadeHex(skin, -0.18), 160);
        cv.px(f.x + 16, f.y + 22, shadeHex(skin, -0.32), 150);

        if (cfg.facePainter) {
          cfg.facePainter(cv, f);
        } else {
          cv.drawAnimeEye(f.x + 5, f.y + 15, 7, 5, { iris: cfg.eyeColor ?? '#111827', brow: shadeHex(hair, -0.2) });
          cv.drawAnimeEye(f.x + 20, f.y + 15, 7, 5, { iris: cfg.eyeColor ?? '#111827', brow: shadeHex(hair, -0.2) });
          cv.rect(f.x + 12, f.y + 25, 8, 2, shadeHex(skin, -0.3));
        }

        // Rogue-ninja scratched forehead protector
        if (cfg.crossedHeadband) {
          cv.rect(f.x, f.y + 6, f.w, 6, '#1E293B');
          cv.rect(f.x, f.y + 6, f.w, 1, '#334155');
          cv.rect(f.x, f.y + 11, f.w, 1, '#0F172A');
          // Brushed steel plate
          cv.fillShaded(f.x + 6, f.y + 7, 20, 4, '#B8C4D4', { topLight: 0.16, botDark: -0.14 });
          cv.rect(f.x + 6, f.y + 7, 20, 1, '#E2E8F0');
          // Rivets
          cv.px(f.x + 7, f.y + 8, '#334155');
          cv.px(f.x + 7, f.y + 10, '#334155');
          cv.px(f.x + 24, f.y + 8, '#334155');
          cv.px(f.x + 24, f.y + 10, '#334155');
          // Village emblem hint + rogue diagonal slash!
          cv.rect(f.x + 14, f.y + 8, 4, 2, '#64748B');
          cv.line(f.x + 7, f.y + 9, f.x + 24, f.y + 9, '#0F172A', 1);
          cv.line(f.x + 8, f.y + 8, f.x + 23, f.y + 10, '#1E293B', 1);
        }
      });

      if (cfg.crossedHeadband) {
        cv.withClip(fc.east, (f) => {
          cv.rect(f.x, f.y + 6, f.w, 6, '#1E293B');
          cv.rect(f.x, f.y + 6, f.w, 1, '#334155');
        });
        cv.withClip(fc.west, (f) => {
          cv.rect(f.x, f.y + 6, f.w, 6, '#1E293B');
          cv.rect(f.x, f.y + 6, f.w, 1, '#334155');
        });
        cv.withClip(fc.south, (f) => {
          cv.rect(f.x, f.y + 6, f.w, 6, '#1E293B');
          // Tied headband knot tails
          cv.rect(f.x + 12, f.y + 7, 8, 4, '#334155');
          cv.rect(f.x + 11, f.y + 11, 4, 9, '#1E293B');
          cv.rect(f.x + 17, f.y + 11, 4, 8, '#1E293B');
        });
      }
    });

    // 2. BODY (Akatsuki Cloak Torso — clean crimson inner lining, silver zipper, authentic fluffy clouds!)
    addBox('body', [-4, 12, -2], [8, 12, 4], { uv: [16, 16], color: CLOAK, isCloth: true }, (cv, fc) => {
      cv.withClip(fc.north, (f) => {
        // V-shaped open crimson collar & dark mesh shirt peek
        cv.rect(f.x + 12, f.y, 8, 7, shadeHex(skin, -0.1));
        cv.rect(f.x + 12, f.y + 1, 8, 5, '#1E293B');
        // Diagonal mesh grid
        for (let i = 0; i < 8; i += 2) {
          cv.px(f.x + 12 + i, f.y + 2, '#0F172A');
          cv.px(f.x + 13 + i, f.y + 4, '#0F172A');
        }
        // Thick crimson inner placket edges framing zipper
        cv.rect(f.x + 13, f.y + 5, 2, f.h - 5, CLOAK_INNER);
        cv.rect(f.x + 17, f.y + 5, 2, f.h - 5, CLOAK_INNER);
        // Silver zipper teeth line
        cv.rect(f.x + 15, f.y + 5, 2, f.h - 5, '#262936');
        for (let zy = 6; zy < f.h; zy += 3) {
          cv.px(f.x + 15, f.y + zy, ZIPPER);
          cv.px(f.x + 16, f.y + zy + 1, '#94A3B8');
        }
        // Red chin toggle / clasp
        cv.rect(f.x + 13, f.y + 5, 6, 2, CLOAK_RIM);

        // Two crisp Akatsuki clouds (clipped neatly inside torso!)
        cv.drawAkatsukiCloud(f.x + 7, f.y + 17, 1.0, false);
        cv.drawAkatsukiCloud(f.x + 25, f.y + 34, 0.95, true);
      });

      cv.withClip(fc.south, (f) => {
        // Tailored back seam
        cv.rect(f.x + 15, f.y, 2, f.h, CLOAK_DARK);
        cv.drawAkatsukiCloud(f.x + 10, f.y + 14, 1.15, false);
        cv.drawAkatsukiCloud(f.x + 24, f.y + 31, 1.05, true);
      });

      cv.withClip(fc.east, (f) => {
        cv.drawAkatsukiCloud(f.x + 8, f.y + 26, 0.85, false);
      });
      cv.withClip(fc.west, (f) => {
        cv.drawAkatsukiCloud(f.x + 8, f.y + 20, 0.85, true);
      });

      cv.withClip(fc.up, (f) => {
        cv.rect(f.x + 2, f.y + 2, f.w - 4, f.h - 4, CLOAK_INNER);
      });

      if (cfg.bodyOverlay) cfg.bodyOverlay(cv, fc);
    });

    // 3. ARMS (Billowing sleeves, crimson cuff lining, painted nails & Akatsuki Ring!)
    const paintArm = (cv, fc, side) => {
      const hasRing = side === ringHand;
      for (const faceKey of ['north', 'south', 'east', 'west']) {
        cv.withClip(fc[faceKey], (f) => {
          // Hand skin (bottom 8px = 2 units)
          cv.fillShaded(f.x, f.y + f.h - 9, f.w, 9, skin, { topLight: 0.04, botDark: -0.1 });
          // Sleeve inner crimson cuff shadow + dark rim
          cv.rect(f.x, f.y + f.h - 11, f.w, 2, CLOAK_INNER);
          cv.rect(f.x, f.y + f.h - 12, f.w, 1, CLOAK_DARK);
          // Painted dark nail polish tips on bottom edge
          for (let nx = 2; nx < f.w - 1; nx += 4) {
            cv.rect(f.x + nx, f.y + f.h - 2, 2, 2, nailColor);
          }
          if (hasRing && faceKey === 'north') {
            cv.rect(f.x + 6, f.y + f.h - 5, 4, 2, '#E2E8F0');
            cv.rect(f.x + 7, f.y + f.h - 5, 2, 2, ringColor);
          }
        });
      }
      cv.withClip(fc.down, (f) => {
        cv.fillShaded(f.x, f.y, f.w, f.h, shadeHex(skin, -0.12));
        if (cfg.handPalmPainter && side === 'right') cfg.handPalmPainter(cv, f);
      });
      cv.withClip(fc.east, (f) => cv.drawAkatsukiCloud(f.x + 8, f.y + 18, 0.85, side === 'left'));
      cv.withClip(fc.west, (f) => cv.drawAkatsukiCloud(f.x + 8, f.y + 18, 0.85, side !== 'left'));
      cv.withClip(fc.north, (f) => cv.drawAkatsukiCloud(f.x + 8, f.y + 14, 0.78, side === 'left'));
    };
    addBox('rightArm', [-8, 12, -2], [4, 12, 4], { uv: [40, 16], color: CLOAK, isCloth: true }, (cv, fc) => paintArm(cv, fc, 'right'));
    addBox('leftArm', [4, 12, -2], [4, 12, 4], { uv: [32, 48], color: CLOAK, isCloth: true }, (cv, fc) => paintArm(cv, fc, 'left'));

    // 4. LEGS (Akatsuki Cloak lower skirt overhang, dark ninja pants, white shin wraps & sandals!)
    const paintLeg = (cv, fc, isRight) => {
      for (const faceKey of ['north', 'south', 'east', 'west']) {
        cv.withClip(fc[faceKey], (f) => {
          // Cloak upper wrap (clean, NO stray dots!)
          cv.fillShaded(f.x, f.y, f.w, 18, CLOAK, { topLight: 0.04, botDark: -0.12 });
          cv.paintClothFolds(f.x, f.y, f.w, 18, CLOAK);
          // Bottom hem shadow
          cv.rect(f.x, f.y + 17, f.w, 2, CLOAK_DARK);
          // Dark shinobi trousers
          cv.fillShaded(f.x, f.y + 19, f.w, 13, '#1E2433');
          // White bandage wrap on right shin (classic anime touch)
          if (isRight) {
            cv.fillShaded(f.x, f.y + 23, f.w, 5, '#E2E8F0');
            cv.line(f.x, f.y + 24, f.x + f.w - 1, f.y + 26, '#94A3B8', 1);
          }
          // Shinobi sandal cuff + exposed toes
          cv.fillShaded(f.x, f.y + 32, f.w, 16, '#141B29');
          cv.rect(f.x, f.y + 32, f.w, 2, '#334155');
          // Sole
          cv.rect(f.x, f.y + 46, f.w, 2, '#090D16');
        });
      }
      cv.withClip(fc.north, (f) => {
        // Sandal ankle strap + open toes
        cv.fillShaded(f.x + 3, f.y + 40, 10, 6, skin);
        cv.rect(f.x + 3, f.y + 41, 10, 1, '#1E293B');
        cv.rect(f.x + 7, f.y + 42, 2, 4, '#1E293B');
        cv.rect(f.x, f.y + 46, f.w, 2, '#090D16');
        // Vertical crimson trim peeking down center inner leg
        if (isRight) cv.rect(f.x + f.w - 2, f.y, 2, 18, CLOAK_INNER);
        else cv.rect(f.x, f.y, 2, 18, CLOAK_INNER);
      });
    };
    addBox('rightLeg', [-3.9, 0, -2], [4, 12, 4], { uv: [0, 16], color: CLOAK_DARK }, (cv, fc) => paintLeg(cv, fc, true));
    addBox('leftLeg', [-0.1, 0, -2], [4, 12, 4], { uv: [16, 48], color: CLOAK_DARK }, (cv, fc) => paintLeg(cv, fc, false));

    // 5. SCULPTED OPEN 3-WALL HIGH AKATSUKI COLLAR (Left, Right, Back — never blocks chin/face!)
    const paintCollarWall = (cv, fc) => {
      for (const faceKey of ['north', 'south', 'east', 'west', 'up']) {
        cv.withClip(fc[faceKey], (f) => {
          cv.rect(f.x, f.y, f.w, Math.max(2, Math.round(f.h * 0.25)), CLOAK_RIM);
        });
      }
    };
    // Back collar wall
    addBox('body', [-5, 22, 2], [10, 4, 1], { color: CLOAK, isCloth: true }, (cv, fc) => {
      paintCollarWall(cv, fc);
      cv.withClip(fc.north, (f) => cv.fillShaded(f.x, f.y, f.w, f.h, CLOAK_INNER));
    });
    // Left collar flap
    addBox('body', [4, 22, -2], [1, 4, 5], { color: CLOAK, isCloth: true }, (cv, fc) => {
      paintCollarWall(cv, fc);
      cv.withClip(fc.east, (f) => cv.fillShaded(f.x, f.y, f.w, f.h, CLOAK_INNER));
    });
    // Right collar flap
    addBox('body', [-5, 22, -2], [1, 4, 5], { color: CLOAK, isCloth: true }, (cv, fc) => {
      paintCollarWall(cv, fc);
      cv.withClip(fc.west, (f) => cv.fillShaded(f.x, f.y, f.w, f.h, CLOAK_INNER));
    });

    // 6. LOWER ROBE SKIRT (integer 8x7x4 + tiny inflate=0.35 -> zero UV stretch, clouds clipped cleanly!)
    addBox('body', [-4, 5, -2], [8, 7, 4], { color: CLOAK, isCloth: true, inflate: 0.35 }, (cv, fc) => {
      cv.withClip(fc.north, (f) => {
        cv.rect(f.x + 14, f.y, 1, f.h, CLOAK_INNER);
        cv.rect(f.x + 17, f.y, 1, f.h, CLOAK_INNER);
        cv.rect(f.x + 15, f.y, 2, f.h, CLOAK_DARK);
        cv.drawAkatsukiCloud(f.x + 7, f.y + 15, 0.9, false);
        cv.drawAkatsukiCloud(f.x + 25, f.y + 10, 0.85, true);
        cv.rect(f.x, f.y + f.h - 2, f.w, 2, CLOAK_DARK);
      });
      cv.withClip(fc.south, (f) => {
        cv.rect(f.x + 15, f.y, 2, f.h, CLOAK_DARK);
        cv.drawAkatsukiCloud(f.x + 8, f.y + 12, 0.95, true);
        cv.drawAkatsukiCloud(f.x + 24, f.y + 16, 0.9, false);
        cv.rect(f.x, f.y + f.h - 2, f.w, 2, CLOAK_DARK);
      });
      cv.withClip(fc.east, (f) => cv.drawAkatsukiCloud(f.x + 8, f.y + 14, 0.78, false));
      cv.withClip(fc.west, (f) => cv.drawAkatsukiCloud(f.x + 8, f.y + 14, 0.78, true));
    });
  };

  const finalize = () => {
    const texPath = path.join(TEX_OUT, `${id}.png`);
    const geoPath = path.join(GEO_OUT, `${id}.geo.json`);
    writeRgbaPng(texPath, PNG_SIZE, PNG_SIZE, c.buf);
    const geo = {
      format_version: '1.12.0',
      'minecraft:geometry': [
        {
          description: {
            identifier: geoIdentifier,
            texture_width: UV_SIZE,
            texture_height: UV_SIZE,
            visible_bounds_width: 3.0,
            visible_bounds_height: 3.6,
            visible_bounds_offset: [0, 1.5, 0],
          },
          bones: [...bones.values()],
        },
      ],
    };
    fs.writeFileSync(geoPath, JSON.stringify(geo, null, 2) + '\n', 'utf8');
    const cubeCount = [...bones.values()].reduce((s, b) => s + b.cubes.length, 0);
    return { id, cubeCount };
  };

  return { addBox, addHatLayer, addAlphaCard, paintBaseHumanoid, finalize };
}

// Helper to paint tapered pointed anime bangs onto any face rectangle (transparent between locks!)
function paintBangs(cv, f, baseHex, locks, seed = 21) {
  const hi = shadeHex(baseHex, 0.22);
  const lo = shadeHex(baseHex, -0.18);
  for (const lock of locks) {
    const { x0, x1, yTop = 0, yBot, curve = 0 } = lock;
    const width = Math.max(1, x1 - x0);
    const height = Math.max(1, yBot - yTop);
    for (let dy = 0; dy < height; dy++) {
      const t = dy / Math.max(1, height - 1); // 0=root, 1=tip
      const cx = (x0 + x1) * 0.5 + Math.pow(t, 1.35) * curve;
      const halfW = (width * 0.5) * (1 - Math.pow(t, 1.25)) + 0.35;
      for (let xx = Math.floor(cx - halfW); xx <= Math.ceil(cx + halfW); xx++) {
        if (xx < f.x || xx >= f.x + f.w) continue;
        const dist = Math.abs(xx - cx) / Math.max(0.5, halfW);
        let col = baseHex;
        if (t > 0.7 || dist > 0.78) col = lo;
        else if (t > 0.18 && t < 0.42 && dist < 0.45) col = hi;
        else if (hash2(xx, dy, seed) > 0.85) col = shadeHex(baseHex, 0.08);
        cv.px(xx, f.y + yTop + dy, col);
      }
    }
  }
}

function paintHatShell(cv, fc, hair, opts = {}) {
  const {
    top = true,
    back = true,
    sides = true,
    sideTopHeight = 14,
    sideFrontDip = 20,
    backEdgeTaper = true,
    drift = 1.4,
    seed = 31,
  } = opts;
  if (top) {
    cv.withClip(fc.up, (f) => cv.paintHair(f.x, f.y, f.w, f.h, hair, 0.42, { strandWidth: 4.5, drift, seed }));
  }
  if (back) {
    cv.withClip(fc.south, (f) => {
      if (!backEdgeTaper) {
        cv.paintHair(f.x, f.y, f.w, f.h, shadeHex(hair, -0.05), 0.32, { strandWidth: 4.5, drift: -drift, seed });
      } else {
        cv.paintHair(f.x, f.y, f.w, f.h - 4, shadeHex(hair, -0.05), 0.32, { strandWidth: 4.5, drift: -drift, seed });
        // Jagged natural lower nape tips instead of hard flat horizontal box edge
        paintBangs(cv, f, shadeHex(hair, -0.08), [
          { x0: f.x + 1, x1: f.x + 7, yTop: f.h - 8, yBot: f.h - 1, curve: -0.5 },
          { x0: f.x + 6, x1: f.x + 14, yTop: f.h - 9, yBot: f.h, curve: 0.4 },
          { x0: f.x + 13, x1: f.x + 21, yTop: f.h - 8, yBot: f.h, curve: -0.3 },
          { x0: f.x + 20, x1: f.x + 27, yTop: f.h - 9, yBot: f.h - 1, curve: 0.5 },
          { x0: f.x + 25, x1: f.x + 31, yTop: f.h - 8, yBot: f.h - 2, curve: 0.6 },
        ], seed + 3);
      }
    });
  }
  if (sides) {
    cv.withClip(fc.east, (f) => {
      cv.paintHair(f.x, f.y, f.w, sideTopHeight, hair, 0.32, { drift, seed });
      // Tapered back & front locks cradling the ear smoothly
      paintBangs(cv, f, shadeHex(hair, -0.04), [
        { x0: f.x, x1: f.x + 11, yTop: 6, yBot: f.h - 3, curve: -1.0 },
        { x0: f.x + 23, x1: f.x + 32, yTop: 5, yBot: sideFrontDip, curve: 1.5 },
      ], seed + 5);
    });
    cv.withClip(fc.west, (f) => {
      cv.paintHair(f.x, f.y, f.w, sideTopHeight, shadeHex(hair, -0.03), 0.32, { drift: -drift, seed });
      paintBangs(cv, f, shadeHex(hair, -0.06), [
        { x0: f.x + 21, x1: f.x + 32, yTop: 6, yBot: f.h - 3, curve: 1.0 },
        { x0: f.x, x1: f.x + 9, yTop: 5, yBot: sideFrontDip, curve: -1.5 },
      ], seed + 7);
    });
  }
}

const BOSS_BUILDERS = [
  // 1. Pain (Tendo — Rinnegan rings, piercings, swept spiky orange hair & black chakra rod!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_pain', 'geometry.naruto_akatsuki_pain');
    const HAIR = '#EA580C';
    b.paintBaseHumanoid({
      skin: '#E6B998',
      hair: HAIR,
      ringColor: '#C084FC',
      ringHand: 'right',
      nailColor: '#312E81',
      crossedHeadband: true,
      facePainter: (cv, f) => {
        cv.drawAnimeEye(f.x + 4, f.y + 15, 8, 6, { sclera: '#DDD6FE', rinnegan: true, brow: '#9A3412', angryDir: -1 });
        cv.drawAnimeEye(f.x + 20, f.y + 15, 8, 6, { sclera: '#DDD6FE', rinnegan: true, brow: '#9A3412', angryDir: 1 });
        cv.rect(f.x + 12, f.y + 20, 2, 2, '#18181B');
        cv.px(f.x + 12, f.y + 20, '#52525B');
        cv.rect(f.x + 18, f.y + 20, 2, 2, '#18181B');
        cv.px(f.x + 18, f.y + 20, '#52525B');
        cv.rect(f.x + 12, f.y + 22, 8, 1, '#52525B', 100);
        cv.rect(f.x + 12, f.y + 25, 8, 1, '#7C2D12');
        cv.rect(f.x + 10, f.y + 27, 2, 2, '#18181B');
        cv.rect(f.x + 15, f.y + 27, 2, 2, '#18181B');
        cv.rect(f.x + 20, f.y + 27, 2, 2, '#18181B');
      },
    });
    // Zero-z-fighting outer hat layer with jagged Yahiko bangs draping over headband!
    b.addHatLayer(0.45, (cv, fc) => {
      paintHatShell(cv, fc, HAIR, { sideTopHeight: 13, sideFrontDip: 21, drift: 1.5, seed: 11 });
      cv.withClip(fc.north, (f) => {
        paintBangs(cv, f, HAIR, [
          { x0: f.x + 0, x1: f.x + 7, yTop: 0, yBot: 17, curve: -1.5 },
          { x0: f.x + 5, x1: f.x + 11, yTop: 0, yBot: 12, curve: -0.6 },
          { x0: f.x + 12, x1: f.x + 19, yTop: 0, yBot: 14, curve: 0.4 },
          { x0: f.x + 20, x1: f.x + 26, yTop: 0, yBot: 12, curve: 0.8 },
          { x0: f.x + 25, x1: f.x + 32, yTop: 0, yBot: 17, curve: 1.4 },
        ], 12);
      });
    });
    // 5 sleek, tapered, outward/backward-swept orange hair spikes (alpha-cutout cards!)
    b.addAlphaCard('head', [0, 31.6, -2.5], 'ew', 6, 4.2, { rotation: [10, 0, 0], pivot: [0, 32, 0] }, (cv, f) => {
      cv.paintHairSpike(f, '#F97316', 'back_sweep', 1);
    });
    b.addAlphaCard('head', [-2.2, 31.2, -2.0], 'ew', 5.5, 4.0, { rotation: [6, 12, -28], pivot: [-2, 31.5, 0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 2);
    });
    b.addAlphaCard('head', [2.2, 31.2, -2.0], 'ew', 5.5, 4.0, { rotation: [6, -12, 28], pivot: [2, 31.5, 0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 3);
    });
    b.addAlphaCard('head', [-4.6, 26.5, -1.5], 'ew', 4.5, 3.6, { rotation: [0, 26, -34], pivot: [-4, 28, 0] }, (cv, f) => {
      cv.paintHairSpike(f, '#C2410C', 'back_sweep', 4);
    });
    b.addAlphaCard('head', [4.6, 26.5, -1.5], 'ew', 4.5, 3.6, { rotation: [0, -26, 34], pivot: [4, 28, 0] }, (cv, f) => {
      cv.paintHairSpike(f, '#C2410C', 'back_sweep', 5);
    });
    // Properly gripped black chakra receiver rod extending cleanly out of right hand
    b.addBox('rightArm', [-7, 13, -7], [1, 1, 11], { color: '#18181B', rotation: [18, 0, 0], pivot: [-6.5, 13.5, -1] }, (cv, fc) => {
      for (const fk of ['east', 'west', 'up', 'down']) {
        cv.withClip(fc[fk], (f) => {
          cv.rect(f.x, f.y, f.w, 1, '#52525B');
          cv.rect(f.x + f.w - 3, f.y, 3, f.h, '#94A3B8');
        });
      }
    });
    return b.finalize();
  },

  // 2. Konan (Paper Angel — sleek blue bob, back bun, layered origami paper rose & feathered wings!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_konan', 'geometry.naruto_akatsuki_konan');
    const HAIR = '#3B4F9A';
    b.paintBaseHumanoid({
      skin: '#F5DCD0',
      hair: HAIR,
      ringColor: '#F8FAFC',
      ringHand: 'right',
      nailColor: '#EA580C',
      facePainter: (cv, f) => {
        cv.rect(f.x + 4, f.y + 13, 8, 2, '#94A3D8', 140);
        cv.rect(f.x + 20, f.y + 13, 8, 2, '#94A3D8', 140);
        cv.drawAnimeEye(f.x + 5, f.y + 15, 7, 5, { iris: '#F59E0B', brow: '#2B3A75' });
        cv.drawAnimeEye(f.x + 20, f.y + 15, 7, 5, { iris: '#F59E0B', brow: '#2B3A75' });
        cv.rect(f.x + 13, f.y + 25, 6, 2, '#E11D48', 180);
        cv.rect(f.x + 15, f.y + 27, 2, 2, '#38BDF8');
      },
    });
    // Graceful blue bob with soft face-framing cheek locks (no bulky square earmuffs!)
    b.addHatLayer(0.45, (cv, fc) => {
      paintHatShell(cv, fc, HAIR, { sideTopHeight: 15, sideFrontDip: 29, drift: 0.9, seed: 22 });
      cv.withClip(fc.north, (f) => {
        paintBangs(cv, f, HAIR, [
          { x0: f.x + 0, x1: f.x + 6, yTop: 0, yBot: 29, curve: 0.8 },
          { x0: f.x + 4, x1: f.x + 13, yTop: 0, yBot: 13, curve: -1.4 },
          { x0: f.x + 12, x1: f.x + 18, yTop: 0, yBot: 11, curve: 0.3 },
          { x0: f.x + 17, x1: f.x + 27, yTop: 0, yBot: 13, curve: 1.5 },
          { x0: f.x + 26, x1: f.x + 32, yTop: 0, yBot: 29, curve: -0.8 },
        ], 23);
      });
    });
    // Classic Konan hair bun tucked cleanly at the back of the head (shaded layered strands, no hollow ring)
    b.addBox('head', [-1.9, 26.2, 3.6], [3.8, 3.8, 1.9], { color: '#2F3F7A', isHair: true }, (cv, fc) => {
      cv.withClip(fc.south, (f) => {
        const cx = f.x + f.w / 2;
        const cy = f.y + f.h / 2;
        cv.fillShaded(f.x, f.y, f.w, f.h, '#314280', { topLight: 0.14, botDark: -0.22 });
        cv.ellipse(cx, cy, f.w * 0.44, f.h * 0.44, '#3B4F9A');
        cv.ellipse(cx - 0.8, cy - 1.2, f.w * 0.30, f.h * 0.24, '#566EC4');
        cv.ellipse(cx + 0.5, cy + 1.4, f.w * 0.26, f.h * 0.18, '#253264');
        // Subtle spiral twist lines inside the bun
        cv.strokeCircle(cx, cy, 4.2, 1, '#253264');
        cv.strokeCircle(cx - 0.4, cy - 0.6, 2.5, 1, '#6C84D6');
      });
      for (const fk of ['east', 'west', 'up', 'down']) {
        cv.withClip(fc[fk], (f) => {
          cv.fillShaded(f.x, f.y, f.w, f.h, '#2B3A75', { topLight: 0.12, botDark: -0.2 });
          cv.rect(f.x, f.y, f.w, 2, '#1E293B'); // dark hair band hugging head
        });
      }
      cv.withClip(fc.north, (f) => cv.rect(f.x, f.y, f.w, f.h, '#1E2A55'));
    });
    // Layered Origami Paper Rose nestled cleanly on her left temple hair
    b.addAlphaCard('head', [1.5, 27.6, -4.55], 'ns', 3.0, 3.0, { rotation: [0, -10, 8], pivot: [3.0, 29.1, -4.5] }, (cv, f) => {
      const cx = f.x + f.w / 2;
      const cy = f.y + f.h / 2;
      // Outer folded paper petals
      cv.ellipse(cx, cy - 3.1, 2.8, 3.0, '#E0F2FE');
      cv.ellipse(cx + 3.0, cy - 1.0, 2.8, 2.7, '#F8FAFC');
      cv.ellipse(cx - 3.0, cy - 1.0, 2.8, 2.7, '#E2E8F0');
      cv.ellipse(cx + 2.0, cy + 2.6, 2.6, 2.6, '#CBD5E1');
      cv.ellipse(cx - 2.0, cy + 2.6, 2.6, 2.6, '#F1F5F9');
      // Inner layered spiral petals
      cv.ellipse(cx, cy, 2.7, 2.7, '#FFFFFF');
      cv.strokeCircle(cx, cy, 2.0, 1, '#93C5FD');
      cv.ellipse(cx, cy, 1.15, 1.15, '#60A5FA');
    });
    // Pleated feathered Origami Angel Wings
    const paintWing = (cv, fc) => {
      for (const fk of ['north', 'south']) {
        cv.withClip(fc[fk], (f) => {
          cv.fillShaded(f.x, f.y, f.w, f.h, '#F1F5F9', { topLight: 0.1, botDark: -0.18 });
          for (let fx = 0; fx < f.w; fx += 6) {
            cv.line(f.x + fx, f.y, f.x + fx + 3, f.y + f.h - 1, '#94A3B8', 1);
            cv.line(f.x + fx + 1, f.y, f.x + fx + 4, f.y + f.h - 1, '#FFFFFF', 1);
          }
          cv.rect(f.x, f.y + f.h - 2, f.w, 2, '#CBD5E1');
        });
      }
    };
    b.addBox('body', [1, 16, 2], [10, 6, 1], { color: '#E2E8F0', rotation: [0, -16, 20], pivot: [1, 19, 2] }, paintWing);
    b.addBox('body', [3, 12, 2], [8, 4, 1], { color: '#CBD5E1', rotation: [0, -12, 10], pivot: [3, 14, 2] }, paintWing);
    b.addBox('body', [-11, 16, 2], [10, 6, 1], { color: '#E2E8F0', rotation: [0, 16, -20], pivot: [-1, 19, 2] }, paintWing);
    b.addBox('body', [-11, 12, 2], [8, 4, 1], { color: '#CBD5E1', rotation: [0, 12, -10], pivot: [-3, 14, 2] }, paintWing);
    return b.finalize();
  },

  // 3. Itachi Uchiha (3-Tomoe Sharingan, parted raven bangs, sleek cheek locks & low tied ponytail!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_itachi', 'geometry.naruto_akatsuki_itachi');
    const HAIR = '#151822';
    b.paintBaseHumanoid({
      skin: '#EDD2BC',
      hair: HAIR,
      ringColor: '#DC2626',
      ringHand: 'right',
      nailColor: '#312E81',
      crossedHeadband: true,
      facePainter: (cv, f) => {
        cv.drawAnimeEye(f.x + 4, f.y + 15, 8, 6, { sharingan: true, brow: '#09090B', angryDir: -1 });
        cv.drawAnimeEye(f.x + 20, f.y + 15, 8, 6, { sharingan: true, brow: '#09090B', angryDir: 1 });
        cv.line(f.x + 11, f.y + 20, f.x + 9, f.y + 25, '#9C705B', 1);
        cv.line(f.x + 20, f.y + 20, f.x + 22, f.y + 25, '#9C705B', 1);
        cv.rect(f.x + 12, f.y + 26, 8, 1, '#8A5F4B');
      },
      bodyOverlay: (cv, fc) => {
        cv.withClip(fc.north, (f) => {
          cv.line(f.x + 13, f.y, f.x + 16, f.y + 4, '#CBD5E1', 1);
          cv.line(f.x + 19, f.y, f.x + 16, f.y + 4, '#CBD5E1', 1);
          cv.rect(f.x + 15, f.y + 3, 2, 2, '#94A3B8');
        });
      },
    });
    // Iconic sleek center-parted raven Uchiha bangs draping over headband corners
    b.addHatLayer(0.45, (cv, fc) => {
      paintHatShell(cv, fc, HAIR, { sideTopHeight: 14, sideFrontDip: 27, drift: 0.7, seed: 33 });
      cv.withClip(fc.north, (f) => {
        paintBangs(cv, f, HAIR, [
          { x0: f.x + 0, x1: f.x + 6, yTop: 0, yBot: 31, curve: 0.6 },
          { x0: f.x + 4, x1: f.x + 13, yTop: 0, yBot: 14, curve: -2.0 },
          { x0: f.x + 19, x1: f.x + 28, yTop: 0, yBot: 14, curve: 2.0 },
          { x0: f.x + 26, x1: f.x + 32, yTop: 0, yBot: 31, curve: -0.6 },
        ], 34);
      });
    });
    // Slender tapered cheek-framing hair locks (zero thick side bricks!)
    b.addAlphaCard('head', [-4.65, 21.8, -4.4], 'ns', 2.2, 6.2, { rotation: [0, 12, -5], pivot: [-4.2, 27.5, -4.2] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'down_lock', 31);
    });
    b.addAlphaCard('head', [2.45, 21.8, -4.4], 'ns', 2.2, 6.2, { rotation: [0, -12, 5], pivot: [4.2, 27.5, -4.2] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'down_lock', 32);
    });
    // Angled low Uchiha ponytail tied with white elastic band
    b.addBox('head', [-1.5, 19.2, 3.8], [3, 6, 1.5], { color: HAIR, isHair: true, rotation: [16, 0, 0], pivot: [0, 25, 4.2] }, (cv, fc) => {
      for (const fk of ['south', 'north', 'east', 'west']) {
        cv.withClip(fc[fk], (f) => cv.rect(f.x, f.y + f.h - 6, f.w, 2, '#E2E8F0'));
      }
    });
    // Subtle crimson Susanoo pauldrons
    b.addBox('body', [-5, 20, -2], [1, 3, 4], { color: '#881337' }, (cv, fc) => {
      cv.withClip(fc.west, (f) => cv.rect(f.x + 2, f.y + 2, f.w - 4, f.h - 4, '#DC2626', 180));
    });
    b.addBox('body', [4, 20, -2], [1, 3, 4], { color: '#881337' }, (cv, fc) => {
      cv.withClip(fc.east, (f) => cv.rect(f.x + 2, f.y + 2, f.w - 4, f.h - 4, '#DC2626', 180));
    });
    return b.finalize();
  },

  // 4. Kisame Hoshigaki (Shark gills, jagged grin, swept-back shark-fin hair & bandaged Samehada!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_kisame', 'geometry.naruto_akatsuki_kisame');
    const HAIR = '#1E2C4A';
    b.paintBaseHumanoid({
      skin: '#6F95B5',
      hair: HAIR,
      ringColor: '#FACC15',
      ringHand: 'left',
      nailColor: '#1E293B',
      crossedHeadband: true,
      facePainter: (cv, f) => {
        cv.drawAnimeEye(f.x + 5, f.y + 15, 7, 4, { sclera: '#F1F5F9', iris: '#334155', pupil: '#020617', brow: '#1E2C4A', angryDir: -1 });
        cv.drawAnimeEye(f.x + 20, f.y + 15, 7, 4, { sclera: '#F1F5F9', iris: '#334155', pupil: '#020617', brow: '#1E2C4A', angryDir: 1 });
        for (let g = 0; g < 3; g++) {
          cv.rect(f.x + 2, f.y + 19 + g * 3, 6, 1, '#1E3A5F');
          cv.rect(f.x + 2, f.y + 20 + g * 3, 6, 1, '#93B4CE', 110);
          cv.rect(f.x + 24, f.y + 19 + g * 3, 6, 1, '#1E3A5F');
          cv.rect(f.x + 24, f.y + 20 + g * 3, 6, 1, '#93B4CE', 110);
        }
        cv.rect(f.x + 10, f.y + 24, 12, 3, '#0F172A');
        for (let tx = 11; tx < 21; tx += 2) cv.px(f.x + tx, f.y + 24, '#F8FAFC');
        for (let tx = 12; tx < 21; tx += 2) cv.px(f.x + tx, f.y + 26, '#E2E8F0');
      },
    });
    // Full head-wrapping swept-back hair (no incomplete z=-3..3 cap!)
    b.addHatLayer(0.45, (cv, fc) => {
      paintHatShell(cv, fc, HAIR, { sideTopHeight: 13, sideFrontDip: 18, drift: 2.0, seed: 41 });
      cv.withClip(fc.north, (f) => {
        paintBangs(cv, f, HAIR, [
          { x0: f.x + 0, x1: f.x + 6, yTop: 0, yBot: 11, curve: -0.6 },
          { x0: f.x + 7, x1: f.x + 13, yTop: 0, yBot: 10, curve: -0.4 },
          { x0: f.x + 13, x1: f.x + 19, yTop: 0, yBot: 12, curve: 0 },
          { x0: f.x + 19, x1: f.x + 25, yTop: 0, yBot: 10, curve: 0.4 },
          { x0: f.x + 26, x1: f.x + 32, yTop: 0, yBot: 11, curve: 0.6 },
        ], 42);
      });
    });
    // 3 swept-back shark-fin hair spike cards fanning cleanly backward!
    b.addAlphaCard('head', [0, 31.4, -2.5], 'ew', 7.5, 4.6, { rotation: [4, 0, 0], pivot: [0, 32, 0] }, (cv, f) => {
      cv.paintHairSpike(f, '#293D66', 'back_sweep', 43);
    });
    b.addAlphaCard('head', [-2.2, 31.0, -2.0], 'ew', 6.5, 3.8, { rotation: [4, 14, -22], pivot: [-2, 31.5, 0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 44);
    });
    b.addAlphaCard('head', [2.2, 31.0, -2.0], 'ew', 6.5, 3.8, { rotation: [4, -14, 22], pivot: [2, 31.5, 0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 45);
    });
    // Bandaged Samehada with peeking blue shark scales & wrapped hilt
    b.addBox('body', [-2, 9, 2], [5, 16, 2], { color: '#D6D3D1', rotation: [0, 0, -26], pivot: [0, 17, 3] }, (cv, fc) => {
      for (const fk of ['south', 'north', 'east', 'west']) {
        cv.withClip(fc[fk], (f) => {
          cv.fillShaded(f.x, f.y, f.w, f.h, '#E7E5E4');
          cv.rect(f.x, f.y + 8, f.w, 6, '#334E68');
          cv.rect(f.x + 2, f.y + 10, 3, 2, '#64748B');
          cv.rect(f.x + 9, f.y + 11, 3, 2, '#475569');
          for (let by = 0; by < f.h; by += 8) {
            cv.line(f.x, f.y + by, f.x + f.w - 1, f.y + by + 4, '#A8A29E', 1);
            cv.line(f.x, f.y + by + 6, f.x + f.w - 1, f.y + by + 2, '#F5F5F4', 1);
          }
          cv.rect(f.x, f.y + f.h - 4, f.w, 4, '#44403C');
        });
      }
    });
    b.addBox('body', [-1, 5, 2], [2, 4, 2], { color: '#1E293B', rotation: [0, 0, -26], pivot: [0, 17, 3] }, (cv, fc) => {
      for (const fk of ['south', 'north']) {
        cv.withClip(fc[fk], (f) => {
          cv.rect(f.x, f.y + 3, f.w, 2, '#E2E8F0');
          cv.rect(f.x, f.y + 7, f.w, 2, '#E2E8F0');
          cv.rect(f.x + 1, f.y + f.h - 3, f.w - 2, 3, '#D6D3D1');
        });
      }
    });
    return b.finalize();
  },

  // 5. Deidara (NO yellow chimney! Sweeping golden side-bang, compact hair tie bun, arched tail & pouches!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_deidara', 'geometry.naruto_akatsuki_deidara');
    const HAIR = '#EAB308';
    b.paintBaseHumanoid({
      skin: '#F3D6BE',
      hair: HAIR,
      ringColor: '#22D3EE',
      ringHand: 'right',
      nailColor: '#0F172A',
      crossedHeadband: true,
      handPalmPainter: (cv, f) => {
        cv.rect(f.x + 4, f.y + 6, 8, 4, '#991B1B');
        cv.rect(f.x + 5, f.y + 7, 6, 2, '#F8FAFC');
      },
      facePainter: (cv, f) => {
        cv.drawAnimeEye(f.x + 4, f.y + 15, 8, 5, { iris: '#0284C7', brow: '#A16207', angryDir: -1 });
        cv.rect(f.x + 11, f.y + 25, 8, 1, '#9A6F5A');
        cv.px(f.x + 19, f.y + 24, '#9A6F5A');
        // Scouter lens strap & cyan eyepiece peeking under the sweeping blonde bang
        cv.rect(f.x + 16, f.y + 16, 16, 2, '#334155');
        cv.strokeCircle(f.x + 24, f.y + 17, 4, 1, '#334155');
        cv.ellipse(f.x + 24, f.y + 17, 2.5, 2.5, '#0EA5E9', 180);
      },
    });
    // Signature sweeping diagonal blonde curtain bang curving smoothly over left eye on inflated hat layer!
    b.addHatLayer(0.45, (cv, fc) => {
      paintHatShell(cv, fc, HAIR, { sideTopHeight: 15, sideFrontDip: 25, drift: 1.5, seed: 51 });
      cv.withClip(fc.north, (f) => {
        // Right temple framing wisp
        paintBangs(cv, f, HAIR, [
          { x0: f.x + 0, x1: f.x + 6, yTop: 0, yBot: 24, curve: 0.8 },
          { x0: f.x + 4, x1: f.x + 11, yTop: 0, yBot: 12, curve: -1.0 },
        ], 52);
        // Dramatic diagonal sweeping golden bang cascading cleanly across left eye!
        for (let dy = 0; dy < 27; dy++) {
          const t = dy / 26;
          const xStart = f.x + 14 + Math.floor(Math.pow(t, 0.85) * 5);
          const xEnd = f.x + f.w;
          for (let xx = xStart; xx < xEnd; xx++) {
            const stripe = (xx + Math.floor(dy * 0.25)) % 5;
            let col = HAIR;
            if (stripe === 0) col = '#CA8A04';
            else if (dy >= 4 && dy <= 9 && stripe >= 2) col = '#FEF08A';
            else if (t > 0.8) col = '#CA8A04';
            // Keep slight tapered diagonal tip below y=21
            if (dy > 20 && xx < xStart + Math.floor((dy - 20) * 1.1)) continue;
            cv.px(xx, f.y + dy, col);
          }
        }
      });
    });
    // Compact rounded hair-tie bun perched cleanly at the upper-back crown (NOT a tall yellow tower!)
    b.addBox('head', [-1.5, 31.2, 1.2], [3, 2, 2.5], { color: '#CA8A04', isHair: true, rotation: [-24, 0, 0], pivot: [0, 31.8, 2.2] }, (cv, fc) => {
      for (const fk of ['east', 'west', 'north', 'south']) {
        cv.withClip(fc[fk], (f) => cv.rect(f.x, f.y + f.h - 3, f.w, 2, '#1E293B')); // black hair tie
      }
    });
    // Sleek arched golden ponytail fan sweeping backward & down behind his head!
    b.addAlphaCard('head', [0, 26.9, 1.7], 'ew', 7.0, 6.0, { rotation: [0, 0, 0], pivot: [0, 31.4, 2.1] }, (cv, f) => {
      cv.paintHairSpike(f, '#FACC15', 'deidara_tail', 53);
    });
    b.addAlphaCard('head', [-0.9, 27.2, 1.7], 'ew', 6.2, 5.2, { rotation: [0, 10, -8], pivot: [-0.9, 31.4, 2.1] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'deidara_tail', 54);
    });
    b.addAlphaCard('head', [0.9, 27.2, 1.7], 'ew', 6.2, 5.2, { rotation: [0, -10, 8], pivot: [0.9, 31.4, 2.1] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'deidara_tail', 55);
    });
    // Long slender lower ponytail flowing smoothly out of the upper curve behind collar
    b.addBox('head', [-1.4, 21.8, 3.3], [2.8, 6.8, 1.4], { color: '#CA8A04', isHair: true, rotation: [16, 0, 0], pivot: [0, 28.2, 3.7] }, (cv, fc) => {
      for (const fk of ['south', 'north']) {
        cv.withClip(fc[fk], (f) => cv.rect(f.x, f.y + 4, f.w, 2, '#1E293B'));
      }
    });
    // Sculpted waist clay pouches
    const paintPouch = (cv, fc) => {
      cv.withClip(fc.north, (f) => {
        cv.rect(f.x, f.y, f.w, 4, '#E2E8F0');
        cv.rect(f.x + 2, f.y + 4, f.w - 4, 1, '#94A3B8');
        cv.rect(f.x + Math.floor(f.w / 2) - 1, f.y + 4, 2, 2, '#78350F');
      });
    };
    b.addBox('waist', [4, 11, -2], [2, 3, 4], { color: '#F8FAFC' }, paintPouch);
    b.addBox('waist', [-6, 11, -2], [2, 3, 4], { color: '#F8FAFC' }, paintPouch);
    return b.finalize();
  },

  // 6. Sasori (NO red LEGO helmet! Layered tousled crimson bangs + scorpion tail & scroll!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_sasori', 'geometry.naruto_akatsuki_sasori');
    const HAIR = '#BE123C';
    b.paintBaseHumanoid({
      skin: '#F1E6DC',
      hair: HAIR,
      ringColor: '#A855F7',
      ringHand: 'left',
      nailColor: '#0F172A',
      facePainter: (cv, f) => {
        cv.drawAnimeEye(f.x + 5, f.y + 15, 7, 5, { iris: '#D97706', pupil: '#451A03', brow: '#881337' });
        cv.drawAnimeEye(f.x + 20, f.y + 15, 7, 5, { iris: '#D97706', pupil: '#451A03', brow: '#881337' });
        cv.line(f.x + 8, f.y + 26, f.x + 8, f.y + 31, '#9CA3AF', 1);
        cv.line(f.x + 23, f.y + 26, f.x + 23, f.y + 31, '#9CA3AF', 1);
        cv.rect(f.x + 12, f.y + 25, 8, 1, '#9CA3AF');
      },
    });
    // Tousled asymmetric crimson puppet hair on outer hat layer (zero giant red box / zero z-fighting!)
    b.addHatLayer(0.45, (cv, fc) => {
      paintHatShell(cv, fc, HAIR, { sideTopHeight: 14, sideFrontDip: 23, drift: -1.4, seed: 61 });
      cv.withClip(fc.north, (f) => {
        paintBangs(cv, f, HAIR, [
          { x0: f.x + 0, x1: f.x + 7, yTop: 0, yBot: 20, curve: -0.5 },
          { x0: f.x + 5, x1: f.x + 12, yTop: 0, yBot: 14, curve: 1.6 },
          { x0: f.x + 11, x1: f.x + 18, yTop: 0, yBot: 16, curve: -1.2 },
          { x0: f.x + 17, x1: f.x + 24, yTop: 0, yBot: 13, curve: 1.4 },
          { x0: f.x + 23, x1: f.x + 29, yTop: 0, yBot: 16, curve: -0.8 },
          { x0: f.x + 26, x1: f.x + 32, yTop: 0, yBot: 21, curve: 0.7 },
        ], 62);
      });
    });
    // 3 short delicate crimson spiky tufts flaring gently along the back/crown
    b.addAlphaCard('head', [0, 31.3, -1.6], 'ew', 5.2, 3.2, { rotation: [4, 0, 0], pivot: [0, 31.5, 0] }, (cv, f) => {
      cv.paintHairSpike(f, '#E11D48', 'back_sweep', 63);
    });
    b.addAlphaCard('head', [-2.6, 30.8, -1.2], 'ew', 4.6, 2.8, { rotation: [0, 18, -32], pivot: [-2.4, 31.0, 0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 64);
    });
    b.addAlphaCard('head', [2.6, 30.8, -1.2], 'ew', 4.6, 2.8, { rotation: [0, -18, 32], pivot: [2.4, 31.0, 0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 65);
    });
    // Articulated segmented metallic scorpion tail + venomous glowing stinger
    const paintSteelSeg = (cv, fc) => {
      for (const fk of ['east', 'west', 'north', 'south']) {
        cv.withClip(fc[fk], (f) => {
          cv.fillShaded(f.x, f.y, f.w, f.h, '#64748B');
          for (let ry = 4; ry < f.h; ry += 6) {
            cv.rect(f.x, f.y + ry, f.w, 1, '#1E293B');
            cv.rect(f.x, f.y + ry + 1, f.w, 1, '#CBD5E1');
          }
        });
      }
    };
    b.addBox('body', [-1, 10, 2], [2, 8, 2], { color: '#52525B', rotation: [-24, 0, 0], pivot: [0, 12, 2] }, paintSteelSeg);
    b.addBox('body', [-1, 17, 4], [2, 8, 2], { color: '#71717A', rotation: [-62, 0, 0], pivot: [0, 17, 4] }, paintSteelSeg);
    b.addBox('body', [-1, 24, -2], [2, 2, 5], { color: '#94A3B8', rotation: [18, 0, 0], pivot: [0, 25, 0] }, (cv, fc) => {
      for (const fk of ['east', 'west']) {
        cv.withClip(fc[fk], (f) => {
          cv.rect(f.x, f.y, 4, f.h, '#A855F7');
          cv.px(f.x, f.y + 1, '#F3E8FF');
        });
      }
    });
    b.addBox('body', [-4, 13, 2], [8, 3, 2], { color: '#991B1B' }, (cv, fc) => {
      cv.withClip(fc.south, (f) => {
        cv.rect(f.x, f.y, 3, f.h, '#78350F');
        cv.rect(f.x + f.w - 3, f.y, 3, f.h, '#78350F');
        cv.rect(f.x + 8, f.y, 2, f.h, '#F59E0B');
        cv.rect(f.x + f.w - 10, f.y, 2, f.h, '#F59E0B');
      });
    });
    return b.finalize();
  },

  // 7. Hidan (NO flat grey brick! Sleek slicked swept-back platinum-silver hair + Jashin necklace & scythe!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_hidan', 'geometry.naruto_akatsuki_hidan');
    const HAIR = '#CBD5E1';
    b.paintBaseHumanoid({
      skin: '#ECD0B8',
      hair: HAIR,
      ringColor: '#F97316',
      ringHand: 'left',
      nailColor: '#065F46',
      facePainter: (cv, f) => {
        cv.drawAnimeEye(f.x + 5, f.y + 15, 7, 5, { iris: '#E11D48', brow: '#94A3B8', angryDir: -1 });
        cv.drawAnimeEye(f.x + 20, f.y + 15, 7, 5, { iris: '#E11D48', brow: '#94A3B8', angryDir: 1 });
        cv.rect(f.x + 10, f.y + 24, 12, 3, '#7F1D1D');
        cv.rect(f.x + 11, f.y + 24, 10, 1, '#F8FAFC');
      },
      bodyOverlay: (cv, fc) => {
        cv.withClip(fc.north, (f) => {
          cv.fillShaded(f.x + 11, f.y, 10, 14, '#ECD0B8');
          cv.rect(f.x + 10, f.y, 2, 14, '#A31621');
          cv.rect(f.x + 20, f.y, 2, 14, '#A31621');
          cv.strokeCircle(f.x + 16, f.y + 9, 3.2, 1, '#E2E8F0');
          cv.line(f.x + 16, f.y + 6, f.x + 13, f.y + 11, '#E2E8F0', 1);
          cv.line(f.x + 16, f.y + 6, f.x + 19, f.y + 11, '#E2E8F0', 1);
        });
      },
    });
    // Slick swept-back silver hair (high forehead, natural wispy temples, ZERO flat overlapping slab!)
    b.addHatLayer(0.45, (cv, fc) => {
      paintHatShell(cv, fc, HAIR, { sideTopHeight: 11, sideFrontDip: 17, drift: -1.6, seed: 71 });
      cv.withClip(fc.north, (f) => {
        paintBangs(cv, f, HAIR, [
          { x0: f.x + 0, x1: f.x + 6, yTop: 0, yBot: 13, curve: -1.2 },
          { x0: f.x + 6, x1: f.x + 13, yTop: 0, yBot: 8, curve: -0.6 },
          { x0: f.x + 19, x1: f.x + 26, yTop: 0, yBot: 8, curve: 0.6 },
          { x0: f.x + 26, x1: f.x + 32, yTop: 0, yBot: 13, curve: 1.2 },
        ], 72);
      });
    });
    // 3 low swept-back silver hair tufts arching smoothly rearward
    b.addAlphaCard('head', [0, 31.3, -2.0], 'ew', 6.4, 3.4, { rotation: [4, 0, 0], pivot: [0, 31.5, 0] }, (cv, f) => {
      cv.paintHairSpike(f, '#E2E8F0', 'back_sweep', 73);
    });
    b.addAlphaCard('head', [-2.2, 30.9, -1.6], 'ew', 5.6, 3.0, { rotation: [2, 10, -24], pivot: [-2, 31.2, 0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 74);
    });
    b.addAlphaCard('head', [2.2, 30.9, -1.6], 'ew', 5.6, 3.0, { rotation: [2, -10, 24], pivot: [2, 31.2, 0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 75);
    });
    // Detailed metallic Triple-Bladed Crimson Scythe
    const paintBlade = (cv, fc) => {
      for (const fk of ['north', 'south']) {
        cv.withClip(fc[fk], (f) => {
          cv.fillShaded(f.x, f.y, f.w, f.h, '#DC2626', { topLight: 0.14, botDark: -0.2 });
          cv.rect(f.x, f.y, f.w, 2, '#FCA5A5');
          cv.rect(f.x, f.y + f.h - 2, f.w, 2, '#7F1D1D');
        });
      }
    };
    b.addBox('body', [-1, 8, 2], [1, 18, 1], { color: '#334155', rotation: [0, 0, -25], pivot: [0, 17, 3] });
    b.addBox('body', [-7, 22, 2], [7, 2, 1], { color: '#DC2626', rotation: [0, 0, -14], pivot: [0, 22, 3] }, paintBlade);
    b.addBox('body', [-6, 19, 2], [6, 2, 1], { color: '#EF4444', rotation: [0, 0, -14], pivot: [0, 20, 3] }, paintBlade);
    b.addBox('body', [-5, 16, 2], [5, 1, 1], { color: '#B91C1C', rotation: [0, 0, -14], pivot: [0, 17, 3] }, paintBlade);
    return b.finalize();
  },

  // 8. Kakuzu (ZERO z-fighting! Clean hood cowl sculpted on inflate:0.48 hat layer + 4 elemental masks!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_kakuzu', 'geometry.naruto_akatsuki_kakuzu');
    b.paintBaseHumanoid({
      skin: '#B58D6B',
      hair: '#1E293B',
      ringColor: '#22C55E',
      ringHand: 'left',
      nailColor: '#0F172A',
      crossedHeadband: true,
      noSideHairBase: true,
      hideEars: true,
      facePainter: (cv, f) => {
        cv.fillShaded(f.x, f.y + 20, f.w, 12, '#1A202C');
        cv.rect(f.x, f.y + 19, f.w, 2, '#334155');
        for (let sx = 6; sx <= 26; sx += 10) {
          cv.line(f.x + sx, f.y + 23, f.x + sx, f.y + 30, '#090D16', 1);
          cv.px(f.x + sx - 1, f.y + 25, '#64748B');
          cv.px(f.x + sx + 1, f.y + 25, '#64748B');
          cv.px(f.x + sx - 1, f.y + 28, '#64748B');
          cv.px(f.x + sx + 1, f.y + 28, '#64748B');
        }
        cv.drawAnimeEye(f.x + 4, f.y + 14, 8, 5, { sclera: '#991B1B', iris: '#4ADE80', pupil: '#052E16', brow: '#0F172A', angryDir: -1 });
        cv.drawAnimeEye(f.x + 20, f.y + 14, 8, 5, { sclera: '#991B1B', iris: '#4ADE80', pupil: '#052E16', brow: '#0F172A', angryDir: 1 });
      },
    });
    // Clean dark shinobi hood & cheek wrap on inflate:0.48 hat layer (leaves eyes & metal plate 100% open!)
    b.addHatLayer(0.48, (cv, fc) => {
      cv.withClip(fc.up, (f) => cv.fillShaded(f.x, f.y, f.w, f.h, '#141923', { noise: 0.012, seed: 81 }));
      cv.withClip(fc.south, (f) => {
        cv.fillShaded(f.x, f.y, f.w, f.h, '#111620', { noise: 0.012, seed: 82 });
        cv.rect(f.x, f.y + 6, f.w, 6, '#1E293B'); // headband wrap seam
      });
      cv.withClip(fc.east, (f) => cv.fillShaded(f.x, f.y, f.w, f.h, '#151B26', { noise: 0.012, seed: 83 }));
      cv.withClip(fc.west, (f) => cv.fillShaded(f.x, f.y, f.w, f.h, '#151B26', { noise: 0.012, seed: 84 }));
      cv.withClip(fc.north, (f) => {
        // Top hood rim cleanly above the headband plate (NO slicing across plate!)
        cv.fillShaded(f.x, f.y, f.w, 6, '#141923');
        cv.rect(f.x, f.y + 5, f.w, 1, '#2B3648');
        // Side hood borders framing cheeks
        cv.fillShaded(f.x, f.y + 5, 2, f.h - 5, '#1A2230');
        cv.fillShaded(f.x + f.w - 2, f.y + 5, 2, f.h - 5, '#1A2230');
        // Lower stitched mask wrap
        cv.fillShaded(f.x, f.y + 21, f.w, f.h - 21, '#1A202C');
        cv.rect(f.x, f.y + 20, f.w, 2, '#334155');
        for (let sx = 6; sx <= 26; sx += 10) {
          cv.line(f.x + sx, f.y + 23, f.x + sx, f.y + 30, '#090D16', 1);
          cv.px(f.x + sx - 1, f.y + 25, '#64748B');
          cv.px(f.x + sx + 1, f.y + 25, '#64748B');
        }
      });
    });

    // 4 Individually Painted Elemental Animal Masks on back
    const paintElemMask = (base, accent, eyeHex) => (cv, fc) => {
      for (const fk of ['south', 'north']) {
        cv.withClip(fc[fk], (f) => {
          cv.fillShaded(f.x, f.y, f.w, f.h, base);
          cv.rect(f.x, f.y, f.w, f.h, '#0F172A', 40);
          cv.rect(f.x + 1, f.y + 1, f.w - 2, f.h - 2, base);
          cv.rect(f.x + 2, f.y + 1, f.w - 4, 2, accent);
          cv.rect(f.x + 2, f.y + 5, 3, 2, '#09090B');
          cv.rect(f.x + f.w - 5, f.y + 5, 3, 2, '#09090B');
          cv.px(f.x + 3, f.y + 6, eyeHex);
          cv.px(f.x + f.w - 4, f.y + 6, eyeHex);
          cv.rect(f.x + 3, f.y + f.h - 4, f.w - 6, 2, accent);
        });
      }
    };
    b.addBox('body', [-6, 18, 2], [3, 4, 1], { color: '#F1F5F9' }, paintElemMask('#F1F5F9', '#DC2626', '#22C55E'));
    b.addBox('body', [3, 18, 2], [3, 4, 1], { color: '#FB923C' }, paintElemMask('#FB923C', '#7C2D12', '#FEF08A'));
    b.addBox('body', [-6, 13, 2], [3, 4, 1], { color: '#FACC15' }, paintElemMask('#FACC15', '#854D0E', '#0284C7'));
    b.addBox('body', [3, 13, 2], [3, 4, 1], { color: '#38BDF8' }, paintElemMask('#38BDF8', '#0C4A6E', '#F8FAFC'));
    return b.finalize();
  },

  // 9. Zetsu (Black & White split face + clean organic serrated Venus Flytrap leaf mantle!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_zetsu', 'geometry.naruto_akatsuki_zetsu');
    b.paintBaseHumanoid({
      skin: '#F1F5F9',
      hair: '#15803D',
      ringColor: '#FDE047',
      ringHand: 'right',
      nailColor: '#15803D',
      noDefaultFringe: true,
      noSideHairBase: true,
      hideEars: true,
      facePainter: (cv, f) => {
        cv.fillShaded(f.x, f.y, 16, f.h, '#0D1117', { noise: 0.025, seed: 3 });
        cv.fillShaded(f.x + 16, f.y, 16, f.h, '#F1F5F9', { noise: 0.02, seed: 9 });
        cv.line(f.x + 16, f.y, f.x + 16, f.y + f.h - 1, '#334155', 1);
        cv.ellipse(f.x + 8, f.y + 16, 4.2, 2.5, '#FACC15');
        cv.ellipse(f.x + 8, f.y + 16, 1.5, 1.5, '#FEF9C3');
        cv.ellipse(f.x + 24, f.y + 16, 4.2, 2.5, '#FEF08A');
        cv.ellipse(f.x + 24, f.y + 16, 1.5, 1.5, '#EAB308');
        cv.rect(f.x + 8, f.y + 24, 16, 3, '#334155');
        for (let tx = 9; tx < 23; tx += 3) cv.px(f.x + tx, f.y + 25, '#F8FAFC');
      },
      bodyOverlay: (cv, fc) => {
        cv.withClip(fc.north, (f) => {
          cv.fillShaded(f.x, f.y, 16, 8, '#0D1117');
          cv.fillShaded(f.x + 16, f.y, 16, 8, '#F1F5F9');
        });
      },
    });
    const paintLeaf = (cv, fc) => {
      for (const fk of ['north', 'south', 'east', 'west']) {
        cv.withClip(fc[fk], (f) => {
          cv.fillShaded(f.x, f.y, f.w, f.h, '#16A34A', { topLight: 0.14, botDark: -0.22 });
          cv.line(f.x + Math.floor(f.w / 2), f.y, f.x + Math.floor(f.w / 2), f.y + f.h - 1, '#4ADE80', 1);
          for (let vy = 4; vy < f.h; vy += 6) {
            cv.line(f.x + 1, f.y + vy + 3, f.x + Math.floor(f.w / 2), f.y + vy, '#22C55E', 1);
            cv.line(f.x + f.w - 2, f.y + vy + 3, f.x + Math.floor(f.w / 2), f.y + vy, '#15803D', 1);
          }
          for (let tx = 0; tx < f.w; tx += 4) {
            cv.rect(f.x + tx, f.y, 2, 2, '#BBF7D0');
          }
        });
      }
    };
    b.addBox('head', [-6, 22, -3], [2, 11, 6], { color: '#22C55E', rotation: [0, 0, -24], pivot: [-4, 24, 0] }, paintLeaf);
    b.addBox('head', [4, 22, -3], [2, 11, 6], { color: '#22C55E', rotation: [0, 0, 24], pivot: [4, 24, 0] }, paintLeaf);
    b.addBox('head', [-5, 22, 3], [10, 11, 1], { color: '#15803D' }, paintLeaf);
    // Angled curved crown leaves instead of flat plank
    b.addBox('head', [-5.5, 31.8, -2], [5.5, 1.5, 4.5], { color: '#16A34A', rotation: [0, 0, -14], pivot: [0, 32, 0] }, paintLeaf);
    b.addBox('head', [0, 31.8, -2], [5.5, 1.5, 4.5], { color: '#16A34A', rotation: [0, 0, 14], pivot: [0, 32, 0] }, paintLeaf);
    return b.finalize();
  },

  // 10. Obito Uchiha (Tobi — NO devil horns! Clean orange spiral mask + sleek spiky Uchiha rear hair!)
  () => {
    const b = createAkatsukiBuilder('akatsuki_obito', 'geometry.naruto_akatsuki_obito');
    const HAIR = '#151822';
    b.paintBaseHumanoid({
      skin: '#ECD0B8',
      hair: HAIR,
      ringColor: '#F97316',
      ringHand: 'left',
      nailColor: '#0F172A',
      noDefaultFringe: true,
      noSideHairBase: true,
      hideEars: true,
      facePainter: (cv, f) => {
        cv.fillShaded(f.x, f.y, f.w, f.h, '#EA580C', { topLight: 0.14, botDark: -0.18, seed: 19 });
        const ecx = f.x + 10;
        const ecy = f.y + 15;
        for (let t = 0.6; t < 23.0; t += 0.04) {
          const r = 1.45 * t;
          const sx = ecx + Math.cos(t) * r;
          const sy = ecy + Math.sin(t) * r;
          if (sx >= f.x && sx < f.x + f.w && sy >= f.y && sy < f.y + f.h) {
            cv.rect(Math.floor(sx), Math.floor(sy), 2, 2, '#5B1F06');
            cv.px(Math.floor(sx) - 1, Math.floor(sy) - 1, '#FDBA74', 85);
          }
        }
        cv.ellipse(f.x + 10, f.y + 15, 4.4, 3.6, '#09090B');
        cv.ellipse(f.x + 10, f.y + 15, 2.2, 2.2, '#DC2626');
        cv.px(f.x + 10, f.y + 15, '#09090B');
        cv.px(f.x + 9, f.y + 14, '#FFFFFF');
      },
    });
    // Outer hat layer wraps ONLY top, back, and rear side edges — keeping the orange spiral mask 100% crisp!
    b.addHatLayer(0.45, (cv, fc) => {
      paintHatShell(cv, fc, HAIR, { top: true, back: true, sides: false, drift: -1.4, seed: 91 });
      cv.withClip(fc.east, (f) => {
        // Cover rear 22px of side head, leave front 10px open so curved mask rim stays sleek
        cv.paintHair(f.x, f.y, 24, f.h - 3, HAIR, 0.32, { drift: -1.2, seed: 92 });
        cv.paintHair(f.x + 20, f.y, 12, 7, HAIR, 0.3, { seed: 93 });
        paintBangs(cv, f, shadeHex(HAIR, -0.05), [
          { x0: f.x, x1: f.x + 10, yTop: 12, yBot: f.h, curve: -0.8 },
          { x0: f.x + 10, x1: f.x + 20, yTop: 12, yBot: f.h - 2, curve: -0.5 },
        ], 94);
      });
      cv.withClip(fc.west, (f) => {
        cv.paintHair(f.x + 8, f.y, 24, f.h - 3, shadeHex(HAIR, -0.03), 0.32, { drift: 1.2, seed: 95 });
        cv.paintHair(f.x, f.y, 12, 7, shadeHex(HAIR, -0.03), 0.3, { seed: 96 });
        paintBangs(cv, f, shadeHex(HAIR, -0.06), [
          { x0: f.x + 22, x1: f.x + 32, yTop: 12, yBot: f.h, curve: 0.8 },
          { x0: f.x + 12, x1: f.x + 22, yTop: 12, yBot: f.h - 2, curve: 0.5 },
        ], 97);
      });
    });
    // 5 authentic low messy Uchiha spikes fanning backward/outward (ZERO tall twin devil horns!)
    b.addAlphaCard('head', [0, 31.3, -1.6], 'ew', 6.4, 3.6, { rotation: [4, 0, 0], pivot: [0, 31.5, 0] }, (cv, f) => {
      cv.paintHairSpike(f, '#1E2433', 'back_sweep', 91);
    });
    b.addAlphaCard('head', [-2.2, 30.8, -1.2], 'ew', 5.8, 3.3, { rotation: [4, 18, -32], pivot: [-2, 31.2, 0.5] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 92);
    });
    b.addAlphaCard('head', [2.2, 30.8, -1.2], 'ew', 5.8, 3.3, { rotation: [4, -18, 32], pivot: [2, 31.2, 0.5] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 93);
    });
    b.addAlphaCard('head', [-4.6, 26.8, -0.6], 'ew', 4.8, 3.0, { rotation: [0, 28, -28], pivot: [-4.0, 28, 1.0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 94);
    });
    b.addAlphaCard('head', [4.6, 26.8, -0.6], 'ew', 4.8, 3.0, { rotation: [0, -28, 28], pivot: [4.0, 28, 1.0] }, (cv, f) => {
      cv.paintHairSpike(f, HAIR, 'back_sweep', 95);
    });
    // Metallic chain hanging on right arm
    b.addBox('rightArm', [-8, 15, -2], [1, 6, 1], { color: '#94A3B8' }, (cv, fc) => {
      for (const fk of ['north', 'south', 'east', 'west']) {
        cv.withClip(fc[fk], (f) => {
          for (let ly = 0; ly < f.h; ly += 4) {
            cv.rect(f.x, f.y + ly, f.w, 2, '#E2E8F0');
            cv.rect(f.x, f.y + ly + 2, f.w, 2, '#475569');
          }
        });
      }
    });
    return b.finalize();
  },
];

const results = BOSS_BUILDERS.map((fn) => fn());
console.log(
  `Generated ${results.length} sculpted Akatsuki 3D models & Ultra-HD ${PNG_SIZE}x${PNG_SIZE} skins:\n` +
    results.map((r) => `  - ${r.id}: ${r.cubeCount} cubes`).join('\n')
);
