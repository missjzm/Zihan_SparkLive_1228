import React from 'react';
import {
  Wand2,
  QrCode,
  MessageSquareText,
  Gift,
  Gamepad2,
  CalendarRange,
  LayoutDashboard,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export type FeatureSectionId =
  | 'feat-orchestrator'
  | 'feat-screen'
  | 'feat-checkin'
  | 'feat-games'
  | 'feat-lottery'
  | 'feat-danmaku'
  | 'feat-governance';

interface HeroSectionProps {
  onSelectScenario: (prompt: string) => void;
  onSelectFeature: (sectionId: FeatureSectionId) => void;
}

const SCENARIO_BASE = (import.meta as ImportMeta & { env: { BASE_URL?: string } }).env.BASE_URL || '/';

const SCENARIOS = [
  {
    title: '年会盛典',
    image: `${SCENARIO_BASE}scenarios/gala.jpg`,
    prompt:
      '600 人企业年度盛典，支持异地分会场线上联动，需保障 500+ 并发弹幕稳定、数字竞猜互动及全流程禁止重复中奖。',
  },
  {
    title: '部门团建',
    image: `${SCENARIO_BASE}scenarios/team.jpg`,
    prompt:
      '35 人部门季度团建，注重高效破冰与轻快节奏，包含扫码签到、一轮数字竞猜及 6 份定制礼品抽取。',
  },
  {
    title: '商务峰会',
    image: `${SCENARIO_BASE}scenarios/summit.jpg`,
    prompt:
      '300 人行业峰会与主题论坛，需要嘉宾扫码签到入场、受控弹幕互动交流及 1 轮现场幸运抽奖。',
  },
  {
    title: '营销庆典',
    image: `${SCENARIO_BASE}scenarios/marketing.jpg`,
    prompt:
      '200 位核心客户与合作伙伴品牌庆典晚宴，要求大屏视觉端庄正式、无第三方标识，包含多轮滚动抽奖及实物礼盒寄送核销。',
  },
  {
    title: '聚会小酌',
    image: `${SCENARIO_BASE}scenarios/drinks.jpg`,
    prompt:
      '20 人朋友及小团队微醺小酌聚会，氛围轻松惬意，包含趣味数字竞猜、弹幕互动及 3 份惊喜小礼品抽取。',
  },
  {
    title: '新品发布',
    image: `${SCENARIO_BASE}scenarios/launch.jpg`,
    prompt:
      '250 人品牌新品发布会，追求科技仪式感大屏视觉，包含嘉宾扫码签到、实时弹幕互动与压轴体验官抽奖。',
  },
  {
    title: '婚礼晚宴',
    image: `${SCENARIO_BASE}scenarios/wedding.jpg`,
    prompt:
      '180 位宾客浪漫婚礼晚宴，画面梦幻温馨，包含扫码祝福弹幕上墙、宾客数字竞猜及多轮喜礼抽奖。',
  },
  {
    title: '主题派对',
    image: `${SCENARIO_BASE}scenarios/party.jpg`,
    prompt:
      '80 人司庆与社群主题派对，氛围热烈，包含开场弹幕暖场、限时红包雨及多轮幸运抽卡。',
  },
];

const FEATURE_CARDS: {
  title: string;
  desc: [string, string];
  icon: React.ComponentType<{ className?: string }>;
  targetId: FeatureSectionId;
}[] = [
  {
    title: '活动编排',
    desc: ['三级环节解耦', '库存独立核算'],
    icon: CalendarRange,
    targetId: 'feat-orchestrator',
  },
  {
    title: '大屏定制',
    desc: ['多屏拖拽排版', '适配 32:9 宽屏'],
    icon: LayoutDashboard,
    targetId: 'feat-screen',
  },
  {
    title: '人员签到',
    desc: ['批量导入核验', '分组黑白名单'],
    icon: QrCode,
    targetId: 'feat-checkin',
  },
  {
    title: '互动游戏',
    desc: ['20 款热场玩法', '直连奖品库存'],
    icon: Gamepad2,
    targetId: 'feat-games',
  },
  {
    title: '抽奖管理',
    desc: ['滚动竞猜双擎', '防重作废回补'],
    icon: Gift,
    targetId: 'feat-lottery',
  },
  {
    title: '弹幕交互',
    desc: ['500+ 并发渲染', '审核一键清屏'],
    icon: MessageSquareText,
    targetId: 'feat-danmaku',
  },
  {
    title: '稳控归档',
    desc: ['断网秒级自愈', '核销三级导出'],
    icon: ShieldCheck,
    targetId: 'feat-governance',
  },
];

export const HeroSection: React.FC<HeroSectionProps> = ({
  onSelectScenario,
  onSelectFeature,
}) => {
  return (
    <section id="overview" className="relative pt-32 pb-24 sm:pt-36 sm:pb-28">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8 lg:px-10">
        {/* Centered Executive Intro */}
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-amber-300/40 bg-gradient-to-r from-amber-400/16 via-orange-400/14 to-rose-400/16 px-5 py-2 shadow-[0_0_32px_rgba(251,146,60,0.22)] backdrop-blur-md">
            <BrandLogo size="sm" showText={false} />
            <span className="text-sm font-semibold tracking-[0.16em] text-amber-100 sm:text-[15px]">
              SparkLive <span className="mx-1 text-amber-300/80">·</span>{' '}
              <span className="text-white">星燃现场</span>
            </span>
          </div>

          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl lg:leading-[1.16]">
            全场景互动平台
            <span className="mt-1.5 block bg-gradient-to-r from-amber-200 via-orange-200 to-rose-200 bg-clip-text text-transparent">
              自定义+AI辅助编排活动
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-purple-100/75 sm:text-base">
            一站式覆盖流程规划、大屏定制与高并发互动，从容应对各类活动现场。
          </p>

          <div className="mt-8 flex items-center justify-center">
            <a
              href="#ai-planner"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 px-6 py-3 text-sm font-semibold text-[#1B1028] shadow-lg shadow-orange-500/25 transition hover:brightness-105"
            >
              <Wand2 className="h-3.5 w-3.5" />
              体验 AI 智能编排
            </a>
          </div>
        </div>

        {/* Row 1: Slow-Scrolling Scenarios Marquee */}
        <div className="mt-16">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="h-4 w-1 rounded-full bg-gradient-to-b from-amber-300 via-orange-400 to-rose-400 shadow-[0_0_12px_rgba(251,146,60,0.85)]" />
              <span className="bg-gradient-to-r from-amber-100 via-amber-200 to-orange-200 bg-clip-text text-[15px] font-semibold tracking-[0.12em] text-transparent">
                适用场景
              </span>
            </div>
            <span className="hidden text-xs text-purple-200/55 sm:inline">
              悬停可暂停 · 点击场景直接带入 AI 编排
            </span>
          </div>

          <div className="marquee-container marquee-mask overflow-hidden py-1">
            <div className="marquee-track-left flex w-max gap-5">
              {[...SCENARIOS, ...SCENARIOS].map((item, idx) => (
                <button
                  key={`scene-${item.title}-${idx}`}
                  type="button"
                  onClick={() => onSelectScenario(item.prompt)}
                  className="group glass-panel flex w-[200px] shrink-0 cursor-pointer flex-col overflow-hidden rounded-2xl text-left transition duration-300 hover:-translate-y-1 hover:border-amber-300/45 sm:w-[228px]"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#23153E]">
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1D1234]/55 via-transparent to-transparent" />
                  </div>

                  <div className="px-4 py-3 text-center">
                    <h2 className="text-sm font-medium tracking-[0.1em] text-white transition group-hover:text-amber-200">
                      {item.title}
                    </h2>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Row 2: Single Unified Glass Strip for 7 Condensed Core Capabilities */}
        <div className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="h-4 w-1 rounded-full bg-gradient-to-b from-amber-300 via-orange-400 to-rose-400 shadow-[0_0_12px_rgba(251,146,60,0.85)]" />
              <span className="bg-gradient-to-r from-amber-100 via-amber-200 to-orange-200 bg-clip-text text-[15px] font-semibold tracking-[0.12em] text-transparent">
                核心功能矩阵
              </span>
            </div>
            <span className="hidden text-xs text-purple-200/55 sm:inline">
              点击任意能力直达对应模块
            </span>
          </div>

          <div className="glass-panel grid grid-cols-2 divide-y divide-purple-200/10 overflow-hidden rounded-2xl sm:grid-cols-4 sm:divide-y-0 lg:grid-cols-7 lg:divide-x">
            {FEATURE_CARDS.map((feat) => {
              const Icon = feat.icon;
              return (
                <button
                  key={feat.title}
                  type="button"
                  onClick={() => onSelectFeature(feat.targetId)}
                  className="group flex cursor-pointer flex-col items-center px-3 py-6 text-center transition duration-300 hover:bg-white/[0.06] last:col-span-2 sm:last:col-span-1"
                >
                  <Icon className="h-6 w-6 text-amber-300 drop-shadow-[0_0_14px_rgba(251,146,60,0.45)] transition duration-300 group-hover:scale-110 group-hover:text-amber-200" />
                  <h3 className="mt-3.5 text-[14px] font-semibold tracking-wide text-white transition group-hover:text-amber-200">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-[11px] leading-[1.55] text-purple-100/65">
                    <span className="block">{feat.desc[0]}</span>
                    <span className="block">{feat.desc[1]}</span>
                  </p>
                </button>
              );
            })}
          </div>

          {/* View More CTA */}
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => onSelectFeature('feat-games')}
              className="group inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/[0.04] px-5 py-2 text-xs font-medium text-amber-100 transition hover:border-amber-300/55 hover:bg-orange-400/15 hover:text-white"
            >
              查看更多功能与全部小游戏
              <ChevronRight className="h-3.5 w-3.5 text-amber-300 transition group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
