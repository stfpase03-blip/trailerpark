// Figuren: EIN durchgehender Körper (weich verschmolzene Formen) an einem Skelett
import * as THREE from 'three';
import { pick, rnd, soft } from './util.js';
import { applyConsume, restore, endConsume } from './consume.js';

const SKIN = ['#f2c29b', '#e0a57a', '#c98a5e', '#a86d47', '#7d4e32', '#f5cdb0', '#eaa98c'];
const SHIRT = ['#f2f0e6', '#e8e4d0', '#d8442f', '#2f7fd8', '#8a4fc2', '#f2b01e', '#3f9b55', '#ee6fa8', '#333a42'];
const PANTS = ['#3d5a80', '#2b2b33', '#6b6f57', '#8d5a3b', '#777f8a', '#b23b6b', '#1f3b2f'];
const HAIR = ['#2a1a10', '#5a3618', '#c9a24a', '#b4552d', '#8c8c8c', '#141414', '#e24fa0'];
const SHOE = ['#e86a8f', '#3b3b3b', '#2e8b6d', '#f0ead6', '#c4392f'];
export const NAMES = ['Kevin', 'Schantall', 'Ronny', 'Mandy', 'Uwe', 'Jacqueline', 'Dieter', 'Cindy', 'Horst', 'Peggy', 'Maik', 'Sabrina', 'Günni', 'Biggi', 'Manni', 'Doreen', 'Enrico', 'Uschi', 'Bernd', 'Chantal'];

export function randomLook() {
  return {
    skin: pick(SKIN), shirt: pick(SHIRT), pants: pick(PANTS), hair: pick(HAIR), shoe: pick(SHOE),
    build: pick(['normal', 'normal', 'belly', 'belly', 'slim', 'wide']),
    style: pick(['bald', 'short', 'mullet', 'cap', 'curlers', 'mohawk', 'bun', 'hat']),
    stain: Math.random() < 0.4, stripes: Math.random() < 0.25,
    shorts: Math.random() < 0.45, tank: Math.random() < 0.4, shades: Math.random() < 0.12, beard: Math.random() < 0.25,
  };
}

// ---------- Form-Werkzeug: weiche Kapseln -> geschlossene Oberfläche ----------
// Kapsel: [ax,ay,az, bx,by,bz, radiusA, radiusB, knochen, bereich]
function capsule(c, x, y, z) {
  const bx = c[3] - c[0], by = c[4] - c[1], bz = c[5] - c[2];
  const l = bx * bx + by * by + bz * bz;
  let t = l ? ((x - c[0]) * bx + (y - c[1]) * by + (z - c[2]) * bz) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = x - c[0] - bx * t, dy = y - c[1] - by * t, dz = z - c[2] - bz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (c[6] + (c[7] - c[6]) * t);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// "Surface Nets": macht aus den Kapseln ein glattes Dreiecksnetz
function surface(groups, cell, k) {
  const all = groups.flat();
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const c of all) for (let i = 0; i < 3; i++) {
    const r = Math.max(c[6], c[7]) + cell * 2;
    min[i] = Math.min(min[i], c[i] - r, c[i + 3] - r); max[i] = Math.max(max[i], c[i] + r, c[i + 3] + r);
  }
  const [nx, ny, nz] = min.map((m, i) => Math.ceil((max[i] - m) / cell) + 1);
  const dist = (x, y, z) => {
    let d = 1e9;
    for (const g of groups) {
      let e = 1e9;
      for (const c of g) e = smin(e, capsule(c, x, y, z), k);
      d = smin(d, e, g.k ?? k);
    }
    return d;
  };
  const val = new Float32Array(nx * ny * nz), id = (i, j, l) => i + nx * (j + ny * l);
  for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    val[id(i, j, l)] = dist(min[0] + i * cell, min[1] + j * cell, min[2] + l * cell);
  const vert = new Int32Array(nx * ny * nz).fill(-1), pos = [];
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let e = 0; e < 8; e++) for (const bit of [1, 2, 4]) {
      if (e & bit) continue;
      const f = e | bit, a = val[id(i + (e & 1), j + (e >> 1 & 1), l + (e >> 2))], b = val[id(i + (f & 1), j + (f >> 1 & 1), l + (f >> 2))];
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      sx += (e & 1) + ((f & 1) - (e & 1)) * t; sy += (e >> 1 & 1) + ((f >> 1 & 1) - (e >> 1 & 1)) * t; sz += (e >> 2) + ((f >> 2) - (e >> 2)) * t; n++;
    }
    if (!n) continue;
    vert[id(i, j, l)] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (l + sz / n) * cell);
  }
  const tri = [], step = [1, nx, nx * ny];
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = id(i, j, l);
    for (let a = 0; a < 3; a++) {
      const inside = val[o] < 0;
      if (inside === val[o + step[a]] < 0) continue;
      const u = step[(a + 1) % 3], v = step[(a + 2) % 3];
      const q = [vert[o - u - v], vert[o - v], vert[o], vert[o - u]];
      if (!inside) q.reverse();
      tri.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const normal = [];
  for (let p = 0; p < pos.length; p += 3) {
    const [x, y, z] = pos.slice(p, p + 3), h = cell * 0.5;
    const n = new THREE.Vector3(dist(x + h, y, z) - dist(x - h, y, z), dist(x, y + h, z) - dist(x, y - h, z), dist(x, y, z + h) - dist(x, y, z - h)).normalize();
    normal.push(n.x, n.y, n.z);
  }
  return { pos, normal, tri, all };
}

// ---------- Skelett und Animationen (Quaternius, CC0) ----------
const url = f => new URL('../anims/' + f, import.meta.url);
const [SKEL, BIN] = await Promise.all([
  fetch(url('skeleton.json')).then(r => r.json()),
  fetch(url('clips.bin')).then(r => r.arrayBuffer()).then(b => new Int16Array(b)),
]);
// Comic-Proportionen: kürzere Beine und Arme als beim Original-Mannequin
const SHORT = { calf_l: 0.82, calf_r: 0.82, foot_l: 0.82, foot_r: 0.82, lowerarm_l: 0.93, lowerarm_r: 0.93, hand_l: 0.93, hand_r: 0.93, spine_02: 0.93, spine_03: 0.93 };
const HIP = 0.84;          // Hüfthöhe im Verhältnis zum Original
const SIZE = 1.12;         // Gesamtgröße passend zur Spielwelt

function makeBones() {
  const bones = SKEL.bones.map(b => {
    const o = new THREE.Bone(); o.name = b.n;
    o.position.fromArray(b.t).multiplyScalar(SHORT[b.n] || 1);
    if (b.n === 'pelvis') o.position.multiplyScalar(HIP);
    if (b.n.startsWith('thigh')) o.position.x *= 1.55; // breiterer Stand, sonst verschmelzen die Beine
    o.quaternion.fromArray(b.q); return o;
  });
  SKEL.bones.forEach((b, i) => b.p >= 0 && bones[b.p].add(bones[i]));
  return bones;
}

const UPPER = /^(spine|neck|Head|clavicle|upperarm|lowerarm|hand)/;
const CLIPS = {}, TOP = {};
for (const c of SKEL.clips) {
  const times = Float32Array.from({ length: c.f }, (_, i) => c.d * i / (c.f - 1)), tracks = [];
  let o = c.o;
  for (const b of SKEL.bones.slice(1)) {
    const v = new Float32Array(c.f * 4);
    for (let i = 0; i < v.length; i++) v[i] = BIN[o++] / 32767;
    tracks.push(new THREE.QuaternionKeyframeTrack(b.n + '.quaternion', times, v));
  }
  const p = new Float32Array(c.f * 3);
  for (let i = 0; i < p.length; i++) p[i] = BIN[o++] / 10000 * HIP;
  tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', times, p));
  CLIPS[c.n] = new THREE.AnimationClip(c.n, c.d, tracks);
  TOP[c.n] = new THREE.AnimationClip(c.n + '_oben', c.d, tracks.filter(t => UPPER.test(t.name)));
}

// Gelenkpositionen in der Grundhaltung: daraus entsteht der Körper
const JOINT = (() => {
  const bones = makeBones(); bones[0].updateMatrixWorld(true);
  return Object.fromEntries(bones.map((b, i) => [b.name, { i, p: b.getWorldPosition(new THREE.Vector3()), q: b.getWorldQuaternion(new THREE.Quaternion()) }]));
})();

function bodyShapes(build) {
  const female = build.startsWith('f_'), size = female ? build.slice(2) : build;
  const w = { slim: 0.86, normal: 1, belly: 1.08, wide: 1.22 }[size] * (female ? 0.86 : 1);
  const th = (size === 'slim' ? 0.9 : size === 'wide' ? 1.14 : 1) * (female ? 0.88 : 1);
  const J = n => JOINT[n].p.toArray();
  const mix = (a, b, t) => JOINT[a].p.clone().lerp(JOINT[b].p, t).toArray();
  const off = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];
  const c = (a, b, ra, rb, bone, part) => [...a, ...b, ra, rb, JOINT[bone].i, part];
  const torso = [
    c(off(J('pelvis'), 0, -0.02, 0), J('spine_01'), 0.165 * w, 0.15 * w, 'pelvis', 'waist'),
    c(J('spine_01'), J('spine_02'), 0.15 * w, 0.165 * w, 'spine_01', 'torso'),
    c(J('spine_02'), J('spine_03'), 0.165 * w, 0.19 * w, 'spine_02', 'torso'),
    c(off(J('spine_03'), 0, 0.02, 0), off(J('spine_03'), 0, 0.11, 0), 0.19 * w, 0.14 * w, 'spine_03', 'torso'),
    c(J('neck_01'), off(J('Head'), 0, 0.05, 0), 0.085, 0.08, 'neck_01', 'neck'),
  ];
  for (const s of ['l', 'r']) torso.push(c(J('spine_03'), J('upperarm_' + s), female ? 0.092 : 0.12, 0.09 * th, 'clavicle_' + s, 'shoulder'));
  if (female) { // schmalere Taille, breitere Hüfte, leicht gewölbter Oberkörper
    torso[1] = c(J('spine_01'), J('spine_02'), 0.128 * w, 0.132 * w, 'spine_01', 'torso');
    torso.push(c(off(J('pelvis'), -0.085, -0.02, -0.01), off(J('pelvis'), 0.085, -0.02, -0.01), 0.14 * w, 0.14 * w, 'pelvis', 'waist'));
    torso.push(c(off(J('spine_03'), -0.06, -0.035, 0.085), off(J('spine_03'), 0.06, -0.035, 0.085), 0.092, 0.092, 'spine_03', 'torso'));
  }
  if (size === 'belly' || size === 'wide') torso.push(c(off(J('spine_01'), 0, 0.06, 0.08), off(J('spine_01'), 0, 0.02, 0.09), 0.17 * w, 0.165 * w, 'spine_01', 'torso'));
  const groups = [torso];
  for (const s of ['l', 'r']) {
    const U = 'upperarm_' + s, L = 'lowerarm_' + s, H = 'hand_' + s;
    const dir = JOINT[H].p.clone().sub(JOINT[L].p).normalize();
    const along = d => JOINT[H].p.clone().addScaledVector(dir, d).toArray();
    const arm = [
      c(J(U), mix(U, L, 0.45), 0.09 * th, 0.074 * th, U, 'upperTop'),
      c(mix(U, L, 0.45), J(L), 0.072 * th, 0.06 * th, U, 'upper'),
      c(J(L), J(H), 0.064 * th, 0.047 * th, L, 'fore'),
      c(along(0.04), along(0.1), 0.066, 0.058, H, 'hand'),
      c(off(along(0.03), 0, 0, 0.04), off(along(0.07), 0, -0.01, 0.085), 0.027, 0.024, H, 'hand'),
    ];
    arm.k = 0.035;
    const leg = [
      c(J('thigh_' + s), J('calf_' + s), 0.098 * th, 0.07 * th, 'thigh_' + s, 'thigh'),
      c(J('calf_' + s), J('foot_' + s), 0.077 * th, 0.055 * th, 'calf_' + s, 'shin'),
      c(off(J('foot_' + s), 0, -0.02, 0), off(J('ball_' + s), 0, 0.035, 0.02), 0.07, 0.06, 'foot_' + s, 'shoe'),
      c(off(J('ball_' + s), 0, 0.035, 0.02), off(J('ball_' + s), 0, 0.03, 0.08), 0.06, 0.052, 'ball_' + s, 'shoe'),
    ];
    leg.k = 0.028;
    groups.push(arm, leg);
  }
  return groups;
}

const cache = new Map();
const Y = n => JOINT[n].p.y;
const SEAM = { waist: Y('pelvis') + 0.07, ankle: Y('foot_l') + 0.09, knee: Y('calf_l') + 0.02, neck: Y('neck_01') + 0.01, sole: 0.035, shoe: Y('foot_l') + 0.035, stripe: 1 / 14 };
const ARM = ['l', 'r'].map(s => {
  const a = JOINT['upperarm_' + s].p, dir = JOINT['lowerarm_' + s].p.clone().sub(a).normalize();
  return { a, dir, end: a.distanceTo(JOINT['lowerarm_' + s].p), hand: 'hand_' + s };
});

// Schneidet Dreiecke an einer Ebene auf, damit Kleidungskanten sauber werden
function slice(m, nx, ny, nz, d, where) {
  const { pos, normal, tri } = m, out = [], mid = new Map();
  const side = i => nx * pos[i * 3] + ny * pos[i * 3 + 1] + nz * pos[i * 3 + 2] - d;
  const cut = (a, b) => {
    const key = a < b ? a + ':' + b : b + ':' + a;
    if (mid.has(key)) return mid.get(key);
    const t = side(a) / (side(a) - side(b)), i = pos.length / 3;
    for (let k = 0; k < 3; k++) {
      pos.push(pos[a * 3 + k] + (pos[b * 3 + k] - pos[a * 3 + k]) * t);
      normal.push(normal[a * 3 + k] + (normal[b * 3 + k] - normal[a * 3 + k]) * t);
    }
    mid.set(key, i); return i;
  };
  for (let f = 0; f < tri.length; f += 3) {
    const v = [tri[f], tri[f + 1], tri[f + 2]], up = v.map(i => side(i) > 0);
    if (up[0] === up[1] && up[1] === up[2] || where && !where((pos[v[0] * 3] + pos[v[1] * 3] + pos[v[2] * 3]) / 3, (pos[v[0] * 3 + 1] + pos[v[1] * 3 + 1] + pos[v[2] * 3 + 1]) / 3, (pos[v[0] * 3 + 2] + pos[v[1] * 3 + 2] + pos[v[2] * 3 + 2]) / 3)) { out.push(...v); continue; }
    const k = up[0] === up[1] ? 2 : up[0] === up[2] ? 1 : 0; // die einzelne Ecke
    const a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3], ab = cut(a, b), ac = cut(a, c);
    out.push(a, ab, ac, ab, b, c, ab, c, ac);
  }
  m.tri = out;
}

// Jede Farbkante braucht einen echten Schnitt durchs Netz, sonst wird sie zackig
const G = 0.07, LEGX = Math.abs(JOINT.thigh_l.p.x) + 0.045;
const WRIST = r => JOINT[r.hand].p.clone().sub(r.a).dot(r.dir) - 0.015;
const PRINT = [Y('spine_02') - 0.01, Y('spine_02') + 0.11], BOOT = SEAM.knee * 0.62;
const TANKY = Y('spine_03') + 0.02, VX = 0.215, STAIN = { x: 0.06, y: Y('spine_02') };
// Unterhemd, Fleck und Weste sind gleich im Grundkörper geschnitten (tragen auch die Nachbarn, so ruckelt nichts)
const variant = l => (l.vest ? 'v' : '') + (l.sleeves === 'long' ? 'l' : '') + (l.boots ? 'b' : '') + (l.print ? 'p' : '') + (l.tie ? 't' : '') + (l.legStripe ? 's' : '') + (l.pattern === 'karo' || l.pattern === 'camo' || l.legPattern ? 'g' : '');
const plain = new Map();
function shapeOf(build) {
  if (plain.has(build)) return plain.get(build);
  const m = surface(bodyShapes(build), 0.033, 0.06);
  for (const y of [SEAM.waist - 0.025, SEAM.waist + 0.025, SEAM.ankle, SEAM.knee, SEAM.neck, SEAM.sole, SEAM.shoe]) slice(m, 0, 1, 0, y);
  for (let y = SEAM.waist + SEAM.stripe; y < SEAM.neck + 0.2; y += SEAM.stripe) slice(m, 0, 1, 0, y, y > SEAM.neck - 0.01 ? (x => Math.abs(x) < 0.33) : null);
  for (const x of [-0.155, -0.085, 0.085, 0.155]) slice(m, 1, 0, 0, x);
  for (const r of ARM) slice(m, r.dir.x, r.dir.y, r.dir.z, r.dir.dot(r.a) + r.end * 0.8);
  // nur dort schneiden, wo die Kante wirklich liegt, sonst bekommt jede Figur unnötig viele Dreiecke
  slice(m, 0, 1, 0, TANKY, x => Math.abs(x) < 0.3);
  const spot = (x, y, z) => z > 0 && Math.abs(x - STAIN.x) < 0.13 && Math.abs(y - STAIN.y) < 0.13;
  for (const d of [-0.065, 0.065]) { slice(m, 1, 0, 0, STAIN.x + d, spot); slice(m, 0, 1, 0, STAIN.y + d, spot); } // Fleck als sauberes Achteck
  for (const [a, b] of [[1, 1], [1, -1]]) for (const d of [-0.092, 0.092]) slice(m, a, b, 0, a * STAIN.x + b * STAIN.y + d, spot);
  plain.set(build, m); return m;
}
function bodyBase(build, look = {}) {
  const v = variant(look), id = build + v;
  if (cache.has(id)) return cache.get(id);
  const p = shapeOf(build), m = { pos: p.pos.slice(), normal: p.normal.slice(), tri: p.tri, all: p.all };
  const X = x => { slice(m, 1, 0, 0, -x); slice(m, 1, 0, 0, x); }, Yp = y => slice(m, 0, 1, 0, y), Z = z => slice(m, 0, 0, 1, z);
  if (v.includes('v')) {
    const chest = (x, y) => Math.abs(x) < 0.32 && y > SEAM.waist && y < SEAM.neck;
    for (const d of [-VX, VX]) slice(m, 1, 0, 0, d, chest);
    slice(m, 0, 0, 1, 0, (x, y) => Math.abs(x) < VX + 0.02 && y > SEAM.waist && y < SEAM.neck);
  }
  if (v.includes('l')) for (const r of ARM) slice(m, r.dir.x, r.dir.y, r.dir.z, r.dir.dot(r.a) + WRIST(r));
  if (v.includes('b')) Yp(BOOT);
  if (v.includes('p')) { X(0.07); PRINT.forEach(Yp); }
  if (v.includes('t')) { X(0.022); X(0.06); Yp(Y('spine_02')); }
  if (v.includes('s')) { X(LEGX); Z(-0.04); Z(0.04); }
  if (v.includes('g')) { for (let k = -9; k <= 9; k++) slice(m, 1, 0, 0, k * G); for (let k = 1; k <= 26; k++) Yp(k * G); for (let k = -2; k <= 3; k++) Z(k * G); }
  const n = m.pos.length / 3, skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4), part = [];
  for (let v = 0; v < n; v++) {
    const near = new Map(); let best = 1e9, name = '';
    for (const c of m.all) {
      const d = capsule(c, m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]);
      if (d < (near.get(c[8]) ?? 1e9)) near.set(c[8], d);
      if (d < best) { best = d; name = c[9]; }
    }
    part.push(name);
    // Gewichte: nahe Knochen teilen sich den Punkt, so bleiben Gelenke geschlossen
    const w = [...near].map(([bone, d]) => [bone, Math.max(0, 1 - (d - best) / 0.085) ** 2]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = w.reduce((a, b) => a + b[1], 0);
    w.forEach(([bone, x], i) => { skinIndex[v * 4 + i] = bone; skinWeight[v * 4 + i] = x / sum; });
  }
  const base = { part, pos: m.pos, normal: m.normal, tri: m.tri, skinIndex, skinWeight };
  cache.set(id, base); return base;
}

// Stoffmuster je Fläche (die Kästchen sind vorher ins Netz geschnitten, daher glatte Kanten)
const noise = (i, k, n) => { const v = Math.sin(i * 12.9 + k * 78.2 + n * 37.7) * 43758.5; return v - Math.floor(v); };
const cellNoise = (x, y, z) => noise(Math.floor(x / G), Math.floor(y / G), Math.floor(z / G));
const shade = new Map(), darker = (c, f) => { const k = c + f; if (!shade.has(k)) shade.set(k, '#' + new THREE.Color(c).multiplyScalar(f).getHexString()); return shade.get(k); };
const plaid = (c, x, y) => { const n = (Math.floor(x / G) & 1) + (Math.floor(y / G) & 1); return n === 2 ? darker(c, 0.22) : n ? darker(c, 0.55) : c; };
const camo = (c, x, y, z) => ['#3f4a26', c, '#8a8052', c][Math.floor(cellNoise(x, y, z) * 4)];
function cloth(l, x, y, z) {
  if (l.pattern === 'karo') return plaid(l.shirt, x, y);
  if (l.pattern === 'camo') return camo(l.shirt, x, y, z);
  const band = Math.floor((y - SEAM.waist) / SEAM.stripe);
  if (l.pattern === 'surf') return [l.shirt, '#f4f1e6', l.shirt, '#f2b01e'][((band % 4) + 4) % 4];
  return l.stripes && band % 2 ? '#f4f1e6' : l.shirt;
}

// Kleidung = Farbe je Fläche; an den Nähten werden Ecken verdoppelt
function colorAt(l, p, x, y, z) {
  const long = l.sleeves === 'long';
  const arm = p === 'upperTop' || p === 'upper' || p === 'fore' || (long && p === 'hand');
  if (l.vest && p !== 'hand' && p !== 'fore' && Math.abs(x) < VX && y > SEAM.waist + 0.025 && y < SEAM.neck && !(Math.abs(x) < 0.085 && z > 0)) return l.vest;
  if (arm) {
    const r = ARM[x * ARM[0].a.x > 0 ? 0 : 1];
    const along = (x - r.a.x) * r.dir.x + (y - r.a.y) * r.dir.y + (z - r.a.z) * r.dir.z;
    if (l.tank || along > (long ? WRIST(r) : r.end * 0.8)) return l.skin;
    return cloth(l, x, y, z);
  }
  if ((p === 'shoe' || p === 'shin') && y < (l.boots ? BOOT : SEAM.shoe)) return y < SEAM.sole ? '#e8e4da' : l.shoe;
  if (p === 'shoe') return l.boots ? l.shoe : '#f4f1e6';
  if (p === 'hand') return l.skin;
  if ((p === 'thigh' && y < SEAM.waist - 0.025) || p === 'shin') {
    if (l.shorts && y < SEAM.knee) return y < SEAM.ankle ? '#f4f1e6' : l.skin;
    if (y < SEAM.ankle) return '#f4f1e6';
    if (l.legStripe && Math.abs(x) > LEGX && Math.abs(z) < 0.04) return l.legStripe;
    if (l.legPattern === 'camo') return camo(l.pants, x, y, z);
    if (l.legPattern === 'karo') return plaid(l.pants, x, y);
    return l.pants;
  }
  if (Math.abs(y - SEAM.waist) < 0.025) return '#26221c';
  if (y < SEAM.waist) return l.legPattern === 'camo' ? camo(l.pants, x, y, z) : l.legPattern === 'karo' ? plaid(l.pants, x, y) : l.pants;
  if (y > SEAM.neck && Math.abs(x) < 0.12) return l.skin;
  // Unterhemd: oberhalb der Brust bleiben nur die Träger (reine Höhen- und Breitenkanten, keine Zacken)
  if (l.tank && y > TANKY && !(Math.abs(x) > 0.085 && Math.abs(x) < 0.155)) return l.skin;
  if (l.stain && z > 0) { const dx = Math.abs(x - STAIN.x), dy = Math.abs(y - STAIN.y); if (dx < 0.065 && dy < 0.065 && dx + dy < 0.092) return '#a08450'; }
  if (l.tie && z > 0 && Math.abs(x) < 0.022) return l.tie;
  if (l.tie && z > 0 && Math.abs(x) < 0.06 && y > Y('spine_02')) return '#f4f4f4';
  if (l.print && z > 0 && Math.abs(x) < 0.07 && y > PRINT[0] && y < PRINT[1]) return l.print;
  return cloth(l, x, y, z);
}
function bodyColors(base, l) {
  const pos = [], nor = [], col = [], si = [], sw = [], index = [], seen = new Map(), hues = new Map(), C = new THREE.Color();
  const { tri } = base;
  for (let f = 0; f < tri.length; f += 3) {
    const [a, b, c] = [tri[f], tri[f + 1], tri[f + 2]];
    const mid = [0, 1, 2].map(k => (base.pos[a * 3 + k] + base.pos[b * 3 + k] + base.pos[c * 3 + k]) / 3);
    // Körperteil der Fläche: das, was mindestens zwei Ecken gemeinsam haben
    const color = colorAt(l, base.part[b] === base.part[c] ? base.part[b] : base.part[a], ...mid);
    let hue = hues.get(color);
    if (hue === undefined) hues.set(color, hue = hues.size);
    for (const v of [a, b, c]) {
      const key = v * 32 + hue; // eine Ecke je Farbe (Zahlen sind viel schneller als Texte)
      let i = seen.get(key);
      if (i === undefined) {
        i = pos.length / 3; seen.set(key, i); C.set(color); col.push(C.r, C.g, C.b);
        for (let k = 0; k < 3; k++) { pos.push(base.pos[v * 3 + k]); nor.push(base.normal[v * 3 + k]); }
        for (let k = 0; k < 4; k++) { si.push(base.skinIndex[v * 4 + k]); sw.push(base.skinWeight[v * 4 + k]); }
      }
      index.push(i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(index);
  return g;
}

let headGeo;
function headBase() {
  if (headGeo) return headGeo;
  const c = (a, b, ra, rb) => [...a, ...b, ra, rb, 0, ''];
  const skull = [c([0, 1.71, 0.035], [0, 1.87, 0], 0.215, 0.29)];
  const nose = [c([0, 1.8, 0.27], [0, 1.73, 0.34], 0.035, 0.062)]; nose.k = 0.035;
  const ears = [-1, 1].map(s => { const e = [c([s * 0.28, 1.81, -0.01], [s * 0.3, 1.77, -0.01], 0.062, 0.045)]; e.k = 0.025; return e; });
  const m = surface([skull, nose, ...ears], 0.028, 0.06);
  headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  headGeo.setAttribute('normal', new THREE.Float32BufferAttribute(m.normal, 3));
  headGeo.setIndex(m.tri);
  return headGeo;
}

// ---------- Gesicht, Haare, Zubehör ----------
const mats = new Map();
const mat = color => mats.get(color) || mats.set(color, soft(new THREE.MeshLambertMaterial({ color }))).get(color);
const skinMat = soft(new THREE.MeshLambertMaterial({ vertexColors: true }));
const ball = new THREE.SphereGeometry(1, 18, 14);
const cap = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
const lid = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
const tube = new THREE.CylinderGeometry(1, 1, 1, 18);
const cone = new THREE.ConeGeometry(1, 1, 10);
const arc = new THREE.TorusGeometry(1, 0.2, 6, 14, Math.PI);
const wreath = new THREE.SphereGeometry(1, 24, 4, Math.PI * 0.98, Math.PI * 1.04, Math.PI * 0.5, Math.PI * 0.15);
const straws = [-1, 1].map(s => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.37, 1.95, -0.02), new THREE.Vector3(s * 0.4, 1.6, 0.26), new THREE.Vector3(s * 0.04, 1.652, 0.295)), 16, 0.012, 5).translate(0, -1.5, 0)); // Haarkranz am Hinterkopf

function add(parent, geo, color, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y - 1.5, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  parent.add(m); return m;
}

function buildHead(head, l) {
  const skull = new THREE.Mesh(headBase(), mat(l.skin)); skull.position.y = -1.5; skull.castShadow = true; head.add(skull);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * 0.108, 1.855 - 1.5, 0.235); head.add(eye); eyes.push(eye);
    const e = (geo, color, x, y, z, sx, sy, sz, rx = 0) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.x = rx; eye.add(m); };
    e(ball, '#ffffff', 0, 0, 0, 0.088, 0.092, 0.07);
    e(ball, '#17120e', -s * 0.008, -0.008, 0.064, 0.03, 0.034, 0.016);
    e(ball, '#ffffff', -s * 0.018, 0.006, 0.079, 0.008, 0.008, 0.005);
    e(lid, l.skin, 0, 0.002, 0.002, 0.094, 0.099, 0.077, rnd(0, 0.3));
    add(head, ball, l.hair, s * 0.115, 1.975, 0.262, 0.085, 0.022, 0.03, 0, 0, s * rnd(-0.3, 0.3));
  }
  if (!l.female) add(head, arc, '#6e2b2b', 0, 1.655, 0.248, 0.065, 0.03, 0.05, 0.1, 0, Math.random() < 0.5 ? 0 : Math.PI);
  const h = l.hair, hair = (color, y = 1.885, s = 0.302, tilt = -0.42) => add(head, cap, color, 0, y, -0.008, s, s * 0.98, s, tilt);
  const style = l.hat || l.style, cc = l.capColor || l.pants;
  const back = () => add(head, ball, h, 0, 1.74, -0.19, 0.23, 0.22, 0.12);
  const sides = (y = 1.82, sy = 0.14) => { for (const s of [-1, 1]) add(head, ball, h, s * 0.268, y, -0.02, 0.045, sy, 0.13); };
  if (l.hat && (l.style === 'mullet' || l.style === 'long' || l.style === 'ponytail')) back();
  if (style === 'short') hair(h);
  if (style === 'mullet') { hair(h); back(); }
  if (style === 'cap') { hair(cc, 1.9, 0.312, -0.22); add(head, ball, cc, 0, 1.98, -0.31, 0.14, 0.022, 0.13); add(head, ball, '#f4f1e6', 0, 2.2, -0.075, 0.035); }
  if (style === 'curlers') { hair(h); for (let i = 0; i < 8; i++) { const a = i * 0.8; add(head, tube, '#ff77c8', Math.cos(a) * (i < 6 ? 0.17 : 0.05), i < 6 ? 2.11 : 2.19, Math.sin(a) * (i < 6 ? 0.16 : 0.05) - 0.06, 0.05, 0.13, 0.05, 0, a, Math.PI / 2); } }
  if (style === 'mohawk') for (let i = 0; i < 6; i++) { const a = 0.75 - i * 0.36; add(head, cone, h, 0, 1.87 + Math.cos(a) * 0.34, Math.sin(a) * 0.3, 0.035, 0.17, 0.065, a); }
  if (style === 'bun') { hair(h, 1.88, 0.31); add(head, ball, h, 0, 2.2, -0.11, 0.13); }
  if (style === 'hat') { add(head, tube, '#8a8052', 0, 2.03, -0.03, 0.39, 0.025, 0.39, -0.14); add(head, tube, '#8a8052', 0, 2.11, -0.04, 0.23, 0.15, 0.23, -0.14); add(head, tube, '#4f4a30', 0, 2.06, -0.033, 0.234, 0.04, 0.234, -0.14); }
  if (style === 'bald') add(head, ball, h, 0, 1.78, -0.2, 0.22, 0.09, 0.1);
  if (style === 'buzz') hair(h, 1.862, 0.31, -0.78);
  if (style === 'ring') add(head, wreath, h, 0, 1.885, -0.008, 0.303);
  if (style === 'messy') { hair(h, 1.89, 0.31); back(); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.08 + (i % 3) * 0.055; add(head, ball, h, Math.cos(a) * r, 2.17 - r * 0.4, Math.sin(a) * r - 0.05, 0.085); } }
  if (style === 'side') { hair(h, 1.89, 0.308, -0.45); add(head, ball, h, 0.07, 2.105, 0.07, 0.21, 0.08, 0.17, 0, 0, -0.26); }
  if (style === 'slick') { hair(h, 1.89, 0.308, -0.62); add(head, ball, h, 0, 2.11, 0.07, 0.21, 0.07, 0.15, -0.3); }
  if (style === 'tolle') { hair(h, 1.885, 0.305, -0.45); add(head, ball, h, 0, 2.13, 0.15, 0.2, 0.12, 0.17, -0.45); add(head, ball, h, 0, 2.11, 0.02, 0.25, 0.1, 0.22); sides(1.83, 0.12); }
  if (style === 'under') { hair(h, 1.862, 0.31, -0.78); add(head, ball, h, 0.02, 2.11, 0.01, 0.22, 0.11, 0.24, -0.15, 0, -0.1); }
  if (style === 'afro') { add(head, ball, h, 0, 2.1, -0.1, 0.36, 0.3, 0.32); for (const s of [-1, 1]) add(head, ball, h, s * 0.24, 1.94, -0.08, 0.17, 0.19, 0.19); }
  if (l.style === 'long' && !l.hat && !l.female) { hair(h, 1.89, 0.312, -0.5); add(head, ball, h, 0, 1.68, -0.18, 0.27, 0.33, 0.12); for (const s of [-1, 1]) add(head, ball, h, s * 0.26, 1.74, -0.04, 0.075, 0.23, 0.12); }
  if (l.style === 'ponytail' && !l.hat && !l.female) { hair(h, 1.89, 0.308, -0.48); add(head, ball, '#26221c', 0, 1.97, -0.3, 0.055); add(head, ball, h, 0, 1.82, -0.35, 0.085, 0.2, 0.085, 0.45); }
  if (style === 'cowboy') { hair(h); add(head, tube, cc, 0, 2.07, -0.03, 0.47, 0.03, 0.42, -0.1); add(head, tube, cc, 0, 2.2, -0.05, 0.22, 0.24, 0.24, -0.1); add(head, tube, '#2a1a10', 0, 2.11, -0.038, 0.228, 0.05, 0.248, -0.1); }
  if (style === 'beanie') { hair(cc, 1.93, 0.318, -0.3); add(head, ball, cc, 0, 2.25, -0.1, 0.07); }
  if (style === 'bandana') { hair(cc, 1.91, 0.31, -0.28); add(head, cone, cc, 0, 1.95, -0.34, 0.08, 0.2, 0.05, -2.2); }
  if (style === 'helmet') { hair(cc, 1.95, 0.33, -0.15); add(head, tube, cc, 0, 2.015, -0.0, 0.345, 0.03, 0.36, -0.15); add(head, ball, '#f4f1e6', 0, 2.13, 0.29, 0.05); }
  if (style === 'tophat') { hair(h); add(head, tube, cc, 0, 2.09, -0.03, 0.34, 0.03, 0.34, -0.1); add(head, tube, cc, 0, 2.3, -0.05, 0.22, 0.42, 0.22, -0.1); add(head, tube, '#c4262f', 0, 2.14, -0.035, 0.226, 0.06, 0.226, -0.1); }
  if (style === 'beerhat') { // zwei Dosen, Schläuche bis zum Mund
    hair(cc, 1.95, 0.32, -0.15);
    for (const s of [-1, 1]) {
      add(head, tube, '#c9ced4', s * 0.37, 2.06, -0.03, 0.085, 0.24, 0.085); add(head, tube, '#f2b01e', s * 0.37, 2.06, -0.03, 0.088, 0.12, 0.088);
      const straw = new THREE.Mesh(straws[s < 0 ? 0 : 1], mat('#f4f1e6')); head.add(straw);
    }
  }
  if (style === 'crown') { hair(h); add(head, tube, cc, 0, 2.13, -0.04, 0.23, 0.09, 0.23); for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7; add(head, cone, cc, Math.sin(a) * 0.2, 2.24, Math.cos(a) * 0.2 - 0.04, 0.045, 0.13, 0.045); } add(head, ball, '#c4262f', 0, 2.13, 0.195, 0.035); }
  const beard = l.beard === true ? 'full' : l.beard;
  const chin = (sx, sy, sz, y = 1.6, z = 0.13) => add(head, ball, h, 0, y, z, sx, sy, sz), lip = w => add(head, ball, h, 0, 1.685, 0.275, w, 0.028, 0.03);
  if (beard === 'full') { chin(0.19, 0.11, 0.15); lip(0.11); }
  if (beard === 'trim') { chin(0.165, 0.085, 0.14, 1.61, 0.135); lip(0.095); }
  if (beard === 'wild') { chin(0.22, 0.14, 0.17, 1.58, 0.12); chin(0.17, 0.18, 0.12, 1.48, 0.15); chin(0.09, 0.12, 0.08, 1.37, 0.17); lip(0.15); }
  if (beard === 'mustache') lip(0.135);
  if (beard === 'goatee') { chin(0.075, 0.075, 0.065, 1.575, 0.23); lip(0.085); }
  if (beard === 'horse') { lip(0.11); for (const s of [-1, 1]) add(head, ball, h, s * 0.092, 1.625, 0.25, 0.028, 0.075, 0.035); }
  if (beard === 'chops') for (const s of [-1, 1]) add(head, ball, h, s * 0.235, 1.73, 0.09, 0.055, 0.12, 0.095);
  if (l.female) {
    const long = l.style === 'long' || l.style === 'cap' || l.style === 'curlers' || l.style === 'mohawk';
    if (long) { add(head, ball, h, 0, 1.68, -0.17, 0.27, 0.34, 0.13); for (const s of [-1, 1]) add(head, ball, h, s * 0.25, 1.7, -0.02, 0.085, 0.27, 0.12); }
    if (l.style === 'long') hair(h, 1.89, 0.315, -0.5);
    if (l.style === 'ponytail') { hair(h, 1.89, 0.31, -0.45); add(head, ball, '#ff4fa0', 0, 2.03, -0.3, 0.07); add(head, ball, h, 0, 1.86, -0.37, 0.11, 0.24, 0.11, 0.45); }
    if (l.style === 'bob') { hair(h, 1.88, 0.32, -0.5); for (const s of [-1, 1]) add(head, ball, h, s * 0.26, 1.77, -0.03, 0.09, 0.19, 0.16); add(head, ball, h, 0, 1.76, -0.17, 0.27, 0.2, 0.13); }
    for (const s of [-1, 1]) {
      add(head, ball, '#14100c', s * 0.14, 1.925, 0.3, 0.06, 0.012, 0.012, 0, 0, s * 0.45); // Wimpern
      add(head, ball, '#ffd23a', s * 0.3, 1.715, 0.0, 0.028);
    }
    add(head, ball, l.lips || '#c4485a', 0, 1.65, 0.262, 0.062, 0.022, 0.025);
  }
  if (l.shades) { for (const s of [-1, 1]) add(head, ball, l.glass || '#101014', s * 0.11, 1.855, 0.32, 0.098, 0.062, 0.02); add(head, tube, '#101014', 0, 1.875, 0.335, 0.008, 0.08, 0.008, 0, 0, Math.PI / 2); }
  return eyes;
}

// Gruppe an einem Knochen, die in der Grundhaltung wie die Welt ausgerichtet ist
function anchor(bone) {
  const g = new THREE.Group(); g.quaternion.copy(JOINT[bone.name].q).invert(); bone.add(g); return g;
}

// Kette: ein Schlauch, der den Punkten auf Hals und Brust folgt, unten ein Anhänger
const chains = new Map(), pendant = new THREE.SphereGeometry(1, 10, 8).scale(0.028, 0.034, 0.012);
function chainOf(build) {
  if (chains.has(build)) return chains.get(build);
  const p = bodyBase(build).pos, top = SEAM.neck - 0.015, low = JOINT.spine_03.p.y - 0.01;
  const front = (x, y) => { let z = 0; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - x) < 0.035 && Math.abs(p[i + 1] - y) < 0.035) z = Math.max(z, p[i + 2]); return z + 0.012; };
  const pts = [];
  for (let k = -4; k <= 4; k++) { const t = k / 4, x = t * 0.095, y = low + (top - low) * t * t; pts.push(new THREE.Vector3(x, y, front(x, y))); }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.011, 5);
  const out = [[tube, 0, 0, 0], [pendant, 0, low - 0.03, front(0, low - 0.03)]];
  chains.set(build, out); return out;
}
const patchGeo = new THREE.CircleGeometry(1, 20), l_patch = l => !!l.patch;
// Was eine Frau anhat und wie sie die Haare trägt (Gang-Kluft bleibt, wie sie ist)
export function femaleLook(look) {
  const base = { ...look, female: true, beard: false };
  if (look.uniform) return base;
  return { ...base, style: pick(['long', 'long', 'ponytail', 'ponytail', 'bob', 'bun', 'curlers']), hair: pick(['#2a1a10', '#5a3618', '#e0bc5a', '#e0bc5a', '#b4552d', '#141414', '#e24fa0']),
    shirt: pick(['#ee6fa8', '#d8442f', '#8a4fc2', '#1fa8a0', '#f2b01e', '#f2f0e6', '#2f7fd8']), pants: pick(['#3d5a80', '#3d5a80', '#2b2b33', '#b23b6b', '#5a7aa8']),
    shoe: pick(['#e86a8f', '#f0ead6', '#3b3b3b']), stain: false, stripes: Math.random() < 0.2, tank: Math.random() < 0.3, shorts: Math.random() < 0.2 };
}
export function makeCharacter(look = randomLook()) {
  if (look.female) look = { ...look, build: 'f_' + (look.build === 'slim' ? 'slim' : look.build === 'normal' ? 'normal' : look.build === 'wide' ? 'wide' : 'normal') };
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.scale.setScalar(SIZE);
  const bones = makeBones();
  const mesh = new THREE.SkinnedMesh(bodyColors(bodyBase(look.build, look), look), skinMat);
  body.add(mesh); mesh.add(bones[0]); g.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  mesh.castShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
  const bone = n => bones[JOINT[n].i];
  const head = anchor(bone('Head')), face = new THREE.Group(); face.scale.setScalar(0.92); head.add(face);
  const eyes = buildHead(face, look);
  const hand = new THREE.Group(); hand.position.set(-0.08, 0, 0.02); hand.rotation.x = Math.PI / 2; anchor(bone('hand_r')).add(hand);
  const mixer = new THREE.AnimationMixer(mesh);
  if (l_patch(look)) {
    // Abzeichen auf dem Rücken, knapp über der Kleidung
    const sp = bone('spine_03'), j = JOINT.spine_03.p, p = bodyBase(look.build).pos;
    let back = 0;
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.1 && Math.abs(p[i + 1] - j.y) < 0.09) back = Math.min(back, p[i + 2]);
    const patch = anchor(sp);
    for (const [r, color, d] of [[0.13, look.patch, 0.012], [0.085, look.vest || look.shirt, 0.02], [0.045, look.patch, 0.028]]) {
      const m = new THREE.Mesh(patchGeo, mat(color)); m.scale.set(r, r, 1); m.position.set(0, 0, back - j.z - d); m.rotation.y = Math.PI; patch.add(m);
    }
  }
  if (look.chain) {
    const sp = anchor(bone('spine_03')), j = JOINT.spine_03.p, geo = chainOf(look.build);
    for (const [g, x, y, z] of geo) { const m = new THREE.Mesh(g, mat(look.chain)); m.position.set(x - j.x, y - j.y, z - j.z); sp.add(m); }
  }
  const mouth = new THREE.Object3D(); mouth.position.set(0, 0.16, 0.31); face.add(mouth);
  const arm = ['upperarm_r', 'lowerarm_r', 'hand_r', 'neck_01'].map(bone);
  const welds = [weld(head), ...eyes.map(weld)];
  const shade = new THREE.Mesh(SHADE, SHADE_MAT); shade.position.y = 0.04; shade.renderOrder = 1; shade.visible = blob.visible; g.add(shade); blob.list.add(shade);
  g.userData = { welds, shade, bones: Object.fromEntries(bones.map(b => [b.name, b])), body, mesh, head, hand, eyes, mixer, mouth, arm, base: null, shot: null, last: {}, t: Math.random() * 10 };
  return g;
}

// Billiger Schattenfleck unter den Füßen statt teurer Echtzeit-Schatten
const SHADE = new THREE.CircleGeometry(0.48, 14).rotateX(-Math.PI / 2);
const SHADE_MAT = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
export const blob = { list: new Set(), _on: true, get visible() { return this._on; }, set visible(v) { this._on = v; for (const m of this.list) m.visible = v; } };
function weld(group) {
  const parts = group.children.filter(m => m.isMesh);
  if (parts.length < 2) return null;
  const pos = [], nor = [], col = [], v = new THREE.Vector3(), N = new THREE.Matrix3();
  for (const m of parts) {
    m.updateMatrix(); N.getNormalMatrix(m.matrix);
    const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, idx = g.index, c = m.material.color, own = g.attributes.color && m.material.vertexColors && g.attributes.color;
    for (let i = 0, len = idx ? idx.count : p.count; i < len; i++) {
      const k = idx ? idx.getX(i) : i;
      v.fromBufferAttribute(p, k).applyMatrix4(m.matrix); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, k).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
      if (own) col.push(own.getX(k), own.getY(k), own.getZ(k)); else col.push(c.r, c.g, c.b);
    }
    group.remove(m);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  group.add(new THREE.Mesh(geo, skinMat));
  return geo;
}
export function disposeCharacter(g) { for (const w of g.userData.welds || []) w?.dispose(); blob.list.delete(g.userData.shade); endConsume(g.userData); g.userData.mixer.stopAllAction(); g.userData.mesh.geometry.dispose(); g.userData.mesh.skeleton.dispose(); }

function setBase(u, name, speed, once) {
  const a = u.mixer.clipAction(CLIPS[name]);
  if (u.base !== a) {
    a.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true;
    // beim Wechsel zwischen Gehen und Rennen im selben Schritt bleiben, sonst zappeln die Beine
    const step = /Walk|Jog|Sprint/;
    if (!once) a.time = (u.base && step.test(u.base.getClip().name) && step.test(name) ? u.base.time / u.base.getClip().duration : Math.random()) * a.getClip().duration;
    a.play();
    if (u.base) a.crossFadeFrom(u.base, 0.2, false);
    u.base = a;
  }
  a.timeScale = speed;
}
// Einmalige Bewegung nur mit dem Oberkörper, die Beine laufen weiter
function shot(u, name, seconds) {
  const a = u.mixer.clipAction(TOP[name]);
  if (u.shot && u.shot !== a) u.shot.stop();
  a.reset().setLoop(THREE.LoopOnce); a.timeScale = a.getClip().duration / seconds; a.weight = 12; a.fadeIn(0.06).play();
  u.shot = a; u.shotEnd = seconds;
}

// Wählt anhand des Zustands die passende Animation
export function animate(g, s, dt) {
  const u = g.userData, sp = s.speed || 0;
  u.t += dt;
  if (s.punch > 0) s.punch -= dt;
  if (s.use > 0) s.use -= dt;
  if (s.hit > 0) s.hit -= dt;
  const started = k => { const now = s[k] || 0, was = u.last[k] || 0; u.last[k] = now; return now > was + 0.001 || (now > 0 && !was); };
  const punch = started('punch'), use = started('use'), hit = started('hit');
  if (s.ko) {
    if (u.shot) { u.shot.stop(); u.shot = null; }
    setBase(u, 'Death01', 1.3, true); u.down = true;
  } else {
    if (u.down) { u.down = false; u.rise = 1.3; }
    if (punch) shot(u, s.hand ? 'Punch_Jab' : (s.hook ? 'Melee_Hook' : 'Punch_Cross'), 0.5);
    else if (use) shot(u, s.action || 'Consume', Math.max(0.8, s.use));
    else if (hit) shot(u, Math.random() < 0.5 ? 'Hit_Head' : 'Hit_Chest', 0.45);
    if (u.rise > 0 && !sp) { u.rise -= dt; setBase(u, 'LayToIdle', CLIPS.LayToIdle.duration / 1.3, true); }
    else if (s.ride) setBase(u, 'Sitting_Idle_Loop', 1);
    else if (s.air && s.airTime < 0.25) setBase(u, 'Jump_Start', CLIPS.Jump_Start.duration / 0.4, true);
    else if (s.air) setBase(u, 'Jump_Loop', 1);
    else if (s.land > 0 && !sp) setBase(u, 'Jump_Land', 1.6, true);
    else if (s.sit) setBase(u, s.idle === 'Sitting_Talking_Loop' ? s.idle : 'Sitting_Idle_Loop', 1);
    else if (sp > 5.5) setBase(u, 'Sprint_Loop', sp / 6.8);
    else if (s.drunk && sp > 0.3) setBase(u, 'Zombie_Walk_Fwd_Loop', Math.max(1, sp / 1.4));
    else if (sp > 2.4) setBase(u, 'Jog_Fwd_Loop', sp / 3.9);
    else if (sp > 0.2) setBase(u, 'Walk_Loop', sp / 1.5);
    else setBase(u, s.idle || 'Idle_Loop', 1);
  }
  if (u.shot && (u.shotEnd -= dt) <= 0.12) { u.shot.fadeOut(0.12); u.shot = null; }
  restore(u);
  u.body.position.set(0, 0, 0);
  u.mixer.update(dt);
  applyConsume(g, s, dt);
  const blink = s.ko || (u.t % 3.7) < 0.12 ? 0.12 : 1;
  for (const e of u.eyes) e.scale.y = blink;
}
