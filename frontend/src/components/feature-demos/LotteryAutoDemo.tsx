import React, { useState, useEffect } from 'react';
import { ShieldCheck, Ban, RotateCcw, Lock } from 'lucide-react';
import { AutoCursor } from '../AutoCursor';

const ROLL_FRAMES = [
  [
    { name: '陈思远', dept: '研发中心', id: 'XR-0118', hue: 'from-amber-300 to-orange-400' },
    { name: '林知夏', dept: '产品设计', id: 'XR-0102', hue: 'from-orange-300 to-rose-400' },
    { name: '周婉清', dept: '品牌市场', id: 'XR-0135', hue: 'from-rose-300 to-fuchsia-400' },
  ],
  [
    { name: '陆明哲', dept: '算法架构', id: 'XR-0149', hue: 'from-amber-200 to-rose-400' },
    { name: '沈佳宁', dept: '客户成功', id: 'XR-0162', hue: 'from-fuchsia-300 to-purple-400' },
    { name: '顾承宇', dept: '云原生部', id: 'XR-0174', hue: 'from-amber-300 to-pink-400' },
  ],
  [
    { name: '许诺言', dept: '战略运营', id: 'XR-0188', hue: 'from-orange-300 to-amber-400' },
    { name: '唐景行', dept: '解决方案', id: 'XR-0205', hue: 'from-rose-300 to-orange-400' },
    { name: '苏晚晴', dept: '财务法务', id: 'XR-0219', hue: 'from-amber-300 to-rose-400' },
  ],
];

const HEATMAP_VALS = [14, 22, 31, 38, 46, 55, 62, 74, 80, 96, 84, 70, 58, 49, 41, 34, 27, 22, 16, 12];

export const LotteryAutoDemo: React.FC = () => {
  const [step, setStep] = useState(0);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setStep((s) => (s + 1) % 5);
    }, 2700);
    return () => window.clearInterval(iv);
  }, []);

  useEffect(() => {
    if (step !== 0) return;
    const fast = window.setInterval(() => setFrame((f) => f + 1), 85);
    return () => window.clearInterval(fast);
  }, [step]);

  const cards = step === 0 ? ROLL_FRAMES[frame % 3] : ROLL_FRAMES[0];

  const cursorMap = [
    { x: 50, y: 84, clicking: false, label: '高速滚动 548 人候选池' },
    { x: 50, y: 84, clicking: true, label: '点击停止 · 锁定中奖名单' },
    { x: 80, y: 63, clicking: true, label: '不在场？作废并自动回补库存' },
    { x: 78, y: 11, clicking: true, label: '切换数字竞猜模式' },
    { x: 52, y: 48, clicking: false, label: '解密目标值 618 · 热力图揭晓' },
  ];
  const cursor = cursorMap[step];

  const remainingStock = step === 0 ? 9 : step === 1 ? 6 : step === 2 ? 7 : 6;

  return (
    <div className="relative flex min-h-[460px] flex-col justify-between overflow-hidden rounded-3xl border border-purple-200/18 bg-gradient-to-br from-[#23143F]/95 via-[#2C174B]/92 to-[#3A1C3D]/92 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.82)]">
      <AutoCursor x={cursor.x} y={cursor.y} clicking={cursor.clicking} label={cursor.label} />

      {/* Top Fair-Draw Governance Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/20 px-5 py-3.5 text-[11px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            CSPRNG 真随机引擎
          </span>
          <span className="hidden font-mono text-[10px] text-purple-200/55 sm:inline">
            #sha256:8f3a...e91c
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-amber-200 tabular-nums">
            剩余库存 {remainingStock} / 9
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 ${
              step <= 2 ? 'bg-amber-400/20 font-medium text-amber-200' : 'text-purple-200/50'
            }`}
          >
            滚动开奖
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 ${
              step >= 3 ? 'bg-amber-400/20 font-medium text-amber-200' : 'text-purple-200/50'
            }`}
          >
            数字竞猜
          </span>
        </div>
      </div>

      {/* Main Stage Body */}
      <div className="flex flex-1 flex-col justify-between p-6">
        {step <= 2 ? (
          <>
            {/* Batch Progress Bar */}
            <div className="mb-5 flex items-center justify-between text-[11px] text-purple-200/75">
              <span>特等奖 · 第 2 / 3 批次（本轮抽取 3 人）</span>
              <span className="font-mono text-amber-200">禁止重复中奖已开启</span>
            </div>

            <div className="my-auto grid grid-cols-3 gap-3.5">
              {cards.map((emp, idx) => {
                const isVoided = step === 2 && idx === 2;
                const isLocked = step >= 1 && !isVoided;
                return (
                  <div
                    key={emp.id}
                    className={`rounded-2xl border p-5 text-center transition-all duration-300 ${
                      isVoided
                        ? 'border-rose-400/50 bg-rose-500/12 opacity-65'
                        : isLocked
                          ? 'border-amber-300/65 bg-gradient-to-b from-orange-400/20 to-rose-400/12 shadow-lg shadow-orange-950/40'
                          : 'border-white/10 bg-white/[0.04]'
                    }`}
                  >
                    <div
                      className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br ${emp.hue} text-sm font-bold text-[#1B1028] shadow-md`}
                    >
                      {emp.name.slice(0, 1)}
                    </div>
                    <div className="mt-3 text-base font-semibold text-white">{emp.name}</div>
                    <div className="mt-0.5 text-[11px] text-purple-200/70">
                      {emp.dept} · {emp.id}
                    </div>
                    <div className="mt-3">
                      {isVoided ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 px-2.5 py-0.5 text-[10px] text-rose-200">
                          <Ban className="h-2.5 w-2.5" />
                          已作废 · 库存+1
                        </span>
                      ) : isLocked ? (
                        <span className="inline-block rounded-full bg-amber-300/20 px-2.5 py-0.5 text-[10px] font-medium text-amber-200">
                          中奖已落库
                        </span>
                      ) : (
                        <span className="text-[10px] text-purple-200/45">高速抽取中</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs">
              <span className="text-[11px] text-purple-100/75">
                {step === 0
                  ? 'Redis 分布式锁与幂等校验就绪'
                  : step === 1
                    ? '已原子扣减库存并推送小程序核销码'
                    : '已作废不在场记录，库存自动回补 +1 并开启补抽'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
                  step === 0
                    ? 'bg-rose-500 text-white'
                    : step === 2
                      ? 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/50'
                      : 'bg-gradient-to-r from-amber-300 to-orange-400 text-[#1B1028]'
                }`}
              >
                {step === 2 && <RotateCcw className="h-3 w-3" />}
                {step === 0 ? '停止开奖' : step === 1 ? '本轮已锁定' : '触发 1 人补抽'}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-purple-200/75">
                <Lock className="h-3.5 w-3.5 text-amber-300" />
                <span>区间 1 – 1000 · 528 人已提交</span>
              </div>
              <div className="font-mono text-xl font-semibold text-amber-300">
                目标值：{step === 4 ? '618' : '****（AES-256 加密锁定）'}
              </div>
            </div>

            {/* 20-Bucket Glowing Distribution Heatmap with Target Anchor */}
            <div className="relative my-5 flex h-36 items-end gap-1 rounded-2xl bg-black/25 px-3.5 pt-7 pb-2.5">
              {step === 4 && (
                <div
                  className="pointer-events-none absolute top-1.5 bottom-2.5 border-l border-dashed border-amber-300/85"
                  style={{ left: '49%' }}
                >
                  <span className="ml-1.5 rounded bg-amber-300 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1B1028]">
                    目标 618
                  </span>
                </div>
              )}

              {HEATMAP_VALS.map((h, i) => {
                const isTarget = step === 4 && i === 9;
                return (
                  <div key={i} className="flex h-full flex-1 flex-col justify-end">
                    <div
                      className={`w-full rounded-t transition-all duration-500 ${
                        isTarget
                          ? 'bg-gradient-to-t from-rose-400 via-orange-400 to-amber-300 shadow-[0_0_18px_rgba(251,146,60,0.9)]'
                          : 'bg-purple-200/24'
                      }`}
                      style={{ height: `${step === 3 ? Math.max(12, h - 24) : h}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Millisecond Tie-Breaker Leaderboard */}
            <div className="grid grid-cols-3 gap-2.5 text-center text-[11px]">
              {[
                { rank: '#1', name: '陈思远', guess: 617, diff: 1, ms: '19:42:01.088' },
                { rank: '#2', name: '林知夏', guess: 620, diff: 2, ms: '19:42:01.214' },
                { rank: '#3', name: '周婉清', guess: 615, diff: 3, ms: '19:42:02.041' },
              ].map((row) => (
                <div key={row.rank} className="rounded-xl bg-white/[0.05] px-2.5 py-2.5">
                  <div className="font-medium text-white">
                    <span className="mr-1 font-mono text-amber-300">{row.rank}</span>
                    {row.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-amber-200">
                    猜 {row.guess} · 差 {row.diff}
                  </div>
                  <div className="mt-0.5 font-mono text-[9px] text-purple-200/50">{row.ms}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[10px] text-purple-200/60">
              <span>并列规则支持：毫秒提交时间优先 / 全部中奖 / 临界加赛</span>
              <span className="font-mono text-emerald-300/85">零前端抓包泄漏</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
