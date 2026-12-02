// Tiny synth sound effects with WebAudio: no audio files to load.
let ctx = null;
let enabled = true;

function audio() {
  if (!enabled) return null;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone({ freq, to = freq, dur = 0.12, type = 'sine', gain = 0.07, delay = 0 }) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sound = {
  setEnabled(on) {
    enabled = on;
  },
  start() {
    tone({ freq: 440, to: 660, dur: 0.1, type: 'triangle' });
    tone({ freq: 660, to: 880, dur: 0.12, type: 'triangle', delay: 0.08 });
  },
  eat(score) {
    // Pitch climbs as your score grows, capped so it never gets shrill.
    const f = 520 * 2 ** (Math.min(score, 24) / 24);
    tone({ freq: f, to: f * 1.5, dur: 0.09, type: 'triangle', gain: 0.08 });
  },
  echo() {
    tone({ freq: 300, to: 600, dur: 0.35, type: 'sine', gain: 0.05 });
    tone({ freq: 450, to: 900, dur: 0.35, type: 'sine', gain: 0.03, delay: 0.06 });
  },
  shift() {
    tone({ freq: 180, to: 420, dur: 0.3, type: 'sine', gain: 0.05 });
  },
  die() {
    tone({ freq: 320, to: 70, dur: 0.45, type: 'sawtooth', gain: 0.05 });
  },
};
