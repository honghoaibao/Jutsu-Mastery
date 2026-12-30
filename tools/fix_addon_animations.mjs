import fs from 'fs';
import path from 'path';

const ANIM_PATH = path.join(process.cwd(), 'addon', 'Naruto_RP', 'animations', 'naruto_weapon_combat.animation.json');
const doc = JSON.parse(fs.readFileSync(ANIM_PATH, 'utf8'));
const anims = doc.animations || {};

let wrappedShorthand = 0;
let clampedSpins = 0;

// 1. Wrap ALL invalid shorthand bones ({ "0": [...] }) into valid Bedrock ({ "rotation": { "0": [...] } })
for (const [id, body] of Object.entries(anims)) {
  const bones = body.bones || {};
  for (const [bName, bData] of Object.entries(bones)) {
    if (!bData || typeof bData !== 'object' || Array.isArray(bData)) continue;
    const keys = Object.keys(bData);
    const isShorthand = keys.length > 0 && keys.every((k) => Number.isFinite(parseFloat(k)));
    if (isShorthand) {
      bones[bName] = { rotation: bData };
      wrappedShorthand++;
    }
  }
}

// 2. Remake realistic, authentic DUAL-WIELD animations for pair weapons
// Bedrock player bone conventions (verified against anbu_mask / kage_hat / naruto_run):
//   waist.rx > 0  -> torso leans FORWARD (-Z)
//   rightArm.rx < 0 -> arm raises FORWARD/UP (-Z); rightArm.rz > 0 -> flares OUTWARD (-X)
//   leftArm.rx < 0  -> arm raises FORWARD/UP (-Z); leftArm.rz < 0  -> flares OUTWARD (+X)
//   rightLeg/leftLeg are direct children of root (stay planted cleanly!)

const dualAnims = {
  // === LÔI ĐAO KIBA (Twin Lightning Fangs — agile Kirigakure dual-sword style) ===
  'animation.naruto_combat.kiba_blade_idle': {
    loop: true,
    animation_length: 2.4,
    bones: {
      waist: {
        rotation: { '0': [8, 0, 0], '1.2': [11, 4, 0], '2.4': [8, 0, 0] },
        position: { '0': [0, -0.4, 0], '1.2': [0, -0.9, 0], '2.4': [0, -0.4, 0] },
      },
      head: { rotation: { '0': [-6, 0, 0], '1.2': [-9, -4, 0], '2.4': [-6, 0, 0] } },
      rightArm: { rotation: { '0': [-36, -12, 22], '1.2': [-44, -16, 26], '2.4': [-36, -12, 22] } },
      leftArm: { rotation: { '0': [-32, 14, -22], '1.2': [-26, 18, -26], '2.4': [-32, 14, -22] } },
      rightLeg: { rotation: { '0': [-14, 6, 4], '1.2': [-16, 6, 4], '2.4': [-14, 6, 4] } },
      leftLeg: { rotation: { '0': [14, -6, -4], '1.2': [16, -6, -4], '2.4': [14, -6, -4] } },
    },
  },
  'animation.naruto_combat.kiba_blade_sprint': {
    loop: true,
    animation_length: 0.56,
    bones: {
      waist: {
        rotation: { '0': [20, 4, 0], '0.28': [22, -4, 0], '0.56': [20, 4, 0] },
        position: { '0': [0, 0, 0], '0.14': [0, 0.7, 0], '0.28': [0, 0, 0], '0.42': [0, 0.7, 0], '0.56': [0, 0, 0] },
      },
      head: { rotation: { '0': [-16, -4, 0], '0.28': [-18, 4, 0], '0.56': [-16, -4, 0] } },
      rightArm: { rotation: { '0': [36, -10, 26], '0.28': [42, -12, 30], '0.56': [36, -10, 26] } },
      leftArm: { rotation: { '0': [42, 12, -30], '0.28': [36, 10, -26], '0.56': [42, 12, -30] } },
      rightLeg: { rotation: { '0': [-36, 0, 2], '0.28': [36, 0, 2], '0.56': [-36, 0, 2] } },
      leftLeg: { rotation: { '0': [36, 0, -2], '0.28': [-36, 0, -2], '0.56': [36, 0, -2] } },
    },
  },
  'animation.naruto_combat.kiba_blade_c1': {
    loop: false,
    animation_length: 0.34,
    bones: {
      waist: { rotation: { '0': [8, -22, 0], '0.14': [18, 28, -2], '0.34': [8, 0, 0] } },
      head: { rotation: { '0': [-6, 18, 0], '0.14': [-12, -20, 0], '0.34': [-6, 0, 0] } },
      rightArm: { rotation: { '0': [-105, -24, 34], '0.14': [-42, 34, 18], '0.34': [-36, -12, 22] } },
      leftArm: { rotation: { '0': [-24, 18, -24], '0.14': [-48, 22, -28], '0.34': [-32, 14, -22] } },
      rightLeg: { rotation: { '0': [-16, 6, 4], '0.14': [-26, 8, 5], '0.34': [-14, 6, 4] } },
      leftLeg: { rotation: { '0': [16, -6, -4], '0.14': [24, -8, -5], '0.34': [14, -6, -4] } },
    },
  },
  'animation.naruto_combat.kiba_blade_c2': {
    loop: false,
    animation_length: 0.34,
    bones: {
      waist: { rotation: { '0': [8, 24, 0], '0.14': [18, -28, 2], '0.34': [8, 0, 0] } },
      head: { rotation: { '0': [-6, -18, 0], '0.14': [-12, 20, 0], '0.34': [-6, 0, 0] } },
      rightArm: { rotation: { '0': [-26, -16, 26], '0.14': [-50, -24, 28], '0.34': [-36, -12, 22] } },
      leftArm: { rotation: { '0': [-105, 24, -34], '0.14': [-42, -34, -18], '0.34': [-32, 14, -22] } },
      rightLeg: { rotation: { '0': [16, 6, 4], '0.14': [22, 6, 4], '0.34': [-14, 6, 4] } },
      leftLeg: { rotation: { '0': [-16, -6, -4], '0.14': [-28, -8, -5], '0.34': [14, -6, -4] } },
    },
  },
  'animation.naruto_combat.kiba_blade_c3': {
    loop: false,
    animation_length: 0.42,
    bones: {
      // Twin X-cross scissor cleave!
      waist: {
        rotation: { '0': [-6, 0, 0], '0.18': [24, 0, 0], '0.42': [8, 0, 0] },
        position: { '0': [0, 0.5, 0], '0.18': [0, -1.0, -1.8], '0.42': [0, -0.4, 0] },
      },
      head: { rotation: { '0': [4, 0, 0], '0.18': [-16, 0, 0], '0.42': [-6, 0, 0] } },
      rightArm: { rotation: { '0': [-112, -26, 42], '0.18': [-62, 28, 14], '0.42': [-36, -12, 22] } },
      leftArm: { rotation: { '0': [-112, 26, -42], '0.18': [-62, -28, -14], '0.42': [-32, 14, -22] } },
      rightLeg: { rotation: { '0': [-22, 8, 5], '0.18': [-32, 10, 6], '0.42': [-14, 6, 4] } },
      leftLeg: { rotation: { '0': [22, -8, -5], '0.18': [28, -10, -6], '0.42': [14, -6, -4] } },
    },
  },
  'animation.naruto_combat.kiba_blade_c4': {
    loop: false,
    animation_length: 0.44,
    bones: {
      // Rising twin uppercut slash
      waist: {
        rotation: { '0': [20, 0, 0], '0.2': [-10, 0, 0], '0.44': [8, 0, 0] },
        position: { '0': [0, -1.2, 0], '0.2': [0, 1.4, -0.8], '0.44': [0, -0.4, 0] },
      },
      head: { rotation: { '0': [-14, 0, 0], '0.2': [8, 0, 0], '0.44': [-6, 0, 0] } },
      rightArm: { rotation: { '0': [-14, -18, 28], '0.2': [-128, -10, 24], '0.44': [-36, -12, 22] } },
      leftArm: { rotation: { '0': [-14, 18, -28], '0.2': [-128, 10, -24], '0.44': [-32, 14, -22] } },
      rightLeg: { rotation: { '0': [-24, 6, 4], '0.2': [10, 6, 4], '0.44': [-14, 6, 4] } },
      leftLeg: { rotation: { '0': [24, -6, -4], '0.2': [-14, -6, -4], '0.44': [14, -6, -4] } },
    },
  },
  'animation.naruto_combat.kiba_blade_c5': {
    loop: false,
    animation_length: 0.56,
    bones: {
      // Smooth 360 lightning whirl (clean single turn!)
      waist: {
        rotation: { '0': [12, 0, 0], '0.16': [18, 140, 0], '0.36': [16, 320, 0], '0.56': [8, 360, 0] },
        position: { '0': [0, 0, 0], '0.24': [0, 1.0, -1.2], '0.56': [0, -0.4, 0] },
      },
      head: { rotation: { '0': [-8, 0, 0], '0.56': [-6, 0, 0] } },
      rightArm: { rotation: { '0': [-86, -12, 62], '0.28': [-86, 12, 72], '0.56': [-36, -12, 22] } },
      leftArm: { rotation: { '0': [-86, 12, -62], '0.28': [-86, -12, -72], '0.56': [-32, 14, -22] } },
      rightLeg: { rotation: { '0': [-20, 8, 6], '0.56': [-14, 6, 4] } },
      leftLeg: { rotation: { '0': [20, -8, -6], '0.56': [14, -6, -4] } },
    },
  },
  'animation.naruto_combat.kiba_blade_c6': {
    loop: false,
    animation_length: 0.64,
    bones: {
      // Lightning Fang double-overhead slam finisher (no crazy 720 snap!)
      waist: {
        rotation: { '0': [-18, 0, 0], '0.22': [-24, 0, 0], '0.4': [32, 0, 0], '0.64': [8, 0, 0] },
        position: { '0': [0, 1.2, 0], '0.22': [0, 2.8, 0], '0.4': [0, -1.2, -2.0], '0.64': [0, -0.4, 0] },
      },
      head: { rotation: { '0': [12, 0, 0], '0.4': [-20, 0, 0], '0.64': [-6, 0, 0] } },
      rightArm: { rotation: { '0': [-138, -14, 28], '0.22': [-148, -10, 32], '0.4': [-42, 18, 22], '0.64': [-36, -12, 22] } },
      leftArm: { rotation: { '0': [-138, 14, -28], '0.22': [-148, 10, -32], '0.4': [-42, -18, -22], '0.64': [-32, 14, -22] } },
      rightLeg: { rotation: { '0': [-16, 8, 6], '0.22': [-30, 8, 6], '0.4': [-26, 8, 6], '0.64': [-14, 6, 4] } },
      leftLeg: { rotation: { '0': [16, -8, -6], '0.22': [26, -8, -6], '0.4': [24, -8, -6], '0.64': [14, -6, -4] } },
    },
  },

  // === SONG ĐAO HIRAMEKAREI (Balanced Twin-Blade Chakra Guard & Sweeping Arcs) ===
  'animation.naruto_combat.hiramekarei_idle': {
    loop: true,
    animation_length: 2.8,
    bones: {
      waist: {
        rotation: { '0': [6, 0, 0], '1.4': [9, -5, 0], '2.8': [6, 0, 0] },
        position: { '0': [0, -0.4, 0], '1.4': [0, -0.9, 0], '2.8': [0, -0.4, 0] },
      },
      head: { rotation: { '0': [-5, 0, 0], '1.4': [-7, 5, 0], '2.8': [-5, 0, 0] } },
      rightArm: { rotation: { '0': [-42, -14, 24], '1.4': [-48, -18, 28], '2.8': [-42, -14, 24] } },
      leftArm: { rotation: { '0': [-42, 14, -24], '1.4': [-36, 18, -28], '2.8': [-42, 14, -24] } },
      rightLeg: { rotation: { '0': [-14, 7, 4], '1.4': [-16, 7, 4], '2.8': [-14, 7, 4] } },
      leftLeg: { rotation: { '0': [14, -7, -4], '1.4': [16, -7, -4], '2.8': [14, -7, -4] } },
    },
  },
  'animation.naruto_combat.hiramekarei_sprint': {
    loop: true,
    animation_length: 0.62,
    bones: {
      waist: {
        rotation: { '0': [18, 4, 0], '0.31': [20, -4, 0], '0.62': [18, 4, 0] },
        position: { '0': [0, 0, 0], '0.16': [0, 0.6, 0], '0.31': [0, 0, 0], '0.47': [0, 0.6, 0], '0.62': [0, 0, 0] },
      },
      head: { rotation: { '0': [-14, -4, 0], '0.31': [-16, 4, 0], '0.62': [-14, -4, 0] } },
      rightArm: { rotation: { '0': [30, -12, 26], '0.31': [38, -14, 30], '0.62': [30, -12, 26] } },
      leftArm: { rotation: { '0': [38, 14, -30], '0.31': [30, 12, -26], '0.62': [38, 14, -30] } },
      rightLeg: { rotation: { '0': [-34, 0, 2], '0.31': [34, 0, 2], '0.62': [-34, 0, 2] } },
      leftLeg: { rotation: { '0': [34, 0, -2], '0.31': [-34, 0, -2], '0.62': [34, 0, -2] } },
    },
  },
  'animation.naruto_combat.hiramekarei_c1': {
    loop: false,
    animation_length: 0.44,
    bones: {
      waist: { rotation: { '0': [6, -24, 0], '0.18': [16, 26, 0], '0.44': [6, 0, 0] } },
      head: { rotation: { '0': [-5, 18, 0], '0.18': [-12, -18, 0], '0.44': [-5, 0, 0] } },
      rightArm: { rotation: { '0': [-88, -28, 36], '0.18': [-56, 32, 20], '0.44': [-42, -14, 24] } },
      leftArm: { rotation: { '0': [-34, 18, -26], '0.18': [-52, 20, -30], '0.44': [-42, 14, -24] } },
      rightLeg: { rotation: { '0': [-16, 7, 4], '0.18': [-24, 8, 5], '0.44': [-14, 7, 4] } },
      leftLeg: { rotation: { '0': [16, -7, -4], '0.18': [24, -8, -5], '0.44': [14, -7, -4] } },
    },
  },
  'animation.naruto_combat.hiramekarei_c2': {
    loop: false,
    animation_length: 0.44,
    bones: {
      waist: { rotation: { '0': [6, 24, 0], '0.18': [16, -26, 0], '0.44': [6, 0, 0] } },
      head: { rotation: { '0': [-5, -18, 0], '0.18': [-12, 18, 0], '0.44': [-5, 0, 0] } },
      rightArm: { rotation: { '0': [-34, -18, 26], '0.18': [-52, -20, 30], '0.44': [-42, -14, 24] } },
      leftArm: { rotation: { '0': [-88, 28, -36], '0.18': [-56, -32, -20], '0.44': [-42, 14, -24] } },
      rightLeg: { rotation: { '0': [16, 7, 4], '0.18': [22, 7, 4], '0.44': [-14, 7, 4] } },
      leftLeg: { rotation: { '0': [-16, -7, -4], '0.18': [-26, -8, -5], '0.44': [14, -7, -4] } },
    },
  },
  'animation.naruto_combat.hiramekarei_c3': {
    loop: false,
    animation_length: 0.52,
    bones: {
      // Wide outward chakra wave sweep
      waist: { rotation: { '0': [10, 0, 0], '0.24': [20, 0, 0], '0.52': [6, 0, 0] } },
      head: { rotation: { '0': [-8, 0, 0], '0.24': [-14, 0, 0], '0.52': [-5, 0, 0] } },
      rightArm: { rotation: { '0': [-72, 24, 18], '0.24': [-72, -32, 68], '0.52': [-42, -14, 24] } },
      leftArm: { rotation: { '0': [-72, -24, -18], '0.24': [-72, 32, -68], '0.52': [-42, 14, -24] } },
      rightLeg: { rotation: { '0': [-18, 8, 5], '0.24': [-28, 10, 6], '0.52': [-14, 7, 4] } },
      leftLeg: { rotation: { '0': [18, -8, -5], '0.24': [28, -10, -6], '0.52': [14, -7, -4] } },
    },
  },
  'animation.naruto_combat.hiramekarei_c4': {
    loop: false,
    animation_length: 0.72,
    bones: {
      // Twin-blade overhead chakra hammer slam (realistic peak angle!)
      waist: {
        rotation: { '0': [-18, 0, 0], '0.24': [-24, 0, 0], '0.44': [30, 0, 0], '0.72': [6, 0, 0] },
        position: { '0': [0, 0.8, 0], '0.24': [0, 2.2, 0], '0.44': [0, -1.0, -1.8], '0.72': [0, -0.4, 0] },
      },
      head: { rotation: { '0': [12, 0, 0], '0.44': [-18, 0, 0], '0.72': [-5, 0, 0] } },
      rightArm: { rotation: { '0': [-142, -10, 22], '0.24': [-150, -8, 24], '0.44': [-44, 16, 18], '0.72': [-42, -14, 24] } },
      leftArm: { rotation: { '0': [-142, 10, -22], '0.24': [-150, 8, -24], '0.44': [-44, -16, -18], '0.72': [-42, 14, -24] } },
      rightLeg: { rotation: { '0': [-16, 7, 4], '0.44': [-26, 8, 5], '0.72': [-14, 7, 4] } },
      leftLeg: { rotation: { '0': [16, -7, -4], '0.44': [24, -8, -5], '0.72': [14, -7, -4] } },
    },
  },

  // === KUNAI / CHAKRA KUNAI / HIRAISHIN — clean athletic twin-kunai idles (no -420° arm dislocation!) ===
  'animation.naruto_combat.kunai_idle': {
    loop: true,
    animation_length: 2.2,
    bones: {
      waist: {
        rotation: { '0': [8, 6, 0], '1.1': [11, -6, 0], '2.2': [8, 6, 0] },
        position: { '0': [0, -0.4, 0], '1.1': [0, -0.8, 0], '2.2': [0, -0.4, 0] },
      },
      head: { rotation: { '0': [-6, -5, 0], '1.1': [-8, 5, 0], '2.2': [-6, -5, 0] } },
      rightArm: { rotation: { '0': [-44, -12, 20], '0.55': [-62, -18, 24], '1.1': [-38, -10, 18], '2.2': [-44, -12, 20] } },
      leftArm: { rotation: { '0': [-36, 14, -20], '1.1': [-48, 16, -24], '2.2': [-36, 14, -20] } },
      rightLeg: { rotation: { '0': [-14, 6, 4], '1.1': [-16, 6, 4], '2.2': [-14, 6, 4] } },
      leftLeg: { rotation: { '0': [14, -6, -4], '1.1': [16, -6, -4], '2.2': [14, -6, -4] } },
    },
  },
  'animation.naruto_combat.kunai_hiraishin_idle': {
    loop: true,
    animation_length: 2.2,
    bones: {
      waist: {
        rotation: { '0': [10, 10, 0], '1.1': [13, -8, 0], '2.2': [10, 10, 0] },
        position: { '0': [0, -0.6, 0], '1.1': [0, -1.0, 0], '2.2': [0, -0.6, 0] },
      },
      head: { rotation: { '0': [-8, -8, 0], '1.1': [-10, 6, 0], '2.2': [-8, -8, 0] } },
      rightArm: { rotation: { '0': [-48, -14, 22], '0.55': [-72, -18, 26], '1.1': [-40, -12, 20], '2.2': [-48, -14, 22] } },
      leftArm: { rotation: { '0': [-42, 16, -22], '1.1': [-54, 18, -26], '2.2': [-42, 16, -22] } },
      rightLeg: { rotation: { '0': [-16, 7, 4], '1.1': [-18, 7, 4], '2.2': [-16, 7, 4] } },
      leftLeg: { rotation: { '0': [16, -7, -4], '1.1': [18, -7, -4], '2.2': [16, -7, -4] } },
    },
  },
};

for (const [id, spec] of Object.entries(dualAnims)) {
  anims[id] = spec;
}

// 3. Clamp extreme helicopter waist snaps (> 360°) on remaining animations
for (const [id, body] of Object.entries(anims)) {
  const wRot = body.bones?.waist?.rotation;
  if (wRot && typeof wRot === 'object' && !Array.isArray(wRot)) {
    for (const [t, val] of Object.entries(wRot)) {
      if (Array.isArray(val) && Math.abs(val[1]) > 360) {
        val[1] = Math.sign(val[1]) * 360;
        clampedSpins++;
      }
    }
  }
  const rArm = body.bones?.rightArm?.rotation;
  if (rArm && typeof rArm === 'object' && !Array.isArray(rArm)) {
    for (const [t, val] of Object.entries(rArm)) {
      if (Array.isArray(val) && Math.abs(val[0]) > 180) {
        val[0] = Math.max(-160, Math.min(120, val[0]));
        clampedSpins++;
      }
    }
  }
}

fs.writeFileSync(ANIM_PATH, JSON.stringify(doc, null, 2), 'utf8');
console.log(`Fixed addon animations: wrapped ${wrappedShorthand} invalid shorthand bones, replaced ${Object.keys(dualAnims).length} dual-wield clips, clamped ${clampedSpins} extreme rotations.`);
