// Die Story: feste Bekannte, die irgendwo wohnen, und Aufträge mit ihnen
import { CHUNK } from './world.js';
import { L } from './lines.js';
import { play } from './audio.js';
import { pick, rnd } from './util.js';
import { dealerAt } from './drugs.js';
import { UNIFORM } from './zones.js';

export const FRIENDS = {
  ralle: { n: 'Onkel Ralle', chunk: [1, -1], female: false, voice: 'm2', look: { shirt: '#b34a3a', pants: '#4a3a2a', build: 'belly', style: 'bald', beard: true, tank: true, stain: true, shorts: false, shades: false, stripes: false } },
  tina: { n: 'Schrauber-Tina', chunk: [-2, 1], female: true, voice: 'f2', look: { shirt: '#3a6a8a', pants: '#2b2f38', style: 'bun', beard: false, tank: false, stain: true, shorts: false, shades: false, stripes: false, hair: '#8a3a1a' } },
  kalle: { n: 'Opa Kalle', chunk: [-2, -2], female: false, voice: 'm3', look: { shirt: '#6a7a3a', pants: '#5a4a3a', style: 'hat', beard: true, hair: '#d8d4cc', tank: false, stain: false, shorts: false, shades: false, stripes: false } },
};
export const home = id => ({ x: FRIENDS[id].chunk[0] * CHUNK + 36, z: FRIENDS[id].chunk[1] * CHUNK + 30 });

// Reihenfolge der Geschichte. kind: paket (zu jemandem), auto, bring (Ware), ueberfall
const CHAPTERS = [
  { by: 'ralle', kind: 'paket', to: 'tina', title: 'Päckchen für Tina', text: 'Na, neu im Park? Ich bin Ralle. Bring das Päckchen zu Tina rüber, die schraubt hinten an ihren Karren. Und guck nicht rein.', money: 30, xp: 60 },
  { by: 'tina', kind: 'auto', title: 'Eine Karre für Tina', text: 'Ralle schickt dich? Gut. Ich brauch Teile. Besorg mir irgendeine Karre und fahr sie her. Wo die herkommt, ist mir egal.', money: 60, xp: 90, gear: 'brech' },
  { by: 'tina', kind: 'paket', to: 'kalle', title: 'Ersatzteile für Opa Kalle', text: 'Opa Kalle braucht das Rohr für seine Brennerei. Bring es ihm, bevor er wieder mit Gartenschlauch brennt.', money: 40, xp: 60 },
  { by: 'kalle', kind: 'bring', item: 'bier', n: 2, title: 'Kalles Durst', text: 'Rohr ist gut. Aber trocken arbeiten kann ich nicht. Bring mir zwei Dosenbier, dann zeig ich dir was.', money: 20, xp: 60, supply: { zucker: 4, samen: 2 } },
  { by: 'ralle', kind: 'ueberfall', crew: 'ralle', at: 'dealer', foes: 3, title: 'Der Dealer schuldet Ralle was', text: 'So ein Dealer hat mich abgezogen. Wir zwei statten dem jetzt einen Besuch ab. Ich komm mit.', money: 120, xp: 150, loot: { tuete: 3, pille: 2 } },
  { by: 'tina', kind: 'ueberfall', crew: 'tina', at: { x: 36, z: -4 * CHUNK + 36 }, gang: 'kartell', foes: 3, title: 'Tinas Werkzeug', text: 'Die Affen von den Red Creek Boys haben mein Werkzeug geklaut. Du und ich, wir holen das zurück.', money: 150, xp: 180 },
  { by: 'kalle', kind: 'paket', to: 'ralle', title: 'Selbstgebrannter für Ralle', text: 'Die erste Ladung ist fertig. Fahr die Flaschen zu Ralle. Vorsichtig, das Zeug ist leicht entflammbar.', money: 70, xp: 90, loot: { schnaps: 3 } },
  { by: 'ralle', kind: 'ueberfall', crew: 'ralle', at: { x: 36, z: 3 * CHUNK + 36 }, gang: 'geier', foes: 5, title: 'Die große Abrechnung', text: 'Die Iron Vultures wollen den ganzen Park abkassieren. Heute nicht. Schnapp dir deine Fäuste, ich komm mit.', money: 500, xp: 400 },
];

export function makeSaga(ctx) {
  const { npcs, player, say, toast, spawnNPC, removeNPC, P } = ctx;
  const S = () => ctx.state();
  const dist = p => Math.hypot(p.x - player.position.x, p.z - player.position.z);
  let mate = null, foes = [], site = null;

  // nach der Geschichte: kleine Gefallen unter Freunden
  function extra(n) {
    const by = ['ralle', 'tina', 'kalle'][n % 3];
    return n % 2 ? { by, kind: 'ueberfall', crew: by, at: 'dealer', foes: 3, title: 'Noch ein Dealer', text: 'Da verkauft wieder einer Streckmittel. Kommste mit?', money: 90, xp: 80 }
      : { by, kind: 'paket', to: ['tina', 'kalle', 'ralle'][n % 3], title: 'Kleiner Gefallen', text: 'Bringste das Päckchen rüber? Gibt auch was.', money: 45, xp: 40 };
  }
  const chapter = () => CHAPTERS[S().saga.step] || extra(S().saga.step);
  const active = () => S().saga.active;

  function dealerSite() {
    const cx = Math.floor(player.position.x / CHUNK), cz = Math.floor(player.position.z / CHUNK);
    let best = null, bd = 1e9;
    for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) { const d = dealerAt(cx + a, cz + b); if (d && dist(d) > 60 && dist(d) < bd) { bd = dist(d); best = d; } }
    return best ? { x: best.x + 2, z: best.z + 2 } : { x: player.position.x + 80, z: player.position.z };
  }

  function clear() {
    for (const n of [mate, ...foes]) if (n && npcs.includes(n)) removeNPC(n);
    mate = null; foes = []; site = null;
  }
  function finish() {
    const c = chapter(), s = S();
    s.money += c.money; ctx.story.xp(c.xp);
    if (c.gear) s.gear[c.gear] = 1;
    for (const [k, v] of Object.entries(c.loot || {})) s.inv[k] = (s.inv[k] || 0) + v;
    for (const [k, v] of Object.entries(c.supply || {})) s.supply[k] = (s.supply[k] || 0) + v;
    s.saga.step++; s.saga.active = false; s.saga.down = 0; s.saga.site = null; clear(); play('coin');
    toast(`✅ ${c.title}: +${c.money} €`); ctx.save();
  }

  // ---------- Gespräch ----------
  function talk(n) {
    const id = n.spot.id, c = chapter(), a = active();
    n.yaw = Math.atan2(player.position.x - n.obj.position.x, player.position.z - n.obj.position.z);
    if (a && c.kind === 'paket' && c.to === id) { say(n.obj, L.parcel[0]); return finish(); }
    if (a && c.kind === 'bring' && c.by === id) {
      if ((S().inv[c.item] || 0) >= c.n) { S().inv[c.item] -= c.n; say(n.obj, L.parcel[1]); return finish(); }
      return say(n.obj, L.jobwait[0]);
    }
    if (!a && c.by === id) {
      say(n.obj, L.story[S().saga.step < CHAPTERS.length ? S().saga.step : 8]);
      return ctx.openMenu(`⭐ ${n.name}: ${c.title}`, `<p>„${c.text}“</p><p>Lohn: <b>${c.money} €</b> und ${c.xp} Ruf</p><button class="big" data-saga="accept">Mach ich</button>`);
    }
    say(n.obj, pick(L.friend));
    ctx.openMenu(`🤝 ${n.name}`, `<p>„Schön, dass du vorbeischaust.“</p><p>${a ? `Offener Auftrag: <b>${c.title}</b>` : `${FRIENDS[c.by].n} will dich sprechen.`}</p>`);
  }
  function accept() {
    const c = chapter(); S().saga.active = true; S().saga.down = 0; S().saga.site = c.kind === 'ueberfall' ? (c.at === 'dealer' ? dealerSite() : c.at) : null;
    ctx.closeMenu(); toast(c.kind === 'ueberfall' ? `👊 ${FRIENDS[c.crew].n} kommt mit. Folg der Säule.` : '📍 Ziel ist auf der Karte markiert.'); ctx.save();
  }

  // ---------- pro Bild ----------
  const person = (id, role, x, z) => {
    const f = FRIENDS[id];
    const n = spawnNPC(x, z, role, { key: 'friend:' + id, id, x, z }, f.look, { female: f.female, voice: f.voice });
    n.name = f.n; n.hp = 220; n.brave = true; n.idle = 'Idle_FoldArms_Loop'; return n;
  };
  let tick = 0;
  function update(dt) {
    if ((tick -= dt) > 0) return; tick = 0.3;
    const c = chapter(), a = active(), with_ = a && c.kind === 'ueberfall' ? c.crew : null;
    if (mate && (!npcs.includes(mate) || mate.spot.id !== with_)) { if (npcs.includes(mate)) removeNPC(mate); mate = null; }
    for (const id of Object.keys(FRIENDS)) {
      const h = home(id), there = npcs.find(n => n.role === 'friend' && n.spot.id === id);
      if (id === with_) { if (there) removeNPC(there); }
      else if (!there && dist(h) < 80) person(id, 'friend', h.x, h.z);
    }
    if (with_ && !mate) mate = person(with_, 'mate', player.position.x - 2, player.position.z - 2);
    if (with_ && S().saga.site) {
      const at = S().saga.site, need = c.foes - S().saga.down;
      foes = foes.filter(n => npcs.includes(n));
      for (const n of foes) if (n.ko && !n.beaten) { n.beaten = true; S().saga.down++; toast(`👊 ${S().saga.down}/${c.foes}`); }
      if (dist(at) < 55 && foes.filter(n => !n.beaten).length < need) {
        const n = spawnNPC(at.x + rnd(-5, 5), at.z + rnd(-5, 5), 'foe', null, c.gang ? { ...UNIFORM[c.gang], uniform: true } : { shirt: '#2b2b33', pants: '#1c1c22', style: 'cap', shades: true, tank: false, shorts: false });
        n.foe = true; n.brave = true; n.hp = rnd(55, 80); n.name = c.gang ? `${n.name} (Gang)` : `${n.name} (Dealerbande)`; foes.push(n);
      }
      for (const n of foes) if (!n.ko && !n.beaten && n.state !== 'fight' && dist(n.obj.position) < 14) { n.state = 'fight'; n.target = mate && Math.random() < 0.4 ? mate : P; }
      if (S().saga.down >= c.foes) finish();
    }
    if (a && c.kind === 'auto' && P.car && !ctx.ownCar() && dist(home(c.by)) < 14) { ctx.takeCar(); finish(); }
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
    const c = chapter();
    if (!active()) return home(c.by);
    if (c.kind === 'paket') return home(c.to);
    if (c.kind === 'ueberfall') return S().saga.site;
    if (c.kind === 'bring') return (S().inv[c.item] || 0) >= c.n ? home(c.by) : null;
    return P.car ? home(c.by) : null;
  }
  function line() {
    const c = chapter(), m = marker(), far = m ? ` · ${Math.round(dist(m))} m` : '';
    if (!active()) return `⭐ Besuch ${FRIENDS[c.by].n}${far}`;
    const what = c.kind === 'auto' ? (P.car ? 'Fahr die Karre zu Tina' : 'Klau eine Karre') : c.kind === 'bring' ? `${c.title} ${Math.min(c.n, S().inv[c.item] || 0)}/${c.n}` : c.kind === 'ueberfall' ? `${c.title} ${S().saga.down || 0}/${c.foes}` : c.title;
    return `⭐ ${what}${far}`;
  }
  return { update, talk, accept, follow, marker, line };
}
