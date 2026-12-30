import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RaceEntry } from '../types/studio';
import type { RaceSnapshot } from '../services/apiClient';
import { playGallopSurge, playOvertakeBoom, playRaceCountdown, playRaceFinishFanfare } from '../utils/raceSound';
import { formatGuessClock, useRaceClock } from './liveClocks';

const silks = ['#ffbd36', '#1cfff0', '#ff4a84', '#af85ff', '#71ed4a',
  '#ff6729', '#3ebdff', '#ff63f4', '#e6ff41', '#9cabff'];

export function WarHorse({ skin, tier }: { skin: number; tier: number }) {
  return (
    <span className="race-horse" style={{ color: silks[skin], '--stride': (480 - tier * 76) + 'ms' } as CSSProperties}>
      <i className="race-jet" />
      <svg viewBox="0 0 150 85" fill="currentColor" aria-hidden="true">
        <g className="race-rear" opacity=".62"><path d="M53 46 39 65 16 67 10 74 20 73 23 70 44 71 67 49Z" /></g>
        <g className="race-front" opacity=".68"><path d="M90 40 113 53 106 73 113 79 114 71 122 50 99 34Z" /></g>
        <path d="M47 35C35 19 21 40 1 25Q10 38 24 37L7 43Q22 49 36 39L21 51Q33 50 48 39Z" />
        <g className="race-back"><path d="M51 39Q40 55 26 54L7 67 2 75 12 72 13 68 29 61 47 61 66 45Z" /></g>
        <g className="race-fore"><path d="M84 41Q88 58 108 59L121 54 136 65 144 66 140 59 121 47 107 49 99 35Z" /></g>
        <path d="M43 51C34 39 47 22 63 27Q80 34 91 23L110 11 98 12 111 6 126 10 132 4 131 14 146 29 142 36 134 35 122 27 114 29Q103 54 91 54L73 49Q64 46 56 54Z" />
        <path d="M122 12 99 24 80 21 94 17 78 15 104 10Z" />
        <path fill="#fff" d="m44 40 7-9 12-2 8 4-15-1ZM80 36l14-8 18-13-14 16ZM130 19l6 3-5 1Z" />
        <path fill="#280e37" opacity=".66" d="m78 44 14 1 14-14-6 15-9 6ZM51 48l15-9-9 11ZM118 23l8 1 8 8-10-5Z" />
      </svg>
    </span>
  );
}

function Lane({ rider, lane, running }: { rider?: RaceEntry; lane: number; running: boolean }) {
  const lead = lane === 0 && rider;
  return (
    <div className={`race-lane ${lead ? 'race-leader' : ''}`} style={{ transform: `translate3d(0,${lane * 100}%,0)` }}>
      <div className="race-rider">
        <b>{String(lane + 1).padStart(2, '0')}</b>
        {rider && <span className={rider.avatarColor}>{rider.avatarText}</span>}
        <strong className="truncate">{rider?.senderName ?? '等待入场'}</strong>
      </div>
      <div className="race-road">
        <div className="race-run" style={{ transform: `translate3d(${rider?.progressPct ?? 0}%,0,0)`,
          opacity: rider ? 1 : 0.38 }}>
          <WarHorse skin={rider?.horseIdx ?? lane} tier={running ? rider?.speedTier ?? 0 : 0} />
          {lead && <i className="race-crown">♛</i>}
        </div>
      </div>
      <b className="race-score">{rider?.score ?? '—'}</b>
    </div>
  );
}

function Track({ entries, running }: { entries: RaceEntry[]; running: boolean }) {
  return (
    <div className={`race-track ${running ? 'race-running' : ''}`}>
      <div className="race-markers">
        {[25, 50, 75].map(n => <i key={n} style={{ left: n + '%' }}><b>{n}%</b></i>)}
        <div className="race-gate"><b>🏁</b></div>
      </div>
      {Array.from({ length: 8 }, (_, lane) => (
        <Lane key={entries[lane] ? 'r-' + entries[lane].senderId : lane} rider={entries[lane]} lane={lane} running={running} />
      ))}
    </div>
  );
}

function Podium({ winners }: { winners: RaceEntry[] }) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil((winners.length - 3) / 4);
  useEffect(() => {
    if (pages <= 1) return;
    const timer = window.setInterval(() => setPage(p => (p + 1) % pages), 3600);
    return () => window.clearInterval(timer);
  }, [pages]);
  return (
    <div className="race-podium">
      <div className="race-confetti" aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => <i key={i} style={{
          '--angle': i * 10 + 'deg', '--ray': (34 + i % 6 * 8) + 'cqh',
          color: silks[i % 10], animationDelay: (i % 5) * 0.055 + 's',
        } as CSSProperties}>{i % 3 ? '▰' : '✦'}</i>)}
      </div>
      <h2>✦ 冲线荣耀榜 ✦</h2>
      {!winners.length && <p className="m-auto">本轮暂无符合条件的获奖选手</p>}
      <div className="race-steps">
        {winners.slice(0, 3).map((winner, i) => (
          <div key={winner.senderId} style={{ order: [1, 0, 2][i], height: [100, 85, 72][i] + '%',
            animationDelay: [0.24, 0.12, 0][i] + 's' }}>
            <span className={winner.avatarColor}>{winner.avatarText}</span>
            <strong className="block truncate">{winner.senderName}</strong>
            <b>{['🥇', '🥈', '🥉'][i]} {winner.score} 次</b>
          </div>
        ))}
      </div>
      <div className="race-others">
        {winners.slice(3 + page * 4, 7 + page * 4).map((w, i) => (
          <span key={w.senderId} className="truncate">#{4 + page * 4 + i} {w.senderName} · {w.score} 次</span>
        ))}
      </div>
    </div>
  );
}

interface StageProps {
  snapshot: RaceSnapshot;
  overtake?: { name: string; sequence: number };
  soundEnabled?: boolean;
}

function useEffects({ snapshot, overtake, soundEnabled }: StageProps, step: ReturnType<typeof useRaceClock>['step']) {
  const { phase, totalShakes, leaderboard } = snapshot;
  const last = useRef({ phase, step, totalShakes, overtake });
  useEffect(() => {
    const prev = last.current;
    last.current = { phase, step, totalShakes, overtake };
    if (!soundEnabled) return;
    if (phase === 'finished' && phase !== prev.phase) playRaceFinishFanfare();
    if (phase !== 'racing') return;
    if (step !== null && step !== prev.step) playRaceCountdown(step);
    if (overtake && overtake !== prev.overtake) playOvertakeBoom();
    else if (totalShakes > prev.totalShakes) playGallopSurge((leaderboard[0]?.speedTier ?? 0) / 3);
  }, [phase, step, totalShakes, leaderboard, overtake, soundEnabled]);
}

export function HorseRaceStageView(props: StageProps) {
  const { snapshot: s, overtake } = props;
  const { running, step, seconds } = useRaceClock(s);
  useEffects(props, step);
  return (
    <section className={`race-arena ${running && seconds <= 5 ? 'race-sprint' : ''}`}>
      {s.phase === 'finished' ? <Podium winners={s.revealedWinners ?? []} /> : <>
        <div className="race-head">
          <strong className="truncate">{s.stageName}</strong>
          <b>{s.totalRacers} 人 · {s.totalShakes} 次</b>
          <em>{running && seconds <= 5 ? '极速冲刺 ' : ''}{formatGuessClock(seconds)}</em>
        </div>
        <Track entries={s.leaderboard} running={running} />
        {s.phase === 'idle' && <div className="race-notice">扫码加入 · 摇动手机或连点加速</div>}
        {step !== null && <div key={step} className="race-count"><i /><i /><b>{step || 'GO!'}</b></div>}
        {running && overtake && <div key={overtake.sequence} className="race-flash">
          <strong>⚡ 强势反超！<span className="truncate">{overtake.name}</span> 冲上第一！</strong>
        </div>}
      </>}
    </section>
  );
}

export function RacePreview({ name, seconds, count }: { name: string; seconds: number; count: number }) {
  return (
    <section className="race-arena">
      <div className="race-head"><strong className="truncate">{name}</strong><b>{count} 个名额</b><em>{formatGuessClock(seconds)}</em></div>
      <Track entries={[]} running={false} />
      <div className="race-notice">🏇 摇一摇竞速 · 实时前八</div>
    </section>
  );
}

export function RaceClock({ snapshot }: { snapshot: RaceSnapshot }) {
  const { seconds } = useRaceClock(snapshot);
  return <span className="font-mono text-base font-bold text-amber-200">{formatGuessClock(seconds)}</span>;
}

export function HorseRaceConsoleBar({ snapshot: s, busy, onStart, onFinish, onReset, onNext, canAdvance, ended }: {
  snapshot: RaceSnapshot; busy: boolean; canAdvance: boolean; ended: boolean;
  onStart: () => void; onFinish: () => void; onReset: () => void; onNext: () => void;
}) {
  const { step, seconds } = useRaceClock(s);
  const racing = s.phase === 'racing';
  const button = 'rounded-lg px-3 py-2 font-bold transition hover:brightness-110 disabled:opacity-45 ';
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-200 bg-white p-3 text-[13px] shadow-sm">
      <b className="rounded-lg bg-slate-950 px-3 py-2 font-mono text-amber-300">{step || formatGuessClock(seconds)}</b>
      <span>{s.totalRacers} 人 · {s.totalShakes} 次</span>
      <strong className="mr-auto max-w-36 truncate text-violet-900">领跑 · {s.leaderName || '暂无'}</strong>
      {racing ? <button disabled={busy} onClick={onFinish} className={button + 'bg-rose-600 text-white'}>提前冲线结算</button>
        : <button disabled={busy || ended} onClick={onStart} className={button + 'bg-amber-400 text-amber-950'}>开始起跑（3-2-1）</button>}
      <button disabled={busy} onClick={onReset} className={button + 'bg-violet-100 text-violet-900'}>重置赛道</button>
      <button disabled={busy || racing || !canAdvance} onClick={onNext} className={button + 'bg-violet-800 text-white'}>下一环节</button>
    </div>
  );
}
