import React, { useState } from 'react';
import { Menu, X, LogOut, ExternalLink } from 'lucide-react';
import { roleLabel, type Account } from '../services/apiClient';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  currentUser: Account | null;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onOpenOrchestrator: () => void;
  onLogout: () => void;
}

const MOBILE_LINKS = [
  { id: 'overview', label: '01 产品概览' },
  { id: 'ai-planner', label: '02 AI 智能编排' },
  { id: 'features', label: '03 功能概览' },
  { id: 'pricing', label: '04 定价方案' },
  { id: 'contact', label: '05 联系我们' },
];

export const TopBar: React.FC<TopBarProps> = ({
  currentUser,
  onOpenLogin,
  onOpenRegister,
  onOpenOrchestrator,
  onLogout,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const scrollTo = (id: string) => {
    setMobileOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-purple-200/14 bg-[#17102B]/80 backdrop-blur-xl">
      <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        {/* Left: Brand + Aligned Positioning Text */}
        <div className="flex min-w-0 items-center gap-4">
          <button
            onClick={() => scrollTo('overview')}
            className="flex shrink-0 cursor-pointer items-center text-left transition hover:opacity-90"
          >
            <BrandLogo size="md" showText showSubtext />
          </button>

          <span className="hidden h-5 w-px shrink-0 bg-purple-200/20 lg:block" />

          <p className="hidden min-w-0 truncate text-xs text-purple-100/85 lg:block xl:text-[13px]">
            <strong className="mr-2 font-medium text-amber-200">全场景互动平台</strong>
            <span>适配各类型聚会/会议/庆典等互动场景，支持AI一键编排</span>
          </p>
        </div>

        {/* Right: Pricing, Login & Register */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            onClick={() => scrollTo('pricing')}
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium text-purple-100/85 transition hover:bg-white/[0.06] hover:text-white"
          >
            定价
          </button>

          {currentUser ? (
            <div className="flex items-center gap-2 rounded-full border border-purple-200/20 bg-white/[0.06] py-1 pr-2 pl-3 text-xs">
              <span className="max-w-[96px] truncate font-medium text-white">{currentUser.displayName}</span>
              <span className="hidden text-amber-200 sm:inline">{roleLabel(currentUser.role)}</span>
              <button
                onClick={onLogout}
                title="退出登录"
                className="cursor-pointer rounded-full p-1 text-purple-200/65 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <>
              <button
                onClick={onOpenLogin}
                className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium text-purple-100/85 transition hover:bg-white/[0.06] hover:text-white"
              >
                登录
              </button>
              <button
                onClick={onOpenRegister}
                className="cursor-pointer rounded-full border border-purple-200/25 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-purple-100 transition hover:border-amber-300/45 hover:bg-white/[0.1] hover:text-white"
              >
                注册
              </button>
            </>
          )}

          <button
            onClick={onOpenOrchestrator}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 px-4 py-1.5 text-xs font-semibold text-[#1B1028] shadow-md shadow-orange-500/25 transition hover:brightness-105"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">进入活动编排器</span>
            <span className="sm:hidden">编排器</span>
          </button>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="展开导航"
            className="cursor-pointer rounded-lg border border-purple-200/20 bg-white/[0.05] p-1.5 text-purple-100 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Compact Positioning Line on Tablet/Mobile */}
      <div className="border-t border-purple-200/10 px-4 py-2 text-center text-[11px] text-purple-100/80 lg:hidden">
        <strong className="mr-1.5 font-medium text-amber-200">全场景互动平台</strong>
        适配各类型聚会/会议/庆典等互动场景，支持AI一键编排
      </div>

      {mobileOpen && (
        <div className="border-t border-purple-200/12 bg-[#17102B]/95 px-4 py-3 backdrop-blur-2xl lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {MOBILE_LINKS.map((item) => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                className="cursor-pointer rounded-xl border border-purple-200/14 bg-white/[0.05] px-3 py-2.5 text-left text-xs font-medium text-purple-100 hover:bg-white/[0.1]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
