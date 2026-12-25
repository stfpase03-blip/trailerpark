// Echte Aufnahmen (siehe sounds/LIZENZ.txt), räumlich abgespielt; Stimmen pro Person
import { key } from './lines.js';

const N = { step_grass: 4, step_hard: 4, step_wood: 4, step_sand: 4, punch: 4, punch_big: 3, whoosh: 3, slap: 1, body: 3, wood: 3, plank: 3, metal: 3, metal_light: 3, mining: 3, glass: 3, thud: 3, tin: 3, hammer: 4, chop: 4, wrench: 2, saw: 2, plastic: 3, paper: 3, coin: 1, drink: 4, pour: 2, eat: 4, breath: 3, hiss: 2, sizzle: 2, fire: 2, toilet: 2, splash: 4, swim: 1, dog: 5, cat: 3, bird: 4, crow: 1, flap: 2, crickets: 2, wind: 2, rain: 1, thunder: 1, siren: 1, horn: 1, carstart: 1, crash: 2, lever: 2, unlock: 3, zipper: 1, chain: 2, phone: 2, clink: 2 };
export const opt = { master: 80, sfx: 100, voice: 100, amb: 70, ...JSON.parse(localStorage.getItem('dbp-opt') || '{}') };
export const saveOpt = () => { localStorage.setItem('dbp-opt', JSON.stringify(opt)); apply(); };

let ac, out, bus = {};
const cache = new Map(), ear = { x: 0, z: 0, yaw: 0 };
function apply() {
  if (!ac) return;
  out.gain.value = opt.master / 100;
  for (const k of ['sfx', 'voice', 'amb']) bus[k].gain.value = opt[k] / 100;
}
export function initAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // auch bei stumm geschaltetem iPhone
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      out = ac.createGain(); out.connect(comp);
      for (const k of ['sfx', 'voice', 'amb']) { bus[k] = ac.createGain(); bus[k].connect(out); }
      apply();
      for (const n of ['step_grass', 'step_hard', 'punch', 'whoosh']) for (let i = 0; i < N[n]; i++) load(`sounds/sfx/${n}${i}.mp3`);
    }
    ac.resume();
  } catch { ac = null; }
}
export const listener = (x, z, yaw) => { ear.x = x; ear.z = z; ear.yaw = yaw; };
function load(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => null));
  return cache.get(url);
}
// Lautstärke und Richtung aus der Position
function place(at, range) {
  if (!at) return [1, 0];
  const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz);
  const g = d > range ? 0 : Math.min(1, 3.5 / (d + 1)) * (1 - d / range) * 1.4;
  return [Math.min(1, g), d < 0.5 ? 0 : Math.sin(Math.atan2(-dx, dz) + ear.yaw) * 0.7];
}
function source(buf, vol, pan, rate, dest) {
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(dest); } else g.connect(dest);
  return { s, g };
}
export function play(name, { at, vol = 1, rate, delay = 0, range = 30, bus: b = 'sfx' } = {}) {
  if (!ac) return;
  const [g, pan] = place(at, range); if (g <= 0.02) return;
  const i = Math.random() * N[name] | 0, t = ac.currentTime + delay;
  load(`sounds/sfx/${name}${i}.mp3`).then(buf => { if (buf) source(buf, vol * g, pan, rate || 0.93 + Math.random() * 0.14, bus[b]).s.start(Math.max(t, ac.currentTime)); });
}
// Dauerschleife; set() regelt Lautstärke und Tonhöhe weich
export function loop(url, { a = 0, b = 0, bus: k = 'amb' } = {}) {
  let node = null, asked = false, vol = 0, rate = 1;
  return {
    set(v, r = 1) {
      vol = v; rate = r;
      if (!ac) return;
      if (!node && !asked && v > 0.01) {
        asked = true;
        load(url).then(buf => {
          if (!buf) return;
          node = source(buf, 0, 0, rate, bus[k]);
          node.s.loop = true; node.s.loopStart = a; node.s.loopEnd = b || buf.duration - 0.05; node.s.start(0, a);
        });
      }
      if (node) { node.g.gain.setTargetAtTime(vol, ac.currentTime, 0.12); node.s.playbackRate.setTargetAtTime(rate, ac.currentTime, 0.1); }
    },
  };
}
// Stimme: jede Figur hat einen Sprecher und eine eigene Tonlage
const talking = new Map();
export function speak(who, text, at) {
  if (!ac || !opt.voice) return;
  const [g, pan] = place(at, 24); if (g <= 0.03) return;
  if (talking.has(who) || talking.size >= 3) return;
  talking.set(who, true);
  load(`sounds/voice/${who.voice}/${key(text)}.mp3`).then(buf => {
    if (!buf) return talking.delete(who);
    const { s } = source(buf, Math.min(1, g * 1.5), pan, who.pitch, bus.voice);
    s.onended = () => talking.delete(who); s.start();
  });
}
