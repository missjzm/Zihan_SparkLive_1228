import React, { useState, useRef, useMemo, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  Download,
  Upload,
  FileSpreadsheet,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  UserPlus,
  SlidersHorizontal,
  QrCode,
  ShieldCheck,
  Users,
  KeyRound,
  Copy,
  RefreshCw,
  Check,
  Lock,
  X,
} from 'lucide-react';
import {
  ParticipantRecord,
  RosterConfig,
  RosterFieldDef,
  RosterJoinMode,
  ScanAuthMode,
  createDefaultScanJoinConfig,
} from '../../types/studio';
import {
  downloadRosterTemplateExcel,
  exportCurrentRosterExcel,
  formatRosterFieldValue,
  parseUploadedRosterFile,
} from '../../utils/rosterExcel';
import { HelpHint } from './HelpHint';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

type RosterSubTab = 'entry' | 'directory';

interface RosterManagementWorkspaceProps {
  projectTitle: string;
  projectId: string;
  flush: () => Promise<void>;
  roster: RosterConfig;
  locked?: boolean;
  onUpdateRoster: (next: RosterConfig) => void;
  onOpenPublishTab?: () => void;
}

/** Rule 7: Date-only formatting (YYYY-MM-DD) */
function formatDateOnly(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const RosterManagementWorkspace: React.FC<RosterManagementWorkspaceProps> = ({
  projectTitle,
  projectId,
  flush,
  roster,
  locked = false,
  onUpdateRoster,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<RosterSubTab, HTMLElement | null>>({
    entry: null,
    directory: null,
  });
  const navBtnRefs = useRef<Record<RosterSubTab, HTMLButtonElement | null>>({
    entry: null,
    directory: null,
  });
  const scrollLockUntilRef = useRef<number>(0);
  const [subTab, setSubTab] = useState<RosterSubTab>('entry');
  const [navIndicator, setNavIndicator] = useState<{ top: number; height: number; ready: boolean }>({
    top: 0,
    height: 0,
    ready: false,
  });
  const [excelSearch, setExcelSearch] = useState('');
  const [wechatSearch, setWechatSearch] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Independent floating overlays (Rule 9)
  const [fieldDrawerOpen, setFieldDrawerOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addFieldOpen, setAddFieldOpen] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<{
    title: string;
    targetName: string;
    description: string;
    confirmLabel?: string;
    onConfirm: () => void;
  } | null>(null);

  // Import status banner
  const [importNotice, setImportNotice] = useState<{
    type: 'success' | 'error';
    message: string;
    detail?: string;
  } | null>(null);

  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [codeCopied, setCodeCopied] = useState(false);

  const scanConfig = roster.scanJoinConfig ?? createDefaultScanJoinConfig();
  const wechatMembers = roster.wechatMembers ?? [];
  const activeQuestions = scanConfig.requireQuestions ? scanConfig.questions : [];
  const joinMode: RosterJoinMode =
    roster.joinMode ?? (roster.scanJoinConfig?.enabled ? 'both' : 'excel');
  const eventJoinCode = roster.eventJoinCode || 'XR2027';

  const handleSelectJoinMode = (mode: RosterJoinMode) => {
    if (locked) return;
    const allowScan = mode === 'wechat' || mode === 'both' || mode === 'code';
    onUpdateRoster({
      ...roster,
      joinMode: mode,
      eventJoinCode: mode === 'code' ? eventJoinCode : roster.eventJoinCode,
      allowWeChatScanJoin: allowScan,
      scanJoinConfig: {
        ...scanConfig,
        enabled: allowScan,
      },
    });
  };

  const generateRandomCode = () => {
    if (locked) return;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 6; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    onUpdateRoster({ ...roster, eventJoinCode: out });
  };

  const updateScanConfig = (patch: Partial<typeof scanConfig>) => {
    if (locked) return;
    onUpdateRoster({
      ...roster,
      scanJoinConfig: {
        ...scanConfig,
        ...patch,
      },
    });
  };

  const activeLimitSummary = (() => {
    const parts: string[] = [];
    if (scanConfig.requireNickname) parts.push('需设昵称');
    if (scanConfig.authMode === 'password') parts.push('特定密码验证');
    else if (scanConfig.authMode === 'field') {
      const fLabel =
        roster.fields.find((f) => f.key === scanConfig.authFieldKey)?.label ?? '模板字段';
      parts.push(`校验「${fLabel}」`);
    }
    return parts.length > 0 ? parts.join(' · ') : '无参加限制';
  })();

  const handleCopyCode = () => {
    try {
      void navigator.clipboard?.writeText(eventJoinCode);
    } catch {
      // ignore clipboard errors
    }
    setCodeCopied(true);
    window.setTimeout(() => setCodeCopied(false), 1800);
  };

  const JOIN_MODE_OPTIONS = [
    {
      id: 'excel' as RosterJoinMode,
      title: '上传人员名单',
      count: roster.members.length,
      cardActive: 'border-[#4F46E5] bg-indigo-50/55 ring-1 ring-[#4F46E5]/20 shadow-xs',
      badgeActive: 'bg-[#4F46E5] text-white',
      iconBg: 'bg-[#4F46E5] text-white',
      countClass: 'text-[#4F46E5]',
      pillClass: 'border-indigo-200/80 bg-indigo-50 text-[#4F46E5]',
      icon: FileSpreadsheet,
    },
    {
      id: 'wechat' as RosterJoinMode,
      title: '微信扫码进入',
      count: wechatMembers.length,
      cardActive: 'border-[#4F46E5] bg-indigo-50/55 ring-1 ring-[#4F46E5]/20 shadow-xs',
      badgeActive: 'bg-[#4F46E5] text-white',
      iconBg: 'bg-[#4F46E5] text-white',
      countClass: 'text-[#4F46E5]',
      pillClass: 'border-indigo-200/80 bg-indigo-50 text-[#4F46E5]',
      icon: QrCode,
    },
    {
      id: 'code' as RosterJoinMode,
      title: '活动码进入',
      count: wechatMembers.length,
      cardActive: 'border-[#4F46E5] bg-indigo-50/55 ring-1 ring-[#4F46E5]/20 shadow-xs',
      badgeActive: 'bg-[#4F46E5] text-white',
      iconBg: 'bg-[#4F46E5] text-white',
      countClass: 'text-[#4F46E5]',
      pillClass: 'border-indigo-200/80 bg-indigo-50 text-[#4F46E5]',
      icon: KeyRound,
    },
    {
      id: 'both' as RosterJoinMode,
      title: '名单+微信扫码',
      count: roster.members.length + wechatMembers.length,
      cardActive: 'border-[#4F46E5] bg-indigo-50/55 ring-1 ring-[#4F46E5]/20 shadow-xs',
      badgeActive: 'bg-[#4F46E5] text-white',
      iconBg: 'bg-[#4F46E5] text-white',
      countClass: 'text-[#4F46E5]',
      pillClass: 'border-indigo-200/80 bg-indigo-50 text-[#4F46E5]',
      icon: Users,
    },
  ];
  const currentModeMeta =
    JOIN_MODE_OPTIONS.find((m) => m.id === joinMode) ?? JOIN_MODE_OPTIONS[0];
  const CurrentModeIcon = currentModeMeta.icon;
  const showExcelSection = joinMode === 'excel' || joinMode === 'both';
  const showWeChatSection = joinMode === 'wechat' || joinMode === 'both' || joinMode === 'code';

  const scrollToSection = useCallback((id: RosterSubTab) => {
    setSubTab(id);
    scrollLockUntilRef.current = Date.now() + 550;
    const container = scrollContainerRef.current;
    const target = sectionRefs.current[id];
    if (!container || !target) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const top = container.scrollTop + (targetRect.top - containerRect.top) - 20;
    container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const order: RosterSubTab[] = ['entry', 'directory'];
    const handleScroll = () => {
      if (Date.now() < scrollLockUntilRef.current) return;
      const { scrollTop, clientHeight, scrollHeight } = container;
      if (scrollTop + clientHeight >= scrollHeight - 28) {
        setSubTab('directory');
        return;
      }
      const containerTop = container.getBoundingClientRect().top;
      let current: RosterSubTab = 'entry';
      for (const id of order) {
        const el = sectionRefs.current[id];
        if (!el) continue;
        const relTop = el.getBoundingClientRect().top - containerTop;
        if (relTop <= 132) {
          current = id;
        }
      }
      setSubTab(current);
    };
    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  useLayoutEffect(() => {
    const el = navBtnRefs.current[subTab];
    if (!el) return;
    setNavIndicator({ top: el.offsetTop, height: el.offsetHeight, ready: true });
  }, [subTab, joinMode, roster.members.length, wechatMembers.length]);

  const handleFileSelected = async (file: File | undefined) => {
    if (locked || !file) return;
    try {
      const parsed = await parseUploadedRosterFile(file, roster.fields);
      onUpdateRoster({
        ...parsed.roster,
        joinMode: roster.joinMode,
        eventJoinCode: roster.eventJoinCode,
        wechatMembers: roster.wechatMembers,
        scanJoinConfig: roster.scanJoinConfig,
      });
      scrollToSection('directory');
      setImportNotice({
        type: 'success',
        message: `已导入「${file.name}」，生成 ${parsed.roster.fields.length} 列预览表格、共 ${parsed.stats.importedCount} 人`,
        detail:
          parsed.stats.skippedEmptyRows > 0
            ? `已自动忽略 ${parsed.stats.skippedEmptyRows} 行空数据；后续抽奖将从 Excel 名单及扫码名单中选人。`
            : '已按 Excel 表头生成专属预览表格。',
      });
      setExcelSearch('');
    } catch (err) {
      setImportNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Excel 解析失败，请检查文件格式',
      });
    }
  };

  const toggleFieldFlag = (key: string, flag: 'showInActivity' | 'showOnWin') => {
    if (locked) return;
    const activeCount = roster.fields.filter((f) => f[flag]).length;
    const target = roster.fields.find((f) => f.key === key);
    if (!target) return;
    if (target[flag] && activeCount <= 1) return;

    onUpdateRoster({
      ...roster,
      fields: roster.fields.map((f) => (f.key === key ? { ...f, [flag]: !f[flag] } : f)),
    });
  };

  const handleAddCustomField = (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const label = newFieldLabel.trim();
    if (!label) return;
    if (roster.fields.some((f) => f.label === label)) {
      setImportNotice({ type: 'error', message: `列「${label}」已存在` });
      return;
    }

    const key = `custom_${label.replace(/\s+/g, '_')}_${Date.now().toString(36).slice(-3)}`;
    const newField: RosterFieldDef = {
      key,
      label,
      isBuiltIn: false,
      showInActivity: true,
      showOnWin: true,
    };
    onUpdateRoster({
      ...roster,
      fields: [...roster.fields, newField],
    });
    setNewFieldLabel('');
    setAddFieldOpen(false);
  };

  const handleDeleteCustomField = (key: string) => {
    if (locked) return;
    const field = roster.fields.find((f) => f.key === key);
    if (!field) return;
    setPendingDelete({
      title: '删除自定义列',
      targetName: field.label,
      description: '删除后该列将从 Excel 预览表格及字段显示配置中移除。',
      onConfirm: () => {
        onUpdateRoster({
          ...roster,
          fields: roster.fields.filter((f) => f.key !== key),
        });
      },
    });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const firstKey = roster.fields[0]?.key || 'name';
    const primaryName = (draftValues.name || draftValues[firstKey] || '').trim();
    if (!primaryName) return;

    const values: Record<string, string> = {};
    roster.fields.forEach((f) => {
      values[f.key] = (draftValues[f.key] || '').trim();
    });
    if (!values.name) values.name = primaryName;

    const nextMember: ParticipantRecord = {
      id: `m-${Date.now().toString(36)}`,
      avatarText: primaryName[0] || '员',
      values,
    };

    onUpdateRoster({
      ...roster,
      members: [nextMember, ...roster.members],
    });
    setDraftValues({});
    setAddMemberOpen(false);
  };

  const handleRemoveMember = (id: string) => {
    if (locked) return;
    const member = roster.members.find((m) => m.id === id);
    if (!member) return;
    const displayName =
      member.values.name || member.values[roster.fields[0]?.key] || member.avatarText || '该人员';
    setPendingDelete({
      title: '删除 Excel 名单人员',
      targetName: displayName,
      description: '删除后该人员将不再参与后续抽奖。',
      onConfirm: () => {
        onUpdateRoster({
          ...roster,
          members: roster.members.filter((m) => m.id !== id),
        });
      },
    });
  };

  const handleClearExcelRoster = () => {
    if (locked) return;
    setPendingDelete({
      title: '清空 Excel 名单',
      targetName: `${roster.members.length} 条记录`,
      description: '仅清空 Excel 上传表格内的人员（保留表头列及小程序扫码名单）。',
      confirmLabel: '确认清空',
      onConfirm: () => {
        onUpdateRoster({
          ...roster,
          members: [],
        });
      },
    });
  };

  const handleRemoveWeChatMember = (id: string) => {
    if (locked) return;
    const target = wechatMembers.find((w) => w.id === id);
    if (!target) return;
    setPendingDelete({
      title: '移除扫码加入人员',
      targetName: target.nickname,
      description: '移除后该微信用户将不再出现在扫码加入名单及抽奖池中。',
      onConfirm: () => {
        onUpdateRoster({
          ...roster,
          wechatMembers: wechatMembers.filter((w) => w.id !== id),
        });
      },
    });
  };

  const handleClearWeChatRoster = () => {
    if (locked) return;
    setPendingDelete({
      title: '清空扫码加入名单',
      targetName: `${wechatMembers.length} 位微信用户`,
      description: '仅清空小程序扫码加入表格，不影响上方 Excel 上传名单。',
      confirmLabel: '确认清空',
      onConfirm: () => {
        onUpdateRoster({
          ...roster,
          wechatMembers: [],
        });
      },
    });
  };

  const handleUpdateCell = (memberId: string, fieldKey: string, val: string) => {
    if (locked) return;
    onUpdateRoster({
      ...roster,
      members: roster.members.map((m) =>
        m.id === memberId
          ? {
              ...m,
              avatarText: fieldKey === 'name' && val.trim() ? val.trim()[0] : m.avatarText,
              values: { ...m.values, [fieldKey]: val },
            }
          : m
      ),
    });
  };

  const filteredExcelMembers = useMemo(() => {
    const q = excelSearch.trim().toLowerCase();
    if (!q) return roster.members;
    return roster.members.filter((m) =>
      roster.fields.some((f) => (m.values[f.key] || '').toLowerCase().includes(q))
    );
  }, [roster.members, roster.fields, excelSearch]);

  const filteredWeChatMembers = useMemo(() => {
    const q = wechatSearch.trim().toLowerCase();
    if (!q) return wechatMembers;
    return wechatMembers.filter(
      (w) =>
        w.nickname.toLowerCase().includes(q) ||
        w.openId.toLowerCase().includes(q) ||
        Object.values(w.answers).some((a) => a.toLowerCase().includes(q))
    );
  }, [wechatMembers, wechatSearch]);

  const activityFields = roster.fields.filter((f) => f.showInActivity);
  const winFields = roster.fields.filter((f) => f.showOnWin);
  const previewPerson = roster.members[0];
  const importDate = formatDateOnly(roster.lastImportAt);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDraggingFile(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void handleFileSelected(file);
      }}
      className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row"
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.csv"
        className="hidden"
        onChange={(e) => {
          void handleFileSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* LEFT SIDEBAR: 人员管理二级锚点导航（随主页面滚动联动滑动） */}
      <aside className="flex w-full shrink-0 flex-col border-b border-slate-200/90 bg-[#F8F9FC] lg:w-[272px] lg:border-r lg:border-b-0">
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/85 px-4 whitespace-nowrap">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
              <Users className="h-3.5 w-3.5" />
            </span>
            <span className="truncate text-[14px] font-bold tracking-tight text-slate-900">
              人员管理
            </span>
            <HelpHint
              align="left"
              text="点击子菜单可快速定位至对应区域，向下滚动右侧内容时左侧导航将自动联动跟随。"
            />
          </div>
          {locked && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
              <Lock className="h-2.5 w-2.5" />
              已锁定
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <nav aria-label="人员管理分区导航" className="relative flex flex-col gap-2">
            {/* Gliding active highlight card that follows page scroll smoothly */}
            <div
              aria-hidden="true"
              style={{
                transform: `translateY(${navIndicator.top}px)`,
                height: navIndicator.height,
                opacity: navIndicator.ready ? 1 : 0,
              }}
              className="pointer-events-none absolute right-0 left-0 z-0 rounded-xl border border-[#4F46E5]/35 bg-white shadow-xs ring-1 ring-[#4F46E5]/15 transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              <span className="absolute top-1/2 left-0 h-7 w-1 -translate-y-1/2 rounded-r-full bg-[#4F46E5]" />
            </div>

            {(
              [
                {
                  id: 'entry' as RosterSubTab,
                  step: 1,
                  title: '设置活动参与方式',
                  sub: `当前：${currentModeMeta.title}`,
                  badge: undefined,
                },
                {
                  id: 'directory' as RosterSubTab,
                  step: 2,
                  title: '录入活动人员',
                  sub:
                    showExcelSection && showWeChatSection
                      ? `Excel ${roster.members.length} · 扫码 ${wechatMembers.length}`
                      : showExcelSection
                        ? 'Excel 导入与手动维护'
                        : '扫码与活动码加入记录',
                  badge: `${currentModeMeta.count} 人`,
                },
              ]
            ).map((item) => {
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    navBtnRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`relative z-10 flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-colors duration-200 ${
                    active
                      ? 'border-transparent bg-transparent'
                      : 'border-transparent bg-transparent hover:bg-white/65'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[13px] font-bold transition-colors duration-200 ${
                        active ? 'bg-[#4F46E5] text-white shadow-2xs' : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {item.step}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`truncate text-[13.5px] font-bold transition-colors ${
                          active ? 'text-[#4F46E5]' : 'text-slate-800'
                        }`}
                      >
                        {item.title}
                      </div>
                      <div className="mt-0.5 truncate text-[12px] text-slate-500">{item.sub}</div>
                    </div>
                  </div>
                  {item.badge && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11.5px] font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-indigo-50 text-[#4F46E5]'
                          : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* RIGHT MAIN AREA: Unified Single-Page Scroll Container */}
      <div
        ref={scrollContainerRef}
        className="min-h-0 min-w-0 flex-1 overflow-y-auto scroll-smooth px-6 py-5 sm:px-9"
      >
      <div className="mx-auto max-w-6xl space-y-10 pb-24">
        {/* Global Page Title + Active Mode Pill + Total Headcount */}
        <div className="flex flex-nowrap items-start justify-between gap-4 border-b border-slate-200/90 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[24px] font-bold tracking-tight leading-tight text-slate-900">
                人员管理
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-semibold whitespace-nowrap ${currentModeMeta.pillClass}`}
              >
                <CurrentModeIcon className="h-3.5 w-3.5 shrink-0" />
                <span>当前方式：{currentModeMeta.title}</span>
              </span>
            </div>
            {locked && (
              <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[13px] font-semibold text-amber-900">
                <Lock className="h-4 w-4 shrink-0 text-amber-600" />
                <span>活动已发布（正在进行），人员管理已统一锁定；如需修改请先在「发布活动」退回编辑。</span>
              </div>
            )}
          </div>

          <div className="inline-flex shrink-0 items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-4 py-2 whitespace-nowrap shadow-2xs">
            <Users className="h-4 w-4 shrink-0 text-[#4F46E5]" />
            <span className="text-[13px] font-medium text-slate-600">总人数</span>
            <strong className="font-mono text-[20px] font-bold leading-none text-slate-900">
              {currentModeMeta.count}
            </strong>
            <span className="text-[13px] text-slate-500">人</span>
          </div>
        </div>

        {/* ============================================================
            SECTION 1: 设置活动参与方式
        ============================================================ */}
        <section
          ref={(el) => {
            sectionRefs.current.entry = el;
          }}
          id="roster-section-entry"
          className="scroll-mt-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[13px] font-bold transition-colors ${
                  subTab === 'entry'
                    ? 'bg-[#4F46E5] text-white shadow-2xs'
                    : 'bg-indigo-50 text-[#4F46E5]'
                }`}
              >
                1
              </span>
              <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                设置活动参与方式
              </h2>
            </div>
          </div>

          {/* Unified Single Card: 4 Join Modes + Contextual Inline Settings */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
            <div className="p-3.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {JOIN_MODE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = joinMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={locked}
                      onClick={() => handleSelectJoinMode(opt.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition ${
                        locked ? 'cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        active
                          ? opt.cardActive
                          : locked
                            ? 'border-slate-200 bg-slate-100/70 opacity-55'
                            : 'border-slate-200/85 bg-white hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            active ? opt.iconBg : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="flex min-w-0 items-center gap-1.5 text-[13.5px] font-bold text-slate-900 whitespace-nowrap">
                          <span className="truncate">{opt.title}</span>
                          {active && locked && (
                            <Lock className="h-3 w-3 shrink-0 text-amber-600" />
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 whitespace-nowrap font-mono">
                        <strong className={`text-[15px] font-bold ${active ? opt.countClass : 'text-slate-700'}`}>
                          {opt.count}
                        </strong>
                        <span className="ml-0.5 text-[12px] text-slate-500">人</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Event Code Settings Strip (when joinMode === 'code') */}
            {joinMode === 'code' && (
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[#4F46E5]">
                    <KeyRound className="h-4 w-4" />
                  </span>
                  <h3 className="text-[14px] font-bold text-slate-900 whitespace-nowrap">
                    专属活动代码设置
                  </h3>
                </div>

                <div className="flex shrink-0 flex-nowrap items-center gap-2.5 whitespace-nowrap">
                  <input
                    type="text"
                    maxLength={12}
                    disabled={locked}
                    value={eventJoinCode}
                    onChange={(e) => {
                      if (locked) return;
                      onUpdateRoster({
                        ...roster,
                        eventJoinCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                      });
                    }}
                    aria-label="专属活动代码"
                    placeholder="输入活动码"
                    className="h-9 w-[152px] rounded-lg border border-indigo-200 bg-white px-3 text-center font-mono text-[16px] font-bold tracking-[0.18em] text-slate-900 outline-none focus:border-indigo-500 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                  />

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex h-9 w-[108px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] text-[13px] font-semibold text-white transition hover:bg-[#4338CA]"
                  >
                    {codeCopied ? (
                      <>
                        <Check className="h-4 w-4" />
                        已复制
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        复制活动码
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={locked}
                    onClick={generateRandomCode}
                    className="inline-flex h-9 w-[104px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    随机生成
                  </button>
                </div>
              </div>
            )}

            {/* Inline Scan Entry Verification Strip (when joinMode === 'wechat' || 'both') */}
            {(joinMode === 'wechat' || joinMode === 'both') && (
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <h3 className="text-[14px] font-bold text-slate-900 whitespace-nowrap">
                      扫码入场核验门槛
                    </h3>
                  </div>

                  <span className="hidden h-5 w-px bg-slate-200 sm:block" />

                  {/* Inline Nickname Toggle */}
                  <label
                    className={`inline-flex items-center gap-2 text-[13px] font-medium text-slate-700 whitespace-nowrap select-none ${
                      locked ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'
                    }`}
                  >
                    <span>需设置昵称</span>
                    <button
                      type="button"
                      role="switch"
                      disabled={locked}
                      aria-checked={Boolean(scanConfig.requireNickname)}
                      onClick={() => updateScanConfig({ requireNickname: !scanConfig.requireNickname })}
                      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed ${
                        scanConfig.requireNickname ? 'bg-[#4F46E5]' : 'bg-slate-300'
                      } ${locked ? '' : 'cursor-pointer'}`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-2xs transition-transform ${
                          scanConfig.requireNickname ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </label>

                  <span className="hidden h-5 w-px bg-slate-200 sm:block" />

                  {/* Inline Auth Mode Segmented Control */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-slate-700 whitespace-nowrap">
                      身份认证
                    </span>
                    <div className="inline-flex rounded-lg bg-slate-200/65 p-0.5 text-[12.5px] font-medium">
                      {(
                        [
                          { id: 'none', label: '无需认证' },
                          { id: 'password', label: '特定密码' },
                          { id: 'field', label: '名单字段核验' },
                        ] as Array<{ id: ScanAuthMode; label: string }>
                      ).map((opt) => {
                        const active = (scanConfig.authMode ?? 'none') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={locked}
                            onClick={() =>
                              updateScanConfig({
                                authMode: opt.id,
                                authPassword: opt.id === 'password' ? scanConfig.authPassword ?? '' : '',
                                authFieldKey:
                                  opt.id === 'field'
                                    ? scanConfig.authFieldKey || roster.fields[0]?.key || 'empNo'
                                    : undefined,
                              })
                            }
                            className={`cursor-pointer rounded-md px-2.5 py-1 whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-55 ${
                              active
                                ? 'bg-white font-semibold text-[#4F46E5] shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {scanConfig.authMode === 'password' && (
                      <input
                        type="text"
                        disabled={locked}
                        value={scanConfig.authPassword ?? ''}
                        onChange={(e) => updateScanConfig({ authPassword: e.target.value })}
                        placeholder="输入准入密码，如 202788"
                        aria-label="准入密码"
                        className="h-8 w-[180px] rounded-lg border border-indigo-200 bg-white px-2.5 font-mono text-[13px] text-slate-900 placeholder:font-sans placeholder:text-slate-400 outline-none focus:border-indigo-500 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100"
                      />
                    )}

                    {scanConfig.authMode === 'field' && (
                      <select
                        disabled={locked}
                        aria-label="选择名单验证字段"
                        value={scanConfig.authFieldKey || roster.fields[0]?.key || 'empNo'}
                        onChange={(e) => updateScanConfig({ authFieldKey: e.target.value })}
                        className="h-8 cursor-pointer rounded-lg border border-indigo-200 bg-white px-2.5 text-[12.5px] font-medium text-slate-900 outline-none focus:border-indigo-500 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100"
                      >
                        {roster.fields.map((f) => (
                          <option key={f.key} value={f.key}>
                            核验列：{f.label}
                            {!f.isBuiltIn ? '（自定义）' : ''}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ============================================================
            SECTION 2: 录入活动人员
        ============================================================ */}
        <section
          ref={(el) => {
            sectionRefs.current.directory = el;
          }}
          id="roster-section-directory"
          className="scroll-mt-5 space-y-4 border-t border-slate-200/80 pt-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[13px] font-bold transition-colors ${
                  subTab === 'directory'
                    ? 'bg-[#4F46E5] text-white shadow-2xs'
                    : 'bg-indigo-50 text-[#4F46E5]'
                }`}
              >
                2
              </span>
              <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                录入活动人员
              </h2>
            </div>

            {/* Excel Toolbar Buttons */}
            {showExcelSection && (
              <div className="flex flex-wrap items-center gap-2 whitespace-nowrap">
                <button
                  type="button"
                  onClick={downloadRosterTemplateExcel}
                  className="inline-flex h-8.5 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12.5px] font-medium whitespace-nowrap text-slate-800 transition hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5 text-indigo-600" />
                  下载模板
                </button>

                <button
                  type="button"
                  disabled={locked}
                  onClick={() => !locked && fileInputRef.current?.click()}
                  title={locked ? '活动正在进行中，不可重新上传名单' : undefined}
                  className="inline-flex h-8.5 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] px-3.5 text-[12.5px] font-semibold whitespace-nowrap text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                >
                  <Upload className="h-3.5 w-3.5 text-white" />
                  上传 Excel
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await flush();
                      await exportCurrentRosterExcel(projectTitle, projectId);
                    } catch (err) {
                      setImportNotice({ type: 'error', message: err instanceof Error ? err.message : '导出失败' });
                    }
                  }}
                  className="inline-flex h-8.5 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12.5px] font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  导出名单
                </button>
              </div>
            )}
          </div>

          {/* Drag-and-drop notice */}
          {isDraggingFile && (
            <div className="rounded-xl border-2 border-dashed border-[#4F46E5] bg-indigo-50 py-6 text-center text-sm font-semibold text-slate-900">
              松开鼠标即可按 Excel 表头自动生成抽奖人员预览表格
            </div>
          )}

          {/* Import Toast Banner */}
          {importNotice && (
            <div
              className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] ${
                importNotice.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {importNotice.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                )}
                <div>
                  <div className="font-semibold">{importNotice.message}</div>
                  {importNotice.detail && (
                    <div className="mt-0.5 text-[13px] opacity-85">{importNotice.detail}</div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setImportNotice(null)}
                className="cursor-pointer rounded p-1 opacity-60 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* TABLE 1: Excel 上传名单 */}
          {showExcelSection && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex flex-nowrap items-center justify-between gap-3 whitespace-nowrap">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#4F46E5] text-white">
                    <FileSpreadsheet className="h-4 w-4" />
                  </span>
                  <h3 className="text-[15px] font-bold text-slate-900">Excel 上传名单</h3>
                  <span className="truncate rounded-md border border-slate-200/70 bg-slate-50/80 px-2.5 py-0.5 text-[13px] font-medium text-indigo-700">
                    {roster.lastImportFileName || '默认示例表格'}
                  </span>
                  <span className="text-[13px] text-slate-500">
                    {roster.fields.length} 列{importDate ? ` · 更新 ${importDate}` : ''}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="relative w-[220px]">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={excelSearch}
                      onChange={(e) => setExcelSearch(e.target.value)}
                      placeholder="搜索 Excel 名单..."
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/80 pr-3 pl-8 text-[13px] text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => !locked && setAddMemberOpen(true)}
                    className="inline-flex h-9 w-[112px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-indigo-50/60 text-[13px] font-semibold whitespace-nowrap text-[#4F46E5] transition hover:bg-[#4F46E5] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <UserPlus className="h-4 w-4" />
                    添加人员
                  </button>

                  {roster.members.length > 0 && (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={handleClearExcelRoster}
                      className="inline-flex h-9 w-[104px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white text-[13px] font-medium whitespace-nowrap text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                    >
                      <Trash2 className="h-4 w-4" />
                      清空名单
                    </button>
                  )}
                </div>
              </div>

              <div
                className={`mt-3.5 rounded-xl border border-slate-200/70 ${
                  filteredExcelMembers.length > 7 ? 'h-[358px] overflow-auto' : 'overflow-x-auto'
                }`}
              >
                <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b border-slate-200/70 bg-slate-50 text-[13px] font-semibold whitespace-nowrap text-slate-700">
                      <th className="w-12 px-3 py-2.5 text-center">#</th>
                      {roster.fields.map((f) => (
                        <th key={f.key} className="px-3 py-2.5">
                          {f.label}
                          {!f.isBuiltIn && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                              自定义
                            </span>
                          )}
                          {f.masked && (
                            <span className="ml-1.5 rounded bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                              脱敏
                            </span>
                          )}
                        </th>
                      ))}
                      <th className="w-16 px-3 py-2.5 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredExcelMembers.map((member, idx) => (
                      <tr key={member.id} className="transition hover:bg-slate-50/50">
                        <td className="px-3 py-2 text-center font-mono text-[14px] font-medium text-slate-500">
                          {idx + 1}
                        </td>
                        {roster.fields.map((f) => (
                          <td key={f.key} className="px-2 py-1.5">
                            <input
                              type="text"
                              readOnly={locked}
                              value={member.values[f.key] ?? ''}
                              onChange={(e) => handleUpdateCell(member.id, f.key, e.target.value)}
                              className={`w-full min-w-[84px] rounded-md border border-transparent bg-transparent px-2 py-1.5 text-[13px] text-slate-800 outline-none ${
                                locked
                                  ? 'cursor-default'
                                  : 'hover:border-slate-200 focus:border-indigo-500 focus:bg-white'
                              }`}
                            />
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => handleRemoveMember(member.id)}
                            title={locked ? '活动正在进行中，不可删除人员' : '删除人员'}
                            aria-label="删除人员"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}

                    {filteredExcelMembers.length === 0 && (
                      <tr>
                        <td
                          colSpan={roster.fields.length + 2}
                          className="py-10 text-center text-[13px] text-slate-400"
                        >
                          暂无 Excel 人员记录，请上传表格或手动添加人员
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TABLE 2: 微信小程序扫码 / 活动码加入名单 */}
          {showWeChatSection && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex flex-nowrap items-center justify-between gap-3 whitespace-nowrap">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <QrCode className="h-4 w-4" />
                  </span>
                  <h3 className="text-[15px] font-bold text-slate-900">
                    {joinMode === 'code' ? '活动码验证加入名单' : '小程序扫码加入名单'}
                  </h3>
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[12px] font-medium leading-none ${
                      scanConfig.requireNickname || (scanConfig.authMode && scanConfig.authMode !== 'none')
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {activeLimitSummary}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="relative w-[220px]">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={wechatSearch}
                      onChange={(e) => setWechatSearch(e.target.value)}
                      placeholder="搜索微信昵称或 OpenID..."
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/80 pr-3 pl-8 text-[13px] text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                    />
                  </div>

                  {wechatMembers.length > 0 && (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={handleClearWeChatRoster}
                      className="inline-flex h-9 w-[104px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white text-[13px] font-medium whitespace-nowrap text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                    >
                      <Trash2 className="h-4 w-4" />
                      清空扫码
                    </button>
                  )}
                </div>
              </div>

              <div
                className={`mt-3.5 rounded-xl border border-slate-200/70 ${
                  filteredWeChatMembers.length > 7 ? 'h-[358px] overflow-auto' : 'overflow-x-auto'
                }`}
              >
                <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b border-slate-200/70 bg-slate-50 text-[13px] font-semibold whitespace-nowrap text-slate-700">
                      <th className="w-12 px-3 py-2.5 text-center">#</th>
                      <th className="px-3 py-2.5">微信信息（头像 / 昵称）</th>
                      <th className="px-3 py-2.5">微信 OpenID</th>
                      <th className="px-3 py-2.5">加入日期</th>
                      {activeQuestions.map((q) => (
                        <th key={q.id} className="px-3 py-2.5">
                          {q.label}
                        </th>
                      ))}
                      <th className="w-16 px-3 py-2.5 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredWeChatMembers.map((wx, idx) => (
                      <tr key={wx.id} className="transition hover:bg-slate-50/50">
                        <td className="px-3 py-2.5 text-center font-mono text-[14px] font-medium text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5 whitespace-nowrap">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white ${wx.avatarColor}`}
                            >
                              {wx.avatarText}
                            </span>
                            <span className="font-semibold text-slate-900">{wx.nickname}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[13px] whitespace-nowrap text-slate-600">
                          {wx.openId}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[13px] whitespace-nowrap text-slate-600">
                          {wx.joinedDate}
                        </td>
                        {activeQuestions.map((q) => (
                          <td key={q.id} className="px-3 py-2.5 text-[13px] whitespace-nowrap text-slate-800">
                            {wx.answers[q.id] || '—'}
                          </td>
                        ))}
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => handleRemoveWeChatMember(wx.id)}
                            title={locked ? '活动正在进行中，不可移除人员' : '移除人员'}
                            aria-label="移除人员"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}

                    {filteredWeChatMembers.length === 0 && (
                      <tr>
                        <td
                          colSpan={5 + activeQuestions.length}
                          className="py-10 text-center text-[13px] text-slate-400"
                        >
                          暂无小程序扫码加入记录；可在「发布活动」页展示二维码供来宾扫码加入
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
      </div>

      {/* Right Slide-Over Drawer: 字段展示与大屏预览 */}
      {fieldDrawerOpen && (
        <div
          className="fixed inset-0 z-[80] flex justify-end bg-[#140E26]/40 backdrop-blur-[1px]"
          onClick={() => setFieldDrawerOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="字段展示与大屏预览"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[460px] flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50 px-5 py-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#4F46E5]" />
                <h2 className="text-[15px] font-bold text-slate-900">字段展示与大屏预览</h2>
                <HelpHint
                  align="left"
                  text="选择 Excel 列在「活动中」和「中奖后」的展示规则，自动同步至所有抽奖环节。"
                />
              </div>
              <button
                type="button"
                onClick={() => setFieldDrawerOpen(false)}
                aria-label="关闭抽屉"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-indigo-50 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/80 p-5">
              <div className="rounded-xl border border-slate-200/70 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[14px] font-bold text-slate-900">Excel 列显示控制</span>
                  <button
                    type="button"
                    onClick={() => setAddFieldOpen(true)}
                    className="inline-flex h-8 w-[104px] cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300 bg-indigo-50/60 text-[13px] font-semibold whitespace-nowrap text-slate-900 transition hover:bg-[#4F46E5] hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    新增列
                  </button>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200/70">
                  <div className="grid grid-cols-12 bg-slate-50 px-3 py-2 text-[13px] font-semibold text-slate-900/75">
                    <div className="col-span-6">列名</div>
                    <div className="col-span-3 text-center">活动中</div>
                    <div className="col-span-3 text-center">中奖后</div>
                  </div>
                  <div
                    className={`divide-y divide-slate-100 ${
                      roster.fields.length > 7 ? 'h-[308px] overflow-y-auto' : ''
                    }`}
                  >
                    {roster.fields.map((field) => (
                      <div
                        key={field.key}
                        className="grid grid-cols-12 items-center px-3 py-2.5 text-[13px] hover:bg-slate-50/40"
                      >
                        <div className="col-span-6 flex min-w-0 items-center gap-1.5 pr-2">
                          <span className="truncate font-semibold text-slate-900">
                            {field.label}
                          </span>
                          {!field.isBuiltIn && (
                            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[13px] font-medium text-amber-800">
                              自定义
                            </span>
                          )}
                          {!field.isBuiltIn && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomField(field.key)}
                              title="移除该列"
                              className="ml-auto cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="col-span-3 flex justify-center">
                          <input
                            type="checkbox"
                            checked={field.showInActivity}
                            onChange={() => toggleFieldFlag(field.key, 'showInActivity')}
                            className="h-4 w-4 cursor-pointer accent-[#4F46E5]"
                          />
                        </div>
                        <div className="col-span-3 flex justify-center">
                          <input
                            type="checkbox"
                            checked={field.showOnWin}
                            onChange={() => toggleFieldFlag(field.key, 'showOnWin')}
                            className="h-4 w-4 cursor-pointer accent-red-500"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {previewPerson && (
                <div className="space-y-2.5 rounded-xl border border-slate-200/70 bg-white p-4">
                  <div className="text-[14px] font-bold text-slate-900">大屏实时展示预览</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-gradient-to-br from-[#2A1C52] to-[#3E266B] p-3.5 text-center text-white">
                      <div className="text-[13px] text-sky-200">活动中展示</div>
                      <div className="mt-2.5 space-y-1">
                        {activityFields.map((f, idx) => (
                          <div
                            key={f.key}
                            className={
                              idx === 0
                                ? 'text-[15px] font-bold text-white'
                                : 'mx-0.5 inline-block rounded bg-white/15 px-2 py-0.5 text-[13px] text-violet-100'
                            }
                          >
                            {formatRosterFieldValue(previewPerson.values[f.key], f.masked)}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-gradient-to-br from-[#4F1932] to-[#7A2438] p-3.5 text-center text-white">
                      <div className="text-[13px] text-amber-200">中奖后公示</div>
                      <div className="mt-2.5 space-y-1">
                        {winFields.map((f, idx) => (
                          <div
                            key={f.key}
                            className={
                              idx === 0
                                ? 'text-[15px] font-bold text-amber-200'
                                : 'mx-0.5 inline-block rounded bg-black/25 px-2 py-0.5 text-[13px] text-amber-100'
                            }
                          >
                            {formatRosterFieldValue(previewPerson.values[f.key], f.masked)}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-200/70 bg-white px-5 py-3.5">
              <button
                type="button"
                onClick={() => setFieldDrawerOpen(false)}
                className="inline-flex h-9 w-[116px] cursor-pointer items-center justify-center rounded-lg bg-[#4F46E5] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#4338CA]"
              >
                完成并关闭
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Rule 9: Independent Floating Modal for Manual Add Member */}
      {addMemberOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#140E26]/45 p-4 backdrop-blur-[1px]"
          onClick={() => setAddMemberOpen(false)}
        >
          <form
            onSubmit={handleAddMember}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50 px-5 py-3.5">
              <h3 className="text-[15px] font-bold text-slate-900">添加 Excel 名单人员</h3>
              <button
                type="button"
                onClick={() => setAddMemberOpen(false)}
                aria-label="关闭"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-5 text-[13px]">
              {roster.fields.map((f, idx) => (
                <div key={f.key}>
                  <label className="block font-semibold text-slate-700">
                    {f.label}
                    {idx === 0 && <span className="ml-0.5 text-red-500">*</span>}
                  </label>
                  <input
                    type="text"
                    required={idx === 0}
                    autoFocus={idx === 0}
                    value={draftValues[f.key] ?? ''}
                    onChange={(e) =>
                      setDraftValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                    }
                    placeholder={`请输入${f.label}`}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-indigo-500"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setAddMemberOpen(false)}
                className="inline-flex h-9 w-[104px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium whitespace-nowrap text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                className="inline-flex h-9 w-[104px] cursor-pointer items-center justify-center rounded-lg bg-[#4F46E5] text-[13px] font-semibold whitespace-nowrap text-white hover:bg-[#4338CA]"
              >
                确认添加
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rule 9: Independent Floating Modal for Adding Custom Column */}
      {addFieldOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#140E26]/45 p-4 backdrop-blur-[1px]"
          onClick={() => setAddFieldOpen(false)}
        >
          <form
            onSubmit={handleAddCustomField}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50 px-5 py-3.5">
              <h3 className="text-[15px] font-bold text-slate-900">新增自定义列</h3>
              <button
                type="button"
                onClick={() => setAddFieldOpen(false)}
                aria-label="关闭"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 text-[13px]">
              <label className="block font-semibold text-slate-700">列名</label>
              <input
                type="text"
                required
                autoFocus
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder="例如：分公司、桌号、入职年份"
                className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-[13px] outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setAddFieldOpen(false)}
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

      {/* Rule 10: Confirm Delete Modal */}
      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title={pendingDelete?.title}
        targetName={pendingDelete?.targetName ?? ''}
        description={pendingDelete?.description}
        confirmLabel={pendingDelete?.confirmLabel}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete?.onConfirm()}
      />
    </div>
  );
};
