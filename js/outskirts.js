// Felder und Orte zwischen den Stellplätzen: Acker, Tankstelle, Spielplatz, Bolzplatz
import { STRAW } from './util.js';
const P = {
  farm(c) {
    const r = c.r, X = c.X, Z = c.Z, d = c.d, b = c.b;
    for (let i = 0; i < 13; i++) {
      const z = 14 + i * 2.6;
      c.rect(12, z - 0.7, 34, 1.4, 0.04, '#7a5533');
      
      if (i < 5) { for (let q = -.55; q < 1; q += .9) for (let x = 13; x < 45; x += 1.0) c.crop('weizen', X + x + r.range(-.15, .15), Z + z + q + r.range(-.12, .12), r() < .5 ? r.range(-.2, .2) : Math.PI + r.range(-.2, .2), r.range(.85, 1.12), r.range(.86, 1.14)); }
      else for (let x = 13; x < 45; x += 1.15) if (r() < 0.92) { const px = X + x, pz = Z + z + r.range(-.12, .12), k = r.range(.8, 1.15); if (i < 9) { d.add('ball', px, .2 * k, pz, .5 * k, .4 * k, .5 * k, '#7fb95a'); for (let q = 0; q < 5; q++) { const w = q * 1.26 + x; d.add('ball', px + Math.cos(w) * .27 * k, .16 * k, pz + Math.sin(w) * .27 * k, .42 * k, .1, .34 * k, q % 2 ? '#4f9a3c' : '#5fa848', Math.sin(w) * .7, 0, -Math.cos(w) * .7); } } else { d.add('ball', px, .22 * k, pz, .5 * k, .4 * k, .5 * k, r.pick(['#d8702a', '#e08434', '#c4602a'])).add('cyl', px, .44 * k, pz, .06, .14, .06, '#5f7f32'); if (r() < .6) d.add('ball', px + .35, .1, pz + .2, .4, .08, .32, '#4f8a3c', .2, x); } }
    }
    // Scheune, Silo, Traktor
    c.solid(X + 55, Z + 20, 11, 5, 9, '#a8432f');
    b.add('box', X + 52.2, 5.9, Z + 20, 6.4, 0.3, 9.8, '#5b4a42', 0, 0, 0.5).add('box', X + 57.8, 5.9, Z + 20, 6.4, 0.3, 9.8, '#5b4a42', 0, 0, -0.5)
      .add('box', X + 55, 5.9, Z + 20, 6, 1.6, 8.8, '#a8432f').add('box', X + 55, 1.9, Z + 24.55, 3.6, 3.8, 0.1, '#6e3a26').add('box', X + 55, 1.9, Z + 24.62, 0.18, 4.6, 0.04, '#f4f1e6', 0, 0, 0.75).add('box', X + 55, 1.9, Z + 24.62, 0.18, 4.6, 0.04, '#f4f1e6', 0, 0, -0.75);
    c.cyl(X + 57, Z + 33, 4, 8, '#b9bec3', true); b.add('ball', X + 57, 8, Z + 33, 4, 2.4, 4, '#8d9499');
    c.enterable(X + 55, Z + 20, 11, 9, 0, { type: 'scheune', name: 'Scheune', ceil: 3.4, free: true });
    const tx = X + 53, tz = Z + 46;
    c.solid(tx, tz, 3.4, 0.9, 1.7, '#2f8a3f', 0.6); c.boxes.push([tx - 1.7, tz - 1, tx + 1.7, tz + 1]);
    b.add('box', tx - 0.7, 2.25, tz, 1.5, 1.5, 1.5, '#9fc6d6').add('box', tx - 0.7, 3.1, tz, 1.8, 0.2, 1.8, '#2f8a3f').add('cyl', tx + 1.1, 2.0, tz - 0.4, 0.18, 1.1, 0.18, '#444a50');
    for (const s of [-1.05, 1.05]) b.add('torus', tx - 0.9, 0.85, tz + s, 1.7, 1.7, 2.4, '#1f2125').add('torus', tx + 1.2, 0.5, tz + s, 1.0, 1.0, 1.8, '#1f2125').add('cyl', tx - 0.9, 0.85, tz + s, 0.7, 0.22, 0.7, '#e8c24a', 1.57);
    for (let i = 0; i < 7; i++) { const x = X + r.range(12, 46), z = Z + r.range(50, 61); b.add('bale', x, 0.75, z, 1.5, 1.35, 1.5, '#d2b263', 0, r() * 3, 1.5708, STRAW); c.circles.push([x, z, 0.8]); }
    // Vogelscheuche
    d.add('cyl', X + 29, 1.1, Z + 26, 0.12, 2.2, 0.12, '#6e4d33').add('box', X + 29, 1.6, Z + 26, 1.6, 0.5, 0.3, '#c4392f').add('ball', X + 29, 2.3, Z + 26, 0.6, 0.6, 0.6, '#e2c48a').add('cone', X + 29, 2.75, Z + 26, 1.0, 0.5, 1.0, '#8a6a32');
    for (let i = 0; i < 3; i++) c.thing('scrap', X + 50, Z + 52 + i * 3, 2);
  },
  tanke(c) {
    const X = c.X, Z = c.Z, b = c.b, d = c.d, r = c.r; c.pool.push([X + 25, .06, Z + 35.5, 12, '#eaf4ff'], [X + 44, .06, Z + 27, 7, '#fff0c0']); c.glow.add('box', X + 21, 4.46, Z + 35.5, 1.6, .06, 6, '#f4faff').add('box', X + 29, 4.46, Z + 35.5, 1.6, .06, 6, '#f4faff');
    c.rect(12, 12, 48, 34, 0.03, '#8d8a85');
    c.solid(X + 44, Z + 20, 14, 3.8, 8, '#f4f1e6');
    b.add('box', X + 44, 4.0, Z + 20, 14.6, 0.5, 8.6, '#1f9a8a').add('box', X + 44, 1.6, Z + 24.05, 9, 2.2, 0.08, '#2f4a60');
    for (let i = 0; i < 5; i++) c.glow.add('box', X + 40.5 + i * 1.75, 1.7, Z + 24.12, 1.4, 1.6, 0.02, '#fff0b0');
    for (const x of [18, 32]) for (const z of [31, 40]) c.cyl(X + x, Z + z, 0.4, 4.6, '#d8d8d8', true);
    b.add('box', X + 25, 4.8, Z + 35.5, 17, 0.6, 12, '#d8442f').add('box', X + 25, 5.15, Z + 35.5, 17.2, 0.15, 12.2, '#f4f1e6');
    for (const x of [21, 29]) { c.solid(X + x, Z + 35.5, 0.9, 1.9, 1.8, '#d8442f'); d.add('box', X + x + 0.47, 1.35, Z + 35.5, 0.04, 0.55, 1.1, '#dfe9f0').add('cyl', X + x + 0.55, 0.9, Z + 36.2, 0.08, 1.0, 0.08, '#222222', 0.4); }
    c.cyl(X + 14, Z + 14, 0.5, 7, '#8d9499', true);
    b.add('box', X + 14, 7.8, Z + 14, 3.6, 2.4, 0.5, '#1f9a8a'); c.glow.add('box', X + 14, 8.2, Z + 14.28, 2.8, 0.8, 0.02, '#fff0a0').add('box', X + 14, 7.3, Z + 14.28, 2.8, 0.5, 0.02, '#ffffff');
    c.enterable(X + 44, Z + 20, 14, 8, 0, { type: 'tanke', name: 'Tankstelle', public: true, shop: 'tanke' }); c.cyl(X + 57, Z + 46, .12, 6, '#c6cbd0', true); c.soft.flag(X + 57, Z + 46, 6, ['#d8442f', '#f4f1e6', '#1f9a8a']); c.thing('pump', X + 25, Z + 38.5, 5); c.thing('trash', X + 52, Z + 27, 1.7); c.breakable(X + 52, Z + 27, { r: .5, kind: 'blech' }, o => o.cyl(X + 52, Z + 27, 0.9, 1.1, '#5f7f78', true));
    for (let i = 0; i < 4; i++) c.car(X + 16 + i * 11, Z + 55, r.pick(['#b34a3a', '#3f6f8f', '#c2a33a', '#dcdcd4']));
    for (let i = 0; i < 4; i++) c.tire(X + 56, Z + 40, 0.14 + i * 0.28);
  },
  playground(c) {
    const X = c.X, Z = c.Z, d = c.d, r = c.r;
    c.rect(14, 14, 44, 44, 0.03, '#d8c48c');
    // Schaukel
    for (const x of [18, 26]) for (const s of [-1, 1]) d.add('cyl', X + x, 1.6, Z + 22 + s * 0.8, 0.14, 3.4, 0.14, '#c4392f', -s * 0.42);
    d.add('box', X + 22, 3.15, Z + 22, 8.2, 0.14, 0.14, '#c4392f');
    for (const x of [20.5, 23.5]) { for (const s of [-0.35, 0.35]) d.add('box', X + x + s, 2.0, Z + 22, 0.04, 2.3, 0.04, '#777777'); d.add('box', X + x, 0.85, Z + 22, 0.85, 0.08, 0.35, '#222222'); }
    c.boxes.push([X + 18, Z + 21, X + 26, Z + 23]);
    // Rutsche
    c.solid(X + 40, Z + 24, 1.8, 2.2, 1.8, '#3f8fd8');
    d.add('box', X + 43, 1.2, Z + 24, 4.8, 0.14, 1.2, '#ffd23a', 0, 0, -0.5).add('box', X + 40, 3.3, Z + 24, 2.2, 0.15, 2.2, '#c4392f');
    for (let i = 0; i < 5; i++) d.add('box', X + 38.7 - i * 0.25, 1.9 - i * 0.4, Z + 24, 0.2, 0.08, 1.2, '#8d9499');
    // Sandkasten, Karussell, Wippe
    d.add('cyl', X + 24, 0.14, Z + 44, 7, 0.28, 7, '#86623c').add('cyl', X + 24, 0.2, Z + 44, 6.4, 0.24, 6.4, '#f0d893').add('cone', X + 23, 0.6, Z + 43, 1.2, 0.8, 1.2, '#e8c870').add('cyl', X + 25.5, 0.45, Z + 45, 0.5, 0.4, 0.5, '#e8483a');
    d.add('cyl', X + 44, 0.45, Z + 45, 4, 0.2, 4, '#2f8a3f').add('cyl', X + 44, 0.9, Z + 45, 0.2, 1, 0.2, '#888888');
    for (let i = 0; i < 6; i++) d.add('box', X + 44 + Math.cos(i) * 1.6, 1.05, Z + 45 + Math.sin(i) * 1.6, 0.1, 1.1, 0.1, '#ffd23a');
    c.circles.push([X + 44, Z + 45, 2]);
    d.add('box', X + 34, 0.7, Z + 52, 5, 0.14, 0.45, '#c4392f', 0, 0, 0.18).add('cone', X + 34, 0.3, Z + 52, 0.9, 0.6, 0.9, '#555555');
    for (let i = 0; i < 4; i++) c.thing('bottle', X + r.range(16, 56), Z + r.range(16, 56), 1.3);
  },
  bolz(c) {
    const X = c.X, Z = c.Z, d = c.d, r = c.r;
    c.rect(13, 17, 46, 32, 0.035, '#6f9a45');
    for (const [x, z, w, h] of [[14, 18, 44, 0.2], [14, 47.8, 44, 0.2], [14, 18, 0.2, 30], [57.8, 18, 0.2, 30], [35.9, 18, 0.2, 30]]) c.rect(x, z, w, h, 0.045, '#e8e8e0');
    for (const x of [14, 58]) { for (const z of [29, 37]) c.cyl(X + x, Z + z, 0.2, 2.6, '#f4f4f4', true); d.add('box', X + x, 2.6, Z + 33, 0.2, 0.2, 8, '#f4f4f4'); for (let i = 0; i < 9; i++) d.add('box', X + x + (x < 30 ? -0.8 : 0.8), 1.3, Z + 29 + i, 0.03, 2.5, 0.03, '#d0d0d0'); }
    d.add('ball', X + 34, 0.3, Z + 34, 0.6, 0.6, 0.6, '#f4f4f4').add('rock', X + 34.15, 0.45, Z + 34.2, 0.2, 0.2, 0.2, '#222222');
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) d.add('box', X + 20 + i * 9, 0.3 + k * 0.4, Z + 53 + k * 0.9, 7, 0.14, 0.8, k % 2 ? '#3f6fc4' : '#c4392f');
    c.boxes.push([X + 16, Z + 52.5, X + 51, Z + 55.5]);
    for (let i = 0; i < 6; i++) c.thing('bottle', X + r.range(16, 56), Z + r.range(50, 60), 1.3);
  },
};

export const PLACES = P;

// Überall: Büsche, Baumstümpfe, Holzstapel, Schrott, Schilder – damit kein Feld leer bleibt
export function scatter(c) {
  const r = c.r, d = c.d, X = c.X, Z = c.Z;
  const free = (x, z) => !c.rooms.some(m => x > m.box[0] - 1.5 && x < m.box[2] + 1.5 && z > m.box[1] - 3 && z < m.box[3] + 3);
  // Büsche säumen die Straßen
  for (let i = 12; i < 62; i += 3.4) for (const [x, z] of [[X + i, Z + 10.6], [X + 10.6, Z + i]]) if (r() < 0.4) c.grow(r() < 0.25 ? 'Bush_Common_Flowers' : 'Bush_Common', x, z, r.range(0.55, 1), 0.15);
  for (let i = 0; i < 26; i++) {
    const x = X + r.range(12, 62), z = Z + r.range(12, 62), k = r();
    if (!free(x, z)) continue;
    if (k < 0.2) d.add('cyl', x, 0.22, z, 0.8, 0.44, 0.8, '#7a5637').add('cyl', x, 0.45, z, 0.66, 0.04, 0.66, '#c9a26a');
    else if (k < 0.33) for (let n = 0; n < 5; n++) d.add('cyl', x + (n % 3) * 0.34 + (n > 2) * 0.17, 0.18 + (n > 2) * 0.3, z, 0.32, 1.4, 0.32, '#8a6040', 1.57);
    else if (k < 0.45) c.grow('Rock_Medium_' + (1 + (r() * 3 | 0)), x, z, r.range(0.2, 0.45), 0.1);
    else if (k < 0.55) d.add('box', x, 0.3, z, 1.1, 0.7, 0.8, '#e9eef0', 0, r() * 3, r.range(-0.2, 0.2)).add('box', x, 0.68, z, 0.9, 0.04, 0.6, '#96643f', 0, r() * 3);
    else if (k < 0.65) for (let n = 0; n < 3; n++) d.add('torus', x + r.range(-0.1, 0.1), 0.14 + n * 0.26, z, 1.1, 1.1, 1.1, '#222428', 1.57);
    else if (k < 0.8) for (let n = 0; n < 7; n++) d.add('cone', x + r.range(-0.6, 0.6), 0.45, z + r.range(-0.6, 0.6), 0.14, r.range(0.6, 1.1), 0.14, '#8aa84a', r.range(-0.2, 0.2));
    else c.flat.add('cyl', x, -0.035 + i * 0.0002, z, r.range(1.4, 3.4), 0.1, r.range(1, 2.6), r() < 0.5 ? '#7a6644' : '#6f8a62');
  }
}
