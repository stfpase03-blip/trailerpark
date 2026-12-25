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
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new THREE.ConeGeometry(0.5, 1, 8),
  ball: new THREE.SphereGeometry(0.5, 12, 9),
  rock: new THREE.IcosahedronGeometry(0.5, 0),
  torus: new THREE.TorusGeometry(0.36, 0.14, 6, 12),
};
for (const k in GEO) GEO[k] = GEO[k].index ? GEO[k].toNonIndexed() : GEO[k];
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(),
  E = new THREE.Euler(), V = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

// Sammelt viele Formen in EINE Geometrie (ein Zeichenaufruf, wichtig fürs Handy)
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  add(shape, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) {
    const g = GEO[shape], p = g.attributes.position, n = g.attributes.normal;
    if (this.lift) y += this.lift(x, z);
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
    N.getNormalMatrix(M); C.set(color);
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i).applyMatrix4(M); this.pos.push(V.x, V.y, V.z);
      V.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.nor.push(V.x, V.y, V.z);
      this.col.push(C.r, C.g, C.b);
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
