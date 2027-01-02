export interface JutsuEntry {
  id: string;
  name: string;
  element: string;
  category: string;
  phase: 5 | 6;
  cost: number;
  cooldownSec: number;
  minRank: number;
  damage: number;
  desc: string;
}

export const RANK_NAMES = ['Học viên', 'Genin', 'Chunin', 'Jonin', 'ANBU', 'Kage'];

export const ELEMENT_LABELS: Record<string, string> = {
  fire: 'Hỏa Độn',
  water: 'Thủy Độn',
  wind: 'Phong Độn',
  lightning: 'Lôi Độn',
  earth: 'Thổ Độn',
  mokuton: 'Mộc Độn',
  hyoton: 'Băng Độn',
  yoton: 'Dung Độn',
  yin: 'Âm Độn',
  yang: 'Dương Độn',
  none: 'Chung',
};

export const JUTSUS_CATALOG: JutsuEntry[] = [
  // Phase 5 — 26 chiêu nền tảng
  { id: 'naruto:fireball_jutsu', name: 'Hào Hỏa Cầu', element: 'fire', category: 'Hỏa Độn', phase: 5, cost: 35, cooldownSec: 6, minRank: 0, damage: 10, desc: 'Cầu lửa 3x3, thiêu cháy 4s và sưởi ấm vùng 5 ô trong Bão tuyết.' },
  { id: 'naruto:phoenix_flower', name: 'Phượng Tiên Hỏa', element: 'fire', category: 'Hỏa Độn', phase: 5, cost: 30, cooldownSec: 7, minRank: 1, damage: 4, desc: '5 cầu lửa nhỏ bay hình quạt (4 dmg/cầu).' },
  { id: 'naruto:ash_pile_burning', name: 'Hôi Tích Thiêu', element: 'fire', category: 'Hỏa Độn', phase: 5, cost: 40, cooldownSec: 10, minRank: 2, damage: 12, desc: 'Mây tro nổ chậm gây sát thương diện rộng.' },
  { id: 'naruto:majestic_flame', name: 'Hào Hỏa Diệt Khước', element: 'fire', category: 'Hỏa Độn', phase: 5, cost: 65, cooldownSec: 14, minRank: 3, damage: 18, desc: 'Bức tường lửa khổng lồ càn quét phía trước.' },
  { id: 'naruto:water_dragon', name: 'Thủy Long Đạn', element: 'water', category: 'Thủy Độn', phase: 5, cost: 40, cooldownSec: 9, minRank: 1, damage: 12, desc: 'Rồng nước tầm xa đẩy lùi & dập lửa.' },
  { id: 'naruto:water_wall', name: 'Thủy Trận Bích', element: 'water', category: 'Thủy Độn', phase: 5, cost: 35, cooldownSec: 11, minRank: 1, damage: 0, desc: 'Dựng bức tường nước tạm thời chặn đạn.' },
  { id: 'naruto:water_prison', name: 'Thủy Lao Thuật', element: 'water', category: 'Thủy Độn', phase: 5, cost: 45, cooldownSec: 12, minRank: 2, damage: 8, desc: 'Giam giữ kẻ địch trong quả cầu nước.' },
  { id: 'naruto:great_waterfall', name: 'Đại Bạo Thủy Xung Ba', element: 'water', category: 'Thủy Độn', phase: 5, cost: 65, cooldownSec: 15, minRank: 3, damage: 16, desc: 'Sóng thần cuồn cuộn cuốn trôi nhiều mục tiêu.' },
  { id: 'naruto:wind_blade', name: 'Phong Đao', element: 'wind', category: 'Phong Độn', phase: 5, cost: 28, cooldownSec: 6, minRank: 0, damage: 9, desc: 'Lưỡi dao gió sắc bén bay nhanh theo hướng nhìn.' },
  { id: 'naruto:great_breakthrough', name: 'Đại Đột Phá', element: 'wind', category: 'Phong Độn', phase: 5, cost: 38, cooldownSec: 9, minRank: 1, damage: 10, desc: 'Cơn gió mạnh hất tung & đẩy lùi hình nón.' },
  { id: 'naruto:vacuum_wave', name: 'Chân Không Ba', element: 'wind', category: 'Phong Độn', phase: 5, cost: 45, cooldownSec: 11, minRank: 2, damage: 14, desc: 'Lưỡi gió chân không xuyên phá mục tiêu thẳng hàng.' },
  { id: 'naruto:rasenshuriken', name: 'Phong Độn: Loạn Lý Thủ Lý Kiếm', element: 'wind', category: 'Phong Độn', phase: 5, cost: 85, cooldownSec: 18, minRank: 4, damage: 26, desc: 'Cần học Rasengan trước. Xoáy bão phong độn cực mạnh.' },
  { id: 'naruto:chidori', name: 'Chidori (Lôi Thiết)', element: 'lightning', category: 'Lôi Độn', phase: 5, cost: 42, cooldownSec: 10, minRank: 2, damage: 16, desc: 'Tụ sét tay đánh cận chiến xuyên giáp.' },
  { id: 'naruto:chidori_stream', name: 'Thiên Điểu Lưu', element: 'lightning', category: 'Lôi Độn', phase: 5, cost: 48, cooldownSec: 12, minRank: 2, damage: 12, desc: 'Phóng dòng điện 360° quanh người làm tê liệt.' },
  { id: 'naruto:lightning_clone', name: 'Lôi Độn Phân Thân', element: 'lightning', category: 'Lôi Độn', phase: 5, cost: 50, cooldownSec: 14, minRank: 3, damage: 14, desc: 'Phân thân phát nổ tia sét khi bị hạ.' },
  { id: 'naruto:black_lightning', name: 'Hắc Lôi: Báo Đen', element: 'lightning', category: 'Lôi Độn', phase: 5, cost: 70, cooldownSec: 16, minRank: 4, damage: 21, desc: 'Dòng sét đen lan rộng cực mạnh.' },
  { id: 'naruto:earth_wall', name: 'Thổ Lưu Bích', element: 'earth', category: 'Thổ Độn', phase: 5, cost: 35, cooldownSec: 10, minRank: 1, damage: 0, desc: 'Dựng tường đất tạm thời, tự hoàn trả block gốc.' },
  { id: 'naruto:swamp_underworld', name: 'Nham Túc Chi Thuật', element: 'earth', category: 'Thổ Độn', phase: 5, cost: 42, cooldownSec: 12, minRank: 2, damage: 6, desc: 'Biến mặt đất thành đầm lầy làm chậm mạnh.' },
  { id: 'naruto:hiding_in_earth', name: 'Thổ Trung Ánh Ngư', element: 'earth', category: 'Thổ Độn', phase: 5, cost: 30, cooldownSec: 10, minRank: 2, damage: 0, desc: 'Lẩn tránh vào đất giảm sát thương nhận.' },
  { id: 'naruto:earth_dragon_bomb', name: 'Thổ Long Đạn', element: 'earth', category: 'Thổ Độn', phase: 5, cost: 55, cooldownSec: 13, minRank: 3, damage: 17, desc: 'Phóng loạt đạn đất nung từ đầu rồng đá.' },
  { id: 'naruto:shunshin', name: 'Thuấn Thân Thuật', element: 'none', category: 'Chung', phase: 5, cost: 18, cooldownSec: 4, minRank: 0, damage: 0, desc: 'Lướt nhanh về phía trước bằng làn khói.' },
  { id: 'naruto:substitution', name: 'Thế Thân Thuật', element: 'none', category: 'Chung', phase: 5, cost: 20, cooldownSec: 8, minRank: 0, damage: 0, desc: 'Đổi chỗ với khúc gỗ oak_log khi trúng đòn.' },
  { id: 'naruto:rasengan', name: 'Rasengan', element: 'none', category: 'Chung', phase: 5, cost: 45, cooldownSec: 10, minRank: 1, damage: 15, desc: 'Quả cầu Chakra xoáy đánh văng mục tiêu.' },
  { id: 'naruto:giant_rasengan', name: 'Đại Ngọc Rasengan', element: 'none', category: 'Chung', phase: 5, cost: 65, cooldownSec: 14, minRank: 3, damage: 22, desc: 'Phiên bản Rasengan phóng đại cực mạnh.' },
  { id: 'naruto:shadow_clone', name: 'Phân Thân Ảnh', element: 'none', category: 'Chung', phase: 5, cost: 40, cooldownSec: 14, minRank: 1, damage: 0, desc: 'Triệu hồi phân thân hỗ trợ (Uzumaki gọi tới 4).' },
  { id: 'naruto:hiraishin', name: 'Phi Lôi Thần', element: 'none', category: 'Chung', phase: 5, cost: 35, cooldownSec: 9, minRank: 3, damage: 0, desc: 'Dịch chuyển tức thời tới dấu ấn Kunai gần nhất.' },

  // Phase 6 — 26 chiêu mới
  { id: 'naruto:lion_barrage', name: 'Sư Tử Liên Đạn', element: 'none', category: 'Thể Thuật', phase: 6, cost: 25, cooldownSec: 7, minRank: 1, damage: 11, desc: 'Hất tung kẻ địch rồi dậm mạnh xuống đất.' },
  { id: 'naruto:eight_gates_toggle', name: 'Bát Môn Độn Giáp', element: 'none', category: 'Thể Thuật', phase: 6, cost: 15, cooldownSec: 2, minRank: 2, damage: 0, desc: 'Chuyển Cổng 1 → 8. Cổng 7 mở Trú Hổ; Cổng 8 bùng nổ 20s.' },
  { id: 'naruto:hirudora', name: 'Trú Hổ (Hirudora)', element: 'none', category: 'Thể Thuật', phase: 6, cost: 80, cooldownSec: 18, minRank: 3, damage: 24, desc: 'Sóng xung kích trắng (Môn 7+, phá mạnh khiên Susanoo).' },
  { id: 'naruto:gentle_fist_64', name: 'Bát Quái 64 Chưởng', element: 'none', category: 'Gia Tộc', phase: 6, cost: 45, cooldownSec: 12, minRank: 2, damage: 12, desc: 'Hyuga: Rút 40 Chakra địch & khóa chiêu nhẹ trong 2s.' },
  { id: 'naruto:hell_viewing', name: 'Nại Lạc Kiến Thuật', element: 'yin', category: 'Ảo Thuật', phase: 6, cost: 35, cooldownSec: 12, minRank: 2, damage: 4, desc: 'Gây Mù / Tối / Chóng mặt 5s (2.5s PvP).' },
  { id: 'naruto:kai_release', name: 'Giải Thuật (Kai)', element: 'none', category: 'Ảo Thuật', phase: 6, cost: 15, cooldownSec: 6, minRank: 1, damage: 0, desc: 'Xóa Ảo thuật/Mù/Chậm nhẹ và thu hồi Uế Thổ.' },
  { id: 'naruto:mystical_palm', name: 'Chưởng Tiên Thuật', element: 'yang', category: 'Y Thuật', phase: 6, cost: 35, cooldownSec: 10, minRank: 1, damage: 0, desc: 'Hồi +6 HP (tăng mạnh theo chỉ số Y thuật MED).' },
  { id: 'naruto:hundred_healings', name: 'Bách Hào Chi Thuật', element: 'yang', category: 'Y Thuật', phase: 6, cost: 10, cooldownSec: 60, minRank: 4, damage: 0, desc: 'Tiêu 60 ấn Bách Hào: Regeneration III 15s + tăng sức mạnh.' },
  { id: 'naruto:amaterasu', name: 'Amaterasu', element: 'fire', category: 'Huyết Kế', phase: 6, cost: 65, cooldownSec: 16, minRank: 3, damage: 18, desc: 'Mangekyo: Lửa đen thiêu đốt & giảm 80% hồi máu Edo trong 8s.' },
  { id: 'naruto:tsukuyomi', name: 'Tsukuyomi', element: 'yin', category: 'Huyết Kế', phase: 6, cost: 70, cooldownSec: 20, minRank: 3, damage: 14, desc: 'Mangekyo: Ảo thuật cực hạn gây choáng & suy nhược nặng.' },
  { id: 'naruto:shinra_tensei', name: 'Thần La Thiên Chinh', element: 'none', category: 'Huyết Kế', phase: 6, cost: 60, cooldownSec: 13, minRank: 4, damage: 16, desc: 'Rinnegan: Đẩy lùi toàn bộ kẻ địch bán kính 9 ô.' },
  { id: 'naruto:bansho_tenin', name: 'Vạn Tượng Thiên Dẫn', element: 'none', category: 'Huyết Kế', phase: 6, cost: 45, cooldownSec: 10, minRank: 4, damage: 8, desc: 'Rinnegan: Hút mục tiêu về phía trước mặt.' },
  { id: 'naruto:wood_prison', name: 'Mộc Độn: Tứ Trụ Lao', element: 'mokuton', category: 'Huyết Kế', phase: 6, cost: 50, cooldownSec: 12, minRank: 2, damage: 9, desc: 'Trói kẻ địch bằng cột gỗ tạm thời & hồi nhẹ bản thân.' },
  { id: 'naruto:ice_mirror', name: 'Băng Độn: Ma Kính', element: 'hyoton', category: 'Huyết Kế', phase: 6, cost: 48, cooldownSec: 11, minRank: 2, damage: 13, desc: 'Bắn kim băng làm chậm mạnh (+25% dmg trong Bão tuyết).' },
  { id: 'naruto:lava_orb', name: 'Dung Độn: Hỏa Viêm Cầu', element: 'yoton', category: 'Huyết Kế', phase: 6, cost: 52, cooldownSec: 12, minRank: 2, damage: 16, desc: 'Cầu dung nham bỏng mạnh, khắc chế Edo (+30% Núi lửa).' },
  { id: 'naruto:susanoo_toggle', name: 'Kích Hoạt Susanoo', element: 'none', category: 'Susanoo', phase: 6, cost: 15, cooldownSec: 2, minRank: 3, damage: 0, desc: 'Chuyển Cấp Susanoo 1 → 4 tùy biến thể đã khắc ấn.' },
  { id: 'naruto:susanoo_skill', name: 'Tuyệt Kỹ Susanoo', element: 'none', category: 'Susanoo', phase: 6, cost: 50, cooldownSec: 11, minRank: 3, damage: 22, desc: 'Tsukumo/Koto, Totsuka/Yasaka, Kagutsuchi/Indra, Tengai.' },
  { id: 'naruto:edo_tensei_cast', name: 'Uế Thổ Chuyển Sinh', element: 'none', category: 'Uế Thổ', phase: 6, cost: 75, cooldownSec: 20, minRank: 3, damage: 0, desc: 'Triệu hồi linh hồn từ Edo Roster lên vật chứa mob <30% HP.' },
  { id: 'naruto:edo_release', name: 'Giải Ấn Uế Thổ', element: 'none', category: 'Uế Thổ', phase: 6, cost: 5, cooldownSec: 3, minRank: 1, damage: 0, desc: 'Thu hồi Tướng Uế Thổ và giải khóa 15% Max Chakra.' },
  { id: 'naruto:seal_bind', name: 'Phong Ấn Thuật', element: 'none', category: 'Uế Thổ', phase: 6, cost: 40, cooldownSec: 10, minRank: 2, damage: 6, desc: 'Trói mục tiêu và giải trừ hoàn toàn Uế Thổ Chuyển Sinh.' },
  { id: 'naruto:shadow_possession', name: 'Ảnh Chân Tự Chi Thuật', element: 'yin', category: 'Gia Tộc', phase: 6, cost: 35, cooldownSec: 11, minRank: 1, damage: 6, desc: 'Nara: Khóa bóng kẻ địch phía trước trong 4s.' },
  { id: 'naruto:expansion_punch', name: 'Bội Hóa Quyền', element: 'yang', category: 'Gia Tộc', phase: 6, cost: 35, cooldownSec: 10, minRank: 1, damage: 15, desc: 'Akimichi: Cú đấm khổng lồ đánh văng cực mạnh.' },
  { id: 'naruto:mind_disturb', name: 'Tâm Loạn Thân Chi Thuật', element: 'yin', category: 'Gia Tộc', phase: 6, cost: 40, cooldownSec: 12, minRank: 1, damage: 5, desc: 'Yamanaka: Gây rối loạn & suy yếu địch diện rộng.' },
  { id: 'naruto:insect_swarm', name: 'Ký Hoại Trùng Quần', element: 'none', category: 'Gia Tộc', phase: 6, cost: 38, cooldownSec: 11, minRank: 1, damage: 9, desc: 'Aburame: Thả bọ ký sinh hút Chakra địch & gây độc.' },
  { id: 'naruto:fang_over_fang', name: 'Nha Thông Nha', element: 'none', category: 'Gia Tộc', phase: 6, cost: 32, cooldownSec: 9, minRank: 1, damage: 14, desc: 'Inuzuka: Lao xoáy xuyên qua mục tiêu phía trước.' },
  { id: 'naruto:bone_dance', name: 'Thiết Tuyến Hoa Vũ', element: 'none', category: 'Gia Tộc', phase: 6, cost: 38, cooldownSec: 11, minRank: 1, damage: 13, desc: 'Kaguya: Quét gai xương quanh thân gây sát thương.' },
];

export const ROADMAP_PHASES = [
  { num: 1, title: 'Khởi tạo, Cây thư mục & Manifest 26.10', status: 'done' as const },
  { num: 2, title: 'Core Script, Chakra, Stats, Rank & HUD', status: 'done' as const },
  { num: 3, title: 'Hệ thống 12 Gia Tộc & Gacha/Nội tại', status: 'done' as const },
  { num: 4, title: 'Quặng, Vũ khí, Thất Kiếm, Nhẫn Akatsuki & Giáp', status: 'done' as const },
  { num: 5, title: 'Engine Jutsu, 5 Nguyên tố & 26 chiêu cơ bản (+Combat v1.9)', status: 'done' as const },
  { num: 6, title: 'Huyết Kế, Susanoo 4 cấp/4 biến thể, Edo Tensei, Tiên Nhân & Bát Môn', status: 'done' as const },
  { num: 7, title: '6 NPC Đồng minh, Shop Ryo, Nhiệm vụ, Kỳ thi & White Zetsu', status: 'done' as const },
  { num: 8, title: '10 Boss Akatsuki (3 Phase) & Drop DNA', status: 'current' as const },
  { num: 9, title: '9 Vĩ Thú (Bijuu) & Jinchuriki 3 cấp', status: 'next' as const },
  { num: 10, title: 'Môi trường sinh động & 8 Thiên tai tự nhiên', status: 'planned' as const },
  { num: 11, title: 'Tích hợp công trình .mcstructure có sẵn', status: 'planned' as const },
  { num: 12, title: 'Model 3D nâng cao, Âm thanh & Đóng gói phát hành', status: 'planned' as const },
];

export const TEST_COMMANDS = [
  { cmd: '/scriptevent naruto:akatsuki_spawn pain', desc: 'Triệu hồi Boss Akatsuki cụ thể (pain / konan / itachi / kisame / deidara / sasori / hidan / kakuzu / zetsu / obito), hoặc all / random.' },
  { cmd: '/scriptevent naruto:akatsuki_phase 3', desc: 'Ép Boss Akatsuki gần nhất (trong 24 ô) chuyển ngay sang Phase 1, 2 hoặc 3 để thử tuyệt kỹ & VFX.' },
  { cmd: '/scriptevent naruto:akatsuki_cast 3', desc: 'Ép Boss Akatsuki gần nhất thi triển ngay Nhẫn thuật ô 1, 2 hoặc 3 (kèm cảnh báo tụ ấn nếu có).' },
  { cmd: '/scriptevent naruto:akatsuki_kill_all', desc: 'Dọn sạch toàn bộ Boss Akatsuki đang hoạt động trong chiều không gian hiện tại.' },
  { cmd: '/scriptevent naruto:akatsuki_reset', desc: 'Đặt lại tiến độ hạ gục 10 Boss Akatsuki (AKATSUKI_DEFEATED) về 0/10.' },
  { cmd: '/scriptevent naruto:phase7_spawn_npcs', desc: 'Triệu hồi đủ 6 NPC đồng minh Làng Lá (Tsunade, Tenten, Chủ Quán Ichiraku, Kakashi, Giám khảo, Sakura) quanh vị trí hiện tại.' },
  { cmd: '/scriptevent naruto:ryo_add 1000', desc: 'Cộng thêm 1.000 Ryo để thử nghiệm nhanh Shop vũ khí Tenten và Ichiraku Ramen.' },
  { cmd: '/scriptevent naruto:quest_complete', desc: 'Hoàn thành ngay nhiệm vụ Rank D–S đang nhận để kiểm thử thưởng Ryo/EXP.' },
  { cmd: '/scriptevent naruto:exam_start chunin', desc: 'Bắt đầu Kỳ thi Chunin (2 đợt) hoặc thay bằng jonin (3 đợt).' },
  { cmd: '/scriptevent naruto:zetsu_spawn 4', desc: 'Triệu hồi đợt 4 White Zetsu để kiểm tra cơ chế phân tách <=40% HP & vật chứa Edo <30% HP.' },
  { cmd: '/scriptevent naruto:phase6_unlock', desc: 'Mở khóa trọn bộ Kage, EMS, Rinnegan, Mộc/Băng/Dung Độn, 52 chiêu, Susanoo & 3 linh hồn Edo + vật phẩm.' },
  { cmd: '/scriptevent naruto:susanoo itachi 3', desc: 'Kích hoạt Susanoo (shisui / itachi / sasuke / madara) ở cấp 0–4.' },
  { cmd: '/scriptevent naruto:edo_add edo_madara', desc: 'Thêm linh hồn Edo vào Edo Roster (tối đa 3 ô).' },
  { cmd: '/scriptevent naruto:edo_summon edo_madara', desc: 'Triệu hồi ngay Tướng Uế Thổ để kiểm thử (bỏ qua vật chứa).' },
  { cmd: '/scriptevent naruto:edo_release', desc: 'Giải ấn Uế Thổ & mở khóa lại 15% Max Chakra.' },
  { cmd: '/scriptevent naruto:gates 7', desc: 'Đặt trực tiếp cổng Bát Môn (0–8). Cổng 7 mở Trú Hổ.' },
  { cmd: '/scriptevent naruto:sage toad', desc: 'Bật Tiên Nhân Thuật (toad / snake) trong 30 giây.' },
  { cmd: '/scriptevent naruto:eye_set sharingan 5', desc: 'Đặt mắt (sharingan 0–5 / byakugan / rinnegan) và kích hoạt.' },
  { cmd: '/scriptevent naruto:unlock_jutsus', desc: 'Mở khóa đủ 5 nguyên tố & toàn bộ 52 Nhẫn thuật.' },
];

export const SCHEMA_CHECKS = [
  { rule: 'min_engine_version', value: '[1, 26, 10]', ok: true, note: 'Cả BP và RP manifest đều khóa chuẩn Bedrock 26.10 (v1.12.0)' },
  { rule: '@minecraft/server', value: '2.6.0', ok: true, note: 'Đã kiểm chứng trên 35 tệp script ES module' },
  { rule: '@minecraft/server-ui', value: '2.0.0', ok: true, note: 'Tất cả Form UI Giai đoạn 6, 7 & 8 (Đấu Trường Akatsuki / NPC / Shop / Kỳ thi) dùng ActionFormData' },
  { rule: 'Cấm minecraft:pushable', value: '0 vi phạm', ok: true, note: 'edo_ninja, 6 NPC, white_zetsu & 10 Boss Akatsuki đều dùng pushable_by_block & pushable_by_entity' },
  { rule: 'Cấm entity.isValid() / isOp()', value: '0 vi phạm', ok: true, note: 'Toàn bộ script dùng property entity.isValid, không gọi player.isOp()' },
  { rule: 'Cấm ESSL_300 & Shader lỗi', value: '0 vi phạm', ok: true, note: 'Particle & client entity dùng format 1.10.0 chuẩn Render Dragon' },
  { rule: 'Kiểm tra JSON toàn gói', value: '294 / 294 hợp lệ', ok: true, note: '0 lỗi cú pháp JSON trong BP & RP' },
  { rule: 'Kiểm tra đường dẫn import JS', value: '175 / 175 khớp', ok: true, note: '0 import đứt gãy sau khi đóng gói' },
];
