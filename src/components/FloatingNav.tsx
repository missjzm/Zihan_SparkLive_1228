import React, { useState, useEffect } from 'react';

const FEATURE_SUB_ITEMS = [
  { id: 'feat-orchestrator', label: '自定义活动编排器' },
  { id: 'feat-screen', label: '自定义大屏分屏编辑器' },
  { id: 'feat-checkin', label: '人员和签到管理' },
  { id: 'feat-games', label: '海量互动小游戏' },
  { id: 'feat-lottery', label: '抽奖管理系统' },
  { id: 'feat-danmaku', label: '弹幕交互系统' },
  { id: 'feat-governance', label: '稳控和归档保障' },
];

const NAV_ITEMS = [
  { id: 'overview', num: '01', label: '产品概览', en: 'OVERVIEW' },
  { id: 'ai-planner', num: '02', label: 'AI 智能编排', en: 'AI PLANNER' },
  { id: 'features', num: '03', label: '功能概览', en: 'FEATURES' },
  { id: 'pricing', num: '04', label: '定价方案', en: 'PRICING' },
  { id: 'contact', num: '05', label: '联系我们', en: 'CONTACT' },
];

export const FloatingNav: React.FC = () => {
  const [activeChapter, setActiveChapter] = useState('overview');
  const [activeSubId, setActiveSubId] = useState<string>('feat-orchestrator');

  useEffect(() => {
    const handleScroll = () => {
      const markerY = window.scrollY + window.innerHeight * 0.42;

      // Determine active main chapter
      let currentMain = 'overview';
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.offsetTop <= markerY) {
          currentMain = item.id;
        }
      }
      setActiveChapter(currentMain);

      // Determine active feature sub-section when inside features
      if (currentMain === 'features') {
        let currentSub = FEATURE_SUB_ITEMS[0].id;
        for (const sub of FEATURE_SUB_ITEMS) {
          const el = document.getElementById(sub.id);
          if (el) {
            const top = el.getBoundingClientRect().top + window.scrollY;
            if (top <= markerY) {
              currentSub = sub.id;
            }
          }
        }
        setActiveSubId(currentSub);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const inFeatures = activeChapter === 'features';

  return (
    <nav
      aria-label="页面章节导航"
      className="fixed top-1/2 left-5 z-40 hidden -translate-y-1/2 lg:block xl:left-8"
    >
      <div className="relative pl-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-0 w-px bg-gradient-to-b from-transparent via-purple-200/30 to-transparent"
        />

        <ul className="flex flex-col gap-5">
          {NAV_ITEMS.map((item) => {
            const active = activeChapter === item.id;
            const isFeaturesItem = item.id === 'features';

            return (
              <li key={item.id} className="relative">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-2.5 -left-[21px] rounded-full transition-all duration-300 ${
                    active
                      ? 'h-6 w-[3px] -translate-y-1 bg-gradient-to-b from-amber-200 via-orange-400 to-rose-400 shadow-[0_0_16px_rgba(251,146,60,0.95)]'
                      : 'h-1.5 w-1.5 -translate-x-[2px] bg-purple-200/35'
                  }`}
                />

                <button
                  onClick={() => scrollToId(item.id)}
                  className={`group flex cursor-pointer items-baseline gap-3 text-left transition-all duration-300 ${
                    active ? 'translate-x-1' : 'hover:translate-x-1'
                  }`}
                >
                  <span
                    className={`font-mono text-xs tracking-wider transition-colors ${
                      active
                        ? 'font-semibold text-amber-300'
                        : 'text-purple-200/50 group-hover:text-amber-200/80'
                    }`}
                  >
                    {item.num}
                  </span>

                  <span className="flex flex-col">
                    <span
                      className={`whitespace-nowrap text-[15px] tracking-[0.06em] transition-all duration-300 ${
                        active
                          ? 'bg-gradient-to-r from-white via-amber-100 to-orange-200 bg-clip-text font-semibold text-transparent drop-shadow-[0_0_14px_rgba(251,146,60,0.35)]'
                          : 'font-normal text-purple-100/78 group-hover:text-white'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span
                      className={`mt-0.5 text-[9px] font-medium tracking-[0.22em] uppercase transition-all duration-300 ${
                        active
                          ? 'text-amber-200/75 opacity-100'
                          : 'text-purple-200/40 opacity-65 group-hover:text-purple-100/70 group-hover:opacity-100'
                      }`}
                    >
                      {item.en}
                    </span>
                  </span>
                </button>

                {/* Auto-Expanding 7 Feature Sub-Titles When Scrolled Into Features */}
                {isFeaturesItem && (
                  <div
                    className={`overflow-hidden transition-all duration-500 ease-out ${
                      inFeatures ? 'mt-3 max-h-[340px] opacity-100' : 'max-h-0 opacity-0'
                    }`}
                  >
                    <ul className="ml-2 space-y-2 border-l border-purple-200/18 pl-3.5">
                      {FEATURE_SUB_ITEMS.map((sub, idx) => {
                        const subActive = activeSubId === sub.id;
                        return (
                          <li key={sub.id} className="relative">
                            {subActive && (
                              <span
                                aria-hidden="true"
                                className="absolute top-1/2 -left-[15px] h-3.5 w-[2px] -translate-y-1/2 rounded-full bg-amber-300 shadow-[0_0_10px_rgba(251,146,60,0.9)]"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => scrollToId(sub.id)}
                              className={`flex cursor-pointer items-center gap-2 whitespace-nowrap text-left text-xs transition ${
                                subActive
                                  ? 'translate-x-0.5 font-medium text-amber-200'
                                  : 'text-purple-200/60 hover:text-white'
                              }`}
                            >
                              <span className="font-mono text-[10px] opacity-65">
                                {idx + 1}.
                              </span>
                              <span>{sub.label}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
};
