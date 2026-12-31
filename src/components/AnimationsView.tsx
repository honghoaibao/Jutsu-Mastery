import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ListVideo,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Search,
  Swords,
} from 'lucide-react';
import assetsData from '../data/generatedAssets.json';
import {
  BedrockThreeViewport,
  type GeoBone,
  type GeoModelSpec,
} from './BedrockThreeViewport';
import {
  formatAnimationLabelVi,
  getAsymmetricOffhandConfig,
  getSuggestedGearForAnimation,
  isDualWieldWeapon,
} from '../utils/bedrockGeo';

const GROUP_TABS = [
  { id: 'player', label: 'Nhân vật' },
  { id: 'npcs', label: 'NPC Làng Lá' },
  { id: 'combat', label: 'Combo Vũ khí' },
  { id: 'weapons', label: 'Tư thế Vũ khí' },
  { id: 'armor', label: 'Giáp' },
  { id: 'items', label: 'Vật phẩm' },
  { id: 'all', label: 'Tất cả' },
];

const JUMP_CYCLE_IDS = [
  'animation.naruto_player.jump',
  'animation.naruto_player.fall',
  'animation.naruto_player.land',
] as const;

const JUMP_CYCLE_SET = new Set<string>(JUMP_CYCLE_IDS);

// Cache model specs by itemId so object identities remain stable across animation changes
const gearSpecCache = new Map<string, GeoModelSpec | null>();

function resolveGearModelSpec(itemId: string | null): GeoModelSpec | null {
  if (!itemId) return null;
  if (gearSpecCache.has(itemId)) return gearSpecCache.get(itemId)!;
  const offhand = getAsymmetricOffhandConfig(itemId);
  for (const m of assetsData.models) {
    const hit = m.attachedTextures.find((t) => t.itemId === itemId);
    if (hit) {
      const spec: GeoModelSpec = {
        itemId,
        modelId: m.id,
        bones: m.bones as GeoBone[],
        textureUrl: hit.url,
        leftItemId: offhand?.leftItemId ?? null,
        leftTextureUrl: offhand?.leftTextureUrl ?? null,
        textureWidth: m.textureWidth,
        textureHeight: m.textureHeight,
      };
      gearSpecCache.set(itemId, spec);
      return spec;
    }
  }
  gearSpecCache.set(itemId, null);
  return null;
}

export function AnimationsView() {
  const [group, setGroup] = useState('player');
  const [weaponFilter, setWeaponFilter] = useState('samehada');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('animation.naruto_player.naruto_run');
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [chainCombo, setChainCombo] = useState(false);
  const [chainJump, setChainJump] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [scrubRequest, setScrubRequest] = useState<{ time: number; nonce: number } | null>(null);
  const scrubNonceRef = useRef(0);
  const [gearOverride, setGearOverride] = useState<string>('auto');
  const [dualWieldOverride, setDualWieldOverride] = useState<boolean | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [showJson, setShowJson] = useState(false);

  // Direct DOM refs for zero-rerender 60fps timeline scrubber updates!
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const timeLabelRef = useRef<HTMLSpanElement | null>(null);

  const itemById = useMemo(
    () => new Map(assetsData.items.map((it) => [it.id, it])),
    []
  );

  const combatWeapons = useMemo(() => {
    const seen = new Map<string, { key: string; label: string; iconUrl: string | null; isPair: boolean }>();
    for (const a of assetsData.animations) {
      if (a.group === 'combat' && a.weaponKey && !seen.has(a.weaponKey)) {
        const meta = itemById.get(a.weaponKey);
        seen.set(a.weaponKey, {
          key: a.weaponKey,
          label: meta?.displayNameVi || a.weaponLabel || a.weaponKey,
          iconUrl: meta?.iconUrl ?? null,
          isPair: isDualWieldWeapon(a.weaponKey),
        });
      }
    }
    return Array.from(seen.values());
  }, [itemById]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assetsData.animations.filter((a) => {
      if (group !== 'all' && a.group !== group) return false;
      if (group === 'combat' && weaponFilter !== 'all' && a.weaponKey !== weaponFilter) return false;
      if (!q) return true;
      return (
        a.id.toLowerCase().includes(q) ||
        a.shortName.toLowerCase().includes(q) ||
        formatAnimationLabelVi(a.id).toLowerCase().includes(q) ||
        (a.weaponLabel ?? '').toLowerCase().includes(q)
      );
    });
  }, [group, weaponFilter, query]);

  const selected = useMemo(
    () =>
      assetsData.animations.find((a) => a.id === selectedId) ??
      filtered[0] ??
      assetsData.animations[0] ??
      null,
    [selectedId, filtered]
  );

  const selectedIndex = useMemo(
    () => (selected ? filtered.findIndex((a) => a.id === selected.id) : -1),
    [filtered, selected]
  );

  const duration =
    selected?.animationLength && selected.animationLength > 0
      ? selected.animationLength
      : 2.0;

  // Imperative scrubber update: ZERO React re-renders during playback!
  const handleTimeTick = useCallback((t: number, dur: number) => {
    if (scrubberRef.current) {
      scrubberRef.current.value = String(Math.min(dur, t));
    }
    if (timeLabelRef.current) {
      timeLabelRef.current.textContent = `${t.toFixed(2)}s / ${dur.toFixed(2)}s`;
    }
  }, []);

  // Automatically resolve matching real 3D weapon or armor model
  const { equippedWeapon, equippedArmor, activeWeaponId } = useMemo<{
    equippedWeapon: GeoModelSpec | null;
    equippedArmor: GeoModelSpec | null;
    activeWeaponId: string | null;
  }>(() => {
    if (!selected) return { equippedWeapon: null, equippedArmor: null, activeWeaponId: null };
    if (gearOverride === 'none') return { equippedWeapon: null, equippedArmor: null, activeWeaponId: null };
    if (gearOverride !== 'auto') {
      const m = assetsData.models.find((mod) => mod.attachedTextures.some((t) => t.itemId === gearOverride));
      if (m) {
        const spec = resolveGearModelSpec(gearOverride);
        return m.category === 'armor'
          ? { equippedWeapon: null, equippedArmor: spec, activeWeaponId: null }
          : { equippedWeapon: spec, equippedArmor: null, activeWeaponId: gearOverride };
      }
    }
    const suggestion = getSuggestedGearForAnimation(
      selected.id,
      selected.group,
      selected.weaponKey
    );
    if (suggestion.type === 'weapon') {
      return {
        equippedWeapon: resolveGearModelSpec(suggestion.itemId),
        equippedArmor: null,
        activeWeaponId: suggestion.itemId,
      };
    }
    if (suggestion.type === 'armor') {
      return {
        equippedWeapon: null,
        equippedArmor: resolveGearModelSpec(suggestion.itemId),
        activeWeaponId: null,
      };
    }
    return { equippedWeapon: null, equippedArmor: null, activeWeaponId: null };
  }, [selected, gearOverride]);

  const effectiveDualWield =
    dualWieldOverride !== null ? dualWieldOverride : isDualWieldWeapon(activeWeaponId);

  const handleSelectAnim = useCallback((id: string) => {
    setSelectedId(id);
    scrubNonceRef.current += 1;
    setScrubRequest({ time: 0, nonce: scrubNonceRef.current });
    setPlaying(true);
    if (scrubberRef.current) scrubberRef.current.value = '0';
    if (timeLabelRef.current) {
      const target = assetsData.animations.find((a) => a.id === id);
      const d = target?.animationLength && target.animationLength > 0 ? target.animationLength : 2.0;
      timeLabelRef.current.textContent = `0.00s / ${d.toFixed(2)}s`;
    }
  }, []);

  const handleStep = (delta: number) => {
    if (filtered.length === 0) return;
    const base = selectedIndex >= 0 ? selectedIndex : 0;
    const next = (base + delta + filtered.length) % filtered.length;
    handleSelectAnim(filtered[next].id);
  };

  const handleAnimationEnded = useCallback(() => {
    if (!selected) return;
    if (chainJump) {
      const curIdx = JUMP_CYCLE_IDS.indexOf(selected.id as (typeof JUMP_CYCLE_IDS)[number]);
      const nextId = JUMP_CYCLE_IDS[(curIdx + 1) % JUMP_CYCLE_IDS.length];
      handleSelectAnim(nextId);
      return;
    }
    if (!chainCombo) return;
    const comboList = filtered.filter((a) => /_c\d+$/.test(a.id));
    if (comboList.length === 0) return;
    const cur = comboList.findIndex((a) => a.id === selected.id);
    const next = comboList[(cur + 1) % comboList.length];
    handleSelectAnim(next.id);
  }, [chainJump, chainCombo, selected, filtered, handleSelectAnim]);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1600);
    } catch {
      setCopiedId(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') handleStep(1);
      if (e.key === 'ArrowLeft') handleStep(-1);
      if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleGroupChange = (nextGroup: string) => {
    setGroup(nextGroup);
    setChainCombo(false);
    setChainJump(false);
    setDualWieldOverride(null);
    const candidate = assetsData.animations.find((a) => {
      if (nextGroup === 'all') return true;
      if (nextGroup === 'combat') return a.group === 'combat' && a.weaponKey === weaponFilter;
      return a.group === nextGroup;
    });
    if (candidate) handleSelectAnim(candidate.id);
  };

  const handleWeaponChange = (wKey: string) => {
    setWeaponFilter(wKey);
    setDualWieldOverride(null);
    const first = assetsData.animations.find((a) => a.group === 'combat' && (wKey === 'all' || a.weaponKey === wKey));
    if (first) handleSelectAnim(first.id);
  };

  const startComboChain = () => {
    const firstC1 = filtered.find((a) => a.id.endsWith('_c1'));
    setChainJump(false);
    setLoop(false);
    setChainCombo(true);
    if (firstC1) handleSelectAnim(firstC1.id);
  };

  const toggleJumpChain = () => {
    if (chainJump) {
      setChainJump(false);
      setLoop(true);
      return;
    }
    setChainCombo(false);
    setLoop(false);
    setChainJump(true);
    handleSelectAnim(JUMP_CYCLE_IDS[0]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Tổng hợp Animation
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {assetsData.summary.animations} clip & {assetsData.summary.controllers} controller chạy mượt 60 FPS với vũ khí 3D & cầm 2 tay · Phím Space phát/dừng, ←/→ chuyển clip.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Animation trước"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-[#131922] border border-[#1F2937] text-xs font-medium text-slate-200 hover:bg-[#18202C] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Trước
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Animation tiếp theo"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-[#131922] border border-[#1F2937] text-xs font-medium text-slate-200 hover:bg-[#18202C] cursor-pointer"
          >
            Tiếp
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Full-Width Animated Three.js Ninja Stage */}
      {selected && (
        <section className="bg-[#131922] border border-[#1F2937] rounded-lg p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-50 truncate">
                {formatAnimationLabelVi(selected.id)}
                {selected.weaponLabel ? ` — ${selected.weaponLabel}` : ''}
              </h2>
              <p className="text-xs text-slate-400 font-mono truncate">
                {selected.id} · {selected.boneCount} xương ·{' '}
                {selected.animationLength ? `${selected.animationLength.toFixed(2)}s` : selected.loop ? 'Lặp vô hạn' : 'Biểu thức'}
                {'loopMode' in selected && (selected as { loopMode?: string }).loopMode === 'hold_on_last_frame' ? ' · Giữ khung cuối' : ''}
                {equippedWeapon && effectiveDualWield ? ' · Cầm 2 tay' : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Chọn trang bị đeo thử"
                value={gearOverride}
                onChange={(e) => {
                  setGearOverride(e.target.value);
                  setDualWieldOverride(null);
                }}
                className="px-2.5 py-2 rounded-md bg-[#18202C] border border-[#2B3748] text-xs text-slate-100 focus:outline-none focus:border-[#E14D2A] cursor-pointer"
              >
                <option value="auto">Trang bị: Tự động</option>
                <option value="none">Không cầm đồ</option>
                <option value="samehada">Đại Đao Samehada</option>
                <option value="kubikiribocho">Trảm Thủ Đại Đao</option>
                <option value="kusanagi">Thảo Thế Kiếm</option>
                <option value="kabutowari">Phá Giáp Kiếm Kabutowari (Rìu + Búa)</option>
                <option value="kiba_blade">Lôi Đao Kiba (2 tay)</option>
                <option value="hiramekarei">Song Đao Hiramekarei (2 tay)</option>
                <option value="kunai">Kunai Nhẫn Giả (2 tay)</option>
                <option value="kage_cloak">Áo Choàng Kage</option>
                <option value="akatsuki_cloak">Áo Choàng Akatsuki</option>
                <option value="anbu_mask">Mặt Nạ ANBU</option>
              </select>

              {equippedWeapon && (
                <button
                  type="button"
                  onClick={() => setDualWieldOverride((prev) => !(prev !== null ? prev : isDualWieldWeapon(activeWeaponId)))}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    effectiveDualWield
                      ? 'bg-[#E14D2A]/15 border-[#E14D2A] text-[#F97352]'
                      : 'bg-[#18202C] border-[#2B3748] text-slate-300 hover:text-white'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5" />
                  Cầm 2 tay
                </button>
              )}

              <button
                type="button"
                onClick={() => handleCopy(selected.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#18202C] border border-[#2B3748] text-xs font-medium text-slate-100 hover:bg-[#1F2937] cursor-pointer whitespace-nowrap"
              >
                {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId ? 'Đã chép' : 'Chép ID'}
              </button>
            </div>
          </div>

          <BedrockThreeViewport
            mode="rig"
            animationBones={selected.bones as Record<string, unknown>}
            animationLength={duration}
            playing={playing}
            loop={chainCombo || chainJump ? false : loop}
            speed={speed}
            scrubRequest={scrubRequest}
            onTimeTick={handleTimeTick}
            onAnimationEnded={handleAnimationEnded}
            equippedWeapon={equippedWeapon}
            equippedArmor={equippedArmor}
            extrudeWeapons
            dualWield={effectiveDualWield}
            height={400}
            testId="animation-3d-canvas"
          />

          {/* Zero-rerender imperative scrubber + transport controls */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-3">
              <input
                ref={scrubberRef}
                type="range"
                min={0}
                max={duration}
                step={0.01}
                defaultValue={0}
                aria-label="Thanh thời gian animation"
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setPlaying(false);
                  scrubNonceRef.current += 1;
                  setScrubRequest({ time: val, nonce: scrubNonceRef.current });
                  if (timeLabelRef.current) {
                    timeLabelRef.current.textContent = `${val.toFixed(2)}s / ${duration.toFixed(2)}s`;
                  }
                }}
                className="flex-1 accent-[#E14D2A] cursor-pointer"
              />
              <span
                ref={timeLabelRef}
                className="text-xs font-mono tabular-nums text-slate-300 w-24 text-right"
              >
                0.00s / {duration.toFixed(2)}s
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E14D2A] hover:bg-[#c94121] text-white text-xs font-semibold cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Tạm dừng' : 'Phát'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    scrubNonceRef.current += 1;
                    setScrubRequest({ time: 0, nonce: scrubNonceRef.current });
                    if (scrubberRef.current) scrubberRef.current.value = '0';
                    if (timeLabelRef.current) timeLabelRef.current.textContent = `0.00s / ${duration.toFixed(2)}s`;
                  }}
                  aria-label="Phát lại từ đầu"
                  className="p-2 rounded-md bg-[#18202C] border border-[#2B3748] text-slate-200 hover:bg-[#1F2937] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChainCombo(false);
                    setChainJump(false);
                    setLoop((l) => !l);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border text-xs cursor-pointer ${
                    loop && !chainCombo && !chainJump
                      ? 'bg-[#18202C] border-[#E14D2A] text-[#F97352]'
                      : 'bg-[#18202C] border-[#2B3748] text-slate-400 hover:text-white'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  Lặp lại
                </button>

                {selected && (group === 'player' || JUMP_CYCLE_SET.has(selected.id)) && (
                  <button
                    type="button"
                    onClick={toggleJumpChain}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-medium cursor-pointer whitespace-nowrap ${
                      chainJump
                        ? 'bg-[#E14D2A]/15 border-[#E14D2A] text-[#F97352]'
                        : 'bg-[#18202C] border-[#2B3748] text-slate-200 hover:bg-[#1F2937]'
                    }`}
                  >
                    <ListVideo className="w-3.5 h-3.5" />
                    {chainJump ? 'Đang chạy Nhảy → Rơi → Tiếp đất' : 'Chạy chuỗi Nhảy → Rơi → Tiếp đất'}
                  </button>
                )}

                {group === 'combat' && weaponFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (chainCombo) {
                        setChainCombo(false);
                        setLoop(true);
                      } else {
                        startComboChain();
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-medium cursor-pointer ${
                      chainCombo
                        ? 'bg-[#E14D2A]/15 border-[#E14D2A] text-[#F97352]'
                        : 'bg-[#18202C] border-[#2B3748] text-slate-200 hover:bg-[#1F2937]'
                    }`}
                  >
                    <ListVideo className="w-3.5 h-3.5" />
                    {chainCombo ? 'Đang chạy chuỗi combo' : 'Chạy cả chuỗi combo'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded bg-[#0C1017] border border-[#1F2937]">
                  {[0.25, 0.5, 1, 1.5, 2].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`px-2 py-1 text-xs font-mono rounded cursor-pointer ${
                        speed === s ? 'bg-[#1F2937] text-white' : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {s}×
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowJson((v) => !v)}
                  className="text-xs text-[#F97352] hover:underline whitespace-nowrap cursor-pointer"
                >
                  {showJson ? 'Ẩn JSON' : 'JSON'}
                </button>
              </div>
            </div>

            {showJson && (
              <pre className="p-3 rounded-md bg-[#0C1017] border border-[#1F2937] text-[11px] font-mono text-slate-300 overflow-auto max-h-60 leading-relaxed">
                {JSON.stringify(
                  {
                    loop: selected.loop,
                    animation_length: selected.animationLength,
                    bones: selected.bones,
                  },
                  null,
                  2
                )}
              </pre>
            )}
          </div>
        </section>
      )}

      {/* Convenient Grouped Card Picker */}
      <section className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 p-1 rounded-md bg-[#131922] border border-[#1F2937]">
            {GROUP_TABS.map((tab) => {
              const count =
                tab.id === 'all'
                  ? assetsData.animations.length
                  : assetsData.animations.filter((a) => a.group === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleGroupChange(tab.id)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    group === tab.id ? 'bg-[#E14D2A] text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm Chạy Naruto, Kiba, Áo Kage..."
              aria-label="Tìm kiếm animation"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[#131922] border border-[#1F2937] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#E14D2A]"
            />
          </div>
        </div>

        {group === 'combat' && (
          <div className="flex flex-wrap gap-1.5">
            {combatWeapons.map((w) => (
              <button
                key={w.key}
                type="button"
                onClick={() => handleWeaponChange(w.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs cursor-pointer whitespace-nowrap transition-colors ${
                  weaponFilter === w.key
                    ? 'bg-[#18202C] border-[#E14D2A] text-white'
                    : 'bg-[#131922] border-[#1F2937] text-slate-400 hover:text-slate-100'
                }`}
              >
                {w.iconUrl && (
                  <img
                    src={w.iconUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain pixelated"
                  />
                )}
                <span>{w.label}</span>
                {w.isPair && (
                  <span className="text-[10px] font-mono text-[#F97352]">×2</span>
                )}
              </button>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-8 text-center text-sm text-slate-400">
            Không tìm thấy animation phù hợp.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
            {filtered.map((anim) => {
              const active = selected?.id === anim.id;
              const prefix =
                anim.weaponLabel && group === 'all'
                  ? anim.weaponLabel
                  : group === 'weapons' || group === 'items' || (group === 'all' && !anim.weaponLabel)
                    ? (anim.id.includes('naruto_weapon_heavy') ? 'Đại đao / Trọng kiếm'
                      : anim.id.includes('naruto_weapon_kunai') ? 'Kunai'
                      : anim.id.includes('naruto_weapon_throwable') ? 'Ám khí ném'
                      : anim.id.includes('naruto_item_prop') ? 'Vật phẩm cầm'
                      : anim.id.includes('naruto_ninja_scroll') ? 'Cuộn nhẫn thuật'
                      : anim.id.includes('naruto_jutsu_caster') ? 'Ấn thuật'
                      : anim.id.includes('naruto_chakra_focus') ? 'Cầu Chakra'
                      : null)
                    : null;
              return (
                <button
                  key={anim.id}
                  type="button"
                  onClick={() => {
                    if (!JUMP_CYCLE_SET.has(anim.id)) setChainJump(false);
                    handleSelectAnim(anim.id);
                  }}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer bg-[#131922] ${
                    active
                      ? 'border-[#E14D2A] ring-1 ring-[#E14D2A]/40 bg-[#18202C]'
                      : 'border-[#1F2937] hover:border-slate-500'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-100 truncate">
                    {formatAnimationLabelVi(anim.id)}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5 tabular-nums">
                    {prefix ? `${prefix} · ` : ''}
                    {anim.animationLength ? `${anim.animationLength.toFixed(2)}s` : anim.loop ? 'Lặp' : 'Động'}
                    {' · '}
                    {anim.boneCount} xương
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Animation Controllers summary */}
      <section className="bg-[#131922] border border-[#1F2937] rounded-lg p-5">
        <h3 className="text-sm font-semibold text-slate-100 mb-3">
          Animation Controllers ({assetsData.summary.controllers})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {assetsData.controllers.map((ctrl) => (
            <div key={ctrl.id} className="p-3 rounded bg-[#0C1017] border border-[#1F2937]">
              <p className="text-xs font-mono text-slate-100 truncate">{ctrl.id}</p>
              <p className="text-[11px] text-slate-500 mt-1 break-words leading-relaxed">
                {ctrl.fileName} · {ctrl.stateCount} trạng thái: {ctrl.states.join(', ')}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
