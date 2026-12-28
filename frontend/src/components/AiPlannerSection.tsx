import { generatePlan, errorText } from '../services/apiClient';
import React, { useState, useEffect } from 'react';
import {
  Wand2,
  ArrowDownToLine,
  Check,
  Maximize2,
  ExternalLink,
  Clock,
  Layers,
} from 'lucide-react';
import {
  DEFAULT_AI_INPUT,
  GeneratedEventPlan,
  HEADCOUNT_OPTIONS,
  VENUE_OPTIONS,
  VIBE_OPTIONS,
  PLAY_PREF_OPTIONS,
  PlayPrefOption,
  StructuredAiInput,
  DEFAULT_EVENT_PLAN,
  parsePromptToStructuredInput,
} from '../data/aiPlanner';

interface AiPlannerSectionProps {
  externalRequest?: { prompt: string; nonce: number } | null;
  onImportPlan: (plan: GeneratedEventPlan) => void;
  onOpenInOrchestrator?: (plan: GeneratedEventPlan) => void;
  onPreviewImportedStage: (plan: GeneratedEventPlan) => void;
}

const MINI_STAGE_BG: Record<GeneratedEventPlan['themeId'], string> = {
  aurora: 'from-[#1F143B] via-[#311A52] to-[#4A213F]',
  sky: 'from-[#261434] via-[#3F1B3D] to-[#56262A]',
  orchid: 'from-[#221542] via-[#381C5C] to-[#4E235E]',
};

export const AiPlannerSection: React.FC<AiPlannerSectionProps> = ({
  externalRequest,
  onImportPlan,
  onOpenInOrchestrator,
  onPreviewImportedStage,
}) => {
  const [form, setForm] = useState<StructuredAiInput>(DEFAULT_AI_INPUT);
  const [generating, setGenerating] = useState(false);
  const [draftPlan, setDraftPlan] = useState<GeneratedEventPlan>(DEFAULT_EVENT_PLAN);
  const [importedId, setImportedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const sequence = React.useRef(0);

  const runGenerate = async (nextForm: StructuredAiInput) => {
    const token = ++sequence.current;
    setGenerating(true);
    setError('');
    setImportedId(null);
    try {
      const plan = await generatePlan(nextForm);
      if (token === sequence.current) setDraftPlan(plan);
    } catch (err) {
      if (token === sequence.current) setError(errorText(err));
    } finally {
      if (token === sequence.current) setGenerating(false);
    }
  };

  useEffect(() => {
    if (!externalRequest) return;
    const parsed = parsePromptToStructuredInput(externalRequest.prompt);
    setForm(parsed);
    runGenerate(parsed);
  }, [externalRequest]);

  const togglePlay = (play: PlayPrefOption) => {
    setForm((prev) => {
      const exists = prev.plays.includes(play);
      const nextPlays = exists
        ? prev.plays.filter((p) => p !== play)
        : [...prev.plays, play];
      return { ...prev, plays: nextPlays.length > 0 ? nextPlays : prev.plays };
    });
  };

  const handleImport = () => {
    onImportPlan(draftPlan);
    setImportedId(draftPlan.id);
  };

  const isImported = importedId === draftPlan.id;

  const totalMinutes = draftPlan.stages.reduce((sum, st) => {
    const match = st.duration.match(/\d+/);
    return sum + (match ? Number(match[0]) : 10);
  }, 0);

  return (
    <section id="ai-planner" className="border-t border-purple-200/10 py-28 sm:py-36">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8 lg:px-10">
        {/* Concise Heading — Zero Filler Copy */}
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-amber-300/85 uppercase">
            AI Orchestration
          </p>
          <h2 className="mt-2.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            AI 智能编排与模板导入
          </h2>
        </div>

        {/* Clean Split Studio: Left Parameters -> Right Blueprint */}
        <div className="mt-9 grid gap-7 lg:grid-cols-12 lg:items-stretch">
          {/* LEFT: Structured Activity Options */}
          <div className="glass-panel flex flex-col justify-between rounded-3xl p-6 sm:p-7 lg:col-span-5">
            <div className="space-y-5">
              {/* 1. Headcount */}
              <div>
                <div className="text-xs font-medium text-purple-100/85">参与人数</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {HEADCOUNT_OPTIONS.map((opt) => {
                    const active = form.headcount === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, headcount: opt }))}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-xs transition ${
                          active
                            ? 'border-amber-300/60 bg-orange-400/20 font-medium text-amber-100'
                            : 'border-purple-200/14 bg-white/[0.03] text-purple-200/75 hover:border-purple-200/30 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Venue Size / Type */}
              <div>
                <div className="text-xs font-medium text-purple-100/85">场地规格</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {VENUE_OPTIONS.map((opt) => {
                    const active = form.venue === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, venue: opt }))}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-xs transition ${
                          active
                            ? 'border-amber-300/60 bg-orange-400/20 font-medium text-amber-100'
                            : 'border-purple-200/14 bg-white/[0.03] text-purple-200/75 hover:border-purple-200/30 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Desired Atmosphere */}
              <div>
                <div className="text-xs font-medium text-purple-100/85">期望氛围</div>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {VIBE_OPTIONS.map((opt) => {
                    const active = form.vibe === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, vibe: opt }))}
                        className={`cursor-pointer rounded-xl border py-2 text-xs transition ${
                          active
                            ? 'border-amber-300/60 bg-orange-400/20 font-medium text-amber-100'
                            : 'border-purple-200/14 bg-white/[0.03] text-purple-200/75 hover:border-purple-200/30 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Interactive Play Preferences (Multi-select) */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-purple-100/85">期望互动环节</span>
                  <span className="text-[11px] text-purple-200/50">可多选</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PLAY_PREF_OPTIONS.map((opt) => {
                    const active = form.plays.includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => togglePlay(opt)}
                        className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs transition ${
                          active
                            ? 'border-amber-300/60 bg-orange-400/20 font-medium text-amber-100'
                            : 'border-purple-200/14 bg-white/[0.03] text-purple-200/75 hover:border-purple-200/30 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Optional Brief Note */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-purple-100/85">补充期待</span>
                  <span className="text-[11px] text-purple-200/50">选填</span>
                </div>
                <textarea
                  rows={2}
                  value={form.extraNote}
                  onChange={(e) => setForm((f) => ({ ...f, extraNote: e.target.value }))}
                  placeholder="输入活动主题、奖品预算或特殊需求..."
                  className="mt-2 w-full resize-none rounded-xl border border-purple-200/18 bg-white/[0.05] px-3.5 py-2.5 text-xs leading-relaxed text-white placeholder:text-purple-200/40 outline-none transition focus:border-amber-300/60"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => runGenerate(form)}
              disabled={generating}
              className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 px-6 py-3 text-sm font-semibold text-[#1B1028] shadow-lg shadow-orange-500/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Wand2 className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? '生成方案中...' : '生成编排方案'}
            </button>
            {error && <p role="alert" className="mt-2 text-sm text-rose-200">{error}</p>}
          </div>

          {/* RIGHT: Instant Visual Output (Matched Stage + Timeline + Import) */}
          <div className="glass-panel relative flex flex-col justify-between rounded-3xl p-6 sm:p-8 lg:col-span-7">
            {generating && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-3xl bg-[#1A112F]/82 backdrop-blur-sm">
                <Wand2 className="h-7 w-7 animate-spin text-amber-300" />
                <p className="mt-3 text-sm font-medium text-white">正在匹配流程与大屏模板...</p>
              </div>
            )}

            <div>
              {/* Compact Result Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-purple-200/70">
                <span className="font-medium text-amber-200">AI 生成方案</span>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5 text-amber-300/80" />
                    {draftPlan.stages.length} 个环节
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-amber-300/80" />
                    约 {totalMinutes} 分钟
                  </span>
                </div>
              </div>

              {/* Matched Stage Preview */}
              <div
                className={`relative mt-4 overflow-hidden rounded-2xl border border-purple-200/18 bg-gradient-to-br px-6 py-5 transition-all duration-500 ${
                  MINI_STAGE_BG[draftPlan.themeId]
                }`}
              >
                <div className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-orange-400/20 blur-3xl" />
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-medium text-amber-200">{draftPlan.scaleLabel}</span>
                      <span className="text-purple-300/40">·</span>
                      <span className="text-purple-100/80">主题：{draftPlan.themeName}</span>
                    </div>
                    <h3 className="mt-1.5 text-xl font-semibold text-white">{draftPlan.title}</h3>
                    <p className="mt-1 text-xs text-purple-100/75">{draftPlan.vibeNote}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPreviewImportedStage(draftPlan)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:bg-black/45"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-amber-200" />
                    预览大屏
                  </button>
                </div>
              </div>

              {/* Clean Vertical Agenda Timeline */}
              <div className="mt-6">
                <div className="relative space-y-5 pl-6 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-gradient-to-b before:from-amber-300/60 before:via-orange-400/35 before:to-purple-300/15">
                  {draftPlan.stages.map((st, idx) => (
                    <div
                      key={`${draftPlan.id}-${st.order}`}
                      className="relative flex flex-wrap items-baseline justify-between gap-2"
                    >
                      <span className="absolute top-1.5 -left-[22px] h-2.5 w-2.5 rounded-full border-2 border-[#23153D] bg-amber-300 shadow-[0_0_10px_rgba(251,146,60,0.9)]" />

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-amber-300">
                            0{idx + 1}
                          </span>
                          <span className="text-sm font-medium text-white">{st.name}</span>
                          <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[11px] text-amber-100/90">
                            {st.play}
                          </span>
                        </div>
                        <div className="mt-1 pl-7 text-xs text-purple-200/65">{st.prize}</div>
                      </div>

                      <span className="shrink-0 font-mono text-xs text-purple-200/60">
                        {st.duration}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Import Bar */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-purple-200/12 pt-5">
              <div className="text-xs text-purple-200/65">
                弹幕策略：<span className="text-purple-100/90">{draftPlan.danmakuStrategy}</span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {onOpenInOrchestrator && (
                  <button
                    type="button"
                    onClick={() => onOpenInOrchestrator(draftPlan)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/45 bg-orange-400/15 px-4 py-2 text-xs font-medium text-amber-100 transition hover:bg-orange-400/25 hover:text-white"
                  >
                    在编排器中精修
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleImport}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition ${
                    isImported
                      ? 'border border-amber-300/45 bg-amber-400/18 text-amber-100'
                      : 'bg-white text-[#1B1028] shadow-md hover:bg-amber-50'
                  }`}
                >
                  {isImported ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      已导入模板
                    </>
                  ) : (
                    <>
                      <ArrowDownToLine className="h-3.5 w-3.5" />
                      导入至模板
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
