// Alles aus Aufnahmen: Dateien in sounds/sfx/ (Liste in sounds/ASSETS.md) und sounds/voice/.
// Räumlich über PannerNode, mit Tiefpass: je weiter weg, desto dumpfer.
import { key } from './lines.js';

// Name -> Anzahl Varianten (name_1.mp3 …); 0 = genau eine Datei name.mp3
const N = { city: 0, club: 0, bell: 0, cow: 2, press: 0, shot_pistol: 0, shot_shotgun: 0, shot_rifle: 0, reload: 0, dryfire: 0, knife: 2, draw: 0, cash: 0, asphalt_step: 4, bird: 4, body: 3, breath: 3, cat_meow: 3, chain: 2, chop: 4, clink: 2, coin: 1, crash: 2, crow: 1, dog_bark: 5, drink: 4, eat: 4, flap: 2, glass: 3, grass_step: 4, gravel_step: 4, hammer: 4, hiss: 2, laugh: 2, lever: 2, metal: 3, metal_light: 3, metal_step: 4, mining: 3, paper: 3, phone: 2, plank: 3, plastic: 3, pour: 2, punch: 4, punch_big: 3, saw: 2, sizzle: 2, slap: 1, splash: 4, swim: 1, thud: 3, tin: 3, toilet: 2, unlock: 3, whoosh: 0, wood: 3, wood_step: 4, wrench: 2, zipper: 1, campfire: 0, car_drive: 0, car_horn: 0, car_idle: 0, car_start: 0, crickets: 0, gravel_tires: 0, moped_drive: 0, moped_idle: 0, police_siren: 0, rain: 0, thunder: 0, tin_roof: 0, tv: 0, wind: 0 };
const WAV = new Set(['car_idle', 'car_drive', 'moped_idle', 'moped_drive']); // Motorschleifen ohne mp3-Lücke
const urls = n => N[n] ? Array.from({ length: N[n] }, (_, i) => `sounds/sfx/${n}_${i + 1}.mp3`) : [`sounds/sfx/${n}.${WAV.has(n) ? 'wav' : 'mp3'}`];
export const opt = { master: 80, sfx: 100, voice: 100, amb: 70, ...JSON.parse(localStorage.getItem('dbp-opt') || '{}') };
export const saveOpt = () => { localStorage.setItem('dbp-opt', JSON.stringify(opt)); apply(); };

let ac, out, active = 0;
const bus = {}, raw = new Map(), decoded = new Map(), ear = { x: 0, z: 0 };

// Beim Start alle Geräusche laden (noch ohne AudioContext, den erlaubt iOS erst nach einem Tipp)
export async function preload(progress) {
  const all = Object.keys(N).flatMap(urls);
  let done = 0;
  await Promise.all(all.map(u => bytes(u).then(() => progress?.(++done / all.length))));
}
function bytes(url) {
  if (!raw.has(url)) raw.set(url, fetch(url).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null));
  return raw.get(url);
}
function load(url) {
  if (!decoded.has(url)) {
    decoded.set(url, bytes(url).then(b => b && new Promise((ok, no) => ac.decodeAudioData(b.slice(0), ok, no))).catch(() => null));
    // Stimmen nicht ewig im Speicher halten
    const voices = [...decoded.keys()].filter(k => k.includes('/voice/'));
    if (voices.length > 80) { decoded.delete(voices[0]); raw.delete(voices[0]); }
  }
  return decoded.get(url);
}
function apply() {
  if (!ac) return;
  out.gain.value = opt.master / 100;
  for (const k of ['sfx', 'voice', 'amb']) bus[k].gain.value = opt[k] / 100;
}
let wall = null, hall = null;
// Raumhall: abklingendes Rauschen als Impulsantwort
function room() {
  const n = ac.sampleRate * .7 | 0, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  const c = ac.createConvolver(); c.buffer = b; return c;
}
// Drinnen klingt alles von draußen dumpf und leiser
export function muffle(on) { if (wall) wall.frequency.setTargetAtTime(on ? 420 : 18000, ac.currentTime, .12); hall?.gain.setTargetAtTime(on ? .32 : 0, ac.currentTime, .12); }
export function initAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // auch bei stumm geschaltetem iPhone
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      out = ac.createGain(); out.connect(comp);
      for (const k of ['sfx', 'voice', 'amb']) { bus[k] = ac.createGain(); if (k === 'amb') { wall = ac.createBiquadFilter(); wall.type = 'lowpass'; wall.frequency.value = 18000; bus[k].connect(wall); wall.connect(out); } else bus[k].connect(out); }
      // Drinnen hallen Schritte und Stimmen ein wenig nach
      const echo = room(); hall = ac.createGain(); hall.gain.value = 0; bus.sfx.connect(echo); bus.voice.connect(echo); echo.connect(hall).connect(out);
      apply();
      // iOS freischalten: innerhalb des Tipps etwas Stilles abspielen
      const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start();
      Object.keys(N).flatMap(urls).forEach(load);
      addEventListener('pointerdown', () => ac.state !== 'running' && ac.resume());
      addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend(); else ac.resume(); });
    }
    ac.resume();
  } catch { ac = null; }
}
const set = (p, v) => p && p.setTargetAtTime(v, ac.currentTime, 0.08);
export function listener(x, z, yaw) {
  ear.x = x; ear.z = z;
  if (!ac) return;
  const l = ac.listener, fx = Math.sin(yaw), fz = Math.cos(yaw);
  if (l.positionX) { set(l.positionX, x); set(l.positionY, 1.6); set(l.positionZ, z); set(l.forwardX, fx); set(l.forwardY, 0); set(l.forwardZ, fz); l.upY.value = 1; }
  else { l.setPosition(x, 1.6, z); l.setOrientation(fx, 0, fz, 0, 1, 0); } // ältere Safari
}
const dist = at => Math.hypot(at.x - ear.x, at.z - ear.z);
const cutoff = d => Math.max(450, 17000 * Math.exp(-d / 17));

// Quelle -> Lautstärke -> (Tiefpass -> Panner) -> Kanal
function chain(buf, dest, spatial, ref = 3) {
  const s = ac.createBufferSource(), g = ac.createGain(), c = { s, g };
  s.buffer = buf; s.connect(g);
  if (!spatial) { g.connect(dest); return c; }
  c.f = ac.createBiquadFilter(); c.f.type = 'lowpass'; c.f.Q.value = 0.5;
  c.p = ac.createPanner();
  Object.assign(c.p, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: ref, rolloffFactor: 1, maxDistance: 200 });
  g.connect(c.f).connect(c.p).connect(dest);
  return c;
}
function move(c, at, muffle = 1) {
  if (c.p.positionX) { set(c.p.positionX, at.x); set(c.p.positionY, at.y ?? 1); set(c.p.positionZ, at.z); }
  else c.p.setPosition(at.x, at.y ?? 1, at.z);
  c.f.frequency.value = cutoff(dist(at)) * muffle;
}
export function play(name, { at, vol = 1, rate, delay = 0, range = 35, ref, bus: b = 'sfx' } = {}) {
  if (!ac || active > 28 || (at && dist(at) > range)) return;
  const list = urls(name), url = list[Math.random() * list.length | 0], t = ac.currentTime + delay;
  const where = at && { x: at.x, y: at.y ?? 1, z: at.z };
  load(url).then(buf => {
    if (!buf) return;
    const c = chain(buf, bus[b], !!where, ref);
    if (where) move(c, where);
    c.s.playbackRate.value = rate || 0.93 + Math.random() * 0.14; c.g.gain.value = vol;
    active++; c.s.onended = () => { active--; c.g.disconnect(); c.p?.disconnect(); };
    c.s.start(Math.max(t, ac.currentTime));
  });
}
// Ende in den Anfang blenden, damit jede Aufnahme ohne Knacks im Kreis läuft
function seamless(buf) {
  const f = Math.min(buf.length >> 2, buf.sampleRate * 0.25 | 0), n = buf.length - f, b = ac.createBuffer(buf.numberOfChannels, n, buf.sampleRate);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const a = buf.getChannelData(ch), o = b.getChannelData(ch);
    o.set(a.subarray(0, n));
    for (let i = 0; i < f; i++) { const k = i / f; o[i] = a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k); }
  }
  return b;
}
// Dauerschleife; set(Lautstärke, Tempo, Ort, Dämpfung)
export function loop(name, { bus: k = 'amb', spatial = false, ref = 3 } = {}) {
  let c = null, asked = false;
  return {
    set(vol, rate = 1, at, muffle = 1) {
      if (!ac || (spatial && !at && !c)) return;
      if (!c && !asked && vol > 0.01) {
        asked = true;
        load(urls(name)[0]).then(buf => {
          if (!buf) return;
          c = chain(seamless(buf), bus[k], spatial, ref);
          c.g.gain.value = 0; c.s.loop = true; c.s.start(0, Math.random() * c.s.buffer.duration);
        });
      }
      if (!c) return;
      set(c.g.gain, vol); set(c.s.playbackRate, rate);
      if (spatial && at) move(c, at, muffle);
    },
  };
}
// Stimme: jede Figur hat einen Sprecher und eine eigene Tonlage.
// Liefert die Länge in Sekunden (0 = ohne Ton) oder null, wenn gerade zu viele reden.
const talking = new Map();
export function speak(who, text, at) {
  if (!ac || !opt.voice || (at && dist(at) > 24)) return Promise.resolve(0);
  if (talking.has(who)) { talking.get(who)?.stop(); talking.delete(who); } // neuer Satz ersetzt den alten
  if (talking.size >= 2) return Promise.resolve(null);
  talking.set(who, null);
  return load(`sounds/voice/${who.voice}/${key(text)}.mp3`).then(buf => {
    if (!buf) { talking.delete(who); return 0; }
    const c = chain(buf, bus.voice, !!at, 4);
    if (at) move(c, { x: at.x, y: 1.7, z: at.z });
    c.s.playbackRate.value = who.pitch;
    talking.set(who, c.s); c.s.onended = () => { if (talking.get(who) === c.s) talking.delete(who); }; c.s.start();
    return buf.duration / who.pitch;
  });
}
