import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import assetsData from '../data/generatedAssets.json';
import { formatBytes, getTextureCategoryLabel } from '../utils/assetUtils';

type TextureBackdrop = 'checker' | 'dark' | 'light';
type TextureTileSize = 'sm' | 'md' | 'lg';

const CATEGORY_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'items', label: 'Vật phẩm' },
  { id: 'armor', label: 'Giáp & Trang phục' },
  { id: 'entity', label: 'Thực thể & Skin' },
  { id: 'blocks', label: 'Khối' },
  { id: 'other', label: 'Khác' },
];

export function TexturesView() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [backdrop, setBackdrop] = useState<TextureBackdrop>('checker');
  const [tileSize, setTileSize] = useState<TextureTileSize>('md');
  const [selectedId, setSelectedId] = useState<string>(assetsData.textures[0]?.id ?? '');
  const [copiedPath, setCopiedPath] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assetsData.textures.filter((tex) => {
      if (category !== 'all' && tex.category !== category) return false;
      if (!q) return true;
      return (
        tex.name.toLowerCase().includes(q) ||
        tex.relPath.toLowerCase().includes(q) ||
        tex.usedBy.some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const selected = useMemo(
    () =>
      filtered.find((t) => t.id === selectedId) ??
      filtered[0] ??
      assetsData.textures.find((t) => t.id === selectedId) ??
      null,
    [filtered, selectedId]
  );

  const backdropClass =
    backdrop === 'checker'
      ? 'checker-bg'
      : backdrop === 'light'
      ? 'bg-slate-200'
      : 'bg-[#0C1017]';

  const gridClass =
    tileSize === 'sm'
      ? 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-7'
      : tileSize === 'lg'
      ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
      : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-5';

  const imgBoxClass =
    tileSize === 'sm' ? 'h-16' : tileSize === 'lg' ? 'h-32' : 'h-24';

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1600);
    } catch {
      setCopiedPath(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Tổng hợp Texture
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {assetsData.summary.textures} ảnh PNG gốc từ Naruto_RP/textures · Hiển thị pixel sắc nét kèm công cụ kiểm tra nền trong suốt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-md bg-[#131922] border border-[#1F2937]" role="group" aria-label="Nền xem texture">
            {([
              ['checker', 'Ô caro'],
              ['dark', 'Tối'],
              ['light', 'Sáng'],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setBackdrop(val)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  backdrop === val ? 'bg-[#1F2937] text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-0.5 rounded-md bg-[#131922] border border-[#1F2937]" role="group" aria-label="Cỡ ô hiển thị">
            {([
              ['sm', 'Nhỏ'],
              ['md', 'Vừa'],
              ['lg', 'Lớn'],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTileSize(val)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  tileSize === val ? 'bg-[#1F2937] text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên texture, đường dẫn, vật phẩm..."
            aria-label="Tìm kiếm texture"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[#131922] border border-[#1F2937] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#E14D2A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#131922] border border-[#1F2937]">
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? assetsData.textures.length
                : assetsData.textures.filter((t) => t.category === tab.id).length;
            if (tab.id !== 'all' && count === 0) return null;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  category === tab.id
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

      {/* Main split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          {filtered.length === 0 ? (
            <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-10 text-center">
              <p className="text-sm text-slate-300">Không tìm thấy texture phù hợp.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
                className="mt-3 px-3.5 py-2 text-xs font-medium rounded-md bg-[#18202C] border border-[#2B3748] text-slate-100 hover:bg-[#1F2937] cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <div className={`grid ${gridClass} gap-3`}>
              {filtered.map((tex) => {
                const active = selected?.id === tex.id;
                return (
                  <button
                    key={tex.id}
                    type="button"
                    onClick={() => setSelectedId(tex.id)}
                    className={`text-left rounded-lg border overflow-hidden transition-colors cursor-pointer bg-[#131922] ${
                      active
                        ? 'border-[#E14D2A] ring-1 ring-[#E14D2A]/40'
                        : 'border-[#1F2937] hover:border-slate-500'
                    }`}
                  >
                    <div className={`${imgBoxClass} ${backdropClass} flex items-center justify-center p-2.5`}>
                      <img
                        src={tex.url}
                        alt={tex.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="max-h-full max-w-full object-contain pixelated"
                      />
                    </div>
                    <div className="p-2.5 border-t border-[#1F2937]">
                      <p className="text-xs font-medium text-slate-100 truncate font-mono">{tex.name}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                        {tex.width}×{tex.height} · {formatBytes(tex.sizeBytes)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Detail Inspector */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
          {selected ? (
            <>
              <div className={`h-56 ${backdropClass} flex items-center justify-center p-6 border-b border-[#1F2937]`}>
                <img
                  src={selected.url}
                  alt={`Xem trước texture ${selected.name}`}
                  referrerPolicy="no-referrer"
                  className="max-h-40 max-w-full object-contain pixelated"
                />
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <p className="text-xs text-slate-400">
                    {getTextureCategoryLabel(selected.category)}
                    <span className="mx-1.5">·</span>
                    <span className="font-mono tabular-nums">{selected.width}×{selected.height} px</span>
                  </p>
                  <h2 className="mt-1 text-base font-semibold text-slate-50 font-mono break-all">
                    {selected.fileName}
                  </h2>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs border-y border-[#1F2937] py-3">
                  <div>
                    <dt className="text-slate-500">Dung lượng</dt>
                    <dd className="text-slate-200 font-mono tabular-nums mt-0.5">{formatBytes(selected.sizeBytes)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Độ sâu màu</dt>
                    <dd className="text-slate-200 font-mono tabular-nums mt-0.5">
                      {selected.bitDepth}-bit (type {selected.colorType})
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1.5">
                  <p className="text-xs text-slate-400">Đường dẫn trong gói</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 min-w-0 truncate px-2.5 py-1.5 rounded bg-[#0C1017] border border-[#1F2937] text-xs font-mono text-slate-300">
                      {selected.relPath}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(selected.packTexturePath)}
                      aria-label="Sao chép đường dẫn texture"
                      className="p-2 rounded bg-[#18202C] border border-[#2B3748] text-slate-200 hover:bg-[#1F2937] cursor-pointer shrink-0"
                    >
                      {copiedPath ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {selected.usedBy.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">Sử dụng bởi</p>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {selected.usedBy.join(' · ')}
                    </p>
                  </div>
                )}

                <a
                  href={selected.url}
                  download={selected.fileName}
                  className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-md bg-[#E14D2A] hover:bg-[#c94121] text-white text-sm font-semibold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Tải xuống PNG
                </a>
              </div>
            </>
          ) : (
            <div className="p-6 text-sm text-slate-400">Chọn một texture để xem chi tiết.</div>
          )}
        </aside>
      </div>
    </div>
  );
}
