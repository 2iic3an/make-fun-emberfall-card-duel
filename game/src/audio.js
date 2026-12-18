// Tiny WebAudio synth: every sound is generated, nothing is loaded.
// The context is created lazily on the first user gesture so browsers
// never block autoplay, and a mute flag silences the whole bank.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

// One enveloped oscillator note. `slide` bends the pitch across the note,
// which is what makes a hit feel like a hit instead of a beep.
function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Filtered noise burst for impacts and fire.
function noise(dur, { gain = 0.12, freq = 900, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw()    { tone(520, 0.09, { type: 'triangle', gain: 0.07, slide: 240 }); },
  play()    { noise(0.12, { gain: 0.08, freq: 2400 }); tone(340, 0.1, { type: 'triangle', gain: 0.09 }); },
  hit()     { noise(0.18, { gain: 0.2, freq: 700 }); tone(150, 0.22, { type: 'square', gain: 0.1, slide: -80 }); },
  blocked() { tone(880, 0.14, { type: 'triangle', gain: 0.12 }); tone(1320, 0.18, { type: 'triangle', gain: 0.07, delay: 0.03 }); },
  guard()   { tone(392, 0.16, { type: 'sine', gain: 0.12 }); tone(587, 0.2, { type: 'sine', gain: 0.1, delay: 0.07 }); },
  fire()    { noise(0.42, { gain: 0.13, freq: 1600 }); tone(220, 0.35, { type: 'sawtooth', gain: 0.045, slide: 160 }); },
  venom()   { tone(300, 0.3, { type: 'sine', gain: 0.1, slide: -140 }); },
  heal()    { [523, 659, 784].forEach((f, i) => tone(f, 0.24, { type: 'sine', gain: 0.1, delay: i * 0.09 })); },
  power()   { [262, 392, 523].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.12, delay: i * 0.07 })); },
  hurt()    { tone(196, 0.25, { type: 'square', gain: 0.1, slide: -70 }); noise(0.14, { gain: 0.12, freq: 600 }); },
  turn()    { tone(440, 0.12, { type: 'triangle', gain: 0.08 }); tone(660, 0.14, { type: 'triangle', gain: 0.08, delay: 0.09 }); },
  win()     { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, { type: 'triangle', gain: 0.14, delay: i * 0.13 })); },
  lose()    { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, { type: 'sine', gain: 0.14, delay: i * 0.17 })); },
};
