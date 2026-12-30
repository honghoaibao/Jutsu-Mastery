export type SusanooVariantId = 'shisui' | 'itachi' | 'sasuke' | 'madara';

export interface SusanooVariant {
  id: SusanooVariantId;
  name: string;
  shortName: string;
  hexColor: string;
  hpMultiplier: number;
  costMultiplier: number;
  frontBlockReduction: number;
  skillName: string;
  summary: string;
}

export interface SusanooStage {
  stage: number;
  name: string;
  minRank: number;
  chakraPerSec: number;
  baseHp: number;
  dmgReduction: number;
  blockProjectileUnder: number;
  strainPerSec: number;
}

export const SUSANOO_STAGES: SusanooStage[] = [
  { stage: 0, name: 'Tắt', minRank: 0, chakraPerSec: 0, baseHp: 0, dmgReduction: 0, blockProjectileUnder: 0, strainPerSec: 0 },
  { stage: 1, name: 'Khung Xương (Ribcage)', minRank: 3, chakraPerSec: 4, baseHp: 120, dmgReduction: 0.40, blockProjectileUnder: 0, strainPerSec: 0.5 },
  { stage: 2, name: 'Bán Thân (Armored)', minRank: 3, chakraPerSec: 7, baseHp: 220, dmgReduction: 0.60, blockProjectileUnder: 5, strainPerSec: 1.0 },
  { stage: 3, name: 'Toàn Thân (Full Body)', minRank: 4, chakraPerSec: 10, baseHp: 360, dmgReduction: 0.68, blockProjectileUnder: 7, strainPerSec: 1.8 },
  { stage: 4, name: 'Toàn Chân Thể (Perfect)', minRank: 5, chakraPerSec: 15, baseHp: 560, dmgReduction: 0.78, blockProjectileUnder: 10, strainPerSec: 2.5 },
];

export const SUSANOO_VARIANTS: Record<SusanooVariantId, SusanooVariant> = {
  shisui: {
    id: 'shisui',
    name: 'Susanoo Lục Bảo (Shisui)',
    shortName: 'Shisui',
    hexColor: '#1ED760',
    hpMultiplier: 0.85,
    costMultiplier: 0.95,
    frontBlockReduction: 0,
    skillName: 'Tsukumo / Kotoamatsukami',
    summary: 'Cơ động nhất, mũi khoan lục bảo xuyên giáp + Kotoamatsukami (CD 180s). Máu khiên -15%.',
  },
  itachi: {
    id: 'itachi',
    name: 'Susanoo Đỏ Cam (Itachi)',
    shortName: 'Itachi',
    hexColor: '#FF5A1F',
    hpMultiplier: 1.0,
    costMultiplier: 1.0,
    frontBlockReduction: 0.80,
    skillName: 'Kiếm Totsuka / Yasaka Magatama',
    summary: 'Khiên Yata đỡ 80% đòn mặt trước, Kiếm Totsuka chặn hồi máu 3s & kết liễu mob <15% HP. Hở sau lưng.',
  },
  sasuke: {
    id: 'sasuke',
    name: 'Susanoo Tím Indigo (Sasuke)',
    shortName: 'Sasuke',
    hexColor: '#8A2BE2',
    hpMultiplier: 1.0,
    costMultiplier: 1.0,
    frontBlockReduction: 0,
    skillName: "Cung Enton / Indra's Arrow",
    summary: "Mũi tên lửa đen Amaterasu bắn xa 22 ô; Cấp 4 mở Indra's Arrow (+20% dmg khi mưa bão).",
  },
  madara: {
    id: 'madara',
    name: 'Susanoo Xanh Lam (Madara)',
    shortName: 'Madara',
    hexColor: '#1D4ED8',
    hpMultiplier: 1.20,
    costMultiplier: 1.15,
    frontBlockReduction: 0,
    skillName: 'Tứ Thủ Song Kiếm / Tengai Shinsei',
    summary: 'Bền nhất (+20% HP), chém quét 180° (7-14 ô). Có Rinnegan mở thiên thạch Tengai Shinsei.',
  },
};

export interface SusanooHitResult {
  hpDamageTaken: number;
  shieldDamage: number;
  remainingShield: number;
  blockedCompletely: boolean;
  shattered: boolean;
  reductionApplied: number;
}

export function getSusanooMaxHp(variantId: SusanooVariantId, stage: number): number {
  const variant = SUSANOO_VARIANTS[variantId];
  const stageDef = SUSANOO_STAGES[Math.max(0, Math.min(4, Math.floor(stage)))];
  if (!variant || !stageDef || stageDef.stage <= 0) return 0;
  return Math.round(stageDef.baseHp * variant.hpMultiplier);
}

export function computeSusanooHit(params: {
  variantId: SusanooVariantId;
  stage: number;
  currentShield: number;
  rawDamage: number;
  cause: 'melee' | 'projectile' | 'magic' | 'lightning';
  fromFront: boolean;
  attackerGate7Plus: boolean;
}): SusanooHitResult {
  const variant = SUSANOO_VARIANTS[params.variantId];
  const stageDef = SUSANOO_STAGES[Math.max(0, Math.min(4, Math.floor(params.stage)))];
  if (!variant || !stageDef || stageDef.stage <= 0 || params.rawDamage <= 0) {
    return {
      hpDamageTaken: Math.max(0, params.rawDamage),
      shieldDamage: 0,
      remainingShield: params.currentShield,
      blockedCompletely: false,
      shattered: false,
      reductionApplied: 0,
    };
  }

  if (params.cause === 'projectile' && params.rawDamage < stageDef.blockProjectileUnder) {
    return {
      hpDamageTaken: 0,
      shieldDamage: 0,
      remainingShield: params.currentShield,
      blockedCompletely: true,
      shattered: false,
      reductionApplied: 1,
    };
  }

  let reduction = stageDef.dmgReduction;
  if (variant.id === 'itachi' && params.fromFront && (params.cause === 'projectile' || params.cause === 'magic')) {
    reduction = Math.max(reduction, variant.frontBlockReduction);
  }
  if (!params.fromFront) {
    reduction = variant.id === 'itachi' ? 0 : reduction * 0.45;
  }

  let shieldMult = 1.0;
  if (params.attackerGate7Plus) {
    shieldMult = 2.0;
  } else if (params.cause === 'lightning' || params.cause === 'magic') {
    shieldMult = 1.35;
  } else if (!params.fromFront) {
    shieldMult = 1.5;
  }

  const hpDamageTaken = Number(Math.max(0.5, params.rawDamage * (1 - reduction)).toFixed(2));
  const shieldDamage = Math.max(1, Math.round(params.rawDamage * 3.0 * shieldMult));
  const remainingShield = Math.max(0, params.currentShield - shieldDamage);

  return {
    hpDamageTaken,
    shieldDamage,
    remainingShield,
    blockedCompletely: false,
    shattered: remainingShield === 0,
    reductionApplied: Number(reduction.toFixed(2)),
  };
}

export interface SharinganStageDef {
  stage: number;
  name: string;
  killsReq: number;
  bossReq: number;
  rankReq: number;
  cdReduction: number;
  dodgeChance: number;
  strainPerSec: number;
}

export const SHARINGAN_STAGES: SharinganStageDef[] = [
  { stage: 0, name: 'Chưa thức tỉnh', killsReq: 0, bossReq: 0, rankReq: 0, cdReduction: 0, dodgeChance: 0, strainPerSec: 0 },
  { stage: 1, name: 'Sharingan 1 Phẩy', killsReq: 10, bossReq: 0, rankReq: 1, cdReduction: 0.10, dodgeChance: 0.10, strainPerSec: 0 },
  { stage: 2, name: 'Sharingan 2 Phẩy', killsReq: 30, bossReq: 0, rankReq: 1, cdReduction: 0.13, dodgeChance: 0.13, strainPerSec: 0 },
  { stage: 3, name: 'Sharingan 3 Phẩy', killsReq: 80, bossReq: 0, rankReq: 2, cdReduction: 0.16, dodgeChance: 0.16, strainPerSec: 0 },
  { stage: 4, name: 'Mangekyo Sharingan', killsReq: 80, bossReq: 1, rankReq: 3, cdReduction: 0.20, dodgeChance: 0.18, strainPerSec: 0.8 },
  { stage: 5, name: 'Vĩnh Cửu Mangekyo (EMS)', killsReq: 80, bossReq: 1, rankReq: 3, cdReduction: 0.25, dodgeChance: 0.20, strainPerSec: 0 },
];

export function resolveSharinganStage(params: {
  kills: number;
  bossKills: number;
  rankIndex: number;
  hasBloodEyeEssence: boolean;
}): SharinganStageDef {
  let stage = 0;
  if (params.rankIndex >= 1 && params.kills >= 10) stage = 1;
  if (params.kills >= 30) stage = 2;
  if (params.kills >= 80) stage = 3;
  if (params.rankIndex >= 3 && params.bossKills >= 1) stage = 4;
  if (stage === 4 && params.hasBloodEyeEssence) stage = 5;
  return SHARINGAN_STAGES[stage];
}

export interface EdoSoulTemplate {
  id: string;
  name: string;
  tier: 'chunin' | 'jonin' | 'kage' | 'legend';
  sourceGroup: 'Akatsuki' | 'Huyền Thoại';
  maxHp: number;
  attackDmg: number;
  element: string;
  special: string;
}

export const EDO_SOULS: EdoSoulTemplate[] = [
  { id: 'edo_itachi', name: 'Edo Itachi', tier: 'kage', sourceGroup: 'Akatsuki', maxHp: 140, attackDmg: 10, element: 'fire', special: 'Hỏa Cầu & Ảo Thuật lửa đen' },
  { id: 'edo_deidara', name: 'Edo Deidara', tier: 'jonin', sourceGroup: 'Akatsuki', maxHp: 110, attackDmg: 9, element: 'earth', special: 'Đất Sét Nổ C2' },
  { id: 'edo_sasori', name: 'Edo Sasori', tier: 'jonin', sourceGroup: 'Akatsuki', maxHp: 115, attackDmg: 8, element: 'wind', special: 'Độc Tố Rối' },
  { id: 'edo_kakuzu', name: 'Edo Kakuzu', tier: 'jonin', sourceGroup: 'Akatsuki', maxHp: 135, attackDmg: 9, element: 'lightning', special: 'Đa Nguyên Tố Địa Oán Ngu' },
  { id: 'edo_nagato', name: 'Edo Nagato', tier: 'kage', sourceGroup: 'Akatsuki', maxHp: 160, attackDmg: 12, element: 'none', special: 'Thần La Thiên Chinh' },
  { id: 'edo_kisame', name: 'Edo Kisame', tier: 'jonin', sourceGroup: 'Akatsuki', maxHp: 145, attackDmg: 10, element: 'water', special: 'Thủy Lao & Hút Chakra' },
  { id: 'edo_hidan', name: 'Edo Hidan', tier: 'jonin', sourceGroup: 'Akatsuki', maxHp: 130, attackDmg: 9, element: 'none', special: 'Lưỡi Hái Cuồng Bạo' },
  { id: 'edo_zetsu', name: 'Edo Zetsu', tier: 'chunin', sourceGroup: 'Akatsuki', maxHp: 95, attackDmg: 7, element: 'earth', special: 'Bào Tử Trói Chân' },
  { id: 'edo_minato', name: 'Edo Minato', tier: 'legend', sourceGroup: 'Huyền Thoại', maxHp: 155, attackDmg: 12, element: 'wind', special: 'Phi Lôi Thần & Rasengan' },
  { id: 'edo_tobirama', name: 'Edo Tobirama', tier: 'legend', sourceGroup: 'Huyền Thoại', maxHp: 155, attackDmg: 11, element: 'water', special: 'Thủy Long Đạn' },
  { id: 'edo_hashirama', name: 'Edo Hashirama', tier: 'legend', sourceGroup: 'Huyền Thoại', maxHp: 185, attackDmg: 13, element: 'earth', special: 'Mộc Độn Trói & Hồi Máu' },
  { id: 'edo_madara', name: 'Edo Madara', tier: 'legend', sourceGroup: 'Huyền Thoại', maxHp: 195, attackDmg: 14, element: 'fire', special: 'Hào Hỏa Diệt Khước' },
];

export function evaluateEdoSummon(params: {
  soulId: string;
  casterRank: number;
  baseMaxChakra: number;
  hostHpPercent: number;
  hostIsValidMob: boolean;
  burnedByAmaterasu: boolean;
}): {
  canSummon: boolean;
  reason: string;
  reservedChakra: number;
  usableMaxChakra: number;
  backfireRiskPct: number;
  regenPer3s: number;
} {
  const soul = EDO_SOULS.find((s) => s.id === params.soulId);
  if (!soul) {
    return { canSummon: false, reason: 'Không tìm thấy mẫu linh hồn.', reservedChakra: 0, usableMaxChakra: params.baseMaxChakra, backfireRiskPct: 0, regenPer3s: 0 };
  }
  if (!params.hostIsValidMob) {
    return { canSummon: false, reason: 'Vật chứa phải là white_zetsu, zombie hoặc skeleton (cấm hiến tế người chơi).', reservedChakra: 0, usableMaxChakra: params.baseMaxChakra, backfireRiskPct: 0, regenPer3s: 0 };
  }
  if (params.hostHpPercent >= 30) {
    return { canSummon: false, reason: 'Vật chứa phải còn dưới 30% HP mới có thể triệu hồi.', reservedChakra: 0, usableMaxChakra: params.baseMaxChakra, backfireRiskPct: 0, regenPer3s: 0 };
  }
  const reservedChakra = Math.max(10, Math.round(params.baseMaxChakra * 0.15));
  const usableMaxChakra = Math.max(20, params.baseMaxChakra - reservedChakra);
  const isHighTier = soul.tier === 'kage' || soul.tier === 'legend';
  const backfireRiskPct = params.casterRank < 5 && isHighTier ? 20 : 0;
  const factor = params.burnedByAmaterasu ? 0.2 : 1.0;
  const regenPer3s = Math.max(1, Math.round(soul.maxHp * 0.1 * factor));

  return {
    canSummon: true,
    reason: 'Đủ điều kiện triệu hồi hợp lệ.',
    reservedChakra,
    usableMaxChakra,
    backfireRiskPct,
    regenPer3s,
  };
}

export const EIGHT_GATES = [
  { gate: 0, name: 'Đã đóng', dmgMult: 1.0, hpDrainPerSec: 0, chakraPerSec: 0, unlocksHirudora: false },
  { gate: 1, name: 'Khai Môn (Cổng 1)', dmgMult: 1.12, hpDrainPerSec: 0, chakraPerSec: 1, unlocksHirudora: false },
  { gate: 2, name: 'Hưu Môn (Cổng 2)', dmgMult: 1.20, hpDrainPerSec: 0, chakraPerSec: 1, unlocksHirudora: false },
  { gate: 3, name: 'Sinh Môn (Cổng 3)', dmgMult: 1.32, hpDrainPerSec: 0.4, chakraPerSec: 2, unlocksHirudora: false },
  { gate: 4, name: 'Thương Môn (Cổng 4)', dmgMult: 1.45, hpDrainPerSec: 0.6, chakraPerSec: 2, unlocksHirudora: false },
  { gate: 5, name: 'Đỗ Môn (Cổng 5)', dmgMult: 1.58, hpDrainPerSec: 0.8, chakraPerSec: 3, unlocksHirudora: false },
  { gate: 6, name: 'Cảnh Môn (Cổng 6)', dmgMult: 1.72, hpDrainPerSec: 1.1, chakraPerSec: 4, unlocksHirudora: false },
  { gate: 7, name: 'Kinh Môn (Cổng 7)', dmgMult: 1.90, hpDrainPerSec: 1.5, chakraPerSec: 5, unlocksHirudora: true },
  { gate: 8, name: 'Tử Môn (Cổng 8)', dmgMult: 2.50, hpDrainPerSec: 2.0, chakraPerSec: 0, unlocksHirudora: true },
];

export function canMeditateSageMode(params: {
  isSneakingStill: boolean;
  underOpenSky: boolean;
  disaster: 'none' | 'blizzard' | 'sandstorm' | 'blood_moon' | 'storm';
}): { ok: boolean; reason: string; jutsuDmgMult: number; radiusMult: number } {
  if (!params.isSneakingStill) {
    return { ok: false, reason: 'Cần ngồi đứng yên 3 giây liên tục.', jutsuDmgMult: 1.0, radiusMult: 1.0 };
  }
  if (!params.underOpenSky) {
    return { ok: false, reason: 'Cần đứng ngoài trời thoáng (thấy bầu trời).', jutsuDmgMult: 1.0, radiusMult: 1.0 };
  }
  if (params.disaster === 'blizzard' || params.disaster === 'sandstorm') {
    return { ok: false, reason: 'Không thể hấp thụ năng lượng tự nhiên khi có Bão tuyết hoặc Bão cát.', jutsuDmgMult: 1.0, radiusMult: 1.0 };
  }
  return { ok: true, reason: 'Hấp thụ năng lượng tự nhiên thành công (30s).', jutsuDmgMult: 1.4, radiusMult: 1.3 };
}
