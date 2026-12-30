import test from 'node:test';
import assert from 'node:assert/strict';
import { JUTSUS_CATALOG } from './jutsusCatalog';
import {
  VFX_CATALOG,
  computeParticleBudget,
  filterVfxCatalog,
  getVfxById,
  getVfxGroupCounts,
} from './vfxCatalog';

test('VFX_CATALOG covers all 52 jutsus, 14 weapon combos, and 8 special modes', () => {
  const counts = getVfxGroupCounts();
  assert.equal(counts.jutsu, JUTSUS_CATALOG.length);
  assert.equal(counts.weapon, 14);
  assert.equal(counts.mode, 8);
  assert.equal(counts.all, 74);

  for (const j of JUTSUS_CATALOG) {
    assert.ok(getVfxById(j.id), `Missing VFX spec for ${j.id}`);
  }
});

test('Kabutowari VFX reflects 5-hit split Axe + Hammer combo and anvil shatter audio', () => {
  const kab = getVfxById('weapon:kabutowari');
  assert.ok(kab);
  assert.equal(kab.comboSteps?.length, 5);
  assert.equal(kab.soundId, 'random.anvil_land');
  assert.equal(kab.relatedItemId, 'kabutowari');
  assert.ok(kab.patterns.includes('slash_arc'));
  assert.ok(kab.patterns.includes('shockwave_ring'));
});

test('computeParticleBudget caps and scales cleanly for mobile VFX mode', () => {
  assert.equal(computeParticleBudget(200, false), 200);
  assert.equal(computeParticleBudget(200, true), 90);
  assert.equal(computeParticleBudget(500, false), 220);
  assert.equal(computeParticleBudget(10, true), 24);
});

test('filterVfxCatalog searches across titles, elements, and RP particle IDs', () => {
  const res = filterVfxCatalog(VFX_CATALOG, 'weapon', 'all', 'kabutowari');
  assert.equal(res.length, 1);
  assert.equal(res[0].id, 'weapon:kabutowari');

  const meteorRes = filterVfxCatalog(VFX_CATALOG, 'mode', 'all', 'susanoo_madara');
  assert.equal(meteorRes.length, 1);
  assert.ok(meteorRes[0].patterns.includes('meteor'));
});
