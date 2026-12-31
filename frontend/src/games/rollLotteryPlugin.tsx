import React from 'react';
import { useRollTick } from './liveClocks';
import type { RollingFrameSyncPayload } from '../utils/screenSync';
import { Award, CheckCircle2, ChevronRight, Gift, Play, RotateCcw } from 'lucide-react';
import {
  ParticipantRecord,
  RollLotteryRoundConfig,
  RosterConfig,
  StudioStage,
} from '../types/studio';
import {
  formatStageMemberField,
  getStageCardGridClass,
  resolveStageDisplayFields,
} from './registry';

interface RollingLotteryStageViewProps {
  stage: StudioStage;
  roster: RosterConfig;
  currentRound: RollLotteryRoundConfig;
  isRolling: boolean;
  frame: RollingFrameSyncPayload | null;
  eligiblePool: ParticipantRecord[];
  lockedWinners: ParticipantRecord[];
}

export const RollingLotteryStageView: React.FC<RollingLotteryStageViewProps> = ({
  stage,
  roster,
  currentRound,
  isRolling,
  frame,
  eligiblePool,
  lockedWinners,
}) => {
  const rollTick = useRollTick(isRolling ? frame : null);
  const targetWinnerCount = Math.max(1, currentRound.winnerCount ?? 1);
  const hasLockedCurrentRound = !isRolling && lockedWinners.length > 0;
  const showMemberAvatar = stage.settings?.showAvatar !== false;
  const visibleFields = resolveStageDisplayFields(
    roster,
    stage,
    hasLockedCurrentRound ? 'win' : 'activity'
  );

  const shownCards: ParticipantRecord[] = isRolling
    ? eligiblePool.length > 0
      ? Array.from(
          { length: Math.min(targetWinnerCount, eligiblePool.length) },
          (_, i) => eligiblePool[(rollTick + i) % eligiblePool.length]
        )
      : []
    : hasLockedCurrentRound
      ? lockedWinners
      : [];

  const compactMode = shownCards.length >= 7;
  const singleMode = shownCards.length === 1;
  const medMode = shownCards.length <= 4;

  return (
    <div className="flex h-full w-full flex-col items-center justify-between gap-2 overflow-hidden text-center">
      <div className="flex w-full shrink-0 items-center justify-between gap-2 px-1">
        <div className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-white">
          <Award className="h-4 w-4 shrink-0 text-amber-300" />
          <span className="truncate">{currentRound.label}</span>
          <span className="text-white/40">·</span>
          <span className="truncate text-amber-200">{currentRound.prizeName}</span>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-medium ${
            isRolling
              ? 'bg-amber-400/30 text-amber-100'
              : hasLockedCurrentRound
                ? 'bg-emerald-500/30 text-emerald-100'
                : 'bg-white/15 text-white/85'
          }`}
        >
          {isRolling
            ? `滚动中 · ${shownCards.length} 人`
            : hasLockedCurrentRound
              ? `已开奖 · ${lockedWinners.length} 人`
              : `待开始 · ${targetWinnerCount} 人`}
        </span>
      </div>

      <div className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden py-1">
        {!isRolling && !hasLockedCurrentRound ? (
          <div className="flex h-full w-full max-w-[560px] items-center justify-center gap-5 px-3">
            <div className="flex aspect-[4/3] h-full max-h-[168px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-black/25 shadow-lg">
              {currentRound.prizeImageUrl ? (
                <img
                  src={currentRound.prizeImageUrl}
                  alt={currentRound.prizeName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Gift className="h-12 w-12 text-amber-300/90" />
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start justify-center gap-2 text-left">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/20 px-2.5 py-0.5 text-[13px] font-semibold text-amber-200">
                <Award className="h-3.5 w-3.5 shrink-0" />
                {currentRound.label}
              </span>
              <div className="max-w-full truncate text-[22px] font-bold leading-tight text-white">
                {currentRound.prizeName || '惊喜好礼'}
              </div>
              <div className="text-[13px] leading-snug text-white/80">
                规则：随机滚动抽取，定格揭晓中奖名单
              </div>
              <div className="inline-flex items-baseline gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[13px] text-white/90">
                <span>中奖人数</span>
                <strong className="font-mono text-[20px] font-bold leading-none text-amber-300">
                  {targetWinnerCount}
                </strong>
                <span>人</span>
              </div>
            </div>
          </div>
        ) : shownCards.length === 0 ? (
          <div className="text-[13px] text-white/65">暂无可抽人员，请先在「人员管理」导入名单</div>
        ) : (
          <div className={`grid gap-2 ${getStageCardGridClass(shownCards.length)}`}>
            {shownCards.map((p, idx) => {
              const primaryField = visibleFields[0] ?? roster.fields[0];
              const extraFields = visibleFields.slice(1);
              return (
                <div
                  key={`${p.id}-${idx}`}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2 text-center transition-all ${
                    singleMode ? 'py-5' : compactMode ? 'py-1.5' : medMode ? 'py-3' : 'py-2'
                  } ${
                    hasLockedCurrentRound
                      ? 'border-amber-300 bg-amber-400/25 shadow-[0_0_18px_rgba(251,191,36,0.28)]'
                      : isRolling
                        ? 'border-amber-300/50 bg-white/15'
                        : 'border-white/20 bg-white/[0.09]'
                  }`}
                >
                  {showMemberAvatar && (
                    <div
                      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-orange-400 to-rose-400 font-bold text-slate-950 ${
                        singleMode
                          ? 'mb-2 h-12 w-12 text-[20px]'
                          : compactMode
                            ? 'mb-1 h-6 w-6 text-[13px]'
                            : 'mb-1.5 h-8 w-8 text-[13px]'
                      }`}
                    >
                      {p.avatarText}
                    </div>
                  )}
                  <div
                    className={`max-w-full truncate font-bold text-white ${
                      singleMode ? 'text-[22px]' : compactMode ? 'text-[13px]' : 'text-[15px]'
                    }`}
                  >
                    {formatStageMemberField(p, primaryField, stage)}
                  </div>
                  {extraFields.length > 0 && !compactMode && (
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                      {extraFields.map((f) => (
                        <span
                          key={f.key}
                          className="rounded bg-black/30 px-1.5 py-0.5 text-[13px] text-amber-100/90"
                        >
                          {formatStageMemberField(p, f, stage)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {!isRolling && !hasLockedCurrentRound && !eligiblePool.length && (
        <div role="status" className="shrink-0 rounded-xl border border-rose-300 bg-rose-950/90 px-4 py-2 text-sm font-bold text-rose-100">
          暂无剩余可抽人员，请在控制台允许重复中奖或补充名单
        </div>
      )}
      {hasLockedCurrentRound && (
        <div className="shrink-0 rounded-full bg-white/15 px-3.5 py-0.5 text-[13px] font-medium text-amber-100">
          恭喜获得「{currentRound.prizeName}」
        </div>
      )}
    </div>
  );
};

interface RollingLotteryConsoleBarProps {
  rounds: RollLotteryRoundConfig[];
  currentRound: RollLotteryRoundConfig;
  stageWinnersMap: Record<string, ParticipantRecord[]>;
  isRolling: boolean;
  confirmingRoll: boolean;
  eligibleCount: number;
  poolSize: number;
  onAllowRepeat: () => void;
  canGoNextRound: boolean;
  canAdvanceNextStage: boolean;
  onSelectRound: (roundId: string) => void;
  onRequestResetAll: () => void;
  onRequestRedrawRound: () => void;
  onStartRoll: () => void;
  onConfirmLock: () => void;
  onNextStep: () => void;
}

export const RollingLotteryConsoleBar: React.FC<RollingLotteryConsoleBarProps> = ({
  rounds,
  currentRound,
  stageWinnersMap,
  isRolling,
  confirmingRoll,
  eligibleCount,
  poolSize,
  onAllowRepeat,
  canGoNextRound,
  canAdvanceNextStage,
  onSelectRound,
  onRequestResetAll,
  onRequestRedrawRound,
  onStartRoll,
  onConfirmLock,
  onNextStep,
}) => {
  const currentRoundWinners = stageWinnersMap[currentRound.id] ?? [];
  const hasLockedCurrentRound = !isRolling && currentRoundWinners.length > 0;

  const empty = eligibleCount === 0;
  const short = eligibleCount < Math.max(1, currentRound.winnerCount);
  return (
    <div className="space-y-2 rounded-2xl border border-violet-200 bg-white px-4 py-3 shadow-xs">
    <div className="flex flex-wrap items-center justify-between gap-3 overflow-x-auto whitespace-nowrap">
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-[13px] font-bold text-[#2B1F52]">滚动抽奖控场</span>
        <span role="status" className={`rounded-full px-3 py-1 text-sm font-bold ${empty
          ? 'bg-red-600 text-white' : short ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
          {empty ? '可抽 0 人' : short ? `仅剩 ${eligibleCount} 人，不足本轮名额` : `剩余可抽 ${eligibleCount} 人`}
        </span>
        <div className="flex items-center gap-1.5">
          {rounds.map((r) => {
            const won = (stageWinnersMap[r.id] ?? []).length;
            const isDone = won > 0;
            const selected = currentRound.id === r.id;
            return (
              <button
                key={r.id}
                type="button"
                disabled={isRolling}
                onClick={() => onSelectRound(r.id)}
                className={`relative inline-flex h-8 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border text-[13px] font-semibold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  selected
                    ? isDone
                      ? 'border-emerald-500 bg-[#3F2E72] text-white ring-2 ring-emerald-400/50'
                      : 'border-[#3F2E72] bg-[#3F2E72] text-white'
                    : isDone
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-violet-200 bg-[#FAF9FE] text-slate-700 hover:border-violet-400'
                }`}
              >
                {isDone && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      selected ? 'text-emerald-300' : 'text-emerald-600'
                    }`}
                  />
                )}
                <span>{r.label}</span>
                <span
                  className={`font-mono text-[13px] ${
                    isDone
                      ? selected
                        ? 'text-emerald-200'
                        : 'text-emerald-700'
                      : 'opacity-80'
                  }`}
                >
                  {isDone ? `${won}/${r.winnerCount}` : `${r.winnerCount}人`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          disabled={isRolling}
          onClick={onRequestResetAll}
          title="重置全部轮次中奖记录"
          className="inline-flex h-7 w-[68px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-red-300 bg-red-50 text-[13px] font-semibold whitespace-nowrap text-red-700 transition hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3 w-3" />
          重置
        </button>

        {hasLockedCurrentRound && (
          <button
            type="button"
            disabled={eligibleCount === 0}
            onClick={onRequestRedrawRound}
            className="inline-flex h-8 w-[88px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-violet-200 bg-white text-[13px] font-medium whitespace-nowrap text-slate-700 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            重新抽取
          </button>
        )}

        {isRolling ? (
          <button
            type="button"
            disabled={confirmingRoll}
            onClick={onConfirmLock}
            className="inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 text-[13px] font-bold whitespace-nowrap text-white shadow-xs transition hover:brightness-105 active:scale-95"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {confirmingRoll ? '开奖确认中…' : '确认开奖'}
          </button>
        ) : hasLockedCurrentRound ? (
          <button
            type="button"
            disabled={!canGoNextRound && !canAdvanceNextStage}
            onClick={onNextStep}
            className="inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3F2E72] text-[13px] font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-[#32235D] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            下一步
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={eligibleCount === 0}
            onClick={onStartRoll}
            className="inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-[13px] font-bold whitespace-nowrap text-slate-950 shadow-xs transition hover:brightness-105 active:scale-95 disabled:opacity-45"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            开始滚动
          </button>
        )}
      </div>
    </div>
    {empty && !hasLockedCurrentRound && !isRolling && (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-red-50 p-2 text-sm text-red-800">
        <span>{poolSize ? '名单已全部中奖。也可切回上一轮重抽、重置全部轮次或补充名单。'
          : '名单为空，请先在「人员管理」补充名单或邀请观众签到。'}</span>
        <button type="button" onClick={onAllowRepeat} className="rounded-lg bg-red-600 px-3 py-2 font-bold text-white">
          本环节允许重复中奖
        </button>
      </div>
    )}
    </div>
  );
};
