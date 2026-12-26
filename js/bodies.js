// Wer am Boden liegt, bleibt liegen: kein Aufstehen, kein Verschwinden vor deinen Augen.
// Weg ist jemand erst, wenn du weit genug fort bist und nicht hinsiehst; wichtige Leute kommen Stunden später wieder
import * as THREE from 'three';
import { L } from './lines.js';
import { moveDealer } from './drugs.js';

const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
// Wie lange jemand mit festem Platz fehlt (Spielminuten)
const AWAY = { dealer: 600, crew: 480, friend: 360, worker: 480, boss: 720, fence: 600, bulle: 480, mate: 240, owner: 960 };

export function makeBodies(ctx) {
  const { npcs, player, camera, state } = ctx, frustum = new THREE.Frustum(), M = new THREE.Matrix4(), P = new THREE.Vector3();
  let t = 0, fresh = true, n_ = 0;
  // Kann man diese Stelle gerade sehen?
  function seen(x, z, y = 1, r = 1.2) {
    if (ctx.inside()) return false;
    const d = Math.hypot(x - player.position.x, z - player.position.z); if (d > Math.min(80, ctx.far())) return false;
    frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    P.set(x, ctx.ground(x, z) + y, z); return frustum.intersectsSphere({ center: P, radius: r });
  }
  const list = () => state().downed ||= [], out = () => state().out ||= {};
  const away = key => (out()[key] || 0) > state().time;
  const keyOf = n => n.spot?.key || (n.role === 'mate' ? 'friend:' + n.spot?.id : null) || (n.role === 'owner' && n.home ? 'res:' + n.home : null);

  // n geht zu Boden. from: woher der Treffer kam
  function down(n, { flat = false, from = null, speed = 0 } = {}) {
    const p = n.obj.position;
    n.dead = true; n.ko = true; n.state = 'ko'; n.speed = 0; n.path = null; n.consume = null; n.t = Infinity; n.armed = false;
    if (from) { // mit dem Gesicht zum Angreifer, dann fällt man von ihm weg
      n.yaw = Math.atan2(from.x - p.x, from.z - p.z); n.obj.rotation.y = n.yaw;
      const d = Math.hypot(p.x - from.x, p.z - from.z) || 1, push = Math.min(9, 1.2 + speed * .55); n.slide = { x: (p.x - from.x) / d * push, z: (p.z - from.z) / d * push };
    }
    const key = keyOf(n); if (key) out()[key] = state().time + (AWAY[n.role] || 480);
    if (n.role === 'dealer' && n.spot) moveDealer(n.spot.key);
    if (!n.inside) {
      n.rec = { id: Date.now() % 1e9 + n_++, x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +n.yaw.toFixed(2), role: n.role, name: n.name, look: n.look, female: n.female, voice: n.obj.userData.voice, flat };
      list().push(n.rec); if (list().length > 24) list().shift();
    }
    react(n);
  }

  // Umstehende: schreien, weglaufen, hinschauen, helfen
  function react(victim) {
    const p = victim.obj.position; let helper = false, loud = 0;
    for (const o of npcs) {
      if (o === victim || o.ko || o.state === 'fight' || o.fixed || !!o.inside !== !!victim.inside || ['dealer', 'boss', 'fence', 'mate', 'biker'].includes(o.role) || o.follow) continue;
      const d = o.obj.position.distanceTo(p); if (d > 17) continue;
      const r = Math.random(); o.consume = null; o.path = null; o.sit = false; o.body = victim;
      if (o.role === 'bulle' || !helper && d < 12 && r < .22) { helper = true; o.state = 'help'; o.t = 22; if (loud++ < 2) ctx.say(o.obj, pick(L.help)); }
      else if (r < .6) { o.state = 'flee'; o.t = rnd(5, 9); o.pace = 4.6; o.from = { x: p.x, z: p.z }; if (loud++ < 2) ctx.say(o.obj, pick(L.shock)); }
      else { o.state = 'gaffen'; o.t = rnd(8, 16); if (loud++ < 2) ctx.say(o.obj, pick(L.gawk)); }
    }
  }
  // Schaulustige und Helfer
  function witness(o, dt) {
    const p = o.obj.position, v = o.body;
    if (!v || !npcs.includes(v) || o.t <= 0) { o.state = 'idle'; o.t = 1; o.body = null; o.idle = 'Idle_Loop'; return; }
    const q = v.obj.position, d = Math.hypot(q.x - p.x, q.z - p.z), want = o.state === 'help' ? 1.0 : 3.2;
    o.yaw = Math.atan2(q.x - p.x, q.z - p.z);
    if (d > want + .2) o.speed = o.state === 'help' ? 2.6 : 1.4;
    else o.idle = o.state === 'help' ? 'Crouch_Idle_Loop' : d < 2.4 ? 'Idle_Loop' : 'Idle_FoldArms_Loop';
  }
  // der Stoß, der einen noch ein Stück weiterschiebt
  function slide(n, dt) {
    const s = n.slide, p = n.obj.position; p.x += s.x * dt; p.z += s.z * dt; ctx.world.collide(p, .35, !!n.inside);
    const k = Math.max(0, 1 - dt * 5); s.x *= k; s.z *= k;
    if (Math.hypot(s.x, s.z) < .2) { n.slide = null; if (n.rec) { n.rec.x = +p.x.toFixed(2); n.rec.z = +p.z.toFixed(2); } }
  }

  function restore(rec) {
    const n = ctx.spawnNPC(rec.x, rec.z, rec.role === 'dealer' ? 'gast' : rec.role, null, rec.look, { female: rec.female, voice: rec.voice });
    n.name = rec.name; n.rec = rec; n.dead = n.ko = true; n.state = 'ko'; n.t = Infinity; n.yaw = rec.yaw; n.obj.rotation.y = rec.yaw; n.flat = rec.flat; n.settled = false;
    if (rec.flat) ctx.flatten(n, true);
  }
  function update(dt) {
    if ((t -= dt) > 0) return; t = .5;
    const p = player.position, recs = list();
    if (!ctx.inside()) {
      // nach dem Laden liegen sie wieder dort, wo sie lagen
      for (const rec of [...recs]) {
        const d = Math.hypot(rec.x - p.x, rec.z - p.z), live = npcs.some(n => n.rec === rec);
        if (d > 90) { if (!live) recs.splice(recs.indexOf(rec), 1); }
        else if (!live && (fresh || !seen(rec.x, rec.z, .3))) restore(rec);
      }
      fresh = false;
    }
    for (const n of [...npcs]) {
      if (!n.dead) continue; const q = n.obj.position, d = Math.hypot(q.x - p.x, q.z - p.z);
      if (ctx.inside() || d < 55 || seen(q.x, q.z, .3)) continue;
      ctx.removeNPC(n); const i = recs.indexOf(n.rec); if (i >= 0) recs.splice(i, 1);
    }
    for (const k in out()) if (out()[k] <= state().time) delete out()[k];
  }
  return { down, update, away, seen, witness, slide, reset: () => { fresh = true; } };
}
