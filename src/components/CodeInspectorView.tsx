import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import bundleData from '../data/generatedBundle.json';

export function CodeInspectorView() {
  const [selectedPath, setSelectedPath] = useState(bundleData.files[5]?.path ?? bundleData.files[0].path);
  const [copied, setCopied] = useState(false);

  const activeFile = bundleData.files.find((f) => f.path === selectedPath) ?? bundleData.files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.path.split('/').pop() ?? 'file.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-50">Trình xem Mã nguồn Giai đoạn 6 &amp; 7</h1>
        <p className="mt-1 text-sm text-slate-400">
          Duyệt trực tiếp {bundleData.files.length} tệp chính đã đóng gói vào <span className="font-mono text-slate-200">{bundleData.mcaddonFile.split('/').pop()}</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1F2937] text-xs font-medium text-slate-400">
            Tệp trọng tâm ({bundleData.files.length})
          </div>
          <div className="max-h-[560px] overflow-y-auto divide-y divide-[#1F2937]/60">
            {bundleData.files.map((file) => {
              const active = file.path === activeFile.path;
              const slashIdx = file.path.lastIndexOf('/');
              const fileName = slashIdx >= 0 ? file.path.slice(slashIdx + 1) : file.path;
              const dirName = slashIdx >= 0 ? file.path.slice(0, slashIdx) : 'root';
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-4 py-2.5 transition-colors cursor-pointer ${
                    active ? 'bg-[#E14D2A]/12 text-white' : 'text-slate-300 hover:bg-[#18202C]'
                  }`}
                >
                  <p className="text-xs font-mono font-medium text-slate-100 truncate">{fileName}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate tabular-nums">
                    {dirName} · {file.size} bytes
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#1F2937]">
            <span className="text-xs font-mono text-slate-200 truncate">{activeFile.path}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-slate-100 cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Đã sao chép' : 'Sao chép'}
              </button>
              <button
                type="button"
                onClick={handleDownloadSingle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-slate-100 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Tải tệp
              </button>
            </div>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[560px] overflow-y-auto leading-relaxed bg-[#0C1017]">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
