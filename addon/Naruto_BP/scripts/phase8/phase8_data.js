/**
 * Dữ liệu Giai đoạn 8 (v1.12.1): 10 Boss Akatsuki (3 Phase), Bộ 30 Nhẫn Thuật Boss, Nhẫn Akatsuki & Drop DNA
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0)
 */

export const AKATSUKI_PHASE_THRESHOLDS = {
    PHASE_2: 0.65,
    PHASE_3: 0.32
};

export const BOSS_ELEMENT_LABELS = {
    gravity: "Trọng Lực",
    paper: "Chỉ Độn (Giấy)",
    fire: "Hỏa Độn",
    water: "Thủy Độn",
    wind: "Phong Độn",
    lightning: "Lôi Độn",
    earth: "Thổ Độn",
    yin: "Âm Độn / Ảo Thuật",
    poison: "Độc Thuật / Khôi Lỗi",
    ritual: "Huyết Ấn Tà Thần",
    wood: "Mộc Độn / Bào Tử",
    space: "Không Thời Gian"
};

export const AKATSUKI_BOSSES = [
    {
        id: "pain",
        entityId: "naruto:akatsuki_pain",
        name: "Pain (Thiên Đạo)",
        displayName: "§c[Akatsuki] §4Pain (Thiên Đạo)",
        title: "Thủ Lĩnh Lục Đạo",
        ringItem: "naruto:ring_rei",
        ringLabel: "Nhẫn Linh (零)",
        soulId: "edo_nagato",
        maxHp: 520,
        baseDamage: 12,
        speed: 0.28,
        scale: 1.08,
        xpReward: 420,
        ryoReward: 550,
        accentHex: "#F97316",
        spawnEgg: { base: "#18181B", overlay: "#F97316" },
        rareDrop: { itemId: "naruto:ancient_rinnegan", chance: 0.15, label: "Mắt Luân Hồi Cổ" },
        jutsus: [
            {
                id: "pain_shinra_tensei",
                name: "Thần La Thiên Chinh",
                element: "gravity",
                unlockPhase: 1,
                range: 8,
                preferredMinDist: 0,
                damageMult: 0.9,
                cooldownSec: 7.5,
                telegraphTicks: 0,
                desc: "Sóng đẩy trọng lực bán kính 8 ô hất văng toàn bộ mục tiêu xung quanh.",
                particle: "naruto:shockwave_ring",
                sound: "mob.wither.shoot"
            },
            {
                id: "pain_bansho_tenin",
                name: "Vạn Tượng Thiên Dẫn",
                element: "gravity",
                unlockPhase: 2,
                range: 13,
                preferredMinDist: 4,
                damageMult: 0.85,
                cooldownSec: 9.0,
                telegraphTicks: 10,
                desc: "Kéo toàn bộ đối thủ trong 13 ô thẳng vào tầm đánh rồi gây choáng ngắn.",
                particle: "naruto:genjutsu_mist",
                sound: "mob.endermen.portal"
            },
            {
                id: "pain_chibaku_tensei",
                name: "Địa Bạo Thiên Tinh",
                element: "gravity",
                unlockPhase: 3,
                range: 14,
                preferredMinDist: 0,
                damageMult: 1.45,
                cooldownSec: 13.0,
                telegraphTicks: 22,
                desc: "Cảnh báo 1.1s rồi hút tụ và giáng sóng chấn động cực đại bán kính 11 ô.",
                particle: "naruto:shockwave_ring",
                sound: "random.explode"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Khởi Đầu Lục Đạo",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Thần La Thiên Chinh",
                skillDesc: "Đẩy lùi kẻ địch bán kính 8 ô kèm sóng xung kích.",
                particle: "naruto:shockwave_ring",
                sound: "mob.wither.shoot"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Vạn Tượng Thiên Dẫn",
                hpRange: "65% – 33%",
                damageMult: 1.25,
                speedBoost: 0.04,
                skillName: "Vạn Tượng Thiên Dẫn",
                skillDesc: "Hút toàn bộ mục tiêu trong 13 ô vào tâm rồi đánh choáng.",
                particle: "naruto:genjutsu_mist",
                sound: "mob.endermen.portal"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Địa Bạo Thiên Tinh",
                hpRange: "32% – 0%",
                damageMult: 1.5,
                speedBoost: 0.06,
                skillName: "Địa Bạo Thiên Tinh",
                skillDesc: "Tụ lực 1.1s rồi giáng sóng trọng lực cực đại bán kính 11 ô.",
                particle: "naruto:shockwave_ring",
                sound: "random.explode"
            }
        ]
    },
    {
        id: "konan",
        entityId: "naruto:akatsuki_konan",
        name: "Konan",
        displayName: "§b[Akatsuki] §fKonan",
        title: "Thiên Sứ Giấy",
        ringItem: "naruto:ring_byaku",
        ringLabel: "Nhẫn Bạch (白)",
        soulId: "edo_nagato",
        maxHp: 380,
        baseDamage: 9,
        speed: 0.30,
        scale: 1.0,
        xpReward: 320,
        ryoReward: 420,
        accentHex: "#60A5FA",
        spawnEgg: { base: "#1E293B", overlay: "#93C5FD" },
        rareDrop: { itemId: "naruto:paper_bomb", chance: 1.0, label: "Bùa Nổ ×6" },
        jutsus: [
            {
                id: "konan_shikigami_dance",
                name: "Thức Chỉ Chi Vũ",
                element: "paper",
                unlockPhase: 1,
                range: 11,
                preferredMinDist: 0,
                damageMult: 0.85,
                cooldownSec: 6.5,
                telegraphTicks: 0,
                desc: "Phóng cung phi tiêu giấy cắt ngang mục tiêu phía trước.",
                particle: "naruto:wind_slash",
                sound: "random.bow"
            },
            {
                id: "konan_paper_storm",
                name: "Thiên Sứ Dực Bão",
                element: "paper",
                unlockPhase: 2,
                range: 12,
                preferredMinDist: 2,
                damageMult: 1.0,
                cooldownSec: 9.0,
                telegraphTicks: 10,
                desc: "Bão lá giấy xoay quanh làm chậm & giảm tầm nhìn đối thủ 3s.",
                particle: "naruto:wind_slash",
                sound: "mob.enderdragon.flap"
            },
            {
                id: "konan_paper_person_of_god",
                name: "Thần Chi Chỉ Giả",
                element: "paper",
                unlockPhase: 3,
                range: 14,
                preferredMinDist: 0,
                damageMult: 1.25,
                cooldownSec: 12.5,
                telegraphTicks: 18,
                desc: "Gài 3 bùa nổ giấy liên hoàn dưới chân mục tiêu (không phá block).",
                particle: "naruto:fire_orb",
                sound: "random.fuse"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Bão Phi Tiêu Giấy",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Thức Chỉ Chi Vũ",
                skillDesc: "Phóng xoáy lá giấy cắt quanh mục tiêu.",
                particle: "naruto:wind_slash",
                sound: "random.bow"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Đôi Cánh Thiên Sứ",
                hpRange: "65% – 33%",
                damageMult: 1.2,
                speedBoost: 0.06,
                skillName: "Thiên Sứ Dực Bão",
                skillDesc: "Tăng tốc độ & làm chậm đối thủ bằng bão giấy.",
                particle: "naruto:wind_slash",
                sound: "mob.enderdragon.flap"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Thần Chi Chỉ Giả",
                hpRange: "32% – 0%",
                damageMult: 1.45,
                speedBoost: 0.07,
                skillName: "Thần Chi Chỉ Giả",
                skillDesc: "Đặt 3 bùa nổ chậm liên hoàn dưới chân mục tiêu.",
                particle: "naruto:fire_orb",
                sound: "random.fuse"
            }
        ]
    },
    {
        id: "itachi",
        entityId: "naruto:akatsuki_itachi",
        name: "Itachi Uchiha",
        displayName: "§c[Akatsuki] §4Itachi Uchiha",
        title: "Mangekyo Thiên Tài",
        ringItem: "naruto:ring_shu",
        ringLabel: "Nhẫn Chu (朱)",
        soulId: "edo_itachi",
        maxHp: 480,
        baseDamage: 11,
        speed: 0.30,
        scale: 1.02,
        xpReward: 400,
        ryoReward: 520,
        accentHex: "#DC2626",
        spawnEgg: { base: "#111827", overlay: "#DC2626" },
        rareDrop: { itemId: "naruto:blood_eye_essence", chance: 0.30, label: "Huyết Nhãn Chi Tinh" },
        jutsus: [
            {
                id: "itachi_fireball",
                name: "Hỏa Độn: Hào Hỏa Cầu",
                element: "fire",
                unlockPhase: 1,
                range: 12,
                preferredMinDist: 0,
                damageMult: 0.9,
                cooldownSec: 7.0,
                telegraphTicks: 0,
                desc: "Vòng cầu lửa thiêu đốt mục tiêu trong 4s.",
                particle: "naruto:fire_orb",
                sound: "mob.blaze.shoot"
            },
            {
                id: "itachi_amaterasu_tsukuyomi",
                name: "Nguyệt Độc & Thiên Chiếu",
                element: "yin",
                unlockPhase: 2,
                range: 13,
                preferredMinDist: 2,
                damageMult: 1.1,
                cooldownSec: 9.5,
                telegraphTicks: 14,
                desc: "Mù lòa Tsukuyomi 3s kèm cột Hắc Hỏa Amaterasu bám mục tiêu.",
                particle: "naruto:amaterasu_flame",
                sound: "mob.ghast.fireball"
            },
            {
                id: "itachi_yasaka_magatama",
                name: "Susanoo: Bát Xích Quỳnh Câu Ngọc",
                element: "fire",
                unlockPhase: 3,
                range: 14,
                preferredMinDist: 0,
                damageMult: 1.4,
                cooldownSec: 12.5,
                telegraphTicks: 20,
                desc: "Dựng Susanoo Huyết Hồng (Kháng đòn II) & phóng 3 đợt lửa đen.",
                particle: "naruto:susanoo_aura",
                sound: "mob.enderdragon.growl"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Ảo Ảnh Quạ Đen",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Hỏa Độn: Hào Hỏa Cầu",
                skillDesc: "Bắn vòng lửa thiêu cháy kẻ địch trong 4s.",
                particle: "naruto:fire_orb",
                sound: "mob.blaze.shoot"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Nguyệt Độc & Thiên Chiếu",
                hpRange: "65% – 33%",
                damageMult: 1.25,
                speedBoost: 0.04,
                skillName: "Nguyệt Độc & Thiên Chiếu",
                skillDesc: "Hắc hỏa bám mục tiêu kèm mù lòa 3s.",
                particle: "naruto:amaterasu_flame",
                sound: "mob.ghast.fireball"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Susanoo Huyết Hồng",
                hpRange: "32% – 0%",
                damageMult: 1.5,
                speedBoost: 0.05,
                skillName: "Bát Xích Quỳnh Câu Ngọc",
                skillDesc: "Bật kháng sát thương mạnh & phóng vòng lửa đen liên hoàn.",
                particle: "naruto:susanoo_aura",
                sound: "mob.enderdragon.growl"
            }
        ]
    },
    {
        id: "kisame",
        entityId: "naruto:akatsuki_kisame",
        name: "Kisame Hoshigaki",
        displayName: "§3[Akatsuki] §bKisame Hoshigaki",
        title: "Quái Vật Không Đuôi",
        ringItem: "naruto:ring_nan",
        ringLabel: "Nhẫn Nam (南)",
        soulId: "edo_kisame",
        maxHp: 460,
        baseDamage: 12,
        speed: 0.27,
        scale: 1.12,
        xpReward: 360,
        ryoReward: 480,
        accentHex: "#38BDF8",
        spawnEgg: { base: "#1E3A5F", overlay: "#38BDF8" },
        rareDrop: { itemId: "naruto:samehada", chance: 0.22, label: "Đại Đao Samehada" },
        jutsus: [
            {
                id: "kisame_water_shark",
                name: "Thủy Độn: Thủy Giao Đạn",
                element: "water",
                unlockPhase: 1,
                range: 10,
                preferredMinDist: 0,
                damageMult: 0.9,
                cooldownSec: 7.0,
                telegraphTicks: 0,
                desc: "Chém sóng cá mập & Samehada rút 20 Chakra mục tiêu.",
                particle: "naruto:water_surge",
                sound: "item.trident.riptide_1"
            },
            {
                id: "kisame_water_prison",
                name: "Thủy Lao Thuật",
                element: "water",
                unlockPhase: 2,
                range: 9,
                preferredMinDist: 0,
                damageMult: 0.85,
                cooldownSec: 9.5,
                telegraphTicks: 10,
                desc: "Khóa chậm nặng đối thủ 4s & hút 25 Chakra liên tục.",
                particle: "naruto:water_surge",
                sound: "random.splash"
            },
            {
                id: "kisame_great_shark_wave",
                name: "Đại Bạo Thủy Xung Ba",
                element: "water",
                unlockPhase: 3,
                range: 12,
                preferredMinDist: 0,
                damageMult: 1.35,
                cooldownSec: 12.0,
                telegraphTicks: 18,
                desc: "Sóng thần bán kính 10 ô đẩy văng & rút mạnh 40 Chakra.",
                particle: "naruto:water_surge",
                sound: "item.trident.riptide_3"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Trảm Kích Samehada",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Thủy Giao Đạn",
                skillDesc: "Rút 20 Chakra của người chơi & gây sát thương nước.",
                particle: "naruto:water_surge",
                sound: "item.trident.riptide_1"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Thủy Lao Thuật",
                hpRange: "65% – 33%",
                damageMult: 1.2,
                speedBoost: 0.03,
                skillName: "Thủy Lao Thuật",
                skillDesc: "Làm chậm nặng & rút 25 Chakra liên tục.",
                particle: "naruto:water_surge",
                sound: "random.splash"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Đại Bạo Thủy Xung Ba",
                hpRange: "32% – 0%",
                damageMult: 1.45,
                speedBoost: 0.05,
                skillName: "Đại Bạo Thủy Xung Ba",
                skillDesc: "Sóng nước bán kính 10 ô đẩy lùi & rút 40 Chakra.",
                particle: "naruto:water_surge",
                sound: "item.trident.riptide_3"
            }
        ]
    },
    {
        id: "deidara",
        entityId: "naruto:akatsuki_deidara",
        name: "Deidara",
        displayName: "§e[Akatsuki] §6Deidara",
        title: "Nghệ Thuật Là Vụ Nổ",
        ringItem: "naruto:ring_sei",
        ringLabel: "Nhẫn Thanh (青)",
        soulId: "edo_deidara",
        maxHp: 360,
        baseDamage: 10,
        speed: 0.30,
        scale: 1.0,
        xpReward: 320,
        ryoReward: 430,
        accentHex: "#FACC15",
        spawnEgg: { base: "#1F2937", overlay: "#FACC15" },
        rareDrop: { itemId: "naruto:paper_bomb", chance: 1.0, label: "Bùa Nổ ×8" },
        jutsus: [
            {
                id: "deidara_c1_spider",
                name: "C1: Nhện Đất Sét",
                element: "earth",
                unlockPhase: 1,
                range: 13,
                preferredMinDist: 2,
                damageMult: 0.9,
                cooldownSec: 6.5,
                telegraphTicks: 10,
                desc: "Thả nhện đất sét kích nổ nhanh dưới chân mục tiêu.",
                particle: "naruto:fire_orb",
                sound: "random.fuse"
            },
            {
                id: "deidara_c2_dragon",
                name: "C2: Rồng Đất Sét",
                element: "earth",
                unlockPhase: 2,
                range: 14,
                preferredMinDist: 3,
                damageMult: 1.15,
                cooldownSec: 9.0,
                telegraphTicks: 14,
                desc: "Kích nổ kép bán kính 5 ô liên tiếp gây choáng nhẹ.",
                particle: "naruto:shockwave_ring",
                sound: "random.explode"
            },
            {
                id: "deidara_c4_karura",
                name: "C4: Karura — Katsu!",
                element: "earth",
                unlockPhase: 3,
                range: 15,
                preferredMinDist: 0,
                damageMult: 1.5,
                cooldownSec: 13.0,
                telegraphTicks: 24,
                desc: "Báo hiệu 1.2s rồi kích nổ đại quy mô kèm mây độc & chóng mặt.",
                particle: "naruto:fire_orb",
                sound: "mob.wither.break_block"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Bom Đất Sét C1",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "C1: Nhện Đất Sét",
                skillDesc: "Kích nổ nhỏ quanh mục tiêu gần nhất.",
                particle: "naruto:fire_orb",
                sound: "random.fuse"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Rồng Đất Sét C2",
                hpRange: "65% – 33%",
                damageMult: 1.25,
                speedBoost: 0.04,
                skillName: "C2: Rồng Đất Sét",
                skillDesc: "Nổ kép bán kính 5 ô gây choáng nhẹ.",
                particle: "naruto:shockwave_ring",
                sound: "random.explode"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — C4 Karura",
                hpRange: "32% – 0%",
                damageMult: 1.5,
                speedBoost: 0.05,
                skillName: "C4: Karura — Katsu!",
                skillDesc: "Vụ nổ lớn không phá block kèm mây độc.",
                particle: "naruto:fire_orb",
                sound: "mob.wither.break_block"
            }
        ]
    },
    {
        id: "sasori",
        entityId: "naruto:akatsuki_sasori",
        name: "Sasori (Xích Sa)",
        displayName: "§5[Akatsuki] §cSasori",
        title: "Bậc Thầy Rối Đỏ",
        ringItem: "naruto:ring_gyoku",
        ringLabel: "Nhẫn Ngọc (玉)",
        soulId: "edo_sasori",
        maxHp: 400,
        baseDamage: 10,
        speed: 0.27,
        scale: 1.0,
        xpReward: 340,
        ryoReward: 460,
        accentHex: "#E11D48",
        spawnEgg: { base: "#27272A", overlay: "#E11D48" },
        rareDrop: { itemId: "naruto:sasori_poison_flask", chance: 0.75, label: "Bình Độc Cổ (Sasori)" },
        jutsus: [
            {
                id: "sasori_poison_senbon",
                name: "Kim Độc Senbon",
                element: "poison",
                unlockPhase: 1,
                range: 12,
                preferredMinDist: 0,
                damageMult: 0.85,
                cooldownSec: 6.5,
                telegraphTicks: 0,
                desc: "Bắn loạt kim độc gây Poison 4s lên mục tiêu.",
                particle: "naruto:genjutsu_mist",
                sound: "random.bow"
            },
            {
                id: "sasori_iron_sand_drizzle",
                name: "Thiết Sa: Thời Vũ",
                element: "earth",
                unlockPhase: 2,
                range: 12,
                preferredMinDist: 2,
                damageMult: 1.05,
                cooldownSec: 9.0,
                telegraphTicks: 12,
                desc: "Mưa cát sắt độc gây Slowness + Weakness + Poison.",
                particle: "naruto:earth_dust",
                sound: "mob.spider.step"
            },
            {
                id: "sasori_hundred_puppets",
                name: "Xích Bí Kỹ: Bách Cơ",
                element: "poison",
                unlockPhase: 3,
                range: 13,
                preferredMinDist: 0,
                damageMult: 1.35,
                cooldownSec: 12.0,
                telegraphTicks: 18,
                desc: "Kịch độc cấp II bùng nổ diện rộng kèm tốc độ tấn công tăng cao.",
                particle: "naruto:genjutsu_mist",
                sound: "mob.wither.shoot"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Khôi Lỗi Hiruko",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Kim Độc Senbon",
                skillDesc: "Gây hiệu ứng Độc (Poison) 4 giây.",
                particle: "naruto:genjutsu_mist",
                sound: "random.bow"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Thiết Sa Tam Đại",
                hpRange: "65% – 33%",
                damageMult: 1.25,
                speedBoost: 0.03,
                skillName: "Thiết Sa: Thời Vũ",
                skillDesc: "Rải sương độc làm chậm & suy yếu địch.",
                particle: "naruto:earth_dust",
                sound: "mob.spider.step"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Xích Bí Kỹ: Bách Cơ",
                hpRange: "32% – 0%",
                damageMult: 1.45,
                speedBoost: 0.05,
                skillName: "Xích Bí Kỹ: Bách Cơ",
                skillDesc: "Gây độc nặng cấp II & liên kích rối đỏ.",
                particle: "naruto:genjutsu_mist",
                sound: "mob.wither.shoot"
            }
        ]
    },
    {
        id: "hidan",
        entityId: "naruto:akatsuki_hidan",
        name: "Hidan",
        displayName: "§4[Akatsuki] §7Hidan",
        title: "Tín Đồ Bất Tử Jashin",
        ringItem: "naruto:ring_san",
        ringLabel: "Nhẫn Tam (三)",
        soulId: "edo_hidan",
        maxHp: 420,
        baseDamage: 12,
        speed: 0.30,
        scale: 1.04,
        xpReward: 340,
        ryoReward: 450,
        accentHex: "#EF4444",
        spawnEgg: { base: "#18181B", overlay: "#E2E8F0" },
        rareDrop: { itemId: "naruto:hidan_scythe", chance: 0.22, label: "Lưỡi Hái 3 Lưỡi" },
        jutsus: [
            {
                id: "hidan_scythe_sweep",
                name: "Lưỡi Hái Huyết Trảm",
                element: "ritual",
                unlockPhase: 1,
                range: 7,
                preferredMinDist: 0,
                damageMult: 0.95,
                cooldownSec: 6.5,
                telegraphTicks: 0,
                desc: "Chém cung rộng bằng lưỡi hái 3 lưỡi gây sát thương cận chiến cao.",
                particle: "naruto:slash_arc",
                sound: "random.anvil_land"
            },
            {
                id: "hidan_jashin_curse",
                name: "Tà Thần Huyết Ấn",
                element: "ritual",
                unlockPhase: 2,
                range: 9,
                preferredMinDist: 0,
                damageMult: 0.9,
                cooldownSec: 9.5,
                telegraphTicks: 12,
                desc: "Vẽ vòng nguyền rủa Jashin gây Wither 4s & phản 25% sát thương.",
                particle: "naruto:amaterasu_flame",
                sound: "mob.witch.celebrate"
            },
            {
                id: "hidan_death_possess",
                name: "Tử Ty Bộc Huyết",
                element: "ritual",
                unlockPhase: 3,
                range: 8,
                preferredMinDist: 0,
                damageMult: 1.35,
                cooldownSec: 11.5,
                telegraphTicks: 16,
                desc: "Bộc phát cuồng bạo với 2 nhát trảm liên tiếp & Wither II.",
                particle: "naruto:gates_steam",
                sound: "mob.wither.spawn"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Huyết Trảm Lưỡi Hái",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Lưỡi Hái Huyết Trảm",
                skillDesc: "Chém cung rộng gây chảy máu nhẹ.",
                particle: "naruto:slash_arc",
                sound: "random.anvil_land"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Huyết Ấn Jashin",
                hpRange: "65% – 33%",
                damageMult: 1.25,
                speedBoost: 0.04,
                skillName: "Tà Thần Huyết Ấn",
                skillDesc: "Phản 25% sát thương & gây Wither ngắn hạn.",
                particle: "naruto:amaterasu_flame",
                sound: "mob.witch.celebrate"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Cuồng Bạo Bất Tử",
                hpRange: "32% – 0%",
                damageMult: 1.5,
                speedBoost: 0.06,
                skillName: "Tử Ty Bộc Huyết",
                skillDesc: "Tự hồi +24 HP 1 lần & tung song trảm cuồng bạo.",
                particle: "naruto:gates_steam",
                sound: "mob.wither.spawn"
            }
        ]
    },
    {
        id: "kakuzu",
        entityId: "naruto:akatsuki_kakuzu",
        name: "Kakuzu",
        displayName: "§2[Akatsuki] §aKakuzu",
        title: "Ngũ Tâm Bất Diệt",
        ringItem: "naruto:ring_hoku",
        ringLabel: "Nhẫn Bắc (北)",
        soulId: "edo_kakuzu",
        maxHp: 490,
        baseDamage: 12,
        speed: 0.27,
        scale: 1.08,
        xpReward: 380,
        ryoReward: 620,
        accentHex: "#10B981",
        spawnEgg: { base: "#14532D", overlay: "#10B981" },
        rareDrop: { itemId: "naruto:ryo_coin_100", chance: 1.0, label: "Đồng 100 Ryo ×3" },
        jutsus: [
            {
                id: "kakuzu_iron_skin",
                name: "Thổ Độn: Thiết Bì",
                element: "earth",
                unlockPhase: 1,
                range: 7,
                preferredMinDist: 0,
                damageMult: 0.85,
                cooldownSec: 7.5,
                telegraphTicks: 0,
                desc: "Hóa cứng da sắt (Resistance I 3s) & hất văng đối thủ.",
                particle: "naruto:earth_dust",
                sound: "random.anvil_use"
            },
            {
                id: "kakuzu_false_darkness",
                name: "Lôi & Hỏa Hợp Kích",
                element: "lightning",
                unlockPhase: 2,
                range: 12,
                preferredMinDist: 0,
                damageMult: 1.15,
                cooldownSec: 9.5,
                telegraphTicks: 14,
                desc: "Mặt nạ Lôi/Hỏa phóng sóng sét kết hợp lửa thiêu 4s.",
                particle: "naruto:lightning_bolt",
                sound: "ambient.weather.thunder"
            },
            {
                id: "kakuzu_five_hearts_fury",
                name: "Ngũ Tâm Cuồng Bạo",
                element: "fire",
                unlockPhase: 3,
                range: 13,
                preferredMinDist: 0,
                damageMult: 1.45,
                cooldownSec: 13.0,
                telegraphTicks: 22,
                desc: "Hợp nhất 4 mặt nạ Phong-Hỏa-Lôi-Thủy gây sát thương & đẩy lùi diện rộng.",
                particle: "naruto:fire_orb",
                sound: "random.explode"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Địa Oán Ngu",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Thổ Độn: Thiết Bì",
                skillDesc: "Giảm sát thương nhận & đánh hất văng.",
                particle: "naruto:earth_dust",
                sound: "random.anvil_use"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Tứ Nguyên Tố Cuồng Loạn",
                hpRange: "65% – 33%",
                damageMult: 1.25,
                speedBoost: 0.03,
                skillName: "Lôi & Hỏa Hợp Kích",
                skillDesc: "Phóng đồng thời sóng Lôi & Hỏa quanh thân.",
                particle: "naruto:lightning_bolt",
                sound: "ambient.weather.thunder"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Hợp Nhất Ngũ Tâm",
                hpRange: "32% – 0%",
                damageMult: 1.5,
                speedBoost: 0.05,
                skillName: "Ngũ Tâm Cuồng Bạo",
                skillDesc: "Tự tái sinh tim cuối (+30 HP 1 lần) & nổ 4 nguyên tố.",
                particle: "naruto:fire_orb",
                sound: "random.explode"
            }
        ]
    },
    {
        id: "zetsu",
        entityId: "naruto:akatsuki_zetsu",
        name: "Zetsu (Hắc & Bạch)",
        displayName: "§8[Akatsuki] §aZetsu",
        title: "Gián Điệp Hai Mặt",
        ringItem: "naruto:ring_gen",
        ringLabel: "Nhẫn Huyền (玄)",
        soulId: "edo_zetsu",
        maxHp: 340,
        baseDamage: 9,
        speed: 0.29,
        scale: 1.04,
        xpReward: 300,
        ryoReward: 400,
        accentHex: "#22C55E",
        spawnEgg: { base: "#111827", overlay: "#22C55E" },
        rareDrop: { itemId: "naruto:dna_sample", chance: 1.0, label: "Mẫu Gen Linh Hồn ×2" },
        jutsus: [
            {
                id: "zetsu_spore_trap",
                name: "Bào Tử Trói Chân",
                element: "wood",
                unlockPhase: 1,
                range: 10,
                preferredMinDist: 0,
                damageMult: 0.8,
                cooldownSec: 7.0,
                telegraphTicks: 0,
                desc: "Tung bào tử trói chậm & gây độc nhẹ 3s.",
                particle: "naruto:wood_leaf",
                sound: "random.pop"
            },
            {
                id: "zetsu_spore_army",
                name: "Phân Bào Viện Binh",
                element: "wood",
                unlockPhase: 2,
                range: 14,
                preferredMinDist: 0,
                damageMult: 0.9,
                cooldownSec: 12.0,
                telegraphTicks: 10,
                desc: "Triệu hồi thêm 2 White Zetsu đánh chặn mục tiêu.",
                particle: "naruto:wood_leaf",
                sound: "mob.zombie.say"
            },
            {
                id: "zetsu_parasite_burst",
                name: "Hắc Đột Ký Sinh",
                element: "wood",
                unlockPhase: 3,
                range: 13,
                preferredMinDist: 0,
                damageMult: 1.25,
                cooldownSec: 13.5,
                telegraphTicks: 18,
                desc: "Hút 25 Chakra & gọi 1 White Zetsu Tinh Anh chi viện.",
                particle: "naruto:genjutsu_mist",
                sound: "mob.wither.ambient"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Bào Tử Do Thám",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Bào Tử Trói Chân",
                skillDesc: "Làm chậm mục tiêu & tung lá ngụy trang.",
                particle: "naruto:wood_leaf",
                sound: "random.pop"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Gọi Quân White Zetsu",
                hpRange: "65% – 33%",
                damageMult: 1.2,
                speedBoost: 0.04,
                skillName: "Phân Bào Viện Binh",
                skillDesc: "Triệu hồi 2 White Zetsu hỗ trợ chiến đấu.",
                particle: "naruto:wood_leaf",
                sound: "mob.zombie.say"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Hắc Zetsu Bộc Phát",
                hpRange: "32% – 0%",
                damageMult: 1.4,
                speedBoost: 0.05,
                skillName: "Hắc Đột Ký Sinh",
                skillDesc: "Gọi 1 White Zetsu Tinh Anh & hút 25 Chakra.",
                particle: "naruto:genjutsu_mist",
                sound: "mob.wither.ambient"
            }
        ]
    },
    {
        id: "obito",
        entityId: "naruto:akatsuki_obito",
        name: "Obito Uchiha (Tobi)",
        displayName: "§6[Akatsuki] §4Obito (Mặt Nạ)",
        title: "Bóng Ma Mặt Nạ Cam",
        ringItem: "naruto:ring_ku",
        ringLabel: "Nhẫn Không (空)",
        soulId: "edo_madara",
        maxHp: 500,
        baseDamage: 12,
        speed: 0.31,
        scale: 1.04,
        xpReward: 430,
        ryoReward: 580,
        accentHex: "#F97352",
        spawnEgg: { base: "#18181B", overlay: "#FB923C" },
        rareDrop: { itemId: "naruto:obito_mask", chance: 0.25, label: "Mặt Nạ Hư Hóa" },
        jutsus: [
            {
                id: "obito_kamui_phase",
                name: "Dịch Chuyển Kamui",
                element: "space",
                unlockPhase: 1,
                range: 14,
                preferredMinDist: 0,
                damageMult: 0.9,
                cooldownSec: 7.5,
                telegraphTicks: 0,
                desc: "Hư vô 1.2s (miễn sát thương) rồi xuất hiện ngay sau lưng mục tiêu.",
                particle: "naruto:genjutsu_mist",
                sound: "mob.endermen.portal"
            },
            {
                id: "obito_blast_wave_dance",
                name: "Hỏa Độn: Bộc Phong Loạn Vũ",
                element: "fire",
                unlockPhase: 2,
                range: 12,
                preferredMinDist: 0,
                damageMult: 1.15,
                cooldownSec: 9.5,
                telegraphTicks: 14,
                desc: "Quét vòng xoáy lửa rực bán kính 7 ô thiêu cháy đối thủ 4s.",
                particle: "naruto:fire_orb",
                sound: "mob.blaze.shoot"
            },
            {
                id: "obito_void_suppression",
                name: "Hư Không Trấn Áp",
                element: "space",
                unlockPhase: 3,
                range: 15,
                preferredMinDist: 0,
                damageMult: 1.45,
                cooldownSec: 12.5,
                telegraphTicks: 20,
                desc: "Kamui áp sát bất ngờ + sóng xung kích hút 30 Chakra.",
                particle: "naruto:amaterasu_flame",
                sound: "mob.wither.spawn"
            }
        ],
        phases: [
            {
                phase: 1,
                label: "Giai đoạn 1 — Hư Vô Kamui",
                hpRange: "100% – 66%",
                damageMult: 1.0,
                speedBoost: 0,
                skillName: "Dịch Chuyển Kamui",
                skillDesc: "Lẩn vào không gian & xuất hiện sau lưng mục tiêu.",
                particle: "naruto:genjutsu_mist",
                sound: "mob.endermen.portal"
            },
            {
                phase: 2,
                label: "Giai đoạn 2 — Hỏa Độn Bộc Phong",
                hpRange: "65% – 33%",
                damageMult: 1.25,
                speedBoost: 0.04,
                skillName: "Bộc Phong Loạn Vũ",
                skillDesc: "Quét vòng xoáy lửa rực bán kính 7 ô.",
                particle: "naruto:fire_orb",
                sound: "mob.blaze.shoot"
            },
            {
                phase: 3,
                label: "Giai đoạn 3 — Thức Tỉnh Hắc Nhãn",
                hpRange: "32% – 0%",
                damageMult: 1.55,
                speedBoost: 0.06,
                skillName: "Hư Không Trấn Áp",
                skillDesc: "Liên hoàn Kamui + sóng xung kích & rút 30 Chakra.",
                particle: "naruto:amaterasu_flame",
                sound: "mob.wither.spawn"
            }
        ]
    }
];

export const AKATSUKI_BY_ID = Object.fromEntries(
    AKATSUKI_BOSSES.map((b) => [b.id, b])
);

export const AKATSUKI_BY_ENTITY = Object.fromEntries(
    AKATSUKI_BOSSES.map((b) => [b.entityId, b])
);

export function resolveAkatsukiPhase(hpRatio) {
    if (hpRatio <= AKATSUKI_PHASE_THRESHOLDS.PHASE_3) return 3;
    if (hpRatio <= AKATSUKI_PHASE_THRESHOLDS.PHASE_2) return 2;
    return 1;
}

/**
 * Bộ chọn Nhẫn Thuật thông minh cho Boss Akatsuki (ưu tiên chiêu đã mở theo Phase, khoảng cách & hồi chiêu).
 */
export function selectBossJutsu(bossDef, phase, distance = 5, lastJutsuId = "", nowTick = 0, cooldownMap = {}) {
    const list = Array.isArray(bossDef?.jutsus) ? bossDef.jutsus : [];
    if (list.length === 0) return null;

    const unlocked = list.filter((j) => j.unlockPhase <= phase);
    const pool = unlocked.length > 0 ? unlocked : [list[0]];

    const ready = pool.filter((j) => (cooldownMap[j.id] ?? 0) <= nowTick);
    const candidates = ready.length > 0 ? ready : pool;

    // Score candidates by range fit, phase recency, and variety (avoid repeating lastJutsuId)
    let best = candidates[0];
    let bestScore = -999;
    for (const j of candidates) {
        let score = 0;
        if (distance <= j.range) score += 3;
        if (distance >= (j.preferredMinDist ?? 0)) score += 2;
        score += j.unlockPhase * 0.8;
        if (j.id !== lastJutsuId) score += 2.5;
        if (score > bestScore) {
            bestScore = score;
            best = j;
        }
    }
    return best;
}
