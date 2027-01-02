import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Plus, X } from 'lucide-react';
import {
  createUser, errorText, listUsers, roleLabel, updateUser, type AccountRole, type ManagedUser,
} from '../../services/apiClient';

const field = 'mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';
const primary = 'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4338CA] disabled:opacity-50';

interface Props {
  currentId: string;
  onClose: () => void;
  refresh: () => void;
}

export function UserManagementModal({ currentId, onClose, refresh }: Props) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [editing, setEditing] = useState<ManagedUser | 'new' | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    listUsers().then((rows) => { if (live) setUsers(rows); })
      .catch((err) => { if (live) setError(errorText(err)); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (!busy && event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [busy, onClose]);

  function edit(row: typeof editing) {
    setError('');
    setSaved('');
    setEditing(row);
  }

  function done(row: ManagedUser) {
    setUsers((rows) => editing === 'new' ? [row, ...rows] : rows.map((u) => u.id === row.id ? row : u));
    edit(null);
    setSaved('已保存 ' + row.username + ' 的账号设置');
    if (row.id === currentId) refresh();
  }

  return createPortal(
    <div className="fixed inset-0 z-[300] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <section role="dialog" aria-modal="true" aria-label="账号与权限"
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left text-slate-900 shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
          <h2 className="flex-1 text-lg font-bold text-slate-900">账号与权限</h2>
          {!editing && <button className={primary} onClick={() => edit('new')}><Plus className="size-4" />新建用户</button>}
          <button aria-label="关闭账号管理" disabled={busy} className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}>
            <X className="size-5" />
          </button>
        </header>
        <div className="overflow-auto p-6">
          {saved && <div role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{saved}</div>}
          {error && <div role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
          {editing
            ? <UserForm user={editing === 'new' ? null : editing} busy={busy} setBusy={setBusy} setError={setError}
                done={done} back={() => edit(null)} />
            : loading ? <p>正在加载账号…</p> : <UserTable users={users} currentId={currentId} edit={edit} />}
        </div>
      </section>
    </div>, document.body
  );
}

function UserTable({ users, currentId, edit }: {
  users: ManagedUser[]; currentId: string; edit: (user: ManagedUser) => void;
}) {
  return (
    <table className="w-full min-w-[540px] text-left text-sm">
      <thead className="text-xs text-slate-500">
        <tr>{['用户名', '姓名', '角色', '活动数', '状态', '操作'].map((title) =>
          <th key={title} className="px-2 pb-3 font-medium">{title}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {users.map((u) => (
          <tr key={u.id} className="hover:bg-slate-50/80">
            <td className="max-w-44 break-all px-2 py-4 font-semibold">{u.username}
              {u.id === currentId && <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-[#4F46E5]">我</span>}</td>
            <td className="max-w-40 break-all px-2">{u.displayName}</td>
            <td className="px-2">{roleLabel(u.role)}</td>
            <td className="px-2 tabular-nums">{u.projectCount}</td>
            <td className="px-2"><span className={u.active ? 'text-emerald-700' : 'text-slate-500'}>
              {u.active ? '已启用' : '已停用'}</span></td>
            <td className="px-2"><button className="cursor-pointer font-semibold text-[#4F46E5] hover:underline"
              onClick={() => edit(u)} aria-label={'管理 ' + u.username}>管理</button></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface FormProps {
  user: ManagedUser | null;
  busy: boolean;
  setBusy: (value: boolean) => void;
  setError: (error: string) => void;
  done: (row: ManagedUser) => void;
  back: () => void;
}

function UserForm({ user, busy, setBusy, setError, done, back }: FormProps) {
  const [role, setRole] = useState<AccountRole>(user?.role ?? 'user');

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const username = String(data.get('username')).trim();
    const displayName = String(data.get('displayName')).trim();
    const password = String(data.get('password') || '');
    setError('');
    setBusy(true);
    try {
      const account = user
        ? await updateUser(user.id, { role, displayName, active: data.has('active'), password: password || undefined })
        : await createUser({ username, displayName, password, role, seedSample: data.has('seed') });
      done(account);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-5 text-sm text-slate-700">
      <button type="button" disabled={busy} onClick={back} className="flex items-center gap-1 text-[#4F46E5]">
        <ChevronLeft className="size-4" />返回账号列表
      </button>
      <h3 className="text-base font-bold text-slate-900">{user ? '管理用户' : '新建用户'}</h3>
      <div className="grid gap-5 sm:grid-cols-2">
        <label>用户名<input name="username" required defaultValue={user?.username} readOnly={!!user}
          className={field + ' read-only:bg-slate-50'} autoComplete="off" /></label>
        <label>姓名<input name="displayName" required defaultValue={user?.displayName} className={field} /></label>
        <label>角色<select value={role} onChange={(e) => setRole(e.target.value as AccountRole)} className={field}>
          <option value="user">普通用户</option><option value="admin">管理员</option>
        </select></label>
        <label>{user ? '重置密码' : '初始密码'}<input className={field} name="password" type="password"
          required={!user} minLength={6} autoComplete="new-password" placeholder={user ? '留空保持原密码' : '至少 6 位'} /></label>
      </div>
      {user && <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={user.active} />启用账号</label>}
      {!user && role === 'user' && <label className="flex items-center gap-2"><input type="checkbox" name="seed" defaultChecked />创建示例活动</label>}
      <p className="rounded-lg bg-indigo-50/70 p-3 text-xs leading-6 text-slate-700">
        {role === 'admin' ? '管理员可以查看和修改全部活动，并管理所有账号。' : '普通用户只能管理自己的活动。'}
        {user && '停用账号或重置密码将立即注销该账号的所有会话。'}
      </p>
      <div className="flex justify-end"><button className={primary} disabled={busy}>{busy ? '保存中…' : '保存账号'}</button></div>
    </form>
  );
}
