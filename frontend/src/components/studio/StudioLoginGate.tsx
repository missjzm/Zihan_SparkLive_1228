import { useEffect } from 'react';
import { ArrowUpRight, LockKeyhole, MonitorUp, QrCode } from 'lucide-react';
import { AccountForm } from '../AuthModal';
import { BrandLogo } from '../BrandLogo';
import type { Account } from '../../services/apiClient';

interface Props {
  onSuccess: (account: Account) => void;
  error: string;
  retry: () => void;
}

export function StudioLoginGate({ onSuccess, error, retry }: Props) {
  useEffect(() => { document.title = '工作台登录 · 星燃现场'; }, []);
  return (
    <main className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#141320] text-white">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_15%,rgba(79,70,229,0.22),transparent_56%),radial-gradient(ellipse_at_88%_95%,rgba(99,102,241,0.14),transparent_48%)]" />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-7">
        <BrandLogo size="lg" showSubtext />
        <a href={window.location.pathname} className="flex items-center gap-1.5 text-sm text-slate-300 transition hover:text-white">
          返回首页 <ArrowUpRight className="size-4" />
        </a>
      </header>
      <div className="mx-auto grid w-full max-w-5xl flex-1 content-center items-center gap-9 px-6 pt-6 pb-20 md:grid-cols-[1fr_0.95fr] md:gap-16">
        <section className="text-center md:text-left">
          <div className="mb-5 inline-flex items-center gap-2 text-xs tracking-[.24em] text-indigo-300">
            <span className="h-px w-7 bg-indigo-400/70" /> SPARKLIVE STUDIO
          </div>
          <h1 className="text-3xl font-bold tracking-tight md:text-5xl">活动工作台</h1>
          <p className="mx-auto mt-5 max-w-sm text-sm leading-7 text-slate-300 md:mx-0 md:text-base">
            登录后继续编排节目、管理名单，或进入控制台主持现场互动。
          </p>
          <div className="mt-10 hidden space-y-4 border-t border-white/10 pt-6 text-sm text-slate-300 md:block">
            <div className="flex items-center gap-3"><QrCode className="size-5 text-indigo-300" />观众请扫描活动二维码入场</div>
            <div className="flex items-center gap-3"><MonitorUp className="size-5 text-indigo-300" />投屏设备可直接打开大屏链接</div>
          </div>
        </section>
        <section className="mx-auto w-full max-w-md rounded-3xl border border-white/12 bg-white/[.045] p-6 shadow-2xl backdrop-blur-xl md:p-9">
          <AccountForm onSuccess={onSuccess} />
          {error && <button role="alert" onClick={retry} className="mt-4 text-sm text-rose-300">{error} · 重试</button>}
          <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400">
            <LockKeyhole className="size-3.5" />在共用设备上使用后，请退出登录
          </p>
        </section>
      </div>
    </main>
  );
}
