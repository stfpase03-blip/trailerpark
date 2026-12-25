// Geschäfte und Privatleben: eigene Gang, Freundin, Puff, Schutzgeld, Hütchenspiel
import * as THREE from 'three';
import { DRUGS } from './drugs.js';
import { PLOT } from './world.js';
import { L } from './lines.js';
import { play } from './audio.js';
import { femaleLook, randomLook } from './chars.js';
import { pick, rnd } from './util.js';

const PRICE = { ...Object.fromEntries(Object.entries(DRUGS).map(([k, d]) => [k, d.p])), schnaps: 9 };
export const CREW_NAMES = ['Dosenbande', 'Trailer-Kings', 'Die Unrasierten', 'Feinripp-Mafia'];
export const CREW_COLORS = ['#2f6fd0', '#d8438a', '#e8e4da', '#e8762a'];
const uniform = color => ({ tank: false, stain: false, stripes: true, shorts: false, shades: true, beard: false, shirt: color, pants: '#1d1f26', shoe: '#f2f2f2', style: 'cap', capColor: color, uniform: true });
const MAX_CREW = 4, MAX_WORKERS = 5;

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

  const untag = n => { if (n.tag) { n.obj.remove(n.tag); n.tag = null; } n.seek = n.single = false; };
  // welche Aktion bietet diese Figur an?
  const actionFor = n => n.role === 'gf' ? 'gf' : n.seek && S().crew.length < MAX_CREW ? 'hire' : n.single && !S().love?.together ? 'flirt' : null;

  // ---------- eigene Gang ----------
  const stock = m => Object.values(m.ware).reduce((a, b) => a + b, 0);
  function crewMenu() {
    const s = S(), crew = s.crew, wares = Object.keys(PRICE).reduce((a, k) => a + (s.inv[k] || 0), 0), cash = crew.reduce((a, m) => a + m.cash, 0);
    let html = money();
    if (!crew.length) html += `<p>Du hast noch keine Leute. ${unlocked() ? 'Sprich Nachbarn mit 💼 über dem Kopf an.' : 'Brenn oder ernte erst mal selbst was, dann melden sich welche.'}</p>`;
    else {
      html += `<p><b>${s.crewName}</b></p>` + crew.map((m, i) => row('🧢', m.name, `${stock(m)} Ware dabei · ${m.cash} € kassiert · behält 30 %`, 'fire:' + i, 'Rauswerfen')).join('');
      html += big('give', `📦 Deine Ware verteilen (${wares})`, !wares) + big('collect', `💶 Abkassieren (${cash} €)`, !cash);
      html += '<p><b>Name</b></p><p>' + CREW_NAMES.map((n, i) => `<button data-biz="name:${i}">${s.crewName === n ? '✔ ' : ''}${n}</button>`).join(' ') + '</p><p><b>Farbe</b></p><p>' + CREW_COLORS.map((c, i) => `<button data-biz="color:${i}" style="background:${c};width:52px;height:36px;border:${s.crewColor === c ? '4px solid #fff' : 'none'}"></button>`).join(' ') + '</p>';
    }
    if (s.love) html += `<p>${s.love.together ? '❤️' : '💘'} <b>${s.love.name}</b> · Zuneigung ${Math.round(s.love.pts)} %</p>`;
    ctx.openMenu('👥 Deine Leute', html);
  }
  function hireMenu(n) {
    who = n; say(n.obj, pick(L.hireask));
    ctx.openMenu(`💼 ${n.name} sucht Arbeit`, money() + '<p>Verkauft deine Ware, während du unterwegs bist. Du bekommst 70 % vom Erlös.</p>' + big('hire', 'Einstellen (20 € Handgeld)', S().money < 20));
  }
  // Leute hängen in deiner Kluft am Grundstück rum
  function hangouts() {
    const p = player.position, x = S().lot ? PLOT.x + PLOT.n * PLOT.cell / 2 : 24, z = S().lot ? PLOT.z + PLOT.n * PLOT.cell - 1.5 : 38;
    const near = Math.hypot(p.x - x, p.z - z) < 70;
    S().crew.forEach((m, i) => {
      const key = 'crew:' + m.id;
      if (!near || npcs.some(n => n.spot?.key === key)) return;
      const spot = { key, x: x - 6 + i * 3.5, z };
      const n = spawnNPC(spot.x, spot.z, 'crew', spot, { ...m.look, ...uniform(S().crewColor) }, { female: m.female, voice: m.voice });
      n.name = m.name; n.idle = i % 2 ? 'Idle_FoldArms_Loop' : 'Idle_Talking_Loop'; n.hp = 90;
    });
    for (const n of [...npcs]) if (n.role === 'crew' && !S().crew.some(m => 'crew:' + m.id === n.spot.key)) removeNPC(n);
  }
  const dropCrew = () => { for (const n of [...npcs]) if (n.role === 'crew') removeNPC(n); };
  function sales() {
    for (const m of S().crew) {
      const k = Object.keys(m.ware).find(k => m.ware[k] > 0);
      if (!k || Math.random() > 0.5) continue;
      if (Math.random() < 0.04) { m.ware = {}; toast(`🚓 ${m.name} wurde gefilzt. Die Ware ist weg.`); continue; }
      m.ware[k]--; m.cash += Math.round(PRICE[k] * rnd(1.1, 1.5) * 0.7); ctx.story.xp(2);
      if (!stock(m)) toast(`📦 ${m.name} ist ausverkauft. ${m.cash} € warten auf dich.`);
    }
  }

  // ---------- Freundin ----------
  function flirtMenu(n) {
    who = n;
    const s = S();
    if (!s.love || s.love.name !== n.name) s.love = { name: n.name, pts: 15, together: false, look: n.look, voice: n.obj.userData.voice };
    say(n.obj, pick(L.flirt));
    const love = s.love;
    ctx.openMenu(`💘 ${n.name}`, money() + `<p>Zuneigung: <b>${Math.round(love.pts)} %</b> (ab 60 % wird was draus)</p>` +
      row('😏', 'Spruch bringen', 'Kann auch nach hinten losgehen', 'flirt:talk', 'Los') +
      row('🍺', 'Bier ausgeben', `Du hast ${s.inv.bier || 0}`, 'flirt:beer', 'Geben', !s.inv.bier) +
      row('🌭', 'Grillwurst spendieren', `Du hast ${s.inv.wurst || 0}`, 'flirt:food', 'Geben', !s.inv.wurst) +
      big('flirt:ask', '❤️ Willst du mit mir gehen?', love.pts < 60));
  }
  function flirt(what) {
    const s = S(), love = s.love, n = who;
    if (!love || !n) return;
    if (what === 'ask') {
      love.together = true; untag(n); say(n.obj, L.yes[0]); toast(`❤️ ${love.name} ist jetzt mit dir zusammen und zieht zu dir.`); ctx.story.xp(40); removeNPC(n); return ctx.closeMenu();
    }
    if (what === 'talk') { if (Math.random() < 0.65) { love.pts += 9; say(n.obj, pick(L.like)); } else { love.pts -= 7; say(n.obj, pick(L.dislike)); } }
    if (what === 'beer' && s.inv.bier) { s.inv.bier--; love.pts += 18; say(n.obj, pick(L.like)); play('clink'); }
    if (what === 'food' && s.inv.wurst) { s.inv.wurst--; love.pts += 15; say(n.obj, pick(L.like)); }
    love.pts = Math.max(0, Math.min(100, love.pts));
    flirtMenu(n);
  }
  function gfMenu(n) {
    who = n; say(n.obj, pick(L.gfhi));
    ctx.openMenu(`❤️ ${n.name}`, money() + `<p>Zuneigung: <b>${Math.round(S().love.pts)} %</b></p>` +
      row('🛋️', 'Zusammen abhängen', 'Gute Laune', 'gf:chill', 'Ja') +
      row('🍔', 'Ausführen', 'Imbiss und Spielautomat', 'gf:date', '15 €', S().money < 15) +
      row('💔', 'Schluss machen', 'Ganz sicher?', 'gf:end', 'Ciao'));
  }
  function gf(what) {
    const s = S(), love = s.love, n = who;
    if (!love || !n) return;
    if (what === 'chill') { if (performance.now() < (love.busy || 0)) return toast('Ihr habt gerade erst abgehangen.'); love.busy = performance.now() + 60000; love.pts += 8; ctx.add('fun', 20); say(n.obj, pick(L.like)); ctx.closeMenu(); }
    if (what === 'date' && s.money >= 15) { s.money -= 15; love.pts += 20; ctx.add('fun', 35); ctx.add('food', 30); ctx.fade(`Du führst ${love.name} aus. Currywurst, Spielautomat, große Gefühle.`); }
    if (what === 'end') { say(n.obj, L.breakup[0]); breakup(); ctx.closeMenu(); }
    if (s.love) s.love.pts = Math.min(100, s.love.pts);
  }
  function breakup() { toast(`💔 ${S().love.name} ist weg.`); S().love = null; for (const n of [...npcs]) if (n.role === 'gf') removeNPC(n); }
  function girlfriend() {
    const love = S().love, p = player.position, x = S().lot ? PLOT.x + PLOT.n * PLOT.cell / 2 + 6 : 27, z = S().lot ? PLOT.z + PLOT.n * PLOT.cell - 3 : 27;
    if (!love?.together || Math.hypot(p.x - x, p.z - z) > 70 || npcs.some(n => n.role === 'gf')) return;
    const n = spawnNPC(x, z, 'gf', { key: 'gf', x, z }, love.look, { female: true, voice: love.voice }); n.name = love.name; n.idle = 'Idle_Loop'; n.hp = 200;
  }

  // ---------- Puff ----------
  // Frauen vor dem Haus: alle erwachsen, in normalen Klamotten
  const LADIES = [['Chantal', 27, 'f1'], ['Mandy', 34, 'f2'], ['Jacqueline', 41, 'f3'], ['Peggy', 29, 'f2'], ['Doreen', 38, 'f1']];
  function ladies() {
    let door = null;
    for (const c of world.near(player.position.x, player.position.z)) for (const t of c.things) if (t.type === 'puff') door = t;
    if (!door) return;
    const count = Math.max(3, S().puff?.staff || 0);
    LADIES.slice(0, count).forEach(([name, age, voice], i) => {
      const key = `lady:${door.id}:${i}`;
      if (npcs.some(n => n.spot?.key === key)) return;
      const spot = { key, age, x: door.x + [-5, 5, -2.6, 2.6, 7.4][i], z: door.z + [1.5, 1.5, 3, 3, 0.5][i] };
      const look = femaleLook({ ...randomLook(), build: i % 2 ? 'normal' : 'slim' });
      const w = spawnNPC(spot.x, spot.z, 'worker', spot, { ...look, tank: false, shorts: false }, { female: true, voice });
      w.name = name; w.idle = i % 2 ? 'Idle_Talking_Loop' : 'Idle_FoldArms_Loop'; w.hp = 200;
    });
  }
  function workerMenu(n) {
    who = n; say(n.obj, pick(L.lady));
    ctx.openMenu(`💋 ${n.name} (${n.spot.age})`, money() + big('puff:visit', 'Als Freier mitgehen (40 €)', S().money < 40));
  }
  function puffMenu() {
    const s = S(), puff = s.puff;
    let html = money() + '<p>Die Damen stehen vor der Tür. Sprich eine an.</p>' + big('puff:visit', '💋 Besuchen (40 €)', s.money < 40);
    if (!puff) html += '<p>Der Besitzer will aussteigen. Übernimmst du den Laden, arbeiten die Leute hier freiwillig weiter und du bekommst deinen Anteil.</p>' + big('puff:buy', '🗝️ Laden übernehmen (400 €)', s.money < 400);
    else html += `<p><b>Dein Laden</b> · ${puff.staff} von ${MAX_WORKERS} Mitarbeiterinnen · Kasse: <b>${puff.cash} €</b></p>` +
      big('puff:collect', `💶 Kasse leeren (${puff.cash} €)`, !puff.cash) +
      big('puff:hire', '📋 Bewerberin einstellen (60 €)', s.money < 60 || puff.staff >= MAX_WORKERS) + '<p>Volle Kassen locken die Sitte an.</p>';
    ctx.openMenu(puff ? '💋 Dein Puff' : '💋 Puff „Rote Laterne“', html);
  }
  function puff(what) {
    const s = S();
    if (what === 'visit' && s.money >= 40) {
      const lady = who?.role === 'worker' ? who.name : null; who = null;
      s.money -= 40; ctx.add('fun', 40); ctx.fade(`${lady ? `Eine nette halbe Stunde mit ${lady}.` : 'Eine nette halbe Stunde.'} Dein Portemonnaie ist jetzt auch entspannt.`);
      if (s.love?.together && Math.random() < 0.35) { s.love.pts -= 45; toast(`😠 ${s.love.name} hat davon Wind bekommen.`); if (s.love.pts <= 0) breakup(); }
      return;
    }
    if (what === 'buy' && !s.puff && s.money >= 400) { s.money -= 400; s.puff = { staff: 2, cash: 0 }; play('coin'); toast('🗝️ Der Laden gehört dir.'); ctx.story.xp(60); }
    if (what === 'hire' && s.puff && s.money >= 60 && s.puff.staff < MAX_WORKERS) { s.money -= 60; s.puff.staff++; play('paper'); toast('📋 Neue Kollegin eingestellt. Volljährig, freiwillig, mit Pausenraum.'); }
    if (what === 'collect' && s.puff?.cash) { s.money += s.puff.cash; toast(`💶 +${s.puff.cash} €`); s.puff.cash = 0; play('coin'); ctx.story.xp(10); }
    puffMenu();
  }
  function income() {
    const puff = S().puff; if (!puff) return;
    puff.cash = Math.min(400, puff.cash + puff.staff * 5);
    if (puff.cash > 150 && Math.random() < 0.05) { const lost = Math.ceil(puff.cash / 2); puff.cash -= lost; toast(`🚨 Razzia im Puff! ${lost} € beschlagnahmt.`); }
  }

  // ---------- kleine Gaunereien ----------
  const paid = new Map();
  const protect = key => (paid.get(key) || 0) < performance.now();
  function racket(key) {
    if (!protect(key)) return toast('Hier hast du eben erst kassiert.');
    paid.set(key, performance.now() + 240000);
    if (Math.random() < 0.25) { ctx.addWanted(4.5); toast('📱 Der Kioskmann ruft die Bullen!'); return ctx.closeMenu(); }
    const sum = 15 + S().crew.length * 8 + (rnd(0, 10) | 0); S().money += sum; play('coin'); ctx.story.xp(8); toast(`🤜 Schutzgeld kassiert: +${sum} €`);
  }
  let shellWait = 0;
  function shellGame() {
    ctx.closeMenu();
    if (performance.now() < shellWait) return toast('Die Leute sind noch misstrauisch.');
    const marks = npcs.filter(n => n.role === 'bewohner' && !n.ko && n.state !== 'fight' && dist(n) < 9);
    if (!marks.length) return toast('🎲 Hier ist keiner zum Abzocken.');
    shellWait = performance.now() + 25000;
    const n = pick(marks); n.yaw = Math.atan2(player.position.x - n.obj.position.x, player.position.z - n.obj.position.z); n.state = 'idle'; n.t = 4; P.action = 'PickUp_Table'; P.use = 1.2; play('wood');
    if (Math.random() < 0.25) { n.state = 'fight'; n.target = P; n.brave = true; say(n.obj, L.cheat[0]); return toast('Aufgeflogen!'); }
    const sum = 4 + (rnd(0, 14) | 0); S().money += sum; say(n.obj, L.lost[0]); ctx.story.xp(4); toast(`🎲 Hütchenspiel: +${sum} €`);
  }

  function button(cmd) {
    const [what, arg] = cmd.split(':'), s = S();
    if (what === 'crew') return crewMenu();
    if (what === 'shell') return shellGame();
    if (what === 'racket') return racket(arg.replace(/_/g, ':'));
    if (what === 'flirt') return flirt(arg);
    if (what === 'gf') return gf(arg);
    if (what === 'puff') return puff(arg);
    if (what === 'hire' && who && s.money >= 20 && s.crew.length < MAX_CREW) {
      const n = who; s.money -= 20; s.crew.push({ id: Date.now(), name: n.name, look: n.look, female: n.female, voice: n.obj.userData.voice, ware: {}, cash: 0 });
      untag(n); say(n.obj, L.hired[0]); removeNPC(n); play('coin'); toast(`👥 ${n.name} gehört jetzt zu den ${s.crewName}.`); ctx.story.xp(15); return crewMenu();
    }
    if (what === 'give') {
      let i = 0;
      for (const k of Object.keys(PRICE)) while (s.inv[k] > 0) { const m = s.crew[i++ % s.crew.length]; m.ware[k] = (m.ware[k] || 0) + 1; s.inv[k]--; }
      play('plastic');
    }
    if (what === 'collect') { const cash = s.crew.reduce((a, m) => a + m.cash, 0); s.money += cash; for (const m of s.crew) m.cash = 0; play('coin'); }
    if (what === 'fire') { s.crew.splice(+arg, 1); }
    if (what === 'name') s.crewName = CREW_NAMES[+arg];
    if (what === 'color') { s.crewColor = CREW_COLORS[+arg]; dropCrew(); }
    crewMenu();
  }

  let tick = 0, saleT = 0, incomeT = 0;
  function update(dt) {
    if ((saleT += dt) > 20) { saleT = 0; sales(); }
    if ((incomeT += dt) > 30) { incomeT = 0; income(); }
    if (S().love?.together && (S().love.pts -= dt / 40) <= 0) breakup();
    if ((tick -= dt) > 0) return; tick = 1;
    hangouts(); girlfriend(); ladies();
    // ein paar Nachbarn suchen Arbeit oder jemanden fürs Herz
    const free = npcs.filter(n => n.role === 'bewohner' && !n.snob && !n.mugger && !n.homeless && !n.offer && !n.client && !n.tag && !n.ko && dist(n) < 45);
    const count = k => npcs.filter(n => n[k]).length;
    if (unlocked() && S().crew.length < MAX_CREW && count('seek') < 2) { const n = pick(free.filter(n => !n.single)); if (n) { n.seek = true; n.tag = badge('💼'); n.obj.add(n.tag); } }
    if (!S().love?.together && count('single') < 2) { const n = pick(free.filter(n => n.female && !n.tag)); if (n) { n.single = true; n.tag = badge('💘'); n.obj.add(n.tag); } }
  }
  return { update, button, workerMenu, actionFor, hireMenu, flirtMenu, gfMenu, puffMenu, crewMenu, protect };
}
