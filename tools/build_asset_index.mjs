import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const BP = path.join(ROOT, 'addon', 'Naruto_BP');
const RP = path.join(ROOT, 'addon', 'Naruto_RP');
const HISTORY_DIR = path.join(ROOT, 'history');
const OUT_PUBLIC = path.join(ROOT, 'public', 'addon-assets');
const OUT_TEX = path.join(OUT_PUBLIC, 'textures');
const OUT_MODELS = path.join(OUT_PUBLIC, 'models');
const OUT_JSON = path.join(ROOT, 'src', 'data', 'generatedAssets.json');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function walkFiles(dir, extFilter = null) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extFilter));
    } else if (!extFilter || entry.name.endsWith(extFilter)) {
      results.push(full);
    }
  }
  return results.sort();
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function parseLang(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    map[key] = val;
  }
  return map;
}

function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  // Standard PNG signature is 8 bytes, IHDR chunk length (4), 'IHDR' (4), width (4 BE), height (4 BE)
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
      colorType: buf[25] ?? 6,
      bitDepth: buf[24] ?? 8,
    };
  }
  return { width: 16, height: 16, colorType: 6, bitDepth: 8 };
}

function classifyItemCategory(id, data) {
  const components = data['minecraft:item']?.components || {};
  if (id.startsWith('ring_')) return 'akatsuki_ring';
  if (id.startsWith('ryo_coin_')) return 'currency';
  if (components['minecraft:wearable']) return 'armor';
  if (components['minecraft:food']) return 'consumable';
  if (
    components['minecraft:damage'] !== undefined ||
    ['kunai', 'chakra_kunai', 'kunai_hiraishin', 'shuriken', 'fuma_shuriken', 'senbon', 'paper_bomb', 'smoke_bomb', 'flash_bomb', 'samehada', 'kubikiribocho', 'shibuki', 'kusanagi', 'nuibari', 'bone_sword', 'kiba_blade', 'hiramekarei', 'kabutowari', 'hidan_scythe', 'gunbai'].includes(id)
  ) {
    return 'weapon';
  }
  if (
    id.includes('scroll') ||
    id.includes('essence') ||
    id.includes('rinnegan') ||
    id.includes('compass') ||
    id.includes('charm') ||
    id.includes('extractor') ||
    id.includes('caster') ||
    id.includes('focus') ||
    id.includes('dna_') ||
    id.includes('poison_flask')
  ) {
    return 'special';
  }
  return 'material';
}

function classifyTextureCategory(relPath) {
  if (relPath.startsWith('items/')) return 'items';
  if (relPath.startsWith('blocks/')) return 'blocks';
  if (relPath.startsWith('models/armor/')) return 'armor';
  if (relPath.startsWith('entity/')) return 'entity';
  return 'other';
}

function classifyModelCategory(fileName) {
  if (fileName.startsWith('armor_')) return 'armor';
  if (fileName.startsWith('weapon_')) return 'weapon';
  if (
    fileName.startsWith('npc_') ||
    fileName.startsWith('exam_proctor') ||
    fileName.startsWith('white_zetsu') ||
    fileName.startsWith('edo_ninja') ||
    fileName.startsWith('akatsuki_')
  ) {
    return 'entity';
  }
  return 'equipment';
}

function extractWeaponFromAnim(animId) {
  const match = animId.match(/^animation\.naruto_combat\.(.+?)_(idle|walk|sprint|c\d+)$/);
  return match ? match[1] : null;
}

// Clean output asset folders before copying
if (fs.existsSync(OUT_PUBLIC)) {
  fs.rmSync(OUT_PUBLIC, { recursive: true, force: true });
}
ensureDir(OUT_TEX);
ensureDir(OUT_MODELS);

const viLang = parseLang(path.join(RP, 'texts', 'vi_VN.lang'));
const enLang = parseLang(path.join(RP, 'texts', 'en_US.lang'));

const itemTextureAtlas = readJson(path.join(RP, 'textures', 'item_texture.json')).texture_data || {};

// Parse attachables to link items <-> models <-> textures
const attachableByItemId = {};
const attachablesByModelGeo = {};
const attachableFiles = walkFiles(path.join(RP, 'attachables'), '.json');
for (const file of attachableFiles) {
  const doc = readJson(file);
  const desc = doc['minecraft:attachable']?.description;
  if (!desc?.identifier) continue;
  const shortId = desc.identifier.replace(/^naruto:/, '');
  const geoId = desc.geometry?.default || null;
  const texPath = desc.textures?.default || null; // e.g., "textures/items/samehada"
  const offhandTexPath = desc.textures?.offhand || null;
  attachableByItemId[shortId] = { identifier: desc.identifier, geoId, texPath, offhandTexPath };
  if (geoId) {
    if (!attachablesByModelGeo[geoId]) attachablesByModelGeo[geoId] = [];
    attachablesByModelGeo[geoId].push({ shortId, identifier: desc.identifier, texPath });
  }
  if (desc.geometry?.hammer && offhandTexPath) {
    const hammerGeo = desc.geometry.hammer;
    if (!attachablesByModelGeo[hammerGeo]) attachablesByModelGeo[hammerGeo] = [];
    attachablesByModelGeo[hammerGeo].push({
      shortId: `${shortId}_hammer`,
      identifier: desc.identifier,
      texPath: offhandTexPath,
      customLabel: 'Búa Phá Giáp Kabutowari (Tay trái)',
      customIconPath: offhandTexPath,
    });
  }
}

// 1. Copy & index ALL real PNG textures
const texFiles = walkFiles(path.join(RP, 'textures'), '.png');
const textures = [];
const texUrlByRelNoExt = {};
const texUsage = {};

for (const file of texFiles) {
  const rel = path.relative(path.join(RP, 'textures'), file).replace(/\\/g, '/');
  const dest = path.join(OUT_TEX, rel);
  ensureDir(path.dirname(dest));
  fs.copyFileSync(file, dest);
  const stat = fs.statSync(file);
  const pngMeta = readPngSize(file);
  const url = `/addon-assets/textures/${rel}`;
  const relNoExt = `textures/${rel.replace(/\.png$/i, '')}`;
  texUrlByRelNoExt[relNoExt] = url;
  textures.push({
    id: rel.replace(/\.png$/i, ''),
    name: path.basename(file, '.png'),
    fileName: path.basename(file),
    relPath: `Naruto_RP/textures/${rel}`,
    packTexturePath: relNoExt,
    category: classifyTextureCategory(rel),
    url,
    width: pngMeta.width,
    height: pngMeta.height,
    colorType: pngMeta.colorType,
    bitDepth: pngMeta.bitDepth,
    sizeBytes: stat.size,
    usedBy: [],
  });
}

// Also copy pack icons into textures meta if helpful, keep existing public/pack_icon_*.png untouched
// 2. Index ALL real BP items
const itemFiles = walkFiles(path.join(BP, 'items'), '.json');
const items = [];
for (const file of itemFiles) {
  const doc = readJson(file);
  const item = doc['minecraft:item'];
  const desc = item?.description;
  const comp = item?.components || {};
  if (!desc?.identifier) continue;
  const identifier = desc.identifier;
  const shortId = identifier.replace(/^naruto:/, '');
  const displayKey = comp['minecraft:display_name']?.value || `item.${identifier}.name`;
  const displayNameVi = viLang[displayKey] || enLang[displayKey] || shortId;
  const displayNameEn = enLang[displayKey] || shortId;
  const iconField = comp['minecraft:icon'];
  const iconKey =
    typeof iconField === 'string'
      ? iconField
      : iconField?.textures?.default || iconField?.texture || null;
  const atlasPath = iconKey && itemTextureAtlas[iconKey]?.textures;
  const resolvedAtlasPath = typeof atlasPath === 'string' ? atlasPath : Array.isArray(atlasPath) ? atlasPath[0] : null;
  const iconUrl = resolvedAtlasPath ? texUrlByRelNoExt[resolvedAtlasPath] || null : null;

  if (resolvedAtlasPath) {
    if (!texUsage[resolvedAtlasPath]) texUsage[resolvedAtlasPath] = [];
    texUsage[resolvedAtlasPath].push(displayNameVi);
  }

  const attach = attachableByItemId[shortId] || null;
  if (attach?.texPath) {
    if (!texUsage[attach.texPath]) texUsage[attach.texPath] = [];
    if (!texUsage[attach.texPath].includes(displayNameVi)) {
      texUsage[attach.texPath].push(displayNameVi);
    }
  }
  if (attach?.offhandTexPath) {
    if (!texUsage[attach.offhandTexPath]) texUsage[attach.offhandTexPath] = [];
    if (!texUsage[attach.offhandTexPath].includes(displayNameVi)) {
      texUsage[attach.offhandTexPath].push(displayNameVi);
    }
  }

  const wearable = comp['minecraft:wearable'] || null;
  const food = comp['minecraft:food'] || null;
  const durability = comp['minecraft:durability']?.max_durability ?? null;
  const customComponents = Array.isArray(comp['minecraft:custom_components'])
    ? comp['minecraft:custom_components']
    : [];

  items.push({
    id: shortId,
    identifier,
    fileName: path.basename(file),
    displayNameVi,
    displayNameEn,
    category: classifyItemCategory(shortId, doc),
    menuCategory: desc.menu_category?.category || 'items',
    maxStackSize: comp['minecraft:max_stack_size'] ?? 64,
    damage: typeof comp['minecraft:damage'] === 'number' ? comp['minecraft:damage'] : comp['minecraft:damage']?.value ?? null,
    durability,
    handEquipped: Boolean(comp['minecraft:hand_equipped']),
    wearableSlot: wearable?.slot || null,
    protection: wearable?.protection ?? null,
    nutrition: food?.nutrition ?? null,
    saturation: food?.saturation_modifier ?? null,
    customComponents,
    iconKey,
    iconUrl,
    attachableGeoId: attach?.geoId || null,
    giveCommand: `/give @s ${identifier} 1`,
  });
}

// Map usage back onto textures
for (const tex of textures) {
  tex.usedBy = texUsage[tex.packTexturePath] || [];
}

// 3. Copy & index ALL real .geo.json 3D models
const modelFiles = walkFiles(path.join(RP, 'models', 'entity'), '.geo.json');
const models = [];
for (const file of modelFiles) {
  const raw = fs.readFileSync(file, 'utf8');
  const doc = JSON.parse(raw);
  const fileName = path.basename(file);
  const dest = path.join(OUT_MODELS, fileName);
  fs.copyFileSync(file, dest);

  const geo = doc['minecraft:geometry']?.[0];
  if (!geo) continue;
  const desc = geo.description || {};
  const geoId = desc.identifier || fileName.replace('.geo.json', '');
  const bones = Array.isArray(geo.bones) ? geo.bones : [];
  let cubeCount = 0;
  for (const b of bones) {
    cubeCount += Array.isArray(b.cubes) ? b.cubes.length : 0;
  }

  const linked = attachablesByModelGeo[geoId] || [];
  const sampleTexUrl = linked.length > 0 && linked[0].texPath ? texUrlByRelNoExt[linked[0].texPath] || null : null;
  const attachedTextures = [];
  const seenTex = new Set();
  for (const l of linked) {
    const u = l.texPath ? texUrlByRelNoExt[l.texPath] : null;
    if (u && !seenTex.has(u)) {
      seenTex.add(u);
      const atlasIcon = itemTextureAtlas[`naruto_${l.shortId}`]?.textures;
      const resolvedAtlasIcon = typeof atlasIcon === 'string' ? atlasIcon : Array.isArray(atlasIcon) ? atlasIcon[0] : null;
      const itemIconPath = l.customIconPath || resolvedAtlasIcon || `textures/items/${l.shortId}`;
      const iconUrl = texUrlByRelNoExt[itemIconPath] || u;
      attachedTextures.push({
        itemId: l.shortId,
        label: l.customLabel || viLang[`item.naruto:${l.shortId}.name`] || l.shortId,
        url: u,
        iconUrl,
      });
    }
  }

  models.push({
    id: fileName.replace('.geo.json', ''),
    identifier: geoId,
    fileName,
    relPath: `Naruto_RP/models/entity/${fileName}`,
    downloadUrl: `/addon-assets/models/${fileName}`,
    category: classifyModelCategory(fileName),
    textureWidth: desc.texture_width ?? 64,
    textureHeight: desc.texture_height ?? 64,
    visibleBoundsWidth: desc.visible_bounds_width ?? 2,
    visibleBoundsHeight: desc.visible_bounds_height ?? 2,
    visibleBoundsOffset: desc.visible_bounds_offset ?? [0, 0.5, 0],
    boneCount: bones.length,
    cubeCount,
    bones,
    sampleTextureUrl: sampleTexUrl,
    attachedTextures,
    attachedItemIds: linked.map((l) => l.shortId),
    sizeBytes: fs.statSync(file).size,
  });
}

// 4. Index ALL real animations (6 files, 199 clips)
const animFileMeta = [
  { file: 'naruto_player.animation.json', group: 'player', label: 'Nhân vật' },
  { file: 'naruto_npcs.animation.json', group: 'npcs', label: 'NPC Làng Lá' },
  { file: 'naruto_weapon_combat.animation.json', group: 'combat', label: 'Combo Vũ khí' },
  { file: 'naruto_weapons.animation.json', group: 'weapons', label: 'Tư thế Vũ khí' },
  { file: 'naruto_items.animation.json', group: 'items', label: 'Vật phẩm' },
  { file: 'naruto_armor.animation.json', group: 'armor', label: 'Giáp & Trang phục' },
];

const animations = [];
for (const meta of animFileMeta) {
  const full = path.join(RP, 'animations', meta.file);
  if (!fs.existsSync(full)) continue;
  const doc = readJson(full);
  const animMap = doc.animations || {};
  for (const [animId, animBody] of Object.entries(animMap)) {
    const bonesObj = animBody.bones || {};
    const boneNames = Object.keys(bonesObj);
    const shortName = animId.replace(/^animation\./, '');
    const weaponKey = meta.group === 'combat' ? extractWeaponFromAnim(animId) : null;
    animations.push({
      id: animId,
      shortName,
      fileName: meta.file,
      group: meta.group,
      groupLabel: meta.label,
      weaponKey,
      weaponLabel: weaponKey ? viLang[`item.naruto:${weaponKey}.name`] || weaponKey : null,
      loop: animBody.loop === true,
      loopMode: animBody.loop === 'hold_on_last_frame' ? 'hold_on_last_frame' : animBody.loop ? 'loop' : 'once',
      animationLength: typeof animBody.animation_length === 'number' ? animBody.animation_length : null,
      overridePrevious: Boolean(animBody.override_previous_animation),
      boneCount: boneNames.length,
      boneNames,
      bones: bonesObj,
    });
  }
}

// 5. Index animation controllers
const controllerFiles = walkFiles(path.join(RP, 'animation_controllers'), '.json');
const controllers = [];
for (const file of controllerFiles) {
  const doc = readJson(file);
  const map = doc.animation_controllers || {};
  for (const [id, body] of Object.entries(map)) {
    const states = Object.keys(body.states || {});
    controllers.push({
      id,
      fileName: path.basename(file),
      initialState: body.initial_state || states[0] || 'default',
      stateCount: states.length,
      states,
    });
  }
}

// 6. Index real /history/ directory
const versionsMeta = fs.existsSync(path.join(HISTORY_DIR, 'versions.json'))
  ? readJson(path.join(HISTORY_DIR, 'versions.json'))
  : [];
const historyEntries = versionsMeta.map((entry) => {
  const mdPath = path.join(HISTORY_DIR, entry.file);
  const markdown = fs.existsSync(mdPath) ? fs.readFileSync(mdPath, 'utf8') : '';
  return { ...entry, markdown };
});
const changelogMarkdown = fs.existsSync(path.join(HISTORY_DIR, 'CHANGELOG.md'))
  ? fs.readFileSync(path.join(HISTORY_DIR, 'CHANGELOG.md'), 'utf8')
  : '';

// 7. Index ALL real BP/RP entities, spawn rules & loot tables
const bpEntityFiles = walkFiles(path.join(BP, 'entities'), '.json');
const rpEntitiesById = {};
for (const file of walkFiles(path.join(RP, 'entity'), '.json')) {
  const doc = readJson(file);
  const desc = doc['minecraft:client_entity']?.description;
  if (desc?.identifier) {
    rpEntitiesById[desc.identifier] = {
      fileName: path.basename(file),
      relPath: `Naruto_RP/entity/${path.basename(file)}`,
      texturePath: desc.textures?.default || null,
      geometry: desc.geometry?.default || null,
      spawnEgg: desc.spawn_egg || null,
    };
  }
}

const spawnRulesById = {};
for (const file of walkFiles(path.join(BP, 'spawn_rules'), '.json')) {
  const doc = readJson(file);
  const sr = doc['minecraft:spawn_rules'];
  const id = sr?.description?.identifier;
  if (id) {
    spawnRulesById[id] = {
      populationControl: sr.description.population_control || 'monster',
      conditions: Array.isArray(sr.conditions) ? sr.conditions : [],
    };
  }
}

const modelByGeoId = {};
for (const m of models) {
  modelByGeoId[m.identifier] = m;
}

const entities = [];
for (const file of bpEntityFiles) {
  const doc = readJson(file);
  const entity = doc['minecraft:entity'];
  const desc = entity?.description;
  const comp = entity?.components || {};
  if (!desc?.identifier) continue;
  const identifier = desc.identifier;
  const shortId = identifier.replace(/^naruto:/, '');
  const rp = rpEntitiesById[identifier] || null;
  const displayNameVi = viLang[`entity.${identifier}.name`] || enLang[`entity.${identifier}.name`] || shortId;
  const displayNameEn = enLang[`entity.${identifier}.name`] || shortId;
  const families = comp['minecraft:type_family']?.family || [];
  const health = comp['minecraft:health'] || {};
  const skinUrl = rp?.texturePath ? texUrlByRelNoExt[rp.texturePath] || null : null;
  const matchedModel = rp?.geometry ? modelByGeoId[rp.geometry] || null : null;

  if (matchedModel && skinUrl) {
    matchedModel.sampleTextureUrl = matchedModel.sampleTextureUrl || skinUrl;
    if (matchedModel.attachedTextures.length === 0) {
      matchedModel.attachedTextures.push({
        itemId: shortId,
        label: displayNameVi,
        url: skinUrl,
        iconUrl: skinUrl,
      });
    }
  }

  if (rp?.texturePath) {
    if (!texUsage[rp.texturePath]) texUsage[rp.texturePath] = [];
    if (!texUsage[rp.texturePath].includes(displayNameVi)) {
      texUsage[rp.texturePath].push(displayNameVi);
    }
  }

  let lootEntries = [];
  const lootTableRel = comp['minecraft:loot']?.table;
  if (lootTableRel) {
    const lootFile = path.join(BP, lootTableRel);
    if (fs.existsSync(lootFile)) {
      const lootDoc = readJson(lootFile);
      for (const pool of lootDoc.pools || []) {
        const totalWeight = (pool.entries || []).reduce((s, e) => s + (e.weight ?? 1), 0) || 1;
        const conds = pool.conditions || [];
        const chanceCond = conds.find((c) => c.condition === 'random_chance');
        const poolChance = chanceCond ? Number(chanceCond.chance) : 1;
        const playerKillOnly = conds.some((c) => c.condition === 'killed_by_player');
        for (const entry of pool.entries || []) {
          const itemName = entry.name || '';
          const itemShort = itemName.replace(/^naruto:/, '');
          const countFn = (entry.functions || []).find((f) => f.function === 'set_count');
          let countLabel = '1';
          if (countFn?.count) {
            if (typeof countFn.count === 'number') countLabel = String(countFn.count);
            else if (countFn.count.min !== undefined) countLabel = `${countFn.count.min}–${countFn.count.max}`;
          }
          const pct = Math.round(((entry.weight ?? 1) / totalWeight) * poolChance * 100);
          lootEntries.push({
            itemId: itemName,
            nameVi: viLang[`item.${itemName}.name`] || itemShort,
            chancePct: pct,
            count: countLabel,
            playerKillOnly,
          });
        }
      }
    }
  }

  const spawn = spawnRulesById[identifier] || null;
  const firstCond = spawn?.conditions?.[0] || null;
  const spawnSummary = spawn
    ? {
        surface: Boolean(firstCond?.['minecraft:spawns_on_surface']),
        brightnessMin: firstCond?.['minecraft:brightness_filter']?.min ?? 0,
        brightnessMax: firstCond?.['minecraft:brightness_filter']?.max ?? 15,
        weight: firstCond?.['minecraft:weight']?.default ?? 0,
        herdMin: firstCond?.['minecraft:herd']?.min_size ?? 1,
        herdMax: firstCond?.['minecraft:herd']?.max_size ?? 1,
        biome: firstCond?.['minecraft:biome_filter']?.value || 'overworld',
      }
    : null;

  const kind = families.includes('akatsuki') || shortId.startsWith('akatsuki_')
    ? 'boss'
    : families.includes('naruto_npc') || shortId.startsWith('npc_') || shortId === 'exam_proctor'
    ? 'npc'
    : shortId === 'edo_ninja'
    ? 'summon'
    : 'monster';

  const variantGroups = [];
  if (entity?.component_groups) {
    for (const [gName, gBody] of Object.entries(entity.component_groups)) {
      variantGroups.push({
        id: gName,
        scale: gBody['minecraft:scale']?.value ?? null,
        hp: gBody['minecraft:health']?.max ?? gBody['minecraft:health']?.value ?? null,
        damage: gBody['minecraft:attack']?.damage ?? null,
      });
    }
  }

  entities.push({
    id: shortId,
    identifier,
    kind,
    phase: kind === 'boss' ? 8 : shortId === 'edo_ninja' ? 6 : 7,
    displayNameVi,
    displayNameEn,
    fileName: path.basename(file),
    bpRelPath: `Naruto_BP/entities/${path.basename(file)}`,
    rpRelPath: rp?.relPath || null,
    isSpawnable: Boolean(desc.is_spawnable),
    isSummonable: Boolean(desc.is_summonable),
    families,
    hp: health.value ?? 20,
    maxHp: health.max ?? health.value ?? 20,
    damage: comp['minecraft:attack']?.damage ?? 0,
    speed: comp['minecraft:movement']?.value ?? 0,
    knockbackRes: comp['minecraft:knockback_resistance']?.value ?? 0,
    width: comp['minecraft:collision_box']?.width ?? 0.6,
    height: comp['minecraft:collision_box']?.height ?? 1.8,
    fireImmune: Boolean(comp['minecraft:fire_immune']),
    skinPath: rp?.texturePath || null,
    skinUrl,
    spawnEgg: rp?.spawnEgg || null,
    geometry: rp?.geometry || 'geometry.humanoid.custom',
    modelId: matchedModel?.id || null,
    cubeCount: matchedModel?.cubeCount || 6,
    textureWidth: matchedModel?.textureWidth || 64,
    textureHeight: matchedModel?.textureHeight || 64,
    loot: lootEntries,
    spawnRule: spawnSummary,
    variantGroups,
    summonCommand: `/summon ${identifier}`,
  });
}

// Re-sync texture usedBy for newly attached entity skin usages
for (const tex of textures) {
  tex.usedBy = texUsage[tex.packTexturePath] || [];
}

const output = {
  generatedAt: new Date().toISOString(),
  summary: {
    textures: textures.length,
    items: items.length,
    models: models.length,
    animations: animations.length,
    controllers: controllers.length,
    attachables: attachableFiles.length,
    entities: entities.length,
    historyVersions: historyEntries.length,
  },
  textures,
  items,
  models,
  entities,
  animations,
  controllers,
  history: historyEntries,
  changelogMarkdown,
};

ensureDir(path.dirname(OUT_JSON));
fs.writeFileSync(OUT_JSON, JSON.stringify(output), 'utf8');
const outSizeKb = Math.round(fs.statSync(OUT_JSON).size / 1024);
console.log(
  `Asset index built: ${textures.length} textures, ${items.length} items, ${models.length} models, ${entities.length} entities, ${animations.length} animations, ${controllers.length} controllers, ${historyEntries.length} history versions -> src/data/generatedAssets.json (${outSizeKb} KB)`
);
