import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import {
  Search,
  GripVertical,
  Plus,
  Users,
  MessageSquareText,
  Gift,
  BarChart3,
  Crown,
  Dices,
  Layers,
  PackageOpen,
  Sparkles,
  Trophy,
  Flame,
  Flag,
  Swords,
  HelpCircle,
  Vote,
  Check,
  Copy,
  Trash2,
  Pause,
  Play,
  LayoutGrid,
  Pencil,
  CircleHelp,
  Award,
  QrCode,
  Bell,
  ListOrdered,
  Radio,
  Monitor,
  Lock,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import {
  ACTIVITY_LIBRARY,
  ActivityModule,
  GlobalPrizeItem,
  NewProjectInput,
  PROJECT_STATUS_META,
  ProjectLiveRuntimeState,
  ProjectStatus,
  StageCategory,
  StageRunMode,
  StudioProjectState,
  StudioStage,
  createDefaultProjectLiveState,
  createDefaultStageSettings,
  createNewStudioProject,
  createStageFromModule,
  createSubScreenConfig,
  duplicateStudioProject,
  isCustomPageStage,
  isHorseRaceStage,
  isRedPacketStage,
  isNumberGuessStage,
  isPrizeEligibleStage,
} from '../../types/studio';
import { useAccount } from '../../services/useAccount';
import { StudioLoginGate } from './StudioLoginGate';
import { StudioAccountMenu, type StudioAccount } from './StudioAccountMenu';
import { useWorkspace } from '../../services/useWorkspace';
import { StudioProjectionModal } from './StudioProjectionModal';
import { NewProjectModal } from './NewProjectModal';
import { UnifiedStageSettingsDrawer } from './UnifiedStageSettingsDrawer';
import { GlobalPrizePoolModal } from './GlobalPrizePoolModal';
import { ModuleHoverPreview } from './ModuleHoverPreview';
import { HelpHint } from './HelpHint';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

const ScreenEditorWorkspace = React.lazy(() =>
  import('./ScreenEditorWorkspace').then((m) => ({ default: m.ScreenEditorWorkspace }))
);
const RosterManagementWorkspace = React.lazy(() =>
  import('./RosterManagementWorkspace').then((m) => ({ default: m.RosterManagementWorkspace }))
);
const LiveConsoleWorkspace = React.lazy(() =>
  import('./LiveConsoleWorkspace').then((m) => ({ default: m.LiveConsoleWorkspace }))
);
const PublishActivityWorkspace = React.lazy(() =>
  import('./PublishActivityWorkspace').then((m) => ({ default: m.PublishActivityWorkspace }))
);
const AllActivitiesView = React.lazy(() =>
  import('./AllActivitiesView').then((m) => ({ default: m.AllActivitiesView }))
);

type StudioTab = 'activities' | 'program' | 'roster' | 'screen' | 'publish' | 'console';

const MAX_SUB_SCREENS = 3;

type DragPayload =
  | { source: 'library'; module: ActivityModule }
  | { source: 'sequential'; uid: string }
  | { source: 'continuous'; uid: string; fromScreenId?: string };

const MODULE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'checkin-3d': Users,
  'danmaku-warm': MessageSquareText,
  'danmaku-draw': Sparkles,
  'honor-board': Award,
  'qr-guide': QrCode,
  'notice-ticker': Bell,
  'roll-lottery': Gift,
  'number-guess': BarChart3,
  'nebula-3d': Crown,
  'lucky-wheel': Dices,
  'grid-flip': Layers,
  'blind-box': PackageOpen,
  'golden-egg': Sparkles,
  'shake-horse': Trophy,
  'red-packet-rain': Flame,
  'speed-car': Flag,
  'tug-of-war': Swords,
  'quiz-rush': HelpCircle,
  'program-vote': Vote,
};

const CATEGORY_THEME: Record<
  StageCategory,
  {
    shortLabel: string;
    leftBar: string;
    cardTint: string;
    iconWrap: string;
    numBadge: string;
    tagBadge: string;
    tabActive: string;
  }
> = {
  核心抽奖: {
    shortLabel: '抽奖类',
    leftBar: 'bg-rose-400',
    cardTint: 'border-slate-200/85 bg-white hover:border-indigo-300 hover:shadow-xs',
    iconWrap: 'bg-rose-50 text-rose-600',
    numBadge: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/80',
    tagBadge: 'bg-rose-50/80 text-rose-700 border-rose-200/70',
    tabActive: 'bg-[#4F46E5] text-white shadow-2xs',
  },
  签到暖场: {
    shortLabel: '签到类',
    leftBar: 'bg-sky-400',
    cardTint: 'border-slate-200/85 bg-white hover:border-indigo-300 hover:shadow-xs',
    iconWrap: 'bg-sky-50 text-sky-600',
    numBadge: 'bg-sky-50 text-sky-600 ring-1 ring-sky-200/80',
    tagBadge: 'bg-sky-50/80 text-sky-700 border-sky-200/70',
    tabActive: 'bg-[#4F46E5] text-white shadow-2xs',
  },
  竞技游戏: {
    shortLabel: '游戏类',
    leftBar: 'bg-amber-400',
    cardTint: 'border-slate-200/85 bg-white hover:border-indigo-300 hover:shadow-xs',
    iconWrap: 'bg-amber-50 text-amber-600',
    numBadge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80',
    tagBadge: 'bg-amber-50/80 text-amber-700 border-amber-200/70',
    tabActive: 'bg-[#4F46E5] text-white shadow-2xs',
  },
  互动答题: {
    shortLabel: '问答投票',
    leftBar: 'bg-teal-400',
    cardTint: 'border-slate-200/85 bg-white hover:border-indigo-300 hover:shadow-xs',
    iconWrap: 'bg-teal-50 text-teal-600',
    numBadge: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/80',
    tagBadge: 'bg-teal-50/80 text-teal-700 border-teal-200/70',
    tabActive: 'bg-[#4F46E5] text-white shadow-2xs',
  },
};

const FILTER_TABS: Array<{ id: '全部' | StageCategory; label: string }> = [
  { id: '全部', label: '全部' },
  { id: '核心抽奖', label: '抽奖类' },
  { id: '签到暖场', label: '签到类' },
  { id: '竞技游戏', label: '游戏类' },
  { id: '互动答题', label: '问答类' },
];

const ScrollingActivityTitle: React.FC<{ text: string }> = ({ text }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const check = () => {
      if (!containerRef.current || !measureRef.current) return;
      setOverflowing(measureRef.current.scrollWidth > containerRef.current.clientWidth + 1);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [text]);

  return (
    <div
      ref={containerRef}
      className={`title-marquee-wrap relative max-w-[200px] shrink overflow-hidden whitespace-nowrap sm:max-w-[320px] lg:max-w-[440px] ${
        overflowing ? 'title-marquee-mask' : ''
      }`}
    >
      {/* Hidden single-line span used solely to measure true text width */}
      <span
        ref={measureRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute text-[16px] font-bold tracking-wide whitespace-nowrap"
      >
        {text}
      </span>

      {overflowing ? (
        <div className="animate-title-marquee inline-flex items-center gap-8 text-[16px] font-bold tracking-wide text-white whitespace-nowrap select-none">
          <span>{text}</span>
          <span>{text}</span>
        </div>
      ) : (
        <span className="block truncate text-[16px] font-bold tracking-wide text-white select-none">
          {text}
        </span>
      )}
    </div>
  );
};

export const OrchestratorStudioApp: React.FC = () => {
  const { user, checking, accept, error, refresh, signOut } = useAccount();
  if (checking) return <div className="grid min-h-screen place-items-center bg-[#141320] text-white">正在验证登录状态…</div>;
  if (!user) return <StudioLoginGate onSuccess={accept} retry={refresh} error={error} />;
  return (
    <>
      {error && <button role="alert" onClick={refresh} className="fixed top-16 right-5 z-[250] rounded-lg bg-rose-950 p-3 text-sm text-white">
        {error} · 重试
      </button>}
      <SignedInStudio key={user.id + user.role} user={user} refresh={refresh} signOut={signOut} />
    </>
  );
};

const SignedInStudio: React.FC<StudioAccount> = ({ user, refresh, signOut }) => {
  const state = useWorkspace();
  const account = { user, refresh, signOut: async () => { await state.flush(); await signOut(); } };
  if (!state.workspace?.projects.length) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 bg-indigo-50/60 text-slate-900">
        {(state.workspace || state.warning) && (
          <div className="absolute top-4 right-5 rounded-xl bg-[#181628]"><StudioAccountMenu {...account} /></div>
        )}
        {state.warning || (state.workspace ? '暂无活动' : '正在加载活动…')}
        {state.warning && <button onClick={state.retry}>重试</button>}
        {state.workspace && (
          <button onClick={() => {
            const created = createNewStudioProject({
              title: '未命名互动活动', presetId: 'blank', expectedHeadcount: 100,
              targetDurationMin: 90, venue: '中型多功能厅', projectNote: '',
            });
            state.update(() => ({ projects: [created], activeId: created.id }));
          }}>新建活动</button>
        )}
      </div>
    );
  }
  return <StudioEditor {...state} account={account} workspace={state.workspace} />;
};

type EditorProps = ReturnType<typeof useWorkspace> & {
  account: StudioAccount;
  workspace: NonNullable<ReturnType<typeof useWorkspace>['workspace']>;
};

const StudioEditor: React.FC<EditorProps> = ({ account, workspace, update: setWorkspace, warning, retry, flush, activate }) => {
  const { projects, activeId: activeProjectId } = workspace;

  const setProjects = (updater: React.SetStateAction<StudioProjectState[]>) => {
    setWorkspace((prev) => ({
      ...prev,
      projects: typeof updater === 'function' ? updater(prev.projects) : updater,
    }));
  };

  const setActiveProjectId = (id: string) => {
    setWorkspace((prev) => ({ ...prev, activeId: id }));
  };

  const [activeTab, setActiveTab] = useState<StudioTab>('program');
  const [navDirection, setNavDirection] = useState<'down' | 'up' | 'fade'>('fade');
  const navBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [navIndicator, setNavIndicator] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 0,
    visible: false,
  });
  const [screenInitialSubTab, setScreenInitialSubTab] = useState<'style' | 'split'>('style');
  const [screenInitialId, setScreenInitialId] = useState<string | undefined>(undefined);
  const [screenInitialStageUid, setScreenInitialStageUid] = useState<string | undefined>(undefined);

  // New project modal, global prize pool modal & account settings menu
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [prizePoolOpen, setPrizePoolOpen] = useState(false);

  // Rule 10: Global delete confirmation state
  const [pendingDelete, setPendingDelete] = useState<{
    title: string;
    targetName: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);

  // Right edit drawer (strictly below top header!)
  const [editingStageUid, setEditingStageUid] = useState<string | null>(null);

  // Left sidebar search & category filter + animated preview on "?"
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'全部' | StageCategory>('全部');
  const [hoveredPreview, setHoveredPreview] = useState<{
    module: ActivityModule;
    rect: { top: number; right: number; height: number };
    pinned: boolean;
  } | null>(null);

  // Drag & drop (for sequential ordering + continuous sub-screen moving + library drop)
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [seqDropIndex, setSeqDropIndex] = useState<number | null>(null);
  const [isOverSeqZone, setIsOverSeqZone] = useState(false);
  const [hoveredSubScreenId, setHoveredSubScreenId] = useState<string | null>(null);

  // Preview modal, publish toast
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [publishedToast, setPublishedToast] = useState(false);

  const project = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  /** Once published (live), Step 1 (人员管理) and Step 2 (活动编排) are locked */
  const isStep12Locked = project.status === 'live';

  useEffect(() => {
    document.title = `活动编排 · ${project.title} · 星燃现场`;
  }, [project.title]);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        hoveredPreview?.pinned &&
        !target.closest('[data-preview-trigger="true"]') &&
        !target.closest('[data-preview-card="true"]')
      ) {
        setHoveredPreview(null);
      }
    };
    window.addEventListener('mousedown', onOutsideClick);
    return () => window.removeEventListener('mousedown', onOutsideClick);
  }, [hoveredPreview]);

  const updateCurrentProject = (updater: (prev: StudioProjectState) => StudioProjectState) => {
    setProjects((list) =>
      list.map((p) =>
        p.id === project.id ? { ...updater(p), updatedAt: Date.now() } : p
      )
    );
  };

  const handleUpdateLiveState = useCallback(
    (updater: (prev: ProjectLiveRuntimeState) => ProjectLiveRuntimeState, drawnAt?: number, revision?: string) => {
      setWorkspace((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== activeProjectId) return p;
          const liveState = updater(p.liveState ?? createDefaultProjectLiveState());
          if (liveState === p.liveState) return p;
          return {
            ...p,
            liveState,
            updatedAt: drawnAt ?? Date.now(),
          };
        }),
      }), revision);
    },
    [activeProjectId, setWorkspace]
  );

  const handleUpdateProjectStatus = (id: string, status: ProjectStatus) => {
    setProjects((list) =>
      list.map((p) => (p.id === id ? { ...p, status, updatedAt: Date.now() } : p))
    );
  };

  const handleUpdateProjectTags = (id: string, tags: string[]) => {
    setProjects((list) =>
      list.map((p) => (p.id === id ? { ...p, tags, updatedAt: Date.now() } : p))
    );
  };

  const handleUpdateProjectMeetingDate = (id: string, meetingDate: string) => {
    setProjects((list) =>
      list.map((p) => (p.id === id ? { ...p, meetingDate, updatedAt: Date.now() } : p))
    );
  };

  const handleDuplicateProject = (source: StudioProjectState) => {
    const copy = duplicateStudioProject(source);
    setProjects((prev) => [copy, ...prev]);
    setActiveProjectId(copy.id);
    setEditingStageUid(null);
    setActiveTab('program');
  };

  const handleDeleteProject = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target || projects.length <= 1) return;
    setPendingDelete({
      title: '删除活动',
      targetName: target.title,
      description: '将同时删除该活动下的节目单、人员名单及全部大屏配置，且无法恢复。',
      onConfirm: () => {
        setWorkspace((prev) => {
          const remaining = prev.projects.filter((p) => p.id !== id);
          if (!remaining.length) return prev;
          return { projects: remaining, activeId: prev.activeId === id ? remaining[0].id : prev.activeId };
        });
      },
    });
  };

  const handleCreateProject = (input: NewProjectInput) => {
    const created = createNewStudioProject(input);
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setEditingStageUid(null);
    setActiveTab('program');
  };

  const openCurrentProject = (openConsole = false) => {
    setEditingStageUid(null);
    setActiveTab(openConsole ? 'console' : 'program');
  };

  const handleSelectProject = (id: string, openConsole = false) => {
    if (id === activeProjectId) return;
    activate(id);
    openCurrentProject(openConsole);
  };

  const filteredModules = ACTIVITY_LIBRARY.filter((mod) => {
    const matchCat = categoryFilter === '全部' || mod.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchText =
      !q ||
      mod.name.toLowerCase().includes(q) ||
      mod.play.toLowerCase().includes(q) ||
      mod.summary.toLowerCase().includes(q);
    return matchCat && matchText;
  });

  const sequentialStages = project.stages.filter((s) => s.runMode === 'sequential');
  const continuousStages = project.stages.filter((s) => s.runMode === 'continuous');
  const mainScreenId = project.screens[0]?.id ?? 'screen-main';
  const subScreens = project.screens.filter((sc) => sc.role === 'sub');
  const subScreenIds = new Set(subScreens.map((sc) => sc.id));
  const unassignedContinuousStages = continuousStages.filter(
    (s) => !s.assignedScreenIds.some((id) => subScreenIds.has(id))
  );

  const getStageConfigSummary = (st: StudioStage) => {
    const settings = st.settings;
    const shownNames =
      settings?.displayFieldKeys && settings.displayFieldKeys.length > 0
        ? project.roster.fields
            .filter((f) => settings.displayFieldKeys.includes(f.key))
            .map((f) => f.label)
            .join('/')
        : project.roster.fields
            .filter((f) => f.showInActivity)
            .map((f) => f.label)
            .join('/');

    if (isCustomPageStage(st)) {
      return '独立自定义画布 · 自由图文排版';
    }

    if (isRedPacketStage(st)) {
      return `${settings?.redPacketRounds?.length || 3} 轮红包雨 · 每轮倒数 3 秒 · 全场手气榜`;
    }
    if (isHorseRaceStage(st)) {
      return `发令倒数 3 秒 · 竞速 ${settings?.countdownSec ?? 30} 秒 · 取前 ${st.quota} 名`;
    }
    if (isNumberGuessStage(st)) {
      const target = settings?.guessTargetNumber || '618';
      const sec = settings?.countdownSec ?? 30;
      const rounds = settings?.rollRounds;
      const winN =
        Array.isArray(rounds) && rounds.length > 0
          ? rounds.reduce((s, r) => s + Math.max(1, r.winnerCount), 0)
          : (st.quota ?? settings?.guessWinnerCount ?? 3);
      const perPlayer = settings?.guessMaxDigitsPerPlayer ?? 1;
      return `目标 ${target} · ${sec}秒 · 每人${perPlayer}数 · 取前${winN}名`;
    }

    if (!isPrizeEligibleStage(st)) {
      if (st.moduleId === 'notice-ticker' && settings) {
        return `轮播 ${settings.announcements.length} 条 · ${
          settings.refreshSpeed === 'slow' ? '舒缓' : settings.refreshSpeed === 'fast' ? '快速' : '适中'
        }`;
      }
      if (st.moduleId === 'danmaku-warm' && settings) {
        const auditText =
          settings.danmakuAuditMode === 'manual'
            ? '先审后播'
            : settings.danmakuAuditMode === 'direct'
              ? '直接上墙'
              : '自动拦截';
        return `上限 ${settings.maxDisplayItems} 条 · ${auditText}`;
      }
      if (st.moduleId === 'honor-board' && settings) {
        return `实时榜单 · 上限 ${settings.maxDisplayItems} 条`;
      }
      return `副屏常驻 · 显：${shownNames || '姓名'}`;
    }

    const repeatText =
      settings?.repeatWinPolicy === 'allow'
        ? '允许重复'
        : settings?.repeatWinPolicy === 'exclude'
          ? '不计全局'
          : (project.globalNoRepeat ?? project.noRepeat)
            ? '防重'
            : '';

    if (settings?.rollRounds && settings.rollRounds.length > 0) {
      const totalW = settings.rollRounds.reduce((s, r) => s + Math.max(1, r.winnerCount), 0);
      return `${settings.rollRounds.length}轮 · 共${totalW}人${
        repeatText ? ` · ${repeatText}` : ''
      }`;
    }

    const roundTag =
      settings?.rounds && settings.rounds > 1 ? ` · ${settings.rounds}轮` : '';

    if (settings?.stagePrizes && settings.stagePrizes.length > 0) {
      const totalW = settings.stagePrizes.reduce((s, p) => s + Math.max(0, p.winnerCount), 0);
      if (settings.stagePrizes.length === 1) {
        return `${settings.stagePrizes[0].name} ${totalW}人${roundTag}${
          repeatText ? ` · ${repeatText}` : ''
        }`;
      }
      return `${settings.stagePrizes.length}项奖项(${totalW}人)${roundTag}${
        repeatText ? ` · ${repeatText}` : ''
      }`;
    }

    if (settings && settings.prizeBindings.length > 0) {
      const validBindings = settings.prizeBindings.filter((b) =>
        project.prizePool.some((p) => p.id === b.prizeId)
      );
      if (validBindings.length > 0) {
        const totalW = validBindings.reduce((s, b) => s + b.quota, 0);
        if (validBindings.length === 1) {
          const prize = project.prizePool.find((p) => p.id === validBindings[0].prizeId);
          return `${prize?.levelName ?? st.prizeLevel} ${totalW}人${
            repeatText ? ` · ${repeatText}` : ''
          }`;
        }
        return `${validBindings.length}档奖项(${totalW}人)${repeatText ? ` · ${repeatText}` : ''}`;
      }
    }

    if (settings && settings.prizeBindings.length === 0) {
      return `未绑定奖品${repeatText ? ` · ${repeatText}` : ''}`;
    }

    return `${st.prizeLevel} ${st.quota}人${repeatText ? ` · ${repeatText}` : ''}`;
  };

  const handleUpdatePrizePool = (nextPool: GlobalPrizeItem[]) => {
    const validIds = new Set(nextPool.map((p) => p.id));
    updateCurrentProject((prev) => ({
      ...prev,
      prizePool: nextPool,
      stages: prev.stages.map((st) => {
        if (!st.settings) return st;
        const filteredBindings = st.settings.prizeBindings.filter((b) => validIds.has(b.prizeId));
        if (filteredBindings.length === st.settings.prizeBindings.length) return st;
        return {
          ...st,
          settings: { ...st.settings, prizeBindings: filteredBindings },
        };
      }),
    }));
  };

  const handleAddModule = (
    mod: ActivityModule,
    overrideMode?: StageRunMode,
    insertAtSeqIdx?: number,
    targetSubScreenId?: string
  ) => {
    if (isStep12Locked) return;
    const newStage = createStageFromModule(mod);
    const finalMode = overrideMode ?? mod.runMode;
    newStage.runMode = finalMode;
    if (finalMode === 'sequential') {
      newStage.assignedScreenIds = [mainScreenId];
    } else if (targetSubScreenId) {
      newStage.assignedScreenIds = [targetSubScreenId];
    } else {
      newStage.assignedScreenIds = subScreens[0] ? [subScreens[0].id] : [];
    }
    newStage.settings = createDefaultStageSettings(
      newStage,
      project.prizePool,
      project.roster.fields
    );

    updateCurrentProject((prev) => {
      const seq = prev.stages.filter((s) => s.runMode === 'sequential');
      const cont = prev.stages.filter((s) => s.runMode === 'continuous');
      if (finalMode === 'sequential') {
        if (insertAtSeqIdx === undefined) {
          seq.push(newStage);
        } else {
          const safe = Math.max(0, Math.min(insertAtSeqIdx, seq.length));
          seq.splice(safe, 0, newStage);
        }
      } else {
        cont.push(newStage);
      }
      return { ...prev, stages: [...seq, ...cont] };
    });
  };

  const handleDropIntoSequential = (targetSeqIdx: number) => {
    if (isStep12Locked || !dragPayload) return;
    if (dragPayload.source === 'library') {
      handleAddModule(dragPayload.module, 'sequential', targetSeqIdx);
    } else if (dragPayload.source === 'sequential') {
      updateCurrentProject((prev) => {
        const seq = prev.stages.filter((s) => s.runMode === 'sequential');
        const cont = prev.stages.filter((s) => s.runMode === 'continuous');
        const from = seq.findIndex((s) => s.uid === dragPayload.uid);
        if (from >= 0 && from !== targetSeqIdx && from + 1 !== targetSeqIdx) {
          const [moved] = seq.splice(from, 1);
          const adjusted = from < targetSeqIdx ? targetSeqIdx - 1 : targetSeqIdx;
          seq.splice(Math.max(0, Math.min(adjusted, seq.length)), 0, moved);
        }
        return { ...prev, stages: [...seq, ...cont] };
      });
    }
    setDragPayload(null);
    setSeqDropIndex(null);
    setIsOverSeqZone(false);
  };

  const handleAddSubScreen = () => {
    if (isStep12Locked || subScreens.length >= MAX_SUB_SCREENS) return;
    const usedLabels = new Set(subScreens.map((sc) => sc.name));
    const letters = ['A', 'B', 'C'];
    const nextLetter =
      letters.find((l) => !usedLabels.has(`副屏 ${l}`) && !Array.from(usedLabels).some((n) => n.startsWith(`副屏 ${l}`))) ??
      String(subScreens.length + 1);
    const newId = `screen-sub-${Date.now().toString(36)}`;
    const newScreen = {
      id: newId,
      name: `副屏 ${nextLetter}`,
      role: 'sub' as const,
      aspect: '16:9' as const,
      description: '扩展副屏，用于展示持续活动',
      config: createSubScreenConfig(
        project.title,
        subScreens.length % 2 === 0 ? 'danmaku' : 'winners',
        project.globalStyle.themeId
      ),
    };
    updateCurrentProject((prev) => ({
      ...prev,
      screens: [...prev.screens, newScreen],
    }));
  };

  const handleDeleteSubScreen = (screenId: string) => {
    if (isStep12Locked) return;
    const target = subScreens.find((sc) => sc.id === screenId);
    if (!target) return;
    setPendingDelete({
      title: '删除副屏',
      targetName: getShortScreenName(target.id),
      description: '删除后该副屏下的持续活动不会被删除，将自动移至「待分配」。',
      onConfirm: () => {
        updateCurrentProject((prev) => ({
          ...prev,
          screens: prev.screens.filter((sc) => sc.id !== screenId),
          stages: prev.stages.map((st) =>
            st.runMode === 'continuous'
              ? {
                  ...st,
                  assignedScreenIds: st.assignedScreenIds.filter((id) => id !== screenId),
                }
              : st
          ),
        }));
      },
    });
  };

  const handleMoveContinuousToSubScreen = (
    stageUid: string,
    targetScreenId: string,
    fromScreenId?: string
  ) => {
    if (isStep12Locked) return;
    updateCurrentProject((prev) => ({
      ...prev,
      stages: prev.stages.map((st) => {
        if (st.uid !== stageUid) return st;
        const filtered = fromScreenId
          ? st.assignedScreenIds.filter((id) => id !== fromScreenId)
          : st.assignedScreenIds.filter((id) => id !== mainScreenId);
        const nextIds = Array.from(new Set([...filtered, targetScreenId]));
        return { ...st, runMode: 'continuous', assignedScreenIds: nextIds };
      }),
    }));
  };

  const handleDropIntoSubScreen = (targetScreenId: string) => {
    if (!dragPayload) return;
    if (dragPayload.source === 'library') {
      handleAddModule(dragPayload.module, 'continuous', undefined, targetScreenId);
    } else if (dragPayload.source === 'continuous') {
      if (dragPayload.fromScreenId !== targetScreenId) {
        handleMoveContinuousToSubScreen(
          dragPayload.uid,
          targetScreenId,
          dragPayload.fromScreenId
        );
      }
    }
    setDragPayload(null);
    setHoveredSubScreenId(null);
  };

  const updateStage = (uid: string, patch: Partial<StudioStage>) => {
    updateCurrentProject((prev) => ({
      ...prev,
      stages: prev.stages.map((st) => (st.uid === uid ? { ...st, ...patch } : st)),
    }));
  };

  const handleToggleMultiScreen = (stageUid: string, screenId: string) => {
    const target = project.stages.find((s) => s.uid === stageUid);
    if (!target) return;
    if (target.runMode === 'sequential') {
      updateStage(stageUid, { assignedScreenIds: [mainScreenId] });
      return;
    }
    const exists = target.assignedScreenIds.includes(screenId);
    const nextIds = exists
      ? target.assignedScreenIds.filter((id) => id !== screenId)
      : [...target.assignedScreenIds, screenId];
    updateStage(stageUid, { assignedScreenIds: nextIds });
  };

  const removeStage = (uid: string) => {
    if (isStep12Locked) return;
    const target = project.stages.find((st) => st.uid === uid);
    if (!target) return;
    setPendingDelete({
      title: '删除活动环节',
      targetName: target.name,
      description: '删除后该环节及奖项配置将从当前活动节目单中移除。',
      onConfirm: () => {
        updateCurrentProject((prev) => ({
          ...prev,
          stages: prev.stages.filter((st) => st.uid !== uid),
        }));
        if (editingStageUid === uid) setEditingStageUid(null);
      },
    });
  };

  const duplicateStage = (st: StudioStage) => {
    if (isStep12Locked) return;
    const copy: StudioStage = {
      ...st,
      uid: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${st.name}（副本）`,
      assignedScreenIds: [...st.assignedScreenIds],
      customScreen: st.customScreen
        ? { ...st.customScreen, widgets: st.customScreen.widgets.map((w) => ({ ...w })) }
        : null,
      settings: st.settings
        ? {
            ...st.settings,
            selectedGroups: [...st.settings.selectedGroups],
            prizeBindings: st.settings.prizeBindings.map((b) => ({ ...b })),
            stagePrizes: st.settings.stagePrizes
              ? st.settings.stagePrizes.map((p) => ({ ...p }))
              : undefined,
            rollRounds: st.settings.rollRounds
              ? st.settings.rollRounds.map((r) => ({ ...r }))
              : undefined,
            announcements: [...st.settings.announcements],
            displayFieldKeys: [...st.settings.displayFieldKeys],
            winDisplayFieldKeys: [...st.settings.winDisplayFieldKeys],
          }
        : undefined,
    };
    updateCurrentProject((prev) => {
      const idx = prev.stages.findIndex((x) => x.uid === st.uid);
      const next = [...prev.stages];
      next.splice(idx + 1, 0, copy);
      return { ...prev, stages: next };
    });
  };

  const handlePublish = () => {
    setPublishedToast(true);
    window.setTimeout(() => setPublishedToast(false), 3000);
  };

  const editingStageIndex = project.stages.findIndex((s) => s.uid === editingStageUid);
  const editingStage = editingStageIndex >= 0 ? project.stages[editingStageIndex] : null;

  const getShortScreenName = (screenId: string) => {
    const sc = project.screens.find((s) => s.id === screenId);
    if (!sc) return '主屏';
    return sc.name.split('（')[0] || sc.name;
  };

  const statusMeta = PROJECT_STATUS_META[project.status];
  const noRepeat = project.globalNoRepeat ?? project.noRepeat;

  const navSteps = [
    { id: 'roster', label: '人员管理', shortcut: 'Alt+1', icon: Users, lockable: true },
    { id: 'program', label: '活动编排', shortcut: 'Alt+2', icon: ListOrdered, lockable: true },
    { id: 'screen', label: '大屏设置', shortcut: 'Alt+3', icon: Monitor, lockable: false },
    { id: 'publish', label: '发布活动', shortcut: 'Alt+4', icon: Sparkles, lockable: false },
    { id: 'console', label: '活动控制台', shortcut: 'Alt+5', icon: Radio, lockable: false },
  ] as const;

  const switchToNavStep = useCallback(
    (id: (typeof navSteps)[number]['id']) => {
      const prevIdx = navSteps.findIndex((s) => s.id === activeTab);
      const nextIdx = navSteps.findIndex((s) => s.id === id);
      if (prevIdx >= 0 && nextIdx >= 0 && prevIdx !== nextIdx) {
        setNavDirection(nextIdx > prevIdx ? 'down' : 'up');
      } else {
        setNavDirection('fade');
      }
      setEditingStageUid(null);
      if (id === 'screen') setScreenInitialStageUid(undefined);
      setActiveTab(id);
    },
    [activeTab]
  );

  const workspaceTransitionClass =
    navDirection === 'down'
      ? 'studio-view-down'
      : navDirection === 'up'
        ? 'studio-view-up'
        : 'studio-view-fade';

  const activeNavIdx = navSteps.findIndex((s) => s.id === activeTab);

  useLayoutEffect(() => {
    const el = navBtnRefs.current[activeTab];
    if (!el) {
      setNavIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setNavIndicator({ top: el.offsetTop, height: el.offsetHeight, visible: true });
  }, [activeTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < navSteps.length) {
        e.preventDefault();
        switchToNavStep(navSteps[idx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [switchToNavStep]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F3F4F8] text-slate-900">
      {/* 1. TOP HEADER — Desaturated deep ink-violet studio bar:
          Left: Brand (星燃现场 | 活动编排器)
          Center: Enlarged [当前活动 · 活动标题 · 状态]
          Right: [所有活动] + Account Menu */}
      <header className="relative z-40 grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-white/[0.08] bg-[#181628] px-5 text-white shadow-xs">
        {/* Left Zone: Brand (星燃现场 | 活动编排器) */}
        <div className="flex min-w-0 items-center justify-self-start select-none">
          <div className="hidden shrink-0 items-center gap-2.5 md:flex">
            <BrandLogo size="md" showText={false} />
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-[16px] font-bold tracking-wide text-white leading-none">
                星燃现场
              </span>
              <span className="h-3.5 w-px bg-white/20" />
              <span className="text-[13px] font-medium tracking-wide text-indigo-200/85 leading-none">
                活动编排器
              </span>
            </div>
          </div>
        </div>

        {/* Center Zone: Enlarged Current Activity + Status */}
        <div
          title={`当前活动：${project.title}（${statusMeta.label}）`}
          onClick={activeTab === 'activities' ? () => switchToNavStep('program') : undefined}
          className={`flex min-w-0 items-center justify-self-center gap-2.5 whitespace-nowrap ${
            activeTab === 'activities' ? 'cursor-pointer rounded-lg px-2 py-1 transition hover:bg-white/10' : ''
          }`}
        >
          <span className="hidden shrink-0 text-[13px] font-medium text-slate-400 sm:inline">
            当前活动
          </span>
          <ScrollingActivityTitle text={project.title} />
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border-0 px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap ${statusMeta.headerPillClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </span>
        </div>

        {/* Right Zone: [所有活动] + Account Menu */}
        <div className="flex shrink-0 items-center justify-self-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              setNavDirection('fade');
              setEditingStageUid(null);
              setActiveTab('activities');
            }}
            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap transition ${
              activeTab === 'activities'
                ? 'bg-white font-semibold text-slate-900 shadow-xs'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <LayoutGrid
              className={`h-3.5 w-3.5 ${
                activeTab === 'activities' ? 'text-[#4F46E5]' : 'text-indigo-300'
              }`}
            />
            <span>所有活动</span>
          </button>

          <span className="h-4 w-px shrink-0 bg-white/15" />

          <StudioAccountMenu {...account} />
        </div>
      </header>

      {/* Publish Confirmation Toast */}
      {publishedToast && (
        <div className="fixed top-[64px] right-5 z-50 flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-4 py-2.5 text-[13px] font-medium text-emerald-800 shadow-lg">
          <Check className="h-4 w-4 text-emerald-600" />
          「{project.title}」已发布，主副屏与小程序端已同步生效
        </div>
      )}

      {warning && (
        <div className="fixed top-[64px] right-5 z-50 flex items-center gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-[13px] font-medium text-red-900 shadow-lg">
          <span>{warning}</span>
          <button
            type="button"
            onClick={retry}
            className="shrink-0 cursor-pointer rounded bg-red-600 px-2.5 py-0.5 text-[13px] font-semibold text-white hover:bg-red-700"
          >
            重试
          </button>
        </div>
      )}

      {/* 2. BELOW-HEADER WORKSPACE CONTAINER */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT NAVIGATION RAIL — Hidden on '所有活动', clean cool slate-mist with crisp indigo accent */}
        {activeTab !== 'activities' && (
          <aside
            aria-label="活动流程导航"
            className="flex w-[80px] shrink-0 flex-col border-r border-slate-200/90 bg-[#EAEBF2] px-2 py-3 text-slate-700 select-none"
          >
            <nav
              className="relative flex w-full flex-col gap-1"
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const next = activeNavIdx < 0 ? 0 : (activeNavIdx + 1) % navSteps.length;
                  switchToNavStep(navSteps[next].id);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  const prev = activeNavIdx <= 0 ? navSteps.length - 1 : activeNavIdx - 1;
                  switchToNavStep(navSteps[prev].id);
                }
              }}
            >
              {/* Gliding Active Pill + Left Indigo Accent Indicator */}
              <div
                aria-hidden="true"
                style={{
                  transform: `translateY(${navIndicator.top}px)`,
                  height: navIndicator.height,
                  opacity: navIndicator.visible ? 1 : 0,
                }}
                className="pointer-events-none absolute right-0 left-0 z-0 rounded-xl bg-white shadow-xs ring-1 ring-slate-200/90 transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <span className="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#4F46E5]" />
              </div>

              {navSteps.map((tab, idx) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                const locked = tab.lockable && isStep12Locked;
                const showDivider = idx === 3;
                return (
                  <React.Fragment key={tab.id}>
                    {showDivider && (
                      <span className="mx-auto my-1.5 h-px w-4/5 bg-slate-300/75" />
                    )}
                    <button
                      ref={(el) => {
                        navBtnRefs.current[tab.id] = el;
                      }}
                      type="button"
                      title={
                        locked
                          ? `${tab.label}（活动已发布，已锁定 · ${tab.shortcut}）`
                          : `${tab.label}（${tab.shortcut}）`
                      }
                      onClick={() => switchToNavStep(tab.id)}
                      className={`group relative z-10 flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl px-1 py-2.5 transition-colors duration-200 active:scale-[0.97] ${
                        active
                          ? 'font-semibold text-[#4F46E5]'
                          : 'font-medium text-slate-600 hover:bg-white/60 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 ${
                          active
                            ? 'scale-105 text-[#4F46E5]'
                            : 'text-slate-500 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:text-slate-800'
                        }`}
                      />
                      <span className="flex items-center gap-0.5 text-[11px] leading-none whitespace-nowrap">
                        <span>{tab.label}</span>
                        {locked && (
                          <Lock className="h-2.5 w-2.5 shrink-0 text-amber-600/80" />
                        )}
                      </span>
                    </button>
                  </React.Fragment>
                );
              })}
            </nav>
          </aside>
        )}

        <div
          key={activeTab}
          className={`flex min-h-0 min-w-0 flex-1 overflow-hidden ${workspaceTransitionClass}`}
        >
        <React.Suspense fallback={<div className="m-auto text-sm text-slate-900">正在加载工作区…</div>}>
        {activeTab === 'activities' ? (
          <AllActivitiesView
            projects={projects}
            activeProjectId={project.id}
            onOpenCurrent={openCurrentProject}
            onSelectProject={handleSelectProject}
            onCreateNew={() => setNewProjectOpen(true)}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onUpdateStatus={handleUpdateProjectStatus}
            onUpdateTags={handleUpdateProjectTags}
            onUpdateMeetingDate={handleUpdateProjectMeetingDate}
          />
        ) : activeTab === 'console' ? (
          <LiveConsoleWorkspace
            key={project.id}
            flush={flush}
            project={project}
            onUpdateStatus={(status) => handleUpdateProjectStatus(project.id, status)}
            onToggleStageEnabled={(uid, enabled) => updateStage(uid, { enabled })}
            onUpdateLiveState={handleUpdateLiveState}
            onAllowRepeat={(uid) => updateCurrentProject(prev => ({
              ...prev,
              stages: prev.stages.map(st => st.uid !== uid ? st : {
                ...st, settings: {
                  ...(st.settings ?? createDefaultStageSettings(st, prev.prizePool, prev.roster.fields)),
                  rollRounds: st.settings?.rollRounds,
                  repeatWinPolicy: 'allow',
                },
              }),
            }))}
            onOpenProjection={(seqIdx) => {
              setPreviewIdx(seqIdx);
              setPreviewOpen(true);
            }}
            onBroadcastNotice={(message) =>
              updateCurrentProject((prev) => ({
                ...prev,
                screens: prev.screens.map((sc) => {
                  const hasNotice = sc.config.widgets.some((w) => w.type === 'notice');
                  const nextWidgets = hasNotice
                    ? sc.config.widgets.map((w) =>
                        w.type === 'notice'
                          ? { ...w, text: message, visible: true, removed: false }
                          : w
                      )
                    : [
                        ...sc.config.widgets,
                        {
                          id: `w-notice-${Date.now().toString(36)}`,
                          type: 'notice' as const,
                          label: '系统公告栏',
                          x: 20,
                          y: 85,
                          w: 60,
                          h: 10,
                          zIndex: 22,
                          visible: true,
                          removed: false,
                          locked: false,
                          opacity: 100,
                          text: message,
                          showGlassBg: true,
                        },
                      ];
                  return {
                    ...sc,
                    config: { ...sc.config, widgets: nextWidgets },
                  };
                }),
              }))
            }
          />
        ) : activeTab === 'screen' ? (
          <ScreenEditorWorkspace
            key={`${project.id}-${screenInitialSubTab}-${screenInitialId ?? ''}-${screenInitialStageUid ?? ''}`}
            eventTitle={project.title}
            stages={project.stages}
            globalStyle={project.globalStyle}
            screens={project.screens}
            initialSubTab={screenInitialSubTab}
            initialScreenId={screenInitialId}
            initialStageUid={screenInitialStageUid}
            onUpdateGlobalStyle={(nextStyle) =>
              updateCurrentProject((prev) => ({ ...prev, globalStyle: nextStyle }))
            }
            onUpdateScreens={(nextScreens) =>
              updateCurrentProject((prev) => ({
                ...prev,
                screens: nextScreens,
                globalScreen: nextScreens[0]?.config ?? prev.globalScreen,
              }))
            }
            onReorderStages={(nextStages) =>
              updateCurrentProject((prev) => ({
                ...prev,
                stages: nextStages,
              }))
            }
            onToggleStageScreenAssignment={handleToggleMultiScreen}
          />
        ) : activeTab === 'publish' ? (
          <PublishActivityWorkspace
            project={project}
            flush={flush}
            onPublish={() => {
              handleUpdateProjectStatus(project.id, 'live');
              handlePublish();
            }}
            onReturnToEdit={() => {
              handleUpdateProjectStatus(project.id, 'preparing');
            }}
            onOpenRoster={() => setActiveTab('roster')}
          />
        ) : activeTab === 'roster' ? (
          <RosterManagementWorkspace
            projectId={project.id}
            flush={flush}
            projectTitle={project.title}
            roster={project.roster}
            locked={isStep12Locked}
            onOpenPublishTab={() => setActiveTab('publish')}
            onUpdateRoster={(nextRoster) => {
              if (isStep12Locked) return;
              updateCurrentProject((prev) => ({
                ...prev,
                roster: nextRoster,
                expectedHeadcount:
                  nextRoster.members.length + (nextRoster.wechatMembers?.length ?? 0),
              }));
            }}
          />
        ) : (
          /* TAB 1: Left 活动节目选择 | Right 活动节目单（顺序活动 + 持续活动独立分区） */
          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* LEFT SIDEBAR: 活动节目选择 */}
            <aside className="flex w-[272px] shrink-0 flex-col border-r border-slate-200/90 bg-[#F8F9FC]">
              <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/85 px-4 whitespace-nowrap">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
                    <Layers className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-[14px] font-bold tracking-tight text-slate-900">
                    活动节目选择
                  </span>
                  <HelpHint
                    align="left"
                    text="红色=抽奖类，蓝白=签到类，黄色=游戏类，青绿=问答类；悬停或点击节目右侧「？」查看动态演示。"
                  />
                </div>
              </div>

              <div className="border-b border-slate-200/80 bg-white/60 px-3.5 py-3">
                {/* Search */}
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索抽奖、签到、游戏、弹幕..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-[13px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500"
                  />
                </div>

                {/* Category Filter Tabs */}
                <div className="mt-2.5 grid grid-cols-5 gap-1">
                  {FILTER_TABS.map((tab) => {
                    const active = categoryFilter === tab.id;
                    const activeStyle =
                      tab.id === '全部'
                        ? 'bg-[#4F46E5] text-white shadow-2xs'
                        : CATEGORY_THEME[tab.id].tabActive;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCategoryFilter(tab.id)}
                        className={`cursor-pointer rounded-md py-1 text-center text-[13px] font-medium whitespace-nowrap transition ${
                          active
                            ? activeStyle
                            : 'text-slate-600 hover:bg-indigo-50 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Activity Cards (No Gray Subtext, Bare "?" Animated Preview + "+") */}
              <div
                onScroll={() => setHoveredPreview(null)}
                className="flex-1 space-y-2 overflow-y-auto p-3.5"
              >
                {filteredModules.map((mod) => {
                  const Icon = MODULE_ICONS[mod.id] ?? Sparkles;
                  const theme = CATEGORY_THEME[mod.category];

                  return (
                    <div
                      key={mod.id}
                      draggable={!isStep12Locked}
                      onDragStart={(e) => {
                        if (isStep12Locked) {
                          e.preventDefault();
                          return;
                        }
                        setHoveredPreview(null);
                        e.dataTransfer.effectAllowed = 'copy';
                        e.dataTransfer.setData('text/plain', mod.id);
                        setDragPayload({ source: 'library', module: mod });
                      }}
                      onDragEnd={() => {
                        setDragPayload(null);
                        setSeqDropIndex(null);
                        setIsOverSeqZone(false);
                        setHoveredSubScreenId(null);
                      }}
                      className={`group relative flex cursor-grab items-center justify-between gap-2 overflow-hidden rounded-xl border py-2.5 pr-2.5 pl-3.5 shadow-[0_1px_2px_rgba(46,33,87,0.04)] transition active:cursor-grabbing ${theme.cardTint}`}
                    >
                      <span
                        className={`absolute top-2 bottom-2 left-1 w-1 rounded-full ${theme.leftBar}`}
                      />

                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${theme.iconWrap}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="truncate text-[13px] font-semibold text-slate-900">
                          {mod.name}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {/* Bare "?" Icon -> Animated Mini-Screen */}
                        <button
                          type="button"
                          data-preview-trigger="true"
                          aria-label={`查看「${mod.name}」玩法动画演示`}
                          onMouseEnter={(e) => {
                            if (hoveredPreview?.pinned) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredPreview({
                              module: mod,
                              rect: { top: rect.top, right: rect.right, height: rect.height },
                              pinned: false,
                            });
                          }}
                          onMouseLeave={() => {
                            setHoveredPreview((prev) => (prev?.pinned ? prev : null));
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredPreview((prev) =>
                              prev?.pinned && prev.module.id === mod.id
                                ? null
                                : {
                                    module: mod,
                                    rect: { top: rect.top, right: rect.right, height: rect.height },
                                    pinned: true,
                                  }
                            );
                          }}
                          className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition ${
                            hoveredPreview?.module.id === mod.id
                              ? 'text-indigo-600'
                              : 'text-slate-400 hover:text-indigo-600'
                          }`}
                        >
                          <CircleHelp className="h-4 w-4" />
                        </button>

                        {/* Icon-Only "+" Button */}
                        <button
                          type="button"
                          disabled={isStep12Locked}
                          onClick={() => handleAddModule(mod)}
                          title={
                            isStep12Locked
                              ? '活动已发布（正在进行），节目单已锁定'
                              : `将「${mod.name}」加入${mod.runMode === 'continuous' ? '持续活动' : '顺序活动'}`
                          }
                          aria-label={`添加 ${mod.name}`}
                          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-700 shadow-2xs transition hover:border-indigo-500 hover:bg-[#4F46E5] hover:text-white disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-300"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {filteredModules.length === 0 && (
                  <div className="py-10 text-center text-[13px] text-slate-400">
                    未找到匹配的活动节目
                  </div>
                )}
              </div>
            </aside>

            {/* RIGHT MAIN AREA: 活动节目单（独立分区：顺序活动 + 持续活动） */}
            <main className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-9">
              <div className="mx-auto max-w-6xl space-y-5">
                {/* Standalone Enlarged View Heading + Lock Notice + No-Repeat Switch */}
                <div className="space-y-2.5 border-b border-slate-200/90 pb-3">
                  <div className="flex flex-nowrap items-center justify-between gap-4 whitespace-nowrap">
                    <h1 className="text-[24px] font-bold tracking-tight leading-tight text-slate-900">
                      活动编排
                    </h1>

                    <div className="flex shrink-0 items-center gap-3">
                      <button
                        type="button"
                        disabled={isStep12Locked}
                        onClick={() => setPrizePoolOpen(true)}
                        title={
                          isStep12Locked
                            ? '活动已发布锁定，退回编辑后可调整奖品库'
                            : '管理全局奖品库'
                        }
                        className="inline-flex h-8 w-[140px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white text-[13px] font-semibold whitespace-nowrap text-slate-900 shadow-2xs transition hover:border-[#4F46E5] hover:bg-[#4F46E5] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-slate-300 disabled:hover:bg-white disabled:hover:text-slate-900"
                      >
                        <Gift className="h-3.5 w-3.5 text-red-500" />
                        全局奖品库
                        <span className="font-mono text-[15px] font-bold">
                          {project.prizePool.length}
                        </span>
                      </button>
                      <label
                        className={`inline-flex items-center gap-2 text-[13px] font-medium text-slate-700 select-none ${
                          isStep12Locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                        }`}
                      >
                        <span>禁止重复中奖</span>
                        <HelpHint
                          align="right"
                          text="开启后，已在任一环节中奖的人员将自动从后续所有抽奖池移除。"
                        />
                        <button
                          type="button"
                          role="switch"
                          disabled={isStep12Locked}
                          aria-checked={noRepeat}
                          onClick={() => {
                            if (isStep12Locked) return;
                            updateCurrentProject((prev) => ({
                              ...prev, noRepeat: !noRepeat,
                              ...(prev.globalNoRepeat === undefined ? {} : { globalNoRepeat: !noRepeat }),
                            }));
                          }}
                          className={`relative h-5 w-9 rounded-full transition-colors disabled:cursor-not-allowed ${
                            noRepeat ? 'bg-[#4F46E5]' : 'bg-slate-300'
                          } ${isStep12Locked ? '' : 'cursor-pointer'}`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                              noRepeat ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </label>
                    </div>
                  </div>

                  {isStep12Locked && (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[13px] font-semibold text-amber-900">
                      <Lock className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>活动已发布（正在进行），活动编排与副屏分配已锁定，无法再修改。</span>
                    </div>
                  )}
                </div>

                {/* ============================================================
                    ZONE 1: 主屏（外方框仅框住列表部分）
                ============================================================ */}
                <section className="space-y-2.5">
                  <div className="flex flex-nowrap items-center justify-between gap-2 px-0.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#4F46E5] text-white">
                        <ListOrdered className="h-4 w-4" />
                      </span>
                      <h2 className="text-[15px] font-bold text-slate-900">主屏</h2>
                    </div>

                    <span className="font-mono text-[13px] font-medium text-indigo-700">
                      <strong className="text-[15px] font-bold">{sequentialStages.length}</strong> 项
                    </span>
                  </div>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsOverSeqZone(true);
                      if (sequentialStages.length === 0) setSeqDropIndex(0);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setIsOverSeqZone(false);
                        setSeqDropIndex(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropIntoSequential(seqDropIndex ?? sequentialStages.length);
                    }}
                    className={`rounded-2xl border p-4 transition ${
                      isOverSeqZone
                        ? 'border-[#4F46E5] bg-indigo-100/70'
                        : 'border-slate-300/80 bg-[#E6E9F2]'
                    }`}
                  >

                  {sequentialStages.length > 0 && (
                    <div className="mb-2 hidden items-center gap-3 pr-3.5 pl-5 text-[13px] font-semibold text-slate-700/80 md:grid md:grid-cols-[72px_minmax(150px,1.4fr)_minmax(140px,1.1fr)_minmax(180px,1.8fr)_184px]">
                      <div>顺序</div>
                      <div>活动环节</div>
                      <div>活动种类</div>
                      <div>基本设置</div>
                      <div className="text-right">操作</div>
                    </div>
                  )}

                  {sequentialStages.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-[#F4F6FA] py-10 text-center text-[13px] text-slate-500">
                      从左侧点击「+」或拖拽活动至此区域
                    </div>
                  ) : (
                    <div
                      className={`space-y-2.5 ${
                        sequentialStages.length > 7 ? 'h-[466px] overflow-y-auto pr-1' : ''
                      }`}
                    >
                      {sequentialStages.map((st, idx) => {
                        const isDraggingThis =
                          dragPayload?.source === 'sequential' && dragPayload.uid === st.uid;
                        const showLineAbove = seqDropIndex === idx;
                        const isEditing = editingStageUid === st.uid;
                        const theme = CATEGORY_THEME[st.category];
                        const configSummary = getStageConfigSummary(st);

                        return (
                          <div key={st.uid} className="relative">
                            {showLineAbove && (
                              <div className="mb-2.5 h-0.5 rounded-full bg-orange-500" />
                            )}

                            <div
                              draggable={!isStep12Locked}
                              onDragStart={(e) => {
                                if (isStep12Locked) {
                                  e.preventDefault();
                                  return;
                                }
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', st.uid);
                                setDragPayload({ source: 'sequential', uid: st.uid });
                              }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                const rect = e.currentTarget.getBoundingClientRect();
                                setSeqDropIndex(
                                  e.clientY < rect.top + rect.height / 2 ? idx : idx + 1
                                );
                                setIsOverSeqZone(true);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleDropIntoSequential(seqDropIndex ?? idx + 1);
                              }}
                              onDragEnd={() => {
                                setDragPayload(null);
                                setSeqDropIndex(null);
                                setIsOverSeqZone(false);
                              }}
                              className={`group relative grid grid-cols-1 items-center gap-3 rounded-xl border py-3 pr-3.5 pl-5 shadow-2xs transition md:grid-cols-[72px_minmax(150px,1.4fr)_minmax(140px,1.1fr)_minmax(180px,1.8fr)_184px] ${
                                isDraggingThis
                                  ? 'border-orange-400 bg-orange-50/70 opacity-60'
                                  : isEditing
                                    ? 'border-indigo-500 bg-white ring-2 ring-indigo-200/70'
                                    : st.enabled
                                      ? 'border-slate-300/75 bg-[#F6F7FB] hover:border-indigo-300 hover:bg-white'
                                      : 'border-slate-300/60 bg-slate-200/65 opacity-65'
                              }`}
                            >
                              <span
                                className={`absolute top-2.5 bottom-2.5 left-1.5 w-1.5 rounded-full ${theme.leftBar}`}
                              />

                              {/* 顺序 */}
                              <div className="flex items-center gap-1.5">
                                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-300 group-hover:text-slate-400 active:cursor-grabbing" />
                                <span
                                  className={`inline-flex h-7 min-w-[32px] items-center justify-center rounded-lg px-1.5 font-mono text-[15px] font-bold shadow-2xs ${theme.numBadge}`}
                                >
                                  {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                                </span>
                              </div>

                              {/* 活动环节 */}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-semibold text-slate-900">
                                    {st.name}
                                  </span>
                                  {!st.enabled && (
                                    <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[13px] text-slate-600">
                                      已暂停
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* 活动种类（单行） */}
                              <div className="min-w-0">
                                <span
                                  className={`inline-flex max-w-full items-center whitespace-nowrap rounded-md border px-2.5 py-1 text-[13px] font-medium ${
                                    isCustomPageStage(st)
                                      ? 'border-sky-300 bg-sky-50 text-sky-800'
                                      : theme.tagBadge
                                  }`}
                                >
                                  {isCustomPageStage(st)
                                    ? '自定义 · 自由界面'
                                    : `${theme.shortLabel.replace('类', '')} · ${st.play}`}
                                </span>
                              </div>

                              {/* 基本设置（独立单行列，无灰色小字） */}
                              <div className="min-w-0">
                                <span
                                  title={configSummary}
                                  className="block truncate text-[13px] font-medium text-slate-800"
                                >
                                  {configSummary}
                                </span>
                              </div>

                              {/* 操作：编辑（文字按钮）+ 复制/暂停/删除（紧凑纯图标） */}
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  disabled={!isCustomPageStage(st) && isStep12Locked}
                                  title={
                                    isCustomPageStage(st)
                                      ? '前往大屏设置编辑此自定义界面'
                                      : isStep12Locked
                                        ? '活动已发布锁定，退回编辑后可修改'
                                        : '编辑活动设置'
                                  }
                                  onClick={() => {
                                    if (isCustomPageStage(st)) {
                                      setEditingStageUid(null);
                                      setScreenInitialId(st.assignedScreenIds[0] ?? mainScreenId);
                                      setScreenInitialStageUid(st.uid);
                                      setActiveTab('screen');
                                      return;
                                    }
                                    setEditingStageUid(st.uid);
                                  }}
                                  className={`inline-flex h-8 w-[68px] shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg text-[13px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                    isEditing
                                      ? 'bg-[#4F46E5] text-white'
                                      : 'bg-indigo-50/60 text-slate-900 hover:bg-[#4F46E5] hover:text-white'
                                  }`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  编辑
                                </button>
                                <button
                                  type="button"
                                  disabled={isStep12Locked}
                                  onClick={() => duplicateStage(st)}
                                  title={isStep12Locked ? '已发布锁定' : '复制'}
                                  aria-label="复制"
                                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
                                >
                                  <Copy className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isStep12Locked}
                                  onClick={() => updateStage(st.uid, { enabled: !st.enabled })}
                                  title={isStep12Locked ? '已发布锁定' : st.enabled ? '暂停' : '恢复'}
                                  aria-label={st.enabled ? '暂停' : '恢复'}
                                  className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-35 ${
                                    st.enabled
                                      ? 'text-amber-700 hover:bg-amber-50'
                                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  }`}
                                >
                                  {st.enabled ? (
                                    <Pause className="h-4 w-4" />
                                  ) : (
                                    <Play className="h-4 w-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={isStep12Locked}
                                  onClick={() => removeStage(st.uid)}
                                  title={isStep12Locked ? '已发布锁定' : '删除'}
                                  aria-label="删除"
                                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {seqDropIndex === sequentialStages.length && (
                        <div className="mt-2 h-0.5 rounded-full bg-orange-500" />
                      )}
                    </div>
                  )}
                  </div>
                </section>

                {/* ============================================================
                    ZONE 2: 副屏（无总外框，每个副屏独立一个外方框）
                ============================================================ */}
                <section className="space-y-3 pt-2">
                  <div className="flex flex-nowrap items-center justify-between gap-3 px-0.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[15px] font-bold text-slate-900">副屏</h2>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="font-mono text-[13px] font-medium text-emerald-900">
                        副屏 <strong className="text-[15px] font-bold">{subScreens.length}</strong> /{' '}
                        <strong className="text-[15px] font-bold">{MAX_SUB_SCREENS}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={isStep12Locked || subScreens.length >= MAX_SUB_SCREENS}
                        onClick={handleAddSubScreen}
                        title={
                          isStep12Locked
                            ? '活动已发布（正在进行），不可增删副屏'
                            : subScreens.length >= MAX_SUB_SCREENS
                              ? '最多支持新建 3 个副屏'
                              : '新建副屏（最多 3 个）'
                        }
                        className="inline-flex h-8 w-[108px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg bg-emerald-600 text-[13px] font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        <Plus className="h-4 w-4" />
                        新建副屏
                      </button>
                    </div>
                  </div>

                  {/* Unassigned continuous activities (kept safe if a sub-screen is removed) */}
                  {unassignedContinuousStages.length > 0 && (
                    <div className="mb-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-3">
                      <div className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-amber-900">
                        <span>待分配活动</span>
                        <span className="font-mono text-[15px] font-bold">
                          {unassignedContinuousStages.length}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {unassignedContinuousStages.map((st) => {
                          const theme = CATEGORY_THEME[st.category];
                          return (
                            <div
                              key={st.uid}
                              draggable={!isStep12Locked}
                              onDragStart={(e) => {
                                if (isStep12Locked) {
                                  e.preventDefault();
                                  return;
                                }
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', st.uid);
                                setDragPayload({ source: 'continuous', uid: st.uid });
                              }}
                              onDragEnd={() => {
                                setDragPayload(null);
                                setHoveredSubScreenId(null);
                              }}
                              className="flex cursor-grab items-center gap-2 rounded-lg border border-amber-200 bg-white py-1.5 pr-2 pl-2.5 text-[13px] shadow-2xs active:cursor-grabbing"
                            >
                              <span className={`h-4 w-1 rounded-full ${theme.leftBar}`} />
                              <span className="font-semibold text-slate-900">{st.name}</span>
                              {subScreens.length > 0 && (
                                <select
                                  value=""
                                  disabled={isStep12Locked}
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      handleMoveContinuousToSubScreen(st.uid, e.target.value);
                                    }
                                  }}
                                  aria-label="移至副屏"
                                  className="h-6 cursor-pointer rounded border border-emerald-200 bg-emerald-50 px-1.5 text-[13px] font-medium text-emerald-800 outline-none disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                  <option value="">移至副屏...</option>
                                  {subScreens.map((sc) => (
                                    <option key={sc.id} value={sc.id}>
                                      {getShortScreenName(sc.id)}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <button
                                type="button"
                                disabled={isStep12Locked}
                                onClick={() => removeStage(st.uid)}
                                title={isStep12Locked ? '已发布锁定' : '删除'}
                                aria-label="删除"
                                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Sub-Screens (Card Grid View vs Main-Screen-Style Vertical List Sections) */}
                  {subScreens.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-emerald-300 bg-white/80 py-10 text-center">
                      <Monitor className="h-8 w-8 text-emerald-500/70" />
                      <div className="text-[13px] font-medium text-slate-600">
                        当前仅使用主屏，点击右上角「新建副屏」即可开启副屏（最多 3 个）
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {subScreens.map((sc) => {
                        const screenStages = continuousStages.filter((st) =>
                          st.assignedScreenIds.includes(sc.id)
                        );
                        const isDropTarget = hoveredSubScreenId === sc.id;
                        const rowGridCols =
                          'md:grid-cols-[72px_minmax(150px,1.4fr)_minmax(140px,1.1fr)_minmax(180px,1.8fr)_184px]';

                        return (
                          <div
                            key={sc.id}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setHoveredSubScreenId(sc.id);
                            }}
                            onDragLeave={(e) => {
                              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                setHoveredSubScreenId((prev) => (prev === sc.id ? null : prev));
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleDropIntoSubScreen(sc.id);
                            }}
                            className={`rounded-2xl border p-4 transition ${
                              isDropTarget
                                ? 'border-emerald-500 bg-emerald-100/75 ring-2 ring-emerald-300/60'
                                : 'border-emerald-300/75 bg-[#E4ECE9]'
                            }`}
                          >
                            {/* Standalone Sub-screen Section Header */}
                            <div className="mb-3 flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                              <div className="flex min-w-0 items-center gap-2">
                                <h3 className="truncate text-[14px] font-bold text-slate-900">
                                  {getShortScreenName(sc.id)}
                                </h3>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span className="font-mono text-[13px] font-medium text-emerald-800">
                                  <strong className="text-[15px] font-bold">
                                    {screenStages.length}
                                  </strong>{' '}
                                  项
                                </span>
                                <button
                                  type="button"
                                  disabled={isStep12Locked}
                                  onClick={() => handleDeleteSubScreen(sc.id)}
                                  title={isStep12Locked ? '已发布锁定' : '删除副屏'}
                                  aria-label={`删除 ${getShortScreenName(sc.id)}`}
                                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>

                            {screenStages.length > 0 && (
                              <div
                                className={`mb-2 hidden items-center gap-3 pr-3.5 pl-5 text-[13px] font-semibold text-emerald-900/60 md:grid ${rowGridCols}`}
                              >
                                <div>顺序</div>
                                <div>活动环节</div>
                                <div>活动种类</div>
                                <div>基本设置</div>
                                <div className="text-right">操作</div>
                              </div>
                            )}

                            {screenStages.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-emerald-300 bg-[#F5F9F7] py-8 text-center text-[13px] text-slate-500">
                                从左侧点击「+」或拖拽活动至此副屏
                              </div>
                            ) : (
                              <div
                                className={`space-y-2.5 ${
                                  screenStages.length > 7 ? 'h-[466px] overflow-y-auto pr-1' : ''
                                }`}
                              >
                                {screenStages.map((st, idx) => {
                                  const isEditing = editingStageUid === st.uid;
                                  const theme = CATEGORY_THEME[st.category];
                                  const configSummary = getStageConfigSummary(st);

                                  return (
                                    <div
                                      key={`${sc.id}-${st.uid}`}
                                      draggable={!isStep12Locked}
                                      onDragStart={(e) => {
                                        if (isStep12Locked) {
                                          e.preventDefault();
                                          return;
                                        }
                                        e.stopPropagation();
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData('text/plain', st.uid);
                                        setDragPayload({
                                          source: 'continuous',
                                          uid: st.uid,
                                          fromScreenId: sc.id,
                                        });
                                      }}
                                      onDragEnd={() => {
                                        setDragPayload(null);
                                        setHoveredSubScreenId(null);
                                      }}
                                      className={`group relative grid grid-cols-1 items-center gap-3 rounded-xl border py-3 pr-3.5 pl-5 shadow-2xs transition ${rowGridCols} ${
                                        isEditing
                                          ? 'border-emerald-500 bg-white ring-2 ring-emerald-300/70'
                                          : st.enabled
                                            ? 'border-emerald-300/60 bg-[#F6FAF8] hover:border-emerald-400 hover:bg-white'
                                            : 'border-slate-300/60 bg-slate-200/65 opacity-65'
                                      }`}
                                    >
                                      <span
                                        className={`absolute top-2.5 bottom-2.5 left-1.5 w-1.5 rounded-full ${theme.leftBar}`}
                                      />

                                      {/* 顺序 */}
                                      <div className="flex items-center gap-1.5">
                                        <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-300 group-hover:text-emerald-600 active:cursor-grabbing" />
                                        <span
                                          className={`inline-flex h-7 min-w-[32px] items-center justify-center rounded-lg px-1.5 font-mono text-[15px] font-bold shadow-2xs ${theme.numBadge}`}
                                        >
                                          {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                                        </span>
                                      </div>

                                      {/* 活动环节 */}
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span
                                            title={st.name}
                                            className="truncate text-sm font-semibold text-slate-900"
                                          >
                                            {st.name}
                                          </span>
                                          {!st.enabled && (
                                            <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[13px] text-slate-600">
                                              已暂停
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      {/* 活动种类 */}
                                      <div className="min-w-0">
                                        <span
                                          className={`inline-flex max-w-full items-center whitespace-nowrap rounded-md border px-2.5 py-1 text-[13px] font-medium ${
                                            isCustomPageStage(st)
                                              ? 'border-sky-300 bg-sky-50 text-sky-800'
                                              : theme.tagBadge
                                          }`}
                                        >
                                          {isCustomPageStage(st)
                                            ? '自定义 · 自由界面'
                                            : `${theme.shortLabel.replace('类', '')} · ${st.play}`}
                                        </span>
                                      </div>

                                      {/* 基本设置 */}
                                      <div className="min-w-0">
                                        <span
                                          title={configSummary}
                                          className="block truncate text-[13px] font-medium text-slate-800"
                                        >
                                          {configSummary}
                                        </span>
                                      </div>

                                      {/* 操作 */}
                                      <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                                        <button
                                          type="button"
                                          disabled={!isCustomPageStage(st) && isStep12Locked}
                                          title={
                                            isCustomPageStage(st)
                                              ? '前往大屏设置编辑此自定义界面'
                                              : isStep12Locked
                                                ? '已发布锁定'
                                                : '编辑'
                                          }
                                          onClick={() => {
                                            if (isCustomPageStage(st)) {
                                              setEditingStageUid(null);
                                              setScreenInitialId(sc.id);
                                              setScreenInitialStageUid(st.uid);
                                              setActiveTab('screen');
                                              return;
                                            }
                                            setEditingStageUid(st.uid);
                                          }}
                                          className={`inline-flex h-8 w-[68px] shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg text-[13px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                            isEditing
                                              ? 'bg-emerald-600 text-white'
                                              : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-600 hover:text-white'
                                          }`}
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                          编辑
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isStep12Locked}
                                          onClick={() => duplicateStage(st)}
                                          title={isStep12Locked ? '已发布锁定' : '复制'}
                                          aria-label="复制"
                                          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35"
                                        >
                                          <Copy className="h-4 w-4" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isStep12Locked}
                                          onClick={() =>
                                            updateStage(st.uid, { enabled: !st.enabled })
                                          }
                                          title={isStep12Locked ? '已发布锁定' : st.enabled ? '暂停' : '恢复'}
                                          aria-label={st.enabled ? '暂停' : '恢复'}
                                          className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-35 ${
                                            st.enabled
                                              ? 'text-amber-700 hover:bg-amber-50'
                                              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                          }`}
                                        >
                                          {st.enabled ? (
                                            <Pause className="h-4 w-4" />
                                          ) : (
                                            <Play className="h-4 w-4" />
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isStep12Locked}
                                          onClick={() => removeStage(st.uid)}
                                          title={isStep12Locked ? '已发布锁定' : '删除'}
                                          aria-label="删除"
                                          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </main>
          </div>
        )}

        </React.Suspense>
        </div>

        {/* Unified Right Settings Drawer (All Main & Sub-Screen Activities) */}
        {activeTab === 'program' && editingStage && (
          <UnifiedStageSettingsDrawer
            stage={editingStage}
            stageIndex={editingStageIndex}
            categoryBadgeClass={CATEGORY_THEME[editingStage.category].tagBadge}
            allStages={project.stages}
            prizePool={project.prizePool}
            roster={project.roster}
            globalNoRepeat={noRepeat}
            onUpdateStage={updateStage}
            onApplyDisplaySettingsToAll={(displayPatch) => {
              if (isStep12Locked) return;
              updateCurrentProject((prev) => ({
                ...prev,
                stages: prev.stages.map((st) => {
                  const base =
                    st.settings ??
                    createDefaultStageSettings(st, prev.prizePool, prev.roster.fields);
                  return {
                    ...st,
                    settings: {
                      ...base,
                      ...displayPatch,
                    },
                  };
                }),
              }));
            }}
            onOpenPrizePool={() => setPrizePoolOpen(true)}
            onOpenScreenEditor={(uid) => {
              const st = project.stages.find((s) => s.uid === uid);
              setEditingStageUid(null);
              setScreenInitialSubTab('split');
              setScreenInitialId(st?.assignedScreenIds[0] ?? project.screens[0]?.id);
              setScreenInitialStageUid(uid);
              setActiveTab('screen');
            }}
            onClose={() => setEditingStageUid(null)}
          />
        )}
      </div>

      {/* Event-level Global Prize Pool Modal */}
      <GlobalPrizePoolModal
        open={prizePoolOpen}
        prizePool={project.prizePool}
        stages={project.stages}
        onChangePrizePool={handleUpdatePrizePool}
        onClose={() => setPrizePoolOpen(false)}
      />

      {/* Floating Animated Mini-Screen Preview when hovering or clicking "?" */}
      {hoveredPreview && (
        <ModuleHoverPreview
          module={hoveredPreview.module}
          anchorRect={hoveredPreview.rect}
          categoryBadgeClass={CATEGORY_THEME[hoveredPreview.module.category].tagBadge}
          categoryLabel={CATEGORY_THEME[hoveredPreview.module.category].shortLabel}
          pinned={hoveredPreview.pinned}
          onClose={() => setHoveredPreview(null)}
        />
      )}

      {/* New Project Modal */}
      <NewProjectModal
        open={newProjectOpen}
        existingTags={Array.from(
          new Set(projects.flatMap((p) => p.tags ?? []))
        )}
        onClose={() => setNewProjectOpen(false)}
        onCreate={handleCreateProject}
      />

      {/* Fullscreen Preview Modal */}
      <StudioProjectionModal
        open={previewOpen}
        stages={sequentialStages}
        activeStageIndex={previewIdx}
        globalScreen={project.screens[0]?.config ?? project.globalScreen}
        globalStyle={project.globalStyle}
        onChangeStageIndex={setPreviewIdx}
        onClose={() => setPreviewOpen(false)}
      />

      {/* Rule 10: Global Delete Confirmation Modal */}
      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title={pendingDelete?.title}
        targetName={pendingDelete?.targetName ?? ''}
        description={pendingDelete?.description}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete?.onConfirm()}
      />
    </div>
  );
};
