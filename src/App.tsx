import { lazy, Suspense, useState } from 'react';
import {
  BookOpen,
  Box,
  Code2,
  Download,
  Film,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  Menu,
  Package,
  Sliders,
  Sparkles,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { SITE_SUMMARY } from './data/siteSummary';
import { downloadPackFile } from './utils/downloadFile';
import { OverviewView } from './components/OverviewView';

const HistoryView = lazy(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const TexturesView = lazy(() =>
  import('./components/TexturesView').then((m) => ({ default: m.TexturesView }))
);
const ItemsView = lazy(() =>
  import('./components/ItemsView').then((m) => ({ default: m.ItemsView }))
);
const Models3DView = lazy(() =>
  import('./components/Models3DView').then((m) => ({ default: m.Models3DView }))
);
const EntitiesView = lazy(() =>
  import('./components/EntitiesView').then((m) => ({ default: m.EntitiesView }))
);
const AnimationsView = lazy(() =>
  import('./components/AnimationsView').then((m) => ({ default: m.AnimationsView }))
);
const VfxShowcaseView = lazy(() =>
  import('./components/VfxShowcaseView').then((m) => ({ default: m.VfxShowcaseView }))
);
const SimulatorView = lazy(() =>
  import('./components/SimulatorView').then((m) => ({ default: m.SimulatorView }))
);
const JutsuCatalogView = lazy(() =>
  import('./components/JutsuCatalogView').then((m) => ({ default: m.JutsuCatalogView }))
);
const CodeInspectorView = lazy(() =>
  import('./components/CodeInspectorView').then((m) => ({ default: m.CodeInspectorView }))
);
const CommandsSchemaView = lazy(() =>
  import('./components/CommandsSchemaView').then((m) => ({ default: m.CommandsSchemaView }))
);

export type ViewId =
  | 'overview'
  | 'history'
  | 'textures'
  | 'items'
  | 'models'
  | 'entities'
  | 'animations'
  | 'vfx'
  | 'simulator'
  | 'jutsus'
  | 'inspector'
  | 'commands';

interface NavItem {
  id: ViewId;
  label: string;
  breadcrumb: string;
  icon: typeof LayoutDashboard;
  count?: number;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Phát hành',
    items: [
      { id: 'overview', label: 'Tổng quan', breadcrumb: 'Tổng quan phát hành', icon: LayoutDashboard },
      { id: 'history', label: 'Lịch sử phiên bản', breadcrumb: 'Lịch sử phiên bản', icon: History, count: SITE_SUMMARY.counts.historyVersions },
    ],
  },
  {
    title: 'Kho tài nguyên',
    items: [
      { id: 'textures', label: 'Texture', breadcrumb: 'Tổng hợp Texture', icon: ImageIcon, count: SITE_SUMMARY.counts.textures },
      { id: 'items', label: 'Vật phẩm', breadcrumb: 'Tổng hợp Vật phẩm', icon: Package, count: SITE_SUMMARY.counts.items },
      { id: 'models', label: 'Mô hình 3D', breadcrumb: 'Tổng hợp Mô hình 3D', icon: Box, count: SITE_SUMMARY.counts.models },
      { id: 'entities', label: 'Thực thể & NPC', breadcrumb: 'Thực thể, NPC & Quái 3D', icon: Users, count: SITE_SUMMARY.counts.entities },
      { id: 'animations', label: 'Animation', breadcrumb: 'Tổng hợp Animation', icon: Film, count: SITE_SUMMARY.counts.animations },
      { id: 'vfx', label: 'Hiệu ứng 3D', breadcrumb: 'Hiệu ứng Thuật & Chiêu thức', icon: Sparkles, count: SITE_SUMMARY.counts.vfx },
    ],
  },
  {
    title: 'Giai đoạn 7',
    items: [
      { id: 'simulator', label: 'Mô phỏng cơ chế', breadcrumb: 'Mô phỏng cơ chế', icon: Sliders },
      { id: 'jutsus', label: '52 Nhẫn thuật', breadcrumb: 'Bách khoa Nhẫn thuật', icon: BookOpen },
      { id: 'inspector', label: 'Mã nguồn', breadcrumb: 'Mã nguồn gói', icon: Code2 },
      { id: 'commands', label: 'Lệnh Test & Schema', breadcrumb: 'Lệnh kiểm thử', icon: Terminal },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

function ViewLoadingFallback() {
  return (
    <div className="min-h-[320px] flex flex-col items-center justify-center gap-3 rounded-lg border border-[#1F2937] bg-[#131922] text-slate-400">
      <Loader2 className="w-5 h-5 animate-spin text-[#E14D2A]" />
      <p className="text-xs">Đang tải mô-đun...</p>
    </div>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [focusedGeoId, setFocusedGeoId] = useState<string | null>(null);
  const [focusedEntityId, setFocusedEntityId] = useState<string | null>(null);
  const [focusedVfxId, setFocusedVfxId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = ALL_NAV_ITEMS.find((item) => item.id === activeView) ?? ALL_NAV_ITEMS[0];

  const handleSelectView = (view: ViewId) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleOpenModel = (geoId: string) => {
    setFocusedGeoId(geoId);
    setActiveView('models');
    setMobileMenuOpen(false);
  };

  const handleOpenVfx = (vfxId: string) => {
    setFocusedVfxId(vfxId);
    setActiveView('vfx');
    setMobileMenuOpen(false);
  };

  const handleOpenEntity = (entityId: string) => {
    setFocusedEntityId(entityId);
    setActiveView('entities');
    setMobileMenuOpen(false);
  };

  const renderNavGroups = () => (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-medium text-slate-500">
            {group.title}
          </p>
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#18202C] text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#131922]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0C1017] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-r border-[#1F2937] bg-[#0E131B] sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center border-b border-[#1F2937]">
          <span className="font-bold text-sm tracking-tight text-slate-50 whitespace-nowrap">
            Naruto Bedrock
          </span>
        </div>

        <nav aria-label="Điều hướng chính" className="flex-1 p-3 overflow-y-auto">
          {renderNavGroups()}
        </nav>

        <div className="p-4 border-t border-[#1F2937] text-xs text-slate-500 space-y-1">
          <p className="font-mono text-slate-400">v{SITE_SUMMARY.version} · Bedrock 26.10</p>
          <p>@minecraft/server 2.6.0</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/60 cursor-pointer"
          />
          <aside className="relative z-50 w-68 max-w-[82vw] bg-[#0E131B] border-r border-[#1F2937] flex flex-col h-full">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#1F2937]">
              <span className="font-bold text-sm text-slate-50">Naruto Bedrock</span>
              <button
                type="button"
                aria-label="Đóng thanh điều hướng"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Điều hướng di động" className="flex-1 p-3 overflow-y-auto">
              {renderNavGroups()}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 sm:px-6 lg:px-8 border-b border-[#1F2937] bg-[#0C1017] sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-400 truncate whitespace-nowrap">
              <span>Naruto v{SITE_SUMMARY.version}</span>
              <span className="mx-2 text-slate-600">/</span>
              <span className="text-slate-100 font-medium">{currentNav.breadcrumb}</span>
            </div>
          </div>

          <a
            href={SITE_SUMMARY.mcaddonFile}
            download={SITE_SUMMARY.mcaddonFile.split('/').pop()}
            onClick={(e) => {
              e.preventDefault();
              void downloadPackFile(
                SITE_SUMMARY.mcaddonFile,
                SITE_SUMMARY.mcaddonFile.split('/').pop() ?? `naruto_v${SITE_SUMMARY.version}.mcaddon`
              );
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#E14D2A] hover:bg-[#c94121] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Tải v{SITE_SUMMARY.version}
          </a>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 md:py-8 max-w-6xl w-full mx-auto">
          <Suspense fallback={<ViewLoadingFallback />}>
            {activeView === 'overview' && (
              <OverviewView onNavigate={(target) => handleSelectView(target)} />
            )}
            {activeView === 'history' && <HistoryView />}
            {activeView === 'textures' && <TexturesView />}
            {activeView === 'items' && <ItemsView onOpenModel={handleOpenModel} />}
            {activeView === 'models' && <Models3DView initialGeoId={focusedGeoId} />}
            {activeView === 'entities' && <EntitiesView initialEntityId={focusedEntityId} />}
            {activeView === 'animations' && <AnimationsView />}
            {activeView === 'vfx' && (
              <VfxShowcaseView initialEffectId={focusedVfxId} onOpenModel={handleOpenModel} />
            )}
            {activeView === 'simulator' && <SimulatorView onOpenEntity={handleOpenEntity} />}
            {activeView === 'jutsus' && (
              <JutsuCatalogView onPreviewVfx={(jutsuId) => handleOpenVfx(jutsuId)} />
            )}
            {activeView === 'inspector' && <CodeInspectorView />}
            {activeView === 'commands' && <CommandsSchemaView />}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
