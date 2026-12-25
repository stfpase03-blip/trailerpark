let ac, noiseBuf;
export let muted = false;
export const toggleMute = () => (muted = !muted);
export function initAudio() {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch { ac = null; }
}
function tone(f1, f2, dur, type = 'square', vol = 0.15, at = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}
function noise(dur, freq, vol = 0.2, at = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur);
}
export const sfx = {
  whoosh: () => noise(0.12, 900, 0.15),
  hit: () => { noise(0.14, 260, 0.8); tone(160, 50, 0.15, 'sine', 0.4); },
  drink: () => { for (let i = 0; i < 4; i++) tone(260, 480, 0.09, 'sine', 0.2, i * 0.16); },
  burp: () => tone(130, 60, 0.5, 'sawtooth', 0.18, 0.75),
  smoke: () => { noise(0.05, 4000, 0.3); noise(0.9, 700, 0.08, 0.2); },
  eat: () => { for (let i = 0; i < 4; i++) noise(0.08, 1500, 0.35, i * 0.18); },
  sizzle: () => noise(1.2, 5000, 0.12),
  bark: () => { tone(420, 210, 0.09, 'sawtooth', 0.14); tone(380, 180, 0.11, 'sawtooth', 0.14, 0.16); },
  coin: () => { tone(880, 880, 0.08); tone(1320, 1320, 0.15, 'square', 0.12, 0.08); },
  trip: () => { for (let i = 0; i < 6; i++) tone(300 + i * 90, 600 + i * 90, 0.3, 'triangle', 0.12, i * 0.1); },
  bad: () => tone(200, 90, 0.4, 'sawtooth', 0.15),
  moped: s => tone(60 + s * 9, 55 + s * 9, 0.09, 'sawtooth', 0.05),
};
