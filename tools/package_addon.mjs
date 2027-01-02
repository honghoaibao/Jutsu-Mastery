import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const ADDON_DIR = path.join(ROOT, 'addon');
const BP_DIR = path.join(ADDON_DIR, 'Naruto_BP');
const RP_DIR = path.join(ADDON_DIR, 'Naruto_RP');
const OUT_DIR = path.join(ROOT, 'public', 'downloads');
const BUNDLE_JSON = path.join(ROOT, 'src', 'data', 'generatedBundle.json');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Precompute CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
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

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Standard PKZIP writer supporting UTF-8 filenames and DEFLATE compression.
 */
function buildZipArchive(entries, outPath) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { archivePath, fullPath } of entries) {
    const raw = fs.readFileSync(fullPath);
    const stat = fs.statSync(fullPath);
    const nameBuf = Buffer.from(archivePath.replace(/\\/g, '/'), 'utf8');
    const crc = crc32(raw);
    const { dosTime, dosDate } = dosDateTime(stat.mtime);

    const compressed = zlib.deflateRawSync(raw, { level: 6 });
    const useStore = compressed.length >= raw.length;
    const method = useStore ? 0 : 8;
    const payload = useStore ? raw : compressed;

    // Local file header (30 bytes + filename)
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed 2.0
    lfh.writeUInt16LE(0x0800, 6); // UTF-8 flag
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(dosTime, 10);
    lfh.writeUInt16LE(dosDate, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, payload);

    // Central directory header (46 bytes + filename)
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0x0800, 8);
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(dosTime, 12);
    cdh.writeUInt16LE(dosDate, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(payload.length, 20);
    cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + payload.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const outBuf = Buffer.concat([...localParts, ...centralParts, eocd]);
  fs.writeFileSync(outPath, outBuf);
  return outBuf.length;
}

function collectFiles(baseDir, prefix = '') {
  const results = [];
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(baseDir, entry.name);
    const archivePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, archivePath));
    } else {
      results.push({ archivePath, fullPath });
    }
  }
  return results.sort((a, b) => a.archivePath.localeCompare(b.archivePath));
}

// Validate manifests & all addon JSON files before packaging
for (const packDir of [BP_DIR, RP_DIR]) {
  const manifestPath = path.join(packDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!manifest?.header?.uuid || !Array.isArray(manifest.modules) || manifest.modules.length === 0) {
    throw new Error(`Invalid manifest: ${manifestPath}`);
  }
  const files = collectFiles(packDir);
  for (const { fullPath } of files) {
    if (fullPath.endsWith('.json')) {
      JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    }
  }
}

const bpRootEntries = collectFiles(BP_DIR, '');
const rpRootEntries = collectFiles(RP_DIR, '');
const bpNestedEntries = collectFiles(BP_DIR, 'Naruto_BP');
const rpNestedEntries = collectFiles(RP_DIR, 'Naruto_RP');

const guideFile = path.join(ADDON_DIR, 'HUONG_DAN_CAI_DAT.txt');
const sourceEntries = [
  ...(fs.existsSync(guideFile) ? [{ archivePath: 'HUONG_DAN_CAI_DAT.txt', fullPath: guideFile }] : []),
  ...bpNestedEntries,
  ...rpNestedEntries,
];

const VERSION = '1.12.0';
const PREV_VERSION = '1.11.0';
const PHASE_NUMBER = 8;
const VER_TAG = VERSION.replace(/\./g, '_');

const mcaddonName = `naruto_shippuden_bedrock_26_10_v${VER_TAG}.mcaddon`;
const bpMcpackName = `naruto_shippuden_bp_v${VER_TAG}.mcpack`;
const rpMcpackName = `naruto_shippuden_rp_v${VER_TAG}.mcpack`;
const sourceZipName = `naruto_shippuden_bedrock_26_10_v${VER_TAG}_source.zip`;

const mcaddonPath = path.join(OUT_DIR, mcaddonName);
const bpMcpackPath = path.join(OUT_DIR, bpMcpackName);
const rpMcpackPath = path.join(OUT_DIR, rpMcpackName);
const sourceZipPath = path.join(OUT_DIR, sourceZipName);

// Remove stale archived versions from public/downloads
for (const entry of fs.readdirSync(OUT_DIR)) {
  if (
    (entry.endsWith('.mcaddon') || entry.endsWith('.mcpack') || entry.endsWith('.zip')) &&
    ![mcaddonName, bpMcpackName, rpMcpackName, sourceZipName].includes(entry)
  ) {
    fs.unlinkSync(path.join(OUT_DIR, entry));
  }
}

const mcaddonSize = buildZipArchive([...bpNestedEntries, ...rpNestedEntries], mcaddonPath);
const bpMcpackSize = buildZipArchive(bpRootEntries, bpMcpackPath);
const rpMcpackSize = buildZipArchive(rpRootEntries, rpMcpackPath);
const sourceZipSize = buildZipArchive(sourceEntries, sourceZipPath);

// Compute live JSON / JS / relative import counts across BP + RP
const allPackFiles = [...bpRootEntries, ...rpRootEntries];
let jsonCount = 0;
let jsCount = 0;
let importCount = 0;
const importRe = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["'](\.[^"']+)["']/g;
for (const { fullPath } of allPackFiles) {
  if (fullPath.endsWith('.json')) {
    jsonCount++;
  } else if (fullPath.endsWith('.js')) {
    jsCount++;
    const raw = fs.readFileSync(fullPath, 'utf8');
    let m;
    while ((m = importRe.exec(raw))) {
      const target = path.resolve(path.dirname(fullPath), m[1]);
      if (!fs.existsSync(target)) {
        throw new Error(`Broken JS import in ${fullPath}: ${m[1]}`);
      }
      importCount++;
    }
  }
}

function detectLanguage(relPath) {
  if (relPath.endsWith('.json')) return 'json';
  if (relPath.endsWith('.js')) return 'javascript';
  return 'text';
}

// Sync generatedBundle.json metadata, sizes, and curated Phase 6 + Phase 7 files
const bundle = JSON.parse(fs.readFileSync(BUNDLE_JSON, 'utf8'));
bundle.version = VERSION;
bundle.previousVersion = PREV_VERSION;
bundle.phaseNumber = PHASE_NUMBER;
bundle.jsonCount = jsonCount;
bundle.jsCount = jsCount;
bundle.importCount = importCount;
bundle.mcaddonFile = `/downloads/${mcaddonName}`;
bundle.mcaddonSizeBytes = mcaddonSize;
bundle.bpMcpackFile = `/downloads/${bpMcpackName}`;
bundle.bpMcpackSizeBytes = bpMcpackSize;
bundle.rpMcpackFile = `/downloads/${rpMcpackName}`;
bundle.rpMcpackSizeBytes = rpMcpackSize;
bundle.sourceZipFile = `/downloads/${sourceZipName}`;
bundle.sourceZipSizeBytes = sourceZipSize;

const CURATED_FILES = [
  'HUONG_DAN_CAI_DAT.txt',
  'Naruto_BP/manifest.json',
  'Naruto_RP/manifest.json',
  // Phase 8 — 10 Akatsuki Bosses (3 Phase), Rings & DNA Drops
  'Naruto_BP/scripts/phase8/phase8_data.js',
  'Naruto_BP/scripts/phase8/phase8_system.js',
  'Naruto_BP/entities/akatsuki_pain.json',
  'Naruto_BP/entities/akatsuki_itachi.json',
  'Naruto_BP/entities/akatsuki_obito.json',
  'Naruto_BP/loot_tables/entities/akatsuki_pain.json',
  'Naruto_BP/loot_tables/entities/akatsuki_itachi.json',
  'Naruto_RP/entity/akatsuki_pain.entity.json',
  'Naruto_RP/entity/akatsuki_itachi.entity.json',
  // Phase 7 — NPCs, White Zetsu, Spawn, Loot & Scripts
  'Naruto_BP/scripts/phase7/phase7_data.js',
  'Naruto_BP/scripts/phase7/phase7_system.js',
  'Naruto_BP/entities/npc_hokage.json',
  'Naruto_BP/entities/npc_merchant.json',
  'Naruto_BP/entities/npc_ramen.json',
  'Naruto_BP/entities/npc_sensei.json',
  'Naruto_BP/entities/exam_proctor.json',
  'Naruto_BP/entities/npc_medic.json',
  'Naruto_BP/entities/white_zetsu.json',
  'Naruto_BP/spawn_rules/white_zetsu.json',
  'Naruto_BP/loot_tables/entities/white_zetsu.json',
  'Naruto_RP/entity/npc_hokage.entity.json',
  'Naruto_RP/entity/npc_merchant.entity.json',
  'Naruto_RP/entity/npc_ramen.entity.json',
  'Naruto_RP/entity/npc_sensei.entity.json',
  'Naruto_RP/entity/exam_proctor.entity.json',
  'Naruto_RP/entity/npc_medic.entity.json',
  'Naruto_RP/entity/white_zetsu.entity.json',
  // Phase 6 — Bloodlines, Susanoo, Edo, Sage & Gates
  'Naruto_BP/entities/edo_ninja.json',
  'Naruto_RP/entity/edo_ninja.entity.json',
  'Naruto_BP/scripts/bloodlines/bloodline_data.js',
  'Naruto_BP/scripts/bloodlines/bloodline_system.js',
  'Naruto_BP/scripts/susanoo/susanoo_data.js',
  'Naruto_BP/scripts/susanoo/susanoo_system.js',
  'Naruto_BP/scripts/edo/edo_data.js',
  'Naruto_BP/scripts/edo/edo_system.js',
  'Naruto_BP/scripts/phase6/phase6_jutsus.js',
  'Naruto_BP/scripts/phase6/phase6_ui.js',
  'Naruto_BP/items/blood_eye_essence.json',
  'Naruto_BP/items/ancient_rinnegan.json',
  'Naruto_RP/particles/naruto_amaterasu_flame.particle.json',
  'Naruto_RP/particles/naruto_susanoo_aura.particle.json',
  'Naruto_RP/particles/naruto_edo_ash.particle.json',
  'Naruto_RP/particles/naruto_sage_energy.particle.json',
  'Naruto_RP/particles/naruto_gates_steam.particle.json',
  'Naruto_RP/particles/naruto_wood_leaf.particle.json',
];

bundle.files = CURATED_FILES.filter((rel) => fs.existsSync(path.join(ADDON_DIR, rel))).map((rel) => {
  const content = fs.readFileSync(path.join(ADDON_DIR, rel), 'utf8');
  return {
    path: rel,
    size: Buffer.byteLength(content, 'utf8'),
    language: detectLanguage(rel),
    content,
  };
});

fs.writeFileSync(BUNDLE_JSON, JSON.stringify(bundle, null, 2) + '\n', 'utf8');

console.log(
  `Packaged cleanly v${VERSION}:\n` +
    `  .mcaddon:    ${mcaddonSize} bytes (${bpNestedEntries.length + rpNestedEntries.length} files, BP+RP only at root)\n` +
    `  BP .mcpack:  ${bpMcpackSize} bytes (${bpRootEntries.length} files)\n` +
    `  RP .mcpack:  ${rpMcpackSize} bytes (${rpRootEntries.length} files)\n` +
    `  source .zip: ${sourceZipSize} bytes (${sourceEntries.length} files)\n` +
    `  counts:      ${jsonCount} JSON, ${jsCount} JS, ${importCount} imports`
);
