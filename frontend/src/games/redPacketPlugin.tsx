import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Crown, Timer } from 'lucide-react';
import type { RedPacketSnapshot as Snapshot } from '../services/apiClient';
import type { useConsoleRedPacket } from '../services/useRedPacket';
import { packetBeat, packetCoin, packetFinale } from '../utils/redPacketSound';
import { formatGuessClock, usePacketClock } from './liveClocks';
import './redPacket.css';

export const yuan = (cents = 0) => '¥' + (cents / 100).toFixed(2);
type Props = { snapshot: Snapshot };

export function RedPacketClock({ snapshot }: Props) {
  const { seconds } = usePacketClock(snapshot);
  return <span className="rp-clock"><Timer size="1em" />{formatGuessClock(seconds)}</span>;
}

export function PacketSeal() {
  return <span aria-hidden className="rp-envelope"><b>福</b></span>;
}

const Rain = memo(function Rain({ phase }: Pick<Snapshot, 'phase'>) {
  const final = phase === 'finished';
  const count = final ? 90 : phase === 'raining' ? 68 : 26;
  return <div className="rp-rain" aria-hidden>
    {Array.from({ length: count }, (_, i) => {
      const envelope = !final && i % 3 === 0;
      const style = {
        left: (i * 61.803) % 100 + '%', '--tilt': (i * 43 % 70 - 35) + 'deg',
        animationDuration: (envelope ? 3.1 : 2.3) + i * 0.79 % 2.7 + 's',
        animationDelay: -(i * 1.13 % 5) + 's', fontSize: (3.5 + i * 0.83 % 5) + 'cqh',
      } as CSSProperties;
      return <i key={i} style={style} className={final ? 'rp-paper' : envelope ? '' : 'rp-coin'}>
        {envelope && <PacketSeal />}
      </i>;
    })}
  </div>;
});

function useStageSound(s: Snapshot, step: number | null, enabled: boolean) {
  const prev = useRef(s);
  useEffect(() => {
    if (enabled && step !== null) packetBeat(step);
  }, [enabled, step, s.goAt]);
  useEffect(() => {
    const old = prev.current;
    prev.current = s;
    if (!enabled || old.goAt !== s.goAt || old.phase !== 'raining') return;
    if (s.totalGrabbedCount > old.totalGrabbedCount) packetCoin(!!s.recentGrabs[0]?.isLucky);
    if (s.phase === 'round_ended' || s.phase === 'finished') packetFinale();
  }, [s, enabled]);
}

function Board({ snapshot: s }: Props) {
  const final = s.phase === 'finished';
  const rows = final ? s.overallLeaderboard : s.roundLeaderboard;
  return <aside className="rp-board">
    <h3><Crown size="1.3em" />{final ? '全场' : '本轮'}手气 TOP 5</h3>
    {!rows.length && <p>{s.phase === 'raining' ? '等你来上榜' : '本轮暂无获奖者'}</p>}
    {rows.map(w => <div key={w.senderId}>
      <b>{w.rank}</b><span>{w.senderName}</span><strong>{yuan(w.amountCents)}</strong>
    </div>)}
  </aside>;
}

function Results({ snapshot: s }: Props) {
  const n = s.currentRoundIndex + 1;
  const final = s.phase === 'finished';
  const best = s.roundLeaderboard[0];
  return <div className="rp-center rp-results">
    <Crown size="10cqh" fill="#ffad38" />
    <h2>{final ? '全场红包雨总手气榜' : '本轮手气最佳'}</h2>
    {final ? <div className="rp-podium">
      {s.overallLeaderboard.slice(0, 3).map(w => <div key={w.senderId}>
        <span>{w.senderName}</span><strong>{yuan(w.amountCents)}</strong><b>{w.rank}</b>
      </div>)}
    </div> : best && <div className="rp-champion">{best.senderName} · {yuan(best.amountCents)}</div>}
    <p>{final ? '红包雨圆满收官 · 感谢参与' : `第 ${n} 轮圆满结束 · 等待主持人开启第 ${n + 1} 轮`}</p>
  </div>;
}

function Feed({ snapshot: s }: Props) {
  return <div className="rp-center">
    <h2>{s.remainingPackets ? '红包雨来啦！' : '本轮已抢完'}</h2>
    <p>点击手机上的红包，拼手气！</p>
    <div className="rp-feed">
      {s.recentGrabs.slice(0, 4).map(g => <div key={g.id} className={g.isLucky ? 'rp-lucky' : ''}>
        {g.isLucky && '🔥 '}<span>{g.senderName}</span> 抢到 <strong>{yuan(g.amountCents)}</strong>
        {g.isLucky && ' 手气爆棚！'}
      </div>)}
    </div>
  </div>;
}

export function PacketCountdown({ step }: { step: number }) {
  return <div className="rp-countdown" key={step}><strong>{step || '开抢！'}</strong></div>;
}

export function RedPacketStageView({ snapshot: s, soundEnabled = false, joinCode }: Props & {
  soundEnabled?: boolean; joinCode: ReactNode;
}) {
  const { step } = usePacketClock(s);
  useStageSound(s, step, soundEnabled);
  const n = s.currentRoundIndex + 1;
  const idle = s.phase === 'idle';
  const label = s.currentRound.label.replace(/^第\s*\d+\s*轮\s*·\s*/, '');
  return <section className="rp-stage">
    <div className="rp-rays" />
    <Rain phase={s.phase} />
    <header>
      <div className="rp-title">
        <strong>第 {n} 轮 / 共 {s.rounds.length} 轮 · {label}</strong>
        <div>{s.rounds.map((r, i) => <i key={r.id} data-lit={i === n - 1 || s.completedRoundIds.includes(r.id)} />)}</div>
      </div>
      <div>剩余红包 <b>{s.remainingPackets}</b> 个</div>
      <div>剩余奖池 <b>{yuan(s.remainingCents)}</b></div>
      <RedPacketClock snapshot={s} />
    </header>
    {idle ? <div className="rp-center rp-idle">
      <PacketSeal />
      <h2>{label}</h2>
      <p>扫码加入 · 每人限抢 {s.currentRound.maxPerPlayer} 次</p>
    </div> : s.phase === 'raining' ? <Feed snapshot={s} /> : <Results snapshot={s} />}
    {!idle && <Board snapshot={s} />}
    <div className="rp-qr">{joinCode}<span>扫码抢红包</span></div>
    {step !== null && <PacketCountdown step={step} />}
  </section>;
}

type ConsoleProps = Props & {
  control: ReturnType<typeof useConsoleRedPacket>;
  ended: boolean; hasNext: boolean; onNext: () => void; onReset: () => void;
};

export function RedPacketConsoleBar({ snapshot: s, control, ended, hasNext, onNext, onReset }: ConsoleProps) {
  const n = s.currentRoundIndex + 1;
  const raining = s.phase === 'raining';
  const busy = control.busy;
  return <div className="rp-console">
    <nav>{s.rounds.map((r, index) => <button key={r.id} disabled={busy || raining}
      aria-pressed={index === n - 1} onClick={() => control.selectRound(index)}>
      {s.completedRoundIds.includes(r.id) && <b>✓</b>} 第 {index + 1} 轮
    </button>)}</nav>
    <div>
      {s.phase === 'idle' && <button className="rp-main" disabled={busy || ended} onClick={control.start}>
        开启第 {n} 轮红包雨
      </button>}
      {raining && <button className="rp-main" disabled={busy} onClick={control.stop}>提前结束本轮</button>}
      {s.phase === 'round_ended' && <button className="rp-main" disabled={busy || ended}
        onClick={() => control.nextRound()}>进入第 {n + 1} 轮</button>}
      {s.phase === 'finished' && <button className="rp-main" disabled={busy || !hasNext} onClick={onNext}>
        {hasNext ? '进入下一环节' : '已是最后环节'}
      </button>}
      {!raining && !ended && s.phase !== 'idle' && <button disabled={busy} onClick={control.start}>重玩本轮</button>}
      <button disabled={busy} onClick={onReset}>重置全部</button>
    </div>
  </div>;
}
