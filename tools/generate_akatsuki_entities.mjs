import fs from 'node:fs';
import path from 'node:path';
import { AKATSUKI_BOSSES } from '../addon/Naruto_BP/scripts/phase8/phase8_data.js';

const ROOT = process.cwd();
const BP_ENT_DIR = path.join(ROOT, 'addon', 'Naruto_BP', 'entities');
const BP_LOOT_DIR = path.join(ROOT, 'addon', 'Naruto_BP', 'loot_tables', 'entities');
const RP_ENT_DIR = path.join(ROOT, 'addon', 'Naruto_RP', 'entity');

fs.mkdirSync(BP_ENT_DIR, { recursive: true });
fs.mkdirSync(BP_LOOT_DIR, { recursive: true });
fs.mkdirSync(RP_ENT_DIR, { recursive: true });

for (const boss of AKATSUKI_BOSSES) {
  const shortId = `akatsuki_${boss.id}`;
  const p2 = boss.phases[1];
  const p3 = boss.phases[2];

  // 1. Behavior Pack Entity JSON (Bedrock 1.26.10, zero deprecated minecraft:pushable)
  const bpDoc = {
    format_version: '1.26.10',
    'minecraft:entity': {
      description: {
        identifier: boss.entityId,
        is_spawnable: true,
        is_summonable: true,
        is_experimental: false,
      },
      component_groups: {
        'naruto:phase_2': {
          'minecraft:attack': { damage: Math.round(boss.baseDamage * p2.damageMult) },
          'minecraft:movement': { value: Number((boss.speed + p2.speedBoost).toFixed(2)) },
        },
        'naruto:phase_3': {
          'minecraft:attack': { damage: Math.round(boss.baseDamage * p3.damageMult) },
          'minecraft:movement': { value: Number((boss.speed + p3.speedBoost).toFixed(2)) },
          'minecraft:scale': { value: Number((boss.scale + 0.05).toFixed(2)) },
        },
      },
      components: {
        'minecraft:type_family': {
          family: ['akatsuki', 'boss', 'monster', 'mob'],
        },
        'minecraft:health': {
          value: boss.maxHp,
          max: boss.maxHp,
        },
        'minecraft:boss': {
          should_darken_sky: false,
          hud_range: 48,
          name: `${boss.name} — Akatsuki`,
        },
        'minecraft:scale': {
          value: boss.scale,
        },
        'minecraft:collision_box': {
          width: 0.7,
          height: 1.95,
        },
        'minecraft:movement': {
          value: boss.speed,
        },
        'minecraft:movement.basic': {},
        'minecraft:navigation.walk': {
          can_path_over_water: true,
          avoid_water: false,
        },
        'minecraft:jump.static': {},
        'minecraft:physics': {},
        'minecraft:pushable_by_block': {},
        'minecraft:pushable_by_entity': {
          is_pushable: true,
        },
        'minecraft:knockback_resistance': {
          value: 0.65,
        },
        'minecraft:fire_immune': boss.id === 'itachi' || boss.id === 'pain' || boss.id === 'obito',
        'minecraft:attack': {
          damage: boss.baseDamage,
        },
        'minecraft:loot': {
          table: `loot_tables/entities/${shortId}.json`,
        },
        'minecraft:experience_reward': {
          on_death: 'query.last_hit_by_player ? 45 : 0',
        },
        'minecraft:behavior.melee_attack': {
          priority: 2,
          speed_multiplier: 1.18,
          track_target: true,
        },
        'minecraft:behavior.nearest_attackable_target': {
          priority: 3,
          within_radius: 32,
          entity_types: [
            {
              filters: { test: 'is_family', subject: 'other', value: 'player' },
              max_dist: 32,
            },
          ],
        },
        'minecraft:behavior.random_stroll': {
          priority: 5,
          speed_multiplier: 0.85,
        },
        'minecraft:behavior.look_at_player': {
          priority: 6,
          look_distance: 16,
        },
      },
      events: {
        'naruto:enter_phase2': {
          add: { component_groups: ['naruto:phase_2'] },
        },
        'naruto:enter_phase3': {
          remove: { component_groups: ['naruto:phase_2'] },
          add: { component_groups: ['naruto:phase_3'] },
        },
      },
    },
  };
  fs.writeFileSync(path.join(BP_ENT_DIR, `${shortId}.json`), JSON.stringify(bpDoc, null, 2) + '\n', 'utf8');

  // 2. Loot Table (guaranteed Ryo, Akatsuki fabric, DNA sample, matching Ring + signature rare drop)
  const rareCount =
    boss.rareDrop.itemId === 'naruto:paper_bomb'
      ? boss.id === 'deidara' ? 8 : 6
      : boss.rareDrop.itemId === 'naruto:ryo_coin_100'
      ? 3
      : boss.rareDrop.itemId === 'naruto:dna_sample'
      ? 2
      : 1;

  const lootPools = [
    {
      rolls: 1,
      entries: [
        {
          type: 'item',
          name: 'naruto:ryo_coin_100',
          weight: 100,
          functions: [{ function: 'set_count', count: { min: 2, max: 4 } }],
        },
      ],
    },
    {
      rolls: 1,
      entries: [
        {
          type: 'item',
          name: 'naruto:akatsuki_fabric',
          weight: 100,
          functions: [{ function: 'set_count', count: { min: 1, max: 3 } }],
        },
      ],
    },
    {
      rolls: 1,
      conditions: [{ condition: 'killed_by_player' }],
      entries: [
        {
          type: 'item',
          name: 'naruto:dna_sample',
          weight: 100,
          functions: [{ function: 'set_count', count: 1 }],
        },
      ],
    },
    {
      rolls: 1,
      conditions: [{ condition: 'killed_by_player' }],
      entries: [
        {
          type: 'item',
          name: boss.ringItem,
          weight: 100,
          functions: [{ function: 'set_count', count: 1 }],
        },
      ],
    },
    {
      rolls: 1,
      conditions: [
        { condition: 'killed_by_player' },
        ...(boss.rareDrop.chance < 1 ? [{ condition: 'random_chance', chance: boss.rareDrop.chance }] : []),
      ],
      entries: [
        {
          type: 'item',
          name: boss.rareDrop.itemId,
          weight: 100,
          functions: [{ function: 'set_count', count: rareCount }],
        },
      ],
    },
  ];
  fs.writeFileSync(path.join(BP_LOOT_DIR, `${shortId}.json`), JSON.stringify({ pools: lootPools }, null, 2) + '\n', 'utf8');

  // 3. Resource Pack Client Entity JSON
  const rpDoc = {
    format_version: '1.10.0',
    'minecraft:client_entity': {
      description: {
        identifier: boss.entityId,
        materials: { default: 'entity_alphatest' },
        textures: { default: `textures/entity/${shortId}` },
        geometry: { default: `geometry.naruto_${shortId}` },
        spawn_egg: { base_color: boss.spawnEgg.base, overlay_color: boss.spawnEgg.overlay },
        animations: {
          look_at_target: 'animation.common.look_at_target',
          naruto_player_move: 'controller.animation.naruto_player.movement',
          naruto_player_action: 'controller.animation.naruto_player.action',
          naruto_idle: 'animation.naruto_player.idle',
          naruto_idle_alert: 'animation.naruto_player.idle_alert',
          naruto_idle_seal: 'animation.naruto_player.idle_seal',
          naruto_idle_stretch: 'animation.naruto_player.idle_stretch',
          naruto_walk: 'animation.naruto_player.walk',
          naruto_run: 'animation.naruto_player.naruto_run',
          naruto_normal_run: 'animation.naruto_player.normal_run',
          naruto_sneak: 'animation.naruto_player.sneak',
          naruto_sneak_walk: 'animation.naruto_player.sneak_walk',
          naruto_jump: 'animation.naruto_player.jump',
          naruto_fall: 'animation.naruto_player.fall',
          naruto_land: 'animation.naruto_player.land',
          naruto_attack: 'animation.naruto_player.attack',
          naruto_block: 'animation.naruto_player.block',
          naruto_use_cast: 'animation.naruto_player.use_cast',
          naruto_swim: 'animation.naruto_player.swim',
          naruto_ride: 'animation.naruto_player.ride',
          naruto_glide: 'animation.naruto_player.glide',
          naruto_sleep: 'animation.naruto_player.sleep',
          naruto_hurt: 'animation.naruto_player.hurt',
        },
        scripts: {
          animate: ['look_at_target', 'naruto_player_move', 'naruto_player_action'],
        },
        render_controllers: ['controller.render.default'],
      },
    },
  };
  fs.writeFileSync(path.join(RP_ENT_DIR, `${shortId}.entity.json`), JSON.stringify(rpDoc, null, 2) + '\n', 'utf8');
}

console.log(`Generated ${AKATSUKI_BOSSES.length} BP entities, ${AKATSUKI_BOSSES.length} loot tables, and ${AKATSUKI_BOSSES.length} RP client entities.`);
