import { useEffect, useState } from 'react';
import { Check, Send } from 'lucide-react';
import type { DanmakuAuditMode } from '../../types/studio';
import { ApiError, errorText, sendDanmaku, type Joined } from '../../services/apiClient';
import { useDanmaku } from '../../services/useDanmaku';

const phrases = ['新年大吉 🧧', '大奖归我 ✨', '团队越来越好 🚀', '星燃现场太赞了 🔥', '老板大气 👏'];
const colors = { 纯白: '#FFFFFF', 鎏金: '#FDE68A', 暖橙: '#FDBA74', 星粉: '#F9A8D4', 晴空: '#7DD3FC' };

interface Props {
  projectId: string;
  identity: Joined;
  audit: DanmakuAuditMode;
}

function Wall({ projectId, identity }: Pick<Props, 'projectId' | 'identity'>) {
  const feed = useDanmaku(projectId);
  return (
    <section className="rounded-xl bg-[#21183B] p-3 text-left text-white">
      <div className="mb-2 flex items-center justify-between font-semibold">
        <span>实时互动墙</span>
        <span className="text-xs text-violet-200">已上屏 {feed.stats.approved} 条</span>
      </div>
      {feed.error && <button onClick={feed.reload}>{feed.error} · 重试</button>}
      {!feed.approved.length && <p className="py-3 text-center text-violet-200">来发第一条祝福吧</p>}
      <div className="max-h-64 space-y-1.5 overflow-y-auto">
        {feed.approved.map((item) => {
          const mine = item.senderId === identity.participantId && item.role === 'participant';
          return (
            <div key={item.id} className={`rounded-lg px-2.5 py-2 break-words ${mine ? 'bg-violet-600/60' : 'bg-white/5'}`}>
              <span className="mr-2 text-xs text-violet-200">
                {item.pinned && <b className="mr-1 rounded bg-amber-300 px-1 text-amber-950">置顶</b>}
                {mine && <b className="mr-1 text-amber-200">我</b>}
                {item.role === 'host' && <b className="mr-1 text-amber-200">官方</b>}
                {item.senderName}
              </span>
              <span style={{ color: item.color }}>{item.content}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ParticipantDanmakuPanel({ projectId, identity, audit }: Props) {
  const [content, setContent] = useState('');
  const [color, setColor] = useState(colors.纯白);
  const [status, setStatus] = useState('');
  const [sending, setSending] = useState(false);
  const [cooling, setCooling] = useState(false);

  useEffect(() => {
    if (!cooling) return;
    const timer = window.setTimeout(() => setCooling(false), 2000);
    return () => window.clearTimeout(timer);
  }, [cooling]);

  const submit = async () => {
    if (sending || cooling || !content.trim()) return;
    setSending(true);
    setStatus('');
    try {
      const { message } = await sendDanmaku(projectId, {
        content: content.trim(), color, senderId: identity.participantId, senderName: identity.displayName,
        avatarColor: identity.avatarColor, avatarText: Array.from(identity.displayName)[0],
      });
      setCooling(true);
      setStatus(message.status === 'approved' ? '直接上大屏 ✨' : '已提交审核，通过后上屏 ⏳');
      setContent('');
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setCooling(true);
      setStatus(errorText(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3 text-left text-[13px]">
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-3">
        <div className="flex items-center justify-between">
          <strong className="text-base text-violet-950">弹幕发射台</strong>
          <span className="text-slate-500">{audit === 'manual' ? '先审后播' : '发送祝福，与现场互动'}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {phrases.map((phrase) => (
            <button key={phrase} type="button" disabled={sending} onClick={() => setContent(phrase)}
              className="rounded-full bg-violet-50 px-2.5 py-1.5 text-violet-900 active:bg-violet-200">
              {phrase}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 rounded-xl border border-violet-200 p-3 focus-within:border-violet-600">
          <input aria-label="弹幕内容" value={content} disabled={sending} placeholder="说点什么吧…"
            onChange={(e) => setContent(Array.from(e.target.value).slice(0, 50).join(''))}
            onKeyDown={(e) => { if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault(); }}
            className="min-w-0 flex-1 text-base outline-none" />
          <span className="text-xs tabular-nums text-slate-500">{Array.from(content).length}/50</span>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 rounded-full bg-[#2F2251] p-1.5">
            {Object.entries(colors).map(([name, value]) => (
              <button type="button" key={name} aria-label={name} aria-pressed={color === value}
                onClick={() => setColor(value)} style={{ backgroundColor: value }}
                className="grid size-6 place-items-center rounded-full text-slate-900">
                {color === value && <Check size={16} />}
              </button>
            ))}
          </div>
          <button disabled={sending || cooling || !content.trim()}
            className="inline-flex items-center gap-1 rounded-full bg-violet-700 px-4 py-2.5 font-bold text-white disabled:opacity-50">
            <Send size={14} />{cooling ? '冷却中' : sending ? '发送中…' : '发弹幕'}
          </button>
        </div>
        <p role="status" className="min-h-5 text-center font-medium text-violet-800">{status}</p>
      </form>
      <Wall projectId={projectId} identity={identity} />
    </div>
  );
}
