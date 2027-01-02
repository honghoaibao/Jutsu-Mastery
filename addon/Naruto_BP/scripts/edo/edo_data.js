/**
 * Dữ liệu Uế Thổ Chuyển Sinh (Edo Tensei) — 12 mẫu linh hồn tướng
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0)
 */

export const EDO_MAX_ROSTER = 3;
export const EDO_RESERVED_CHAKRA_RATIO = 0.15; // Khóa 15% Max Chakra khi duy trì
export const EDO_REGEN_RATIO = 0.10;           // Tự hồi 10% HP mỗi 3s
export const EDO_REGEN_INTERVAL_TICKS = 60;    // 3s
export const EDO_HIBERNATE_TICKS = 300;        // Ngủ đông 15s khi tụt về 0 HP
export const EDO_BACKFIRE_DELAY_TICKS = 600;   // Kiểm tra phản chủ sau 30s
export const EDO_BACKFIRE_CHANCE = 0.20;       // 20% nếu caster < Kage gọi tướng Kage/Huyền thoại
export const EDO_HOST_HP_RATIO = 0.30;         // Vật chứa phải < 30% HP
export const EDO_HOST_SEARCH_RADIUS = 5;

export const EDO_VALID_HOSTS = new Set([
    "naruto:white_zetsu",
    "minecraft:zombie",
    "minecraft:skeleton"
]);

export const EDO_SOULS = {
    edo_itachi: {
        id: "edo_itachi",
        name: "Edo Itachi",
        tier: "kage",
        sourceGroup: "Akatsuki",
        maxHp: 140,
        attackDmg: 10,
        element: "fire",
        special: "Hỏa Cầu & Ảo Thuật lửa đen"
    },
    edo_deidara: {
        id: "edo_deidara",
        name: "Edo Deidara",
        tier: "jonin",
        sourceGroup: "Akatsuki",
        maxHp: 110,
        attackDmg: 9,
        element: "earth",
        special: "Đất Sét Nổ C2"
    },
    edo_sasori: {
        id: "edo_sasori",
        name: "Edo Sasori",
        tier: "jonin",
        sourceGroup: "Akatsuki",
        maxHp: 115,
        attackDmg: 8,
        element: "wind",
        special: "Độc Tố Rối"
    },
    edo_kakuzu: {
        id: "edo_kakuzu",
        name: "Edo Kakuzu",
        tier: "jonin",
        sourceGroup: "Akatsuki",
        maxHp: 135,
        attackDmg: 9,
        element: "lightning",
        special: "Đa Nguyên Tố Địa Oán Ngu"
    },
    edo_nagato: {
        id: "edo_nagato",
        name: "Edo Nagato",
        tier: "kage",
        sourceGroup: "Akatsuki",
        maxHp: 160,
        attackDmg: 12,
        element: "none",
        special: "Thần La Thiên Chinh"
    },
    edo_kisame: {
        id: "edo_kisame",
        name: "Edo Kisame",
        tier: "jonin",
        sourceGroup: "Akatsuki",
        maxHp: 145,
        attackDmg: 10,
        element: "water",
        special: "Thủy Lao & Hút Chakra"
    },
    edo_hidan: {
        id: "edo_hidan",
        name: "Edo Hidan",
        tier: "jonin",
        sourceGroup: "Akatsuki",
        maxHp: 130,
        attackDmg: 9,
        element: "none",
        special: "Lưỡi Hái Cuồng Bạo"
    },
    edo_zetsu: {
        id: "edo_zetsu",
        name: "Edo Zetsu",
        tier: "chunin",
        sourceGroup: "Akatsuki",
        maxHp: 95,
        attackDmg: 7,
        element: "earth",
        special: "Bào Tử Trói Chân"
    },
    edo_minato: {
        id: "edo_minato",
        name: "Edo Minato",
        tier: "legend",
        sourceGroup: "Huyền Thoại",
        maxHp: 155,
        attackDmg: 12,
        element: "wind",
        special: "Phi Lôi Thần & Rasengan"
    },
    edo_tobirama: {
        id: "edo_tobirama",
        name: "Edo Tobirama",
        tier: "legend",
        sourceGroup: "Huyền Thoại",
        maxHp: 155,
        attackDmg: 11,
        element: "water",
        special: "Thủy Long Đạn"
    },
    edo_hashirama: {
        id: "edo_hashirama",
        name: "Edo Hashirama",
        tier: "legend",
        sourceGroup: "Huyền Thoại",
        maxHp: 185,
        attackDmg: 13,
        element: "earth",
        special: "Mộc Độn Trói & Hồi Máu"
    },
    edo_madara: {
        id: "edo_madara",
        name: "Edo Madara",
        tier: "legend",
        sourceGroup: "Huyền Thoại",
        maxHp: 195,
        attackDmg: 14,
        element: "fire",
        special: "Hào Hỏa Diệt Khước"
    }
};

export const EDO_SOUL_LIST = Object.values(EDO_SOULS);

export function getEdoSoulDef(soulId) {
    const key = String(soulId ?? "").trim().toLowerCase();
    return EDO_SOULS[key] ?? null;
}

export function mapEntityToEdoSoulId(entityTypeId, nameTag = "") {
    const hay = `${entityTypeId} ${nameTag}`.toLowerCase();
    const mappings = [
        ["itachi", "edo_itachi"],
        ["deidara", "edo_deidara"],
        ["sasori", "edo_sasori"],
        ["kakuzu", "edo_kakuzu"],
        ["nagato", "edo_nagato"],
        ["pain", "edo_nagato"],
        ["kisame", "edo_kisame"],
        ["hidan", "edo_hidan"],
        ["zetsu", "edo_zetsu"],
        ["konan", "edo_nagato"],
        ["obito", "edo_madara"],
        ["tobi", "edo_madara"],
        ["minato", "edo_minato"],
        ["tobirama", "edo_tobirama"],
        ["hashirama", "edo_hashirama"],
        ["madara", "edo_madara"],
        ["wither", "edo_madara"],
        ["ender_dragon", "edo_hashirama"],
        ["warden", "edo_nagato"]
    ];
    for (const [token, soulId] of mappings) {
        if (hay.includes(token)) {
            return soulId;
        }
    }
    return null;
}

export function isHighTierEdoSoul(soulDef) {
    return Boolean(soulDef && (soulDef.tier === "kage" || soulDef.tier === "legend"));
}
