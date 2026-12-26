import * as THREE from 'three';
import { World, CHUNK, chunkKind, PLOT, GLOW, stolen, estate, VAN } from './world.js';
import { Life } from './life.js';
import { startConsume } from './consume.js';
import { DRUGS, dealerAt, priceOf } from './drugs.js';
import { makeMoped, rollMoped, ride } from './moped.js';
import { uTime } from './water.js';
import { height } from './terrain.js';
import { uHero } from './nature.js';
import { makeCrime } from './crime.js';
import { makeWeapons } from './weapons.js';
import { makeStory, levelOf, RANKS } from './story.js';
import { Plot, CATS, PIECES, PAINTS, RES, AREAS, BIG, size as pieceSize, centre as pieceCentre, keys as cellKeys, inside, GROW, stage } from './build.js';
import { BigMap, KINDS } from './mapview.js';
import { GOALS, nearest, path, length } from './route.js';
import { makeCharacter, blob, femaleLook, animate, randomLook, disposeCharacter, NAMES } from './chars.js';
import { Builder, MAT, rnd, pick, clamp, uSky } from './util.js';
import { initAudio, preload, play, speak, opt, saveOpt } from './audio.js';
import { makeAmbience } from './ambience.js';
import { makeSaga } from './saga.js';
import { makeBiz, CREW_NAMES, CREW_COLORS, VAN_GIRLS } from './biz.js';
import { L } from './lines.js';
import { GANGS, UNIFORM, hasRoad, regionOf } from './zones.js';
import { Indoor, FURN, FURN_CATS, WALLS, FLOORS, OUTSIDE, HOME, freshHome, placeAt, whyNot } from './home.js';
import { rollCar, freeCar, makeTruck } from './vehicles.js';
import { makeUnderworld, GOODS, GEAR, OUTFITS } from './underworld.js';
import { WARD, BARBER, SHOPS, sells, wears } from './wardrobe.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const touch = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.6 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.autoUpdate = false; // nur jedes zweite Bild, siehe frame()
const scene = new THREE.Scene();
const DAYSKY = new THREE.Color('#a9d8f0'), DUSK = new THREE.Color('#f0a06a'), NIGHT = new THREE.Color('#1b2650');
const SUNDAY = new THREE.Color('#ffe9c4'), SUNLOW = new THREE.Color('#ff9a52'), MOON = new THREE.Color('#9db8ff');
scene.background = DAYSKY.clone();
scene.fog = new THREE.Fog(scene.background, 80, 195);
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 400);
const hemi = new THREE.HemisphereLight('#d4e8ff', '#8c8a45', 1.55); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe3ad', 2.4); scene.add(sun, sun.target);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 120 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;

const clouds = new THREE.Group(); scene.add(clouds);
for (let i = 0; i < 22; i++) {
  const b = new Builder();
  for (let j = 0; j < 6; j++) b.add('ball', j * 5 - 14, rnd(-1, 2), rnd(-3, 3), rnd(9, 16), rnd(4, 8), rnd(7, 11), '#ffffff');
  const m = b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.85 }), false, false);
  m.position.set(rnd(-220, 220), rnd(45, 70), rnd(-220, 220)); clouds.add(m);
}

const skyU = { top: { value: new THREE.Color('#4f9fe8') }, low: { value: scene.background } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 12), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 low; varying float h; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(0.02, 0.5, h)), 1.0); \n#include <colorspace_fragment>\n }',
}));
sky.renderOrder = -2; scene.add(sky);
const sunBall = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3b0', fog: false })); scene.add(sunBall);
const hillMats = [0.42].map(mix => Object.assign(new THREE.MeshBasicMaterial({ fog: false, depthWrite: false }), { userData: { mix } }));
const hills = new THREE.Group(); scene.add(hills);
// Vorn grüne Kuppen, dahinter schroffe Berge mit Schnee
for (let i = 0; i < 28; i++) {
  const a = i / 28 * Math.PI * 2, m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 9, 0, Math.PI * 2, 0, Math.PI / 2), hillMats[0]);
  m.position.set(Math.cos(a) * 232, -2, Math.sin(a) * 232); m.scale.set(rnd(32, 55), rnd(9, 20), rnd(32, 55)); m.renderOrder = -1; hills.add(m);
}
const rockMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false });
for (let i = 0; i < 17; i++) {
  const g = new THREE.ConeGeometry(1, 1, 40, 16, true), p = g.attributes.position, col = [], c = new THREE.Color(), snow = new THREE.Color('#f2f6fa'), stone = new THREE.Color('#8790a6'), wood = new THREE.Color('#66866f'), seed = i * 7.3;
  for (let j = 0; j < p.count; j++) {
    const t = p.getY(j) + 0.5, ang = Math.atan2(p.getZ(j), p.getX(j)), away = 1 - t, ridge = Math.sin(ang * 3 + seed) * 0.5 + Math.sin(ang * 5 - seed * 2 + t * 2) * 0.3 + Math.sin(ang * 9 + t * 6) * 0.2;
    const rad = away ** 1.25 * (1 + ridge * (0.3 + 0.12 * Math.sin(seed))) + (t < 0.98 ? 0.03 : 0);
    p.setXYZ(j, Math.cos(ang) * rad, p.getY(j) + ridge * 0.07 * Math.sin(t * Math.PI), Math.sin(ang) * rad);
  }
  g.computeVertexNormals();
  // die erste und letzte Spalte sind dieselbe Kante
  const nn = g.attributes.normal; for (let k = 0; k < 17; k++) { const u = k * 41, v = u + 40; for (const d of [0, 1, 2]) { const q = (nn.array[u * 3 + d] + nn.array[v * 3 + d]) / 2; nn.array[u * 3 + d] = nn.array[v * 3 + d] = q; } }
  for (let j = 0; j < p.count; j++) {
    const t = p.getY(j) + 0.5, ang = Math.atan2(p.getZ(j), p.getX(j)), edge = t + 0.05 * Math.sin(ang * 11 + seed) + 0.04 * Math.sin(ang * 23), shade = 0.72 + 0.34 * Math.max(0, nn.getX(j) * 0.55 + nn.getY(j) * 0.6 + nn.getZ(j) * 0.4);
    c.copy(wood).lerp(stone, clamp((edge - 0.16) * 6, 0, 1)).lerp(snow, clamp((edge - 0.62) * 9, 0, 1)).multiplyScalar(shade); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, rockMat), a = i / 17 * Math.PI * 2 + 0.2, h = rnd(45, 85);
  m.position.set(Math.cos(a) * 285, h / 2 - 8, Math.sin(a) * 285); m.scale.set(rnd(45, 70), h, rnd(45, 70)); m.renderOrder = -1.5; hills.add(m);
}
const GREEN = new THREE.Color('#3f7a45');

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- Geräusche ----------
const many = (name, n, gap, o = {}) => { for (let i = 0; i < n; i++) play(name, { ...o, delay: (o.delay || 0) + i * gap }); };
const sfx = {
  whoosh: () => play('whoosh', { vol: 0.2, rate: 1.1 }),
  hit: at => { play(Math.random() < 0.35 ? 'punch_big' : 'punch', { at }); play('body', { at, vol: 0.35, delay: 0.03 }); },
  drink: () => { many('drink', 3, 0.45, { vol: 0.9 }); },
  smoke: () => { play('breath', { vol: 0.5 }); play('hiss', { vol: 0.15, delay: 0.1 }); },
  eat: () => many('eat', 3, 0.35),
  sizzle: () => play('sizzle', { vol: 0.8 }),
  coin: () => play('coin', { vol: 0.6 }),
  trip: () => { play('breath', { rate: 0.75 }); play('thud', { vol: 0.4, rate: 0.6 }); },
  bad: () => play('thud', { vol: 0.8, rate: 0.7 }),
};

// ---------- Spielstand ----------
const ITEMS = {
  kippe: { n: 'Kippe', i: '🚬', p: 1, d: 'Entspannt. Kostet etwas Gesundheit.' },
  bier: { n: 'Dosenbier', i: '🍺', p: 2, d: 'Füllt deinen Pegel. Leere Dose = Pfand.' },
  korn: { n: 'Fusel', i: '🥃', p: 6, d: 'Füllt den Pegel kräftig. Knallt rein.' },
  wurst: { n: 'Grillwurst', i: '🌭', p: 3, d: 'Macht satt. Vom eigenen Grill noch besser.' },
  roh: { n: 'Rohe Wurst', i: '🥩', p: 1, d: 'Ab auf den Grill damit.' },
  schnaps: { n: 'Selbstgebrannter', i: '🍶', p: 9, d: 'Aus der eigenen Brennerei. Knallt böse.' },
  chips: { n: 'Chips', i: '🍟', p: 2, d: 'Fettig und gut.' },
  cola: { n: 'Billig-Cola', i: '🥤', p: 1, d: 'Macht nüchterner. Füllt den Pegel nicht.' },
  ...DRUGS,
};
const SHOP = ['bier', 'korn', 'kippe', 'roh', 'chips', 'cola'];
const SUPPLY = { samen: { n: 'Hanfsamen', i: '🌱', p: 6 }, sporen: { n: 'Pilzsporen', i: '🫙', p: 5 }, zucker: { n: 'Zucker & Hefe', i: '🧂', p: 3 } };
const fresh = () => ({
  hp: 100, food: 80, drink: 80, fun: 50, high: 0, money: 20, home: freshHome(), x: 22, z: 30,
  res: { holz: 12, stein: 4, schrott: 4 }, xp: 0, job: null, build: [], lot: false, paint: 0,
  inv: { kippe: 5, bier: 5, roh: 2 }, goods: {}, supply: {}, gear: {}, gang: null, outfit: 0,
  stats: { bottles: 0, ko: 0, grill: 0, drugs: 0, dist: 0 }, quest: 0, crew: [], crewName: CREW_NAMES[0], crewColor: CREW_COLORS[0], love: null, van: null, saga: { step: 0, active: false, down: 0, site: null },
});
let S = fresh();
const SAVE = 'dosenbier-paradies-v1';
function load(d) {
  try {
    d = d || JSON.parse(localStorage.getItem(SAVE));
    if (d && d.inv) {
      S = { ...fresh(), ...d, stats: { ...fresh().stats, ...d.stats }, res: { ...fresh().res, ...d.res } };
      // alte Spielstände: wer schon gebaut hat, behält das Grundstück
      if (d.lot === undefined) { S.lot = (d.build?.length || 0) > 1; if (!S.lot) S.build = []; S.x = 22; S.z = 30; }
      // der Vorgarten ist schmaler geworden: was nicht mehr passt, gibt's Geld zurück
      S.build = S.build.filter(p => { if (inside(p)) return true; for (const [k, v] of Object.entries(PIECES[p.t].cost)) if (k === 'geld') S.money += v; else S.res[k] += v; return false; });
    }
  } catch { /* ohne Spielstand starten */ }
}
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* Speicher gesperrt */ } };

// ---------- Spieler ----------
const world = new World(scene);
const plot = new Plot(scene, world);
const indoor3d = new Indoor(scene, world, GLOW);
const life = new Life(scene, world);
const player = makeCharacter({ skin: '#e0a57a', shirt: '#f2f0e6', pants: '#3d5a80', hair: '#5a3618', shoe: '#2e8b6d', style: 'mullet', build: 'belly', stain: true, tank: true, shorts: true, beard: true, shades: false });
scene.add(player);
const P = { phase: 0, speed: 0, punch: 0, use: 0, ko: false, sit: false, hand: false, yaw: 0, cool: 0, ride: false };
const prop = new THREE.Group(); player.userData.hand.add(prop);
prop.position.set(0, 0.74, -0.1);
let propTimer = 0;
function holdProp(kind, dur) {
  prop.clear();
  const b = new Builder();
  b.add('cyl', 0, -0.62, 0.1, 0.09, 0.8, 0.09, '#8a5a32').add('box', 0, -0.3, 0.2, 0.08, 0.22, 0.3, '#aab2b8');
  prop.add(b.mesh()); propTimer = dur;
}
const moped = makeMoped(); scene.add(moped);
const truck = makeTruck();

// ---------- Partikel ----------
const puffs = [];
const puffGeo = new THREE.SphereGeometry(0.5, 7, 5);
function puff(x, y, z, color, size = 0.3, vy = 1, life = 1.4) {
  if (puffs.length > 90) return;
  const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false }));
  m.position.set(x, y, z); m.scale.setScalar(size); scene.add(m);
  puffs.push({ m, life, max: life, vx: rnd(-0.3, 0.3), vy, vz: rnd(-0.3, 0.3) });
}

const rings = [], ringGeo = new THREE.TorusGeometry(0.45, 0.025, 4, 24);
let ringT = 0;
function ripple(dt) {
  const p = player.position;
  if ((ringT -= dt) <= 0 && world.inWater(p.x, p.z)) {
    ringT = P.speed ? 0.25 : 0.9;
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true }));
    m.rotation.x = Math.PI / 2; m.position.set(p.x, 0.1, p.z); scene.add(m); rings.push({ m, t: 0 });
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.t += dt; r.m.scale.setScalar(1 + r.t * 2.2); r.m.material.opacity = Math.max(0, 0.8 - r.t * 0.7);
    if (r.t > 1.1) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); }
  }
}

// ---------- Untertitel und Meldungen ----------
const subs = []; // { obj, el, until }
const dropSub = i => { subs[i].el.remove(); subs.splice(i, 1); };
// line = { enText, deSubtitle }: englisch gesprochen, deutsch untertitelt
function say(obj, line, name) {
  if (obj !== player && obj.position.distanceTo(player.position) > 18) return;
  speak(obj.userData, line.enText, obj === player ? null : obj.position).then(sec => {
    if (sec === null || opt.subs === 0) return;
    const old = subs.findIndex(s => s.obj === obj); if (old >= 0) dropSub(old);
    while (subs.length > 1) dropSub(0);
    const el = document.createElement('p'), who = document.createElement('b');
    who.textContent = (name || npcs.find(n => n.obj === obj)?.name || 'Jemand') + ': ';
    el.append(who, line.deSubtitle); $('subs').appendChild(el);
    // so lange wie der englische Satz, mindestens lesbar
    subs.push({ obj, el, until: performance.now() + Math.max(1.4, sec ? sec + 0.35 : line.deSubtitle.length * 0.065) * 1000 });
  });
}
function toast(text) {
  const el = document.createElement('div'); el.textContent = text; $('toasts').appendChild(el);
  while ($('toasts').children.length > 1) $('toasts').firstChild.remove();
  setTimeout(() => el.remove(), 2600);
}

// ---------- Leute ----------
const npcs = [];
const IDLES = ['Idle_Loop', 'Idle_Loop', 'Idle_Talking_Loop', 'Idle_FoldArms_Loop', 'Idle_TalkingPhone_Loop', 'Dance_Loop'];
const FEMALE = new Set(['Schantall', 'Mandy', 'Jacqueline', 'Cindy', 'Peggy', 'Sabrina', 'Biggi', 'Doreen', 'Uschi', 'Chantal']);
function spawnNPC(x, z, role = 'bewohner', spot = null, extra = null, fix = null) {
  let look = role === 'bulle'
    ? { ...randomLook(), shirt: '#2c4a8f', pants: '#1c2540', style: 'cap', tank: false, stain: false, stripes: false, shorts: false, shades: true }
    : role === 'dealer' ? { ...randomLook(), shirt: '#333a42', pants: '#2b2b33', style: 'hat', shades: true, tank: false, shorts: false } : randomLook();
  look = { ...look, ...extra };
  const name = pick(NAMES), female = fix ? fix.female : role === 'dealer' ? /Gisela|Nadine/.test(spot.name) : ['bewohner', 'gang', 'owner'].includes(role) && FEMALE.has(name);
  if (female) look = fix ? { ...look, female: true, beard: false } : femaleLook(look);
  const obj = makeCharacter(look);
  obj.position.set(x, 0, z); scene.add(obj);
  obj.userData.voice = fix?.voice || (female ? pick(['f1', 'f2', 'f3']) : pick(['m1', 'm2', 'm3'])); obj.userData.pitch = rnd(0.9, 1.12);
  const n = {
    obj, role, spot, look, female, name: role === 'dealer' ? spot.name : role === 'bulle' ? 'Wachtmeister Krause' : name,
    hp: role === 'bulle' ? 110 : rnd(30, 65), brave: role !== 'bewohner' || Math.random() < 0.7,
    state: 'idle', idle: pick(IDLES), t: rnd(0, 4), yaw: rnd(0, 6.28), phase: 0, speed: 0, punch: 0, use: 0, ko: false, cool: 0, target: null,
  };
  npcs.push(n); return n;
}
function removeNPC(n) {
  scene.remove(n.obj); disposeCharacter(n.obj);
  npcs.splice(npcs.indexOf(n), 1);
}
let wanted = 0, spawnT = 0;
function populate(dt) {
  spawnT -= dt;
  if (spawnT > 0) return;
  spawnT = 0.15;
  const px = player.position.x, pz = player.position.z;
  for (const n of [...npcs]) if (Math.hypot(n.obj.position.x - px, n.obj.position.z - pz) > 95) removeNPC(n);
  // Dealer stehen an ihren Stammplätzen
  const cx = Math.floor(px / CHUNK), cz = Math.floor(pz / CHUNK);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const spot = dealerAt(cx + a, cz + b);
    if (spot && Math.hypot(spot.x - px, spot.z - pz) < 90 && !npcs.some(n => n.spot?.key === spot.key)) {
      const d = spawnNPC(spot.x, spot.z, 'dealer', spot); d.hp = 90; d.idle = 'Idle_FoldArms_Loop';
    }
  }
  if (npcs.length < (touch ? 14 : 26)) {
    const a = rnd(0, 6.28), d = npcs.length < 9 ? rnd(7, 35) : rnd(35, 80);
    const pos = { x: px + Math.cos(a) * d, z: pz + Math.sin(a) * d };
    const woods = pos.x > 270 && pos.x < 435 && pos.z > -370 && pos.z < -225; // bei deinem Revier streunt keiner herum
    if (!woods && !world.inWater(pos.x, pos.z)) { world.collide(pos, 0.5); under.ambient(pos); }
  }
  const beat = npcs.find(n => n.role === 'bulle' && n.patrol && !n.ko);
  if (wanted >= 4 && beat && beat.state !== 'fight') { beat.state = 'fight'; beat.target = P; say(beat.obj, pick(L.cop)); }
  if (wanted >= 4 && !npcs.some(n => n.role === 'bulle' && !n.ko)) {
    const a = rnd(0, 6.28), c = spawnNPC(px + Math.cos(a) * 28, pz + Math.sin(a) * 28, 'bulle');
    c.state = 'fight'; c.target = P; say(c.obj, L.cop[0]); play('police_siren', { vol: 0.5 });
    toast('🚓 Die Nachbarn haben Wachtmeister Krause gerufen!');
  }
  // Ab und zu prügeln sich die Nachbarn untereinander
  if (Math.random() < 0.006) {
    const calm = npcs.filter(n => n.role === 'bewohner' && !n.snob && n.state !== 'fight' && !n.ko);
    const a = pick(calm);
    const b = a && calm.find(o => o !== a && o.obj.position.distanceTo(a.obj.position) < 14);
    if (b) { a.state = b.state = 'fight'; a.target = b; b.target = a; say(a.obj, pick(L.angry)); }
  }
}
function knockOut(n, byPlayer) {
  n.ko = true; n.state = 'ko'; n.t = byPlayer ? 25 : 9; n.speed = 0;
  if (byPlayer) {
    n.lootable = true;
    S.stats.ko++; story.xp(5);
    if (n.role === 'bulle') { wanted = 0; toast('Krause macht ein Nickerchen. Fahndung vorbei.'); }
    S.fun = clamp(S.fun + 8, 0, 100);
  }
}
// Taschen durchsuchen: nur bei Leuten, die du umgehauen hast, und nur einmal
function searchPockets(n) {
  if (!n.ko || !n.lootable) return;
  n.lootable = false; n.t = Math.min(n.t, 7); standUp(); P.action = 'PickUp_Table'; P.use = 1; play('zipper', { vol: 0.5 });
  const k = Math.random();
  saga.searched(n);
  if (under.knocked(n)) { /* Beute schon verbucht */ }
  else if (k < 0.45) { const m = 2 + (Math.random() * 9 | 0); S.money += m; sfx.coin(); toast(`👖 ${n.name}: ${m} € gefunden`); }
  else if (k < 0.7) { const c = 1 + (Math.random() * 3 | 0); S.inv.kippe = (S.inv.kippe || 0) + c; toast(`👖 ${n.name}: ${c} Kippen`); }
  else if (k < 0.8) { S.inv.bier = (S.inv.bier || 0) + 1; toast(`👖 ${n.name}: ein Dosenbier`); }
  else toast(`👖 ${n.name}: Taschen leer`);
  save();
}
// Mit dem Auto drüber: platt wie ein Pfannkuchen, da ist auch nichts mehr zu holen
const flatten = (n, on) => n.obj.userData.body.scale.set(on ? 1.5 : 1.12, on ? 0.2 : 1.12, on ? 1.5 : 1.12);
function runOver(n) {
  const p = n.obj.position;
  n.ko = true; n.state = 'ko'; n.speed = 0; n.lootable = false; n.flat = true; n.consume = null;
  n.t = ['bewohner', 'gang', 'bulle', 'owner'].includes(n.role) && !n.quest ? 20 : 8; // wichtige Leute stehen wieder auf
  flatten(n, true); n.lag = 9; // sofort neu stellen, damit die Figur liegt
  S.stats.ko++; story.xp(5); play('body', { at: p, vol: 0.9 });
  for (let i = 0; i < 6; i++) puff(p.x + rnd(-0.6, 0.6), height(p.x, p.z) + 0.25, p.z + rnd(-0.6, 0.6), '#b9a582', 0.5, 0.7, 0.9);
  if (n.loot) under.knocked(n); // dein geklautes Geld bekommst du trotzdem zurück
  if (n.role === 'bulle') wanted += 1;
}
// Dein Wohnwagen gehört nur dir, und in deinem Vorgarten und auf deinem Grundstück gammelt keiner
function pushOut(p, x1, z1, x2, z2) {
  if (p.x <= x1 || p.x >= x2 || p.z <= z1 || p.z >= z2) return false;
  const m = Math.min(p.x - x1, x2 - p.x, p.z - z1, z2 - p.z);
  if (m === p.x - x1) p.x = x1; else if (m === x2 - p.x) p.x = x2; else if (m === p.z - z1) p.z = z1; else p.z = z2;
  return true;
}
function keepOut(n, p) {
  let hit = pushOut(p, 16, 23.4, 28, 28.8);
  if (n.role !== 'mate' && !n.follow && n.state !== 'fight' && n.state !== 'arrest') {
    hit = pushOut(p, 11.5, 22, 32.4, 43) || hit;
    hit = pushOut(p, PLOT.x - 1, PLOT.z - 1, PLOT.x + PLOT.n * PLOT.cell + 1, PLOT.z + PLOT.n * PLOT.cell + 1) || hit;
  }
  if (hit && n.state === 'walk') n.yaw += Math.PI;
}
// Begleiter steigen mit ein: im Truck auf die Ladefläche, aufs Moped hintendrauf, sonst auf die Rückbank (unsichtbar)
const companion = n => n.role === 'mate' || n.follow;
const BED = [[0, -1.8], [-0.5, -0.95], [0.5, -0.95]];
function seatCompanion(n, dt) {
  const veh = P.car || (P.ride ? moped : null);
  if (!veh || n.ko) {
    if (!n.riding) return false;
    // aussteigen: neben dir
    n.riding = n.sit = false; n.idle = 'Idle_Loop'; const p = n.obj.position;
    p.set(player.position.x - Math.cos(P.yaw) * 1.8, p.y, player.position.z + Math.sin(P.yaw) * 1.8); world.collide(p, 0.4);
    return false;
  }
  const seat = npcs.filter(m => companion(m) && !m.ko).indexOf(n);
  const spot = veh === truck ? BED[seat] : veh === moped && seat === 0 ? [0, -0.72] : null;
  const [x, z] = spot || [0, 0], sin = Math.sin(P.yaw), cos = Math.cos(P.yaw), p = n.obj.position;
  p.x = veh.position.x + x * cos + z * sin; p.z = veh.position.z - x * sin + z * cos;
  n.riding = true; n.ry = veh.position.y + (veh === truck ? 1.02 : 0.42);
  n.sit = true; n.idle = 'Sitting_Idle_Loop'; n.state = 'idle'; n.target = null; n.speed = 0; n.yaw = P.yaw;
  n.obj.rotation.y = n.yaw; n.obj.visible = !!spot; n.obj.userData.mesh.castShadow = false;
  if (spot) animate(n.obj, n, dt);
  return true;
}
function updateNPC(n, dt) {
  const p = n.obj.position;
  n.cool -= dt; n.t -= dt; n.speed = 0;
  if (companion(n) && seatCompanion(n, dt)) return;
  if (n.state === 'ko') {
    if (n.t <= 0) {
      if (n.flat && ['bewohner', 'gang', 'bulle', 'owner'].includes(n.role) && !n.quest) return removeNPC(n);
      if (n.flat) flatten(n, false);
      n.flat = n.lootable = false; n.ko = false; n.state = 'idle'; n.hp = 35; n.t = 2; say(n.obj, L.wake[0]);
    }
  } else if (n.state === 'arrest') arms.chase(n, dt);
  else if (n.state === 'fight') {
    const isP = n.target === P, tp = isP ? player.position : n.target?.obj.position;
    const d = tp ? p.distanceTo(tp) : 99;
    if (!tp || d > 25 || (isP ? P.ko : n.target.ko || !npcs.includes(n.target))) { n.state = 'idle'; n.t = 1; }
    else if (!(isP && n.armed && arms.gunfight(n, d, dt))) {
      const way = crime.route(p, tp);
      n.yaw = Math.atan2(way.x - p.x, way.z - p.z);
      if (d > 1.3 || way !== tp) n.speed = n.role === 'bulle' ? 5.2 : 3.6;
      else if (n.cool <= 0) {
        n.cool = rnd(0.8, 1.5); n.punch = 0.3; n.hand = !n.hand; sfx.hit(p);
        if (Math.random() < 0.3) say(n.obj, pick(L.angry));
        const dmg = rnd(4, 9);
        if (isP) { if (fx.pille > 0) { n.state = 'idle'; n.target = null; say(n.obj, L.hug[0]); } else { hurt(dmg, n); if (n.mug && !P.ko) under.rob(n); } }
        else { n.target.hit = 0.4; if (Math.random() < 0.3) say(n.target.obj, pick(L.ouch)); n.target.hp -= dmg * 1.5; if (n.target.hp <= 0) { knockOut(n.target, false); if (n.role === 'crew') { n.target.lootable = true; n.target.t = 25; } } }
      }
    }
  } else if (n.state === 'call') {
    n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z);
    if (n.t <= 0) { n.state = 'idle'; wanted = 6; toast('🚨 Die Polizei ist unterwegs!'); }
  } else if (n.role === 'owner' || n.party || n.quest) {
    if (p.distanceTo(player.position) < 6) n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z);
  } else if (n.role === 'mate') saga.follow(n);
  else if (!['dealer', 'boss', 'fence', 'crew', 'gf', 'friend', 'worker'].includes(n.role)) {
    if (n.state === 'flee') { n.yaw = Math.atan2(p.x - player.position.x, p.z - player.position.z); n.speed = 4.4; if (n.t <= 0) n.state = 'idle'; }
    else if (n.state === 'walk') { n.speed = 1.6; if (n.t <= 0) { n.state = 'idle'; n.t = rnd(1, 5); } }
    else if (n.t <= 0) {
      n.state = 'walk'; n.t = rnd(2, 7); n.yaw += rnd(-2.5, 2.5); n.idle = pick(IDLES);
      if (Math.random() < 0.18 && !n.gang && !n.snob && !n.homeless && p.distanceTo(player.position) < 14) say(n.obj, pick(L.chat));
      if (Math.random() < 0.3 && !n.consume && !n.snob && !n.gang && !n.mugger && p.distanceTo(player.position) < 40) {
        n.state = 'idle'; n.t = 9; const kind = pick(['bier', 'bier', 'kippe', 'kippe', 'wurst']);
        n.consume = startConsume(kind, (m, f) => { if (m.distanceTo(player.position) < 30) for (let i = 0; i < 3; i++) puff(m.x + f.x * (0.2 + i * 0.12), m.y, m.z + f.z * (0.2 + i * 0.12), '#dddddd', 0.14, 0.5, 1.4); });
      }
    }
  } else if (n.role === 'crew' && biz.deal(n, dt)) {
    // verkauft gerade
  } else if (Math.hypot(p.x - n.spot.x, p.z - n.spot.z) > 1.5) {
    // zurück an den Stammplatz
    if (p.distanceTo(player.position) > 60) p.set(n.spot.x, 0, n.spot.z);
    else { n.yaw = Math.atan2(n.spot.x - p.x, n.spot.z - p.z); n.speed = 2; }
  } else n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z);
  if (n.speed) {
    n.walked = (n.walked || 0) + n.speed * dt;
    if (n.walked > 1.1) { n.walked = 0; const d = p.distanceTo(player.position); if (d < 11) ambience.footstep(p, 0.6, p); }
    const nx = p.x + Math.sin(n.yaw) * n.speed * dt, nz = p.z + Math.cos(n.yaw) * n.speed * dt;
    if (world.inWater(nx, nz)) n.yaw += Math.PI;
    else { p.x = nx; p.z = nz; }
    const bx = p.x, bz = p.z;
    world.collide(p, 0.4);
    if (n.state === 'walk' && Math.hypot(p.x - bx, p.z - bz) > 0.01) n.yaw += 1.6;
  }
  keepOut(n, p);
  n.obj.rotation.y = n.yaw;
  const far = p.distanceTo(player.position), u = n.obj.userData;
  n.obj.visible = far < Math.min(70, level.far);
  for (const e of u.eyes) e.visible = far < 12;
  u.mesh.castShadow = far < 18;
  if (n.state === 'fight') { n.consume = null; n.idle = 'Idle_Loop'; n.hook = n.role === 'bulle'; }
  // ferne Figuren nur jedes dritte Bild neu stellen, unsichtbare fast nie
  n.lag = (n.lag || 0) + dt;
  const every = !n.obj.visible ? 12 : far > 26 ? 3 : 1;
  if ((n.seq = (n.seq ?? (Math.random() * 12 | 0)) + 1) % every) return;
  animate(n.obj, n, n.lag); n.lag = 0;
}

// ---------- Springen ----------
function jump() {
  if (!running || menuOpen || P.ko || P.air) return;
  if (P.ride || P.car) return toast('Erst aussteigen.');
  standUp();
  P.air = true; P.vy = fx.koks > 0 ? 8.6 : 6.2; P.airTime = 0;
}

const crime = makeCrime({ npcs, player, world, say, toast, spawnNPC, P });
const biz = makeBiz({ missions: () => saga.list(), toVan: () => { closeMenu(); setRoute('pin', { x: VAN.x - 1, z: VAN.z + 4 }); toast('📍 Navi zu deinem Wohnwagen.'); },
  buyVan: () => { estate.van = true; world.refresh(Math.floor(VAN.x / CHUNK), Math.floor(VAN.z / CHUNK)); }, world, npcs, player, say, toast, spawnNPC, removeNPC, P, state: () => S, add: (k, v) => add(k, v), openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), addWanted: v => { wanted += v; }, story: { xp: v => story.xp(v) }, fade: t => fade(t) });
const saga = makeSaga({ scene, route: at => { closeMenu(); setRoute('pin', at); toast('📍 Navi ist an.'); }, npcs, player, say, toast, spawnNPC, removeNPC, P, state: () => S, openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), story: { xp: v => story.xp(v) }, save: () => save(), takeCar: () => { exitCar(); sellNearest(); }, ownCar: () => P.car === truck });
const story = makeStory({ saga: () => saga.marker(), npcs, player, scene, world, say, toast, sfx, spawnNPC, removeNPC, state: () => S, add: (k, v) => add(k, v), openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu() });
const under = makeUnderworld({ npcs, player, scene, world, say, toast, spawnNPC, removeNPC, animate, P, story, state: () => S, openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), addWanted: v => { wanted += v; }, dress: () => wear(S.outfit), gunRows: () => arms.shopRows('guns'), nearCar: () => !!((P.car && P.car !== truck) || nearParked()), sellCar: () => { const t = nearParked(); if (P.car === truck) exitCar(); else if (P.car) { exitCar(); return sellNearest(); } if (t) { world.takeCar(t); freeCar(t.car.mesh); return true; } return false; } });
const nearParked = () => world.loose.things.find(t => !t.car.mesh.userData.own && Math.hypot(t.x - player.position.x, t.z - player.position.z) < 14);
function sellNearest() { const t = nearParked(); if (!t) return false; world.takeCar(t); freeCar(t.car.mesh); return true; }

// ---------- Autos ----------
let stealing = 0;
function stealCar(t) {
  const parked = t.chunk === world.loose;
  if (!parked) {
    if (!stealing) {
      stealing = 1; P.action = 'Interact'; P.use = 1.4; P.yaw = Math.atan2(t.x - player.position.x, t.z - player.position.z);
      const quiet = S.gear.brech; if (quiet) play('metal_light'); else many('unlock', 3, 0.4);
      return later(quiet ? 0.6 : 1.3, () => { stealing = 0; if (P.ko || !t.chunk.things.includes(t)) return; enterCar(t); story.xp(8);
        if (Math.random() < (quiet ? 0.1 : 0.45)) alarm(); });
    }
    return;
  }
  enterCar(t);
}
function alarm() {
  many('car_horn', 4, 0.6, { vol: 0.8 }); wanted += 2.5; toast('🚨 Die Alarmanlage geht los!');
  if (Math.random() < 0.65) { const p = player.position, n = spawnNPC(p.x + 6, p.z + 6, 'owner'); n.state = 'fight'; n.target = P; n.brave = true; say(n.obj, L.alarm[0]); }
}
function enterCar(t) {
  standUp(); P.ride = false;
  const mesh = world.takeCar(t); scene.add(mesh); P.car = mesh; P.vel = 0; P.yaw = mesh.rotation.y;
  player.position.set(mesh.position.x, 0, mesh.position.z); play('car_start', { vol: 0.4 }); camDist = Math.max(camDist, 11);
}
function exitCar() {
  const mesh = P.car; if (!mesh) return;
  P.car = null; P.vel = 0; player.visible = true; rollCar(mesh, 0, 0, 1);
  mesh.position.set(player.position.x, height(player.position.x, player.position.z), player.position.z);
  player.position.x += Math.cos(P.yaw) * 2.2; player.position.z -= Math.sin(P.yaw) * 2.2;
  world.parkCar(mesh, P.yaw); world.collide(player.position, 0.45); if (mesh === truck) persist(); play('thud', { vol: 0.6 }); camDist = touch ? 8.5 : 8;
}

// ---------- Kampf und Schaden ----------
function punch() {
  if (!running || menuOpen || P.ko || P.cool > 0) return;
  if (P.ride || P.car) { P.cool = 0.5; play('car_horn', { vol: 0.5, rate: P.car ? 1 : 1.4 }); return; }
  standUp();
  if (arms.attack()) return;
  P.cool = fx.brause > 0 ? 0.2 : 0.38; P.punch = 0.3; P.hand = !P.hand; sfx.whoosh();
  const p = player.position;
  let best = null, bd = 2.4;
  for (const n of npcs) {
    if (n.ko || ['gf', 'crew', 'friend', 'mate', 'worker'].includes(n.role)) continue;
    const dx = n.obj.position.x - p.x, dz = n.obj.position.z - p.z, d = Math.hypot(dx, dz);
    const front = (dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw)) / (d || 1);
    if (d < bd && (front > 0.1 || d < 1.3)) { best = n; bd = d; }
  }
  if (!best) return;
  P.yaw = Math.atan2(best.obj.position.x - p.x, best.obj.position.z - p.z);
  P.hook = Math.random() < 0.4; best.hit = 0.4;
  under.hitBy(best); best.hp -= rnd(10, 17) * (S.gear.ring ? 1.35 : 1) * (S.high > 35 ? 1.35 : 1) * (fx.ana > 0 ? 2.2 : 1);
  sfx.hit(best.obj.position); wanted += best.foe ? 0.05 : best.gang || best.mugger ? 0.15 : 0.6; shake = 0.25;
  if (Math.random() < 0.5) say(best.obj, pick(L.ouch));
  const q = best.obj.position;
  puff(q.x, height(q.x, q.z) + 1.9, q.z, '#ffe04a', 0.45, 0.5, 0.35);
  q.x += Math.sin(P.yaw) * 0.45; q.z += Math.cos(P.yaw) * 0.45; world.collide(q, 0.4);
  if (best.hp <= 0) knockOut(best, true);
  else if (best.brave) { if (best.state !== 'fight') say(best.obj, pick(L.angry)); best.state = 'fight'; best.target = P; }
  else { best.state = 'flee'; best.t = 5; say(best.obj, pick(L.scared)); }
}
const arms = makeWeapons({ scene, camera, world, npcs, player, P, say, toast, spawnNPC, removeNPC, state: () => S, knockOut: (n, me) => knockOut(n, me), hurt: (d, n) => hurt(d, n), shake: v => { shake = v; }, route: (a, b) => crime.route(a, b), under: { hitBy: n => under.hitBy(n) },
  busted: text => { const q = nearest('police', player.position, moped.position); blackout(text, false, q ? { x: q.x, z: q.z + 6 } : { x: 22, z: 30 }); } });
function hurt(dmg, from) {
  if (P.ko) return;
  S.hp -= dmg * (fx.schmerz > 0 ? 0.35 : 1); shake = 0.35; standUp(); P.hit = 0.4;
  if (from && P.ride) { P.ride = false; }
  if (from && P.car) exitCar();
  flash('#ff2a2a');
  if (S.hp <= 0) {
    if (from?.role === 'bulle') { wanted = 0; const f = Math.min(S.money, 15); S.money -= f; blackout(`Krause hat dich verknackt. ${f} € Strafe.`, true); }
    else blackout('K.O.! Du wachst auf deinem Grundstück auf.', true);
  }
}
// kurze Schwarzblende mit Text
function fade(text) {
  closeMenu(); $('black').textContent = text; $('black').classList.add('on'); setTimeout(() => $('black').classList.remove('on'), 3200);
}
let flashT = 0;
function flash(c) { $('flash').style.background = c; flashT = 0.35; }
function blackout(msg, home, spot) {
  if (P.ko) return;
  exitCar(); P.ko = true; P.ride = false; standUp(); closeMenu();
  $('black').textContent = msg; $('black').classList.add('on');
  setTimeout(() => {
    if (spot) { player.position.set(spot.x, 0, spot.z); world.update(spot.x, spot.z, true); world.collide(player.position, 0.5); }
    else if (home) player.position.set(22, 0, 30);
    else {
      player.position.x += rnd(-90, 90); player.position.z += rnd(-90, 90);
      world.update(player.position.x, player.position.z, true);
      world.collide(player.position, 0.5);
    }
    if (!spot) S.money = Math.floor(S.money * 0.9); S.hp = 60; S.high = 0; S.food = Math.max(S.food, 35); S.drink = Math.max(S.drink, 35);
    for (const k in fx) fx[k] = 0;
    wanted = 0; for (const n of npcs) if (n.target === P) { n.state = 'idle'; n.target = null; }
    P.ko = false; $('black').classList.remove('on'); world.update(player.position.x, player.position.z, true);
  }, 2600);
}

// ---------- Konsum ----------
const fx = Object.fromEntries(Object.keys(DRUGS).map(k => [k, 0]));
// Wenn die Teile wirken, hören alle auf zu streiten
function calm() { wanted = 0; for (const n of [...npcs]) { if (n.role === 'bulle') removeNPC(n); else if (n.state === 'fight') { n.state = 'idle'; n.target = null; n.idle = 'Dance_Loop'; n.t = 8; } } }
function wearOff(k) {
  toast(`${DRUGS[k].i} ${DRUGS[k].n} lässt nach.`);
  if (k === 'koks') { add('food', -30); add('fun', -35); add('drink', -12); toast('Absturz. Riesenhunger und miese Laune.'); sfx.bad(); }
  if (k === 'brause') { add('fun', -30); add('food', -20); sfx.bad(); }
}
const timers = [];
const later = (t, fn) => timers.push({ t, fn });
function add(k, v) { S[k] = clamp(S[k] + v, 0, 100); }
// Betrunken wird man erst, wenn der Pegel voll ist
function booze(fill, kick) { add('drink', fill); if (S.drink >= 100) add('high', kick); }
function consume(id) {
  if (P.ko || !S.inv[id]) return;
  if (id === 'roh') return toast('Roh? Nee. Geh zu einem Grill.');
  if (P.consume) return toast('Eins nach dem anderen.');
  S.inv[id]--; prop.clear();
  P.consume = startConsume(id,
    (m, f) => { for (let i = 0; i < 6; i++) puff(m.x + f.x * (0.2 + i * 0.1), m.y + i * 0.02, m.z + f.z * (0.2 + i * 0.1), id === 'tuete' ? '#cfe8c4' : '#e4e4e4', 0.12 + i * 0.03, 0.5, 1.6); sfx.smoke(); },
    () => { sfx.eat(); const m = player.userData.mouth.getWorldPosition(new THREE.Vector3()); for (let i = 0; i < 3; i++) puff(m.x, m.y - 0.15, m.z, '#c99a5a', 0.06, -1.2, 0.5); });
  if (id === 'bier') { play('hiss', { vol: 0.5 }); booze(30, 11); add('fun', 9); later(0.9, sfx.drink); later(2.9, () => say(player, L.ahh[0], 'Du')); S.inv.leer = (S.inv.leer || 0) + 1; }
  if (id === 'korn') { booze(40, 30); add('fun', 14); later(0.9, sfx.drink); later(2.4, () => say(player, L.ahh[1], 'Du')); }
  if (id === 'schnaps') { under.consumed(); booze(45, 34); add('fun', 18); add('hp', -4); later(0.9, sfx.drink); later(2.4, () => say(player, L.ahh[1], 'Du')); }
  if (id === 'cola') { add('high', -20); add('hp', 4); later(0.9, sfx.drink); }
  if (id === 'wurst') { add('food', 40); add('hp', 18); add('fun', 6); }
  if (id === 'chips') { add('food', 18); add('drink', -6); }
  if (id === 'kippe') { add('fun', 10); add('hp', -2); }
  if (DRUGS[id]) {
    under.consumed(); fx[id] = DRUGS[id].sec; S.stats.drugs++; story.xp(4); sfx.trip(); toast(`${DRUGS[id].i} ${DRUGS[id].n}: ${DRUGS[id].d}`);
    if (id === 'tuete') { add('high', 18); add('fun', 22); }
    if (id === 'koks') { add('high', 16); add('fun', 30); add('food', 20); }
    if (id === 'brause') { add('high', 18); add('hp', -10); add('fun', 18); }
    if (id === 'pille') { add('high', 24); add('fun', 40); calm(); }
    if (id === 'pappe') { add('high', 22); add('fun', 45); }
    if (id === 'pilz') { add('high', 20); add('fun', 24); }
    if (id === 'schmerz') { add('high', 20); add('hp', 15); }
    if (id === 'ana') { add('high', 6); add('hp', -5); add('food', -10); }
  }
  if (S.high >= 100) blackout('Filmriss! Wo zur Hölle bist du?', false);
  else if (S.hp <= 0) blackout('Du bist umgekippt.', true);
}

// ---------- Benutzen ----------
const used = new Map(); // id -> Zeitpunkt, ab dem es wieder geht
let clock = 0, sitting = null;
function standUp() { if (sitting) { sitting = null; P.sit = false; } }
const LABEL = {
  forsale: ['🏷️', 'Kaufen'], stash: ['💰', 'Klauen'], hire: ['💼', 'Anheuern'], flirt: ['💘', 'Flirten'], gf: ['❤️', 'Schatzi'], puff: ['💋', 'Puff'], friend: ['🤝', 'Reden'], worker: ['💋', 'Freier'], grow: ['🌱', 'Anbau'], car: ['🚗', 'Klauen'], exit: ['🚗', 'Aussteigen'], pockets: ['👖', 'Taschen'], van: ['💋', 'Wagen'], mode: ['👕', 'Klamotten'], barber: ['💈', 'Friseur'], sell: ['💵', 'Verkaufen'], boss: ['🤝', 'Boss'], fence: ['♻️', 'Hehler'], loot: ['📦', 'Durchsuchen'],
  pet: ['🐶', 'Streicheln'], fridge: ['🧊', 'Kühlschrank'], tv: ['📺', 'Glotzen'],
  bottle: ['🍾', 'Flasche'], grill: ['🔥', 'Grillen'], kiosk: ['🏪', 'Kiosk'], sofa: ['🛋️', 'Sitzen'], trash: ['🗑️', 'Wühlen'],
  toilet: ['🚽', 'Dixi'], bed: ['🛏️', 'Pennen'], fire: ['♨️', 'Wärmen'], dealer: ['🕶️', 'Dealer'],
  moped: ['🛵', 'Fahren'], off: ['🛵', 'Absteigen'], stand: ['🧍', 'Aufstehen'], npc: ['💬', 'Quatschen'],
  tree: ['🪓', 'Hacken'], rock: ['⛏️', 'Klopfen'], scrap: ['🔧', 'Schrott'], store: ['🧱', 'Baumarkt'], gunshop: ['🔫', 'Waffen'], police: ['🚓', 'Wache'],
};
function target() {
  const p = player.position;
  if (sitting) return { type: 'stand' };
  if (P.car) return { type: 'exit' };
  if (P.ride) return { type: 'off' };
  let best = null, bd = 9;
  for (const c of world.near(p.x, p.z)) for (const t of c.things) {
    if ((used.get(t.id) || 0) > clock) continue;
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d < t.r && d < bd) { best = t; bd = d; }
  }
  if (Math.hypot(moped.position.x - p.x, moped.position.z - p.z) < Math.min(2, bd)) return { type: 'moped' };
  const pet = !best && life.nearPet(p);
  if (pet && pet.happy <= 0) best = { type: 'pet', a: pet };
  for (const n of npcs) {
    const d = n.obj.position.distanceTo(p);
    if (n.ko && n.lootable && d < 2.2) return { type: 'pockets', n };
    if ((n.offer || n.client) && d < 2.4 && !n.ko && n.state !== 'fight' && (!best || best.type === 'npc' || n.offer)) return { type: 'npc', n };
    if ((n.role === 'boss' || n.role === 'fence') && d < 2.8 && !n.ko && n.state !== 'fight') return { type: n.role, n };
    if (n.role === 'friend' && d < 3 && !n.ko) return { type: 'friend', n };
    if (n.role === 'worker' && d < 2.4 && !n.ko) return { type: 'worker', n };
    if (['mate', 'friend', 'worker'].includes(n.role)) continue;
    const own = (!best || best.type === 'npc') && d < 2.2 && !n.ko && n.state !== 'fight' && biz.actionFor(n);
    if (own) return { type: own, n };
    if ((!best || best.type === 'npc') && under.canSell(n) && d < 2 && !n.ko && n.state !== 'fight') return { type: 'sell', n };
    if (n.role === 'dealer' && d < 2.6 && !n.ko && n.state !== 'fight') return { type: 'dealer', n };
    if (!best && d < 2 && !n.ko && n.state !== 'fight') best = { type: 'npc', n };
  }
  return best;
}
function act() {
  if (!running || menuOpen || P.ko) return;
  const t = target(); if (!t) return;
  switch (t.type) {
    case 'grow': {
      const b = t.p, g = GROW[b.t], sup = SUPPLY[g.need];
      if (b.g === undefined) {
        if ((S.supply[g.need] || 0) < g.n) { toast(`Dir fehlt ${g.n}× ${sup.n}. Gibt's im Baumarkt.`); break; }
        S.supply[g.need] -= g.n; b.g = g.time; play(b.t === 'brenner' ? 'pour' : 'paper'); toast(`${PIECES[b.t].i} Läuft. Fertig in ${Math.round(g.time / 60 * 10) / 10} Minuten.`);
      } else if (b.g > 0) { toast(`Noch ${Math.ceil(b.g)} Sekunden.`); break; }
      else {
        S.inv[g.out] = (S.inv[g.out] || 0) + g.yield; S.stats.brewed = (S.stats.brewed || 0) + 1; if (S.stats.brewed === 1) toast('👥 Eigene Ware! Jetzt kannst du Leute mit 💼 anheuern.'); delete b.g; story.xp(10); play(b.t === 'brenner' ? 'clink' : 'paper'); toast(`${ITEMS[g.out].i} Geerntet: ${g.yield}× ${ITEMS[g.out].n}`);
      }
      P.action = 'PickUp_Table'; P.use = 1; plot.rebuild(S.build, PAINTS[S.paint]); save(); break;
    }
    case 'car': stealCar(t); break;
    case 'pockets': P.yaw = Math.atan2(t.n.obj.position.x - player.position.x, t.n.obj.position.z - player.position.z); searchPockets(t.n); break;
    case 'hire': biz.hireMenu(t.n); break;
    case 'flirt': biz.flirtMenu(t.n); break;
    case 'gf': t.n.yaw = Math.atan2(player.position.x - t.n.obj.position.x, player.position.z - t.n.obj.position.z); biz.gfMenu(t.n); break;
    case 'puff': biz.puffMenu(); break;
    case 'van': biz.crewMenu(); break;
    case 'forsale': buyLot(); break;
    case 'friend': saga.talk(t.n); break;
    case 'worker': t.n.yaw = Math.atan2(player.position.x - t.n.obj.position.x, player.position.z - t.n.obj.position.z); biz.workerMenu(t.n); break;
    case 'exit': exitCar(); break;
    case 'mode': case 'barber': openTailor(t.type, t); break;
    case 'sell': under.sell(t.n); break;
    case 'boss': play('lever', { vol: 0.4 }); if (S.gang?.id !== t.n.spot.gang) say(t.n.obj, L.boss[0]); else say(t.n.obj, L.boss[S.gang.debt ? 3 : 1]); under.bossMenu(t.n.spot.gang); break;
    case 'fence': say(t.n.obj, pick(L.fence)); under.fenceMenu(); break;
    case 'pet': { const a = t.a; a.happy = 3; P.yaw = Math.atan2(a.obj.position.x - player.position.x, a.obj.position.z - player.position.z); P.action = 'PickUp_Table'; P.use = 1.2; add('fun', 6); play(a.kind === 'dog' ? 'dog_bark' : 'cat_meow', { at: a.obj.position }); for (let i = 0; i < 4; i++) puff(a.obj.position.x, 1 + i * 0.2, a.obj.position.z, '#ff6a9a', 0.14, 0.9, 1); toast(a.kind === 'dog' ? 'Guter Hund! Er liebt dich. Als Einziger.' : 'Die Katze duldet dich. Kurz.'); break; }
    case 'stash': case 'loot': {
      used.set(t.id, clock + 240); P.action = 'PickUp_Table'; P.use = 1; story.xp(6);
      play('wood', { vol: 0.5 }); play('paper', { delay: 0.25 });
      const k = Math.random();
      if (t.type === 'stash' && k < 0.55) { const m = 3 + (Math.random() * 14 | 0); S.money += m; sfx.coin(); toast(`💰 ${m} € aus der Schublade`); }
      else if (k < 0.7) { const r = pick(['holz', 'stein', 'schrott']), m = 3 + (Math.random() * 5 | 0); S.res[r] += m; sfx.coin(); toast(`${RES[r].i} ${m} ${RES[r].n} eingesackt`); }
      else if (k < 0.82) { const d = pick(Object.keys(DRUGS)); S.inv[d] = (S.inv[d] || 0) + 1; sfx.coin(); toast(`${DRUGS[d].i} ${DRUGS[d].n} gefunden`); }
      else toast('Nur alte Socken.');
      if (Math.random() < 0.55) { const g = pick(t.type === 'stash' ? ['schmuck', 'handy', 'handy'] : ['radio', 'tv', 'kupfer', 'kupfer']); S.goods[g] = (S.goods[g] || 0) + 1; later(0.7, () => toast(`${GOODS[g].i} ${GOODS[g].n} für den Hehler`)); }
      crime.steal(); break;
    }
    case 'fridge': {
      used.set(t.id, clock + 120); P.action = 'Interact'; P.use = 1;
      play('lever', { vol: 0.6 }); play('thud', { vol: 0.35, delay: 0.1 }); many('clink', 2, 0.18, { delay: 0.3, vol: 0.4 }); play('thud', { vol: 0.5, delay: 1.1 });
      const got = pick(['bier', 'bier', 'cola', 'roh', 'chips']); S.inv[got] = (S.inv[got] || 0) + 1; sfx.coin();
      if (t.own) toast(`Aus deinem Kühlschrank: ${ITEMS[got].i} ${ITEMS[got].n}`);
      else {
        toast(`Geklaut: ${ITEMS[got].i} ${ITEMS[got].n}`); story.xp(4); crime.steal();
      }
      break;
    }
    case 'tv': used.set(t.id, clock + 30); add('fun', 14); play('lever', { vol: 0.5 }); toast(pick(['Verkaufssender: Messerblock nur heute 19,99.', 'Talkshow: „Mein Nachbar grillt mein Sofa!“', 'Autorennen. Du fieberst mit.', 'Testbild. Irgendwie beruhigend.'])); break;
    case 'tree': gather(t, 'holz', 'TreeChopping_Loop'); break;
    case 'rock': gather(t, 'stein', 'TreeChopping_Loop'); break;
    case 'scrap': gather(t, 'schrott', 'Interact'); break;
    case 'store': openStore(); break;
    case 'police': openPolice(); break;
    case 'gunshop': openGuns(); break;
    case 'bottle': play('glass'); story.xp(1); P.action = 'PickUp_Table'; P.use = 0.9; used.set(t.id, clock + 180); t.mesh.visible = false; S.inv.leer = (S.inv.leer || 0) + 1; S.stats.bottles++; toast(`Pfandflasche! (${S.inv.leer} im Beutel)`); break;
    case 'trash': {
      used.set(t.id, clock + 90); P.action = 'PickUp_Table'; P.use = 1.1;
      play('plastic'); play('paper', { delay: 0.3 }); play('tin', { delay: 0.6, vol: 0.4 });
      const k = Math.random();
      if (k < 0.3) { const n = 1 + (Math.random() * 3 | 0); S.inv.leer = (S.inv.leer || 0) + n; S.stats.bottles += n; toast(`${n} Pfandflaschen im Müll. Jackpot.`); }
      else if (k < 0.45) { S.inv.kippe = (S.inv.kippe || 0) + 2; toast('Zwei halbe Kippen. Noch gut!'); }
      else if (k < 0.6) { const m = 1 + (Math.random() * 8 | 0); S.money += m; toast(`${m} € zwischen Kaffeefiltern.`); }
      else if (k < 0.72) { add('food', 18); add('hp', -6); sfx.eat(); toast('Halben Döner gefunden und gegessen. Mutig.'); }
      else if (k < 0.8) { add('hp', -8); sfx.bad(); toast('Ein Waschbär hat dich gebissen!'); if (S.hp <= 0) blackout('Vom Waschbär besiegt.', true); }
      else toast('Nur Windeln und Werbung.');
      break;
    }
    case 'sofa': play('thud', { vol: 0.5 }); sitting = t; P.sit = true; player.position.set(t.x, 0, t.z); P.yaw = t.yaw ?? (t.face > 0 ? 0 : Math.PI) + (t.rot || 0); toast('Füße hoch. Du erholst dich.'); break;
    case 'stand': standUp(); break;
    case 'grill': if (S.inv.roh > 0) { P.action = 'Interact'; P.use = 1.5; openGrill(); } else toast('Keine rohe Wurst. Kauf welche am Kiosk.'); break;
    case 'kiosk': play('clink', { vol: 0.5 }); openShop(); break;
    case 'dealer': say(t.n.obj, pick(L.dealer)); openDealer(t.n.spot); break;
    case 'toilet': used.set(t.id, clock + 40); add('fun', 5); add('high', -8); play('toilet'); toast(pick(['Du willst nicht wissen, wie es da drin aussah.', 'Erleichtert. Kein Klopapier.'])); break;
    case 'fire': add('fun', 8); used.set(t.id, clock + 20); toast('Schön warm. Riecht nach verbranntem Reifen.'); break;
    case 'bed': S.hp = 100; add('high', -100); add('food', -12); add('drink', -10); for (const k in fx) fx[k] = 0; day = 0.3; wanted = 0; grow(120); flash('#000000'); flashT = 1.2; toast('Ausgeschlafen. Spielstand gespeichert.'); save(); break;
    case 'moped': P.ride = true; play('car_start', { vol: 0.25, rate: 1.5 }); break;
    case 'off': P.ride = false; P.sit = false; later(0, persist); moped.position.set(player.position.x, 0, player.position.z); player.position.x += Math.cos(P.yaw) * 1.1; player.position.z -= Math.sin(P.yaw) * 1.1; world.collide(player.position, 0.45); break;
    case 'npc': {
      if (story.deliver(t.n) || story.talk(t.n)) break;
      t.n.yaw = Math.atan2(player.position.x - t.n.obj.position.x, player.position.z - t.n.obj.position.z); t.n.state = 'idle'; t.n.t = 4;
      if (Math.random() < 0.25 && S.inv.kippe > 0) { S.inv.kippe--; S.money += 2; say(t.n.obj, L.kippe[0]); }
      else if (Math.random() < 0.2) { S.inv.bier = (S.inv.bier || 0) + 1; say(t.n.obj, L.gift[0]); }
      else say(t.n.obj, pick(t.n.snob ? L.snob : t.n.homeless ? L.homeless : t.n.gang ? L.gangchat : L.chat));
      add('fun', 3);
    }
  }
}

// ---------- Fahren: Gas, Bremse, lenken mit dem linken Daumen ----------
const pedal = { gas: false, brake: false };
function drive(dt, steer) {
  const p = player.position, car = !!P.car;
  const gas = !menuOpen && !P.ko && (pedal.gas || keys.KeyW || keys.ArrowUp), brake = !menuOpen && !P.ko && (pedal.brake || keys.KeyS || keys.ArrowDown);
  let max = car ? 21 : 15;
  if (fx.brause > 0) max *= 1.3; if (world.inWater(p.x, p.z)) max *= 0.45;
  let v = P.vel || 0;
  if (brake) v = v > 0.3 ? Math.max(0, v - 30 * dt) : Math.max(-5, v - 7 * dt); // aus dem Stand: rückwärts
  else if (gas) v += (max - v) * Math.min(1, dt * (car ? 0.9 : 1.4));
  else v *= Math.max(0, 1 - dt * 0.9);
  if (Math.abs(v) < 0.05) v = 0;
  if (S.high > 30) steer += Math.sin(clock * 2.3) * (S.high - 30) / 140;
  P.yaw -= clamp(steer, -1, 1) * clamp(v / 6, -1, 1) * (car ? 1.8 : 2.4) * dt;
  p.x += Math.sin(P.yaw) * v * dt; p.z += Math.cos(P.yaw) * v * dt; S.stats.dist += Math.abs(v) * dt;
  const wx = p.x, wz = p.z, sp = Math.abs(v);
  world.collide(p, car ? 1.3 : 0.7);
  if (sp > 8 && Math.hypot(p.x - wx, p.z - wz) > sp * dt * 0.5) { play('crash', { vol: Math.min(1, sp / 16) }); shake = 0.4; v = 0; }
  P.vel = v; P.roll = sp; P.steer = clamp(steer, -1, 1);
  if (sp > 2) {
    if (Math.random() < dt * 7) puff(p.x - Math.sin(P.yaw) * (car ? 2.3 : 1), height(p.x, p.z) + 0.4, p.z - Math.cos(P.yaw) * (car ? 2.3 : 1), '#888888', 0.3, 0.6, 0.8);
    for (const n of [...npcs]) if (!n.ko && n.role !== 'biker' && !companion(n) && n.obj.position.distanceTo(p) < (car ? 2 : 1.2) && sp > 6) { sfx.hit(n.obj.position); wanted += 1.5; if (car) { shake = 0.25; runOver(n); } else knockOut(n, true); }
  }
  if (look.id === null && opt.follow !== 0) camYaw += Math.atan2(Math.sin(P.yaw - camYaw), Math.cos(P.yaw - camYaw)) * dt * 2.2;
}
for (const [id, key] of [['bGas', 'gas'], ['bBrake', 'brake']]) {
  const el = $(id), set = v => { pedal[key] = v; el.classList.toggle('on', v); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); set(true); try { el.setPointerCapture(e.pointerId); } catch { /* egal */ } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => set(false));
}

// ---------- Anbau ----------
function grow(dt) {
  let changed = false;
  for (const b of S.build) if (b.g > 0) {
    const before = stage(b); b.g = Math.max(0, b.g - dt);
    if (stage(b) !== before) { changed = true; if (b.g === 0) toast(`${PIECES[b.t].i} ${PIECES[b.t].n} ist fertig!`); }
  }
  if (changed) plot.rebuild(S.build, PAINTS[S.paint]);
  rentT += dt;
  if (rentT >= 60) {
    rentT = 0;
    const sum = S.build.reduce((v, b) => v + (PIECES[b.t]?.income || 0), 0);
    if (sum) { S.money += sum; sfx.coin(); toast(`💰 Einnahmen aus deinem Imperium: ${sum} €`); }
  }
}
let rentT = 0;

// ---------- Sammeln ----------
const hits = new Map();
function gather(t, res, action) {
  if (P.use > 0) return;
  P.yaw = Math.atan2(t.x - player.position.x, t.z - player.position.z);
  P.action = action; P.use = 1; holdProp('axt', 1.1); shake = 0.15;
  const snd = res === 'holz' ? 'chop' : res === 'stein' ? 'mining' : 'wrench';
  many(snd, 2, 0.45, { delay: 0.15 }); if (res === 'schrott') play('metal', { delay: 0.6, vol: 0.5 });
  const got = 2 + (Math.random() * 3 | 0);
  S.res[res] += got; add('food', -0.4); story.xp(1);
  puff(t.x, height(t.x, t.z) + 1.4, t.z, res === 'holz' ? '#c79a5e' : '#b8b4aa', 0.5, 0.8, 0.7);
  toast(`+${got} ${RES[res].i} ${RES[res].n} (${S.res[res]})`);
  const n = (hits.get(t.id) || 0) + 1; hits.set(t.id, n);
  if (n >= 4) { hits.delete(t.id); used.set(t.id, clock + 90); toast('Hier ist erst mal nichts mehr zu holen.'); }
}

// ---------- Bauen ----------
let building = null; // { t, r, del }
// In welcher Baufläche stehst du? (-1: keine, die dir gehört)
const areaAt = () => {
  const p = player.position;
  return AREAS.findIndex((A, g) => (g > 0 || S.lot) && p.x > A.x - 2 && p.x < A.x + A.nx * PLOT.cell + 2 && p.z > A.z - 2 && p.z < A.z + A.nz * PLOT.cell + 2);
};
const onPlot = () => areaAt() >= 0;
// ---------- Einrichten im eigenen Wohnwagen ----------
const atHome = () => !!world.roomAt(player.position.x, player.position.z)?.home;
const STYLE = { '🎨 Wände': ['w', WALLS], '🟫 Boden': ['f', FLOORS], '🏠 Außenfarbe': ['o', OUTSIDE] };
const HOME_CATS = [...Object.keys(FURN_CATS), ...Object.keys(STYLE)];
function indoorPalette() {
  $('cats').innerHTML = HOME_CATS.map(c => `<button data-cat="${c}" class="${c === building.cat ? 'on' : ''}">${c}</button>`).join('');
  const st = STYLE[building.cat], h = S.home;
  $('palette').innerHTML = st ? st[1].map((v, i) => {
    const [kind] = st, on = h[kind === 'w' ? 'wall' : kind === 'f' ? 'floor' : 'paint'] === i, price = kind === 'o' ? 20 : v.p, have = h.own.includes(kind + i) || !price || i === 0;
    return `<button data-style="${kind}:${i}" class="${on ? 'on' : ''}"><span style="color:${kind === 'o' ? v : v.c || '#d9d3c0'}">⬤</span>${kind === 'o' ? 'Farbe ' + (i + 1) : v.n}<small>${on ? 'aktiv' : have ? 'gehört dir' : price + '€'}</small></button>`;
  }).join('') : FURN_CATS[building.cat].split(' ').map(k => `<button data-piece="${k}"><span>${FURN[k].i}</span>${FURN[k].n}<small>${h.store[k] ? 'im Lager: ' + h.store[k] : FURN[k].p + '€'}</small></button>`).join('');
}
function applyStyle(code) {
  const [kind, n] = code.split(':'), i = +n, h = S.home, price = kind === 'o' ? 20 : (kind === 'w' ? WALLS : FLOORS)[i].p, key = kind === 'w' ? 'wall' : kind === 'f' ? 'floor' : 'paint';
  if (h[key] === i) return;
  if (i && price && !h.own.includes(code.replace(':', ''))) {
    if (S.money < price) { sfx.bad(); return toast(`Kostet ${price} €. So viel hast du nicht.`); }
    S.money -= price; h.own.push(code.replace(':', '')); sfx.coin();
  }
  h[key] = i; play('paper'); world.refresh(0, 0); save(); indoorPalette(); $('bDel').classList.remove('on');
}
const newItem = () => placeAt(building.t, player.position, P.yaw, building.r);
function victimHome() {
  const x = player.position.x - HOME.x + Math.sin(P.yaw) * 1.0, z = player.position.z - HOME.z + Math.cos(P.yaw) * 1.0;
  let best = -1, bd = 1.9;
  S.home.items.forEach((o, n) => { const d = Math.hypot(o.x - x, o.z - z) + (FURN[o.t].flat ? 0.6 : 0); if (d < bd) { bd = d; best = n; } });
  return best;
}
function placeHome() {
  const h = S.home;
  if (STYLE[building.cat]) return toast('Einfach oben antippen.');
  if (building.del) {
    const n = victimHome(); if (n < 0) return toast('Da steht nichts zum Einpacken.');
    const [gone] = h.items.splice(n, 1);
    h.store[gone.t] = (h.store[gone.t] || 0) + 1; toast(`${FURN[gone.t].n} ins Lager gepackt.`); play('wood');
  } else {
    const it = newItem(), why = whyNot(it, h.items, player.position), stored = h.store[it.t] > 0;
    if (why) { sfx.bad(); return toast(why); }
    if (!stored && S.money < FURN[it.t].p) { sfx.bad(); return toast(`Kostet ${FURN[it.t].p} €. So viel hast du nicht.`); }
    if (stored) h.store[it.t]--; else { S.money -= FURN[it.t].p; story.xp(3); sfx.coin(); }
    h.items.push(it); play('plank', { vol: 0.6 }); P.action = 'Interact'; P.use = 0.6;
  }
  indoor3d.ghostKey = '-'; indoor3d.rebuild(h.items); indoorPalette(); markPiece(); save();
}
const worth = k => k === 'geld' ? S.money : S.res[k];
const pay = (k, v) => { if (k === 'geld') S.money += v; else S.res[k] += v; };
const costText = c => Object.entries(c).map(([k, v]) => `${v}${k === 'geld' ? '€' : RES[k].i}`).join(' ') || 'gratis';
function startBuild() {
  const a = areaAt(), home = atHome();
  if (!running || menuOpen || P.ko || P.ride || (a < 0 && !home)) return;
  standUp();
  if (home) {
    building = { indoor: true, t: 'sofa', cat: HOME_CATS[0], r: 0, del: false, at: performance.now() };
    document.body.classList.add('building'); $('bPaint').hidden = true; fillPalette(); return markPiece();
  }
  $('bPaint').hidden = false;
  building = { t: 'wand', cat: Object.keys(CATS)[0], a, r: 0, del: false, at: performance.now() }; camPitch = Math.max(camPitch, 0.75); camDist = Math.max(camDist, 11); camYaw = P.yaw;
  document.body.classList.add('building'); plot.outline(a);
  fillPalette();
  markPiece();
}
function fillPalette() {
  if (building.indoor) { indoorPalette(); $('palette').scrollLeft = 0; return; }
  $('cats').innerHTML = Object.keys(CATS).map(c => `<button data-cat="${c}" class="${c === building.cat ? 'on' : ''}">${c}</button>`).join('');
  $('palette').innerHTML = CATS[building.cat].split(' ').filter(k => (PIECES[k].lv || 1) <= levelOf(S.xp).lvl).map(k => { const p = PIECES[k]; return `<button data-piece="${k}"><span>${p.i}</span>${p.n}<small>${costText(p.cost)}</small></button>`; }).join('');
  $('palette').scrollLeft = 0;
}
$('cats').addEventListener('click', e => { const c = e.target.closest('button')?.dataset.cat; if (!c || !building) return; building.cat = c; building.del = false; building.t = building.indoor ? FURN_CATS[c]?.split(' ')[0] || building.t : CATS[c].split(' ')[0]; fillPalette(); markPiece(); });
function stopBuild() { building = null; document.body.classList.remove('building'); plot.preview(null); plot.outline(null); indoor3d.preview(null); save(); }
function markPiece() {
  for (const b of $('palette').children) b.classList.toggle('on', !building.del && b.dataset.piece === building.t);
  $('bDel').classList.toggle('on', building.del);
  $('bDel').textContent = building.indoor ? '📦 Einpacken' : '⛏️ Abriss';
  $('bPlace').textContent = building.del ? (building.indoor ? '📦 Einpacken' : '💥 Abreißen') : '✅ Hinstellen';
}
// Das Feld vor der Figur
function spot() {
  const p = player.position, t = building.t, A = AREAS[building.a], [w, h] = pieceSize(t, building.r);
  const d = BIG[t] ? 6 : PIECES[t].slot !== 'obj' ? 1.6 : 2.4;
  const x = p.x + Math.sin(P.yaw) * d, z = p.z + Math.cos(P.yaw) * d;
  let i = Math.round((x - A.x) / PLOT.cell - w / 2), j = Math.round((z - A.z) / PLOT.cell - h / 2);
  // wer am Rand steht, baut auf dem letzten Feld statt ins Leere
  const near = Math.max(A.x - x, x - A.x - A.nx * PLOT.cell, A.z - z, z - A.z - A.nz * PLOT.cell) < 4;
  if (near) { i = clamp(i, 0, A.nx - w); j = clamp(j, 0, A.nz - h); }
  return { t, a: building.a, r: building.r, i, j };
}
function check(s) {
  if (!inside(s)) return 'Das ist nicht mehr dein Grundstück.';
  const taken = new Set(S.build.flatMap(cellKeys));
  if (cellKeys(s).some(k => taken.has(k))) return 'Da steht schon was.';
  if (s.t === 'trailer' && S.build.some(p => p.t === 'trailer')) return 'Du hast schon einen Wohnwagen gebaut. Erst abreißen.';
  for (const [k, v] of Object.entries(PIECES[s.t].cost)) if (worth(k) < v) return k === 'geld' ? 'Dir fehlt Geld.' : `Dir fehlt ${RES[k].n}. Sammeln oder ab zum Baumarkt.`;
  return '';
}
// Was würde der Abriss treffen? Erst das gewählte Feld, dann die Nachbarn
function victim() {
  const p = player.position, x = p.x + Math.sin(P.yaw) * 1.6, z = p.z + Math.cos(P.yaw) * 1.6;
  let best = -1, bd = 2.6;
  S.build.forEach((b, n) => {
    if ((b.a || 0) !== building.a) return;
    let [bx, bz] = pieceCentre(b);
    if (PIECES[b.t].slot === 'wall') { const o = [[0, -1], [-1, 0], [0, 1], [1, 0]][b.r]; bx += o[0] * PLOT.cell / 2; bz += o[1] * PLOT.cell / 2; }
    let d = Math.hypot(bx - x, bz - z) - (BIG[b.t] ? 3 : 0);
    if (PIECES[b.t].slot === 'floor') d += 1; // Boden zuletzt
    if (d < bd) { bd = d; best = n; }
  });
  return best;
}
function place() {
  if (!building) return;
  if (building.indoor) return placeHome();
  if (building.del) {
    const n = victim(); if (n < 0) return toast('Da ist nichts zum Abreißen.');
    const [gone] = S.build.splice(n, 1);
    for (const [k, v] of Object.entries(PIECES[gone.t].cost)) pay(k, Math.ceil(v / 2));
    toast(`${PIECES[gone.t].n} abgerissen.`);
  } else {
    const s = spot(), why = check(s);
    if (why) { sfx.bad(); return toast(why); }
    for (const [k, v] of Object.entries(PIECES[s.t].cost)) pay(k, -v);
    story.xp(3); S.build.push(s); P.action = 'Interact'; P.use = 0.6; holdProp('axt', 0.7);
  }
  if (building.del) { play('plank'); play('wood', { delay: 0.2 }); } else { many('hammer', 3, 0.22); play('plank', { delay: 0.65, vol: 0.6 }); }
  plot.ghostKey = '-'; plot.rebuild(S.build, PAINTS[S.paint]); save();
}
function updateBuild() {
  plot.update(player.position.x, player.position.z);
  if (!building) return;
  if (building.indoor) {
    if (!atHome() || P.ko) return stopBuild();
    if (STYLE[building.cat]) return indoor3d.preview(null);
    if (building.del) { const n = victimHome(); return indoor3d.preview(n < 0 ? null : S.home.items[n], false); }
    const it = newItem(); return indoor3d.preview(it, !whyNot(it, S.home.items, player.position));
  }
  const A = AREAS[building.a], q = player.position;
  const far = Math.max(A.x - q.x, q.x - A.x - A.nx * PLOT.cell, A.z - q.z, q.z - A.z - A.nz * PLOT.cell);
  if (far > 15 || P.ko) return stopBuild();
  if (building.del) {
    const n = victim(); plot.preview(n < 0 ? null : S.build[n], false);
  } else { const s = spot(); plot.preview(s, !check(s)); }
}
// Grundstück nebenan kaufen (zweimal drücken)
const LOT_PRICE = 800;
let lotAsk = 0;
function buyLot() {
  if (S.money < LOT_PRICE) { sfx.bad(); return toast(`Das Grundstück kostet ${LOT_PRICE} €. Dir fehlen noch ${LOT_PRICE - S.money} €.`); }
  if (performance.now() - lotAsk > 5000) { lotAsk = performance.now(); return toast(`Grundstück für ${LOT_PRICE} € kaufen? Nochmal drücken.`); }
  S.money -= LOT_PRICE; S.lot = estate.lot = true; sfx.coin(); story.xp(60); world.refresh(Math.floor(PLOT.x / CHUNK), Math.floor(PLOT.z / CHUNK)); save();
  toast('🏗️ Gehört dir! Hier kannst du jetzt dein Imperium bauen.');
}
function paintTrailer() {
  if (S.money < 5) return toast('Farbe kostet 5 €.');
  S.money -= 5; S.paint = (S.paint + 1) % PAINTS.length; sfx.coin(); plot.rebuild(S.build, PAINTS[S.paint]); save();
}

// ---------- Baumarkt und Wache ----------
function openGuns() { openMenu('🔫 Waffenladen „Big Buck Guns“', `<p>Dein Geld: <b>${S.money} €</b></p>` + arms.shopRows('all')); }

function openStore() {
  openMenu('🧱 Baumarkt „Hammer-Horst“', `<p>Dein Geld: <b>${S.money} €</b></p><p><b>Nahkampf</b></p>${arms.shopRows('hardware')}<p><b>Material</b></p>` + Object.entries(RES).map(([k, r]) =>
    `<div class="row"><span class="ico">${r.i}</span><span class="grow"><b>10 × ${r.n}</b><small>Du hast ${S.res[k]}</small></span><button data-res="${k}" ${S.money < r.p * 5 ? 'disabled' : ''}>${r.p * 5} €</button></div>`).join('') + '<p><b>Gartenecke</b></p>' + Object.entries(SUPPLY).map(([k, r]) =>
    `<div class="row"><span class="ico">${r.i}</span><span class="grow"><b>${r.n}</b><small>Du hast ${S.supply[k] || 0}</small></span><button data-supply="${k}" ${S.money < r.p ? 'disabled' : ''}>${r.p} €</button></div>`).join(''));
}
function openPolice() {
  const fine = Math.ceil(wanted) * 4;
  openMenu('🚓 Wache', wanted >= 1
    ? `<p>„Die Nachbarn haben sich beschwert.“ Bußgeld: <b>${fine} €</b></p><p><button data-fine="${fine}" ${S.money < fine ? 'disabled' : ''}>Bezahlen</button></p>`
    : '<p>„Gegen dich liegt nichts vor. Heute. Raus jetzt.“</p>');
}

// ---------- Klamottenladen ----------
const BASE = { skin: '#e0a57a', hair: '#5a3618', build: 'belly', beard: true };
function dress() {
  const look = { ...myLook(), ...(S.gang && { ...UNIFORM[S.gang.id], hat: null, print: null, tie: null, sleeves: null, pattern: null, legPattern: null, legStripe: null, boots: false }) };
  const fresh2 = makeCharacter(look);
  disposeCharacter(player); player.clear();
  player.add(...fresh2.children); player.userData = fresh2.userData; player.userData.voice = 'm1'; player.userData.pitch = 0.92;
  player.userData.hand.add(prop); P.consume = null;
}
// Komplett-Look aus dem Laden: ersetzt die Klamotten, Frisur, Bart und Farbe bleiben
const setLook = o => { const x = { ...o.look, hat: ['cap', 'hat'].includes(o.look.style) ? o.look.style : null }; delete x.style; return x; };
function myLook() {
  const l = { ...BASE, style: 'mullet', ...(S.look || OUTFITS[S.outfit || 0].look) };
  if (l.style === 'cap' || l.style === 'hat') { l.hat = l.style; l.style = 'short'; }
  return l;
}
function wear(i) {
  const old = myLook();
  S.outfit = i; S.look = { ...BASE, style: old.style, hair: old.hair, beard: old.beard, ...setLook(OUTFITS[i]) };
  dress();
}
// gute Gegend (Ort) oder miese (Obdachlosenlager): davon hängt ab, was es gibt
let shop = { kind: 'mode', fine: false }, shopCat = 'sets';
const shelves = () => shop.kind === 'barber' ? BARBER : WARD;
const stock = () => shelves()[shopCat].items.filter(o => sells(o, shop.fine));
function openTailor(kind, pos) {
  const fine = regionOf(Math.floor(pos.x / CHUNK), Math.floor(pos.z / CHUNK)).type === 'town';
  shop = { kind, fine }; shopCat = kind === 'barber' ? 'cut' : 'sets'; showShop();
}
function showShop() {
  const [icon, name, motto] = SHOPS[shop.kind][shop.fine ? 'fine' : 'cheap'], look = myLook();
  const tabs = [...(shop.kind === 'mode' ? [['sets', '✨ Komplett']] : []), ...Object.entries(shelves()).map(([k, v]) => [k, v.n])];
  const row = (color, label, on, have, p, data, mine = shop.kind === 'barber' ? 'gratis' : 'gehört dir') => `<div class="row"><span class="ico" style="color:${color}">⬤</span><span class="grow"><b>${label}</b><small>${on ? 'trägst du gerade' : have ? mine : 'neu'}</small></span><button ${data} ${on || !have && S.money < p ? 'disabled' : ''}>${have ? (shop.kind === 'barber' ? 'Nehmen' : 'Anziehen') : p + ' €'}</button></div>`;
  const rows = shopCat === 'sets'
    ? OUTFITS.map((o, i) => ({ o, i })).filter(({ o, i }) => S.owned?.[i] || (shop.fine ? i !== 1 : i < 3)).map(({ o, i }) => row(o.look.shirt, o.n, wears(look, { look: setLook(o) }), S.owned?.[i] || i === 0, o.p, `data-wear="${i}"`))
    // beim Friseur zahlt man jeden Schnitt, Klamotten gehören einem danach
    : stock().map((o, i) => row(o.c, o.n, wears(look, o), shop.kind === 'barber' ? !o.p : !o.p || S.wardrobe?.[shopCat + ':' + o.n], o.p, `data-cloth="${i}"`));
  openMenu(`${icon} ${name}`, `<p><i>${motto}</i><br>Dein Geld: <b>${S.money} €</b></p><div class="tabs">${tabs.map(([k, n]) => `<button data-mcat="${k}" class="${k === shopCat ? 'on' : ''}">${n}</button>`).join('')}</div>` + rows.join(''));
}
function buyCloth(i) {
  const o = stock()[i]; if (!o) return;
  const key = shopCat + ':' + o.n, barber = shop.kind === 'barber';
  if (o.p && (barber || !S.wardrobe?.[key])) {
    if (S.money < o.p) return;
    S.money -= o.p; if (!barber) (S.wardrobe = S.wardrobe || {})[key] = 1; sfx.coin();
  }
  const look = myLook();
  if (barber && o.look.style && look.hat) toast('Mütze auf: die neue Frisur siehst du erst ohne.');
  S.look = { ...look, ...o.look };
  play('zipper', { vol: 0.4, rate: barber ? 1.5 : 1 }); dress(); save();
  if (S.gang && !barber) toast('Solange du in der Gang bist, trägst du deren Kluft.');
}

// ---------- Große Karte ----------
const bigMap = new BigMap($('bigmap'), $('bigcanvas'), () => ({ player: player.position, yaw: P.yaw, moped: moped.position, truck: truck.position, mark: story.marker(), route: route?.pts, shapes: (cx, cz) => world.chunks.get(cx + ',' + cz)?.map || [] }));
$('legend').innerHTML = '<button data-goal="">✖ Route aus</button>' + Object.entries(GOALS).map(([k, g]) => `<button data-goal="${k}">${g[0]} ${g[1]}</button>`).join('');

// ---------- Wegweiser ----------
let route = null; // { id, to, pts }
const flag = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 30, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ff3fa4', transparent: true, opacity: 0.35, depthWrite: false, fog: false, side: THREE.DoubleSide }));
flag.visible = false; scene.add(flag);
const goalOf = r => r.id === 'pin' ? ['📍', 'Dein Ziel'] : GOALS[r.id];
// Auf die Karte getippt: dorthin navigieren; nochmal auf das Ziel tippen löscht es
bigMap.onTap = (x, z) => {
  play('metal_light', { vol: 0.12, rate: 1.8 });
  if (route && Math.hypot(route.to.x - x, route.to.z - z) * bigMap.zoom < 34) { setRoute(''); return toast('Navi aus.'); }
  setRoute('pin', { x, z }); toast('📍 Ziel gesetzt. Nochmal antippen löscht es.');
};
function setRoute(id, pin) {
  const to = id && (id === 'pin' ? pin : id === 'story' ? saga.marker() : nearest(id, player.position, moped.position, truck.position));
  route = to ? { id, to, pts: path(player.position, to) } : null;
  flag.visible = !!to; if (to) flag.position.set(to.x, height(to.x, to.z) + 15, to.z);
  for (const b of $('legend').children) b.classList.toggle('on', b.dataset.goal === route?.id);
  $('legend').classList.toggle('routing', !!route);
  if (route && id !== 'pin') bigMap.fit(route.pts); // beim Antippen bleibt die Karte, wo sie ist
  bigMap.draw();
}
$('quest').addEventListener('click', () => { if (route) { setRoute(''); toast('Navi aus.'); } });
$('legend').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { play('metal_light', { vol: 0.12, rate: 1.8 }); setRoute(b.dataset.goal); } });
function updateRoute() {
  if (!route) return;
  if (route.id === 'moped') { if (P.ride) return setRoute(''); route.to = { x: moped.position.x, z: moped.position.z }; }
  if (route.id === 'truck') { if (P.car === truck) return setRoute(''); route.to = { x: truck.position.x, z: truck.position.z }; }
  const p = player.position;
  if (Math.hypot(route.to.x - p.x, route.to.z - p.z) < 6) { toast(`${goalOf(route)[0]} Ziel erreicht`); return setRoute(''); }
  // der Weg wird nur neu gesucht, wenn du ein Stück weiter bist; sonst hängt das Spiel
  const at = route.from;
  if (!at || Math.hypot(p.x - at.x, p.z - at.z) > 24 || Math.hypot(route.to.x - at.tx, route.to.z - at.tz) > 8) {
    route.from = { x: p.x, z: p.z, tx: route.to.x, tz: route.to.z }; route.pts = path(p, route.to);
  } else route.pts[0] = { x: p.x, z: p.z };
}
function openMap() { if (!running || menuOpen || P.ko) return; menuOpen = true; keys = {}; bigMap.open(); }

// ---------- Menüs ----------
let menuOpen = false, grill = null;
function openMenu(title, html) {
  menuOpen = true; $('menuTitle').textContent = title; $('menuBody').innerHTML = html; $('menu').hidden = false;
  keys = {};
}
function closeMenu() { menuOpen = false; grill = null; $('menu').hidden = true; bigMap.close(); }
const row = (id, label, btn, attr, off) => `<div class="row"><span class="ico">${ITEMS[id].i}</span><span class="grow"><b>${label}</b><small>${ITEMS[id].d}</small></span><button ${attr}="${id}" ${off ? 'disabled' : ''}>${btn}</button></div>`;
function openInv() {
  const ids = Object.keys(ITEMS).filter(i => S.inv[i] > 0);
  openMenu('🎒 Plastiktüte', arms.bagRows() + (ids.map(i => row(i, `${ITEMS[i].n} × ${S.inv[i]}`, 'Nehmen', 'data-use')).join('') || '<p>Gähnende Leere. Ab zum Kiosk.</p>') + `<p>Leergut: ${S.inv.leer || 0} (am Kiosk abgeben)</p><button class="big" data-biz="crew">👥 Deine Leute</button>`);
}
function openShop() {
  let html = `<p>Dein Geld: <b>${S.money} €</b></p>`;
  html += `<div class="row"><span class="ico">♻️</span><span class="grow"><b>Pfand abgeben</b><small>${S.inv.leer || 0} Flaschen × 1 €</small></span><button data-pfand="1" ${S.inv.leer ? '' : 'disabled'}>Abgeben</button></div>`;
  html += SHOP.map(i => row(i, `${ITEMS[i].n} (hast ${S.inv[i] || 0})`, `${ITEMS[i].p} €`, 'data-buy', S.money < ITEMS[i].p)).join('');
  const key = `kiosk_${Math.round(player.position.x / 64)}_${Math.round(player.position.z / 64)}`;
  html += `<button class="big" data-biz="racket:${key}" ${biz.protect(key.replace(/_/g, ':')) ? '' : 'disabled'}>🤜 Schutzgeld eintreiben</button>`;
  openMenu('🏪 Kiosk „Zum Pfandkönig“', html);
}
let dealing = null;
function openDealer(spot) {
  dealing = spot;
  openMenu(`🕶️ ${spot.name}`, `<p>Dein Geld: <b>${S.money} €</b></p>` + spot.offer.map(i =>
    row(i, `${ITEMS[i].n} (hast ${S.inv[i] || 0})`, `${priceOf(spot, i)} €`, 'data-deal', S.money < priceOf(spot, i))).join('') + '<p>Jeder Dealer hat anderes Zeug und andere Preise.</p>');
}
function openGrill() {
  grill = { pos: 0, dir: 1, flips: 0, score: 0 };
  openMenu('🔥 Grillen', '<p>Wende die Wurst, wenn der Zeiger im grünen Bereich ist. Zweimal.</p><div id="meter"><i></i><b id="needle"></b></div><button id="flip" class="big">Wenden!</button>');
  sfx.sizzle();
}
function flip() {
  if (!grill) return;
  grill.flips++; sfx.sizzle();
  if (grill.pos > 0.38 && grill.pos < 0.62) grill.score++;
  if (grill.flips < 2) return toast(grill.score ? 'Sauber gewendet!' : 'Hm, etwas daneben.');
  S.inv.roh--;
  if (grill.score === 2) { S.inv.wurst = (S.inv.wurst || 0) + 1; S.stats.grill++; add('fun', 10); toast('🌭 Perfekt gegrillt!'); }
  else if (grill.score === 1) { S.inv.wurst = (S.inv.wurst || 0) + 1; toast('🌭 Geht so. Essbar.'); }
  else toast('💨 Komplett verkohlt. Weg damit.');
  closeMenu();
}
$('menu').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  play('metal_light', { vol: 0.12, rate: 1.8 });
  if (b.dataset.saga) return saga.button(b.dataset.saga);
  if (b.dataset.reset) return askReset(b);
  if (b.dataset.biz) return biz.button(b.dataset.biz);
  if (b.dataset.gang) return under.gangButton(b.dataset.gang);
  if (b.dataset.weap) {
    const what = b.dataset.weap.split(':')[0], title = $('menuTitle').textContent;
    arms.button(b.dataset.weap);
    if (what === 'equip') return closeMenu();
    if (title.startsWith('🧱')) return openStore();
    if (title.startsWith('♻')) return under.fenceMenu();
    return openGuns();
  }
  if (b.dataset.supply) { const k = b.dataset.supply; if (S.money >= SUPPLY[k].p) { S.money -= SUPPLY[k].p; S.supply[k] = (S.supply[k] || 0) + 1; sfx.coin(); openStore(); } return; }
  if (b.dataset.fence) return under.fenceButton(b.dataset.fence);
  if (b.dataset.mcat) { shopCat = b.dataset.mcat; return showShop(); }
  if (b.dataset.cloth) { buyCloth(+b.dataset.cloth); return showShop(); }
  if (b.dataset.wear) { const i = +b.dataset.wear; S.owned = S.owned || {}; if (!S.owned[i] && i) { S.money -= OUTFITS[i].p; S.owned[i] = 1; sfx.coin(); } play('zipper'); wear(i); if (S.gang) toast('Solange du in der Gang bist, trägst du deren Kluft.'); return showShop(); }
  if (b.dataset.opt) { const [k, v] = b.dataset.opt.split(':'); opt[k] = +v; saveOpt(); applyOpt(); return openHelp(); }
  if (b.id === 'close') return closeMenu();
  if (b.id === 'flip') return flip();
  if (b.dataset.job) return story.accept();
  if (b.dataset.res) { const r = RES[b.dataset.res]; if (S.money >= r.p * 5) { S.money -= r.p * 5; S.res[b.dataset.res] += 10; sfx.coin(); openStore(); } return; }
  if (b.dataset.fine) { S.money -= +b.dataset.fine; wanted = 0; for (const n of [...npcs]) if (n.role === 'bulle') removeNPC(n); toast('Bezahlt. Du bist wieder sauber.'); return closeMenu(); }
  if (b.dataset.use) { closeMenu(); consume(b.dataset.use); return; }
  if (b.dataset.pfand) { S.money += S.inv.leer; toast(`+${S.inv.leer} € Pfand`); S.inv.leer = 0; sfx.coin(); openShop(); return; }
  const buy = b.dataset.buy, deal = b.dataset.deal, id = buy || deal;
  if (!id) return;
  const price = deal ? priceOf(dealing, id) : ITEMS[id].p;
  if (S.money >= price) { S.money -= price; S.inv[id] = (S.inv[id] || 0) + 1; sfx.coin(); if (deal) openDealer(dealing); else openShop(); }
});
// Grafikstufen: Schärfe, Schatten, Sichtweiten
const LEVELS = [
  { pr: 1.25, shadow: false, lod: 30, small: 45, near: 45, far: 95 },
  { pr: 1.5, shadow: false, lod: 38, small: 52, near: 52, far: 115 },
  { pr: 1.75, shadow: true, lod: 42, small: 60, near: 60, far: 140 },
  { pr: 2, shadow: true, lod: 50, small: 70, near: 68, far: 165 },
  { pr: 2.5, shadow: true, lod: 58, small: 90, near: 75, far: 185 },
];
let autoLevel = 3, ceiling = 4, fpsFrames = 0, fpsTime = 0, fpsGood = 0, fpsBefore = 0, noHelp = 0, capped = false, level = LEVELS[3];
function applyLevel(i) {
  level = LEVELS[i];
  renderer.setPixelRatio(Math.min(devicePixelRatio, level.pr));
  sun.castShadow = level.shadow;
  blob.visible = !sun.castShadow;
  scene.fog.near = level.near; scene.fog.far = level.far;
  world.lod = level.lod; world.small = level.small; world.far = level.far;
  resize();
}
function applyOpt() {
  const q = opt.q ?? -1;
  applyLevel(q < 0 ? autoLevel : [0, 2, 4][q]);
}
// Automatik: ruckelt es, wird sofort gespart; läuft es lange glatt, gibt's wieder mehr
function autoQuality(seconds) {
  if (opt.eco || (opt.q ?? -1) >= 0 || !running || document.hidden || seconds > 0.5) return;
  fpsFrames++; fpsTime += seconds;
  if (fpsTime < 2.5) return;
  const fps = fpsFrames / fpsTime; fpsFrames = 0; fpsTime = 0;
  if (capped) return;
  // Das Handy begrenzt selbst auf 30 Bilder (Stromsparmodus)? Dann hilft Sparen nichts: zurück zur schärferen Stufe
  if (fpsBefore && fps > 27 && fps < 32 && fps < fpsBefore * 1.08) { if (++noHelp > 1) { capped = true; autoLevel = Math.min(3, autoLevel + 2); return applyLevel(autoLevel); } }
  else noHelp = 0;
  fpsBefore = 0;
  if (fps < 48 && autoLevel > 0) { ceiling = autoLevel - 1; fpsGood = 0; fpsBefore = fps; applyLevel(--autoLevel); }
  else if (fps > 57 && autoLevel < ceiling) { if (++fpsGood >= 8) { fpsGood = 0; applyLevel(++autoLevel); } }
  else fpsGood = 0;
}
function openHelp() {
  const slider = (k, label, min = 0, max = 100, val = opt[k]) => `<label class="set"><span>${label}</span><input type="range" min="${min}" max="${max}" value="${val}" data-slide="${k}"></label>`;
  const choice = (k, label, names, val) => `<div class="set"><span>${label}</span><span>${names.map(([v, n]) => `<button data-opt="${k}:${v}" class="${val === v ? 'on' : ''}">${n}</button>`).join('')}</span></div>`;
  openMenu('⚙️ Einstellungen', `<h4>Spiel</h4><p><button data-reset="1">🗑️ Neues Spiel</button></p><h4>Ton</h4>${slider('master', 'Gesamt')}${slider('sfx', 'Geräusche')}${slider('voice', 'Stimmen')}${slider('amb', 'Umgebung & Motoren')}
  <h4>Bild</h4>${choice('q', 'Grafik', [[-1, 'Automatik'], [0, 'Sparsam'], [1, 'Mittel'], [2, 'Schön']], opt.q ?? -1)}${choice('eco', 'Akkusparmodus (30 Bilder)', [[1, 'An'], [0, 'Aus']], opt.eco ?? 0)}${choice('subs', 'Untertitel', [[1, 'An'], [0, 'Aus']], opt.subs ?? 1)}
  <h4>Steuerung</h4>${slider('sens', 'Kamera-Tempo', 40, 200, opt.sens ?? 100)}${choice('follow', 'Kamera dreht mit', [[1, 'An'], [0, 'Aus']], opt.follow ?? 1)}
  <h4>So geht's</h4><p><b>Handy:</b> links wischen zum Laufen (ganz außen = rennen), rechts wischen zum Umschauen.</p>
  <p><b>PC:</b> WASD, Shift rennen, E benutzen, F schlagen, Leertaste springen, I Tasche, M Karte, B Bauen (R drehen).</p>
  <p><b>👥 oben rechts:</b> deine Leute einteilen (verkaufen, begleiten, Pause) und dein Wohnwagen-Business. Wen du umhaust, dem kannst du die 👖 Taschen durchsuchen. Wen du mit dem Auto überfährst, der ist nur noch platt. Unter 👥 → ⭐ Missionen siehst du, wer gerade Arbeit für dich hat: Ralle und seine Leute oder deine Kumpels in den vier Gangs. Begleiter steigen mit ein.</p>
  <p>Autos knacken, Beute und Karren bei Schrott-Ede verkaufen. Gangs haben Reviere: beim Boss beitreten, Ware verkaufen, abzahlen. Auf dem Grundstück kannst du Hanftöpfe, Pilzkisten und eine Brennerei bauen (Zubehör im Baumarkt). Verkauf nicht in fremden Gang-Revieren. Nachbarn mit ❗ haben Aufträge. Halte deinen 🍺-Pegel oben.</p>`);
}
$('menu').addEventListener('input', e => { const k = e.target.dataset.slide; if (k) { opt[k] = +e.target.value; saveOpt(); } });

// ---------- Eingabe ----------
let keys = {}, camYaw = Math.PI, camPitch = 0.42, camDist = touch ? 8.5 : 8;
const stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 };
addEventListener('keydown', e => {
  if (!running) return;
  if (e.code === 'Escape') return building ? stopBuild() : closeMenu();
  if (e.code === 'KeyM') return $('bigmap').hidden ? openMap() : closeMenu();
  if (building && !menuOpen) {
    if (e.code === 'KeyB') return stopBuild();
    if (e.code === 'KeyR') { building.r = (building.r + 1) % 4; return; }
    if (e.code === 'KeyE' || e.code === 'Enter') { if (!e.repeat) place(); return; }
  } else if (e.code === 'KeyB') return startBuild();
  if (e.code === 'KeyQ') return arms.cycle();
  if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); return menuOpen ? closeMenu() : openInv(); }
  if (menuOpen) { if (grill && (e.code === 'Space' || e.code === 'KeyE') && !e.repeat) { e.preventDefault(); flip(); } return; }
  keys[e.code] = true;
  if (e.code === 'KeyE' && !e.repeat) act();
  if (e.code === 'KeyF') punch();
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) jump(); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { keys = {}; pedal.gas = pedal.brake = false; stick.id = look.id = null; stick.x = stick.y = 0; });
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    $('stick').style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`;
  } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch { /* egal */ }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    let x = (e.clientX - stick.ox) / 55, y = (e.clientY - stick.oy) / 55;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = y; $('knob').style.transform = `translate(${x * 40}px, ${y * 40}px)`;
  } else if (e.pointerId === look.id) {
    const k = (opt.sens ?? 100) / 100; camYaw -= (e.clientX - look.x) * 0.0065 * k; camPitch = clamp(camPitch + (e.clientY - look.y) * 0.0045 * k, 0.1, 1.25);
    look.x = e.clientX; look.y = e.clientY;
  }
});
const lift = e => {
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').style.display = 'none'; $('knob').style.transform = ''; }
  if (e.pointerId === look.id) look.id = null;
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); camDist = clamp(camDist + e.deltaY * 0.01, 4, 18); }, { passive: false });
const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (running) fn(); });
tap('bPunch', () => { arms.trigger(true); punch(); }); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('bPunch').addEventListener(e, () => arms.trigger(false)); tap('bWeapon', () => arms.cycle()); tap('bJump', jump); tap('bHorn', punch);
tap('bBuild', startBuild); tap('bPlace', place); tap('bDone', stopBuild); tap('bPaint', paintTrailer);
tap('bRot', () => { if (building) building.r = (building.r + 1) % 4; });
tap('bDel', () => { if (building) { building.del = !building.del; markPiece(); } });
$('palette').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.style && building) return applyStyle(b.dataset.style); if (b && building && performance.now() - building.at > 400) { building.t = b.dataset.piece; building.del = false; markPiece(); } });
$('map').addEventListener('click', openMap);
$('mClose').addEventListener('click', closeMenu); $('mMe').addEventListener('click', () => bigMap.centre());
$('mIn').addEventListener('click', () => bigMap.scale(1.4)); $('mOut').addEventListener('click', () => bigMap.scale(1 / 1.4));
addEventListener('resize', () => bigMap.draw()); tap('bAct', act); tap('bInv', () => menuOpen ? closeMenu() : openInv()); tap('bHelp', () => menuOpen ? closeMenu() : openHelp()); tap('bCrew', () => menuOpen ? closeMenu() : biz.crewMenu());

// ---------- Minikarte ----------
const map = $('map').getContext('2d');
function drawMap() {
  const s = 1.05, p = player.position;
  map.save(); map.clearRect(0, 0, 130, 130); map.beginPath(); map.arc(65, 65, 63, 0, 6.29); map.clip();
  map.fillStyle = '#8fbf55'; map.fillRect(0, 0, 130, 130);
  map.translate(65, 65); map.rotate(camYaw - Math.PI); map.scale(s, s); map.translate(-p.x, -p.z);
  for (const c of world.chunks.values()) {
    if (Math.abs(c.X + 32 - p.x) > 110 || Math.abs(c.Z + 32 - p.z) > 110) continue;
    map.fillStyle = KINDS[c.kind].c;
    map.fillRect(c.X, c.Z, CHUNK, CHUNK);
    map.fillStyle = '#6d6a68'; if (hasRoad(c.cx, c.cz, 'top')) map.fillRect(c.X, c.Z, CHUNK, 9); if (hasRoad(c.cx, c.cz, 'left')) map.fillRect(c.X, c.Z, 9, CHUNK);
    for (const [x, z, w, d, col] of c.map) { map.fillStyle = col; map.fillRect(x, z, w, d); }
  }
  for (const [x, z, w, d, col] of AREAS.map((A, g) => [A.x, A.z, A.nx * PLOT.cell, A.nz * PLOT.cell, g || S.lot ? '#ffd21f55' : '#ffffff22'])) { map.fillStyle = col; map.fillRect(x, z, w, d); }
  const dot = (x, z, c, r = 2.6) => { map.fillStyle = c; map.beginPath(); map.arc(x, z, r, 0, 6.29); map.fill(); };
  for (const n of npcs) dot(n.obj.position.x, n.obj.position.z, n.gang ? GANGS[n.gang].color : n.role === 'bulle' ? '#1f4fff' : n.role === 'dealer' ? '#c44dff' : n.state === 'fight' ? '#ff2a2a' : '#ffffff');
  dot(moped.position.x, moped.position.z, '#ff8a1f', 3);
  if (route) {
    map.strokeStyle = '#ff3fa4'; map.lineWidth = 4; map.lineJoin = 'round'; map.beginPath();
    route.pts.forEach((q, i) => i ? map.lineTo(q.x, q.z) : map.moveTo(q.x, q.z)); map.stroke();
    const dx = route.to.x - p.x, dz = route.to.z - p.z, k = Math.min(1, 54 / (Math.hypot(dx, dz) * s || 1)); dot(p.x + dx * k, p.z + dz * k, '#ff3fa4', 6);
  }
  const mk = story.marker();
  if (mk) { const dx = mk.x - p.x, dz = mk.z - p.z, d = Math.hypot(dx, dz), k = Math.min(1, 54 / (d * s || 1)); dot(p.x + dx * k, p.z + dz * k, '#ffd21f', 6); }
  map.restore();
  map.fillStyle = '#111'; map.beginPath(); const a = P.yaw - camYaw;
  map.save(); map.translate(65, 65); map.rotate(-a); map.moveTo(0, -8); map.lineTo(5.5, 6); map.lineTo(-5.5, 6); map.fill(); map.restore();
}

// ---------- Hauptschleife ----------
let running = false, day = 0.3, shake = 0, hudT = 0, last = performance.now(), mopedSnd = 0;
const camPos = new THREE.Vector3();
let hidden = null, indoor = 0;
let running2 = false;
function update(dt) {
  clock += dt;
  day = (day + dt / 600) % 1;
  const p = player.position;
  P.cool -= dt;
  let ix = 0, iy = 0, run = false;
  if (!menuOpen && !P.ko) {
    ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
    iy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y;
    running2 = Math.hypot(stick.x, stick.y) > (running2 ? 0.75 : 0.95);
    run = keys.ShiftLeft || keys.ShiftRight || running2;
  }
  const len = Math.hypot(ix, iy);
  P.speed = 0; P.roll = 0;
  const driving = !!(P.ride || P.car);
  if (driving) drive(dt, menuOpen || P.ko ? 0 : ix);
  else if (len > 0.15) {
    standUp();
    let yaw = camYaw + Math.atan2(-ix, -iy);
    if (S.high > 30) yaw += Math.sin(clock * 2.3) * (S.high - 30) / 90; // Torkeln
    let d = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw));
    P.yaw += d * Math.min(1, dt * 14);
    let sp = run ? 7.5 : 4;
    const push = run ? 1 : len > 0.7 ? 1 : len; // kleine Daumenwackler ändern das Tempo nicht
    if (fx.brause > 0) sp *= 1.7; else if (fx.koks > 0) sp *= 1.35; else if (fx.tuete > 0) sp *= 0.8; else if (fx.schmerz > 0) sp *= 0.85;
    if (S.food <= 0 || S.drink <= 0) sp *= 0.9;
    if (world.inWater(p.x, p.z)) sp *= 0.45;
    sp *= push;
    p.x += Math.sin(P.yaw) * sp * dt; p.z += Math.cos(P.yaw) * sp * dt;
    P.speed = sp; S.stats.dist += sp * dt;
    world.collide(p, 0.45);
    // beim Spazieren dreht die Kamera sanft mit
    if (look.id === null && iy < 0.3) if (opt.follow !== 0) camYaw += Math.atan2(Math.sin(P.yaw - camYaw), Math.cos(P.yaw - camYaw)) * dt * 0.5;
  }
  world.update(p.x, p.z);
  P.sit = !!sitting;
  if (P.ride) {
    const turn = Math.atan2(Math.sin(P.yaw - (P.lastYaw ?? P.yaw)), Math.cos(P.yaw - (P.lastYaw ?? P.yaw))) / Math.max(dt, 0.001);
    moped.position.set(p.x, 0, p.z); moped.rotation.order = 'YXZ'; moped.rotation.y = P.yaw; moped.rotation.x = slopeAt(p, P.yaw); rollMoped(moped, P.vel, clamp(turn / 2.5, -1, 1), dt, P.steer);
  } else rollMoped(moped, 0, 0, dt);
  if (P.car) {
    const turn = Math.atan2(Math.sin(P.yaw - (P.lastYaw ?? P.yaw)), Math.cos(P.yaw - (P.lastYaw ?? P.yaw))) / Math.max(dt, 0.001);
    P.car.position.set(p.x, 0, p.z); P.car.rotation.order = 'YXZ'; P.car.rotation.y = P.yaw; P.car.rotation.x = slopeAt(p, P.yaw); rollCar(P.car, P.vel, clamp(turn / 2, -1, 1), dt, P.steer);
  }
  player.visible = !P.car;
  P.lastYaw = P.yaw;
  const ground = height(p.x, p.z);
  moped.position.y = height(moped.position.x, moped.position.z);
  if (P.car) P.car.position.y = ground;
  player.position.y = ground + (P.ride ? 0 : sitting ? 0.16 : world.inWater(p.x, p.z) ? -0.45 : 0);
  // Sprung: Höhe und Schwerkraft
  P.land = Math.max(0, (P.land || 0) - dt);
  if (P.air) {
    P.airTime += dt; P.vy -= 18 * dt; P.jumpY = (P.jumpY || 0) + P.vy * dt;
    if (P.jumpY <= 0 || P.ko) { P.jumpY = 0; P.air = false; P.land = 0.25; ambience.footstep(player.position, 0.8); }
    player.position.y += P.jumpY;
  }
  player.rotation.y = P.yaw;
  player.userData.shade.position.y = 0.04 - (P.jumpY || 0); // der Schatten bleibt beim Sprung am Boden
  P.drunk = S.high > 55; P.ride && (P.sit = false);
  player.scale.setScalar(fx.ana > 0 ? 1.15 : 1);
  animate(player, P, dt);
  if (P.ride && !P.ko) ride(player, moped);

  propTimer -= dt; if (propTimer <= 0 && prop.children.length) prop.clear();
  for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].fn();
  // Glut qualmt
  if (P.consume && (P.consume.kind === 'kippe' || P.consume.kind === 'tuete') && player.userData.prop && Math.random() < dt * 5) {
    const q = player.userData.prop.getWorldPosition(new THREE.Vector3()); puff(q.x, q.y + 0.05, q.z, '#dddddd', 0.07, 0.5, 1.2);
  }
  life.update(dt, p, a => { if (Math.random() < 0.7) { play('dog_bark', { at: a.obj.position, range: 40 }); puff(a.obj.position.x, height(a.obj.position.x, a.obj.position.z) + 1.2, a.obj.position.z, '#ffffff', 0.2, 0.6, 0.4); } });
  for (const k in fx) if (fx[k] > 0) { fx[k] -= dt; if (fx[k] <= 0) wearOff(k); }

  const full = S.food;
  S.food = clamp(S.food - dt * 0.033 * (fx.koks > 0 ? 0 : fx.tuete > 0 ? 2.2 : 1), 0, 100);
  if (full >= 20 && S.food < 20) { toast('🍗 Du hast Hunger! Iss was, sonst verlierst du Leben.'); sfx.bad(); }
  const before = S.drink;
  S.drink = clamp(S.drink - dt * 0.03 * (fx.pille > 0 ? 1.7 : 1), 0, 100);
  if (before >= 25 && S.drink < 25) { toast('🍺 Dein Pegel sinkt! Du brauchst bald ein Bier.'); sfx.bad(); }
  if (before > 0 && S.drink <= 0) { toast('🍺 Pegel leer! Du verlierst Leben.'); sfx.bad(); }
  if (fx.tuete > 0) add('hp', dt * 2.5);
  S.fun = clamp(S.fun - dt * 0.18, 0, 100);
  S.high = clamp(S.high - dt * 0.7, 0, 100);
  if (sitting) { add('hp', dt * 4); add('fun', dt * 1.5); }
  else if (S.food > 40 && S.drink > 40) add('hp', dt * 0.4);
  if (S.food <= 0 || S.drink <= 0) { S.hp -= dt * 0.8; if (S.hp <= 0) blackout('Umgekippt. Iss was und halt deinen Pegel!', true); }
  wanted = Math.max(0, wanted - dt * 0.08);
  arms.update(dt); arms.pose();

  updateBuild();
  grow(dt);
  under.update(dt);
  biz.update(dt);
  saga.update(dt);
  ambience.update(dt, { day, storm: story.storm(), yaw: camYaw });
  crime.update(dt); story.update(dt, clock); ripple(dt);
  populate(dt);
  for (const a of life.list) { const q = a.obj.position, h = height(q.x, q.z); q.y += h - (a.floor || 0); a.floor = h; }
  for (const n of [...npcs]) {
    updateNPC(n, dt); if (!npcs.includes(n)) continue; // platte Leute verschwinden irgendwann
    n.obj.position.y = n.riding ? n.ry : height(n.obj.position.x, n.obj.position.z) + (n.flat ? 0.09 : 0);
    // Schatten nur für Leute in der Nähe (spart Leistung am Handy)
    n.obj.userData.mesh.castShadow = n.obj.position.distanceTo(p) < 24;
    n.obj.userData.head.scale.setScalar(fx.pilz > 0 ? 1.8 + Math.sin(clock * 3 + n.yaw) * 0.3 : 1);
  }

  // Feuer qualmen
  for (const c of world.near(p.x, p.z)) for (const t of c.things) if (t.type === 'fire' && Math.random() < dt * 4) puff(t.x, height(t.x, t.z) + 1.6, t.z, pick(['#555555', '#777777', '#ff9a1f']), 0.4, 1.4, 1.8);
  for (let i = puffs.length - 1; i >= 0; i--) {
    const f = puffs[i]; f.life -= dt;
    f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt;
    f.m.scale.addScalar(dt * 0.4); f.m.material.opacity = 0.7 * Math.max(0, f.life / f.max);
    if (f.life <= 0) { scene.remove(f.m); f.m.material.dispose(); puffs.splice(i, 1); }
  }
  if (grill) {
    grill.pos += grill.dir * dt * 0.9;
    if (grill.pos > 1) { grill.pos = 1; grill.dir = -1; } else if (grill.pos < 0) { grill.pos = 0; grill.dir = 1; }
    $('needle').style.left = grill.pos * 100 + '%';
  }
}

// ---------- Klangkulisse ----------
const ambience = makeAmbience({ player, world, life, P, npcs, state: () => S });

const slopeAt = (p, yaw) => { const x = Math.sin(yaw) * 1.5, z = Math.cos(yaw) * 1.5; return -Math.atan2(height(p.x + x, p.z + z) - height(p.x - x, p.z - z), 3); };
let camRise = 0;
function environment(dt) {
  const p = player.position;
  // Tag/Nacht: 0.25 morgens, 0.5 mittags, 0.75 abends
  const h = Math.sin((day - 0.2) * Math.PI * 2 * 0.8);
  const light = clamp(h * 1.6 + 0.25, 0, 1), dusk = clamp(1 - Math.abs(light - 0.45) * 2.4, 0, 1);
  scene.background.copy(NIGHT).lerp(DAYSKY, light).lerp(DUSK, dusk * 0.6);
  if (story.storm()) scene.background.lerp(new THREE.Color('#4a5568'), 0.75);
  scene.fog.color.copy(scene.background);
  skyU.top.value.set('#4f9fe8').multiplyScalar(0.15 + light * 0.85).lerp(scene.background, story.storm() ? 0.9 : dusk * 0.5);
  sky.position.set(p.x, 0, p.z); hills.position.set(p.x, height(p.x, p.z) * 0.7, p.z);
  for (const m of hillMats) m.color.copy(GREEN).multiplyScalar(0.25 + light * 0.75).lerp(scene.background, m.userData.mix);
  rockMat.color.setScalar(0.25 + light * 0.75).lerp(scene.background, 0.2);
  sunBall.position.set(p.x + 150, 30 + light * 80, p.z - 210); sunBall.visible = light > 0.1 && !story.storm();
  uTime.value = clock;
  uSky.value.copy(scene.background).multiplyScalar(0.25 + light * 0.75);
  hemi.intensity = 0.75 + light * 0.75; sun.intensity = 0.55 + light * 2.65;
  if (light < 0.12) sun.color.copy(MOON); else sun.color.copy(SUNDAY).lerp(SUNLOW, dusk);
  const sh = height(p.x, p.z);
  sun.position.set(p.x + 26, sh + 20 + light * 14, p.z + 16); sun.target.position.set(p.x, sh, p.z);
  clouds.position.set(p.x, 0, p.z);
  for (const c of clouds.children) { c.position.x += dt * 1.5; if (c.position.x > 230) c.position.x = -230; }

  const room = world.roomAt(p.x, p.z);
  if (hidden !== (room?.top || null)) { if (hidden) hidden.visible = true; hidden = room?.top || null; }
  if (hidden) hidden.visible = false;
  indoor += ((room ? 1 : 0) - indoor) * Math.min(1, dt * 4);
  const pitch = camPitch + (Math.max(camPitch, 0.98) - camPitch) * indoor, dist = camDist + (Math.min(camDist, 7) - camDist) * indoor;
  const cp = Math.cos(pitch);
  camPos.set(p.x - Math.sin(camYaw) * cp * dist, 1.8 + Math.sin(pitch) * dist, p.z - Math.cos(camYaw) * cp * dist);
  // Kamera über die Hügel heben, damit der Hang nichts verdeckt
  const gh = height(p.x, p.z);
  let lift = gh;
  for (const t of [0.35, 0.65, 1]) { const x = p.x + (camPos.x - p.x) * t, z = p.z + (camPos.z - p.z) * t; lift = Math.max(lift, height(x, z) + 1.4 - (1.8 + Math.sin(pitch) * dist * t)); }
  camRise += (lift - camRise) * Math.min(1, dt * 6);
  camPos.y += camRise;
  GLOW.color.setScalar(1.25 - light * 0.45);
  world.detail(p.x, p.z);
  camera.position.copy(camPos);
  shake = Math.max(0, shake - dt);
  if (shake > 0 || fx.brause > 0) { const a = shake * 0.5 + (fx.brause > 0 ? 0.05 : 0); camera.position.x += rnd(-a, a); camera.position.y += rnd(-a, a); }
  camera.lookAt(p.x, gh + (building ? -1.6 : 1.9), p.z); // beim Bauen rutscht das Bild über die Leiste
  camera.updateMatrixWorld();
  uHero.value.set(p.x, player.position.y + 1.1, p.z).applyMatrix4(camera.matrixWorldInverse);
  const drunk = clamp((S.high - 20) / 80, 0, 1);
  camera.rotation.z += Math.sin(clock * 1.4) * drunk * 0.14 + (fx.pilz > 0 ? Math.sin(clock * 0.8) * 0.08 : 0) + (fx.pappe > 0 ? Math.sin(clock * 0.6) * 0.16 : 0);
  const fov = 60 + (fx.pille > 0 ? Math.sin(clock * 7) * 6 : 0) + (fx.brause > 0 ? 14 : 0) + (fx.koks > 0 ? 6 : 0) + (fx.pappe > 0 ? Math.sin(clock * 1.3) * 16 : 0) + Math.sin(clock * 2) * drunk * 6;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const filters = [];
  if (fx.pille > 0) filters.push(`hue-rotate(${Math.round(clock * 140 % 360)}deg)`, 'saturate(1.9)');
  if (fx.pilz > 0) filters.push(`hue-rotate(${Math.round(Math.sin(clock) * 70)}deg)`, 'saturate(2.4)');
  if (fx.tuete > 0) filters.push('sepia(0.35)', 'saturate(1.5)');
  if (fx.koks > 0) filters.push('contrast(1.3)', 'brightness(1.08)');
  if (fx.pappe > 0) filters.push(`hue-rotate(${Math.round(clock * 60 % 360)}deg)`, `saturate(${(2.2 + Math.sin(clock * 3)).toFixed(2)})`, 'contrast(1.15)');
  if (fx.schmerz > 0) filters.push('grayscale(0.45)');
  if (drunk > 0.15) filters.push(`blur(${(drunk * (1 + Math.sin(clock * 1.7)) * 1.2).toFixed(2)}px)`);
  const f = filters.join(' ') || 'none';
  if (canvas.style.filter !== f) canvas.style.filter = f;
  flashT = Math.max(0, flashT - dt); $('flash').style.opacity = Math.min(1, flashT) * 0.7;
}

function hud(dt) {
  for (let i = subs.length - 1; i >= 0; i--) if (performance.now() > subs[i].until || !subs[i].obj.parent) dropSub(i);
  $('subs').classList.toggle('oben', menuOpen);
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  for (const k of ['hp', 'food', 'drink', 'fun', 'high']) $('m_' + k).style.width = S[k] + '%';
  document.body.classList.toggle('driving', !!(P.car || P.ride));
  const icon = arms.label(); if ($('bPunch').dataset.icon !== icon) { $('bPunch').dataset.icon = icon; $('bPunch').innerHTML = icon; }
  $('bWeapon').hidden = !(running && arms.has() && !building && !menuOpen && !P.ride && !P.car);
  if (!P.car && !P.ride) pedal.gas = pedal.brake = false;
  $('money').textContent = S.money + ' €' + (S.gang ? ` · ${GANGS[S.gang.id].i}` : '');
  $('fx').textContent = Object.keys(fx).filter(k => fx[k] > 0).map(k => `${DRUGS[k].i}${Math.ceil(fx[k])}s`).join(' ');
  $('res').textContent = Object.entries(RES).map(([k, r]) => r.i + S.res[k]).join(' ');
  const inHome = atHome();
  $('bBuild').hidden = !(running && !building && !menuOpen && !P.ride && !P.car && (onPlot() || inHome));
  if ($('bBuild').dataset.home !== String(inHome)) { $('bBuild').dataset.home = inHome; $('bBuild').textContent = inHome ? '🛋️' : '🔨'; }
  const L = levelOf(S.xp);
  $('lvl').textContent = `⭐ ${L.lvl} ${RANKS[Math.min(L.lvl - 1, RANKS.length - 1)]}`; $('xp').style.width = L.rest / L.next * 100 + '%';
  updateRoute();
  $('quest').textContent = route ? `${goalOf(route)[0]} ${goalOf(route)[1]} · ${Math.round(length(route.pts))} m ✖` : story.line() || saga.line();
  $('quest').classList.toggle('routing', !!route);
  const t = running && !menuOpen && !P.ko && !building ? target() : null;
  $('bAct').hidden = !t; const lab = t && (t.type === 'car' && t.car.mesh.userData.own ? ['🛻', 'Fahren'] : LABEL[t.type]); if (t) { const h = `<b>${lab[0]}</b><small>${lab[1]}${touch ? '' : ' [E]'}</small>`; if ($('bAct').dataset.h !== h) { $('bAct').dataset.h = h; $('bAct').innerHTML = h; } }
  drawMap();
}

let frames = 0;
let step = 1 / 60;
function frame(now) {
  // Akkusparmodus: nur 30 Bilder je Sekunde, dann bleibt das Handy kühler
  if (opt.eco && now - last < 30) return requestAnimationFrame(frame);
  const raw = Math.min(0.05, (now - last) / 1000); autoQuality((now - last) / 1000); last = now;
  step += (raw - step) * 0.15; const dt = step; // einzelne lange Bilder werden weich verteilt
  renderer.shadowMap.needsUpdate = true; // jedes Bild gleich teuer, sonst zittert es
  if (running) update(dt); else { camYaw += dt * 0.08; world.update(player.position.x, player.position.z); animate(player, P, dt); for (const n of npcs) updateNPC(n, dt); populate(dt); }
  environment(dt); hud(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function boot(data) {
  load(data && data.S);
  player.userData.voice = 'm1'; player.userData.pitch = 0.92; if (S.look || S.outfit || S.gang) dress(); applyOpt();
  // alte Spielstände: aus dem übernommenen Laden wird dein eigener Wohnwagen
  if (S.puff) { S.van ||= { girls: VAN_GIRLS.slice(0, S.puff.staff).map(g => ({ ...g })), cash: S.puff.cash }; delete S.puff; }
  estate.van = !!S.van; estate.lot = S.lot; estate.home = S.home;
  player.position.set(S.x, 0, S.z);
  // Motorrad und Truck stehen dort, wo du sie zuletzt gelassen hast
  const bike = S.moped || { x: 31, z: 31.5, yaw: 0 }, pick2 = S.truck || { x: 30.3, z: 24.6, yaw: 0 };
  moped.position.set(bike.x, height(bike.x, bike.z), bike.z); moped.rotation.y = bike.yaw;
  truck.position.set(pick2.x, height(pick2.x, pick2.z), pick2.z); world.parkCar(truck, pick2.yaw);
  plot.rebuild(S.build, PAINTS[S.paint]);
  indoor3d.rebuild(S.home.items);
  world.update(S.x, S.z, true);
  requestAnimationFrame(frame);
  $('reset').hidden = !localStorage.getItem(SAVE);
  const ready = () => { if (!$('start').disabled) return; $('start').disabled = false; $('start').textContent = 'Los geht\'s'; if (data && data.running) begin(); };
  preload(f => { if ($('start').disabled) $('start').textContent = `Lädt Sounds… ${Math.round(f * 100)} %`; }).then(ready);
  setTimeout(ready, 12000);
}
// Alles löschen und von vorne: erst beim zweiten Tippen
function askReset(b) {
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich alles löschen? Nochmal tippen'; return; }
  running = false; localStorage.removeItem(SAVE); location.reload();
}
$('reset').addEventListener('click', e => askReset(e.currentTarget));
function begin() { running = true; initAudio(); $('title').hidden = true; document.body.classList.add('playing'); }
$('start').addEventListener('click', () => { begin(); toast('Dein Grundstück! Nebenan wohnt Onkel Ralle. Folg der gelben Säule ⭐.'); });
function persist() {
  if (!running) return;
  const spot = m => ({ x: m.position.x, z: m.position.z, yaw: m.rotation.y });
  S.moped = spot(moped); S.truck = spot(truck);
  if (!P.ko) { S.x = player.position.x; S.z = player.position.z; }
  save();
}
setInterval(persist, 5000);
addEventListener('pagehide', persist);
window.claude?.hot?.snapshot(() => ({ running, S: { ...S, x: player.position.x, z: player.position.z } }));
if (location.hostname === 'localhost') window.__game = { saga, npcs, spawnNPC, player, P, dress, openTailor, rebuild: () => plot.rebuild(S.build, PAINTS[S.paint]), indoor3d, getS: () => S, truck, arms, ambience, under, stolen, story, crime, moped, openDealer, dealerAt, getWanted: () => wanted, setDay: v => { day = v; }, life, setCam: (y, pi, d) => { if (y === null) { camPitch = 0.42; camDist = 8.5; } else { camYaw = y; camPitch = pi; camDist = d; } }, jump, plot, bigMap, openMap, startBuild, place, stopBuild, openStore, renderer, scene, camera, makeCharacter, randomLook, animate, get S() { return S; }, P, fx, player, npcs, world, act, punch, consume, openInv, openShop, openGrill, closeMenu, chunkKind };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
