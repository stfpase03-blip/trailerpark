// Autos zum Klauen: eigene Netze mit drehenden Rädern
import * as THREE from 'three';
import { Builder, MAT } from './util.js';

const tyre = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18).rotateZ(Math.PI / 2);
const tyreMat = new THREE.MeshLambertMaterial({ color: '#1d1f23' });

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
    w.add(h.mesh(MAT, false, false)); return w;
  });
  g.userData = { body, wheels, color };
  return g;
}
export function rollCar(car, speed, turn, dt) {
  const u = car.userData;
  for (const w of u.wheels) w.rotation.x += speed / 0.46 * dt;
  u.body.rotation.z += (turn * Math.min(1, speed / 12) * 0.07 - u.body.rotation.z) * Math.min(1, dt * 6);
  u.body.position.y = speed > 0.1 ? Math.sin(performance.now() / 45) * 0.008 : 0;
}
export function freeCar(car) { car.traverse(o => { if (o.geometry && o.geometry !== tyre) o.geometry.dispose(); }); }
