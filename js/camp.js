// Trailerparks wie in echt: Reihen schmaler Mobilheime an einer Schotterpiste
import * as THREE from 'three';
import { seeded } from './util.js';
import { OUTSIDE } from './home.js';
import { estate } from './world.js';
import { DECO, YARD } from './deco.js';
import { GANGS, regionOf, hasRoad } from './zones.js';

const WALL = ['#ece8dc', '#ece8dc', '#d9d3c0', '#b9c8cc', '#c9b592', '#a8785a', '#c8d3b8', '#d8b0a0', '#8f9aa4'];
const ROOF = ['#cfd3d6', '#b8bcc0', '#8b8f95', '#a9775a', '#6e6a66', '#e4e4e0'];
const CAR = ['#8a5a3c', '#5d6b73', '#b34a3a', '#3f6f8f', '#c2a33a', '#dcdcd4', '#1c1c22', '#6f8f5a'];
const NAMES = ['SUNSET PARK', 'PINE GROVE', 'LUCKY ACRES', 'RUSTY MEADOWS', 'WHISKEY CREEK', 'SHADY PINES', 'EAGLE’S NEST', 'DUSTY ROAD ESTATES', 'BEAVER LAKE', 'GOLDEN YEARS'];

// Schild mit Schrift (Leinwand als Textur)
export function sign(c, x, y, z, text, sub = '', w = 4.2) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
  const g = cv.getContext('2d');
  g.fillStyle = '#5a3a24'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#f2e3b8'; g.fillRect(12, 12, 488, 136);
  g.fillStyle = '#7a2a1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${sub ? 56 : 64}px sans-serif`; g.fillText(text, 256, sub ? 60 : 84, 460);
  if (sub) { g.font = '700 40px sans-serif'; g.fillStyle = '#3a2a1a'; g.fillText(sub, 256, 116, 460); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  for (const a of [0, Math.PI]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.3125), mat);
    m.position.set(x, y, z + (a ? -0.04 : 0.04)); m.rotation.y = a; m.userData.sign = true; c.group.add(m);
  }
}

// Stehendes Auto (nur Kulisse)
function wreck(c, x, z, color) {
  const b = c.b, d = c.d;
  b.add('box', x, 0.72, z, 4.1, 0.62, 1.8, color).add('box', x - 0.3, 1.27, z, 2.1, 0.55, 1.68, color);
  d.add('box', x - 0.3, 1.3, z, 2.14, 0.36, 1.72, '#2a3c4a').add('box', x + 2.07, 0.75, z, 0.08, 0.3, 1.5, '#d8d8c8');
  for (const sx of [-1.35, 1.35]) for (const sz of [-0.9, 0.9]) d.add('cyl', x + sx, 0.38, z + sz, 0.74, 0.3, 0.74, '#1c1d20', Math.PI / 2);
  c.boxes.push([x - 2.1, z - 0.95, x + 2.1, z + 0.95]); c.map.push([x - 2, z - 0.9, 4, 1.8, color]);
}

// Mobilheim von außen: Sockel, Verkleidung, flaches Satteldach, Fenster, Tür mit Podest
function home(c, x, z, len, face, gang) {
  const r = c.r, b = c.b, d = c.d, W = 4.2, wall = r.pick(WALL), roof = r.pick(ROOF), trim = gang && r() < 0.5 ? gang.color : r.pick(['#f4f1e6', '#6a4a3a', '#3f5a7a', '#7a3a32', '#4a6a4a']);
  b.add('box', x, 0.25, z, len - 0.15, 0.5, W - 0.2, r.pick(['#8a8578', '#6e5a48', '#b4b0a4']));
  for (let i = 0; i < len * 1.4; i++) d.add('box', x - len / 2 + 0.3 + i * 0.7, 0.25, z + face * (W / 2 - 0.08), 0.05, 0.44, 0.02, '#4a4540');
  b.add('box', x, 1.72, z, len, 2.45, W, wall);
  for (const s of [-1, 1]) {
    d.add('box', x, 0.62, z + s * (W / 2 + 0.01), len, 0.16, 0.03, trim).add('box', x, 2.9, z + s * (W / 2 + 0.01), len, 0.1, 0.03, trim);
    b.add('box', x, 3.14, z + s * W * 0.25, len + 0.35, 0.09, W * 0.56, roof, s * 0.15);
    d.add('box', x + s * len / 2, 3.04, z, 0.06, 0.2, W * 0.92, wall);
  }
  b.add('box', x, 3.3, z, len + 0.36, 0.08, 0.3, roof);
  for (let i = 1; i < len / 1.1; i++) for (const s of [-1, 1]) d.add('box', x - len / 2 + i * 1.1, 3.19, z + s * W * 0.25, 0.05, 0.03, W * 0.55, '#8d9296', s * 0.15);
  const door = x + r.range(-len * 0.18, len * 0.18);
  const win = (wx, s, w = 1.3) => {
    const wz = z + s * (W / 2 + 0.03);
    d.add('box', wx, 1.9, wz, w + 0.16, 1.02, 0.05, '#f4f1e6');
    c.glow.add('box', wx, 1.9, wz + s * 0.03, w, 0.86, 0.02, r() < 0.12 ? '#3a3a30' : '#8fb8cc');
    d.add('box', wx, 1.9, wz + s * 0.05, 0.05, 0.88, 0.02, '#f4f1e6');
    if (r() < 0.25) d.add('box', wx, 1.9, wz + s * 0.07, w * 1.05, 0.18, 0.03, '#96764a', 0, 0, r.range(-0.5, 0.5));
  };
  for (const s of [-1, 1]) for (const k of [-0.38, -0.2, 0.22, 0.38]) if (!(s === face && Math.abs(x + k * len - door) < 1.3)) win(x + k * len, s, r() < 0.3 ? 0.8 : 1.3);
  for (const s of [-1, 1]) d.add('box', x + s * (len / 2 + 0.03), 1.9, z, 0.05, 0.9, 1.3, '#f4f1e6').add('box', x + s * (len / 2 + 0.06), 1.9, z, 0.02, 0.74, 1.12, '#5a7a8a');
  const f = z + face * W / 2;
  d.add('box', door, 1.55, f + face * 0.05, 1.05, 2.1, 0.06, trim === '#f4f1e6' ? '#7a4f36' : trim).add('ball', door + 0.3, 1.5, f + face * 0.11, 0.1, 0.1, 0.1, '#e8c24a');
  b.add('box', door, 0.42, f + face * 0.7, 2.2, 0.14, 1.4, '#a8855c');
  d.add('box', door, 0.22, f + face * 1.55, 1.5, 0.14, 0.34, '#96774f').add('box', door, 0.08, f + face * 1.9, 1.5, 0.14, 0.34, '#96774f');
  c.boxes.push([x - len / 2, z - W / 2, x + len / 2, z + W / 2]);
  // Gitterveranda
  if (r() < 0.35) for (const s of [-1.05, 1.05]) { for (let i = 0; i < 4; i++) d.add('box', door + s, 0.95, f + face * (0.15 + i * 0.38), 0.07, 0.95, 0.07, '#f1ede2'); d.add('box', door + s, 1.42, f + face * 0.7, 0.09, 0.09, 1.4, '#f1ede2'); }
  if (r() < 0.45) { d.add('box', door, 2.85, f + face * 0.75, 2.6, 0.08, 1.6, r.pick(['#c4392f', '#3f6f8f', '#2f7a4a', '#d8d4c4']), face * 0.18); for (const s of [-1.2, 1.2]) d.add('cyl', door + s, 1.5, f + face * 1.45, 0.07, 2.6, 0.07, '#d8d8d8'); }
  if (r() < 0.5) d.add('cyl', x + len * 0.3, 3.7, z, 0.24, 1.1, 0.24, '#8d9499').add('cyl', x + len * 0.3, 4.3, z, 0.42, 0.12, 0.42, '#6a7076');
  if (r() < 0.4) d.add('cyl', x - len * 0.3, 3.55, z, 0.05, 0.6, 0.05, '#777777').add('cyl', x - len * 0.3, 3.9, z, 0.85, 0.07, 0.85, '#e8e8e8', face * 0.9);
  if (r() < 0.4) d.add('box', x + len / 2 + 0.3, 1.7, z + 0.6, 0.5, 0.55, 0.8, '#d8d8d0');
  if (r() < 0.5) d.add('cyl', x + len / 2 - 0.6, 0.55, f + face * 0.4, 0.5, 0.9, 0.5, '#e8e4da').add('ball', x + len / 2 - 0.6, 1.0, f + face * 0.4, 0.5, 0.3, 0.5, '#e8e4da');
  for (let i = r() * 4 | 0; i > 0; i--) d.add('box', x + r.range(-len / 2 + 0.8, len / 2 - 0.8), r.range(3.17, 3.22), z + face * r.range(0.6, 1.4), r.range(0.6, 2), 0.04, r.range(0.4, 1), '#96643f', face * 0.15);
  c.map.push([x - len / 2, z - W / 2, len, W, wall]);
}

// Zeug im Hof zwischen zwei Heimen
function clutter(c, x, z) {
  const r = c.r, k = r();
  if (k < 0.12) c.grill(x, z);
  else if (k < 0.2) c.sofa(x, z, r() < 0.5 ? 1 : -1);
  else if (k < 0.3) c.bin(x, z);
  else if (k < 0.38) c.line(x, z);
  else if (k < 0.46) { for (let i = 0; i < 3; i++) c.tire(x, z, 0.14 + i * 0.28); }
  else if (k < 0.54) { c.solid(x, z, 2.2, 2, 1.8, r.pick(['#8a6a48', '#6a7a84', '#8a5a4a'])); c.b.add('box', x, 2.1, z, 2.5, 0.1, 2.1, '#8d9499', 0.1); }
  else if (k < 0.62) c.flamingo(x, z);
  else if (k < 0.9) DECO[r.pick(YARD)](c, x, z);
  if (r() < 0.4) c.bottle(x + r.range(-2, 2), z + r.range(-1.5, 1.5));
}

function drive(c) {
  const X = c.X, Z = c.Z, r = c.r;
  const from = hasRoad(c.cx, c.cz, 'top') ? 9 : 0;
  c.rect(32.4, from, 7.2, 64 - from, 0.03, '#b6a582');
  for (const x of [34, 37.2]) c.rect(x, from, 0.8, 64 - from, 0.036, '#96835f');
  for (let i = 0; i < 30; i++) c.rect(r.range(32.5, 38.8), r.range(from, 62.5), r.range(0.3, 1), r.range(0.3, 1.4), 0.038 + i * 0.0001, r.pick(['#a8956f', '#c4b494', '#8a7a5a']));
  for (const k of [13, 34, 55]) {
    c.cyl(X + 31.4, Z + k, 0.24, 7, '#6e543a', true);
    c.b.add('box', X + 31.4, 6.7, Z + k, 1.7, 0.14, 0.14, '#6e543a');
    for (const s of [-0.7, 0.7]) c.b.add('box', X + 31.4 + s, 6.8, Z + k + 10.5, 0.03, 0.03, 21, '#2a2a2a');
  }
}

// Ein Stellplatz: Mobilheim, Schotterplatz davor, Auto, Kram
function slot(c, x, z, side, i, gang, enter, cars) {
  const r = c.r, len = r.range(11, 14.5), face = r() < 0.5 ? 1 : -1;
  const hx = x + r.range(-1, 1), hz = z + r.range(-0.5, 0.5);
  if (enter) c.trailer(hx, hz, r.pick(WALL), face, Math.min(12, len));
  else home(c, hx, hz, len, face, gang);
  // Stellfläche zur Piste
  c.rect(side < 0 ? x - c.X + 1 : 39.4, z - c.Z + 3.1, side < 0 ? 32.4 - (x - c.X + 1) : x - c.X + 6 - 39.4, 3, 0.033 + i * 0.0001, '#a8976f');
  if (r() < 0.6) {
    const px = x - side * r.range(3, 4.5), pz = z + 4.9;
    if (cars.n > 0 && r() < 0.5) { cars.n--; c.car(px, pz, r.pick(CAR)); }
    else wreck(c, px, pz, r.pick(CAR));
  }
  clutter(c, x + side * r.range(1, 6), z + 5.2);
  if (r() < 0.25) c.tree(x + side * 9.6, z + r.range(-3, 3), r.range(0.7, 1.1), false);
}

function parkName(c) {
  const R = regionOf(c.cx, c.cz);
  return NAMES[seeded(R.centre[0] + 5, R.centre[1] - 9)() * NAMES.length | 0];
}
function arch(c, text, sub) {
  for (const x of [31.6, 40.4]) c.cyl(c.X + x, c.Z + 11.5, 0.3, 5.2, '#6e543a', true);
  c.b.add('box', c.X + 36, 5.25, c.Z + 11.5, 9.2, 0.2, 0.2, '#6e543a');
  sign(c, c.X + 36, 4.5, c.Z + 11.5, text, sub, 5.6);
}

export function* camp(c) {
  const R = regionOf(c.cx, c.cz), gang = GANGS[R.gang], r = c.r, X = c.X, Z = c.Z;
  drive(c);
  const cars = { n: 3 }, open = [r() * 10 | 0, r() * 10 | 0];
  let i = 0;
  for (const side of [-1, 1]) for (const k of [15, 25.5, 36, 46.5, 57]) {
    if (r() < 0.9) slot(c, X + (side < 0 ? 21.5 : 50.5), Z + k - 1.5, side, i, gang, open.includes(i), cars);
    else for (let n = 0; n < 3; n++) clutter(c, X + (side < 0 ? 15 : 45) + n * 5, Z + k);
    i++;
    yield;
  }
  // Am Parkeingang: Name und Reviermarkierung
  if ((R.centre[0] === c.cx && R.z1 === c.cz) || (c.cx === 0 && c.cz === 1)) arch(c, parkName(c), gang ? `Revier: ${gang.n}` : 'Residents only');
}

// Dein Park: dein Wohnwagen mit Vorgarten links, Kiosk rechts, Nachbarn drumherum
export function homeCamp(c) {
  const X = c.X, Z = c.Z, r = c.r;
  drive(c);
  arch(c, 'REDNECK PARK', 'Home sweet trailer');
  const home = estate.home;
  c.trailer(X + 22, Z + 26, OUTSIDE[home?.paint || 0], 1, 11, true, home || { wall: 0, floor: 0 });
  c.kiosk(X + 49, Z + 22);
  const cars = { n: 2 };
  // dein Heim steckt mitten in der Reihe: Nachbarn direkt davor und dahinter
  [[50.5, 34.5], [50.5, 45.5], [50.5, 56.5], [21.5, 16], [21.5, 47.5], [21.5, 58]].forEach(([x, z], i) => slot(c, X + x, Z + z, x < 36 ? -1 : 1, i, null, i === 1, cars));
  c.car(X + 44, Z + 29, '#b34a3a'); c.fire(X + 43, Z + 41); c.bin(X + 10.5, Z + 30); c.toilet(X + 10.5, Z + 35);
  for (let i = 0; i < 12; i++) c.bottle(X + r.range(40, 60), Z + r.range(26, 56));
}
