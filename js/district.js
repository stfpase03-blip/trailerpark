// Viertel und Orte: Namen, Lage, Zustand (blüht auf oder verkommt) und dein Ruf dort
import { siteAt, chunkKind, SITES, site } from './layout.js';
import { clamp } from './util.js';
const CITY = { villen: 'gold', industrie: 'hafen', saegewerk: 'hafen', blocks: 'bloecke', junk: 'bloecke', schrott: 'bloecke', downtown: 'zentrum', rathaus: 'zentrum', citypark: 'zentrum', casino: 'neon', strip: 'neon', suburb: 'vorort', playground: 'vorort', bolz: 'vorort', baumarkt: 'vorort', tanke: 'vorort' };
// n: Name, f: Lagewert, b: Zustand am Anfang, t: Art
export const DISTRICTS = {
  gold: { n: 'Goldhügel', f: 3.1, b: 78, t: 'city' }, hafen: { n: 'Hafenviertel', f: 1.3, b: 38, t: 'city' }, bloecke: { n: 'Die Blöcke', f: .7, b: 22, t: 'city' }, zentrum: { n: 'Innenstadt', f: 2.9, b: 62, t: 'city' }, neon: { n: 'Neonmeile', f: 2.2, b: 46, t: 'city' }, vorort: { n: 'Grünau', f: 1.8, b: 58, t: 'city' }, alt: { n: 'Altstadt', f: 2.1, b: 50, t: 'city' },
  town: { n: 'Bad Dosenbach', f: 1.5, b: 60, t: 'town' }, rost: { n: 'Rostkehle', f: .6, b: 32, t: 'redneck' }, kuh: { n: 'Kuhkaff', f: .8, b: 56, t: 'village' }, moor: { n: 'Moordorf', f: .75, b: 48, t: 'village' }, tal: { n: 'Talblick', f: 1.1, b: 62, t: 'village' }, fisch: { n: 'Fischbrot', f: 1.0, b: 55, t: 'village' }, park: { n: 'Dosenparadies', f: .8, b: 48, t: 'home' }, land: { n: 'Wildnis', f: .7, b: 60, t: 'land' },
};
for (const s of SITES) if (s.gang) DISTRICTS[s.id] = { n: s.name, f: .65, b: 40, t: 'gang' };
// Politik entscheidet für ganze Orte
export const TOWNS = { city: { n: 'Blechstadt', d: ['gold', 'hafen', 'bloecke', 'zentrum', 'neon', 'vorort', 'alt'] }, town: { n: 'Bad Dosenbach', d: ['town'] }, rost: { n: 'Rostkehle', d: ['rost'] }, umland: { n: 'Umland', d: ['kuh', 'moor', 'tal', 'fisch', 'park', 'land', 'kartell', 'geier', 'ratten', 'zahn'] } };
export const townOf = d => Object.keys(TOWNS).find(k => TOWNS[k].d.includes(d)) || 'umland';
export function districtOf(cx, cz) { const s = siteAt(cx, cz); if (!s) return 'land'; if (s.id === 'city') return CITY[chunkKind(cx, cz)] || 'alt'; return DISTRICTS[s.id] ? s.id : 'land'; }
export const districtAt = p => districtOf(Math.floor(p.x / 64), Math.floor(p.z / 64));
export const placeName = p => { const s = siteAt(Math.floor(p.x / 64), Math.floor(p.z / 64)), d = districtAt(p); return d === 'land' ? (s ? s.name : 'Wildnis') : DISTRICTS[d].n; };
export function makeDistricts(state, changed) {
  const A = () => (state().areas ||= {}), of = d => (A()[d] ||= { b: DISTRICTS[d].b, r: 0 }), step = v => v < 34 ? 0 : v > 66 ? 2 : 1;
  return {
    bloom: d => of(d).b, ruf: d => of(d).r, stage: d => step(of(d).b),
    grow(d, v, why) { const o = of(d), old = step(o.b); o.b = clamp(o.b + v, 0, 100); if (step(o.b) !== old) changed(d, step(o.b), why); },
    respect(d, v) { const o = of(d); o.r = clamp(o.r + v, -100, 100); },
    // Angst vor dir: verblasst in ein paar Spielstunden
    scare(d, v, time) { const o = of(d); o.f = Math.min(100, this.fear(d, time) + v); o.ft = time; },
    fear(d, time) { const o = of(d); return o.f ? Math.max(0, o.f - (time - o.ft) / 12) : 0; },
    // Preise beim Einkaufen: beliebt zahlt weniger
    price(d) { return 1 - clamp(of(d).r, -60, 60) / 300; }, worth: d => DISTRICTS[d].f * (.55 + of(d).b / 110),
    month() { for (const d of Object.keys(A())) { const o = of(d); o.b += (DISTRICTS[d].b - o.b) * .06; o.r *= .96; } }, near: site,
  };
}
