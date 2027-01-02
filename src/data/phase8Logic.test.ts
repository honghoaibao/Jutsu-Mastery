import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PHASE8_BOSSES, evaluateAkatsukiState, selectBossJutsu } from './phase8Logic';
import { EDO_SOULS, mapEntityToEdoSoulId } from '../../addon/Naruto_BP/scripts/edo/edo_data.js';

const ROOT = process.cwd();

function readPngSize(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('Phase 8 defines exactly 10 unique Akatsuki bosses mapped to 10 unique rings', () => {
  assert.equal(PHASE8_BOSSES.length, 10);
  const ids = new Set(PHASE8_BOSSES.map((b) => b.id));
  const rings = new Set(PHASE8_BOSSES.map((b) => b.ringItem));
  assert.equal(ids.size, 10);
  assert.equal(rings.size, 10);
});

test('all 10 Akatsuki bosses have valid BP entities, RP entities, loot tables, sculpted models & Ultra-HD 512x512 skins', () => {
  for (const boss of PHASE8_BOSSES) {
    const shortId = `akatsuki_${boss.id}`;
    const bpPath = path.join(ROOT, 'addon/Naruto_BP/entities', `${shortId}.json`);
    const lootPath = path.join(ROOT, 'addon/Naruto_BP/loot_tables/entities', `${shortId}.json`);
    const rpPath = path.join(ROOT, 'addon/Naruto_RP/entity', `${shortId}.entity.json`);
    const geoPath = path.join(ROOT, 'addon/Naruto_RP/models/entity', `${shortId}.geo.json`);
    const texPath = path.join(ROOT, 'addon/Naruto_RP/textures/entity', `${shortId}.png`);
    const ringPath = path.join(ROOT, 'addon/Naruto_BP/items', `${boss.ringItem.replace('naruto:', '')}.json`);

    assert.ok(fs.existsSync(bpPath), `Missing BP entity for ${boss.id}`);
    assert.ok(fs.existsSync(lootPath), `Missing loot table for ${boss.id}`);
    assert.ok(fs.existsSync(rpPath), `Missing RP client entity for ${boss.id}`);
    assert.ok(fs.existsSync(geoPath), `Missing .geo.json model for ${boss.id}`);
    assert.ok(fs.existsSync(texPath), `Missing HD skin PNG for ${boss.id}`);
    assert.ok(fs.existsSync(ringPath), `Missing ring item JSON for ${boss.ringItem}`);

    const dims = readPngSize(texPath);
    assert.equal(dims.width, 512, `${boss.id} texture width must be 512px`);
    assert.equal(dims.height, 512, `${boss.id} texture height must be 512px`);

    const bpDoc = JSON.parse(fs.readFileSync(bpPath, 'utf8'));
    assert.equal(bpDoc.format_version, '1.26.10');
    const comp = bpDoc['minecraft:entity'].components;
    assert.ok(comp['minecraft:type_family'].family.includes('akatsuki'));
    assert.ok(comp['minecraft:boss'], `${boss.id} should show boss bar`);
    assert.equal(comp['minecraft:pushable'], undefined, 'Must not use deprecated minecraft:pushable');
    assert.ok(comp['minecraft:pushable_by_block']);
    assert.ok(comp['minecraft:pushable_by_entity']);

    const lootRaw = fs.readFileSync(lootPath, 'utf8');
    assert.ok(lootRaw.includes('naruto:dna_sample'), `${boss.id} must drop dna_sample`);
    assert.ok(lootRaw.includes(boss.ringItem), `${boss.id} must drop ${boss.ringItem}`);

    const edoSoulsMap = EDO_SOULS as Record<string, unknown>;
    assert.ok(edoSoulsMap[boss.soulId], `Invalid soulId ${boss.soulId} on ${boss.id}`);
    assert.ok(mapEntityToEdoSoulId(boss.entityId, boss.name), `mapEntityToEdoSoulId failed for ${boss.id}`);
  }
});

test('all 10 Akatsuki bosses define 3 unique jutsus (30 total) with valid combat metadata', () => {
  const jutsuIds = new Set<string>();
  for (const boss of PHASE8_BOSSES) {
    assert.equal(boss.jutsus.length, 3, `${boss.id} must define 3 jutsus`);
    const phases = boss.jutsus.map((j) => j.unlockPhase).sort();
    assert.deepEqual(phases, [1, 2, 3], `${boss.id} jutsus must unlock across phases 1, 2, and 3`);
    for (const j of boss.jutsus) {
      assert.ok(!jutsuIds.has(j.id), `Duplicate boss jutsu ID: ${j.id}`);
      jutsuIds.add(j.id);
      assert.ok(j.name.length > 0 && j.desc.length > 0);
      assert.ok(j.range >= 5 && j.range <= 20);
      assert.ok(j.damageMult >= 0.5 && j.damageMult <= 2.0);
      assert.ok(j.cooldownSec >= 4 && j.cooldownSec <= 20);
      assert.ok(j.telegraphTicks >= 0 && j.telegraphTicks <= 40);
    }
  }
  assert.equal(jutsuIds.size, 30);
});

test('selectBossJutsu enforces phase gating, avoids repeats, and respects cooldowns', () => {
  const pain = PHASE8_BOSSES.find((b) => b.id === 'pain')!;
  const p1Pick = selectBossJutsu(pain, 1, 5, '', 100, {});
  assert.equal(p1Pick?.id, 'pain_shinra_tensei');

  const p3Pick1 = selectBossJutsu(pain, 3, 6, '', 100, {});
  assert.equal(p3Pick1?.id, 'pain_chibaku_tensei');

  const p3AvoidRepeat = selectBossJutsu(pain, 3, 6, 'pain_chibaku_tensei', 100, {});
  assert.notEqual(p3AvoidRepeat?.id, 'pain_chibaku_tensei');

  const p3CooldownFallback = selectBossJutsu(pain, 3, 6, '', 100, {
    pain_chibaku_tensei: 500,
    pain_bansho_tenin: 500,
  });
  assert.equal(p3CooldownFallback?.id, 'pain_shinra_tensei');
});

test('3-phase thresholds transition smoothly at <=65% (P2) and <=32% (P3) HP', () => {
  const p1 = evaluateAkatsukiState('pain', 100);
  const p2 = evaluateAkatsukiState('pain', 65);
  const p3 = evaluateAkatsukiState('pain', 32);

  assert.equal(p1.phase, 1);
  assert.equal(p2.phase, 2);
  assert.equal(p3.phase, 3);
  assert.ok(p3.effectiveDamage > p2.effectiveDamage);
  assert.ok(p2.effectiveDamage > p1.effectiveDamage);
  assert.ok(p3.skillCooldownSec < p2.skillCooldownSec);
  assert.ok(p2.skillCooldownSec < p1.skillCooldownSec);
  assert.equal(p1.jutsus.filter((j) => j.unlocked).length, 1);
  assert.equal(p2.jutsus.filter((j) => j.unlocked).length, 2);
  assert.equal(p3.jutsus.filter((j) => j.unlocked).length, 3);
});

test('special mechanics activate at expected phases for Hidan, Zetsu, and Obito', () => {
  const hidanP1 = evaluateAkatsukiState('hidan', 80);
  const hidanP2 = evaluateAkatsukiState('hidan', 50);
  assert.equal(hidanP1.specialNotes.length, 0);
  assert.ok(hidanP2.specialNotes.some((n) => n.includes('25%')));

  const zetsuP3 = evaluateAkatsukiState('zetsu', 20);
  assert.ok(zetsuP3.specialNotes.some((n) => n.includes('Tinh Anh')));

  const obito = evaluateAkatsukiState('obito', 90);
  assert.ok(obito.specialNotes.some((n) => n.includes('Kamui')));
});
