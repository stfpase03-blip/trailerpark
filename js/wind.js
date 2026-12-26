// Ein Wind für alles und eine Spurenkarte rund um den Spieler:
// Pflanzen lesen daraus, wohin sie sich biegen (Körper) und wo sie noch plattliegen (Reifen)
import * as THREE from 'three';

const N = 128, CELL = .5, SPAN = N * CELL; // 64 m, die Karte wiederholt sich und wandert mit
const data = new Uint8Array(N * N * 4);
const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;

// uWind: Richtung x, Richtung z, Stärke, Phase (läuft bei Sturm schneller)
export const uWind = { value: new THREE.Vector4(.83, .55, .35, 0) };
export const uTrail = { value: tex };
export const uTrailAt = { value: new THREE.Vector2() };
export const windUniforms = { uWind, uTrail, uTrailAt };

export const WIND_GLSL = `
uniform vec4 uWind; uniform sampler2D uTrail; uniform vec2 uTrailAt;
// Böen laufen als sichtbare Wellen in Windrichtung über das Land
float gustAt(vec2 p) {
  float q = dot(p, uWind.xy), r = p.x * -uWind.y + p.y * uWind.x, t = uWind.w;
  float a = sin(q * 0.23 - t * 2.1 + sin(r * 0.11) * 1.6), b = sin(q * 0.077 - t * 0.9 + r * 0.05);
  return smoothstep(0.15, 1.7, a + b);
}
// Verschiebung durch den Wind in Metern je Meter Pflanze
vec2 windAt(vec2 p, float ph) {
  float g = gustAt(p), f = sin(uWind.w * 4.3 + ph + p.x * 1.3 + p.y * 0.9);
  return uWind.xy * uWind.z * (0.05 + g * 0.2 + f * 0.035) + vec2(-uWind.y, uWind.x) * f * 0.02 * (0.3 + uWind.z);
}
`;
// Für Instanzen: h = 0 unten .. 1 Spitze, tall = Pflanzenhöhe in Metern, stiff = wie steif gegen Wind
export const BEND_GLSL = `
varying float vFlat;
#ifdef USE_INSTANCING
vec3 bendPlant(vec3 local, float h, float tall, float stiff) {
  mat3 m = mat3(instanceMatrix);
  vec4 wp = modelMatrix * instanceMatrix * vec4(local, 1.0);
  vec2 off = windAt(wp.xz, instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9) * tall * h * h * stiff;
  float flatness = 0.0, soft = 0.0;
  vec2 d = wp.xz - uTrailAt;
  if (abs(d.x) < 30.0 && abs(d.y) < 30.0) {
    vec4 tr = texture2D(uTrail, wp.xz / ${SPAN.toFixed(1)});
    vec2 dir = tr.rg * 2.008 - 1.0;
    soft = tr.b; flatness = tr.a;
    float push = max(soft, flatness * 0.55);
    // beim Zurückfedern schwingt die Pflanze kurz nach
    float wob = 1.0 + 0.22 * sin(uWind.w * 14.0 + instanceMatrix[3].x * 3.0) * smoothstep(0.02, 0.3, soft) * (1.0 - smoothstep(0.55, 0.9, soft));
    off += dir * push * wob * tall * h * 0.75;
  }
  vFlat = max(flatness, soft * 0.35);
  vec3 w = vec3(off.x, 0.0, off.y);
  local += vec3(dot(m[0], w) / dot(m[0], m[0]), dot(m[1], w) / dot(m[1], m[1]), dot(m[2], w) / dot(m[2], m[2]));
  local.y *= 1.0 - max(flatness * 0.93 * smoothstep(0.02, 0.3, h), soft * 0.4 * h);
  return local;
}
#endif
`;

const STRENGTH = { klar: .35, wolkig: .6, regen: .9, sturm: 1.7, nebel: .12, schnee: .45 };
export const wind = { x: .83, z: .55, s: .35, phase: 0 };
// Wind am Ort, für Rauch und Teilchen: gleiche Wellen wie in den Shadern
export function gust(x, z) {
  const q = x * wind.x + z * wind.z, r = -x * wind.z + z * wind.x, t = wind.phase;
  const v = Math.sin(q * .23 - t * 2.1 + Math.sin(r * .11) * 1.6) + Math.sin(q * .077 - t * .9 + r * .05), k = Math.max(0, Math.min(1, (v - .15) / 1.55));
  return k * k * (3 - 2 * k);
}

// ---------- Spurenkarte ----------
const bx = new Float32Array(N * N), bz = new Float32Array(N * N), soft = new Float32Array(N * N), flat = new Float32Array(N * N);
let ox = null, oz = null, dirty = false;
const wrap = i => ((i % N) + N) % N;
function clearCol(i) { for (let j = 0; j < N; j++) zero(j * N + wrap(i)); }
function clearRow(j) { for (let i = 0; i < N; i++) zero(wrap(j) * N + i); }
function zero(k) { soft[k] = flat[k] = bx[k] = bz[k] = 0; data[k * 4] = data[k * 4 + 1] = 128; data[k * 4 + 2] = data[k * 4 + 3] = 0; dirty = true; }
for (let k = 0; k < N * N; k++) zero(k);

// Ein Körper drückt die Pflanzen weg. r = Radius, track = hinterlässt eine Spur, die lange bleibt
export function stamp(x, z, r, vx = 0, vz = 0, track = false) {
  const R = r + .45, sp = Math.hypot(vx, vz), hx = sp > .5 ? vx / sp : 0, hz = sp > .5 ? vz / sp : 0;
  const i0 = Math.floor((x - R) / CELL), i1 = Math.floor((x + R) / CELL), j0 = Math.floor((z - R) / CELL), j1 = Math.floor((z + R) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const dx = (i + .5) * CELL - x, dz = (j + .5) * CELL - z, d = Math.hypot(dx, dz); if (d > R) continue;
    const k = wrap(j) * N + wrap(i), a = Math.min(1, (R - d) / .55);
    // vom Körper weg, in Fahrtrichtung mitgezogen
    let px = dx / (d || 1) + hx * .9, pz = dz / (d || 1) + hz * .9; const l = Math.hypot(px, pz) || 1; px /= l; pz /= l;
    if (a >= soft[k] * .8) { bx[k] = px; bz[k] = pz; soft[k] = Math.max(soft[k], a); }
    if (track && d < r) { flat[k] = Math.max(flat[k], Math.min(1, a * 1.2)); bx[k] = px; bz[k] = pz; }
  }
  dirty = true;
}
export const flatAt = (x, z) => flat[wrap(Math.floor(z / CELL)) * N + wrap(Math.floor(x / CELL))];

export function updateWind(dt, weather, clock, at) {
  const want = STRENGTH[weather] ?? .4;
  wind.s += (want - wind.s) * Math.min(1, dt * .4); wind.phase += dt * (.55 + wind.s * .75);
  // die Richtung dreht sich langsam
  const a = .6 + Math.sin(clock * .011) * .7 + Math.sin(clock * .0037) * .9; wind.x = Math.cos(a); wind.z = Math.sin(a);
  uWind.value.set(wind.x, wind.z, wind.s, wind.phase);
  // Fenster mitschieben: was neu hineinkommt, ist unberührt
  const i = Math.floor(at.x / CELL), j = Math.floor(at.z / CELL);
  if (ox === null || Math.abs(i - ox) >= N || Math.abs(j - oz) >= N) { for (let k = 0; k < N * N; k++) zero(k); }
  else {
    for (let c = 0; c < Math.abs(i - ox); c++) clearCol(i > ox ? ox + N / 2 + c : ox - N / 2 - 1 - c);
    for (let c = 0; c < Math.abs(j - oz); c++) clearRow(j > oz ? oz + N / 2 + c : oz - N / 2 - 1 - c);
  }
  ox = i; oz = j; uTrailAt.value.set(at.x, at.z);
  // Halme richten sich rasch auf, Fahrspuren erst nach und nach (etwa eine Minute)
  const ds = Math.exp(-dt * 2.6), df = dt / 55;
  for (let k = 0; k < N * N; k++) {
    if (!soft[k] && !flat[k]) continue;
    soft[k] *= ds; if (soft[k] < .012) soft[k] = 0; if (flat[k]) flat[k] = Math.max(0, flat[k] - df);
    const q = k * 4; data[q] = 128 + bx[k] * 127; data[q + 1] = 128 + bz[k] * 127; data[q + 2] = soft[k] * 255; data[q + 3] = flat[k] * 255; dirty = true;
  }
  if (dirty) { tex.needsUpdate = true; dirty = false; }
}
