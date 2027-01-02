import { system, world } from "@minecraft/server";
import { consumeChakra } from "../chakra.js";
import { isLowMobileMode } from "../utils/helpers.js";
import { playSoundSafe, spawnParticleSafe, spawnRing } from "../utils/vfx.js";

const CHAKRA_COST_PER_HALF_SEC = 2; // 4 Chakra / giây khi đang chạy Ninja
const DOUBLE_SNEAK_WINDOW_TICKS = 14; // 0.7s

const activeSprintSet = new Set();
const sprintingAnimTickMap = new Map();
const wasSneakingMap = new Map();
const lastSneakEdgeTick = new Map();

export function isChakraSprintActive(playerId) {
    return activeSprintSet.has(playerId);
}

export function setChakraSprint(player, enabled, silent = false) {
    if (!player?.isValid) return false;
    if (enabled) {
        if (activeSprintSet.has(player.id)) return true;
        activeSprintSet.add(player.id);
        player.addTag("naruto_chakra_sprint");
        if (!silent) {
            playSoundSafe(player, "random.orb", { volume: 0.55, pitch: 1.45 });
            playSoundSafe(player, "mob.enderdragon.flap", { volume: 0.45, pitch: 1.6 });
            spawnRing(player.dimension, "naruto:wind_slash", player.location, 1.4, 8, 0.25, "minecraft:cloud");
            player.onScreenDisplay?.setActionBar("§b§lCHẠY NINJA BẬT §7(-4 Chakra/s · Nhồi ngồi 2 lần để tắt)");
        }
        return true;
    }
    if (!activeSprintSet.has(player.id)) return false;
    activeSprintSet.delete(player.id);
    sprintingAnimTickMap.delete(player.id);
    player.removeTag("naruto_chakra_sprint");
    try {
        player.removeEffect("speed");
    } catch {
        // ignore
    }
    if (!silent) {
        player.onScreenDisplay?.setActionBar("§7Chạy Ninja: Đã tắt");
    }
    return false;
}

export function toggleChakraSprint(player) {
    return setChakraSprint(player, !isChakraSprintActive(player.id));
}

export function processChakraSprintToggleTick(player, currentTick) {
    if (!player?.isValid) return;
    const sneaking = Boolean(player.isSneaking);
    const was = wasSneakingMap.get(player.id) ?? false;
    wasSneakingMap.set(player.id, sneaking);

    // Rising edge: player just tapped Sneak
    if (sneaking && !was) {
        const lastTick = lastSneakEdgeTick.get(player.id) ?? -9999;
        if (currentTick - lastTick <= DOUBLE_SNEAK_WINDOW_TICKS) {
            lastSneakEdgeTick.delete(player.id);
            toggleChakraSprint(player);
        } else {
            lastSneakEdgeTick.set(player.id, currentTick);
        }
    }
}

export function processChakraSprintTick(player, currentTick) {
    if (!player?.isValid) return;
    if (!activeSprintSet.has(player.id)) return;

    const vel = player.getVelocity?.() ?? { x: 0, z: 0 };
    const hSpeed = Math.hypot(vel.x ?? 0, vel.z ?? 0);
    const isMoving = hSpeed > 0.14 && !player.isSneaking && !player.isSwimming;

    if (!isMoving) {
        sprintingAnimTickMap.delete(player.id);
        return;
    }

    const ok = consumeChakra(player, CHAKRA_COST_PER_HALF_SEC, currentTick);
    if (!ok) {
        setChakraSprint(player, false, true);
        player.sendMessage("§c[Chạy Ninja] §fKhông đủ Chakra — đã chuyển về chạy bình thường!");
        return;
    }

    try {
        player.addEffect("speed", 16, { amplifier: 1, showParticles: false });
        const lastAnimTick = sprintingAnimTickMap.get(player.id) ?? -9999;
        if (currentTick - lastAnimTick >= 40) {
            sprintingAnimTickMap.set(player.id, currentTick);
            player.playAnimation("animation.naruto_player.naruto_run", {
                blendOutTime: 0.16,
                controller: "naruto_chakra_sprint_ctrl",
                stopExpression: "!q.is_on_ground || q.is_sneaking || q.is_swimming || q.ground_speed <= 0.10"
            });
        }
        if (!isLowMobileMode()) {
            const dir = player.getViewDirection?.() ?? { x: 0, z: 1 };
            const len = Math.hypot(dir.x, dir.z) || 1;
            const bx = -dir.x / len;
            const bz = -dir.z / len;
            spawnParticleSafe(player.dimension, "naruto:wind_slash", {
                x: player.location.x + bx * 0.5,
                y: player.location.y + 0.2,
                z: player.location.z + bz * 0.5
            }, "minecraft:cloud");
            spawnParticleSafe(player.dimension, "naruto:chakra_aura", {
                x: player.location.x + bx * 0.75,
                y: player.location.y + 0.65,
                z: player.location.z + bz * 0.75
            });
        }
        player.onScreenDisplay?.setActionBar("§bChạy Ninja §7(Tốc độ II · -4 Chakra/s)");
    } catch {
        // Fallback safely
    }
}

export function registerChakraSprintCleanup() {
    world.afterEvents.playerLeave?.subscribe((ev) => {
        activeSprintSet.delete(ev.playerId);
        sprintingAnimTickMap.delete(ev.playerId);
        wasSneakingMap.delete(ev.playerId);
        lastSneakEdgeTick.delete(ev.playerId);
    });
}
