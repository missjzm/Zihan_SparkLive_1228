import React, { useState } from 'react';
import { Maximize2, ArrowUpRight, FileSpreadsheet, CheckCircle2 } from 'lucide-react';
import { GeneratedEventPlan } from '../data/aiPlanner';
import { StageTemplate } from '../data/mockData';
import { OrchestratorAutoDemo } from './feature-demos/OrchestratorAutoDemo';
import { ScreenEditorAutoDemo } from './feature-demos/ScreenEditorAutoDemo';
import { CheckinAutoDemo } from './feature-demos/CheckinAutoDemo';
import { GamesLiveTheater } from './feature-demos/GamesLiveTheater';
import { LotteryAutoDemo } from './feature-demos/LotteryAutoDemo';
import { DanmakuAutoDemo } from './feature-demos/DanmakuAutoDemo';

interface FeaturesOverviewSectionProps {
  activePlan: GeneratedEventPlan;
  onOpenOrchestrator: () => void;
  onPreviewTemplate: (template: StageTemplate) => void;
}

const PREVIEW_THEMES: StageTemplate[] = [
  {
    id: 'spark-violet',
    name: '星燃暮紫',
    category: '企业盛典',
    aspect: '16:9',
    tagline: '暮光紫韵与暖金光效平衡呈现',
    bgClass: 'from-[#1F143B] via-[#311A52] to-[#4A213F]',
    accentHex: '#FDBA74',
    accentBg: 'bg-orange-400/20 text-amber-100 border-orange-300/35',
    badgeText: '16:9 标准屏',
    prizeTitle: '特等奖 · MacBook Pro 16" M4',
    prizeSub: '全局防重已启用',
  },
  {
    id: 'ember-glow',
    name: '炽焰暮霞',
    category: '品牌发布',
    aspect: '16:9',
    tagline: '深绯紫红与暖橙霞光过渡',
    bgClass: 'from-[#241333] via-[#3D1A3C] to-[#52252A]',
    accentHex: '#FB923C',
    accentBg: 'bg-amber-400/20 text-amber-100 border-amber-300/35',
    badgeText: '双区分屏',
    prizeTitle: '先锋奖 · Apple Vision Pro',
    prizeSub: '数字竞猜热力图模式',
  },
  {
    id: 'orchid-rose',
    name: '暮霞紫韵',
    category: '超宽 LED 屏',
    aspect: '32:9',
    tagline: '3840×1080 原生超宽点对点输出',
    bgClass: 'from-[#221542] via-[#381C5C] to-[#4E235E]',
    accentHex: '#F9A8D4',
    accentBg: 'bg-rose-400/20 text-rose-100 border-rose-300/35',
    badgeText: '32:9 超宽屏',
    prizeTitle: '压轴大奖 · 旅行基金',
    prizeSub: '三栏全景协同展示',
  },
];

export const FeaturesOverviewSection: React.FC<FeaturesOverviewSectionProps> = ({
  activePlan,
  onOpenOrchestrator,
  onPreviewTemplate,
}) => {
  const [screenThemeIdx, setScreenThemeIdx] = useState(0);

  return (
    <section id="features" className="border-t border-purple-200/10">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8 lg:px-10">
        {/* 03.1 自定义活动编排器 — Full-Viewport Screen */}
        <div
          id="feat-orchestrator"
          className="flex min-h-[calc(100vh-4rem)] scroll-mt-16 flex-col justify-center py-16 sm:py-20"
        >
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2.5 text-lg font-bold tracking-wide sm:text-xl">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                <span className="font-mono text-amber-200">03.1</span>
                <span className="text-amber-300/60">·</span>
                <span className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">
                  自定义活动编排器
                </span>
              </div>
              <h3 className="mt-3 text-3xl font-semibold leading-snug text-white sm:text-4xl">
                像拼积木一样，自由编排整场活动节奏
              </h3>
              <p className="mt-5 text-sm leading-relaxed text-purple-100/75 sm:text-base">
                以「活动 → 环节 → 奖项」三级架构解耦复杂流程。任意拖入互动模块、自由调整先后顺序，库存防超卖与去重规则自动实时联动。
              </p>

              {/* Clean Hairline Key Specs */}
              <div className="mt-8 grid grid-cols-3 gap-4 border-y border-purple-200/12 py-5">
                <div>
                  <div className="font-mono text-lg font-semibold text-amber-200">3 级架构</div>
                  <div className="mt-1 text-[11px] text-purple-200/60">活动·环节·奖项</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-white">自由拖拽</div>
                  <div className="mt-1 text-[11px] text-purple-200/60">实时排序与启停</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-white">0 冲突</div>
                  <div className="mt-1 text-[11px] text-purple-200/60">库存自动防超卖</div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenOrchestrator}
                className="mt-8 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/40 bg-orange-400/12 px-6 py-3 text-xs font-semibold text-amber-100 transition hover:bg-orange-400/25 hover:text-white"
              >
                新窗口打开活动编排器
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="lg:col-span-7">
              <OrchestratorAutoDemo />
            </div>
          </div>
        </div>

        {/* 03.2 自定义大屏分屏编辑器 — Full-Viewport Screen */}
        <div
          id="feat-screen"
          className="flex min-h-[calc(100vh-4rem)] scroll-mt-16 flex-col justify-center border-t border-purple-200/10 py-16 sm:py-20"
        >
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="order-2 lg:order-1 lg:col-span-7">
              <ScreenEditorAutoDemo
                title={activePlan.title}
                themes={PREVIEW_THEMES}
                onStepChange={setScreenThemeIdx}
              />
            </div>

            <div className="order-1 lg:order-2 lg:col-span-5">
              <div className="inline-flex items-center gap-2.5 text-lg font-bold tracking-wide sm:text-xl">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                <span className="font-mono text-amber-200">03.2</span>
                <span className="text-amber-300/60">·</span>
                <span className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">
                  自定义大屏分屏编辑器
                </span>
              </div>
              <h3 className="mt-3 text-3xl font-semibold leading-snug text-white sm:text-4xl">
                每一寸舞台大屏，皆由你自由定义
              </h3>
              <p className="mt-5 text-sm leading-relaxed text-purple-100/75 sm:text-base">
                摆脱僵硬套版与高昂定制费。三栏式画布支持图层管理、坐标精调、全局继承与单环节覆写，点对点适配 16:9 及 32:9 宴会厅超宽巨幕。
              </p>

              <div className="mt-8 space-y-3 border-y border-purple-200/12 py-5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-white">全局主题继承 + 单环节覆写</span>
                  <span className="font-mono text-amber-200/85">一键复位</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white">多分辨率原生点对点适配</span>
                  <span className="font-mono text-purple-200/70">16:9 / 4K / 32:9</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white">草稿自动保存与版本回退</span>
                  <span className="font-mono text-purple-200/70">保留 20 版快照</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onPreviewTemplate(PREVIEW_THEMES[screenThemeIdx] ?? PREVIEW_THEMES[0])}
                className="mt-8 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-purple-200/25 bg-white/[0.05] px-6 py-3 text-xs font-medium text-white transition hover:border-amber-300/45 hover:bg-white/[0.1]"
              >
                <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
                全屏模拟投屏预览
              </button>
            </div>
          </div>
        </div>

        {/* 03.3 人员和签到管理 — Full-Viewport Screen */}
        <div
          id="feat-checkin"
          className="flex min-h-[calc(100vh-4rem)] scroll-mt-16 flex-col justify-center border-t border-purple-200/10 py-16 sm:py-20"
        >
          <CheckinAutoDemo />
        </div>

        {/* 03.4 海量互动小游戏 — Full-Viewport Screen */}
        <div
          id="feat-games"
          className="flex min-h-[calc(100vh-4rem)] scroll-mt-16 flex-col justify-center border-t border-purple-200/10 py-16 sm:py-20"
        >
          <GamesLiveTheater />
        </div>

        {/* 03.5 抽奖管理系统 — Full-Viewport Screen */}
        <div
          id="feat-lottery"
          className="flex min-h-[calc(100vh-4rem)] scroll-mt-16 flex-col justify-center border-t border-purple-200/10 py-16 sm:py-20"
        >
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2.5 text-lg font-bold tracking-wide sm:text-xl">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                <span className="font-mono text-amber-200">03.5</span>
                <span className="text-amber-300/60">·</span>
                <span className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">
                  抽奖管理系统
                </span>
              </div>
              <h3 className="mt-3 text-3xl font-semibold leading-snug text-white sm:text-4xl">
                双主力开奖引擎，公平透明零差错
              </h3>
              <p className="mt-5 text-sm leading-relaxed text-purple-100/75 sm:text-base">
                滚动暂停与数字竞猜双主力引擎并行，全链路服务端落库并支持单人作废补抽，兼顾舞台张力与企业级审计合规。
              </p>

              <div className="mt-8 space-y-4 border-t border-purple-200/12 pt-6 text-xs">
                <div className="flex gap-3">
                  <span className="font-mono font-semibold text-amber-300">01</span>
                  <div>
                    <div className="font-medium text-white">密码学真随机与幂等防重</div>
                    <div className="mt-0.5 text-purple-200/65">服务端 CSPRNG 抽签，双击控场绝不重复扣库</div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <span className="font-mono font-semibold text-amber-300">02</span>
                  <div>
                    <div className="font-medium text-white">作废重抽与库存自动回补</div>
                    <div className="mt-0.5 text-purple-200/65">不在场单人作废即时回补库存并触发定向补抽</div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <span className="font-mono font-semibold text-amber-300">03</span>
                  <div>
                    <div className="font-medium text-white">竞猜加密防泄密与毫秒裁决</div>
                    <div className="mt-0.5 text-purple-200/65">封盘前目标值全程密文，揭示 20 区间分布热力图</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <LotteryAutoDemo />
            </div>
          </div>
        </div>

        {/* 03.6 弹幕交互系统 — Full-Viewport Screen */}
        <div
          id="feat-danmaku"
          className="flex min-h-[calc(100vh-4rem)] scroll-mt-16 flex-col justify-center border-t border-purple-200/10 py-16 sm:py-20"
        >
          <DanmakuAutoDemo />
        </div>

        {/* 03.7 稳控和归档保障 — Full-Viewport Finale Screen */}
        <div
          id="feat-governance"
          className="flex min-h-[calc(100vh-4rem)] scroll-mt-16 flex-col justify-center border-t border-purple-200/10 py-16 sm:py-20"
        >
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5 text-lg font-bold tracking-wide sm:text-xl">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
              <span className="font-mono text-amber-200">03.7</span>
              <span className="text-amber-300/60">·</span>
              <span className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-transparent">
                稳控和归档保障
              </span>
            </div>
            <h3 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
              关键现场稳如磐石，会后数据一键归档
            </h3>
            <p className="mt-3 text-sm text-purple-100/75">
              从 500+ 并发现场稳定性到会后奖品核销、物流发放与三级审计报表，全周期无盲区保障。
            </p>
          </div>

          {/* 4 Monumental Architectural Metrics */}
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                metric: '60 FPS',
                title: '500+ 并发稳控',
                desc: '队列削峰与 DOM 池化渲染，万人刷屏主屏依然丝滑零卡顿。',
              },
              {
                metric: '< 1s',
                title: '断网无损自愈',
                desc: '大屏意外断网或刷新，自动同步云端快照秒级恢复现场。',
              },
              {
                metric: '0 超卖',
                title: '原子锁与回补',
                desc: 'Redis 原子预扣与事务双校验，作废重抽自动回补名额库存。',
              },
              {
                metric: '3 级',
                title: '核销与数据归档',
                desc: '按活动-环节-奖项三维结构永久存档，全操作日志可追溯。',
              },
            ].map((item) => (
              <div key={item.title} className="border-t border-purple-200/20 pt-6">
                <div className="bg-gradient-to-r from-amber-200 via-orange-200 to-rose-200 bg-clip-text font-mono text-4xl font-semibold text-transparent sm:text-5xl">
                  {item.metric}
                </div>
                <div className="mt-4 text-base font-medium text-white">{item.title}</div>
                <p className="mt-2 text-xs leading-relaxed text-purple-100/70">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Open 3-Column Post-Event Fulfillment & Dual-Role Governance */}
          <div className="mt-14 grid gap-8 border-t border-purple-200/12 pt-10 text-xs sm:grid-cols-3">
            <div>
              <div className="text-sm font-semibold text-amber-200">多方式核销发放</div>
              <p className="mt-2 leading-relaxed text-purple-100/75">
                虚拟券码与红包开奖自动直发小程序；实物奖品支持现场扫码核销，或员工在线填写地址、后台一键导入物流单号。
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold text-amber-200">双权限协同体系</div>
              <p className="mt-2 leading-relaxed text-purple-100/75">
                企业运营端满足日常自助配置与现场控场，平台管理端支持深度定制与多租户隔离，敏感操作需二次口令确认。
              </p>
            </div>
            <div>
              <div className="text-sm font-semibold text-amber-200">全维度报表导出</div>
              <p className="mt-2 leading-relaxed text-purple-100/75">
                会后一键导出活动汇总、三级中奖明细、竞猜原始记录与不可篡改审计日志，彻底免去人工对账加班。
              </p>
            </div>
          </div>

          {/* Crisp Export Artifact Strip */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-purple-200/10 pt-6 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-purple-100/80">
              {[
                '活动总览汇总.xlsx',
                '三级中奖明细.xlsx',
                '竞猜原始记录.xlsx',
                '操作审计日志 (128 条)',
              ].map((file) => (
                <span
                  key={file}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-3.5 py-1.5 text-[11px]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-amber-300/85" />
                  {file}
                </span>
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-300/90">
              <CheckCircle2 className="h-3.5 w-3.5" />
              MySQL 主从实时备份 · 异地容灾就绪
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
