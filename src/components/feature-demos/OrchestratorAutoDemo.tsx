import React, { useState, useEffect } from 'react';
import {
  GripVertical,
  Users,
  Gift,
  Flame,
  Trophy,
  BarChart3,
  CheckCircle2,
  ShieldCheck,
  Clock,
  Award,
  Dices,
} from 'lucide-react';
import { AutoCursor } from '../AutoCursor';

export const OrchestratorAutoDemo: React.FC = () => {
  // 0: hover lib, 1: grab floating ghost, 2: drag over slot 03, 3: dropped, 4: toggle no-repeat
  const [step, setStep] = useState(0);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setStep((s) => (s + 1) % 5);
    }, 2100);
    return () => window.clearInterval(iv);
  }, []);

  const cursorMap = [
    { x: 18, y: 55, clicking: false, label: '选择「全屏红包雨」' },
    { x: 22, y: 55, clicking: true, label: '拖拽组件...' },
    { x: 63, y: 59, clicking: false, label: '插入至环节 03' },
    { x: 63, y: 59, clicking: true, label: '已插入 · 自动关联奖品池' },
    { x: 84, y: 12, clicking: true, label: '开启全局禁止重复中奖' },
  ];
  const cursor = cursorMap[step];

  const isInserted = step >= 3;
  const isNoRepeat = step === 4;

  return (
    <div className="relative flex min-h-[470px] flex-col justify-between overflow-hidden rounded-3xl border border-purple-200/18 bg-gradient-to-br from-[#21133B]/95 via-[#180E2E]/95 to-[#120A22]/98 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.82)]">
      {/* Studio Window Top Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-200/12 bg-white/[0.03] px-5 py-3.5 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300/75" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/75" />
          <span className="ml-2 font-medium text-purple-100/90">
            星燃活动编排工作台 · 2027 年度星耀盛典
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-emerald-300/90">
            <CheckCircle2 className="h-3 w-3" />
            自动保存
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 font-medium transition ${
              isNoRepeat
                ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300/60'
                : 'bg-white/[0.06] text-purple-200/65'
            }`}
          >
            禁止重复中奖：{isNoRepeat ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      {/* Main Choreography Area */}
      <div className="relative flex-1 p-5 sm:p-6">
        <AutoCursor
          x={cursor.x}
          y={cursor.y}
          clicking={cursor.clicking}
          label={cursor.label}
        />

        {/* Floating Dragged Ghost Card */}
        {(step === 1 || step === 2) && (
          <div
            className="pointer-events-none absolute z-20 flex w-52 items-center justify-between rounded-xl border border-amber-300/80 bg-gradient-to-r from-[#3D1D58] to-[#56253E] px-3.5 py-2.5 text-xs text-amber-100 shadow-2xl shadow-orange-950/75 transition-all duration-700"
            style={{
              left: step === 1 ? '12%' : '48%',
              top: step === 1 ? '50%' : '54%',
              transform: 'rotate(-1.5deg)',
            }}
          >
            <span className="flex items-center gap-2 font-semibold">
              <Flame className="h-3.5 w-3.5 text-amber-300" />
              全屏红包雨
            </span>
            <span className="font-mono text-[10px] text-amber-200">30 份 · 5m</span>
          </div>
        )}

        {/* Live Telemetry Strip */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.035] px-4 py-2.5 text-[11px] text-purple-100/80">
          <div className="flex items-center gap-5 tabular-nums">
            <span>
              已编排{' '}
              <strong className="font-mono text-sm text-white">{isInserted ? 4 : 3}</strong> 环节
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 text-amber-300" />
              总时长{' '}
              <strong className="font-mono text-sm text-white">{isInserted ? 40 : 35}m</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Award className="h-3 w-3 text-amber-300" />
              奖品配额{' '}
              <strong className="font-mono text-sm text-amber-300">
                {isInserted ? 58 : 28} 份
              </strong>
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300/90">
            <ShieldCheck className="h-3 w-3" />
            库存校验 0 冲突
          </span>
        </div>

        <div className="grid grid-cols-12 gap-5">
          {/* Left Library */}
          <div className="col-span-4 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-medium tracking-wider text-purple-200/50 uppercase">
              <span>玩法组件库</span>
              <span>6 款常用</span>
            </div>
            {[
              { name: '3D 扫码签到', tag: '暖场', icon: Users },
              { name: '滚动暂停抽奖', tag: '抽奖', icon: Gift },
              { name: '全屏红包雨', tag: '高燃', icon: Flame },
              { name: '摇一摇赛马', tag: '竞技', icon: Trophy },
              { name: '数字竞猜', tag: '悬念', icon: BarChart3 },
              { name: '幸运大转盘', tag: '趣味', icon: Dices },
            ].map((item) => {
              const Icon = item.icon;
              const active = item.name === '全屏红包雨' && step <= 1;
              return (
                <div
                  key={item.name}
                  className={`flex items-center justify-between rounded-xl px-2.5 py-2.5 text-[11px] transition ${
                    active
                      ? 'bg-orange-400/22 text-amber-100 ring-1 ring-amber-300/55'
                      : 'bg-white/[0.035] text-purple-100/75'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <GripVertical className="h-3 w-3 shrink-0 text-purple-300/40" />
                    <Icon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="hidden text-[9px] text-purple-200/50 sm:inline">{item.tag}</span>
                </div>
              );
            })}
          </div>

          {/* Right Rich Orchestration Timeline */}
          <div className="col-span-8 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] font-medium tracking-wider text-purple-200/50 uppercase">
              <span>活动执行时间轴</span>
              <span>库存配额与时长</span>
            </div>

            {[
              {
                num: '01',
                name: '扫码签到与弹幕暖场',
                prize: '入场伴手礼 × 20',
                dm: '全屏暖场弹幕',
                dur: '15m',
                stockPct: 100,
              },
              {
                num: '02',
                name: '全员数字竞猜热力图',
                prize: '一等奖 × 5',
                dm: '底部条带弹幕',
                dur: '10m',
                stockPct: 100,
              },
            ].map((st) => (
              <div
                key={st.num}
                className="flex items-center justify-between rounded-xl border border-purple-200/10 bg-white/[0.04] px-3.5 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-amber-300">
                      {st.num}
                    </span>
                    <span className="truncate font-medium text-white">{st.name}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 pl-6 text-[10px] text-purple-200/65">
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-amber-200/90">
                      {st.prize}
                    </span>
                    <span>{st.dm}</span>
                  </div>
                </div>
                <div className="text-right font-mono text-[10px] text-purple-200/65">
                  <div>{st.dur}</div>
                  <div className="mt-1.5 h-1 w-14 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-full rounded-full bg-emerald-400/80" />
                  </div>
                </div>
              </div>
            ))}

            {step === 2 && (
              <div className="flex items-center gap-2 py-0.5">
                <span className="h-2 w-2 rounded-full bg-amber-300" />
                <div className="h-0.5 flex-1 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 shadow-[0_0_12px_rgba(251,146,60,0.95)]" />
              </div>
            )}

            {isInserted && (
              <div className="flex items-center justify-between rounded-xl border border-amber-300/55 bg-gradient-to-r from-orange-400/20 to-rose-400/15 px-3.5 py-3 text-xs shadow-lg">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-amber-300">03</span>
                    <span className="truncate font-semibold text-amber-100">全屏红包雨</span>
                    <span className="rounded bg-amber-300/25 px-1.5 py-0.5 text-[9px] text-amber-100">
                      新拖入
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 pl-6 text-[10px] text-amber-100/80">
                    <span className="rounded bg-black/25 px-1.5 py-0.5">现金红包池 × 30</span>
                    <span>自动暂停普通弹幕</span>
                  </div>
                </div>
                <div className="text-right font-mono text-[10px] text-amber-200">
                  <div>5m</div>
                  <div className="mt-1 text-[9px]">已锁定库存</div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl border border-purple-200/10 bg-white/[0.04] px-3.5 py-3 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-amber-300">
                    {isInserted ? '04' : '03'}
                  </span>
                  <span className="truncate font-medium text-white">压轴特等奖分批抽取</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 pl-6 text-[10px] text-purple-200/65">
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-amber-200/90">
                    MacBook Pro × 3
                  </span>
                  <span>底部条带弹幕</span>
                </div>
              </div>
              <div className="text-right font-mono text-[10px] text-purple-200/65">
                <div>10m</div>
                <div className="mt-1.5 h-1 w-14 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-full rounded-full bg-emerald-400/80" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Studio Status Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-purple-200/10 bg-black/20 px-5 py-2.5 text-[10px] text-purple-200/60">
        <span>支持多活动并行 · 单环节独立启停与重置</span>
        <span className="font-mono text-amber-200/80">演练模式就绪 · 不消耗真实库存</span>
      </div>
    </div>
  );
};
