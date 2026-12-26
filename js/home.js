// Dein Trailer: Grundriss, Möbel zum Kaufen, Hinstellen, Drehen, Umstellen und Verkaufen, Tapeten, Böden, Außenfarbe
import { sizeOf } from './models.js';

export const HOME = { x: 36, z: 21.2, len: 19.2, high: 4.55, deep: 8.4, W: 17.6, D: 5.9, door: 0, y: .82 };
// m: Modell, s: Maßstab, thing: was man damit tun kann, val: Einrichtungswert
const f = (n, i, p, m, s, o = {}) => { const q = sizeOf(m); return { n, i, p, m, s, w: q[0] * s, d: q[2] * s, ...o }; };
export const FURN = {
  sofa: f('Sofa', '🛋️', 70, 'couch_large1', .005, { thing: 'sofa' }), sofa2: f('Rückenkissen-Sofa', '🛋️', 110, 'couch_large2', .005, { thing: 'sofa' }), ecksofa: f('Ecksofa', '🛋️', 190, 'couch_l', .005, { thing: 'sofa' }), ledersofa: f('Ledersofa', '🛋️', 260, 'fein_sofa2', .0066, { thing: 'sofa' }), sessel: f('Sessel', '💺', 45, 'couch_small1', .0046, { thing: 'sofa' }), sessel2: f('Ohrensessel', '💺', 60, 'couch_small2', .0052, { thing: 'sofa' }),
  tisch: f('Runder Tisch', '🟤', 35, 'table_roundsmall', .0062), couchtisch: f('Couchtisch', '🟫', 30, 'table_roundsmall2', .0055, { sy: .55 }), esstisch: f('Esstisch', '🍽️', 90, 'fein_table', .0093), schreibtisch: f('Schreibtisch', '🖊️', 80, 'fein_desk', .0085), stuhl: f('Stuhl', '🪑', 15, 'chair_1', .0058), stuhl2: f('Polsterstuhl', '🪑', 28, 'fein_chair', .0092), buero: f('Bürostuhl', '🪑', 40, 'fein_officechair', .0092), hocker: f('Hocker', '🟠', 12, 'stool', .006),
  tv: { n: 'Röhrenfernseher', i: '📺', p: 40, w: .95, d: .6, thing: 'tv', make: 'tv' }, flach: { n: 'Flachbild-TV', i: '🖥️', p: 300, w: 1.6, d: .42, thing: 'tv', make: 'flach' }, anlage: { n: 'Stereoanlage', i: '🔊', p: 140, w: 1.5, d: .45, make: 'anlage' }, kamin: f('Kamin', '🔥', 280, 'fireplace', .0056),
  kuehl: f('Kühlschrank', '🧊', 90, 'kitchen_fridge', .0058, { thing: 'fridge' }), herd: f('Herd', '🍳', 85, 'kitchen_oven', .0058, { thing: 'herd' }), spuele: f('Spüle', '🚰', 60, 'kitchen_sink', .0058), unter: f('Unterschrank', '🗄️', 35, 'kitchen_3drawers', .0058), kueche: f('Küchenschrank', '🗄️', 40, 'kitchen_cabinet1', .0058), wasch: f('Waschmaschine', '🌀', 120, 'bathroom_washingmachine', .0058),
  bett: f('Einzelbett', '🛏️', 60, 'bed_single', .0058, { thing: 'bed' }), doppelbett: f('Doppelbett', '🛌', 180, 'bed_king', .0056, { thing: 'bed' }), edelbett: f('Edles Bett', '🛌', 320, 'fein_beddouble', .0056, { thing: 'bed' }), hochbett: f('Stockbett', '🛏️', 140, 'bed_bunk', .0058, { thing: 'bed' }), nacht: f('Nachttisch', '🕯️', 25, 'nightstand_1', .0058), schrank: f('Kleiderschrank', '🚪', 90, 'fein_closet', .0068), kommode: f('Kommode', '🗄️', 45, 'drawer_4', .0045), sideboard: f('Sideboard', '🗄️', 65, 'drawer_1', .0052), regal: f('Regal', '📚', 40, 'bookshelf', .0047), buecher: f('Bücherregal', '📚', 95, 'fein_bookcase_books', .0062), vitrine: f('Vitrine', '🏆', 85, 'fein_bookcase', .0062),
  lampe: f('Stehlampe', '💡', 25, 'light_stand1', .0056, { lamp: 1.45 }), lampe2: f('Bogenlampe', '💡', 55, 'light_floor1', .0105, { lamp: 1.5 }), lampe3: f('Bodenleuchte', '💡', 35, 'light_floor2', .0062, { lamp: 1.2 }), lichtkugel: f('Lichtwürfel', '🔆', 45, 'light_cube', .006, { lamp: .4 }),
  pflanze: f('Zimmerpflanze', '🪴', 20, 'houseplant_6', .0105), pflanze2: f('Hängegrün', '🪴', 26, 'houseplant_1', .0125), pflanze3: f('Palme', '🌴', 48, 'houseplant_5', .013), kaktus: f('Kaktus', '🌵', 14, 'houseplant_3', .009), blume: f('Blumentopf', '🌷', 16, 'houseplant_7', .0105), muell: f('Mülleimer', '🗑️', 8, 'trashcan_small1', .008),
  teppich: f('Teppich', '🟥', 25, 'carpet_1', .009, { flat: true }), teppich2: f('Langer Teppich', '🟦', 32, 'carpet_2', .0085, { flat: true }), rund: f('Runder Teppich', '🔴', 28, 'carpet_round', .0095, { flat: true }),
  billard: { n: 'Billardtisch', i: '🎱', p: 400, w: 2.4, d: 1.35, make: 'billard', thing: 'spass' }, kicker: { n: 'Kicker', i: '⚽', p: 190, w: 1.4, d: .8, make: 'kicker', thing: 'spass' }, aquarium: { n: 'Aquarium', i: '🐠', p: 130, w: 1.2, d: .45, make: 'aquarium' }, bar: { n: 'Hausbar', i: '🍸', p: 160, w: 1.9, d: .6, make: 'bar' }, tresor: { n: 'Tresor', i: '🔒', p: 220, w: .7, d: .65, make: 'tresor' }, kisten: { n: 'Bierkisten', i: '📦', p: 10, w: .75, d: .4, make: 'kisten' }, flamingo: { n: 'Neon-Flamingo', i: '🦩', p: 95, w: .7, d: .3, make: 'flamingo', lamp: .9 },
  hanf: { n: 'Krauttopf', i: '🌿', p: 60, w: .6, d: .6, make: 'hanf', grow: true }, pilze: { n: 'Wackelpilz-Kiste', i: '🍄', p: 55, w: .9, d: .5, make: 'pilze', grow: true }, brenner: { n: 'Brennerei', i: '🍶', p: 180, w: 1.1, d: .7, make: 'brenner', grow: true },
};
export const FURN_CATS = { '🛋️ Wohnen': 'sofa sofa2 ecksofa ledersofa sessel sessel2 couchtisch tisch tv flach anlage kamin regal buecher vitrine sideboard', '🍳 Küche': 'kuehl herd spuele unter kueche wasch esstisch stuhl stuhl2 hocker', '🛏️ Schlafen': 'bett doppelbett edelbett hochbett nacht schrank kommode', '💡 Licht': 'lampe lampe2 lampe3 lichtkugel flamingo', '🪴 Deko': 'teppich teppich2 rund pflanze pflanze2 pflanze3 kaktus blume muell schreibtisch buero', '🎱 Spaß': 'billard kicker aquarium bar tresor kisten hanf pilze brenner' };
export const WALLS = [['Creme', 0, '#ece2cc'], ['Weiß', 30, '#f2f0ea'], ['Salbei', 40, '#c4d0b4'], ['Himmelblau', 40, '#c2d6e2'], ['Altrosa', 45, '#e2c2ba'], ['Senf', 45, '#dcbf72'], ['Holzvertäfelung', 70, '#a9804f'], ['Dunkelgrün', 60, '#5f7a62'], ['Nachtblau', 70, '#48586e'], ['Ziegelrot', 80, '#b4674f']];
export const FLOORS = [['Eiche', 0, ['#b0834f', '#a27644']], ['Nussbaum', 50, ['#7a5232', '#6c4729']], ['Helles Holz', 50, ['#d2b283', '#c5a374']], ['Graue Dielen', 60, ['#9a948a', '#8c867c']], ['Rotes Holz', 60, ['#9a5a3c', '#8a4e33']], ['Schwarz lackiert', 90, ['#3a3532', '#2f2b28']]];
export const OUTSIDE = [['Creme', 0, '#ffffff'], ['Mint', 25, '#b8f0d8'], ['Himmelblau', 25, '#b4d8ff'], ['Rosa', 25, '#ffc4d0'], ['Sonnengelb', 25, '#ffe48a'], ['Olive', 25, '#c8d49a'], ['Terrakotta', 25, '#ffb894'], ['Flieder', 25, '#d8c4ff']];
export const PORCH = [['Nur Treppe', 0], ['Kleine Veranda', 180], ['Große Veranda mit Dach', 450]];
export const freshHome = () => ({ wall: 0, floor: 0, paint: 0, porch: 0, own: [], store: {}, items: [
  { t: 'sofa', x: -7, z: 2.35, r: 180 }, { t: 'couchtisch', x: -7, z: .8, r: 0 }, { t: 'teppich', x: -6.9, z: .7, r: 90 }, { t: 'tv', x: -7, z: -2.5, r: 0 }, { t: 'lampe', x: -8.4, z: 2.4, r: 0 }, { t: 'sessel', x: -4.7, z: -.2, r: 270 }, { t: 'pflanze', x: -4.7, z: -2.4, r: 0 },
  { t: 'kuehl', x: -2.6, z: -2.5, r: 0 }, { t: 'unter', x: -1.9, z: -2.52, r: 0 }, { t: 'herd', x: -1.25, z: -2.52, r: 0 }, { t: 'spuele', x: -.6, z: -2.52, r: 0 }, { t: 'kueche', x: .05, z: -2.52, r: 0 }, { t: 'tisch', x: 2.0, z: .3, r: 0 }, { t: 'stuhl', x: 2.0, z: -.65, r: 0 }, { t: 'stuhl', x: 2.0, z: 1.25, r: 180 },
  { t: 'bett', x: 7.4, z: -1.6, r: 0 }, { t: 'nacht', x: 8.4, z: -2.55, r: 0 }, { t: 'kommode', x: 7.2, z: 2.6, r: 180 }] });
export const homeValue = h => h.items.reduce((v, o) => v + (FURN[o.t]?.p || 0), 0) + (h.porch ? PORCH[h.porch][1] : 0);
export const foot = it => { const q = FURN[it.t], a = it.r * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [q.w * c + q.d * s, q.w * s + q.d * c]; };
// Trennwände: Bad und Schlafzimmer rechts, dazwischen der Flur
export const PLAN = { front: [-5.2, 5.2], back: [-4.8, 0, 4.6, 7.4] };
const SOLID = [[3.32, -2.95, 3.48, 1.25], [3.32, 2.35, 3.48, 2.95], [3.4, 1.07, 3.95, 1.23], [4.95, 1.07, 5.6, 1.23], [5.52, -2.95, 5.68, 1.25], [5.52, 2.35, 5.68, 2.95], [3.4, -2.95, 5.6, 1.1]];
export function whyNot(it, items, me) {
  const [w, d] = foot(it), q = FURN[it.t]; if (Math.abs(it.x) + w / 2 > HOME.W / 2 + .02 || Math.abs(it.z) + d / 2 > HOME.D / 2 + .02) return 'Da ist die Wand.';
  const hit = (x, z, a, b) => Math.abs(it.x - x) < (w + a) / 2 - .05 && Math.abs(it.z - z) < (d + b) / 2 - .05;
  for (const [a, b, c, e] of SOLID) if (hit((a + c) / 2, (b + e) / 2, c - a, e - b)) return 'Da ist kein Platz.';
  if (q.flat) return ''; if (hit(0, 2.5, 1.1, 1.3)) return 'Nicht vor die Haustür stellen.'; if (hit(3.4, 1.8, 1, 1) || hit(5.6, 1.8, 1, 1) || hit(4.45, 1.7, .9, .9)) return 'Der Flur muss frei bleiben.';
  for (const o of items) { if (FURN[o.t].flat) continue; const [a, b] = foot(o); if (hit(o.x, o.z, a, b)) return `${FURN[o.t].n} steht im Weg.`; }
  if (me && hit(me.x, me.z, .5, .5)) return 'Da stehst du selbst.'; return '';
}
// Selbst gebaute Teile, die es nicht als Modell gibt
export function craft(b, g, kind, X, Z, a, stage) {
  const c = Math.cos(a), s = Math.sin(a), A = (t, sh, x, y, z, w, h, d, col, k) => t.add(sh, x * c + z * s + X, y + .03, z * c - x * s + Z, w, h, d, col, 0, a, 0, k);
  if (kind === 'tv') { A(b, 'box', 0, .28, 0, .9, .5, .5, '#8a6a48', 1); A(b, 'box', 0, .82, 0, .78, .58, .5, '#3a3633'); A(g, 'box', -.06, .84, .255, .56, .42, .01, '#6ab4ff'); A(b, 'cyl', .3, .92, .26, .07, .07, .03, '#c6cbd0'); }
  else if (kind === 'flach') { A(b, 'box', 0, .25, 0, 1.6, .42, .4, '#4a4038', 1); A(b, 'box', 0, .92, 0, 1.5, .84, .06, '#15161a'); A(g, 'box', 0, .92, .035, 1.42, .76, .01, '#5aa8ff'); }
  else if (kind === 'anlage') { for (const x of [-.52, .52]) { A(b, 'box', x, .5, 0, .36, 1, .36, '#26282c'); for (const y of [.3, .68]) A(b, 'cyl', x, y, .17, .26, .26, .03, '#6a7076'); } A(b, 'box', 0, .3, 0, .56, .56, .38, '#5a4030', 1); A(b, 'box', 0, .68, 0, .5, .16, .34, '#1f2125'); A(g, 'box', 0, .68, .175, .3, .05, .01, '#7dffb0'); }
  else if (kind === 'billard') { A(b, 'box', 0, .78, 0, 2.4, .22, 1.35, '#5a3a24', 1); A(b, 'box', 0, .9, 0, 2.2, .03, 1.15, '#2f8a4a'); for (const x of [-1, 1]) for (const z of [-.5, .5]) A(b, 'box', x, .36, z, .14, .72, .14, '#3a2416', 1); for (let i = 0; i < 6; i++) A(b, 'ball', .4 + (i % 3) * .08, .95, -.1 + i * .05, .07, .07, .07, ['#c4392f', '#ffd23a', '#3f6fc4', '#f4f1e6', '#2f8a5a', '#222'][i]); }
  else if (kind === 'kicker') { A(b, 'box', 0, .72, 0, 1.4, .34, .76, '#8a5a34', 1); A(b, 'box', 0, .84, 0, 1.24, .03, .6, '#3f9a4a'); for (let i = 0; i < 6; i++) { A(b, 'box', -.5 + i * .2, .95, 0, .025, .025, 1.05, '#c6cbd0'); for (const z of [-.15, .15]) A(b, 'box', -.5 + i * .2, .9, z, .05, .12, .05, i % 2 ? '#c4392f' : '#3f6fc4'); } for (const x of [-.6, .6]) A(b, 'box', x, .28, 0, .08, .56, .6, '#5a3a24', 1); }
  else if (kind === 'aquarium') { A(b, 'box', 0, .32, 0, 1.2, .6, .42, '#4a3424', 1); A(g, 'box', 0, .86, 0, 1.1, .46, .36, '#4fb8d8'); A(b, 'box', 0, 1.12, 0, 1.16, .05, .42, '#26282c'); for (let i = 0; i < 5; i++) A(b, 'ball', -.4 + i * .2, .75 + (i % 3) * .1, .185, .1, .06, .02, i % 2 ? '#ff8a1f' : '#ffd23a'); }
  else if (kind === 'bar') { A(b, 'box', 0, .5, 0, 1.9, 1, .5, '#5a3a24', 1); A(b, 'box', 0, 1.04, 0, 2, .07, .62, '#2a2c30'); for (let i = 0; i < 7; i++) A(b, 'cyl', -.7 + i * .2, 1.22, -.1, .08, .28, .08, ['#2f8f4a', '#c98a2e', '#d9e8ee', '#8a2f3a'][i % 4]); }
  else if (kind === 'tresor') { A(b, 'box', 0, .45, 0, .66, .88, .6, '#5a6068', 2); A(b, 'cyl', .1, .5, .31, .2, .2, .05, '#c6cbd0', 2); }
  else if (kind === 'kisten') for (let i = 0; i < 3; i++) { A(b, 'box', i % 2 * .04, .16 + i * .3, 0, .7, .28, .38, ['#c4392f', '#3f6fc4', '#2f8a5a'][i]); }
  else if (kind === 'flamingo') { A(b, 'box', 0, .06, 0, .5, .1, .28, '#26282c'); A(g, 'ball', 0, .8, 0, .46, .34, .1, '#ff5ab0'); A(g, 'box', .2, 1.08, 0, .06, .5, .06, '#ff5ab0'); A(g, 'ball', .28, 1.34, 0, .18, .14, .08, '#ff5ab0'); A(g, 'box', 0, .4, 0, .04, .6, .04, '#ff5ab0'); }
  else if (kind === 'hanf') { A(b, 'cyl', 0, .2, 0, .42, .4, .42, '#a8583a'); if (stage >= 0) for (let i = 0; i < 4 + stage * 4; i++) { const u = i * 2.4, h = .5 + stage * .22 * (i % 3 + 1) / 2; A(b, 'cone', Math.cos(u) * .13 * (1 + stage * .4), h, Math.sin(u) * .13 * (1 + stage * .4), .22, .34, .1, i % 2 ? '#4f9a3c' : '#3f8233', 3); } }
  else if (kind === 'pilze') { A(b, 'box', 0, .16, 0, .86, .3, .46, '#7a5637', 1); A(b, 'box', 0, .31, 0, .78, .03, .38, '#3a2a1e'); if (stage >= 0) for (let i = 0; i < 3 + stage * 4; i++) { const x = -.32 + (i * .37) % .66, z = -.12 + (i * .23) % .26, h = .05 + stage * .04; A(b, 'cyl', x, .33 + h / 2, z, .035, h, .035, '#f1ead8'); A(b, 'ball', x, .34 + h, z, .1, .06, .1, '#b8733a'); } }
  else if (kind === 'brenner') { A(b, 'cyl', -.2, .5, 0, .6, .8, .6, '#c87a3a', 6); A(b, 'cone', -.2, 1.02, 0, .56, .3, .56, '#c87a3a', 6); A(b, 'box', .15, 1.12, 0, .7, .05, .05, '#c87a3a', 6); A(b, 'cyl', .42, .35, 0, .3, .6, .3, '#9aa2a8', 2); if (stage >= 0) A(g, 'ball', -.2, .1, .1, .3, .14, .2, '#ff8a2a'); }
}
// Zeichnet Trennwände, Bad und deine Möbel in den Raum (wird von inner.js aufgerufen)
export const fillHome = (home, stageOf) => k => {
  const { inner, tiled, p, thing, lampAt, put, b, g, at, block } = k;
  tiled(3.4, k.B, 5.6, 1.15, '#dfe6e8', '#b9cdd4'); inner(3.4, k.B, 3.4, k.T, 1.8); inner(5.6, k.B, 5.6, k.T, 1.8); inner(3.4, 1.15, 5.6, 1.15, 4.45);
  p('klo', 3.95, k.B + .45); p('becken', 5.15, k.B + .3); p('dusche', 5.0, .35, 3, { s: .95 }); thing('toilet', 3.95, k.B + 1.05, .95); thing('dusche', 4.5, -.1, .9);
  lampAt(-6.4, 0); lampAt(-1.6, 0); lampAt(4.5, -.9, '#f4fbff', .8); lampAt(4.5, 2, '#fff0cc', .5); lampAt(7.2, 0, '#ffdfae', .9);
  for (const o of home.items) {
    const q = FURN[o.t]; if (!q) continue; const a = o.r * Math.PI / 180;
    if (q.make) craft(b, g, q.make, o.x, o.z, a, q.grow ? stageOf(o) : 0); else put(q.m, o.x, o.z, q.s, a, .03);
    if (q.lamp) { g.add('ball', o.x, q.lamp, o.z, .14, .14, .14, '#fff0b8'); k.lamps.push({ x: o.x, y: q.lamp, z: o.z, c: o.t === 'flamingo' ? '#ff5ab0' : '#ffd9a0', k: .55 }); }
    const [w, d] = foot(o); if (!q.flat) block(o.x - w / 2 + .07, o.z - d / 2 + .07, o.x + w / 2 - .07, o.z + d / 2 - .07);
    const fx = Math.sin(a), fz = Math.cos(a), way = q.d / 2 + .45;
    if (q.thing === 'sofa') thing('sofa', o.x + fx * .12, o.z + fz * .12, 1.35, { yaw: a, own: true }); else if (q.thing) thing(q.thing, o.x + fx * way, o.z + fz * way, 1.2, { own: true }); if (q.grow) thing('grow', o.x + fx * way, o.z + fz * way, 1.15, { p: o });
  }
};
