// Der Bauplan der Welt: eine feste Karte mit Orten, Straßen, Flüssen, Seen und Gebirge.
// Alles folgt nur aus den Koordinaten; geladen wird immer nur das Stück um dich herum.
import { seeded } from './util.js';

export const CHUNK = 64, ROADW = 9;
// Grenzen der Welt in Kacheln (dahinter: unpassierbares Gebirge)
export const WORLD = { x0: -22, z0: -19, x1: 24, z1: 14 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------- Gelände ----------
const lattice = new Map();
function dot(i, j) {
  const k = i + ',' + j;
  let v = lattice.get(k);
  if (v === undefined) lattice.set(k, v = seeded(i + 511, j - 377)());
  return v;
}
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = smooth(x - i), v = smooth(z - j);
  return (dot(i, j) * (1 - u) + dot(i + 1, j) * u) * (1 - v) + (dot(i, j + 1) * (1 - u) + dot(i + 1, j + 1) * u) * v;
}
// Gebirge: im Norden und als Rand der Karte
const edgeWall = (x, z) => { const d = Math.min(x - WORLD.x0 * CHUNK, (WORLD.x1 + 1) * CHUNK - x, z - WORLD.z0 * CHUNK, (WORLD.z1 + 1) * CHUNK - z); return 1 - smooth((d + 40) / 190); };
export const alpine = (x, z) => Math.max(smooth((-560 - z + (noise(x / 300, 3) - .5) * 260) / 420), edgeWall(x, z));
const ridge = (x, z) => 1 - Math.abs(noise(x, z) * 2 - 1);
const calm = (x, z) => 0.25 + 0.75 * smooth((Math.hypot(x - 32, z - 32) - 90) / 320);
const low = (x, z) => { const m = alpine(x, z), hill = (Math.max(0, noise(x / 230, z / 230) - .25) * 20 + noise(x / 95 + 9, z / 95) * 6) * calm(x, z); return hill + m * (12 + ridge(x / 260 + 4, z / 260) ** 2 * 62 + noise(x / 90, z / 90 + 7) * 14) + edgeWall(x, z) * 40; };
const natural = (x, z) => low(x, z) + noise(x / 31, z / 31 + 5) * (2.2 + alpine(x, z) * 5);

// ---------- Seen und Flüsse ----------
export const LAKES = [
  { n: 'Blechsee', x: 1090, z: 482, rx: 250, rz: 105, w: -2.6, s: 1 },
  { n: 'Eisloch', x: 60, z: -862, rx: 78, rz: 50, w: 17, s: 2 },
  { n: 'Moorteich', x: -1090, z: -110, rx: 62, rz: 48, w: 1.5, s: 3 },
  { n: 'Karpfenteich', x: -330, z: 590, rx: 58, rz: 40, w: .2, s: 4 },
];
const shore = (l, a) => 1 + Math.sin(a * 3 + l.s) * .09 + Math.sin(a * 5 + l.s * 2.3) * .05 + Math.sin(a * 9 + l.s) * .02;
// Abstand zum Ufer in Metern: innen negativ
export function lake(x, z) {
  let best = null;
  for (const l of LAKES) { const dx = (x - l.x) / l.rx, dz = (z - l.z) / l.rz, q = Math.hypot(dx, dz); if (q > 3.4) continue; const d = (q / shore(l, Math.atan2(dz, dx)) - 1) * Math.min(l.rx, l.rz); if (!best || d < best.d) best = { d, w: l.w, l }; }
  return best;
}
// Flusslauf: Stützpunkte [x, z, Wasserhöhe], dazwischen weich
const COURSES = [
  [[-700, -760, 24], [-500, -690, 16], [-330, -560, 9], [-240, -400, 4], [-215, -230, 1], [-178, -60, -.8], [-172, 120, -1.4], [-150, 260, -1.8], [-40, 400, -2], [120, 500, -2.1], [330, 565, -2.3], [600, 545, -2.4], [850, 495, -2.6]],
  [[1325, 500, -2.6], [1420, 520, -2.8], [1500, 580, -3], [1600, 610, -3.2]],
  [[88, -905, 17], [150, -760, 15], [120, -640, 10], [-60, -600, 8], [-255, -505, 6.6]],
];
export const RIVERS = COURSES.map(c => { const out = []; for (let i = 0; i < c.length - 1; i++) { const p = c[Math.max(0, i - 1)], a = c[i], b = c[i + 1], n = c[Math.min(c.length - 1, i + 2)], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let q = i ? 1 : 0; q <= k; q++) { const t = q / k, f = j => .5 * (2 * a[j] + (b[j] - p[j]) * t + (2 * p[j] - 5 * a[j] + 4 * b[j] - n[j]) * t * t + (3 * a[j] - p[j] - 3 * b[j] + n[j]) * t * t * t); out.push({ x: f(0) + Math.sin(f(1) / 23) * 2.5, z: f(1) + Math.sin(f(0) / 27) * 2.5, w: a[2] + (b[2] - a[2]) * t }); } } return out; });
const wet = new Map(), W = 64;
RIVERS.forEach(r => { for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], X = Math.floor(a.x / W), Z = Math.floor(a.z / W); for (let p = -3; p <= 3; p++) for (let q = -3; q <= 3; q++) { const k = (X + p) + ',' + (Z + q); (wet.get(k) || wet.set(k, []).get(k)).push([a, b]); } } });
export function river(x, z) {
  const list = wet.get(Math.floor(x / W) + ',' + Math.floor(z / W)); if (!list) return null;
  let d = 170, w = 0;
  for (const [a, b] of list) { const vx = b.x - a.x, vz = b.z - a.z, t = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1), 0, 1), e = Math.hypot(x - a.x - vx * t, z - a.z - vz * t); if (e < d) { d = e; w = a.w + (b.w - a.w) * t; } }
  return d < 170 ? { d, w } : null;
}
export const riversIn = (cx, cz) => { const X = cx * CHUNK, Z = cz * CHUNK, out = []; for (const r of RIVERS) { let run = null; r.forEach((p, i) => { const q = r[Math.min(r.length - 1, i + 1)], o = r[Math.max(0, i - 1)], inside = [o, p, q].some(e => e.x >= X && e.x < X + CHUNK && e.z >= Z && e.z < Z + CHUNK); if (inside) (run ||= []).push({ ...p, dx: q.x - o.x, dz: q.z - o.z }); else if (run) { out.push(run); run = null; } }); if (run) out.push(run); } return out; };

// ---------- Orte ----------
// Jeder Buchstabe ist eine Kachel (64 x 64 m)
const KIND = { H: 'home', c: 'camp', f: 'friend', k: 'market', y: 'party', j: 'junk', q: 'hq', D: 'downtown', B: 'cityblock', S: 'cityshops', P: 'citypark', R: 'rathaus', C: 'casino', N: 'strip', M: 'mainstreet', b: 'bauland', U: 'suburb', V: 'villen', I: 'industrie', O: 'police', G: 'gunshop', A: 'mode', a: 'barber', m: 'baumarkt', t: 'tanke', h: 'klinik', L: 'slum', s: 'schrott', u: 'puff', K: 'kirche', d: 'diner', F: 'farm', W: 'saloon', X: 'cabin', v: 'dorf', n: 'playground', o: 'bolz', p: 'plot', l: 'lake', w: 'blocks', x: 'saegewerk' };
const def = (id, name, type, x0, z0, rows, extra = {}) => { rows = rows.trim().split(/\s*\/\s*/).map(r => r.replace(/\s/g, '')); const s = { id, key: id, name, type, x0, z0, x1: x0 + rows[0].length - 1, z1: z0 + rows.length - 1, kinds: {}, gang: null, ring: true, grid: false, ...extra }; rows.forEach((r, j) => [...r].forEach((k, i) => { s.kinds[(x0 + i) + ',' + (z0 + j)] = KIND[k]; if (k === 'q') s.hq = [x0 + i, z0 + j]; })); s.centre = [Math.floor((s.x0 + s.x1) / 2), Math.floor((s.z0 + s.z1) / 2)]; return s; };
export const SITES = [
  def('park', 'Dosenparadies', 'home', -1, -1, 'c c f / k H c / y c j', { fixedE: 0 }),
  def('city', 'Blechstadt', 'city', 12, -7, `V V V P B B B I I I / V V U B S B D D I I / U U B S D D D D B I / U P B A D R D C N w / B B S D D D P N N w /
    U B O S B h S u b w / U U b B B a S B j w / U n m t B G B q s w / U U o U B b B I I I`, { grid: true, E: 5 }),
  def('town', 'Bad Dosenbach', 'town', -14, 3, 'U U M M U t / U h M R O U / n U S M a U / U K A d b U / b U m U o G', { grid: true }),
  def('rost', 'Rostkehle', 'redneck', -9, -15, 'c W W j / G W d c / x c t y', { grid: true, E: 30 }),
  def('kuh', 'Kuhkaff', 'village', 3, 10, 'v K v / F v b', { grid: true }),
  def('moor', 'Moordorf', 'village', -19, -6, 'v v / K b', { grid: true }),
  def('tal', 'Talblick', 'village', 4, -14, 'v K / b v', { grid: true, E: 26 }),
  def('fisch', 'Fischbrot', 'village', 17, 10, 'v d v / b K t', { grid: true, E: 1 }),
  def('kartell', 'Red Creek', 'park', 0, -8, 'c q c / k c y', { gang: 'kartell' }),
  def('geier', 'Geiernest', 'park', 3, 5, 'c q c / y k j', { gang: 'geier' }),
  def('ratten', 'Schlangengrube', 'park', 8, 3, 'c q / k c', { gang: 'ratten' }),
  def('zahn', 'Los Reyes', 'park', -10, -4, 'c q c / k c y', { gang: 'zahn' }),
  def('t1', 'Tankstelle West', 'spot', -7, 1, 't'), def('t2', 'Tankstelle Ost', 'spot', 9, -1, 't'),
  ...[['plot', 'Dein Revier', 5, -5, 'p', { fixedE: 0 }], ['schrott', 'Schrott-Ede', -6, 4, 's'], ['puff', 'Rote Laterne', 2, 3, 'u'], ['f1', 'Hof Güllemann', 6, 2, 'F'], ['f2', 'Hof Strohkopf', -5, 7, 'F'], ['f3', 'Hof Mistgabel', 9, 9, 'F'], ['f4', 'Hof Rübenacker', -17, 5, 'F'], ['f5', 'Sonnenhof', -1, 9, 'F'],
    ['h1', 'Waldhütte', -3, -11, 'X'], ['h2', 'Jägerhütte', 9, -13, 'X'], ['h3', 'Einsiedler', -14, -10, 'X'], ['h4', 'Seehütte', 13, 4, 'X'], ['h5', 'Altes Lager', -10, 11, 'X'], ['h6', 'Berghütte', -1, -16, 'X'], ['n1', 'Kumpels Wagen', -3, -3, 'f'], ['n2', 'Kumpels Hof', 3, -3, 'f'], ['n3', 'Alter Kumpel', -4, -7, 'f'], ['l1', 'Tümpel', 2, -4, 'l'],
    ['b1', 'Bauland am See', 15, 5, 'b'], ['b2', 'Bauland im Wald', -8, -8, 'b'], ['b3', 'Bergwiese', 8, -16, 'b'], ['b4', 'Wiesengrund', -2, 5, 'b']].map(([id, n, x, z, k, e]) => def(id, n, 'spot', x, z, k, { ring: false, ...e })),
];
const byId = Object.fromEntries(SITES.map(s => [s.id, s]));
export const site = id => byId[id];
const around3 = new Map(), at1 = new Map();
for (const s of SITES) {
  for (let i = s.x0 - 3; i <= s.x1 + 3; i++) for (let j = s.z0 - 3; j <= s.z1 + 3; j++) { const k = i + ',' + j; (around3.get(k) || around3.set(k, []).get(k)).push(s); if (i >= s.x0 && i <= s.x1 && j >= s.z0 && j <= s.z1) at1.set(k, s); }
  const mx = (s.x0 + s.x1 + 1) / 2 * CHUNK, mz = (s.z0 + s.z1 + 1) / 2 * CHUNK;
  s.E = s.fixedE ?? s.E ?? Math.round(clamp(low(mx, mz), 1, 46));
  const v = river(mx, mz), l = lake(mx, mz); if (s.fixedE === undefined) { if (v && v.d < 150) s.E = Math.min(s.E, Math.round(v.w + 3 + v.d * .05)); if (l && l.d < 160) s.E = Math.min(s.E, Math.round(l.w + 4 + Math.max(0, l.d) * .05)); }
}
// Wo eine Straße den Ort verlässt: in der Mitte einer Seite am Ringweg
function port(id, side) {
  const s = byId[id], w = s.x0 * CHUNK + 4.5, e = (s.x1 + 1) * CHUNK + 4.5, n = s.z0 * CHUNK + 4.5, so = (s.z1 + 1) * CHUNK + 4.5, mx = (s.x0 + Math.round((s.x1 + 1 - s.x0) / 2)) * CHUNK + 4.5, mz = (s.z0 + Math.round((s.z1 + 1 - s.z0) / 2)) * CHUNK + 4.5;
  return { x: side === 'e' ? e : side === 'w' ? w : mx, z: side === 's' ? so : side === 'n' ? n : mz, h: s.E, d: { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[side] };
}

const bez = (a, b, c, d, t) => { const u = 1 - t; return { x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x, z: u * u * u * a.z + 3 * u * u * t * b.z + 3 * u * t * t * c.z + t * t * t * d.z }; };
function curve(p0, p1, p2, p3, out) {
  const n = Math.max(2, Math.ceil(Math.hypot(p3.x - p0.x, p3.z - p0.z) / 3.5));
  for (let k = out.length ? 1 : 0; k <= n; k++) out.push(bez(p0, p1, p2, p3, k / n));
}

// ---------- Straßen und Wege ----------
const hash = new Map(), B = 32, edges = [];
let edgeIds = 0;
function index(edge) {
  edge.id = ++edgeIds; edges.push(edge);
  for (let k = 1; k < edge.pts.length; k++) {
    const a = edge.pts[k - 1], b = edge.pts[k], seg = { a, b, k, edge };
    for (let x = Math.floor(Math.min(a.x, b.x) / B); x <= Math.floor(Math.max(a.x, b.x) / B); x++)
      for (let z = Math.floor(Math.min(a.z, b.z) / B); z <= Math.floor(Math.max(a.z, b.z) / B); z++) {
        const key = x + ',' + z;
        (hash.get(key) || hash.set(key, []).get(key)).push(seg);
      }
  }
}
// Ende auf einer schon gebauten Straße: genau deren Punkt und Höhe
function join(x, z) { let best = null, bd = 1e9; for (const e of edges) if (e.road) for (const p of e.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return { x: best.x, z: best.z, h: best.h }; }
const end = e => typeof e === 'string' ? port(...e.split('.')) : e.length === 2 ? join(e[0], e[1]) : { x: e[0], z: e[1], h: null };
function lay(from, to, via = [], isRoad = true) {
  const a = end(from), b = end(to), list = [a];
  if (a.d) list.push({ x: a.x + a.d[0] * 34, z: a.z + a.d[1] * 34 });
  for (const [x, z] of via) list.push({ x, z });
  if (b.d) list.push({ x: b.x + b.d[0] * 34, z: b.z + b.d[1] * 34 });
  list.push(b);
  const pts = [];
  for (let i = 0; i < list.length - 1; i++) {
    const p = list[Math.max(0, i - 1)], q = list[i], r = list[i + 1], n = list[Math.min(list.length - 1, i + 2)], l = Math.hypot(r.x - q.x, r.z - q.z), T = (u, v) => { const m = Math.hypot(v.x - u.x, v.z - u.z) || 1; return [(v.x - u.x) / m * l / 3, (v.z - u.z) / m * l / 3]; };
    const t0 = i === 0 && a.d ? [a.d[0] * l / 3, a.d[1] * l / 3] : T(p, r), t1 = i === list.length - 2 && b.d ? [-b.d[0] * l / 3, -b.d[1] * l / 3] : T(q, n);
    curve(q, { x: q.x + t0[0], z: q.z + t0[1] }, { x: r.x - t1[0], z: r.z - t1[1] }, r, pts);
  }
  if (a.h === null || a.h === undefined) a.h = low(a.x, a.z); if (b.h === null || b.h === undefined) b.h = low(b.x, b.z);
  // Höhenprofil: von Ort zu Ort, über die Hügel, aber sanft; über dem Fluss eine Brücke
  const la = low(a.x, a.z), lb = low(b.x, b.z), n = pts.length - 1;
  pts.forEach((p, q) => { const t = q / n, fade = Math.min(1, Math.min(t, 1 - t) * 8); p.h = a.h + (b.h - a.h) * t + (low(p.x, p.z) - (la + (lb - la) * t)) * .8 * fade; });
  const banks = () => pts.forEach(p => { const v = river(p.x, p.z); if (v) { const ramp = clamp(Math.abs(v.w + 2 - p.h) * 7, 27, 150); if (v.d < 13 + ramp) p.h += (v.w + 2 - p.h) * (1 - smooth((v.d - 13) / ramp)); } const l = lake(p.x, p.z); if (l && l.d < 60) p.h = Math.max(p.h, l.w + 1.5); });
  banks();
  for (let pass = 0; pass < 14; pass++) for (let q = 1; q < n; q++) pts[q].h = (pts[q - 1].h + pts[q].h * 2 + pts[q + 1].h) / 4;
  banks(); pts[0].h = a.h; pts[n].h = b.h;
  index({ pts, road: isRoad });
}
const STREETS = [
  ['park.e', 't2.w', [[300, -10], [430, 30]]], ['t2.e', 'city.w', [[700, -100]]], ['park.w', 't1.e', [[-178, 40], [-290, 60]]], ['t1.w', 'town.e', [[-470, 200], [-460, 330]]],
  ['park.n', 'kartell.s', [[50, -230], [110, -330]]], ['kartell.n', 'tal.s', [[200, -590], [300, -690]]], ['tal.w', 'rost.e', [[205, -770], [60, -755], [-140, -800]]],
  ['zahn.s', [-420, 90], [[-520, -40]]], ['rost.s', 'zahn.n', [[-440, -660], [-560, -480]]], ['moor.e', 'zahn.w', [[-900, -330], [-740, -170]]], ['moor.s', 'town.w', [[-1230, -140], [-1180, 80], [-990, 260]]],
  ['park.s', 'kuh.n', [[40, 260], [60, 410], [180, 560]]], ['geier.w', [55, 390]], ['geier.e', 'ratten.w', [[440, 330]]], ['ratten.n', [600, 5], [[590, 120]]],
  ['kuh.e', 'fisch.w', [[620, 690], [860, 660]]], ['fisch.e', 'city.e', [[1440, 640], [1490, 460], [1500, 200], [1490, -40]]], ['town.s', 'kuh.w', [[-640, 640], [-330, 680], [-60, 720]]], ['city.n', 'tal.e', [[1000, -580], [760, -740], [560, -860]]],
  ['ratten.e', 'city.s', [[760, 250], [960, 230]]],
];
const TRAILS = [
  [[352, 5], [352.5, -256, 0], [[352, -90], [322, -185]]], [[-470, 280], [-352, 290, 0], [[-420, 300]]], [[55, 270], [135, 226, 0]], [[400, 25], [416, 160, 0], [[410, 90]]], [[-330, 680], [-288, 478, 0], [[-240, 600]]], [[620, 690], [608, 606, 0]], [[-990, 260], [-1056, 352, 0]], [[-60, 720], [-32, 606, 0], [[0, 660]]],
  [[-140, -800], [-158, -680, 0]], [[560, -860], [606, -800, 0]], [[-900, -330], [-868, -606, 0], [[-960, -450]]], [[960, 230], [864, 290, 0], [[900, 260]]], [[-640, 640], [-608, 730, 0]], [[60, -755], [-32, -990, 0], [[-60, -880]]], [[-60, -230, 0], [50, -230]].reverse(), [[215, 5], [224, -160, 0], [[190, -80]]], [[110, -330], [-224, -420, 0], [[-20, -330], [-150, -360]]],
  [[960, 230], [990, 352, 0]], [[-560, -480], [-480, -488, 0]], [[760, -740], [544, -996, 0], [[660, -900]]], [[60, 300], [-96, 350, 0], [[0, 320]]], [[150, -235, 0], [70, -240]].reverse(),
  [[-740, -170], [-820, 60, 0], [[-800, -60]]], [[1000, -580], [1240, -760, 0], [[1100, -700]]], [[-440, -660], [-1000, -880, 0], [[-700, -700], [-850, -860]]], [[860, 660], [780, 820, 0]], [[-1180, 80], [-1300, 300, 0], [[-1290, 160]]], [[300, -10], [250, 120, 0]],
];
for (const [a, b, via] of STREETS) lay(a, b, via);
for (const [a, b, via] of TRAILS) lay(a, b, via, false);
// Nächste Straße (oder Waldweg) innerhalb von 30 m: Abstand und Höhe
export function near(x, z, road = true) {
  let d = 99, h = 0;
  const bx = Math.floor(x / B), bz = Math.floor(z / B);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of hash.get((bx + i) + ',' + (bz + j)) || []) {
    if (s.edge.road !== road) continue;
    const ax = s.a.x, az = s.a.z, vx = s.b.x - ax, vz = s.b.z - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
    const e = Math.hypot(x - ax - vx * t, z - az - vz * t);
    if (e < d) { d = e; h = s.a.h === undefined ? 0 : s.a.h + (s.b.h - s.a.h) * t; }
  }
  return { d, h };
}
// Liegt der Punkt auch auf dem Asphalt einer anderen Straße? first: nur die zuerst gebauten zählen
export function otherRoad(x, z, edge, reach, first) {
  const bx = Math.floor(x / B), bz = Math.floor(z / B);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of hash.get((bx + i) + ',' + (bz + j)) || []) {
    if (s.edge === edge || !s.edge.road || (first && s.edge.id > edge.id)) continue;
    const ax = s.a.x, az = s.a.z, vx = s.b.x - ax, vz = s.b.z - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
    if (Math.hypot(x - ax - vx * t, z - az - vz * t) < reach) return true;
  }
  return false;
}
// Alle Straßenstücke, deren Mitte in der Kachel liegt
export function segmentsIn(cx, cz) {
  const X = cx * CHUNK, Z = cz * CHUNK, out = [], seen = new Set();
  for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) for (const s of hash.get((Math.floor(X / B) + i) + ',' + (Math.floor(Z / B) + j)) || []) {
    if (seen.has(s) || !s.edge.road) continue;
    seen.add(s);
    const mx = (s.a.x + s.b.x) / 2, mz = (s.a.z + s.b.z) / 2;
    if (mx >= X && mx < X + CHUNK && mz >= Z && mz < Z + CHUNK) out.push(s);
  }
  return out;
}
export const edgesAround = () => edges;
// ---------- Abfragen je Kachel ----------
const sitesNear = (cx, cz) => around3.get(cx + ',' + cz) || [];
export const siteAt = (cx, cz) => at1.get(cx + ',' + cz) || null;
const kinds = new Map();
export function chunkKind(cx, cz) {
  const k = cx + ',' + cz;
  let v = kinds.get(k);
  if (!v) {
    const X = cx * CHUNK + 32, Z = cz * CHUNK + 32, field = noise(cx / 1.8 + 13, cz / 1.8 + 7), farm = SITES.some(s => (s.kinds && Object.values(s.kinds).includes('farm') || s.type === 'village') && Math.hypot((s.x0 + s.x1) / 2 - cx, (s.z0 + s.z1) / 2 - cz) < 3.6), l = lake(X, Z), wetland = river(X, Z)?.d < 60 || l && l.d < 60;
    const high = alpine(X, Z);
    kinds.set(k, v = siteAt(cx, cz)?.kinds[k] || (high > .55 ? 'berg' : wetland ? (field > .5 ? 'wild' : 'forest') : farm && field > .42 || field > .8 ? 'field' : field < .24 ? 'wild' : 'forest'));
  }
  return v;
}
const LAND = { id: 'land', type: 'nature', gang: null, key: 'land', name: 'Wildnis', centre: [1e9, 1e9] };
export const regionOf = (cx, cz) => siteAt(cx, cz) || LAND;
// Reviere: Grundbesitz der Gangs, kann im Spiel wechseln (Kachel -> Gang)
export const turf = new Map();
const TURF = {}; for (const s of SITES) if (s.gang) for (const k in s.kinds) TURF[k] = s.gang;
for (const [k, g] of [['18,0', 'ratten'], ['19,0', 'ratten'], ['20,0', 'ratten'], ['21,0', 'ratten'], ['21,-1', 'ratten'], ['21,-2', 'ratten'], ['20,1', 'ratten'], ['21,1', 'ratten'], ['20,-3', 'zahn'], ['19,-3', 'zahn'], ['20,-4', 'zahn'], ['19,-7', 'kartell'], ['20,-7', 'kartell'], ['21,-7', 'kartell'], ['20,-6', 'kartell'], ['21,-6', 'kartell'], ['12,1', 'geier'], ['13,1', 'geier'], ['14,1', 'geier'], ['12,0', 'geier']]) TURF[k] = g;
export const gangOf = (cx, cz) => { const k = cx + ',' + cz; return turf.has(k) ? turf.get(k) : TURF[k] || null; };
export const turfs = () => { const all = { ...TURF }; for (const [k, g] of turf) all[k] = g; return all; };
// Art der Gegend: bestimmt Leute, Preise und Stimmung
export function areaOf(cx, cz) {
  const s = regionOf(cx, cz), k = chunkKind(cx, cz);
  if (s.type === 'city') return ['blocks', 'slum', 'junk', 'schrott'].includes(k) ? 'slum' : k === 'villen' ? 'villa' : 'city';
  return s.type === 'town' ? 'suburb' : s.type === 'redneck' ? 'redneck' : s.type === 'village' ? 'village' : 'trailer';
}
export const zoneOf = (cx, cz) => gangOf(cx, cz) || areaOf(cx, cz);
// Gerade Ortsstraßen an den Kachelkanten: Ring um jeden Ort, in Städten auch dazwischen
export function hasRoad(cx, cz, side) {
  for (const s of sitesNear(cx, cz)) {
    if (!s.ring) continue;
    if (side === 'left') { if (cz >= s.z0 && cz <= s.z1 && (cx === s.x0 || cx === s.x1 + 1 || (s.grid && cx > s.x0 && cx <= s.x1))) return true; }
    else if (cx >= s.x0 && cx <= s.x1 && (cz === s.z0 || cz === s.z1 + 1 || (s.grid && cz > s.z0 && cz <= s.z1))) return true;
  }
  return false;
}

// ---------- Höhe ----------
const rect = (x, z, s) => Math.hypot(Math.max(s.x0 * CHUNK - 10 - x, 0, x - (s.x1 + 1) * CHUNK - 10), Math.max(s.z0 * CHUNK - 10 - z, 0, z - (s.z1 + 1) * CHUNK - 10));
// Straßenstücke im Umkreis von 60 m, je Feld nur einmal zusammengesucht (spart Ladezeit)
const nearby = new Map();
function around(bx, bz) {
  const k = bx + ',' + bz;
  let list = nearby.get(k);
  if (!list) {
    const all = new Set();
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const s of hash.get((bx + i) + ',' + (bz + j)) || []) if (s.edge.road) all.add(s);
    nearby.set(k, list = [...all]);
  }
  return list;
}
// Höhe aller Straßen ringsum, weich gemischt: bei zwei Wegen nebeneinander entsteht keine Stufe
function roadBlend(x, z, base) {
  const best = new Map();
  for (const s of around(Math.floor(x / B), Math.floor(z / B))) {
    const ax = s.a.x, az = s.a.z, vx = s.b.x - ax, vz = s.b.z - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
    const d = Math.hypot(x - ax - vx * t, z - az - vz * t), o = best.get(s.edge);
    if (d < 60 && (!o || d < o.d)) best.set(s.edge, { d, h: s.a.h + (s.b.h - s.a.h) * t });
  }
  let sum = 0, all = 0, pull = 0, d = 99;
  for (const r of best.values()) {
    const w = 1 - smooth((r.d - 6) / clamp(Math.abs(r.h - base) * 4, 22, 52)), k = w * w / (r.d * r.d + 9);
    sum += r.h * k; all += k; pull = Math.max(pull, w); d = Math.min(d, r.d);
  }
  return { h: all ? sum / all : 0, pull: all ? pull : 0, d };
}
function raw(x, z) {
  let h = natural(x, z), edge = 99;
  const road = roadBlend(x, z, h);
  h += (road.h - h) * road.pull;
  // Orte ziehen das Gelände auf ihre Höhe; je größer der Unterschied, desto länger die Rampe
  let sum = 0, all = 0, pull = 0;
  for (const s of sitesNear(Math.floor(x / CHUNK), Math.floor(z / CHUNK))) {
    const d = rect(x, z, s);
    edge = Math.min(edge, d);
    const reach = clamp(Math.abs(s.E - h) * 6, 60, 150);
    if (d >= reach) continue;
    const w = 1 - smooth(d / reach), k = w * w / (d * d + 0.01);
    sum += s.E * k; all += k; pull = Math.max(pull, w);
  }
  if (all) h += (sum / all - h) * pull;
  const l = lake(x, z);
  if (l) {
    const drop = Math.abs(h - l.w), reach = clamp(drop * 3.2, 26, 120);
    if (l.d < reach) h += (l.w + .9 - h) * (1 - smooth(l.d / reach)) * smooth(edge / 40) * (l.d > 0 ? smooth((road.d - 6) / 10) : 1);
    if (l.d < 7) h = Math.min(h, l.w + .9 - (1 - smooth((l.d + 16) / 23)) * 4.4 - (l.d < 4 ? .55 * (1 - smooth(l.d / 4)) : 0));
  }
  const v = river(x, z);
  if (v && !(l && l.d < 0)) {
    // je höher das Land, desto breiter das Tal, sonst gibt's Klippen
    const drop = Math.abs(h - v.w - 0.5), reach = clamp(drop * 5, 45, 155);
    // Flusstal; neben der Straße bleibt der Damm bis kurz vor die Brücke stehen
    const open = Math.max(smooth((road.d - 6) / 10), 1 - smooth((v.d - 10) / 5));
    if (v.d < 9 + reach) h += (v.w + 0.5 - h) * (1 - smooth((v.d - 9) / reach)) * smooth(edge / clamp(drop * 4, 20, 100)) * open;
    if (v.d < 11) h += (Math.min(h, v.w - 2.1) - h) * (1 - smooth((v.d - 6) / 5));
  }
  return h;
}
const heights = new Map(), G = 2;
function at(i, j) {
  const k = i * 131072 + j;
  let v = heights.get(k);
  if (v === undefined) { if (heights.size > 250000) heights.clear(); heights.set(k, v = raw(i * G, j * G)); }
  return v;
}
export function ground(x, z) {
  const a = x / G, b = z / G, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j;
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
// worauf man steht: auf Brücken die Fahrbahn, sonst der Boden
export function height(x, z) {
  const v = river(x, z);
  if (v && v.d < 14) { const road = near(x, z); if (road.d < 5.6) return road.h; }
  return ground(x, z);
}
