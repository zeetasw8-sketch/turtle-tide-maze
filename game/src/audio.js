// Tiny WebAudio sound effects — no audio files, everything is synthesised.
// The context is created on the first user gesture so browsers allow it.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(220 + Math.random() * 40, 0.05, 'triangle', 0.03); },
  bump() { tone(110, 0.09, 'square', 0.05, 0, 70); },
  pearl(n) { tone(660 + n * 160, 0.16, 'sine', 0.14); tone(990 + n * 160, 0.22, 'sine', 0.1, 0.07); },
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.13, i * 0.09)); },
  crab() { tone(320, 0.18, 'sawtooth', 0.09, 0, 140); },
  splash() { tone(480, 0.2, 'sine', 0.08, 0, 180); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.32, 'triangle', 0.14, i * 0.12)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, i * 0.16)); },
  click() { tone(740, 0.06, 'sine', 0.08); },
};
