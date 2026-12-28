import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Trash2,
  Monitor,
  Sparkles,
  Layers,
  ListOrdered,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  QrCode,
  Award,
  Clock,
  Bell,
  Type,
  MessageSquareText,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  ChevronRight,
  Upload,
  Maximize2,
  X,
  ChevronLeft,
  Undo2,
  Redo2,
  FilePlus2,
  Pencil,
} from 'lucide-react';
import {
  AspectMode,
  BG_SHADOW_PRESETS,
  BgShadowMode,
  CardSurfaceStyle,
  DanmakuMode,
  DanmakuPosition,
  DanmakuSpeed,
  GlobalStyleSpec,
  ScreenAspect,
  ScreenConfig,
  ScreenDisplayUnit,
  ScreenWidget,
  StudioStage,
  WidgetType,
  createCustomPageScreenConfig,
  createDefaultGlobalStyle,
  createDefaultScreenConfig,
  createSubScreenConfig,
  isCustomPageStage,
} from '../../types/studio';
import {
  CanvasContextMenuPayload,
  ScreenCanvasRenderer,
} from './ScreenCanvasRenderer';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

type ScreenEditorSubTab = 'style' | 'split';
type RightInspectorTab = 'visual' | 'elements' | 'danmaku';

interface ScreenEditorWorkspaceProps {
  eventTitle: string;
  stages: StudioStage[];
  globalStyle: GlobalStyleSpec;
  screens: ScreenDisplayUnit[];
  initialSubTab?: ScreenEditorSubTab;
  initialScreenId?: string;
  initialStageUid?: string;
  onUpdateGlobalStyle: (next: GlobalStyleSpec) => void;
  onUpdateScreens: (next: ScreenDisplayUnit[]) => void;
  onReorderStages?: (nextStages: StudioStage[]) => void;
  onToggleStageScreenAssignment: (stageUid: string, screenId: string) => void;
}

const WIDGET_META: Record<
  WidgetType,
  { label: string; icon: React.ComponentType<{ className?: string }>; defaultRect: Partial<ScreenWidget> }
> = {
  logo: {
    label: '品牌标识',
    icon: Sparkles,
    defaultRect: { x: 4, y: 4, w: 22, h: 10, zIndex: 12, text: '星燃现场 SparkLive' },
  },
  title: {
    label: '活动主标题',
    icon: Type,
    defaultRect: { x: 28, y: 4, w: 44, h: 14, zIndex: 12, text: '活动主标题', subtext: '全场景实时互动' },
  },
  stage: {
    label: '互动主舞台',
    icon: Monitor,
    defaultRect: { x: 8, y: 21, w: 60, h: 60, zIndex: 5 },
  },
  winners: {
    label: '荣耀中奖榜',
    icon: Award,
    defaultRect: { x: 71, y: 21, w: 25, h: 60, zIndex: 6 },
  },
  qrcode: {
    label: '活动二维码',
    icon: QrCode,
    defaultRect: { x: 76, y: 54, w: 19, h: 30, zIndex: 15, text: '扫码参与互动' },
  },
  danmaku: {
    label: '弹幕条带',
    icon: MessageSquareText,
    defaultRect: { x: 6, y: 84, w: 88, h: 12, zIndex: 18 },
  },
  countdown: {
    label: '开场倒计时',
    icon: Clock,
    defaultRect: { x: 76, y: 5, w: 20, h: 13, zIndex: 14, text: '03:00' },
  },
  notice: {
    label: '系统公告栏',
    icon: Bell,
    defaultRect: { x: 22, y: 85, w: 56, h: 10, zIndex: 16, text: '欢迎莅临活动现场' },
  },
  text: {
    label: '自定义文本',
    icon: Type,
    defaultRect: { x: 30, y: 40, w: 28, h: 12, zIndex: 20, text: '双击或右侧编辑文本', fontSize: 'md' },
  },
  image: {
    label: '图片素材',
    icon: ImageIcon,
    defaultRect: { x: 34, y: 34, w: 24, h: 24, zIndex: 19 },
  },
};

const ALL_WIDGET_TYPES: WidgetType[] = [
  'text',
  'image',
  'logo',
  'title',
  'qrcode',
  'winners',
  'danmaku',
  'countdown',
  'notice',
];

const OTHER_TOOL_TYPES: WidgetType[] = [
  'qrcode',
  'winners',
  'danmaku',
  'countdown',
  'notice',
  'logo',
  'title',
];

const QUICK_BG_COLORS = [
  { label: '暮紫', value: '#221445' },
  { label: '绯红', value: '#3E1428' },
  { label: '深靛', value: '#12183B' },
  { label: '曜黑', value: '#141418' },
  { label: '墨绿', value: '#0F2E28' },
];

const STYLE_PRESETS: Array<{
  id: string;
  name: string;
  swatch: string;
  patch: Partial<GlobalStyleSpec>;
}> = [
  {
    id: 'preset-gala',
    name: '盛典暮紫',
    swatch: 'from-[#2A1752] via-[#51256F] to-[#FB923C]',
    patch: {
      themeId: 'spark-violet',
      frameStyle: 'classic-header',
      cardStyle: 'glass',
      danmakuMode: 'bottom',
    },
  },
  {
    id: 'preset-gold',
    name: '鎏金晚宴',
    swatch: 'from-[#361428] via-[#6B2335] to-[#FBBF24]',
    patch: {
      themeId: 'ember-gold',
      frameStyle: 'ceremony-border',
      cardStyle: 'bordered',
      danmakuMode: 'fullscreen',
    },
  },
  {
    id: 'preset-summit',
    name: '科技峰会',
    swatch: 'from-[#12183B] via-[#272D6B] to-[#F59E0B]',
    patch: {
      themeId: 'midnight-royal',
      frameStyle: 'immersive-minimal',
      cardStyle: 'glass',
      danmakuMode: 'off',
    },
  },
  {
    id: 'preset-rose',
    name: '典雅答谢',
    swatch: 'from-[#231445] via-[#592478] to-[#F472B6]',
    patch: {
      themeId: 'orchid-rose',
      frameStyle: 'bottom-dock',
      cardStyle: 'bordered',
      danmakuMode: 'bottom',
    },
  },
];

const SlideThumbnail: React.FC<{
  config: ScreenConfig;
  stage: StudioStage | null;
}> = ({ config, stage }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.28);
  const baseWidth = 680;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / baseWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={wrapRef} className="relative aspect-video w-full overflow-hidden">
      <div
        className="pointer-events-none origin-top-left"
        style={{
          width: `${baseWidth}px`,
          transform: `scale(${scale})`,
        }}
      >
        <ScreenCanvasRenderer config={config} stage={stage} interactive={false} />
      </div>
    </div>
  );
};

export const ScreenEditorWorkspace: React.FC<ScreenEditorWorkspaceProps> = ({
  eventTitle,
  stages,
  globalStyle,
  screens,
  initialScreenId,
  initialStageUid,
  onUpdateGlobalStyle,
  onUpdateScreens,
  onReorderStages,
}) => {
  const [rightTab, setRightTab] = useState<RightInspectorTab>('visual');
  const [activeScreenId, setActiveScreenId] = useState<string>(() => {
    if (initialStageUid) {
      const targetStage = stages.find((s) => s.uid === initialStageUid);
      if (targetStage?.runMode === 'continuous' && targetStage.assignedScreenIds[0]) {
        return targetStage.assignedScreenIds[0];
      }
    }
    return initialScreenId || screens[0]?.id || 'screen-main';
  });
  const [previewSeqStageUid, setPreviewSeqStageUid] = useState<string>(() => {
    if (initialStageUid && stages.some((s) => s.uid === initialStageUid && s.runMode === 'sequential')) {
      return initialStageUid;
    }
    return stages.find((s) => s.runMode === 'sequential')?.uid ?? '';
  });
  const [selectedSubStageUid, setSelectedSubStageUid] = useState<string | null>(() => {
    if (initialStageUid && stages.some((s) => s.uid === initialStageUid && s.runMode === 'continuous')) {
      return initialStageUid;
    }
    return null;
  });
  const [pendingDeleteScreenId, setPendingDeleteScreenId] = useState<string | null>(null);
  const [pendingDeleteWidgetId, setPendingDeleteWidgetId] = useState<string | null>(null);
  const [pendingDeleteStageUid, setPendingDeleteStageUid] = useState<string | null>(null);
  const [renamePopover, setRenamePopover] = useState<{
    uid: string;
    name: string;
    top: number;
    left: number;
  } | null>(null);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [testFullscreenOpen, setTestFullscreenOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<CanvasContextMenuPayload | null>(null);
  const [ctxShowOthers, setCtxShowOthers] = useState(false);
  const ctxMenuRef = useRef<HTMLDivElement>(null);
  const [ctxMenuPos, setCtxMenuPos] = useState<{ top: number; left: number }>({ top: 12, left: 12 });

  useLayoutEffect(() => {
    if (!ctxMenu) return;
    const el = ctxMenuRef.current;
    const menuW = el?.offsetWidth || 208;
    const menuH = el?.offsetHeight || 220;
    const margin = 12;
    const left = Math.max(margin, Math.min(ctxMenu.clientX, window.innerWidth - menuW - margin));
    const top = Math.max(margin, Math.min(ctxMenu.clientY, window.innerHeight - menuH - margin));
    setCtxMenuPos({ top, left });
  }, [ctxMenu, ctxShowOthers]);
  const pendingImageInsertPos = useRef<{ xPct: number; yPct: number } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const bgImageInputRef = useRef<HTMLInputElement>(null);

  const sequentialStages = stages.filter((s) => s.runMode === 'sequential');
  const continuousStages = stages.filter((s) => s.runMode === 'continuous');

  const activeScreen = screens.find((sc) => sc.id === activeScreenId) ?? screens[0];
  const previewSeqStage =
    sequentialStages.find((s) => s.uid === previewSeqStageUid) ?? sequentialStages[0] ?? null;
  const activeScreenStages = activeScreen
    ? activeScreen.role === 'main'
      ? sequentialStages
      : continuousStages.filter((st) => st.assignedScreenIds.includes(activeScreen.id))
    : [];
  const selectedStageForScreen =
    activeScreen?.role === 'main'
      ? previewSeqStage
      : activeScreenStages.find((st) => st.uid === selectedSubStageUid) ?? null;
  const activeCustomStage =
    selectedStageForScreen &&
    isCustomPageStage(selectedStageForScreen) &&
    selectedStageForScreen.customScreen
      ? selectedStageForScreen
      : null;
  const activeCanvasConfig: ScreenConfig | null = activeCustomStage?.customScreen ?? activeScreen?.config ?? null;

  // Undo / Redo history for screen design & custom page changes
  const [historyPast, setHistoryPast] = useState<
    Array<{ screens: ScreenDisplayUnit[]; globalStyle: GlobalStyleSpec; stages: StudioStage[] }>
  >([]);
  const [historyFuture, setHistoryFuture] = useState<
    Array<{ screens: ScreenDisplayUnit[]; globalStyle: GlobalStyleSpec; stages: StudioStage[] }>
  >([]);
  const lastSnapshotAtRef = useRef(0);

  const commitScreens = (
    nextScreens: ScreenDisplayUnit[],
    nextGlobalStyle?: GlobalStyleSpec,
    coalesce = false
  ) => {
    const now = Date.now();
    if (!coalesce || now - lastSnapshotAtRef.current > 600) {
      setHistoryPast((prev) => [...prev.slice(-29), { screens, globalStyle, stages }]);
      setHistoryFuture([]);
      lastSnapshotAtRef.current = now;
    }
    if (nextGlobalStyle) onUpdateGlobalStyle(nextGlobalStyle);
    onUpdateScreens(nextScreens);
  };

  const commitCustomPageConfig = (nextConfig: ScreenConfig, coalesce = false) => {
    if (!activeCustomStage || !onReorderStages) return;
    const now = Date.now();
    if (!coalesce || now - lastSnapshotAtRef.current > 600) {
      setHistoryPast((prev) => [...prev.slice(-29), { screens, globalStyle, stages }]);
      setHistoryFuture([]);
      lastSnapshotAtRef.current = now;
    }
    onReorderStages(
      stages.map((st) =>
        st.uid === activeCustomStage.uid ? { ...st, customScreen: nextConfig } : st
      )
    );
  };

  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [{ screens, globalStyle, stages }, ...prev.slice(0, 29)]);
    onUpdateGlobalStyle(previous.globalStyle);
    onUpdateScreens(previous.screens);
    if (onReorderStages) onReorderStages(previous.stages);
  };

  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-29), { screens, globalStyle, stages }]);
    onUpdateGlobalStyle(next.globalStyle);
    onUpdateScreens(next.screens);
    if (onReorderStages) onReorderStages(next.stages);
  };

  const handleResetPreset = () => {
    if (!activeScreen) return;
    if (activeCustomStage) {
      const resetCustom = createCustomPageScreenConfig(
        activeCustomStage.name,
        { themeId: globalStyle.themeId, frameStyle: 'immersive-minimal', cardStyle: 'glass' },
        activeScreen.aspect === '32:9' ? '32:9' : '16:9'
      );
      setSelectedWidgetId(null);
      commitCustomPageConfig(resetCustom);
      return;
    }
    const defaultStyle = createDefaultGlobalStyle('spark-violet');
    const resetConfig: ScreenConfig =
      activeScreen.role === 'main'
        ? createDefaultScreenConfig(
            eventTitle,
            activeScreen.aspect === '32:9' ? '32:9' : '16:9',
            defaultStyle.themeId
          )
        : createSubScreenConfig(
            eventTitle,
            activeScreen.name.includes('荣耀') ? 'winners' : 'danmaku',
            defaultStyle.themeId
          );

    const nextScreens = screens.map((sc) =>
      sc.id === activeScreen.id ? { ...sc, config: resetConfig } : sc
    );
    setSelectedWidgetId(null);
    commitScreens(nextScreens, activeScreen.role === 'main' ? defaultStyle : undefined);
  };

  useEffect(() => {
    if (!ctxMenu) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-canvas-ctx-menu="true"]')) {
        setCtxMenu(null);
        setCtxShowOthers(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCtxMenu(null);
        setCtxShowOthers(false);
      }
    };
    const onScroll = () => {
      setCtxMenu(null);
      setCtxShowOthers(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [ctxMenu]);

  useEffect(() => {
    if (!testFullscreenOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTestFullscreenOpen(false);
        return;
      }
      if (activeScreen?.role === 'main' && sequentialStages.length > 1) {
        const curIdx = sequentialStages.findIndex((s) => s.uid === previewSeqStage?.uid);
        if (e.key === 'ArrowRight' && curIdx >= 0 && curIdx < sequentialStages.length - 1) {
          setPreviewSeqStageUid(sequentialStages[curIdx + 1].uid);
        } else if (e.key === 'ArrowLeft' && curIdx > 0) {
          setPreviewSeqStageUid(sequentialStages[curIdx - 1].uid);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [testFullscreenOpen, activeScreen?.role, sequentialStages, previewSeqStage?.uid]);

  /** Apply Global Style updates — when editing a custom page, apply styling to that page independently */
  const applyGlobalStylePatch = (patch: Partial<GlobalStyleSpec>) => {
    if (activeCustomStage && activeCustomStage.customScreen) {
      const cur = activeCustomStage.customScreen;
      const nextCustom: ScreenConfig = {
        ...cur,
        themeId: patch.themeId ?? cur.themeId,
        frameStyle: patch.frameStyle ?? cur.frameStyle,
        cardStyle: patch.cardStyle ?? cur.cardStyle,
        glowIntensity: patch.glowIntensity ?? cur.glowIntensity,
        customBgColor: 'customBgColor' in patch ? patch.customBgColor : cur.customBgColor,
        customBgImage: 'customBgImage' in patch ? patch.customBgImage : cur.customBgImage,
        bgBrightness: 'bgBrightness' in patch ? patch.bgBrightness : cur.bgBrightness,
        bgShadowMode: 'bgShadowMode' in patch ? patch.bgShadowMode : cur.bgShadowMode,
        bgShadowOpacity: 'bgShadowOpacity' in patch ? patch.bgShadowOpacity : cur.bgShadowOpacity,
        danmakuMode: patch.danmakuMode ?? cur.danmakuMode,
        danmakuEnabled: 'danmakuEnabled' in patch ? patch.danmakuEnabled : cur.danmakuEnabled,
        danmakuSpeed: patch.danmakuSpeed ?? cur.danmakuSpeed,
        danmakuPosition: patch.danmakuPosition ?? cur.danmakuPosition,
        widgets: cur.widgets.map((w) => {
          if (w.type === 'logo' && ('brandName' in patch || 'showBrandLogo' in patch)) {
            return {
              ...w,
              text: patch.brandName ?? w.text,
              visible: patch.showBrandLogo ?? w.visible,
              removed: patch.showBrandLogo ? false : w.removed,
            };
          }
          if ('cardStyle' in patch) {
            return { ...w, showGlassBg: patch.cardStyle !== 'minimal' };
          }
          return w;
        }),
      };
      commitCustomPageConfig(nextCustom);
      return;
    }

    const nextStyle: GlobalStyleSpec = { ...globalStyle, ...patch };

    const syncedScreens = screens.map((sc) => ({
      ...sc,
      config: {
        ...sc.config,
        themeId: nextStyle.themeId,
        frameStyle: nextStyle.frameStyle,
        cardStyle: nextStyle.cardStyle,
        glowIntensity: nextStyle.glowIntensity,
        customBgColor: nextStyle.customBgColor,
        customBgImage: nextStyle.customBgImage,
        bgBrightness: nextStyle.bgBrightness,
        bgShadowMode: nextStyle.bgShadowMode,
        bgShadowOpacity: nextStyle.bgShadowOpacity,
        danmakuMode: sc.role === 'main' ? nextStyle.danmakuMode : sc.config.danmakuMode,
        danmakuEnabled: sc.role === 'main' ? nextStyle.danmakuEnabled : sc.config.danmakuEnabled,
        danmakuSpeed: sc.role === 'main' ? nextStyle.danmakuSpeed : sc.config.danmakuSpeed,
        danmakuPosition: sc.role === 'main' ? nextStyle.danmakuPosition : sc.config.danmakuPosition,
        widgets: sc.config.widgets.map((w) => {
          if (w.type === 'logo' && ('brandName' in patch || 'showBrandLogo' in patch)) {
            return {
              ...w,
              text: nextStyle.brandName,
              visible: nextStyle.showBrandLogo,
              removed: nextStyle.showBrandLogo ? false : w.removed,
            };
          }
          if (w.type === 'title' && 'headerSubtitle' in patch && sc.role === 'main') {
            return { ...w, subtext: nextStyle.headerSubtitle };
          }
          if ('cardStyle' in patch) {
            return { ...w, showGlassBg: nextStyle.cardStyle !== 'minimal' };
          }
          return w;
        }),
      },
    }));
    commitScreens(syncedScreens, nextStyle);
  };

  const handleBgImageUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      applyGlobalStylePatch({ customBgImage: dataUrl, customBgColor: undefined });
    };
    reader.readAsDataURL(file);
  };

  const handleAddSubScreen = () => {
    const subCount = screens.filter((s) => s.role === 'sub').length;
    if (subCount >= 3) return;
    const usedNames = new Set(screens.filter((s) => s.role === 'sub').map((s) => s.name));
    const letters = ['A', 'B', 'C'];
    const letter =
      letters.find((l) => !Array.from(usedNames).some((n) => n.startsWith(`副屏 ${l}`))) ??
      String(subCount + 1);
    const newId = `screen-sub-${Date.now().toString(36)}`;
    const newScreen: ScreenDisplayUnit = {
      id: newId,
      name: `副屏 ${letter}`,
      role: 'sub',
      aspect: '16:9',
      description: '会员扩展副屏，可挂载任意持续活动',
      config: createSubScreenConfig(
        eventTitle,
        subCount % 2 === 0 ? 'danmaku' : 'winners',
        globalStyle.themeId
      ),
    };
    onUpdateScreens([...screens, newScreen]);
    setActiveScreenId(newId);
  };

  const handleDeleteSubScreen = (id: string) => {
    const target = screens.find((s) => s.id === id);
    if (!target || target.role === 'main') return;
    setPendingDeleteScreenId(id);
  };

  const confirmDeleteSubScreen = () => {
    if (!pendingDeleteScreenId) return;
    const remaining = screens.filter((s) => s.id !== pendingDeleteScreenId);
    onUpdateScreens(remaining);
    if (activeScreenId === pendingDeleteScreenId) {
      setActiveScreenId(remaining[0]?.id ?? 'screen-main');
    }
    setPendingDeleteScreenId(null);
  };

  const handleMoveSequentialStage = (idx: number, dir: -1 | 1) => {
    if (!onReorderStages) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= sequentialStages.length) return;
    const seqCopy = [...sequentialStages];
    [seqCopy[idx], seqCopy[nextIdx]] = [seqCopy[nextIdx], seqCopy[idx]];
    onReorderStages([...seqCopy, ...continuousStages]);
  };

  const handleAddCustomPage = () => {
    if (!activeScreen || !onReorderStages) return;
    const existingCustomCount = stages.filter((s) => isCustomPageStage(s)).length;
    const pageTitle = `自定义界面 ${existingCustomCount + 1}`;
    const newUid = `custom-page-${Date.now().toString(36)}`;
    const newStage: StudioStage = {
      uid: newUid,
      moduleId: 'custom-page',
      name: pageTitle,
      play: '自由界面',
      category: '签到暖场',
      runMode: activeScreen.role === 'main' ? 'sequential' : 'continuous',
      assignedScreenIds: [activeScreen.id],
      prizeLevel: '',
      quota: 0,
      durationMin: 0,
      remark: '自定义展示界面，支持自由编排图文元素',
      enabled: true,
      customScreen: createCustomPageScreenConfig(
        pageTitle,
        globalStyle,
        activeScreen.aspect === '32:9' ? '32:9' : '16:9'
      ),
    };

    if (activeScreen.role === 'main') {
      const insertAfterIdx = previewSeqStage
        ? sequentialStages.findIndex((s) => s.uid === previewSeqStage.uid)
        : -1;
      const nextSeq = [...sequentialStages];
      if (insertAfterIdx >= 0) {
        nextSeq.splice(insertAfterIdx + 1, 0, newStage);
      } else {
        nextSeq.push(newStage);
      }
      onReorderStages([...nextSeq, ...continuousStages]);
      setPreviewSeqStageUid(newUid);
    } else {
      onReorderStages([...sequentialStages, ...continuousStages, newStage]);
      setSelectedSubStageUid(newUid);
    }
    setSelectedWidgetId(null);
  };

  const handleConfirmRenameStage = () => {
    if (!renamePopover || !onReorderStages) {
      setRenamePopover(null);
      return;
    }
    const nextName = renamePopover.name.trim();
    if (nextName) {
      onReorderStages(
        stages.map((st) => (st.uid === renamePopover.uid ? { ...st, name: nextName } : st))
      );
    }
    setRenamePopover(null);
  };

  const confirmDeleteCustomPage = () => {
    if (!pendingDeleteStageUid || !onReorderStages) {
      setPendingDeleteStageUid(null);
      return;
    }
    const nextStages = stages.filter((st) => st.uid !== pendingDeleteStageUid);
    onReorderStages(nextStages);
    if (previewSeqStageUid === pendingDeleteStageUid) {
      const firstSeq = nextStages.find((st) => st.runMode === 'sequential');
      setPreviewSeqStageUid(firstSeq?.uid ?? '');
    }
    if (selectedSubStageUid === pendingDeleteStageUid) {
      setSelectedSubStageUid(null);
    }
    setSelectedWidgetId(null);
    setPendingDeleteStageUid(null);
  };

  const handleToggleWidgetVisible = (widgetId: string) => {
    if (!activeScreen || !activeCanvasConfig) return;
    if (activeCustomStage) {
      commitCustomPageConfig({
        ...activeCanvasConfig,
        widgets: activeCanvasConfig.widgets.map((w) =>
          w.id === widgetId ? { ...w, visible: !w.visible } : w
        ),
      });
      return;
    }
    commitScreens(
      screens.map((sc) =>
        sc.id !== activeScreen.id
          ? sc
          : {
              ...sc,
              config: {
                ...sc.config,
                widgets: sc.config.widgets.map((w) =>
                  w.id === widgetId ? { ...w, visible: !w.visible } : w
                ),
              },
            }
      )
    );
  };

  const handleUpdateWidget = (widgetId: string, patch: Partial<ScreenWidget>) => {
    if (!activeScreen || !activeCanvasConfig) return;
    if (activeCustomStage) {
      commitCustomPageConfig(
        {
          ...activeCanvasConfig,
          widgets: activeCanvasConfig.widgets.map((w) =>
            w.id === widgetId ? { ...w, ...patch } : w
          ),
        },
        true
      );
      return;
    }
    commitScreens(
      screens.map((sc) =>
        sc.id !== activeScreen.id
          ? sc
          : {
              ...sc,
              config: {
                ...sc.config,
                widgets: sc.config.widgets.map((w) =>
                  w.id === widgetId ? { ...w, ...patch } : w
                ),
              },
            }
      ),
      undefined,
      true
    );
  };

  const handleAddWidget = (
    type: WidgetType,
    pos?: { xPct: number; yPct: number; imageUrl?: string }
  ) => {
    if (!activeScreen || !activeCanvasConfig) return;
    const meta = WIDGET_META[type];
    const w = meta.defaultRect.w ?? 24;
    const h = meta.defaultRect.h ?? 14;
    const x = pos ? Math.round(Math.max(0, Math.min(100 - w, pos.xPct))) : meta.defaultRect.x ?? 10;
    const y = pos ? Math.round(Math.max(0, Math.min(100 - h, pos.yPct))) : meta.defaultRect.y ?? 10;
    const newId = `w-${type}-${Date.now().toString(36)}`;
    const newWidget: ScreenWidget = {
      id: newId,
      type,
      label: meta.label,
      x,
      y,
      w,
      h,
      zIndex: meta.defaultRect.zIndex ?? 18,
      visible: true,
      removed: false,
      locked: false,
      opacity: 100,
      text: type === 'logo' ? globalStyle.brandName : type === 'title' ? eventTitle : meta.defaultRect.text,
      subtext: type === 'title' ? globalStyle.headerSubtitle : meta.defaultRect.subtext,
      imageUrl: pos?.imageUrl,
      showGlassBg: type === 'image' ? false : globalStyle.cardStyle !== 'minimal',
    };
    if (activeCustomStage) {
      commitCustomPageConfig({
        ...activeCanvasConfig,
        widgets: [...activeCanvasConfig.widgets, newWidget],
      });
    } else {
      commitScreens(
        screens.map((sc) =>
          sc.id !== activeScreen.id
            ? sc
            : {
                ...sc,
                config: {
                  ...sc.config,
                  widgets: [...sc.config.widgets, newWidget],
                },
              }
        )
      );
    }
    setSelectedWidgetId(newId);
    if (type === 'text' || type === 'image') {
      setRightTab('elements');
    }
  };

  const handleRemoveWidget = (widgetId: string) => {
    if (!activeScreen || !activeCanvasConfig) return;
    const target = activeCanvasConfig.widgets.find((w) => w.id === widgetId);
    if (!target) return;
    if (!activeCustomStage && target.type === 'stage') return; // Core stage area is NEVER deletable on template screen
    setPendingDeleteWidgetId(widgetId);
  };

  const confirmRemoveWidget = () => {
    if (!activeScreen || !activeCanvasConfig || !pendingDeleteWidgetId) return;
    const target = activeCanvasConfig.widgets.find((w) => w.id === pendingDeleteWidgetId);
    if (!target || (!activeCustomStage && target.type === 'stage')) {
      setPendingDeleteWidgetId(null);
      return;
    }
    // Soft-remove so deleted content stays recoverable in 元素工具
    if (activeCustomStage) {
      commitCustomPageConfig({
        ...activeCanvasConfig,
        widgets: activeCanvasConfig.widgets.map((w) =>
          w.id === pendingDeleteWidgetId ? { ...w, removed: true, visible: false } : w
        ),
      });
    } else {
      commitScreens(
        screens.map((sc) =>
          sc.id !== activeScreen.id
            ? sc
            : {
                ...sc,
                config: {
                  ...sc.config,
                  widgets: sc.config.widgets.map((w) =>
                    w.id === pendingDeleteWidgetId ? { ...w, removed: true, visible: false } : w
                  ),
                },
              }
        )
      );
    }
    if (selectedWidgetId === pendingDeleteWidgetId) setSelectedWidgetId(null);
    setPendingDeleteWidgetId(null);
  };

  const handleRestoreWidget = (widgetId: string) => {
    if (!activeScreen) return;
    handleUpdateWidget(widgetId, { removed: false, visible: true });
    setSelectedWidgetId(widgetId);
  };

  const handleImageFilePicked = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const pos = pendingImageInsertPos.current;
      pendingImageInsertPos.current = null;
      if (pos) {
        handleAddWidget('image', { ...pos, imageUrl: dataUrl });
      } else {
        handleAddWidget('image', { xPct: 36, yPct: 34, imageUrl: dataUrl });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-gradient-to-br from-[#EAE5FA] via-[#F2EFFC] to-[#FBF2EC] text-slate-900">
      {/* 3-Column Layout: Left 活动顺序 | Center (Stage Canvas + Bottom 所有屏幕 Horizontal Strip) | Right (元素工具 | 视觉预设) */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* LEFT: 活动顺序 (Moved to the left of the canvas) — Strictly <= 340px */}
        <aside className="flex max-h-[260px] w-full shrink-0 flex-col border-b border-violet-200/90 bg-[#F7F5FE] lg:max-h-none lg:w-[272px] lg:border-r lg:border-b-0">
          <div className="flex flex-nowrap items-center justify-between gap-2 border-b border-violet-200/80 bg-white/90 px-4 py-2.5 whitespace-nowrap">
            <div className="flex min-w-0 items-center gap-1.5">
              <ListOrdered className="h-4 w-4 shrink-0 text-[#3F2E72]" />
              <span className="truncate text-[13px] font-bold text-[#2B1F52]">
                {activeScreen?.role === 'main' ? '活动顺序' : '持续活动'}
              </span>
            </div>
            <span className="shrink-0 font-mono text-[13px] text-slate-500">
              共 <strong className="text-[15px] font-bold text-[#2B1F52]">{activeScreenStages.length}</strong> 项
            </span>
          </div>

          {onReorderStages && activeScreen && (
            <div className="shrink-0 border-b border-violet-200/70 bg-white/70 px-3 py-2">
              <button
                type="button"
                onClick={handleAddCustomPage}
                className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 text-[13px] font-semibold whitespace-nowrap text-sky-900 transition hover:bg-sky-600 hover:text-white"
              >
                <FilePlus2 className="h-4 w-4 shrink-0" />
                添加界面
              </button>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {activeScreenStages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-violet-200 bg-white/70 px-3 py-8 text-center text-[13px] text-slate-400">
                当前屏幕暂无挂载活动，可点击上方「添加界面」或前往「活动编排」
              </div>
            ) : (
              <div
                className={`space-y-2 ${
                  activeScreenStages.length > 7 ? 'max-h-[452px] overflow-y-auto pr-1' : ''
                }`}
              >
                {activeScreenStages.map((st, idx) => {
                  const isCustom = isCustomPageStage(st);
                  const isPreviewing =
                    activeScreen?.role === 'main'
                      ? previewSeqStage?.uid === st.uid
                      : selectedSubStageUid === st.uid;
                  return (
                    <div
                      key={st.uid}
                      onClick={() => {
                        setSelectedWidgetId(null);
                        if (activeScreen?.role === 'main') {
                          setPreviewSeqStageUid(st.uid);
                        } else {
                          setSelectedSubStageUid(isCustom ? st.uid : null);
                        }
                      }}
                      className={`group flex cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 transition ${
                        isPreviewing
                          ? isCustom
                            ? 'border-sky-500 bg-sky-50 ring-1 ring-sky-400/35'
                            : 'border-[#3F2E72] bg-violet-50 ring-1 ring-[#3F2E72]/25'
                          : isCustom
                            ? 'border-sky-200 bg-white hover:border-sky-400'
                            : 'border-violet-200/70 bg-white hover:border-violet-400'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`inline-flex h-6 min-w-[26px] shrink-0 items-center justify-center rounded-md font-mono text-[15px] font-bold leading-none ${
                            isCustom
                              ? 'bg-sky-600 text-white'
                              : activeScreen?.role === 'main'
                                ? 'bg-[#3F2E72] text-white'
                                : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="truncate text-[13px] font-semibold text-slate-900">
                              {st.name}
                            </span>
                          </div>
                          <div className="truncate text-[13px] text-slate-500">
                            {isCustom ? '自由界面' : st.play}
                            {!st.enabled ? ' · 已暂停' : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        {isCustom && onReorderStages && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const rect = e.currentTarget.getBoundingClientRect();
                                setRenamePopover({
                                  uid: st.uid,
                                  name: st.name,
                                  top: Math.max(12, Math.min(rect.bottom + 6, window.innerHeight - 180)),
                                  left: Math.max(12, Math.min(rect.left, window.innerWidth - 264)),
                                });
                              }}
                              title="重命名界面"
                              aria-label="重命名界面"
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-sky-100 hover:text-sky-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPendingDeleteStageUid(st.uid);
                              }}
                              title="删除界面"
                              aria-label={`删除 ${st.name}`}
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}

                        {activeScreen?.role === 'main' && onReorderStages && (
                          <div className="flex shrink-0 flex-col items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveSequentialStage(idx, -1);
                              }}
                              aria-label="上移"
                              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-violet-100 hover:text-[#3F2E72] disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === activeScreenStages.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveSequentialStage(idx, 1);
                              }}
                              aria-label="下移"
                              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-violet-100 hover:text-[#3F2E72] disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER: Upper Big Stage Canvas + Bottom Horizontal All-Screens Strip */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-5 py-3.5 sm:px-6">
            {activeScreen && activeCanvasConfig && (
              <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-2.5">
                <div className="flex flex-nowrap items-center justify-between gap-3 whitespace-nowrap">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[13px] font-semibold text-white ${
                        activeCustomStage
                          ? 'bg-sky-600'
                          : activeScreen.role === 'main'
                            ? 'bg-[#3F2E72]'
                            : 'bg-emerald-600'
                      }`}
                    >
                      {activeCustomStage ? '自定义界面' : activeScreen.role === 'main' ? '主屏' : '副屏'}
                    </span>
                    <h2 className="truncate text-[16px] font-bold text-[#2B1F52]">
                      {activeCustomStage ? activeCustomStage.name : activeScreen.name}
                    </h2>
                    {activeCustomStage ? (
                      <span className="shrink-0 rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[13px] font-medium text-sky-800 leading-none">
                        独立画布
                      </span>
                    ) : (
                      <span className="font-mono text-[13px] text-slate-500">
                        {activeScreen.aspect}
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      disabled={historyPast.length === 0}
                      onClick={handleUndo}
                      title="撤销上一步操作"
                      className="inline-flex h-9 w-[92px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-violet-200 bg-white text-[13px] font-medium whitespace-nowrap text-slate-700 transition hover:border-violet-400 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      上一步
                    </button>
                    <button
                      type="button"
                      disabled={historyFuture.length === 0}
                      onClick={handleRedo}
                      title="重做下一步操作"
                      className="inline-flex h-9 w-[92px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-violet-200 bg-white text-[13px] font-medium whitespace-nowrap text-slate-700 transition hover:border-violet-400 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Redo2 className="h-3.5 w-3.5" />
                      下一步
                    </button>
                    <button
                      type="button"
                      onClick={handleResetPreset}
                      title="恢复当前屏幕至默认预设"
                      className="inline-flex h-9 w-[92px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-violet-200 bg-white text-[13px] font-medium whitespace-nowrap text-slate-700 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      返回预设
                    </button>

                    <span className="mx-1 h-5 w-px bg-violet-200" />

                    <button
                      type="button"
                      onClick={() => setTestFullscreenOpen(true)}
                      className="inline-flex h-9 w-[104px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white shadow-xs transition hover:bg-[#32235D]"
                    >
                      <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
                      测试效果
                    </button>
                  </div>
                </div>

                {/* Big Stage Frame — Interactive drag/resize/delete/right-click menu */}
                <div className="rounded-2xl border border-violet-200/90 bg-white p-3 shadow-sm">
                  <div className="rounded-xl">
                    <ScreenCanvasRenderer
                      config={{
                        ...activeCanvasConfig,
                        frameStyle: activeCanvasConfig.frameStyle ?? globalStyle.frameStyle,
                        cardStyle: activeCanvasConfig.cardStyle ?? globalStyle.cardStyle,
                        customBgColor:
                          activeCanvasConfig.customBgColor ?? globalStyle.customBgColor,
                        customBgImage:
                          activeCanvasConfig.customBgImage ?? globalStyle.customBgImage,
                        bgBrightness:
                          activeCanvasConfig.bgBrightness ?? globalStyle.bgBrightness ?? 100,
                        bgShadowMode:
                          activeCanvasConfig.bgShadowMode ?? globalStyle.bgShadowMode,
                        bgShadowOpacity:
                          activeCanvasConfig.bgShadowOpacity ?? globalStyle.bgShadowOpacity,
                        danmakuEnabled: activeCustomStage
                          ? (activeCanvasConfig.danmakuEnabled ?? false)
                          : activeScreen.role === 'main'
                            ? (activeCanvasConfig.danmakuEnabled ??
                              globalStyle.danmakuEnabled ??
                              globalStyle.danmakuMode !== 'off')
                            : (activeCanvasConfig.danmakuEnabled ?? false),
                        danmakuSpeed:
                          activeCanvasConfig.danmakuSpeed ?? globalStyle.danmakuSpeed ?? 'normal',
                        danmakuPosition:
                          activeCanvasConfig.danmakuPosition ??
                          globalStyle.danmakuPosition ??
                          (globalStyle.danmakuMode === 'fullscreen' ? 'fullscreen' : 'bottom'),
                      }}
                      stage={activeCustomStage ? null : activeScreen.role === 'main' ? previewSeqStage : null}
                      interactive
                      selectedWidgetId={selectedWidgetId}
                      onSelectWidget={setSelectedWidgetId}
                      onUpdateWidget={handleUpdateWidget}
                      onDeleteWidget={handleRemoveWidget}
                      onCanvasContextMenu={(payload) => {
                        setCtxShowOthers(false);
                        setCtxMenu(payload);
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex flex-nowrap items-center justify-between gap-2 px-1 text-[13px] text-slate-500 whitespace-nowrap">
                    <span>拖拽调整位置与区间 · 双击任意插件文字直接编辑 · 右键新增元素</span>
                    <span className={`shrink-0 ${activeCustomStage ? 'text-sky-700' : 'text-amber-700'}`}>
                      {activeCustomStage ? '当前界面所有元素均可自由编辑与删除' : '主活动区不可删除'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* BOTTOM: Horizontal Scrollable All-Screens Thumbnail Strip */}
          <section className="shrink-0 border-t border-violet-200/90 bg-[#F7F5FE] px-4 py-2.5">
            <div className="flex items-stretch gap-3">
              {/* Compact Left Label & Add Button */}
              <div className="flex w-[88px] shrink-0 flex-col items-center justify-center gap-1.5 border-r border-violet-200/80 pr-3">
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <Monitor className="h-4 w-4 shrink-0 text-[#3F2E72]" />
                  <span className="text-[13px] font-bold text-[#2B1F52]">所有屏幕</span>
                </div>
                <span className="rounded bg-violet-100 px-2 py-0.5 font-mono text-[15px] font-bold leading-none text-violet-800">
                  {screens.length}
                </span>
                {screens.filter((s) => s.role === 'sub').length < 3 && (
                  <button
                    type="button"
                    onClick={handleAddSubScreen}
                    title="新建副屏（最多 3 个）"
                    aria-label="新建副屏"
                    className="mt-0.5 inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-violet-200 bg-white text-[13px] font-medium whitespace-nowrap text-[#3F2E72] transition hover:bg-[#3F2E72] hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    副屏
                  </button>
                )}
              </div>

              {/* Horizontally Scrollable Screen Thumbnails */}
              <div className="flex min-w-0 flex-1 flex-nowrap items-start gap-3 overflow-x-auto pb-1">
                {screens.map((sc, idx) => {
                  const selected = sc.id === activeScreen?.id;
                  return (
                    <div
                      key={sc.id}
                      onClick={() => {
                        setActiveScreenId(sc.id);
                        setSelectedSubStageUid(null);
                        setSelectedWidgetId(null);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveScreenId(sc.id);
                          setSelectedSubStageUid(null);
                          setSelectedWidgetId(null);
                        }
                      }}
                      className="group flex w-[176px] shrink-0 cursor-pointer flex-col gap-1"
                    >
                      <div
                        className={`relative overflow-hidden rounded-lg border-2 bg-slate-900 shadow-xs transition ${
                          selected
                            ? 'border-[#3F2E72] ring-2 ring-violet-300/60'
                            : 'border-violet-200/80 hover:border-violet-400'
                        }`}
                      >
                        <SlideThumbnail
                          config={{
                            ...sc.config,
                            frameStyle: sc.config.frameStyle ?? globalStyle.frameStyle,
                            cardStyle: sc.config.cardStyle ?? globalStyle.cardStyle,
                            customBgColor: sc.config.customBgColor ?? globalStyle.customBgColor,
                            customBgImage: sc.config.customBgImage ?? globalStyle.customBgImage,
                            bgBrightness: sc.config.bgBrightness ?? globalStyle.bgBrightness ?? 100,
                            bgShadowMode: sc.config.bgShadowMode ?? globalStyle.bgShadowMode,
                            bgShadowOpacity: sc.config.bgShadowOpacity ?? globalStyle.bgShadowOpacity,
                          }}
                          stage={sc.role === 'main' ? previewSeqStage : null}
                        />

                        <span
                          className={`absolute top-1 left-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded px-1 font-mono text-[15px] font-bold leading-none shadow-xs ${
                            selected ? 'bg-[#3F2E72] text-white' : 'bg-black/60 text-white'
                          }`}
                        >
                          {idx + 1}
                        </span>

                        {sc.role === 'sub' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSubScreen(sc.id);
                            }}
                            title="删除副屏"
                            aria-label={`删除 ${sc.name}`}
                            className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-black/60 text-white opacity-0 transition group-hover:opacity-100 hover:bg-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-nowrap items-center justify-between gap-1 whitespace-nowrap px-0.5">
                        <span
                          className={`truncate text-[13px] font-semibold ${
                            selected ? 'text-[#2B1F52]' : 'text-slate-700'
                          }`}
                        >
                          {sc.name}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[13px] font-medium leading-none ${
                            sc.role === 'main'
                              ? 'bg-violet-100 text-violet-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {sc.role === 'main' ? '主屏' : '副屏'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT: 3-Tab Inspector (视觉 | 元素 | 弹幕) — Adapts to current interface type */}
        <aside className="flex min-h-0 w-full shrink-0 flex-col overflow-hidden border-t border-violet-200/90 bg-[#F7F5FE] lg:w-[340px] lg:border-t-0 lg:border-l">
          {/* 3 Equal-Width Side-by-Side Sub-Tabs */}
          <div className="grid shrink-0 grid-cols-3 gap-1.5 border-b border-violet-200/80 bg-white/90 p-3">
            {(
              [
                { id: 'visual', label: '视觉', icon: Sparkles },
                { id: 'elements', label: '元素', icon: SlidersHorizontal },
                { id: 'danmaku', label: '弹幕', icon: MessageSquareText },
              ] as Array<{
                id: RightInspectorTab;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
              }>
            ).map((tab) => {
              const Icon = tab.icon;
              const active = rightTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRightTab(tab.id)}
                  className={`inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1 rounded-lg border text-[13px] font-semibold whitespace-nowrap transition ${
                    active
                      ? 'border-[#3F2E72] bg-[#3F2E72] text-white shadow-2xs'
                      : 'border-violet-200/80 bg-[#FAF9FE] text-slate-700 hover:border-violet-400 hover:text-[#2B1F52]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {/* ==================== TAB 1: 元素 ==================== */}
            {rightTab === 'elements' && activeScreen && activeCanvasConfig && (() => {
              const activeWidgets = activeCanvasConfig.widgets.filter((w) => !w.removed);
              const removedWidgets = activeCanvasConfig.widgets.filter((w) => w.removed);
              const selectedWidget = activeWidgets.find((w) => w.id === selectedWidgetId) ?? null;

              return (
                <>
                  {/* Full text editor for ANY selected plugin/widget */}
                  {selectedWidget && (() => {
                    const labels: Record<WidgetType, { primary: string; primaryPh: string; sub?: string; subPh?: string }> = {
                      logo: { primary: '品牌文字', primaryPh: '例如：星燃现场 SparkLive' },
                      title: { primary: '主标题', primaryPh: '输入活动主标题', sub: '副标题', subPh: '输入副标题' },
                      countdown: { primary: '倒计时时间', primaryPh: '例如：03:00', sub: '倒计时说明', subPh: '例如：本轮倒计时' },
                      stage: { primary: '活动区标题', primaryPh: '留空自动跟随当前环节名', sub: '底部提示语', subPh: '留空自动生成玩法说明' },
                      winners: { primary: '榜单标题', primaryPh: '例如：实时荣耀榜' },
                      qrcode: { primary: '扫码主提示', primaryPh: '例如：微信扫码参与', sub: '扫码副提示', subPh: '例如：同步大屏互动' },
                      danmaku: { primary: '弹幕文案（用 | 分隔多条）', primaryPh: '祝福1|祝福2|祝福3' },
                      notice: { primary: '公告内容', primaryPh: '输入公告文本' },
                      text: { primary: '主文本', primaryPh: '输入显示文字', sub: '补充说明（选填）', subPh: '输入副文本' },
                      image: { primary: '图片名称', primaryPh: '输入图片名称', sub: '图片下方说明（选填）', subPh: '留空不显示底部文字条' },
                    };
                    const meta = labels[selectedWidget.type];

                    return (
                      <div className="space-y-2.5 rounded-2xl border border-orange-200 bg-orange-50/60 p-3.5">
                        <div className="flex items-center justify-between text-[13px] font-bold text-orange-950">
                          <span className="truncate">编辑插件：{selectedWidget.label}</span>
                          {selectedWidget.type === 'stage' && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-white/80 px-1.5 py-0.5 text-[13px] font-medium text-amber-800">
                              <Lock className="h-3 w-3" />
                              不可删除
                            </span>
                          )}
                        </div>

                        <div>
                          <label className="mb-1 block text-[13px] font-medium text-orange-900/80">
                            {meta.primary}
                          </label>
                          <input
                            type="text"
                            value={
                              selectedWidget.type === 'image'
                                ? selectedWidget.label
                                : selectedWidget.text ?? ''
                            }
                            onChange={(e) =>
                              handleUpdateWidget(
                                selectedWidget.id,
                                selectedWidget.type === 'image'
                                  ? { label: e.target.value }
                                  : { text: e.target.value }
                              )
                            }
                            placeholder={meta.primaryPh}
                            className="h-8 w-full rounded-lg border border-orange-200 bg-white px-2.5 text-[13px] text-slate-900 outline-none focus:border-orange-500"
                          />
                        </div>

                        {meta.sub && (
                          <div>
                            <label className="mb-1 block text-[13px] font-medium text-orange-900/80">
                              {meta.sub}
                            </label>
                            <input
                              type="text"
                              value={selectedWidget.subtext ?? ''}
                              onChange={(e) =>
                                handleUpdateWidget(selectedWidget.id, { subtext: e.target.value })
                              }
                              placeholder={meta.subPh}
                              className="h-8 w-full rounded-lg border border-orange-200 bg-white px-2.5 text-[13px] text-slate-900 outline-none focus:border-orange-500"
                            />
                          </div>
                        )}

                        {(selectedWidget.type === 'title' || selectedWidget.type === 'text') && (
                          <div>
                            <div className="mb-1 text-[13px] font-medium text-orange-900/80">字号</div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { id: 'sm', label: '偏小' },
                                  { id: 'md', label: '标准' },
                                  { id: 'lg', label: '大号' },
                                ] as const
                              ).map((sz) => (
                                <button
                                  key={sz.id}
                                  type="button"
                                  onClick={() =>
                                    handleUpdateWidget(selectedWidget.id, { fontSize: sz.id })
                                  }
                                  className={`h-8 cursor-pointer rounded-lg border text-[13px] transition ${
                                    (selectedWidget.fontSize ?? (selectedWidget.type === 'title' ? 'lg' : 'md')) === sz.id
                                      ? 'border-orange-500 bg-orange-500 font-semibold text-white'
                                      : 'border-orange-200 bg-white text-slate-700 hover:border-orange-400'
                                  }`}
                                >
                                  {sz.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {selectedWidget.type === 'image' && (
                          <button
                            type="button"
                            onClick={() => {
                              pendingImageInsertPos.current = null;
                              const input = document.createElement('input');
                              input.type = 'file';
                              input.accept = 'image/*';
                              input.onchange = () => {
                                const file = input.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === 'string') {
                                    handleUpdateWidget(selectedWidget.id, { imageUrl: reader.result });
                                  }
                                };
                                reader.readAsDataURL(file);
                              };
                              input.click();
                            }}
                            className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-orange-300 bg-white text-[13px] font-medium text-orange-900 hover:bg-orange-100"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            更换图片文件
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {/* 1. Active Widgets on Current Screen */}
                  <div className="rounded-2xl border border-violet-200/80 bg-white p-4">
                    <div className="mb-3 flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                      <span className="text-[13px] font-bold text-[#2B1F52]">当前界面元素</span>
                      <span className="font-mono text-[13px] text-slate-500">
                        <strong className="text-[15px] font-bold text-[#2B1F52]">
                          {activeWidgets.filter((w) => w.visible).length}
                        </strong>{' '}
                        / {activeWidgets.length} 显示
                      </span>
                    </div>

                    <div
                      className={`space-y-2 ${
                        activeWidgets.length > 7 ? 'h-[360px] overflow-y-auto pr-1' : ''
                      }`}
                    >
                      {activeWidgets.map((w) => {
                        const meta = WIDGET_META[w.type];
                        const Icon = meta?.icon ?? Layers;
                        const isCoreStage = !activeCustomStage && w.type === 'stage';
                        const isSelected = selectedWidgetId === w.id;

                        return (
                          <div
                            key={w.id}
                            onClick={() => setSelectedWidgetId(w.id)}
                            className={`flex cursor-pointer flex-nowrap items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                              isSelected
                                ? 'border-orange-400 bg-orange-50/50'
                                : w.visible
                                  ? 'border-violet-200 bg-[#FAF9FE]'
                                  : 'border-slate-200 bg-slate-50 opacity-60'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <Icon className="h-4 w-4 shrink-0 text-[#3F2E72]" />
                              <span className="truncate text-[13px] font-semibold text-slate-900">
                                {w.label || meta?.label}
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              {isCoreStage ? (
                                <span
                                  title="主要活动呈现区域不可删除"
                                  className="inline-flex h-7 items-center gap-1 rounded-md bg-amber-50 px-2 text-[13px] font-medium text-amber-800"
                                >
                                  <Lock className="h-3 w-3" />
                                  不可删
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleWidgetVisible(w.id);
                                    }}
                                    title={w.visible ? '隐藏元素' : '显示元素'}
                                    aria-label={w.visible ? '隐藏元素' : '显示元素'}
                                    className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition ${
                                      w.visible
                                        ? 'bg-violet-100 text-[#3F2E72] hover:bg-violet-200'
                                        : 'bg-slate-200 text-slate-500 hover:bg-slate-300'
                                    }`}
                                  >
                                    {w.visible ? (
                                      <Eye className="h-3.5 w-3.5" />
                                    ) : (
                                      <EyeOff className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveWidget(w.id);
                                    }}
                                    title="删除元素（可在下方恢复）"
                                    aria-label={`移除 ${w.label}`}
                                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Recoverable Removed Elements */}
                  {removedWidgets.length > 0 && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                      <div className="mb-2.5 flex items-center justify-between text-[13px] font-bold text-amber-950">
                        <span>已移除元素（可找回）</span>
                        <span className="font-mono text-[15px] font-bold text-amber-800">
                          {removedWidgets.length}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {removedWidgets.map((w) => {
                          const meta = WIDGET_META[w.type];
                          const Icon = meta?.icon ?? Layers;
                          return (
                            <div
                              key={w.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <Icon className="h-4 w-4 shrink-0 text-amber-700" />
                                <span className="truncate text-[13px] font-medium text-slate-800">
                                  {w.label}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRestoreWidget(w.id)}
                                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md bg-amber-500 px-2.5 text-[13px] font-semibold text-white hover:bg-amber-600"
                              >
                                <RotateCcw className="h-3 w-3" />
                                恢复
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 3. Tool Elements Library (Add New Text / Image / Tools) */}
                  <div className="rounded-2xl border border-violet-200/80 bg-white p-4">
                    <div className="mb-2.5 text-[13px] font-bold text-[#2B1F52]">添加工具元素</div>
                    <div className="grid grid-cols-2 gap-2">
                      {ALL_WIDGET_TYPES.map((type) => {
                        const meta = WIDGET_META[type];
                        const Icon = meta.icon;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => {
                              if (type === 'image') {
                                pendingImageInsertPos.current = null;
                                imageInputRef.current?.click();
                              } else {
                                handleAddWidget(type);
                              }
                            }}
                            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-violet-200 bg-[#FAF9FE] px-2.5 text-[13px] font-medium whitespace-nowrap text-slate-800 transition hover:border-[#3F2E72] hover:bg-violet-50"
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0 text-[#3F2E72]" />
                            <span className="truncate">{meta.label}</span>
                            <Plus className="ml-auto h-3.5 w-3.5 shrink-0 text-violet-500" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {/* 4. Card Texture & Brand Identity (Moved into 元素 tab) */}
                  {(() => {
                    const elemKind: 'custom' | 'main' | 'sub' = activeCustomStage
                      ? 'custom'
                      : activeScreen.role === 'main'
                        ? 'main'
                        : 'sub';
                    const elemCardStyle = activeCustomStage
                      ? (activeCanvasConfig.cardStyle ?? globalStyle.cardStyle)
                      : globalStyle.cardStyle;
                    const logoWidget = activeCanvasConfig.widgets.find((w) => w.type === 'logo');
                    const showLogo =
                      elemKind === 'custom'
                        ? Boolean(logoWidget?.visible && !logoWidget?.removed)
                        : globalStyle.showBrandLogo;

                    return (
                      <div className="space-y-3.5 rounded-2xl border border-violet-200/80 bg-white p-4 text-[13px]">
                        <div className="font-bold text-[#2B1F52]">品牌元素与容器质感</div>

                        <div>
                          <div className="text-[13px] font-medium text-slate-600">信息卡片风格</div>
                          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                            {(
                              [
                                { id: 'glass', label: '磨砂玻璃' },
                                { id: 'bordered', label: '细腻描边' },
                                { id: 'minimal', label: '无框极简' },
                              ] as Array<{ id: CardSurfaceStyle; label: string }>
                            ).map((cs) => (
                              <button
                                key={cs.id}
                                type="button"
                                onClick={() => applyGlobalStylePatch({ cardStyle: cs.id })}
                                className={`h-8 cursor-pointer rounded-lg border text-[13px] transition ${
                                  elemCardStyle === cs.id
                                    ? 'border-[#3F2E72] bg-[#3F2E72] font-medium text-white'
                                    : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                                }`}
                              >
                                {cs.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-700">
                            {elemKind === 'custom' ? '本页显示品牌 Logo' : '全屏统一显示品牌 Logo'}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={showLogo}
                            onClick={() =>
                              applyGlobalStylePatch({ showBrandLogo: !showLogo })
                            }
                            className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                              showLogo ? 'bg-[#4B3688]' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                                showLogo ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        {elemKind !== 'custom' && (
                          <div>
                            <label className="block text-[13px] font-medium text-slate-600">
                              统一品牌署名
                            </label>
                            <input
                              type="text"
                              value={globalStyle.brandName}
                              onChange={(e) => applyGlobalStylePatch({ brandName: e.target.value })}
                              className="mt-1 h-9 w-full rounded-lg border border-violet-200 px-3 text-[13px] text-slate-900 outline-none focus:border-violet-500"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </>
              );
            })()}
            {/* ==================== TAB 2: 视觉（合并页面设置 + 视觉样式，随界面种类自适应） ==================== */}
            {rightTab === 'visual' && activeScreen && activeCanvasConfig && (() => {
              const kind: 'custom' | 'main' | 'sub' = activeCustomStage
                ? 'custom'
                : activeScreen.role === 'main'
                  ? 'main'
                  : 'sub';
              const effectiveThemeId = activeCustomStage
                ? activeCanvasConfig.themeId
                : globalStyle.themeId;
              const effectiveBgColor = activeCustomStage
                ? activeCanvasConfig.customBgColor
                : globalStyle.customBgColor;
              const effectiveBgImage = activeCustomStage
                ? activeCanvasConfig.customBgImage
                : globalStyle.customBgImage;
              const effectiveBgBrightness = activeCustomStage
                ? (activeCanvasConfig.bgBrightness ?? 100)
                : (globalStyle.bgBrightness ?? 100);
              const effectiveShadowMode: BgShadowMode = activeCustomStage
                ? (activeCanvasConfig.bgShadowMode ?? (effectiveBgImage ? 'full' : 'none'))
                : (globalStyle.bgShadowMode ?? (effectiveBgImage ? 'full' : 'none'));
              const effectiveShadowOpacity = activeCustomStage
                ? (activeCanvasConfig.bgShadowOpacity ?? 45)
                : (globalStyle.bgShadowOpacity ?? 45);
              const currentAspect: AspectMode =
                activeCustomStage
                  ? activeCanvasConfig.aspect
                  : activeScreen.aspect === '32:9'
                    ? '32:9'
                    : '16:9';
              const mountedContinuous =
                kind === 'sub'
                  ? continuousStages.filter((st) => st.assignedScreenIds.includes(activeScreen.id))
                  : [];

              const handleUpdateAspect = (nextAspect: AspectMode) => {
                if (activeCustomStage) {
                  commitCustomPageConfig({ ...activeCanvasConfig, aspect: nextAspect });
                  return;
                }
                const nextScreenAspect: ScreenAspect = nextAspect === '32:9' ? '32:9' : '16:9';
                commitScreens(
                  screens.map((sc) =>
                    sc.id === activeScreen.id
                      ? {
                          ...sc,
                          aspect: nextScreenAspect,
                          config: { ...sc.config, aspect: nextAspect },
                        }
                      : sc
                  )
                );
              };

              const handleUpdatePageName = (nextName: string) => {
                if (activeCustomStage && onReorderStages) {
                  onReorderStages(
                    stages.map((st) =>
                      st.uid === activeCustomStage.uid ? { ...st, name: nextName } : st
                    )
                  );
                  return;
                }
                onUpdateScreens(
                  screens.map((sc) =>
                    sc.id === activeScreen.id ? { ...sc, name: nextName } : sc
                  )
                );
              };

              return (
                <>
                  {/* 1. Page Settings (Merged into 视觉, adapts to 主屏 / 副屏 / 自定义界面) */}
                  <div className="space-y-3 rounded-2xl border border-violet-200/80 bg-white p-4">
                    <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                      <span className="text-[13px] font-bold text-[#2B1F52]">页面设置</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[13px] font-semibold leading-none text-white ${
                          kind === 'custom'
                            ? 'bg-sky-600'
                            : kind === 'main'
                              ? 'bg-[#3F2E72]'
                              : 'bg-emerald-600'
                        }`}
                      >
                        {kind === 'custom' ? '自定义界面' : kind === 'main' ? '主屏' : '副屏'}
                      </span>
                    </div>

                    {kind !== 'main' && (
                      <div>
                        <label className="block text-[13px] font-medium text-slate-600">
                          {kind === 'custom' ? '界面名称' : '副屏名称'}
                        </label>
                        <input
                          type="text"
                          value={activeCustomStage ? activeCustomStage.name : activeScreen.name}
                          onChange={(e) => handleUpdatePageName(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-violet-200 px-3 text-[13px] text-slate-900 outline-none focus:border-violet-500"
                        />
                      </div>
                    )}

                    <div>
                      <div className="mb-1.5 text-[13px] font-medium text-slate-600">画面比例</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: '16:9', label: '16:9 标准宽屏' },
                            { id: '32:9', label: '32:9 超宽拼接' },
                          ] as Array<{ id: AspectMode; label: string }>
                        ).map((ap) => (
                          <button
                            key={ap.id}
                            type="button"
                            onClick={() => handleUpdateAspect(ap.id)}
                            className={`h-8 cursor-pointer rounded-lg border text-[13px] whitespace-nowrap transition ${
                              currentAspect === ap.id
                                ? 'border-[#3F2E72] bg-[#3F2E72] font-semibold text-white'
                                : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                            }`}
                          >
                            {ap.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {kind === 'main' && (
                      <div>
                        <label className="block text-[13px] font-medium text-slate-600">
                          主屏统一副标题
                        </label>
                        <input
                          type="text"
                          value={globalStyle.headerSubtitle}
                          onChange={(e) =>
                            applyGlobalStylePatch({ headerSubtitle: e.target.value })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-violet-200 px-3 text-[13px] text-slate-900 outline-none focus:border-violet-500"
                        />
                      </div>
                    )}

                    {kind === 'sub' && (
                      <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                        <div className="text-[13px] font-medium text-slate-600">挂载持续活动</div>
                        {mountedContinuous.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {mountedContinuous.map((c) => (
                              <span
                                key={c.uid}
                                className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[13px] font-medium text-emerald-800"
                              >
                                {c.name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[13px] text-slate-400">
                            暂无挂载，可前往「活动编排」拖入持续活动
                          </div>
                        )}
                      </div>
                    )}

                    {kind === 'custom' && (
                      <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-[13px] text-sky-900">
                        当前修改仅作用于此独立自定义界面，不影响其他环节。
                      </div>
                    )}
                  </div>

                  {/* 2. Layout Visual Presets (简洁 / 中等 / 全部 / 自定义) */}
                  {(() => {
                    type LayoutPresetId = 'simple' | 'medium' | 'all' | 'custom';
                    const PRESET_DEFS: Array<{
                      id: LayoutPresetId;
                      label: string;
                      desc: string;
                    }> = [
                      { id: 'simple', label: '简洁', desc: '仅显示活动主标题和玩法主舞台' },
                      { id: 'medium', label: '中等', desc: '显示活动主标题、玩法主舞台与微信扫码' },
                      { id: 'all', label: '全部', desc: '显示全部标准元素与互动组件' },
                      { id: 'custom', label: '自定义', desc: '仅保留玩法主舞台，方便自由搭建' },
                    ];

                    const visibleTypes = new Set(
                      activeCanvasConfig.widgets
                        .filter((w) => w.visible && !w.removed)
                        .map((w) => w.type)
                    );
                    const detectedPreset: LayoutPresetId | null =
                      visibleTypes.size === 1 && visibleTypes.has('stage')
                        ? 'custom'
                        : visibleTypes.size === 2 &&
                            visibleTypes.has('title') &&
                            visibleTypes.has('stage')
                          ? 'simple'
                          : visibleTypes.size === 3 &&
                              visibleTypes.has('title') &&
                              visibleTypes.has('stage') &&
                              visibleTypes.has('qrcode')
                            ? 'medium'
                            : visibleTypes.size >= 6
                              ? 'all'
                              : null;

                    const ensureWidget = (
                      list: ScreenWidget[],
                      type: WidgetType,
                      rect: Partial<ScreenWidget>
                    ): ScreenWidget[] => {
                      const exists = list.some((w) => w.type === type);
                      if (exists) {
                        return list.map((w) =>
                          w.type === type
                            ? { ...w, ...rect, visible: true, removed: false }
                            : w
                        );
                      }
                      const meta = WIDGET_META[type];
                      return [
                        ...list,
                        {
                          id: `w-${type}-${Date.now().toString(36)}`,
                          type,
                          label: meta.label,
                          x: rect.x ?? meta.defaultRect.x ?? 10,
                          y: rect.y ?? meta.defaultRect.y ?? 10,
                          w: rect.w ?? meta.defaultRect.w ?? 24,
                          h: rect.h ?? meta.defaultRect.h ?? 14,
                          zIndex: rect.zIndex ?? meta.defaultRect.zIndex ?? 10,
                          visible: true,
                          removed: false,
                          locked: false,
                          opacity: 100,
                          text:
                            type === 'logo'
                              ? globalStyle.brandName
                              : type === 'title'
                                ? eventTitle
                                : meta.defaultRect.text,
                          subtext:
                            type === 'title' ? globalStyle.headerSubtitle : meta.defaultRect.subtext,
                          showGlassBg: globalStyle.cardStyle !== 'minimal',
                        },
                      ];
                    };

                    const applyLayoutPreset = (presetId: LayoutPresetId) => {
                      let nextWidgets: ScreenWidget[];
                      if (presetId === 'all') {
                        const templateConfig =
                          kind === 'sub'
                            ? createSubScreenConfig(
                                eventTitle,
                                activeScreen.name.includes('荣耀') ? 'winners' : 'danmaku',
                                activeCanvasConfig.themeId
                              )
                            : createDefaultScreenConfig(
                                eventTitle,
                                activeCanvasConfig.aspect === '32:9' ? '32:9' : '16:9',
                                activeCanvasConfig.themeId
                              );
                        nextWidgets = templateConfig.widgets.map((w) => ({
                          ...w,
                          visible: true,
                          removed: false,
                          showGlassBg:
                            w.type === 'image' ? false : (activeCanvasConfig.cardStyle ?? globalStyle.cardStyle) !== 'minimal',
                        }));
                      } else {
                        // Start with all existing widgets hidden
                        nextWidgets = activeCanvasConfig.widgets.map((w) => ({
                          ...w,
                          visible: false,
                        }));

                        if (presetId === 'simple') {
                          nextWidgets = ensureWidget(nextWidgets, 'title', {
                            x: 10,
                            y: 5,
                            w: 80,
                            h: 15,
                          });
                          nextWidgets = ensureWidget(nextWidgets, 'stage', {
                            x: 6,
                            y: 23,
                            w: 88,
                            h: 71,
                          });
                        } else if (presetId === 'medium') {
                          nextWidgets = ensureWidget(nextWidgets, 'title', {
                            x: 10,
                            y: 5,
                            w: 80,
                            h: 15,
                          });
                          nextWidgets = ensureWidget(nextWidgets, 'stage', {
                            x: 5,
                            y: 23,
                            w: 65,
                            h: 71,
                          });
                          nextWidgets = ensureWidget(nextWidgets, 'qrcode', {
                            x: 73,
                            y: 34,
                            w: 22,
                            h: 46,
                          });
                        } else {
                          // custom: ONLY 玩法主舞台
                          nextWidgets = ensureWidget(nextWidgets, 'stage', {
                            x: 5,
                            y: 6,
                            w: 90,
                            h: 88,
                          });
                        }
                      }

                      const nextConfig: ScreenConfig = {
                        ...activeCanvasConfig,
                        widgets: nextWidgets,
                      };
                      setSelectedWidgetId(null);
                      if (activeCustomStage) {
                        commitCustomPageConfig(nextConfig);
                      } else {
                        commitScreens(
                          screens.map((sc) =>
                            sc.id === activeScreen.id ? { ...sc, config: nextConfig } : sc
                          )
                        );
                      }
                    };

                    const activePresetMeta = PRESET_DEFS.find((p) => p.id === detectedPreset);

                    return (
                      <div className="space-y-2.5 rounded-2xl border border-violet-200/80 bg-white p-4">
                        <div className="flex items-center justify-between whitespace-nowrap">
                          <span className="text-[13px] font-bold text-[#2B1F52]">视觉预设</span>
                          {activePresetMeta && (
                            <span className="rounded bg-violet-100 px-2 py-0.5 text-[13px] font-medium leading-none text-violet-800">
                              {activePresetMeta.label}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {PRESET_DEFS.map((p) => {
                            const active = detectedPreset === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => applyLayoutPreset(p.id)}
                                className={`h-8 cursor-pointer rounded-lg border text-[13px] font-medium whitespace-nowrap transition ${
                                  active
                                    ? 'border-[#3F2E72] bg-[#3F2E72] font-semibold text-white'
                                    : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                                }`}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                        <div className="text-[13px] text-slate-500">
                          {activePresetMeta
                            ? activePresetMeta.desc
                            : '点击上方预设可一键切换大屏元素布局'}
                        </div>
                      </div>
                    );
                  })()}

                  {/* 3. Theme & Background Colors + Custom Background Color / Image */}
                  <div className="space-y-3.5 rounded-2xl border border-violet-200/80 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#2B1F52]">
                        <Sparkles className="h-4 w-4 text-amber-500" />
                        主体和背景配色
                      </div>
                      {(effectiveBgColor || effectiveBgImage || effectiveBgBrightness !== 100) && (
                        <button
                          type="button"
                          onClick={() =>
                            applyGlobalStylePatch({
                              customBgColor: undefined,
                              customBgImage: undefined,
                              bgBrightness: 100,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-violet-700 hover:text-violet-950"
                        >
                          <RotateCcw className="h-3 w-3" />
                          恢复默认
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {STYLE_PRESETS.map((preset) => {
                        const active =
                          !effectiveBgColor &&
                          !effectiveBgImage &&
                          effectiveThemeId === preset.patch.themeId;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              applyGlobalStylePatch({
                                ...preset.patch,
                                customBgColor: undefined,
                                customBgImage: undefined,
                              })
                            }
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                              active
                                ? 'border-[#3F2E72] bg-violet-50 ring-1 ring-[#3F2E72]/25'
                                : 'border-violet-200/80 bg-white hover:border-violet-400'
                            }`}
                          >
                            <span
                              className={`h-6 w-6 shrink-0 rounded-md bg-gradient-to-br shadow-xs ${preset.swatch}`}
                            />
                            <span className="truncate text-[13px] font-semibold text-slate-800">
                              {preset.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Background Color & Background Image Upload */}
                    <div className="space-y-2.5 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between text-[13px] font-medium text-slate-700">
                        <span>自定义背景色</span>
                        <span className="font-mono text-[13px] text-slate-500">
                          {effectiveBgColor || '跟随预设'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <label
                          title="点击选择自定义背景色"
                          className="relative flex h-8 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-violet-200 shadow-2xs"
                          style={{ backgroundColor: effectiveBgColor || '#221445' }}
                        >
                          <input
                            type="color"
                            value={effectiveBgColor || '#221445'}
                            onChange={(e) =>
                              applyGlobalStylePatch({
                                customBgColor: e.target.value,
                                customBgImage: undefined,
                              })
                            }
                            className="absolute inset-0 cursor-pointer opacity-0"
                          />
                        </label>

                        <div className="flex flex-1 items-center gap-1.5">
                          {QUICK_BG_COLORS.map((c) => {
                            const selected =
                              effectiveBgColor?.toLowerCase() === c.value.toLowerCase();
                            return (
                              <button
                                key={c.value}
                                type="button"
                                title={c.label}
                                onClick={() =>
                                  applyGlobalStylePatch({
                                    customBgColor: c.value,
                                    customBgImage: undefined,
                                  })
                                }
                                style={{ backgroundColor: c.value }}
                                className={`h-7 flex-1 cursor-pointer rounded-md border transition ${
                                  selected
                                    ? 'scale-105 border-amber-400 ring-2 ring-amber-300/60'
                                    : 'border-slate-300/60 hover:scale-105'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => bgImageInputRef.current?.click()}
                        className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-violet-300 bg-[#FAF9FE] text-[13px] font-medium text-violet-900 transition hover:bg-violet-50"
                      >
                        <Upload className="h-3.5 w-3.5 text-[#3F2E72]" />
                        {effectiveBgImage ? '更换背景图片' : '上传背景图片'}
                      </button>

                      {/* Background Brightness Slider */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-slate-700">背景亮度</span>
                          <span className="font-mono text-[15px] font-bold text-[#2B1F52]">
                            {effectiveBgBrightness}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={30}
                          max={150}
                          step={5}
                          value={effectiveBgBrightness}
                          onChange={(e) =>
                            applyGlobalStylePatch({ bgBrightness: Number(e.target.value) })
                          }
                          aria-label="背景亮度"
                          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-violet-200 accent-[#3F2E72]"
                        />
                        <div className="flex items-center justify-between text-[13px] text-slate-400">
                          <span>更暗</span>
                          <span>标准 100%</span>
                          <span>更亮</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Positional Background Shadow Controls (replaces 统一舞台框架感) */}
                  <div className="space-y-3 rounded-2xl border border-violet-200/80 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#2B1F52]">
                        <Layers className="h-4 w-4 text-violet-600" />
                        背景阴影
                      </div>
                      <span className="font-mono text-[13px] text-slate-500">
                        {BG_SHADOW_PRESETS.find((p) => p.id === effectiveShadowMode)?.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {BG_SHADOW_PRESETS.map((sh) => {
                        const active = effectiveShadowMode === sh.id;
                        return (
                          <button
                            key={sh.id}
                            type="button"
                            onClick={() =>
                              applyGlobalStylePatch({
                                bgShadowMode: sh.id,
                                bgShadowOpacity: sh.id === 'none' ? effectiveShadowOpacity : Math.max(25, effectiveShadowOpacity),
                              })
                            }
                            className={`h-8 cursor-pointer rounded-lg border text-[13px] whitespace-nowrap transition ${
                              active
                                ? 'border-[#3F2E72] bg-[#3F2E72] font-semibold text-white'
                                : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                            }`}
                          >
                            {sh.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className={effectiveShadowMode === 'none' ? 'opacity-45' : ''}>
                      <div className="mb-1 flex items-center justify-between text-[13px]">
                        <span className="font-medium text-slate-600">阴影浓度</span>
                        <span className="font-mono text-[15px] font-bold text-[#2B1F52]">
                          {effectiveShadowOpacity}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={90}
                        step={5}
                        disabled={effectiveShadowMode === 'none'}
                        value={effectiveShadowOpacity}
                        onChange={(e) =>
                          applyGlobalStylePatch({ bgShadowOpacity: Number(e.target.value) })
                        }
                        aria-label="阴影浓度"
                        className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-violet-200 accent-[#3F2E72] disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>
                </>
              );
            })()}

            {/* ==================== TAB 3: 弹幕（独立标签，随界面种类自适应） ==================== */}
            {rightTab === 'danmaku' && activeScreen && activeCanvasConfig && (() => {
              const kind: 'custom' | 'main' | 'sub' = activeCustomStage
                ? 'custom'
                : activeScreen.role === 'main'
                  ? 'main'
                  : 'sub';
              const dmEnabled =
                kind === 'main'
                  ? (activeCanvasConfig.danmakuEnabled ??
                    globalStyle.danmakuEnabled ??
                    globalStyle.danmakuMode !== 'off')
                  : (activeCanvasConfig.danmakuEnabled ?? false);
              const dmSpeed: DanmakuSpeed =
                activeCanvasConfig.danmakuSpeed ?? globalStyle.danmakuSpeed ?? 'normal';
              const dmPosition: DanmakuPosition =
                activeCanvasConfig.danmakuPosition ??
                globalStyle.danmakuPosition ??
                (globalStyle.danmakuMode === 'fullscreen' ? 'fullscreen' : 'bottom');
              const danmakuWidget = activeCanvasConfig.widgets.find(
                (w) => w.type === 'danmaku' && !w.removed
              );

              const updateDanmakuPatch = (patch: {
                danmakuEnabled?: boolean;
                danmakuSpeed?: DanmakuSpeed;
                danmakuPosition?: DanmakuPosition;
                danmakuMode?: DanmakuMode;
              }) => {
                if (kind === 'main') {
                  applyGlobalStylePatch(patch);
                  return;
                }
                if (kind === 'custom') {
                  commitCustomPageConfig({ ...activeCanvasConfig, ...patch });
                  return;
                }
                // Sub-screen independent danmaku settings
                commitScreens(
                  screens.map((sc) =>
                    sc.id === activeScreen.id
                      ? { ...sc, config: { ...sc.config, ...patch } }
                      : sc
                  )
                );
              };

              return (
                <>
                  <div className="space-y-4 rounded-2xl border border-violet-200/80 bg-white p-4">
                    <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#2B1F52]">
                        <MessageSquareText className="h-4 w-4 text-[#3F2E72]" />
                        {kind === 'main'
                          ? '主屏弹幕设置'
                          : kind === 'sub'
                            ? '副屏弹幕设置'
                            : '本页独立弹幕'}
                      </div>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[13px] font-medium leading-none ${
                          dmEnabled
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {dmEnabled ? '已开启' : '已关闭'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-[13px] font-semibold text-slate-800">
                        {kind === 'main'
                          ? '在主屏生成滚动弹幕'
                          : kind === 'sub'
                            ? '在当前副屏生成弹幕'
                            : '在此自定义界面开启弹幕'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={dmEnabled}
                        onClick={() => {
                          const nextEnabled = !dmEnabled;
                          updateDanmakuPatch({
                            danmakuEnabled: nextEnabled,
                            danmakuMode: !nextEnabled
                              ? 'off'
                              : dmPosition === 'fullscreen'
                                ? 'fullscreen'
                                : 'bottom',
                          });
                        }}
                        className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                          dmEnabled ? 'bg-[#4B3688]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                            dmEnabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <div className={dmEnabled ? '' : 'opacity-45'}>
                      <div className="mb-1.5 text-[13px] font-medium text-slate-600">
                        弹幕滚动速度
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'slow', label: '慢速' },
                            { id: 'normal', label: '标准' },
                            { id: 'fast', label: '快速' },
                          ] as Array<{ id: DanmakuSpeed; label: string }>
                        ).map((sp) => (
                          <button
                            key={sp.id}
                            type="button"
                            disabled={!dmEnabled}
                            onClick={() => updateDanmakuPatch({ danmakuSpeed: sp.id })}
                            className={`h-8 cursor-pointer rounded-lg border text-[13px] transition disabled:cursor-not-allowed ${
                              dmSpeed === sp.id
                                ? 'border-[#3F2E72] bg-[#3F2E72] font-semibold text-white'
                                : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                            }`}
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className={dmEnabled ? '' : 'opacity-45'}>
                      <div className="mb-1.5 text-[13px] font-medium text-slate-600">
                        弹幕显示位置
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            { id: 'top', label: '上方' },
                            { id: 'middle', label: '居中' },
                            { id: 'bottom', label: '下方' },
                            { id: 'fullscreen', label: '全屏' },
                          ] as Array<{ id: DanmakuPosition; label: string }>
                        ).map((pos) => (
                          <button
                            key={pos.id}
                            type="button"
                            disabled={!dmEnabled}
                            onClick={() => {
                              const nextMode: DanmakuMode =
                                pos.id === 'fullscreen' ? 'fullscreen' : 'bottom';
                              updateDanmakuPatch({
                                danmakuPosition: pos.id,
                                danmakuMode: dmEnabled ? nextMode : 'off',
                              });
                            }}
                            className={`h-8 cursor-pointer rounded-lg border text-[13px] whitespace-nowrap transition disabled:cursor-not-allowed ${
                              dmPosition === pos.id
                                ? 'border-[#3F2E72] bg-[#3F2E72] font-semibold text-white'
                                : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                            }`}
                          >
                            {pos.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Danmaku Content Preview / Strip Control */}
                  <div className="space-y-3 rounded-2xl border border-violet-200/80 bg-white p-4">
                    <div className="text-[13px] font-bold text-[#2B1F52]">弹幕条带内容</div>
                    {danmakuWidget ? (
                      <div className="space-y-2">
                        <label className="block text-[13px] font-medium text-slate-600">
                          预览弹幕文案（用 | 分隔）
                        </label>
                        <textarea
                          rows={3}
                          value={danmakuWidget.text ?? ''}
                          onChange={(e) =>
                            handleUpdateWidget(danmakuWidget.id, { text: e.target.value })
                          }
                          placeholder="祝福1|祝福2|祝福3"
                          className="w-full rounded-lg border border-violet-200 px-3 py-2 text-[13px] text-slate-900 outline-none focus:border-violet-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleToggleWidgetVisible(danmakuWidget.id)}
                          className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-violet-200 bg-[#FAF9FE] text-[13px] font-medium text-[#2B1F52] hover:bg-violet-50"
                        >
                          {danmakuWidget.visible ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              隐藏画布弹幕条带
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              显示画布弹幕条带
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5 text-[13px] text-slate-500">
                        <p>
                          {kind === 'custom'
                            ? '当前自定义界面未放置固定弹幕条带，开启上方开关即可直接叠加飘屏弹幕。'
                            : '当前画布暂无固定弹幕条带元素，可一键插入或仅使用上方飘屏弹幕。'}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleAddWidget('danmaku')}
                          className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-violet-300 bg-[#FAF9FE] text-[13px] font-medium text-violet-900 hover:bg-violet-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          添加弹幕条带元素
                        </button>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </aside>
      </div>

      {/* Hidden Image File Picker for Right-Click / Tool Library */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleImageFilePicked(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Hidden Background Image Picker for 视觉预设 */}
      <input
        ref={bgImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleBgImageUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Rule 9: Independent Portaled Right-Click Context Menu on Screen Canvas (auto-clamps height on expand) */}
      {ctxMenu && activeScreen && activeCanvasConfig && typeof document !== 'undefined' && (() => {
        const targetWidget = ctxMenu.widgetId
          ? activeCanvasConfig.widgets.find((w) => w.id === ctxMenu.widgetId) ?? null
          : null;

        return createPortal(
          <div
            ref={ctxMenuRef}
            data-canvas-ctx-menu="true"
            style={{ top: ctxMenuPos.top, left: ctxMenuPos.left }}
            className="fixed z-[9990] max-h-[calc(100vh-24px)] w-[208px] overflow-x-hidden overflow-y-auto rounded-xl border border-violet-200 bg-white py-1.5 text-[13px] whitespace-normal text-slate-800 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => {
                handleAddWidget('text', { xPct: ctxMenu.xPct, yPct: ctxMenu.yPct });
                setCtxMenu(null);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left font-medium hover:bg-violet-50 hover:text-[#2B1F52]"
            >
              <Type className="h-4 w-4 text-[#3F2E72]" />
              新增文本
            </button>

            <button
              type="button"
              onClick={() => {
                pendingImageInsertPos.current = { xPct: ctxMenu.xPct, yPct: ctxMenu.yPct };
                setCtxMenu(null);
                imageInputRef.current?.click();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left font-medium hover:bg-violet-50 hover:text-[#2B1F52]"
            >
              <ImageIcon className="h-4 w-4 text-[#3F2E72]" />
              插入图片
            </button>

            <button
              type="button"
              onClick={() => setCtxShowOthers((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left font-medium hover:bg-violet-50 hover:text-[#2B1F52]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Plus className="h-4 w-4 text-[#3F2E72]" />
                插入其他工具
              </span>
              <ChevronRight
                className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                  ctxShowOthers ? 'rotate-90' : ''
                }`}
              />
            </button>

            {ctxShowOthers && (
              <div className="border-y border-slate-100 bg-[#FAF9FE] py-1">
                {OTHER_TOOL_TYPES.map((type) => {
                  const meta = WIDGET_META[type];
                  const Icon = meta.icon;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        handleAddWidget(type, { xPct: ctxMenu.xPct, yPct: ctxMenu.yPct });
                        setCtxMenu(null);
                        setCtxShowOthers(false);
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-5 py-1.5 text-left text-slate-700 hover:bg-violet-100/70 hover:text-[#2B1F52]"
                    >
                      <Icon className="h-3.5 w-3.5 text-violet-600" />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {targetWidget && (
              <>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWidgetId(targetWidget.id);
                    setRightTab('elements');
                    setCtxMenu(null);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-violet-50 hover:text-[#2B1F52]"
                >
                  <Type className="h-4 w-4 text-[#3F2E72]" />
                  编辑「{targetWidget.label}」文字
                </button>
                {!activeCustomStage && targetWidget.type === 'stage' ? (
                  <div className="flex items-center gap-2 px-3.5 py-2 text-[13px] text-amber-800">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>主活动区域不可删除</span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleWidgetVisible(targetWidget.id);
                        setCtxMenu(null);
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-violet-50"
                    >
                      <EyeOff className="h-4 w-4 text-slate-500" />
                      隐藏「{targetWidget.label}」
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleRemoveWidget(targetWidget.id);
                        setCtxMenu(null);
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left font-medium text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      删除「{targetWidget.label}」
                    </button>
                  </>
                )}
              </>
            )}
          </div>,
          document.body
        );
      })()}

      {/* Rule 9: Independent Portaled Rename Popover for Custom Page */}
      {renamePopover &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9985]"
            onClick={() => setRenamePopover(null)}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmRenameStage();
              }}
              style={{ top: renamePopover.top, left: renamePopover.left }}
              className="fixed w-[248px] max-w-[calc(100vw-24px)] space-y-2.5 rounded-xl border border-violet-200 bg-white p-3.5 shadow-2xl"
            >
              <div className="text-[13px] font-bold text-[#2B1F52]">重命名界面</div>
              <input
                type="text"
                autoFocus
                value={renamePopover.name}
                onChange={(e) =>
                  setRenamePopover((prev) => (prev ? { ...prev, name: e.target.value } : null))
                }
                placeholder="输入界面名称"
                className="h-9 w-full rounded-lg border border-violet-200 px-3 text-[13px] text-slate-900 outline-none focus:border-sky-500"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenamePopover(null)}
                  className="h-8 w-[72px] cursor-pointer rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="h-8 w-[72px] cursor-pointer rounded-lg bg-sky-600 text-[13px] font-semibold text-white hover:bg-sky-700"
                >
                  保存
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Rule 10: Confirm Custom Page Deletion */}
      <ConfirmDeleteModal
        open={Boolean(pendingDeleteStageUid)}
        title="删除自定义界面"
        targetName={stages.find((s) => s.uid === pendingDeleteStageUid)?.name ?? ''}
        description="删除后该自定义页面的图文布局将被清空并从活动顺序中移除。"
        onCancel={() => setPendingDeleteStageUid(null)}
        onConfirm={confirmDeleteCustomPage}
      />

      {/* Rule 10: Confirm Sub-Screen Deletion */}
      <ConfirmDeleteModal
        open={Boolean(pendingDeleteScreenId)}
        title="删除副屏"
        targetName={screens.find((s) => s.id === pendingDeleteScreenId)?.name ?? ''}
        description="删除后该副屏的画布布局与元素配置将被清空。"
        onCancel={() => setPendingDeleteScreenId(null)}
        onConfirm={confirmDeleteSubScreen}
      />

      {/* Rule 10: Confirm Element Deletion */}
      <ConfirmDeleteModal
        open={Boolean(pendingDeleteWidgetId)}
        title="移除页面元素"
        targetName={
          activeCanvasConfig?.widgets.find((w) => w.id === pendingDeleteWidgetId)?.label ?? ''
        }
        description="移除后可在右侧「元素工具 → 已移除元素」中随时恢复添加。"
        onCancel={() => setPendingDeleteWidgetId(null)}
        onConfirm={confirmRemoveWidget}
      />

      {/* Fullscreen Live Design Simulation Overlay (测试效果) */}
      {testFullscreenOpen && activeScreen && activeCanvasConfig && (() => {
        const curIdx = sequentialStages.findIndex((s) => s.uid === previewSeqStage?.uid);
        const canStep = activeScreen.role === 'main' && sequentialStages.length > 1;
        return (
          <div className="fixed inset-0 z-[130] flex flex-col bg-[#0B0816] text-white">
            {/* Minimal Floating Top Control Bar */}
            <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-black/40 px-5 backdrop-blur-sm">
              <div className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                <span
                  className={`shrink-0 rounded px-2 py-0.5 text-[13px] font-semibold ${
                    activeCustomStage
                      ? 'bg-sky-600 text-white'
                      : activeScreen.role === 'main'
                        ? 'bg-[#5A429D] text-white'
                        : 'bg-emerald-600 text-white'
                  }`}
                >
                  {activeCustomStage ? '自定义界面' : activeScreen.role === 'main' ? '主屏模拟' : '副屏模拟'}
                </span>
                <span className="truncate text-[14px] font-bold">
                  {activeCustomStage ? activeCustomStage.name : activeScreen.name}
                </span>
                {!activeCustomStage && activeScreen.role === 'main' && previewSeqStage && (
                  <span className="truncate text-[13px] text-amber-200">
                    · {curIdx >= 0 ? (curIdx + 1 < 10 ? `0${curIdx + 1}` : curIdx + 1) : '01'} {previewSeqStage.name}
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                {canStep && (
                  <div className="mr-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={curIdx <= 0}
                      onClick={() =>
                        curIdx > 0 && setPreviewSeqStageUid(sequentialStages[curIdx - 1].uid)
                      }
                      className="inline-flex h-8 w-[96px] cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/20 bg-white/10 text-[13px] font-medium hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      上一环节
                    </button>
                    <button
                      type="button"
                      disabled={curIdx >= sequentialStages.length - 1}
                      onClick={() =>
                        curIdx < sequentialStages.length - 1 &&
                        setPreviewSeqStageUid(sequentialStages[curIdx + 1].uid)
                      }
                      className="inline-flex h-8 w-[96px] cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/20 bg-white/10 text-[13px] font-medium hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      下一环节
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setTestFullscreenOpen(false)}
                  className="inline-flex h-8 w-[96px] cursor-pointer items-center justify-center gap-1 rounded-lg bg-white/15 text-[13px] font-semibold hover:bg-white/25"
                >
                  <X className="h-4 w-4" />
                  退出全屏
                </button>
              </div>
            </div>

            {/* Full-Viewport Centered Live Canvas */}
            <div className="flex min-h-0 flex-1 items-center justify-center p-4 sm:p-8">
              <div
                className={`w-full ${
                  activeScreen.aspect === '32:9' ? 'max-w-[96vw]' : 'max-w-[min(94vw,148vh)]'
                }`}
              >
                <ScreenCanvasRenderer
                  config={{
                    ...activeCanvasConfig,
                    frameStyle: activeCanvasConfig.frameStyle ?? globalStyle.frameStyle,
                    cardStyle: activeCanvasConfig.cardStyle ?? globalStyle.cardStyle,
                    customBgColor:
                      activeCanvasConfig.customBgColor ?? globalStyle.customBgColor,
                    customBgImage:
                      activeCanvasConfig.customBgImage ?? globalStyle.customBgImage,
                    bgBrightness:
                      activeCanvasConfig.bgBrightness ?? globalStyle.bgBrightness ?? 100,
                    bgShadowMode:
                      activeCanvasConfig.bgShadowMode ?? globalStyle.bgShadowMode,
                    bgShadowOpacity:
                      activeCanvasConfig.bgShadowOpacity ?? globalStyle.bgShadowOpacity,
                    danmakuEnabled: activeCustomStage
                      ? (activeCanvasConfig.danmakuEnabled ?? false)
                      : activeScreen.role === 'main'
                        ? (activeCanvasConfig.danmakuEnabled ??
                          globalStyle.danmakuEnabled ??
                          globalStyle.danmakuMode !== 'off')
                        : (activeCanvasConfig.danmakuEnabled ?? false),
                    danmakuSpeed:
                      activeCanvasConfig.danmakuSpeed ?? globalStyle.danmakuSpeed ?? 'normal',
                    danmakuPosition:
                      activeCanvasConfig.danmakuPosition ??
                      globalStyle.danmakuPosition ??
                      (globalStyle.danmakuMode === 'fullscreen' ? 'fullscreen' : 'bottom'),
                  }}
                  stage={activeCustomStage ? null : activeScreen.role === 'main' ? previewSeqStage : null}
                  interactive={false}
                />
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
