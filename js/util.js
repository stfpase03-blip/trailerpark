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

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  cone: new THREE.ConeGeometry(0.5, 1, 6),
  ball: new THREE.SphereGeometry(0.5, 9, 7),
  rock: new THREE.IcosahedronGeometry(0.5, 0),
  torus: new THREE.TorusGeometry(0.36, 0.14, 5, 10),
};
for (const k in GEO) { const g = GEO[k].index ? GEO[k].toNonIndexed() : GEO[k]; GEO[k] = { p: g.attributes.position.array, n: g.attributes.normal.array }; }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const colors = new Map();
const rgb = c => { let v = colors.get(c); if (!v) { C.set(c); colors.set(c, v = [C.r, C.g, C.b]); } return v; };

// Sammelt viele Formen in EINE Geometrie (ein Zeichenaufruf, wichtig fürs Handy)
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  // von Hand gerechnet: das läuft beim Weltenbau zehntausendfach
  add(shape, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) {
    const g = GEO[shape], p = g.p, n = g.n, [r, gr, bl] = rgb(color), pos = this.pos, nor = this.nor, col = this.col;
    if (this.lift) y += this.lift(x, z);
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
    const m = M.elements, ix = 1 / (sx * sx), iy = 1 / (sy * sy), iz = 1 / (sz * sz);
    for (let i = 0; i < p.length; i += 3) {
      const a = p[i], b = p[i + 1], c = p[i + 2];
      pos.push(m[0] * a + m[4] * b + m[8] * c + x, m[1] * a + m[5] * b + m[9] * c + y, m[2] * a + m[6] * b + m[10] * c + z);
      const u = n[i] * ix, v = n[i + 1] * iy, w = n[i + 2] * iz;
      const nx = m[0] * u + m[4] * v + m[8] * w, ny = m[1] * u + m[5] * v + m[9] * w, nz = m[2] * u + m[6] * v + m[10] * w, l = 1 / Math.hypot(nx, ny, nz);
      nor.push(nx * l, ny * l, nz * l);
      col.push(r, gr, bl);
    }
    return this;
  }
  mesh(material = MAT, cast = true, receive = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
