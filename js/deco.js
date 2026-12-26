// Kleinkram, der den Platz lebendig macht (wird nur in der Nähe gezeichnet)
const BRIGHT = ['#e8483a', '#ffd23a', '#4dd2ff', '#ff85b0', '#7ddc5a', '#f4f1e6', '#b06ae8'];

export const DECO = {
  leine(o, x, z) { // Wäscheleine zwischen zwei Pfosten
    if (!o.soft) return; const len = o.r.range(2.6, 3.8), turn = o.r() < .5;
    for (const s of [-.5, .5]) { const px = x + (turn ? 0 : s * len), pz = z + (turn ? s * len : 0); if (o.blocked(px, pz)) return; }
    for (const s of [-.5, .5]) o.cyl(x + (turn ? 0 : s * len), z + (turn ? s * len : 0), .09, 1.95, '#7a6a52', true);
    o.soft.laundry(x, z, len, turn, o.r);
  },
  aushang(o, x, z) { // Schild an Ketten, schaukelt im Wind
    if (!o.soft || o.blocked(x, z)) return; const r = o.r;
    o.cyl(x - .75, z, .1, 2.6, '#5a4a38', true); o.b.add('box', x - .15, 2.55, z, 1.3, .08, .08, '#5a4a38');
    o.soft.board(x, 2.52, z, r.pick([['#8a3a2a', '#f4f1e6', '#8a3a2a'], ['#2f7a4a', '#f4f1e6'], ['#d8b23a', '#3a2c22', '#d8b23a']]), r() * 6);
  },
  tuft(o, x, z) { const r = o.r, c = r.pick(['#5c9a38', '#6fae42', '#4f8a30', '#9aba52']); for (let i = 0; i < 3; i++) o.d.add('cone', x + r.range(-0.18, 0.18), 0.17, z + r.range(-0.18, 0.18), 0.09, r.range(0.24, 0.45), 0.09, c, r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3)); },
  flower(o, x, z) { o.d.add('box', x, 0.15, z, 0.03, 0.3, 0.03, '#4f8a30').add('rock', x, 0.34, z, 0.18, 0.12, 0.18, o.r.pick(BRIGHT)); },
  chair(o, x, z) {
    const c = o.r.pick(BRIGHT), a = o.r() * 6.28, s = Math.sin(a), k = Math.cos(a);
    o.d.add('box', x, 0.45, z, 0.6, 0.06, 0.6, c, 0, a).add('box', x - s * 0.34, 0.8, z - k * 0.34, 0.6, 0.65, 0.06, c, -0.25, a);
    for (const [p, q] of [[-.26, -.26], [.26, -.26], [-.26, .26], [.26, .26]]) o.d.add('cyl', x + p * k + q * s, 0.22, z - p * s + q * k, 0.05, 0.45, 0.05, '#aab0b6');
    o.circles.push([x, z, 0.35]);
  },
  crate(o, x, z) {
    const n = 1 + (o.r() * 3 | 0), c = o.r.pick(['#c4392f', '#2f7a4a', '#2c4a8f']);
    for (let i = 0; i < n; i++) o.d.add('box', x, 0.18 + i * 0.34, z, 0.7, 0.3, 0.5, c, 0, o.r.range(-0.2, 0.2));
    for (let i = 0; i < 6; i++) o.d.add('cyl', x - 0.22 + (i % 3) * 0.22, n * 0.34 + 0.08, z - 0.11 + (i > 2) * 0.22, 0.11, 0.2, 0.11, '#7a4a1a');
    o.circles.push([x, z, 0.4]);
  },
  pool(o, x, z) {
    o.d.add('cyl', x, 0.2, z, 2.6, 0.4, 2.6, o.r.pick(['#3f8fd8', '#ff6a9a'])).add('cyl', x, 0.34, z, 2.3, 0.14, 2.3, '#8ad6e8')
      .add('ball', x + 0.4, 0.5, z - 0.2, 0.4, 0.4, 0.4, '#ffd23a').add('ball', x + 0.55, 0.72, z - 0.2, 0.22, 0.22, 0.22, '#ffd23a').add('cone', x + 0.7, 0.72, z - 0.2, 0.1, 0.18, 0.1, '#ff8a1f', 0, 0, -1.57);
    o.circles.push([x, z, 1.3]);
  },
  parasol(o, x, z) {
    o.d.add('cyl', x, 1.3, z, 0.08, 2.6, 0.08, '#dddddd').add('cone', x, 2.7, z, 2.8, 0.6, 2.8, o.r.pick(BRIGHT)).add('cyl', x, 0.85, z, 1.0, 0.06, 1.0, '#f4f1e6');
    for (let i = 0; i < 3; i++) o.d.add('cyl', x - 0.2 + i * 0.2, 0.99, z + (i - 1) * 0.14, 0.11, 0.22, 0.11, '#c7ccd1');
    o.circles.push([x, z, 0.55]);
  },
  cart(o, x, z) {
    const c = '#b9c0c6', t = o.r() < 0.3 ? 1.4 : 0;
    for (let i = 0; i < 5; i++) o.d.add('box', x - 0.4 + i * 0.2, 0.75, z, 0.03, 0.45, 0.6, c, 0, 0, t);
    for (const s of [-0.3, 0.3]) o.d.add('box', x, 0.98, z + s, 0.9, 0.04, 0.04, c, 0, 0, t).add('box', x, 0.52, z + s, 0.8, 0.04, 0.04, c, 0, 0, t);
    for (const [p, q] of [[-.35, -.25], [.35, -.25], [-.35, .25], [.35, .25]]) o.d.add('cyl', x + p, 0.1, z + q, 0.18, 0.06, 0.18, '#222222', 1.57);
    o.d.add('box', x - 0.5, 1.05, z, 0.05, 0.08, 0.66, '#d8442f'); o.circles.push([x, z, 0.5]);
  },
  bike(o, x, z) {
    const c = o.r.pick(BRIGHT);
    for (const s of [-0.5, 0.5]) o.d.add('torus', x + s, 0.34, z, 0.75, 0.75, 0.35, '#222222', 0.25);
    o.d.add('box', x, 0.55, z, 0.9, 0.06, 0.06, c, 0, 0, 0.12).add('box', x - 0.2, 0.55, z, 0.06, 0.55, 0.06, c, 0, 0, 0.5).add('box', x - 0.3, 0.84, z, 0.26, 0.07, 0.14, '#222222').add('box', x + 0.48, 0.66, z, 0.06, 0.6, 0.06, c, 0, 0, 0.25).add('box', x + 0.4, 0.95, z, 0.06, 0.05, 0.5, '#555555');
  },
  bags(o, x, z) {
    for (let i = 0; i < 5; i++) { const px = x + o.r.range(-0.7, 0.7), pz = z + o.r.range(-0.5, 0.5), c = o.r.pick(['#1f2226', '#2c3440', '#3b5d8a', '#2a3a2c']); o.d.add('ball', px, 0.3, pz, 0.75, 0.65, 0.75, c).add('cone', px, 0.68, pz, 0.2, 0.22, 0.2, c); }
    for (let i = 0; i < 6; i++) o.d.add('box', x + o.r.range(-1.2, 1.2), 0.06, z + o.r.range(-1, 1), 0.3, 0.04, 0.3, '#d9b98a', 0, o.r() * 3);
    o.circles.push([x, z, 0.8]);
  },
  doghouse(o, x, z) {
    o.d.add('box', x, 0.45, z, 1.2, 0.9, 1.3, '#b98d58').add('box', x, 0.35, z + 0.66, 0.55, 0.65, 0.03, '#2a2018').add('box', x - 0.33, 1.05, z, 0.85, 0.08, 1.45, '#c4392f', 0, 0, 0.6).add('box', x + 0.33, 1.05, z, 0.85, 0.08, 1.45, '#c4392f', 0, 0, -0.6)
      .add('cyl', x + 0.9, 0.08, z + 0.9, 0.45, 0.14, 0.45, '#8d9499');
    o.boxes.push([x - 0.6, z - 0.65, x + 0.6, z + 0.65]);
  },
  trampoline(o, x, z) {
    o.d.add('cyl', x, 0.75, z, 2.8, 0.1, 2.8, '#2c4a8f').add('cyl', x, 0.81, z, 2.3, 0.03, 2.3, '#1f2226');
    for (let i = 0; i < 6; i++) o.d.add('cyl', x + Math.cos(i) * 1.25, 0.37, z + Math.sin(i) * 1.25, 0.08, 0.75, 0.08, '#aab0b6');
    o.circles.push([x, z, 1.4]);
  },
  sign(o, x, z) {
    o.d.add('cyl', x, 0.9, z, 0.1, 1.8, 0.1, '#86623c').add('box', x, 1.75, z, 1.3, 0.7, 0.08, '#e8d9a8', 0, 0, o.r.range(-0.12, 0.12));
    for (let i = 0; i < 3; i++) o.d.add('box', x, 1.95 - i * 0.2, z + 0.05, o.r.range(0.6, 1.0), 0.07, 0.01, '#8a2f22');
  },
};
export const YARD = ['chair', 'chair', 'crate', 'pool', 'parasol', 'cart', 'bike', 'bags', 'doghouse', 'trampoline', 'sign', 'crate', 'leine', 'leine', 'leine', 'aushang'];
