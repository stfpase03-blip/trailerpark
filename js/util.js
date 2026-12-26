import * as THREE from 'three';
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
export const uDetail = { value: null }, uSky = { value: new THREE.Color('#a9d8f0') }, uNight = { value: 0 }, uSnow = { value: 0 }, uAutumn = { value: 0 };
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
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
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
const GEO = {
  ball: [pack(new THREE.SphereGeometry(0.5, 8, 6)), pack(new THREE.SphereGeometry(0.5, 16, 11))],
  cone: [pack(new THREE.ConeGeometry(0.5, 1, 6)), pack(new THREE.ConeGeometry(0.5, 1, 14))],
  rock: [stone(6, 4), stone(11, 8)],
  torus: [pack(new THREE.TorusGeometry(0.36, 0.14, 6, 12)), pack(new THREE.TorusGeometry(0.36, 0.14, 9, 22))],
};
const Q = new THREE.Quaternion(), E = new THREE.Euler(), R = new THREE.Matrix4(), C = new THREE.Color(), HSL = {};
// Oberfläche nach Farbe: Laub, Holz, Blech/Stein oder Lack. Ausdrücklich möglich: SIDING (Verkleidung), RIBS (Wellblech), GLOSS (Autolack)
export const PAINT = 0, WOOD = 1, METAL = 2, LEAF = 3, SIDING = 4, RIBS = 5, GLOSS = 6, WALL = 7, GLASS = 8, TOWER = 9;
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
    const foot = shape === 'box' && !rx && !rz && sy > 0.5 && y - sy / 2 < 0.45 ? 0.8 : 1;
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
        put(ca * (hx - e), py, sa * (hz - e), cap ? 0 : nx * l, cap ? (k ? 1 : -1) : 0, cap ? 0 : nz * l, cap ? ca * hx : py, cap ? sa * hz : f * 3.14 * big, 1);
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
    s.fragmentShader = 'uniform vec3 uSky;\n' + s.fragmentShader.replace('#include <opaque_fragment>', RIM('0.05 + diffuseColor.rgb * 0.35'));
  };
  mat.customProgramCacheKey = () => 'soft';
  return mat;
}
export const MAT = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#8a8a8a', shininess: 38 });
MAT.onBeforeCompile = s => {
  s.uniforms.uDetail = uDetail; s.uniforms.uSky = uSky; s.uniforms.uNight = uNight; s.uniforms.uSnow = uSnow;
  // Instanzfarbe streicht nur die Hauswand, nicht Fenster und Türen
  s.vertexShader = 'attribute vec3 detail; varying vec3 vDet; varying vec2 vSeed; varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vDet = detail; vSeed = vec2(0.0); vec3 upN = normal;
    #ifdef USE_INSTANCING
      vSeed = instanceMatrix[3].xz; upN = mat3(instanceMatrix) * upN;
    #endif
    vUp = normalize(mat3(modelMatrix) * upN).y;`).replace('#include <color_vertex>', `vColor = color;
    #ifdef USE_INSTANCING_COLOR
      if (detail.z > 6.5 && detail.z < 7.5) vColor.rgb *= instanceColor;
    #endif`);
  s.fragmentShader = 'uniform sampler2D uDetail; uniform vec3 uSky; uniform float uNight; uniform float uSnow; varying vec3 vDet; varying vec2 vSeed; varying float vUp; vec3 lamp = vec3(0.0);\nfloat rnd2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      float kind = floor(vDet.z + 0.5);
      vec2 at = kind == 1.0 ? vDet.xy * vec2(0.3, 0.8) : kind == 2.0 ? vDet.xy * 0.45 : kind == 3.0 ? vDet.xy * 0.9 : vDet.xy * 0.22;
      vec4 tx = texture2D(uDetail, at);
      if (kind == 1.0) diffuseColor.rgb *= 0.66 + tx.g * 0.62;
      else if (kind == 2.0) diffuseColor.rgb *= 0.84 + tx.b * 0.32;
      else if (kind == 3.0) diffuseColor.rgb *= 0.55 + tx.a * 0.95;
      else if (kind < 5.5) diffuseColor.rgb *= 0.88 + tx.r * 0.24;
      if (kind == 7.0) diffuseColor.rgb *= 0.9 + tx.r * 0.2;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.91, 0.96), uSnow * smoothstep(0.35, 0.75, vUp) * (0.55 + tx.b * 0.6));
      if (kind == 8.0) { float r = rnd2(floor(vDet.xy / vec2(2.4, 3.6)) + floor(vSeed)); if (r > 0.45) lamp = mix(vec3(1.0, 0.72, 0.36), vec3(0.75, 0.85, 1.0), step(0.93, r)) * uNight * (0.5 + r * 0.5); }
      if (kind == 9.0) { // Glasfassade: Fensterraster, nachts brennt hier und da Licht
        vec2 g = vDet.xy / vec2(2.7, 3.5), c = floor(g), f = fract(g), w = fwidth(g); float e = clamp(1.2 - max(w.x, w.y) * 1.6, 0.0, 1.0);
        float pane = smoothstep(0.08 - w.x, 0.08 + w.x, f.x) * smoothstep(0.92 + w.x, 0.92 - w.x, f.x) * smoothstep(0.2 - w.y, 0.2 + w.y, f.y) * smoothstep(0.88 + w.y, 0.88 - w.y, f.y);
        pane = mix(0.55, pane, e); float r = rnd2(c + floor(diffuseColor.rg * 91.0));
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.9 + tx.r * 0.2), mix(vec3(0.1, 0.17, 0.24), uSky * 0.55, 0.35 + 0.3 * r * e), pane);
        if (r > 0.52) lamp = mix(vec3(1.0, 0.74, 0.4), vec3(0.8, 0.88, 1.0), step(0.9, r)) * uNight * pane * (0.35 + r * 0.55);
      }
      if (kind == 4.0) { float p = vDet.y / 0.27, w = fwidth(p), f = fract(p); diffuseColor.rgb *= mix(1.0, 0.72 + 0.28 * smoothstep(0.0, 0.1 + w, f) + 0.05 * (1.0 - f), clamp(1.3 - w * 2.5, 0.0, 1.0)); }
      if (kind == 5.0) { float p = vDet.x / 0.3, w = fwidth(p); diffuseColor.rgb *= mix(0.93, 0.8 + 0.26 * abs(sin(p * 3.14159)), clamp(1.3 - w * 2.5, 0.0, 1.0)); }`)
    .replace('#include <specularmap_fragment>', 'float specularStrength = kind == 6.0 ? 1.5 : kind == 8.0 || kind == 9.0 ? 0.9 : kind == 1.0 ? 0.05 : kind == 3.0 ? 0.02 : 0.1;')
    .replace('#include <opaque_fragment>', 'outgoingLight += lamp;\n' + RIM('(kind == 6.0 || kind == 8.0 ? 0.45 : kind == 9.0 ? 0.2 : 0.04) + diffuseColor.rgb * 0.3'));
};
