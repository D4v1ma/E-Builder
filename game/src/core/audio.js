// Tiny synthesized sound kit (WebAudio) — no audio files to ship.
let ctx = null;
let enabled = true;
let buzzNode = null;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSound(on) { enabled = on; if (!on) buzz(false); }
export function soundOn() { return enabled; }

export function tone(freq, dur, type = 'sine', vol = 0.15, slide = 0, delay = 0) {
  if (!enabled) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.1, hp = 2000, delay = 0) {
  if (!enabled) return;
  const a = ac(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(); s.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = a.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(a.destination);
  s.start(a.currentTime + delay);
}

export const sfx = {
  ui: () => tone(880, 0.06, 'triangle', 0.06),
  select: () => tone(620, 0.08, 'triangle', 0.08, 200),
  click: () => { noise(0.04, 0.25, 3000); tone(1800, 0.03, 'square', 0.03); },
  snap: () => { noise(0.05, 0.35, 1200); tone(220, 0.08, 'triangle', 0.12, -80); },
  screw: () => { for (let i = 0; i < 5; i++) noise(0.03, 0.12, 4000, i * 0.06); tone(300, 0.05, 'square', 0.04, 0, 0.32); },
  error: () => { tone(200, 0.15, 'sawtooth', 0.08); tone(150, 0.2, 'sawtooth', 0.08, 0, 0.12); },
  success: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, 0, i * 0.09)); },
  post: () => tone(1000, 0.18, 'square', 0.06),
  boot: () => { tone(110, 1.2, 'sine', 0.1, 40); noise(1.0, 0.03, 400); },
  pop: () => { noise(0.25, 0.5, 300); tone(90, 0.3, 'sawtooth', 0.15, -50); },
  coin: () => { tone(988, 0.08, 'square', 0.06); tone(1319, 0.25, 'square', 0.06, 0, 0.08); },
};

/** Continuous piezo buzzer tone used by the electronics bench. */
export function buzz(on, freq = 2300) {
  const a = enabled ? ac() : null;
  if (on && a) {
    if (!buzzNode) {
      const o = a.createOscillator(); o.type = 'square'; o.frequency.value = freq;
      const g = a.createGain(); g.gain.value = 0.03;
      o.connect(g).connect(a.destination); o.start();
      buzzNode = { o, g };
    }
  } else if (buzzNode) {
    buzzNode.o.stop(); buzzNode = null;
  }
}
