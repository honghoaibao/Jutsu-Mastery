import fs from 'node:fs';
import path from 'node:path';

const animDir = path.resolve('addon/Naruto_RP/animations');

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

function roundVec(v) {
  return [round2(v[0]), round2(v[1]), round2(v[2])];
}

function extractVec(val) {
  if (Array.isArray(val)) return val.map(Number);
  if (val && typeof val === 'object') {
    const arr = val.post || val.pre;
    if (Array.isArray(arr)) return arr.map(Number);
  }
  return [0, 0, 0];
}

function sortKeyMap(mapObj) {
  if (!mapObj || Array.isArray(mapObj) || typeof mapObj !== 'object') return mapObj;
  return Object.fromEntries(
    Object.entries(mapObj).sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
  );
}

function evalKeyMapAt(mapObj, tTarget) {
  if (!mapObj || Array.isArray(mapObj)) return Array.isArray(mapObj) ? [...mapObj] : [0, 0, 0];
  const entries = Object.entries(mapObj)
    .map(([k, v]) => [parseFloat(k), extractVec(v)])
    .filter(([t, v]) => !Number.isNaN(t) && Array.isArray(v))
    .sort((a, b) => a[0] - b[0]);
  if (entries.length === 0) return [0, 0, 0];
  if (tTarget <= entries[0][0]) return [...entries[0][1]];
  if (tTarget >= entries[entries.length - 1][0]) return [...entries[entries.length - 1][1]];
  for (let i = 0; i < entries.length - 1; i++) {
    const [t0, v0] = entries[i];
    const [t1, v1] = entries[i + 1];
    if (tTarget >= t0 && tTarget <= t1) {
      const f = t1 === t0 ? 0 : (tTarget - t0) / (t1 - t0);
      return [
        round2(v0[0] + (v1[0] - v0[0]) * f),
        round2(v0[1] + (v1[1] - v0[1]) * f),
        round2(v0[2] + (v1[2] - v0[2]) * f),
      ];
    }
  }
  return [...entries[entries.length - 1][1]];
}

// ---------------------------------------------------------------------------
// 1. Overhaul ALL naruto_player.animation.json clips (24 existing + 7 new = 31)
// ---------------------------------------------------------------------------
const playerAnims = {
  format_version: '1.8.0',
  animations: {
    'animation.naruto_player.idle': {
      loop: true,
      animation_length: 2.4,
      override_previous_animation: true,
      bones: {
        waist: {
          rotation: ['2.5 + math.sin(q.anim_time * 150) * 1.2', 0, 0],
          position: [0, '-0.14 + math.sin(q.anim_time * 150) * 0.08', 0],
        },
        head: {
          rotation: ['-2.0 - math.sin(q.anim_time * 150) * 0.8', 'math.sin(q.anim_time * 150) * 1.5', 0],
        },
        rightArm: {
          rotation: ['-8 + math.sin(q.anim_time * 150) * 2.2', -8, '8 + math.cos(q.anim_time * 150) * 1.4'],
        },
        leftArm: {
          rotation: ['-6 + math.sin(q.anim_time * 150 + 0.4) * 2.2', 8, '-8 - math.cos(q.anim_time * 150) * 1.4'],
        },
        rightLeg: {
          rotation: [-4, 5, 2],
        },
        leftLeg: {
          rotation: [4, -5, -2],
        },
      },
    },

    // Nhàn rỗi 2: Quan sát cảnh giác (tay phải giữ gần túi kunai hông, đảo mắt trái-phải)
    'animation.naruto_player.idle_alert': {
      loop: false,
      animation_length: 3.2,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, -0.14, 0], '0.6': [0, -0.35, 0], '1.6': [0, -0.35, 0], '2.6': [0, -0.25, 0], '3.2': [0, -0.14, 0] },
          rotation: { '0.0': [3, 0, 0], '0.6': [7, -10, 0], '1.6': [7, 10, 0], '2.6': [6, 4, 0], '3.2': [3, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-2, 0, 0], '0.6': [-4, -22, 0], '1.3': [-3, -18, 0], '2.0': [-4, 24, 0], '2.7': [-3, 18, 0], '3.2': [-2, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-8, -8, 8], '0.5': [18, -12, 10], '1.5': [22, -14, 12], '2.4': [16, -12, 10], '3.2': [-8, -8, 8] },
        },
        leftArm: {
          rotation: { '0.0': [-6, 8, -8], '0.6': [-26, 16, -12], '1.8': [-22, 14, -10], '3.2': [-6, 8, -8] },
        },
        rightLeg: {
          rotation: { '0.0': [-4, 5, 2], '0.6': [-14, 8, 4], '2.4': [-12, 7, 3], '3.2': [-4, 5, 2] },
        },
        leftLeg: {
          rotation: { '0.0': [4, -5, -2], '0.6': [14, -8, -4], '2.4': [12, -7, -3], '3.2': [4, -5, -2] },
        },
      },
    },

    // Nhàn rỗi 3: Kết ấn tĩnh tâm (chuỗi 3 ấn Tỵ -> Mùi -> Dần nhịp nhàng trước ngực, không đơ tay)
    'animation.naruto_player.idle_seal': {
      loop: false,
      animation_length: 3.0,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, -0.14, 0], '0.6': [0, -0.28, 0], '1.5': [0, -0.18, 0], '2.3': [0, -0.30, 0], '3.0': [0, -0.14, 0] },
          rotation: { '0.0': [2.5, 0, 0], '0.6': [6, -4, 0], '1.5': [4, 4, 0], '2.3': [7, 0, 0], '3.0': [2.5, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-2, 0, 0], '0.6': [6, -4, 0], '1.5': [3, 4, 0], '2.3': [8, 0, 0], '3.0': [-2, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-8, -8, 8], '0.5': [-52, 22, -14], '1.15': [-64, 16, -20], '1.8': [-56, 28, -10], '2.35': [-62, 18, -16], '3.0': [-8, -8, 8] },
        },
        leftArm: {
          rotation: { '0.0': [-6, 8, -8], '0.5': [-56, -22, 14], '1.15': [-46, -18, 20], '1.8': [-62, -26, 12], '2.35': [-62, -18, 16], '3.0': [-6, 8, -8] },
        },
        rightLeg: {
          rotation: { '0.0': [-4, 5, 2], '0.6': [-10, 6, 3], '2.3': [-12, 6, 3], '3.0': [-4, 5, 2] },
        },
        leftLeg: {
          rotation: { '0.0': [4, -5, -2], '0.6': [10, -6, -3], '2.3': [12, -6, -3], '3.0': [4, -5, -2] },
        },
      },
    },

    // Nhàn rỗi 4: Thả lỏng vai & giãn cổ chuẩn bị chiến đấu
    'animation.naruto_player.idle_stretch': {
      loop: false,
      animation_length: 2.8,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, -0.14, 0], '0.7': [0, 0.04, 0], '1.5': [0, -0.18, 0], '2.8': [0, -0.14, 0] },
          rotation: { '0.0': [2, 0, 0], '0.7': [-5, 4, -3], '1.5': [4, -4, 3], '2.8': [2, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-2, 0, 0], '0.6': [4, -12, -14], '1.4': [-4, 14, 14], '2.2': [2, 0, 0], '2.8': [-2, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-8, -8, 8], '0.7': [-22, -16, 22], '1.5': [14, -8, 12], '2.8': [-8, -8, 8] },
        },
        leftArm: {
          rotation: { '0.0': [-6, 8, -8], '0.7': [14, 8, -12], '1.5': [-22, 16, -22], '2.8': [-6, 8, -8] },
        },
        rightLeg: {
          rotation: [-3, 5, 2],
        },
        leftLeg: {
          rotation: [3, -5, -2],
        },
      },
    },

    // Nhàn rỗi 5: Tụ khí Tiên Nhân (trung tấn tụ Chakra tự nhiên nhịp nhàng)
    'animation.naruto_player.idle_meditate': {
      loop: true,
      animation_length: 3.0,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-0.85 + math.sin(q.anim_time * 120) * 0.08', 0],
          rotation: ['10 + math.sin(q.anim_time * 120) * 1.0', 0, 0],
        },
        head: {
          rotation: ['8 - math.sin(q.anim_time * 120) * 0.8', 0, 0],
        },
        rightArm: {
          rotation: ['-48 + math.sin(q.anim_time * 120) * 1.5', 22, -12],
        },
        leftArm: {
          rotation: ['-48 + math.sin(q.anim_time * 120) * 1.5', -22, 12],
        },
        rightLeg: {
          rotation: [-22, 10, 6],
        },
        leftLeg: {
          rotation: [18, -10, -6],
        },
      },
    },

    'animation.naruto_player.walk': {
      loop: true,
      animation_length: 1.0,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-0.18 + math.abs(math.sin(q.anim_time * 360)) * 0.34', 0],
          rotation: [
            '4.5 + math.abs(math.sin(q.anim_time * 360)) * 1.8',
            'math.sin(q.anim_time * 360) * 4.5',
            0,
          ],
        },
        head: {
          rotation: ['-3.5', '-math.sin(q.anim_time * 360) * 3.5', 0],
        },
        rightArm: {
          rotation: ['math.cos(q.anim_time * 360) * 26 - 3', 0, 5],
        },
        leftArm: {
          rotation: ['-math.cos(q.anim_time * 360) * 26 - 3', 0, -5],
        },
        rightLeg: {
          rotation: ['-math.cos(q.anim_time * 360) * 28', 0, 1.5],
        },
        leftLeg: {
          rotation: ['math.cos(q.anim_time * 360) * 28', 0, -1.5],
        },
      },
    },

    'animation.naruto_player.normal_run': {
      loop: true,
      animation_length: 0.6,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-0.35 + math.abs(math.sin(q.anim_time * 600)) * 0.55', 0],
          rotation: [
            '16 + math.abs(math.sin(q.anim_time * 600)) * 3.0',
            'math.sin(q.anim_time * 600) * 7.5',
            0,
          ],
        },
        head: {
          rotation: ['-13.5', '-math.sin(q.anim_time * 600) * 6.0', 0],
        },
        rightArm: {
          rotation: ['-8 + math.cos(q.anim_time * 600) * 44', -6, 8],
        },
        leftArm: {
          rotation: ['-8 - math.cos(q.anim_time * 600) * 44', 6, -8],
        },
        rightLeg: {
          position: [0, 'math.abs(math.sin(q.anim_time * 600)) * 0.25', 0],
          rotation: ['-math.cos(q.anim_time * 600) * 46', 0, 2],
        },
        leftLeg: {
          position: [0, 'math.abs(math.sin(q.anim_time * 600)) * 0.25', 0],
          rotation: ['math.cos(q.anim_time * 600) * 46', 0, -2],
        },
      },
    },

    'animation.naruto_player.naruto_run': {
      loop: true,
      animation_length: 0.56,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-0.6 + math.abs(math.sin(q.anim_time * 642.857)) * 0.55', 0],
          rotation: [
            '30 + math.abs(math.sin(q.anim_time * 642.857)) * 2.5',
            'math.sin(q.anim_time * 642.857) * 4.0',
            0,
          ],
        },
        head: {
          rotation: ['-26 + math.abs(math.sin(q.anim_time * 642.857)) * 1.2', '-math.sin(q.anim_time * 642.857) * 3.5', 0],
        },
        rightArm: {
          rotation: ['54 + math.sin(q.anim_time * 642.857) * 4.0', -10, '15 + math.cos(q.anim_time * 642.857) * 2.2'],
        },
        leftArm: {
          rotation: ['54 + math.sin(q.anim_time * 642.857 + 0.3) * 4.0', 10, '-15 - math.cos(q.anim_time * 642.857) * 2.2'],
        },
        rightLeg: {
          position: [0, 'math.abs(math.sin(q.anim_time * 642.857)) * 0.25', 0],
          rotation: ['-math.cos(q.anim_time * 642.857) * 50', 0, 2],
        },
        leftLeg: {
          position: [0, 'math.abs(math.sin(q.anim_time * 642.857)) * 0.25', 0],
          rotation: ['math.cos(q.anim_time * 642.857) * 50', 0, -2],
        },
      },
    },

    'animation.naruto_player.sneak': {
      loop: true,
      animation_length: 2.0,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-0.95 + math.sin(q.anim_time * 180) * 0.1', 0],
          rotation: ['24 + math.sin(q.anim_time * 180) * 1.2', -6, 0],
        },
        head: {
          rotation: ['-20 - math.sin(q.anim_time * 180) * 0.9', 6, 0],
        },
        rightArm: {
          rotation: ['-38 + math.sin(q.anim_time * 180) * 2.0', 14, -8],
        },
        leftArm: {
          rotation: ['-28 + math.sin(q.anim_time * 180 + 0.4) * 2.0', -12, 8],
        },
        rightLeg: {
          rotation: [-26, 6, 4],
        },
        leftLeg: {
          rotation: [22, -6, -4],
        },
      },
    },

    'animation.naruto_player.sneak_walk': {
      loop: true,
      animation_length: 1.0,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-0.92 + math.abs(math.sin(q.anim_time * 360)) * 0.22', 0],
          rotation: ['22 + math.abs(math.sin(q.anim_time * 360)) * 1.5', 'math.sin(q.anim_time * 360) * 5.0', 0],
        },
        head: {
          rotation: ['-18', '-math.sin(q.anim_time * 360) * 4.0', 0],
        },
        rightArm: {
          rotation: ['-32 + math.cos(q.anim_time * 360) * 14', 12, -6],
        },
        leftArm: {
          rotation: ['-28 - math.cos(q.anim_time * 360) * 14', -12, 6],
        },
        rightLeg: {
          rotation: ['-math.cos(q.anim_time * 360) * 24', 4, 3],
        },
        leftLeg: {
          rotation: ['math.cos(q.anim_time * 360) * 24', -4, -3],
        },
      },
    },

    'animation.naruto_player.jump': {
      loop: 'hold_on_last_frame',
      animation_length: 0.56,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, -0.42, 0.12], '0.07': [0, 0.65, -0.15], '0.18': [0, 1.55, -0.2], '0.34': [0, 1.3, -0.1], '0.56': [0, 0.9, 0] },
          rotation: { '0.0': [22, -4, 0], '0.07': [12, -5, 0], '0.18': [24, -8, 2], '0.34': [22, -4, 1], '0.56': [24, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-18, 4, 0], '0.07': [-14, 5, 0], '0.18': [-18, 7, -1], '0.34': [-14, 4, 0], '0.56': [-10, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [28, -10, 14], '0.07': [-78, -12, 26], '0.18': [-18, -14, 42], '0.34': [14, -14, 48], '0.56': [32, -16, 52] },
        },
        leftArm: {
          rotation: { '0.0': [32, 10, -14], '0.07': [-68, 12, -26], '0.18': [26, 14, -38], '0.34': [28, 14, -46], '0.56': [32, 16, -52] },
        },
        rightLeg: {
          position: { '0.0': [0, 0, 0.08], '0.07': [0, 1.35, -0.35], '0.18': [0, 2.35, -0.35], '0.34': [0, 1.85, -0.25], '0.56': [0, 1.25, -0.15] },
          rotation: { '0.0': [-22, 4, 4], '0.07': [-62, 4, 6], '0.18': [-74, 6, 8], '0.34': [-60, 6, 7], '0.56': [-52, 6, 7] },
        },
        leftLeg: {
          position: { '0.0': [0, 0, 0.12], '0.07': [0, 0.65, 0.15], '0.18': [0, 1.75, 0.15], '0.34': [0, 1.4, 0.05], '0.56': [0, 0.95, 0] },
          rotation: { '0.0': [20, -4, -4], '0.07': [46, -4, -4], '0.18': [38, -6, -6], '0.34': [30, -5, -6], '0.56': [24, -6, -7] },
        },
      },
    },

    'animation.naruto_player.fall': {
      loop: true,
      animation_length: 0.72,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '0.90 + math.sin(q.anim_time * 500) * 0.22', 0],
          rotation: ['24 + math.sin(q.anim_time * 500) * 2.5', 'math.sin(q.anim_time * 500) * 3.0', 'math.sin(q.anim_time * 500) * 2.0'],
        },
        head: {
          rotation: ['-10 - math.sin(q.anim_time * 500) * 1.5', '-math.sin(q.anim_time * 500) * 2.0', '-math.sin(q.anim_time * 500) * 1.2'],
        },
        rightArm: {
          rotation: ['32 + math.sin(q.anim_time * 1000) * 6.5', -16, '52 + math.sin(q.anim_time * 500) * 5.0'],
        },
        leftArm: {
          rotation: ['32 - math.sin(q.anim_time * 1000) * 6.5', 16, '-52 - math.sin(q.anim_time * 500) * 5.0'],
        },
        rightLeg: {
          position: [0, '1.25 + math.sin(q.anim_time * 500) * 0.22', -0.15],
          rotation: ['-52 + math.sin(q.anim_time * 1000) * 5.0', 6, 7],
        },
        leftLeg: {
          position: [0, '0.95 + math.sin(q.anim_time * 500) * 0.22', 0],
          rotation: ['24 - math.sin(q.anim_time * 1000) * 5.0', -6, -7],
        },
      },
    },

    'animation.naruto_player.land': {
      loop: false,
      animation_length: 0.38,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, 0.9, 0], '0.09': [0, -1.25, -0.35], '0.19': [0, -0.7, -0.18], '0.3': [0, 0.1, -0.05], '0.38': [0, 0, 0] },
          rotation: { '0.0': [24, 0, 0], '0.09': [30, 8, 0], '0.19': [18, 4, 0], '0.3': [4, 0, 0], '0.38': [0, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-10, 0, 0], '0.09': [-19, -7, 0], '0.19': [-12, -3, 0], '0.3': [-3, 0, 0], '0.38': [0, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [32, -16, 52], '0.09': [-46, -18, 26], '0.19': [-28, -12, 20], '0.3': [-10, -8, 10], '0.38': [0, 0, 0] },
        },
        leftArm: {
          rotation: { '0.0': [32, 16, -52], '0.09': [42, 16, -34], '0.19': [24, 10, -24], '0.3': [-4, 8, -10], '0.38': [0, 0, 0] },
        },
        rightLeg: {
          position: { '0.0': [0, 1.25, -0.15], '0.09': [0, 0, -0.35], '0.19': [0, 0, -0.2], '0.3': [0, 0, 0], '0.38': [0, 0, 0] },
          rotation: { '0.0': [-52, 6, 7], '0.09': [-42, 8, 8], '0.19': [-24, 6, 5], '0.3': [-6, 5, 2], '0.38': [0, 0, 0] },
        },
        leftLeg: {
          position: { '0.0': [0, 0.95, 0], '0.09': [0, 0, -0.15], '0.19': [0, 0, -0.1], '0.3': [0, 0, 0], '0.38': [0, 0, 0] },
          rotation: { '0.0': [24, -6, -7], '0.09': [34, -8, -8], '0.19': [20, -6, -5], '0.3': [5, -5, -2], '0.38': [0, 0, 0] },
        },
      },
    },

    'animation.naruto_player.attack': {
      loop: false,
      animation_length: 0.38,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, 0, 0], '0.08': [0, -0.4, 0.4], '0.17': [0, -0.7, -1.3], '0.38': [0, 0, 0] },
          rotation: { '0.0': [0, 0, 0], '0.08': [-6, -24, 0], '0.17': [16, 26, 0], '0.38': [0, 0, 0] },
        },
        head: {
          rotation: { '0.0': [0, 0, 0], '0.08': [4, 18, 0], '0.17': [-12, -20, 0], '0.38': [0, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [0, 0, 0], '0.08': [32, -16, 18], '0.17': [-88, 16, 4], '0.38': [0, 0, 0] },
        },
        leftArm: {
          rotation: { '0.0': [0, 0, 0], '0.08': [-48, 18, -12], '0.17': [24, 12, -16], '0.38': [0, 0, 0] },
        },
        rightLeg: {
          position: { '0.0': [0, 0, 0], '0.08': [0, 0, 0.35], '0.17': [0, 0, -1.2], '0.38': [0, 0, 0] },
          rotation: { '0.0': [0, 0, 0], '0.08': [-12, 4, 3], '0.17': [-28, 6, 4], '0.38': [0, 0, 0] },
        },
        leftLeg: {
          position: { '0.0': [0, 0, 0], '0.08': [0, 0, 0.35], '0.17': [0, 0, -1.2], '0.38': [0, 0, 0] },
          rotation: { '0.0': [0, 0, 0], '0.08': [12, -4, -3], '0.17': [28, -6, -4], '0.38': [0, 0, 0] },
        },
      },
    },

    'animation.naruto_player.use_cast': {
      loop: true,
      animation_length: 1.2,
      override_previous_animation: true,
      bones: {
        waist: {
          rotation: ['7 + math.sin(q.anim_time * 300) * 1.2', 0, 0],
        },
        head: {
          rotation: ['-5 - math.sin(q.anim_time * 300) * 0.8', 0, 0],
        },
        rightArm: {
          rotation: ['-64 + math.sin(q.anim_time * 600) * 4.5', 22, -14],
        },
        leftArm: {
          rotation: ['-64 - math.sin(q.anim_time * 600) * 4.5', -22, 14],
        },
        rightLeg: {
          rotation: [-8, 5, 3],
        },
        leftLeg: {
          rotation: [8, -5, -3],
        },
      },
    },

    // Đỡ đòn kiểu Ninja (thở nhẹ linh hoạt, không cứng đơ)
    'animation.naruto_player.block': {
      loop: true,
      animation_length: 1.2,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-0.42 + math.sin(q.anim_time * 300) * 0.06', 0],
          rotation: ['12 + math.sin(q.anim_time * 300) * 1.2', -18, 0],
        },
        head: {
          rotation: ['-10 - math.sin(q.anim_time * 300) * 0.8', 14, 0],
        },
        rightArm: {
          rotation: ['-72 + math.sin(q.anim_time * 300) * 2.0', 34, -18],
        },
        leftArm: {
          rotation: ['-58 - math.sin(q.anim_time * 300) * 2.0', -28, 16],
        },
        rightLeg: {
          rotation: [-20, 8, 4],
        },
        leftLeg: {
          rotation: [18, -8, -4],
        },
      },
    },

    // Cưỡi thú / phương tiện kiểu Ninja (có nhịp giữ cương & đảo nhìn)
    'animation.naruto_player.ride': {
      loop: true,
      animation_length: 2.0,
      override_previous_animation: true,
      bones: {
        waist: {
          rotation: ['12 + math.sin(q.anim_time * 180) * 1.8', 0, 0],
        },
        head: {
          rotation: ['-8 - math.sin(q.anim_time * 180) * 1.0', 'math.sin(q.anim_time * 90) * 3', 0],
        },
        rightArm: {
          rotation: ['-42 + math.sin(q.anim_time * 180) * 2.2', 12, -6],
        },
        leftArm: {
          rotation: ['-42 - math.sin(q.anim_time * 180) * 2.2', -12, 6],
        },
        rightLeg: {
          rotation: [-72, -12, 10],
        },
        leftLeg: {
          rotation: [-72, 12, -10],
        },
      },
    },

    // Lướt gió / Elytra kiểu Shinobi
    'animation.naruto_player.glide': {
      loop: true,
      animation_length: 1.0,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, -0.6, 0],
          rotation: ['66 + math.sin(q.anim_time * 360) * 2.0', 0, 'math.cos(q.anim_time * 360) * 3.0'],
        },
        head: {
          rotation: [-52, 0, '-math.cos(q.anim_time * 360) * 2.0'],
        },
        rightArm: {
          rotation: ['48 + math.sin(q.anim_time * 720) * 3.0', -10, '24 + math.cos(q.anim_time * 720) * 2.5'],
        },
        leftArm: {
          rotation: ['48 + math.cos(q.anim_time * 720) * 3.0', 10, '-24 - math.sin(q.anim_time * 720) * 2.5'],
        },
        rightLeg: {
          rotation: ['62 + math.sin(q.anim_time * 360) * 3', 4, 4],
        },
        leftLeg: {
          rotation: ['68 - math.sin(q.anim_time * 360) * 3', -4, -4],
        },
      },
    },

    'animation.naruto_player.hold_item': {
      loop: true,
      animation_length: 2.0,
      override_previous_animation: true,
      bones: {
        rightArm: {
          rotation: ['-22 + math.sin(q.anim_time * 180) * 1.8', -8, 6],
        },
        leftArm: {
          rotation: ['-10 + math.sin(q.anim_time * 180) * 1.4', 6, -6],
        },
      },
    },

    // Ngủ / nghỉ ngơi phục hồi Chakra (có nhịp thở vai & đầu nhẹ)
    'animation.naruto_player.sleep': {
      loop: true,
      animation_length: 2.4,
      override_previous_animation: true,
      bones: {
        waist: {
          rotation: ['-2 + math.sin(q.anim_time * 150) * 1.2', 0, 0],
        },
        head: {
          rotation: ['4 - math.sin(q.anim_time * 150) * 0.8', 6, 4],
        },
        rightArm: {
          rotation: ['-18 + math.sin(q.anim_time * 150) * 1.5', 12, -8],
        },
        leftArm: {
          rotation: ['12 - math.sin(q.anim_time * 150) * 1.2', -10, 8],
        },
      },
    },

    'animation.naruto_player.first_person_walk': {
      loop: true,
      animation_length: 0.8,
      bones: {
        rightArm: {
          position: ['math.sin(q.anim_time * 450) * 0.4', '-math.abs(math.cos(q.anim_time * 450)) * 0.5', 0],
          rotation: ['math.cos(q.anim_time * 450) * 3.5', 0, 0],
        },
        leftArm: {
          position: ['-math.sin(q.anim_time * 450) * 0.4', '-math.abs(math.cos(q.anim_time * 450)) * 0.5', 0],
          rotation: ['-math.cos(q.anim_time * 450) * 3.5', 0, 0],
        },
      },
    },

    'animation.naruto_player.first_person_attack': {
      loop: false,
      animation_length: 0.28,
      bones: {
        rightArm: {
          position: { '0.0': [0, 0, 0], '0.09': [-3.2, -1.6, -4.5], '0.28': [0, 0, 0] },
          rotation: { '0.0': [0, 0, 0], '0.09': [-38, 22, -26], '0.28': [0, 0, 0] },
        },
      },
    },

    'animation.naruto_player.swim': {
      loop: true,
      animation_length: 1.2,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-1.0 + math.sin(q.anim_time * 600) * 0.25', 0],
          rotation: [74, 'math.sin(q.anim_time * 300) * 7', 0],
        },
        head: {
          rotation: [-60, '-math.sin(q.anim_time * 300) * 5', 0],
        },
        rightArm: {
          rotation: ['-156 + math.sin(q.anim_time * 300) * 28', 6, 12],
        },
        leftArm: {
          rotation: ['-156 - math.sin(q.anim_time * 300) * 28', -6, -12],
        },
        rightLeg: {
          position: [0, '-1.0 + math.sin(q.anim_time * 600) * 0.25', 0],
          rotation: ['74 + math.sin(q.anim_time * 600) * 18', 0, 3],
        },
        leftLeg: {
          position: [0, '-1.0 + math.sin(q.anim_time * 600) * 0.25', 0],
          rotation: ['74 - math.sin(q.anim_time * 600) * 18', 0, -3],
        },
      },
    },

    // Trúng đòn gọn, chân thực hơn (-14° ngửa lưng + -10° ngửa cổ, bước lùi +Z đồng bộ)
    'animation.naruto_player.hurt': {
      loop: false,
      animation_length: 0.36,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, 0, 0], '0.07': [0, -0.35, 1.05], '0.19': [0, -0.2, 0.58], '0.36': [0, 0, 0] },
          rotation: { '0.0': [0, 0, 0], '0.07': [-14, -12, 6], '0.19': [-7, -5, 3], '0.36': [0, 0, 0] },
        },
        head: {
          rotation: { '0.0': [0, 0, 0], '0.07': [-10, 10, -5], '0.19': [6, 4, -2], '0.36': [0, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [0, 0, 0], '0.07': [-32, -16, 26], '0.19': [-18, -8, 14], '0.36': [0, 0, 0] },
        },
        leftArm: {
          rotation: { '0.0': [0, 0, 0], '0.07': [-28, 16, -24], '0.19': [-14, 8, -14], '0.36': [0, 0, 0] },
        },
        rightLeg: {
          position: { '0.0': [0, 0, 0], '0.07': [0, 0, 0.96], '0.19': [0, 0, 0.52], '0.36': [0, 0, 0] },
          rotation: { '0.0': [0, 0, 0], '0.07': [-16, 7, 4], '0.19': [-8, 4, 2], '0.36': [0, 0, 0] },
        },
        leftLeg: {
          position: { '0.0': [0, 0, 0], '0.07': [0, 0, 0.96], '0.19': [0, 0, 0.52], '0.36': [0, 0, 0] },
          rotation: { '0.0': [0, 0, 0], '0.07': [18, -7, -4], '0.19': [10, -4, -2], '0.36': [0, 0, 0] },
        },
      },
    },

    // --- 7 ANIMATION MỚI CHO NHẪN THUẬT, TỤ CHAKRA & NÉM NHẪN CỤ ---
    'animation.naruto_player.hand_seal': {
      loop: false,
      animation_length: 0.72,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, 0, 0], '0.18': [0, -0.35, 0], '0.44': [0, -0.45, -0.2], '0.72': [0, 0, 0] },
          rotation: { '0.0': [2, 0, 0], '0.18': [8, -4, 0], '0.44': [10, 4, 0], '0.72': [2, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-2, 0, 0], '0.18': [-5, 4, 0], '0.44': [-7, -4, 0], '0.72': [-2, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-8, -8, 8], '0.16': [-62, 24, -14], '0.32': [-72, 16, -22], '0.48': [-58, 28, -10], '0.72': [-8, -8, 8] },
        },
        leftArm: {
          rotation: { '0.0': [-6, 8, -8], '0.16': [-62, -24, 14], '0.32': [-52, -18, 20], '0.48': [-66, -26, 12], '0.72': [-6, 8, -8] },
        },
        rightLeg: {
          position: { '0.0': [0, 0, 0], '0.44': [0, 0, -0.18], '0.72': [0, 0, 0] },
          rotation: { '0.0': [-4, 5, 2], '0.44': [-16, 7, 4], '0.72': [-4, 5, 2] },
        },
        leftLeg: {
          position: { '0.0': [0, 0, 0], '0.44': [0, 0, -0.18], '0.72': [0, 0, 0] },
          rotation: { '0.0': [4, -5, -2], '0.44': [16, -7, -4], '0.72': [4, -5, -2] },
        },
      },
    },

    'animation.naruto_player.jutsu_fire_breath': {
      loop: false,
      animation_length: 0.76,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, 0, 0], '0.2': [0, -0.25, 0.3], '0.46': [0, -0.55, -0.75], '0.76': [0, 0, 0] },
          rotation: { '0.0': [2, 0, 0], '0.2': [-10, 0, 0], '0.46': [18, 0, 0], '0.76': [2, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-2, 0, 0], '0.2': [-14, 0, 0], '0.46': [-12, 0, 0], '0.76': [-2, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-8, -8, 8], '0.22': [-86, 26, -12], '0.46': [-92, 22, -16], '0.76': [-8, -8, 8] },
        },
        leftArm: {
          rotation: { '0.0': [-6, 8, -8], '0.22': [-72, -18, 16], '0.46': [-84, -20, 14], '0.76': [-6, 8, -8] },
        },
        rightLeg: {
          position: { '0.0': [0, 0, 0], '0.2': [0, 0, 0.25], '0.46': [0, 0, -0.7], '0.76': [0, 0, 0] },
          rotation: { '0.0': [-4, 5, 2], '0.2': [-14, 6, 3], '0.46': [-24, 8, 5], '0.76': [-4, 5, 2] },
        },
        leftLeg: {
          position: { '0.0': [0, 0, 0], '0.2': [0, 0, 0.25], '0.46': [0, 0, -0.7], '0.76': [0, 0, 0] },
          rotation: { '0.0': [4, -5, -2], '0.2': [14, -6, -3], '0.46': [24, -8, -5], '0.76': [4, -5, -2] },
        },
      },
    },

    'animation.naruto_player.jutsu_rasengan': {
      loop: false,
      animation_length: 0.72,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, 0, 0], '0.22': [0, -0.55, 0.45], '0.45': [0, -0.75, -1.45], '0.72': [0, 0, 0] },
          rotation: { '0.0': [4, 0, 0], '0.22': [14, -30, 0], '0.45': [22, 28, 0], '0.72': [4, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-3, 0, 0], '0.22': [-10, 22, 0], '0.45': [-16, -20, 0], '0.72': [-3, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-18, -8, 12], '0.22': [-46, -28, 22], '0.45': [-94, 14, 6], '0.72': [-12, -8, 10] },
        },
        leftArm: {
          rotation: { '0.0': [-16, 12, -12], '0.22': [-54, 24, -22], '0.45': [24, 14, -20], '0.72': [-8, 8, -8] },
        },
        rightLeg: {
          position: { '0.0': [0, 0, 0], '0.22': [0, 0, 0.4], '0.45': [0, 0, -1.34], '0.72': [0, 0, 0] },
          rotation: { '0.0': [-6, 5, 2], '0.22': [-20, 7, 4], '0.45': [-32, 9, 6], '0.72': [-6, 5, 2] },
        },
        leftLeg: {
          position: { '0.0': [0, 0, 0], '0.22': [0, 0, 0.4], '0.45': [0, 0, -1.34], '0.72': [0, 0, 0] },
          rotation: { '0.0': [6, -5, -2], '0.22': [20, -7, -4], '0.45': [30, -9, -6], '0.72': [6, -5, -2] },
        },
      },
    },

    'animation.naruto_player.jutsu_power_burst': {
      loop: false,
      animation_length: 0.85,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, -0.1, 0], '0.24': [0, -0.9, 0], '0.48': [0, -0.25, 0], '0.85': [0, -0.1, 0] },
          rotation: { '0.0': [4, 0, 0], '0.24': [20, 0, 0], '0.48': [-14, 0, 0], '0.85': [4, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-2, 0, 0], '0.24': [10, 0, 0], '0.48': [-18, 0, 0], '0.85': [-2, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-14, -10, 12], '0.24': [-48, 22, -16], '0.48': [28, -20, 38], '0.85': [-10, -8, 10] },
        },
        leftArm: {
          rotation: { '0.0': [-14, 10, -12], '0.24': [-48, -22, 16], '0.48': [28, 20, -38], '0.85': [-10, 8, -10] },
        },
        rightLeg: {
          rotation: { '0.0': [-8, 6, 3], '0.24': [-28, 10, 6], '0.48': [-18, 8, 5], '0.85': [-6, 5, 2] },
        },
        leftLeg: {
          rotation: { '0.0': [8, -6, -3], '0.24': [26, -10, -6], '0.48': [18, -8, -5], '0.85': [6, -5, -2] },
        },
      },
    },

    'animation.naruto_player.jutsu_slam': {
      loop: false,
      animation_length: 0.75,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, 0, 0], '0.16': [0, -0.6, 0.2], '0.32': [0, 1.35, -0.45], '0.52': [0, -1.0, -1.1], '0.75': [0, 0, 0] },
          rotation: { '0.0': [4, 0, 0], '0.16': [14, 0, 0], '0.32': [-10, 0, 0], '0.52': [28, 0, 0], '0.75': [4, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-3, 0, 0], '0.16': [-10, 0, 0], '0.32': [8, 0, 0], '0.52': [-20, 0, 0], '0.75': [-3, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-18, -8, 12], '0.16': [-40, -12, 16], '0.32': [-118, 14, -10], '0.52': [-24, 18, 12], '0.75': [-10, -8, 10] },
        },
        leftArm: {
          rotation: { '0.0': [-18, 8, -12], '0.16': [-40, 12, -16], '0.32': [-118, -14, 10], '0.52': [-24, -18, -12], '0.75': [-10, 8, -10] },
        },
        rightLeg: {
          position: { '0.0': [0, 0, 0], '0.16': [0, 0, 0.18], '0.32': [0, 1.35, -0.4], '0.52': [0, 0, -1.02], '0.75': [0, 0, 0] },
          rotation: { '0.0': [-8, 6, 3], '0.16': [-26, 8, 4], '0.32': [-46, 8, 5], '0.52': [-34, 8, 5], '0.75': [-8, 6, 3] },
        },
        leftLeg: {
          position: { '0.0': [0, 0, 0], '0.16': [0, 0, 0.18], '0.32': [0, 1.35, -0.4], '0.52': [0, 0, -1.02], '0.75': [0, 0, 0] },
          rotation: { '0.0': [8, -6, -3], '0.16': [22, -8, -4], '0.32': [30, -8, -5], '0.52': [30, -8, -5], '0.75': [8, -6, -3] },
        },
      },
    },

    'animation.naruto_player.throw_ninjato': {
      loop: false,
      animation_length: 0.36,
      override_previous_animation: true,
      bones: {
        waist: {
          position: { '0.0': [0, 0, 0], '0.09': [0, -0.25, 0.25], '0.2': [0, -0.35, -0.8], '0.36': [0, 0, 0] },
          rotation: { '0.0': [2, 0, 0], '0.09': [6, -26, 0], '0.2': [14, 24, 0], '0.36': [2, 0, 0] },
        },
        head: {
          rotation: { '0.0': [-2, 0, 0], '0.09': [-4, 20, 0], '0.2': [-10, -18, 0], '0.36': [-2, 0, 0] },
        },
        rightArm: {
          rotation: { '0.0': [-16, -8, 10], '0.09': [-114, -22, 32], '0.2': [-18, 28, 10], '0.36': [-12, -8, 10] },
        },
        leftArm: {
          rotation: { '0.0': [-12, 8, -10], '0.09': [-38, 16, -14], '0.2': [22, 10, -16], '0.36': [-8, 8, -10] },
        },
        rightLeg: {
          position: { '0.0': [0, 0, 0], '0.09': [0, 0, 0.22], '0.2': [0, 0, -0.74], '0.36': [0, 0, 0] },
          rotation: { '0.0': [-6, 5, 2], '0.09': [-16, 6, 3], '0.2': [-24, 8, 4], '0.36': [-6, 5, 2] },
        },
        leftLeg: {
          position: { '0.0': [0, 0, 0], '0.09': [0, 0, 0.22], '0.2': [0, 0, -0.74], '0.36': [0, 0, 0] },
          rotation: { '0.0': [6, -5, -2], '0.09': [16, -6, -3], '0.2': [24, -8, -4], '0.36': [6, -5, -2] },
        },
      },
    },

    'animation.naruto_player.chakra_charge': {
      loop: true,
      animation_length: 2.0,
      override_previous_animation: true,
      bones: {
        waist: {
          position: [0, '-0.65 + math.sin(q.anim_time * 360) * 0.14', 0],
          rotation: ['14 + math.sin(q.anim_time * 360) * 1.5', 0, 0],
        },
        head: {
          rotation: ['-8 - math.sin(q.anim_time * 360) * 1.0', 0, 0],
        },
        rightArm: {
          rotation: ['-60 + math.sin(q.anim_time * 540) * 2.5', 24, -14],
        },
        leftArm: {
          rotation: ['-60 - math.sin(q.anim_time * 540) * 2.5', -24, 14],
        },
        rightLeg: {
          rotation: [-20, 8, 5],
        },
        leftLeg: {
          rotation: [18, -8, -5],
        },
      },
    },
  },
};

fs.writeFileSync(
  path.join(animDir, 'naruto_player.animation.json'),
  JSON.stringify(playerAnims, null, 2) + '\n',
  'utf8'
);

// ---------------------------------------------------------------------------
// 2. Clean naruto_armor.animation.json (ground_speed-aware legs & cloak wind)
// ---------------------------------------------------------------------------
const armorAnims = {
  format_version: '1.8.0',
  animations: {
    'animation.naruto_armor.cloak_flow': {
      loop: true,
      animation_length: 2.4,
      bones: {
        body: {
          rotation: [
            '2.5 + math.clamp(q.ground_speed, 0, 1.5) * 4.5 + math.sin(q.anim_time * 150) * 1.6',
            'math.cos(q.anim_time * 150) * 1.1',
            0,
          ],
        },
        rightArm: {
          rotation: [
            '1.5 + math.clamp(q.ground_speed, 0, 1.5) * 3.0 + math.sin(q.anim_time * 150) * 1.5',
            0,
            '3 + math.cos(q.anim_time * 150) * 1.0',
          ],
        },
        leftArm: {
          rotation: [
            '1.5 + math.clamp(q.ground_speed, 0, 1.5) * 3.0 + math.sin(q.anim_time * 150 + 0.4) * 1.5',
            0,
            '-3 - math.cos(q.anim_time * 150) * 1.0',
          ],
        },
      },
    },
    'animation.naruto_armor.kage_flow': {
      loop: true,
      animation_length: 2.4,
      bones: {
        body: {
          rotation: [
            '3.0 + math.clamp(q.ground_speed, 0, 1.5) * 5.0 + math.sin(q.anim_time * 150) * 1.8',
            0,
            'math.cos(q.anim_time * 150) * 1.0',
          ],
        },
        rightArm: {
          rotation: [0, 0, '2.5 + math.sin(q.anim_time * 150) * 1.8'],
        },
        leftArm: {
          rotation: [0, 0, '-2.5 - math.sin(q.anim_time * 150) * 1.8'],
        },
      },
    },
    'animation.naruto_armor.hat_sway': {
      loop: true,
      animation_length: 2.4,
      bones: {
        head: {
          rotation: ['math.sin(q.anim_time * 150) * 1.2', 0, 'math.cos(q.anim_time * 150) * 1.2'],
        },
      },
    },
    'animation.naruto_armor.mask_focus': {
      loop: true,
      animation_length: 2.4,
      bones: {
        head: {
          rotation: ['math.sin(q.anim_time * 150) * 0.8', 'math.cos(q.anim_time * 150) * 1.5', 0],
        },
      },
    },
    'animation.naruto_armor.vest_breath': {
      loop: true,
      animation_length: 2.4,
      bones: {
        body: {
          scale: [1.0, '1.0 + math.sin(q.anim_time * 150) * 0.012', '1.0 + math.sin(q.anim_time * 150) * 0.014'],
        },
      },
    },
    'animation.naruto_armor.stride_legs': {
      loop: true,
      animation_length: 1.0,
      bones: {
        rightLeg: {
          rotation: ['-math.cos(q.anim_time * 360) * 20 * math.clamp(q.ground_speed, 0, 1)', 0, 1],
        },
        leftLeg: {
          rotation: ['math.cos(q.anim_time * 360) * 20 * math.clamp(q.ground_speed, 0, 1)', 0, -1],
        },
      },
    },
  },
};

fs.writeFileSync(
  path.join(animDir, 'naruto_armor.animation.json'),
  JSON.stringify(armorAnims, null, 2) + '\n',
  'utf8'
);

// ---------------------------------------------------------------------------
// 3. Clean naruto_weapons.animation.json & naruto_items.animation.json
// ---------------------------------------------------------------------------
const weaponsPath = path.join(animDir, 'naruto_weapons.animation.json');
const weaponsDoc = JSON.parse(fs.readFileSync(weaponsPath, 'utf8'));

weaponsDoc.animations['animation.naruto_weapon_heavy.idle'] = {
  loop: true,
  animation_length: 2.0,
  bones: {
    item_mesh: {
      rotation: ['math.sin(q.life_time * 95) * 2.5', 0, 'math.cos(q.life_time * 75) * 1.5'],
    },
  },
};
weaponsDoc.animations['animation.naruto_weapon_heavy.sprint'] = {
  loop: true,
  animation_length: 0.56,
  bones: {
    item_mesh: {
      position: [0, '-0.8 + math.abs(math.sin(q.anim_time * 642.857)) * 0.35', 2.2],
      rotation: ['-48 + math.sin(q.anim_time * 642.857) * 4', 0, 10],
    },
  },
};
weaponsDoc.animations['animation.naruto_weapon_heavy.use'] = {
  loop: true,
  animation_length: 1.6,
  bones: {
    item_mesh: {
      position: [0, 2.2, -1.8],
      rotation: ['24 + math.sin(q.life_time * 220) * 3', -16, 12],
    },
  },
};

weaponsDoc.animations['animation.naruto_weapon_kunai.idle'] = {
  loop: true,
  animation_length: 2.0,
  bones: {
    item_mesh: {
      rotation: ['math.sin(q.life_time * 130) * 3.5', 0, 'math.cos(q.life_time * 95) * 2.0'],
    },
  },
};
weaponsDoc.animations['animation.naruto_weapon_kunai.sprint'] = {
  loop: true,
  animation_length: 0.56,
  bones: {
    item_mesh: {
      position: [0, '-0.45 + math.abs(math.sin(q.anim_time * 642.857)) * 0.25', 1.4],
      rotation: ['-62 + math.sin(q.anim_time * 642.857) * 5', 0, 'math.cos(q.anim_time * 642.857) * 3'],
    },
  },
};
weaponsDoc.animations['animation.naruto_weapon_kunai.use'] = {
  loop: true,
  animation_length: 1.6,
  bones: {
    item_mesh: {
      position: [0, 1.4, -1.6],
      rotation: ['22 + math.sin(q.life_time * 260) * 3', -14, 10],
    },
  },
};

weaponsDoc.animations['animation.naruto_weapon_throwable.idle'] = {
  loop: true,
  animation_length: 2.0,
  bones: {
    item_mesh: {
      rotation: ['math.sin(q.life_time * 140) * 6', 0, 'math.cos(q.life_time * 110) * 3'],
    },
  },
};
weaponsDoc.animations['animation.naruto_weapon_throwable.sprint'] = {
  loop: true,
  animation_length: 0.56,
  bones: {
    item_mesh: {
      position: [0, '-0.4 + math.abs(math.sin(q.anim_time * 642.857)) * 0.25', 1.2],
      rotation: ['-34 + math.sin(q.anim_time * 642.857) * 8', 0, 0],
    },
  },
};
weaponsDoc.animations['animation.naruto_weapon_throwable.attack'] = {
  loop: false,
  animation_length: 0.24,
  bones: {
    item_mesh: {
      position: { '0.0': [0, 0.4, 1.2], '0.1': [0, 0.2, -3.5], '0.24': [0, 0, 0] },
      rotation: { '0.0': [-36, 0, 0], '0.1': [64, 0, 0], '0.24': [0, 0, 0] },
    },
  },
};
weaponsDoc.animations['animation.naruto_weapon_throwable.use'] = {
  loop: true,
  animation_length: 1.6,
  bones: {
    item_mesh: {
      position: [0, 1.5, -1.4],
      rotation: ['-18 + math.sin(q.life_time * 280) * 4', 0, 0],
    },
  },
};

weaponsDoc.animations['animation.naruto_item_prop.idle'] = {
  loop: true,
  animation_length: 2.0,
  bones: {
    item_mesh: {
      position: [0, 'math.sin(q.life_time * 120) * 0.45', 0],
      rotation: ['math.sin(q.life_time * 90) * 3', 0, 'math.cos(q.life_time * 80) * 2'],
    },
  },
};
weaponsDoc.animations['animation.naruto_item_prop.sprint'] = {
  loop: true,
  animation_length: 0.56,
  bones: {
    item_mesh: {
      position: [0, '-0.5 + math.abs(math.sin(q.anim_time * 642.857)) * 0.25', 1.0],
      rotation: ['-24 + math.sin(q.anim_time * 642.857) * 5', 0, 6],
    },
  },
};
weaponsDoc.animations['animation.naruto_item_prop.use'] = {
  loop: true,
  animation_length: 1.6,
  bones: {
    item_mesh: {
      position: [0, '1.6 + math.sin(q.life_time * 420) * 0.35', -1.4],
      rotation: ['18 + math.sin(q.life_time * 420) * 6', 0, 0],
    },
  },
};

fs.writeFileSync(weaponsPath, JSON.stringify(weaponsDoc, null, 2) + '\n', 'utf8');

const itemsPath = path.join(animDir, 'naruto_items.animation.json');
const itemsDoc = JSON.parse(fs.readFileSync(itemsPath, 'utf8'));
for (const [id, anim] of Object.entries(itemsDoc.animations)) {
  if (anim.loop && typeof anim.animation_length !== 'number') {
    if (!id.endsWith('.first_person') && !id.endsWith('.third_person')) {
      anim.animation_length = id.endsWith('.sprint') ? 0.56 : 2.0;
    }
  }
}
fs.writeFileSync(itemsPath, JSON.stringify(itemsDoc, null, 2) + '\n', 'utf8');

// ---------------------------------------------------------------------------
// 4. Overhaul ALL 104 clips in naruto_weapon_combat.animation.json:
//    - Ready guard idles, grounded walks, grounded sprints (all 14 weapons!)
//    - Authentic pre-crouch aerial leaps, de-frozen combo windups & dynamic hits
//    - override_previous_animation: true + synced waist/leg anchors everywhere
// ---------------------------------------------------------------------------
const combatPath = path.join(animDir, 'naruto_weapon_combat.animation.json');
const combat = JSON.parse(fs.readFileSync(combatPath, 'utf8'));

// Weapon-specific athletic ready guards (used for clean _idle, _walk upper body, & combo t=0 blends!)
const WEAPON_GUARD_PROFILES = {
  samehada: {
    waistRot: [8, -14, 0], waistY: -0.28,
    headRot: [-6, 12, 0],
    rArm: [-30, -16, 20], lArm: [-24, 24, -14],
    sprintMode: 'single_heavy', sprintRArm: [22, -20, 22],
  },
  kubikiribocho: {
    waistRot: [8, -16, 0], waistY: -0.3,
    headRot: [-6, 14, 0],
    rArm: [-26, -18, 22], lArm: [-22, 22, -16],
    sprintMode: 'single_heavy', sprintRArm: [26, -22, 24],
  },
  shibuki: {
    waistRot: [7, -12, 0], waistY: -0.26,
    headRot: [-5, 10, 0],
    rArm: [-32, -14, 18], lArm: [-24, 20, -14],
    sprintMode: 'single_heavy', sprintRArm: [24, -18, 20],
  },
  kusanagi: {
    waistRot: [6, -14, 0], waistY: -0.24,
    headRot: [-5, 12, 0],
    rArm: [-36, -12, 16], lArm: [-26, 18, -14],
    sprintMode: 'single_sword', sprintRArm: [38, -12, 18],
  },
  nuibari: {
    waistRot: [7, -16, 0], waistY: -0.24,
    headRot: [-5, 14, 0],
    rArm: [-34, -14, 14], lArm: [-24, 16, -14],
    sprintMode: 'single_sword', sprintRArm: [40, -10, 16],
  },
  bone_sword: {
    waistRot: [8, -14, 0], waistY: -0.26,
    headRot: [-6, 12, 0],
    rArm: [-32, -14, 18], lArm: [-28, 18, -14],
    sprintMode: 'single_sword', sprintRArm: [34, -14, 18],
  },
  kiba_blade: {
    waistRot: [8, 0, 0], waistY: -0.26,
    headRot: [-6, 0, 0],
    rArm: [-36, -14, 22], lArm: [-34, 14, -22],
    sprintMode: 'dual', sprintRArm: [32, -12, 24], sprintLArm: [32, 12, -24],
  },
  hiramekarei: {
    waistRot: [7, 0, 0], waistY: -0.26,
    headRot: [-5, 0, 0],
    rArm: [-40, -14, 22], lArm: [-40, 14, -22],
    sprintMode: 'dual', sprintRArm: [28, -14, 24], sprintLArm: [28, 14, -24],
  },
  kabutowari: {
    waistRot: [6, -12, 0], waistY: -0.28,
    headRot: [-4, 10, 0],
    rArm: [-28, -12, 16], lArm: [-52, 18, -22],
    sprintMode: 'asymmetric', sprintRArm: [28, -14, 18], sprintLArm: [-18, 16, -24],
  },
  hidan_scythe: {
    waistRot: [8, -16, 0], waistY: -0.28,
    headRot: [-6, 14, 0],
    rArm: [-38, -18, 22], lArm: [-26, 20, -16],
    sprintMode: 'single_heavy', sprintRArm: [26, -18, 24],
  },
  gunbai: {
    waistRot: [6, -14, 0], waistY: -0.26,
    headRot: [-5, 12, 0],
    rArm: [-34, -18, 20], lArm: [-24, 18, -14],
    sprintMode: 'single_heavy', sprintRArm: [22, -18, 22],
  },
  kunai: {
    waistRot: [6, -10, 0], waistY: -0.22,
    headRot: [-5, 8, 0],
    rArm: [-34, -12, 16], lArm: [-26, 14, -16],
    sprintMode: 'dual', sprintRArm: [34, -10, 20], sprintLArm: [34, 10, -20],
  },
  chakra_kunai: {
    waistRot: [7, -10, 0], waistY: -0.24,
    headRot: [-5, 8, 0],
    rArm: [-36, -14, 18], lArm: [-34, 14, -18],
    sprintMode: 'dual', sprintRArm: [36, -12, 22], sprintLArm: [36, 12, -22],
  },
  kunai_hiraishin: {
    waistRot: [7, -10, 0], waistY: -0.24,
    headRot: [-5, 8, 0],
    rArm: [-38, -14, 18], lArm: [-36, 14, -18],
    sprintMode: 'dual', sprintRArm: [38, -12, 22], sprintLArm: [38, 12, -22],
  },
};

function makeIdleFromProfile(p) {
  const wy0 = p.waistY;
  const wy1 = round2(wy0 - 0.1);
  return {
    loop: true,
    animation_length: 2.2,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, wy0, 0], '1.1': [0, wy1, 0], '2.2': [0, wy0, 0] },
        rotation: {
          '0': [...p.waistRot],
          '1.1': [round2(p.waistRot[0] + 1.8), round2(p.waistRot[1] + 2), p.waistRot[2]],
          '2.2': [...p.waistRot],
        },
      },
      head: {
        rotation: {
          '0': [...p.headRot],
          '1.1': [round2(p.headRot[0] - 1.2), round2(p.headRot[1] - 2), p.headRot[2]],
          '2.2': [...p.headRot],
        },
      },
      rightArm: {
        rotation: {
          '0': [...p.rArm],
          '1.1': [round2(p.rArm[0] + 3.5), p.rArm[1], round2(p.rArm[2] + 2)],
          '2.2': [...p.rArm],
        },
      },
      leftArm: {
        rotation: {
          '0': [...p.lArm],
          '1.1': [round2(p.lArm[0] + 3), p.lArm[1], round2(p.lArm[2] - 2)],
          '2.2': [...p.lArm],
        },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '1.1': [0, 0, 0], '2.2': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '1.1': [-13, 6, 3], '2.2': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '1.1': [0, 0, 0], '2.2': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '1.1': [13, -6, -3], '2.2': [12, -6, -3] },
      },
    },
  };
}

function makeWalkFromProfile(p) {
  const [wx, wy, wz] = p.waistRot;
  const [hx, hy, hz] = p.headRot;
  const [rx, ry, rz] = p.rArm;
  const [lx, ly, lz] = p.lArm;
  const rSwing = p.sprintMode === 'single_heavy' ? 8 : 14;
  const lSwing = p.sprintMode === 'dual' || p.sprintMode === 'asymmetric' ? 16 : 24;
  return {
    loop: true,
    animation_length: 1.0,
    override_previous_animation: true,
    bones: {
      waist: {
        position: [0, '-0.22 + math.abs(math.sin(q.anim_time * 360)) * 0.34', 0],
        rotation: [`${round2(wx + 2)} + math.abs(math.sin(q.anim_time * 360)) * 1.6`, `${round2(wy * 0.5)} + math.sin(q.anim_time * 360) * 4.5`, wz],
      },
      head: {
        rotation: [round2(hx - 1), `${round2(hy * 0.4)} - math.sin(q.anim_time * 360) * 3.5`, hz],
      },
      rightArm: {
        rotation: [`${rx} + math.cos(q.anim_time * 360) * ${rSwing}`, ry, rz],
      },
      leftArm: {
        rotation: [`${lx} - math.cos(q.anim_time * 360) * ${lSwing}`, ly, lz],
      },
      rightLeg: {
        rotation: ['-math.cos(q.anim_time * 360) * 28', 0, 2],
      },
      leftLeg: {
        rotation: ['math.cos(q.anim_time * 360) * 28', 0, -2],
      },
    },
  };
}

function makeSprintFromProfile(p) {
  const len = 0.56;
  const t1 = 0.14;
  const t2 = 0.28;
  const t3 = 0.42;

  let rArmRot;
  let lArmRot;

  if (p.sprintMode === 'asymmetric') {
    rArmRot = {
      '0': [p.sprintRArm[0], p.sprintRArm[1], p.sprintRArm[2]],
      '0.28': [round2(p.sprintRArm[0] + 10), p.sprintRArm[1], round2(p.sprintRArm[2] + 3)],
      '0.56': [p.sprintRArm[0], p.sprintRArm[1], p.sprintRArm[2]],
    };
    lArmRot = {
      '0': [-18, p.sprintLArm[1], p.sprintLArm[2]],
      '0.28': [18, round2(p.sprintLArm[1] + 2), round2(p.sprintLArm[2] - 2)],
      '0.56': [-18, p.sprintLArm[1], p.sprintLArm[2]],
    };
  } else if (p.sprintMode === 'dual') {
    // Alternating shinobi twin-blade run drive (clear active counter-swing, never frozen!)
    const baseR = p.sprintRArm;
    const baseL = p.sprintLArm;
    rArmRot = {
      '0': [round2(baseR[0] + 14), baseR[1], baseR[2]],
      '0.28': [round2(baseR[0] - 18), round2(baseR[1] - 4), round2(baseR[2] + 4)],
      '0.56': [round2(baseR[0] + 14), baseR[1], baseR[2]],
    };
    lArmRot = {
      '0': [round2(baseL[0] - 18), round2(baseL[1] + 4), round2(baseL[2] - 4)],
      '0.28': [round2(baseL[0] + 14), baseL[1], baseL[2]],
      '0.56': [round2(baseL[0] - 18), round2(baseL[1] + 4), round2(baseL[2] - 4)],
    };
  } else {
    // Single weapon sprint: weapon arm trails low & steady with natural bump; free left arm pumps strongly!
    const sr = p.sprintRArm;
    rArmRot = {
      '0': [...sr],
      '0.28': [round2(sr[0] + 10), sr[1], round2(sr[2] + 3)],
      '0.56': [...sr],
    };
    lArmRot = {
      '0': [-36, 12, -10],
      '0.28': [32, 10, -14],
      '0.56': [-36, 12, -10],
    };
  }

  return {
    loop: true,
    animation_length: len,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.45, 0], [String(t1)]: [0, -0.1, 0], [String(t2)]: [0, -0.45, 0], [String(t3)]: [0, -0.1, 0], [String(len)]: [0, -0.45, 0] },
        rotation: { '0': [22, -7, 0], [String(t1)]: [24, 0, 0], [String(t2)]: [22, 7, 0], [String(t3)]: [24, 0, 0], [String(len)]: [22, -7, 0] },
      },
      head: {
        rotation: { '0': [-16, 5, 0], [String(t2)]: [-16, -5, 0], [String(len)]: [-16, 5, 0] },
      },
      rightArm: { rotation: rArmRot },
      leftArm: { rotation: lArmRot },
      rightLeg: {
        position: { '0': [0, 0, 0], [String(t1)]: [0, 0.25, 0], [String(t2)]: [0, 0, 0], [String(t3)]: [0, 0.25, 0], [String(len)]: [0, 0, 0] },
        rotation: { '0': [-44, 3, 2], [String(t2)]: [44, 3, 2], [String(len)]: [-44, 3, 2] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], [String(t1)]: [0, 0.25, 0], [String(t2)]: [0, 0, 0], [String(t3)]: [0, 0.25, 0], [String(len)]: [0, 0, 0] },
        rotation: { '0': [44, -3, -2], [String(t2)]: [-44, -3, -2], [String(len)]: [44, -3, -2] },
      },
    },
  };
}

function makeOverheadLeapSlam(len, peakHeight, slantYaw = 0, dualHanded = true) {
  const tCrouch = +(len * 0.14).toFixed(3);
  const tApex = +(len * 0.34).toFixed(3);
  const tSlam = +(len * 0.56).toFixed(3);
  const tHold = +(len * 0.72).toFixed(3);
  const tEnd = +len.toFixed(3);
  const yApex = +Math.min(4.6, Math.max(2.6, peakHeight)).toFixed(2);
  const leftRaise = dualHanded ? -128 : -46;
  const leftRaiseY = dualHanded ? 14 : 22;
  const leftRaiseZ = dualHanded ? -16 : -24;
  const leftSlam = dualHanded ? -18 : 26;
  const leftSlamY = dualHanded ? -10 : 14;
  const leftSlamZ = dualHanded ? -12 : -22;

  return {
    loop: false,
    animation_length: len,
    override_previous_animation: true,
    bones: {
      waist: {
        position: {
          '0': [0, -0.24, 0],
          [String(tCrouch)]: [0, -1.0, 0.4],
          [String(tApex)]: [0, yApex, -0.9],
          [String(tSlam)]: [0, -0.9, -2.0],
          [String(tHold)]: [0, -0.7, -1.5],
          [String(tEnd)]: [0, 0, 0],
        },
        rotation: {
          '0': [6, slantYaw * 0.4, 0],
          [String(tCrouch)]: [20, -10 + slantYaw * 0.3, 0],
          [String(tApex)]: [-16, slantYaw, 0],
          [String(tSlam)]: [28, -slantYaw * 0.6, 0],
          [String(tHold)]: [22, -slantYaw * 0.4, 0],
          [String(tEnd)]: [8, -10, 0],
        },
      },
      head: {
        rotation: {
          '0': [-4, 0, 0],
          [String(tCrouch)]: [-14, 6, 0],
          [String(tApex)]: [12, -slantYaw * 0.5, 0],
          [String(tSlam)]: [-20, slantYaw * 0.4, 0],
          [String(tHold)]: [-16, 0, 0],
          [String(tEnd)]: [-5, 0, 0],
        },
      },
      rightArm: {
        rotation: {
          '0': [-28, -14, 18],
          [String(tCrouch)]: [-48, -16, 20],
          [String(tApex)]: [-130, -14, 16],
          [String(tSlam)]: [-18, 10, 12],
          [String(tHold)]: [-22, 8, 14],
          [String(tEnd)]: [-32, -14, 18],
        },
      },
      leftArm: {
        rotation: {
          '0': [-22, 18, -16],
          [String(tCrouch)]: [-34, 18, -18],
          [String(tApex)]: [leftRaise, leftRaiseY, leftRaiseZ],
          [String(tSlam)]: [leftSlam, leftSlamY, leftSlamZ],
          [String(tHold)]: [leftSlam, leftSlamY, leftSlamZ],
          [String(tEnd)]: [-24, 18, -16],
        },
      },
      rightLeg: {
        position: {
          '0': [0, 0, 0],
          [String(tCrouch)]: [0, 0, 0.35],
          [String(tApex)]: [0, yApex, -0.85],
          [String(tSlam)]: [0, 0, -1.85],
          [String(tHold)]: [0, 0, -1.4],
          [String(tEnd)]: [0, 0, 0],
        },
        rotation: {
          '0': [-14, 6, 4],
          [String(tCrouch)]: [-34, 8, 5],
          [String(tApex)]: [-50, 8, 5],
          [String(tSlam)]: [-36, 10, 6],
          [String(tHold)]: [-28, 8, 5],
          [String(tEnd)]: [-14, 6, 4],
        },
      },
      leftLeg: {
        position: {
          '0': [0, 0, 0],
          [String(tCrouch)]: [0, 0, 0.35],
          [String(tApex)]: [0, yApex, -0.85],
          [String(tSlam)]: [0, 0, -1.85],
          [String(tHold)]: [0, 0, -1.4],
          [String(tEnd)]: [0, 0, 0],
        },
        rotation: {
          '0': [14, -6, -4],
          [String(tCrouch)]: [28, -8, -5],
          [String(tApex)]: [34, -6, -5],
          [String(tSlam)]: [32, -10, -6],
          [String(tHold)]: [24, -8, -5],
          [String(tEnd)]: [14, -6, -4],
        },
      },
    },
  };
}

// Rebuild broken non-sync / small-motion / kabutowari clips explicitly
const customOverrides = {
  'animation.naruto_combat.kiba_blade_c1': {
    loop: false,
    animation_length: 0.34,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.26, 0], '0.08': [0, -0.45, 0.32], '0.18': [0, -0.68, -1.05], '0.34': [0, -0.26, 0] },
        rotation: { '0': [8, 0, 0], '0.08': [10, -26, -2], '0.18': [18, 30, 2], '0.34': [8, 0, 0] },
      },
      head: {
        rotation: { '0': [-6, 0, 0], '0.08': [-8, 18, 0], '0.18': [-12, -22, 0], '0.34': [-6, 0, 0] },
      },
      rightArm: {
        rotation: { '0': [-36, -14, 22], '0.08': [-104, -26, 34], '0.18': [-36, 36, 16], '0.34': [-36, -14, 22] },
      },
      leftArm: {
        rotation: { '0': [-34, 14, -22], '0.08': [-24, 18, -24], '0.18': [-48, 22, -28], '0.34': [-34, 14, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.08': [0, 0, 0.28], '0.18': [0, 0, -0.96], '0.34': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.08': [-18, 6, 4], '0.18': [-28, 8, 5], '0.34': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.08': [0, 0, 0.28], '0.18': [0, 0, -0.96], '0.34': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.08': [18, -6, -4], '0.18': [26, -8, -5], '0.34': [12, -6, -3] },
      },
    },
  },
  'animation.naruto_combat.kiba_blade_c2': {
    loop: false,
    animation_length: 0.34,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.26, 0], '0.08': [0, -0.45, 0.32], '0.18': [0, -0.68, -1.05], '0.34': [0, -0.26, 0] },
        rotation: { '0': [8, 0, 0], '0.08': [10, 26, 2], '0.18': [18, -30, -2], '0.34': [8, 0, 0] },
      },
      head: {
        rotation: { '0': [-6, 0, 0], '0.08': [-8, -18, 0], '0.18': [-12, 22, 0], '0.34': [-6, 0, 0] },
      },
      rightArm: {
        rotation: { '0': [-36, -14, 22], '0.08': [-24, -18, 24], '0.18': [-48, -22, 28], '0.34': [-36, -14, 22] },
      },
      leftArm: {
        rotation: { '0': [-34, 14, -22], '0.08': [-104, 26, -34], '0.18': [-36, -36, -16], '0.34': [-34, 14, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.08': [0, 0, 0.28], '0.18': [0, 0, -0.96], '0.34': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.08': [-16, 6, 4], '0.18': [24, 6, 4], '0.34': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.08': [0, 0, 0.28], '0.18': [0, 0, -0.96], '0.34': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.08': [16, -6, -4], '0.18': [-28, -8, -5], '0.34': [12, -6, -3] },
      },
    },
  },
  'animation.naruto_combat.hiramekarei_c1': {
    loop: false,
    animation_length: 0.44,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.26, 0], '0.11': [0, -0.48, 0.35], '0.23': [0, -0.72, -1.15], '0.44': [0, -0.26, 0] },
        rotation: { '0': [7, 0, 0], '0.11': [8, -26, -2], '0.23': [18, 28, 2], '0.44': [7, 0, 0] },
      },
      head: {
        rotation: { '0': [-5, 0, 0], '0.11': [-7, 18, 0], '0.23': [-12, -20, 0], '0.44': [-5, 0, 0] },
      },
      rightArm: {
        rotation: { '0': [-40, -14, 22], '0.11': [-92, -28, 36], '0.23': [-46, 34, 18], '0.44': [-40, -14, 22] },
      },
      leftArm: {
        rotation: { '0': [-40, 14, -22], '0.11': [-34, 18, -26], '0.23': [-54, 20, -30], '0.44': [-40, 14, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.32], '0.23': [0, 0, -1.06], '0.44': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.11': [-18, 7, 4], '0.23': [-26, 8, 5], '0.44': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.32], '0.23': [0, 0, -1.06], '0.44': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.11': [18, -7, -4], '0.23': [26, -8, -5], '0.44': [12, -6, -3] },
      },
    },
  },
  'animation.naruto_combat.hiramekarei_c2': {
    loop: false,
    animation_length: 0.44,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.26, 0], '0.11': [0, -0.48, 0.35], '0.23': [0, -0.72, -1.15], '0.44': [0, -0.26, 0] },
        rotation: { '0': [7, 0, 0], '0.11': [8, 26, 2], '0.23': [18, -28, -2], '0.44': [7, 0, 0] },
      },
      head: {
        rotation: { '0': [-5, 0, 0], '0.11': [-7, -18, 0], '0.23': [-12, 20, 0], '0.44': [-5, 0, 0] },
      },
      rightArm: {
        rotation: { '0': [-40, -14, 22], '0.11': [-34, -18, 26], '0.23': [-54, -20, 30], '0.44': [-40, -14, 22] },
      },
      leftArm: {
        rotation: { '0': [-40, 14, -22], '0.11': [-92, 28, -36], '0.23': [-46, -34, -18], '0.44': [-40, 14, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.32], '0.23': [0, 0, -1.06], '0.44': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.11': [-16, 7, 4], '0.23': [24, 7, 4], '0.44': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.32], '0.23': [0, 0, -1.06], '0.44': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.11': [16, -7, -4], '0.23': [-26, -8, -5], '0.44': [12, -6, -3] },
      },
    },
  },
  'animation.naruto_combat.hiramekarei_c3': {
    loop: false,
    animation_length: 0.52,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.26, 0], '0.13': [0, -0.58, 0.4], '0.28': [0, -0.82, -1.4], '0.52': [0, -0.26, 0] },
        rotation: { '0': [7, 0, 0], '0.13': [-6, 0, 0], '0.28': [22, 0, 0], '0.52': [7, 0, 0] },
      },
      head: {
        rotation: { '0': [-5, 0, 0], '0.13': [4, 0, 0], '0.28': [-14, 0, 0], '0.52': [-5, 0, 0] },
      },
      rightArm: {
        rotation: { '0': [-40, -14, 22], '0.13': [-98, 22, 16], '0.28': [-24, -30, 44], '0.52': [-40, -14, 22] },
      },
      leftArm: {
        rotation: { '0': [-40, 14, -22], '0.13': [-98, -22, -16], '0.28': [-24, 30, -44], '0.52': [-40, 14, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.13': [0, 0, 0.36], '0.28': [0, 0, -1.28], '0.52': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.13': [-22, 8, 5], '0.28': [-32, 10, 6], '0.52': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.13': [0, 0, 0.36], '0.28': [0, 0, -1.28], '0.52': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.13': [22, -8, -5], '0.28': [30, -10, -6], '0.52': [12, -6, -3] },
      },
    },
  },
  // Nuibari C4: Đâm xuyên xoáy thẳng (trước đây tay chỉ nhích 4°)
  'animation.naruto_combat.nuibari_c4': {
    loop: false,
    animation_length: 0.44,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.24, 0], '0.11': [0, -0.46, 0.4], '0.23': [0, -0.78, -1.8], '0.33': [0, -0.58, -1.4], '0.44': [0, -0.24, 0] },
        rotation: { '0': [7, -16, 0], '0.11': [10, -34, -2], '0.23': [18, 42, 2], '0.33': [14, 24, 0], '0.44': [7, -16, 0] },
      },
      head: {
        rotation: { '0': [-5, 14, 0], '0.11': [-7, 24, 0], '0.23': [-12, -26, 0], '0.33': [-9, -14, 0], '0.44': [-5, 14, 0] },
      },
      rightArm: {
        rotation: { '0': [-34, -14, 14], '0.11': [-24, -36, 26], '0.23': [-92, 16, 8], '0.33': [-88, 22, 10], '0.44': [-34, -14, 14] },
      },
      leftArm: {
        rotation: { '0': [-24, 16, -14], '0.11': [-48, 22, -18], '0.23': [24, -20, -28], '0.33': [18, -14, -22], '0.44': [-24, 16, -14] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.36], '0.23': [0, 0, -1.66], '0.33': [0, 0, -1.28], '0.44': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.11': [-20, 8, 4], '0.23': [-34, 10, 6], '0.33': [-26, 8, 5], '0.44': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.36], '0.23': [0, 0, -1.66], '0.33': [0, 0, -1.28], '0.44': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.11': [18, -8, -4], '0.23': [32, -10, -6], '0.33': [24, -8, -5], '0.44': [12, -6, -3] },
      },
    },
  },
  // Gunbai C3: Quạt bão quét ngang mạnh mẽ (trước đây pitch rArm cố định -82)
  'animation.naruto_combat.gunbai_c3': {
    loop: false,
    animation_length: 0.52,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.26, 0], '0.13': [0, -0.58, 0.45], '0.27': [0, -0.82, -1.6], '0.38': [0, -0.55, -1.2], '0.52': [0, -0.26, 0] },
        rotation: { '0': [6, -14, 0], '0.13': [8, -36, 3], '0.27': [22, 38, -3], '0.38': [16, 22, -2], '0.52': [6, -14, 0] },
      },
      head: {
        rotation: { '0': [-5, 12, 0], '0.13': [-6, 22, 0], '0.27': [-14, -22, 0], '0.38': [-10, -12, 0], '0.52': [-5, 12, 0] },
      },
      rightArm: {
        rotation: { '0': [-34, -18, 20], '0.13': [-46, -48, 38], '0.27': [-72, 46, 16], '0.38': [-62, 52, 12], '0.52': [-34, -18, 20] },
      },
      leftArm: {
        rotation: { '0': [-24, 18, -14], '0.13': [-42, 26, -24], '0.27': [22, -18, -22], '0.38': [14, -12, -18], '0.52': [-24, 18, -14] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.13': [0, 0, 0.4], '0.27': [0, 0, -1.48], '0.38': [0, 0, -1.1], '0.52': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.13': [-22, 8, 4], '0.27': [-34, 10, 6], '0.38': [-26, 8, 5], '0.52': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.13': [0, 0, 0.4], '0.27': [0, 0, -1.48], '0.38': [0, 0, -1.1], '0.52': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.13': [20, -8, -4], '0.27': [32, -10, -6], '0.38': [24, -8, -5], '0.52': [12, -6, -3] },
      },
    },
  },
  // Chakra Kunai C1: Nhát chém chéo sắc bén (trước đây biên độ rArm chỉ 10°)
  'animation.naruto_combat.chakra_kunai_c1': {
    loop: false,
    animation_length: 0.36,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.24, 0], '0.09': [0, -0.45, 0.3], '0.19': [0, -0.68, -1.2], '0.27': [0, -0.45, -0.85], '0.36': [0, -0.24, 0] },
        rotation: { '0': [7, -10, 0], '0.09': [8, -28, 0], '0.19': [18, 32, -2], '0.27': [14, 22, 0], '0.36': [7, -10, 0] },
      },
      head: {
        rotation: { '0': [-5, 8, 0], '0.09': [-6, 18, 0], '0.19': [-12, -20, 0], '0.27': [-9, -12, 0], '0.36': [-5, 8, 0] },
      },
      rightArm: {
        rotation: { '0': [-36, -14, 18], '0.09': [-102, -28, 32], '0.19': [-24, 42, 14], '0.27': [-18, 46, 12], '0.36': [-36, -14, 18] },
      },
      leftArm: {
        rotation: { '0': [-34, 14, -18], '0.09': [-46, 22, -22], '0.19': [20, -16, -24], '0.27': [12, -10, -20], '0.36': [-34, 14, -18] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.09': [0, 0, 0.28], '0.19': [0, 0, -1.1], '0.27': [0, 0, -0.78], '0.36': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.09': [-18, 7, 4], '0.19': [-30, 8, 5], '0.27': [-22, 7, 4], '0.36': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.09': [0, 0, 0.28], '0.19': [0, 0, -1.1], '0.27': [0, 0, -0.78], '0.36': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.09': [18, -7, -4], '0.19': [28, -8, -5], '0.27': [20, -7, -4], '0.36': [12, -6, -3] },
      },
    },
  },
  // Kabutowari C1..C5: rìu & búa tách biệt
  'animation.naruto_combat.kabutowari_c1': {
    loop: false,
    animation_length: 0.48,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.25, 0], '0.11': [0, -0.5, 0.4], '0.24': [0, -0.75, -1.2], '0.48': [0, -0.25, 0] },
        rotation: { '0': [6, -12, 0], '0.11': [8, -32, -4], '0.24': [18, 30, 4], '0.48': [6, -12, 0] },
      },
      head: {
        rotation: { '0': [-4, 10, 0], '0.11': [-6, 22, 0], '0.24': [-12, -22, 0], '0.48': [-4, 10, 0] },
      },
      rightArm: {
        rotation: { '0': [-28, -12, 16], '0.11': [-98, -28, 30], '0.24': [-18, 34, 10], '0.48': [-28, -12, 16] },
      },
      leftArm: {
        rotation: { '0': [-52, 18, -22], '0.11': [-38, 12, -16], '0.24': [16, 14, -26], '0.48': [-52, 18, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.35], '0.24': [0, 0, -1.1], '0.48': [0, 0, 0] },
        rotation: { '0': [-14, 8, 4], '0.11': [-20, 8, 5], '0.24': [-32, 10, 6], '0.48': [-14, 8, 4] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.35], '0.24': [0, 0, -1.1], '0.48': [0, 0, 0] },
        rotation: { '0': [14, -8, -4], '0.11': [18, -8, -5], '0.24': [28, -10, -6], '0.48': [14, -8, -4] },
      },
    },
  },
  'animation.naruto_combat.kabutowari_c2': {
    loop: false,
    animation_length: 0.54,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.3, 0], '0.14': [0, -0.65, 0.5], '0.3': [0, -0.85, -1.4], '0.54': [0, -0.3, 0] },
        rotation: { '0': [6, -12, 0], '0.14': [10, 38, 6], '0.3': [20, -34, -4], '0.54': [6, -12, 0] },
      },
      head: {
        rotation: { '0': [-4, 10, 0], '0.14': [-8, -26, 0], '0.3': [-14, 24, 0], '0.54': [-4, 10, 0] },
      },
      rightArm: {
        rotation: { '0': [-28, -12, 16], '0.14': [-20, -16, 22], '0.3': [26, -18, 28], '0.54': [-28, -12, 16] },
      },
      leftArm: {
        rotation: { '0': [-52, 18, -22], '0.14': [-104, 32, -38], '0.3': [-24, -36, -12], '0.54': [-52, 18, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.14': [0, 0, 0.45], '0.3': [0, 0, -1.3], '0.54': [0, 0, 0] },
        rotation: { '0': [-14, 8, 4], '0.14': [-24, 10, 5], '0.3': [-34, 10, 6], '0.54': [-14, 8, 4] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.14': [0, 0, 0.45], '0.3': [0, 0, -1.3], '0.54': [0, 0, 0] },
        rotation: { '0': [14, -8, -4], '0.14': [20, -10, -5], '0.3': [32, -10, -6], '0.54': [14, -8, -4] },
      },
    },
  },
  'animation.naruto_combat.kabutowari_c3': {
    loop: false,
    animation_length: 0.68,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.3, 0], '0.16': [0, -0.65, -0.9], '0.34': [0, -0.95, -1.6], '0.48': [0, -0.8, -1.3], '0.68': [0, -0.3, 0] },
        rotation: { '0': [6, -12, 0], '0.16': [14, 12, 0], '0.34': [24, -18, 0], '0.48': [20, -10, 0], '0.68': [6, -12, 0] },
      },
      head: {
        rotation: { '0': [-4, 10, 0], '0.16': [-10, -8, 0], '0.34': [-16, 12, 0], '0.48': [-12, 6, 0], '0.68': [-4, 10, 0] },
      },
      rightArm: {
        rotation: { '0': [-28, -12, 16], '0.16': [-68, 22, 8], '0.34': [-64, 24, 6], '0.48': [-62, 22, 8], '0.68': [-28, -12, 16] },
      },
      leftArm: {
        rotation: { '0': [-52, 18, -22], '0.16': [-118, 28, -32], '0.34': [-58, -24, -10], '0.48': [-56, -22, -12], '0.68': [-52, 18, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.16': [0, 0, -0.82], '0.34': [0, 0, -1.48], '0.48': [0, 0, -1.2], '0.68': [0, 0, 0] },
        rotation: { '0': [-14, 8, 4], '0.16': [-26, 8, 5], '0.34': [-36, 10, 6], '0.48': [-30, 8, 5], '0.68': [-14, 8, 4] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.16': [0, 0, -0.82], '0.34': [0, 0, -1.48], '0.48': [0, 0, -1.2], '0.68': [0, 0, 0] },
        rotation: { '0': [14, -8, -4], '0.16': [24, -8, -5], '0.34': [32, -10, -6], '0.48': [26, -8, -5], '0.68': [14, -8, -4] },
      },
    },
  },
  'animation.naruto_combat.kabutowari_c4': {
    loop: false,
    animation_length: 0.62,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.3, 0], '0.11': [0, -0.75, 0.25], '0.24': [0, 1.3, -0.7], '0.4': [0, -0.7, -1.5], '0.62': [0, -0.3, 0] },
        rotation: { '0': [6, -12, 0], '0.11': [14, -22, 0], '0.24': [12, 32, -4], '0.4': [22, -32, 4], '0.62': [6, -12, 0] },
      },
      head: {
        rotation: { '0': [-4, 10, 0], '0.11': [-8, 14, 0], '0.24': [-8, -22, 0], '0.4': [-14, 22, 0], '0.62': [-4, 10, 0] },
      },
      rightArm: {
        rotation: { '0': [-28, -12, 16], '0.11': [-42, -18, 22], '0.24': [-88, 26, 12], '0.4': [-22, 24, 24], '0.62': [-28, -12, 16] },
      },
      leftArm: {
        rotation: { '0': [-52, 18, -22], '0.11': [-36, 22, -24], '0.24': [-32, -16, -24], '0.4': [-92, -28, -14], '0.62': [-52, 18, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.22], '0.24': [0, 1.3, -0.64], '0.4': [0, 0, -1.38], '0.62': [0, 0, 0] },
        rotation: { '0': [-14, 8, 4], '0.11': [-24, 8, 5], '0.24': [-42, 10, 5], '0.4': [-30, 10, 6], '0.62': [-14, 8, 4] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.22], '0.24': [0, 1.3, -0.64], '0.4': [0, 0, -1.38], '0.62': [0, 0, 0] },
        rotation: { '0': [14, -8, -4], '0.11': [22, -8, -5], '0.24': [28, -8, -5], '0.4': [28, -10, -6], '0.62': [14, -8, -4] },
      },
    },
  },
  'animation.naruto_combat.kabutowari_c5': {
    loop: false,
    animation_length: 0.96,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.25, 0], '0.13': [0, -1.05, 0.4], '0.32': [0, 4.3, -0.85], '0.52': [0, -0.9, -1.9], '0.7': [0, -0.85, -1.7], '0.96': [0, 0, 0] },
        rotation: { '0': [6, -12, 0], '0.13': [20, -18, 0], '0.32': [-14, 10, 0], '0.52': [28, -8, 0], '0.7': [24, -6, 0], '0.96': [6, -12, 0] },
      },
      head: {
        rotation: { '0': [-4, 10, 0], '0.13': [-14, 12, 0], '0.32': [10, -8, 0], '0.52': [-20, 6, 0], '0.7': [-16, 4, 0], '0.96': [-4, 10, 0] },
      },
      rightArm: {
        rotation: { '0': [-28, -12, 16], '0.13': [-44, -18, 20], '0.32': [-126, 12, 12], '0.52': [-34, 24, 8], '0.7': [-36, 22, 10], '0.96': [-28, -12, 16] },
      },
      leftArm: {
        rotation: { '0': [-52, 18, -22], '0.13': [-32, 22, -26], '0.32': [-134, -10, -14], '0.52': [-28, -26, -10], '0.7': [-30, -24, -10], '0.96': [-52, 18, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.13': [0, 0, 0.35], '0.32': [0, 4.3, -0.78], '0.52': [0, 0, -1.75], '0.7': [0, 0, -1.55], '0.96': [0, 0, 0] },
        rotation: { '0': [-14, 8, 4], '0.13': [-34, 8, 5], '0.32': [-50, 8, 6], '0.52': [-38, 10, 6], '0.7': [-32, 8, 5], '0.96': [-14, 8, 4] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.13': [0, 0, 0.35], '0.32': [0, 4.3, -0.78], '0.52': [0, 0, -1.75], '0.7': [0, 0, -1.55], '0.96': [0, 0, 0] },
        rotation: { '0': [14, -8, -4], '0.13': [28, -8, -5], '0.32': [34, -8, -6], '0.52': [32, -10, -6], '0.7': [28, -8, -5], '0.96': [14, -8, -4] },
      },
    },
  },
  // Overhead leap finishers
  'animation.naruto_combat.kubikiribocho_c3': makeOverheadLeapSlam(0.96, 4.5, -10, true),
  'animation.naruto_combat.samehada_c4': makeOverheadLeapSlam(0.88, 4.2, 6, true),
  'animation.naruto_combat.shibuki_c4': makeOverheadLeapSlam(0.88, 4.2, -8, true),
  'animation.naruto_combat.bone_sword_c4': makeOverheadLeapSlam(0.76, 3.8, 8, true),
  'animation.naruto_combat.hiramekarei_c4': makeOverheadLeapSlam(0.74, 3.4, 0, true),
  'animation.naruto_combat.kiba_blade_c6': makeOverheadLeapSlam(0.68, 3.4, 0, true),
  'animation.naruto_combat.hidan_scythe_c4': makeOverheadLeapSlam(0.78, 3.6, -12, true),
  // Mid-air rising leaps & signature finishers with genuine pre-crouch!
  'animation.naruto_combat.kiba_blade_c5': {
    loop: false,
    animation_length: 0.62,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.26, 0], '0.09': [0, -0.92, 0.3], '0.22': [0, 1.9, -0.65], '0.4': [0, -0.55, -1.6], '0.62': [0, -0.26, 0] },
        rotation: { '0': [8, 0, 0], '0.09': [16, -24, 0], '0.22': [12, -36, -4], '0.4': [20, 44, 4], '0.62': [8, 0, 0] },
      },
      head: {
        rotation: { '0': [-6, 0, 0], '0.09': [-10, 16, 0], '0.22': [-8, 24, 0], '0.4': [-14, -30, 0], '0.62': [-6, 0, 0] },
      },
      rightArm: {
        rotation: { '0': [-36, -14, 22], '0.09': [-48, -18, 24], '0.22': [-82, -34, 42], '0.4': [-58, 28, 12], '0.62': [-36, -14, 22] },
      },
      leftArm: {
        rotation: { '0': [-34, 14, -22], '0.09': [-46, 18, -24], '0.22': [-82, 34, -42], '0.4': [-58, -28, -12], '0.62': [-34, 14, -22] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.09': [0, 0, 0.25], '0.22': [0, 1.9, -0.6], '0.4': [0, 0, -1.48], '0.62': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.09': [-28, 8, 4], '0.22': [-46, 10, 6], '0.4': [-30, 10, 6], '0.62': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.09': [0, 0, 0.25], '0.22': [0, 1.9, -0.6], '0.4': [0, 0, -1.48], '0.62': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.09': [24, -8, -4], '0.22': [30, -8, -6], '0.4': [28, -10, -6], '0.62': [12, -6, -3] },
      },
    },
  },
  'animation.naruto_combat.kunai_hiraishin_c5': {
    loop: false,
    animation_length: 0.68,
    override_previous_animation: true,
    bones: {
      waist: {
        position: { '0': [0, -0.24, 0], '0.11': [0, -0.88, 0.3], '0.28': [0, 2.8, -1.1], '0.48': [0, -0.7, -2.0], '0.68': [0, -0.24, 0] },
        rotation: { '0': [7, -10, 0], '0.11': [20, -28, 0], '0.28': [12, 46, -4], '0.48': [24, -24, 2], '0.68': [7, -10, 0] },
      },
      head: {
        rotation: { '0': [-5, 8, 0], '0.11': [-14, 18, 0], '0.28': [-8, -28, 0], '0.48': [-16, 16, 0], '0.68': [-5, 8, 0] },
      },
      rightArm: {
        rotation: { '0': [-38, -14, 18], '0.11': [16, -24, 22], '0.28': [-92, 24, 12], '0.48': [-54, 28, 10], '0.68': [-38, -14, 18] },
      },
      leftArm: {
        rotation: { '0': [-36, 14, -18], '0.11': [-54, 24, -24], '0.28': [-88, -26, -14], '0.48': [-48, -24, -14], '0.68': [-36, 14, -18] },
      },
      rightLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.25], '0.28': [0, 2.8, -1.02], '0.48': [0, 0, -1.84], '0.68': [0, 0, 0] },
        rotation: { '0': [-12, 6, 3], '0.11': [-32, 8, 5], '0.28': [-48, 10, 6], '0.48': [-34, 10, 6], '0.68': [-12, 6, 3] },
      },
      leftLeg: {
        position: { '0': [0, 0, 0], '0.11': [0, 0, 0.25], '0.28': [0, 2.8, -1.02], '0.48': [0, 0, -1.84], '0.68': [0, 0, 0] },
        rotation: { '0': [12, -6, -3], '0.11': [26, -8, -5], '0.28': [32, -8, -6], '0.48': [30, -10, -6], '0.68': [12, -6, -3] },
      },
    },
  },
};

// Build/replace ALL 14 _idle, _walk, _sprint clips cleanly
for (const [w, profile] of Object.entries(WEAPON_GUARD_PROFILES)) {
  combat.animations[`animation.naruto_combat.${w}_idle`] = makeIdleFromProfile(profile);
  combat.animations[`animation.naruto_combat.${w}_walk`] = makeWalkFromProfile(profile);
  combat.animations[`animation.naruto_combat.${w}_sprint`] = makeSprintFromProfile(profile);
}

for (const [id, anim] of Object.entries(customOverrides)) {
  combat.animations[id] = anim;
}

// Helper: convert a combo clip whose t=0..tWind duplicated windup and/or lacked pre-crouch before leap
let unfrozenClips = 0;
let fixedAerialLeaps = 0;
let syncedLegsCount = 0;

for (const [id, anim] of Object.entries(combat.animations)) {
  const m = id.match(/^animation\.naruto_combat\.(.+?)_(idle|walk|sprint|c\d+)$/);
  if (!m) continue;
  const [, weaponKey, step] = m;
  const profile = WEAPON_GUARD_PROFILES[weaponKey];
  const isCustom =
    step === 'idle' ||
    step === 'walk' ||
    step === 'sprint' ||
    Object.prototype.hasOwnProperty.call(customOverrides, id);

  anim.override_previous_animation = true;
  const bones = anim.bones || {};

  // Unfreeze & rebuild timing on generated combo clips (non-custom _cN)
  if (!isCustom && step.startsWith('c')) {
    const len = typeof anim.animation_length === 'number' ? anim.animation_length : 0.48;
    const wPos = bones.waist?.position;
    const wPosEntries = wPos && !Array.isArray(wPos)
      ? Object.entries(wPos).map(([k, v]) => [parseFloat(k), extractVec(v)]).sort((a, b) => a[0] - b[0])
      : [];
    const maxY = wPosEntries.reduce((acc, [, v]) => Math.max(acc, v[1]), 0);
    const minY = wPosEntries.reduce((acc, [, v]) => Math.min(acc, v[1]), 0);

    // 1) If aerial leap (maxY >= 1.5) lacked a pre-crouch, rebuild keyframe rhythm with true crouch -> apex -> slam
    if (maxY >= 1.5 && minY > -0.25) {
      const peakIdx = wPosEntries.reduce((best, cur, idx) => (cur[1] > wPosEntries[best][1] ? idx : best), 0);
      const tPeakOrig = wPosEntries[peakIdx][0];
      const tStrikeOrig = wPosEntries[Math.min(wPosEntries.length - 1, peakIdx + 1)][0];

      const newLen = +Math.max(len, 0.56).toFixed(2);
      const tCrouch = +(newLen * 0.14).toFixed(3);
      const tApex = +(newLen * 0.34).toFixed(3);
      const tSlam = +(newLen * 0.58).toFixed(3);
      const tHold = +(newLen * 0.74).toFixed(3);
      const tEnd = newLen;
      anim.animation_length = newLen;

      const apexWaistPos = wPosEntries[peakIdx][1];
      const slamWaistPos = wPosEntries[Math.min(wPosEntries.length - 1, peakIdx + 1)][1];

      const guardWaistRot = profile?.waistRot ?? [7, -12, 0];
      const guardHeadRot = profile?.headRot ?? [-5, 10, 0];
      const guardRArm = profile?.rArm ?? [-32, -14, 18];
      const guardLArm = profile?.lArm ?? [-24, 16, -16];

      const wApexRot = clampVecWaist(evalKeyMapAt(bones.waist?.rotation, tPeakOrig));
      const wSlamRot = clampVecWaist(evalKeyMapAt(bones.waist?.rotation, tStrikeOrig));
      const hApexRot = clampVecHead(evalKeyMapAt(bones.head?.rotation, tPeakOrig));
      const hSlamRot = clampVecHead(evalKeyMapAt(bones.head?.rotation, tStrikeOrig));
      const rApex = clampVecArm(evalKeyMapAt(bones.rightArm?.rotation, tPeakOrig), true);
      const rSlam = clampVecArm(evalKeyMapAt(bones.rightArm?.rotation, tStrikeOrig), true);
      const lApex = clampVecArm(evalKeyMapAt(bones.leftArm?.rotation, tPeakOrig), false);
      const lSlam = clampVecArm(evalKeyMapAt(bones.leftArm?.rotation, tStrikeOrig), false);

      // Ensure rightArm actually swings cleanly from apex to slam (>= 20° total delta)
      const rSpan = Math.abs(rApex[0] - rSlam[0]) + Math.abs(rApex[1] - rSlam[1]);
      if (rSpan < 20) {
        rApex[0] = clamp(rApex[0] - 42, -130, 80);
        rSlam[0] = clamp(rSlam[0] + 28, -110, 60);
      }

      const crouchY = -0.92;
      const slamY = clamp(Math.min(-0.55, slamWaistPos[1]), -1.05, -0.45);
      const apexY = clamp(apexWaistPos[1], 2.0, 3.8);

      bones.waist = {
        position: {
          '0': [0, profile?.waistY ?? -0.24, 0],
          [String(tCrouch)]: [0, crouchY, 0.35],
          [String(tApex)]: [0, apexY, round2(apexWaistPos[2])],
          [String(tSlam)]: [0, slamY, round2(clamp(slamWaistPos[2], -2.1, -0.6))],
          [String(tHold)]: [0, round2(slamY * 0.65), round2(clamp(slamWaistPos[2] * 0.78, -1.8, -0.4))],
          [String(tEnd)]: [0, profile?.waistY ?? -0.24, 0],
        },
        rotation: {
          '0': [...guardWaistRot],
          [String(tCrouch)]: [18, round2(guardWaistRot[1] - 8), 0],
          [String(tApex)]: wApexRot,
          [String(tSlam)]: wSlamRot,
          [String(tHold)]: [round2(wSlamRot[0] * 0.8), round2(wSlamRot[1] * 0.7), wSlamRot[2]],
          [String(tEnd)]: [...guardWaistRot],
        },
      };
      bones.head = {
        rotation: {
          '0': [...guardHeadRot],
          [String(tCrouch)]: [-12, 6, 0],
          [String(tApex)]: hApexRot,
          [String(tSlam)]: hSlamRot,
          [String(tHold)]: [round2(hSlamRot[0] * 0.75), round2(hSlamRot[1] * 0.7), hSlamRot[2]],
          [String(tEnd)]: [...guardHeadRot],
        },
      };
      bones.rightArm = {
        rotation: {
          '0': [...guardRArm],
          [String(tCrouch)]: [round2(clamp(guardRArm[0] - 18, -125, 60)), round2(guardRArm[1] - 6), round2(clamp(guardRArm[2] + 4, -14, 48))],
          [String(tApex)]: rApex,
          [String(tSlam)]: rSlam,
          [String(tHold)]: [round2(clamp(rSlam[0] + 6, -125, 80)), rSlam[1], rSlam[2]],
          [String(tEnd)]: [...guardRArm],
        },
      };
      bones.leftArm = {
        rotation: {
          '0': [...guardLArm],
          [String(tCrouch)]: [round2(clamp(guardLArm[0] - 12, -125, 60)), round2(guardLArm[1] + 4), round2(clamp(guardLArm[2] - 4, -48, 14))],
          [String(tApex)]: lApex,
          [String(tSlam)]: lSlam,
          [String(tHold)]: [round2(clamp(lSlam[0] + 4, -125, 80)), lSlam[1], lSlam[2]],
          [String(tEnd)]: [...guardLArm],
        },
      };
      bones.rightLeg = {
        rotation: {
          '0': [-12, 6, 3],
          [String(tCrouch)]: [-32, 8, 5],
          [String(tApex)]: [-48, 8, 5],
          [String(tSlam)]: [-36, 10, 6],
          [String(tHold)]: [-28, 8, 5],
          [String(tEnd)]: [-12, 6, 3],
        },
      };
      bones.leftLeg = {
        rotation: {
          '0': [12, -6, -3],
          [String(tCrouch)]: [28, -8, -5],
          [String(tApex)]: [34, -6, -5],
          [String(tSlam)]: [32, -10, -6],
          [String(tHold)]: [24, -8, -5],
          [String(tEnd)]: [12, -6, -3],
        },
      };
      fixedAerialLeaps++;
    } else {
      // 2) For grounded combo clips with duplicated t0 == t1 windups:
      //    replace t=0 with the weapon's neutral guard so the clip winds up cleanly into t1!
      const wr = bones.waist?.rotation;
      const rr = bones.rightArm?.rotation;
      let fixed = false;
      if (wr && !Array.isArray(wr) && profile) {
        const wKeys = Object.keys(wr).sort((a, b) => parseFloat(a) - parseFloat(b));
        if (wKeys.length >= 3 && JSON.stringify(extractVec(wr[wKeys[0]])) === JSON.stringify(extractVec(wr[wKeys[1]]))) {
          wr[wKeys[0]] = [...profile.waistRot];
          if (bones.waist?.position && !Array.isArray(bones.waist.position)) {
            const pKeys = Object.keys(bones.waist.position).sort((a, b) => parseFloat(a) - parseFloat(b));
            if (pKeys.length >= 1) bones.waist.position[pKeys[0]] = [0, profile.waistY, 0];
            bones.waist.position[pKeys[pKeys.length - 1]] = [0, profile.waistY, 0];
          }
          if (bones.head?.rotation && !Array.isArray(bones.head.rotation)) {
            const hKeys = Object.keys(bones.head.rotation).sort((a, b) => parseFloat(a) - parseFloat(b));
            if (hKeys.length >= 2) bones.head.rotation[hKeys[0]] = [...profile.headRot];
          }
          fixed = true;
        }
      }
      if (rr && !Array.isArray(rr) && profile) {
        const rKeys = Object.keys(rr).sort((a, b) => parseFloat(a) - parseFloat(b));
        if (rKeys.length >= 3 && JSON.stringify(extractVec(rr[rKeys[0]])) === JSON.stringify(extractVec(rr[rKeys[1]]))) {
          rr[rKeys[0]] = [...profile.rArm];
          if (bones.leftArm?.rotation && !Array.isArray(bones.leftArm.rotation)) {
            const lKeys = Object.keys(bones.leftArm.rotation).sort((a, b) => parseFloat(a) - parseFloat(b));
            if (lKeys.length >= 2) bones.leftArm.rotation[lKeys[0]] = [...profile.lArm];
          }
          fixed = true;
        }
        // Subtle follow-through momentum on strike hold so tStrike -> tFollow never dead-freezes
        if (rKeys.length >= 4 && JSON.stringify(extractVec(rr[rKeys[2]])) === JSON.stringify(extractVec(rr[rKeys[3]]))) {
          const v = extractVec(rr[rKeys[2]]);
          rr[rKeys[3]] = [round2(clamp(v[0] + 5, -130, 90)), round2(clamp(v[1] + 4, -85, 85)), v[2]];
        }
      }
      if (fixed) unfrozenClips++;
    }
  }

  // Clamp all angles cleanly across combat animations
  for (const [bName, bData] of Object.entries(bones)) {
    const rot = bData.rotation;
    if (rot && typeof rot === 'object' && !Array.isArray(rot)) {
      for (const [tKey, val] of Object.entries(rot)) {
        const vec = extractVec(val);
        if (bName === 'waist') {
          rot[tKey] = clampVecWaist(vec);
        } else if (bName === 'head') {
          rot[tKey] = clampVecHead(vec);
        } else if (bName === 'rightArm' || bName === 'leftArm') {
          rot[tKey] = clampVecArm(vec, bName === 'rightArm');
        }
      }
      bData.rotation = sortKeyMap(rot);
    }
    if (bData.position && typeof bData.position === 'object' && !Array.isArray(bData.position)) {
      bData.position = sortKeyMap(bData.position);
    }
  }

  // Synchronize waist.position with rightLeg.position & leftLeg.position on ALL keyed combat clips
  const waistPos = bones.waist?.position;
  if (waistPos && typeof waistPos === 'object' && !Array.isArray(waistPos)) {
    const legPosMap = {};
    for (const [tKey, rawVal] of Object.entries(waistPos)) {
      const vec = extractVec(rawVal);
      if (!isCustom) {
        vec[1] = clamp(vec[1], -1.1, 4.0);
        vec[2] = clamp(vec[2], -2.15, 0.8);
        waistPos[tKey] = roundVec(vec);
      }
      const legX = round2(vec[0]);
      const legY = vec[1] > 0.2 ? round2(vec[1]) : 0;
      const legZ = round2(vec[2] * 0.92);
      legPosMap[tKey] = [legX, legY, legZ];
    }

    if (Object.keys(legPosMap).length > 0 && !isCustom) {
      if (!bones.rightLeg) bones.rightLeg = {};
      if (!bones.leftLeg) bones.leftLeg = {};
      bones.rightLeg.position = sortKeyMap(JSON.parse(JSON.stringify(legPosMap)));
      bones.leftLeg.position = sortKeyMap(JSON.parse(JSON.stringify(legPosMap)));
      syncedLegsCount++;
    }
  }
}

function clampVecWaist(vec) {
  return [round2(clamp(vec[0], -22, 30)), round2(clamp(vec[1], -58, 58)), round2(clamp(vec[2], -18, 18))];
}
function clampVecHead(vec) {
  return [round2(clamp(vec[0], -28, 28)), round2(clamp(vec[1], -42, 42)), round2(clamp(vec[2], -18, 18))];
}
function clampVecArm(vec, isRight) {
  return [
    round2(clamp(vec[0], -134, 95)),
    round2(clamp(vec[1], -85, 85)),
    round2(isRight ? clamp(vec[2], -20, 48) : clamp(vec[2], -48, 20)),
  ];
}

// Sort combat keys cleanly by weapon order
const sortedCombat = {};
for (const w of Object.keys(WEAPON_GUARD_PROFILES)) {
  const prefix = `animation.naruto_combat.${w}_`;
  const order = ['idle', 'walk', 'sprint', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
  for (const s of order) {
    if (combat.animations[prefix + s]) {
      sortedCombat[prefix + s] = combat.animations[prefix + s];
    }
  }
}
combat.animations = sortedCombat;

fs.writeFileSync(combatPath, JSON.stringify(combat, null, 2) + '\n', 'utf8');

// ---------------------------------------------------------------------------
// 5. Full Biomechanical + State Audit across ALL 5 animation files
// ---------------------------------------------------------------------------
const issues = [];

const checkClipList = (fileLabel, animsMap, { requireOverride = false } = {}) => {
  for (const [id, anim] of Object.entries(animsMap)) {
    const b = anim.bones || {};
    if (requireOverride && !anim.override_previous_animation && !id.includes('first_person')) {
      issues.push(`${fileLabel}:${id} missing override_previous_animation`);
    }

    // Check anim_time without animation_length
    const serialized = JSON.stringify(b);
    if (serialized.includes('anim_time') && typeof anim.animation_length !== 'number') {
      issues.push(`${fileLabel}:${id} uses q.anim_time without animation_length`);
    }

    // Check torso/leg position sync
    const wPos = b.waist?.position;
    const rlPos = b.rightLeg?.position;
    if (wPos && typeof wPos === 'object' && !Array.isArray(wPos)) {
      const entries = Object.entries(wPos)
        .map(([k, v]) => [parseFloat(k), extractVec(v)])
        .sort((a, b2) => a[0] - b2[0]);
      const ys = entries.map((e) => e[1][1]);
      const maxY = Math.max(0, ...ys);
      const minY = Math.min(0, ...ys);
      if (maxY >= 1.5 && minY > -0.25) {
        issues.push(`${fileLabel}:${id} aerial leap maxY=${maxY} without crouch preload minY=${minY}`);
      }
      if (id.endsWith('_idle') && minY <= -0.8) {
        issues.push(`${fileLabel}:${id} deep idle crouch minY=${minY}`);
      }
      if (id.endsWith('_sprint') && minY >= 0) {
        issues.push(`${fileLabel}:${id} floating sprint minY=${minY}`);
      }
      for (const [t, vec] of entries) {
        const lVec = rlPos ? evalKeyMapAt(rlPos, t) : [0, 0, 0];
        if (vec[1] > 0.3 && Math.abs(vec[1] - lVec[1]) > 0.2) {
          issues.push(`${fileLabel}:${id}@${t} waist floats y=${vec[1]} vs leg y=${lVec[1]}`);
        }
        if (Math.abs(vec[2] - lVec[2]) > 0.45) {
          issues.push(`${fileLabel}:${id}@${t} waist lunge z=${vec[2]} detached from leg z=${lVec[2]}`);
        }
      }
    }

    // Check frozen initial windups in combat combos
    if (fileLabel === 'combat' && /_c\d+$/.test(id)) {
      const rRot = b.rightArm?.rotation;
      const wRot = b.waist?.rotation;
      if (rRot && !Array.isArray(rRot)) {
        const rk = Object.keys(rRot).sort((a, b2) => parseFloat(a) - parseFloat(b2));
        if (rk.length >= 2 && JSON.stringify(extractVec(rRot[rk[0]])) === JSON.stringify(extractVec(rRot[rk[1]]))) {
          issues.push(`${fileLabel}:${id} FREEZE_rArmRot between ${rk[0]} and ${rk[1]}`);
        }
      }
      if (wRot && !Array.isArray(wRot)) {
        const wk = Object.keys(wRot).sort((a, b2) => parseFloat(a) - parseFloat(b2));
        if (wk.length >= 2 && JSON.stringify(extractVec(wRot[wk[0]])) === JSON.stringify(extractVec(wRot[wk[1]]))) {
          issues.push(`${fileLabel}:${id} FREEZE_waistRot between ${wk[0]} and ${wk[1]}`);
        }
      }
    }

    // Check extreme angles
    const wRot = b.waist?.rotation;
    if (wRot && typeof wRot === 'object' && !Array.isArray(wRot) && !id.endsWith('.swim') && !id.endsWith('.glide')) {
      for (const [tKey, val] of Object.entries(wRot)) {
        const vec = extractVec(val);
        if (vec[0] > 34 || vec[0] < -26) issues.push(`${fileLabel}:${id}@${tKey} extreme waist rx=${vec[0]}`);
        if (Math.abs(vec[1]) > 64) issues.push(`${fileLabel}:${id}@${tKey} extreme waist ry=${vec[1]}`);
      }
    }
  }
};

checkClipList('player', playerAnims.animations, { requireOverride: true });
checkClipList('combat', combat.animations, { requireOverride: true });
checkClipList('weapons', weaponsDoc.animations);
checkClipList('items', itemsDoc.animations);
checkClipList('armor', armorAnims.animations);

console.log(
  `Animations rebuilt: ${Object.keys(playerAnims.animations).length} player + ` +
  `${Object.keys(armorAnims.animations).length} armor + ` +
  `${Object.keys(weaponsDoc.animations).length} weapons + ` +
  `${Object.keys(itemsDoc.animations).length} items + ` +
  `${Object.keys(combat.animations).length} combat ` +
  `(unfrozen=${unfrozenClips}, aerialLeapsFixed=${fixedAerialLeaps}, syncedLegs=${syncedLegsCount})`
);

if (issues.length > 0) {
  console.error('Audit failed:\n' + issues.join('\n'));
  process.exit(1);
}
console.log('Full animation audit: 0 defects across all 5 animation files!');
