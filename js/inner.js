// Innenräume: jedes Haus bekommt beim Betreten eine Einrichtung, jedes Stockwerk eine eigene.
// Gebaut wird im Raum-Maß (x quer, z nach vorne zur Tür), danach gedreht und an den Platz gesetzt.
import * as THREE from 'three';
import { Builder, seeded, METAL, GLASS } from './util.js';
import { put, sizeOf } from './models.js';

// Name im Spiel -> [Modell, Maßstab]; die Pakete haben alle verschiedene Größen
const F = {
  bett: ['bed_single', .0058], doppelbett: ['bed_king', .0058], hochbett: ['bed_bunk', .0058], edelbett: ['fein_beddouble', .0058],
  sofa: ['couch_large1', .005], sofa2: ['couch_large2', .005], sofa3: ['couch_medium1', .005], sofa4: ['couch_medium2', .005], ecksofa: ['couch_l', .005], sessel: ['couch_small1', .0046], sessel2: ['couch_small2', .0052], ledersofa: ['fein_sofa2', .0066],
  tisch: ['table_roundsmall', .0062], tisch2: ['table_roundsmall2', .0062], tafel: ['table_roundlarge', .0062], esstisch: ['fein_table', .0093], schreibtisch: ['fein_desk', .0085],
  stuhl: ['chair_1', .0058], stuhl2: ['chair_2', .0058], stuhl3: ['chair_4', .0058], cafestuhl: ['fein_chair', .0092], buero: ['fein_officechair', .0092], hocker: ['stool', .006],
  schrank: ['kitchen_cabinet1', .0058], schublade: ['kitchen_3drawers', .0058], herd: ['kitchen_oven', .0058], spuele: ['kitchen_sink', .0058], kuehl: ['kitchen_fridge', .0058],
  klo: ['bathroom_toilet', .0045], wanne: ['bathroom_bathtub', .0046], becken: ['bathroom_sink', .0058], dusche: ['bathroom_shower1', .006], wasch: ['bathroom_washingmachine', .0058],
  regal: ['bookshelf', .0047], regal2: ['shelf_2', .0047], grossregal: ['shelf_large', .0047], buecher: ['fein_bookcase_books', .0062], vitrine: ['fein_bookcase', .0062], kleider: ['fein_closet', .0068], kommode: ['drawer_4', .0045], kommode2: ['drawer_5', .0052], sideboard: ['drawer_1', .0052], nacht: ['nightstand_1', .0058], nacht2: ['fein_nightstand', .0092],
  kamin: ['fireplace', .0056], lampe: ['light_stand1', .0056], lampe2: ['light_floor1', .0105], tischlampe: ['light_floor2', .0062], schreiblampe: ['light_desk', .0085],
  pflanze: ['houseplant_6', .0105], pflanze2: ['houseplant_1', .0125], pflanze3: ['houseplant_5', .013], kaktus: ['houseplant_3', .009], muell: ['trashcan_large', .005], muell2: ['trashcan_small1', .008],
  teppich: ['carpet_1', .009], teppich2: ['carpet_2', .0085], rund: ['carpet_round', .0095],
};
const WALLS = ['#d8c49c', '#a8c0cc', '#b8c89c', '#d8a894', '#b4a8cc', '#e0cc94', '#9cbcac', '#c89c74', '#8fa4b8'], FLOORS = [['#a8794a', '#96693d'], ['#8a5f3c', '#7a5232'], ['#c4a070', '#b48f5e'], ['#6e4a30', '#5f3f29']];
const NEON = ['#ff3fa4', '#3fd0ff', '#ffd23a', '#7dff6a', '#b06aff'];

// Baut Raum und liefert Netz, Hindernisse, Benutzbares und wo Leute stehen
export function furnish(room, floor = 0) {
  const { w: W, d: D, face, cx, cz, type, y = 0 } = room, r = seeded(Math.round(cx * 3) + floor * 101, Math.round(cz * 3) - floor * 57);
  const b = new Builder(), g = new Builder(), B = -D / 2, T = D / 2, boxes = [], things = [], people = [], keep_ = []; let L = -W / 2, R = W / 2;
  if (!floor) keep_.push([room.door - .65, T - 1.7, room.door + .65, T]); // vor der Tür bleibt frei
  const cos = [1, 0, -1, 0][face], sin = [0, 1, 0, -1][face], at = (x, z) => [x * cos + z * sin + cx, z * cos - x * sin + cz];
  const block = (x0, z0, x1, z1) => { const [a, c] = at(x0, z0), [e, f] = at(x1, z1); boxes.push([Math.min(a, e), Math.min(c, f), Math.max(a, e), Math.max(c, f)]); };
  // Möbel: Ort, Vierteldrehung, fest = man läuft dagegen
  const p = (k, x, z, q = 0, o = {}) => {
    const [name, s] = F[k], n = sizeOf(name), sc = s * (o.s || 1), [a, c] = q % 2 ? [n[2], n[0]] : [n[0], n[2]], hw = a * sc / 2, hd = c * sc / 2;
    if (o.wall !== false) { x = Math.max(L + hw + .04, Math.min(R - hw - .04, x)); z = Math.max(B + hd + .04, Math.min(T - hd - .04, z)); }
    if (!o.flat && keep_.some(k => x + hw > k[0] && x - hw < k[2] && z + hd > k[1] && z - hd < k[3])) return [x, z];
    put(b, name, x, o.y ?? .03, z, sc, q * Math.PI / 2);
    if (!o.flat) block(x - hw + .06, z - hd + .06, x + hw - .06, z + hd - .06);
    return [x, z];
  };
  const thing = (t, x, z, rad = 1.3, extra = {}) => { const [a, c] = at(x, z); things.push({ type: t, x: a, z: c, r: rad, id: `in:${t}:${Math.round(a * 2)}:${Math.round(c * 2)}:${floor}`, room, ...extra }); };
  const who = (kind, x, z, yaw = 0, extra = {}) => { const [a, c] = at(x, z); people.push({ kind, x: a, z: c, yaw: yaw + face * Math.PI / 2, ...extra }); };
  const box = (x, y, z, w, h, d, c, kind) => b.add('box', x, y, z, w, h, d, c, 0, 0, 0, kind);
  const seat = (k, x, z, q, front = .15) => { const [a, c] = p(k, x, z, q); thing('sofa', a + Math.sin(q * Math.PI / 2) * front, c + Math.cos(q * Math.PI / 2) * front, 1.5, { yaw: (q + face) * Math.PI / 2 }); };
  const tiled = (x0, z0, x1, z1, a, c) => { const n = .62; for (let i = 0; x0 + i * n < x1; i++) for (let j = 0; z0 + j * n < z1; j++) if ((i + j) % 2) b.sheet(x0 + (i + .5) * n, .046, z0 + (j + .5) * n, n, n, c); b.sheet((x0 + x1) / 2, .042, (z0 + z1) / 2, x1 - x0, z1 - z0, a); };

  // ---- Hülle: Boden, volle Wände mit Fensteröffnungen, Decke, Lampen ----
  const wall = room.paint || { bar: '#7a4a34', saloon: '#8a5f3e', strip: '#4a2440', puff: '#7a2f42', casino: '#7a3038', hq: '#5f5a50', lager: '#9a9c98', scheune: '#8a6240', werkstatt: '#8f979c', labor: '#c8d4d0', klinik: '#c4dcdc', bank: '#b8a88a', kirche: '#d8ccb4', diner: '#5fb0ac', rathaus: '#a8b494', police: '#a4b4c8', baecker: '#e0b884', waffen: '#8a7a58', baumarkt: '#d8a468', apotheke: '#a8d0b4', buch: '#a88a68', elektro: '#8fa8c0', mode: '#d8a8bc', barber: '#8ab4c0', supermarkt: r.pick(['#d8c478', '#b8ccd8', '#c8d8a8']), tanke: '#d8c088' }[type] || r.pick(WALLS), [f1, f2] = room.ground || r.pick(FLOORS), dx = room.door, home = ['wohnung', 'leer', 'trailer', 'eigen'].includes(type), H = room.ceil || 2.75;
  const walls = [], lamps = [], windows = [], TH = .16;
  box(0, -.03, 0, W + .3, .12, D + .3, f1);
  if (home || ['bar', 'buero', 'rathaus', 'saloon', 'kirche'].includes(type)) for (let i = 0, n = Math.floor(D / .22); i < n; i++) if (i % 3) b.sheet(0, .036, B + (i + .5) * D / n, W, D / n - .012, i % 3 === 1 ? f2 : r() < .5 ? f1 : '#9a7046');
  // Wandstück als Quader, merkt sich Hindernis und Sichtschutz für die Kamera
  const piece = (x0, z0, x1, z1, y0, y1, color, t = TH) => { const ax = Math.abs(z0 - z1) < .001, len = ax ? x1 - x0 : z1 - z0; if (len < .03 || y1 - y0 < .03) return; b.add('box', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, ax ? len : t, y1 - y0, ax ? t : len, color, 0, 0, 0, 7); };
  // Wand von a nach b; holes: [Mitte, Breite, unten, oben, Art]
  const run = (x0, z0, x1, z1, holes = [], out = false) => {
    const ax = Math.abs(z0 - z1) < .001, from = ax ? x0 : z0, to = ax ? x1 : z1, P = (u, v, y0, y1, c, t) => ax ? piece(u, z0, v, z0, y0, y1, c, t) : piece(x0, u, x0, v, y0, y1, c, t); let at_ = from;
    const dado = wall, solid = (u, v) => { if (v - u < .03) return; P(u, v, 0, H, dado); P(u, v, 0, .12, '#f1ede2', TH + .05); P(u, v, H - .09, H, '#f1ede2', TH + .05); const [a, c] = ax ? at(u, z0 - TH / 2) : at(x0 - TH / 2, u), [e, f] = ax ? at(v, z0 + TH / 2) : at(x0 + TH / 2, v); const q = [Math.min(a, e), Math.min(c, f), Math.max(a, e), Math.max(c, f)]; boxes.push(q); walls.push(q); };
    for (const [m, w, lo, hi, kind] of holes.sort((p, q) => p[0] - q[0])) {
      const u = m - w / 2, v = m + w / 2; if (u < at_ + .05 || v > to - .05) continue;
      solid(at_, u); P(u, v, 0, lo, dado); P(u, v, hi, H, dado); if (lo > .05) P(u, v, 0, .12, '#f1ede2', TH + .05);
      const F = (p, q, y0, y1) => P(p, q, y0, y1, '#f4f1e6', TH + .06); F(u - .06, u, lo, hi); F(v, v + .06, lo, hi); F(u - .06, v + .06, hi, hi + .07); if (lo > .05) { F(u - .1, v + .1, lo - .06, lo); F(m - .03, m + .03, lo, hi); }
      if (lo > .05) { const [a, c] = ax ? at(u, z0 - TH / 2) : at(x0 - TH / 2, u), [e, f] = ax ? at(v, z0 + TH / 2) : at(x0 + TH / 2, v); boxes.push([Math.min(a, e), Math.min(c, f), Math.max(a, e), Math.max(c, f)]); walls.push([Math.min(a, e), Math.min(c, f), Math.max(a, e), Math.max(c, f)]); windows.push({ x: ax ? m : x0, z: ax ? z0 : m, w, lo, hi, ax });
        if (home && kind !== 'kahl') for (const s of [u - .1, v - .16]) for (let i = 0; i < 4; i++) P(s + i * .065, s + .055 + i * .065, lo - .25, hi + .1, r.curtain ||= r.pick(['#c4785a', '#6a8aa4', '#d8c08a', '#8a6a7a', '#7a9a6a']), TH + .2 + (i % 2) * .05); }
      at_ = v;
    }
    solid(at_, to);
  };
  const win = (m, w = 1.25) => [m, w, .95, 2.15], shopwin = ['wohnung', 'leer', 'trailer', 'eigen', 'lager', 'labor', 'puff', 'strip', 'casino', 'hq'].includes(type) ? null : 1, front = floor ? [] : [[dx, 1.1, 0, 2.15, 'tuer']], gap = 2.6;
  for (let x = L + 1.15; x < R - .8; x += gap) if (Math.abs(x - dx) > 1.35 || floor) front.push(shopwin && !floor && Math.abs(x - dx) > 1.6 ? [x, 1.9, .55, 2.3] : win(x));
  const back = []; const shoppy = ['supermarkt', 'baecker', 'apotheke', 'buch', 'elektro', 'mode', 'barber', 'waffen', 'baumarkt', 'tanke', 'bar', 'saloon', 'diner', 'imbiss', 'bank', 'police', 'strip'].includes(type); if (!room.blind && !shoppy) for (let x = L + 1.3; x < R - .8; x += gap) back.push(win(x));
  const ends = room.free ? [win(0, 1.1)] : []; // freistehend: auch an den Seiten Fenster
  if (room.plan) { front.length = 0; if (!floor) front.push([dx, 1.1, 0, 2.15, 'tuer']); room.plan.front.forEach(x => front.push(win(x))); back.length = 0; room.plan.back.forEach(x => back.push(win(x))); }
  run(L, B, R, B, type === 'lager' || type === 'labor' || type === 'casino' ? [] : back); run(L, T, R, T, type === 'labor' ? front.slice(0, 1) : front);
  run(L, B, L, T, ends.map(e => [...e])); run(R, B, R, T, ends.map(e => [...e]));
  { const [a, c] = at(dx - .7, T - .08), [e, f] = at(dx + .7, T + .08), q = [Math.min(a, e), Math.min(c, f), Math.max(a, e), Math.max(c, f)]; boxes.push(q); walls.push(q); } if (!floor) b.sheet(dx, .05, T - .55, 1.3, .8, '#5a4a3a');
  box(0, H + .06, 0, W + .3, .12, D + .3, room.top || '#f0ece0', 0);
  // Trennwand; hole: Mitte eines Durchgangs
  const inner = (x0, z0, x1, z1, hole = null) => run(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), hole === null ? [] : [[hole, 1, 0, 2.1, 'durch']]);
  // Deckenlampen: Netz, Schein und Lichtquelle fürs Einrechnen
  const cosy = ['bar', 'saloon', 'diner', 'hq', 'casino', 'imbiss'].includes(type), tube = ['supermarkt', 'tanke', 'baumarkt', 'waffen', 'apotheke', 'elektro', 'buero', 'klinik', 'werkstatt', 'lager', 'labor', 'police', 'bank'].includes(type);
  const lampAt = (x, z, c = '#fff0cc', k = 1) => { if (cosy) { b.add('cyl', x, H - .22, z, .03, .44, .03, '#5a4a2a').add('cyl', x, H - .47, z, .12, .12, .12, '#b8903a').add('cone', x, H - .6, z, .5, .2, .5, type === 'diner' ? '#c4262f' : '#c8a860'); g.add('ball', x, H - .71, z, .3, .1, .3, c); } else if (tube) { b.add('box', x, H - .05, z, 1.7, .08, .3, '#e8ecef'); for (const s of [-.07, .07]) g.add('box', x, H - .1, z + s, 1.6, .04, .06, c); } else { b.add('cyl', x, H - .12, z, .05, .24, .05, '#8d9499'); g.add('ball', x, H - .3, z, .34, .22, .34, c); } lamps.push({ x, y: H - .4, z, c, k }); };
  const mood = { bar: ['#ffb45a', .8], saloon: ['#ffb45a', .85], strip: ['#ff5ab0', .75], puff: ['#ff5a6a', .75], casino: ['#ffd890', 1.1], hq: ['#ffc070', .7], lager: ['#e8f0ff', .7], labor: ['#e0f4ff', 1.2], klinik: ['#eef8ff', 1.25] }[type] || ['#fff0cc', 1];
  if (!room.plan) for (let i = 0, n = Math.max(1, Math.round(W / 4)); i < n; i++) lampAt(L + (i + .5) * W / n, D > 8 && i % 2 ? .8 : -.2, ...mood);
  // Treppe oder Aufzug in die anderen Stockwerke
  if (room.floors > 1) {
    if (room.floors > 4) { const x = R - .75; box(x, 1.15, T - .32, 1.3, 2.3, .5, '#8d9499', METAL); box(x - .3, 1.1, T - .59, .56, 2.05, .04, '#c6cbd0', METAL); box(x + .3, 1.1, T - .59, .56, 2.05, .04, '#c6cbd0', METAL); g.add('box', x, 2.42, T - .6, .5, .14, .03, '#ffcf60'); block(R - 1.45, T - .6, R, T); thing('stairs', x, T - 1.25, 1.3, { lift: true }); }
    else {
      // Treppen geht man einfach hoch und runter: je Richtung eine Bahn an der rechten Wand, Einstieg von hinten
      const lane = (x, up) => {
        if (up) for (let i = 0; i < 9; i++) box(x, .08 + i * .17, T - 2.15 + i * .22, .96, .16 + i * .02, .24, i % 2 ? '#8a6a48' : '#9a7852');
        else { b.sheet(x, .05, T - 1.25, .98, 1.95, '#1a1512'); for (let i = 0; i < 6; i++) b.sheet(x, .056 + i * .001, T - 2.1 + i * .34, .96, .2, ['#8a6a48', '#765a3e', '#634b34', '#503d2a', '#3e2f21', '#2c2218'][i]); }
        for (let i = 0; i < 5; i++) box(x - .53, .55, T - 2.15 + i * .5, .05, 1.1, .05, '#6e4a30'); box(x - .53, 1.1, T - 1.15, .06, .06, 2.1, '#6e4a30'); block(x - .56, T - 2.2, x - .5, T);
        const [ax, az] = at(x, T - 2.25), [bx, bz] = at(x, T - .5); thing('stairs', x, T - 2.7, 1.2, { up, a: { x: ax, z: az }, b: { x: bx, z: bz } });
      };
      if (floor < room.floors - 1) lane(R - .62, true); if (floor > 0) lane(floor < room.floors - 1 ? R - 1.72 : R - .62, false);
    }
  }
  const right0 = room.floors > 1 ? R - (floor > 0 && floor < room.floors - 1 && room.floors <= 4 ? 2.5 : 1.4) : R; let right = right0; // links von der Treppe ist Platz
  const side_ = [];
  if (W > (type === 'wohnung' ? 16 : 13.5) && !room.plan && !['diner', 'casino', 'kirche', 'scheune', 'mode', 'baumarkt', 'strip', 'supermarkt', 'waffen'].includes(type)) { const keep = Math.min(12.4, W * .56), a = -keep / 2, c = keep / 2; if (dx > a + 1 && dx < c - 1) { side_.push([L, a, -1], [c, right0, 1]); for (const q of [a, c]) keep_.push([q - .95, -.05, q + .95, .85]); L = a; R = c; right = c; } }

  const till = (x, z, len, color, text) => { box(x, .5, z, len, .98, .6, color); box(x, 1.02, z, len + .12, .07, .72, '#e8e0cc'); box(x + len * .3, 1.17, z, .42, .26, .36, '#33363c'); g.add('box', x + len * .3, 1.24, z + .19, .3, .12, .01, '#9fffb0'); block(x - len / 2, z - .3, x + len / 2, z + .3); thing('kasse', x, z + .75, 1.5, { shop: text }); who('clerk', x, z - .7, 0); };
  const goods = (k, x, z, q, cols) => { const [a, c] = p(k, x, z, q); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const o = (i - 2.5) * (k === 'grossregal' ? .24 : .16), h = .28 + j * .46; b.add(r() < .5 ? 'box' : 'cyl', q % 2 ? a : a + o, h, q % 2 ? c + o : c, .13, .2 + r() * .1, .13, r.pick(cols)); } };
  const bath = (x0, x1) => { // Bad hinten in der Ecke
    tiled(x0, B, x1, B + 2.3, '#dfe6e8', '#b9cdd4'); { const wx = x0 < 0 ? x1 : x0; inner(wx, B, wx, B + 2.3, B + 1.68); keep_.push(x0 < 0 ? [wx, B + 1.25, wx + .7, B + 2.1] : [wx - .7, B + 1.25, wx, B + 2.1]); inner(x0, B + 2.3, x1, B + 2.3); } const m = x0 < 0 ? x0 : x1, s = x0 < 0 ? 1 : -1;
    p('klo', m + s * .45, B + .5, 0); p('becken', m + s * 1.25, B + .3, 0); if (x1 - x0 > 2.6) p('dusche', m + s * 2.2, B + .6, 0); thing('toilet', m + s * .5, B + 1.0, 1.0);
  };
  const kitchen = (x, z) => { p('kuehl', x, z); p('schrank', x + .72, z); p('herd', x + 1.31, z); p('spuele', x + 1.9, z); p('schublade', x + 2.49, z); thing('fridge', x, z + .95, 1.2, { own: room.own }); };
  const bottles = (x0, x1, y, z) => { for (let x = x0; x < x1; x += .17) b.add('cyl', x, y, z, .09, .3, .09, r.pick(['#2f8f4a', '#c98a2e', '#d9e8ee', '#8a2f3a', '#3f6fc4'])); };
  // Alles Benutzbare muss zu Fuß erreichbar sein: was im Weg steht, wird begehbar
  function wayFree() {
    const n = .25, nx = Math.ceil(W / n) + 1, nz = Math.ceil(D / n) + 1, solid = new Set(walls), S_ = floor && things.find(t => t.type === 'stairs'), [sx, sz] = S_ ? [S_.x, S_.z] : at(dx, T - 1.75), hits = (x, z) => boxes.filter(q => x > q[0] - .32 && x < q[2] + .32 && z > q[1] - .32 && z < q[3] + .32), C = [];
    for (let i = 0; i < nx * nz; i++) { const [x, z] = at(-W / 2 + (i % nx) * n, -D / 2 + (i / nx | 0) * n), h = hits(x, z); C.push({ x, z, h, c: h.some(q => solid.has(q)) ? 1e6 : h.length ? 40 : 1, d: 1e9, from: -1 }); }
    let s0 = 0; C.forEach((q, i) => { if (Math.hypot(q.x - sx, q.z - sz) < Math.hypot(C[s0].x - sx, C[s0].z - sz)) s0 = i; }); C[s0].d = 0; let todo = [s0];
    while (todo.length) { const next = []; for (const i of todo) for (const j of [i % nx ? i - 1 : -1, (i + 1) % nx ? i + 1 : -1, i - nx, i + nx]) { const q = C[j]; if (q && C[i].d + q.c < q.d) { q.d = C[i].d + q.c; q.from = i; next.push(j); } } todo = next; }
    for (const t of things) { let e = -1; C.forEach((q, i) => { if (Math.hypot(q.x - t.x, q.z - t.z) < Math.min(t.r - .15, 1.2) && (e < 0 || q.d < C[e].d)) e = i; }); if (e < 0 || C[e].d > 9e5) continue; for (let i = e; i >= 0; i = C[i].from) for (const q of C[i].h) { const k = boxes.indexOf(q); if (k >= 0 && !solid.has(q)) boxes.splice(k, 1); } }
  }
  // Kneipentheke: Kassetten vorne, Zapfhähne, hängende Gläser, Kreidetafel, Deckenbalken
  const barFront = (x0, n, z, c) => { for (let i = 0, k = Math.max(2, Math.round(n / 1.3)); i < k; i++) { const x = x0 + (i + .5) * n / k, w = n / k - .22; box(x, .56, z + .315, w, .74, .03, c); box(x, .56, z + .33, w - .14, .6, .03, '#1a1512'); box(x, .56, z + .34, w - .2, .54, .03, c); } box(x0 + n / 2, .16, z + .42, n, .05, .05, '#b8903a', METAL); };
  const pub = (x0, n, z) => { const t = x0 + n * .62; box(t, 1.2, z, .9, .05, .2, '#3a2416'); for (let i = 0; i < 4; i++) { const x = t - .33 + i * .22; b.add('cyl', x, 1.36, z, .05, .3, .05, '#c8ccd0', 0, 0, 0, METAL).add('ball', x, 1.6, z, .1, .2, .1, ['#c4392f', '#2f6fc4', '#e8b83a', '#2f8a4a'][i]); } for (let i = 0; i < 3; i++) b.add('cyl', x0 + .5 + i * .5, 1.26, z + .1, .09, .16, .09, i % 2 ? '#e8b04a' : '#d8e4ea'); box(x0 + n / 2, 2.12, z, n, .05, .5, '#4a3018'); for (let x = x0 + .3; x < x0 + n - .2; x += .28) b.add('cyl', x, 2.0, z, .09, .12, .09, '#cfdde4').add('cyl', x, 2.08, z, .02, .1, .02, '#cfdde4'); for (let x = L + 1; x < R; x += 2.6) box(x, H - .1, 0, .16, .18, D, '#4a3018', 1);
    box(R - .1, 1.6, .9, .04, .9, .7, '#5a3a24'); box(R - .125, 1.6, .9, .03, .78, .58, '#20262a'); for (let i = 0; i < 5; i++) box(R - .145, 1.86 - i * .13, .9 + (i % 2) * .04, .01, .03, .4 - (i % 3) * .08, i ? '#e8e8e0' : '#ffd23a'); };
  // Kühlwand mit Lichtband, Preisleisten und Werbezetteln
  const cooler = (x0, x1, z) => { const n = x1 - x0; if (n < 1.4) return; box((x0 + x1) / 2, 1.05, z - .3, n, 2.1, .08, '#e8ecef'); box((x0 + x1) / 2, .16, z, n, .32, .66, '#dfe4e8'); g.add('box', (x0 + x1) / 2, 2.12, z + .28, n, .16, .06, '#f4fbff'); box((x0 + x1) / 2, 2.12, z, n, .2, .54, '#f0f3f5'); for (let j = 0; j < 4; j++) { const y = .42 + j * .42; box((x0 + x1) / 2, y, z, n, .03, .5, '#f4f6f8'); box((x0 + x1) / 2, y - .02, z + .26, n, .06, .02, j % 2 ? '#ffd23a' : '#f4f1e6'); for (let x = x0 + .14; x < x1 - .08; x += .19) { const h = .18 + r() * .14, c = r.pick(['#c4392f', '#2f8f4a', '#3f6fc4', '#e8b83a', '#f4f1e6', '#e8762a', '#5fb0c0', '#7a4f7a']); b.add(j === 3 || r() < .5 ? 'cyl' : 'box', x, y + .02 + h / 2, z + .06, .13, h, .13, c); } } for (let x = x0; x <= x1 + .01; x += n / Math.max(1, Math.round(n / 1.2))) box(x, 1.05, z + .02, .05, 2.1, .6, '#c6ccd2'); for (let i = 0; i < Math.floor(n / 1.5); i++) { const x = x0 + .8 + i * 1.5; box(x, 2.42, z - .2, .9, .34, .03, r.pick(['#ffd23a', '#c4392f', '#2f8a5a'])); box(x, 2.42, z - .18, .6, .1, .02, '#fff'); } block(x0, z - .33, x1, z + .33); };
  // Auto auf der Hebebühne, Räder ab, darunter Werkzeug; gelb umrandete Grube
  const hoist = (x, z) => { for (const s of [-1.35, 1.35]) { box(x, 1.25, z + s, .32, 2.5, .26, '#2f7a5a', METAL); box(x, .05, z + s, .7, .06, .5, '#2f7a5a'); box(x, 1.28, z + s * .62, .16, .1, .9, '#e8762a'); block(x - .2, z + s - .15, x + .2, z + s + .15); } put(b, r.pick(['auto_normalcar1', 'auto_suv', 'auto_normalcar2']), x, 1.18, z, .92, Math.PI / 2, r.pick(['#8a3a34', '#3f5f7a', '#d8d4c8', '#5a6a4a'])); b.add('cyl', x + 1, .3, z + .2, .5, .6, .5, '#3a3f46').add('cyl', x + 1, .75, z + .2, .5, .05, .5, '#1f2226').add('cyl', x + 1, .66, z + .2, .06, .4, .06, '#8d9499'); };
  const lampion = (x, z, c) => g.add('ball', x, 2.5, z, .3, .3, .3, c);

  // Bilder und Plakate an den Seitenwänden
  if (!room.fill) for (const [x, q] of [[L + .1, 1], [R - .1, -1]]) for (let i = 0, n = 1 + (r() * 3 | 0); i < n; i++) { const z = B + 1.2 + (i + r() * .5) * (D - 2.4) / n, h = .5 + r() * .5, w = .5 + r() * .7; box(x, 1.65, z, .04, h + .08, w + .08, r.pick(['#3a2a1e', '#e8e0cc', '#26282c'])); box(x + q * .02, 1.65, z, .03, h, w, r.pick(['#c4785a', '#5f8fa8', '#d8b04a', '#6f9a5a', '#a86a8a', '#e8dcc0'])); box(x + q * .035, 1.65 - h * .16, z + w * .1, .02, h * .4, w * .5, r.pick(['#f4f1e6', '#2f4a5a', '#c4392f', '#3f6a3a'])); }
  // Nebenräume: Besprechung, Archiv, Pausenraum, Schlafraum
  for (const [a, c, q] of side_) {
    const wx = q < 0 ? c : a, mid = (a + c) / 2, w = c - a; inner(wx, B, wx, T, .4); if (w < 2.2) continue; lampAt(mid, -.2, ...mood); const kind = type === 'police' ? (q < 0 ? 'archiv' : 'pause') : type === 'klinik' ? (q < 0 ? 'betten' : 'archiv') : type === 'hq' ? (q < 0 ? 'betten' : 'pause') : type === 'puff' ? 'betten' : type === 'lager' || type === 'werkstatt' ? 'archiv' : r.pick(['runde', 'archiv', 'pause']);
    const P2 = (k, x, z, t, o) => p(k, Math.max(a + .7, Math.min(c - .7, x)), z, t, o);
    if (kind === 'runde') { P2('tafel', mid, -.4, 0, { s: Math.min(1, w / 4) }); for (const [x, z, t] of [[-1.2, -.4, 1], [1.2, -.4, 3], [0, -1.7, 0], [0, .95, 2]]) P2('cafestuhl', mid + x, z - .0, t); P2('pflanze3', a + .5, B + .5, 0); box(mid, 1.7, B + .1, Math.min(2.4, w - 1), 1.2, .05, '#f4f4f0'); for (let i = 0; i < 4; i++) box(mid - .6 + i * .4, 1.5 + i * .12, B + .13, .2, .5 + i * .16, .02, r.pick(['#c4392f', '#3f6fc4', '#2f8a5a'])); }
    else if (kind === 'archiv') { for (let i = 0; i < Math.floor(w / 1.15); i++) P2(i % 2 ? 'buecher' : 'grossregal', a + .7 + i * 1.15, B + .32, 0); P2('schreibtisch', mid, 1.0, 2); P2('buero', mid, 1.75, 2); thing('stash', mid, B + 1.1, 1.3); for (let i = 0; i < 4; i++) box(a + .5 + (i % 2) * .5, .22 + (i >> 1) * .4, T - .5, .45, .38, .4, '#c49a62'); }
    else if (kind === 'betten') { for (let i = 0; i < Math.floor(w / 1.7); i++) { P2('bett', a + 1 + i * 1.7, B + 1.15, 0); P2('nacht2', a + 1.75 + i * 1.7, B + .35, 0); } P2('kleider', mid, T - .4, 2); thing('loot', mid, T - 1.1, 1.2); }
    else { P2('sofa', mid, T - .6, 2); P2('tisch2', mid, .6, 0, { s: .7 }); P2('kuehl', a + .6, B + .4, 0); P2('spuele', a + 1.4, B + .4, 0); P2('schrank', a + 2.0, B + .4, 0); thing('fridge', a + .6, B + 1.2, 1.1); P2('pflanze', c - .5, B + .5, 0); }
  }
  switch (type) {
    case 'wohnung': {
      const big = W > 9, k = r() * 3 | 0;
      bath(L, L + (big ? 3 : 2.0)); kitchen(big ? L + 3.6 : L + 2.6, B + .4);
      if (big) { // mehrere Zimmer
        inner(1.2, B, 1.2, T, .85); p('doppelbett', right - 2.3, B + 1.3); p('nacht', right - .9, B + .4); p('kleider', 1.9, B + .4); p('teppich2', right - 2.3, B + 2.6, 0, { flat: true }); p('schreibtisch', right - 1.2, 1.2, 3); p('buero', right - 2.1, 1.2, 1); thing('stash', 1.9, B + 1, 1.1); if (!room.own) thing('loot', right - .9, B + 1.1, 1.1);
        if (room.own) thing('bed', right - 2.3, B + 2.7, 1.4);
        seat(r.pick(['sofa', 'ecksofa', 'ledersofa']), L + 1.9, T - 1.3, 2); p('tisch', L + 1.8, T - 3, 0, { s: .7 }); p('teppich', L + 1.8, T - 2.8, 1, { flat: true }); p('sideboard', L + 1.8, B + 3.0); p('esstisch', -1.4, .6, 1, { s: .8 }); p('cafestuhl', -1.4, -.6); p('cafestuhl', -1.4, 1.6, 2);
        p('lampe', L + .5, T - .5); p('pflanze', .5, T - .7); p('kamin', L + .5, 1.3, 1);
      } else {
        const bed = r() < .5 ? 'bett' : 'doppelbett'; p(bed, L + 1.0, .5, 1); if (room.own) thing('bed', L + 2.2, .6, 1.3); p('nacht2', L + .35, 1.75);
        seat(['sofa3', 'sofa4', 'sofa'][k], L + 1.7, T - .55, 2); p('teppich', L + 1.9, T - 1.9, 1, { flat: true, s: .8 }); p('kommode', right - .5, -.2, 3); thing('stash', right - 1.3, -.2, 1.0); if (!room.own) thing('loot', L + 2.2, .5, 1.0);
        p(r.pick(['tisch', 'tisch2']), .75, .2, 0, { s: .8 }); p('stuhl', .75, -.75); p('stuhl2', 1.65, .2, 3);
        p('lampe2', L + .35, T - .4); if (k) p('pflanze2', right - .5, .9);
      }
      const tv = big ? [L + 1.8, B + 3.0, .72] : [right - .5, -.2, .95]; b.add('box', tv[0], tv[2] + .38, tv[1], big ? 1.1 : .08, .62, big ? .08 : 1.1, '#15161a'); g.add('box', tv[0] - (big ? 0 : .05), tv[2] + .38, tv[1] + (big ? .05 : 0), big ? 1.0 : .01, .54, big ? .01 : 1.0, '#6ab4ff'); thing('tv', tv[0] - (big ? 0 : 1), tv[1] + (big ? 1 : 0), 1.0);
      break;
    }
    case 'trailer': { // Wohnwagen der Nachbarn: Küche, Sitzecke, Bett hinter der Trennwand
      const long = W > 7; kitchen(long ? -1.6 : -.4, B + .3); if (long) { inner(L + 2.7, B, L + 2.7, T, .3); p(r.pick(['bett', 'doppelbett']), L + 1.2, B + 1.0); thing('stash', L + 2.1, T - .6, 1); p('kommode', L + 1.2, T - .4, 2); }
      seat(r.pick(['sofa3', 'sofa4', 'ecksofa']), R - 1.1, T - .6, 2); p('tisch', R - 1.2, -.1, 0, { s: .65 }); p('teppich', R - 1.4, .1, 1, { flat: true, s: .7 }); p('lampe2', R - .4, B + .4); if (!room.own) thing('loot', R - 1.1, -.2, 1.1);
      box(R - .3, 1.1, -.4, .1, .55, .9, '#15161a'); g.add('box', R - .37, 1.1, -.4, .01, .46, .8, '#6ab4ff'); thing('tv', R - 1.2, -.5, .9); for (let i = 0; i < 4; i++) box(L + (long ? 3.2 : .4) + i * .09, .12 + (i % 2) * .1, T - .35, .3, .22, .3, r.pick(['#c49a62', '#c4392f', '#2f8a5a'])); break;
    }
    case 'eigen': room.fill({ lamps, p, box, tiled, inner, thing, block, lampAt, put: (name, x, z, s, a, y = .03, tint) => put(b, name, x, y, z, s, a, tint), b, g, at, L, R, B, T, H, sizeOf, F, r }); break;
    case 'diner': case 'imbiss': {
      tiled(L, B, R, T, '#f1ede2', '#2a2c30'); const n = Math.min(W - 2, 9), x0 = L + .6; box(x0 + n / 2, .52, B + 1.9, n, 1.04, .6, '#c4262f'); for (const y of [.25, .5, .75]) box(x0 + n / 2, y, B + 2.21, n, .03, .02, '#e8ecf0', METAL); box(x0 + n / 2, 1.07, B + 1.9, n + .1, .07, .75, '#e8ecf0', METAL); block(x0, B + 1.55, x0 + n, B + 2.25);
      for (let x = x0 + .6; x < x0 + n - .3; x += 1) { b.add('cyl', x, .35, B + 2.85, .1, .7, .1, '#d8dde2').add('cyl', x, .03, B + 2.85, .44, .06, .44, '#d8dde2').add('cyl', x, .75, B + 2.85, .42, .12, .42, '#c4262f').add('cyl', x, .69, B + 2.85, .45, .05, .45, '#e8ecf0'); }
      for (let i = 0; i < 6; i++) p(i % 3 ? 'schrank' : 'herd', x0 + .4 + i * .75, B + .35); thing('fridge', x0 + 1.6, B + 1.15, .9); for (let i = 0; i < 5; i++) { b.add('cyl', x0 + 2 + i * 1.1, 1.2, B + 1.85, .1, .24, .1, i % 2 ? '#c4262f' : '#ffd23a'); } g.add('box', 0, 2.2, B + .1, 2.6, .45, .05, '#ff4d6a').add('box', 0, 1.9, B + .1, 2.6, .06, .05, '#3fd0ff');
      for (let i = 0; i < Math.floor((W - 1) / 2.5); i++) { const x = L + 1.4 + i * 2.5; if (x > right - 1 || Math.abs(x - dx) < 1.6) continue; for (const s of [-1, 1]) { box(x + s * .85, .25, T - .9, .55, .5, 1.3, '#a81f2a'); box(x + s * 1.1, .75, T - .9, .16, .75, 1.3, '#c4262f'); box(x + s * 1.1, .8, T - .24, .17, .5, .04, '#f4f1e6'); block(x + s * .85 - .3, T - 1.55, x + s * .85 + .3, T - .2); } box(x, .74, T - .9, .8, .05, 1.1, '#f4f4f0'); b.add('cyl', x, .37, T - .9, .1, .72, .1, '#d8dde2'); thing('sofa', x + .75, T - 1.0, 1.1, { yaw: (3 + face) * Math.PI / 2, seatY: .16 }); if (i % 2 === 0) who('guest', x - .8, T - 1.0, 1.57, { sit: true }); }
      who('clerk', x0 + 1.2, B + 1.15, 0); thing('kasse', x0 + 1.6, B + 3, 1.6, { shop: 'diner' }); break;
    }
    case 'saloon': {
      const n = Math.min(W - 2.4, 6); box(L + .5 + n / 2, .55, B + 1.7, n, 1.1, .6, '#6a4326'); box(L + .5 + n / 2, 1.14, B + 1.7, n + .15, .08, .8, '#3a2416'); block(L + .5, B + 1.35, L + .5 + n, B + 2.05); barFront(L + .5, n, B + 1.7, '#7a4a26'); pub(L + .5, n, B + 1.7); for (const y of [.8, 1.4, 1.95]) { box(L + .5 + n / 2, y, B + .25, n, .06, .36, '#6e4a30'); bottles(L + .7, L + n, y + .18, B + .25); } for (let x = L + 1; x < L + n; x += .95) p('hocker', x, B + 2.55, 0);
      who('clerk', L + 1.5, B + 1.0, 0); thing('kasse', L + 2, B + 2.7, 1.7, { shop: 'saloon' }); for (let i = 0; i < 3; i++) { const x = L + 1.3 + i * 2.6; if (x > right - .8 || Math.abs(x - dx) < 1.1) continue; b.add('cyl', x, .4, T - 1.6, .8, .8, .8, '#8a5a34').add('cyl', x, .82, T - 1.6, 1, .06, 1, '#a8804f'); block(x - .4, T - 2, x + .4, T - 1.2); p('stuhl', x - .85, T - 1.6, 1); who('guest', x + .8, T - 1.6, -1.57, { idle: 'Idle_Talking_Loop' }); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(R - .1, 1.9 + i * .16, s * .35 + i * s * .12, .06, .05, .45, '#e8dcc0'); b.add('ball', R - .2, 1.85, 0, .3, .4, .26, '#7a5637'); thing('slot', R - 1.2, B + 1.0, 1.2); box(R - .5, .75, B + .8, .7, 1.5, .8, '#c4392f'); g.add('box', R - .87, 1.1, B + .8, .02, .5, .6, '#ffe09a'); block(R - .9, B + .3, R, B + 1.2); break;
    }
    case 'klinik': tiled(L, B, R, T, '#e8eef0', '#d4dee2'); till(L + 2.2, 1.0, 2.6, '#5fb0c0', 'klinik'); for (let i = 0; i < Math.floor((W - 2) / 2.6); i++) { const x = L + 1.6 + i * 2.6; if (x > right - .8) break; p('bett', x, B + 1.2, 0, { s: .95 }); box(x + .9, 1.05, B + .4, .04, 2.1, .04, '#c6cbd0', METAL); b.add('ball', x + .9, 1.95, B + .4, .16, .26, .1, '#c8e8f4'); box(x + 1.25, 1.2, B + 1.2, .05, 2.2, 2.0, '#9fd0d8'); if (i % 2) who('guest', x, B + 2.6, 3.1, { idle: 'Idle_FoldArms_Loop' }); } for (let i = 0; i < 3; i++) p('cafestuhl', right - .8 - i * .75, T - .6, 2); p('pflanze', L + .5, T - .5); thing('klinik', L + 2.2, 1.9, 1.7); break;
    case 'bank': b.sheet(0, .044, 0, W, D, '#c9c2b0'); till(-.5, -.4, Math.min(5, W - 3), '#5a4630', 'bank'); box(-.5, 1.75, -.4, Math.min(5, W - 3), 1.0, .04, '#b8d4e0', GLASS); b.add('cyl', R - 1.3, 1.1, B + .5, 1.7, .4, 1.7, '#9aa2a8', Math.PI / 2, 0, 0, METAL).add('cyl', R - 1.3, 1.1, B + .75, .5, .1, .5, '#e0b21c', Math.PI / 2, 0, 0, METAL); thing('tresor', R - 1.4, B + 1.6, 1.4); thing('bank', -.5, .7, 1.8); seat('ledersofa', L + 1.6, T - .7, 2); p('pflanze3', L + .4, T - .5); break;
    case 'kirche': b.sheet(0, .05, .6, 1.3, D - 1.4, '#8a2f3a'); for (let i = 0; i < Math.floor((D - 3) / 1); i++) for (const s of [-1, 1]) { const z = B + 2.6 + i; if (z > T - 1) break; const w = W / 2 - 1.2; box(s * (.9 + w / 2), .42, z, w, .07, .38, '#8a5a34'); box(s * (.9 + w / 2), .7, z + .2, w, .5, .06, '#7a4a2a'); block(s > 0 ? .9 : -.9 - w, z - .2, s > 0 ? .9 + w : -.9, z + .25); } box(0, .5, B + .9, 1.8, 1, .7, '#e8e0cc'); block(-.9, B + .5, .9, B + 1.3); box(0, 1.7, B + .12, .14, 1.7, .08, '#8a5a34'); box(0, 1.95, B + .12, .9, .14, .08, '#8a5a34'); for (const s of [-.7, .7]) { b.add('cyl', s, 1.12, B + .9, .07, .3, .07, '#f4f1e6'); g.add('ball', s, 1.32, B + .9, .07, .12, .07, '#ffd070'); } who('clerk', 0, B + 1.8, 0, { name: 'Pfarrer', quiet: true }); thing('kirche', 0, B + 2.2, 1.5); break;
    case 'scheune': b.sheet(0, .044, 0, W, D, '#b59a68'); for (let i = 0; i < Math.floor(W / 1.6); i++) for (let k = 0; k < 1 + (r() * 3 | 0); k++) { box(L + .9 + i * 1.6, .45 + k * .82, B + .7, 1.4, .8, .95, r.pick(['#d9b95a', '#cfa93f'])); if (!k) block(L + .2 + i * 1.6, B, L + 1.6 + i * 1.6, B + 1.2); } p('regal', R - .4, .6, 3); thing('loot', R - 1.2, .6, 1.2); b.add('cyl', L + .6, .45, T - .9, .7, .9, .7, '#8a5a34'); box(L + .1, 1.4, .4, .05, .08, 1.6, '#6e4a30'); for (let i = 0; i < 3; i++) box(L + .14, 1.1, i * .5, .05, .6, .06, '#8d9499', METAL); break;
    case 'leer': p('muell', L + .6, B + .6); box(L + 1.6, .25, B + .7, .6, .5, .6, '#c49a62'); box(L + 1.7, .7, B + .7, .45, .4, .45, '#b98a50'); break;
    case 'bar': {
      const n = Math.min(W - 2.2, 7); box(L + .5 + n / 2, .55, B + 1.7, n, 1.1, .6, '#5a3a24'); box(L + .5 + n / 2, 1.14, B + 1.7, n + .15, .08, .8, '#2a2c30'); block(L + .5, B + 1.35, L + .5 + n, B + 2.05); barFront(L + .5, n, B + 1.7, r.pick(['#2f5560', '#5a3a24', '#6a2a2a', '#3a4a34'])); pub(L + .5, n, B + 1.7);
      for (const y of [.75, 1.35]) { box(L + .5 + n / 2, y, B + .25, n, .06, .36, '#6e4a30'); bottles(L + .7, L + n, y + .18, B + .25); }
      for (let x = L + 1; x < L + n; x += .95) p('hocker', x, B + 2.55, 0); who('clerk', L + 1.5, B + 1.0, 0); thing('kasse', L + 2, B + 2.7, 1.7, { shop: 'bar' });
      for (let i = 0; i < Math.floor(W / 3); i++) { const x = L + 1.2 + i * 2.6; if (x > right - .6) break; p('tisch', x, T - 1.5, 0, { s: .85 }); p('stuhl3', x - .85, T - 1.5, 1); p('stuhl3', x, T - .65, 2); b.add('cyl', x - .1, .74, T - 1.45, .08, .18, .08, '#e8b04a').add('cyl', x + .16, .72, T - 1.6, .07, .13, .07, '#d8e4ea'); if (i % 2 === 0) who('guest', x - .8, T - 1.5, 1.57, { sit: true }); else who('guest', x, T - .68, 3.14, { sit: true }); }
      who('guest', L + Math.min(n - .3, 3.4), B + 2.62, 3.14, { idle: 'Idle_Talking_Loop' });
      if (W > 9) { b.add('box', right - 2, .8, -.4, 2.4, .22, 1.35, '#5a3a24').add('box', right - 2, .92, -.4, 2.2, .04, 1.15, '#2f8a4a'); for (const [x, z] of [[-1, -.5], [1, -.5], [-1, .5], [1, .5]]) box(right - 2 + x, .36, -.4 + z, .14, .72, .14, '#3a2416'); block(right - 3.2, -1.1, right - .8, .3); }
      g.add('box', 0, 1.7, B + .1, 1.6, .5, .05, '#ff4d6a'); lampion(L + 1.5, 0, '#ffcf80'); lampion(right - 1.5, 0, '#ffcf80'); break;
    }
    case 'strip': {
      b.sheet(0, .044, 0, W, D, '#2a1a2e'); const sx = Math.min(0, right - 2.2); b.add('cyl', sx, .28, B + 1.9, 4.2, .56, 2.8, '#3a2038').add('cyl', sx, .57, B + 1.9, 3.9, .05, 2.5, '#6a3a5a'); { const [a, c] = at(sx, B + 1.9); boxes.push([a - 1.8, c - 1.3, a + 1.8, c + 1.3]); }
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; g.add('ball', sx + Math.cos(a) * 2.08, .5, B + 1.9 + Math.sin(a) * 1.38, .12, .12, .12, NEON[i % 5]); }
      for (const s of [-1.1, 1.1]) { b.add('cyl', sx + s, 1.6, B + 1.9, .07, 2.3, .07, '#e0e4e8', 0, 0, 0, 6); who('dancer', sx + s, B + 2.15, 0, { y: .6 }); }
      for (let i = 0; i < 3; i++) { const x = L + 1.2 + i * 2.3; if (x > right - 1) break; seat('sessel', x, T - 2.3, 2); }
      box(L + .5, .55, .6, .6, 1.1, 2.2, '#4a1a3a'); box(L + .5, 1.13, .6, .75, .07, 2.35, '#e0b21c'); block(L + .2, -.5, L + .8, 1.7); bottles(L + .3, L + .75, 1.32, .2); thing('kasse', L + 1.4, .6, 1.4, { shop: 'strip' }); who('clerk', L + 1.3, 1.9, 0); who('guest', right - .8, T - 2.4, 3.1);
      for (let i = 0; i < 5; i++) lampion(L + 1 + i * (W - 2) / 4, B + .3, NEON[i]); break;
    }
    case 'casino': {
      b.sheet(0, .044, 0, W, D, '#6a1a2a'); for (let i = 0; i < Math.floor(W / 1.15) - 1; i++) { const x = L + .8 + i * 1.15; box(x, .75, B + .45, .8, 1.5, .6, NEON[i % 5]); box(x, 1.6, B + .45, .84, .25, .64, '#e0b21c'); g.add('box', x, 1.05, B + .77, .6, .42, .02, '#fff6d0'); for (let k = 0; k < 3; k++) b.add('box', x - .18 + k * .18, 1.05, B + .79, .12, .26, .02, r.pick(['#c4262f', '#2f7a4a', '#e0b21c'])); block(x - .4, B, x + .4, B + .8); if (i % 2 === 0) p('hocker', x, B + 1.45, 0); if (i % 3 === 0) thing('slot', x, B + 1.4, 1.3); }
      for (let i = 0; i < Math.max(1, Math.floor(W / 5)); i++) { const x = L + 2.3 + i * 4.4; if (x > right - 1.4) break; b.add('cyl', x, .8, .6, 2.6, .12, 1.5, '#5a3a24').add('cyl', x, .87, .6, 2.4, .04, 1.3, '#1f7a4a').add('cyl', x, .4, .6, .5, .76, .5, '#3a2416'); block(x - 1.2, 0, x + 1.2, 1.2); who('clerk', x, -.4, 0, { quiet: true }); thing('table', x, 1.6, 1.5); if (i % 2) who('guest', x + .8, 1.7, 3.1); }
      till(Math.max(L + 1.3, right - 1.4), T - 2.6, 1.8, '#4a1a2a', 'casino'); lampion(-2, 0, '#ffe09a'); lampion(2, 0, '#ffe09a'); break;
    }
    case 'buero': for (let i = 0; i < Math.floor(W / 2.4); i++) for (const z of [B + 1.2, 1]) { const x = L + 1.3 + i * 2.4; if (x > right - .6) continue; p('schreibtisch', x, z); p('buero', x, z - .8, 0, { wall: false }); box(x, .98, z, .6, .4, .06, '#15161a'); g.add('box', x, .98, z - .04, .54, .34, .01, '#9fd0ff'); if ((i + (z > 0)) % 2) who('guest', x + .9, z - .8, 0, { idle: 'Idle_TalkingPhone_Loop' }); } p('pflanze', L + .6, T - .6); thing('stash', L + 1.3, B + 2.0, 1.2); break;
    case 'rathaus': b.sheet(0, .044, .5, 2, D - 1, '#9a2f3a'); p('schreibtisch', 0, B + 1.6, 0, { s: 1.3 }); p('buero', 0, B + .7); who('clerk', 0, B + .8, 0, { name: 'Sekretariat' }); thing('rathaus', 0, B + 2.7, 1.8); for (const s of [-1, 1]) { p('buecher', s * 2.4, B + .3); p('pflanze3', s * 1.4, B + .5); if (s < 0) seat('ledersofa', L + .6, .8, 1); box(s * 3.1, .9, B + .3, .06, 1.8, .06, '#c6cbd0'); box(s * 3.1 + .3, 1.5, B + .3, .6, .4, .03, s < 0 ? '#2f5f9a' : '#d8b23a'); } break;
    case 'lager': for (let i = 0; i < Math.floor(W / 1.7); i++) for (const z of [B + .7, B + 2.2]) { const n = 1 + (r() * 3 | 0); for (let k = 0; k < n; k++) box(L + .9 + i * 1.7, .4 + k * .72, z, 1.1, .7, .95, r.pick(['#c49a62', '#b98a50', '#8a6a48', '#5a7a8a'])); block(L + .3 + i * 1.7, z - .5, L + 1.5 + i * 1.7, z + .5); } p('regal', L + .4, 1.5, 1); if (!room.own) thing('loot', L + 1.3, 1.5, 1.4); else thing('immo', 0, .5, 1.5); break;
    case 'labor': tiled(L, B, R, T, '#d8dcda', '#c4cac8'); for (const z of [B + .6, 0]) { box(-.4, .5, z, W - 2.6, .95, .75, '#aab2b8', METAL); block(L + .9, z - .4, R - 1.7, z + .4); for (let i = 0; i < 7; i++) { const x = L + 1.2 + i * (W - 3.4) / 6; b.add(i % 2 ? 'cyl' : 'cone', x, 1.13, z, .2, .32, .2, r.pick(['#7fd0ff', '#ffd23a', '#7dff8a', '#ff8ab0'])); } } p('regal', R - .4, B + 1, 3); b.add('cyl', L + .5, .55, T - 1, .6, 1.1, .6, '#2f6fc4'); if (room.own) thing('immo', 0, 1.2, 1.6); break;
    case 'werkstatt': b.sheet(0, .044, 0, W, D, '#6f7a84'); if (R - L > 9 && D > 7) { hoist(R - 3.1, .2); for (const s of [-1, 1]) b.sheet(L + 3.2, .05, -.2 + s * .95, 3.2, .12, '#e8b83a'); b.sheet(L + 3.2, .048, -.2, 3.2, 1.8, '#1f2226'); for (const s of [-1.6, 1.6]) b.sheet(L + 3.2 + s, .05, -.2, .12, 1.9, '#e8b83a'); } for (let x = L + .8; x < R; x += 1.9) box(x, H - .06, 0, .1, .14, D, '#5a636b', METAL); for (let i = 0; i < 3; i++) b.add('cyl', L + 1.3 + i * .28, .16, T - .8, .2, .3, .2, ['#c4392f', '#26282c', '#2f6fc4'][i]); box(L + .5, .5, 0, .7, .95, 2.6, '#8a5a34'); block(L, -1.3, L + .9, 1.3); for (let i = 0; i < 6; i++) box(L + .1, 1.1, -1 + i * .4, .05, .3, .08, '#aab2b8', METAL); for (let i = 0; i < 4; i++) b.add('torus', R - .8, .16 + i * .28, B + .8, 1.1, 1.1, 1.1, '#222428', Math.PI / 2); block(R - 1.3, B + .3, R - .3, B + 1.3); till(.2, B + 1.3, 1.8, '#4a5a6a', 'werkstatt'); break;
    case 'police': till(-1, -.2, Math.min(5, W - 4), '#2c4a8f', 'police'); for (let i = 0; i < 3; i++) { const x = L + 1.4 + i * 2.4; if (x > R - 1) break; for (let k = -1; k <= 1; k += .25) b.add('cyl', x + k, .9, B + 2.1, .05, 1.8, .05, '#8d9499'); p('bett', x, B + .9, 1, { s: .8 }); block(x - 1.1, B + 2, x + 1.1, B + 2.2); } seat('sessel2', L + .7, T - .8, 1); p('kommode2', right - .8, B + .5); break;
    case 'puff': b.sheet(0, .044, 0, W, D, '#5a1a30'); till(L + 2, B + 1.3, 2.4, '#6a1a3a', 'puff'); for (let i = 0; i < 3; i++) { const x = 0 + i * 3; if (x > right - 1.2) break; inner(x - 1.4, B, x - 1.4, B + 2.6); lamps.push({ x, y: 2.2, z: B + 1.2, c: '#ff5a6a', k: .4 }); p('edelbett', x, B + 1.4); lampion(x, B + .4, '#ff4a6a'); } seat('sofa', L + 1.9, T - .7, 2); seat('ledersofa', 1.4, T - .7, 2); p('pflanze3', L + .4, T - .4); lampion(L + 2, 0, '#ff3fa4'); break;
    case 'hq': seat('ecksofa', L + 2, T - 1.6, 2); b.add('box', 1.2, .8, B + 1.8, 2.4, .22, 1.3, '#5a3a24').add('box', 1.2, .92, B + 1.8, 2.2, .04, 1.1, '#7a1a2a'); block(0, B + 1.1, 2.4, B + 2.5); for (let i = 0; i < 3; i++) box(L + .7, .25 + i * .45, B + .8, .7, .44, .7, '#4a5a3a'); block(L + .3, B + .4, L + 1.1, B + 1.2); thing('loot', L + 1.6, B + 1, 1.2); p('grossregal', right - 1, B + .3); p('kamin', L + .4, .6, 1); p('tafel', 2.2, 1.0, 0, { s: .8 }); for (const [x, z, t] of [[1.1, 1, 1], [3.3, 1, 3]]) p('stuhl3', x, z, t); box(0, 1.9, B + .1, 3, 1.3, .04, '#1c1c22'); g.add('box', 0, 1.9, B + .13, 1.6, .14, .02, '#ff5a3a'); who('guard', 2.9, B + 2.0, -1.5); who('guard', -1, B + 1.4, 0); thing('stash', right - 1, B + 1.0, 1.2); bottles(.3, 1.4, 1.1, B + 1.4); break;
    default: { // Läden: Regale voller Ware und eine Kasse
      const cols = { baecker: ['#c98a4a', '#e0b070', '#8a5a2e', '#f1dcae'], apotheke: ['#f4f4f4', '#4fb06a', '#e8483a', '#7fb8e0'], buch: ['#c4392f', '#3f6fc4', '#2f7a4a', '#e8c24a', '#7a4f7a'], elektro: ['#26282e', '#5a5f66', '#3fb0c9', '#e8e8e8'], mode: ['#c4392f', '#3f6fc4', '#ee6fa8', '#f2b01e', '#2f8a5a'], barber: ['#3f6fc4', '#f4f1e6'], waffen: ['#4a5a3a', '#26282c', '#8a5a32'], baumarkt: ['#c49a62', '#f08a2a', '#5a5f66', '#aab2b8'], supermarkt: ['#c4392f', '#ffd23a', '#2f8f4a', '#3f6fc4', '#f4f1e6'] }[type] || ['#c4392f', '#3f6fc4', '#e8c24a'];
      tiled(L, B, R, T, '#e2ddd0', '#d0c9b8');
      if (type === 'barber') { for (let i = 0; i < Math.floor(W / 2); i++) { const x = L + 1 + i * 1.9; if (x > R - .7) break; box(x, 1.05, B + .12, 1.1, .8, .05, '#c6d8e0', GLASS); box(x, .75, B + .25, 1.2, .06, .4, '#f4f1e6'); p('buero', x, B + 1.2, 2); } till(L + 1.4, 1.2, 1.8, '#2a3350', type); seat('sessel2', L + .6, T - .7, 1); }
      else {
        if (['supermarkt', 'tanke'].includes(type)) cooler(L + .1, right - .1, B + .45); else for (let i = 0; i < Math.floor((W - 1) / 1.7); i++) goods('grossregal', L + 1 + i * 1.7, B + .3, 0, cols);
        for (let i = 0; i < Math.floor((W - 3) / 2.2); i++) goods('regal', L + 3.2 + i * 2.2 > right - .5 ? right - .6 : L + 3.2 + i * 2.2, .1, 1, cols);
        if (type === 'mode') for (let i = 0; i < 6; i++) b.add('cyl', L + .5, 1.0, T - 3 + i * .3, .34, .8, .1, r.pick(cols));
        till(L + 1.4, T - 2.4, 1.8, { baecker: '#a86a32', apotheke: '#2f8a5a', buch: '#5a3a24', waffen: '#3a3f35' }[type] || '#8a6a48', type); p('pflanze2', L + .4, T - .4);
      }
      if (W > 7) who('guest', right - .8, .9, 3, { idle: 'Idle_Loop' });
    }
  }
  if (home) {
    // Bilder, Uhr, Regalbrett, Steckdosen, Schalter, Kabel und Heizkörper: alles flach an der Wand, nichts steht im Weg
    const art = ['#3f6f8f', '#c4785a', '#7a9a6a', '#d8c08a', '#8a6a7a', '#2f4a60', '#b34a3a'];
    const taken = (x, z) => windows.some(w => w.ax && Math.abs(w.z - z) < .4 && Math.abs(w.x - x) < w.w / 2 + .5) || !floor && z > 0 && Math.abs(x - dx) < 1.2 || walls.some(q => { const [a, c] = at(x, z - Math.sign(z) * .2); return q[2] - q[0] < .3 && a > q[0] - .5 && a < q[2] + .5 && c > q[1] - .1 && c < q[3] + .1; });
    let clock = false, shelf = false;
    for (const [z, f] of [[B + .095, 1], [T - .095, -1]]) for (let x = L + .9; x < right0 - .7; x += r.range(1.3, 2.1)) {
      if (taken(x, z)) continue;
      const k = r();
      if (!clock && k < .3) { clock = true; b.add('cyl', x, 1.98, z, .34, .04, .34, '#2a2c30', Math.PI / 2).add('cyl', x, 1.98, z + f * .025, .29, .02, .29, '#f4f1e6', Math.PI / 2); box(x, 2.03, z + f * .04, .015, .11, .01, '#22242a', 0); box(x + .035, 1.98, z + f * .04, .08, .015, .01, '#22242a', 0); }
      else if (!shelf && k < .5) { shelf = true; box(x, 1.62, z + f * .09, .95, .04, .2, '#6e4a30', 1); for (const s of [-.4, .4]) box(x + s, 1.56, z + f * .06, .03, .1, .12, '#3a2416'); for (let i = 0; i < 6; i++) { const h = r.range(.1, .24); b.add(i % 3 ? 'box' : 'cyl', x - .36 + i * .13 + r() * .03, 1.64 + h / 2, z + f * .09, r.range(.05, .09), h, .1, r.pick(art)); } }
      else { const w = r.range(.34, .72), h = w * r.range(.65, 1.25), y = r.range(1.55, 1.8), c = r.pick(art); box(x, y, z, w + .07, h + .07, .035, r() < .5 ? '#4a3626' : '#2a2c30', 1); box(x, y, z + f * .015, w, h, .02, '#e8e0cc', 0); box(x, y - h * .12, z + f * .028, w * .82, h * .5, .008, c, 0); b.add('ball', x + w * .18, y + h * .2, z + f * .03, h * .22, h * .22, .012, r.pick(art)); }
    }
    if (room.plan) {
      // Flurwand zum Bad: Wandregal, Plakat, Kalender und Garderobe
      const x = 3.4 - .1;
      box(x, 1.7, -1.9, .02, .85, .62, '#2a2c30', 1); box(x - .014, 1.7, -1.9, .02, .77, .54, '#d8642f', 0); box(x - .028, 1.82, -1.9, .01, .14, .4, '#f4e8c0', 0); b.add('ball', x - .03, 1.55, -1.9, .02, .3, .3, '#2f4a60');
      box(x - .09, 1.5, -.55, .2, .04, 1.0, '#6e4a30', 1); box(x - .09, 1.95, -.55, .2, .04, 1.0, '#6e4a30', 1); for (const y of [1.52, 1.97]) for (let i = 0; i < 7; i++) { const h = r.range(.12, .3); b.add(i % 3 === 2 ? 'cyl' : 'box', x - .09, y + h / 2, -.98 + i * .14 + r() * .03, .13, h, r.range(.05, .1), r.pick(art)); }
      box(x, 1.55, .55, .02, .5, .36, '#f4f4f0', 0); box(x - .014, 1.74, .55, .01, .1, .36, '#c4392f', 0); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) box(x - .014, 1.62 - i * .07, .42 + j * .065, .008, .03, .035, '#55585e', 0);
      box(x - .03, 1.72, 2.65, .04, .08, .5, '#6e4a30', 1); box(x - .08, 1.38, 2.55, .08, .6, .26, '#3a4a5a', 14); box(x - .08, 1.62, 2.75, .1, .14, .16, '#c4785a', 14);
    }
    for (const x of [L + .55, -1.2, right0 - .6]) { box(x, .3, B + .1, .1, .09, .02, '#f4f4f0', 0); box(x, .3, B + .113, .05, .03, .005, '#22242a', 0); if (r() < .6) { box(x + .02, .17, B + .12, .015, .26, .012, '#1c1c20', 0); box(x + .25, .05, B + .14, .48, .012, .015, '#1c1c20', 0); } }
    if (!floor) box(dx + .82, 1.15, T - .095, .09, .13, .02, '#f4f4f0', 0);
    for (const w of windows) if (w.ax && w.lo > .5) { const z = w.z > 0 ? T - .13 : B + .13; for (let i = 0; i < 9; i++) b.add('box', w.x - .4 + i * .1, .42, z, .065, .5, .07, '#d8d8d4'); box(w.x, .7, z, .92, .03, .09, '#c6c8c4', 0); box(w.x, w.lo - .08, z - Math.sign(w.z) * .03, w.w + .12, .035, .18, '#e8e4da', 0); b.add('cyl', w.x + w.w / 2 - .16, w.lo + .03, z - Math.sign(w.z) * .03, .11, .17, .11, '#b0623a').add('ball', w.x + w.w / 2 - .16, w.lo + .2, z - Math.sign(w.z) * .03, .2, .18, .2, '#3f7f38'); }
  }
  if (room.id && !floor && room.sell !== false && !room.home && !['hq', 'eigen', 'kirche', 'rathaus', 'klinik', 'police'].includes(type) && !things.some(t => t.type === 'kasse')) thing('immo', dx - 1.15, T - .7, 1.25);
  // drehen und an den Platz setzen
  const out = new Builder(), shine = new Builder(); out.append(b, cos, sin, cx, cz); shine.append(g, cos, sin, cx, cz);
  const group = new THREE.Group(); group.position.y = y; 
  const L2 = lamps.map(l => { const [x, z] = at(l.x, l.z); return { ...l, x, z }; }), W2 = windows.map(w => { const [x, z] = at(w.x, w.z); return { ...w, x, z }; });
  if (!room.fill) wayFree();
  // Vor der Tür steht nie etwas im Weg
  if (!floor) { const [a, c] = at(dx - .65, T - 1.7), [e, g2] = at(dx + .65, T - .2), x0 = Math.min(a, e), z0 = Math.min(c, g2), x1 = Math.max(a, e), z1 = Math.max(c, g2); for (let i = boxes.length - 1; i >= 0; i--) { const q = boxes[i]; if (!walls.includes(q) && q[0] < x1 && q[2] > x0 && q[1] < z1 && q[3] > z0) boxes.splice(i, 1); } }
  return { group, out, shine, boxes, walls, things, people, lamps: L2, windows: W2, H, y };
}
