import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Users,
  MapPin,
  FileText,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  LayoutTemplate,
  FileSpreadsheet,
  Tag,
  Plus,
  Calendar,
} from 'lucide-react';
import { NewProjectInput, RosterConfig, STUDIO_PRESETS } from '../../types/studio';
import {
  computeRosterStats,
  downloadRosterTemplateExcel,
  parseUploadedRosterFile,
} from '../../utils/rosterExcel';
import { HelpHint } from './HelpHint';

interface NewProjectModalProps {
  open: boolean;
  existingTags?: string[];
  onClose: () => void;
  onCreate: (input: NewProjectInput) => void;
}

const VENUE_CHOICES = ['小型包间 / 会议室', '中型多功能厅', '大型宴会厅', '线上线下多会场'];
const HEADCOUNT_QUICK = [30, 80, 150, 300, 600];

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  open,
  existingTags = [],
  onClose,
  onCreate,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [expectedHeadcount, setExpectedHeadcount] = useState(150);
  const [venue, setVenue] = useState('中型多功能厅');
  const [projectNote, setProjectNote] = useState('');
  const [presetId, setPresetId] = useState<string>('annual-gala');
  const [draggingFile, setDraggingFile] = useState(false);

  const [uploadedRoster, setUploadedRoster] = useState<RosterConfig | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleExcelUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    try {
      const parsed = await parseUploadedRosterFile(file);
      setUploadedRoster(parsed.roster);
      setExpectedHeadcount(parsed.stats.importedCount);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Excel 解析失败');
    }
  };

  const addTag = (raw: string) => {
    const clean = raw.trim();
    if (!clean || tags.includes(clean)) return;
    setTags((prev) => [...prev, clean]);
    setTagInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      title: title.trim() || '2027 定制互动盛典',
      meetingDate,
      tags,
      expectedHeadcount,
      targetDurationMin: 90,
      venue,
      projectNote,
      presetId,
      initialRoster: uploadedRoster ?? undefined,
    });
    setTitle('');
    setMeetingDate('');
    setTags([]);
    setTagInput('');
    setProjectNote('');
    setUploadedRoster(null);
    setUploadError(null);
    onClose();
  };

  const rosterStats = uploadedRoster ? computeRosterStats(uploadedRoster) : null;
  const selectedPreset = STUDIO_PRESETS.find((p) => p.id === presetId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#140E26]/60 backdrop-blur-xs"
      onClick={onClose}
    >
      {/* Viewport-proportioned large modal covering 92% width × 88% height */}
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-[92vw] flex-col overflow-hidden rounded-2xl border border-violet-200 bg-[#F7F5FE] text-slate-900 shadow-2xl"
      >
        {/* Top Bar */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-violet-900/15 bg-gradient-to-r from-[#342660] via-[#3F2E72] to-[#4A3378] px-6 text-white">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <h2 className="text-base font-bold">新建活动</h2>
            <HelpHint
              align="left"
              text="设置基础信息并可选导入 Excel 人员名单，创建后所有内容均可随时修改。"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Spacious 2-Column Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 text-[13px] lg:grid-cols-12">
          {/* LEFT: Core Activity Configuration */}
          <div className="flex flex-col gap-5 rounded-2xl border border-violet-200/85 bg-white p-6 shadow-2xs lg:col-span-6">
            {/* Project Name + Meeting Date */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label className="block font-semibold text-[#2B1F52]">活动名称</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：2027 华东区年度盛典 / 市场部季度团建"
                  className="mt-2 h-11 w-full rounded-xl border border-violet-200 bg-[#FAF9FE] px-4 text-[14px] font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:bg-white"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                  <Calendar className="h-4 w-4 text-violet-600" />
                  活动时间（选填）
                </label>
                <input
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-violet-200 bg-[#FAF9FE] px-3 font-mono text-[13px] text-slate-900 outline-none focus:border-violet-500 focus:bg-white"
                />
              </div>
            </div>

            {/* Custom Tags */}
            <div>
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                <Tag className="h-4 w-4 text-violet-600" />
                自定义标签（选填）
              </label>
              <div className="mt-2 flex flex-nowrap items-center gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag(tagInput);
                    }
                  }}
                  placeholder="输入标签后回车添加..."
                  className="h-9 min-w-0 flex-1 rounded-xl border border-violet-200 bg-[#FAF9FE] px-3 text-[13px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => addTag(tagInput)}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-violet-300 bg-violet-50 px-3 text-[13px] font-medium text-violet-900 hover:bg-violet-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  添加
                </button>
              </div>
              {(tags.length > 0 || existingTags.length > 0) && (
                <div className="mt-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#3F2E72] px-2.5 py-0.5 text-[13px] font-medium text-white whitespace-nowrap"
                    >
                      {t}
                      <button
                        type="button"
                        onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                        className="cursor-pointer opacity-80 hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  {existingTags
                    .filter((t) => !tags.includes(t))
                    .slice(0, 6)
                    .map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => addTag(t)}
                        className="shrink-0 cursor-pointer rounded-md border border-violet-200 bg-white px-2.5 py-0.5 text-[13px] text-slate-600 whitespace-nowrap hover:border-violet-400 hover:text-violet-900"
                      >
                        + {t}
                      </button>
                    ))}
                </div>
              )}
            </div>

            {/* Venue */}
            <div>
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                <MapPin className="h-4 w-4 text-violet-600" />
                场地规模
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {VENUE_CHOICES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVenue(v)}
                    className={`h-10 cursor-pointer rounded-xl border px-3.5 text-left text-[13px] whitespace-nowrap transition ${
                      venue === v
                        ? 'border-[#3F2E72] bg-violet-100 font-semibold text-[#2E2157]'
                        : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Headcount */}
            <div>
              <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                  <Users className="h-4 w-4 text-sky-600" />
                  预计参与人数
                </label>
                {uploadedRoster && (
                  <span className="text-[13px] font-medium text-emerald-700">
                    已按导入名单自动设为 {uploadedRoster.members.length} 人
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-nowrap items-center gap-2.5 overflow-x-auto">
                <input
                  type="number"
                  min={5}
                  max={20000}
                  disabled={Boolean(uploadedRoster)}
                  value={expectedHeadcount}
                  onChange={(e) => setExpectedHeadcount(Math.max(1, Number(e.target.value) || 0))}
                  className="h-10 w-32 shrink-0 rounded-xl border border-violet-200 bg-[#FAF9FE] px-3 font-mono text-[14px] font-semibold text-slate-900 outline-none focus:border-violet-500 focus:bg-white disabled:opacity-60"
                />
                <div className="flex flex-nowrap items-center gap-1.5">
                  {HEADCOUNT_QUICK.map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={Boolean(uploadedRoster)}
                      onClick={() => setExpectedHeadcount(n)}
                      className={`h-9 w-[64px] shrink-0 cursor-pointer rounded-lg text-center text-[13px] whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        expectedHeadcount === n
                          ? 'bg-sky-500 font-semibold text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-sky-50 hover:text-sky-700'
                      }`}
                    >
                      {n}人
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Initial Program Template */}
            <div>
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                <LayoutTemplate className="h-4 w-4 text-violet-600" />
                初始节目单模板
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => setPresetId('blank')}
                  className={`h-10 cursor-pointer rounded-xl border px-3 text-center text-[13px] whitespace-nowrap transition ${
                    presetId === 'blank'
                      ? 'border-[#3F2E72] bg-[#3F2E72] font-semibold text-white'
                      : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                  }`}
                >
                  空白新建
                </button>
                {STUDIO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPresetId(p.id)}
                    className={`h-10 cursor-pointer rounded-xl border px-2.5 text-center text-[13px] whitespace-nowrap transition ${
                      presetId === p.id
                        ? 'border-[#3F2E72] bg-[#3F2E72] font-semibold text-white'
                        : 'border-violet-200 bg-white text-slate-700 hover:border-violet-400'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Note */}
            <div className="flex flex-1 flex-col">
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#2B1F52]">
                <FileText className="h-4 w-4 text-violet-600" />
                备注（选填）
              </label>
              <textarea
                value={projectNote}
                onChange={(e) => setProjectNote(e.target.value)}
                placeholder="主办部门、预算范围或现场注意事项..."
                className="mt-2 min-h-[84px] flex-1 resize-none rounded-xl border border-violet-200 bg-[#FAF9FE] px-4 py-3 text-[13px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-violet-500 focus:bg-white"
              />
            </div>
          </div>

          {/* RIGHT: Full-Height Independent Excel Roster Import & Live Preview */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingFile(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setDraggingFile(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingFile(false);
              void handleExcelUpload(e.dataTransfer.files?.[0]);
            }}
            className={`flex min-h-[360px] flex-col rounded-2xl border p-6 shadow-2xs transition lg:col-span-6 ${
              draggingFile
                ? 'border-[#3F2E72] bg-violet-100/70'
                : 'border-violet-200/85 bg-white'
            }`}
          >
            {/* Header + Action Buttons in ONE single line */}
            <div className="flex flex-nowrap items-center justify-between gap-2 overflow-x-auto whitespace-nowrap">
              <div className="flex items-center gap-1.5">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                <span className="font-semibold text-[#2B1F52]">独立人员名单（选填）</span>
                <HelpHint
                  align="left"
                  text="下载 Excel 模板后可自由向右侧新增列（如分公司、桌号、岗位），上传后自动统计并完整保留全部字段。"
                />
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={downloadRosterTemplateExcel}
                  className="inline-flex h-9 w-[116px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-violet-300 bg-white text-[13px] font-medium whitespace-nowrap text-violet-900 transition hover:bg-violet-50"
                >
                  <Download className="h-3.5 w-3.5 text-violet-600" />
                  下载模板
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 w-[116px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3F2E72] text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#32235D]"
                >
                  <Upload className="h-3.5 w-3.5 text-amber-300" />
                  {uploadedRoster ? '重新上传' : '上传 Excel'}
                </button>
                {uploadedRoster && (
                  <button
                    type="button"
                    onClick={() => setUploadedRoster(null)}
                    className="cursor-pointer px-1 text-[13px] text-slate-500 hover:text-red-600"
                  >
                    清除
                  </button>
                )}
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                void handleExcelUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {uploadError && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Empty Dropzone OR Rich Live Preview Table */}
            {!uploadedRoster ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 flex flex-1 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-violet-300/80 bg-[#FAF9FE] p-8 text-center transition hover:border-[#3F2E72] hover:bg-violet-50/70"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-[#3F2E72]">
                  <Upload className="h-7 w-7" />
                </div>
                <div className="text-[14px] font-semibold text-[#2B1F52]">
                  拖拽 Excel / CSV 文件至此，或点击选择文件
                </div>
                <div className="flex flex-nowrap items-center gap-2 text-[13px] text-slate-500 whitespace-nowrap">
                  <span>支持格式：.xlsx / .xls / .csv</span>
                  <span>·</span>
                  <span>自动保留自定义新增列</span>
                </div>
              </button>
            ) : (
              <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3">
                {/* Single-row Compact Import Stats */}
                <div className="flex flex-nowrap items-center gap-2.5 overflow-x-auto rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-900 whitespace-nowrap">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="truncate font-semibold">{uploadedRoster.lastImportFileName}</span>
                  <span className="text-emerald-300">|</span>
                  <span>
                    人数 <strong className="font-mono text-[15px] font-bold">{rosterStats?.totalMembers}</strong>
                  </span>
                  <span>
                    字段 <strong className="font-mono text-[15px] font-bold">{rosterStats?.totalFields}</strong>
                  </span>
                  <span>
                    自定义{' '}
                    <strong className="font-mono text-[15px] font-bold">{rosterStats?.customFields.length}</strong>
                  </span>
                  <span>
                    部门{' '}
                    <strong className="font-mono text-[15px] font-bold">{rosterStats?.departmentCounts.length}</strong>
                  </span>
                </div>

                {/* Live Data Preview Table — Rule 11: max 7 visible rows */}
                <div
                  className={`overflow-auto rounded-xl border border-violet-100 ${
                    uploadedRoster.members.length > 7 ? 'h-[299px]' : 'min-h-0 flex-1'
                  }`}
                >
                  <table className="w-full border-collapse text-left text-[13px] whitespace-nowrap">
                    <thead className="sticky top-0 z-10 bg-[#F5F2FC] text-violet-900/85">
                      <tr>
                        <th className="w-10 px-3 py-2.5 text-center">#</th>
                        {uploadedRoster.fields.map((f) => (
                          <th key={f.key} className="px-3 py-2.5 font-semibold">
                            {f.label}
                            {!f.isBuiltIn && (
                              <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[13px] font-medium leading-none text-amber-800">
                                新增
                              </span>
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {uploadedRoster.members.map((m, i) => (
                        <tr key={m.id} className="hover:bg-violet-50/40">
                          <td className="px-3 py-2 text-center font-mono text-[15px] font-medium text-slate-500">
                            {i + 1}
                          </td>
                          {uploadedRoster.fields.map((f) => (
                            <td key={f.key} className="px-3 py-2 text-slate-800">
                              {m.values[f.key] || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex h-16 shrink-0 flex-nowrap items-center justify-between gap-4 border-t border-violet-200/80 bg-white px-6 text-[13px] whitespace-nowrap">
          <div className="flex items-center gap-3 text-slate-600">
            <span>
              场地：<strong className="text-slate-900">{venue}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              模板：
              <strong className="text-slate-900">
                {selectedPreset ? selectedPreset.label : '空白新建'}
              </strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              人数：<strong className="font-mono text-[15px] font-bold text-slate-900">{expectedHeadcount}</strong> 人
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-10 w-[128px] shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white text-center text-[13px] font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              className="h-10 w-[128px] shrink-0 cursor-pointer rounded-xl bg-gradient-to-r from-[#3F2E72] to-[#563A94] text-center text-[13px] font-semibold whitespace-nowrap text-white shadow-sm transition hover:brightness-110"
            >
              确认新建活动
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
