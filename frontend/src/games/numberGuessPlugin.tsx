import React from 'react';
import { useRemainingSeconds } from './liveClocks';
import {
  BarChart3,
  ChevronRight,
  Clock,
  Gift,
  Play,
  RotateCcw,
  Square,
  Trophy,
} from 'lucide-react';
import {
  GuessStageRuntimeState,
  GuessSubmissionRecord,
  RosterConfig,
  StudioStage,
  getUnifiedLotteryPool,
} from '../types/studio';
import { cryptoRandomInt } from '../utils/fairRandom';
import { formatStageMemberField, resolveStageDisplayFields } from './registry';

export function formatGuessClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m < 10 ? '0' : ''}${m}:${r < 10 ? '0' : ''}${r}`;
}

export function resolveGuessWinnerCount(stage: StudioStage | null): number {
  if (!stage) return 3;
  const rounds = stage.settings?.rollRounds;
  if (Array.isArray(rounds) && rounds.length > 0) {
    return Math.max(
      1,
      rounds.reduce((sum, r) => sum + Math.max(1, r.winnerCount), 0)
    );
  }
  return Math.max(1, stage.quota ?? stage.settings?.guessWinnerCount ?? 3);
}

export function generateFairGuessBatch(
  roster: RosterConfig,
  target: number,
  allowDecimal: boolean,
  existingCount: number,
  batchSize: number
): GuessSubmissionRecord[] {
  const pool = getUnifiedLotteryPool(roster);
  if (pool.length === 0) return [];
  const spreadBase = Math.max(20, Math.abs(target) * 0.45);
  const out: GuessSubmissionRecord[] = [];
  for (let i = 0; i < batchSize; i++) {
    const p = pool[(existingCount + i * 3 + cryptoRandomInt(pool.length)) % pool.length];
    const randUnit = (cryptoRandomInt(10_000) / 5_000) - 1; // [-1, 1)
    const closeBoost = cryptoRandomInt(10) < 4 ? 0.25 : 1;
    const raw = target + randUnit * spreadBase * closeBoost;
    const value = allowDecimal ? Number(raw.toFixed(2)) : Math.round(raw);
    out.push({
      id: `g-${Date.now()}-${existingCount + i}-${cryptoRandomInt(1_000_000).toString(36)}`,
      participant: p,
      value,
      gap: Math.abs(value - target),
    });
  }
  return out;
}

export function computeGuessTopWinners(
  submissions: readonly GuessSubmissionRecord[],
  winnerCount: number,
  excludedIds?: ReadonlySet<string>
): GuessSubmissionRecord[] {
  if (submissions.length === 0) return [];
  const sorted = [...submissions].sort((a, b) => a.gap - b.gap);

  const pickPass = (skipExcluded: boolean): GuessSubmissionRecord[] => {
    const seen = new Set<string>();
    const unique: GuessSubmissionRecord[] = [];
    for (const s of sorted) {
      const pid = s.participant.id;
      if (seen.has(pid)) continue;
      if (skipExcluded && excludedIds && excludedIds.has(pid)) continue;
      seen.add(pid);
      unique.push(s);
      if (unique.length >= winnerCount) break;
    }
    return unique;
  };

  const strictPick = pickPass(true);
  if (strictPick.length > 0 || !excludedIds || excludedIds.size === 0) {
    return strictPick;
  }
  // Fallback if everyone in the pool was already excluded
  return pickPass(false);
}

interface NumberGuessStageViewProps {
  stage: StudioStage;
  roster: RosterConfig;
  guessState: GuessStageRuntimeState;
  topWinners: GuessSubmissionRecord[];
}

export const NumberGuessStageView: React.FC<NumberGuessStageViewProps> = ({
  stage,
  roster,
  guessState,
  topWinners,
}) => {
  const { phase, submissions } = guessState;
  const remainingSec = useRemainingSeconds(guessState);
  const guessTotalSec = Math.max(5, stage.settings?.countdownSec ?? 30);
  const guessAllowDecimal = Boolean(stage.settings?.guessAllowDecimal);
  const rawTarget = Number(stage.settings?.guessTargetNumber ?? '618');
  const guessTargetNum = Number.isFinite(rawTarget) ? rawTarget : 618;
  const guessMaxDigits = Math.max(1, stage.settings?.guessMaxDigitsPerPlayer ?? 1);
  const guessWinnerCount = resolveGuessWinnerCount(stage);
  const showMemberAvatar = stage.settings?.showAvatar !== false;
  const visibleFields = resolveStageDisplayFields(
    roster,
    stage,
    phase === 'revealed' ? 'win' : 'activity'
  );

  // Symmetric 13-bar center-peak distribution (center bar always 100%)
  const SIDE_SLOTS = 6;
  const recentPool = submissions.slice(-36);
  const belowSubs = recentPool
    .filter((s) => s.value < guessTargetNum)
    .sort((a, b) => a.gap - b.gap)
    .slice(0, SIDE_SLOTS)
    .reverse();
  const aboveSubs = recentPool
    .filter((s) => s.value > guessTargetNum)
    .sort((a, b) => a.gap - b.gap)
    .slice(0, SIDE_SLOTS);
  const allSideSubs = [...belowSubs, ...aboveSubs];
  const maxGap = Math.max(1, ...allSideSubs.map((s) => s.gap));

  const leftPad = Array.from({ length: Math.max(0, SIDE_SLOTS - belowSubs.length) }, () => null);
  const rightPad = Array.from({ length: Math.max(0, SIDE_SLOTS - aboveSubs.length) }, () => null);
  const symmetricSlots: Array<{
    key: string;
    isCenter: boolean;
    heightPct: number;
    empty: boolean;
  }> = [
    ...leftPad.map((_, idx) => ({
      key: `lp-${idx}`,
      isCenter: false,
      heightPct: 8,
      empty: true,
    })),
    ...belowSubs.map((s) => ({
      key: s.id,
      isCenter: false,
      heightPct: Math.round(Math.max(14, Math.min(86, 86 - (s.gap / maxGap) * 70))),
      empty: false,
    })),
    { key: 'center-target', isCenter: true, heightPct: 100, empty: false },
    ...aboveSubs.map((s) => ({
      key: s.id,
      isCenter: false,
      heightPct: Math.round(Math.max(14, Math.min(86, 86 - (s.gap / maxGap) * 70))),
      empty: false,
    })),
    ...rightPad.map((_, idx) => ({
      key: `rp-${idx}`,
      isCenter: false,
      heightPct: 8,
      empty: true,
    })),
  ];

  const firstRound = stage.settings?.rollRounds?.[0];
  const prizeName = firstRound?.prizeName || stage.prizeLevel || '竞猜大奖';
  const prizeImg = firstRound?.prizeImageUrl || '';

  return (
    <div className="flex h-full w-full flex-col items-center justify-between gap-2 overflow-hidden text-center">
      {/* Top Row: Title + Live Status / Countdown / Submission Count */}
      <div className="flex w-full shrink-0 flex-nowrap items-center justify-between gap-2 px-1 whitespace-nowrap">
        <div className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-white">
          <BarChart3 className="h-4 w-4 shrink-0 text-amber-300" />
          <span className="truncate">{stage.name || '数字竞猜抽奖'}</span>
          <span className="text-white/35">·</span>
          <span className="font-mono text-amber-200">
            {phase === 'revealed' ? `目标数字：${guessTargetNum}` : '目标数字：???'}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {phase !== 'idle' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[13px] font-medium text-white">
              已收
              <strong className="font-mono text-[15px] font-bold text-amber-300">
                {submissions.length}
              </strong>
              个
            </span>
          )}
          {(phase === 'collecting' || phase === 'closed') && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[15px] font-bold ${
                phase === 'closed'
                  ? 'bg-red-500/35 text-red-100'
                  : remainingSec <= 5
                    ? 'animate-pulse bg-red-500/50 text-white'
                    : 'bg-emerald-500/30 text-emerald-100'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {phase === 'closed' ? '已截止' : formatGuessClock(remainingSec)}
            </span>
          )}
        </div>
      </div>

      {/* Center: Pre-start Prize & Rules Showcase / Live Gap Bar Chart / Revealed Winners */}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden py-1">
        {phase === 'idle' ? (
          <div className="flex h-full w-full max-w-[560px] items-center justify-center gap-5 px-3">
            <div className="flex aspect-[4/3] h-full max-h-[168px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-black/25 shadow-lg">
              {prizeImg ? (
                <img src={prizeImg} alt={prizeName} className="h-full w-full object-cover" />
              ) : (
                <Gift className="h-12 w-12 text-amber-300/90" />
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start justify-center gap-2 text-left">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/20 px-2.5 py-0.5 text-[13px] font-semibold text-amber-200">
                <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                {stage.name || '数字竞猜'}
              </span>
              <div className="max-w-full truncate text-[22px] font-bold leading-tight text-white">
                {prizeName}
              </div>
              <div className="text-[13px] leading-snug text-white/80">
                规则：每人填 {guessMaxDigits} 个数字，限时 {guessTotalSec} 秒，最接近目标值获奖
              </div>
              <div className="inline-flex items-baseline gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[13px] text-white/90">
                <span>中奖人数</span>
                <strong className="font-mono text-[20px] font-bold leading-none text-amber-300">
                  {guessWinnerCount}
                </strong>
                <span>人</span>
              </div>
            </div>
          </div>
        ) : phase === 'revealed' ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 px-2">
            <div className="inline-flex items-baseline gap-2 rounded-2xl border border-amber-300/60 bg-amber-400/20 px-4 py-1 text-white shadow-[0_0_24px_rgba(251,191,36,0.28)]">
              <span className="text-[13px] text-amber-100">揭晓目标数字</span>
              <strong className="font-mono text-[24px] font-bold leading-none text-amber-300">
                {guessTargetNum}
              </strong>
            </div>

            {topWinners.length === 0 ? (
              <div className="text-[13px] text-white/70">本次暂无收到有效数字</div>
            ) : (
              <div
                className={`grid w-full gap-2 overflow-y-auto ${
                  topWinners.length === 1
                    ? 'max-w-[260px] grid-cols-1'
                    : topWinners.length === 2
                      ? 'max-w-[460px] grid-cols-2'
                      : topWinners.length <= 6
                        ? 'grid-cols-3'
                        : 'grid-cols-4'
                }`}
              >
                {topWinners.map((sub, idx) => {
                  const primaryField = visibleFields[0] ?? roster.fields[0];
                  const gapText = guessAllowDecimal
                    ? sub.gap.toFixed(2)
                    : String(Math.round(sub.gap));
                  const compact = topWinners.length >= 4;
                  return (
                    <div
                      key={sub.id}
                      className={`flex flex-col items-center justify-center rounded-xl border border-amber-300/80 bg-amber-400/20 px-2 text-center shadow-[0_0_16px_rgba(251,191,36,0.2)] ${
                        compact ? 'py-1.5' : 'py-2.5'
                      }`}
                    >
                      <div className="mb-1 inline-flex items-center gap-1 text-[13px] font-semibold text-amber-200">
                        <Trophy className="h-3.5 w-3.5" />第 {idx + 1} 名
                      </div>
                      {showMemberAvatar && !compact && (
                        <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-400 text-[13px] font-bold text-slate-950">
                          {sub.participant.avatarText}
                        </div>
                      )}
                      <div className="max-w-full truncate text-[14px] font-bold text-white">
                        {formatStageMemberField(sub.participant, primaryField, stage)}
                      </div>
                      <div className="mt-1 rounded bg-black/35 px-2 py-0.5 font-mono text-[13px] text-amber-200">
                        猜 {sub.value} · 差 {gapText}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-full w-full flex-col justify-end gap-1.5 px-3 pt-2">
            <div className="flex min-h-0 w-full flex-1 items-end justify-center gap-1.5">
              {symmetricSlots.map((slot) => (
                <div
                  key={slot.key}
                  className="flex h-full max-w-[36px] flex-1 flex-col items-center justify-end"
                >
                  <div
                    style={{ height: `${slot.heightPct}%` }}
                    className={`w-full rounded-t-md transition-all duration-700 ${
                      slot.isCenter
                        ? 'bg-gradient-to-t from-amber-500 via-amber-300 to-yellow-100 shadow-[0_0_18px_rgba(251,191,36,0.6)]'
                        : slot.empty
                          ? 'bg-white/12'
                          : slot.heightPct >= 66
                            ? 'bg-gradient-to-t from-amber-400/50 to-amber-200/90'
                            : 'bg-gradient-to-t from-white/20 to-white/60'
                    }`}
                  />
                </div>
              ))}
            </div>
            <div className="h-px w-full bg-white/20" />
          </div>
        )}
      </div>
    </div>
  );
};

interface NumberGuessConsoleBarProps {
  guessState: GuessStageRuntimeState;
  canAdvanceNextStage: boolean;
  onRequestReset: () => void;
  onStartGuess: () => void;
  onCloseGuess: () => void;
  onRevealGuess: () => void;
  onNextStage: () => void;
}

export const NumberGuessConsoleBar: React.FC<NumberGuessConsoleBarProps> = ({
  guessState,
  canAdvanceNextStage,
  onRequestReset,
  onStartGuess,
  onCloseGuess,
  onRevealGuess,
  onNextStage,
}) => {
  const remainingSec = useRemainingSeconds(guessState);
  return (
    <div className="flex flex-nowrap items-center justify-between gap-3 overflow-x-auto rounded-2xl border border-violet-200 bg-white px-4 py-3 whitespace-nowrap shadow-xs">
      <div className="flex shrink-0 items-center gap-2.5 text-[13px]">
        <span className="font-bold text-[#2B1F52]">数字竞猜控场</span>
        <span
          className={`rounded-full px-2.5 py-0.5 font-semibold ${
            guessState.phase === 'collecting'
              ? 'bg-emerald-100 text-emerald-800'
              : guessState.phase === 'closed'
                ? 'bg-amber-100 text-amber-800'
                : guessState.phase === 'revealed'
                  ? 'bg-violet-100 text-violet-800'
                  : 'bg-slate-100 text-slate-600'
          }`}
        >
          {guessState.phase === 'collecting'
            ? '收卷中'
            : guessState.phase === 'closed'
              ? '已截止'
              : guessState.phase === 'revealed'
                ? '已公布'
                : '待开始'}
        </span>
        <span className="text-slate-600">
          倒计时{' '}
          <strong className="font-mono text-[15px] font-bold text-[#2B1F52]">
            {formatGuessClock(remainingSec)}
          </strong>
        </span>
        <span className="text-slate-300">|</span>
        <span className="text-slate-600">
          已收{' '}
          <strong className="font-mono text-[15px] font-bold text-amber-600">
            {guessState.submissions.length}
          </strong>{' '}
          个数字
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          disabled={guessState.phase === 'collecting'}
          onClick={onRequestReset}
          title="重置本轮竞猜记录"
          className="inline-flex h-7 w-[68px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-red-300 bg-red-50 text-[13px] font-semibold whitespace-nowrap text-red-700 transition hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3 w-3" />
          重置
        </button>

        {guessState.phase === 'idle' ? (
          <button
            type="button"
            onClick={onStartGuess}
            className="inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-[13px] font-bold whitespace-nowrap text-slate-950 shadow-xs transition hover:brightness-105 active:scale-95"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            开始活动
          </button>
        ) : guessState.phase === 'collecting' ? (
          <button
            type="button"
            onClick={onCloseGuess}
            className="inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-red-500 text-[13px] font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-red-600 active:scale-95"
          >
            <Square className="h-3 w-3 fill-current" />
            停止收卷
          </button>
        ) : guessState.phase === 'closed' ? (
          <button
            type="button"
            onClick={onRevealGuess}
            className="inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 text-[13px] font-bold whitespace-nowrap text-white shadow-xs transition hover:brightness-105 active:scale-95"
          >
            <Trophy className="h-3.5 w-3.5" />
            开奖公布
          </button>
        ) : (
          <button
            type="button"
            disabled={!canAdvanceNextStage}
            onClick={onNextStage}
            className="inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3F2E72] text-[13px] font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-[#32235D] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            下一步
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
