import { useState } from 'react';
import { Check, CheckCircle2, Copy } from 'lucide-react';
import { SCHEMA_CHECKS, TEST_COMMANDS } from '../data/jutsusCatalog';

export function CommandsSchemaView() {
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      setTimeout(() => setCopiedCmd(null), 1500);
    } catch {
      setCopiedCmd(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-50">Lệnh Test &amp; Kiểm chuẩn Bedrock 26.10</h1>
        <p className="mt-1 text-sm text-slate-400">
          Các lệnh <span className="font-mono text-slate-200">/scriptevent</span> dành cho Operator để kiểm thử nhanh mọi hệ thống Giai đoạn 6, 7 &amp; 8 trong thế giới Minecraft Bedrock 26.10.
        </p>
      </div>

      <section className="bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1F2937]">
          <h2 className="text-sm font-semibold text-slate-100">Danh sách lệnh kiểm thử (Operator)</h2>
        </div>
        <div className="divide-y divide-[#1F2937]/70">
          {TEST_COMMANDS.map((item) => (
            <div key={item.cmd} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-xs sm:text-sm text-slate-100 break-all">{item.cmd}</p>
                <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => copyCommand(item.cmd)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-slate-100 shrink-0 self-start sm:self-center cursor-pointer whitespace-nowrap"
              >
                {copiedCmd === item.cmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCmd === item.cmd ? 'Đã chép' : 'Sao chép'}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1F2937]">
          <h2 className="text-sm font-semibold text-slate-100">Kết quả kiểm chuẩn Schema Bedrock 26.10</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1F2937] text-xs text-slate-400">
                <th className="py-2.5 px-5 font-medium">Tiêu chí</th>
                <th className="py-2.5 px-5 font-medium">Giá trị</th>
                <th className="py-2.5 px-5 font-medium">Ghi chú</th>
                <th className="py-2.5 px-5 font-medium text-right">Kết quả</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]/70">
              {SCHEMA_CHECKS.map((row) => (
                <tr key={row.rule}>
                  <td className="py-2.5 px-5 font-medium text-slate-100 whitespace-nowrap">{row.rule}</td>
                  <td className="py-2.5 px-5 font-mono text-xs text-sky-400 whitespace-nowrap tabular-nums">{row.value}</td>
                  <td className="py-2.5 px-5 text-xs text-slate-400">{row.note}</td>
                  <td className="py-2.5 px-5 text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Đạt
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
