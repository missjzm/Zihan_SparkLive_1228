import { mutePacketSound, unlockPacketSound } from '../../utils/redPacketSound';
import { RedPacketStageView } from '../../games/redPacketPlugin';
import { useRedPacket } from '../../services/useRedPacket';
import { muteRaceSound, unlockRaceSound } from '../../utils/raceSound';
import { HorseRaceStageView, RaceClock } from '../../games/horseRacePlugin';
import { useRace } from '../../services/useRace';
import { muteGuessSound, unlockGuessSound } from '../../utils/guessSound';
import { useGuessStage } from '../../services/useGuess';
import { getDisplayProject } from '../../services/apiClient';
import React, { useEffect, useState } from 'react';
import { AlertCircle, Maximize, Minimize } from 'lucide-react';
import { useProject } from '../../services/useProject';
import {
  StudioStage,
  createDefaultProjectLiveState,
  getExcludedWinnerIdsForStage,
  getProjectAllLiveWinners,
  getUnifiedLotteryPool,
  isCustomPageStage,
  resolveScreenCanvasConfig,
} from '../../types/studio';
import { detectStageGameKind, resolveStageRounds } from '../../games/registry';
import { RollingLotteryStageView } from '../../games/rollLotteryPlugin';
import {
  NumberGuessStageView,
  GuessClock,
} from '../../games/numberGuessPlugin';
import { JoinCode, LiveDanmakuCanvas, LiveDanmakuProvider } from './LiveDanmakuCanvas';

interface DisplayOutputViewProps {
  projectId: string;
  initialScreenId?: string | null;
}

export const DisplayOutputView: React.FC<DisplayOutputViewProps> = ({
  projectId,
  initialScreenId,
}) => {
  const { project, error, rollingFrame } = useProject(projectId, getDisplayProject);
  const [selectedScreenId, setSelectedScreenId] = useState<string>(
    initialScreenId || 'screen-main'
  );
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!project) return;
    const sc =
      project.screens.find((s) => s.id === selectedScreenId) ?? project.screens[0];
    document.title = `${sc ? sc.name : '大屏投屏'} · ${project.title} · 星燃现场`;
  }, [project, selectedScreenId]);

  const activeScreen =
    project?.screens.find((s) => s.id === selectedScreenId) ?? project?.screens[0];
  const isMain = activeScreen?.role === 'main';
  const liveState = project?.liveState ?? createDefaultProjectLiveState();

  const sequentialStages = project?.stages.filter((s) => s.runMode === 'sequential') ?? [];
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
  const game = detectStageGameKind(currentSeqStage?.enabled && !isCurrentCustom ? currentSeqStage : null);
  const isPacket = game === 'red-packet-rain';
  const isCurrentRace = game === 'shake-horse';
  const isCurrentRolling = game === 'roll-lottery';
  const isCurrentNumberGuess = game === 'number-guess';

  const [soundGame, setSoundGame] = useState<typeof game | null>(null);
  const soundEnabled = soundGame === game;
  const packets = useRedPacket(projectId, isPacket && currentSeqStage ? currentSeqStage.uid : '');
  const race = useRace(projectId, isCurrentRace && currentSeqStage ? currentSeqStage.uid : '');
  const guess = useGuessStage(projectId, isCurrentNumberGuess && currentSeqStage ? currentSeqStage.uid : '');

  useEffect(() => {
    setSoundGame(null);
    return () => { muteGuessSound(); muteRaceSound(); mutePacketSound(); };
  }, [game]);

  if (!project || !activeScreen) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-black p-6 text-white">
        <div className="max-w-md rounded-2xl border border-white/15 bg-white/10 p-6 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-300" />
          <h1 className="mt-3 text-[18px] font-bold">{error || '正在加载投屏活动…'}</h1>
          <p className="mt-1.5 text-[13px] text-white/75">
            请在「活动控制台」重新点击「打开主屏投屏」或「弹出投屏」。
          </p>
        </div>
      </div>
    );
  }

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
        (st.moduleId.includes('danmaku') || /弹幕/.test(st.name + st.play))
    );

  const resolvedConfig = {
    ...resolveScreenCanvasConfig(baseCfg, project.globalStyle, isMain, isCurrentCustom),
    ...(isMain
      ? {}
      : {
          danmakuEnabled: activeScreen.config.danmakuEnabled ?? subDanmakuActive,
        }),
  };

  if (liveState.danmakuVisible === false || (isMain && liveState.danmakuVisible === true)) {
    resolvedConfig.danmakuEnabled = liveState.danmakuVisible;
  }

  // Live winners across entire event (powers Honor Board on sub-screens & winners widget on main screen)
  const liveWinners = getProjectAllLiveWinners(project).map((w) => ({
    name: w.name,
    prize: w.prize,
  }));

  // Main Screen Live Game Content
  let liveStageContent: React.ReactNode = undefined;

  if (isMain && project.status === 'ended') {
    liveStageContent = <div className="grid h-full place-items-center text-3xl font-black text-amber-200">本场活动已结束</div>;
  } else if (isPacket) {
    liveStageContent = packets.snapshot ? (
      <RedPacketStageView snapshot={packets.snapshot} soundEnabled={soundEnabled} joinCode={<JoinCode id={projectId} />} />
    ) : <button onClick={packets.reload}>{packets.error ? `${packets.error} · 重试` : '同步红包雨中…'}</button>;
  } else if (isCurrentRace) {
    liveStageContent = race.snapshot ? (
      <HorseRaceStageView key={race.snapshot.stageUid} snapshot={race.snapshot} overtake={race.overtake}
        soundEnabled={soundEnabled} />
    ) : <button onClick={race.reload}>{race.error ? `${race.error} · 重试` : '同步赛道中…'}</button>;
  } else if (isCurrentRolling && currentSeqStage) {
    const rounds = resolveStageRounds(currentSeqStage, project.prizePool);
    const roundIdFromSync =
      rollingFrame?.isRolling && rollingFrame.stageUid === currentSeqStage.uid
        ? rollingFrame.roundId
        : undefined;
    const selectedRoundId =
      roundIdFromSync ??
      liveState.selectedRoundByStage[currentSeqStage.uid] ??
      rounds[0]?.id;
    const currentRound = rounds.find((r) => r.id === selectedRoundId) ?? rounds[0];

    if (currentRound) {
      const poolMembers = getUnifiedLotteryPool(project.roster);
      const excluded = getExcludedWinnerIdsForStage(
        project,
        currentSeqStage,
        currentRound.id
      );
      const eligiblePool =
        excluded.size > 0
          ? poolMembers.filter((p) => !excluded.has(p.id))
          : poolMembers;
      const lockedWinners =
        liveState.rollingWinnersByStage[currentSeqStage.uid]?.[currentRound.id] ?? [];
      const isRollingNow = Boolean(
        rollingFrame &&
          rollingFrame.stageUid === currentSeqStage.uid &&
          rollingFrame.roundId === currentRound.id &&
          rollingFrame.isRolling
      );

      liveStageContent = (
        <RollingLotteryStageView
          stage={currentSeqStage}
          roster={project.roster}
          currentRound={currentRound}
          isRolling={isRollingNow}
          frame={rollingFrame}
          eligiblePool={eligiblePool}
          lockedWinners={lockedWinners}
        />
      );
    }
  } else if (isCurrentNumberGuess && currentSeqStage) {
    liveStageContent = guess.snapshot ? (
      <NumberGuessStageView key={currentSeqStage.uid} snapshot={guess.snapshot} pulseSeq={guess.pulseSeq}
        latestSubmission={guess.latestSubmission} soundEnabled={soundEnabled} />
    ) : <button onClick={guess.reload}>{guess.error ? `${guess.error} · 重试` : '同步竞猜中…'}</button>;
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
        width: 'min(100vw, calc(100vh * 32 / 9))',
      }
    : {
        width: 'min(100vw, calc(100vh * 16 / 9))',
      };

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-black select-none">
      <div style={fitBoxStyle}>
        <LiveDanmakuProvider projectId={project.id}>
          <LiveDanmakuCanvas
            projectId={project.id}
            config={resolvedConfig}
            stage={isCustomPageStage(currentSeqStage ?? { moduleId: '' }) ? null : currentSeqStage}
            interactive={false}
            liveStageContent={liveStageContent}
            liveClock={race.snapshot ? <RaceClock snapshot={race.snapshot} /> : guess.snapshot && <GuessClock snapshot={guess.snapshot} />}
            liveWinners={liveWinners}
            borderless
          />
        </LiveDanmakuProvider>
      </div>

      {project.status !== 'ended' && (isPacket || isCurrentNumberGuess || isCurrentRace) && <>
        {guess.pulseSeq > 0 && <i key={guess.pulseSeq} className="guess-edge fixed inset-0 z-40" />}
        <button type="button" aria-pressed={soundEnabled} onClick={() => {
          if (soundEnabled) { muteGuessSound(); muteRaceSound(); mutePacketSound(); }
          else if (isPacket) unlockPacketSound();
          else if (isCurrentRace) unlockRaceSound();
          else unlockGuessSound();
          setSoundGame(soundEnabled ? null : game);
        }} className={`fixed bottom-4 right-4 z-50 rounded-full border px-4 py-2 text-sm font-bold shadow-xl backdrop-blur-md transition ${soundEnabled
          ? 'border-amber-200/60 bg-amber-300 text-violet-950' : 'border-white/30 bg-slate-950/75 text-white hover:bg-violet-800'}`}>
          {soundEnabled ? '🔊 现场音效 开' : '🔇 现场音效 关'}
        </button>
      </>}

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
