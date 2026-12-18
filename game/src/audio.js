// Synthesized sound with WebAudio — no audio files, nothing loaded.
// Card slaps, clash thuds, coin shells, a victory shanty arpeggio and a
// low defeat bell. M toggles mute; the context starts on first input.
let ctx = null;
let muted = false;

export function setMuted(v) { muted = v; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.12, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 900;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  draw:    () => noise(0.09, 0.05),
  play:    () => { noise(0.12, 0.14); tone(220, 0.12, "triangle", 0.12, 330); },
  spell:   () => { tone(660, 0.22, "sine", 0.13, 990); tone(990, 0.3, "sine", 0.08, 1320, 0.07); },
  clash:   () => { noise(0.2, 0.2); tone(90, 0.28, "sine", 0.24, 45); },
  hurt:    () => tone(160, 0.2, "sawtooth", 0.1, 80),
  death:   () => { tone(300, 0.35, "triangle", 0.14, 60); noise(0.25, 0.08); },
  coin:    () => { tone(1320, 0.09, "square", 0.06); tone(1760, 0.16, "square", 0.06, null, 0.07); },
  heal:    () => { tone(523, 0.2, "sine", 0.11); tone(784, 0.28, "sine", 0.11, null, 0.1); },
  freeze:  () => tone(1560, 0.3, "sine", 0.09, 2100),
  power:   () => tone(392, 0.25, "triangle", 0.14, 587),
  victory: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.34, "triangle", 0.15, null, i * 0.13)),
  defeat:  () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, "sine", 0.16, null, i * 0.22)),
  click:   () => tone(740, 0.06, "triangle", 0.07),
};
