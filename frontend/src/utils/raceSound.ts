// Construct the graph only inside an explicit sound-toggle gesture.
let graph: { context: AudioContext; output: DynamicsCompressorNode; noise: AudioBuffer } | undefined;
let lastSurge = -Infinity;

export function unlockRaceSound() {
  try {
    const Audio = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    if (!graph || graph.context.state === 'closed') {
      const context = new Audio();
      const output = context.createDynamicsCompressor();
      output.threshold.value = -16;
      output.ratio.value = 10;
      output.attack.value = 0.003;
      output.release.value = 0.18;
      output.connect(context.destination);
      const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      graph = { context, output, noise };
    }
    if (graph.context.state !== 'running') void graph.context.resume().catch(() => {});
  } catch { muteRaceSound(); }
}

export function muteRaceSound() {
  const previous = graph;
  graph = undefined;
  lastSurge = -Infinity;
  previous?.output.disconnect();
  if (previous && previous.context.state !== 'closed') void previous.context.close().catch(() => {});
}

function hit(type: OscillatorType | 'noise', startHz: number, endHz: number,
  delay: number, duration: number, volume: number) {
  if (!graph || graph.context.state !== 'running') return;
  const { context, output, noise } = graph;
  const t = context.currentTime + delay;
  const gain = context.createGain();
  let source: AudioScheduledSourceNode;
  let frequency: AudioParam;
  if (type === 'noise') {
    const burst = context.createBufferSource();
    burst.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    burst.connect(filter).connect(gain);
    frequency = filter.frequency;
    source = burst;
  } else {
    const osc = context.createOscillator();
    osc.type = type;
    osc.connect(gain);
    frequency = osc.frequency;
    source = osc;
  }
  frequency.setValueAtTime(startHz, t);
  frequency.exponentialRampToValueAtTime(endHz, t + duration * 0.68);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  gain.connect(output);
  source.onended = () => { source.disconnect(); gain.disconnect(); };
  source.start(t);
  source.stop(t + duration);
}

function brass(root: number, delay: number, length: number) {
  [1, 1.5, 2, 2.5].forEach((ratio, i) => {
    const pitch = root * ratio;
    hit('sawtooth', pitch * 0.975, pitch, delay + i * 0.012, length, 0.085 / (1 + i));
    hit('triangle', pitch * 1.009, pitch, delay, length, 0.12 / (1 + i));
  });
}

export function playRaceCountdown(step: 3 | 2 | 1 | 0) {
  if (step) {
    hit('sine', 195, 42, 0, 0.68, 0.56);
    hit('triangle', 620 - step * 90, 240, 0.018, 0.36, 0.14);
    hit('sine', 120, 56, 0.25, 0.28, 0.23);
    return;
  }
  hit('noise', 7600, 180, 0, 0.38, 0.83);
  hit('sine', 250, 34, 0, 0.94, 0.72);
  brass(196, 0.034, 1.2);
}

export function playGallopSurge(intensity: number) {
  const now = performance.now();
  if (!graph || now - lastSurge < 180) return;
  lastSurge = now;
  const power = Math.max(0, Math.min(1, intensity));
  hit('sine', 164, 48, 0, 0.17, 0.18 + power * 0.18);
  hit('triangle', 250, 72, 0.085, 0.13, 0.14);
  hit('noise', 570, 3800, 0.035, 0.26, 0.035 + 0.16 * power);
}

export function playOvertakeBoom() {
  hit('noise', 400, 5800, 0, 0.39, 0.32);
  hit('sine', 66, 410, 0, 0.43, 0.36);
  brass(246.94, 0.12, 0.82);
}

export function playRaceFinishFanfare() {
  [0, 0.23, 0.48].forEach(delay => {
    hit('noise', 4800, 240, delay, 0.68, 0.58);
    hit('sine', 133, 36, delay, 0.72, 0.52);
  });
  brass(146.83, 0, 0.75);
  brass(220, 0.26, 0.88);
  brass(293.66, 0.51, 2.3);
  hit('triangle', 1174.66, 1174.66, 0.55, 2, 0.055);
}
