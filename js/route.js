// Wegweiser: nächstes Ziel einer Sorte finden und entlang der Straßen dorthin führen
import { CHUNK, PLOT, chunkKind } from './world.js';
import { FRIENDS, home } from './saga.js';
import { dealerAt } from './drugs.js';
import { near, hasRoad } from './layout.js';

// Sorte -> Eingang je Kacheltyp (Versatz in der Kachel)
const at = (...kinds) => Object.fromEntries(kinds.map(k => [k, [36, 11]]));
export const GOALS = {
  story: ['⭐', 'Story'],
  trailer: ['🔑', 'Mein Trailer'],
  plot: ['🏰', 'Grundstück'],
  friends: ['🤝', 'Freunde'],
  kiosk: ['🏪', 'Kiosk', { market: [22.7, 25.8], home: [49, 25.1], tanke: [44, 25.6] }],
  dealer: ['🕶️', 'Dealer'],
  police: ['🚓', 'Polizei', { police: [36, 33.2] }],
  baumarkt: ['🧱', 'Baumarkt', { baumarkt: [36, 30.4] }],
  gunshop: ['🔫', 'Waffen', { gunshop: [36, 31.4] }],
  fence: ['♻️', 'Hehler', { schrott: [50, 24.6] }],
  mode: ['👕', 'Klamotten', { mode: [36, 31.2] }],
  barber: ['💈', 'Friseur', { barber: [36, 31] }],
  hq: ['🏴', 'Gang', { hq: [36, 28] }],
  puff: ['💋', 'Puff', { puff: [36, 34] }],
  moped: ['🛵', 'Motorrad'],
  truck: ['🛻', 'Mein Truck'],
  junk: ['🔩', 'Schrott', at('junk')],
  lake: ['🎣', 'Tümpel', at('lake')],
  party: ['🎉', 'Party', at('party')],
  slum: ['⛺', 'Zeltlager', at('slum')],
  farm: ['🚜', 'Acker', at('farm')],
  tanke: ['⛽', 'Tankstelle', at('tanke')],
  playground: ['🛝', 'Spielplatz', at('playground')],
  bolz: ['⚽', 'Bolzplatz', at('bolz')],
};

export function nearest(id, p, moped, truck) {
  if (id === 'truck') return { x: truck.x, z: truck.z };
  if (id === 'moped') return { x: moped.x, z: moped.z };
  if (id === 'trailer') return { x: 22, z: 30 };
  if (id === 'friends') return Object.keys(FRIENDS).map(k => home(k)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (id === 'plot') { const m = PLOT.n * PLOT.cell / 2; return { x: PLOT.x + m, z: PLOT.z + m }; }
  const cx = Math.floor(p.x / CHUNK), cz = Math.floor(p.z / CHUNK), spots = GOALS[id][2];
  let best = null, bd = 1e9;
  for (let r = 0; r <= 30 && (r - 1) * CHUNK < bd; r++)
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      let t = null;
      if (id === 'dealer') t = dealerAt(cx + i, cz + j);
      else { const o = spots[chunkKind(cx + i, cz + j)]; if (o) t = { x: (cx + i) * CHUNK + o[0], z: (cz + j) * CHUNK + o[1] }; }
      if (!t) continue;
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d < bd) { bd = d; best = { x: t.x, z: t.z }; }
    }
  return best;
}

// Punkt auf der nächsten Straße (Mittellinien bei k*64+4.5)
const onRoad = (x, z) => near(x, z).d < 5 || (x - Math.floor(x / CHUNK) * CHUNK < 9 && hasRoad(Math.floor(x / CHUNK), Math.floor(z / CHUNK), 'left')) || (z - Math.floor(z / CHUNK) * CHUNK < 9 && hasRoad(Math.floor(x / CHUNK), Math.floor(z / CHUNK), 'top'));
// A* auf einem 8-m-Raster, Straßen sind billig
export function path(from, to) {
  const straight = [{ x: from.x, z: from.z }, { x: to.x, z: to.z }], G = 8;
  const dist = Math.hypot(to.x - from.x, to.z - from.z);
  if (dist < 40 || dist > 2500) return straight;
  const si = Math.round(from.x / G), sj = Math.round(from.z / G), ti = Math.round(to.x / G), tj = Math.round(to.z / G);
  const key = (i, j) => i + ',' + j, best = new Map([[key(si, sj), { g: 0, i: si, j: sj, prev: null }]]), open = [[0, best.get(key(si, sj))]], costs = new Map();
  const cost = (i, j) => { const k = key(i, j); let v = costs.get(k); if (v === undefined) costs.set(k, v = onRoad(i * G, j * G) ? 1 : 3.2); return v; };
  const push = e => { open.push(e); for (let n = open.length - 1; n > 0;) { const p = (n - 1) >> 1; if (open[p][0] <= open[n][0]) break; [open[p], open[n]] = [open[n], open[p]]; n = p; } };
  const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; for (let n = 0;;) { let c = n * 2 + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[n][0] <= open[c][0]) break; [open[n], open[c]] = [open[c], open[n]]; n = c; } } return top; };
  let found = null;
  for (let steps = 0; open.length && steps < 40000; steps++) {
    const [, cur] = pop();
    if (Math.abs(cur.i - ti) <= 1 && Math.abs(cur.j - tj) <= 1) { found = cur; break; }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue;
      const i = cur.i + a, j = cur.j + b, gg = cur.g + Math.hypot(a, b) * cost(i, j), k = key(i, j), old = best.get(k);
      if (old && old.g <= gg) continue;
      const n = { g: gg, i, j, prev: cur }; best.set(k, n); push([gg + Math.hypot(ti - i, tj - j) * 1.15, n]);
    }
  }
  if (!found) return straight;
  const cells = [];
  for (let n = found; n; n = n.prev) cells.unshift({ x: n.i * G, z: n.j * G });
  const thin = cells.filter((q, i) => i % 3 === 0);
  return [straight[0], ...thin, straight[1]];
}
export const length = pts => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.z - pts[i].z), 0);
