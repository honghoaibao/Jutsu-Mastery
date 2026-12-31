export interface RectUV {
  u: number;
  v: number;
  uw: number;
  vh: number;
}

export interface NormalizedFaceUV {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export type FaceKey = 'north' | 'south' | 'east' | 'west' | 'up' | 'down';

/**
 * Computes exact Minecraft Bedrock Box-UV pixel rectangles for a cube of size [w, h, d]
 * starting at [u, v] on the texture atlas.
 */
export function computeBoxUVRects(
  u: number,
  v: number,
  w: number,
  h: number,
  d: number
): Record<FaceKey, RectUV> {
  return {
    up: { u: u + d, v, uw: w, vh: d },
    down: { u: u + d + w, v, uw: w, vh: d },
    east: { u, v: v + d, uw: d, vh: h },
    north: { u: u + d, v: v + d, uw: w, vh: h },
    west: { u: u + d + w, v: v + d, uw: d, vh: h },
    south: { u: u + 2 * d + w, v: v + d, uw: w, vh: h },
  };
}

/**
 * Converts a Bedrock pixel UV rectangle (top-left origin) into WebGL UV bounds (bottom-left origin).
 */
export function normalizeFaceUV(
  rect: RectUV,
  texW: number,
  texH: number
): NormalizedFaceUV {
  const safeW = texW > 0 ? texW : 64;
  const safeH = texH > 0 ? texH : 64;
  return {
    u0: rect.u / safeW,
    u1: (rect.u + rect.uw) / safeW,
    v0: 1 - (rect.v + rect.vh) / safeH,
    v1: 1 - rect.v / safeH,
  };
}

/**
 * Converts Bedrock cube/bone degrees rotation [rx, ry, rz] to Three.js radians (ZYX order).
 * Verified against anbu_mask ears, kage_hat drapes, akatsuki_hat tassels, naruto_run, and dual-wield stances:
 * negating all 3 axes aligns Bedrock's mirrored-X entity space with right-handed Three.js ZYX order.
 */
export function bedrockRotToThreeRad(rot: [number, number, number]): [number, number, number] {
  const DEG = Math.PI / 180;
  return [-rot[0] * DEG, -rot[1] * DEG, -rot[2] * DEG];
}

const ACTION_LABELS_VI: Record<string, string> = {
  idle: 'Đứng chờ',
  idle_alert: 'Đứng cảnh giác',
  idle_seal: 'Đứng tập kết ấn',
  idle_stretch: 'Đứng thả lỏng',
  idle_meditate: 'Ngồi thiền tụ khí',
  walk: 'Đi bộ',
  normal_run: 'Chạy thường',
  naruto_run: 'Chạy Naruto',
  sneak: 'Lẻn (ngồi)',
  sneak_walk: 'Đi lẻn',
  jump: 'Nhảy lên',
  fall: 'Rơi tự do',
  land: 'Tiếp đất',
  attack: 'Đánh thường',
  use_cast: 'Kết ấn / Dùng chiêu',
  block: 'Phòng thủ / Đỡ đòn',
  ride: 'Cưỡi thú / Phương tiện',
  glide: 'Lướt gió (Elytra)',
  hold_item: 'Cầm vật phẩm',
  sleep: 'Nghỉ ngơi / Ngủ',
  first_person_walk: 'Đi bộ (Góc nhìn 1)',
  first_person_attack: 'Vung tay (Góc nhìn 1)',
  swim: 'Bơi lội',
  hurt: 'Trúng đòn',
  hand_seal: 'Kết ấn nhẫn thuật',
  jutsu_fire_breath: 'Thổ hỏa thuật',
  jutsu_rasengan: 'Thi triển Rasengan / Tụ lực',
  jutsu_power_burst: 'Bùng phát Chakra',
  jutsu_slam: 'Đập đất triệu hồi / Giáng đòn',
  throw_ninjato: 'Ném ám khí / Kunai',
  chakra_charge: 'Vận khí tụ Chakra',
  sprint: 'Chạy nước rút',
  use: 'Kích hoạt',
  first_person: 'Góc nhìn thứ nhất',
  third_person: 'Góc nhìn thứ ba',
  spin: 'Xoay tròn',
  cloak_flow: 'Áo choàng bay gió',
  kage_flow: 'Áo Kage tung bay',
  hat_sway: 'Nón tre đung đưa',
  mask_focus: 'Tập trung mặt nạ',
  vest_breath: 'Nhịp thở áo giáp',
  stride_legs: 'Sải bước chân',
  idle_command: 'Hokage đứng uy nghiêm',
  idle_nod_check: 'Gật đầu duyệt lệnh',
  idle_ready: 'Sẵn sàng chào khách',
  idle_wave: 'Vẫy tay mời gọi',
  idle_warm: 'Chờ khách ấm áp',
  idle_serve_bow: 'Cúi chào phục vụ',
  idle_relaxed: 'Đứng thả lỏng',
  idle_headband_check: 'Chỉnh băng trán',
  idle_stern: 'Khoanh tay nghiêm nghị',
  idle_scan: 'Quan sát thí sinh',
  idle_poised: 'Đứng thanh thoát',
  idle_heal_focus: 'Tụ chưởng y nhẫn',
};

export function formatAnimationLabelVi(animId: string): string {
  const comboMatch = animId.match(/^animation\.naruto_combat\.(.+?)_(c\d+|idle|walk|sprint)$/);
  if (comboMatch) {
    const step = comboMatch[2];
    if (step === 'idle') return 'Tư thế chờ';
    if (step === 'walk') return 'Đi bộ cầm vũ khí';
    if (step === 'sprint') return 'Chạy cầm vũ khí';
    const num = step.slice(1);
    return `Đòn combo ${num}`;
  }
  const suffix = animId.split('.').pop() || animId;
  return ACTION_LABELS_VI[suffix] || suffix.replace(/_/g, ' ');
}

export function getSuggestedGearForAnimation(animId: string, group: string, weaponKey: string | null): {
  type: 'none' | 'weapon' | 'armor';
  itemId: string | null;
} {
  if (group === 'combat' && weaponKey) {
    return { type: 'weapon', itemId: weaponKey };
  }
  if (animId.includes('naruto_weapon_heavy')) return { type: 'weapon', itemId: 'samehada' };
  if (animId.includes('naruto_weapon_kunai')) return { type: 'weapon', itemId: 'kunai' };
  if (animId.includes('naruto_weapon_throwable')) return { type: 'weapon', itemId: 'fuma_shuriken' };
  if (animId.includes('naruto_ninja_scroll')) return { type: 'weapon', itemId: 'ninja_scroll' };
  if (animId.includes('naruto_jutsu_caster')) return { type: 'weapon', itemId: 'jutsu_caster' };
  if (animId.includes('naruto_chakra_focus')) return { type: 'weapon', itemId: 'chakra_focus' };
  if (animId.includes('cloak_flow')) return { type: 'armor', itemId: 'akatsuki_cloak' };
  if (animId.includes('kage_flow')) return { type: 'armor', itemId: 'kage_cloak' };
  if (animId.includes('hat_sway')) return { type: 'armor', itemId: 'akatsuki_hat' };
  if (animId.includes('mask_focus')) return { type: 'armor', itemId: 'anbu_mask' };
  if (animId.includes('vest_breath')) return { type: 'armor', itemId: 'jonin_vest' };
  if (animId.includes('stride_legs')) return { type: 'armor', itemId: 'anbu_legs' };
  return { type: 'none', itemId: null };
}

/**
 * Weapons designed to be wielded as a pair (two hands).
 */
export const DUAL_WIELD_WEAPONS: ReadonlySet<string> = new Set([
  'kiba_blade',
  'hiramekarei',
  'kabutowari',
  'kunai',
  'chakra_kunai',
  'kunai_hiraishin',
  'shuriken',
  'senbon',
]);

export function isDualWieldWeapon(itemId?: string | null): boolean {
  if (!itemId) return false;
  return DUAL_WIELD_WEAPONS.has(itemId);
}

export interface AsymmetricOffhandConfig {
  leftItemId: string;
  leftTextureUrl: string;
  labelVi: string;
}

const ASYMMETRIC_OFFHAND_MAP: Record<string, AsymmetricOffhandConfig> = {
  kabutowari: {
    leftItemId: 'kabutowari_hammer',
    leftTextureUrl: '/addon-assets/textures/items/kabutowari_hammer.png',
    labelVi: 'Búa Phá Giáp (Tay trái)',
  },
};

export function getAsymmetricOffhandConfig(itemId?: string | null): AsymmetricOffhandConfig | null {
  if (!itemId) return null;
  return ASYMMETRIC_OFFHAND_MAP[itemId] ?? null;
}

export interface WeaponVoxelProfile {
  /** Base blade extrusion thickness along X (Bedrock units). */
  baseDepth: number;
  /** Extra beveled thickness added to interior spine pixels. */
  bevelDepth: number;
  /** Whether weapon defaults to dual-wield (held in both hands). */
  dualWield: boolean;
  /** Target world-unit height of the weapon mesh. */
  sizeY: number;
  /** Target world-unit depth along Z of the weapon mesh. */
  sizeZ: number;
  /** Grip pivot offset [y, z] relative to the card's bottom-back origin. */
  originY: number;
  originZ: number;
}

const HEAVY_WEAPONS = new Set([
  'samehada',
  'kubikiribocho',
  'shibuki',
  'kabutowari',
  'kabutowari_axe',
  'kabutowari_hammer',
  'hiramekarei',
  'hidan_scythe',
  'gunbai',
]);

const SWORD_WEAPONS = new Set([
  'kusanagi',
  'kiba_blade',
  'nuibari',
  'bone_sword',
]);

const THROWABLE_WEAPONS = new Set([
  'shuriken',
  'fuma_shuriken',
  'senbon',
  'paper_bomb',
  'smoke_bomb',
  'flash_bomb',
]);

export function getWeaponProfile(itemId?: string | null): WeaponVoxelProfile {
  const id = itemId ?? '';
  const dualWield = isDualWieldWeapon(id);

  if (id === 'kabutowari_hammer') {
    // Extra thick forged anvil hammer head
    return { baseDepth: 2.8, bevelDepth: 1.8, dualWield: false, sizeY: 24, sizeZ: 24, originY: -4.5, originZ: -19 };
  }
  if (id === 'samehada' || id === 'kabutowari' || id === 'kabutowari_axe') {
    return { baseDepth: 2.2, bevelDepth: 1.4, dualWield, sizeY: 24, sizeZ: 24, originY: -4.5, originZ: -19 };
  }
  if (HEAVY_WEAPONS.has(id)) {
    return { baseDepth: 1.5, bevelDepth: 1.0, dualWield, sizeY: 24, sizeZ: 24, originY: -4.5, originZ: -19 };
  }
  if (SWORD_WEAPONS.has(id)) {
    return { baseDepth: 1.25, bevelDepth: 0.75, dualWield, sizeY: 22, sizeZ: 22, originY: -4.2, originZ: -17.5 };
  }
  if (THROWABLE_WEAPONS.has(id)) {
    return { baseDepth: 0.9, bevelDepth: 0.55, dualWield, sizeY: 12, sizeZ: 12, originY: -6, originZ: -6 };
  }
  // Kunai & handheld props
  return { baseDepth: 1.05, bevelDepth: 0.65, dualWield, sizeY: 14, sizeZ: 14, originY: -3.8, originZ: -10 };
}

