import React, { useState, useRef, useMemo } from 'react';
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
  const [excelSearch, setExcelSearch] = useState('');
  const [wechatSearch, setWechatSearch] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Independent floating overlays (Rule 9)
  const [fieldDrawerOpen, setFieldDrawerOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addFieldOpen, setAddFieldOpen] = useState(false);
  const [limitModalOpen, setLimitModalOpen] = useState(false);
  const [draftRequireNickname, setDraftRequireNickname] = useState(false);
  const [draftAuthMode, setDraftAuthMode] = useState<ScanAuthMode>('none');
  const [draftAuthPassword, setDraftAuthPassword] = useState('');
  const [draftAuthFieldKey, setDraftAuthFieldKey] = useState('empNo');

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

  const openLimitModal = () => {
    setDraftRequireNickname(Boolean(scanConfig.requireNickname));
    setDraftAuthMode(scanConfig.authMode ?? 'none');
    setDraftAuthPassword(scanConfig.authPassword ?? '');
    setDraftAuthFieldKey(
      scanConfig.authFieldKey || roster.fields[0]?.key || 'empNo'
    );
    setLimitModalOpen(true);
  };

  const handleSaveLimits = (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) {
      setLimitModalOpen(false);
      return;
    }
    onUpdateRoster({
      ...roster,
      scanJoinConfig: {
        ...scanConfig,
        requireNickname: draftRequireNickname,
        authMode: draftAuthMode,
        authPassword: draftAuthMode === 'password' ? draftAuthPassword.trim() : '',
        authFieldKey: draftAuthMode === 'field' ? draftAuthFieldKey : undefined,
      },
    });
    setLimitModalOpen(false);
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
      title: '模板上传',
      sub: 'Excel 预设固定参与名单',
      count: roster.members.length,
      cardActive: 'border-[#3F2E72] bg-violet-100/85 ring-2 ring-[#3F2E72]/30 shadow-sm',
      badgeActive: 'bg-[#3F2E72] text-white',
      iconBg: 'bg-[#3F2E72] text-white',
      countClass: 'text-[#2B1F52]',
      pillClass: 'border-violet-300 bg-violet-100 text-[#2B1F52]',
      icon: FileSpreadsheet,
    },
    {
      id: 'wechat' as RosterJoinMode,
      title: '微信扫码进入',
      sub: '现场扫码自动加入抽奖池',
      count: wechatMembers.length,
      cardActive: 'border-emerald-600 bg-emerald-100/80 ring-2 ring-emerald-500/30 shadow-sm',
      badgeActive: 'bg-emerald-600 text-white',
      iconBg: 'bg-emerald-600 text-white',
      countClass: 'text-emerald-900',
      pillClass: 'border-emerald-300 bg-emerald-100 text-emerald-900',
      icon: QrCode,
    },
    {
      id: 'code' as RosterJoinMode,
      title: '活动码进入',
      sub: '需输入特定活动代码验证进入',
      count: wechatMembers.length,
      cardActive: 'border-sky-600 bg-sky-100/85 ring-2 ring-sky-500/30 shadow-sm',
      badgeActive: 'bg-sky-600 text-white',
      iconBg: 'bg-sky-600 text-white',
      countClass: 'text-sky-900',
      pillClass: 'border-sky-300 bg-sky-100 text-sky-900',
      icon: KeyRound,
    },
    {
      id: 'both' as RosterJoinMode,
      title: '模板 + 微信扫码',
      sub: '合并 Excel 名单与微信扫码',
      count: roster.members.length + wechatMembers.length,
      cardActive: 'border-amber-500 bg-amber-100/80 ring-2 ring-amber-500/30 shadow-sm',
      badgeActive: 'bg-amber-500 text-white',
      iconBg: 'bg-amber-500 text-white',
      countClass: 'text-amber-950',
      pillClass: 'border-amber-300 bg-amber-100 text-amber-950',
      icon: Users,
    },
  ];
  const currentModeMeta =
    JOIN_MODE_OPTIONS.find((m) => m.id === joinMode) ?? JOIN_MODE_OPTIONS[0];
  const CurrentModeIcon = currentModeMeta.icon;
  const showExcelSection = joinMode === 'excel' || joinMode === 'both';
  const showWeChatSection = joinMode === 'wechat' || joinMode === 'both' || joinMode === 'code';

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

      {/* LEFT SIDEBAR: 参与方式选择（<= 340px，与活动节目选择对齐） */}
      <aside className="flex w-full shrink-0 flex-col border-b border-violet-200/90 bg-[#F7F5FE] lg:w-[272px] lg:border-r lg:border-b-0">
        <div className="border-b border-violet-200/80 bg-white/80 px-4 py-3.5">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-[14px] font-bold text-[#2E2157]">参与方式选择</span>
            <HelpHint
              align="left"
              text="选择本场活动参与对象的进入方式；切换后右侧仅展示对应名单。"
            />
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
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
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl border-2 p-3.5 text-left transition ${
                  locked ? 'cursor-not-allowed' : 'cursor-pointer'
                } ${
                  active
                    ? opt.cardActive
                    : locked
                      ? 'border-slate-200 bg-slate-100/70 opacity-55'
                      : 'border-violet-200/70 bg-white/85 hover:border-violet-400 hover:bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      active ? opt.iconBg : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[14px] font-bold text-slate-900 whitespace-nowrap">
                      <span>{opt.title}</span>
                      {active && (
                        <span
                          className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[13px] font-semibold leading-none ${opt.badgeActive}`}
                        >
                          {locked && <Lock className="h-3 w-3" />}
                          {locked ? '已锁定' : '已选'}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-[13px] text-slate-600">{opt.sub}</div>
                  </div>
                </div>
                <div className="shrink-0 whitespace-nowrap font-mono">
                  <strong className={`text-[16px] font-bold ${active ? opt.countClass : 'text-slate-700'}`}>
                    {opt.count}
                  </strong>
                  <span className="ml-0.5 text-[13px] text-slate-500">人</span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* RIGHT MAIN AREA */}
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-6 py-5 sm:px-9">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Header + Active Mode Pill + Total Headcount Stat (top-right) */}
        <div className="flex flex-nowrap items-start justify-between gap-4 border-b border-violet-300/50 pb-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[24px] font-bold tracking-tight leading-tight text-[#2B1F52]">
                人员管理
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold whitespace-nowrap ${currentModeMeta.pillClass}`}
              >
                <CurrentModeIcon className="h-3.5 w-3.5 shrink-0" />
                <span>当前方式：{currentModeMeta.title}</span>
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-medium text-slate-600">
              选择本场活动参与对象的范围，可通过模板上传也可通过微信扫码进入。
            </p>
            {locked && (
              <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[13px] font-semibold text-amber-900">
                <Lock className="h-4 w-4 shrink-0 text-amber-600" />
                <span>活动已发布（正在进行），参与方式与人员名单已锁定，无法再修改。</span>
              </div>
            )}
          </div>

          <div className="inline-flex shrink-0 items-center gap-2.5 rounded-xl border border-violet-200/90 bg-white px-4 py-2 whitespace-nowrap shadow-2xs">
            <Users className="h-4 w-4 shrink-0 text-[#3F2E72]" />
            <span className="text-[13px] font-medium text-slate-600">总人数</span>
            <strong className="font-mono text-[20px] font-bold leading-none text-[#2B1F52]">
              {currentModeMeta.count}
            </strong>
            <span className="text-[13px] text-slate-500">人</span>
          </div>
        </div>

        {/* Excel Toolbar Buttons (below divider line, equal-width) */}
        {showExcelSection && (
          <div className="flex flex-nowrap items-center gap-2.5 overflow-x-auto whitespace-nowrap">
            <button
              type="button"
              onClick={() => setFieldDrawerOpen(true)}
              className="inline-flex h-9 w-[120px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 text-[13px] font-semibold whitespace-nowrap text-[#2B1F52] transition hover:border-[#3F2E72] hover:bg-[#3F2E72] hover:text-white"
            >
              <SlidersHorizontal className="h-4 w-4" />
              字段与预览
            </button>

            <button
              type="button"
              onClick={downloadRosterTemplateExcel}
              className="inline-flex h-9 w-[120px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-violet-200 bg-white text-[13px] font-medium whitespace-nowrap text-violet-900 transition hover:bg-violet-50"
            >
              <Download className="h-4 w-4 text-violet-600" />
              下载模板
            </button>

            <button
              type="button"
              disabled={locked}
              onClick={() => !locked && fileInputRef.current?.click()}
              title={locked ? '活动正在进行中，不可重新上传名单' : undefined}
              className="inline-flex h-9 w-[120px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#32235D] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              <Upload className="h-4 w-4 text-amber-300" />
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
              className="inline-flex h-9 w-[120px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[13px] font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              导出名单
            </button>
          </div>
        )}

        {/* Drag-and-drop notice */}
        {isDraggingFile && (
          <div className="rounded-xl border-2 border-dashed border-[#3F2E72] bg-violet-100/80 py-6 text-center text-sm font-semibold text-[#2B1F52]">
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

        {/* Event Code Settings Panel (when joinMode === 'code') */}
        {joinMode === 'code' && (
          <section className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white">
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-sky-950">专属活动代码设置</h2>
                  <p className="mt-0.5 text-[13px] text-slate-600">
                    参与者需输入此特定活动代码验证后，方可进入本场活动参与抽奖与互动。
                  </p>
                </div>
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
                  className="h-10 w-[160px] rounded-lg border-2 border-sky-300 bg-sky-50/70 px-3 text-center font-mono text-[18px] font-bold tracking-[0.18em] text-sky-950 outline-none focus:border-sky-600 focus:bg-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500"
                />

                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex h-10 w-[112px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sky-600 text-[13px] font-semibold text-white transition hover:bg-sky-700"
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
                  className="inline-flex h-10 w-[112px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-white text-[13px] font-medium text-sky-900 transition hover:bg-sky-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <RefreshCw className="h-4 w-4" />
                  随机生成
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            TABLE 1: Excel 上传名单（按表单自动生成列结构）
        ============================================================ */}
        {showExcelSection && (
        <section className="rounded-2xl border border-violet-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex flex-nowrap items-center justify-between gap-3 whitespace-nowrap">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#3F2E72] text-white">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <h2 className="text-[15px] font-bold text-[#2B1F52]">Excel 上传名单</h2>
              <span className="truncate rounded-md border border-violet-100 bg-[#FAF9FE] px-2.5 py-0.5 text-[13px] font-medium text-violet-800">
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
                  className="h-9 w-full rounded-lg border border-violet-200 bg-[#FAF9FE] pr-3 pl-8 text-[13px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
                />
              </div>

              <button
                type="button"
                disabled={locked}
                onClick={() => !locked && setAddMemberOpen(true)}
                className="inline-flex h-9 w-[112px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 text-[13px] font-semibold whitespace-nowrap text-violet-900 transition hover:bg-[#3F2E72] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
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
            className={`mt-3.5 rounded-xl border border-violet-100 ${
              filteredExcelMembers.length > 7 ? 'h-[358px] overflow-auto' : 'overflow-x-auto'
            }`}
          >
            <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-violet-100 bg-[#F5F2FC] text-[13px] font-semibold whitespace-nowrap text-violet-900/80">
                  <th className="w-12 px-3 py-2.5 text-center">#</th>
                  {roster.fields.map((f) => (
                    <th key={f.key} className="px-3 py-2.5">
                      {f.label}
                      {!f.isBuiltIn && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[13px] font-medium text-amber-800">
                          自定义
                        </span>
                      )}
                      {f.masked && (
                        <span className="ml-1.5 rounded bg-slate-200/70 px-1.5 py-0.5 text-[13px] font-medium text-slate-600">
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
                  <tr key={member.id} className="transition hover:bg-violet-50/40">
                    <td className="px-3 py-2 text-center font-mono text-[15px] font-medium text-slate-500">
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
                              : 'hover:border-violet-200 focus:border-violet-500 focus:bg-white'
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
        </section>
        )}

        {/* ============================================================
            TABLE 2: 微信小程序扫码 / 活动码加入名单（独立表格）
        ============================================================ */}
        {showWeChatSection && (
        <section className="rounded-2xl border border-emerald-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex flex-nowrap items-center justify-between gap-3 whitespace-nowrap">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <QrCode className="h-4 w-4" />
              </span>
              <h2 className="text-[15px] font-bold text-emerald-950">
                {joinMode === 'code' ? '活动码验证加入名单' : '小程序扫码加入名单'}
              </h2>
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[13px] font-medium leading-none ${
                  scanConfig.requireNickname || (scanConfig.authMode && scanConfig.authMode !== 'none')
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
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
                  className="h-9 w-full rounded-lg border border-emerald-200 bg-emerald-50/30 pr-3 pl-8 text-[13px] text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              {(joinMode === 'wechat' || joinMode === 'both') && (
                <button
                  type="button"
                  onClick={openLimitModal}
                  className="inline-flex h-9 w-[104px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-[13px] font-semibold whitespace-nowrap text-emerald-900 transition hover:bg-emerald-600 hover:text-white"
                >
                  <ShieldCheck className="h-4 w-4" />
                  参加限制
                </button>
              )}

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
            className={`mt-3.5 rounded-xl border border-emerald-100 ${
              filteredWeChatMembers.length > 7 ? 'h-[358px] overflow-auto' : 'overflow-x-auto'
            }`}
          >
            <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-emerald-100 bg-emerald-50/80 text-[13px] font-semibold whitespace-nowrap text-emerald-950/80">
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
                  <tr key={wx.id} className="transition hover:bg-emerald-50/35">
                    <td className="px-3 py-2.5 text-center font-mono text-[15px] font-medium text-slate-500">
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
        </section>
        )}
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
            className="flex h-full w-full max-w-[460px] flex-col border-l border-violet-200 bg-white text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-violet-100 bg-[#F5F2FC] px-5 py-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#3F2E72]" />
                <h2 className="text-[15px] font-bold text-[#2B1F52]">字段展示与大屏预览</h2>
                <HelpHint
                  align="left"
                  text="选择 Excel 列在「活动中」和「中奖后」的展示规则，自动同步至所有抽奖环节。"
                />
              </div>
              <button
                type="button"
                onClick={() => setFieldDrawerOpen(false)}
                aria-label="关闭抽屉"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-violet-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto bg-[#FAF9FE] p-5">
              <div className="rounded-xl border border-violet-100 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[14px] font-bold text-[#2B1F52]">Excel 列显示控制</span>
                  <button
                    type="button"
                    onClick={() => setAddFieldOpen(true)}
                    className="inline-flex h-8 w-[104px] cursor-pointer items-center justify-center gap-1 rounded-lg border border-violet-300 bg-violet-50 text-[13px] font-semibold whitespace-nowrap text-violet-900 transition hover:bg-[#3F2E72] hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    新增列
                  </button>
                </div>

                <div className="overflow-hidden rounded-xl border border-violet-100">
                  <div className="grid grid-cols-12 bg-[#F5F2FC] px-3 py-2 text-[13px] font-semibold text-violet-900/75">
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
                        className="grid grid-cols-12 items-center px-3 py-2.5 text-[13px] hover:bg-violet-50/40"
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
                            className="h-4 w-4 cursor-pointer accent-[#3F2E72]"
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
                <div className="space-y-2.5 rounded-xl border border-violet-100 bg-white p-4">
                  <div className="text-[14px] font-bold text-[#2B1F52]">大屏实时展示预览</div>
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

            <div className="flex justify-end border-t border-violet-100 bg-white px-5 py-3.5">
              <button
                type="button"
                onClick={() => setFieldDrawerOpen(false)}
                className="inline-flex h-9 w-[116px] cursor-pointer items-center justify-center rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#32235D]"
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
            className="w-full max-w-[480px] overflow-hidden rounded-2xl border border-violet-200 bg-white text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-violet-100 bg-[#F5F2FC] px-5 py-3.5">
              <h3 className="text-[15px] font-bold text-[#2B1F52]">添加 Excel 名单人员</h3>
              <button
                type="button"
                onClick={() => setAddMemberOpen(false)}
                aria-label="关闭"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-violet-100"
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
                    className="mt-1.5 h-9 w-full rounded-lg border border-violet-200 bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-violet-500"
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
                className="inline-flex h-9 w-[104px] cursor-pointer items-center justify-center rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white hover:bg-[#32235D]"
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
            className="w-full max-w-[380px] overflow-hidden rounded-2xl border border-violet-200 bg-white text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-violet-100 bg-[#F5F2FC] px-5 py-3.5">
              <h3 className="text-[15px] font-bold text-[#2B1F52]">新增自定义列</h3>
              <button
                type="button"
                onClick={() => setAddFieldOpen(false)}
                aria-label="关闭"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-violet-100"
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
                className="mt-1.5 h-9 w-full rounded-lg border border-violet-200 px-3 text-[13px] outline-none focus:border-violet-500"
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
                className="inline-flex h-9 w-[96px] cursor-pointer items-center justify-center rounded-lg bg-[#3F2E72] text-[13px] font-semibold text-white hover:bg-[#32235D]"
              >
                确认新增
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bordered Modal: 参加限制（昵称 + 身份认证） */}
      {limitModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#140E26]/50 p-4 backdrop-blur-[1px]"
          onClick={() => setLimitModalOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="参加限制设置"
            onSubmit={handleSaveLimits}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] overflow-hidden rounded-2xl border-2 border-emerald-300 bg-white text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <h3 className="text-[15px] font-bold text-emerald-950">参加限制</h3>
                {locked && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[13px] font-semibold text-amber-800">
                    <Lock className="h-3 w-3" />
                    已锁定
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLimitModalOpen(false)}
                aria-label="关闭"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-emerald-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 p-5 text-[13px]">
              {/* a. 是否需要用户设置昵称 */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3.5">
                <div>
                  <div className="text-[14px] font-bold text-slate-900">
                    1. 是否需要用户设置昵称
                  </div>
                  <div className="mt-0.5 text-[13px] text-slate-500">
                    开启后，来宾扫码需自定义昵称方可进入活动
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  disabled={locked}
                  aria-checked={draftRequireNickname}
                  onClick={() => setDraftRequireNickname((v) => !v)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    draftRequireNickname ? 'bg-emerald-600' : 'bg-slate-300'
                  } ${locked ? '' : 'cursor-pointer'}`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                      draftRequireNickname ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* b. 身份认证 */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div>
                  <div className="text-[14px] font-bold text-slate-900">2. 身份认证</div>
                  <div className="mt-0.5 text-[13px] text-slate-500">
                    要求来宾输入特定密码，或核验上传模板中指定字段的数字
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'none', label: '无需认证' },
                      { id: 'password', label: '特定密码' },
                      { id: 'field', label: '模板字段数字' },
                    ] as Array<{ id: ScanAuthMode; label: string }>
                  ).map((opt) => {
                    const active = draftAuthMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={locked}
                        onClick={() => setDraftAuthMode(opt.id)}
                        className={`h-9 cursor-pointer rounded-lg border text-[13px] font-medium whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-55 ${
                          active
                            ? 'border-emerald-600 bg-emerald-600 font-semibold text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {draftAuthMode === 'password' && (
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      准入密码
                    </label>
                    <input
                      type="text"
                      disabled={locked}
                      value={draftAuthPassword}
                      onChange={(e) => setDraftAuthPassword(e.target.value)}
                      placeholder="例如：202788"
                      className="h-9 w-full rounded-lg border border-emerald-200 bg-white px-3 font-mono text-[14px] text-slate-900 outline-none focus:border-emerald-600 disabled:bg-slate-100"
                    />
                  </div>
                )}

                {draftAuthMode === 'field' && (
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      选择上传模板中的验证字段
                    </label>
                    <select
                      disabled={locked}
                      value={draftAuthFieldKey}
                      onChange={(e) => setDraftAuthFieldKey(e.target.value)}
                      className="h-9 w-full cursor-pointer rounded-lg border border-emerald-200 bg-white px-3 text-[13px] font-medium text-slate-900 outline-none focus:border-emerald-600 disabled:bg-slate-100"
                    >
                      {roster.fields.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label} {!f.isBuiltIn ? '（自定义列）' : ''}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-[13px] text-slate-500">
                      来宾扫码时需输入该字段中包含的匹配数字，核验通过后方可加入。
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setLimitModalOpen(false)}
                className="inline-flex h-9 w-[104px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={locked}
                className="inline-flex h-9 w-[104px] cursor-pointer items-center justify-center rounded-lg bg-emerald-600 text-[13px] font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                保存设置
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
