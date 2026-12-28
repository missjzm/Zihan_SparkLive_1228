import React, { useState, useEffect } from 'react';
import { ShieldCheck, Activity, Award, Layers, Zap, Filter } from 'lucide-react';
import { AutoCursor } from '../AutoCursor';
import { DANMAKU_POOL } from '../../data/mockData';

export const DanmakuAutoDemo: React.FC = () => {
  // 0: full screen multi-tier, 1: bottom strip, 2: DFA sensitive intercept + recall, 3: clear screen
  const [step, setStep] = useState(0);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setStep((s) => (s + 1) % 4);
    }, 2800);
    return () => window.clearInterval(iv);
  }, []);

  const cursor = [
    { x: 24, y: 89, clicking: true, label: '全屏暖场 · 3 级优先级' },
    { x: 43, y: 89, clicking: true, label: '切换底部条带不遮主屏' },
    { x: 63, y: 89, clicking: true, label: 'DFA 0.3ms 敏感词拦截' },
    { x: 81, y: 89, clicking: true, label: '一键清屏复位轨道' },
  ][step];

  return (
    <div className="space-y-10">
      {/* Header + Live 500+ Concurrency Telemetry */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2.5 text-lg font-bold tracking-wide sm:text-xl">
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
            <span className="font-mono text-amber-200">03.6</span>
            <span className="text-amber-300/60">·</span>
            <span className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">
              弹幕交互系统
            </span>
          </div>
          <h3 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            500+ 人同屏刷屏依然 60 帧，内容管控毫秒响应
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-mono text-xs text-purple-100/85">
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <Activity className="h-4 w-4" />
            60 FPS · DOM 池化 48/60
          </span>
          <span>在线 612 人</span>
          <span className="text-amber-200">峰值 186 条/秒</span>
        </div>
      </div>

      {/* Full-Width Borderless Multi-Tier Danmaku Theater */}
      <div className="relative overflow-hidden border-y border-purple-200/14 py-9">
        <AutoCursor x={cursor.x} y={cursor.y} clicking={cursor.clicking} label={cursor.label} />

        {/* Live Moderation Intercept Toast (Step 2) */}
        <div className="mb-5 flex h-7 items-center justify-center">
          {step === 2 ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-rose-400/45 bg-rose-500/20 px-4 py-1 text-xs text-rose-100 shadow-lg">
              <ShieldCheck className="h-3.5 w-3.5 text-rose-300" />
              内容安全引擎：0.3ms 自动拦截违禁词 1 条 · 人工撤回 1 条 · 零上墙泄漏
            </span>
          ) : (
            <span className="text-xs text-purple-200/50">
              {step === 0
                ? '全屏暖场模式 · P0 公告 / P1 中奖恭喜 / P2 普通弹幕三层轨道并行'
                : step === 1
                  ? '底部条带模式 · 自动避让主舞台核心开奖区域'
                  : '控场清屏模式 · 所有轨道节点已即时回收'}
            </span>
          )}
        </div>

        {/* 4 Lush Priority Tracks */}
        <div className="flex h-48 flex-col justify-between">
          {step === 3 ? (
            <div className="my-auto text-center text-sm tracking-widest text-purple-200/45 uppercase">
              已一键清屏 · 60 个复用节点已瞬间回收归零
            </div>
          ) : (
            <>
              {/* P0 Top System Announcement */}
              {step !== 1 && (
                <div className="flex justify-center">
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-gradient-to-r from-amber-400/20 via-orange-400/20 to-rose-400/20 px-5 py-1.5 text-xs font-medium text-amber-100 shadow-md">
                    <Award className="h-3.5 w-3.5 text-amber-300" />
                    P0 置顶系统公告：压轴特等奖即将开启，请全员保持小程序在线
                  </span>
                </div>
              )}

              {/* P1 Highlighted Winner Danmaku Track */}
              {step !== 1 && (
                <div className="overflow-hidden">
                  <div
                    className="animate-danmaku flex gap-10 whitespace-nowrap text-sm"
                    style={{ animationDuration: '22s' }}
                  >
                    <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-orange-400/20 px-4 py-1 font-medium text-amber-100">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-300 text-[10px] font-bold text-[#1B1028]">
                        陈
                      </span>
                      恭喜研发中心「陈思远」喜获特等奖 MacBook Pro
                    </span>
                    {DANMAKU_POOL.slice(0, 4).map((d, i) => (
                      <span key={`p1-${i}`} style={{ color: d.color }}>
                        {d.text}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* P2 Track A */}
              {step !== 1 && (
                <div className="overflow-hidden">
                  <div
                    className="animate-danmaku flex gap-10 whitespace-nowrap text-xs text-purple-100/80"
                    style={{ animationDuration: '30s' }}
                  >
                    {DANMAKU_POOL.map((d, i) => (
                      <span key={`p2a-${i}`} className="rounded-full bg-white/[0.045] px-3.5 py-1">
                        {d.text}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* P2 Track B (Always visible in bottom strip mode too) */}
              <div className="mt-auto overflow-hidden">
                <div
                  className="animate-danmaku flex gap-10 whitespace-nowrap text-xs text-purple-100/85"
                  style={{ animationDuration: '26s' }}
                >
                  {[...DANMAKU_POOL].reverse().map((d, i) => (
                    <span key={`p2b-${i}`} className="rounded-full bg-white/[0.06] px-3.5 py-1">
                      {d.text}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Floating Control Strip */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs">
          {['全屏暖场', '底部条带', '敏感词机审与撤回', '一键清屏'].map((ctrl, idx) => (
            <span
              key={ctrl}
              className={`rounded-full px-4 py-1.5 transition ${
                step === idx
                  ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 font-semibold text-[#1B1028]'
                  : 'bg-white/[0.05] text-purple-200/65'
              }`}
            >
              {ctrl}
            </span>
          ))}
        </div>
      </div>

      {/* Bottom Open 3-Column Concurrency & Moderation Specs */}
      <div className="grid gap-6 text-xs sm:grid-cols-3">
        <div className="flex items-start gap-3">
          <Filter className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <div className="font-medium text-white">先发后审 / 先审后发双模式</div>
            <div className="mt-1 text-purple-200/65">支持企业自定义敏感词库、单条撤回与用户禁言。</div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Layers className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <div className="font-medium text-white">随环节自动切换模式</div>
            <div className="mt-1 text-purple-200/65">暖场全屏互动，开奖自动收束至底部或关闭。</div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <div className="font-medium text-white">队列削峰与智能丢帧</div>
            <div className="mt-1 text-purple-200/65">200ms 合包广播，高并发丢帧永不丢弃中奖高亮弹幕。</div>
          </div>
        </div>
      </div>
    </div>
  );
};
