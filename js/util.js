import * as THREE from 'three';
import { uMaps, GLSL } from './tex.js';
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Fester Zufall pro Kachel: gleiche Koordinaten ergeben immer dieselbe Welt
export function seeded(x, z) {
  let s = (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ 0x5f3759df) >>> 0;
  const r = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + r() * (b - a);
  r.pick = a => a[Math.floor(r() * a.length)];
  return r;
}


// ---------- Oberflächen: eine kleine Textur mit vier Mustern (Lack, Holz, Blech/Stein, Gras) ----------
export const uDetail = { value: null }, uSky = { value: new THREE.Color('#a9d8f0') }, uNight = { value: 0 }, uSnow = { value: 0 }, uAutumn = { value: 0 }, uWet = { value: 0 };
{
  const N = 256, data = new Uint8Array(N * N * 4), r = seeded(7, 7);
  const grid = Float32Array.from({ length: 4096 }, () => r());
  // kachelbares Rauschen mit fx mal fy Feldern
  const noise = (x, y, fx, fy, o) => {
    const a = x / N * fx, b = y / N * fy, i = a | 0, j = b | 0, u = a - i, v = b - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    const c = (p, q) => grid[((p % fx) * 131 + (q % fy) * 37 + o * 977) & 4095];
    return (c(i, j) * (1 - s) + c(i + 1, j) * s) * (1 - t) + (c(i, j + 1) * (1 - s) + c(i + 1, j + 1) * s) * t;
  };
  const blades = new Float32Array(N * N).fill(0.35);
  for (let k = 0; k < 2600; k++) {
    let x = r() * N, y = r() * N; const a = r() * 6.28, dx = Math.cos(a), dy = Math.sin(a), l = r.range(7, 17), c = r.range(0.15, 1);
    for (let n = 0; n < l; n++, x += dx, y += dy) for (let w = 0; w < (n < l * 0.6 ? 2 : 1); w++) blades[((y + w + N) & 255) * N + ((x + N) & 255)] = c * (0.6 + 0.4 * n / l);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = x + y * N;
    const paint = noise(x, y, 5, 5, 1) * 0.5 + noise(x, y, 17, 17, 2) * 0.3 + noise(x, y, 64, 9, 3) * 0.2;
    const ring = Math.sin((y / N * 9 + noise(x, y, 3, 8, 4) * 1.6) * 6.2832 * 2) * 0.5 + 0.5;
    const wood = ring * 0.35 + noise(x, y, 6, 90, 5) * 0.45 + noise(x, y, 3, 34, 6) * 0.2;
    const grit = noise(x, y, 120, 120, 7) * 0.5 + noise(x, y, 40, 40, 8) * 0.25 + noise(x, y, 7, 7, 9) * 0.25;
    data.set([paint * 255, wood * 255, grit * 255, Math.min(1, blades[i]) * 255], i * 4);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true;
  uDetail.value = t;
}

// ---------- Grundformen, alle mit runden Kanten ----------
// Kasten-Vorlagen: jede Ecke = Vorzeichen (s) plus Richtung (d); so bleibt die Rundung bei jeder Größe gleichmäßig
function boxTemplate(tans) {
  const v = [], idx = [], n = tans.length;
  for (let f = 0; f < 6; f++) {
    const ax = f >> 1, sg = f & 1 ? 1 : -1, u = (ax + 1) % 3, w = (ax + 2) % 3, at = v.length;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const s = [0, 0, 0], d = [0, 0, 0];
      s[ax] = d[ax] = sg; s[u] = i < n / 2 ? -1 : 1; s[w] = j < n / 2 ? -1 : 1; d[u] = tans[i]; d[w] = tans[j];
      const l = Math.hypot(...d); v.push([...s, d[0] / l, d[1] / l, d[2] / l, ax]);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = at + i + j * n, b = a + 1, c = a + n, e = c + 1;
      idx.push(...(sg > 0 ? [a, b, e, a, e, c] : [a, e, b, a, c, e]));
    }
  }
  return { v, idx };
}
const FLAT = boxTemplate([0, 0]), ROUND = boxTemplate([-1, 0, 0, 1]), BEVEL = (() => {
  // Nur 24 Punkte wie ein normaler Kasten, aber mit Fasen dazwischen: wirkt rund und kostet fast nichts
  const t = boxTemplate([0, 0]), idx = t.idx.slice(), find = (s, ax) => t.v.findIndex(p => p[6] === ax && p[0] === s[0] && p[1] === s[1] && p[2] === s[2]);
  const face = (list, out) => {
    const p = list.map(i => t.v[i]), at = q => [q[0] * 4 + q[3], q[1] * 4 + q[4], q[2] * 4 + q[5]], [A, B, C] = [at(p[0]), at(p[1]), at(p[2])];
    const e = B.map((x, i) => x - A[i]), g = C.map((x, i) => x - A[i]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    const l = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? list : [...list].reverse();
    for (let k = 1; k < l.length - 1; k++) idx.push(l[0], l[k], l[k + 1]);
  };
  for (let ax = 0; ax < 3; ax++) for (const p of [-1, 1]) for (const q of [-1, 1]) {
    const u = (ax + 1) % 3, w = (ax + 2) % 3, s = a => { const o = [0, 0, 0]; o[ax] = a; o[u] = p; o[w] = q; return o; }, out = [0, 0, 0]; out[u] = p; out[w] = q;
    face([find(s(-1), u), find(s(1), u), find(s(1), w), find(s(-1), w)], out);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face([0, 1, 2].map(a => find([x, y, z], a)), [x, y, z]);
  return { v: t.v, idx };
})();
// Zylinder: Ringe [Radius, Höhe, Normale radial, Normale hoch], b = Kantenrundung
const tubes = new Map();
function tubeTemplate(n) {
  let t = tubes.get(n); if (t) return t;
  const idx = [], ring = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a), Math.sin(a), i / n]; }), m = n + 1;
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const a = k * m + i, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  for (let i = 1; i < n - 1; i++) idx.push(0, i, i + 1, 3 * m, 3 * m + i + 1, 3 * m + i);
  tubes.set(n, t = { ring, idx }); return t;
}
const pack = g => ({ p: g.attributes.position.array, n: g.attributes.normal.array, uv: g.attributes.uv.array, idx: g.index.array });
// Stein: rundlich, mit Beulen, geteilte Punkte
function stone(w, h) {
  const g = new THREE.SphereGeometry(0.5, w, h), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 9 + 1) * Math.cos(z * 8) + 0.09 * Math.sin(y * 11 + x * 5); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return pack(g);
}
// Rundballen: glatter Zylinder mit weichen Kanten
const bale = n => pack(new THREE.LatheGeometry([[0.001, -.5], [.4, -.5], [.47, -.47], [.5, -.4], [.5, .4], [.47, .47], [.4, .5], [0.001, .5]].map(([x, y]) => new THREE.Vector2(x, y)), n));
const GEO = {
  bale: [bale(14), bale(22)],
  ball: [pack(new THREE.SphereGeometry(0.5, 10, 7)), pack(new THREE.SphereGeometry(0.5, 18, 12))],
  cone: [pack(new THREE.ConeGeometry(0.5, 1, 10)), pack(new THREE.ConeGeometry(0.5, 1, 18))],
  rock: [stone(6, 4), stone(11, 8)],
  torus: [pack(new THREE.TorusGeometry(0.36, 0.14, 6, 12)), pack(new THREE.TorusGeometry(0.36, 0.14, 9, 22))],
};
const Q = new THREE.Quaternion(), E = new THREE.Euler(), R = new THREE.Matrix4(), C = new THREE.Color(), HSL = {};
// Oberfläche nach Farbe: Laub, Holz, Blech/Stein oder Lack. Ausdrücklich möglich: SIDING (Verkleidung), RIBS (Wellblech), GLOSS (Autolack)
export const PAINT = 0, WOOD = 1, METAL = 2, LEAF = 3, SIDING = 4, RIBS = 5, GLOSS = 6, WALL = 7, GLASS = 8, TOWER = 9, BRICK = 10, CONCRETE = 11, PLASTER = 12, SHINGLE = 13, FABRIC = 14, CHROME = 15, STRAW = 16, DIRT = 17, GRAVEL = 18, ASPHALT = 19, TILE = 20;
const colors = new Map();
const look = c => {
  let v = colors.get(c); if (v) return v;
  C.set(c); C.getHSL(HSL, THREE.SRGBColorSpace);
  const h = HSL.h * 360, { s, l } = HSL;
  const kind = h > 75 && h < 150 && s > 0.25 && l < 0.48 ? LEAF : h > 14 && h < 46 && s > 0.12 && s < 0.62 && l < 0.62 ? WOOD : s < 0.13 && l > 0.2 && l < 0.86 ? METAL : PAINT;
  const up = 0.03 * (1 - Math.min(1, Math.max(C.r, C.g, C.b) * 5)); // fast Schwarzes aufhellen, sonst verschluckt das Licht jede Form
  colors.set(c, v = [C.r + up, C.g + up, C.b + up * 1.15, kind]); return v;
};

// Sammelt viele Formen in EINE Geometrie (ein Zeichenaufruf, wichtig fürs Handy)
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.det = []; this.idx = []; }
  get count() { return this.pos.length / 3; }
  // von Hand gerechnet: das läuft beim Weltenbau zehntausendfach
  add(shape, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, kind = -1) {
    const { pos, nor, col, det, idx } = this, base = pos.length / 3, c = look(color);
    if (kind < 0) kind = c[3];
    // Fuß großer Teile etwas dunkler, als läge dort Schatten und Dreck
    const ground = y - sy / 2, foot = shape === 'box' && !rx && !rz && sy > 0.5 && ground < 0.45 ? 0.62 : 1;
    if (this.lift) y += this.lift(x, z);
    const turned = rx || ry || rz;
    let m = null; if (turned) m = R.makeRotationFromQuaternion(Q.setFromEuler(E.set(rx, ry, rz))).elements;
    const shift = kind >= SIDING ? 0 : (x * 1.7 + z * 2.3 + y * 3.1) % 7;
    const put = (a, b, d, nx, ny, nz, u, v, dark) => {
      if (m) {
        pos.push(m[0] * a + m[4] * b + m[8] * d + x, m[1] * a + m[5] * b + m[9] * d + y, m[2] * a + m[6] * b + m[10] * d + z);
        nor.push(m[0] * nx + m[4] * ny + m[8] * nz, m[1] * nx + m[5] * ny + m[9] * nz, m[2] * nx + m[6] * ny + m[10] * nz);
      } else { pos.push(a + x, b + y, d + z); nor.push(nx, ny, nz); }
      col.push(c[0] * dark, c[1] * dark, c[2] * dark); det.push(u + shift, v + shift * 0.6, kind);
    };
    if (shape === 'box') {
      const min = Math.min(sx, sy, sz), leaf = kind === LEAF && min > 0.3;
      const r = leaf ? min * 0.42 : Math.min(min * 0.3, 0.05 + min * 0.06, 0.24), t = r < 0.008 ? FLAT : r > 0.07 ? ROUND : BEVEL;
      const hx = sx / 2 - r, hy = sy / 2 - r, hz = sz / 2 - r;
      for (const [a, b, d, nx, ny, nz, ax] of t.v) {
        const px = a * hx + nx * r, py = b * hy + ny * r, pz = d * hz + nz * r;
        let u = ax === 0 ? pz : px, v = ax === 1 ? pz : py;
        if (kind < SIDING && (ax === 0 ? sz < sy : ax === 1 ? sx < sz : sx < sy)) { const k = u; u = v; v = k; }
        else if (kind === SIDING || kind === TOWER) v += y; else if (kind === RIBS && ax === 1 && sx < sz) { u = pz; v = px; }
        put(px, py, pz, nx, ny, nz, u, v, b < 0 ? foot : 1);
      }
      for (const i of t.idx) idx.push(base + i);
    } else if (shape === 'cyl') {
      const big = Math.max(sx, sz), t = tubeTemplate(big < 0.16 ? 7 : big < 0.6 ? 12 : big < 1.6 ? 20 : 28);
      const bx = Math.min(big * 0.1, sy * 0.3, 0.06), hx = sx / 2, hz = sz / 2, hy = sy / 2;
      for (let k = 0; k < 4; k++) for (const [ca, sa, f] of t.ring) {
        const cap = k === 0 || k === 3, e = cap ? bx : 0, py = k === 0 ? -hy : k === 1 ? -hy + bx : k === 2 ? hy - bx : hy;
        const nx = ca / hx, nz = sa / hz, l = 1 / Math.hypot(nx, nz);
        put(ca * (hx - e), py, sa * (hz - e), cap ? 0 : nx * l, cap ? (k ? 1 : -1) : 0, cap ? 0 : nz * l, cap ? ca * hx : py, cap ? sa * hz : f * 3.14 * big, k < 2 && !rx && !rz && sy > 0.6 && ground < 0.45 ? 0.62 : 1);
      }
      for (const i of t.idx) idx.push(base + i);
    } else {
      const g = GEO[shape][Math.max(sx, sy, sz) > 0.42 ? 1 : 0], { p, n, uv } = g, ix = 1 / sx, iy = 1 / sy, iz = 1 / sz;
      for (let i = 0, j = 0; i < p.length; i += 3, j += 2) {
        const nx = n[i] * ix, ny = n[i + 1] * iy, nz = n[i + 2] * iz, l = 1 / (Math.hypot(nx, ny, nz) || 1);
        put(p[i] * sx, p[i + 1] * sy, p[i + 2] * sz, nx * l, ny * l, nz * l, uv[j] * 3 * sx, uv[j + 1] * 1.5 * sy, 1);
      }
      for (const i of g.idx) idx.push(base + i);
    }
    return this;
  }
  // Ebene Fläche nach oben (Wege, Flecken); round: unregelmäßiger, runder Fleck
  sheet(x, y, z, w, d, color, round = false) {
    const c = look(color), base = this.count, n = round ? 26 : 4;
    if (this.lift) y += this.lift(x, z);
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2, k = round ? 0.5 * (1 + 0.13 * Math.sin(a * 3 + x) + 0.09 * Math.sin(a * 5 + z)) : 0.5;
      const px = round ? Math.cos(a) * k * w : (i === 1 || i === 2 ? -w : w) / 2, pz = round ? Math.sin(a) * k * d : (i > 1 ? -d : d) / 2;
      this.pos.push(x + px, y, z + pz); this.nor.push(0, 1, 0); this.col.push(c[0], c[1], c[2]); this.det.push(px, pz, c[3]);
      if (i > 1) this.idx.push(base, base + i, base + i - 1);
    }
    return this;
  }
  // Glatte Hülle durch Querschnitte entlang z: [z, halbe Breite, unten, oben]. Für Karosserien und alles, was fließt
  loft(rows, color, { x = 0, y = 0, z = 0, ry = 0, power = 4.5, kind = GLOSS } = {}) {
    const c = look(color), n = 24, base = this.count, P = [], cs = Math.cos(ry), sn = Math.sin(ry);
    for (const [rz, w, lo, hi] of rows) for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), e = 2 / power;
      P.push([Math.sign(ca) * Math.abs(ca) ** e * w, (lo + hi) / 2 + Math.sign(sa) * Math.abs(sa) ** e * (hi - lo) / 2, rz]);
    }
    const put = (p, nx, ny, nz) => {
      this.pos.push(p[0] * cs + p[2] * sn + x, p[1] + y, p[2] * cs - p[0] * sn + z); this.nor.push(nx * cs + nz * sn, ny, nz * cs - nx * sn);
      this.col.push(c[0], c[1], c[2]); this.det.push(p[2], p[1] + p[0], kind);
    };
    const m = n + 1, last = rows.length - 1;
    for (let k = 0; k <= last; k++) for (let i = 0; i < m; i++) {
      const a = P[Math.max(0, k - 1) * m + i], b = P[Math.min(last, k + 1) * m + i], u = P[k * m + (i + n - 1) % n], v = P[k * m + (i + 1) % n];
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [v[0] - u[0], v[1] - u[1], v[2] - u[2]];
      let nx = f[1] * e[2] - f[2] * e[1], ny = f[2] * e[0] - f[0] * e[2], nz = f[0] * e[1] - f[1] * e[0]; const l = 1 / (Math.hypot(nx, ny, nz) || 1);
      put(P[k * m + i], nx * l, ny * l, nz * l);
      if (k < last && i < n) { const o = base + k * m + i; this.idx.push(o, o + 1, o + m, o + 1, o + m + 1, o + m); }
    }
    for (const k of [0, last]) {
      const at = this.count;
      for (let i = 0; i < n; i++) { put(P[k * m + i], 0, 0, k ? 1 : -1); if (i > 1) this.idx.push(at, ...(k ? [at + i - 1, at + i] : [at + i, at + i - 1])); }
    }
    return this;
  }
  // Trennt alles ab, was ganz in einem der Rechtecke [x0,z0,x1,z1] liegt (Haushüllen, die beim Eintreten verschwinden)
  split(rects) {
    const out = rects.map(() => new Builder()), n = this.count, of = new Int16Array(n).fill(-1), map = new Int32Array(n), keep = new Builder();
    for (let i = 0; i < n; i++) { const x = this.pos[i * 3], z = this.pos[i * 3 + 2]; for (let k = 0; k < rects.length; k++) { const r = rects[k]; if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) { of[i] = k; break; } } }
    const seen = new Int32Array(n).fill(-1);
    for (let t = 0; t < this.idx.length; t += 3) { const a = this.idx[t], b = this.idx[t + 1], c = this.idx[t + 2], k = of[a] >= 0 && of[a] === of[b] && of[a] === of[c] ? of[a] : -1, to = k < 0 ? keep : out[k]; for (const i of [a, b, c]) { if (seen[i] !== k + 1) { seen[i] = k + 1; map[i] = to.count; for (let q = i * 3; q < i * 3 + 3; q++) { to.pos.push(this.pos[q]); to.nor.push(this.nor[q]); to.col.push(this.col[q]); to.det.push(this.det[q]); } } to.idx.push(map[i]); } }
    this.pos = keep.pos; this.nor = keep.nor; this.col = keep.col; this.det = keep.det; this.idx = keep.idx; return out;
  }
  // Übernimmt alles aus einem anderen Baukasten, um c/s gedreht und verschoben
  append(from, c = 1, s = 0, X = 0, Z = 0) {
    const base = this.count, { pos, nor } = from;
    for (let i = 0; i < pos.length; i += 3) {
      this.pos.push(pos[i] * c + pos[i + 2] * s + X, pos[i + 1], pos[i + 2] * c - pos[i] * s + Z);
      this.nor.push(nor[i] * c + nor[i + 2] * s, nor[i + 1], nor[i + 2] * c - nor[i] * s);
    }
    for (const v of from.col) this.col.push(v);
    for (const v of from.det) this.det.push(v);
    for (const v of from.idx) this.idx.push(base + v);
    return this;
  }
  mesh(material = MAT, cast = true, receive = true) {
    const g = new THREE.BufferGeometry(), n = this.count, nor = new Int8Array(n * 4), col = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { nor[i * 4 + k] = k < 3 ? this.nor[i * 3 + k] * 127 : 0; col[i * 4 + k] = k < 3 ? this.col[i * 3 + k] * 65535 : 65535; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('detail', new THREE.Float32BufferAttribute(this.det, 3));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}
// Heller Rand gegen den Himmel: macht Rundungen sichtbar
const RIM = k => `float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  outgoingLight += uSky * rim * (${k});
  #include <opaque_fragment>`;
export function soft(mat) {
  mat.onBeforeCompile = s => {
    s.uniforms.uSky = uSky;
    s.fragmentShader = 'uniform vec3 uSky;\n' + s.fragmentShader.replace('#include <opaque_fragment>', RIM('0.03 + diffuseColor.rgb * 0.22'));
  };
  mat.customProgramCacheKey = () => 'soft';
  return mat;
}
// Das Material der Welt (PBR): Kachel, Rauheit, Metall und Normale folgen aus der Oberflächenart
export const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
MAT.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uMaps, uSky, uNight, uSnow, uWet });
  // Instanzfarbe streicht nur die Hauswand, nicht Fenster und Türen
  s.vertexShader = 'attribute vec3 detail; varying vec3 vDet; varying vec3 vSeed; varying float vUp; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vDet = detail; vSeed = vec3(0.0); vec3 upN = objectNormal; vec4 wp = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      vSeed = vec3(instanceMatrix[3].xz, 1.0); upN = mat3(instanceMatrix) * upN; wp = instanceMatrix * wp;
    #endif
    vW = (modelMatrix * wp).xyz; vUp = normalize(mat3(modelMatrix) * upN).y;
    // bei Häusern: Höhe über dem eigenen Sockel (für Schmutz und Schatten am Boden)
    #ifdef USE_INSTANCING
      vSeed.z = transformed.y * length(instanceMatrix[1].xyz) + 0.001;
    #endif`).replace('#include <color_vertex>', `#include <color_vertex>
    vColor.rgb = color.rgb;
    #ifdef USE_INSTANCING_COLOR
      if (detail.z > 6.5 && detail.z < 7.5) vColor.rgb *= instanceColor;
    #endif`);
  s.fragmentShader = `uniform vec3 uSky; uniform float uNight; uniform float uSnow; uniform float uWet; varying vec3 vDet; varying vec3 vSeed; varying float vUp; varying vec3 vW;
float rnd2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
${GLSL}
// Raum hinter der Scheibe: Strahl in eine flache Schachtel (Interior Mapping)
vec3 room(vec2 f, vec3 v, float r, float lit) {
  vec3 d = vec3(v.x, v.y, max(v.z, 0.08)); vec3 o = vec3(f * 2.0 - 1.0, 0.0);
  vec3 k = (sign(d) - o) / d; k.z = 1.4 / d.z; float t = min(min(k.x, k.y), k.z); vec3 h = o + d * t;
  vec3 wall = mix(vec3(0.5, 0.36, 0.24), vec3(0.3, 0.38, 0.46), step(0.6, fract(r * 7.1)));
  vec3 c = wall; if (t == k.y) c = d.y < 0.0 ? vec3(0.16, 0.1, 0.07) : vec3(0.75, 0.72, 0.66); if (t == k.x) c = wall * 0.7;
  if (t == k.z) { float furn = step(abs(h.x + 0.4 - fract(r * 3.3)), 0.35) * step(h.y, -0.25); float pic = step(abs(h.x - 0.35), 0.18) * step(abs(h.y - 0.25), 0.16); c = mix(mix(wall, vec3(0.12, 0.08, 0.06), furn), vec3(0.62, 0.5, 0.34), pic); }
  return c * (1.0 - 0.3 * h.z / 1.4) * mix(0.16, 1.0, lit);
}
vec3 lampC = vec3(0.0); float sRough = 0.8, sMetal = 0.0; vec2 sN = vec2(0.0), sM = vec2(0.0);
` + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      float kind = floor(vDet.z + 0.5);
      vec2 m = vDet.xy; float layer = 0.0, size = 2.0, amp = 1.0, bumpK = 1.0; bool house = vSeed.z > 0.0;
      vec3 base = diffuseColor.rgb; float lum = dot(base, vec3(0.3, 0.55, 0.15));
      if (kind == 1.0) { layer = 1.0; sRough = 0.7; }
      else if (kind == 2.0) { layer = 2.0; size = 1.5; sRough = 0.85; }
      else if (kind == 3.0) { layer = 3.0; size = 1.2; sRough = 0.9; }
      else if (kind == 4.0) { layer = 4.0; sRough = 0.65; }
      else if (kind == 5.0) { if (house) { layer = 9.0; sRough = 0.8; } else { layer = 5.0; size = 1.2; sRough = 0.45; sMetal = 0.45; } }
      else if (kind == 6.0) { layer = 0.0; sRough = 0.24; sMetal = 0.2; amp = 0.35; bumpK = 0.2; }
      else if (kind == 7.0) {
        float pickR = rnd2(floor(vSeed.xy * 0.5));
        if (base.r > base.g * 1.45 || (base.r > base.g * 1.12 && pickR < 0.45)) { layer = 6.0; sRough = 0.9; }
        else if (lum > 0.22 && pickR > 0.55) { layer = 4.0; sRough = 0.65; }
        else { layer = 8.0; sRough = 0.92; }
      }
      else if (kind == 0.0) { sRough = 0.6; amp = 0.7; bumpK = 0.6; }
      else if (kind == 8.0) { sRough = 0.08; sMetal = 0.35; amp = 0.0; bumpK = 0.0; }
      else if (kind == 9.0) { layer = 7.0; size = 3.0; sRough = 0.8; }
      else if (kind == 10.0) { layer = 6.0; sRough = 0.9; }
      else if (kind == 11.0) { layer = 7.0; size = 3.0; sRough = 0.88; }
      else if (kind == 12.0) { layer = 8.0; sRough = 0.92; }
      else if (kind == 13.0) { layer = 9.0; sRough = 0.8; }
      else if (kind == 14.0) { layer = 10.0; size = 1.0; sRough = 0.95; }
      else if (kind == 15.0) { layer = 0.0; sRough = 0.22; sMetal = 1.0; amp = 0.3; bumpK = 0.2; }
      else if (kind == 16.0) { layer = 14.0; size = 1.2; sRough = 0.9; }
      else if (kind == 17.0) { layer = 12.0; size = 3.0; sRough = 0.95; }
      else if (kind == 18.0) { layer = 13.0; size = 2.0; sRough = 0.9; }
      else if (kind == 19.0) { layer = 11.0; size = 4.0; sRough = 0.85; }
      else if (kind == 20.0) { layer = 15.0; size = 1.2; sRough = 0.6; }
      sM = m;
      vec4 tx = surf(m, layer, size);
      sN = (tx.ba * 2.0 - 1.0) * bumpK;
      sRough = clamp(sRough * (0.55 + tx.g * 0.6), 0.05, 1.0);
      diffuseColor.rgb *= mix(1.0, tx.r * 2.0, amp);
      if (layer == 6.0) { float mortar = smoothstep(0.66, 0.78, tx.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.38, 0.33) * (0.6 + tx.r * 0.5), mortar); }
      // große Flecken gegen das Kachelmuster
      float blot = texture(uMaps, vec3(vW.xz / 11.3 + vW.y / 7.9, 8.0)).r - 0.46;
      diffuseColor.rgb *= 1.0 + blot * 0.55 * amp;
      // Verwitterung an senkrechten Flächen: Läufer von oben, Spritzschmutz am Sockel
      if (abs(vUp) < 0.5 && kind != 8.0 && kind != 3.0 && kind != 6.0) {
        float run = texture(uMaps, vec3(vec2((vW.x + vW.z) * 0.9, vW.y * 0.09), 8.0)).r;
        diffuseColor.rgb *= 1.0 - smoothstep(0.5, 0.62, run) * 0.2;
        if (kind == 5.0 || kind == 4.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.08, 0.03), smoothstep(0.535, 0.62, run) * (kind == 5.0 ? 0.55 : 0.2));
        if (house) { float h = vSeed.z + blot * 1.6; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.075, 0.055), smoothstep(1.1, 0.05, h) * 0.45); diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 0.9, vSeed.z)); }
      }
      // Moos auf alten Schrägdächern
      if ((layer == 9.0) && vUp > 0.3) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.1, 0.025), smoothstep(0.5, 0.6, texture(uMaps, vec3(vW.xz / 5.0, 8.0)).r) * 0.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.92), uSnow * smoothstep(0.35, 0.75, vUp) * (0.55 + tx.r * 0.5));
      float wet = uWet * (0.45 + 0.55 * smoothstep(0.2, 0.8, vUp));
      diffuseColor.rgb *= 1.0 - wet * 0.22; sRough = mix(sRough, 0.07, wet * 0.75 * smoothstep(0.1, 0.6, vUp) + wet * 0.3);
      // ---- Fenster: Raum dahinter, nachts verschieden beleuchtet ----
      if (kind == 8.0 || kind == 9.0) {
        vec2 cell = kind == 9.0 ? vec2(2.7, 3.5) : vec2(1.6, 2.4);
        vec2 g = m / cell, c = floor(g), f = fract(g), w = max(fwidth(g), vec2(0.001));
        // Zufall je Fenster nach seiner Lage in der Welt: nachts brennt nicht überall oder nirgends Licht
        float r = rnd2(floor(vec2(vW.x + vW.z + 0.4, vW.y - 0.6) / vec2(2.3, 3.1)) + floor(base.rg * 37.0));
        float pane = 1.0;
        if (kind == 9.0) pane = smoothstep(0.08 - w.x, 0.08 + w.x, f.x) * smoothstep(0.92 + w.x, 0.92 - w.x, f.x) * smoothstep(0.2 - w.y, 0.2 + w.y, f.y) * smoothstep(0.88 + w.y, 0.88 - w.y, f.y);
        float far = clamp(max(w.x, w.y) * 3.0 - 0.3, 0.0, 1.0); pane = mix(pane, 0.55, far);
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(g), s1 = dFdy(g); vec3 nn = normalize(vNormal);
        vec3 T = normalize(cross(q1, nn) * s0.x + cross(nn, q0) * s1.x + 1e-6), B = normalize(cross(q1, nn) * s0.y + cross(nn, q0) * s1.y + 1e-6), V = normalize(vViewPosition);
        vec3 ray = vec3(-dot(V, T), -dot(V, B), abs(dot(V, nn)));
        float on = step(0.5, r);
        vec3 inside = mix(room(f, ray, r, 0.6), vec3(0.14, 0.12, 0.1), far);
        float curtain = step(0.7, fract(r * 13.7)) * step(abs(f.x - 0.5), 0.5) * step(0.3, abs(f.x - 0.5));
        inside = mix(inside, vec3(0.45, 0.3, 0.22) * (0.8 + 0.2 * sin(f.x * 60.0)), curtain);
        vec3 glass = mix(vec3(0.035, 0.055, 0.075), inside * 0.35, 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, pane);
        sRough = mix(sRough, 0.07, pane); sMetal = mix(sMetal, 0.55, pane); sN *= 1.0 - pane;
        lampC = on * uNight * pane * inside * mix(vec3(3.4, 2.2, 1.1), vec3(1.6, 2.1, 3.0), step(0.9, r)) * (0.5 + r);
      }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;')
    .replace('#include <normal_fragment_maps>', 'if (dot(sN, sN) > 0.0005) normal = bumped(normal, -vViewPosition, sM, sN);')
    .replace('#include <opaque_fragment>', 'outgoingLight += lampC;\n' + RIM('(kind == 6.0 ? 0.12 : 0.015) + diffuseColor.rgb * 0.12'));
};
