import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  RotateCw,
  Search,
  Swords,
  User,
} from 'lucide-react';
import assetsData from '../data/generatedAssets.json';
import {
  BedrockThreeViewport,
  type CameraPreset,
  type GeoBone,
  type GeoModelSpec,
} from './BedrockThreeViewport';
import { formatBytes } from '../utils/assetUtils';
import { getAsymmetricOffhandConfig, isDualWieldWeapon } from '../utils/bedrockGeo';

interface Models3DViewProps {
  initialGeoId?: string | null;
}

interface CatalogEntry {
  key: string;
  itemId: string | null;
  label: string;
  subLabel: string;
  category: 'armor' | 'weapon' | 'equipment' | 'entity' | 'geometry';
  geoId: string;
  modelId: string;
  isFlatWeapon: boolean;
  isPairWeapon: boolean;
  fileName: string;
  relPath: string;
  downloadUrl: string;
  iconUrl: string | null;
  textureUrl: string | null;
  textureWidth: number;
  textureHeight: number;
  boneCount: number;
  cubeCount: number;
  sizeBytes: number;
  bones: GeoBone[];
}

const CATEGORY_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'entity', label: 'Thực thể & NPC' },
  { id: 'weapon', label: 'Vũ khí' },
  { id: 'armor', label: 'Giáp & Trang phục' },
  { id: 'equipment', label: 'Đạo cụ 3D' },
];

const FLAT_CARD_MODELS = new Set([
  'weapon_heavy',
  'weapon_kabutowari_hammer',
  'weapon_kunai',
  'weapon_throwable',
  'item_prop',
]);

export function Models3DView({ initialGeoId }: Models3DViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'entity' | 'weapon' | 'armor' | 'equipment'>('all');
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showMannequin, setShowMannequin] = useState(true);
  const [extrudeWeapons, setExtrudeWeapons] = useState(true);
  const [dualWield, setDualWield] = useState(false);
  const [showBones, setShowBones] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const catalog = useMemo<CatalogEntry[]>(() => {
    const itemById = new Map(assetsData.items.map((it) => [it.id, it]));
    const entries: CatalogEntry[] = [];

    for (const m of assetsData.models) {
      const isFlat = FLAT_CARD_MODELS.has(m.id);
      if (m.category === 'armor') {
        const linked = m.attachedTextures[0];
        const itemMeta = linked ? itemById.get(linked.itemId) : null;
        entries.push({
          key: `${m.id}::${linked?.itemId ?? 'base'}`,
          itemId: linked?.itemId ?? null,
          label: itemMeta?.displayNameVi || linked?.label || m.id,
          subLabel: m.id,
          category: 'armor',
          geoId: m.identifier,
          modelId: m.id,
          isFlatWeapon: false,
          isPairWeapon: false,
          fileName: m.fileName,
          relPath: m.relPath,
          downloadUrl: m.downloadUrl,
          iconUrl: itemMeta?.iconUrl ?? m.sampleTextureUrl,
          textureUrl: linked?.url ?? m.sampleTextureUrl,
          textureWidth: m.textureWidth,
          textureHeight: m.textureHeight,
          boneCount: m.boneCount,
          cubeCount: m.cubeCount,
          sizeBytes: m.sizeBytes,
          bones: m.bones as GeoBone[],
        });
      } else if (m.attachedTextures.length > 1 && m.category === 'weapon') {
        for (const t of m.attachedTextures) {
          const itemMeta = itemById.get(t.itemId);
          entries.push({
            key: `${m.id}::${t.itemId}`,
            itemId: t.itemId,
            label: itemMeta?.displayNameVi || t.label,
            subLabel: t.itemId,
            category: 'weapon',
            geoId: m.identifier,
            modelId: m.id,
            isFlatWeapon: isFlat,
            isPairWeapon: isDualWieldWeapon(t.itemId),
            fileName: m.fileName,
            relPath: m.relPath,
            downloadUrl: m.downloadUrl,
            iconUrl: itemMeta?.iconUrl ?? t.url,
            textureUrl: t.url,
            textureWidth: m.textureWidth,
            textureHeight: m.textureHeight,
            boneCount: m.boneCount,
            cubeCount: m.cubeCount,
            sizeBytes: m.sizeBytes,
            bones: m.bones as GeoBone[],
          });
        }
      } else if (m.category === 'entity') {
        const linked = m.attachedTextures[0];
        entries.push({
          key: `${m.id}::entity`,
          itemId: null,
          label: linked?.label || m.id.replace(/_/g, ' '),
          subLabel: m.identifier,
          category: 'entity',
          geoId: m.identifier,
          modelId: m.id,
          isFlatWeapon: false,
          isPairWeapon: false,
          fileName: m.fileName,
          relPath: m.relPath,
          downloadUrl: m.downloadUrl,
          iconUrl: linked?.iconUrl ?? m.sampleTextureUrl,
          textureUrl: linked?.url ?? m.sampleTextureUrl,
          textureWidth: m.textureWidth,
          textureHeight: m.textureHeight,
          boneCount: m.boneCount,
          cubeCount: m.cubeCount,
          sizeBytes: m.sizeBytes,
          bones: m.bones as GeoBone[],
        });
      } else {
        const linked = m.attachedTextures[0];
        const itemMeta = linked ? itemById.get(linked.itemId) : null;
        const isProp = m.category === 'equipment' && m.id !== 'weapon_kabutowari_hammer';
        entries.push({
          key: `${m.id}::default`,
          itemId: linked?.itemId ?? null,
          label: linked?.label || itemMeta?.displayNameVi || m.id.replace(/_/g, ' '),
          subLabel: m.id,
          category: isProp ? 'equipment' : m.category === 'weapon' || m.id === 'weapon_kabutowari_hammer' ? 'weapon' : 'equipment',
          geoId: m.identifier,
          modelId: m.id,
          isFlatWeapon: isFlat,
          isPairWeapon: isDualWieldWeapon(linked?.itemId),
          fileName: m.fileName,
          relPath: m.relPath,
          downloadUrl: m.downloadUrl,
          iconUrl: linked?.iconUrl ?? itemMeta?.iconUrl ?? m.sampleTextureUrl,
          textureUrl: linked?.url ?? m.sampleTextureUrl,
          textureWidth: m.textureWidth,
          textureHeight: m.textureHeight,
          boneCount: m.boneCount,
          cubeCount: m.cubeCount,
          sizeBytes: m.sizeBytes,
          bones: m.bones as GeoBone[],
        });
      }
    }
    return entries;
  }, []);

  const [selectedKey, setSelectedKey] = useState<string>(() => {
    if (initialGeoId) {
      const hit = catalog.find((e) => e.geoId === initialGeoId || e.itemId === initialGeoId);
      if (hit) return hit.key;
    }
    return (
      catalog.find((e) => e.modelId === 'armor_kage_cloak')?.key ??
      catalog.find((e) => e.modelId === 'armor_akatsuki_cloak')?.key ??
      catalog[0]?.key ??
      ''
    );
  });

  useEffect(() => {
    if (initialGeoId) {
      const hit = catalog.find((e) => e.geoId === initialGeoId || e.itemId === initialGeoId);
      if (hit) {
        setSelectedKey(hit.key);
        setShowMannequin(hit.category === 'armor');
        setDualWield(hit.isPairWeapon);
      }
    }
  }, [initialGeoId, catalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.label.toLowerCase().includes(q) ||
        entry.subLabel.toLowerCase().includes(q) ||
        entry.geoId.toLowerCase().includes(q)
      );
    });
  }, [catalog, query, category]);

  const selected = useMemo(
    () => catalog.find((e) => e.key === selectedKey) ?? filtered[0] ?? catalog[0] ?? null,
    [catalog, selectedKey, filtered]
  );

  const selectedIndex = useMemo(
    () => (selected ? filtered.findIndex((e) => e.key === selected.key) : -1),
    [filtered, selected]
  );

  const handleSelectEntry = (entry: CatalogEntry) => {
    setSelectedKey(entry.key);
    setShowMannequin(entry.category === 'armor');
    setDualWield(entry.isPairWeapon);
    setCameraPreset(null);
  };

  const handleStep = (delta: number) => {
    if (filtered.length === 0) return;
    const baseIdx = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIdx = (baseIdx + delta + filtered.length) % filtered.length;
    handleSelectEntry(filtered[nextIdx]);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') handleStep(1);
      if (e.key === 'ArrowLeft') handleStep(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const modelSpec = useMemo<GeoModelSpec | null>(() => {
    if (!selected) return null;
    const offhand = getAsymmetricOffhandConfig(selected.itemId);
    return {
      itemId: selected.itemId,
      modelId: selected.modelId,
      bones: selected.bones,
      textureUrl: selected.textureUrl,
      leftItemId: offhand?.leftItemId ?? null,
      leftTextureUrl: offhand?.leftTextureUrl ?? null,
      textureWidth: selected.textureWidth,
      textureHeight: selected.textureHeight,
    };
  }, [selected]);

  const applyPreset = (dir: 'iso' | 'front' | 'back' | 'side' | 'top') => {
    setAutoRotate(false);
    const centerY = selected?.category === 'armor' && showMannequin ? 16 : 11;
    const d = selected?.category === 'armor' ? 48 : dualWield ? 42 : 34;
    const target: [number, number, number] = [0, centerY, 0];
    let pos: [number, number, number] = [d * 0.62, centerY + d * 0.30, d * 0.85];
    if (dir === 'front') pos = [0, centerY + 2, d];
    if (dir === 'back') pos = [0, centerY + 2, -d];
    if (dir === 'side') pos = [d, centerY + 2, 0];
    if (dir === 'top') pos = [0, centerY + d * 1.15, 2];
    setCameraPreset({ position: pos, target, nonce: Date.now() });
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1600);
    } catch {
      setCopiedId(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Tổng hợp Mô hình 3D
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Dựng WebGL siêu mượt từ {assetsData.summary.models} tệp .geo.json · Vũ khí tự động đùn khối 3D thật · Kéo xoay 360°, phím ←/→ chuyển mẫu.
          </p>
        </div>

        {selected && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Mô hình trước"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-[#131922] border border-[#1F2937] text-xs font-medium text-slate-200 hover:bg-[#18202C] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Trước
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Mô hình tiếp theo"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-[#131922] border border-[#1F2937] text-xs font-medium text-slate-200 hover:bg-[#18202C] cursor-pointer"
            >
              Tiếp
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Full-Width 3D Stage */}
      {selected && (
        <section className="bg-[#131922] border border-[#1F2937] rounded-lg p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {selected.iconUrl && (
                <div className="w-10 h-10 rounded checker-bg border border-[#1F2937] flex items-center justify-center shrink-0 p-1">
                  <img
                    src={selected.iconUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 object-contain pixelated"
                  />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-50 truncate">{selected.label}</h2>
                <p className="text-xs text-slate-400 font-mono truncate">
                  {selected.geoId} · UV {selected.textureWidth}×{selected.textureHeight} · {selected.boneCount} xương ·{' '}
                  {selected.isFlatWeapon && extrudeWeapons ? 'Khối 3D đùn' : `${selected.cubeCount} khối`}
                  {selected.isPairWeapon ? ' · Cặp 2 tay' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(selected.geoId)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#18202C] border border-[#2B3748] text-xs font-medium text-slate-100 hover:bg-[#1F2937] cursor-pointer whitespace-nowrap"
              >
                {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId ? 'Đã chép' : 'Chép ID'}
              </button>
              <a
                href={selected.downloadUrl}
                download={selected.fileName}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#E14D2A] hover:bg-[#c94121] text-white text-xs font-semibold whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Tải .geo.json
              </a>
            </div>
          </div>

          <BedrockThreeViewport
            mode="model"
            model={modelSpec}
            showMannequin={showMannequin && selected.category === 'armor'}
            wireframe={wireframe}
            autoRotate={autoRotate}
            extrudeWeapons={extrudeWeapons}
            dualWield={selected.isFlatWeapon && dualWield}
            cameraPreset={cameraPreset}
            height={420}
            testId="model-3d-canvas"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ['iso', '3/4 Trước'],
                ['front', 'Trước'],
                ['back', 'Sau'],
                ['side', 'Bên hông'],
                ['top', 'Trên'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className="px-2.5 py-1.5 text-xs rounded bg-[#18202C] border border-[#2B3748] text-slate-200 hover:bg-[#1F2937] cursor-pointer whitespace-nowrap"
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selected.category === 'armor' && (
                <button
                  type="button"
                  onClick={() => setShowMannequin((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded border cursor-pointer transition-colors whitespace-nowrap ${
                    showMannequin
                      ? 'bg-[#E14D2A]/15 border-[#E14D2A] text-[#F97352]'
                      : 'bg-[#18202C] border-[#2B3748] text-slate-300 hover:text-white'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Mặc lên Ninja
                </button>
              )}

              {selected.isFlatWeapon && (
                <>
                  <button
                    type="button"
                    onClick={() => setExtrudeWeapons((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded border cursor-pointer transition-colors whitespace-nowrap ${
                      extrudeWeapons
                        ? 'bg-[#E14D2A]/15 border-[#E14D2A] text-[#F97352]'
                        : 'bg-[#18202C] border-[#2B3748] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    Khối 3D thật
                  </button>
                  <button
                    type="button"
                    onClick={() => setDualWield((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded border cursor-pointer transition-colors whitespace-nowrap ${
                      dualWield
                        ? 'bg-[#E14D2A]/15 border-[#E14D2A] text-[#F97352]'
                        : 'bg-[#18202C] border-[#2B3748] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5" />
                    Cặp 2 tay
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded border cursor-pointer transition-colors whitespace-nowrap ${
                  autoRotate
                    ? 'bg-[#E14D2A]/15 border-[#E14D2A] text-[#F97352]'
                    : 'bg-[#18202C] border-[#2B3748] text-slate-300 hover:text-white'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                Tự xoay
              </button>
              <button
                type="button"
                onClick={() => setWireframe((v) => !v)}
                className={`px-2.5 py-1.5 text-xs rounded border cursor-pointer transition-colors whitespace-nowrap ${
                  wireframe
                    ? 'bg-[#E14D2A]/15 border-[#E14D2A] text-[#F97352]'
                    : 'bg-[#18202C] border-[#2B3748] text-slate-300 hover:text-white'
                }`}
              >
                Khung lưới
              </button>
              <button
                type="button"
                onClick={() => setShowBones((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded border border-[#2B3748] bg-[#18202C] text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
              >
                Cấu trúc xương
                {showBones ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {showBones && (
            <div className="pt-3 border-t border-[#1F2937] overflow-x-auto">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono text-slate-400">{selected.relPath}</span>
                <span className="text-xs font-mono tabular-nums text-slate-500">{formatBytes(selected.sizeBytes)}</span>
              </div>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F2937] text-slate-500">
                    <th className="py-1.5 pr-3 font-medium">Xương</th>
                    <th className="py-1.5 px-3 font-medium">Xương cha</th>
                    <th className="py-1.5 px-3 font-medium text-right">Pivot</th>
                    <th className="py-1.5 pl-3 font-medium text-right">Số khối</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937]/60">
                  {selected.bones.map((bone) => (
                    <tr key={bone.name}>
                      <td className="py-1.5 pr-3 font-mono text-slate-200">{bone.name}</td>
                      <td className="py-1.5 px-3 font-mono text-slate-500">{bone.parent ?? 'root'}</td>
                      <td className="py-1.5 px-3 font-mono tabular-nums text-right text-slate-400">
                        {bone.pivot ? bone.pivot.join(', ') : '0, 0, 0'}
                      </td>
                      <td className="py-1.5 pl-3 font-mono tabular-nums text-right text-slate-300">
                        {bone.cubes?.length ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Searchable Visual Card Picker */}
      <section className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 p-1 rounded-md bg-[#131922] border border-[#1F2937]">
            {CATEGORY_TABS.map((tab) => {
              const count =
                tab.id === 'all'
                  ? catalog.length
                  : catalog.filter((e) => e.category === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id as typeof category)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    category === tab.id ? 'bg-[#E14D2A] text-white' : 'text-slate-400 hover:text-slate-100'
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
              placeholder="Tìm Samehada, Kiba, Kage..."
              aria-label="Tìm kiếm mô hình 3D"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[#131922] border border-[#1F2937] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#E14D2A]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-8 text-center text-sm text-slate-400">
            Không tìm thấy mô hình nào phù hợp.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
            {filtered.map((entry) => {
              const active = selected?.key === entry.key;
              return (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => handleSelectEntry(entry)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors cursor-pointer bg-[#131922] ${
                    active
                      ? 'border-[#E14D2A] ring-1 ring-[#E14D2A]/40 bg-[#18202C]'
                      : 'border-[#1F2937] hover:border-slate-500'
                  }`}
                >
                  <div className="w-10 h-10 rounded bg-[#0C1017] border border-[#1F2937] flex items-center justify-center shrink-0 p-1">
                    {entry.iconUrl ? (
                      <img
                        src={entry.iconUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-8 h-8 object-contain pixelated"
                      />
                    ) : (
                      <span className="text-[10px] font-mono text-slate-500">3D</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-100 truncate">{entry.label}</p>
                    <p className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                      {entry.subLabel}
                      {entry.isPairWeapon ? ' · 2 tay' : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
