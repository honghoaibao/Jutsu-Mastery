import { isLowMobileMode } from "./helpers.js";

export function spawnParticleSafe(dim, particleId, loc, fallbackId = "minecraft:basic_smoke_particle") {
    if (!dim || !loc) return;
    try {
        dim.spawnParticle(particleId, loc);
    } catch {
        if (fallbackId && fallbackId !== particleId) {
            try {
                dim.spawnParticle(fallbackId, loc);
            } catch {
                // ignore
            }
        }
    }
}

export function playSoundSafe(target, soundId, opts = { volume: 0.75, pitch: 1.0 }) {
    if (!target || !soundId) return;
    try {
        target.playSound(soundId, opts);
    } catch {
        // ignore missing sound id
    }
}

export function playDimSoundSafe(dim, soundId, loc, opts = { volume: 0.75, pitch: 1.0 }) {
    if (!dim || !soundId || !loc) return;
    try {
        dim.playSound(soundId, loc, opts);
    } catch {
        // ignore missing sound id
    }
}

export function getBasisFromDir(dir) {
    const dx = Number(dir?.x ?? 0);
    const dy = Number(dir?.y ?? 0);
    const dz = Number(dir?.z ?? 1);
    const hLen = Math.hypot(dx, dz) || 1;
    const fx = dx / hLen;
    const fz = dz / hLen;
    const rx = -fz;
    const rz = fx;
    const f3Len = Math.hypot(dx, dy, dz) || 1;
    return {
        dx: dx / f3Len,
        dy: dy / f3Len,
        dz: dz / f3Len,
        fx,
        fz,
        rx,
        rz
    };
}

export function spawnRing(dim, particleId, center, radius = 2.6, points = 12, yOffset = 0.35, fallbackId = "minecraft:basic_smoke_particle") {
    if (!dim || !center) return;
    const low = isLowMobileMode();
    const count = low ? Math.max(4, Math.floor(points / 2)) : points;
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        spawnParticleSafe(dim, particleId, {
            x: center.x + Math.cos(a) * radius,
            y: center.y + yOffset,
            z: center.z + Math.sin(a) * radius
        }, fallbackId);
    }
}

export function spawnSlashArc(dim, particleId, origin, dir, radius = 1.9, tilt = 0, height = 1.15, points = 7, fallbackId = "minecraft:crit") {
    if (!dim || !origin) return;
    const low = isLowMobileMode();
    const { fx, fz, rx, rz } = getBasisFromDir(dir);
    const count = low ? Math.max(3, Math.ceil(points / 2)) : points;
    for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1 .. +1
        const angle = t * 1.15;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const px = origin.x + (fx * c + rx * s) * radius;
        const pz = origin.z + (fz * c + rz * s) * radius;
        const py = origin.y + height + t * tilt;
        spawnParticleSafe(dim, particleId, { x: px, y: py, z: pz }, fallbackId);
    }
}

export function spawnHelixBeam(dim, particleId, start, dir, range = 12, spiralRadius = 0.45, stepDist = 1.0, fallbackId = "minecraft:basic_smoke_particle") {
    if (!dim || !start) return;
    const low = isLowMobileMode();
    const { dx, dy, dz, rx, rz } = getBasisFromDir(dir);
    const ux = dy * rz - dz * 0; // perpendicular vertical-ish component
    const uy = dz * rx - dx * rz;
    const uz = dx * 0 - dy * rx;
    const uLen = Math.hypot(ux, uy, uz) || 1;
    const vx = ux / uLen;
    const vy = uy / uLen;
    const vz = uz / uLen;
    const inc = low ? stepDist * 1.8 : stepDist;
    let phase = 0;
    for (let d = 1.2; d <= range; d += inc) {
        phase += 1.05;
        const cos = Math.cos(phase) * spiralRadius;
        const sin = Math.sin(phase) * spiralRadius;
        spawnParticleSafe(dim, particleId, {
            x: start.x + dx * d + rx * cos + vx * sin,
            y: start.y + dy * d + vy * sin,
            z: start.z + dz * d + rz * cos + vz * sin
        }, fallbackId);
    }
}

export function spawnPillar(dim, particleId, baseLoc, height = 2.8, steps = 5, radius = 0.35, fallbackId = "minecraft:basic_smoke_particle") {
    if (!dim || !baseLoc) return;
    const low = isLowMobileMode();
    const count = low ? Math.max(2, Math.floor(steps / 2)) : steps;
    for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0.5 : i / (count - 1);
        const angle = frac * Math.PI * 3;
        spawnParticleSafe(dim, particleId, {
            x: baseLoc.x + Math.cos(angle) * radius,
            y: baseLoc.y + 0.25 + frac * height,
            z: baseLoc.z + Math.sin(angle) * radius
        }, fallbackId);
    }
}

export function spawnCastSealBurst(player, particleId = "naruto:chakra_aura", accentSound = "random.click") {
    if (!player?.isValid) return;
    const dim = player.dimension;
    const dir = player.getViewDirection();
    const handPos = {
        x: player.location.x + dir.x * 0.85,
        y: player.location.y + 1.15 + dir.y * 0.4,
        z: player.location.z + dir.z * 0.85
    };
    spawnParticleSafe(dim, particleId, handPos, "minecraft:endrod");
    if (!isLowMobileMode()) {
        spawnRing(dim, "naruto:chakra_aura", { x: player.location.x, y: player.location.y, z: player.location.z }, 1.15, 6, 0.25, "minecraft:endrod");
    }
    playSoundSafe(player, accentSound, { volume: 0.45, pitch: 1.55 });
}
