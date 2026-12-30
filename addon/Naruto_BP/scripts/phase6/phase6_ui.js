/**
 * Giao diện trung tâm Giai đoạn 6: Huyết Kế, Susanoo, Uế Thổ, Tiên Nhân & Bát Môn
 * Chuẩn Minecraft Bedrock 26.10 (@minecraft/server-ui@2.0.0)
 */

import { system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { PLAYER_DP } from "../config/constants.js";
import {
    activateHundredHealings,
    activateSageMode,
    cycleEightGates,
    getActiveGateLevel,
    getActiveMode,
    getPlayerKekkeiList,
    toggleDojutsuMode
} from "../bloodlines/bloodline_system.js";
import { getEightGateDef, getSharinganStageDef } from "../bloodlines/bloodline_data.js";
import {
    castSusanooSignatureSkill,
    cycleSusanooStage,
    getPlayerSusanooHp,
    getPlayerSusanooStage,
    getPlayerSusanooVariant
} from "../susanoo/susanoo_system.js";
import { getSusanooStageDef, getSusanooVariantDef } from "../susanoo/susanoo_data.js";
import { openEdoMenu } from "../edo/edo_system.js";

export async function openPhase6HubMenu(player) {
    if (!player?.isValid) return;
    const mode = getActiveMode(player);
    const shStage = Number(player.getDynamicProperty(PLAYER_DP.SHARINGAN_STAGE) ?? 0);
    const shDef = getSharinganStageDef(shStage);
    const strain = Math.round(Number(player.getDynamicProperty(PLAYER_DP.MS_STRAIN) ?? 0));
    const kekkei = getPlayerKekkeiList(player);
    const susVar = getSusanooVariantDef(getPlayerSusanooVariant(player));
    const susStage = getPlayerSusanooStage(player);
    const susStageDef = getSusanooStageDef(susStage);
    const susHp = getPlayerSusanooHp(player);
    const gate = getActiveGateLevel(player.id);
    const gateDef = getEightGateDef(gate);
    const pool = Math.round(Number(player.getDynamicProperty(PLAYER_DP.HUNDRED_HEALINGS_POOL) ?? 0));

    const body =
        `Trạng thái hiện tại: §b${mode}§f\n` +
        `Sharingan: §c${shDef.name}§f (Mỏi mắt: ${strain}%)\n` +
        `Huyết Kế: §e${kekkei.length > 0 ? kekkei.join(", ") : "Chưa mở"}§f\n` +
        `Susanoo: ${susVar ? `${susVar.colorCode}${susVar.shortName} Cấp ${susStage} (${susStageDef.name}) — ${susHp} HP` : "§7Chưa khắc ấn"}§f\n` +
        `Bát Môn: §c${gateDef.name}§f | Ấn Bách Hào: §d${pool}/300`;

    const form = new ActionFormData()
        .title("Huyết Kế, Susanoo & Cấm Thuật")
        .body(body)
        .button("Bật / Tắt Sharingan")
        .button("Bật / Tắt Byakugan")
        .button("Bật / Tắt Rinnegan")
        .button("Chuyển Cấp Susanoo (1 -> 4)")
        .button("Thi Triển Tuyệt Kỹ Susanoo")
        .button("Quản Lý Uế Thổ Chuyển Sinh (Edo)")
        .button("Chuyển Cổng Bát Môn (1 -> 8)")
        .button("Kích Hoạt Tiên Nhân Thuật (Cóc)")
        .button("Giải Phóng Ấn Bách Hào")
        .button("Đóng");

    const res = await form.show(player);
    if (res.canceled) return;
    const now = system.currentTick;
    switch (res.selection) {
        case 0: toggleDojutsuMode(player, "sharingan"); break;
        case 1: toggleDojutsuMode(player, "byakugan"); break;
        case 2: toggleDojutsuMode(player, "rinnegan"); break;
        case 3: cycleSusanooStage(player, now); break;
        case 4: castSusanooSignatureSkill(player, now); break;
        case 5: await openEdoMenu(player); break;
        case 6: cycleEightGates(player, now); break;
        case 7: activateSageMode(player, "sage_toad", now); break;
        case 8: activateHundredHealings(player, now); break;
        default: break;
    }
}
