import { processChakraSprintTick, processChakraSprintToggleTick, registerChakraSprintCleanup, toggleChakraSprint } from "./combat/chakra_sprint.js";
import { system, world } from "@minecraft/server";
import {
    PLAYER_DP,
    PLAYER_TAGS,
    getJutsuDisplayName
} from "./config/constants.js";
import {
    consumeChakra,
    isOutOfCombat,
    processChakraTick,
    tryActivateChakraFocus
} from "./chakra.js";
import {
    ensureHudSidebar,
    resetSidebarCache,
    updatePlayerActionBar,
    updateSidebarHud
} from "./hud.js";
import { addNinjaXp } from "./rank.js";
import {
    cycleQuickSlot,
    giveItemSafely,
    giveStarterItems,
    isPlayerAdmin,
    openNinjaScrollMenu
} from "./settings_ui.js";
import { computeMaxChakra } from "./stats.js";
import { findSafeTeleportSpot, isLowMobileMode } from "./utils/helpers.js";
import { ensurePlayerProfile, ensureWorldDefaults } from "./utils/storage.js";
import { CLANS, applyClanToPlayer } from "./clans/clan_data.js";
import { registerClanHooks } from "./clans/clan_hooks.js";
import {
    cleanupClanEffects,
    getClanCooldownMultiplier,
    processAburameParasitesTick,
    processClanPassivesTick
} from "./clans/clan_passives.js";
import { openClanSelectionMenu } from "./clans/clan_ui.js";
import {
    getEquipmentCooldownMultiplier,
    processEquipmentTick,
    registerEquipmentComponents,
    registerEquipmentHooks
} from "./items/equipment_system.js";
import {
    castEquippedJutsu,
    processJutsuTick,
    registerJutsuHooks,
    unlockAllJutsusAndElementsForTest
} from "./jutsus/jutsu_engine.js";
import {
    activateSageMode,
    addPlayerKekkei,
    forceSetEightGate,
    processBloodlineTick,
    registerBloodlineHooks,
    syncCombinedKekkeiFromElements,
    toggleDojutsuMode
} from "./bloodlines/bloodline_system.js";
import {
    processSusanooTick,
    registerSusanooHooks,
    setSusanooStage
} from "./susanoo/susanoo_system.js";
import {
    addEdoSoulToRoster,
    processEdoTick,
    registerEdoHooks,
    releaseEdoForPlayer,
    summonEdoSoul
} from "./edo/edo_system.js";
import { SUSANOO_VARIANTS } from "./susanoo/susanoo_data.js";
import {
    completeActiveQuest,
    processPhase7Tick,
    registerPhase7Hooks,
    spawnAlliedVillageNpcs,
    spawnWhiteZetsuWave,
    startNinjaExam
} from "./phase7/phase7_system.js";
import {
    AKATSUKI_BOSSES
} from "./phase8/phase8_data.js";
import {
    forceCastNearestAkatsukiJutsu,
    forceSetNearestAkatsukiPhase,
    processPhase8Tick,
    registerPhase8Hooks,
    spawnAkatsukiBoss,
    spawnAllAkatsukiBosses
} from "./phase8/phase8_system.js";
import { addRyo } from "./currency.js";

function tryCastEquippedJutsu(player) {
    castEquippedJutsu(player, system.currentTick);
}

const lastCoreItemUseTick = new Map();

function runCoreItemUseDeduped(player, itemId, handler) {
    if (!player?.isValid || player.typeId !== "minecraft:player") {
        return;
    }
    const tick = system.currentTick;
    const key = `${player.id}:${itemId}`;
    if (lastCoreItemUseTick.get(key) === tick) {
        return;
    }
    lastCoreItemUseTick.set(key, tick);
    system.run(() => {
        if (!player?.isValid) return;
        ensurePlayerProfile(player);
        handler(player);
    });
}

function handleCoreItemUseById(player, typeId) {
    if (typeId === "naruto:ninja_scroll") {
        runCoreItemUseDeduped(player, typeId, (p) => openNinjaScrollMenu(p));
    } else if (typeId === "naruto:jutsu_caster") {
        runCoreItemUseDeduped(player, typeId, (p) => {
            if (p.isSneaking) {
                cycleQuickSlot(p);
            } else {
                tryCastEquippedJutsu(p);
            }
        });
    } else if (typeId === "naruto:chakra_focus") {
        runCoreItemUseDeduped(player, typeId, (p) => tryActivateChakraFocus(p, system.currentTick));
    } else if (typeId === "naruto:clan_reroll_scroll") {
        runCoreItemUseDeduped(player, typeId, (p) => openClanSelectionMenu(p, false));
    }
}

system.beforeEvents.startup.subscribe((event) => {
    registerEquipmentComponents(event.itemComponentRegistry);
    event.itemComponentRegistry.registerCustomComponent("naruto:ninja_scroll_use", {
        onUse(ev) {
            handleCoreItemUseById(ev.source, "naruto:ninja_scroll");
        }
    });

    event.itemComponentRegistry.registerCustomComponent("naruto:jutsu_caster_use", {
        onUse(ev) {
            handleCoreItemUseById(ev.source, "naruto:jutsu_caster");
        }
    });

    event.itemComponentRegistry.registerCustomComponent("naruto:chakra_focus_use", {
        onUse(ev) {
            handleCoreItemUseById(ev.source, "naruto:chakra_focus");
        }
    });

    event.itemComponentRegistry.registerCustomComponent("naruto:clan_reroll_scroll_use", {
        onUse(ev) {
            handleCoreItemUseById(ev.source, "naruto:clan_reroll_scroll");
        }
    });
});

world.afterEvents.worldLoad.subscribe(() => {
    system.run(() => {
        ensureWorldDefaults();
        resetSidebarCache();
        ensureHudSidebar();
        const safeHook = (label, fn) => {
            try {
                fn();
            } catch (err) {
                console.warn(`[Naruto] Hook error (${label}):`, err);
            }
        };
        safeHook("clan", registerClanHooks);
        safeHook("equipment", registerEquipmentHooks);
        safeHook("jutsu", registerJutsuHooks);
        safeHook("bloodline", registerBloodlineHooks);
        safeHook("susanoo", registerSusanooHooks);
        safeHook("edo", registerEdoHooks);
        safeHook("phase7", registerPhase7Hooks);
        safeHook("phase8", registerPhase8Hooks);
        safeHook("chakra_sprint", registerChakraSprintCleanup);
        // Fallback itemUse listener (deduplicated with custom component onUse)
        safeHook("item_use_fallback", () => {
            world.afterEvents.itemUse.subscribe((ev) => {
                const itemId = ev.itemStack?.typeId;
                if (itemId) handleCoreItemUseById(ev.source, itemId);
            });
        });
        system.runInterval(() => {
            const t = system.currentTick;
            for (const p of world.getAllPlayers()) {
                processChakraSprintToggleTick(p, t);
            }
        }, 2);

        for (const player of world.getAllPlayers()) {
            ensurePlayerProfile(player);
            giveStarterItems(player, true);
        }

        const initializedPlayers = new Set();
        world.afterEvents.playerLeave.subscribe((ev) => {
            initializedPlayers.delete(ev.playerId);
            for (const k of lastCoreItemUseTick.keys()) {
                if (k.startsWith(`${ev.playerId}:`)) lastCoreItemUseTick.delete(k);
            }
        });
        const ensureProfileOnce = (player) => {
            if (!initializedPlayers.has(player.id)) {
                ensurePlayerProfile(player);
                initializedPlayers.add(player.id);
            }
        };
        // Interval 10 ticks (0.5s): hồi Chakra (tối ưu cache profile)
        system.runInterval(() => {
            const currentTick = system.currentTick;
            const players = world.getAllPlayers();
            for (const player of players) {
                if (!player?.isValid) {
                    continue;
                }
                ensureProfileOnce(player);
                processChakraTick(player, currentTick);processChakraSprintTick(player, currentTick);
            }
            processJutsuTick(currentTick);
        }, 10);

        // Interval 20 ticks (1s): Actionbar, Sidebar HUD, nội tại 12 Gia Tộc & ký sinh Aburame
        system.runInterval(() => {
            const currentTick = system.currentTick;
            const players = world.getAllPlayers();
            for (const player of players) {
                if (!player?.isValid) {
                    continue;
                }
                ensurePlayerProfile(player);
                updatePlayerActionBar(player);
                const inCombat = !isOutOfCombat(player.id, currentTick);
                processClanPassivesTick(player, currentTick, inCombat);
                processEquipmentTick(player, currentTick);
                processBloodlineTick(player, currentTick);
                processSusanooTick(player, currentTick);
            }
            updateSidebarHud(players, currentTick);
            processAburameParasitesTick();
            processEdoTick(currentTick);
            processPhase7Tick(currentTick);
            processPhase8Tick(currentTick);
        }, 20);
    });
});

world.afterEvents.playerSpawn.subscribe((ev) => {
    const player = ev.player;
    if (!player?.isValid) {
        return;
    }
    system.run(() => {
        ensureWorldDefaults();
        ensurePlayerProfile(player);
        if (ev.initialSpawn) {
            giveStarterItems(player, true);
            if (!player.hasTag(PLAYER_TAGS.CLAN_CHOSEN)) {
                player.sendMessage("§a[Naruto Shippuden] §fHãy dùng §eCuộn Bí Kíp Ninja §fđể chọn hoặc quay §bGia Tộc§f đầu tiên của bạn!");
            }
        }
    });
});

system.afterEvents.scriptEventReceive.subscribe((ev) => {
    const source = ev.sourceEntity;
    if (source?.typeId !== "minecraft:player") {
        return;
    }

    if (ev.id === "naruto:chakra_sprint") { system.run(() => { ensurePlayerProfile(source); toggleChakraSprint(source); }); return; } if (ev.id === "naruto:starter") {
        system.run(() => {
            ensurePlayerProfile(source);
            giveStarterItems(source, true);
            source.sendMessage("§a[Naruto] §fĐã kiểm tra & cấp lại vật phẩm khởi đầu bị thiếu.");
        });
        return;
    }

    if (ev.id === "naruto:give_reroll") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            giveItemSafely(source, "naruto:clan_reroll_scroll", 1);
            source.sendMessage("§a[Admin] §fĐã nhận 1 §eCuộn Đổi Gia Tộc§f.");
        });
        return;
    }

    if (ev.id === "naruto:clan_reset") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            ensurePlayerProfile(source);
            cleanupClanEffects(source);
            source.removeTag(PLAYER_TAGS.CLAN_CHOSEN);
            source.setDynamicProperty(PLAYER_DP.CLAN, "civilian");
            source.setDynamicProperty(PLAYER_DP.SHARINGAN_STAGE, 0);
            source.setDynamicProperty(PLAYER_DP.KEKKEI_GENKAI, "[]");
            computeMaxChakra(source);
            source.sendMessage("§e[Admin] §fĐã reset Gia Tộc! Mở Cuộn Bí Kíp Ninja để chọn/quay lại miễn phí.");
        });
        return;
    }

    if (ev.id === "naruto:clan_set") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            const clanId = String(ev.message ?? "").trim().toLowerCase();
            if (!CLANS[clanId]) {
                const list = Object.values(CLANS).map((c) => `${c.name} (${c.id})`).join(", ");
                source.sendMessage(`§c[Admin] §fMã tộc không hợp lệ. Chọn: ${list}`);
                return;
            }
            ensurePlayerProfile(source);
            cleanupClanEffects(source);
            const clan = applyClanToPlayer(source, clanId);
            const maxC = computeMaxChakra(source);
            source.setDynamicProperty(PLAYER_DP.CHAKRA, maxC);
            source.sendMessage(`§a[Admin] §fĐã gán gia tộc: §e${clan.name} §7(Max Chakra: ${maxC})`);
        });
        return;
    }

    if (ev.id === "naruto:unlock_jutsus") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            ensurePlayerProfile(source);
            unlockAllJutsusAndElementsForTest(source);
            syncCombinedKekkeiFromElements(source);
            source.sendMessage("§a[Admin] §fĐã mở khóa đủ 5 Nguyên Tố & toàn bộ 52 Nhẫn Thuật (Giai đoạn 5 & 6)!");
        });
        return;
    }

    if (ev.id === "naruto:phase6_unlock") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            ensurePlayerProfile(source);
            source.setDynamicProperty(PLAYER_DP.RANK_INDEX, 5);
            source.setDynamicProperty(PLAYER_DP.BOSS_KILLS, 3);
            source.setDynamicProperty(PLAYER_DP.KILLS_TOTAL, 100);
            source.setDynamicProperty(PLAYER_DP.SHARINGAN_STAGE, 5);
            addPlayerKekkei(source, "sharingan");
            addPlayerKekkei(source, "mangekyo_sharingan");
            addPlayerKekkei(source, "eternal_mangekyo");
            addPlayerKekkei(source, "byakugan");
            addPlayerKekkei(source, "rinnegan");
            addPlayerKekkei(source, "mokuton");
            addPlayerKekkei(source, "hyoton");
            addPlayerKekkei(source, "yoton");
            source.setDynamicProperty(PLAYER_DP.HUNDRED_HEALINGS_POOL, 240);
            source.setDynamicProperty(PLAYER_DP.SUSANOO_VARIANT, "itachi");
            unlockAllJutsusAndElementsForTest(source);
            addEdoSoulToRoster(source, "edo_itachi");
            addEdoSoulToRoster(source, "edo_madara");
            addEdoSoulToRoster(source, "edo_hashirama");
            giveItemSafely(source, "naruto:susanoo_essence", 1);
            giveItemSafely(source, "naruto:blood_eye_essence", 1);
            giveItemSafely(source, "naruto:ancient_rinnegan", 1);
            giveItemSafely(source, "naruto:edo_scroll", 1);
            giveItemSafely(source, "naruto:dna_extractor", 1);
            const maxC = computeMaxChakra(source);
            source.setDynamicProperty(PLAYER_DP.CHAKRA, maxC);
            source.sendMessage("§a[Giai Đoạn 6] §fĐã mở khóa trọn bộ Kage, EMS, Rinnegan, Mộc/Băng/Dung Độn, 52 chiêu, Susanoo & 3 linh hồn Edo!");
        });
        return;
    }

    if (ev.id === "naruto:susanoo") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            const parts = String(ev.message ?? "").trim().toLowerCase().split(/\s+/);
            const variant = parts[0] || "itachi";
            const stage = Math.max(0, Math.min(4, parseInt(parts[1] ?? "2", 10) || 2));
            if (SUSANOO_VARIANTS[variant]) {
                source.setDynamicProperty(PLAYER_DP.SUSANOO_VARIANT, variant);
            }
            if (Number(source.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0) < 4) {
                source.setDynamicProperty(PLAYER_DP.SHARINGAN_STAGE, 4);
            }
            setSusanooStage(source, stage, system.currentTick);
        });
        return;
    }

    if (ev.id === "naruto:edo_add") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const soulId = String(ev.message ?? "edo_itachi").trim().toLowerCase();
            const res = addEdoSoulToRoster(source, soulId);
            source.sendMessage(res.ok ? `§a[Edo] §fĐã thêm ${res.soul.name} (${res.roster.length}/3).` : `§c[Edo] §f${res.reason}`);
        });
        return;
    }

    if (ev.id === "naruto:edo_summon") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const soulId = String(ev.message ?? "edo_itachi").trim().toLowerCase();
            summonEdoSoul(source, soulId, system.currentTick, true);
        });
        return;
    }

    if (ev.id === "naruto:edo_release") {
        system.run(() => releaseEdoForPlayer(source));
        return;
    }

    if (ev.id === "naruto:gates") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const lvl = parseInt(String(ev.message ?? "0"), 10) || 0;
            const active = forceSetEightGate(source, lvl, system.currentTick);
            source.sendMessage(`§c[Bát Môn] §fĐã đặt mức cổng: §e${active}/8§f.`);
        });
        return;
    }

    if (ev.id === "naruto:sage") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const kind = String(ev.message ?? "toad").toLowerCase().includes("snake") ? "sage_snake" : "sage_toad";
            activateSageMode(source, kind, system.currentTick);
        });
        return;
    }

    if (ev.id === "naruto:eye_set") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const parts = String(ev.message ?? "sharingan 4").trim().toLowerCase().split(/\s+/);
            const eye = parts[0];
            if (eye === "sharingan") {
                const st = Math.max(0, Math.min(5, parseInt(parts[1] ?? "4", 10) || 4));
                source.setDynamicProperty(PLAYER_DP.SHARINGAN_STAGE, st);
                addPlayerKekkei(source, "sharingan");
                if (st >= 4) addPlayerKekkei(source, "mangekyo_sharingan");
                if (st >= 5) addPlayerKekkei(source, "eternal_mangekyo");
                toggleDojutsuMode(source, "sharingan");
            } else if (eye === "byakugan") {
                addPlayerKekkei(source, "byakugan");
                toggleDojutsuMode(source, "byakugan");
            } else if (eye === "rinnegan") {
                addPlayerKekkei(source, "rinnegan");
                toggleDojutsuMode(source, "rinnegan");
            }
        });
        return;
    }

    if (ev.id === "naruto:test_xp") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            const amount = Math.max(1, parseInt(String(ev.message ?? "150"), 10) || 150);
            ensurePlayerProfile(source);
            addNinjaXp(source, amount, true);
            source.sendMessage(`§a[Admin] §fĐã cộng ${amount} XP nhiệm vụ gốc (đã tính hệ số tộc nếu có).`);
        });
        return;
    }

    if (ev.id === "naruto:phase7_spawn_npcs") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            ensurePlayerProfile(source);
            spawnAlliedVillageNpcs(source);
        });
        return;
    }

    if (ev.id === "naruto:ryo_add") {
        system.run(() => {
            if (!isPlayerAdmin(source)) {
                source.sendMessage("§c[Admin] §fCần quyền Operator hoặc tag 'naruto_admin'.");
                return;
            }
            const amount = Math.max(1, parseInt(String(ev.message ?? "500"), 10) || 500);
            ensurePlayerProfile(source);
            const total = addRyo(source, amount);
            source.sendMessage(`§a[Admin] §fĐã cộng §6+${amount} Ryo §f(Tổng: ${total} Ryo).`);
        });
        return;
    }

    if (ev.id === "naruto:quest_complete") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            ensurePlayerProfile(source);
            const res = completeActiveQuest(source);
            if (!res.ok) source.sendMessage(`§c[Nhiệm Vụ] §f${res.reason}`);
        });
        return;
    }

    if (ev.id === "naruto:exam_start") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            ensurePlayerProfile(source);
            const examId = String(ev.message ?? "chunin").trim().toLowerCase() === "jonin" ? "jonin" : "chunin";
            const res = startNinjaExam(source, examId, true);
            if (!res.ok) source.sendMessage(`§c[Kỳ Thi] §f${res.reason}`);
        });
        return;
    }

    if (ev.id === "naruto:zetsu_spawn") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const count = Math.max(1, Math.min(8, parseInt(String(ev.message ?? "3"), 10) || 3));
            const ids = spawnWhiteZetsuWave(source.dimension, source.location, count, 0);
            source.sendMessage(`§a[Admin] §fĐã triệu hồi §e${ids.length} White Zetsu§f quanh bạn.`);
        });
        return;
    }

    if (ev.id === "naruto:akatsuki_spawn") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const arg = String(ev.message ?? "pain").trim().toLowerCase();
            if (arg === "all") {
                spawnAllAkatsukiBosses(source);
                return;
            }
            const pick = arg === "random"
                ? AKATSUKI_BOSSES[Math.floor(Math.random() * AKATSUKI_BOSSES.length)].id
                : arg;
            const dir = source.getViewDirection();
            const pos = {
                x: source.location.x + dir.x * 6,
                y: source.location.y,
                z: source.location.z + dir.z * 6
            };
            const ent = spawnAkatsukiBoss(source.dimension, pos, pick);
            source.sendMessage(
                ent
                    ? `§4[Admin] §fĐã triệu hồi Boss Akatsuki: §e${pick}§f.`
                    : `§c[Admin] §fMã boss không hợp lệ. Chọn: ${AKATSUKI_BOSSES.map((b) => b.id).join(", ")}, random hoặc all.`
            );
        });
        return;
    }

    if (ev.id === "naruto:akatsuki_phase") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const pNum = parseInt(String(ev.message ?? "2"), 10) || 2;
            const res = forceSetNearestAkatsukiPhase(source, pNum);
            source.sendMessage(
                res.ok
                    ? `§4[Admin] §fĐã chuyển §e${res.name} §fsang Phase ${res.phase}.`
                    : `§c[Admin] §f${res.reason}`
            );
        });
        return;
    }

    if (ev.id === "naruto:akatsuki_cast") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const slot = Math.max(1, Math.min(3, parseInt(String(ev.message ?? "1"), 10) || 1));
            const res = forceCastNearestAkatsukiJutsu(source, slot);
            source.sendMessage(
                res.ok
                    ? `§4[Admin] §f${res.name} đang thi triển chiêu #${res.slot}: §e${res.jutsuName}§f!`
                    : `§c[Admin] §f${res.reason}`
            );
        });
        return;
    }

    if (ev.id === "naruto:akatsuki_kill_all") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            const list = source.dimension.getEntities({ families: ["akatsuki"] });
            for (const ent of list) {
                try { ent.remove(); } catch { /* ignore */ }
            }
            source.sendMessage(`§a[Admin] §fĐã dọn sạch §e${list.length} §fBoss Akatsuki trong chiều không gian này.`);
        });
        return;
    }

    if (ev.id === "naruto:akatsuki_reset") {
        system.run(() => {
            if (!isPlayerAdmin(source)) return;
            source.setDynamicProperty(PLAYER_DP.AKATSUKI_DEFEATED, "[]");
            source.setDynamicProperty(PLAYER_DP.AKATSUKI_RINGS, "[]");
            source.setDynamicProperty(PLAYER_DP.BOSS_KILLS, 0);
            source.sendMessage("§e[Admin] §fĐã reset tiến độ hạ gục Boss Akatsuki, Nhẫn & số Boss Kills.");
        });
    }
});
