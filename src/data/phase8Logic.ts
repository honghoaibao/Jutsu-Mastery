import {
  AKATSUKI_BOSSES,
  AKATSUKI_PHASE_THRESHOLDS,
  BOSS_ELEMENT_LABELS,
  resolveAkatsukiPhase,
  selectBossJutsu as selectBossJutsuRaw,
} from '../../addon/Naruto_BP/scripts/phase8/phase8_data.js';

export interface BossJutsuEntry {
  id: string;
  name: string;
  element: string;
  unlockPhase: number;
  range: number;
  preferredMinDist: number;
  damageMult: number;
  cooldownSec: number;
  telegraphTicks: number;
  desc: string;
  particle: string;
  sound: string;
}

export interface AkatsukiPhaseInfo {
  phase: number;
  label: string;
  hpRange: string;
  damageMult: number;
  speedBoost: number;
  skillName: string;
  skillDesc: string;
  particle: string;
  sound: string;
}

export interface AkatsukiBossEntry {
  id: string;
  entityId: string;
  name: string;
  displayName: string;
  title: string;
  ringItem: string;
  ringLabel: string;
  soulId: string;
  maxHp: number;
  baseDamage: number;
  speed: number;
  scale: number;
  xpReward: number;
  ryoReward: number;
  accentHex: string;
  spawnEgg: { base: string; overlay: string };
  rareDrop: { itemId: string; chance: number; label: string };
  jutsus: BossJutsuEntry[];
  phases: AkatsukiPhaseInfo[];
}

export const PHASE8_BOSSES = AKATSUKI_BOSSES as AkatsukiBossEntry[];
export const PHASE8_THRESHOLDS = AKATSUKI_PHASE_THRESHOLDS;
export const BOSS_ELEMENTS = BOSS_ELEMENT_LABELS as Record<string, string>;

export function selectBossJutsu(
  boss: AkatsukiBossEntry,
  phase: number,
  distance = 5,
  lastJutsuId = '',
  nowTick = 0,
  cooldownMap: Record<string, number> = {}
): BossJutsuEntry | null {
  return selectBossJutsuRaw(
    boss,
    phase,
    distance,
    lastJutsuId,
    nowTick,
    cooldownMap
  ) as BossJutsuEntry | null;
}

export interface BossJutsuPreview extends BossJutsuEntry {
  elementLabel: string;
  unlocked: boolean;
  estimatedDamage: number;
  telegraphSec: number;
  recommended: boolean;
}

export interface BossFightEval {
  boss: AkatsukiBossEntry;
  phase: number;
  phaseInfo: AkatsukiPhaseInfo;
  hpCurrent: number;
  hpRatio: number;
  effectiveDamage: number;
  effectiveSpeed: number;
  skillCooldownSec: number;
  jutsus: BossJutsuPreview[];
  specialNotes: string[];
}

export function evaluateAkatsukiState(bossId: string, hpPercent: number): BossFightEval {
  const boss = PHASE8_BOSSES.find((b) => b.id === bossId) ?? PHASE8_BOSSES[0];
  const clampedPct = Math.max(0, Math.min(100, hpPercent));
  const hpRatio = clampedPct / 100;
  const phase = resolveAkatsukiPhase(hpRatio);
  const phaseInfo = boss.phases[phase - 1] ?? boss.phases[0];
  const hpCurrent = Math.round(boss.maxHp * hpRatio);
  const effectiveDamage = Math.round(boss.baseDamage * phaseInfo.damageMult);
  const effectiveSpeed = Number((boss.speed + phaseInfo.speedBoost).toFixed(2));
  const skillCooldownSec = phase === 3 ? 4.75 : phase === 2 ? 6 : 7.25;

  const recommended = selectBossJutsu(boss, phase, 6, '', 0, {});
  const jutsus: BossJutsuPreview[] = boss.jutsus.map((j) => ({
    ...j,
    elementLabel: BOSS_ELEMENTS[j.element] ?? j.element,
    unlocked: j.unlockPhase <= phase,
    estimatedDamage: Math.max(4, Math.round(boss.baseDamage * phaseInfo.damageMult * j.damageMult * 0.78)),
    telegraphSec: Number((j.telegraphTicks / 20).toFixed(1)),
    recommended: recommended?.id === j.id,
  }));

  const specialNotes: string[] = [];
  if (boss.id === 'obito') specialNotes.push('Miễn sát thương Kamui 1.3s khi dịch chuyển sau lưng.');
  if (boss.id === 'hidan' && phase >= 2) specialNotes.push('Huyết Ấn Jashin: phản 25% sát thương cận chiến.');
  if ((boss.id === 'kakuzu' || boss.id === 'hidan') && phase === 3) {
    specialNotes.push(`Tự hồi ${boss.id === 'kakuzu' ? '+30 HP' : '+24 HP'} một lần khi bước vào Phase 3.`);
  }
  if (boss.id === 'zetsu' && phase >= 2) {
    specialNotes.push(phase === 2 ? 'Triệu hồi viện binh: 2 White Zetsu thường.' : 'Triệu hồi 1 White Zetsu + 1 Tinh Anh.');
  }
  if (boss.id === 'itachi' && phase === 3) specialNotes.push('Susanoo Huyết Hồng: tự bật kháng sát thương mạnh (Resistance II).');
  if (boss.id === 'kisame') specialNotes.push(`Samehada rút ${phase === 3 ? '20–40' : phase === 2 ? '20–25' : '20'} Chakra tùy chiêu.`);

  return {
    boss,
    phase,
    phaseInfo,
    hpCurrent,
    hpRatio,
    effectiveDamage,
    effectiveSpeed,
    skillCooldownSec,
    jutsus,
    specialNotes,
  };
}
