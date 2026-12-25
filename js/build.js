// Eigenes Grundstück: Bauen wie in einem Survival-Spiel
import * as THREE from 'three';
import { Chunk, PLOT, GLOW } from './world.js';
import { Builder, seeded, MAT } from './util.js';
import { DECO } from './deco.js';
import { plant } from './nature.js';

export const RES = { holz: { n: 'Holz', i: '🪵', p: 2 }, stein: { n: 'Stein', i: '🪨', p: 3 }, schrott: { n: 'Schrott', i: '🔩', p: 3 } };

// slot: was sich eine Kachel teilen darf (Boden, Wand, Dach, Gegenstand)
export const PIECES = {
  boden: { n: 'Boden', i: '🟫', slot: 'floor', cost: { holz: 2 } },
  wand: { n: 'Holzwand', i: '🪵', slot: 'wall', cost: { holz: 3 } },
  fenster: { n: 'Fenster', i: '🪟', slot: 'wall', cost: { holz: 3, schrott: 1 } },
  tuer: { n: 'Tür', i: '🚪', slot: 'wall', cost: { holz: 4 } },
  mauer: { n: 'Steinmauer', i: '🧱', slot: 'wall', cost: { stein: 3 } },
  zaun: { n: 'Zaun', i: '🚧', slot: 'wall', cost: { holz: 1 } },
  dach: { n: 'Wellblechdach', i: '🏠', slot: 'roof', cost: { holz: 1, schrott: 2 } },
  sofa: { n: 'Sofa', i: '🛋️', slot: 'obj', cost: { holz: 4, schrott: 1 } },
  grill: { n: 'Grill', i: '🍖', slot: 'obj', cost: { schrott: 4 } },
  tonne: { n: 'Feuertonne', i: '🔥', slot: 'obj', cost: { schrott: 2, stein: 2 } },
  dixi: { n: 'Dixi-Klo', i: '🚽', slot: 'obj', cost: { holz: 3, schrott: 3 } },
  zwerg: { n: 'Gartenzwerg', i: '🧙', slot: 'obj', cost: { stein: 2 } },
  flamingo: { n: 'Flamingo', i: '🦩', slot: 'obj', cost: { schrott: 1 } },
  pool: { n: 'Planschbecken', i: '🏊', slot: 'obj', cost: { schrott: 4 }, lv: 2 },
  schirm: { n: 'Sonnenschirm', i: '⛱️', slot: 'obj', cost: { holz: 3, schrott: 2 }, lv: 3 },
  trampolin: { n: 'Trampolin', i: '🤸', slot: 'obj', cost: { schrott: 8 }, lv: 4 },
  huette: { n: 'Hundehütte', i: '🐶', slot: 'obj', cost: { holz: 8 }, lv: 5 },
  hanf: { n: 'Hanftopf', i: '🌿', slot: 'obj', cost: { holz: 2 } },
  pilzkiste: { n: 'Pilzkiste', i: '🍄', slot: 'obj', cost: { holz: 4 } },
  brenner: { n: 'Brennerei', i: '⚗️', slot: 'obj', cost: { schrott: 6, stein: 2 } },
  trailer: { n: 'Wohnwagen', i: '🚐', slot: 'obj', cost: {} },
  rasen: { n: 'Rasen', i: '🟩', slot: 'floor', cost: { geld: 2 } },
  kies: { n: 'Kiesweg', i: '⬜', slot: 'floor', cost: { stein: 1 } },
  platten: { n: 'Gehwegplatten', i: '◻️', slot: 'floor', cost: { stein: 2 } },
  veranda: { n: 'Veranda', i: '🪜', slot: 'floor', cost: { holz: 3 } },
  lattenzaun: { n: 'Lattenzaun weiß', i: '🤍', slot: 'wall', cost: { holz: 2 } },
  draht: { n: 'Maschendraht', i: '🕸️', slot: 'wall', cost: { schrott: 2 } },
  hecke: { n: 'Hecke', i: '🌳', slot: 'wall', cost: { holz: 1, geld: 3 } },
  gelaender: { n: 'Geländer', i: '🪜', slot: 'wall', cost: { holz: 2 } },
  tor: { n: 'Gartentor', i: '⛩️', slot: 'wall', cost: { holz: 2, schrott: 1 } },
  baum: { n: 'Baum', i: '🌳', slot: 'obj', cost: { geld: 20 } },
  tanne: { n: 'Tanne', i: '🌲', slot: 'obj', cost: { geld: 20 } },
  busch: { n: 'Busch', i: '🌿', slot: 'obj', cost: { geld: 8 } },
  blumen: { n: 'Blumenbeet', i: '🌼', slot: 'obj', cost: { holz: 1, geld: 5 } },
  tomaten: { n: 'Tomatenbeet', i: '🍅', slot: 'obj', cost: { holz: 2 } },
  felsen: { n: 'Zierfelsen', i: '🪨', slot: 'obj', cost: { stein: 4 } },
  reifen: { n: 'Reifenkübel', i: '🛞', slot: 'obj', cost: { schrott: 1 } },
  briefkasten: { n: 'Briefkasten', i: '📬', slot: 'obj', cost: { schrott: 1 } },
  laterne: { n: 'Laterne', i: '🏮', slot: 'obj', cost: { schrott: 3 } },
  lichterkette: { n: 'Lichterkette', i: '💡', slot: 'obj', cost: { schrott: 2, geld: 5 } },
  fahne: { n: 'Fahnenmast', i: '🚩', slot: 'obj', cost: { schrott: 2, geld: 10 } },
  schuessel: { n: 'Sat-Schüssel', i: '📡', slot: 'obj', cost: { schrott: 4 } },
  stuhl: { n: 'Campingstuhl', i: '🪑', slot: 'obj', cost: { schrott: 1 } },
  picknick: { n: 'Picknicktisch', i: '🧺', slot: 'obj', cost: { holz: 6 } },
  bierkiste: { n: 'Kistenstapel', i: '📦', slot: 'obj', cost: { holz: 2 } },
  schuppen: { n: 'Schuppen', i: '🛖', slot: 'obj', cost: { holz: 8, schrott: 3 } },
  wrack: { n: 'Autowrack', i: '🚗', slot: 'obj', cost: { schrott: 10 } },
  brunnen: { n: 'Zierbrunnen', i: '⛲', slot: 'obj', cost: { stein: 8, geld: 30 }, lv: 3 },
  whirlpool: { n: 'Whirlpool', i: '🛁', slot: 'obj', cost: { schrott: 8, geld: 120 }, lv: 4 },
  bude: { n: 'Bierbude (8 €/min)', i: '🍻', slot: 'obj', cost: { holz: 12, geld: 150 }, income: 8 },
  miet: { n: 'Mietwagen (15 €/min)', i: '🏘️', slot: 'obj', cost: { holz: 20, schrott: 15, geld: 300 }, income: 15 },
};
// Wände in mehreren Materialien, je als Wand, Fenster und Tür
const MATS = {
  putz: { n: 'Putz', c: '#e9e4d4', cost: { stein: 2 } },
  ziegel: { n: 'Ziegel', c: '#b4573f', l: '#d8c8b8', t: 'brick', cost: { stein: 3 } },
  block: { n: 'Blockhaus', c: '#8a5a34', l: '#55361f', t: 'logs', cost: { holz: 4 } },
  blech: { n: 'Wellblech', c: '#9aa4ac', l: '#74808a', t: 'ribs', cost: { schrott: 2 } },
};
for (const [m, v] of Object.entries(MATS)) {
  PIECES[m + '_wand'] = { n: v.n + 'wand', i: '🧱', slot: 'wall', cost: v.cost };
  PIECES[m + '_fenster'] = { n: v.n + '-Fenster', i: '🪟', slot: 'wall', cost: { ...v.cost, geld: 5 } };
  PIECES[m + '_tuer'] = { n: v.n + '-Tür', i: '🚪', slot: 'wall', cost: { ...v.cost, holz: (v.cost.holz || 0) + 2 } };
}
Object.assign(PIECES, {
  glas: { n: 'Glasfront', i: '🪟', slot: 'wall', cost: { schrott: 2, geld: 25 }, lv: 3 },
  betonwand: { n: 'Betonmauer', i: '⬛', slot: 'wall', cost: { stein: 5 } },
  palisade: { n: 'Palisade', i: '🪵', slot: 'wall', cost: { holz: 4 } },
  rolltor: { n: 'Garagentor', i: '🚧', slot: 'wall', cost: { schrott: 5 } },
  parkett: { n: 'Parkett', i: '🟧', slot: 'floor', cost: { holz: 3 } },
  fliesen: { n: 'Fliesen', i: '🏁', slot: 'floor', cost: { stein: 2 } },
  auslegware: { n: 'Teppichboden', i: '🟥', slot: 'floor', cost: { geld: 8 } },
  beton: { n: 'Betonboden', i: '⬛', slot: 'floor', cost: { stein: 1 } },
  ziegeldach: { n: 'Ziegeldach', i: '🟥', slot: 'roof', cost: { stein: 3, holz: 1 } },
  holzdach: { n: 'Schindeldach', i: '🟫', slot: 'roof', cost: { holz: 3 } },
  flachdach: { n: 'Flachdach', i: '⬜', slot: 'roof', cost: { stein: 2, holz: 1 } },
  schraege: { n: 'Schrägdach rot', i: '🔺', slot: 'roof', cost: { stein: 3, holz: 2 } },
  schraegholz: { n: 'Schrägdach Holz', i: '🔺', slot: 'roof', cost: { holz: 4 } },
  pfeiler: { n: 'Pfeiler', i: '🏛️', slot: 'obj', cost: { stein: 2 } },
  tresen: { n: 'Theke', i: '🍺', slot: 'obj', cost: { holz: 6, geld: 30 } },
});

// Reiter im Baumenü
export const CATS = {
  '🧱 Wände': 'wand putz_wand ziegel_wand block_wand blech_wand mauer betonwand glas palisade rolltor',
  '🚪 Fenster & Tür': 'fenster tuer putz_fenster putz_tuer ziegel_fenster ziegel_tuer block_fenster block_tuer blech_fenster blech_tuer',
  '🏠 Dach & Boden': 'dach ziegeldach holzdach flachdach schraege schraegholz boden parkett fliesen auslegware beton veranda',
  '🏚️ Gebäude': 'pfeiler tresen schuppen trailer',
  '🚧 Zaun & Weg': 'zaun lattenzaun draht hecke gelaender tor rasen kies platten',
  '🌼 Garten': 'baum tanne busch blumen tomaten felsen reifen zwerg flamingo brunnen briefkasten laterne lichterkette fahne',
  '🛋️ Chillen': 'sofa stuhl picknick grill tonne schirm pool whirlpool trampolin huette schuessel bierkiste wrack dixi',
  '💰 Geschäft': 'hanf pilzkiste brenner bude miet',
};
export const PAINTS = ['#8fc7d9', '#e9e4d4', '#f0c26b', '#d98a8a', '#c9d98f', '#b9a6c9', '#e86a8f', '#3c4048'];

const C = PLOT.cell;
// Bauflächen: das Grundstück zum Kaufen und dein Vorgarten
export const AREAS = [{ x: PLOT.x, z: PLOT.z, nx: PLOT.n, nz: PLOT.n }, { x: 12.5, z: 29.5, nx: 8, nz: 5 }];
export const BIG = { trailer: [4, 2], miet: [4, 2] };
export const size = (t, r) => { const [w, h] = BIG[t] || [1, 1]; return r % 2 ? [h, w] : [w, h]; };
export const centre = p => { const [w, h] = size(p.t, p.r), A = AREAS[p.a || 0]; return [A.x + (p.i + w / 2) * C, A.z + (p.j + h / 2) * C]; };
export const keys = p => {
  const [w, h] = size(p.t, p.r), slot = PIECES[p.t].slot, out = [], g = p.a || 0;
  for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) out.push(`${g}${slot}:${p.i + a}:${p.j + b}${slot === 'wall' ? ':' + p.r : ''}`);
  // Eine Wand auf der gemeinsamen Kante zweier Felder gibt es nur einmal
  if (slot === 'wall') {
    const [di, dj] = [[0, -1], [-1, 0], [0, 1], [1, 0]][p.r];
    out.push(`${g}wall:${p.i + di}:${p.j + dj}:${(p.r + 2) % 4}`);
  }
  return out;
};
export const inside = p => { const [w, h] = size(p.t, p.r), A = AREAS[p.a || 0]; return p.i >= 0 && p.j >= 0 && p.i + w <= A.nx && p.j + h <= A.nz; };

// Baut ein Teil um den Nullpunkt, dreht es und setzt es an seinen Platz
function piece(p, paint, out, roofs) {
  const o = Chunk.blank(seeded(p.i + 7, p.j + 13));
  const b = o.b, h = C / 2;
  const wall = (x, y, w, hh, color, block = true) => {
    b.add('box', x, y + hh / 2, -h, w, hh, 0.18, color);
    if (block) o.boxes.push([x - w / 2, -h - 0.12, x + w / 2, -h + 0.12]);
  };
  switch (p.t) {
    case 'boden': for (let k = 0; k < 5; k++) b.add('box', -h + C / 10 + k * C / 5, 0.04, 0, C / 5 - 0.03, 0.08, C - 0.02, k % 2 ? '#a9804f' : '#b98d58'); break;
    case 'wand': wall(0, 0, C, 2.6, '#a9804f'); for (const x of [-0.8, 0, 0.8]) b.add('box', x, 1.3, -h, 0.05, 2.6, 0.2, '#86623c'); break;
    case 'fenster':
      wall(0, 0, C, 1.0, '#a9804f'); wall(0, 2.0, C, 0.6, '#a9804f', false);
      wall(-0.95, 1.0, 0.6, 1.0, '#a9804f', false); wall(0.95, 1.0, 0.6, 1.0, '#a9804f', false);
      b.add('box', 0, 1.5, -h, 0.06, 1.0, 0.2, '#f4f1e6').add('box', 0, 1.5, -h, 1.3, 0.06, 0.2, '#f4f1e6'); break;
    case 'tuer': wall(-0.95, 0, 0.6, 2.6, '#a9804f'); wall(0.95, 0, 0.6, 2.6, '#a9804f'); wall(0, 2.2, 1.3, 0.4, '#86623c', false); break;
    case 'mauer': wall(0, 0, C, 2.4, '#9a958a'); for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) b.add('box', -0.83 + x * 0.83 + (y % 2) * 0.2 - 0.1, 0.25 + y * 0.48, -h, 0.7, 0.4, 0.22, (x + y) % 2 ? '#8b857a' : '#a8a296'); break;
    case 'zaun':
      for (let k = 0; k < 6; k++) b.add('box', -h + 0.2 + k * 0.42, 0.55, -h, 0.22, 1.1, 0.07, '#b79a6c', 0, 0, o.r.range(-0.08, 0.08));
      b.add('box', 0, 0.7, -h, C, 0.1, 0.1, '#86623c'); o.boxes.push([-h, -h - 0.1, h, -h + 0.1]); break;
    case 'dach': b.add('box', 0, 2.68, 0, C, 0.12, C, '#8d9499'); for (let k = 0; k < 6; k++) b.add('box', -h + 0.22 + k * 0.42, 2.76, 0, 0.13, 0.07, C, k === 3 ? '#96643f' : '#a7aeb3'); break;
    case 'sofa': o.sofa(0, 0, 1); break;
    case 'grill': o.grill(0, 0); break;
    case 'tonne': o.fire(0, 0); break;
    case 'dixi': o.toilet(0, -0.2); break;
    case 'zwerg': o.gnome(0, 0); o.circles.push([0, 0, 0.25]); break;
    case 'flamingo': o.flamingo(0, 0); break;
    case 'pool': DECO.pool(o, 0, 0); break;
    case 'schirm': DECO.parasol(o, 0, 0); break;
    case 'trampolin': DECO.trampoline(o, 0, 0); break;
    case 'huette': DECO.doghouse(o, 0, 0); break;
    case 'hanf': case 'pilzkiste': case 'brenner': grower(o, p); break;
    case 'trailer': o.trailer(0, 0, paint, 1, 9.6, true); break;
    default: if (!walls(o, p, h)) more(o, p, h, wall);
  }
  // Drehen (in 90°-Schritten) und verschieben
  const [cx, cz] = centre(p), a = p.r * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  const turn = (x, z) => [x * c + z * s, z * c - x * s];
  const target = PIECES[p.t].slot === 'roof' ? roofs : out.b;
  const move = (from, to) => {
    for (let i = 0; i < from.pos.length; i += 3) {
      const [x, z] = turn(from.pos[i], from.pos[i + 2]), [nx, nz] = turn(from.nor[i], from.nor[i + 2]);
      to.pos.push(x + cx, from.pos[i + 1], z + cz); to.nor.push(nx, from.nor[i + 1], nz);
      to.col.push(from.col[i], from.col[i + 1], from.col[i + 2]);
    }
  };
  move(b, target); move(o.d, target); move(o.glow, out.glow || target);
  for (const [m, x, y, z, s, rot] of o.nat) { const [nx, nz] = turn(x, z); out.nat?.push([m, nx + cx, y, nz + cz, s, rot + a]); }
  for (const t of o.tops) {
    const moved = { top: new Builder(), glow: new Builder() };
    move(t.top, moved.top); move(t.glow, moved.glow);
    if (out.tops) out.tops.push(moved); else { move(t.top, target); move(t.glow, target); }
  }
  for (const m of o.rooms) {
    const [ax, az] = turn(m.box[0], m.box[1]), [bx, bz] = turn(m.box[2], m.box[3]);
    const [dx, dz] = turn(m.door.x, m.door.z), [nx, nz] = turn(m.door.dx, m.door.dz);
    if (out.rooms) out.rooms.push({ own: true, door: { x: dx + cx, z: dz + cz, dx: nx, dz: nz }, box: [Math.min(ax, bx) + cx, Math.min(az, bz) + cz, Math.max(ax, bx) + cx, Math.max(az, bz) + cz], top: out.tops.length - 1 });
  }
  for (const [x1, z1, x2, z2] of o.boxes) {
    const [ax, az] = turn(x1, z1), [bx, bz] = turn(x2, z2);
    out.boxes.push([Math.min(ax, bx) + cx, Math.min(az, bz) + cz, Math.max(ax, bx) + cx, Math.max(az, bz) + cz]);
  }
  for (const [x, z, r] of o.circles) { const [ax, az] = turn(x, z); out.circles.push([ax + cx, az + cz, r]); }
  for (const t of o.things) {
    const [ax, az] = turn(t.x, t.z);
    out.things.push({ ...t, x: ax + cx, z: az + cz, rot: a, yaw: t.yaw === undefined ? undefined : t.yaw + a, id: `bau:${t.type}:${p.a || 0}:${p.i}:${p.j}` });
  }
}

// Wände, Dächer und Böden aus Material
function walls(o, p, h) {
  const b = o.b, [m, kind] = p.t.split('_'), mat = MATS[m];
  const block = () => o.boxes.push([-h, -h - 0.12, h, -h + 0.12]);
  const seg = (x, y, w, hh, solid = true) => {
    b.add('box', x, y + hh / 2, -h, w, hh, 0.18, mat.c);
    if (solid) o.boxes.push([x - w / 2, -h - 0.12, x + w / 2, -h + 0.12]);
    const line = (lx, ly, lw, lh) => b.add('box', lx, ly, -h, lw, lh, 0.2, mat.l);
    if (mat.t === 'logs') for (let v = y + 0.3; v < y + hh; v += 0.32) line(x, v, w, 0.05);
    if (mat.t === 'ribs') for (let u = -w / 2 + 0.15; u < w / 2; u += 0.26) line(x + u, y + hh / 2, 0.07, hh);
    if (mat.t === 'brick') for (let v = y + 0.25, row = 0; v <= y + hh + 0.01; v += 0.25, row++) { line(x, Math.min(v, y + hh) - 0.015, w, 0.03); for (let u = -w / 2 + 0.25 + (row % 2) * 0.25; u < w / 2; u += 0.5) line(x + u, v - 0.14, 0.03, 0.22); }
  };
  if (mat && kind) {
    if (kind === 'wand') seg(0, 0, C, 2.6);
    else if (kind === 'fenster') { seg(0, 0, C, 1.0); seg(0, 2.0, C, 0.6, false); seg(-0.95, 1.0, 0.6, 1.0, false); seg(0.95, 1.0, 0.6, 1.0, false); b.add('box', 0, 1.5, -h, 0.06, 1.0, 0.2, '#f4f1e6').add('box', 0, 1.5, -h, 1.3, 0.06, 0.2, '#f4f1e6'); }
    else { seg(-0.95, 0, 0.6, 2.6); seg(0.95, 0, 0.6, 2.6); seg(0, 2.2, 1.3, 0.4, false); for (const x of [-0.68, 0.68]) b.add('box', x, 1.1, -h, 0.08, 2.2, 0.22, '#f4f1e6'); }
    return true;
  }
  const slope = Math.atan2(1.2, C), len = Math.hypot(C, 1.2);
  const roof = (c1, c2) => { b.add('box', 0, 2.68, 0, C, 0.12, C, c1); for (let k = 0; k < 6; k++) b.add('box', 0, 2.76, -h + 0.22 + k * 0.42, C, 0.06, 0.3, k % 2 ? c2 : c1); };
  const pitched = (c1, c2) => {
    b.add('box', 0, 3.22, 0, C, 0.12, len, c1, slope);
    for (let k = 0; k < 6; k++) { const z = -h + 0.22 + k * 0.42; b.add('box', 0, 3.31 - z * 1.2 / C, z, C, 0.05, 0.2, c2, slope); }
  };
  const tiles = (c1, c2, n) => { const s = C / n; b.add('box', 0, 0.04, 0, C, 0.08, C, c1); for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) if ((i + k) % 2) b.add('box', -h + s / 2 + i * s, 0.082, -h + s / 2 + k * s, s - 0.02, 0.01, s - 0.02, c2); };
  switch (p.t) {
    case 'glas': b.add('box', 0, 1.3, -h, C, 2.5, 0.06, '#9fd4e8'); for (const x of [-h + 0.04, 0, h - 0.04]) b.add('box', x, 1.3, -h, 0.08, 2.6, 0.14, '#33363c'); for (const y of [0.05, 2.57]) b.add('box', 0, y, -h, C, 0.1, 0.14, '#33363c'); block(); break;
    case 'betonwand': b.add('box', 0, 1.4, -h, C, 2.8, 0.3, '#8f9094').add('box', 0, 2.85, -h, C, 0.1, 0.38, '#70737a'); block(); break;
    case 'palisade': for (let k = 0; k < 8; k++) { const x = -h + 0.16 + k * 0.31; b.add('cyl', x, 1.1, -h, 0.29, 2.2, 0.29, k % 2 ? '#7a5030' : '#8a5a34').add('cone', x, 2.34, -h, 0.29, 0.3, 0.29, '#a8804f'); } block(); break;
    case 'rolltor': b.add('box', 0, 1.2, -h, C - 0.3, 2.4, 0.12, '#c6cbd0'); for (let y = 0.2; y < 2.4; y += 0.24) b.add('box', 0, y, -h, C - 0.3, 0.04, 0.16, '#8d9499'); for (const x of [-h + 0.08, h - 0.08]) b.add('box', x, 1.3, -h, 0.16, 2.6, 0.24, '#4a5058'); b.add('box', 0, 2.52, -h, C, 0.24, 0.26, '#4a5058'); block(); break;
    case 'parkett': for (let k = 0; k < 8; k++) b.add('box', -h + C / 16 + k * C / 8, 0.04, 0, C / 8 - 0.015, 0.08, C - 0.02, ['#c4965a', '#a87c44', '#b98a4e'][k % 3]); break;
    case 'fliesen': tiles('#e6e4de', '#8f969c', 4); break;
    case 'auslegware': b.add('box', 0, 0.04, 0, C, 0.08, C, '#9a3a40'); break;
    case 'beton': b.add('box', 0, 0.035, 0, C, 0.07, C, '#9b9ca0'); break;
    case 'ziegeldach': roof('#a8442f', '#c4593f'); break;
    case 'holzdach': roof('#6e4d33', '#86623c'); break;
    case 'flachdach': b.add('box', 0, 2.7, 0, C, 0.18, C, '#b4b2ac'); break;
    case 'schraege': pitched('#a8442f', '#8a3525'); break;
    case 'schraegholz': pitched('#6e4d33', '#543a26'); break;
    case 'pfeiler': b.add('box', 0, 0.1, 0, 0.6, 0.2, 0.6, '#8f9094').add('cyl', 0, 1.4, 0, 0.36, 2.4, 0.36, '#d8d4c8').add('box', 0, 2.62, 0, 0.6, 0.12, 0.6, '#8f9094'); o.circles.push([0, 0, 0.22]); break;
    case 'tresen': b.add('box', 0, 0.55, 0, 2.2, 1.1, 0.6, '#5a3a24').add('box', 0, 1.14, 0, 2.35, 0.08, 0.75, '#2a2c30'); for (let i = 0; i < 5; i++) b.add('cyl', -0.8 + i * 0.4, 1.34, -0.1, 0.11, 0.32, 0.11, i % 2 ? '#2f8f4a' : '#c98a2e'); o.boxes.push([-1.1, -0.32, 1.1, 0.32]); break;
    default: return false;
  }
  return true;
}

// Deko für Vorgarten und Grundstück
function more(o, p, h, wall) {
  const b = o.b, r = o.r, g = o.glow;
  const posts = (color, n, y, hh, w = 0.12) => { for (let k = 0; k < n; k++) b.add('box', -h + 0.1 + k * (C - 0.2) / (n - 1), y, -h, w, hh, 0.07, color); };
  const rail = (color, y) => b.add('box', 0, y, -h, C, 0.08, 0.08, color);
  const block = () => o.boxes.push([-h, -h - 0.12, h, -h + 0.12]);
  const soil = (w, d) => b.add('box', 0, 0.09, 0, w, 0.18, d, '#6e4d33').add('box', 0, 0.19, 0, w - 0.2, 0.04, d - 0.2, '#4a3424');
  switch (p.t) {
    case 'rasen': b.add('box', 0, 0.03, 0, C, 0.06, C, '#6fae3c'); for (let i = 0; i < 3; i++) o.grow('Grass_Common_Short', r.range(-1, 1), r.range(-1, 1), 0.28, 0); break;
    case 'kies': b.add('box', 0, 0.03, 0, C, 0.06, C, '#c2b496'); for (let i = 0; i < 26; i++) b.add('rock', r.range(-1.15, 1.15), 0.07, r.range(-1.15, 1.15), 0.14, 0.06, 0.14, r.pick(['#a39a86', '#d8d0bc', '#8a8270'])); break;
    case 'platten': b.add('box', 0, 0.02, 0, C, 0.04, C, '#8a8a70'); for (const x of [-0.62, 0.62]) for (const z of [-0.62, 0.62]) b.add('box', x, 0.06, z, 1.18, 0.05, 1.18, r.pick(['#c4c0b8', '#b4b0a8'])); break;
    case 'veranda': for (let k = 0; k < 6; k++) b.add('box', -h + C / 12 + k * C / 6, 0.2, 0, C / 6 - 0.03, 0.1, C, k % 2 ? '#a8855c' : '#b8956a'); for (const x of [-1, 1]) b.add('box', x, 0.08, 0, 0.12, 0.16, C, '#6e4d33'); break;
    case 'lattenzaun': posts('#f4f1e6', 7, 0.55, 1.05, 0.16); rail('#e4e0d4', 0.35); rail('#e4e0d4', 0.8); block(); break;
    case 'draht': posts('#9aa0a6', 3, 0.7, 1.4, 0.08); rail('#9aa0a6', 1.38); for (let k = 0; k < 10; k++) b.add('box', -h + 0.12 + k * 0.25, 0.7, -h, 0.015, 1.3, 0.015, '#8d9499', 0, 0, k % 2 ? 0.35 : -0.35); block(); break;
    case 'hecke': b.add('box', 0, 0.55, -h, C, 1.1, 0.55, '#3f7a30'); for (let k = 0; k < 14; k++) b.add('rock', r.range(-1.1, 1.1), r.range(0.7, 1.15), -h + r.range(-0.2, 0.2), 0.45, 0.4, 0.45, r.pick(['#4c8f35', '#5fa03f', '#3f7f38'])); block(); break;
    case 'gelaender': posts('#f1ede2', 5, 0.7, 0.9, 0.09); rail('#f1ede2', 1.15); block(); break;
    case 'tor': for (const x of [-0.95, 0.95]) { wall(x, 0, 0.55, 1.3, '#f4f1e6'); b.add('ball', x, 1.45, -h, 0.25, 0.25, 0.25, '#ffd21f'); } for (let k = 0; k < 4; k++) b.add('box', -0.62, 0.6, -h + 0.15 + k * 0.28, 0.07, 1.0, 0.16, '#e4e0d4'); break;
    case 'baum': case 'tanne': soil(1.1, 1.1); o.grow(p.t === 'baum' ? 'CommonTree_5' : 'Pine_1', 0, 0, p.t === 'baum' ? 0.75 : 0.65, 0.1); o.circles.push([0, 0, 0.35]); break;
    case 'busch': soil(1, 1); o.grow('Bush_Common_Flowers', 0, 0, 0.85, 0); o.circles.push([0, 0, 0.5]); break;
    case 'blumen': soil(2, 1.2); for (let i = 0; i < 6; i++) o.grow(i % 2 ? 'Flower_3_Group' : 'Flower_4_Group', -0.7 + (i % 3) * 0.7, i > 2 ? 0.3 : -0.3, 0.3, -0.15); break;
    case 'tomaten': soil(2, 1.3); for (let i = 0; i < 6; i++) { const x = -0.65 + (i % 3) * 0.65, z = i > 2 ? 0.32 : -0.32; b.add('cyl', x, 0.6, z, 0.04, 0.8, 0.04, '#c7ab7c').add('rock', x, 0.55, z, 0.4, 0.55, 0.4, '#4f9a3c'); for (let k = 0; k < 3; k++) b.add('ball', x + r.range(-0.18, 0.18), r.range(0.4, 0.75), z + 0.18, 0.11, 0.11, 0.11, '#e8402f'); } break;
    case 'felsen': o.grow('Rock_Medium_2', 0, 0, 0.5, 0.1); o.circles.push([0, 0, 0.8]); break;
    case 'reifen': o.tire(0, 0); b.add('rock', 0, 0.32, 0, 0.65, 0.45, 0.65, '#4f9a3c'); for (let i = 0; i < 5; i++) b.add('ball', r.range(-0.25, 0.25), 0.55, r.range(-0.25, 0.25), 0.14, 0.14, 0.14, r.pick(['#ff85b0', '#ffd23a', '#e8483a'])); break;
    case 'briefkasten': b.add('cyl', 0, 0.55, 0, 0.12, 1.1, 0.12, '#86623c').add('box', 0, 1.22, 0, 0.45, 0.34, 0.7, '#3f5a7a').add('box', 0.26, 1.4, 0.1, 0.04, 0.3, 0.14, '#d8342c'); o.circles.push([0, 0, 0.2]); break;
    case 'laterne': b.add('cyl', 0, 1.4, 0, 0.12, 2.8, 0.12, '#33363c').add('box', 0, 2.95, 0, 0.45, 0.08, 0.45, '#33363c'); g.add('box', 0, 2.75, 0, 0.32, 0.34, 0.32, '#fff0a0'); o.circles.push([0, 0, 0.15]); break;
    case 'lichterkette': for (const s of [-1.15, 1.15]) b.add('cyl', s, 1.35, 0, 0.09, 2.7, 0.09, '#555555'); for (let i = 0; i < 9; i++) { const k = i / 8; g.add('ball', -1.15 + k * 2.3, 2.65 - Math.sin(k * Math.PI) * 0.35, 0, 0.14, 0.18, 0.14, ['#ff4d4d', '#ffd23a', '#4dd2ff', '#7dff6a'][i % 4]); } break;
    case 'fahne': b.add('cyl', 0, 2.2, 0, 0.11, 4.4, 0.11, '#d8d8d8').add('ball', 0, 4.45, 0, 0.18, 0.18, 0.18, '#e0b21c').add('box', 0.72, 3.9, 0, 1.3, 0.8, 0.04, '#b3342a').add('box', 0.38, 4.1, 0, 0.55, 0.38, 0.06, '#2c4a8f'); o.circles.push([0, 0, 0.15]); break;
    case 'schuessel': b.add('cyl', 0, 0.6, 0, 0.12, 1.2, 0.12, '#777777').add('cyl', 0, 1.35, 0.1, 1.4, 0.1, 1.4, '#e8e8e8', 1.0).add('cyl', 0, 1.6, 0.45, 0.05, 0.7, 0.05, '#555555', 1.2); o.circles.push([0, 0, 0.4]); break;
    case 'stuhl': DECO.chair(o, 0, 0); break;
    case 'picknick': b.add('box', 0, 0.85, 0, 2, 0.09, 0.95, '#a8804f'); for (const s of [-0.75, 0.75]) b.add('box', 0, 0.5, s, 2, 0.08, 0.35, '#96704a'); for (const s of [-0.8, 0.8]) b.add('box', s, 0.42, 0, 0.1, 0.85, 1.6, '#6e4d33'); for (let i = 0; i < 3; i++) b.add('cyl', -0.5 + i * 0.45, 1.01, r.range(-0.2, 0.2), 0.12, 0.24, 0.12, '#c4392f'); o.boxes.push([-1, -0.9, 1, 0.9]); break;
    case 'bierkiste': DECO.crate(o, -0.4, 0); DECO.crate(o, 0.45, 0.3); break;
    case 'schuppen': o.solid(0, 0, 2.2, 2.1, 1.9, '#8a5a4a'); b.add('box', 0, 2.22, 0, 2.5, 0.1, 2.2, '#8d9499', 0.1).add('box', 0, 0.9, 0.97, 0.9, 1.8, 0.05, '#5a3a2a'); break;
    case 'wrack': b.add('box', 0, 0.55, 0, 2.4, 0.55, 1.3, '#8a5a3c', 0, 0, 0.05).add('box', -0.2, 1.05, 0, 1.2, 0.5, 1.22, '#96643f').add('box', -0.2, 1.08, 0, 1.24, 0.3, 1.26, '#2a3238'); for (const x of [-0.8, 0.8]) b.add('torus', x, 0.3, 0.7, 0.7, 0.7, 0.9, '#1c1d20'); o.boxes.push([-1.2, -0.7, 1.2, 0.7]); break;
    case 'brunnen': b.add('cyl', 0, 0.25, 0, 2, 0.5, 2, '#a8a296').add('cyl', 0, 0.5, 0, 1.7, 0.04, 1.7, '#4fb0d0').add('cyl', 0, 0.9, 0, 0.3, 0.8, 0.3, '#b8b2a6').add('cyl', 0, 1.3, 0, 0.9, 0.14, 0.9, '#a8a296'); for (let i = 0; i < 8; i++) b.add('ball', Math.cos(i * 0.785) * 0.4, 1.15, Math.sin(i * 0.785) * 0.4, 0.1, 0.3, 0.1, '#bfe6f4'); o.circles.push([0, 0, 1]); break;
    case 'whirlpool': b.add('cyl', 0, 0.4, 0, 2.3, 0.8, 2.3, '#8a6a48').add('cyl', 0, 0.82, 0, 2.35, 0.08, 2.35, '#e8e4da').add('cyl', 0, 0.85, 0, 1.95, 0.05, 1.95, '#5fc4d8'); for (let i = 0; i < 9; i++) b.add('ball', r.range(-0.7, 0.7), 0.9, r.range(-0.7, 0.7), 0.16, 0.12, 0.16, '#e8fbff'); o.circles.push([0, 0, 1.15]); break;
    case 'bude': o.solid(0, -0.4, 2.3, 1.1, 0.8, '#8a6a48'); for (const x of [-1.1, 1.1]) b.add('cyl', x, 1.4, 0.05, 0.1, 2.8, 0.1, '#6e4d33'); for (let i = 0; i < 6; i++) b.add('box', -1.0 + i * 0.4, 2.85, -0.2, 0.4, 0.08, 1.7, i % 2 ? '#c4392f' : '#f4f1e6', 0.12); for (let i = 0; i < 6; i++) b.add('cyl', -0.9 + i * 0.36, 1.27, -0.4, 0.16, 0.34, 0.16, '#e8a22a'); break;
    case 'miet': o.trailer(0, 0, r.pick(['#c8d3b8', '#d8b0a0', '#b9c8cc']), 1, 9.4, false); o.things.length = 0; break;
  }
}

// Anbau und Brennerei. p.g: undefined = leer, >0 läuft noch, 0 = fertig
export const GROW = {
  hanf: { time: 150, need: 'samen', n: 1, out: 'tuete', yield: 3, start: 'Anpflanzen' },
  pilzkiste: { time: 120, need: 'sporen', n: 1, out: 'pilz', yield: 3, start: 'Ansetzen' },
  brenner: { time: 90, need: 'zucker', n: 2, out: 'schnaps', yield: 3, start: 'Brennen' },
};
export const stage = p => p.g === undefined ? 0 : p.g <= 0 ? 3 : p.g > GROW[p.t].time / 2 ? 1 : 2;
function grower(o, p) {
  const b = o.b, s = stage(p), r = o.r;
  if (p.t === 'hanf') {
    b.add('cyl', 0, 0.3, 0, 0.9, 0.6, 0.9, '#a8542f').add('cyl', 0, 0.6, 0, 1.0, 0.1, 1.0, '#8a4224').add('cyl', 0, 0.63, 0, 0.82, 0.06, 0.82, '#4a3424');
    const h = [0, 0.45, 1.0, 1.6][s];
    if (s) {
      b.add('cyl', 0, 0.65 + h / 2, 0, 0.08, h, 0.08, '#4f7a2f');
      for (let k = 0; k < s * 6; k++) { const a = k * 2.4, y = 0.75 + h * (k / (s * 6)), w = 0.65 * (1 - k / (s * 9)); b.add('cone', Math.cos(a) * w * 0.4, y, Math.sin(a) * w * 0.4, 0.14, w, 0.05, k % 2 ? '#3f9a3a' : '#56b045', Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); }
      if (s === 3) for (let k = 0; k < 7; k++) b.add('rock', r.range(-0.22, 0.22), 0.9 + k * 0.22, r.range(-0.22, 0.22), 0.2, 0.28, 0.2, '#a9c86a');
    }
    o.circles.push([0, 0, 0.45]);
  } else if (p.t === 'pilzkiste') {
    b.add('box', 0, 0.25, 0, 1.5, 0.5, 1.0, '#8a6a48').add('box', 0, 0.52, 0, 1.36, 0.05, 0.86, '#3f2f20');
    for (let k = 0; k < [0, 5, 9, 12][s]; k++) { const x = -0.55 + (k % 4) * 0.36, z = -0.28 + (k / 4 | 0) * 0.28, h = [0, 0.1, 0.2, 0.32][s]; b.add('cyl', x, 0.54 + h / 2, z, 0.07, h, 0.07, '#e8e0cc').add('ball', x, 0.54 + h, z, h, h * 0.7, h, k % 3 ? '#c4392f' : '#a9702f'); }
    o.circles.push([0, 0, 0.7]);
  } else {
    b.add('cyl', -0.35, 0.75, 0, 0.9, 1.0, 0.9, '#c07a3a').add('ball', -0.35, 1.25, 0, 0.9, 0.55, 0.9, '#c07a3a').add('cyl', -0.35, 1.65, 0, 0.12, 0.35, 0.12, '#9a5a28')
      .add('box', 0.05, 1.8, 0, 0.85, 0.09, 0.09, '#9a5a28').add('cyl', 0.5, 0.45, 0, 0.6, 0.9, 0.6, '#6a5238').add('torus', 0.5, 1.45, 0, 0.45, 0.45, 1.6, '#c07a3a', 1.57).add('cyl', 0.5, 1.2, 0, 0.07, 0.7, 0.07, '#9a5a28');
    for (const x of [-0.65, -0.05]) b.add('box', x, 0.12, 0, 0.14, 0.24, 0.8, '#4a4a4a');
    if (s === 1 || s === 2) o.glow.add('cone', -0.35, 0.22, 0.2, 0.3, 0.35, 0.3, '#ff8a1f').add('cone', -0.2, 0.18, 0.1, 0.2, 0.25, 0.2, '#ffd23a');
    if (s === 3) for (let k = 0; k < 3; k++) b.add('cyl', 0.15 + k * 0.28, 0.2, 0.55, 0.2, 0.4, 0.2, '#d9e8ee').add('cyl', 0.15 + k * 0.28, 0.46, 0.55, 0.08, 0.12, 0.08, '#c4392f');
    o.circles.push([-0.35, 0, 0.55], [0.5, 0, 0.35]);
  }
  o.thing('grow', 0, 0, 1.7, { p });
}

export class Plot {
  constructor(scene, world) {
    this.scene = scene; this.group = new THREE.Group(); this.roof = null; this.ghost = null; this.ghostKey = '';
    this.data = world.extra; scene.add(this.group);
    this.ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
  }
  rebuild(list, paint) {
    this.group.traverse(o => o.isInstancedMesh ? o.dispose() : o.geometry?.dispose()); this.group.clear();
    const out = { b: new Builder(), glow: new Builder(), tops: [], rooms: [], nat: [], boxes: [], circles: [], things: [] }, roofs = new Builder();
    for (const p of list) if (PIECES[p.t]) piece(p, paint, out, roofs);
    this.roof = roofs.mesh(MAT);
    const tops = out.tops.map(t => { const g = new THREE.Group(); g.add(t.top.mesh(), t.glow.mesh(GLOW, false, false)); this.group.add(g); return g; });
    this.group.add(out.b.mesh(), out.glow.mesh(GLOW, false, false), this.roof);
    Object.assign(this.data, { boxes: out.boxes, circles: out.circles, things: out.things, rooms: out.rooms.map(m => ({ ...m, top: tops[m.top] })) });
    if (out.nat.length) plant(out.nat, this.group);
    this.roofCells = new Set(list.filter(p => PIECES[p.t]?.slot === 'roof').map(p => (p.a || 0) + ':' + p.i + ':' + p.j));
  }
  // Dach ausblenden, wenn man darunter steht
  update(x, z) {
    if (!this.roof) return;
    let under = false;
    AREAS.forEach((A, g) => {
      const i = Math.floor((x - A.x) / C), j = Math.floor((z - A.z) / C);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) under ||= this.roofCells.has(g + ':' + (i + a) + ':' + (j + b));
    });
    this.roof.visible = !under;
  }
  // Rand der Baufläche, nur im Baumodus
  outline(g) {
    if (this.edge) { this.scene.remove(this.edge); this.edge.geometry.dispose(); this.edge = null; }
    if (g === null) return;
    const A = AREAS[g], w = A.nx * C, d = A.nz * C, pts = [[0, 0], [w, 0], [w, d], [0, d]].map(([x, z]) => new THREE.Vector3(A.x + x, 0.12, A.z + z));
    this.edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ffd21f' })); this.scene.add(this.edge);
  }
  preview(p, ok) {
    const key = p ? `${p.t}:${p.i}:${p.j}:${p.r}:${ok}` : '';
    if (key === this.ghostKey) return;
    this.ghostKey = key;
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost.geometry.dispose(); this.ghost = null; }
    if (!p) return;
    const out = { b: new Builder(), boxes: [], circles: [], things: [] };
    piece(p, '#ffffff', out, out.b);
    this.ghostMat.color.set(ok ? '#4dff6a' : '#ff4d4d');
    this.ghost = out.b.mesh(this.ghostMat, false, false); this.scene.add(this.ghost);
  }
}
