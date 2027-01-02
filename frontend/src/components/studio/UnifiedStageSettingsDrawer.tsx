import { RedPacketSettings } from './RedPacketSettings';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Gift,
  SlidersHorizontal,
  ShieldCheck,
  RotateCcw,
  Trash2,
  Check,
  Upload,
} from 'lucide-react';
import {
  DanmakuAuditMode,
  EligibilityMode,
  GlobalPrizeItem,
  RepeatWinPolicy,
  RollLotteryRoundConfig,
  RosterConfig,
  SpeedLevel,
  StageCategory,
  StageUnifiedSettings,
  StudioStage,
  createDefaultStageSettings,
  isHorseRaceStage,
  isRedPacketStage,
  isNumberGuessStage,
  isPrizeEligibleStage,
  isRollingLotteryStage,
  makePrizeThumbSvg,
} from '../../types/studio';
import { HelpHint } from './HelpHint';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { formatRosterFieldValue } from '../../utils/rosterExcel';

interface UnifiedStageSettingsDrawerProps {
  stage: StudioStage;
  stageIndex: number;
  categoryBadgeClass: string;
  allStages: StudioStage[];
  prizePool: GlobalPrizeItem[];
  roster: RosterConfig;
  globalNoRepeat: boolean;
  onUpdateStage: (uid: string, patch: Partial<StudioStage>) => void;
  onApplyDisplaySettingsToAll?: (
    displayPatch: Pick<
      StageUnifiedSettings,
      'showAvatar' | 'displayFieldKeys' | 'winDisplayFieldKeys' | 'maskSensitiveFields'
    >
  ) => void;
  onOpenPrizePool?: () => void;
  onOpenScreenEditor?: (uid: string) => void;
  onClose: () => void;
}

type DrawerTab = 'basic' | 'gameplay' | 'display';

const CATEGORY_LABEL: Record<StageCategory, string> = {
  核心抽奖: '抽奖类',
  签到暖场: '签到类',
  竞技游戏: '游戏类',
  互动答题: '问答类',
};

const DRAWER_TABS: Array<{ id: DrawerTab; label: string }> = [
  { id: 'basic', label: '基础信息' },
  { id: 'gameplay', label: '玩法和奖品设计' },
  { id: 'display', label: '显示设置' },
];

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-label={ariaLabel}
    aria-checked={checked}
    onClick={onChange}
    className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
      checked ? 'bg-[#4F46E5]' : 'bg-slate-300'
    }`}
  >
    <span
      className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
        checked ? 'translate-x-4' : 'translate-x-0'
      }`}
    />
  </button>
);

export const UnifiedStageSettingsDrawer: React.FC<UnifiedStageSettingsDrawerProps> = ({
  stage,
  stageIndex,
  categoryBadgeClass,
  allStages,
  prizePool,
  roster,
  globalNoRepeat,
  onUpdateStage,
  onApplyDisplaySettingsToAll,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('basic');
  const [winnerCountDrafts, setWinnerCountDrafts] = useState<Record<string, string>>({});
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const initialSnapshotRef = useRef<{ uid: string; snapshot: StudioStage }>({
    uid: stage.uid,
    snapshot: JSON.parse(JSON.stringify(stage)) as StudioStage,
  });

  useEffect(() => {
    if (initialSnapshotRef.current.uid !== stage.uid) {
      initialSnapshotRef.current = {
        uid: stage.uid,
        snapshot: JSON.parse(JSON.stringify(stage)) as StudioStage,
      };
      setExitConfirmOpen(false);
    }
  }, [stage]);

  const handleDiscardAndExit = () => {
    const snap = initialSnapshotRef.current.snapshot;
    onUpdateStage(stage.uid, {
      name: snap.name,
      play: snap.play,
      quota: snap.quota,
      remark: snap.remark,
      enabled: snap.enabled,
      settings: snap.settings ? (JSON.parse(JSON.stringify(snap.settings)) as StageUnifiedSettings) : undefined,
    });
    setExitConfirmOpen(false);
    onClose();
  };
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState('');
  const [pendingDeleteNoticeIdx, setPendingDeleteNoticeIdx] = useState<number | null>(null);
  const [addRoundOpen, setAddRoundOpen] = useState(false);
  const [newRoundLabel, setNewRoundLabel] = useState('');
  const [newRoundPrizeName, setNewRoundPrizeName] = useState('');
  const [newRoundCount, setNewRoundCount] = useState(1);
  const [newRoundImageUrl, setNewRoundImageUrl] = useState('');
  const [pendingDeleteRoundId, setPendingDeleteRoundId] = useState<string | null>(null);
  const roundRowFileRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const addRoundFileRef = useRef<HTMLInputElement | null>(null);

  const settings: StageUnifiedSettings = useMemo(
    () => stage.settings ?? createDefaultStageSettings(stage, prizePool, roster.fields),
    [stage, prizePool, roster.fields]
  );

  const isPrizeEligible = isPrizeEligibleStage(stage);
  const isRollingLottery = isRollingLotteryStage(stage);
  const isNumberGuess = isNumberGuessStage(stage);
  const isContinuous = stage.runMode === 'continuous';

  const rollRounds: RollLotteryRoundConfig[] = useMemo(() => {
    if (Array.isArray(settings.rollRounds) && settings.rollRounds.length > 0) {
      return settings.rollRounds;
    }
    return [
      {
        id: 'round-1',
        label: '第 1 轮',
        winnerCount: 3,
        prizeName: prizePool[2]?.prizeName || '三等奖礼盒',
        prizeImageUrl:
          prizePool[2]?.imageUrl || makePrizeThumbSvg('三等奖', '#2563EB', '#38BDF8', '🎧'),
      },
      {
        id: 'round-2',
        label: '第 2 轮',
        winnerCount: 2,
        prizeName: prizePool[1]?.prizeName || 'iPad Air',
        prizeImageUrl:
          prizePool[1]?.imageUrl || makePrizeThumbSvg('二等奖', '#7C3AED', '#EC4899', '📱'),
      },
      {
        id: 'round-3',
        label: '第 3 轮',
        winnerCount: 1,
        prizeName: prizePool[0]?.prizeName || '特等奖大奖',
        prizeImageUrl:
          prizePool[0]?.imageUrl || makePrizeThumbSvg('特等奖', '#DC2626', '#F97316', '🏆'),
      },
    ];
  }, [settings.rollRounds, prizePool]);

  const totalRoundWinners = rollRounds.reduce((sum, r) => sum + Math.max(1, r.winnerCount), 0);

  const departmentGroups = useMemo(() => {
    const set = new Set<string>();
    roster.members.forEach((m) => {
      const dept = m.values.department?.trim();
      if (dept) set.add(dept);
    });
    return Array.from(set);
  }, [roster.members]);

  const updateSettings = (patch: Partial<StageUnifiedSettings>) => {
    const nextSettings: StageUnifiedSettings = { ...settings, ...patch };
    const stagePatch: Partial<StudioStage> = { settings: nextSettings };

    if (patch.rollRounds) {
      const list = patch.rollRounds;
      const totalQuota = list.reduce((s, r) => s + Math.max(1, r.winnerCount), 0);
      nextSettings.rounds = list.length;
      stagePatch.prizeLevel = `${list.length} 轮开奖`;
      stagePatch.quota = totalQuota;
    }

    onUpdateStage(stage.uid, stagePatch);
  };

  const handleConfirmAddRound = (e: React.FormEvent) => {
    e.preventDefault();
    const prizeName = newRoundPrizeName.trim() || '惊喜奖品';
    const label = newRoundLabel.trim() || `第 ${rollRounds.length + 1} 轮`;
    const next: RollLotteryRoundConfig = {
      id: `round-${Date.now().toString(36)}`,
      label,
      winnerCount: Math.max(1, newRoundCount || 1),
      prizeName,
      prizeImageUrl:
        newRoundImageUrl || makePrizeThumbSvg(prizeName.slice(0, 8), '#DC2626', '#F97316', '🎁'),
    };
    updateSettings({ rollRounds: [...rollRounds, next] });
    setNewRoundLabel('');
    setNewRoundPrizeName('');
    setNewRoundCount(1);
    setNewRoundImageUrl('');
    setAddRoundOpen(false);
  };

  const handleUpdateRound = (id: string, patch: Partial<RollLotteryRoundConfig>) => {
    updateSettings({
      rollRounds: rollRounds.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  };

  const handleUploadPrizeImage = (file: File | undefined, onLoaded: (url: string) => void) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmDeleteRound = () => {
    if (!pendingDeleteRoundId) return;
    if (rollRounds.length <= 1) {
      setPendingDeleteRoundId(null);
      return;
    }
    updateSettings({
      rollRounds: rollRounds.filter((r) => r.id !== pendingDeleteRoundId),
    });
    setPendingDeleteRoundId(null);
  };

  const toggleGroup = (dept: string) => {
    const exists = settings.selectedGroups.includes(dept);
    updateSettings({
      selectedGroups: exists
        ? settings.selectedGroups.filter((g) => g !== dept)
        : [...settings.selectedGroups, dept],
    });
  };

  const isAllStagesDisplayEqual = useMemo(() => {
    if (allStages.length <= 1) return true;
    const curAvatar = settings.showAvatar !== false;
    const curKeys = JSON.stringify(settings.displayFieldKeys);
    const curMask = Boolean(settings.maskSensitiveFields);
    return allStages.every((st) => {
      const s = st.settings ?? createDefaultStageSettings(st, prizePool, roster.fields);
      return (
        (s.showAvatar !== false) === curAvatar &&
        JSON.stringify(s.displayFieldKeys) === curKeys &&
        Boolean(s.maskSensitiveFields) === curMask
      );
    });
  }, [allStages, settings, prizePool, roster.fields]);

  const [globalDisplaySync, setGlobalDisplaySync] = useState<boolean>(isAllStagesDisplayEqual);

  useEffect(() => {
    setGlobalDisplaySync(isAllStagesDisplayEqual);
  }, [stage.uid]);

  const applyDisplayPatch = (
    patch: Partial<
      Pick<
        StageUnifiedSettings,
        'showAvatar' | 'displayFieldKeys' | 'winDisplayFieldKeys' | 'maskSensitiveFields'
      >
    >
  ) => {
    const nextDisplay = {
      showAvatar: patch.showAvatar ?? (settings.showAvatar !== false),
      displayFieldKeys: patch.displayFieldKeys ?? [...settings.displayFieldKeys],
      winDisplayFieldKeys:
        patch.winDisplayFieldKeys ?? patch.displayFieldKeys ?? [...settings.displayFieldKeys],
      maskSensitiveFields: patch.maskSensitiveFields ?? settings.maskSensitiveFields,
    };
    if (globalDisplaySync && onApplyDisplaySettingsToAll) {
      onApplyDisplaySettingsToAll(nextDisplay);
    } else {
      updateSettings({
        overrideDisplayFields: true,
        ...nextDisplay,
      });
    }
  };

  const toggleDisplayFieldKey = (key: string) => {
    const list =
      settings.displayFieldKeys && settings.displayFieldKeys.length > 0
        ? settings.displayFieldKeys
        : [roster.fields.find((f) => f.key === 'name')?.key ?? roster.fields[0]?.key ?? 'name'];
    const exists = list.includes(key);
    if (exists && list.length <= 1) return;
    const nextKeys = exists ? list.filter((k) => k !== key) : [...list, key];
    applyDisplayPatch({
      displayFieldKeys: nextKeys,
      winDisplayFieldKeys: nextKeys,
    });
  };

  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    const val = newAnnouncement.trim();
    if (!val) return;
    updateSettings({ announcements: [...settings.announcements, val] });
    setNewAnnouncement('');
    setAnnouncementModalOpen(false);
  };

  const handleResetStageData = () => {
    onUpdateStage(stage.uid, {
      settings: createDefaultStageSettings(stage, prizePool, roster.fields),
    });
    setResetConfirmOpen(false);
  };

  const accentBg = isContinuous ? 'bg-emerald-600' : 'bg-[#4F46E5]';
  const accentSoftBg = isContinuous ? 'bg-emerald-50/70' : 'bg-slate-50';

  return (
    /* Unified right-side slide-over drawer strictly inside the below-header container */
    <div className="pointer-events-none absolute inset-0 z-30 flex justify-end">
      <div
        onClick={onClose}
        className="pointer-events-auto flex-1 bg-slate-900/25 backdrop-blur-[1px]"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="编辑活动设置"
        className="pointer-events-auto relative flex h-full w-full max-w-[500px] flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl"
      >
        {/* Header */}
        <div
          className={`flex flex-nowrap items-center justify-between gap-2 border-b border-slate-200/70 px-5 py-3.5 whitespace-nowrap ${accentSoftBg}`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[13px] font-bold text-white ${accentBg}`}
            >
              环节 {stageIndex + 1 < 10 ? `0${stageIndex + 1}` : stageIndex + 1}
            </span>
            <h2 className="truncate text-[15px] font-bold text-slate-900">活动设置</h2>
            <span
              className={`shrink-0 rounded-md border px-2 py-0.5 text-[13px] font-medium ${categoryBadgeClass}`}
            >
              {CATEGORY_LABEL[stage.category]} · {stage.play}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置抽屉"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/80 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Equal-Width Horizontal Tabs: 基础信息 | 玩法设置 | 显示设置 */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-slate-200/70 bg-white px-5 py-2.5">
          {DRAWER_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border text-[13px] font-semibold whitespace-nowrap transition ${
                  active
                    ? isContinuous
                      ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                      : 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-2xs'
                    : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:text-slate-950'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/80 px-5 py-4 text-[13px]">
          {/* ==================== TAB 1: 基础信息 ==================== */}
          {activeTab === 'basic' && (
            <>
              {/* 基础信息 */}
              <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-bold text-slate-900">基础信息</span>
                  <div className="inline-flex items-center gap-2 whitespace-nowrap">
                    <span className="text-[13px] text-slate-600">启用本环节</span>
                    <ToggleSwitch
                      checked={stage.enabled}
                      onChange={() => onUpdateStage(stage.uid, { enabled: !stage.enabled })}
                      ariaLabel="启用本环节"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">活动环节名称</label>
                  <input
                    type="text"
                    value={stage.name}
                    onChange={(e) => onUpdateStage(stage.uid, { name: e.target.value })}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-900 outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">备注</label>
                  <textarea
                    rows={2}
                    value={stage.remark}
                    onChange={(e) => onUpdateStage(stage.uid, { remark: e.target.value })}
                    placeholder="填写环节备注或现场注意事项..."
                    className="mt-1.5 w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {(stage.moduleId.includes('danmaku') || /弹幕/.test(stage.name + stage.play)) && (
                <label className="block rounded-xl bg-white p-4 font-semibold text-slate-700">
                  弹幕审核方式
                  <select className="mt-2 w-full rounded-lg border border-slate-200 p-2"
                    value={settings.danmakuAuditMode ?? 'autoFilter'}
                    onChange={(e) => updateSettings({ danmakuAuditMode: e.target.value as DanmakuAuditMode })}>
                    <option value="autoFilter">自动过滤，敏感内容转人工审核</option>
                    <option value="manual">全部先审后播</option>
                    <option value="direct">直接上屏</option>
                  </select>
                </label>
              )}

              {/* 参与范围与准入 */}
              <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14px] font-bold text-slate-900">参与范围与准入</span>
                  <HelpHint
                    align="left"
                    text="默认复用「人员管理」全局名单与表单字段；可按本环节需要缩小参与人群。"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'all', label: '全部名单' },
                      { id: 'checkedIn', label: '仅已签到' },
                      { id: 'groups', label: '按部门分组' },
                    ] as Array<{ id: EligibilityMode; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ eligibilityMode: opt.id })}
                      className={`inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border text-[13px] font-medium whitespace-nowrap transition ${
                        settings.eligibilityMode === opt.id
                          ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {settings.eligibilityMode === 'groups' && (
                  <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200/70 bg-slate-50/80 p-2.5">
                    {departmentGroups.length === 0 ? (
                      <span className="text-[13px] text-slate-400">当前名单暂无部门字段</span>
                    ) : (
                      departmentGroups.map((dept) => {
                        const checked = settings.selectedGroups.includes(dept);
                        return (
                          <button
                            key={dept}
                            type="button"
                            onClick={() => toggleGroup(dept)}
                            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[13px] font-medium whitespace-nowrap transition ${
                              checked
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                            {dept}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="font-medium text-slate-700">自动排除黑名单人员</span>
                  <ToggleSwitch
                    checked={settings.excludeBlacklist}
                    onChange={() =>
                      updateSettings({ excludeBlacklist: !settings.excludeBlacklist })
                    }
                    ariaLabel="排除黑名单"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-slate-700">允许现场扫码补录</span>
                    <HelpHint
                      align="left"
                      text="开启后，未提前录入名单的迟到嘉宾也可在本环节扫码并同步入全局名单。"
                    />
                  </div>
                  <ToggleSwitch
                    checked={settings.allowQrBackfill}
                    onChange={() =>
                      updateSettings({ allowQrBackfill: !settings.allowQrBackfill })
                    }
                    ariaLabel="允许现场扫码补录"
                  />
                </div>
              </div>

              {/* 重复中奖策略（仅发奖类活动显示） */}
              {isPrizeEligible && (
                <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                  <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[14px] font-bold text-slate-900">重复中奖策略</span>
                      <HelpHint
                        align="left"
                        text="跟随全局：同步顶部「禁止重复中奖」总开关；不计入全局：本环节中奖不占用后续大奖资格；允许重复：本环节内可重复中奖。"
                      />
                    </div>
                    <span className="text-[13px] font-medium text-indigo-600">
                      全局：{globalNoRepeat ? '禁重' : '允许'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'inherit', label: '跟随全局' },
                        { id: 'exclude', label: '不计入全局' },
                        { id: 'allow', label: '允许重复' },
                      ] as Array<{ id: RepeatWinPolicy; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateSettings({ repeatWinPolicy: opt.id })}
                        className={`inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border text-[13px] font-medium whitespace-nowrap transition ${
                          settings.repeatWinPolicy === opt.id
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ==================== TAB 2: 玩法和奖品设计（通用抽奖轮次 + 各玩法专属设置） ==================== */}
          {activeTab === 'gameplay' && (
            <>
              {!isHorseRaceStage(stage) && !isRedPacketStage(stage) && (
              <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    <Gift className="h-4 w-4 text-red-500" />
                    <span className="text-[14px] font-bold text-slate-900">抽奖轮次</span>
                    <HelpHint
                      align="left"
                      text="每轮独立设置中奖人数、奖品名称与图片，供现场各互动环节按轮次开奖展示。"
                    />
                    <span className="ml-1 font-mono text-[13px] text-slate-600">
                      <strong className="text-[15px] font-bold text-slate-900">
                        {rollRounds.length}
                      </strong>{' '}
                      轮 ·{' '}
                      <strong className="text-[15px] font-bold text-red-600">
                        {totalRoundWinners}
                      </strong>{' '}
                      人
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewRoundLabel(`第 ${rollRounds.length + 1} 轮`);
                      setNewRoundPrizeName('');
                      setNewRoundCount(1);
                      setNewRoundImageUrl('');
                      setAddRoundOpen(true);
                    }}
                    className="inline-flex h-8 w-[104px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#4F46E5] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#4338CA]"
                  >
                    <Plus className="h-4 w-4" />
                    新增轮次
                  </button>
                </div>

                <div
                  className={`space-y-2.5 ${
                    rollRounds.length > 7 ? 'h-[476px] overflow-y-auto pr-1' : ''
                  }`}
                    >
                      {rollRounds.map((round, idx) => (
                        <div
                          key={round.id}
                          className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3"
                        >
                          <div className="flex flex-nowrap items-center gap-2">
                            <span className="inline-flex h-6 min-w-[26px] shrink-0 items-center justify-center rounded-md bg-red-500 font-mono text-[15px] font-bold leading-none text-white">
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={round.label}
                              onChange={(e) =>
                                handleUpdateRound(round.id, { label: e.target.value })
                              }
                              aria-label="轮次名称"
                              className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] font-semibold text-slate-900 outline-none focus:border-indigo-500"
                            />
                            {/* 本轮中奖人数（支持直接输入或点按加减） */}
                            <div
                              title="本轮中奖人数（可直接输入数字或点按加减）"
                              className="inline-flex h-8 w-[104px] shrink-0 items-center justify-between overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-indigo-500"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateRound(round.id, {
                                    winnerCount: Math.max(1, round.winnerCount - 1),
                                  })
                                }
                                aria-label="减少人数"
                                className="flex h-full w-7 shrink-0 cursor-pointer items-center justify-center text-slate-600 hover:bg-slate-50"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={999}
                                aria-label={`${round.label}中奖人数`}
                                value={winnerCountDrafts[round.id] ?? String(round.winnerCount)}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setWinnerCountDrafts((prev) => ({ ...prev, [round.id]: raw }));
                                  if (raw.trim() === '') return;
                                  const parsed = Math.floor(Number(raw));
                                  if (!Number.isNaN(parsed) && parsed >= 1) {
                                    handleUpdateRound(round.id, {
                                      winnerCount: Math.max(1, Math.min(999, parsed)),
                                    });
                                  }
                                }}
                                onBlur={() => {
                                  const raw = winnerCountDrafts[round.id];
                                  setWinnerCountDrafts((prev) => {
                                    const next = { ...prev };
                                    delete next[round.id];
                                    return next;
                                  });
                                  if (raw === undefined) return;
                                  const parsed = Math.floor(Number(raw));
                                  const safe = Number.isNaN(parsed) ? round.winnerCount : Math.max(1, Math.min(999, parsed));
                                  handleUpdateRound(round.id, { winnerCount: safe });
                                }}
                                onFocus={(e) => e.currentTarget.select()}
                                className="h-full w-full min-w-0 [appearance:textfield] bg-transparent text-center font-mono text-[14px] font-bold text-slate-900 tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateRound(round.id, {
                                    winnerCount: Math.min(999, round.winnerCount + 1),
                                  })
                                }
                                aria-label="增加人数"
                                className="flex h-full w-7 shrink-0 cursor-pointer items-center justify-center text-slate-600 hover:bg-slate-50"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <span className="shrink-0 text-[13px] text-slate-500">人</span>

                            {rollRounds.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteRoundId(round.id)}
                                title="删除轮次"
                                aria-label={`删除 ${round.label}`}
                                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="flex flex-nowrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => roundRowFileRefs.current[round.id]?.click()}
                              title="点击上传或更换本轮奖品图片"
                              className="group relative h-11 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-white"
                            >
                              <img
                                src={round.prizeImageUrl}
                                alt={round.prizeName}
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-slate-900/45 text-white opacity-0 transition group-hover:opacity-100">
                                <Upload className="h-3.5 w-3.5" />
                              </span>
                              <input
                                ref={(el) => {
                                  roundRowFileRefs.current[round.id] = el;
                                }}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  handleUploadPrizeImage(e.target.files?.[0], (url) =>
                                    handleUpdateRound(round.id, { prizeImageUrl: url })
                                  );
                                  e.currentTarget.value = '';
                                }}
                              />
                            </button>

                            <input
                              type="text"
                              value={round.prizeName}
                              onChange={(e) =>
                                handleUpdateRound(round.id, { prizeName: e.target.value })
                              }
                              placeholder="本轮奖品名称"
                              aria-label="本轮奖品名称"
                              className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] font-medium text-slate-900 outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>)}

              {isRedPacketStage(stage) ? (
                <RedPacketSettings value={settings.redPacketRounds}
                  onChange={redPacketRounds => updateSettings({ redPacketRounds })} />
              ) : isHorseRaceStage(stage) ? (
                <section className="space-y-4 rounded-xl bg-white p-4 text-sm text-slate-900">
                  <h3 className="font-bold">🏇 疯狂摇一摇赛马</h3>
                  <label className="flex justify-between">比赛时长（秒）
                    <input type="number" min={1} max={600} className="w-24 rounded border px-2"
                      value={settings.countdownSec} onChange={e => updateSettings({
                        countdownSec: Math.min(600, Math.max(1, Math.floor(+e.target.value))),
                      })} />
                  </label>
                  <label className="flex justify-between">获奖人数
                    <input type="number" min={1} className="w-24 rounded border px-2"
                      value={stage.quota} onChange={e => onUpdateStage(stage.uid, {
                        quota: Math.max(1, Math.floor(+e.target.value)),
                      })} />
                  </label>
                  <label className="flex justify-between">奖品名称
                    <input className="w-40 rounded border px-2" value={stage.prizeLevel}
                      onChange={e => onUpdateStage(stage.uid, { prizeLevel: e.target.value })} />
                  </label>
                  <p>发令倒数 3 秒。摇动手机或连点加速，次数相同的选手先达到该成绩者优先。</p>
                </section>
              ) : isRollingLottery ? (
                <>
                  {/* 滚动速度 */}
                  <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                    <div className="flex items-center gap-1.5">
                      <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                      <span className="text-[14px] font-bold text-slate-900">滚动速度</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'slow', label: '慢速' },
                          { id: 'medium', label: '标准' },
                          { id: 'fast', label: '极速' },
                        ] as Array<{ id: SpeedLevel; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateSettings({ scrollSpeed: opt.id })}
                          className={`inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border text-[13px] font-medium whitespace-nowrap transition ${
                            settings.scrollSpeed === opt.id
                              ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 现场流程控制 */}
                  <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      <span className="text-[14px] font-bold text-slate-900">现场流程控制</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-700">允许作废重抽（自动回补名额）</span>
                      <ToggleSwitch
                        checked={settings.allowVoidRedraw}
                        onChange={() =>
                          updateSettings({ allowVoidRedraw: !settings.allowVoidRedraw })
                        }
                        ariaLabel="允许作废重抽"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-700">结束后结果自动归档</span>
                      <ToggleSwitch
                        checked={settings.autoArchive}
                        onChange={() => updateSettings({ autoArchive: !settings.autoArchive })}
                        ariaLabel="结果自动归档"
                      />
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setResetConfirmOpen(true)}
                        className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50/70 text-[13px] font-semibold text-red-700 transition hover:bg-red-600 hover:text-white"
                      >
                        <RotateCcw className="h-4 w-4" />
                        一键重置本环节配置与数据
                      </button>
                    </div>
                  </div>
                </>
              ) : isNumberGuess ? (
                <>
                  {/* 数字竞猜抽奖：目标数字 & 小数开关 */}
                  <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                    <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                        <span className="text-[14px] font-bold text-slate-900">目标数字设置</span>
                        <HelpHint
                          align="left"
                          text="可选择提前预设目标数字，或选择「游戏中输入」在现场活动控制台实时录入目标数字后再开奖。"
                        />
                      </div>
                      <div className="inline-flex items-center gap-2">
                        <span className="text-[13px] font-medium text-slate-700">包含小数</span>
                        <ToggleSwitch
                          checked={Boolean(settings.guessAllowDecimal)}
                          onChange={() => {
                            const nextAllow = !settings.guessAllowDecimal;
                            const currentVal = settings.guessTargetNumber ?? '618';
                            const nextVal =
                              !nextAllow && currentVal.includes('.')
                                ? String(Math.round(Number(currentVal) || 0))
                                : currentVal;
                            updateSettings({
                              guessAllowDecimal: nextAllow,
                              guessTargetNumber: nextVal,
                            });
                          }}
                          ariaLabel="目标数字是否包含小数"
                        />
                      </div>
                    </div>

                    {/* 目标数字录入方式选择：预先输入 / 游戏中输入 */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'preset', label: '预先输入数字' },
                          { id: 'live', label: '游戏中输入' },
                        ] as const
                      ).map((mode) => {
                        const active = (settings.guessTargetMode ?? 'preset') === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => updateSettings({ guessTargetMode: mode.id })}
                            className={`h-8 cursor-pointer rounded-lg border text-[13px] font-semibold transition ${
                              active
                                ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-2xs'
                                : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-indigo-300 hover:text-slate-900'
                            }`}
                          >
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>

                    {(settings.guessTargetMode ?? 'preset') === 'preset' ? (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="guess-target-number"
                          className="block text-[13px] font-medium text-slate-700"
                        >
                          目标数字{settings.guessAllowDecimal ? '（支持小数）' : '（仅整数）'}
                        </label>
                        <input
                          id="guess-target-number"
                          type="number"
                          step={settings.guessAllowDecimal ? 'any' : '1'}
                          value={settings.guessTargetNumber ?? '618'}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (!settings.guessAllowDecimal && raw.includes('.')) {
                              updateSettings({ guessTargetNumber: raw.split('.')[0] });
                              return;
                            }
                            updateSettings({ guessTargetNumber: raw });
                          }}
                          placeholder={settings.guessAllowDecimal ? '例如：618.52' : '例如：618'}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 font-mono text-[15px] font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                        />
                      </div>
                    ) : (
                      <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/60 px-3 py-2 text-[12.5px] leading-relaxed text-indigo-900">
                        无需提前填数。活动开始后或停止收卷后，管理员可在「活动控制台」现场输入目标数字再开奖公布。
                      </div>
                    )}
                  </div>

                  {/* 允许玩家填写的数字数量 */}
                  <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      <span className="text-[14px] font-bold text-slate-900">玩家填写数量</span>
                      <HelpHint
                        align="left"
                        text="限制每位玩家在本环节最多可提交的数字个数。"
                      />
                    </div>

                    <div className="flex flex-nowrap items-center justify-between gap-3 whitespace-nowrap">
                      <span className="text-[13px] font-medium text-slate-700">
                        允许玩家填写的数字数量
                      </span>
                      <div className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white">
                        <button
                          type="button"
                          disabled={(settings.guessMaxDigitsPerPlayer ?? 1) <= 1}
                          onClick={() =>
                            updateSettings({
                              guessMaxDigitsPerPlayer: Math.max(
                                1,
                                (settings.guessMaxDigitsPerPlayer ?? 1) - 1
                              ),
                            })
                          }
                          className="flex h-full w-9 cursor-pointer items-center justify-center text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35"
                          aria-label="减少数字数量"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={settings.guessMaxDigitsPerPlayer ?? 1}
                          onChange={(e) => {
                            const n = parseInt(e.target.value, 10);
                            updateSettings({
                              guessMaxDigitsPerPlayer: Number.isFinite(n)
                                ? Math.max(1, Math.min(20, n))
                                : 1,
                            });
                          }}
                          aria-label="允许玩家填写的数字数量"
                          className="h-full w-14 border-x border-slate-200/70 bg-slate-50/80 text-center font-mono text-[15px] font-bold text-slate-900 outline-none"
                        />
                        <button
                          type="button"
                          disabled={(settings.guessMaxDigitsPerPlayer ?? 1) >= 20}
                          onClick={() =>
                            updateSettings({
                              guessMaxDigitsPerPlayer: Math.min(
                                20,
                                (settings.guessMaxDigitsPerPlayer ?? 1) + 1
                              ),
                            })
                          }
                          className="flex h-full w-9 cursor-pointer items-center justify-center text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35"
                          aria-label="增加数字数量"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 答题倒计时（获奖人数统一由上方「抽奖轮次」设定） */}
                  <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      <span className="text-[14px] font-bold text-slate-900">答题倒计时</span>
                      <HelpHint
                        align="left"
                        text="开始活动后启动倒计时，主屏随观众提交实时刷新收卷数与分布图。倒计时结束自动停止收卷，开奖人数由上方「抽奖轮次」中奖人数合计决定。"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between whitespace-nowrap">
                        <span className="text-[13px] font-medium text-slate-700">倒计时时长</span>
                        <span className="font-mono text-[15px] font-bold text-slate-900">
                          {settings.countdownSec} 秒
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[15, 30, 60, 90, 120].map((sec) => {
                          const active = settings.countdownSec === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => updateSettings({ countdownSec: sec })}
                              className={`inline-flex h-8 w-full cursor-pointer items-center justify-center rounded-lg border text-[13px] font-medium whitespace-nowrap transition ${
                                active
                                  ? 'border-[#4F46E5] bg-[#4F46E5] font-semibold text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                              }`}
                            >
                              {sec}秒
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="number"
                        min={5}
                        max={600}
                        value={settings.countdownSec}
                        onChange={(e) => {
                          const n = parseInt(e.target.value, 10);
                          updateSettings({
                            countdownSec: Number.isFinite(n) ? Math.max(5, Math.min(600, n)) : 30,
                          });
                        }}
                        aria-label="自定义倒计时秒数"
                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 font-mono text-[15px] font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </div>
                  </div>
                </>
              ) : null}
            </>
          )}

          {/* ==================== TAB 4: 显示设置 ==================== */}
          {activeTab === 'display' && (
            <>
              {/* 人员信息显示内容（滑块开关，支持全局一致滑块同步全部环节） */}
              <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[14px] font-bold text-slate-900">人员信息显示内容</span>
                    <HelpHint
                      align="left"
                      text="使用右侧滑块控制本环节大屏卡片展示的人员头像与字段内容（至少保留一个字段）；开启「全局一致」后将实时同步至本活动所有环节。"
                    />
                  </div>
                  {onApplyDisplaySettingsToAll && (
                    <div className="inline-flex shrink-0 items-center gap-2">
                      <span className="text-[12.5px] font-medium text-slate-600">全局一致</span>
                      <ToggleSwitch
                        checked={globalDisplaySync}
                        onChange={() => {
                          const next = !globalDisplaySync;
                          setGlobalDisplaySync(next);
                          if (next) {
                            onApplyDisplaySettingsToAll({
                              showAvatar: settings.showAvatar !== false,
                              displayFieldKeys: [...settings.displayFieldKeys],
                              winDisplayFieldKeys: [...settings.displayFieldKeys],
                              maskSensitiveFields: settings.maskSensitiveFields,
                            });
                          }
                        }}
                        ariaLabel="显示设置全局一致"
                      />
                    </div>
                  )}
                </div>

                {/* 人员头像滑块开关 */}
                <div className="flex flex-nowrap items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-slate-50/80 px-3 py-2 whitespace-nowrap">
                  <span className="font-medium text-slate-800">人员头像</span>
                  <ToggleSwitch
                    checked={settings.showAvatar !== false}
                    onChange={() =>
                      applyDisplayPatch({ showAvatar: !(settings.showAvatar !== false) })
                    }
                    ariaLabel="显示人员头像"
                  />
                </div>

                {/* 字段滑块开关列表 */}
                <div
                  className={`space-y-2 ${
                    roster.fields.length > 7 ? 'h-[260px] overflow-y-auto pr-1' : ''
                  }`}
                >
                  {roster.fields.map((f) => {
                    const shown = settings.displayFieldKeys.includes(f.key);
                    return (
                      <div
                        key={f.key}
                        className="flex flex-nowrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 whitespace-nowrap"
                      >
                        <span className="truncate font-medium text-slate-800">{f.label}</span>
                        <ToggleSwitch
                          checked={shown}
                          onChange={() => toggleDisplayFieldKey(f.key)}
                          ariaLabel={`显示${f.label}`}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="font-medium text-slate-700">敏感信息脱敏（如手机号中间四位隐藏）</span>
                  <ToggleSwitch
                    checked={settings.maskSensitiveFields}
                    onChange={() =>
                      applyDisplayPatch({ maskSensitiveFields: !settings.maskSensitiveFields })
                    }
                    ariaLabel="敏感信息脱敏"
                  />
                </div>
              </div>

              {/* 单张统一大屏展示预览图（活动与中奖共用同一显示内容） */}
              {(() => {
                const defaultNameKey =
                  roster.fields.find((f) => f.key === 'name')?.key ?? roster.fields[0]?.key ?? 'name';
                const effectiveFields = roster.fields.filter((f) =>
                  settings.displayFieldKeys.includes(f.key)
                );
                const fallbackFields = roster.fields.filter((f) => f.key === defaultNameKey);
                const shownFields = effectiveFields.length > 0 ? effectiveFields : fallbackFields;
                const showAvatar = settings.showAvatar !== false;

                const sampleMember = roster.members[0];
                const sampleValues: Record<string, string> = sampleMember?.values ?? {
                  name: '林知夏',
                  department: '产品设计部',
                  empNo: 'XR-0102',
                  phone: '13800138421',
                };
                const avatarText =
                  sampleMember?.avatarText || (sampleValues[defaultNameKey] || '林').slice(0, 1);

                return (
                  <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4">
                    <div className="flex items-center justify-between whitespace-nowrap">
                      <span className="text-[14px] font-bold text-slate-900">大屏展示预览图</span>
                      <span className="text-[13px] text-slate-500">实时联动上方字段</span>
                    </div>

                    <div className="flex flex-col items-center rounded-xl border border-slate-200/90 bg-gradient-to-br from-[#231445] via-[#341C5E] to-[#4A2044] px-5 py-6 text-center shadow-sm">
                      {showAvatar && (
                        <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-orange-400 to-rose-400 text-[18px] font-bold text-slate-950 shadow">
                          {avatarText}
                        </div>
                      )}

                      <div className="w-full space-y-1">
                        {shownFields.map((f, idx) => {
                          const rawVal = sampleValues[f.key] || `${f.label}示例`;
                          const val = formatRosterFieldValue(
                            rawVal,
                            Boolean(settings.maskSensitiveFields && f.masked)
                          );
                          return (
                            <div
                              key={f.key}
                              className={
                                idx === 0
                                  ? 'truncate text-[17px] font-bold text-white'
                                  : 'inline-block rounded bg-black/25 px-2.5 py-0.5 text-[13px] text-amber-100/90 mx-1'
                              }
                            >
                              {val}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>

        {/* Fixed Footer */}
        <div className="flex flex-nowrap items-center justify-between gap-3 border-t border-slate-200/70 bg-white px-5 py-3.5 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setExitConfirmOpen(true)}
            className="inline-flex h-9 w-[104px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
          >
            退出
          </button>

          <button
            type="button"
            onClick={onClose}
            className={`inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-[13px] font-semibold text-white transition hover:brightness-110 ${accentBg}`}
          >
            保存关闭
          </button>
        </div>

        {/* Exit Save Prompt Modal */}
        {exitConfirmOpen && (
          <div
            className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-900/45 p-5 backdrop-blur-[1px]"
            onClick={() => setExitConfirmOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="是否保存修改"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3.5">
                <h3 className="text-[15px] font-bold text-slate-900">是否保存？</h3>
                <button
                  type="button"
                  onClick={() => setExitConfirmOpen(false)}
                  aria-label="取消"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="px-5 py-4 text-[13px] leading-relaxed text-slate-600">
                退出前是否保存对「<strong className="font-semibold text-slate-900">{stage.name}</strong>」的当前修改？选择「不保存」将还原为打开编辑前的设置。
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setExitConfirmOpen(false)}
                  className="inline-flex h-8.5 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleDiscardAndExit}
                  className="inline-flex h-8.5 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-[13px] font-semibold text-rose-600 transition hover:bg-rose-600 hover:text-white"
                >
                  不保存
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExitConfirmOpen(false);
                    onClose();
                  }}
                  className="inline-flex h-8.5 cursor-pointer items-center justify-center rounded-lg bg-[#4F46E5] px-4 text-[13px] font-semibold text-white transition hover:bg-[#4338CA]"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Rule 9: Independent Viewport-Fixed Dialog for Adding Rolling Lottery Round */}
        {addRoundOpen && (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/45 p-5 backdrop-blur-[1px]"
            onClick={() => setAddRoundOpen(false)}
          >
            <form
              onSubmit={handleConfirmAddRound}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50 px-5 py-3.5">
                <h3 className="text-[15px] font-bold text-slate-900">新增抽奖轮次</h3>
                <button
                  type="button"
                  onClick={() => setAddRoundOpen(false)}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-4 p-5 text-[13px]">
                <div>
                  <label className="block font-semibold text-slate-700">轮次名称</label>
                  <input
                    type="text"
                    required
                    value={newRoundLabel}
                    onChange={(e) => setNewRoundLabel(e.target.value)}
                    placeholder={`例如：第 ${rollRounds.length + 1} 轮`}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-[13px] outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">本轮奖品名称</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={newRoundPrizeName}
                    onChange={(e) => setNewRoundPrizeName(e.target.value)}
                    placeholder="例如：特等奖 · iPhone 17 Pro"
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-[13px] outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">奖品图片（选填）</label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => addRoundFileRef.current?.click()}
                      className="flex h-16 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50/80 text-indigo-600 transition hover:border-[#4F46E5]"
                    >
                      {newRoundImageUrl ? (
                        <img
                          src={newRoundImageUrl}
                          alt="奖品预览"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Upload className="h-5 w-5" />
                      )}
                    </button>
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => addRoundFileRef.current?.click()}
                        className="inline-flex h-8 w-[108px] cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-900 hover:bg-slate-50"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {newRoundImageUrl ? '更换图片' : '上传图片'}
                      </button>
                      {newRoundImageUrl && (
                        <button
                          type="button"
                          onClick={() => setNewRoundImageUrl('')}
                          className="text-left text-[13px] text-slate-500 hover:text-red-600"
                        >
                          清除图片
                        </button>
                      )}
                    </div>
                    <input
                      ref={addRoundFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadPrizeImage(e.target.files?.[0], setNewRoundImageUrl);
                        e.currentTarget.value = '';
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">
                    中奖人数（大屏同步滚动对应人数）
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={newRoundCount}
                    onChange={(e) =>
                      setNewRoundCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                    }
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-[15px] font-semibold outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setAddRoundOpen(false)}
                  className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg bg-[#4F46E5] text-[13px] font-semibold text-white hover:bg-[#4338CA]"
                >
                  确认新增
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Rule 9: Independent Viewport-Fixed Dialog for Adding Announcement */}
        {announcementModalOpen && (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/45 p-5 backdrop-blur-[1px]"
            onClick={() => setAnnouncementModalOpen(false)}
          >
            <form
              onSubmit={handleAddAnnouncement}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[380px] overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50 px-5 py-3.5">
                <h3 className="text-[15px] font-bold text-emerald-950">新增公告轮播文案</h3>
                <button
                  type="button"
                  onClick={() => setAnnouncementModalOpen(false)}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5">
                <textarea
                  rows={3}
                  required
                  autoFocus
                  value={newAnnouncement}
                  onChange={(e) => setNewAnnouncement(e.target.value)}
                  placeholder="请输入需要在副屏滚动播报的公告内容..."
                  className="w-full resize-none rounded-lg border border-emerald-200 px-3 py-2 text-[13px] outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setAnnouncementModalOpen(false)}
                  className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg bg-emerald-600 text-[13px] font-semibold text-white hover:bg-emerald-700"
                >
                  确认添加
                </button>
              </div>
            </form>
          </div>
        )}
      </aside>

      {/* Rule 10: Reset stage confirmation modal */}
      <ConfirmDeleteModal
        open={resetConfirmOpen}
        title="重置本环节配置"
        targetName={stage.name}
        description="将恢复本环节的默认参数与关联设置，不影响全局奖品库与其他环节。"
        confirmLabel="确认重置"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={handleResetStageData}
      />

      {/* Rule 10: Delete round confirmation modal */}
      <ConfirmDeleteModal
        open={Boolean(pendingDeleteRoundId)}
        title="删除抽奖轮次"
        targetName={rollRounds.find((r) => r.id === pendingDeleteRoundId)?.label ?? ''}
        description="删除后该轮次的奖品与中奖人数配置将移除。"
        onCancel={() => setPendingDeleteRoundId(null)}
        onConfirm={handleConfirmDeleteRound}
      />

      {/* Rule 10: Delete announcement confirmation modal */}
      <ConfirmDeleteModal
        open={pendingDeleteNoticeIdx !== null}
        title="删除公告文案"
        targetName={
          pendingDeleteNoticeIdx !== null
            ? settings.announcements[pendingDeleteNoticeIdx] ?? ''
            : ''
        }
        description="删除后该条公告将不再在副屏轮播。"
        onCancel={() => setPendingDeleteNoticeIdx(null)}
        onConfirm={() => {
          if (pendingDeleteNoticeIdx === null) return;
          updateSettings({
            announcements: settings.announcements.filter((_, i) => i !== pendingDeleteNoticeIdx),
          });
          setPendingDeleteNoticeIdx(null);
        }}
      />
    </div>
  );
};
