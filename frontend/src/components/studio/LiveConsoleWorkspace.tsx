import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ListOrdered,
  Maximize2,
  Monitor,
  Pause,
  Play,
  Radio,
  Send,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  GuessStageRuntimeState,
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
  isNumberGuessStage,
  isRollingLotteryStage,
  resolveScreenCanvasConfig,
} from '../../types/studio';
import { drawWinners, errorText } from '../../services/apiClient';
import { cryptoRandomInt } from '../../utils/fairRandom';
import { openIndependentScreenWindow } from '../../utils/screenSync';
import { useRollControl } from '../../games/liveClocks';
import { resolveStageRounds } from '../../games/registry';
import {
  RollingLotteryConsoleBar,
  RollingLotteryStageView,
} from '../../games/rollLotteryPlugin';
import {
  NumberGuessConsoleBar,
  NumberGuessStageView,
  computeGuessTopWinners,
  generateFairGuessBatch,
  resolveGuessWinnerCount,
} from '../../games/numberGuessPlugin';
import { LiveDanmakuCanvas, LiveDanmakuProvider } from './LiveDanmakuCanvas';
import { LiveDanmakuControlPanel } from './LiveDanmakuControlPanel';
import { HelpHint } from './HelpHint';

interface LiveConsoleWorkspaceProps {
  project: StudioProjectState;
  flush: () => Promise<void>;
  onUpdateStatus: (status: ProjectStatus) => void;
  onToggleStageEnabled: (uid: string, enabled: boolean) => void;
  onUpdateLiveState: (
    updater: (prev: ProjectLiveRuntimeState) => ProjectLiveRuntimeState,
    drawnAt?: number,
    revision?: string
  ) => void;
  onUpdateStageRounds?: (uid: string, nextRounds: RollLotteryRoundConfig[]) => void;
  onOpenProjection?: (seqIdx: number) => void;
  onBroadcastNotice?: (message: string) => void;
}

export const LiveConsoleWorkspace: React.FC<LiveConsoleWorkspaceProps> = ({
  project,
  flush,
  onUpdateStatus,
  onToggleStageEnabled,
  onUpdateLiveState,
  onBroadcastNotice,
}) => {
  const liveState = project.liveState ?? createDefaultProjectLiveState();
  const sequentialStages = project.stages.filter((s) => s.runMode === 'sequential');
  const continuousStages = project.stages.filter((s) => s.runMode === 'continuous');
  const mainScreen = project.screens.find((s) => s.role === 'main') ?? project.screens[0];
  const subScreens = project.screens.filter((s) => s.role === 'sub');

  const [noticeText, setNoticeText] = useState('');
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
  const isCurrentRolling = Boolean(
    currentSeqStage && !isCurrentCustom && isRollingLotteryStage(currentSeqStage)
  );
  const isCurrentNumberGuess = Boolean(
    currentSeqStage && !isCurrentCustom && isNumberGuessStage(currentSeqStage)
  );

  // Stop transient rolling animation if operator switches active stage
  useEffect(() => {
    setIsRolling(false);
  }, [activeStageUid]);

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
  const hasLockedCurrentRound = !isRolling && currentRoundWinners.length > 0;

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
    if (!activeStageUid || drawing.current || eligiblePool.length === 0) return;
    // Keep the previous result until a redraw is committed.
    setIsRolling(true);
  };

  const handleConfirmLockRoll = async () => {
    if (!isRolling || drawing.current || !activeStageUid || !currentRound) return;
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

  // ==================== 2. Number Guessing Persistent Engine ====================
  const guessTotalSec = Math.max(5, currentSeqStage?.settings?.countdownSec ?? 30);
  const guessAllowDecimal = Boolean(currentSeqStage?.settings?.guessAllowDecimal);
  const guessTargetNum = useMemo(() => {
    const raw = Number(currentSeqStage?.settings?.guessTargetNumber ?? '618');
    return Number.isFinite(raw) ? raw : 618;
  }, [currentSeqStage?.settings?.guessTargetNumber]);
  const guessWinnerCount = resolveGuessWinnerCount(currentSeqStage);

  const currentGuessState: GuessStageRuntimeState = useMemo(
    () =>
      liveState.guessStateByStage[activeStageUid] ?? {
        phase: 'idle',
        remainingSec: guessTotalSec,
        submissions: [],
      },
    [liveState.guessStateByStage, activeStageUid, guessTotalSec]
  );

  // A deadline survives refresh and background-tab throttling. Migrate pre-deadline rounds once.
  useEffect(() => {
    if (!isCurrentNumberGuess || currentGuessState.phase !== 'collecting') return;
    const deadline = currentGuessState.endsAt;
    if (deadline === undefined) {
      onUpdateLiveState((prev) => ({
        ...prev,
        guessStateByStage: {
          ...prev.guessStateByStage,
          [activeStageUid]: { ...currentGuessState, endsAt: Date.now() + currentGuessState.remainingSec * 1000 },
        },
      }));
      return;
    }
    const timer = window.setTimeout(() => {
      onUpdateLiveState((prev) => {
        const cur = prev.guessStateByStage[activeStageUid];
        if (cur?.phase !== 'collecting' || cur.endsAt !== deadline) return prev;
        return {
          ...prev,
          guessStateByStage: {
            ...prev.guessStateByStage,
            [activeStageUid]: { ...cur, phase: 'closed', remainingSec: 0 },
          },
        };
      });
    }, Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [isCurrentNumberGuess, activeStageUid, currentGuessState.phase, currentGuessState.endsAt, onUpdateLiveState]);

  // Every 3 seconds during collecting phase: receive new guesses & refresh gap bar chart
  useEffect(() => {
    if (!isCurrentNumberGuess || !activeStageUid || currentGuessState.phase !== 'collecting') {
      return;
    }
    const poll = window.setInterval(() => {
      onUpdateLiveState((prev) => {
        const cur = prev.guessStateByStage[activeStageUid];
        if (cur?.phase !== 'collecting' || !cur.endsAt || Date.now() >= cur.endsAt) return prev;
        const batchSize = 2 + cryptoRandomInt(4);
        const batch = generateFairGuessBatch(
          project.roster,
          guessTargetNum,
          guessAllowDecimal,
          cur.submissions.length,
          batchSize
        );
        return {
          ...prev,
          guessStateByStage: {
            ...prev.guessStateByStage,
            [activeStageUid]: { ...cur, submissions: [...cur.submissions, ...batch] },
          },
        };
      });
    }, 3000);
    return () => window.clearInterval(poll);
  }, [
    isCurrentNumberGuess,
    activeStageUid,
    currentGuessState.phase,
    project.roster,
    guessTargetNum,
    guessAllowDecimal,
    onUpdateLiveState,
  ]);

  const handleStartGuess = () => {
    if (!activeStageUid) return;
    const initialBatch = generateFairGuessBatch(
      project.roster,
      guessTargetNum,
      guessAllowDecimal,
      0,
      3 + cryptoRandomInt(3)
    );
    onUpdateLiveState((prev) => ({
      ...prev,
      guessStateByStage: {
        ...prev.guessStateByStage,
        [activeStageUid]: {
          phase: 'collecting',
          endsAt: Date.now() + guessTotalSec * 1000,
          remainingSec: guessTotalSec,
          submissions: initialBatch,
          revealedWinners: undefined,
        },
      },
    }));
  };

  const handleCloseGuess = () => {
    if (!activeStageUid) return;
    onUpdateLiveState((prev) => {
      const cur = prev.guessStateByStage[activeStageUid];
      if (!cur) return prev;
      return {
        ...prev,
        guessStateByStage: {
          ...prev.guessStateByStage,
          [activeStageUid]: { ...cur, phase: 'closed', remainingSec: 0 },
        },
      };
    });
  };

  const handleRevealGuess = () => {
    if (!activeStageUid || !currentSeqStage) return;
    const excludedIds = getExcludedWinnerIdsForStage(project, currentSeqStage);
    const lockedWinners = computeGuessTopWinners(
      currentGuessState.submissions,
      guessWinnerCount,
      excludedIds
    );
    onUpdateLiveState((prev) => {
      const cur = prev.guessStateByStage[activeStageUid];
      if (!cur) return prev;
      return {
        ...prev,
        guessStateByStage: {
          ...prev.guessStateByStage,
          [activeStageUid]: {
            ...cur,
            phase: 'revealed',
            revealedWinners: lockedWinners,
          },
        },
      };
    });
  };

  const guessTopWinners = useMemo(() => {
    if (currentGuessState.revealedWinners && currentGuessState.revealedWinners.length > 0) {
      return currentGuessState.revealedWinners;
    }
    return computeGuessTopWinners(currentGuessState.submissions, guessWinnerCount);
  }, [currentGuessState.revealedWinners, currentGuessState.submissions, guessWinnerCount]);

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

  const handlePrevItem = () => {
    if (isCurrentRolling) {
      if (isRolling || currentRoundIdx <= 0) return;
      const prevRound = currentRounds[currentRoundIdx - 1];
      onUpdateLiveState((prev) => ({
        ...prev,
        selectedRoundByStage: { ...prev.selectedRoundByStage, [activeStageUid]: prevRound.id },
      }));
      return;
    }
    if (safeSeqIdx > 0) setActiveSeqIdx(safeSeqIdx - 1);
  };

  const handleNextItem = () => {
    if (isCurrentRolling) {
      if (isRolling || currentRoundIdx < 0 || currentRoundIdx >= currentRounds.length - 1) return;
      const nextRound = currentRounds[currentRoundIdx + 1];
      onUpdateLiveState((prev) => ({
        ...prev,
        selectedRoundByStage: { ...prev.selectedRoundByStage, [activeStageUid]: nextRound.id },
      }));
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
    if (isCurrentNumberGuess) {
      onUpdateLiveState((prev) => ({
        ...prev,
        guessStateByStage: {
          ...prev.guessStateByStage,
          [activeStageUid]: {
            phase: 'idle',
            remainingSec: guessTotalSec,
            submissions: [],
            revealedWinners: undefined,
          },
        },
      }));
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

  const handleSendNotice = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noticeText.trim();
    if (!trimmed) return;
    onUpdateLiveState((prev) => ({
      ...prev,
      broadcastHistory: [trimmed, ...prev.broadcastHistory.slice(0, 4)],
    }));
    onBroadcastNotice?.(trimmed);
    setNoticeText('');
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
    ) : isCurrentNumberGuess && currentSeqStage ? (
      <NumberGuessStageView
        stage={currentSeqStage}
        roster={project.roster}
        guessState={currentGuessState}
        topWinners={guessTopWinners}
      />
    ) : undefined;

  const danmakuVisible = liveState.danmakuVisible ?? Boolean(resolvedCanvasConfig?.danmakuEnabled);
  const activeContCount = continuousStages.filter((s) => s.enabled).length;

  return (
    <LiveDanmakuProvider projectId={project.id} moderator>
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-gradient-to-br from-[#EAE5FA] via-[#F2EFFC] to-[#FBF2EC] text-slate-900">
      {/* Compact Single-Row Live Control Strip */}
      <div className="flex flex-nowrap items-center justify-between gap-3 overflow-x-auto border-b border-violet-200/90 bg-white/95 px-6 py-2.5 whitespace-nowrap">
        <div className="flex shrink-0 items-center gap-3 text-[13px] text-slate-600">
          <h1 className="text-base font-bold text-[#2B1F52]">活动控制台</h1>
          <span className="h-5 w-px bg-violet-200/80" />
          <span>
            主屏当前：
            <strong className="ml-1 text-[#2B1F52]">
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

        {/* Lifecycle Controls + Launch Independent Main Screen Window */}
        <div className="flex flex-nowrap items-center gap-2 whitespace-nowrap">
          {project.status !== 'live' ? (
            <button
              type="button"
              onClick={() => onUpdateStatus('live')}
              className="inline-flex h-8 w-[132px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-emerald-700"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              开始正式活动
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onUpdateStatus('ended')}
              className="inline-flex h-8 w-[132px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 text-[13px] font-semibold whitespace-nowrap text-red-700 transition hover:bg-red-600 hover:text-white"
            >
              <Square className="h-3 w-3 fill-current" />
              结束本场活动
            </button>
          )}

          {project.status === 'ended' && (
            <button
              type="button"
              onClick={() => onUpdateStatus('preparing')}
              className="inline-flex h-8 w-[132px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-[13px] font-medium whitespace-nowrap text-[#3F2E72] hover:bg-violet-100"
            >
              切回准备中
            </button>
          )}

          <button
            type="button"
            onClick={() => mainScreen && openIndependentScreenWindow(project.id, mainScreen.id)}
            title="在新窗口打开无边框纯净主屏画面，可直接拖到舞台 HDMI / LED 扩展屏全屏播放"
            className="inline-flex h-8 w-[132px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#32235D]"
          >
            <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
            打开主屏投屏
          </button>
        </div>
      </div>

      {/* Main 3-Column Control Deck */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* LEFT: Sequential Stage Cue Queue */}
        <aside className="flex min-h-0 w-full shrink-0 flex-col overflow-y-auto border-b border-violet-200/90 bg-[#F7F5FE] p-4 lg:w-[272px] lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B1F52]">
              <ListOrdered className="h-4 w-4 text-violet-600" />
              主屏顺序环节队列
            </span>
            <span className="font-mono text-[13px] text-slate-500">
              {liveState.completedUids.length}/{sequentialStages.length}
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {sequentialStages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-violet-300 bg-white p-6 text-center text-[13px] text-slate-400">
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
                        ? 'border-[#3F2E72] bg-[#3F2E72] text-white shadow-sm'
                        : isDone
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                          : 'border-violet-200/80 bg-white text-slate-800 hover:border-violet-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex min-w-[30px] items-center justify-center rounded px-1.5 py-0.5 font-mono text-[15px] font-bold ${
                            isActive
                              ? 'bg-amber-400 text-slate-950'
                              : isDone
                                ? 'bg-emerald-200 text-emerald-900'
                                : 'bg-violet-100 text-violet-800'
                          }`}
                        >
                          {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                        </span>
                        <span className="truncate text-[13px] font-semibold">{st.name}</span>
                      </div>
                      <div
                        className={`mt-1 truncate text-[13px] ${
                          isActive ? 'text-violet-200' : 'text-slate-500'
                        }`}
                      >
                        {st.play} · 投放：{getShortScreenName(st.assignedScreenIds[0] ?? 'screen-main')}
                      </div>
                    </div>

                    <span className="shrink-0 text-[13px] font-semibold">
                      {isActive ? (
                        <span className="rounded bg-white/20 px-1.5 py-0.5 text-amber-200">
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

        {/* CENTER: Exact Main Screen Mirror (1:1 with 大屏设置) + Modular Game Operator Bars */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-5">
          <div className="mx-auto w-full max-w-5xl space-y-4">
            <div className="rounded-2xl border border-violet-200/90 bg-white p-3 shadow-sm">
              <div className="mb-2.5 flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap px-1 text-[13px]">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[13px] font-semibold text-emerald-800">
                    <Radio className="h-3 w-3" />
                    主屏实时画面
                  </span>
                  <span className="truncate font-bold text-[#2B1F52]">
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
                            ? currentGuessState.phase !== 'collecting' &&
                              currentGuessState.phase !== 'closed'
                            : !currentSeqStage
                      }
                      onClick={() => {
                        if (isCurrentRolling) {
                          handleConfirmLockRoll();
                        } else if (isCurrentNumberGuess) {
                          if (currentGuessState.phase === 'collecting') handleCloseGuess();
                          else if (currentGuessState.phase === 'closed') handleRevealGuess();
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
            {isCurrentNumberGuess && (
              <NumberGuessConsoleBar
                guessState={currentGuessState}
                canAdvanceNextStage={safeSeqIdx < sequentialStages.length - 1}
                onRequestReset={() => setConfirmResetOpen(true)}
                onStartGuess={handleStartGuess}
                onCloseGuess={handleCloseGuess}
                onRevealGuess={handleRevealGuess}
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
                onSelectRound={(roundId) =>
                  onUpdateLiveState((prev) => ({
                    ...prev,
                    selectedRoundByStage: {
                      ...prev.selectedRoundByStage,
                      [activeStageUid]: roundId,
                    },
                  }))
                }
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
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-white p-3.5 shadow-2xs">
                <button
                  type="button"
                  disabled={safeSeqIdx <= 0}
                  onClick={() => setActiveSeqIdx(safeSeqIdx - 1)}
                  className="inline-flex h-9 w-[116px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-violet-200 text-[13px] font-medium whitespace-nowrap text-slate-700 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  上一环节
                </button>

                <button
                  type="button"
                  onClick={markCompleteAndNext}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-5 text-[13px] font-semibold text-slate-950 shadow-xs transition hover:brightness-105"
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
                  className="inline-flex h-9 w-[116px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-violet-200 text-[13px] font-medium whitespace-nowrap text-slate-700 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  下一环节
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </main>

        {/* RIGHT: Multi-Screen Window Launcher + Continuous Switches + Broadcast */}
        <aside className="flex min-h-0 w-full shrink-0 flex-col space-y-4 overflow-y-auto border-t border-violet-200/90 bg-[#F7F5FE] p-4 lg:w-[340px] lg:border-t-0 lg:border-l">
          <LiveDanmakuControlPanel projectId={project.id} visible={danmakuVisible}
            onToggle={() => onUpdateLiveState((prev) => ({ ...prev, danmakuVisible: !danmakuVisible }))} />
          {/* Independent Sub-Screen Windows */}
          {subScreens.length > 0 && (
            <div className="rounded-2xl border border-violet-200/80 bg-white p-4">
              <div className="flex items-center justify-between whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B1F52]">
                  <Monitor className="h-3.5 w-3.5 text-violet-700" />
                  副屏独立投屏窗口
                </span>
                <HelpHint
                  align="right"
                  text="点击「弹出投屏」将在新窗口打开对应副屏的纯净画面，可直接拖入侧屏显示器全屏播放。"
                />
              </div>
              <div className="mt-2.5 space-y-2">
                {subScreens.map((sc) => (
                  <div
                    key={sc.id}
                    className="flex flex-nowrap items-center justify-between gap-2 rounded-xl border border-violet-100 bg-[#FAF9FE] px-3 py-2 text-[13px] whitespace-nowrap"
                  >
                    <span className="truncate font-semibold text-slate-800">{sc.name}</span>
                    <button
                      type="button"
                      onClick={() => openIndependentScreenWindow(project.id, sc.id)}
                      className="inline-flex h-7 w-[88px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-violet-200 bg-white text-[13px] font-medium text-[#3F2E72] transition hover:bg-[#3F2E72] hover:text-white"
                    >
                      <ExternalLink className="h-3 w-3" />
                      弹出投屏
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Continuous Sub-screen Master Switches */}
          <div className="rounded-2xl border border-violet-200/80 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B1F52]">
                <Radio className="h-3.5 w-3.5 text-emerald-600" />
                副屏持续活动总控
              </span>
              <span className="text-[13px] text-emerald-700">全程实时开关</span>
            </div>

            <div
              className={`mt-3 space-y-2 ${
                continuousStages.length > 7 ? 'max-h-[450px] overflow-y-auto pr-1' : ''
              }`}
            >
              {continuousStages.length === 0 ? (
                <div className="py-4 text-center text-[13px] text-slate-400">
                  暂无持续活动（如弹幕、荣耀榜）
                </div>
              ) : (
                continuousStages.map((st) => (
                  <div
                    key={st.uid}
                    className={`rounded-xl border p-3 text-[13px] transition ${
                      st.enabled
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-slate-200 bg-slate-50 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-slate-900">{st.name}</span>
                      <button
                        type="button"
                        onClick={() => onToggleStageEnabled(st.uid, !st.enabled)}
                        className={`inline-flex h-6 w-[80px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md text-[13px] font-medium whitespace-nowrap transition ${
                          st.enabled
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        }`}
                      >
                        {st.enabled ? (
                          <>
                            <Pause className="h-3 w-3" />
                            运行中
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" />
                            开启
                          </>
                        )}
                      </button>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {st.assignedScreenIds.map((id) => (
                        <span
                          key={id}
                          className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 text-[13px] text-slate-600 ring-1 ring-slate-200"
                        >
                          <Monitor className="h-2.5 w-2.5 text-emerald-600" />
                          {getShortScreenName(id)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick System Notice Broadcast */}
          <div className="rounded-2xl border border-violet-200/80 bg-white p-4">
            <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B1F52]">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              全屏即时公告推送
            </div>
            <form onSubmit={handleSendNotice} className="mt-2.5 space-y-2">
              <textarea
                rows={2}
                value={noticeText}
                onChange={(e) => setNoticeText(e.target.value)}
                placeholder="输入公告内容，一键推送至所有在线大屏..."
                className="w-full resize-none rounded-lg border border-violet-200 bg-[#FAF9FE] px-2.5 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:bg-white"
              />
              <button
                type="submit"
                className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3F2E72] text-[13px] font-semibold text-white transition hover:bg-[#32235D]"
              >
                <Send className="h-3.5 w-3.5" />
                立即推送至大屏
              </button>
            </form>

            <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
              <div className="text-[13px] font-medium text-slate-400">最近推送记录</div>
              {liveState.broadcastHistory.map((msg, i) => (
                <div
                  key={`${msg}-${i}`}
                  className="rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-[13px] leading-snug text-amber-950"
                >
                  {msg}
                </div>
              ))}
            </div>
          </div>
        </aside>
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
                  {isCurrentNumberGuess ? '确认重置本轮竞猜？' : '确认重置全部轮次？'}
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                  {isCurrentNumberGuess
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
