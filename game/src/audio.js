// Synthesized WebAudio: engine hum tied to throttle, wind, chimes, fanfare, thud.
// Starts only on a user gesture; M mutes. No audio files, no network.
let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
    const sub = ctx.createOscillator(); sub.type = 'triangle'; sub.frequency.value = 31;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engine.connect(lp); sub.connect(lp); lp.connect(engineGain); engineGain.connect(ctx.destination);
    engine.start(); sub.start(); engine._sub = sub;
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(bp); bp.connect(windGain); windGain.connect(ctx.destination); noise.start();
  } catch (e) { ctx = null; }
}
export function setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; if (windGain) windGain.gain.value = 0; }
export const isMuted = () => muted;

export function updateAudio(throttle, speed, flying) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(48 + throttle * 74, t, 0.08);
  engine._sub.frequency.setTargetAtTime(24 + throttle * 37, t, 0.08);
  engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0.008, t, 0.1);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speed / 900) : 0, t, 0.15);
}
function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slide = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  chime: combo => { tone(880 + combo * 90, 0.35, 'sine', 0.18); tone(1320 + combo * 90, 0.4, 'sine', 0.1, 0.06); },
  letter: () => { tone(1175, 0.22, 'triangle', 0.16); tone(1568, 0.3, 'triangle', 0.12, 0.07); },
  drop: () => tone(520, 0.4, 'sine', 0.12, 0, -260),
  splash: () => tone(300, 0.3, 'triangle', 0.12, 0, -140),
  thud: () => { tone(74, 0.5, 'sine', 0.34, 0, -34); tone(140, 0.25, 'triangle', 0.16); },
  scrape: () => tone(190, 0.35, 'sawtooth', 0.08, 0, -90),
  stall: () => tone(660, 0.16, 'square', 0.05),
  fanfare: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.17, i * 0.13)),
  click: () => tone(740, 0.07, 'triangle', 0.1),
};
