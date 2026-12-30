import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PHASE7_EXAMS,
  PHASE7_NPCS,
  PHASE7_QUESTS,
  PHASE7_SHOP_ITEMS,
  evaluateExamEligibility,
  evaluateShopPurchase,
  evaluateWhiteZetsuState,
} from './phase7Logic';

test('Phase 7 defines 6 unique allied NPCs matching BP entities and RP skins', () => {
  assert.equal(PHASE7_NPCS.length, 6);
  const ids = new Set(PHASE7_NPCS.map((n) => n.entityId));
  assert.equal(ids.size, 6);

  const root = process.cwd();
  for (const npc of PHASE7_NPCS) {
    const shortId = npc.entityId.replace('naruto:', '');
    assert.ok(fs.existsSync(path.join(root, 'addon', 'Naruto_BP', 'entities', `${shortId}.json`)), `Missing BP entity ${shortId}`);
    assert.ok(fs.existsSync(path.join(root, 'addon', 'Naruto_RP', 'entity', `${shortId}.entity.json`)), `Missing RP entity ${shortId}`);
    assert.ok(fs.existsSync(path.join(root, 'addon', 'Naruto_RP', 'textures', 'entity', `${shortId}.png`)), `Missing skin PNG ${shortId}`);
  }
});

test('all shop items in addon phase7_data.js reference real addon item JSON files', () => {
  const root = process.cwd();
  const itemsDir = path.join(root, 'addon', 'Naruto_BP', 'items');
  const existing = new Set(fs.readdirSync(itemsDir).map((f) => `naruto:${f.replace(/\.json$/, '')}`));

  for (const it of PHASE7_SHOP_ITEMS) {
    assert.ok(existing.has(it.itemId), `Shop item missing from addon: ${it.itemId}`);
  }

  const buyOk = evaluateShopPurchase(200, 85);
  assert.equal(buyOk.ok, true);
  assert.equal(buyOk.nextRyo, 115);

  const buyFail = evaluateShopPurchase(30, 85);
  assert.equal(buyFail.ok, false);
  assert.equal(buyFail.nextRyo, 30);
});

test('quest ranks span D through S and exams compute wave totals and prerequisites', () => {
  const ranks = new Set(PHASE7_QUESTS.map((q) => q.rank));
  assert.deepEqual([...ranks].sort(), ['A', 'B', 'C', 'D', 'S']);

  const chuninFail = evaluateExamEligibility({ examId: 'chunin', rankIndex: 0, xp: 100, ryo: 100 });
  assert.equal(chuninFail.ok, false);

  const chuninOk = evaluateExamEligibility({ examId: 'chunin', rankIndex: 1, xp: 300, ryo: 100 });
  assert.equal(chuninOk.ok, true);
  assert.equal(chuninOk.totalEnemies, 8);
  assert.equal(PHASE7_EXAMS.chunin.unlockStatus, 'chunin_ready');

  const joninOk = evaluateExamEligibility({ examId: 'jonin', rankIndex: 2, xp: 750, ryo: 200 });
  assert.equal(joninOk.ok, true);
  assert.equal(joninOk.totalEnemies, 17);
});

test('White Zetsu splits once at <=40% HP and qualifies as Edo host at <=30% HP', () => {
  assert.equal(evaluateWhiteZetsuState({ hpPercent: 60, alreadySplit: false, isClone: false }).shouldSplit, false);

  const splitOnly = evaluateWhiteZetsuState({ hpPercent: 38, alreadySplit: false, isClone: false });
  assert.equal(splitOnly.shouldSplit, true);
  assert.equal(splitOnly.validEdoHost, false);

  const splitAndHost = evaluateWhiteZetsuState({ hpPercent: 25, alreadySplit: false, isClone: false });
  assert.equal(splitAndHost.shouldSplit, true);
  assert.equal(splitAndHost.validEdoHost, true);

  const cloneState = evaluateWhiteZetsuState({ hpPercent: 25, alreadySplit: false, isClone: true });
  assert.equal(cloneState.shouldSplit, false);
  assert.equal(cloneState.validEdoHost, true);
});
