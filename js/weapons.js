// Waffen: Modelle in der Hand, Schießen und Schlagen, Blut, Polizei mit Sichtkontakt, bewaffnete Gangs
import * as THREE from 'three';
import { ik, turnBone } from './consume.js';
import { Builder, pick, rnd } from './util.js';
import { play } from './audio.js';
import { L } from './lines.js';
import { zoneOf, GANGS } from './zones.js';
import { height } from './terrain.js';
import { CHUNK } from './world.js';

export const WEAPONS = {
  baseball: { n: 'Baseballschläger', i: '🏏', p: 40, dmg: 24, shop: 'hardware' },
  messer: { n: 'Kampfmesser', i: '🔪', p: 60, dmg: 30, shop: 'hardware', blade: true },
  machete: { n: 'Machete', i: '🗡️', p: 120, dmg: 42, shop: 'hardware', blade: true },
  pistole: { n: '9mm-Pistole', i: '🔫', p: 350, dmg: 28, shop: 'guns', gun: true, mag: 12, ammoP: 30, pack: 24, wait: 0.34, range: 30, snd: 'shot_pistol', kick: 0.16 },
  pumpgun: { n: 'Pumpgun', i: '💥', p: 700, dmg: 85, shop: 'guns', gun: true, long: true, mag: 6, ammoP: 35, pack: 12, wait: 0.95, range: 16, snd: 'shot_shotgun', kick: 0.35 },
  ak: { n: 'AK-Sturmgewehr', i: '🎯', p: 1500, dmg: 22, shop: 'guns', gun: true, long: true, auto: true, mag: 30, ammoP: 90, pack: 60, wait: 0.12, range: 40, snd: 'shot_rifle', kick: 0.12 },
};

// Modelle: Griff im Nullpunkt, Lauf bzw. Klinge zeigt nach +z
const METAL = '#2b2e33', STEEL = '#c9ced4', WOOD = '#7a4a28', BLACK = '#17181b';
function model(k) {
  const b = new Builder();
  const box = (x, y, z, w, h, d, c, rx = 0) => b.add('box', x, y, z, w, h, d, c, rx);
  const tube = (y, z, dia, len, c) => b.add('cyl', 0, y, z, dia, len, dia, c, Math.PI / 2);
  if (k === 'messer') { box(0, 0, -0.02, 0.04, 0.05, 0.13, BLACK); box(0, 0, 0.055, 0.05, 0.12, 0.025, METAL); box(0, 0.008, 0.18, 0.016, 0.065, 0.23, STEEL); box(0, 0.018, 0.31, 0.014, 0.038, 0.06, STEEL, 0.5); }
  if (k === 'machete') { box(0, 0, -0.02, 0.045, 0.055, 0.15, WOOD); box(0, 0.01, 0.3, 0.016, 0.08, 0.5, STEEL); box(0, 0.035, 0.52, 0.016, 0.1, 0.12, STEEL); box(0, -0.035, 0.3, 0.018, 0.012, 0.5, '#8d949b'); }
  if (k === 'baseball') { tube(0, 0.04, 0.045, 0.22, BLACK); tube(0, 0.26, 0.06, 0.24, '#c99a5e'); tube(0, 0.52, 0.1, 0.32, '#d8ab6c'); }
  if (k === 'pistole') { box(0, -0.035, -0.02, 0.045, 0.14, 0.065, BLACK, 0.25); box(0, 0.055, 0.075, 0.055, 0.065, 0.25, METAL); box(0, 0.015, 0.085, 0.045, 0.028, 0.21, BLACK); box(0, -0.005, 0.055, 0.015, 0.012, 0.08, BLACK); box(0, 0.095, 0.185, 0.012, 0.018, 0.018, BLACK); box(0, 0.095, -0.035, 0.035, 0.018, 0.018, BLACK); }
  if (k === 'pumpgun') { box(0, -0.02, -0.2, 0.06, 0.12, 0.26, WOOD, -0.18); box(0, 0.03, 0.02, 0.07, 0.11, 0.24, METAL); box(0, -0.05, -0.02, 0.04, 0.1, 0.05, BLACK, 0.3); tube(0.065, 0.4, 0.045, 0.56, METAL); tube(0.015, 0.36, 0.04, 0.46, METAL); tube(0.015, 0.32, 0.085, 0.2, WOOD); box(0, 0.095, 0.66, 0.012, 0.02, 0.02, '#e8c24a'); }
  if (k === 'ak') { box(0, -0.015, -0.2, 0.05, 0.11, 0.27, WOOD, -0.14); box(0, 0.035, 0.06, 0.065, 0.1, 0.32, METAL); box(0, -0.06, -0.01, 0.04, 0.11, 0.05, BLACK, 0.35); box(0, -0.075, 0.14, 0.038, 0.13, 0.08, '#8a3d22', -0.3); box(0, -0.175, 0.19, 0.038, 0.11, 0.08, '#8a3d22', -0.65); tube(0.035, 0.31, 0.085, 0.2, WOOD); tube(0.05, 0.53, 0.035, 0.26, METAL); tube(0.095, 0.36, 0.028, 0.26, METAL); box(0, 0.11, 0.63, 0.012, 0.07, 0.02, BLACK); }
  return b.mesh();
}

export function makeWeapons(ctx) {
  const { scene, camera, world, npcs, player, P, say, toast, spawnNPC, removeNPC } = ctx;
  const S = () => ctx.state(), st = () => S().w || (S().w = { have: {}, ammo: {}, cur: '' });
  const current = () => WEAPONS[st().cur] ? st().cur : '';
  const ammo = k => st().ammo[k] || (st().ammo[k] = { mag: 0, res: 0 });
  let aimT = 0, cool = 0, reloadT = 0, firing = false;

  // ---------- in der Hand ----------
  const models = {};
  let held = null;
  const V = () => new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), Z = V();
  function hold(g, k, aiming) {
    const u = g.userData, w = WEAPONS[k];
    let m = g.userData.weapon;
    if (m && m.userData.kind !== k) { m.removeFromParent(); m = u.weapon = null; }
    if (!k) return;
    if (!m) { m = u.weapon = (models[k] || (models[k] = model(k))).clone(); m.userData.kind = k; m.scale.setScalar(1.25); g.add(m); }
    const [upper, lower, hand] = u.arm, left = ['upperarm_l', 'lowerarm_l', 'hand_l'].map(n => u.bones[n]);
    g.updateMatrixWorld(true);
    const gq = g.getWorldQuaternion(new THREE.Quaternion());
    const fwd = V().set(0, 0, 1).applyQuaternion(gq), right = V().set(-1, 0, 0).applyQuaternion(gq), up = V().set(0, 1, 0);
    let dir;
    if (w.gun) {
      if (!u.saved) u.saved = [upper, lower, ...left.slice(0, 2)].map(b => [b, b.quaternion.clone()]);
      const sh = upper.getWorldPosition(V());
      const t = w.long ? sh.clone().addScaledVector(fwd, aiming ? 0.24 : 0.18).addScaledVector(up, aiming ? -0.14 : -0.33).addScaledVector(right, -0.06)
        : sh.clone().addScaledVector(fwd, aiming ? 0.55 : 0.14).addScaledVector(up, aiming ? 0 : -0.42).addScaledVector(right, aiming ? -0.1 : 0.04);
      ik(upper, lower, hand, t, right.clone().addScaledVector(up, -1));
      dir = fwd.clone().addScaledVector(up, aiming ? 0 : w.long ? -0.22 : -0.9).normalize();
      if (w.long) ik(left[0], left[1], left[2], hand.getWorldPosition(V()).addScaledVector(dir, 0.3).addScaledVector(up, -0.03), right.clone().negate().addScaledVector(up, -1));
    } else {
      // Klinge und Schläger folgen dem Unterarm, so sieht man den Schwung
      dir = hand.getWorldPosition(V()).sub(lower.getWorldPosition(V())).normalize().multiplyScalar(0.35).addScaledVector(fwd, 0.8).addScaledVector(up, k === 'baseball' ? 0.45 : 0.15).normalize();
    }
    const at = hand.getWorldPosition(V()).addScaledVector(dir, 0.07).addScaledVector(up, -0.02);
    g.worldToLocal(m.position.copy(at));
    m.quaternion.copy(gq.invert()).multiply(Q.setFromRotationMatrix(M.lookAt(dir, Z, up)));
  }
  // nach der Animation aufrufen
  function pose() {
    const k = P.ride || P.car || P.ko || P.consume || P.sit ? '' : current();
    hold(player, k, aimT > 0);
    for (const n of npcs) if (n.armed || n.obj.userData.weapon) hold(n.obj, n.armed && !n.ko && n.state === 'fight' ? 'pistole' : '', true);
  }

  // ---------- Effekte ----------
  const flashLight = new THREE.PointLight('#ffb640', 0, 9);
  scene.add(flashLight);
  const sparkGeo = new THREE.SphereGeometry(0.5, 6, 4), sparkMat = new THREE.MeshBasicMaterial({ color: '#ffe27a' }), bloodMat = new THREE.MeshBasicMaterial({ color: '#a30f12' });
  const lineMat = new THREE.LineBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.7 });
  const parts = [], decals = [];
  const decalGeo = new THREE.CircleGeometry(0.5, 9); decalGeo.rotateX(-Math.PI / 2);
  const decalMat = new THREE.MeshBasicMaterial({ color: '#6d0a0c', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  function spark(pos, size, mat, vel, life) {
    const m = new THREE.Mesh(sparkGeo, mat); m.position.copy(pos); m.scale.setScalar(size); scene.add(m);
    parts.push({ m, vel, life });
  }
  function blood(q, dir) {
    const y = ctx.floor(q);
    for (let i = 0; i < 10; i++) spark(V().set(q.x, y + 1.15 + rnd(-0.2, 0.3), q.z), rnd(0.06, 0.14), bloodMat, V().set(dir.x * rnd(0.5, 3) + rnd(-1, 1), rnd(0, 2.5), dir.z * rnd(0.5, 3) + rnd(-1, 1)), rnd(0.3, 0.55));
    for (let i = 0; i < 2; i++) {
      const d = new THREE.Mesh(decalGeo, decalMat);
      const x = q.x + dir.x * rnd(0.1, 1) + rnd(-0.3, 0.3), z = q.z + dir.z * rnd(0.1, 1) + rnd(-0.3, 0.3);
      d.position.set(x, (world.inside ? y : height(x, z)) + 0.07 + decals.length * 0.0002, z); d.scale.setScalar(rnd(0.25, 0.7)); scene.add(d); decals.push(d);
    }
    while (decals.length > 40) scene.remove(decals.shift());
  }
  function tracer(a, b) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), lineMat); scene.add(l);
    parts.push({ m: l, vel: null, life: 0.06, geo: true });
  }
  function muzzle(from, dir) {
    const p = from.clone().addScaledVector(dir, 0.5);
    spark(p, 0.3, sparkMat, V(), 0.05);
    flashLight.position.copy(p); flashLight.intensity = 14;
  }

  // ---------- Sichtlinie ----------
  function clear(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    const chunks = new Set([...world.near(a.x, a.z), ...world.near(b.x, b.z)]);
    for (const c of chunks) for (const [x1, z1, x2, z2] of c.boxes) {
      if (x2 - x1 < 1.2 && z2 - z1 < 1.2) continue;
      let t0 = 0, t1 = 1, hit = true;
      for (const [o, d, lo, hi] of [[a.x, dx, x1, x2], [a.z, dz, z1, z2]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) hit = false; continue; }
        const u = (lo - o) / d, v = (hi - o) / d;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
      if (hit && t1 > t0) return false;
    }
    const ha = height(a.x, a.z), hb = height(b.x, b.z);
    for (let t = 3; t < len - 2; t += 3) if (height(a.x + dx * t / len, a.z + dz * t / len) > ha + (hb - ha) * t / len + 1.4) return false;
    return true;
  }

  // ---------- Angriff ----------
  const friendly = n => ['crew', 'friend', 'mate', 'worker'].includes(n.role);
  function targets(range, cone) {
    const p = player.position, out = [];
    for (const n of [...npcs, ...ctx.game]) {
      if (n.ko || n.state === 'dead' || friendly(n) || !!n.inside !== !!world.inside) continue;
      const q = n.obj.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d > range) continue;
      let off = Math.atan2(dx, dz) - P.yaw; off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      if (off < cone && clear(p, q)) out.push({ n, d, score: off * 14 + d * 0.3 - (n.state === 'fight' ? 4 : 0) });
    }
    return out.sort((a, b) => a.score - b.score);
  }
  function damage(n, dmg, dir) {
    if (n.role === 'tier') { blood(n.obj.position, dir); return ctx.hunt.hit(n, dmg); }
    ctx.under.hitBy(n); n.hp -= dmg; n.hit = 0.4; n.consume = null;
    const q = n.obj.position;
    blood(q, dir); play('body', { at: q, vol: 0.9 });
    q.x += dir.x * 0.3; q.z += dir.z * 0.3; world.collide(q, 0.4);
    if (Math.random() < 0.4) say(n.obj, pick(L.ouch));
    if (n.hp <= 0) { ctx.knockOut(n, true); n.t = 30; n.armed = false; }
    else if (n.role !== 'bulle') {
      if (n.brave || n.gang) { n.state = 'fight'; n.target = P; } else { n.state = 'flee'; n.t = 7; }
    }
  }
  // Schüsse und gezogene Waffen haben Folgen
  function noise() {
    const p = player.position;
    for (const n of npcs) {
      if (n.ko || friendly(n) || n.role === 'bulle' || n.role === 'dealer' || n.gang || n.state === 'fight') continue;
      if (n.role === 'bewohner' && n.obj.position.distanceTo(p) < 22) { n.state = 'flee'; n.t = 6; if (Math.random() < 0.25) say(n.obj, pick(L.scared)); }
    }
    gangs();
  }
  function gangs() {
    const p = player.position, gang = zoneOf(Math.floor(p.x / CHUNK), Math.floor(p.z / CHUNK));
    if (!GANGS[gang] || S().gang?.id === gang) return;
    let called = 0;
    for (const n of npcs) {
      if (n.ko || n.gang !== gang || n.role === 'biker' || n.obj.position.distanceTo(p) > 35) continue;
      if (n.armed === undefined || n.state !== 'fight') { n.armed = n.role === 'boss' || Math.random() < 0.65; if (!called++) say(n.obj, pick(L.gangwarn)); }
      n.state = 'fight'; n.target = P; n.brave = true;
    }
  }

  function shoot(k) {
    const w = WEAPONS[k], a = ammo(k), p = player.position;
    if (cool > 0 || reloadT > 0) return;
    if (!a.mag) { if (a.res) reload(); else { play('dryfire', { vol: 0.8 }); cool = 0.4; } return; }
    a.mag--; cool = w.wait; aimT = 1.4;
    // Zielhilfe: erst in Blickrichtung des Charakters, sonst in Kamerarichtung
    let list = targets(w.range, 0.5);
    if (!list.length) { const c = camera.getWorldDirection(V()); P.yaw = Math.atan2(c.x, c.z); list = targets(w.range, 0.3); }
    if (list.length) { const q = list[0].n.obj.position; P.yaw = Math.atan2(q.x - p.x, q.z - p.z); }
    player.rotation.y = P.yaw;
    const dir = V().set(Math.sin(P.yaw), 0, Math.cos(P.yaw)), from = V().set(p.x, player.position.y + 1.35, p.z).addScaledVector(dir, 0.45);
    play(w.snd, { vol: 0.85 }); muzzle(from, dir); ctx.shake(w.kick);
    const hits = k === 'pumpgun' ? targets(w.range, 0.28).slice(0, 3) : list.slice(0, 1);
    for (const { n, d } of hits) damage(n, w.dmg * (k === 'pumpgun' ? Math.max(0.25, 1 - d / w.range) : 1) * rnd(0.85, 1.15), dir);
    if (!hits.length) tracer(from, from.clone().addScaledVector(dir, w.range * 0.6));
    else for (const { n } of hits) tracer(from, n.obj.position.clone().setY(ctx.floor(n.obj.position) + 1.2));
    noise(); alarm();
    if (!a.mag && a.res) reload();
  }
  function reload() { reloadT = 1.4; play('reload', { vol: 0.8 }); }
  function melee(k) {
    const w = WEAPONS[k];
    if (cool > 0) return;
    cool = 0.5; P.punch = 0.3; P.hand = false;
    play('knife', { vol: 0.8, rate: w.blade ? 1 : 0.75 });
    const hit = targets(2.6, 1.3)[0];
    if (hit) {
      const q = hit.n.obj.position, p = player.position;
      P.yaw = Math.atan2(q.x - p.x, q.z - p.z);
      damage(hit.n, w.dmg * rnd(0.85, 1.15), V().set(Math.sin(P.yaw), 0, Math.cos(P.yaw)));
      ctx.shake(0.22); gangs(); alarm();
    }
  }
  // true = eine Waffe hat übernommen
  function attack() {
    const k = current();
    if (!k) return false;
    if (WEAPONS[k].gun) shoot(k); else melee(k);
    return true;
  }

  // ---------- Polizei: nur was sie sieht ----------
  function sees(n) {
    const q = n.obj.position, p = player.position, d = q.distanceTo(p);
    if (n.ko || d > 30) return false;
    const front = (Math.sin(n.yaw) * (p.x - q.x) + Math.cos(n.yaw) * (p.z - q.z)) / (d || 1);
    return (d < 8 || front > -0.25) && clear(q, p);
  }
  function alarm() {
    if (P.ko) return;
    for (const n of npcs) {
      if (n.role !== 'bulle' || n.state === 'arrest' || !sees(n)) continue;
      n.state = 'arrest'; n.lost = 0; n.consume = null; say(n.obj, L.freeze[0], 'Polizei');
      toast('🚓 Die Polizei hat deine Waffe gesehen. Außer Sicht bleiben!');
    }
  }
  function arrest() {
    const fine = Math.min(S().money, 60);
    S().money -= fine; st().have = {}; st().ammo = {}; st().cur = ''; firing = false;
    for (const n of npcs) if (n.state === 'arrest') { n.state = 'idle'; n.t = 3; }
    ctx.busted(`Festgenommen. Waffen weg, ${fine} € Strafe.`);
  }
  // Zustand „arrest“ eines Polizisten, je Bild
  function chase(n, dt) {
    const q = n.obj.position, p = player.position, d = q.distanceTo(p);
    n.idle = 'Idle_Loop';
    n.lost = clear(q, p) && d < 45 ? 0 : (n.lost || 0) + dt;
    if (n.lost > 0) n.seen ??= p.clone(); else n.seen = null;
    if (n.lost > 4 || P.ko) { n.state = 'idle'; n.t = 4; n.seen = null; if (!P.ko) toast('😮‍💨 Du hast die Polizei abgehängt.'); return; }
    const goal = n.seen || p, way = ctx.route(q, goal);
    n.yaw = Math.atan2(way.x - q.x, way.z - q.z);
    if (Math.hypot(goal.x - q.x, goal.z - q.z) > 1) n.speed = 5;
    if (d < (P.car || P.ride ? 2.6 : 1.3) && n.lost === 0) arrest();
  }
  // bewaffnetes Gangmitglied schießt zurück
  function gunfight(n, d, dt) {
    const q = n.obj.position, p = player.position;
    if (d > 20 || !clear(q, p)) return false;
    n.yaw = Math.atan2(p.x - q.x, p.z - q.z); n.idle = 'Idle_Loop';
    if (d < 3) n.speed = 0;
    if (n.cool <= 0) {
      n.cool = rnd(1.1, 2.1);
      const dir = V().set(p.x - q.x, 0, p.z - q.z).normalize(), from = V().set(q.x, height(q.x, q.z) + 1.35, q.z).addScaledVector(dir, 0.6);
      play('shot_pistol', { at: q, vol: 0.9, range: 60 }); muzzle(from, dir);
      const hit = Math.random() < (P.car ? 0.2 : 0.62 - d * 0.02);
      tracer(from, V().set(p.x + (hit ? 0 : rnd(-1.5, 1.5)), player.position.y + 1.2, p.z + (hit ? 0 : rnd(-1.5, 1.5))));
      if (hit) { blood(p, dir); ctx.hurt(rnd(6, 11), n); }
    }
    return true;
  }

  // ---------- Kaufen und Wechseln ----------
  function equip(k) {
    if (k && !st().have[k]) return;
    st().cur = k; reloadT = 0; firing = false; aimT = 0;
    if (!k) return;
    play('draw', { vol: 0.8 }); alarm();
    if (WEAPONS[k].gun && !ammo(k).mag && ammo(k).res) reload();
  }
  function cycle() {
    const list = ['', ...Object.keys(WEAPONS).filter(k => st().have[k])];
    equip(list[(list.indexOf(current()) + 1) % list.length]);
  }
  function shopRows(shop) {
    const money = S().money;
    return Object.entries(WEAPONS).filter(([, w]) => shop === 'all' || w.shop === shop).map(([k, w]) => {
      const have = st().have[k], a = have && w.gun ? ammo(k) : null;
      let html = `<div class="row"><span class="ico">${w.i}</span><span class="grow"><b>${w.n}</b><small>${w.gun ? `${w.mag} Schuss im Magazin` : `Schaden ${w.dmg}`}</small></span><button data-weap="buy:${k}" ${have || money < w.p ? 'disabled' : ''}>${have ? 'Hast du' : w.p + ' €'}</button></div>`;
      if (a) html += `<div class="row"><span class="ico">📦</span><span class="grow"><b>Munition ${w.n}</b><small>${a.mag} / ${a.res} dabei · ${w.pack} Schuss</small></span><button data-weap="ammo:${k}" ${money < w.ammoP ? 'disabled' : ''}>${w.ammoP} €</button></div>`;
      return html;
    }).join('');
  }
  function bagRows() {
    const list = Object.keys(WEAPONS).filter(k => st().have[k]);
    return list.map(k => `<div class="row"><span class="ico">${WEAPONS[k].i}</span><span class="grow"><b>${WEAPONS[k].n}</b><small>${WEAPONS[k].gun ? `${ammo(k).mag} / ${ammo(k).res} Schuss` : 'Nahkampf'}</small></span><button data-weap="equip:${k}">${current() === k ? '✔ In der Hand' : 'Nehmen'}</button></div>`).join('');
  }
  function button(cmd) {
    const [what, k] = cmd.split(':'), w = WEAPONS[k], s = S();
    if (what === 'buy' && !st().have[k] && s.money >= w.p) {
      s.money -= w.p; st().have[k] = 1; play('cash', { vol: 0.9 });
      if (w.gun) { const a = ammo(k); a.mag = w.mag; a.res = Math.max(a.res, w.mag); }
      toast(`${w.i} ${w.n} liegt in deiner Tasche.`);
    }
    if (what === 'ammo' && s.money >= w.ammoP) { s.money -= w.ammoP; ammo(k).res += w.pack; play('cash', { vol: 0.9 }); }
    if (what === 'equip') equip(k);
  }

  // Beschriftung des roten Knopfs
  function label() {
    const k = current();
    if (!k) return '👊';
    const w = WEAPONS[k];
    return `${w.i}${w.gun ? `<small>${reloadT > 0 ? '…' : `${ammo(k).mag} / ${ammo(k).res}`}</small>` : ''}`;
  }

  let tick = 0;
  function update(dt) {
    cool -= dt; aimT -= dt;
    if (reloadT > 0 && (reloadT -= dt) <= 0) { const k = current(); if (WEAPONS[k]?.gun) { const a = ammo(k), take = Math.min(WEAPONS[k].mag - a.mag, a.res); a.mag += take; a.res -= take; } }
    if (firing && WEAPONS[current()]?.auto && !P.ko && !P.car && !P.ride) shoot(current());
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 220);
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      if (q.vel) { q.vel.y -= 9 * dt; q.m.position.addScaledVector(q.vel, dt); }
      if ((q.life -= dt) <= 0) { scene.remove(q.m); if (q.geo) q.m.geometry.dispose(); parts.splice(i, 1); }
    }
    if ((tick -= dt) > 0) return; tick = 0.5;
    if (current() && !P.car) alarm();
    // Wachen vor der Polizeistation
    const p = player.position;
    for (const c of world.near(p.x, p.z)) for (const t of c.things) if (t.type === 'police' && !npcs.some(n => n.spot?.key === 'cop:' + t.id)) {
      const n = spawnNPC(t.x + 3, t.z + 3, 'bulle', { key: 'cop:' + t.id, x: t.x + 3, z: t.z + 3 }); n.patrol = true; n.brave = true;
    }
  }

  return { update, pose, attack, cycle, equip, button, shopRows, bagRows, label, chase, gunfight, clear, has: () => Object.keys(st().have).length > 0, trigger: v => { firing = v; } };
}
