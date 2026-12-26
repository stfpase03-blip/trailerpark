// Wirklich drinnen: Beim Eintreten verschwindet die Außenhülle des Hauses, an ihrer Stelle steht der echte Raum
// mit Wänden, Decke und Fensteröffnungen. Durch die Fenster sieht man die Welt draußen.
import * as THREE from 'three';
import { Builder, MAT, seeded, clamp } from './util.js';
import { uMaps, GLSL } from './tex.js';
import { furnish } from './inner.js';
import { isOpen, when } from './calendar.js';
import { play, muffle } from './audio.js';

const N = 8, NB = 28;
const vec4s = n => Array.from({ length: n }, () => new THREE.Vector4(0, -99, 0, 0));
const U = { uMaps, uLamp: { value: vec4s(N) }, uLampC: { value: Array.from({ length: N }, () => new THREE.Vector3()) }, uWin: { value: vec4s(N) }, uWinD: { value: vec4s(N) }, uDayC: { value: new THREE.Vector3(1, 1, 1) }, uSunC: { value: new THREE.Vector3() }, uFloor: { value: 0 }, uH: { value: 2.75 }, uRoom: { value: new THREE.Vector4(-99, -99, 99, 99) }, uBox: { value: vec4s(NB) }, uBoxH: { value: new Float32Array(NB) } };
// Eigenes Material: Licht von Lampen und Fenstern je Bildpunkt, Oberflächen aus den Kacheltexturen,
// Verschattung in Ecken und unter Möbeln, Sonnenflecken auf dem Boden
export const INNER = new THREE.MeshBasicMaterial({ vertexColors: true });
INNER.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = 'attribute vec3 detail; varying vec3 vDet; varying vec3 vP; varying vec3 vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDet = detail; vP = (modelMatrix * vec4(transformed, 1.0)).xyz; vN = normal;');
  s.fragmentShader = `uniform vec4 uLamp[${N}]; uniform vec3 uLampC[${N}]; uniform vec4 uWin[${N}]; uniform vec4 uWinD[${N}]; uniform vec3 uDayC; uniform vec3 uSunC; uniform float uFloor; uniform float uH; uniform vec4 uRoom; uniform vec4 uBox[${NB}]; uniform float uBoxH[${NB}]; varying vec3 vDet; varying vec3 vP; varying vec3 vN;
${GLSL}
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float kind = floor(vDet.z + 0.5), h = vP.y - uFloor;
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    bool flat_ = abs(n.y) > 0.6, ground = n.y > 0.6 && h < 0.09, shell = kind == 7.0 || ground || h > uH - 0.02;
    vec2 m = shell ? (flat_ ? vP.xz : vec2(vP.x + vP.z, vP.y)) : vDet.xy;
    float layer = 0.0, size = 2.0, amp = 0.7, bump = 0.4;
    vec3 base = diffuseColor.rgb;
    bool holz = base.r > base.g * 1.25 && base.g > base.b * 1.15 && base.r < 0.45;
    if (kind == 1.0 || ground && holz) { layer = 1.0; amp = 1.0; bump = 0.7; if (ground) m = vP.xz; }
    else if (kind == 7.0) { if (holz) { layer = 4.0; amp = 0.9; bump = 0.9; } else { layer = 8.0; amp = 0.55; bump = 0.5; } }
    else if (kind == 2.0) { layer = 2.0; size = 1.5; amp = 0.5; }
    else if (kind == 5.0) { layer = 5.0; size = 1.2; amp = 0.8; bump = 0.8; }
    else if (kind == 14.0) { layer = 10.0; size = 1.0; amp = 0.9; }
    else if (kind == 20.0) { layer = 15.0; size = 1.2; amp = 0.8; }
    else if (h > uH - 0.02) { layer = 8.0; amp = 0.3; }
    vec4 tx = surf(m, layer, size);
    diffuseColor.rgb *= mix(1.0, tx.r * 2.0, amp);
    diffuseColor.rgb *= 1.0 + (surf(m * 0.31 + 0.4, 8.0, 2.0).r - 0.46) * (shell ? 0.28 : 0.12);
    vec2 tn = (tx.ba * 2.0 - 1.0) * bump;
    vec3 T = flat_ ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), n)), Bt = flat_ ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    n = normalize(n + T * tn.x + Bt * tn.y);

    // Verschattung: Raumecken, Deckenkante, Sockel, Trennwände und Möbel
    vec3 q = vP + normalize(vN) * 0.16;
    float ao = 1.0;
    if (abs(vN.x) < 0.5) ao *= mix(0.6, 1.0, smoothstep(0.02, 0.75, min(q.x - uRoom.x, uRoom.z - q.x)));
    if (abs(vN.z) < 0.5) ao *= mix(0.6, 1.0, smoothstep(0.02, 0.75, min(q.z - uRoom.y, uRoom.w - q.z)));
    if (!flat_) ao *= mix(0.62, 1.0, smoothstep(0.0, 0.55, h)) * mix(0.68, 1.0, smoothstep(0.0, 0.5, uH - h));
    if (ground || kind == 7.0) {
      float occ = 0.0;
      for (int i = 0; i < ${NB}; i++) {
        vec4 b = uBox[i]; if (b.y < -98.0) break;
        vec2 d = max(max(b.xy - q.xz, q.xz - b.zw), 0.0);
        float reach = uBoxH[i] > 2.0 ? 0.6 : 0.38;
        occ = max(occ, (1.0 - smoothstep(0.0, reach, length(d))) * (1.0 - smoothstep(uBoxH[i] - 0.25, uBoxH[i] + 0.25, h)) * (uBoxH[i] > 2.0 ? 0.38 : 0.55));
      }
      ao *= 1.0 - occ;
    }

    vec3 L = vec3(0.075, 0.072, 0.085) + uDayC * 0.12;
    // Licht vom Boden zurückgeworfen hellt die Unterseiten und Wände warm auf
    L += vec3(0.07, 0.052, 0.035) * (0.5 - n.y * 0.5);
    float sun = 0.0;
    for (int i = 0; i < ${N}; i++) {
      vec3 d = uLamp[i].xyz - vP; float r2 = dot(d, d); L += uLampC[i] * uLamp[i].w * (0.16 + 0.84 * max(dot(n, d) / sqrt(r2 + 0.01), 0.0)) / (1.0 + r2 * 0.3);
      vec3 e = uWin[i].xyz - vP; float p = dot(e, e); vec2 in_ = uWinD[i].xy;
      L += uDayC * uWin[i].w * (0.18 + 0.82 * max(dot(n, e) / sqrt(p + 0.01), 0.0)) / (1.0 + p * 0.34) * smoothstep(-0.1, 0.3, dot(vP.xz - uWin[i].xz, in_));
      // Sonnenfleck: vom Punkt Richtung Sonne zurück zum Fenster, mit Fensterkreuz
      if (uWin[i].w > 0.0) {
        float deep = dot(vP.xz - uWin[i].xz, in_);
        float high = h + deep * 0.95, side = dot(vP.xz - uWin[i].xz, vec2(-in_.y, in_.x)) - deep * 0.4;
        float half_ = uWinD[i].z;
        float hit = smoothstep(half_, half_ - 0.05, abs(side)) * smoothstep(0.02, 0.07, abs(side)) * smoothstep(0.93, 1.0, high) * smoothstep(uWinD[i].w, uWinD[i].w - 0.08, high) * smoothstep(0.02, 0.12, deep) * (1.0 - smoothstep(2.4, 3.2, deep));
        sun = max(sun, hit);
      }
    }
    L *= ao;
    if (h > uH - 0.02) L *= 0.82;
    L += uSunC * sun * max(n.y, 0.12) * mix(0.55, 1.0, ao);
    // nichts brennt aus
    L = L / (1.0 + max(L - 0.75, 0.0) * 0.55);
    diffuseColor.rgb *= L;`);
};
INNER.customProgramCacheKey = () => 'innen';

const crosses = (ax, az, bx, bz, [x1, z1, x2, z2]) => { let a = 0, b = 1; for (const [o, d, lo, hi] of [[ax, bx - ax, x1, x2], [az, bz - az, z1, z2]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return false; continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); } return a < b; };
export function makeInside(ctx) {
  const { scene, world, player, P, npcs, glow, doors } = ctx; let now = null;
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
    U.uFloor.value = base; U.uH.value = made.H; occluders(room, made); lights(); world.inside = now;
    ctx.crew?.(now); populate(); return now;
  }
  // Raumgrenzen, Trennwände und Möbel für die Verschattung
  function occluders(room, made) {
    const a = (room.face % 2 ? room.d : room.w) / 2, c = (room.face % 2 ? room.w : room.d) / 2, x0 = room.cx - a + .08, x1 = room.cx + a - .08, z0 = room.cz - c + .08, z1 = room.cz + c - .08;
    U.uRoom.value.set(x0, z0, x1, z1);
    const walls = new Set(made.walls), outer = q => q[2] < x0 + .2 || q[0] > x1 - .2 || q[3] < z0 + .2 || q[1] > z1 - .2;
    const list = [...made.boxes.filter(q => !walls.has(q) && !outer(q)).map(q => [q, .9]), ...made.walls.filter(q => !outer(q)).map(q => [q, 3])].slice(0, NB);
    for (let i = 0; i < NB; i++) { const e = list[i]; if (e) { U.uBox.value[i].set(...e[0]); U.uBoxH.value[i] = e[1]; } else U.uBox.value[i].set(0, -99, 0, 0); }
  }
  function lights() {
    const p = player.position, L = now.near(now.lamps, N), W = now.near(now.windows, N), c = new THREE.Color(), off = now.room.dark?.() ? .05 : 1;
    for (let i = 0; i < N; i++) { const l = L[i], w = W[i]; if (l) { U.uLamp.value[i].set(l.x, now.base + l.y, l.z, l.k * 1.05 * off); c.set(l.c); U.uLampC.value[i].set(c.r, c.g, c.b); } else U.uLamp.value[i].set(0, -99, 0, 0); if (w) { U.uWin.value[i].set(w.x, now.base + 1.6, w.z, 1.15); const r = now.room, dx = w.x - r.cx, dz = w.z - r.cz, wide = w.ax !== (r.face % 2 === 1); U.uWinD.value[i].set(wide ? 0 : -Math.sign(dx), wide ? -Math.sign(dz) : 0, w.w / 2, w.hi); } else U.uWin.value[i].set(0, -99, 0, 0); }
  }
  // Wer ist gerade da? Personal nur zur Öffnungszeit, Gäste je nach Uhrzeit, Bewohner abends und nachts
  function populate() {
    const { room, floor } = now, t = ctx.time(), { h } = when(t), type = room.typeAt?.(floor) || room.type, r = seeded(Math.round(room.cx) + Math.floor(t / 180), Math.round(room.cz) + floor), open = isOpen(type, t);
    const busyAt = ['bar', 'saloon', 'strip', 'casino'].includes(type) ? (h > 19 || h < 3 ? .95 : .35) : type === 'diner' ? (h > 6 && h < 9 || h > 11 && h < 14 || h > 17 && h < 20 ? .9 : .3) : .6;
    for (const q of now.staff) { if (['clerk', 'dancer'].includes(q.kind) && !open) continue; if (q.kind === 'guest' && (!open || r() > busyAt)) continue; const n = ctx.person(q, room); if (!n) continue; n.inside = true; n.post = q; n.floorY = base(q); people.push(n); }
    // Bewohner fremder Wohnungen
    if (['wohnung', 'trailer'].includes(type) && !room.own && !ctx.mine(room) && !ctx.away('res:' + room.id)) { const p = ctx.resident(room, floor); if (p && (h < 7.5 || h > 17.5 ? r() < .85 : r() < .3)) { const d = doorOf(room), n = ctx.spawnNPC(room.cx + (r() - .5) * 1.2, room.cz + .4, 'owner', null, p.look, p.fix); n.name = p.name; n.inside = true; n.home = room.id; n.idle = h < 6 || h > 23 ? 'Idle_Loop' : 'Idle_FoldArms_Loop'; people.push(n); } }
  }
  const base = q => q.y || 0;

  // Wo man an der Tür steht: seitlicher Versatz zur Türmitte und Abstand vor (+) oder hinter (-) der Wand
  const atDoor = (room, q) => { const d = doorOf(room), s = Math.sin(d.yaw), c = Math.cos(d.yaw), x = q.x - d.wall.x, z = q.z - d.wall.z; return { s: x * s + z * c, lat: x * c - z * s, nx: s, nz: c, d }; };
  const spot = (d, lat, depth) => ({ x: d.wall.x + Math.cos(d.yaw) * lat + Math.sin(d.yaw) * depth, z: d.wall.z - Math.sin(d.yaw) * lat + Math.cos(d.yaw) * depth });
  // Tür geht schon auf, während man darauf zuläuft; drop, wenn man doch vorbeigeht
  let ahead = null;
  const unpeek = () => { if (ahead) { swing.splice(swing.indexOf(ahead.l), 1); ahead.l.drop(); ahead = null; } };
  function peek(room) { if (ahead?.room === room) { ahead.l.want = -1.8; return; } unpeek(); if (!room) return; const l = leaf(room, true); l.want = -1.8; swing.push(l); ahead = { room, l }; play('wood', { vol: .35 }); }
  // verschlossen: die Klinke rappelt
  function rattle(room) { const l = leaf(room, true); swing.push(l); l.rattle = .45; ctx.later(.5, () => { swing.splice(swing.indexOf(l), 1); l.drop(); }); play('lever', { vol: .6 }); play('wood', { delay: .12, vol: .35 }); }
  function enter(room, floor = 0, q = player.position) {
    if (now) return; const at = atDoor(room, q), lat = clamp(at.lat, -.35, .35), p = spot(at.d, lat, -.55), had = ahead?.room === room;
    unpeek(); if (!had) play('wood', { vol: .35 }); play('lever', { vol: .3 }); room.hide.visible = false; player.position.set(p.x, player.position.y, p.z); show(room, floor); ctx.collide(player.position, .3); if (now.leaf) { now.leaf.open = -1.8; now.leaf.want = 0; } muffle(true); ctx.entered(room);
  }
  function leave(quick) {
    if (!now) return; const { room } = now, at = atDoor(room, player.position), p = spot(at.d, clamp(at.lat, -.35, .35), .62);
    clearRoom(); now = null; world.inside = null; room.hide.visible = true; player.position.set(p.x, room.base, p.z); muffle(false);
    if (!quick) { const l = leaf(room, true); l.open = -1.8; l.want = 0; swing.push(l); play('lever', { vol: .3 }); play('wood', { delay: .35, vol: .35 }); ctx.later(.9, () => { swing.splice(swing.indexOf(l), 1); l.drop(); }); }
    ctx.left(room);
  }
  function toFloor(f, q) { if (!now) return; const room = now.room; show(room, f); if (q) player.position.set(q.x, player.position.y, q.z); else { const s = now.things.find(t => t.type === 'stairs'); if (s) player.position.set(s.x, player.position.y, s.z); } ctx.collide(player.position, .3); ctx.entered(room); }
  // gleiches Haus, neu gebaut (nach Umbau): alte Hülle freigeben, neue verbergen
  function swap(r) { if (!now) return; const f = now.floor; r.hide.visible = false; show(r, Math.min(f, r.floors - 1)); if (now.leaf) now.leaf.open = 0; }
  function rebuild() { if (now) { const f = now.floor; show(now.room, f); if (now.leaf) now.leaf.open = 0; } }

  const V = new THREE.Vector3();
  // Kamera: hinter der Figur, aber nie durch Wand oder Decke. Wird es eng, Ich-Sicht
  function camera(cam, yaw, pitch, dist, dt) {
    const p = player.position, y0 = now.base + 1.92, cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp; let free = Math.min(dist, 3.4);
    if (dy > .01) free = Math.min(free, (now.H - .18 - 1.92) / dy); if (dy < -.01) free = Math.min(free, 1.3 / -dy);
    const m = .2; // Abstand zur Wand
    for (const [x1, z1, x2, z2] of now.walls) { let a = 0, b = free + m; for (const [o, d, lo, hi] of [[p.x, dx, x1 - m, x2 + m], [p.z, dz, z1 - m, z2 + m]]) { if (Math.abs(d) < 1e-5) { if (o < lo || o > hi) { a = 9; b = 0; } continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); } if (a < b && a < free) free = Math.max(0, a); }
    now.zoom = free < (now.zoom ?? free) ? free : (now.zoom ?? free) + (free - (now.zoom ?? free)) * Math.min(1, dt * 4);
    const first = now.zoom < .95 || dist < 1; now.first = first; if (first) { cam.position.set(p.x, y0 - .28, p.z); V.set(p.x - dx * 3, y0 - dy * 3, p.z - dz * 3); cam.lookAt(V); }
    else { const sx = -Math.cos(yaw), sz = Math.sin(yaw); const side = Math.min(.6, .4 * cam.aspect); let o = side; for (const q of [side * .5, side]) { const x = p.x + sx * (q + .22) + dx * now.zoom, z = p.z + sz * (q + .22) + dz * now.zoom; if (now.walls.some(w => x > w[0] - .06 && x < w[2] + .06 && z > w[1] - .06 && z < w[3] + .06) || now.walls.some(w => crosses(p.x, p.z, x, z, w))) { o = q - side * .5; break; } } now.over = (now.over ?? o) + (o - (now.over ?? o)) * Math.min(1, dt * 6); if (o < now.over) now.over = o; o = now.over; cam.position.set(p.x + dx * now.zoom + sx * o, y0 + dy * now.zoom, p.z + dz * now.zoom + sz * o); cam.lookAt(p.x - dx * 1.6 + sx * o * .8, y0 - dy * .5 - .34, p.z - dz * 1.6 + sz * o * .8); }
    return first;
  }
  function update(dt, day, sky, grey = 0) {
    for (const l of [...swing, now?.leaf]) if (l) { l.open += (l.want - l.open) * Math.min(1, dt * 9); l.g.rotation.y = l.yaw + l.open; if (l.rattle > 0) { l.rattle -= dt; l.g.rotation.y = l.yaw + Math.sin(l.rattle * 70) * .05; } }
    if (!now) return; const k = .12 + day * 1.15; U.uDayC.value.set(k * (.75 + sky.r * .3), k * (.75 + sky.g * .3), k * (.75 + sky.b * .3)); glass.opacity = clamp(.82 - day * 1.1, .05, .8); const sun = clamp(day * 1.6 - .35, 0, 1) * (1 - grey); U.uSunC.value.set(1.25 * sun, 1.0 * sun, .68 * sun);
    if ((now.t -= dt) < 0) { now.t = .5; lights(); }
  }
  return { enter, leave, peek, rattle, atDoor, toFloor, rebuild, swap, camera, update, doorOf, get now() { return now; }, get busy() { return false; }, people };
}
