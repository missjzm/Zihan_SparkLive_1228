import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStyleDraft } from './useCanvasDraft';
import { createPortal } from 'react-dom';
import {
  Plus,
  Trash2,
  Monitor,
  Sparkles,
  Layers,
  ListOrdered,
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
  CardBorderStyle,
  CardEffectStyle,
  CardShadowStyle,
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
type RightInspectorTab = 'visual' | 'elements' | 'plugin' | 'danmaku';
type GlobalSharedElementType = 'logo' | 'title' | 'qrcode' | 'countdown' | 'notice';

const GLOBAL_SHARED_ELEMENTS: Array<{
  type: GlobalSharedElementType;
  label: string;
  primaryLabel: string;
  primaryPh: string;
  subLabel?: string;
  subPh?: string;
}> = [
  {
    type: 'logo',
    label: '品牌 Logo',
    primaryLabel: '品牌文字',
    primaryPh: '例如：星燃现场 SparkLive',
  },
  {
    type: 'title',
    label: '活动主标题',
    primaryLabel: '主标题',
    primaryPh: '输入活动主标题',
    subLabel: '副标题',
    subPh: '输入副标题',
  },
  {
    type: 'qrcode',
    label: '扫码二维码',
    primaryLabel: '扫码主提示',
    primaryPh: '例如：微信扫码参与',
    subLabel: '扫码副提示',
    subPh: '例如：同步大屏互动',
  },
  {
    type: 'countdown',
    label: '开场倒计时',
    primaryLabel: '倒计时时间',
    primaryPh: '例如：03:00',
    subLabel: '倒计时说明',
    subPh: '例如：本轮倒计时',
  },
  {
    type: 'notice',
    label: '系统公告',
    primaryLabel: '公告内容',
    primaryPh: '输入公告文本',
  },
];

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
    },
  },
  {
    id: 'preset-gold',
    name: '鎏金晚宴',
    swatch: 'from-[#361428] via-[#6B2335] to-[#FBBF24]',
    patch: {
      themeId: 'ember-gold',
    },
  },
  {
    id: 'preset-summit',
    name: '科技峰会',
    swatch: 'from-[#12183B] via-[#272D6B] to-[#F59E0B]',
    patch: {
      themeId: 'midnight-royal',
    },
  },
  {
    id: 'preset-rose',
    name: '典雅答谢',
    swatch: 'from-[#231445] via-[#592478] to-[#F472B6]',
    patch: {
      themeId: 'orchid-rose',
    },
  },
];

const SlideThumbnail = React.memo(({ config, stage, globalStyle }: {
  globalStyle: GlobalStyleSpec;
  config: ScreenConfig;
  stage: StudioStage | null;
}) => {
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
        <ScreenCanvasRenderer disableAnimations stage={stage} config={{
          ...config,
          frameStyle: config.frameStyle ?? globalStyle.frameStyle,
          cardStyle: config.cardStyle ?? globalStyle.cardStyle,
          cardEffect: config.cardEffect ?? globalStyle.cardEffect,
          cardBorder: config.cardBorder ?? globalStyle.cardBorder,
          cardShadow: config.cardShadow ?? globalStyle.cardShadow,
          customBgColor: config.customBgColor ?? globalStyle.customBgColor,
          customBgImage: config.customBgImage ?? globalStyle.customBgImage,
          bgBrightness: config.bgBrightness ?? globalStyle.bgBrightness,
          bgShadowMode: config.bgShadowMode ?? globalStyle.bgShadowMode,
          bgShadowOpacity: config.bgShadowOpacity ?? globalStyle.bgShadowOpacity,
        }} />
      </div>
    </div>
  );
});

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
  const [editingGlobalElementType, setEditingGlobalElementType] =
    useState<GlobalSharedElementType | null>(null);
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

  // Per-interface Undo / Redo history — strictly scoped to the currently displayed screen or custom page
  const historyKey = activeCustomStage
    ? `custom:${activeCustomStage.uid}`
    : `screen:${activeScreen?.id ?? ''}`;
  const [historyByTarget, setHistoryByTarget] = useState<
    Record<
      string,
      {
        past: Array<{ config: ScreenConfig; aspect?: ScreenAspect }>;
        future: Array<{ config: ScreenConfig; aspect?: ScreenAspect }>;
      }
    >
  >({});
  const lastSnapshotAtByTargetRef = useRef<Record<string, number>>({});
  const currentHistory = historyByTarget[historyKey] ?? { past: [], future: [] };

  const pushHistorySnapshot = (
    targetKey: string,
    snapshot: { config: ScreenConfig; aspect?: ScreenAspect },
    coalesce = false
  ) => {
    if (!targetKey) return;
    const now = Date.now();
    const lastAt = lastSnapshotAtByTargetRef.current[targetKey] ?? 0;
    if (!coalesce || now - lastAt > 600) {
      setHistoryByTarget((prev) => {
        const cur = prev[targetKey] ?? { past: [], future: [] };
        return {
          ...prev,
          [targetKey]: {
            past: [...cur.past.slice(-29), snapshot],
            future: [],
          },
        };
      });
      lastSnapshotAtByTargetRef.current[targetKey] = now;
    }
  };

  const commitScreens = (
    nextScreens: ScreenDisplayUnit[],
    nextGlobalStyle?: GlobalStyleSpec,
    coalesce = false
  ) => {
    if (activeScreen) {
      pushHistorySnapshot(
        `screen:${activeScreen.id}`,
        { config: activeScreen.config, aspect: activeScreen.aspect },
        coalesce
      );
    }
    if (nextGlobalStyle) onUpdateGlobalStyle(nextGlobalStyle);
    onUpdateScreens(nextScreens);
  };

  const commitCustomPageConfig = (nextConfig: ScreenConfig, coalesce = false) => {
    if (!activeCustomStage || !onReorderStages || !activeCustomStage.customScreen) return;
    pushHistorySnapshot(
      `custom:${activeCustomStage.uid}`,
      { config: activeCustomStage.customScreen },
      coalesce
    );
    onReorderStages(
      stages.map((st) =>
        st.uid === activeCustomStage.uid ? { ...st, customScreen: nextConfig } : st
      )
    );
  };

  const handleUndo = () => {
    if (!historyKey || currentHistory.past.length === 0) return;
    const previous = currentHistory.past[currentHistory.past.length - 1];

    if (activeCustomStage && activeCustomStage.customScreen && onReorderStages) {
      const currentSnap = { config: activeCustomStage.customScreen };
      setHistoryByTarget((prev) => {
        const cur = prev[historyKey] ?? { past: [], future: [] };
        return {
          ...prev,
          [historyKey]: {
            past: cur.past.slice(0, -1),
            future: [currentSnap, ...cur.future.slice(0, 29)],
          },
        };
      });
      onReorderStages(
        stages.map((st) =>
          st.uid === activeCustomStage.uid ? { ...st, customScreen: previous.config } : st
        )
      );
      return;
    }

    if (!activeScreen) return;
    const currentSnap = { config: activeScreen.config, aspect: activeScreen.aspect };
    setHistoryByTarget((prev) => {
      const cur = prev[historyKey] ?? { past: [], future: [] };
      return {
        ...prev,
        [historyKey]: {
          past: cur.past.slice(0, -1),
          future: [currentSnap, ...cur.future.slice(0, 29)],
        },
      };
    });
    onUpdateScreens(
      screens.map((sc) =>
        sc.id === activeScreen.id
          ? { ...sc, aspect: previous.aspect ?? sc.aspect, config: previous.config }
          : sc
      )
    );
  };

  const handleRedo = () => {
    if (!historyKey || currentHistory.future.length === 0) return;
    const next = currentHistory.future[0];

    if (activeCustomStage && activeCustomStage.customScreen && onReorderStages) {
      const currentSnap = { config: activeCustomStage.customScreen };
      setHistoryByTarget((prev) => {
        const cur = prev[historyKey] ?? { past: [], future: [] };
        return {
          ...prev,
          [historyKey]: {
            past: [...cur.past.slice(-29), currentSnap],
            future: cur.future.slice(1),
          },
        };
      });
      onReorderStages(
        stages.map((st) =>
          st.uid === activeCustomStage.uid ? { ...st, customScreen: next.config } : st
        )
      );
      return;
    }

    if (!activeScreen) return;
    const currentSnap = { config: activeScreen.config, aspect: activeScreen.aspect };
    setHistoryByTarget((prev) => {
      const cur = prev[historyKey] ?? { past: [], future: [] };
      return {
        ...prev,
        [historyKey]: {
          past: [...cur.past.slice(-29), currentSnap],
          future: cur.future.slice(1),
        },
      };
    });
    onUpdateScreens(
      screens.map((sc) =>
        sc.id === activeScreen.id
          ? { ...sc, aspect: next.aspect ?? sc.aspect, config: next.config }
          : sc
      )
    );
  };

  const handleResetPreset = () => {
    if (!activeScreen) return;
    const defaultStyle = createDefaultGlobalStyle('spark-violet');
    if (activeCustomStage) {
      const resetCustom: ScreenConfig = {
        ...createCustomPageScreenConfig(
          activeCustomStage.name,
          { themeId: defaultStyle.themeId, frameStyle: 'immersive-minimal', cardStyle: 'glass' },
          activeScreen.aspect === '32:9' ? '32:9' : '16:9'
        ),
        glowIntensity: defaultStyle.glowIntensity,
        cardEffect: 'glass',
        cardBorder: 'subtle',
        cardShadow: 'soft',
        customBgColor: '',
        customBgImage: '',
        bgBrightness: 100,
        bgShadowMode: 'none',
        bgShadowOpacity: 35,
        danmakuEnabled: false,
        danmakuMode: 'off',
      };
      setSelectedWidgetId(null);
      commitCustomPageConfig(resetCustom);
      return;
    }
    const baseResetConfig: ScreenConfig =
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

    const resetConfig: ScreenConfig = {
      ...baseResetConfig,
      themeId: defaultStyle.themeId,
      frameStyle: defaultStyle.frameStyle,
      cardStyle: defaultStyle.cardStyle,
      cardEffect: 'glass',
      cardBorder: 'subtle',
      cardShadow: 'soft',
      glowIntensity: defaultStyle.glowIntensity,
      customBgColor: '',
      customBgImage: '',
      bgBrightness: 100,
      bgShadowMode: 'none',
      bgShadowOpacity: 35,
      danmakuMode: activeScreen.role === 'main' ? defaultStyle.danmakuMode : 'off',
      danmakuEnabled: activeScreen.role === 'main' ? defaultStyle.danmakuEnabled : false,
      danmakuSpeed: defaultStyle.danmakuSpeed,
      danmakuPosition: defaultStyle.danmakuPosition,
    };

    const nextScreens = screens.map((sc) =>
      sc.id === activeScreen.id ? { ...sc, config: resetConfig } : sc
    );
    setSelectedWidgetId(null);
    commitScreens(nextScreens);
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
        cardEffect: patch.cardEffect ?? cur.cardEffect,
        cardBorder: patch.cardBorder ?? cur.cardBorder,
        cardShadow: patch.cardShadow ?? cur.cardShadow,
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
        cardEffect: nextStyle.cardEffect,
        cardBorder: nextStyle.cardBorder,
        cardShadow: nextStyle.cardShadow,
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

  const visual = useStyleDraft(activeCustomStage?.uid ?? activeScreenId, applyGlobalStylePatch);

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
      setRightTab('plugin');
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

  /** Find reference text/subtext for a global shared element across active canvas, main screen, or defaults */
  const getGlobalElementSeed = (type: GlobalSharedElementType) => {
    const meta = WIDGET_META[type];
    const fromCurrent = activeCanvasConfig?.widgets.find((w) => w.type === type);
    const fromAnyScreen = screens.flatMap((sc) => sc.config.widgets).find((w) => w.type === type);
    const ref = fromCurrent ?? fromAnyScreen;
    const defaultText =
      type === 'logo'
        ? globalStyle.brandName
        : type === 'title'
          ? eventTitle
          : meta.defaultRect.text ?? '';
    const defaultSub =
      type === 'title' ? globalStyle.headerSubtitle : meta.defaultRect.subtext ?? '';
    return {
      text: ref?.text ?? defaultText,
      subtext: ref?.subtext ?? defaultSub,
    };
  };

  /** Toggle a global shared element ON/OFF across ALL screens and custom pages */
  const handleToggleGlobalElement = (type: GlobalSharedElementType, enable: boolean) => {
    const meta = WIDGET_META[type];
    const seed = getGlobalElementSeed(type);

    const patchWidgets = (widgets: ScreenWidget[], scopeTag: string): ScreenWidget[] => {
      const hasExisting = widgets.some((w) => w.type === type);
      if (enable) {
        if (hasExisting) {
          return widgets.map((w) =>
            w.type === type
              ? {
                  ...w,
                  visible: true,
                  removed: false,
                  text: w.text || seed.text,
                  subtext: w.subtext ?? (seed.subtext || undefined),
                }
              : w
          );
        }
        const newWidget: ScreenWidget = {
          id: `w-global-${type}-${scopeTag}-${Date.now().toString(36)}`,
          type,
          label: meta.label,
          x: meta.defaultRect.x ?? 10,
          y: meta.defaultRect.y ?? 10,
          w: meta.defaultRect.w ?? 24,
          h: meta.defaultRect.h ?? 14,
          zIndex: meta.defaultRect.zIndex ?? 15,
          visible: true,
          removed: false,
          locked: false,
          opacity: 100,
          text: seed.text,
          subtext: seed.subtext || undefined,
          showGlassBg: globalStyle.cardStyle !== 'minimal',
        };
        return [...widgets, newWidget];
      }
      return widgets.map((w) => (w.type === type ? { ...w, visible: false } : w));
    };

    const nextScreens = screens.map((sc) => ({
      ...sc,
      config: {
        ...sc.config,
        widgets: patchWidgets(sc.config.widgets, sc.id),
      },
    }));
    const nextGlobalStyle =
      type === 'logo' ? { ...globalStyle, showBrandLogo: enable } : undefined;
    commitScreens(nextScreens, nextGlobalStyle);

    if (onReorderStages && stages.some((st) => isCustomPageStage(st) && st.customScreen)) {
      onReorderStages(
        stages.map((st) =>
          isCustomPageStage(st) && st.customScreen
            ? {
                ...st,
                customScreen: {
                  ...st.customScreen,
                  widgets: patchWidgets(st.customScreen.widgets, st.uid),
                },
              }
            : st
        )
      );
    }
  };

  /** Edit text/subtext of a global shared element across ALL screens and custom pages */
  const handleEditGlobalElement = (
    type: GlobalSharedElementType,
    field: 'text' | 'subtext',
    value: string
  ) => {
    const patchList = (widgets: ScreenWidget[]) =>
      widgets.map((w) => (w.type === type ? { ...w, [field]: value } : w));

    const nextScreens = screens.map((sc) => ({
      ...sc,
      config: {
        ...sc.config,
        widgets: patchList(sc.config.widgets),
      },
    }));
    const nextGlobalStyle =
      type === 'logo' && field === 'text'
        ? { ...globalStyle, brandName: value }
        : type === 'title' && field === 'subtext'
          ? { ...globalStyle, headerSubtitle: value }
          : undefined;
    commitScreens(nextScreens, nextGlobalStyle, true);

    if (onReorderStages && stages.some((st) => isCustomPageStage(st) && st.customScreen)) {
      onReorderStages(
        stages.map((st) =>
          isCustomPageStage(st) && st.customScreen
            ? {
                ...st,
                customScreen: {
                  ...st.customScreen,
                  widgets: patchList(st.customScreen.widgets),
                },
              }
            : st
        )
      );
    }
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

  const mainScreens = screens.filter((sc) => sc.role === 'main');
  const subScreens = screens.filter((sc) => sc.role === 'sub');

  const renderScreenThumbnail = (sc: ScreenDisplayUnit, displayIndex: number) => {
    const selected = sc.id === activeScreen?.id;
    const thumbConfig =
      selected && activeCustomStage?.customScreen ? activeCustomStage.customScreen : sc.config;
    const thumbStage =
      selected && activeCustomStage ? null : sc.role === 'main' ? previewSeqStage : null;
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
        title={sc.name}
        className={`group flex w-[144px] shrink-0 cursor-pointer flex-col rounded-xl p-1 transition-all ${
          selected
            ? 'bg-white shadow-[0_4px_14px_-3px_rgba(79,70,229,0.4)] ring-2 ring-[#4F46E5]'
            : 'opacity-65 hover:bg-white/55 hover:opacity-100'
        }`}
      >
        <div
          className={`relative overflow-hidden rounded-lg bg-slate-900 transition ${
            selected
              ? 'border border-indigo-200/90 brightness-115 contrast-[1.04] shadow-xs'
              : 'border border-slate-300/90 brightness-90 group-hover:brightness-100'
          }`}
        >
          <SlideThumbnail
            config={thumbConfig}
            globalStyle={globalStyle}
            stage={thumbStage}
          />

          <span
            className={`absolute top-1 left-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded px-1 font-mono text-[11px] font-bold leading-none shadow-xs ${
              selected ? 'bg-[#4F46E5] text-white' : 'bg-black/60 text-white/90'
            }`}
          >
            {displayIndex}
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
              className="absolute top-1 right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded bg-black/60 text-white opacity-0 transition group-hover:opacity-100 hover:bg-red-600"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}

          <span
            className={`pointer-events-none absolute right-1 bottom-1 rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none shadow-xs ${
              selected
                ? sc.role === 'main'
                  ? 'bg-[#4F46E5] text-white'
                  : 'bg-emerald-500 text-white'
                : sc.role === 'main'
                  ? 'bg-black/65 text-white'
                  : 'bg-emerald-600/85 text-white'
            }`}
          >
            {sc.role === 'main' ? '主屏' : '副屏'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F3F4F8] text-slate-900">
      {/* 3-Column Layout: Left 活动顺序 | Center (Top Screen Strip + Stage Canvas) | Right (视觉 | 元素 | 弹幕) */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* LEFT: 活动顺序 — Aligned to 272px width with 活动编排 secondary sidebar */}
        <aside className="flex max-h-[260px] w-full shrink-0 flex-col border-b border-slate-200/90 bg-[#F8F9FC] lg:max-h-none lg:w-[272px] lg:border-r lg:border-b-0">
          <div className="flex h-12 shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/85 px-4 whitespace-nowrap">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
                <ListOrdered className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-[14px] font-bold tracking-tight text-slate-900">
                {activeScreen?.role === 'main' ? '活动顺序' : '持续活动'}
              </span>
            </div>
            <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[12px] font-semibold text-[#4F46E5]">
              {activeScreenStages.length} 项
            </span>
          </div>

          {onReorderStages && activeScreen && (
            <div className="shrink-0 border-b border-slate-200/70 bg-white/70 px-3 py-2">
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
              <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 px-3 py-8 text-center text-[13px] text-slate-400">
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
                            : 'border-[#4F46E5] bg-indigo-50/60 ring-1 ring-[#3F2E72]/25'
                          : isCustom
                            ? 'border-sky-200 bg-white hover:border-sky-400'
                            : 'border-slate-200/70 bg-white hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`inline-flex h-6 min-w-[26px] shrink-0 items-center justify-center rounded-md font-mono text-[15px] font-bold leading-none ${
                            isCustom
                              ? 'bg-sky-600 text-white'
                              : activeScreen?.role === 'main'
                                ? 'bg-[#4F46E5] text-white'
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
                              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-indigo-50 hover:text-[#4F46E5] disabled:opacity-30"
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
                              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-indigo-50 hover:text-[#4F46E5] disabled:opacity-30"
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

        {/* CENTER: Top Horizontal Screen Strip + Big Stage Canvas */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {/* TOP (Directly Below Header, Between Left & Right Sidebars): Compact Screen Thumbnails + Action Buttons */}
          <section className="shrink-0 border-b border-slate-300/80 bg-[#E3E6F0] px-4 py-1.5">
            <div className="flex min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-nowrap items-stretch gap-2.5 overflow-x-auto py-0.5">
                {mainScreens.map((sc, idx) => renderScreenThumbnail(sc, idx + 1))}

                {mainScreens.length > 0 && subScreens.length > 0 && (
                  <div
                    className="mx-1 my-1 w-px shrink-0 self-stretch bg-slate-400/70"
                    aria-hidden="true"
                  />
                )}

                {subScreens.map((sc, idx) => renderScreenThumbnail(sc, mainScreens.length + idx + 1))}
              </div>

              {activeScreen && activeCanvasConfig && (
                <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    disabled={currentHistory.past.length === 0}
                    onClick={handleUndo}
                    title="撤销当前界面上一步操作"
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300/80 bg-white/95 px-2.5 text-[12.5px] font-medium whitespace-nowrap text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    上一步
                  </button>
                  <button
                    type="button"
                    disabled={currentHistory.future.length === 0}
                    onClick={handleRedo}
                    title="重做当前界面下一步操作"
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300/80 bg-white/95 px-2.5 text-[12.5px] font-medium whitespace-nowrap text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                    下一步
                  </button>
                  <button
                    type="button"
                    onClick={handleResetPreset}
                    title="仅恢复当前显示界面至默认预设"
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300/80 bg-white/95 px-2.5 text-[12.5px] font-medium whitespace-nowrap text-slate-700 shadow-2xs transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    返回预设
                  </button>

                  <span className="mx-0.5 h-5 w-px bg-slate-400/50" />

                  <button
                    type="button"
                    onClick={() => setTestFullscreenOpen(true)}
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 text-[12.5px] font-semibold whitespace-nowrap text-white shadow-xs transition hover:bg-[#4338CA]"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
                    测试效果
                  </button>
                </div>
              )}
            </div>
          </section>

          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-3.5 py-2.5 sm:px-4">
            {activeScreen && activeCanvasConfig && (
              <div className="mx-auto my-auto flex w-full max-w-[1360px] flex-col gap-2">
                {/* Big Stage Frame — Interactive drag/resize/delete/right-click menu */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-2 shadow-sm">
                  <div className="rounded-xl">
                    <ScreenCanvasRenderer
                      key={activeCustomStage?.uid ?? activeScreenId}
                      config={{
                        ...activeCanvasConfig,
                        frameStyle: activeCanvasConfig.frameStyle ?? globalStyle.frameStyle,
                        cardStyle: activeCanvasConfig.cardStyle ?? globalStyle.cardStyle,
                        cardEffect: activeCanvasConfig.cardEffect ?? globalStyle.cardEffect,
                        cardBorder: activeCanvasConfig.cardBorder ?? globalStyle.cardBorder,
                        cardShadow: activeCanvasConfig.cardShadow ?? globalStyle.cardShadow,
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
                        ...visual.preview,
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
                    <span>拖拽自动吸附对齐与测距（按住 Alt 自由微调）· 双击文字编辑 · 右键新增元素</span>
                    <span className={`shrink-0 ${activeCustomStage ? 'text-sky-700' : 'text-amber-700'}`}>
                      {activeCustomStage ? '当前界面所有元素均可自由编辑与删除' : '主活动区不可删除'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* RIGHT: 4-Tab Inspector (视觉 | 元素 | 插件 | 弹幕) — Adapts to current interface type */}
        <aside className="flex min-h-0 w-full shrink-0 flex-col overflow-hidden border-t border-slate-200/90 bg-[#ECEFF6] lg:w-[308px] lg:border-t-0 lg:border-l">
          {/* 4 Equal-Width Side-by-Side Sub-Tabs (Text-only, no icons) */}
          <div className="grid h-12 shrink-0 grid-cols-4 items-center gap-1 border-b border-slate-200/80 bg-white/85 px-3">
            {(
              [
                { id: 'visual', label: '视觉' },
                { id: 'elements', label: '元素' },
                { id: 'plugin', label: '插件' },
                { id: 'danmaku', label: '弹幕' },
              ] as Array<{
                id: RightInspectorTab;
                label: string;
              }>
            ).map((tab) => {
              const active = rightTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRightTab(tab.id)}
                  className={`inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border text-[13px] font-semibold whitespace-nowrap transition ${
                    active
                      ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-2xs'
                      : 'border-slate-200/80 bg-slate-50/80 text-slate-700 hover:border-indigo-300 hover:text-slate-900'
                  }`}
                >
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

              return (
                <>
                  {/* 0. Layout Visual Presets (Moved into 元素 tab: 简洁 / 中等 / 全部 / 自定义) */}
                  {(() => {
                    const elemKind: 'custom' | 'main' | 'sub' = activeCustomStage
                      ? 'custom'
                      : activeScreen.role === 'main'
                        ? 'main'
                        : 'sub';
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
                          elemKind === 'sub'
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
                      <div className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                        <div className="flex items-center justify-between whitespace-nowrap">
                          <span className="text-[13px] font-bold text-slate-900">视觉预设</span>
                          {activePresetMeta && (
                            <span className="rounded bg-indigo-50 px-2 py-0.5 text-[13px] font-medium leading-none text-indigo-700">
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
                                    ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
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

                  {/* 0.5 Global Unified Elements (Applies across ALL screens & custom pages) */}
                  <div className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                    <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                      <span className="text-[13px] font-bold text-slate-900">全局统一元素</span>
                      <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11.5px] font-medium leading-none text-[#4F46E5]">
                        全屏生效
                      </span>
                    </div>

                    <div className="space-y-2">
                      {GLOBAL_SHARED_ELEMENTS.map((item) => {
                        const Icon = WIDGET_META[item.type].icon;
                        const allTargets = [
                          ...screens.map((sc) => sc.config.widgets),
                          ...stages
                            .filter((st) => isCustomPageStage(st) && st.customScreen)
                            .map((st) => st.customScreen!.widgets),
                        ];
                        const enabledCount = allTargets.filter((list) =>
                          list.some((w) => w.type === item.type && w.visible && !w.removed)
                        ).length;
                        const isEnabled =
                          allTargets.length > 0 && enabledCount === allTargets.length;
                        const isPartial = enabledCount > 0 && enabledCount < allTargets.length;
                        const isEditing = editingGlobalElementType === item.type;
                        const seed = getGlobalElementSeed(item.type);

                        return (
                          <div
                            key={item.type}
                            className={`rounded-xl border transition ${
                              isEditing
                                ? 'border-[#4F46E5]/50 bg-indigo-50/35'
                                : isEnabled
                                  ? 'border-slate-200 bg-slate-50/80'
                                  : 'border-slate-200/80 bg-white'
                            }`}
                          >
                            <div className="flex flex-nowrap items-center justify-between gap-2 px-3 py-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <Icon
                                  className={`h-4 w-4 shrink-0 ${
                                    isEnabled || isPartial ? 'text-[#4F46E5]' : 'text-slate-400'
                                  }`}
                                />
                                <span className="truncate text-[13px] font-semibold text-slate-900">
                                  {item.label}
                                </span>
                                {isPartial && (
                                  <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-amber-700">
                                    部分开启
                                  </span>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingGlobalElementType(isEditing ? null : item.type)
                                  }
                                  title={`编辑全局${item.label}`}
                                  aria-label={`编辑全局${item.label}`}
                                  className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition ${
                                    isEditing
                                      ? 'bg-[#4F46E5] text-white'
                                      : 'text-slate-400 hover:bg-indigo-50 hover:text-[#4F46E5]'
                                  }`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={isEnabled}
                                  aria-label={`全屏开关${item.label}`}
                                  onClick={() => handleToggleGlobalElement(item.type, !isEnabled)}
                                  className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                                    isEnabled ? 'bg-[#4F46E5]' : 'bg-slate-300'
                                  }`}
                                >
                                  <span
                                    className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                                      isEnabled ? 'translate-x-4' : 'translate-x-0'
                                    }`}
                                  />
                                </button>
                              </div>
                            </div>

                            {isEditing && (
                              <div className="space-y-2 border-t border-indigo-100/90 px-3 pt-2 pb-2.5">
                                <div>
                                  <label className="mb-1 block text-[12px] font-medium text-slate-600">
                                    {item.primaryLabel}
                                  </label>
                                  <input
                                    type="text"
                                    value={seed.text}
                                    onChange={(e) =>
                                      handleEditGlobalElement(item.type, 'text', e.target.value)
                                    }
                                    placeholder={item.primaryPh}
                                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[12.5px] text-slate-900 outline-none focus:border-[#4F46E5]"
                                  />
                                </div>
                                {item.subLabel && (
                                  <div>
                                    <label className="mb-1 block text-[12px] font-medium text-slate-600">
                                      {item.subLabel}
                                    </label>
                                    <input
                                      type="text"
                                      value={seed.subtext}
                                      onChange={(e) =>
                                        handleEditGlobalElement(item.type, 'subtext', e.target.value)
                                      }
                                      placeholder={item.subPh}
                                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[12.5px] text-slate-900 outline-none focus:border-[#4F46E5]"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 1. Active Widgets on Current Screen */}
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                    <div className="mb-3 flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                      <span className="text-[13px] font-bold text-slate-900">当前界面元素</span>
                      <span className="font-mono text-[13px] text-slate-500">
                        <strong className="text-[15px] font-bold text-slate-900">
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
                                  ? 'border-slate-200 bg-slate-50/80'
                                  : 'border-slate-200 bg-slate-50 opacity-60'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <Icon className="h-4 w-4 shrink-0 text-[#4F46E5]" />
                              <span className="truncate text-[13px] font-semibold text-slate-900">
                                {w.label || meta?.label}
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedWidgetId(w.id);
                                  setRightTab('plugin');
                                }}
                                title={`编辑「${w.label || meta?.label}」`}
                                aria-label={`编辑 ${w.label || meta?.label}`}
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-indigo-50 hover:text-[#4F46E5]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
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
                                        ? 'bg-indigo-50 text-[#4F46E5] hover:bg-slate-200'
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
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                    <div className="mb-2.5 text-[13px] font-bold text-slate-900">添加工具元素</div>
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
                            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-[13px] font-medium whitespace-nowrap text-slate-800 transition hover:border-[#4F46E5] hover:bg-slate-50"
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                            <span className="truncate">{meta.label}</span>
                            <Plus className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-400" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              );
            })()}

            {/* ==================== TAB 2: 插件（独立插件内容与位置编辑子菜单） ==================== */}
            {rightTab === 'plugin' && activeScreen && activeCanvasConfig && (() => {
              const activeWidgets = activeCanvasConfig.widgets.filter((w) => !w.removed);
              const selectedWidget = activeWidgets.find((w) => w.id === selectedWidgetId) ?? null;
              const labels: Record<
                WidgetType,
                { primary: string; primaryPh: string; sub?: string; subPh?: string }
              > = {
                logo: { primary: '品牌文字', primaryPh: '例如：星燃现场 SparkLive' },
                title: { primary: '主标题', primaryPh: '输入活动主标题', sub: '副标题', subPh: '输入副标题' },
                countdown: { primary: '倒计时时间', primaryPh: '例如：03:00', sub: '倒计时说明', subPh: '例如：本轮倒计时' },
                stage: { primary: '活动区标题', primaryPh: '留空不显示顶部标题', sub: '底部提示语', subPh: '留空自动生成玩法说明' },
                winners: { primary: '榜单标题', primaryPh: '例如：实时荣耀榜' },
                qrcode: { primary: '扫码主提示', primaryPh: '例如：微信扫码参与', sub: '扫码副提示', subPh: '例如：同步大屏互动' },
                danmaku: { primary: '弹幕文案（用 | 分隔多条）', primaryPh: '祝福1|祝福2|祝福3' },
                notice: { primary: '公告内容', primaryPh: '输入公告文本' },
                text: { primary: '主文本', primaryPh: '输入显示文字', sub: '补充说明（选填）', subPh: '输入副文本' },
                image: { primary: '图片名称', primaryPh: '输入图片名称', sub: '图片下方说明（选填）', subPh: '留空不显示底部文字条' },
              };

              return (
                <>
                  {/* Quick Plugin Selector */}
                  <div className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                    <div className="flex items-center justify-between whitespace-nowrap">
                      <span className="text-[13px] font-bold text-slate-900">选择编辑插件</span>
                      <span className="font-mono text-[12px] text-slate-500">
                        {activeWidgets.length} 项
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeWidgets.map((w) => {
                        const active = selectedWidget?.id === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setSelectedWidgetId(w.id)}
                            className={`inline-flex h-7 max-w-full cursor-pointer items-center rounded-lg border px-2.5 text-[12px] font-medium transition ${
                              active
                                ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white shadow-2xs'
                                : w.visible
                                  ? 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-indigo-300 hover:text-slate-900'
                                  : 'border-slate-200/80 bg-slate-50/50 text-slate-400 hover:border-slate-300'
                            }`}
                          >
                            <span className="truncate">{w.label || WIDGET_META[w.type]?.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Plugin Detailed Editor */}
                  {selectedWidget ? (() => {
                    const meta = labels[selectedWidget.type];
                    const isCoreStage = !activeCustomStage && selectedWidget.type === 'stage';

                    return (
                      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                        <div className="flex items-center justify-between gap-2 text-[13px] font-bold text-slate-900">
                          <span className="truncate">
                            编辑插件：{selectedWidget.label || WIDGET_META[selectedWidget.type]?.label}
                          </span>
                          {isCoreStage ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[12px] font-medium text-amber-800">
                              <Lock className="h-3 w-3" />
                              不可删
                            </span>
                          ) : (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleToggleWidgetVisible(selectedWidget.id)}
                                title={selectedWidget.visible ? '隐藏插件' : '显示插件'}
                                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition ${
                                  selectedWidget.visible
                                    ? 'bg-indigo-50 text-[#4F46E5] hover:bg-indigo-100'
                                    : 'bg-slate-200 text-slate-500 hover:bg-slate-300'
                                }`}
                              >
                                {selectedWidget.visible ? (
                                  <Eye className="h-3.5 w-3.5" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveWidget(selectedWidget.id)}
                                title="删除插件"
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="mb-1 block text-[12.5px] font-medium text-slate-600">
                            {meta.primary}
                          </label>
                          <input
                            type="text"
                            value={
                              selectedWidget.type === 'image'
                                ? selectedWidget.label
                                : selectedWidget.type === 'stage' &&
                                    selectedWidget.text === '核心互动主画布'
                                  ? ''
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
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-900 outline-none focus:border-[#4F46E5]"
                          />
                        </div>

                        {meta.sub && (
                          <div>
                            <label className="mb-1 block text-[12.5px] font-medium text-slate-600">
                              {meta.sub}
                            </label>
                            <input
                              type="text"
                              value={selectedWidget.subtext ?? ''}
                              onChange={(e) =>
                                handleUpdateWidget(selectedWidget.id, { subtext: e.target.value })
                              }
                              placeholder={meta.subPh}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-900 outline-none focus:border-[#4F46E5]"
                            />
                          </div>
                        )}

                        {(selectedWidget.type === 'title' || selectedWidget.type === 'text') && (
                          <div>
                            <div className="mb-1.5 text-[12.5px] font-medium text-slate-600">字号</div>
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
                                    (selectedWidget.fontSize ??
                                      (selectedWidget.type === 'title' ? 'lg' : 'md')) === sz.id
                                      ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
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
                                    handleUpdateWidget(selectedWidget.id, {
                                      imageUrl: reader.result,
                                    });
                                  }
                                };
                                reader.readAsDataURL(file);
                              };
                              input.click();
                            }}
                            className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50/80 text-[13px] font-medium text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/50"
                          >
                            <Upload className="h-3.5 w-3.5 text-[#4F46E5]" />
                            更换图片文件
                          </button>
                        )}

                        {/* Position & Size Precision Controls */}
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[12.5px] font-medium text-slate-600">
                              位置与尺寸 (%)
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateWidget(selectedWidget.id, {
                                    x: Math.round(((100 - selectedWidget.w) / 2) * 2) / 2,
                                  })
                                }
                                className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:text-[#4F46E5]"
                              >
                                水平居中
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateWidget(selectedWidget.id, {
                                    y: Math.round(((100 - selectedWidget.h) / 2) * 2) / 2,
                                  })
                                }
                                className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:text-[#4F46E5]"
                              >
                                垂直居中
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {(
                              [
                                { key: 'x', label: 'X', min: 0, max: Math.max(0, 100 - selectedWidget.w) },
                                { key: 'y', label: 'Y', min: 0, max: Math.max(0, 100 - selectedWidget.h) },
                                { key: 'w', label: '宽', min: 12, max: Math.max(12, 100 - selectedWidget.x) },
                                { key: 'h', label: '高', min: 8, max: Math.max(8, 100 - selectedWidget.y) },
                              ] as const
                            ).map((dim) => (
                              <label
                                key={dim.key}
                                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1"
                              >
                                <span className="w-4 shrink-0 text-[12px] font-medium text-slate-500">
                                  {dim.label}
                                </span>
                                <input
                                  type="number"
                                  step={0.5}
                                  min={dim.min}
                                  max={dim.max}
                                  value={selectedWidget[dim.key]}
                                  onChange={(e) => {
                                    const num = Number(e.target.value);
                                    if (!Number.isFinite(num)) return;
                                    const clamped = Math.max(dim.min, Math.min(dim.max, num));
                                    handleUpdateWidget(selectedWidget.id, { [dim.key]: clamped });
                                  }}
                                  className="w-full bg-transparent font-mono text-[12.5px] font-semibold text-slate-900 outline-none"
                                />
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="rounded-2xl border border-dashed border-slate-300/90 bg-white/80 px-4 py-8 text-center text-[13px] text-slate-500 shadow-xs">
                      点击上方任意插件，或在左侧画布中选中插件即可开始编辑
                    </div>
                  )}
                </>
              );
            })()}

            {/* ==================== TAB 3: 视觉（合并页面设置 + 视觉样式，随界面种类自适应） ==================== */}
            {rightTab === 'visual' && activeScreen && activeCanvasConfig && (() => {
              const kind: 'custom' | 'main' | 'sub' = activeCustomStage
                ? 'custom'
                : activeScreen.role === 'main'
                  ? 'main'
                  : 'sub';
              const resolvedStyle = {
                ...globalStyle,
                themeId: activeCanvasConfig.themeId ?? globalStyle.themeId,
                frameStyle: activeCanvasConfig.frameStyle ?? globalStyle.frameStyle,
                cardStyle: activeCanvasConfig.cardStyle ?? globalStyle.cardStyle,
                cardEffect: activeCanvasConfig.cardEffect ?? globalStyle.cardEffect,
                cardBorder: activeCanvasConfig.cardBorder ?? globalStyle.cardBorder,
                cardShadow: activeCanvasConfig.cardShadow ?? globalStyle.cardShadow,
                glowIntensity: activeCanvasConfig.glowIntensity ?? globalStyle.glowIntensity,
                customBgColor: activeCanvasConfig.customBgColor ?? globalStyle.customBgColor,
                customBgImage: activeCanvasConfig.customBgImage ?? globalStyle.customBgImage,
                bgBrightness: activeCanvasConfig.bgBrightness ?? globalStyle.bgBrightness,
                bgShadowMode: activeCanvasConfig.bgShadowMode ?? globalStyle.bgShadowMode,
                bgShadowOpacity: activeCanvasConfig.bgShadowOpacity ?? globalStyle.bgShadowOpacity,
              };
              const effectiveThemeId = resolvedStyle.themeId;
              const style = { ...resolvedStyle, ...visual.preview };
              const effectiveBgColor = style.customBgColor;
              const effectiveBgImage = style.customBgImage;
              const effectiveBgBrightness = style.bgBrightness ?? 100;
              const effectiveShadowMode: BgShadowMode = style.bgShadowMode ?? (effectiveBgImage ? 'full' : 'none');
              const effectiveShadowOpacity = style.bgShadowOpacity ?? 45;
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
                  <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                    <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                      <span className="text-[13px] font-bold text-slate-900">页面设置</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[13px] font-semibold leading-none text-white ${
                          kind === 'custom'
                            ? 'bg-sky-600'
                            : kind === 'main'
                              ? 'bg-[#4F46E5]'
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
                          className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-[13px] text-slate-900 outline-none focus:border-indigo-500"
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
                                ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                            }`}
                          >
                            {ap.label}
                          </button>
                        ))}
                      </div>
                    </div>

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

                  {/* 2. Background (Merged Theme Colors, Custom Color/Image, Brightness & Shadow) */}
                  <div className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                    <div className="flex items-center justify-between">
                      <div className="text-[13px] font-bold text-slate-900">
                        背景
                      </div>
                      {(effectiveBgColor ||
                        effectiveBgImage ||
                        effectiveBgBrightness !== 100 ||
                        effectiveShadowMode !== 'none') && (
                        <button
                          type="button"
                          onClick={() =>
                            applyGlobalStylePatch({
                              customBgColor: '',
                              customBgImage: '',
                              bgBrightness: 100,
                              bgShadowMode: 'none',
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-indigo-600 hover:text-slate-900"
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
                                customBgColor: '',
                                customBgImage: '',
                              })
                            }
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                              active
                                ? 'border-[#4F46E5] bg-indigo-50/60 ring-1 ring-[#3F2E72]/25'
                                : 'border-slate-200/80 bg-white hover:border-indigo-300'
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
                          className="relative flex h-8 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-slate-200 shadow-2xs"
                          style={{ backgroundColor: effectiveBgColor || '#221445' }}
                        >
                          <input
                            type="color"
                            value={effectiveBgColor || '#221445'}
                            onBlur={visual.finish}
                            onChange={(e) =>
                              visual.change({
                                customBgColor: e.target.value,
                                customBgImage: '',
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
                                    customBgImage: '',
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
                        className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50/80 text-[13px] font-medium text-slate-900 transition hover:bg-slate-50"
                      >
                        <Upload className="h-3.5 w-3.5 text-[#4F46E5]" />
                        {effectiveBgImage ? '更换背景图片' : '上传背景图片'}
                      </button>

                      {/* Background Brightness Slider */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-slate-700">背景亮度</span>
                          <span className="font-mono text-[15px] font-bold text-slate-900">
                            {effectiveBgBrightness}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={30}
                          max={150}
                          step={5}
                          value={effectiveBgBrightness}
                          {...visual.rangeEvents}
                          onChange={(e) =>
                            visual.change({ bgBrightness: Number(e.target.value) })
                          }
                          aria-label="背景亮度"
                          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-[#4F46E5]"
                        />
                        <div className="flex items-center justify-between text-[13px] text-slate-400">
                          <span>更暗</span>
                          <span>标准 100%</span>
                          <span>更亮</span>
                        </div>
                      </div>
                      {/* Positional Background Shadow Controls (Merged inside 背景) */}
                      <div className="space-y-2.5 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-slate-700">背景阴影</span>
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
                                    ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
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
                            <span className="font-mono text-[15px] font-bold text-slate-900">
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
                            {...visual.rangeEvents}
                            onChange={(e) =>
                              visual.change({ bgShadowOpacity: Number(e.target.value) })
                            }
                            aria-label="阴影浓度"
                            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-[#4F46E5] disabled:cursor-not-allowed"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Container Surface (容器效果 + 边框 + 阴影) */}
                  {(() => {
                    const legacyStyle = style.cardStyle ?? 'glass';
                    const activeCardEffect: CardEffectStyle =
                      style.cardEffect ??
                      (legacyStyle === 'minimal'
                        ? 'transparent'
                        : legacyStyle === 'bordered'
                          ? 'dark'
                          : 'glass');
                    const activeCardBorder: CardBorderStyle =
                      style.cardBorder ??
                      (legacyStyle === 'minimal'
                        ? 'none'
                        : legacyStyle === 'bordered'
                          ? 'gold'
                          : 'subtle');
                    const activeCardShadow: CardShadowStyle =
                      style.cardShadow ?? (legacyStyle === 'minimal' ? 'none' : 'soft');
                    const isSurfaceModified =
                      activeCardEffect !== 'glass' ||
                      activeCardBorder !== 'subtle' ||
                      activeCardShadow !== 'soft';

                    return (
                      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-[13px] shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">容器质感</span>
                          {isSurfaceModified && (
                            <button
                              type="button"
                              onClick={() =>
                                applyGlobalStylePatch({
                                  cardStyle: 'glass',
                                  cardEffect: 'glass',
                                  cardBorder: 'subtle',
                                  cardShadow: 'soft',
                                })
                              }
                              className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-medium text-indigo-600 hover:text-slate-900"
                            >
                              <RotateCcw className="h-3 w-3" />
                              恢复默认
                            </button>
                          )}
                        </div>

                        {/* 1. 容器效果 */}
                        <div>
                          <div className="mb-1.5 text-[12.5px] font-medium text-slate-600">容器效果</div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                { id: 'glass', label: '磨砂玻璃' },
                                { id: 'dark', label: '深色半透' },
                                { id: 'transparent', label: '透明无底' },
                              ] as Array<{ id: CardEffectStyle; label: string }>
                            ).map((ef) => (
                              <button
                                key={ef.id}
                                type="button"
                                onClick={() =>
                                  applyGlobalStylePatch({
                                    cardEffect: ef.id,
                                    cardStyle:
                                      ef.id === 'transparent'
                                        ? 'minimal'
                                        : ef.id === 'dark'
                                          ? 'bordered'
                                          : 'glass',
                                  })
                                }
                                className={`h-8 cursor-pointer rounded-lg border text-[12.5px] whitespace-nowrap transition ${
                                  activeCardEffect === ef.id
                                    ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                                }`}
                              >
                                {ef.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 2. 边框 */}
                        <div className="border-t border-slate-100 pt-2.5">
                          <div className="mb-1.5 text-[12.5px] font-medium text-slate-600">边框</div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {(
                              [
                                { id: 'none', label: '无边框' },
                                { id: 'subtle', label: '细腻白边' },
                                { id: 'gold', label: '鎏金描边' },
                                { id: 'glow', label: '霓虹高亮' },
                              ] as Array<{ id: CardBorderStyle; label: string }>
                            ).map((bd) => (
                              <button
                                key={bd.id}
                                type="button"
                                onClick={() => applyGlobalStylePatch({ cardBorder: bd.id })}
                                className={`h-8 cursor-pointer rounded-lg border text-[12px] whitespace-nowrap transition ${
                                  activeCardBorder === bd.id
                                    ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                                }`}
                              >
                                {bd.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 3. 阴影 */}
                        <div className="border-t border-slate-100 pt-2.5">
                          <div className="mb-1.5 text-[12.5px] font-medium text-slate-600">阴影</div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {(
                              [
                                { id: 'none', label: '无阴影' },
                                { id: 'soft', label: '柔和投影' },
                                { id: 'deep', label: '深邃立体' },
                                { id: 'glow', label: '氛围光晕' },
                              ] as Array<{ id: CardShadowStyle; label: string }>
                            ).map((sh) => (
                              <button
                                key={sh.id}
                                type="button"
                                onClick={() => applyGlobalStylePatch({ cardShadow: sh.id })}
                                className={`h-8 cursor-pointer rounded-lg border text-[12px] whitespace-nowrap transition ${
                                  activeCardShadow === sh.id
                                    ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                                }`}
                              >
                                {sh.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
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
                  <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                    <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
                        <MessageSquareText className="h-4 w-4 text-[#4F46E5]" />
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
                          dmEnabled ? 'bg-[#4F46E5]' : 'bg-slate-300'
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
                                ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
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
                                ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                            }`}
                          >
                            {pos.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Danmaku Content Preview / Strip Control */}
                  <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.10),0_2px_4px_-1px_rgba(15,23,42,0.06)] ring-1 ring-white/90 transition-shadow hover:shadow-[0_10px_22px_-5px_rgba(15,23,42,0.13),0_3px_6px_-2px_rgba(15,23,42,0.07)]">
                    <div className="text-[13px] font-bold text-slate-900">弹幕条带内容</div>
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
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-900 outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleToggleWidgetVisible(danmakuWidget.id)}
                          className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 text-[13px] font-medium text-slate-900 hover:bg-slate-50"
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
                          className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50/80 text-[13px] font-medium text-slate-900 hover:bg-slate-50"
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
            className="fixed z-[9990] max-h-[calc(100vh-24px)] w-[208px] overflow-x-hidden overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 text-[13px] whitespace-normal text-slate-800 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => {
                handleAddWidget('text', { xPct: ctxMenu.xPct, yPct: ctxMenu.yPct });
                setCtxMenu(null);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left font-medium hover:bg-slate-50 hover:text-slate-900"
            >
              <Type className="h-4 w-4 text-[#4F46E5]" />
              新增文本
            </button>

            <button
              type="button"
              onClick={() => {
                pendingImageInsertPos.current = { xPct: ctxMenu.xPct, yPct: ctxMenu.yPct };
                setCtxMenu(null);
                imageInputRef.current?.click();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left font-medium hover:bg-slate-50 hover:text-slate-900"
            >
              <ImageIcon className="h-4 w-4 text-[#4F46E5]" />
              插入图片
            </button>

            <button
              type="button"
              onClick={() => setCtxShowOthers((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left font-medium hover:bg-slate-50 hover:text-slate-900"
            >
              <span className="inline-flex items-center gap-2.5">
                <Plus className="h-4 w-4 text-[#4F46E5]" />
                插入其他工具
              </span>
              <ChevronRight
                className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                  ctxShowOthers ? 'rotate-90' : ''
                }`}
              />
            </button>

            {ctxShowOthers && (
              <div className="border-y border-slate-100 bg-slate-50/80 py-1">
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
                      className="flex w-full cursor-pointer items-center gap-2.5 px-5 py-1.5 text-left text-slate-700 hover:bg-slate-100/80 hover:text-slate-900"
                    >
                      <Icon className="h-3.5 w-3.5 text-indigo-600" />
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
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                >
                  <Type className="h-4 w-4 text-[#4F46E5]" />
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
                      className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50"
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
              className="fixed w-[248px] max-w-[calc(100vw-24px)] space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xl"
            >
              <div className="text-[13px] font-bold text-slate-900">重命名界面</div>
              <input
                type="text"
                autoFocus
                value={renamePopover.name}
                onChange={(e) =>
                  setRenamePopover((prev) => (prev ? { ...prev, name: e.target.value } : null))
                }
                placeholder="输入界面名称"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-[13px] text-slate-900 outline-none focus:border-sky-500"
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
                        ? 'bg-[#4F46E5] text-white'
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
                    cardEffect: activeCanvasConfig.cardEffect ?? globalStyle.cardEffect,
                    cardBorder: activeCanvasConfig.cardBorder ?? globalStyle.cardBorder,
                    cardShadow: activeCanvasConfig.cardShadow ?? globalStyle.cardShadow,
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
