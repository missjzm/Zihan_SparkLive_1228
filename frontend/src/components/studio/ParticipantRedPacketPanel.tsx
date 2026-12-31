import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { PacketCountdown, PacketSeal, RedPacketClock, yuan } from '../../games/redPacketPlugin';
import { usePacketClock } from '../../games/liveClocks';
import { errorText, grabRedPacket, type Joined, type RedPacketSnapshot } from '../../services/apiClient';
import { useRedPacket } from '../../services/useRedPacket';
import { mutePacketSound, packetCoin, unlockPacketSound } from '../../utils/redPacketSound';

type Props = { projectId: string; uid: string; identity: Joined };
type FieldProps = Props & {
  snapshot: RedPacketSnapshot; sound: boolean; accept: (data: RedPacketSnapshot) => void; reload: () => void;
};
type Hit = { key: string; text: string; x: number; y: number };

export function ParticipantRedPacketPanel(props: Props) {
  const feed = useRedPacket(props.projectId, props.uid, props.identity.participantId);
  const [sound, setSound] = useState(false);
  useEffect(() => () => mutePacketSound(), []);
  const s = feed.snapshot;
  if (!props.identity.participantId) return <p>请重新签到后参与红包雨</p>;
  if (!s) return <button onClick={feed.reload}>{feed.error ? feed.error + ' · 重试' : '正在同步红包雨…'}</button>;
  return <section className="rp-phone">
    <header>
      <b>第 {s.currentRoundIndex + 1}/{s.rounds.length} 轮</b>
      <RedPacketClock snapshot={s} />
      <button aria-pressed={sound} onClick={() => {
        if (sound) mutePacketSound();
        else unlockPacketSound();
        setSound(!sound);
      }}>{sound ? '🔊 音效开' : '🔇 音效关'}</button>
    </header>
    <div className="rp-totals">
      <span>本轮已抢 {s.myRoundCount ?? 0} 包<strong>{yuan(s.myRoundCents)}</strong></span>
      <span>全场累计 {s.myTotalCount ?? 0} 包<strong>{yuan(s.myTotalCents)}</strong></span>
    </div>
    {feed.error && <button onClick={feed.reload}>{feed.error} · 重试</button>}
    <PlayField key={s.currentRound.id + ':' + s.goAt} {...props} snapshot={s}
      accept={feed.accept} reload={feed.reload} sound={sound} />
  </section>;
}

function PlayField({ projectId, identity, snapshot: s, accept, reload, sound }: FieldProps) {
  const { running, step } = usePacketClock(s);
  const [hint, setHint] = useState('');
  const [hit, setHit] = useState<Hit>();
  const busy = useRef(false);
  const last = useRef(-Infinity);
  const maxed = (s.myRoundCount ?? 0) >= s.currentRound.maxPerPlayer;
  const n = s.currentRoundIndex + 1;
  const grab = async (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (busy.current || performance.now() - last.current < 300) return setHint('点得太快啦，稍等一下');
    const button = event.currentTarget;
    const box = button.parentElement!.getBoundingClientRect();
    const pos = button.getBoundingClientRect();
    const x = Math.min(box.width - 66, Math.max(66, pos.left + pos.width / 2 - box.left));
    const y = Math.min(box.height - 36, Math.max(82, pos.top - box.top));
    busy.current = true;
    last.current = performance.now();
    setHint('正在拆红包…');
    try {
      const reward = await grabRedPacket(projectId, s, identity);
      accept(reward);
      setHit({ key: reward.id, x, y, text: '+' + yuan(reward.amountCents) });
      setHint(reward.isLucky ? '🔥 手气爆棚！' : '抢到了！');
      if (sound) packetCoin(reward.isLucky);
      navigator.vibrate?.(reward.isLucky ? [45, 45, 70] : 35);
    } catch (err) {
      setHint(errorText(err));
      reload();
    } finally { busy.current = false; }
  };
  const ended = s.phase === 'round_ended' || s.phase === 'finished';
  return <>
    <div className="rp-field" onClick={() => running && !maxed && setHint('差一点！点中飘落的红包试试')}>
      {running && !maxed && Array.from({ length: 8 }, (_, i) =>
        <button key={i} aria-label="抢红包" onClick={grab} style={{
          left: 3 + i % 4 * 24 + '%', animationDuration: 3.2 + (i % 4) * 0.28 + 's',
          animationDelay: -(i < 4 ? .62 * i : (i - 4) * .76 + 1.6) + 's',
          '--tilt': (i % 2 ? 12 : -12) + 'deg',
        } as CSSProperties}><PacketSeal /></button>)}
      {step !== null && <PacketCountdown step={step} />}
      {s.phase === 'idle' && <div className="rp-score">
        <PacketSeal /><strong>第 {n} 轮红包雨即将来袭！</strong>
        <p>{s.currentRound.packetCount} 个红包 · 每人限抢 {s.currentRound.maxPerPlayer} 次</p>
      </div>}
      {running && maxed && <div className="rp-score"><strong>本轮已抢满！</strong>等其他人拼手气吧</div>}
      {ended && <div className="rp-score">
        <strong>{s.remainingPackets === 0 ? '本轮已抢完' : '本轮已结束'}</strong>
        <p>第 {n} 轮战绩 · {s.myRoundCount ?? 0} 个红包</p><b>{yuan(s.myRoundCents)}</b>
        <p>{s.phase === 'finished' ? '红包雨圆满收官' : `等待主持人开启第 ${n + 1} 轮`}</p>
      </div>}
      {hit && <div key={hit.key} className="rp-hit" style={{ left: hit.x, top: hit.y }}>{hit.text}</div>}
    </div>
    <footer role="status">{hint || (running ? '点击飘落的红包 · 剩余 ' + s.remainingPackets + ' 个' : s.currentRound.label)}</footer>
  </>;
}
