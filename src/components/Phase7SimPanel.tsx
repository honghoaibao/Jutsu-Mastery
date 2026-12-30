import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  PHASE7_EXAMS,
  PHASE7_NPCS,
  PHASE7_QUESTS,
  PHASE7_SHOP_ITEMS,
  evaluateExamEligibility,
  evaluateShopPurchase,
  evaluateWhiteZetsuState,
} from '../data/phase7Logic';
import { RANK_NAMES } from '../data/jutsusCatalog';

const npcAvatarCache = new Map<string, HTMLImageElement>();

function drawNpcFace(canvas: HTMLCanvasElement, img: HTMLImageElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const uvBase = img.naturalWidth >= 256 ? 128 : 64;
  const s = img.naturalWidth / uvBase;
  ctx.drawImage(img, 8 * s, 8 * s, 8 * s, 8 * s, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 40 * s, 8 * s, 8 * s, 8 * s, 0, 0, canvas.width, canvas.height);
}

const NpcFaceAvatar = memo(function NpcFaceAvatar({
  src,
  alt,
  accentHex,
}: {
  src: string;
  alt: string;
  accentHex: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cached = npcAvatarCache.get(src);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      drawNpcFace(canvas, cached);
      return;
    }
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      npcAvatarCache.set(src, img);
      if (canvasRef.current) drawNpcFace(canvasRef.current, img);
    };
    img.onerror = () => {
      if (!ctx) return;
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    img.src = src;
  }, [src, accentHex]);

  return (
    <canvas
      ref={canvasRef}
      width={40}
      height={40}
      role="img"
      aria-label={alt}
      className="w-10 h-10 rounded border border-[#2B3748] bg-[#131922] shrink-0"
      style={{ imageRendering: 'pixelated' }}
    />
  );
});

interface Phase7SimPanelProps {
  onOpenEntity?: (entityId: string) => void;
}

export function Phase7SimPanel({ onOpenEntity }: Phase7SimPanelProps) {
  const [balanceRyo, setBalanceRyo] = useState(250);
  const [shopFilter, setShopFilter] = useState<'merchant' | 'ramen'>('merchant');
  const [lastMsg, setLastMsg] = useState<string>('Chọn vật phẩm để thử trừ Ryo.');

  const [examId, setExamId] = useState<'chunin' | 'jonin'>('chunin');
  const [rankIdx, setRankIdx] = useState(1);
  const [xp, setXp] = useState(320);

  const [zetsuHp, setZetsuHp] = useState(35);
  const [alreadySplit, setAlreadySplit] = useState(false);
  const [isClone, setIsClone] = useState(false);

  const visibleShop = useMemo(
    () => PHASE7_SHOP_ITEMS.filter((i) => i.shop === shopFilter),
    [shopFilter]
  );

  const examCheck = useMemo(
    () => evaluateExamEligibility({ examId, rankIndex: rankIdx, xp, ryo: balanceRyo }),
    [examId, rankIdx, xp, balanceRyo]
  );

  const zetsuState = useMemo(
    () => evaluateWhiteZetsuState({ hpPercent: zetsuHp, alreadySplit, isClone }),
    [zetsuHp, alreadySplit, isClone]
  );

  const examDef = PHASE7_EXAMS[examId];

  return (
    <div className="space-y-6">
      {/* 6 Allied NPCs strip */}
      <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-semibold text-slate-100">6 NPC Đồng minh Làng Lá</h2>
          <span className="text-xs text-slate-400">Nhấp vào từng NPC để xem mô hình 3D</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PHASE7_NPCS.map((npc) => {
            const shortId = npc.entityId.replace('naruto:', '');
            return (
              <button
                key={npc.id}
                type="button"
                onClick={() => onOpenEntity?.(shortId)}
                className="text-left flex items-center gap-3 p-3 rounded-md bg-[#0C1017] border border-[#1F2937] hover:border-[#E14D2A] transition-colors cursor-pointer"
              >
                <NpcFaceAvatar src={npc.skinUrl} alt={npc.name} accentHex={npc.accentHex} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100 truncate">{npc.name}</p>
                  <p className="text-[11px] text-slate-400 truncate">{npc.role}</p>
                  <p className="text-[10px] font-mono text-slate-500 truncate">{npc.entityId}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ryo Shop tester */}
        <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">Thử nghiệm Shop Ryo</h2>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-amber-400 tabular-nums">{balanceRyo} Ryo</span>
              <button
                type="button"
                onClick={() => {
                  setBalanceRyo((r) => r + 200);
                  setLastMsg('Đã cộng +200 Ryo thử nghiệm.');
                }}
                className="px-2 py-1 text-[11px] rounded border border-[#2B3748] bg-[#18202C] hover:bg-[#1F2937] text-slate-200 cursor-pointer"
              >
                +200 Ryo
              </button>
            </div>
          </div>

          <div className="inline-flex gap-1 p-1 rounded bg-[#0C1017] border border-[#1F2937]">
            <button
              type="button"
              onClick={() => setShopFilter('merchant')}
              className={`px-3 py-1 text-xs rounded cursor-pointer ${shopFilter === 'merchant' ? 'bg-[#E14D2A] text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Tenten (Vũ khí)
            </button>
            <button
              type="button"
              onClick={() => setShopFilter('ramen')}
              className={`px-3 py-1 text-xs rounded cursor-pointer ${shopFilter === 'ramen' ? 'bg-[#E14D2A] text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Ichiraku (Ramen)
            </button>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {visibleShop.map((item) => {
              const affordable = balanceRyo >= item.price;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded bg-[#0C1017] border border-[#1F2937]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-100 truncate">
                      {item.name} ×{item.amount}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const res = evaluateShopPurchase(balanceRyo, item.price);
                      setBalanceRyo(res.nextRyo);
                      setLastMsg(`${item.name}: ${res.reason}`);
                    }}
                    className={`px-2.5 py-1 text-xs font-mono rounded shrink-0 cursor-pointer ${
                      affordable
                        ? 'bg-[#18202C] border border-[#2B3748] text-amber-300 hover:border-[#E14D2A]'
                        : 'bg-[#0E131B] border border-[#1F2937] text-slate-500'
                    }`}
                  >
                    {item.price} Ryo
                  </button>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-300 pt-2 border-t border-[#1F2937]">{lastMsg}</p>
        </div>

        {/* Exam & White Zetsu tester */}
        <div className="space-y-6">
          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Kỳ thi Chunin &amp; Thử thách Jonin</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="p7-exam" className="block text-xs text-slate-400 mb-1">Kỳ thi</label>
                <select
                  id="p7-exam"
                  value={examId}
                  onChange={(e) => setExamId(e.target.value as 'chunin' | 'jonin')}
                  className="w-full px-2.5 py-2 rounded bg-[#0C1017] border border-[#1F2937] text-xs text-slate-100"
                >
                  <option value="chunin">Chunin (2 vòng)</option>
                  <option value="jonin">Jonin (3 vòng)</option>
                </select>
              </div>
              <div>
                <label htmlFor="p7-rank" className="block text-xs text-slate-400 mb-1">Cấp bậc</label>
                <select
                  id="p7-rank"
                  value={rankIdx}
                  onChange={(e) => setRankIdx(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded bg-[#0C1017] border border-[#1F2937] text-xs text-slate-100"
                >
                  {RANK_NAMES.map((r, i) => (
                    <option key={r} value={i}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="p7-xp" className="block text-xs text-slate-400 mb-1">XP hiện có</label>
                <input
                  id="p7-xp"
                  type="number"
                  min={0}
                  max={5000}
                  value={xp}
                  onChange={(e) => setXp(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2.5 py-2 rounded bg-[#0C1017] border border-[#1F2937] text-xs font-mono text-slate-100"
                />
              </div>
            </div>
            <div className="pt-2 border-t border-[#1F2937] space-y-1.5">
              <p className={`text-xs font-semibold ${examCheck.ok ? 'text-emerald-400' : 'text-amber-400'}`}>
                {examCheck.reason}
              </p>
              <p className="text-[11px] text-slate-400 font-mono">
                Thưởng: +{examDef.xpReward} XP · +{examDef.ryoReward} Ryo · Phí: {examDef.feeRyo} Ryo
              </p>
            </div>
          </div>

          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">White Zetsu: Phân bào &amp; Vật chứa Edo</h2>
              {onOpenEntity && (
                <button
                  type="button"
                  onClick={() => onOpenEntity('white_zetsu')}
                  className="px-2.5 py-1 rounded border border-[#2B3748] bg-[#18202C] hover:border-[#E14D2A] text-[11px] font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  Xem 3D &amp; Rơi đồ
                </button>
              )}
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="zetsu-hp" className="text-slate-300">HP hiện tại của White Zetsu</label>
                <span className="font-mono text-slate-100 tabular-nums">{zetsuHp}%</span>
              </div>
              <input
                id="zetsu-hp"
                type="range"
                min={0}
                max={100}
                value={zetsuHp}
                onChange={(e) => setZetsuHp(Number(e.target.value))}
                className="w-full accent-[#E14D2A]"
              />
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alreadySplit}
                  onChange={(e) => setAlreadySplit(e.target.checked)}
                  className="accent-[#E14D2A]"
                />
                Đã từng phân bào
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isClone}
                  onChange={(e) => setIsClone(e.target.checked)}
                  className="accent-[#E14D2A]"
                />
                Là bản sao nhỏ
              </label>
            </div>
            <p className={`text-xs font-semibold pt-2 border-t border-[#1F2937] ${zetsuState.shouldSplit || zetsuState.validEdoHost ? 'text-emerald-400' : 'text-slate-400'}`}>
              {zetsuState.label}
            </p>
          </div>
        </div>
      </div>

      {/* Quests D-S preview */}
      <div className="bg-[#131922] border border-[#1F2937] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1F2937] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Bảng Nhiệm Vụ Mẫu (Hạng D → S)</h2>
          <span className="text-xs text-slate-400">12 nhiệm vụ trong add-on</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1F2937] text-slate-400">
                <th className="py-2 px-4 font-medium w-16">Hạng</th>
                <th className="py-2 px-4 font-medium">Nhiệm vụ</th>
                <th className="py-2 px-4 font-medium text-right">Mục tiêu</th>
                <th className="py-2 px-4 font-medium text-right">Thưởng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]/70">
              {PHASE7_QUESTS.map((q) => (
                <tr key={q.id}>
                  <td className="py-2 px-4 font-mono font-semibold text-[#F97352]">{q.rank}</td>
                  <td className="py-2 px-4 text-slate-100">{q.title}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-300">{q.goal}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums text-emerald-400">
                    +{q.xpReward} XP · +{q.ryoReward} Ryo
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
