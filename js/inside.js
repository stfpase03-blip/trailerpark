// Wirklich drinnen: Beim Eintreten verschwindet die Außenhülle des Hauses, an ihrer Stelle steht der echte Raum
// mit Wänden, Decke und Fensteröffnungen. Durch die Fenster sieht man die Welt draußen.
import * as THREE from 'three';
import { Builder, MAT, uDetail, seeded, clamp } from './util.js';
import { furnish } from './inner.js';
import { isOpen, when } from './calendar.js';
import { play, muffle } from './audio.js';

const N = 8, U = { uDetail, uLamp: { value: Array.from({ length: N }, () => new THREE.Vector4(0, -99, 0, 0)) }, uLampC: { value: Array.from({ length: N }, () => new THREE.Vector3()) }, uWin: { value: Array.from({ length: N }, () => new THREE.Vector4(0, -99, 0, 0)) }, uDayC: { value: new THREE.Vector3(1, 1, 1) }, uFloor: { value: 0 } };
// Eigenes Material: Licht nur von Lampen und Fenstern, je Bildpunkt gerechnet
export const INNER = new THREE.MeshBasicMaterial({ vertexColors: true });
INNER.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = 'attribute vec3 detail; varying vec3 vDet; varying vec3 vP; varying vec3 vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDet = detail; vP = (modelMatrix * vec4(transformed, 1.0)).xyz; vN = normal;');
  s.fragmentShader = `uniform sampler2D uDetail; uniform vec4 uLamp[${N}]; uniform vec3 uLampC[${N}]; uniform vec4 uWin[${N}]; uniform vec3 uDayC; uniform float uFloor; varying vec3 vDet; varying vec3 vP; varying vec3 vN;\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float kind = floor(vDet.z + 0.5); vec4 tx = texture2D(uDetail, kind == 1.0 ? vDet.xy * vec2(0.5, 1.1) : vDet.xy * 0.4);
    diffuseColor.rgb *= kind == 1.0 ? 0.72 + tx.g * 0.5 : kind == 2.0 ? 0.88 + tx.b * 0.24 : 0.92 + tx.r * 0.16;
    vec3 n = normalize(vN), L = vec3(0.2, 0.19, 0.185) + uDayC * 0.1;
    for (int i = 0; i < ${N}; i++) {
      vec3 d = uLamp[i].xyz - vP; float q = dot(d, d); L += uLampC[i] * uLamp[i].w * (0.32 + 0.68 * max(dot(n, d) / sqrt(q + 0.01), 0.0)) / (1.0 + q * 0.17);
      vec3 e = uWin[i].xyz - vP; float p = dot(e, e); L += uDayC * uWin[i].w * (0.3 + 0.7 * max(dot(n, e) / sqrt(p + 0.01), 0.0)) / (1.0 + p * 0.2);
    }
    float h = vP.y - uFloor; L *= mix(0.72, 1.0, smoothstep(0.0, 0.45, h)) * mix(0.86, 1.0, smoothstep(2.75, 2.35, h));
    if (kind == 6.0 || kind == 2.0) L += 0.12 * pow(1.0 - abs(dot(n, normalize(cameraPosition - vP))), 2.0);
    diffuseColor.rgb *= L;`);
};

const crosses = (ax, az, bx, bz, [x1, z1, x2, z2]) => { let a = 0, b = 1; for (const [o, d, lo, hi] of [[ax, bx - ax, x1, x2], [az, bz - az, z1, z2]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return false; continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); } return a < b; };
export function makeInside(ctx) {
  const { scene, world, player, P, npcs, glow, doors } = ctx; let now = null, busy = 0;
  const glass = new THREE.MeshBasicMaterial({ color: '#0a1024', transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide });
  const people = [];
  // Türpunkt außen und innen, in Weltkoordinaten
  const doorOf = r => { const c = [1, 0, -1, 0][r.face], s = [0, 1, 0, -1][r.face], at = (x, z) => ({ x: x * c + z * s + r.cx, z: z * c - x * s + r.cz }); return { out: at(r.door, r.d / 2 + (r.step || .9)), wall: at(r.door, r.d / 2), in: at(r.door, r.d / 2 - 1.75), mat: at(r.door, r.d / 2 - .6), yaw: r.face * Math.PI / 2 }; };
  // Türblatt, das sichtbar aufschwingt
  function leaf(room, outside) {
    const d = doorOf(room), g = new THREE.Group(), b = new Builder(), h = 2.1; b.add('box', .52, h / 2, 0, 1.02, h, .06, room.leaf || '#7a4f36').add('box', .52, h * .68, .035, .7, .55, .02, '#8a6248').add('box', .52, h * .27, .035, .7, .7, .02, '#8a6248').add('box', .52, h * .68, -.035, .7, .55, .02, '#8a6248').add('ball', .92, 1.0, .07, .09, .09, .09, '#e0c060').add('ball', .92, 1.0, -.07, .09, .09, .09, '#e0c060');
    const m = b.mesh(outside ? MAT : INNER, false, true); g.add(m); const c = Math.cos(d.yaw), s = Math.sin(d.yaw); g.position.set(d.wall.x - .52 * c, room.base + room.y, d.wall.z + .52 * s); if (outside) { g.position.x += s * .1; g.position.z += c * .1; } g.rotation.y = d.yaw; scene.add(g);
    return { g, yaw: d.yaw, open: 0, want: 0, drop() { scene.remove(g); m.geometry.dispose(); } };
  }
  const swing = [];
  function clearRoom() {
    if (!now) return; scene.remove(now.group); now.group.traverse(o => o.geometry?.dispose()); for (const n of people.splice(0)) if (npcs.includes(n) && !n.follow) ctx.removeNPC(n); now.leaf?.drop();
  }
  // Raum eines Stockwerks bauen
  function show(room, floor) {
    clearRoom(); const base = room.base + room.y + floor * 3.1, made = furnish({ ...room, ...ctx.finish?.(room, floor), y: 0, type: room.typeAt?.(floor) || room.type }, floor), group = new THREE.Group(); group.position.y = base;
    const main = made.out.mesh(INNER, false, false), shine = made.shine.mesh(glow, false, false); group.add(main, shine);
    for (const w of made.windows) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.hi - w.lo), glass); p.position.set(w.x, (w.lo + w.hi) / 2, w.z); if (w.ax !== (room.face % 2 === 0)) p.rotation.y = Math.PI / 2; group.add(p); }
    scene.add(group); const [px, pz] = [player.position.x, player.position.z];
    // die nächsten Lampen und Fenster zählen
    const near = (list, k) => list.slice().sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)).slice(0, k); const c = new THREE.Color();
    now = { room, floor, base, group, boxes: made.boxes, walls: made.walls, circles: [], things: made.things, H: made.H, lamps: made.lamps, windows: made.windows, near, staff: made.people, t: 0, leaf: floor ? null : leaf(room, false) };
    U.uFloor.value = base; lights(); world.inside = now;
    if (!floor) now.things.push({ type: 'raus', x: doorOf(room).mat.x, z: doorOf(room).mat.z, r: 1.5, id: 'raus' });
    ctx.crew?.(now); populate(); return now;
  }
  function lights() {
    const p = player.position, L = now.near(now.lamps, N), W = now.near(now.windows, N), c = new THREE.Color(), off = now.room.dark?.() ? .05 : 1;
    for (let i = 0; i < N; i++) { const l = L[i], w = W[i]; if (l) { U.uLamp.value[i].set(l.x, now.base + l.y, l.z, l.k * 1.05 * off); c.set(l.c); U.uLampC.value[i].set(c.r, c.g, c.b); } else U.uLamp.value[i].set(0, -99, 0, 0); if (w) U.uWin.value[i].set(w.x, now.base + 1.6, w.z, 1.15); else U.uWin.value[i].set(0, -99, 0, 0); }
  }
  // Wer ist gerade da? Personal nur zur Öffnungszeit, Gäste je nach Uhrzeit, Bewohner abends und nachts
  function populate() {
    const { room, floor } = now, t = ctx.time(), { h } = when(t), type = room.typeAt?.(floor) || room.type, r = seeded(Math.round(room.cx) + Math.floor(t / 180), Math.round(room.cz) + floor), open = isOpen(type, t);
    const busyAt = ['bar', 'saloon', 'strip', 'casino'].includes(type) ? (h > 19 || h < 3 ? .95 : .35) : type === 'diner' ? (h > 6 && h < 9 || h > 11 && h < 14 || h > 17 && h < 20 ? .9 : .3) : .6;
    for (const q of now.staff) { if (['clerk', 'dancer'].includes(q.kind) && !open) continue; if (q.kind === 'guest' && (!open || r() > busyAt)) continue; const n = ctx.person(q, room); if (!n) continue; n.inside = true; n.post = q; n.floorY = base(q); people.push(n); }
    // Bewohner fremder Wohnungen
    if (['wohnung', 'trailer'].includes(type) && !room.own && !ctx.mine(room)) { const p = ctx.resident(room, floor); if (p && (h < 7.5 || h > 17.5 ? r() < .85 : r() < .3)) { const d = doorOf(room), n = ctx.spawnNPC(room.cx + (r() - .5) * 1.2, room.cz + .4, 'owner', null, p.look, p.fix); n.name = p.name; n.inside = true; n.home = room.id; n.idle = h < 6 || h > 23 ? 'Idle_Loop' : 'Idle_FoldArms_Loop'; people.push(n); } }
  }
  const base = q => q.y || 0;

  function enter(room, floor = 0) {
    if (busy || now) return; busy = 1; const d = doorOf(room), l = leaf(room, true); l.want = -1.9; swing.push(l); play('lever', { vol: .5 }); P.yaw = d.yaw + Math.PI; P.hold = .55;
    ctx.later(.42, () => {
      l.drop(); swing.splice(swing.indexOf(l), 1); room.hide.visible = false; player.position.set(d.in.x, player.position.y, d.in.z); show(room, floor); ctx.collide(player.position, .32); now.leaf.open = -1.9; now.leaf.want = 0; ctx.cam(d.yaw + Math.PI); muffle(true); busy = 0; ctx.entered(room);
    });
  }
  function leave(quick) {
    if (!now || busy && !quick) return; const { room } = now, d = doorOf(room); const go = () => { clearRoom(); now = null; world.inside = null; room.hide.visible = true; player.position.set(d.out.x, room.base, d.out.z); muffle(false); busy = 0; ctx.left(room); };
    if (quick) return go(); busy = 1; if (now.leaf) now.leaf.want = -1.9; play('lever', { vol: .5 }); P.yaw = d.yaw; P.hold = .45; ctx.later(.4, () => { go(); ctx.cam(d.yaw); });
  }
  function toFloor(f) { if (!now) return; const room = now.room; const at = { ...player.position }; show(room, f); const s = now.things.find(t => t.type === 'stairs'); if (s) player.position.set(s.x, 0, s.z); ctx.collide(player.position, .4); ctx.entered(room); }
  // gleiches Haus, neu gebaut (nach Umbau): alte Hülle freigeben, neue verbergen
  function swap(r) { if (!now) return; const f = now.floor; r.hide.visible = false; show(r, Math.min(f, r.floors - 1)); if (now.leaf) now.leaf.open = 0; }
  function rebuild() { if (now) { const f = now.floor; show(now.room, f); if (now.leaf) now.leaf.open = 0; } }

  const V = new THREE.Vector3();
  // Kamera: hinter der Figur, aber nie durch Wand oder Decke. Wird es eng, Ich-Sicht
  function camera(cam, yaw, pitch, dist, dt) {
    const p = player.position, y0 = now.base + 1.62, cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp; let free = Math.min(dist, 3.4);
    if (dy > .01) free = Math.min(free, (now.H - .22 - 1.62) / dy); if (dy < -.01) free = Math.min(free, 1.3 / -dy);
    const m = .2; // Abstand zur Wand
    for (const [x1, z1, x2, z2] of now.walls) { let a = 0, b = free + m; for (const [o, d, lo, hi] of [[p.x, dx, x1 - m, x2 + m], [p.z, dz, z1 - m, z2 + m]]) { if (Math.abs(d) < 1e-5) { if (o < lo || o > hi) { a = 9; b = 0; } continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); } if (a < b && a < free) free = Math.max(0, a); }
    now.zoom = free < (now.zoom ?? free) ? free : (now.zoom ?? free) + (free - (now.zoom ?? free)) * Math.min(1, dt * 4);
    const first = now.zoom < .95 || dist < 1; now.first = first; if (first) { cam.position.set(p.x, y0 + .02, p.z); V.set(p.x - dx * 3, y0 - dy * 3, p.z - dz * 3); cam.lookAt(V); }
    else { const sx = -Math.cos(yaw), sz = Math.sin(yaw); const side = Math.min(.42, .3 * cam.aspect); let o = side; for (const q of [side * .5, side]) { const x = p.x + sx * (q + .22) + dx * now.zoom, z = p.z + sz * (q + .22) + dz * now.zoom; if (now.walls.some(w => x > w[0] - .06 && x < w[2] + .06 && z > w[1] - .06 && z < w[3] + .06) || now.walls.some(w => crosses(p.x, p.z, x, z, w))) { o = q - side * .5; break; } } now.over = (now.over ?? o) + (o - (now.over ?? o)) * Math.min(1, dt * 6); if (o < now.over) now.over = o; o = now.over; cam.position.set(p.x + dx * now.zoom + sx * o, y0 + dy * now.zoom, p.z + dz * now.zoom + sz * o); cam.lookAt(p.x - dx * 1.6 + sx * o * .8, y0 - dy * .5 - .1, p.z - dz * 1.6 + sz * o * .8); }
    return first;
  }
  function update(dt, day, sky) {
    for (const l of [...swing, now?.leaf]) if (l) { l.open += (l.want - l.open) * Math.min(1, dt * 7); l.g.rotation.y = l.yaw + l.open; }
    if (!now) return; const k = .12 + day * 1.15; U.uDayC.value.set(k * (.75 + sky.r * .3), k * (.75 + sky.g * .3), k * (.75 + sky.b * .3)); glass.opacity = clamp(.82 - day * 1.1, .05, .8);
    if ((now.t -= dt) < 0) { now.t = .5; lights(); }
  }
  return { enter, leave, toFloor, rebuild, swap, camera, update, doorOf, get now() { return now; }, get busy() { return !!busy; }, people };
}
