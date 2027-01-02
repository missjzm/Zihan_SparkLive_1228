import { RedPacketStageView, RedPacketConsoleBar } from '../../games/redPacketPlugin';
import { useConsoleRedPacket } from '../../services/useRedPacket';
import React, { useLayoutEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  Maximize2,
  Play,
  Radio,
  Square,
} from 'lucide-react';
import {
  ProjectLiveRuntimeState,
  ProjectStatus,
  RollLotteryRoundConfig,
  StudioProjectState,
  StudioStage,
  createDefaultProjectLiveState,
  getExcludedWinnerIdsForStage,
  getProjectAllLiveWinners,
  getUnifiedLotteryPool,
  isCustomPageStage,
  resolveScreenCanvasConfig,
} from '../../types/studio';
import { drawWinners, errorText } from '../../services/apiClient';
import { useConsoleRace } from '../../services/useRace';
import { HorseRaceConsoleBar, HorseRaceStageView, RaceClock } from '../../games/horseRacePlugin';
import { useConsoleGuess } from '../../services/useConsoleGuess';
import { openIndependentScreenWindow } from '../../utils/screenSync';
import { useRollControl } from '../../games/liveClocks';
import { detectStageGameKind, resolveStageRounds } from '../../games/registry';
import {
  RollingLotteryConsoleBar,
  RollingLotteryStageView,
} from '../../games/rollLotteryPlugin';
import {
  GuessClock,
  NumberGuessConsoleBar,
  NumberGuessStageView,
} from '../../games/numberGuessPlugin';
import { JoinCode, LiveDanmakuCanvas, LiveDanmakuProvider } from './LiveDanmakuCanvas';
import { LiveConsoleSidebar } from './LiveConsoleSidebar';
import { HelpHint } from './HelpHint';

export interface LiveConsoleWorkspaceProps {
  project: StudioProjectState;
  flush: () => Promise<void>;
  onUpdateStatus: (status: ProjectStatus) => void;
  onToggleStageEnabled: (uid: string, enabled: boolean) => void;
  onUpdateLiveState: (
    updater: (prev: ProjectLiveRuntimeState) => ProjectLiveRuntimeState,
    drawnAt?: number,
    revision?: string
  ) => void;
  onAllowRepeat: (uid: string) => void;
  onOpenProjection?: (seqIdx: number) => void;
  onBroadcastNotice?: (message: string) => void;
}

export const LiveConsoleWorkspace: React.FC<LiveConsoleWorkspaceProps> = ({
  project,
  flush,
  onUpdateStatus,
  onAllowRepeat,
  onToggleStageEnabled,
  onUpdateLiveState,
  onBroadcastNotice,
}) => {
  const liveState = project.liveState ?? createDefaultProjectLiveState();
  const sequentialStages = project.stages.filter((s) => s.runMode === 'sequential');
  const continuousStages = project.stages.filter((s) => s.runMode === 'continuous');
  const mainScreen = project.screens.find((s) => s.role === 'main') ?? project.screens[0];
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmRedrawOpen, setConfirmRedrawOpen] = useState(false);
  const drawing = React.useRef(false);
  const [isRolling, setIsRolling] = useState(false);
  const [confirmingRoll, setConfirmingRoll] = useState(false);

  const safeSeqIdx = Math.max(
    0,
    Math.min(liveState.activeSeqIdx, Math.max(0, sequentialStages.length - 1))
  );
  const currentSeqStage: StudioStage | null = sequentialStages[safeSeqIdx] ?? null;
  const activeStageUid = currentSeqStage?.uid ?? '';

  const setActiveSeqIdx = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(nextIdx, Math.max(0, sequentialStages.length - 1)));
    onUpdateLiveState((prev) => ({ ...prev, activeSeqIdx: clamped }));
  };

  const isCurrentCustom = Boolean(
    currentSeqStage && isCustomPageStage(currentSeqStage) && currentSeqStage.customScreen
  );
  const game = detectStageGameKind(currentSeqStage?.enabled && !isCurrentCustom ? currentSeqStage : null);
  const isPacket = game === 'red-packet-rain';
  const isCurrentRace = game === 'shake-horse';
  const isCurrentRolling = game === 'roll-lottery';
  const isCurrentNumberGuess = game === 'number-guess';

  // Stop transient rolling animation if operator switches active stage
  useLayoutEffect(() => {
    setIsRolling(false);
  }, [activeStageUid, isCurrentRolling]);

  // ==================== 1. Rolling Lottery Persistent Engine ====================
  const currentRounds = useMemo<RollLotteryRoundConfig[]>(
    () =>
      isCurrentRolling && currentSeqStage
        ? resolveStageRounds(currentSeqStage, project.prizePool)
        : [],
    [isCurrentRolling, currentSeqStage, project.prizePool]
  );

  const currentRound =
    currentRounds.find((r) => r.id === liveState.selectedRoundByStage[activeStageUid]) ??
    currentRounds[0] ??
    null;
  const currentRoundId = currentRound?.id ?? 'round-1';
  const stageWinnersMap = liveState.rollingWinnersByStage[activeStageUid] ?? {};
  const currentRoundWinners = stageWinnersMap[currentRoundId] ?? [];
  const targetWinnerCount = Math.max(1, currentRound?.winnerCount ?? 1);

  const poolMembers = useMemo(() => {
    if (!isCurrentRolling || !currentSeqStage) return project.roster.members;
    return getUnifiedLotteryPool(project.roster);
  }, [isCurrentRolling, currentSeqStage, project.roster]);

  // True cross-stage + cross-round anti-repeat exclusion pool
  const excludedIdsForRolling = useMemo(() => {
    if (!isCurrentRolling || !currentSeqStage) return new Set<string>();
    return getExcludedWinnerIdsForStage(project, currentSeqStage, currentRoundId);
  }, [isCurrentRolling, currentSeqStage, project, currentRoundId]);

  const eligiblePool = useMemo(() => {
    if (excludedIdsForRolling.size === 0) return poolMembers;
    return poolMembers.filter((p) => !excludedIdsForRolling.has(p.id));
  }, [poolMembers, excludedIdsForRolling]);

  const shuffleIntervalMs =
    currentSeqStage?.settings?.scrollSpeed === 'slow'
      ? 140
      : currentSeqStage?.settings?.scrollSpeed === 'fast'
        ? 40
        : 75;

  const rollFrame = useRollControl({
    projectId: project.id, stageUid: isCurrentRolling ? activeStageUid : '',
    roundId: currentRoundId, isRolling, intervalMs: shuffleIntervalMs,
  });

  const handleStartRoll = () => {
    if (!isCurrentRolling || !activeStageUid || drawing.current || eligiblePool.length === 0) return;
    // Keep the previous result until a redraw is committed.
    setIsRolling(true);
  };

  const handleConfirmLockRoll = async () => {
    if (!isCurrentRolling || !isRolling || drawing.current || !activeStageUid || !currentRound) return;
    drawing.current = true;
    setConfirmingRoll(true);
    try {
      await flush();
      const result = await drawWinners(
        project.id, activeStageUid, currentRound.id, targetWinnerCount, eligiblePool.map((p) => p.id)
      );
      onUpdateLiveState((prev) => ({
        ...prev,
        rollingWinnersByStage: {
          ...prev.rollingWinnersByStage,
          [activeStageUid]: {
            ...prev.rollingWinnersByStage[activeStageUid],
            [currentRound.id]: result.winners,
          },
        },
      }), result.drawnAt, result.revision);
    } catch (err) {
      window.alert(`未能确认抽奖结果：${errorText(err)}。请先核对服务端开奖记录，再决定是否重抽。`);
    } finally {
      drawing.current = false;
      setConfirmingRoll(false);
      setIsRolling(false);
    }
  };

  const packets = useConsoleRedPacket(project.id, isPacket ? activeStageUid : '', flush, onUpdateLiveState);
  const race = useConsoleRace(project.id, isCurrentRace ? activeStageUid : '', flush, onUpdateLiveState);
  const guess = useConsoleGuess(project.id, isCurrentNumberGuess ? activeStageUid : '', flush, onUpdateLiveState);
  const handleStartGuess = () => void guess.run('start');
  const handleCloseGuess = () => void guess.run('close');
  const handleRevealGuess = (targetNumber?: string) =>
    void guess.run('reveal', targetNumber ? { targetNumber } : undefined);
  const handleSetGuessTarget = (targetNumber: string) =>
    void guess.run('target', { targetNumber });

  // ==================== 3. Navigation, Reset & Shared Canvas ====================
  const currentRoundIdx = currentRound
    ? currentRounds.findIndex((r) => r.id === currentRound.id)
    : -1;

  const canGoPrev = isCurrentRolling
    ? !isRolling && currentRoundIdx > 0
    : safeSeqIdx > 0;
  const canGoNext = isCurrentRolling
    ? !isRolling && currentRoundIdx >= 0 && currentRoundIdx < currentRounds.length - 1
    : safeSeqIdx < sequentialStages.length - 1;

  const selectRollRound = (roundId: string) => {
    if (isRolling || drawing.current) return;
    onUpdateLiveState(prev => ({
      ...prev, selectedRoundByStage: { ...prev.selectedRoundByStage, [activeStageUid]: roundId },
    }));
    void flush();
  };

  const handlePrevItem = () => {
    if (isCurrentRolling) {
      if (isRolling || currentRoundIdx <= 0) return;
      selectRollRound(currentRounds[currentRoundIdx - 1].id);
      return;
    }
    if (safeSeqIdx > 0) setActiveSeqIdx(safeSeqIdx - 1);
  };

  const handleNextItem = () => {
    if (isCurrentRolling) {
      if (isRolling || currentRoundIdx < 0 || currentRoundIdx >= currentRounds.length - 1) return;
      selectRollRound(currentRounds[currentRoundIdx + 1].id);
      return;
    }
    if (safeSeqIdx < sequentialStages.length - 1) setActiveSeqIdx(safeSeqIdx + 1);
  };

  const markCompleteAndNext = () => {
    if (!currentSeqStage) return;
    onUpdateLiveState((prev) => {
      const nextCompleted = prev.completedUids.includes(currentSeqStage.uid)
        ? prev.completedUids
        : [...prev.completedUids, currentSeqStage.uid];
      const nextIdx =
        safeSeqIdx < sequentialStages.length - 1 ? safeSeqIdx + 1 : prev.activeSeqIdx;
      return {
        ...prev,
        completedUids: nextCompleted,
        activeSeqIdx: nextIdx,
      };
    });
  };

  const handleResetCurrentStage = () => {
    if (!activeStageUid) return;
    if (isPacket) {
      void packets.reset();
      setConfirmResetOpen(false);
      return;
    }
    if (isCurrentRace || isCurrentNumberGuess) {
      void (isCurrentRace ? race : guess).run('reset');
      setConfirmResetOpen(false);
      return;
    }
    setIsRolling(false);
    onUpdateLiveState((prev) => ({
      ...prev,
      rollingWinnersByStage: {
        ...prev.rollingWinnersByStage,
        [activeStageUid]: {},
      },
    }));
    setConfirmResetOpen(false);
  };

  const getShortScreenName = (screenId: string) => {
    const sc = project.screens.find((s) => s.id === screenId);
    return sc ? sc.name.split('（')[0] : '主屏';
  };

  const resolvedCanvasConfig = useMemo(() => {
    if (!mainScreen) return null;
    const baseCfg =
      (isCurrentCustom ? currentSeqStage?.customScreen : null) ??
      currentSeqStage?.customScreen ??
      mainScreen.config;
    return resolveScreenCanvasConfig(baseCfg, project.globalStyle, true, isCurrentCustom);
  }, [mainScreen, isCurrentCustom, currentSeqStage?.customScreen, project.globalStyle]);

  const liveWinnersForCanvas = useMemo(
    () =>
      getProjectAllLiveWinners(project).map((w) => ({
        name: w.name,
        prize: w.prize,
      })),
    [project]
  );

  const liveStageContent =
    isCurrentRolling && currentSeqStage && currentRound ? (
      <RollingLotteryStageView
        stage={currentSeqStage}
        roster={project.roster}
        currentRound={currentRound}
        isRolling={isRolling}
        frame={rollFrame}
        eligiblePool={eligiblePool}
        lockedWinners={currentRoundWinners}
      />
    ) : isPacket ? (
      packets.snapshot ? <RedPacketStageView snapshot={packets.snapshot} soundEnabled={false}
        joinCode={<JoinCode id={project.id} />} /> : <span>同步红包雨中…</span>
    ) : isCurrentRace ? (
      race.snapshot ? <HorseRaceStageView key={activeStageUid} snapshot={race.snapshot}
        overtake={race.overtake} /> : <span>同步赛道中…</span>
    ) : isCurrentNumberGuess && currentSeqStage ? (
      guess.snapshot ? (
        <NumberGuessStageView key={activeStageUid} snapshot={guess.snapshot}
          pulseSeq={guess.pulseSeq} latestSubmission={guess.latestSubmission} />
      ) : <span>同步竞猜中…</span>
    ) : undefined;

  const danmakuVisible = liveState.danmakuVisible ?? Boolean(resolvedCanvasConfig?.danmakuEnabled);
  const activeContCount = continuousStages.filter((s) => s.enabled).length;

  return (
    <LiveDanmakuProvider projectId={project.id} moderator>
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F3F4F8] text-slate-900">
      {/* Main 3-Column Control Deck (Sidebars flush against top header) */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* LEFT: Sequential Stage Cue Queue */}
        <aside className="flex min-h-0 w-full shrink-0 flex-col border-b border-slate-200/90 bg-[#F8F9FC] lg:w-[272px] lg:border-r lg:border-b-0">
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/85 px-4 whitespace-nowrap">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
                <ListOrdered className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-[14px] font-bold tracking-tight text-slate-900">
                主屏顺序环节队列
              </span>
            </div>
            <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[12px] font-semibold text-[#4F46E5]">
              {liveState.completedUids.length}/{sequentialStages.length}
            </span>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3.5">
            {sequentialStages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-[13px] text-slate-400">
                请先在「活动编排」中添加顺序活动
              </div>
            ) : (
              sequentialStages.map((st, idx) => {
                const isActive = idx === safeSeqIdx;
                const isDone = liveState.completedUids.includes(st.uid);

                return (
                  <button
                    key={st.uid}
                    type="button"
                    onClick={() => setActiveSeqIdx(idx)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                      isActive
                        ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-sm'
                        : isDone
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                          : 'border-slate-200/80 bg-white text-slate-800 hover:border-indigo-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex min-w-[30px] items-center justify-center rounded px-1.5 py-0.5 font-mono text-[15px] font-bold ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : isDone
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-indigo-50 text-[#4F46E5]'
                          }`}
                        >
                          {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                        </span>
                        <span className="truncate text-[13px] font-semibold">{st.name}</span>
                      </div>
                      <div
                        className={`mt-1 truncate text-[13px] ${
                          isActive ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        {st.play} · 投放：{getShortScreenName(st.assignedScreenIds[0] ?? 'screen-main')}
                      </div>
                    </div>

                    <span className="shrink-0 text-[13px] font-semibold">
                      {isActive ? (
                        <span className="rounded bg-white/18 px-1.5 py-0.5 text-indigo-100">
                          控场中
                        </span>
                      ) : isDone ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <span className="text-slate-400">待执行</span>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* CENTER: Live Control Strip + Main Screen Mirror + Operator Bars */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-5">
            <div className="mx-auto w-full max-w-5xl space-y-4">
              {/* Compact Live Control Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-white/95 px-4 py-2.5 shadow-2xs">
                <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-slate-600">
                  <h1 className="text-[15px] font-bold text-slate-900">活动控制台</h1>
                  <span className="h-4 w-px bg-slate-200/80" />
                  <span>
                    主屏当前：
                    <strong className="ml-1 text-slate-900">
                      {currentSeqStage ? currentSeqStage.name : '暂无顺序活动'}
                    </strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    持续开放：
                    <strong className="font-mono text-[15px] font-bold text-emerald-700">
                      {activeContCount}
                    </strong>{' '}
                    项
                  </span>
                  <HelpHint
                    align="left"
                    text="所有开奖结果已自动持久化防刷新丢失，并按全局禁重设置跨环节排重；点击右侧「打开主屏投屏」可弹出独立纯净投屏窗口拖入舞台扩展显示器。"
                  />
                </div>

                <div className="flex flex-nowrap items-center gap-2 whitespace-nowrap">
                  {project.status !== 'live' ? (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus('live')}
                      className="inline-flex h-8 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-emerald-700"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      开始正式活动
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus('ended')}
                      className="inline-flex h-8 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 text-[13px] font-semibold whitespace-nowrap text-red-700 transition hover:bg-red-600 hover:text-white"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      结束本场活动
                    </button>
                  )}

                  {project.status === 'ended' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus('preparing')}
                      className="inline-flex h-8 w-[112px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-indigo-50/60 text-[13px] font-medium whitespace-nowrap text-[#4F46E5] hover:bg-indigo-50"
                    >
                      切回准备中
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => mainScreen && openIndependentScreenWindow(project.id, mainScreen.id)}
                    title="在新窗口打开无边框纯净主屏画面，可直接拖到舞台 HDMI / LED 扩展屏全屏播放"
                    className="inline-flex h-8 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#4338CA]"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
                    打开主屏投屏
                  </button>
                </div>
              </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm">
              <div className="mb-2.5 flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap px-1 text-[13px]">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[13px] font-semibold text-emerald-800">
                    <Radio className="h-3 w-3" />
                    主屏实时画面
                  </span>
                  <span className="truncate font-bold text-slate-900">
                    {currentSeqStage?.name ?? '等待开启'}
                  </span>
                </div>
                <span className="shrink-0 text-slate-500">
                  绑定屏幕：{getShortScreenName(currentSeqStage?.assignedScreenIds[0] ?? 'screen-main')}
                  {resolvedCanvasConfig ? ` · ${resolvedCanvasConfig.aspect}` : ''}
                </span>
              </div>

              {resolvedCanvasConfig && (
                <div className="relative rounded-xl">
                  <LiveDanmakuCanvas
                    projectId={project.id}
                    config={{ ...resolvedCanvasConfig, danmakuEnabled: danmakuVisible }}
                    stage={isCurrentCustom ? null : currentSeqStage}
                    interactive={false}
                    liveStageContent={liveStageContent}
                    liveClock={race.snapshot ? <RaceClock snapshot={race.snapshot} /> : guess.snapshot && <GuessClock snapshot={guess.snapshot} />}
                    liveWinners={liveWinnersForCanvas}
                  />

                  {/* Main Screen Bottom-Right Micro Ghost Controls: 上一个 / 下一个 / 确认 */}
                  <div className="absolute right-2 bottom-2 z-30 flex flex-nowrap items-center gap-0.5 opacity-[0.18] transition-opacity duration-200 hover:opacity-90">
                    <button
                      type="button"
                      disabled={!canGoPrev}
                      onClick={handlePrevItem}
                      title="上一个"
                      aria-label="上一个"
                      className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-white/90 transition hover:bg-black/45 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canGoNext}
                      onClick={handleNextItem}
                      title="下一个"
                      aria-label="下一个"
                      className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-white/90 transition hover:bg-black/45 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={
                        isCurrentRolling
                          ? !isRolling || confirmingRoll
                          : isCurrentNumberGuess
                            ? guess.busy || (guess.snapshot?.phase !== 'collecting' && guess.snapshot?.phase !== 'closed')
                            : !currentSeqStage
                      }
                      onClick={() => {
                        if (isCurrentRolling) {
                          handleConfirmLockRoll();
                        } else if (isCurrentNumberGuess) {
                          if (guess.snapshot?.phase === 'collecting') handleCloseGuess();
                          else if (guess.snapshot?.phase === 'closed') handleRevealGuess();
                        } else if (
                          currentSeqStage &&
                          !liveState.completedUids.includes(currentSeqStage.uid)
                        ) {
                          onUpdateLiveState((prev) => ({
                            ...prev,
                            completedUids: [...prev.completedUids, currentSeqStage.uid],
                          }));
                        }
                      }}
                      title="确认"
                      aria-label="确认"
                      className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-emerald-200 transition hover:bg-emerald-600/75 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modular Game Plugin Operator Bars */}
            {isPacket && packets.error && (
              <button className="text-sm text-rose-700" onClick={packets.reload}>{packets.error} · 重新同步</button>
            )}
            {isPacket && packets.snapshot && (
              <RedPacketConsoleBar snapshot={packets.snapshot} control={packets} ended={project.status === 'ended'}
                hasNext={safeSeqIdx < sequentialStages.length - 1} onNext={markCompleteAndNext}
                onReset={() => setConfirmResetOpen(true)} />
            )}
            {isCurrentRace && race.error && (
              <button className="text-sm text-rose-700" onClick={race.reload}>{race.error} · 重新同步</button>
            )}
            {isCurrentRace && race.snapshot && (
              <HorseRaceConsoleBar snapshot={race.snapshot} busy={race.busy} ended={project.status === 'ended'}
                canAdvance={canGoNext} onNext={markCompleteAndNext} onReset={() => setConfirmResetOpen(true)}
                onStart={() => void race.run('start')} onFinish={() => void race.run('finish')} />
            )}
            {isCurrentNumberGuess && guess.error && (
              <button className="text-sm text-rose-700" onClick={guess.reload}>{guess.error} · 重新同步</button>
            )}
            {isCurrentNumberGuess && guess.snapshot && (
              <NumberGuessConsoleBar
                snapshot={guess.snapshot}
                busy={guess.busy}
                canAdvanceNextStage={safeSeqIdx < sequentialStages.length - 1}
                onRequestReset={() => setConfirmResetOpen(true)}
                onStartGuess={handleStartGuess}
                onCloseGuess={handleCloseGuess}
                onRevealGuess={handleRevealGuess}
                onSetTarget={handleSetGuessTarget}
                onNextStage={markCompleteAndNext}
              />
            )}

            {isCurrentRolling && currentRound && (
              <RollingLotteryConsoleBar
                rounds={currentRounds}
                currentRound={currentRound}
                stageWinnersMap={stageWinnersMap}
                isRolling={isRolling}
                confirmingRoll={confirmingRoll}
                eligibleCount={eligiblePool.length}
                canGoNextRound={canGoNext}
                canAdvanceNextStage={safeSeqIdx < sequentialStages.length - 1}
                poolSize={poolMembers.length}
                onSelectRound={selectRollRound}
                onAllowRepeat={() => { onAllowRepeat(activeStageUid); void flush(); }}
                onRequestResetAll={() => setConfirmResetOpen(true)}
                onRequestRedrawRound={() => setConfirmRedrawOpen(true)}
                onStartRoll={handleStartRoll}
                onConfirmLock={handleConfirmLockRoll}
                onNextStep={() => {
                  if (canGoNext) handleNextItem();
                  else if (safeSeqIdx < sequentialStages.length - 1) markCompleteAndNext();
                }}
              />
            )}

            {/* Cue Step Transport Controls */}
            {sequentialStages.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <button
                  type="button"
                  disabled={safeSeqIdx <= 0}
                  onClick={() => setActiveSeqIdx(safeSeqIdx - 1)}
                  className="inline-flex h-9 w-[116px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 text-[13px] font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  上一环节
                </button>

                <button
                  type="button"
                  onClick={markCompleteAndNext}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#4F46E5] px-5 text-[13px] font-semibold text-white shadow-xs transition hover:bg-[#4338CA]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {safeSeqIdx < sequentialStages.length - 1
                    ? '完成本环节并切入下一环节'
                    : '标记本环节已完成'}
                </button>

                <button
                  type="button"
                  disabled={safeSeqIdx >= sequentialStages.length - 1}
                  onClick={() => setActiveSeqIdx(safeSeqIdx + 1)}
                  className="inline-flex h-9 w-[116px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 text-[13px] font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  下一环节
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
          </main>
        </div>

        <LiveConsoleSidebar {...{ project, continuousStages, danmakuVisible, getShortScreenName,
          onToggleStageEnabled, onUpdateLiveState, onBroadcastNotice }} />
      </div>

      {/* Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={() => setConfirmResetOpen(false)}
        >
          <div
            className="w-full max-w-[380px] rounded-2xl border border-red-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15px] font-bold text-slate-900">
                  {isCurrentRace ? '确认重置赛道？' : isCurrentNumberGuess ? '确认重置本轮竞猜？' : '确认重置全部轮次？'}
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                  {isPacket ? '所有轮次的红包记录、个人战绩和榜单都会被清空，重置后不可恢复。' : isCurrentRace ? '本轮赛马成绩与获奖名单将被清空，重置后不可恢复。' : isCurrentNumberGuess
                    ? `此操作将清空「${currentSeqStage?.name ?? '数字竞猜抽奖'}」已收到的全部答卷与开奖结果，重置后不可恢复。`
                    : `此操作将清空「${currentSeqStage?.name ?? '当前环节'}」所有已完成轮次的开奖记录，重置后不可恢复。`}
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleResetCurrentStage}
                className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg bg-red-600 text-[13px] font-semibold text-white transition hover:bg-red-700"
              >
                确认重置
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Redraw Current Round Confirmation Modal */}
      {confirmRedrawOpen && currentRound && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={() => setConfirmRedrawOpen(false)}
        >
          <div
            className="w-full max-w-[380px] rounded-2xl border border-amber-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15px] font-bold text-slate-900">
                  确认重新抽取「{currentRound.label}」？
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                  此操作将清空「{currentRound.label} · {currentRound.prizeName}」已锁定的{' '}
                  {currentRoundWinners.length} 位中奖结果，并立即重新开始滚动。
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRedrawOpen(false)}
                className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmRedrawOpen(false);
                  handleStartRoll();
                }}
                className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg bg-amber-500 text-[13px] font-semibold text-white transition hover:bg-amber-600"
              >
                确认重抽
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </LiveDanmakuProvider>
  );
};
