/**
 * Hệ thống Giai đoạn 8 (v1.12.1): 10 Boss Akatsuki (3 Phase), Bộ 30 Nhẫn Thuật Boss (telegraph + hồi chiêu), Drop Nhẫn & DNA
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0, @minecraft/server-ui@2.0.0)
 */

import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { PLAYER_DP } from "../config/constants.js";
import { addRyo } from "../currency.js";
import { consumeChakra } from "../chakra.js";
import { addEdoSoulToRoster } from "../edo/edo_system.js";
import { addNinjaXp } from "../rank.js";
import { giveItemSafely } from "../settings_ui.js";
import { spawnWhiteZetsuWave } from "../phase7/phase7_system.js";
import { parseJsonSafe } from "../utils/helpers.js";
import {
    playDimSoundSafe,
    playSoundSafe,
    spawnParticleSafe,
    spawnPillar,
    spawnRing,
    spawnSlashArc
} from "../utils/vfx.js";
import {
    AKATSUKI_BOSSES,
    AKATSUKI_BY_ENTITY,
    AKATSUKI_BY_ID,
    BOSS_ELEMENT_LABELS,
    resolveAkatsukiPhase,
    selectBossJutsu
} from "./phase8_data.js";

/**
 * @type {Map<string, {
 *   bossId: string,
 *   phase: number,
 *   nextSkillTick: number,
 *   revivedOnce: boolean,
 *   kamuiUntil: number,
 *   lastJutsuId: string,
 *   jutsuCooldowns: Record<string, number>,
 *   telegraphing: boolean
 * }>}
 */
const activeBossStates = new Map();
let phase8HooksRegistered = false;

function createBossState(bossId, initialDelayTicks = 80) {
    return {
        bossId,
        phase: 1,
        nextSkillTick: system.currentTick + initialDelayTicks,
        revivedOnce: false,
        kamuiUntil: 0,
        lastJutsuId: "",
        jutsuCooldowns: {},
        telegraphing: false
    };
}

export function getAkatsukiDefeatedList(player) {
    if (!player?.isValid) return [];
    const arr = parseJsonSafe(player.getDynamicProperty(PLAYER_DP.AKATSUKI_DEFEATED), []);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
}

function recordAkatsukiDefeat(player, bossDef) {
    if (!player?.isValid || !bossDef) return;
    const prevKills = Number(player.getDynamicProperty(PLAYER_DP.BOSS_KILLS) ?? 0);
    player.setDynamicProperty(PLAYER_DP.BOSS_KILLS, prevKills + 1);

    const defeated = new Set(getAkatsukiDefeatedList(player));
    const isFirstKill = !defeated.has(bossDef.id);
    defeated.add(bossDef.id);
    player.setDynamicProperty(PLAYER_DP.AKATSUKI_DEFEATED, JSON.stringify([...defeated]));

    addNinjaXp(player, bossDef.xpReward, true);
    const totalRyo = addRyo(player, bossDef.ryoReward);
    giveItemSafely(player, "naruto:dna_sample", 1);

    const soulRes = bossDef.soulId ? addEdoSoulToRoster(player, bossDef.soulId) : { ok: false };
    const soulNote = soulRes.ok
        ? ` §7· Mở linh hồn Edo: §e${soulRes.soul.name}`
        : "";

    playSoundSafe(player, "ui.toast.challenge_complete", { volume: 0.9, pitch: 1.0 });
    spawnRing(player.dimension, "naruto:sage_energy", player.location, 2.8, 14, 0.5);
    player.sendMessage(
        `§6[HẠ GỤC AKATSUKI] §f${bossDef.name} ${isFirstKill ? "§a(Lần đầu!)" : ""}` +
        ` §7— +${bossDef.xpReward} XP · +${bossDef.ryoReward} Ryo (Tổng: ${totalRyo}) · Tiến độ: §e${defeated.size}/10${soulNote}`
    );
}

function buildBossNameTag(bossDef, phase, hpRatio) {
    const pct = Math.max(0, Math.min(100, Math.round(hpRatio * 100)));
    const phaseColor = phase === 3 ? "§4" : phase === 2 ? "§6" : "§c";
    return `${bossDef.displayName} ${phaseColor}[P${phase} · ${pct}%]`;
}

export function spawnAkatsukiBoss(dim, pos, bossId) {
    const def = AKATSUKI_BY_ID[String(bossId ?? "").trim().toLowerCase()];
    if (!def || !dim) return null;
    try {
        const ent = dim.spawnEntity(def.entityId, {
            x: pos.x,
            y: pos.y + 0.25,
            z: pos.z
        });
        ent.nameTag = buildBossNameTag(def, 1, 1);
        activeBossStates.set(ent.id, createBossState(def.id, 80));
        spawnRing(dim, "naruto:amaterasu_flame", pos, 2.8, 14, 0.3);
        spawnPillar(dim, "naruto:susanoo_aura", pos, 3.8, 8, 0.45);
        playDimSoundSafe(dim, "mob.wither.spawn", pos, { volume: 0.75, pitch: 0.9 });
        return ent;
    } catch {
        return null;
    }
}

export function spawnAllAkatsukiBosses(player) {
    if (!player?.isValid) return 0;
    const base = player.location;
    let count = 0;
    AKATSUKI_BOSSES.forEach((b, idx) => {
        const angle = (idx / AKATSUKI_BOSSES.length) * Math.PI * 2;
        const pos = {
            x: base.x + Math.cos(angle) * 9,
            y: base.y,
            z: base.z + Math.sin(angle) * 9
        };
        if (spawnAkatsukiBoss(player.dimension, pos, b.id)) count += 1;
    });
    player.sendMessage(`§4[Akatsuki] §fĐã triệu hồi §e${count}/10 Boss Akatsuki §fxung quanh bạn!`);
    return count;
}

function broadcastNearby(dim, loc, radius, message) {
    try {
        for (const p of dim.getPlayers({ location: loc, maxDistance: radius })) {
            p.sendMessage(message);
        }
    } catch {
        // ignore
    }
}

function showNearbyActionBar(dim, loc, radius, text) {
    try {
        for (const p of dim.getPlayers({ location: loc, maxDistance: radius })) {
            p.onScreenDisplay?.setActionBar(text);
        }
    } catch {
        // ignore
    }
}

function applyKnockbackFrom(player, origin, strength, vertical = 0.38) {
    const px = player.location.x - origin.x;
    const pz = player.location.z - origin.z;
    const pl = Math.max(0.25, Math.hypot(px, pz));
    player.applyKnockback({ x: (px / pl) * strength, z: (pz / pl) * strength }, vertical);
}

function transitionBossPhase(ent, state, def, targetPhase) {
    state.phase = targetPhase;
    const phaseInfo = def.phases[targetPhase - 1];
    try {
        if (targetPhase === 2) ent.triggerEvent("naruto:enter_phase2");
        if (targetPhase === 3) ent.triggerEvent("naruto:enter_phase3");
    } catch {
        // ignore
    }

    const hp = ent.getComponent("health");
    const ratio = hp && hp.effectiveMax > 0 ? hp.currentValue / hp.effectiveMax : 0.5;
    ent.nameTag = buildBossNameTag(def, targetPhase, ratio);

    // Giai đoạn 3 đặc biệt cho Kakuzu & Hidan (tự hồi 1 lần nhỏ)
    if (targetPhase === 3 && !state.revivedOnce && (def.id === "kakuzu" || def.id === "hidan") && hp) {
        state.revivedOnce = true;
        const healAmt = def.id === "kakuzu" ? 30 : 24;
        hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + healAmt));
    }

    // Zetsu gọi thêm White Zetsu khi chuyển Phase 2 / 3
    if (def.id === "zetsu") {
        spawnWhiteZetsuWave(ent.dimension, ent.location, targetPhase === 2 ? 2 : 1, targetPhase === 3 ? 1 : 0, `akatsuki_minion:${ent.id}`);
    }

    const unlocked = (def.jutsus ?? []).filter((j) => j.unlockPhase === targetPhase);
    const unlockNote = unlocked.length > 0 ? ` §7(Mở khóa: §e${unlocked.map((j) => j.name).join(", ")}§7)` : "";

    spawnRing(ent.dimension, phaseInfo?.particle ?? "naruto:shockwave_ring", ent.location, 3.8, 16, 0.45);
    spawnPillar(ent.dimension, "naruto:amaterasu_flame", ent.location, 3.5, 8, 0.4);
    playDimSoundSafe(ent.dimension, "mob.enderdragon.growl", ent.location, { volume: 0.8, pitch: targetPhase === 3 ? 0.7 : 0.95 });
    broadcastNearby(
        ent.dimension,
        ent.location,
        36,
        `§4[${def.name}] §fChuyển sang §e${phaseInfo?.label ?? `Giai đoạn ${targetPhase}`}§f!${unlockNote}`
    );
}

function scheduleDelayedBlast(dim, pos, delayTicks, radius, dmg, particle, sound, bossEnt, extraEffect = null) {
    spawnParticleSafe(dim, particle, pos);
    spawnRing(dim, particle, pos, Math.max(1.5, radius * 0.55), 8, 0.25);
    playDimSoundSafe(dim, "random.fuse", pos, { volume: 0.65, pitch: 1.15 });
    system.runTimeout(() => {
        try {
            spawnRing(dim, particle, pos, radius * 0.75, 14, 0.35);
            spawnPillar(dim, particle, pos, 2.4, 6, 0.4);
            playDimSoundSafe(dim, sound, pos, { volume: 0.8, pitch: 0.95 });
            for (const p of dim.getPlayers({ location: pos, maxDistance: radius })) {
                if (!p?.isValid) continue;
                p.applyDamage(dmg, {
                    cause: "entityExplosion",
                    ...(bossEnt?.isValid ? { damagingEntity: bossEnt } : {})
                });
                if (extraEffect) extraEffect(p);
            }
        } catch {
            // ignore
        }
    }, delayTicks);
}

function executeJutsuEffect(ent, state, def, jutsu, targetPlayer, currentTick) {
    if (!ent?.isValid) return;
    const dim = ent.dimension;
    const loc = { x: ent.location.x, y: ent.location.y, z: ent.location.z };
    const phaseInfo = def.phases[state.phase - 1];
    const dmg = Math.max(4, Math.round(def.baseDamage * (phaseInfo?.damageMult ?? 1) * (jutsu.damageMult ?? 1) * 0.78));

    const targetLoc = targetPlayer?.isValid ? targetPlayer.location : loc;
    const dx = targetLoc.x - loc.x;
    const dz = targetLoc.z - loc.z;
    const dist = Math.max(0.25, Math.hypot(dx, dz));
    const dir = { x: dx / dist, y: 0, z: dz / dist };

    const radius = Math.min(14, Math.max(5, jutsu.range));
    const nearbyPlayers = dim.getPlayers({ location: loc, maxDistance: radius });

    spawnRing(dim, jutsu.particle ?? "naruto:shockwave_ring", loc, 2.8 + state.phase * 0.6, 14, 0.45);
    playDimSoundSafe(dim, jutsu.sound ?? "mob.wither.shoot", loc, { volume: 0.8, pitch: 1.0 });

    const elLabel = BOSS_ELEMENT_LABELS[jutsu.element] ?? jutsu.element;
    showNearbyActionBar(dim, loc, 28, `§4[${def.name} · P${state.phase}] §6[${elLabel}] §e${jutsu.name}!`);

    switch (jutsu.id) {
        // --- PAIN ---
        case "pain_shinra_tensei": {
            spawnRing(dim, "naruto:shockwave_ring", loc, 5.2, 18, 0.6);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 8 })) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    applyKnockbackFrom(p, loc, 1.9, 0.42);
                } catch { /* ignore */ }
            }
            break;
        }
        case "pain_bansho_tenin": {
            spawnRing(dim, "naruto:genjutsu_mist", loc, 6.0, 18, 0.8);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    applyKnockbackFrom(p, loc, -1.65, 0.35);
                    p.addEffect("slowness", 45, { amplifier: 1, showParticles: false });
                } catch { /* ignore */ }
            }
            break;
        }
        case "pain_chibaku_tensei": {
            spawnPillar(dim, "naruto:shockwave_ring", loc, 6.0, 14, 0.45);
            spawnRing(dim, "naruto:amaterasu_flame", loc, 6.5, 22, 0.9);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 11 })) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    applyKnockbackFrom(p, loc, -1.1, 0.72);
                    p.addEffect("nausea", 70, { amplifier: 0, showParticles: false });
                } catch { /* ignore */ }
            }
            break;
        }

        // --- KONAN ---
        case "konan_shikigami_dance": {
            spawnSlashArc(dim, "naruto:wind_slash", loc, dir, 3.8, 0.15, 1.3, 12);
            for (const p of nearbyPlayers) {
                try { p.applyDamage(dmg, { cause: "projectile", damagingEntity: ent }); } catch { /* ignore */ }
            }
            break;
        }
        case "konan_paper_storm": {
            spawnRing(dim, "naruto:wind_slash", loc, 4.8, 18, 1.0);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "projectile", damagingEntity: ent });
                    p.addEffect("slowness", 65, { amplifier: 1, showParticles: false });
                    p.addEffect("blindness", 55, { amplifier: 0, showParticles: false });
                } catch { /* ignore */ }
            }
            break;
        }
        case "konan_paper_person_of_god": {
            const basePos = { x: targetLoc.x, y: targetLoc.y + 0.3, z: targetLoc.z };
            for (let i = 0; i < 3; i += 1) {
                const off = { x: basePos.x + (i - 1) * 1.9, y: basePos.y, z: basePos.z + (i === 1 ? 1.4 : -0.7) };
                scheduleDelayedBlast(dim, off, 18 + i * 10, 3.6, Math.max(4, Math.round(dmg * 0.6)), "naruto:fire_orb", "random.explode", ent);
            }
            break;
        }

        // --- ITACHI ---
        case "itachi_fireball": {
            spawnSlashArc(dim, "naruto:fire_orb", loc, dir, 4.2, 0.1, 1.2, 12);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.setOnFire(4, true);
                } catch { /* ignore */ }
            }
            break;
        }
        case "itachi_amaterasu_tsukuyomi": {
            spawnPillar(dim, "naruto:amaterasu_flame", targetLoc, 4.5, 10, 0.4);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.setOnFire(5, true);
                    p.addEffect("blindness", 65, { amplifier: 0, showParticles: false });
                    p.addEffect("weakness", 60, { amplifier: 0, showParticles: false });
                } catch { /* ignore */ }
            }
            break;
        }
        case "itachi_yasaka_magatama": {
            try { ent.addEffect("resistance", 95, { amplifier: 1, showParticles: false }); } catch { /* ignore */ }
            spawnPillar(dim, "naruto:susanoo_aura", loc, 4.8, 12, 0.4);
            for (let i = 0; i < 3; i += 1) {
                const wavePos = { x: targetLoc.x + dir.x * (i - 1) * 1.4, y: targetLoc.y + 0.4, z: targetLoc.z + dir.z * (i - 1) * 1.4 };
                scheduleDelayedBlast(dim, wavePos, i * 10, 4.0, Math.max(4, Math.round(dmg * 0.52)), "naruto:amaterasu_flame", "mob.ghast.fireball", ent, (p) => {
                    try { p.setOnFire(4, true); } catch { /* ignore */ }
                });
            }
            break;
        }

        // --- KISAME ---
        case "kisame_water_shark": {
            spawnSlashArc(dim, "naruto:water_surge", loc, dir, 4.0, 0.1, 1.15, 12);
            for (const p of nearbyPlayers) {
                try {
                    consumeChakra(p, 20, currentTick);
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                } catch { /* ignore */ }
            }
            break;
        }
        case "kisame_water_prison": {
            spawnRing(dim, "naruto:water_surge", targetLoc, 3.2, 14, 0.9);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 9 })) {
                try {
                    consumeChakra(p, 25, currentTick);
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.addEffect("slowness", 80, { amplifier: 2, showParticles: false });
                } catch { /* ignore */ }
            }
            break;
        }
        case "kisame_great_shark_wave": {
            spawnRing(dim, "naruto:water_surge", loc, 6.2, 22, 0.75);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 10 })) {
                try {
                    consumeChakra(p, 40, currentTick);
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    applyKnockbackFrom(p, loc, 1.85, 0.4);
                } catch { /* ignore */ }
            }
            break;
        }

        // --- DEIDARA ---
        case "deidara_c1_spider": {
            scheduleDelayedBlast(dim, { x: targetLoc.x, y: targetLoc.y + 0.25, z: targetLoc.z }, 12, 3.8, dmg, "naruto:fire_orb", "random.explode", ent);
            break;
        }
        case "deidara_c2_dragon": {
            const p1 = { x: targetLoc.x + 1.2, y: targetLoc.y + 0.3, z: targetLoc.z };
            const p2 = { x: targetLoc.x - 1.5, y: targetLoc.y + 0.3, z: targetLoc.z + 1.1 };
            scheduleDelayedBlast(dim, p1, 6, 4.8, Math.round(dmg * 0.7), "naruto:fire_orb", "random.explode", ent);
            scheduleDelayedBlast(dim, p2, 18, 4.8, Math.round(dmg * 0.75), "naruto:shockwave_ring", "random.explode", ent, (p) => {
                try { p.addEffect("nausea", 55, { amplifier: 0, showParticles: false }); } catch { /* ignore */ }
            });
            break;
        }
        case "deidara_c4_karura": {
            const c4Pos = { x: targetLoc.x, y: targetLoc.y + 0.4, z: targetLoc.z };
            spawnPillar(dim, "naruto:genjutsu_mist", c4Pos, 5.5, 12, 0.45);
            scheduleDelayedBlast(dim, c4Pos, 10, 6.2, dmg, "naruto:fire_orb", "mob.wither.break_block", ent, (p) => {
                try {
                    p.addEffect("nausea", 95, { amplifier: 0, showParticles: false });
                    p.addEffect("poison", 70, { amplifier: 0, showParticles: true });
                } catch { /* ignore */ }
            });
            break;
        }

        // --- SASORI ---
        case "sasori_poison_senbon": {
            spawnSlashArc(dim, "naruto:genjutsu_mist", loc, dir, 4.0, 0.05, 1.35, 12);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "projectile", damagingEntity: ent });
                    p.addEffect("poison", 80, { amplifier: 0, showParticles: true });
                } catch { /* ignore */ }
            }
            break;
        }
        case "sasori_iron_sand_drizzle": {
            spawnRing(dim, "naruto:earth_dust", targetLoc, 4.5, 16, 1.2);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.addEffect("slowness", 65, { amplifier: 1, showParticles: false });
                    p.addEffect("weakness", 70, { amplifier: 0, showParticles: false });
                    p.addEffect("poison", 90, { amplifier: 0, showParticles: true });
                } catch { /* ignore */ }
            }
            break;
        }
        case "sasori_hundred_puppets": {
            try { ent.addEffect("speed", 80, { amplifier: 1, showParticles: false }); } catch { /* ignore */ }
            spawnRing(dim, "naruto:genjutsu_mist", loc, 5.5, 20, 0.65);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.addEffect("poison", 110, { amplifier: 1, showParticles: true });
                    p.addEffect("weakness", 70, { amplifier: 0, showParticles: false });
                } catch { /* ignore */ }
            }
            break;
        }

        // --- HIDAN ---
        case "hidan_scythe_sweep": {
            spawnSlashArc(dim, "naruto:slash_arc", loc, dir, 3.6, 0.0, 1.15, 12);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 7 })) {
                try { p.applyDamage(dmg, { cause: "entityAttack", damagingEntity: ent }); } catch { /* ignore */ }
            }
            break;
        }
        case "hidan_jashin_curse": {
            spawnRing(dim, "naruto:amaterasu_flame", loc, 4.2, 16, 0.25);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 9 })) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.addEffect("wither", 80, { amplifier: 0, showParticles: true });
                } catch { /* ignore */ }
            }
            break;
        }
        case "hidan_death_possess": {
            spawnSlashArc(dim, "naruto:slash_arc", loc, dir, 3.8, 0.0, 1.25, 12);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 8 })) {
                try {
                    p.applyDamage(Math.max(4, Math.round(dmg * 0.6)), { cause: "entityAttack", damagingEntity: ent });
                    p.addEffect("wither", 90, { amplifier: 1, showParticles: true });
                } catch { /* ignore */ }
            }
            system.runTimeout(() => {
                if (!ent?.isValid) return;
                try {
                    spawnSlashArc(dim, "naruto:gates_steam", ent.location, dir, 4.0, 0.1, 1.25, 12);
                    playDimSoundSafe(dim, "random.anvil_land", ent.location, { volume: 0.75, pitch: 0.8 });
                    for (const p of dim.getPlayers({ location: ent.location, maxDistance: 8 })) {
                        if (!p?.isValid) continue;
                        p.applyDamage(Math.max(4, Math.round(dmg * 0.65)), { cause: "entityAttack", damagingEntity: ent });
                    }
                } catch { /* ignore */ }
            }, 14);
            break;
        }

        // --- KAKUZU ---
        case "kakuzu_iron_skin": {
            try { ent.addEffect("resistance", 70, { amplifier: 0, showParticles: false }); } catch { /* ignore */ }
            spawnRing(dim, "naruto:earth_dust", loc, 3.4, 14, 0.55);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 7 })) {
                try {
                    p.applyDamage(dmg, { cause: "entityAttack", damagingEntity: ent });
                    applyKnockbackFrom(p, loc, 1.5, 0.35);
                } catch { /* ignore */ }
            }
            break;
        }
        case "kakuzu_false_darkness": {
            spawnRing(dim, "naruto:lightning_bolt", loc, 4.8, 16, 0.75);
            spawnSlashArc(dim, "naruto:fire_orb", loc, dir, 4.2, 0.2, 1.2, 12);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.setOnFire(4, true);
                } catch { /* ignore */ }
            }
            break;
        }
        case "kakuzu_five_hearts_fury": {
            spawnRing(dim, "naruto:fire_orb", loc, 5.2, 18, 0.45);
            spawnRing(dim, "naruto:lightning_bolt", loc, 4.6, 16, 0.95);
            spawnRing(dim, "naruto:wind_slash", loc, 5.8, 16, 1.35);
            for (const p of nearbyPlayers) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.setOnFire(3, true);
                    applyKnockbackFrom(p, loc, 1.75, 0.38);
                } catch { /* ignore */ }
            }
            break;
        }

        // --- ZETSU ---
        case "zetsu_spore_trap": {
            spawnRing(dim, "naruto:wood_leaf", loc, 4.4, 16, 0.5);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 10 })) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.addEffect("slowness", 75, { amplifier: 1, showParticles: false });
                    p.addEffect("poison", 60, { amplifier: 0, showParticles: true });
                } catch { /* ignore */ }
            }
            break;
        }
        case "zetsu_spore_army": {
            spawnWhiteZetsuWave(dim, loc, 2, 0, `akatsuki_minion:${ent.id}`);
            spawnRing(dim, "naruto:wood_leaf", loc, 4.0, 14, 0.4);
            for (const p of nearbyPlayers) {
                try { p.applyDamage(Math.max(3, Math.round(dmg * 0.65)), { cause: "magic", damagingEntity: ent }); } catch { /* ignore */ }
            }
            break;
        }
        case "zetsu_parasite_burst": {
            spawnWhiteZetsuWave(dim, loc, 0, 1, `akatsuki_minion:${ent.id}`);
            spawnRing(dim, "naruto:genjutsu_mist", loc, 5.2, 18, 0.65);
            for (const p of nearbyPlayers) {
                try {
                    consumeChakra(p, 25, currentTick);
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.addEffect("slowness", 70, { amplifier: 1, showParticles: false });
                } catch { /* ignore */ }
            }
            break;
        }

        // --- OBITO ---
        case "obito_kamui_phase": {
            state.kamuiUntil = currentTick + 26;
            if (targetPlayer?.isValid) {
                const view = targetPlayer.getViewDirection();
                const behindPos = {
                    x: targetPlayer.location.x - view.x * 2.2,
                    y: targetPlayer.location.y,
                    z: targetPlayer.location.z - view.z * 2.2
                };
                try { ent.teleport(behindPos); } catch { /* ignore */ }
                spawnRing(dim, "naruto:genjutsu_mist", behindPos, 2.2, 12, 0.8);
            }
            for (const p of dim.getPlayers({ location: ent.location, maxDistance: 6 })) {
                try { p.applyDamage(dmg, { cause: "magic", damagingEntity: ent }); } catch { /* ignore */ }
            }
            break;
        }
        case "obito_blast_wave_dance": {
            spawnRing(dim, "naruto:fire_orb", loc, 5.4, 22, 0.85);
            for (const p of dim.getPlayers({ location: loc, maxDistance: 7 })) {
                try {
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.setOnFire(4, true);
                    applyKnockbackFrom(p, loc, 1.35, 0.32);
                } catch { /* ignore */ }
            }
            break;
        }
        case "obito_void_suppression": {
            state.kamuiUntil = currentTick + 26;
            if (targetPlayer?.isValid) {
                const view = targetPlayer.getViewDirection();
                const behindPos = {
                    x: targetPlayer.location.x - view.x * 2.0,
                    y: targetPlayer.location.y,
                    z: targetPlayer.location.z - view.z * 2.0
                };
                try { ent.teleport(behindPos); } catch { /* ignore */ }
            }
            spawnRing(dim, "naruto:amaterasu_flame", ent.location, 5.5, 20, 0.65);
            spawnPillar(dim, "naruto:genjutsu_mist", ent.location, 4.5, 10, 0.5);
            for (const p of dim.getPlayers({ location: ent.location, maxDistance: 9 })) {
                try {
                    consumeChakra(p, 30, currentTick);
                    p.applyDamage(dmg, { cause: "magic", damagingEntity: ent });
                    p.addEffect("blindness", 45, { amplifier: 0, showParticles: false });
                    applyKnockbackFrom(p, ent.location, 1.6, 0.35);
                } catch { /* ignore */ }
            }
            break;
        }

        default: {
            for (const p of nearbyPlayers) {
                try { p.applyDamage(dmg, { cause: "magic", damagingEntity: ent }); } catch { /* ignore */ }
            }
            break;
        }
    }
}

function triggerBossJutsuCast(ent, state, def, jutsu, targetPlayer, currentTick) {
    if (!ent?.isValid || !jutsu) return;
    state.lastJutsuId = jutsu.id;
    state.jutsuCooldowns[jutsu.id] = currentTick + Math.round((jutsu.cooldownSec ?? 7) * 20);

    if (jutsu.telegraphTicks > 0) {
        state.telegraphing = true;
        spawnRing(ent.dimension, jutsu.particle ?? "naruto:amaterasu_flame", ent.location, 2.2, 10, 0.35);
        playDimSoundSafe(ent.dimension, "random.fuse", ent.location, { volume: 0.7, pitch: 1.2 });
        showNearbyActionBar(
            ent.dimension,
            ent.location,
            28,
            `§c[CẢNH BÁO · ${def.name}] §fĐang tụ ấn: §e${jutsu.name}!`
        );
        system.runTimeout(() => {
            state.telegraphing = false;
            if (!ent?.isValid) return;
            const hp = ent.getComponent("health");
            if (hp && hp.currentValue <= 0) return;
            const nextTarget = targetPlayer?.isValid
                ? targetPlayer
                : ent.dimension.getPlayers({ location: ent.location, maxDistance: 18 })[0];
            if (nextTarget?.isValid) {
                executeJutsuEffect(ent, state, def, jutsu, nextTarget, system.currentTick);
            }
        }, jutsu.telegraphTicks);
    } else {
        executeJutsuEffect(ent, state, def, jutsu, targetPlayer, currentTick);
    }
}

export function forceSetNearestAkatsukiPhase(player, phaseNum) {
    if (!player?.isValid) return { ok: false, reason: "Không hợp lệ." };
    const phase = Math.max(1, Math.min(3, phaseNum));
    const list = player.dimension.getEntities({
        location: player.location,
        maxDistance: 24,
        families: ["akatsuki"]
    });
    if (list.length === 0) return { ok: false, reason: "Không tìm thấy Boss Akatsuki nào trong 24 ô." };
    const boss = list[0];
    const def = AKATSUKI_BY_ENTITY[boss.typeId];
    if (!def) return { ok: false, reason: "Thực thể không phải Boss Akatsuki." };
    let state = activeBossStates.get(boss.id);
    if (!state) {
        state = createBossState(def.id, 60);
        activeBossStates.set(boss.id, state);
    }
    transitionBossPhase(boss, state, def, phase);
    return { ok: true, name: def.name, phase };
}

export function forceCastNearestAkatsukiJutsu(player, slotNumber = 1) {
    if (!player?.isValid) return { ok: false, reason: "Không hợp lệ." };
    const list = player.dimension.getEntities({
        location: player.location,
        maxDistance: 24,
        families: ["akatsuki"]
    });
    if (list.length === 0) return { ok: false, reason: "Không tìm thấy Boss Akatsuki nào trong 24 ô." };
    const boss = list[0];
    const def = AKATSUKI_BY_ENTITY[boss.typeId];
    if (!def || !Array.isArray(def.jutsus) || def.jutsus.length === 0) {
        return { ok: false, reason: "Boss không có danh sách Nhẫn thuật." };
    }
    let state = activeBossStates.get(boss.id);
    if (!state) {
        state = createBossState(def.id, 60);
        activeBossStates.set(boss.id, state);
    }
    const idx = Math.max(0, Math.min(def.jutsus.length - 1, Math.floor(slotNumber) - 1));
    const jutsu = def.jutsus[idx];
    triggerBossJutsuCast(boss, state, def, jutsu, player, system.currentTick);
    return { ok: true, name: def.name, jutsuName: jutsu.name, slot: idx + 1 };
}

export async function openAkatsukiHubMenu(player, consumeScrollCallback = null) {
    if (!player?.isValid) return;
    const defeated = new Set(getAkatsukiDefeatedList(player));
    const body =
        `§4Tiến độ Akatsuki: §e${defeated.size}/10 đã hạ\n` +
        `§7Mỗi Boss sở hữu §e3 Phase & 3 Nhẫn thuật riêng§7 (tổng 30 chiêu), rơi Nhẫn Akatsuki + Mẫu DNA:`;

    const form = new ActionFormData()
        .title("Đấu Trường Akatsuki (10 Boss)")
        .body(body);

    for (const b of AKATSUKI_BOSSES) {
        const mark = defeated.has(b.id) ? "§a[✓] " : "§c[!] ";
        form.button(`${mark}${b.name} (${b.maxHp} HP)\n§7${b.ringLabel} · ${b.title}`);
    }
    form.button("Đóng");

    const res = await form.show(player);
    if (res.canceled || res.selection === undefined || res.selection >= AKATSUKI_BOSSES.length) return;
    const pick = AKATSUKI_BOSSES[res.selection];
    if (consumeScrollCallback) consumeScrollCallback();

    const dir = player.getViewDirection();
    const pos = {
        x: player.location.x + dir.x * 6,
        y: player.location.y,
        z: player.location.z + dir.z * 6
    };
    const ent = spawnAkatsukiBoss(player.dimension, pos, pick.id);
    if (ent) {
        player.sendMessage(`§4[Akatsuki] §f${pick.name} đã xuất hiện! Hạ gục để nhận §e${pick.ringLabel} §fvà §aMẫu DNA§f.`);
    } else {
        player.sendMessage("§c[Akatsuki] §fKhông thể triệu hồi tại vị trí này.");
    }
}

export function getNearestAkatsukiInfo(player) {
    if (!player?.isValid) return null;
    const list = player.dimension.getEntities({ families: ["akatsuki"] });
    if (list.length === 0) return null;
    let best = null;
    let bestDist = Infinity;
    for (const ent of list) {
        const d = Math.hypot(ent.location.x - player.location.x, ent.location.z - player.location.z);
        if (d < bestDist) {
            bestDist = d;
            best = ent;
        }
    }
    if (!best) return null;
    const def = AKATSUKI_BY_ENTITY[best.typeId];
    const hp = best.getComponent("health");
    const hpPct = hp && hp.effectiveMax > 0 ? Math.round((hp.currentValue / hp.effectiveMax) * 100) : 100;
    const phase = activeBossStates.get(best.id)?.phase ?? resolveAkatsukiPhase(hpPct / 100);
    return {
        name: def?.name ?? best.typeId,
        distance: Math.round(bestDist),
        x: Math.round(best.location.x),
        z: Math.round(best.location.z),
        hpPct,
        phase
    };
}

export function processPhase8Tick(currentTick) {
    for (const [id, state] of [...activeBossStates.entries()]) {
        const ent = world.getEntity(id);
        if (!ent?.isValid) {
            activeBossStates.delete(id);
            continue;
        }
        const def = AKATSUKI_BY_ID[state.bossId];
        if (!def) {
            activeBossStates.delete(id);
            continue;
        }

        const hp = ent.getComponent("health");
        if (hp && hp.effectiveMax > 0) {
            if (hp.currentValue <= 0) {
                activeBossStates.delete(id);
                continue;
            }
            const ratio = hp.currentValue / hp.effectiveMax;
            const nextPhase = resolveAkatsukiPhase(ratio);
            if (nextPhase > state.phase) {
                transitionBossPhase(ent, state, def, nextPhase);
            } else {
                ent.nameTag = buildBossNameTag(def, state.phase, ratio);
            }
        }

        if (state.telegraphing || currentTick < state.nextSkillTick) continue;
        const targets = ent.dimension.getPlayers({ location: ent.location, maxDistance: 16 });
        if (targets.length === 0) continue;

        const target = targets[0];
        const dist = Math.hypot(target.location.x - ent.location.x, target.location.z - ent.location.z);
        const chosen = selectBossJutsu(def, state.phase, dist, state.lastJutsuId, currentTick, state.jutsuCooldowns);
        if (!chosen) continue;

        const globalGapTicks = state.phase === 3 ? 95 : state.phase === 2 ? 120 : 145;
        state.nextSkillTick = currentTick + globalGapTicks + (chosen.telegraphTicks ?? 0);
        triggerBossJutsuCast(ent, state, def, chosen, target, currentTick);
    }
}

export function registerPhase8Hooks() {
    if (phase8HooksRegistered) return;
    phase8HooksRegistered = true;

    // Đảm bảo boss tự động có state nếu spawn qua /summon hoặc trứng triệu hồi
    world.afterEvents.entitySpawn.subscribe((ev) => {
        const ent = ev.entity;
        if (!ent?.isValid) return;
        const def = AKATSUKI_BY_ENTITY[ent.typeId];
        if (!def || activeBossStates.has(ent.id)) return;
        activeBossStates.set(ent.id, createBossState(def.id, 80));
        ent.nameTag = buildBossNameTag(def, 1, 1);
    });

    // Hư vô Kamui của Obito (particle spawn dời qua system.run để tránh ghi thế giới trong beforeEvent)
    world.beforeEvents.entityHurt.subscribe((ev) => {
        const hurt = ev.hurtEntity;
        if (!hurt?.isValid) return;
        const def = AKATSUKI_BY_ENTITY[hurt.typeId];
        if (!def) return;
        const state = activeBossStates.get(hurt.id);
        if (state && def.id === "obito" && system.currentTick < state.kamuiUntil) {
            ev.cancel = true;
            const dim = hurt.dimension;
            const loc = { x: hurt.location.x, y: hurt.location.y, z: hurt.location.z };
            system.run(() => {
                spawnParticleSafe(dim, "naruto:genjutsu_mist", loc);
            });
        }
    });

    world.afterEvents.entityHurt.subscribe((ev) => {
        const hurt = ev.hurtEntity;
        if (!hurt?.isValid) return;
        const def = AKATSUKI_BY_ENTITY[hurt.typeId];
        if (!def) return;
        let state = activeBossStates.get(hurt.id);
        if (!state) {
            state = createBossState(def.id, 60);
            activeBossStates.set(hurt.id, state);
        }
        // Hidan Phase 2+: phản 25% sát thương
        const attacker = ev.damageSource?.damagingEntity;
        if (def.id === "hidan" && state.phase >= 2 && attacker?.isValid && attacker.typeId === "minecraft:player") {
            const refl = Math.max(1, Math.round((ev.damage ?? 0) * 0.25));
            try { attacker.applyDamage(refl, { cause: "magic", damagingEntity: hurt }); } catch { /* ignore */ }
        }
        const hp = hurt.getComponent("health");
        if (hp && hp.effectiveMax > 0) {
            const ratio = hp.currentValue / hp.effectiveMax;
            const nextPhase = resolveAkatsukiPhase(ratio);
            if (nextPhase > state.phase && hp.currentValue > 0) {
                transitionBossPhase(hurt, state, def, nextPhase);
            }
        }
    });

    world.afterEvents.entityDie.subscribe((ev) => {
        const dead = ev.deadEntity;
        if (!dead) return;
        const def = AKATSUKI_BY_ENTITY[dead.typeId];
        if (!def) return;
        activeBossStates.delete(dead.id);
        const killer = ev.damageSource?.damagingEntity;
        if (killer?.typeId === "minecraft:player") {
            recordAkatsukiDefeat(killer, def);
        }
    });
}
