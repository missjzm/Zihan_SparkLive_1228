import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Users } from 'lucide-react';
import { errorText, roleLabel, type Account } from '../../services/apiClient';
import { UserManagementModal } from './UserManagementModal';

export interface StudioAccount {
  user: Account;
  signOut: () => Promise<void>;
  refresh: () => void;
}

export function StudioAccountMenu({ user, signOut, refresh }: StudioAccount) {
  const [open, setOpen] = useState(false);
  const [manage, setManage] = useState(false);
  const [error, setError] = useState('');
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!container.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div ref={container} className="relative flex shrink-0 items-center">
      <button type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-2.5 text-[13px] font-medium text-white hover:bg-white/20">
        <span className="grid size-6 place-items-center rounded-full bg-amber-300 font-bold text-violet-950">
          {Array.from(user.displayName)[0]}
        </span>
        <span className="hidden max-w-28 truncate xl:inline">{user.displayName}</span>
        <ChevronDown className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute top-12 right-0 z-[110] w-60 overflow-hidden rounded-xl border border-violet-200 bg-white text-left text-sm whitespace-normal text-slate-900 shadow-2xl">
          <div className="border-b border-violet-100 bg-violet-50 px-4 py-3">
            <div className="break-all font-bold text-violet-950">{user.displayName}</div>
            <div className="mt-1 break-all text-xs text-slate-600">@{user.username}</div>
            <div className="mt-2 inline-block rounded-md bg-violet-100 px-2 py-1 text-xs text-violet-800">{roleLabel(user.role)}</div>
          </div>
          <div className="p-1.5">
            {user.role === 'admin' && (
              <button type="button" role="menuitem" onClick={() => { setOpen(false); setManage(true); }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-violet-50">
                <Users className="size-4 text-violet-600" />账号与权限
              </button>
            )}
            <button type="button" role="menuitem" onClick={() => signOut().catch((err) => setError(errorText(err)))}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-red-600 hover:bg-red-50">
              <LogOut className="size-4" />退出登录
            </button>
            {error && <p role="alert" className="p-2 text-xs text-red-700">{error}</p>}
          </div>
        </div>
      )}
      {manage && user.role === 'admin' && (
        <UserManagementModal currentId={user.id} onClose={() => setManage(false)} refresh={refresh} />
      )}
    </div>
  );
}
