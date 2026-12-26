// Wohnwagen, Wohnmobil, Pick-up und Lkw (mint.gg, CC0), gepackt mit tools/wagons.py. Gleiche Modelle teilen sich Netz und Bild
import * as THREE from 'three';
const base = new URL('../models/wagen/', import.meta.url).href;
const [info, bin] = await Promise.all([fetch(base + 'wagen.json').then(r => r.json()), fetch(base + 'wagen.bin').then(r => r.arrayBuffer())]);
const geos = {}, mats = {}, loader = new THREE.TextureLoader();
function geo(name) {
  if (geos[name]) return geos[name];
  const m = info[name], q = new Uint16Array(bin, m.pos, m.v * 3), n = new Int8Array(bin, m.nor, m.v * 3), pos = new Float32Array(m.v * 3), nor = new Int8Array(m.v * 4);
  // Mitte im Ursprung, Boden bei 0, Kantenlängen 1: so lässt sich jede Größe einstellen
  for (let i = 0; i < m.v; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = q[i * 3 + k] / 65535 - (k === 1 ? 0 : .5); nor[i * 4 + k] = n[i * 3 + k]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bin, m.uv, m.v * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, m.idx, m.i), 1));
  g.userData.shared = true; return geos[name] = g;
}
function mat(name) {
  if (mats[name]) return mats[name];
  const t = loader.load(base + name + '.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 16;
  return mats[name] = new THREE.MeshPhongMaterial({ map: t, specular: '#555', shininess: 24, emissive: '#fff', emissiveMap: t, emissiveIntensity: .06 });
}
export const ratio = name => info[name].size;
// Ein Wagen als eigenes Objekt. size = [Länge x, Höhe, Tiefe z], tint färbt das Ganze
export function wagon(name, size, tint = '#ffffff') { const m = new THREE.InstancedMesh(geo(name), mat(name), 1); m.setMatrixAt(0, new THREE.Matrix4().makeScale(...size)); m.setColorAt(0, new THREE.Color(tint)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); return m; }
// Viele auf einmal: list [{name, x, y, z, ry, size, tint, off}] ergibt je Modell einen Zeichenaufruf
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const matrix = h => M.compose(V.set(h.x, h.y || 0, h.z), Q.setFromAxisAngle(UP, h.ry || 0), h.off ? S.setScalar(0) : S.set(...h.size));
export function wagons(list, group) {
  const by = {}; for (const h of list) (by[h.name] ||= []).push(h);
  for (const [name, items] of Object.entries(by)) { const m = new THREE.InstancedMesh(geo(name), mat(name), items.length); m.castShadow = m.receiveShadow = true; items.forEach((h, i) => { m.setMatrixAt(i, matrix(h)); m.setColorAt(i, C.set(h.tint || '#ffffff')); h.slot = [m, i]; }); m.computeBoundingSphere(); group.add(m); }
}
export const hideWagon = h => ({ set visible(v) { h.off = !v; const [m, i] = h.slot; m.setMatrixAt(i, matrix(h)); m.instanceMatrix.needsUpdate = true; } });
