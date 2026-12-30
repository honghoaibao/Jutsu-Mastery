import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC = path.resolve('addon/Naruto_RP/textures/items/kabutowari.png');
const OUT_AXE = path.resolve('addon/Naruto_RP/textures/items/kabutowari_axe.png');
const OUT_HAMMER = path.resolve('addon/Naruto_RP/textures/items/kabutowari_hammer.png');

function decodePngRgba(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8;
  let width = 0;
  let height = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    if (type === 'IHDR') {
      width = buf.readUInt32BE(pos + 8);
      height = buf.readUInt32BE(pos + 12);
    } else if (type === 'IDAT') {
      idat.push(buf.subarray(pos + 8, pos + 8 + len));
    }
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = 1 + width * 4;
  const px = new Uint8Array(width * height * 4);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const ft = raw[y * stride];
    const row = raw.subarray(y * stride + 1, (y + 1) * stride);
    for (let x = 0; x < width * 4; x++) {
      const a = x >= 4 ? px[y * width * 4 + x - 4] : 0;
      const b = y > 0 ? px[(y - 1) * width * 4 + x] : 0;
      const c = x >= 4 && y > 0 ? px[(y - 1) * width * 4 + x - 4] : 0;
      let v = row[x];
      if (ft === 1) v = (v + a) & 255;
      else if (ft === 2) v = (v + b) & 255;
      else if (ft === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (ft === 4) v = (v + paeth(a, b, c)) & 255;
      px[y * width * 4 + x] = v;
    }
  }
  return { width, height, px };
}

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, px) {
  const raw = Buffer.alloc((1 + width * 4) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0;
    Buffer.from(px.subarray(y * width * 4, (y + 1) * width * 4)).copy(
      raw,
      y * (1 + width * 4) + 1
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const { width: W, height: H, px: src } = decodePngRgba(SRC);

function getPx(buf, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return [0, 0, 0, 0];
  const i = (y * W + x) * 4;
  return [buf[i], buf[i + 1], buf[i + 2], buf[i + 3]];
}

function setPx(buf, x, y, rgba) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  buf[i] = rgba[0];
  buf[i + 1] = rgba[1];
  buf[i + 2] = rgba[2];
  buf[i + 3] = rgba[3];
}

function keepLargestComponent(buf) {
  const seen = new Uint8Array(W * H);
  let best = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      if (seen[idx] || getPx(buf, x, y)[3] < 40) continue;
      const q = [[x, y]];
      seen[idx] = 1;
      const comp = [];
      while (q.length) {
        const [cx, cy] = q.pop();
        comp.push([cx, cy]);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const nIdx = ny * W + nx;
          if (!seen[nIdx] && getPx(buf, nx, ny)[3] >= 40) {
            seen[nIdx] = 1;
            q.push([nx, ny]);
          }
        }
      }
      if (comp.length > best.length) best = comp;
    }
  }
  const out = new Uint8Array(W * H * 4);
  for (const [cx, cy] of best) {
    setPx(out, cx, cy, getPx(buf, cx, cy));
  }
  return out;
}

function recenterRgba(buf, targetDx, targetDy) {
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = getPx(buf, x - targetDx, y - targetDy);
      if (c[3] >= 40) setPx(out, x, y, c);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. Extract Kabutowari Battle Axe (kabutowari_axe.png)
// ---------------------------------------------------------------------------
const axe = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const c = getPx(src, x, y);
    if (c[3] < 40) continue;
    // Remove bottom dangling rope
    if (y >= 54 || (y >= 51 && x >= 19)) continue;
    // Remove stray black dot to left of top edge (x < 34 && y < 22)
    if (x < 34 && y < 22) continue;

    const isSteelGrey = Math.abs(c[0] - c[2]) <= 22 && c[0] > 42;
    const isCrossingHammer = x >= 27 && x <= 38 && y >= 27 && y <= 39;

    const inHead = x >= 35 && y <= 38 && !isCrossingHammer;
    const inAxeUpperTip = x >= 34 && x <= 35 && y >= 11 && y <= 23;
    const inLowerHandle =
      x <= 31 && y >= 34 && y <= 53 && x + y >= 61 && x + y <= 69 && !(isSteelGrey && x >= 28);

    if (inHead || inAxeUpperTip || inLowerHandle) {
      setPx(axe, x, y, c);
    }
  }
}

// Cleanly bridge the shaft along diagonal (27,37) -> (37,25) without hammer wings
const shaftPalette = [
  [124, 82, 36, 255],
  [166, 114, 52, 255],
  [188, 134, 66, 255],
  [112, 74, 32, 255],
];
const outline = [16, 16, 18, 255];
for (let t = 0; t <= 13; t++) {
  const cx = 26 + t * 0.85;
  const cy = 38 - t * 0.85;
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const px = ix + dx;
      const py = iy + dy;
      const dist = Math.abs((px - cx) * 0.707 + (py - cy) * 0.707);
      if (dist <= 1.15) {
        const pal = shaftPalette[(Math.abs(dx + dy) + (t % 2)) % shaftPalette.length];
        setPx(axe, px, py, pal);
      }
    }
  }
}
// Clean bronze pommel cap at bottom-left
for (let x = 13; x <= 17; x++) {
  for (let y = 50; y <= 53; y++) {
    if (x + y >= 64 && x + y <= 68 && y <= 52) {
      setPx(axe, x, y, [154, 108, 48, 255]);
    }
  }
}
// Crisp 1px dark outline around repaired shaft & pommel
const axeOutlined = new Uint8Array(axe);
for (let y = 1; y < H - 1; y++) {
  for (let x = 1; x < W - 1; x++) {
    const c = getPx(axe, x, y);
    if (c[3] >= 40) continue;
    const isNearRepair = (x >= 23 && x <= 40 && y >= 22 && y <= 41) || (x >= 12 && x <= 20 && y >= 48 && y <= 55);
    if (!isNearRepair) continue;
    const n4 =
      getPx(axe, x - 1, y)[3] >= 40 ||
      getPx(axe, x + 1, y)[3] >= 40 ||
      getPx(axe, x, y - 1)[3] >= 40 ||
      getPx(axe, x, y + 1)[3] >= 40;
    if (n4) setPx(axeOutlined, x, y, outline);
  }
}

const cleanAxe = recenterRgba(keepLargestComponent(axeOutlined), -2, 2);

// ---------------------------------------------------------------------------
// 2. Extract Kabutowari Steel Hammer (kabutowari_hammer.png)
// ---------------------------------------------------------------------------
const hammerRaw = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const c = getPx(src, x, y);
    if (c[3] < 40) continue;
    // Remove dangling rope below right pommel
    if (y >= 54 || (y >= 51 && x <= 45)) continue;
    const diag = x - y;
    const isWarmBronze = c[0] - c[2] > 24;
    // Keep massive steel hammer head
    const inHammerHead = x <= 33 && y <= 34;
    // Tight diagonal corridor for the hammer handle (`x - y` within -3..+3), excluding crossing bronze axe pixels
    const inShaft =
      x >= 25 &&
      x <= 53 &&
      y >= 26 &&
      y <= 53 &&
      diag >= -3 &&
      diag <= 3 &&
      !(y <= 38 && isWarmBronze);
    if (inHammerHead || inShaft) {
      setPx(hammerRaw, x, y, c);
    }
  }
}

// Cleanly seal dark outline along the narrow crossed shaft (x=28..37, y=28..37)
const hammerRepaired = new Uint8Array(hammerRaw);
for (let y = 26; y <= 39; y++) {
  for (let x = 26; x <= 39; x++) {
    if (getPx(hammerRaw, x, y)[3] >= 40) continue;
    const n4 =
      getPx(hammerRaw, x - 1, y)[3] >= 40 ||
      getPx(hammerRaw, x + 1, y)[3] >= 40 ||
      getPx(hammerRaw, x, y - 1)[3] >= 40 ||
      getPx(hammerRaw, x, y + 1)[3] >= 40;
    if (n4 && Math.abs(x - y) <= 4) {
      setPx(hammerRepaired, x, y, outline);
    }
  }
}

// Horizontally mirror so handle sits bottom-left & massive hammer head sits top-right
const hammerFlipped = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const c = getPx(hammerRepaired, W - 1 - x, y);
    if (c[3] >= 40) setPx(hammerFlipped, x, y, c);
  }
}

const cleanHammer = recenterRgba(keepLargestComponent(hammerFlipped), 1, 2);

fs.writeFileSync(OUT_AXE, encodePngRgba(W, H, cleanAxe));
fs.writeFileSync(OUT_HAMMER, encodePngRgba(W, H, cleanHammer));
console.log('Rebuilt spotless kabutowari_axe.png and kabutowari_hammer.png!');
