// Mofa mit drehenden Rädern; der Fahrer sitzt per IK wirklich drauf
import * as THREE from 'three';
import { Builder, MAT } from './util.js';
import { ik, turnBone } from './consume.js';

export function makeMoped(color = '#d8442f') {
  const g = new THREE.Group(), lean = new THREE.Group(); g.add(lean);
  const tyre = new THREE.TorusGeometry(0.29, 0.075, 8, 20), tyreMat = new THREE.MeshLambertMaterial({ color: '#1d1f23' });
  const wheels = [0.72, -0.68].map(z => {
    const w = new THREE.Group(); w.position.set(0, 0.365, z); lean.add(w);
    const t = new THREE.Mesh(tyre, tyreMat); t.rotation.y = Math.PI / 2; t.castShadow = true; w.add(t);
    const b = new Builder(); b.add('cyl', 0, 0, 0, 0.14, 0.14, 0.14, '#9aa0a6', 0, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) b.add('box', 0, 0, 0, 0.025, 0.52, 0.025, '#d3d7da', i * Math.PI / 4);
    b.add('box', 0.02, 0.2, 0, 0.03, 0.08, 0.05, '#ffd23a');
    w.add(b.mesh(MAT, false, false)); return w;
  });
  const b = new Builder(), f = new Builder(), red = color, chrome = '#c6cbd0', dark = '#26282d';
  // alles, was beim Lenken mitgeht, dreht sich um die Lenkachse
  const pivot = new THREE.Vector3(0, 1.14, 0.38), axis = new THREE.Vector3(0, 0.875, -0.39).normalize();
  const front = new THREE.Group(), inner = new THREE.Group(); front.position.copy(pivot); inner.position.copy(pivot).negate(); front.add(inner); lean.add(front);
  inner.add(wheels[0]);
  for (const s of [-0.1, 0.1]) {
    f.add('cyl', s, 0.75, 0.56, 0.055, 0.86, 0.055, chrome, -0.4);           // Gabel
    b.add('cyl', s, 0.43, -0.4, 0.06, 0.62, 0.06, dark, 1.42);              // Schwinge
    b.add('cyl', s * 1.5, 0.74, -0.55, 0.045, 0.5, 0.045, chrome, 0.35);     // Federbein
  }
  b.add('box', 0, 0.6, 0.08, 0.14, 0.12, 0.8, red, 0.3).add('ball', 0, 0.82, 0.14, 0.34, 0.3, 0.52, red) // Rahmen, Tank
    .add('box', 0, 0.45, 0, 0.26, 0.24, 0.34, '#6d7278').add('cyl', 0, 0.55, 0.08, 0.2, 0.16, 0.2, chrome, 0.5) // Motor
    .add('box', 0, 0.82, -0.3, 0.28, 0.11, 0.66, dark).add('box', 0, 0.74, -0.45, 0.22, 0.1, 0.5, red)    // Sitz
        .add('box', 0, 0.8, -0.82, 0.24, 0.05, 0.42, red, 0.25)
    .add('cyl', 0.2, 0.36, -0.55, 0.11, 0.75, 0.11, chrome, 1.5).add('cyl', 0.2, 0.34, -0.96, 0.13, 0.16, 0.13, dark, 1.5)
    .add('box', 0, 0.82, -1.04, 0.16, 0.1, 0.06, '#ff2a2a').add('box', 0, 0.68, -1.06, 0.24, 0.14, 0.02, '#f4f1e6')
    .add('cyl', 0, 0.34, 0.12, 0.05, 0.48, 0.05, dark, 0, 0, Math.PI / 2);   // Fußrasten
  f.add('box', 0, 0.76, 0.78, 0.2, 0.05, 0.42, red, 0.18) // vorderes Schutzblech
    .add('cyl', 0, 1.14, 0.38, 0.06, 0.26, 0.06, chrome, -0.4).add('cyl', 0, 1.24, 0.33, 0.045, 0.72, 0.045, chrome, 0, 0, Math.PI / 2) // Lenker
    .add('ball', 0, 1.05, 0.53, 0.24, 0.24, 0.2, red).add('ball', 0, 1.05, 0.62, 0.17, 0.17, 0.08, '#fff3b0');
  for (const s of [-1, 1]) f.add('cyl', s * 0.32, 1.24, 0.33, 0.07, 0.14, 0.07, dark, 0, 0, Math.PI / 2).add('ball', s * 0.34, 1.37, 0.34, 0.1, 0.07, 0.03, chrome);
  lean.add(b.mesh()); inner.add(f.mesh());
  g.userData = { lean, wheels, front, axis };
  return g;
}

export function rollMoped(m, speed, turn, dt, steer = 0) {
  const u = m.userData, fast = Math.abs(speed);
  u.spin = ((u.spin || 0) + Math.max(-11, Math.min(11, speed / 0.365)) * dt) % (Math.PI * 2);
  for (const w of u.wheels) w.rotation.x = u.spin;
  u.steer = (u.steer || 0) + (-steer * 0.32 - (u.steer || 0)) * Math.min(1, dt * 9);
  u.front.quaternion.setFromAxisAngle(u.axis, u.steer);
  u.lean.rotation.z += (-turn * Math.min(1, fast / 10) * 0.28 - u.lean.rotation.z) * Math.min(1, dt * 6);
  const h = Math.min(dt, .05), accel = dt > 0 ? Math.max(-30, Math.min(30, (speed - (u.was ?? speed)) / dt)) : 0; u.was = speed;
  u.ax = (u.ax || 0) + (accel - (u.ax || 0)) * Math.min(1, dt * 8);
  u.nv = (u.nv || 0) + ((Math.max(-.06, Math.min(.06, -u.ax * .0028)) - (u.nick || 0)) * 90 - (u.nv || 0) * 9) * h; u.nick = (u.nick || 0) + u.nv * h;
  u.lean.rotation.x = u.nick; // taucht beim Bremsen ein
  u.lean.position.y = fast > 0.1 ? Math.sin(performance.now() / 35) * 0.006 : 0; // Motorzittern
}

// Hüfte auf den Sitz, Füße auf die Rasten, Hände an den Lenker
const V = () => new THREE.Vector3();
export function ride(g, moped) {
  const u = g.userData, B = u.bones;
  u.saved = ['pelvis', 'spine_01', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r'].map(n => [B[n], B[n].quaternion.clone()]);
  g.updateMatrixWorld(true);
  const q = g.getWorldQuaternion(new THREE.Quaternion()), side = V().set(1, 0, 0).applyQuaternion(q), fwd = V().set(0, 0, 1).applyQuaternion(q), up = V().set(0, 1, 0);
  turnBone(B.spine_01, side, 0.3); // leicht vorgebeugt
  moped.userData.lean.updateMatrixWorld(true);
  const at = (x, y, z) => moped.userData.lean.localToWorld(V().set(x, y, z));
  const hip = B.pelvis.getWorldPosition(V()), seat = at(0, 1.0, -0.3);
  u.body.position.add(g.worldToLocal(seat).sub(g.worldToLocal(hip)));
  g.updateMatrixWorld(true);
  for (const [s, k] of [['l', 1], ['r', -1]]) {
    ik(B['thigh_' + s], B['calf_' + s], B['foot_' + s], at(k * 0.24, 0.44, 0.12), fwd.clone().addScaledVector(side, k * 0.25).addScaledVector(up, 0.3));
    ik(B['upperarm_' + s], B['lowerarm_' + s], B['hand_' + s], at(k * 0.3, 1.24, 0.3), side.clone().multiplyScalar(k).addScaledVector(up, -0.8));
  }
}
