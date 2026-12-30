import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DUAL_WIELD_WEAPONS,
  bedrockRotToThreeRad,
  computeBoxUVRects,
  formatAnimationLabelVi,
  getAsymmetricOffhandConfig,
  getSuggestedGearForAnimation,
  getWeaponProfile,
  normalizeFaceUV,
} from './bedrockGeo';

test('computeBoxUVRects computes exact standard Bedrock box UV faces', () => {
  // Body cube: size [8, 12, 4] at UV [0, 0]
  const rects = computeBoxUVRects(0, 0, 8, 12, 4);
  assert.deepEqual(rects.up, { u: 4, v: 0, uw: 8, vh: 4 });
  assert.deepEqual(rects.down, { u: 12, v: 0, uw: 8, vh: 4 });
  assert.deepEqual(rects.east, { u: 0, v: 4, uw: 4, vh: 12 });
  assert.deepEqual(rects.north, { u: 4, v: 4, uw: 8, vh: 12 });
  assert.deepEqual(rects.west, { u: 12, v: 4, uw: 4, vh: 12 });
  assert.deepEqual(rects.south, { u: 16, v: 4, uw: 8, vh: 12 });
});

test('normalizeFaceUV flips vertical axis from PNG top-left to WebGL bottom-left', () => {
  const uv = normalizeFaceUV({ u: 0, v: 0, uw: 32, vh: 16 }, 64, 64);
  assert.equal(uv.u0, 0);
  assert.equal(uv.u1, 0.5);
  assert.equal(uv.v0, 0.75);
  assert.equal(uv.v1, 1);
});

test('bedrockRotToThreeRad negates X, Y, and Z into Three.js radians', () => {
  const [rx, ry, rz] = bedrockRotToThreeRad([90, -90, 45]);
  assert.ok(Math.abs(rx + Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(ry - Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(rz + Math.PI / 4) < 1e-6);
});

test('formatAnimationLabelVi maps combo steps and player states cleanly', () => {
  assert.equal(formatAnimationLabelVi('animation.naruto_combat.samehada_c3'), 'Đòn combo 3');
  assert.equal(formatAnimationLabelVi('animation.naruto_combat.kabutowari_c5'), 'Đòn combo 5');
  assert.equal(formatAnimationLabelVi('animation.naruto_combat.kunai_idle'), 'Tư thế chờ');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.naruto_run'), 'Chạy Naruto');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.idle_alert'), 'Đứng cảnh giác');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.idle_seal'), 'Đứng tập kết ấn');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.idle_stretch'), 'Đứng thả lỏng');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.idle_meditate'), 'Ngồi thiền tụ khí');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.fall'), 'Rơi tự do');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.glide'), 'Lướt gió (Elytra)');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.block'), 'Phòng thủ / Đỡ đòn');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.sleep'), 'Nghỉ ngơi / Ngủ');
  assert.equal(formatAnimationLabelVi('animation.naruto_armor.cloak_flow'), 'Áo choàng bay gió');
  assert.equal(formatAnimationLabelVi('animation.naruto_combat.kiba_blade_walk'), 'Đi bộ cầm vũ khí');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.hand_seal'), 'Kết ấn nhẫn thuật');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.jutsu_fire_breath'), 'Thổ hỏa thuật');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.jutsu_rasengan'), 'Thi triển Rasengan / Tụ lực');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.jutsu_power_burst'), 'Bùng phát Chakra');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.jutsu_slam'), 'Đập đất triệu hồi / Giáng đòn');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.throw_ninjato'), 'Ném ám khí / Kunai');
  assert.equal(formatAnimationLabelVi('animation.naruto_player.chakra_charge'), 'Vận khí tụ Chakra');
});

test('getSuggestedGearForAnimation maps weapons and armor accurately', () => {
  assert.deepEqual(
    getSuggestedGearForAnimation('animation.naruto_combat.samehada_c1', 'combat', 'samehada'),
    { type: 'weapon', itemId: 'samehada' }
  );
  assert.deepEqual(
    getSuggestedGearForAnimation('animation.naruto_armor.cloak_flow', 'armor', null),
    { type: 'armor', itemId: 'akatsuki_cloak' }
  );
  assert.deepEqual(
    getSuggestedGearForAnimation('animation.naruto_player.naruto_run', 'player', null),
    { type: 'none', itemId: null }
  );
});

test('Kabutowari is split into asymmetric Axe mainhand + heavier Hammer offhand', () => {
  assert.ok(DUAL_WIELD_WEAPONS.has('kabutowari'));
  const offhand = getAsymmetricOffhandConfig('kabutowari');
  assert.ok(offhand);
  assert.equal(offhand.leftItemId, 'kabutowari_hammer');
  assert.ok(offhand.leftTextureUrl.includes('kabutowari_hammer.png'));

  const axeProfile = getWeaponProfile('kabutowari_axe');
  const hammerProfile = getWeaponProfile('kabutowari_hammer');
  assert.ok(hammerProfile.baseDepth > axeProfile.baseDepth);
  assert.ok(hammerProfile.bevelDepth > axeProfile.bevelDepth);
});

test('generatedAssets animation index passes integrity audit for all 187 clips', async () => {
  const fs = await import('node:fs');
  const data = JSON.parse(fs.readFileSync(new URL('../data/generatedAssets.json', import.meta.url), 'utf8'));
  const anims: Array<{
    id: string;
    group: string;
    weaponKey: string | null;
    overridePrevious: boolean;
    animationLength: number | null;
    bones: Record<string, { position?: unknown; rotation?: unknown }>;
  }> = data.animations;

  assert.ok(anims.length >= 187, `expected >= 187 animations, got ${anims.length}`);

  const walkAnims = anims.filter((a) => a.group === 'combat' && a.id.endsWith('_walk'));
  assert.equal(walkAnims.length, 14, 'expected 14 combat _walk clips');
  for (const w of walkAnims) {
    assert.ok(w.weaponKey, `missing weaponKey on ${w.id}`);
    assert.equal(w.overridePrevious, true, `missing overridePrevious on ${w.id}`);
  }

  for (const a of anims) {
    if ((a.group === 'player' && !a.id.includes('first_person_')) || a.group === 'combat') {
      assert.equal(a.overridePrevious, true, `missing overridePrevious on ${a.id}`);
    }
    if (a.animationLength !== null) {
      assert.ok(a.animationLength > 0, `invalid animationLength on ${a.id}`);
    }
    if (a.group === 'combat' && a.id.endsWith('_sprint')) {
      const waistPos = a.bones?.waist?.position as Record<string, number[]> | number[] | undefined;
      if (Array.isArray(waistPos)) {
        assert.ok(waistPos[1] < 0, `floating sprint waist y on ${a.id}: ${waistPos[1]}`);
      } else if (waistPos && typeof waistPos === 'object') {
        const ys = Object.values(waistPos).map((v) => (Array.isArray(v) ? Number(v[1]) : 0));
        assert.ok(Math.min(...ys) < 0, `floating sprint waist keyframes on ${a.id}`);
      }
    }
  }
});
