import { useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { ELEMENT_LABELS, JUTSUS_CATALOG, RANK_NAMES } from '../data/jutsusCatalog';

interface JutsuCatalogViewProps {
  onPreviewVfx?: (jutsuId: string) => void;
}

export function JutsuCatalogView({ onPreviewVfx }: JutsuCatalogViewProps) {
  const [query, setQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<'all' | '5' | '6'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return JUTSUS_CATALOG.filter((j) => {
      if (phaseFilter !== 'all' && String(j.phase) !== phaseFilter) return false;
      if (!q) return true;
      return (
        j.name.toLowerCase().includes(q) ||
        j.id.toLowerCase().includes(q) ||
        j.category.toLowerCase().includes(q) ||
        j.desc.toLowerCase().includes(q)
      );
    });
  }, [query, phaseFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-50">Bách khoa 52 Nhẫn thuật</h1>
        <p className="mt-1 text-sm text-slate-400">
          26 chiêu nền tảng (Giai đoạn 5) kết hợp 26 chiêu Huyết Kế, Susanoo, Uế Thổ, Bát Môn, Ảo/Y thuật &amp; 6 chiêu gia tộc (Giai đoạn 6).
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Tìm kiếm Nhẫn thuật"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên, mã chiêu, hệ hoặc mô tả..."
            className="w-full pl-9 pr-3 py-2 rounded-md bg-[#131922] border border-[#1F2937] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#E14D2A]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#131922] border border-[#1F2937] rounded-lg self-start">
          {[
            { id: 'all', label: 'Tất cả (52)' },
            { id: '6', label: 'GĐ 6 mới (26)' },
            { id: '5', label: 'GĐ 5 (26)' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setPhaseFilter(btn.id as 'all' | '5' | '6')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                phaseFilter === btn.id ? 'bg-[#E14D2A] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-300">Không tìm thấy Nhẫn thuật nào khớp với “{query}”.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setPhaseFilter('all');
              }}
              className="mt-3 px-4 py-2 text-xs font-medium rounded-md bg-[#18202C] border border-[#2B3748] text-slate-100 hover:bg-[#1F2937] cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1F2937] text-xs text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Nhẫn thuật</th>
                  <th className="py-2.5 px-4 font-medium">Nhóm / Hệ</th>
                  <th className="py-2.5 px-4 font-medium text-right">Chakra</th>
                  <th className="py-2.5 px-4 font-medium text-right">CD</th>
                  <th className="py-2.5 px-4 font-medium text-right">DMG</th>
                  <th className="py-2.5 px-4 font-medium">Yêu cầu</th>
                  <th className="py-2.5 px-4 font-medium text-right">GĐ</th>
                  {onPreviewVfx && <th className="py-2.5 px-4 font-medium text-right">Hiệu ứng</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70">
                {filtered.map((j) => (
                  <tr key={j.id} className="hover:bg-[#18202C]/60 transition-colors">
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-slate-100">{j.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5 max-w-md">{j.desc}</p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {j.category} · {ELEMENT_LABELS[j.element] ?? j.element}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-400">{j.cost}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">{j.cooldownSec}s</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-400">{j.damage > 0 ? j.damage : '—'}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-300 whitespace-nowrap">{RANK_NAMES[j.minRank]}</td>
                    <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums text-slate-300">
                      {j.phase === 6 ? <span className="text-[#F97352]">GĐ 6</span> : 'GĐ 5'}
                    </td>
                    {onPreviewVfx && (
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPreviewVfx(j.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#18202C] border border-[#2B3748] hover:border-[#E14D2A] text-xs text-slate-200 hover:text-white cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3 text-[#F97352]" />
                          Xem VFX
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
