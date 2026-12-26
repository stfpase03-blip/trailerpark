// Gangs: Reviere, Frieden, Angriffe, eigene Gang übernimmt Gebiete
import { turf, turfs, gangOf } from './layout.js';
import { GANGS, UNIFORM } from './zones.js';
import { districtOf, DISTRICTS } from './district.js';
import { row, big, card, euro } from './ui.js';
import { play } from './audio.js';
import { pick, rnd } from './util.js';
const chunk = p => [Math.floor(p.x / 64), Math.floor(p.z / 64)];
export function makeGangs(ctx) {
  const { toast, npcs, player, P, districts: D, eco } = ctx, S = () => ctx.state(); let war = null;
  GANGS.mine = { n: 'Deine Leute', i: '⭐', color: '#2f6fd0', accent: '#ffffff', drugs: ['tuete', 'schnaps'], rival: 'none' };
  const sync = () => { turf.clear(); for (const [k, g] of Object.entries(S().turf)) turf.set(k, g); GANGS.mine.n = S().crewName; GANGS.mine.color = S().crewColor; UNIFORM.mine = { tank: false, stain: false, stripes: true, shorts: false, shades: true, beard: false, shirt: S().crewColor, pants: '#1d1f26', shoe: '#f2f2f2', style: 'cap', capColor: S().crewColor }; };
  const peace = g => (S().peace[g] || 0) > S().time || S().gang?.id === g;
  const count = g => Object.values(turfs()).filter(x => x === g).length;
  function menu() {
    const s = S(), k = chunk(player.position).join(','), g = gangOf(...chunk(player.position)); let h = `<p>⭐ ${s.crewName}: <b>${count('mine')} Gebiete</b>, ${s.crew.length} Leute</p>`;
    if (g && g !== 'mine' && g !== s.gang?.id) h += card(row(GANGS[g].i, `Hier herrschen: ${GANGS[g].n}`, s.crew.length ? 'Schlag alle nieder, dann gehört das Gebiet dir' : 'Erst Leute anheuern (💼), dann angreifen', 'gang:attack', war ? 'läuft' : 'Angreifen', !!war || !s.crew.length));
    if (g === 'mine') h += card(row('🛡️', 'Dein Gebiet', s.squeeze ? 'Du presst die Leute aus' : 'Du beschützt die Leute', 'gang:mode', s.squeeze ? 'Beschützen' : 'Auspressen')); if (!g) { const kind = districtOf(...chunk(player.position)); if (kind !== 'land') h += card(row('🚩', 'Freies Gebiet beanspruchen', DISTRICTS[kind].n, 'gang:claim', '120 €', !s.crew.length || s.money < 120)); }
    h += Object.entries(GANGS).filter(([id]) => id !== 'mine').map(([id, q]) => row(q.i, q.n, `${count(id)} Gebiete · ${s.gang?.id === id ? 'deine Gang' : peace(id) ? 'Waffenruhe' : 'keine Abmachung'}`, 'gang:peace:' + id, peace(id) ? '✓' : euro(150 + count(id) * 12), peace(id) || s.money < 150 + count(id) * 12)).join('') + '<p>Eine Abmachung hält einen Monat. Beitreten kannst du beim Boss im Hauptquartier (🏴 auf der Karte).</p>'; ctx.openMenu('🏴 Gangs und Gebiete', h); void k;
  }
  function send(g, n, target = P) { const p = player.position; for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), q = ctx.spawnNPC(p.x + Math.cos(a) * 14, p.z + Math.sin(a) * 14, 'gang', null, { ...UNIFORM[g], uniform: true }); q.gang = g; q.brave = true; q.hp = rnd(50, 80); q.state = 'fight'; q.target = target; q.raider = true; } }
  function button(a) {
    const [what, x] = a, s = S(), c = chunk(player.position), key = c.join(','), g = gangOf(...c);
    if (what === 'menu') return menu(); if (what === 'peace') { const v = 150 + count(x) * 12; if (eco.spend(v, 'Schmiergeld')) { s.peace[x] = s.time + 14400; delete s.grudge?.[x]; toast(`${GANGS[x].i} Abgemacht. Einen Monat Ruhe.`); } return menu(); }
    if (what === 'claim' && eco.spend(120, 'Gang')) { s.turf[key] = 'mine'; sync(); ctx.redraw(...c); ctx.xp(20); toast('🚩 Das Gebiet gehört dir.'); return menu(); } if (what === 'mode') { s.squeeze = !s.squeeze; return menu(); }
    if (what === 'attack' && g && !war) { ctx.closeMenu(); delete s.peace[g]; const hq = ctx.kind(...c) === 'hq', n = hq ? 6 : 4; send(g, n); war = { g, key, c, n, t: 150 }; toast(`⚔️ Kampf um das Gebiet! ${n} Gegner.`); for (const m of npcs) if (m.role === 'crew') { const f = npcs.find(q => q.raider && !q.ko); if (f) { m.state = 'fight'; m.target = f; } } play('laugh', { vol: .4 }); }
  }
  let t = 0;
  function update(dt) {
    if ((t -= dt) > 0) return; t = .7; const c = chunk(player.position);
    if (war) { const left = npcs.filter(n => n.raider && n.gang === war.g && !n.ko).length; war.t -= .7; if (!left) { S().turf[war.key] = 'mine'; sync(); ctx.redraw(...war.c); ctx.xp(60); D.grow(districtOf(...war.c), -2); toast('🏴 Gewonnen! Das Gebiet gehört jetzt dir.'); play('coin'); war = null; } else if (P.ko || war.t < 0 || Math.hypot(c[0] - war.c[0], c[1] - war.c[1]) > 2) { toast('🏳️ Angriff gescheitert.'); war = null; } return; }
    // ab und zu holt sich eine Gang ihr Gebiet zurück
    if (gangOf(...c) === 'mine' && !S().bought.polizei && Math.random() < .0035) { const foes = Object.keys(UNIFORM).filter(g => g !== 'mine' && !peace(g)); if (foes.length) { const g = pick(foes); toast(`${GANGS[g].i} Die ${GANGS[g].n} greifen dein Gebiet an!`); send(g, 2 + (Math.random() * 2 | 0)); } }
  }
  function monthly(book, notes) { const s = S(), mine = Object.entries(turfs()).filter(([, g]) => g === 'mine'); if (!mine.length) return; let v = 0; for (const [k] of mine) { const d = districtOf(...k.split(',').map(Number)); v += Math.round(22 * DISTRICTS[d].f * (s.squeeze ? 1.9 : 1)); D.grow(d, s.squeeze ? -1.6 : .5); if (!s.squeeze) D.respect(d, 1); } book('Gebiete', v); if (s.crew.length < Math.ceil(mine.length / 5) && Math.random() < .5) { const [k] = pick(mine); delete s.turf[k]; s.turf[k] = pick(['geier', 'kartell', 'ratten', 'zahn']); sync(); notes.push('🏴 Zu wenig Leute: Du hast ein Gebiet verloren.'); } }
  function raid() { const c = chunk(player.position), g = gangOf(...c); if (!g || g === 'mine') return toast('Hier ist kein Gangrevier.'); S().turf[c.join(',')] = null; sync(); ctx.redraw(...c); D.grow(districtOf(...c), 6); toast(`🚓 Geräumt. Die ${GANGS[g].n} sind hier raus.`); }
  return { menu, button, update, monthly, peace, send, sync, raid, war: () => war };
}
