import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Gift,
  Trophy,
  Flame,
  BarChart3,
  MessageSquareText,
  Sparkles,
  Vote,
  HelpCircle,
  X,
} from 'lucide-react';
import { ActivityModule, StageCategory } from '../../types/studio';

interface ModuleHoverPreviewProps {
  module: ActivityModule;
  anchorRect: { top: number; right: number; height: number };
  categoryBadgeClass: string;
  categoryLabel: string;
  pinned?: boolean;
  onClose?: () => void;
}

const NAMES_POOL = ['林知夏', '陈思远', '周婉清', '陆明哲', '沈佳宁', '顾承宇', '许诺言', '唐景行'];
const HEATMAP_BASE = [18, 30, 48, 68, 92, 78, 54, 34, 22];

function AnimatedMiniStage({ mod }: { mod: ActivityModule }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 650);
    return () => window.clearInterval(iv);
  }, [mod.id]);

  const id = mod.id;

  // 0a. 实时荣耀中奖榜 — live scrolling winner honor roll
  if (id === 'honor-board') {
    const start = tick % NAMES_POOL.length;
    const rows = [0, 1, 2].map((offset) => ({
      name: NAMES_POOL[(start + offset) % NAMES_POOL.length],
      tier: ['特等奖', '一等奖', '二等奖'][offset],
    }));
    return (
      <div className="flex h-full flex-col justify-between p-3">
        <div className="flex items-center justify-between text-[13px] text-amber-200">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Sparkles className="h-3 w-3" />
            实时荣耀中奖榜
          </span>
          <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[13px] text-emerald-200">
            全程持续
          </span>
        </div>
        <div className="space-y-1.5 text-[13px]">
          {rows.map((r, i) => (
            <div
              key={`${r.name}-${i}`}
              className="flex items-center justify-between rounded-md bg-white/10 px-2.5 py-1 transition-all duration-300"
            >
              <span className="font-medium text-white">{r.name}</span>
              <span className="text-amber-300">{r.tier}</span>
            </div>
          ))}
        </div>
        <div className="text-center text-[13px] text-white/65">副屏全程轮播 · 实时同步所有开奖结果</div>
      </div>
    );
  }

  // 0b. 全程扫码参与墙 / 系统公告播报栏
  if (id === 'qr-guide' || id === 'notice-ticker') {
    const joined = 186 + tick * 2;
    return (
      <div className="flex h-full flex-col items-center justify-between p-3 text-center">
        <div className="flex w-full items-center justify-between text-[13px] text-sky-200">
          <span>{mod.name}</span>
          <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[13px] text-emerald-200">
            多屏同步
          </span>
        </div>
        {id === 'qr-guide' ? (
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white text-[13px] font-bold text-slate-900 shadow">
              QR
            </div>
            <div className="text-left">
              <div className="text-[13px] font-bold text-white">已入池 {joined} 人</div>
              <div className="mt-0.5 text-[13px] text-sky-200">微信扫码随时加入</div>
            </div>
          </div>
        ) : (
          <div className="w-full rounded-lg border border-amber-300/40 bg-amber-400/15 px-3 py-2 text-[13px] font-medium text-amber-100">
            {tick % 2 === 0
              ? '📢 系统公告：一等奖将在 5 分钟后开启抽取'
              : '🎉 恭喜研发中心陈思远喜获特等奖！'}
          </div>
        )}
        <div className="text-[13px] text-white/65">全程保持开放 · 支持同时投放到多个大屏</div>
      </div>
    );
  }

  // 1. 3D 扫码签到墙 — avatars light up dynamically + live count rises
  if (id === 'checkin-3d') {
    const litCount = 6 + (tick % 7);
    const liveUsers = 124 + (tick % 19);
    const chars = ['林', '陈', '周', '陆', '沈', '顾', '许', '唐', '苏', '赵', '吴', '郑'];
    return (
      <div className="flex h-full flex-col items-center justify-between p-3 text-center">
        <div className="flex w-full items-center justify-between text-[13px] text-sky-200">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3" />
            3D 扫码签到墙
          </span>
          <span className="font-mono text-white">{liveUsers} 人已入场</span>
        </div>
        <div className="grid grid-cols-6 gap-1.5">
          {chars.map((ch, i) => {
            const active = i < litCount;
            const newest = i === litCount - 1;
            return (
              <span
                key={i}
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[13px] font-bold transition-all duration-500 ${
                  newest
                    ? 'scale-115 bg-white text-sky-700 shadow-[0_0_12px_rgba(125,211,252,0.95)]'
                    : active
                      ? 'bg-gradient-to-br from-sky-300 to-indigo-400 text-slate-950'
                      : 'border border-white/15 bg-white/5 text-white/25'
                }`}
              >
                {active ? ch : ''}
              </span>
            );
          })}
        </div>
        <div className="text-[13px] text-sky-100/75">实时扫码汇聚头像墙 · 自动入池</div>
      </div>
    );
  }

  // 2. 弹幕暖场 / 弹幕锦鲤抽奖 — continuous moving danmaku + lucky spotlight
  if (id === 'danmaku-warm' || id === 'danmaku-draw') {
    const luckyIdx = tick % 3;
    const isDraw = id === 'danmaku-draw';
    return (
      <div className="flex h-full flex-col justify-between overflow-hidden p-3">
        <div className="flex items-center justify-between text-[13px] text-sky-200">
          <span className="inline-flex items-center gap-1">
            <MessageSquareText className="h-3 w-3" />
            {mod.name}
          </span>
          <span className="font-mono text-emerald-300">60 FPS</span>
        </div>
        <div className="space-y-1.5 overflow-hidden text-[13px]">
          <div
            className="animate-danmaku flex gap-5 whitespace-nowrap"
            style={{ animationDuration: '9s' }}
          >
            <span
              className={`rounded-full px-2.5 py-0.5 transition ${
                isDraw && luckyIdx === 0
                  ? 'bg-amber-400 font-bold text-slate-950'
                  : 'bg-amber-400/25 text-amber-100'
              }`}
            >
              🎉 祝愿团队 2027 业绩长虹！
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-white">
              ✨ 抽我抽我！
            </span>
          </div>
          <div
            className="animate-danmaku flex gap-5 whitespace-nowrap"
            style={{ animationDuration: '11s', animationDelay: '-3s' }}
          >
            <span
              className={`rounded-full px-2.5 py-0.5 transition ${
                isDraw && luckyIdx === 1
                  ? 'bg-amber-400 font-bold text-slate-950'
                  : 'bg-sky-400/25 text-sky-100'
              }`}
            >
              🚀 现场氛围拉满，冲鸭！
            </span>
            <span className="rounded-full bg-rose-400/25 px-2.5 py-0.5 text-rose-100">
              🔥 老板大气！
            </span>
          </div>
          <div
            className="animate-danmaku flex gap-5 whitespace-nowrap"
            style={{ animationDuration: '8s', animationDelay: '-1.5s' }}
          >
            <span
              className={`rounded-full px-2.5 py-0.5 transition ${
                isDraw && luckyIdx === 2
                  ? 'bg-amber-400 font-bold text-slate-950'
                  : 'bg-violet-400/25 text-violet-100'
              }`}
            >
              💎 星燃现场太酷了！
            </span>
            <span className="rounded-full bg-amber-300/25 px-2.5 py-0.5 text-amber-100">
              🎁 特等奖花落谁家
            </span>
          </div>
        </div>
        <div className="text-center text-[13px] text-white/65">
          {isDraw ? '定格弹幕流随机锁定锦鲤' : '500+ 并发流畅上墙 · 敏感词自动拦截'}
        </div>
      </div>
    );
  }

  // 3. 数字竞猜热力图 — animated bars pulsing + reveal target line
  if (id === 'number-guess') {
    const revealed = tick % 4 >= 2;
    return (
      <div className="flex h-full flex-col justify-between p-3">
        <div className="flex items-center justify-between text-[13px]">
          <span className="inline-flex items-center gap-1 text-red-200">
            <BarChart3 className="h-3 w-3" />
            数字竞猜热力图
          </span>
          <span className="font-mono text-amber-300">
            {revealed ? '揭晓目标：618' : '猜数提交中...'}
          </span>
        </div>
        <div className="relative flex h-16 items-end gap-1 px-1">
          {revealed && (
            <div className="absolute top-0 bottom-0 left-[50%] border-l border-dashed border-amber-300 transition-opacity" />
          )}
          {HEATMAP_BASE.map((base, i) => {
            const dynamicH = Math.min(100, Math.max(15, base + ((tick * 11 + i * 7) % 18) - 8));
            const isTarget = revealed && i === 4;
            return (
              <div
                key={i}
                className={`flex-1 rounded-t-xs transition-all duration-500 ${
                  isTarget
                    ? 'bg-gradient-to-t from-red-500 to-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.85)]'
                    : 'bg-white/30'
                }`}
                style={{ height: `${dynamicH}%` }}
              />
            );
          })}
        </div>
        <div className="text-center text-[13px] text-white/70">
          {revealed ? '已锁定最接近 618 的前 5 名中奖者' : '实时采集全员猜测数字分布'}
        </div>
      </div>
    );
  }

  // 4. 摇一摇赛马 / 赛车 / 拔河 — live racing overtaking bars
  if (id === 'shake-horse' || id === 'speed-car' || id === 'tug-of-war') {
    const racers = [
      { name: '陈思远', pct: 68 + ((tick * 9) % 28) },
      { name: '林知夏', pct: 62 + ((tick * 13 + 7) % 32) },
      { name: '周婉清', pct: 58 + ((tick * 11 + 15) % 34) },
    ].sort((a, b) => b.pct - a.pct);

    return (
      <div className="flex h-full flex-col justify-between p-3">
        <div className="flex items-center justify-between text-[13px] text-amber-200">
          <span className="inline-flex items-center gap-1">
            <Trophy className="h-3 w-3" />
            {mod.name}
          </span>
          <span className="font-mono text-white/80">实时竞速</span>
        </div>
        <div className="space-y-1.5">
          {racers.map((r, i) => (
            <div key={r.name} className="space-y-0.5">
              <div className="flex justify-between text-[13px] text-white/90">
                <span>
                  0{i + 1} {r.name}
                </span>
                <span className="font-mono text-amber-200">{r.pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    i === 0 ? 'bg-amber-300' : 'bg-amber-400/55'
                  }`}
                  style={{ width: `${r.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="text-center text-[13px] text-white/70">全员摇动手机冲刺 · 排名毫秒刷新</div>
      </div>
    );
  }

  // 5. 全屏红包雨 — animated falling & bouncing packets + grabbed counter
  if (id === 'red-packet-rain') {
    const grabbed = 82 + tick * 7;
    const amounts = ['¥88', '¥188', '¥66', '¥288'];
    return (
      <div className="flex h-full flex-col items-center justify-between overflow-hidden p-3 text-center">
        <div className="flex w-full items-center justify-between text-[13px] text-amber-200">
          <span className="inline-flex items-center gap-1">
            <Flame className="h-3 w-3 text-amber-300" />
            全屏红包雨
          </span>
          <span className="font-mono text-white">已抢 {grabbed} 个</span>
        </div>
        <div className="flex items-center gap-2">
          {amounts.map((amt, idx) => {
            const offset = ((tick + idx * 2) % 3) * 8 - 8;
            return (
              <div
                key={amt}
                style={{ transform: `translateY(${offset}px)` }}
                className="flex h-11 w-9 flex-col items-center justify-center rounded-lg border border-amber-300/70 bg-gradient-to-b from-red-500 to-orange-600 shadow transition-transform duration-500"
              >
                <span className="text-[13px] text-amber-100">開</span>
                <span className="font-mono text-[13px] font-bold text-amber-200">{amt}</span>
              </div>
            );
          })}
        </div>
        <div className="text-[13px] text-white/70">现金红包雨持续降落 · 点屏直发微信</div>
      </div>
    );
  }

  // 6. 知识抢答 / 节目投票 — live bar growth
  if (id === 'quiz-rush' || id === 'program-vote') {
    const bars = [
      { label: 'A. 创意歌舞秀', w: 58 + ((tick * 7) % 36) },
      { label: 'B. 乐队串烧', w: 50 + ((tick * 9 + 5) % 34) },
      { label: 'C. 脱口秀专场', w: 44 + ((tick * 5 + 11) % 32) },
    ];
    return (
      <div className="flex h-full flex-col justify-between p-3">
        <div className="flex items-center justify-between text-[13px] text-teal-200">
          <span className="inline-flex items-center gap-1">
            {id === 'quiz-rush' ? <HelpCircle className="h-3 w-3" /> : <Vote className="h-3 w-3" />}
            {mod.name}
          </span>
          <span className="font-mono text-white/80">实时计票</span>
        </div>
        <div className="space-y-1.5 text-[13px]">
          {bars.map((b, i) => (
            <div key={b.label}>
              <div className="mb-0.5 flex justify-between text-white/90">
                <span>{b.label}</span>
                <span className="font-mono text-teal-200">{b.w}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    i === 0 ? 'bg-teal-300' : 'bg-teal-400/55'
                  }`}
                  style={{ width: `${b.w}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="text-center text-[13px] text-white/70">手机端作答 / 投票，大屏动态揭晓</div>
      </div>
    );
  }

  // 7. 转盘 / 九宫格 / 盲盒 / 砸金蛋 — jumping golden spotlight
  if (id === 'lucky-wheel' || id === 'grid-flip' || id === 'blind-box' || id === 'golden-egg') {
    const cells = ['一等奖', 'AirPods', '隐藏款', '机械键盘', '特等奖', '礼金券'];
    const spotlight = tick % cells.length;
    return (
      <div className="flex h-full flex-col justify-between p-3">
        <div className="flex items-center justify-between text-[13px] text-red-200">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3 w-3" />
            {mod.name}
          </span>
          <span className="font-mono text-amber-200">抽奖进行中</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-[13px]">
          {cells.map((item, idx) => (
            <div
              key={item}
              className={`flex items-center justify-center rounded-md py-2 text-center font-medium transition-all duration-300 ${
                idx === spotlight
                  ? 'scale-105 bg-gradient-to-br from-red-500 to-amber-400 text-white shadow-[0_0_12px_rgba(251,191,36,0.75)]'
                  : 'bg-white/12 text-white/75'
              }`}
            >
              {item}
            </div>
          ))}
        </div>
        <div className="text-center text-[13px] text-white/70">光效逐格跳动定格开奖 · 库存自动扣减</div>
      </div>
    );
  }

  // 8. Default: 滚动暂停抽奖 / 3D 巨幕星云抽奖 — rolling names then locking winners
  const isLocked = tick % 4 === 3;
  const shownNames = [
    NAMES_POOL[tick % NAMES_POOL.length],
    NAMES_POOL[(tick + 2) % NAMES_POOL.length],
    NAMES_POOL[(tick + 5) % NAMES_POOL.length],
  ];

  return (
    <div className="flex h-full flex-col items-center justify-between p-3 text-center">
      <div className="flex w-full items-center justify-between text-[13px]">
        <span className="inline-flex items-center gap-1 text-red-200">
          <Gift className="h-3 w-3" />
          {mod.name}
        </span>
        <span className={`font-mono ${isLocked ? 'text-amber-300' : 'text-white/75'}`}>
          {isLocked ? '已锁定中奖' : '高速滚动中...'}
        </span>
      </div>
      <div className="grid w-full grid-cols-3 gap-1.5">
        {shownNames.map((n, idx) => (
          <div
            key={`${n}-${idx}`}
            className={`flex flex-col items-center rounded-lg border py-2 transition-all duration-300 ${
              isLocked
                ? 'scale-105 border-amber-300 bg-amber-400/25 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                : 'border-white/15 bg-white/10'
            }`}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-300 text-[13px] font-bold text-slate-950">
              {n[0]}
            </span>
            <span className="mt-1 text-[13px] font-medium text-white">{n}</span>
          </div>
        ))}
      </div>
      <div className="text-[13px] text-amber-200/90">
        {isLocked ? '🎉 恭喜以上 3 位中奖！支持缺席补抽' : '管理员点击停止即可定格锁定名单'}
      </div>
    </div>
  );
}

const MINI_STAGE_BG: Record<StageCategory, string> = {
  核心抽奖: 'from-[#3B1228] via-[#4E1832] to-[#2B1233]',
  签到暖场: 'from-[#10274A] via-[#1B3A6B] to-[#1D2554]',
  竞技游戏: 'from-[#3D2410] via-[#543214] to-[#2B1B38]',
  互动答题: 'from-[#0E3138] via-[#14474E] to-[#1C234A]',
};

export const ModuleHoverPreview: React.FC<ModuleHoverPreviewProps> = ({
  module,
  anchorRect,
  categoryBadgeClass,
  categoryLabel,
  pinned = false,
  onClose,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({
    top: Math.max(68, anchorRect.top - 40),
    left: anchorRect.right + 14,
  });

  useLayoutEffect(() => {
    const el = cardRef.current;
    const cardH = el?.offsetHeight || 348;
    const cardW = el?.offsetWidth || 360;
    const margin = 14;
    const maxTop = Math.max(margin, window.innerHeight - cardH - margin);
    const nextTop = Math.max(68, Math.min(anchorRect.top - 36, maxTop));
    const preferredLeft = anchorRect.right + 14;
    const nextLeft = Math.max(margin, Math.min(preferredLeft, window.innerWidth - cardW - margin));
    setPos({ top: nextTop, left: nextLeft });
  }, [anchorRect.top, anchorRect.right, anchorRect.height, module.id]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={cardRef}
      data-preview-card="true"
      style={{ top: pos.top, left: pos.left }}
      className={`fixed z-[9990] w-[360px] max-w-[calc(100vw-28px)] overflow-hidden rounded-2xl border border-violet-200 bg-white p-4 text-slate-900 shadow-2xl whitespace-normal ${
        pinned ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[13px] font-bold text-slate-900">{module.name}</span>
          <span
            className={`shrink-0 rounded-md border px-2 py-0.5 text-[13px] font-medium ${categoryBadgeClass}`}
          >
            {categoryLabel}
          </span>
        </div>
        {pinned && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭预览"
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Live Animated 16:9 Mini Stage */}
      <div
        className={`mt-2.5 aspect-[16/9] w-full overflow-hidden rounded-xl bg-gradient-to-br shadow-inner ring-1 ring-black/10 ${
          MINI_STAGE_BG[module.category]
        }`}
      >
        <AnimatedMiniStage mod={module} />
      </div>

      {/* Concise Description + Defaults */}
      <p className="mt-2.5 text-[13px] leading-relaxed text-slate-600">{module.summary}</p>
      <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[13px] text-slate-500">
        <span>
          默认：{module.defaultPrize}（{module.defaultQuota}人）
        </span>
        <span className="text-violet-600">点击右侧 + 加入节目单</span>
      </div>
    </div>,
    document.body
  );
};
