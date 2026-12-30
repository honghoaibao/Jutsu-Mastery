/**
 * Dữ liệu Huyết Kế Giới Hạn, Đồng Thuật, Tiên Nhân Thuật & Bát Môn Độn Giáp
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0)
 */

export const SHARINGAN_STAGES = [
    {
        stage: 0,
        id: "none",
        name: "Chưa thức tỉnh",
        killsReq: 0,
        bossReq: 0,
        rankReq: 0,
        chakraPerSec: 0,
        cdReduction: 0,
        dodgeChance: 0,
        speedAmp: -1,
        strainPerSec: 0
    },
    {
        stage: 1,
        id: "sharingan_1",
        name: "Sharingan 1 Phẩy",
        killsReq: 10,
        bossReq: 0,
        rankReq: 1,
        chakraPerSec: 2,
        cdReduction: 0.10,
        dodgeChance: 0.10,
        speedAmp: 0,
        strainPerSec: 0
    },
    {
        stage: 2,
        id: "sharingan_2",
        name: "Sharingan 2 Phẩy",
        killsReq: 30,
        bossReq: 0,
        rankReq: 1,
        chakraPerSec: 2,
        cdReduction: 0.13,
        dodgeChance: 0.13,
        speedAmp: 0,
        strainPerSec: 0
    },
    {
        stage: 3,
        id: "sharingan_3",
        name: "Sharingan 3 Phẩy",
        killsReq: 80,
        bossReq: 0,
        rankReq: 2,
        chakraPerSec: 2,
        cdReduction: 0.16,
        dodgeChance: 0.16,
        speedAmp: 1,
        strainPerSec: 0
    },
    {
        stage: 4,
        id: "mangekyo_sharingan",
        name: "Mangekyo Sharingan",
        killsReq: 80,
        bossReq: 1,
        rankReq: 3,
        chakraPerSec: 2,
        cdReduction: 0.20,
        dodgeChance: 0.18,
        speedAmp: 1,
        strainPerSec: 0.8
    },
    {
        stage: 5,
        id: "eternal_mangekyo",
        name: "Vĩnh Cửu Mangekyo (EMS)",
        killsReq: 80,
        bossReq: 1,
        rankReq: 3,
        chakraPerSec: 2,
        cdReduction: 0.25,
        dodgeChance: 0.20,
        speedAmp: 1,
        strainPerSec: 0
    }
];

export const COMBINED_KEKKEI = {
    mokuton: {
        id: "mokuton",
        name: "Mộc Độn",
        elements: ["earth", "water"],
        desc: "Trói cây, giáp gỗ, hồi máu nhẹ theo thời gian và giảm cuồng nộ Vĩ Thú."
    },
    hyoton: {
        id: "hyoton",
        name: "Băng Độn",
        elements: ["wind", "water"],
        weatherBonus: { disaster: "blizzard", mult: 1.25 },
        desc: "Đóng băng mặt nước tạm thời, kim băng làm chậm mạnh (+25% dmg trong Bão tuyết)."
    },
    yoton: {
        id: "yoton",
        name: "Dung Độn",
        elements: ["fire", "earth"],
        weatherBonus: { disaster: "volcanic_eruption", mult: 1.30 },
        desc: "Cầu dung nham bỏng mạnh, khắc chế tái tạo Edo (+30% dmg khi Núi lửa phun trào)."
    }
};

export const SAGE_MODES = {
    sage_toad: {
        id: "sage_toad",
        name: "Tiên Nhân Thuật (Cóc)",
        durationTicks: 600,
        meditateTicks: 60,
        jutsuDmgMult: 1.40,
        radiusMult: 1.30,
        strengthAmp: 1,
        resistanceAmp: 0,
        regenAmp: 0,
        colorTag: "§6"
    },
    sage_snake: {
        id: "sage_snake",
        name: "Tiên Nhân Thuật (Rắn)",
        durationTicks: 600,
        meditateTicks: 60,
        jutsuDmgMult: 1.40,
        radiusMult: 1.30,
        strengthAmp: 1,
        resistanceAmp: 0,
        regenAmp: 0,
        colorTag: "§d"
    }
};

export const EIGHT_GATES = [
    { gate: 0, name: "Đã đóng", speedAmp: -1, strengthAmp: -1, jumpAmp: -1, hpDrainPerSec: 0, chakraPerSec: 0, dmgMult: 1.0 },
    { gate: 1, name: "Khai Môn (Cổng 1)", speedAmp: 0, strengthAmp: 0, jumpAmp: -1, hpDrainPerSec: 0, chakraPerSec: 1, dmgMult: 1.12 },
    { gate: 2, name: "Hưu Môn (Cổng 2)", speedAmp: 0, strengthAmp: 0, jumpAmp: 0, hpDrainPerSec: 0, chakraPerSec: 1, dmgMult: 1.20 },
    { gate: 3, name: "Sinh Môn (Cổng 3)", speedAmp: 1, strengthAmp: 1, jumpAmp: 0, hpDrainPerSec: 0.4, chakraPerSec: 2, dmgMult: 1.32 },
    { gate: 4, name: "Thương Môn (Cổng 4)", speedAmp: 1, strengthAmp: 1, jumpAmp: 1, hpDrainPerSec: 0.6, chakraPerSec: 2, dmgMult: 1.45 },
    { gate: 5, name: "Đỗ Môn (Cổng 5)", speedAmp: 2, strengthAmp: 1, jumpAmp: 1, hpDrainPerSec: 0.8, chakraPerSec: 3, dmgMult: 1.58 },
    { gate: 6, name: "Cảnh Môn (Cổng 6)", speedAmp: 2, strengthAmp: 2, jumpAmp: 1, hpDrainPerSec: 1.1, chakraPerSec: 4, dmgMult: 1.72 },
    { gate: 7, name: "Kinh Môn (Cổng 7)", speedAmp: 3, strengthAmp: 2, jumpAmp: 2, hpDrainPerSec: 1.5, chakraPerSec: 5, dmgMult: 1.90 },
    { gate: 8, name: "Tử Môn (Cổng 8)", speedAmp: 4, strengthAmp: 4, jumpAmp: 2, hpDrainPerSec: 2.0, chakraPerSec: 0, dmgMult: 2.50, durationTicks: 400 }
];

export const BYAKUGAN_SCAN_RADIUS = 24;
export const BYAKUGAN_SCAN_ORES = new Set([
    "minecraft:diamond_ore",
    "minecraft:deepslate_diamond_ore",
    "minecraft:ancient_debris",
    "minecraft:emerald_ore",
    "minecraft:gold_ore",
    "minecraft:deepslate_gold_ore",
    "naruto:chakra_ore",
    "naruto:deepslate_chakra_ore"
]);

export function getSharinganStageDef(stage) {
    const idx = Math.max(0, Math.min(SHARINGAN_STAGES.length - 1, Math.floor(Number(stage) || 0)));
    return SHARINGAN_STAGES[idx];
}

export function getEightGateDef(gate) {
    const idx = Math.max(0, Math.min(EIGHT_GATES.length - 1, Math.floor(Number(gate) || 0)));
    return EIGHT_GATES[idx];
}
