// Trailerparks wie in echt: Reihen schmaler Mobilheime an einer Schotterpiste
import { seeded, SIDING, RIBS } from './util.js';
import { carBody } from './vehicles.js';
import { HOME, OUTSIDE } from './home.js';
import { hooks } from './world.js';
import { DECO, YARD } from './deco.js';
import { GANGS, regionOf, hasRoad } from './zones.js';

const WALL = ['#ece8dc', '#ece8dc', '#d9d3c0', '#b9c8cc', '#c9b592', '#a8785a', '#c8d3b8', '#d8b0a0', '#8f9aa4'];
const ROOF = ['#cfd3d6', '#b8bcc0', '#8b8f95', '#a9775a', '#6e6a66', '#e4e4e0'];
const CAR = ['#8a5a3c', '#5d6b73', '#b34a3a', '#3f6f8f', '#c2a33a', '#dcdcd4', '#1c1c22', '#6f8f5a'];
const NAMES = ['SUNSET PARK', 'PINE GROVE', 'LUCKY ACRES', 'RUSTY MEADOWS', 'WHISKEY CREEK', 'SHADY PINES', 'EAGLE’S NEST', 'DUSTY ROAD ESTATES', 'BEAVER LAKE', 'GOLDEN YEARS'];

// Schild mit Schrift (Leinwand als Textur)
const sign = (c, x, y, z, text, sub = '', w = 4.2) => c.sign(x, y, z, text, sub, w);

// Stehendes Auto (nur Kulisse)
function wreck(c, x, z, color) {
  const b = c.b, d = c.d;
  carBody(b, color, { x, z, ry: Math.PI / 2 }, d);
  for (const sx of [-1.35, 1.35]) for (const sz of [-0.9, 0.9]) d.add('cyl', x + sx, 0.38, z + sz, 0.74, 0.3, 0.74, '#1c1d20', Math.PI / 2);
  c.boxes.push([x - 2.1, z - 0.95, x + 2.1, z + 0.95]); c.map.push([x - 2, z - 0.9, 4, 1.8, color]);
}

// Mobilheim von außen: Sockel, Verkleidung, flaches Satteldach, Fenster, Tür mit Podest
function home(c, x, z, len, face, gang) {
  const r = c.r, b = c.b, d = c.d, W = 4.2, wall = r.pick(WALL), roof = r.pick(ROOF), trim = gang && r() < 0.5 ? gang.color : r.pick(['#f4f1e6', '#6a4a3a', '#3f5a7a', '#7a3a32', '#4a6a4a']);
  b.add('box', x, 0.25, z, len - 0.15, 0.5, W - 0.2, r.pick(['#8a8578', '#6e5a48', '#b4b0a4']));
  for (let i = 0; i < len * 1.4; i++) d.add('box', x - len / 2 + 0.3 + i * 0.7, 0.25, z + face * (W / 2 - 0.08), 0.05, 0.44, 0.02, '#4a4540');
  b.add('box', x, 1.72, z, len, 2.45, W, wall, 0, 0, 0, SIDING);
  for (const s of [-1, 1]) {
    d.add('box', x, 0.62, z + s * (W / 2 + 0.01), len, 0.16, 0.03, trim).add('box', x, 2.9, z + s * (W / 2 + 0.01), len, 0.1, 0.03, trim);
    b.add('box', x, 3.14, z + s * W * 0.25, len + 0.35, 0.09, W * 0.56, roof, s * 0.15, 0, 0, RIBS);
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
  c.map.push([x - len / 2, z - W / 2, len, W, wall]); c.pool.push([door, .06, f + face * 2, 4, '#ffcf8a']);
  c.enterable(x, z, len, W, face > 0 ? 0 : 2, { type: 'trailer', name: 'Trailer', door: (door - x) * face, y: .5, ceil: 2.35, free: true, step: 2.35, pad: .5 });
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
  for (let i = 0; i < 30; i++) c.rect(r.range(32.5, 38.8), r.range(from, 62.5), r.range(0.3, 1), r.range(0.3, 1.4), 0.038 + i * 0.0001, r.pick(['#a8956f', '#c4b494', '#8a7a5a']), true);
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
  if (enter || r() < .3) c.mobile(hx, hz, face, { len: Math.min(14.5, len + 1), tint: r.pick(['#ffffff', '#d8e8f0', '#e8d8c8', '#dce8d0', '#f0d8d8']) });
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

// Dein Platz: dein großer Trailer mit Garten, Kiosk gegenüber, Nachbarn unten
export function homeCamp(c) {
  const X = c.X, Z = c.Z, r = c.r, h = hooks.home?.() || { paint: 0, porch: 0 };
  c.rect(9.5, 9, 6, 45, .03, '#b6a582'); c.rect(9.5, 48.5, 54, 6, .031, '#b6a582'); c.rect(32.4, 54, 7.2, 10, .032, '#b6a582'); c.rect(33, 27, 5, 22, .033, '#b9a884');
  for (let i = 0; i < 30; i++) c.rect(r.range(10, 60), r.range(49, 53.5), r.range(.4, 1.4), r.range(.3, 1), .036 + i * .0001, r.pick(['#a8956f', '#c4b494', '#8a7a5a']), true);
  c.sign(X + 24, 3.2, Z + 57, 'DOSENPARADIES', 'Hier wohnt der Adel', 6.4); for (const x of [21.2, 26.8]) c.cyl(X + x, Z + 57, .26, 4.4, '#6e543a', true);
  // dein Trailer
  const w = c.wagon('mobile-home-trailer', X + HOME.x, Z + HOME.z, 0, [HOME.len, HOME.high, HOME.deep], OUTSIDE[h.paint][2]), cz = Z + HOME.z - .8, hx = X + HOME.x;
  c.boxes.push([hx - HOME.len / 2 + .35, cz - 3.1, hx + HOME.len / 2 - .35, cz + 3.1], [hx - 2, cz + 2, hx + 2.2, cz + 4.4]); c.map.push([hx - HOME.len / 2, cz - 3, HOME.len, 6, '#ffd21f']);
  const room = c.enterable(hx, cz, HOME.W + .3, HOME.D + .3, 0, { type: 'eigen', name: 'Dein Trailer', y: HOME.y, ceil: 2.7, free: true, free2: true, step: 4.4 + .4 - 0, special: 'home' }); room.own = true; room.home = true; room.hide = { get visible() { return true; }, set visible(v) { this.w ||= c.hider(w); this.w.visible = v; } };
  for (const q of [-5.2, 5.2]) for (let i = 0; i < 2; i++) c.pool.push([hx + q, 2.42, cz + 3.14, 0, '#ffc46a', [.95, .78]]); c.pool.push([hx, .07, cz + 6.2, 6, '#ffcf8a']); c.glow.add('ball', hx + 1.3, 3.0, cz + 3.2, .18, .18, .18, '#ffe7a8');
  if (h.porch) { const big = h.porch > 1, wd = big ? 9 : 6, zz = cz + 4.75; for (let i = 0; i < 7; i++) if (Math.abs(i - 3) > 3 || true) for (const s of [-1, 1]) c.b.add('box', hx + s * (wd / 4 + 1.15), .72, zz - 1.55 + i * .42, wd / 2 - 1.2, .09, .38, i % 2 ? '#a8804f' : '#96704a'); for (const s of [-1, 1]) { c.boxes.push([Math.min(hx + s * 2, hx + s * (wd / 2 + .6)), zz - 1.8, Math.max(hx + s * 2, hx + s * (wd / 2 + .6)), zz + 1.3]); for (let i = 0; i < 6; i++) c.d.add('box', hx + s * (2.3 + i * (wd / 2 - 1.9) / 5), 1.2, zz + 1.2, .07, .9, .07, '#f1ede2'); c.d.add('box', hx + s * (wd / 4 + 1.15), 1.66, zz + 1.2, wd / 2 - 1.1, .08, .1, '#f1ede2'); }
    if (big) { c.b.add('box', hx, 3.75, zz - .2, wd + 1.4, .1, 3.6, '#8d9499', .1, 0, 0, RIBS); for (const s of [-1, 1]) c.cyl(hx + s * (wd / 2 + .4), zz + 1.3, .16, 3.6, '#6e4d33', true); c.b.add('box', hx + 3.4, 1.1, zz, 1.5, .1, .6, '#8a5a34').add('box', hx + 3.4, 1.4, zz - .3, 1.5, .5, .08, '#8a5a34'); for (let i = 0; i < 12; i++) c.glow.add('ball', hx - wd / 2 + i * wd / 11, 3.45, zz + 1.4, .14, .18, .14, ['#ffd23a', '#ff6a5a', '#7dff8a', '#6ac8ff'][i % 4]); } }
  c.kiosk(X + 55, Z + 59); c.bin(X + 48.5, Z + 24); c.bin(X + 48.5, Z + 22.6); c.toilet(X + 60, Z + 40); c.fire(X + 60, Z + 30); c.sofa(X + 60.5, Z + 26.6, 1); c.b.add('box', X + 31, .55, Z + 47.6, .1, 1.1, .1, '#6e4d33').add('box', X + 31, 1.25, Z + 47.6, .3, .3, .5, '#3a5a9a');
  c.car(X + 13, Z + 60, '#b34a3a'); for (const [x, z] of [[18, 13], [54, 13], [60, 18], [20, 60]]) c.tree(X + x, Z + z, r.range(.9, 1.2), false); for (const k of [13, 34, 55]) { c.cyl(X + 62, Z + k, .24, 7, '#6e543a', true); c.b.add('box', X + 62, 6.7, Z + k, 1.7, .14, .14, '#6e543a'); for (const s of [-.7, .7]) c.b.add('box', X + 62 + s, 6.8, Z + k + 10.5, .03, .03, 21, '#2a2a2a'); }
  c.lawn = (x, z) => z > 16 && z < 27 && x > 25 && x < 47 || x > 8 && x < 16 || z > 48 && z < 55 || x > 32 && x < 39 && z > 26 || z > 55 && x > 50;
  for (let i = 0; i < 10; i++) c.bottle(X + r.range(18, 60), Z + r.range(49, 62));
}
