import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.join(process.cwd(), 'addon', 'Naruto_RP', 'textures', 'entity');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Precompute CRC32 for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function writeRgbaPng(filePath, width, height, pixels) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter None
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

function hexToRgba(hex, alpha = 255) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
    alpha,
  ];
}

function makeCanvas(size = 64) {
  const buf = Buffer.alloc(size * size * 4, 0);
  const set = (x, y, hex, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const [r, g, b, al] = hexToRgba(hex, a);
    const i = (y * size + x) * 4;
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = al;
  };
  const rect = (x, y, w, h, hex, a = 255) => {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) set(xx, yy, hex, a);
    }
  };
  const fillBox = (u, v, w, h, d, hex) => {
    // Standard Minecraft entity cube unwrap: top, bottom, right, front, left, back
    rect(u + d, v, w, d, hex);
    rect(u + d + w, v, w, d, hex);
    rect(u, v + d, d, h, hex);
    rect(u + d, v + d, w, h, hex);
    rect(u + d + w, v + d, d, h, hex);
    rect(u + d + w + d, v + d, w, h, hex);
  };
  return { buf, set, rect, fillBox };
}

function drawHumanoidBase(c, palette) {
  // Head (0, 0, 8x8x8)
  c.fillBox(0, 0, 8, 8, 8, palette.skin);
  // Hair cap on top, back, sides, fringe
  c.rect(8, 0, 8, 8, palette.hair); // top
  c.rect(0, 8, 8, 4, palette.hair); // right side top
  c.rect(16, 8, 8, 4, palette.hair); // left side top
  c.rect(24, 8, 8, 7, palette.hair); // back
  c.rect(8, 8, 8, 2, palette.hair); // front bangs
  c.set(8, 10, palette.hair);
  c.set(15, 10, palette.hair);

  // Eyes (front face at x=8..15, y=8..15)
  const eyeColor = palette.eye ?? '#1E293B';
  c.set(9, 12, '#F8FAFC');
  c.set(10, 12, eyeColor);
  c.set(13, 12, eyeColor);
  c.set(14, 12, '#F8FAFC');
  if (palette.mouth) {
    c.rect(11, 14, 2, 1, palette.mouth);
  }

  // Body (16, 16, 8x12x4)
  c.fillBox(16, 16, 8, 12, 4, palette.torso);
  if (palette.belt) {
    c.rect(16, 28, 24, 2, palette.belt);
  }
  if (palette.trim) {
    c.rect(23, 20, 2, 8, palette.trim);
  }
  if (palette.vestAccent) {
    c.rect(20, 21, 8, 2, palette.vestAccent);
  }

  // Right Arm (40, 16, 4x12x4) & Left Arm (32, 48, 4x12x4)
  c.fillBox(40, 16, 4, 12, 4, palette.sleeve);
  c.fillBox(32, 48, 4, 12, 4, palette.sleeve);
  c.rect(40, 29, 16, 3, palette.hand ?? palette.skin);
  c.rect(32, 61, 16, 3, palette.hand ?? palette.skin);

  // Right Leg (0, 16, 4x12x4) & Left Leg (16, 48, 4x12x4)
  c.fillBox(0, 16, 4, 12, 4, palette.pants);
  c.fillBox(16, 48, 4, 12, 4, palette.pants);
  // Sandals/boots
  c.rect(0, 29, 16, 3, palette.boots);
  c.rect(16, 61, 16, 3, palette.boots);
}

function drawHeadband(c, clothHex, plateHex = '#CBD5E1') {
  // Wrap across forehead (y=9..10 on all sides)
  c.rect(0, 9, 32, 2, clothHex);
  c.rect(10, 9, 4, 2, plateHex);
}

const SKINS = {
  npc_hokage: () => {
    const c = makeCanvas(64);
    drawHumanoidBase(c, {
      skin: '#F5CBA7',
      hair: '#F4D03F',
      eye: '#92400E',
      mouth: '#D97777',
      torso: '#15803D',
      trim: '#CBD5E1',
      belt: '#1E293B',
      sleeve: '#166534',
      pants: '#334155',
      boots: '#0F172A',
    });
    // Long blonde side locks + Byakugo diamond on forehead
    c.rect(8, 10, 1, 5, '#F4D03F');
    c.rect(15, 10, 1, 5, '#F4D03F');
    c.rect(24, 12, 8, 4, '#E5B92C');
    c.set(11, 10, '#7C3AED');
    c.set(12, 10, '#7C3AED');
    // Cream kimono V-neck
    c.rect(22, 20, 4, 3, '#E2E8F0');
    return c.buf;
  },
  npc_merchant: () => {
    const c = makeCanvas(64);
    drawHumanoidBase(c, {
      skin: '#F1C6A4',
      hair: '#5C3A21',
      eye: '#451A03',
      mouth: '#E11D48',
      torso: '#EC4899',
      trim: '#BE123C',
      belt: '#991B1B',
      sleeve: '#F9A8D4',
      pants: '#1E293B',
      boots: '#0F172A',
    });
    drawHeadband(c, '#1E3A8A');
    // Twin bun overlay hints on hat layer (top left/right corners)
    c.rect(32, 8, 2, 3, '#5C3A21');
    c.rect(40, 8, 2, 3, '#5C3A21');
    c.rect(52, 8, 2, 3, '#5C3A21');
    return c.buf;
  },
  npc_ramen: () => {
    const c = makeCanvas(64);
    drawHumanoidBase(c, {
      skin: '#EDC29D',
      hair: '#374151',
      eye: '#111827',
      mouth: '#C2410C',
      torso: '#1F2937',
      trim: '#F8FAFC',
      belt: '#DC2626',
      sleeve: '#F8FAFC',
      pants: '#1E293B',
      boots: '#0F172A',
    });
    // White chef apron on front of torso
    c.rect(21, 22, 6, 9, '#F8FAFC');
    // White chef hat band & top
    c.rect(0, 8, 32, 3, '#F8FAFC');
    c.rect(8, 0, 8, 8, '#F1F5F9');
    return c.buf;
  },
  npc_sensei: () => {
    const c = makeCanvas(64);
    drawHumanoidBase(c, {
      skin: '#F3CBB0',
      hair: '#CBD5E1',
      eye: '#111827',
      torso: '#2F5D50',
      trim: '#1E293B',
      belt: '#1F2937',
      sleeve: '#1E293B',
      hand: '#111827',
      pants: '#1E293B',
      boots: '#0F172A',
    });
    // Navy face mask covering lower face (front y=13..15)
    c.rect(8, 13, 8, 3, '#1E293B');
    c.rect(0, 13, 8, 3, '#1E293B');
    c.rect(16, 13, 8, 3, '#1E293B');
    // Slanted headband hiding left eye (viewer right)
    drawHeadband(c, '#1E293B', '#E2E8F0');
    c.rect(12, 11, 4, 2, '#1E293B');
    // Red Uzumaki crest hint on back of Jonin vest
    c.rect(34, 22, 4, 4, '#DC2626');
    return c.buf;
  },
  exam_proctor: () => {
    const c = makeCanvas(64);
    drawHumanoidBase(c, {
      skin: '#E6B999',
      hair: '#1E293B',
      eye: '#0F172A',
      mouth: '#7F1D1D',
      torso: '#1E293B',
      trim: '#475569',
      belt: '#334155',
      sleeve: '#0F172A',
      pants: '#0F172A',
      boots: '#020617',
    });
    // Black proctor bandana & subtle facial scar
    drawHeadband(c, '#0F172A', '#94A3B8');
    c.set(10, 13, '#B91C1C');
    c.set(10, 14, '#991B1B');
    c.set(13, 13, '#B91C1C');
    return c.buf;
  },
  npc_medic: () => {
    const c = makeCanvas(64);
    drawHumanoidBase(c, {
      skin: '#F8D4BA',
      hair: '#F472B6',
      eye: '#10B981',
      mouth: '#E11D48',
      torso: '#BE123C',
      trim: '#F8FAFC',
      belt: '#0F172A',
      sleeve: '#BE123C',
      hand: '#1E293B',
      pants: '#1E293B',
      boots: '#0F172A',
    });
    drawHeadband(c, '#BE123C', '#E2E8F0');
    // Back crest circle + Byakugo dot
    c.rect(34, 22, 4, 4, '#F8FAFC');
    c.set(11, 11, '#7C3AED');
    return c.buf;
  },
  white_zetsu: () => {
    const c = makeCanvas(64);
    drawHumanoidBase(c, {
      skin: '#E2E8F0',
      hair: '#F1F5F9',
      eye: '#FACC15',
      mouth: '#475569',
      torso: '#CBD5E1',
      trim: '#94A3B8',
      belt: '#15803D',
      sleeve: '#E2E8F0',
      hand: '#CBD5E1',
      pants: '#CBD5E1',
      boots: '#166534',
    });
    // Glowing yellow eyes & green flytrap neck collar
    c.rect(9, 12, 2, 1, '#FACC15');
    c.rect(13, 12, 2, 1, '#FACC15');
    c.rect(16, 20, 24, 2, '#22C55E');
    // Subtle Akatsuki dark swirl / plant seam
    c.rect(20, 24, 2, 6, '#94A3B8');
    c.set(25, 25, '#22C55E');
    c.set(26, 27, '#15803D');
    return c.buf;
  },
};

for (const [name, fn] of Object.entries(SKINS)) {
  const outPath = path.join(OUT_DIR, `${name}.png`);
  writeRgbaPng(outPath, 64, 64, fn());
  console.log(`Generated skin: ${path.relative(process.cwd(), outPath)}`);
}
