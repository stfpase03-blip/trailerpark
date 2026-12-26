// Deine Leute: anheuern, einteilen, Ware verkaufen lassen; dazu die Rote Laterne
import * as THREE from 'three';
import { DRUGS } from './drugs.js';
import { L } from './lines.js';
import { play } from './audio.js';
import { femaleLook, randomLook } from './chars.js';
import { pick, rnd } from './util.js';

const PRICE = { ...Object.fromEntries(Object.entries(DRUGS).map(([k, d]) => [k, d.p])), schnaps: 9 };
export const CREW_NAMES = ['Dosenbande', 'Trailer-Kings', 'Die Unrasierten', 'Feinripp-Mafia'];
export const CREW_COLORS = ['#2f6fd0', '#d8438a', '#e8e4da', '#e8762a'];
const uniform = color => ({ tank: false, stain: false, stripes: true, shorts: false, shades: true, beard: false, shirt: color, pants: '#1d1f26', shoe: '#f2f2f2', style: 'cap', capColor: color, uniform: true });
const MAX_CREW = 8;
// wo deine Leute verkaufen
const BEATS = [{ n: 'Dosenparadies', x: 36, z: 100 }, { n: 'Bad Dosenbach', x: -640, z: 330 }, { n: 'Rostkehle', x: -440, z: -830 }, { n: 'Altstadt', x: 1030, z: 6 }, { n: 'Neonmeile', x: 1190, z: -190 }, { n: 'Die Blöcke', x: 1350, z: -120 }];

const emoji = {};
function badge(sign) {
  if (!emoji[sign]) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.font = '48px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sign, 32, 36);
    emoji[sign] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) });
  }
  const s = new THREE.Sprite(emoji[sign]); s.position.y = 2.75; s.scale.setScalar(0.55); return s;
}

export function makeBiz(ctx) {
  const { world, npcs, player, say, toast, spawnNPC, removeNPC, P } = ctx;
  const S = () => ctx.state();
  const dist = n => n.obj.position.distanceTo(player.position);
  const unlocked = () => (S().stats.brewed || 0) > 0 || S().crew.length > 0;
  const row = (ico, title, sub, cmd, label, off) => `<div class="row"><span class="ico">${ico}</span><span class="grow"><b>${title}</b><small>${sub}</small></span><button data-biz="${cmd}" ${off ? 'disabled' : ''}>${label}</button></div>`;
  const big = (cmd, label, off) => `<button class="big" data-biz="${cmd}" ${off ? 'disabled' : ''}>${label}</button>`;
  const money = () => `<p>Dein Geld: <b>${S().money} €</b></p>`;
  let who = null;

  const untag = n => { if (n.tag) { n.obj.remove(n.tag); n.tag = null; } n.seek = false; };
  // welche Aktion bietet diese Figur an?
  const actionFor = n => n.seek && S().crew.length < MAX_CREW ? 'hire' : null;

  // ---------- eigene Gang ----------
  const stock = m => Object.values(m.ware).reduce((a, b) => a + b, 0);
  const beat = m => BEATS[m.beat ?? (m.beat = S().crew.indexOf(m) % BEATS.length)];
  const homeSpot = () => ({ x: 24, z: 51 });
  const memberOf = n => S().crew.find(m => 'crew:' + m.id === n.spot.key);
  const sell = (m, k) => { m.ware[k]--; const sum = Math.round(PRICE[k] * rnd(1.1, 1.5) * 0.7); m.cash += sum; m.sold = (m.sold || 0) + 1; ctx.story.xp(2); if (!stock(m)) toast(`📦 ${m.name} ist ausverkauft. ${m.cash} € warten auf dich.`); return sum; };
  const job = m => m.job || 'sell';
  const WARE = k => DRUGS[k] ? `${DRUGS[k].i} ${DRUGS[k].n}` : '🍶 Schnaps';
  const chip = (cmd, label, on, off) => `<button data-biz="${cmd}" class="${on ? 'on' : ''}" ${off ? 'disabled' : ''}>${label}</button>`;
  const chips = list => `<div class="tabs">${list.join('')}</div>`;
  function memberCard(m, i) {
    const j = job(m), have = Object.keys(PRICE).filter(k => S().inv[k] > 0), bag = Object.entries(m.ware).filter(([, n]) => n > 0);
    const state = j === 'follow' ? 'läuft mit dir und prügelt sich für dich' : j === 'home' ? 'wartet bei dir am Trailer' : bag.length ? `verkauft: ${beat(m).n}` : 'wartet bei dir auf Ware';
    return `<div class="card">${row('🧢', m.name, state, 'fire:' + i, 'Rauswerfen')}` +
      chips([chip(`job:${i}:sell`, '📦 Verkaufen', j === 'sell'), chip(`job:${i}:follow`, '🛡️ Begleiten', j === 'follow'), chip(`job:${i}:home`, '🏠 Pause', j === 'home')]) +
      (j === 'sell' ? '<small>Revier:</small>' + chips(BEATS.map((b, k) => chip(`beat:${i}:${k}`, b.n, beat(m) === b))) : '') +
      `<small>Hat dabei: ${bag.map(([k, n]) => `${n}× ${WARE(k)}`).join(', ') || 'nichts'}</small>` +
      chips([...have.map(k => chip(`ware:${i}:${k}`, `+ ${WARE(k)} (${S().inv[k]})`)), ...(bag.length ? [chip(`back:${i}`, '↩️ Ware zurück')] : [])]) +
      row('💶', `${m.cash} € kassiert`, `schon ${m.sold || 0} verkauft · behält 30 %`, 'cash:' + i, 'Abholen', !m.cash) + '</div>';
  }
  function crewMenu() {
    const s = S(), crew = s.crew, wares = Object.keys(PRICE).reduce((a, k) => a + (s.inv[k] || 0), 0), cash = crew.reduce((a, m) => a + m.cash, 0);
    let html = money() + big('missions', '⭐ Missionen') + ctx.extra();
    if (!crew.length) html += `<p>Du hast noch keine Leute. ${unlocked() ? 'Sprich Nachbarn mit 💼 über dem Kopf an.' : 'Brenn oder ernte erst mal selbst was, dann melden sich Nachbarn mit 💼 über dem Kopf.'}</p>`;
    else html += big('give', `📦 Ware gerecht verteilen (${wares})`, !wares) + big('collect', `💶 Alles abkassieren (${cash} €)`, !cash) + `<p><b>${s.crewName}</b> (${crew.length} von ${MAX_CREW})</p>` + crew.map(memberCard).join('');
    if (crew.length) html += '<p><b>Name deiner Truppe</b></p>' + chips(CREW_NAMES.map((n, i) => chip(`name:${i}`, n, s.crewName === n))) +
      '<p><b>Farbe</b></p><p>' + CREW_COLORS.map((c, i) => `<button data-biz="color:${i}" style="background:${c};width:52px;height:36px;border:${s.crewColor === c ? '4px solid #fff' : 'none'}"></button>`).join(' ') + '</p>';

    ctx.openMenu('👥 Meine Leute', html);
  }
  function hireMenu(n) {
    who = n; say(n.obj, pick(L.hireask));
    ctx.openMenu(`💼 ${n.name} sucht Arbeit`, money() + '<p>Verkauft deine Ware, während du unterwegs bist. Du bekommst 70 % vom Erlös.</p>' + big('hire', 'Einstellen (20 € Handgeld)', S().money < 20));
  }
  // Mit Ware stehen sie in ihrem Revier und verkaufen, ohne Ware warten sie bei dir
  function hangouts() {
    const p = player.position;
    S().crew.forEach((m, i) => {
      const key = 'crew:' + m.id, follow = job(m) === 'follow', selling = job(m) === 'sell' && stock(m) > 0, base = follow ? p : selling ? beat(m) : homeSpot();
      const spot = { key, x: base.x + (selling ? i % 2 * 3 : i * 2.5 - 4), z: base.z + (follow ? 2.5 : i * 1.5), selling, follow };
      const old = npcs.find(n => n.spot?.key === key);
      if (old) { old.spot = spot; old.follow = follow; if (!follow && old.state === 'fight' && old.target !== P) old.state = 'idle'; return; }
      if (Math.hypot(p.x - spot.x, p.z - spot.z) > 75 || ctx.away(key)) return;
      const n = spawnNPC(spot.x, spot.z, 'crew', spot, { ...m.look, ...uniform(S().crewColor) }, { female: m.female, voice: m.voice });
      n.follow = follow; n.name = m.name; n.idle = i % 2 ? 'Idle_FoldArms_Loop' : 'Idle_Talking_Loop'; n.hp = 90; n.wait = 1;
    });
    for (const n of [...npcs]) if (n.role === 'crew' && !memberOf(n)) removeNPC(n);
  }
  const dropCrew = () => { for (const n of [...npcs]) if (n.role === 'crew') removeNPC(n); };
  const face = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  // wird für jede Figur deiner Gang in jedem Bild aufgerufen; false = nichts zu verkaufen
  function deal(n, dt) {
    const m = memberOf(n), p = n.obj.position, spot = n.spot;
    if (m && job(m) === 'follow') return escort(n, S().crew.indexOf(m));
    if (!m || !spot.selling) { n.cust = null; return false; }
    if (Math.hypot(p.x - spot.x, p.z - spot.z) > 45) { n.cust = null; return false; } // erst zurück ins Revier
    n.wait -= dt;
    let c = n.cust;
    if (c && (!npcs.includes(c) || c.ko || c.state === 'fight' || (n.custT -= dt) < 0)) { c.served = true; c = n.cust = null; }
    if (c) {
      const q = c.obj.position, d = p.distanceTo(q);
      n.yaw = face(p, q); n.idle = 'Idle_Talking_Loop';
      c.state = 'idle'; c.t = 2; c.consume = null;
      if (d > 1.4) n.speed = 1.8;
      else {
        c.yaw = face(q, p); c.served = true; n.cust = null; n.wait = rnd(5, 9);
        const k = Object.keys(m.ware).find(k => m.ware[k] > 0), sum = sell(m, k);
        say(n.obj, pick(L.dealer), m.name); say(c.obj, pick(L.buy)); n.punch = 0; play('paper');
        if (p.distanceTo(player.position) < 30) toast(`🤝 ${m.name} vertickt ${DRUGS[k]?.n || 'Schnaps'}: +${sum} €`);
      }
    } else if (n.wait <= 0) {
      const free = npcs.filter(q => q.role === 'bewohner' && !q.served && !q.ko && q.state !== 'fight' && !q.offer && !q.client && Math.hypot(q.obj.position.x - spot.x, q.obj.position.z - spot.z) < 18);
      free.sort((a, b) => a.obj.position.distanceTo(p) - b.obj.position.distanceTo(p));
      if (free[0]) n.cust = free[0];
      else { const a = rnd(0, 6.28); n.cust = spawnNPC(spot.x + Math.sin(a) * 11, spot.z + Math.cos(a) * 11); }
      n.custT = 16;
    } else {
      // ein bisschen auf und ab gehen
      if (!n.stroll || (n.strollT -= dt) < 0) { n.stroll = { x: spot.x + rnd(-6, 6), z: spot.z + rnd(-6, 6) }; n.strollT = rnd(3, 6); }
      if (Math.hypot(n.stroll.x - p.x, n.stroll.z - p.z) > 0.8) { n.yaw = face(p, n.stroll); n.speed = 1.3; }
    }
    return true;
  }
  // Begleiter: bleibt an deiner Seite und geht auf jeden los, der dich angreift
  function escort(n, i) {
    const p = n.obj.position, q = player.position, a = P.yaw + (i % 2 ? 2.3 : -2.3), r = 2 + (i >> 1) * 1.2;
    const gx = q.x + Math.sin(a) * r, gz = q.z + Math.cos(a) * r, d = Math.hypot(gx - p.x, gz - p.z);
    const foe = npcs.find(o => o.state === 'fight' && o.target === P && !o.ko && o.obj.position.distanceTo(q) < 18);
    if (foe) { n.state = 'fight'; n.target = foe; return true; }
    if (Math.hypot(q.x - p.x, q.z - p.z) > 30 && !P.ride && !P.car) { p.set(gx, 0, gz); return true; }
    if (d > 1.2) { n.yaw = face(p, { x: gx, z: gz }); n.speed = d > 7 ? 7.5 : d > 3 ? 4.2 : 2; } else n.yaw = P.yaw;
    n.idle = 'Idle_Loop';
    return true;
  }
  // außer Sicht läuft der Verkauf im Hintergrund weiter
  function sales() {
    for (const m of S().crew) {
      const k = Object.keys(m.ware).find(k => m.ware[k] > 0);
      if (job(m) !== 'sell' || !k || Math.random() > 0.5) continue;
      if (Math.random() < 0.04) { m.ware = {}; toast(`🚓 ${m.name} wurde gefilzt. Die Ware ist weg.`); continue; }
      if (!ctx.away('crew:' + m.id) && !npcs.some(n => n.spot?.key === 'crew:' + m.id && n.obj.position.distanceTo(player.position) < 60)) sell(m, k);
    }
  }

  // ---------- Puff ----------
  // Frauen vor dem Haus: alle erwachsen, in normalen Klamotten
  const LADIES = [['Chantal', 27, 'f1'], ['Mandy', 34, 'f2'], ['Jacqueline', 41, 'f3'], ['Peggy', 29, 'f2'], ['Doreen', 38, 'f1']];
  function lady(key, age, x, z, name, voice, i) {
    if (npcs.some(n => n.spot?.key === key) || ctx.away(key)) return;
    const look = femaleLook({ ...randomLook(), build: i % 2 ? 'normal' : 'slim' });
    const w = spawnNPC(x, z, 'worker', { key, age, x, z }, { ...look, tank: false, shorts: false }, { female: true, voice });
    w.name = name; w.idle = i % 2 ? 'Idle_Talking_Loop' : 'Idle_FoldArms_Loop'; w.hp = 200;
  }
  function ladies() {
    let door = null;
    for (const c of world.near(player.position.x, player.position.z)) for (const t of c.things) if (t.type === 'door' && t.room.type === 'puff' && t.room.name === 'Rote Laterne') door = t;
    if (door) LADIES.slice(0, 3).forEach(([name, age, voice], i) => lady(`lady:${door.id}:${i}`, age, door.x + [-5, 5, -2.6][i], door.z + [1.5, 1.5, 3][i], name, voice, i));
  }
  function workerMenu(n) {
    who = n; say(n.obj, pick(L.lady));
    ctx.openMenu(`💋 ${n.name} (${n.spot.age})`, money() + big('puff:visit', 'Mitgehen (40 €)', S().money < 40));
  }
  function puffMenu() {
    ctx.openMenu('💋 Puff „Rote Laterne“', money() + '<p>Die Damen stehen vor der Tür.</p>' + big('puff:visit', '💋 Besuchen (40 €)', S().money < 40));
  }
  function puff(what) {
    const s = S();
    if (what === 'visit' && s.money >= 40) {
      const girl = who?.role === 'worker' ? who.name : null; who = null;
      s.money -= 40; ctx.add('fun', 40); ctx.fade(`${girl ? `Eine nette halbe Stunde mit ${girl}.` : 'Eine nette halbe Stunde.'} Dein Portemonnaie ist jetzt auch entspannt.`);

    }
  }
  // ---------- kleine Gaunereien ----------
  const paid = new Map();
  const protect = key => (paid.get(key) || 0) < performance.now();
  function racket(key) {
    if (!protect(key)) return toast('Hier hast du eben erst kassiert.');
    paid.set(key, performance.now() + 240000);
    if (Math.random() < 0.25) { ctx.misdeed(3); toast('🗣️ Der Kioskmann erzählt es im ganzen Ort.'); return ctx.closeMenu(); }
    const sum = 15 + S().crew.length * 8 + (rnd(0, 10) | 0); S().money += sum; play('coin'); ctx.story.xp(8); toast(`🤜 Schutzgeld kassiert: +${sum} €`);
  }
  function button(cmd) {
    const [what, arg, more] = cmd.split(':'), s = S(), m = s.crew[+arg];
    if (what === 'crew') return crewMenu();
    if (what === 'missions') return ctx.missions();
    if (what === 'racket') return racket(arg.replace(/_/g, ':'));
    if (what === 'puff') return puff(arg);
    if (what === 'hire' && who && s.money >= 20 && s.crew.length < MAX_CREW) {
      const n = who; s.money -= 20; s.crew.push({ id: Date.now(), name: n.name, look: n.look, female: n.female, voice: n.obj.userData.voice, ware: {}, cash: 0 });
      untag(n); say(n.obj, L.hired[0]); removeNPC(n); play('coin'); toast(`👥 ${n.name} gehört jetzt zu den ${s.crewName}.`); ctx.story.xp(15); return crewMenu();
    }
    if (what === 'give') {
      const sellers = s.crew.filter(m => job(m) === 'sell'), list = sellers.length ? sellers : s.crew;
      let i = 0;
      if (list.length) for (const k of Object.keys(PRICE)) while (s.inv[k] > 0) { const m = list[i++ % list.length]; m.ware[k] = (m.ware[k] || 0) + 1; s.inv[k]--; }
      play('plastic');
    }
    if (what === 'ware' && m && s.inv[more] > 0) { const n = Math.min(5, s.inv[more]); m.ware[more] = (m.ware[more] || 0) + n; s.inv[more] -= n; play('plastic'); }
    if (what === 'back' && m) { for (const [k, n] of Object.entries(m.ware)) s.inv[k] = (s.inv[k] || 0) + n; m.ware = {}; play('plastic'); }
    if (what === 'job' && m) { m.job = more; tick = 0; }
    if (what === 'cash' && m?.cash) { s.money += m.cash; toast(`💶 +${m.cash} € von ${m.name}`); m.cash = 0; play('coin'); }
    if (what === 'collect') { const cash = s.crew.reduce((a, m) => a + m.cash, 0); s.money += cash; for (const m of s.crew) m.cash = 0; play('coin'); }
    if (what === 'fire' && m) { for (const [k, n] of Object.entries(m.ware)) s.inv[k] = (s.inv[k] || 0) + n; s.money += m.cash; s.crew.splice(+arg, 1); hangouts(); }
    if (what === 'beat' && m) m.beat = +more;
    if (what === 'name') s.crewName = CREW_NAMES[+arg];
    if (what === 'color') { s.crewColor = CREW_COLORS[+arg]; dropCrew(); }
    crewMenu();
  }

  let tick = 0, saleT = 0;
  function update(dt) {
    if ((saleT += dt) > 20) { saleT = 0; sales(); }

    if ((tick -= dt) > 0) return; tick = 1;
    hangouts(); ladies();
    // ein paar Nachbarn suchen Arbeit
    const free = npcs.filter(n => n.role === 'bewohner' && !n.snob && !n.mugger && !n.homeless && !n.offer && !n.client && !n.tag && !n.ko && dist(n) < 45);
    const count = k => npcs.filter(n => n[k]).length;
    if (unlocked() && S().crew.length < MAX_CREW && count('seek') < 2) { const n = pick(free); if (n) { n.seek = true; n.tag = badge('💼'); n.obj.add(n.tag); } }

  }
  return { update, deal, button, workerMenu, actionFor, hireMenu, puffMenu, crewMenu, protect };
}
