import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExtrudedVoxelBuffers,
  downsampleAlphaMask,
} from './voxelWeapon.ts';
import { isDualWieldWeapon, getWeaponProfile } from './bedrockGeo.ts';

test('downsampleAlphaMask reduces 64x64 to 32x32 keeping opaque pixels', () => {
  const src = new Uint8ClampedArray(64 * 64 * 4);
  // Set one bright red pixel inside top-left 2x2 block
  src[0] = 255;
  src[1] = 0;
  src[2] = 0;
  src[3] = 255;
  const ds = downsampleAlphaMask(src, 64, 64, 32);
  assert.equal(ds.width, 32);
  assert.equal(ds.height, 32);
  assert.equal(ds.rgba[0], 255);
  assert.equal(ds.rgba[3], 255);
  assert.equal(ds.rgba[7], 0);
});

test('buildExtrudedVoxelBuffers generates solid 3D cube faces and beveled interior spine', () => {
  // 3x3 solid square -> center pixel (1,1) should be thicker than border pixels
  const w = 3;
  const h = 3;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = 200;
    rgba[i * 4 + 1] = 210;
    rgba[i * 4 + 2] = 230;
    rgba[i * 4 + 3] = 255;
  }
  const buf = buildExtrudedVoxelBuffers(rgba, w, h, {
    sizeY: 12,
    sizeZ: 12,
    originY: -6,
    originZ: -6,
    baseDepth: 1.0,
    bevelDepth: 1.0,
  });
  assert.equal(buf.solidPixels, 9);
  assert.ok(buf.triangleCount > 36, 'expected beveled side faces plus front/back faces');

  // Verify max |X| reaches beveled half-thickness (1.0 + 0.55*1.0)/2 = 0.775
  let maxX = 0;
  for (let i = 0; i < buf.positions.length; i += 3) {
    maxX = Math.max(maxX, Math.abs(buf.positions[i]));
  }
  assert.ok(maxX > 0.7, `expected beveled spine X > 0.7, got ${maxX}`);
});

test('dual-wield helper identifies twin Naruto weapons correctly', () => {
  assert.equal(isDualWieldWeapon('kiba_blade'), true);
  assert.equal(isDualWieldWeapon('hiramekarei'), true);
  assert.equal(isDualWieldWeapon('kunai'), true);
  assert.equal(isDualWieldWeapon('chakra_kunai'), true);
  assert.equal(isDualWieldWeapon('kunai_hiraishin'), true);
  assert.equal(isDualWieldWeapon('samehada'), false);
  assert.equal(isDualWieldWeapon('kubikiribocho'), false);
  assert.equal(getWeaponProfile('samehada').baseDepth, 2.2);
  assert.equal(getWeaponProfile('kiba_blade').dualWield, true);
});
