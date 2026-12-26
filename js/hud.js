// Zurückhaltendes HUD: Werte erscheinen nur, wenn sie sich ändern oder kritisch sind. Antippen zeigt alles
import { icon } from './icons.js';

const BARS = [['hp', 'herz', v => v < 45], ['food', 'essen', v => v < 25], ['drink', 'bier', v => v < 15], ['fun', 'laune', v => v < 25], ['energy', 'schlaf', v => v < 22], ['high', 'rausch', v => v > 30]];
const SKY = { klar: 'sonne', wolkig: 'wolke', regen: 'regen', sturm: 'gewitter', nebel: 'nebel', schnee: 'schnee' };
const RESI = { holz: 'holz', stein: 'stein', schrott: 'schrott' };

export function makeHud() {
  const $ = id => document.getElementById(id), rows = {};
  for (const [k, ic] of BARS) { const bar = $('m_' + k), row = bar.closest('.bar'); row.querySelector('span').innerHTML = icon(ic); rows[k] = { row, bar, seen: null, until: 0 }; }
  let all = 0, resSeen = '', resUntil = 0, lvlSeen = '', lvlUntil = 0, clock = '';
  $('bInv').innerHTML = icon('tasche'); $('bJump').innerHTML = icon('sprung'); $('bHelp').innerHTML = icon('zahnrad'); $('bCrew').innerHTML = icon('handy'); $('bHorn').innerHTML = icon('horn'); $('bWeapon').innerHTML = icon('wechsel');
  $('stats').addEventListener('pointerdown', () => { all = performance.now() + 6000; });

  return {
    // alles kurz zeigen (Spielstart)
    peek() { all = performance.now() + 5000; },
    update(S, { w, kind, res, lvl, building }) {
      const now = performance.now();
      for (const [k, , bad] of BARS) {
        const r = rows[k], v = S[k];
        if (r.seen === null) r.seen = v;
        if (Math.abs(v - r.seen) >= 4) { r.seen = v; r.until = now + 4000; }
        r.bar.style.width = v + '%';
        const crit = bad(v); r.row.classList.toggle('show', crit || now < r.until || now < all); r.row.classList.toggle('crit', crit);
      }
      const c = `<b>${w.clock}</b>${icon(SKY[kind] || 'sonne')}<span>${w.dayName.slice(0, 2)} ${w.dom}.</span>`;
      if (c !== clock) $('clock').innerHTML = clock = c;
      const rs = Object.entries(res).map(([k, n]) => icon(RESI[k] || 'punkt') + n).join(' ');
      if (rs !== resSeen) { if (resSeen) resUntil = now + 4000; resSeen = rs; $('res').innerHTML = rs; }
      $('res').classList.toggle('show', building || now < resUntil || now < all);
      if (lvl !== lvlSeen) { if (lvlSeen) lvlUntil = now + 5000; lvlSeen = lvl; }
      $('lvlbox').classList.toggle('show', now < lvlUntil || now < all);
    },
    // Symbol für den roten Knopf und den Bau-Knopf
    punch: label => label === '👊' ? icon('faust') : label,
    build: home => icon(home ? 'sofa' : 'hammer'),
  };
}
