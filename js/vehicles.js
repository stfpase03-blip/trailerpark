// Autos zum Klauen: eigene Netze mit drehenden Rädern
import * as THREE from 'three';
import { Builder, MAT, clamp } from './util.js';

const tyre = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18).rotateZ(Math.PI / 2);
const tyreMat = new THREE.MeshLambertMaterial({ color: '#1d1f23' });

// Stollen und ein heller Fleck auf der Flanke: so sieht man, dass sich das Rad dreht
function tread(h, r, w) {
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; h.add('box', 0, Math.cos(a) * r, Math.sin(a) * r, w, 0.07, r * 0.26, '#34373d', a); }
  for (const s of [-1, 1]) h.add('box', s * (w / 2 + 0.005), r * 0.72, 0, 0.02, r * 0.16, r * 0.3, '#d8d4c8');
}

// Auto zeigt nach +Z
export function makeCar(color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const b = new Builder(), glass = '#8fb8cc', chrome = '#c6cbd0';
  b.add('box', 0, 0.78, 0, 1.95, 0.6, 4.1, color).add('box', 0, 1.14, 1.35, 1.85, 0.14, 1.35, color).add('box', 0, 1.14, -1.55, 1.85, 0.14, 0.95, color)
    .add('box', 0, 1.42, -0.35, 1.76, 0.62, 2.05, glass).add('box', 0, 1.78, -0.45, 1.8, 0.14, 1.75, color)
    .add('box', 0, 1.42, 0.72, 1.78, 0.75, 0.08, color, -0.55).add('box', 0, 1.42, -0.45, 1.8, 0.62, 0.12, color)
    .add('box', 0, 0.62, 2.09, 2.0, 0.24, 0.14, chrome).add('box', 0, 0.62, -2.09, 2.0, 0.24, 0.14, chrome).add('box', 0, 0.86, 2.07, 0.9, 0.22, 0.04, '#2a2c30')
    .add('box', 0, 0.82, -2.11, 0.5, 0.2, 0.02, '#f4f1e6').add('box', 0.96, 0.85, 0.2, 0.04, 0.08, 0.35, chrome).add('box', -0.96, 0.85, 0.2, 0.04, 0.08, 0.35, chrome)
    .add('box', 0.985, 0.62, -0.9, 0.02, 0.3, 0.6, '#8a5230').add('box', 1.07, 1.3, 0.8, 0.16, 0.18, 0.1, color).add('box', -1.07, 1.3, 0.8, 0.16, 0.18, 0.1, color);
  for (const s of [-0.68, 0.68]) b.add('box', s, 0.9, 2.08, 0.34, 0.2, 0.05, '#fff3b0').add('box', s, 0.9, -2.08, 0.34, 0.2, 0.05, '#ff3a2a');
  body.add(b.mesh());
  const wheels = [[-0.98, 1.35], [0.98, 1.35], [-0.98, -1.35], [0.98, -1.35]].map(([x, z]) => {
    const w = new THREE.Group(); w.position.set(x, 0.46, z); g.add(w);
    const t = new THREE.Mesh(tyre, tyreMat); t.castShadow = true; w.add(t);
    const h = new Builder(); h.add('cyl', 0, 0, 0, 0.45, 0.38, 0.45, chrome, 0, 0, Math.PI / 2).add('box', 0, 0, 0, 0.4, 0.5, 0.08, '#8d9296').add('box', 0, 0, 0, 0.4, 0.08, 0.5, '#8d9296');
    tread(h, 0.46, 0.34);
    w.add(h.mesh(MAT, false, false)); w.rotation.order = 'YXZ'; return w;
  });
  g.userData = { body, wheels, color };
  return g;
}
// Dein Redneck-Pick-up: hochgelegt, dicke Reifen, Überrollbügel, Geweih am Kühler
export function makeTruck() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const b = new Builder(), red = '#a3372a', tan = '#d8c9a0', glass = '#7fa8bd', chrome = '#c6cbd0', black = '#222428';
  b.add('box', 0, 1.0, 0, 2.05, 0.34, 4.7, black)
    .add('box', 0, 1.34, 1.65, 2.1, 0.5, 1.4, red).add('box', 0, 1.62, 1.65, 1.5, 0.08, 1.1, red)
    .add('box', 0, 1.36, 0.15, 2.12, 0.56, 1.6, red).add('box', 0, 1.97, 0.1, 1.9, 0.68, 1.4, glass).add('box', 0, 2.38, 0.05, 2.0, 0.16, 1.5, tan)
    .add('box', 0, 1.97, -0.62, 1.94, 0.7, 0.12, red).add('box', 0, 1.97, 0.82, 1.92, 0.08, 0.08, red, -0.35)
    .add('box', 0, 1.2, -1.55, 2.0, 0.1, 1.75, '#4a4038').add('box', 0.98, 1.47, -1.55, 0.14, 0.52, 1.8, red).add('box', -0.98, 1.47, -1.55, 0.14, 0.52, 1.8, red)
    .add('box', 0, 1.47, -2.42, 2.1, 0.52, 0.12, red).add('box', 0, 1.47, -2.49, 1.2, 0.16, 0.02, tan)
    .add('box', 0, 0.98, 2.45, 2.2, 0.3, 0.2, chrome).add('box', 0, 0.98, -2.55, 2.2, 0.26, 0.2, chrome).add('box', 0, 1.36, 2.37, 1.2, 0.34, 0.06, black)
    .add('box', 0.8, 2.0, -0.85, 0.12, 0.95, 0.12, black).add('box', -0.8, 2.0, -0.85, 0.12, 0.95, 0.12, black).add('box', 0, 2.47, -0.85, 1.72, 0.12, 0.12, black)
    .add('box', 0.45, 1.5, -1.9, 0.7, 0.45, 0.5, '#2f6fd0').add('box', 0.45, 1.76, -1.9, 0.74, 0.08, 0.54, '#f2f2f2').add('cyl', -0.45, 1.55, -1.2, 0.5, 0.6, 0.5, '#8a5a32')
    .add('cyl', -0.95, 2.5, -0.55, 0.14, 0.9, 0.14, '#777b80').add('box', 1.2, 1.9, 0.85, 0.12, 0.24, 0.18, black).add('box', -1.2, 1.9, 0.85, 0.12, 0.24, 0.18, black);
  for (const s of [-1, 1]) {
    b.add('box', s * 1.075, 1.3, 0.1, 0.02, 0.22, 3.2, tan).add('box', s * 0.72, 1.4, 2.37, 0.36, 0.22, 0.06, '#fff3b0').add('box', s * 0.82, 1.5, -2.5, 0.24, 0.24, 0.05, '#ff3a2a')
      .add('box', s * 1.12, 0.75, 0.1, 0.28, 0.1, 1.5, chrome).add('box', s * 0.5, 2.52, 0.55, 0.32, 0.2, 0.16, '#fff3b0')
      .add('box', s * 0.28, 1.72, 2.42, 0.5, 0.06, 0.06, '#e8dcc0', 0, 0, s * 0.45).add('box', s * 0.55, 1.95, 2.42, 0.05, 0.3, 0.05, '#e8dcc0').add('box', s * 0.38, 1.9, 2.42, 0.05, 0.24, 0.05, '#e8dcc0');
    for (const z of [1.6, -1.6]) b.add('box', s * 1.12, 1.32, z, 0.3, 0.1, 1.35, black);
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
  u.wheels.forEach((w, i) => w.rotation.set(u.spin, i < 2 ? u.steer : 0, 0));
  u.body.rotation.z += (turn * Math.min(1, fast / 12) * 0.07 - u.body.rotation.z) * Math.min(1, dt * 6);
  u.body.position.y = fast > 0.1 ? Math.sin(performance.now() / 45) * 0.008 : 0;
}
export function freeCar(car) { car.traverse(o => { if (o.geometry && o.geometry !== tyre) o.geometry.dispose(); }); }
