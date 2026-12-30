/**
 * Dữ liệu Susanoo 4 Cấp Độ & 4 Biến Thể Độc Quyền (Shisui / Itachi / Sasuke / Madara)
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0)
 */

export const SUSANOO_STAGES = [
    {
        stage: 0,
        name: "Tắt",
        minRank: 0,
        chakraPerSec: 0,
        baseHp: 0,
        dmgReduction: 0,
        blockProjectileUnder: 0,
        cleaveRange: 0,
        strainPerSec: 0,
        auraParticles: 0
    },
    {
        stage: 1,
        name: "Khung Xương (Ribcage)",
        minRank: 3, // Jonin+
        chakraPerSec: 4,
        baseHp: 120,
        dmgReduction: 0.40,
        blockProjectileUnder: 0,
        cleaveRange: 0,
        strainPerSec: 0.5,
        auraParticles: 6
    },
    {
        stage: 2,
        name: "Bán Thân (Armored)",
        minRank: 3, // Jonin+
        chakraPerSec: 7,
        baseHp: 220,
        dmgReduction: 0.60,
        blockProjectileUnder: 5,
        cleaveRange: 5,
        strainPerSec: 1.0,
        auraParticles: 10
    },
    {
        stage: 3,
        name: "Toàn Thân (Full Body)",
        minRank: 4, // ANBU+
        chakraPerSec: 10,
        baseHp: 360,
        dmgReduction: 0.68,
        blockProjectileUnder: 7,
        cleaveRange: 7,
        strainPerSec: 1.8,
        auraParticles: 14
    },
    {
        stage: 4,
        name: "Toàn Chân Thể (Perfect)",
        minRank: 5, // Kage
        chakraPerSec: 15,
        baseHp: 560,
        dmgReduction: 0.78,
        blockProjectileUnder: 10,
        cleaveRange: 14,
        strainPerSec: 2.5,
        auraParticles: 18
    }
];

export const SUSANOO_VARIANTS = {
    shisui: {
        id: "shisui",
        name: "Susanoo Lục Bảo (Shisui)",
        shortName: "Shisui",
        hexColor: "#1ED760",
        rgb: [0.12, 0.84, 0.38],
        colorCode: "§a",
        hpMultiplier: 0.85,
        costMultiplier: 0.95,
        speedAmp: 1,
        frontBlockReduction: 0,
        skillName: "Tsukumo / Kotoamatsukami",
        skillCooldownTicks: 240,
        kotoCooldownTicks: 3600, // 180s
        summary: "Cơ động nhất, mũi khoan lục bảo xuyên giáp + Kotoamatsukami (CD 180s). Máu khiên -15%."
    },
    itachi: {
        id: "itachi",
        name: "Susanoo Đỏ Cam (Itachi)",
        shortName: "Itachi",
        hexColor: "#FF5A1F",
        rgb: [1.0, 0.35, 0.12],
        colorCode: "§6",
        hpMultiplier: 1.0,
        costMultiplier: 1.0,
        speedAmp: 0,
        frontBlockReduction: 0.80, // Khiên Yata chặn 80% phía trước
        skillName: "Kiếm Totsuka / Yasaka Magatama",
        skillCooldownTicks: 220,
        summary: "Khiên Yata đỡ 80% đòn mặt trước, Kiếm Totsuka chặn hồi máu 3s & kết liễu mob <15% HP. Hở sau lưng!"
    },
    sasuke: {
        id: "sasuke",
        name: "Susanoo Tím Indigo (Sasuke)",
        shortName: "Sasuke",
        hexColor: "#8A2BE2",
        rgb: [0.54, 0.17, 0.89],
        colorCode: "§5",
        hpMultiplier: 1.0,
        costMultiplier: 1.0,
        speedAmp: 0,
        frontBlockReduction: 0,
        skillName: "Cung Enton / Indra's Arrow",
        skillCooldownTicks: 200,
        summary: "Mũi tên lửa đen Amaterasu bắn xa 22 ô; Cấp 4 mở Indra's Arrow (+20% dmg khi mưa bão / có Lôi)."
    },
    madara: {
        id: "madara",
        name: "Susanoo Xanh Lam (Madara)",
        shortName: "Madara",
        hexColor: "#1D4ED8",
        rgb: [0.11, 0.31, 0.85],
        colorCode: "§9",
        hpMultiplier: 1.20,
        costMultiplier: 1.15,
        speedAmp: -1,
        frontBlockReduction: 0,
        skillName: "Tứ Thủ Song Kiếm / Tengai Shinsei",
        skillCooldownTicks: 260,
        meteorCooldownTicks: 600,
        summary: "Bền nhất (+20% HP), chém quét 180° (7-14 ô). Có Rinnegan mở thiên thạch Tengai Shinsei! (+15% Chakra)."
    }
};

export const SUSANOO_BREAK_COOLDOWN_TICKS = 300; // 15s khi bị phá vỡ

export function getSusanooStageDef(stage) {
    const idx = Math.max(0, Math.min(SUSANOO_STAGES.length - 1, Math.floor(Number(stage) || 0)));
    return SUSANOO_STAGES[idx];
}

export function getSusanooVariantDef(variantId) {
    const key = String(variantId ?? "").trim().toLowerCase();
    return SUSANOO_VARIANTS[key] ?? null;
}

export function getSusanooMaxHp(variantId, stage) {
    const v = getSusanooVariantDef(variantId);
    const s = getSusanooStageDef(stage);
    if (!v || !s || s.stage <= 0) return 0;
    return Math.round(s.baseHp * v.hpMultiplier);
}
