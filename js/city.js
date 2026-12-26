// Großstadt und Kleinstadt: Häuserzeilen, Hochhäuser, Läden, Grundstücke
import { TOWER, METAL, GLASS, LEAF } from './util.js';
import { sizeOf } from './models.js';

export const TINTS = ['#d8a25e', '#c96f4a', '#e8dcc0', '#8fae9a', '#b8c4d0', '#d9b8a0', '#a8584a', '#e6cf8a', '#9aa6b8', '#c9c2b4', '#7f9a8a', '#d08a78'];
const SHOPS = { baecker: [['BÄCKEREI KRUSTE', 'BACKSTUBE MEHLWURM', 'DONUT-LOCH'], 'Frisch & knusprig', '#e0b070'], apotheke: [['APOTHEKE AM ECK', 'PILLEN-PAULE'], 'Alles auf Rezept', '#7fd09a'], buch: [['BUCHLADEN', 'COMIC-KELLER'], 'Gebraucht & billig', '#c4a27a'], elektro: [['ELEKTRO-ELLI', 'KABELSALAT'], 'Handys · Fernseher', '#7fb8e0'], supermarkt: [['SUPERMARKT', 'BILLIGHEIMER', 'SPÄTI 24'], 'Billig ist geil', '#ffd23a'], bar: [['ZUM LETZTEN BIER', 'DIE DURSTSTRECKE', 'BAR JEDER VERNUNFT'], 'Kneipe', '#ffb04a', 'neon'], diner: [['DINA’S DINER', 'BURGER-BUDE', 'FETTIGE GABEL'], 'Burger · Kaffee · Kuchen', '#ff5a5a', 'neon'], bank: [['NORDBANK'], 'Wir nehmen auch Pfand', '#9fc4e8'], mode: [['FUMMELBUDE'], 'Mode für alle', '#e88ac0'], barber: [['HAARSCHARF'], 'Friseur', '#8ad0dc'], waffen: [['SCHARF & RICHTIG'], 'Jagd · Waffen', '#b0a078'], werkstatt: [['SCHRAUBER-SCHORSCH'], 'Werkstatt', '#c0b8a8'], saloon: [['ZUM ROSTIGEN NAGEL'], 'Saloon', '#ffb04a', 'neon'], klinik: [['KRANKENHAUS'], 'Notaufnahme', '#e8f4f8'] };
export const CARC = ['#2f5f9a', '#d8d8d8', '#1c1c22', '#9a2f2f', '#4a6a4a', '#d8a02a', '#7a7f86'];

// Straßenzug entlang einer Blockkante: Häuser dicht an dicht. side: 0 vorne(+z) 1 rechts 2 hinten 3 links
export function row(c, side, names, from, to, o = {}) {
  const r = c.r, X = c.X, Z = c.Z; let at = from;
  while (at < to - 3.4) {
    const fit = names.filter(n => widths[n] <= to - at + .3); if (!fit.length) break;
    const n = r.pick(fit), w = widths[n], m = at + w / 2, tint = r.pick(TINTS);
    const [x, z] = side === 0 ? [m, 64 - 4.4] : side === 2 ? [73 - m, 9 + 5.6] : side === 1 ? [64 - 4.4, 73 - m] : [9 + 5.6, m];
    const shop = o.shops && r() < o.shops ? r.pick(o.kinds || ['baecker', 'apotheke', 'buch', 'elektro', 'supermarkt', 'bar', 'diner']) : null, floors = +n[5] || 1, S = shop && SHOPS[shop], title = shop && r.pick(S[0]);
    const h = c.house(n, X + x, Z + z, side, { tint, type: shop || (r() < .12 && floors > 1 && !o.homes ? 'buero' : 'wohnung'), floors, public: !!shop, shop, name: title || (floors > 2 ? 'Mietshaus' : 'Stadthaus') });
    facade(c, X + x, Z + z, side, sizeOf(n), shop && !h.room.own ? S[2] : null);
    if (shop && !h.room.own) c.label(h, title, S[1], S[2], Math.min(4.2, w * .6), 3.45, S[3] || 'tafel');
    if (shop && r() < .7) { const t = w / 2 - .35, f = side, sn = [0, 1, 0, -1][f], cs = [1, 0, -1, 0][f], bx = X + x + t * cs + sn * 4.15, bz = Z + z - t * sn + cs * 4.15, y = 4.55; c.b.add('box', bx - sn * .1, y + .36, bz - cs * .1, sn ? 1.5 : .06, .06, cs ? 1.5 : .06, '#26282c').add('box', bx, y, bz, sn ? 1.24 : .1, .62, cs ? 1.24 : .1, '#26282c'); c.sign(bx + cs * .06, y, bz - sn * .06, ({ baecker: 'BÄCKER', apotheke: 'PILLEN', buch: 'BÜCHER', elektro: 'KABEL', supermarkt: 'OFFEN', bar: 'BIER', diner: 'ESSEN' })[shop] || 'OFFEN', '', 1.18, 'neon', ({ apotheke: '#7dff8a', bar: '#ffb04a', diner: '#ff5a6a', elektro: '#5fd0ff' })[shop] || '#ffd23a', (f + 1) % 4 * Math.PI / 2); } // Ausleger quer zur Straße
    at += w + .12;
  }
}
const widths = {}, offs = { haus_2story_double: -.6, haus_4story: -.6 };
for (const n of ['haus_1story_sign', 'haus_2story_2', 'haus_2story_balcony', 'haus_2story_center', 'haus_2story_columns', 'haus_2story_double', 'haus_2story_sign', 'haus_2story_stairs', 'haus_2story_wide', 'haus_2story', 'haus_2story_gableroof', 'haus_3story_balcony', 'haus_3story_small', 'haus_4story_center', 'haus_4story', 'haus_4story_wide_2doors', 'haus_4story_wide_2doors_roof', 'haus_2story_wide_2doors', 'haus_6story_stack']) widths[n] = sizeOf(n)[0];
export const HIGH = ['haus_4story_center', 'haus_4story', 'haus_6story_stack', 'haus_3story_small', 'haus_3story_balcony'], MID = ['haus_2story_balcony', 'haus_2story_center', 'haus_2story_double', 'haus_3story_balcony', 'haus_2story_columns', 'haus_2story_stairs'], SHOPROW = ['haus_2story_sign', 'haus_1story_sign', 'haus_2story_2', 'haus_2story_wide'];

// Was die Fassaden plastisch macht: Fallrohr, Klimageräte, Markise, Feuerleiter, Schornstein und Antennen
function facade(c, x, z, side, size, awning) {
  const { b, d, r } = c, [w, high] = size, sn = [0, 1, 0, -1][side], cs = [1, 0, -1, 0][side], ry = side * Math.PI / 2, F = 3.56;
  // u: entlang der Fassade, out: aus der Wand heraus
  const add = (to, shape, u, y, out, du, h, dp, color, kind, tilt = 0) => to.add(shape, x + u * cs + sn * out, y, z - u * sn + cs * out, sn ? dp : du, h, sn ? du : dp, color, cs * tilt, 0, -sn * tilt, kind);
  const top = Math.min(high, 26);
  if (r() < .7) { const u = (r() < .5 ? -1 : 1) * (w / 2 - .14); add(d, 'cyl', u, top / 2, F + .08, .12, top - .3, .12, '#6a7278', METAL); add(d, 'box', u, top - .2, F + .1, .26, .22, .2, '#6a7278', METAL); }
  for (let y = 4.9; y < top - 1.2; y += 3.2) if (r() < .28) { const u = r.range(-w / 2 + .8, w / 2 - .8); add(d, 'box', u, y - .5, F + .18, .78, .52, .34, '#d8d8d2', METAL); add(d, 'box', u - .1, y - .5, F + .36, .42, .42, .03, '#4a4e54', METAL); add(d, 'box', u, y - .8, F + .16, .7, .05, .3, '#55585e', METAL); }
  if (awning && r() < .75) {
    const aw = Math.min(w - .5, 4.6), col = r.pick(['#a8392f', '#2f6a4a', '#2f4a7a', '#c08a2a']), n = Math.max(4, Math.round(aw / .42));
    for (let i = 0; i < n; i++) { const u = -aw / 2 + (i + .5) * aw / n, cc = i % 2 ? '#e8e2d2' : col; add(d, 'box', u, 2.78, F + .48, aw / n, .05, 1.02, cc, 14, .34); add(d, 'box', u, 2.52, F + .96, aw / n * .9, .18, .03, cc, 14); }
  }
  // Feuerleiter an hohen Häusern
  if (high > 9 && high < 20 && r() < .4) {
    const u = (r() < .5 ? -1 : 1) * Math.max(0, w / 2 - 1.3);
    for (let y = 4.3; y < high - 1.5; y += 3.2) { add(d, 'box', u, y, F + .42, 1.9, .06, .8, '#2e2f33', METAL); add(d, 'box', u, y + .95, F + .8, 1.9, .05, .05, '#2e2f33', METAL); for (let k = -4; k <= 4; k++) add(d, 'box', u + k * .23, y + .48, F + .8, .03, .95, .03, '#2e2f33', METAL); for (let k = 0; k < 9; k++) add(d, 'box', u - .7 + k * .17, y + .35 + k * .34, F + .34, .3, .04, .42, '#38393e', METAL); }
  }
  // Dach: Schornstein, Lüfter, Antenne
  if (r() < .8) { const u = r.range(-w / 3, w / 3), out = -r.range(.3, 1.8); add(b, 'box', u, high + .35, out, .6, 1.1, .6, '#8a5a48', 10); if (r() < .35) c.smoke.push([x + u * cs + sn * out, high + 1.1, z - u * sn + cs * out]); }
  if (r() < .5) add(d, 'box', r.range(-w / 3, w / 3), high + .25, r.range(-1, 1), 1.1, .5, .8, '#9aa0a4', METAL);
  if (r() < .4) { const u = r.range(-w / 3, w / 3); add(d, 'cyl', u, high + .8, 0, .05, 1.8, .05, '#4a4e54', METAL); for (const y of [1.2, 1.5]) add(d, 'box', u, high + y, 0, .7, .03, .03, '#4a4e54', METAL); }
}

// Gehwegmöbel in kleinen Gruppen: Bank mit Kübel, Zeitungskästen, Fahrradbügel, Verteilerkasten, Poller
function clutter(c) {
  const { X, Z, r, d } = c;
  // entlang beider Straßenkanten; t läuft die Kante entlang
  for (const along of [true, false]) for (const t of [19, 30, 43, 57]) {
    const k = r() * 6 | 0, at = (u, v) => along ? [X + u, Z + v] : [X + v, Z + u], box = (u, y, v, lu, h, lv, col, kind) => { const [x, z] = at(u, v); d.add('box', x, y, z, along ? lu : lv, h, along ? lv : lu, col, 0, 0, 0, kind); }, hit = (u, v, rad) => { const [x, z] = at(u, v); c.circles.push([x, z, rad]); };
    if (k === 0) { box(t, .48, 10.35, 1.7, .07, .5, '#8a5a34', 1); box(t, .82, 10.58, 1.7, .35, .06, '#8a5a34', 1); for (const s of [-.75, .75]) box(t + s, .24, 10.35, .08, .48, .5, '#33363c', METAL); hit(t - .5, 10.4, .4); hit(t + .5, 10.4, .4); box(t + 1.5, .3, 10.35, .7, .6, .7, '#8a8780', 11); const [x, z] = at(t + 1.5, 10.35); d.add('ball', x, .85, z, .8, .7, .8, '#3f7f38'); hit(t + 1.5, 10.35, .45); }
    else if (k === 1) { for (const [u, col] of [[0, '#2f5f9a'], [.55, '#c4392f'], [1.1, '#d8a02a']]) { box(t + u, .55, 9.75, .45, 1.1, .4, col, METAL); box(t + u, .86, 9.54, .32, .28, .02, '#d8dce0', 8); } hit(t + .55, 9.75, .7); }
    else if (k === 2) { for (let i = 0; i < 4; i++) { const [x, z] = at(t + i * .6, 9.8); d.add('torus', x, .42, z, .85, .85, .5, '#8d9499', 0, along ? Math.PI / 2 : 0, 0, METAL); } hit(t + .4, 9.8, .45); hit(t + 1.4, 9.8, .45); }
    else if (k === 3) { box(t, .68, 10.6, 1.1, 1.36, .42, '#7a8288', METAL); box(t, .68, 10.38, .02, 1.2, .01, '#3a4046'); box(t + .25, .9, 10.38, .3, .2, .01, '#ffd23a'); hit(t, 10.6, .55); }
    else if (k === 4) for (let i = 0; i < 3; i++) { const [x, z] = at(t + i * 1.2, 9.45); d.add('cyl', x, .42, z, .18, .84, .18, '#3a4048', 0, 0, 0, METAL).add('ball', x, .86, z, .2, .14, .2, '#c8ccd0'); hit(t + i * 1.2, 9.45, .12); }
  }
}

// Pflaster, Bordstein, Laternen, Bäume, Hydranten, Mülleimer
export function pavement(c, color = '#a9a59c') {
  const { X, Z, r, d, b } = c;
  c.rect(9, 9, 55, 55, .02, color);
  for (let i = 0; i < 11; i++) { c.rect(9, 9 + i * 5, 55, .06, .03, '#8f8b82'); c.rect(9 + i * 5, 9, .06, 55, .03, '#8f8b82'); }
  for (const [x, z, w, dp] of [[36.5, 9.1, 55, .3], [9.1, 36.5, .3, 55], [36.5, 63.9, 55, .3], [63.9, 36.5, .3, 55]]) b.add('box', X + x, .06, Z + z, w, .14, dp, '#c9c5ba');
  for (const [x, z] of [[10.3, 24], [10.3, 48], [26, 10.3], [50, 10.3]]) lamp(c, X + x, Z + z);
  for (const [x, z] of [[10.6, 34], [38, 10.6]]) { c.breakable(X + x, Z + z, { r: .4, kind: 'blech' }, o => { o.cyl(X + x, Z + z, .6, .95, '#4a5a52', true); o.b.add('cyl', X + x, 1, Z + z, .66, .1, .66, '#3a453e'); }); c.thing('trash', X + x, Z + z, 1.5); }
  c.cyl(X + 10.4, Z + 14, .34, .8, '#c4392f', true); d.add('ball', X + 10.4, .82, Z + 14, .36, .3, .36, '#c4392f');
  clutter(c);
}
export function lamp(c, x, z) { c.pool.push([x + .7, .055, z, 6.5]); c.cyl(x, z, .16, 4.6, '#3a4048', true); c.b.add('box', x + .5, 4.6, z, 1.2, .1, .16, '#3a4048'); c.glow.add('box', x + .95, 4.52, z, .5, .08, .24, '#ffe7a8'); }
export const cars = (c, list) => { for (const [x, z] of list) if (c.r() < .75) c.car(c.X + x, c.Z + z, c.r.pick(CARC)); };
// Glasturm: wenige Dreiecke, aber hoch hinaus. Unten ein begehbares Foyer
export function tower(c, x, z, w, dp, h, color, name, type = 'buero') {
  const { b, d, r } = c, face = 0;
  c.shell(x, z, w, dp, face, { type, floors: Math.min(9, Math.round(h / 3.5)), public: type !== 'wohnung', name, shop: type === 'bank' ? 'bank' : null, step: 1.3 }, () => {
    c.b.add('box', x, h / 2 + 3.5, z, w, h - 7 + 7, dp, color, 0, 0, 0, TOWER).add('box', x, 1.75, z, w - .6, 3.5, dp - .6, '#6f8fa3', 0, 0, 0, GLASS).add('box', x, 3.55, z, w + .5, .4, dp + .5, '#d8d4c8');
    c.b.add('box', x, h + 3.8, z, w + .3, .7, dp + .3, '#5a5f66').add('box', x - w * .15, h + 5.3, z, w * .4, 2.6, dp * .4, '#7a8088');
    for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.b.add('box', x + a * (w / 2 - .35), 1.75, z + e * (dp / 2 - .35), .7, 3.5, .7, '#d8d4c8');
    c.b.add('box', x, 1.4, z + dp / 2 - .25, 2.6, 2.8, .1, '#22303a').add('box', x, 2.95, z + dp / 2 + .8, 4.4, .16, 1.8, '#5a5f66');
    if (r() < .5) c.b.add('cyl', x, h + 9, z, .12, 6, .12, '#c4392f');
  }, name);
}

export const CITY = {
  downtown(c) {
    const { X, Z, r } = c; pavement(c, '#b4b0a6');
    const hot = (Math.abs(c.cx * 7 + c.cz * 13)) % 4, T = [['#c9d2d8', 'NORDBANK'], ['#8a6f5a', 'HOTEL KRONE'], ['#5f7f94', 'MEGACORP'], ['#d9cdb4', 'STADTTURM']];
    tower(c, X + 24, Z + 23, 17, 14, 34 + r() * 24, T[hot][0], T[hot][1], hot === 0 ? 'bank' : 'buero');
    tower(c, X + 49, Z + 22, 14, 13, 24 + r() * 22, T[(hot + 1) % 4][0], T[(hot + 2) % 4][1], 'wohnung');
    row(c, 0, HIGH, 10, 63.5, { shops: .45 });
    c.rect(12, 34, 48, 14, .035, '#8f9a6a');
    for (const [x, z] of [[17, 40], [27, 43], [45, 40], [55, 43]]) c.tree(X + x, Z + z, 1);
    c.b.add('cyl', X + 36, .3, Z + 41, 6, .6, 6, '#c9c5ba').add('cyl', X + 36, .5, Z + 41, 5.2, .3, 5.2, '#4fb0d8', 0, 0, 0, GLASS).add('cyl', X + 36, 1.1, Z + 41, .8, 1.6, .8, '#c9c5ba').add('ball', X + 36, 2, Z + 41, 1.3, .5, 1.3, '#c9c5ba'); c.circles.push([X + 36, Z + 41, 3.1]);
    cars(c, [[14, 12.2], [30, 12.2], [44, 12.2]]);
  },
  cityblock(c) {
    pavement(c); row(c, 0, HIGH, 10, 63.5, { shops: .25 }); row(c, 2, MID, 10, 63.5, { shops: .2 }); row(c, 1, HIGH, 19, 55, { shops: .15 }); row(c, 3, MID, 21, 53, { shops: .15 });
    const { X, Z, r } = c; c.rect(22, 22, 30, 32, .035, '#7fae55'); for (let i = 0; i < 5; i++) c.tree(X + r.range(25, 49), Z + r.range(25, 50), 1); c.sofa(X + 30, Z + 40, 1); c.bin(X + 45, Z + 28); c.line(X + 38, Z + 34); c.grill(X + 34, Z + 45);
  },
  cityshops(c) {
    pavement(c, '#b0a99a'); row(c, 0, SHOPROW, 10, 63.5, { shops: 1 }); row(c, 2, SHOPROW, 10, 63.5, { shops: 1 }); row(c, 1, MID, 20, 54, { shops: .5 });
    const { X, Z, r } = c; for (let i = 0; i < 5; i++) { const x = X + 17 + i * 6.5, z = Z + 34 + (i % 2) * 8; c.d.add('cyl', x, .7, z, 1.4, .08, 1.4, '#e8e4da').add('cyl', x, .35, z, .12, .7, .12, '#8d9499').add('cone', x, 2.5, z, 3, .8, 3, r.pick(['#c4392f', '#2f8a5a', '#3f6fc4', '#ffd23a'])).add('cyl', x, 1.4, z, .08, 2.4, .08, '#c6cbd0'); c.circles.push([x, z, .7]); }
    c.kiosk(X + 27, Z + 27); cars(c, [[16, 38], [54, 30]]);
  },
  citypark(c) {
    const { X, Z, r, b } = c; c.rect(9, 9, 55, 55, .02, '#6fae48'); c.rect(34.5, 9, 4, 55, .035, '#c9b48a'); c.rect(9, 34.5, 55, 4, .036, '#c9b48a');
    for (let i = 0; i < 26; i++) { const x = r.range(13, 61), z = r.range(13, 61); if (Math.abs(x - 36.5) > 4 && Math.abs(z - 36.5) > 4) c.tree(X + x, Z + z, r.range(.85, 1.35), r() < .2); }
    for (const [x, z, f] of [[32, 30, 1], [41, 30, 1], [32, 43, -1], [41, 43, -1]]) { b.add('box', X + x, .5, Z + z, 2.4, .1, .6, '#8a5a34').add('box', X + x, .85, Z + z - f * .3, 2.4, .5, .08, '#8a5a34'); c.boxes.push([X + x - 1.2, Z + z - .35, X + x + 1.2, Z + z + .35]); }
    b.add('box', X + 36.5, .8, Z + 36.5, 2, 1.6, 2, '#c9c5ba').add('box', X + 36.5, 1.68, Z + 36.5, 2.3, .16, 2.3, '#b8b2a4').add('box', X + 36.5, .12, Z + 36.5, 2.6, .24, 2.6, '#b8b2a4'); { // Denkmal des Stadtgründers mit Dose und Vokuhila
      const m = (k, x, y, z, a, h, t, rx = 0, rz = 0) => b.add(k, X + 36.5 + x, 1.76 + y, Z + 36.5 + z, a, h, t, '#5f8f7a', rx, 0, rz, METAL); for (const q of [-1, 1]) { m('cyl', q * .2, .5, q * .06, .27, 1.05, .3, q * -.08, q * .06); m('ball', q * .22, .08, q * .06 + .1, .26, .18, .48); } m('ball', 0, 1.1, 0, .72, .5, .5); m('ball', 0, 1.42, .06, .82, .72, .62); m('ball', 0, 1.78, 0, .98, .42, .46); m('cyl', 0, 2.03, 0, .2, .2, .2); m('ball', 0, 2.27, .03, .4, .5, .44); m('ball', 0, 2.32, -.08, .46, .44, .4); m('ball', 0, 2.02, -.2, .38, .46, .14);
      m('cyl', .62, 2.02, .04, .2, .62, .2, 0, -.75); m('cyl', .82, 2.52, .08, .17, .6, .17, 0, .1); m('ball', .8, 2.84, .08, .2, .2, .2); b.add('cyl', X + 37.3, 4.74, Z + 36.58, .17, .3, .17, '#c8a040', 0, 0, 0, METAL); m('cyl', -.58, 1.52, .04, .2, .6, .2, 0, -.2); m('cyl', -.5, 1.12, .16, .17, .5, .17, -.5, .35); m('ball', -.4, .96, .28, .2, .2, .2); }
    c.sign(X + 36.5, .95, Z + 37.56, 'UNSER GRÜNDER', 'Er war durstig', 1.6, 'blech', '#4a5a52'); c.boxes.push([X + 35.5, Z + 35.5, X + 37.5, Z + 37.5]);
    for (let i = 0; i < 60; i++) c.grow(r() < .3 ? 'Flower_3_Group' : 'Grass_Common_Short', X + r.range(10, 63), Z + r.range(10, 63), r.range(.35, .6));
    for (const [x, z] of [[33, 14], [33, 58], [14, 33], [58, 33]]) lamp(c, X + x, Z + z);
  },
  rathaus(c) {
    const { X, Z, b } = c; pavement(c, '#beb8aa');
    c.shell(X + 36, Z + 24, 24, 12, 0, { type: 'rathaus', floors: 1, public: true, name: 'Rathaus', sell: false, step: 8.2, ceil: 3.6, special: 'rathaus' }, () => {
      c.b.add('box', X + 36, 5.3, Z + 24, 24, 10, 12, '#e2d8c0', 0, 0, 0, TOWER).add('box', X + 36, .4, Z + 24, 24.6, .8, 12.6, '#c9c0aa').add('box', X + 36, 10.6, Z + 24, 25.2, .7, 13.2, '#c9c0aa');
      for (let i = 0; i < 6; i++) c.b.add('cyl', X + 28.5 + i * 3, 3.9, Z + 31.6, .9, 7.4, .9, '#efe8d6'); c.b.add('box', X + 36, 7.9, Z + 31.2, 18, .8, 3, '#efe8d6').add('box', X + 36, 1.5, Z + 30.1, 2.6, 3, .1, '#5a3a24');
      c.b.add('box', X + 36, 14, Z + 24, 5, 6.5, 5, '#e2d8c0').add('cone', X + 36, 19, Z + 24, 6.6, 4, 6.6, '#5f8f7a').add('cyl', X + 36, 15.4, Z + 26.55, 2.4, .1, 2.4, '#f4f1e6', Math.PI / 2).add('box', X + 36, 15.8, Z + 26.65, .14, .9, .04, '#222222').add('box', X + 36.3, 15.4, Z + 26.65, .6, .14, .04, '#222222');
    }, 'RATHAUS');
    for (const s of [-1, 1]) { c.cyl(X + 36 + s * 10, Z + 42, .14, 7, '#c6cbd0', true); c.soft.flag(X + 36 + s * 10, Z + 42, 7, s < 0 ? ['#2f5f9a', '#f4f1e6', '#2f5f9a'] : ['#d8b23a', '#c4392f'], 1.7, 1.1); c.tree(X + 36 + s * 20, Z + 40, 1.1); c.tree(X + 36 + s * 20, Z + 54, 1.1); }
    cars(c, [[22, 56], [34, 56], [46, 56]]);
  },
  casino(c) {
    const { X, Z } = c; pavement(c, '#a89a94');
    const h = c.house('haus_4story_wide_2doors', X + 36, Z + 24, 0, { tint: '#8a2f3a', type: 'casino', floors: 1, public: true, shop: 'casino', name: 'Casino Royal' });
    c.label(h, 'CASINO ROYAL', 'Glück auf Raten', '#ffd23a', 9, 6.6, 'neon'); for (let i = 0; i < 24; i++) c.glow.add('ball', X + 26 + i * .87, 5.2 + (i % 2) * .3, Z + 28.6, .24, .24, .2, i % 2 ? '#ffd23a' : '#ff4a6a');
    for (const s of [-1, 1]) { c.cyl(X + 36 + s * 9, Z + 33, .5, 1, '#e0b21c', true); c.tree(X + 36 + s * 18, Z + 40, .9); } cars(c, [[16, 50], [28, 50], [40, 50], [52, 50]]);
  },
  strip(c) {
    const { X, Z, r } = c; pavement(c, '#9a8f98'); row(c, 2, MID, 10, 63.5, { shops: .3 });
    c.shell(X + 36, Z + 34, 18, 11, 0, { type: 'strip', floors: 1, public: true, shop: 'strip', name: 'Pink Flamingo', step: 1.4 }, () => {
      c.b.add('box', X + 36, 2.7, Z + 34, 18, 5.4, 11, '#3a2440', 0, 0, 0, 4).add('box', X + 36, 5.5, Z + 34, 18.8, .4, 11.8, '#1a1420').add('box', X + 36, 1.4, Z + 39.55, 2.6, 2.8, .1, '#6a1a3a').add('box', X + 36, 3.1, Z + 40.4, 5, .16, 2, '#c4398a');
      for (const y of [.4, 5.1]) c.glow.add('box', X + 36, y, Z + 39.58, 18, .1, .06, '#ff3fa4'); for (const x of [-8.9, 8.9]) c.glow.add('box', X + 36 + x, 2.7, Z + 39.58, .1, 4.8, .06, '#3fd0ff');
      c.glow.add('ball', X + 30, 3.2, Z + 39.7, 1.4, 1, .1, '#ff85b0').add('ball', X + 31, 4.2, Z + 39.7, .5, .45, .1, '#ff85b0').add('box', X + 30.7, 3.8, Z + 39.7, .16, 1, .06, '#ff85b0', 0, 0, -.4).add('box', X + 30, 2.1, Z + 39.7, .08, 1.4, .06, '#ff85b0');
    }, 'PINK FLAMINGO', '#ff6ab0'); cars(c, [[16, 52], [28, 52], [44, 52], [56, 52]]); c.cyl(X + 32, Z + 42, .3, 1.1, '#e0b21c', true); c.cyl(X + 40, Z + 42, .3, 1.1, '#e0b21c', true);
  },
  mainstreet(c) {
    const kinds = ['baecker', 'supermarkt', 'apotheke', 'diner', 'bar', 'bank', 'buch', 'elektro', 'werkstatt'];
    pavement(c, '#b8b09c'); row(c, 0, SHOPROW, 10, 63.5, { shops: .85, kinds }); row(c, 2, [...SHOPROW, 'haus_2story_gableroof', 'haus_2story'], 10, 63.5, { shops: .7, kinds });
    const { X, Z } = c; for (const [x, z] of [[18, 36], [36, 34], [54, 36]]) c.tree(X + x, Z + z, 1); c.kiosk(X + 28, Z + 36); cars(c, [[16, 42], [46, 42], [30, 26]]);
  },
};
