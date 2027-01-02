import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const RP_DIR = path.join(ROOT, 'addon', 'Naruto_RP');
const TEX_DIR = path.join(RP_DIR, 'textures', 'items');
const GEO_DIR = path.join(RP_DIR, 'models', 'entity');
const ATTACH_DIR = path.join(RP_DIR, 'attachables');

const SKIP_ATTACHABLES = new Set([
  'akatsuki_cloak.json', 'akatsuki_hat.json', 'kage_cloak.json', 'kage_hat.json',
  'jonin_headband.json', 'jonin_vest.json', 'jonin_legs.json', 'jonin_boots.json',
  'anbu_mask.json', 'anbu_chest.json', 'anbu_legs.json', 'anbu_boots.json', 'obito_mask.json',
  'ninja_scroll.json', 'jutsu_caster.json', 'chakra_focus.json',
]);

function readPng(file) {
  const buf = fs.readFileSync(file);
  let pos = 8;
  let w = 0;
  let h = 0;
  let ct = 6;
  const idats = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    if (type === 'IHDR') {
      w = buf.readUInt32BE(pos + 8);
      h = buf.readUInt32BE(pos + 12);
      ct = buf[pos + 17];
    } else if (type === 'IDAT') {
      idats.push(buf.subarray(pos + 8, pos + 8 + len));
    }
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : ct === 4 ? 2 : 1;
  const stride = w * bpp;
  const out = new Uint8Array(w * h * 4);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  const prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const row = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i];
      const a = i >= bpp ? row[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      row[i] =
        f === 1 ? (x + a) & 255 :
        f === 2 ? (x + b) & 255 :
        f === 3 ? (x + ((a + b) >> 1)) & 255 :
        f === 4 ? (x + paeth(a, b, c)) & 255 : x;
    }
    prev.set(row);
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (ct === 6) {
        out[o] = row[x * 4];
        out[o + 1] = row[x * 4 + 1];
        out[o + 2] = row[x * 4 + 2];
        out[o + 3] = row[x * 4 + 3];
      } else if (ct === 2) {
        out[o] = row[x * 3];
        out[o + 1] = row[x * 3 + 1];
        out[o + 2] = row[x * 3 + 2];
        out[o + 3] = 255;
      } else if (ct === 4) {
        out[o] = row[x * 2];
        out[o + 1] = row[x * 2];
        out[o + 2] = row[x * 2];
        out[o + 3] = row[x * 2 + 1];
      } else {
        out[o] = row[x];
        out[o + 1] = row[x];
        out[o + 2] = row[x];
        out[o + 3] = 255;
      }
    }
  }
  return { w, h, data: out };
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function buildWeaponProfile(geoType, texName) {
  if (geoType === 'geometry.naruto_weapon_heavy') {
    const isHammer = texName === 'kabutowari_hammer';
    return {
      grid: 24,
      span: isHammer ? 21 : 24,
      edgeThick: isHammer ? 1.2 : 0.9,
      spineThick: isHammer ? 2.4 : 1.55,
      gripMode: 'bottom_left',
      gripFrac: isHammer ? 0.24 : 0.20,
      bounds: 2.5,
    };
  }
  if (geoType === 'geometry.naruto_weapon_kunai') {
    return {
      grid: 22,
      span: 13.5,
      edgeThick: 0.72,
      spineThick: 1.15,
      gripMode: 'bottom_left',
      gripFrac: 0.22,
      bounds: 1.8,
    };
  }
  if (geoType === 'geometry.naruto_weapon_throwable') {
    const isSenbon = texName === 'senbon_single';
    return {
      grid: 20,
      span: isSenbon ? 14 : 11,
      edgeThick: 0.65,
      spineThick: 1.0,
      gripMode: isSenbon ? 'bottom_left' : 'center',
      gripFrac: 0.30,
      bounds: 1.6,
    };
  }
  return {
    grid: 20,
    span: 11,
    edgeThick: 0.85,
    spineThick: 1.3,
    gripMode: 'lower_center',
    gripFrac: 0.35,
    bounds: 1.6,
  };
}

function extrudeTextureToGeo(texName, geoId, profile) {
  const pngPath = path.join(TEX_DIR, `${texName}.png`);
  const { w, h, data } = readPng(pngPath);
  const G = profile.grid;
  const solid = new Uint8Array(G * G);

  // Downsample alpha mask preserving crisp silhouettes
  let minGx = G;
  let maxGx = -1;
  let minGy = G;
  let maxGy = -1;
  for (let gy = 0; gy < G; gy++) {
    const sy0 = Math.floor((gy * h) / G);
    const sy1 = Math.max(sy0 + 1, Math.floor(((gy + 1) * h) / G));
    for (let gx = 0; gx < G; gx++) {
      const sx0 = Math.floor((gx * w) / G);
      const sx1 = Math.max(sx0 + 1, Math.floor(((gx + 1) * w) / G));
      let hit = 0;
      let total = 0;
      for (let sy = sy0; sy < sy1 && sy < h; sy++) {
        for (let sx = sx0; sx < sx1 && sx < w; sx++) {
          total++;
          if (data[(sy * w + sx) * 4 + 3] > 32) hit++;
        }
      }
      if (hit > 0 && hit >= total * 0.25) {
        solid[gy * G + gx] = 1;
        if (gx < minGx) minGx = gx;
        if (gx > maxGx) maxGx = gx;
        if (gy < minGy) minGy = gy;
        if (gy > maxGy) maxGy = gy;
      }
    }
  }

  const isSolid = (x, y) => x >= 0 && y >= 0 && x < G && y < G && solid[y * G + x] === 1;

  // Compute thickness tier per cell (0 = none, 1 = edge, 2 = deep spine)
  const tier = new Uint8Array(G * G);
  for (let gy = 0; gy < G; gy++) {
    for (let gx = 0; gx < G; gx++) {
      if (!isSolid(gx, gy)) continue;
      const n4 =
        (isSolid(gx - 1, gy) ? 1 : 0) +
        (isSolid(gx + 1, gy) ? 1 : 0) +
        (isSolid(gx, gy - 1) ? 1 : 0) +
        (isSolid(gx, gy + 1) ? 1 : 0);
      tier[gy * G + gx] = n4 === 4 ? 2 : 1;
    }
  }

  // Compute grip point in grid space so the handle sits directly at [0, 0, 0] (player's fist)
  let gripX = (minGx + maxGx + 1) / 2;
  let gripY = (minGy + maxGy + 1) / 2;
  if (profile.gripMode === 'bottom_left') {
    const diagSpan = Math.max(1, maxGx - minGx + (maxGy - minGy));
    const cutoff = profile.gripFrac * diagSpan;
    let sx = 0;
    let sy = 0;
    let count = 0;
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (!isSolid(gx, gy)) continue;
        const d = (gx - minGx) + (maxGy - gy);
        if (d <= cutoff) {
          sx += gx + 0.5;
          sy += gy + 0.5;
          count++;
        }
      }
    }
    if (count > 0) {
      gripX = sx / count;
      gripY = sy / count;
    } else {
      gripX = minGx + 0.18 * (maxGx - minGx);
      gripY = maxGy - 0.18 * (maxGy - minGy);
    }
  } else if (profile.gripMode === 'lower_center') {
    gripX = (minGx + maxGx + 1) / 2;
    gripY = minGy + (maxGy - minGy + 1) * (1 - profile.gripFrac);
  }

  const bboxSpan = Math.max(1, Math.max(maxGx - minGx + 1, maxGy - minGy + 1));
  const cellUnit = profile.span / bboxSpan;

  // Greedy-merge contiguous horizontal runs of equal thickness tier into watertight 3D slabs
  // Coordinate map (Bedrock rightItem hand space):
  //   gx increasing (0 -> G) maps to -Z (forward away from body)
  //   gy increasing (0 -> G) maps to -Y (downward from blade tip to pommel)
  //   X is blade thickness centered at 0
  const cubes = [];
  const pxScaleX = w / G;
  const pxScaleY = h / G;

  for (let gy = minGy; gy <= maxGy; gy++) {
    let gx = minGx;
    while (gx <= maxGx) {
      const t = tier[gy * G + gx];
      if (t === 0) {
        gx++;
        continue;
      }
      let end = gx + 1;
      while (end <= maxGx && tier[gy * G + end] === t) {
        end++;
      }

      const thick = t === 2 ? profile.spineThick : profile.edgeThick;
      const half = thick * 0.5;

      const x0 = -half;
      const y0 = (gripY - (gy + 1)) * cellUnit;
      const z0 = (gripX - end) * cellUnit;
      const dx = thick;
      const dy = cellUnit;
      const dz = (end - gx) * cellUnit;

      // Exact source texture UV rectangle for this slab
      const u0 = Math.max(0, Math.min(w - 1, Math.floor(gx * pxScaleX)));
      const u1 = Math.max(u0 + 1, Math.min(w, Math.ceil(end * pxScaleX)));
      const v0 = Math.max(0, Math.min(h - 1, Math.floor(gy * pxScaleY)));
      const v1 = Math.max(v0 + 1, Math.min(h, Math.ceil((gy + 1) * pxScaleY)));
      const uw = u1 - u0;
      const vh = v1 - v0;

      cubes.push({
        origin: [round3(x0), round3(y0), round3(z0)],
        size: [round3(dx), round3(dy), round3(dz)],
        uv: {
          east: { uv: [u0, v0], uv_size: [uw, vh] },
          west: { uv: [u1, v0], uv_size: [-uw, vh] },
          up: { uv: [u0, v0], uv_size: [uw, 1] },
          down: { uv: [u0, v1 - 1], uv_size: [uw, 1] },
          north: { uv: [u1 - 1, v0], uv_size: [1, vh] },
          south: { uv: [u0, v0], uv_size: [1, vh] },
        },
      });

      gx = end;
    }
  }

  return {
    format_version: '1.16.0',
    'minecraft:geometry': [
      {
        description: {
          identifier: geoId,
          texture_width: w,
          texture_height: h,
          visible_bounds_width: profile.bounds,
          visible_bounds_height: profile.bounds,
          visible_bounds_offset: [0, 0.35, 0],
        },
        bones: [
          {
            name: 'rightItem',
            binding: 'q.item_slot_to_bone_name(c.item_slot)',
            pivot: [0, 0, 0],
          },
          {
            name: 'hold_root',
            parent: 'rightItem',
            pivot: [0, 0, 0],
          },
          {
            name: 'item_mesh',
            parent: 'hold_root',
            pivot: [0, 0, 0],
            cubes,
          },
        ],
      },
    ],
  };
}

function makeBoundFallbackGeo(geoId, boneName, origin, size, tw = 64, th = 64) {
  return {
    format_version: '1.16.0',
    'minecraft:geometry': [
      {
        description: {
          identifier: geoId,
          texture_width: tw,
          texture_height: th,
          visible_bounds_width: 2.0,
          visible_bounds_height: 2.0,
          visible_bounds_offset: [0, 0.35, 0],
        },
        bones: [
          {
            name: boneName,
            binding: 'q.item_slot_to_bone_name(c.item_slot)',
            pivot: [0, 0, 0],
          },
          {
            name: 'hold_root',
            parent: boneName,
            pivot: [0, 0, 0],
          },
          {
            name: 'item_mesh',
            parent: 'hold_root',
            pivot: [0, 0, 0],
            cubes: [
              {
                origin,
                size,
                uv: {
                  east: { uv: [0, 0], uv_size: [tw, th] },
                  west: { uv: [tw, 0], uv_size: [-tw, th] },
                  up: { uv: [0, 0], uv_size: [tw, 1] },
                  down: { uv: [0, th - 1], uv_size: [tw, 1] },
                  north: { uv: [tw - 1, 0], uv_size: [1, th] },
                  south: { uv: [0, 0], uv_size: [1, th] },
                },
              },
            ],
          },
        ],
      },
    ],
  };
}

function main() {
  // 1. Upgrade the 5 generic fallback geos to format_version 1.16.0 with binding + 6-face UV + thickness
  const fallbacks = [
    ['weapon_heavy.geo.json', 'geometry.naruto_weapon_heavy', 'rightItem', [-0.6, -4.5, -19], [1.2, 24, 24]],
    ['weapon_kabutowari_hammer.geo.json', 'geometry.naruto_weapon_kabutowari_hammer', 'rightItem', [-0.9, -4.0, -18.5], [1.8, 22, 22]],
    ['weapon_kunai.geo.json', 'geometry.naruto_weapon_kunai', 'rightItem', [-0.45, -3.5, -10], [0.9, 13.5, 13.5]],
    ['weapon_throwable.geo.json', 'geometry.naruto_weapon_throwable', 'rightItem', [-0.4, -5.5, -5.5], [0.8, 11, 11]],
    ['item_prop.geo.json', 'geometry.naruto_item_prop', 'rightItem', [-0.5, -3.0, -5.5], [1.0, 11, 11]],
  ];
  for (const [file, id, bone, origin, size] of fallbacks) {
    fs.writeFileSync(
      path.join(GEO_DIR, file),
      JSON.stringify(makeBoundFallbackGeo(id, bone, origin, size))
    );
  }

  // 2. Generate real 3D extruded .geo.json for every weapon/item attachable texture
  const generated = new Map();
  let updatedAttachables = 0;

  for (const file of fs.readdirSync(ATTACH_DIR).sort()) {
    if (!file.endsWith('.json') || SKIP_ATTACHABLES.has(file)) continue;
    const attachPath = path.join(ATTACH_DIR, file);
    const data = JSON.parse(fs.readFileSync(attachPath, 'utf8'));
    const desc = data['minecraft:attachable']?.description;
    if (!desc?.textures?.default) continue;

    // Infer original geometry family before updating
    const origGeo = desc.geometry?.default ?? '';
    const familyGeo = origGeo.startsWith('geometry.naruto_w3d_')
      ? (file === 'kabutowari.json'
          ? 'geometry.naruto_weapon_heavy'
          : origGeo.includes('kunai')
            ? 'geometry.naruto_weapon_kunai'
            : 'geometry.naruto_weapon_heavy')
      : origGeo;

    const texDefault = desc.textures.default.replace('textures/items/', '');
    const geoIdDefault = `geometry.naruto_w3d_${texDefault}`;
    const geoFileDefault = `weapon_${texDefault}.geo.json`;

    const profileDefault = buildWeaponProfile(
      file === 'kabutowari.json' ? 'geometry.naruto_weapon_heavy' : familyGeo,
      texDefault
    );
    const geoDefault = extrudeTextureToGeo(texDefault, geoIdDefault, profileDefault);
    fs.writeFileSync(path.join(GEO_DIR, geoFileDefault), JSON.stringify(geoDefault));
    generated.set(geoFileDefault, geoDefault['minecraft:geometry'][0].bones[2].cubes.length);
    desc.geometry.default = geoIdDefault;

    if (file === 'kabutowari.json') {
      const texOff = (desc.textures.offhand ?? 'textures/items/kabutowari_hammer').replace('textures/items/', '');
      const geoIdOff = `geometry.naruto_w3d_${texOff}`;
      const geoFileOff = `weapon_${texOff}.geo.json`;
      const profileOff = buildWeaponProfile('geometry.naruto_weapon_heavy', texOff);
      const geoOff = extrudeTextureToGeo(texOff, geoIdOff, profileOff);
      fs.writeFileSync(path.join(GEO_DIR, geoFileOff), JSON.stringify(geoOff));
      generated.set(geoFileOff, geoOff['minecraft:geometry'][0].bones[2].cubes.length);
      desc.geometry.hammer = geoIdOff;
      // Only show ONE weapon per equipped slot (axe in main hand, hammer ONLY when actually held in off hand)
      desc.render_controllers = [
        'controller.render.naruto_kabutowari_main',
        'controller.render.naruto_kabutowari_offhand',
      ];
    }

    // Wire attachable scripts.initialize + pre_animation so v.attack_time reads owning entity safely
    desc.scripts = desc.scripts || {};
    desc.scripts.initialize = ['v.attack_time = 0.0;'];
    desc.scripts.pre_animation = ['v.attack_time = c.owning_entity->v.attack_time ?? 0.0;'];

    fs.writeFileSync(attachPath, JSON.stringify(data));
    updatedAttachables++;
  }

  let totalCubes = 0;
  let maxCubes = 0;
  for (const [, count] of generated) {
    totalCubes += count;
    if (count > maxCubes) maxCubes = count;
  }
  console.log(
    `Generated ${generated.size} real 3D weapon/item geo files (${totalCubes} total cubes, avg ${(totalCubes / generated.size).toFixed(1)}, max ${maxCubes}); updated ${updatedAttachables} attachables.`
  );
}

main();
