// Die Story: feste Bekannte, die irgendwo wohnen, Kumpels in den Gangs und alle Aufträge mit ihnen
import * as THREE from 'three';
import { CHUNK } from './world.js';
import { L } from './lines.js';
import { play } from './audio.js';
import { pick, rnd, Builder } from './util.js';
import { dealerAt } from './drugs.js';
import { UNIFORM } from './zones.js';
import { height } from './terrain.js';
import { PALS, STORY, CHAINS, endless } from './missions.js';

export const FRIENDS = {
  ralle: { n: 'Onkel Ralle', chunk: [1, -1], female: false, voice: 'm2', look: { shirt: '#b34a3a', pants: '#4a3a2a', build: 'belly', style: 'bald', beard: true, tank: true, stain: true, shorts: false, shades: false, stripes: false, hair: '#8a5a32' } },
  tina: { n: 'Schrauber-Tina', chunk: [-3, -3], female: true, voice: 'f2', look: { shirt: '#3a6a8a', pants: '#2b2f38', style: 'bun', beard: false, tank: false, stain: true, shorts: false, shades: false, stripes: false, hair: '#c4472f', female: true } },
  kalle: { n: 'Opa Kalle', chunk: [3, -3], female: false, voice: 'm3', look: { shirt: '#6a7a3a', pants: '#5a4a3a', style: 'hat', beard: true, hair: '#d8d4cc', tank: false, stain: false, shorts: false, shades: false, stripes: false } },
};
for (const [id, p] of Object.entries(PALS)) FRIENDS[id] = { ...p, look: { ...UNIFORM[p.gang], ...p.look, female: p.female } };
export const home = id => ({ x: FRIENDS[id].chunk[0] * CHUNK + 36, z: FRIENDS[id].chunk[1] * CHUNK + 30 });

export function makeSaga(ctx) {
  const { npcs, player, scene, say, toast, spawnNPC, removeNPC, P } = ctx;
  const S = () => ctx.state();
  const dist = p => Math.hypot(p.x - player.position.x, p.z - player.position.z);
  let mate = null, foes = [], crate = null;

  // ---------- welcher Auftrag? ----------
  // line '' ist die Geschichte, sonst der Kumpel, dessen Reihe gerade läuft
  const step = line => line ? (S().pals ||= {})[line] || 0 : S().saga.step;
  const mission = line => {
    const n = step(line);
    if (line) return CHAINS[line][n] || endless(line, n);
    return STORY[n] || endless(['ralle', 'tina', 'kalle'][n % 3], n);
  };
  const active = () => S().saga.active;
  const current = () => mission(active() ? S().saga.line || '' : '');
  const giverOf = c => FRIENDS[c.by].n;

  function dealerSite() {
    const cx = Math.floor(player.position.x / CHUNK), cz = Math.floor(player.position.z / CHUNK);
    let best = null, bd = 1e9;
    for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) { const d = dealerAt(cx + a, cz + b); if (d && dist(d) > 60 && dist(d) < bd) { bd = dist(d); best = d; } }
    return best ? { x: best.x + 2, z: best.z + 2 } : { x: player.position.x + 80, z: player.position.z };
  }

  function clear() {
    for (const n of [mate, ...foes]) if (n && npcs.includes(n)) removeNPC(n);
    mate = null; foes = []; dropCrate();
  }
  function dropCrate() { if (crate) { scene.remove(crate); crate.geometry.dispose(); crate = null; } }
  function end() { const s = S().saga; s.active = false; s.down = 0; s.site = null; s.line = ''; clear(); ctx.save(); }
  function finish() {
    const c = current(), s = S(), line = s.saga.line;
    s.money += c.money; ctx.story.xp(c.xp);
    if (c.gear) s.gear[c.gear] = 1;
    for (const [k, v] of Object.entries(c.loot || {})) s.inv[k] = (s.inv[k] || 0) + v;
    for (const [k, v] of Object.entries(c.supply || {})) s.supply[k] = (s.supply[k] || 0) + v;
    if (line) s.pals[line] = step(line) + 1; else s.saga.step++;
    end(); play('coin'); toast(`✅ ${c.title}: +${c.money} €`);
  }
  function fail(why) { toast(`❌ ${why}`); end(); }
  function cancel() { if (active()) fail(`${current().title} abgebrochen`); }

  // ---------- Gespräch ----------
  function offer(line, name) {
    const c = mission(line);
    ctx.openMenu(`⭐ ${name}: ${c.title}`, `<p>„${c.text}“</p><p>Lohn: <b>${c.money} €</b> und ${c.xp} Ruf</p><button class="big" data-saga="accept:${line || 'main'}">Mach ich</button>`);
  }
  function talk(n) {
    const id = n.spot.id, c = current(), a = active();
    n.yaw = Math.atan2(player.position.x - n.obj.position.x, player.position.z - n.obj.position.z);
    if (a && c.kind === 'paket' && c.to === id) { say(n.obj, L.parcel[0]); return finish(); }
    if (a && c.by === id && c.kind === 'bring') {
      if ((S().inv[c.item] || 0) >= c.n) { S().inv[c.item] -= c.n; say(n.obj, L.parcel[1]); return finish(); }
      return say(n.obj, L.jobwait[0]);
    }
    if (a && c.by === id && c.kind === 'holen' && S().saga.down) { say(n.obj, L.parcel[1]); return finish(); }
    const line = PALS[id] ? id : '';
    if (!a && (line || mission('').by === id)) {
      say(n.obj, !line && step('') < 9 ? L.story[step('')] : pick(L.friend));
      return offer(line, n.name);
    }
    say(n.obj, pick(L.friend));
    ctx.openMenu(`🤝 ${n.name}`, `<p>„Schön, dass du vorbeischaust.“</p><p>${a ? `Offener Auftrag: <b>${c.title}</b> (für ${giverOf(c)})` : `${giverOf(mission(''))} will dich sprechen.`}</p>` + (a ? '<button class="big" data-saga="cancel">Auftrag abbrechen</button>' : ''));
  }
  function accept(line) {
    const s = S().saga;
    line = line === 'main' ? '' : line;
    s.line = line; s.active = true; s.down = 0;
    const c = current();
    s.site = c.kind === 'ueberfall' ? (c.at === 'dealer' ? dealerSite() : c.at) : null; s.t = c.secs || 0;
    ctx.closeMenu();
    toast(c.kind === 'ueberfall' || c.kind === 'fahrt' ? `👊 ${giverOf(c)} kommt mit. Folg der Säule.` : c.kind === 'rennen' ? `⏱️ ${c.secs} Sekunden. Los!` : '📍 Ziel ist auf der Karte markiert.'); ctx.save();
  }
  // Übersicht: wer hat gerade was für dich?
  const givers = () => [mission('').by, ...Object.keys(PALS)];
  function list() {
    const c = current(), rows = givers().map((id, i) => {
      const line = i ? id : '', m = mission(line), f = FRIENDS[id];
      return `<div class="row"><span class="ico">${i ? '🤝' : '⭐'}</span><span class="grow"><b>${f.n}${i ? ` · ${UNIFORM_NAME[f.gang]}` : ''}</b><small>${m.title} · ${m.money} € · Auftrag ${step(line) + 1}</small></span><button data-saga="go:${id}">Hinführen</button></div>`;
    }).join('');
    ctx.openMenu('⭐ Missionen', (active() ? `<p>Läuft: <b>${c.title}</b> (für ${giverOf(c)})</p><button class="big" data-saga="cancel">Auftrag abbrechen</button>` : '<p>Geh zu jemandem hin und sprich ihn an.</p>') + rows);
  }
  function button(cmd) {
    const [what, arg] = cmd.split(':');
    if (what === 'accept') return accept(arg);
    if (what === 'cancel') { cancel(); return list(); }
    if (what === 'go') return ctx.route(home(arg));
    list();
  }
  // du hast jemandem die Taschen geleert
  function searched(n) {
    const c = current(), s = S().saga;
    if (!active() || c.kind !== 'taschen' || n.gang !== c.gang) return;
    s.down++; toast(`👖 ${s.down}/${c.n}`);
    if (s.down >= c.n) finish();
  }

  // ---------- pro Bild ----------
  const person = (id, role, x, z) => {
    const f = FRIENDS[id];
    const n = spawnNPC(x, z, role, { key: 'friend:' + id, id, x, z }, f.look, { female: f.female, voice: f.voice });
    n.name = f.n; n.hp = 220; n.brave = true; n.idle = 'Idle_FoldArms_Loop'; return n;
  };
  function makeCrate(at) {
    const b = new Builder(); b.add('box', 0, 0.3, 0, 0.7, 0.55, 0.7, '#c98a3a').add('box', 0, 0.62, 0, 0.78, 0.1, 0.78, '#ffd21f').add('box', 0, 0.3, 0, 0.74, 0.12, 0.74, '#7a4a22');
    crate = b.mesh(); crate.position.set(at.x, height(at.x, at.z), at.z); scene.add(crate);
  }
  let tick = 0;
  function update(dt) {
    if ((tick -= dt) > 0) return; const passed = 0.3 - tick; tick = 0.3;
    const s = S().saga, c = current(), a = active(), with_ = a && c.crew ? c.crew : null;
    if (mate && (!npcs.includes(mate) || mate.spot.id !== with_)) { if (npcs.includes(mate)) removeNPC(mate); mate = null; }
    for (const id of Object.keys(FRIENDS)) {
      const h = home(id), there = npcs.find(n => n.role === 'friend' && n.spot.id === id);
      if (id === with_) { if (there) removeNPC(there); }
      else if (!there && dist(h) < 80 && !ctx.away('friend:' + id)) person(id, 'friend', h.x, h.z);
    }
    if (with_ && !mate && !ctx.away('friend:' + with_)) mate = person(with_, 'mate', player.position.x - 2, player.position.z - 2);
    if (crate && !(a && c.kind === 'holen' && !s.down)) dropCrate();
    if (!a) return;
    if (c.kind === 'ueberfall' && s.site) {
      const at = s.site, need = c.foes - s.down;
      foes = foes.filter(n => npcs.includes(n));
      for (const n of foes) if (n.ko && !n.beaten) { n.beaten = true; s.down++; toast(`👊 ${s.down}/${c.foes}`); }
      if (dist(at) < 55 && foes.filter(n => !n.beaten).length < need) {
        const n = spawnNPC(at.x + rnd(-5, 5), at.z + rnd(-5, 5), 'foe', null, c.gang ? { ...UNIFORM[c.gang], uniform: true } : { shirt: '#2b2b33', pants: '#1c1c22', style: 'cap', shades: true, tank: false, shorts: false });
        n.foe = true; n.brave = true; n.hp = rnd(55, 80); n.name = c.gang ? `${n.name} (Gang)` : `${n.name} (Dealerbande)`; foes.push(n);
      }
      for (const n of foes) if (!n.ko && !n.beaten && n.state !== 'fight' && dist(n.obj.position) < 14) { n.state = 'fight'; n.target = mate && Math.random() < 0.4 ? mate : P; }
      if (s.down >= c.foes) finish();
    } else if (c.kind === 'auto') {
      if (P.car && !ctx.ownCar() && dist(home(c.by)) < 14) { ctx.takeCar(); finish(); }
    } else if (c.kind === 'tour') {
      if (dist(c.stops[s.down]) < 9) { s.down++; play('coin'); if (s.down >= c.stops.length) finish(); else toast(`📍 ${s.down}/${c.stops.length} erledigt`); }
    } else if (c.kind === 'rennen') {
      s.t -= passed;
      if (dist(c.at) < 9) finish(); else if (s.t <= 0) fail('Zu langsam!');
    } else if (c.kind === 'fahrt') {
      if (dist(c.at) < 12) finish();
    } else if (c.kind === 'holen' && !s.down) {
      if (!crate && dist(c.at) < 70) makeCrate(c.at);
      if (dist(c.at) < 3.2) { s.down = 1; dropCrate(); play('paper'); toast(`📦 ${c.thing} eingesammelt. Zurück zu ${giverOf(c)}.`); ctx.save(); }
    }
  }
  // Begleiter: bleibt bei dir und haut mit zu
  function follow(n) {
    const p = n.obj.position, d = dist(p);
    if (d > 28) { p.set(player.position.x - Math.sin(P.yaw) * 3, 0, player.position.z - Math.cos(P.yaw) * 3); return; }
    const foe = foes.find(f => !f.ko && !f.beaten && f.obj.position.distanceTo(p) < 12);
    if (foe) { n.state = 'fight'; n.target = foe; return; }
    if (d > 3) { n.yaw = Math.atan2(player.position.x - p.x, player.position.z - p.z); n.speed = d > 9 ? 7 : 3.6; }
  }
  function marker() {
    const c = current(), s = S().saga;
    if (!active()) return home(c.by);
    if (c.kind === 'paket') return home(c.to);
    if (c.kind === 'ueberfall') return s.site;
    if (c.kind === 'bring') return (S().inv[c.item] || 0) >= c.n ? home(c.by) : null;
    if (c.kind === 'tour') return c.stops[s.down];
    if (c.kind === 'rennen' || c.kind === 'fahrt') return c.at;
    if (c.kind === 'holen') return s.down ? home(c.by) : c.at;
    if (c.kind === 'auto') return P.car ? home(c.by) : null;
    return null; // Taschen: die Gang findest du in ihrem Revier
  }
  function line() {
    const c = current(), s = S().saga, m = marker(), far = m ? ` · ${Math.round(dist(m))} m` : '';
    if (!active()) return `⭐ Besuch ${giverOf(c)}${far}`;
    const what = {
      auto: P.car ? `Fahr die Karre zu ${giverOf(c)}` : 'Klau eine Karre', bring: `${c.title} ${Math.min(c.n, S().inv[c.item] || 0)}/${c.n}`, ueberfall: `${c.title} ${s.down}/${c.foes}`,
      tour: `${c.title} ${s.down}/${c.stops?.length}`, rennen: `⏱️ ${Math.max(0, Math.ceil(s.t))} s · ${c.title}`, holen: s.down ? `Bring ${c.thing} zu ${giverOf(c)}` : `Hol: ${c.thing}`,
      fahrt: `${c.title}: fahr ${giverOf(c)} hin`, taschen: `${c.title} ${s.down}/${c.n}`, paket: c.title,
    }[c.kind];
    return `⭐ ${what}${far}`;
  }
  return { update, talk, button, follow, marker, line, list, searched, mission };
}
const UNIFORM_NAME = { geier: 'Iron Vultures', kartell: 'Red Creek Boys', ratten: 'Green Snakes', zahn: 'Los Reyes' };
