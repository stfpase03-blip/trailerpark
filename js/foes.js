// Gegner: sehen und hören, werden misstrauisch, warnen, greifen an, suchen, ziehen sich zurück
// Zustände (n.alert): ahnungslos (leer) · 'misstrauisch' · 'warnung' · dann n.state 'fight' · 'search' · 'flee' / 'surrender'
import * as THREE from 'three';
import { rnd, pick, clamp } from './util.js';
import { gangOf } from './layout.js';
import { GANGS } from './zones.js';
import { L } from './lines.js';

const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export function makeFoes(ctx) {
  const { npcs, player, P, say, toast, spawnNPC, world } = ctx, S = () => ctx.state(), V = new THREE.Vector3(), probe = new THREE.Vector3();
  const own = () => S().gang?.id;
  const enemyGang = n => n.gang && n.gang !== own() && n.gang !== 'mine';
  // Gedächtnis: was du einer Gang angetan hast, vergisst sie nur langsam
  function grudge(g) { const s = S(), m = (s.grudge ||= {})[g]; if (!m) return 0; return Math.max(0, m.v - (s.time - m.t) / 2880); }
  function remember(g, v = 1) {
    const s = S(), was = grudge(g); (s.grudge ||= {})[g] = { v: Math.min(6, was + v), t: s.time };
    if (was < 2 && was + v >= 2 && GANGS[g]) toast(`${GANGS[g].i} Die ${GANGS[g].n} merken sich dein Gesicht.`);
  }
  const sees = (n, range) => {
    const q = n.obj.position, p = player.position, d = q.distanceTo(p);
    if (ctx.inside() ? !n.inside : n.inside) return false;
    if (d > range || (d > 3 && Math.cos(angle(Math.atan2(p.x - q.x, p.z - q.z), n.yaw)) < .1)) return false;
    return ctx.clear(q, p);
  };
  const range = () => { const h = S().time / 60 % 24; return h > 21 || h < 6 ? 10 : 15; };
  const face = (n, p) => { n.yaw = Math.atan2(p.x - n.obj.position.x, p.z - n.obj.position.z); };
  function attack(n) { n.alert = null; n.demanding = 0; n.state = 'fight'; n.target = P; n.consume = null; n.sit = false; n.fightT = 0; n.lost = 0; }

  // ---------- Wahrnehmung: true = die Person ist mit dir beschäftigt ----------
  function aware(n, dt) {
    if (P.ko) { n.alert = null; n.demanding = 0; return false; }
    const d = n.obj.position.distanceTo(player.position);
    // Abzocker fordern erst, dann schlagen sie zu. Weggehen reicht.
    if (n.demanding) {
      n.demanding += dt; face(n, player.position); n.idle = 'Idle_Loop'; n.alert = 'warnung'; if (d > 2) n.speed = 1.6;
      if (d > 9) { n.demanding = 0; n.alert = null; n.cooldown = 60; return false; }
      if (n.demanding > 3.5 && d < 4) { attack(n); n.mug = true; }
      return true;
    }
    if (!enemyGang(n) && !n.hear) return false;
    if (n.hear) { // Lärm: hinschauen und nachsehen
      n.hearT -= dt; const q = n.obj.position, far = Math.hypot(n.hear.x - q.x, n.hear.z - q.z); face(n, n.hear); n.idle = 'Idle_Loop'; if (far > 5 && n.hearT < 4) n.speed = 1.5;
      if (n.hearT <= 0) { n.hear = null; n.alert = null; }
      if (!enemyGang(n)) return !!n.hear;
    }
    const see = sees(n, range()), peace = ctx.peace(n.gang), hostile = !peace && (grudge(n.gang) >= 2 || !!own() && GANGS[own()]?.rival === n.gang), armed = !!S().w?.cur, home = gangOf(Math.floor(n.obj.position.x / 64), Math.floor(n.obj.position.z / 64)) === n.gang;
    const reason = see && !peace && (hostile && d < 11 || armed && d < 9 || home && d < 4.5);
    if (!reason) {
      n.sus = Math.max(0, (n.sus || 0) - dt);
      if (see && d < 6) { n.alert = 'misstrauisch'; face(n, player.position); n.idle = 'Idle_FoldArms_Loop'; return true; } // nur beäugen
      if (!n.sus && !n.hear) n.alert = null;
      return !!n.hear || n.sus > 0;
    }
    n.sus = (n.sus || 0) + dt; face(n, player.position); n.sit = false; n.idle = 'Idle_FoldArms_Loop';
    const warnAt = hostile ? .3 : 2, goAt = hostile ? 2 : 7;
    if (n.sus > goAt) { attack(n); say(n.obj, pick(L.angry)); return true; }
    if (n.sus > warnAt) { if (n.alert !== 'warnung') { n.alert = 'warnung'; say(n.obj, pick(L.gangwarn)); toast(hostile ? '⚠️ Die haben eine Rechnung mit dir offen. Weg hier!' : armed ? '⚠️ „Steck das weg!“' : '⚠️ „Zieh Leine!“'); } }
    else n.alert = 'misstrauisch';
    return true;
  }
  // Schläge, Schüsse, Motoren: wer in der Nähe ist, hört es
  function noise(pos, r) {
    for (const n of npcs) if (!n.ko && n.state === 'idle' && (enemyGang(n) || n.role === 'bulle') && n.obj.position.distanceTo(pos) < r) { n.hear = { x: pos.x, z: pos.z }; n.hearT = rnd(5, 8); n.alert = 'misstrauisch'; }
  }

  // ---------- Kampf ----------
  let lastHit = 0, clock = 0;
  // Deckung: ein Punkt in der Nähe, von dem aus man nicht gesehen wird
  function cover(n) {
    const q = n.obj.position;
    for (let r = 1.5; r <= 4.5; r += 1.5) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; probe.set(x, 0, z); world.collide(probe, .35); if (Math.hypot(probe.x - x, probe.z - z) < .1 && !ctx.clear(probe, player.position)) return { x, z }; }
    return null;
  }
  const go = (n, x, z, speed) => { const q = n.obj.position, d = Math.hypot(x - q.x, z - q.z); if (d > .35) { n.yaw = Math.atan2(x - q.x, z - q.z); n.speed = speed; } return d; };
  // Gegen dich. Gibt true zurück, wenn jetzt zugeschlagen werden darf.
  function fight(n, d, dt) {
    const q = n.obj.position, p = player.position; n.fightT = (n.fightT || 0) + dt; n.max ||= Math.max(n.hp, 40); n.alert = null;
    // fast am Ende: abhauen oder aufgeben
    if (n.hp < n.max * .3 && !n.gaveUp && !n.raider && !n.hero && n.role !== 'boss') {
      n.gaveUp = true;
      if (Math.random() < .5) { n.state = 'flee'; n.t = 12; say(n.obj, pick(L.scared)); } else { n.state = 'surrender'; n.t = 14; say(n.obj, pick(L.giveup)); toast('🏳️ Der gibt auf.'); }
      return false;
    }
    // aus den Augen verloren → suchen
    if ((n.look = (n.look || 0) - dt) <= 0) { n.look = .35; n.see = d < 24 && ctx.clear(q, p); }
    if (n.see || !n.last) { n.last = { x: p.x, z: p.z }; n.lost = 0; } else if ((n.lost += dt) > 3.5) { n.state = 'search'; n.t = 14; return false; }
    // Verstärkung rufen
    if (enemyGang(n) && !n.called && !n.raider && n.fightT > 3) {
      n.called = true; let came = 0;
      for (const o of npcs) if (o !== n && o.gang === n.gang && !o.ko && o.state === 'idle' && o.obj.position.distanceTo(q) < 40) { attack(o); came++; }
      if (!came) { const a = rnd(0, 6.28), x = p.x + Math.sin(a) * 30, z = p.z + Math.cos(a) * 30; probe.set(x, 0, z); world.collide(probe, .5); if (!ctx.seen(probe.x, probe.z)) { const o = spawnNPC(probe.x, probe.z, 'gang', null, { ...ctx.uniform(n.gang), uniform: true }); o.gang = n.gang; o.brave = true; o.hp = 60; attack(o); o.called = true; came++; } }
      if (came) { say(n.obj, pick(L.backup)); toast('📣 Er ruft Verstärkung!'); }
    }
    if (n.armed && ctx.gunfightReady()) { // Schusswaffe: Abstand halten, zwischendurch in Deckung
      n.phaseT = (n.phaseT || 0) - dt;
      if (n.phaseT <= 0) { n.hiding = !n.hiding && (n.cover = cover(n)) !== null; n.phaseT = n.hiding ? rnd(1.4, 2.6) : rnd(2.5, 4.5); }
      if (n.hiding && n.cover) { if (go(n, n.cover.x, n.cover.z, 3.4) < .4) { face(n, p); n.idle = 'Idle_Loop'; n.lost = 0; } return false; }
      if (d < 6) { n.yaw = Math.atan2(q.x - p.x, q.z - p.z); n.speed = 2.6; return false; }
      if (d > 14) go(n, p.x, p.z, 3.4);
      ctx.gunfight(n, d, dt); return false;
    }
    // Faust: nur zwei gehen ran, die anderen umzingeln
    const band = npcs.filter(o => o.state === 'fight' && o.target === P && !o.ko && !o.armed).sort((a, b) => a.obj.position.distanceTo(p) - b.obj.position.distanceTo(p)), rank = band.indexOf(n);
    if (rank >= 2) {
      const a = Math.atan2(band[0].obj.position.x - p.x, band[0].obj.position.z - p.z) + rank / band.length * 6.283 + Math.sin(clock * .5 + n.phase) * .4;
      if (go(n, p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3, 2.6) < .5) { face(n, p); n.idle = 'Idle_Loop'; }
      return false;
    }
    face(n, p);
    if (d > 1.3) { n.speed = n.role === 'bulle' ? 5.2 : 3.6; return false; }
    if (n.cool > 0 || clock - lastHit < .55) return false;
    lastHit = clock; return true;
  }
  // suchen und aufgeben
  function other(n, dt) {
    const q = n.obj.position, d = q.distanceTo(player.position);
    if (n.state === 'surrender') { face(n, player.position); n.idle = 'Idle_FoldArms_Loop'; if (n.t <= 0 || d > 20) { n.state = 'idle'; n.target = null; n.alert = null; } return; }
    if (!P.ko && d < 13 && sees(n, 13)) { attack(n); n.gaveUp = n.gaveUp || false; return; }
    if (n.last && go(n, n.last.x, n.last.z, 2.4) < 1) { n.last = null; }
    if (!n.last) { n.yaw += Math.sin(n.t * 1.7) * dt * 2.2; n.idle = 'Idle_Loop'; }
    if (n.t <= 0 || P.ko) { n.state = 'idle'; n.target = null; n.last = null; if (!P.ko && d < 30) say(n.obj, pick(L.gone)); }
  }

  // ---------- Stress zwischen Gangs und Rache ----------
  let t = 3, revenge = 90;
  function update(dt) {
    clock += dt;
    if ((t -= dt) <= 0) {
      t = 4;
      const free = npcs.filter(n => n.gang && !n.ko && n.state === 'idle' && !n.alert);
      for (const a of free) { const b = free.find(o => o.gang !== a.gang && o.obj.position.distanceTo(a.obj.position) < 7); if (b && !(a.stressed > clock)) { a.stressed = b.stressed = clock + 60; face(a, b.obj.position); face(b, a.obj.position); say(a.obj, pick(L.angry)); if (Math.random() < .5) { a.state = b.state = 'fight'; a.target = b; b.target = a; } break; } }
    }
    if ((revenge -= dt) > 0 || ctx.inside() || P.ko) return; revenge = rnd(70, 140);
    const p = player.position, turf = gangOf(Math.floor(p.x / 64), Math.floor(p.z / 64));
    const g = Object.keys(S().grudge || {}).find(k => k !== own() && grudge(k) >= 3 && !ctx.peace(k) && (turf === k || turf === 'mine'));
    if (!g || npcs.some(n => n.raider && !n.ko)) return;
    for (let i = 0, got = 0; i < 12 && got < 2; i++) { const a = rnd(0, 6.28), x = p.x + Math.sin(a) * 28, z = p.z + Math.cos(a) * 28; probe.set(x, 0, z); world.collide(probe, .5); if (ctx.seen(probe.x, probe.z)) continue; const o = spawnNPC(probe.x, probe.z, 'gang', null, { ...ctx.uniform(g), uniform: true }); o.gang = g; o.brave = true; o.hp = 60; o.raider = true; attack(o); got++; if (got === 1) { say(o.obj, pick(L.gangwarn)); toast(`${GANGS[g].i} Die ${GANGS[g].n} wollen Rache!`); } }
  }
  return { aware, noise, fight, other, update, remember, grudge };
}
