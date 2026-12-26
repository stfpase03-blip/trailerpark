// Häuser, Möbel, Autos und Tiere von Quaternius (CC0), gepackt mit tools/models.py
import * as THREE from 'three';
import { MAT, METAL, WALL, RIBS } from './util.js';

const base = new URL('../models/world/', import.meta.url).href;
const [info, bin] = await Promise.all([fetch(base + 'world.json').then(r => r.json()), fetch(base + 'world.bin').then(r => r.arrayBuffer())]);
const LIN = Uint16Array.from({ length: 256 }, (_, i) => { const c = i / 255; return Math.round((c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * 65535); });
export const CARS = ['normalcar1', 'normalcar2', 'suv', 'sportscar', 'sportscar2'], CARSIZE = 1.2;
export const has = name => !!info.models[name];
export const sizeOf = name => info.models[name].size;

// Kantige Modelle weich beleuchten: Normalen an gleichen Orten mitteln, harte Knicke bleiben
function soften(pos, nor, stride, limit = .5) {
  const at = new Map(), n = pos.length / 3, key = i => Math.round(pos[i * 3] * 500) + ',' + Math.round(pos[i * 3 + 1] * 500) + ',' + Math.round(pos[i * 3 + 2] * 500);
  for (let i = 0; i < n; i++) { const k = key(i); (at.get(k) || at.set(k, []).get(k)).push(i); }
  const out = nor.slice();
  for (const list of at.values()) for (const i of list) {
    let x = 0, y = 0, z = 0; const a = i * stride, l = Math.hypot(nor[a], nor[a + 1], nor[a + 2]) || 1;
    for (const j of list) { const b = j * stride, m = Math.hypot(nor[b], nor[b + 1], nor[b + 2]) || 1; if ((nor[a] * nor[b] + nor[a + 1] * nor[b + 1] + nor[a + 2] * nor[b + 2]) / (l * m) > limit) { x += nor[b] / m; y += nor[b + 1] / m; z += nor[b + 2] / m; } }
    const q = 127 / (Math.hypot(x, y, z) || 1); out[a] = x * q; out[a + 1] = y * q; out[a + 2] = z * q;
  }
  return out;
}
// Netz im selben Aufbau wie der Baukasten: Ort, Normale, Farbe, Oberfläche
const cache = new Map();
function arrays(name, lod) {
  const m = info.models[name], p = m[lod] || m.hi, n = p.v, q = new Uint16Array(bin, p.pos, n * 3), nn = new Int8Array(bin, p.nor, n * 3), cc = new Uint8Array(bin, p.col, n * 4);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), det = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = m.min[k] + q[i * 3 + k] / 65535 * m.size[k]; nor[i * 4 + k] = nn[i * 3 + k]; col[i * 4 + k] = LIN[cc[i * 4 + k]]; }
    col[i * 4 + 3] = 65535;
    const ax = Math.abs(nn[i * 3]), ay = Math.abs(nn[i * 3 + 1]), az = Math.abs(nn[i * 3 + 2]), [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    det[i * 3] = ax > ay && ax > az ? z : x; det[i * 3 + 1] = ay > ax && ay > az ? z : y; det[i * 3 + 2] = cc[i * 4 + 3];
  }
  return { pos, nor: /^(auto|rad)_/.test(name) ? soften(pos, nor, 4) : nor, col, det, idx: new Uint16Array(bin, p.idx, p.i), n };
}
export function geo(name, lod = 'hi') {
  const key = name + lod; let g = cache.get(key); if (g) return g;
  const a = arrays(name, lod); g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(a.col, 4, true)); g.setAttribute('detail', new THREE.BufferAttribute(a.det, 3)); g.setIndex(new THREE.BufferAttribute(a.idx, 1));
  g.userData.shared = true; cache.set(key, g); return g;
}
// Schreibt ein Modell in einen Baukasten (für Möbel: viele Teile, ein Zeichenaufruf). tint färbt den Lack
const raw = new Map(), C = new THREE.Color();
export function put(b, name, x, y, z, s = 1, ry = 0, tint = null, sy = s) {
  let a = raw.get(name); if (!a) raw.set(name, a = arrays(name, 'hi'));
  const base = b.count, c = Math.cos(ry), t = Math.sin(ry), m = info.models[name], mx = -(m.min[0] + m.size[0] / 2) * s, mz = -(m.min[2] + m.size[2] / 2) * s, my = -m.min[1] * sy;
  if (tint) C.set(tint);
  for (let i = 0; i < a.n; i++) {
    const px = a.pos[i * 3] * s + mx, pz = a.pos[i * 3 + 2] * s + mz, nx = a.nor[i * 4] / 127, nz = a.nor[i * 4 + 2] / 127, own = tint && a.det[i * 3 + 2] === WALL;
    b.pos.push(px * c + pz * t + x, a.pos[i * 3 + 1] * sy + my + y, pz * c - px * t + z); b.nor.push(nx * c + nz * t, a.nor[i * 4 + 1] / 127, nz * c - nx * t);
    b.col.push(own ? C.r : a.col[i * 4] / 65535, own ? C.g : a.col[i * 4 + 1] / 65535, own ? C.b : a.col[i * 4 + 2] / 65535);
    b.det.push(a.det[i * 3] * s, a.det[i * 3 + 1] * s, a.det[i * 3 + 2]);
  }
  for (const i of a.idx) b.idx.push(base + i);
  return b;
}

// ---------- Häuser: gleiche Modelle einer Kachel teilen sich einen Zeichenaufruf ----------
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3();
const matrix = h => M.compose(V.set(h.x, h.y, h.z), Q.setFromAxisAngle(UP, h.ry), S.setScalar(h.off ? 0 : h.s));
export function houses(list, group) {
  const by = {}, near = new THREE.Group(), far = new THREE.Group();
  for (const h of list) (by[h.name] ||= []).push(h);
  for (const [name, items] of Object.entries(by)) for (const [lod, g] of [['hi', near], ['lo', far]]) {
    const mesh = new THREE.InstancedMesh(geo(name, lod), MAT, items.length); mesh.castShadow = lod === 'hi'; mesh.receiveShadow = true;
    items.forEach((h, i) => { mesh.setMatrixAt(i, matrix(h)); mesh.setColorAt(i, C.set(h.tint || '#e6dcc8')); (h.slots ||= []).push([mesh, i]); });
    mesh.computeBoundingSphere(); g.add(mesh);
  }
  group.add(near, far); far.visible = false;
  return { near, far };
}
// Haus aus- und einblenden, wenn man drinnen steht
export const curtain = (h, extra = []) => ({ set visible(v) { h.off = !v; for (const [mesh, i] of h.slots || []) { mesh.setMatrixAt(i, matrix(h)); mesh.instanceMatrix.needsUpdate = true; } for (const e of extra) if (e) e.visible = v; } });
// Grundriss der Wände auf Augenhöhe (ohne Dachüberstand, Treppen und Balkone)
const plans = new Map();
export function plan(name) {
  let p = plans.get(name); if (p) return p;
  const a = arrays(name, 'hi'); p = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  for (let i = 0; i < a.n; i++) if (a.det[i * 3 + 2] === WALL && a.pos[i * 3 + 1] < 3.4) { const x = a.pos[i * 3], z = a.pos[i * 3 + 2]; p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.z0 = Math.min(p.z0, z); p.z1 = Math.max(p.z1, z); }
  plans.set(name, p); return p;
}

// ---------- Tiere: gespeicherte Einzelbilder, dazwischen wird weich überblendet ----------
const animalGeo = {};
export const ANIMALS = Object.keys(info.animals);
function frames(name) {
  if (animalGeo[name]) return animalGeo[name];
  const a = info.animals[name], total = a.clips.reduce((n, c) => n + c[1], 0), q = new Uint16Array(bin, a.pos, a.v * 3 * total), pos = [];
  for (let f = 0; f < total; f++) { const p = new Float32Array(a.v * 3); for (let i = 0; i < p.length; i++) p[i] = a.min[i % 3] + q[f * a.v * 3 + i] / 65535 * a.size[i % 3]; pos.push(new THREE.BufferAttribute(p, 3)); }
  const cc = new Uint8Array(bin, a.col, a.v * 3), col = new THREE.BufferAttribute(Uint16Array.from(cc, v => LIN[v]), 3, true), nor = new THREE.BufferAttribute(soften(pos[0].array, new Int8Array(bin, a.nor, a.v * 3), 3), 3, true), idx = new THREE.BufferAttribute(new Uint16Array(bin, a.idx, a.i), 1);
  const clips = {}; let at = 0;
  for (const [k, n, d] of a.clips) {
    clips[k] = { d, geos: Array.from({ length: n }, (_, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos[at + i]); g.setAttribute('next', pos[at + (i + 1) % n]); g.setAttribute('normal', nor); g.setAttribute('color', col); g.setIndex(idx); return g; }) };
    at += n;
  }
  return animalGeo[name] = clips;
}
export function makeAnimal(name) {
  const clips = frames(name), blend = { value: 0 }, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = s => { s.uniforms.uBlend = blend; s.vertexShader = 'attribute vec3 next; uniform float uBlend;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = mix(position, next, uBlend);'); };
  mat.customProgramCacheKey = () => 'tier';
  const mesh = new THREE.Mesh(clips.Idle.geos[0], mat); mesh.castShadow = true; mesh.frustumCulled = false;
  const g = new THREE.Group(); g.add(mesh); let t = Math.random() * 3;
  g.userData.pose = (clip, dt, speed = 1) => { const c = clips[clip], n = c.geos.length; t += dt * speed; const f = (t / c.d % 1) * n, i = Math.floor(f) % n; mesh.geometry = c.geos[i]; blend.value = n > 1 ? f - Math.floor(f) : 0; };
  g.userData.free = () => mat.dispose();
  return g;
}

// ---------- Autos ----------
const painted = new Map();
export function carGeo(name, color) {
  const key = name + color; let g = painted.get(key); if (g) return g;
  const src = geo(name); g = src.clone(); const col = g.attributes.color, det = g.attributes.detail; C.set(color);
  for (let i = 0; i < col.count; i++) if (det.getZ(i) === WALL) { col.setXYZ(i, C.r, C.g, C.b); det.setZ(i, 6); }
  g.userData.shared = true; painted.set(key, g); return g;
}
export const wheelsOf = name => info.models[name].wheels;
