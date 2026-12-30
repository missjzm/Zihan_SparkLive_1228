import React, { useState, useEffect } from 'react';
import { X, Maximize, Minimize, Award, Users, Sparkles } from 'lucide-react';
import { StageTemplate, MOCK_EMPLOYEES, DANMAKU_POOL } from '../data/mockData';

interface FullscreenStageModalProps {
  template: StageTemplate | null;
  companyName: string;
  onClose: () => void;
}

export const FullscreenStageModal: React.FC<FullscreenStageModalProps> = ({
  template,
  companyName,
  onClose,
}) => {
  const [rolling, setRolling] = useState(false);
  const [cards, setCards] = useState(MOCK_EMPLOYEES.slice(0, 3));
  const [isNativeFs, setIsNativeFs] = useState(false);

  useEffect(() => {
    if (!template) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ') {
        e.preventDefault();
        setRolling((r) => !r);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [template, onClose]);

  useEffect(() => {
    if (!rolling) return;
    const timer = window.setInterval(() => {
      const shuffled = [...MOCK_EMPLOYEES].sort(() => Math.random() - 0.5);
      setCards(shuffled.slice(0, 3));
    }, 65);
    return () => window.clearInterval(timer);
  }, [rolling]);

  if (!template) return null;

  const toggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsNativeFs(true);
      } else {
        await document.exitFullscreen();
        setIsNativeFs(false);
      }
    } catch {
      // Ignore if browser blocks fullscreen API
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col justify-between overflow-x-hidden overflow-y-auto [&>*]:shrink-0 bg-gradient-to-br p-6 sm:p-10 ${template.bgClass}`}
    >
      {/* Ambient Glow */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-96 w-[720px] -translate-x-1/2 rounded-full opacity-25 blur-[130px]"
        style={{ backgroundColor: template.accentHex }}
      />

      {/* Top Stage Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-black text-slate-950 shadow-xl"
            style={{ backgroundColor: template.accentHex }}
          >
            {(companyName || '星').slice(0, 1)}
          </div>
          <div>
            <div className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {companyName || '星燃科技'} · {template.name}
            </div>
            <div className="text-xs text-slate-300">
              {template.prizeTitle} — {template.prizeSub}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 sm:inline-flex">
            <Users className="h-3.5 w-3.5" />
            548 人实时在线
          </span>
          <button
            onClick={toggleBrowserFullscreen}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/35 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/15"
          >
            {isNativeFs ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            {isNativeFs ? '退出浏览器全屏' : '进入真全屏 (F11)'}
          </button>
          <button
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
              }
              onClose();
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-black/45 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-rose-500/30 hover:text-white"
          >
            <X className="h-4 w-4" />
            退出预览
          </button>
        </div>
      </div>

      {/* Live Danmaku Banner */}
      <div className="relative z-10 mt-6 overflow-hidden rounded-2xl border border-white/10 bg-black/30 py-3">
        <div
          className="animate-danmaku flex gap-10 whitespace-nowrap text-sm font-medium"
          style={{ animationDuration: '20s' }}
        >
          {DANMAKU_POOL.map((d, idx) => (
            <span key={idx} style={{ color: d.color }} className="inline-flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 opacity-80" />
              {d.text}
            </span>
          ))}
        </div>
      </div>

      {/* Main Stage Centerpiece */}
      <div className="relative z-10 my-auto py-8">
        <div className="mx-auto max-w-5xl text-center">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold ${template.accentBg}`}
          >
            <Award className="h-4 w-4" />
            {template.prizeTitle}
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {cards.map((emp) => (
              <div
                key={emp.id}
                className="rounded-3xl border border-white/15 bg-white/[0.06] p-7 text-center shadow-2xl backdrop-blur-xl transition"
                style={{
                  borderColor: !rolling ? `${template.accentHex}88` : undefined,
                }}
              >
                <div
                  className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br ${emp.hue} text-2xl font-black text-slate-950 shadow-xl`}
                >
                  {emp.name.slice(0, 1)}
                </div>
                <div className="mt-5 text-2xl font-extrabold text-white">{emp.name}</div>
                <div className="mt-1 text-sm text-slate-300">{emp.dept}</div>
                <div
                  className="mt-1.5 font-mono text-xs font-semibold"
                  style={{ color: template.accentHex }}
                >
                  {emp.empNo}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Stage Controls */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
        <div className="text-xs text-slate-300">
          快捷键提示：按 <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">Space</kbd>{' '}
          空格键开始/停止模拟开奖 · 按{' '}
          <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono">ESC</kbd> 返回官网
        </div>
        <button
          onClick={() => setRolling((r) => !r)}
          className="cursor-pointer rounded-2xl px-8 py-3.5 text-base font-extrabold text-slate-950 shadow-2xl transition hover:brightness-110 active:scale-95"
          style={{
            backgroundColor: rolling ? '#F43F5E' : template.accentHex,
            color: rolling ? '#FFFFFF' : '#020617',
          }}
        >
          {rolling ? '停止 · 锁定中奖人' : '开始模拟滚动开奖'}
        </button>
      </div>
    </div>
  );
};
