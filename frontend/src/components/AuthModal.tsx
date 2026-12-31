import React, { useState } from 'react';
import { ArrowRight, LoaderCircle, X } from 'lucide-react';
import { errorText, loginAccount, registerAccount, type Account } from '../services/apiClient';
import { BrandLogo } from './BrandLogo';

export type AuthMode = 'login' | 'register';
interface FormProps {
  initialMode?: AuthMode;
  onSuccess: (user: Account) => void;
}

const field = 'mt-2 block w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-purple-200/40 outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15';

export function AccountForm({ initialMode = 'login', onSuccess }: FormProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const register = mode === 'register';

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const username = String(data.get('username')).trim();
    const password = String(data.get('password'));
    const displayName = String(data.get('displayName') || '').trim();
    if (!username) return setError('请填写用户名');
    setBusy(true);
    setError('');
    try {
      const result = register
        ? await registerAccount({ username, password, displayName })
        : await loginAccount({ username, password });
      onSuccess(result.user);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-black/15 p-1 text-sm">
        {(['login', 'register'] as const).map((value) => (
          <button key={value} type="button" disabled={busy} aria-pressed={mode === value}
            onClick={() => { setMode(value); setError(''); }}
            className={`cursor-pointer rounded-lg py-2.5 font-medium transition ${mode === value
              ? 'bg-white/12 text-white shadow-sm' : 'text-purple-200/70 hover:text-white'}`}>
            {value === 'login' ? '账号登录' : '注册账号'}
          </button>
        ))}
      </div>
      <form key={mode} onSubmit={submit} className="mt-6 space-y-4 text-[13px] text-purple-100">
        <label className="block">用户名
          <input className={field} name="username" autoComplete="username" required placeholder="请输入用户名" />
        </label>
        {register && <label className="block">显示名称
          <input className={field} name="displayName" autoComplete="nickname" placeholder="团队或个人称呼，默认使用用户名" />
        </label>}
        <label className="block">密码
          <input className={field} name="password" type="password" required minLength={register ? 6 : undefined}
            autoComplete={register ? 'new-password' : 'current-password'}
            placeholder={register ? '请设置至少 6 位密码' : '请输入登录密码'} />
        </label>
        {register && <p className="text-xs leading-relaxed text-purple-200/80">注册后将自动登录，并为你创建一场可编辑的示例活动。</p>}
        {error && <p role="alert" className="rounded-lg bg-rose-400/10 px-3 py-2 text-rose-200">{error}</p>}
        <button type="submit" disabled={busy}
          className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-orange-300 to-rose-400 py-3.5 text-sm font-bold text-[#241533] transition hover:brightness-110 disabled:opacity-60">
          {register ? '创建账号' : '立即登录'}
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
        </button>
      </form>
    </div>
  );
}

export function AuthModal({ open, onClose, ...props }: FormProps & { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-[#120A22]/80 p-4 backdrop-blur-md">
      <section role="dialog" aria-modal="true" aria-label="星燃账号" className="glass-panel relative w-full max-w-md rounded-3xl p-7">
        <button onClick={onClose} aria-label="关闭窗口" className="absolute top-5 right-5 rounded-lg p-2 hover:bg-white/10">
          <X className="size-4" />
        </button>
        <div className="mb-6"><BrandLogo /></div>
        <AccountForm {...props} />
      </section>
    </div>
  );
}
