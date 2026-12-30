import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCompiledBoneTransform,
  compileAnimationBones,
  evaluateMolangExpr,
  formatBytes,
  parseMarkdownBlocks,
  sampleBoneTransform,
  type BoneTransform,
  type MolangContext,
} from './assetUtils';

const baseCtx: MolangContext = {
  animTime: 0.5,
  lifeTime: 1.0,
  distanceMoved: 0,
  groundSpeed: 1,
};

test('formatBytes formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(20480), '20 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');
});

test('evaluateMolangExpr evaluates arithmetic and degree-based trig safely', () => {
  assert.equal(evaluateMolangExpr('2 + 3 * 4', baseCtx), 14);
  assert.equal(evaluateMolangExpr('(2 + 3) * 4', baseCtx), 20);
  assert.equal(evaluateMolangExpr('-5 + math.abs(-8)', baseCtx), 3);
  assert.ok(Math.abs(evaluateMolangExpr('math.sin(90)', baseCtx) - 1) < 1e-6);
  assert.ok(Math.abs(evaluateMolangExpr('math.cos(0)', baseCtx) - 1) < 1e-6);
  assert.equal(evaluateMolangExpr('math.clamp(15, 0, 10)', baseCtx), 10);
});

test('evaluateMolangExpr substitutes query variables', () => {
  const ctx: MolangContext = {
    animTime: 1.25,
    lifeTime: 2,
    distanceMoved: 90 / 38.17,
    groundSpeed: 1,
  };
  assert.ok(
    Math.abs(evaluateMolangExpr('-0.6 + math.abs(math.sin(q.modified_distance_moved * 38.17)) * 0.6', ctx) - 0) <
      1e-3
  );
  assert.equal(evaluateMolangExpr('q.anim_time * 4', ctx), 5);
});

test('sampleBoneTransform interpolates keyframe maps and handles shorthand maps', () => {
  const bone = {
    rotation: {
      '0': [0, 0, 0],
      '1': [20, -40, 10],
    },
  };
  const mid = sampleBoneTransform(bone, 0.5, baseCtx);
  assert.equal(mid.rotation.x, 10);
  assert.equal(mid.rotation.y, -20);
  assert.equal(mid.rotation.z, 5);

  const shorthand = {
    '0': [0, 0, 0],
    '0.5': [10, 30, 0],
  };
  const shortSample = sampleBoneTransform(shorthand, 0.25, baseCtx);
  assert.equal(shortSample.rotation.x, 5);
  assert.equal(shortSample.rotation.y, 15);
});

test('compileAnimationBones matches sampleBoneTransform for Molang and keyframes', () => {
  const bonesDef = {
    waist: {
      position: [0, '-0.75 + math.abs(math.sin(q.anim_time * 360)) * 0.5', 0],
      rotation: ['34 + math.sin(q.anim_time * 360) * 2', 0, 0],
    },
    rightArm: {
      rotation: {
        '0': [-20, -10, 12],
        '0.5': [40, 10, 20],
      },
    },
  };
  const compiled = compileAnimationBones(bonesDef)!;
  assert.ok(compiled.has('waist'));
  assert.ok(compiled.has('rightArm'));

  const ctx: MolangContext = { animTime: 0.25, lifeTime: 1.75, distanceMoved: 1, groundSpeed: 1 };
  const scratch: BoneTransform = {
    rotation: { x: 0, y: 0, z: 0 },
    position: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
  };

  applyCompiledBoneTransform(compiled.get('waist')!, 0.25, ctx, scratch);
  const waistRef = sampleBoneTransform(bonesDef.waist, 0.25, ctx);
  assert.ok(Math.abs(scratch.rotation.x - waistRef.rotation.x) < 1e-6);
  assert.ok(Math.abs(scratch.position.y - waistRef.position.y) < 1e-6);

  applyCompiledBoneTransform(compiled.get('rightArm')!, 0.25, ctx, scratch);
  const armRef = sampleBoneTransform(bonesDef.rightArm, 0.25, ctx);
  assert.ok(Math.abs(scratch.rotation.x - armRef.rotation.x) < 1e-6);
  assert.ok(Math.abs(scratch.rotation.z - armRef.rotation.z) < 1e-6);
});

test('parseMarkdownBlocks converts headings, paragraphs, and lists safely', () => {
  const blocks = parseMarkdownBlocks('# Title\n\nIntro line\n\n## Section\n- Item A\n- Item B\n');
  assert.equal(blocks.length, 4);
  assert.deepEqual(blocks[0], { type: 'h1', text: 'Title' });
  assert.deepEqual(blocks[1], { type: 'p', text: 'Intro line' });
  assert.deepEqual(blocks[2], { type: 'h2', text: 'Section' });
  assert.deepEqual(blocks[3], { type: 'ul', items: ['Item A', 'Item B'] });
});
