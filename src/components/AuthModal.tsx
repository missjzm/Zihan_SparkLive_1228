import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export type AuthMode = 'login' | 'register';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthMode;
  onClose: () => void;
  onSuccess: (accountName: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [account, setAccount] = useState('');
  const [orgName, setOrgName] = useState('');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setDone(false);
  }, [initialMode, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName = mode === 'register' && orgName.trim() ? orgName.trim() : account.trim();
    setDone(true);
    onSuccess(displayName || '体验账号');
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#120A22]/78 p-4 backdrop-blur-md">
      <div className="glass-panel relative w-full max-w-md rounded-3xl p-7">
        <button
          onClick={onClose}
          aria-label="关闭窗口"
          className="absolute top-5 right-5 cursor-pointer rounded-lg p-1.5 text-purple-200/60 transition hover:bg-white/[0.08] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {!done ? (
          <>
            <BrandLogo size="sm" showText />

            {/* Mode Switch */}
            <div className="mt-5 grid grid-cols-2 rounded-xl border border-purple-200/15 bg-white/[0.04] p-1 text-xs">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`cursor-pointer rounded-lg py-2 font-medium transition ${
                  mode === 'login'
                    ? 'bg-white/12 text-white'
                    : 'text-purple-200/65 hover:text-white'
                }`}
              >
                账号登录
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`cursor-pointer rounded-lg py-2 font-medium transition ${
                  mode === 'register'
                    ? 'bg-white/12 text-white'
                    : 'text-purple-200/65 hover:text-white'
                }`}
              >
                注册账号
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="text-xs text-purple-200/75">组织名称或个人称呼</label>
                  <input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="请输入企业、团队或个人名称"
                    className="mt-1.5 w-full rounded-xl border border-purple-200/20 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-purple-200/40 outline-none focus:border-amber-300/60"
                  />
                </div>
              )}

              <div>
                <label className="text-xs text-purple-200/75">手机号或工作邮箱</label>
                <input
                  type="text"
                  required
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  placeholder="请输入手机号或邮箱"
                  className="mt-1.5 w-full rounded-xl border border-purple-200/20 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-purple-200/40 outline-none focus:border-amber-300/60"
                />
              </div>

              <div>
                <label className="text-xs text-purple-200/75">密码</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? '请设置至少 6 位密码' : '请输入登录密码'}
                  className="mt-1.5 w-full rounded-xl border border-purple-200/20 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-purple-200/40 outline-none focus:border-amber-300/60"
                />
              </div>

              <button
                type="submit"
                className="w-full cursor-pointer rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 py-3 text-sm font-semibold text-[#1B1028] transition hover:brightness-105"
              >
                {mode === 'login' ? '立即登录' : '完成注册'}
              </button>
            </form>
          </>
        ) : (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-orange-400/20 text-amber-200">
              <Check className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-white">
              {mode === 'login' ? '登录成功' : '注册成功'}
            </h3>
            <p className="mt-2 text-xs text-purple-100/75">
              当前为体验演示环境，欢迎使用星燃现场活动管理与智能编排服务。
            </p>
            <button
              onClick={onClose}
              className="mt-6 cursor-pointer rounded-full border border-purple-200/25 px-6 py-2 text-xs font-medium text-purple-100 hover:bg-white/[0.08]"
            >
              进入页面
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
