// Figuren: echte Männer- und Frauenkörper (Quaternius Universal Base Characters, CC0), Kleidung als eigene Schicht darüber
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

// ---------- Skelett und Animationen (Quaternius, CC0) ----------
const url = f => new URL('../anims/' + f, import.meta.url);
const [SKEL, BIN, FIG, FBIN] = await Promise.all([
  fetch(url('skeleton.json')).then(r => r.json()), fetch(url('clips.bin')).then(r => r.arrayBuffer()).then(b => new Int16Array(b)),
  fetch(url('figures.json')).then(r => r.json()), fetch(url('figures.bin')).then(r => r.arrayBuffer()),
]);
const SIZE = 1.12;         // Gesamtgröße passend zur Spielwelt
const HIP = 1.035;         // Hüfthöhe im Verhältnis zu den Animationen

function makeBones(sex) {
  const bones = SKEL.bones.map((b, i) => { const o = new THREE.Bone(), f = FIG.bones[sex][i]; o.name = b.n; o.position.fromArray(f.t); o.quaternion.fromArray(f.q); return o; });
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

// Maße je Geschlecht: Gelenke in der Grundhaltung, daraus die Kanten der Kleidung
const RIG = Object.fromEntries(['m', 'f'].map(sex => {
  const bones = makeBones(sex); bones[0].updateMatrixWorld(true);
  const J = Object.fromEntries(bones.map((b, i) => [b.name, { i, p: b.getWorldPosition(new THREE.Vector3()), q: b.getWorldQuaternion(new THREE.Quaternion()) }])), Y = n => J[n].p.y;
  const SEAM = { waist: Y('pelvis') + 0.07, ankle: Y('foot_l') + 0.07, knee: Y('calf_l') + 0.02, neck: Y('neck_01') + 0.005, sole: 0.03, shoe: Y('foot_l') + 0.03, stripe: 1 / 14 };
  const ARM = ['l', 'r'].map(s => {
    const a = J['upperarm_' + s].p, dir = J['lowerarm_' + s].p.clone().sub(a).normalize(), end = a.distanceTo(J['lowerarm_' + s].p);
    return { a, dir, end, wrist: J['hand_' + s].p.clone().sub(a).dot(dir) - 0.015 };
  });
  return [sex, { sex, J, Y, SEAM, ARM, LEGX: Math.abs(J.thigh_l.p.x) + 0.055, PRINT: [Y('spine_02') + 0.02, Y('spine_02') + 0.15], BOOT: SEAM.knee * 0.62, TANKY: Y('spine_03') + (sex === 'f' ? 0.095 : 0.04), VX: 0.19, STAIN: { x: 0.06, y: Y('spine_02') } }];
}));
const sexOf = build => build.startsWith('f_') ? 'f' : 'm';
const arr = (T, o, n) => new T(FBIN, o, n);
// Grundkörper einlesen und an die Statur anpassen (schlank, normal, breit, Bierbauch)
const PART = n => n === 'pelvis' ? 'waist' : n.startsWith('spine') ? 'torso' : n.startsWith('clavicle') ? 'shoulder' : /neck|Head/.test(n) ? 'neck' : n.startsWith('upperarm') ? 'upper' : n.startsWith('lowerarm') ? 'fore' : n.startsWith('hand') ? 'hand' : n.startsWith('thigh') ? 'thigh' : n.startsWith('calf') ? 'shin' : 'shoe';
function bodyMesh(build) {
  const sex = sexOf(build), size = build.replace('f_', ''), R = RIG[sex], b = FIG.body[sex], n = b.v;
  const pos = [...arr(Float32Array, b.pos, n * 3)], cloth = [...arr(Float32Array, b.cloth, n * 3)], nor = arr(Int8Array, b.nor, n * 3), cn = arr(Int8Array, b.clothn, n * 3);
  const normal = Array.from(nor, v => v / 127), clothn = Array.from(cn, v => v / 127), tint = Array.from(arr(Uint8Array, b.col, n * 3), v => v / 255 / 0.8);
  const skinIndex = [...arr(Uint8Array, b.si, n * 4)], skinWeight = Array.from(arr(Uint8Array, b.sw, n * 4), v => v / 255);
  const fat = { slim: [-0.014, -0.008], normal: [0, 0], belly: [0.012, 0.004], wide: [0.038, 0.014] }[size] || [0, 0], belly = size === 'belly' ? 0.12 : size === 'wide' ? 0.07 : 0, by = R.Y('spine_01') + 0.02;
  for (let v = 0; v < n; v++) {
    let trunk = 0, limb = 0;
    for (let k = 0; k < 4; k++) { const w = skinWeight[v * 4 + k], p = PART(SKEL.bones[skinIndex[v * 4 + k]].n); if (p === 'waist' || p === 'torso') trunk += w; else if (p === 'upper' || p === 'thigh' || p === 'fore' || p === 'shin' || p === 'shoulder') limb += w; }
    const push = trunk * fat[0] + limb * fat[1], y = pos[v * 3 + 1];
    for (let k = 0; k < 3; k++) { pos[v * 3 + k] += clothn[v * 3 + k] * push; cloth[v * 3 + k] += clothn[v * 3 + k] * push; }
    if (belly && trunk) { const g = Math.exp(-(((y - by) / 0.15) ** 2)) * trunk * belly; for (const a of [pos, cloth]) { a[v * 3 + 2] += g * Math.max(0, clothn[v * 3 + 2]); a[v * 3] += g * 0.35 * clothn[v * 3]; } }
  }
  return { pos, normal, cloth, clothn, tint, skinIndex, skinWeight, tri: [...arr(Uint16Array, b.idx, b.i)] };
}

// Schneidet Dreiecke an einer Ebene auf, damit Kleidungskanten sauber werden
function slice(m, nx, ny, nz, d, where) {
  const { cloth: pos, tri } = m, out = [], mid = new Map(); // geschnitten wird am Stoff, damit dessen Kanten gerade sind
  const side = i => nx * pos[i * 3] + ny * pos[i * 3 + 1] + nz * pos[i * 3 + 2] - d;
  const cut = (a, b) => {
    const key = a < b ? a * 65536 + b : b * 65536 + a;
    let i = mid.get(key); if (i !== undefined) return i;
    const t = side(a) / (side(a) - side(b)); i = pos.length / 3;
    for (const f of ['pos', 'normal', 'cloth', 'clothn', 'tint']) { const v = m[f]; for (let k = 0; k < 3; k++) v.push(v[a * 3 + k] + (v[b * 3 + k] - v[a * 3 + k]) * t); }
    const w = new Map(); for (const [v, f] of [[a, 1 - t], [b, t]]) for (let k = 0; k < 4; k++) { const x = m.skinWeight[v * 4 + k] * f; if (x) w.set(m.skinIndex[v * 4 + k], (w.get(m.skinIndex[v * 4 + k]) || 0) + x); }
    const best = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = best.reduce((p, q) => p + q[1], 0);
    for (let k = 0; k < 4; k++) { m.skinIndex.push(best[k]?.[0] || 0); m.skinWeight.push((best[k]?.[1] || 0) / sum); }
    mid.set(key, i); return i;
  };
  for (let f = 0; f < tri.length; f += 3) {
    const a0 = tri[f], b0 = tri[f + 1], c0 = tri[f + 2], u0 = side(a0) > 0, u1 = side(b0) > 0, u2 = side(c0) > 0;
    if (u0 === u1 && u1 === u2 || where && !where((pos[a0 * 3] + pos[b0 * 3] + pos[c0 * 3]) / 3, (pos[a0 * 3 + 1] + pos[b0 * 3 + 1] + pos[c0 * 3 + 1]) / 3, (pos[a0 * 3 + 2] + pos[b0 * 3 + 2] + pos[c0 * 3 + 2]) / 3)) { out.push(a0, b0, c0); continue; }
    const v = [a0, b0, c0], k = u0 === u1 ? 2 : u0 === u2 ? 1 : 0; // die einzelne Ecke
    const a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3], ab = cut(a, b), ac = cut(a, c);
    out.push(a, ab, ac, ab, b, c, ab, c, ac);
  }
  m.tri = out;
}

// Jede Farbkante braucht einen echten Schnitt durchs Netz, sonst wird sie zackig
const G = 0.07;
const variant = l => (l.vest ? 'v' : '') + (l.sleeves === 'long' ? 'l' : '') + (l.boots ? 'b' : '') + (l.print ? 'p' : '') + (l.tie ? 't' : '') + (l.legStripe ? 's' : '') + (l.stripes || l.pattern === 'surf' ? 'r' : '') + (l.stain ? 'f' : '') + (l.pattern === 'karo' || l.pattern === 'camo' || l.legPattern ? 'g' : '');
const cache = new Map(), plain = new Map();
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.slice()]));
function shapeOf(build) {
  if (plain.has(build)) return plain.get(build);
  const m = bodyMesh(build), { SEAM, ARM, TANKY } = RIG[sexOf(build)], trunk = x => Math.abs(x) < 0.3;
  for (const y of [SEAM.waist - 0.02, SEAM.waist + 0.02, SEAM.ankle, SEAM.knee, SEAM.sole, SEAM.shoe]) slice(m, 0, 1, 0, y);
  slice(m, 0, 1, 0, SEAM.neck, trunk); slice(m, 0, 1, 0, TANKY, trunk);
  for (const x of [-0.135, -0.075, 0.075, 0.135]) slice(m, 1, 0, 0, x, (a, y) => y > TANKY - 0.05 && y < SEAM.neck + 0.08);
  for (const r of ARM) slice(m, r.dir.x, r.dir.y, r.dir.z, r.dir.dot(r.a) + r.end * 0.72);
  plain.set(build, m); return m;
}
function bodyBase(build, look = {}) {
  const v = variant(look), id = build + v;
  if (cache.has(id)) return cache.get(id);
  const { SEAM, ARM, LEGX, PRINT, BOOT, VX, STAIN, Y } = RIG[sexOf(build)], m = copy(shapeOf(build));
  const front = (x, y, z) => z > 0 && y > SEAM.waist, X = (x, w) => { slice(m, 1, 0, 0, -x, w); slice(m, 1, 0, 0, x, w); }, Yp = (y, w) => slice(m, 0, 1, 0, y, w), Z = z => slice(m, 0, 0, 1, z);
  const chest = (x, y) => Math.abs(x) < 0.32 && y > SEAM.waist && y < SEAM.neck;
  if (v.includes('v')) { X(VX, chest); X(0.075, chest); slice(m, 0, 0, 1, 0, (x, y) => Math.abs(x) < VX + 0.02 && y > SEAM.waist && y < SEAM.neck); }
  if (v.includes('l')) for (const r of ARM) slice(m, r.dir.x, r.dir.y, r.dir.z, r.dir.dot(r.a) + r.wrist);
  if (v.includes('b')) Yp(BOOT);
  if (v.includes('p')) { X(0.07, front); PRINT.forEach(y => Yp(y, front)); }
  if (v.includes('t')) { X(0.022, front); X(0.06, front); Yp(Y('spine_02'), front); }
  if (v.includes('s')) { X(LEGX); Z(-0.04); Z(0.04); }
  if (v.includes('r')) for (let y = SEAM.waist + SEAM.stripe; y < SEAM.neck + 0.2; y += SEAM.stripe) Yp(y);
  if (v.includes('f')) { const spot = (x, y, z) => z > 0 && Math.abs(x - STAIN.x) < 0.13 && Math.abs(y - STAIN.y) < 0.13; for (const d of [-0.065, 0.065]) { slice(m, 1, 0, 0, STAIN.x + d, spot); slice(m, 0, 1, 0, STAIN.y + d, spot); } for (const [a, b] of [[1, 1], [1, -1]]) for (const d of [-0.092, 0.092]) slice(m, a, b, 0, a * STAIN.x + b * STAIN.y + d, spot); }
  if (v.includes('g')) { const low = (x, y) => y < SEAM.neck; for (let k = -9; k <= 9; k++) slice(m, 1, 0, 0, k * G, low); for (let k = 1; k <= 21; k++) Yp(k * G); for (let k = -2; k <= 3; k++) slice(m, 0, 0, 1, k * G, low); }
  const n = m.pos.length / 3; m.part = [];
  for (let i = 0; i < n; i++) { let b = 0; for (let k = 1; k < 4; k++) if (m.skinWeight[i * 4 + k] > m.skinWeight[i * 4 + b]) b = k; m.part.push(PART(SKEL.bones[m.skinIndex[i * 4 + b]].n)); }
  cache.set(id, m); return m;
}

// Stoffmuster je Fläche (die Kästchen sind vorher ins Netz geschnitten, daher glatte Kanten)
const noise = (i, k, n) => { const v = Math.sin(i * 12.9 + k * 78.2 + n * 37.7) * 43758.5; return v - Math.floor(v); };
const cellNoise = (x, y, z) => noise(Math.floor(x / G), Math.floor(y / G), Math.floor(z / G));
const shade = new Map(), darker = (c, f) => { const k = c + f; if (!shade.has(k)) shade.set(k, '#' + new THREE.Color(c).multiplyScalar(f).getHexString()); return shade.get(k); };
const plaid = (c, x, y) => { const n = (Math.floor(x / G) & 1) + (Math.floor(y / G) & 1); return n === 2 ? darker(c, 0.22) : n ? darker(c, 0.55) : c; };
const camo = (c, x, y, z) => ['#3f4a26', c, '#8a8052', c][Math.floor(cellNoise(x, y, z) * 4)];
function cloth(l, x, y, z, SEAM) {
  if (l.pattern === 'karo') return plaid(l.shirt, x, y);
  if (l.pattern === 'camo') return camo(l.shirt, x, y, z);
  const band = Math.floor((y - SEAM.waist) / SEAM.stripe);
  if (l.pattern === 'surf') return [l.shirt, '#f4f1e6', l.shirt, '#f2b01e'][((band % 4) + 4) % 4];
  return l.stripes && band % 2 ? '#f4f1e6' : l.shirt;
}

// Kleidung = Farbe je Fläche; an den Nähten werden Ecken verdoppelt
function colorAt(l, p, x, y, z, R) {
  const { SEAM, ARM, LEGX, PRINT, BOOT, TANKY, VX, STAIN, Y } = R;
  const long = l.sleeves === 'long';
  if (Math.abs(x) > Math.abs((long ? R.J.hand_l : R.J.lowerarm_l).p.x) + 0.015) return l.skin;
  const arm = p === 'upper' || p === 'fore' || (long && p === 'hand');
  if (l.vest && p !== 'hand' && p !== 'fore' && Math.abs(x) < VX && y > SEAM.waist + 0.025 && y < SEAM.neck && !(Math.abs(x) < 0.075 && z > 0)) return l.vest;
  if (arm) {
    const r = ARM[x * ARM[0].a.x > 0 ? 0 : 1];
    const along = (x - r.a.x) * r.dir.x + (y - r.a.y) * r.dir.y + (z - r.a.z) * r.dir.z;
    if (l.tank || along > (long ? r.wrist : r.end * 0.72)) return l.skin;
    return cloth(l, x, y, z, SEAM);
  }
  if ((p === 'shoe' || p === 'shin') && y < (l.boots ? BOOT : SEAM.shoe)) return y < SEAM.sole ? '#e8e4da' : l.shoe;
  if (p === 'shoe') return l.boots ? l.shoe : l.female ? l.skin : '#f4f1e6';
  if (p === 'hand') return l.skin;
  if ((p === 'thigh' && y < SEAM.waist - 0.02) || p === 'shin') {
    if ((l.shorts || l.skirt) && y < SEAM.knee) return y < SEAM.ankle && !l.female ? '#f4f1e6' : l.skin;
    if (y < SEAM.ankle) return l.female ? l.skin : '#f4f1e6';
    if (l.legStripe && Math.abs(x) > LEGX && Math.abs(z) < 0.04) return l.legStripe;
    if (l.legPattern === 'camo') return camo(l.pants, x, y, z);
    if (l.legPattern === 'karo') return plaid(l.pants, x, y);
    return l.pants;
  }
  if (Math.abs(y - SEAM.waist) < 0.02) return '#26221c';
  if (y < SEAM.waist) return l.legPattern === 'camo' ? camo(l.pants, x, y, z) : l.legPattern === 'karo' ? plaid(l.pants, x, y) : l.pants;
  if (p === 'neck' || y > SEAM.neck && Math.abs(x) < 0.12) return l.skin;
  // Unterhemd: oberhalb der Brust bleiben nur die Träger (reine Höhen- und Breitenkanten, keine Zacken)
  if (l.tank && y > TANKY && !(Math.abs(x) > 0.075 && Math.abs(x) < 0.135)) return l.skin;
  if (l.stain && z > 0) { const dx = Math.abs(x - STAIN.x), dy = Math.abs(y - STAIN.y); if (dx < 0.065 && dy < 0.065 && dx + dy < 0.092) return '#a08450'; }
  if (l.tie && z > 0 && Math.abs(x) < 0.022) return l.tie;
  if (l.tie && z > 0 && Math.abs(x) < 0.06 && y > Y('spine_02')) return '#f4f4f4';
  if (l.print && z > 0 && Math.abs(x) < 0.07 && y > PRINT[0] && y < PRINT[1]) return l.print;
  return cloth(l, x, y, z, SEAM);
}
// Greifen: die rechte Hand hat keine Fingerknochen, deshalb krümmt ein Morph-Ziel die Finger um einen Gegenstand
export const GRIP = { knuckle: .068, palm: .012, r: .044 };
function curl(pos, si, sw, R) {
  const H = R.J.hand_r.p, i = R.J.hand_r.i, out = pos.slice(), { knuckle, palm, r } = GRIP;
  for (let v = 0; v < pos.length / 3; v++) {
    let w = 0; for (let k = 0; k < 4; k++) if (si[v * 4 + k] === i) w += sw[v * 4 + k];
    const s = H.x - pos[v * 3], h = H.y - pos[v * 3 + 1];
    if (w < .4 || s <= knuckle || h > .045) continue;
    const a = Math.min(3.4, (s - knuckle) / (r + .006)), K = palm + r - h;
    out[v * 3] += (s - (knuckle + K * Math.sin(a))) * w; out[v * 3 + 1] += (h - (palm + r - K * Math.cos(a))) * w;
  }
  return out;
}
export const gripPoint = (u, out) => u.grip.localToWorld(out.set(-GRIP.knuckle, -(GRIP.palm + GRIP.r), .012));
function bodyColors(base, l) {
  const pos = [], nor = [], col = [], si = [], sw = [], index = [], seen = new Map(), hues = new Map(), rim = new Map(), C = new THREE.Color(), R = RIG[l.female ? 'f' : 'm'];
  const { tri } = base;
  const vertex = (v, hue, color, bare) => {
    const key = v * 64 + hue; let i = seen.get(key);
    if (i !== undefined) return i;
    i = pos.length / 3; seen.set(key, i); C.set(color);
    const p = bare ? base.pos : base.cloth, n = bare ? base.normal : base.clothn;
    for (let k = 0; k < 3; k++) { pos.push(p[v * 3 + k]); nor.push(n[v * 3 + k]); }
    if (bare) col.push(C.r * base.tint[v * 3], C.g * base.tint[v * 3 + 1], C.b * base.tint[v * 3 + 2]); else col.push(C.r, C.g, C.b);
    for (let k = 0; k < 4; k++) { si.push(base.skinIndex[v * 4 + k]); sw.push(base.skinWeight[v * 4 + k]); }
    return i;
  };
  for (let f = 0; f < tri.length; f += 3) {
    const a = tri[f], b = tri[f + 1], c = tri[f + 2], P = base.cloth;
    // Körperteil der Fläche: das, was mindestens zwei Ecken gemeinsam haben
    const color = colorAt(l, base.part[b] === base.part[c] ? base.part[b] : base.part[a], (P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, R), bare = color === l.skin;
    let hue = hues.get(color); if (hue === undefined) hues.set(color, hue = hues.size);
    index.push(vertex(a, hue, color, bare), vertex(b, hue, color, bare), vertex(c, hue, color, bare));
    // Saum: wo Stoff auf Haut trifft, wird der Spalt geschlossen
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const key = p < q ? p * 65536 + q : q * 65536 + p, o = rim.get(key);
      if (o === undefined) rim.set(key, bare ? -1 : hue * 2 + (p < q ? 1 : 0) + 1);
      else if ((o < 0) !== bare) {
        const h = bare ? (o - 1) >> 1 : hue, tone = bare ? [...hues.keys()][h] : color, fwd = bare ? !((o - 1) & 1) === (p < q) ? 1 : 0 : 1, [u, w] = fwd ? [p, q] : [q, p];
        const s1 = vertex(u, h, tone, false), s2 = vertex(w, h, tone, false), e = pos.length / 3; C.set(tone).multiplyScalar(0.7);
        for (const v of [u, w]) { for (let k = 0; k < 3; k++) { pos.push(base.pos[v * 3 + k]); nor.push(base.clothn[v * 3 + k]); } col.push(C.r, C.g, C.b); for (let k = 0; k < 4; k++) { si.push(base.skinIndex[v * 4 + k]); sw.push(base.skinWeight[v * 4 + k]); } }
        index.push(s1, e, s2, s2, e, e + 1, s1, s2, e, s2, e + 1, e);
      }
    }
  }
  if (l.skirt) skirt(l, R, pos, nor, col, si, sw, index, C);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(index);
  g.morphAttributes.position = [new THREE.Float32BufferAttribute(curl(pos, si, sw, R), 3)];
  return g;
}
// Rock: Ring um die Hüfte, unten schwingen die Oberschenkel mit
function skirt(l, R, pos, nor, col, si, sw, index, C) {
  const n = 28, rows = 6, top = R.SEAM.waist, low = R.SEAM.knee + 0.05, at = pos.length / 3, cz = R.J.pelvis.p.z - 0.012; C.set(l.skirt);
  for (const inside of [0, 1]) for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
    const t = j / rows, a = i / n * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), k = Math.sin(Math.min(1, t * 2.2) * Math.PI / 2), fold = Math.sin(a * 9) * 0.008 * t, f = inside ? 0.985 : 1, half = Math.max(0, Math.min(1, x * 2.2 + 0.5)), leg = t * 0.62;
    pos.push(x * (0.155 + k * 0.068 + t * 0.03 + fold) * f, top + 0.015 + (low - top) * t, cz + z * (0.13 + k * 0.062 + t * 0.045 + fold) * f); nor.push(inside ? -x : x, 0.15, inside ? -z : z);
    const d = inside ? 0.55 : 1 - 0.12 * Math.max(0, -Math.sin(a * 9)) * t; col.push(C.r * d, C.g * d, C.b * d);
    si.push(R.J.pelvis.i, R.J.thigh_l.i, R.J.thigh_r.i, 0); sw.push(1 - leg, leg * half, leg * (1 - half), 0);
    if (j < rows && i < n) { const o = at + inside * (rows + 1) * (n + 1) + j * (n + 1) + i, q = o + n + 1; if (inside) index.push(o, q, o + 1, o + 1, q, q + 1); else index.push(o, o + 1, q, o + 1, q + 1, q); }
  }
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

// Echte Haare, Augen und Brauen aus dem Figurenpaket; Mützen und Verrücktes werden auf den Kopf passend skaliert
const partGeo = new Map();
function part(key, o) {
  let g = partGeo.get(key); if (g) return g;
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr(Float32Array, o.pos, o.v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(arr(Int8Array, o.nor, o.v * 3), 3, true));
  const c = Float32Array.from(arr(Uint8Array, o.col, o.v * 3), v => key[0] === 'e' ? (v / 255) ** 2.2 : v / 255 * 1.5);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(arr(Uint16Array, o.idx, o.i), 1)); partGeo.set(key, g); return g;
}
const HAIR3D = { short: 'simpleparted', side: 'simpleparted', slick: 'simpleparted', tolle: 'simpleparted', under: 'simpleparted', messy: 'simpleparted', mullet: 'simpleparted', buzz: 'buzzed', long: 'long', bob: 'long', ponytail: 'buzzedfemale', bun: 'buns', curlers: 'buzzedfemale' };
function realHead(head, l, R) {
  const o = R.J.Head.p, mesh = (g, color, sy = 1) => { const m = new THREE.Mesh(g, mat(color)); m.userData.tint = true; m.position.set(-o.x, -o.y, -o.z); if (sy !== 1) { const top = FIG.body[R.sex].skull[1][1]; m.scale.y = sy; m.position.y = -o.y + top * (1 - sy); } head.add(m); };
  const b = FIG.body[R.sex];
  mesh(part('eyes' + R.sex, b.eyes), '#ffffff'); if (l.hair) mesh(part('brows' + R.sex, b.brows), l.hair);
  const covered = l.hat || ['cap', 'hat', 'cowboy', 'beanie', 'bandana', 'helmet', 'tophat', 'beerhat'].includes(l.style);
  let h = HAIR3D[l.style]; if (covered) h = l.female ? 'long' : 'buzzed'; if (l.female && !h && l.style !== 'mohawk' && l.style !== 'bald' && l.style !== 'afro') h = 'long';
  if (h) mesh(part('h' + h, FIG.hair[h]), l.hair, l.style === 'bob' && !covered ? 0.8 : 1);
  if (l.beard && l.beard !== 'mustache' && l.beard !== 'chops') mesh(part('hbeard', FIG.hair.beard), l.hair);
}
function buildHead(head, l) {
  const eyes = [];
  const h = l.hair, hair = (color, y = 1.885, s = 0.302, tilt = -0.42) => color === h && l.style !== 'afro' ? null : add(head, cap, color, 0, y, -0.008, s * 1.06, s, s * 1.06, tilt);
  const style = l.hat || l.style, cc = l.capColor || l.pants;
  const back = () => add(head, ball, h, 0, 1.74, -0.19, 0.23, 0.22, 0.12);
  const sides = (y = 1.82, sy = 0.14) => { for (const s of [-1, 1]) add(head, ball, h, s * 0.268, y, -0.02, 0.045, sy, 0.13); };
  if (l.hat && !l.female && (l.style === 'mullet' || l.style === 'long' || l.style === 'ponytail')) back();
  if (style === 'short') hair(h);
  if (style === 'mullet') { hair(h); back(); }
  if (style === 'cap') { hair(cc, 1.9, 0.312, -0.22); add(head, ball, cc, 0, 1.98, -0.31, 0.14, 0.022, 0.13); add(head, ball, '#f4f1e6', 0, 2.2, -0.075, 0.035); }
  if (style === 'curlers') { hair(h); for (let i = 0; i < 8; i++) { const a = i * 0.8; add(head, tube, '#ff77c8', Math.cos(a) * (i < 6 ? 0.17 : 0.05), i < 6 ? 2.11 : 2.19, Math.sin(a) * (i < 6 ? 0.16 : 0.05) - 0.06, 0.05, 0.13, 0.05, 0, a, Math.PI / 2); } }
  if (style === 'mohawk') for (let i = 0; i < 6; i++) { const a = 0.75 - i * 0.36; add(head, cone, h, 0, 1.87 + Math.cos(a) * 0.34, Math.sin(a) * 0.3, 0.035, 0.17, 0.065, a); }
  if (style === 'hat') { add(head, tube, '#8a8052', 0, 2.03, -0.03, 0.39, 0.025, 0.39, -0.14); add(head, tube, '#8a8052', 0, 2.11, -0.04, 0.23, 0.15, 0.23, -0.14); add(head, tube, '#4f4a30', 0, 2.06, -0.033, 0.234, 0.04, 0.234, -0.14); }
  if (style === 'ring') add(head, wreath, h, 0, 1.885, -0.008, 0.303);
  if (style === 'afro') { add(head, ball, h, 0, 2.1, -0.1, 0.36, 0.3, 0.32); for (const s of [-1, 1]) add(head, ball, h, s * 0.24, 1.94, -0.08, 0.17, 0.19, 0.19); }
  if (l.style === 'ponytail' && !l.hat && !l.female) { hair(h, 1.89, 0.308, -0.48); add(head, ball, '#26221c', 0, 1.97, -0.3, 0.055); add(head, ball, h, 0, 1.78, -0.36, 0.085, 0.24, 0.085, 0.3); }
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
  if (beard === 'wild') { chin(0.17, 0.2, 0.12, 1.48, 0.17); chin(0.09, 0.14, 0.08, 1.33, 0.18); }
  if (beard === 'mustache') lip(0.135);
  if (beard === 'horse') { for (const s of [-1, 1]) add(head, ball, h, s * 0.092, 1.625, 0.25, 0.028, 0.075, 0.035); }
  if (beard === 'chops') for (const s of [-1, 1]) add(head, ball, h, s * 0.235, 1.73, 0.09, 0.055, 0.12, 0.095);
  if (l.female) {
    if (l.style === 'ponytail') { add(head, ball, '#ff4fa0', 0, 2.03, -0.3, 0.07); add(head, ball, h, 0, 1.78, -0.39, 0.1, 0.32, 0.1, 0.25); }
    for (const s of [-1, 1]) add(head, ball, '#ffd23a', s * 0.3, 1.69, -0.03, 0.026);
  }
  if (l.shades) { for (const s of [-1, 1]) add(head, ball, l.glass || '#101014', s * 0.11, 1.855, 0.32, 0.098, 0.062, 0.02); add(head, tube, '#101014', 0, 1.875, 0.335, 0.008, 0.08, 0.008, 0, 0, Math.PI / 2); }
  return eyes;
}

// Gruppe an einem Knochen, die in der Grundhaltung wie die Welt ausgerichtet ist
function anchor(bone, J) {
  const g = new THREE.Group(); g.quaternion.copy(J[bone.name].q).invert(); bone.add(g); return g;
}

// Kette: ein Schlauch, der den Punkten auf Hals und Brust folgt, unten ein Anhänger
const chains = new Map(), pendant = new THREE.SphereGeometry(1, 10, 8).scale(0.028, 0.034, 0.012);
function chainOf(build) {
  if (chains.has(build)) return chains.get(build);
  const p = bodyBase(build).cloth, { SEAM, J } = RIG[sexOf(build)], top = SEAM.neck - 0.02, low = J.spine_03.p.y + 0.01;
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
    shoe: pick(['#e86a8f', '#f0ead6', '#3b3b3b']), stain: false, stripes: Math.random() < 0.2, tank: Math.random() < 0.35, shorts: Math.random() < 0.2, skirt: Math.random() < 0.35 ? pick(['#2b2b33', '#b23b6b', '#d8442f', '#3d5a80', '#e8d9b0', '#1fa8a0']) : null };
}
export function makeCharacter(look = randomLook()) {
  if (look.skirt) look = { ...look, pants: look.skirt, shorts: true, legPattern: null, legStripe: null };
  if (look.female) look = { ...look, build: 'f_' + (look.build === 'slim' ? 'slim' : look.build === 'normal' ? 'normal' : look.build === 'wide' ? 'wide' : 'normal') };
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.scale.setScalar(SIZE);
  const R = RIG[look.female ? 'f' : 'm'], JOINT = R.J, bones = makeBones(R.sex);
  const mesh = new THREE.SkinnedMesh(bodyColors(bodyBase(look.build, look), look), skinMat);
  body.add(mesh); mesh.add(bones[0]); g.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  mesh.castShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
  const bone = n => bones[JOINT[n].i];
  const head = anchor(bone('Head'), JOINT), face = new THREE.Group(), [lo, hi] = FIG.body[R.sex].skull, wide = (hi[0] - lo[0]) * 0.93 / 2, deep = (hi[2] - lo[2]) * 0.92 / 2;
  // Mützen und Brillen waren für einen großen Comic-Kopf gebaut: auf den echten Schädel umrechnen
  face.scale.set(wide / 0.285, 0.335, deep / 0.3); face.position.set(0, hi[1] - JOINT.Head.p.y - 0.683 * 0.335 + 0.006, lo[2] + deep - JOINT.Head.p.z + 0.004); head.add(face);
  const eyes = buildHead(face, look); realHead(head, look, R);
  const hand = new THREE.Group(); hand.position.set(-0.08, 0, 0.02); hand.rotation.x = Math.PI / 2; anchor(bone('hand_r'), JOINT).add(hand);
  const mixer = new THREE.AnimationMixer(mesh);
  if (l_patch(look)) {
    // Abzeichen auf dem Rücken, knapp über der Kleidung
    const sp = bone('spine_03'), j = JOINT.spine_03.p, p = bodyBase(look.build).cloth;
    let back = 0;
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.1 && Math.abs(p[i + 1] - j.y) < 0.09) back = Math.min(back, p[i + 2]);
    const patch = anchor(sp, JOINT);
    for (const [r, color, d] of [[0.13, look.patch, 0.012], [0.085, look.vest || look.shirt, 0.02], [0.045, look.patch, 0.028]]) {
      const m = new THREE.Mesh(patchGeo, mat(color)); m.scale.set(r, r, 1); m.position.set(0, 0, back - j.z - d); m.rotation.y = Math.PI; patch.add(m);
    }
  }
  if (look.chain) {
    const sp = anchor(bone('spine_03'), JOINT), j = JOINT.spine_03.p, geo = chainOf(look.build);
    for (const [g, x, y, z] of geo) { const m = new THREE.Mesh(g, mat(look.chain)); m.position.set(x - j.x, y - j.y, z - j.z); sp.add(m); }
  }
  const mouth = new THREE.Object3D(); mouth.position.set(0, lo[1] + (hi[1] - lo[1]) * 0.27 - JOINT.Head.p.y, hi[2] - JOINT.Head.p.z - 0.01); head.add(mouth);
  const arm = ['upperarm_r', 'lowerarm_r', 'hand_r', 'neck_01'].map(bone);
  const grip = anchor(bone('hand_r'), JOINT), squeeze = v => { mesh.morphTargetInfluences[0] = v; };
  const welds = [weld(face), weld(head)];
  const shade = new THREE.Mesh(SHADE, SHADE_MAT); shade.position.y = 0.04; shade.renderOrder = 1; shade.visible = blob.visible; g.add(shade); blob.list.add(shade);
  g.userData = { welds, shade, bones: Object.fromEntries(bones.map(b => [b.name, b])), body, mesh, head, hand, eyes, mixer, mouth, arm, grip, squeeze, base: null, shot: null, last: {}, t: Math.random() * 10 };
  return g;
}

// Billiger Schattenfleck unter den Füßen statt teurer Echtzeit-Schatten
const SHADE = new THREE.CircleGeometry(0.48, 14).rotateX(-Math.PI / 2);
const SHADE_MAT = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
export const blob = { list: new Set(), _on: true, get visible() { return this._on; }, set visible(v) { this._on = v; for (const m of this.list) m.visible = v; } };
function weld(group) {
  const parts = group.children.filter(m => m.isMesh);
  if (!parts.length) return null;
  const pos = [], nor = [], col = [], v = new THREE.Vector3(), N = new THREE.Matrix3();
  for (const m of parts) {
    m.updateMatrix(); N.getNormalMatrix(m.matrix);
    const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, idx = g.index, c = m.material.color, own = m.userData.tint && g.attributes.color;
    for (let i = 0, len = idx ? idx.count : p.count; i < len; i++) {
      const k = idx ? idx.getX(i) : i;
      v.fromBufferAttribute(p, k).applyMatrix4(m.matrix); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, k).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
      if (own) col.push(own.getX(k) * c.r, own.getY(k) * c.g, own.getZ(k) * c.b); else col.push(c.r, c.g, c.b);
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
