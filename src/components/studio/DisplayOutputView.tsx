import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Maximize, Minimize } from 'lucide-react';
import {
  RollingFrameSyncPayload,
  subscribeScreenSync,
} from '../../utils/screenSync';
import {
  StudioStage,
  createDefaultProjectLiveState,
  createDefaultRollingLotteryConfig,
  getExcludedWinnerIdsForStage,
  getProjectAllLiveWinners,
  getUnifiedLotteryPool,
  isCustomPageStage,
  isNumberGuessStage,
  isRollingLotteryStage,
  loadStudioWorkspace,
  resolveScreenCanvasConfig,
} from '../../types/studio';
import { resolveStageRounds } from '../../games/registry';
import { RollingLotteryStageView } from '../../games/rollLotteryPlugin';
import {
  NumberGuessStageView,
  computeGuessTopWinners,
  resolveGuessWinnerCount,
} from '../../games/numberGuessPlugin';
import { ScreenCanvasRenderer } from './ScreenCanvasRenderer';

interface DisplayOutputViewProps {
  projectId: string;
  initialScreenId?: string | null;
}

export const DisplayOutputView: React.FC<DisplayOutputViewProps> = ({
  projectId,
  initialScreenId,
}) => {
  const [workspace, setWorkspace] = useState(() => loadStudioWorkspace());
  const [selectedScreenId, setSelectedScreenId] = useState<string>(
    initialScreenId || 'screen-main'
  );
  const [rollingFrame, setRollingFrame] = useState<RollingFrameSyncPayload | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Listen for real-time BroadcastChannel messages + cross-window localStorage updates
  useEffect(() => {
    const reload = () => setWorkspace(loadStudioWorkspace());

    const unsubscribe = subscribeScreenSync((msg) => {
      if (msg.type === 'PROJECT_UPDATED' && msg.projectId === projectId) {
        reload();
      } else if (msg.type === 'ROLLING_FRAME' && msg.payload.projectId === projectId) {
        setRollingFrame(msg.payload);
      }
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'sparklive_studio_projects_v2') {
        reload();
      }
    };

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('storage', onStorage);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [projectId]);

  const project = useMemo(
    () => workspace.projects.find((p) => p.id === projectId) ?? null,
    [workspace.projects, projectId]
  );

  useEffect(() => {
    if (!project) return;
    const sc =
      project.screens.find((s) => s.id === selectedScreenId) ?? project.screens[0];
    document.title = `${sc ? sc.name : '大屏投屏'} · ${project.title} · 星燃现场`;
  }, [project, selectedScreenId]);

  if (!project) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-black p-6 text-white">
        <div className="max-w-md rounded-2xl border border-white/15 bg-white/10 p-6 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-300" />
          <h1 className="mt-3 text-[18px] font-bold">未找到投屏活动</h1>
          <p className="mt-1.5 text-[13px] text-white/75">
            请在「活动控制台」重新点击「打开主屏投屏」或「弹出投屏」。
          </p>
        </div>
      </div>
    );
  }

  const activeScreen =
    project.screens.find((s) => s.id === selectedScreenId) ?? project.screens[0];
  const isMain = activeScreen?.role === 'main';
  const liveState = project.liveState ?? createDefaultProjectLiveState();

  const sequentialStages = project.stages.filter((s) => s.runMode === 'sequential');
  const safeSeqIdx = Math.max(
    0,
    Math.min(liveState.activeSeqIdx, Math.max(0, sequentialStages.length - 1))
  );
  const currentSeqStage: StudioStage | null = isMain
    ? (sequentialStages[safeSeqIdx] ?? null)
    : null;

  const isCurrentCustom = Boolean(
    isMain && currentSeqStage && isCustomPageStage(currentSeqStage) && currentSeqStage.customScreen
  );
  const isCurrentRolling = Boolean(
    isMain && currentSeqStage && !isCurrentCustom && isRollingLotteryStage(currentSeqStage)
  );
  const isCurrentNumberGuess = Boolean(
    isMain && currentSeqStage && !isCurrentCustom && isNumberGuessStage(currentSeqStage)
  );

  // Resolve exact ScreenConfig for this target screen
  const baseCfg = isMain
    ? ((isCurrentCustom ? currentSeqStage?.customScreen : null) ??
      currentSeqStage?.customScreen ??
      activeScreen.config)
    : activeScreen.config;

  // For sub-screens, check if any assigned continuous danmaku activity is enabled
  const subDanmakuActive =
    !isMain &&
    project.stages.some(
      (st) =>
        st.runMode === 'continuous' &&
        st.enabled &&
        st.assignedScreenIds.includes(activeScreen.id) &&
        (st.moduleId.includes('danmaku') || /弹幕/.test(st.name))
    );

  const resolvedConfig = {
    ...resolveScreenCanvasConfig(baseCfg, project.globalStyle, isMain, isCurrentCustom),
    ...(isMain
      ? {}
      : {
          danmakuEnabled: activeScreen.config.danmakuEnabled ?? subDanmakuActive,
        }),
  };

  // Live winners across entire event (powers Honor Board on sub-screens & winners widget on main screen)
  const liveWinners = getProjectAllLiveWinners(project).map((w) => ({
    name: w.name,
    prize: w.prize,
  }));

  // Main Screen Live Game Content
  let liveStageContent: React.ReactNode = undefined;

  if (isCurrentRolling && currentSeqStage) {
    const rounds = resolveStageRounds(currentSeqStage, project.prizePool);
    const roundIdFromSync =
      rollingFrame && rollingFrame.stageUid === currentSeqStage.uid
        ? rollingFrame.roundId
        : undefined;
    const selectedRoundId =
      roundIdFromSync ??
      liveState.selectedRoundByStage[currentSeqStage.uid] ??
      rounds[0]?.id;
    const currentRound = rounds.find((r) => r.id === selectedRoundId) ?? rounds[0];

    if (currentRound) {
      const cfg = currentSeqStage.rollingConfig ?? createDefaultRollingLotteryConfig();
      const poolMembers = getUnifiedLotteryPool(project.roster, cfg.participants);
      const excluded = getExcludedWinnerIdsForStage(
        project,
        currentSeqStage,
        currentRound.id
      );
      const eligiblePool =
        excluded.size > 0
          ? poolMembers.filter((p) => !excluded.has(p.id))
          : poolMembers;
      const finalEligible = eligiblePool.length > 0 ? eligiblePool : poolMembers;
      const lockedWinners =
        liveState.rollingWinnersByStage[currentSeqStage.uid]?.[currentRound.id] ?? [];
      const isRollingNow = Boolean(
        rollingFrame &&
          rollingFrame.stageUid === currentSeqStage.uid &&
          rollingFrame.roundId === currentRound.id &&
          rollingFrame.isRolling
      );
      const tickNow = rollingFrame?.rollTick ?? 0;

      liveStageContent = (
        <RollingLotteryStageView
          stage={currentSeqStage}
          roster={project.roster}
          currentRound={currentRound}
          isRolling={isRollingNow}
          rollTick={tickNow}
          eligiblePool={finalEligible}
          lockedWinners={lockedWinners}
        />
      );
    }
  } else if (isCurrentNumberGuess && currentSeqStage) {
    const guessTotalSec = Math.max(5, currentSeqStage.settings?.countdownSec ?? 30);
    const guessState = liveState.guessStateByStage[currentSeqStage.uid] ?? {
      phase: 'idle',
      remainingSec: guessTotalSec,
      submissions: [],
    };
    const winnerCount = resolveGuessWinnerCount(currentSeqStage);
    const topWinners =
      guessState.revealedWinners && guessState.revealedWinners.length > 0
        ? guessState.revealedWinners
        : computeGuessTopWinners(guessState.submissions, winnerCount);

    liveStageContent = (
      <NumberGuessStageView
        stage={currentSeqStage}
        roster={project.roster}
        guessState={guessState}
        topWinners={topWinners}
      />
    );
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const isUltrawide = resolvedConfig.aspect === '32:9';
  // Exact aspect fit inside 100vw x 100vh without stretching or scrollbars
  const fitBoxStyle: React.CSSProperties = isUltrawide
    ? {
        width: 'min(100vw, calc(100vh * 32 / 11))',
      }
    : {
        width: 'min(100vw, calc(100vh * 16 / 9))',
      };

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-black select-none">
      <div style={fitBoxStyle}>
        <ScreenCanvasRenderer
          config={resolvedConfig}
          stage={isCustomPageStage(currentSeqStage ?? { moduleId: '' }) ? null : currentSeqStage}
          interactive={false}
          liveStageContent={liveStageContent}
          liveWinners={liveWinners}
          borderless
        />
      </div>

      {/* Auto-hiding top-right micro toolbar (invisible unless mouse hovers top-right corner) */}
      <div className="fixed top-3 right-3 z-50 flex flex-nowrap items-center gap-1.5 rounded-xl border border-white/20 bg-black/70 px-2.5 py-1.5 text-[13px] whitespace-nowrap text-white opacity-0 backdrop-blur-md transition-opacity duration-200 hover:opacity-95">
        {project.screens.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => setSelectedScreenId(sc.id)}
            className={`h-7 cursor-pointer rounded-md px-2.5 text-[13px] font-medium transition ${
              sc.id === activeScreen.id
                ? 'bg-[#3F2E72] text-white'
                : 'text-white/75 hover:bg-white/15 hover:text-white'
            }`}
          >
            {sc.name.split('（')[0]}
          </button>
        ))}
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? '退出全屏' : '进入全屏投屏'}
          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md bg-amber-400 px-2.5 text-[13px] font-semibold text-slate-950 transition hover:brightness-105"
        >
          {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
          {isFullscreen ? '退出全屏' : '全屏'}
        </button>
      </div>
    </div>
  );
};
