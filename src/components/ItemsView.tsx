import { useMemo, useState } from 'react';
import { Box, Check, Copy, LayoutGrid, List, Search } from 'lucide-react';
import assetsData from '../data/generatedAssets.json';
import { getItemCategoryLabel } from '../utils/assetUtils';

interface ItemsViewProps {
  onOpenModel?: (geoId: string) => void;
}

const ITEM_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'weapon', label: 'Vũ khí' },
  { id: 'armor', label: 'Giáp & Trang phục' },
  { id: 'akatsuki_ring', label: 'Nhẫn Akatsuki' },
  { id: 'special', label: 'Cuộn & Đạo cụ' },
  { id: 'consumable', label: 'Ẩm thực & Đan' },
  { id: 'material', label: 'Nguyên liệu' },
  { id: 'currency', label: 'Tiền Ryo' },
];

export function ItemsView({ onOpenModel }: ItemsViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedId, setSelectedId] = useState<string>(
    assetsData.items.find((i) => i.id === 'samehada')?.id ?? assetsData.items[0]?.id ?? ''
  );
  const [copiedCmd, setCopiedCmd] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assetsData.items.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.displayNameVi.toLowerCase().includes(q) ||
        item.displayNameEn.toLowerCase().includes(q) ||
        item.identifier.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const selected = useMemo(
    () =>
      filtered.find((i) => i.id === selectedId) ??
      assetsData.items.find((i) => i.id === selectedId) ??
      filtered[0] ??
      null,
    [filtered, selectedId]
  );

  const handleCopy = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1600);
    } catch {
      setCopiedCmd(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Tổng hợp Vật phẩm
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {assetsData.summary.items} vật phẩm trong Naruto_BP/items · Tra cứu chỉ số, sao chép lệnh /give và nhảy thẳng sang mô hình 3D.
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-md bg-[#131922] border border-[#1F2937] self-start">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'grid' ? 'bg-[#1F2937] text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Lưới
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'table' ? 'bg-[#1F2937] text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Bảng
          </button>
        </div>
      </div>

      {/* Search & Category Tabs */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên tiếng Việt, tiếng Anh hoặc naruto:id..."
            aria-label="Tìm kiếm vật phẩm"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[#131922] border border-[#1F2937] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#E14D2A]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ITEM_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? assetsData.items.length
                : assetsData.items.filter((i) => i.category === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  category === tab.id
                    ? 'bg-[#E14D2A] border-[#E14D2A] text-white'
                    : 'bg-[#131922] border-[#1F2937] text-slate-400 hover:text-slate-100 hover:border-slate-500'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Content + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          {filtered.length === 0 ? (
            <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-10 text-center">
              <p className="text-sm text-slate-300">Không có vật phẩm nào khớp với từ khóa.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
                className="mt-3 px-3.5 py-2 text-xs font-medium rounded-md bg-[#18202C] border border-[#2B3748] text-slate-100 hover:bg-[#1F2937] cursor-pointer"
              >
                Đặt lại bộ lọc
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filtered.map((item) => {
                const active = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-colors cursor-pointer bg-[#131922] ${
                      active
                        ? 'border-[#E14D2A] ring-1 ring-[#E14D2A]/40'
                        : 'border-[#1F2937] hover:border-slate-500'
                    }`}
                  >
                    <div className="w-12 h-12 rounded bg-[#0C1017] border border-[#1F2937] flex items-center justify-center shrink-0 p-1.5">
                      {item.iconUrl ? (
                        <img
                          src={item.iconUrl}
                          alt={item.displayNameVi}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-9 h-9 object-contain pixelated"
                        />
                      ) : (
                        <Box className="w-5 h-5 text-slate-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-100 truncate">{item.displayNameVi}</p>
                      <p className="text-xs text-slate-500 font-mono truncate">{item.identifier}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                        {item.damage !== null
                          ? `Sát thương ${item.damage}`
                          : item.protection !== null
                          ? `Giáp +${item.protection}`
                          : item.nutrition !== null
                          ? `Hồi đói +${item.nutrition}`
                          : `Xếp chồng ×${item.maxStackSize}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1F2937] text-xs text-slate-400">
                      <th className="py-2.5 px-4 font-medium">Vật phẩm</th>
                      <th className="py-2.5 px-3 font-medium">Nhóm</th>
                      <th className="py-2.5 px-3 font-medium text-right">Sát thương</th>
                      <th className="py-2.5 px-4 font-medium text-right">Độ bền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F2937]/70">
                    {filtered.map((item) => {
                      const active = selected?.id === item.id;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setSelectedId(item.id)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-[#E14D2A]/10' : 'hover:bg-[#18202C]/70'
                          }`}
                        >
                          <td className="py-2 px-4">
                            <div className="flex items-center gap-2.5">
                              {item.iconUrl && (
                                <img
                                  src={item.iconUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 object-contain pixelated shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="text-slate-100 font-medium truncate">{item.displayNameVi}</p>
                                <p className="text-xs text-slate-500 font-mono truncate">{item.id}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-xs text-slate-400 whitespace-nowrap">
                            {getItemCategoryLabel(item.category)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-200">
                            {item.damage ?? '—'}
                          </td>
                          <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-300">
                            {item.durability ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Sticky detail panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 bg-[#131922] border border-[#1F2937] rounded-lg p-5 space-y-5">
          {selected ? (
            <>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-md checker-bg border border-[#1F2937] flex items-center justify-center shrink-0 p-2">
                  {selected.iconUrl ? (
                    <img
                      src={selected.iconUrl}
                      alt={selected.displayNameVi}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 object-contain pixelated"
                    />
                  ) : (
                    <Box className="w-7 h-7 text-slate-600" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">{getItemCategoryLabel(selected.category)}</p>
                  <h2 className="text-base font-bold text-slate-50 leading-snug">{selected.displayNameVi}</h2>
                  <p className="text-xs text-slate-500 font-mono truncate mt-0.5">{selected.displayNameEn}</p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs border-y border-[#1F2937] py-4">
                <div>
                  <dt className="text-slate-500">Identifier</dt>
                  <dd className="text-slate-200 font-mono mt-0.5 break-all">{selected.identifier}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Xếp chồng tối đa</dt>
                  <dd className="text-slate-200 font-mono tabular-nums mt-0.5">{selected.maxStackSize}</dd>
                </div>
                {selected.damage !== null && (
                  <div>
                    <dt className="text-slate-500">Sát thương cơ bản</dt>
                    <dd className="text-[#F97352] font-mono tabular-nums font-semibold mt-0.5">+{selected.damage}</dd>
                  </div>
                )}
                {selected.durability !== null && (
                  <div>
                    <dt className="text-slate-500">Độ bền</dt>
                    <dd className="text-slate-200 font-mono tabular-nums mt-0.5">{selected.durability}</dd>
                  </div>
                )}
                {selected.wearableSlot && (
                  <div>
                    <dt className="text-slate-500">Vị trí mặc</dt>
                    <dd className="text-slate-200 font-mono mt-0.5">{selected.wearableSlot}</dd>
                  </div>
                )}
                {selected.protection !== null && (
                  <div>
                    <dt className="text-slate-500">Phòng thủ</dt>
                    <dd className="text-emerald-400 font-mono tabular-nums mt-0.5">+{selected.protection}</dd>
                  </div>
                )}
                {selected.nutrition !== null && (
                  <div>
                    <dt className="text-slate-500">Dinh dưỡng</dt>
                    <dd className="text-amber-300 font-mono tabular-nums mt-0.5">+{selected.nutrition}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-500">Tệp JSON</dt>
                  <dd className="text-slate-300 font-mono mt-0.5 truncate">{selected.fileName}</dd>
                </div>
              </dl>

              {selected.customComponents.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-400">Custom Components (Script 2.6.0)</p>
                  <div className="space-y-1">
                    {selected.customComponents.map((comp) => (
                      <code
                        key={comp}
                        className="block px-2.5 py-1.5 rounded bg-[#0C1017] border border-[#1F2937] text-xs font-mono text-slate-300 break-all"
                      >
                        {comp}
                      </code>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs text-slate-400">Lệnh nhận vật phẩm</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 min-w-0 truncate px-2.5 py-2 rounded bg-[#0C1017] border border-[#1F2937] text-xs font-mono text-slate-200">
                    {selected.giveCommand}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(selected.giveCommand)}
                    aria-label="Sao chép lệnh give"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#18202C] border border-[#2B3748] text-xs font-medium text-slate-100 hover:bg-[#1F2937] cursor-pointer shrink-0"
                  >
                    {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCmd ? 'Đã chép' : 'Chép'}
                  </button>
                </div>
              </div>

              {selected.attachableGeoId && onOpenModel && (
                <button
                  type="button"
                  onClick={() => onOpenModel(selected.attachableGeoId!)}
                  className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-md bg-[#E14D2A] hover:bg-[#c94121] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Box className="w-4 h-4" />
                  Xem mô hình 3D liên kết
                </button>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-400">Chọn một vật phẩm để xem chi tiết.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
