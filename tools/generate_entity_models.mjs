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
  // Texture fill with subtle pixel-art shading/grain
  const fillShaded = (x, y, w, h, baseHex, opts = {}) => {
    const { noise = 0.05, seed = 7, topLight = 0.1, botDark = -0.14, edgeDark = 0 } = opts;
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
  const ditherStripe = (x, y, w, h, hexA, hexB, vertical = false, period = 2) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const idx = vertical ? dx : dy;
        px(x + dx, y + dy, (Math.floor(idx / period) % 2 === 0) ? hexA : hexB);
      }
    }
  };
  return { buf, px, rect, fillShaded, ditherStripe };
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
      up: opts.upShade ?? 0.14,
      north: opts.northShade ?? 0.04,
      east: opts.sideShade ?? -0.06,
      west: opts.sideShade ?? -0.08,
      south: opts.backShade ?? -0.1,
      down: opts.downShade ?? -0.22,
    };
    const faceCanvas = {};
    for (const [face, r] of Object.entries(rects)) {
      const sx = r.u * SCALE;
      const sy = r.v * SCALE;
      const sw = r.w * SCALE;
      const sh = r.h * SCALE;
      const col = shadeHex(baseHex, faceShade[face]);
      c.fillShaded(sx, sy, sw, sh, col, {
        noise: opts.noise ?? 0.055,
        seed: opts.seed ?? (uv[0] * 13 + uv[1] * 7),
        topLight: opts.topLight ?? 0.08,
        botDark: opts.botDark ?? -0.12,
        edgeDark: opts.edgeDark ?? 0,
      });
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
    const cube = {
      origin,
      size: opts.exactSize ?? [uvW, uvH, uvD],
      uv,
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

  // Standard 6 humanoid core cubes placed at classic Minecraft UVs (0..64, 0..64)
  const addBaseHumanoid = (pal) => {
    addBox('head', [-4, 24, -4], [8, 8, 8], { uv: [0, 0], color: pal.skin, noise: 0.025, topLight: 0.06, botDark: -0.08 }, (cv, f) => {
      // Hair base around scalp (sides/top/back/bangs)
      const h = pal.hair;
      const hDark = shadeHex(h, -0.18);
      const hLight = shadeHex(h, 0.14);
      cv.fillShaded(f.up.x, f.up.y, f.up.w, f.up.h, hLight, { noise: 0.09, seed: 21, topLight: 0.06, botDark: -0.08 });
      // Subtle hair parting / highlight bands on top
      cv.rect(f.up.x + 3, f.up.y + 4, 2, 8, shadeHex(h, 0.24));
      cv.rect(f.up.x + 11, f.up.y + 3, 2, 9, shadeHex(h, 0.2));

      // Back hair
      cv.fillShaded(f.south.x, f.south.y, f.south.w, f.south.h - (pal.backHairShort ? 4 : 1), h, { noise: 0.08, seed: 31, topLight: 0.1, botDark: -0.16 });
      // Sides hair (upper portion + sideburns)
      for (const side of [f.east, f.west]) {
        const drop = pal.sideHairDrop ?? 9;
        cv.fillShaded(side.x, side.y, side.w, drop, h, { noise: 0.07, seed: 41 });
        cv.rect(side.x, side.y + drop - 2, side.w, 1, hDark);
        // Ear hint
        if (!pal.hideEars) {
          const ex = side === f.east ? side.x + 6 : side.x + 8;
          cv.rect(ex, side.y + 9, 2, 3, shadeHex(pal.skin, -0.16));
        }
      }
      // Subtle bangs along front forehead
      if (pal.drawBangs !== false) {
        cv.fillShaded(f.north.x, f.north.y, f.north.w, 4, h, { noise: 0.07, seed: 51 });
        cv.rect(f.north.x + 2, f.north.y + 4, 3, 1, h);
        cv.rect(f.north.x + 11, f.north.y + 4, 3, 1, h);
        cv.rect(f.north.x, f.north.y + 4, 2, 3, hDark);
        cv.rect(f.north.x + 14, f.north.y + 4, 2, 3, hDark);
      }

      // Expressive anime eyes on front face (16x16 px!)
      const fx = f.north.x;
      const fy = f.north.y;
      const eyeY = pal.eyeY ?? 7;
      const browHex = pal.brow ?? shadeHex(h, -0.35);
      const sclera = pal.sclera ?? '#F8FAFC';
      const iris = pal.iris ?? '#1E293B';
      const pupil = pal.pupil ?? '#0F172A';

      // Soft cheek blush for feminine/friendly chars
      if (pal.blush) {
        cv.rect(fx + 2, fy + eyeY + 4, 2, 1, '#F4A6A6');
        cv.rect(fx + 12, fy + eyeY + 4, 2, 1, '#F4A6A6');
      }

      // Subtle brow shading
      cv.rect(fx + 2, fy + eyeY - 2, 4, 1, browHex);
      cv.rect(fx + 10, fy + eyeY - 2, 4, 1, browHex);

      // Left eye (viewer left: x=2..5) & Right eye (viewer right: x=10..13)
      const drawEye = (ex, skip = false) => {
        if (skip) return;
        const eH = pal.eyeHeight ?? 3;
        // Dark upper lash line
        cv.rect(ex, fy + eyeY, 4, 1, '#0F172A');
        // Sclera
        cv.rect(ex, fy + eyeY + 1, 4, eH - 1, sclera);
        // Iris (2px wide centered)
        const ix = ex === fx + 2 ? ex + 2 : ex;
        cv.rect(ix, fy + eyeY + 1, 2, eH - 1, iris);
        cv.px(ix, fy + eyeY + 2, pupil);
        cv.px(ix + 1, fy + eyeY + 2, pupil);
        // White anime catchlight glint
        cv.px(ix, fy + eyeY + 1, '#FFFFFF');
        // Lower eyelid tint
        cv.rect(ex, fy + eyeY + eH, 4, 1, shadeHex(pal.skin, -0.14));
      };
      drawEye(fx + 2, pal.skipLeftEye);
      drawEye(fx + 10, pal.skipRightEye);

      // Subtle nose bridge shadow
      cv.px(fx + 7, fy + 11, shadeHex(pal.skin, -0.18));
      cv.px(fx + 8, fy + 11, shadeHex(pal.skin, -0.12));

      // Mouth
      if (pal.mouth !== null) {
        cv.rect(fx + 6, fy + 13, 4, 1, pal.mouth ?? '#B47260');
        cv.px(fx + 6, fy + 13, shadeHex(pal.mouth ?? '#B47260', 0.12));
        cv.px(fx + 9, fy + 13, shadeHex(pal.mouth ?? '#B47260', 0.12));
      }

      if (pal.onHead) pal.onHead(cv, f);
    });

    addBox('body', [-4, 12, -2], [8, 12, 4], { uv: [16, 16], color: pal.torso, noise: 0.05 }, (cv, f) => {
      // Belt wrap
      if (pal.belt) {
        for (const face of [f.north, f.south, f.east, f.west]) {
          cv.fillShaded(face.x, face.y + 18, face.w, 4, pal.belt, { noise: 0.04, topLight: 0.12, botDark: -0.16 });
          cv.rect(face.x, face.y + 18, face.w, 1, shadeHex(pal.belt, 0.25));
        }
        // Buckle
        cv.rect(f.north.x + 6, f.north.y + 18, 4, 4, pal.buckle ?? '#94A3B8');
        cv.rect(f.north.x + 7, f.north.y + 19, 2, 2, shadeHex(pal.belt, -0.25));
      }
      // Subtle center chest fold / seam
      if (pal.trim) {
        cv.rect(f.north.x + 6, f.north.y, 4, 18, pal.trim);
        cv.rect(f.north.x + 7, f.north.y, 2, 18, shadeHex(pal.torso, -0.12));
      }
      if (pal.onBody) pal.onBody(cv, f);
    });

    const paintArm = (cv, f, isRight) => {
      const skinHand = pal.hand ?? pal.skin;
      const handH = pal.handH ?? 6;
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.fillShaded(face.x, face.y + f.north.h - handH, face.w, handH, skinHand, { noise: 0.03 });
        if (pal.cuff) {
          cv.rect(face.x, face.y + f.north.h - handH - 2, face.w, 2, pal.cuff);
        }
      }
      cv.fillShaded(f.down.x, f.down.y, f.down.w, f.down.h, shadeHex(skinHand, -0.15), { noise: 0.02 });
      if (pal.onArm) pal.onArm(cv, f, isRight);
    };
    addBox('rightArm', [-8, 12, -2], [4, 12, 4], { uv: [40, 16], color: pal.sleeve, noise: 0.05 }, (cv, f) => paintArm(cv, f, true));
    addBox('leftArm', [4, 12, -2], [4, 12, 4], { uv: [32, 48], color: pal.sleeve, noise: 0.05 }, (cv, f) => paintArm(cv, f, false));

    const paintLeg = (cv, f, isRight) => {
      const bootH = pal.bootH ?? 6;
      const bootColor = pal.boots;
      const skinFoot = pal.sandalSkin ?? pal.skin;
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.fillShaded(face.x, face.y + f.north.h - bootH, face.w, bootH, bootColor, { noise: 0.04, topLight: 0.14 });
        // Konoha sandal open-toe strip
        if (!pal.closedBoots) {
          cv.rect(face.x + 1, face.y + f.north.h - 2, face.w - 2, 1, skinFoot);
        }
        // Subtle ankle wrap
        if (pal.legWrap) {
          cv.ditherStripe(face.x, face.y + f.north.h - bootH - 4, face.w, 4, pal.legWrap, shadeHex(pal.legWrap, -0.12), false, 1);
        }
      }
      cv.fillShaded(f.down.x, f.down.y, f.down.w, f.down.h, '#0B0F17', { noise: 0.03 });
      if (pal.onLeg) pal.onLeg(cv, f, isRight);
    };
    addBox('rightLeg', [-3.9, 0, -2], [4, 12, 4], { uv: [0, 16], color: pal.pants, noise: 0.05 }, (cv, f) => paintLeg(cv, f, true));
    addBox('leftLeg', [-0.1, 0, -2], [4, 12, 4], { uv: [16, 48], color: pal.pants, noise: 0.05 }, (cv, f) => paintLeg(cv, f, false));
  };

  // Draw crisp Konoha forehead protector on a face rect
  const drawKonohaBand = (cv, rect, clothHex, plateHex = '#CBD5E1', yOff = 0, heightPx = 4) => {
    cv.fillShaded(rect.x, rect.y + yOff, rect.w, heightPx, clothHex, { noise: 0.04, topLight: 0.12, botDark: -0.16 });
    const px = rect.x + 3;
    const py = rect.y + yOff;
    const pw = rect.w - 6;
    cv.fillShaded(px, py, pw, heightPx, plateHex, { noise: 0.03, topLight: 0.25, botDark: -0.18, edgeDark: -0.25 });
    // Engraved Leaf spiral icon
    const cx = Math.floor(px + pw / 2);
    const cy = Math.floor(py + heightPx / 2);
    cv.px(cx - 1, cy, '#334155');
    cv.px(cx, cy - 1, '#334155');
    cv.px(cx + 1, cy, '#334155');
    cv.px(cx, cy + 1, '#334155');
    cv.px(cx - 2, cy + 1, '#475569');
    cv.px(cx + 2, cy, '#475569');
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

  return { c, addBox, addBaseHumanoid, drawKonohaBand, finish };
}

// =========================================================================
// 1. HOKAGE TSUNADE (npc_hokage)
// =========================================================================
{
  const b = createEntityBuilder('npc_hokage', 'geometry.naruto_npc_hokage');
  b.addBaseHumanoid({
    skin: '#F6CFAF',
    hair: '#F3CB45',
    iris: '#9A6324',
    pupil: '#451A03',
    mouth: '#C25B65',
    blush: true,
    eyeY: 8,
    eyeHeight: 3,
    brow: '#B48A1E',
    torso: '#E2E8F0', // cream kimono blouse underneath haori
    sleeve: '#15803D',
    hand: '#F6CFAF',
    pants: '#475569',
    boots: '#0F172A',
    bootH: 6,
    belt: '#1E293B',
    buckle: '#CBD5E1',
    sideHairDrop: 12,
    onHead(cv, f) {
      // Iconic Byakugo purple diamond seal on forehead!
      cv.px(f.north.x + 7, f.north.y + 4, '#6D28D9');
      cv.px(f.north.x + 8, f.north.y + 4, '#7C3AED');
      cv.px(f.north.x + 7, f.north.y + 5, '#4C1D95');
      cv.px(f.north.x + 8, f.north.y + 5, '#5B21B6');
      cv.px(f.north.x + 7, f.north.y + 3, '#A78BFA');
      // Soft blonde bangs parting cleanly to frame forehead seal
      cv.rect(f.north.x, f.north.y, 6, 4, '#F3CB45');
      cv.rect(f.north.x + 10, f.north.y, 6, 4, '#F3CB45');
      cv.rect(f.north.x + 5, f.north.y + 4, 1, 2, '#EAB308');
      cv.rect(f.north.x + 10, f.north.y + 4, 1, 2, '#EAB308');
    },
    onBody(cv, f) {
      // Grey-blue kimono wrap V-neck + dark inner camisole shadow
      cv.rect(f.north.x + 4, f.north.y, 8, 2, '#334155');
      cv.rect(f.north.x + 5, f.north.y + 2, 6, 3, '#475569');
      cv.rect(f.north.x + 6, f.north.y + 5, 4, 2, '#64748B');
      cv.rect(f.north.x + 3, f.north.y, 2, 12, '#64748B');
      cv.rect(f.north.x + 11, f.north.y, 2, 12, '#64748B');
      // Crossed obi waist wrap
      cv.fillShaded(f.north.x, f.north.y + 15, f.north.w, 6, '#334155', { noise: 0.04 });
      cv.rect(f.north.x, f.north.y + 16, f.north.w, 1, '#64748B');
    },
    onArm(cv, f) {
      // Nail polish detail + green wide haori cuffs
      cv.rect(f.north.x, f.north.y + 16, f.north.w, 2, '#0F5132');
      cv.rect(f.south.x, f.south.y + 16, f.south.w, 2, '#0F5132');
      cv.rect(f.east.x, f.east.y + 16, f.east.w, 2, '#0F5132');
      cv.rect(f.west.x, f.west.y + 16, f.west.w, 2, '#0F5132');
    },
  });

  // Sculpted blonde crown volume & side locks framing cheeks cleanly
  b.addBox('head', [-4, 31, -4], [8, 1, 8], { inflate: 0.35, color: '#F3CB45', noise: 0.07 });
  b.addBox('head', [-4.6, 22, -4.1], [1, 9, 2], { exactSize: [1.2, 9, 2], color: '#F5D04E', noise: 0.06 });
  b.addBox('head', [3.4, 22, -4.1], [1, 9, 2], { exactSize: [1.2, 9, 2], color: '#F5D04E', noise: 0.06 });
  // Lower long ponytail gathered at back with dark hair band + flowing lock
  b.addBox('head', [-2, 26, 3.8], [4, 2, 2], { exactSize: [4, 2, 2], color: '#1E293B', noise: 0.04 }); // hair tie
  b.addBox('head', [-3, 18, 4.2], [6, 9, 2], { color: '#F3CB45', noise: 0.08, pivot: [0, 27, 4.5], rotation: [12, 0, 0] });
  b.addBox('head', [-2, 11, 5.4], [4, 8, 2], { color: '#EAB308', noise: 0.09, pivot: [0, 18, 5.5], rotation: [10, 0, 0] });

  // Open Green Hokage Haori Cloak (standing collar + front lapels + flowing back coat with 賭 kanji!)
  b.addBox('body', [-5, 23, 2], [10, 3, 1], { color: '#166534', pivot: [0, 23.2, 2.5], rotation: [-12, 0, 0] }, (cv, f) => {
    cv.rect(f.north.x, f.north.y, f.north.w, 1, '#D1D5DB');
  });
  b.addBox('body', [-5, 23, -2], [1, 3, 5], { color: '#166534', pivot: [-4.5, 23.2, 0.5], rotation: [0, 0, -10] });
  b.addBox('body', [4, 23, -2], [1, 3, 5], { color: '#166534', pivot: [4.5, 23.2, 0.5], rotation: [0, 0, 10] });
  // Left/right open haori front panels (tapered cleanly at mid-thigh so legs animate without clipping)
  b.addBox('body', [-4.4, 8, -2.5], [3, 16, 1], { color: '#15803D', pivot: [-3, 24, -2], rotation: [-4, 0, 2] }, (cv, f) => {
    cv.rect(f.north.x + 5, f.north.y, 1, f.north.h, '#CBD5E1');
  });
  b.addBox('body', [1.4, 8, -2.5], [3, 16, 1], { color: '#15803D', pivot: [3, 24, -2], rotation: [-4, 0, -2] }, (cv, f) => {
    cv.rect(f.north.x, f.north.y, 1, f.north.h, '#CBD5E1');
  });
  // Iconic back haori panel with black/white 賭 (gamble) diamond crest
  b.addBox('body', [-5, 4, 2.2], [10, 20, 1], { color: '#15803D', pivot: [0, 23.5, 2.5], rotation: [8, 0, 0] }, (cv, f) => {
    const cx = f.south.x + 10;
    const cy = f.south.y + 18;
    // White-bordered circle emblem
    cv.rect(cx - 5, cy - 5, 10, 10, '#F1F5F9');
    cv.rect(cx - 4, cy - 4, 8, 8, '#0F172A');
    // Stylized kanji strokes inside emblem
    cv.rect(cx - 3, cy - 2, 2, 5, '#F8FAFC');
    cv.rect(cx + 1, cy - 3, 2, 6, '#F8FAFC');
    cv.rect(cx - 3, cy, 6, 1, '#F8FAFC');
    cv.rect(cx, cy - 3, 1, 2, '#F8FAFC');
  });
  // Flowing side haori wings
  b.addBox('body', [-5, 6, -2], [1, 17, 5], { color: '#166534', pivot: [-4.5, 23, 0.5], rotation: [0, 0, 5] });
  b.addBox('body', [4, 6, -2], [1, 17, 5], { color: '#166534', pivot: [4.5, 23, 0.5], rotation: [0, 0, -5] });

  b.finish({ w: 2.5, h: 3.3, offY: 1.45 });
}

// =========================================================================
// 2. THƯƠNG NHÂN TENTEN (npc_merchant)
// =========================================================================
{
  const b = createEntityBuilder('npc_merchant', 'geometry.naruto_npc_merchant');
  b.addBaseHumanoid({
    skin: '#F3C7A6',
    hair: '#5A3825',
    iris: '#451A03',
    pupil: '#1C0A00',
    mouth: '#DC6B7B',
    blush: true,
    eyeY: 8,
    brow: '#3D2417',
    torso: '#F472B6',
    sleeve: '#FCE7F3',
    hand: '#F3C7A6',
    pants: '#1E293B',
    boots: '#0F172A',
    bootH: 6,
    legWrap: '#E2E8F0',
    belt: '#881337',
    buckle: '#FBBF24',
    sideHairDrop: 10,
    onHead(cv, f) {
      b.drawKonohaBand(cv, f.north, '#1E3A8A', '#CBD5E1', 2, 4);
      cv.fillShaded(f.east.x, f.east.y + 2, f.east.w, 4, '#1E3A8A', { noise: 0.04 });
      cv.fillShaded(f.west.x, f.west.y + 2, f.west.w, 4, '#1E3A8A', { noise: 0.04 });
      cv.fillShaded(f.south.x, f.south.y + 2, f.south.w, 4, '#1E3A8A', { noise: 0.04 });
    },
    onBody(cv, f) {
      // Crisp Chinese qipao white diagonal trim & frog buttons
      cv.rect(f.north.x + 2, f.north.y, 12, 2, '#BE123C');
      cv.rect(f.north.x + 3, f.north.y + 2, 10, 2, '#FBCFE8');
      cv.rect(f.north.x + 7, f.north.y + 4, 2, 14, '#BE123C');
      cv.px(f.north.x + 8, f.north.y + 6, '#FBBF24');
      cv.px(f.north.x + 8, f.north.y + 10, '#FBBF24');
      cv.px(f.north.x + 8, f.north.y + 14, '#FBBF24');
    },
    onArm(cv, f) {
      // Crimson fingerless wrist guards
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.fillShaded(face.x, face.y + 14, face.w, 5, '#9F1239', { noise: 0.04 });
        cv.rect(face.x, face.y + 14, face.w, 1, '#FBCFE8');
      }
    },
  });

  // Iconic twin Chinese hair buns + silk covers + hanging red ribbons (framed forward for instant recognition!)
  for (const sign of [-1, 1]) {
    const bx = sign < 0 ? -7.2 : 4.2;
    b.addBox('head', [bx, 28.5, -2.1], [3, 3, 3], { inflate: 0.25, color: '#5A3825', noise: 0.08 }, (cv, f) => {
      for (const face of [f.north, f.south, f.east, f.west]) {
        cv.rect(face.x, face.y + 3, face.w, 2, '#DC2626');
      }
      cv.fillShaded(f.up.x, f.up.y, f.up.w, f.up.h, '#784830', { noise: 0.06 });
    });
    b.addBox('head', [sign < 0 ? -6.5 : 5.5, 24.5, -1.2], [1, 4, 1], { color: '#DC2626' });
  }
  // High mandarin collar
  b.addBox('body', [-3.5, 23, -2.5], [7, 2, 5], { color: '#BE123C' });
  // Flared pink qipao waist skirt flaps
  b.addBox('body', [-4, 9, -2.4], [8, 4, 1], { color: '#EC4899', pivot: [0, 13, -2], rotation: [-10, 0, 0] }, (cv, f) => {
    cv.rect(f.north.x, f.north.y + 6, f.north.w, 2, '#FBCFE8');
  });
  b.addBox('body', [-4, 9, 1.6], [8, 4, 1], { color: '#EC4899', pivot: [0, 13, 2], rotation: [10, 0, 0] }, (cv, f) => {
    cv.rect(f.south.x, f.south.y + 6, f.south.w, 2, '#FBCFE8');
  });
  // Giant weapon-summoning scroll strapped diagonally across back (tall enough to peek over shoulder!)
  b.addBox('body', [-2, 12, 2.4], [4, 18, 4], { color: '#FEF3C7', pivot: [0, 19.5, 4.2], rotation: [0, 0, -34] }, (cv, f) => {
    for (const face of [f.north, f.south, f.east, f.west]) {
      cv.fillShaded(face.x, face.y + 4, face.w, 28, '#B91C1C', { noise: 0.05 });
      cv.rect(face.x, face.y + 6, face.w, 2, '#FBBF24');
      cv.rect(face.x, face.y + 28, face.w, 2, '#FBBF24');
      cv.rect(face.x + 2, face.y + 15, 4, 4, '#0F172A');
      cv.rect(face.x + 3, face.y + 16, 2, 2, '#FEF3C7');
    }
    cv.fillShaded(f.up.x, f.up.y, f.up.w, f.up.h, '#92400E', { noise: 0.05 });
    cv.fillShaded(f.down.x, f.down.y, f.down.w, f.down.h, '#92400E', { noise: 0.05 });
  });
  // Hip weapon pouch & right thigh holster
  b.addBox('body', [3.6, 10.5, -1.5], [2, 3, 3], { color: '#92400E' });
  b.addBox('rightLeg', [-4.6, 6, -1.5], [1, 3, 3], { color: '#1E293B' });

  b.finish({ w: 2.5, h: 3.3, offY: 1.45 });
}

// =========================================================================
// 3. CHỦ QUÁN ICHIRAKU / TEUCHI (npc_ramen)
// =========================================================================
{
  const b = createEntityBuilder('npc_ramen', 'geometry.naruto_npc_ramen');
  b.addBaseHumanoid({
    skin: '#EFC29C',
    hair: '#4B5563',
    iris: '#1F2937',
    pupil: '#0B0F17',
    mouth: '#9A3412',
    eyeY: 8,
    eyeHeight: 2, // friendly squinting smile!
    brow: '#374151',
    torso: '#F8FAFC', // crisp white ramen chef coat
    sleeve: '#F8FAFC',
    hand: '#EFC29C',
    handH: 9, // rolled-up sleeves!
    cuff: '#374151',
    pants: '#1F2937',
    boots: '#451A03',
    bootH: 5,
    closedBoots: true,
    belt: '#B91C1C',
    buckle: '#F8FAFC',
    sideHairDrop: 7,
    onHead(cv, f) {
      // Friendly rosy wrinkles & broad warm grin
      cv.rect(f.north.x + 2, f.north.y + 11, 2, 1, '#D89E79');
      cv.rect(f.north.x + 12, f.north.y + 11, 2, 1, '#D89E79');
      cv.rect(f.north.x + 5, f.north.y + 13, 6, 1, '#7C2D12');
      cv.rect(f.north.x + 6, f.north.y + 14, 4, 1, '#F8FAFC'); // cheerful teeth grin!
      // White chef headband wrap
      cv.fillShaded(f.north.x, f.north.y + 1, f.north.w, 4, '#F8FAFC', { noise: 0.03 });
      cv.fillShaded(f.east.x, f.east.y + 1, f.east.w, 4, '#F8FAFC', { noise: 0.03 });
      cv.fillShaded(f.west.x, f.west.y + 1, f.west.w, 4, '#F8FAFC', { noise: 0.03 });
      cv.fillShaded(f.south.x, f.south.y + 1, f.south.w, 4, '#F8FAFC', { noise: 0.03 });
      cv.rect(f.north.x, f.north.y + 5, f.north.w, 1, '#CBD5E1');
    },
    onBody(cv, f) {
      // Crisp crossed white chef coat lapel & warm neck opening (no dark floating square)
      cv.rect(f.north.x + 5, f.north.y, 6, 3, '#EFC29C');
      cv.rect(f.north.x + 4, f.north.y, 2, 5, '#CBD5E1');
      cv.rect(f.north.x + 10, f.north.y, 2, 5, '#CBD5E1');
      cv.rect(f.north.x + 6, f.north.y + 3, 4, 2, '#CBD5E1');
    },
  });

  // Tall sculpted Ichiraku Chef Hat (balanced height pleated toque + crisp red trim + back knot tails!)
  b.addBox('head', [-4, 30, -4], [8, 3, 8], { inflate: 0.4, color: '#F8FAFC', noise: 0.03 }, (cv, f) => {
    for (const face of [f.north, f.south, f.east, f.west]) {
      cv.rect(face.x, face.y + 4, face.w, 1, '#DC2626'); // red Ichiraku trim band
    }
  });
  b.addBox('head', [-4, 33, -4], [8, 3, 8], { inflate: 0.58, color: '#F1F5F9', noise: 0.04 }, (cv, f) => {
    for (const face of [f.north, f.south, f.east, f.west]) {
      for (let x = 2; x < face.w; x += 3) {
        cv.rect(face.x + x, face.y + 1, 1, face.h - 2, '#CBD5E1'); // crisp chef hat pleats
      }
    }
  });
  b.addBox('head', [-1, 28.5, 4], [2, 3, 1], { color: '#F8FAFC', rotation: [18, 0, 0], pivot: [0, 31, 4] });
  // Long white Ramen Chef Apron (bib + lower skirt + red sash emblem + waist towel!)
  b.addBox('body', [-3, 13, -2.5], [6, 8, 1], { color: '#F8FAFC', noise: 0.03 }, (cv, f) => {
    // Ichiraku red swirl emblem on bib
    const cx = f.north.x + 6;
    const cy = f.north.y + 8;
    cv.rect(cx - 2, cy - 2, 5, 5, '#DC2626');
    cv.rect(cx - 1, cy - 1, 3, 3, '#FEF3C7');
    cv.px(cx, cy, '#DC2626');
  });
  b.addBox('body', [-4, 5, -2.7], [8, 9, 1], { color: '#F1F5F9', pivot: [0, 13.5, -2.4], rotation: [-5, 0, 0] }, (cv, f) => {
    cv.rect(f.north.x, f.north.y + 15, f.north.w, 2, '#DC2626'); // bottom hem accent
    cv.rect(f.north.x, f.north.y, f.north.w, 2, '#B91C1C'); // red apron belt
  });
  // White dish towel tucked into right hip belt
  b.addBox('body', [-4.8, 8.5, -1.5], [1, 5, 3], { color: '#E2E8F0', pivot: [-4.5, 13.5, 0], rotation: [0, 0, 8] });

  b.finish({ w: 2.5, h: 3.5, offY: 1.5 });
}

// =========================================================================
// 4. SƯ PHỤ KAKASHI (npc_sensei)
// =========================================================================
{
  const b = createEntityBuilder('npc_sensei', 'geometry.naruto_npc_sensei');
  b.addBaseHumanoid({
    skin: '#F3CBB0',
    hair: '#CBD5E1',
    iris: '#1F2937',
    pupil: '#020617',
    mouth: null, // covered by navy mask!
    eyeY: 8,
    eyeHeight: 2,
    brow: '#64748B',
    skipRightEye: true, // viewer's right = Kakashi's left eye covered by slanted headband!
    torso: '#2F5D50', // iconic Konoha Jonin flak vest green
    sleeve: '#1E293B',
    hand: '#1E293B', // fingerless combat gloves
    handH: 6,
    cuff: '#475569',
    pants: '#1E293B',
    boots: '#0F172A',
    bootH: 6,
    legWrap: '#E2E8F0',
    belt: '#111827',
    buckle: '#94A3B8',
    sideHairDrop: 8,
    onHead(cv, f) {
      // Navy ninja face mask covering lower face cleanly right up under eyes
      for (const face of [f.north, f.east, f.west]) {
        cv.fillShaded(face.x, face.y + 9, face.w, 7, '#1E293B', { noise: 0.04, topLight: 0.14, botDark: -0.18 });
      }
      cv.fillShaded(f.down.x, f.down.y, f.down.w, f.down.h, '#111827', { noise: 0.03 });
      // Subtle nose ridge highlight on mask
      cv.rect(f.north.x + 7, f.north.y + 10, 2, 2, '#334155');
      // Dark headband cloth band wrapping slanted over his left eye (viewer right)
      cv.fillShaded(f.north.x, f.north.y + 1, f.north.w, 5, '#1E293B', { noise: 0.04 });
      cv.fillShaded(f.north.x + 8, f.north.y + 5, 8, 5, '#1E293B', { noise: 0.04 });
      cv.fillShaded(f.east.x, f.east.y + 1, f.east.w, 5, '#1E293B', { noise: 0.04 });
      cv.fillShaded(f.west.x, f.west.y + 1, f.west.w, 5, '#1E293B', { noise: 0.04 });
      cv.fillShaded(f.south.x, f.south.y + 1, f.south.w, 5, '#1E293B', { noise: 0.04 });
    },
    onBody(cv, f) {
      // Jonin vest center zipper + dark collar undershirt
      cv.rect(f.north.x + 5, f.north.y, 6, 3, '#1E293B');
      cv.rect(f.north.x + 7, f.north.y + 3, 2, 16, '#1F3E35');
      cv.rect(f.north.x + 8, f.north.y + 3, 1, 16, '#94A3B8');
      // Iconic red Uzumaki spiral emblem on back of Jonin vest!
      const cx = f.south.x + 8;
      const cy = f.south.y + 9;
      cv.rect(cx - 4, cy - 4, 8, 8, '#DC2626');
      cv.rect(cx - 2, cy - 2, 4, 4, '#2F5D50');
      cv.rect(cx - 1, cy - 1, 2, 2, '#DC2626');
    },
  });

  // Raised 3D slanted Konoha forehead plate cleanly angling down over his left eye (viewer right)!
  b.addBox('head', [-4, 27.1, -4.6], [8, 3, 1], { color: '#1E293B', rotation: [0, 0, 12], pivot: [0, 28.6, -4] }, (cv, f) => {
    b.drawKonohaBand(cv, f.north, '#1E293B', '#E2E8F0', 0, 6);
  });

  // Gravity-defying spiky silver hair sculpture swept asymmetrically!
  b.addBox('head', [-4, 30.2, -4], [8, 2, 8], { inflate: 0.38, color: '#CBD5E1', noise: 0.08 });
  b.addBox('head', [-3.5, 31.2, -3.5], [7, 3, 6], { color: '#E2E8F0', noise: 0.08, pivot: [0, 31.2, 0], rotation: [-8, 0, 20] });
  b.addBox('head', [-1, 31.8, -4], [5, 3, 4], { color: '#F1F5F9', noise: 0.08, pivot: [1, 31.8, -2], rotation: [8, 0, 28] });
  b.addBox('head', [1, 30.5, -3], [4, 4, 4], { color: '#CBD5E1', noise: 0.08, pivot: [2, 31, -1], rotation: [-4, 0, 42] });
  b.addBox('head', [-4.5, 31, -2], [3, 4, 4], { color: '#CBD5E1', noise: 0.08, pivot: [-3, 31, 0], rotation: [6, 0, -16] });
  b.addBox('head', [-3.5, 29, 2], [7, 4, 4], { color: '#94A3B8', noise: 0.08, pivot: [0, 30, 2], rotation: [24, 0, 14] });
  b.addBox('head', [-2.5, 26, 3.5], [5, 3, 2], { color: '#CBD5E1', noise: 0.08, pivot: [0, 27.5, 3.5], rotation: [26, 0, 0] });

  // High padded Jonin flak vest collar
  b.addBox('body', [-4.5, 22.8, 1.8], [9, 3, 1], { color: '#2F5D50', pivot: [0, 23, 2.2], rotation: [-8, 0, 0] });
  b.addBox('body', [-4.5, 22.8, -2], [1, 3, 4], { color: '#2F5D50' });
  b.addBox('body', [3.5, 22.8, -2], [1, 3, 4], { color: '#2F5D50' });
  // Twin iconic Jonin scroll pouches on front chest!
  b.addBox('body', [-3.8, 16.5, -3], [3, 4, 1], { color: '#275145' });
  b.addBox('body', [0.8, 16.5, -3], [3, 4, 1], { color: '#275145' });
  // Back hip pouch & right thigh kunai holster
  b.addBox('body', [-2.5, 11, 2.1], [5, 3, 2], { color: '#1E293B' });
  b.addBox('rightLeg', [-4.5, 6.5, -1.5], [1, 3, 3], { color: '#1E293B' });
  // Silver metal hand-guard plates on gloves
  b.addBox('rightArm', [-8.3, 13.5, -1.5], [1, 3, 3], { color: '#94A3B8' });
  b.addBox('leftArm', [7.3, 13.5, -1.5], [1, 3, 3], { color: '#94A3B8' });

  b.finish({ w: 2.5, h: 3.4, offY: 1.5 });
}

// =========================================================================
// 5. GIÁM KHẢO KỲ THI / IBIKI MORINO (exam_proctor)
// =========================================================================
{
  const b = createEntityBuilder('exam_proctor', 'geometry.naruto_exam_proctor');
  b.addBaseHumanoid({
    skin: '#E4B896',
    hair: '#1E293B',
    iris: '#0F172A',
    pupil: '#020617',
    mouth: '#8A5648',
    eyeY: 8,
    eyeHeight: 2,
    brow: '#0F172A',
    drawBangs: false,
    torso: '#1E293B',
    sleeve: '#0F172A',
    hand: '#E4B896',
    handH: 5,
    cuff: '#334155',
    pants: '#0F172A',
    boots: '#020617',
    bootH: 7,
    closedBoots: true,
    belt: '#451A03',
    buckle: '#CBD5E1',
    hideEars: true,
    onHead(cv, f) {
      // Dark full proctor bandana wrap covering scalp cleanly
      cv.fillShaded(f.up.x, f.up.y, f.up.w, f.up.h, '#0F172A', { noise: 0.05 });
      cv.fillShaded(f.south.x, f.south.y, f.south.w, 12, '#0F172A', { noise: 0.05 });
      cv.fillShaded(f.east.x, f.east.y, f.east.w, 8, '#0F172A', { noise: 0.05 });
      cv.fillShaded(f.west.x, f.west.y, f.west.w, 8, '#0F172A', { noise: 0.05 });
      cv.fillShaded(f.north.x, f.north.y, f.north.w, 6, '#0F172A', { noise: 0.04 });
      b.drawKonohaBand(cv, f.north, '#1E293B', '#94A3B8', 2, 4);
      // Iconic stern Ibiki Morino healed facial scars (subtle pale pink/brown lines!)
      cv.px(f.north.x + 3, f.north.y + 11, '#B87A6A');
      cv.px(f.north.x + 4, f.north.y + 12, '#B87A6A');
      cv.px(f.north.x + 5, f.north.y + 13, '#A0685A');
      cv.px(f.north.x + 11, f.north.y + 11, '#B87A6A');
      cv.px(f.north.x + 10, f.north.y + 12, '#A0685A');
      cv.rect(f.north.x + 6, f.north.y + 7, 4, 1, '#C69573'); // stern brow furrow
    },
    onBody(cv, f) {
      // Crossed leather harness straps over trench coat (crisp warm leather contrast)
      for (let i = 0; i < 16; i++) {
        cv.rect(f.north.x + Math.min(13, i), f.north.y + i, 3, 1, '#78350F');
        cv.px(f.north.x + Math.min(13, i), f.north.y + i, '#92400E');
      }
      cv.rect(f.north.x + 6, f.north.y + 8, 4, 3, '#CBD5E1'); // chest buckle
    },
  });

  // Trailing proctor bandana knot tails behind head
  b.addBox('head', [-1.5, 25, 4], [1, 5, 1], { color: '#0F172A', pivot: [-1, 29, 4], rotation: [22, 0, -14] });
  b.addBox('head', [0.5, 24.5, 4], [1, 6, 1], { color: '#1E293B', pivot: [1, 29, 4], rotation: [26, 0, 12] });
  // Tall stiff upturned trench-coat collar
  b.addBox('body', [-4.5, 22.8, 1.8], [9, 4, 1], { color: '#111827', pivot: [0, 23, 2.3], rotation: [-10, 0, 0] });
  b.addBox('body', [-4.5, 22.8, -2], [1, 4, 5], { color: '#111827', pivot: [-4, 23, 0.5], rotation: [0, 0, -10] });
  b.addBox('body', [3.5, 22.8, -2], [1, 4, 5], { color: '#111827', pivot: [4, 23, 0.5], rotation: [0, 0, 10] });
  // Padded dark trench-coat shoulder epaulets
  b.addBox('rightArm', [-8.4, 21, -2.5], [5, 2, 5], { color: '#1E293B' });
  b.addBox('leftArm', [3.4, 21, -2.5], [5, 2, 5], { color: '#1E293B' });
  // Long flared trench-coat lower panels (front split + back tail + sides)
  b.addBox('body', [-4.5, 3, -2.6], [3, 11, 1], { color: '#111827', pivot: [-3, 14, -2], rotation: [-6, 0, 3] });
  b.addBox('body', [1.5, 3, -2.6], [3, 11, 1], { color: '#111827', pivot: [3, 14, -2], rotation: [-6, 0, -3] });
  b.addBox('body', [-4.5, 2.5, 2.2], [9, 12, 1], { color: '#0F172A', pivot: [0, 14, 2.2], rotation: [8, 0, 0] });
  b.addBox('body', [-4.8, 3, -2], [1, 11, 5], { color: '#1E293B', pivot: [-4.5, 14, 0.5], rotation: [0, 0, 5] });
  b.addBox('body', [3.8, 3, -2], [1, 11, 5], { color: '#1E293B', pivot: [4.5, 14, 0.5], rotation: [0, 0, -5] });

  b.finish({ w: 2.5, h: 3.3, offY: 1.45 });
}

// =========================================================================
// 6. Y NHẪN SAKURA (npc_medic)
// =========================================================================
{
  const b = createEntityBuilder('npc_medic', 'geometry.naruto_npc_medic');
  b.addBaseHumanoid({
    skin: '#F9D6BE',
    hair: '#F472B6',
    iris: '#10B981',
    pupil: '#064E3B',
    mouth: '#E15A78',
    blush: true,
    eyeY: 8,
    eyeHeight: 3,
    brow: '#BE185D',
    torso: '#BE123C', // Shippuden crimson top
    sleeve: '#BE123C',
    hand: '#1E293B', // black fingerless gloves
    handH: 7,
    cuff: '#F8FAFC',
    pants: '#1E293B',
    boots: '#0F172A',
    bootH: 10, // tall shinobi calf boots!
    belt: '#FCE7F3',
    buckle: '#BE123C',
    sideHairDrop: 12,
    onHead(cv, f) {
      // Red headband pushed up near crown with shiny Konoha plate + Byakugo diamond seal!
      b.drawKonohaBand(cv, f.north, '#DC2626', '#E2E8F0', 0, 3);
      cv.fillShaded(f.east.x, f.east.y, f.east.w, 3, '#DC2626', { noise: 0.04 });
      cv.fillShaded(f.west.x, f.west.y, f.west.w, 3, '#DC2626', { noise: 0.04 });
      cv.fillShaded(f.south.x, f.south.y, f.south.w, 3, '#DC2626', { noise: 0.04 });
      // Subtle pink framing fringe below headband
      cv.rect(f.north.x, f.north.y + 3, 5, 2, '#F472B6');
      cv.rect(f.north.x + 11, f.north.y + 3, 5, 2, '#F472B6');
      cv.px(f.north.x + 7, f.north.y + 4, '#7C3AED'); // Byakugo seal dot
      cv.px(f.north.x + 8, f.north.y + 4, '#7C3AED');
    },
    onBody(cv, f) {
      // White zipper front & circular white Haruno clan crest on back!
      cv.rect(f.north.x + 5, f.north.y, 6, 2, '#F8FAFC');
      cv.rect(f.north.x + 7, f.north.y + 2, 2, 16, '#F8FAFC');
      const cx = f.south.x + 8;
      const cy = f.south.y + 9;
      cv.rect(cx - 4, cy - 4, 8, 8, '#F8FAFC');
      cv.rect(cx - 2, cy - 2, 4, 4, '#BE123C');
    },
  });

  // Sculpted pink bob hair crown + sweeping cheek locks + layered back flick!
  b.addBox('head', [-4, 31, -4], [8, 1, 8], { inflate: 0.35, color: '#F472B6', noise: 0.07 });
  b.addBox('head', [-4.9, 22.5, -4], [1, 8, 3], { color: '#F9A8D4', pivot: [-4.4, 30, -2.5], rotation: [0, 0, 8] });
  b.addBox('head', [3.9, 22.5, -4], [1, 8, 3], { color: '#F9A8D4', pivot: [4.4, 30, -2.5], rotation: [0, 0, -8] });
  b.addBox('head', [-4.5, 22, 2.5], [9, 7, 2], { color: '#EC4899', pivot: [0, 29, 3], rotation: [12, 0, 0] });
  // Trailing red headband knot ribbons at back
  b.addBox('head', [-1.5, 25, 4.2], [1, 5, 1], { color: '#DC2626', pivot: [-1, 30, 4.2], rotation: [26, 0, -16] });
  b.addBox('head', [0.5, 24.5, 4.2], [1, 6, 1], { color: '#B91C1C', pivot: [1, 30, 4.2], rotation: [30, 0, 14] });
  // Raised crimson collar
  b.addBox('body', [-3.5, 23, -2.5], [7, 2, 5], { color: '#9F1239' });
  // Iconic split kunoichi skirt flaps (front + back) & white medical waist pouch!
  b.addBox('body', [-4, 8.5, -2.5], [8, 5, 1], { color: '#BE123C', pivot: [0, 13.5, -2], rotation: [-10, 0, 0] }, (cv, f) => {
    cv.rect(f.north.x, f.north.y + 8, f.north.w, 2, '#F8FAFC');
    cv.rect(f.north.x + 7, f.north.y, 2, 10, '#1E293B'); // front center split!
  });
  b.addBox('body', [-4, 8.5, 1.7], [8, 5, 1], { color: '#BE123C', pivot: [0, 13.5, 2], rotation: [10, 0, 0] }, (cv, f) => {
    cv.rect(f.south.x, f.south.y + 8, f.south.w, 2, '#F8FAFC');
  });
  // Medical kit hip pouch with green cross!
  b.addBox('body', [3.6, 10.5, -1.5], [2, 3, 3], { color: '#F8FAFC' }, (cv, f) => {
    cv.rect(f.west.x + 2, f.west.y + 1, 2, 4, '#10B981');
    cv.rect(f.west.x + 1, f.west.y + 2, 4, 2, '#10B981');
  });
  // Elbow pads on arms
  b.addBox('rightArm', [-8.4, 16.5, -1.5], [1, 3, 3], { color: '#334155' });
  b.addBox('leftArm', [7.4, 16.5, -1.5], [1, 3, 3], { color: '#334155' });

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
