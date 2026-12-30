import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Clock3, Gift, LockKeyhole, RotateCcw, Trophy, Users } from 'lucide-react';
import { formatGuessClock, useRemainingSeconds } from './liveClocks';
import type { GuessFeedItem, GuessSnapshot } from '../services/apiClient';
import type { GuessSubmissionRecord } from '../types/studio';
import { playCloseLock, playCountdownTick, playRevealFanfare, playStageHeartbeat } from '../utils/guessSound';

interface StageProps {
  snapshot: GuessSnapshot;
  pulseSeq: number;
  latestSubmission: (GuessFeedItem & { proximity: number }) | null;
  soundEnabled?: boolean;
}

function useStageSound({ snapshot, pulseSeq, latestSubmission, soundEnabled }: StageProps, seconds: number) {
  const { phase } = snapshot;
  const last = useRef({ phase, pulseSeq, seconds });
  useEffect(() => {
    const before = last.current;
    last.current = { phase, pulseSeq, seconds };
    if (!soundEnabled) return;
    if (phase === 'closed' && before.phase !== phase) playCloseLock();
    if (phase === 'revealed' && before.phase !== phase) playRevealFanfare();
    if (phase !== 'collecting') return;
    if (pulseSeq > before.pulseSeq) playStageHeartbeat(latestSubmission?.proximity);
    if (seconds > 0 && seconds <= 5 && (seconds !== before.seconds || phase !== before.phase)) {
      playCountdownTick(seconds <= 3);
    }
  }, [phase, pulseSeq, seconds, soundEnabled, latestSubmission]);
}

function Bubbles({ latest }: { latest: GuessFeedItem | null }) {
  const [items, setItems] = useState<GuessFeedItem[]>([]);
  useEffect(() => {
    if (latest) setItems((old) => [...old.filter((item) => item.id !== latest.id).slice(-3), latest]);
  }, [latest]);
  return items.map((item, index) => (
    <div key={item.id} className={`guess-bubble ${index % 2 ? 'right-1' : 'left-1'}`}
      style={{ top: index < 2 ? '29%' : '53%' }}>
      <b className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${item.avatarColor}`}>{item.avatarText}</b>
      <span className="min-w-0 text-left"><strong className="block truncate text-amber-200">⚡ {item.senderName}</strong>
        已锁定神秘数字</span>
    </div>
  ));
}

function Spectrum({ bars, pulse }: { bars: number[]; pulse: number }) {
  return (
    <div className="guess-spectrum" aria-label="提交分布">
      {bars.map((height, index) => <div key={index} style={{ height: height + '%' }}>
        <i key={pulse} className={pulse ? 'guess-jump' : ''} style={{ animationDelay: Math.abs(6 - index) * 16 + 'ms' }} />
      </div>)}
    </div>
  );
}

const decodeMs = 1100;
function Reveal({ target, winners }: { target: number; winners: GuessSubmissionRecord[] }) {
  const [frame, setFrame] = useState(0);
  const [page, setPage] = useState(0);
  const pages = Math.ceil(winners.length / 3);
  const decoded = frame < 0;
  useEffect(() => {
    const roll = window.setInterval(() => setFrame((n) => n + 1), 52);
    const freeze = window.setTimeout(() => { window.clearInterval(roll); setFrame(-1); }, decodeMs);
    return () => { window.clearInterval(roll); window.clearTimeout(freeze); };
  }, []);
  useEffect(() => {
    if (pages < 2 || !decoded) return;
    const timer = window.setInterval(() => setPage((p) => (p + 1) % pages), 4800);
    return () => window.clearInterval(timer);
  }, [pages, decoded]);
  const digits = String(target);
  const mask = digits.replace(/\d/g, (d, i) => String((Number(d) + 1 + (frame * 7 + i * 3) % 9) % 10));
  return (
    <div className="guess-results">
      <div className="relative grid place-items-center">
        <span className="tracking-[.25em] text-amber-200">{frame < 0 ? '目标数字' : '数字解码中'}</span>
        <strong style={{ fontSize: `min(21cqh, ${118 / digits.length}cqw)` }}>
          {frame < 0 ? digits : mask}
        </strong>
        {frame < 0 && <div className="guess-flare" aria-hidden="true">
          {Array.from({ length: 20 }, (_, i) =>
            <i key={i} style={{ '--angle': i * 18 + 'deg', '--radius': (32 + (i % 3) * 12) + 'cqh' } as CSSProperties}>✦</i>)}
        </div>}
      </div>
      {frame < 0 && <div className="flex w-full justify-center gap-[1.5cqw]">
        {!winners.length && <p>本轮无人提交</p>}
        {winners.slice(page * 3, page * 3 + 3).map((w, i) => (
          <div key={w.id} className="guess-prize" style={{ animationDelay: i * 130 + 'ms' }}>
            <span className="block truncate">
              {page ? `第 ${page * 3 + i + 1} 名` : ['🥇', '🥈', '🥉'][i]} {w.participant.values.name}
            </span>
            <b style={{ fontSize: `min(7cqh, ${38 / String(w.value).length}cqw)` }} className="block font-mono text-amber-200">{w.value}</b>
            <small style={{ fontSize: `min(4.5cqh, ${37 / (String(w.gap).length + 4)}cqw)` }}>差值 {w.gap}</small>
          </div>
        ))}
      </div>}
    </div>
  );
}

export function NumberGuessStageView({ soundEnabled = false, ...props }: StageProps) {
  const { snapshot: s, latestSubmission, pulseSeq } = props;
  const seconds = useRemainingSeconds(s);
  useStageSound({ ...props, soundEnabled }, seconds);
  const live = s.phase === 'collecting' && seconds > 0;
  const urgent = live && seconds <= 5;
  const caption = s.phase === 'idle' ? '等待主持人开启' : live ? '扫码锁定数字' : '已封盘 · 即将揭晓';
  const beat = live && pulseSeq > 0;
  return (
    <section className={`guess-stage ${urgent ? 'guess-urgent' : ''}`}>
      {beat && <i key={pulseSeq} className="guess-edge absolute inset-0" />}
      <header className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-[6cqh] font-black">{s.stageName}</h2>
        <span className="flex min-w-0 items-center gap-1 text-amber-200">
          <Gift size={16} className="shrink-0" /><span className="truncate">{s.prizeName}</span> ×{s.winnerCount}
        </span>
        <b className="flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 py-1 tabular-nums">
          {s.phase === 'revealed' ? <><Trophy size={15} /> 已揭晓</> : <><Clock3 size={15} /> {formatGuessClock(seconds)}</>}
        </b>
      </header>
      {s.phase === 'revealed' ? <Reveal target={s.targetNumber!} winners={s.revealedWinners ?? []} /> : <>
        <div className="relative grid min-h-0 place-items-center">
          <div key={pulseSeq} className={`guess-core ${beat ? 'guess-beat' : ''}`}>
            {beat && <><i className="guess-wave" /><i className="guess-wave" /></>}
            <LockKeyhole size="6cqh" className="text-violet-200" />
            <strong>???</strong>
            <span>{caption}</span>
          </div>
          {live && <Bubbles latest={latestSubmission} />}
        </div>
        <Spectrum bars={s.bars ?? []} pulse={pulseSeq} />
      </>}
      <footer className="flex items-center justify-between text-violet-100">
        <span className="inline-flex items-center gap-1"><Users size={15} />{s.uniquePlayers} 人 · {s.totalSubmissions} 个数字</span>
        <span>{s.allowDecimal ? '可填小数' : '仅限整数'} · 每人 {s.maxDigitsPerPlayer} 次 · 差值最小者胜</span>
      </footer>
    </section>
  );
}

interface BarProps {
  snapshot: GuessSnapshot;
  busy: boolean;
  onRequestReset: () => void;
  onStartGuess: () => void;
  onCloseGuess: () => void;
  onRevealGuess: () => void;
  onNextStage: () => void;
  canAdvanceNextStage: boolean;
}

export function NumberGuessConsoleBar(props: BarProps) {
  const { snapshot: s, busy, canAdvanceNextStage, onRequestReset } = props;
  const seconds = useRemainingSeconds(s);
  const actions = {
    idle: { title: '开始活动', run: props.onStartGuess },
    collecting: { title: '停止收卷', run: props.onCloseGuess },
    closed: { title: '开奖公布', run: props.onRevealGuess },
    revealed: { title: '下一环节', run: props.onNextStage },
  };
  const action = actions[s.phase];
  return (
    <section className="rounded-xl border border-violet-200 bg-white p-3 text-[13px] text-violet-950">
      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
        <span className="flex items-center gap-2 tabular-nums">
          <Clock3 size={16} /> {formatGuessClock(seconds)}
          <b className="text-violet-700">已收 {s.totalSubmissions} 个数字 · {s.uniquePlayers} 人</b>
        </span>
        <div className="flex gap-2">
          <button onClick={onRequestReset} disabled={busy}
            className="flex items-center gap-1 rounded-lg border border-violet-200 px-3"><RotateCcw size={14} />重置</button>
          <button disabled={busy || (s.phase === 'revealed' && !canAdvanceNextStage)} onClick={action.run}
            className="rounded-lg bg-violet-700 px-4 py-2 text-white disabled:opacity-50">{action.title}</button>
        </div>
      </div>
      <div className="mt-2 flex gap-3 overflow-hidden border-t border-violet-100 pt-2 whitespace-nowrap text-slate-500">
        {s.recentFeed.length ? s.recentFeed.slice(0, 5).map((item) =>
          <span key={item.id} className="max-w-40 shrink-0 truncate">⚡ {item.senderName} 已锁定</span>) : '暂无提交'}
      </div>
    </section>
  );
}

export function GuessClock({ snapshot }: { snapshot: GuessSnapshot }) {
  const seconds = useRemainingSeconds(snapshot);
  return <span className="font-mono text-base font-bold text-amber-200">{formatGuessClock(seconds)}</span>;
}
