// Wohngebiet, Obdachlosenlager, Gang-Hauptquartier und Schrottplatz
import { GANGS, gangOf } from './zones.js';
import { RIBS } from './util.js';

function house(c, x, z, color, roof, face) {
  const b = c.b, d = c.d, w = 11, dp = 8;
  c.solid(x, z, w, 3.6, dp, color);
  for (const s of [-1, 1]) b.add('box', x, 4.55, z + s * dp * 0.24, w + 0.8, 0.22, dp * 0.6, roof, s * 0.5, 0, 0, RIBS);
  b.add('box', x, 4.2, z, w - 0.2, 1.3, dp * 0.45, color).add('box', x + 3, 5.4, z - 1.5, 0.8, 1.6, 0.8, '#8a4a3a');
  const f = z + face * dp / 2;
  d.add('box', x, 1.15, f, 1.3, 2.3, 0.1, '#5a3a2a').add('ball', x + 0.4, 1.15, f + face * 0.08, 0.12, 0.12, 0.12, '#ffd23a').add('box', x, 2.55, f + face * 0.5, 2.2, 0.12, 1, roof);
  for (const s of [-3.6, 3.6]) {
    d.add('box', x + s, 1.9, f, 2.3, 1.5, 0.06, '#f6f6f2');
    c.glow.add('box', x + s, 1.9, f + face * 0.04, 2.0, 1.2, 0.02, '#fff2c0');
    d.add('box', x + s, 1.9, f + face * 0.07, 0.07, 1.2, 0.02, '#f6f6f2').add('box', x + s, 1.05, f + face * 0.2, 2.4, 0.22, 0.4, '#7a5637');
    for (let i = 0; i < 6; i++) d.add('rock', x + s - 1 + i * 0.4, 1.25, f + face * 0.2, 0.28, 0.26, 0.28, i % 2 ? '#e8483a' : '#ff85b0');
  }
  c.map.push([x - w / 2, z - dp / 2, w, dp, color]);
  c.enterable(x, z, w, dp, face > 0 ? 0 : 2, { type: 'wohnung', name: 'Einfamilienhaus', free: true }); c.mailbox(x + 2.6, z + face * (dp / 2 + 5), face, c.r.pick(['#c9cdd2', '#3a4048', '#8a3a2a']));
}
const hedge = (c, x, z, w, dp) => { c.solid(x, z, w, 0.9, dp, '#3f7f38'); };

export const PLACES = {
  friend(c) {
    const X = c.X, Z = c.Z, r = c.r;
    const who = c.cx === 1 ? 'ralle' : c.cx === -3 ? 'tina' : 'kalle';
    c.rect(18, 22, 36, 24, 0.035, '#a98c5c');
    c.trailer(X + 36, Z + 18, { ralle: '#e8a15c', tina: '#9fd0c7', kalle: '#c9d98f' }[who], 1, 12);
    if (who === 'ralle') { c.sofa(X + 27, Z + 30, 1); c.grill(X + 46, Z + 28); c.flamingo(X + 24, Z + 24); c.fire(X + 33, Z + 40); c.car(X + 50, Z + 46, '#b34a3a'); c.gnome(X + 45, Z + 22); }
    else if (who === 'tina') { for (const [x, z, col] of [[20, 34, '#3f6f8f'], [52, 34, '#c2a33a'], [30, 50, '#77804f']]) c.car(X + x, Z + z, col); for (let i = 0; i < 6; i++) c.tire(X + 46, Z + 24, 0.14 + i * 0.28); c.solid(X + 24, Z + 20, 5, 2.6, 4, '#5a7a8a'); }
    else { for (let i = 0; i < 9; i++) c.tree(X + 12 + i * 5.6, Z + 56, 1.2); c.solid(X + 50, Z + 26, 3, 2, 3, '#8a6a48'); c.fire(X + 46, Z + 36); c.sofa(X + 26, Z + 32, 1); for (let i = 0; i < 10; i++) c.bottle(X + r.range(22, 50), Z + r.range(34, 46)); }
    c.bin(X + 48, Z + 18);
    c.map.push([X + 30, Z + 15, 12, 6, '#ffd21f']);
  },
  puff(c) {
    const X = c.X, Z = c.Z, r = c.r, b = c.b, d = c.d;
    c.rect(12, 12, 48, 48, 0.03, '#7a6a70');
    c.solid(X + 36, Z + 24, 22, 4.4, 10, '#c4587a');
    b.add('box', X + 36, 4.6, Z + 24, 23, 0.4, 11, '#3a2030').add('box', X + 36, 5.6, Z + 28, 9, 1.6, 0.25, '#2a1020');
    for (let i = 0; i < 9; i++) c.glow.add('ball', X + 32.4 + i * 0.9, 5.6 + (i % 2) * 0.3, Z + 28.2, 0.5, 0.5, 0.15, i % 2 ? '#ff3fa4' : '#ffd23a');
    d.add('box', X + 36, 1.4, Z + 29.05, 2.2, 2.8, 0.08, '#4a1020').add('box', X + 36, 3.1, Z + 29.8, 4.4, 0.14, 1.8, '#c4262f');
    for (const s of [-8, -4.5, 4.5, 8]) c.glow.add('box', X + 36 + s, 2, Z + 29.04, 2, 1.5, 0.03, '#ff4a6a');
    c.cyl(X + 33, Z + 31, 0.3, 1.1, '#e0b21c', true); c.cyl(X + 39, Z + 31, 0.3, 1.1, '#e0b21c', true);
    for (const x of [18, 54]) c.car(X + x, Z + 48, r.pick(['#b34a3a', '#dcdcd4', '#3f6f8f']));
    c.bin(X + 52, Z + 32);
    c.enterable(X + 36, Z + 24, 22, 10, 0, { type: 'puff', name: 'Rote Laterne', public: true, shop: 'puff', step: 1.4 });
    c.map.push([X + 25, Z + 19, 22, 10, '#ff3fa4']);
  },
  suburb(c) {
    const X = c.X, Z = c.Z, r = c.r, d = c.d;
    for (const [qx, qz] of [[23, 23], [50, 23], [23, 50], [50, 50]]) {
      const x = X + qx, z = Z + qz, face = qz < 30 ? 1 : -1;
      house(c, x, z - face * 4, r.pick(['#f2ead8', '#cfe0ea', '#f0d7c4', '#dbe8cc']), r.pick(['#a8432f', '#3f4a5a', '#7a4a32']), face);
      c.rect(x - X - 1.2, z - Z - (face > 0 ? 0 : 12), 2.4, 12, 0.035, '#d8d2c4');
      for (const s of [-7, 7]) hedge(c, x + s, z + face * 8, 9, 0.7);
      for (let i = 0; i < 12; i++) { const fx = x + r.pick([-1, 1]) * r.range(2.5, 10), fz = z + face * r.range(1, 6); d.add('rock', fx, 0.2, fz, 0.4, 0.3, 0.4, '#4c8f35').add('ball', fx, 0.42, fz, 0.2, 0.2, 0.2, r.pick(['#ffffff', '#ffd23a', '#c46ad8', '#ff6a4a'])); }
      d.add('box', x + 9, 0.6, z + face * 9.5, 0.5, 1.2, 0.5, '#3a5a9a');
      if (r() < 0.5) c.car(x - 8, z + face * 3.5, r.pick(['#2f5f9a', '#d8d8d8', '#1c1c22', '#9a2f2f']));
      else c.tree(x - 9, z + face * 3, 1.1);
    }
  },
  mode(c) {
    const X = c.X, Z = c.Z, b = c.b, d = c.d;
    c.rect(12, 12, 48, 48, 0.03, '#c8c2b4');
    c.solid(X + 36, Z + 24, 22, 5, 11, '#f4f1ea');
    b.add('box', X + 36, 5.2, Z + 24, 22.8, 0.45, 11.8, '#2a2a32').add('box', X + 36, 4.2, Z + 29.6, 9, 1, 0.12, '#c4398a');
    for (const s of [-7, 7]) {
      c.glow.add('box', X + 36 + s, 1.8, Z + 29.53, 6.4, 2.8, 0.03, '#fff4d8');
      for (const k of [-1.8, 0, 1.8]) d.add('cyl', X + 36 + s + k, 1.4, Z + 29.65, 0.5, 1.2, 0.3, c.r.pick(['#c4392f', '#3f6fc4', '#2f8a5a', '#d8a02a'])).add('ball', X + 36 + s + k, 2.25, Z + 29.65, 0.34, 0.4, 0.3, '#e8d8c8');
    }
    d.add('box', X + 36, 1.3, Z + 29.55, 2.4, 2.6, 0.08, '#3a5a6a').add('box', X + 36, 2.9, Z + 30.3, 4, 0.14, 1.8, '#c4398a');
    for (const s of [-1, 1]) { c.tree(X + 36 + s * 15, Z + 36, 0.9); d.add('box', X + 36 + s * 7, 0.5, Z + 42, 3, 0.14, 0.9, '#8a6a48').add('box', X + 36 + s * 7, 0.9, Z + 41.6, 3, 0.6, 0.12, '#8a6a48'); }
    c.enterable(X + 36, Z + 24, 22, 11, 0, { type: 'mode', name: 'Boutique Chic & Billig', public: true, shop: 'mode', step: 1.3 });
    for (let i = 0; i < 3; i++) c.car(X + 20 + i * 16, Z + 52, c.r.pick(['#2f5f9a', '#d8d8d8', '#9a2f2f']));
    c.map.push([X + 25, Z + 18.5, 22, 11, '#c4398a']);
  },
  barber(c) {
    const X = c.X, Z = c.Z, b = c.b, d = c.d;
    c.rect(18, 16, 36, 36, 0.03, '#c8c2b4');
    c.solid(X + 36, Z + 25, 14, 4.2, 9, '#dfe6ea');
    b.add('box', X + 36, 4.4, Z + 25, 14.8, 0.4, 9.8, '#2a3350').add('box', X + 36, 3.5, Z + 29.56, 7, 0.9, 0.1, '#b8232a').add('box', X + 36, 3.5, Z + 29.62, 4.6, 0.22, 0.02, '#f4f1e6');
    for (const s of [-4.4, 4.4]) c.glow.add('box', X + 36 + s, 1.7, Z + 29.53, 3.6, 2.2, 0.03, '#fff4d8');
    d.add('box', X + 36, 1.3, Z + 29.55, 2, 2.6, 0.08, '#3a5a6a');
    // Barbierstange
    for (const s of [-1.6, 1.6]) { for (let i = 0; i < 8; i++) d.add('cyl', X + 36 + s, 0.9 + i * 0.22, Z + 29.75, 0.26, 0.22, 0.26, ['#c4262f', '#f4f1e6', '#2f5f9a', '#f4f1e6'][i % 4]); d.add('ball', X + 36 + s, 2.75, Z + 29.75, 0.34, 0.34, 0.34, '#c6cbd0'); }
    d.add('box', X + 30, 0.5, Z + 33, 2.6, 0.14, 0.8, '#8a6a48').add('box', X + 30, 0.9, Z + 32.6, 2.6, 0.6, 0.12, '#8a6a48');
    c.tree(X + 48, Z + 36, 0.9); c.bin(X + 44.5, Z + 27);
    c.enterable(X + 36, Z + 25, 14, 9, 0, { type: 'barber', name: 'Salon Schnittig', public: true, shop: 'barber', step: 1.3 });
    c.map.push([X + 29, Z + 20.5, 14, 9, '#2fb8c8']);
  },
  slum(c) {
    const X = c.X, Z = c.Z, r = c.r, d = c.d, b = c.b;
    for (let i = 0; i < 11; i++) {
      const x = X + r.range(14, 58), z = Z + r.range(14, 58), col = r.pick(['#4a6a8a', '#8a5a3a', '#5f7a4a', '#7a4a6a']), k = r();
      if (k < 0.45) { // Zelt
        for (const s of [-1, 1]) b.add('box', x + s * 0.72, 0.85, z, 0.1, 2.2, 2.8, col, 0, 0, s * 0.7);
        d.add('box', x, 0.06, z, 2.4, 0.08, 2.7, '#4a4a3a').add('box', x + 0.5, 1.2, z + 1.42, 0.5, 0.4, 0.03, '#9a8a6a');
        c.circles.push([x, z, 1.2]);
      } else if (k < 0.75) { // Pappbude
        c.solid(x, z, 2.6, 1.5, 2, '#a8845a'); b.add('box', x, 1.6, z, 3, 0.1, 2.4, '#6a7a84', 0, 0, 0.1); d.add('box', x - 0.4, 0.55, z + 1.02, 0.9, 1.1, 0.04, '#2a2018');
      } else { // Matratze mit Zeug
        d.add('box', x, 0.18, z, 2.2, 0.34, 1.1, '#c8bfae', 0, r() * 3).add('box', x + 0.3, 0.37, z, 0.6, 0.02, 0.5, '#8a7a4a').add('box', x - 0.8, 0.45, z, 0.5, 0.22, 0.7, '#d8d0c0');
      }
    }
    c.fire(X + 36, Z + 36); c.fire(X + 20, Z + 46); c.sofa(X + 36, Z + 32, 1); c.sofa(X + 36, Z + 40, -1);
    for (let i = 0; i < 110; i++) c.litter(X + r.range(11, 62), Z + r.range(11, 62));
    for (let i = 0; i < 16; i++) d.add('ball', X + r.range(12, 62), 0.35, Z + r.range(12, 62), r.range(0.6, 1.1), 0.7, r.range(0.6, 1.1), r.pick(['#22242a', '#2f3a55', '#3a3a3a']));
    for (let i = 0; i < 7; i++) c.bottle(X + r.range(14, 58), Z + r.range(14, 58));
    c.bin(X + 58, Z + 20); c.bin(X + 58, Z + 23);
    DECOcart(c, X + 46, Z + 48); DECOcart(c, X + 18, Z + 18);
  },
  hq(c) {
    const X = c.X, Z = c.Z, r = c.r, b = c.b, d = c.d, id = gangOf(c.cx, c.cz) || 'ratten', g = GANGS[id];
    c.rect(12, 12, 48, 48, 0.03, '#8a857a');
    c.solid(X + 36, Z + 20, 24, 4.6, 10, g.color);
    b.add('box', X + 36, 4.8, Z + 20, 24.8, 0.4, 10.8, '#3a3a40').add('box', X + 36, 3.6, Z + 25.06, 14, 1.1, 0.12, g.accent);
    d.add('box', X + 36, 1.4, Z + 25.05, 2.4, 2.8, 0.08, '#1a1410');
    for (const s of [-8, 8]) c.glow.add('box', X + 36 + s, 1.9, Z + 25.04, 3.2, 1.4, 0.03, '#ffdc90');
    for (const x of [14, 58]) { c.cyl(X + x, Z + 30, 0.25, 7, '#777777', true); b.add('box', X + x + 1.3, 6.3, Z + 30, 2.4, 1.4, 0.08, g.color).add('box', X + x + 1.3, 6.3, Z + 30.06, 1.2, 0.3, 0.02, g.accent); }
    // Palettenmauer, Feuertonnen, Sofas
    for (let x = 14; x <= 58; x += 4) if (x < 30 || x > 42) { c.solid(X + x, Z + 58, 3.4, 1.3, 0.7, '#8a6a48'); d.add('box', X + x, 0.8, Z + 57.6, 2.4, 0.5, 0.05, g.color); }
    c.fire(X + 24, Z + 40); c.fire(X + 48, Z + 40); c.sofa(X + 24, Z + 36, 1); c.sofa(X + 48, Z + 36, 1);
    c.enterable(X + 36, Z + 20, 24, 10, 0, { type: 'hq', name: 'Hauptquartier', sell: false }); c.thing('boss', X + 39, Z + 28, 0.1, { gang: id });
    if (!g.bikes) for (let i = 0; i < 3; i++) c.car(X + 18 + i * 18, Z + 50, g.color);
    for (let i = 0; i < 6; i++) c.bottle(X + r.range(16, 56), Z + r.range(28, 52));
    c.map.push([X + 24, Z + 15, 24, 10, g.color]);
  },
  schrott(c) {
    const X = c.X, Z = c.Z, r = c.r, b = c.b, d = c.d;
    c.rect(12, 12, 48, 48, 0.03, '#8d7350');
    const RUST = ['#8a5a3c', '#5d6b73', '#b34a3a', '#3f6f8f', '#c2a33a', '#77804f'];
    for (const [sx, sz] of [[17, 18], [17, 33], [17, 48], [30, 54], [54, 52]]) {
      const x = X + sx, z = Z + sz;
      for (let k = 0; k < 3; k++) { const col = r.pick(RUST), ox = r.range(-0.4, 0.4); b.add('box', x + ox, 0.45 + k * 1.15, z, 4.2, 0.7, 2, col, 0, r.range(-0.15, 0.15), r.range(-0.05, 0.05)).add('box', x + ox - 0.3, 0.95 + k * 1.15, z, 2.1, 0.4, 1.8, col); }
      c.boxes.push([x - 2.2, z - 1.1, x + 2.2, z + 1.1]);
    }
    c.solid(X + 50, Z + 18, 8, 3, 5, '#5a7a8a'); b.add('box', X + 50, 3.2, Z + 18, 8.6, 0.2, 5.6, '#3a3a40').add('box', X + 50, 2.4, Z + 20.56, 5, 0.8, 0.1, '#ffd23a');
    c.glow.add('box', X + 48, 1.6, Z + 20.53, 1.6, 1.2, 0.03, '#ffdc90');
    // Kran mit Magnet
    c.solid(X + 36, Z + 30, 3, 1.6, 3, '#d8a02a'); b.add('cyl', X + 36, 5, Z + 30, 0.6, 7, 0.6, '#d8a02a').add('box', X + 40, 8.4, Z + 30, 10, 0.5, 0.5, '#d8a02a').add('cyl', X + 44.6, 6.6, Z + 30, 0.07, 3.6, 0.07, '#222222').add('cyl', X + 44.6, 4.7, Z + 30, 2.2, 0.5, 2.2, '#3a3a40');
    for (let i = 0; i < 60; i++) d.add(r.pick(['box', 'rock', 'cyl', 'torus']), X + r.range(38, 50) , r.range(0.1, 1), Z + r.range(36, 46), r.range(0.3, 1.2), r.range(0.2, 0.9), r.range(0.3, 1.2), r.pick(RUST), r() * 3, r() * 3, r() * 3);
    c.circles.push([X + 44, Z + 41, 4]); c.thing('scrap', X + 44, Z + 41, 5.6);
    for (let i = 0; i < 5; i++) c.tire(X + 57, Z + 30, 0.14 + i * 0.28);
    c.enterable(X + 50, Z + 18, 8, 5, 0, { type: 'lager', name: 'Schrottbüro', sell: false }); c.thing('fence', X + 53, Z + 23, 0.1);
    c.map.push([X + 46, Z + 15.5, 8, 5, '#ffd23a']);
  },
};
function DECOcart(c, x, z) {
  c.d.add('box', x, 0.75, z, 1.1, 0.6, 0.7, '#aab0b6').add('box', x, 1.1, z, 0.9, 0.2, 0.5, '#3a5a9a').add('box', x - 0.65, 1.15, z, 0.08, 0.08, 0.75, '#c4392f');
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.28, 0.28]) c.d.add('ball', x + sx, 0.14, z + sz, 0.2, 0.2, 0.12, '#222222').add('cyl', x + sx, 0.32, z + sz, 0.04, 0.4, 0.04, '#999999');
  c.circles.push([x, z, 0.65]);
}
