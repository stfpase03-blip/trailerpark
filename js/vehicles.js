// Autos zum Klauen: eigene Netze mit drehenden Rädern
import * as THREE from 'three';
import { Builder, MAT, clamp } from './util.js';
import { CARS, CARSIZE, carGeo, geo, wheelsOf } from './models.js';

const tyre = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18).rotateZ(Math.PI / 2);
const tyreMat = new THREE.MeshLambertMaterial({ color: '#1d1f23' });

// Stollen und ein heller Fleck auf der Flanke: so sieht man, dass sich das Rad dreht
function tread(h, r, w) {
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; h.add('box', 0, Math.cos(a) * r, Math.sin(a) * r, w, 0.07, r * 0.26, '#34373d', a); }
  for (const s of [-1, 1]) h.add('box', s * (w / 2 + 0.005), r * 0.72, 0, 0.02, r * 0.16, r * 0.3, '#d8d4c8');
}

// Karosserie aus weichen Querschnitten. o: Ort und Drehung, damit auch Kulissenautos dieselbe Form haben
const TINT = '#4a6b7c';
export function carBody(b, color, o = {}, small = b) {
  const { x = 0, y = 0, z = 0, ry = 0 } = o, cs = Math.cos(ry), sn = Math.sin(ry);
  const at = (t, shape, px, py, pz, sx, sy, sz, c, rx = 0, rz = 0, kind) => t.add(shape, px * cs + pz * sn + x, py + y, pz * cs - px * sn + z, sx, sy, sz, c, rx, ry, rz, kind);
  b.loft([[-2.1, 0.76, 0.54, 0.94], [-2.02, 0.89, 0.44, 1.08], [-1.75, 0.95, 0.36, 1.14], [-1.1, 0.97, 0.32, 1.15], [0, 0.98, 0.3, 1.13], [0.95, 0.97, 0.32, 1.12], [1.55, 0.94, 0.36, 1.05], [1.95, 0.88, 0.42, 0.95], [2.1, 0.76, 0.5, 0.82]], color, o)
    .loft([[-1.62, 0.72, 1.0, 1.12], [-1.1, 0.78, 1.0, 1.58], [-0.75, 0.81, 1.0, 1.73], [0.1, 0.81, 1.0, 1.73], [0.45, 0.79, 1.0, 1.6], [1.12, 0.72, 1.0, 1.08]], TINT, { ...o, power: 3.6 })
    .loft([[-1.08, 0.66, 1.55, 1.62], [-0.8, 0.79, 1.6, 1.77], [-0.3, 0.82, 1.62, 1.81], [0.1, 0.79, 1.6, 1.78], [0.38, 0.66, 1.56, 1.65]], color, { ...o, power: 3 })
    .loft([[-0.42, 0.828, 1.0, 1.75], [-0.3, 0.828, 1.0, 1.75]], color, { ...o, power: 3.6 });
  for (const s of [-1, 1]) {
    at(small, 'box', s * 0.74, 1.36, 0.8, 0.07, 0.86, 0.07, color, -0.9, s * 0.12, 6); // Holm vorn
    at(small, 'box', s * 0.74, 1.38, -1.28, 0.08, 0.72, 0.08, color, 0.78, s * 0.12, 6); // und hinten
    for (const pz of [-1.35, 1.35]) at(b, 'cyl', s * 0.8, 0.47, pz, 1.16, 0.38, 1.16, '#15161a', 0, Math.PI / 2, 0); // Radhaus
    at(small, 'ball', s * 0.64, 0.78, 2.0, 0.34, 0.25, 0.2, '#fff3c4', 0, 0, 6); at(small, 'ball', s * 0.66, 0.84, -2.04, 0.32, 0.2, 0.14, '#ff3a2a', 0, 0, 6);
    at(small, 'box', s * 0.975, 0.84, 0.12, 0.04, 0.05, 0.2, '#c6cbd0'); at(small, 'box', s * 0.99, 0.62, 0, 0.03, 0.07, 1.5, '#c6cbd0');
    at(small, 'ball', s * 1.0, 1.14, 0.72, 0.24, 0.17, 0.13, color, 0, 0, 6);
  }
  at(small, 'box', 0, 0.5, 2.08, 1.7, 0.2, 0.18, '#c6cbd0'); at(small, 'box', 0, 0.52, -2.09, 1.7, 0.2, 0.18, '#c6cbd0');
  at(small, 'box', 0, 0.72, 2.07, 0.8, 0.16, 0.08, '#22252a'); at(small, 'box', 0, 0.76, -2.1, 0.48, 0.14, 0.03, '#f4f1e6');
}
// Auto aus dem Paket, zeigt nach +Z. '#f4f4f4' ist ein Streifenwagen, 'taxi' ein Taxi
let turnNo = 0;
export function makeCar(color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const h = [...color].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, turnNo++), kind = color === '#f4f4f4' ? 'cop' : color === 'taxi' ? 'taxi' : CARS[Math.abs(h) % CARS.length], name = 'auto_' + kind, own = kind !== 'cop' && kind !== 'taxi';
  const m = new THREE.Mesh(own ? carGeo(name, color) : geo(name), MAT); m.scale.setScalar(CARSIZE); m.castShadow = m.receiveShadow = true; body.add(m);
  const wheels = wheelsOf(name).map(([wm, x, y, z]) => { const w = new THREE.Group(), t = new THREE.Mesh(geo(wm), MAT); t.scale.setScalar(CARSIZE); t.castShadow = true; w.position.set(x * CARSIZE, y * CARSIZE, z * CARSIZE); w.add(t); w.rotation.order = 'YXZ'; g.add(w); return w; });
  g.userData = { body, wheels, color, front: wheelsOf(name).map(q => q[4]) }; return g;
}
// Dein Redneck-Pick-up: hochgelegt, dicke Reifen, Überrollbügel, Geweih am Kühler
export function makeTruck() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const b = new Builder(), red = '#a3372a', tan = '#d8c9a0', chrome = '#c6cbd0', black = '#222428';
  b.add('box', 0, 1.0, 0, 1.9, 0.3, 4.6, black)
    .loft([[0.72, 1.04, 1.04, 1.66], [1.3, 1.05, 1.06, 1.68], [1.9, 1.02, 1.08, 1.64], [2.25, 0.96, 1.1, 1.56], [2.42, 0.84, 1.16, 1.46]], red)
    .loft([[1.05, 0.5, 1.62, 1.72], [1.35, 0.56, 1.62, 1.79], [1.8, 0.54, 1.62, 1.77], [2.1, 0.44, 1.56, 1.66]], red, { power: 3 }) // Hutze
    .loft([[-0.7, 1.03, 1.05, 1.68], [-0.62, 1.06, 1.03, 1.71], [0.2, 1.07, 1.03, 1.71], [0.8, 1.05, 1.04, 1.68]], red)
    .loft([[-0.64, 0.88, 1.6, 2.24], [-0.5, 0.93, 1.6, 2.33], [0.4, 0.93, 1.6, 2.33], [0.66, 0.9, 1.6, 2.2], [1.12, 0.84, 1.6, 1.7]], TINT, { power: 4 })
    .loft([[-0.76, 0.82, 2.2, 2.32], [-0.6, 0.95, 2.22, 2.42], [0.1, 0.99, 2.24, 2.47], [0.55, 0.94, 2.22, 2.41], [0.74, 0.8, 2.2, 2.3]], tan, { power: 3.4 })
    .loft([[-0.14, 0.945, 1.6, 2.34], [-0.02, 0.945, 1.6, 2.34]], red, { power: 4 })
    .add('box', 0, 1.2, -1.55, 2.0, 0.1, 1.75, '#4a4038').add('box', 0.98, 1.47, -1.55, 0.14, 0.52, 1.8, red).add('box', -0.98, 1.47, -1.55, 0.14, 0.52, 1.8, red)
    .add('box', 0, 1.47, -2.42, 2.1, 0.52, 0.12, red).add('box', 0, 1.47, -2.49, 1.2, 0.16, 0.02, tan)
    .add('box', 0, 0.98, 2.45, 2.2, 0.3, 0.2, chrome).add('box', 0, 0.98, -2.55, 2.2, 0.26, 0.2, chrome).add('box', 0, 1.36, 2.37, 1.2, 0.34, 0.06, black)
    .add('box', 0.8, 2.0, -0.85, 0.12, 0.95, 0.12, black).add('box', -0.8, 2.0, -0.85, 0.12, 0.95, 0.12, black).add('box', 0, 2.47, -0.85, 1.72, 0.12, 0.12, black)
    .add('box', 0.45, 1.5, -1.9, 0.7, 0.45, 0.5, '#2f6fd0').add('box', 0.45, 1.76, -1.9, 0.74, 0.08, 0.54, '#f2f2f2').add('cyl', -0.45, 1.55, -1.2, 0.5, 0.6, 0.5, '#8a5a32')
    .add('cyl', -0.95, 2.5, -0.55, 0.14, 0.9, 0.14, '#777b80').add('box', 1.2, 1.9, 0.85, 0.12, 0.24, 0.18, black).add('box', -1.2, 1.9, 0.85, 0.12, 0.24, 0.18, black);
  for (const s of [-1, 1]) {
    b.add('box', s * 1.075, 1.3, 0.1, 0.02, 0.22, 3.2, tan).add('ball', s * 0.68, 1.36, 2.36, 0.4, 0.3, 0.24, '#fff3b0', 0, 0, 0, 6).add('box', s * 0.82, 1.5, -2.5, 0.24, 0.24, 0.05, '#ff3a2a')
      .add('box', s * 1.12, 0.75, 0.1, 0.28, 0.1, 1.5, chrome).add('box', s * 0.5, 2.52, 0.55, 0.32, 0.2, 0.16, '#fff3b0')
      .add('box', s * 0.28, 1.72, 2.42, 0.5, 0.06, 0.06, '#e8dcc0', 0, 0, s * 0.45).add('box', s * 0.55, 1.95, 2.42, 0.05, 0.3, 0.05, '#e8dcc0').add('box', s * 0.38, 1.9, 2.42, 0.05, 0.24, 0.05, '#e8dcc0');
    b.add('box', s * 0.86, 1.98, 0.86, 0.08, 0.72, 0.08, red, -0.68, 0, s * 0.1, 6);
    // runde Kotflügel über den Rädern
    for (const z of [1.6, -1.6]) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.5; b.add('box', s * 1.1, 0.62 + Math.cos(a) * 0.76, z + Math.sin(a) * 0.76, 0.42, 0.08, 0.28, black, a); }
  }
  body.add(b.mesh());
  const wheels = [[-1.12, 1.6], [1.12, 1.6], [-1.12, -1.6], [1.12, -1.6]].map(([x, z]) => {
    const w = new THREE.Group(); w.position.set(x, 0.62, z); g.add(w);
    const t = new THREE.Mesh(tyre, tyreMat); t.scale.set(1.3, 1.35, 1.35); t.castShadow = true; w.add(t);
    const h = new Builder(); h.add('cyl', 0, 0, 0, 0.6, 0.48, 0.6, chrome, 0, 0, Math.PI / 2).add('box', 0, 0, 0, 0.5, 0.66, 0.1, '#8d9296').add('box', 0, 0, 0, 0.5, 0.1, 0.66, '#8d9296');
    tread(h, 0.62, 0.46);
    w.add(h.mesh(MAT, false, false)); w.rotation.order = 'YXZ'; return w;
  });
  g.userData = { body, wheels, color: red, own: true };
  return g;
}
// speed: Tempo mit Vorzeichen (rückwärts dreht rückwärts), steer: Lenkeinschlag -1..1
export function rollCar(car, speed, turn, dt, steer = 0) {
  const u = car.userData, fast = Math.abs(speed), r = u.own ? 0.62 : 0.46;
  u.steer = (u.steer || 0) + (-steer * 0.5 - (u.steer || 0)) * Math.min(1, dt * 9);
  u.spin = ((u.spin || 0) + clamp(speed / r, -11, 11) * dt) % (Math.PI * 2); // gedeckelt, sonst scheint das Rad rückwärts zu laufen
  u.wheels.forEach((w, i) => w.rotation.set(u.spin, (u.front ? u.front[i] : i < 2) ? u.steer : 0, 0));
  // Federung: legt sich in Kurven, nickt beim Bremsen und Anfahren und schwingt nach
  const h = Math.min(dt, .05), accel = dt > 0 ? Math.max(-30, Math.min(30, (speed - (u.was ?? speed)) / dt)) : 0; u.was = speed;
  u.ax = (u.ax || 0) + (accel - (u.ax || 0)) * Math.min(1, dt * 8);
  for (const [k, v, want] of [['roll', 'rv', turn * Math.min(1, fast / 12) * 0.11], ['nick', 'nv', Math.max(-.075, Math.min(.075, -u.ax * .0032))]]) {
    u[v] = (u[v] || 0) + ((want - (u[k] || 0)) * 70 - (u[v] || 0) * 7.5) * h; u[k] = (u[k] || 0) + u[v] * h;
  }
  u.body.rotation.z = u.roll; u.body.rotation.x = u.nick;
  u.body.position.y = fast > 0.1 ? Math.sin(performance.now() / 45) * 0.008 + Math.sin(performance.now() / 160) * Math.min(.012, fast * .0006) : 0;
}
export function freeCar(car) { car.traverse(o => { if (o.geometry && o.geometry !== tyre && !o.geometry.userData.shared) o.geometry.dispose(); }); }
