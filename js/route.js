// Wegweiser: nächstes Ziel einer Sorte finden und entlang der Straßen dorthin führen
import { CHUNK, PLOT, chunkKind } from './world.js';
import { dealerAt } from './drugs.js';

// Sorte -> Eingang je Kacheltyp (Versatz in der Kachel)
const at = (...kinds) => Object.fromEntries(kinds.map(k => [k, [36, 11]]));
export const GOALS = {
  story: ['⭐', 'Story'],
  plot: ['🏠', 'Grundstück'],
  kiosk: ['🏪', 'Kiosk', { market: [22.7, 25.8], home: [49, 25.1], tanke: [44, 25.6] }],
  dealer: ['🕶️', 'Dealer'],
  police: ['🚓', 'Polizei', { police: [36, 33.2] }],
  baumarkt: ['🧱', 'Baumarkt', { baumarkt: [36, 30.4] }],
  fence: ['♻️', 'Hehler', { schrott: [50, 24.6] }],
  mode: ['👕', 'Klamotten', { mode: [36, 31.2] }],
  hq: ['🏴', 'Gang', { hq: [36, 28] }],
  puff: ['💋', 'Puff', { puff: [36, 34] }],
  moped: ['🛵', 'Moped'],
  junk: ['🔩', 'Schrott', at('junk')],
  forest: ['🌲', 'Wald', at('forest')],
  lake: ['🎣', 'Tümpel', at('lake')],
  party: ['🎉', 'Party', at('party')],
  slum: ['⛺', 'Zeltlager', at('slum')],
  farm: ['🚜', 'Acker', at('farm')],
  tanke: ['⛽', 'Tankstelle', at('tanke')],
  playground: ['🛝', 'Spielplatz', at('playground')],
  bolz: ['⚽', 'Bolzplatz', at('bolz')],
};

export function nearest(id, p, moped) {
  if (id === 'moped') return { x: moped.x, z: moped.z };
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
const road = v => Math.round((v - 4.5) / CHUNK) * CHUNK + 4.5;
function onRoad(p) {
  const x = road(p.x), z = road(p.z);
  return Math.abs(p.x - x) < Math.abs(p.z - z) ? { x, z: p.z, v: true } : { x: p.x, z, v: false };
}
export function path(from, to) {
  const straight = [{ x: from.x, z: from.z }, { x: to.x, z: to.z }];
  if (Math.hypot(to.x - from.x, to.z - from.z) < 30) return straight;
  const a = onRoad(from), b = onRoad(to), mid = [];
  if (!a.v && b.v) mid.push({ x: b.x, z: a.z });
  else if (a.v && !b.v) mid.push({ x: a.x, z: b.z });
  else if (!a.v && Math.abs(a.z - b.z) > 1) { const x = road(b.x); mid.push({ x, z: a.z }, { x, z: b.z }); }
  else if (a.v && Math.abs(a.x - b.x) > 1) { const z = road(b.z); mid.push({ x: a.x, z }, { x: b.x, z }); }
  return [straight[0], a, ...mid, b, straight[1]];
}
export const length = pts => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.z - pts[i].z), 0);
