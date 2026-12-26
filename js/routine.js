// Der Alltag der Leute: Jede Person hat Beruf, Zuhause und Tagesplan, sucht sich ein Ziel,
// geht hin, tut dort etwas Erkennbares und zieht dann weiter.
// Orte mit Tätigkeit ("Spots"): Bank, Grill, Kartentisch, Rasenmäher, Besen, Motorhaube, Acker, Kreuzung, Haustür …
import { gripPoint } from './chars.js';
import * as THREE from 'three';
import { Builder, seeded, rnd, pick, clamp } from './util.js';
import { hasRoad, areaOf, chunkKind, siteAt, height, gangOf } from './layout.js';
import { isOpen, when } from './calendar.js';
import { randomLook, femaleLook, NAMES } from './chars.js';
import { isRed } from './roadside.js';
import { makeAnimal } from './models.js';
import { startConsume } from './consume.js';
import { L } from './lines.js';

const C = 64, TAU = Math.PI * 2;
const chunkOf = (x, z) => [Math.floor(x / C), Math.floor(z / C)];
export function onRoad(x, z, w = 8) {
  const [cx, cz] = chunkOf(x, z), lx = x - cx * C, lz = z - cz * C;
  if (lz > 9 - w && lz < w && hasRoad(cx, cz, 'top')) return 0; // Straße läuft in x-Richtung
  if (lx > 9 - w && lx < w && hasRoad(cx, cz, 'left')) return 1;
  return -1;
}

// ---------- Berufe ----------
const ARCH = {
  bauer: { n: 'Bauer', look: { shirt: '#8a5a3a', pants: '#3a4a6a', style: 'hat' }, work: ['ernten', 'maeher', 'kisten', 'schrauben'] },
  verkauf: { n: 'Verkäuferin', female: true, look: { shirt: '#2f7a5a', pants: '#26282e' }, work: ['kisten', 'fegen', 'laden'] },
  mechaniker: { n: 'Mechaniker', male: true, look: { shirt: '#3a5a8a', pants: '#3a5a8a', stain: true, style: 'cap' }, work: ['schrauben', 'kisten'] },
  rentner: { n: 'Rentner', look: { shirt: '#b8a888', pants: '#6a6258', style: 'bald', hair: '#c8c8c8' }, work: ['zeitung', 'bank', 'hund', 'karten', 'fegen'] },
  bau: { n: 'Bauarbeiter', male: true, look: { shirt: '#e8781a', pants: '#4a4a52', style: 'cap', capColor: '#f2c418' }, work: ['bauen', 'bauen', 'kaffee'] },
  buero: { n: 'Büroangestellte', look: { shirt: '#dfe4ea', pants: '#26303e', stain: false }, work: ['buero', 'buero', 'telefon', 'kaffee'] },
  jogger: { n: 'Joggerin', look: { shirt: '#e8486a', pants: '#1c1c22', shorts: true, tank: true, shoe: '#f4f1e6' }, work: ['buero', 'laden', 'bank'] },
  saeufer: { n: 'Säufer', male: true, look: { shirt: '#6a6a52', pants: '#3a342a', stain: true, beard: true }, work: ['saufen', 'saufen', 'gruppe', 'bank'] },
  haus: { n: 'Nachbar', work: ['maeher', 'fegen', 'einkauf', 'hund', 'grill'] },
  gang: { n: 'Gangmitglied', male: true, work: ['wache', 'revier', 'dealen', 'abhaengen', 'umladen'] },
  polizist: { n: 'Polizist', male: true, look: { shirt: '#2c4a8f', pants: '#1c2540', style: 'cap', capColor: '#1c2540' }, work: ['streife', 'streife', 'verkehr', 'kaffee'] },
};
const MIX = {
  city: ['buero', 'buero', 'buero', 'verkauf', 'bau', 'rentner', 'jogger', 'haus', 'saeufer', 'mechaniker'],
  suburb: ['haus', 'haus', 'rentner', 'jogger', 'buero', 'verkauf', 'mechaniker'], villa: ['rentner', 'jogger', 'buero', 'haus'],
  village: ['bauer', 'bauer', 'rentner', 'haus', 'verkauf', 'mechaniker', 'saeufer'], redneck: ['mechaniker', 'saeufer', 'haus', 'bauer', 'rentner', 'bau'],
  slum: ['saeufer', 'haus', 'mechaniker', 'saeufer', 'rentner'], trailer: ['haus', 'saeufer', 'mechaniker', 'rentner', 'verkauf'], land: ['bauer', 'bauer', 'haus'],
};
const WORKDOORS = ['buero', 'bank', 'rathaus', 'klinik', 'lager', 'baumarkt'], SHOPDOORS = ['supermarkt', 'baecker', 'apotheke', 'buch', 'mode', 'barber', 'elektro', 'imbiss', 'diner'], NIGHTDOORS = ['bar', 'saloon', 'strip', 'casino', 'puff'], HOMES = ['wohnung', 'trailer'];

// ---------- Tätigkeiten ----------
// anim: Animation, prop: Gegenstand, dur: Sekunden, out: nur bei trockenem Wetter
const DO = {
  bank: { t: 'sitzt auf der Bank', sit: true, dur: [25, 60], out: 1 },
  zeitung: { t: 'liest Zeitung auf der Bank', sit: true, prop: 'zeitung', dur: [30, 70], out: 1, at: 'bank' },
  essen: { t: 'macht Essenspause', sit: true, consume: 'wurst', dur: [18, 30], out: 1, at: 'bank' },
  saufen: { t: 'trinkt ein Bier auf der Bank', sit: true, consume: 'bier', dur: [30, 80], at: 'bank' },
  karten: { t: 'spielt Karten', sit: true, prop: 'karte', talk: true, dur: [50, 110], out: 1 },
  grill: { t: 'grillt', anim: 'Interact', prop: 'zange', talk: true, dur: [40, 90], out: 1 },
  grillen: { t: 'steht mit am Grill', consume: 'bier', talk: true, dur: [30, 70], out: 1, at: 'grillgast' },
  gruppe: { t: 'quatscht in der Runde', talk: true, dur: [25, 60], out: 1 },
  fegen: { t: 'fegt den Gehweg', anim: 'Interact', prop: 'besen', move: .5, dur: [20, 45], out: 1 },
  maeher: { t: 'mäht den Rasen', prop: 'maeher', line: 1.0, dur: [30, 60], out: 1 },
  ernten: { t: 'erntet auf dem Feld', anim: 'PickUp_Table', prop: 'korb', line: .45, dur: [35, 80], out: 1 },
  schrauben: { t: 'schraubt am Auto', anim: 'Interact', prop: 'schluessel', dur: [30, 70] },
  bauen: { t: 'arbeitet auf der Baustelle', anim: 'TreeChopping_Loop', prop: 'hammer', dur: [25, 55] },
  kisten: { t: 'räumt Kisten ein', prop: 'kiste', line: 1.1, dur: [25, 45] },
  telefon: { t: 'telefoniert', anim: 'Idle_TalkingPhone_Loop', dur: [12, 28], at: 'tuer' },
  rauchen: { t: 'raucht eine vor der Tür', consume: 'kippe', dur: [12, 22], at: 'tuer' },
  unterstellen: { t: 'stellt sich unter', anim: 'Idle_FoldArms_Loop', dur: [20, 50], at: 'tuer' },
  kaffee: { t: 'trinkt Kaffee', consume: 'cola', dur: [14, 24], at: 'tuer' },
  warten: { t: 'wartet auf den Bus', anim: 'Idle_FoldArms_Loop', dur: [20, 60] },
  verkehr: { t: 'regelt den Verkehr', anim: 'Interact', prop: 'kelle', dur: [30, 60] },
  streife: { t: 'geht Streife', dur: [3, 6], at: 'tuer' },
  wache: { t: 'hält Wache für die Gang', anim: 'Idle_FoldArms_Loop', dur: [20, 50], at: 'tuer' },
  revier: { t: 'läuft Streife im Revier', dur: [3, 6], at: 'tuer' },
  dealen: { t: 'wartet an der Ecke auf Kundschaft', consume: 'kippe', dur: [20, 45], at: 'tuer' },
  abhaengen: { t: 'hängt mit der Gang ab', consume: 'bier', talk: true, dur: [30, 70], at: 'gruppe' },
  umladen: { t: 'lädt Ware um', prop: 'kiste', line: 1.1, dur: [25, 45], at: 'kisten' },
  joggen: { t: 'joggt seine Runde', dur: [1, 2], at: 'tuer' },
  hund: { t: 'führt den Hund aus', prop: 'leine', dur: [4, 9], at: 'tuer', out: 1 },
  einkauf: { t: 'schiebt den Einkaufswagen', prop: 'wagen', dur: [8, 15], at: 'laden' },
};

// was jemand vorhat, während er noch unterwegs ist
const TO = { bank: 'geht zur Bank, um kurz zu sitzen', zeitung: 'geht mit der Zeitung zur Bank', essen: 'sucht sich einen Platz zum Essen', saufen: 'steuert die Bank mit dem Bier an', karten: 'ist auf dem Weg zur Kartenrunde', grill: 'will den Grill anwerfen', grillen: 'geht rüber zum Grillen', gruppe: 'geht zu den anderen quatschen', fegen: 'holt den Besen', maeher: 'geht den Rasen mähen', ernten: 'geht aufs Feld zur Ernte', schrauben: 'geht zum Auto schrauben', bauen: 'geht zur Baustelle', kisten: 'geht Kisten schleppen', telefon: 'sucht Empfang zum Telefonieren', rauchen: 'geht eine rauchen', unterstellen: 'sucht Schutz vor dem Regen', kaffee: 'holt sich einen Kaffee', warten: 'läuft zur Bushaltestelle', verkehr: 'geht zur Kreuzung, Verkehr regeln', streife: 'geht Streife', joggen: 'joggt seine Runde', hund: 'führt den Hund aus', einkauf: 'schiebt den Einkaufswagen zum Laden', heim: 'ist auf dem Heimweg', kneipe: 'will in die Kneipe', buero: 'ist auf dem Weg zur Arbeit', laden: 'will einkaufen', weiter: 'geht weiter', wache: 'geht auf seinen Wachposten', revier: 'läuft Streife im Revier', dealen: 'sucht sich eine Ecke zum Dealen', abhaengen: 'geht zu den Jungs', umladen: 'holt neue Ware', auto: 'geht zurück zum Auto' };

// ---------- Gegenstände in der Hand ----------
const PROPS = {};
function propMesh(kind) {
  if (!PROPS[kind]) {
    const b = new Builder();
    if (kind === 'zeitung') b.add('box', -.16, 0, 0, .3, .4, .015, '#e8e6de', 0, .25).add('box', .16, 0, 0, .3, .4, .015, '#dedbd0', 0, -.25).add('box', 0, .12, .02, .4, .05, .005, '#3a3a40');
    else if (kind === 'karte') b.add('box', 0, 0, 0, .14, .1, .008, '#f4f1e6').add('box', -.03, .01, .006, .03, .04, .004, '#c4392f').add('box', .03, .01, .006, .03, .04, .004, '#1c1c22');
    else if (kind === 'zange') b.add('cyl', 0, -.1, .12, .025, .36, .025, '#8d9499', 1.1);
    else if (kind === 'besen') b.add('cyl', 0, -.35, .18, .035, 1.35, .035, '#8a6a42', .38).add('box', 0, -.99, .43, .42, .16, .14, '#c8a45a');
    else if (kind === 'maeher') b.add('box', 0, .22, 0, .55, .2, .7, '#c4392f').add('box', 0, .38, .08, .3, .16, .3, '#2a2c30').add('cyl', -.3, .1, .24, .2, .07, .2, '#1c1c22', 0, 0, 1.57).add('cyl', .3, .1, .24, .2, .07, .2, '#1c1c22', 0, 0, 1.57).add('cyl', -.3, .1, -.24, .2, .07, .2, '#1c1c22', 0, 0, 1.57).add('cyl', .3, .1, -.24, .2, .07, .2, '#1c1c22', 0, 0, 1.57).add('box', -.22, .65, -.56, .035, .035, .7, '#2a2c30', .7).add('box', .22, .65, -.56, .035, .035, .7, '#2a2c30', .7).add('box', 0, .88, -.82, .5, .045, .045, '#2a2c30');
    else if (kind === 'korb') b.add('cyl', 0, .15, 0, .45, .3, .45, '#a8844c').add('ball', 0, .32, 0, .36, .16, .36, '#c4532f');
    else if (kind === 'schluessel') b.add('box', 0, .05, .08, .045, .045, .28, '#b8bec4').add('box', 0, .05, .24, .12, .05, .06, '#b8bec4');
    else if (kind === 'hammer') b.add('cyl', 0, .1, .1, .04, .46, .04, '#8a6a42', .5).add('box', 0, .32, .22, .22, .1, .1, '#5a6068');
    else if (kind === 'kiste') b.add('box', 0, 0, 0, .5, .32, .38, '#b08a54').add('box', 0, .17, 0, .52, .03, .4, '#8a6a3a');
    else if (kind === 'kelle') b.add('cyl', 0, .18, 0, .035, .4, .035, '#2a2c30').add('cyl', 0, .46, 0, .28, .035, .28, '#d8342c', 1.57).add('cyl', 0, .46, .02, .2, .035, .2, '#f4f1e6', 1.57);
    else if (kind === 'wagen') { b.add('box', 0, .72, 0, .55, .04, .7, '#aab0b6').add('box', 0, .9, .34, .55, .34, .03, '#aab0b6').add('box', -.27, .9, 0, .03, .34, .7, '#aab0b6').add('box', .27, .9, 0, .03, .34, .7, '#aab0b6').add('box', 0, .9, -.34, .55, .34, .03, '#aab0b6').add('box', 0, 1.12, -.42, .6, .05, .05, '#d8442f').add('box', .05, .84, .05, .3, .22, .34, '#d8b23a').add('box', -.12, .82, -.14, .2, .18, .2, '#3f8a5a'); for (const x of [-.22, .22]) for (const z of [-.28, .28]) b.add('cyl', x, .36, z, .03, .7, .03, '#8d9499').add('ball', x, .06, z, .11, .11, .11, '#1c1c22'); }
    else if (kind === 'schirm') b.add('cyl', 0, .45, 0, .025, .95, .025, '#2a2c30').add('cone', 0, .98, 0, 1.15, .32, 1.15, '#3a4a6a');
    PROPS[kind] = b.mesh(undefined, true, false).geometry;
  }
  const m = new THREE.Mesh(PROPS[kind], propMesh.mat ||= new THREE.MeshLambertMaterial({ vertexColors: true })); m.userData.shared = true; return m;
}

// ---------- Orte mit Tätigkeit ----------
function furnish(chunk, world) {
  const out = [], kind = chunk.kind, X = chunk.X, Z = chunk.Z, settled = !!siteAt(chunk.cx, chunk.cz), r = seeded(chunk.cx * 31 + 7, chunk.cz * 17 + 3), area = areaOf(chunk.cx, chunk.cz);
  const doors = chunk.things.filter(t => t.type === 'door');
  const probe = new THREE.Vector3(), free = (x, z, rad) => { probe.set(x, 0, z); world.collide(probe, rad); return Math.abs(probe.x - x) < .02 && Math.abs(probe.z - z) < .02 && !world.inWater(x, z) && onRoad(x, z, 8.9) < 0; };
  const find = (rad, x0 = 11, x1 = 60, z0 = 11, z1 = 60) => { for (let i = 0; i < 30; i++) { const x = X + r.range(x0, x1), z = Z + r.range(z0, z1); if (free(x, z, rad) && !doors.some(d => Math.hypot(d.x - x, d.z - z) < rad + 2.6) && !out.some(s => Math.hypot(s.x - x, s.z - z) < rad + 2)) return [x, z]; } return null; };
  const b = new Builder(); b.lift = chunk.hilly ? height : undefined;
  const walkable = (x, z, yaw, len) => { for (let d = 0; d <= len; d += .5) if (!free(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, .3)) return false; return true; };
  const spot = (kind, x, z, yaw, extra) => { if (['maeher', 'ernten', 'kisten'].includes(kind) && !walkable(x, z, yaw, 4)) return null; const s = { kind, x, z, yaw, user: null, ...extra }; out.push(s); return s; };
  const solid = (x, z, rad) => chunk.circles.push([x, z, rad]);
  const bench = (x, z, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const [sx, sz] = at(0, 0), [bx, bz] = at(0, -.27); b.add('box', sx, .45, sz, 1.7, .08, .46, '#8a5a34', 0, yaw).add('box', bx, .85, bz, 1.7, .34, .07, '#8a5a34', -.12, yaw);
    for (const e of [-.72, .72]) { const [a, d] = at(e, -.05); b.add('box', a, .22, d, .08, .44, .44, '#3a3d42', 0, yaw); solid(a, d, .14); }
    for (const e of [-.42, .42]) { const [a, d] = at(e, .12); spot('bank', a, d, yaw, { seat: true }); }
  };
  for (const d of doors) {
    const room = d.room, type = room.shop || room.type, yaw = room.face * Math.PI / 2, nx = Math.sin(yaw), nz = Math.cos(yaw), tx = Math.cos(yaw), tz = -Math.sin(yaw);
    for (const side of [-1.7, 1.7]) { const x = d.x + tx * side + nx * .1, z = d.z + tz * side + nz * .1; if (free(x, z, .4)) spot('tuer', x, z, yaw, { door: room }); }
    if (SHOPDOORS.includes(type)) { const x = d.x + tx * 2.8 + nx * .6, z = d.z + tz * 2.8 + nz * .6; if (free(x, z, .5)) spot('kisten', x, z, yaw + Math.PI / 2, { door: room }); const fx = d.x - tx * 2.4 + nx * 1.4, fz = d.z - tz * 2.4 + nz * 1.4; if (free(fx, fz, .5)) spot('fegen', fx, fz, yaw + Math.PI, { door: room }); }
  }
  if (settled) {
    const town = !['field', 'forest', 'wild', 'berg', 'lake'].includes(kind);
    if (town) {
      for (let i = 0; i < (area === 'city' ? 2 : 1); i++) { const p = find(1.3, 11.5, 56, 11, 14) || find(1.3); if (p) bench(p[0], p[1], p[1] - Z < 15 ? Math.PI : r() * TAU); }
      { const p = find(1.6); if (p) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + r(), x = p[0] + Math.sin(a) * .85, z = p[1] + Math.cos(a) * .85; spot('gruppe', x, z, a + Math.PI, { ring: p }); } }
    }
    if (['home', 'camp', 'suburb', 'villen', 'dorf', 'saloon', 'citypark', 'friend', 'party', 'puff', 'diner', 'blocks', 'slum'].includes(kind) || r() < .2) {
      const p = find(1.8); if (p) { const [x, z] = p; b.add('box', x, .72, z, .9, .06, .9, '#8a6a48').add('cyl', x, .36, z, .1, .72, .1, '#5a4a38'); for (let i = 0; i < 6; i++) b.add('box', x + r.range(-.3, .3), .76, z + r.range(-.3, .3), .09, .006, .13, '#f4f1e6', 0, r() * 3); solid(x, z, .5);
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5, sx = x + Math.sin(a) * .82, sz = z + Math.cos(a) * .82; b.add('box', sx, .42, sz, .44, .08, .44, '#6a4a2a', 0, a).add('cyl', sx, .2, sz, .1, .4, .1, '#4a3a28'); spot('karten', sx, sz, a + Math.PI, { seat: true, ring: p }); } }
    }
    if (['home', 'camp', 'suburb', 'villen', 'dorf', 'cabin', 'party', 'friend', 'farm'].includes(kind)) {
      const p = find(1.9); if (p) { const [x, z] = p; b.add('cyl', x, .78, z, .7, .3, .7, '#1c1c22').add('box', x, .94, z, .5, .02, .5, '#8a8f94'); for (let i = 0; i < 4; i++) b.add('cyl', x - .18 + i * .12, .98, z + (i % 2) * .1 - .05, .07, .22, .07, '#a8502a', 0, 0, 1.57); for (const [a, c] of [[-.22, -.22], [.22, -.22], [0, .26]]) b.add('cyl', x + a, .36, z + c, .05, .72, .05, '#3a3d42'); solid(x, z, .45); chunk.smoke?.push([x, height(x, z) + 1.1, z]);
        spot('grill', x, z - .9, 0, { ring: p }); for (const a of [-.9, .9]) spot('grillgast', x + a * 1.3, z + .7, Math.atan2(-a, -.55), { ring: p }); }
      const g = find(2.4, 12, 56, 14, 56); if (g) spot('maeher', g[0], g[1], r() * TAU);
    }
    if (['farm', 'dorf', 'home', 'camp'].includes(kind)) { const p = find(1.4); if (p) spot('fegen', p[0], p[1], r() * TAU); }
    if (['industrie', 'junk', 'market', 'bauland', 'saegewerk', 'downtown'].includes(kind) || r() < .12) {
      const p = find(2.2); if (p) { const [x, z] = p; for (const [a, c] of [[-1.4, -1.2], [1.4, -1.2], [-1.4, 1.4]]) { b.add('cone', x + a, .3, z + c, .34, .6, .34, '#e8601a').add('box', x + a, .04, z + c, .4, .06, .4, '#2a2c30'); solid(x + a, z + c, .17); } b.add('ball', x + .9, .2, z + .7, 1.0, .5, .9, '#b8a478').add('box', x - .2, .3, z + .1, .9, .5, .5, '#c8b48a'); solid(x - .2, z + .1, .45); spot('bauen', x - .2, z - .6, 0); spot('bauen', x + .9, z, 0); }
    }
    // Auto mit offener Haube: hier wird geschraubt
    for (const car of (chunk.cars || []).slice(0, 2)) if (['camp', 'junk', 'home', 'industrie', 'dorf', 'farm', 'blocks', 'slum', 'market'].includes(kind) || r() < .25) { const m = car.mesh, yaw = m.rotation.y, x = m.position.x + Math.sin(yaw) * 2.75, z = m.position.z + Math.cos(yaw) * 2.75; if (free(x, z, .35)) spot('schrauben', x, z, yaw + Math.PI); }
    if (town && areaOf(chunk.cx, chunk.cz) === 'city' && hasRoad(chunk.cx, chunk.cz, 'top') && hasRoad(chunk.cx, chunk.cz, 'left')) spot('verkehr', X + 9.4, Z + 9.4, Math.PI * 1.25);
    if (hasRoad(chunk.cx, chunk.cz, 'top') && r() < .3) { const x = X + 30, z = Z + 9.6; if (free(x + .9, z, .35)) { b.add('cyl', x, 1.3, z, .08, 2.6, .08, '#c6cbd0').add('cyl', x, 2.6, z, .55, .06, .55, '#2f7a4a', 1.57).add('box', x, 2.6, z, .3, .1, .08, '#f4f1e6'); solid(x, z, .08); for (const d of [.9, 1.8]) if (free(x + d, z, .3)) spot('warten', x + d, z, Math.PI); } }
  }
  if (kind === 'field' || kind === 'farm') for (let i = 0; i < 3; i++) { const x = X + r.range(8, 56), z = Z + r.range(8, 56); if (free(x, z, .5)) spot('ernten', x, z, Math.PI / 2); }
  if (b.count && chunk.group) chunk.group.add(b.mesh());
  return out;
}

export function makeRoutine(ctx) {
  const { npcs, player, world, scene, spawnNPC, removeNPC, say } = ctx, S = () => ctx.state(), probe = new THREE.Vector3(), V = new THREE.Vector3();
  const spots = chunk => chunk.spots || (chunk.group && !chunk.steps?.pending ? chunk.spots = furnish(chunk, world) : []);
  function around(p, range) { const out = []; for (const c of world.chunks.values()) if (c.ready !== false && Math.abs(c.X + 32 - p.x) < range + 45 && Math.abs(c.Z + 32 - p.z) < range + 45) for (const s of spots(c)) if (Math.hypot(s.x - p.x, s.z - p.z) < range) out.push(s); return out; }
  const wet = () => ctx.wet();
  const occupied = s => s.user && npcs.includes(s.user) && s.user.life?.spot === s && !s.user.ko;

  // ---------- Wege ----------
  function lane(p) { const [cx, cz] = chunkOf(p.x, p.z); let best = null, bd = 45; for (const [k, side] of [[0, 'z'], [1, 'z'], [0, 'x'], [1, 'x']]) for (const e of [.7, 8.3]) { if (!(side === 'z' ? hasRoad(cx, cz + k, 'top') : hasRoad(cx + k, cz, 'left'))) continue; const c = ((side === 'z' ? cz : cx) + k) * C + e, d = Math.abs((side === 'z' ? p.z : p.x) - c); if (d < bd) { bd = d; best = { side, c }; } } return best; }
  // Liegt nichts Festes dazwischen?
  function clear(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .8); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; probe.set(x, 0, z); world.collide(probe, .25, false, true); if (Math.hypot(probe.x - x, probe.z - z) > .2) return false; } return true; }
  function route(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < 26 && clear(a, b)) return [b];
    const A = lane(a), B = lane(b); if (!A || !B) return clear(a, b) ? [b] : null;
    const on = (l, p) => l.side === 'z' ? { x: p.x, z: l.c } : { x: l.c, z: p.z }, p = on(A, a), q = on(B, b), mid = [];
    if (A.side !== B.side) mid.push(A.side === 'z' ? { x: B.c, z: A.c } : { x: A.c, z: B.c });
    else if (Math.abs(A.c - B.c) > 1) { const k = Math.round(((A.side === 'z' ? p.x + q.x : p.z + q.z)) / 128) * C + 8.3; mid.push(A.side === 'z' ? { x: k, z: A.c } : { x: A.c, z: k }, A.side === 'z' ? { x: k, z: B.c } : { x: B.c, z: k }); }
    const way = [p, ...mid, q, b];
    return clear(a, p) && clear(q, b) ? way : null;
  }

  // ---------- Was als Nächstes? ----------
  function plan(n, h, week) {
    const a = ARCH[n.life.arch], w = a.work, free = week >= 5, out = [];
    const add = (weight, ...kinds) => { for (const k of kinds) out.push([k, weight]); };
    if (n.life.arch === 'polizist') { add(3, 'streife'); add(2, 'verkehr'); add(1.5, 'kaffee'); return out; }
    if (n.life.arch === 'gang') { add(2.5, 'wache', 'revier'); add(h > 16 || h < 4 ? 3 : 1.5, 'dealen', 'abhaengen'); add(1.5, 'umladen'); add(1, 'rauchen'); if (h > 3 && h < 8) add(3, 'heim'); return out; }
    if (n.life.arch === 'saeufer') { add(3, 'saufen', 'gruppe'); if (h > 17 || h < 3) add(3, 'kneipe'); add(1, 'heim'); return out; }
    if (h >= 23 || h < 5) { add(5, 'heim'); add(.6, 'rauchen', 'kneipe'); return out; }
    if (h < 9) { add(4, ...(free ? ['hund', 'joggen'] : w)); if (!free && !['rentner', 'haus', 'jogger'].includes(n.life.arch)) add(3, 'buero', 'warten'); if (n.life.arch === 'jogger' || n.life.arch === 'rentner') add(5, n.life.arch === 'jogger' ? 'joggen' : 'hund', 'zeitung'); add(1.5, 'warten', 'kaffee', 'telefon'); }
    else if (h < 12) { add(4, ...(free ? ['einkauf', 'maeher', 'bank', 'hund', 'gruppe'] : w)); add(1, 'rauchen', 'telefon'); }
    else if (h < 14) { add(4, 'essen', 'laden'); add(2, ...w, 'gruppe'); }
    else if (h < 17) { add(4, ...(free ? ['grill', 'grillen', 'karten', 'bank', 'gruppe', 'maeher'] : w)); add(1, 'einkauf', 'telefon', 'rauchen'); }
    else if (h < 20) { add(3, 'einkauf', 'grill', 'grillen', 'gruppe', 'bank', 'hund', 'karten'); add(2, 'heim'); if (n.life.arch === 'jogger') add(4, 'joggen'); add(1, 'warten'); }
    else { add(3, 'kneipe', 'rauchen', 'karten', 'grillen'); add(2, 'heim'); add(1, 'gruppe', 'telefon'); }
    return out;
  }
  function doorList(p, types, range = 90, anyTime = false) { const out = [], t = S().time; for (const c of world.chunks.values()) if (Math.abs(c.X + 32 - p.x) < range + 45 && Math.abs(c.Z + 32 - p.z) < range + 45) for (const q of c.things) if (q.type === 'door') { const type = q.room.shop || q.room.type; if (types.includes(type) && (anyTime || HOMES.includes(type) || isOpen(type, t)) && Math.hypot(q.x - p.x, q.z - p.z) < range) out.push(q); } return out; }
  function choose(n) {
    const p = n.obj.position, { h, week } = when(S().time), rain = wet(), list = around(p, 75), picks = [];
    let wishes = plan(n, h, week);
    if (rain) { wishes = wishes.filter(([k]) => !DO[k]?.out); wishes.push(['heim', 4], ['unterstellen', 5]); }
    for (const [k, weight] of wishes) {
      if (k === n.life.last || k === 'hund' && npcs.filter(o => o.life?.goal === 'hund').length >= 2) continue;
      if (k === 'heim' || k === 'kneipe' || k === 'buero' || k === 'laden') {
        const types = k === 'heim' ? HOMES : k === 'kneipe' ? NIGHTDOORS : k === 'buero' ? WORKDOORS : SHOPDOORS, l = doorList(p, types, k === 'buero' ? 130 : 90, k === 'buero' && h >= 6 && h < 10); // wer früh zur Arbeit geht, hat einen Schlüssel
        const home = k === 'heim' && n.life.home && l.find(d => d.room.id === n.life.home), d = home || l.length && pick(l);
        if (d) picks.push({ k, door: d, x: d.x, z: d.z, score: weight - Math.hypot(d.x - p.x, d.z - p.z) / 70 + Math.random() * 2 });
        continue;
      }
      const at = DO[k].at || (k === 'grillen' ? 'grillgast' : k);
      let best = null, bs = -1e9;
      for (const s of list) if (s.kind === at && !occupied(s)) { if (rain && DO[k].out) continue; const score = weight - Math.hypot(s.x - p.x, s.z - p.z) / 40 + Math.random() * 2 + (k === 'grillen' && list.some(o => o.kind === 'grill' && o.ring === s.ring && occupied(o)) ? 2 : 0) + (s.ring && list.some(o => o.ring === s.ring && o !== s && occupied(o)) ? 1.5 : 0); if (score > bs) { bs = score; best = s; } }
      if (best) picks.push({ k, spot: best, x: best.x, z: best.z, score: bs });
    }
    picks.sort((a, b) => b.score - a.score);
    for (const c of picks.slice(0, 5)) {
      const path = route(p, { x: c.x, z: c.z }); if (!path) continue;
      const l = n.life; l.goal = c.k; l.spot = c.spot || null; l.door = c.door || null; l.path = path; l.stage = 'gehen'; l.stuck = 0; l.lastD = undefined; l.t = 0; l.walk = 0;
      if (c.spot) c.spot.user = n; return true;
    }
    // nichts frei: dann eben etwas, das überall geht
    const l = n.life; l.spot = l.door = null;
    if (onRoad(p.x, p.z) >= 0) { const s = lane(p); if (s) { l.goal = 'weiter'; l.path = [s.side === 'z' ? { x: p.x, z: s.c } : { x: s.c, z: p.z }]; l.stage = 'gehen'; l.stuck = 0; l.lastD = undefined; return true; } }
    l.goal = l.arch === 'gang' ? 'wache' : l.arch === 'polizist' ? 'kaffee' : rain ? 'unterstellen' : pick(['telefon', 'rauchen']); arrive(n); l.t = rnd(8, 16); return true;
  }

  // ---------- Ausrüstung ----------
  function equip(n, kind) {
    const l = n.life; if (l.propKind === kind) return; drop(n); if (!kind) return;
    l.propKind = kind;
    if (kind === 'leine') {
      const dog = makeAnimal(pick(['husky', 'shibainu'])); dog.position.copy(n.obj.position); scene.add(dog);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#8a3a2a' })); line.frustumCulled = false; scene.add(line);
      l.dog = dog; l.leash = line; return;
    }
    l.prop = propMesh(kind); n.obj.add(l.prop);
  }
  function drop(n) {
    const l = n.life; if (!l) return; if (l.prop) { n.obj.remove(l.prop); l.prop = null; n.obj.userData.squeeze?.(0); }
    if (l.dog) { scene.remove(l.dog); l.dog.userData.free?.(); scene.remove(l.leash); l.leash.geometry.dispose(); l.dog = l.leash = null; }
    l.propKind = null;
  }
  // Gegenstand folgt der Hand oder steht vor den Füßen
  const AT = { maeher: [0, 0, 1.15], wagen: [0, 0, .75], korb: [.55, 0, .35], kiste: [0, 1.05, .36], zeitung: [0, .98, .42], schirm: [.18, 1.05, .12] };
  function hold(n, dt) {
    const l = n.life, g = n.obj;
    if (l.prop) {
      const at = AT[l.propKind];
      if (at) l.prop.position.set(...at);
      else if (g.userData.grip) { g.userData.squeeze(1); gripPoint(g.userData, V); g.worldToLocal(V); l.prop.position.copy(V); } else l.prop.position.set(.25, 1, .25);
      l.prop.visible = g.visible;
    }
    if (l.dog) {
      const p = g.position, d = l.dog.position, wx = p.x - Math.sin(n.yaw - .6) * 1.1, wz = p.z - Math.cos(n.yaw - .6) * 1.1, dist = Math.hypot(wx - d.x, wz - d.z), sp = Math.min(dist * 2.5, 3.5);
      if (dist > .25) { d.x += (wx - d.x) / dist * sp * dt; d.z += (wz - d.z) / dist * sp * dt; l.dog.rotation.y = Math.atan2(wx - d.x, wz - d.z); }
      d.y = p.y; l.dog.userData.pose(dist > .3 ? (sp > 1.6 ? 'Gallop' : 'Walk') : 'Idle', dt); l.dog.visible = l.leash.visible = g.visible;
      const a = l.leash.geometry.attributes.position; a.setXYZ(0, p.x + Math.cos(n.yaw) * -.25, p.y + .95, p.z - Math.sin(n.yaw) * -.25); a.setXYZ(1, d.x, d.y + .45, d.z); a.needsUpdate = true;
    }
  }
  function release(n) { const l = n.life; if (!l) return; drop(n); if (l.spot?.user === n) l.spot.user = null; l.spot = null; n.sit = false; n.idle = 'Idle_Loop'; n.consume = null; }

  // ---------- Ein Schritt ----------
  function tick(n, dt) {
    const l = n.life, p = n.obj.position, rain = wet();
    if (l.hold > 0) { l.hold -= dt; return; } // grüßt gerade
    // Wer für Ärger bekannt ist, dem geht man aus dem Weg
    if (!(l.shy > S().time) && p.distanceTo(player.position) < 5 && l.arch !== 'polizist' && l.arch !== 'gang' && ctx.fear(p) > 30) { l.shy = S().time + 45; if (Math.random() < .7) { release(n); l.stage = 'warten'; l.t = .5; n.state = 'flee'; n.t = 2.5; n.pace = 2.6; if (Math.random() < .5) say(n.obj, pick(L.scared)); return; } }
    if (l.stage === 'warten') { n.idle = 'Idle_Loop'; if ((l.t -= dt) <= 0) choose(n); return; }
    if (!l.goal) { choose(n); return; }
    if (rain && l.stage === 'tun' && DO[l.goal]?.out) { release(n); choose(n); return; }
    if (l.stage === 'gehen') {
      n.sit = false;
      if (l.goal === 'hund') equip(n, 'leine'); else if (l.goal === 'einkauf') equip(n, 'wagen'); else equip(n, rain && !n.drunk ? 'schirm' : null);
      const q = l.path[0], d = Math.hypot(q.x - p.x, q.z - p.z), last = l.path.length === 1;
      if (d < (last ? .5 : .9)) { l.path.shift(); l.lastD = undefined; if (!l.path.length) arrive(n); return; }
      n.yaw = Math.atan2(q.x - p.x, q.z - p.z) + (n.drunk ? Math.sin(n.phase + S().time * 1.7) * .5 : 0);
      n.speed = l.goal === 'joggen' ? 3.2 : (l.pace ||= rnd(1.15, 1.7)) * (rain ? 1.5 : 1) * (ARCH[l.arch].n === 'Rentner' ? .75 : 1);
      // an der Ampel wird gewartet
      const ahead = onRoad(p.x + Math.sin(n.yaw) * 1.1, p.z + Math.cos(n.yaw) * 1.1);
      if (ahead >= 0 && onRoad(p.x, p.z) < 0) { const [cx, cz] = chunkOf(p.x + 6, p.z + 6); if (areaOf(cx, cz) === 'city' && hasRoad(cx, cz, 'top') && hasRoad(cx, cz, 'left') && Math.hypot(p.x - cx * C - 4.5, p.z - cz * C - 4.5) < 12 && !isRed(ahead) && !rain) { n.speed = 0; n.idle = 'Idle_Loop'; l.waits = true; return; } }
      l.waits = false;
      if (l.lastD !== undefined && d > l.lastD - n.speed * dt * .3) { l.stuck += dt; if (l.stuck > 1) { l.dodge = .9; l.side = Math.random() < .5 ? 1.3 : -1.3; l.stuck = 0; if ((l.fails = (l.fails || 0) + 1) > 4) { l.fails = 0; release(n); l.last = l.goal; choose(n); return; } } } else l.stuck = Math.max(0, l.stuck - dt);
      l.lastD = d; if (l.dodge > 0) { l.dodge -= dt; n.yaw += l.side; l.lastD = undefined; }
      return;
    }
    // tun
    const a = DO[l.goal], s = l.spot; l.t -= dt;
    if (l.t <= 0) { release(n); l.last = l.goal; choose(n); return; }
    if (a.line) { // hin und her: Mäher, Ernte, Kisten tragen
      const k = (l.walk += dt * a.line / 4) % 2, u = k < 1 ? k : 2 - k, dir = k < 1 ? 1 : -1, tx = s.x + Math.sin(s.yaw) * u * 4, tz = s.z + Math.cos(s.yaw) * u * 4;
      probe.set(tx, 0, tz); world.collide(probe, .3, false, true); if (Math.hypot(probe.x - tx, probe.z - tz) > .1) { l.walk = k < 1 ? 2 - k : k - 1; return; }
      const pause = l.goal === 'ernten' && (l.walk * 5 | 0) % 2; n.yaw = s.yaw + (dir > 0 ? 0 : Math.PI);
      if (pause) { l.walk -= dt * a.line / 4 * .8; n.idle = a.anim; } else { n.idle = 'Walk_Loop'; p.x += (tx - p.x) * Math.min(1, dt * 4); p.z += (tz - p.z) * Math.min(1, dt * 4); n.speed = 0; }
      return;
    }
    if (a.move) n.yaw = s.yaw + Math.sin(l.t * 1.3) * a.move;
    if (a.talk) { // in der Runde redet immer nur einer
      const ring = npcs.filter(o => o.life?.spot?.ring === s.ring && o.life.stage === 'tun'), turn = ring.length && ring[Math.floor(S().time / 3.5 + s.ring[0]) % ring.length];
      if (l.goal !== 'grill') n.idle = a.sit ? (turn === n ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop') : turn === n && ring.length > 1 ? 'Idle_Talking_Loop' : ring.length > 1 ? 'Idle_FoldArms_Loop' : 'Idle_Loop';
      if (turn === n && ring.length > 1 && (l.chat = (l.chat || rnd(3, 9)) - dt) <= 0) { l.chat = rnd(8, 18); if (p.distanceTo(player.position) < 14) say(n.obj, pick(L.chat)); }
    }
    if (a.consume && !n.consume && (l.sip = (l.sip ?? 1) - dt) <= 0) { l.sip = rnd(4, 9); n.consume = startConsume(a.consume, (m, f) => { if (m.distanceTo(player.position) < 30) for (let i = 0; i < 3; i++) ctx.puff(m.x + f.x * (.2 + i * .12), m.y, m.z + f.z * (.2 + i * .12), '#dddddd', .14, .5, 1.4); }); }
  }
  function arrive(n) {
    const l = n.life, a = DO[l.goal];
    if (l.goal === 'auto') { const c = l.car; release(n); removeNPC(n); ctx.drive(c); return; }
    if (!a && !l.door) { l.goal = null; l.stage = 'warten'; l.t = 0; return; }
    if (l.door && !a) { release(n); removeNPC(n); return; } // geht hinein
    const s = l.spot; l.stage = 'tun'; l.t = rnd(...a.dur) * (l.goal === 'verkehr' ? 2 : 1); l.fails = 0; l.walk = 0; l.sip = 1;
    const p = n.obj.position; if (s) { p.x = s.x; p.z = s.z; n.yaw = s.yaw; }
    n.speed = 0; n.sit = !!a.sit; n.idle = a.sit ? 'Sitting_Idle_Loop' : a.anim || 'Idle_Loop';
    equip(n, a.prop === 'leine' || a.prop === 'wagen' ? null : a.prop);
  }

  // ---------- Fahrer ----------
  // Nach dem Parken steigt jemand aus und erledigt etwas; later: er kommt zurück und fährt weiter
  function driver(c, back) {
    const curb = { x: c.x - Math.cos(c.yaw) * 1.5, z: c.z + Math.sin(c.yaw) * 1.5 }, [cx, cz] = chunkOf(c.x, c.z);
    if (back) {
      const n = create(back.x, back.z, back.id); n.life.goal = 'auto'; n.life.car = c; n.life.path = route(n.obj.position, curb) || [curb]; n.life.stage = 'gehen'; n.life.stuck = 0; return true;
    }
    const doors = doorList(curb, [...SHOPDOORS, ...WORKDOORS, ...HOMES], 40).map(d => ({ d, path: route(curb, d) })).filter(q => q.path);
    if (!doors.length) return null;
    const { d, path } = pick(doors), id = identity(areaOf(cx, cz), null), n = create(curb.x, curb.z, id), type = d.room.shop || d.room.type;
    n.life.goal = HOMES.includes(type) ? 'heim' : WORKDOORS.includes(type) ? 'buero' : 'laden'; n.life.door = d; n.life.path = path; n.life.stage = 'gehen'; n.life.stuck = 0;
    return { x: d.x, z: d.z, id };
  }

  // ---------- Grüßen ----------
  let greetT = 0;
  function greet(dt) {
    if ((greetT -= dt) > 0) return; greetT = .4;
    const walkers = npcs.filter(n => n.life?.stage === 'gehen' && !n.ko && n.state === 'idle' && n.obj.position.distanceTo(player.position) < 35);
    for (const a of walkers) for (const b of walkers) {
      if (a === b || a.life.hold > 0 || b.life.hold > 0 || (a.life.greeted || 0) > S().time || a.obj.position.distanceTo(b.obj.position) > 1.7 || Math.random() > .5) continue;
      a.life.greeted = b.life.greeted = S().time + 90; a.life.hold = b.life.hold = 2.2;
      a.yaw = Math.atan2(b.obj.position.x - a.obj.position.x, b.obj.position.z - a.obj.position.z); b.yaw = a.yaw + Math.PI;
      a.speed = b.speed = 0; a.idle = 'Idle_Talking_Loop'; b.idle = 'Idle_Loop'; if (a.obj.position.distanceTo(player.position) < 14) say(a.obj, pick(L.greet));
    }
  }

  // ---------- Wer ist unterwegs? ----------
  function identity(area, door) {
    // Wer aus dieser Tür kommt, ist immer derselbe Mensch
    const r = door ? seeded(Math.round(door.x * 3), Math.round(door.z * 3)) : null, roll = () => r ? r() : Math.random(), mix = MIX[area] || MIX.village, arch = mix[roll() * mix.length | 0], a = ARCH[arch];
    const female = a.female ? true : a.male ? false : roll() < .5, keep = Math.random;
    if (r) { let s = r() * 1e9 | 0; Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
    let look = ctx.lookFor(area === 'trailer' || area === 'slum' ? 'redneck' : area === 'land' ? 'village' : area, female);
    look = { ...look, ...a.look }; if (female) look = femaleLook(look);
    const name = female ? pick(NAMES.filter(x => ctx.female(x))) : pick(NAMES.filter(x => !ctx.female(x))), voice = pick(female ? ['f1', 'f2', 'f3'] : ['m1', 'm2', 'm3']);
    Math.random = keep;
    return { arch, female, look, name, voice, home: door?.room.id || null };
  }
  function create(x, z, id) {
    const n = spawnNPC(x, z, id.arch === 'polizist' ? 'bulle' : 'bewohner', null, id.look, { female: id.female, voice: id.voice });
    if (id.arch !== 'polizist') n.name = id.name;
    n.life = { arch: id.arch, home: id.home, stage: 'warten', t: 0 }; n.brave = ['saeufer', 'mechaniker', 'bauer', 'bau', 'polizist'].includes(id.arch) && Math.random() < .7;
    return n;
  }
  // jemanden, den ein anderes Modul erzeugt hat, in den Alltag aufnehmen
  function adopt(n) {
    const area = areaOf(...chunkOf(n.obj.position.x, n.obj.position.z));
    n.life = { arch: n.role === 'bulle' ? 'polizist' : n.gang ? 'gang' : pick(MIX[area] || MIX.village), home: null, stage: 'warten', t: rnd(0, 1.5) };
  }
  let t = 0, warm = 0;
  function update(dt) {
    for (const n of npcs) if (n.life && (n.ko || n.state !== 'idle' && n.life.propKind)) { if (n.life.propKind || n.life.spot) release(n); n.life.stage = 'warten'; n.life.t = 1; }
    greet(dt);
    if ((t -= dt) > 0 || ctx.inside()) return; t = .25; warm++;
    const p = player.position, [cx, cz] = chunkOf(p.x, p.z), area = areaOf(cx, cz), { h } = when(S().time), s = siteAt(cx, cz);
    const want = Math.round((s ? 1 : .22) * ctx.max() * ctx.bustle(area, h) * (wet() ? .5 : 1) * ctx.liveliness(p)), have = npcs.filter(n => !n.inside && !n.ko).length;
    if (have > want + 3) { const far = npcs.filter(n => n.life && !n.tag && !n.quest && !n.offer && !n.client && n.state === 'idle' && n.obj.position.distanceTo(p) > 45 && !ctx.seen(n.obj.position.x, n.obj.position.z)); if (far.length) { const n = pick(far); release(n); removeNPC(n); } return; }
    if (have >= want) return;
    const early = warm < 30, crime = gangOf(cx, cz) || area === 'slum';
    if (crime && Math.random() < .3) { const a = rnd(0, TAU), d = rnd(28, 60), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (!ctx.seen(x, z) && !world.inWater(x, z)) ctx.ambient({ x, z }); return; }
    const taken = new Set(npcs.map(n => n.life?.home).filter(Boolean));
    // entweder schon bei der Sache (nur außer Sicht) oder gerade zur Haustür heraus
    if (Math.random() < (early ? .75 : .45)) {
      const list = around(p, 68).filter(q => !occupied(q) && q.kind !== 'tuer' && q.kind !== 'grillgast' && (early || Math.hypot(q.x - p.x, q.z - p.z) > 20 && !ctx.seen(q.x, q.z)));
      if (list.length) {
        const q = pick(list), id = identity(area, null), acts = Object.keys(DO).filter(k => (DO[k].at || k) === q.kind && !(wet() && DO[k].out));
        const fit = plan({ life: { arch: id.arch } }, h, when(S().time).week).map(x => x[0]), k = acts.find(k => fit.includes(k));
        if (k) { const n = create(q.x, q.z, id); n.life.goal = k; n.life.spot = q; q.user = n; arrive(n); n.life.t *= Math.random(); return; }
      }
    }
    const doors = doorList(p, [...HOMES, ...WORKDOORS, ...SHOPDOORS], 70).filter(d => !taken.has(d.room.id) && !ctx.away('res:' + d.room.id) && (early || Math.hypot(d.x - p.x, d.z - p.z) > 9));
    if (doors.length) { const d = pick(doors), id = identity(area, HOMES.includes(d.room.type) ? d : null); if (!npcs.some(n => Math.hypot(n.obj.position.x - d.x, n.obj.position.z - d.z) < 2)) { const n = create(d.x, d.z, id); choose(n); } }
    else { const a = rnd(0, TAU), d = rnd(30, 65), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; probe.set(x, 0, z); world.collide(probe, .5); if (!ctx.seen(x, z) && !world.inWater(x, z) && (s || Math.random() < .2)) { const n = create(probe.x, probe.z, identity(area, null)); choose(n); } }
  }

  // Ein Satz: Wer ist das, was tut die Person, und warum
  function describe(n) {
    const l = n.life; if (!l) return null;
    const { h } = when(S().time), a = ARCH[l.arch], who = n.female && a.n === 'Bauer' ? 'Bäuerin' : n.female && a.n === 'Rentner' ? 'Rentnerin' : !n.female && a.n === 'Joggerin' ? 'Jogger' : !n.female && a.n === 'Verkäuferin' ? 'Verkäufer' : !n.female && a.n === 'Büroangestellte' ? 'Büroangestellter' : n.female && a.n === 'Nachbar' ? 'Nachbarin' : a.n;
    const why = wet() ? 'bei dem Wetter' : h < 5 || h >= 22 ? 'mitten in der Nacht' : h < 9 ? 'am frühen Morgen' : h < 12 ? 'am Vormittag' : h < 14 ? 'in der Mittagspause' : h < 17 ? 'am Nachmittag' : 'nach Feierabend';
    const what = n.alert === 'warnung' ? 'warnt dich' : n.alert ? 'behält dich im Auge' : n.state === 'surrender' ? 'hat aufgegeben' : n.state === 'search' ? 'sucht dich' : n.state === 'flee' ? 'rennt weg' : n.state === 'fight' ? 'ist auf 180' : n.state === 'gaffen' ? 'schaut, was passiert ist' : n.state === 'help' ? 'leistet erste Hilfe' : !l.goal ? 'überlegt, was als Nächstes kommt' : l.stage === 'gehen' ? TO[l.goal] : DO[l.goal].t;
    return `${n.name} (${n.gang ? 'Gang' : who}) ${what} – ${why}${l.waits ? ', wartet an der Ampel' : ''}.`;
  }
  return { update, driver, tick, hold, release, adopt, describe, around, DO };
}
