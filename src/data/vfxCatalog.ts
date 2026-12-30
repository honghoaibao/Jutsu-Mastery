import { ELEMENT_LABELS, JUTSUS_CATALOG, type JutsuEntry } from './jutsusCatalog';

export type VfxGroup = 'jutsu' | 'weapon' | 'mode';

export type VfxPattern =
  | 'orb'
  | 'helix_beam'
  | 'shockwave_ring'
  | 'slash_arc'
  | 'pillar'
  | 'radial_burst'
  | 'dome'
  | 'meteor'
  | 'vortex'
  | 'wall_barrier'
  | 'clone_poof';

export interface VfxEffectSpec {
  id: string;
  title: string;
  group: VfxGroup;
  subCategory: string;
  element: string;
  primaryColor: string;
  secondaryColor: string;
  patterns: VfxPattern[];
  particles: string[];
  soundId: string;
  pitch: number;
  durationSec: number;
  particleCount: number;
  cost: number;
  cooldownSec: number;
  damageLabel: string;
  desc: string;
  comboSteps?: string[];
  relatedItemId?: string;
}

const PATTERN_LABELS: Record<VfxPattern, string> = {
  orb: 'Cầu năng lượng',
  helix_beam: 'Tia xoắn ốc',
  shockwave_ring: 'Sóng xung kích tròn',
  slash_arc: 'Vòng cung chém',
  pillar: 'Trụ năng lượng',
  radial_burst: 'Bùng nổ đa hướng',
  dome: 'Kết giới / Vòm bảo vệ',
  meteor: 'Thiên thạch giáng thế',
  vortex: 'Xoáy tụ tâm',
  wall_barrier: 'Tường phòng ngự',
  clone_poof: 'Khói phân thân / Dịch chuyển',
};

export function formatVfxPatternVi(p: VfxPattern): string {
  return PATTERN_LABELS[p] ?? p;
}

export function computeParticleBudget(baseCount: number, mobileMode: boolean): number {
  const scaled = mobileMode ? Math.round(baseCount * 0.45) : baseCount;
  return Math.max(24, Math.min(220, scaled));
}

function mapJutsuToVfx(j: JutsuEntry): VfxEffectSpec {
  let primary = '#38BDF8';
  let secondary = '#E0F2FE';
  let patterns: VfxPattern[] = ['orb', 'radial_burst'];
  let particles = ['naruto:chakra_aura', 'naruto:shockwave_ring'];
  let soundId = 'beacon.power';
  let pitch = 1.2;
  let durationSec = 1.8;
  let particleCount = 130;

  if (j.element === 'fire') {
    primary = '#F97316';
    secondary = '#FACC15';
    patterns = ['orb', 'radial_burst', 'shockwave_ring'];
    particles = ['naruto:fire_orb', 'naruto:shockwave_ring'];
    soundId = 'mob.blaze.shoot';
    pitch = 0.95;
  } else if (j.element === 'water') {
    primary = '#0EA5E9';
    secondary = '#BAE6FD';
    patterns = ['helix_beam', 'shockwave_ring'];
    particles = ['naruto:water_splash', 'naruto:shockwave_ring'];
    soundId = 'random.splash';
    pitch = 1.05;
  } else if (j.element === 'wind') {
    primary = '#2DD4BF';
    secondary = '#CCFBF1';
    patterns = ['slash_arc', 'helix_beam'];
    particles = ['naruto:wind_slash', 'naruto:slash_arc'];
    soundId = 'item.trident.riptide_2';
    pitch = 1.3;
  } else if (j.element === 'lightning') {
    primary = '#FACC15';
    secondary = '#60A5FA';
    patterns = ['helix_beam', 'radial_burst'];
    particles = ['naruto:lightning_arc', 'naruto:shockwave_ring'];
    soundId = 'ambient.weather.lightning.impact';
    pitch = 1.45;
  } else if (j.element === 'earth') {
    primary = '#B45309';
    secondary = '#F59E0B';
    patterns = ['pillar', 'shockwave_ring'];
    particles = ['naruto:earth_dust', 'naruto:shockwave_ring'];
    soundId = 'random.explode';
    pitch = 0.8;
  } else if (j.element === 'mokuton') {
    primary = '#16A34A';
    secondary = '#86EFAC';
    patterns = ['pillar', 'dome', 'shockwave_ring'];
    particles = ['naruto:wood_leaf', 'naruto:earth_dust', 'naruto:shockwave_ring'];
    soundId = 'dig.wood';
    pitch = 0.85;
  } else if (j.element === 'hyoton') {
    primary = '#67E8F9';
    secondary = '#F0F9FF';
    patterns = ['dome', 'pillar', 'radial_burst'];
    particles = ['naruto:ice_shard', 'naruto:shockwave_ring'];
    soundId = 'random.glass';
    pitch = 1.4;
  } else if (j.element === 'yoton') {
    primary = '#EF4444';
    secondary = '#FDE047';
    patterns = ['orb', 'radial_burst', 'shockwave_ring'];
    particles = ['naruto:lava_burst', 'naruto:fire_orb', 'naruto:shockwave_ring'];
    soundId = 'liquid.lava';
    pitch = 0.9;
  } else if (j.element === 'yin') {
    primary = '#A855F7';
    secondary = '#F43F5E';
    patterns = ['vortex', 'dome'];
    particles = ['naruto:genjutsu_mist', 'naruto:chakra_aura'];
    soundId = 'mob.endermen.portal';
    pitch = 0.78;
  } else if (j.element === 'yang') {
    primary = '#34D399';
    secondary = '#A7F3D0';
    patterns = ['dome', 'pillar'];
    particles = ['naruto:sage_energy', 'naruto:chakra_aura'];
    soundId = 'beacon.activate';
    pitch = 1.35;
  }

  // Per-jutsu signature overrides matching addon jutsu_engine.js & phase6_jutsus.js
  switch (j.id) {
    case 'naruto:phoenix_flower':
      patterns = ['orb', 'helix_beam'];
      particleCount = 140;
      break;
    case 'naruto:majestic_flame':
      patterns = ['wall_barrier', 'orb', 'shockwave_ring'];
      particleCount = 190;
      durationSec = 2.2;
      break;
    case 'naruto:water_wall':
    case 'naruto:earth_wall':
      patterns = ['wall_barrier', 'pillar'];
      break;
    case 'naruto:water_prison':
      patterns = ['dome', 'vortex'];
      break;
    case 'naruto:great_waterfall':
      patterns = ['wall_barrier', 'shockwave_ring', 'helix_beam'];
      particleCount = 185;
      break;
    case 'naruto:rasenshuriken':
      primary = '#38BDF8';
      secondary = '#5EEAD4';
      patterns = ['vortex', 'slash_arc', 'shockwave_ring'];
      particles = ['naruto:rasengan_core', 'naruto:wind_slash', 'naruto:shockwave_ring'];
      particleCount = 200;
      durationSec = 2.4;
      soundId = 'random.explode';
      pitch = 1.25;
      break;
    case 'naruto:rasengan':
    case 'naruto:giant_rasengan':
      primary = '#38BDF8';
      secondary = '#FFFFFF';
      patterns = ['vortex', 'orb', 'shockwave_ring'];
      particles = ['naruto:rasengan_core', 'naruto:chakra_aura', 'naruto:shockwave_ring'];
      particleCount = j.id === 'naruto:giant_rasengan' ? 190 : 145;
      soundId = 'beacon.power';
      pitch = 1.45;
      break;
    case 'naruto:chidori':
      patterns = ['orb', 'helix_beam', 'shockwave_ring'];
      particles = ['naruto:lightning_arc', 'naruto:chakra_aura'];
      particleCount = 160;
      break;
    case 'naruto:chidori_stream':
      patterns = ['shockwave_ring', 'radial_burst'];
      particleCount = 175;
      break;
    case 'naruto:black_lightning':
      primary = '#6366F1';
      secondary = '#C084FC';
      patterns = ['helix_beam', 'pillar', 'shockwave_ring'];
      particles = ['naruto:lightning_arc', 'naruto:amaterasu_flame'];
      particleCount = 180;
      break;
    case 'naruto:shunshin':
    case 'naruto:substitution':
    case 'naruto:shadow_clone':
      primary = '#CBD5E1';
      secondary = '#64748B';
      patterns = ['clone_poof', 'shockwave_ring'];
      particles = ['naruto:substitution_puff', 'naruto:chakra_aura'];
      soundId = 'random.fizz';
      pitch = 1.2;
      break;
    case 'naruto:hiraishin':
      primary = '#FBBF24';
      secondary = '#FDE68A';
      patterns = ['clone_poof', 'helix_beam', 'shockwave_ring'];
      particles = ['naruto:lightning_arc', 'naruto:shockwave_ring'];
      soundId = 'mob.endermen.portal';
      pitch = 1.7;
      break;
    case 'naruto:amaterasu':
      primary = '#1E1B4B';
      secondary = '#9333EA';
      patterns = ['pillar', 'orb', 'radial_burst'];
      particles = ['naruto:amaterasu_flame', 'naruto:shockwave_ring'];
      particleCount = 185;
      durationSec = 2.3;
      soundId = 'mob.ghast.fireball';
      pitch = 0.72;
      break;
    case 'naruto:tsukuyomi':
      primary = '#DC2626';
      secondary = '#7E22CE';
      patterns = ['vortex', 'dome', 'pillar'];
      particles = ['naruto:genjutsu_mist', 'naruto:amaterasu_flame'];
      particleCount = 170;
      durationSec = 2.4;
      break;
    case 'naruto:shinra_tensei':
      primary = '#60A5FA';
      secondary = '#F8FAFC';
      patterns = ['shockwave_ring', 'dome', 'radial_burst'];
      particles = ['naruto:shockwave_ring', 'naruto:earth_dust'];
      particleCount = 195;
      soundId = 'random.explode';
      pitch = 0.68;
      break;
    case 'naruto:bansho_tenin':
      primary = '#818CF8';
      secondary = '#E0E7FF';
      patterns = ['vortex', 'helix_beam'];
      particles = ['naruto:shockwave_ring', 'naruto:chakra_aura'];
      soundId = 'mob.endermen.portal';
      pitch = 0.9;
      break;
    case 'naruto:eight_gates_toggle':
      primary = '#EF4444';
      secondary = '#4ADE80';
      patterns = ['pillar', 'shockwave_ring', 'radial_burst'];
      particles = ['naruto:gates_steam', 'naruto:shockwave_ring'];
      particleCount = 175;
      soundId = 'random.explode';
      pitch = 1.1;
      break;
    case 'naruto:hirudora':
      primary = '#F8FAFC';
      secondary = '#38BDF8';
      patterns = ['orb', 'shockwave_ring', 'radial_burst'];
      particles = ['naruto:gates_steam', 'naruto:shockwave_ring', 'naruto:wind_slash'];
      particleCount = 205;
      durationSec = 2.3;
      soundId = 'random.explode';
      pitch = 0.65;
      break;
    case 'naruto:gentle_fist_64':
      primary = '#93C5FD';
      secondary = '#FFFFFF';
      patterns = ['dome', 'shockwave_ring', 'slash_arc'];
      particles = ['naruto:chakra_aura', 'naruto:shockwave_ring', 'naruto:slash_arc'];
      particleCount = 175;
      soundId = 'beacon.power';
      pitch = 1.6;
      break;
    case 'naruto:susanoo_toggle':
    case 'naruto:susanoo_skill':
      primary = '#A855F7';
      secondary = '#F43F5E';
      patterns = j.id === 'naruto:susanoo_skill' ? ['meteor', 'slash_arc', 'shockwave_ring'] : ['dome', 'pillar', 'shockwave_ring'];
      particles = ['naruto:susanoo_aura', 'naruto:shockwave_ring', 'naruto:amaterasu_flame'];
      particleCount = 200;
      durationSec = 2.5;
      soundId = 'mob.wither.spawn';
      pitch = 0.85;
      break;
    case 'naruto:edo_tensei_cast':
    case 'naruto:edo_release':
    case 'naruto:seal_bind':
      primary = '#94A3B8';
      secondary = '#CBD5E1';
      patterns = j.id === 'naruto:seal_bind' ? ['dome', 'pillar'] : ['vortex', 'pillar'];
      particles = ['naruto:edo_ash', 'naruto:shockwave_ring'];
      soundId = 'mob.wither.ambient';
      pitch = 0.82;
      break;
    case 'naruto:fang_over_fang':
      primary = '#E2E8F0';
      secondary = '#38BDF8';
      patterns = ['helix_beam', 'vortex', 'slash_arc'];
      particles = ['naruto:wind_slash', 'naruto:earth_dust'];
      soundId = 'item.trident.riptide_3';
      pitch = 1.3;
      break;
    case 'naruto:bone_dance':
      primary = '#F1F5F9';
      secondary = '#CBD5E1';
      patterns = ['slash_arc', 'shockwave_ring'];
      particles = ['naruto:slash_arc', 'naruto:shockwave_ring'];
      soundId = 'random.anvil_land';
      pitch = 1.5;
      break;
    case 'naruto:expansion_punch':
      primary = '#F59E0B';
      secondary = '#FDBA74';
      patterns = ['orb', 'shockwave_ring', 'radial_burst'];
      particles = ['naruto:earth_dust', 'naruto:shockwave_ring'];
      soundId = 'random.explode';
      pitch = 0.72;
      break;
    case 'naruto:shadow_possession':
      primary = '#334155';
      secondary = '#818CF8';
      patterns = ['helix_beam', 'dome'];
      particles = ['naruto:genjutsu_mist', 'naruto:edo_ash'];
      soundId = 'mob.endermen.portal';
      pitch = 0.65;
      break;
    default:
      break;
  }

  return {
    id: j.id,
    title: j.name,
    group: 'jutsu',
    subCategory: `${j.category} · GĐ ${j.phase}`,
    element: ELEMENT_LABELS[j.element] ?? j.element,
    primaryColor: primary,
    secondaryColor: secondary,
    patterns,
    particles,
    soundId,
    pitch,
    durationSec,
    particleCount,
    cost: j.cost,
    cooldownSec: j.cooldownSec,
    damageLabel: j.damage > 0 ? `${j.damage} DMG` : 'Hỗ trợ',
    desc: j.desc,
  };
}

const WEAPON_VFX_SPECS: VfxEffectSpec[] = [
  {
    id: 'weapon:kabutowari',
    title: 'Phá Giáp Kiếm Kabutowari (Rìu + Búa)',
    group: 'weapon',
    subCategory: 'Thất Kiếm Làng Sương Mù · 5 Đòn + Chấn Kích',
    element: 'Phá Giáp',
    primaryColor: '#F59E0B',
    secondaryColor: '#94A3B8',
    patterns: ['slash_arc', 'shockwave_ring', 'pillar', 'radial_burst'],
    particles: ['naruto:shockwave_ring', 'naruto:earth_dust', 'naruto:gates_steam', 'naruto:slash_arc'],
    soundId: 'random.anvil_land',
    pitch: 0.72,
    durationSec: 2.3,
    particleCount: 190,
    cost: 20,
    cooldownSec: 6,
    damageLabel: '13 + 7.2 Finisher',
    desc: 'Rìu phải mở đường & ghim giáp, Búa tạ trái nện thẳng lưng rìu tạo sóng xung kích phá mọi khiên Resistance/Absorption.',
    comboSteps: ['1. Rìu Phủ Khai Sơn', '2. Chùy Đập Phá Thuẫn', '3. Rìu Ghim — Búa Nện', '4. Xoáy Song Khí Phá Giáp', '5. PHÁ GIÁP BĂNG TOÁI!'],
    relatedItemId: 'kabutowari',
  },
  {
    id: 'weapon:kiba_blade',
    title: 'Lôi Đao Kiba (Song Đao Sấm Sét)',
    group: 'weapon',
    subCategory: 'Thất Kiếm Làng Sương Mù · 6 Đòn',
    element: 'Lôi Độn',
    primaryColor: '#FACC15',
    secondaryColor: '#38BDF8',
    patterns: ['slash_arc', 'pillar', 'shockwave_ring', 'radial_burst'],
    particles: ['naruto:lightning_arc', 'naruto:slash_arc', 'naruto:shockwave_ring'],
    soundId: 'ambient.weather.thunder',
    pitch: 1.75,
    durationSec: 2.1,
    particleCount: 185,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '12 + 4.6 Lôi Kích',
    desc: 'Song đao dẫn sét chém liên hoàn 6 nhịp; đòn kết thúc gọi cột sét giáng thẳng mục tiêu (x2 uy lực khi trời mưa/nước).',
    comboSteps: ['1. Chém chéo đôi', '2. Cắt chữ X', '3. Đâm sét kép', '4. Chém xoay 2 tay', '5. LÔI VŨ LIÊN TRẢM', '6. LÔI ĐÌNH GIÁNG THẾ!'],
    relatedItemId: 'kiba_blade',
  },
  {
    id: 'weapon:samehada',
    title: 'Đại Đao Samehada (Nuốt Chakra)',
    group: 'weapon',
    subCategory: 'Thất Kiếm Làng Sương Mù · 4 Đòn',
    element: 'Thủy Độn',
    primaryColor: '#0284C7',
    secondaryColor: '#38BDF8',
    patterns: ['slash_arc', 'vortex', 'shockwave_ring'],
    particles: ['naruto:water_splash', 'naruto:shockwave_ring', 'naruto:slash_arc'],
    soundId: 'mob.phantom.bite',
    pitch: 0.9,
    durationSec: 2.0,
    particleCount: 165,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '13 + Hút Chakra',
    desc: 'Mỗi nhát cắn hút Chakra đối thủ hồi ngược cho người cầm; đòn cuối tạo xoáy Thủy Lao Hàm Cá Mập.',
    comboSteps: ['1. Cắn ngang vây cá', '2. Xé ngược hút lực', '3. Cạp đúp nuốt Chakra', '4. THỦY LAO HÀM CÁ MẬP'],
    relatedItemId: 'samehada',
  },
  {
    id: 'weapon:hiramekarei',
    title: 'Song Đao Hiramekarei (Chakra Lam)',
    group: 'weapon',
    subCategory: 'Thất Kiếm Làng Sương Mù · 4 Đòn',
    element: 'Chakra Lam',
    primaryColor: '#22D3EE',
    secondaryColor: '#E0F2FE',
    patterns: ['slash_arc', 'orb', 'shockwave_ring'],
    particles: ['naruto:chakra_aura', 'naruto:shockwave_ring', 'naruto:slash_arc'],
    soundId: 'beacon.power',
    pitch: 1.4,
    durationSec: 2.0,
    particleCount: 170,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '11 + 5.6 Cự Chùy',
    desc: 'Tụ luồng Chakra xanh lam ngọc rồi phóng đại thành Chakra Cự Chùy đánh văng cực xa.',
    comboSteps: ['1. Khởi khí Chakra', '2. Ép ngang sóng lam', '3. Vươn đại đao', '4. CHAKRA CỰ CHÙY'],
    relatedItemId: 'hiramekarei',
  },
  {
    id: 'weapon:shibuki',
    title: 'Bạo Đao Shibuki (Bùa Nổ)',
    group: 'weapon',
    subCategory: 'Thất Kiếm Làng Sương Mù · 4 Đòn',
    element: 'Hỏa Độn',
    primaryColor: '#F97316',
    secondaryColor: '#FDE047',
    patterns: ['slash_arc', 'radial_burst', 'shockwave_ring'],
    particles: ['naruto:fire_orb', 'naruto:shockwave_ring', 'minecraft:large_explosion'],
    soundId: 'random.explode',
    pitch: 1.0,
    durationSec: 2.0,
    particleCount: 185,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '12 + 9 Bùa Nổ Trễ',
    desc: 'Dán bùa nổ sau mỗi nhát chém, kích nổ dây chuyền sau 3 giây kèm phản lực lùi né đòn.',
    comboSteps: ['1. Chém dán bùa', '2. Nhát ngang kích hỏa', '3. Lùi bật nổ', '4. ĐẠI BẠO ĐAO SHIBUKI'],
    relatedItemId: 'shibuki',
  },
  {
    id: 'weapon:kubikiribocho',
    title: 'Trảm Thủ Đại Đao (Kubikiribocho)',
    group: 'weapon',
    subCategory: 'Thất Kiếm Làng Sương Mù · 3 Đòn',
    element: 'Thiết Hồi Phục',
    primaryColor: '#94A3B8',
    secondaryColor: '#EF4444',
    patterns: ['slash_arc', 'shockwave_ring'],
    particles: ['naruto:slash_arc', 'naruto:shockwave_ring', 'naruto:earth_dust'],
    soundId: 'random.anvil_land',
    pitch: 0.72,
    durationSec: 2.1,
    particleCount: 150,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '14 + Hồi HP',
    desc: 'Đao khổng lồ hấp thụ sắt từ máu địch để tự tái tạo lưỡi kiếm và hồi phục sinh lực.',
    comboSteps: ['1. Đoạn đầu hoành trảm', '2. Nặng vai phản trảm', '3. ĐẠI ĐAO TRẢM THỦ'],
    relatedItemId: 'kubikiribocho',
  },
  {
    id: 'weapon:nuibari',
    title: 'Trường Kiếm Nuibari (Khâu Bóng)',
    group: 'weapon',
    subCategory: 'Thất Kiếm Làng Sương Mù · 5 Đòn',
    element: 'Xuyên Thấu',
    primaryColor: '#CBD5E1',
    secondaryColor: '#F8FAFC',
    patterns: ['helix_beam', 'slash_arc'],
    particles: ['naruto:slash_arc', 'naruto:shockwave_ring'],
    soundId: 'random.anvil_land',
    pitch: 1.9,
    durationSec: 1.8,
    particleCount: 135,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '10 + Trói Khâu',
    desc: 'Phóng đường chỉ thép tốc độ cao xuyên thẳng tim và khâu chặt chân kẻ địch.',
    comboSteps: ['1. Đâm kim chớp', '2. Rút chỉ chéo', '3. Liên hoàn 3 mũi', '4. Khâu chặt bóng', '5. THIÊN CHÂM ĐOẠT MỆNH'],
    relatedItemId: 'nuibari',
  },
  {
    id: 'weapon:kusanagi',
    title: 'Thảo Thế Kiếm (Kusanagi)',
    group: 'weapon',
    subCategory: 'Kiếm Huyền Thoại · 5 Đòn',
    element: 'Lôi Phong',
    primaryColor: '#38BDF8',
    secondaryColor: '#A855F7',
    patterns: ['slash_arc', 'helix_beam', 'shockwave_ring'],
    particles: ['naruto:lightning_arc', 'naruto:wind_slash', 'naruto:slash_arc'],
    soundId: 'ambient.weather.lightning.impact',
    pitch: 1.75,
    durationSec: 2.0,
    particleCount: 170,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '13 + Xuyên Sét',
    desc: 'Kiếm pháp tốc độ cao kết hợp tia Lôi Độn đâm xuyên mục tiêu theo đường thẳng.',
    comboSteps: ['1. Rút kiếm ngang', '2. Lật cổ tay chém lên', '3. Đâm thẳng chính xác', '4. Xoay người cắt gió', '5. LÔI KIẾM XUYÊN TÂM'],
    relatedItemId: 'kusanagi',
  },
  {
    id: 'weapon:gunbai',
    title: 'Quạt Chiến Gunbai (Uchiha)',
    group: 'weapon',
    subCategory: 'Vũ Khí Gia Tộc · 4 Đòn',
    element: 'Phong Độn',
    primaryColor: '#DC2626',
    secondaryColor: '#5EEAD4',
    patterns: ['shockwave_ring', 'slash_arc', 'radial_burst'],
    particles: ['naruto:wind_slash', 'naruto:shockwave_ring'],
    soundId: 'item.trident.riptide_2',
    pitch: 1.0,
    durationSec: 2.0,
    particleCount: 165,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '11 + Phản Đòn Gió',
    desc: 'Hất bão cuồng phong đẩy lùi toàn diện và phản chấn lực đánh của kẻ địch.',
    comboSteps: ['1. Quạt gió đẩy lùi', '2. Hất bão tung thân', '3. Đập cạnh quạt', '4. CUỒNG PHONG PHẢN CHẤN'],
    relatedItemId: 'gunbai',
  },
  {
    id: 'weapon:hidan_scythe',
    title: 'Lưỡi Hái 3 Lưỡi (Hidan)',
    group: 'weapon',
    subCategory: 'Akatsuki · 4 Đòn',
    element: 'Huyết Nguyền',
    primaryColor: '#DC2626',
    secondaryColor: '#7F1D1D',
    patterns: ['slash_arc', 'radial_burst'],
    particles: ['naruto:slash_arc', 'naruto:amaterasu_flame'],
    soundId: 'mob.wither.shoot',
    pitch: 1.35,
    durationSec: 2.0,
    particleCount: 155,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '11 + Héo Úa',
    desc: 'Móc kéo mục tiêu lại gần ở nhịp 2 trước khi quét Liêm Đoạt 360° kèm hiệu ứng Wither.',
    comboSteps: ['1. Quét lưỡi liềm', '2. Móc kéo về!', '3. Quét thấp cắt chân', '4. LIÊM ĐOẠT 360°'],
    relatedItemId: 'hidan_scythe',
  },
  {
    id: 'weapon:bone_sword',
    title: 'Kiếm Xương Kaguya',
    group: 'weapon',
    subCategory: 'Huyết Kế Kaguya · 4 Đòn',
    element: 'Cốt Mạch',
    primaryColor: '#F8FAFC',
    secondaryColor: '#94A3B8',
    patterns: ['slash_arc', 'pillar', 'shockwave_ring'],
    particles: ['naruto:slash_arc', 'naruto:shockwave_ring'],
    soundId: 'random.anvil_land',
    pitch: 1.35,
    durationSec: 1.9,
    particleCount: 145,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '10 + Suy Yếu',
    desc: 'Biến đổi xương tay sắc bén quét tầm rộng và đâm trụ xương từ mặt đất.',
    comboSteps: ['1. Đâm cốt kiếm', '2. Chém ngược tốc độ', '3. Quét gai xương', '4. TỬ CỐT XUYÊN PHÁ'],
    relatedItemId: 'bone_sword',
  },
  {
    id: 'weapon:kunai',
    title: 'Kunai Nhẫn Giả (Song Thủ)',
    group: 'weapon',
    subCategory: 'Nhẫn Cụ Cơ Bản · 4 Đòn',
    element: 'Thể Thuật',
    primaryColor: '#CBD5E1',
    secondaryColor: '#F8FAFC',
    patterns: ['slash_arc'],
    particles: ['naruto:slash_arc'],
    soundId: 'entity.player.attack.sweep',
    pitch: 1.4,
    durationSec: 1.5,
    particleCount: 110,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '5 + Liên Kích',
    desc: 'Cầm song thủ tốc độ cao với chuỗi rạch chéo 4 nhịp gọn gàng.',
    comboSteps: ['1. Rạch nhanh', '2. Đâm ngược tay', '3. Xoáy cổ tay', '4. SONG THỦ LIÊN ĐÂM'],
    relatedItemId: 'kunai',
  },
  {
    id: 'weapon:chakra_kunai',
    title: 'Kunai Chakra (Phong Ấn)',
    group: 'weapon',
    subCategory: 'Nhẫn Cụ Chakra · 5 Đòn',
    element: 'Phong Độn',
    primaryColor: '#34D399',
    secondaryColor: '#A7F3D0',
    patterns: ['slash_arc', 'radial_burst'],
    particles: ['naruto:wind_slash', 'naruto:slash_arc'],
    soundId: 'item.trident.riptide_1',
    pitch: 1.45,
    durationSec: 1.7,
    particleCount: 145,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '7 + Cắt Gió',
    desc: 'Truyền Phong Độn vào lưỡi Kunai giúp gia tăng tầm chém và phát nổ luồng khí ở đòn kết.',
    comboSteps: ['1. Vết cắt Phong Độn', '2. Rạch đôi lốc gió', '3. Lướt ngang chém', '4. Xoay không trung', '5. PHONG CHÂM ĐỘT PHÁ'],
    relatedItemId: 'chakra_kunai',
  },
  {
    id: 'weapon:kunai_hiraishin',
    title: 'Kunai Phi Lôi Thần (Minato)',
    group: 'weapon',
    subCategory: 'Nhẫn Cụ Truyền Thuyết · 5 Đòn',
    element: 'Không Thời Gian',
    primaryColor: '#FACC15',
    secondaryColor: '#FFFFFF',
    patterns: ['clone_poof', 'slash_arc', 'shockwave_ring'],
    particles: ['naruto:lightning_arc', 'naruto:shockwave_ring', 'naruto:slash_arc'],
    soundId: 'mob.endermen.portal',
    pitch: 1.75,
    durationSec: 1.8,
    particleCount: 165,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '9 + Ánh Chớp Vàng',
    desc: 'Biến ảnh tốc độ ánh sáng vàng tạo chớp lóe sau mỗi cú cắt và tăng tốc cho người dùng.',
    comboSteps: ['1. Ấn ký ánh chớp', '2. Biến ảnh cắt ngang', '3. Đâm từ điểm mù', '4. Chớp vàng 3 nhịp', '5. PHI LÔI THẦN NHỊ ĐOẠN!'],
    relatedItemId: 'kunai_hiraishin',
  },
];

const MODE_VFX_SPECS: VfxEffectSpec[] = [
  {
    id: 'mode:susanoo_madara',
    title: 'Susanoo Madara — Thiên Ngại Chấn Tinh',
    group: 'mode',
    subCategory: 'Hình thái Cấp 4 · Biến thể Song Kiếm',
    element: 'Susanoo Xanh Lam',
    primaryColor: '#2563EB',
    secondaryColor: '#93C5FD',
    patterns: ['meteor', 'dome', 'shockwave_ring', 'slash_arc'],
    particles: ['naruto:susanoo_aura', 'naruto:shockwave_ring', 'naruto:earth_dust'],
    soundId: 'mob.wither.spawn',
    pitch: 0.65,
    durationSec: 2.8,
    particleCount: 220,
    cost: 50,
    cooldownSec: 11,
    damageLabel: '24 AoE Thiên Thạch',
    desc: 'Kéo thiên thạch khổng lồ giáng xuống chiến trường cùng luồng hào quang Susanoo xanh lam đậm đặc.',
  },
  {
    id: 'mode:susanoo_itachi',
    title: 'Susanoo Itachi — Khiên Yata & Kiếm Totsuka',
    group: 'mode',
    subCategory: 'Hình thái Cấp 4 · Biến thể Phong Ấn',
    element: 'Susanoo Đỏ Cam',
    primaryColor: '#EA580C',
    secondaryColor: '#FDBA74',
    patterns: ['dome', 'slash_arc', 'pillar', 'shockwave_ring'],
    particles: ['naruto:susanoo_aura', 'naruto:fire_orb', 'naruto:shockwave_ring'],
    soundId: 'mob.enderdragon.growl',
    pitch: 0.9,
    durationSec: 2.5,
    particleCount: 200,
    cost: 50,
    cooldownSec: 11,
    damageLabel: '22 + Chặn Hồi Máu',
    desc: 'Khiên Yata chặn 80% sát thương chính diện trong khi Kiếm Totsuka phong ấn và chặn hồi máu Edo.',
  },
  {
    id: 'mode:susanoo_sasuke',
    title: 'Susanoo Sasuke — Mũi Tên Indra (Enton)',
    group: 'mode',
    subCategory: 'Hình thái Cấp 4 · Biến thể Viêm Lôi',
    element: 'Susanoo Tím Đen',
    primaryColor: '#9333EA',
    secondaryColor: '#FACC15',
    patterns: ['helix_beam', 'orb', 'shockwave_ring'],
    particles: ['naruto:amaterasu_flame', 'naruto:lightning_arc', 'naruto:susanoo_aura'],
    soundId: 'ambient.weather.lightning.impact',
    pitch: 0.95,
    durationSec: 2.4,
    particleCount: 210,
    cost: 50,
    cooldownSec: 11,
    damageLabel: '25 Viêm Lôi',
    desc: 'Ngưng tụ mũi tên sấm sét kết hợp lửa đen Amaterasu phóng xuyên phá mục tiêu.',
  },
  {
    id: 'mode:susanoo_shisui',
    title: 'Susanoo Shisui — Tsukumo & Biệt Thiên Thần',
    group: 'mode',
    subCategory: 'Hình thái Cấp 4 · Biến thể Lục Bảo',
    element: 'Susanoo Lục Bảo',
    primaryColor: '#10B981',
    secondaryColor: '#A7F3D0',
    patterns: ['radial_burst', 'dome', 'vortex'],
    particles: ['naruto:susanoo_aura', 'naruto:wind_slash', 'naruto:genjutsu_mist'],
    soundId: 'beacon.power',
    pitch: 1.25,
    durationSec: 2.3,
    particleCount: 185,
    cost: 50,
    cooldownSec: 11,
    damageLabel: '20 + Hỗn Loạn',
    desc: 'Phóng loạt kim châm Chakra lục bảo từ lồng ngực kết hợp Ảo thuật đỉnh cao Biệt Thiên Thần.',
  },
  {
    id: 'mode:eight_gates_8',
    title: 'Bát Môn Độn Giáp — Cổng 8 (Tử Môn)',
    group: 'mode',
    subCategory: 'Thể Thuật Cấm Kỵ · Bùng Nổ 20s',
    element: 'Huyết Khí Đỏ',
    primaryColor: '#DC2626',
    secondaryColor: '#FCA5A5',
    patterns: ['pillar', 'shockwave_ring', 'radial_burst'],
    particles: ['naruto:gates_steam', 'naruto:shockwave_ring', 'naruto:fire_orb'],
    soundId: 'random.explode',
    pitch: 0.7,
    durationSec: 2.4,
    particleCount: 210,
    cost: 15,
    cooldownSec: 2,
    damageLabel: 'Buff Tối Thượng',
    desc: 'Máu bốc hơi tạo cột huyết khí đỏ rực bao quanh toàn thân, đẩy tốc độ & sát thương thể thuật lên đỉnh điểm.',
  },
  {
    id: 'mode:sage_toad',
    title: 'Tiên Nhân Thuật (Toad / Snake Sage)',
    group: 'mode',
    subCategory: 'Trạng thái Tự Nhiên · +40% DMG',
    element: 'Tiên Thuật',
    primaryColor: '#22C55E',
    secondaryColor: '#FACC15',
    patterns: ['vortex', 'pillar', 'dome'],
    particles: ['naruto:sage_energy', 'naruto:chakra_aura'],
    soundId: 'beacon.activate',
    pitch: 1.4,
    durationSec: 2.2,
    particleCount: 165,
    cost: 0,
    cooldownSec: 0,
    damageLabel: '+40% DMG / +30% AoE',
    desc: 'Hấp thụ năng lượng tự nhiên bao bọc bằng luồng Tiên khí vàng-lục tĩnh tại.',
  },
  {
    id: 'mode:edo_reanimate',
    title: 'Uế Thổ Chuyển Sinh — Tái Tạo Giấy Tro',
    group: 'mode',
    subCategory: 'Tướng Uế Thổ · 12 Linh Hồn',
    element: 'Uế Thổ',
    primaryColor: '#94A3B8',
    secondaryColor: '#E2E8F0',
    patterns: ['vortex', 'pillar', 'clone_poof'],
    particles: ['naruto:edo_ash', 'naruto:shockwave_ring'],
    soundId: 'mob.wither.ambient',
    pitch: 0.85,
    durationSec: 2.3,
    particleCount: 170,
    cost: 75,
    cooldownSec: 20,
    damageLabel: 'Triệu hồi Bất Tử',
    desc: 'Các mảnh tro giấy bay xoáy tụ lại tái tạo thân xác Tướng Uế Thổ từ hư vô.',
  },
  {
    id: 'mode:kamui_phase',
    title: 'Mặt Nạ Obito — Xoáy Hư Vô Kamui',
    group: 'mode',
    subCategory: 'Đồng Thuật Không Thời Gian',
    element: 'Kamui',
    primaryColor: '#6366F1',
    secondaryColor: '#F43F5E',
    patterns: ['vortex', 'shockwave_ring'],
    particles: ['naruto:genjutsu_mist', 'naruto:shockwave_ring'],
    soundId: 'mob.endermen.portal',
    pitch: 0.8,
    durationSec: 2.0,
    particleCount: 160,
    cost: 25,
    cooldownSec: 25,
    damageLabel: 'Miễn Thương 1.2s',
    desc: 'Không gian xoắn tròn quanh mặt nạ, đưa cơ thể sang chiều không gian khác để né mọi đòn đánh.',
  },
];

export const VFX_CATALOG: VfxEffectSpec[] = [
  ...WEAPON_VFX_SPECS,
  ...MODE_VFX_SPECS,
  ...JUTSUS_CATALOG.map(mapJutsuToVfx),
];

export function getVfxById(id: string | null | undefined): VfxEffectSpec | null {
  if (!id) return null;
  return VFX_CATALOG.find((e) => e.id === id) ?? null;
}

export function getVfxGroupCounts(): Record<'all' | VfxGroup, number> {
  let jutsu = 0;
  let weapon = 0;
  let mode = 0;
  for (const item of VFX_CATALOG) {
    if (item.group === 'jutsu') jutsu++;
    else if (item.group === 'weapon') weapon++;
    else mode++;
  }
  return { all: VFX_CATALOG.length, jutsu, weapon, mode };
}

export function filterVfxCatalog(
  entries: VfxEffectSpec[],
  group: 'all' | VfxGroup,
  elementFilter: string,
  query: string
): VfxEffectSpec[] {
  const q = query.trim().toLowerCase();
  return entries.filter((item) => {
    if (group !== 'all' && item.group !== group) return false;
    if (elementFilter !== 'all' && item.element !== elementFilter) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      item.element.toLowerCase().includes(q) ||
      item.subCategory.toLowerCase().includes(q) ||
      item.particles.some((p) => p.toLowerCase().includes(q))
    );
  });
}
