// Procedural sound for Ember & Tide — oscillators and filtered noise only,
// so the game ships with no audio files at all. M toggles mute.

let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function context() {
  if (!audioCtx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

/** One enveloped oscillator note, optionally sliding to another pitch. */
function tone(freq, seconds, { type = 'sine', gain = 0.16, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const ctx = context();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

/** A short burst of band-passed noise: card flips, impacts, shatters. */
function noise(seconds, { gain = 0.12, freq = 1400, delay = 0 } = {}) {
  if (muted) return;
  const ctx = context();
  if (!ctx) return;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    samples[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(ctx.currentTime + delay);
}

function arpeggio(notes, step, seconds, gain) {
  notes.forEach((freq, i) => tone(freq, seconds, { type: 'triangle', gain, delay: i * step }));
}

export const sfx = {
  deal() {
    noise(0.09, { gain: 0.07, freq: 2400 });
  },
  play() {
    noise(0.12, { gain: 0.14, freq: 1800 });
    tone(520, 0.1, { type: 'triangle', gain: 0.08, slideTo: 780 });
  },
  hit(big) {
    noise(0.18, { gain: big ? 0.3 : 0.18, freq: 500 });
    tone(big ? 90 : 130, 0.28, { type: 'sawtooth', gain: 0.16, slideTo: 45 });
  },
  shield() {
    tone(880, 0.22, { gain: 0.13, slideTo: 1320 });
    tone(1320, 0.3, { gain: 0.08, delay: 0.06 });
  },
  heal() {
    arpeggio([523, 659, 784], 0.09, 0.28, 0.11);
  },
  surge() {
    tone(440, 0.3, { type: 'triangle', gain: 0.12, slideTo: 1180 });
  },
  flare() {
    noise(0.4, { gain: 0.24, freq: 900 });
    tone(196, 0.5, { type: 'sawtooth', gain: 0.14, slideTo: 784 });
  },
  shatter() {
    noise(0.3, { gain: 0.26, freq: 3400 });
    tone(1560, 0.25, { type: 'square', gain: 0.06, slideTo: 620 });
  },
  denied() {
    tone(160, 0.16, { type: 'square', gain: 0.07, slideTo: 120 });
  },
  turn() {
    tone(659, 0.14, { type: 'triangle', gain: 0.1 });
    tone(880, 0.18, { type: 'triangle', gain: 0.1, delay: 0.1 });
  },
  win() {
    arpeggio([523, 659, 784, 1047, 1319], 0.14, 0.55, 0.16);
  },
  lose() {
    arpeggio([392, 330, 262, 196], 0.2, 0.6, 0.15);
  },
};
