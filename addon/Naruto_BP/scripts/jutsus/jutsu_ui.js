import { system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { ELEMENT_DISPLAY_NAMES, PLAYER_DP } from "../config/constants.js";
import { getRankInfo } from "../rank.js";
import { parseJsonSafe } from "../utils/helpers.js";
import { ensurePlayerProfile } from "../utils/storage.js";
import {
    BASIC_ELEMENTS,
    ensurePlayerActiveElement,
    getEnvironmentalMultiplier,
    getPlayerElements
} from "./elements.js";
import {
    canPlayerUnlockJutsu,
    getUnlockedJutsus,
    unlockJutsuForPlayer
} from "./jutsu_engine.js";
import { JUTSU_LIST, getJutsuById } from "./jutsu_registry.js";

const GROUPS = [
    { key: "fire", label: "Hỏa Độn (4 chiêu)", filter: (j) => j.kind !== "phase6" && (j.element ?? "none") === "fire" },
    { key: "water", label: "Thủy Độn (4 chiêu)", filter: (j) => j.kind !== "phase6" && (j.element ?? "none") === "water" },
    { key: "wind", label: "Phong Độn (4 chiêu)", filter: (j) => j.kind !== "phase6" && (j.element ?? "none") === "wind" },
    { key: "lightning", label: "Lôi Độn (4 chiêu)", filter: (j) => j.kind !== "phase6" && (j.element ?? "none") === "lightning" },
    { key: "earth", label: "Thổ Độn (4 chiêu)", filter: (j) => j.kind !== "phase6" && (j.element ?? "none") === "earth" },
    { key: "none", label: "Chung & Không Thời Gian (6 chiêu)", filter: (j) => j.kind !== "phase6" && (j.element ?? "none") === "none" },
    { key: "bloodline", label: "Huyết Kế & Đồng Thuật (7 chiêu)", filter: (j) => j.category === "bloodline" },
    { key: "susanoo", label: "Susanoo & Uế Thổ (5 chiêu)", filter: (j) => j.category === "susanoo" || j.category === "edo" },
    { key: "taijutsu", label: "Thể Thuật & Bát Môn (3 chiêu)", filter: (j) => j.category === "taijutsu" },
    { key: "gen_med", label: "Ảo Thuật & Y Thuật (4 chiêu)", filter: (j) => j.category === "genjutsu" || j.category === "medical" },
    { key: "clan", label: "Độc Quyền Gia Tộc (7 chiêu)", filter: (j) => j.category === "clan" }
];

function waitTicks(ticks) {
    return new Promise((resolve) => system.runTimeout(resolve, ticks));
}

async function showFormWithRetry(player, form, tries = 4) {
    for (let i = 0; i < tries; i++) {
        if (!player?.isValid) return { canceled: true };
        const res = await form.show(player);
        if (res.cancelationReason !== "UserBusy") {
            return res;
        }
        await waitTicks(2);
    }
    return { canceled: true };
}

function getQuickSlots(player) {
    const raw = parseJsonSafe(player.getDynamicProperty(PLAYER_DP.QUICK_SLOTS), []);
    const arr = Array.isArray(raw) ? raw.slice(0, 4) : [];
    while (arr.length < 4) arr.push("");
    return arr;
}

export async function openJutsuLibraryMenu(player) {
    if (!player?.isValid) return;
    ensurePlayerProfile(player);
    const activeElem = ensurePlayerActiveElement(player);
    const elems = getPlayerElements(player);
    const unlocked = getUnlockedJutsus(player);
    const slots = getQuickSlots(player);
    const equippedId = String(player.getDynamicProperty(PLAYER_DP.EQUIPPED_JUTSU) ?? "naruto:shunshin");
    const equippedJutsu = getJutsuById(equippedId);

    const slotLines = slots.map((id, i) => {
        const j = id ? getJutsuById(id) : null;
        return `Ô ${i + 1}: ${j ? j.name : "(Trống)"}`;
    }).join("\n");

    const elemNames = elems.length > 0
        ? elems.map((e) => ELEMENT_DISPLAY_NAMES[e] ?? e).join(", ")
        : "Chưa mở (dùng Giấy Quỳ Chakra)";

    const form = new ActionFormData()
        .title("Kho Nhẫn Thuật (52 chiêu)")
        .body(
            `Đang trang bị: §e${equippedJutsu ? equippedJutsu.name : "(Chưa chọn)"}§f\n` +
            `Hệ đã mở: §e${elemNames}§f\n` +
            `Hệ đang kích hoạt: §b${ELEMENT_DISPLAY_NAMES[activeElem] ?? "Chưa mở"}§f\n` +
            `Đã học: §a${unlocked.size}/${JUTSU_LIST.length} chiêu§f\n\n` +
            `${slotLines}`
        )
        .button("Chọn Hệ Nguyên Tố Kích Hoạt");

    for (const g of GROUPS) {
        form.button(g.label);
    }

    const res = await showFormWithRetry(player, form);
    if (res.canceled) return;
    if (res.selection === 0) {
        await openElementSwitchMenu(player);
        return;
    }
    const group = GROUPS[res.selection - 1];
    if (group) {
        await openJutsuGroupMenu(player, group);
    }
}

async function openElementSwitchMenu(player) {
    const elems = getPlayerElements(player);
    if (elems.length === 0) {
        player.sendMessage("§e[Nguyên Tố] §fBạn chưa mở hệ nguyên tố nào. Hãy dùng Giấy Quỳ Chakra để xác định hệ tự nhiên!");
        return;
    }
    const active = ensurePlayerActiveElement(player);
    const form = new ActionFormData()
        .title("Chọn Hệ Nguyên Tố")
        .body("Hệ đang chọn được dùng để tính khắc chế nguyên tố (1.25x / 0.80x) và hiển thị tương tác môi trường.");

    for (const e of elems) {
        const env = getEnvironmentalMultiplier(player, null, e);
        const tag = e === active ? " §a[Đang dùng]" : "";
        const envTag = env.mult !== 1.0 ? ` (${env.mult}x môi trường)` : "";
        form.button(`${ELEMENT_DISPLAY_NAMES[e] ?? e}${envTag}${tag}`);
    }
    form.button("Quay Lại");

    const res = await showFormWithRetry(player, form);
    if (res.canceled) return;
    if (res.selection === elems.length) {
        await openJutsuLibraryMenu(player);
        return;
    }
    const chosen = elems[res.selection];
    if (chosen && BASIC_ELEMENTS.includes(chosen)) {
        player.setDynamicProperty(PLAYER_DP.ACTIVE_ELEMENT, chosen);
        player.sendMessage(`§b[Nguyên Tố] §fĐã chuyển hệ kích hoạt sang §e${ELEMENT_DISPLAY_NAMES[chosen]}§f!`);
    }
    await openJutsuLibraryMenu(player);
}

async function openJutsuGroupMenu(player, group) {
    const unlocked = getUnlockedJutsus(player);
    const equippedId = String(player.getDynamicProperty(PLAYER_DP.EQUIPPED_JUTSU) ?? "naruto:shunshin");
    const jutsus = JUTSU_LIST.filter((j) => (group.filter ? group.filter(j) : (j.element ?? "none") === group.key));
    const isBasicElem = ["fire", "water", "wind", "lightning", "earth"].includes(group.key);
    const env = isBasicElem ? getEnvironmentalMultiplier(player, null, group.key) : { mult: 1.0, label: "" };

    const form = new ActionFormData()
        .title(group.label)
        .body(
            env.label
                ? `Môi trường hiện tại: §e${env.label} (${env.mult}x sát thương)§f\nChọn chiêu để mở khóa hoặc trang bị vào Ấn Ký:`
                : "Chọn chiêu để mở khóa hoặc trang bị (cầm Ấn Ký Nhẫn Thuật, ngồi + bấm để đổi Quick Slot):"
        );

    for (const j of jutsus) {
        const has = unlocked.has(j.id);
        const rankName = getRankInfo(j.minRank).name;
        const eqTag = j.id === equippedId ? " §e★" : "";
        const badge = has ? "§a[Đã mở]" : `§7[Khóa: ${rankName}]`;
        form.button(`${j.name}${eqTag}\n${badge} · ${j.cost} Chakra · ${(j.cooldownTicks / 20).toFixed(0)}s CD`);
    }
    form.button("Quay Lại");

    const res = await showFormWithRetry(player, form);
    if (res.canceled) return;
    if (res.selection === jutsus.length) {
        await openJutsuLibraryMenu(player);
        return;
    }
    const selected = jutsus[res.selection];
    if (selected) {
        await openJutsuDetailMenu(player, selected, group);
    }
}

async function openJutsuDetailMenu(player, jutsuDef, group) {
    const unlocked = getUnlockedJutsus(player);
    const has = unlocked.has(jutsuDef.id);
    const equippedId = String(player.getDynamicProperty(PLAYER_DP.EQUIPPED_JUTSU) ?? "naruto:shunshin");
    const slots = getQuickSlots(player);
    const env = getEnvironmentalMultiplier(player, null, jutsuDef.element);
    const rankName = getRankInfo(jutsuDef.minRank).name;
    const playerRank = getRankInfo(Number(player.getDynamicProperty(PLAYER_DP.RANK_INDEX) ?? 0)).name;
    const check = canPlayerUnlockJutsu(player, jutsuDef);
    const slotIdx = slots.indexOf(jutsuDef.id);

    const statusLine = has
        ? (jutsuDef.id === equippedId
            ? "§aTrạng thái: Đang trang bị ở Ô chính§f"
            : slotIdx >= 0
                ? `§bTrạng thái: Đã gắn Quick Slot ${slotIdx + 1}§f`
                : "§eTrạng thái: Đã mở khóa (chưa trang bị)§f")
        : `§cChưa mở khóa: §f${check.ok ? "Đủ điều kiện để học ngay!" : check.reason}`;

    const body =
        `§e${jutsuDef.name}§f\n` +
        `${statusLine}\n` +
        `Hệ: ${ELEMENT_DISPLAY_NAMES[jutsuDef.element] ?? "Chung"}\n` +
        `Yêu cầu: ${rankName} (Hiện tại: ${playerRank}) | Tiêu hao: ${jutsuDef.cost} Chakra | CD: ${(jutsuDef.cooldownTicks / 20).toFixed(0)}s\n` +
        (jutsuDef.damage > 0 ? `Sát thương cơ bản: ${jutsuDef.damage}\n` : "") +
        (env.label ? `Tương tác môi trường: §b${env.label} (${env.mult}x)§f\n` : "") +
        `\n${jutsuDef.desc}`;

    const form = new ActionFormData().title(jutsuDef.name).body(body);
    if (!has) {
        form.button("Học / Mở Khóa Nhẫn Thuật");
        form.button("Quay Lại");
        const res = await showFormWithRetry(player, form);
        if (res.canceled) return;
        if (res.selection === 0) {
            if (!check.ok) {
                player.sendMessage(`§c[Nhẫn Thuật] §f${check.reason}`);
            } else {
                unlockJutsuForPlayer(player, jutsuDef.id);
                player.sendMessage(`§a[Nhẫn Thuật] §fĐã học thành công §e${jutsuDef.name}§f!`);
                await openJutsuDetailMenu(player, jutsuDef, group);
                return;
            }
        }
        await openJutsuGroupMenu(player, group);
        return;
    }

    form.button("Trang Bị Ngay (Ô chính)");
    form.button("Gắn vào Quick Slot 1");
    form.button("Gắn vào Quick Slot 2");
    form.button("Gắn vào Quick Slot 3");
    form.button("Gắn vào Quick Slot 4");
    form.button("Quay Lại");

    const res = await showFormWithRetry(player, form);
    if (res.canceled) return;
    if (res.selection === 0) {
        player.setDynamicProperty(PLAYER_DP.EQUIPPED_JUTSU, jutsuDef.id);
        player.sendMessage(`§b[Ấn Ký] §fĐã trang bị §e${jutsuDef.name}§f vào Ô chính!`);
    } else if (res.selection >= 1 && res.selection <= 4) {
        const nextSlots = getQuickSlots(player);
        nextSlots[res.selection - 1] = jutsuDef.id;
        player.setDynamicProperty(PLAYER_DP.QUICK_SLOTS, JSON.stringify(nextSlots));
        player.setDynamicProperty(PLAYER_DP.EQUIPPED_JUTSU, jutsuDef.id);
        player.sendMessage(`§b[Ấn Ký] §fĐã gắn §e${jutsuDef.name}§f vào Quick Slot ${res.selection} và trang bị ngay!`);
    }
    await openJutsuGroupMenu(player, group);
}
