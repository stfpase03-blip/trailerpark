import * as THREE from 'three';
import { World, CHUNK, chunkKind, GLOW, stolen, hooks, uSnow, uAutumn } from './world.js';
import { Life } from './life.js';
import { startConsume } from './consume.js';
import { DRUGS, dealerAt, priceOf, useDealerBook } from './drugs.js';
import { makeMoped, rollMoped, ride } from './moped.js';
import { uTime } from './water.js';
import { stamp, updateWind } from './wind.js';
import { height } from './terrain.js';
import { uHero } from './nature.js';
import { makeWeapons } from './weapons.js';
import { makeStory, levelOf, RANKS } from './story.js';
import { RES, GROW, stageOf, BUILDS, DECO, LAND_CATS, makeLand, parcelAt, parcelById, whyNotLand, rectOf, itemName, GARDEN } from './land.js';
import { BigMap, KINDS } from './mapview.js';
import { GOALS, nearest, path, length } from './route.js';
import { makeCharacter, blob, femaleLook, animate, randomLook, disposeCharacter, NAMES } from './chars.js';
import { Builder, MAT, rnd, pick, clamp, uSky, uNight } from './util.js';
import { initAudio, preload, play, speak, opt, saveOpt } from './audio.js';
import { makeAmbience } from './ambience.js';
import { makeSaga } from './saga.js';
import { makeBiz, CREW_NAMES, CREW_COLORS } from './biz.js';
import { L } from './lines.js';
import { GANGS, UNIFORM, hasRoad, regionOf } from './zones.js';
import { FURN, FURN_CATS, WALLS, FLOORS, OUTSIDE, PORCH, PLAN, HOME, freshHome, whyNot, fillHome, foot } from './home.js';
import { makeBodies } from './bodies.js';
import { makeRoutine } from './routine.js';
import { makeFoes } from './foes.js';
import { makeProps } from './props.js';
import { makeDoors } from './doors.js';
import { makeInside } from './inside.js';
import { makeEconomy, USES } from './economy.js';
import { makeCareers } from './careers.js';
import { makeStreet } from './street.js';
import { makeGangs } from './turf.js';
import { makeHunt } from './hunt.js';
import { bustle, makePeople } from './people.js';
import { makeHorizon } from './horizon.js';
import { makeAtmo, script } from './atmo.js';
import { makePost } from './post.js';
import { makeGrass } from './grass.js';
import { makeHud } from './hud.js';
import { makeMotes } from './motes.js';
import { actIcon } from './icons.js';
import { makeWeather } from './weather.js';
import { makeTraffic } from './traffic.js';
import { makeDiary } from './diary.js';
import { makeDistricts, districtOf, districtAt, DISTRICTS, placeName, townOf } from './district.js';
import { when, daylight, LENGTHS, SKIES, SEASONS, seasonOf, isOpen, hoursText, DAY, MONTH } from './calendar.js';
import { WORLD } from './layout.js';
import { ANIMALS } from './models.js';
import { signLight } from './signs.js';
import { row as line, big, chip, chips, card, bar, euro } from './ui.js';
import { rollCar, freeCar, makeTruck, makeCar } from './vehicles.js';
import { makeUnderworld, GOODS, GEAR, OUTFITS } from './underworld.js';
import { WARD, BARBER, SHOPS, sells, wears } from './wardrobe.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const touch = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.autoUpdate = false; // nur jedes zweite Bild, siehe frame()
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 2600);
const atmo = makeAtmo(renderer, scene, camera), { sun, hemi } = atmo, post = makePost(renderer);
// Echte Lichtquellen für die nächsten Laternen und Fenster; alles Fernere sind nur helle Flecken am Boden
const lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ffce84', 0, 16, 1.6); scene.add(l); return l; });
let air = null, grade = { exposure: 1, sat: 1, con: 1, shadow: new THREE.Color(1, 1, 1), glow: .6 };
const horizon = makeHorizon(scene), weather = makeWeather(scene);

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
  broetchen: { n: 'Mettbrötchen', i: '🥪', p: 3, d: 'Macht ordentlich satt.' }, burger: { n: 'Burger', i: '🍔', p: 7, d: 'Macht richtig satt.' }, eintopf: { n: 'Eintopf', i: '🍲', p: 5, d: 'Macht satt und heilt.' }, kuchen: { n: 'Kuchen', i: '🍰', p: 4, d: 'Gut für die Laune.' },
  kaffee: { n: 'Kaffee', i: '☕', p: 2, d: 'Macht wach.' }, pflaster: { n: 'Verbandszeug', i: '🩹', p: 12, d: 'Heilt dich.' },
  ...DRUGS,
};
const SHOP = ['bier', 'korn', 'kippe', 'roh', 'chips', 'cola'];
const SUPPLY = { samen: { n: 'Krautsamen', i: '🌱', p: 6 }, sporen: { n: 'Wackelsporen', i: '🫙', p: 5 }, zucker: { n: 'Zucker & Hefe', i: '🧂', p: 3 } };
const fresh = () => ({
  hp: 100, food: 80, drink: 80, fun: 50, high: 0, energy: 90, money: 60, home: freshHome(), x: 36, z: 33, time: 450, props: {}, land: { garten: { items: [{ k: 'grill', x: 24, z: 34, r: 0, id: 'g1' }, { k: 'flamingo', x: 28, z: 31, r: 0, id: 'g2' }, { k: 'zwerg', x: 44, z: 30, r: 0, id: 'g3' }, { k: 'bank', x: 47, z: 33, r: 2, id: 'g4' }] } }, areas: {}, fin: { in: {}, out: {} }, loan: null, dates: [], cop: null, pol: { inf: {}, office: {}, laws: {}, till: {}, run: null, talk: 0 }, firm: null, bought: {}, peace: {}, turf: {}, racket: {}, hostage: null, license: false, tips: {},
  res: { holz: 12, stein: 4, schrott: 4 }, xp: 0, job: null, 
  inv: { kippe: 5, bier: 5, roh: 2 }, goods: {}, supply: {}, gear: {}, gang: null, outfit: 0,
  stats: { bottles: 0, ko: 0, grill: 0, drugs: 0, dist: 0 }, quest: 0, crew: [], crewName: CREW_NAMES[0], crewColor: CREW_COLORS[0], saga: { step: 0, active: false, down: 0, site: null },
});
let S = fresh();
const SAVE = 'trailerpark-welt-1';
function load(d) {
  try {
    d = d || JSON.parse(localStorage.getItem(SAVE));
    if (d && d.inv && d.home && d.time !== undefined) {
      const f = fresh(); S = { ...f, ...d, stats: { ...f.stats, ...d.stats }, res: { ...f.res, ...d.res }, home: { ...f.home, ...d.home }, pol: { ...f.pol, ...d.pol }, land: d.land?.garten ? d.land : { ...f.land, ...d.land }, fin: d.fin?.in ? d.fin : f.fin };
    }
  } catch { /* ohne Spielstand starten */ }
}
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* Speicher gesperrt */ } };

// ---------- Spieler ----------
const world = new World(scene);
const grass = makeGrass(scene, world), motes = makeMotes(scene, world);
const land = makeLand({ scene, glow: GLOW, state: () => S, prop: id => S.props[id], roomType: (id, k) => USES[S.props[id]?.use]?.room || 'leer', useSign: p => USES[p.use]?.sign }); world.land = land;
const life = new Life(scene, world);
const player = makeCharacter({ skin: '#e0a57a', shirt: '#f2f0e6', pants: '#3d5a80', hair: '#5a3618', shoe: '#2e8b6d', style: 'mullet', build: 'belly', stain: true, tank: true, shorts: true, beard: true, shades: false });
scene.add(player);
const P = { energy: 1, phase: 0, speed: 0, punch: 0, use: 0, ko: false, sit: false, hand: false, yaw: 0, cool: 0, ride: false };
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
  if (!npcs.includes(n)) return; if (n.life) routine.release(n); scene.remove(n.obj); disposeCharacter(n.obj);
  npcs.splice(npcs.indexOf(n), 1);
}
let spawnT = 0;
function populate(dt) {
  spawnT -= dt;
  if (spawnT > 0) return;
  spawnT = 0.15; if (inside.now) return;
  const px = player.position.x, pz = player.position.z;
  for (const n of [...npcs]) if (Math.hypot(n.obj.position.x - px, n.obj.position.z - pz) > 95) removeNPC(n);
  // Dealer stehen an ihren Stammplätzen
  const cx = Math.floor(px / CHUNK), cz = Math.floor(pz / CHUNK);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const spot = dealerAt(cx + a, cz + b); if (spot && (when(S.time).h > 5 && when(S.time).h < 10)) continue;
    if (spot && Math.hypot(spot.x - px, spot.z - pz) < 90 && !bodies.away(spot.key) && !npcs.some(n => n.spot?.key === spot.key) && (clock < 8 || !bodies.seen(spot.x, spot.z))) {
      const d = spawnNPC(spot.x, spot.z, 'dealer', spot); d.hp = 90; d.idle = 'Idle_FoldArms_Loop';
    }
  }
  // Ab und zu prügeln sich die Nachbarn untereinander
  if (Math.random() < (DISTRICTS[districtAt(player.position)].b < 45 ? 0.004 : 0.0008)) {
    const calm = npcs.filter(n => n.role === 'bewohner' && !n.snob && n.state !== 'fight' && !n.ko);
    const a = pick(calm);
    const b = a && calm.find(o => o !== a && o.obj.position.distanceTo(a.obj.position) < 14);
    if (b) { a.state = b.state = 'fight'; a.target = b; b.target = a; say(a.obj, pick(L.angry)); }
  }
}
function knockOut(n, byPlayer, from = byPlayer ? player.position : n.target === P ? player.position : n.target?.obj?.position) {
  if (n.ko) return;
  bodies.down(n, { from });
  if (byPlayer && n.gang) foes.remember(n.gang, n.raider ? .5 : 1);
  if (byPlayer) {
    n.lootable = true;
    S.stats.ko++; story.xp(5);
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
const flatten = () => {}; // überfahrene Leute liegen als Körper da, nicht als Pfannkuchen
function runOver(n) {
  const p = n.obj.position;
  if (n.ko) return;
  n.flat = true; n.lootable = false; bodies.down(n, { flat: true, from: player.position, speed: Math.abs(P.vel || 0) });
  flatten(n, true); n.lag = 9; // sofort neu stellen, damit die Figur liegt
  S.stats.ko++; story.xp(5); play('body', { at: p, vol: 0.9 });
  for (let i = 0; i < 6; i++) puff(p.x + rnd(-0.6, 0.6), height(p.x, p.z) + 0.25, p.z + rnd(-0.6, 0.6), '#b9a582', 0.5, 0.7, 0.9);
  if (n.loot) under.knocked(n); // dein geklautes Geld bekommst du trotzdem zurück
}
// Dein Wohnwagen gehört nur dir, und in deinem Vorgarten und auf deinem Grundstück gammelt keiner
function pushOut(p, x1, z1, x2, z2) {
  if (p.x <= x1 || p.x >= x2 || p.z <= z1 || p.z >= z2) return false;
  const m = Math.min(p.x - x1, x2 - p.x, p.z - z1, z2 - p.z);
  if (m === p.x - x1) p.x = x1; else if (m === x2 - p.x) p.x = x2; else if (m === p.z - z1) p.z = z1; else p.z = z2;
  return true;
}
function keepOut(n, p) {
  if (n.inside) return; let hit = pushOut(p, 26, 17, 46.5, 27);
  if (n.role !== 'mate' && !n.follow && n.state !== 'fight') {
    hit = pushOut(p, 16, 27, 57, 47.5) || hit;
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
  // weit weg reicht jedes vierte Bild
  if (n.life && n.state === 'idle' && p.distanceTo(player.position) > 40) { n.acc = (n.acc || 0) + dt; n.turn = ((n.turn ?? (Math.random() * 4 | 0)) + 1) % 4; if (n.turn) return; dt = Math.min(.25, n.acc); n.acc = 0; } else n.acc = 0;
  n.cool -= dt; n.t -= dt; n.speed = 0;
  if (inside.now ? !n.inside && !companion(n) : n.inside) { n.obj.visible = false; if (inside.now && n.state === 'fight' && n.target === P && Math.hypot(p.x - player.position.x, p.z - player.position.z) < 13) { n.wait2 = (n.wait2 || 0) + dt; if (n.wait2 > 1.5) { n.wait2 = 0; n.inside = true; const d = inside.doorOf(inside.now.room).in; p.x = d.x; p.z = d.z; } } if (inside.now && companion(n)) return; return; }
  if (inside.now && companion(n) && !n.inside) { n.inside = true; } else if (!inside.now && companion(n)) n.inside = false;
  if (n.dead) n.state = 'ko';
  if (!n.ko && companion(n) && seatCompanion(n, dt)) return;
  if (n.state === 'ko') { if (n.slide) bodies.slide(n, dt); }
  else if (n.state === 'gaffen' || n.state === 'help') bodies.witness(n, dt);
  else if (n.state === 'fight') {
    const isP = n.target === P, tp = isP ? player.position : n.target?.obj.position;
    const d = tp ? p.distanceTo(tp) : 99;
    if (!tp || d > 25 || (isP ? P.ko : n.target.ko || !npcs.includes(n.target))) { n.state = 'idle'; n.t = 1; }
    else if (isP) {
      if (foes.fight(n, d, dt)) {
        n.cool = rnd(0.8, 1.5); n.punch = 0.3; n.hand = !n.hand; sfx.hit(p); if (Math.random() < 0.3) say(n.obj, pick(L.angry));
        if (fx.pille > 0) { n.state = 'idle'; n.target = null; say(n.obj, L.hug[0]); } else { hurt(rnd(4, 9), n); if (n.mug && !P.ko) under.rob(n); }
      }
    } else {
      const way = tp;
      n.yaw = Math.atan2(way.x - p.x, way.z - p.z);
      if (d > 1.3) n.speed = n.role === 'bulle' ? 5.2 : 3.6;
      else if (n.cool <= 0) {
        n.cool = rnd(0.8, 1.5); n.punch = 0.3; n.hand = !n.hand; sfx.hit(p);
        if (Math.random() < 0.3) say(n.obj, pick(L.angry));
        const dmg = rnd(4, 9);
        { n.target.hit = 0.4; if (Math.random() < 0.3) say(n.target.obj, pick(L.ouch)); n.target.hp -= dmg * 1.5; if (n.target.hp <= 0) { knockOut(n.target, false); if (n.role === 'crew') { n.target.lootable = true; n.target.t = 25; } } }
      }
    }
  } else if (n.state === 'search' || n.state === 'surrender') foes.other(n, dt);
  else if (n.state === 'call') {
    n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z);
    if (n.t <= 0) { n.state = 'idle'; callHelp(n); }
  } else if (n.fixed && n.state !== 'flee') {
    if (n.post?.kind === 'clerk' && p.distanceTo(player.position) < 5) n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z); else if (Math.hypot(p.x - n.spot.x, p.z - n.spot.z) > .5) { n.yaw = Math.atan2(n.spot.x - p.x, n.spot.z - p.z); n.speed = 1.4; }
  } else if (n.role === 'owner' || n.party || n.quest) {
    if (n.life) { routine.release(n); n.life = null; }
    if (p.distanceTo(player.position) < 6) n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z);
  } else if (n.role === 'mate') saga.follow(n);
  else if (n.role === 'foe' || n.role === 'taeter') { // Auftragsgegner bleiben, wo der Auftrag sie braucht
    if (n.state === 'flee') { n.yaw = Math.atan2(p.x - player.position.x, p.z - player.position.z); n.speed = n.pace || 4.4; if (n.t <= 0) n.state = 'idle'; }
    else { n.idle = 'Idle_FoldArms_Loop'; if (p.distanceTo(player.position) < 16) n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z); }
  }
  else if (!['dealer', 'boss', 'fence', 'crew', 'friend', 'worker', 'gast'].includes(n.role)) {
    if (n.state === 'flee') { const from = n.from || player.position; n.yaw = Math.atan2(p.x - from.x, p.z - from.z); n.speed = n.pace || 4.4; if (n.t <= 0) { n.state = 'idle'; n.from = null; n.pace = 0; } }
    else if (n.offer || n.client) { if (n.life && (n.life.spot || n.life.propKind || n.sit)) { routine.release(n); n.life.stage = 'warten'; n.life.t = 1; } if (p.distanceTo(player.position) < 6) n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z); n.idle = 'Idle_Loop'; }
    else if (foes.aware(n, dt)) { if (n.life && (n.life.spot || n.life.propKind)) { routine.release(n); n.life.stage = 'warten'; n.life.t = 1; } }
    else { if (!n.life) routine.adopt(n); routine.tick(n, dt); }
  } else if (n.role === 'crew' && biz.deal(n, dt)) {
    // verkauft gerade
  } else if (n.role === 'gast') { if (n.state === 'flee') { n.yaw = Math.atan2(p.x - player.position.x, p.z - player.position.z); n.speed = 3; } } else if (Math.hypot(p.x - n.spot.x, p.z - n.spot.z) > 1.5) {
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
    world.collide(p, n.life ? .28 : 0.4, !!n.inside);
  }
  keepOut(n, p);
  n.obj.rotation.y = n.yaw;
  const far = p.distanceTo(player.position), u = n.obj.userData;
  n.obj.visible = far < Math.min(78, level.far);
  u.mesh.castShadow = far < 18;
  if (n.state === 'fight') { n.consume = null; n.idle = 'Idle_Loop'; n.hook = n.role === 'bulle'; }
  // ferne Figuren nur jedes dritte Bild neu stellen, unsichtbare fast nie
  n.lag = (n.lag || 0) + dt;
  const every = !n.obj.visible ? 12 : far > 26 ? 3 : 1;
  if ((n.seq = (n.seq ?? (Math.random() * 12 | 0)) + 1) % every) return;
  animate(n.obj, n, n.lag); n.lag = 0;
  if (n.life) routine.hold(n, dt);
}

// ---------- Springen ----------
function jump() {
  if (!running || menuOpen || P.ko || P.air) return;
  if (P.ride || P.car) return toast('Erst aussteigen.');
  standUp();
  P.air = true; P.vy = fx.koks > 0 ? 8.6 : 6.2; P.airTime = 0;
}

const districts = makeDistricts(() => S, (d, st, why) => { toast(st === 2 ? `🌻 ${DISTRICTS[d].n} blüht auf!` : st === 0 ? `🏚️ ${DISTRICTS[d].n} verkommt.` : `${DISTRICTS[d].n} verändert sich.`); for (const c of [...world.chunks.values()]) if (districtOf(c.cx, c.cz) === d) stale.add(c.cx + ',' + c.cz); });
const stale = new Set(); // Kacheln, die neu gebaut werden müssen
const redraw = (cx, cz) => stale.add(cx + ',' + cz);
// Taten haben Folgen: der Ruf im Viertel leidet, die Leute bekommen Angst. Als Polizist wächst der Verdacht der Innere
const misdeed = v => { if (S.cop?.duty) { S.cop.heat = clamp(S.cop.heat + v * 2.5, 0, 100); return; } const d = districtAt(player.position); districts.respect(d, -v * 1.3); districts.scare(d, v * 4, S.time); };
// Wer um Hilfe ruft, holt die Mutigen aus der Nachbarschaft
function callHelp(n) { const help = npcs.filter(o => o !== n && !o.ko && o.brave && !['crew', 'friend', 'mate', 'worker', 'dealer'].includes(o.role) && o.obj.position.distanceTo(n.obj.position) < 25).slice(0, 2); for (const o of help) { o.state = 'fight'; o.target = P; say(o.obj, pick(L.angry)); } if (help.length) toast('📣 Die Nachbarn kommen zu Hilfe!'); misdeed(1); }
const inTown = () => districtAt(player.position);
const eco = makeEconomy({ state: () => S, player, toast, sfx, districts, inside: () => !!inside.now, openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), route: at => { closeMenu(); setRoute('pin', at); toast('📍 Navi ist an.'); }, misdeed, xp: v => story.xp(v), save: () => save(), laws: t => careers.laws(t), trade: () => careers.trade(), bought: k => careers.bought(k), taxRate: () => careers.taxRate(),
  landChanged: (id, whole) => { land.build(id); if (whole && id !== 'garten') { const [a, b] = id.split(':').map(Number); if (!S.land[id]) land.drop(id); redraw(a, b); } save(); }, propChanged: id => { const p = S.props[id], L = Object.entries(S.land).find(([, l]) => l.items.some(i => i.id === id)); if (L) { land.build(L[0]); if (inside.now?.room.id === id) { const v = land.views.get(L[0]), r = v?.rooms.find(q => q.id === id); if (r) { inside.swap(r); } } } else { const [a, b] = id.split(':').map(Number); if (inside.now?.room.id === id) { const r = inside.now.room; r.own = !!p; r.type = p?.use ? USES[p.use].room : r.base0 || r.type; r.shop = p?.use && USES[p.use].dem ? USES[p.use].room : p ? null : r.shop0 ?? r.shop; inside.rebuild(); } redraw(a, b); } save(); }, propSold: id => { for (const [pid, l] of Object.entries(S.land)) { const i = l.items.findIndex(q => q.id === id); if (i >= 0) { if (inside.now?.room.id === id) inside.leave(true); l.items.splice(i, 1); land.build(pid); if (pid !== 'garten') { const [a, b] = pid.split(':').map(Number); redraw(a, b); } } } },
  monthly: (book, notes) => { careers.monthly(book, notes); street.monthly(book, notes); gangs.monthly(book, notes); } });
const careers = makeCareers({ state: () => S, npcs, player, P, toast, districts, eco, spawnNPC, removeNPC, doors: (a, b) => people.doors(a, b), inside: () => !!inside.now, openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), mark: at => { duty = at; }, misdeed, dress: () => dress(), xp: v => story.xp(v), save: () => save(), skip: m => skip(m), gangs: { raid: () => gangs.raid() } });
let duty = null;
const gangs = makeGangs({ state: () => S, npcs, player, P, toast, districts, eco, spawnNPC, openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), redraw, kind: chunkKind, xp: v => story.xp(v) });
const street = makeStreet({ state: () => S, npcs, player, P, say, toast, sfx, ITEMS, districts, eco, gangs, inside: () => !!inside.now, openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), misdeed, send: (g, n) => gangs.send(g, n), xp: v => story.xp(v), save: () => save(), add: (k, v) => add(k, v), skip: m => skip(m), removeNPC, describe: n => people.describe(n), chat: n => chat(n), carNear: () => !!P.car || !!nearParked() || Math.hypot(truck.position.x - player.position.x, truck.position.z - player.position.z) < 14, laws: () => careers.laws(DISTRICTS[inTown()].t === 'city' ? 'city' : ['town', 'rost'].includes(inTown()) ? inTown() : 'umland'), turfCheck: () => under.turfCheck(), special: (k, r) => special(k, r) });
const inside = makeInside({ away: k => bodies.away(k), scene, world, player, P, npcs, glow: GLOW, time: () => S.time, spawnNPC, removeNPC, person: (q, room) => people.staff(q, room), resident: (room, f) => people.resident(room, f), mine: room => !!S.props[room.id] || room.home, finish: room => room.home ? { fill: fillHome(S.home, stageOf), plan: PLAN, paint: WALLS[S.home.wall][2], ground: FLOORS[S.home.floor][2] } : null, later: (t, f) => later(t, f), collide: (p, r) => world.collide(p, r), entered: r => entered(r), left: r => left(r) });
const people = makePeople({ npcs, player, world, spawnNPC, removeNPC, under: { ambient: p => under.ambient(p) }, districts, state: () => S, inside: () => !!inside.now, storm: () => weather.rain, max: () => touch ? 20 : 30 });
const foes = makeFoes({ npcs, player, P, say, toast, spawnNPC, world, state: () => S, inside: () => !!inside.now, peace: g => gangs.peace(g), uniform: g => UNIFORM[g], clear: (a, b) => arms.clear(a, b), gunfight: (n, d, dt) => arms.gunfight(n, d, dt), gunfightReady: () => !inside.now, seen: (x, z) => bodies.seen(x, z) });
const routine = makeRoutine({ npcs, player, world, scene, spawnNPC, removeNPC: n => removeNPC(n), say: (o, l) => say(o, l), puff: (...a) => puff(...a), state: () => S, inside: () => !!inside.now, wet: () => weather.rain || weather.kind === 'schnee', seen: (x, z) => bodies.seen(x, z), away: k => bodies.away(k), max: () => touch ? 20 : 30, bustle, lookFor: people.lookFor, drive: c => traffic.go(c), female: n => FEMALE.has(n), ambient: q => under.ambient(q), liveliness: p => (.7 + districts.bloom(districtAt(p)) / 160) * (1 - districts.fear(districtAt(p), S.time) / 250), fear: p => districts.fear(districtAt(p), S.time) });
const hunt = makeHunt({ scene, player, P, toast, has: ANIMALS, goods: GOODS, state: () => S, inside: () => !!inside.now, hurt: d => hurt(d), xp: v => story.xp(v), save: () => save(), ranger: () => { const p = player.position, n = spawnNPC(p.x + 14, p.z + 9, 'owner', null, { shirt: '#3f6a3a', pants: '#4a3a24', style: 'hat', beard: true }); n.name = 'Förster Tannert'; n.state = 'fight'; n.target = P; n.brave = true; toast('🌲 Der Förster! Wilderei mag er gar nicht.'); misdeed(1); } });
const traffic = makeTraffic({ scene, player, P, npcs, camera, world, driver: (c, back) => routine.driver(c, back), state: () => S, max: () => inside.now ? 0 : Math.round((touch ? 11 : 15) * (h => h < 5 ? .3 : h > 22 ? .5 : h >= 7 && h < 9 || h >= 16 && h < 18 ? 1.4 : 1)(when(S.time).h)), hit: c => { hurt(26); toast('🚗 Augen auf im Straßenverkehr!'); } });
hooks.bloom = id => 50; hooks.bloomAt = (cx, cz) => districts.bloom(districtOf(cx, cz)); hooks.prop = id => S.props[id]; hooks.covers = (x, z) => land.covers(x, z); hooks.sign = p => USES[p.use]?.sign; hooks.type = p => USES[p.use].room; hooks.demand = p => !!USES[p.use].dem; hooks.owned = id => !!S.land[id]; hooks.price = id => eco.landPrice(id); hooks.home = () => S.home;
const biz = makeBiz({ away: k => bodies.away(k), missions: () => saga.list(), extra: () => S.hostage ? line('🪢', S.hostage.name, 'ist dein „Gast“', 'st:hostage', 'Ansehen') : '', world, npcs, player, say, toast, spawnNPC, removeNPC, P, state: () => S, add: (k, v) => add(k, v), openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), misdeed, story: { xp: v => story.xp(v) }, fade: t => fade(t) });
const saga = makeSaga({ away: k => bodies.away(k), scene, route: at => { closeMenu(); setRoute('pin', at); toast('📍 Navi ist an.'); }, npcs, player, say, toast, spawnNPC, removeNPC, P, state: () => S, openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), story: { xp: v => story.xp(v) }, save: () => save(), takeCar: () => { exitCar(); sellNearest(); }, ownCar: () => P.car === truck });
const story = makeStory({ saga: () => saga.marker(), npcs, player, scene, world, say, toast, sfx, spawnNPC, removeNPC, state: () => S, add: (k, v) => add(k, v), openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu() });
const diary = makeDiary({ state: () => S, player, eco, districts, toast, inside: () => !!inside.now, doors: (a, b) => people.doors(a, b), town: p => townOf(districtAt(p)), openMenu: (t, h) => openMenu(t, h), route: at => { closeMenu(); setRoute('pin', at); toast('📍 Navi ist an.'); }, add: (k, v) => add(k, v), skip: m => skip(m), misdeed, xp: v => story.xp(v), save: () => save() });
const under = makeUnderworld({ away: k => bodies.away(k), npcs, player, scene, world, say, toast, spawnNPC, removeNPC, animate, P, story, state: () => S, inside: () => inside.now, openMenu: (t, h) => openMenu(t, h), closeMenu: () => closeMenu(), misdeed, peace: g => gangs.peace(g), dress: () => dress(), gunRows: () => arms.shopRows('guns'), nearCar: () => !!((P.car && P.car !== truck) || nearParked()), sellCar: () => { const t = nearParked(); if (P.car === truck) exitCar(); else if (P.car) { exitCar(); return sellNearest(); } if (t) { world.takeCar(t); freeCar(t.car.mesh); return true; } return false; } });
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
  many('car_horn', 4, 0.6, { vol: 0.8 }); misdeed(1.5); toast('🚨 Die Alarmanlage geht los!');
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
  if (arms.attack()) { foes.noise(player.position, S.w?.cur ? 40 : 10); return; }
  foes.noise(player.position, 8);
  P.cool = fx.brause > 0 ? 0.2 : 0.38; P.punch = 0.3; P.hand = !P.hand; sfx.whoosh();
  const p = player.position;
  let best = null, bd = 2.4;
  for (const n of npcs) {
    if (n.ko || ['crew', 'friend', 'mate', 'worker'].includes(n.role) || !!n.inside !== !!inside.now) continue;
    const dx = n.obj.position.x - p.x, dz = n.obj.position.z - p.z, d = Math.hypot(dx, dz);
    const front = (dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw)) / (d || 1);
    if (d < bd && (front > 0.1 || d < 1.3)) { best = n; bd = d; }
  }
  if (!best) return;
  P.yaw = Math.atan2(best.obj.position.x - p.x, best.obj.position.z - p.z);
  P.hook = Math.random() < 0.4; best.hit = 0.4;
  under.hitBy(best); best.hp -= rnd(10, 17) * (S.gear.ring ? 1.35 : 1) * (S.high > 35 ? 1.35 : 1) * (fx.ana > 0 ? 2.2 : 1);
  sfx.hit(best.obj.position); misdeed(best.foe || best.role === 'taeter' ? 0.05 : best.gang || best.mugger ? 0.15 : 0.6); shake = 0.25;
  if (Math.random() < 0.5) say(best.obj, pick(L.ouch));
  const q = best.obj.position;
  puff(q.x, height(q.x, q.z) + 1.9, q.z, '#ffe04a', 0.45, 0.5, 0.35);
  q.x += Math.sin(P.yaw) * 0.45; q.z += Math.cos(P.yaw) * 0.45; world.collide(q, 0.4);
  if (best.hp <= 0) knockOut(best, true);
  else if (best.brave) { if (best.state !== 'fight') say(best.obj, pick(L.angry)); best.state = 'fight'; best.target = P; }
  else { best.state = 'flee'; best.t = 5; say(best.obj, pick(L.scared)); }
}
const arms = makeWeapons({ away: k => bodies.away(k), scene, camera, world, npcs, player, P, say, toast, spawnNPC, removeNPC, state: () => S, knockOut: (n, me) => knockOut(n, me), hurt: (d, n) => hurt(d, n), shake: v => { shake = v; }, route: (a, b) => b, game: hunt.herd, hunt, floor: p => floorAt(p), under: { hitBy: n => under.hitBy(n) } });
function hurt(dmg, from) {
  if (P.ko) return;
  S.hp -= dmg * (fx.schmerz > 0 ? 0.35 : 1); shake = 0.35; standUp(); P.hit = 0.4;
  if (from && P.ride) { P.ride = false; }
  if (from && P.car) exitCar();
  flash('#ff2a2a');
  if (S.hp <= 0) {
    { const f = Math.min(S.money, 45); eco.book('Krankenhaus', -f); blackout(`K.O.! Du wachst zu Hause auf. Das Krankenhaus will ${f} €.`, true); }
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
  exitCar(); inside.leave(true); P.ko = true; P.ride = false; standUp(); closeMenu();
  $('black').textContent = msg; $('black').classList.add('on');
  setTimeout(() => {
    if (spot) { player.position.set(spot.x, 0, spot.z); world.update(spot.x, spot.z, true); world.collide(player.position, 0.5); }
    else if (home) player.position.set(36, 0, 33);
    else {
      player.position.x += rnd(-90, 90); player.position.z += rnd(-90, 90);
      world.update(player.position.x, player.position.z, true);
      world.collide(player.position, 0.5);
    }
    skip(180, true); S.hp = 60; S.energy = Math.max(S.energy, 45); S.high = 0; S.food = Math.max(S.food, 35); S.drink = Math.max(S.drink, 35);
    for (const k in fx) fx[k] = 0;
    careers.job(); for (const n of npcs) if (n.target === P) { n.state = 'idle'; n.target = null; }
    P.ko = false; $('black').classList.remove('on'); world.update(player.position.x, player.position.z, true);
  }, 2600);
}

// ---------- Konsum ----------
const fx = Object.fromEntries(Object.keys(DRUGS).map(k => [k, 0]));
// Wenn die Teile wirken, hören alle auf zu streiten
function calm() { for (const n of npcs) { if (n.state === 'fight') { n.state = 'idle'; n.target = null; n.idle = 'Dance_Loop'; n.t = 8; } } }
function wearOff(k) {
  toast(`${DRUGS[k].i} ${DRUGS[k].n} lässt nach.`);
  if (k === 'koks') { add('food', -30); add('fun', -35); add('drink', -12); toast('Absturz. Riesenhunger und miese Laune.'); sfx.bad(); }
  if (k === 'brause') { add('fun', -30); add('food', -20); sfx.bad(); }
}
const timers = [];
const later = (t, fn) => timers.push({ t, fn });
const bodies = makeBodies({ npcs, player, camera, state: () => S, spawnNPC: (...a) => spawnNPC(...a), removeNPC: n => removeNPC(n), say: (o, l) => say(o, l), flatten: (n, on) => flatten(n, on), inside: () => !!inside.now, far: () => level.far, ground: (x, z) => height(x, z), world });
useDealerBook(() => S.dealers ||= {}, (x, z) => { const q = new THREE.Vector3(x, 0, z); world.collide(q, .5); return Math.abs(q.x - x) + Math.abs(q.z - z) < .05 && !world.inWater(x, z); });
const props = makeProps({ world, player, ground: (x, z) => height(x, z), puff: (...a) => puff(...a), shake: v => { shake = Math.max(shake, v); } });
// Wer gerade etwas umfahren oder umrennen kann
function smashers() {
  const out = [], p = player.position; if (inside.now) return out;
  if (P.car || P.ride) { const v = P.vel || 0; out.push({ x: p.x, z: p.z, r: P.car ? 1.3 : .6, vx: Math.sin(P.yaw) * v, vz: Math.cos(P.yaw) * v, min: 2.5, me: true }); }
  else if (P.speed > 6) out.push({ x: p.x, z: p.z, r: .45, vx: Math.sin(P.yaw) * P.speed, vz: Math.cos(P.yaw) * P.speed, min: 6, me: true });
  for (const c of traffic.cars) if (c.v > 3 && Math.abs(c.x - p.x) < 60 && Math.abs(c.z - p.z) < 60) out.push({ x: c.x, z: c.z, r: 1.3, vx: Math.sin(c.yaw) * c.v, vz: Math.cos(c.yaw) * c.v, min: 3 });
  return out;
}
// Alles, was durchs Grün geht, biegt die Pflanzen weg; Fahrzeuge walzen Spuren und wirbeln Zeug auf
let rustle = 0;
const threats = [];
function stir(dt, p, indoors) {
  updateWind(dt, weather.kind, clock, p);
  threats.length = 0;
  if (!indoors) {
    const close = (x, z) => Math.abs(x - p.x) < 30 && Math.abs(z - p.z) < 30, v = P.vel || 0, vx = Math.sin(P.yaw) * v, vz = Math.cos(P.yaw) * v;
    if (P.car) stamp(p.x, p.z, 1.25, vx, vz, Math.abs(v) > .5);
    else if (P.ride) stamp(p.x, p.z, .8, vx, vz, Math.abs(v) > .5);
    else if (!P.ko) stamp(p.x, p.z, .36, Math.sin(P.yaw) * P.speed, Math.cos(P.yaw) * P.speed);
    else stamp(p.x, p.z, .8);
    threats.push({ x: p.x, z: p.z, r: P.car || P.ride ? 11 : P.speed > 5 ? 9 : 5 });
    for (const n of npcs) { const q = n.obj.position; if (n.inside || !close(q.x, q.z)) continue; stamp(q.x, q.z, n.ko ? .8 : .32); if (!n.ko) threats.push({ x: q.x, z: q.z, r: 3.5 }); }
    for (const a of life.list) { const q = a.obj.position; if (a.kind !== 'bird' && close(q.x, q.z)) stamp(q.x, q.z, a.kind === 'cat' ? .2 : a.kind === 'dog' ? .3 : .6); }
    for (const c of traffic.cars) if (close(c.x, c.z)) { stamp(c.x, c.z, 1.25, Math.sin(c.yaw) * c.v, Math.cos(c.yaw) * c.v, c.v > 1); threats.push({ x: c.x, z: c.z, r: 8 }); }
    // Halme, Staub und Rascheln dort, wo man durchs Grün bricht
    const sp = P.car || P.ride ? Math.abs(v) : P.speed || 0, plant = sp > 1.5 ? world.plantAt(p.x, p.z) : null;
    rustle -= dt;
    if (plant) {
      const tall = plant === 'mais' || plant === 'weizen';
      if (rustle <= 0) { rustle = tall ? .26 : .36; play('grass_step', { vol: Math.min(.9, (tall ? .35 : .15) + sp / 30) }); }
      if (P.car || P.ride) { const y = height(p.x, p.z), back = P.car ? 1.8 : .7, x = p.x - Math.sin(P.yaw) * back, z = p.z - Math.cos(P.yaw) * back; if (Math.random() < dt * sp * (tall ? 2.6 : 1)) motes.burst(plant === 'gras' ? 1 : 0, x, y, z, vx, vz, tall ? 3 : 1); if (Math.random() < dt * sp * .8) motes.burst(2, x, y, z, vx, vz); }
    } else if ((P.car || P.ride) && sp > 9 && Math.random() < dt * 5) motes.burst(1, p.x - Math.sin(P.yaw) * 2, height(p.x, p.z), p.z - Math.cos(P.yaw) * 2, vx, vz, 1); // Laub wirbelt hinter dem Wagen
  }
  motes.ground(dt, p, threats, (x, z) => height(x, z), (x, z) => !world.inWater(x, z) && !blockedAt(x, z), !indoors && uNight.value < .7);
}
const probe = new THREE.Vector3();
const blockedAt = (x, z) => { probe.set(x, 0, z); world.collide(probe, .3); return probe.x !== x || probe.z !== z; };
let camBlend = null; const camEnd = new THREE.Vector3(), qEnd = new THREE.Quaternion();
const doors = makeDoors({ world, inside, player, toast: t => toast(t), locked, knock: r => careers.doorTalk(r), riding: () => !!(P.car || P.ride), lift: t => floorMenu(t) });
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
  if (id === 'broetchen') { add('food', 34); add('hp', 4); } if (id === 'burger') { add('food', 60); add('fun', 8); } if (id === 'eintopf') { add('food', 55); add('hp', 20); } if (id === 'kuchen') { add('food', 20); add('fun', 14); } if (id === 'kaffee') { add('energy', 22); later(0.9, sfx.drink); } if (id === 'pflaster') { add('hp', 55); }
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
  breakin: ['🔓', 'Einbrechen'], immo: ['🏠', 'Haus'], kasse: ['🛒', 'Kasse'], parzelle: ['🏷️', 'Kaufen'], rathaus: ['🏛️', 'Rathaus'], bank: ['🏦', 'Bank'], tresor: ['🔐', 'Tresor'], klinik: ['🏥', 'Behandeln'], kirche: ['🙏', 'Beichten'], slot: ['🎰', 'Zocken'], table: ['🃏', 'Karten'], herd: ['🍳', 'Kochen'], dusche: ['🚿', 'Duschen'], spass: ['🎱', 'Spielen'], pump: ['⛽', 'Tanken'], game: ['🔪', 'Ausnehmen'], traffic: ['🚗', 'Kapern'], meet: ['💬', 'Ansprechen'],
  stash: ['🗄️', 'Suchen'], loot: ['🎒', 'Suchen'], hire: ['💼', 'Anheuern'], puff: ['💋', 'Puff'], friend: ['🤝', 'Reden'], worker: ['💋', 'Reden'], grow: ['🌱', 'Anbau'], car: ['🚗', 'Klauen'], exit: ['🚗', 'Aussteigen'], pockets: ['👖', 'Taschen'], boss: ['🏴', 'Boss'], fence: ['♻️', 'Hehler'],
  pet: ['🐶', 'Streicheln'], fridge: ['🧊', 'Kühlschrank'], tv: ['📺', 'Glotzen'],
  bottle: ['🍾', 'Flasche'], grill: ['🔥', 'Grillen'], kiosk: ['🏪', 'Kiosk'], sofa: ['🛋️', 'Sitzen'], trash: ['🗑️', 'Wühlen'],
  toilet: ['🚽', 'Dixi'], bed: ['🛏️', 'Pennen'], fire: ['♨️', 'Wärmen'], dealer: ['🕶️', 'Dealer'],
  moped: ['🛵', 'Fahren'], off: ['🛵', 'Absteigen'], stand: ['🧍', 'Aufstehen'], npc: ['💬', 'Quatschen'],
  tree: ['🪓', 'Hacken'], rock: ['⛏️', 'Klopfen'], scrap: ['🔧', 'Schrott'], store: ['🧱', 'Baumarkt'], gunshop: ['🔫', 'Waffen'], police: ['🚓', 'Wache'],
};
function target() {
  const p = player.position;
  if (inside.busy) return null;
  if (sitting) return { type: 'stand' };
  if (P.car) return { type: 'exit' };
  if (P.ride) return { type: 'off' };
  let best = null, bd = 9;
  const prey = !inside.now && hunt.nearest(p); if (prey) return { type: 'game', a: prey };
  for (const c of world.near(p.x, p.z)) for (const t of c.things) {
    if ((used.get(t.id) || 0) > clock || t.type === 'boss' || t.type === 'fence') continue;
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (t.type === 'door') { if (!inside.now && locked(t.room)) { const a = inside.atDoor(t.room, p); if (a.s > -.3 && a.s < doors.stop(t.room) + 1 && Math.abs(a.lat) < 1.3) { best = { type: 'breakin', room: t.room }; bd = 1; } } continue; }
    if (t.type === 'stairs') continue;
    if (d < t.r && d < bd) { best = t; bd = d; }
  }
  if (!inside.now && Math.hypot(moped.position.x - p.x, moped.position.z - p.z) < Math.min(2, bd)) return { type: 'moped' };
  if (!inside.now && !best) { const c = traffic.near(p); if (c) best = { type: 'traffic', c }; }
  const pet = !best && !inside.now && life.nearPet(p);
  if (pet && pet.happy <= 0) best = { type: 'pet', a: pet };
  for (const n of npcs) {
    if (!!n.inside !== !!inside.now) continue;
    const d = Math.hypot(n.obj.position.x - p.x, n.obj.position.z - p.z);
    if (n.fixed && !n.ko) continue;
    if (n.ko && n.lootable && d < 2.2) return { type: 'pockets', n };
    if ((n.offer || n.client) && d < 2.4 && !n.ko && n.state !== 'fight' && (!best || best.type === 'npc' || n.offer)) return { type: 'npc', n };
    if ((n.role === 'boss' || n.role === 'fence') && d < 2.8 && !n.ko && n.state !== 'fight') return { type: n.role, n };
    if (n.role === 'friend' && d < 3 && !n.ko) return { type: 'friend', n };
    if (n.role === 'worker' && d < 2.4 && !n.ko) return { type: 'worker', n };
    if (['mate', 'friend', 'worker'].includes(n.role)) continue;
    const own = (!best || best.type === 'npc') && d < 2.2 && !n.ko && n.state !== 'fight' && biz.actionFor(n);
    if (own) return { type: own, n };
    if ((!best || best.type === 'npc') && n.role === 'bewohner' && !n.homeless && !n.mugger && !n.offer && !n.client && !n.robbed && d < 2 && !n.ko && n.state !== 'fight' && n.state !== 'flee') return { type: 'meet', n };
    if ((!best || best.type === 'npc') && under.canSell(n) && d < 2 && !n.ko && n.state !== 'fight') return { type: 'meet', n };
    if (n.role === 'dealer' && d < 2.6 && !n.ko && n.state !== 'fight') return { type: 'dealer', n };
    if (!best && d < 2 && !n.ko && n.state !== 'fight') best = { type: 'npc', n };
  }
  return best;
}
function act() {
  if (!running || menuOpen || P.ko) return;
  const t = target(); if (!t) return;
  switch (t.type) {
    case 'breakin': breakIn(t.room); break;
    case 'immo': eco.open(inside.now.room); break;
    case 'kasse': { const r = inside.now.room; if (r.special === 'police') { careers.station(); break; } if (t.shop === 'casino' && r.shop !== 'casino') break; street.till(r, r.shop || t.shop); break; }
    case 'parzelle': openMenu('🏗️ Grundstück', `<p><b>${DISTRICTS[inTown()].n}</b></p><p>Hier kannst du fertige Gebäude aufstellen, vom Wohnwagen bis zum Hochhaus.</p>` + big('eco:buyland:' + t.parcel, `Kaufen · ${euro(eco.landPrice(t.parcel))}`, S.money < eco.landPrice(t.parcel))); break;
    case 'rathaus': isOpen('rathaus', S.time) ? careers.townhall() : toast(`🏛️ Geöffnet ${hoursText('rathaus')}.`); break;
    case 'bank': eco.bank(); break;
    case 'tresor': vault(); break;
    case 'klinik': openMenu('🏥 Krankenhaus', `<p>Dein Geld: <b>${euro(S.money)}</b></p>` + line('🩺', 'Komplett zusammenflicken', 'Gesundheit wieder voll', 'me:heal', '35 €', S.money < 35 || S.hp > 98) + line('💉', 'Ausnüchtern', 'Rausch sofort weg', 'me:sober', '15 €', S.money < 15)); break;
    case 'kirche': used.set(t.id, clock + 60); add('fun', 12); districts.respect(inTown(), 1.5); toast(pick(['🙏 „Mein Sohn, das dauert jetzt länger.“', '🙏 Der Pfarrer hört zu. Und schluckt.', '🙏 Dir ist leichter ums Herz.'])); break;
    case 'slot': gamble('slot'); break;
    case 'table': gamble('karten'); break;
    case 'herd': if (S.inv.roh) { S.inv.roh--; S.inv.wurst = (S.inv.wurst || 0) + 1; sfx.sizzle(); P.action = 'Interact'; P.use = 1.2; toast('🌭 In der Pfanne gebraten. Geht auch.'); } else if (S.goods.wild) { S.goods.wild--; S.inv.eintopf = (S.inv.eintopf || 0) + 2; sfx.sizzle(); toast('🍲 Zwei Portionen Wildeintopf!'); } else toast('🍳 Rohe Wurst oder Wildfleisch wäre gut.'); break;
    case 'dusche': used.set(t.id, clock + 60); add('fun', 10); add('high', -15); play('splash'); toast('🚿 Frisch wie lange nicht.'); break;
    case 'spass': used.set(t.id, clock + 25); add('fun', 20); play('wood'); toast(pick(['🎱 Du gewinnst gegen dich selbst.', '⚽ Tooor!', '🎱 Die Acht fällt. Aus Versehen.'])); break;
    case 'pump': used.set(t.id, clock + 30); if (eco.spend(12, 'Tanken')) toast('⛽ Vollgetankt. Riecht nach Freiheit.'); break;
    case 'game': hunt.skin(t.a); break;
    case 'traffic': hijack(t.c); break;
    case 'meet': street.meet(t.n); break;
    case 'grow': {
      const o = t.p, k = o.k || o.t, g = GROW[k], sup = SUPPLY[g.need];
      if (o.g === undefined) {
        if ((S.supply[g.need] || 0) < g.c) { toast(`Dir fehlt ${g.c}× ${sup.n}. Gibt's im Baumarkt.`); break; }
        S.supply[g.need] -= g.c; o.g = g.time; play(k === 'brenner' ? 'pour' : 'paper'); toast(`${g.i} Läuft. Fertig in ${Math.round(g.time / 60 * 10) / 10} Minuten.`);
      } else if (o.g > 0) { toast(`Noch ${Math.ceil(o.g)} Sekunden.`); break; }
      else { S.inv[g.out] = (S.inv[g.out] || 0) + g.yield; S.stats.brewed = (S.stats.brewed || 0) + 1; if (S.stats.brewed === 1) toast('👥 Eigene Ware! Jetzt kannst du Leute mit 💼 anheuern.'); delete o.g; story.xp(10); play(k === 'brenner' ? 'clink' : 'paper'); toast(`${ITEMS[g.out].i} Geerntet: ${g.yield}× ${ITEMS[g.out].n}`); }
      P.action = 'PickUp_Table'; P.use = 1; showGrow(o); save(); break;
    }
    case 'car': stealCar(t); break;
    case 'pockets': P.yaw = Math.atan2(t.n.obj.position.x - player.position.x, t.n.obj.position.z - player.position.z); searchPockets(t.n); break;
    case 'hire': biz.hireMenu(t.n); break;
    case 'puff': biz.puffMenu(); break;
    case 'friend': saga.talk(t.n); break;
    case 'worker': t.n.yaw = Math.atan2(player.position.x - t.n.obj.position.x, player.position.z - t.n.obj.position.z); biz.workerMenu(t.n); break;
    case 'exit': exitCar(); break;
    case 'boss': play('lever', { vol: 0.4 }); if (S.gang?.id !== t.n.spot.gang) say(t.n.obj, L.boss[0]); else say(t.n.obj, L.boss[S.gang.debt ? 3 : 1]); under.bossMenu(t.n.spot.gang); break;
    case 'fence': say(t.n.obj, pick(L.fence)); under.fenceMenu(); break;
    case 'pet': { const a = t.a; a.happy = 3; P.yaw = Math.atan2(a.obj.position.x - player.position.x, a.obj.position.z - player.position.z); P.action = 'PickUp_Table'; P.use = 1.2; add('fun', 6); play(a.kind === 'dog' ? 'dog_bark' : a.kind === 'cat' ? 'cat_meow' : ['cow', 'bull'].includes(a.kind) ? 'cow' : 'breath', { at: a.obj.position }); for (let i = 0; i < 4; i++) puff(a.obj.position.x, 1 + i * 0.2, a.obj.position.z, '#ff6a9a', 0.14, 0.9, 1); toast(a.kind === 'dog' ? 'Guter Hund! Er liebt dich. Als Einziger.' : 'Die Katze duldet dich. Kurz.'); break; }
    case 'stash': case 'loot': case 'fridge': street.search(t); break;
        case 'tv': used.set(t.id, clock + 30); add('fun', 14); play('lever', { vol: 0.5 }); toast(pick(['Verkaufssender: Messerblock nur heute 19,99.', 'Talkshow: „Mein Nachbar grillt mein Sofa!“', 'Autorennen. Du fieberst mit.', 'Testbild. Irgendwie beruhigend.'])); break;
    case 'tree': gather(t, 'holz', 'TreeChopping_Loop'); break;
    case 'rock': gather(t, 'stein', 'TreeChopping_Loop'); break;
    case 'scrap': gather(t, 'schrott', 'Interact'); break;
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
    case 'sofa': play('thud', { vol: 0.5 }); sitting = t; P.sit = true; player.position.set(t.x, 0, t.z); P.seatY = t.seatY || 0; P.yaw = t.yaw ?? (t.face > 0 ? 0 : Math.PI) + (t.rot || 0); toast('Füße hoch. Du erholst dich.'); break;
    case 'stand': standUp(); break;
    case 'grill': if (S.inv.roh > 0) { P.action = 'Interact'; P.use = 1.5; openGrill(); } else toast('Keine rohe Wurst. Kauf welche am Kiosk.'); break;
    case 'kiosk': play('clink', { vol: 0.5 }); openShop(); break;
    case 'dealer': say(t.n.obj, pick(L.dealer)); openDealer(t.n.spot); break;
    case 'toilet': used.set(t.id, clock + 40); add('fun', 5); add('high', -8); play('toilet'); toast(pick(['Du willst nicht wissen, wie es da drin aussah.', 'Erleichtert. Kein Klopapier.'])); break;
    case 'fire': add('fun', 8); used.set(t.id, clock + 20); toast('Schön warm. Riecht nach verbranntem Reifen.'); break;
    case 'bed': bedMenu(); break;
    case 'moped': P.ride = true; play('car_start', { vol: 0.25, rate: 1.5 }); break;
    case 'off': P.ride = false; P.sit = false; later(0, persist); moped.position.set(player.position.x, 0, player.position.z); player.position.x += Math.cos(P.yaw) * 1.1; player.position.z -= Math.sin(P.yaw) * 1.1; world.collide(player.position, 0.45); break;
    case 'npc': {
      if (story.deliver(t.n) || story.talk(t.n)) break;
      if (t.n.life) toast('💬 ' + routine.describe(t.n));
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
  const thick = world.plantAt(p.x, p.z); if (thick === 'mais') max *= .84; else if (thick === 'weizen') max *= .91; // dichte Pflanzen bremsen nur leicht
  let v = P.vel || 0;
  if (brake) v = v > 0.3 ? Math.max(0, v - 30 * dt) : Math.max(-5, v - 7 * dt); // aus dem Stand: rückwärts
  else if (gas) v += (max - v) * Math.min(1, dt * (car ? 0.9 : 1.4));
  else v *= Math.max(0, 1 - dt * 0.9);
  if (Math.abs(v) < 0.05) v = 0;
  if (S.high > 30) steer += Math.sin(clock * 2.3) * (S.high - 30) / 140;
  P.yaw -= clamp(steer, -1, 1) * clamp(v / 6, -1, 1) * (car ? 1.8 : 2.4) * dt;
  p.x += Math.sin(P.yaw) * v * dt; p.z += Math.cos(P.yaw) * v * dt; S.stats.dist += Math.abs(v) * dt;
  const wx = p.x, wz = p.z, sp = Math.abs(v);
  world.collide(p, car ? 1.3 : 0.7, false, sp > 2.5); // mit Schwung geht Kleinkram zu Bruch statt im Weg zu stehen
  if (sp > 3 && sp <= 8 && Math.hypot(p.x - wx, p.z - wz) > sp * dt * 0.5) { play('thud', { vol: .6 }); shake = Math.max(shake, .2); v *= .4; }
  if (sp > 8 && Math.hypot(p.x - wx, p.z - wz) > sp * dt * 0.5) { play('crash', { vol: Math.min(1, sp / 16) }); shake = 0.4; v = 0; }
  P.vel = v; P.roll = sp; P.steer = clamp(steer, -1, 1);
  if (sp > 2) {
    if (Math.random() < dt * 7) puff(p.x - Math.sin(P.yaw) * (car ? 2.3 : 1), height(p.x, p.z) + 0.4, p.z - Math.cos(P.yaw) * (car ? 2.3 : 1), '#888888', 0.3, 0.6, 0.8);
    for (const n of [...npcs]) if (!n.ko && n.role !== 'biker' && !companion(n) && n.obj.position.distanceTo(p) < (car ? 2 : 1.2) && sp > 6) { sfx.hit(n.obj.position); misdeed(1.5); if (car) { shake = 0.25; runOver(n); } else knockOut(n, true); }
  }
  if (look.id === null && opt.follow !== 0) camYaw += Math.atan2(Math.sin(P.yaw - camYaw), Math.cos(P.yaw - camYaw)) * dt * 2.2;
}
for (const [id, key] of [['bGas', 'gas'], ['bBrake', 'brake']]) {
  const el = $(id), set = v => { pedal[key] = v; el.classList.toggle('on', v); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); set(true); try { el.setPointerCapture(e.pointerId); } catch { /* egal */ } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => set(false));
}

// ---------- Anbau ----------
const growers = function* () { for (const o of S.home.items) if (o.g > 0) yield o; for (const l of Object.values(S.land)) for (const o of l.items) if (o.g > 0) yield o; };
function showGrow(o) { if (S.home.items.includes(o)) { if (inside.now?.room.home) inside.rebuild(); } else for (const [id, l] of Object.entries(S.land)) if (l.items.includes(o)) land.build(id); }
function grow(dt) { for (const o of growers()) { const before = stageOf(o); o.g = Math.max(0, o.g - dt); if (stageOf(o) !== before) { showGrow(o); if (o.g === 0) toast(`${GROW[o.k || o.t].i} ${GROW[o.k || o.t].n} ist fertig!`); } } }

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

// ---------- Zeit ----------
let dayMark = null;
function passTime(min) {
  const a = when(S.time); S.time += min; const b = when(S.time); day = b.h / 24;
  if (b.d !== a.d) for (let d = a.d + 1; d <= b.d; d++) { eco.day(); if (d % MONTH === 0) { const r = eco.month(d * DAY); if (r) later(1.2, () => { if (!menuOpen && !P.car && !P.ride) eco.report(); else toast('📊 Monatsabrechnung liegt im 📱 Handy.'); }); } else toast(`🌅 ${when(d * DAY + 1).dayName}, ${when(d * DAY + 1).dom}. ${when(d * DAY + 1).monthName}`); if (seasonOf(d * DAY + 1) !== seasonOf(d * DAY - 9)) toast(`🍂 Es ist ${SEASONS[seasonOf(d * DAY + 1)]}.`); }
}
// Zeit überspringen (Schlafen, Arbeiten): Stunden vergehen, Pflanzen wachsen weiter
function skip(min, silent) { grow(min * (S.dayLen || 12) * 60 / DAY); passTime(min); if (!silent) { flash('#000000'); flashT = 1.1; } if (inside.now) later(.05, () => inside.now && inside.rebuild()); }
function bedMenu() { const w = when(S.time), tomorrow = ((7 * 60 - w.m) % DAY + DAY) % DAY; openMenu('🛏️ Ab ins Bett', `<p>Es ist <b>${w.clock}</b>. Müdigkeit: ${Math.round(100 - S.energy)} %</p>` + big('me:sleep:' + Math.round(tomorrow), '🌅 Schlafen bis 7 Uhr') + big('me:sleep:120', '😴 Nickerchen, zwei Stunden') + big('me:sleep:' + Math.round(((20 * 60 - w.m) % DAY + DAY) % DAY), '🌙 Schlafen bis 20 Uhr') + (S.home.items.length ? '' : '')); }

// ---------- Drinnen ----------
const floorAt = p => inside.now ? inside.now.base : height(p.x, p.z);
function refreshStale() { if (!stale.size) return; const k = stale.values().next().value; stale.delete(k); const [a, b] = k.split(':').length > 1 ? k.split(':').map(Number) : k.split(',').map(Number); world.refresh(a, b); }
// null: die Tür ist offen. Sonst der Grund, warum sie zu bleibt
function locked(r) {
  const type = r.shop || r.type, open = isOpen(type, S.time), mine = S.props[r.id] || r.home;
  if (mine || r.special === 'police' || r.special === 'klinik' || r.public && open || r.type === 'hq' && S.gang || S.time - (r.broke ?? -1e9) < 90) return null;
  return r.public ? `🔒 Geschlossen. Geöffnet ${hoursText(type)}.` : r.type === 'hq' ? '🔒 Nur für Mitglieder.' : '🔒 Abgeschlossen. Hier wohnt jemand anders.';
}
function breakIn(r) {
  const night = when(S.time).h > 22 || when(S.time).h < 6, quiet = S.gear.brech; play(quiet ? 'metal_light' : 'crash', { vol: .5 }); story.xp(3); r.broke = S.time; if (Math.random() < (quiet ? .08 : night ? .2 : .38)) { misdeed(1.5); toast('👀 Das hat jemand gesehen!'); } inside.enter(r);
}
function entered(r) { const n = r.title || r.name; if (inside.now.floor === 0) toast(`${r.home ? '🔑' : '🚪'} ${n}${r.floors > 1 ? ` · ${r.floors} Etagen` : ''}`); camBlend = { pos: camera.position.clone(), q: camera.quaternion.clone(), t: 0 }; camPitch = Math.min(camPitch, .42); tip('drin', '🚪 Raus geht es, indem du einfach durch die Tür läufst. Mit 🗄️ kannst du Schränke durchsuchen.'); if (r.home) tip('heim', '🛋️ Unten auf 🔨 tippen: Möbel kaufen, umstellen, Wände streichen.'); }
function left(r) { camBlend = { pos: camera.position.clone(), q: camera.quaternion.clone(), t: 0 }; world.update(player.position.x, player.position.z); }
function floorMenu(t) { const { room, floor } = inside.now; openMenu(t.lift ? '🛗 Aufzug' : '🪜 Treppenhaus', Array.from({ length: room.floors }, (_, i) => room.floors - 1 - i).map(i => line(i ? '🏢' : '🚪', i ? `${i}. Etage` : 'Erdgeschoss', i === floor ? 'Hier bist du' : '', 'me:floor:' + i, 'Hin', i === floor)).join('')); }
function vault() { const r = inside.now.room, w = when(S.time); if (used.get('tresor') > clock) return toast('🔐 Leer. Das warst du.'); if (isOpen('bank', S.time)) return toast('🔐 Während der Öffnungszeit? Mutig, aber nein.'); if (!S.gear.brech) return toast('🔐 Ohne Brechstange keine Chance. Die hat Schrott-Ede.'); used.set('tresor', clock + 3000); const v = Math.round(rnd(700, 1900)); eco.book('Beute', v); play('crash'); misdeed(5); toast(`🔐 ${euro(v)}! Und jetzt nichts wie weg!`); void r; void w; }
const bet = { v: 10 };
function gamble(k, text = '') { const m = Math.max(5, bet.v); openMenu(k === 'slot' ? '🎰 Einarmiger Bandit' : '🃏 Höchste Karte', `<p>Dein Geld: <b>${euro(S.money)}</b></p>${text}` + chips([5, 10, 25, 100, 500].map(v => chip(`me:bet:${v}:${k}`, v + ' €', bet.v === v))) + big('me:spin:' + k, k === 'slot' ? `Ziehen · ${m} €` : `Karte ziehen · ${m} €`, S.money < m)); }
function special(k, r) {
  if (k === 'waffen') return openGuns(); if (k === 'baumarkt') return openStore(); if (k === 'mode' || k === 'barber') return openTailor(k, player.position); if (k === 'bank') return eco.bank(); if (k === 'casino') return gamble('karten'); if (k === 'puff') return biz.puffMenu();
  if (k === 'werkstatt') return openMenu('🔧 Werkstatt', `<p>Dein Geld: <b>${euro(S.money)}</b></p>` + [['🛞', 'Bessere Reifen', 'Mehr Halt in Kurven', 'reifen', 220], ['⚙️', 'Motor aufbohren', 'Dein Truck wird schneller', 'motor', 480]].map(([i, n, d, id, p]) => line(i, n, d, 'me:tune:' + id, S.gear[id] ? '✓' : p + ' €', S.gear[id] || S.money < p)).join(''));
}
function hijack(c) { P.action = 'Interact'; P.use = .8; const mesh = traffic.take(c); misdeed(2); story.xp(10); play('car_horn', { vol: .5 }); const n = spawnNPC(mesh.position.x + 1.8, mesh.position.z + 1.8, 'bewohner'); if (Math.random() < .35) { n.brave = true; n.state = 'fight'; n.target = P; } else { n.state = 'flee'; n.t = 8; } say(n.obj, pick(L.alarm)); world.parkCar(mesh, mesh.rotation.y); const t = world.loose.things.find(q => q.car.mesh === mesh); if (t) enterCar(t); }
function chat(n) {
  if (story.deliver(n) || story.talk(n)) return; if (n.life) toast('💬 ' + routine.describe(n)); n.yaw = Math.atan2(player.position.x - n.obj.position.x, player.position.z - n.obj.position.z); n.state = 'idle'; n.t = 4; const ruf = districts.ruf(inTown());
  if (S.pol.run && !n.voted) { n.voted = true; const ok = Math.random() < .6 + ruf / 200; S.pol.run.v = clamp(S.pol.run.v + (ok ? 1.6 : -.6), 0, 95); toast(ok ? '🗳️ „Meine Stimme hast du!“' : '🗳️ „Politiker? Pfui.“'); }
  if (ruf < -35) { say(n.obj, pick(L.snob)); toast(`😠 In ${DISTRICTS[inTown()].n} mag dich keiner.`); } else if (Math.random() < 0.25 && S.inv.kippe > 0) { S.inv.kippe--; S.money += 2; say(n.obj, L.kippe[0]); } else if (Math.random() < 0.2) { S.inv.bier = (S.inv.bier || 0) + 1; say(n.obj, L.gift[0]); } else say(n.obj, pick(n.snob ? L.snob : n.homeless ? L.homeless : n.gang ? L.gangchat : L.chat));
  add('fun', 3); districts.respect(inTown(), .8);
}

// ---------- Handy und Befehle ----------
function phone() {
  const d = inTown(), ruf = districts.ruf(d); openMenu('📱 Dein Handy', `<p>📍 <b>${placeName(player.position)}</b> · ${when(S.time).dayName}, ${when(S.time).clock}</p>` + bar('Zustand hier', districts.bloom(d)) + bar('Dein Ruf hier', 50 + ruf / 2) +
    line('📅', 'Kalender', S.dates?.some(q => !q.ok) ? '<b style="color:#ffd21f">Neue Einladung!</b>' : 'Termine, Wahltag, Monatsende', 'date:menu', 'Öffnen') + line('🏢', 'Immobilien', 'Häuser, Mieter, Läden, Land, Bank', 'eco:list', 'Öffnen') + line('👥', 'Deine Leute', 'Anheuern, einteilen, Missionen', 'me:crew', 'Öffnen') + line('🏴', 'Gangs und Gebiete', 'Frieden, Angriff, eigene Gebiete', 'gang:menu', 'Öffnen') + line('🏢', S.firm ? S.firm.n : 'Firma', S.firm ? 'Chefetage' : 'im Rathaus oder hier gründen', 'job:firm', 'Öffnen') + line('🤫', 'Einfluss kaufen', 'Polizei, Richter, Zeitung', 'job:influence', 'Öffnen') + line('🪢', 'Entführung', S.hostage ? S.hostage.name : 'niemand da', 'st:hostage', 'Öffnen', !S.hostage) + line('📊', 'Viertel', 'Wie geht es den Orten?', 'me:places', 'Ansehen'));
}
function places() { openMenu('📊 Viertel und Orte', Object.entries(DISTRICTS).filter(([, d]) => d.t !== 'gang' && d.t !== 'land').map(([k, d]) => `<p><b>${d.n}</b></p>` + bar('Zustand', districts.bloom(k)) + bar('Ruf', 50 + districts.ruf(k) / 2)).join('')); }
function command(cmd) {
  const a = cmd.split(':'), [area, ...rest] = a;
  if (area === 'eco') return eco.button(rest); if (area === 'st') return street.button(rest); if (area === 'job') return careers.button(rest); if (area === 'gang') return gangs.button(rest); if (area === 'date') return diary.button(rest);
  const [what, x, y] = rest;
  if (what === 'crew') return biz.crewMenu(); if (what === 'phone') return phone(); if (what === 'places') return places(); if (what === 'floor') { closeMenu(); return inside.toFloor(+x); }
  if (what === 'sleep') { const m = +x || 1440; closeMenu(); skip(m); S.energy = clamp(S.energy + m / 4.4, 0, 100); S.hp = clamp(S.hp + m / 5, 0, 100); add('high', -100); add('food', -m / 34); add('drink', -m / 40); for (const k in fx) fx[k] = 0; toast(`😴 Aufgewacht um ${when(S.time).clock}. Spielstand gespeichert.`); return save(); }
  if (what === 'heal' && eco.spend(35, 'Krankenhaus')) { S.hp = 100; toast('🩺 Wie neu. Fast.'); return closeMenu(); } if (what === 'sober' && eco.spend(15, 'Krankenhaus')) { S.high = 0; return closeMenu(); }
  if (what === 'bet') { bet.v = +x; return gamble(y); } if (what === 'spin') { if (S.money < bet.v) return; eco.book('Glücksspiel', -bet.v); let txt; if (x === 'slot') { const I = ['🍺', '🍒', '🔔', '💎', '7️⃣'], q = [pick(I), pick(I), pick(I)], same = q[0] === q[1] && q[1] === q[2], two = q[0] === q[1] || q[1] === q[2] || q[0] === q[2], w = same ? bet.v * (q[0] === '7️⃣' ? 25 : 12) : two ? Math.round(bet.v * .9) : 0; if (w) eco.book('Glücksspiel', w); play('lever'); if (w > bet.v) sfx.coin(); txt = `<p style="font-size:44px;text-align:center">${q.join(' ')}</p><p style="text-align:center">${same ? `Jackpot! +${euro(w)}` : two ? `Fast. ${euro(w)} zurück` : 'Nix.'}</p>`; } else { const me = 2 + (Math.random() * 13 | 0), he = 2 + (Math.random() * 13 | 0), n = v => v > 10 ? ['Bube', 'Dame', 'König', 'Ass'][v - 11] : v; if (me > he) { eco.book('Glücksspiel', bet.v * 2); sfx.coin(); } else if (me === he) eco.book('Glücksspiel', Math.round(bet.v / 2)); play('paper'); txt = `<p style="text-align:center;font-size:20px">Du: <b>${n(me)}</b> · Bank: <b>${n(he)}</b></p><p style="text-align:center">${me > he ? 'Gewonnen!' : me === he ? 'Gleichstand. Halber Einsatz zurück.' : 'Verloren.'}</p>`; } return gamble(x, txt); }
  if (what === 'tune' && eco.spend(x === 'motor' ? 480 : 220, 'Werkstatt')) { S.gear[x] = 1; play('wrench'); toast('🔧 Eingebaut.'); return special('werkstatt'); }
}
// Neues wird Schritt für Schritt erklärt, jeder Tipp nur einmal
function tip(k, text) { if (S.tips[k]) return; S.tips[k] = 1; later(2.8, () => toast(text)); }
let tipT = 0;
function tips(dt) {
  if ((tipT -= dt) > 0) return; tipT = 2; const p = player.position, k = chunkKind(Math.floor(p.x / 64), Math.floor(p.z / 64)), d = inTown();
  if (S.tips.ort !== d && !inside.now) { S.tips.ort = d; toast(`📍 ${placeName(p)}`); } if (S.energy < 22) tip('muede', '😴 Du wirst müde. Leg dich zu Hause ins Bett.'); if (k === 'bauland') tip('bau', '🏗️ Zwischen rot-weißen Pfosten kannst du Land kaufen und bebauen.'); if (['forest', 'berg'].includes(k)) tip('jagd', '🦌 Hier gibt es Wild. Folge den Spuren am Boden und schleich dich an. Jagdschein gibt es im Rathaus.');
  if (!inside.now && (d === 'zentrum' || d === 'alt')) tip('stadt', '🏙️ Blechstadt! Rathaus, Bank, Casino und Polizei findest du über die Karte.'); if (S.money > 700 && S.tips.drin) tip('kauf', '🏠 Du hast genug für dein erstes Haus. Such drinnen neben der Tür das 🏠.'); if (when(S.time).dom === MONTH) tip('monat', '📊 Heute Nacht ist Monatsende. Dann kommt die Abrechnung.');
}

// ---------- Bauen: fertige Gebäude und Deko draußen, Möbel im Trailer ----------
let building = null; // { indoor, pid, cat, t, r, mode: neu | um | weg, hold }
const atHome = () => !!inside.now?.room.home;
const STYLE = { '🎨 Wände': ['wall', WALLS], '🟫 Boden': ['floor', FLOORS], '🏠 Außen': ['paint', OUTSIDE], '🪵 Veranda': ['porch', PORCH] }, HOME_CATS = [...Object.keys(FURN_CATS), ...Object.keys(STYLE)];
const priceOut = k => BUILDS[k] ? Math.round(BUILDS[k].p * careers.discount()) : DECO[k].p;
function startBuild() {
  if (!running || menuOpen || P.ko || P.ride || P.car || inside.busy) return; const home = atHome(), P0 = !inside.now && parcelAt(player.position.x, player.position.z); if (!home && !S.land[P0?.id]) return; standUp();
  building = home ? { indoor: true, t: 'sofa', cat: HOME_CATS[0], r: 0, mode: 'neu', at: performance.now() } : { pid: P0.id, t: P0.id === 'garten' ? 'blumen' : 'huette', cat: P0.id === 'garten' ? '🦩 Deko' : '🏠 Gebäude', r: 0, mode: 'neu', at: performance.now() };
  if (!home) { if (P0.id === 'garten') building.t = 'bank'; camPitch = Math.max(camPitch, 0.62); camDist = Math.max(camDist, 13); land.outline(P0); } document.body.classList.add('building'); fillPalette(); markPiece(); tip(home ? 'moebel' : 'gebaeude', home ? '🛋️ Lauf dorthin, wo es stehen soll. Grün heißt: passt.' : '🏗️ Der Rahmen vor dir zeigt, wo es hinkommt. Grün heißt: passt.');
}
function stopBuild() { building = null; document.body.classList.remove('building'); land.preview(null); land.outline(null); ghost(null); save(); }
function fillPalette() {
  const cats = building.indoor ? HOME_CATS : Object.keys(LAND_CATS); $('cats').innerHTML = cats.map(c => `<button data-cat="${c}" class="${c === building.cat ? 'on' : ''}">${c}</button>`).join(''); const h = S.home;
  if (building.indoor) { const st = STYLE[building.cat]; $('palette').innerHTML = st ? st[1].map((v, i) => { const on = h[st[0]] === i, have = !v[1] || h.own.includes(st[0] + i); return `<button data-style="${st[0]}:${i}" class="${on ? 'on' : ''}"><span style="color:${st[0] === 'porch' ? '#a8804f' : st[0] === 'floor' ? v[2][0] : v[2]}">⬤</span>${v[0]}<small>${on ? 'aktiv' : have ? 'gehört dir' : v[1] + ' €'}</small></button>`; }).join('') : FURN_CATS[building.cat].split(' ').map(k => `<button data-piece="${k}"><span>${FURN[k].i}</span>${FURN[k].n}<small>${h.store[k] ? 'im Lager: ' + h.store[k] : FURN[k].p + ' €'}</small></button>`).join(''); }
  else $('palette').innerHTML = LAND_CATS[building.cat].filter(k => building.pid !== 'garten' || !BUILDS[k] || BUILDS[k].p < 800).map(k => { const q = BUILDS[k] || DECO[k]; return `<button data-piece="${k}"><span>${q.i}</span>${q.n}<small>${priceOut(k)} €</small></button>`; }).join('');
  $('palette').scrollLeft = 0;
}
$('cats').addEventListener('click', e => { const c = e.target.closest('button')?.dataset.cat; if (!c || !building) return; building.cat = c; building.mode = 'neu'; building.hold = null; building.r = 0; building.t = building.indoor ? FURN_CATS[c]?.split(' ')[0] || building.t : LAND_CATS[c][0]; fillPalette(); markPiece(); });
function markPiece() {
  for (const b of $('palette').children) b.classList.toggle('on', b.dataset.style ? b.classList.contains('on') : building.mode === 'neu' && b.dataset.piece === building.t); $('bDel').classList.toggle('on', building.mode === 'weg'); $('bMove').classList.toggle('on', building.mode === 'um');
  $('bPlace').textContent = building.mode === 'weg' ? '💰 Verkaufen' : building.mode === 'um' ? (building.hold ? '✅ Absetzen' : '🤚 Aufheben') : STYLE[building.cat] ? '👆 Oben wählen' : '✅ Hinstellen'; $('bPlace').disabled = !!STYLE[building.cat] && building.mode === 'neu';
}
const turn = () => { if (building) building.r = building.indoor ? (building.r + 45) % 360 : (building.r + 1) % 4; };
// Was gerade vor dir liegt
const itemsHere = () => building.indoor ? S.home.items : S.land[building.pid].items;
function aim() {
  const p = player.position, k = building.hold ? building.hold.k || building.hold.t : building.t;
  if (building.indoor) { const q = { t: k, r: building.r, x: 0, z: 0 }, [w, d] = foot(q), room = inside.now.room, reach = .55 + Math.max(Math.abs(Math.sin(P.yaw)) * w, Math.abs(Math.cos(P.yaw)) * d) / 2; q.x = clamp(p.x - room.cx + Math.sin(P.yaw) * reach, -HOME.W / 2 + w / 2 + .02, HOME.W / 2 - w / 2 - .02); q.z = clamp(p.z - room.cz + Math.cos(P.yaw) * reach, -HOME.D / 2 + d / 2 + .02, HOME.D / 2 - d / 2 - .02); q.x = Math.round(q.x * 20) / 20; q.z = Math.round(q.z * 20) / 20; return q; }
  const q = { k, r: building.r, x: 0, z: 0 }, [a, b, c, d] = rectOf(q), hw = (c - a) / 2, hd = (d - b) / 2, line2 = DECO[k]?.line, reach = Math.max(1.3, Math.abs(Math.sin(P.yaw)) * hw + Math.abs(Math.cos(P.yaw)) * hd + 1.1), A = parcelById(building.pid), g = DECO[k]?.flat || line2 ? 1.25 : .5; q.x = clamp(Math.round((p.x + Math.sin(P.yaw) * reach) / g) * g, A.x0 + hw, A.x1 - hw); q.z = clamp(Math.round((p.z + Math.cos(P.yaw) * reach) / g) * g, A.z0 + hd, A.z1 - hd); return q;
}
function victim() {
  const p = player.position; let best = -1, bd = building.indoor ? 1.7 : 5; itemsHere().forEach((o, i) => { let dx, dz, soft = 0; if (building.indoor) { const [w, d] = foot(o), x = p.x - inside.now.room.cx + Math.sin(P.yaw) * .8, z = p.z - inside.now.room.cz + Math.cos(P.yaw) * .8; dx = Math.max(0, Math.abs(o.x - x) - w / 2); dz = Math.max(0, Math.abs(o.z - z) - d / 2); soft = FURN[o.t].flat ? .5 : 0; } else { const [a, b, c, d] = rectOf(o), x = p.x + Math.sin(P.yaw) * 1.6, z = p.z + Math.cos(P.yaw) * 1.6; dx = Math.max(a - x, 0, x - c); dz = Math.max(b - z, 0, z - d); soft = DECO[o.k]?.flat ? 1.5 : 0; } const d = Math.hypot(dx, dz) + soft; if (d < bd) { bd = d; best = i; } }); return best;
}
const local = q => building.indoor ? { x: player.position.x - inside.now.room.cx, z: player.position.z - inside.now.room.cz } : player.position;
const reason = q => building.indoor ? whyNot(q, S.home.items.filter(o => o !== building.hold), local()) : whyNotLand(q, parcelById(building.pid), itemsHere().filter(o => o !== building.hold), local());
function changed(k) { if (building.indoor) inside.rebuild(); else { land.build(building.pid); if (building.pid !== 'garten' && (BUILDS[k] || DECO[k]?.tree || true)) { const [a, b] = building.pid.split(':').map(Number); if (BUILDS[k]) redraw(a, b); } } }
function place() {
  if (!building || !running) return; const items = itemsHere();
  if (building.mode === 'weg') {
    const i = victim(); if (i < 0) return toast('Hier steht nichts von dir.'); const o = items[i], k = o.k || o.t; if (BUILDS[k]) { if (S.props[o.id]) { const id = o.id; stopBuild(); return eco.show(id); } }
    items.splice(i, 1); const v = Math.floor((building.indoor ? FURN[k].p : DECO[k].p) * .6); eco.book('Möbel & Deko', v); sfx.coin(); toast(`💰 ${building.indoor ? FURN[k].n : DECO[k].n} verkauft: +${v} €`); changed(k); return save();
  }
  if (building.mode === 'um' && !building.hold) { const i = victim(); if (i < 0) return toast('Hier steht nichts von dir.'); building.hold = items[i]; building.r = items[i].r; play('wood', { vol: .5 }); return markPiece(); }
  const q = aim(), k = q.k || q.t, why = reason(q); if (why) { sfx.bad(); return toast(why); }
  if (building.hold) { Object.assign(building.hold, { x: q.x, z: q.z, r: q.r }); const p = S.props[building.hold.id]; if (p) { p.x = q.x; p.z = q.z; } building.hold = null; play('plank', { vol: .6 }); changed(k); markPiece(); return save(); }
  const price = building.indoor ? FURN[k].p : priceOut(k); if (building.indoor && S.home.store[k] > 0) S.home.store[k]--; else if (!eco.spend(price, BUILDS[k] ? 'Gebäude' : 'Möbel & Deko')) return;
  if (!building.indoor) q.id = 'b' + Date.now().toString(36) + (Math.random() * 99 | 0); items.push(q); story.xp(BUILDS[k] ? 40 : 2); P.action = 'Interact'; P.use = .6; many('hammer', BUILDS[k] ? 4 : 2, .22); play('plank', { delay: .5, vol: .6 });
  if (BUILDS[k]) { eco.built(q.id, k, q.x, q.z); districts.grow(districtAt(q), 1.5); toast(`🏗️ ${BUILDS[k].n} steht! Geh rein und such dir eine Nutzung aus.`); } else if (!building.indoor) districts.grow(districtAt(q), .15); changed(k); fillPalette(); markPiece(); save();
}
function applyStyle(code) {
  const [key, n] = code.split(':'), i = +n, h = S.home, v = STYLE[building.cat][1][i]; if (h[key] === i) return; if (v[1] && !h.own.includes(key + i)) { if (!eco.spend(v[1], 'Trailer')) return; h.own.push(key + i); } h[key] = i; play('paper'); if (key === 'paint' || key === 'porch') { redraw(0, 0); toast('🏠 Draußen siehst du es sofort.'); } else inside.rebuild(); fillPalette(); markPiece(); save();
}
let shadow = null, shadowK = '';
function ghost(q, ok) { if (!q) { if (shadow) scene.remove(shadow); shadow = null; shadowK = ''; return; } const f = FURN[q.t]; if (shadowK !== q.t) { if (shadow) scene.remove(shadow); shadow = new THREE.Mesh(new THREE.BoxGeometry(f.w, f.flat ? .06 : .75, f.d), new THREE.MeshBasicMaterial({ transparent: true, opacity: .45, depthWrite: false })); shadowK = q.t; scene.add(shadow); } const r = inside.now.room; shadow.position.set(r.cx + q.x, inside.now.base + (f.flat ? .08 : .42), r.cz + q.z); shadow.rotation.y = q.r * Math.PI / 180; shadow.material.color.set(ok ? '#7dff8a' : '#ff5a4a'); }
function updateBuild() {
  if (!building) return; if (P.ko || (building.indoor ? !atHome() : inside.now || !parcelNear())) return stopBuild(); const show = building.indoor ? ghost : land.preview;
  if (building.mode === 'neu' && STYLE[building.cat]) return show(null); if (building.mode !== 'neu' && !building.hold) { const i = victim(); return show(i < 0 ? null : itemsHere()[i], building.mode === 'um'); } const q = aim(); show(q, !reason(q));
}
const parcelNear = () => { const A = parcelById(building.pid), p = player.position; return p.x > A.x0 - 12 && p.x < A.x1 + 12 && p.z > A.z0 - 12 && p.z < A.z1 + 12; };

// ---------- Baumarkt und Wache ----------
function openGuns() { openMenu('🔫 Waffenladen „Big Buck Guns“', `<p>Dein Geld: <b>${S.money} €</b></p>` + arms.shopRows('all')); }

function openStore() {
  openMenu('🧱 Baumarkt „Hammer-Horst“', `<p>Dein Geld: <b>${S.money} €</b></p><p><b>Nahkampf</b></p>${arms.shopRows('hardware')}<p><b>Material</b></p>` + Object.entries(RES).map(([k, r]) =>
    `<div class="row"><span class="ico">${r.i}</span><span class="grow"><b>10 × ${r.n}</b><small>Du hast ${S.res[k]}</small></span><button data-res="${k}" ${S.money < r.p * 5 ? 'disabled' : ''}>${r.p * 5} €</button></div>`).join('') + '<p><b>Gartenecke</b></p>' + Object.entries(SUPPLY).map(([k, r]) =>
    `<div class="row"><span class="ico">${r.i}</span><span class="grow"><b>${r.n}</b><small>Du hast ${S.supply[k] || 0}</small></span><button data-supply="${k}" ${S.money < r.p ? 'disabled' : ''}>${r.p} €</button></div>`).join(''));
}
// ---------- Klamottenladen ----------
const BASE = { skin: '#e0a57a', hair: '#5a3618', build: 'belly', beard: true };
function dress() {
  const look = { ...myLook(), ...(S.cop?.duty ? { shirt: '#2c4a8f', pants: '#1c2540', shoe: '#17171c', hat: 'cap', capColor: '#1c2540', tank: false, shorts: false, stain: false, stripes: false, print: null, vest: null } : S.gang && { ...UNIFORM[S.gang.id], hat: null, print: null, tie: null, sleeves: null, pattern: null, legPattern: null, legStripe: null, boots: false }) };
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
  const fine = regionOf(Math.floor(pos.x / CHUNK), Math.floor(pos.z / CHUNK)).type !== 'redneck';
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
const bigMap = new BigMap($('bigmap'), $('bigcanvas'), () => ({ player: player.position, yaw: P.yaw, moped: moped.position, truck: truck.position, mark: duty || story.marker(), route: route?.pts, lands: Object.keys(S.land).map(parcelById).filter(Boolean).map(a => [a.x0, a.z0, a.x1 - a.x0, a.z1 - a.z0]), houses: Object.values(S.props).map(p => [p.k ? BUILDS[p.k].i : '🏠', p.x, p.z]), shapes: (cx, cz) => world.chunks.get(cx + ',' + cz)?.map || [] }));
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
  menuOpen = true; document.body.classList.add('menu'); $('menuTitle').textContent = title; $('menuBody').innerHTML = html; $('menu').hidden = false;
  keys = {};
}
function closeMenu() { menuOpen = false; document.body.classList.remove('menu'); grill = null; $('menu').hidden = true; bigMap.close(); }
const row = (id, label, btn, attr, off) => `<div class="row"><span class="ico">${ITEMS[id].i}</span><span class="grow"><b>${label}</b><small>${ITEMS[id].d}</small></span><button ${attr}="${id}" ${off ? 'disabled' : ''}>${btn}</button></div>`;
function openInv() {
  const ids = Object.keys(ITEMS).filter(i => S.inv[i] > 0);
  openMenu('🎒 Plastiktüte', arms.bagRows() + (ids.map(i => row(i, `${ITEMS[i].n} × ${S.inv[i]}`, 'Nehmen', 'data-use')).join('') || '<p>Gähnende Leere. Ab zum Kiosk.</p>') + `<p>Leergut: ${S.inv.leer || 0} (am Kiosk abgeben)</p><button class="big" data-cmd="me:phone">📱 Handy: Häuser, Leute, Macht</button>`);
}
function openShop() {
  let html = `<p>Dein Geld: <b>${S.money} €</b></p>`;
  html += `<div class="row"><span class="ico">♻️</span><span class="grow"><b>Pfand abgeben</b><small>${S.inv.leer || 0} Flaschen × 1 €</small></span><button data-pfand="1" ${S.inv.leer ? '' : 'disabled'}>Abgeben</button></div>`;
  html += SHOP.map(i => row(i, `${ITEMS[i].n} (hast ${S.inv[i] || 0})`, `${ITEMS[i].p} €`, 'data-buy', S.money < ITEMS[i].p)).join('');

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
  if (b.dataset.cmd) return command(b.dataset.cmd);
  if (b.dataset.saga) return saga.button(b.dataset.saga);
  if (b.dataset.reset) return askReset(b);
  if (b.dataset.biz) return biz.button(b.dataset.biz);
  if (b.dataset.gang) return under.gangButton(b.dataset.gang);
  if (b.dataset.weap) {
    const what = b.dataset.weap.split(':')[0], title = $('menuTitle').textContent;
    arms.button(b.dataset.weap);
    if (what === 'equip') return closeMenu();
    if (title.startsWith('🧱') || title.startsWith('🌱')) return openStore();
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
  if (b.dataset.len) { S.dayLen = +b.dataset.len; save(); return openHelp(); }
  if (b.dataset.use) { closeMenu(); consume(b.dataset.use); return; }
  if (b.dataset.pfand) { S.money += S.inv.leer; toast(`+${S.inv.leer} € Pfand`); S.inv.leer = 0; sfx.coin(); openShop(); return; }
  const buy = b.dataset.buy, deal = b.dataset.deal, id = buy || deal;
  if (!id) return;
  const price = deal ? priceOf(dealing, id) : ITEMS[id].p;
  if (S.money >= price) { S.money -= price; S.inv[id] = (S.inv[id] || 0) + 1; sfx.coin(); if (deal) openDealer(dealing); else openShop(); }
});
// Grafikstufen: Schärfe, Schatten, Sichtweiten
const LEVELS = [
  { pr: 1.8, msaa: 2, shadow: false, grass: 0, lod: 26, small: 40, near: 45, far: 105 },
  { pr: 2.2, msaa: 2, shadow: false, grass: 1, lod: 32, small: 46, near: 55, far: 125 },
  { pr: 2.6, msaa: 2, grass: 1, shadow: true, lod: 36, small: 52, near: 65, far: 145 },
  { pr: 3, msaa: 2, grass: 1, shadow: true, lod: 42, small: 60, near: 75, far: 165 },
  { pr: 3, msaa: 4, grass: 2, shadow: true, lod: 50, small: 76, near: 85, far: 185 },
];
let dyn = 1, autoLevel = 3, ceiling = 4, fpsFrames = 0, fpsTime = 0, fpsGood = 0, fpsBefore = 0, noHelp = 0, capped = false, level = LEVELS[3];
function applyLevel(i) {
  level = LEVELS[i];
  renderer.setPixelRatio(Math.min(devicePixelRatio, level.pr) * dyn);
  sun.castShadow = level.shadow;
  blob.visible = !sun.castShadow;
  grass.quality(level.grass); world.lod = level.lod; world.small = level.small; world.far = level.far;
  resize();
}
function applyOpt() {
  const q = opt.q ?? -1; dyn = 1;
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
  // Schärfe geht vor: erst sinkt die Stufe (Weite, Schatten, Gras), ganz unten erst die Auflösung
  const sharp = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, level.pr) * dyn); resize(); };
  if (fps < 48 && autoLevel === 0 && dyn > .8) { dyn -= .1; fpsGood = 0; return sharp(); }
  if (fps > 57 && dyn < 1) { dyn = Math.min(1, dyn + .1); return sharp(); }
  if (fps < 48 && autoLevel > 0) { ceiling = autoLevel - 1; fpsGood = 0; fpsBefore = fps; applyLevel(--autoLevel); }
  else if (fps > 57 && autoLevel < ceiling) { if (++fpsGood >= 8) { fpsGood = 0; applyLevel(++autoLevel); } }
  else fpsGood = 0;
}
function openHelp() {
  const slider = (k, label, min = 0, max = 100, val = opt[k]) => `<label class="set"><span>${label}</span><input type="range" min="${min}" max="${max}" value="${val}" data-slide="${k}"></label>`;
  const choice = (k, label, names, val) => `<div class="set"><span>${label}</span><span>${names.map(([v, n]) => `<button data-opt="${k}:${v}" class="${val === v ? 'on' : ''}">${n}</button>`).join('')}</span></div>`;
  openMenu('⚙️ Einstellungen', `<h4>Spiel</h4><p><button data-reset="1">🗑️ Neues Spiel</button></p><div class="set"><span>Ein Spieltag dauert</span><span>${LENGTHS.map(([m, n]) => `<button data-len="${m}" class="${(S.dayLen || 12) === m ? 'on' : ''}">${n}</button>`).join('')}</span></div><h4>Ton</h4>${slider('master', 'Gesamt')}${slider('sfx', 'Geräusche')}${slider('voice', 'Stimmen')}${slider('amb', 'Umgebung & Motoren')}
  <h4>Bild</h4>${choice('q', 'Grafik', [[-1, 'Automatik'], [0, 'Sparsam'], [1, 'Mittel'], [2, 'Schön']], opt.q ?? -1)}${choice('eco', 'Akkusparmodus (30 Bilder)', [[1, 'An'], [0, 'Aus']], opt.eco ?? 0)}${choice('subs', 'Untertitel', [[1, 'An'], [0, 'Aus']], opt.subs ?? 1)}
  <h4>Steuerung</h4>${slider('sens', 'Kamera-Tempo', 40, 200, opt.sens ?? 100)}${choice('follow', 'Kamera dreht mit', [[1, 'An'], [0, 'Aus']], opt.follow ?? 1)}
  <h4>So geht's</h4><p><b>Handy:</b> links wischen zum Laufen (ganz außen = rennen), rechts wischen zum Umschauen.</p>
  <p><b>PC:</b> WASD, Shift rennen, E benutzen, F schlagen, Leertaste springen, I Tasche, M Karte, B Bauen (R drehen).</p>
  <p><b>📱 oben rechts:</b> dein Handy. Dort findest du Immobilien, Abrechnung, Bank, deine Leute, Gangs, Firma und gekauften Einfluss.</p>
  <p><b>🚪 Türen:</b> Fast jedes Haus kannst du betreten. In Treppenhäusern geht es mit 🛗 in andere Etagen. Drinnen neben der Tür steht 🏠: Da kaufst du das Haus.</p>
  <p><b>🏗️ Bauen:</b> Auf eigenem Land und im Trailer erscheint unten der Bauknopf. Läuft ein Rahmen grün mit, passt es.</p>
  <p><b>🕐 Zeit:</b> Läden haben Öffnungszeiten, nachts schlafen die Leute. Nach ${MONTH} Tagen ist Monatsende, dann kommt die Abrechnung.</p>`);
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
    if (e.code === 'KeyR') { turn(); return; }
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
tap('bBuild', startBuild); tap('bPlace', place); tap('bDone', stopBuild); 
tap('bRot', turn);
tap('bDel', () => { if (building) { building.mode = building.mode === 'weg' ? 'neu' : 'weg'; building.hold = null; markPiece(); } }); tap('bMove', () => { if (building) { building.mode = building.mode === 'um' ? 'neu' : 'um'; building.hold = null; markPiece(); } });
$('palette').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.style && building) return applyStyle(b.dataset.style); if (b && building && performance.now() - building.at > 400) { building.t = b.dataset.piece; building.mode = 'neu'; building.hold = null; building.r = 0; markPiece(); } });
$('map').addEventListener('click', openMap);
$('mClose').addEventListener('click', closeMenu); $('mMe').addEventListener('click', () => bigMap.centre());
$('mIn').addEventListener('click', () => bigMap.scale(1.4)); $('mOut').addEventListener('click', () => bigMap.scale(1 / 1.4));
addEventListener('resize', () => bigMap.draw()); tap('bAct', act); tap('bInv', () => menuOpen ? closeMenu() : openInv()); tap('bHelp', () => menuOpen ? closeMenu() : openHelp()); tap('bCrew', () => menuOpen ? closeMenu() : phone());

// ---------- Minikarte ----------
const map = $('map').getContext('2d'); map.scale(3, 3); // dreifach gezeichnet, damit die kleine Karte scharf ist
function drawMap() {
  const s = 1.05, p = player.position;
  map.save(); map.clearRect(0, 0, 130, 130); map.beginPath(); map.arc(65, 65, 63, 0, 6.29); map.clip();
  map.fillStyle = '#8fbf55'; map.fillRect(0, 0, 130, 130);
  map.translate(65, 65); map.rotate(camYaw - Math.PI); map.scale(s, s); map.translate(-p.x, -p.z);
  for (const c of world.chunks.values()) {
    if (Math.abs(c.X + 32 - p.x) > 110 || Math.abs(c.Z + 32 - p.z) > 110) continue;
    map.fillStyle = (KINDS[c.kind] || KINDS.wild).c;
    map.fillRect(c.X, c.Z, CHUNK, CHUNK);
    map.fillStyle = '#6d6a68'; if (hasRoad(c.cx, c.cz, 'top')) map.fillRect(c.X, c.Z, CHUNK, 9); if (hasRoad(c.cx, c.cz, 'left')) map.fillRect(c.X, c.Z, 9, CHUNK);
    for (const [x, z, w, d, col] of c.map) { map.fillStyle = col; map.fillRect(x, z, w, d); }
  }
  for (const id of Object.keys(S.land)) { const A = parcelById(id); if (A) { map.fillStyle = '#ffd21f44'; map.fillRect(A.x0, A.z0, A.x1 - A.x0, A.z1 - A.z0); } } for (const v of land.views.values()) for (const [x, z, w, d, col] of v.map) { map.fillStyle = col; map.fillRect(x, z, w, d); }
  const dot = (x, z, c, r = 2.6) => { map.fillStyle = c; map.beginPath(); map.arc(x, z, r, 0, 6.29); map.fill(); };
  for (const n of npcs) dot(n.obj.position.x, n.obj.position.z, n.gang ? GANGS[n.gang].color : n.role === 'bulle' ? '#1f4fff' : n.role === 'dealer' ? '#c44dff' : n.state === 'fight' ? '#ff2a2a' : '#ffffff');
  dot(moped.position.x, moped.position.z, '#ff8a1f', 3);
  if (route) {
    map.strokeStyle = '#ff3fa4'; map.lineWidth = 4; map.lineJoin = 'round'; map.beginPath();
    route.pts.forEach((q, i) => i ? map.lineTo(q.x, q.z) : map.moveTo(q.x, q.z)); map.stroke();
    const dx = route.to.x - p.x, dz = route.to.z - p.z, k = Math.min(1, 54 / (Math.hypot(dx, dz) * s || 1)); dot(p.x + dx * k, p.z + dz * k, '#ff3fa4', 6);
  }
  for (const c of traffic.cars) dot(c.x, c.z, '#e8e4da', 2.2);
  const mk = duty || story.marker();
  if (mk) { const dx = mk.x - p.x, dz = mk.z - p.z, d = Math.hypot(dx, dz), k = Math.min(1, 54 / (d * s || 1)); dot(p.x + dx * k, p.z + dz * k, '#ffd21f', 6); }
  map.restore();
  map.fillStyle = '#111'; map.beginPath(); const a = P.yaw - camYaw;
  map.save(); map.translate(65, 65); map.rotate(-a); map.moveTo(0, -8); map.lineTo(5.5, 6); map.lineTo(-5.5, 6); map.fill(); map.restore();
}

// ---------- Hauptschleife ----------
let running = false, day = 0.3, sunk = 1, shake = 0, hudT = 0, last = performance.now(), mopedSnd = 0;
const camPos = new THREE.Vector3();
let running2 = false;
function update(dt) {
  clock += dt;
  passTime(dt * DAY / ((S.dayLen || 12) * 60)); if (P.hold > 0) P.hold -= dt;
  const p = player.position;
  P.cool -= dt;
  let ix = 0, iy = 0, run = false;
  if (!menuOpen && !P.ko && !inside.busy) {
    ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
    iy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y;
    running2 = Math.hypot(stick.x, stick.y) > (running2 ? 0.75 : 0.95);
    run = keys.ShiftLeft || keys.ShiftRight || running2;
  }
  const len = Math.hypot(ix, iy);
  P.speed = 0; P.roll = 0; let walkDir = null;
  const driving = !!(P.ride || P.car);
  if (driving) drive(dt, menuOpen || P.ko ? 0 : ix);
  else if (len > 0.15) {
    standUp();
    let yaw = camYaw + Math.atan2(-ix, -iy);
    if (S.high > 30) yaw += Math.sin(clock * 2.3) * (S.high - 30) / 90; // Torkeln
    let d = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw));
    P.yaw += d * Math.min(1, dt * 14);
    let sp = (run && S.energy > 8 ? 7.5 : 4) * (inside.now ? .72 : 1);
    const push = run ? 1 : len > 0.7 ? 1 : len; // kleine Daumenwackler ändern das Tempo nicht
    if (fx.brause > 0) sp *= 1.7; else if (fx.koks > 0) sp *= 1.35; else if (fx.tuete > 0) sp *= 0.8; else if (fx.schmerz > 0) sp *= 0.85;
    if (S.food <= 0 || S.drink <= 0) sp *= 0.9;
    if (world.inWater(p.x, p.z)) sp *= 0.45;
    sp *= push;
    p.x += Math.sin(P.yaw) * sp * dt; p.z += Math.cos(P.yaw) * sp * dt;
    P.speed = sp; S.stats.dist += sp * dt;
    world.collide(p, inside.now ? .3 : 0.45, !!inside.now, sp > 6); // im Sprint fliegt Kleinkram um
    walkDir = { x: Math.sin(yaw), z: Math.cos(yaw) };
    // beim Spazieren dreht die Kamera sanft mit
    if (look.id === null && iy < 0.3) if (opt.follow !== 0) camYaw += Math.atan2(Math.sin(P.yaw - camYaw), Math.cos(P.yaw - camYaw)) * dt * 0.5;
  }
  if (!menuOpen && !P.ko && !building) doors.update(dt, walkDir);
  props.update(dt, smashers()); bodies.update(dt);
  if (!inside.now) { p.x = clamp(p.x, WORLD.x0 * 64 + 90, (WORLD.x1 + 1) * 64 - 90); p.z = clamp(p.z, WORLD.z0 * 64 + 90, (WORLD.z1 + 1) * 64 - 90); }
  world.update(p.x, p.z); if (!inside.now) refreshStale(); land.update(dt, p.x, p.z);
  P.sit = !!sitting;
  if (P.ride) {
    const turn = Math.atan2(Math.sin(P.yaw - (P.lastYaw ?? P.yaw)), Math.cos(P.yaw - (P.lastYaw ?? P.yaw))) / Math.max(dt, 0.001);
    moped.position.set(p.x, 0, p.z); moped.rotation.order = 'YXZ'; moped.rotation.y = P.yaw; moped.rotation.x = slopeAt(p, P.yaw); rollMoped(moped, P.vel, clamp(turn / 2.5, -1, 1), dt, P.steer);
  } else rollMoped(moped, 0, 0, dt);
  if (P.car) {
    const turn = Math.atan2(Math.sin(P.yaw - (P.lastYaw ?? P.yaw)), Math.cos(P.yaw - (P.lastYaw ?? P.yaw))) / Math.max(dt, 0.001);
    P.car.position.set(p.x, 0, p.z); P.car.rotation.order = 'YXZ'; P.car.rotation.y = P.yaw; P.car.rotation.x = slopeAt(p, P.yaw); rollCar(P.car, P.vel, clamp(turn / 2, -1, 1), dt, P.steer);
  }
  player.visible = !P.car && !(inside.now ? inside.now.first : closeUp);
  P.lastYaw = P.yaw;
  const ground = floorAt(p);
  moped.position.y = height(moped.position.x, moped.position.z);
  if (P.car) P.car.position.y = ground;
  player.position.y = ground + doors.lift() + (P.ride ? 0 : sitting ? 0.16 + (P.seatY || 0) : world.inWater(p.x, p.z) ? -0.45 : 0);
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
  S.energy = clamp(S.energy - dt * (DAY / ((S.dayLen || 12) * 60)) / 60 * 4.6, 0, 100); if (S.energy <= 0) { S.energy = 18; blackout('Vor Müdigkeit umgekippt.', true); }
  arms.update(dt); arms.pose();

  updateBuild(); grow(dt); careers.update(dt); street.update(dt); gangs.update(dt); diary.update(dt); hunt.update(dt); traffic.update(dt); routine.update(dt); foes.update(dt); inside.update(dt, sunk, air ? air.horizon : scene.background, weather.mood.grey); tips(dt);
  if (P.car && !inside.now) traffic.push(p, 1.3);
  { const bx = world.moving.boxes; bx.length = 0; for (const c of traffic.cars) if (Math.hypot(c.x - p.x, c.z - p.z) < 14 && !P.car) { const h = c.d % 2 === 0; bx.push([c.x - (h ? 2 : .9), c.z - (h ? .9 : 2), c.x + (h ? 2 : .9), c.z + (h ? .9 : 2)]); } }
  under.update(dt);
  biz.update(dt);
  saga.update(dt);
  ambience.update(dt, { day, storm: weather.storm || weather.kind === 'regen', yaw: camYaw });
  story.update(dt, clock); ripple(dt);
  populate(dt);
  for (const a of life.list) { const q = a.obj.position, h = height(q.x, q.z); q.y += h - (a.floor || 0); a.floor = h; }
  for (const n of [...npcs]) {
    updateNPC(n, dt); if (!npcs.includes(n)) continue; // platte Leute verschwinden irgendwann
    n.obj.position.y = n.riding ? n.ry : (n.inside && inside.now ? inside.now.base + (n.floorY || 0) + (n.sit ? .14 : 0) : height(n.obj.position.x, n.obj.position.z)) + (n.flat ? 0.09 : 0);
    // Schatten nur für Leute in der Nähe (spart Leistung am Handy)
    n.obj.userData.mesh.castShadow = n.obj.position.distanceTo(p) < 24;
    n.obj.userData.bones.Head.scale.setScalar(fx.pilz > 0 ? 1.8 + Math.sin(clock * 3 + n.yaw) * 0.3 : 1);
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
let camRise = 0, camNow = 8, closeUp = false, lampT = 0;
const WHITE = new THREE.Color('#ffffff');
function nearLamps(p, sh, on, dt) {
  lampT -= dt;
  if (lampT <= 0) {
    lampT = .4;
    const found = on ? world.lamps(p.x, p.z, lamps.length) : [];
    lamps.forEach((l, i) => { const f = found[i]; l.userData.on = !!f; if (f) { l.position.set(f.x + .55, f.y + (f.r > 5 ? 4.0 : 2.6), f.z + .45); l.color.set(f.col); l.userData.power = f.r > 5 ? 34 : 14; } });
  }
  for (const l of lamps) l.intensity = l.userData.on ? l.userData.power * on : 0;
}
function environment(dt) {
  const p = player.position;
  // Tag/Nacht: 0.25 morgens, 0.5 mittags, 0.75 abends
  const light = sunk = daylight(S.time), dusk = clamp(1 - Math.abs(light - 0.42) * 2.6, 0, 1), grey = weather.mood.grey, indoors = inside.now;
  weather.update(dt, S.time, camera.position, !!indoors);
  const w = when(S.time);
  air = script(w.h, w.moy, weather.mood, weather.bolt);
  horizon.update(p, air.horizon, light * (1 - grey * .3), level.far, uSnow.value, air);
  uTime.value = clock;
  uNight.value = clamp(1.15 - light * 1.7, 0, 1);
  uSky.value.copy(air.horizon).lerp(air.zenith, .5);
  signLight(.08 + uNight.value * 1.1);
  const sh = height(p.x, p.z);
  camPos.set(p.x, sh, p.z); atmo.update(dt, air, camPos, clock);
  scene.fog.near = level.near * (1 - weather.mood.fog * .85); scene.fog.far = level.far * (2.3 - weather.mood.fog * 1.5);
  atmo.sky.visible = !indoors;
  if (indoors) { hemi.color.set('#e8ecf4'); hemi.groundColor.set('#6a5a48'); hemi.intensity = .9 + light * .35; sun.color.set('#ffe2bc'); sun.intensity = .7 + light * .5; scene.environmentIntensity = .2; }
  Object.assign(grade, indoors ? { exposure: .94 + light * .12, sat: 1.04, con: 1.08, glow: .55 } : { exposure: air.exposure, sat: air.sat, con: air.con, glow: .35 + air.night * .65 });
  grade.shadow.copy(indoors ? WHITE : air.shadow);
  nearLamps(p, sh, indoors ? 0 : clamp(uNight.value * 1.2 - .1, 0, 1), dt);
  GLOW.color.setScalar(indoors ? 1.15 : 1 + uNight.value * 1.3);
  if (camera.near !== (indoors ? .06 : .3)) { camera.near = indoors ? .06 : .3; camera.updateProjectionMatrix(); }
  shake = Math.max(0, shake - dt); world.detail(p.x, p.z); grass.update(p, dt, !!indoors);
  if (indoors) { inside.camera(camera, camYaw, Math.min(camPitch - .12, building ? .62 : .55), building ? 3.3 : camDist < 3 ? camDist * .5 : 2.7, dt); if (shake > 0) camera.position.y += rnd(-shake, shake) * .06; }
  const pitch = camPitch, wantD = building ? camDist : world.reach(p.x, p.z, -Math.sin(camYaw) * Math.cos(pitch), -Math.cos(camYaw) * Math.cos(pitch), camDist); camNow = wantD < camNow ? wantD : camNow + (wantD - camNow) * Math.min(1, dt * 5); closeUp = !indoors && !building && !P.car && !P.ride && camNow < 1.5; const dist = P.car || P.ride ? Math.max(2.4, camNow) : camNow;
  if (!indoors) {
  const cp = Math.cos(pitch);
  camPos.set(p.x - Math.sin(camYaw) * cp * dist, 1.8 + Math.sin(pitch) * dist, p.z - Math.cos(camYaw) * cp * dist);
  // Kamera über die Hügel heben, damit der Hang nichts verdeckt
  const gh = height(p.x, p.z);
  let lift = gh;
  for (const t of [0.35, 0.65, 1]) { const x = p.x + (camPos.x - p.x) * t, z = p.z + (camPos.z - p.z) * t; lift = Math.max(lift, height(x, z) + 1.4 - (1.8 + Math.sin(pitch) * dist * t)); }
  camRise += (lift - camRise) * Math.min(1, dt * 6);
  camPos.y += camRise;
  camera.position.copy(camPos);
  if (shake > 0 || fx.brause > 0) { const a = shake * 0.5 + (fx.brause > 0 ? 0.05 : 0); camera.position.x += rnd(-a, a); camera.position.y += rnd(-a, a); }
  if (closeUp) { const y = player.position.y + 1.72; camera.position.set(p.x, y, p.z); camera.lookAt(p.x + Math.sin(camYaw) * cp, y - Math.sin(pitch) * .8, p.z + Math.cos(camYaw) * cp); } // Rücken an der Wand: Ich-Sicht
  else camera.lookAt(p.x, gh + (building ? -1.6 : 1.9), p.z); // beim Bauen rutscht das Bild über die Leiste
  }
  // durch die Tür: die Kamera gleitet, statt zu springen
  if (camBlend) { camBlend.t += dt; const k = Math.min(1, camBlend.t / .45), e = k * k * (3 - 2 * k); camEnd.copy(camera.position); qEnd.copy(camera.quaternion); camera.position.lerpVectors(camBlend.pos, camEnd, e); camera.quaternion.slerpQuaternions(camBlend.q, qEnd, e); if (k >= 1) camBlend = null; }
  camera.updateMatrixWorld();
  stir(dt, p, !!indoors);
  motes.update(dt, { at: p, clock, indoors, night: air.night, autumn: uAutumn.value, rain: weather.rain ? 1 : 0, snow: uSnow.value, lamps, height: height(p.x, p.z), scale: renderer.domElement.height * .5 / Math.tan(camera.fov * Math.PI / 360) });
  uHero.value.set(p.x, player.position.y + 1.1, p.z).applyMatrix4(camera.matrixWorldInverse);
  const drunk = clamp((S.high - 20) / 80, 0, 1);
  camera.rotation.z += Math.sin(clock * 1.4) * drunk * 0.14 + (fx.pilz > 0 ? Math.sin(clock * 0.8) * 0.08 : 0) + (fx.pappe > 0 ? Math.sin(clock * 0.6) * 0.16 : 0);
  const fov = (inside.now ? 68 : 60) + (fx.pille > 0 ? Math.sin(clock * 7) * 6 : 0) + (fx.brause > 0 ? 14 : 0) + (fx.koks > 0 ? 6 : 0) + (fx.pappe > 0 ? Math.sin(clock * 1.3) * 16 : 0) + Math.sin(clock * 2) * drunk * 6;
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

const hudUI = makeHud();
function hud(dt) {
  for (let i = subs.length - 1; i >= 0; i--) if (performance.now() > subs[i].until || !subs[i].obj.parent) dropSub(i);
  $('subs').classList.toggle('oben', menuOpen);
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  document.body.classList.toggle('driving', !!(P.car || P.ride));
  const icon = arms.label(); if ($('bPunch').dataset.icon !== icon) { $('bPunch').dataset.icon = icon; $('bPunch').innerHTML = hudUI.punch(icon); }
  $('bWeapon').hidden = !(running && arms.has() && !building && !menuOpen && !P.ride && !P.car);
  if (!P.car && !P.ride) pedal.gas = pedal.brake = false;
  const w = when(S.time); document.body.classList.toggle('onduty', !!S.cop?.duty); $('m_duty').textContent = S.cop?.duty ? '👮 im Dienst' : '';
  $('money').textContent = euro(S.money) + (S.gang ? ` · ${GANGS[S.gang.id].i}` : '');
  $('fx').textContent = Object.keys(fx).filter(k => fx[k] > 0).map(k => `${DRUGS[k].i}${Math.ceil(fx[k])}s`).join(' ');
  const inHome = atHome();
  $('bBuild').hidden = !(running && !building && !menuOpen && !P.ride && !P.car && (S.land[parcelAt(player.position.x, player.position.z)?.id] && !inside.now || inHome));
  if ($('bBuild').dataset.home !== String(inHome)) { $('bBuild').dataset.home = inHome; $('bBuild').innerHTML = hudUI.build(inHome); }
  const L = levelOf(S.xp);
  $('lvl').textContent = `⭐ ${L.lvl} ${RANKS[Math.min(L.lvl - 1, RANKS.length - 1)]}`; $('xp').style.width = L.rest / L.next * 100 + '%';
  hudUI.update(S, { w, kind: weather.kind, res: S.res, lvl: $('lvl').textContent, building: !!building });
  updateRoute();
  $('quest').textContent = route ? `${goalOf(route)[0]} ${goalOf(route)[1]} · ${Math.round(length(route.pts))} m ✖` : duty ? `📻 Einsatz · ${Math.round(Math.hypot(duty.x - player.position.x, duty.z - player.position.z))} m` : story.line() || saga.line();
  $('quest').classList.toggle('routing', !!route);
  const t = running && !menuOpen && !P.ko && !building ? target() : null;
  $('bAct').hidden = !t; const lab = t && (t.type === 'car' && t.car.mesh.userData.own ? ['🛻', 'Fahren'] : LABEL[t.type] || ['👉', 'Los']); if (t) { const h = `<b>${actIcon(lab[0], lab[1])}</b><small>${lab[1]}${touch ? '' : ' [E]'}</small>`; if ($('bAct').dataset.h !== h) { $('bAct').dataset.h = h; $('bAct').innerHTML = h; } }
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
  post.render(scene, camera, grade, level.msaa);
  requestAnimationFrame(frame);
}

function boot(data) {
  load(data && data.S);
  player.userData.voice = 'm1'; player.userData.pitch = 0.92; if (S.look || S.outfit || S.gang) dress(); applyOpt();
  gangs.sync(); hooks.bloom = hooks.bloomAt;
  player.position.set(S.x, 0, S.z);
  // Motorrad und Truck stehen dort, wo du sie zuletzt gelassen hast
  const bike = S.moped || { x: 30, z: 44, yaw: 0 }, pick2 = S.truck || { x: 23, z: 51.5, yaw: 1.57 };
  moped.position.set(bike.x, height(bike.x, bike.z), bike.z); moped.rotation.y = bike.yaw;
  truck.position.set(pick2.x, height(pick2.x, pick2.z), pick2.z); world.parkCar(truck, pick2.yaw);
  for (const c of world.chunks.values()) void c; world.update(S.x, S.z, true); land.build('garten'); for (const id of Object.keys(S.land)) land.update(1, S.x, S.z);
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
function begin() { running = true; hudUI.peek(); initAudio(); $('title').hidden = true; document.body.classList.add('playing'); }
$('start').addEventListener('click', () => { begin(); toast('Willkommen im Dosenparadies! Der große Trailer gehört dir. Geh mal rein: 🔑'); land.t = 0; });
function persist() {
  if (!running) return;
  const spot = m => ({ x: m.position.x, z: m.position.z, yaw: m.rotation.y });
  S.moped = spot(moped); S.truck = spot(truck);
  if (!P.ko) { const o = inside.now ? inside.doorOf(inside.now.room).out : player.position; S.x = o.x; S.z = o.z; }
  save();
}
setInterval(persist, 5000);
addEventListener('pagehide', persist);
window.claude?.hot?.snapshot(() => ({ running, S: { ...S, x: player.position.x, z: player.position.z } }));
if (location.hostname === 'localhost') window.__game = { foes, routine, bodies, knockOut, runOver, props, doors, grass, post, level: () => level, diary, saga, npcs, spawnNPC, player, P, dress, openTailor, inside, eco, careers, street, gangs, people, hunt, traffic, land, districts, weather, target, act, skip, command, startBuild, stopBuild, place, get building() { return building; }, removeNPC, enterCar, exitCar, setMode: m => { building.mode = m; }, saveNow: persist, load, closeMenu, menu: () => menuOpen, getS: () => S, truck, arms, ambience, under, stolen, story, moped, openDealer, dealerAt, setDay: v => { S.time = Math.floor(S.time / DAY) * DAY + v * DAY; }, life, setCam: (y, pi, d) => { if (y === null) { camPitch = 0.42; camDist = 8.5; } else { camYaw = y; camPitch = pi; camDist = d; } }, jump, bigMap, openMap, openStore, renderer, scene, camera, makeCharacter, randomLook, animate, get S() { return S; }, fx, world, punch, consume, openInv, openShop, openGrill, chunkKind };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
