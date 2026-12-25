// Der Bauplan der Welt: Orte auf ihren Höhen, geschwungene Landstraßen und Waldwege.
// Alles folgt nur aus den Koordinaten, die Welt ist also endlos und immer gleich.
import { seeded } from './util.js';

export const CHUNK = 64, CELL = 5, ROADW = 9;
const GANG = ['geier', 'kartell', 'ratten', 'zahn'];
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
// Berge wachsen erst ein Stück vom Zuhause entfernt
const rise = (x, z) => 0.35 + 0.65 * smooth((Math.hypot(x - 32, z - 32) - 90) / 320);
const low = (x, z) => (Math.max(0, noise(x / 230, z / 230) - 0.25) * 40 + noise(x / 95 + 9, z / 95) * 9) * rise(x, z);
const natural = (x, z) => low(x, z) + noise(x / 31, z / 31 + 5) * 2.6;

// ---------- Flüsse ----------
// Alle 15 Kacheln fließt einer von West nach Ost, in Reihen, in denen nie ein Ort liegt
export const isRiver = cz => (((cz + 7) % 15) + 15) % 15 === 0;
export const riverZ = (x, row) => (row + 0.5) * 64 + Math.sin(x / 70 + row) * 11 + Math.sin(x / 31) * 4;
export const waterLevel = (x, row) => 0.6 + noise(x / 420, row * 3.3) * 8;
export function river(x, z) {
  const row = Math.round((Math.floor(z / 64) + 7) / 15) * 15 - 7;
  const d = Math.abs(z - riverZ(x, row));
  return d < 170 ? { d, row, w: waterLevel(x, row) } : null;
}

// ---------- Orte ----------
const cells = new Map();
const mod = (a, n) => ((a % n) + n) % n;
export const cellOf = c => Math.floor((c + 2) / CELL);

function site(type, x0, z0, x1, z1, kinds, extra = {}) {
  return { type, x0, z0, x1, z1, kinds, gang: null, ring: true, key: `${type}:${x0},${z0}`, centre: [Math.floor((x0 + x1) / 2), Math.floor((z0 + z1) / 2)], ...extra };
}
function park(gang, x0, z0, x1, z1, r) {
  const hx = Math.floor((x0 + x1) / 2), hz = z0;
  const s = site('park', x0, z0, x1, z1, {}, { gang, hq: [hx, hz] });
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = r(); s.kinds[x + ',' + z] = x === hx && z === hz ? 'hq' : k < 0.1 ? 'market' : k < 0.18 ? 'party' : 'camp'; }
  return s;
}
function town(x0, z0, x1, z1, r, fixed = {}) {
  const big = x1 - x0 > 1, s = site('town', x0, z0, x1, z1, {});
  const shops = big ? ['gunshop', 'mode', 'market', 'police', 'baumarkt', 'tanke', 'playground', 'bolz'] : ['market', r() < 0.5 ? 'mode' : 'tanke'];
  const free = [];
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { s.kinds[x + ',' + z] = 'suburb'; if (!fixed[x + ',' + z]) free.push(x + ',' + z); }
  for (const kind of shops) if (free.length && !Object.values(fixed).includes(kind)) s.kinds[free.splice(r() * free.length | 0, 1)[0]] = kind;
  Object.assign(s.kinds, fixed);
  // ein Friseur je Ort (ohne zusätzlichen Zufall, damit die Karte gleich bleibt)
  if (free.length && !Object.values(s.kinds).includes('barber')) s.kinds[free[free.length - 1]] = 'barber';
  return s;
}
function slum(x0, z0, x1, z1, r) {
  const s = site('slum', x0, z0, x1, z1, {});
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) s.kinds[x + ',' + z] = r() < 0.3 ? 'junk' : 'slum';
  // auch in der miesen Gegend gibt's Laden und Friseur
  if (z1 > z0) { s.kinds[x1 + ',' + z1] = 'mode'; s.kinds[x1 + ',' + z0] = 'barber'; }
  else s.kinds[x1 + ',' + z0] = (x0 + z0) & 1 ? 'mode' : 'barber';
  return s;
}
const one = (kind, x, z, extra) => site('spot', x, z, x, z, { [x + ',' + z]: kind }, extra);

function cell(i, j) {
  const id = i + ',' + j;
  let c = cells.get(id);
  if (c) return c;
  const r = seeded(i + 1700, j - 1300), bx = i * CELL, bz = j * CELL;
  const sites = [];
  if (i === 0 && j === 0) {
    sites.push(site('home', -1, -1, 1, 1, { '0,0': 'home', '0,-1': 'camp', '1,0': 'camp', '0,1': 'camp', '-1,1': 'gunshop', '-1,0': 'baumarkt', '1,1': 'puff', '-1,-1': 'cabin', '1,-1': 'friend' }, { centre: [0, 0], fixedE: 0 }));
    for (const [kind, x, z] of [['schrott', -2, 0], ['friend', -2, 1], ['friend', -2, -2], ['junk', 2, 1]]) sites.push(one(kind, x, z, { ring: false, fixedE: 0 }));
  } else if (i === 1 && j === -1) sites.push(one('plot', 5, -5, { ring: false, fixedE: 0 })); // dein Revier: ein ganzer Block nur Wald drumherum
  else if (i === 0 && j === -1) sites.push(park('kartell', -1, -5, 1, -4, r));
  else if (i === 0 && j === 1) sites.push(park('geier', -1, 3, 1, 4, r));
  else if (i === 1 && j === 1) sites.push(park('ratten', 4, 4, 6, 5, r));
  else if (i === -1 && j === -1) sites.push(park('zahn', -6, -6, -4, -5, r));
  else if (i === 1 && j === 0) sites.push(town(4, -1, 6, 1, r, { '4,0': 'police', '5,0': 'mode', '5,1': 'barber' }));
  else if (i === -1 && j === 0) sites.push(slum(-6, -1, -5, 0, r));
  else {
    const t = r(), x = bx - 1, z = bz - 1, pick = n => r() * n | 0;
    if (t < 0.3) { const w = 2 + pick(2); sites.push(park(GANG[pick(4)], x + pick(4 - w), z + pick(2), x + pick(1) + w - 1, 0, r)); const s = sites[0]; s.x1 = s.x0 + w - 1; s.z1 = s.z0 + 1; sites[0] = park(s.gang, s.x0, s.z0, s.x1, s.z1, r); }
    else if (t < 0.56) { const n = r() < 0.4 ? 3 : 2, ox = x + pick(4 - n), oz = z + pick(4 - n); sites.push(town(ox, oz, ox + n - 1, oz + n - 1, r)); }
    else if (t < 0.64) { const ox = x + pick(2), oz = z + pick(3); sites.push(slum(ox, oz, ox + 1, oz, r)); }
    else {
      const k = r(), kind = k < 0.18 ? 'lake' : k < 0.33 ? 'farm' : k < 0.43 ? 'schrott' : k < 0.51 ? 'puff' : k < 0.62 ? 'tanke' : k < 0.85 ? 'cabin' : null;
      if (kind) sites.push(one(kind, x + pick(3), z + pick(3)));
    }
  }
  for (const s of sites) {
    const mx = (s.x0 + s.x1 + 1) / 2 * CHUNK, mz = (s.z0 + s.z1 + 1) / 2 * CHUNK;
    s.E = s.fixedE ?? Math.round(clamp(low(mx, mz), 0, 30));
    // am Fluss liegen Orte tief, sonst stünde dort eine Wand über der Brücke
    if (s.fixedE === undefined) {
      const row = Math.round((s.z0 + 7) / 15) * 15 - 7, ry = (row + 0.5) * 64;
      const gap = Math.max(0, s.z0 * CHUNK - ry, ry - (s.z1 + 1) * CHUNK);
      if (gap < 320) s.E = Math.min(s.E, Math.round(waterLevel(mx, row) + 2 + Math.max(0, gap - 50) * 0.11));
    }
  }
  const node = { x: (bx + r() * 1.6 - 0.8) * CHUNK + 32, z: (bz + r() * 1.6 - 0.8) * CHUNK + 32 };
  if (i === 1 && j === -1) Object.assign(node, { x: 352, z: -150 }); // die Landstraße bleibt südlich von deinem Revier
  cells.set(id, c = { i, j, sites, node, edges: null });
  return c;
}

// Wo eine Straße den Ort verlässt: seitlich am Ringweg
function port(c, dx, dz) {
  const s = c.sites[0];
  if (!s || !s.ring) return { ...c.node, h: low(c.node.x, c.node.z) };
  const w = s.x0 * CHUNK + 4.5, e = (s.x1 + 1) * CHUNK + 4.5, n = s.z0 * CHUNK + 4.5, so = (s.z1 + 1) * CHUNK + 4.5;
  let mx = (w + e) / 2, mz = (n + so) / 2;
  if (s.type === 'home' && dx < 0) mz = -32; // nicht durch den Schrottplatz
  return { x: dx > 0 ? e : dx < 0 ? w : mx, z: dz > 0 ? so : dz < 0 ? n : mz, h: s.E };
}

const bez = (a, b, c, d, t) => { const u = 1 - t; return { x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x, z: u * u * u * a.z + 3 * u * u * t * b.z + 3 * u * t * t * c.z + t * t * t * d.z }; };
function curve(p0, p1, p2, p3, out) {
  const n = Math.max(2, Math.ceil(Math.hypot(p3.x - p0.x, p3.z - p0.z) / 3.5));
  for (let k = out.length ? 1 : 0; k <= n; k++) out.push(bez(p0, p1, p2, p3, k / n));
}

// ---------- Straßen und Wege ----------
const hash = new Map(), B = 32;
function index(edge) {
  for (let k = 1; k < edge.pts.length; k++) {
    const a = edge.pts[k - 1], b = edge.pts[k], seg = { a, b, k, edge };
    for (let x = Math.floor(Math.min(a.x, b.x) / B); x <= Math.floor(Math.max(a.x, b.x) / B); x++)
      for (let z = Math.floor(Math.min(a.z, b.z) / B); z <= Math.floor(Math.max(a.z, b.z) / B); z++) {
        const key = x + ',' + z;
        (hash.get(key) || hash.set(key, []).get(key)).push(seg);
      }
  }
}
function edges(c) {
  if (c.edges) return c.edges;
  c.edges = [];
  const r = seeded(c.i * 7 + 31, c.j * 11 - 17);
  for (const [dx, dz] of [[1, 0], [0, 1]]) {
    const skip = r() < 0.14, bend = (r() - 0.5) * 120, shift = (r() - 0.5) * 40, side = r() < 0.5 ? -1 : 1, trail = r(), reach = 55 + r() * 60;
    const near = Math.abs(c.i) <= 1 && Math.abs(c.j) <= 1;
    if (skip && !near) continue;
    const o = cell(c.i + dx, c.j + dz), a = port(c, dx, dz), b = port(o, -dx, -dz);
    const len = Math.hypot(b.x - a.x, b.z - a.z), k = len * 0.22;
    const m = { x: (a.x + b.x) / 2 + dz * bend + dx * shift, z: (a.z + b.z) / 2 + dx * bend + dz * shift };
    const pts = [];
    curve(a, { x: a.x + dx * k, z: a.z + dz * k }, { x: m.x - dx * k, z: m.z - dz * k }, m, pts);
    curve(m, { x: m.x + dx * k, z: m.z + dz * k }, { x: b.x - dx * k, z: b.z - dz * k }, b, pts);
    // Höhenprofil: von Ort zu Ort, über die Hügel, aber sanft
    const la = low(a.x, a.z), lb = low(b.x, b.z), n = pts.length - 1;
    pts.forEach((p, q) => { const t = q / n, fade = Math.min(1, Math.min(t, 1 - t) * 6); p.h = Math.max(0, a.h + (b.h - a.h) * t + (low(p.x, p.z) - (la + (lb - la) * t)) * 0.75 * fade); });
    const banks = () => pts.forEach(p => { const v = river(p.x, p.z); if (!v) return; const ramp = clamp(Math.abs(v.w + 1.6 - p.h) * 7, 27, 150); if (v.d < 13 + ramp) p.h += (v.w + 1.6 - p.h) * (1 - smooth((v.d - 13) / ramp)); });
    banks();
    for (let pass = 0; pass < 3; pass++) for (let q = 1; q < n; q++) pts[q].h = (pts[q - 1].h + pts[q].h * 2 + pts[q + 1].h) / 4;
    banks();
    // um dein Revier herum führt keine Straße und kein Weg
    const onLot = p => p.x > 270 && p.x < 435 && p.z > -370 && p.z < -225;
    if (pts.some(onLot)) continue;
    c.edges.push({ pts, road: true });
    // Waldweg, der in die Büsche führt
    if (trail < 0.85) {
      const s = pts[Math.floor(n * (0.3 + trail * 0.6))], end = { x: s.x + dz * side * reach + dx * 20, z: s.z + dx * side * reach + dz * 20 }, way = [];
      curve(s, { x: s.x + dz * side * reach * 0.4 - dx * 25, z: s.z + dx * side * reach * 0.4 - dz * 25 }, { x: end.x - dz * side * 20 + dx * 30, z: end.z - dx * side * 20 + dz * 30 }, end, way);
      if (!way.some(q => { const v = river(q.x, q.z); return v && v.d < 12 || onLot(q); })) c.edges.push({ pts: way, road: false });
    }
  }
  // versteckte Zufahrt zu deinem Grundstück
  if (c.i === 1 && c.j === -1) { const way = []; curve({ x: 352, z: -150 }, { x: 322, z: -185 }, { x: 378, z: -220 }, { x: 352.5, z: -256 }, way); c.edges.push({ pts: way, road: false }); }
  c.edges.forEach(e => { e.id = ++edgeIds; index(e); }); nearby.clear();
  return c.edges;
}
const ensured = new Set();
function ensure(x, z) {
  const i = cellOf(Math.floor(x / CHUNK)), j = cellOf(Math.floor(z / CHUNK)), k = i + ',' + j;
  if (ensured.has(k)) return;
  ensured.add(k);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) edges(cell(i + a, j + b));
}
// Nächste Straße (oder Waldweg) innerhalb von 30 m: Abstand und Höhe
export function near(x, z, road = true) {
  ensure(x, z);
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
let edgeIds = 0;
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
  ensure(X + 32, Z + 32);
  for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) for (const s of hash.get((Math.floor(X / B) + i) + ',' + (Math.floor(Z / B) + j)) || []) {
    if (seen.has(s) || !s.edge.road) continue;
    seen.add(s);
    const mx = (s.a.x + s.b.x) / 2, mz = (s.a.z + s.b.z) / 2;
    if (mx >= X && mx < X + CHUNK && mz >= Z && mz < Z + CHUNK) out.push(s);
  }
  return out;
}
export function edgesAround(x0, z0, x1, z1) {
  const out = [];
  for (let i = cellOf(x0) - 1; i <= cellOf(x1) + 1; i++) for (let j = cellOf(z0) - 1; j <= cellOf(z1) + 1; j++) out.push(...edges(cell(i, j)));
  return out;
}

// ---------- Abfragen je Kachel ----------
function sitesNear(cx, cz) {
  const i = cellOf(cx), j = cellOf(cz), out = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...cell(i + a, j + b).sites);
  return out;
}
export const siteAt = (cx, cz) => cell(cellOf(cx), cellOf(cz)).sites.find(s => cx >= s.x0 && cx <= s.x1 && cz >= s.z0 && cz <= s.z1) || null;
const kinds = new Map();
export function chunkKind(cx, cz) {
  const k = cx + ',' + cz;
  let v = kinds.get(k);
  if (!v) {
    // fast alles ist Wald, dazwischen Felder und ein paar Wiesen
    const hidden = cellOf(cx) === 1 && cellOf(cz) === -1, field = noise(cx / 1.8 + 13, cz / 1.8 + 7);
    kinds.set(k, v = siteAt(cx, cz)?.kinds[k] || (hidden || isRiver(cz) ? 'forest' : field > 0.66 || field < 0.2 ? 'field' : 'forest'));
  }
  return v;
}
const LAND = { type: 'nature', gang: null, key: 'land', centre: [1e9, 1e9] };
export const regionOf = (cx, cz) => siteAt(cx, cz) || LAND;
export function zoneOf(cx, cz) {
  const r = regionOf(cx, cz);
  return r.gang || (r.type === 'town' ? 'suburb' : r.type === 'slum' ? 'slum' : 'trailer');
}
// Gerade Ortsstraßen an den Kachelkanten: Ring um jeden Ort, in Städten auch dazwischen
export function hasRoad(cx, cz, side) {
  for (const s of sitesNear(cx, cz)) {
    if (!s.ring) continue;
    if (side === 'left') { if (cz >= s.z0 && cz <= s.z1 && (cx === s.x0 || cx === s.x1 + 1 || (s.type === 'town' && cx > s.x0 && cx <= s.x1))) return true; }
    else if (cx >= s.x0 && cx <= s.x1 && (cz === s.z0 || cz === s.z1 + 1 || (s.type === 'town' && cz > s.z0 && cz <= s.z1))) return true;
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
  ensure(x, z);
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
  const v = river(x, z);
  if (v) {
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
