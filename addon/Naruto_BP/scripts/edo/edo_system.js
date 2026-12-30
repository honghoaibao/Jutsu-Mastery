/**
 * Hệ thống Uế Thổ Chuyển Sinh (Edo Tensei) — Cấm Thuật Triệu Hồi & Khắc Chế
 * - Không hiến tế người chơi (chỉ nhận white_zetsu, zombie, skeleton <30% HP)
 * - Khóa tạm 15% Max Chakra (naruto:chakra_reserved)
 * - Tái tạo giấy tro 10% HP mỗi 3s; về 0 HP ngủ đông 15s (qua beforeEvents.entityHurt)
 * - 3 cách khắc chế: Phong Ấn (giải trừ), Amaterasu/Dung Độn (-80% hồi trong 8s), Hạ Caster
 * - Rủi ro phản chủ 20% sau 30s nếu Caster < Kage gọi tướng Kage/Huyền thoại
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0)
 */

import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { PLAYER_DP, WORLD_DP } from "../config/constants.js";
import { computeMaxChakra } from "../stats.js";
import { isLowMobileMode } from "../utils/helpers.js";
import { playDimSoundSafe, playSoundSafe, spawnParticleSafe, spawnPillar, spawnRing } from "../utils/vfx.js";
import { getPlayerJsonArray } from "../utils/storage.js";
import {
    EDO_BACKFIRE_CHANCE,
    EDO_BACKFIRE_DELAY_TICKS,
    EDO_HIBERNATE_TICKS,
    EDO_HOST_HP_RATIO,
    EDO_HOST_SEARCH_RADIUS,
    EDO_MAX_ROSTER,
    EDO_REGEN_INTERVAL_TICKS,
    EDO_REGEN_RATIO,
    EDO_RESERVED_CHAKRA_RATIO,
    EDO_SOULS,
    EDO_VALID_HOSTS,
    getEdoSoulDef,
    isHighTierEdoSoul
} from "./edo_data.js";

/** @type {Map<string, { entityId: string, ownerId: string, soulId: string, summonTick: number, hibernateUntil: number, burnUntil: number, rogue: boolean, backfireChecked: boolean, reservedAmount: number }>} */
const activeEdoMap = new Map();
/** @type {Set<string>} */
const guardedEdoHurt = new Set();

let edoHooksRegistered = false;

export function getEdoRoster(player) {
    return getPlayerJsonArray(player, PLAYER_DP.EDO_ROSTER)
        .map((id) => String(id).trim().toLowerCase())
        .filter((id) => Boolean(EDO_SOULS[id]))
        .slice(0, EDO_MAX_ROSTER);
}

export function addEdoSoulToRoster(player, soulId) {
    const def = getEdoSoulDef(soulId);
    if (!def) return { ok: false, reason: "Linh hồn không hợp lệ." };
    const roster = getEdoRoster(player);
    if (roster.includes(def.id)) {
        return { ok: false, reason: `${def.name} đã có trong danh sách.` };
    }
    if (roster.length >= EDO_MAX_ROSTER) {
        roster.shift(); // Thay thế mẫu cũ nhất để giữ tối đa 3
    }
    roster.push(def.id);
    player.setDynamicProperty(PLAYER_DP.EDO_ROSTER, JSON.stringify(roster));
    return { ok: true, soul: def, roster };
}

export function findValidEdoHost(player) {
    const nearby = player.dimension.getEntities({
        location: player.location,
        maxDistance: EDO_HOST_SEARCH_RADIUS,
        excludeTypes: ["minecraft:player", "minecraft:item", "minecraft:xp_orb"]
    });
    for (const ent of nearby) {
        if (!ent.isValid || !EDO_VALID_HOSTS.has(ent.typeId)) continue;
        const hp = ent.getComponent("health");
        if (hp && hp.currentValue > 0 && hp.currentValue <= hp.effectiveMax * EDO_HOST_HP_RATIO) {
            return ent;
        }
    }
    return null;
}

export function releaseEdoForPlayer(player, reasonText = "Đã giải ấn Uế Thổ Chuyển Sinh.") {
    if (!player?.isValid) return false;
    const activeId = String(player.getDynamicProperty(PLAYER_DP.EDO_ACTIVE_ID) ?? "");
    const record = activeId ? activeEdoMap.get(activeId) : null;
    if (record) {
        const ent = world.getEntity(record.entityId);
        if (ent?.isValid) {
            try {
                spawnParticleSafe(ent.dimension, "naruto:edo_ash", {
                    x: ent.location.x,
                    y: ent.location.y + 1.0,
                    z: ent.location.z
                });
                spawnRing(ent.dimension, "naruto:edo_ash", ent.location, 2.2, 12, 0.5);
                playDimSoundSafe(ent.dimension, "beacon.deactivate", ent.location, { volume: 0.7, pitch: 0.9 });
                ent.remove();
            } catch {
                // Bỏ qua
            }
        }
        const curReserved = Number(player.getDynamicProperty(PLAYER_DP.CHAKRA_RESERVED) ?? 0);
        player.setDynamicProperty(PLAYER_DP.CHAKRA_RESERVED, Math.max(0, curReserved - record.reservedAmount));
        activeEdoMap.delete(activeId);
    }
    player.setDynamicProperty(PLAYER_DP.EDO_ACTIVE_ID, "");
    computeMaxChakra(player);
    player.sendMessage(`§7[Uế Thổ] §f${reasonText}`);
    return Boolean(record);
}

export function summonEdoSoul(player, soulId, currentTick = system.currentTick, bypassHost = false) {
    if (!player?.isValid) return false;
    if (world.getDynamicProperty(WORLD_DP.EDO_ENABLED) === false) {
        player.sendMessage("§c[Uế Thổ] §fAdmin đã tắt Uế Thổ Chuyển Sinh trên thế giới này.");
        return false;
    }
    const existingId = String(player.getDynamicProperty(PLAYER_DP.EDO_ACTIVE_ID) ?? "");
    if (existingId && activeEdoMap.has(existingId)) {
        player.sendMessage("§c[Uế Thổ] §fMỗi Ninja chỉ được duy trì tối đa §e1 Tướng Uế Thổ§f. Hãy giải ấn trước!");
        return false;
    }
    const soulDef = getEdoSoulDef(soulId);
    if (!soulDef) {
        player.sendMessage("§c[Uế Thổ] §fMẫu linh hồn không tồn tại.");
        return false;
    }

    let spawnLoc = {
        x: player.location.x + 2,
        y: player.location.y,
        z: player.location.z
    };
    if (!bypassHost) {
        const host = findValidEdoHost(player);
        if (!host) {
            player.sendMessage("§c[Uế Thổ] §fCần 1 vật chứa (§ewhite_zetsu / zombie / skeleton§f) còn §e<30% HP§f trong bán kính §e5 ô§f!");
            return false;
        }
        spawnLoc = { x: host.location.x, y: host.location.y, z: host.location.z };
        host.remove();
    }

    // Hiệu ứng trận pháp tro 2s rồi xuất hiện
    player.sendMessage(`§8[Uế Thổ Chuyển Sinh] §fĐang khắc trận pháp triệu hồi §e${soulDef.name}§f...`);
    playSoundSafe(player, "mob.wither.spawn", { volume: 0.6, pitch: 0.7 });
    spawnRing(player.dimension, "naruto:edo_ash", spawnLoc, 2.4, 14, 0.25);
    spawnPillar(player.dimension, "naruto:edo_ash", spawnLoc, 2.8, 6, 0.8);

    system.runTimeout(() => {
        if (!player.isValid) return;
        let edoEnt;
        try {
            edoEnt = player.dimension.spawnEntity("naruto:edo_ninja", spawnLoc);
        } catch {
            player.sendMessage("§c[Uế Thổ] §fKhông thể triệu hồi entity naruto:edo_ninja.");
            return;
        }
        edoEnt.nameTag = `§8[Edo] §f${soulDef.name}`;
        edoEnt.addTag(`edo_owner:${player.id}`);
        edoEnt.addTag(`edo_soul:${soulDef.id}`);

        // Khóa tạm 15% Max Chakra gốc
        const baseMax = Number(player.getDynamicProperty(PLAYER_DP.MAX_CHAKRA) ?? 100);
        const reservedAmount = Math.max(10, Math.round(baseMax * EDO_RESERVED_CHAKRA_RATIO));
        const curReserved = Number(player.getDynamicProperty(PLAYER_DP.CHAKRA_RESERVED) ?? 0);
        player.setDynamicProperty(PLAYER_DP.CHAKRA_RESERVED, curReserved + reservedAmount);
        player.setDynamicProperty(PLAYER_DP.EDO_ACTIVE_ID, edoEnt.id);
        computeMaxChakra(player);

        activeEdoMap.set(edoEnt.id, {
            entityId: edoEnt.id,
            ownerId: player.id,
            soulId: soulDef.id,
            summonTick: system.currentTick,
            hibernateUntil: 0,
            burnUntil: 0,
            rogue: false,
            backfireChecked: false,
            reservedAmount
        });
        spawnRing(player.dimension, "naruto:shockwave_ring", spawnLoc, 2.6, 12, 0.35);
        playDimSoundSafe(player.dimension, "beacon.activate", spawnLoc, { volume: 0.75, pitch: 0.85 });
        player.sendMessage(`§a[Uế Thổ] §fTriệu hồi §e${soulDef.name}§f thành công! (Khóa tạm §b${reservedAmount} Chakra§f tối đa).`);
    }, 40);
    return true;
}

/**
 * Khắc chế #2: Đốt bằng Amaterasu / Dung Độn / Bijuudama (-80% hồi trong 8s)
 */
export function applyEdoRegenBurn(entityId, currentTick = system.currentTick) {
    const rec = activeEdoMap.get(entityId);
    if (rec) {
        rec.burnUntil = currentTick + 160; // 8s
        return true;
    }
    return false;
}

/**
 * Khắc chế #1: Phong Ấn Thuật / Kiếm Totsuka / Bijuu Seal Scroll
 */
export function sealEdoEntity(entityId, sealerPlayer) {
    const rec = activeEdoMap.get(entityId);
    if (!rec) return false;
    const owner = world.getPlayers().find((p) => p.id === rec.ownerId);
    const ent = world.getEntity(entityId);
    if (ent?.isValid) {
        try {
            spawnParticleSafe(ent.dimension, "naruto:edo_ash", {
                x: ent.location.x,
                y: ent.location.y + 1.0,
                z: ent.location.z
            });
            spawnRing(ent.dimension, "naruto:chakra_aura", ent.location, 2.2, 12, 0.5);
            spawnPillar(ent.dimension, "naruto:sage_energy", ent.location, 3.0, 6, 0.6);
            playDimSoundSafe(ent.dimension, "beacon.power", ent.location, { volume: 0.85, pitch: 1.5 });
            ent.remove();
        } catch {
            // Bỏ qua
        }
    }
    if (owner?.isValid) {
        const curReserved = Number(owner.getDynamicProperty(PLAYER_DP.CHAKRA_RESERVED) ?? 0);
        owner.setDynamicProperty(PLAYER_DP.CHAKRA_RESERVED, Math.max(0, curReserved - rec.reservedAmount));
        owner.setDynamicProperty(PLAYER_DP.EDO_ACTIVE_ID, "");
        computeMaxChakra(owner);
        owner.sendMessage("§c[Uế Thổ] §fTướng Uế Thổ của bạn đã bị §ePhong Ấn Hoàn Toàn§f!");
    }
    activeEdoMap.delete(entityId);
    sealerPlayer?.sendMessage("§a[Phong Ấn] §fĐã giải trừ Uế Thổ Chuyển Sinh thành công!");
    return true;
}

export async function openEdoMenu(player) {
    if (!player?.isValid) return;
    const enabled = world.getDynamicProperty(WORLD_DP.EDO_ENABLED) !== false;
    const roster = getEdoRoster(player);
    const activeId = String(player.getDynamicProperty(PLAYER_DP.EDO_ACTIVE_ID) ?? "");
    const activeRec = activeId ? activeEdoMap.get(activeId) : null;

    let body = `Trạng thái hệ thống: ${enabled ? "§aĐang bật" : "§cAdmin đã tắt"}\n`;
    body += `Linh hồn đã lưu: §e${roster.length}/${EDO_MAX_ROSTER}§f\n`;
    if (activeRec) {
        const sd = getEdoSoulDef(activeRec.soulId);
        body += `\nĐang triệu hồi: §a${sd?.name ?? activeRec.soulId}§f (Khóa ${activeRec.reservedAmount} Max Chakra)`;
    } else {
        body += "\nHiện không duy trì Uế Thổ nào.\nCần white_zetsu/zombie/skeleton <30% HP trong 5 ô.";
    }

    const form = new ActionFormData()
        .title("Uế Thổ Chuyển Sinh (Edo Tensei)")
        .body(body);
    if (activeRec) {
        form.button("§cGiải Ấn / Thu Hồi Uế Thổ");
    }
    for (const id of roster) {
        const sd = getEdoSoulDef(id);
        form.button(`Triệu hồi ${sd?.name ?? id}\n§7${sd?.sourceGroup ?? ""} · ${sd?.tier?.toUpperCase() ?? ""}`);
    }
    form.button("Đóng");

    const res = await form.show(player);
    if (res.canceled) return;
    let idx = res.selection ?? 0;
    if (activeRec) {
        if (idx === 0) {
            releaseEdoForPlayer(player);
            return;
        }
        idx -= 1;
    }
    if (idx < roster.length) {
        summonEdoSoul(player, roster[idx], system.currentTick, false);
    }
}

export function processEdoTick(currentTick) {
    for (const [id, rec] of [...activeEdoMap.entries()]) {
        const ent = world.getEntity(id);
        if (!ent?.isValid) {
            const owner = world.getPlayers().find((p) => p.id === rec.ownerId);
            if (owner?.isValid) {
                const curRes = Number(owner.getDynamicProperty(PLAYER_DP.CHAKRA_RESERVED) ?? 0);
                owner.setDynamicProperty(PLAYER_DP.CHAKRA_RESERVED, Math.max(0, curRes - rec.reservedAmount));
                owner.setDynamicProperty(PLAYER_DP.EDO_ACTIVE_ID, "");
                computeMaxChakra(owner);
            }
            activeEdoMap.delete(id);
            continue;
        }

        const soulDef = getEdoSoulDef(rec.soulId);
        // Rủi ro phản chủ sau 30s
        if (!rec.backfireChecked && currentTick - rec.summonTick >= EDO_BACKFIRE_DELAY_TICKS) {
            rec.backfireChecked = true;
            const owner = world.getPlayers().find((p) => p.id === rec.ownerId);
            const ownerRank = Number(owner?.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0);
            if (ownerRank < 5 && isHighTierEdoSoul(soulDef) && Math.random() < EDO_BACKFIRE_CHANCE) {
                rec.rogue = true;
                ent.nameTag = `§4[Phản Chủ] §c${soulDef?.name ?? "Edo"}`;
                try { ent.triggerEvent("naruto:set_hostile"); } catch { /* ignore */ }
                owner?.sendMessage(`§4[PHẢN CHỦ!] §c${soulDef?.name} đã tự giải trói khế ước và quay lại tấn công bạn!`);
            }
        }

        // Hết thời gian ngủ đông 15s -> hồi sinh
        if (rec.hibernateUntil > 0 && currentTick >= rec.hibernateUntil) {
            rec.hibernateUntil = 0;
            try { ent.triggerEvent("naruto:exit_hibernate"); } catch { /* ignore */ }
            const hp = ent.getComponent("health");
            if (hp) hp.setCurrentValue(Math.max(10, Math.round(hp.effectiveMax * 0.50)));
            ent.nameTag = `${rec.rogue ? "§4[Phản Chủ] §c" : "§8[Edo] §f"}${soulDef?.name ?? "Edo"}`;
        }

        // Tái tạo giấy tro mỗi 3s
        if (rec.hibernateUntil === 0 && currentTick % EDO_REGEN_INTERVAL_TICKS === 0) {
            const hp = ent.getComponent("health");
            if (hp && hp.currentValue < hp.effectiveMax) {
                const factor = currentTick < rec.burnUntil ? 0.20 : 1.0; // Amaterasu/Dung giảm 80%
                const gain = Math.max(1, Math.round(hp.effectiveMax * EDO_REGEN_RATIO * factor));
                hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + gain));
                if (!isLowMobileMode()) {
                    try {
                        ent.dimension.spawnParticle("naruto:edo_ash", {
                            x: ent.location.x,
                            y: ent.location.y + 1.0,
                            z: ent.location.z
                        });
                    } catch {
                        // Bỏ qua
                    }
                }
            }
        }
    }
}

export function registerEdoHooks() {
    if (edoHooksRegistered) return;
    edoHooksRegistered = true;

    // Không chết ngay khi tụt về 0 HP -> ngủ đông 15s
    world.beforeEvents.entityHurt.subscribe((ev) => {
        const ent = ev.hurtEntity;
        if (!ent?.isValid || ent.typeId !== "naruto:edo_ninja" || guardedEdoHurt.has(ent.id)) return;
        const rec = activeEdoMap.get(ent.id);
        if (!rec) return;

        const hp = ent.getComponent("health");
        if (!hp) return;

        // Đang ngủ đông -> chỉ Phong Ấn mới giải trừ được
        if (rec.hibernateUntil > 0) {
            ev.cancel = true;
            return;
        }
        if (hp.currentValue - ev.damage <= 0) {
            ev.cancel = true;
            rec.hibernateUntil = system.currentTick + EDO_HIBERNATE_TICKS;
            system.run(() => {
                if (!ent.isValid) return;
                try { ent.triggerEvent("naruto:enter_hibernate"); } catch { /* ignore */ }
                const soulDef = getEdoSoulDef(rec.soulId);
                ent.nameTag = `§7[Tro Tàn 15s] ${soulDef?.name ?? "Edo"}`;
                hp.setCurrentValue(1);
                try {
                    ent.dimension.spawnParticle("naruto:edo_ash", ent.location);
                } catch {
                    // Bỏ qua
                }
            });
        }
    });

    // Giảm hồi máu 80% khi bị đốt Amaterasu/Dung Độn (nếu có entityHeal beforeEvent)
    if (world.beforeEvents.entityHeal) {
        try {
            world.beforeEvents.entityHeal.subscribe((ev) => {
                const ent = ev.entity;
                if (!ent?.isValid || ent.typeId !== "naruto:edo_ninja") return;
                const rec = activeEdoMap.get(ent.id);
                if (rec && system.currentTick < rec.burnUntil) {
                    ev.cancel = true;
                }
            });
        } catch {
            // An toàn fallback
        }
    }

    // Khắc chế #3: Caster chết -> giải trừ Uế Thổ
    world.afterEvents.entityDie.subscribe((ev) => {
        const dead = ev.deadEntity;
        if (dead?.typeId === "minecraft:player") {
            releaseEdoForPlayer(dead, "Uế Thổ đã tan rã do người thi triển bị hạ gục.");
        }
    });

    world.afterEvents.playerLeave.subscribe((ev) => {
        for (const [id, rec] of [...activeEdoMap.entries()]) {
            if (rec.ownerId === ev.playerId) {
                const ent = world.getEntity(id);
                if (ent?.isValid) {
                    try { ent.remove(); } catch { /* ignore */ }
                }
                activeEdoMap.delete(id);
            }
        }
    });
}
