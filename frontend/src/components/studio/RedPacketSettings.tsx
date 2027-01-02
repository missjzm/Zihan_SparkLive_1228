import type { RedPacketRound } from '../../types/studio';

const defaultPacketRounds: RedPacketRound[] = [
  { id: 'round-1', label: '第 1 轮 · 幸运红包雨', durationSec: 20, packetCount: 30, budgetCents: 50000, maxPerPlayer: 5 },
  { id: 'round-2', label: '第 2 轮 · 锦鲤加码雨', durationSec: 20, packetCount: 25, budgetCents: 80000, maxPerPlayer: 5 },
  { id: 'round-3', label: '第 3 轮 · 压轴黄金雨', durationSec: 20, packetCount: 20, budgetCents: 120000, maxPerPlayer: 5 },
];

const fields = [
  ['durationSec', '时长（秒）'], ['packetCount', '红包数量'],
  ['budgetCents', '奖池（元）'], ['maxPerPlayer', '每人限抢'],
] as const;

export function RedPacketSettings({ value, onChange }: {
  value?: RedPacketRound[];
  onChange: (next: RedPacketRound[]) => void;
}) {
  const rounds = value?.length ? value : defaultPacketRounds;
  const update = (id: string, patch: Partial<RedPacketRound>) =>
    onChange(rounds.map(r => r.id === id ? { ...r, ...patch } : r));
  const append = () => onChange([...rounds, {
    ...defaultPacketRounds[0], id: 'round-' + Date.now().toString(36), label: '加码红包雨',
  }]);
  return <section className="space-y-3 rounded-xl bg-white p-4 text-sm text-slate-900">
    <h3 className="font-bold">🧧 红包雨 · 共 {rounds.length} 轮</h3>
    <p>每轮倒计时 3 秒，每包至少 1 元。金额用于现场互动记分，不会自动转账。已开过的环节需重置全部轮次后应用新配置。</p>
    {rounds.map((r, i) => <fieldset key={r.id} className="space-y-2 rounded-xl border border-slate-200/70 p-3">
      <legend className="font-bold">第 {i + 1} 轮</legend>
      <div className="flex gap-3">
        <input aria-label="轮次名称" className="min-w-0 flex-1 rounded border p-1" value={r.label}
          onChange={e => update(r.id, { label: e.target.value })} />
        <button disabled={rounds.length === 1} className="text-red-700 disabled:opacity-40"
          onClick={() => onChange(rounds.filter(item => item.id !== r.id))}>移除</button>
      </div>
      <div className="grid grid-cols-2 gap-2">{fields.map(([key, label]) => {
        const scale = key === 'budgetCents' ? 100 : 1;
        return <label key={key}>{label}
          <input type="number" min={1} step={1 / scale} value={r[key] / scale || ''}
            className="mt-1 w-full rounded border p-1" onChange={e =>
              update(r.id, { [key]: Math.round(Number(e.target.value) * scale) })} />
        </label>;
      })}</div>
      {(!r.label.trim() || fields.some(([key]) => r[key] < 1) || r.budgetCents < r.packetCount * 100) &&
        <p className="text-red-700">请填写轮次名称与正数，奖池金额至少为 {r.packetCount} 元。</p>}
    </fieldset>)}
    <button className="rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] px-4 py-2 text-white" onClick={append}>添加一轮</button>
  </section>;
}
