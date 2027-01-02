import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Pause,
  Play,
  RotateCw,
  Shield,
  Skull,
  Sparkles,
  User,
} from 'lucide-react';
import assetsData from '../data/generatedAssets.json';
import { BedrockThreeViewport, type GeoBone, type GeoModelSpec } from './BedrockThreeViewport';
import { PHASE7_EXAMS, PHASE7_QUESTS, PHASE7_SHOP_ITEMS } from '../data/phase7Logic';
import { BOSS_ELEMENTS, PHASE8_BOSSES } from '../data/phase8Logic';

type EntityFilter = 'all' | 'boss' | 'npc' | 'monster' | 'summon';

const FILTER_TABS: Array<{ id: EntityFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'boss', label: 'Boss Akatsuki' },
  { id: 'npc', label: 'NPC Đồng minh' },
  { id: 'monster', label: 'Quái vật' },
  { id: 'summon', label: 'Triệu hồi' },
];

const NPC_IDLE_ANIMS: Record<string, Array<{ id: string; label: string }>> = {
  npc_hokage: [
    { id: 'animation.naruto_npc_hokage.idle_command', label: 'Nhàn rỗi 1: Uy nghiêm' },
    { id: 'animation.naruto_npc_hokage.idle_nod_check', label: 'Nhàn rỗi 2: Gật đầu duyệt' },
  ],
  npc_merchant: [
    { id: 'animation.naruto_npc_merchant.idle_ready', label: 'Nhàn rỗi 1: Chào khách' },
    { id: 'animation.naruto_npc_merchant.idle_wave', label: 'Nhàn rỗi 2: Vẫy tay' },
  ],
  npc_ramen: [
    { id: 'animation.naruto_npc_ramen.idle_warm', label: 'Nhàn rỗi 1: Ấm áp' },
    { id: 'animation.naruto_npc_ramen.idle_serve_bow', label: 'Nhàn rỗi 2: Cúi chào' },
  ],
  npc_sensei: [
    { id: 'animation.naruto_npc_sensei.idle_relaxed', label: 'Nhàn rỗi 1: Thả lỏng' },
    { id: 'animation.naruto_npc_sensei.idle_headband_check', label: 'Nhàn rỗi 2: Chỉnh băng trán' },
  ],
  exam_proctor: [
    { id: 'animation.naruto_npc_proctor.idle_stern', label: 'Nhàn rỗi 1: Khoanh tay' },
    { id: 'animation.naruto_npc_proctor.idle_scan', label: 'Nhàn rỗi 2: Quét mắt' },
  ],
  npc_medic: [
    { id: 'animation.naruto_npc_medic.idle_poised', label: 'Nhàn rỗi 1: Thanh thoát' },
    { id: 'animation.naruto_npc_medic.idle_heal_focus', label: 'Nhàn rỗi 2: Tụ y nhẫn' },
  ],
};

const SHARED_PREVIEW_ANIMS = [
  { id: 'animation.naruto_player.walk', label: 'Đi bộ' },
  { id: 'animation.naruto_player.naruto_run', label: 'Chạy Naruto' },
  { id: 'animation.naruto_player.jump', label: 'Nhảy' },
  { id: 'animation.naruto_player.attack', label: 'Tấn công' },
];

const NPC_SERVICES: Record<string, { headline: string; details: Array<{ label: string; value: string }> }> = {
  npc_sensei: {
    headline: 'Dịch vụ huấn luyện & tẩy điểm (Kakashi)',
    details: [
      { label: 'Huấn luyện thực chiến', value: '60 Ryo → +90 XP (hồi chiêu 2 phút)' },
      { label: 'Tẩy điểm chỉ số (Respec)', value: '200 Ryo → Hoàn lại toàn bộ SP đã cộng' },
    ],
  },
  npc_medic: {
    headline: 'Dịch vụ trị liệu y nhẫn (Sakura)',
    details: [
      { label: 'Hồi phục toàn diện', value: '30 Ryo → Đầy HP, đầy Chakra, xóa độc/suy nhược' },
      { label: 'Giảm mỏi mắt Mangekyo', value: 'Thanh lọc chỉ số MS Strain cho tộc Uchiha' },
    ],
  },
  edo_ninja: {
    headline: 'Cơ chế Uế Thổ Chuyển Sinh (Giai đoạn 6)',
    details: [
      { label: 'Vật chứa hợp lệ', value: 'white_zetsu / zombie / skeleton còn <30% HP trong 5 ô' },
      { label: 'Mô hình 3D riêng', value: 'Giáp vai samurai rỉ sét, mắt đen Edo, bùa phong ấn sau lưng' },
      { label: 'Hồi sinh & Ngủ đông', value: 'Tự hồi 10% HP mỗi 3s; về 0 HP ngủ đông 15s' },
      { label: 'Biến thể hostile', value: '20% rủi ro phản chủ sau 30s nếu Caster dưới Kage' },
    ],
  },
};

const avatarImageCache = new Map<string, HTMLImageElement>();

function drawFaceToCanvas(canvas: HTMLCanvasElement, img: HTMLImageElement, uvWidth: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const s = img.naturalWidth / Math.max(1, uvWidth);
  ctx.drawImage(img, 8 * s, 8 * s, 8 * s, 8 * s, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 40 * s, 8 * s, 8 * s, 8 * s, 0, 0, canvas.width, canvas.height);
}

const EntityFaceAvatar = memo(function EntityFaceAvatar({
  skinUrl,
  alt,
  accentHex,
  isSummon,
  uvWidth = 128,
}: {
  skinUrl: string | null;
  alt: string;
  accentHex: string;
  isSummon: boolean;
  uvWidth?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!skinUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cached = avatarImageCache.get(skinUrl);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      drawFaceToCanvas(canvas, cached, uvWidth);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      avatarImageCache.set(skinUrl, img);
      if (canvasRef.current) drawFaceToCanvas(canvasRef.current, img, uvWidth);
    };
    img.src = skinUrl;
  }, [skinUrl, uvWidth]);

  if (!skinUrl) {
    return (
      <div
        className="w-10 h-10 rounded border border-[#2B3748] bg-[#18202C] flex items-center justify-center shrink-0"
        style={{ color: accentHex }}
      >
        {isSummon ? <Sparkles className="w-4 h-4" /> : <Skull className="w-4 h-4" />}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={40}
      height={40}
      role="img"
      aria-label={alt}
      className="w-10 h-10 rounded border border-[#2B3748] bg-[#131922] shrink-0"
      style={{ imageRendering: 'pixelated' }}
    />
  );
});

interface EntitiesViewProps {
  initialEntityId?: string | null;
}

export function EntitiesView({ initialEntityId }: EntitiesViewProps) {
  const allEntities = assetsData.entities;
  const [filter, setFilter] = useState<EntityFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(
    initialEntityId ?? allEntities.find((e) => e.id === 'akatsuki_pain')?.id ?? allEntities[0]?.id ?? ''
  );
  const [animId, setAnimId] = useState<string>('animation.naruto_player.idle');
  const [playing, setPlaying] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  useEffect(() => {
    if (initialEntityId) {
      setSelectedId(initialEntityId);
      setFilter('all');
    }
  }, [initialEntityId]);

  const filtered = useMemo(() => {
    if (filter === 'all') return allEntities;
    return allEntities.filter((e) => e.kind === filter);
  }, [allEntities, filter]);

  const selected = useMemo(
    () =>
      filtered.find((e) => e.id === selectedId) ??
      allEntities.find((e) => e.id === selectedId) ??
      filtered[0] ??
      null,
    [filtered, allEntities, selectedId]
  );

  const previewAnims = useMemo(() => {
    if (!selected) return [{ id: 'animation.naruto_player.idle', label: 'Đứng yên' }, ...SHARED_PREVIEW_ANIMS];
    const customIdles = NPC_IDLE_ANIMS[selected.id];
    if (customIdles) {
      return [...customIdles, ...SHARED_PREVIEW_ANIMS];
    }
    return [{ id: 'animation.naruto_player.idle', label: 'Đứng yên' }, ...SHARED_PREVIEW_ANIMS];
  }, [selected]);

  useEffect(() => {
    if (!selected) return;
    const customIdles = NPC_IDLE_ANIMS[selected.id];
    if (customIdles) {
      setAnimId(customIdles[0].id);
      setPlaying(true);
    } else if (!previewAnims.some((p) => p.id === animId)) {
      setAnimId('animation.naruto_player.idle');
    }
  }, [selected?.id]);

  const activeAnim = useMemo(
    () =>
      assetsData.animations.find((a) => a.id === animId) ??
      assetsData.animations.find((a) => a.id === 'animation.naruto_player.idle') ??
      null,
    [animId]
  );

  const selectedRigModel = useMemo<GeoModelSpec | null>(() => {
    if (!selected) return null;
    const model = assetsData.models.find(
      (m) => m.identifier === selected.geometry || m.id === selected.id
    );
    if (!model) return null;
    return {
      modelId: model.id,
      bones: model.bones as GeoBone[],
      textureUrl: selected.skinUrl ?? model.sampleTextureUrl,
      textureWidth: model.textureWidth,
      textureHeight: model.textureHeight,
    };
  }, [selected]);

  const handleCopySummon = async () => {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.summonCommand);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1500);
    } catch {
      setCopiedCmd(false);
    }
  };

  const shopItemsForSelected = useMemo(() => {
    if (!selected) return [];
    if (selected.id === 'npc_merchant') return PHASE7_SHOP_ITEMS.filter((i) => i.shop === 'merchant');
    if (selected.id === 'npc_ramen') return PHASE7_SHOP_ITEMS.filter((i) => i.shop === 'ramen');
    return [];
  }, [selected]);

  const selectedBossDef = useMemo(
    () => (selected ? PHASE8_BOSSES.find((b) => b.entityId === selected.identifier) ?? null : null),
    [selected]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Thực thể, Boss Akatsuki &amp; NPC 3D
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Xem trực tiếp mô hình 3D điêu khắc riêng kèm texture HD 512×512 (Boss Akatsuki) / 256×256 (NPC), animation, 3 Phase chiến đấu, 30 Nhẫn thuật Boss và bảng rơi Nhẫn/DNA của {allEntities.length} thực thể.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 rounded-md bg-[#131922] border border-[#1F2937] self-start xl:self-auto shrink-0">
          {FILTER_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? allEntities.length
                : allEntities.filter((e) => e.kind === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#E14D2A] text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Entity List */}
        <aside className="lg:col-span-4 space-y-2">
          {filtered.map((ent) => {
            const active = selected?.id === ent.id;
            const kindLabel =
              ent.kind === 'boss'
                ? 'Boss Akatsuki'
                : ent.kind === 'npc'
                ? 'NPC Đồng minh'
                : ent.kind === 'monster'
                ? 'Quái vật'
                : 'Triệu hồi';
            const accent = ent.spawnEgg?.base_color || (ent.kind === 'npc' ? '#22C55E' : '#E14D2A');
            return (
              <button
                key={ent.id}
                type="button"
                onClick={() => setSelectedId(ent.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer flex items-center gap-3 bg-[#131922] ${
                  active
                    ? 'border-[#E14D2A] ring-1 ring-[#E14D2A]/40'
                    : 'border-[#1F2937] hover:border-slate-500'
                }`}
              >
                <EntityFaceAvatar
                  skinUrl={ent.skinUrl}
                  alt={ent.displayNameVi}
                  accentHex={accent}
                  isSummon={ent.kind === 'summon'}
                  uvWidth={(ent as { textureWidth?: number }).textureWidth ?? 128}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-100 truncate">{ent.displayNameVi}</p>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0">GĐ {ent.phase}</span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">{ent.identifier}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {kindLabel} · {ent.hp} HP
                    {ent.loot.length > 0 ? ` · ${ent.loot.length} rơi đồ` : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Entity 3D Showcase & Details */}
        <section className="lg:col-span-8 space-y-4">
          {selected && (
            <>
              <div className="bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#1F2937] flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-50 truncate">{selected.displayNameVi}</h2>
                      {selected.spawnEgg && (
                        <span
                          className="inline-block w-3 h-3 rounded-sm border border-white/20 shrink-0"
                          title={`Trứng triệu hồi: ${selected.spawnEgg.base_color}`}
                          style={{ backgroundColor: selected.spawnEgg.base_color }}
                        />
                      )}
                    </div>
                    <p className="text-xs font-mono text-slate-400 mt-0.5">{selected.identifier}</p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopySummon}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCmd ? 'Đã chép lệnh' : selected.summonCommand}
                  </button>
                </div>

                {/* Live 3D Humanoid Skin Viewport */}
                <div className="relative bg-[#0C1017]">
                  <BedrockThreeViewport
                    mode="rig"
                    rigModel={selectedRigModel}
                    skinUrl={selected.skinUrl}
                    animationBones={(activeAnim?.bones as Record<string, unknown>) ?? null}
                    animationLength={activeAnim?.animationLength ?? null}
                    playing={playing}
                    loop={true}
                    autoRotate={autoRotate}
                    wireframe={wireframe}
                    height={400}
                    testId="entity-three-viewport"
                  />
                  {selectedRigModel && (
                    <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-[#0C1017]/90 border border-[#2B3748] text-[11px] text-slate-300">
                      <span className="font-mono text-slate-100">{selected.geometry}</span> · {selectedRigModel.bones.length} xương · {(selected as { cubeCount?: number }).cubeCount ?? 6} khối 3D
                    </div>
                  )}
                </div>

                {/* Animation & Camera Controls */}
                <div className="px-4 py-3 border-t border-[#1F2937] flex flex-wrap items-center justify-between gap-2 bg-[#0E131B]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {previewAnims.map((clip) => (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => {
                          setAnimId(clip.id);
                          setPlaying(true);
                        }}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          animId === clip.id
                            ? 'bg-[#E14D2A] text-white'
                            : 'bg-[#131922] border border-[#1F2937] text-slate-300 hover:text-white'
                        }`}
                      >
                        {clip.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPlaying((p) => !p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-xs text-slate-200 cursor-pointer"
                    >
                      {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      {playing ? 'Dừng' : 'Phát'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoRotate((r) => !r)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs cursor-pointer ${
                        autoRotate
                          ? 'border-[#E14D2A] bg-[#E14D2A]/15 text-[#F97352]'
                          : 'border-[#2B3748] bg-[#18202C] text-slate-300 hover:text-white'
                      }`}
                    >
                      <RotateCw className="w-3 h-3" />
                      Xoay
                    </button>
                    <button
                      type="button"
                      onClick={() => setWireframe((w) => !w)}
                      className={`px-2.5 py-1 rounded border text-xs cursor-pointer ${
                        wireframe
                          ? 'border-[#E14D2A] bg-[#E14D2A]/15 text-[#F97352]'
                          : 'border-[#2B3748] bg-[#18202C] text-slate-300 hover:text-white'
                      }`}
                    >
                      Lưới
                    </button>
                  </div>
                </div>
              </div>

              {/* Core Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#1F2937] rounded-lg bg-[#131922] divide-y sm:divide-y-0 sm:divide-x divide-[#1F2937]">
                <div className="p-4">
                  <p className="text-[11px] text-slate-400">Máu (HP)</p>
                  <p className="text-lg font-bold font-mono text-slate-100 mt-1 tabular-nums">
                    {selected.hp}
                    {selected.maxHp !== selected.hp ? ` / ${selected.maxHp}` : ''}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-slate-400">Sát thương</p>
                  <p className="text-lg font-bold font-mono text-slate-100 mt-1 tabular-nums">
                    {selected.damage > 0 ? selected.damage : 'Hòa bình'}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-slate-400">Tốc độ</p>
                  <p className="text-lg font-bold font-mono text-slate-100 mt-1 tabular-nums">
                    {selected.speed}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-slate-400">Hộp va chạm</p>
                  <p className="text-lg font-bold font-mono text-slate-100 mt-1 tabular-nums">
                    {selected.width}×{selected.height}
                  </p>
                </div>
              </div>

              {/* Akatsuki Boss 3-Phase Combat Breakdown */}
              {selectedBossDef && (
                <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <Skull className="w-4 h-4 text-[#F97352]" />
                        Cơ chế 3 Phase — {selectedBossDef.title}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Thưởng khi hạ gục: <span className="text-amber-300 font-medium">{selectedBossDef.ringLabel}</span> · <span className="font-mono text-emerald-400">dna_sample</span> · +{selectedBossDef.xpReward} XP · +{selectedBossDef.ryoReward} Ryo · Edo: <span className="font-mono text-purple-300">{selectedBossDef.soulId}</span>
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    {selectedBossDef.phases.map((p) => {
                      const phaseColor =
                        p.phase === 3
                          ? 'border-rose-500/40 bg-rose-500/5'
                          : p.phase === 2
                          ? 'border-amber-500/40 bg-amber-500/5'
                          : 'border-[#1F2937] bg-[#0C1017]';
                      return (
                        <div key={p.phase} className={`p-3.5 rounded-md border space-y-1.5 ${phaseColor}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-100">{p.label}</span>
                            <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap shrink-0">{p.hpRange}</span>
                          </div>
                          <p className="text-[#F97352] font-medium">{p.skillName}</p>
                          <p className="text-slate-300 leading-relaxed">{p.skillDesc}</p>
                          <p className="font-mono text-[11px] text-slate-400 pt-1">
                            DMG ×{p.damageMult.toFixed(2)} · Tốc độ +{p.speedBoost.toFixed(2)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  {selectedBossDef.jutsus?.length > 0 && (
                    <div className="pt-3 border-t border-[#1F2937] space-y-2">
                      <h4 className="text-xs font-semibold text-slate-100">
                        Bộ 3 Nhẫn Thuật Boss (xoay vòng thông minh + cảnh báo tụ ấn)
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                        {selectedBossDef.jutsus.map((j, idx) => (
                          <div key={j.id} className="p-3 rounded-md border border-[#2B3748] bg-[#0C1017] space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-100 truncate">#{idx + 1} {j.name}</span>
                              <span className="font-mono text-[11px] text-amber-300 shrink-0">P{j.unlockPhase}</span>
                            </div>
                            <p className="text-[11px] text-sky-300">{BOSS_ELEMENTS[j.element] ?? j.element}</p>
                            <p className="text-slate-300 leading-relaxed">{j.desc}</p>
                            <p className="font-mono text-[11px] text-slate-400 pt-0.5">
                              Hồi {j.cooldownSec}s · Tầm {j.range} ô{j.telegraphTicks > 0 ? ` · Tụ ${(j.telegraphTicks / 20).toFixed(1)}s` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Spawn Rules + Variants + Loot Table (White Zetsu etc.) */}
              {(selected.spawnRule || selected.loot.length > 0 || selected.variantGroups.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selected.spawnRule && (
                    <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 space-y-2.5">
                      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <Shield className="w-4 h-4 text-[#F97352]" />
                        Quy tắc xuất hiện tự nhiên
                      </h3>
                      <dl className="text-xs space-y-1.5 text-slate-300">
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-400">Quần xã</dt>
                          <dd className="font-mono text-slate-100">{selected.spawnRule.biome}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-400">Độ sáng</dt>
                          <dd className="font-mono tabular-nums text-slate-100">
                            {selected.spawnRule.brightnessMin}–{selected.spawnRule.brightnessMax} (ban đêm)
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-400">Trọng số (Weight)</dt>
                          <dd className="font-mono tabular-nums text-slate-100">{selected.spawnRule.weight}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-400">Số lượng / nhóm</dt>
                          <dd className="font-mono tabular-nums text-slate-100">
                            {selected.spawnRule.herdMin}–{selected.spawnRule.herdMax} con
                          </dd>
                        </div>
                      </dl>
                      {selected.id === 'white_zetsu' && (
                        <p className="text-[11px] text-emerald-400 pt-2 border-t border-[#1F2937]">
                          Phân bào 1 lần duy nhất khi ≤40% HP · Hợp lệ làm vật chứa Edo Tensei khi &lt;30% HP.
                        </p>
                      )}
                    </div>
                  )}

                  {selected.loot.length > 0 && (
                    <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 space-y-2.5">
                      <h3 className="text-sm font-semibold text-slate-100">Bảng rơi đồ (Loot Table)</h3>
                      <div className="divide-y divide-[#1F2937]/70 text-xs">
                        {selected.loot.map((drop, idx) => (
                          <div key={`${drop.itemId}-${idx}`} className="py-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-slate-100 font-medium truncate">{drop.nameVi}</p>
                              <p className="text-[11px] font-mono text-slate-500 truncate">
                                {drop.itemId} ×{drop.count}
                                {drop.playerKillOnly ? ' (chỉ khi người chơi hạ)' : ''}
                              </p>
                            </div>
                            <span className="font-mono text-amber-400 tabular-nums shrink-0">
                              {drop.chancePct}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selected.variantGroups.length > 0 && (
                    <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 md:col-span-2">
                      <h3 className="text-sm font-semibold text-slate-100 mb-3">Biến thể (Component Groups)</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selected.variantGroups.map((vg) => (
                          <div key={vg.id} className="p-3 rounded-md bg-[#0C1017] border border-[#1F2937] text-xs space-y-1">
                            <p className="font-mono font-medium text-[#F97352]">{vg.id}</p>
                            <p className="text-slate-400">
                              {vg.hp !== null ? `HP: ${vg.hp}` : 'Giữ HP gốc'}
                              {vg.damage !== null ? ` · Dmg: ${vg.damage}` : ''}
                              {vg.scale !== null ? ` · Tỉ lệ: ${vg.scale}×` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* NPC Role Content */}
              {shopItemsForSelected.length > 0 && (
                <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5">
                  <h3 className="text-sm font-semibold text-slate-100 mb-3">
                    Danh sách Shop Ryo ({shopItemsForSelected.length} món hiển thị mẫu)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {shopItemsForSelected.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-md bg-[#0C1017] border border-[#1F2937] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-slate-100 font-medium truncate">
                            {item.name} ×{item.amount}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">{item.desc}</p>
                        </div>
                        <span className="font-mono text-amber-400 shrink-0 tabular-nums">{item.price} Ryo</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selected.id === 'npc_hokage' && (
                <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5">
                  <h3 className="text-sm font-semibold text-slate-100 mb-3">
                    Nhiệm vụ Rank D → S tiêu biểu (tổng 12 nhiệm vụ trong add-on)
                  </h3>
                  <div className="divide-y divide-[#1F2937]/70 text-xs">
                    {PHASE7_QUESTS.map((q) => (
                      <div key={q.id} className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-[#F97352] mr-2">[{q.rank}]</span>
                          <span className="text-slate-100">{q.title}</span>
                          <span className="text-slate-500 ml-2">×{q.goal}</span>
                        </div>
                        <span className="font-mono text-slate-300 shrink-0 tabular-nums">
                          +{q.xpReward} XP · +{q.ryoReward} Ryo
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selected.id === 'exam_proctor' && (
                <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-100">Kỳ thi Chunin &amp; Thử thách Jonin</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {Object.values(PHASE7_EXAMS).map((ex) => (
                      <div key={ex.id} className="p-3.5 rounded-md bg-[#0C1017] border border-[#1F2937] space-y-1.5">
                        <p className="font-semibold text-slate-100">{ex.name}</p>
                        <p className="text-slate-400">
                          Phí: {ex.feeRyo} Ryo · Yêu cầu: ≥{ex.minXp} XP · Thưởng: +{ex.xpReward} XP / +{ex.ryoReward} Ryo
                        </p>
                        <ul className="space-y-0.5 text-slate-300 pt-1">
                          {ex.waves.map((w) => (
                            <li key={w.label}>
                              {w.label}: {w.count} thường + {w.elites} tinh anh
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {NPC_SERVICES[selected.id] && (
                <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5">
                  <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center gap-2">
                    <User className="w-4 h-4 text-[#F97352]" />
                    {NPC_SERVICES[selected.id].headline}
                  </h3>
                  <div className="divide-y divide-[#1F2937]/70 text-xs">
                    {NPC_SERVICES[selected.id].details.map((row) => (
                      <div key={row.label} className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-slate-400">{row.label}</span>
                        <span className="text-slate-100">{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Raw 64x64 Skin Texture Preview */}
              {selected.skinUrl && (
                <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center gap-5">
                  <div className="w-28 h-28 checker-bg rounded border border-[#2B3748] flex items-center justify-center p-2 shrink-0">
                    <img
                      src={selected.skinUrl}
                      alt={`Skin UV ${selected.id.startsWith('akatsuki_') ? '512x512' : '256x256'} của ${selected.displayNameVi}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-contain pixelated"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-sm font-semibold text-slate-100">
                      {selected.id.startsWith('akatsuki_')
                        ? 'Ảnh trải UV Skin Ultra-HD (512×512 PNG · HD 4× · hệ UV 128×128)'
                        : 'Ảnh trải UV Skin HD (256×256 PNG · hệ UV 128×128)'}
                    </p>
                    <p className="text-xs font-mono text-slate-400 break-all">{selected.skinPath}.png</p>
                    <p className="text-xs text-slate-500">
                      Tệp BP: <span className="font-mono text-slate-400">{selected.bpRelPath}</span>
                    </p>
                    <a
                      href={selected.skinUrl}
                      download={`${selected.id}.png`}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-xs font-medium text-slate-100"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Tải skin PNG
                    </a>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
