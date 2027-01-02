import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { PHASE8_BOSSES, evaluateAkatsukiState } from '../data/phase8Logic';
import { ShieldAlert, Skull, Sparkles } from 'lucide-react';

const bossAvatarCache = new Map<string, HTMLImageElement>();

function drawBossFace(canvas: HTMLCanvasElement, img: HTMLImageElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const s = img.naturalWidth / 128;
  ctx.drawImage(img, 8 * s, 8 * s, 8 * s, 8 * s, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 40 * s, 8 * s, 8 * s, 8 * s, 0, 0, canvas.width, canvas.height);
}

const BossFaceAvatar = memo(function BossFaceAvatar({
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
    const cached = bossAvatarCache.get(src);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      drawBossFace(canvas, cached);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      bossAvatarCache.set(src, img);
      if (canvasRef.current) drawBossFace(canvas, img);
    };
    img.onerror = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = accentHex;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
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

interface Phase8SimPanelProps {
  onOpenEntity?: (entityId: string) => void;
}

export function Phase8SimPanel({ onOpenEntity }: Phase8SimPanelProps) {
  const [bossId, setBossId] = useState<string>('pain');
  const [hpPercent, setHpPercent] = useState<number>(100);

  const fight = useMemo(() => evaluateAkatsukiState(bossId, hpPercent), [bossId, hpPercent]);

  const phaseBadgeClass =
    fight.phase === 3
      ? 'text-rose-400 border-rose-500/40 bg-rose-500/10'
      : fight.phase === 2
      ? 'text-amber-400 border-amber-500/40 bg-amber-500/10'
      : 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10';

  return (
    <div className="space-y-6">
      {/* 10 Akatsuki Bosses Selector Grid */}
      <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-semibold text-slate-100">10 Boss Akatsuki (3 Phase &amp; 10 Nhẫn)</h2>
          <span className="text-xs text-slate-400">Chọn thành viên để mô phỏng chuyển Phase</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {PHASE8_BOSSES.map((boss) => {
            const active = boss.id === bossId;
            return (
              <button
                key={boss.id}
                type="button"
                onClick={() => setBossId(boss.id)}
                className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer flex items-center gap-2.5 ${
                  active
                    ? 'bg-[#18202C] border-[#E14D2A] ring-1 ring-[#E14D2A]/40'
                    : 'bg-[#0C1017] border-[#1F2937] hover:border-slate-500'
                }`}
              >
                <BossFaceAvatar
                  src={`/addon-assets/textures/entity/akatsuki_${boss.id}.png`}
                  alt={boss.name}
                  accentHex={boss.accentHex}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100 truncate">{boss.name.replace(' (Thiên Đạo)', '').replace(' (Xích Sa)', '').replace(' (Hắc & Bạch)', '').replace(' (Tobi)', '')}</p>
                  <p className="text-[11px] font-mono text-slate-400 truncate">{boss.maxHp} HP</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live 3-Phase Combat Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-50">{fight.boss.name}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {fight.boss.title} · <span className="font-mono text-slate-300">{fight.boss.entityId}</span>
              </p>
            </div>
            {onOpenEntity && (
              <button
                type="button"
                onClick={() => onOpenEntity(`akatsuki_${fight.boss.id}`)}
                className="px-3 py-1.5 rounded-md border border-[#2B3748] bg-[#18202C] hover:border-[#E14D2A] text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap"
              >
                Xem mô hình 3D
              </button>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <label htmlFor="akatsuki-hp-slider" className="font-medium text-slate-300">
                Lượng máu Boss hiện tại
              </label>
              <span className="font-mono text-slate-100 tabular-nums">
                {fight.hpCurrent} / {fight.boss.maxHp} HP ({hpPercent}%)
              </span>
            </div>
            <input
              id="akatsuki-hp-slider"
              type="range"
              min={1}
              max={100}
              value={hpPercent}
              onChange={(e) => setHpPercent(Number(e.target.value))}
              className="w-full accent-[#E14D2A]"
            />
            <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
              <span>P3 ≤ 32%</span>
              <span>P2 ≤ 65%</span>
              <span>P1 100%</span>
            </div>
            <div className="mt-2 flex gap-2">
              {[
                { label: 'Phase 1 (90%)', val: 90 },
                { label: 'Phase 2 (55%)', val: 55 },
                { label: 'Phase 3 (22%)', val: 22 },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => setHpPercent(preset.val)}
                  className={`px-2.5 py-1 rounded text-xs border transition-colors cursor-pointer ${
                    hpPercent === preset.val
                      ? 'border-[#E14D2A] bg-[#E14D2A]/15 text-[#F97352]'
                      : 'border-[#2B3748] bg-[#0C1017] text-slate-300 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Phase Cards */}
          <div className="space-y-2.5 pt-2 border-t border-[#1F2937]">
            {fight.boss.phases.map((p) => {
              const active = p.phase === fight.phase;
              return (
                <div
                  key={p.phase}
                  className={`p-3 rounded-md border transition-colors ${
                    active
                      ? 'bg-[#18202C] border-[#E14D2A]'
                      : 'bg-[#0C1017] border-[#1F2937] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-100">{p.label}</p>
                    <span className="text-[11px] font-mono text-slate-400">{p.hpRange}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    <span className="text-[#F97352] font-medium">{p.skillName}:</span> {p.skillDesc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* 3-Jutsu Boss Skill Kit */}
          <div className="space-y-2.5 pt-3 border-t border-[#1F2937]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-slate-100 whitespace-nowrap">
                Bộ 3 Nhẫn Thuật Boss (30 chiêu)
              </h4>
              <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0">
                /scriptevent naruto:akatsuki_cast &lt;1-3&gt;
              </span>
            </div>
            <div className="space-y-2">
              {fight.jutsus.map((j, idx) => (
                <div
                  key={j.id}
                  className={`p-3 rounded-md border text-xs transition-colors ${
                    j.unlocked
                      ? j.recommended
                        ? 'bg-[#18202C] border-amber-500/50'
                        : 'bg-[#0C1017] border-[#2B3748]'
                      : 'bg-[#0C1017]/60 border-[#1F2937] opacity-60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] text-slate-400">#{idx + 1}</span>
                      <span className="font-semibold text-slate-100">{j.name}</span>
                      <span className="text-[11px] text-sky-300">{j.elementLabel}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                      {j.unlocked ? (j.recommended ? 'Ưu tiên AI' : 'Đã mở') : `Mở ở P${j.unlockPhase}`}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300 leading-relaxed">{j.desc}</p>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-slate-400">
                    <span>DMG ~{j.estimatedDamage}</span>
                    <span>Hồi {j.cooldownSec}s</span>
                    <span>Tầm {j.range} ô</span>
                    <span>{j.telegraphSec > 0 ? `Cảnh báo ${j.telegraphSec}s` : 'Tức thì'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Skull className="w-4 h-4 text-[#F97352]" />
                Trạng thái chiến đấu
              </h3>
              <span className={`px-2 py-0.5 text-[11px] font-mono rounded border ${phaseBadgeClass}`}>
                Phase {fight.phase} / 3
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#1F2937]">
              <div>
                <p className="text-xs text-slate-400">Sát thương đòn</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-rose-400">
                  {fight.effectiveDamage}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Chu kỳ tuyệt kỹ</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-400">
                  {fight.skillCooldownSec}s
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Tốc độ di chuyển</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-100">
                  {fight.effectiveSpeed}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Hệ số sát thương</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-sky-400">
                  ×{fight.phaseInfo.damageMult.toFixed(2)}
                </p>
              </div>
            </div>

            {fight.specialNotes.length > 0 && (
              <div className="pt-3 border-t border-[#1F2937] space-y-1.5">
                <p className="text-xs font-medium text-amber-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Cơ chế đặc biệt đang kích hoạt
                </p>
                {fight.specialNotes.map((note) => (
                  <p key={note} className="text-xs text-slate-300 leading-relaxed">
                    • {note}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Phần thưởng khi hạ gục
            </h3>
            <dl className="text-xs space-y-2 text-slate-300">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Nhẫn Akatsuki (100%)</dt>
                <dd className="font-medium text-amber-300">{fight.boss.ringLabel}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Mẫu Gen DNA (100%)</dt>
                <dd className="font-mono text-emerald-400">dna_sample ×1</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Vật phẩm hiếm</dt>
                <dd className="text-slate-100">
                  {fight.boss.rareDrop.label} ({Math.round(fight.boss.rareDrop.chance * 100)}%)
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">XP &amp; Ryo thưởng</dt>
                <dd className="font-mono text-sky-400">+{fight.boss.xpReward} XP · +{fight.boss.ryoReward} Ryo</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Linh hồn Edo mở khóa</dt>
                <dd className="font-mono text-purple-300">{fight.boss.soulId}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
