/**
 * Dữ liệu Giai đoạn 7 (v1.11.0): 6 NPC Đồng minh, Shop Ryo, Nhiệm vụ D–S, Kỳ thi & White Zetsu
 */

export const ALLIED_NPCS = [
    {
        id: "hokage",
        entityId: "naruto:npc_hokage",
        name: "§aHokage Tsunade",
        plainName: "Hokage Tsunade",
        role: "Nhiệm vụ D–S & Thăng cấp",
        greeting: "Làng Lá luôn cần những nhẫn giả mạnh mẽ. Nhận nhiệm vụ để chứng minh thực lực!",
        offset: { x: 0, z: -4 }
    },
    {
        id: "merchant",
        entityId: "naruto:npc_merchant",
        name: "§dThương Nhân Tenten",
        plainName: "Thương Nhân Tenten",
        role: "Cửa hàng Vũ khí & Nhẫn cụ",
        greeting: "Đủ loại Kunai, Shuriken, Bùa Nổ và cuộn nhẫn giả chất lượng cao!",
        offset: { x: -3.5, z: -2.5 }
    },
    {
        id: "ramen",
        entityId: "naruto:npc_ramen",
        name: "§6Chủ Quán Ichiraku",
        plainName: "Chủ Quán Ichiraku",
        role: "Ramen & Dược phẩm hồi phục",
        greeting: "Chào mừng đến Ichiraku Ramen! Ăn một tô nóng hổi để hồi đầy Chakra nào!",
        offset: { x: 3.5, z: -2.5 }
    },
    {
        id: "sensei",
        entityId: "naruto:npc_sensei",
        name: "§bSư Phụ Kakashi",
        plainName: "Sư Phụ Kakashi",
        role: "Huấn luyện XP & Tẩy điểm SP",
        greeting: "Kỹ thuật cơ bản vững thì mới tiến xa. Muốn tập luyện hay sắp xếp lại chỉ số nào?",
        offset: { x: -4.5, z: 1.5 }
    },
    {
        id: "exam_proctor",
        entityId: "naruto:exam_proctor",
        name: "§cGiám Khảo Ibiki",
        plainName: "Giám Khảo Ibiki",
        role: "Kỳ thi Chunin & Thử thách Jonin",
        greeting: "Vượt qua đợt tấn công White Zetsu mà không gục ngã, ngươi mới xứng đáng lên bậc!",
        offset: { x: 4.5, z: 1.5 }
    },
    {
        id: "medic",
        entityId: "naruto:npc_medic",
        name: "§cY Nhẫn Sakura",
        plainName: "Y Nhẫn Sakura",
        role: "Trị liệu HP/Chakra & Giải độc",
        greeting: "Nếu bị thương hay cạn Chakra, lại đây mình trị liệu ngay cho.",
        offset: { x: 0, z: 4 }
    }
];

export const ALLIED_NPC_BY_ENTITY = Object.fromEntries(
    ALLIED_NPCS.map((n) => [n.entityId, n])
);

export const SHOP_ITEMS = {
    merchant: [
        { id: "kunai", itemId: "naruto:kunai", name: "Kunai Nhẫn Giả", amount: 8, price: 40, desc: "Vũ khí cơ bản tốc độ cao" },
        { id: "shuriken", itemId: "naruto:shuriken", name: "Phi Tiêu Shuriken", amount: 12, price: 45, desc: "Ném tầm xa liên hoàn" },
        { id: "chakra_kunai", itemId: "naruto:chakra_kunai", name: "Kunai Chakra", amount: 4, price: 110, desc: "Sát thương xuyên giáp tốt" },
        { id: "fuma_shuriken", itemId: "naruto:fuma_shuriken", name: "Phong Ma Shuriken", amount: 2, price: 140, desc: "Phi tiêu lớn uy lực mạnh" },
        { id: "senbon", itemId: "naruto:senbon", name: "Kim Độc Senbon", amount: 10, price: 75, desc: "Độc kim gây khó chịu" },
        { id: "paper_bomb", itemId: "naruto:paper_bomb", name: "Bùa Nổ", amount: 6, price: 95, desc: "Gây nổ phá vòng vây" },
        { id: "smoke_bomb", itemId: "naruto:smoke_bomb", name: "Bom Khói", amount: 4, price: 60, desc: "Thoát thân chiến thuật" },
        { id: "flash_bomb", itemId: "naruto:flash_bomb", name: "Bom Sáng", amount: 4, price: 65, desc: "Làm choáng đối thủ" },
        { id: "chakra_paper", itemId: "naruto:chakra_paper", name: "Giấy Quỳ Chakra", amount: 1, price: 120, desc: "Kiểm tra nguyên tố bẩm sinh" },
        { id: "kunai_hiraishin", itemId: "naruto:kunai_hiraishin", name: "Kunai Phi Lôi Thần", amount: 1, price: 280, desc: "Đánh dấu dịch chuyển tức thời" },
        { id: "dna_extractor", itemId: "naruto:dna_extractor", name: "Ống Thu Mẫu Sinh Học", amount: 1, price: 320, desc: "Thu thập mẫu gen linh hồn" },
        { id: "edo_scroll", itemId: "naruto:edo_scroll", name: "Cuộn Uế Thổ Chuyển Sinh", amount: 1, price: 650, desc: "Thi triển cấm thuật Edo Tensei" },
        { id: "clan_reroll_scroll", itemId: "naruto:clan_reroll_scroll", name: "Cuộn Đổi Gia Tộc", amount: 1, price: 900, desc: "Quay lại 12 Gia tộc" },
        { id: "jonin_vest", itemId: "naruto:jonin_vest", name: "Áo Giáp Jonin", amount: 1, price: 420, desc: "Giáp tiêu chuẩn làng Lá" }
    ],
    ramen: [
        { id: "ichiraku_ramen", itemId: "naruto:ichiraku_ramen", name: "Mì Ramen Ichiraku", amount: 2, price: 35, desc: "Hồi no và phục hồi nhẹ" },
        { id: "ramen_special", itemId: "naruto:ramen_special", name: "Ramen Ichiraku Đặc Biệt", amount: 1, price: 85, desc: "Hồi đầy sinh lực & tăng hứng khởi" },
        { id: "dango", itemId: "naruto:dango", name: "Bánh Dango Ba Màu", amount: 3, price: 40, desc: "Món ngọt phục hồi nhanh" },
        { id: "chakra_pill", itemId: "naruto:chakra_pill", name: "Binh Lương Hoàn (Chakra)", amount: 3, price: 90, desc: "Bơm nhanh Chakra trong chiến đấu" },
        { id: "blood_pill", itemId: "naruto:blood_pill", name: "Huyết Hoàn", amount: 2, price: 110, desc: "Bồi bổ HP cấp tốc" },
        { id: "akimichi_pills", itemId: "naruto:akimichi_pills", name: "Đan Dược 3 Màu Akimichi", amount: 1, price: 240, desc: "Bộc phát sức mạnh tạm thời" }
    ]
};

export const QUEST_DEFINITIONS = [
    {
        id: "d_patrol_monsters",
        rank: "D",
        minRankIndex: 0,
        title: "Tuần Tra Rừng Konoha",
        desc: "Hạ 5 quái vật bất kỳ quanh làng.",
        type: "kill_monster",
        goal: 5,
        xpReward: 70,
        ryoReward: 80,
        itemReward: { itemId: "naruto:ichiraku_ramen", amount: 2 }
    },
    {
        id: "d_gather_shards",
        rank: "D",
        minRankIndex: 0,
        title: "Thu Thập Mảnh Chakra",
        desc: "Mang về 6 Mảnh Chakra để rèn nhẫn cụ.",
        type: "collect_item",
        targetItem: "naruto:chakra_shard",
        goal: 6,
        xpReward: 80,
        ryoReward: 95,
        itemReward: { itemId: "naruto:kunai", amount: 8 }
    },
    {
        id: "d_gather_cloth",
        rank: "D",
        minRankIndex: 0,
        title: "Tiếp Tế Vải Nhẫn Giả",
        desc: "Nộp 4 Vải Nhẫn Giả cho kho làng Lá.",
        type: "collect_item",
        targetItem: "naruto:ninja_cloth",
        goal: 4,
        xpReward: 75,
        ryoReward: 90,
        itemReward: { itemId: "naruto:dango", amount: 3 }
    },
    {
        id: "c_hunt_zetsu",
        rank: "C",
        minRankIndex: 1,
        title: "Dẹp Loạn White Zetsu",
        desc: "Tiêu diệt 4 White Zetsu lảng vảng gần biên giới.",
        type: "kill_zetsu",
        goal: 4,
        xpReward: 130,
        ryoReward: 170,
        itemReward: { itemId: "naruto:chakra_pill", amount: 3 }
    },
    {
        id: "c_night_sweep",
        rank: "C",
        minRankIndex: 1,
        title: "Hộ Tống Đường Rừng",
        desc: "Hạ 10 quái vật đe dọa đoàn thương buôn.",
        type: "kill_monster",
        goal: 10,
        xpReward: 145,
        ryoReward: 190,
        itemReward: { itemId: "naruto:paper_bomb", amount: 6 }
    },
    {
        id: "c_iron_supply",
        rank: "C",
        minRankIndex: 1,
        title: "Rèn Thỏi Sắt Chakra",
        desc: "Nộp 3 Thỏi Sắt Chakra cho xưởng vũ khí Tenten.",
        type: "collect_item",
        targetItem: "naruto:chakra_iron_ingot",
        goal: 3,
        xpReward: 150,
        ryoReward: 210,
        itemReward: { itemId: "naruto:chakra_kunai", amount: 4 }
    },
    {
        id: "b_zetsu_outbreak",
        rank: "B",
        minRankIndex: 2,
        title: "Ngăn Chặn Đợt Phân Bào Zetsu",
        desc: "Tiêu diệt 8 White Zetsu (kể cả bản sao).",
        type: "kill_zetsu",
        goal: 8,
        xpReward: 230,
        ryoReward: 320,
        itemReward: { itemId: "naruto:blood_pill", amount: 3 }
    },
    {
        id: "b_crystal_mining",
        rank: "B",
        minRankIndex: 2,
        title: "Khai Thác Tinh Thể Chakra",
        desc: "Nộp 3 Tinh Thể Chakra quý hiếm.",
        type: "collect_item",
        targetItem: "naruto:chakra_crystal",
        goal: 3,
        xpReward: 240,
        ryoReward: 340,
        itemReward: { itemId: "naruto:ramen_special", amount: 2 }
    },
    {
        id: "a_zetsu_purge",
        rank: "A",
        minRankIndex: 3,
        title: "Thanh Trừng Hang Ổ Zetsu",
        desc: "Hạ 14 White Zetsu trên chiến trường đêm.",
        type: "kill_zetsu",
        goal: 14,
        xpReward: 380,
        ryoReward: 550,
        itemReward: { itemId: "naruto:akimichi_pills", amount: 2 }
    },
    {
        id: "a_monster_crisis",
        rank: "A",
        minRankIndex: 3,
        title: "Khủng Hoảng Biên Cương",
        desc: "Hạ 22 quái vật để bảo vệ cổng Làng Lá.",
        type: "kill_monster",
        goal: 22,
        xpReward: 400,
        ryoReward: 580,
        itemReward: { itemId: "naruto:kunai_hiraishin", amount: 1 }
    },
    {
        id: "s_dna_archive",
        rank: "S",
        minRankIndex: 4,
        title: "Thu Thập Hồ Sơ Gen Cấm",
        desc: "Nộp 3 Mẫu Gen Linh Hồn thu được từ chiến trận.",
        type: "collect_item",
        targetItem: "naruto:dna_sample",
        goal: 3,
        xpReward: 620,
        ryoReward: 900,
        itemReward: { itemId: "naruto:edo_scroll", amount: 1 }
    },
    {
        id: "s_war_vanguard",
        rank: "S",
        minRankIndex: 4,
        title: "Tiền Tuyến Đại Chiến",
        desc: "Hạ 20 White Zetsu chứng minh tư cách Kage.",
        type: "kill_zetsu",
        goal: 20,
        xpReward: 680,
        ryoReward: 1000,
        itemReward: { itemId: "naruto:clan_reroll_scroll", amount: 1 }
    }
];

export const QUEST_BY_ID = Object.fromEntries(
    QUEST_DEFINITIONS.map((q) => [q.id, q])
);

export const EXAM_DEFINITIONS = {
    chunin: {
        id: "chunin",
        name: "Kỳ Thi Chunin",
        minRankIndex: 1,
        minXp: 250,
        feeRyo: 50,
        unlockStatus: "chunin_ready",
        waves: [
            { label: "Vòng 1: Trinh sát", count: 3, elites: 0 },
            { label: "Vòng 2: Đột kích Zetsu", count: 4, elites: 1 }
        ],
        timeLimitTicks: 20 * 180, // 3 phút
        xpReward: 220,
        ryoReward: 260
    },
    jonin: {
        id: "jonin",
        name: "Thử Thách Jonin",
        minRankIndex: 2,
        minXp: 700,
        feeRyo: 150,
        unlockStatus: "jonin_ready",
        waves: [
            { label: "Vòng 1: Tiền tuyến", count: 4, elites: 1 },
            { label: "Vòng 2: Bao vây", count: 5, elites: 1 },
            { label: "Vòng 3: Chỉ huy Zetsu", count: 4, elites: 2 }
        ],
        timeLimitTicks: 20 * 240, // 4 phút
        xpReward: 420,
        ryoReward: 520
    }
};

export const ZETSU_SPLIT_HP_RATIO = 0.40;
export const ZETSU_TAG_SPLIT_DONE = "naruto:zetsu_split_done";
export const ZETSU_TAG_CLONE = "naruto:zetsu_clone";
export const SENSEI_TRAIN_FEE = 60;
export const SENSEI_TRAIN_XP = 90;
export const SENSEI_TRAIN_COOLDOWN_TICKS = 20 * 120; // 2 phút
export const SENSEI_RESPEC_FEE = 200;
export const MEDIC_HEAL_FEE = 30;
