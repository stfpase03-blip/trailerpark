// Verkehr: Autos haben ein Ziel, halten vor Ampeln und Leuten, parken am Rand und fahren später weiter
import * as THREE from 'three';
import { makeCar } from './vehicles.js';
import { hasRoad, siteAt, edgesAround, height } from './layout.js';
import { play } from './audio.js';
import { runLights, isRed } from './roadside.js';
import { pick, rnd } from './util.js';

const C = 64, MID = 4.5, LANE = 2.1, TINTS = { redneck: ['#8a4a32', '#6a7a5a', '#b0a080', '#5a4a42', '#a86a3a', '#7a8a90'], village: ['#4a6a3a', '#8a7a5a', '#c8c0a8', '#6a3a32', '#3f5f7a'] }, COLORS = ['#2f5f9a', '#d8d8d8', '#1c1c22', '#9a2f2f', '#4a6a4a', '#d8a02a', '#7a7f86', '#e8e4da', 'taxi', 'taxi', '#5a3a6a'];
export function makeTraffic({ scene, player, P, npcs, state, hit, max, driver, camera, world }) {
  // Autos entstehen und verschwinden nur, wo du gerade nicht hinschaust
  const frustum = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 3.5);
  const inView = (x, z, y = 0) => { frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ball.center.set(x, y + 1, z); return frustum.intersectsSphere(ball); };
  const built = (x, z) => world.chunks.get(Math.floor(x / C) + ',' + Math.floor(z / C))?.ready !== false && world.chunks.has(Math.floor(x / C) + ',' + Math.floor(z / C));
  const cars = [], town = (i, j) => { const s = siteAt(i, j) || siteAt(i - 1, j) || siteAt(i, j - 1) || siteAt(i - 1, j - 1); return s && s.grid && ['town', 'city', 'redneck', 'village'].includes(s.type) ? s : null; };
  // Kreuzungen liegen an den Kachelecken; dir 0:+x 1:+z 2:-x 3:-z
  const open = (i, j, d) => d === 0 ? hasRoad(i, j, 'top') : d === 1 ? hasRoad(i, j, 'left') : d === 2 ? hasRoad(i - 1, j, 'top') : hasRoad(i, j - 1, 'left');
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const place = c => { const [dx, dz] = D[c.d]; const o = c.off || LANE; c.x = c.i * C + MID + dx * c.s - dz * o; c.z = c.j * C + MID + dz * c.s + dx * o; };
  // Wohin will der Wagen? Eine Kreuzung ein paar Straßen weiter
  const aim = c => { for (let k = 0; k < 12; k++) { const i = c.i + (rnd(-3, 4) | 0), j = c.j + (rnd(-3, 4) | 0); if ((i !== c.i || j !== c.j) && town(i, j) && [0, 1, 2, 3].some(d => open(i, j, d))) return [i, j]; } return null; };
  function turnAt(c, ways) {
    if (!c.goal) c.goal = aim(c); c.legs = (c.legs || 0) + 1; const g = c.goal;
    if (!g) return pick(ways);
    if (Math.abs(c.i - g[0]) + Math.abs(c.j - g[1]) <= 1 || c.legs > 7) { c.park = { s: rnd(22, 44) }; c.legs = 0; c.goal = null; return pick(ways); }
    const far = d => Math.abs(c.i + D[d][0] - g[0]) + Math.abs(c.j + D[d][1] - g[1]) + Math.random() * .6; return ways.map(d => [far(d), d]).sort((a, b) => a[0] - b[0])[0][1];
  }
  function spawn() {
    const p = player.position, i = Math.round((p.x - MID) / C) + (rnd(-2, 3) | 0), j = Math.round((p.z - MID) / C) + (rnd(-2, 3) | 0), d = Math.random() * 4 | 0, s = town(i, j);
    if (!s || !open(i, j, d)) return;
    const c = { i, j, d, s: rnd(8, 56), v: 6, top: rnd(7, 11), yaw: 0, y: s.E }; place(c);
    const away = Math.hypot(c.x - p.x, c.z - p.z); if (away < 38 || away > 150 || !built(c.x, c.z) || inView(c.x, c.z, c.y) || cars.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 14)) return;
    const [dx, dz] = D[d]; c.yaw = Math.atan2(dx, dz); c.mesh = makeCar(pick(TINTS[s.type] || COLORS)); scene.add(c.mesh); cars.push(c);
  }
  // Landstraße: Autos folgen der Straße zwischen den Orten und biegen am Ortseingang ins Netz ein
  function cruise() {
    const p = player.position, list = []; for (const e of edgesAround()) if (e.road) for (let k = 2; k < e.pts.length - 2; k += 3) { const q = e.pts[k], d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 55 && d < 170 && built(q.x, q.z) && !inView(q.x, q.z, height(q.x, q.z))) list.push([e, k]); }
    if (!list.length) return; const [e, k] = pick(list), dir = Math.random() < .5 ? 1 : -1, c = { e, k, dir, u: 0, d: 0, s: 30, i: 0, j: 0, v: 12, top: rnd(12, 17), yaw: 0, x: e.pts[k].x, z: e.pts[k].z, y: 0 }; if (cars.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 26)) return;
    c.mesh = makeCar(pick([...COLORS.filter(q => q !== 'taxi'), ...TINTS.redneck])); c.mesh.rotation.order = 'YXZ'; follow(c, 0); c.yaw = c.want; scene.add(c.mesh); cars.push(c);
  }
  function follow(c, step) {
    c.u += step; for (;;) { const a = c.e.pts[c.k], b = c.e.pts[c.k + c.dir]; if (!b) return false; const l = Math.hypot(b.x - a.x, b.z - a.z) || .01; if (c.u >= l) { c.u -= l; c.k += c.dir; continue; }
      // am Ende der gebauten Welt wird gewendet
      if (!built(b.x, b.z) && built(a.x, a.z)) { c.k += c.dir; c.dir = -c.dir; c.u = l - c.u; continue; }
      const t = c.u / l, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; c.vx = dx; c.vz = dz; c.x = a.x + (b.x - a.x) * t - dz * 2; c.z = a.z + (b.z - a.z) * t + dx * 2; c.y = height(c.x, c.z) + .06; c.want = Math.atan2(dx, dz); c.tilt = -Math.atan2(height(c.x + dx * 2, c.z + dz * 2) - height(c.x - dx * 2, c.z - dz * 2), 4); return true; }
  }
  const remove = c => { scene.remove(c.mesh); cars.splice(cars.indexOf(c), 1); };
  let t = 0, time = 0;
  function update(dt) {
    time += dt; runLights(time);
    if ((t -= dt) < 0) { t = .4; if (cars.length < max()) spawn(); if (cars.filter(c => c.e).length < 4) cruise(); }
    const p = player.position;
    for (const c of [...cars]) {
      const away = Math.hypot(c.x - p.x, c.z - p.z); if (away > 280 || away > 170 && !inView(c.x, c.z, c.mesh.position.y)) { remove(c); continue; }
      const [dx, dz] = c.e ? [c.vx, c.vz] : D[c.d], ahead = (x, z, w = 1.9) => { const a = (x - c.x) * dx + (z - c.z) * dz, q = Math.abs((x - c.x) * dz - (z - c.z) * dx); return a > 0 && a < 4 + c.v * 1.1 && q < w ? a : 99; };
      let gap = ahead(p.x, p.z, 2.1); for (const o of cars) if (o !== c && !o.parked) gap = Math.min(gap, ahead(o.x, o.z, 1.6)); for (const n of npcs) if (!n.ko && n.obj.visible && away < 60) gap = Math.min(gap, ahead(n.obj.position.x, n.obj.position.z, 1.3));
      if (!c.e && c.s > C - 24 && c.s < C - 8 && !c.turn && isRed(c.d % 2) && town(c.i + dx, c.j + dz)?.type === 'city' && open(c.i + dx, c.j + dz, 0) + open(c.i + dx, c.j + dz, 1) + open(c.i + dx, c.j + dz, 2) + open(c.i + dx, c.j + dz, 3) > 2) { gap = Math.min(gap, C - 8.6 - c.s + 4); c.wait = 0; }
      let want = gap < 5 ? 0 : gap < 13 ? c.top * (gap - 5) / 9 : c.top;
      let side = LANE;
      if (c.park && !c.e && !c.turn) { // rechts ran und anhalten
        const left = c.park.s - c.s; if (left < 14) { want = Math.min(want, Math.max(0, left * .8)); side = 2.95; }
        if (!c.parked && left < .5) { c.parked = true; c.park.t = rnd(30, 80); c.driver = away < 80 && driver?.(c); }
      }
      if (c.parked) {
        c.v = 0; c.wait = 0; c.park.t -= dt;
        if (c.park.t < 0 && !c.fetching) { if (c.driver) { c.fetching = true; c.park.t = 40; driver(c, c.driver); } else { c.park = null; c.parked = false; c.goal = null; } }
        else if (c.fetching && c.park.t < 0) { c.park = null; c.parked = c.fetching = false; c.driver = null; } // Fahrer kam nicht an: trotzdem weiter
        continue;
      }
      c.off = (c.off || LANE) + (side - (c.off || LANE)) * Math.min(1, dt * 1.5);
      c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 4 : .9));
      if (gap < 5 && !c.park) { c.wait = (c.wait || 0) + dt; if (c.wait > 3 && away < 25) { c.wait = -4; play('car_horn', { at: { x: c.x, y: 0, z: c.z }, vol: .5 }); } } else c.wait = 0;
      if (away < 2.1 && c.v > 3 && !P.car && !P.ride && (c.hurt || 0) <= 0) { c.hurt = 2; hit(c); c.v = 0; } c.hurt = (c.hurt || 0) - dt;
      if (c.e) {
        if (!follow(c, c.v * dt)) { const i = Math.round((c.x - MID) / C), j = Math.round((c.z - MID) / C), st = town(i, j), ways = st ? [0, 1, 2, 3].filter(d => open(i, j, d) && town(i + D[d][0], j + D[d][1])) : []; if (!ways.length) { c.dir = -c.dir; c.u = 0; follow(c, 0); continue; } const from = [c.x, c.z]; c.e = null; c.i = i; c.j = j; c.d = pick(ways); c.s = 7; c.y = st.E; c.top = rnd(7, 11); c.mesh.rotation.x = 0; const o = { ...c }; place(o); c.turn = { a: from, b: [o.x, o.z], t: 0, k: Math.max(4, Math.hypot(o.x - from[0], o.z - from[1])) }; }
        else { c.yaw += Math.atan2(Math.sin(c.want - c.yaw), Math.cos(c.want - c.yaw)) * Math.min(1, dt * 6); c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.y = c.yaw; c.mesh.rotation.x = c.tilt; for (const w of c.mesh.userData.wheels) w.rotation.x += c.v * dt * 2.6; c.mesh.visible = true; }
        continue;
      }
      c.s += c.v * dt;
      if (c.s > C - 7) { // Kreuzung: geradeaus lieber als abbiegen, nie wenden
        const i = c.i + dx, j = c.j + dz; let ways = built(i * C, j * C) ? [c.d, c.d, (c.d + 1) % 4, (c.d + 3) % 4].filter(d => open(i, j, d) && town(i, j)) : [];
        if (!ways.length) ways = [(c.d + 2) % 4]; // Ende der Straße: wenden
        const from = [c.x, c.z]; c.i = i; c.j = j; c.d = c.park ? pick(ways) : turnAt(c, ways); c.off = LANE; c.s = 7; const o = { ...c }; place(o); c.turn = { a: from, b: [o.x, o.z], t: 0, k: Math.max(4, Math.hypot(o.x - from[0], o.z - from[1])) };
      }
      const px = c.x, pz = c.z;
      if (c.turn) { const q = c.turn; q.t += Math.max(2.5, c.v * .7) * dt / q.k; const k = Math.min(1, q.t), [ex, ez] = D[c.d]; c.s = 7; const mid = [q.b[0] - ex * q.k * .45, q.b[1] - ez * q.k * .45], u = 1 - k; c.x = u * u * q.a[0] + 2 * u * k * mid[0] + k * k * q.b[0]; c.z = u * u * q.a[1] + 2 * u * k * mid[1] + k * k * q.b[1]; if (k >= 1) c.turn = null; } else place(c);
      const mx = c.x - px, mz = c.z - pz, yaw = Math.hypot(mx, mz) > .004 ? Math.atan2(mx, mz) : c.yaw; c.yaw += Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)) * Math.min(1, dt * 9);
      c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.y = c.yaw; for (const w of c.mesh.userData.wheels) w.rotation.x += c.v * dt * 2.6;
    }
  }
  // Fahrer rausziehen: nächstes stehendes oder langsames Auto
  // der Fahrer ist zurück
  const go = c => { c.park = null; c.parked = c.fetching = false; c.driver = null; c.goal = null; };
  const near = q => { let best = null, bd = 3.3; for (const c of cars) { const d = Math.hypot(c.x - q.x, c.z - q.z); if (d < bd && c.v < 3.5) { best = c; bd = d; } } return best; };
  const take = c => { cars.splice(cars.indexOf(c), 1); return c.mesh; };
  // Hindernisse für dein eigenes Auto
  function push(q, rad) { for (const c of cars) { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz), m = 1.7 + rad; if (d < m && d > .01) { q.x = c.x + dx / d * m; q.z = c.z + dz / d * m; c.v = 0; return true; } } return false; }
  return { update, go, near, take, push, cars, clear: () => { for (const c of [...cars]) remove(c); } };
}
