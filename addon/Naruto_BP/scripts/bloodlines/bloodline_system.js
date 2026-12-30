/**
 * Hệ thống Huyết Kế Giới Hạn, Sharingan (1->5), Byakugan, Rinnegan,
 * Tiên Nhân Thuật (Sage Mode), Bát Môn Độn Giáp (1->8) & Bách Hào Chi Thuật.
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0)
 */

import { system, world } from "@minecraft/server";
import { PLAYER_DP, WORLD_DP } from "../config/constants.js";
import { consumeChakra, markCombatActivity, restoreChakra } from "../chakra.js";
import { isLowMobileMode } from "../utils/helpers.js";
import { playSoundSafe, spawnParticleSafe, spawnPillar, spawnRing } from "../utils/vfx.js";
import { getPlayerJsonArray } from "../utils/storage.js";
import {
    BYAKUGAN_SCAN_ORES,
    BYAKUGAN_SCAN_RADIUS,
    EIGHT_GATES,
    SAGE_MODES,
    getEightGateDef,
    getSharinganStageDef
} from "./bloodline_data.js";

/** @type {Map<string, number>} playerId -> tick bắt đầu ngồi thiền ngoài trời */
const sageMeditateStartMap = new Map();
/** @type {Map<string, { kind: "sage_toad" | "sage_snake", expireTick: number }>} */
const activeSageMap = new Map();
/** @type {Map<string, { gate: number, gate8ExpireTick: number }>} */
const activeGateMap = new Map();
/** @type {Map<string, number>} playerId -> expireTick Bách Hào */
const activeHundredHealMap = new Map();
/** @type {Map<string, number>} playerId -> next scan tick */
const byakuganScanCooldownMap = new Map();
/** @type {Set<string>} chặn đệ quy khi cancel entityHurt */
const guardedBloodlineHurt = new Set();

let bloodlineHooksRegistered = false;

export function getPlayerKekkeiList(player) {
    return getPlayerJsonArray(player, PLAYER_DP.KEKKEI_GENKAI)
        .map((x) => String(x ?? "").toLowerCase())
        .filter(Boolean);
}

export function addPlayerKekkei(player, kekkeiId) {
    const id = String(kekkeiId ?? "").trim().toLowerCase();
    if (!id) return false;
    const set = new Set(getPlayerKekkeiList(player));
    const existed = set.has(id);
    set.add(id);
    player.setDynamicProperty(PLAYER_DP.KEKKEI_GENKAI, JSON.stringify([...set]));
    return !existed;
}

export function hasPlayerKekkei(player, kekkeiId) {
    return getPlayerKekkeiList(player).includes(String(kekkeiId ?? "").toLowerCase());
}

export function getActiveMode(player) {
    return String(player.getDynamicProperty(PLAYER_DP.MODE_ACTIVE) ?? "none");
}

export function getActiveGateLevel(playerId) {
    return activeGateMap.get(playerId)?.gate ?? 0;
}

export function getActiveSageInfo(playerId, currentTick = system.currentTick) {
    const info = activeSageMap.get(playerId);
    if (!info || info.expireTick <= currentTick) {
        if (info) activeSageMap.delete(playerId);
        return null;
    }
    return info;
}

export function isHundredHealingsActive(playerId, currentTick = system.currentTick) {
    const exp = activeHundredHealMap.get(playerId) ?? 0;
    if (exp <= currentTick) {
        if (exp > 0) activeHundredHealMap.delete(playerId);
        return false;
    }
    return true;
}

/**
 * Kiểm tra tiến hóa Sharingan tự động (1 -> 2 -> 3 -> MS). EMS cần vật phẩm naruto:blood_eye_essence.
 */
export function evaluateSharinganProgression(player) {
    if (!player?.isValid) return 0;
    const clan = String(player.getDynamicProperty(PLAYER_DP.CLAN) ?? "civilian");
    const hasSharingan = hasPlayerKekkei(player, "sharingan") || clan === "uchiha";
    if (!hasSharingan) return 0;

    const currentStage = Number(player.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0);
    if (currentStage >= 5) return 5;

    const kills = Number(player.getDynamicProperty(PLAYER_DP.KILLS_TOTAL) ?? 0);
    const bossKills = Number(player.getDynamicProperty(PLAYER_DP.BOSS_KILLS) ?? 0);
    const rankIndex = Number(player.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0);

    let nextStage = currentStage;
    if (rankIndex >= 1 && kills >= 10 && nextStage < 1) nextStage = 1;
    if (kills >= 30 && nextStage < 2) nextStage = 2;
    if (kills >= 80 && nextStage < 3) nextStage = 3;
    if (rankIndex >= 3 && bossKills >= 1 && nextStage < 4) nextStage = 4;

    if (nextStage > currentStage) {
        player.setDynamicProperty(PLAYER_DP.SHARINGAN_STAGE, nextStage);
        addPlayerKekkei(player, "sharingan");
        if (nextStage >= 4) addPlayerKekkei(player, "mangekyo_sharingan");
        const def = getSharinganStageDef(nextStage);
        player.sendMessage(`§c[Đồng Thuật] §fĐôi mắt bạn đã tiến hóa lên §e${def.name}§f!`);
        spawnRing(player.dimension, nextStage >= 4 ? "naruto:amaterasu_flame" : "naruto:gates_steam", player.location, 2.2, 12, 1.1);
        spawnPillar(player.dimension, "naruto:chakra_aura", player.location, 2.8, 5, 0.5);
        playSoundSafe(player, "mob.wither.spawn", { volume: 0.5, pitch: 1.5 });
    }
    return nextStage;
}

/**
 * Thức tỉnh EMS khi dùng naruto:blood_eye_essence
 */
export function useBloodEyeEssence(player) {
    if (!player?.isValid) return false;
    const stage = Number(player.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0);
    if (stage < 4) {
        player.sendMessage("§c[Huyết Nhãn Chi Tinh] §fBạn cần đạt §eMangekyo Sharingan (Cấp 4)§f trước mới có thể hợp nhất lên Vĩnh Cửu (EMS)!");
        return false;
    }
    if (stage >= 5) {
        const prev = Number(player.getDynamicProperty(PLAYER_DP.MS_STRAIN) ?? 0);
        if (prev > 0) {
            player.setDynamicProperty(PLAYER_DP.MS_STRAIN, 0);
            player.sendMessage("§a[Huyết Nhãn] §fĐã thanh lọc toàn bộ mỏi mắt MS Strain!");
            return true;
        }
        player.sendMessage("§e[Huyết Nhãn] §fBạn đã đạt Vĩnh Cửu Mangekyo Sharingan (EMS) rồi.");
        return false;
    }
    player.setDynamicProperty(PLAYER_DP.SHARINGAN_STAGE, 5);
    player.setDynamicProperty(PLAYER_DP.MS_STRAIN, 0);
    addPlayerKekkei(player, "eternal_mangekyo");
    player.sendMessage("§5[Đồng Thuật] §fThức tỉnh thành công §eVĩnh Cửu Mangekyo Sharingan (EMS)§f! Mọi chiêu Mangekyo & Susanoo không còn tích tụ mỏi mắt!");
    spawnRing(player.dimension, "naruto:amaterasu_flame", player.location, 2.8, 14, 1.0);
    spawnRing(player.dimension, "naruto:susanoo_aura", player.location, 2.2, 12, 0.7);
    spawnPillar(player.dimension, "naruto:amaterasu_flame", player.location, 3.4, 6, 0.65);
    playSoundSafe(player, "ui.toast.challenge_complete", { volume: 0.9, pitch: 1.0 });
    return true;
}

/**
 * Thức tỉnh Rinnegan khi dùng naruto:ancient_rinnegan
 */
export function useAncientRinnegan(player) {
    if (!player?.isValid) return false;
    if (hasPlayerKekkei(player, "rinnegan")) {
        player.sendMessage("§d[Rinnegan] §fBạn đã thức tỉnh Rinnegan rồi!");
        return false;
    }
    const rankIndex = Number(player.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0);
    const bossKills = Number(player.getDynamicProperty(PLAYER_DP.BOSS_KILLS) ?? 0);
    if (rankIndex < 5 || bossKills < 1) {
        player.sendMessage("§c[Mắt Rinnegan Cổ] §fCần đạt cấp bậc §eKage (Rank 5)§f và hạ tối thiểu §e1 Boss Akatsuki§f để dung hợp!");
        return false;
    }
    addPlayerKekkei(player, "rinnegan");
    const unlocked = getPlayerJsonArray(player, PLAYER_DP.UNLOCKED_JUTSUS);
    const set = new Set(unlocked);
    set.add("naruto:shinra_tensei");
    set.add("naruto:bansho_tenin");
    player.setDynamicProperty(PLAYER_DP.UNLOCKED_JUTSUS, JSON.stringify([...set]));
    player.sendMessage("§d[Lục Đạo] §fBạn đã thức tỉnh §eRinnegan§f! Mở khóa §bThần La Thiên Chinh§f & §bVạn Tượng Thiên Dẫn§f!");
    spawnRing(player.dimension, "naruto:shockwave_ring", player.location, 3.4, 14, 0.75);
    spawnRing(player.dimension, "naruto:susanoo_aura", player.location, 2.5, 12, 1.0);
    spawnPillar(player.dimension, "naruto:susanoo_aura", player.location, 3.8, 7, 0.65);
    playSoundSafe(player, "ui.toast.challenge_complete", { volume: 1.0, pitch: 0.8 });
    return true;
}

/**
 * Kiểm tra & tự mở Huyết Kế Kết Hợp dựa trên các hệ nguyên tố đã mở
 */
export function syncCombinedKekkeiFromElements(player) {
    const elems = getPlayerJsonArray(player, PLAYER_DP.ELEMENTS).map((e) => String(e).toLowerCase());
    const added = [];
    if (elems.includes("earth") && elems.includes("water") && addPlayerKekkei(player, "mokuton")) {
        added.push("Mộc Độn");
    }
    if (elems.includes("wind") && elems.includes("water") && addPlayerKekkei(player, "hyoton")) {
        added.push("Băng Độn");
    }
    if (elems.includes("fire") && elems.includes("earth") && addPlayerKekkei(player, "yoton")) {
        added.push("Dung Độn");
    }
    if (added.length > 0) {
        player.sendMessage(`§a[Huyết Kế Giới Hạn] §fNgộ ra tổ hợp mới: §e${added.join(", ")}§f!`);
    }
}

export function getDojutsuCooldownMultiplier(player) {
    const mode = getActiveMode(player);
    if (mode !== "sharingan") return 1.0;
    const stage = Number(player.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0);
    const def = getSharinganStageDef(stage);
    return Math.max(0.70, 1.0 - def.cdReduction);
}

export function getPhase6JutsuDamageMultiplier(player, currentTick = system.currentTick) {
    let mult = 1.0;
    if (getActiveSageInfo(player.id, currentTick)) {
        mult *= 1.40;
    }
    return mult;
}

export function getPhase6RadiusMultiplier(player, currentTick = system.currentTick) {
    return getActiveSageInfo(player.id, currentTick) ? 1.30 : 1.0;
}

export function toggleDojutsuMode(player, targetMode) {
    if (!player?.isValid) return false;
    const cur = getActiveMode(player);
    if (cur === targetMode) {
        player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "none");
        player.sendMessage("§7[Đồng Thuật] §fĐã tắt trạng thái mắt.");
        return true;
    }
    if (targetMode === "sharingan") {
        const clan = String(player.getDynamicProperty(PLAYER_DP.CLAN) ?? "civilian");
        if (clan === "hyuga") {
            player.sendMessage("§c[Đồng Thuật] §fTộc Hyuga không thể kích hoạt Sharingan.");
            return false;
        }
        const stage = evaluateSharinganProgression(player);
        if (stage <= 0) {
            player.sendMessage("§c[Sharingan] §fChưa thức tỉnh (Cần Genin & hạ 10 quái, hoặc tộc Uchiha).");
            return false;
        }
        player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "sharingan");
        try { player.playAnimation("animation.naruto_player.jutsu_power_burst", { blendOutTime: 0.14 }); } catch { /* ignore */ }
        spawnRing(player.dimension, stage >= 4 ? "naruto:amaterasu_flame" : "naruto:gates_steam", player.location, 1.5, 8, 1.45);
        playSoundSafe(player, "mob.endermen.stare", { volume: 0.45, pitch: 1.65 });
        player.sendMessage(`§c[Sharingan] §fKích hoạt §e${getSharinganStageDef(stage).name}§f!`);
        return true;
    }
    if (targetMode === "byakugan") {
        if (!hasPlayerKekkei(player, "byakugan") && String(player.getDynamicProperty(PLAYER_DP.CLAN)) !== "hyuga") {
            player.sendMessage("§c[Byakugan] §fBạn không sở hữu huyết kế Byakugan.");
            return false;
        }
        player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "byakugan");
        try { player.playAnimation("animation.naruto_player.jutsu_power_burst", { blendOutTime: 0.14 }); } catch { /* ignore */ }
        spawnRing(player.dimension, "naruto:chakra_aura", player.location, 1.8, 10, 1.35);
        playSoundSafe(player, "beacon.activate", { volume: 0.5, pitch: 1.75 });
        player.sendMessage("§f[Byakugan] §aĐã kích hoạt! Xuyên sương mù/bão cát & quét quặng 24 ô mỗi 2 giây.");
        return true;
    }
    if (targetMode === "rinnegan") {
        if (!hasPlayerKekkei(player, "rinnegan")) {
            player.sendMessage("§c[Rinnegan] §fChưa thức tỉnh Rinnegan (dùng Mắt Rinnegan Cổ ở Kage).");
            return false;
        }
        player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "rinnegan");
        try { player.playAnimation("animation.naruto_player.jutsu_power_burst", { blendOutTime: 0.14 }); } catch { /* ignore */ }
        spawnRing(player.dimension, "naruto:susanoo_aura", player.location, 2.0, 12, 1.35);
        playSoundSafe(player, "beacon.power", { volume: 0.6, pitch: 0.85 });
        player.sendMessage("§d[Rinnegan] §fĐã mở nhãn đồng Lục Đạo!");
        return true;
    }
    return false;
}

export function cycleEightGates(player, currentTick = system.currentTick) {
    if (!player?.isValid) return 0;
    const prev = activeGateMap.get(player.id)?.gate ?? 0;
    const next = prev >= 8 ? 0 : prev + 1;
    if (next === 0) {
        activeGateMap.delete(player.id);
        if (getActiveMode(player).startsWith("gates_")) {
            player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "none");
        }
        player.sendMessage("§7[Bát Môn] §fĐã đóng toàn bộ Cổng Chakra.");
        return 0;
    }
    const def = getEightGateDef(next);
    activeGateMap.set(player.id, {
        gate: next,
        gate8ExpireTick: next === 8 ? currentTick + (def.durationTicks ?? 400) : 0
    });
    player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, `gates_${next}`);
    try { player.playAnimation("animation.naruto_player.jutsu_power_burst", { blendOutTime: 0.14 }); } catch { /* ignore */ }
    playSoundSafe(player, next >= 7 ? "mob.enderdragon.growl" : "random.explode", { volume: 0.55 + next * 0.04, pitch: 1.1 + next * 0.07 });
    spawnRing(player.dimension, next >= 7 ? "naruto:gates_steam" : "naruto:chakra_aura", player.location, 1.8 + next * 0.25, 10 + next, 0.7);
    spawnRing(player.dimension, "naruto:shockwave_ring", player.location, 2.0 + next * 0.3, 10, 0.3);
    if (next >= 7) {
        spawnPillar(player.dimension, "naruto:gates_steam", player.location, 3.5, 7, 0.65);
    }
    if (next === 7) {
        const unlocked = new Set(getPlayerJsonArray(player, PLAYER_DP.UNLOCKED_JUTSUS));
        unlocked.add("naruto:hirudora");
        player.setDynamicProperty(PLAYER_DP.UNLOCKED_JUTSUS, JSON.stringify([...unlocked]));
        player.sendMessage("§c[Bát Môn] §fMở §eKinh Môn (Cổng 7)§f! Đã mở khóa §fTrú Hổ (Hirudora)§f!");
    } else if (next === 8) {
        player.sendMessage("§4[TỬ MÔN — CỔNG 8] §fBùng nổ cực hạn trong §e20s§f! Hết giờ sẽ tụt về 0.5 tim & Kiệt sức!");
    } else {
        player.sendMessage(`§c[Bát Môn] §fĐã mở §e${def.name}§f (Sát thương cận chiến x${def.dmgMult}).`);
    }
    return next;
}

export function forceSetEightGate(player, level, currentTick = system.currentTick) {
    const g = Math.max(0, Math.min(8, Math.floor(Number(level) || 0)));
    if (g === 0) {
        activeGateMap.delete(player.id);
        if (getActiveMode(player).startsWith("gates_")) {
            player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "none");
        }
        return 0;
    }
    activeGateMap.set(player.id, {
        gate: g,
        gate8ExpireTick: g === 8 ? currentTick + 400 : 0
    });
    player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, `gates_${g}`);
    return g;
}

export function activateSageMode(player, kind = "sage_toad", currentTick = system.currentTick) {
    const def = SAGE_MODES[kind] ?? SAGE_MODES.sage_toad;
    activeSageMap.set(player.id, { kind: def.id, expireTick: currentTick + def.durationTicks });
    player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, def.id);
    try { player.playAnimation("animation.naruto_player.jutsu_power_burst", { blendOutTime: 0.14 }); } catch { /* ignore */ }
    player.sendMessage(`${def.colorTag}[${def.name}] §fKích hoạt thành công (§a30s§f | +40% dmg Jutsu | +30% bán kính)!`);
    playSoundSafe(player, "beacon.activate", { volume: 0.75, pitch: 1.2 });
    spawnRing(player.dimension, "naruto:sage_energy", player.location, 2.4, 12, 0.9);
    spawnPillar(player.dimension, "naruto:sage_energy", player.location, 2.8, 6, 0.6);
    return true;
}

export function activateHundredHealings(player, currentTick = system.currentTick) {
    const pool = Number(player.getDynamicProperty(PLAYER_DP.HUNDRED_HEALINGS_POOL) ?? 0);
    if (pool < 60) {
        player.sendMessage(`§d[Bách Hào] §fẤn chưa tích đủ Chakra (${Math.round(pool)}/60). Giữ đầy Chakra ngoài giao tranh để tích ấn!`);
        return false;
    }
    player.setDynamicProperty(PLAYER_DP.HUNDRED_HEALINGS_POOL, Math.max(0, pool - 60));
    activeHundredHealMap.set(player.id, currentTick + 300); // 15s
    player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "hundred_healings");
    try { player.playAnimation("animation.naruto_player.jutsu_power_burst", { blendOutTime: 0.14 }); } catch { /* ignore */ }
    player.addEffect("regeneration", 300, { amplifier: 2, showParticles: true });
    player.addEffect("strength", 300, { amplifier: 1, showParticles: false });
    player.sendMessage("§d[Bách Hào Chi Thuật] §fGiải phóng ấn! Hồi phục cực mạnh & tăng sát thương tay trong §e15s§f!");
    playSoundSafe(player, "beacon.power", { volume: 0.85, pitch: 1.3 });
    spawnRing(player.dimension, "naruto:chakra_aura", player.location, 2.6, 14, 0.8);
    spawnPillar(player.dimension, "naruto:chakra_aura", player.location, 3.0, 6, 0.55);
    return true;
}

function isUnderOpenSky(player) {
    try {
        const dim = player.dimension;
        const x = Math.floor(player.location.x);
        const z = Math.floor(player.location.z);
        const startY = Math.floor(player.location.y) + 2;
        const maxY = Math.min(startY + 24, 319);
        for (let y = startY; y <= maxY; y++) {
            const b = dim.getBlock({ x, y, z });
            if (b && !b.isAir && !b.typeId.includes("leaves") && !b.typeId.includes("glass")) {
                return false;
            }
        }
        return true;
    } catch {
        return true;
    }
}

function runByakuganScan(player, currentTick) {
    const nextScan = byakuganScanCooldownMap.get(player.id) ?? 0;
    if (currentTick < nextScan) return;
    byakuganScanCooldownMap.set(player.id, currentTick + 40); // Mỗi 2s

    let mobs = 0;
    try {
        const nearby = player.dimension.getEntities({
            location: player.location,
            maxDistance: BYAKUGAN_SCAN_RADIUS,
            excludeTypes: ["minecraft:item", "minecraft:xp_orb", "minecraft:arrow"]
        });
        mobs = nearby.filter((e) => e.id !== player.id).length;
    } catch {
        // Bỏ qua
    }

    // Quét mẫu tiết kiệm CPU (bước 2 block theo lưới cục bộ)
    let ores = 0;
    let chests = 0;
    try {
        const dim = player.dimension;
        const bx = Math.floor(player.location.x);
        const by = Math.floor(player.location.y);
        const bz = Math.floor(player.location.z);
        for (let dx = -12; dx <= 12; dx += 3) {
            for (let dz = -12; dz <= 12; dz += 3) {
                for (let dy = -6; dy <= 6; dy += 2) {
                    const block = dim.getBlock({ x: bx + dx, y: by + dy, z: bz + dz });
                    if (!block) continue;
                    if (BYAKUGAN_SCAN_ORES.has(block.typeId)) ores++;
                    else if (block.typeId.includes("chest")) chests++;
                }
            }
        }
    } catch {
        // Bỏ qua
    }
    player.sendMessage(`§f[Byakugan 24m] §bMục tiêu: ${mobs} §7| §eQuặng hiếm: ${ores} §7| §6Rương: ${chests}`);
}

export function processBloodlineTick(player, currentTick) {
    if (!player?.isValid) return;

    const mode = getActiveMode(player);
    const maxChakra = Number(player.getDynamicProperty(PLAYER_DP.MAX_CHAKRA) ?? 100);
    const chakra = Number(player.getDynamicProperty(PLAYER_DP.CHAKRA) ?? 0);

    // 1. Tích ấn Bách Hào khi Chakra >= 95%
    if (chakra >= maxChakra * 0.95) {
        const pool = Number(player.getDynamicProperty(PLAYER_DP.HUNDRED_HEALINGS_POOL) ?? 0);
        if (pool < 300) {
            player.setDynamicProperty(PLAYER_DP.HUNDRED_HEALINGS_POOL, Math.min(300, pool + 2));
        }
    }

    // 2. Xử lý Đồng Thuật (Sharingan / Byakugan / Rinnegan)
    if (mode === "sharingan") {
        const stage = Number(player.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0);
        const def = getSharinganStageDef(stage);
        if (stage <= 0 || !consumeChakra(player, def.chakraPerSec, currentTick)) {
            player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "none");
            player.sendMessage("§7[Sharingan] §fĐã tắt do hết Chakra.");
        } else {
            player.addEffect("night_vision", 240, { amplifier: 0, showParticles: false });
            if (def.speedAmp >= 0) {
                player.addEffect("speed", 40, { amplifier: def.speedAmp, showParticles: false });
            }
            // MS Strain nếu chưa đạt EMS
            if (stage === 4) {
                const nextStrain = Math.min(100, Number(player.getDynamicProperty(PLAYER_DP.MS_STRAIN) ?? 0) + def.strainPerSec);
                player.setDynamicProperty(PLAYER_DP.MS_STRAIN, nextStrain);
                if (nextStrain >= 80) {
                    player.addEffect("darkness", 50, { amplifier: 0, showParticles: false });
                    player.sendMessage("§c[Cảnh Báo Mắt] §fMangekyo quá tải! Hãy nghỉ ngơi trên giường hoặc dùng Y Thuật/EMS.");
                }
            }
        }
    } else if (mode === "byakugan") {
        if (!consumeChakra(player, 2, currentTick)) {
            player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "none");
            player.sendMessage("§7[Byakugan] §fĐã tắt do hết Chakra.");
        } else {
            player.addEffect("night_vision", 240, { amplifier: 0, showParticles: false });
            runByakuganScan(player, currentTick);
        }
    } else if (mode === "rinnegan") {
        if (!consumeChakra(player, 3, currentTick)) {
            player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "none");
        } else {
            player.addEffect("night_vision", 240, { amplifier: 0, showParticles: false });
            player.addEffect("resistance", 40, { amplifier: 0, showParticles: false });
        }
    }

    // 3. Xử lý Mộc Độn nội tại hồi nhẹ
    if (hasPlayerKekkei(player, "mokuton") && currentTick % 60 === 0) {
        const hp = player.getComponent("health");
        if (hp && hp.currentValue < hp.effectiveMax) {
            hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + 1));
        }
    }

    // 4. Xử lý Tiên Nhân Thuật (ngồi đứng yên 3s ngoài trời để tự kích hoạt)
    const sageInfo = getActiveSageInfo(player.id, currentTick);
    if (sageInfo) {
        const def = SAGE_MODES[sageInfo.kind];
        player.addEffect("strength", 40, { amplifier: def.strengthAmp, showParticles: false });
        player.addEffect("resistance", 40, { amplifier: def.resistanceAmp, showParticles: false });
        player.addEffect("regeneration", 40, { amplifier: def.regenAmp, showParticles: false });
        if (!isLowMobileMode()) {
            try {
                player.dimension.spawnParticle("naruto:sage_energy", {
                    x: player.location.x,
                    y: player.location.y + 0.8,
                    z: player.location.z
                });
            } catch {
                // Bỏ qua
            }
        }
    } else {
        const vel = player.getVelocity();
        const still = player.isSneaking && player.isOnGround !== false && Math.hypot(vel.x, vel.z) < 0.06;
        const disaster = String(world.getDynamicProperty(WORLD_DP.ACTIVE_DISASTER) ?? "none");
        const badWeather = disaster === "sandstorm" || disaster === "blizzard";
        if (still && !badWeather && isUnderOpenSky(player)) {
            const start = sageMeditateStartMap.get(player.id) ?? currentTick;
            sageMeditateStartMap.set(player.id, start);
            if (currentTick - start >= 60) {
                sageMeditateStartMap.delete(player.id);
                const clan = String(player.getDynamicProperty(PLAYER_DP.CLAN) ?? "civilian");
                const kind = clan === "uchiha" || clan === "kaguya" ? "sage_snake" : "sage_toad";
                activateSageMode(player, kind, currentTick);
            }
        } else {
            sageMeditateStartMap.delete(player.id);
        }
    }

    // 5. Xử lý Bát Môn Độn Giáp (1->8)
    const gateEntry = activeGateMap.get(player.id);
    if (gateEntry && gateEntry.gate > 0) {
        const def = EIGHT_GATES[gateEntry.gate];
        if (def.speedAmp >= 0) player.addEffect("speed", 40, { amplifier: def.speedAmp, showParticles: false });
        if (def.strengthAmp >= 0) player.addEffect("strength", 40, { amplifier: def.strengthAmp, showParticles: false });
        if (def.jumpAmp >= 0) player.addEffect("jump_boost", 40, { amplifier: def.jumpAmp, showParticles: false });
        if (def.chakraPerSec > 0) restoreChakra(player, def.chakraPerSec);

        if (gateEntry.gate === 8) {
            if (!isLowMobileMode()) {
                try {
                    player.dimension.spawnParticle("naruto:gates_steam", {
                        x: player.location.x,
                        y: player.location.y + 1.0,
                        z: player.location.z
                    });
                } catch {
                    // Bỏ qua
                }
            }
            if (currentTick >= gateEntry.gate8ExpireTick) {
                activeGateMap.delete(player.id);
                player.setDynamicProperty(PLAYER_DP.MODE_ACTIVE, "none");
                const hp = player.getComponent("health");
                if (hp) hp.setCurrentValue(1);
                player.addEffect("slowness", 200, { amplifier: 2, showParticles: false });
                player.addEffect("weakness", 200, { amplifier: 2, showParticles: false });
                player.sendMessage("§4[Tử Môn Kiệt Quệ] §fCơ thể sụp đổ về 0.5 tim sau khi mở Cổng 8!");
            }
        } else if (def.hpDrainPerSec > 0 && currentTick % 40 === 0) {
            const hp = player.getComponent("health");
            if (hp && hp.currentValue > 2) {
                hp.setCurrentValue(Math.max(1, hp.currentValue - def.hpDrainPerSec));
            }
        }
    }
}

export function registerBloodlineHooks() {
    if (bloodlineHooksRegistered) return;
    bloodlineHooksRegistered = true;

    // Sharingan né đạn (10% -> 20%) trong world.beforeEvents.entityHurt
    world.beforeEvents.entityHurt.subscribe((ev) => {
        const hurt = ev.hurtEntity;
        if (!hurt?.isValid || hurt.typeId !== "minecraft:player" || guardedBloodlineHurt.has(hurt.id)) {
            return;
        }
        const cause = String(ev.damageSource?.cause ?? "").toLowerCase();
        if (cause !== "projectile") return;

        const mode = getActiveMode(hurt);
        if (mode !== "sharingan") return;

        const stage = Number(hurt.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0);
        const def = getSharinganStageDef(stage);
        if (def.dodgeChance > 0 && Math.random() < def.dodgeChance) {
            ev.cancel = true;
            system.run(() => {
                if (!hurt.isValid) return;
                markCombatActivity(hurt.id, system.currentTick);
                hurt.sendMessage("§c[Sharingan] §fĐã nhìn thấu & né đòn phóng!");
                spawnRing(hurt.dimension, "naruto:wind_slash", hurt.location, 1.4, 8, 0.7);
                spawnParticleSafe(hurt.dimension, "naruto:genjutsu_mist", { x: hurt.location.x, y: hurt.location.y + 1.0, z: hurt.location.z });
                playSoundSafe(hurt, "entity.enderman.teleport", { volume: 0.45, pitch: 1.8 });
            });
        }
    });

    world.afterEvents.playerLeave.subscribe((ev) => {
        sageMeditateStartMap.delete(ev.playerId);
        activeSageMap.delete(ev.playerId);
        activeGateMap.delete(ev.playerId);
        activeHundredHealMap.delete(ev.playerId);
        byakuganScanCooldownMap.delete(ev.playerId);
    });
}
