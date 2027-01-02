import { useState, type MouseEvent } from 'react';
import { Download, ExternalLink, FileArchive, CheckCircle2, ArrowRight, Image as ImageIcon, Package, Box, Film, History, Sparkles, Users, BookOpen } from 'lucide-react';
import { SITE_SUMMARY } from '../data/siteSummary';
import { ROADMAP_PHASES } from '../data/jutsusCatalog';
import { downloadPackFile } from '../utils/downloadFile';

interface OverviewViewProps {
  onNavigate: (
    tab: 'simulator' | 'jutsus' | 'inspector' | 'commands' | 'textures' | 'items' | 'models' | 'entities' | 'animations' | 'vfx' | 'history'
  ) => void;
}

function formatKb(bytes: number): string {
  return `${Math.round(bytes / 1024)} KB`;
}

export function OverviewView({ onNavigate }: OverviewViewProps) {
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const handleDownload = async (
    e: MouseEvent<HTMLAnchorElement>,
    key: string,
    url: string,
    filename: string
  ) => {
    e.preventDefault();
    if (downloadingKey) return;
    setDownloadingKey(key);
    try {
      await downloadPackFile(url, filename);
    } finally {
      setDownloadingKey(null);
    }
  };

  const highlights = [
    {
      title: '10 Boss Akatsuki (3 Phase & 30 Nhẫn Thuật)',
      detail: 'Pain, Konan, Itachi, Kisame, Deidara, Sasori, Hidan, Kakuzu, Zetsu & Obito — mỗi boss 3 chiêu riêng có cảnh báo tụ ấn, hồi chiêu, Kamui, phản đòn Jashin & gọi White Zetsu.',
    },
    {
      title: '10 Mô hình 3D điêu khắc & Skin Ultra-HD 512×512',
      detail: 'Áo choàng mây đỏ cổ cao 3 mặt cắt UV chuẩn xác (chống lem viền), kèm Rinnegan/Sharingan chi tiết, cánh giấy Konan, đao Samehada, lưỡi hái Hidan, 4 mặt nạ Kakuzu & mặt nạ xoáy Obito.',
    },
    {
      title: 'Rơi 10 Nhẫn Akatsuki, DNA & Vật phẩm hiếm',
      detail: 'Khớp 1-1 với 10 chiếc nhẫn sẵn có, bảo đảm dna_sample, Ryo, vải Akatsuki và đồ hiếm (Rinnegan Cổ, Samehada, Lưỡi hái Hidan, Mặt nạ Obito) + mở linh hồn Edo.',
    },
    {
      title: 'Tích hợp La bàn, Cuộn Triệu Hồi & HUD',
      detail: 'Dùng La bàn dò Boss gần nhất, Cuộn Triệu Hồi mở Đấu Trường 10 Boss (tích hợp trong Cuộn Bí Kíp), theo dõi tiến độ Akatsuki X/10 ngay trên Sidebar.',
    },
  ];

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#131922] border border-[#1F2937] rounded-lg p-6 md:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs text-slate-400 mb-2">
              Giai đoạn {SITE_SUMMARY.phaseNumber} hoàn tất · Nâng cấp từ v{SITE_SUMMARY.previousVersion} lên v{SITE_SUMMARY.version} · Minecraft Bedrock 26.10
            </p>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-50 leading-tight max-w-2xl" style={{ textWrap: 'balance' }}>
              Naruto Shippuden Add-on v{SITE_SUMMARY.version}
            </h1>
            <p className="mt-3 text-sm md:text-[15px] text-slate-300 leading-relaxed max-w-2xl">
              Đã đóng gói sạch chuẩn Minecraft Bedrock: gói gộp <span className="font-mono text-slate-100">.mcaddon</span> (chỉ gồm <span className="font-mono text-slate-100">Naruto_BP</span> và <span className="font-mono text-slate-100">Naruto_RP</span> ở gốc) cùng 2 gói <span className="font-mono text-slate-100">.mcpack</span> tách rời để nhập trực tiếp trên mọi thiết bị.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <a
              href={SITE_SUMMARY.mcaddonFile}
              download={SITE_SUMMARY.mcaddonFile.split('/').pop()}
              onClick={(e) =>
                handleDownload(
                  e,
                  'mcaddon',
                  SITE_SUMMARY.mcaddonFile,
                  SITE_SUMMARY.mcaddonFile.split('/').pop() ?? `naruto_v${SITE_SUMMARY.version}.mcaddon`
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#E14D2A] hover:bg-[#c94121] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {downloadingKey === 'mcaddon'
                ? 'Đang tải .mcaddon...'
                : `Tải .mcaddon (${formatKb(SITE_SUMMARY.mcaddonSizeBytes)})`}
            </a>
            <a
              href={SITE_SUMMARY.bpMcpackFile}
              download={SITE_SUMMARY.bpMcpackFile.split('/').pop()}
              onClick={(e) =>
                handleDownload(
                  e,
                  'bp',
                  SITE_SUMMARY.bpMcpackFile,
                  SITE_SUMMARY.bpMcpackFile.split('/').pop() ?? `naruto_bp_v${SITE_SUMMARY.version}.mcpack`
                )
              }
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#F97352]" />
              {downloadingKey === 'bp'
                ? 'Đang tải BP...'
                : `BP .mcpack (${formatKb(SITE_SUMMARY.bpMcpackSizeBytes)})`}
            </a>
            <a
              href={SITE_SUMMARY.rpMcpackFile}
              download={SITE_SUMMARY.rpMcpackFile.split('/').pop()}
              onClick={(e) =>
                handleDownload(
                  e,
                  'rp',
                  SITE_SUMMARY.rpMcpackFile,
                  SITE_SUMMARY.rpMcpackFile.split('/').pop() ?? `naruto_rp_v${SITE_SUMMARY.version}.mcpack`
                )
              }
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#F97352]" />
              {downloadingKey === 'rp'
                ? 'Đang tải RP...'
                : `RP .mcpack (${formatKb(SITE_SUMMARY.rpMcpackSizeBytes)})`}
            </a>
            <a
              href={SITE_SUMMARY.sourceZipFile}
              download={SITE_SUMMARY.sourceZipFile.split('/').pop()}
              onClick={(e) =>
                handleDownload(
                  e,
                  'zip',
                  SITE_SUMMARY.sourceZipFile,
                  SITE_SUMMARY.sourceZipFile.split('/').pop() ?? `naruto_source_v${SITE_SUMMARY.version}.zip`
                )
              }
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileArchive className="w-4 h-4" />
              Mã nguồn .zip
            </a>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-md text-slate-300 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mở mô phỏng
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#131922] border border-[#1F2937] rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Tải lên GitHub Repository</h2>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Tải file <span className="font-mono text-slate-300">.mcaddon</span> ở bên cạnh, sau đó kéo thả lên trang upload GitHub của bạn:
            </p>
            <div className="mt-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded border border-[#1F2937] overflow-hidden bg-[#0C1017] shrink-0">
                <img src="/pack_icon_bp.png" alt="Icon Behavior Pack Naruto Shippuden" className="w-full h-full object-cover" />
              </div>
              <div className="w-12 h-12 rounded border border-[#1F2937] overflow-hidden bg-[#0C1017] shrink-0">
                <img src="/pack_icon_rp.png" alt="Icon Resource Pack Naruto Shippuden" className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-200 truncate">BP + RP Icon 256px</p>
                <p className="text-xs text-slate-400 font-mono">v{SITE_SUMMARY.version} · 26.10</p>
              </div>
            </div>
          </div>

          <a
            href="https://github.com/honghoaibao/naruto_shippuden_bedrock/upload"
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-md border border-[#2B3748] hover:border-slate-500 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap"
          >
            Mở trang upload GitHub
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[#1F2937] rounded-lg bg-[#131922] divide-y lg:divide-y-0 lg:divide-x divide-[#1F2937]">
        {[
          { label: 'Tổng Nhẫn thuật', value: `${SITE_SUMMARY.totalJutsus}`, sub: '+10 Boss Akatsuki 3 Phase' },
          { label: 'Tệp Script JS', value: `${SITE_SUMMARY.jsCount}`, sub: `${SITE_SUMMARY.importCount} import hợp lệ` },
          { label: 'Tệp JSON', value: `${SITE_SUMMARY.jsonCount}`, sub: '0 lỗi cú pháp' },
          { label: 'Dung lượng .mcaddon', value: formatKb(SITE_SUMMARY.mcaddonSizeBytes), sub: 'BP + RP sạch ở gốc' },
        ].map((stat) => (
          <div key={stat.label} className="p-5">
            <p className="text-xs text-slate-400">{stat.label}</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-50 font-mono tabular-nums">{stat.value}</p>
            <p className="mt-0.5 text-xs text-slate-500">{stat.sub}</p>
          </div>
        ))}
      </section>

      <section>
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-semibold text-slate-100">Kho tài nguyên & Lịch sử</h2>
          <span className="text-xs text-slate-400">Truy cập nhanh</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { id: 'entities' as const, label: 'Thực thể & NPC', count: `${SITE_SUMMARY.counts.entities} mẫu`, sub: '10 Boss, 6 NPC, Zetsu & Edo', icon: Users },
            { id: 'textures' as const, label: 'Texture', count: `${SITE_SUMMARY.counts.textures} ảnh`, sub: 'Gồm 18 skin entity HD', icon: ImageIcon },
            { id: 'items' as const, label: 'Vật phẩm', count: `${SITE_SUMMARY.counts.items} mục`, sub: 'Chỉ số & lệnh /give', icon: Package },
            { id: 'models' as const, label: 'Mô hình 3D', count: `${SITE_SUMMARY.counts.models} mẫu`, sub: 'Xem xoay .geo.json', icon: Box },
            { id: 'animations' as const, label: 'Animation', count: `${SITE_SUMMARY.counts.animations} clip`, sub: 'Phát trực tiếp trên rig', icon: Film },
            { id: 'vfx' as const, label: 'Hiệu ứng 3D', count: `${SITE_SUMMARY.counts.vfx} hiệu ứng`, sub: 'Hạt, chiêu thức & SFX', icon: Sparkles },
            { id: 'jutsus' as const, label: 'Nhẫn thuật', count: `${SITE_SUMMARY.totalJutsus} chiêu`, sub: '5 nguyên tố & Huyết kế', icon: BookOpen },
            { id: 'history' as const, label: 'Lịch sử', count: `${SITE_SUMMARY.counts.historyVersions} bản`, sub: 'Thư mục /history/', icon: History },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="text-left bg-[#131922] border border-[#1F2937] hover:border-[#E14D2A] rounded-lg p-4 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className="w-4 h-4 text-slate-400 group-hover:text-[#F97352] transition-colors" />
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">{card.count}</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-100">{card.label}</p>
                <p className="mt-0.5 text-xs text-slate-500">{card.sub}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-slate-100 mb-4">Nội dung chính Giai đoạn {SITE_SUMMARY.phaseNumber}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {highlights.map((item) => (
            <div key={item.title} className="bg-[#131922] border border-[#1F2937] rounded-lg p-5">
              <h3 className="text-sm font-semibold text-slate-100">{item.title}</h3>
              <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-semibold text-slate-100">Lộ trình 12 Giai đoạn</h2>
          <span className="text-xs text-slate-400 font-mono tabular-nums">{SITE_SUMMARY.phaseNumber} / {SITE_SUMMARY.totalPhases} hoàn tất</span>
        </div>
        <div className="bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1F2937] text-xs text-slate-400">
                  <th className="py-2.5 px-4 font-medium w-20">Giai đoạn</th>
                  <th className="py-2.5 px-4 font-medium">Nội dung</th>
                  <th className="py-2.5 px-4 font-medium text-right w-36">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70">
                {ROADMAP_PHASES.map((phase) => (
                  <tr
                    key={phase.num}
                    className={phase.status === 'current' ? 'bg-[#E14D2A]/8' : 'hover:bg-[#18202C]/60 transition-colors'}
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-300">GĐ {phase.num}</td>
                    <td className="py-2.5 px-4 text-slate-200">{phase.title}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {phase.status === 'done' && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã xong
                        </span>
                      )}
                      {phase.status === 'current' && (
                        <span className="text-xs font-semibold text-[#F97352]">Vừa hoàn tất</span>
                      )}
                      {phase.status === 'next' && (
                        <span className="text-xs text-amber-400">Kế tiếp</span>
                      )}
                      {phase.status === 'planned' && (
                        <span className="text-xs text-slate-500">Dự kiến</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
