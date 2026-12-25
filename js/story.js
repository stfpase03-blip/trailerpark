import { height } from './terrain.js';
// Aufträge der Nachbarn, Ruf/Level und zufällige Ereignisse
import * as THREE from 'three';
import { pick, rnd, clamp, Builder } from './util.js';
import { DRUGS } from './drugs.js';
import { L } from './lines.js';
import { play } from './audio.js';

export const RANKS = ['Frischling', 'Pfandsammler', 'Dosenstecher', 'Grillmeister', 'Platzwart', 'Kiezgröße', 'Platzkönig', 'Legende'];
export const need = lvl => 60 + lvl * 60;
export function levelOf(xp) { let l = 0; while (xp >= need(l)) { xp -= need(l); l++; } return { lvl: l + 1, rest: xp, next: need(l) }; }

export function makeStory(ctx) {
  const { npcs, player, scene, world, toast, say, sfx, add } = ctx;
  const S = () => ctx.state();

  // Leuchtsäule als Wegweiser
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 30, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  beacon.visible = false; scene.add(beacon);
  const badge = (() => { const b = new Builder(); b.add('box', 0, 0.22, 0, 0.14, 0.42, 0.14, '#ffd21f').add('box', 0, -0.14, 0, 0.14, 0.14, 0.14, '#ffd21f'); return b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false, false).geometry; })();

  function xp(n) {
    const before = levelOf(S().xp).lvl; S().xp += n; const now = levelOf(S().xp).lvl;
    if (now > before) { const r = now * 10; S().money += r; sfx.coin(); toast(`⭐ Level ${now}: ${RANKS[Math.min(now - 1, RANKS.length - 1)]}! +${r} €`); }
  }

  // ---------- Aufträge ----------
  const spotNear = (min, max) => { const a = rnd(0, 6.28), d = rnd(min, max), p = { x: player.position.x + Math.cos(a) * d, z: player.position.z + Math.sin(a) * d }; world.collide(p, 1); return { x: Math.round(p.x), z: Math.round(p.z) }; };
  function offerFor(name) {
    const kind = pick(['bier', 'wurst', 'paket', 'klopper', 'zwerg', 'pfand', 'kippe', 'schnaps', 'gross', 'weit']);
    const lvl = levelOf(S().xp).lvl, pay = n => n + lvl * 3;
    if (kind === 'bier') return { kind, name, text: L.job[0], item: 'bier', n: 2, money: pay(10), xp: 40 };
    if (kind === 'kippe') return { kind, name, text: L.job[0], item: 'kippe', n: 3, money: pay(11), xp: 40, what: '3 Kippen' };
    if (kind === 'schnaps') return { kind, name, text: L.job[0], item: 'schnaps', n: 1, money: pay(20), xp: 60, what: 'eine Flasche Selbstgebrannten' };
    if (kind === 'gross') return { kind, name, text: L.job[0], item: 'bier', n: 4, money: pay(22), xp: 60, what: '4 Dosenbier' };
    if (kind === 'weit') return { kind: 'paket', name, text: L.job[2], ...spotNear(220, 420), money: pay(40), xp: 90 };
    if (kind === 'wurst') return { kind, name, text: L.job[1], item: 'wurst', n: 1, money: pay(9), xp: 40 };
    if (kind === 'paket') return { kind, name, text: L.job[2], ...spotNear(80, 190), money: pay(18), xp: 50 };
    if (kind === 'klopper') return { kind, name, text: L.job[3], ...spotNear(50, 120), money: pay(22), xp: 70 };
    if (kind === 'zwerg') return { kind, name, text: L.job[4], ...spotNear(70, 160), money: pay(25), xp: 80 };
    return { kind: 'pfand', name, text: L.job[5], from: S().stats.bottles, n: 5, money: pay(12), xp: 40 };
  }
  let target = null, gnome = null;
  function clearTarget() { if (gnome) { scene.remove(gnome); gnome.geometry.dispose(); gnome = null; } target = null; }
  function finish() {
    const j = S().job; S().money += j.money; add('fun', 15); sfx.coin(); toast(`✅ Auftrag erledigt: +${j.money} €, +${j.xp} Ruf`); S().job = null; clearTarget(); xp(j.xp);
  }
  function talk(n) {
    const j = S().job;
    if (n.offer && !j) {
      const o = n.offer;
      ctx.openMenu(`❗ ${n.name} hat was für dich`, `<p>„${o.what ? `Bring mir ${o.what}, ja?` : o.text.deSubtitle}“</p><p>Lohn: <b>${o.money} €</b> und ${o.xp} Ruf</p><button class="big" data-job="1">Mach ich</button>`);
      ctx.pending = { n, o }; say(n.obj, o.text); return true;
    }
    return false;
  }
  function accept() {
    const { n, o } = ctx.pending; S().job = o; n.offer = null; n.client = true; drop(n); ctx.closeMenu(); toast(o.x !== undefined ? '📍 Ziel ist auf der Karte markiert.' : '📋 Auftrag angenommen.');
  }
  const drop = n => { if (n.badge) { n.obj.remove(n.badge); n.badge = null; } };
  // Gegenstände beim Auftraggeber abliefern (irgendein Nachbar mit dem Namen reicht)
  function deliver(n) {
    const j = S().job; if (!j || n.name !== j.name) return false;
    if (j.item && (S().inv[j.item] || 0) >= j.n) { S().inv[j.item] -= j.n; say(n.obj, L.jobdone[0]); finish(); return true; }
    if (j.kind === 'pfand' && S().stats.bottles - j.from >= j.n) { say(n.obj, L.jobdone[1]); finish(); return true; }
    say(n.obj, L.jobwait[j.item ? 0 : 1]); return true;
  }
  function updateJob() {
    const j = S().job, p = player.position;
    if (!j) { clearTarget(); return; }
    // Auftraggeber wiederfinden, falls er weg ist
    if ((j.item || j.kind === 'pfand') && !npcs.some(n => n.name === j.name && n.client)) {
      const n = npcs.find(n => n.role === 'bewohner' && !n.offer && !n.ko && n.obj.position.distanceTo(p) < 40); if (n) { n.name = j.name; n.client = true; }
    }
    if (j.x === undefined) return;
    const d = Math.hypot(j.x - p.x, j.z - p.z);
    if (j.kind === 'klopper') {
      if (!target && d < 60) { target = ctx.spawnNPC(j.x, j.z, 'bewohner'); target.brave = true; target.hp = 80; target.quest = true; target.idle = 'Idle_FoldArms_Loop'; }
      if (target && target.ko) finish();
      else if (target && !npcs.includes(target)) target = null;
    } else {
      if (j.kind === 'zwerg' && !gnome && d < 60) { const b = new Builder(); b.add('cone', 0, 0.35, 0, 0.5, 0.7, 0.5, '#ffd21f').add('ball', 0, 0.78, 0, 0.36, 0.36, 0.36, '#ffe58a').add('cone', 0, 1.12, 0, 0.36, 0.46, 0.36, '#ffb81f'); gnome = b.mesh(); gnome.position.set(j.x, height(j.x, j.z), j.z); scene.add(gnome); }
      if (d < 2.2) finish();
    }
  }
  let quiet = performance.now() + 120000;
  function offers() {
    if (S().job) return;
    if (npcs.some(n => n.offer) || performance.now() < quiet) return;
    quiet = performance.now() + 240000;
    const n = pick(npcs.filter(n => n.role === 'bewohner' && !n.ko && n.state !== 'fight' && !n.offer && n.obj.position.distanceTo(player.position) < 45));
    if (!n) return;
    n.offer = offerFor(n.name); n.badge = new THREE.Mesh(badge, new THREE.MeshBasicMaterial({ vertexColors: true })); n.badge.position.y = 2.75; n.obj.add(n.badge);
  }

  // ---------- Ereignisse ----------
  let next = 90, ev = null;
  const items = [], crowd = [];
  const rainGeo = new THREE.BufferGeometry(), drops = new Float32Array(600 * 6);
  for (let i = 0; i < 600; i++) { const x = rnd(-22, 22), y = rnd(0, 18), z = rnd(-22, 22); drops.set([x, y, z, x + 0.12, y + 0.7, z], i * 6); }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(drops, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#cfe4ff', transparent: true, opacity: 0.6 }));
  rain.visible = false; rain.frustumCulled = false; scene.add(rain);
  function pickup(x, z, kind) {
    const b = new Builder();
    if (kind === 'geld') b.add('box', 0, 0.06, 0, 0.5, 0.04, 0.28, '#7ddc5a').add('box', 0, 0.09, 0, 0.14, 0.02, 0.2, '#e8ffe0');
    else { b.add('box', 0, 0.2, 0, 0.8, 0.36, 0.55, '#c4392f'); for (let i = 0; i < 6; i++) b.add('cyl', -0.24 + (i % 3) * 0.24, 0.46, -0.12 + (i > 2) * 0.24, 0.12, 0.24, 0.12, '#2f8f4a'); }
    const m = b.mesh(); m.position.set(x, height(x, z), z); scene.add(m); items.push({ m, kind });
  }
  const gather = (n, x, z, fn) => { for (let i = 0; i < n; i++) { const o = ctx.spawnNPC(x + rnd(-4, 4), z + rnd(-4, 4)); fn(o, i); crowd.push(o); } };
  const EVENTS = {
    fest(at) { toast('🎉 Grillfest! Komm zur Leuchtsäule, es gibt Wurst.'); gather(7, at.x, at.z, o => { o.idle = pick(['Dance_Loop', 'Dance_Loop', 'Idle_Talking_Loop']); o.party = true; }); for (let i = 0; i < 3; i++) pickup(at.x + rnd(-3, 3), at.z + rnd(-3, 3), 'kiste'); },
    schlaegerei(at) { toast('🥊 Massenschlägerei auf dem Platz!'); gather(8, at.x, at.z, o => { o.brave = true; }); crowd.forEach((o, i) => { o.state = 'fight'; o.target = crowd[(i + 1) % crowd.length]; }); },
    geld(at) { toast('💸 Geldkoffer verloren! Die Scheine liegen überall.'); for (let i = 0; i < 14; i++) pickup(at.x + rnd(-8, 8), at.z + rnd(-8, 8), 'geld'); },
    bierlaster(at) { toast('🚚 Bierlaster hat Ladung verloren. Greif zu!'); for (let i = 0; i < 6; i++) pickup(at.x + rnd(-6, 6), at.z + rnd(-6, 6), 'kiste'); },
    razzia() { toast('🚨 Razzia! Lass dich nicht mit Stoff erwischen.'); for (let i = 0; i < 3; i++) { const a = i * 2.1, o = ctx.spawnNPC(player.position.x + Math.cos(a) * 30, player.position.z + Math.sin(a) * 30, 'bulle'); o.razzia = true; crowd.push(o); } },
    sturm() { toast('⛈️ Unwetter zieht auf!'); rain.visible = true; },
  };
  function start(kind) {
    stop();
    const at = spotNear(25, 50);
    ev = { kind, t: kind === 'razzia' ? 45 : 70, at: kind === 'razzia' || kind === 'sturm' ? null : at };
    EVENTS[kind](at);
  }
  function stop() {
    for (const o of crowd.splice(0)) if (npcs.includes(o)) ctx.removeNPC(o);
    for (const i of items.splice(0)) { scene.remove(i.m); i.m.geometry.dispose(); }
    rain.visible = false; ev = null;
  }
  // gibt es beim Ereignis noch etwas zu sehen?
  const live = () => !!ev?.at && (items.length > 0 || crowd.some(o => npcs.includes(o) && !o.ko));
  function updateEvent(dt) {
    const p = player.position;
    if (!ev) { if ((next -= dt) <= 0) { next = rnd(120, 220); start(pick(Object.keys(EVENTS))); } return; }
    ev.t -= dt;
    if (ev.at && !items.length && !crowd.some(o => npcs.includes(o))) return stop();
    for (const i of [...items]) if (Math.hypot(i.m.position.x - p.x, i.m.position.z - p.z) < 1.3) {
      if (i.kind === 'geld') { S().money += 2 + (Math.random() * 4 | 0); } else { S().inv.bier = (S().inv.bier || 0) + 3; toast('🍺 +3 Dosenbier'); }
      sfx.coin(); xp(2); scene.remove(i.m); i.m.geometry.dispose(); items.splice(items.indexOf(i), 1);
    }
    if (ev.kind === 'razzia') for (const o of crowd) {
      if (o.ko || o.state === 'fight') continue;
      const q = o.obj.position, d = q.distanceTo(p);
      o.state = 'walk'; o.t = 1; if (!o.cried) { o.cried = true; say(o.obj, L.cop[1]); play('police_siren', { vol: 0.4 }); } o.yaw = Math.atan2(p.x - q.x, p.z - q.z);
      const stash = Object.keys(DRUGS).filter(k => S().inv[k] > 0);
      if (d < 1.8 && stash.length) { for (const k of stash) S().inv[k] = 0; const f = Math.min(S().money, 15); S().money -= f; say(o.obj, L.search[0]); toast(`🚓 Stoff weg und ${f} € Strafe.`); sfx.bad(); ev.t = 0; }
      else if (d < 2.5 && !stash.length) { say(o.obj, L.search[1]); ev.t = Math.min(ev.t, 3); }
    }
    if (ev.kind === 'sturm') {
      rain.position.set(p.x, 0, p.z);
      for (let i = 0; i < 600; i++) { const o = i * 6; let y = drops[o + 1] - dt * 20; if (y < 0) y += 18; drops[o + 1] = y; drops[o + 4] = y + 0.7; }
      rainGeo.attributes.position.needsUpdate = true;
    }
    if (ev.t <= 0) { if (ev.kind === 'sturm') toast('🌤️ Das Unwetter ist vorbei.'); stop(); }
  }

  return {
    xp, talk, accept, deliver, start,
    storm: () => ev?.kind === 'sturm',
    marker() { const j = S().job; return j?.x !== undefined ? j : (live() && ev.at) || ctx.saga() || null; },
    line() {
      const j = S().job;
      if (!j) {
        if (!live()) return null;
        const p = player.position;
        return `${{ fest: '🎉 Grillfest', schlaegerei: '🥊 Schlägerei', geld: '💸 Geldscheine', bierlaster: '🚚 Bierkisten' }[ev.kind]} · ${Math.round(Math.hypot(ev.at.x - p.x, ev.at.z - p.z))} m`;
      }
      const p = player.position, dist = j.x !== undefined ? ` · ${Math.round(Math.hypot(j.x - p.x, j.z - p.z))} m` : '';
      const prog = j.item ? `${Math.min(j.n, S().inv[j.item] || 0)}/${j.n} → ${j.name}` : j.kind === 'pfand' ? `${clamp(S().stats.bottles - j.from, 0, j.n)}/${j.n} → ${j.name}` : { paket: 'Päckchen abliefern', klopper: 'Typen umhauen', zwerg: 'Zwerg retten' }[j.kind];
      return `❗ ${prog}${dist}`;
    },
    update(dt, time) {
      updateEvent(dt); updateJob(); if (Math.random() < dt * 0.25) offers();
      for (const n of npcs) if (n.badge) { n.badge.position.y = 2.75 + Math.sin(time * 4) * 0.12; n.badge.rotation.y = time * 2; if (S().job || n.ko || n.state === 'fight') { drop(n); n.offer = null; } }
      const m = this.marker(); beacon.visible = !!m; if (m) beacon.position.set(m.x, height(m.x, m.z) + 15, m.z);
    },
  };
}
