// Created only by the operator's or participant's explicit sound toggle.
let graph: { ctx: AudioContext; master: DynamicsCompressorNode } | undefined;
let lastCoin = -Infinity;

export function unlockPacketSound() {
  try {
    const Audio = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    if (!graph) {
      const ctx = new Audio();
      const master = ctx.createDynamicsCompressor();
      master.connect(ctx.destination);
      graph = { ctx, master };
    }
    void graph.ctx.resume().catch(mutePacketSound);
  } catch { mutePacketSound(); }
}

export function mutePacketSound() {
  graph?.master.disconnect();
  void graph?.ctx.close().catch(() => {});
  graph = undefined;
  lastCoin = -Infinity;
}

function strike(hz: number, end: number, duration: number, volume: number, delay = 0) {
  if (!graph || graph.ctx.state !== 'running') return;
  const { ctx, master } = graph;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(hz, start);
  osc.frequency.exponentialRampToValueAtTime(end, start + duration * 0.55);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(master);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  osc.start(start);
  osc.stop(start + duration);
}

export function packetBeat(step: number) {
  strike(186, 42, 0.58, 0.42);
  if (step) return strike(450, 140, 0.17, 0.16);
  [174, 255, 409, 523, 659, 784, 1047].forEach((hz, i) =>
    strike(hz * 1.035, hz, 2 - i * 0.13, 0.14, i * 0.028));
}

export function packetCoin(lucky: boolean) {
  if (!graph || graph.ctx.currentTime - lastCoin < (lucky ? 0.1 : 0.2)) return;
  lastCoin = graph.ctx.currentTime;
  strike(1319, 1319, 0.3, 0.085);
  strike(1760, 1760, 0.44, 0.09, 0.055);
  if (lucky) {
    strike(300, 1500, 0.38, 0.08);
    for (let i = 0; i < 12; i++) strike(2200 + Math.random() * 1400, 920, 0.2, 0.04, 0.19 + i * 0.022);
  }
}

export function packetFinale() {
  [262, 330, 392, 523, 784].forEach((hz, i) => {
    strike(hz * 0.94, hz, 1.8, 0.15, i * 0.04);
    strike(hz, hz * 2, 1, 0.08, 0.28);
  });
}
