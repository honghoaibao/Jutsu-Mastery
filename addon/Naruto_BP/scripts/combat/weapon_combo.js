import { system, world } from "@minecraft/server";
import { restoreChakra } from "../chakra.js";
import { isLowMobileMode } from "../utils/helpers.js";
import {
  playDimSoundSafe,
  spawnHelixBeam,
  spawnParticleSafe,
  spawnPillar,
  spawnRing,
  spawnSlashArc
} from "../utils/vfx.js";

const WEAPON_CFG = {
  "naruto:samehada": {
    "id": "samehada",
    "maxSteps": 4,
    "window": 38,
    "names": [
      "Cắn ngang vây cá",
      "Xé ngược hút lực",
      "Cạp đúp nuốt Chakra",
      "THỦY LAO HÀM CÁ MẬP"
    ],
    "bonus": [
      0,
      1.8,
      3.0,
      5.8
    ],
    "kb": 1.2,
    "lift": 0.38,
    "sound": "mob.phantom.bite",
    "pitch": 0.9,
    "particle": "naruto:water_splash",
    "arcTilt": [0.35, -0.45, 0.25, 0.0],
    "special": "samehada"
  },
  "naruto:kubikiribocho": {
    "id": "kubikiribocho",
    "maxSteps": 3,
    "window": 42,
    "names": [
      "Đoạn đầu hoành trảm",
      "Nặng vai phản trảm",
      "ĐẠI ĐAO TRẢM THỦ"
    ],
    "bonus": [
      0,
      2.6,
      6.5
    ],
    "kb": 1.4,
    "lift": 0.42,
    "sound": "random.explode",
    "pitch": 1.0,
    "particle": "naruto:slash_arc",
    "arcTilt": [0.2, -0.5, 0.0],
    "special": "kubikiribocho"
  },
  "naruto:shibuki": {
    "id": "shibuki",
    "maxSteps": 4,
    "window": 38,
    "names": [
      "Đập cuộn bùa",
      "Hất kích hỏa",
      "Lùi bước kích nổ",
      "BỘC PHÁ LIÊN HOÀN"
    ],
    "bonus": [
      0,
      1.8,
      2.8,
      6.2
    ],
    "kb": 1.45,
    "lift": 0.44,
    "sound": "random.explode",
    "pitch": 1.3,
    "particle": "naruto:fire_orb",
    "arcTilt": [0.3, -0.6, 0.1, 0.0],
    "special": "shibuki"
  },
  "naruto:kusanagi": {
    "id": "kusanagi",
    "maxSteps": 5,
    "window": 34,
    "names": [
      "Rút Iai chớp nhoáng",
      "Chém chéo song ảnh",
      "Cắt ngược thượng thiên",
      "Xoay 360° thanh phong",
      "NHẤT THIỂM"
    ],
    "bonus": [
      0,
      0.9,
      1.5,
      2.2,
      5.0
    ],
    "kb": 0.95,
    "lift": 0.24,
    "sound": "item.trident.throw",
    "pitch": 1.65,
    "particle": "naruto:lightning_arc",
    "arcTilt": [0.15, -0.55, 0.75, 0.0, 0.0],
    "special": "kusanagi"
  },
  "naruto:nuibari": {
    "id": "nuibari",
    "maxSteps": 5,
    "window": 34,
    "names": [
      "Thọc kim trực tuyến",
      "Đâm liên hoàn kép",
      "Xuyên giáp hạ bàn",
      "Khâu vòng trói buộc",
      "ĐOẠT MỆNH NHẤT CHÂM"
    ],
    "bonus": [
      0,
      1.0,
      1.8,
      2.4,
      4.8
    ],
    "kb": 0.72,
    "lift": 0.16,
    "sound": "item.trident.hit",
    "pitch": 1.85,
    "particle": "naruto:slash_arc",
    "arcTilt": [0.0, 0.1, -0.15, 0.25, 0.0],
    "special": "nuibari"
  },
  "naruto:bone_sword": {
    "id": "bone_sword",
    "maxSteps": 4,
    "window": 36,
    "names": [
      "Xẻ sườn cốt nhận",
      "Quất ngược gai xương",
      "Điệu múa xoắn ốc",
      "TẢO QUYẾT CỐT THƯƠNG"
    ],
    "bonus": [
      0,
      1.6,
      2.6,
      4.8
    ],
    "kb": 1.05,
    "lift": 0.34,
    "sound": "mob.skeleton.hurt",
    "pitch": 1.35,
    "particle": "naruto:slash_arc",
    "arcTilt": [0.4, -0.45, 0.65, 0.0],
    "special": "bone_sword"
  },
  "naruto:kiba_blade": {
    "id": "kiba_blade",
    "maxSteps": 6,
    "window": 34,
    "names": [
      "Song lôi chữ X",
      "Chém sét tay phải",
      "Chém sét tay trái",
      "Cắt chéo nâng trời",
      "Lướt xoáy lôi ảnh",
      "BÃO LÔI SONG KIẾM"
    ],
    "bonus": [
      0,
      0.6,
      0.9,
      1.5,
      2.0,
      4.6
    ],
    "kb": 0.92,
    "lift": 0.24,
    "sound": "ambient.weather.thunder",
    "pitch": 1.75,
    "particle": "naruto:lightning_arc",
    "arcTilt": [0.55, -0.55, 0.4, -0.65, 0.0, 0.0],
    "special": "kiba_blade"
  },
  "naruto:hiramekarei": {
    "id": "hiramekarei",
    "maxSteps": 4,
    "window": 38,
    "names": [
      "Khởi khí Chakra",
      "Ép ngang sóng lam",
      "Vươn đại đao",
      "CHAKRA CỰ CHÙY"
    ],
    "bonus": [
      0,
      1.6,
      2.6,
      5.6
    ],
    "kb": 1.32,
    "lift": 0.4,
    "sound": "beacon.power",
    "pitch": 1.4,
    "particle": "naruto:chakra_aura",
    "arcTilt": [0.25, -0.25, 0.55, 0.0],
    "special": "hiramekarei"
  },
  "naruto:kabutowari": {
    "id": "kabutowari",
    "maxSteps": 5,
    "window": 44,
    "names": [
      "Rìu Phủ Khai Sơn",
      "Chùy Đập Phá Thuẫn",
      "Rìu Ghim — Búa Nện",
      "Xoáy Song Khí Phá Giáp",
      "PHÁ GIÁP BĂNG TOÁI!"
    ],
    "bonus": [
      0,
      1.8,
      3.2,
      4.2,
      7.2
    ],
    "kb": 1.38,
    "lift": 0.52,
    "sound": "random.anvil_land",
    "pitch": 0.86,
    "particle": "naruto:earth_dust",
    "arcTilt": [0.42, -0.35, 0.15, -0.5, 0.0],
    "special": "kabutowari"
  },
  "naruto:hidan_scythe": {
    "id": "hidan_scythe",
    "maxSteps": 4,
    "window": 36,
    "names": [
      "Quét lưỡi liềm",
      "Móc kéo về!",
      "Quét thấp cắt chân",
      "LIÊM ĐOẠT 360°"
    ],
    "bonus": [
      0,
      1.2,
      2.0,
      4.8
    ],
    "kb": 1.18,
    "lift": 0.34,
    "sound": "mob.wither.shoot",
    "pitch": 1.35,
    "particle": "naruto:slash_arc",
    "arcTilt": [0.2, 0.35, -0.35, 0.0],
    "special": "hidan_scythe"
  },
  "naruto:gunbai": {
    "id": "gunbai",
    "maxSteps": 4,
    "window": 36,
    "names": [
      "Gạt chắn gió",
      "Hất lốc lên!",
      "Quạt ngang áp suất",
      "CUỒNG PHONG QUẠT"
    ],
    "bonus": [
      0,
      1.0,
      1.8,
      3.6
    ],
    "kb": 1.88,
    "lift": 0.42,
    "sound": "mob.enderdragon.flap",
    "pitch": 1.15,
    "particle": "naruto:wind_slash",
    "arcTilt": [0.15, -0.65, 0.0, 0.0],
    "special": "gunbai"
  },
  "naruto:kunai": {
    "id": "kunai",
    "maxSteps": 4,
    "window": 34,
    "names": [
      "Chém chéo nhanh",
      "Đâm cầm ngược",
      "Đá xoáy gạt",
      "XOAY PHI ĐOẢN"
    ],
    "bonus": [
      0,
      0.8,
      1.4,
      3.0
    ],
    "kb": 0.85,
    "lift": 0.22,
    "sound": "item.trident.throw",
    "pitch": 1.45,
    "particle": "naruto:slash_arc",
    "arcTilt": [0.45, -0.45, 0.25, 0.0],
    "special": "kunai"
  },
  "naruto:chakra_kunai": {
    "id": "chakra_kunai",
    "maxSteps": 5,
    "window": 34,
    "names": [
      "Phong nhận ngang",
      "Đâm khí cắt",
      "Chém đôi chân không",
      "Quét vòng gió sắc",
      "PHI YÊN TRẢM"
    ],
    "bonus": [
      0,
      0.9,
      1.5,
      2.2,
      4.5
    ],
    "kb": 1.02,
    "lift": 0.28,
    "sound": "mob.enderdragon.flap",
    "pitch": 1.7,
    "particle": "naruto:wind_slash",
    "arcTilt": [0.25, -0.35, 0.55, 0.0, 0.0],
    "special": "chakra_kunai"
  },
  "naruto:kunai_hiraishin": {
    "id": "kunai_hiraishin",
    "maxSteps": 5,
    "window": 36,
    "names": [
      "Chớp ngang khắc ấn",
      "Đâm ngược tốc biến",
      "Bật không đá cắt",
      "Xoay ấn 360°",
      "PHI LÔI NHỊ ĐOẠN"
    ],
    "bonus": [
      0,
      1.0,
      1.6,
      2.4,
      5.2
    ],
    "kb": 0.96,
    "lift": 0.28,
    "sound": "mob.endermen.portal",
    "pitch": 1.65,
    "particle": "naruto:lightning_arc",
    "arcTilt": [0.35, -0.35, 0.5, 0.0, 0.0],
    "special": "kunai_hiraishin"
  }
};

const comboState = new Map();

export function resetPlayerCombo(playerId) {
  comboState.delete(playerId);
}

export function handleWeaponComboHit(attacker, victim, itemId) {
  const cfg = WEAPON_CFG[itemId];
  if (!cfg || !attacker || !victim) return 0;

  const now = system.currentTick;
  const prev = comboState.get(attacker.id);
  let step = 1;
  if (prev && prev.itemId === itemId && now - prev.tick <= cfg.window) {
    step = (prev.step % cfg.maxSteps) + 1;
  }
  comboState.set(attacker.id, { itemId, step, tick: now });

  const idx = step - 1;
  const stepName = cfg.names[idx] ?? `Đòn ${step}`;
  const dmgBonus = cfg.bonus[idx] ?? 0;
  const isFinisher = step === cfg.maxSteps;
  const dim = attacker.dimension;
  const low = isLowMobileMode();

  try {
    attacker.playAnimation(`animation.naruto_combat.${cfg.id}_c${step}`, { blendOutTime: 0.14 });
  } catch {
    // ignore animation API issues
  }

  try {
    if (dmgBonus > 0) {
      victim.applyDamage(dmgBonus, { cause: "entityAttack", damagingEntity: attacker });
    }

    const dx = victim.location.x - attacker.location.x;
    const dz = victim.location.z - attacker.location.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const nx = dx / len;
    const nz = dz / len;
    const dir = attacker.getViewDirection?.() ?? { x: nx, y: 0, z: nz };
    const vLoc = { x: victim.location.x, y: victim.location.y + 0.9, z: victim.location.z };
    const tilt = cfg.arcTilt?.[idx] ?? 0;

    // Directional slash ribbon on EVERY combo step + impact spark
    spawnSlashArc(dim, cfg.particle, attacker.location, dir, isFinisher ? 2.5 : 1.9, tilt, 1.15, isFinisher ? 9 : 6, "naruto:slash_arc");
    spawnParticleSafe(dim, "naruto:slash_arc", vLoc, "minecraft:crit");

    // Signature weapon effects across steps and finishers
    switch (cfg.special) {
      case "samehada":
        restoreChakra(attacker, isFinisher ? 10 : step >= 2 ? 4 : 2);
        spawnParticleSafe(dim, "naruto:water_splash", vLoc);
        if (isFinisher) {
          spawnRing(dim, "naruto:water_splash", victim.location, 2.8, 12, 0.5);
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 2.6, 10, 0.25);
          playDimSoundSafe(dim, "random.splash", victim.location, { volume: 0.75, pitch: 0.9 });
        }
        break;
      case "kubikiribocho":
        if (isFinisher) {
          attacker.addEffect("regeneration", 80, { amplifier: 1, showParticles: true });
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 3.0, 12, 0.35);
          spawnRing(dim, "naruto:earth_dust", victim.location, 2.4, 8, 0.2);
        }
        break;
      case "shibuki":
        spawnParticleSafe(dim, "naruto:fire_orb", vLoc);
        if (step === 3) {
          attacker.applyKnockback({ x: -nx * 0.65, z: -nz * 0.65 }, 0.25);
          playDimSoundSafe(dim, "random.fuse", attacker.location, { volume: 0.75, pitch: 1.35 });
        }
        if (isFinisher) {
          victim.applyDamage(1.8, { cause: "entityExplosion", damagingEntity: attacker });
          spawnParticleSafe(dim, "minecraft:large_explosion", vLoc);
          spawnRing(dim, "naruto:fire_orb", victim.location, 3.0, 12, 0.45);
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 3.2, 12, 0.25);
          playDimSoundSafe(dim, "random.explode", victim.location, { volume: 0.85, pitch: 1.0 });
        }
        break;
      case "kusanagi":
        if (step === 4 && !low) {
          spawnRing(dim, "naruto:wind_slash", attacker.location, 2.4, 10, 1.05);
        }
        if (isFinisher) {
          attacker.applyKnockback({ x: nx * 0.75, z: nz * 0.75 }, 0.14);
          spawnHelixBeam(dim, "naruto:lightning_arc", attacker.getHeadLocation(), dir, 5.5, 0.35, 0.9);
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 2.6, 10, 0.4);
          playDimSoundSafe(dim, "ambient.weather.lightning.impact", victim.location, { volume: 0.65, pitch: 1.75 });
        }
        break;
      case "nuibari":
        if (!low) {
          spawnHelixBeam(dim, "naruto:slash_arc", attacker.getHeadLocation(), dir, 3.4, 0.12, 0.85);
        }
        if (step === 4) victim.addEffect("slowness", 45, { amplifier: 1, showParticles: false });
        if (isFinisher) {
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 2.0, 8, 0.8);
          playDimSoundSafe(dim, "random.anvil_land", victim.location, { volume: 0.45, pitch: 1.9 });
        }
        break;
      case "bone_sword":
        if (step === 3 && !low) {
          spawnRing(dim, "naruto:slash_arc", attacker.location, 2.2, 10, 0.95);
        }
        if (isFinisher) {
          victim.addEffect("weakness", 60, { amplifier: 0, showParticles: false });
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 2.6, 10, 0.4);
          spawnPillar(dim, "naruto:slash_arc", victim.location, 2.2, 5, 0.4);
        }
        break;
      case "kiba_blade":
        spawnParticleSafe(dim, "naruto:lightning_arc", vLoc);
        if (isFinisher) {
          victim.applyDamage(1.2, { cause: "lightning", damagingEntity: attacker });
          spawnRing(dim, "naruto:lightning_arc", victim.location, 3.0, 12, 0.7);
          spawnPillar(dim, "naruto:lightning_arc", victim.location, 3.2, 6, 0.4);
          playDimSoundSafe(dim, "ambient.weather.lightning.impact", victim.location, { volume: 0.8, pitch: 1.4 });
        }
        break;
      case "hiramekarei":
        spawnRing(dim, "naruto:chakra_aura", victim.location, isFinisher ? 3.2 : 1.5, isFinisher ? 12 : 6, 0.6);
        if (isFinisher) {
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 3.4, 14, 0.35);
          victim.applyKnockback({ x: nx * 1.45, z: nz * 1.45 }, 0.48);
          playDimSoundSafe(dim, "random.explode", victim.location, { volume: 0.7, pitch: 1.35 });
        }
        break;
      case "kabutowari":
        if (step === 1) {
          // Đòn 1: Rìu phải chém chéo mở giáp
          spawnSlashArc(dim, "naruto:slash_arc", attacker.location, dir, 2.2, 0.45, 1.1, low ? 5 : 8);
          spawnParticleSafe(dim, "naruto:earth_dust", vLoc);
        } else if (step === 2) {
          // Đòn 2: Búa trái quét ngang chấn động làm choáng
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 2.1, low ? 6 : 10, 0.4);
          spawnRing(dim, "naruto:earth_dust", victim.location, 1.8, 6, 0.25);
          victim.addEffect("weakness", 45, { amplifier: 0, showParticles: false });
          playDimSoundSafe(dim, "random.anvil_land", victim.location, { volume: 0.65, pitch: 0.72 });
        } else if (step === 3) {
          // Đòn 3: Rìu ghim lưỡi + Búa tạ nện thẳng lưng rìu (xuyên giáp)
          victim.applyDamage(2.4, { cause: "magic", damagingEntity: attacker });
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 2.4, low ? 8 : 12, 0.65);
          spawnRing(dim, "naruto:gates_steam", victim.location, 1.9, 8, 0.8);
          playDimSoundSafe(dim, "random.anvil_use", victim.location, { volume: 0.75, pitch: 1.15 });
        } else if (step === 4) {
          // Đòn 4: Xoay song khí Rìu + Búa càn quét diện rộng
          spawnRing(dim, "naruto:slash_arc", attacker.location, 2.8, low ? 8 : 14, 1.0);
          spawnRing(dim, "naruto:earth_dust", victim.location, 2.6, 10, 0.3);
          const sweep = dim.getEntities({ location: victim.location, maxDistance: 3.0, excludeFamilies: ["inanimate"] });
          for (const se of sweep) {
            if (se.id !== attacker.id && se.id !== victim.id && se.isValid) {
              se.applyDamage(2.2, { cause: "entityAttack", damagingEntity: attacker });
              se.applyKnockback({ x: nx * 0.6, z: nz * 0.6 }, 0.22);
            }
          }
        }
        if (isFinisher) {
          // Đòn 5: Nhảy bổ Rìu + Nện Búa vỡ giáp toàn diện
          victim.applyDamage(3.8, { cause: "magic", damagingEntity: attacker });
          victim.addEffect("weakness", 90, { amplifier: 1, showParticles: true });
          victim.addEffect("slowness", 70, { amplifier: 1, showParticles: false });
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 3.8, low ? 10 : 16, 0.35);
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 2.1, low ? 8 : 12, 0.85);
          spawnRing(dim, "naruto:earth_dust", victim.location, 3.6, low ? 8 : 14, 0.25);
          if (!low) spawnPillar(dim, "naruto:gates_steam", victim.location, 2.8, 6, 0.35);
          const tremor = dim.getEntities({ location: victim.location, maxDistance: 3.8, excludeFamilies: ["inanimate"] });
          for (const te of tremor) {
            if (te.id !== attacker.id && te.id !== victim.id && te.isValid) {
              te.applyDamage(3.5, { cause: "magic", damagingEntity: attacker });
              te.addEffect("weakness", 60, { amplifier: 0, showParticles: false });
              te.applyKnockback({ x: nx * 0.45, z: nz * 0.45 }, 0.42);
            }
          }
          playDimSoundSafe(dim, "random.anvil_land", victim.location, { volume: 0.9, pitch: 0.68 });
          playDimSoundSafe(dim, "random.explode", victim.location, { volume: 0.9, pitch: 0.78 });
        }
        break;
      case "hidan_scythe":
        if (step === 2) {
          victim.applyKnockback({ x: -nx * 0.9, z: -nz * 0.9 }, 0.25);
        }
        if (isFinisher) {
          victim.addEffect("wither", 60, { amplifier: 0, showParticles: true });
          spawnRing(dim, "naruto:slash_arc", attacker.location, 3.0, 14, 1.0);
          spawnRing(dim, "naruto:amaterasu_flame", victim.location, 2.2, 8, 0.5);
        }
        break;
      case "gunbai":
        if (step === 2) victim.applyKnockback({ x: nx * 0.5, z: nz * 0.5 }, 0.55);
        if (isFinisher) {
          victim.applyKnockback({ x: nx * cfg.kb, z: nz * cfg.kb }, 0.46);
          spawnRing(dim, "naruto:wind_slash", victim.location, 3.2, 12, 0.8);
          spawnRing(dim, "naruto:shockwave_ring", victim.location, 3.4, 12, 0.4);
          playDimSoundSafe(dim, "item.trident.riptide_2", victim.location, { volume: 0.8, pitch: 1.0 });
        }
        break;
      case "kunai":
        if (isFinisher) {
          spawnRing(dim, "naruto:slash_arc", attacker.location, 2.2, 10, 1.05);
        }
        break;
      case "chakra_kunai":
        spawnParticleSafe(dim, "naruto:wind_slash", vLoc);
        if (isFinisher) {
          spawnRing(dim, "naruto:wind_slash", victim.location, 2.8, 12, 0.7);
          spawnParticleSafe(dim, "minecraft:wind_explosion_emitter", vLoc);
          playDimSoundSafe(dim, "item.trident.riptide_1", victim.location, { volume: 0.7, pitch: 1.45 });
        }
        break;
      case "kunai_hiraishin":
        if (isFinisher) {
          attacker.addEffect("speed", 60, { amplifier: 1, showParticles: false });
          spawnRing(dim, "naruto:lightning_arc", victim.location, 2.4, 10, 0.6);
          spawnParticleSafe(dim, "minecraft:totem_particle", { x: attacker.location.x, y: attacker.location.y + 1.0, z: attacker.location.z });
          playDimSoundSafe(dim, "mob.endermen.portal", victim.location, { volume: 0.75, pitch: 1.75 });
        }
        break;
      default:
        break;
    }

    if (isFinisher) {
      if (cfg.special !== "gunbai" && cfg.special !== "hiramekarei") {
        victim.applyKnockback({ x: nx * cfg.kb, z: nz * cfg.kb }, cfg.lift);
      }
      playDimSoundSafe(dim, cfg.sound, victim.location, { volume: 0.8, pitch: cfg.pitch });
      attacker.onScreenDisplay?.setActionBar(`§6Combo ${step}/${cfg.maxSteps} — ${stepName} §c(+${dmgBonus} dmg)`);
    } else if (step > 1) {
      playDimSoundSafe(dim, cfg.sound, attacker.location, { volume: 0.36, pitch: Math.min(2.0, cfg.pitch + step * 0.08) });
      attacker.onScreenDisplay?.setActionBar(`§eCombo ${step}/${cfg.maxSteps} — ${stepName} §a(+${dmgBonus} dmg)`);
    } else {
      playDimSoundSafe(dim, cfg.sound, attacker.location, { volume: 0.24, pitch: Math.max(0.6, cfg.pitch - 0.1) });
      attacker.onScreenDisplay?.setActionBar(`§fCombo 1/${cfg.maxSteps} — ${stepName}`);
    }
  } catch {
    // ignore runtime errors on removed entities
  }

  return step;
}

export function registerComboCleanup() {
  world.afterEvents.playerLeave?.subscribe((ev) => {
    resetPlayerCombo(ev.playerId);
  });
}
