import React, { useState, useEffect } from 'react';
import { Eye, Layers, QrCode, Award, Sparkles, Sliders } from 'lucide-react';
import { AutoCursor } from '../AutoCursor';
import { StageTemplate } from '../../data/mockData';

interface ScreenEditorAutoDemoProps {
  title: string;
  themes: StageTemplate[];
  onStepChange?: (idx: number) => void;
}

export const ScreenEditorAutoDemo: React.FC<ScreenEditorAutoDemoProps> = ({
  title,
  themes,
  onStepChange,
}) => {
  const [step, setStep] = useState(0); // 0: 16:9 single, 1: dual split, 2: 32:9 ultrawide
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (manual) return;
    const iv = window.setInterval(() => {
      setStep((s) => {
        const next = (s + 1) % 3;
        onStepChange?.(next);
        return next;
      });
    }, 3100);
    return () => window.clearInterval(iv);
  }, [manual, onStepChange]);

  const activeTheme = themes[step] ?? themes[0];

  const cursor = [
    { x: 35, y: 89, clicking: true, label: '16:9 主舞台模式' },
    { x: 50, y: 89, clicking: true, label: '切换双区分屏 + 实时榜' },
    { x: 65, y: 89, clicking: true, label: '切换 32:9 超宽 LED' },
  ][step];

  const meta = [
    { res: '1920 × 1080', x: 160, y: 140, w: 1600, h: 720, selected: '滚动抽奖主池', opacity: '100%', z: 20 },
    { res: '1920 × 1080', x: 1280, y: 120, w: 560, h: 780, selected: '右侧实时榜单', opacity: '95%', z: 30 },
    { res: '3840 × 1080', x: 960, y: 110, w: 1920, h: 820, selected: '超宽中枢主屏', opacity: '100%', z: 25 },
  ][step];

  return (
    <div className="relative flex min-h-[470px] flex-col justify-between overflow-hidden rounded-3xl border border-purple-200/18 bg-[#150D29]/95 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.82)]">
      {!manual && (
        <AutoCursor
          x={cursor.x}
          y={cursor.y}
          clicking={cursor.clicking}
          label={cursor.label}
        />
      )}

      {/* Editor Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-200/12 bg-white/[0.03] px-4 py-3 text-[11px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-white">
            <Layers className="h-3.5 w-3.5 text-amber-300" />
            三栏式大屏可视化编辑器
          </span>
          <span className="rounded bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] text-amber-200">
            {meta.res}
          </span>
        </div>
        <div className="flex items-center gap-2.5 text-[10px] text-purple-200/65">
          <span>全局继承</span>
          <span className="text-purple-300/30">|</span>
          <span>历史版本 v4</span>
          <span className="text-purple-300/30">|</span>
          <span className="text-emerald-300">热发布无闪屏</span>
        </div>
      </div>

      {/* Authentic 3-Column Figma-like Workspace */}
      <div className="grid flex-1 grid-cols-12">
        {/* Left Layer Rail */}
        <div className="hidden border-r border-purple-200/10 bg-black/20 p-3 text-[10px] md:col-span-3 md:block">
          <div className="mb-2.5 font-medium tracking-wider text-purple-200/45 uppercase">
            组件与图层
          </div>
          <div className="space-y-1.5">
            {[
              { label: '企业 VI 抬头', active: false },
              { label: '滚动抽奖主池', active: step === 0 },
              { label: '右侧实时榜单', active: step === 1 },
              { label: '超宽中枢主屏', active: step === 2 },
              { label: '实时弹幕轨道', active: false },
              { label: '扫码签到卡片', active: false },
              { label: '剩余奖品库存', active: false },
            ].map((layer) => (
              <div
                key={layer.label}
                className={`flex items-center justify-between rounded-lg px-2 py-1.5 transition ${
                  layer.active
                    ? 'bg-orange-400/20 font-medium text-amber-100 ring-1 ring-amber-300/40'
                    : 'text-purple-200/65'
                }`}
              >
                <span className="truncate">{layer.label}</span>
                <Eye className="h-3 w-3 shrink-0 opacity-60" />
              </div>
            ))}
          </div>
        </div>

        {/* Center Live Rendered Stage Canvas */}
        <div className="col-span-12 flex flex-col justify-between p-4 md:col-span-6">
          <div
            className={`relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-purple-200/20 bg-gradient-to-br p-4 transition-all duration-700 ${activeTheme.bgClass}`}
          >
            {/* Subtle Figma Smart Center Alignment Guide */}
            <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px border-l border-dashed border-amber-300/20" />

            {/* Stage Header */}
            <div className="relative z-10 flex items-center justify-between text-[10px] text-purple-100/85">
              <span className="flex items-center gap-1.5 font-semibold text-white">
                <Sparkles className="h-3 w-3 text-amber-300" />
                {title}
              </span>
              <span className="font-mono text-amber-200">{activeTheme.name}</span>
            </div>

            {/* Morphing Stage Content */}
            <div className="relative z-10 my-auto py-4">
              {step === 0 && (
                <div className="relative mx-auto rounded-xl border border-amber-300/75 bg-black/30 p-4 text-center backdrop-blur-sm">
                  <span className="absolute -top-1 -left-1 h-2 w-2 bg-amber-300" />
                  <span className="absolute -top-1 -right-1 h-2 w-2 bg-amber-300" />
                  <span className="absolute -bottom-1 -left-1 h-2 w-2 bg-amber-300" />
                  <span className="absolute -bottom-1 -right-1 h-2 w-2 bg-amber-300" />
                  <div className="text-[10px] text-amber-200">特等奖 · MacBook Pro 16"</div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-[10px]">
                    {['林知夏', '陈思远', '周婉清'].map((n) => (
                      <div key={n} className="rounded-lg bg-white/[0.09] py-2.5 font-medium text-white">
                        {n}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-7 rounded-xl bg-black/25 p-3 text-center">
                    <div className="text-[10px] text-amber-200">主开奖区</div>
                    <div className="mt-2.5 space-y-1.5 text-[10px]">
                      <div className="rounded bg-white/10 py-2 text-white">陈思远 · 研发中心</div>
                      <div className="rounded bg-white/10 py-2 text-white">林知夏 · 产品设计</div>
                    </div>
                  </div>
                  <div className="relative col-span-5 rounded-xl border border-amber-300/75 bg-black/30 p-2.5 text-[9px]">
                    <span className="absolute -top-1 -left-1 h-2 w-2 bg-amber-300" />
                    <span className="absolute -top-1 -right-1 h-2 w-2 bg-amber-300" />
                    <span className="absolute -bottom-1 -left-1 h-2 w-2 bg-amber-300" />
                    <span className="absolute -bottom-1 -right-1 h-2 w-2 bg-amber-300" />
                    <div className="flex items-center justify-between text-amber-200">
                      <span>实时榜单</span>
                      <Award className="h-3 w-3" />
                    </div>
                    <div className="mt-2 space-y-1.5 text-purple-100/85">
                      <div>#1 陈思远 · 特等</div>
                      <div>#2 周婉清 · 一等</div>
                      <div>#3 陆明哲 · 一等</div>
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="grid grid-cols-12 gap-1.5 text-center text-[9px]">
                  <div className="col-span-3 flex flex-col justify-between rounded-lg bg-black/25 p-2">
                    <span className="text-purple-200/75">左屏签到</span>
                    <QrCode className="mx-auto my-2 h-7 w-7 text-amber-200" />
                    <span className="font-mono text-amber-200">548人</span>
                  </div>
                  <div className="relative col-span-6 rounded-lg border border-amber-300/75 bg-black/30 p-2.5">
                    <span className="absolute -top-1 -left-1 h-2 w-2 bg-amber-300" />
                    <span className="absolute -top-1 -right-1 h-2 w-2 bg-amber-300" />
                    <span className="absolute -bottom-1 -left-1 h-2 w-2 bg-amber-300" />
                    <span className="absolute -bottom-1 -right-1 h-2 w-2 bg-amber-300" />
                    <div className="text-[8px] text-amber-200 uppercase">32:9 超宽主屏</div>
                    <div className="mt-1 text-xs font-semibold text-white">压轴大奖揭晓</div>
                    <div className="mt-2 flex justify-center gap-1">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-white">林知夏</span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-white">陈思远</span>
                    </div>
                  </div>
                  <div className="col-span-3 flex flex-col justify-between rounded-lg bg-black/25 p-2">
                    <span className="text-purple-200/75">右屏库存</span>
                    <div className="my-auto font-mono text-sm font-semibold text-amber-300">
                      3/10
                    </div>
                    <span className="text-emerald-300">实时同步</span>
                  </div>
                </div>
              )}
            </div>

            {/* Stage Mini Danmaku Footer */}
            <div className="relative z-10 overflow-hidden border-t border-white/10 pt-2 text-[9px] text-purple-100/75">
              <div className="animate-danmaku flex gap-6 whitespace-nowrap" style={{ animationDuration: '16s' }}>
                <span>恭贺新岁，共赴新程</span>
                <span className="text-amber-200">实时组件拖拽同步生效</span>
                <span>点对点适配超宽 LED 巨幕</span>
              </div>
            </div>
          </div>

          {/* Bottom Interactive Layout Switcher */}
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {['16:9 单屏', '双区分屏', '32:9 超宽'].map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                onClick={() => {
                  setManual(true);
                  setStep(idx);
                  onStepChange?.(idx);
                }}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] transition ${
                  step === idx
                    ? 'bg-gradient-to-r from-amber-300 to-orange-400 font-semibold text-[#1B1028]'
                    : 'bg-white/[0.05] text-purple-100/70 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Right Property Inspector Panel */}
        <div className="hidden border-l border-purple-200/10 bg-black/20 p-3 text-[10px] md:col-span-3 md:block">
          <div className="mb-2.5 flex items-center gap-1.5 font-medium tracking-wider text-purple-200/45 uppercase">
            <Sliders className="h-3 w-3 text-amber-300" />
            属性面板
          </div>
          <div className="space-y-3">
            <div>
              <div className="text-[9px] text-purple-200/50">当前选中组件</div>
              <div className="mt-1 font-medium text-amber-200">{meta.selected}</div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              <div className="rounded bg-white/[0.05] px-2 py-1 text-purple-100">X: {meta.x}</div>
              <div className="rounded bg-white/[0.05] px-2 py-1 text-purple-100">Y: {meta.y}</div>
              <div className="rounded bg-white/[0.05] px-2 py-1 text-purple-100">W: {meta.w}</div>
              <div className="rounded bg-white/[0.05] px-2 py-1 text-purple-100">H: {meta.h}</div>
            </div>
            <div className="flex justify-between text-purple-200/70">
              <span>层级 Z</span>
              <span className="font-mono text-white">{meta.z}</span>
            </div>
            <div className="flex justify-between text-purple-200/70">
              <span>不透明度</span>
              <span className="font-mono text-white">{meta.opacity}</span>
            </div>
            <div className="border-t border-purple-200/10 pt-2.5">
              <div className="text-[9px] text-purple-200/50">主题色系</div>
              <div className="mt-1.5 flex gap-1.5">
                {['#FDBA74', '#FB923C', '#F9A8D4', '#A855F7'].map((c) => (
                  <span
                    key={c}
                    className="h-4 w-4 rounded-full ring-1 ring-white/25"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
