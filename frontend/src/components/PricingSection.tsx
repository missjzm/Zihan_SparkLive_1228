import React from 'react';
import { Check } from 'lucide-react';

interface PricingSectionProps {
  onOpenRegister: () => void;
}

const PLANS = [
  {
    name: '基础免费版',
    scope: '适配 50 人以内小型活动与功能体验',
    price: '0',
    unit: '永久免费',
    highlight: false,
    items: [
      '支持 50 人以内在线参与',
      'AI 智能编排与一键导入模板',
      '滚动暂停与数字竞猜核心玩法',
      '标准大屏主题套用与实时弹幕',
    ],
    action: 'register' as const,
    cta: '免费注册使用',
  },
  {
    name: '轻量活动版',
    scope: '适配 50 – 200 人团队活动与专题沙龙',
    price: '199',
    unit: '元 / 场起',
    highlight: false,
    items: [
      '支持最高 200 人高并发运行',
      '大屏可视化编辑与组件排版',
      '自定义品牌标识并去除水印',
      '三级数据归档与明细表导出',
    ],
    action: 'register' as const,
    cta: '注册并开通',
  },
  {
    name: '标准盛典版',
    scope: '适配 200 – 500 人企业年会与庆典',
    price: '699',
    unit: '元 / 场起',
    highlight: true,
    items: [
      '支持 500+ 并发弹幕削峰稳控',
      '原生适配 16:9 / 32:9 超宽屏',
      '全局防重与异常重抽自动回补',
      '虚拟发券、核销与地址收集',
    ],
    action: 'register' as const,
    cta: '注册并创建活动',
  },
  {
    name: '企业及机构版',
    scope: '适配集团多会场与会务机构高频交付',
    price: '5,980',
    unit: '元 / 年起',
    highlight: false,
    items: [
      '全年不限场次，1,000+ 并发扩容',
      '深度白标与团队模板资产库',
      '会前压测演练与专属技术值守',
      '全操作审计日志与多角色权限',
    ],
    action: 'contact' as const,
    cta: '预约商务咨询',
  },
];

export const PricingSection: React.FC<PricingSectionProps> = ({ onOpenRegister }) => {
  const scrollToContact = () => {
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="pricing" className="border-t border-purple-200/10 py-28 sm:py-36">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8 lg:px-10">
        <div className="max-w-xl">
          <p className="text-xs font-medium tracking-[0.22em] text-amber-300/85 uppercase">
            Pricing Plans
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            透明灵活的定价方案
          </h2>
          <p className="mt-3 text-sm text-purple-100/75">
            提供永久免费基础版，50 人以内活动可直接零成本启用；更大规模活动按场或按年弹性升级。
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-3xl border p-5 backdrop-blur-xl transition ${
                plan.highlight
                  ? 'border-amber-300/50 bg-gradient-to-b from-orange-400/16 via-fuchsia-400/10 to-[#1E1336]/75 shadow-xl shadow-orange-950/35'
                  : 'glass-panel'
              }`}
            >
              <div>
                <div className="text-base font-semibold text-white">{plan.name}</div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-purple-200/65">{plan.scope}</p>

                <div className="mt-5 flex items-baseline gap-1 border-b border-purple-200/12 pb-4">
                  <span className="text-xs text-amber-300">¥</span>
                  <span className="font-mono text-3xl font-semibold text-white tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-[11px] text-purple-200/65">{plan.unit}</span>
                </div>

                <ul className="mt-4 space-y-2.5 text-xs text-purple-100/80">
                  {plan.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={plan.action === 'contact' ? scrollToContact : onOpenRegister}
                className={`mt-6 w-full cursor-pointer rounded-full py-2.5 text-xs font-semibold transition ${
                  plan.highlight
                    ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 text-[#1B1028] shadow-md shadow-orange-500/20 hover:brightness-105'
                    : 'border border-purple-200/20 bg-white/[0.06] text-white hover:border-amber-300/45 hover:bg-white/[0.12]'
                }`}
              >
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
