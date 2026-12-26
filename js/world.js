import * as THREE from 'three';
import { roadside, mailbox, lot } from './roadside.js';
import { Builder, seeded, MAT, SIDING, RIBS, GLASS, uSnow, uAutumn, uNight, uWet, STRAW, LEAF } from './util.js';
import { Paint, flatMesh, groundMaterial, dropGround, typeOf, noise as grain, ASPHALT as TAR, PAVE, GRAVEL, DIRT, GRASS } from './ground.js';
import { LANDMARKS, FOOT } from './horizon.js';
import { cropMeshes } from './crops.js';
import { Cloth } from './cloth.js';
import { uMaps, GLSL } from './tex.js';
import { DECO, YARD } from './deco.js';
import { breakSet, addBreak, finishBreaks } from './props.js';
import { PLACES, scatter } from './outskirts.js';
import { blob, ribbon, pond } from './water.js';
import { GANGS } from './zones.js';
import { chunkKind, gangOf, areaOf, hasRoad, siteAt, near, segmentsIn, otherRoad, river, lake, riversIn, LAKES, alpine } from './layout.js';
import { camp, homeCamp } from './camp.js';
import { PLACES as QUARTERS } from './districts.js';
import { lamp, CITY } from './city.js';
import { RURAL } from './rural.js';
import { makeCar, freeCar } from './vehicles.js';
import { plant } from './nature.js';
import { height, ground as soil } from './terrain.js';
import { houses, plan, curtain } from './models.js';
import { wagons, hideWagon } from './wagons.js';
import { Signs, cell } from './signs.js';
export const stolen = new Set();
// Verbindungen zum Spielstand: Lage der Viertel, eigene Häuser, bebautes Land
export const hooks = { bloom: () => 50, prop: () => null, covers: () => false, sign: () => null, home: null };

export const CHUNK = 64;
export const ROAD = 9;
const VIEW = 3;
const mod = (a, n) => ((a % n) + n) % n;

export { chunkKind };

const PAINT = ['#e9e4d4', '#9fd0c7', '#f0c26b', '#d98a8a', '#a9bbe0', '#c9d98f', '#e8a15c', '#b9a6c9'];
const JUNK = ['#8a5a3c', '#5d6b73', '#b34a3a', '#3f6f8f', '#c2a33a', '#77804f', '#dcdcd4'];

export { uSnow, uAutumn, uWet };
// Teile mit eigener Farbe am Boden (Sandring um Teiche und so)
const GROUND = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 });
// Hügelboden als Gitter; die Farben (Kuppen heller, steile Stellen erdig) werden in die Bodenkarte gemalt
function* terrain(paint, X, Z, color) {
  const N = 32, g = new THREE.PlaneGeometry(CHUNK, CHUNK, N, N).rotateX(-Math.PI / 2).translate(X + CHUNK / 2, 0, Z + CHUNK / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { if (i % 100 === 99) yield; p.setY(i, soil(p.getX(i), p.getZ(i)) - 0.02); }
  const base = new THREE.Color(color), top = new THREE.Color('#c4d65a'), dirt = new THREE.Color('#a48a55'), path = new THREE.Color('#b59a68'), rock = new THREE.Color('#8f8c80'), snowy = new THREE.Color('#eef2f6'), c = new THREE.Color(), sand = new THREE.Color('#c9b77e'), shoulder = new THREE.Color('#9a9384');
  const own = typeOf(color), rgb = [0, 0, 0], R = paint.res;
  for (let j = 0; j < R; j++) {
    if (j % 6 === 5) yield;
    for (let i = 0; i < R; i++) {
      const x = X + (i + .5) * paint.step, z = Z + (j + .5) * paint.step, h = soil(x, z), slope = Math.hypot(soil(x + 1, z) - h, soil(x, z + 1) - h), k = j * R + i;
      const wob = (grain(x * .45, z * .45) - .5) * 2.4;
      c.copy(base).lerp(top, Math.max(0, Math.min(1, (h - 10) / 30) * .5));
      let type = own, a = own ? 1 : 0;
      const put = (col, t, q) => { if (q <= 0) return; q = Math.min(1, q); c.lerp(col, q); if (q > a * .5) { type = t; a = Math.max(a, q); } };
      put(rock, GRAVEL, Math.min(.85, (h - 44) / 30)); put(dirt, DIRT, (slope - 0.42) * 2.2); put(rock, GRAVEL, (slope - 0.75) * 2.5);
      if (h > 72) { c.lerp(snowy, Math.min(1, (h - 72) / 14) * (slope < 1.1 ? 1 : .35)); type = DIRT; a = Math.max(a, .6); }
      const t = near(x, z, false).d + wob * .6, v = near(x, z).d + wob;
      if (t < 2.6) put(path, DIRT, (2.6 - t) / 1.2);
      if (v < 8) put(dirt, DIRT, (8 - v) / 3);
      if (v < 5.6) put(shoulder, GRAVEL, (5.6 - v) / 1.2);
      const w = river(x, z);
      if (w && w.d + wob < 10) put(sand, DIRT, (10 - w.d - wob) / 2.5);
      const l = lake(x, z); if (l && l.d + wob < 6) put(sand, DIRT, (6 - l.d - wob) / 4);
      const n = c.getHex(THREE.SRGBColorSpace); rgb[0] = n >> 16 & 255; rgb[1] = n >> 8 & 255; rgb[2] = n & 255;
      paint.col[k * 4] = rgb[0]; paint.col[k * 4 + 1] = rgb[1]; paint.col[k * 4 + 2] = rgb[2];
      for (let q = 0; q < 4; q++) paint.wgt[k * 4 + q] = type === q + 1 ? 255 * a : 0;
    }
  }
  g.computeVertexNormals();
  // Normalen an den Kachelrändern aus der Höhe, sonst sieht man Nähte
  const n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { if (i % 150 === 149) yield; const x = p.getX(i), z = p.getZ(i); v.set(soil(x - 1, z) - soil(x + 1, z), 2, soil(x, z - 1) - soil(x, z + 1)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
// Landstraße als Band, das dem Gelände folgt
const ASPHALT = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
ASPHALT.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uMaps, uSnow, uWet });
  s.vertexShader = 'attribute float edge; varying float vEdge; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = `uniform float uSnow; uniform float uWet; varying float vEdge; varying vec3 vW;\n${GLSL}\nfloat sRough = 0.8; vec2 sN = vec2(0.0);\n` + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec4 tx = surf(vW.xz, 11.0, 4.0); float big = texture(uMaps, vec3(vW.xz / 19.0, 8.0)).r - 0.46, rag = texture(uMaps, vec3(vW.xz / 2.3, 13.0)).r;
      // ausgefranster Rand, darunter liegt der Schotter des Bodens
      if (vEdge > 0.9 + (rag - 0.5) * 0.24) discard;
      diffuseColor.rgb *= mix(1.0, tx.r * 2.0, 0.9) * (1.0 + big * 0.55);
      // blankgefahrene Spuren
      float lane = smoothstep(0.16, 0.0, abs(abs(vEdge - 0.45) - 0.17));
      diffuseColor.rgb *= 1.0 - lane * 0.13;
      sN = tx.ba * 2.0 - 1.0; sRough = clamp(0.55 + tx.g * 0.45 - lane * 0.1, 0.1, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.75, 0.85), uSnow * smoothstep(0.0, 0.25, big + vEdge * 0.3 - lane * 0.2) * 0.85);
      float pud = uWet * puddle(vW.xz + lane * 0.6);
      diffuseColor.rgb *= 1.0 - uWet * 0.45; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.245, 0.31), pud * 0.8); sRough = mix(mix(sRough, sRough * 0.3, uWet), 0.02, pud); sN *= 1.0 - pud;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;')
    .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(sN.x, 0.0, sN.y, 0.0)).xyz * 0.8);');
};
ASPHALT.customProgramCacheKey = () => 'strasse';
function road(cx, cz) {
  const segs = segmentsIn(cx, cz);
  if (!segs.length) return null;
  const pos = [], col = [], edges = [], c = new THREE.Color();
  // die Fahrbahn liegt nie unter dem sichtbaren Gelände (dessen Raster ist 2 m weit)
  const X = cx * CHUNK, Z = cz * CHUNK, step = CHUNK / 32;
  const deck = (x, z) => {
    const i = Math.floor((x - X) / step), j = Math.floor((z - Z) / step), u = (x - X) / step - i, v = (z - Z) / step - j, h = (p, q) => height(X + p * step, Z + q * step);
    const under = u + v < 1 ? h(i, j) * (1 - u - v) + h(i + 1, j) * u + h(i, j + 1) * v : h(i + 1, j + 1) * (u + v - 1) + h(i, j + 1) * (1 - u) + h(i + 1, j) * (1 - v);
    return Math.max(height(x, z), under);
  };
  const quad = (p, q, r, s, color, lift, e0 = 0, e1 = 0) => {
    c.set(color);
    for (const [[x, z], e] of [[p, e0], [q, e1], [r, e0], [q, e1], [s, e1], [r, e0]]) { pos.push(x, deck(x, z) + lift, z); col.push(c.r, c.g, c.b); edges.push(e); }
  };
  for (const { a, b, k, edge } of segs) {
    // Querrichtung je Ende aus den Nachbarpunkten, sonst klaffen Lücken in Kurven
    const dir = n => { const p = edge.pts[Math.max(0, n - 1)], q = edge.pts[Math.min(edge.pts.length - 1, n + 1)], l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [-(q.z - p.z) / l, (q.x - p.x) / l]; };
    const na = dir(k - 1), nb = dir(k), A = o => [a.x + na[0] * o, a.z + na[1] * o], Bq = o => [b.x + nb[0] * o, b.z + nb[1] * o];
    const lanes = [-4, -2, 0, 2, 4];
    // nah am Ort in kurzen Stücken: was auf der Ortsstraße läge, bleibt weg, so entsteht eine saubere Einmündung
    const onTown = (x, z) => { const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK); return z - j * CHUNK < ROAD - .8 && hasRoad(i, j, 'top') || x - i * CHUNK < ROAD - .8 && hasRoad(i, j, 'left'); };
    const site = siteAt(Math.floor(a.x / CHUNK), Math.floor(a.z / CHUNK)) || siteAt(Math.floor(b.x / CHUNK), Math.floor(b.z / CHUNK)), cuts = site ? Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .7)) : 1;
    const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (let n = 0; n < 4; n++) for (let s = 0; s < cuts; s++) {
      const p = mix(A(lanes[n]), Bq(lanes[n]), s / cuts), q = mix(A(lanes[n + 1]), Bq(lanes[n + 1]), s / cuts), u = mix(A(lanes[n]), Bq(lanes[n]), (s + 1) / cuts), v = mix(A(lanes[n + 1]), Bq(lanes[n + 1]), (s + 1) / cuts);
      if (site && onTown((p[0] + v[0]) / 2, (p[1] + v[1]) / 2)) continue;
      quad(p, q, u, v, '#67635f', 0.1, Math.abs(lanes[n]) / 4, Math.abs(lanes[n + 1]) / 4);
    }
    const free = (o, reach, first) => {
      const [x, z] = [(A(o)[0] + Bq(o)[0]) / 2, (A(o)[1] + Bq(o)[1]) / 2], i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK);
      if (z - j * CHUNK < ROAD && hasRoad(i, j, 'top') || x - i * CHUNK < ROAD && hasRoad(i, j, 'left')) return false;
      return !otherRoad(x, z, edge, reach, first);
    };
    if (k % 3 && free(0, 3.8, true)) quad(A(-0.14), A(0.14), Bq(-0.14), Bq(0.14), '#e8d96a', 0.12);
    for (const s of [-3.6, 3.6]) if (free(s, 3.7, false)) quad(A(s - 0.08), A(s + 0.08), Bq(s - 0.08), Bq(s + 0.08), '#d8d4c8', 0.12);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edges, 1));
  const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  const m = new THREE.Mesh(g, ASPHALT);
  m.receiveShadow = true;
  return m;
}
// Fenster und Lampen: tagsüber dezent, nachts hell
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

// Lichtkegel der Laternen auf dem Boden, nur nachts
const POOL = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uNight }, vertexShader: 'attribute vec3 tint; varying vec2 vU; varying vec3 vT; void main(){ vU = uv; vT = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; varying vec3 vT; uniform float uNight; void main(){ float d = length(vU); float k = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vT * k * k * uNight * 0.4, 1.0); }' });
function pools(list) { const pos = [], uv = [], tint = [], idx = [], c = new THREE.Color(); for (const [x, y, z, r, col, wall] of list) { const b = pos.length / 3; c.set(col || '#ffce84'); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { if (wall) pos.push(x + u * wall[0], y + v * wall[1], z); else pos.push(x + u * r, y, z + v * r); uv.push(u * (wall ? .72 : 1), v * (wall ? .72 : 1)); tint.push(c.r, c.g, c.b); } idx.push(b, b + 2, b + 1, b, b + 3, b + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, POOL); m.renderOrder = 2; return m; }

// Grundfarbe je Kachelart
const GROUNDS = { gunshop: '#a89a74', berg: '#7f9a52', downtown: '#b4b0a6', cityblock: '#a9a59c', cityshops: '#b0a99a', citypark: '#6fae48', rathaus: '#beb8aa', casino: '#a89a94', strip: '#9a8f98', mainstreet: '#b8b09c', bauland: '#8fae5a', villen: '#7fbf55', industrie: '#9a958a', klinik: '#a7b0a8', kirche: '#7fb552', diner: '#9a968c', dorf: '#8fb85a', saloon: '#a08a62', blocks: '#8f8c80', saegewerk: '#a08a5e', friend: '#93b85a', puff: '#9a6a78', park: '#8fbf55', wild: '#86b944', cabin: '#78ad42', camp: '#9fae5e', junk: '#b09468', forest: '#6f9f3c', field: '#a98f4a', lake: '#8fc25a', party: '#a9a35e', market: '#a7a9a0', home: '#93c058', plot: '#9cc75c', police: '#a7a9a0', baumarkt: '#b4aea2', farm: '#9a8a52', tanke: '#a3a79a', playground: '#8fbf55', bolz: '#86b552', suburb: '#79c458', mode: '#8fbf55', barber: '#8fbf55', slum: '#8a7a5c', hq: '#8a857a', schrott: '#8d7350' };

export class Chunk {
  // leere Sammelstelle, auch fürs selbst Gebaute
  static blank(r) { return Object.assign(Object.create(Chunk.prototype), { b: new Builder(), d: new Builder(), glow: new Builder(), tops: [], soft: new Cloth(), brk: breakSet(), rooms: [], nat: [], gates: [], inst: [], wag: [], signs: new Signs(), pool: [], crops: [], smoke: [], group: new THREE.Group(), boxes: [], circles: [], things: [], map: [], r }); }
  // Fügt die gesammelten Formen als Netze in eine Gruppe ein; Haushüllen werden eigene Netze
  static *finishing(o, group) {
    const rects = o.gates.map(g => g.rect), parts = rects.length ? [o.b, o.d, o.glow].map(b => b.split(rects)) : null; yield;
    const solid = o.b.mesh(); group.add(solid); yield;
    const small = o.d.mesh(MAT, false, true), glow = o.glow.mesh(GLOW, false, false);
    group.add(small, glow); yield;
    const nature = o.nat.length ? plant(o.nat, group) : null;
    const single = new THREE.Group(); let merged = null;
    if (parts) {
      const all = new Builder(), shine = new Builder();
      for (let i = 0; i < rects.length; i++) { const g = new THREE.Group(), t = parts[0][i].append(parts[1][i]); all.append(t); shine.append(parts[2][i]); g.add(t.mesh()); if (parts[2][i].count) g.add(parts[2][i].mesh(GLOW, false, false)); single.add(g); o.gates[i].room.hide = g; if (i % 3 === 2) yield; }
      if (rects.length > 1) { merged = new THREE.Group(); merged.add(all.mesh()); if (shine.count) merged.add(shine.mesh(GLOW, false, false)); group.add(merged); single.visible = false; }
    }
    group.add(single); yield;
    o.signs.meshes(group); if (o.brk) finishBreaks(o.brk, group);
    const built = o.inst.length ? houses(o.inst, group) : null; if (o.wag.length) wagons(o.wag, group); if (o.pool?.length) group.add(pools(o.pool));
    const fruit = o.crops?.length ? cropMeshes(o.crops) : null; if (fruit) group.add(fruit);
    // wo hohe Frucht steht: fürs Bremsen, Rascheln und fliegende Halme
    if (o.crops?.length) o.veg = new Map(o.crops.map(c => [Math.round(c[1]) + ',' + Math.round(c[3]), c[0]]));
    if (o.soft?.count) group.add(o.soft.mesh());
    return { small, nature, merged, single, built, fruit };
  }
  static finish(o, group) { const it = Chunk.finishing(o, group); let s; while (!(s = it.next()).done); return s.value; }

  constructor(cx, cz, later) {
    this.cx = cx; this.cz = cz; this.kind = chunkKind(cx, cz);
    this.X = cx * CHUNK; this.Z = cz * CHUNK;
    this.steps = this.build(cx, cz);
    if (!later) while (!this.steps.next().done);
  }
  *build(cx, cz) {
    this.boxes = []; this.circles = []; this.things = []; this.map = [];
    this.group = new THREE.Group();
    const b = this.b = new Builder(), flat = this.flat = new Builder();
    this.d = new Builder(); this.glow = new Builder(); this.rooms = []; this.nat = []; this.gates = []; this.inst = []; this.wag = []; this.signs = new Signs(); this.pool = []; this.crops = []; this.smoke = [];
    const r = this.r = seeded(cx, cz);
    const X = this.X = cx * CHUNK, Z = this.Z = cz * CHUNK;
    // Orte liegen eben auf ihrer Höhe, die Natur folgt dem Gelände
    const spot = siteAt(cx, cz), hilly = this.hilly = !spot;
    this.brk = breakSet(); this.breaks = this.brk.list; this.soft = new Cloth(hilly ? height : null);
    for (const [kind, x, z] of LANDMARKS) for (const [dx, dz, rad] of FOOT[kind]) if (Math.floor((x + dx) / CHUNK) === cx && Math.floor((z + dz) / CHUNK) === cz) this.circles.push([x + dx, z + dz, rad]);
    this.base = spot?.E || 0;
    this.group.position.y = this.base;
    if (hilly) b.lift = this.d.lift = this.glow.lift = flat.lift = this.brk.b.lift = height;

    const turf = GANGS[gangOf(cx, cz)], area = this.area = areaOf(cx, cz), bloom = this.bloom = spot ? hooks.bloom(cx, cz) : 60;
    const ground = GROUNDS[this.kind] || '#8fae5a';
    this.cars = [];
    const paint = this.paint = new Paint(X, Z, hilly ? 128 : 256, ground);
    this.urbanGround = ['city', 'town', 'village'].includes(spot?.type);
    const land_ = hilly ? yield* terrain(paint, X, Z, ground) : null;
    yield;
    const top = hasRoad(cx, cz, 'top'), left = hasRoad(cx, cz, 'left');
    if (top || !hilly) this.rect(0, 0, CHUNK, ROAD, 0, top ? '#6d6a68' : ground);
    if (left || !hilly) this.rect(0, left ? 0 : ROAD, ROAD, left ? CHUNK : CHUNK - ROAD, 0, left ? '#6d6a68' : ground);
    if (!top && !left && (hasRoad(cx - 1, cz, 'top') || hasRoad(cx, cz - 1, 'left'))) this.rect(0, 0, ROAD, ROAD, 0.01, '#6d6a68');
    if (turf) for (const [x, z] of [[10.5, 10.5], [62, 10.5]]) { this.cyl(X + x, Z + z, 0.16, 4.2, '#555a60', true); b.add('box', X + x + 0.75, 3.6, Z + z, 1.4, 0.9, 0.06, turf.color).add('box', X + x + 0.75, 3.6, Z + z + 0.05, 0.7, 0.22, 0.02, turf.accent); }
    for (let i = 14; i < CHUNK; i += 8) { if (top) this.rect(i, 4.3, 3.5, 0.3, 0.02, '#e8d96a'); if (left) this.rect(4.3, i, 0.3, 3.5, 0.02, '#e8d96a'); }
    const ribbon = road(cx, cz);
    if (ribbon) { ribbon.position.y = -this.base; this.group.add(ribbon); }
    // Dreck, Pfützen, Müll
    const urban = ['city', 'suburb', 'villa'].includes(area), clean = hilly || ['plot', 'suburb', 'mode', 'barber', 'cabin', 'villen', 'bauland', 'kirche', 'dorf', 'klinik'].includes(this.kind) || urban, mess = Math.round((clean ? (urban ? 26 : 0) : 90) * Math.max(0, 1.75 - bloom / 60));
    for (let i = 0; i < (clean ? 0 : 26); i++) {
      const s = r.range(1, 4.5);
      this.rect(r.range(left ? ROAD + 0.5 : 1, CHUNK - 6), r.range(top ? ROAD + 0.5 : 1, CHUNK - 6), s, s * r.range(0.4, 1.2), 0.012 + i * 0.0004, r.pick(['#8d7048', '#7a6240', '#9c8456', '#6f8f40']), true);
    }
    for (let i = 0; i < mess; i++) {
      const x = X + r.range(left ? ROAD + 0.5 : 1, CHUNK - 1), z = Z + r.range(top ? ROAD + 0.5 : 1, CHUNK - 1);
      if (!(this.kind === 'home' && z - Z < 48) && !(['home', 'camp'].includes(this.kind) && i % 2)) this.litter(x, z);
    }

    { const st = siteAt(cx, cz); if (st?.grid) roadside(this, top, left, hasRoad(cx + 1, cz, 'left'), hasRoad(cx, cz + 1, 'top'), st.type === 'city' ? 'city' : st.type); }
    if (this.kind === 'home') homeCamp(this);
    else if (this.kind === 'camp') yield* camp(this);
    else if (CITY[this.kind]) CITY[this.kind](this);
    else if (RURAL[this.kind]) RURAL[this.kind](this);
    else if (QUARTERS[this.kind]) QUARTERS[this.kind](this);
    else if (PLACES[this.kind]) PLACES[this.kind](this);
        else if (this.kind === 'police') this.police();
    else if (this.kind === 'baumarkt') this.baumarkt();
    else if (this.kind === 'gunshop') this.gunshop();
    else if (this.kind === 'lake') this.lake();
    else if (this.kind === 'forest') yield* this.forest();
    else if (this.kind === 'wild') this.wild();
    else if (this.kind === 'berg') yield* this.berg();
    else if (this.kind === 'field') yield* this.field();
    else if (this.kind === 'cabin') this.cabin();
    else if (['junk', 'market', 'party', 'park'].includes(this.kind)) {
      const plan = [
        [[22, 22], [50, 25], [24, 49], [48, 51]], [[22.7, 22.7], [50, 19], [42, 50]], [[22.7, 22.7], [51, 40], [27, 51]],
        [[22.7, 22.7], [49, 47]], [[22.7, 22.7], [50, 23], [23, 46], [51, 51]],
      ][r() * 5 | 0];
      for (let i = plan.length; i < 4; i++) for (let k = 0; k < 4; k++) this.tree(X + r.range(12, 61), Z + r.range(12, 61), r.range(0.9, 1.4));
      let q = 0;
      for (const [px, pz] of plan) {
        const x = X + px, z = Z + pz;
        if (this.kind === 'junk') this.junkLot(x, z);
        else if (this.kind === 'market' && q === 0) this.kiosk(x, z);
        else if (this.kind === 'party' && q === plan.length - 1) this.partyLot(x, z);
        else this.lot(x, z);
        q++;
      }
    }
    this.waters();
    if (this.bloom < 34 && !hilly) this.shabby(); else if (this.bloom > 66 && !hilly) this.pretty();
    lot(this, this.kind, lamp); // erst jetzt, damit nichts übereinander steht
    // Findlinge zum Steine klopfen
    if (['junk', 'party', 'cabin', 'berg'].includes(this.kind)) for (let i = r() * 3 | 0; i >= 0; i--) this.rock(X + r.range(11, 15), Z + r.range(12, 60));
    // Laterne am Straßenrand
    if (!hilly && (top || left) && !CITY[this.kind]) { this.cyl(X + ROAD + 0.6, Z + ROAD + 0.6, 0.22, 5, '#565b60', true); this.glow.add('ball', X + ROAD + 0.6, 5.1, Z + ROAD + 0.6, 0.6, 0.4, 0.6, '#fff0a0'); this.pool.push([X + ROAD + .6, .055, Z + ROAD + .6, 7.5]); }
    if (!hilly && (top || left)) this.streets();
    if (['junk', 'market', 'party', 'farm', 'playground', 'slum', 'saegewerk'].includes(this.kind)) scatter(this);
    yield;
    // Grasbüschel und Blumen
    if (hilly || ['home', 'camp', 'suburb', 'cabin', 'villen', 'bauland', 'plot', 'dorf', 'kirche', 'market', 'party', 'junk'].includes(this.kind)) {
      const thick = this.kind === 'berg' ? 70 : hilly ? 170 : this.kind === 'plot' ? 130 : ['home', 'suburb', 'cabin', 'villen', 'bauland', 'dorf', 'kirche'].includes(this.kind) ? 140 : 60;
      for (let i = 0; i < thick; i++) {
        if (i % 25 === 24) yield;
        const x = X + r.range(left ? ROAD + 0.6 : 1, CHUNK - 0.5), z = Z + r.range(top ? ROAD + 0.6 : 1, CHUNK - 0.5);
        if (hooks.covers(x, z) || this.lawn && this.lawn(x - X, z - Z)) continue;
        if (this.rooms.some(m => x > m.box[0] - 0.8 && x < m.box[2] + 0.8 && z > m.box[1] - 0.8 && z < m.box[3] + 0.8)) continue;
        if (i % 14 === 0) this.grow(r() < 0.5 ? 'Flower_3_Group' : 'Flower_4_Group', x, z, r.range(0.3, 0.5));
        else if (i % 5 === 0) this.grow('Grass_Wispy_Tall', x, z, r.range(0.45, 0.8));
        else this.grow('Grass_Common_Short', x, z, r.range(0.4, 0.85));
      }
    }

    this.tidy();
    yield;
    this.group.add(flat.mesh(MAT, false, true));
    yield;
    // Kontaktschatten unter Häusern, Bäumen und Sperrigem, dann der Boden selbst
    this.blend(paint, cx, cz, ground);
    { const own = new Set(this.cars.map(c => c.box)); for (const q of this.boxes) if (!own.has(q)) paint.shade(q[0], q[1], q[2], q[3], 1.3, .42); for (const [x, z, r] of this.circles) paint.shade(x - r, z - r, x + r, z + r, .7 + r * .5, .4, true); }
    yield;
    if (hilly) { const m = new THREE.Mesh(land_, groundMaterial(paint)); m.receiveShadow = true; m.userData.ground = true; this.group.add(m); }
    else this.group.add(flatMesh(paint, X, Z, CHUNK, CHUNK));
    yield;
    Object.assign(this, yield* Chunk.finishing(this, this.group)); this.nav = this.rooms.map(m => m.door);
    for (const t of this.things) if (t.type === 'bottle') {
      const bb = new Builder();
      bb.add('cyl', 0, 0.22, 0, 0.22, 0.42, 0.22, '#2f8f4a').add('cyl', 0, 0.54, 0, 0.09, 0.24, 0.09, '#2f8f4a').add('cyl', 0, 0.67, 0, 0.12, 0.05, 0.12, '#e8d44d');
      t.mesh = bb.mesh(MAT, false, false); t.mesh.position.set(t.x, hilly ? height(t.x, t.z) : 0, t.z); this.group.add(t.mesh);
    }
    for (const car of this.cars) { car.mesh = makeCar(car.color); car.mesh.position.set(car.x, 0, car.z); car.mesh.rotation.y = car.yaw; this.group.add(car.mesh); }
    this.b = this.d = this.glow = this.flat = this.nat = this.signs = this.brk = this.soft = null;
  }
  // Große Flächen werden auf den Boden gemalt; Markierungen bleiben eigene, scharfe Teile
  rect(x, z, w, d, y, color, round) {
    if (color === '#8f8b82' && Math.min(w, d) < .1) return; // Plattenfugen liefert die Kachel selbst
    if (['#e8d96a', '#e4e2d8', '#dedcd2', '#d8d4c8'].includes(color) || Math.min(w, d) < .45) return void this.flat.sheet(this.X + x + w / 2, y, this.Z + z + d / 2, w, d, color, round);
    const type = typeOf(color), city = this.urbanGround;
    this.paint.rect(this.X + x, this.Z + z, w, d, color, { round, type, rough: type === PAVE ? (city ? .04 : .2) : type === TAR ? (city ? .08 : .4) : type === GRASS ? .7 : city ? .25 : .7, soft: type === PAVE || type === TAR && city ? .08 : .3 });
  }
  // Kiste mit Kollision (achsenparallel)
  solid(x, z, w, h, d, color, y = 0) {
    this.b.add('box', x, y + h / 2, z, w, h, d, color, 0, 0, 0, h > 2 && Math.min(w, d) > 1.6 ? (Math.max(w, d) > 23 ? RIBS : SIDING) : -1);
    if (y < 1) this.boxes.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  }
  cyl(x, z, dia, h, color, solid) {
    this.b.add('cyl', x, h / 2, z, dia, h, dia, color);
    if (solid) this.circles.push([x, z, dia / 2]);
  }
  thing(type, x, z, r, extra) {
    const t = { type, x, z, r, id: `${type}:${Math.round(x)}:${Math.round(z)}`, ...extra };
    this.things.push(t); return t;
  }
  litter(x, z) {
    const r = this.r, b = this.b, k = r();
    if (k < 0.28) b.add('cyl', x, 0.07, z, 0.14, 0.3, 0.14, r.pick(['#d8342c', '#c7ccd1', '#2b62c4']), Math.PI / 2, r() * 6);
    else if (k < 0.55) b.add('box', x, 0.03, z, r.range(0.2, 0.5), 0.05, r.range(0.2, 0.4), r.pick(['#e8e6da', '#c49a62', '#d9534f']), 0, r() * 6);
    else if (k < 0.66) this.sack(x, z, r.range(.8, 1.15), r.pick(['#1f2226', '#2c3440', '#3b5d8a']));
    else if (k < 0.8) b.add('rock', x, 0.08, z, 0.3, 0.2, 0.3, '#8b857a');
    else for (let i = 0; i < 3; i++) b.add('cone', x + i * 0.14, 0.25, z + r.range(-0.1, 0.1), 0.12, r.range(0.3, 0.6), 0.12, '#5c8f35');
  }
  // Aufräumen, wenn alles steht: was in einer Wand, einem Auto oder einem anderen Hindernis steckt, fällt weg
  tidy() {
    // geparkte Autos ein Stück aus Wänden herausrücken
    const own = new Set(this.cars.map(c => c.box));
    for (const car of this.cars) for (const q of this.boxes) {
      if (own.has(q)) continue;
      const b = car.box, ox = Math.min(b[2], q[2]) - Math.max(b[0], q[0]), oz = Math.min(b[3], q[3]) - Math.max(b[1], q[1]);
      if (ox <= .02 || oz <= .02 || Math.min(ox, oz) > 1.6) continue;
      const along = ox < oz, d = (along ? ox : oz) + .08, way = (along ? car.x - (q[0] + q[2]) / 2 : car.z - (q[1] + q[3]) / 2) < 0 ? -d : d;
      if (along) { car.x += way; b[0] += way; b[2] += way; } else { car.z += way; b[1] += way; b[3] += way; }
      const t = this.things.find(t => t.car === car); if (t) { t.x = car.x; t.z = car.z; }
    }
    const set = this.brk; if (!set) return;
    const inside = (e, r) => this.boxes.some(q => { const dx = Math.max(q[0] - e.x, 0, e.x - q[2]), dz = Math.max(q[1] - e.z, 0, e.z - q[3]); return Math.hypot(dx, dz) < r - .15; }) || this.circles.some(([x, z, c]) => Math.hypot(x - e.x, z - e.z) < r + c - .2);
    set.list = set.list.filter(e => {
      if (e.texts.length || !inside(e, Math.min(e.r || .4, .5))) return true;
      const p = set.b.pos; for (let v = e.from; v < e.to; v++) { p[v * 3] = e.x; p[v * 3 + 1] = -60; p[v * 3 + 2] = e.z; }
      return false;
    });
    this.breaks = set.list;
  }
  // Umwerfbares: fn baut mit b und d in dieselbe Sammlung, Hindernisse gehören zum Stück
  breakable(x, z, o, fn) {
    if (!this.brk) return fn(this);
    addBreak(this.brk, { x, z, ...o }, (b, col) => fn({ r: this.r, b, d: b, glow: this.glow, boxes: col.boxes, circles: col.circles, signs: this.signs,
      cyl: (px, pz, dia, h, c, solid) => { b.add('cyl', px, h / 2, pz, dia, h, dia, c); if (solid) col.circles.push([px, pz, dia / 2]); },
      sign: (...a) => this.sign(...a) }), this.signs);
  }
  deco(name, x, z) { if (['crate', 'chair', 'cart', 'bike', 'bags', 'sign', 'parasol'].includes(name)) return this.breakable(x, z, { r: .5, kind: { cart: 'metall', bike: 'metall', bags: 'sack' }[name] || 'holz', fold: name === 'sign' || name === 'parasol' }, o => DECO[name](o, x, z)); DECO[name](this, x, z); }
  // junges Bäumchen am Straßenrand: knickt um, wenn man es umfährt
  sapling(x, z) { this.breakable(x, z, { r: .2, kind: 'laub', fold: true }, ({ b, circles }) => { const r = this.r, h = r.range(1.6, 2.1), leaf = r.pick(['#4f8a30', '#63a03a', '#7aa844']); b.add('cyl', x, h / 2, z, .11, h, .11, '#7a5a3a').add('ball', x, h + .25, z, .95, .85, .95, leaf, 0, 0, 0, LEAF).add('ball', x + .22, h - .05, z + .12, .6, .55, .6, leaf, 0, 0, 0, LEAF); for (const s of [-.3, .3]) b.add('cyl', x + s, .35, z, .05, .7, .05, '#8a7254'); circles.push([x, z, .09]); }); }
  // Müllsack: unten breit, oben zugeknotet
  sack(x, z, k = 1, c = '#1f2226') { this.breakable(x, z, { r: .35 * k, kind: 'sack' }, ({ b }) => { const a = this.r() * 6; b.add('ball', x, .2 * k, z, .78 * k, .46 * k, .66 * k, c, 0, a).add('ball', x + .06 * k, .36 * k, z - .04, .54 * k, .42 * k, .5 * k, c, 0, a + 1).add('cone', x + .07 * k, .6 * k, z - .04, .2 * k, .2 * k, .2 * k, c, .2, 0, .15).add('cyl', x + .08 * k, .66 * k, z - .04, .1 * k, .04, .1 * k, '#c4392f').add('cone', x + .1 * k, .72 * k, z - .04, .22 * k, .12 * k, .2 * k, c, Math.PI); }); }
  mailbox(x, z, face, color) { this.breakable(x, z, { r: .25, kind: 'metall', fold: true }, o => { mailbox(o, x, z, face, color); o.circles.push([x, z, .16]); }); }
  tire(x, z, y = 0.14) { this.b.add('torus', x, y, z, 1.1, 1.1, 1.1, '#222428', Math.PI / 2); }
  // Macht ein gebautes Haus betretbar. Mitte, Breite, Tiefe, Blickrichtung (0:+z 1:+x 2:-z 3:-x)
  enterable(x, z, w, d, face, o) {
    const n = this.rooms.length, id = `${this.cx}:${this.cz}:${n}`, turn = face % 2, a = (turn ? d : w) / 2, c = (turn ? w : d) / 2, door = o.door || 0, own = hooks.prop(id), cs = [1, 0, -1, 0][face], sn = [0, 1, 0, -1][face];
    const at = (px, pz) => [px * cs + pz * sn + x, pz * cs - px * sn + z];
    const room = { id, name: o.name || 'Haus', type: own?.use ? hooks.type(own, o.type) : o.type, base0: o.type, w: w - .3, d: d - .3, cx: x, cz: z, face, y: o.y || .05, base: this.base, door, floors: o.floors || 1, ceil: o.ceil, free: !!o.free, blind: !!o.blind, public: !!o.public, own: !!own, box: [x - a, z - c, x + a, z + c], shop: own?.use ? (hooks.demand(own) ? hooks.type(own) : null) : o.shop, shop0: o.shop, step: o.step || .95, sell: o.sell !== false, biz: o.biz, special: o.special, kind: this.kind, area: this.area, hide: { visible: true } };
    const [wx, wz] = at(door, d / 2 + (o.step ? o.step - .15 : .75)); this.rooms.push(room); this.thing('door', wx, wz, 1.55, { room, id: 'door:' + id });
    if (!o.bare && ['wohnung', 'werkstatt', 'hq', 'puff', 'buero', 'scheune', 'lager'].includes(o.type)) this.panes(room, at, w, d);
    if (!o.free2) this.gates.push({ rect: [x - a - (o.pad ?? 1.3), z - c - (o.pad ?? 1.3), x + a + (o.pad ?? 1.3), z + c + (o.pad ?? 1.3)], room });
    return room;
  }
  // Fenster hinten und an den Seiten, genau dort, wo sie auch drinnen sind
  panes(room, at, w, d) {
    const L = -room.w / 2, R = room.w / 2, g = room.face % 2, one = (px, pz, len, y, side) => { const [x, z] = at(px, pz), t = side ? !g : g, put = (l, h, dy, th, c, k, da = 0) => { const [ax, az] = side ? at(px, pz + da) : at(px + da, pz); this.d.add('box', ax, y + 1.55 + dy, az, t ? th : l, h, t ? l : th, c, 0, 0, 0, k); }; put(len, 1.2, 0, .06, '#3c5a70', GLASS); for (const s of [-1, 1]) { put(.1, 1.36, 0, .14, '#efeae0', 0, s * len / 2); put(len + .1, .09, s * .64, .14, '#efeae0', 0); } put(.05, 1.2, 0, .1, '#efeae0', 0); put(len + .3, .07, -.7, .26, '#d8d2c4', 0); };
    for (let f = 0; f < Math.min(room.floors, 6); f++) { const y = room.y + f * 3.1; if (!room.blind && room.type !== 'lager') for (let x = L + 1.3; x < R - .8; x += 2.6) one(x, -d / 2 - .03, 1.25, y); if (room.free) for (const s of [-1, 1]) one(s * (w / 2 + .03), 0, 1.1, y, true); }
  }
  // Fertiges Haus aus dem Paket: Mitte der Hauswände, Blickrichtung
  house(name, x, z, face, o = {}) {
    const p = plan(name), mid = (p.x0 + p.x1) / 2, w = p.x1 - p.x0, cs = [1, 0, -1, 0][face], sn = [0, 1, 0, -1][face], own = hooks.prop(`${this.cx}:${this.cz}:${this.rooms.length}`);
    const room = this.enterable(x, z, w, 6.8, face, { ...o, door: (name.includes('2doors') ? 2.7 : 0) - mid, free2: true, step: 1.25, blind: false });
    const h = { name, x: x - mid * cs, y: .03, z: z + mid * sn, ry: face * Math.PI / 2, s: 1, tint: own?.tint || this.weather(o.tint || '#e6dcc8'), room }; this.inst.push(h); room.hide = curtain(h);
    const t = face % 2, a = (t ? 6.8 : w) / 2, c = (t ? w : 6.8) / 2; this.boxes.push([x - a, z - c, x + a, z + c]); this.map.push([x - a, z - c, a * 2, c * 2, own ? '#e8b04a' : h.tint]);
    const s = own?.use && hooks.sign(own); if (s) this.label(h, ...s); return h;
  }
  // Farbe je nach Zustand des Viertels: verkommen wird grau, aufgeblüht kräftiger
  weather(c) { const q = new THREE.Color(c), l = (q.r + q.g + q.b) / 3, k = this.bloom < 50 ? (50 - this.bloom) / 70 : 0; q.lerp(new THREE.Color(l * .7, l * .68, l * .62), k); if (this.bloom > 60) q.multiplyScalar(1 + (this.bloom - 60) / 260); return '#' + q.getHexString(); }
  label(h, text, sub = '', color = '#f2e3b8', w = 3.6, y = 3.45, style = 'tafel') {
    const f = h.room.face, sn = [0, 1, 0, -1][f], cs = [1, 0, -1, 0][f], dx = h.room.door; this.signs.add(h.room.cx + dx * cs + sn * 3.62, y, h.room.cz - dx * sn + cs * 3.62, w, f * Math.PI / 2, cell(text, sub, color, style)); if (style === 'neon') this.pool.push([h.room.cx + dx * cs + sn * 5.4, .06, h.room.cz - dx * sn + cs * 5.4, 4.2, color]); h.room.title = text;
  }
  shell(x, z, w, d, face, o, fn, text, color) { fn(); o = { bare: true, ...o }; const t = face % 2; this.boxes.push([x - (t ? d : w) / 2, z - (t ? w : d) / 2, x + (t ? d : w) / 2, z + (t ? w : d) / 2]); this.map.push([x - (t ? d : w) / 2, z - (t ? w : d) / 2, t ? d : w, t ? w : d, '#c9b48a']); const room = this.enterable(x, z, w, d, face, o); if (text) { const sn = [0, 1, 0, -1][face], cs = [1, 0, -1, 0][face]; this.signs.add(x + sn * (d / 2 + .3), 4.05, z + cs * (d / 2 + .3), Math.min(6.4, w * .7), face * Math.PI / 2, cell(text, '', color || '#f4f1e6', color ? 'neon' : 'tafel')); this.pool.push([x + sn * (d / 2 + 3.4), .06, z + cs * (d / 2 + 3.4), 6, color || '#ffe0a8']); room.title = text; } return room; }
  sign(x, y, z, text, sub, w = 4.2, style = 'holz', color, ry = 0) { this.signs.add(x, y, z, w, ry, cell(text, sub, color, style), true); }
  hider(h) { return hideWagon(h); }
  // Wohnwagen aus dem Paket: Länge entlang x, Tür nach face (1: +z, -1: -z)
  wagon(name, x, z, ry, size, tint) { const h = { name, x, y: 0, z, ry, size, tint }; this.wag.push(h); return h; }
  mobile(x, z, face, o = {}) {
    const len = o.len || 13.2, h = this.wagon('mobile-home-trailer', x, z, face > 0 ? 0 : Math.PI, [len, 4.05, 6.6], this.weather(o.tint || '#ffffff')), cz = z - face * .6; this.boxes.push([x - len / 2 + .3, cz - 2.45, x + len / 2 - .3, cz + 2.45], [x - 1.3, Math.min(cz, z + face * 2.6), x + 1.5, Math.max(cz, z + face * 2.6)]);
    { const k = len / 19.2, f = cz + face * 2.52; for (const q of [-5.2, 5.2]) if (this.r() < .75) for (let i = 0; i < 2; i++) this.pool.push([x + q * k * face, 2.12, f, 0, this.r() < .15 ? '#8ab8ff' : '#ffc46a', [.72, .62]]); this.pool.push([x, .06, z + face * 4.2, 4.2, '#ffcf8a']); this.glow.add('ball', x + face * 1.1, 2.75, f + face * .05, .16, .16, .16, '#ffe7a8'); }
    this.map.push([x - len / 2, cz - 2.4, len, 4.8, '#d8d0b8']); const room = this.enterable(x, cz, len - .7, 4.75, face > 0 ? 0 : 2, { type: 'trailer', name: 'Trailer', y: .74, ceil: 2.5, free: true, free2: true, step: 3.2, ...o }); room.hide = hideWagon(h); if (o.name !== 'Dein Trailer') this.mailbox(x + 2.6, z + face * 4.4, face, this.r.pick(['#c9cdd2', '#2f5f9a', '#5a6a4a', '#b8463a'])); return room;
  }
  trailer(x, z, color, face, len = 10) { this.mobile(x, z, face, { len: Math.max(11, len + 1.5), tint: '#ffffff' }); }
  car(x, z, color) {
    const id = `car:${Math.round(x)},${Math.round(z)}`;
    if (stolen.has(id)) return;
    const box = [x - 2.6, z - 1.1, x + 2.6, z + 1.1], car = { id, x, z, color, yaw: Math.PI / 2, box };
    this.boxes.push(box); this.cars.push(car);
    this.map.push([x - 2.1, z - 1, 4.2, 2, color]);
    this.thing('car', x, z, 3, { car, chunk: this });
  }
  sofa(x, z, face = 1) {
    const b = this.b, c = this.r.pick(['#8c5a45', '#5f6f4a', '#7a4f7a', '#a86a32']);
    b.add('box', x, 0.35, z, 2.6, 0.45, 1.1, c);
    b.add('box', x, 0.85, z - face * 0.45, 2.6, 0.75, 0.3, c);
    for (const s of [-1, 1]) b.add('box', x + s * 1.3, 0.6, z, 0.3, 0.65, 1.15, c);
    b.add('box', x + 0.5, 0.6, z, 0.6, 0.04, 0.5, '#d6c28a');
    this.thing('sofa', x, z, 1.9, { face });
  }
  grill(x, z) {
    const b = this.b;
    b.add('ball', x, 0.95, z, 1.2, 0.6, 0.9, '#26282c');
    b.add('box', x, 1.14, z, 1.0, 0.04, 0.7, '#777b80');
    for (let i = 0; i < 4; i++) b.add('cyl', x - 0.3 + i * 0.2, 1.2, z, 0.1, 0.45, 0.1, '#a9492e', Math.PI / 2);
    for (const s of [-0.35, 0.35]) b.add('cyl', x + s, 0.4, z, 0.08, 0.85, 0.08, '#555555', 0, 0, s * 0.5);
    this.circles.push([x, z, 0.65]);
    this.thing('grill', x, z, 2);
  }
  bin(x, z) {
    this.cyl(x, z, 0.95, 1.15, '#5f7f78', true);
    this.b.add('cyl', x + 0.15, 1.22, z, 1.05, 0.08, 1.05, '#4a625d', 0, 0, 0.18);
    this.b.add('ball', x - 0.2, 1.2, z, 0.5, 0.35, 0.5, '#1f2226');
    this.thing('trash', x, z, 1.7);
  }
  // in der Natur bleiben Straße und Waldweg frei
  // Nichts auf Straßen: weder auf den geraden an der Kachelkante noch auf Landstraßen und Wegen
  blocked(x, z) {
    const { cx, cz } = this;
    if (hooks.covers(x, z)) return true;
    if (cx !== undefined && ((z - this.Z < ROAD + 1.2 && hasRoad(cx, cz, 'top')) || (x - this.X < ROAD + 1.2 && hasRoad(cx, cz, 'left')))) return true;
    return this.hilly && (near(x, z).d < 6.5 || near(x, z, false).d < 2.8 || river(x, z)?.d < 9.5 || lake(x, z)?.d < 2.5);
  }
  grow(model, x, z, s, sink = 0.05) {
    const a = this.r() * 6.28;
    if (!this.blocked(x, z)) this.nat.push([model, x, (this.hilly ? height(x, z) : 0) - sink, z, s, a]);
  }
  tree(x, z, s = 1, pine = this.kind === 'forest') {
    const k = this.r();
    if (this.blocked(x, z)) return;
    this.circles.push([x, z, 0.32 * s]);
    this.grow(pine || k < 0.25 ? ['Pine_1', 'Pine_2', 'Pine_5'][this.r() * 3 | 0] : this.r() < 0.5 ? 'CommonTree_3' : 'CommonTree_5', x, z, s * 0.85, 0.2);
    this.map.push([x - 1, z - 1, 2, 2, '#3f8a3f']);
    this.thing('tree', x, z, 1.9);
  }
  line(x, z) {
    for (const s of [-2.6, 2.6]) this.cyl(x + s, z, 0.14, 2.3, '#8a8a8a', true);
    this.b.add('box', x, 2.25, z, 5.2, 0.03, 0.03, '#333333');
    for (let i = -2; i <= 2; i++) this.b.add('box', x + i * 0.95, 1.85, z, 0.6, this.r.range(0.5, 0.85), 0.04, this.r.pick(['#ffffff', '#e86a8f', '#6aa9e8', '#f2d14b', '#ffffff']));
  }
  gnome(x, z) {
    this.b.add('cone', x, 0.35, z, 0.45, 0.7, 0.45, '#2f6fc4').add('ball', x, 0.75, z, 0.32, 0.32, 0.32, '#f2c29b').add('cone', x, 1.06, z, 0.32, 0.42, 0.32, '#d8342c');
  }
  flamingo(x, z) {
    this.b.add('cyl', x, 0.45, z, 0.05, 0.9, 0.05, '#e87aa0').add('ball', x, 1.0, z, 0.65, 0.4, 0.35, '#ff85b0').add('cyl', x + 0.3, 1.3, z, 0.08, 0.55, 0.08, '#ff85b0', 0, 0, -0.3).add('ball', x + 0.4, 1.6, z, 0.24, 0.2, 0.18, '#ff85b0');
  }
  bottle(x, z) { this.thing('bottle', x, z, 1.3); }
  // Gullys, Risse, Flickstellen, Strommasten
  streets() {
    const X = this.X, Z = this.Z, r = this.r;
    // Teerflicken und Ölflecken auf den Ortsstraßen
    for (let i = 0; i < 7; i++) { const along = r.range(2, CHUNK - 6), across = r.range(1, ROAD - 3), h = i % 2, w = r.range(.8, 3.6), d = r.range(.6, 1.8); this.paint.rect(X + (h ? across : along), Z + (h ? along : across), h ? d : w, h ? w : d, i < 4 ? '#54524f' : '#3f3c3a', { type: TAR, round: i >= 4, rough: .2, soft: .12, alpha: .75 }); }
    for (const [x, z] of [[24, 6.5], [6.5, 40]]) this.flat.add('cyl', X + x, -0.043, Z + z, 1.1, 0.1, 1.1, '#43403e').add('cyl', X + x, -0.04, Z + z, 0.7, 0.1, 0.7, '#57534f');
    for (let i = 0; i < 5; i++) this.flat.add('box', X + 1.4 + i * 1.5, -0.038, Z + ROAD + 0.4, 0.8, 0.1, 0.6, '#d8d4c8');
    const z = Z + ROAD + 0.8, cx = this.cx, cz = this.cz;
    // ein Mast steht nur in Orten mit Straße und nie mitten auf der Landstraße
    const mast = (i, px) => siteAt(i, cz) && (hasRoad(i, cz, 'top') || hasRoad(i, cz, 'left')) && near(px, z).d > 5.5;
    for (const [px, next, nx] of [[X + 28, cx, X + 60], [X + 60, cx + 1, X + CHUNK + 28]]) {
      if (!mast(cx, px)) continue;
      this.cyl(px, z, 0.3, 6.6, '#6e4d33', true);
      this.d.add('box', px, 6.35, z, 0.14, 0.14, 1.7, '#4a3424');
      for (const s of [-0.7, 0, 0.7]) this.d.add('cyl', px, 6.52, z + s, 0.12, 0.2, 0.12, '#7fb6a0');
      if (!mast(next, nx) || (siteAt(next, cz).E !== this.base)) continue;
      for (let k = 0; k < 10; k++) {
        const y = t => 6.6 - 4 * t * (1 - t) * 0.6, a = k / 10, b = (k + 1) / 10, dx = 3.2, dy = y(b) - y(a);
        for (const s of [-0.7, 0.7]) this.b.add('box', px + (a + b) * 16, (y(a) + y(b)) / 2, z + s, Math.hypot(dx, dy) + 0.02, 0.035, 0.035, '#2a2a2e', 0, 0, Math.atan2(dy, dx));
      }
    }
  }
  rock(x, z) {
    if (this.blocked(x, z) || near(x, z).d < 6) return;
    this.grow('Rock_Medium_' + (1 + (this.r() * 3 | 0)), x, z, 0.62, 0.15);
    this.circles.push([x, z, 0.9]);
    this.thing('rock', x, z, 2.2);
  }
  // offene Hügelwiese mit Baumgruppen, Felsen und Büschen
  wild() {
    const r = this.r, X = this.X, Z = this.Z, spot = () => [X + r.range(3, 62), Z + r.range(3, 62)];
    for (let g = 0; g < 4; g++) {
      const [x, z] = [X + r.range(15, 57), Z + r.range(15, 57)], pine = r() < 0.55;
      for (let i = 0; i < 5; i++) this.tree(x + r.range(-7, 7), z + r.range(-7, 7), r.range(0.8, 1.35), pine);
    }
    for (let i = 0; i < 6; i++) { const [x, z] = spot(), s = r.range(0.6, 1.6); if (this.blocked(x, z) || near(x, z).d < 4.6 + s * 1.3) continue; this.grow('Rock_Medium_' + (1 + (r() * 3 | 0)), x, z, s, s * 0.45); this.circles.push([x, z, s * 1.3]); }
    for (let i = 0; i < 16; i++) { const [x, z] = spot(); this.grow(r() < 0.3 ? 'Bush_Common_Flowers' : 'Bush_Common', x, z, r.range(0.7, 1.25), 0.2); }
    for (let i = 0; i < 2; i++) this.bottle(...spot());
  }
  police() {
    const x = this.X + 36, z = this.Z + 28, b = this.b;
    this.solid(x, z, 16, 4.2, 8, '#e4e8ee');
    b.add('box', x, 4.4, z, 17, 0.4, 9, '#2c4a8f').add('box', x, 3.3, z + 4.03, 16.05, 0.7, 0.05, '#2c4a8f')
      .add('box', x, 1.3, z + 4.05, 2.2, 2.6, 0.08, '#30343a');
    for (const dx of [-5.5, -3, 3, 5.5]) b.add('box', x + dx, 1.9, z + 4.05, 1.6, 1.2, 0.08, '#4a7fa8');
    // Blaulicht und Schild mit Stern
    b.add('box', x - 0.8, 4.85, z + 3, 1.4, 0.5, 0.8, '#1f6bff').add('box', x + 0.8, 4.85, z + 3, 1.4, 0.5, 0.8, '#ff2a2a')
      .add('cyl', x, 5.6, z, 2.2, 0.2, 2.2, '#2c4a8f', Math.PI / 2).add('cone', x, 5.75, z + 0.15, 1.2, 1.2, 0.2, '#ffd21f').add('cone', x, 5.45, z + 0.15, 1.2, 1.2, 0.2, '#ffd21f', Math.PI);
    for (const dx of [-9, 7]) { this.car(x + dx, z + 12, '#f4f4f4'); b.add('box', x + dx, 1.3, z + 13.02, 4.2, 0.3, 0.04, '#2c4a8f').add('box', x + dx - 0.3, 2.0, z + 12, 0.9, 0.22, 0.5, '#1f6bff'); }
    this.enterable(x, z, 16, 8, 0, { type: 'police', name: 'Polizeiwache', public: true, sell: false, special: 'police' });
    this.map.push([x - 8, z - 4, 16, 8, '#2c4a8f']);
  }
  gunshop() {
    const x = this.X + 36, z = this.Z + 26, b = this.b;
    this.rect(16, 30, 40, 18, 0.02, '#8d8880');
    this.solid(x, z, 14, 4, 8, '#6d5a43');
    b.add('box', x, 4.25, z, 15, 0.5, 9, '#3a3f35').add('box', x, 1.3, z + 4.05, 2, 2.6, 0.08, '#222428');
    for (const dx of [-4.6, 4.6]) { b.add('box', x + dx, 2, z + 4.05, 3.4, 1.6, 0.08, '#35505c'); for (let i = -1.4; i <= 1.4; i += 0.45) b.add('box', x + dx + i, 2, z + 4.12, 0.07, 1.7, 0.05, '#17181b'); }
    b.add('box', x + 9, 0.6, z + 6, 1.2, 1.2, 1.2, '#4a5a3a').add('box', x + 9.2, 1.6, z + 6, 0.9, 0.8, 0.9, '#5a6a44');
    this.sign(x, 5.5, z + 4.3, 'BIG BUCK GUNS', 'Ammo · Knives · No questions', 7);
    this.enterable(x, z, 14, 8, 0, { type: 'waffen', name: 'Big Buck Guns', public: true, shop: 'waffen' });
    this.map.push([x - 7, z - 4, 14, 8, '#6d5a43']);
  }
  baumarkt() {
    const x = this.X + 36, z = this.Z + 24, b = this.b, r = this.r;
    this.solid(x, z, 22, 5, 10, '#f08a2a');
    b.add('box', x, 5.2, z, 23, 0.4, 11, '#5a5f66').add('box', x, 1.6, z + 5.04, 5, 3.2, 0.08, '#30343a')
      .add('box', x, 4.3, z + 5.06, 10, 1.0, 0.1, '#ffffff').add('box', x - 1, 6.3, z, 0.4, 2.2, 0.4, '#86623c').add('box', x - 1, 7.4, z, 2.2, 0.8, 0.9, '#8d9499');
    for (let s = 0; s < 3; s++) for (let y = 0; y < 4; y++) for (let k = 0; k < 4; k++) b.add('box', x - 9 + s * 3.2, 0.2 + y * 0.32, z + 9 + k * 0.42, 2.8, 0.28, 0.38, (k + y) % 2 ? '#c79a5e' : '#b98a50');
    this.boxes.push([x - 10.6, z + 8.6, x - 1.2, z + 10.8]);
    for (let i = 0; i < 40; i++) b.add('box', x + 5 + (i % 5) * 0.75, 0.2 + Math.floor(i / 10) * 0.36, z + 9 + (Math.floor(i / 5) % 2) * 0.6, 0.66, 0.32, 0.5, r.pick(['#a8543a', '#9a958a']));
    this.boxes.push([x + 4.6, z + 8.6, x + 8.4, z + 10]);
    this.enterable(x, z, 22, 10, 0, { type: 'baumarkt', name: 'Hammer-Horst', public: true, shop: 'baumarkt', ceil: 3.4 });
    this.map.push([x - 11, z - 5, 22, 10, '#f08a2a']);
  }
  lot(x, z) {
    const r = this.r, face = r() < 0.5 ? 1 : -1;
    this.trailer(x + r.range(-2, 2), z - face * 6, r.pick(PAINT), face, r.range(8, 12));
    if (r() < 0.6) this.sofa(x + r.range(-7, -3), z + face * 1, face);
    if (r() < 0.45) this.grill(x + r.range(2, 7), z + face * r.range(0, 3));
    if (r() < 0.55) this.car(x + r.range(-6, 6), z + face * 7, r.pick(JUNK));
    if (r() < 0.8) this.bin(x + 9.5, z - face * r.range(2, 8));
    if (r() < 0.45) this.line(x + r.range(-4, 4), z + face * 11);
    if (r() < 0.35) this.tree(x - 11, z + r.range(-10, 10), r.range(0.9, 1.3));
    if (r() < 0.4) this.flamingo(x + r.range(-9, 9), z + face * r.range(3, 5));
    if (r() < 0.4) this.gnome(x + r.range(-9, 9), z - face * 2.5);
    if (r() < 0.25) this.toilet(x - 10, z - face * 9);
    for (let i = 0; i < 4; i++) if (r() < 0.55) this.bottle(x + r.range(-11, 11), z + face * r.range(-1, 10));
    if (r() < 0.5) for (let i = 0; i < 3; i++) this.tire(x + 10, z + face * 5, 0.14 + i * 0.28);
    for (const [dx, dz] of [[-10, 1], [9, 3], [-6, 8], [8, 9], [2, 10], [-10.5, -6], [10, -8], [-1, 6]]) if (r() < 0.72) { const px = x + dx + r.range(-1, 1), pz = z + face * dz; if (!this.blocked(px, pz - 1.5)) this.deco(r.pick(YARD), px, pz); }
    // Lichterkette zwischen zwei Pfosten
    if (r() < 0.4) {
      for (const s of [-5, 5]) this.cyl(x + s, z + face * 4.5, 0.12, 2.9, '#555555', true);
      for (let i = 0; i < 15; i++) { const k = i / 14; this.glow.add('ball', x - 5 + k * 10, 2.85 - Math.sin(k * Math.PI) * 0.45, z + face * 4.5, 0.16, 0.2, 0.16, ['#ff4d4d', '#ffd23a', '#4dd2ff', '#7dff6a'][i % 4]); }
    }
    // schiefer Zaun mit Querlatten
    // jedes Zaunfeld fällt für sich um
    for (let k = 0; k < 10; k++) { const a = x - 12.3 + k * 2.46, mid = a + 1.23, fz = z - face * 12.62; this.breakable(mid, fz, { fold: true, r: 1.2 }, ({ b, boxes }) => {
      for (let i = a + .15; i < a + 2.46; i += .8) if (r() < 0.86) b.add('box', i, 0.55, z - face * 12.6, 0.3, r.range(0.85, 1.15), 0.09, r.pick(['#b79a6c', '#a88a5c', '#c7ab7c']), 0, 0, r.range(-0.1, 0.1));
      for (const y of [0.35, 0.8]) b.add('box', mid, y, z - face * 12.66, 2.46, 0.09, 0.06, '#86623c'); boxes.push([a, fz - .08, a + 2.46, fz + .08]); }); }
    // Trampelpfad zur Tür, Gemüsebeet, Autoreifen als Blumenkübel
    for (let i = 0; i < 6; i++) this.rect(x - this.X - 1.8 + r.range(-0.3, 0.3), z - this.Z - face * 3 + face * i * 1.3, r.range(1, 1.5), 1.2, 0.03, '#a8905f');
    if (r() < 0.5) { this.d.add('box', x + 8, 0.1, z - face * 10, 3, 0.2, 1.8, '#6e4d33'); for (let i = 0; i < 10; i++) this.d.add('rock', x + 6.9 + (i % 5) * 0.55, 0.3, z - face * 10 - 0.4 + (i > 4) * 0.8, 0.35, 0.3, 0.35, r.pick(['#4f9a3c', '#6fae42', '#c4392f'])); }
    for (let i = 0; i < 2; i++) if (r() < 0.6) { const px = x + r.range(-11, 11), pz = z + face * r.range(5, 11); this.tire(px, pz); this.d.add('rock', px, 0.35, pz, 0.6, 0.5, 0.6, '#4f9a3c').add('rock', px + 0.15, 0.62, pz, 0.22, 0.2, 0.22, r.pick(['#ff85b0', '#ffd23a', '#e8483a'])); }
  }
  toilet(x, z) {
    this.solid(x, z, 1.5, 2.5, 1.5, '#3c78b8');
    this.b.add('box', x, 2.57, z, 1.65, 0.15, 1.65, '#dde3e8').add('box', x, 1.15, z + 0.77, 1.0, 2.0, 0.06, '#2d5f96');
    this.thing('toilet', x, z + 1.2, 1.6);
  }
  junkLot(x, z) {
    const r = this.r;
    for (let i = 0; i < 3; i++) this.car(x + r.range(-9, .8), z - 9 + i * 8, r.pick(JUNK));
    for (let i = 0; i < 45; i++) {
      const px = x + 7 + r.range(-3, 3), pz = z + r.range(-5, 5);
      this.b.add(r.pick(['box', 'rock', 'cyl', 'torus']), px, r.range(0.2, 1.6), pz, r.range(0.4, 1.4), r.range(0.3, 1.1), r.range(0.4, 1.4), r.pick(JUNK), r() * 3, r() * 3, r() * 3);
    }
    this.circles.push([x + 7, z, 3.4]);
    this.thing('scrap', x + 7, z, 4.8);
    this.bin(x - 11, z - 3); this.bin(x - 11, z - 1);
    for (let i = 0; i < 6; i++) this.bottle(x + r.range(-11, 2), z + r.range(-11, 11));
    if (r() < 0.5) this.fire(x - 7, z + 4);
  }
  fire(x, z) {
    this.cyl(x, z, 0.9, 1.0, '#7c4b2c', true);
    for (let i = 0; i < 5; i++) this.b.add('cone', x + this.r.range(-0.2, 0.2), 1.3, z + this.r.range(-0.2, 0.2), 0.3, this.r.range(0.5, 0.9), 0.3, this.r.pick(['#ff9a1f', '#ffd23a', '#ff5a1f']));
    this.thing('fire', x, z, 2);
    this.smoke.push([x, (this.hilly ? height(x, z) : 0) + 1.6, z]);
  }
  partyLot(x, z) {
    const r = this.r;
    this.fire(x, z);
    this.sofa(x, z - 3.5, 1); this.sofa(x, z + 3.5, -1);
    this.grill(x + 5, z);
    for (const s of [-1, 1]) {
      this.solid(x - 7, z + s * 5, 1.4, 2.2, 1, '#222428');
      this.b.add('cyl', x - 6.28, 1.5, z + s * 5, 0.7, 0.06, 0.7, '#777777', 0, 0, Math.PI / 2);
    }
    for (let i = 0; i < 16; i++) this.b.add('ball', x - 8 + i, 3.3 - Math.sin(i / 15 * Math.PI) * 0.4, z - 6, 0.22, 0.28, 0.22, r.pick(['#ff4d4d', '#ffd23a', '#4dd2ff', '#7dff6a']));
    this.cyl(x - 8, z - 6, 0.15, 3.4, '#555555', true); this.cyl(x + 7, z - 6, 0.15, 3.4, '#555555', true);
    for (let i = 0; i < 10; i++) this.bottle(x + r.range(-10, 10), z + r.range(-10, 10));
  }
  kiosk(x, z) {
    const b = this.b;
    this.solid(x, z, 7, 3.2, 4, '#e8c24a');
    b.add('box', x, 3.4, z, 7.6, 0.35, 4.6, '#c4392f').add('box', x, 1.9, z + 2.03, 4.6, 1.4, 0.08, '#30343a').add('box', x, 1.15, z + 2.3, 5, 0.14, 0.6, '#8a6a48');
    for (let i = 0; i < 9; i++) b.add('cyl', x - 2 + i * 0.5, 1.45, z + 2.25, 0.18, 0.45, 0.18, i % 3 ? '#2f8f4a' : '#c98a2e');
    for (let i = 0; i < 8; i++) b.add('box', x - 3.3 + i * 0.94, 2.95, z + 2.6, 0.94, 0.08, 1.3, i % 2 ? '#ffffff' : '#c4392f', 0.35);
    // Bierdosen-Schild
    b.add('cyl', x, 4.5, z, 1.3, 1.9, 1.3, '#d9dde2').add('cyl', x, 4.5, z, 1.33, 0.8, 1.33, '#2f7a4a');
    this.thing('kiosk', x, z + 3.1, 2.4);
    this.bin(x + 5, z + 2);
    this.map.push([x - 3.5, z - 2, 7, 4, '#ffd21f']);
  }
  // Kachelgrenzen ohne Straße: die Nachbarfarbe greift in unregelmäßigen Zungen herüber
  blend(paint, cx, cz, ground) {
    const X = this.X, Z = this.Z, r = seeded(cx * 7 + 3, cz * 5 + 1);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // Straßen decken ihre Grenze selbst ab
      if (dx === -1 && hasRoad(cx, cz, 'left') || dx === 1 && hasRoad(cx + 1, cz, 'left') || dz === -1 && hasRoad(cx, cz, 'top') || dz === 1 && hasRoad(cx, cz + 1, 'top')) continue;
      const other = GROUNDS[chunkKind(cx + dx, cz + dz)] || '#8fae5a';
      if (other === ground) continue;
      for (let t = 0; t < 64; t += 1.3) {
        const deep = r.range(.8, 3.6), wide = r.range(1.6, 4);
        const x = dx ? X + (dx > 0 ? 64 : 0) - deep : X + t - wide / 2, z = dz ? Z + (dz > 0 ? 64 : 0) - deep : Z + t - wide / 2;
        // nie über eine Straße, die quer auf diese Grenze zuläuft
        if (hasRoad(cx, cz, 'left') && x < X + ROAD + 1 || hasRoad(cx, cz, 'top') && z < Z + ROAD + 1) continue;
        paint.rect(x, z, dx ? deep * 2 : wide, dz ? deep * 2 : wide, other, { round: true, rough: .8, soft: .9, alpha: r.range(.45, .8) });
      }
    }
  }
  // eine Feldpflanze vormerken (wird als Instanz gezeichnet)
  crop(kind, x, z, a = 0, h = 1, v = 1) { this.crops.push([kind, x, this.hilly ? height(x, z) : 0, z, a, h, v]); }
  // Getreide, Mais oder Stoppelacker: leicht krumme Reihen mit Fahrspuren und Ackerrand
  *field() {
    const r = this.r, big = seeded(Math.floor(this.cx / 2) + 71, Math.floor(this.cz / 2)), k = big(), kind = k < .36 ? 'mais' : k < .9 ? 'weizen' : 'stoppel', X = this.X, Z = this.Z;
    const gap = kind === 'mais' ? 1.4 : kind === 'weizen' ? .92 : 1.15, step = kind === 'mais' ? .72 : 1.08;
    // entlang einer Ortsstraße bleibt der Acker neben dem Gehweg
    const x0 = hasRoad(this.cx, this.cz, 'left') ? ROAD + 1.6 : 2.5, z0 = hasRoad(this.cx, this.cz, 'top') ? ROAD + 1.6 : 2.5;
    this.paint.rect(X + x0, Z + z0, 61.5 - x0, 61.5 - z0, kind === 'mais' ? '#7a5c3a' : kind === 'weizen' ? '#a8874a' : '#b49a62', { rough: .9, soft: .8 });
    let row = 0;
    for (let dz = z0 + 1.1; dz < 60.5; dz += gap, row++) {
      yield;
      // Traktorspur: zwei Reifenbreiten frei
      if (row % 9 === 4) { for (let dx = x0 + .5; dx < 57; dx += 4) { const bend = (grain((X + dx) / 17, dz / 9) - .5) * 1.4; this.paint.rect(X + dx, Z + dz + bend - .35, 4.2, .34, '#6e5336', { rough: .2, alpha: .85 }); this.paint.rect(X + dx, Z + dz + bend + .4, 4.2, .34, '#6e5336', { rough: .2, alpha: .85 }); } dz += .35; continue; }
      const from = x0 + 1.1 + grain(dz / 4, this.cz) * 1.8, to = 60.4 - grain(dz / 4 + 9, this.cx) * 1.8;
      for (let dx = from; dx < to; dx += step) {
        const x = X + dx + r.range(-.12, .12), z = Z + dz + (grain(x / 17, dz / 9) - .5) * 1.4 + r.range(-.07, .07), thin = grain(x / 7 + 3, z / 7);
        if (thin < .2 || this.blocked(x, z)) continue;
        const h = (.72 + thin * .5) * r.range(.9, 1.12);
        this.crop(kind, x, z, r() < .5 ? r.range(-.2, .2) : Math.PI + r.range(-.2, .2), h, .84 + grain(x / 13, z / 13) * .34);
      }
    }
    // Ackerrand: Unkraut und ein paar Zaunpfähle
    for (let i = 0; i < 40; i++) { const e = i % 4, t = r.range(2, 62), q = r.range(.8, 2.6), x = X + (e === 0 ? q : e === 1 ? 64 - q : t), z = Z + (e === 2 ? q : e === 3 ? 64 - q : t); if (!this.blocked(x, z) && x - X > x0 - 2 && z - Z > z0 - 2) this.grow(r() < .8 ? 'Grass_Wispy_Tall' : 'Bush_Common', x, z, r.range(.35, .8)); }
    for (let t = 3; t < 62; t += 3.4) for (const [x, z] of [[X + t, Z + z0 - 1], [X + x0 - 1, Z + t]]) if (!this.blocked(x, z) && r() < .92) this.d.add('box', x, .5, z, .13, r.range(.9, 1.15), .13, '#7a6248', r.range(-.08, .08), r() * 3, r.range(-.08, .08));
    if (kind === 'stoppel') for (let i = 0; i < 6; i++) { const x = X + r.range(x0 + 3, 56), z = Z + r.range(z0 + 3, 56); if (!this.blocked(x, z)) { this.b.add('bale', x, .75, z, 1.5, 1.35, 1.5, '#d2b263', 0, r() * 3, 1.5708, STRAW); this.circles.push([x, z, .85]); } }
    if (r() < 0.35) { const x = this.X + r.range(10, 54), z = this.Z + r.range(10, 54); if (!this.blocked(x, z)) { this.b.add('box', x, 1.2, z, 0.14, 2.4, 0.14, '#6e543a').add('box', x, 1.7, z, 1.6, 0.12, 0.12, '#6e543a').add('box', x, 1.55, z, 0.7, 0.8, 0.3, '#a8473a').add('ball', x, 2.4, z, 0.45, 0.45, 0.45, '#e0b98a').add('cone', x, 2.75, z, 0.8, 0.35, 0.8, '#8a6a30'); this.circles.push([x, z, 0.3]); } }
  }
  // Wasser und Brücken
  waters() {
    const { cx, cz } = this, runs = riversIn(cx, cz), X = this.X + 32, Z = this.Z + 32;
    for (const run of runs) if (run.length > 1) this.group.add(ribbon(run, 7.6, -this.base - .45));
    const l = lake(X, Z); if (l && l.d < 62) { const w = pond(this.X, this.Z, 64, l.w, -this.base, (x, z) => { const q = lake(x, z); return q ? q.d : 99; }); if (w) this.group.add(w); }
    if (!river(X, Z) || river(X, Z).d > 60) return;
    for (const { a, b } of segmentsIn(cx, cz)) {
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      if (!(river(mx, mz)?.d < 12)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), turn = Math.atan2(dx, dz);
      for (const side of [-4.7, 4.7]) {
        const x = mx - dz / len * side, z = mz + dx / len * side;
        this.b.add('box', x, 0.5, z, 0.22, 1.1, 0.22, '#7a5a3a').add('box', x, 1.0, z, 0.14, 0.14, len + 0.15, '#96754c', 0, turn).add('box', x, 0.6, z, 0.1, 0.1, len + 0.15, '#96754c', 0, turn)
          .add('box', x, -0.2, z, 0.35, 0.45, len + 0.15, '#8d8a82', 0, turn).add('box', x, -2.2, z, 0.6, 3.6, 0.6, '#77746c');
        for (let t = 0; t < 1; t += 0.34) this.circles.push([a.x + dx * t - dz / len * side, a.z + dz * t + dx / len * side, 0.3]);
      }
    }
  }
  // Viertel verkommt: Müllsäcke, Sperrmüll, kaputte Karren, Schmierereien. Blüht es auf: Blumenkübel, Wimpel, Bänke
  shabby() { const r = this.r, X = this.X, Z = this.Z; for (let i = 0; i < 9; i++) { const e = r() < .6, x = X + (e ? r.range(10, 12.2) : r.range(14, 60)), z = Z + (e ? r.range(14, 60) : r.range(10, 12.2)), n = 1 + (r() * 3 | 0); for (let k = 0; k < n; k++) this.sack(x + r.range(-.7, .7), z + r.range(-.7, .7), r.range(.8, 1.2), r.pick(['#22242a', '#2f3a55', '#3a3a3a', '#2a3a2c']));
      if (i % 3 === 0) { const c = r.pick(['#8c5a45', '#c4b48a', '#7a8088', '#5f6f4a']), a = r() * 3, k = r(); if (k < .4) this.d.add('box', x + 1.2, .3, z, 1.9, .3, .9, c, 0, a, .06).add('box', x + 1.2, .62, z - .1, 1.9, .24, .9, c, .3, a, .1); else if (k < .7) { this.tire(x + 1.1, z, .14); this.tire(x + 1.15, z + .05, .4); } else this.d.add('box', x + 1.1, .42, z, .72, .8, .7, '#d8d8d4', 0, a, .04).add('cyl', x + 1.1, .84, z, .4, .04, .4, '#8d9499', 0, a); } } }
  pretty() { const r = this.r, X = this.X, Z = this.Z, flower = ['#ff6a8a', '#ffd23a', '#ffffff', '#b06aff', '#ff8a3a']; for (const k of [18, 30, 42, 54]) for (const [x, z] of [[X + k, Z + 10.2], [X + 10.2, Z + k]]) { this.d.add('box', x, .28, z, 1.1, .5, .6, '#8a5a34'); for (let i = 0; i < 6; i++) this.d.add('ball', x - .4 + i * .16, .62 + (i % 2) * .08, z + (i % 3 - 1) * .13, .2, .2, .2, i % 3 ? r.pick(flower) : '#4f9a3c'); } }
  // Gebirge: karge Tannen, Felsblöcke, Geröll
  *berg() {
    const r = this.r, spot = () => [this.X + r.range(2, 62), this.Z + r.range(2, 62)], high = soil(this.X + 32, this.Z + 32);
    for (let i = 0, n = high > 80 ? 4 : high > 52 ? 11 : 22; i < n; i++) { const [x, z] = spot(); if (Math.abs(soil(x + 1.5, z) - soil(x - 1.5, z)) < 3) this.tree(x, z, r.range(.7, 1.25), true); if (i % 6 === 5) yield; }
    for (let i = 0; i < 9; i++) { const [x, z] = spot(), s = r.range(.5, 2.3); if (this.blocked(x, z) || near(x, z).d < 4.6 + s * 1.3) continue; this.grow('Rock_Medium_' + (1 + (r() * 3 | 0)), x, z, s, s * .4); this.circles.push([x, z, s * 1.2]); }
    for (let i = 0; i < 2; i++) { const [x, z] = spot(); if (!this.blocked(x, z) && near(x, z).d > 7) this.rock(x, z); }
  }
  *forest() {
    const r = this.r, spot = () => [this.X + r.range(2, 62), this.Z + r.range(2, 62)];
    for (let i = 0; i < 22; i++) { this.tree(...spot(), r.range(0.85, 1.55), r() < 0.75); if (i % 6 === 5) yield; }
    // tief im Wald steht alles dichter
    if (siteAt(this.cx, this.cz) === null && !segmentsIn(this.cx, this.cz).length) for (let i = 0; i < 16; i++) { this.tree(...spot(), r.range(0.9, 1.5), r() < 0.7); if (i % 6 === 5) yield; }
    for (let i = 0; i < 5; i++) this.grow('Bush_Common', ...spot(), r.range(0.7, 1.3), 0.2);
    for (let i = 0; i < 3; i++) { const [x, z] = spot(); if (!this.blocked(x, z)) this.rock(x, z); }
    for (let i = 0; i < 7; i++) { const [x, z] = spot(); if (!this.blocked(x, z)) this.b.add('cyl', x, 0.15, z, 0.14, 0.3, 0.14, '#f1ead8').add('ball', x, 0.32, z, 0.42, 0.24, 0.42, '#d8342c'); }
  }
  // Lichtung mit altem Wohnwagen
  cabin() {
    const r = this.r;
    for (let i = 0; i < 34; i++) {
      const x = this.X + r.range(10, 61), z = this.Z + r.range(10, 61);
      if (Math.hypot(x - this.X - 36, z - this.Z - 38) > 11) this.tree(x, z, r.range(0.8, 1.45), r() < 0.8);
    }
    this.trailer(this.X + 36, this.Z + 36, '#77804f', 1, 8);
    this.fire(this.X + 36, this.Z + 42);
  }
  lake() {
    const b = this.b, d = this.d, r = this.r, x = this.X + 36, z = this.Z + 36;
    const p1 = r() * 6.28, p2 = r() * 6.28, shape = a => 1 + Math.sin(a * 3 + p1) * 0.06 + Math.sin(a * 5 + p2) * 0.035;
    this.group.add(blob(x, z, 22.5, 20.5, 0.016, shape, [[0, '#cdb67c'], [0.93, '#cdb67c'], [1, '#a9a063']], GROUND),
      blob(x, z, 19.8, 17.8, 0.026, shape, [[0, '#8d7a55'], [1, '#9b8a62']], GROUND),
      blob(x, z, 19, 17, 0.06, shape, [[0, '#14506e'], [0.35, '#1c6c8c'], [0.62, '#2a8fa8'], [0.82, '#4fb0b4'], [0.9, '#7cc8bc'], [1, '#b4dcc8']]));
    this.water = [x, z, 19, 17];
    const rim = (a, f) => [x + Math.cos(a) * 19 * shape(a) * f, z + Math.sin(a) * 17 * shape(a) * f];
    // Schilf und Seerosen
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28; if (a > 1.2 && a < 1.95) continue;
      const [px, pz] = rim(a, r.range(0.9, 1.04));
      for (let k = 0; k < 7; k++) { const sx = px + r.range(-0.6, 0.6), sz = pz + r.range(-0.6, 0.6), h = r.range(0.7, 1.6); d.add('cone', sx, h / 2, sz, 0.08, h, 0.08, k % 2 ? '#6f8f3a' : '#8aa84a', r.range(-0.15, 0.15)); if (k < 2) d.add('cyl', sx, h, sz, 0.12, 0.3, 0.12, '#6e4a2a'); }
    }
    for (let i = 0; i < 22; i++) { const [px, pz] = rim(r() * 6.28, r.range(0.45, 0.82)); d.add('cyl', px, 0.085, pz, r.range(0.5, 1), 0.02, r.range(0.5, 0.9), '#3f8a3f'); if (r() < 0.35) d.add('cone', px, 0.18, pz, 0.28, 0.18, 0.28, '#ff9ac0'); }
    // Steg
    const [jx, jz] = rim(1.57, 1.08);
    for (let i = 0; i < 16; i++) b.add('box', jx + r.range(-0.05, 0.05), 0.24, jz - i * 0.5, 2.2, 0.1, 0.44, i % 3 ? '#a8804f' : '#96704a');
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.add('cyl', jx + s * 1.05, 0.3, jz - i * 2.4, 0.22, 0.9, 0.22, '#6e4d33');
    d.add('cyl', jx + 0.8, 0.45, jz - 6.6, 0.4, 0.32, 0.4, '#8d9499').add('cyl', jx - 0.7, 0.9, jz - 7.2, 0.04, 1.8, 0.04, '#444444', -0.8);
    // Kahn, versunkener Reifen, Quietscheenten, Einkaufswagen im Schlamm
    const bx = x - 7, bz = z + 2;
    b.add('box', bx, 0.16, bz, 3.4, 0.16, 1.4, '#8a5a3a');
    for (const s of [-0.75, 0.75]) b.add('box', bx, 0.34, bz + s, 3.5, 0.36, 0.14, '#3f8fb8', -s * 0.25);
    for (const s of [-1, 1]) b.add('box', bx + s * 1.95, 0.34, bz, 0.9, 0.34, 0.95, '#3f8fb8', 0, s * 0.78).add('box', bx + s * 0.6, 0.4, bz, 0.35, 0.07, 1.4, '#a8804f');
    for (let i = 0; i < 4; i++) { const [px, pz] = rim(r() * 6.28, r.range(0.3, 0.8)); b.add('torus', px, 0.04, pz, 1.2, 1.2, 1.2, '#1f2125', 1.2, r() * 3); }
    for (let i = 0; i < 5; i++) { const [px, pz] = rim(r() * 6.28, r.range(0.2, 0.8)); d.add('ball', px, 0.2, pz, 0.45, 0.3, 0.6, '#ffd23a').add('ball', px, 0.45, pz + 0.2, 0.28, 0.28, 0.28, '#ffd23a').add('cone', px, 0.43, pz + 0.4, 0.1, 0.16, 0.1, '#ff8a1f', 1.57); }
    this.deco('cart', x + 12, z - 9);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * 6.28 + 0.4, px = x + Math.cos(a) * 25.5, pz = z + Math.sin(a) * 23;
      if (i % 3) this.tree(px, pz, r.range(0.8, 1.2)); else this.bottle(px, pz);
    }
    this.sofa(x + 20, z - 19, 1); this.grill(x + 15, z - 21); this.deco('parasol', x - 20, z + 19); this.deco('chair', x - 17, z + 20); this.deco('sign', x - 14, z - 21);
    this.map.push([x - 19, z - 17, 38, 34, '#2f9fd0']);
  }
}

export class World {
  constructor(scene) {
    this.scene = scene; this.chunks = new Map(); this.queue = []; this.last = '';
    this.inside = null; this.land = null; this.moving = { boxes: [], circles: [], things: [] };
  }
  update(x, z, all) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), key = cx + ',' + cz;
    if (key !== this.last) {
      this.last = key; this.queue = [];
      for (let dx = -VIEW; dx <= VIEW; dx++) for (let dz = -VIEW; dz <= VIEW; dz++)
        if (!this.chunks.has((cx + dx) + ',' + (cz + dz))) this.queue.push([cx + dx, cz + dz, dx * dx + dz * dz]);
      this.queue.sort((a, b) => a[2] - b[2]);
      for (const [k, c] of this.chunks) if (Math.abs(c.cx - cx) > VIEW + 1 || Math.abs(c.cz - cz) > VIEW + 1) {
        this.scene.remove(c.group); c.group.traverse(o => { if (o.userData.ground) dropGround(o); if (o.userData.sign) { o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); this.chunks.delete(k);
      }
    }
    // Pro Bild höchstens ein paar Millisekunden bauen, sonst hängt das Laufen
    const until = performance.now() + (all ? 1e9 : 4);
    do {
      let c = this.building;
      if (!c) {
        const next = this.queue.shift();
        if (!next) break;
        if (this.chunks.has(next[0] + ',' + next[1])) continue;
        c = this.building = new Chunk(next[0], next[1], true);
      }
      while (!c.steps.next().done) if (performance.now() > until) return;
      this.building = null;
      this.chunks.set(c.cx + ',' + c.cz, c); this.scene.add(c.group);
    } while (performance.now() < until);
  }
  refresh(cx, cz) {
    const k = cx + ',' + cz, old = this.chunks.get(k);
    if (!old) return;
    this.scene.remove(old.group); old.group.traverse(o => { if (o.userData.ground) dropGround(o); if (o.userData.sign) { o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    const c = new Chunk(cx, cz); this.chunks.set(k, c); this.scene.add(c.group);
    // steht man gerade in einem Haus dieser Kachel, bleibt dessen Hülle verborgen
    const r = this.inside && c.rooms.find(q => q.id === this.inside.room.id); if (r) { this.inside.room = r; r.hide.visible = false; }
  }
  *near(x, z, indoors = !!this.inside) {
    if (indoors) { if (this.inside) yield this.inside; return; }
    yield this.moving; yield this.loose; if (this.land) yield* this.land.near(x, z);
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const c = this.chunks.get((cx + dx) + ',' + (cz + dz)); if (c) yield c;
    }
  }
  loose = { boxes: [], circles: [], things: [], rooms: [], map: [], cars: [] };
  takeCar(t) {
    const list = t.chunk;
    list.things.splice(list.things.indexOf(t), 1); list.cars.splice(list.cars.indexOf(t.car), 1); list.boxes.splice(list.boxes.indexOf(t.car.box), 1);
    t.car.mesh.removeFromParent(); stolen.add(t.car.id); return t.car.mesh;
  }
  parkCar(mesh, yaw) {
    const x = mesh.position.x, z = mesh.position.z, w = Math.abs(Math.sin(yaw)) * 1.1 + 1, h = Math.abs(Math.cos(yaw)) * 1.1 + 1;
    const car = { id: mesh.userData.own ? 'mytruck' : 'park' + performance.now(), x, z, yaw, color: mesh.userData.color, mesh, box: [x - w, z - h, x + w, z + h] };
    mesh.rotation.y = yaw; this.scene.add(mesh);
    this.loose.boxes.push(car.box); this.loose.cars.push(car);
    this.loose.things.push({ type: 'car', id: car.id, x, z, r: 3.2, car, chunk: this.loose });
    const others = this.loose.things.filter(t => !t.car.mesh.userData.own);
    if (others.length > 4) { const t = others[0]; this.takeCar(t); freeCar(t.car.mesh); }
  }
  // Schiebt einen Kreis aus allen Hindernissen heraus
  collide(p, rad, indoors, through) {
    for (const c of this.near(p.x, p.z, indoors)) {
      this.shove(p, rad, c.boxes, c.circles);
      if (!through && c.breaks) for (const e of c.breaks) if (!e.down && Math.abs(e.x - p.x) < 14 && Math.abs(e.z - p.z) < 14) this.shove(p, rad, e.boxes, e.circles);
    }
  }
  shove(p, rad, boxes, circles) {
      for (const [x1, z1, x2, z2] of boxes) {
        if (p.x < x1 - rad || p.x > x2 + rad || p.z < z1 - rad || p.z > z2 + rad) continue;
        const a = p.x - (x1 - rad), b = x2 + rad - p.x, d = p.z - (z1 - rad), e = z2 + rad - p.z, m = Math.min(a, b, d, e);
        if (m === a) p.x = x1 - rad; else if (m === b) p.x = x2 + rad; else if (m === d) p.z = z1 - rad; else p.z = z2 + rad;
      }
      for (const [x, z, r] of circles) {
        const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), min = r + rad;
        if (d < min && d > 1e-4) { p.x = x + dx / d * min; p.z = z + dz / d * min; }
      }
  }
  roomAt() { return this.inside?.room || null; }
  // Was wächst hier? 'mais', 'weizen', 'stoppel', 'gras' oder nichts
  plantAt(x, z) {
    const c = this.chunks.get(Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK)); if (!c) return null;
    if (c.veg) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = c.veg.get((Math.round(x) + a) + ',' + (Math.round(z) + b)); if (k) return k; }
    return c.paint && c.kind !== 'field' && c.paint.at(x, z).grass > .5 ? 'gras' : null;
  }
  // Wie weit darf die Kamera nach hinten, bevor ein Haus im Weg ist?
  reach(x, z, dx, dz, max) {
    let free = max; const flat = Math.hypot(dx, dz) || 1e-4;
    for (const c of this.near(x, z, false)) for (const [x1, z1, x2, z2] of c.boxes) {
      if (x2 - x1 < 3.4 || z2 - z1 < 3.4) continue; const m = .45; let a = 0, b = free, hit = true;
      for (const [o, d, lo, hi] of [[x, dx, x1 - m, x2 + m], [z, dz, z1 - m, z2 + m]]) { if (Math.abs(d) < 1e-5) { if (o < lo || o > hi) { hit = false; break; } continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); }
      if (hit && a < b && a < free) free = Math.max(.1, a);
    }
    return flat ? free : max;
  }
  // Nur zeichnen, was man sieht: Schatten und Kleinkram nur nah, weit Entferntes gar nicht
  // Die nächsten Lichtquellen (Laternen, Türlampen, Schilder) rund um den Spieler
  lamps(x, z, n) {
    const list = [];
    for (const c of this.chunks.values()) {
      if (!c.pool || Math.abs(c.X + CHUNK / 2 - x) > CHUNK || Math.abs(c.Z + CHUNK / 2 - z) > CHUNK) continue;
      for (const [px, py, pz, r, col] of c.pool) { if (!r) continue; const d = (px - x) ** 2 + (pz - z) ** 2; if (d < 900) list.push({ x: px, y: py + c.group.position.y, z: pz, r, col: col || '#ffce84', d }); }
    }
    return list.sort((a, b) => a.d - b.d).slice(0, n);
  }
  detail(x, z) {
    for (const c of this.chunks.values()) {
      const d = Math.hypot(Math.max(c.X - x, 0, x - c.X - CHUNK), Math.max(c.Z - z, 0, z - c.Z - CHUNK)), mid = Math.hypot(c.X + 32 - x, c.Z + 32 - z), n = c.nature;
      c.group.visible = d < this.far;
      if (!c.group.visible) continue;
      if (!c.casters) c.casters = c.group.children.filter(m => m.isMesh && m.castShadow);
      for (const m of c.casters) m.castShadow = d < 22;
      if (c.built) { c.built.near.visible = mid < this.lod * 1.1; c.built.far.visible = !c.built.near.visible; if (c.built.near.visible) for (const m of c.built.near.children) m.castShadow = d < 14; }
      if (c.merged) { c.single.visible = d < 3; c.merged.visible = d >= 3; }
      c.small.visible = mid < this.small;
      if (c.fruit) { const part = d < 18 ? 1 : d < 55 ? .5 : .22; for (const m of c.fruit.children) m.count = Math.ceil(m.userData.full * part); }
      if (n) { n.near.visible = mid < this.lod || d < 24; for (const m of n.near.children) m.castShadow = mid < 34; n.far.visible = !n.near.visible; n.grass.visible = mid < this.lod * 0.9; n.rocks.visible = mid < this.small; }
    }
  }
  lod = 44; small = 70; far = 140;
  inWater(x, z) {
    if (this.inside) return false;
    const v = river(x, z); if (v && v.d < 6.5 && near(x, z).d > 4.8) return true; const l = lake(x, z); if (l && l.d < -1.2) return true;
    for (const c of this.near(x, z)) if (c.water) {
      const [wx, wz, a, b] = c.water;
      if (((x - wx) / a) ** 2 + ((z - wz) / b) ** 2 < 1) return true;
    }
    return false;
  }
}
