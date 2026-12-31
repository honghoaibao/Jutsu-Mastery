import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applyCompiledBoneTransform,
  compileAnimationBones,
  type BoneTransform,
  type MolangContext,
} from './assetUtils';

const ROOT = process.cwd();
const NPC_ANIM_PATH = path.join(ROOT, 'addon', 'Naruto_RP', 'animations', 'naruto_npcs.animation.json');
const NPC_CTRL_PATH = path.join(
  ROOT,
  'addon',
  'Naruto_RP',
  'animation_controllers',
  'naruto_npcs.animation_controllers.json'
);
const ENTITY_DIR = path.join(ROOT, 'addon', 'Naruto_RP', 'entity');

const REQUIRED_BONES = ['waist', 'head', 'rightArm', 'leftArm', 'rightLeg', 'leftLeg'] as const;

const NPC_SPECS = [
  {
    entityFile: 'npc_hokage.entity.json',
    controllerId: 'controller.animation.naruto_npc_hokage.idle',
    idle1: 'animation.naruto_npc_hokage.idle_command',
    idle2: 'animation.naruto_npc_hokage.idle_nod_check',
  },
  {
    entityFile: 'npc_merchant.entity.json',
    controllerId: 'controller.animation.naruto_npc_merchant.idle',
    idle1: 'animation.naruto_npc_merchant.idle_ready',
    idle2: 'animation.naruto_npc_merchant.idle_wave',
  },
  {
    entityFile: 'npc_ramen.entity.json',
    controllerId: 'controller.animation.naruto_npc_ramen.idle',
    idle1: 'animation.naruto_npc_ramen.idle_warm',
    idle2: 'animation.naruto_npc_ramen.idle_serve_bow',
  },
  {
    entityFile: 'npc_sensei.entity.json',
    controllerId: 'controller.animation.naruto_npc_sensei.idle',
    idle1: 'animation.naruto_npc_sensei.idle_relaxed',
    idle2: 'animation.naruto_npc_sensei.idle_headband_check',
  },
  {
    entityFile: 'exam_proctor.entity.json',
    controllerId: 'controller.animation.naruto_exam_proctor.idle',
    idle1: 'animation.naruto_npc_proctor.idle_stern',
    idle2: 'animation.naruto_npc_proctor.idle_scan',
  },
  {
    entityFile: 'npc_medic.entity.json',
    controllerId: 'controller.animation.naruto_npc_medic.idle',
    idle1: 'animation.naruto_npc_medic.idle_poised',
    idle2: 'animation.naruto_npc_medic.idle_heal_focus',
  },
] as const;

function sampleAll(
  bonesJson: Record<string, unknown>,
  t: number
): Record<string, BoneTransform> {
  const compiled = compileAnimationBones(bonesJson);
  assert.ok(compiled, 'Compiled animation bones should not be null');
  const ctx: MolangContext = { animTime: t, lifeTime: t + 1.5, distanceMoved: 0, groundSpeed: 0 };
  const result: Record<string, BoneTransform> = {};
  for (const name of REQUIRED_BONES) {
    const b = compiled.get(name);
    assert.ok(b, `Missing required bone "${name}"`);
    const out: BoneTransform = {
      rotation: { x: 0, y: 0, z: 0 },
      position: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
    };
    applyCompiledBoneTransform(b, t, ctx, out);
    result[name] = out;
  }
  return result;
}

function maxDelta(a: BoneTransform, b: BoneTransform): number {
  return Math.max(
    Math.abs(a.position.x - b.position.x),
    Math.abs(a.position.y - b.position.y),
    Math.abs(a.position.z - b.position.z),
    Math.abs(a.rotation.x - b.rotation.x),
    Math.abs(a.rotation.y - b.rotation.y),
    Math.abs(a.rotation.z - b.rotation.z)
  );
}

test('all 6 Konoha NPCs have 2 valid idle clips in naruto_npcs.animation.json', () => {
  const doc = JSON.parse(fs.readFileSync(NPC_ANIM_PATH, 'utf8'));
  assert.equal(doc.format_version, '1.8.0');
  assert.equal(Object.keys(doc.animations).length, 12);

  for (const spec of NPC_SPECS) {
    const clip1 = doc.animations[spec.idle1];
    const clip2 = doc.animations[spec.idle2];
    assert.ok(clip1, `Missing ${spec.idle1}`);
    assert.ok(clip2, `Missing ${spec.idle2}`);
    assert.equal(clip1.loop, true, `${spec.idle1} should loop continuously`);
    assert.equal(clip2.loop, false, `${spec.idle2} should play once before returning`);

    for (const [id, clip] of [
      [spec.idle1, clip1],
      [spec.idle2, clip2],
    ] as const) {
      assert.equal(clip.override_previous_animation, true, `${id} must override previous animation`);
      assert.ok(clip.animation_length >= 2.0 && clip.animation_length <= 5.0, `${id} length out of idle range`);
      for (const bone of REQUIRED_BONES) {
        assert.ok(clip.bones[bone], `${id} missing bone ${bone}`);
      }
    }
  }
});

test('all 12 NPC idle clips stay grounded, finite, bounded, and loop/handoff seamlessly', () => {
  const doc = JSON.parse(fs.readFileSync(NPC_ANIM_PATH, 'utf8'));

  for (const spec of NPC_SPECS) {
    const clip1 = doc.animations[spec.idle1];
    const clip2 = doc.animations[spec.idle2];

    const c1Start = sampleAll(clip1.bones, 0);
    const c1End = sampleAll(clip1.bones, clip1.animation_length);
    const c2Start = sampleAll(clip2.bones, 0);
    const c2End = sampleAll(clip2.bones, clip2.animation_length);

    for (const bone of REQUIRED_BONES) {
      assert.ok(maxDelta(c1Start[bone], c1End[bone]) < 0.01, `Loop seam in ${spec.idle1} on ${bone}`);
      assert.ok(maxDelta(c1Start[bone], c2Start[bone]) < 0.01, `Handoff mismatch ${spec.idle1}->${spec.idle2} on ${bone}`);
      assert.ok(maxDelta(c2Start[bone], c2End[bone]) < 0.01, `Return seam in ${spec.idle2} on ${bone}`);
    }

    for (const [id, clip] of [
      [spec.idle1, clip1],
      [spec.idle2, clip2],
    ] as const) {
      for (let i = 0; i <= 20; i++) {
        const t = (clip.animation_length * i) / 20;
        const pose = sampleAll(clip.bones, t);
        assert.ok(
          pose.waist.position.y >= -0.4 && pose.waist.position.y <= 0.15,
          `${id} waist drifted at t=${t}: ${pose.waist.position.y}`
        );
        for (const bone of REQUIRED_BONES) {
          for (const v of [
            pose[bone].position.x,
            pose[bone].position.y,
            pose[bone].position.z,
            pose[bone].rotation.x,
            pose[bone].rotation.y,
            pose[bone].rotation.z,
          ]) {
            assert.ok(Number.isFinite(v), `${id} non-finite transform on ${bone} at t=${t}`);
          }
          assert.ok(Math.abs(pose[bone].rotation.x) <= 135, `${id} extreme rx on ${bone} at t=${t}`);
          assert.ok(Math.abs(pose[bone].rotation.y) <= 135, `${id} extreme ry on ${bone} at t=${t}`);
          assert.ok(Math.abs(pose[bone].rotation.z) <= 135, `${id} extreme rz on ${bone} at t=${t}`);
        }
      }
    }
  }
});

test('all 6 NPC animation controllers and RP entity files are wired consistently', () => {
  const animDoc = JSON.parse(fs.readFileSync(NPC_ANIM_PATH, 'utf8'));
  const ctrlDoc = JSON.parse(fs.readFileSync(NPC_CTRL_PATH, 'utf8'));
  assert.equal(ctrlDoc.format_version, '1.10.0');

  for (const spec of NPC_SPECS) {
    const ctrl = ctrlDoc.animation_controllers[spec.controllerId];
    assert.ok(ctrl, `Missing controller ${spec.controllerId}`);
    assert.equal(ctrl.initial_state, 'idle_1');
    assert.ok(ctrl.states.idle_1 && ctrl.states.idle_2);

    const entityDoc = JSON.parse(fs.readFileSync(path.join(ENTITY_DIR, spec.entityFile), 'utf8'));
    const desc = entityDoc['minecraft:client_entity'].description;
    const aliases = desc.animations;
    const animRefs = Object.values(aliases);

    assert.ok(animRefs.includes(spec.idle1), `${spec.entityFile} missing ${spec.idle1}`);
    assert.ok(animRefs.includes(spec.idle2), `${spec.entityFile} missing ${spec.idle2}`);
    assert.ok(animRefs.includes(spec.controllerId), `${spec.entityFile} missing ${spec.controllerId}`);

    for (const ref of animRefs) {
      if (typeof ref === 'string' && ref.startsWith('animation.naruto_npc_')) {
        assert.ok(animDoc.animations[ref], `${spec.entityFile} references missing clip ${ref}`);
      }
    }

    const idle1Alias = ctrl.states.idle_1.animations[0];
    const idle2Alias = ctrl.states.idle_2.animations[0];
    assert.equal(aliases[idle1Alias], spec.idle1, `${spec.controllerId} idle_1 alias mismatch`);
    assert.equal(aliases[idle2Alias], spec.idle2, `${spec.controllerId} idle_2 alias mismatch`);

    const animateList = desc.scripts.animate;
    assert.ok(animateList.includes('idle_ctrl'), `${spec.entityFile} scripts.animate missing idle_ctrl`);
    assert.ok(animateList.includes('look_at_target'), `${spec.entityFile} scripts.animate missing look_at_target`);
    assert.ok(
      animateList.indexOf('idle_ctrl') < animateList.indexOf('look_at_target'),
      `${spec.entityFile} should apply idle_ctrl before look_at_target`
    );
  }
});
