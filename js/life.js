// Hunde, Katzen und Tauben
import * as THREE from 'three';
import { Builder, rnd, pick } from './util.js';

const part = fn => { const b = new Builder(); fn(b); return b.mesh(undefined, true, false); };
function make(kind) {
  const g = new THREE.Group(), legs = [];
  const fur = kind === 'dog' ? pick(['#a8703c', '#e8d9b8', '#3a2c22', '#8c8c8c']) : kind === 'cat' ? pick(['#e8943a', '#2b2b2f', '#cfcac0', '#8a7560']) : '#9aa4b4';
  const s = kind === 'dog' ? 1 : kind === 'cat' ? 0.7 : 0.45;
  g.add(part(b => {
    if (kind === 'bird') { b.add('ball', 0, 0.45, 0, 0.45, 0.45, 0.7, fur).add('ball', 0, 0.75, 0.28, 0.32, 0.32, 0.32, '#77849a').add('cone', 0, 0.73, 0.5, 0.1, 0.18, 0.1, '#f2a33a', 1.57).add('box', 0, 0.45, -0.45, 0.3, 0.06, 0.35, '#6a7488'); }
    else b.add('ball', 0, 0.55, 0, 0.5, 0.48, 0.95, fur).add('ball', 0, 0.56, 0.3, 0.46, 0.46, 0.4, fur).add('ball', 0, 0.9, 0.52, 0.46, 0.44, 0.44, fur).add('ball', 0, 0.83, 0.76, 0.24, 0.2, 0.28, '#f0e8da').add('ball', 0, 0.86, 0.9, 0.09, 0.08, 0.08, '#1a1410');
    for (const k of [-1, 1]) {
      if (kind !== 'bird') b.add('ball', k * 0.1, 0.99, 0.71, 0.08, 0.09, 0.05, '#17120e').add('cone', k * 0.17, 1.17, 0.48, 0.16, 0.26, 0.1, kind === 'dog' ? '#3a2c22' : fur, 0, 0, -k * (kind === 'dog' ? 0.9 : 0.15));
      else b.add('ball', k * 0.14, 0.8, 0.36, 0.07, 0.07, 0.05, '#17120e').add('ball', k * 0.22, 0.48, -0.02, 0.12, 0.32, 0.55, '#77849a');
    }
  }));
  const tail = new THREE.Group(); tail.position.set(0, 0.68, -0.45); g.add(tail);
  if (kind !== 'bird') tail.add(part(b => b.add('cyl', 0, 0.2, -0.05, 0.11, 0.45, 0.11, fur, -0.3)));
  for (const [x, z] of kind === 'bird' ? [[-0.1, 0], [0.1, 0]] : [[-0.16, 0.3], [0.16, 0.3], [-0.16, -0.3], [0.16, -0.3]]) {
    const l = new THREE.Group(); l.position.set(x, 0.42, z); g.add(l); legs.push(l);
    l.add(part(b => b.add('cyl', 0, -0.2, 0, kind === 'bird' ? 0.05 : 0.14, 0.42, kind === 'bird' ? 0.05 : 0.14, kind === 'bird' ? '#d8642f' : fur).add('ball', 0, -0.4, 0.05, 0.13, 0.08, 0.2, kind === 'bird' ? '#d8642f' : '#f0e8da')));
  }
  g.scale.setScalar(s);
  return { obj: g, legs, tail, kind, t: rnd(0, 4), speed: 0, yaw: rnd(0, 6), phase: 0, fly: 0, happy: 0 };
}

export class Life {
  constructor(scene, world) { this.scene = scene; this.world = world; this.list = []; }
  remove(a) { this.scene.remove(a.obj); a.obj.traverse(o => o.geometry && o.geometry.dispose()); this.list.splice(this.list.indexOf(a), 1); }
  update(dt, p, onBark) {
    for (const a of [...this.list]) if (Math.hypot(a.obj.position.x - p.x, a.obj.position.z - p.z) > 60) this.remove(a);
    if (this.list.length < 14 && Math.random() < dt * 3) {
      const kind = pick(['dog', 'cat', 'bird', 'bird', 'bird']), a = make(kind), ang = rnd(0, 6.28), d = this.list.length < 6 ? rnd(6, 18) : rnd(20, 50);
      a.obj.position.set(p.x + Math.cos(ang) * d, 0, p.z + Math.sin(ang) * d);
      if (!this.world.inWater(a.obj.position.x, a.obj.position.z)) { this.world.collide(a.obj.position, 0.4); this.scene.add(a.obj); this.list.push(a); }
    }
    for (const a of this.list) {
      const q = a.obj.position, near = Math.hypot(q.x - p.x, q.z - p.z);
      a.t -= dt; a.happy -= dt;
      if (a.kind === 'bird' && (near < 3.5 || a.fly > 0)) {
        if (a.fly <= 0) { a.fly = 3; a.yaw = Math.atan2(q.x - p.x, q.z - p.z) + rnd(-0.6, 0.6); }
        a.fly -= dt; a.speed = 7; q.y += dt * (a.fly > 1.2 ? 3 : -3.6); if (q.y < 0 || a.fly <= 0) { q.y = 0; a.fly = 0; }
      } else if (a.happy > 0) { a.speed = 0; a.yaw = Math.atan2(p.x - q.x, p.z - q.z); }
      else if (a.t <= 0) {
        a.t = rnd(1.5, 5); a.speed = Math.random() < 0.5 ? 0 : a.kind === 'bird' ? 0.5 : rnd(0.8, 2); a.yaw += rnd(-2, 2);
        if (a.kind === 'dog' && near < 7) { a.yaw = Math.atan2(p.x - q.x, p.z - q.z); a.speed = near > 2 ? 2.4 : 0; if (Math.random() < 0.5) onBark(a); }
      }
      if (a.speed) {
        q.x += Math.sin(a.yaw) * a.speed * dt; q.z += Math.cos(a.yaw) * a.speed * dt;
        if (!a.fly) this.world.collide(q, 0.3);
      }
      a.obj.rotation.y = a.yaw; a.phase += dt * a.speed * 7;
      a.legs.forEach((l, i) => { l.rotation.x = Math.sin(a.phase + (i % 3 ? Math.PI : 0)) * 0.6 * Math.min(1, a.speed); });
      a.tail.rotation.z = Math.sin(performance.now() / (a.happy > 0 || (a.kind === 'dog' && near < 6) ? 70 : 500)) * 0.5;
    }
  }
  nearPet(p) { return this.list.find(a => a.kind !== 'bird' && Math.hypot(a.obj.position.x - p.x, a.obj.position.z - p.z) < 1.5); }
}
