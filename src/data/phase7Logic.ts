export interface AlliedNpcInfo {
  id: string;
  entityId: string;
  name: string;
  role: string;
  skinUrl: string;
  accentHex: string;
}

export interface ShopItemInfo {
  id: string;
  itemId: string;
  name: string;
  shop: 'merchant' | 'ramen';
  amount: number;
  price: number;
  desc: string;
}

export interface QuestInfo {
  id: string;
  rank: 'D' | 'C' | 'B' | 'A' | 'S';
  minRankIndex: number;
  title: string;
  type: 'kill_monster' | 'kill_zetsu' | 'collect_item';
  goal: number;
  xpReward: number;
  ryoReward: number;
}

export interface ExamInfo {
  id: 'chunin' | 'jonin';
  name: string;
  minRankIndex: number;
  minXp: number;
  feeRyo: number;
  unlockStatus: 'chunin_ready' | 'jonin_ready';
  waves: Array<{ label: string; count: number; elites: number }>;
  xpReward: number;
  ryoReward: number;
}

export const PHASE7_NPCS: AlliedNpcInfo[] = [
  { id: 'hokage', entityId: 'naruto:npc_hokage', name: 'Hokage Tsunade', role: 'Nhiệm vụ D–S & Thăng cấp', skinUrl: '/addon-assets/textures/entity/npc_hokage.png', accentHex: '#22C55E' },
  { id: 'merchant', entityId: 'naruto:npc_merchant', name: 'Thương Nhân Tenten', role: 'Shop Vũ khí & Nhẫn cụ', skinUrl: '/addon-assets/textures/entity/npc_merchant.png', accentHex: '#EC4899' },
  { id: 'ramen', entityId: 'naruto:npc_ramen', name: 'Chủ Quán Ichiraku', role: 'Ramen & Đan dược hồi phục', skinUrl: '/addon-assets/textures/entity/npc_ramen.png', accentHex: '#F97316' },
  { id: 'sensei', entityId: 'naruto:npc_sensei', name: 'Sư Phụ Kakashi', role: 'Huấn luyện XP & Tẩy SP', skinUrl: '/addon-assets/textures/entity/npc_sensei.png', accentHex: '#38BDF8' },
  { id: 'exam_proctor', entityId: 'naruto:exam_proctor', name: 'Giám Khảo Ibiki', role: 'Kỳ thi Chunin & Jonin', skinUrl: '/addon-assets/textures/entity/exam_proctor.png', accentHex: '#EF4444' },
  { id: 'medic', entityId: 'naruto:npc_medic', name: 'Y Nhẫn Sakura', role: 'Trị liệu HP/Chakra', skinUrl: '/addon-assets/textures/entity/npc_medic.png', accentHex: '#F472B6' },
];

export const PHASE7_SHOP_ITEMS: ShopItemInfo[] = [
  { id: 'kunai', itemId: 'naruto:kunai', name: 'Kunai Nhẫn Giả', shop: 'merchant', amount: 8, price: 40, desc: 'Vũ khí cơ bản tốc độ cao' },
  { id: 'shuriken', itemId: 'naruto:shuriken', name: 'Phi Tiêu Shuriken', shop: 'merchant', amount: 12, price: 45, desc: 'Ném tầm xa liên hoàn' },
  { id: 'chakra_kunai', itemId: 'naruto:chakra_kunai', name: 'Kunai Chakra', shop: 'merchant', amount: 4, price: 110, desc: 'Sát thương xuyên giáp tốt' },
  { id: 'fuma_shuriken', itemId: 'naruto:fuma_shuriken', name: 'Phong Ma Shuriken', shop: 'merchant', amount: 2, price: 140, desc: 'Phi tiêu lớn uy lực mạnh' },
  { id: 'paper_bomb', itemId: 'naruto:paper_bomb', name: 'Bùa Nổ', shop: 'merchant', amount: 6, price: 95, desc: 'Gây nổ phá vòng vây' },
  { id: 'chakra_paper', itemId: 'naruto:chakra_paper', name: 'Giấy Quỳ Chakra', shop: 'merchant', amount: 1, price: 120, desc: 'Kiểm tra nguyên tố bẩm sinh' },
  { id: 'kunai_hiraishin', itemId: 'naruto:kunai_hiraishin', name: 'Kunai Phi Lôi Thần', shop: 'merchant', amount: 1, price: 280, desc: 'Đánh dấu dịch chuyển tức thời' },
  { id: 'dna_extractor', itemId: 'naruto:dna_extractor', name: 'Ống Thu Mẫu Sinh Học', shop: 'merchant', amount: 1, price: 320, desc: 'Thu thập mẫu gen linh hồn' },
  { id: 'edo_scroll', itemId: 'naruto:edo_scroll', name: 'Cuộn Uế Thổ Chuyển Sinh', shop: 'merchant', amount: 1, price: 650, desc: 'Thi triển cấm thuật Edo Tensei' },
  { id: 'clan_reroll_scroll', itemId: 'naruto:clan_reroll_scroll', name: 'Cuộn Đổi Gia Tộc', shop: 'merchant', amount: 1, price: 900, desc: 'Quay lại 12 Gia tộc' },
  { id: 'ichiraku_ramen', itemId: 'naruto:ichiraku_ramen', name: 'Mì Ramen Ichiraku', shop: 'ramen', amount: 2, price: 35, desc: 'Hồi no và phục hồi nhẹ' },
  { id: 'ramen_special', itemId: 'naruto:ramen_special', name: 'Ramen Ichiraku Đặc Biệt', shop: 'ramen', amount: 1, price: 85, desc: 'Hồi đầy sinh lực & hứng khởi' },
  { id: 'dango', itemId: 'naruto:dango', name: 'Bánh Dango Ba Màu', shop: 'ramen', amount: 3, price: 40, desc: 'Món ngọt phục hồi nhanh' },
  { id: 'chakra_pill', itemId: 'naruto:chakra_pill', name: 'Binh Lương Hoàn', shop: 'ramen', amount: 3, price: 90, desc: 'Bơm nhanh Chakra trong chiến đấu' },
  { id: 'blood_pill', itemId: 'naruto:blood_pill', name: 'Huyết Hoàn', shop: 'ramen', amount: 2, price: 110, desc: 'Bồi bổ HP cấp tốc' },
  { id: 'akimichi_pills', itemId: 'naruto:akimichi_pills', name: 'Đan Dược 3 Màu Akimichi', shop: 'ramen', amount: 1, price: 240, desc: 'Bộc phát sức mạnh tạm thời' },
];

export const PHASE7_QUESTS: QuestInfo[] = [
  { id: 'd_patrol_monsters', rank: 'D', minRankIndex: 0, title: 'Tuần Tra Rừng Konoha', type: 'kill_monster', goal: 5, xpReward: 70, ryoReward: 80 },
  { id: 'd_gather_shards', rank: 'D', minRankIndex: 0, title: 'Thu Thập Mảnh Chakra', type: 'collect_item', goal: 6, xpReward: 80, ryoReward: 95 },
  { id: 'c_hunt_zetsu', rank: 'C', minRankIndex: 1, title: 'Dẹp Loạn White Zetsu', type: 'kill_zetsu', goal: 4, xpReward: 130, ryoReward: 170 },
  { id: 'b_zetsu_outbreak', rank: 'B', minRankIndex: 2, title: 'Ngăn Chặn Đợt Phân Bào Zetsu', type: 'kill_zetsu', goal: 8, xpReward: 230, ryoReward: 320 },
  { id: 'a_zetsu_purge', rank: 'A', minRankIndex: 3, title: 'Thanh Trừng Hang Ổ Zetsu', type: 'kill_zetsu', goal: 14, xpReward: 380, ryoReward: 550 },
  { id: 's_war_vanguard', rank: 'S', minRankIndex: 4, title: 'Tiền Tuyến Đại Chiến', type: 'kill_zetsu', goal: 20, xpReward: 680, ryoReward: 1000 },
];

export const PHASE7_EXAMS: Record<'chunin' | 'jonin', ExamInfo> = {
  chunin: {
    id: 'chunin',
    name: 'Kỳ Thi Chunin',
    minRankIndex: 1,
    minXp: 250,
    feeRyo: 50,
    unlockStatus: 'chunin_ready',
    waves: [
      { label: 'Vòng 1: Trinh sát', count: 3, elites: 0 },
      { label: 'Vòng 2: Đột kích Zetsu', count: 4, elites: 1 },
    ],
    xpReward: 220,
    ryoReward: 260,
  },
  jonin: {
    id: 'jonin',
    name: 'Thử Thách Jonin',
    minRankIndex: 2,
    minXp: 700,
    feeRyo: 150,
    unlockStatus: 'jonin_ready',
    waves: [
      { label: 'Vòng 1: Tiền tuyến', count: 4, elites: 1 },
      { label: 'Vòng 2: Bao vây', count: 5, elites: 1 },
      { label: 'Vòng 3: Chỉ huy Zetsu', count: 4, elites: 2 },
    ],
    xpReward: 420,
    ryoReward: 520,
  },
};

export function evaluateShopPurchase(balanceRyo: number, itemPrice: number): {
  ok: boolean;
  nextRyo: number;
  reason: string;
} {
  if (itemPrice <= 0) {
    return { ok: false, nextRyo: balanceRyo, reason: 'Giá vật phẩm không hợp lệ.' };
  }
  if (balanceRyo < itemPrice) {
    return {
      ok: false,
      nextRyo: balanceRyo,
      reason: `Thiếu ${itemPrice - balanceRyo} Ryo để mua.`,
    };
  }
  return {
    ok: true,
    nextRyo: balanceRyo - itemPrice,
    reason: `Mua thành công · Còn lại ${balanceRyo - itemPrice} Ryo.`,
  };
}

export function evaluateExamEligibility(params: {
  examId: 'chunin' | 'jonin';
  rankIndex: number;
  xp: number;
  ryo: number;
}): { ok: boolean; totalEnemies: number; reason: string } {
  const def = PHASE7_EXAMS[params.examId];
  const totalEnemies = def.waves.reduce((sum, w) => sum + w.count + w.elites, 0);
  if (params.rankIndex < def.minRankIndex) {
    return { ok: false, totalEnemies, reason: 'Cấp bậc chưa đủ để đăng ký kỳ thi này.' };
  }
  if (params.xp < def.minXp) {
    return { ok: false, totalEnemies, reason: `Cần tối thiểu ${def.minXp} XP (thiếu ${def.minXp - params.xp} XP).` };
  }
  if (params.ryo < def.feeRyo) {
    return { ok: false, totalEnemies, reason: `Cần ${def.feeRyo} Ryo lệ phí dự thi.` };
  }
  return {
    ok: true,
    totalEnemies,
    reason: `Đủ điều kiện thi ${def.name} (${def.waves.length} vòng · ${totalEnemies} White Zetsu).`,
  };
}

export function evaluateWhiteZetsuState(params: {
  hpPercent: number;
  alreadySplit: boolean;
  isClone: boolean;
}): {
  shouldSplit: boolean;
  validEdoHost: boolean;
  label: string;
} {
  const hp = Math.max(0, Math.min(100, params.hpPercent));
  const shouldSplit = hp > 0 && hp <= 40 && !params.alreadySplit && !params.isClone;
  const validEdoHost = hp > 0 && hp <= 30;
  let label = 'Đang chiến đấu bình thường';
  if (hp <= 0) {
    label = 'Đã bị tiêu diệt (rơi Ryo / Mảnh Chakra / 25% DNA)';
  } else if (shouldSplit && validEdoHost) {
    label = 'Vừa phân bào 1 bản sao nhỏ & đủ điều kiện vật chứa Edo Tensei (<30% HP)';
  } else if (shouldSplit) {
    label = 'Kích hoạt phân bào: sinh 1 White Zetsu nhỏ (≤40% HP)';
  } else if (validEdoHost) {
    label = 'Đủ điều kiện làm vật chứa Edo Tensei (<30% HP)';
  }
  return { shouldSplit, validEdoHost, label };
}
