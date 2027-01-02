/**
 * Bách khoa & Thực thi 26 Nhẫn Thuật Giai Đoạn 6:
 * - Thể Thuật & Bát Môn (4)
 * - Ảo Thuật & Y Thuật (4)
 * - Huyết Kế & Đồng Thuật (7)
 * - Susanoo, Uế Thổ & Phong Ấn (5)
 * - 6 Chiêu Độc Quyền Gia Tộc (6)
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0)
 */

import { system, world } from "@minecraft/server";
import { PLAYER_DP, WORLD_DP } from "../config/constants.js";
import { consumeChakra, markCombatActivity, restoreChakra } from "../chakra.js";
import { isLowMobileMode } from "../utils/helpers.js";
import {
    playDimSoundSafe,
    playSoundSafe,
    spawnCastSealBurst,
    spawnHelixBeam,
    spawnParticleSafe,
    spawnPillar,
    spawnRing,
    spawnSlashArc
} from "../utils/vfx.js";
import {
    activateHundredHealings,
    cycleEightGates,
    getActiveGateLevel,
    getActiveSageInfo,
    hasPlayerKekkei
} from "../bloodlines/bloodline_system.js";
import {
    castSusanooSignatureSkill,
    cycleSusanooStage,
    getPlayerSusanooHp,
    markTargetTotsukaAntiHeal
} from "../susanoo/susanoo_system.js";
import {
    applyEdoRegenBurn,
    getEdoRoster,
    releaseEdoForPlayer,
    sealEdoEntity,
    summonEdoSoul
} from "../edo/edo_system.js";
import { placeTemporaryBlock } from "../jutsus/temp_blocks.js";

/** Định nghĩa metadata 26 chiêu Phase 6 (gộp vào JUTSU_REGISTRY -> tổng 52 chiêu) */
export const PHASE6_JUTSU_DEFS = {
    // --- Thể thuật & Bát Môn ---
    "naruto:lion_barrage": {
        id: "naruto:lion_barrage", name: "Sư Tử Liên Đạn", element: "none", category: "taijutsu",
        chakraCost: 25, cooldownTicks: 140, minRank: 1, baseDamage: 11,
        desc: "Hất tung kẻ địch rồi dậm mạnh xuống đất (11 dmg)."
    },
    "naruto:eight_gates_toggle": {
        id: "naruto:eight_gates_toggle", name: "Bát Môn Độn Giáp", element: "none", category: "taijutsu",
        chakraCost: 15, cooldownTicks: 40, minRank: 2, baseDamage: 0,
        desc: "Chuyển Cổng 1 -> 8. Cổng 7 mở Trú Hổ; Cổng 8 bùng nổ 20s rồi kiệt quệ."
    },
    "naruto:hirudora": {
        id: "naruto:hirudora", name: "Trú Hổ (Hirudora)", element: "none", category: "taijutsu",
        chakraCost: 80, cooldownTicks: 360, minRank: 3, baseDamage: 24,
        desc: "Sóng xung kích trắng (Môn 7+, phá mạnh khiên Susanoo)."
    },
    "naruto:gentle_fist_64": {
        id: "naruto:gentle_fist_64", name: "Bát Quái 64 Chưởng", element: "none", category: "clan",
        chakraCost: 45, cooldownTicks: 240, minRank: 2, baseDamage: 12,
        desc: "Hyuga: Rút 40 Chakra địch & khóa chiêu nhẹ trong 2s."
    },

    // --- Ảo thuật & Y thuật ---
    "naruto:hell_viewing": {
        id: "naruto:hell_viewing", name: "Nại Lạc Kiến Thuật", element: "yin", category: "genjutsu",
        chakraCost: 35, cooldownTicks: 240, minRank: 2, baseDamage: 4,
        desc: "Gây Mù / Tối / Chóng mặt 5s (2.5s PvP)."
    },
    "naruto:kai_release": {
        id: "naruto:kai_release", name: "Giải Thuật (Kai)", element: "none", category: "genjutsu",
        chakraCost: 15, cooldownTicks: 120, minRank: 1, baseDamage: 0,
        desc: "Xóa Ảo thuật/Mù/Chậm nhẹ và thu hồi Uế Thổ nếu đang gọi."
    },
    "naruto:mystical_palm": {
        id: "naruto:mystical_palm", name: "Chưởng Tiên Thuật", element: "yang", category: "medical",
        chakraCost: 35, cooldownTicks: 200, minRank: 1, baseDamage: 0,
        desc: "Hồi +6 HP (tăng mạnh theo chỉ số Y thuật MED)."
    },
    "naruto:hundred_healings": {
        id: "naruto:hundred_healings", name: "Bách Hào Chi Thuật", element: "yang", category: "medical",
        chakraCost: 10, cooldownTicks: 1200, minRank: 4, baseDamage: 0,
        desc: "Tiêu 60 ấn Bách Hào: Regeneration III 15s + tăng sức mạnh."
    },

    // --- Huyết Kế & Đồng Thuật ---
    "naruto:amaterasu": {
        id: "naruto:amaterasu", name: "Amaterasu", element: "fire", category: "bloodline",
        chakraCost: 65, cooldownTicks: 320, minRank: 3, baseDamage: 18,
        desc: "Mangekyo: Lửa đen thiêu đốt lâu & giảm 80% hồi máu Edo Tensei trong 8s."
    },
    "naruto:tsukuyomi": {
        id: "naruto:tsukuyomi", name: "Tsukuyomi", element: "yin", category: "bloodline",
        chakraCost: 70, cooldownTicks: 400, minRank: 3, baseDamage: 14,
        desc: "Mangekyo: Ảo thuật cực hạn gây choáng & suy nhược nặng."
    },
    "naruto:shinra_tensei": {
        id: "naruto:shinra_tensei", name: "Thần La Thiên Chinh", element: "none", category: "bloodline",
        chakraCost: 60, cooldownTicks: 260, minRank: 4, baseDamage: 16,
        desc: "Rinnegan: Đẩy lùi toàn bộ kẻ địch bán kính 9 ô."
    },
    "naruto:bansho_tenin": {
        id: "naruto:bansho_tenin", name: "Vạn Tượng Thiên Dẫn", element: "none", category: "bloodline",
        chakraCost: 45, cooldownTicks: 200, minRank: 4, baseDamage: 8,
        desc: "Rinnegan: Hút mục tiêu về phía trước mặt."
    },
    "naruto:wood_prison": {
        id: "naruto:wood_prison", name: "Mộc Độn: Tứ Trụ Lao", element: "mokuton", category: "bloodline",
        chakraCost: 50, cooldownTicks: 240, minRank: 2, baseDamage: 9,
        desc: "Trói kẻ địch bằng cột gỗ tạm thời & hồi nhẹ bản thân."
    },
    "naruto:ice_mirror": {
        id: "naruto:ice_mirror", name: "Băng Độn: Ma Kính", element: "hyoton", category: "bloodline",
        chakraCost: 48, cooldownTicks: 220, minRank: 2, baseDamage: 13,
        desc: "Bắn kim băng làm chậm mạnh (+25% dmg trong Bão tuyết)."
    },
    "naruto:lava_orb": {
        id: "naruto:lava_orb", name: "Dung Độn: Hỏa Viêm Cầu", element: "yoton", category: "bloodline",
        chakraCost: 52, cooldownTicks: 240, minRank: 2, baseDamage: 16,
        desc: "Cầu dung nham bỏng mạnh, khắc chế Edo (+30% khi Núi lửa phun)."
    },

    // --- Susanoo, Edo & Phong Ấn ---
    "naruto:susanoo_toggle": {
        id: "naruto:susanoo_toggle", name: "Kích Hoạt Susanoo", element: "none", category: "susanoo",
        chakraCost: 15, cooldownTicks: 40, minRank: 3, baseDamage: 0,
        desc: "Chuyển Cấp Susanoo 1 -> 4 (tùy biến thể đã khắc ấn)."
    },
    "naruto:susanoo_skill": {
        id: "naruto:susanoo_skill", name: "Tuyệt Kỹ Susanoo", element: "none", category: "susanoo",
        chakraCost: 50, cooldownTicks: 220, minRank: 3, baseDamage: 22,
        desc: "Tsukumo/Koto, Totsuka/Yasaka, Kagutsuchi/Indra, Song Kiếm/Tengai."
    },
    "naruto:edo_tensei_cast": {
        id: "naruto:edo_tensei_cast", name: "Uế Thổ Chuyển Sinh", element: "none", category: "edo",
        chakraCost: 75, cooldownTicks: 400, minRank: 3, baseDamage: 0,
        desc: "Triệu hồi linh hồn đầu tiên từ Edo Roster lên vật chứa mob yếu <30% HP."
    },
    "naruto:edo_release": {
        id: "naruto:edo_release", name: "Giải Ấn Uế Thổ", element: "none", category: "edo",
        chakraCost: 5, cooldownTicks: 60, minRank: 1, baseDamage: 0,
        desc: "Thu hồi Tướng Uế Thổ và giải khóa 15% Max Chakra."
    },
    "naruto:seal_bind": {
        id: "naruto:seal_bind", name: "Phong Ấn Thuật", element: "none", category: "edo",
        chakraCost: 40, cooldownTicks: 200, minRank: 2, baseDamage: 6,
        desc: "Trói mục tiêu và giải trừ hoàn toàn Uế Thổ Chuyển Sinh."
    },

    // --- 6 Chiêu Độc Quyền Gia Tộc ---
    "naruto:shadow_possession": {
        id: "naruto:shadow_possession", name: "Ảnh Chân Tự Chi Thuật", element: "yin", category: "clan",
        chakraCost: 35, cooldownTicks: 220, minRank: 1, baseDamage: 6,
        desc: "Nara: Khóa chân kẻ địch phía trước trong 4s (+20% khi đêm/bóng tối)."
    },
    "naruto:expansion_punch": {
        id: "naruto:expansion_punch", name: "Bội Hóa Quyền", element: "yang", category: "clan",
        chakraCost: 35, cooldownTicks: 200, minRank: 1, baseDamage: 15,
        desc: "Akimichi: Cú đấm khổng lồ đánh văng cực mạnh."
    },
    "naruto:mind_disturb": {
        id: "naruto:mind_disturb", name: "Tâm Loạn Thân Chi Thuật", element: "yin", category: "clan",
        chakraCost: 40, cooldownTicks: 240, minRank: 1, baseDamage: 5,
        desc: "Yamanaka: Gây rối loạn & suy yếu địch diện rộng."
    },
    "naruto:insect_swarm": {
        id: "naruto:insect_swarm", name: "Ký Hoại Trùng Quần", element: "none", category: "clan",
        chakraCost: 38, cooldownTicks: 220, minRank: 1, baseDamage: 9,
        desc: "Aburame: Thả bọ ký sinh hút Chakra địch & gây độc."
    },
    "naruto:fang_over_fang": {
        id: "naruto:fang_over_fang", name: "Nha Thông Nha", element: "none", category: "clan",
        chakraCost: 32, cooldownTicks: 180, minRank: 1, baseDamage: 14,
        desc: "Inuzuka: Lao xoáy xuyên qua mục tiêu phía trước."
    },
    "naruto:bone_dance": {
        id: "naruto:bone_dance", name: "Thiết Tuyến Hoa Vũ", element: "none", category: "clan",
        chakraCost: 38, cooldownTicks: 220, minRank: 1, baseDamage: 13,
        desc: "Kaguya: Quét gai xương quanh thân gây sát thương & chảy máu."
    }
};

function findFrontTargets(player, range = 8, radius = 3.5) {
    const dir = player.getViewDirection();
    const center = {
        x: player.location.x + dir.x * (range * 0.5),
        y: player.location.y + 1.0,
        z: player.location.z + dir.z * (range * 0.5)
    };
    return player.dimension.getEntities({
        location: center,
        maxDistance: Math.max(radius, range * 0.55),
        excludeTypes: ["minecraft:item", "minecraft:xp_orb", "minecraft:arrow"]
    }).filter((e) => e.id !== player.id);
}

/**
 * Thực thi chiêu Phase 6. Trả về { handled: boolean, consumed?: boolean }
 */
export function executePhase6Jutsu(player, jutsuId, currentTick = system.currentTick) {
    const def = PHASE6_JUTSU_DEFS[jutsuId];
    if (!def) return { handled: false };

    const dim = player.dimension;
    const dir = player.getViewDirection();
    const sageMult = getActiveSageInfo(player.id, currentTick) ? 1.40 : 1.0;
    const radiusMult = getActiveSageInfo(player.id, currentTick) ? 1.30 : 1.0;
    const statNin = Number(player.getDynamicProperty(PLAYER_DP.STAT_NIN) ?? 0);
    const statMed = Number(player.getDynamicProperty(PLAYER_DP.STAT_MED) ?? 0);
    const scaleDmg = (base) => Math.max(1, Math.round(base * (1 + statNin * 0.02) * sageMult));

    // Các chiêu toggle không trừ chakra trước
    if (jutsuId === "naruto:eight_gates_toggle") {
        cycleEightGates(player, currentTick);
        return { handled: true, consumed: true };
    }
    if (jutsuId === "naruto:susanoo_toggle") {
        cycleSusanooStage(player, currentTick);
        return { handled: true, consumed: true };
    }
    if (jutsuId === "naruto:susanoo_skill") {
        castSusanooSignatureSkill(player, currentTick);
        return { handled: true, consumed: true };
    }
    if (jutsuId === "naruto:edo_release") {
        releaseEdoForPlayer(player);
        return { handled: true, consumed: true };
    }
    if (jutsuId === "naruto:hundred_healings") {
        activateHundredHealings(player, currentTick);
        return { handled: true, consumed: true };
    }

    // Kiểm tra điều kiện đặc biệt trước khi trừ chakra
    if (jutsuId === "naruto:hirudora" && getActiveGateLevel(player.id) < 7) {
        player.sendMessage("§c[Trú Hổ] §fCần mở tối thiểu §eKinh Môn (Cổng 7)§f!");
        return { handled: true, consumed: false };
    }
    if ((jutsuId === "naruto:amaterasu" || jutsuId === "naruto:tsukuyomi") && Number(player.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0) < 4) {
        player.sendMessage(`§c[${def.name}] §fYêu cầu §eMangekyo Sharingan (Cấp 4+)§f!`);
        return { handled: true, consumed: false };
    }
    if ((jutsuId === "naruto:shinra_tensei" || jutsuId === "naruto:bansho_tenin") && !hasPlayerKekkei(player, "rinnegan")) {
        player.sendMessage(`§c[${def.name}] §fYêu cầu sở hữu §eRinnegan§f!`);
        return { handled: true, consumed: false };
    }
    if (jutsuId === "naruto:edo_tensei_cast") {
        const roster = getEdoRoster(player);
        if (roster.length === 0) {
            player.sendMessage("§c[Uế Thổ] §fChưa có linh hồn trong Edo Roster. Hãy dùng Ống Lấy Mẫu DNA trước!");
            return { handled: true, consumed: false };
        }
        const ok = summonEdoSoul(player, roster[0], currentTick, false);
        return { handled: true, consumed: ok };
    }

    if (!consumeChakra(player, def.chakraCost, currentTick)) {
        player.sendMessage(`§c[Chakra] §fKhông đủ Chakra cho ${def.name}!`);
        return { handled: true, consumed: false };
    }
    markCombatActivity(player.id, currentTick);
    spawnCastSealBurst(player, "naruto:chakra_aura");
    let phase6Anim = "animation.naruto_player.hand_seal";
    if (jutsuId === "naruto:hirudora" || jutsuId === "naruto:shinra_tensei" || jutsuId === "naruto:bone_dance") {
        phase6Anim = "animation.naruto_player.jutsu_power_burst";
    } else if (jutsuId === "naruto:wood_prison") {
        phase6Anim = "animation.naruto_player.jutsu_slam";
    } else if (
        jutsuId === "naruto:expansion_punch" ||
        jutsuId === "naruto:gentle_fist_64" ||
        jutsuId === "naruto:fang_over_fang" ||
        jutsuId === "naruto:lion_barrage"
    ) {
        phase6Anim = "animation.naruto_player.jutsu_rasengan";
    }
    try {
        player.playAnimation(phase6Anim, { blendOutTime: 0.14 });
    } catch {
        // ignore
    }
    const head = player.getHeadLocation();

    switch (jutsuId) {
        case "naruto:lion_barrage": {
            const targets = findFrontTargets(player, 5 * radiusMult, 3);
            spawnSlashArc(dim, "naruto:shockwave_ring", player.location, dir, 2.4, 0.5, 1.1, 8);
            for (const t of targets) {
                try { t.applyKnockback({ x: 0, z: 0 }, 0.75); } catch { /* ignore */ }
                try { t.applyDamage(scaleDmg(11), { cause: "entityAttack", damagingEntity: player }); } catch { /* ignore */ }
                spawnRing(dim, "naruto:shockwave_ring", t.location, 1.8, 8, 0.25);
            }
            playDimSoundSafe(dim, "random.explode", player.location, { volume: 0.7, pitch: 1.35 });
            player.sendMessage(`§e[Sư Tử Liên Đạn] §fHất tung ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:hirudora": {
            const targets = findFrontTargets(player, 14 * radiusMult, 6 * radiusMult);
            const blastCenter = { x: player.location.x + dir.x * 5, y: player.location.y + 1, z: player.location.z + dir.z * 5 };
            spawnHelixBeam(dim, "naruto:wind_slash", head, dir, 12 * radiusMult, 0.8, 1.1, "naruto:shockwave_ring");
            for (const t of targets) {
                try { t.applyDamage(scaleDmg(24), { cause: "entityExplosion", damagingEntity: player }); } catch { /* ignore */ }
                try { t.applyKnockback({ x: dir.x * 2.8, z: dir.z * 2.8 }, 0.5); } catch { /* ignore */ }
                if (t.typeId === "minecraft:player") {
                    const shp = getPlayerSusanooHp(t);
                    if (shp > 0) {
                        t.setDynamicProperty(PLAYER_DP.SUSANOO_HP, Math.max(0, shp - 140));
                    }
                }
            }
            spawnParticleSafe(dim, "minecraft:huge_explosion_emitter", blastCenter);
            spawnRing(dim, "naruto:shockwave_ring", blastCenter, 4.5, 16, 0.35);
            spawnRing(dim, "naruto:wind_slash", blastCenter, 6.0, 18, 0.9);
            playDimSoundSafe(dim, "mob.enderdragon.growl", blastCenter, { volume: 1.0, pitch: 0.8 });
            playDimSoundSafe(dim, "random.explode", blastCenter, { volume: 1.0, pitch: 0.65 });
            player.sendMessage(`§f[Trú Hổ - Hirudora] §bSóng xung kích trắng quét ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:gentle_fist_64": {
            const targets = findFrontTargets(player, 5, 3);
            spawnRing(dim, "naruto:chakra_aura", player.location, 3.0, 16, 0.15, "minecraft:endrod");
            spawnRing(dim, "naruto:shockwave_ring", player.location, 4.2, 16, 0.15);
            spawnSlashArc(dim, "naruto:chakra_aura", player.location, dir, 2.6, 0.0, 1.1, 10);
            for (const t of targets) {
                t.applyDamage(scaleDmg(12), { cause: "entityAttack", damagingEntity: player });
                t.addEffect("weakness", 40, { amplifier: 1 });
                t.addEffect("slowness", 40, { amplifier: 1 });
                spawnRing(dim, "naruto:chakra_aura", t.location, 1.5, 8, 0.9);
                if (t.typeId === "minecraft:player") {
                    const tc = Number(t.getDynamicProperty(PLAYER_DP.CHAKRA) ?? 0);
                    t.setDynamicProperty(PLAYER_DP.CHAKRA, Math.max(0, tc - 40));
                }
            }
            playDimSoundSafe(dim, "beacon.power", player.location, { volume: 0.85, pitch: 1.8 });
            player.sendMessage(`§f[Bát Quái 64 Chưởng] §bChặn huyệt đạo ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:hell_viewing": {
            const targets = findFrontTargets(player, 10 * radiusMult, 4.5);
            const focus = { x: head.x + dir.x * 5, y: player.location.y + 1, z: head.z + dir.z * 5 };
            spawnRing(dim, "naruto:genjutsu_mist", focus, 3.2, 14, 0.8);
            for (const t of targets) {
                const dur = t.typeId === "minecraft:player" ? 50 : 100;
                try {
                    t.addEffect("blindness", dur, { amplifier: 0 });
                    t.addEffect("darkness", dur, { amplifier: 0 });
                    t.addEffect("nausea", dur, { amplifier: 0 });
                } catch { /* ignore */ }
                spawnPillar(dim, "naruto:genjutsu_mist", t.location, 2.4, 5, 0.6);
            }
            playDimSoundSafe(dim, "mob.endermen.stare", player.location, { volume: 0.7, pitch: 0.75 });
            player.sendMessage(`§5[Nại Lạc Kiến] §fTrúng ảo thuật: ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:kai_release": {
            for (const eff of ["blindness", "darkness", "nausea", "slowness", "weakness", "mining_fatigue"]) {
                try { player.removeEffect(eff); } catch { /* ignore */ }
            }
            spawnRing(dim, "naruto:chakra_aura", player.location, 2.2, 12, 0.9);
            spawnRing(dim, "naruto:shockwave_ring", player.location, 2.6, 10, 0.45);
            playSoundSafe(player, "beacon.deactivate", { volume: 0.7, pitch: 1.4 });
            releaseEdoForPlayer(player, "Đã giải trừ thuật & xóa hiệu ứng xấu.");
            break;
        }
        case "naruto:mystical_palm": {
            const heal = 6 + Math.floor(statMed * 0.25);
            const hp = player.getComponent("health");
            if (hp) hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + heal));
            spawnPillar(dim, "naruto:chakra_aura", player.location, 2.2, 6, 0.55);
            spawnParticleSafe(dim, "minecraft:villager_happy", { x: player.location.x, y: player.location.y + 1.2, z: player.location.z });
            playSoundSafe(player, "random.orb", { volume: 0.75, pitch: 1.55 });
            player.sendMessage(`§a[Chưởng Tiên Thuật] §fHồi phục §a+${heal} HP§f!`);
            break;
        }
        case "naruto:amaterasu": {
            const targets = findFrontTargets(player, 16 * radiusMult, 3.5);
            spawnHelixBeam(dim, "naruto:amaterasu_flame", head, dir, 14 * radiusMult, 0.25, 1.4);
            for (const t of targets) {
                t.applyDamage(scaleDmg(18), { cause: "magic", damagingEntity: player });
                t.setOnFire(8, true);
                applyEdoRegenBurn(t.id, currentTick);
                spawnPillar(dim, "naruto:amaterasu_flame", t.location, 2.8, 6, 0.55);
                spawnRing(dim, "naruto:amaterasu_flame", t.location, 1.8, 10, 0.35);
            }
            playDimSoundSafe(dim, "mob.ghast.fireball", player.location, { volume: 0.85, pitch: 0.65 });
            player.sendMessage(`§8[Amaterasu] §5Lửa đen bùng cháy lên ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:tsukuyomi": {
            const targets = findFrontTargets(player, 12, 3.5);
            for (const t of targets) {
                t.applyDamage(scaleDmg(14), { cause: "magic", damagingEntity: player });
                t.addEffect("blindness", 100, { amplifier: 1 });
                t.addEffect("slowness", 100, { amplifier: 3 });
                t.addEffect("weakness", 100, { amplifier: 2 });
                spawnPillar(dim, "naruto:genjutsu_mist", t.location, 3.0, 6, 0.7);
                spawnRing(dim, "naruto:amaterasu_flame", t.location, 2.2, 10, 0.45);
            }
            playDimSoundSafe(dim, "mob.endermen.stare", player.location, { volume: 0.9, pitch: 0.6 });
            player.sendMessage(`§4[Tsukuyomi] §fĐẩy ${targets.length} mục tiêu vào thế giới ảo ảnh!`);
            break;
        }
        case "naruto:shinra_tensei": {
            const range = 9 * radiusMult;
            const targets = dim.getEntities({ location: player.location, maxDistance: range, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] })
                .filter((e) => e.id !== player.id);
            for (const t of targets) {
                const dx = t.location.x - player.location.x;
                const dz = t.location.z - player.location.z;
                const len = Math.max(0.1, Math.hypot(dx, dz));
                try { t.applyKnockback({ x: (dx / len) * 3.2, z: (dz / len) * 3.2 }, 0.55); } catch { /* ignore */ }
                try { t.applyDamage(scaleDmg(16), { cause: "magic", damagingEntity: player }); } catch { /* ignore */ }
            }
            spawnRing(dim, "naruto:shockwave_ring", player.location, 3.2, 14, 0.8);
            spawnRing(dim, "naruto:shockwave_ring", player.location, 6.2, 18, 0.5);
            spawnRing(dim, "naruto:wind_slash", player.location, 5.0, 14, 1.0);
            playDimSoundSafe(dim, "random.explode", player.location, { volume: 1.0, pitch: 0.65 });
            playDimSoundSafe(dim, "mob.enderdragon.flap", player.location, { volume: 0.85, pitch: 0.8 });
            player.sendMessage(`§d[Thần La Thiên Chinh] §fĐẩy lùi ${targets.length} mục tiêu bán kính ${Math.round(range)} ô!`);
            break;
        }
        case "naruto:bansho_tenin": {
            const targets = findFrontTargets(player, 16 * radiusMult, 4.5);
            spawnHelixBeam(dim, "naruto:shockwave_ring", head, dir, 12 * radiusMult, 0.3, 1.3);
            for (const t of targets) {
                const dx = player.location.x - t.location.x;
                const dz = player.location.z - t.location.z;
                const len = Math.max(0.1, Math.hypot(dx, dz));
                try { t.applyKnockback({ x: (dx / len) * 2.2, z: (dz / len) * 2.2 }, 0.25); } catch { /* ignore */ }
                try { t.applyDamage(scaleDmg(8), { cause: "magic", damagingEntity: player }); } catch { /* ignore */ }
                spawnRing(dim, "naruto:shockwave_ring", t.location, 1.8, 8, 0.6);
            }
            playDimSoundSafe(dim, "mob.endermen.portal", player.location, { volume: 0.85, pitch: 0.85 });
            player.sendMessage(`§d[Vạn Tượng Thiên Dẫn] §fKéo ${targets.length} mục tiêu lại gần!`);
            break;
        }
        case "naruto:wood_prison": {
            const targets = findFrontTargets(player, 10, 4);
            for (const t of targets) {
                t.addEffect("slowness", 80, { amplifier: 4 });
                t.applyDamage(scaleDmg(9), { cause: "magic", damagingEntity: player });
                placeTemporaryBlock(dim, { x: Math.floor(t.location.x) + 1, y: Math.floor(t.location.y), z: Math.floor(t.location.z) }, "minecraft:oak_log", 100, currentTick, true);
                placeTemporaryBlock(dim, { x: Math.floor(t.location.x) - 1, y: Math.floor(t.location.y), z: Math.floor(t.location.z) }, "minecraft:oak_log", 100, currentTick, true);
                spawnPillar(dim, "naruto:wood_leaf", t.location, 2.8, 6, 0.8);
                spawnRing(dim, "naruto:wood_leaf", t.location, 2.2, 10, 0.45);
            }
            playDimSoundSafe(dim, "dig.wood", player.location, { volume: 0.9, pitch: 0.85 });
            player.sendMessage(`§a[Mộc Độn] §fTứ Trụ Lao giam cầm ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:ice_mirror": {
            const isBlizzard = String(world.getDynamicProperty(WORLD_DP.ACTIVE_DISASTER) ?? "") === "blizzard";
            const mult = isBlizzard ? 1.25 : 1.0;
            const targets = findFrontTargets(player, 14 * radiusMult, 4);
            spawnHelixBeam(dim, "naruto:ice_shard", head, dir, 12 * radiusMult, 0.55, 1.1);
            for (const t of targets) {
                t.applyDamage(Math.round(scaleDmg(13) * mult), { cause: "freezing", damagingEntity: player });
                t.addEffect("slowness", 80, { amplifier: 2 });
                spawnRing(dim, "naruto:ice_shard", t.location, 2.2, 12, 0.9);
                spawnPillar(dim, "naruto:ice_shard", t.location, 2.6, 5, 0.6);
            }
            playDimSoundSafe(dim, "random.glass", player.location, { volume: 0.9, pitch: 1.45 });
            player.sendMessage(`§b[Băng Độn: Ma Kính] §fĐóng băng làm chậm ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:lava_orb": {
            const isVolc = String(world.getDynamicProperty(WORLD_DP.ACTIVE_DISASTER) ?? "") === "volcanic_eruption";
            const mult = isVolc ? 1.30 : 1.0;
            const targets = findFrontTargets(player, 12 * radiusMult, 4);
            spawnHelixBeam(dim, "naruto:lava_burst", head, dir, 11 * radiusMult, 0.45, 1.1);
            for (const t of targets) {
                t.applyDamage(Math.round(scaleDmg(16) * mult), { cause: "fire", damagingEntity: player });
                t.setOnFire(5, true);
                applyEdoRegenBurn(t.id, currentTick);
                spawnRing(dim, "naruto:lava_burst", t.location, 2.4, 12, 0.4);
                spawnRing(dim, "naruto:shockwave_ring", t.location, 2.5, 10, 0.25);
            }
            playDimSoundSafe(dim, "mob.ghast.fireball", player.location, { volume: 0.9, pitch: 0.8 });
            playDimSoundSafe(dim, "random.explode", player.location, { volume: 0.7, pitch: 0.9 });
            player.sendMessage(`§6[Dung Độn] §fHỏa Viêm Cầu thiêu đốt ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:seal_bind": {
            const targets = findFrontTargets(player, 8, 3.5);
            let sealed = 0;
            for (const t of targets) {
                spawnRing(dim, "naruto:chakra_aura", t.location, 1.8, 12, 0.25);
                spawnPillar(dim, "naruto:sage_energy", t.location, 2.4, 5, 0.5);
                if (t.typeId === "naruto:edo_ninja") {
                    if (sealEdoEntity(t.id, player)) sealed++;
                } else {
                    t.addEffect("slowness", 60, { amplifier: 3 });
                    t.applyDamage(scaleDmg(6), { cause: "magic", damagingEntity: player });
                    markTargetTotsukaAntiHeal(t.id, 60, currentTick);
                }
            }
            playDimSoundSafe(dim, "beacon.activate", player.location, { volume: 0.75, pitch: 1.5 });
            player.sendMessage(`§e[Phong Ấn Thuật] §fTrói ${targets.length} mục tiêu (Giải trừ Edo: ${sealed})!`);
            break;
        }
        case "naruto:shadow_possession": {
            const targets = findFrontTargets(player, 10 * radiusMult, 3);
            spawnHelixBeam(dim, "naruto:genjutsu_mist", player.location, { x: dir.x, y: 0, z: dir.z }, 9 * radiusMult, 0.2, 1.0);
            for (const t of targets) {
                t.addEffect("slowness", 80, { amplifier: 4 });
                t.applyDamage(scaleDmg(6), { cause: "magic", damagingEntity: player });
                spawnRing(dim, "naruto:genjutsu_mist", t.location, 1.7, 10, 0.2);
            }
            playDimSoundSafe(dim, "mob.endermen.portal", player.location, { volume: 0.65, pitch: 0.7 });
            player.sendMessage(`§8[Ảnh Chân Tự] §fKhóa bóng ${targets.length} mục tiêu trong 4 giây!`);
            break;
        }
        case "naruto:expansion_punch": {
            const targets = findFrontTargets(player, 6, 3.5);
            const impactLoc = { x: player.location.x + dir.x * 3, y: player.location.y + 1, z: player.location.z + dir.z * 3 };
            spawnSlashArc(dim, "naruto:shockwave_ring", player.location, dir, 3.0, 0.0, 1.15, 10);
            spawnRing(dim, "naruto:earth_dust", impactLoc, 3.0, 12, 0.3);
            for (const t of targets) {
                try { t.applyDamage(scaleDmg(15), { cause: "entityAttack", damagingEntity: player }); } catch { /* ignore */ }
                try { t.applyKnockback({ x: dir.x * 2.5, z: dir.z * 2.5 }, 0.45); } catch { /* ignore */ }
            }
            playDimSoundSafe(dim, "random.explode", impactLoc, { volume: 0.85, pitch: 0.75 });
            player.sendMessage(`§6[Bội Hóa Quyền] §fĐánh văng ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:mind_disturb": {
            const targets = findFrontTargets(player, 9, 4.5);
            spawnRing(dim, "naruto:genjutsu_mist", { x: head.x + dir.x * 4.5, y: player.location.y + 1, z: head.z + dir.z * 4.5 }, 3.5, 14, 0.9);
            for (const t of targets) {
                try {
                    t.addEffect("nausea", 80, { amplifier: 1 });
                    t.addEffect("weakness", 80, { amplifier: 1 });
                    t.applyDamage(scaleDmg(5), { cause: "magic", damagingEntity: player });
                } catch { /* ignore */ }
                spawnPillar(dim, "naruto:genjutsu_mist", t.location, 2.0, 4, 0.45);
            }
            playDimSoundSafe(dim, "beacon.power", player.location, { volume: 0.7, pitch: 1.65 });
            player.sendMessage(`§d[Tâm Loạn Thân] §fLàm rối loạn ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:insect_swarm": {
            const targets = findFrontTargets(player, 10, 4);
            let drained = 0;
            spawnHelixBeam(dim, "naruto:genjutsu_mist", head, dir, 9, 0.45, 1.1);
            for (const t of targets) {
                try {
                    t.applyDamage(scaleDmg(9), { cause: "magic", damagingEntity: player });
                    t.addEffect("poison", 80, { amplifier: 0 });
                } catch { /* ignore */ }
                spawnRing(dim, "naruto:genjutsu_mist", t.location, 1.6, 8, 0.85);
                drained += 12;
            }
            if (drained > 0) restoreChakra(player, drained);
            playDimSoundSafe(dim, "mob.silverfish.say", player.location, { volume: 0.9, pitch: 0.8 });
            player.sendMessage(`§2[Ký Hoại Trùng Quần] §fHút +${drained} Chakra từ ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:fang_over_fang": {
            try { player.applyKnockback({ x: dir.x * 1.9, z: dir.z * 1.9 }, 0.2); } catch { /* ignore */ }
            const targets = findFrontTargets(player, 7, 3);
            spawnHelixBeam(dim, "naruto:wind_slash", player.location, dir, 7.5, 0.65, 0.85);
            spawnRing(dim, "naruto:shockwave_ring", player.location, 2.6, 10, 0.65);
            for (const t of targets) {
                try { t.applyDamage(scaleDmg(14), { cause: "entityAttack", damagingEntity: player }); } catch { /* ignore */ }
            }
            playDimSoundSafe(dim, "item.trident.riptide_2", player.location, { volume: 0.85, pitch: 1.35 });
            player.sendMessage(`§7[Nha Thông Nha] §fLao xoáy trúng ${targets.length} mục tiêu!`);
            break;
        }
        case "naruto:bone_dance": {
            const targets = dim.getEntities({ location: player.location, maxDistance: 6 * radiusMult, excludeTypes: ["minecraft:item", "minecraft:xp_orb"] })
                .filter((e) => e.id !== player.id);
            spawnRing(dim, "naruto:slash_arc", player.location, 3.2, 14, 0.85);
            spawnRing(dim, "naruto:slash_arc", player.location, 5.0, 16, 1.15);
            spawnRing(dim, "naruto:shockwave_ring", player.location, 4.8, 12, 0.35);
            for (const t of targets) {
                t.applyDamage(scaleDmg(13), { cause: "entityAttack", damagingEntity: player });
                t.addEffect("wither", 60, { amplifier: 0 });
            }
            playDimSoundSafe(dim, "mob.skeleton.hurt", player.location, { volume: 0.9, pitch: 1.25 });
            player.sendMessage(`§f[Thiết Tuyến Hoa Vũ] §fQuét gai xương trúng ${targets.length} mục tiêu!`);
            break;
        }
        default:
            break;
    }

    return { handled: true, consumed: true };
}
