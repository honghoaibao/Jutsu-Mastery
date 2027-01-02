import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RP_DIR = path.join(ROOT, 'addon/Naruto_RP');
const BP_DIR = path.join(ROOT, 'addon/Naruto_BP');

function walkFiles(dir: string, ext: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

test('all entity and armor geo.json models have non-zero cube thickness', () => {
  const geoFiles = walkFiles(path.join(RP_DIR, 'models/entity'), '.geo.json');
  assert.ok(geoFiles.length >= 20, 'Expected at least 20 entity/armor geo files');
  const zeroCubes: string[] = [];
  for (const file of geoFiles) {
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const geo of json['minecraft:geometry'] ?? []) {
      for (const bone of geo.bones ?? []) {
        for (const cube of bone.cubes ?? []) {
          if ((cube.size ?? []).some((v: number) => v === 0)) {
            zeroCubes.push(`${path.basename(file)}:${bone.name}:${JSON.stringify(cube.size)}`);
          }
        }
      }
    }
  }
  assert.deepEqual(zeroCubes, [], `Zero-thickness cubes break RenderDragon: ${zeroCubes.join(', ')}`);
});

test('armor attachables do not animate conflicting player skeleton bones', () => {
  const armorNames = [
    'akatsuki_cloak.json', 'akatsuki_hat.json', 'kage_cloak.json', 'kage_hat.json',
    'jonin_headband.json', 'jonin_vest.json', 'jonin_legs.json', 'jonin_boots.json',
    'anbu_mask.json', 'anbu_chest.json', 'anbu_legs.json', 'anbu_boots.json', 'obito_mask.json',
  ];
  for (const name of armorNames) {
    const data = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'attachables', name), 'utf8'));
    const desc = data['minecraft:attachable'].description;
    assert.equal(desc.scripts?.animate, undefined, `${name} should not run conflicting scripts.animate`);
    assert.equal(desc.animations, undefined, `${name} should not bind bone-fighting animations`);
  }

  const armorAnims = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'animations/naruto_armor.animation.json'), 'utf8'));
  for (const [animName, def] of Object.entries<any>(armorAnims.animations ?? {})) {
    assert.equal(Object.keys(def.bones ?? {}).length, 0, `${animName} should stay neutral`);
  }
});

test('player.entity.json does not double-bind naruto_player animations to vanilla root slots', () => {
  const player = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'entity/player.entity.json'), 'utf8'));
  const anims = player['minecraft:client_entity'].description.animations;
  const vanillaSlots = [
    'move.arms', 'move.legs', 'swimming', 'swimming.legs',
    'riding.arms', 'riding.legs', 'charging', 'attack.positions',
    'attack.rotations', 'sneaking', 'bob', 'use_item_progress',
    'skeleton_attack', 'sleeping', 'shield_block_main_hand', 'shield_block_off_hand',
  ];
  for (const slot of vanillaSlots) {
    assert.equal(anims[slot], 'animation.humanoid.base_pose', `Slot ${slot} must not double-play Naruto animations`);
  }
});

test('core movement animations use smooth sinusoidal curves and grounded attack feet', () => {
  const animFile = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'animations/naruto_player.animation.json'), 'utf8'));
  const anims = animFile.animations;
  for (const key of ['idle', 'walk', 'normal_run', 'naruto_run', 'jump', 'fall', 'land', 'attack']) {
    const clip = anims[`animation.naruto_player.${key}`];
    assert.ok(clip, `Missing clip ${key}`);
    assert.ok(!clip.override_previous_animation, `${key} should not lock look_at_target head rotation`);
    const raw = JSON.stringify(clip);
    assert.ok(!raw.includes('math.abs(math.sin'), `${key} should not use sharp math.abs(math.sin) bounce`);
  }
  assert.equal(anims['animation.naruto_player.attack'].bones.rightLeg.position, undefined, 'Attack rightLeg must stay grounded');
  assert.equal(anims['animation.naruto_player.attack'].bones.leftLeg.position, undefined, 'Attack leftLeg must stay grounded');
});

test('BP scripts contain zero deprecated 4-arg applyKnockback, undefined safeParticle, or confusion effect', () => {
  const jsFiles = walkFiles(path.join(BP_DIR, 'scripts'), '.js');
  const badKnocks: string[] = [];
  const badParticles: string[] = [];
  const badEffects: string[] = [];
  const fourArgRe = /\.applyKnockback\(\s*[^,{][^;)]*,[^,)]*,[^,)]*,[^,)]*\)/;

  for (const file of jsFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    if (fourArgRe.test(src)) badKnocks.push(rel);
    if (/\bsafeParticle\s*\(/.test(src)) badParticles.push(rel);
    if (/"confusion"/.test(src)) badEffects.push(rel);
  }
  assert.deepEqual(badKnocks, [], `Deprecated 4-arg applyKnockback found: ${badKnocks.join(', ')}`);
  assert.deepEqual(badParticles, [], `Undefined safeParticle found: ${badParticles.join(', ')}`);
  assert.deepEqual(badEffects, [], `Invalid effect id "confusion" found: ${badEffects.join(', ')}`);
});

test('all held weapon and item attachables bind to hand bone with real 3D geometry and attack_time script', () => {
  const geoDir = path.join(RP_DIR, 'models/entity');
  const geoMap = new Map<string, any>();
  for (const file of walkFiles(geoDir, '.geo.json')) {
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const geo of json['minecraft:geometry'] ?? []) {
      geoMap.set(geo.description.identifier, { file: path.basename(file), format: json.format_version, geo });
    }
  }

  const skip = new Set([
    'akatsuki_cloak.json', 'akatsuki_hat.json', 'kage_cloak.json', 'kage_hat.json',
    'jonin_headband.json', 'jonin_vest.json', 'jonin_legs.json', 'jonin_boots.json',
    'anbu_mask.json', 'anbu_chest.json', 'anbu_legs.json', 'anbu_boots.json', 'obito_mask.json',
  ]);
  const customSculpted = new Set(['ninja_scroll.json', 'jutsu_caster.json', 'chakra_focus.json']);

  for (const name of fs.readdirSync(path.join(RP_DIR, 'attachables')).sort()) {
    if (!name.endsWith('.json') || skip.has(name)) continue;
    const data = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'attachables', name), 'utf8'));
    const desc = data['minecraft:attachable'].description;

    const entry = geoMap.get(desc.geometry.default);
    assert.ok(entry, `${name} references missing geometry ${desc.geometry.default}`);
    assert.equal(entry.format, '1.16.0', `${entry.file} must use format_version 1.16.0`);
    assert.equal(
      entry.geo.bones[0]?.binding,
      'q.item_slot_to_bone_name(c.item_slot)',
      `${entry.file} must bind root bone to q.item_slot_to_bone_name(c.item_slot)`
    );

    if (!customSculpted.has(name)) {
      const pre = desc.scripts?.pre_animation ?? [];
      assert.ok(
        pre.some((line: string) => line.includes('c.owning_entity->v.attack_time')),
        `${name} must copy c.owning_entity->v.attack_time in scripts.pre_animation`
      );
      const cubes = entry.geo.bones.flatMap((b: any) => b.cubes ?? []);
      assert.ok(cubes.length >= 10, `${entry.file} should be a real 3D extruded mesh (>=10 cubes), got ${cubes.length}`);
      for (const cube of cubes) {
        assert.equal(Object.keys(cube.uv ?? {}).length, 6, `${entry.file} cube must map all 6 faces`);
      }
    }
  }
});

test('single-weapon icons and kabutowari slot render controllers never show phantom pairs', () => {
  const it = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'textures/item_texture.json'), 'utf8')).texture_data;
  assert.equal(it.naruto_kiba_blade.textures, 'textures/items/kiba_blade_single');
  assert.equal(it.naruto_hiramekarei.textures, 'textures/items/hiramekarei_single');
  assert.equal(it.naruto_kabutowari.textures, 'textures/items/kabutowari_axe');
  assert.equal(it.naruto_senbon.textures, 'textures/items/senbon_single');

  const rc = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'render_controllers/naruto_items.render_controllers.json'), 'utf8')).render_controllers;
  assert.equal(rc['controller.render.naruto_kabutowari_main'].part_visibility[0]['*'], "c.item_slot != 'off_hand'");
  assert.equal(rc['controller.render.naruto_kabutowari_offhand'].part_visibility[0]['*'], "c.item_slot == 'off_hand'");
});

test('weapon and combat animations use smooth curves, exit guards, and q.is_item_name_any', () => {
  const wAnim = fs.readFileSync(path.join(RP_DIR, 'animations/naruto_weapons.animation.json'), 'utf8');
  assert.ok(!wAnim.includes('math.abs(math.sin'), 'naruto_weapons.animation.json must not use sharp abs(sin)');

  const wcAnim = fs.readFileSync(path.join(RP_DIR, 'animations/naruto_weapon_combat.animation.json'), 'utf8');
  assert.ok(!wcAnim.includes('math.abs(math.sin'), 'naruto_weapon_combat.animation.json must not use sharp abs(sin)');

  const wcCtrlRaw = fs.readFileSync(path.join(RP_DIR, 'animation_controllers/naruto_weapon_combat.animation_controllers.json'), 'utf8');
  assert.ok(!wcCtrlRaw.includes('q.get_equipped_item_name'), 'weapon combat controller must use q.is_item_name_any instead of deprecated q.get_equipped_item_name');

  const wCtrl = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'animation_controllers/naruto_weapons.animation_controllers.json'), 'utf8')).animation_controllers;
  for (const [name, ctrl] of Object.entries<any>(wCtrl)) {
    const attackExit = JSON.stringify(ctrl.states.attack.transitions);
    assert.ok(attackExit.includes('q.anim_time >='), `${name} attack state needs q.anim_time exit guard`);
  }
});

test('full RP/BP parity: no deprecated queries, complete 6-face hair UVs, all boss particles present, and v2 item components', () => {
  const playerCtrlRaw = fs.readFileSync(path.join(RP_DIR, 'animation_controllers/naruto_player.animation_controllers.json'), 'utf8');
  assert.ok(!playerCtrlRaw.includes('q.get_equipped_item_name'), 'player controller must use q.is_item_name_any');

  const playerAnimRaw = fs.readFileSync(path.join(RP_DIR, 'animations/naruto_player.animation.json'), 'utf8');
  assert.ok(!playerAnimRaw.includes('math.abs(math.sin'), 'naruto_player.animation.json must not contain math.abs(math.sin)');

  const wcAnim = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'animations/naruto_weapon_combat.animation.json'), 'utf8')).animations;
  for (const [k, clip] of Object.entries<any>(wcAnim)) {
    if (k.endsWith('_idle') || k.endsWith('_walk') || k.endsWith('_sprint')) {
      assert.ok(!clip.override_previous_animation, `${k} should not lock look_at_target head rotation`);
    }
  }

  const partialUvs: string[] = [];
  for (const file of walkFiles(path.join(RP_DIR, 'models/entity'), '.geo.json')) {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const g of j['minecraft:geometry'] ?? []) {
      for (const b of g.bones ?? []) {
        for (const c of b.cubes ?? []) {
          if (c.uv && typeof c.uv === 'object' && !Array.isArray(c.uv) && Object.keys(c.uv).length < 6) {
            partialUvs.push(`${path.basename(file)}:${b.name}`);
          }
        }
      }
    }
  }
  assert.deepEqual(partialUvs, [], `Incomplete per-face UV cubes found: ${partialUvs.join(', ')}`);

  assert.ok(fs.existsSync(path.join(RP_DIR, 'particles/naruto_water_surge.particle.json')), 'Missing naruto:water_surge particle');
  assert.ok(fs.existsSync(path.join(RP_DIR, 'particles/naruto_lightning_bolt.particle.json')), 'Missing naruto:lightning_bolt particle');

  const kab = JSON.parse(fs.readFileSync(path.join(BP_DIR, 'items/kabutowari.json'), 'utf8'))['minecraft:item'].components;
  assert.equal(kab['minecraft:custom_components'], undefined, 'kabutowari.json should use v2 custom component syntax');
  assert.deepEqual(kab['naruto:kabutowari_use'], {}, 'kabutowari.json must declare naruto:kabutowari_use component object');
});
