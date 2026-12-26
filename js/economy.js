// Immobilien, Mieter, eigene Läden, Kredite und die Monatsabrechnung
import { BUILDS, parcelById, parcelAt, itemName } from './land.js';
import { DISTRICTS, districtAt, townOf } from './district.js';
import { when, MONTH, MONTHS } from './calendar.js';
import { DRUGS } from './drugs.js';
import { homeValue } from './home.js';
import { row, big, chip, chips, card, bar, euro } from './ui.js';
import { play } from './audio.js';
import { pick, rnd, clamp } from './util.js';

// room: Einrichtung drinnen, need: Personal, dem: Kunden am Tag, sell/buy: Preis und Einkauf je Kunde
export const USES = {
  wohnen: { n: 'Vermieten', i: '🔑', cost: 0, room: 'wohnung', d: 'Leute ziehen ein und zahlen Miete' }, lager: { n: 'Lager', i: '📦', cost: 50, room: 'lager', d: 'Platz für Beute und Leute, die keiner finden soll' },
  laden: { n: 'Kiosk & Laden', i: '🛒', cost: 300, room: 'supermarkt', need: 1, dem: 26, sell: 4, buy: 2, d: 'Solides Geschäft', sign: ['DEIN LADEN', 'Schnell & billig', '#ffd23a'] }, imbiss: { n: 'Imbiss', i: '🍔', cost: 350, room: 'diner', need: 1, dem: 24, sell: 6, buy: 3, d: 'Frisch und fettig', sign: ['FETTE FRITTE', 'Imbiss', '#ff5a5a', 'neon'] },
  friseur: { n: 'Friseur', i: '💈', cost: 280, room: 'barber', need: 1, dem: 9, sell: 12, buy: 2, d: 'Braucht wenig Ware', sign: ['SCHNIPP & SCHNAPP', 'Friseur', '#8ad0dc'] }, waffen: { n: 'Jagdladen', i: '🏹', cost: 600, room: 'waffen', need: 1, dem: 7, sell: 24, buy: 14, d: 'Kleine Kundschaft, gute Preise', sign: ['ZUM PLATTEN HIRSCH', 'Jagd & Waffen', '#b0a078'] },
  werkstatt: { n: 'Werkstatt', i: '🔧', cost: 450, room: 'werkstatt', need: 2, dem: 9, sell: 26, buy: 11, d: 'Schraubt für die ganze Gegend', sign: ['SCHRAUBERBUDE', 'Reparatur aller Art', '#c0b8a8'] }, buero: { n: 'Büros', i: '💼', cost: 800, room: 'buero', need: 2, dem: 10, sell: 30, buy: 6, d: 'Firmen zahlen pünktlich', sign: ['BÜROS', 'Bitte klingeln', '#d8dde2'] },
  bar: { n: 'Kneipe', i: '🍻', cost: 600, room: 'bar', need: 2, dem: 34, sell: 7, buy: 3, d: 'Läuft jeden Abend', sign: ['DEINE KNEIPE', 'Hier wird geschluckt', '#ffb04a', 'neon'] }, strip: { n: 'Stripclub', i: '💃', cost: 1400, room: 'strip', need: 4, dem: 30, sell: 15, buy: 5, d: 'Gute Einnahmen, manchmal Ärger', hot: 1, sign: ['SAMT & SÜNDE', 'Stripclub', '#ff5ab0', 'neon'] }, bordell: { n: 'Bordell', i: '💋', cost: 1500, room: 'puff', need: 4, dem: 18, sell: 26, buy: 6, d: 'Alle erwachsen, freiwillig und mit Anteil', hot: 2, sign: ['ROTES SOFA', 'Nur für Erwachsene', '#ff5a6a', 'neon'] },
  labor: { n: 'Drogenküche', i: '⚗️', cost: 900, room: 'labor', need: 1, d: 'Liefert Ware statt Geld. Lockt Einbrecher an', hot: 3 }, casino: { n: 'Casino', i: '🎰', cost: 6000, room: 'casino', need: 6, dem: 60, sell: 24, buy: 6, d: 'Die Bank gewinnt immer', hot: 1, sign: ['DEIN CASINO', 'Alles auf Rot', '#ffd23a', 'neon'] },
};
const SHOPUSE = { supermarkt: 'laden', baecker: 'imbiss', diner: 'imbiss', saloon: 'bar', apotheke: 'laden', buch: 'laden', elektro: 'laden', mode: 'laden', barber: 'friseur', waffen: 'waffen', werkstatt: 'werkstatt', bar: 'bar', strip: 'strip', puff: 'bordell', casino: 'casino', baumarkt: 'laden', tanke: 'laden', buero: 'buero', lager: 'lager', scheune: 'lager', bank: 'buero' };
export const useOfRoom = t => SHOPUSE[t] || 'wohnen';
const FIRST = ['Gerd', 'Heike', 'Boris', 'Yvonne', 'Detlef', 'Moni', 'Sergej', 'Ute', 'Hotte', 'Carmen', 'Ingo', 'Rosi', 'Mehmet', 'Silke', 'Kalle', 'Petra', 'Bruno', 'Anke', 'Rolf', 'Tamara'], LAST = ['Schluckebier', 'Kloppmann', 'Wuttke', 'Pfannenstiel', 'Krawuttke', 'Hasenfuß', 'Ohnesorg', 'Butterweck', 'Knochenhauer', 'Sauerbier', 'Piepenbrink', 'Rübsam', 'Zapf', 'Kotzer', 'Moppel', 'Dudek'];
// pay: Chance auf pünktliche Miete, dirt: macht kaputt, nag: beschwert sich
const TRAITS = { korrekt: { n: 'überkorrekt', pay: 1, dirt: .02, nag: .1 }, still: { n: 'ruhig und nett', pay: .95, dirt: .04, nag: .03 }, party: { n: 'feiert jede Nacht', pay: .8, dirt: .3, nag: .05 }, geizig: { n: 'dreht jeden Cent um', pay: .72, dirt: .08, nag: .25 }, pechvogel: { n: 'ständig pleite', pay: .5, dirt: .1, nag: .06 }, messie: { n: 'wirft nichts weg', pay: .88, dirt: .38, nag: .04 }, noergler: { n: 'findet immer was', pay: .93, dirt: .05, nag: .5 }, dubios: { n: 'bekommt nachts Besuch', pay: .97, dirt: .14, nag: .02 } };
export const TINT = ['#f4efe2', '#e8c89a', '#d08a78', '#a8584a', '#8fae9a', '#9ab8d0', '#c8b0d8', '#e6cf6a', '#9aa0a4', '#5f6a74'];
const HAUS = { base: 1100, unit: 850 };

export function makeEconomy(ctx) {
  const { toast, districts: D } = ctx, S = () => ctx.state(), props = () => S().props, laws = d => ctx.laws(townOf(d));
  let cur = null;
  const book = (cat, v) => { S().money = Math.round(S().money + v); const f = S().fin, k = v > 0 ? 'in' : 'out'; f[k][cat] = (f[k][cat] || 0) + Math.abs(v); };
  const spend = (v, cat = 'Einkauf') => { v = Math.round(v); if (S().money < v) { ctx.sfx.bad(); toast(`Dir fehlen ${euro(v - S().money)}.`); return false; } book(cat, -v); ctx.sfx.coin(); return true; };
  const dOf = p => districtAt(p);
  const market = () => 1 + Math.sin(S().time / 9000) * .1;
  const worth = p => Math.round(p.base * D.worth(p.d) / DISTRICTS[p.d].f * (.45 + p.cond / 180) * (1 + .13 * (p.fit - 1) + .16 * ((p.lv || 1) - 1)) * market() / 10) * 10 + (p.use ? Math.round(USES[p.use].cost * .4) : 0);
  const fairRent = p => Math.max(18, Math.round(worth(p) / p.units * .1 / 5) * 5);
  const landPrice = id => { const P = parcelById(id); if (!P) return 0; const d = dOf({ x: (P.x0 + P.x1) / 2, z: (P.z0 + P.z1) / 2 }), area = (P.x1 - P.x0) * (P.z1 - P.z0) / 676; return Math.round((P.kind === 'bauland' ? 520 : P.kind === 'plot' ? 640 / Math.max(1, area / 1.4) : 210 / Math.max(1, area / 3.4)) * D.worth(d) * area ** (P.kind === 'bauland' ? 1 : .55) * laws(d).land / 10) * 10; };
  const housePrice = r => { const d = dOf({ x: r.cx, z: r.cz }), u = unitsOf(r), biz = r.shop || r.biz; return Math.round((HAUS.base * (r.type === 'trailer' || r.type === 'scheune' ? .35 : 1) + u * HAUS.unit * (biz ? 1.9 : 1) + (r.w > 14 ? 2400 : 0)) * D.worth(d) * market() * (ctx.bought('richter') ? .9 : 1) / 10) * 10; };
  const unitsOf = r => r.shop || r.biz || ['lager', 'scheune', 'trailer', 'buero', 'werkstatt'].includes(r.type) && r.floors < 2 ? 1 : Math.max(1, r.floors * (r.w > 11 ? 2 : 1));
  const newTenant = p => { const t = pick(Object.keys(TRAITS)); const i = Math.random() * FIRST.length | 0; return { n: `${FIRST[i]} ${pick(LAST)}`, t, mood: 70, late: 0, m: 0, f: i % 2 === 1 }; };
  const newProp = o => ({ cond: Math.round(rnd(48, 82)), fit: 1, lv: 1, use: null, tint: null, tenants: [], staff: 0, prices: 2, stock: 0, auto: false, ...o });

  // ---------- Menü eines Hauses ----------
  function open(room) {
    const id = room.id; cur = { id, room }; const p = props()[id]; if (p) return show(id);
    if (room.sell === false) return toast('Das steht nicht zum Verkauf.'); const d = dOf({ x: room.cx, z: room.cz }), price = housePrice(room), off = S().deal?.[id];
    ctx.openMenu('🏠 Zu verkaufen?', `<p><b>${room.title || room.name}</b> · ${DISTRICTS[d].n}</p>` + bar('Lage', clamp(D.worth(d) * 32, 5, 100)) + bar('Viertel', D.bloom(d)) + `<p>${unitsOf(room)} Einheit${unitsOf(room) > 1 ? 'en' : ''}${room.shop ? ' · laufendes Geschäft' : ''}</p>` + big('eco:buyhouse', `Kaufen · ${euro(off || price)}`, S().money < (off || price)) + (off ? '' : row('🤝', 'Handeln', 'Kann klappen. Kann auch teurer werden.', 'eco:haggle', 'Feilschen')) + row('🤜', 'Zum Verkauf „überreden“', 'Billiger, aber der Ruf leidet und es spricht sich herum', 'eco:force', euro(price * .55), S().money < price * .55));
  }
  const title = p => p.name;
  function show(id) {
    cur = { ...(cur?.id === id ? cur : {}), id }; const p = props()[id]; if (!p) return; const u = USES[p.use], B = p.k && BUILDS[p.k]; let h = `<p><b>${title(p)}</b> · ${DISTRICTS[p.d].n} · Wert ${euro(worth(p))}</p>` + bar('Zustand', p.cond) + bar('Einrichtung', p.fit * 33);
    if (p.trouble) h += card(row('😡', p.trouble.n, p.trouble.d, 'eco:solve', 'Klären') + row('💶', 'Mit Geld lösen', '', 'eco:payoff', euro(p.trouble.c), S().money < p.trouble.c));
    if (p.cond < 95) h += row('🔨', 'Renovieren', `Zustand auf 100`, 'eco:repair', euro(repairCost(p)), S().money < repairCost(p));
    if (p.fit < 3) h += row('🛋️', 'Besser einrichten', `Stufe ${p.fit + 1} von 3 · bringt mehr Miete und Kunden`, 'eco:fit', euro(fitCost(p)), S().money < fitCost(p));
    if (B && (p.lv || 1) < 3) h += row('⬆️', 'Ausbauen', `Stufe ${p.lv + 1} von 3 · mehr Platz und Wert`, 'eco:lv', euro(p.base * .35), S().money < p.base * .35);
    if (p.use === 'wohnen') {
      h += `<p><b>👪 ${p.tenants.length} von ${p.units} vermietet</b></p>` + row('💶', `Miete ${euro(p.rent)} im Monat`, `üblich hier: ${euro(fairRent(p))}`, 'eco:rent:-1', '−') + row('', '', 'zu hoch vergrault Leute', 'eco:rent:1', '+');
      h += p.tenants.map((t, i) => card(row(t.f ? '👩' : '👨', t.n, `${TRAITS[t.t].n} · ${t.late ? `<b style="color:#ff8a6a">${t.late} Monat${t.late > 1 ? 'e' : ''} im Rückstand</b>` : 'zahlt'} · Laune ${Math.round(t.mood)} %`, 'eco:kick:' + i, 'Rauswerfen') + (t.late ? chips([chip('eco:warn:' + i, '📄 Mahnen'), chip('eco:talk:' + i, '🤜 Klartext'), chip('eco:mercy:' + i, '🤝 Erlassen')]) : ''))).join('');
    } else if (u?.dem) {
      h += `<p><b>${u.i} ${u.n}</b> · gestern ${p.last ? `${p.last.c} Kunden, ${euro(p.last.g)}` : 'noch nichts'}</p>` + row('🧑‍🍳', `${p.staff} von ${u.need} Angestellten`, `Lohn ${euro(wage())} im Monat je Person`, 'eco:hire', 'Einstellen', p.staff >= u.need + 2) + (p.staff ? row('👋', 'Jemanden entlassen', '', 'eco:fire', 'Entlassen') : '') + row('📦', `Ware für ${p.stock} Kunden`, `50 Portionen einkaufen`, 'eco:stock', euro(50 * u.buy), S().money < 50 * u.buy) + chips([chip('eco:auto', p.auto ? '🔁 Nachbestellen: an' : '🔁 Nachbestellen: aus', p.auto), ...[[1, 'Billig'], [2, 'Normal'], [3, 'Teuer']].map(([v, n]) => chip('eco:prices:' + v, n, p.prices === v))]);
    } else if (p.use === 'labor') h += `<p><b>⚗️ Drogenküche</b> · ${p.staff ? 'arbeitet' : 'ohne Personal läuft nichts'}</p>` + row('🧪', `${p.staff} Leute`, `Lohn ${euro(wage() * 1.5)}`, 'eco:hire', 'Einstellen', p.staff > 2) + row('📦', `${p.ware || 0} Portionen fertig`, '', 'eco:ware', 'Mitnehmen', !p.ware);
    h += '<p><b>Nutzung</b></p>' + (B ? B.uses : [...new Set(['wohnen', p.orig, 'laden', 'bar', 'buero', 'lager', 'labor'])].filter(k => k && (k !== 'wohnen' || p.orig === 'wohnen' || p.units > 1) || k === p.orig)).map(k => { const q = USES[k], c = Math.round(q.cost * (k === p.orig ? .4 : 1)); return row(q.i, q.n, q.d, 'eco:use:' + k, p.use === k ? 'läuft' : c ? euro(c) : 'gratis', p.use === k || S().money < c || q.hot && laws(p.d).red === 0 && q.hot < 3); }).join('');
    h += '<p><b>Fassade</b></p><p>' + TINT.map((c, i) => `<button data-cmd="eco:tint:${i}" style="background:${c};width:44px;height:40px;border:${p.tint === c ? '4px solid #fff' : 'none'}"></button>`).join(' ') + '</p>';
    h += big('eco:sell', `🏷️ Verkaufen · ${euro(worth(p) * .93)}`); ctx.openMenu(`${B?.i || '🏠'} Deine Immobilie`, h);
  }
  const wage = () => 95, repairCost = p => Math.max(15, Math.round((100 - p.cond) / 100 * p.base * .22)), fitCost = p => Math.round(p.base * .16 * p.fit);
  function list() {
    const ps = Object.values(props()), here = parcelAt(ctx.player.position.x, ctx.player.position.z), n = when(S().time); let h = `<p>Vermögen: <b>${euro(net())}</b></p>`;
    if (here && !S().land[here.id] && !ctx.inside()) h += card(row('🏗️', 'Dieses Grundstück kaufen', `${DISTRICTS[dOf(ctx.player.position)].n} · ${Math.round(here.x1 - here.x0)} × ${Math.round(here.z1 - here.z0)} m`, 'eco:buyland:' + here.id, euro(landPrice(here.id)), S().money < landPrice(here.id)));
    h += row('📊', 'Letzte Abrechnung', S().report ? S().report.t : `erste am Ende vom ${n.monthName}`, 'eco:report', 'Ansehen', !S().report) + row('🏦', 'Bank', S().loan ? `Schulden ${euro(S().loan.left)}` : 'Kredit aufnehmen', 'eco:bank', 'Öffnen');
    if (!ps.length) h += '<p>Noch kein Haus. Geh in ein Haus und tippe innen auf 🏠, oder kauf ein Grundstück mit rot-weißen Pfosten und tippe dort auf 🏗️.</p>';
    h += Object.entries(props()).map(([id, p]) => row(p.trouble ? '😡' : p.k ? BUILDS[p.k].i : '🏠', p.name, `${DISTRICTS[p.d].n} · ${p.use ? USES[p.use].n : 'ungenutzt'}${p.use === 'wohnen' ? ` ${p.tenants.length}/${p.units}` : ''}`, 'eco:show:' + id, 'Öffnen')).join('');
    const lands = Object.entries(S().land).filter(([id]) => id !== 'garten'); if (lands.length) h += '<p><b>Grundstücke</b></p>' + lands.map(([id, L]) => { const P = parcelById(id); return row('📐', DISTRICTS[dOf({ x: P.x0 + 1, z: P.z0 + 1 })].n, `${L.items.length} Sachen darauf`, 'eco:goland:' + id, 'Navi') + row('', '', L.items.some(i => BUILDS[i.k]) ? 'Erst die Gebäude verkaufen' : 'Grundstück abgeben', 'eco:sellland:' + id, euro(landPrice(id) * .9), L.items.some(i => BUILDS[i.k])); }).join('');
    ctx.openMenu('🏢 Meine Immobilien', h);
  }
  const net = () => S().money + Object.values(props()).reduce((a, p) => a + worth(p), 0) + Object.keys(S().land).reduce((a, id) => a + (id === 'garten' ? 0 : landPrice(id)), 0) + homeValue(S().home) - (S().loan?.left || 0);
  function bank() { const l = S().loan, max = Math.max(500, Math.round(net() * .8 / 500) * 500); ctx.openMenu('🏦 Nordbank', `<p>Dein Geld: <b>${euro(S().money)}</b></p>` + (l ? `<p>Noch offen: <b>${euro(l.left)}</b> · Rate ${euro(l.rate)} im Monat</p>` + big('eco:payloan', `Alles abzahlen · ${euro(l.left)}`, S().money < l.left) : '<p>Rückzahlung in 6 Monaten, 12 % Aufschlag. Wer nicht zahlt, verliert ein Haus.</p>' + [500, 2000, 8000, 25000, 80000].map(v => row('💶', euro(v), v > max ? 'Dafür reichen deine Sicherheiten nicht' : `6 × ${euro(v * 1.12 / 6)}`, 'eco:loan:' + v, 'Aufnehmen', v > max)).join(''))); }
  function report() { const r = S().report; if (!r) return; const part = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="fin"><span>${k}</span><b>${euro(v)}</b></div>`).join('') || '<p>nichts</p>'; ctx.openMenu(`📊 ${r.t}`, `<p><b>Rein</b></p>${part(r.in)}<p><b>Raus</b></p>${part(r.out)}<div class="fin sum"><span>Übrig</span><b>${euro(r.sum)}</b></div>${r.notes.map(n => `<p>${n}</p>`).join('')}`); }

  function addTrouble(p, n, d, c) { if (!p.trouble) { p.trouble = { n, d, c: Math.round(c) }; toast(`😡 ${p.name}: ${n}`); } }
  function button(a) {
    const [what, arg] = a, p = cur && props()[cur.id], s = S(), i = +arg;
    if (what === 'list') return list(); if (what === 'show') return show(a.slice(1).join(':')); if (what === 'report') return report(); if (what === 'bank') return bank();
    if (what === 'loan') { const v = +arg; s.loan = { left: Math.round(v * 1.12), rate: Math.round(v * 1.12 / 6) }; book('Kredit', v); play('coin'); return bank(); }
    if (what === 'payloan' && s.money >= s.loan.left) { book('Kredit', -s.loan.left); s.loan = null; return bank(); }
    if (what === 'buyland') { const id = a.slice(1).join(':'), c = landPrice(id); if (!s.land[id] && spend(c, 'Grundstücke')) { s.land[id] = { items: [] }; ctx.xp(40); toast('🏗️ Gehört dir! Mit 🏗️ unten kannst du jetzt bauen.'); ctx.landChanged(id, true); } return ctx.closeMenu(); }
    if (what === 'goland') { const P = parcelById(a.slice(1).join(':')); return ctx.route({ x: (P.x0 + P.x1) / 2, z: P.z1 }); }
    if (what === 'sellland') { const id = a.slice(1).join(':'); if (s.land[id]?.items.some(q => BUILDS[q.k])) return; book('Grundstücke', Math.round(landPrice(id) * .9)); delete s.land[id]; ctx.landChanged(id, true); play('coin'); return list(); }
    if (what === 'haggle') { s.deal ||= {}; const r = cur.room; s.deal[r.id] = Math.round(housePrice(r) * (Math.random() < .55 ? rnd(.8, .93) : rnd(1.02, 1.12)) / 10) * 10; toast(s.deal[r.id] < housePrice(r) ? '🤝 Er geht runter.' : '😤 Jetzt will er mehr.'); return open(r); }
    if (['buyhouse', 'force'].includes(what)) { const r = cur.room; if (props()[r.id]) return; const force = what === 'force', price = force ? Math.round(housePrice(r) * .55) : s.deal?.[r.id] || housePrice(r); if (!spend(price, 'Häuser')) return; const d = dOf({ x: r.cx, z: r.cz }), orig = useOfRoom(r.base0 || r.type);
      const q = props()[r.id] = newProp({ name: r.title || r.name, d, x: r.cx, z: r.cz, units: unitsOf(r), base: housePrice(r), orig, use: orig }); if (USES[orig].dem) { q.staff = USES[orig].need; q.stock = 60; q.auto = true; } else { q.rent = fairRent(q); for (let k = 0; k < Math.ceil(q.units * .6); k++) q.tenants.push(newTenant(q)); }
      if (force) { D.respect(d, -18); D.grow(d, -3); if (Math.random() < .4) ctx.misdeed(2); } else D.respect(d, 3); ctx.xp(50); toast(`🔑 ${q.name} gehört jetzt dir!`); ctx.propChanged(r.id); return show(r.id); }
    if (!p) return; const u = USES[p.use];
    if (what === 'use') { const c = Math.round(USES[arg].cost * (arg === p.orig ? .4 : 1)); if (spend(c, 'Umbau')) { p.use = arg; p.trouble = null; p.tenants = []; p.staff = USES[arg].need ? 1 : 0; p.stock = USES[arg].dem ? 20 : 0; p.last = null; if (arg === 'wohnen') { p.rent = fairRent(p); p.tenants.push(newTenant(p)); } play('hammer'); ctx.xp(20); D.grow(p.d, USES[arg].hot ? -2 : 1.5); toast(`${USES[arg].i} ${USES[arg].n} eröffnet.`); ctx.propChanged(cur.id); } }
    if (what === 'repair' && spend(repairCost(p), 'Reparaturen')) { p.cond = 100; for (const t of p.tenants) t.mood = Math.min(100, t.mood + 20); D.grow(p.d, 1.5); play('hammer'); play('plank', { delay: .4 }); }
    if (what === 'fit' && spend(fitCost(p), 'Einrichtung')) { p.fit++; for (const t of p.tenants) t.mood = Math.min(100, t.mood + 15); D.grow(p.d, 1); play('wood'); ctx.propChanged(cur.id); }
    if (what === 'lv' && spend(p.base * .35, 'Ausbau')) { p.lv++; if (p.use === 'wohnen' || p.units > 1) p.units += Math.max(1, Math.round(p.units * .3)); D.grow(p.d, 2); play('hammer'); ctx.propChanged(cur.id); }
    if (what === 'rent') p.rent = clamp(p.rent + i * 5, 5, 9999);
    if (what === 'kick') { const t = p.tenants.splice(i, 1)[0]; if (!t) return; D.respect(p.d, t.late ? -1 : -4); if (Math.random() < .3) { p.cond = Math.max(10, p.cond - 12); toast(`🚪 ${t.n} hat zum Abschied die Tür eingetreten.`); } else toast(`🚪 ${t.n} ist ausgezogen.`); }
    if (what === 'warn') { const t = p.tenants[i]; if (Math.random() < TRAITS[t.t].pay * .75) { book('Mieten', p.rent * t.late); toast(`📄 ${t.n} hat nachgezahlt.`); t.late = 0; } else toast(`📄 ${t.n}: „Post? Welche Post?“`); t.mood -= 8; }
    if (what === 'talk') { const t = p.tenants[i]; if (Math.random() < .8) { book('Mieten', p.rent * t.late); t.late = 0; t.mood -= 30; toast(`🤜 ${t.n} hat plötzlich doch Geld.`); D.respect(p.d, -3); } else { ctx.misdeed(2); t.mood -= 25; toast('📣 Der Mieter schreit das ganze Haus zusammen!'); } }
    if (what === 'mercy') { const t = p.tenants[i]; t.late = 0; t.mood = Math.min(100, t.mood + 35); D.respect(p.d, 4); toast(`🤝 ${t.n} hat Tränen in den Augen.`); }
    if (what === 'hire') { p.staff++; toast(`🧑‍🍳 ${pick(FIRST)} fängt an.`); } if (what === 'fire' && p.staff) p.staff--;
    if (what === 'stock' && spend(50 * u.buy, 'Ware')) p.stock += 50; if (what === 'auto') p.auto = !p.auto; if (what === 'prices') p.prices = i;
    if (what === 'ware') { for (let k = 0; k < p.ware; k++) { const g = pick(Object.keys(DRUGS)); s.inv[g] = (s.inv[g] || 0) + 1; } s.stats.brewed = (s.stats.brewed || 0) + 1; toast(`⚗️ ${p.ware} Portionen eingepackt.`); p.ware = 0; play('plastic'); }
    if (what === 'tint') { if (spend(25, 'Farbe')) { p.tint = TINT[i]; ctx.propChanged(cur.id); } }
    if (what === 'solve') { if (Math.random() < .65) { p.trouble = null; ctx.xp(10); toast('😌 Geklärt.'); } else { p.cond = Math.max(5, p.cond - 10); toast('💥 Das ging nach hinten los.'); } } if (what === 'payoff' && spend(p.trouble.c, 'Ärger')) p.trouble = null;
    if (what === 'sell') { const v = Math.round(worth(p) * .93); book('Häuser', v); const id = cur.id; delete props()[id]; play('coin'); toast(`🏷️ Verkauft für ${euro(v)}`); ctx.propSold(id); ctx.propChanged(id); return ctx.closeMenu(); }
    ctx.save(); show(cur.id);
  }

  // ---------- ein Tag vergeht ----------
  function day() {
    for (const p of Object.values(props())) {
      const u = USES[p.use], f = D.worth(p.d); if (!u) continue; p.cond = Math.max(4, p.cond - rnd(.1, .5));
      if (p.use === 'wohnen') {
        for (const t of [...p.tenants]) { const q = TRAITS[t.t]; t.mood += (p.cond > 60 ? 1 : -2.5) + (p.rent > fairRent(p) * 1.25 ? -2.5 : .5) + p.fit * .3; t.mood = clamp(t.mood, 0, 100); if (Math.random() < q.dirt * .16) { p.cond = Math.max(5, p.cond - rnd(6, 16)); toast(`🔧 ${p.name}: ${t.n} hat ${pick(['das Klo verstopft', 'eine Wand eingerissen', 'ein Fenster zerlegt', 'die Küche abgefackelt', 'den Boden geflutet'])}.`); } if (Math.random() < q.nag * .1) addTrouble(p, `${t.n} beschwert sich`, pick(['Die Heizung pfeift nachts die Nationalhymne.', 'Im Keller wohnt ein Waschbär.', 'Der Nachbar atmet zu laut.', 'Das Wasser schmeckt nach Dosenbier.']), 20 + p.units * 6); if (t.mood < 8) { p.tenants.splice(p.tenants.indexOf(t), 1); toast(`📦 ${t.n} hat die Nase voll und zieht aus.`); } }
        if (p.tenants.length < p.units && p.rent < fairRent(p) * 1.6 && Math.random() < .22 + D.bloom(p.d) / 220 - Math.max(0, p.rent / fairRent(p) - 1) * .4) { const t = newTenant(p); p.tenants.push(t); toast(`🔑 ${t.n} zieht ein: ${p.name}`); }
      } else if (u.dem) {
        const cw = [0, 1.35, 1, .6][p.prices], power = p.staff ? Math.min(1.25, .35 + .65 * p.staff / u.need) : 0; const want = Math.round(u.dem * (.45 + f * .38) * cw * power * (.5 + p.cond / 200) * (.75 + p.fit * .2) * (1 + D.ruf(p.d) / 260) * ctx.trade() * (1 + ((p.lv || 1) - 1) * .3) * rnd(.8, 1.2));
        if (p.auto && p.stock < want && S().money > want * u.buy) { const n = Math.max(40, want * 2 - p.stock); book('Ware', -n * u.buy); p.stock += n; } const c = Math.min(p.stock, want), g = Math.round(c * u.sell * [0, .78, 1, 1.4][p.prices]); p.stock -= c; p.last = { c, g }; if (g) book('Läden', g); if (want > c + 8 && !p.stock) toast(`📦 ${p.name}: Die Regale sind leer.`);
        if (Math.random() < .035) addTrouble(p, ...pick([['Eine Gang verlangt Schutzgeld', 'Sie kommen wieder.', 60 * f], ['Das Personal streikt', 'Mehr Lohn oder mehr Kaffee.', 40 * p.staff], ['Das Amt hat was gefunden', 'Eine Maus mit Mietvertrag.', 80], ['Schlägerei im Laden', 'Zwei Stühle, eine Meinung.', 50]]));
      } else if (p.use === 'labor' && p.staff) p.ware = Math.min(40, (p.ware || 0) + p.staff * 3 * p.fit);
      if (u.hot && Math.random() < .011 * u.hot * (2.2 - laws(p.d).police) && !ctx.bought('polizei')) { if (p.use === 'labor') { p.ware = 0; p.staff = 0; } const c = Math.round(120 * u.hot * f); book('Einbruch', -c); D.grow(p.d, -2); toast(`🥷 Einbruch bei ${p.name}! ${euro(c)} Schaden.`); }
      if (p.cond < 25) D.grow(p.d, -.4); else if (p.cond > 85) D.grow(p.d, .25);
    }
  }
  // ---------- Monatsende ----------
  function month(t) {
    const s = S(), n = when(t - 5), notes = []; let rent = 0;
    for (const p of Object.values(props())) {
      if (p.use === 'wohnen') for (const q of p.tenants) { q.m++; if (Math.random() < TRAITS[q.t].pay * (p.rent > fairRent(p) * 1.3 ? .8 : 1)) { const due = p.rent * (1 + q.late); rent += due; q.late = 0; } else { q.late++; notes.push(`⏰ ${q.n} (${p.name}) hat nicht gezahlt.`); if (q.late > 3) { p.tenants.splice(p.tenants.indexOf(q), 1); notes.push(`🌙 ${q.n} ist nachts verschwunden.`); } } }
      if (p.staff) book('Löhne', -Math.round(p.staff * wage() * (p.use === 'labor' ? 1.5 : 1))); book('Strom & Wasser', -(8 + p.units * 4 + (p.staff || 0) * 3));
    }
    if (ctx.bought('richter')) for (const p of Object.values(props())) if (p.use === 'wohnen') for (const q of p.tenants) if (q.late) { rent += p.rent * q.late; q.late = 0; notes.push(`⚖️ ${q.n} muss nachzahlen. Der Richter lässt grüßen.`); }
    if (rent) book('Mieten', rent); book('Stellplatz & Strom', -38); ctx.monthly(book, notes);
    if (s.loan) { const r = Math.min(s.loan.rate, s.loan.left); if (s.money >= r) { book('Kreditrate', -r); s.loan.left -= r; if (s.loan.left <= 0) { s.loan = null; notes.push('🏦 Kredit abbezahlt!'); } } else { const ids = Object.keys(props()); if (ids.length) { const id = ids.sort((a, b) => worth(props()[a]) - worth(props()[b]))[0]; notes.push(`🏦 Die Bank hat „${props()[id].name}“ gepfändet.`); s.loan.left = Math.max(0, s.loan.left - worth(props()[id])); ctx.propSold(id); delete props()[id]; ctx.propChanged(id); if (!s.loan.left) s.loan = null; } else { s.loan.left = Math.round(s.loan.left * 1.08); notes.push('🏦 Rate verpasst. Das wird teurer.'); } } }
    const earn = ['Mieten', 'Läden', 'Gehalt', 'Firma'].reduce((a, k) => a + (s.fin.in[k] || 0), 0), cost = ['Löhne', 'Ware', 'Strom & Wasser', 'Reparaturen'].reduce((a, k) => a + (s.fin.out[k] || 0), 0), tax = Math.max(0, Math.round((earn - cost) * ctx.taxRate())); if (tax) book('Steuern', -tax);
    const sum = Object.values(s.fin.in).reduce((a, b) => a + b, 0) - Object.values(s.fin.out).reduce((a, b) => a + b, 0); s.report = { t: `${n.monthName}, Jahr ${Math.floor((n.month + 3) / 12) + 1}`, in: s.fin.in, out: s.fin.out, sum, notes: notes.slice(0, 8) }; s.history = [...(s.history || []), Math.round(net())].slice(-24); s.fin = { in: {}, out: {} }; D.month(); ctx.save(); return s.report;
  }
  // Gebäude auf eigenem Land
  function built(id, k, x, z) { props()[id] = newProp({ name: BUILDS[k].n, k, d: dOf({ x, z }), x, z, units: BUILDS[k].units, base: BUILDS[k].p, orig: BUILDS[k].uses[0], cond: 100 }); }
  return { open, show, list, button, day, month, report, bank, book, spend, worth, landPrice, built, net, USES, title, itemName, props, months: MONTHS, len: MONTH };
}
