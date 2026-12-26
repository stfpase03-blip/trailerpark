// Umwerfbares: Zäune, Tonnen, Säcke, Schilder, Briefkästen, Kisten, Bäumchen.
// Alles liegt in einem gemeinsamen Netz je Kachel; erst beim Treffer wird das Stück herausgelöst und fliegt
import * as THREE from 'three';
import { Builder, MAT } from './util.js';
import { play } from './audio.js';
import { rnd } from './util.js';

export const SOUND = { holz: ['wood', 1], metall: ['metal_light', 1], blech: ['tin', 1], sack: ['plastic', .7], laub: ['grass_step', .9] };

export const breakSet = lift => { const b = new Builder(); if (lift) b.lift = lift; return { b, list: [] }; };
// fn baut die Form; boxes/circles sind ihre Hindernisse (stehen die, hält man zu Fuß dagegen)
export function addBreak(set, o, fn, signs) {
  const b = set.b, from = b.count, ifrom = b.idx.length, col = { boxes: [], circles: [] }, mark = signs && new Map([...signs.by].map(([p, q]) => [p, q.pos.length / 3]));
  fn(b, col);
  const texts = []; if (signs) for (const [p, q] of signs.by) { const a = mark.get(p) || 0, z = q.pos.length / 3; if (z > a) texts.push([p, a, z]); }
  if (b.count > from || texts.length) set.list.push({ kind: 'holz', fold: false, ...o, from, to: b.count, ifrom, ito: b.idx.length, ...col, signs, texts, down: false });
}
export function finishBreaks(set, group) {
  const mesh = set.b.count ? set.b.mesh(MAT, true, true) : null; if (mesh) group.add(mesh);
  for (const e of set.list) { e.mesh = mesh; e.group = group; }
}

const NAMES = ['position', 'normal', 'color', 'detail'];
// Ausschnitt aus einem Netz als eigenes, um den Mittelpunkt zentriertes Netz
function slice(geo, from, to, index, centre, material) {
  const g = new THREE.BufferGeometry();
  for (const n of Object.keys(geo.attributes)) { const a = geo.attributes[n]; g.setAttribute(n, new THREE.BufferAttribute(a.array.slice(from * a.itemSize, to * a.itemSize), a.itemSize, a.normalized)); }
  g.setIndex(index); g.translate(-centre.x, -centre.y, -centre.z);
  const m = new THREE.Mesh(g, material); m.castShadow = true; return m;
}
// Stück aus dem großen Netz nehmen (alle Ecken auf einen Punkt) und später zurücklegen
function hide(geo, from, to) {
  const a = geo.attributes.position, keep = a.array.slice(from * 3, to * 3), x = keep[0], y = keep[1], z = keep[2];
  for (let i = from; i < to; i++) a.setXYZ(i, x, y, z); a.needsUpdate = true;
  return () => { a.array.set(keep, from * 3); a.needsUpdate = true; };
}

export function makeProps({ world, player, ground, puff, shake }) {
  const flying = [], down = [];
  function smash(e, vx, vz, speed) {
    e.down = true; const g = e.mesh?.geometry, root = new THREE.Group(), undo = [], box = new THREE.Box3(), v = new THREE.Vector3();
    if (g && e.to > e.from) { const a = g.attributes.position; for (let i = e.from; i < e.to; i++) box.expandByPoint(v.fromBufferAttribute(a, i)); }
    for (const [p, f, t] of e.texts) { const m = e.signs.mesh(p); if (!m) continue; const a = m.geometry.attributes.position; for (let i = f; i < t; i++) box.expandByPoint(v.fromBufferAttribute(a, i)); }
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3()), low = box.min.y, pivot = e.fold ? new THREE.Vector3(c.x, low, c.z) : c;
    if (g && e.to > e.from) { const idx = []; for (let i = e.ifrom; i < e.ito; i++) idx.push(g.index.array[i] - e.from); root.add(slice(g, e.from, e.to, idx, pivot, MAT)); undo.push(hide(g, e.from, e.to)); }
    for (const [p, f, t] of e.texts) { const m = e.signs.mesh(p); if (!m) continue; const idx = []; for (let i = f, n = 0; i < t; i += 4, n += 4) idx.push(n, n + 1, n + 2, n, n + 2, n + 3); root.add(slice(m.geometry, f, t, idx, pivot, m.material)); undo.push(hide(m.geometry, f, t)); }
    root.position.copy(pivot); e.group.add(root);
    const l = Math.hypot(vx, vz) || 1, dx = vx / l, dz = vz / l, fly = { e, root, undo, t: 0, floor: low - e.group.position.y, h: c.y - low, axis: new THREE.Vector3(dz, 0, -dx) };
    fly.floor = low; if (e.fold) { fly.angle = 0; fly.spin = 3 + speed * .5; } else { fly.v = new THREE.Vector3(dx * speed * rnd(.5, .85) + rnd(-1.5, 1.5), rnd(1.8, 3.2) + speed * .12, dz * speed * rnd(.5, .85) + rnd(-1.5, 1.5)); fly.w = new THREE.Vector3(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)); }
    flying.push(fly); down.push(fly);
    const [snd, vol] = SOUND[e.kind] || SOUND.holz, at = { x: e.x, y: 0, z: e.z }; play(snd, { at, vol }); if (speed > 8) play('thud', { at, vol: .7 });
    for (let i = 0; i < 4; i++) puff(e.x + rnd(-.4, .4), ground(e.x, e.z) + rnd(.2, .9), e.z + rnd(-.4, .4), e.kind === 'laub' ? '#6a9a3a' : '#b9a582', .35, .8, .8);
  }
  // Abstand eines Kreises zu den Hindernissen eines Stücks
  function touches(e, x, z, r) {
    for (const [cx, cz, cr] of e.circles) if (Math.hypot(x - cx, z - cz) < cr + r) return true;
    for (const [x1, z1, x2, z2] of e.boxes) if (Math.hypot(x - Math.max(x1, Math.min(x, x2)), z - Math.max(z1, Math.min(z, z2))) < r) return true;
    return !e.circles.length && !e.boxes.length && Math.hypot(x - e.x, z - e.z) < r + e.r;
  }
  // bodies: alles, was umfahren kann: { x, z, r, vx, vz, min: Mindesttempo, me: bist du das }
  function update(dt, bodies) {
    for (const o of bodies) {
      const s = Math.hypot(o.vx, o.vz); if (s < o.min) continue;
      for (const c of world.near(o.x, o.z)) for (const e of c.breaks || []) {
        if (e.down || !e.group || Math.abs(e.x - o.x) > 14 || Math.abs(e.z - o.z) > 14 || !touches(e, o.x, o.z, o.r + .1)) continue;
        smash(e, o.vx, o.vz, Math.min(s, 16)); if (o.me) { o.hit = (o.hit || 0) + 1; shake(Math.min(.25, s / 60)); }
      }
    }
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; f.t += dt;
      if (f.e.fold) { // knickt um und bleibt liegen
        f.spin += dt * 9; f.angle = Math.min(1.5, f.angle + f.spin * dt); f.root.quaternion.setFromAxisAngle(f.axis, f.angle); if (f.angle >= 1.5) flying.splice(i, 1);
        continue;
      }
      f.v.y -= 13 * dt; f.root.position.addScaledVector(f.v, dt); f.root.rotation.x += f.w.x * dt; f.root.rotation.y += f.w.y * dt; f.root.rotation.z += f.w.z * dt;
      const floor = f.floor + Math.min(.35, f.h * .5);
      if (f.root.position.y < floor) { f.root.position.y = floor; if (f.v.y < -3) { f.v.y *= -.3; } else f.v.y = 0; const k = Math.max(0, 1 - dt * 5); f.v.x *= k; f.v.z *= k; f.w.multiplyScalar(k); if (Math.hypot(f.v.x, f.v.z) < .15 && !f.v.y) flying.splice(i, 1); }
      else if (f.t > 6) flying.splice(i, 1);
    }
    // wieder aufgestellt wird erst, wenn du weit weg warst
    const p = player.position;
    for (let i = down.length - 1; i >= 0; i--) {
      const f = down[i], gone = !f.root.parent?.parent;
      if (!gone && Math.hypot(f.e.x - p.x, f.e.z - p.z) < 90) continue;
      for (const u of f.undo) u(); f.root.parent?.remove(f.root); f.root.traverse(m => m.geometry?.dispose()); f.e.down = false; down.splice(i, 1); const k = flying.indexOf(f); if (k >= 0) flying.splice(k, 1);
    }
  }
  return { update, smash, get down() { return down.length; } };
}
