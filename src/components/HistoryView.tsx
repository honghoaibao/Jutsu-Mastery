import { useMemo, useState } from 'react';
import { Check, Copy, FileArchive, History } from 'lucide-react';
import assetsData from '../data/generatedAssets.json';
import bundleData from '../data/generatedBundle.json';
import { parseMarkdownBlocks } from '../utils/assetUtils';

const TAG_FILTERS = ['Tất cả', 'Tính năng', 'Tài nguyên', 'Sửa lỗi', 'Đóng gói'];

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-[#0C1017] text-slate-200 font-mono text-[12px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function HistoryView() {
  const [selectedVersion, setSelectedVersion] = useState(assetsData.history[0]?.version ?? bundleData.version);
  const [tagFilter, setTagFilter] = useState('Tất cả');
  const [showFullChangelog, setShowFullChangelog] = useState(false);
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    if (tagFilter === 'Tất cả') return assetsData.history;
    return assetsData.history.filter((entry) => entry.tags.includes(tagFilter));
  }, [tagFilter]);

  const current = useMemo(
    () =>
      filtered.find((e) => e.version === selectedVersion) ??
      assetsData.history.find((e) => e.version === selectedVersion) ??
      filtered[0] ??
      null,
    [filtered, selectedVersion]
  );

  const blocks = useMemo(() => {
    const md = showFullChangelog ? assetsData.changelogMarkdown : current?.markdown ?? '';
    return parseMarkdownBlocks(md);
  }, [showFullChangelog, current]);

  const handleCopy = async () => {
    const text = showFullChangelog ? assetsData.changelogMarkdown : current?.markdown ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Lịch sử phiên bản (history/)
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Lưu trữ trực tiếp trong thư mục <span className="font-mono text-slate-200">/history/</span> của dự án và được đóng gói kèm trong file mã nguồn .zip.
          </p>
        </div>

        <a
          href={bundleData.sourceZipFile}
          download={bundleData.sourceZipFile.split('/').pop()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#E14D2A] hover:bg-[#c94121] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start"
        >
          <FileArchive className="w-4 h-4" />
          Tải mã nguồn kèm /history
        </a>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TAG_FILTERS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setTagFilter(tag)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                tagFilter === tag
                  ? 'bg-[#E14D2A] border-[#E14D2A] text-white'
                  : 'bg-[#131922] border-[#1F2937] text-slate-400 hover:text-slate-100'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowFullChangelog((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
            showFullChangelog
              ? 'bg-[#18202C] border-[#E14D2A] text-[#F97352]'
              : 'bg-[#131922] border-[#1F2937] text-slate-300 hover:text-white'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          {showFullChangelog ? 'Xem từng phiên bản' : 'Xem toàn bộ CHANGELOG.md'}
        </button>
      </div>

      {/* Main split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 space-y-2.5">
          {filtered.map((entry) => {
            const active = !showFullChangelog && current?.version === entry.version;
            return (
              <button
                key={entry.version}
                type="button"
                onClick={() => {
                  setShowFullChangelog(false);
                  setSelectedVersion(entry.version);
                }}
                className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer bg-[#131922] ${
                  active
                    ? 'border-[#E14D2A] ring-1 ring-[#E14D2A]/40'
                    : 'border-[#1F2937] hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-sm text-slate-50">v{entry.version}</span>
                  <span className="text-[11px] text-slate-400">
                    {entry.status === 'current' ? 'Hiện tại' : entry.date}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-200 leading-snug">{entry.title}</p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {entry.phase} · {entry.tags.join(' · ')}
                </p>
              </button>
            );
          })}
        </aside>

        <article className="lg:col-span-8 bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#1F2937]">
            <p className="text-xs font-mono text-slate-400">
              {showFullChangelog
                ? 'history/CHANGELOG.md'
                : `history/${current?.file ?? ''}`}
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#18202C] border border-[#2B3748] text-xs font-medium text-slate-200 hover:bg-[#1F2937] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Đã chép' : 'Chép Markdown'}
            </button>
          </div>

          <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
            {blocks.map((block, idx) => {
              if (block.type === 'h1') {
                return (
                  <h2 key={idx} className="text-xl font-bold text-slate-50 tracking-tight">
                    {renderInlineBold(block.text ?? '')}
                  </h2>
                );
              }
              if (block.type === 'h2') {
                return (
                  <h3 key={idx} className="text-base font-semibold text-slate-100 pt-2">
                    {renderInlineBold(block.text ?? '')}
                  </h3>
                );
              }
              if (block.type === 'h3') {
                return (
                  <h4 key={idx} className="text-sm font-semibold text-slate-200 pt-1">
                    {renderInlineBold(block.text ?? '')}
                  </h4>
                );
              }
              if (block.type === 'ul') {
                return (
                  <ul key={idx} className="list-disc pl-5 space-y-1.5 text-slate-300">
                    {(block.items ?? []).map((item, i) => (
                      <li key={i}>{renderInlineBold(item)}</li>
                    ))}
                  </ul>
                );
              }
              return <p key={idx}>{renderInlineBold(block.text ?? '')}</p>;
            })}
          </div>
        </article>
      </div>
    </div>
  );
}
