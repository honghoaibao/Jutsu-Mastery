/**
 * Hệ thống Susanoo 4 Cấp Độ & 4 Biến Thể Độc Quyền (Shisui / Itachi / Sasuke / Madara)
 * Bao gồm: Khiên Yata (đỡ mặt trước 80%, hở lưng), Kiếm Totsuka (chặn hồi máu 3s),
 * Tsukumo/Kotoamatsukami, Cung Enton/Indra's Arrow, Tứ Thủ Song Kiếm/Tengai Shinsei.
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0)
 */

import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { PLAYER_DP, WORLD_DP } from "../config/constants.js";
import { consumeChakra, markCombatActivity } from "../chakra.js";
import { isLowMobileMode } from "../utils/helpers.js";
import {
    playDimSoundSafe,
    playSoundSafe,
    spawnHelixBeam,
    spawnParticleSafe,
    spawnPillar,
    spawnRing,
    spawnSlashArc
} from "../utils/vfx.js";
import { getActiveGateLevel, hasPlayerKekkei } from "../bloodlines/bloodline_system.js";
import { placeTemporaryBlock } from "../jutsus/temp_blocks.js";
import {
    SUSANOO_BREAK_COOLDOWN_TICKS,
    SUSANOO_VARIANTS,
    getSusanooMaxHp,
    getSusanooStageDef,
    getSusanooVariantDef
} from "./susanoo_data.js";

/** @type {Map<string, number>} playerId -> tick được phép bật lại sau khi vỡ khiên */
const breakCooldownMap = new Map();
/** @type {Map<string, number>} playerId -> skill ready tick */
const skillCooldownMap = new Map();
/** @type {Map<string, number>} playerId -> kotoamatsukami ready tick */
const kotoCooldownMap = new Map();
/** @type {Map<string, number>} targetEntityId -> expireTick chặn hồi máu từ Kiếm Totsuka */
const totsukaAntiHealMap = new Map();
/** @type {Set<string>} */
const guardedSusanooHurt = new Set();

let susanooHooksRegistered = false;

export function getPlayerSusanooVariant(player) {
    return String(player.getDynamicProperty(PLAYER_DP.SUSANOO_VARIANT) ?? "none").toLowerCase();
}

export function getPlayerSusanooStage(player) {
    return Number(player.getDynamicProperty(PLAYER_DP.SUSANOO_STAGE) ?? 0);
}

export function getPlayerSusanooHp(player) {
    return Number(player.getDynamicProperty(PLAYER_DP.SUSANOO_HP) ?? 0);
}

export function getSusanooBreakCooldownLeft(playerId, currentTick = system.currentTick) {
    return Math.max(0, (breakCooldownMap.get(playerId) ?? 0) - currentTick);
}

export function canPlayerUnlockSusanoo(player) {
    const sharinganStage = Number(player.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0);
    const hasRinnegan = hasPlayerKekkei(player, "rinnegan");
    if (sharinganStage >= 4 || hasRinnegan) {
        return { ok: true, reason: "" };
    }
    return {
        ok: false,
        reason: "Cần đạt Mangekyo Sharingan (Cấp 4+) hoặc sở hữu Rinnegan!"
    };
}

/**
 * Mở menu chọn biến thể khi dùng naruto:susanoo_essence
 */
export async function openSusanooEssencePicker(player, onConsumeItem) {
    if (!player?.isValid) return;
    const check = canPlayerUnlockSusanoo(player);
    if (!check.ok) {
        player.sendMessage(`§c[Tinh Chất Susanoo] §f${check.reason}`);
        return;
    }
    const order = ["shisui", "itachi", "sasuke", "madara"];
    const form = new ActionFormData()
        .title("Khắc Ấn Biến Thể Susanoo")
        .body("Chọn 1 trong 4 nhánh Susanoo độc quyền để định danh cho nhân vật của bạn:");
    for (const id of order) {
        const v = SUSANOO_VARIANTS[id];
        form.button(`${v.colorCode}${v.name}\n§7${v.skillName}`);
    }
    const res = await form.show(player);
    if (res.canceled) return;
    const chosenId = order[res.selection ?? 0];
    const variant = getSusanooVariantDef(chosenId);
    if (!variant) return;

    player.setDynamicProperty(PLAYER_DP.SUSANOO_VARIANT, variant.id);
    player.setDynamicProperty(PLAYER_DP.SUSANOO_STAGE, 0);
    player.setDynamicProperty(PLAYER_DP.SUSANOO_HP, getSusanooMaxHp(variant.id, 1));
    if (typeof onConsumeItem === "function") {
        onConsumeItem();
    }
    try {
        player.playSound("ui.toast.challenge_complete", { volume: 0.85, pitch: 0.9 });
    } catch {
        // Bỏ qua
    }
    player.sendMessage(`§5[Susanoo] §fĐã định danh biến thể: ${variant.colorCode}${variant.name}§f!\n§7${variant.summary}`);
}

export function setSusanooStage(player, targetStage, currentTick = system.currentTick) {
    if (!player?.isValid) return false;
    const check = canPlayerUnlockSusanoo(player);
    if (!check.ok) {
        player.sendMessage(`§c[Susanoo] §f${check.reason}`);
        return false;
    }
    const variantId = getPlayerSusanooVariant(player);
    const variant = getSusanooVariantDef(variantId);
    if (!variant) {
        player.sendMessage("§c[Susanoo] §fBạn chưa chọn biến thể. Hãy dùng §eTinh Chất Susanoo§f để khắc ấn!");
        return false;
    }
    const stage = Math.max(0, Math.min(4, Math.floor(Number(targetStage) || 0)));
    if (stage === 0) {
        player.setDynamicProperty(PLAYER_DP.SUSANOO_STAGE, 0);
        player.sendMessage("§7[Susanoo] §fĐã thu hồi giáp Susanoo.");
        return true;
    }
    const cdLeft = getSusanooBreakCooldownLeft(player.id, currentTick);
    if (cdLeft > 0) {
        player.sendMessage(`§c[Susanoo] §fGiáp vừa vỡ, đang tái cấu trúc (${(cdLeft / 20).toFixed(1)}s).`);
        return false;
    }
    if (stage === 4 && world.getDynamicProperty(WORLD_DP.SUSANOO_PERFECT_ENABLED) === false) {
        player.sendMessage("§c[Susanoo] §fAdmin đã tắt Susanoo Cấp 4 (Toàn Chân Thể) trên thế giới này.");
        return false;
    }
    const rankIndex = Number(player.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0);
    const stageDef = getSusanooStageDef(stage);
    if (rankIndex < stageDef.minRank) {
        player.sendMessage(`§c[Susanoo] §fCấp ${stage} (${stageDef.name}) yêu cầu Rank ${stageDef.minRank}+.`);
        return false;
    }
    const maxHp = getSusanooMaxHp(variant.id, stage);
    player.setDynamicProperty(PLAYER_DP.SUSANOO_STAGE, stage);
    player.setDynamicProperty(PLAYER_DP.SUSANOO_HP, maxHp);
    try {
        player.playAnimation("animation.naruto_player.jutsu_power_burst", { blendOutTime: 0.14 });
    } catch {
        // ignore
    }
    playSoundSafe(player, "mob.wither.break_block", { volume: 0.55, pitch: 1.4 });
    playSoundSafe(player, "beacon.activate", { volume: 0.7, pitch: 0.85 + stage * 0.1 });
    spawnRing(player.dimension, "naruto:susanoo_aura", player.location, 1.8 + stage * 0.5, 12, 0.7);
    spawnRing(player.dimension, "naruto:shockwave_ring", player.location, 2.0 + stage * 0.5, 12, 0.35);
    spawnPillar(player.dimension, "naruto:susanoo_aura", player.location, 2.5 + stage * 0.5, 6, 0.85);
    player.sendMessage(`${variant.colorCode}[${variant.name}] §fTriệu hồi §eCấp ${stage}: ${stageDef.name}§f (§b${maxHp} HP giáp§f).`);
    return true;
}

export function cycleSusanooStage(player, currentTick = system.currentTick) {
    const cur = getPlayerSusanooStage(player);
    const maxAllowed = world.getDynamicProperty(WORLD_DP.SUSANOO_PERFECT_ENABLED) === false ? 3 : 4;
    const next = cur >= maxAllowed ? 0 : cur + 1;
    return setSusanooStage(player, next, currentTick);
}

/**
 * Kiểm tra góc tấn công từ mặt trước hay sau lưng (dùng cho Khiên Yata Itachi & counterplay)
 */
export function isAttackFromFront(defender, attackerLoc) {
    if (!attackerLoc) return true;
    const view = defender.getViewDirection();
    const dx = attackerLoc.x - defender.location.x;
    const dz = attackerLoc.z - defender.location.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return true;
    const dot = (view.x * dx + view.z * dz) / len;
    return dot >= 0.15;
}

export function markTargetTotsukaAntiHeal(entityId, durationTicks = 60, currentTick = system.currentTick) {
    totsukaAntiHealMap.set(entityId, currentTick + durationTicks);
}

export function isTargetAntiHealed(entityId, currentTick = system.currentTick) {
    const exp = totsukaAntiHealMap.get(entityId) ?? 0;
    if (exp <= currentTick) {
        if (exp > 0) totsukaAntiHealMap.delete(entityId);
        return false;
    }
    return true;
}

/**
 * Kích hoạt Tuyệt Kỹ đặc trưng theo biến thể Susanoo (Cấp 3–4)
 */
export function castSusanooSignatureSkill(player, currentTick = system.currentTick) {
    if (!player?.isValid) return false;
    const stage = getPlayerSusanooStage(player);
    const variant = getSusanooVariantDef(getPlayerSusanooVariant(player));
    if (!variant || stage < 2) {
        player.sendMessage("§c[Susanoo] §fCần bật Susanoo tối thiểu §eCấp 2 (Bán Thân)§f để thi triển tuyệt kỹ!");
        return false;
    }
    const ready = skillCooldownMap.get(player.id) ?? 0;
    if (currentTick < ready) {
        player.sendMessage(`§e[Susanoo] §fTuyệt kỹ đang hồi (${((ready - currentTick) / 20).toFixed(1)}s).`);
        return false;
    }
    const cost = Math.round((variant.id === "madara" ? 65 : 50) * variant.costMultiplier);
    if (!consumeChakra(player, cost, currentTick)) {
        player.sendMessage("§c[Susanoo] §fKhông đủ Chakra thi triển tuyệt kỹ!");
        return false;
    }
    skillCooldownMap.set(player.id, currentTick + variant.skillCooldownTicks);
    markCombatActivity(player.id, currentTick);
    try {
        const skillAnim = variant.id === "madara"
            ? "animation.naruto_player.jutsu_slam"
            : "animation.naruto_player.jutsu_rasengan";
        player.playAnimation(skillAnim, { blendOutTime: 0.14 });
    } catch {
        // ignore
    }

    const dim = player.dimension;
    const dir = player.getViewDirection();
    const origin = player.getHeadLocation();

    if (variant.id === "shisui") {
        // Tsukumo + Kotoamatsukami khi Cấp 3+ & hết CD 180s
        const kotoReady = kotoCooldownMap.get(player.id) ?? 0;
        const hits = dim.getEntities({
            location: { x: origin.x + dir.x * 7, y: origin.y, z: origin.z + dir.z * 7 },
            maxDistance: 8,
            excludeTypes: ["minecraft:item", "minecraft:xp_orb"]
        }).filter((e) => e.id !== player.id);
        spawnHelixBeam(dim, "naruto:wind_slash", origin, dir, 13, 0.65, 1.15, "naruto:susanoo_aura");
        for (const t of hits) {
            t.applyDamage(stage >= 4 ? 22 : 16, { cause: "magic", damagingEntity: player });
            spawnRing(dim, "naruto:genjutsu_mist", t.location, 1.8, 8, 0.8);
            if (stage >= 3 && currentTick >= kotoReady) {
                try {
                    t.addEffect("nausea", t.typeId === "minecraft:player" ? 50 : 120, { amplifier: 1 });
                    t.addEffect("slowness", t.typeId === "minecraft:player" ? 50 : 120, { amplifier: 2 });
                } catch { /* ignore */ }
            }
        }
        playDimSoundSafe(dim, "beacon.power", origin, { volume: 0.9, pitch: 1.5 });
        if (stage >= 3 && currentTick >= kotoReady) {
            kotoCooldownMap.set(player.id, currentTick + variant.kotoCooldownTicks);
            spawnRing(dim, "naruto:genjutsu_mist", player.location, 4.5, 14, 1.0);
            playDimSoundSafe(dim, "mob.endermen.stare", origin, { volume: 0.9, pitch: 0.85 });
            player.sendMessage("§a[Kotoamatsukami] §fĐã đảo loạn tâm trí mục tiêu (CD 180s)!");
        } else {
            player.sendMessage(`§a[Tsukumo] §fBắn loạt kim năng lượng lục bảo xuyên giáp (${hits.length} mục tiêu)!`);
        }
    } else if (variant.id === "itachi") {
        // Kiếm Totsuka: chặn hồi máu 3s + kết liễu mob thường <15% HP
        const hits = dim.getEntities({
            location: { x: origin.x + dir.x * 5, y: origin.y, z: origin.z + dir.z * 5 },
            maxDistance: 6.5,
            excludeTypes: ["minecraft:item", "minecraft:xp_orb"]
        }).filter((e) => e.id !== player.id);
        spawnSlashArc(dim, "naruto:amaterasu_flame", player.location, dir, 4.2, 0.45, 1.4, 11);
        spawnSlashArc(dim, "naruto:slash_arc", player.location, dir, 4.6, -0.35, 1.3, 11);
        for (const t of hits) {
            t.applyDamage(stage >= 4 ? 24 : 17, { cause: "magic", damagingEntity: player });
            markTargetTotsukaAntiHeal(t.id, 60, currentTick);
            spawnPillar(dim, "naruto:amaterasu_flame", t.location, 3.0, 6, 0.6);
            spawnRing(dim, "naruto:susanoo_aura", t.location, 2.0, 10, 0.6);
            const hp = t.getComponent("health");
            if (hp && t.typeId !== "minecraft:player" && hp.effectiveMax <= 120 && hp.currentValue > 0 && hp.currentValue <= hp.effectiveMax * 0.15) {
                t.kill();
                player.sendMessage("§6[Kiếm Totsuka] §fĐã phong ấn vĩnh viễn mục tiêu yếu!");
            }
        }
        playDimSoundSafe(dim, "mob.wither.shoot", origin, { volume: 0.9, pitch: 0.75 });
        player.sendMessage(`§6[Kiếm Totsuka] §fChém phong ấn & khóa hồi máu 3s (${hits.length} mục tiêu)!`);
    } else if (variant.id === "sasuke") {
        // Cung tên Enton 22 ô / Cấp 4 Indra's Arrow
        const isRaining = String(world.getDynamicProperty(WORLD_DP.ACTIVE_DISASTER) ?? "") === "storm";
        const bonus = stage >= 4 && isRaining ? 1.20 : 1.0;
        const range = 22;
        let hitCount = 0;
        let endLoc = { x: origin.x + dir.x * range, y: origin.y + dir.y * range, z: origin.z + dir.z * range };
        spawnHelixBeam(dim, stage >= 4 ? "naruto:lightning_arc" : "naruto:amaterasu_flame", origin, dir, range, 0.5, 1.25, "naruto:susanoo_aura");
        for (let step = 2; step <= range; step += 2) {
            const p = { x: origin.x + dir.x * step, y: origin.y + dir.y * step, z: origin.z + dir.z * step };
            const targets = dim.getEntities({ location: p, maxDistance: 2.8, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] })
                .filter((e) => e.id !== player.id);
            if (targets.length > 0) {
                endLoc = p;
                for (const t of targets) {
                    t.applyDamage(Math.round((stage >= 4 ? 28 : 18) * bonus), { cause: "magic", damagingEntity: player });
                    t.setOnFire(6, true);
                    hitCount++;
                }
                break;
            }
        }
        spawnRing(dim, stage >= 4 ? "naruto:lightning_arc" : "naruto:amaterasu_flame", endLoc, 3.2, 12, 0.6);
        spawnRing(dim, "naruto:shockwave_ring", endLoc, 3.5, 12, 0.3);
        playDimSoundSafe(dim, stage >= 4 ? "ambient.weather.thunder" : "item.trident.throw", origin, { volume: 0.95, pitch: stage >= 4 ? 1.15 : 0.8 });
        const label = stage >= 4 ? "Indra's Arrow" : "Cung Enton: Kagutsuchi";
        player.sendMessage(`§5[${label}] §fPhóng mũi tên lửa đen tầm 22 ô (${hitCount} trúng đích)!`);
    } else if (variant.id === "madara") {
        // Tứ Thủ Song Kiếm quét 180° + Tengai Shinsei (Rinnegan + Cấp 3–4)
        const range = stage >= 4 ? 14 : 7;
        const hits = dim.getEntities({
            location: player.location,
            maxDistance: range,
            excludeTypes: ["minecraft:item", "minecraft:xp_orb"]
        }).filter((e) => e.id !== player.id && isAttackFromFront(player, e.location));
        spawnSlashArc(dim, "naruto:susanoo_aura", player.location, dir, Math.min(6.0, range * 0.6), 0.3, 1.5, 13);
        spawnSlashArc(dim, "naruto:slash_arc", player.location, dir, Math.min(6.0, range * 0.6), -0.3, 1.3, 13);
        spawnRing(dim, "naruto:shockwave_ring", player.location, 4.0, 14, 0.45);
        playDimSoundSafe(dim, "mob.wither.break_block", player.location, { volume: 0.9, pitch: 0.7 });
        for (const t of hits) {
            try { t.applyDamage(stage >= 4 ? 26 : 18, { cause: "magic", damagingEntity: player }); } catch { /* ignore */ }
            try { t.applyKnockback({ x: dir.x * 2.2, z: dir.z * 2.2 }, 0.4); } catch { /* ignore */ }
        }
        if (stage >= 3 && hasPlayerKekkei(player, "rinnegan")) {
            const impact = {
                x: Math.floor(origin.x + dir.x * 12),
                y: Math.floor(player.location.y),
                z: Math.floor(origin.z + dir.z * 12)
            };
            spawnRing(dim, "naruto:susanoo_aura", impact, 5.0, 14, 0.35);
            spawnPillar(dim, "naruto:susanoo_aura", impact, 6.0, 8, 1.2);
            player.sendMessage("§9[Tengai Shinsei] §cCảnh báo! Thiên thạch rơi sau 2 giây!");
            system.runTimeout(() => {
                if (!player.isValid) return;
                const victims = dim.getEntities({ location: impact, maxDistance: 9, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] })
                    .filter((e) => e.id !== player.id);
                for (const v of victims) {
                    v.applyDamage(32, { cause: "entityExplosion", damagingEntity: player });
                }
                if (world.getDynamicProperty(WORLD_DP.ALLOW_BLOCK_DESTRUCTION) !== true) {
                    placeTemporaryBlock(dim, { x: impact.x, y: impact.y - 1, z: impact.z }, "minecraft:cobblestone", 240, system.currentTick, false);
                }
                spawnParticleSafe(dim, "minecraft:huge_explosion_emitter", impact);
                spawnRing(dim, "naruto:lava_burst", impact, 6.5, 16, 0.5);
                spawnRing(dim, "naruto:shockwave_ring", impact, 8.0, 18, 0.4);
                playDimSoundSafe(dim, "random.explode", impact, { volume: 1.0, pitch: 0.55 });
            }, 40);
        } else {
            player.sendMessage(`§9[Tứ Thủ Song Kiếm] §fChém quét 180° tầm ${range} ô (${hits.length} mục tiêu)!`);
        }
    }
    return true;
}

export function processSusanooTick(player, currentTick) {
    if (!player?.isValid) return;
    const stage = getPlayerSusanooStage(player);
    if (stage <= 0) return;

    const variant = getSusanooVariantDef(getPlayerSusanooVariant(player));
    const stageDef = getSusanooStageDef(stage);
    if (!variant || !stageDef) {
        player.setDynamicProperty(PLAYER_DP.SUSANOO_STAGE, 0);
        return;
    }

    const drain = Math.max(1, Math.round(stageDef.chakraPerSec * variant.costMultiplier));
    if (!consumeChakra(player, drain, currentTick)) {
        player.setDynamicProperty(PLAYER_DP.SUSANOO_STAGE, 0);
        player.sendMessage("§7[Susanoo] §fĐã tắt do cạn Chakra!");
        return;
    }

    // Hiệu ứng tộc độ biến thể
    if (variant.speedAmp >= 0) {
        player.addEffect("speed", 40, { amplifier: variant.speedAmp, showParticles: false });
    } else if (stage >= 3) {
        player.addEffect("slowness", 40, { amplifier: 0, showParticles: false });
    }

    // MS Strain cho người chưa đạt EMS
    const shStage = Number(player.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0);
    if (shStage < 5) {
        const strain = Math.min(100, Number(player.getDynamicProperty(PLAYER_DP.MS_STRAIN) ?? 0) + stageDef.strainPerSec);
        player.setDynamicProperty(PLAYER_DP.MS_STRAIN, strain);
        if (strain >= 85) {
            player.addEffect("blindness", 40, { amplifier: 0, showParticles: false });
        }
    }

    if (!isLowMobileMode()) {
        try {
            player.dimension.spawnParticle("naruto:susanoo_aura", {
                x: player.location.x,
                y: player.location.y + 1.2,
                z: player.location.z
            });
        } catch {
            // Bỏ qua
        }
    }
}

export function registerSusanooHooks() {
    if (susanooHooksRegistered) return;
    susanooHooksRegistered = true;

    world.beforeEvents.entityHurt.subscribe((ev) => {
        const hurt = ev.hurtEntity;
        if (!hurt?.isValid || hurt.typeId !== "minecraft:player" || guardedSusanooHurt.has(hurt.id)) {
            return;
        }
        const stage = getPlayerSusanooStage(hurt);
        if (stage <= 0) return;

        const variant = getSusanooVariantDef(getPlayerSusanooVariant(hurt));
        const stageDef = getSusanooStageDef(stage);
        if (!variant || !stageDef) return;

        const rawDmg = Number(ev.damage ?? 0);
        if (rawDmg <= 0) return;

        const cause = String(ev.damageSource?.cause ?? "").toLowerCase();
        const attacker = ev.damageSource?.damagingEntity;
        const fromFront = attacker?.isValid ? isAttackFromFront(hurt, attacker.location) : true;

        // Khiên chặn đạn yếu ở cấp 2+
        if (cause === "projectile" && rawDmg < stageDef.blockProjectileUnder) {
            ev.cancel = true;
            return;
        }

        // Tính sát thương sau khi qua giáp Susanoo
        let reduction = stageDef.dmgReduction;
        if (variant.id === "itachi" && fromFront && (cause === "projectile" || cause === "magic")) {
            reduction = Math.max(reduction, variant.frontBlockReduction);
        }
        if (!fromFront) {
            // Đánh móc sau lưng xuyên giáp mạnh hơn (đặc biệt với Itachi)
            reduction = variant.id === "itachi" ? 0.0 : reduction * 0.45;
        }

        // Counterplay: Bát Môn 7+, Lôi / Thủy xuyên giáp mạnh rút mạnh susanoo_hp
        let shieldDmgMult = 1.0;
        if (attacker?.typeId === "minecraft:player" && getActiveGateLevel(attacker.id) >= 7) {
            shieldDmgMult = 2.0;
        } else if (cause === "lightning" || cause === "magic") {
            shieldDmgMult = 1.35;
        } else if (!fromFront) {
            shieldDmgMult = 1.5;
        }

        const reducedHpDmg = Math.max(0.5, rawDmg * (1 - reduction));
        const shieldLoss = Math.max(1, Math.round(rawDmg * 3.0 * shieldDmgMult));

        ev.cancel = true;
        system.run(() => {
            if (!hurt.isValid) return;
            const curShield = getPlayerSusanooHp(hurt);
            const nextShield = Math.max(0, curShield - shieldLoss);
            hurt.setDynamicProperty(PLAYER_DP.SUSANOO_HP, nextShield);

            if (variant.id === "itachi" && fromFront && (cause === "projectile" || cause === "magic")) {
                playSoundSafe(hurt, "random.anvil_land", { volume: 0.4, pitch: 1.75 });
                spawnParticleSafe(hurt.dimension, "naruto:shockwave_ring", { x: hurt.location.x, y: hurt.location.y + 1.1, z: hurt.location.z });
            }

            if (nextShield <= 0) {
                hurt.setDynamicProperty(PLAYER_DP.SUSANOO_STAGE, 0);
                breakCooldownMap.set(hurt.id, system.currentTick + SUSANOO_BREAK_COOLDOWN_TICKS);
                hurt.sendMessage(`${variant.colorCode}[Susanoo] §cGiáp đã bị phá vỡ! Hồi phục sau 15 giây.`);
                playSoundSafe(hurt, "random.glass", { volume: 1.0, pitch: 0.7 });
                spawnRing(hurt.dimension, "naruto:shockwave_ring", hurt.location, 3.0, 14, 0.7);
                spawnRing(hurt.dimension, "naruto:susanoo_aura", hurt.location, 2.5, 12, 1.0);
            }

            guardedSusanooHurt.add(hurt.id);
            try {
                hurt.applyDamage(reducedHpDmg, {
                    cause: ev.damageSource?.cause,
                    damagingEntity: attacker?.isValid ? attacker : undefined
                });
            } finally {
                guardedSusanooHurt.delete(hurt.id);
            }
        });
    });

    // Chặn hồi máu cho mục tiêu trúng Kiếm Totsuka (nếu API entityHeal khả dụng trong bản build 26.10)
    if (world.beforeEvents.entityHeal) {
        try {
            world.beforeEvents.entityHeal.subscribe((ev) => {
                if (ev.entity?.isValid && isTargetAntiHealed(ev.entity.id, system.currentTick)) {
                    ev.cancel = true;
                }
            });
        } catch {
            // An toàn fallback nếu API bị khóa
        }
    }

    world.afterEvents.playerLeave.subscribe((ev) => {
        breakCooldownMap.delete(ev.playerId);
        skillCooldownMap.delete(ev.playerId);
        kotoCooldownMap.delete(ev.playerId);
    });
}
