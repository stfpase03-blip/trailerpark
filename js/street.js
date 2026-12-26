// Läden, Schichtarbeit, Überfälle, Einbruch, Drogenverkauf, Entführung
import { DISTRICTS, districtAt } from './district.js';
import { isOpen, hoursText, when } from './calendar.js';
import { DRUGS } from './drugs.js';
import { GOODS } from './goods.js';
import { gangOf, areaOf } from './layout.js';
import { GANGS } from './zones.js';
import { L } from './lines.js';
import { row, big, chip, chips, card, bar, euro } from './ui.js';
import { play } from './audio.js';
import { pick, rnd, clamp } from './util.js';

export const WARES = { ...DRUGS, schnaps: { n: 'Selbstgebrannter', i: '🍶', p: 9 } };
// Was es wo gibt
const STOCK = { supermarkt: ['bier', 'korn', 'kippe', 'roh', 'chips', 'cola', 'broetchen', 'pflaster'], tanke: ['bier', 'kippe', 'cola', 'chips', 'kaffee', 'broetchen'], baecker: ['broetchen', 'kuchen', 'kaffee'], diner: ['burger', 'kaffee', 'kuchen', 'cola', 'wurst'], bar: ['bier', 'korn', 'schnaps', 'chips'], saloon: ['korn', 'bier', 'schnaps', 'eintopf'], strip: ['bier', 'korn', 'cola'], casino: ['korn', 'cola'], apotheke: ['pflaster', 'schmerz'], elektro: [], buch: [] };
const TITLE = { supermarkt: '🛒', tanke: '⛽', baecker: '🥐', diner: '🍔', bar: '🍻', saloon: '🥃', strip: '💃', casino: '🎰', apotheke: '💊', elektro: '📺', buch: '📚', mode: '👕', barber: '💈', waffen: '🔫', baumarkt: '🧱', werkstatt: '🔧', puff: '💋', bank: '🏦', klinik: '🏥', police: '🚓' };
const WAGE = { bank: 0, police: 0, klinik: 34, casino: 32, strip: 30, werkstatt: 34, puff: 0 };

export function makeStreet(ctx) {
  const { toast, npcs, player, P, say, districts: D, eco, ITEMS } = ctx, S = () => ctx.state(), here = () => districtAt(player.position), dist = n => n.obj.position.distanceTo(player.position);
  const used = new Map(), ready = (k, min) => (used.get(k) || -1e9) + min <= S().time, mark = k => used.set(k, S().time);
  const priceOf = k => Math.max(1, Math.round(ITEMS[k].p * D.price(here())));
  let room = null, shop = null;
  const clerk = () => npcs.find(n => n.inside && n.post?.kind === 'clerk' && !n.ko);

  // ---------- an der Kasse ----------
  function till(r, type) {
    room = r; shop = type; const s = S(), t = s.time, open = isOpen(type, t), c = clerk(), mine = !!s.props[r.id], n = r.title || r.name;
    if (mine) return eco.show(r.id);
    let h = `<p>Dein Geld: <b>${euro(s.money)}</b> · geöffnet ${hoursText(type)}</p>`;
    if (!c) h += `<p>${open ? 'Keiner da, der dich bedient.' : 'Geschlossen. Und keiner da …'}</p>` + row('💰', 'Kasse aufbrechen', S().gear.brech ? 'Mit der Brechstange geht das leise' : 'Das wird laut', 'st:crack', 'Knacken', !ready('till:' + r.id, 1440));
    else {
      h += (STOCK[type] || []).map(k => row(ITEMS[k].i, `${ITEMS[k].n}`, `${ITEMS[k].d} Hast ${s.inv[k] || 0}`, 'st:buy:' + k, `${priceOf(k)} €`, s.money < priceOf(k))).join('');
      if (s.inv.leer && ['supermarkt', 'tanke'].includes(type)) h += row('♻️', 'Pfand abgeben', `${s.inv.leer} Flaschen`, 'st:pfand', `+${s.inv.leer} €`);
      const special = { waffen: 'Waffen ansehen', baumarkt: 'Sortiment ansehen', mode: 'Klamotten ansehen', barber: 'Frisuren ansehen', werkstatt: 'Karre reparieren und tunen', bank: 'Bankgeschäfte', casino: 'An den Spieltisch', puff: 'Séparée buchen' }[type]; if (special) h += big('st:special', `${TITLE[type]} ${special}`);
      if (['waffen', 'saloon', 'supermarkt'].includes(type)) for (const k of type === 'waffen' ? ['fell', 'geweih', 'wild'] : ['wild']) if (s.goods[k] > 0) h += row(GOODS[k].i, `${GOODS[k].n} verkaufen`, s.license ? `Du hast ${s.goods[k]} · mit Jagdschein gibt es den vollen Preis` : 'Nur mit Jagdschein. Ohne nimmt es höchstens der Hehler', 'st:game:' + k, `+${Math.round(GOODS[k].p * 1.35)} €`, !s.license);
      if (type === 'elektro') h += Object.entries({ handy: 'Handy', tv: 'Fernseher' }).map(([k, v]) => row(GOODS[k].i, v, 'Eine Nummer für alle Fälle', 'st:good:' + k, `${GOODS[k].p * 2} €`, s.money < GOODS[k].p * 2)).join('');
      if (type === 'buch') h += row('📖', 'Dicker Schmöker', 'Macht schlau: Erfahrung +15', 'st:book', '18 €', s.money < 18);
      if (type === 'strip') h += row('💸', 'Scheine werfen', 'Hebt die Laune ordentlich', 'st:tip', '20 €', s.money < 20);
      const w = WAGE[type] ?? 26; if (w) h += row('🧹', 'Hier eine Schicht arbeiten', `4 Stunden, ${euro(w)}`, 'st:work', 'Anpacken', s.energy < 22);
      h += '<p><b>Andere Wege</b></p>' + row('🤜', 'Schutzgeld verlangen', s.racket?.[r.id] ? 'zahlt schon jeden Monat' : 'Danach zahlt er jeden Monat', 'st:racket', s.racket?.[r.id] ? 'Verschonen' : 'Fordern') + row('🔫', 'Überfall!', 'Viel Geld, viel Ärger', 'st:rob', 'Hände hoch', !ready('till:' + r.id, 1440)) + (r.sell !== false ? row('🏢', 'Laden kaufen', '', 'st:offer', 'Angebot') : '');
    }
    ctx.openMenu(`${TITLE[type] || '🏪'} ${n}`, h);
  }
  const crimeHere = (heat, bloom, ruf) => { ctx.misdeed(heat); const d = here(); D.grow(d, -bloom); D.respect(d, -ruf); };
  function button(a) {
    const [what, k] = a, s = S(), r = room;
    if (what === 'buy') { const p = priceOf(k); if (s.money < p) return; eco.book('Einkauf', -p); s.inv[k] = (s.inv[k] || 0) + 1; ctx.sfx.coin(); D.respect(here(), .3); return till(r, shop); }
    if (what === 'good') { const p = GOODS[k].p * 2; if (eco.spend(p)) s.goods[k] = (s.goods[k] || 0) + 1; return till(r, shop); }
    if (what === 'game' && s.license && s.goods[k] > 0) { const p = Math.round(GOODS[k].p * 1.35); s.goods[k]--; eco.book('Jagd', p); ctx.sfx.coin(); D.respect(here(), .5); return till(r, shop); }
    if (what === 'pfand') { eco.book('Pfand', s.inv.leer); toast(`+${s.inv.leer} € Pfand`); s.inv.leer = 0; ctx.sfx.coin(); return till(r, shop); }
    if (what === 'book' && eco.spend(18)) { ctx.xp(15); ctx.add('fun', 6); toast('📖 Du hast ein Buch gekauft. Und reingeschaut!'); return till(r, shop); } if (what === 'tip' && eco.spend(20)) { ctx.add('fun', 25); toast('💸 Es regnet Scheine.'); return ctx.closeMenu(); }
    if (what === 'special') return ctx.special(shop, r); if (what === 'offer') return eco.open(r);
    if (what === 'work') { const w = WAGE[shop] ?? 26; ctx.skip(240); s.energy = Math.max(0, s.energy - 22); ctx.add('food', -14); ctx.add('fun', -8); eco.book('Gehalt', w); D.respect(here(), 2); ctx.xp(6); toast(`🧹 Schicht geschafft: +${w} €`); return ctx.closeMenu(); }
    if (what === 'racket') { s.racket ||= {}; if (s.racket[r.id]) { delete s.racket[r.id]; D.respect(here(), 5); return till(r, shop); } const g = gangOf(Math.floor(r.cx / 64), Math.floor(r.cz / 64)); if (g && g !== 'mine' && !ctx.gangs.peace(g)) { toast(`${GANGS[g].i} Hier kassieren schon die ${GANGS[g].n}!`); ctx.gangs.send(g, 2); return ctx.closeMenu(); } if (Math.random() < .28) { ctx.misdeed(2); const c2 = clerk(); if (c2) { c2.state = 'fight'; c2.target = P; say(c2.obj, pick(L.angry)); } toast('🏏 Der holt den Knüppel raus!'); return ctx.closeMenu(); } const v = Math.round(18 * DISTRICTS[here()].f + 12); s.racket[r.id] = { v, n: r.title || r.name, d: here() }; crimeHere(.5, 1.5, 4); ctx.xp(12); toast(`🤜 ${r.title || r.name} zahlt ab jetzt ${v} € im Monat.`); return ctx.closeMenu(); }
    if (what === 'rob' || what === 'crack') { mark('till:' + r.id); const v = Math.round(rnd(35, 95) * DISTRICTS[here()].f * ({ bank: 9, casino: 6, tanke: 1.4 }[shop] || 1)), quiet = what === 'crack' && s.gear.brech; eco.book('Beute', v); ctx.sfx.coin(); toast(`💰 ${euro(v)} erbeutet!`); crimeHere(quiet ? (Math.random() < .25 ? 3 : 0) : shop === 'bank' ? 9 : 5, 2, 7); ctx.xp(15); const c = clerk(); if (c) { c.idle = 'Idle_TalkingPhone_Loop'; say(c.obj, L.call[0]); } play(quiet ? 'metal_light' : 'crash', { vol: .5 }); return ctx.closeMenu(); }
    if (what === 'ware') { deal.k = k; return dealMenu(); } if (what === 'num') { deal.c = +k; return dealMenu(); } if (what === 'price') { deal.p = +k; return dealMenu(); } if (what === 'dodeal') return doDeal();
    if (what === 'kidnap') return kidnap(who); if (what === 'mug') return mug(who); if (what === 'chat') { ctx.closeMenu(); return ctx.chat(who); } if (what === 'opensell') return dealMenu();
    if (what === 'hostage') return hostage(); if (what === 'ransom') { s.hostage.asked = s.time + 360; play('paper'); toast('📞 „Keine Polizei!“ Jetzt heißt es warten.'); return hostage(); } if (what === 'feed') { if (s.inv.wurst || s.inv.broetchen) { s.inv[s.inv.wurst ? 'wurst' : 'broetchen']--; s.hostage.mood = 1; toast('🌭 Sogar mit Senf.'); } else toast('Du hast nichts zu essen dabei.'); return hostage(); } if (what === 'free') { s.hostage = null; D.respect(here(), 4); toast('🏃 Er ist gerannt wie noch nie.'); return ctx.closeMenu(); }
  }

  // ---------- Leute ansprechen ----------
  let who = null; const deal = { k: null, c: 1, p: 2 };
  const stash = () => Object.keys(WARES).filter(k => S().inv[k] > 0);
  // Nachfrage: jeder will etwas anderes, jede Gegend auch
  const LIKES = { city: ['koks', 'pappe', 'pille'], villa: ['koks', 'schmerz'], suburb: ['tuete', 'schmerz', 'pille'], slum: ['brause', 'schmerz', 'tuete'], redneck: ['schnaps', 'brause', 'ana'], village: ['schnaps', 'tuete', 'pilz'], trailer: ['tuete', 'schnaps', 'brause'] };
  function want(n) { if (n.want !== undefined) return n.want; const area = areaOf(Math.floor(n.obj.position.x / 64), Math.floor(n.obj.position.z / 64)); n.want = n.snob && Math.random() < .5 || Math.random() < .34 ? null : Math.random() < .72 ? pick(LIKES[area] || LIKES.trailer) : pick(Object.keys(WARES)); return n.want; }
  function meet(n) {
    who = n; const s = S(), w = want(n); n.yaw = Math.atan2(player.position.x - n.obj.position.x, player.position.z - n.obj.position.z); n.state = 'idle'; n.t = 9;
    let h = `<p>${n.trait || ctx.describe(n)}</p>` + big('st:chat', '💬 Quatschen'); if (stash().length && !n.sold) h += row('🤫', w ? `Sucht ${WARES[w].i} ${WARES[w].n}` : 'Wirkt nicht interessiert', 'Etwas anbieten', 'st:opensell', 'Anbieten');
    h += row('🫴', 'Ausrauben', n.brave ? 'Sieht wehrhaft aus' : 'Sieht ängstlich aus', 'st:mug', 'Geld her!'); if (!s.hostage && !ctx.inside()) h += row('🪢', 'Entführen', ctx.carNear() ? 'Ab in den Kofferraum' : 'Dafür brauchst du ein Auto in der Nähe', 'st:kidnap', 'Einpacken', !ctx.carNear()); ctx.openMenu(`👤 ${n.name}`, h);
  }
  function dealMenu() {
    const n = who, s = S(), list = stash(); if (!n || !list.length) return ctx.closeMenu(); if (!list.includes(deal.k)) deal.k = list.includes(n.want) ? n.want : list[0]; deal.c = Math.min(deal.c, s.inv[deal.k]); const u = Math.round(WARES[deal.k].p * [0, 1, 1.35, 1.9][deal.p]);
    ctx.openMenu(`🤫 ${n.name}`, `<p>${n.want ? `Will eigentlich: <b>${WARES[n.want].i} ${WARES[n.want].n}</b>` : 'Schaut dich komisch an.'}</p>` + '<small>Ware</small>' + chips(list.map(k => chip('st:ware:' + k, `${WARES[k].i} ${WARES[k].n} (${s.inv[k]})`, deal.k === k))) + '<small>Menge</small>' + chips([1, 2, 3, 5].filter(c => c <= s.inv[deal.k]).map(c => chip('st:num:' + c, c + '×', deal.c === c))) + '<small>Preis</small>' + chips([[1, 'Fair'], [2, 'Normal'], [3, 'Abzocke']].map(([v, t]) => chip('st:price:' + v, t, deal.p === v))) + `<p>Chance: <b>${Math.round(odds(n) * 100)} %</b></p>` + big('st:dodeal', `Anbieten · ${euro(u * deal.c)}`));
  }
  const odds = n => clamp((n.want === deal.k ? .92 : n.want ? .42 : .14) + [0, .1, 0, -.24][deal.p] - (deal.c - 1) * .07 + D.ruf(here()) / 400 + Math.min(.12, (S().stats.deals || 0) / 400), .03, .97);
  function doDeal() {
    const n = who, s = S(), ok = Math.random() < odds(n), k = deal.k, laws = ctx.laws(); n.sold = true; ctx.closeMenu(); if (ok) { const v = Math.round(WARES[k].p * [0, 1, 1.35, 1.9][deal.p] * [.85, 1, 1.25][laws.drugs ?? 1]) * deal.c; s.inv[k] -= deal.c; s.stats.deals = (s.stats.deals || 0) + 1; eco.book('Drogen', v); D.grow(here(), -.35); ctx.xp(6 + deal.c * 2); say(n.obj, pick(L.buy)); play('coin'); P.action = 'Interact'; P.use = .8; toast(`${WARES[k].i} verkauft: +${euro(v)}`); ctx.turfCheck(); } else { say(n.obj, pick(L.nobuy)); if (Math.random() < .12) { ctx.misdeed(1); toast('🗣️ Der erzählt überall, was du verkaufst.'); } }
  }
  function mug(n) { ctx.closeMenu(); n.want = null; P.action = 'Interact'; P.use = .6; const armed = !!S().w?.cur; if (n.brave && Math.random() < (armed ? .3 : .75)) { n.state = 'fight'; n.target = P; say(n.obj, pick(L.thief)); } else { const v = Math.round(rnd(4, 26) * (n.snob ? 2.2 : 1)); eco.book('Beute', v); if (n.snob && Math.random() < .4) { S().goods.handy = (S().goods.handy || 0) + 1; toast('📱 Und das Handy gleich mit.'); } toast(`🫴 ${euro(v)} geschnappt`); ctx.sfx.coin(); n.state = 'flee'; n.t = 9; n.robbed = true; } crimeHere(Math.random() < .5 ? 2.5 : .6, 1, 4); ctx.xp(5); }
  function kidnap(n) { if (!n || S().hostage) return; ctx.closeMenu(); const rich = n.snob || n.rich; S().hostage = { name: n.name, value: Math.round(rnd(1, 1.9) * (rich ? 520 : 170)), asked: 0, mood: 0 }; ctx.removeNPC(n); crimeHere(4.5, 3, 12); ctx.xp(20); play('car_start', { vol: .3 }); toast(`🪢 ${n.name} liegt im Kofferraum. Weiter unter 👥 → Entführung.`); ctx.save(); }
  const hideout = () => Object.values(S().props).some(p => ['lager', 'labor'].includes(p.use));
  function hostage() { const g = S().hostage; if (!g) return ctx.openMenu('🪢 Entführung', '<p>Gerade ist niemand bei dir zu Gast.</p>'); ctx.openMenu('🪢 Entführung', `<p><b>${g.name}</b> ${g.asked ? 'Die Familie sammelt das Geld.' : `ist etwa ${euro(g.value)} wert.`}</p><p>${hideout() ? '📦 Gut versteckt in deinem Lager.' : '⚠️ Ohne eigenes Lager ist das Risiko deutlich größer.'}</p>` + row('📞', 'Lösegeld fordern', '', 'st:ransom', g.asked ? 'wartet' : 'Anrufen', !!g.asked) + row('🌭', 'Füttern', g.mood ? 'satt und fast zufrieden' : 'macht die Übergabe ruhiger', 'st:feed', 'Essen geben', g.mood) + row('🕊️', 'Laufen lassen', '', 'st:free', 'Freilassen')); }

  // ---------- Schränke, Kassen, Kühlschränke ----------
  function search(t) {
    const s = S(), r = t.room, own = t.own || r && (r.home || s.props[r.id]), key = 'fach:' + t.id; if (!ready(key, own ? 720 : 2200)) return toast('Hier ist nichts mehr drin.'); mark(key); P.action = 'PickUp_Table'; P.use = 1; const x = Math.random();
    if (t.type === 'fridge') { const g = pick(['bier', 'bier', 'cola', 'roh', 'chips', 'broetchen']); s.inv[g] = (s.inv[g] || 0) + 1; play('lever', { vol: .6 }); play('clink', { delay: .3, vol: .4 }); toast(`${own ? 'Aus deinem Kühlschrank' : 'Geklaut'}: ${ITEMS[g].i} ${ITEMS[g].n}`); }
    else { play('wood', { vol: .5 }); play('paper', { delay: .25 }); if (x < .42) { const v = Math.round(rnd(4, 22) * DISTRICTS[here()].f); eco.book(own ? 'Fundsachen' : 'Beute', v); ctx.sfx.coin(); toast(`💰 ${euro(v)} gefunden`); } else if (x < .62) { const g = pick(['handy', 'schmuck', 'radio', 'tv']); s.goods[g] = (s.goods[g] || 0) + 1; toast(`${GOODS[g].i} ${GOODS[g].n} für den Hehler`); } else if (x < .76) { const d = pick(Object.keys(DRUGS)); s.inv[d] = (s.inv[d] || 0) + 1; toast(`${DRUGS[d].i} ${DRUGS[d].n} gefunden`); } else toast(pick(['Nur alte Socken.', 'Ein Liebesbrief von 1987. Peinlich.', 'Staub, Batterien und ein halber Keks.'])); ctx.xp(4); }
    if (own) return; D.grow(here(), -.4); D.respect(here(), -1.5); const n = npcs.find(q => q.inside && !q.ko && ['owner', 'bewohner'].includes(q.role)); if (n) { n.consume = null; if (Math.random() < .55) { n.state = 'fight'; n.target = P; say(n.obj, pick(L.thief)); } else { n.state = 'call'; n.t = 6; n.idle = 'Idle_TalkingPhone_Loop'; say(n.obj, L.call[0]); toast('📱 Der ruft die Nachbarn. Beruhig ihn oder hau ab!'); } } else if (Math.random() < .12) { ctx.misdeed(1); toast('👀 Ein Nachbar hat was gesehen.'); }
  }
  function update() {
    const g = S().hostage; if (!g?.asked || S().time < g.asked) return; const p = (hideout() ? .78 : .5) + (g.mood ? .12 : 0); if (Math.random() < p) { eco.book('Lösegeld', g.value); play('coin'); toast(`💼 Übergabe geklappt: +${euro(g.value)}`); ctx.xp(50); } else { ctx.misdeed(4); ctx.send(pick(['geier', 'kartell', 'ratten', 'zahn']), 3); toast('🥊 Die Familie schickt statt Geld ein paar kräftige Freunde!'); } S().hostage = null;
  }
  function monthly(book, notes) { const s = S(); for (const [id, r] of Object.entries(s.racket || {})) { if (Math.random() < .09) { delete s.racket[id]; notes.push(`🤐 ${r.n} zahlt kein Schutzgeld mehr und wehrt sich.`); D.respect(r.d, -4); continue; } book('Schutzgeld', r.v); D.grow(r.d, -1.2); } }
  return { till, button, meet, search, update, monthly, hostage, when };
}
