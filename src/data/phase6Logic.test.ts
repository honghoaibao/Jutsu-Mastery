import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canMeditateSageMode,
  computeSusanooHit,
  evaluateEdoSummon,
  getSusanooMaxHp,
  resolveSharinganStage,
} from './phase6Logic';
import { JUTSUS_CATALOG } from './jutsusCatalog';

test('catalog contains exactly 26 phase 5 and 26 phase 6 jutsus (52 total)', () => {
  assert.equal(JUTSUS_CATALOG.length, 52);
  assert.equal(JUTSUS_CATALOG.filter((j) => j.phase === 5).length, 26);
  assert.equal(JUTSUS_CATALOG.filter((j) => j.phase === 6).length, 26);
});

test('Susanoo max HP reflects variant multipliers accurately', () => {
  assert.equal(getSusanooMaxHp('shisui', 3), Math.round(360 * 0.85));
  assert.equal(getSusanooMaxHp('itachi', 3), 360);
  assert.equal(getSusanooMaxHp('madara', 4), Math.round(560 * 1.2));
  assert.equal(getSusanooMaxHp('sasuke', 0), 0);
});

test('Itachi Yata Mirror blocks 80% front magic/projectile but leaves back open', () => {
  const front = computeSusanooHit({
    variantId: 'itachi',
    stage: 2,
    currentShield: 220,
    rawDamage: 20,
    cause: 'magic',
    fromFront: true,
    attackerGate7Plus: false,
  });
  assert.equal(front.reductionApplied, 0.8);
  assert.equal(front.hpDamageTaken, 4);

  const back = computeSusanooHit({
    variantId: 'itachi',
    stage: 2,
    currentShield: 220,
    rawDamage: 20,
    cause: 'magic',
    fromFront: false,
    attackerGate7Plus: false,
  });
  assert.equal(back.reductionApplied, 0);
  assert.equal(back.hpDamageTaken, 20);
});

test('Gate 7+ attacker doubles Susanoo shield damage and shatters low shield', () => {
  const hit = computeSusanooHit({
    variantId: 'shisui',
    stage: 1,
    currentShield: 50,
    rawDamage: 15,
    cause: 'melee',
    fromFront: true,
    attackerGate7Plus: true,
  });
  assert.equal(hit.shieldDamage, 90);
  assert.equal(hit.remainingShield, 0);
  assert.equal(hit.shattered, true);
});

test('Sharingan progression reaches Mangekyo and EMS with Blood Eye Essence', () => {
  assert.equal(resolveSharinganStage({ kills: 5, bossKills: 0, rankIndex: 0, hasBloodEyeEssence: false }).stage, 0);
  assert.equal(resolveSharinganStage({ kills: 10, bossKills: 0, rankIndex: 1, hasBloodEyeEssence: false }).stage, 1);
  assert.equal(resolveSharinganStage({ kills: 80, bossKills: 0, rankIndex: 2, hasBloodEyeEssence: false }).stage, 3);
  assert.equal(resolveSharinganStage({ kills: 80, bossKills: 1, rankIndex: 3, hasBloodEyeEssence: false }).stage, 4);
  assert.equal(resolveSharinganStage({ kills: 80, bossKills: 1, rankIndex: 3, hasBloodEyeEssence: true }).stage, 5);
});

test('Edo Tensei validates host HP, locks 15% chakra, applies backfire risk & Amaterasu burn', () => {
  const badHost = evaluateEdoSummon({
    soulId: 'edo_madara',
    casterRank: 3,
    baseMaxChakra: 460,
    hostHpPercent: 50,
    hostIsValidMob: true,
    burnedByAmaterasu: false,
  });
  assert.equal(badHost.canSummon, false);

  const okBackfire = evaluateEdoSummon({
    soulId: 'edo_madara',
    casterRank: 3,
    baseMaxChakra: 460,
    hostHpPercent: 20,
    hostIsValidMob: true,
    burnedByAmaterasu: false,
  });
  assert.equal(okBackfire.canSummon, true);
  assert.equal(okBackfire.reservedChakra, 69);
  assert.equal(okBackfire.backfireRiskPct, 20);
  assert.equal(okBackfire.regenPer3s, 20);

  const burned = evaluateEdoSummon({
    soulId: 'edo_madara',
    casterRank: 5,
    baseMaxChakra: 1000,
    hostHpPercent: 10,
    hostIsValidMob: true,
    burnedByAmaterasu: true,
  });
  assert.equal(burned.backfireRiskPct, 0);
  assert.equal(burned.regenPer3s, 4);
});

test('Sage Mode meditation rejects blizzard/sandstorm and indoor locations', () => {
  assert.equal(canMeditateSageMode({ isSneakingStill: true, underOpenSky: true, disaster: 'none' }).ok, true);
  assert.equal(canMeditateSageMode({ isSneakingStill: true, underOpenSky: false, disaster: 'none' }).ok, false);
  assert.equal(canMeditateSageMode({ isSneakingStill: true, underOpenSky: true, disaster: 'blizzard' }).ok, false);
});
