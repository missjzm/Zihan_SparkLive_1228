import React, { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Search,
  Copy,
  Check,
  Trash2,
  ArrowUpRight,
  SlidersHorizontal,
  Tag,
  X,
  Calendar,
} from 'lucide-react';
import {
  PROJECT_STATUS_META,
  ProjectStatus,
  STUDIO_THEMES,
  StudioProjectState,
  getProjectTotalHeadcount,
  projectHasDanmaku,
} from '../../types/studio';
import { HelpHint } from './HelpHint';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface AllActivitiesViewProps {
  projects: StudioProjectState[];
  activeProjectId: string;
  onOpenCurrent: (console: boolean) => void;
  onSelectProject: (id: string, openConsole?: boolean) => void;
  onCreateNew: () => void;
  onDuplicateProject: (source: StudioProjectState) => void;
  onDeleteProject: (id: string) => void;
  onUpdateStatus: (id: string, status: ProjectStatus) => void;
  onUpdateTags: (id: string, tags: string[]) => void;
  onUpdateMeetingDate: (id: string, meetingDate: string) => void;
}

const TAG_COLORS = [
  'bg-violet-100 text-violet-800 border-violet-200',
  'bg-sky-100 text-sky-800 border-sky-200',
  'bg-rose-100 text-rose-800 border-rose-200',
  'bg-amber-100 text-amber-800 border-amber-200',
  'bg-teal-100 text-teal-800 border-teal-200',
];

function getTagColor(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    hash = (hash * 31 + tag.charCodeAt(i)) % TAG_COLORS.length;
  }
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length];
}

/** Rule 7: Date only — no hours or minutes */
function formatDateOnly(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface TagPopoverState {
  projectId: string;
  anchorTop: number;
  anchorBottom: number;
  left: number;
}

interface DatePopoverState {
  projectId: string;
  anchorTop: number;
  anchorBottom: number;
  left: number;
}

export const AllActivitiesView: React.FC<AllActivitiesViewProps> = ({
  projects,
  activeProjectId,
  onOpenCurrent,
  onSelectProject,
  onCreateNew,
  onDuplicateProject,
  onDeleteProject,
  onUpdateStatus,
  onUpdateTags,
  onUpdateMeetingDate,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [selectedTag, setTagFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  // Rule 9: Fixed independent floating popovers (never clip or affect trigger button layout)
  const [tagPopover, setTagPopover] = useState<TagPopoverState | null>(null);
  const [newTagInput, setNewTagInput] = useState('');
  const [datePopover, setDatePopover] = useState<DatePopoverState | null>(null);
  const tagPopoverRef = useRef<HTMLDivElement>(null);
  const datePopoverRef = useRef<HTMLDivElement>(null);
  const [tagTop, setTagTop] = useState<number>(12);
  const [dateTop, setDateTop] = useState<number>(12);

  useLayoutEffect(() => {
    if (!tagPopover) return;
    const h = tagPopoverRef.current?.offsetHeight || 140;
    const margin = 12;
    const below = tagPopover.anchorBottom + 8;
    const nextTop =
      below + h > window.innerHeight - margin
        ? Math.max(margin, tagPopover.anchorTop - h - 8)
        : below;
    setTagTop(nextTop);
  }, [tagPopover, projects]);

  useLayoutEffect(() => {
    if (!datePopover) return;
    const h = datePopoverRef.current?.offsetHeight || 104;
    const margin = 12;
    const below = datePopover.anchorBottom + 8;
    const nextTop =
      below + h > window.innerHeight - margin
        ? Math.max(margin, datePopover.anchorTop - h - 8)
        : below;
    setDateTop(nextTop);
  }, [datePopover]);
  const [pendingTagRemove, setPendingTagRemove] = useState<{
    proj: StudioProjectState;
    tag: string;
  } | null>(null);

  useEffect(() => {
    if (!tagPopover && !datePopover) return;
    const closeOnOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (tagPopover && !target.closest('[data-tag-popover="true"]')) {
        setTagPopover(null);
      }
      if (datePopover && !target.closest('[data-date-popover="true"]')) {
        setDatePopover(null);
      }
    };
    const closeOnKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTagPopover(null);
        setDatePopover(null);
      }
    };
    const closeOnScroll = () => {
      setTagPopover(null);
      setDatePopover(null);
    };

    window.addEventListener('mousedown', closeOnOutside);
    window.addEventListener('keydown', closeOnKey);
    window.addEventListener('scroll', closeOnScroll, true);
    return () => {
      window.removeEventListener('mousedown', closeOnOutside);
      window.removeEventListener('keydown', closeOnKey);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [tagPopover, datePopover]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => (p.tags ?? []).forEach((t) => set.add(t)));
    return Array.from(set);
  }, [projects]);
  const tagFilter = allTags.includes(selectedTag) ? selectedTag : 'all';

  /** Creation-time sequence numbers (oldest = 01, stays stable even when filtered) */
  const creationOrderMap = useMemo(() => {
    const sorted = [...projects].sort(
      (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
    );
    const map = new Map<string, number>();
    sorted.forEach((p, idx) => map.set(p.id, idx + 1));
    return map;
  }, [projects]);

  const counts = {
    all: projects.length,
    live: projects.filter((p) => p.status === 'live').length,
    preparing: projects.filter((p) => p.status === 'preparing').length,
    ended: projects.filter((p) => p.status === 'ended').length,
  };

  const filtered = projects.filter((p) => {
    const matchStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchTag = tagFilter === 'all' || (p.tags ?? []).includes(tagFilter);
    const q = query.trim().toLowerCase();
    const matchText =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.venue.toLowerCase().includes(q) ||
      (p.tags ?? []).some((t) => t.toLowerCase().includes(q)) ||
      (p.projectNote || '').toLowerCase().includes(q);
    return matchStatus && matchTag && matchText;
  });

  const openTagPopover = (e: React.MouseEvent<HTMLButtonElement>, projectId: string) => {
    e.stopPropagation();
    if (tagPopover?.projectId === projectId) {
      setTagPopover(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const popoverWidth = 256;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popoverWidth - 12));

    setNewTagInput('');
    setDatePopover(null);
    setTagTop(rect.bottom + 8);
    setTagPopover({ projectId, anchorTop: rect.top, anchorBottom: rect.bottom, left });
  };

  const openDatePopover = (e: React.MouseEvent<HTMLButtonElement>, projectId: string) => {
    e.stopPropagation();
    if (datePopover?.projectId === projectId) {
      setDatePopover(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const popoverWidth = 220;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popoverWidth - 12));

    setTagPopover(null);
    setDateTop(rect.bottom + 8);
    setDatePopover({ projectId, anchorTop: rect.top, anchorBottom: rect.bottom, left });
  };

  const handleAddTag = (proj: StudioProjectState, rawTag: string) => {
    const tag = rawTag.trim();
    if (!tag) return;
    const current = proj.tags ?? [];
    if (!current.includes(tag)) {
      onUpdateTags(proj.id, [...current, tag]);
    }
    setNewTagInput('');
    setTagPopover(null);
  };

  const handleRemoveTag = (proj: StudioProjectState, tagToRemove: string) => {
    setPendingTagRemove({ proj, tag: tagToRemove });
  };

  const activeTagProject = tagPopover
    ? projects.find((p) => p.id === tagPopover.projectId) ?? null
    : null;
  const activeTagProjectTags = activeTagProject?.tags ?? [];
  const reusableTags = allTags.filter((t) => !activeTagProjectTags.includes(t));

  const activeDateProject = datePopover
    ? projects.find((p) => p.id === datePopover.projectId) ?? null
    : null;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
      <div className="mx-auto max-w-[1640px] space-y-4">
        {/* Single Compact Unified Toolbar */}
        <div className="flex flex-nowrap items-center justify-between gap-3 overflow-x-auto rounded-2xl border border-violet-200/85 bg-white px-4 py-3 shadow-2xs">
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <h1 className="mr-1 text-base font-bold text-[#2B1F52]">所有活动</h1>
            <HelpHint
              align="left"
              text="点击状态筛选活动；支持自定义标签、切换编辑或复制历史活动重新上线。"
            />

            <span className="mx-1 h-5 w-px bg-violet-200/80" />

            {/* Equal-width Status Filter Buttons (Rule 6) + >=15px Standalone Numbers (Rule 8) */}
            {(
              [
                { id: 'all', label: '全部', value: counts.all, dot: 'bg-[#4B3688]' },
                { id: 'live', label: '正在进行', value: counts.live, dot: 'bg-emerald-500' },
                { id: 'preparing', label: '准备中', value: counts.preparing, dot: 'bg-amber-500' },
                { id: 'ended', label: '已结束', value: counts.ended, dot: 'bg-slate-400' },
              ] as const
            ).map((item) => {
              const active = statusFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`inline-flex h-9 w-[124px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-[13px] font-medium whitespace-nowrap transition ${
                    active
                      ? 'border-[#3F2E72] bg-[#3F2E72] text-white shadow-2xs'
                      : 'border-violet-200/80 bg-[#FAF9FE] text-slate-700 hover:border-violet-400 hover:bg-violet-50'
                  }`}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${active ? 'bg-amber-300' : item.dot}`}
                  />
                  <span>{item.label}</span>
                  <span
                    className={`font-mono text-[15px] font-bold leading-none ${
                      active ? 'text-amber-200' : 'text-slate-900'
                    }`}
                  >
                    {item.value}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            {/* Tag Filter Dropdown */}
            <div className="relative flex items-center">
              <Tag className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-violet-500" />
              <select
                value={tagFilter}
                aria-label="按标签筛选"
                onChange={(e) => setTagFilter(e.target.value)}
                className="h-9 cursor-pointer rounded-lg border border-violet-200 bg-[#FAF9FE] pr-3 pl-8 text-[13px] font-medium text-slate-700 outline-none focus:border-violet-500 focus:bg-white"
              >
                <option value="all">全部标签</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-44">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索活动..."
                className="h-9 w-full rounded-lg border border-violet-200 bg-[#FAF9FE] pr-3 pl-9 text-[13px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex h-9 w-[112px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3F2E72] to-[#563A94] text-[13px] font-semibold text-white shadow-xs transition hover:brightness-110"
            >
              <Plus className="h-4 w-4 text-amber-300" />
              新建活动
            </button>
          </div>
        </div>

        {/* Full-Width Single-Line Table */}
        <div className="overflow-x-auto rounded-2xl border border-violet-200/85 bg-white shadow-2xs">
          <div className="w-full min-w-[1470px]">
            {/* Header Row */}
            <div className="grid grid-cols-[44px_20%_minmax(140px,1fr)_112px_68px_68px_48px_48px_48px_96px_102px_286px] items-center gap-2 border-b border-violet-100 bg-[#F5F2FC] px-3 py-2.5 text-[13px] font-semibold text-violet-900/85 whitespace-nowrap">
              <div className="text-center">序号</div>
              <div className="min-w-0 text-left">活动名称</div>
              <div className="flex items-center gap-1">
                <span>标签</span>
                <HelpHint text="点击行内「+」弹出独立输入框，回车即可添加自定义标签。" />
              </div>
              <div className="flex items-center gap-1">
                <span>状态</span>
                <HelpHint text="下拉直改状态，与控制台实时同步。" />
              </div>
              <div className="text-center">限时活动</div>
              <div className="text-center">持续活动</div>
              <div className="text-center">弹幕</div>
              <div className="text-center">人数</div>
              <div className="text-center">屏数</div>
              <div className="text-center">创建时间</div>
              <div className="flex items-center justify-center gap-1">
                <span>活动时间</span>
                <HelpHint text="点击日期即可修改或清空活动时间。" />
              </div>
              <div className="flex items-center justify-end gap-1">
                <span>操作</span>
                <HelpHint
                  align="right"
                  text="复制：完整复制节目单、独立名单、标签与大屏配置，作为新活动重新上线。"
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="py-12 text-center text-[14px] text-slate-400">暂无匹配活动</div>
            ) : (
              <div
                className={`divide-y divide-slate-100 ${
                  filtered.length > 7 ? 'h-[399px] overflow-y-auto' : ''
                }`}
              >
                {filtered.map((proj) => {
                  const meta = PROJECT_STATUS_META[proj.status];
                  const isCurrent = proj.id === activeProjectId;
                  const theme =
                    STUDIO_THEMES.find((t) => t.id === proj.globalStyle?.themeId) ??
                    STUDIO_THEMES[0];
                  const orderNum = creationOrderMap.get(proj.id) ?? 1;
                  const seqCount = proj.stages.filter((s) => s.runMode === 'sequential').length;
                  const contCount = proj.stages.filter((s) => s.runMode === 'continuous').length;
                  const hasDanmaku = projectHasDanmaku(proj);
                  const projTags = proj.tags ?? [];
                  const isPopoverHere = tagPopover?.projectId === proj.id;
                  const isDatePopoverHere = datePopover?.projectId === proj.id;

                  return (
                    <div
                      key={proj.id}
                      className={`grid grid-cols-[44px_20%_minmax(140px,1fr)_112px_68px_68px_48px_48px_48px_96px_102px_286px] items-center gap-2 px-3 py-3 text-[13px] whitespace-nowrap transition ${
                        isCurrent ? 'bg-violet-50/70' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {/* 0. Creation-order Sequence Number (>= 15px, Rule 8) */}
                      <div className="text-center font-mono text-[15px] font-bold text-slate-600">
                        {orderNum < 10 ? `0${orderNum}` : orderNum}
                      </div>

                      {/* 1. Activity Identity — Fixed 20% width, never compressed, left-aligned with ellipsis */}
                      <div className="flex w-full min-w-0 items-center justify-start gap-2 overflow-hidden text-left">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-[13px] font-bold text-white shadow-xs ${theme.swatch}`}
                        >
                          {proj.title.slice(0, 1)}
                        </div>
                        <span
                          title={proj.title}
                          className="min-w-0 flex-1 truncate text-left text-[14px] font-bold text-slate-900"
                        >
                          {proj.title}
                        </span>
                        {isCurrent && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#3F2E72] px-1.5 py-0.5 text-[13px] font-medium leading-none text-white">
                            <Check className="h-3 w-3" />
                            当前
                          </span>
                        )}
                      </div>

                      {/* 2. Custom Tags (button never shifts; input floats in fixed portal layer) */}
                      <div className="flex min-w-0 items-center gap-1.5">
                        <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                          {projTags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[13px] font-medium leading-none ${getTagColor(tag)}`}
                            >
                              <span>{tag}</span>
                              <button
                                type="button"
                                aria-label={`移除标签 ${tag}`}
                                onClick={() => handleRemoveTag(proj, tag)}
                                className="cursor-pointer opacity-60 hover:opacity-100"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                          {projTags.length > 2 && (
                            <span
                              title={projTags.slice(2).join('、')}
                              className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[15px] font-semibold leading-none text-slate-700"
                            >
                              +{projTags.length - 2}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          data-tag-popover="true"
                          title="添加自定义标签"
                          onClick={(e) => openTagPopover(e, proj.id)}
                          className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-dashed transition ${
                            isPopoverHere
                              ? 'border-[#3F2E72] bg-violet-100 text-[#3F2E72]'
                              : 'border-violet-300 text-violet-600 hover:border-[#3F2E72] hover:bg-violet-50'
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* 3. Status Dropdown */}
                      <div>
                        <select
                          value={proj.status}
                          aria-label={`切换「${proj.title}」状态`}
                          onChange={(e) =>
                            onUpdateStatus(proj.id, e.target.value as ProjectStatus)
                          }
                          className={`h-8 w-full cursor-pointer rounded-full border px-2 text-[13px] font-semibold outline-none transition ${meta.pillClass}`}
                        >
                          <option value="live">● 正在进行</option>
                          <option value="preparing">● 准备中</option>
                          <option value="ended">● 已结束</option>
                        </select>
                      </div>

                      {/* 4–8. 限时活动 / 持续活动 / 弹幕 / 名单 / 屏数 */}
                      <div className="text-center font-mono text-[16px] font-bold text-violet-800">
                        {seqCount}
                      </div>
                      <div className="text-center font-mono text-[16px] font-bold text-emerald-700">
                        {contCount}
                      </div>
                      <div className="flex justify-center">
                        <span
                          className={`inline-flex h-6 min-w-[34px] items-center justify-center rounded-md border px-1.5 text-[13px] font-semibold leading-none ${
                            hasDanmaku
                              ? 'border-teal-200 bg-teal-50 text-teal-700'
                              : 'border-slate-200 bg-slate-100 text-slate-500'
                          }`}
                        >
                          {hasDanmaku ? '有' : '无'}
                        </span>
                      </div>
                      <div className="text-center font-mono text-[16px] font-bold text-sky-700">
                        {getProjectTotalHeadcount(proj)}
                      </div>
                      <div className="text-center font-mono text-[16px] font-bold text-amber-700">
                        {proj.screens.length}
                      </div>

                      {/* 9. 创建时间 (Date Only, Rule 7) */}
                      <div className="text-center font-mono text-[13px] text-slate-600">
                        {formatDateOnly(proj.createdAt)}
                      </div>

                      {/* 10. 活动时间 (Date Only + Rule 9 Floating Date Picker) */}
                      <div className="flex justify-center">
                        <button
                          type="button"
                          data-date-popover="true"
                          onClick={(e) => openDatePopover(e, proj.id)}
                          title="点击设置或修改活动时间"
                          className={`inline-flex h-7 w-[96px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border font-mono text-[13px] whitespace-nowrap transition ${
                            isDatePopoverHere
                              ? 'border-[#3F2E72] bg-violet-100 text-[#2B1F52]'
                              : proj.meetingDate
                                ? 'border-transparent bg-transparent text-slate-800 hover:border-violet-200 hover:bg-violet-50'
                                : 'border-dashed border-slate-200 text-slate-400 hover:border-violet-400 hover:text-violet-700'
                          }`}
                        >
                          {proj.meetingDate ? (
                            <span>{proj.meetingDate}</span>
                          ) : (
                            <>
                              <Calendar className="h-3.5 w-3.5" />
                              <span>未设置</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* 11. Equal-Width Action Buttons (Rule 6) */}
                      <div className="flex flex-nowrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => isCurrent ? onOpenCurrent(false) : onSelectProject(proj.id, false)}
                          className="inline-flex h-8 w-[80px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#3F2E72] text-[13px] font-medium text-white transition hover:bg-[#32235D]"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          编辑
                        </button>

                        <button
                          type="button"
                          onClick={() => isCurrent ? onOpenCurrent(true) : onSelectProject(proj.id, true)}
                          className="inline-flex h-8 w-[80px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 text-[13px] font-medium text-emerald-800 transition hover:bg-emerald-600 hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          控制台
                        </button>

                        <button
                          type="button"
                          onClick={() => onDuplicateProject(proj)}
                          className="inline-flex h-8 w-[80px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 transition hover:bg-slate-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          复制
                        </button>

                        {projects.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteProject(proj.id)}
                            aria-label="删除活动"
                            className="flex h-8 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Rule 9: Independent Portaled Tag Input Layer (Zero clipping, zero layout shift) */}
      {tagPopover &&
        activeTagProject &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tagPopoverRef}
            data-tag-popover="true"
            style={{
              top: tagTop,
              left: tagPopover.left,
            }}
            className="fixed z-[9980] w-64 max-w-[calc(100vw-24px)] rounded-xl border border-violet-200 bg-white p-3 whitespace-normal shadow-2xl"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddTag(activeTagProject, newTagInput);
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                autoFocus
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                placeholder="输入新标签..."
                className="h-8 min-w-0 flex-1 rounded-lg border border-violet-200 px-2.5 text-[13px] text-slate-900 outline-none focus:border-violet-500"
              />
              <button
                type="submit"
                className="h-8 w-14 shrink-0 cursor-pointer rounded-lg bg-[#3F2E72] text-[13px] font-medium text-white hover:bg-[#32235D]"
              >
                添加
              </button>
            </form>

            {reusableTags.length > 0 && (
              <div className="mt-2.5 flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto border-t border-slate-100 pt-2">
                {reusableTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleAddTag(activeTagProject, t)}
                    className="cursor-pointer rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[13px] text-violet-800 hover:bg-violet-100"
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>,
          document.body
        )}
      {/* Rule 9: Independent Portaled Meeting Date Layer */}
      {datePopover &&
        activeDateProject &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={datePopoverRef}
            data-date-popover="true"
            style={{
              top: dateTop,
              left: datePopover.left,
            }}
            className="fixed z-[9980] w-[220px] max-w-[calc(100vw-24px)] rounded-xl border border-violet-200 bg-white p-3 whitespace-normal shadow-2xl"
          >
            <div className="mb-1.5 flex items-center justify-between text-[13px] font-semibold text-[#2B1F52]">
              <span>设置活动时间</span>
              {activeDateProject.meetingDate && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateMeetingDate(activeDateProject.id, '');
                    setDatePopover(null);
                  }}
                  className="cursor-pointer text-[13px] font-normal text-slate-400 hover:text-red-600"
                >
                  清空
                </button>
              )}
            </div>
            <input
              type="date"
              autoFocus
              value={activeDateProject.meetingDate || ''}
              onChange={(e) => {
                onUpdateMeetingDate(activeDateProject.id, e.target.value);
                setDatePopover(null);
              }}
              className="h-9 w-full rounded-lg border border-violet-200 bg-[#FAF9FE] px-2.5 font-mono text-[13px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
            />
          </div>,
          document.body
        )}
      {/* Rule 10: Confirm Tag Removal */}
      <ConfirmDeleteModal
        open={Boolean(pendingTagRemove)}
        title="移除标签"
        targetName={pendingTagRemove?.tag ?? ''}
        description={
          pendingTagRemove
            ? `确定从活动「${pendingTagRemove.proj.title}」中移除该标签吗？`
            : undefined
        }
        onCancel={() => setPendingTagRemove(null)}
        onConfirm={() => {
          if (!pendingTagRemove) return;
          onUpdateTags(
            pendingTagRemove.proj.id,
            (pendingTagRemove.proj.tags ?? []).filter((t) => t !== pendingTagRemove.tag)
          );
        }}
      />
    </div>
  );
};
