import { useMemo, useState } from 'react';
import {
  EDO_SOULS,
  EIGHT_GATES,
  SUSANOO_STAGES,
  SUSANOO_VARIANTS,
  canMeditateSageMode,
  computeSusanooHit,
  evaluateEdoSummon,
  getSusanooMaxHp,
  resolveSharinganStage,
  type SusanooVariantId,
} from '../data/phase6Logic';
import { RANK_NAMES } from '../data/jutsusCatalog';
import { Phase7SimPanel } from './Phase7SimPanel';
import { Phase8SimPanel } from './Phase8SimPanel';

type SimTab = 'phase8' | 'phase7' | 'susanoo' | 'eyes' | 'edo' | 'gates';

interface SimulatorViewProps {
  onOpenEntity?: (entityId: string) => void;
}

export function SimulatorView({ onOpenEntity }: SimulatorViewProps) {
  const [tab, setTab] = useState<SimTab>('phase8');

  // Susanoo state
  const [variant, setVariant] = useState<SusanooVariantId>('itachi');
  const [susStage, setSusStage] = useState<number>(3);
  const [rawDmg, setRawDmg] = useState<number>(20);
  const [hitCause, setHitCause] = useState<'melee' | 'projectile' | 'magic' | 'lightning'>('magic');
  const [fromFront, setFromFront] = useState<boolean>(true);
  const [gate7Attacker, setGate7Attacker] = useState<boolean>(false);

  // Sharingan state
  const [kills, setKills] = useState<number>(80);
  const [bossKills, setBossKills] = useState<number>(1);
  const [rankIdx, setRankIdx] = useState<number>(3);
  const [hasBloodEye, setHasBloodEye] = useState<boolean>(false);

  // Edo Tensei state
  const [soulId, setSoulId] = useState<string>('edo_madara');
  const [edoRank, setEdoRank] = useState<number>(3);
  const [baseMaxChakra, setBaseMaxChakra] = useState<number>(460);
  const [hostHpPct, setHostHpPct] = useState<number>(22);
  const [hostValidMob, setHostValidMob] = useState<boolean>(true);
  const [burnedAmaterasu, setBurnedAmaterasu] = useState<boolean>(false);

  // Gates & Sage state
  const [gateLevel, setGateLevel] = useState<number>(7);
  const [isSneakingStill, setIsSneakingStill] = useState<boolean>(true);
  const [openSky, setOpenSky] = useState<boolean>(true);
  const [disaster, setDisaster] = useState<'none' | 'blizzard' | 'sandstorm' | 'blood_moon' | 'storm'>('none');

  const susMaxHp = useMemo(() => getSusanooMaxHp(variant, susStage), [variant, susStage]);
  const susHit = useMemo(
    () =>
      computeSusanooHit({
        variantId: variant,
        stage: susStage,
        currentShield: susMaxHp,
        rawDamage: rawDmg,
        cause: hitCause,
        fromFront,
        attackerGate7Plus: gate7Attacker,
      }),
    [variant, susStage, susMaxHp, rawDmg, hitCause, fromFront, gate7Attacker]
  );

  const eyeResult = useMemo(
    () => resolveSharinganStage({ kills, bossKills, rankIndex: rankIdx, hasBloodEyeEssence: hasBloodEye }),
    [kills, bossKills, rankIdx, hasBloodEye]
  );

  const edoResult = useMemo(
    () =>
      evaluateEdoSummon({
        soulId,
        casterRank: edoRank,
        baseMaxChakra,
        hostHpPercent: hostHpPct,
        hostIsValidMob: hostValidMob,
        burnedByAmaterasu: burnedAmaterasu,
      }),
    [soulId, edoRank, baseMaxChakra, hostHpPct, hostValidMob, burnedAmaterasu]
  );

  const sageResult = useMemo(
    () => canMeditateSageMode({ isSneakingStill, underOpenSky: openSky, disaster }),
    [isSneakingStill, openSky, disaster]
  );

  const gateDef = EIGHT_GATES[gateLevel];
  const currentVariant = SUSANOO_VARIANTS[variant];
  const currentStageDef = SUSANOO_STAGES[susStage];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-50">Mô phỏng Cơ chế (Giai đoạn 6, 7 &amp; 8)</h1>
        <p className="mt-1 text-sm text-slate-400">
          Chạy trực tiếp công thức từ add-on: 10 Boss Akatsuki 3 Phase, Shop Ryo, Nhiệm vụ, Kỳ thi, White Zetsu, Susanoo, Sharingan, Edo Tensei và Bát Môn.
        </p>
      </div>

      <div role="tablist" aria-label="Chọn hệ thống mô phỏng" className="inline-flex flex-wrap gap-1 p-1 bg-[#131922] border border-[#1F2937] rounded-lg">
        {[
          { id: 'phase8', label: 'GĐ 8: Akatsuki' },
          { id: 'phase7', label: 'GĐ 7: NPC & Shop' },
          { id: 'susanoo', label: 'Susanoo' },
          { id: 'eyes', label: 'Sharingan & Mắt' },
          { id: 'edo', label: 'Uế Thổ (Edo Tensei)' },
          { id: 'gates', label: 'Bát Môn & Tiên Nhân' },
        ].map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id as SimTab)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-[#E14D2A] text-white'
                : 'text-slate-300 hover:text-white hover:bg-[#18202C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'phase8' && <Phase8SimPanel onOpenEntity={onOpenEntity} />}
      {tab === 'phase7' && <Phase7SimPanel onOpenEntity={onOpenEntity} />}

      {tab === 'susanoo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-400 mb-2">Biến thể Susanoo</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(SUSANOO_VARIANTS) as SusanooVariantId[]).map((id) => {
                  const v = SUSANOO_VARIANTS[id];
                  const active = variant === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setVariant(id)}
                      className={`px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#18202C] border-[#E14D2A] text-white'
                          : 'bg-[#0C1017] border-[#1F2937] text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="block text-sm font-semibold">{v.shortName}</span>
                      <span className="block text-xs text-slate-400 font-mono">{v.hexColor}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-xs text-slate-400 leading-relaxed">{currentVariant.summary}</p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="sus-stage" className="font-medium text-slate-300">Cấp độ Susanoo</label>
                <span className="font-mono text-slate-100 tabular-nums">Cấp {susStage} · {currentStageDef.name}</span>
              </div>
              <input
                id="sus-stage"
                type="range"
                min={0}
                max={4}
                step={1}
                value={susStage}
                onChange={(e) => setSusStage(Number(e.target.value))}
                className="w-full accent-[#E14D2A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="raw-dmg" className="font-medium text-slate-300">Sát thương đòn đánh vào</label>
                  <span className="font-mono text-slate-100 tabular-nums">{rawDmg}</span>
                </div>
                <input
                  id="raw-dmg"
                  type="range"
                  min={2}
                  max={60}
                  step={1}
                  value={rawDmg}
                  onChange={(e) => setRawDmg(Number(e.target.value))}
                  className="w-full accent-[#E14D2A]"
                />
              </div>

              <div>
                <label htmlFor="hit-cause" className="block text-xs font-medium text-slate-300 mb-2">Loại sát thương</label>
                <select
                  id="hit-cause"
                  value={hitCause}
                  onChange={(e) => setHitCause(e.target.value as 'melee' | 'projectile' | 'magic' | 'lightning')}
                  className="w-full px-3 py-2 rounded-md bg-[#0C1017] border border-[#1F2937] text-sm text-slate-100"
                >
                  <option value="magic">Nhẫn thuật (Magic)</option>
                  <option value="projectile">Đạn / Tên (Projectile)</option>
                  <option value="lightning">Lôi Độn (Xuyên giáp)</option>
                  <option value="melee">Cận chiến (Melee)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fromFront}
                  onChange={(e) => setFromFront(e.target.checked)}
                  className="accent-[#E14D2A] w-4 h-4"
                />
                Đánh từ mặt trước
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gate7Attacker}
                  onChange={(e) => setGate7Attacker(e.target.checked)}
                  className="accent-[#E14D2A] w-4 h-4"
                />
                Đối thủ mở Bát Môn 7+ (x2 phá khiên)
              </label>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Kết quả phòng thủ</h2>
              <span className="text-xs font-mono" style={{ color: currentVariant.hexColor }}>
                {currentVariant.skillName}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#1F2937]">
              <div>
                <p className="text-xs text-slate-400">HP giáp tối đa</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-50">{susMaxHp}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Tiêu hao Chakra</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-50">
                  {Math.round(currentStageDef.chakraPerSec * currentVariant.costMultiplier)} / s
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Sát thương nhận vào HP</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-400">{susHit.hpDamageTaken}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Giảm sát thương</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-400">
                  {Math.round(susHit.reductionApplied * 100)}%
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#1F2937] space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Sát thương rút vào giáp</span>
                <span className="font-mono tabular-nums text-slate-100">-{susHit.shieldDamage}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Giáp còn lại</span>
                <span className="font-mono tabular-nums text-slate-100">
                  {susHit.remainingShield} / {susMaxHp}
                </span>
              </div>
              <div className="w-full h-2 rounded bg-[#0C1017] overflow-hidden border border-[#1F2937]">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${susMaxHp > 0 ? Math.round((susHit.remainingShield / susMaxHp) * 100) : 0}%`,
                    backgroundColor: susHit.shattered ? '#f43f5e' : currentVariant.hexColor,
                  }}
                />
              </div>
              <p className={`text-xs pt-2 ${susHit.shattered ? 'text-rose-400' : susHit.blockedCompletely ? 'text-emerald-400' : 'text-slate-300'}`}>
                {susHit.blockedCompletely
                  ? 'Giáp đã chặn hoàn toàn đòn phóng yếu (< mức chắn của cấp này).'
                  : susHit.shattered
                    ? 'Khiên Susanoo đã vỡ! Khóa tái kích hoạt trong 15 giây.'
                    : !fromFront && variant === 'itachi'
                      ? 'Cảnh báo: Đánh sau lưng bỏ qua Khiên Yata của Itachi — chịu 100% sát thương!'
                      : 'Giáp Susanoo vẫn duy trì ổn định sau đòn đánh.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'eyes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-5">
            <div>
              <div className="flex justify-between text-xs mb-2">
                <label htmlFor="eye-kills" className="text-slate-300 font-medium">Tổng quái / ninja đã hạ</label>
                <span className="font-mono tabular-nums text-slate-100">{kills}</span>
              </div>
              <input id="eye-kills" type="range" min={0} max={120} value={kills} onChange={(e) => setKills(Number(e.target.value))} className="w-full accent-[#E14D2A]" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-2">
                  <label htmlFor="eye-boss" className="text-slate-300 font-medium">Boss Akatsuki đã hạ</label>
                  <span className="font-mono tabular-nums text-slate-100">{bossKills}</span>
                </div>
                <input id="eye-boss" type="range" min={0} max={5} value={bossKills} onChange={(e) => setBossKills(Number(e.target.value))} className="w-full accent-[#E14D2A]" />
              </div>
              <div>
                <label htmlFor="eye-rank" className="block text-xs font-medium text-slate-300 mb-2">Cấp bậc Ninja</label>
                <select id="eye-rank" value={rankIdx} onChange={(e) => setRankIdx(Number(e.target.value))} className="w-full px-3 py-2 rounded-md bg-[#0C1017] border border-[#1F2937] text-sm text-slate-100">
                  {RANK_NAMES.map((r, i) => (
                    <option key={r} value={i}>Rank {i}: {r}</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
              <input type="checkbox" checked={hasBloodEye} onChange={(e) => setHasBloodEye(e.target.checked)} className="accent-[#E14D2A] w-4 h-4" />
              Đã dung hợp Huyết Nhãn Chi Tinh (naruto:blood_eye_essence)
            </label>
          </div>

          <div className="lg:col-span-5 bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Trạng thái Sharingan hiện tại</h2>
            <p className="text-xl font-bold text-[#F97352]">{eyeResult.name}</p>
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#1F2937]">
              <div>
                <p className="text-xs text-slate-400">Giảm hồi chiêu Jutsu</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-400">-{Math.round(eyeResult.cdReduction * 100)}%</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Tỉ lệ né đạn</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-sky-400">{Math.round(eyeResult.dodgeChance * 100)}%</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Tích mỏi mắt (ms_strain)</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-100">{eyeResult.strainPerSec} / s</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Đủ mở Susanoo?</p>
                <p className="mt-1 text-sm font-semibold text-slate-100 pt-1">{eyeResult.stage >= 4 ? 'Có thể mở' : 'Chưa đủ'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'edo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edo-soul" className="block text-xs font-medium text-slate-300 mb-2">Mẫu linh hồn (12 tướng)</label>
                <select id="edo-soul" value={soulId} onChange={(e) => setSoulId(e.target.value)} className="w-full px-3 py-2 rounded-md bg-[#0C1017] border border-[#1F2937] text-sm text-slate-100">
                  {EDO_SOULS.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.sourceGroup} · {s.tier.toUpperCase()})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edo-rank" className="block text-xs font-medium text-slate-300 mb-2">Cấp bậc người triệu hồi</label>
                <select id="edo-rank" value={edoRank} onChange={(e) => setEdoRank(Number(e.target.value))} className="w-full px-3 py-2 rounded-md bg-[#0C1017] border border-[#1F2937] text-sm text-slate-100">
                  {RANK_NAMES.map((r, i) => (
                    <option key={r} value={i}>Rank {i}: {r}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-2">
                  <label htmlFor="edo-chakra" className="text-slate-300 font-medium">Max Chakra gốc</label>
                  <span className="font-mono tabular-nums text-slate-100">{baseMaxChakra}</span>
                </div>
                <input id="edo-chakra" type="range" min={180} max={1500} step={20} value={baseMaxChakra} onChange={(e) => setBaseMaxChakra(Number(e.target.value))} className="w-full accent-[#E14D2A]" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-2">
                  <label htmlFor="edo-host-hp" className="text-slate-300 font-medium">Máu vật chứa (% HP)</label>
                  <span className="font-mono tabular-nums text-slate-100">{hostHpPct}%</span>
                </div>
                <input id="edo-host-hp" type="range" min={5} max={100} value={hostHpPct} onChange={(e) => setHostHpPct(Number(e.target.value))} className="w-full accent-[#E14D2A]" />
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input type="checkbox" checked={hostValidMob} onChange={(e) => setHostValidMob(e.target.checked)} className="accent-[#E14D2A] w-4 h-4" />
                Vật chứa hợp lệ (white_zetsu / zombie / skeleton)
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input type="checkbox" checked={burnedAmaterasu} onChange={(e) => setBurnedAmaterasu(e.target.checked)} className="accent-[#E14D2A] w-4 h-4" />
                Đang cháy bởi Amaterasu / Dung Độn (-80% hồi)
              </label>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Đánh giá triệu hồi Uế Thổ</h2>
            <p className={`text-sm font-semibold ${edoResult.canSummon ? 'text-emerald-400' : 'text-rose-400'}`}>
              {edoResult.reason}
            </p>
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#1F2937]">
              <div>
                <p className="text-xs text-slate-400">Chakra bị khóa (15%)</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-400">-{edoResult.reservedChakra}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Chakra khả dụng</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-50">{edoResult.usableMaxChakra}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Rủi ro phản chủ (30s)</p>
                <p className={`mt-1 text-xl font-bold font-mono tabular-nums ${edoResult.backfireRiskPct > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {edoResult.backfireRiskPct}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Tái tạo giấy tro / 3s</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-sky-400">+{edoResult.regenPer3s} HP</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'gates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Bát Môn Độn Giáp (Cổng 1 → 8)</h2>
            <div>
              <div className="flex justify-between text-xs mb-2">
                <label htmlFor="gate-lvl" className="text-slate-300 font-medium">Mức Cổng đang mở</label>
                <span className="font-mono text-slate-100">{gateDef.name}</span>
              </div>
              <input id="gate-lvl" type="range" min={0} max={8} value={gateLevel} onChange={(e) => setGateLevel(Number(e.target.value))} className="w-full accent-[#E14D2A]" />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#1F2937]">
              <div>
                <p className="text-xs text-slate-400">Hệ số sát thương</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-50">x{gateDef.dmgMult.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Mất HP / giây</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-rose-400">{gateDef.hpDrainPerSec}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Mở khóa Trú Hổ (Hirudora)</p>
                <p className="mt-1 text-sm font-semibold text-slate-100 pt-1">{gateDef.unlocksHirudora ? 'Đã mở khóa' : 'Cần Cổng 7+'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Hệ quả Cổng 8</p>
                <p className="mt-1 text-sm text-slate-300 pt-1">20s → còn 0.5 tim</p>
              </div>
            </div>
          </div>

          <div className="bg-[#131922] border border-[#1F2937] rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Tiên Nhân Thuật (Sage Mode)</h2>
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input type="checkbox" checked={isSneakingStill} onChange={(e) => setIsSneakingStill(e.target.checked)} className="accent-[#E14D2A] w-4 h-4" />
                Ngồi đứng yên 3 giây liên tục
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input type="checkbox" checked={openSky} onChange={(e) => setOpenSky(e.target.checked)} className="accent-[#E14D2A] w-4 h-4" />
                Đứng ngoài trời thoáng (nhìn thấy bầu trời)
              </label>
              <div>
                <label htmlFor="sage-disaster" className="block text-xs font-medium text-slate-300 mb-1.5">Thời tiết / Thiên tai hiện tại</label>
                <select id="sage-disaster" value={disaster} onChange={(e) => setDisaster(e.target.value as 'none' | 'blizzard' | 'sandstorm' | 'blood_moon' | 'storm')} className="w-full px-3 py-2 rounded-md bg-[#0C1017] border border-[#1F2937] text-sm text-slate-100">
                  <option value="none">Bình thường</option>
                  <option value="blood_moon">Huyết Nguyệt</option>
                  <option value="storm">Mưa bão</option>
                  <option value="blizzard">Bão tuyết (chặn tụ năng lượng)</option>
                  <option value="sandstorm">Bão cát (chặn tụ năng lượng)</option>
                </select>
              </div>
            </div>
            <div className="pt-3 border-t border-[#1F2937]">
              <p className={`text-sm font-semibold ${sageResult.ok ? 'text-emerald-400' : 'text-amber-400'}`}>
                {sageResult.reason}
              </p>
              <p className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
                Jutsu DMG: x{sageResult.jutsuDmgMult.toFixed(2)} · Bán kính: x{sageResult.radiusMult.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
