// Dein Wohnwagen: Möbel zum Kaufen und Verrücken, Tapeten, Böden und Außenfarbe
import * as THREE from 'three';
import { Builder, MAT, seeded } from './util.js';

export const HOME = { x: 22, z: 26, L: 5.43, D: 2.03, door: -1.65 };
const WOOD = '#8a6a48', DARK = '#4a3424', METAL = '#8d9499';

// w/d: Stellfläche, flat: man läuft drüber, wall: hängt an der Wand
export const FURN = {
  bett: { n: 'Bett', i: '🛏️', p: 60, w: 1.75, d: 1.9, thing: 'bed' },
  doppelbett: { n: 'Doppelbett', i: '🛌', p: 180, w: 2.3, d: 2.1, thing: 'bed' },
  sofa: { n: 'Sofa', i: '🛋️', p: 70, w: 2.3, d: 0.95, thing: 'sofa' },
  ledersofa: { n: 'Ledersofa', i: '🛋️', p: 250, w: 2.3, d: 0.95, thing: 'sofa' },
  sessel: { n: 'Sessel', i: '💺', p: 45, w: 1.0, d: 0.95, thing: 'sofa' },
  couchtisch: { n: 'Couchtisch', i: '🟫', p: 30, w: 0.95, d: 0.7 },
  esstisch: { n: 'Esstisch', i: '🍽️', p: 80, w: 1.5, d: 0.9 },
  stuhl: { n: 'Stuhl', i: '🪑', p: 15, w: 0.5, d: 0.5 },
  barhocker: { n: 'Bar mit Hocker', i: '🍸', p: 160, w: 1.9, d: 1.0 },
  tv: { n: 'Röhrenfernseher', i: '📺', p: 40, w: 1.2, d: 0.55, thing: 'tv' },
  flach: { n: 'Flachbild-TV', i: '🖥️', p: 300, w: 1.7, d: 0.45, thing: 'tv' },
  anlage: { n: 'Stereoanlage', i: '🔊', p: 140, w: 1.7, d: 0.45 },
  kuehlschrank: { n: 'Kühlschrank', i: '🧊', p: 90, w: 0.85, d: 0.7, thing: 'fridge' },
  kueche: { n: 'Küchenzeile', i: '🍳', p: 120, w: 2.05, d: 0.7 },
  schrank: { n: 'Kleiderschrank', i: '🚪', p: 70, w: 1.3, d: 0.65 },
  regal: { n: 'Regal', i: '📚', p: 40, w: 1.2, d: 0.4 },
  kommode: { n: 'Kommode', i: '🗄️', p: 45, w: 1.1, d: 0.5 },
  tresor: { n: 'Tresor', i: '🔒', p: 220, w: 0.7, d: 0.65 },
  waffen: { n: 'Waffenschrank', i: '🔫', p: 200, w: 1.1, d: 0.45 },
  billard: { n: 'Billardtisch', i: '🎱', p: 400, w: 2.2, d: 1.2 },
  kicker: { n: 'Kicker', i: '⚽', p: 190, w: 1.4, d: 0.8 },
  aquarium: { n: 'Aquarium', i: '🐠', p: 130, w: 1.2, d: 0.5 },
  lampe: { n: 'Stehlampe', i: '💡', p: 25, w: 0.45, d: 0.45 },
  pflanze: { n: 'Zimmerpflanze', i: '🪴', p: 20, w: 0.55, d: 0.55 },
  hanfpflanze: { n: 'Hanfpflanze', i: '🌿', p: 50, w: 0.55, d: 0.55 },
  kisten: { n: 'Bierkisten', i: '📦', p: 10, w: 0.7, d: 0.65 },
  korb: { n: 'Hundekorb', i: '🐶', p: 30, w: 0.9, d: 0.7, flat: true },
  teppich: { n: 'Teppich rot', i: '🟥', p: 25, w: 2.3, d: 1.5, flat: true },
  fell: { n: 'Bärenfell', i: '🐻', p: 110, w: 1.8, d: 1.4, flat: true },
  poster: { n: 'Poster', i: '🖼️', p: 10, w: 0.8, d: 0.1, wall: true },
  geweih: { n: 'Hirschgeweih', i: '🦌', p: 75, w: 0.9, d: 0.2, wall: true },
  flagge: { n: 'Flagge', i: '🏴', p: 35, w: 1.3, d: 0.1, wall: true },
  neon: { n: 'Bier-Leuchtreklame', i: '🍺', p: 95, w: 1.0, d: 0.12, wall: true },
};
export const FURN_CATS = {
  '🛋️ Wohnen': 'sofa ledersofa sessel couchtisch tv flach anlage lampe teppich fell regal kommode aquarium',
  '🍳 Küche & Bett': 'kuehlschrank kueche esstisch stuhl bett doppelbett schrank',
  '🎱 Spaß': 'barhocker billard kicker tresor waffen kisten pflanze hanfpflanze korb poster geweih flagge neon',
};

export const WALLS = [
  { n: 'Original', p: 0 },
  { n: 'Weiß verputzt', p: 30, c: '#eeeae0' },
  { n: 'Holzvertäfelung', p: 60, c: '#a9804f', c2: '#86623c', t: 'panel' },
  { n: 'Ziegel', p: 80, c: '#b4573f', c2: '#d8c8b8', t: 'brick' },
  { n: 'Streifentapete', p: 45, c: '#c9d8e8', c2: '#5f7fae', t: 'stripes' },
  { n: 'Blümchentapete', p: 45, c: '#f1e4c8', c2: '#d86a8a', t: 'dots' },
  { n: 'Tarnfarbe', p: 55, c: '#6f7a4a', c2: '#4a5232', t: 'dots' },
  { n: 'Schwarz-Gold', p: 150, c: '#2a2a30', c2: '#d8b23a', t: 'stripes' },
];
export const FLOORS = [
  { n: 'Alte Dielen', p: 0, c: '#99764f', c2: '#8b6a48', t: 'planks' },
  { n: 'Parkett', p: 90, c: '#c4965a', c2: '#a87c44', t: 'planks' },
  { n: 'Dunkles Holz', p: 90, c: '#5a3f2c', c2: '#4a3222', t: 'planks' },
  { n: 'Fliesen', p: 70, c: '#e6e4de', c2: '#9aa0a6', t: 'tiles' },
  { n: 'Schachbrett', p: 80, c: '#f2f0ea', c2: '#26282e', t: 'tiles' },
  { n: 'Teppich rot', p: 60, c: '#9a3a40' },
  { n: 'Teppich blau', p: 60, c: '#3f5a86' },
  { n: 'Marmor', p: 250, c: '#dedbd4', c2: '#c4c0ba', t: 'tiles' },
];
export const OUTSIDE = ['#8fc7d9', '#e9e4d4', '#f0c26b', '#d98a8a', '#c9d98f', '#b9a6c9', '#a3372a', '#3c4048'];

// so sieht es am Anfang aus
export const freshHome = () => ({
  wall: 0, floor: 0, paint: 0, own: [], store: {},
  items: [['bett', -4.5, -1.05, 0], ['kuehlschrank', -0.5, -1.65, 0], ['kueche', 1.1, -1.65, 0], ['sofa', 4.9, -0.6, 3], ['couchtisch', 3.45, -0.5, 1],
    ['tv', 3.5, 1.7, 2], ['teppich', 0.9, 0.1, 0], ['kisten', -5.05, 1.65, 0], ['poster', -4.3, -2.0, 0], ['poster', 3.1, -2.0, 0]].map(([t, x, z, r]) => ({ t, x, z, r })),
});

export const footprint = it => { const f = FURN[it.t], turn = it.r % 2; return [turn ? f.d : f.w, turn ? f.w : f.d]; };

// Boden und Wandverkleidung, direkt in den Wohnwagen gebaut (unten bleibt stehen, oben blendet mit dem Dach aus)
export function shell(b, top, x, z, style) {
  const { L, D, door } = HOME, fl = FLOORS[style.floor] || FLOORS[0];
  b.add('box', x, 0.02, z, L * 2, 0.06, D * 2, fl.c);
  if (fl.t === 'planks') for (let i = 0; i < 9; i += 2) b.add('box', x, 0.053, z - D + 0.23 + i * 0.448, L * 2, 0.008, 0.43, fl.c2);
  if (fl.t === 'tiles') for (let i = 0; i < 12; i++) for (let k = 0; k < 5; k++) if ((i + k) % 2) b.add('box', x - L + 0.45 + i * 0.905, 0.053, z - D + 0.406 + k * 0.812, 0.88, 0.008, 0.79, fl.c2);
  const w = WALLS[style.wall];
  if (!w?.c) return;
  // eine Wandseite: entlang x (ax) oder z, von a bis e, an der festen Stelle at
  const side = (ax, a, e, at, into) => {
    for (const [t, y0, y1] of [[b, 0.05, 1.05], [top, 1.05, 2.65]]) {
      const put = (from, to, ya, yb, color, lift = 0) => {
        const m = (from + to) / 2, len = to - from, n = at + into * lift;
        if (ax) t.add('box', x + m, (ya + yb) / 2, z + n, len, yb - ya, 0.012, color);
        else t.add('box', x + n, (ya + yb) / 2, z + m, 0.012, yb - ya, len, color);
      };
      put(a, e, y0, y1, w.c);
      if (w.t === 'stripes') for (let p = a + 0.3; p < e - 0.1; p += 0.55) put(p, p + 0.14, y0, y1, w.c2, 0.008);
      if (w.t === 'panel') for (let p = a + 0.4; p < e; p += 0.42) put(p, p + 0.04, y0, y1, w.c2, 0.008);
      if (w.t === 'brick') for (let y = y0 + 0.2, row = 0; y < y1; y += 0.24, row++) { put(a, e, y, y + 0.03, w.c2, 0.008); for (let p = a + (row % 2) * 0.3 + 0.3; p < e; p += 0.6) put(p, p + 0.03, y - 0.21, y, w.c2, 0.008); }
      if (w.t === 'dots') { const r = seeded(Math.round(a * 10 + at * 7), y0 > 1 ? 2 : 1); for (let p = a + 0.2; p < e - 0.2; p += 0.34) for (let y = y0 + 0.15; y < y1 - 0.1; y += 0.34) put(p + r.range(-0.08, 0.08), p + 0.13, y, y + 0.1, w.c2, 0.008); }
    }
  };
  side(true, -L, L, -D + 0.006, 1);
  side(true, -L, door - 0.75, D - 0.006, -1); side(true, door + 0.75, L, D - 0.006, -1);
  side(false, -D, D, -L + 0.006, 1); side(false, -D, D, L - 0.006, -1);
}

// Ein Möbel um den Nullpunkt, Vorderseite nach +z
function model(t, b, g) {
  const box = (x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) => b.add('box', x, y, z, w, h, d, c, rx, ry, rz);
  const cyl = (x, y, z, dia, h, c, rx = 0, rz = 0) => b.add('cyl', x, y, z, dia, h, dia, c, rx, 0, rz);
  const legs = (w, d, h, c) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * w / 2, h / 2, sz * d / 2, 0.07, h, 0.07, c); };
  const couch = (w, c) => {
    box(0, 0.3, 0.05, w, 0.42, 0.85, c); box(0, 0.75, -0.34, w, 0.6, 0.24, c);
    for (const s of [-1, 1]) box(s * (w / 2 - 0.11), 0.52, 0, 0.22, 0.5, 0.9, c);
  };
  switch (t) {
    case 'bett': case 'doppelbett': {
      const w = t === 'bett' ? 1.7 : 2.25, d = t === 'bett' ? 1.85 : 2.05;
      box(0, 0.28, 0, w, 0.5, d, '#6e4d33'); box(0, 0.6, 0, w - 0.1, 0.16, d - 0.08, '#e8e4d4');
      box(0, 0.71, 0.3, w - 0.08, 0.1, d - 0.7, t === 'bett' ? '#3f6fc4' : '#8a2f3a');
      for (const s of t === 'bett' ? [0] : [-0.55, 0.55]) box(s, 0.76, -d / 2 + 0.3, 0.8, 0.16, 0.42, '#ffffff');
      box(0, 0.75, -d / 2 + 0.05, w, 0.9, 0.1, DARK); break;
    }
    case 'sofa': couch(2.3, '#7a4f7a'); box(-0.75, 0.62, -0.1, 0.42, 0.3, 0.3, '#e8c24a', 0, 0.3); break;
    case 'ledersofa': couch(2.3, '#3a2620'); for (const x of [-0.6, 0.02, 0.62]) box(x, 0.55, 0.1, 0.56, 0.1, 0.7, '#4a3028'); break;
    case 'sessel': couch(1.0, '#8c5a45'); break;
    case 'couchtisch': box(0, 0.42, 0, 0.95, 0.07, 0.7, WOOD); legs(0.8, 0.55, 0.4, '#6e4d33'); cyl(-0.2, 0.49, 0.05, 0.2, 0.06, '#55595f'); for (let i = 0; i < 3; i++) cyl(0.05 + i * 0.14, 0.56, -0.12 + i * 0.1, 0.1, 0.2, i % 2 ? '#c4392f' : '#c7ccd1'); break;
    case 'esstisch': box(0, 0.78, 0, 1.5, 0.08, 0.9, '#b7905f'); legs(1.3, 0.7, 0.75, '#6e4d33'); cyl(-0.4, 0.84, 0, 0.34, 0.03, '#f4f1e6'); cyl(0.3, 0.95, 0.1, 0.13, 0.28, '#2f8f4a'); break;
    case 'stuhl': box(0, 0.47, 0, 0.48, 0.07, 0.48, WOOD); legs(0.4, 0.4, 0.45, DARK); box(0, 0.8, -0.22, 0.48, 0.6, 0.06, WOOD); break;
    case 'barhocker': box(0, 0.55, -0.15, 1.8, 1.1, 0.5, '#5a3a24'); box(0, 1.13, -0.15, 1.95, 0.07, 0.65, '#2a2c30'); for (const x of [-0.55, 0.55]) { cyl(x, 0.35, 0.38, 0.08, 0.7, METAL); cyl(x, 0.73, 0.38, 0.36, 0.1, '#c4392f'); } for (let i = 0; i < 4; i++) cyl(-0.5 + i * 0.3, 1.32, -0.2, 0.1, 0.32, i % 2 ? '#2f8f4a' : '#c98a2e'); break;
    case 'tv': box(0, 0.3, 0, 1.2, 0.55, 0.55, '#6e4d33'); box(0, 0.93, 0, 0.95, 0.7, 0.55, '#3a3d42'); g.add('box', -0.1, 0.95, 0.285, 0.62, 0.48, 0.02, '#8ec6ff'); for (const s of [-1, 1]) cyl(s * 0.18, 1.55, 0, 0.025, 0.6, '#bbbbbb', 0, s * -0.55); break;
    case 'flach': box(0, 0.24, 0, 1.6, 0.44, 0.45, '#26282e'); box(0, 0.95, -0.05, 1.7, 0.95, 0.07, '#111216'); g.add('box', 0, 0.95, -0.01, 1.56, 0.83, 0.01, '#6ab4ff'); box(0, 0.5, -0.05, 0.3, 0.1, 0.2, '#111216'); break;
    case 'anlage': box(0, 0.3, 0, 0.8, 0.55, 0.45, '#26282e'); g.add('box', 0, 0.45, 0.23, 0.5, 0.08, 0.01, '#4dff9a'); for (const s of [-0.65, 0.65]) { box(s, 0.55, 0, 0.4, 1.1, 0.4, '#3a2a20'); for (const y of [0.35, 0.82]) cyl(s, y, 0.21, 0.28, 0.04, '#111216', Math.PI / 2); } break;
    case 'kuehlschrank': box(0, 0.82, 0, 0.85, 1.6, 0.68, '#e9eef0'); box(0.32, 1.2, 0.36, 0.05, 0.45, 0.05, METAL); box(-0.15, 1.0, 0.35, 0.13, 0.13, 0.02, '#ff4d4d'); box(0.08, 1.3, 0.35, 0.13, 0.13, 0.02, '#ffd23a'); break;
    case 'kueche': box(0, 0.46, 0, 2.0, 0.88, 0.66, '#b7905f'); box(0, 0.93, 0, 2.05, 0.07, 0.7, '#5a5f66'); for (const x of [-0.6, 0, 0.6]) { box(x, 0.55, 0.34, 0.5, 0.6, 0.02, '#a07c4f'); box(x + 0.18, 0.62, 0.36, 0.05, 0.14, 0.03, '#d9d9d9'); } for (const x of [-0.65, -0.3]) cyl(x, 0.99, 0, 0.3, 0.04, '#222428'); cyl(-0.65, 1.1, 0, 0.34, 0.18, '#9aa0a6'); box(0.55, 0.98, 0, 0.55, 0.03, 0.42, '#c6cbd0'); break;
    case 'schrank': box(0, 1.0, 0, 1.3, 2.0, 0.62, '#8a5a3a'); box(0, 1.0, 0.32, 0.02, 1.9, 0.01, DARK); for (const s of [-0.1, 0.1]) box(s, 1.0, 0.34, 0.04, 0.2, 0.03, '#d9d9d9'); break;
    case 'regal': for (const s of [-0.57, 0.57]) box(s, 0.85, 0, 0.06, 1.7, 0.38, WOOD); for (const y of [0.1, 0.62, 1.14, 1.66]) box(0, y, 0, 1.2, 0.05, 0.38, WOOD); for (let i = 0; i < 12; i++) box(-0.45 + (i % 4) * 0.3, 0.3 + (i / 4 | 0) * 0.52, 0, 0.14, 0.34, 0.26, ['#c4392f', '#3f6fc4', '#2f7a4a', '#e8c24a'][(i * 7) % 4]); break;
    case 'kommode': box(0, 0.45, 0, 1.1, 0.9, 0.48, '#a07c4f'); for (const y of [0.25, 0.55, 0.8]) { box(0, y, 0.25, 1.0, 0.22, 0.01, WOOD); box(0, y, 0.27, 0.2, 0.04, 0.02, '#e8c24a'); } break;
    case 'tresor': box(0, 0.45, 0, 0.7, 0.9, 0.62, '#4a5058'); cyl(0, 0.55, 0.33, 0.24, 0.05, '#c6cbd0', Math.PI / 2); box(0.16, 0.4, 0.33, 0.05, 0.22, 0.03, '#e8c24a'); break;
    case 'waffen': box(0, 0.95, -0.02, 1.1, 1.9, 0.4, '#5a3a24'); box(0, 1.05, 0.19, 0.95, 1.5, 0.01, '#20262c'); for (const x of [-0.3, 0, 0.3]) { box(x, 1.0, 0.21, 0.07, 1.1, 0.03, '#111216'); box(x, 0.55, 0.22, 0.12, 0.35, 0.04, '#8a5a32'); } break;
    case 'billard': box(0, 0.72, 0, 2.2, 0.22, 1.2, '#5a3a24'); box(0, 0.85, 0, 2.0, 0.05, 1.0, '#2f8a4a'); legs(1.9, 0.9, 0.62, DARK); for (let i = 0; i < 7; i++) b.add('ball', -0.3 + (i % 4) * 0.22, 0.92, -0.2 + (i % 3) * 0.19, 0.09, 0.09, 0.09, ['#f4f1e6', '#ffd23a', '#c4392f', '#111216'][i % 4]); box(0.3, 0.92, 0.3, 1.2, 0.03, 0.03, '#d8b070', 0, 0.2); break;
    case 'kicker': box(0, 0.8, 0, 1.4, 0.24, 0.8, '#6e4d33'); box(0, 0.93, 0, 1.24, 0.02, 0.66, '#3f9a4a'); legs(1.2, 0.6, 0.7, DARK); for (let i = 0; i < 4; i++) { const x = -0.45 + i * 0.3; cyl(x, 1.0, 0, 0.03, 1.0, METAL, Math.PI / 2); for (const z of [-0.18, 0.18]) box(x, 0.99, z, 0.06, 0.14, 0.08, i % 2 ? '#c4392f' : '#3f6fc4'); } break;
    case 'aquarium': box(0, 0.35, 0, 1.2, 0.7, 0.48, '#26282e'); g.add('box', 0, 1.0, 0, 1.15, 0.55, 0.42, '#4fb8d8'); box(0, 1.32, 0, 1.2, 0.08, 0.48, '#26282e'); for (let i = 0; i < 4; i++) box(-0.4 + i * 0.27, 0.9 + (i % 2) * 0.2, 0.22, 0.14, 0.08, 0.02, i % 2 ? '#ff8a1f' : '#ffd23a'); break;
    case 'lampe': cyl(0, 0.03, 0, 0.4, 0.06, '#33363c'); cyl(0, 0.75, 0, 0.05, 1.45, '#33363c'); g.add('cone', 0, 1.55, 0, 0.45, 0.35, 0.45, '#ffe7a8'); break;
    case 'pflanze': case 'hanfpflanze': cyl(0, 0.2, 0, 0.4, 0.4, '#b9622e'); cyl(0, 0.6, 0, 0.06, 0.5, '#4f7a2f'); for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 0.55 + i * 0.06; if (t === 'pflanze') b.add('rock', Math.cos(a) * 0.14, y, Math.sin(a) * 0.14, 0.24, 0.2, 0.24, i % 2 ? '#3f8f3a' : '#56b045'); else b.add('cone', Math.cos(a) * 0.14, y, Math.sin(a) * 0.14, 0.08, 0.4, 0.04, i % 2 ? '#3f9a3a' : '#66c04a', Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); } break;
    case 'kisten': for (let i = 0; i < 3; i++) box(0, 0.15 + i * 0.27, 0, 0.62, 0.25, 0.6, i % 2 ? '#c4392f' : '#2f7a4a', 0, (i - 1) * 0.12); break;
    case 'korb': cyl(0, 0.1, 0, 0.75, 0.18, '#8a5a3a'); cyl(0, 0.2, 0, 0.6, 0.06, '#c4a27a'); box(0.1, 0.26, 0.05, 0.26, 0.05, 0.08, '#f4f1e6', 0, 0.5); break;
    case 'teppich': box(0, 0.063, 0, 2.3, 0.012, 1.5, '#a8434a'); box(0, 0.072, 0, 1.9, 0.01, 1.1, '#e8c98a'); box(0, 0.08, 0, 1.4, 0.008, 0.7, '#a8434a'); break;
    case 'fell': cyl(0, 0.065, 0, 1.2, 0.02, '#6a4a30'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(sx * 0.6, 0.065, sz * 0.45, 0.55, 0.02, 0.24, '#6a4a30', 0, -sx * sz * 0.6); cyl(0, 0.13, 0.68, 0.45, 0.16, '#5a3c26'); break;
    case 'poster': box(0, 0.72, 0, 0.75, 0.5, 0.02, '#e8483a'); box(0, 0.76, 0.015, 0.4, 0.22, 0.01, '#fff0a0'); break;
    case 'geweih': box(0, 0.62, 0, 0.3, 0.36, 0.05, WOOD); box(0, 0.62, 0.07, 0.14, 0.2, 0.1, '#e8dcc0'); for (const s of [-1, 1]) { box(s * 0.22, 0.78, 0.07, 0.36, 0.05, 0.05, '#e8dcc0', 0, 0, s * 0.45); box(s * 0.34, 0.9, 0.07, 0.05, 0.24, 0.05, '#e8dcc0'); box(s * 0.2, 0.86, 0.07, 0.05, 0.18, 0.05, '#e8dcc0'); } break;
    case 'flagge': box(0, 0.68, 0, 1.3, 0.62, 0.02, '#b3342a'); box(-0.3, 0.82, 0.015, 0.62, 0.3, 0.01, '#2c4a8f'); for (const y of [0.55, 0.72]) box(0.0, y, 0.017, 1.3, 0.07, 0.01, '#f4f1e6'); break;
    case 'neon': box(0, 0.72, 0, 1.0, 0.45, 0.04, '#1c1d22'); g.add('box', -0.18, 0.72, 0.03, 0.22, 0.28, 0.02, '#ffd23a').add('box', -0.18, 0.9, 0.03, 0.26, 0.08, 0.02, '#ffffff').add('box', 0.22, 0.72, 0.03, 0.36, 0.07, 0.02, '#ff4d9a'); break;
  }
}

// Gedreht an seinen Platz setzen
function piece(it, out, glow) {
  const b = new Builder(), g = new Builder();
  model(it.t, b, g);
  const a = it.r * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), X = HOME.x + it.x, Z = HOME.z + it.z;
  for (const [from, to] of [[b, out], [g, glow]]) for (let i = 0; i < from.pos.length; i += 3) {
    to.pos.push(from.pos[i] * c + from.pos[i + 2] * s + X, from.pos[i + 1], from.pos[i + 2] * c - from.pos[i] * s + Z);
    to.nor.push(from.nor[i] * c + from.nor[i + 2] * s, from.nor[i + 1], from.nor[i + 2] * c - from.nor[i] * s);
    to.col.push(from.col[i], from.col[i + 1], from.col[i + 2]);
  }
}

export class Indoor {
  constructor(scene, world, glowMat) {
    this.scene = scene; this.data = world.indoor; this.glowMat = glowMat; this.group = new THREE.Group(); scene.add(this.group);
    this.ghost = null; this.ghostKey = ''; this.ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false });
  }
  rebuild(items) {
    this.group.traverse(o => o.geometry?.dispose()); this.group.clear();
    const solid = new Builder(), glow = new Builder(), boxes = [], things = [];
    items.forEach((it, n) => {
      const f = FURN[it.t];
      if (!f) return;
      piece(it, solid, glow);
      const [w, d] = footprint(it), x = HOME.x + it.x, z = HOME.z + it.z;
      if (!f.flat && !f.wall) boxes.push([x - w / 2 + 0.05, z - d / 2 + 0.05, x + w / 2 - 0.05, z + d / 2 - 0.05]);
      if (!f.thing) return;
      // Benutzen geht von vorne (Bett und Sofa: mitten drauf)
      const front = f.thing === 'fridge' ? 0.85 : f.thing === 'tv' ? 0.8 : 0, a = it.r * Math.PI / 2;
      things.push({ type: f.thing, id: `home:${f.thing}:${n}`, x: x + Math.sin(a) * front, z: z + Math.cos(a) * front, r: f.thing === 'bed' ? 1.5 : 1.25, own: true, face: 1, yaw: a });
    });
    this.group.add(solid.mesh(MAT, false, false), glow.mesh(this.glowMat, false, false));
    Object.assign(this.data, { boxes, things });
  }
  preview(it, ok) {
    const key = it ? `${it.t}:${it.x}:${it.z}:${it.r}:${ok}` : '';
    if (key === this.ghostKey) return;
    this.ghostKey = key;
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost.geometry.dispose(); this.ghost = null; }
    if (!it) return;
    const b = new Builder();
    piece(it, b, b);
    this.ghostMat.color.set(ok ? '#4dff6a' : '#ff4d4d');
    this.ghost = b.mesh(this.ghostMat, false, false); this.scene.add(this.ghost);
  }
}

// Wohin mit dem neuen Stück? Vor die Figur, im Raum, Wandschmuck an die nächste Wand
export function placeAt(t, player, yaw, r) {
  const f = FURN[t], { L, D } = HOME, snap = v => Math.round(v * 4) / 4;
  let x = player.x - HOME.x + Math.sin(yaw) * 1.3, z = player.z - HOME.z + Math.cos(yaw) * 1.3;
  if (f.wall) {
    const walls = [[z + D, 0], [x + L, 1], [D - z, 2], [L - x, 3]].sort((a, b) => a[0] - b[0]);
    r = walls[0][1];
    const half = f.w / 2 + 0.05;
    if (r % 2 === 0) { x = Math.min(L - half, Math.max(-L + half, snap(x))); z = r === 0 ? -D + 0.03 : D - 0.03; }
    else { z = Math.min(D - half, Math.max(-D + half, snap(z))); x = r === 1 ? -L + 0.03 : L - 0.03; }
    return { t, x, z, r };
  }
  const [w, d] = footprint({ t, r }), mx = Math.max(0, L - w / 2), mz = Math.max(0, D - d / 2);
  return { t, x: Math.min(mx, Math.max(-mx, snap(x))), z: Math.min(mz, Math.max(-mz, snap(z))), r };
}
export function whyNot(it, items, player) {
  const f = FURN[it.t];
  if (f.wall) return it.z > 0 && it.r === 2 && Math.abs(it.x - HOME.door) < 0.75 + f.w / 2 ? 'Da ist die Tür.' : '';
  if (f.flat) return '';
  const [w, d] = footprint(it);
  const hit = (x, z, hw, hd) => Math.abs(it.x - x) < w / 2 + hw - 0.08 && Math.abs(it.z - z) < d / 2 + hd - 0.08;
  if (hit(HOME.door, HOME.D - 0.4, 0.6, 0.4)) return 'Nicht vor die Tür stellen.';
  if (items.some(o => !FURN[o.t].flat && !FURN[o.t].wall && hit(o.x, o.z, footprint(o)[0] / 2, footprint(o)[1] / 2))) return 'Da steht schon was.';
  if (hit(player.x - HOME.x, player.z - HOME.z, 0.3, 0.3)) return 'Da stehst du selbst.';
  return '';
}
