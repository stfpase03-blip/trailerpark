// Alles, was im Wind hängt: Wäsche, Fahnen, Kabel, Schilder an Ketten.
// Je Kachel ein Netz; "hang" sagt jedem Punkt, wie weit er sich bewegen darf und wie er schwingt
import * as THREE from 'three';
import { windUniforms, WIND_GLSL } from './wind.js';
import { uSnow } from './util.js';

const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
mat.onBeforeCompile = s => {
  Object.assign(s.uniforms, windUniforms); s.uniforms.uSnow = uSnow;
  s.vertexShader = 'attribute vec3 hang; ' + WIND_GLSL + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    // hang: Ausschlag in Metern, Versatz, Art (0 Tuch, 1 Fahne, 2 Kabel, 3 Schild)
    if (hang.x > 0.0) {
      vec2 w = uWind.xy; float g = gustAt(position.xz), t = uWind.w, k = uWind.z;
      if (hang.z < 0.5) { float s1 = sin(t * 3.4 + hang.y + position.x * 2.0 + position.z * 2.0); float lift = k * (0.35 + g * 0.8); transformed.xz += w * hang.x * (lift + s1 * 0.16 * (0.4 + k)); transformed.y += hang.x * lift * lift * 0.45; }
      else if (hang.z < 1.5) { float wave = sin(t * 7.0 - hang.y * 5.0) * hang.y; transformed.xz += vec2(-w.y, w.x) * wave * 0.22 * (0.4 + k); transformed.y += -hang.x * clamp(0.75 - k * 0.55 - g * 0.3, 0.0, 0.75) + wave * 0.05; transformed.xz += w * hang.y * 0.12 * (k + g); }
      else if (hang.z < 2.5) { float s2 = sin(t * 1.9 + hang.y); transformed.xz += w * hang.x * (s2 * 0.5 + g) * k * 0.35; transformed.y += hang.x * s2 * 0.05 * k; }
      else { float s3 = sin(t * 2.3 + hang.y) * (0.12 + k * 0.3 + g * 0.35 * k); transformed.xz += w * hang.x * s3; transformed.y += hang.x * s3 * s3 * 0.3; }
    }`);
  s.fragmentShader = 'uniform float uSnow;\n' + s.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.95), uSnow * 0.25);')
    ;
};

const C = new THREE.Color();
export class Cloth {
  constructor(lift) { this.pos = []; this.col = []; this.hang = []; this.nor = []; this.idx = []; this.lift = lift; }
  // Raster aus (nx+1)*(ny+1) Punkten; f(u, v) liefert [x, y, z, Ausschlag, Versatz, Art]
  grid(nx, ny, color, normal, f) {
    const b = this.pos.length / 3; C.set(color);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const [x, y, z, a, p, k] = f(i / nx, j / ny); this.pos.push(x, y + (this.lift ? this.lift(x, z) : 0), z); this.col.push(C.r, C.g, C.b); this.hang.push(a, p, k); this.nor.push(...normal);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i; this.idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    return this;
  }
  // Kabel zwischen zwei Punkten mit Durchhang
  cable(a, b, sag = .6, color = '#1c1e22', w = .02) {
    for (const [dx, dy] of [[w, 0], [0, w]]) this.grid(12, 1, color, [0, 1, 0], (u, v) => {
      const s = 4 * u * (1 - u), x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - s * sag, z = a[2] + (b[2] - a[2]) * u, len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      return [x - (b[2] - a[2]) / len * dx * (v - .5) * 2, y + (v - .5) * 2 * dy, z + (b[0] - a[0]) / len * dx * (v - .5) * 2, s * sag, a[0] * .3 + a[2] * .2, 2];
    });
    return this;
  }
  // Wäscheleine entlang x (turn 0) oder z (turn 1); r ist der Zufall der Kachel
  laundry(x, z, len, turn, r) {
    const at = (u, y) => turn ? [x, y, z - len / 2 + len * u] : [x - len / 2 + len * u, y, z], n = turn ? [1, 0, 0] : [0, 0, 1];
    this.cable(at(0, 1.85), at(1, 1.85), .08, '#c8c4ba', .012);
    let u = .06; const COL = ['#e8e4d8', '#c4392f', '#3a6fa8', '#e8b83a', '#6a9a5a', '#d88aa8', '#f4f4f4', '#41464f'];
    while (u < .9) {
      const w = r.range(.34, .7), h = r.range(.45, .9), c = r.pick(COL), du = w / len, u0 = u, ph = r() * 6, shirt = r() < .4;
      if (u0 + du > .96) break;
      this.grid(3, 3, c, n, (i, j) => { const [px, py, pz] = at(u0 + du * (shirt && j > .4 ? .2 + i * .6 : i), 1.83 - h * j - Math.sin(Math.PI * (u0 + du * i)) * .08); return [px, py, pz, h * j * .55, ph + i, 0]; });
      u += du + r.range(.04, .1);
    }
    return this;
  }
  flag(x, z, height, colors, w = 1.5, h = .95) {
    colors.forEach((c, k) => this.grid(8, 1, c, [0, 0, 1], (u, v) => [x + .06 + u * w, height - .1 - (k + v) * h / colors.length, z, u * .9, u, 1]));
    return this;
  }
  // Brett an zwei Ketten unter einem Ausleger
  board(x, y, z, colors, ph = 0) {
    for (const s of [-.4, .4]) this.grid(1, 3, '#3a3d42', [0, 0, 1], (u, v) => [x + s + (u - .5) * .03, y - v * .28, z, v * .28, ph, 3]);
    colors.forEach((c, k) => this.grid(1, 1, c, [0, 0, 1], (u, v) => { const d = .28 + (k + v) * .62 / colors.length; return [x - .55 + u * 1.1, y - d, z, d, ph, 3]; }));
    return this;
  }
  get count() { return this.idx.length; }
  mesh() {
    const g = new THREE.BufferGeometry(), a = (n, d) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, 3));
    a('position', this.pos); a('normal', this.nor); a('color', this.col); a('hang', this.hang); g.setIndex(this.idx); g.computeBoundingSphere(); g.boundingSphere.radius += 2;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  }
}
