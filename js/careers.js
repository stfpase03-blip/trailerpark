// Laufbahnen und Macht: Polizei, Politik, Unternehmen, gekaufter Einfluss
import { TOWNS, DISTRICTS, districtAt, townOf, placeName } from './district.js';
import { when } from './calendar.js';
import { GANGS } from './zones.js';
import { DRUGS } from './drugs.js';
import { GOODS } from './goods.js';
import { row, big, chip, chips, card, bar, euro } from './ui.js';
import { play } from './audio.js';
import { pick, rnd, clamp } from './util.js';

export const COPS = [['Anwärter', 70, 0], ['Wachtmeister', 130, 40], ['Kommissar', 210, 110], ['Hauptkommissar', 330, 220], ['Polizeichef', 520, 400]];
const LAW = { tax: ['💶 Steuern', ['niedrig', 'mittel', 'hoch']], police: ['🚓 Polizei', ['kaum da', 'normal', 'überall']], land: ['🏗️ Bauland', ['billig', 'normal', 'teuer']], drugs: ['🌿 Drogen', ['erlaubt', 'geduldet', 'streng']], red: ['💃 Rotlicht', ['verboten', 'erlaubt']] };
const VAL = { tax: [.04, .12, .24], police: [.45, 1, 1.8], land: [.72, 1, 1.35] };
const PAPER = { polizei: ['👮', 'Der Polizeichef', 'Keine Razzien, Fahndung vergeht dreimal so schnell', 180], richter: ['⚖️', 'Der Richter', 'Festnahmen kosten dich nichts mehr', 140], zeitung: ['📰', 'Der Dosenbacher Bote', 'Schreibt nur Gutes: dein Ruf wächst jeden Monat', 120] };

export function makeCareers(ctx) {
  const { toast, npcs, player, P, districts: D, eco } = ctx, S = () => ctx.state(), dist = n => n.obj.position.distanceTo(player.position);
  const cop = () => S().cop, pol = () => S().pol, lawOf = t => (pol().laws[t] ||= { tax: 1, police: 1, land: 1, drugs: 1, red: 1 });
  const laws = t => { const l = lawOf(t); return { tax: VAL.tax[l.tax], police: VAL.police[l.police], land: VAL.land[l.land], drugs: l.drugs, red: l.red }; };
  const bought = k => !!S().bought[k];
  let job = null; // laufender Einsatz

  // ---------- Polizei ----------
  function station() {
    const c = cop(); let h = ''; const w = ctx.getWanted();
    if (!c) h += `<p>„Name? Beruf? Schuhgröße?“</p>` + (w > .5 ? row('💸', 'Fahndung bezahlen', 'Danach bist du wieder sauber', 'job:fine', euro(20 + w * 12), S().money < 20 + w * 12) : '<p>Gegen dich liegt gerade nichts vor.</p>') + big('job:join', '👮 Als Polizist bewerben', w > .5 || S().gang) + (S().gang ? '<p>Mit Gangkluft nehmen sie dich nicht.</p>' : '');
    else {
      const next = COPS[c.rank + 1]; h += `<p><b>${COPS[c.rank][0]}</b> · Gehalt ${euro(COPS[c.rank][1])} im Monat${next ? ` · noch ${Math.max(0, next[2] - c.xp)} Punkte bis ${next[0]}` : ''}</p>` + bar('Verdacht gegen dich', c.heat, '#e8583a') + big('job:duty', c.duty ? '🔴 Dienst beenden' : '🟢 Dienst beginnen');
      h += row('🗄️', 'Akte verschwinden lassen', 'Löscht deine Fahndung. Verdacht +15', 'job:file', 'Schreddern', w <= .2) + row('🎁', 'Asservatenkammer plündern', 'Beschlagnahmte Ware. Verdacht +18', 'job:evidence', 'Zugreifen', c.took === when(S().time).d) + row('🤐', c.cover ? `Du deckst: ${GANGS[c.cover].n}` : 'Eine Gang decken', c.cover ? 'zahlt jeden Monat 160 €. Verdacht steigt' : 'Schmiergeld jeden Monat', 'job:cover', c.cover ? 'Beenden' : 'Auswählen') + (c.rank > 3 ? row('🚓', 'Großeinsatz anordnen', 'Ein Gangrevier wird geräumt', 'job:raid', 'Los') : '') + row('🚪', 'Kündigen', '', 'job:quit', 'Marke abgeben');
    }
    ctx.openMenu('🚓 Polizeiwache', h);
  }
  const point = (min, max) => { const p = player.position, list = ctx.doors(min, max); return list.length ? pick(list) : null; };
  function dispatch() {
    const k = pick(['streife', 'dieb', 'dieb', 'schlaeger', 'laut']), at = point(45, 170); if (!at) return; const n = placeName(at);
    if (k === 'streife') { job = { k, left: 3, at }; toast(`📻 Zentrale: Streife in ${n}. Drei Punkte ablaufen.`); }
    else if (k === 'laut') { job = { k, at, room: at.room }; toast(`📻 Zentrale: Ruhestörung in ${n}. Sprich an der Tür.`); }
    else { job = { k, at, t: 240 }; toast(k === 'dieb' ? `📻 Zentrale: Ladendieb in ${n}!` : `📻 Zentrale: Schlägerei in ${n}!`); }
    ctx.mark({ x: at.x, z: at.z }); play('police_siren', { vol: .15 });
  }
  function gain(v, heat = 0) { const c = cop(); c.xp += v; c.heat = clamp(c.heat + heat, 0, 100); const next = COPS[c.rank + 1]; if (next && c.xp >= next[2]) { c.rank++; toast(`🎖️ Befördert: ${COPS[c.rank][0]}!`); ctx.xp(40); play('coin'); } if (c.heat > 60 && Math.random() * 100 < (c.heat - 50) * .5) caught(); }
  function caught() { toast('🕵️ Die Innere hat dich! Marke weg, Strafe, Schlagzeile.'); eco.book('Strafen', -Math.round(200 + cop().rank * 180)); S().cop = null; job = null; ctx.wanted(5); ctx.dress(); for (const t of Object.keys(TOWNS)) for (const d of TOWNS[t].d) D.respect(d, -8); }
  let dT = 6;
  function police(dt) {
    const c = cop(); if (!c?.duty) { if (job) { job = null; ctx.mark(null); } return; }
    if (!job) { if ((dT -= dt) < 0) { dT = rnd(12, 26); if (!ctx.inside()) dispatch(); } return; }
    const p = player.position, d = Math.hypot(job.at.x - p.x, job.at.z - p.z);
    if (job.k === 'streife' && d < 5) { if (--job.left) { const n = point(35, 130); if (n) { job.at = n; ctx.mark(n); toast(`✅ Noch ${job.left}`); } } else { toast('✅ Streife fertig. Alles ruhig, fast langweilig.'); gain(6); eco.book('Gehalt', 12); job = null; ctx.mark(null); } }
    if (job && ['dieb', 'schlaeger'].includes(job.k)) {
      if (!job.n && d < 55) { const n = ctx.spawnNPC(job.at.x, job.at.z, 'taeter', null, { shades: true, style: 'cap', capColor: '#22242a' }); n.name = pick(['Langfinger-Lars', 'Klau-Klaus', 'Radau-Rudi', 'Faust-Franz']); n.brave = job.k === 'schlaeger'; n.hp = 45; job.n = n; if (n.brave) { n.state = 'fight'; n.target = P; } }
      const n = job.n; if (n) { if (!npcs.includes(n)) { toast('💨 Entwischt.'); job = null; ctx.mark(null); return; } ctx.mark({ x: n.obj.position.x, z: n.obj.position.z }); if (!n.brave && !n.ko) { n.state = 'flee'; n.t = 1; n.pace = 3.5; } if (n.ko || dist(n) < 1.9 && !n.brave) { n.ko = true; n.state = 'ko'; n.t = 30; choice(n); } }
      if (job && (job.t -= dt) < 0) { toast('📻 Zu spät. Der ist weg.'); if (job.n) ctx.removeNPC(job.n); job = null; ctx.mark(null); }
    }
  }
  function choice(n) {
    const bribe = Math.round(rnd(40, 90) * (1 + cop().rank * .4)); job = null; ctx.mark(null); choice.n = n; choice.b = bribe;
    ctx.openMenu(`🚔 ${n.name} geschnappt`, `<p>„Können wir das nicht anders regeln?“</p>` + row('⚖️', 'Abführen', 'Sauber. Bringt Punkte und Ruf', 'job:arrest', 'Mitkommen!') + row('💶', `Schmiergeld nehmen (${euro(bribe)})`, 'Verdacht +10', 'job:bribe', 'Einstecken') + row('🎒', 'Beute selbst behalten', 'Verdacht +7', 'job:loot', 'Behalten') + row('🕊️', 'Laufen lassen', 'Die Gangs merken sich das', 'job:free', 'Hau ab'));
  }

  // ---------- Politik ----------
  function townhall() {
    const t = townOf(districtAt(player.position)), q = pol(), inf = q.inf[t] || 0, off = q.office[t] || 0, now = S().time, el = q.run; let h = `<p><b>${TOWNS[t].n}</b> · dein Amt: <b>${['keins', 'Gemeinderat', 'Bürgermeister'][off]}</b>${q.landrat ? ' · 🎩 Landrat' : ''}</p>` + bar('Beliebtheit', inf);
    const cool = q.talk > now; h += row('🎤', 'Rede halten', 'Versprechen kostet nichts', 'job:speech', cool ? 'später' : 'Los', cool) + row('💌', 'Spenden', '+6 Beliebtheit, dem Viertel geht es besser', 'job:donate', '300 €', S().money < 300) + row('📜', 'Jagdschein', S().license ? 'hast du' : 'Jagen ohne Ärger mit dem Förster', 'job:license', S().license ? '✓' : '120 €', S().license || S().money < 120) + row('🏢', S().firm ? S().firm.n : 'Firma gründen', S().firm ? 'Chefetage öffnen' : 'Bau, Spedition oder Brauerei', 'job:firm', 'Öffnen');
    if (el) h += card(`<p>🗳️ <b>Wahlkampf in ${TOWNS[el.t].n}</b>: ${el.o === 2 ? 'Bürgermeister' : 'Gemeinderat'}. Wahl in ${Math.max(1, Math.ceil((el.at - now) / 1440))} Tag(en).</p>` + bar('Deine Stimmen', el.v) + row('🪧', 'Plakate kleben', '+7', 'job:posters', '150 €', S().money < 150) + row('🌭', 'Freibier und Wurst', '+13', 'job:party', '400 €', S().money < 400) + row('✉️', 'Stimmen kaufen', '+22, kann auffliegen', 'job:votes', '800 €', S().money < 800) + row('🗞️', 'Gegner schlechtmachen', '+9, riskant', 'job:dirt', '200 €', S().money < 200));
    else if (off < 2) h += big('job:run', `🗳️ Kandidieren: ${off ? 'Bürgermeister' : 'Gemeinderat'} · ${off ? '900' : '200'} €`, inf < (off ? 40 : 15) || S().money < (off ? 900 : 200)) + (inf < (off ? 40 : 15) ? `<p>Dafür brauchst du ${off ? 40 : 15} % Beliebtheit.</p>` : '');
    if (off === 2) { const l = lawOf(t); h += `<p><b>📜 Gesetze</b> · Stadtkasse ${euro(q.till[t] || 0)}</p>` + Object.entries(LAW).map(([k, [n, o]]) => `<small>${n}</small>` + chips(o.map((x, i) => chip(`job:law:${k}:${i}`, x, l[k] === i)))).join('') + TOWNS[t].d.filter(d => D.bloom(d) < 92).slice(0, 7).map(d => row('🌻', `${DISTRICTS[d].n} aufhübschen`, `Zustand ${Math.round(D.bloom(d))} %`, 'job:beaut:' + d, '250 € Kasse', (q.till[t] || 0) < 250)).join('') + row('🤑', 'In die Stadtkasse greifen', 'Merkt bestimmt keiner', 'job:steal', 'Zugreifen', !(q.till[t] > 50)); }
    if (off) h += row('🚪', 'Zurücktreten', '', 'job:resign', 'Amt abgeben'); ctx.openMenu('🏛️ Rathaus', h);
  }
  function election() {
    const q = pol(), e = q.run; q.run = null; const rival = rnd(28, 62), win = e.v > rival;
    if (win) { q.office[e.t] = e.o; ctx.xp(120); if (e.o === 2 && Object.keys(TOWNS).every(t => q.office[t] === 2)) { q.landrat = true; toast('🎩 Alle Orte gehören dir: Du bist Landrat!'); } else toast(`🎉 Gewählt! Du bist ${e.o === 2 ? 'Bürgermeister' : 'im Gemeinderat'} von ${TOWNS[e.t].n}.`); play('coin'); } else { q.inf[e.t] = Math.max(0, (q.inf[e.t] || 0) - 8); toast(`📉 Verloren: ${Math.round(e.v)} zu ${Math.round(rival)} Prozent.`); }
  }
  const scandal = p => { if (bought('zeitung') || Math.random() > p) return false; const q = pol(), t = townOf(districtAt(player.position)); q.inf[t] = Math.max(0, (q.inf[t] || 0) - 25); for (const d of TOWNS[t].d) D.respect(d, -10); toast('📰 Skandal! Der Bote hat dich erwischt.'); if (q.office[t] && q.inf[t] < 10) { q.office[t] = 0; q.landrat = false; toast('🪑 Du musst zurücktreten.'); } return true; };

  // ---------- Firma ----------
  const BRANCH = { bau: ['🏗️', 'Bauunternehmen', 'Gebäude kosten dich 15 % weniger'], spedition: ['🚛', 'Spedition', 'Mehr Kunden in allen deinen Läden'], brauerei: ['🍺', 'Brauerei', 'Bier geht immer: höchster Gewinn'] };
  function firm() {
    const f = S().firm; if (!f) return ctx.openMenu('🏢 Firma gründen', '<p>Startkapital 2500 €. Danach zählt der Marktanteil.</p>' + Object.entries(BRANCH).map(([k, b]) => row(...b, 'job:found:' + k, '2500 €', S().money < 2500)).join(''));
    ctx.openMenu(`${BRANCH[f.k][0]} ${f.n}`, `<p>${f.emp} Angestellte · Gewinn zuletzt ${euro(f.last || 0)} im Monat</p>` + bar('Marktanteil', f.share) + row('🧑‍🔧', 'Leute einstellen', 'Mehr Leute schaffen mehr Aufträge', 'job:femp', '180 €', S().money < 180) + row('📣', 'Werbung', 'Marktanteil +4', 'job:fad', '350 €', S().money < 350) + row('💣', 'Konkurrenz sabotieren', '+6, aber die Polizei schaut hin', 'job:fsab', 'Machen') + '<p><b>Konkurrenz</b></p>' + (f.rivals.map((r, i) => row('🏭', r.n, `Marktanteil ${r.s} %`, 'job:fbuy:' + i, euro(r.p), S().money < r.p)).join('') || '<p>Alles deins. Monopol!</p>') + row('🏷️', 'Firma verkaufen', '', 'job:fsell', euro(firmWorth(f))));
  }
  const firmWorth = f => Math.round(1200 + f.share * 160 + f.emp * 60);

  // ---------- Einfluss kaufen ----------
  function influence() { ctx.openMenu('🤫 Einfluss kaufen', '<p>Kostet jeden Monat. Kann jederzeit auffliegen.</p>' + Object.entries(PAPER).map(([k, [i, n, d, c]]) => row(i, n, d, 'job:buy:' + k, bought(k) ? 'Aufhören' : `${c} €`, !bought(k) && S().money < c)).join('')); }

  function button(a) {
    const [what, x, y] = a, s = S(), c = cop(), q = pol(), t = townOf(districtAt(player.position)), pay = (v, k) => eco.spend(v, k), add = (tt, v) => q.inf[tt] = clamp((q.inf[tt] || 0) + v, 0, 100), more = v => q.run && (q.run.v = clamp(q.run.v + v * rnd(.7, 1.2), 0, 95));
    if (what === 'influence') return influence(); if (what === 'firm') return firm(); if (what === 'station') return station();
    if (what === 'fine' && pay(20 + ctx.getWanted() * 12, 'Strafen')) { ctx.clearWanted(); return station(); }
    if (what === 'join') { s.cop = { rank: 0, xp: 0, heat: 0, duty: false }; ctx.xp(30); toast('👮 Willkommen im Dienst. Marke nicht verlieren.'); return station(); }
    if (what === 'duty') { c.duty = !c.duty; dT = 4; ctx.dress(); toast(c.duty ? '🟢 Du bist im Dienst. Gleich meldet sich die Zentrale.' : '🔴 Feierabend.'); return ctx.closeMenu(); }
    if (what === 'file') { ctx.clearWanted(); toast('🗄️ Welche Akte?'); gain(0, 15); return s.cop ? station() : ctx.closeMenu(); }
    if (what === 'evidence') { c.took = when(s.time).d; for (let i = 0; i < 5; i++) { const k = pick(Object.keys(DRUGS)); s.inv[k] = (s.inv[k] || 0) + 1; } const g = pick(Object.keys(GOODS)); s.goods[g] = (s.goods[g] || 0) + 1; toast('🎁 Fünf Portionen und etwas Glitzer.'); gain(0, 18); return s.cop ? station() : ctx.closeMenu(); }
    if (what === 'cover') { if (c.cover) { c.cover = null; return station(); } return ctx.openMenu('🤐 Wen willst du decken?', Object.entries(GANGS).filter(([k]) => k !== 'mine').map(([k, g]) => row(g.i, g.n, '160 € im Monat, sie lassen dich in Ruhe', 'job:coverg:' + k, 'Abmachung')).join('')); }
    if (what === 'coverg') { c.cover = x; s.peace[x] = 1e12; toast(`${GANGS[x].i} Abgemacht.`); return station(); } if (what === 'raid') { ctx.closeMenu(); return ctx.gangs.raid(); }
    if (what === 'quit') { s.cop = null; ctx.dress(); return station(); }
    if (['arrest', 'bribe', 'loot', 'free'].includes(what) && choice.n) { const n = choice.n, d = districtAt(player.position); choice.n = null; if (what === 'arrest') { gain(14, -3); eco.book('Gehalt', 25); D.respect(d, 4); D.grow(d, 1.2); toast('⚖️ Abgeführt. +14 Punkte'); } if (what === 'bribe') { eco.book('Schmiergeld', choice.b); gain(2, 10); toast(`💶 ${euro(choice.b)}`); } if (what === 'loot') { const g = pick(Object.keys(GOODS)); s.goods[g] = (s.goods[g] || 0) + 1; gain(3, 7); toast(`${GOODS[g].i} ${GOODS[g].n}`); } if (what === 'free') { for (const k of Object.keys(GANGS)) s.peace[k] = Math.max(s.peace[k] || 0, s.time + 1440); toast('🕊️ Die Straße merkt sich das: ein Tag Ruhe vor den Gangs.'); gain(1, 3); } if (npcs.includes(n)) ctx.removeNPC(n); return ctx.closeMenu(); }
    if (what === 'speech') { q.talk = s.time + 300; const ok = Math.random() < .72; add(t, ok ? rnd(4, 8) : -3); more(ok ? 5 : -3); ctx.skip(60); toast(ok ? '👏 „Freibier für alle!“ Die Leute jubeln.' : '🍅 Eine Tomate trifft dich.'); }
    if (what === 'donate' && pay(300, 'Spenden')) { add(t, 6); more(4); D.grow(districtAt(player.position), 3); D.respect(districtAt(player.position), 6); }
    if (what === 'license' && pay(120, 'Gebühren')) { s.license = true; toast('📜 Waidmannsheil!'); }
    if (what === 'run') { const o = (q.office[t] || 0) + 1; if (pay(o === 2 ? 900 : 200, 'Wahlkampf')) { q.run = { t, o, v: (q.inf[t] || 0) * .55 + 8, at: s.time + 1440 * 2 }; toast('🗳️ Wahlkampf läuft! Wahl in zwei Tagen.'); } }
    if (what === 'posters' && pay(150, 'Wahlkampf')) more(7); if (what === 'party' && pay(400, 'Wahlkampf')) more(13); if (what === 'votes' && pay(800, 'Schmiergeld')) { more(22); if (scandal(.25)) q.run && (q.run.v *= .6); } if (what === 'dirt' && pay(200, 'Schmiergeld')) { more(9); scandal(.18); }
    if (what === 'law') { lawOf(t)[x] = +y; toast('📜 Beschlossen und verkündet.'); if (x === 'tax') for (const d of TOWNS[t].d) D.respect(d, [4, 0, -6][y]); }
    if (what === 'beaut' && q.till[t] >= 250) { q.till[t] -= 250; D.grow(x, 9, 'Stadt'); add(t, 2); toast(`🌻 ${DISTRICTS[x].n} bekommt Blumen, Farbe und Laternen.`); }
    if (what === 'steal') { const v = Math.round(q.till[t] * .6); q.till[t] -= v; eco.book('Stadtkasse', v); toast(`🤑 ${euro(v)} „Reisekosten“`); scandal(.35); }
    if (what === 'resign') { q.office[t] = 0; q.landrat = false; }
    if (['speech', 'donate', 'license', 'run', 'posters', 'party', 'votes', 'dirt', 'law', 'beaut', 'steal', 'resign'].includes(what)) { ctx.save(); return townhall(); }
    const f = s.firm;
    if (what === 'found' && pay(2500, 'Firma')) { s.firm = { k: x, n: { bau: 'Pfusch & Partner Bau', spedition: 'Rumpel Logistik', brauerei: 'Dosenbräu' }[x], emp: 3, share: 9, rivals: [{ n: 'Klotz & Söhne', s: 18, p: 5200 }, { n: 'MegaCorp', s: 41, p: 24000 }, { n: 'Onkel Willis Kram', s: 9, p: 2600 }] }; ctx.xp(80); toast('🏢 Gegründet! Die Visitenkarten sind schon falsch gedruckt.'); return firm(); }
    if (what === 'femp' && pay(180, 'Firma')) { f.emp++; f.share = Math.min(100, f.share + 1.2); return firm(); } if (what === 'fad' && pay(350, 'Firma')) { f.share = Math.min(100, f.share + 4); return firm(); } if (what === 'fsab') { f.share = Math.min(100, f.share + 6); ctx.wanted(Math.random() < .45 ? 4.5 : 1); return firm(); }
    if (what === 'fbuy' && pay(f.rivals[+x].p, 'Firma')) { const r = f.rivals.splice(+x, 1)[0]; f.share = Math.min(100, f.share + r.s); f.emp += 4; ctx.xp(60); toast(`🤝 ${r.n} geschluckt.`); return firm(); } if (what === 'fsell') { eco.book('Firma', firmWorth(f)); s.firm = null; return firm(); }
    if (what === 'buy') { if (bought(x)) delete s.bought[x]; else if (pay(PAPER[x][3], 'Schmiergeld')) { s.bought[x] = 1; toast(`${PAPER[x][0]} Man versteht sich.`); } return influence(); }
  }
  // Monatsende: Gehälter, Firma, Schmiergelder, Stadtkassen, Folgen der Gesetze
  function monthly(book, notes) {
    const s = S(), q = pol(), c = cop(); if (c) { book('Gehalt', COPS[c.rank][1]); if (c.cover) { book('Schmiergeld', 160); c.heat = clamp(c.heat + 9, 0, 100); } c.heat = Math.max(0, c.heat - 6); }
    for (const t of Object.keys(TOWNS)) { const l = lawOf(t), o = q.office[t]; if (o) book('Gehalt', o === 2 ? 380 : 130); if (o === 2) { q.till[t] = Math.round((q.till[t] || 0) + 260 + VAL.tax[l.tax] * 2600); for (const d of TOWNS[t].d) D.grow(d, [2.5, .5, -2][l.tax] + [-2, 0, 1.5][l.police]); q.inf[t] = clamp((q.inf[t] || 0) + [4, 0, -7][l.tax] - 1, 0, 100); } }
    if (q.landrat) book('Gehalt', 900);
    const f = s.firm; if (f) { const g = Math.round(f.share * ({ bau: 19, spedition: 17, brauerei: 24 }[f.k]) * Math.min(1, .4 + f.emp / (4 + f.share / 6)) - f.emp * 45); f.last = g; book('Firma', g); f.share = Math.max(3, f.share - rnd(0, 1.8) * (f.rivals.length ? 1 : 0)); }
    for (const k of Object.keys(s.bought)) { if (s.money < PAPER[k][3]) { delete s.bought[k]; notes.push(`${PAPER[k][0]} ${PAPER[k][1]} will nichts mehr von dir wissen.`); continue; } book('Schmiergeld', -PAPER[k][3]); if (Math.random() < .07) { delete s.bought[k]; notes.push('📰 Eine Bestechung ist aufgeflogen!'); ctx.wanted(3); for (const d of Object.keys(DISTRICTS)) D.respect(d, -4); } }
    if (bought('zeitung')) for (const d of Object.keys(DISTRICTS)) D.respect(d, 4);
  }
  function update(dt) { police(dt); const q = pol(); if (q.run && S().time >= q.run.at) election(); }
  return { station, townhall, firm, influence, button, monthly, update, laws, bought, job: () => job, mayor: d => pol().office[townOf(d)] === 2, trade: () => S().firm ? 1 + S().firm.share / (S().firm.k === 'spedition' ? 170 : 340) : 1, discount: () => S().firm?.k === 'bau' ? .85 : 1, taxRate: () => { const h = townOf('park'); return laws(h).tax; }, doorTalk(room) { if (job?.k === 'laut' && job.room?.id === room.id) { job = null; ctx.mark(null); gain(5); D.respect(districtAt(player.position), 2); toast('🚪 „Ja, ja, wir machen leiser.“ +5 Punkte'); return true; } return false; } };
}
