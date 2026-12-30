// Only a deliberate tap may create/resume the audio graph. Live events never unlock it.
let context: AudioContext | undefined;
let output: DynamicsCompressorNode | undefined;
let lastBeat = -Infinity;

export function unlockGuessSound() {
  try {
    const Audio = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    if (!context || context.state === 'closed') {
      context = new Audio();
      output = context.createDynamicsCompressor();
      output.threshold.value = -14;
      output.ratio.value = 8;
      output.connect(context.destination);
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    // Unsupported devices and restricted webviews stay silent.
  }
}

export function muteGuessSound() {
  output?.disconnect();
  output = undefined;
  const previous = context;
  context = undefined;
  if (previous && previous.state !== 'closed') void previous.close().catch(() => {});
}

function voice(
  hz: number, endHz: number, delay: number, duration: number, level: number,
  type: OscillatorType = 'sine',
) {
  if (!context || !output || context.state !== 'running') return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const envelope = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, start);
  osc.frequency.exponentialRampToValueAtTime(endHz, start + duration * 0.65);
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(level, start + 0.008);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(envelope).connect(output);
  osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
  osc.start(start);
  osc.stop(start + duration);
}

function heartbeat(base: number, level: number) {
  voice(base * 2.3, base, 0, 0.31, level);
  voice(base * 3.3, base * 1.6, 0.015, 0.15, level * 0.33, 'triangle');
  voice(base * 2, base * 0.85, 0.19, 0.34, level * 0.76);
}

export function playHeartbeatSubmit() {
  heartbeat(88, 0.48);
  voice(880, 1046, 0.23, 0.19, 0.1);
  voice(1568, 1568, 0.32, 0.47, 0.08);
  voice(3136, 3136, 0.33, 0.2, 0.023);
}

export function playStageHeartbeat(proximity = 0.5) {
  const stamp = performance.now();
  if (stamp - lastBeat < 160) return;
  lastBeat = stamp;
  heartbeat(48, 0.68);
  const sonar = 430 + 110 * proximity;
  voice(sonar, sonar * 0.96, 0.055, 0.42, 0.066);
  voice(sonar, sonar * 0.96, 0.32, 0.33, 0.025);
}

export function playCountdownTick(urgent: boolean) {
  heartbeat(urgent ? 79 : 59, urgent ? 0.53 : 0.34);
  const hz = urgent ? 1240 : 880;
  voice(hz, hz * 0.83, 0, 0.12, 0.13, 'triangle');
}

export function playCloseLock() {
  voice(195, 35, 0, 0.82, 0.68);
  voice(800, 108, 0, 0.09, 0.18, 'triangle');
  voice(325, 58, 0.12, 0.36, 0.27, 'triangle');
}

export function playRevealFanfare() {
  [293.66, 440, 554.37, 659.25, 880, 1174.66].forEach((hz, i) => {
    voice(hz, hz, i * 0.14, 0.57, 0.14, 'triangle');
  });
  [146.83, 293.66, 369.99, 440, 587.33, 880, 1174.66].forEach((hz, i) => {
    voice(hz, hz, 1.08, 1.75, 0.19 / (1 + i * 0.3), 'triangle');
    voice(hz * 1.004, hz, 1.09, 1.42, 0.052);
  });
}
