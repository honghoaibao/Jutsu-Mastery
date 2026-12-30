import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  VFX_CATALOG,
  computeParticleBudget,
  filterVfxCatalog,
  formatVfxPatternVi,
  getVfxById,
  getVfxGroupCounts,
  type VfxGroup,
} from '../data/vfxCatalog';
import type { CameraPreset } from './BedrockThreeViewport';
import { VfxPreviewViewport } from './VfxPreviewViewport';
import { playVfxPreviewSound } from '../utils/vfxAudio';

interface VfxShowcaseViewProps {
  initialEffectId?: string | null;
  onOpenModel?: (itemId: string) => void;
}

const GROUP_TABS: Array<{ id: 'all' | VfxGroup; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'jutsu', label: '52 Nhẫn thuật' },
  { id: 'weapon', label: '14 Combo Vũ khí' },
  { id: 'mode', label: '8 Hình thái' },
];

export function VfxShowcaseView({ initialEffectId, onOpenModel }: VfxShowcaseViewProps) {
  const [groupFilter, setGroupFilter] = useState<'all' | VfxGroup>('all');
  const [elementFilter, setElementFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(() => {
    const initial = getVfxById(initialEffectId);
    if (initial) return initial.id;
    return getVfxById('weapon:kabutowari')?.id ?? VFX_CATALOG[0]?.id ?? '';
  });

  useEffect(() => {
    const initial = getVfxById(initialEffectId);
    if (initial) {
      setSelectedId(initial.id);
      setGroupFilter('all');
      setElementFilter('all');
      setQuery('');
    }
  }, [initialEffectId]);
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [mobileMode, setMobileMode] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  const timeLabelRef = useRef<HTMLSpanElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const counts = useMemo(() => getVfxGroupCounts(), []);

  const elementOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of VFX_CATALOG) {
      if (groupFilter !== 'all' && item.group !== groupFilter) continue;
      set.add(item.element);
    }
    return ['all', ...Array.from(set)];
  }, [groupFilter]);

  const filtered = useMemo(
    () => filterVfxCatalog(VFX_CATALOG, groupFilter, elementFilter, query),
    [groupFilter, elementFilter, query]
  );

  const selected = useMemo(
    () =>
      filtered.find((e) => e.id === selectedId) ??
      getVfxById(selectedId) ??
      filtered[0] ??
      VFX_CATALOG[0],
    [filtered, selectedId]
  );

  const selectedIdx = useMemo(
    () => filtered.findIndex((e) => e.id === selected?.id),
    [filtered, selected]
  );

  const activeParticles = computeParticleBudget(selected.particleCount, mobileMode);

  const handleSelectEffect = (id: string) => {
    setSelectedId(id);
    setActiveStepIdx(0);
    setReplayNonce((n) => n + 1);
  };

  const handleStepEffect = (delta: number) => {
    if (filtered.length === 0) return;
    const base = selectedIdx >= 0 ? selectedIdx : 0;
    const next = (base + delta + filtered.length) % filtered.length;
    handleSelectEffect(filtered[next].id);
  };

  const handleReplay = () => {
    setPlaying(true);
    setReplayNonce((n) => n + 1);
    playVfxPreviewSound(selected.soundId, selected.pitch);
  };

  const handlePreset = (position: [number, number, number], target: [number, number, number]) => {
    setCameraPreset({ position, target, nonce: Date.now() });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Phòng xem Hiệu ứng 3D</h1>
          <p className="mt-1 text-sm text-slate-400">
            Mô phỏng trực quan luồng hạt Chakra, sóng xung kích, vòng cung chém và âm thanh cho toàn bộ {counts.all} thuật, combo vũ khí và hình thái tối thượng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
          <span>Tổng: {counts.all} hiệu ứng</span>
          <span className="text-slate-600">·</span>
          <span>Hạt đang chạy: {activeParticles}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#131922] border border-[#1F2937] rounded-lg self-start">
          {GROUP_TABS.map((tab) => {
            const c = counts[tab.id];
            const active = groupFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setGroupFilter(tab.id);
                  setElementFilter('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'bg-[#E14D2A] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label} ({c})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Tìm hiệu ứng thuật hoặc vũ khí"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm Kabutowari, Rasenshuriken, Susanoo..."
              className="w-full pl-9 pr-3 py-2 rounded-md bg-[#131922] border border-[#1F2937] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#E14D2A]"
            />
          </div>

          <select
            aria-label="Lọc theo hệ hoặc yếu tố"
            value={elementFilter}
            onChange={(e) => setElementFilter(e.target.value)}
            className="px-3 py-2 rounded-md bg-[#131922] border border-[#1F2937] text-xs text-slate-200 focus:outline-none focus:border-[#E14D2A]"
          >
            <option value="all">Mọi hệ / nguyên tố</option>
            {elementOptions
              .filter((opt) => opt !== 'all')
              .map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Main 2-column Studio Stage + List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 3D VFX Stage & Specs */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: selected.primaryColor }}
                  />
                  <span>{selected.subCategory}</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300 font-medium">{selected.element}</span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-50 truncate">{selected.title}</h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => playVfxPreviewSound(selected.soundId, selected.pitch)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#18202C] border border-[#2B3748] hover:border-slate-500 text-xs font-medium text-slate-100 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#F97352]" />
                  Nghe SFX
                </button>
                {selected.relatedItemId && onOpenModel && (
                  <button
                    type="button"
                    onClick={() => onOpenModel(selected.relatedItemId!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#18202C] border border-[#2B3748] hover:border-[#E14D2A] text-xs font-medium text-slate-100 cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5 text-sky-400" />
                    Mở mô hình 3D
                  </button>
                )}
              </div>
            </div>

            <VfxPreviewViewport
              effect={selected}
              playing={playing}
              loop={loop}
              speed={speed}
              mobileMode={mobileMode}
              replayNonce={replayNonce}
              cameraPreset={cameraPreset}
              height={420}
              onTimeTick={(t, dur) => {
                if (timeLabelRef.current) {
                  timeLabelRef.current.textContent = `${t.toFixed(2)}s / ${dur.toFixed(2)}s`;
                }
                if (progressBarRef.current) {
                  const pct = Math.max(0, Math.min(100, (t / dur) * 100));
                  progressBarRef.current.style.width = `${pct.toFixed(1)}%`;
                }
              }}
            />

            {/* Timeline Progress */}
            <div className="space-y-2">
              <div className="h-1.5 w-full rounded-full bg-[#0C1017] overflow-hidden border border-[#1F2937]">
                <div
                  ref={progressBarRef}
                  className="h-full transition-none"
                  style={{ width: '18%', backgroundColor: selected.primaryColor }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#E14D2A] hover:bg-[#c94121] text-white text-xs font-semibold cursor-pointer"
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {playing ? 'Tạm dừng' : 'Phát tiếp'}
                  </button>
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#18202C] border border-[#2B3748] hover:bg-[#1F2937] text-xs text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Phát lại
                  </button>
                  <button
                    type="button"
                    aria-label="Hiệu ứng trước"
                    onClick={() => handleStepEffect(-1)}
                    className="p-1.5 rounded bg-[#18202C] border border-[#2B3748] hover:bg-[#1F2937] text-slate-200 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Hiệu ứng kế tiếp"
                    onClick={() => handleStepEffect(1)}
                    className="p-1.5 rounded bg-[#18202C] border border-[#2B3748] hover:bg-[#1F2937] text-slate-200 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span ref={timeLabelRef} className="font-mono tabular-nums text-slate-400 mr-1">
                    0.32s / {selected.durationSec.toFixed(2)}s
                  </span>
                  {[0.5, 1, 1.5].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setSpeed(spd)}
                      className={`px-2 py-1 rounded font-mono tabular-nums cursor-pointer ${
                        speed === spd
                          ? 'bg-[#2B3748] text-white'
                          : 'bg-[#18202C] text-slate-400 hover:text-white'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setLoop((l) => !l)}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      loop ? 'bg-[#18202C] border border-[#E14D2A] text-[#F97352]' : 'bg-[#18202C] border border-[#2B3748] text-slate-400'
                    }`}
                  >
                    Lặp
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileMode((m) => !m)}
                    title="Mô phỏng chế độ giảm hạt cho thiết bị yếu / điện thoại"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer ${
                      mobileMode
                        ? 'bg-[#18202C] border border-amber-500/70 text-amber-300'
                        : 'bg-[#18202C] border border-[#2B3748] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    {mobileMode ? 'Mobile (45%)' : 'Full VFX'}
                  </button>
                </div>
              </div>

              {/* Camera Angle Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1F2937]/80 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-500">Góc máy:</span>
                  {[
                    { label: 'Góc chéo', pos: [4.8, 3.2, 5.8] as [number, number, number], target: [0, 1.05, 0.05] as [number, number, number] },
                    { label: 'Mục tiêu', pos: [3.2, 2.0, 4.6] as [number, number, number], target: [0, 1.1, 2.0] as [number, number, number] },
                    { label: 'Toàn cảnh', pos: [6.4, 4.5, 0.2] as [number, number, number], target: [0, 1.0, 0.0] as [number, number, number] },
                  ].map((cam) => (
                    <button
                      key={cam.label}
                      type="button"
                      onClick={() => handlePreset(cam.pos, cam.target)}
                      className="px-2.5 py-1 rounded bg-[#18202C] hover:bg-[#1F2937] text-slate-300 cursor-pointer"
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
                <span className="text-slate-500">Kéo chuột để xoay · Cuộn để thu phóng</span>
              </div>
            </div>
          </div>

          {/* Combo Sequence Breakdown if applicable */}
          {selected.comboSteps && selected.comboSteps.length > 0 && (
            <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-100">Chuỗi nhịp Combo trong trận</span>
                <span className="font-mono tabular-nums text-slate-400">
                  {selected.comboSteps.length} nhịp đánh liên hoàn
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                {selected.comboSteps.map((stepText, idx) => (
                  <button
                    key={stepText}
                    type="button"
                    onClick={() => {
                      setActiveStepIdx(idx);
                      handleReplay();
                    }}
                    className={`text-left p-2.5 rounded border text-xs transition-colors cursor-pointer ${
                      activeStepIdx === idx
                        ? 'bg-[#18202C] border-[#E14D2A] text-slate-100'
                        : 'bg-[#0E131B] border-[#1F2937] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {stepText}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Unboxed Specs & RP Particle Details */}
          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-4 space-y-3">
            <p className="text-sm text-slate-300 leading-relaxed">{selected.desc}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#1F2937] text-xs">
              <div>
                <p className="text-slate-500">Sát thương / Hiệu lực</p>
                <p className="mt-1 font-mono font-semibold text-amber-400">{selected.damageLabel}</p>
              </div>
              <div>
                <p className="text-slate-500">Chakra · Hồi chiêu</p>
                <p className="mt-1 font-mono text-sky-400">
                  {selected.cost > 0 ? `${selected.cost} CK · ${selected.cooldownSec}s` : 'Đòn đánh / Nội tại'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Mẫu hình học VFX</p>
                <p className="mt-1 text-slate-200">
                  {selected.patterns.map(formatVfxPatternVi).join(', ')}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Âm thanh Bedrock</p>
                <p className="mt-1 font-mono text-slate-300 break-words">
                  {selected.soundId} (×{selected.pitch})
                </p>
              </div>
            </div>
            <div className="pt-2 border-t border-[#1F2937]/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="text-slate-500">ID Particle RP:</span>
              {selected.particles.map((pid) => (
                <span key={pid} className="font-mono text-slate-300">
                  {pid}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Filterable VFX Selector List */}
        <div className="lg:col-span-5 bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1F2937] flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-100 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#F97352]" />
              Danh sách hiệu ứng ({filtered.length})
            </span>
            <span className="text-slate-500">Nhấp để xem 3D</span>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              <p>Không tìm thấy hiệu ứng nào khớp với “{query}”.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setGroupFilter('all');
                  setElementFilter('all');
                }}
                className="mt-3 px-3.5 py-1.5 rounded bg-[#18202C] border border-[#2B3748] text-xs text-slate-100 cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#1F2937]/70 max-h-[680px] overflow-y-auto">
              {filtered.map((item) => {
                const isSelected = item.id === selected.id;
                const budget = computeParticleBudget(item.particleCount, mobileMode);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectEffect(item.id)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                      isSelected ? 'bg-[#18202C]' : 'hover:bg-[#18202C]/50'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className="w-2 h-8 rounded-sm shrink-0 mt-0.5"
                        style={{ backgroundColor: item.primaryColor }}
                      />
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {item.subCategory} · {item.element}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 text-[11px] font-mono tabular-nums">
                      <p className="text-slate-300">{budget} hạt</p>
                      <p className="text-slate-500">{item.durationSec.toFixed(1)}s</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
