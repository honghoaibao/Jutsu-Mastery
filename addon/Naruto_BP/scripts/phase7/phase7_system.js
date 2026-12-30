/**
 * Hệ thống Giai đoạn 7 (v1.11.0): 6 NPC Đồng minh, Shop Ryo, Nhiệm vụ D–S, Kỳ thi & White Zetsu
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server@2.6.0, @minecraft/server-ui@2.0.0)
 */

import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import {
    EXAM_STATUS_DISPLAY_NAMES,
    PLAYER_DP
} from "../config/constants.js";
import { addRyo, getRyo, spendRyo } from "../currency.js";
import { addNinjaXp, getRankInfo, tryPromoteRank } from "../rank.js";
import { computeMaxChakra } from "../stats.js";
import { giveItemSafely } from "../settings_ui.js";
import { parseJsonSafe } from "../utils/helpers.js";
import { playDimSoundSafe, playSoundSafe, spawnParticleSafe, spawnRing } from "../utils/vfx.js";
import {
    ALLIED_NPCS,
    ALLIED_NPC_BY_ENTITY,
    EXAM_DEFINITIONS,
    MEDIC_HEAL_FEE,
    QUEST_BY_ID,
    QUEST_DEFINITIONS,
    SENSEI_RESPEC_FEE,
    SENSEI_TRAIN_COOLDOWN_TICKS,
    SENSEI_TRAIN_FEE,
    SENSEI_TRAIN_XP,
    SHOP_ITEMS,
    ZETSU_SPLIT_HP_RATIO,
    ZETSU_TAG_CLONE,
    ZETSU_TAG_SPLIT_DONE
} from "./phase7_data.js";

/** @type {Map<string, { examId: string, waveIdx: number, remainingIds: Set<string>, endTick: number }>} */
const activeExams = new Map();
/** @type {Map<string, number>} */
const senseiCooldownMap = new Map();
let phase7HooksRegistered = false;

export function getActiveQuest(player) {
    if (!player?.isValid) return null;
    const raw = parseJsonSafe(player.getDynamicProperty(PLAYER_DP.ACTIVE_QUEST), null);
    if (!raw || typeof raw !== "object" || !raw.id || !QUEST_BY_ID[raw.id]) {
        return null;
    }
    return raw;
}

export function clearActiveQuest(player) {
    if (!player?.isValid) return;
    player.setDynamicProperty(PLAYER_DP.ACTIVE_QUEST, "null");
}

function countInventoryItem(player, typeId) {
    const inv = player.getComponent("inventory")?.container;
    if (!inv) return 0;
    let total = 0;
    for (let i = 0; i < inv.size; i++) {
        const it = inv.getItem(i);
        if (it?.typeId === typeId) {
            total += it.amount;
        }
    }
    return total;
}

function removeInventoryItem(player, typeId, amount) {
    const inv = player.getComponent("inventory")?.container;
    if (!inv || amount <= 0) return false;
    let remaining = amount;
    for (let i = 0; i < inv.size && remaining > 0; i++) {
        const it = inv.getItem(i);
        if (!it || it.typeId !== typeId) continue;
        if (it.amount <= remaining) {
            remaining -= it.amount;
            inv.setItem(i, undefined);
        } else {
            it.amount -= remaining;
            inv.setItem(i, it);
            remaining = 0;
        }
    }
    return remaining === 0;
}

export function completeActiveQuest(player) {
    const active = getActiveQuest(player);
    if (!active) return { ok: false, reason: "Chưa có nhiệm vụ đang nhận." };
    const def = QUEST_BY_ID[active.id];
    if (!def) {
        clearActiveQuest(player);
        return { ok: false, reason: "Dữ liệu nhiệm vụ không hợp lệ." };
    }

    if (def.type === "collect_item") {
        const owned = countInventoryItem(player, def.targetItem);
        if (owned < def.goal) {
            return { ok: false, reason: `Cần ${def.goal} vật phẩm (${owned}/${def.goal}).` };
        }
        removeInventoryItem(player, def.targetItem, def.goal);
    } else if (Number(active.progress ?? 0) < def.goal) {
        return { ok: false, reason: `Chưa đủ mục tiêu (${active.progress}/${def.goal}).` };
    }

    clearActiveQuest(player);
    addNinjaXp(player, def.xpReward, true);
    const totalRyo = addRyo(player, def.ryoReward);
    if (def.itemReward) {
        giveItemSafely(player, def.itemReward.itemId, def.itemReward.amount);
    }
    playSoundSafe(player, "random.levelup", { volume: 0.75, pitch: 1.2 });
    spawnRing(player.dimension, "naruto:chakra_aura", player.location, 1.8, 10, 0.35);
    player.sendMessage(
        `§a[Hoàn Thành - Hạng ${def.rank}] §f${def.title}! ` +
        `Nhận §a+${def.xpReward} XP§f, §6+${def.ryoReward} Ryo§f (Tổng: ${totalRyo} Ryo).`
    );
    return { ok: true, quest: def };
}

export function acceptQuest(player, questId) {
    const def = QUEST_BY_ID[questId];
    if (!def) return { ok: false, reason: "Nhiệm vụ không tồn tại." };
    const rankIndex = Number(player.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0);
    if (rankIndex < def.minRankIndex) {
        return { ok: false, reason: `Cần cấp bậc cao hơn để nhận nhiệm vụ hạng ${def.rank}.` };
    }
    if (getActiveQuest(player)) {
        return { ok: false, reason: "Hãy hoàn thành hoặc hủy nhiệm vụ hiện tại trước." };
    }
    player.setDynamicProperty(
        PLAYER_DP.ACTIVE_QUEST,
        JSON.stringify({
            id: def.id,
            progress: 0,
            goal: def.goal,
            startedTick: system.currentTick
        })
    );
    playSoundSafe(player, "note.pling", { volume: 0.65, pitch: 1.25 });
    player.sendMessage(`§e[Nhiệm Vụ Hạng ${def.rank}] §fĐã nhận: §a${def.title} §7(${def.desc})`);
    return { ok: true, quest: def };
}

export function handleQuestKillProgress(player, deadEntity) {
    if (!player?.isValid || !deadEntity) return;
    const active = getActiveQuest(player);
    if (!active) return;
    const def = QUEST_BY_ID[active.id];
    if (!def) return;

    const isZetsu = deadEntity.typeId === "naruto:white_zetsu";
    let matched = false;
    if (def.type === "kill_zetsu" && isZetsu) {
        matched = true;
    } else if (def.type === "kill_monster") {
        try {
            const fam = deadEntity.getComponent("type_family");
            if (isZetsu || fam?.hasTypeFamily?.("monster")) {
                matched = true;
            }
        } catch {
            matched = isZetsu;
        }
    }
    if (!matched) return;

    const next = Math.min(def.goal, Number(active.progress ?? 0) + 1);
    active.progress = next;
    player.setDynamicProperty(PLAYER_DP.ACTIVE_QUEST, JSON.stringify(active));
    if (next >= def.goal) {
        player.sendMessage(`§a[Nhiệm Vụ] §f${def.title}: §e${next}/${def.goal} §a(Đã đủ! Gặp Hokage Tsunade hoặc mở Cuộn Bí Kíp để nhận thưởng).`);
    } else {
        player.sendMessage(`§7[Nhiệm Vụ] §f${def.title}: §e${next}/${def.goal}`);
    }
}

export function spawnAlliedVillageNpcs(player) {
    if (!player?.isValid) return 0;
    const dim = player.dimension;
    const base = player.location;
    let spawned = 0;

    for (const npc of ALLIED_NPCS) {
        const pos = {
            x: Math.floor(base.x + npc.offset.x) + 0.5,
            y: Math.floor(base.y),
            z: Math.floor(base.z + npc.offset.z) + 0.5
        };
        try {
            const ent = dim.spawnEntity(npc.entityId, pos);
            ent.nameTag = `${npc.name}\n§7${npc.role}`;
            spawnRing(dim, "naruto:chakra_aura", pos, 1.3, 8, 0.2);
            spawned += 1;
        } catch {
            // Bỏ qua nếu vị trí không hợp lệ
        }
    }
    playDimSoundSafe(dim, "beacon.activate", base, { volume: 0.7, pitch: 1.2 });
    player.sendMessage(`§a[Làng Lá] §fĐã triệu hồi §e${spawned}/6 NPC Đồng minh §fquanh bạn!`);
    return spawned;
}

export function spawnWhiteZetsuWave(dim, center, count, elites = 0, tag = "") {
    const ids = [];
    const total = count + elites;
    for (let i = 0; i < total; i++) {
        const angle = (i / Math.max(1, total)) * Math.PI * 2;
        const dist = 5.5 + (i % 2) * 1.5;
        const pos = {
            x: center.x + Math.cos(angle) * dist,
            y: center.y + 0.2,
            z: center.z + Math.sin(angle) * dist
        };
        try {
            const z = dim.spawnEntity("naruto:white_zetsu", pos);
            const isElite = i >= count;
            if (isElite) {
                try { z.triggerEvent("naruto:become_elite"); } catch { /* ignore */ }
                z.nameTag = "§a[Tinh Anh] §fWhite Zetsu";
            } else {
                z.nameTag = "§fWhite Zetsu";
            }
            if (tag) z.addTag(tag);
            spawnParticleSafe(dim, "naruto:wood_leaf", { x: pos.x, y: pos.y + 1.0, z: pos.z });
            ids.push(z.id);
        } catch {
            // ignore
        }
    }
    return ids;
}

function cleanupExamEntities(examRec) {
    if (!examRec) return;
    for (const id of examRec.remainingIds) {
        const ent = world.getEntity(id);
        if (ent?.isValid) {
            try { ent.remove(); } catch { /* ignore */ }
        }
    }
    examRec.remainingIds.clear();
}

export function startNinjaExam(player, examId, bypassPrereq = false) {
    if (!player?.isValid) return { ok: false, reason: "Người chơi không hợp lệ." };
    const def = EXAM_DEFINITIONS[examId];
    if (!def) return { ok: false, reason: "Kỳ thi không tồn tại." };
    if (activeExams.has(player.id)) {
        return { ok: false, reason: "Bạn đang trong một kỳ thi rồi!" };
    }

    const rankIndex = Number(player.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0);
    const xp = Number(player.getDynamicProperty(PLAYER_DP.XP) ?? 0);
    if (!bypassPrereq) {
        if (rankIndex < def.minRankIndex) {
            return { ok: false, reason: `Cần ít nhất bậc ${getRankInfo(def.minRankIndex).name}.` };
        }
        if (xp < def.minXp) {
            return { ok: false, reason: `Cần tối thiểu ${def.minXp} XP (hiện có ${xp}).` };
        }
        if (!spendRyo(player, def.feeRyo)) {
            return { ok: false, reason: `Cần ${def.feeRyo} Ryo lệ phí dự thi.` };
        }
    }

    const wave = def.waves[0];
    const ids = spawnWhiteZetsuWave(player.dimension, player.location, wave.count, wave.elites, `exam:${player.id}`);
    activeExams.set(player.id, {
        examId: def.id,
        waveIdx: 0,
        remainingIds: new Set(ids),
        endTick: system.currentTick + def.timeLimitTicks
    });
    playSoundSafe(player, "mob.enderdragon.growl", { volume: 0.45, pitch: 1.4 });
    player.sendMessage(`§c[${def.name}] §fBắt đầu §e${wave.label}§f! Đánh bại §e${ids.length} White Zetsu§f.`);
    return { ok: true, exam: def };
}

function advanceExamProgress(player, deadId) {
    const rec = activeExams.get(player.id);
    if (!rec || !rec.remainingIds.has(deadId)) return;
    rec.remainingIds.delete(deadId);
    const def = EXAM_DEFINITIONS[rec.examId];
    if (!def) {
        activeExams.delete(player.id);
        return;
    }

    if (rec.remainingIds.size > 0) {
        player.sendMessage(`§e[${def.name}] §fCòn lại §c${rec.remainingIds.size} §fmục tiêu trong vòng này.`);
        return;
    }

    const nextWaveIdx = rec.waveIdx + 1;
    if (nextWaveIdx < def.waves.length) {
        const wave = def.waves[nextWaveIdx];
        const ids = spawnWhiteZetsuWave(player.dimension, player.location, wave.count, wave.elites, `exam:${player.id}`);
        rec.waveIdx = nextWaveIdx;
        rec.remainingIds = new Set(ids);
        playSoundSafe(player, "note.pling", { volume: 0.8, pitch: 0.85 });
        player.sendMessage(`§c[${def.name}] §fVượt vòng trước! Sang §e${wave.label}§f (${ids.length} mục tiêu).`);
        return;
    }

    // Hoàn thành kỳ thi
    activeExams.delete(player.id);
    const curStatus = String(player.getDynamicProperty(PLAYER_DP.EXAM_STATUS) ?? "none");
    const priority = { none: 0, chunin_ready: 1, jonin_ready: 2, kage_ready: 3 };
    if ((priority[def.unlockStatus] ?? 0) > (priority[curStatus] ?? 0)) {
        player.setDynamicProperty(PLAYER_DP.EXAM_STATUS, def.unlockStatus);
    }
    addNinjaXp(player, def.xpReward, true);
    addRyo(player, def.ryoReward);
    playSoundSafe(player, "ui.toast.challenge_complete", { volume: 0.85, pitch: 1.0 });
    spawnRing(player.dimension, "naruto:sage_energy", player.location, 2.5, 14, 0.4);
    player.sendMessage(
        `§a[ĐỖ ${def.name.toUpperCase()}!] §fBạn đã mở điều kiện thăng cấp tại §eHokage Tsunade §f(+${def.xpReward} XP, +${def.ryoReward} Ryo)!`
    );
}

export async function openShopMenu(player, shopKey) {
    if (!player?.isValid) return;
    const items = SHOP_ITEMS[shopKey] ?? [];
    const ryo = getRyo(player);
    const title = shopKey === "ramen" ? "Quán Ichiraku Ramen" : "Cửa Hàng Nhẫn Cụ Tenten";

    const form = new ActionFormData()
        .title(title)
        .body(`§6Ryo hiện có: §e${ryo} Ryo\n§7Chọn vật phẩm muốn mua:`);
    for (const it of items) {
        form.button(`${it.name} ×${it.amount} — ${it.price} Ryo\n§7${it.desc}`);
    }
    form.button("Đóng");

    const res = await form.show(player);
    if (res.canceled || res.selection === undefined || res.selection >= items.length) return;
    const pick = items[res.selection];
    if (!spendRyo(player, pick.price)) {
        player.sendMessage(`§c[Cửa Hàng] §fKhông đủ Ryo! Cần §e${pick.price} Ryo §f(hiện có ${ryo} Ryo).`);
        playSoundSafe(player, "note.bass", { volume: 0.6, pitch: 0.7 });
        return;
    }
    giveItemSafely(player, pick.itemId, pick.amount);
    playSoundSafe(player, "random.orb", { volume: 0.75, pitch: 1.35 });
    player.sendMessage(`§a[Cửa Hàng] §fĐã mua §e${pick.name} ×${pick.amount} §f(-${pick.price} Ryo · Còn ${getRyo(player)} Ryo).`);
}

export async function openHokageMenu(player) {
    if (!player?.isValid) return;
    const rankIndex = Number(player.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0);
    const rank = getRankInfo(rankIndex);
    const active = getActiveQuest(player);
    const activeDef = active ? QUEST_BY_ID[active.id] : null;
    const examStatus = String(player.getDynamicProperty(PLAYER_DP.EXAM_STATUS) ?? "none");

    let body = `§eCấp bậc: §f${rank.name} §7| §eKỳ thi: §f${EXAM_STATUS_DISPLAY_NAMES[examStatus] ?? examStatus}\n`;
    if (active && activeDef) {
        const cur = activeDef.type === "collect_item" ? countInventoryItem(player, activeDef.targetItem) : Number(active.progress ?? 0);
        body += `\n§aĐang làm [Hạng ${activeDef.rank}]: §f${activeDef.title} (§e${cur}/${activeDef.goal}§f)`;
    } else {
        body += `\n§7Hiện chưa nhận nhiệm vụ nào. Chọn bên dưới:`;
    }

    const form = new ActionFormData().title("Hokage Tsunade — Nhiệm Vụ").body(body);
    const actions = [];

    if (active && activeDef) {
        form.button("§aTrả Nhiệm Vụ / Nhận Thưởng");
        actions.push(() => {
            const r = completeActiveQuest(player);
            if (!r.ok) player.sendMessage(`§c[Nhiệm Vụ] §f${r.reason}`);
        });
        form.button("§cHủy Nhiệm Vụ Hiện Tại");
        actions.push(() => {
            clearActiveQuest(player);
            player.sendMessage("§7[Nhiệm Vụ] §fĐã hủy nhiệm vụ hiện tại.");
        });
    } else {
        const available = QUEST_DEFINITIONS.filter((q) => q.minRankIndex <= rankIndex);
        for (const q of available.slice(0, 8)) {
            form.button(`[${q.rank}] ${q.title}\n§7+${q.xpReward} XP · +${q.ryoReward} Ryo`);
            actions.push(() => {
                const r = acceptQuest(player, q.id);
                if (!r.ok) player.sendMessage(`§c[Nhiệm Vụ] §f${r.reason}`);
            });
        }
    }

    form.button("§eThăng Cấp Ninja (Rank)");
    actions.push(() => {
        const promo = tryPromoteRank(player);
        if (promo.ok) {
            player.sendMessage(`§a[Thăng Cấp] §fChúc mừng bạn đạt rank §e${promo.rank.name} §f(+${promo.spGained} SP)!`);
        } else {
            player.sendMessage(`§c[Thăng Cấp] §f${promo.reason}`);
        }
    });
    form.button("Đóng");

    const res = await form.show(player);
    if (res.canceled || res.selection === undefined || res.selection >= actions.length) return;
    actions[res.selection]();
}

export async function openSenseiMenu(player) {
    if (!player?.isValid) return;
    const sp = Number(player.getDynamicProperty(PLAYER_DP.SP) ?? 0);
    const ryo = getRyo(player);
    const form = new ActionFormData()
        .title("Sư Phụ Kakashi — Huấn Luyện")
        .body(`§6Ryo: §e${ryo} §7| §dSP khả dụng: §f${sp}\n§7Chọn bài luyện tập hoặc sắp xếp lại chỉ số:`)
        .button(`Luyện Tập Thực Chiến (+${SENSEI_TRAIN_XP} XP)\n§7Phí ${SENSEI_TRAIN_FEE} Ryo · Hồi 2 phút`)
        .button(`Tẩy Điểm Chỉ Số (Reset SP)\n§7Phí ${SENSEI_RESPEC_FEE} Ryo`)
        .button("Đóng");

    const res = await form.show(player);
    if (res.canceled) return;
    if (res.selection === 0) {
        const now = system.currentTick;
        const readyTick = senseiCooldownMap.get(player.id) ?? 0;
        if (now < readyTick) {
            const sec = Math.ceil((readyTick - now) / 20);
            player.sendMessage(`§e[Kakashi] §fHãy nghỉ ngơi thêm §c${sec}s §ftrước buổi tập kế tiếp!`);
            return;
        }
        if (!spendRyo(player, SENSEI_TRAIN_FEE)) {
            player.sendMessage(`§c[Kakashi] §fCần ${SENSEI_TRAIN_FEE} Ryo cho buổi luyện tập.`);
            return;
        }
        senseiCooldownMap.set(player.id, now + SENSEI_TRAIN_COOLDOWN_TICKS);
        addNinjaXp(player, SENSEI_TRAIN_XP, false);
        playSoundSafe(player, "random.levelup", { volume: 0.7, pitch: 1.1 });
        player.sendMessage(`§b[Kakashi] §fKhá lắm! Nhận §a+${SENSEI_TRAIN_XP} XP §f(-${SENSEI_TRAIN_FEE} Ryo).`);
    } else if (res.selection === 1) {
        const nin = Number(player.getDynamicProperty(PLAYER_DP.STAT_NIN) ?? 0);
        const tai = Number(player.getDynamicProperty(PLAYER_DP.STAT_TAI) ?? 0);
        const gen = Number(player.getDynamicProperty(PLAYER_DP.STAT_GEN) ?? 0);
        const med = Number(player.getDynamicProperty(PLAYER_DP.STAT_MED) ?? 0);
        const refund = nin + tai + gen + med;
        if (refund <= 0) {
            player.sendMessage("§7[Kakashi] §fBạn chưa cộng điểm chỉ số nào để tẩy.");
            return;
        }
        if (!spendRyo(player, SENSEI_RESPEC_FEE)) {
            player.sendMessage(`§c[Kakashi] §fCần ${SENSEI_RESPEC_FEE} Ryo để tẩy điểm chỉ số.`);
            return;
        }
        player.setDynamicProperty(PLAYER_DP.STAT_NIN, 0);
        player.setDynamicProperty(PLAYER_DP.STAT_TAI, 0);
        player.setDynamicProperty(PLAYER_DP.STAT_GEN, 0);
        player.setDynamicProperty(PLAYER_DP.STAT_MED, 0);
        player.setDynamicProperty(PLAYER_DP.SP, sp + refund);
        computeMaxChakra(player);
        player.sendMessage(`§a[Kakashi] §fĐã hoàn trả §d+${refund} SP §f(-${SENSEI_RESPEC_FEE} Ryo).`);
    }
}

export async function openExamProctorMenu(player) {
    if (!player?.isValid) return;
    const status = String(player.getDynamicProperty(PLAYER_DP.EXAM_STATUS) ?? "none");
    const active = activeExams.get(player.id);
    const body =
        `§eTrạng thái kỳ thi: §f${EXAM_STATUS_DISPLAY_NAMES[status] ?? status}\n` +
        `§6Ryo hiện có: §e${getRyo(player)}\n` +
        (active ? `§cĐang thi: ${EXAM_DEFINITIONS[active.examId]?.name ?? active.examId} (Còn ${active.remainingIds.size} mục tiêu)` : `§7Chọn kỳ thi để bắt đầu vòng đấu White Zetsu:`);

    const form = new ActionFormData()
        .title("Giám Khảo Ibiki — Kỳ Thi Ninja")
        .body(body)
        .button("Kỳ Thi Chunin (2 Vòng Zetsu)\n§7Genin · 250 XP · Phí 50 Ryo")
        .button("Thử Thách Jonin (3 Vòng Zetsu)\n§7Chunin · 700 XP · Phí 150 Ryo")
        .button("Đóng");

    const res = await form.show(player);
    if (res.canceled) return;
    if (res.selection === 0) {
        const r = startNinjaExam(player, "chunin", false);
        if (!r.ok) player.sendMessage(`§c[Kỳ Thi] §f${r.reason}`);
    } else if (res.selection === 1) {
        const r = startNinjaExam(player, "jonin", false);
        if (!r.ok) player.sendMessage(`§c[Kỳ Thi] §f${r.reason}`);
    }
}

export async function openMedicMenu(player) {
    if (!player?.isValid) return;
    const rankIndex = Number(player.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0);
    const free = rankIndex <= 1;
    const feeLabel = free ? "Miễn phí (Học viên/Genin)" : `${MEDIC_HEAL_FEE} Ryo`;

    const form = new ActionFormData()
        .title("Y Nhẫn Sakura — Trị Liệu")
        .body(`§7Trị liệu hồi đầy HP, hồi đầy Chakra & xóa toàn bộ hiệu ứng xấu.\n§eChi phí: §f${feeLabel}`)
        .button("Trị Liệu Ngay")
        .button("Đóng");

    const res = await form.show(player);
    if (res.canceled || res.selection !== 0) return;
    if (!free && !spendRyo(player, MEDIC_HEAL_FEE)) {
        player.sendMessage(`§c[Y Nhẫn] §fCần ${MEDIC_HEAL_FEE} Ryo để trị liệu.`);
        return;
    }
    const hp = player.getComponent("health");
    if (hp) hp.setCurrentValue(hp.effectiveMax);
    const maxC = computeMaxChakra(player);
    player.setDynamicProperty(PLAYER_DP.CHAKRA, maxC);
    try {
        for (const eff of ["poison", "wither", "weakness", "slowness", "blindness", "nausea", "mining_fatigue"]) {
            player.removeEffect(eff);
        }
    } catch {
        // ignore
    }
    spawnRing(player.dimension, "naruto:wood_leaf", player.location, 1.8, 10, 0.3);
    playSoundSafe(player, "random.levelup", { volume: 0.65, pitch: 1.45 });
    player.sendMessage(`§a[Y Nhẫn Sakura] §fĐã hồi đầy HP & Chakra (${maxC}/${maxC})!`);
}

export async function openNpcMenu(player, entityId) {
    if (entityId === "naruto:npc_hokage") return openHokageMenu(player);
    if (entityId === "naruto:npc_merchant") return openShopMenu(player, "merchant");
    if (entityId === "naruto:npc_ramen") return openShopMenu(player, "ramen");
    if (entityId === "naruto:npc_sensei") return openSenseiMenu(player);
    if (entityId === "naruto:exam_proctor") return openExamProctorMenu(player);
    if (entityId === "naruto:npc_medic") return openMedicMenu(player);
}

export async function openPhase7HubMenu(player) {
    if (!player?.isValid) return;
    const active = getActiveQuest(player);
    const activeDef = active ? QUEST_BY_ID[active.id] : null;
    const status = String(player.getDynamicProperty(PLAYER_DP.EXAM_STATUS) ?? "none");
    const ryo = getRyo(player);

    const body =
        `§6Ryo: §e${ryo} §7| §eKỳ thi: §f${EXAM_STATUS_DISPLAY_NAMES[status] ?? status}\n` +
        (activeDef
            ? `§aNhiệm vụ đang làm: §f[${activeDef.rank}] ${activeDef.title}`
            : `§7Chưa có nhiệm vụ đang nhận.`);

    const form = new ActionFormData()
        .title("Làng Lá — NPC, Shop & Nhiệm Vụ")
        .body(body)
        .button("Nhiệm Vụ D–S (Hokage Tsunade)")
        .button("Cửa Hàng Vũ Khí (Tenten)")
        .button("Quán Ichiraku Ramen (Teuchi)")
        .button("Huấn Luyện & Tẩy SP (Kakashi)")
        .button("Kỳ Thi Chunin / Jonin (Ibiki)")
        .button("Trị Liệu Y Nhẫn (Sakura)")
        .button("Đóng");

    const res = await form.show(player);
    if (res.canceled) return;
    switch (res.selection) {
        case 0: await openHokageMenu(player); break;
        case 1: await openShopMenu(player, "merchant"); break;
        case 2: await openShopMenu(player, "ramen"); break;
        case 3: await openSenseiMenu(player); break;
        case 4: await openExamProctorMenu(player); break;
        case 5: await openMedicMenu(player); break;
        default: break;
    }
}

export function processPhase7Tick(currentTick) {
    for (const [playerId, rec] of [...activeExams.entries()]) {
        const player = world.getPlayers().find((p) => p.id === playerId);
        if (!player?.isValid) {
            cleanupExamEntities(rec);
            activeExams.delete(playerId);
            continue;
        }
        if (currentTick >= rec.endTick) {
            cleanupExamEntities(rec);
            activeExams.delete(playerId);
            player.sendMessage("§c[Kỳ Thi] §fĐã hết thời gian! Hãy hồi phục và thi lại nhé.");
        }
    }
}

export function registerPhase7Hooks() {
    if (phase7HooksRegistered) return;
    phase7HooksRegistered = true;

    // Tương tác trực tiếp với 6 NPC Đồng minh
    world.afterEvents.playerInteractWithEntity.subscribe((ev) => {
        const player = ev.player;
        const target = ev.target;
        if (!player?.isValid || !target?.isValid) return;
        if (!ALLIED_NPC_BY_ENTITY[target.typeId]) return;
        system.run(() => {
            openNpcMenu(player, target.typeId);
        });
    });

    // Bảo vệ 6 NPC Đồng minh không bị giết nhầm
    world.beforeEvents.entityHurt.subscribe((ev) => {
        const hurt = ev.hurtEntity;
        if (!hurt?.isValid) return;
        if (ALLIED_NPC_BY_ENTITY[hurt.typeId]) {
            ev.cancel = true;
        }
    });

    // White Zetsu phân bào 1 lần khi dưới 40% HP
    world.afterEvents.entityHurt.subscribe((ev) => {
        const hurt = ev.hurtEntity;
        if (!hurt?.isValid || hurt.typeId !== "naruto:white_zetsu") return;
        if (hurt.hasTag(ZETSU_TAG_SPLIT_DONE) || hurt.hasTag(ZETSU_TAG_CLONE)) return;
        const hp = hurt.getComponent("health");
        if (!hp || hp.currentValue <= 0 || hp.currentValue > hp.effectiveMax * ZETSU_SPLIT_HP_RATIO) return;

        hurt.addTag(ZETSU_TAG_SPLIT_DONE);
        system.run(() => {
            if (!hurt.isValid) return;
            try {
                const clonePos = {
                    x: hurt.location.x + (Math.random() > 0.5 ? 1.2 : -1.2),
                    y: hurt.location.y,
                    z: hurt.location.z + (Math.random() > 0.5 ? 1.2 : -1.2)
                };
                const clone = hurt.dimension.spawnEntity("naruto:white_zetsu", clonePos);
                clone.addTag(ZETSU_TAG_CLONE);
                clone.addTag(ZETSU_TAG_SPLIT_DONE);
                clone.nameTag = "§7[Phân Bào] §fWhite Zetsu";
                try { clone.triggerEvent("naruto:become_clone"); } catch { /* ignore */ }
                spawnRing(hurt.dimension, "naruto:wood_leaf", hurt.location, 1.5, 8, 0.3);
                playDimSoundSafe(hurt.dimension, "random.pop", hurt.location, { volume: 0.65, pitch: 0.75 });
            } catch {
                // ignore
            }
        });
    });

    // Tiến độ nhiệm vụ + Kỳ thi khi tiêu diệt mob
    world.afterEvents.entityDie.subscribe((ev) => {
        const dead = ev.deadEntity;
        if (!dead) return;
        const killer = ev.damageSource?.damagingEntity;

        if (dead.typeId === "minecraft:player") {
            const examRec = activeExams.get(dead.id);
            if (examRec) {
                cleanupExamEntities(examRec);
                activeExams.delete(dead.id);
                dead.sendMessage("§c[Kỳ Thi] §fBạn đã gục ngã trong kỳ thi! Hãy hồi phục và thử lại.");
            }
            return;
        }

        if (killer?.typeId === "minecraft:player") {
            handleQuestKillProgress(killer, dead);
        }
        // Kiểm tra nếu mob là mục tiêu của kỳ thi nào đó
        for (const [playerId, rec] of activeExams.entries()) {
            if (rec.remainingIds.has(dead.id)) {
                const owner = world.getPlayers().find((p) => p.id === playerId);
                if (owner?.isValid) advanceExamProgress(owner, dead.id);
                break;
            }
        }
    });

    world.afterEvents.playerLeave.subscribe((ev) => {
        const rec = activeExams.get(ev.playerId);
        if (rec) {
            cleanupExamEntities(rec);
            activeExams.delete(ev.playerId);
        }
        senseiCooldownMap.delete(ev.playerId);
    });
}
