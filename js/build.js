// Eigenes Grundstück: Bauen wie in einem Survival-Spiel
import * as THREE from 'three';
import { Chunk, PLOT, GLOW } from './world.js';
import { Builder, seeded, MAT } from './util.js';
import { DECO } from './deco.js';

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
};
export const PAINTS = ['#8fc7d9', '#e9e4d4', '#f0c26b', '#d98a8a', '#c9d98f', '#b9a6c9', '#e86a8f', '#3c4048'];
export const START_BUILD = [{ t: 'trailer', i: 6, j: 3, r: 0 }];

const C = PLOT.cell;
const size = (t, r) => t !== 'trailer' ? [1, 1] : r % 2 ? [2, 4] : [4, 2];
const centre = p => { const [w, h] = size(p.t, p.r); return [PLOT.x + (p.i + w / 2) * C, PLOT.z + (p.j + h / 2) * C]; };
export const keys = p => {
  const [w, h] = size(p.t, p.r), slot = PIECES[p.t].slot, out = [];
  for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) out.push(`${slot}:${p.i + a}:${p.j + b}${slot === 'wall' ? ':' + p.r : ''}`);
  // Eine Wand auf der gemeinsamen Kante zweier Felder gibt es nur einmal
  if (slot === 'wall') {
    const [di, dj] = [[0, -1], [-1, 0], [0, 1], [1, 0]][p.r];
    out.push(`wall:${p.i + di}:${p.j + dj}:${(p.r + 2) % 4}`);
  }
  return out;
};
export const inside = p => { const [w, h] = size(p.t, p.r); return p.i >= 0 && p.j >= 0 && p.i + w <= PLOT.n && p.j + h <= PLOT.n; };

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
    out.things.push({ ...t, x: ax + cx, z: az + cz, rot: a, yaw: t.yaw === undefined ? undefined : t.yaw + a, id: `bau:${t.type}:${p.i}:${p.j}` });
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
    this.group.traverse(o => o.geometry && o.geometry.dispose()); this.group.clear();
    const out = { b: new Builder(), glow: new Builder(), tops: [], rooms: [], boxes: [], circles: [], things: [] }, roofs = new Builder();
    for (const p of list) if (PIECES[p.t]) piece(p, paint, out, roofs);
    this.roof = roofs.mesh(MAT);
    const tops = out.tops.map(t => { const g = new THREE.Group(); g.add(t.top.mesh(), t.glow.mesh(GLOW, false, false)); this.group.add(g); return g; });
    this.group.add(out.b.mesh(), out.glow.mesh(GLOW, false, false), this.roof);
    Object.assign(this.data, { boxes: out.boxes, circles: out.circles, things: out.things, rooms: out.rooms.map(m => ({ ...m, top: tops[m.top] })) });
    this.roofCells = new Set(list.filter(p => p.t === 'dach').map(p => p.i + ':' + p.j));
  }
  // Dach ausblenden, wenn man darunter steht
  update(x, z) {
    if (!this.roof) return;
    const i = Math.floor((x - PLOT.x) / C), j = Math.floor((z - PLOT.z) / C);
    let under = false;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) under ||= this.roofCells.has((i + a) + ':' + (j + b));
    this.roof.visible = !under;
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
