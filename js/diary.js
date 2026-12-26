// Dein Kalender: Verabredungen annehmen, hinfahren, pünktlich sein. Dazu alles, was sonst fest ansteht
import { when, MONTH } from './calendar.js';
import { nearest } from './route.js';
import { home } from './saga.js';
import { districtAt, placeName } from './district.js';
import { GANGS } from './zones.js';
import { DRUGS } from './drugs.js';
import { row, card, chip, chips, euro } from './ui.js';
import { play } from './audio.js';
import { pick, rnd } from './util.js';
const DAY = 1440, EARLY = 40, LATE = 70;
const clock = t => { const w = when(t); return w.clock; };

export function makeDiary(ctx) {
  const { toast, player, eco, districts: D } = ctx, S = () => ctx.state(), pos = () => player.position; let T = 1, wait = 60;
  const spot = kind => nearest(kind, pos()), door = () => { const l = ctx.doors(40, 170); return l.length ? pick(l) : null; };
  // Was gerade zu deinem Leben passt
  function ideas() {
    const s = S(), out = [{ n: 'Grillen bei Onkel Ralle', d: 'Er hat Würstchen. Vermutlich auch Gäste.', at: home('ralle'), h: [17, 20], k: 'grill' }, { n: 'Vorsorge im Krankenhaus', d: 'Einmal durchchecken lassen, gratis', at: spot('klinik'), h: [9, 16], k: 'arzt' }];
    const w = door(); if (w) out.push({ n: 'Umzugshelfer gesucht', d: 'Zwei Stunden schleppen, bar auf die Hand', at: { x: w.x, z: w.z }, h: [8, 18], k: 'umzug', pay: Math.round(rnd(45, 80)) }, { n: 'Klavierkonzert der Nachbarin', d: 'Hebt deinen Ruf in der Gegend', at: { x: w.x, z: w.z }, h: [16, 20], k: 'konzert' });
    const ps = Object.values(s.props); if (ps.length) { const p = pick(ps); if (p.tenants?.length) out.push({ n: `Mietertreffen: ${p.name}`, d: 'Kaffee, Kuchen, Beschwerden', at: { x: p.x, z: p.z }, h: [15, 19], k: 'mieter' }, { n: `Mietertreffen: ${p.name}`, d: 'Kaffee, Kuchen, Beschwerden', at: { x: p.x, z: p.z }, h: [15, 19], k: 'mieter' }); else out.push({ n: `Großeinkauf für ${p.name}`, d: 'Ein Lieferant gibt Rabatt, wenn du selbst kommst', at: { x: p.x, z: p.z }, h: [8, 12], k: 'ware' }); }
    if (s.cop) out.push({ n: 'Dienstbesprechung', d: 'Kaffee schlecht, Punkte gut', at: spot('police'), h: [8, 11], k: 'dienst' }); if (Object.values(s.pol.office || {}).some(Boolean) || s.pol.run) out.push({ n: 'Bürgersprechstunde', d: 'Zuhören, nicken, gewählt werden', at: spot('rathaus'), h: [10, 16], k: 'buerger' });
    if (s.firm) out.push({ n: `Kundentermin für ${s.firm.n}`, d: 'Bringt Aufträge und Marktanteil', at: w ? { x: w.x, z: w.z } : spot('rathaus'), h: [9, 17], k: 'kunde' }); if (s.crew.length || s.gang) out.push({ n: 'Treffen mit einem Lieferanten', d: 'Kofferraum auf, keine Fragen', at: w ? { x: w.x, z: w.z } : home('kalle'), h: [21, 23], k: 'dealer' });
    return out.filter(q => q.at);
  }
  function invite() {
    const s = S(), q = pick(ideas()); if (!q || s.dates.some(o => o.k === q.k) || s.dates.length > 3) return; const today = Math.floor(s.time / DAY) * DAY; let t = today + Math.round(rnd(q.h[0], q.h[1])) * 60; if (t < s.time + 150) t += DAY;
    s.dates.push({ n: q.n, d: q.d, k: q.k, pay: q.pay || 0, x: Math.round(q.at.x), z: Math.round(q.at.z), t, ok: false }); play('phone', { vol: .5 }); toast(`📅 Neue Einladung: ${q.n}. Schau ins 📱.`);
  }
  function done(q) {
    const s = S(), d = districtAt(pos()), add = ctx.add; play('coin');
    const text = { grill: () => { add('food', 45); add('fun', 30); add('drink', 20); return 'Vier Würstchen und eine Geschichte, die keiner glaubt.'; }, arzt: () => { s.hp = 100; return '„Rauchen Sie?“ – „Nein.“ – „Lügen Sie?“ Alles in Ordnung.'; }, umzug: () => { ctx.skip(120); s.energy = Math.max(4, s.energy - 18); eco.book('Gehalt', q.pay); return `Alles oben. +${euro(q.pay)}`; }, konzert: () => { D.respect(d, 8); add('fun', 8); return 'Falsch, aber laut. Die Nachbarn mögen dich jetzt.'; },
      mieter: () => { for (const p of Object.values(s.props)) if (Math.hypot(p.x - q.x, p.z - q.z) < 3) { p.trouble = null; for (const t of p.tenants) t.mood = Math.min(100, t.mood + 30); } D.respect(d, 4); return 'Der Kuchen war gut. Alle Beschwerden vom Tisch.'; }, ware: () => { for (const p of Object.values(s.props)) if (Math.hypot(p.x - q.x, p.z - q.z) < 3) p.stock = (p.stock || 0) + 40; return '40 Portionen Ware geschenkt.'; },
      dienst: () => { if (s.cop) { s.cop.xp += 12; s.cop.heat = Math.max(0, s.cop.heat - 10); } return '+12 Punkte, der Chef hat dich gesehen.'; }, buerger: () => { const t = ctx.town(pos()); s.pol.inf[t] = Math.min(100, (s.pol.inf[t] || 0) + 7); if (s.pol.run) s.pol.run.v = Math.min(95, s.pol.run.v + 6); return 'Drei Hände geschüttelt, zwei davon sauber.'; }, kunde: () => { if (s.firm) s.firm.share = Math.min(100, s.firm.share + 4); eco.book('Firma', 180); return `Vertrag unterschrieben: +${euro(180)}`; },
      dealer: () => { for (let i = 0; i < 6; i++) { const k = pick(Object.keys(DRUGS)); s.inv[k] = (s.inv[k] || 0) + 1; } if (Math.random() < .15) ctx.wanted(3); return 'Sechs Portionen, Kennenlernpreis: null.'; } }[q.k]();
    ctx.xp(18); toast(`✅ ${q.n}: ${text}`); ctx.save();
  }
  function update(dt) {
    if ((T -= dt) > 0) return; T = .6; const s = S(); s.dates ||= []; if ((wait -= .6) < 0) { wait = rnd(110, 260); if (!ctx.inside() && when(s.time).h > 7 && when(s.time).h < 21) invite(); }
    for (const q of [...s.dates]) {
      const gone = () => s.dates.splice(s.dates.indexOf(q), 1); if (!q.ok) { if (s.time > q.t - 30) gone(); continue; }
      if (s.time > q.t + LATE) { gone(); D.respect(districtAt(q), -3); toast(`📅 Verpasst: ${q.n}. Das spricht sich rum.`); continue; } if (!q.hint && s.time > q.t - 90) { q.hint = 1; play('phone', { vol: .4 }); toast(`⏰ ${clock(q.t)}: ${q.n}. Navi im 📱 unter Kalender.`); }
      if (s.time > q.t - EARLY && Math.hypot(pos().x - q.x, pos().z - q.z) < 11) { gone(); done(q); }
    }
  }
  function menu() {
    const s = S(), n = when(s.time), day = t => { const d = Math.floor(t / DAY) - Math.floor(s.time / DAY); return d < 1 ? 'heute' : d === 1 ? 'morgen' : `in ${d} Tagen`; }; s.dates ||= [];
    const fix = [[(Math.floor(s.time / DAY) + MONTH - n.dom + 1) * DAY, '📊', 'Monatsende', 'Mieten, Löhne, Steuern und Raten']]; if (s.pol.run) fix.push([s.pol.run.at, '🗳️', 'Wahltag', 'Vorher noch Plakate kleben']); if (s.hostage?.asked) fix.push([s.hostage.asked, '💼', 'Geldübergabe', s.hostage.name]); for (const [g, t] of Object.entries(s.peace)) if (t > s.time && t < s.time + DAY * 40 && GANGS[g]) fix.push([t, GANGS[g].i, `Waffenruhe mit ${GANGS[g].n} endet`, 'Danach wird es wieder ungemütlich']);
    const open = s.dates.map((q, i) => [q, i]).filter(([q]) => !q.ok), mine = s.dates.map((q, i) => [q, i]).filter(([q]) => q.ok).sort((a, b) => a[0].t - b[0].t);
    ctx.openMenu('📅 Kalender', `<p>${n.dayName}, ${n.dom}. ${n.monthName} · <b>${n.clock}</b></p>` + open.map(([q, i]) => card(`<div class="row"><span class="ico">💌</span><span class="grow"><b>${q.n}</b><small>${q.d}<br>${day(q.t)} ${clock(q.t)} · ${placeName(q)}</small></span></div>` + chips([chip('date:yes:' + i, '👍 Zusagen'), chip('date:no:' + i, '👎 Absagen')]))).join('') +
      '<p><b>Deine Termine</b></p>' + (mine.map(([q, i]) => row('📍', q.n, `${day(q.t)} ${clock(q.t)} · ${placeName(q)}`, 'date:go:' + i, 'Navi')).join('') || '<p>Noch nichts vor. Einladungen kommen von allein aufs Handy.</p>') + '<p><b>Steht fest</b></p>' + fix.sort((a, b) => a[0] - b[0]).map(([t, i, a, b]) => `<div class="row"><span class="ico">${i}</span><span class="grow"><b>${a}</b><small>${b}</small></span><b>${day(t)}</b></div>`).join(''));
  }
  function button([what, i]) { if (what === 'menu') return menu(); const s = S(), q = s.dates?.[+i]; if (what === 'yes' && q) { q.ok = true; toast(`📅 Zugesagt: ${when(q.t).dayName} ${clock(q.t)}`); } if (what === 'no' && q) s.dates.splice(+i, 1); if (what === 'go' && q) return ctx.route({ x: q.x, z: q.z }); menu(); }
  return { menu, button, update, invite };
}
