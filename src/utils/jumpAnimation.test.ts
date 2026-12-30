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
const PLAYER_ANIM_PATH = path.join(ROOT, 'addon', 'Naruto_RP', 'animations', 'naruto_player.animation.json');
const PLAYER_CTRL_PATH = path.join(
  ROOT,
  'addon',
  'Naruto_RP',
  'animation_controllers',
  'naruto_player.animation_controllers.json'
);

const REQUIRED_BONES = ['waist', 'head', 'rightArm', 'leftArm', 'rightLeg', 'leftLeg'] as const;

function sampleAll(
  bonesJson: Record<string, unknown>,
  t: number
): Record<string, BoneTransform> {
  const compiled = compileAnimationBones(bonesJson);
  assert.ok(compiled, 'Compiled animation bones should not be null');
  const ctx: MolangContext = { animTime: t, lifeTime: t + 1.5, distanceMoved: t * 3.8, groundSpeed: 1 };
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

test('jump, fall, and land clips exist with valid Bedrock structure and required bones', () => {
  const doc = JSON.parse(fs.readFileSync(PLAYER_ANIM_PATH, 'utf8'));
  assert.equal(doc.format_version, '1.8.0');

  const jump = doc.animations['animation.naruto_player.jump'];
  const fall = doc.animations['animation.naruto_player.fall'];
  const land = doc.animations['animation.naruto_player.land'];

  assert.ok(jump && fall && land);
  assert.equal(jump.loop, 'hold_on_last_frame');
  assert.equal(fall.loop, true);
  assert.equal(land.loop, false);

  for (const [label, clip] of [
    ['jump', jump],
    ['fall', fall],
    ['land', land],
  ] as const) {
    assert.equal(clip.override_previous_animation, true, `${label} should override previous animation`);
    assert.ok(clip.animation_length > 0 && clip.animation_length <= 1.0, `${label} length should be crisp`);
    for (const bone of REQUIRED_BONES) {
      assert.ok(clip.bones[bone], `${label} missing bone ${bone}`);
    }
  }
});

test('jump arc lifts upward, tucks knees with no hip detachment, and finishes smoothly without extreme angles', () => {
  const doc = JSON.parse(fs.readFileSync(PLAYER_ANIM_PATH, 'utf8'));
  const jump = doc.animations['animation.naruto_player.jump'];

  const start = sampleAll(jump.bones, 0);
  const launch = sampleAll(jump.bones, 0.07);
  const tuck = sampleAll(jump.bones, 0.18);
  const apex = sampleAll(jump.bones, jump.animation_length);

  // Takeoff starts crouched slightly below neutral, then rockets above ground
  assert.ok(start.waist.position.y < 0, 'Takeoff should anticipate downward');
  assert.ok(launch.waist.position.y > 0.4, 'Launch should drive upward');
  assert.ok(tuck.waist.position.y > launch.waist.position.y, 'Peak tuck should reach highest lift');

  // Verify no hip disconnect gap across 25 samples of jump
  for (let i = 0; i <= 24; i++) {
    const t = (jump.animation_length * i) / 24;
    const pose = sampleAll(jump.bones, t);
    for (const bone of REQUIRED_BONES) {
      for (const v of [
        pose[bone].position.x,
        pose[bone].position.y,
        pose[bone].position.z,
        pose[bone].rotation.x,
        pose[bone].rotation.y,
        pose[bone].rotation.z,
      ]) {
        assert.ok(Number.isFinite(v), `Non-finite transform on ${bone} at t=${t}`);
      }
      assert.ok(Math.abs(pose[bone].rotation.x) <= 120, `Extreme rx on ${bone} at t=${t}`);
    }
    assert.ok(
      pose.rightLeg.position.y >= pose.waist.position.y - 0.1,
      `Right leg detached from torso at t=${t}: leg=${pose.rightLeg.position.y} waist=${pose.waist.position.y}`
    );
    assert.ok(
      pose.leftLeg.position.y >= pose.waist.position.y - 0.1,
      `Left leg detached from torso at t=${t}: leg=${pose.leftLeg.position.y} waist=${pose.waist.position.y}`
    );
  }

  // Arms whip upward during launch then flare aerodynamically by apex
  assert.ok(launch.rightArm.rotation.x < -50, 'Right arm should thrust upward on launch');
  assert.ok(launch.leftArm.rotation.x < -50, 'Left arm should thrust upward on launch');
  assert.ok(apex.rightArm.rotation.z > 40, 'Right arm should flare outward for apex balance');
  assert.ok(apex.leftArm.rotation.z < -40, 'Left arm should flare outward for apex balance');
});

test('jump -> fall -> land poses hand off seamlessly and fall loops cleanly', () => {
  const doc = JSON.parse(fs.readFileSync(PLAYER_ANIM_PATH, 'utf8'));
  const jump = doc.animations['animation.naruto_player.jump'];
  const fall = doc.animations['animation.naruto_player.fall'];
  const land = doc.animations['animation.naruto_player.land'];

  const jumpEnd = sampleAll(jump.bones, jump.animation_length);
  const fallStart = sampleAll(fall.bones, 0);
  const fallEnd = sampleAll(fall.bones, fall.animation_length);
  const landStart = sampleAll(land.bones, 0);
  const landImpact = sampleAll(land.bones, 0.09);
  const landEnd = sampleAll(land.bones, land.animation_length);

  for (const bone of REQUIRED_BONES) {
    assert.ok(maxDelta(jumpEnd[bone], fallStart[bone]) < 0.05, `Mismatch jump->fall on ${bone}`);
    assert.ok(maxDelta(fallStart[bone], fallEnd[bone]) < 0.05, `Non-seamless fall loop on ${bone}`);
    assert.ok(maxDelta(fallStart[bone], landStart[bone]) < 0.05, `Mismatch fall->land on ${bone}`);
    assert.ok(
      Math.max(
        Math.abs(landEnd[bone].position.x),
        Math.abs(landEnd[bone].position.y),
        Math.abs(landEnd[bone].position.z),
        Math.abs(landEnd[bone].rotation.x),
        Math.abs(landEnd[bone].rotation.y),
        Math.abs(landEnd[bone].rotation.z)
      ) < 0.05,
      `Land should settle cleanly to bind pose on ${bone}`
    );
  }

  assert.ok(landImpact.waist.position.y < -1.0, 'Landing impact should crouch deeply to absorb fall');
});

test('player animation controller has snappy jump/fall/land transitions', () => {
  const ctrlDoc = JSON.parse(fs.readFileSync(PLAYER_CTRL_PATH, 'utf8'));
  const states = ctrlDoc.animation_controllers['controller.animation.naruto_player.movement'].states;
  assert.ok(states.jump && states.fall && states.land);
  assert.ok(states.jump.blend_transition <= 0.08);
  assert.ok(states.land.blend_transition <= 0.08);
  assert.deepEqual(states.jump.animations, ['naruto_jump']);
  assert.deepEqual(states.fall.animations, ['naruto_fall']);
  assert.deepEqual(states.land.animations, ['naruto_land']);
});
