import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Clock3, Gift, LockKeyhole, Volume2, VolumeX } from 'lucide-react';
import { formatGuessClock, useRemainingSeconds } from '../../games/liveClocks';
import { errorText, type GuessSnapshot, type Joined } from '../../services/apiClient';
import { useParticipantGuess } from '../../services/useGuess';
import type { DanmakuAuditMode } from '../../types/studio';
import { playHeartbeatSubmit, muteGuessSound, unlockGuessSound } from '../../utils/guessSound';
import { ParticipantDanmakuPanel } from './ParticipantDanmakuPanel';

interface Props {
  identity: Joined;
  projectId: string;
  danmakuEnabled: boolean;
  audit: DanmakuAuditMode;
}

export function ParticipantGuessPanel({ projectId, identity, danmakuEnabled, audit }: Props) {
  const sender = identity.participantId ?? '';
  const { snapshot, submit, error, reload } = useParticipantGuess(projectId, sender);
  const [tab, choose] = useState<'guess' | 'wall'>();
  const collecting = snapshot?.phase === 'collecting' && (snapshot.endsAt ?? 0) > Date.now();
  const preferGuess = collecting || snapshot?.isCurrentStage;
  const showGuess = !danmakuEnabled || (tab ?? (preferGuess ? 'guess' : 'wall')) === 'guess';
  const pill = 'flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition ';
  const active = 'bg-white text-violet-950 shadow-sm';
  return (
    <div className="space-y-3">
      {danmakuEnabled && (
        <div className="grid grid-cols-2 rounded-2xl bg-violet-100/80 p-1 text-violet-800">
          <button aria-pressed={showGuess} className={pill + (showGuess ? active : '')} onClick={() => choose('guess')}>
            🎯 数字竞猜
            {collecting && <i className="h-2 w-2 animate-pulse rounded-full bg-emerald-500 ring-4 ring-emerald-100" />}
          </button>
          <button aria-pressed={!showGuess} className={pill + (!showGuess ? active : '')} onClick={() => choose('wall')}>
            💬 现场弹幕
          </button>
        </div>
      )}
      <div hidden={!showGuess}>
        {error && <button onClick={reload} className="text-sm text-rose-700">{error} · 重试</button>}
        {!sender ? <p>请重新核验签到身份后参与竞猜</p> : snapshot ? (
          <Round key={snapshot.stageUid} snapshot={snapshot} identity={identity} submit={submit} />
        ) : !error && <p>正在同步竞猜环节…</p>}
      </div>
      {danmakuEnabled && !showGuess && <ParticipantDanmakuPanel projectId={projectId} identity={identity} audit={audit} />}
    </div>
  );
}

interface RoundProps {
  snapshot: GuessSnapshot;
  identity: Joined;
  submit: ReturnType<typeof useParticipantGuess>['submit'];
}

function Round({ snapshot: s, identity, submit }: RoundProps) {
  const [sound, setSound] = useState(true);
  const toggleSound = () => {
    if (sound) muteGuessSound();
    else unlockGuessSound();
    setSound(!sound);
  };
  const [pulse, beat] = useState(0);
  const card = useRef<HTMLElement>(null);
  const seconds = useRemainingSeconds(s);
  const collecting = s.phase === 'collecting' && seconds > 0;
  const closed = s.phase === 'closed' || (s.phase === 'collecting' && !seconds);
  const remaining = Math.max(0, s.maxDigitsPerPlayer - s.mySubmissions.length);
  const status = closed ? '已封盘' : s.phase === 'revealed' ? '已揭晓' : s.phase === 'idle' ? '待开始' : '收卷中';
  const success = () => {
    beat((n) => n + 1);
    if (sound) playHeartbeatSubmit();
    try {
      navigator.vibrate?.([35, 55, 75]);
    } catch {
      // A webview may deny haptics after accepting the submission.
    }
  };
  useEffect(() => {
    if (!pulse) return;
    const node = card.current;
    node?.classList.remove('guess-beat');
    node?.getBoundingClientRect();
    node?.classList.add('guess-beat');
  }, [pulse]);

  return (
    <section ref={card} className="guess-mobile relative isolate rounded-2xl px-4 py-4 text-white">
      {pulse > 0 && <>
        {createPortal(<i key={pulse} className="guess-edge fixed inset-0 z-50" />, document.body)}
        <div key={pulse} className="pointer-events-none absolute inset-0 -z-10 grid place-items-center overflow-hidden rounded-2xl">
          <i className="guess-wave" />
        </div>
      </>}
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold tabular-nums ${collecting && seconds <= 5 ? 'bg-rose-600' : 'bg-white/10 text-amber-200'}`}>
          <Clock3 size={14} /> {status} {(collecting || s.phase === 'idle') && formatGuessClock(seconds)}
        </span>
        <button aria-pressed={sound} onClick={toggleSound}
          className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-2 text-xs">
          {sound ? <Volume2 size={14} /> : <VolumeX size={14} />} 音效{sound ? '开' : '关'}
        </button>
      </div>
      <h2 className="mt-3 text-xl font-black">{s.stageName}</h2>
      <p className="mt-1 flex items-center justify-center gap-1 text-sm text-amber-200">
        <Gift size={15} />{s.prizeName} · {s.winnerCount} 个名额
      </p>
      <p className="mt-2 text-xs leading-relaxed text-violet-100">
        {s.allowDecimal ? '可填小数' : '仅限整数'} · 每人 {s.maxDigitsPerPlayer} 次 · 越接近目标排名越高
      </p>
      {s.phase === 'idle' && <p className="my-6 text-sm">请等待主持人开启竞猜</p>}
      {collecting && <GuessForm key={s.endsAt} {...{ identity, submit, remaining, sound, success }} snapshot={s} />}
      {closed && <div className="my-5 font-bold text-amber-200">
        <LockKeyhole className="mx-auto mb-2 animate-pulse" />已封盘，等待大屏开奖
        <div className="guess-suspense" aria-hidden="true">
          {[3, 2, 1].map((n) => <i key={n} style={{ animationDelay: (3 - n) + 's' }}>{n}</i>)}
        </div>
      </div>}
      {s.phase === 'revealed' && <Result snapshot={s} sender={identity.participantId} />}
      {!!s.mySubmissions.length && <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-violet-200">
        已锁定 {s.mySubmissions.map((v, i) => <b key={i} className="guess-chip">{v}</b>)}
      </div>}
      <p className="mt-3 border-t border-white/10 pt-3 text-xs text-violet-200">
        {s.uniquePlayers} 人参与 · 已锁定 {s.totalSubmissions} 个数字
      </p>
    </section>
  );
}

function GuessForm({ snapshot: s, identity, submit, sound, success, remaining }: RoundProps & {
  sound: boolean; success: () => void; remaining: number;
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const send = async (event: FormEvent) => {
    event.preventDefault();
    const value = Number(text);
    if (sending || !remaining) return;
    if (!text.trim() || !Number.isFinite(value)) return setError('请输入有效数字');
    if (!s.allowDecimal && !Number.isInteger(value)) return setError('本轮只接受整数');
    if (sound) unlockGuessSound();
    setSending(true);
    setError('');
    try {
      if (await submit(identity, value)) {
        setText('');
        success();
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  };
  if (!remaining) return <p className="my-5 font-semibold text-emerald-200">次数已用完，请等待开奖</p>;
  return (
    <form onSubmit={send} className="mt-4 space-y-3">
      <input type="number" aria-label="竞猜数字" inputMode={s.allowDecimal ? 'decimal' : 'numeric'}
        value={text} autoComplete="off" step="any" placeholder="输入数字" disabled={sending}
        onChange={(e) => { setText(e.target.value); setError(''); }}
        className="w-full rounded-2xl border border-violet-300/40 bg-black/20 py-4 text-center font-mono text-4xl font-bold text-white shadow-inner outline-none placeholder:text-2xl placeholder:text-violet-200/50 focus:border-amber-200" />
      <button disabled={!text || sending} className="guess-lock w-full rounded-xl py-3.5 font-black disabled:opacity-60">
        {sending ? '锁定中…' : '锁定提交'} · 还可猜 {remaining} 次
      </button>
      {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
    </form>
  );
}

function Result({ snapshot: s, sender }: { snapshot: GuessSnapshot; sender?: string }) {
  const winners = s.revealedWinners ?? [];
  const index = winners.findIndex((w) => w.participant.id === sender);
  const gap = Math.min(...s.mySubmissions.map((v) => Math.abs(v - s.targetNumber!)));
  return (
    <div className="mt-4">
      <p className="text-xs text-amber-100">目标数字</p>
      <strong className="block break-all font-mono text-4xl text-amber-300">{s.targetNumber}</strong>
      <p className="my-3 font-bold text-amber-100">
        {index >= 0 ? `🎉 恭喜您中奖！第 ${index + 1} 名` : Number.isFinite(gap)
          ? `您的最小差值为 ${Number(gap.toPrecision(12))}` : '本轮未提交数字'}
      </p>
      <ol className="space-y-1.5" aria-label="中奖榜单">
        {winners.map((w, i) => <li key={w.id} className={`flex items-center gap-2 rounded-lg p-2 text-sm ${index === i ? 'bg-amber-200 text-violet-950' : 'bg-white/10'}`}>
          <b>#{i + 1}</b><span className="flex-1 truncate text-left">{w.participant.values.name}</span>
          <strong>{w.value}</strong><span>差 {w.gap}</span>
        </li>)}
      </ol>
    </div>
  );
}
