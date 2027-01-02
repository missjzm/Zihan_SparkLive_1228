import { useState } from 'react';
import { MessageSquareText, Send } from 'lucide-react';
import {
  clearDanmaku, errorText, moderateDanmaku, sendDanmaku,
  type DanmakuMessage, type ModerationAction,
} from '../../services/apiClient';
import { useLiveDanmaku } from './LiveDanmakuCanvas';

interface Props {
  projectId: string;
  visible: boolean;
  onToggle: () => void;
}

function MessageRow({ item, busy, act }: {
  item: DanmakuMessage;
  busy: boolean;
  act: (action: ModerationAction) => void;
}) {
  const pending = item.status === 'pending';
  return (
    <li className="rounded-lg bg-slate-50 p-2.5">
      <div className="flex items-center gap-1.5 text-xs text-slate-600">
        {item.pinned && <strong className="text-amber-700">置顶</strong>}
        {item.role === 'host' && <strong className="text-indigo-600">官方</strong>}
        <span className="min-w-0 flex-1 truncate">{item.senderName}</span>
        <time>{new Date(item.createdAt).toLocaleTimeString('zh-CN', { hour12: false })}</time>
      </div>
      <p className="my-1.5 break-all text-slate-900">{item.content}</p>
      <div className="flex justify-end gap-2 text-xs font-semibold">
        <button disabled={busy} onClick={() => act(pending ? 'approve' : item.pinned ? 'unpin' : 'pin')}
          className="rounded-md bg-indigo-50 px-2 py-1.5 text-slate-900 hover:bg-slate-200">
          {pending ? '通过' : item.pinned ? '取消置顶' : '置顶霸屏'}
        </button>
        <button disabled={busy} onClick={() => act(pending ? 'reject' : 'delete')}
          className="rounded-md bg-rose-50 px-2 py-1.5 text-rose-700 hover:bg-rose-100">
          {pending ? '拒绝' : '删除'}
        </button>
      </div>
    </li>
  );
}

export function LiveDanmakuControlPanel({ projectId, visible, onToggle }: Props) {
  const feed = useLiveDanmaku();
  const [tab, setTab] = useState<DanmakuMessage['status']>('approved');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (task: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="shrink-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-[13px]">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 font-bold text-slate-900">
          <MessageSquareText size={16} /> 弹幕互动
        </h2>
        <button role="switch" aria-checked={visible} aria-label="大屏弹幕开关" onClick={onToggle}
          className={`rounded-full px-3 py-1 font-medium ${visible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
          大屏弹幕 · {visible ? '开' : '关'}
        </button>
      </div>
      <form className="flex gap-1.5" onSubmit={(event) => {
        event.preventDefault();
        if (!text.trim()) return;
        void run(async () => {
          await sendDanmaku(projectId, { content: text, role: 'host', senderName: '主持人', color: '#FDE68A' });
          setText('');
        });
      }}>
        <input value={text} onChange={(e) => setText(e.target.value)} disabled={busy} maxLength={80}
          aria-label="官方弹幕" placeholder="发官方弹幕上大屏"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-indigo-50/60/40 px-2.5 outline-none focus:border-violet-600" />
        <button disabled={busy || !text.trim()} className="flex items-center gap-1 rounded-lg bg-[#4F46E5] px-3 py-2 font-medium text-white disabled:opacity-50">
          <Send size={13} />发送
        </button>
      </form>
      <div className="flex gap-2 border-b border-slate-200/70">
        {(['approved', 'pending'] as const).map((key) => (
          <button key={key} onClick={() => setTab(key)} aria-pressed={tab === key}
            className={`flex items-center gap-1 border-b-2 pb-2 font-semibold ${tab === key ? 'border-[#4F46E5] text-slate-900' : 'border-transparent text-slate-500'}`}>
            {key === 'approved' ? '已上屏' : '待审核'}
            <span className={`rounded-full px-1.5 text-xs ${key === 'pending' && feed.stats.pending ? 'bg-rose-600 text-white' : 'bg-indigo-50/60'}`}>
              {feed.stats[key]}
            </span>
          </button>
        ))}
        <button className="ml-auto pb-2 text-xs text-rose-600 disabled:opacity-50" disabled={busy || !feed.stats.total}
          onClick={() => {
            if (window.confirm('清空本场活动的所有弹幕和待审核消息？此操作无法撤销。')) void run(() => clearDanmaku(projectId));
          }}>清空弹幕</button>
      </div>
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      {feed.error && <button onClick={feed.reload}>{feed.error} · 重试</button>}
      <ul className="max-h-64 space-y-2 overflow-y-auto">
        {feed[tab].map((item) => (
          <MessageRow key={item.id} item={item} busy={busy}
            act={(action) => void run(() => moderateDanmaku(projectId, item.id, action))} />
        ))}
      </ul>
      {!feed[tab].length && (feed.stats[tab] > 0 ?
        <button onClick={feed.reload}>加载较早的弹幕</button> :
        <p className="text-center text-slate-500">{tab === 'approved' ? '等待第一条弹幕' : '暂无待审核弹幕'}</p>)}
    </section>
  );
}
