// Grundstücke und alles, was du darauf stellst: fertige Gebäude, Wege, Zäune, Bäume, Lampen, Deko
import * as THREE from 'three';
import { Builder, MAT, RIBS, SIDING, METAL, GLASS, seeded } from './util.js';
import { geo, houses, plan, curtain } from './models.js';
import { wagons, hideWagon, wagon } from './wagons.js';
import { plant } from './nature.js';
import { chunkKind, segmentsIn, siteAt, river, lake, near as roadNear } from './layout.js';
import { height } from './terrain.js';
import { craft } from './home.js';
import { Signs, cell } from './signs.js';
import { breakSet, addBreak, finishBreaks } from './props.js';
// Was man umfahren kann, und wie es dabei fällt. Hecken sind weich: da fährt und läuft man durch
const BREAKS = { zaun: { kind: 'holz', fold: true }, bretter: { kind: 'holz', fold: true }, maschen: { kind: 'metall', fold: true }, tonne: { kind: 'blech' }, brief: { kind: 'metall', fold: true }, bank: { kind: 'holz' }, grill: { kind: 'metall' } };

export const RES = { holz: { n: 'Holz', i: '🪵', p: 2 }, stein: { n: 'Stein', i: '🪨', p: 3 }, schrott: { n: 'Schrott', i: '🔩', p: 3 } };
export const GROW = { hanf: { n: 'Krauttopf', i: '🌿', time: 150, need: 'samen', c: 1, out: 'tuete', yield: 3 }, pilze: { n: 'Wackelpilz-Kiste', i: '🍄', time: 120, need: 'sporen', c: 1, out: 'pilz', yield: 3 }, brenner: { n: 'Brennerei', i: '🍶', time: 90, need: 'zucker', c: 2, out: 'schnaps', yield: 3 } };
export const stageOf = o => o.g === undefined ? -1 : o.g <= 0 ? 3 : o.g > GROW[o.k || o.t].time / 2 ? 1 : 2;
// Gebäude: m Hausmodell, w Wohnwagenmodell, s selbst gebaut
export const BUILDS = {
  wohnwagen: { n: 'Wohnwagen', i: '🚐', w: 'travel-trailer-camper', size: [2.7, 2.9, 6.2], p: 350, units: 1, uses: ['wohnen', 'lager'], floors: 1, turn: 1 },
  silber: { n: 'Silberner Retro-Wagen', i: '🚌', w: 'silver-retro-camper-trailer', size: [2.9, 3.1, 6.4], p: 520, units: 1, uses: ['wohnen', 'imbiss', 'lager'], floors: 1, turn: 1 },
  mobil: { n: 'Mobile Home', i: '🏕️', w: 'mobile-home-trailer', size: [14, 4.1, 7.2], p: 850, units: 1, uses: ['wohnen', 'lager', 'labor'], floors: 1 },
  scheune: { n: 'Scheune', i: '🛖', s: 'scheune', W: 11, D: 8, p: 700, units: 1, uses: ['lager', 'labor', 'werkstatt'], floors: 1 },
  garage: { n: 'Blechhalle', i: '🏭', s: 'halle', W: 13, D: 9, p: 1500, units: 1, uses: ['werkstatt', 'lager', 'labor'], floors: 1 },
  huette: { n: 'Häuschen', i: '🏠', m: 'haus_1story_gableroof', p: 900, units: 1, uses: ['wohnen', 'laden', 'lager'], floors: 1 },
  laden: { n: 'Ladenlokal', i: '🏪', m: 'haus_1story_sign', p: 1500, units: 1, uses: ['laden', 'imbiss', 'waffen', 'friseur'], floors: 1 },
  doppel: { n: 'Zweifamilienhaus', i: '🏡', m: 'haus_2story_gableroof', p: 2600, units: 2, uses: ['wohnen', 'bordell', 'buero'], floors: 2 },
  kneipe: { n: 'Kneipenhaus', i: '🍺', m: 'haus_2story_sign', p: 3400, units: 1, uses: ['bar', 'strip', 'imbiss', 'laden'], floors: 1 },
  villa: { n: 'Villa', i: '🏛️', m: 'haus_2story_sidehouse', p: 6500, units: 3, uses: ['wohnen', 'bordell', 'strip'], floors: 2 },
  miets: { n: 'Mietshaus', i: '🏢', m: 'haus_4story_center', p: 9500, units: 8, uses: ['wohnen', 'buero'], floors: 4 },
  turm: { n: 'Hochhaus', i: '🏙️', m: 'haus_6story_stack', p: 16000, units: 14, uses: ['wohnen', 'buero'], floors: 6 },
  palast: { n: 'Prachtbau', i: '🎰', m: 'haus_4story_wide_2doors_roof', p: 28000, units: 20, uses: ['wohnen', 'casino', 'buero'], floors: 4 },
};
export const footOf = k => { const B = BUILDS[k]; if (B) { if (B.m) { const p = plan(B.m); return [p.x1 - p.x0 + .6, 7.6]; } if (B.w) return B.turn ? [B.size[2], B.size[0] + 1.2] : [B.size[0], B.size[2]]; return [B.W, B.D]; } const q = DECO[k]; return [q.w, q.d]; };
// Maße des begehbaren Raums
export function roomOf(k) {
  const B = BUILDS[k]; if (B.m) { const p = plan(B.m), mid = (p.x0 + p.x1) / 2; return { w: p.x1 - p.x0 - .3, d: 6.5, door: (B.m.includes('2doors') ? 2.7 : 0) - mid, y: .06, off: mid, dz: 0 }; }
  if (k === 'mobil') return { w: 12.8, d: 4.8, door: 0, y: .75, off: 0, dz: -.65 }; if (B.w) return { w: B.size[2] - .9, d: B.size[0] - .25, door: .8, y: .5, off: 0, dz: 0, ceil: 2.35 }; return { w: B.W - .5, d: B.D - .5, door: 0, y: .05, off: 0, dz: 0, ceil: 3.2 };
}
const wood = '#8a6a48', dark = '#6e4d33';
const box = (o, x, y, z, w, h, d, c, k) => o.b.add('box', x, y, z, w, h, d, c, 0, 0, 0, k);
export const DECO = {
  kies: { n: 'Kiesweg', i: '🟫', p: 6, w: 2.5, d: 2.5, flat: 1, make: o => o.b.sheet(0, .05, 0, 2.55, 2.55, '#b8a688') },
  platten: { n: 'Gehwegplatten', i: '⬜', p: 9, w: 2.5, d: 2.5, flat: 1, make: o => { for (const x of [-.63, .63]) for (const z of [-.63, .63]) box(o, x, .04, z, 1.2, .07, 1.2, '#b4afa4', 0); } },
  asphalt: { n: 'Asphalt', i: '⬛', p: 12, w: 5, d: 5, flat: 1, make: o => o.b.sheet(0, .045, 0, 5.05, 5.05, '#6d6a68') },
  holzdeck: { n: 'Holzdeck', i: '🪵', p: 14, w: 2.5, d: 2.5, flat: 1, make: o => { for (let i = 0; i < 6; i++) box(o, 0, .1, -1.04 + i * .416, 2.5, .1, .39, i % 2 ? '#a8804f' : '#96704a', 1); } },
  zaun: { n: 'Lattenzaun', i: '🚧', p: 8, w: 2.5, d: .2, line: 1, make: o => { for (let i = 0; i < 8; i++) { box(o, -1.1 + i * .314, .55, 0, .16, 1.05, .05, '#f1ede2'); o.b.add('cone', -1.1 + i * .314, 1.13, 0, .18, .14, .06, '#f1ede2'); } for (const y of [.35, .85]) box(o, 0, y, -.05, 2.5, .08, .05, '#d8d4c4'); o.block(-1.25, -.1, 1.25, .1); } },
  bretter: { n: 'Bretterzaun', i: '🪵', p: 11, w: 2.5, d: .2, line: 1, make: o => { for (let i = 0; i < 9; i++) box(o, -1.11 + i * .278, .95, 0, .26, 1.85 + (i % 3) * .05, .05, i % 2 ? '#8a6a48' : '#7a5a3c', 1); o.block(-1.25, -.1, 1.25, .1); } },
  maschen: { n: 'Maschendraht', i: '🔗', p: 10, w: 2.5, d: .2, line: 1, make: o => { for (const x of [-1.22, 1.22]) o.b.add('cyl', x, .9, 0, .08, 1.8, .08, '#9aa2a8'); for (let i = 0; i < 13; i++) { o.b.add('box', -1.2 + i * .2, .9, 0, .015, 1.75, .015, '#b4bcc2', 0, 0, .12); o.b.add('box', -1.2 + i * .2, .9, 0, .015, 1.75, .015, '#b4bcc2', 0, 0, -.12); } box(o, 0, 1.76, 0, 2.5, .04, .04, '#9aa2a8'); o.block(-1.25, -.08, 1.25, .08); } },
  hecke: { n: 'Hecke', i: '🌳', p: 12, w: 2.5, d: .8, line: 1, make: o => { box(o, 0, .6, 0, 2.55, 1.2, .8, '#3f7f38', 3); } },
  mauer: { n: 'Mauer', i: '🧱', p: 18, w: 2.5, d: .35, line: 1, make: o => { box(o, 0, .7, 0, 2.5, 1.4, .32, '#b4674f', 4); box(o, 0, 1.44, 0, 2.56, .1, .42, '#d8d2c4'); o.block(-1.25, -.18, 1.25, .18); } },
  tor: { n: 'Tor', i: '🚪', p: 35, w: 4, d: .4, make: o => { for (const x of [-1.9, 1.9]) { box(o, x, 1.1, 0, .35, 2.2, .35, '#b4674f', 4); o.b.add('ball', x, 2.35, 0, .4, .4, .4, '#d8d2c4'); o.block(x - .18, -.18, x + .18, .18); } } },
  baum: { n: 'Laubbaum', i: '🌳', p: 20, w: 1.6, d: 1.6, tree: 'CommonTree_3', s: .85 }, baum2: { n: 'Große Buche', i: '🌳', p: 30, w: 1.8, d: 1.8, tree: 'CommonTree_5', s: 1.1 }, tanne: { n: 'Tanne', i: '🌲', p: 18, w: 1.4, d: 1.4, tree: 'Pine_1', s: .9 }, tanne2: { n: 'Hohe Tanne', i: '🌲', p: 26, w: 1.4, d: 1.4, tree: 'Pine_5', s: 1.25 },
  busch: { n: 'Busch', i: '🌿', p: 7, w: 1.2, d: 1.2, soft: 1, tree: 'Bush_Common', s: .9 }, bluete: { n: 'Blütenbusch', i: '🌺', p: 10, w: 1.2, d: 1.2, soft: 1, tree: 'Bush_Common_Flowers', s: .9 }, blumen: { n: 'Blumenbeet', i: '🌼', p: 6, w: 1.4, d: 1.4, soft: 1, tree: 'Flower_3_Group', s: .55 }, blumen2: { n: 'Wiesenblumen', i: '🌸', p: 6, w: 1.4, d: 1.4, soft: 1, tree: 'Flower_4_Group', s: .55 }, fels: { n: 'Findling', i: '🪨', p: 12, w: 1.8, d: 1.8, tree: 'Rock_Medium_1', s: .7 },
  laterne: { n: 'Laterne', i: '🏮', p: 45, w: .6, d: .6, make: o => { o.b.add('cyl', 0, 1.7, 0, .14, 3.4, .14, '#2f353c'); o.b.add('cone', 0, 3.75, 0, .6, .3, .6, '#2f353c'); o.g.add('ball', 0, 3.48, 0, .38, .38, .38, '#ffe7a8'); o.round(0, 0, .15); } },
  lampion: { n: 'Lichterkette', i: '✨', p: 30, w: 6, d: .4, make: o => { for (const x of [-3, 3]) { o.b.add('cyl', x, 1.5, 0, .1, 3, .1, '#555b60'); o.round(x, 0, .1); } for (let i = 0; i < 13; i++) { const k = i / 12; o.g.add('ball', -3 + k * 6, 2.9 - Math.sin(k * Math.PI) * .5, 0, .16, .2, .16, ['#ffd23a', '#ff6a5a', '#7dff8a', '#6ac8ff'][i % 4]); } } },
  bank: { n: 'Gartenbank', i: '🪑', p: 20, w: 1.9, d: .8, make: o => { for (let i = 0; i < 3; i++) box(o, 0, .45, -.18 + i * .18, 1.8, .05, .15, '#8a5a34', 1); for (let i = 0; i < 2; i++) box(o, 0, .72 + i * .2, -.32, 1.8, .15, .05, '#8a5a34', 1); for (const x of [-.75, .75]) box(o, x, .22, 0, .08, .44, .6, '#3a4048'); o.thing('sofa', 0, .1, 1.6, { yaw: 0 }); o.block(-.9, -.35, .9, .1); } },
  grill: { n: 'Grill', i: '🔥', p: 40, w: 1.2, d: 1, make: o => { o.b.add('ball', 0, .95, 0, 1.1, .6, .85, '#26282c'); box(o, 0, 1.14, 0, .95, .04, .65, '#777b80'); for (const s of [-.35, .35]) o.b.add('cyl', s, .4, 0, .08, .85, .08, '#555', 0, 0, s * .5); o.round(0, 0, .55); o.thing('grill', 0, 0, 1.9); } },
  feuer: { n: 'Feuerstelle', i: '🪵', p: 15, w: 1.8, d: 1.8, make: o => { for (let i = 0; i < 9; i++) o.b.add('rock', Math.cos(i * .7) * .7, .12, Math.sin(i * .7) * .7, .36, .28, .36, '#8b857a'); for (let i = 0; i < 3; i++) o.b.add('cyl', 0, .22, 0, .16, 1, .16, dark, 1.3, i * 2.1); o.g.add('cone', 0, .55, 0, .5, .8, .5, '#ff9a1f').add('cone', 0, .45, 0, .3, .5, .3, '#ffd23a'); o.round(0, 0, .75); o.thing('fire', 0, 0, 2.2); } },
  tisch: { n: 'Picknicktisch', i: '🧺', p: 35, w: 2, d: 1.9, make: o => { for (let i = 0; i < 4; i++) box(o, 0, .75, -.33 + i * .22, 1.9, .06, .2, '#a8804f', 1); for (const z of [-.8, .8]) box(o, 0, .45, z, 1.9, .06, .3, '#a8804f', 1); for (const x of [-.7, .7]) box(o, x, .4, 0, .09, .1, 1.8, dark, 1); o.block(-.95, -.9, .95, .9); } },
  pool: { n: 'Pool', i: '🏊', p: 600, w: 8.4, d: 5.4, make: o => { box(o, 0, .12, 0, 8.3, .24, 5.3, '#d8d2c4'); o.b.sheet(0, .26, 0, 7.2, 4.2, '#3fb0d8'); for (let i = 0; i < 5; i++) o.b.sheet(-2.8 + i * 1.4, .265, (i % 2) - .5, .9, .1, '#9fe0f0'); o.block(-3.6, -2.1, 3.6, 2.1); } },
  carport: { n: 'Carport', i: '🅿️', p: 160, w: 4, d: 6, make: o => { for (const x of [-1.85, 1.85]) for (const z of [-2.7, 2.7]) { box(o, x, 1.25, z, .16, 2.5, .16, dark, 1); o.round(x, z, .12); } o.b.add('box', 0, 2.62, 0, 4.2, .1, 6.2, '#8d9499', 0, 0, .05, RIBS); o.b.sheet(0, .04, 0, 3.8, 5.8, '#9a968c'); } },
  schuppen: { n: 'Geräteschuppen', i: '🛖', p: 120, w: 3, d: 2.4, make: o => { box(o, 0, 1.1, 0, 2.9, 2.2, 2.3, '#8a6a48', SIDING); for (const s of [-1, 1]) o.b.add('box', 0, 2.45, s * .6, 3.2, .1, 1.45, '#5a4a42', s * .45, 0, 0, RIBS); box(o, 0, .95, 1.17, 1, 1.9, .05, '#5a3a24', 1); o.block(-1.45, -1.15, 1.45, 1.15); } },
  hochsitz: { n: 'Hochsitz', i: '🏹', p: 130, w: 2.2, d: 2.2, make: o => { for (const x of [-.9, .9]) for (const z of [-.9, .9]) { box(o, x, 1.8, z, .14, 3.6, .14, dark, 1); o.round(x, z, .12); } box(o, 0, 3.6, 0, 2.2, .12, 2.2, wood, 1); for (const [x, z, w, d] of [[0, -1.05, 2.2, .08], [-1.05, 0, .08, 2.2], [1.05, 0, .08, 2.2]]) box(o, x, 4.1, z, w, .9, d, wood, 1); box(o, 0, 5.4, 0, 2.5, .1, 2.5, '#5a4a42', RIBS); for (const x of [-1, 1]) for (const z of [-1, 1]) box(o, x, 4.6, z, .1, 1.7, .1, dark, 1); for (let i = 0; i < 9; i++) box(o, 0, .4 + i * .38, 1.0 + (8 - i) * .06, .7, .06, .06, dark, 1); } },
  brief: { n: 'Briefkasten', i: '📬', p: 8, w: .5, d: .5, make: o => { box(o, 0, .55, 0, .09, 1.1, .09, dark, 1); box(o, 0, 1.22, 0, .3, .3, .5, '#3a5a9a'); box(o, .17, 1.35, .05, .02, .22, .08, '#c4392f'); } },
  tonne: { n: 'Mülltonnen', i: '🗑️', p: 10, w: 1.4, d: .7, make: o => { for (const [x, c] of [[-.35, '#3f6a4a'], [.35, '#3a4048']]) { box(o, x, .52, 0, .58, 1, .62, c); box(o, x, 1.06, .02, .62, .08, .68, c); } o.block(-.65, -.3, .65, .3); o.thing('trash', 0, .3, 1.5); } },
  flamingo: { n: 'Flamingo', i: '🦩', p: 5, w: .6, d: .4, soft: 1, make: o => o.b.add('cyl', 0, .45, 0, .05, .9, .05, '#e87aa0').add('ball', 0, 1, 0, .65, .4, .35, '#ff85b0').add('cyl', .3, 1.3, 0, .08, .55, .08, '#ff85b0', 0, 0, -.3).add('ball', .4, 1.6, 0, .24, .2, .18, '#ff85b0') },
  zwerg: { n: 'Gartenzwerg', i: '🧙', p: 5, w: .5, d: .5, soft: 1, make: o => o.b.add('cone', 0, .35, 0, .45, .7, .45, '#2f6fc4').add('ball', 0, .75, 0, .32, .32, .32, '#f2c29b').add('cone', 0, 1.06, 0, .32, .42, .32, '#d8342c').add('ball', 0, .66, .12, .22, .24, .14, '#f4f1e6') },
  fahne: { n: 'Fahnenmast', i: '🚩', p: 30, w: .6, d: .6, make: o => { o.b.add('cyl', 0, 3, 0, .1, 6, .1, '#d8dde2'); o.b.add('ball', 0, 6.05, 0, .2, .2, .2, '#e0b21c'); box(o, .85, 5.4, 0, 1.6, 1, .04, '#c4392f'); box(o, .85, 5.4, .025, 1.6, .3, .01, '#f4f1e6'); o.round(0, 0, .12); } },
  brunnen: { n: 'Brunnen', i: '⛲', p: 260, w: 3.4, d: 3.4, make: o => { o.b.add('cyl', 0, .3, 0, 3.3, .6, 3.3, '#c9c5ba').add('cyl', 0, .52, 0, 2.8, .22, 2.8, '#4fb0d8').add('cyl', 0, 1, 0, .5, 1.6, .5, '#c9c5ba').add('cyl', 0, 1.75, 0, 1.3, .16, 1.3, '#c9c5ba').add('ball', 0, 2, 0, .4, .5, .4, '#9fe0f0'); o.round(0, 0, 1.65); } },
  schild: { n: 'Dein Schild', i: '🪧', p: 25, w: 2.6, d: .3, make: o => { for (const x of [-1, 1]) box(o, x, .7, 0, .12, 1.4, .12, dark, 1); o.sign(0, 1.6, 0, 2.6, 'PRIVAT', 'Betreten auf eigene Gefahr'); } },
  sofa: { n: 'Altes Sofa', i: '🛋️', p: 15, w: 2.6, d: 1.1, make: o => { box(o, 0, .35, 0, 2.6, .45, 1.1, '#8c5a45'); box(o, 0, .85, -.45, 2.6, .75, .3, '#8c5a45'); for (const s of [-1, 1]) box(o, s * 1.3, .6, 0, .3, .65, 1.15, '#8c5a45'); o.thing('sofa', 0, 0, 1.9, { yaw: 0 }); } },
  hanf: { n: 'Krauttopf', i: '🌿', p: 60, w: .8, d: .8, grow: 1 }, pilze: { n: 'Wackelpilz-Kiste', i: '🍄', p: 55, w: 1, d: .7, grow: 1 }, brenner: { n: 'Brennerei', i: '🍶', p: 180, w: 1.2, d: .9, grow: 1 },
};
export const LAND_CATS = { '🏠 Gebäude': Object.keys(BUILDS), '🛤️ Wege': ['kies', 'platten', 'asphalt', 'holzdeck', 'carport'], '🚧 Zäune': ['zaun', 'bretter', 'maschen', 'hecke', 'mauer', 'tor'], '🌳 Natur': ['baum', 'baum2', 'tanne', 'tanne2', 'busch', 'bluete', 'blumen', 'blumen2', 'fels'], '🏮 Licht': ['laterne', 'lampion', 'feuer'], '🦩 Deko': ['bank', 'tisch', 'grill', 'sofa', 'pool', 'brunnen', 'fahne', 'schild', 'brief', 'tonne', 'flamingo', 'zwerg'], '🌿 Betrieb': ['hanf', 'pilze', 'brenner', 'schuppen', 'hochsitz'] };
export const itemName = k => (BUILDS[k] || DECO[k]).n;

// ---------- Welche Flächen kann man kaufen? ----------
const NATURE = ['forest', 'field', 'wild', 'berg'], memo = new Map();
export const GARDEN = { id: 'garten', x0: 16, z0: 27.5, x1: 57, z1: 47, kind: 'home' };
export function parcelsIn(cx, cz) {
  const k = cx + ',' + cz; let v = memo.get(k); if (v) return v; const kind = chunkKind(cx, cz), X = cx * 64, Z = cz * 64; v = [];
  if (kind === 'home') v = [GARDEN]; else if (kind === 'bauland') [[10.2, 10.2], [37.2, 10.2], [10.2, 37.2], [37.2, 37.2]].forEach(([a, b], i) => v.push({ id: `${cx}:${cz}:${i}`, x0: X + a, z0: Z + b, x1: X + a + 26, z1: Z + b + 26, kind }));
  else if (kind === 'plot') v = [{ id: `${cx}:${cz}:0`, x0: X + 3, z0: Z + 3, x1: X + 61, z1: Z + 61, kind }];
  else if (NATURE.includes(kind) && !siteAt(cx, cz) && !segmentsIn(cx, cz).length && !(river(X + 32, Z + 32)?.d < 40) && !(lake(X + 32, Z + 32)?.d < 36)) v = [{ id: `${cx}:${cz}:0`, x0: X + 3, z0: Z + 3, x1: X + 61, z1: Z + 61, kind }];
  // nur Land anbieten, auf dem auch wirklich ein Haus stehen kann
  if (!['home', 'plot'].includes(kind)) v = v.filter(P => { let n = 0; const w = P.x1 - P.x0; for (let i = 0; i < 9; i++) { const x = P.x0 + w * (.22 + (i % 3) * .28), z = P.z0 + w * (.22 + (i / 3 | 0) * .28), h = [[-5, -4], [5, -4], [-5, 4], [5, 4], [0, 0]].map(([a, b]) => height(x + a, z + b)); if (Math.max(...h) - Math.min(...h) < 2.8 && !(river(x, z)?.d < 12) && !(lake(x, z)?.d < 5)) n++; } return n > (kind === 'bauland' ? 5 : 1); });
  memo.set(k, v); return v;
}
export const parcelAt = (x, z) => parcelsIn(Math.floor(x / 64), Math.floor(z / 64)).find(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) || null;
export const parcelById = id => { if (id === 'garten') return GARDEN; const [a, b] = id.split(':').map(Number); return parcelsIn(a, b).find(p => p.id === id); };

const half = it => { const [w, d] = footOf(it.k); return it.r % 2 ? [d / 2, w / 2] : [w / 2, d / 2]; };
export function rectOf(it) { const [a, b] = half(it); return [it.x - a, it.z - b, it.x + a, it.z + b]; }
export function levelOf(it) { const [a, b, c, d] = rectOf(it), h = [[a, b], [c, b], [a, d], [c, d], [it.x, it.z]].map(q => height(...q)); return { lo: Math.min(...h), hi: Math.max(...h) }; }
export function whyNotLand(it, parcel, items, me) {
  const [a, b, c, d] = rectOf(it), q = BUILDS[it.k] || DECO[it.k]; if (a < parcel.x0 - .05 || b < parcel.z0 - .05 || c > parcel.x1 + .05 || d > parcel.z1 + .05) return 'Das ragt über dein Grundstück.';
  if (river(it.x, it.z)?.d < 10 || lake(it.x, it.z)?.d < 3) return 'Hier ist es zu nass.'; const h = levelOf(it); if (BUILDS[it.k] && h.hi - h.lo > 3) return 'Zu steil. Such dir eine flachere Stelle.';
  if (!q.flat) for (const o of items) { const p = BUILDS[o.k] || DECO[o.k]; if (p.flat || q.line && p.line || q.soft && !BUILDS[o.k]) continue; const [e, f, g, i] = rectOf(o), t = .1; if (a < g - t && c > e + t && b < i - t && d > f + t) return `${p.n} steht im Weg.`; }
  if (me && !q.flat && !q.soft && me.x > a - .4 && me.x < c + .4 && me.z > b - .4 && me.z < d + .4) return 'Da stehst du selbst.'; return '';
}

// ---------- Darstellung ----------
function selfBuilt(b, g, kind, tint) {
  const c = tint || (kind === 'scheune' ? '#a8432f' : '#7f93a4');
  if (kind === 'scheune') { b.add('box', 0, 1.9, 0, 11, 3.8, 8, c, 0, 0, 0, SIDING); for (const s of [-1, 1]) b.add('box', s * 2.95, 4.9, 0, 6.7, .18, 8.8, '#5b4a42', 0, 0, -s * .44, RIBS); for (const z of [-3.95, 3.95]) for (let i = 0; i < 6; i++) b.add('box', 0, 3.95 + i * .42, z, 10.4 - i * 1.75, .44, .1, c, 0, 0, 0, SIDING); b.add('box', 0, 1.4, 4.05, 3.4, 2.8, .08, '#6e3a26'); for (const s of [-1, 1]) b.add('box', 0, 1.4, 4.11, .16, 4, .04, '#f4f1e6', 0, 0, s * .85); }
  else { b.add('box', 0, 2, 0, 13, 4, 9, c, 0, 0, 0, RIBS); b.add('box', 0, 4.15, 0, 13.5, .3, 9.5, '#5a5f66', 0, 0, 0, RIBS); b.add('box', -3.4, 1.6, 4.54, 4.4, 3.2, .06, '#c6cbd0', 0, 0, 0, RIBS); b.add('box', 0, 1.1, 4.54, 1.2, 2.2, .06, '#3a4048'); g.add('box', 3.6, 2, 4.54, 3, 1.2, .04, '#ffe7b0'); }
}
export function makeLand(ctx) {
  const { scene, state, glow } = ctx, views = new Map(), S = () => state().land;
  function drop(id) { const v = views.get(id); if (!v) return; scene.remove(v.group); v.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); views.delete(id); }
  function build(id) {
    drop(id); const L = S()[id], P = parcelById(id); if (!L || !P) return; const v = { id, group: new THREE.Group(), boxes: [], circles: [], things: [], rooms: [], map: [], x: (P.x0 + P.x1) / 2, z: (P.z0 + P.z1) / 2 }, b = new Builder(), g = new Builder(), trees = [], list = [], cars = [], signs = new Signs();
    const brk = breakSet(); v.breaks = brk.list;
    for (const it of L.items) {
      const B = BUILDS[it.k], q = DECO[it.k], a = it.r * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), at = (x, z) => [x * c + z * s + it.x, z * c - x * s + it.z], lv = levelOf(it), y = B ? lv.hi : height(it.x, it.z);
      if (B) {
        const R = roomOf(it.k), prop = ctx.prop(it.id), [w, d] = footOf(it.k), hide = [];
        if (lv.hi - lv.lo > .12 || !B.w) b.add('box', it.x, y - 2 + .03, it.z, (it.r % 2 ? d : w) + .5, 4, (it.r % 2 ? w : d) + .5, '#a9a59c', 0, 0, 0, 0);
        let h; if (B.m) { const [ox, oz] = at(-R.off, 0); h = { name: B.m, x: ox, y: y + .03, z: oz, ry: a, s: 1, tint: prop?.tint || '#e6dcc8' }; list.push(h); hide.push(() => curtain(h)); }
        else if (B.w) { h = { name: B.w, x: it.x, y, z: it.z, ry: a + (B.turn ? Math.PI / 2 : 0), size: B.size, tint: prop?.tint || '#ffffff' }; cars.push(h); hide.push(() => hideWagon(h)); if (B.turn) { const [sx, sz] = at(.8, B.size[0] / 2 + .4); b.add('box', sx, y + .2, sz, 1, .36, .7, wood); } }
        else { const o = new Builder(), og = new Builder(), grp = new THREE.Group(); selfBuilt(o, og, B.s, prop?.tint); const f = new Builder(), fg = new Builder(); f.append(o, c, s, it.x, it.z); fg.append(og, c, s, it.x, it.z); grp.add(f.mesh(), fg.mesh(glow, false, false)); grp.position.y = y; v.group.add(grp); hide.push(() => grp); }
        const [x0, z0, x1, z1] = rectOf(it); v.boxes.push([x0 + .3, z0 + .3, x1 - .3, z1 - .3]); v.map.push([x0, z0, x1 - x0, z1 - z0, '#e8b04a']); const [cx, cz] = at(0, R.dz);
        const room = { id: it.id, land: id, name: B.n, type: ctx.roomType(it.id, it.k), w: R.w, d: R.d, cx, cz, face: it.r, y: R.y, base: y, door: R.door, floors: B.floors, ceil: R.ceil, free: true, own: true, hide: { get visible() { return true; }, set visible(x) { room.curtain ||= hide[0](); room.curtain.visible = x; } } };
        v.rooms.push(room); const [ex, ez] = at(R.door, (B.w && !B.turn ? B.size[2] / 2 : R.d / 2) + .75); room.step = (B.w && !B.turn ? B.size[2] / 2 + .65 : 1.0) - (B.w && !B.turn ? R.d / 2 : 0); v.things.push({ type: 'door', x: ex, z: ez, r: 1.7, id: 'door:' + it.id, room });
        if (prop?.use && ctx.useSign(prop)) { const [t, sub, col, st] = ctx.useSign(prop), [sx, sz] = at(R.door, (B.m ? 3.75 : B.w ? B.size[0] / 2 + .15 : B.D / 2 + .2)); signs.add(sx, y + (B.w ? 2.5 : 3.25), sz, B.w ? 2.4 : 3.4, a, cell(t, sub, col, st)); }
      } else {
        const o = { b: new Builder(), g: new Builder(), block: (x0, z0, x1, z1) => { const [p, r] = at(x0, z0), [e, f] = at(x1, z1); v.boxes.push([Math.min(p, e), Math.min(r, f), Math.max(p, e), Math.max(r, f)]); }, round: (x, z, r) => { const [p, q2] = at(x, z); v.circles.push([p, q2, r]); }, thing: (type, x, z, r, extra = {}) => { const [p, q2] = at(x, z); v.things.push({ type, x: p, z: q2, r, id: `${type}:${it.id}`, ...extra, ...(extra.yaw !== undefined ? { yaw: extra.yaw + a } : {}) }); }, sign: (x, yy, z, w, t, sub) => { const [p, q2] = at(x, z); signs.add(p, y + yy, q2, w, a, cell(t, sub), true); } };
        if (q.tree) { trees.push([q.tree, it.x, y - .1, it.z, q.s, it.r * 1.57 + it.x]); if (!q.soft) v.circles.push([it.x, it.z, .4]); if (/Tree|Pine/.test(q.tree)) v.map.push([it.x - 1, it.z - 1, 2, 2, '#3f8a3f']); }
        else if (BREAKS[it.k]) addBreak(brk, { x: it.x, z: it.z, r: Math.max(q.w, q.d) / 2, ...BREAKS[it.k] }, (to, col) => { const boxes = v.boxes, circles = v.circles; v.boxes = col.boxes; v.circles = col.circles; const n = to.count; q.make(o); to.append(o.b, c, s, it.x, it.z); for (let i = n; i < to.count; i++) to.pos[i * 3 + 1] += q.line ? height(to.pos[i * 3], to.pos[i * 3 + 2]) : y; v.boxes = boxes; v.circles = circles; const m = g.count; g.append(o.g, c, s, it.x, it.z); for (let i = m; i < g.count; i++) g.pos[i * 3 + 1] += y; });
        else { if (q.grow) { craft(o.b, o.g, it.k, 0, 0, 0, stageOf(it)); o.round(0, 0, .35); o.thing('grow', 0, .6, 1.4, { p: it }); } else q.make(o); const lift = (from, to) => { const n = to.count; to.append(from, c, s, it.x, it.z); for (let i = n; i < to.count; i++) to.pos[i * 3 + 1] += q.flat || q.line ? height(to.pos[i * 3], to.pos[i * 3 + 2]) : y; }; lift(o.b, b); lift(o.g, g); }
      }
    }
    finishBreaks(brk, v.group); if (b.count) v.group.add(b.mesh()); if (g.count) v.group.add(g.mesh(glow, false, false)); if (trees.length) { const n = plant(trees, v.group); v.nature = n; } if (list.length) { const h = houses(list, v.group); h.far.visible = false; } if (cars.length) wagons(cars, v.group); signs.meshes(v.group);
    if (id !== 'garten') for (const [x, z] of [[P.x0, P.z0], [P.x1, P.z0], [P.x0, P.z1], [P.x1, P.z1]]) { const m = new Builder(); m.add('cyl', x, height(x, z) + .5, z, .12, 1, .12, '#f4f1e6').add('cyl', x, height(x, z) + .95, z, .14, .16, .14, '#c4392f'); v.group.add(m.mesh(MAT, false, false)); }
    scene.add(v.group); views.set(id, v); return v;
  }
  let t = 0;
  function update(dt, x, z) { if ((t -= dt) > 0) return; t = .5; for (const id of Object.keys(S())) { const P = parcelById(id); if (!P) continue; const d = Math.hypot((P.x0 + P.x1) / 2 - x, (P.z0 + P.z1) / 2 - z); if (d < 190 && !views.has(id)) { build(id); return; } if (d > 230) drop(id); } }
  // Vorschau beim Setzen
  const ok = new THREE.MeshBasicMaterial({ color: '#7dff8a', transparent: true, opacity: .45, depthWrite: false }), no = new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: .45, depthWrite: false }); let ghost = null, gk = '', frame = null;
  function preview(it, good) {
    if (!it) { if (ghost) { scene.remove(ghost); ghost = null; gk = ''; } return; }
    if (gk !== it.k) { if (ghost) scene.remove(ghost); gk = it.k; ghost = new THREE.Group(); const B = BUILDS[it.k], [w, d] = footOf(it.k); const base = new THREE.Mesh(new THREE.BoxGeometry(w, .12, d), ok); base.position.y = .15; ghost.add(base); if (B?.m) { const m = new THREE.Mesh(geo(B.m, 'lo'), ok); m.position.x = -roomOf(it.k).off; ghost.add(m); } else if (B?.w) { const m = wagon(B.w, B.size); m.material = ok; if (B.turn) m.rotation.y = Math.PI / 2; ghost.add(m); } else { const m = new THREE.Mesh(new THREE.BoxGeometry(w * .94, DECO[it.k]?.flat ? .1 : B ? 4 : 1.4, d * .94), ok); m.position.y = B ? 2 : .7; ghost.add(m); } scene.add(ghost); }
    const l = levelOf(it); ghost.position.set(it.x, l.hi + .05, it.z); ghost.rotation.y = it.r * Math.PI / 2; ghost.traverse(o => { if (o.isMesh) o.material = good ? ok : no; });
  }
  function outline(P) { if (frame) { scene.remove(frame); frame.geometry.dispose(); frame = null; } if (!P) return; const pts = []; const go = (x0, z0, x1, z1) => { for (let i = 0; i <= 14; i++) { const x = x0 + (x1 - x0) * i / 14, z = z0 + (z1 - z0) * i / 14; pts.push(new THREE.Vector3(x, height(x, z) + .25, z)); } }; go(P.x0, P.z0, P.x1, P.z0); go(P.x1, P.z0, P.x1, P.z1); go(P.x1, P.z1, P.x0, P.z1); go(P.x0, P.z1, P.x0, P.z0); frame = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ffd21f' })); scene.add(frame); }
  const covers = (x, z, pad = 1.2) => { const P = parcelAt(x, z), L = P && S()[P.id]; return !!L && L.items.some(it => { const [a, b, c, d] = rectOf(it); return x > a - pad && x < c + pad && z > b - pad && z < d + pad; }); };
  return { build, drop, update, preview, outline, covers, views, near: function* (x, z) { for (const v of views.values()) if (Math.abs(v.x - x) < 75 && Math.abs(v.z - z) < 75) yield v; } };
}
