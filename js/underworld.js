import { height } from './terrain.js';
import { edgesAround } from './layout.js';
// Viertelbewohner, Gangs, Abzocker, Streife, Hehler, Klamottenladen
import { CHUNK } from './world.js';
import { zoneOf, GANGS, UNIFORM } from './zones.js';
import { DRUGS } from './drugs.js';
import { randomLook } from './chars.js';
import { makeMoped, rollMoped, ride } from './moped.js';
import { RES } from './build.js';
import { L } from './lines.js';
import { play } from './audio.js';
import { pick, rnd, clamp } from './util.js';

export const GOODS = { kupfer: { n: 'Kupferkabel', i: '🧵', p: 8 }, radio: { n: 'Autoradio', i: '📻', p: 14 }, handy: { n: 'Handy', i: '📱', p: 25 }, tv: { n: 'Fernseher', i: '📺', p: 34 }, schmuck: { n: 'Goldkette', i: '📿', p: 45 } };
export const GEAR = { brech: { n: 'Brechstange', i: '🪛', p: 45, d: 'Autos knacken ohne Alarm.' }, ring: { n: 'Schlagring', i: '🥊', p: 40, d: 'Deine Schläge sitzen härter.' } };
export const OUTFITS = [
  { n: 'Feinripp-Klassiker', p: 0, look: { shirt: '#f2f0e6', pants: '#3d5a80', shoe: '#2e8b6d', style: 'mullet', tank: true, shorts: true, stain: true, stripes: false, shades: false } },
  { n: 'Ballonseide', p: 35, look: { shirt: '#7a3fb0', pants: '#1f9a8a', shoe: '#f2f2f2', style: 'cap', tank: false, shorts: false, stain: false, stripes: true, shades: false } },
  { n: 'Jogginganzug Deluxe', p: 50, look: { shirt: '#22242a', pants: '#22242a', shoe: '#c4262f', style: 'short', tank: false, shorts: false, stain: false, stripes: true, shades: true } },
  { n: 'Sonntagshemd', p: 70, look: { shirt: '#cfe0ea', pants: '#8a7a5a', shoe: '#5a3a2a', style: 'short', tank: false, shorts: false, stain: false, stripes: false, shades: false } },
  { n: 'Platzkönig', p: 150, look: { shirt: '#e0b21c', pants: '#f4f1ea', shoe: '#e0b21c', style: 'hat', tank: false, shorts: false, stain: false, stripes: false, shades: true } },
];

export function makeUnderworld(ctx) {
  const { npcs, player, scene, world, say, toast, spawnNPC, removeNPC, P, sfx } = ctx;
  const S = () => ctx.state();
  const zoneAt = p => zoneOf(Math.floor(p.x / CHUNK), Math.floor(p.z / CHUNK));
  const dist = n => n.obj.position.distanceTo(player.position);
  const attack = (n, target = P) => { n.state = 'fight'; n.target = target; n.consume = null; };

  // ---------- wer läuft in welchem Viertel rum ----------
  function ambient(pos) {
    const z = zoneAt(pos), r = Math.random();
    if (GANGS[z] && r < 0.55) {
      const g = GANGS[z], n = spawnNPC(pos.x, pos.z, 'gang', null, { ...UNIFORM[z], uniform: true });
      n.gang = z; n.brave = true; n.hp = rnd(55, 85); n.name = `${n.name} (${g.i})`; return n;
    }
    if (z === 'suburb') {
      const n = spawnNPC(pos.x, pos.z, 'bewohner', null, { stain: false, tank: false, shorts: false, shades: false, beard: false, shirt: pick(['#cfe0ea', '#f2ead8', '#2f5f9a', '#8aa86a', '#d88a9a']), pants: pick(['#3a4250', '#8a7a5a', '#4a3a2a']) });
      n.snob = true; n.brave = false; return n;
    }
    if (z === 'slum') {
      const n = spawnNPC(pos.x, pos.z, 'bewohner', null, { stain: true, beard: !0, shirt: pick(['#6a6a52', '#5a4a3a', '#4a4a52', '#7a6a4a']), pants: pick(['#3a342a', '#2f2f36']), style: pick(['hat', 'bald', 'mullet']) });
      if (r < 0.3) { n.mugger = true; n.brave = true; n.hp = rnd(45, 70); n.idle = 'Idle_FoldArms_Loop'; }
      else { n.homeless = true; n.idle = pick(['Zombie_Walk_Fwd_Loop', 'Idle_Loop', 'Sitting_Idle_Loop', 'Idle_Talking_Loop']); if (n.idle[0] === 'Z') n.idle = 'Idle_Loop'; }
      return n;
    }
    const n = spawnNPC(pos.x, pos.z);
    if (r > 0.97) { n.mugger = true; n.brave = true; }
    return n;
  }

  // Abzocker trifft: Taschen leeren und abhauen
  function rob(n) {
    if (n.gang) { // Gang nimmt die Ware mit
      const taken = stash(); if (taken.length) { for (const k of taken) S().inv[k] = 0; toast('🫳 Die haben dir die ganze Ware abgenommen.'); }
      for (const m of npcs) if (m.gang === n.gang) m.mug = false;
    }
    const money = Math.ceil(S().money * 0.4), goods = Object.keys(S().goods).find(k => S().goods[k] > 0);
    n.loot = { money, goods }; S().money -= money; if (goods) S().goods[goods]--;
    n.mug = false; n.state = 'flee'; n.t = 14; say(n.obj, pick(L.muggerwin)); play('laugh', { at: n.obj.position, delay: 1.6 });
    toast(money || goods ? `🫳 Abgezogen: ${money} €${goods ? ' und ' + GOODS[goods].n : ''}. Schnapp dir den Typen!` : '🫳 Bei dir ist nichts zu holen.');
  }
  function knocked(n) {
    if (n.loot) { S().money += n.loot.money; if (n.loot.goods) S().goods[n.loot.goods]++; toast(`✊ Zurückgeholt: ${n.loot.money} €`); n.loot = null; return true; }
    if (n.snob && Math.random() < 0.5) { S().goods.handy = (S().goods.handy || 0) + 1; toast('📱 Handy abgezogen. Zum Hehler damit.'); return true; }
    if (n.gang && Math.random() < 0.4) { const d = pick(GANGS[n.gang].drugs); S().inv[d] = (S().inv[d] || 0) + 1; toast(`${DRUGS[d].i} ${DRUGS[d].n} aus der Tasche gezogen`); return true; }
    return false;
  }
  function hitBy(n) { // Spieler hat n geschlagen
    if (n.snob && !n.snitched) { n.snitched = true; ctx.addWanted(3.5); say(n.obj, L.snobhit[0]); }
    const own = S().gang?.id;
    if (n.gang) {
      if (n.gang === own) { toast('Deine eigenen Leute? Raus aus der Gang!'); S().gang = null; ctx.dress(); }
      for (const m of npcs) if (m.gang === n.gang && m !== n && !m.ko && m.obj.position.distanceTo(n.obj.position) < 18) attack(m);
    } else if (own) for (const m of npcs) if (m.gang === own && !m.ko && dist(m) < 15) attack(m, n);
  }

  // ---------- Verkaufen, Erwischtwerden ----------
  const WARES = { ...DRUGS, schnaps: { n: 'Selbstgebrannter', i: '🍶', p: 9 } };
  const stash = () => Object.keys(WARES).filter(k => S().inv[k] > 0);
  const cop = () => npcs.find(n => n.role === 'bulle' && !n.ko && dist(n) < 13);
  function caughtByCop(what) {
    const c = cop(); if (!c) return false;
    ctx.addWanted(6); attack(c); say(c.obj, pick(L.cop)); toast(`🚓 Erwischt beim ${what}!`); return true;
  }
  function consumed() { // Stoff selbst genommen
    caughtByCop('Konsumieren');
    const g = S().gang; if (!g?.debt) return;
    const boss = npcs.find(n => (n.gang === g.id || n.role === 'boss' && n.spot.gang === g.id) && !n.ko && dist(n) < 12);
    if (boss) { attack(boss); say(boss.obj, pick(L.caught)); g.debt += 5; toast('Erwischt! +5 € Schulden und Prügel.'); }
  }
  const canSell = n => n.role === 'bewohner' && !n.snob && !n.mugger && !n.sold && stash().length > 0;
  // Dealen in fremdem Revier: die Gang hat überall Augen
  function turfCheck() {
    const z = zoneAt(player.position);
    if (!GANGS[z] || S().gang?.id === z) return;
    let seen = npcs.filter(n => n.gang === z && n.role !== 'biker' && !n.ko && dist(n) < 20);
    if (!seen.length && Math.random() < 0.5) { const p = player.position, n = spawnNPC(p.x + rnd(-7, 7), p.z + 8, 'gang', null, { ...UNIFORM[z], uniform: true }); n.gang = z; n.brave = true; n.hp = 70; seen = [n]; }
    if (!seen.length) return;
    for (const n of seen) { attack(n); n.mug = true; }
    say(seen[0].obj, pick(L.gangwarn)); toast(`${GANGS[z].i} Die ${GANGS[z].n} haben dich beim Dealen erwischt!`);
  }
  function sell(n) {
    const d = pick(stash()); n.sold = true; n.yaw = Math.atan2(player.position.x - n.obj.position.x, player.position.z - n.obj.position.z); n.state = 'idle'; n.t = 4;
    if (Math.random() < 0.68) {
      const price = Math.round(WARES[d].p * rnd(1.05, 1.5));
      S().inv[d]--; S().money += price; ctx.story.xp(8); say(n.obj, pick(L.buy)); play('coin'); P.action = 'Interact'; P.use = 0.8;
      toast(`${WARES[d].i} verkauft: +${price} €`); caughtByCop('Dealen'); turfCheck();
    } else { say(n.obj, pick(L.nobuy)); if (Math.random() < 0.2) { ctx.addWanted(4.5); toast('📱 Der ruft die Bullen.'); } }
  }

  // ---------- Boss ----------
  function bossMenu(id) {
    const g = GANGS[id], me = S().gang, mine = me?.id === id;
    let html = '';
    if (!me) html = `<p>„Willst du bei uns mitmachen?“</p><p>Du bekommst Ware auf Kommission und verkaufst sie. Deine Leute helfen dir, aber die <b>${GANGS[g.rival].n}</b> greifen dich an.</p><button class="big" data-gang="join:${id}">Beitreten</button>`;
    else if (!mine) html = `<p>„Du gehörst zu den ${GANGS[me.id].n}. Verzieh dich.“</p>`;
    else {
      html = `<p>Dein Geld: <b>${S().money} €</b> · Schulden: <b>${me.debt} €</b></p>`;
      if (me.debt) html += `<p>Verkauf die Ware (Leute ansprechen) und zahl beim Boss ab.</p><button class="big" data-gang="pay" ${S().money ? '' : 'disabled'}>${Math.min(S().money, me.debt)} € abzahlen</button>`;
      else html += g.drugs.map(d => `<div class="row"><span class="ico">${DRUGS[d].i}</span><span class="grow"><b>6 × ${DRUGS[d].n}</b><small>Auf Kommission. Du schuldest ${Math.round(DRUGS[d].p * 4.2)} €</small></span><button data-gang="ware:${d}">Nehmen</button></div>`).join('');
      html += `<p><button data-gang="leave" ${me.debt ? 'disabled' : ''}>Aussteigen</button></p>`;
    }
    ctx.openMenu(`${g.i} ${g.n}`, html);
  }
  function gangButton(cmd) {
    const [what, arg] = cmd.split(':'), me = S().gang;
    if (what === 'join') { S().gang = { id: arg, debt: 0 }; ctx.dress(); toast(`${GANGS[arg].i} Willkommen bei den ${GANGS[arg].n}.`); ctx.story.xp(20); ctx.closeMenu(); return; }
    if (what === 'leave') { S().gang = null; ctx.dress(); ctx.closeMenu(); return; }
    if (what === 'pay') { const v = Math.min(S().money, me.debt); S().money -= v; me.debt -= v; play('coin'); if (!me.debt) ctx.story.xp(30); }
    if (what === 'ware') { S().inv[arg] = (S().inv[arg] || 0) + 6; me.debt = Math.round(DRUGS[arg].p * 4.2); play('plastic'); }
    bossMenu(me.id);
  }

  // ---------- Hehler ----------
  const row = (ico, title, sub, attr, label, off) => `<div class="row"><span class="ico">${ico}</span><span class="grow"><b>${title}</b><small>${sub}</small></span><button data-fence="${attr}" ${off ? 'disabled' : ''}>${label}</button></div>`;
  function fenceMenu() {
    const car = ctx.nearCar();
    let html = `<p>Dein Geld: <b>${S().money} €</b></p>`;
    if (car) html += row('🚗', 'Die Karre verkaufen', 'Keine Papiere nötig', 'car', '90 €');
    for (const [k, g] of Object.entries(GOODS)) if (S().goods[k] > 0) html += row(g.i, `${g.n} × ${S().goods[k]}`, `${g.p} € pro Stück`, 'sell:' + k, `+${g.p} €`);
    for (const [k, r] of Object.entries(RES)) if (S().res[k] >= 10) html += row(r.i, `10 × ${r.n}`, `du hast ${S().res[k]}`, 'res:' + k, `+${r.p * 2} €`);
    html += '<p><b>Zu verkaufen</b></p>' + Object.entries(GEAR).map(([k, g]) => row(g.i, g.n, g.d, 'buy:' + k, S().gear[k] ? 'Hast du' : `${g.p} €`, S().gear[k] || S().money < g.p)).join('');
    html += '<p><b>Hinterzimmer</b></p>' + ctx.gunRows();
    ctx.openMenu('♻️ Schrott-Ede (Hehler)', html);
  }
  function fenceButton(cmd) {
    const [what, k] = cmd.split(':');
    if (what === 'car' && ctx.sellCar()) { S().money += 90; ctx.story.xp(25); }
    if (what === 'sell' && S().goods[k] > 0) { S().goods[k]--; S().money += GOODS[k].p; ctx.story.xp(4); }
    if (what === 'res' && S().res[k] >= 10) { S().res[k] -= 10; S().money += RES[k].p * 2; }
    if (what === 'buy' && S().money >= GEAR[k].p) { S().money -= GEAR[k].p; S().gear[k] = 1; }
    play('coin'); fenceMenu();
  }

  // ---------- Motorradfahrer ----------
  const bikes = [];
  function addBike() {
    const p = player.position, cx = Math.floor(p.x / CHUNK), cz = Math.floor(p.z / CHUNK), spots = [];
    for (const e of edgesAround(cx, cz, cx, cz)) if (e.road) e.pts.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 35 && d < 65) spots.push([e, i]); });
    if (!spots.length) return;
    const [edge, at] = pick(spots), dir = Math.hypot(edge.pts[0].x - p.x, edge.pts[0].z - p.z) > Math.hypot(edge.pts[at].x - p.x, edge.pts[at].z - p.z) ? 1 : -1;
    const { x, z } = edge.pts[at];
    if (zoneAt({ x, z }) !== 'geier' && zoneAt(p) !== 'geier') return;
    const n = spawnNPC(x, z, 'biker', null, { ...UNIFORM.geier, uniform: true });
    n.name = 'Kutte (🏍️)'; n.gang = 'geier'; n.hp = 60; n.way = { pts: edge.pts, i: at, dir };
    const m = makeMoped('#1c1c22'); scene.add(m); bikes.push({ n, m });
  }
  function updateBikes(dt) {
    for (const b of [...bikes]) {
      const { n, m } = b, p = n.obj.position;
      const gone = !npcs.includes(n);
      if (gone || n.ko || n.state === 'fight' || dist(n) > 80) { scene.remove(m); bikes.splice(bikes.indexOf(b), 1); n.ride = false; n.role = 'gang'; if (!gone && dist(n) > 80) removeNPC(n); continue; }
      const w = n.way, q = w.pts[w.i + w.dir];
      if (!q) { n.ride = false; scene.remove(m); bikes.splice(bikes.indexOf(b), 1); n.role = 'gang'; continue; }
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d < 1) w.i += w.dir; else { n.yaw = Math.atan2(dx, dz); p.x += dx / d * 10 * dt; p.z += dz / d * 10 * dt; }
      n.obj.rotation.y = n.yaw; m.position.set(p.x, height(p.x, p.z), p.z); m.rotation.y = n.yaw; rollMoped(m, 10, 0, dt);
      n.ride = true; ctx.animate(n.obj, n, dt); ride(n.obj, m);
    }
    return bikes.reduce((d, b) => Math.min(d, dist(b.n)), 99);
  }

  // ---------- pro Bild ----------
  let t = 0, patrol = 40, turf = null;
  function update(dt) {
    const bikeDist = updateBikes(dt);
    patrol -= dt;
    if (patrol <= 0) {
      patrol = rnd(50, 90);
      if (!npcs.some(n => n.role === 'bulle')) { const a = rnd(0, 6.28), p = player.position, c = spawnNPC(p.x + Math.cos(a) * 25, p.z + Math.sin(a) * 25, 'bulle'); c.patrol = true; }
    }
    if ((t -= dt) > 0) return bikeDist; t = 0.4;
    const me = S().gang, z = zoneAt(player.position);
    if (z !== turf) { turf = z; const g = GANGS[z]; if (g) toast(`${g.i} Revier: ${g.n}`); else if (z === 'suburb') toast('🏡 Wohngebiet „Sonnenhang“'); else if (z === 'slum') toast('🏚️ Zeltlager. Pass auf deine Taschen auf.'); }
    if (bikes.length < 2 && Math.random() < 0.08) addBike();
    // Boss und Hehler stehen an ihren Plätzen
    for (const c of world.near(player.position.x, player.position.z)) for (const th of c.things) if ((th.type === 'boss' || th.type === 'fence') && !npcs.some(n => n.spot?.key === th.id)) {
      const g = th.gang && GANGS[th.gang];
      const n = spawnNPC(th.x, th.z, th.type, { key: th.id, x: th.x, z: th.z, gang: th.gang, name: g ? `Boss (${g.i})` : 'Schrott-Ede' }, g ? { ...UNIFORM[th.gang], uniform: true, build: 'wide', beard: true, shades: true } : { shirt: '#6a7a3a', pants: '#4a3a2a', build: 'belly', style: 'cap', tank: false });
      n.name = n.spot.name; n.hp = 160; n.brave = true; n.idle = 'Idle_FoldArms_Loop';
    }
    for (const n of npcs) {
      if (n.ko || n.state === 'fight' || n.state === 'flee' || P.ko) continue;
      const d = dist(n);
      if (n.mugger && !n.loot && d < 9 && Math.random() < 0.25 && !(n.cooldown > 0)) { n.mug = true; n.cooldown = 1; attack(n); say(n.obj, pick(L.mugger)); }
      else if (n.gang && n.role !== 'biker') {
        const foe = npcs.find(o => o.gang === GANGS[n.gang].rival && !o.ko && o.role !== 'biker' && o.obj.position.distanceTo(n.obj.position) < 13);
        if (me && GANGS[me.id].rival === n.gang && d < 11) { attack(n); say(n.obj, pick(L.gangwarn)); }
        else if (foe) { attack(n, foe); attack(foe, n); say(n.obj, pick(L.gangwarn)); }
        else if (d < 7 && Math.random() < 0.05) say(n.obj, pick(L.gangchat));
      } else if (d < 8 && Math.random() < 0.035) {
        if (n.homeless) say(n.obj, pick(L.homeless)); else if (n.snob) say(n.obj, pick(L.snob));
      }
    }
    return bikeDist;
  }

  return { fenceMenu, ambient, rob, knocked, hitBy, consumed, canSell, sell, bossMenu, gangButton, fenceMenu, fenceButton, update };
}
