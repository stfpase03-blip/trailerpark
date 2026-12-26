// Boden: je Kachel zwei kleine Bilder (Farbe und Bodenart), in die Wege, Flecken und Kontaktschatten gemalt werden.
// Gras, Erde, Kies, Asphalt und Platten gehen dadurch weich und ausgefranst ineinander über.
import { windUniforms } from './wind.js';
import * as THREE from 'three';
import { uSnow, uAutumn, uWet } from './util.js';
import { uMaps, GLSL } from './tex.js';

export const GRASS = 0, DIRT = 1, GRAVEL = 2, ASPHALT = 3, PAVE = 4;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const GRID = new Float32Array(4096); { let s = 4711; for (let i = 0; i < 4096; i++) GRID[i] = (s = (s * 16807) % 2147483647) / 2147483647; }
const lat = (i, j) => GRID[((i & 63) + (j & 63) * 64)];
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (lat(i, j) * (1 - s) + lat(i + 1, j) * s) * (1 - t) + (lat(i, j + 1) * (1 - s) + lat(i + 1, j + 1) * s) * t; }

// Welche Bodenart steckt hinter einer Farbe?
const C = new THREE.Color(), HSL = {}, types = new Map();
export function typeOf(color) {
  let v = types.get(color); if (v !== undefined) return v;
  C.set(color); C.getHSL(HSL, THREE.SRGBColorSpace);
  const h = HSL.h * 360, { s, l } = HSL;
  v = h > 65 && h < 160 && s > .15 ? GRASS : s < .09 ? (l < .5 ? ASPHALT : PAVE) : s < .2 && l > .5 ? PAVE : h > 25 && h < 55 && l > .52 ? GRAVEL : DIRT;
  types.set(color, v); return v;
}
const rgb = new Map();
function bytes(color) { let v = rgb.get(color); if (!v) { C.set(color); const n = C.getHex(THREE.SRGBColorSpace); rgb.set(color, v = [n >> 16 & 255, n >> 8 & 255, n & 255]); } return v; }

export class Paint {
  constructor(X, Z, res = 128, color = '#8fae5a') {
    this.X = X; this.Z = Z; this.res = res; this.step = 64 / res;
    this.col = new Uint8Array(res * res * 4); this.wgt = new Uint8Array(res * res * 4);
    this.fill(color);
  }
  fill(color) { const c = bytes(color), t = typeOf(color), { col, wgt } = this; for (let i = 0; i < col.length; i += 4) { col[i] = c[0]; col[i + 1] = c[1]; col[i + 2] = c[2]; col[i + 3] = 255; wgt[i] = wgt[i + 1] = wgt[i + 2] = wgt[i + 3] = 0; if (t) wgt[i + t - 1] = 255; } }
  // einen Bildpunkt mit Deckkraft a übermalen
  set(k, c, t, a) {
    const o = k * 4, { col, wgt } = this, b = 1 - a;
    col[o] = col[o] * b + c[0] * a; col[o + 1] = col[o + 1] * b + c[1] * a; col[o + 2] = col[o + 2] * b + c[2] * a;
    for (let q = 0; q < 4; q++) wgt[o + q] = wgt[o + q] * b + (t === q + 1 ? 255 * a : 0);
  }
  // Fläche in Weltkoordinaten; round: Fleck; rough: wie stark der Rand ausfranst (Meter); soft: Übergang
  rect(x, z, w, d, color, { round = false, rough = .35, soft = .25, alpha = 1, type = typeOf(color) } = {}) {
    const c = bytes(color), { X, Z, res, step } = this, m = rough + soft;
    const i0 = Math.max(0, Math.floor((x - m - X) / step)), i1 = Math.min(res - 1, Math.ceil((x + w + m - X) / step)), j0 = Math.max(0, Math.floor((z - m - Z) / step)), j1 = Math.min(res - 1, Math.ceil((z + d + m - Z) / step));
    const cx = x + w / 2, cz = z + d / 2, hw = w / 2, hd = d / 2;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = X + (i + .5) * step, pz = Z + (j + .5) * step;
      let inside = round ? (1 - Math.hypot((px - cx) / hw, (pz - cz) / hd)) * Math.min(hw, hd) : Math.min(hw - Math.abs(px - cx), hd - Math.abs(pz - cz));
      // Kachelränder nicht anfressen, sonst sieht man Nähte
      const edge = (x <= X && px - X < 2) || (z <= Z && pz - Z < 2) || (x + w >= X + 64 && X + 64 - px < 2) || (z + d >= Z + 64 && Z + 64 - pz < 2);
      if (rough && !edge) inside += (noise(px * 1.1, pz * 1.1) - .5) * rough * 1.6 + (noise(px * 3.3 + 7, pz * 3.3) - .5) * rough * .7;
      const a = smooth(-soft, soft, inside) * alpha;
      if (a > .004) this.set(j * res + i, c, type, a);
    }
  }
  // Kontaktschatten rund um etwas, das auf dem Boden steht (eingebackene Verschattung)
  shade(x0, z0, x1, z1, reach = 1, strength = .45, round = false) {
    const { X, Z, res, step, col } = this;
    const i0 = Math.max(0, Math.floor((x0 - reach - X) / step)), i1 = Math.min(res - 1, Math.ceil((x1 + reach - X) / step)), j0 = Math.max(0, Math.floor((z0 - reach - Z) / step)), j1 = Math.min(res - 1, Math.ceil((z1 + reach - Z) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = X + (i + .5) * step, pz = Z + (j + .5) * step, d = round ? Math.max(0, Math.hypot(px - (x0 + x1) / 2, pz - (z0 + z1) / 2) - (x1 - x0) / 2) : Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(z0 - pz, 0, pz - z1));
      if (d >= reach) continue;
      const k = 1 - strength * (1 - d / reach) ** 2, o = (j * res + i) * 4; col[o] *= k; col[o + 1] *= k; col[o + 2] *= k;
    }
  }
  // wie grün und frei ist der Boden hier? (für das Gras)
  at(x, z) {
    const i = clamp(Math.floor((x - this.X) / this.step), 0, this.res - 1), j = clamp(Math.floor((z - this.Z) / this.step), 0, this.res - 1), o = (j * this.res + i) * 4, w = this.wgt, c = this.col;
    return { grass: 1 - Math.min(1, (w[o] + w[o + 1] * 1.3 + w[o + 2] * 2 + w[o + 3] * 2) / 200), r: c[o], g: c[o + 1], b: c[o + 2] };
  }
  textures() {
    const make = (data, srgb) => { const t = new THREE.DataTexture(data, this.res, this.res); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    return { col: make(this.col, true), wgt: make(this.wgt, false) };
  }
}

// ---------- Material ----------
const COMMON = /* glsl */`
  float big = texture(uMaps, vec3(vW.xz / 23.0, 8.0)).r, mid = texture(uMaps, vec3(vW.zx / 6.7 + 0.31, 7.0)).r;
`;
export function groundMaterial(paint) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const t = paint.textures(), U = { uCol: { value: t.col }, uWgt: { value: t.wgt }, uAt: { value: new THREE.Vector2(paint.X, paint.Z) } };
  m.userData.tex = t;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uMaps, uSnow, uAutumn, uWet, uTrail: windUniforms.uTrail, uTrailAt: windUniforms.uTrailAt });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = `uniform sampler2D uTrail; uniform vec2 uTrailAt; uniform sampler2D uCol; uniform sampler2D uWgt; uniform vec2 uAt; uniform float uSnow; uniform float uAutumn; uniform float uWet; varying vec3 vW;
${GLSL}
float sRough = 0.9; vec2 sN = vec2(0.0);
` + s.fragmentShader
      // Reifenspuren drücken sich auch in den Boden
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (abs(vW.x - uTrailAt.x) < 30.0 && abs(vW.z - uTrailAt.y) < 30.0) diffuseColor.rgb *= 1.0 - smoothstep(0.1, 0.8, texture2D(uTrail, vW.xz / 64.0).a) * 0.34;`)
      .replace('#include <color_fragment>', `${COMMON}
      vec4 fine = surf(vW.xz + big * 3.0, 12.0, 1.7);
      // Ränder leicht verwackeln, damit nirgends eine gerade Linie entsteht
      vec2 uv = (vW.xz - uAt + (vec2(fine.r, mid) - 0.5) * vec2(0.3, 0.55)) / 64.0;
      uv = clamp(uv, 0.5 / 256.0, 1.0 - 0.5 / 256.0);
      vec4 w = texture2D(uWgt, uv); vec3 tint = texture2D(uCol, (vW.xz - uAt) / 64.0).rgb;
      vec4 tg = surf(vW.xz, 14.0, 2.6), td = surf(vW.xz, 12.0, 3.0), tv = surf(vW.xz, 13.0, 2.0), ta = surf(vW.xz, 11.0, 4.0), tp = surf(vW.xz, 15.0, 2.4);
      float wg = max(0.0, 1.0 - w.r - w.g - w.b - w.a);
      // nach Höhe mischen: Steine und Halme ragen aus dem Nachbarn heraus
      float kg = wg * (0.3 + tg.r), kd = w.r * (0.3 + td.r), kv = w.g * (0.3 + tv.r), ka = w.b * 1.1, kp = w.a * 1.1;
      float top = max(max(kg, kd), max(kv, max(ka, kp))) - 0.14;
      kg = max(kg - top, 0.0); kd = max(kd - top, 0.0); kv = max(kv - top, 0.0); ka = max(ka - top, 0.0); kp = max(kp - top, 0.0);
      float sum = kg + kd + kv + ka + kp + 1e-5; kg /= sum; kd /= sum; kv /= sum; ka /= sum; kp /= sum;
      vec4 tx = tg * kg + td * kd + tv * kv + ta * ka + tp * kp;
      sN = (tx.ba * 2.0 - 1.0) * (0.55 * kg + 1.0 * (1.0 - kg));
      sRough = clamp(kg * 0.95 + kd * 0.94 + kv * 0.82 + ka * (0.55 + ta.g * 0.4) + kp * (0.45 + tp.g * 0.45), 0.05, 1.0);
      diffuseColor.rgb = tint * mix(1.0, tx.r * 2.0, 0.9);
      float blot = big - 0.46, spot = mid - 0.46;
      diffuseColor.rgb *= 1.0 + blot * (0.55 * kg + 0.3) + spot * 0.3;
      // Wiese: trockene und saftige Stellen
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.3, 1.08, 0.62), vec3(0.8, 0.96, 0.9), smoothstep(0.4, 0.55, mid)), kg * smoothstep(0.035, 0.1, abs(big - 0.47)));
      // Reifenspuren und Ölflecken auf Asphalt
      diffuseColor.rgb *= 1.0 - ka * smoothstep(0.56, 0.64, texture(uMaps, vec3(vW.xz / 3.7, 8.0)).r) * 0.28;
      float green = kg;
      float lying = surf(vW.xz, 3.0, 0.9).r;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.3, 0.09, 0.01), vec3(0.45, 0.22, 0.02), mid), uAutumn * smoothstep(0.62, 0.8, lying * 0.6 + big) * (green * 0.7 + ka * 0.2));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.83, 0.93) * (0.85 + tx.r * 0.25), uSnow * smoothstep(0.2, 0.6, big * 0.7 + tx.r * 0.35 + green * 0.2));
      // Regen: dunkler, glänzend, Pfützen in den Senken
      float hard = ka + kp + kv * 0.6 + kd * 0.7;
      diffuseColor.rgb *= 1.0 - uWet * (0.3 + 0.26 * hard);
      float pud = uWet * min(hard, 1.0) * puddle(vW.xz);
      sRough = mix(mix(sRough, sRough * 0.45, uWet), 0.02, pud); sN *= 1.0 - pud;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.245, 0.31), pud * 0.8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(sN.x, 0.0, sN.y, 0.0)).xyz * 0.9);');
  };
  m.customProgramCacheKey = () => 'boden';
  return m;
}
export function dropGround(mesh) { const t = mesh.material.userData.tex; t.col.dispose(); t.wgt.dispose(); mesh.material.dispose(); }

// Ebenes Stück mit sanftem Relief: nur dort, wo Gras oder Erde liegt, und nur nach unten (Figuren laufen auf 0)
export function flatMesh(paint, x, z, w, d) {
  const nx = Math.ceil(w / 1.6), nz = Math.ceil(d / 1.6), g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2).translate(x + w / 2, 0, z + d / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), pz = p.getZ(i), inX = px - paint.X, inZ = pz - paint.Z, rim = smooth(0, 3, Math.min(inX, 64 - inX, inZ, 64 - inZ));
    const soft = paint.at(px, pz).grass;
    p.setY(i, -.005 - soft * rim * (noise(px / 3.1, pz / 3.1) * .16 + noise(px / 1.3, pz / 1.3) * .05));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMaterial(paint)); m.receiveShadow = true; m.userData.ground = true;
  return m;
}
