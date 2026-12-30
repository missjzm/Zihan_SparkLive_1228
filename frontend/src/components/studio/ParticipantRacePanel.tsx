import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { formatGuessClock, useRaceClock } from '../../games/liveClocks';
import type { Joined, RaceSnapshot } from '../../services/apiClient';
import { useRace } from '../../services/useRace';
import { useMotion, useMotionPermission, useShakes } from '../../services/useShakes';
import { muteRaceSound, playGallopSurge, unlockRaceSound } from '../../utils/raceSound';

interface Props {
  projectId: string;
  identity: Joined;
  visible: boolean;
}
type Controls = Pick<ReturnType<typeof useRace>, 'acknowledge' | 'reload'>;
type RoundProps = Props & Controls & ReturnType<typeof useMotionPermission> & { snapshot: RaceSnapshot; sound: boolean };

export function ParticipantRacePanel(props: Props) {
  const { visible } = props;
  const sender = props.identity.participantId ?? '';
  const { snapshot, error, reload, acknowledge } = useRace(props.projectId, null, sender);
  const motion = useMotionPermission();
  // Outside the broadcast top eight, an inactive rider can still be overtaken.
  const offBoard = snapshot?.phase === 'racing' && snapshot.isCurrentStage && snapshot.myEntry &&
    !snapshot.leaderboard.some(r => r.senderId === sender);
  useEffect(() => {
    if (!visible || !offBoard) return;
    const timer = window.setInterval(() => { if (!document.hidden) reload(); }, 2000);
    return () => window.clearInterval(timer);
  }, [visible, offBoard, reload]);
  const [sound, setSound] = useState(false);
  useEffect(() => () => muteRaceSound(), []);
  if (!sender) return <p>请重新核验签到身份后参与赛马</p>;
  return (
    <section className="race-phone relative isolate overflow-hidden rounded-2xl p-3 text-white">
      <div className="mb-3 flex items-center justify-between gap-2">
        <strong className="truncate text-amber-200">🏇 {snapshot?.stageName ?? '疯狂赛马'}</strong>
        <button className="shrink-0 rounded-full bg-white/10 px-3 py-2 text-xs" aria-pressed={sound}
          onClick={() => {
            if (sound) muteRaceSound();
            else unlockRaceSound();
            setSound(!sound);
          }}>{sound ? '🔊 音效开' : '🔇 音效关'}</button>
      </div>
      {error && <button onClick={reload}>{error} · 重试</button>}
      {!snapshot && !error && <p>同步赛道中…</p>}
      {snapshot && (snapshot.phase === 'finished' ? <Results snapshot={snapshot} sender={sender} /> :
        <Cockpit key={snapshot.stageUid + '/' + snapshot.goAt} {...props} {...motion} {...{ snapshot, reload, acknowledge, sound }} />)}
    </section>
  );
}

function useCombo(running: boolean) {
  const hits = useRef<number[]>([]);
  const [speed, setSpeed] = useState(0);
  const [pulse, beat] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      hits.current = hits.current.filter(t => t > performance.now() - 1000);
      setSpeed(hits.current.length);
    }, 120);
    return () => window.clearInterval(timer);
  }, [running]);
  const hit = () => {
    hits.current.push(performance.now());
    setSpeed(hits.current.length);
    beat(p => p + 1);
  };
  return { pulse, hit, speed };
}

function Cockpit(props: RoundProps) {
  const { snapshot: s, visible, sound } = props;
  const { seconds, step, running, offset } = useRaceClock(s);
  const { score, error, enqueue } = useShakes({ ...props, offset });
  const { speed, pulse, hit } = useCombo(running);
  const turbo = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!pulse || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    turbo.current?.animate?.([
      { transform: 'scale(.94) rotate(-2deg)' }, { transform: 'scale(1.03) rotate(1deg)' },
      { transform: 'scale(1)' },
    ], { duration: 160 });
  }, [pulse]);
  const enabled = visible && s.isCurrentStage && running;
  const boost = () => {
    if (!enabled || !enqueue()) return;
    hit();
    try { navigator.vibrate?.(18); } catch { /* Haptics may be disabled. */ }
    if (sound) playGallopSurge(speed / 14);
  };
  const { permission, ask } = props;
  useMotion(enabled && permission === 'granted', boost);
  const caption = !s.isCurrentStage ? '等待主屏切换' : s.phase === 'idle' ? '等待主持人发令'
    : step ? `起跑倒数 ${step}` : running ? '🔥 狂摇 / 狂点加速！' : '冲线结算中…';
  const tier = speed >= 14 ? '⚡ 氮气破风！' : speed >= 9 ? '🔥 极速狂飙' : speed >= 4 ? '疾驰' : '热身';
  return <>
    <div className="flex items-center justify-between text-sm font-bold">
      <b className="font-mono text-xl text-amber-200">{formatGuessClock(seconds)}</b>
      <span>{tier} · {speed} 次/秒</span>
    </div>
    <div className="race-meter"><i style={{ width: Math.min(100, speed / 16 * 100) + '%' }} /></div>
    <div className="relative my-4">
      <button ref={turbo} type="button" disabled={!enabled}
        onPointerDown={e => { if (e.button === 0) boost(); }}
        onClick={e => { if (!e.detail || !window.PointerEvent) boost(); }}
        className="race-turbo touch-none select-none">
        <strong className="block text-4xl italic tabular-nums">{step || score}</strong>
        <span className="text-sm">{caption}</span>
      </button>
      {pulse > 0 && <div className="race-impact" key={pulse}>
        {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--angle': i * 30 + 'deg' } as CSSProperties} />)}
      </div>}
    </div>
    {permission === 'prompt' && <button className="rounded-xl bg-white/15 px-4 py-2 text-sm font-bold"
      onClick={ask}>开启摇一摇体感</button>}
    {permission !== 'prompt' && <p className="text-xs text-sky-100">
      {permission === 'granted' ? '摇动手机或连点按钮加速' : '体感不可用，连点按钮也能加速'}
    </p>}
    <p className="mt-3 font-bold text-amber-200">
      {s.myRank ? `第 ${s.myRank} 名 · ${s.myRank === 1 ? '正在领跑！' : `距领跑仅差 ${s.gapToFirst} 次！`}`
        : `已有 ${s.totalRacers} 人参赛 · 前 ${s.winnerCount} 名获奖`}
    </p>
    <div className="mt-2 h-2 overflow-hidden rounded bg-white/15">
      <div className="h-full bg-gradient-to-r from-pink-500 to-amber-300 transition-all"
        style={{ width: Math.min(100, score / s.targetScore * 100) + '%' }} />
    </div>
    <p className="mt-2 text-xs text-amber-100">个人累计 {score} 次 · 全场 {s.totalShakes} 次</p>
    {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
  </>;
}

function Results({ snapshot: s, sender }: { snapshot: RaceSnapshot; sender: string }) {
  const winner = s.revealedWinners?.some(w => w.senderId === sender);
  return <>
    <h3 className="text-lg font-black">{s.myRank ? `最终第 ${s.myRank} 名 · ${s.myEntry?.score} 次` : '本轮未参赛'}</h3>
    {winner && <p className="my-3 rounded-xl bg-amber-300 p-3 font-black text-amber-950">🏆 恭喜您中奖！</p>}
    <ol aria-label="冲线前八" className="mt-2 space-y-1.5">
      {s.leaderboard.map(r => <li key={r.senderId} className="flex gap-2 rounded-xl bg-white/10 p-2 text-sm">
        <b>{['🥇', '🥈', '🥉'][r.rank - 1] ?? '#' + r.rank}</b>
        <span className="flex-1 truncate text-left">{r.senderName}</span><b>{r.score} 次</b>
      </li>)}
    </ol>
  </>;
}
