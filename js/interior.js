// Begehbarer Wohnwagen: unten fest, oben (Wände, Dach) ausblendbar, sobald man drin steht
import { Builder, SIDING, RIBS } from './util.js';

const JUNK = ['#8a5a3c', '#5d6b73', '#b34a3a', '#3f6f8f', '#c2a33a', '#77804f'];

import { shell } from './home.js';
export function buildTrailer(o, x, z, color, f, len, own, style) { // style: dein eigener Wohnwagen, frei eingerichtet
  const b = o.b, d = o.d, r = o.r, L = len / 2, D = 2.1, top = new Builder(), glow = new Builder();
  const Z = lz => z + f * lz;                       // f = Seite mit der Tür
  const door = x - len * 0.15, gap = 0.75;
  const solid = (x1, z1, x2, z2) => o.boxes.push([Math.min(x1, x2), Math.min(Z(z1), Z(z2)), Math.max(x1, x2), Math.max(Z(z1), Z(z2))]);
  const box = (t, lx, y, lz, w, h, dp, c, rx = 0, ry = 0, rz = 0) => t.add('box', x + lx, y, Z(lz), w, h, dp, c, rx * f, ry, rz);

  // ---- Hülle ----
  if (style) shell(b, top, x, z, style);
  else for (let i = 0; i < 9; i++) box(b, 0, 0.02, -D + 0.23 + i * 0.467, len, 0.06, 0.455, i % 2 ? '#8b6a48' : '#99764f');
  const wall = (t, x1, x2, lz, y, h, c) => t.add('box', (x1 + x2) / 2, y + h / 2, Z(lz), x2 - x1, h, 0.14, c, 0, 0, 0, h > 0.5 ? SIDING : -1);
  const sides = (t, y, h) => {
    wall(t, x - L, x + L, -D, y, h, color);
    wall(t, x - L, door - gap, D, y, h, color);
    wall(t, door + gap, x + L, D, y, h, color);
    for (const s of [-1, 1]) {
      t.add('box', x + s * L, y + h / 2, z, 0.14, h, D * 2 + 0.14, color, 0, 0, 0, SIDING);
      for (const lz of [-D, D]) t.add('cyl', x + s * (L - 0.02), y + h / 2, z + lz * 0.99, 0.34, h + 0.02, 0.34, '#d9d6ca'); // runde Eckleisten
    }
  };
  sides(b, 0, 1.05); sides(top, 1.05, 1.65);
  wall(top, door - gap, door + gap, D, 2.3, 0.4, color);
  solid(x - L - 0.07, -D - 0.1, x + L + 0.07, -D + 0.1);
  solid(x - L - 0.07, D - 0.1, door - gap, D + 0.1);
  solid(door + gap, D - 0.1, x + L + 0.07, D + 0.1);
  for (const s of [-1, 1]) solid(x + s * L - 0.1, -D, x + s * L + 0.1, D);
  // Zierstreifen, Radkästen, Deichsel
  const trim = r.pick(JUNK);
  for (const lz of [-D - 0.08, D + 0.08]) {
    if (lz < 0) box(b, 0, 0.95, lz, len, 0.16, 0.03, trim);
    else { wall(b, x - L, door - gap, lz, 0.87, 0.16, trim); wall(b, door + gap, x + L, lz, 0.87, 0.16, trim); }
    for (const s of [0.2, 0.34]) { b.add('torus', x + s * len, 0.38, Z(lz * 1.03), 1.05, 1.05, 1.2, '#1f2125'); b.add('cyl', x + s * len, 0.38, Z(lz * 1.05), 0.34, 0.08, 0.34, '#b9bec3', Math.PI / 2); }
  }
  box(b, L + 0.7, 0.3, 0, 1.4, 0.1, 0.12, '#444a50'); b.add('cyl', x + L + 1.35, 0.17, z, 0.09, 0.34, 0.09, '#444a50');
  // Dach
  top.add('cyl', x, 2.72, z, 0.95, len + 0.2, D * 2 + 0.2, '#d4d0c2', 0, 0, Math.PI / 2);
  for (let i = 1; i < len / 1.6; i++) top.add('cyl', x - L + i * 1.6, 2.72, z, 1.0, 0.07, D * 2 + 0.25, '#b9b5a7', 0, 0, Math.PI / 2); // Blechstöße
  box(top, 0, 2.74, 0, len + 0.24, 0.1, D * 2 + 0.26, '#a9a596');
  box(top, -L * 0.5, 3.18, 0, 0.9, 0.18, 0.9, '#8d9499');
  top.add('cyl', x + L * 0.45, 3.5, z, 0.05, 0.9, 0.05, '#777777').add('cyl', x + L * 0.45, 3.95, z, 0.9, 0.06, 0.9, '#e4e4e4', 0.9 * f);
  if (r() < 0.5) top.add('torus', x + L * 0.1, 3.22, z, 1.0, 1.0, 1.0, '#24262a', Math.PI / 2);
  for (let i = 0; i < 6; i++) box(top, r.range(-L + 0.6, L - 0.6), r.range(1.2, 2.5), -D - 0.075, r.range(0.2, 0.8), r.range(0.08, 0.35), 0.01, '#96643f');
  // Fenster mit Rahmen, Gardine und Blumenkasten
  const curtain = r.pick(['#e86a8f', '#f2d14b', '#6aa9e8', '#c4392f']);
  const win = (lx, lz) => {
    const out = Math.sign(lz);
    box(top, lx, 1.75, lz + out * 0.08, 1.44, 0.94, 0.05, '#f4f1e6');
    box(glow, lx, 1.75, lz + out * 0.115, 1.22, 0.74, 0.02, '#7fb6d6'); box(glow, lx, 1.75, lz - out * 0.09, 1.22, 0.74, 0.02, '#a8d4ea');
    box(top, lx, 1.75, lz + out * 0.13, 0.05, 0.76, 0.02, '#f4f1e6');
    for (const s of [-1, 1]) box(top, lx + s * 0.5, 1.77, lz + out * 0.14, 0.24, 0.72, 0.02, curtain);
    if (r() < 0.55) { box(top, lx, 1.2, lz + out * 0.2, 1.3, 0.16, 0.22, '#8a5a3a'); for (let i = 0; i < 6; i++) top.add('rock', x + lx - 0.5 + i * 0.2, 1.36, Z(lz + out * 0.2), 0.16, 0.18, 0.16, r.pick(['#e8483a', '#ffd23a', '#ff85b0', '#4f9a3c'])); }
  };
  win(len * 0.16, D); win(len * 0.37, D); win(-len * 0.38, D); win(-len * 0.2, -D); win(len * 0.3, -D);
  // Offene Tür, Vordach, Holzdeck, Lampe
  d.add('box', door - gap - 0.06, 1.12, Z(D + 0.72), 0.08, 2.2, 1.35, '#7a4f36').add('ball', door - gap, 1.1, Z(D + 1.2), 0.1, 0.1, 0.1, '#e8c24a');
  o.boxes.push([door - gap - 0.14, Math.min(Z(D), Z(D + 1.4)), door - gap, Math.max(Z(D), Z(D + 1.4))]);
  for (let i = 0; i < 4; i++) box(b, door - x, 0.035, D + 0.3 + i * 0.36, 2.4, 0.07, 0.32, i % 2 ? '#a8875c' : '#96774f');
  for (let i = 0; i < 6; i++) box(top, door - x - 1.25 + i * 0.5, 2.52, D + 0.65, 0.5, 0.06, 1.35, i % 2 ? '#f4f1e6' : curtain, 0.22);
  box(glow, door - x + gap + 0.2, 2.2, D + 0.12, 0.16, 0.22, 0.1, '#fff0a0');
  // Gasflasche, Blumentopf, Hausnummer
  d.add('cyl', x + L - 0.5, 0.4, Z(D + 0.35), 0.45, 0.7, 0.45, '#d8442f').add('cyl', x + L - 0.5, 0.82, Z(D + 0.35), 0.16, 0.14, 0.16, '#777777');
  d.add('cyl', door + 1.15, 0.2, Z(D + 0.4), 0.4, 0.4, 0.4, '#b9622e').add('rock', door + 1.15, 0.6, Z(D + 0.4), 0.55, 0.6, 0.55, '#4f9a3c');
  box(d, door - x + 1.2, 1.55, D + 0.09, 0.4, 0.28, 0.03, '#2c4a8f');

  if (!style) {
  // ---- Einrichtung ----
  // Bett
  box(b, -L + 0.95, 0.28, -1.05, 1.75, 0.5, 1.9, '#6e4d33'); box(b, -L + 0.95, 0.6, -1.05, 1.65, 0.16, 1.82, '#e8e4d4');
  box(d, -L + 1.25, 0.71, -1.0, 1.05, 0.1, 1.84, own ? '#3f6fc4' : r.pick(['#b23b6b', '#5f7f48', '#c46a2a']));
  box(d, -L + 0.4, 0.75, -1.05, 0.42, 0.16, 1.0, '#ffffff', 0, 0.12);
  solid(x - L, -D, x - L + 1.85, -0.1);
  // Kühlschrank und Küchenzeile
  box(b, -0.5, 0.82, -1.68, 0.85, 1.6, 0.68, '#e9eef0'); box(d, -0.18, 1.2, -1.32, 0.05, 0.45, 0.05, '#8d9499');
  for (let i = 0; i < 4; i++) box(d, -0.75 + r() * 0.4, 0.8 + r() * 0.6, -1.33, 0.13, 0.13, 0.02, r.pick(['#ff4d4d', '#ffd23a', '#4dd2ff']));
  box(b, 1.05, 0.46, -1.7, 2.0, 0.88, 0.66, '#b7905f'); box(b, 1.05, 0.93, -1.7, 2.08, 0.07, 0.72, '#5a5f66');
  for (const lx of [0.45, 1.05, 1.65]) { box(d, lx, 0.55, -1.36, 0.5, 0.6, 0.02, '#a07c4f'); box(d, lx + 0.18, 0.62, -1.34, 0.05, 0.14, 0.03, '#d9d9d9'); }
  for (const lx of [0.4, 0.75]) d.add('cyl', x + lx, 0.99, Z(-1.7), 0.3, 0.04, 0.3, '#222428');
  d.add('cyl', x + 0.4, 1.1, Z(-1.7), 0.34, 0.18, 0.34, '#9aa0a6');
  for (let i = 0; i < 4; i++) d.add('cyl', x + 1.45 + i * 0.05, 1.0 + i * 0.045, Z(-1.72 + (i % 2) * 0.04), 0.36, 0.035, 0.36, '#f4f1e6');
  d.add('cyl', x + 1.95, 1.12, Z(-1.55), 0.14, 0.32, 0.14, '#2f8f4a');
  solid(x - 0.95, -D, x + 2.1, -1.32);
  // Sofa an der Stirnseite
  const sofa = own ? '#7a4f7a' : r.pick(['#8c5a45', '#5f6f4a', '#a86a32']);
  box(b, L - 0.55, 0.3, -0.55, 0.85, 0.42, 2.3, sofa); box(b, L - 0.22, 0.75, -0.55, 0.24, 0.6, 2.3, sofa);
  for (const lz of [-1.72, 0.62]) box(b, L - 0.55, 0.52, lz, 0.9, 0.5, 0.22, sofa);
  box(d, L - 0.45, 0.62, -1.3, 0.3, 0.3, 0.42, '#e8c24a', 0, 0.3, 0.2);
  solid(x + L - 1.0, -1.85, x + L, 0.75);
  // Couchtisch mit Aschenbecher, Dosen, Pizzakarton
  box(b, L - 1.95, 0.42, -0.5, 0.75, 0.07, 0.95, '#8a6a48');
  for (const [a, c] of [[-0.28, -0.35], [0.28, -0.35], [-0.28, 0.35], [0.28, 0.35]]) box(d, L - 1.95 + a, 0.2, -0.5 + c, 0.07, 0.4, 0.07, '#6e4d33');
  box(d, L - 1.85, 0.49, -0.7, 0.45, 0.06, 0.45, '#d9b98a', 0, 0.4);
  d.add('cyl', x + L - 2.1, 0.49, Z(-0.25), 0.22, 0.06, 0.22, '#55595f');
  for (let i = 0; i < 3; i++) d.add('cyl', x + L - 2.2 + i * 0.2, 0.55, Z(-0.45 + i * 0.17), 0.11, 0.2, 0.11, i % 2 ? '#c4392f' : '#c7ccd1');
  solid(x + L - 2.3, -0.95, x + L - 1.6, -0.05);
  // Röhrenfernseher
  const tx = L - 2.0;
  box(b, tx, 0.3, 1.7, 1.2, 0.55, 0.55, '#6e4d33'); box(b, tx, 0.93, 1.72, 0.95, 0.7, 0.55, '#3a3d42');
  box(glow, tx - 0.1, 0.95, 1.43, 0.62, 0.48, 0.02, '#8ec6ff');
  for (const s of [-1, 1]) d.add('cyl', x + tx + s * 0.18, 1.55, Z(1.72), 0.025, 0.6, 0.025, '#bbbbbb', 0, 0, s * -0.55);
  solid(x + tx - 0.6, 1.4, x + tx + 0.6, D);
  // Teppich, Poster, Kisten, Müll
  box(d, 0.9, 0.06, 0.1, 2.3, 0.015, 1.5, '#a8434a'); box(d, 0.9, 0.07, 0.1, 1.9, 0.012, 1.1, '#e8c98a'); box(d, 0.9, 0.078, 0.1, 1.4, 0.01, 0.7, '#a8434a');
  for (const [lx, c] of [[-L + 0.9, '#e8483a'], [2.9, '#3fb0c9']]) { box(d, lx, 0.82, -D + 0.09, 0.75, 0.42, 0.02, c); box(d, lx, 0.86, -D + 0.105, 0.3, 0.18, 0.01, '#fff0a0'); }
  for (let i = 0; i < 3; i++) box(d, -L + 0.4, 0.15 + i * 0.27, 1.65, 0.62, 0.25, 0.6, i % 2 ? '#c4392f' : '#2f7a4a', 0, r.range(-0.15, 0.15));
  solid(x - L, 1.3, x - L + 0.75, D);
  for (let i = 0; i < 12; i++) d.add('cyl', x + r.range(-L + 2.2, L - 2.6), 0.11, Z(r.range(-1, 1.7)), 0.11, 0.2, 0.11, r.pick(['#c7ccd1', '#c4392f', '#2f8f4a']), Math.PI / 2, r() * 6);
  for (let i = 0; i < 3; i++) box(d, r.range(-2.6, -1.6), 0.08 + i * 0.07, 1.5, 0.6, 0.06, 0.6, '#d9b98a', 0, r.range(-0.3, 0.3));

  if (own) o.thing('bed', x - L + 1.2, Z(0.25), 1.5);
  o.thing('fridge', x - 0.5, Z(-0.85), 1.25, { own });
  o.thing('tv', x + tx, Z(0.85), 1.1);
  o.thing('sofa', x + L - 0.65, Z(-0.55), 1.3, { face: 1, yaw: -Math.PI / 2 });
  }
  o.tops.push({ top, glow });
  o.rooms.push({ home: !!style, box: [x - L, z - D, x + L, z + D], top: o.tops.length - 1, own, door: { x: door, z: Z(D), dx: 0, dz: f } });
  if (!own) { o.thing('stash', x + 1.3, Z(-0.85), 1.0); o.thing('loot', x - L + 2.2, Z(-0.9), 1.0); }
  d.add('box', x, 0.008, z, len + 1.2, 0.015, D * 2 + 1.0, '#4f6a34'); // Schlagschatten
  o.map.push([x - L, z - D, len, D * 2, color]);
}
