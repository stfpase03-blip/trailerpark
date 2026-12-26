import * as THREE from 'three';
import { Builder, seeded, MAT, uDetail, SIDING, RIBS } from './util.js';
import { buildTrailer } from './interior.js';
import { DECO, YARD } from './deco.js';
import { PLACES, scatter } from './outskirts.js';
import { blob, stream } from './water.js';
import { GANGS } from './zones.js';
import { chunkKind, zoneOf, hasRoad, siteAt, near, segmentsIn, otherRoad, river, riverZ, waterLevel, isRiver } from './layout.js';
import { camp, homeCamp, sign } from './camp.js';
import { PLACES as QUARTERS } from './districts.js';
import { makeCar, freeCar } from './vehicles.js';
import { plant } from './nature.js';
import { height, ground as soil } from './terrain.js';
export const stolen = new Set();
export const estate = { lot: false, van: false }; // Grundstück nebenan und eigener Wohnwagen schon gekauft?
export const VAN = { x: 66, z: 46 }; // Stellplatz für deinen zweiten Wohnwagen

export const CHUNK = 64;
export const ROAD = 9;
const VIEW = 3;
// Baufeld auf dem eigenen Grundstück (Kachel 0/-1)
export const PLOT = { x: 325, z: -316, cell: 2.5, n: 22 };
const mod = (a, n) => ((a % n) + n) % n;

export { chunkKind };

const PAINT = ['#e9e4d4', '#9fd0c7', '#f0c26b', '#d98a8a', '#a9bbe0', '#c9d98f', '#e8a15c', '#b9a6c9'];
const JUNK = ['#8a5a3c', '#5d6b73', '#b34a3a', '#3f6f8f', '#c2a33a', '#77804f', '#dcdcd4'];

// Körnung für den Boden: feine und grobe Flecken, in Weltkoordinaten
const noise = (() => {
  const n = 128, data = new Uint8Array(n * n * 4);
  const coarse = Array.from({ length: 16 * 16 }, Math.random);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = x / 8, b = y / 8, i = a | 0, j = b | 0, u = a - i, v = b - j, c = (p, q) => coarse[(p % 16) + (q % 16) * 16];
    const soft = c(i, j) * (1 - u) * (1 - v) + c(i + 1, j) * u * (1 - v) + c(i, j + 1) * (1 - u) * v + c(i + 1, j + 1) * u * v;
    data.set([Math.random() * 255, soft * 255, 0, 255], (x + y * n) * 4);
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
})();
// Wiese bekommt Halme und gelbliche Flecken, Erde und Beton bekommen Körnung
const SURFACE = `
  float green = smoothstep(0.02, 0.12, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
  vec4 near = texture2D(uDetail, vW / 2.3), wide = texture2D(uDetail, vW.yx / 7.1 + 0.37);
  float turf = mix(near.a, wide.a, 0.35), dirt = near.b * 0.6 + wide.b * 0.4;
  diffuseColor.rgb *= 0.86 + big * 0.26;
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + dirt * 0.6), diffuseColor.rgb * (0.5 + turf * 0.95) * mix(vec3(1.0), vec3(1.16, 1.0, 0.72), smoothstep(0.45, 0.85, big)), green);`;
const GROUND = new THREE.MeshLambertMaterial({ vertexColors: true });
GROUND.onBeforeCompile = s => {
  s.uniforms.uNoise = { value: noise }; s.uniforms.uDetail = uDetail;
  s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xz;');
  s.fragmentShader = 'uniform sampler2D uNoise; uniform sampler2D uDetail; varying vec2 vW;\n' + s.fragmentShader.replace('#include <color_fragment>',
    `#include <color_fragment>\nfloat fine = texture2D(uNoise, vW / 9.0).r; float big = texture2D(uNoise, vW / 37.0).g;\n${SURFACE}`);
};
// Hügelboden als Gitter, Kuppen heller, steile Stellen erdig
function* terrain(X, Z, color) {
  const N = 32, g = new THREE.PlaneGeometry(CHUNK, CHUNK, N, N).rotateX(-Math.PI / 2).translate(X + CHUNK / 2, 0, Z + CHUNK / 2);
  const p = g.attributes.position, col = [], base = new THREE.Color(color), top = new THREE.Color('#c4d65a'), dirt = new THREE.Color('#a48a55'), path = new THREE.Color('#b59a68'), rock = new THREE.Color('#8f8c80'), c = new THREE.Color(), sand = new THREE.Color('#c9b77e');
  for (let i = 0; i < p.count; i++) {
    if (i % 100 === 99) yield;
    const x = p.getX(i), z = p.getZ(i), h = soil(x, z), slope = Math.hypot(soil(x + 1, z) - h, soil(x, z + 1) - h);
    p.setY(i, h - 0.02);
    c.copy(base).lerp(top, Math.max(0, Math.min(1, (h - 6) / 26))).lerp(dirt, Math.max(0, Math.min(1, (slope - 0.42) * 2.2))).lerp(rock, Math.max(0, Math.min(1, (slope - 0.75) * 2.5)));
    const t = near(x, z, false).d, v = near(x, z).d;
    if (t < 2.6) c.lerp(path, Math.min(1, (2.6 - t) / 1.2));
    if (v < 8) c.lerp(dirt, Math.min(1, (8 - v) / 3));
    const w = river(x, z);
    if (w && w.d < 10) c.lerp(sand, Math.min(1, (10 - w.d) / 2.5));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // Normalen an den Kachelrändern aus der Höhe, sonst sieht man Nähte
  const n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { if (i % 150 === 149) yield; const x = p.getX(i), z = p.getZ(i); v.set(soil(x - 1, z) - soil(x + 1, z), 2, soil(x, z - 1) - soil(x, z + 1)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  const m = new THREE.Mesh(g, GROUND);
  m.receiveShadow = true;
  return m;
}
// Landstraße als Band, das dem Gelände folgt
const ASPHALT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
ASPHALT.onBeforeCompile = GROUND.onBeforeCompile;
function road(cx, cz) {
  const segs = segmentsIn(cx, cz);
  if (!segs.length) return null;
  const pos = [], col = [], c = new THREE.Color();
  const quad = (p, q, r, s, color, lift) => {
    c.set(color);
    for (const [x, z] of [p, q, r, q, s, r]) { pos.push(x, height(x, z) + lift, z); col.push(c.r, c.g, c.b); }
  };
  for (const { a, b, k, edge } of segs) {
    // Querrichtung je Ende aus den Nachbarpunkten, sonst klaffen Lücken in Kurven
    const dir = n => { const p = edge.pts[Math.max(0, n - 1)], q = edge.pts[Math.min(edge.pts.length - 1, n + 1)], l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [-(q.z - p.z) / l, (q.x - p.x) / l]; };
    const na = dir(k - 1), nb = dir(k), A = o => [a.x + na[0] * o, a.z + na[1] * o], Bq = o => [b.x + nb[0] * o, b.z + nb[1] * o];
    const lanes = [-4, -2, 0, 2, 4];
    for (let n = 0; n < 4; n++) quad(A(lanes[n]), A(lanes[n + 1]), Bq(lanes[n]), Bq(lanes[n + 1]), '#6d6a68', 0.07);
    const free = (o, reach, first) => {
      const [x, z] = [(A(o)[0] + Bq(o)[0]) / 2, (A(o)[1] + Bq(o)[1]) / 2], i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK);
      if (z - j * CHUNK < ROAD && hasRoad(i, j, 'top') || x - i * CHUNK < ROAD && hasRoad(i, j, 'left')) return false;
      return !otherRoad(x, z, edge, reach, first);
    };
    if (k % 3 && free(0, 3.8, true)) quad(A(-0.14), A(0.14), Bq(-0.14), Bq(0.14), '#e8d96a', 0.09);
    for (const s of [-3.6, 3.6]) if (free(s, 3.7, false)) quad(A(s - 0.08), A(s + 0.08), Bq(s - 0.08), Bq(s + 0.08), '#d8d4c8', 0.09);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  const m = new THREE.Mesh(g, ASPHALT);
  m.receiveShadow = true;
  return m;
}
// Fenster und Lampen: tagsüber dezent, nachts hell
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

export class Chunk {
  // leere Sammelstelle, auch fürs selbst Gebaute
  static blank(r) { return Object.assign(Object.create(Chunk.prototype), { b: new Builder(), d: new Builder(), glow: new Builder(), tops: [], rooms: [], nat: [], group: new THREE.Group(), boxes: [], circles: [], things: [], map: [], r }); }
  // Fügt die gesammelten Formen als Netze in eine Gruppe ein
  static *finishing(o, group) {
    const solid = o.b.mesh(); group.add(solid); yield;
    const small = o.d.mesh(MAT, false, true), glow = o.glow.mesh(GLOW, false, false);
    group.add(small, glow); yield;
    const nature = o.nat.length ? plant(o.nat, group) : null;
    const single = new THREE.Group(); let merged = null;
    const tops = o.tops.map(t => { const g = new THREE.Group(); g.add(t.top.mesh()); if (t.glow.pos.length) g.add(t.glow.mesh(GLOW, false, false)); single.add(g); return g; });
    if (tops.length > 1) {
      merged = new THREE.Group();
      for (const [key, material] of [['top', MAT], ['glow', GLOW]]) {
        const all = new Builder();
        for (const t of o.tops) all.append(t[key]);
        if (all.pos.length) merged.add(all.mesh(material, key === 'top', key === 'top'));
      }
      group.add(merged); single.visible = false;
    }
    group.add(single);
    return { small, nature, tops, merged, single, rooms: o.rooms.map(r => ({ ...r, top: tops[r.top] })) };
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
    this.d = new Builder(); this.glow = new Builder(); this.tops = []; this.rooms = []; this.nat = [];
    const r = this.r = seeded(cx, cz);
    const X = this.X = cx * CHUNK, Z = this.Z = cz * CHUNK;
    // Orte liegen eben auf ihrer Höhe, die Natur folgt dem Gelände
    const spot = siteAt(cx, cz), hilly = this.hilly = !spot;
    this.base = spot?.E || 0;
    this.group.position.y = this.base;
    if (hilly) b.lift = this.d.lift = this.glow.lift = flat.lift = height;

    const turf = GANGS[zoneOf(cx, cz)];
    const ground = { friend: '#93b85a', puff: '#9a6a78', park: '#8fbf55', wild: '#86b944', cabin: '#78ad42', camp: '#9fae5e', junk: '#b09468', forest: '#6f9f3c', field: '#a98f4a', lake: '#8fc25a', party: '#a9a35e', market: '#a7a9a0', home: '#93c058', plot: '#9cc75c', police: '#a7a9a0', baumarkt: '#b4aea2', farm: '#9a8a52', tanke: '#a3a79a', playground: '#8fbf55', bolz: '#86b552', suburb: '#79c458', mode: '#8fbf55', barber: '#8fbf55', slum: '#8a7a5c', hq: '#8a857a', schrott: '#8d7350' }[this.kind];
    this.cars = [];
    if (hilly) this.group.add(yield* terrain(X, Z, ground));
    else this.rect(ROAD, ROAD, CHUNK - ROAD, CHUNK - ROAD, 0, ground);
    yield;
    const top = hasRoad(cx, cz, 'top'), left = hasRoad(cx, cz, 'left');
    if (top || !hilly) this.rect(0, 0, CHUNK, ROAD, 0, top ? '#6d6a68' : ground);
    if (left || !hilly) this.rect(0, ROAD, ROAD, CHUNK - ROAD, 0, left ? '#6d6a68' : ground);
    if (!top && !left && (hasRoad(cx - 1, cz, 'top') || hasRoad(cx, cz - 1, 'left'))) this.rect(0, 0, ROAD, ROAD, 0.01, '#6d6a68');
    if (turf && !['police', 'baumarkt', 'gunshop'].includes(this.kind)) for (const [x, z] of [[10.5, 10.5], [62, 10.5]]) { this.cyl(X + x, Z + z, 0.16, 4.2, '#555a60', true); b.add('box', X + x + 0.75, 3.6, Z + z, 1.4, 0.9, 0.06, turf.color).add('box', X + x + 0.75, 3.6, Z + z + 0.05, 0.7, 0.22, 0.02, turf.accent); }
    for (let i = 14; i < CHUNK; i += 8) { if (top) this.rect(i, 4.3, 3.5, 0.3, 0.02, '#e8d96a'); if (left) this.rect(4.3, i, 0.3, 3.5, 0.02, '#e8d96a'); }
    const ribbon = road(cx, cz);
    if (ribbon) { ribbon.position.y = -this.base; this.group.add(ribbon); }
    // Dreck, Pfützen, Müll
    const clean = hilly || ['plot', 'suburb', 'mode', 'barber', 'cabin'].includes(this.kind);
    for (let i = 0; i < (clean ? 0 : 26); i++) {
      const s = r.range(1, 4.5);
      this.rect(r.range(left ? ROAD + 0.5 : 1, CHUNK - 6), r.range(top ? ROAD + 0.5 : 1, CHUNK - 6), s, s * r.range(0.4, 1.2), 0.012 + i * 0.0004, r.pick(['#8d7048', '#7a6240', '#9c8456', '#6f8f40']), true);
    }
    for (let i = 0; i < (clean ? 0 : 90); i++) {
      const x = X + r.range(left ? ROAD + 0.5 : 1, CHUNK - 1), z = Z + r.range(top ? ROAD + 0.5 : 1, CHUNK - 1);
      if (!(this.kind === 'home' && x < 33 && z > 22 && z < 43) && !(['home', 'camp'].includes(this.kind) && i % 2)) this.litter(x, z);
    }

    if (this.kind === 'home') homeCamp(this);
    else if (this.kind === 'camp') yield* camp(this);
    else if (QUARTERS[this.kind]) QUARTERS[this.kind](this);
    else if (PLACES[this.kind]) PLACES[this.kind](this);
    else if (this.kind === 'plot') this.plot();
    else if (this.kind === 'police') this.police();
    else if (this.kind === 'baumarkt') this.baumarkt();
    else if (this.kind === 'gunshop') this.gunshop();
    else if (this.kind === 'lake') this.lake();
    else if (this.kind === 'forest') yield* this.forest();
    else if (this.kind === 'wild') this.wild();
    else if (this.kind === 'field') yield* this.field();
    else if (this.kind === 'cabin') this.cabin();
    else if (!isRiver(cz)) {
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
    if (isRiver(cz)) this.river();
    if (estate.van && cx === Math.floor(VAN.x / CHUNK) && cz === Math.floor(VAN.z / CHUNK)) {
      this.trailer(VAN.x, VAN.z, '#c86a86', 1, 8);
      sign(this, VAN.x + 5.2, 1.9, VAN.z + 2.4, 'BEI DIR', '💋');
      this.thing('van', VAN.x - 1.2, VAN.z + 3.4, 2.4);
    }
    // Findlinge zum Steine klopfen
    if (!['plot', 'lake', 'home', 'camp', 'wild', 'forest', 'field'].includes(this.kind)) for (let i = r() * 3 | 0; i >= 0; i--) this.rock(X + r.range(11, 15), Z + r.range(12, 60));
    // Laterne am Straßenrand
    if (!hilly && (top || left)) this.cyl(X + ROAD + 0.6, Z + ROAD + 0.6, 0.22, 5, '#565b60', true);
    if (!hilly && (top || left)) this.glow.add('ball', X + ROAD + 0.6, 5.1, Z + ROAD + 0.6, 0.6, 0.4, 0.6, '#fff0a0');
    if (!hilly && (top || left)) this.streets();
    if (!['field', 'gunshop', 'plot', 'lake', 'police', 'baumarkt', 'tanke', 'bolz', 'suburb', 'mode', 'barber', 'hq', 'schrott', 'puff', 'friend', 'wild', 'forest', 'camp', 'cabin'].includes(this.kind)) scatter(this);
    yield;
    // Grasbüschel und Blumen
    if (this.kind !== 'lake' && !['gunshop', 'baumarkt', 'police', 'tanke', 'playground', 'bolz', 'farm', 'mode', 'barber', 'hq', 'schrott', 'slum', 'puff', 'friend'].includes(this.kind)) {
      const thick = hilly ? 170 : this.kind === 'plot' ? 0 : ['park', 'home', 'suburb', 'cabin', 'lake', 'friend'].includes(this.kind) ? 150 : 60;
      for (let i = 0; i < thick; i++) {
        if (i % 25 === 24) yield;
        const x = X + r.range(left ? ROAD + 0.6 : 1, CHUNK - 0.5), z = Z + r.range(top ? ROAD + 0.6 : 1, CHUNK - 0.5);
        if (this.kind === 'home' && x < 33 && z > 22 && z < 43) continue;
        if (this.rooms.some(m => x > m.box[0] - 0.8 && x < m.box[2] + 0.8 && z > m.box[1] - 0.8 && z < m.box[3] + 0.8)) continue;
        if (i % 14 === 0) this.grow(r() < 0.5 ? 'Flower_3_Group' : 'Flower_4_Group', x, z, r.range(0.3, 0.5));
        else if (i % 5 === 0) this.grow('Grass_Wispy_Tall', x, z, r.range(0.45, 0.8));
        else this.grow('Grass_Common_Short', x, z, r.range(0.4, 0.85));
      }
    }

    yield;
    this.group.add(flat.mesh(GROUND, false, true));
    yield;
    Object.assign(this, yield* Chunk.finishing(this, this.group));
    for (const t of this.things) if (t.type === 'bottle') {
      const bb = new Builder();
      bb.add('cyl', 0, 0.22, 0, 0.22, 0.42, 0.22, '#2f8f4a').add('cyl', 0, 0.54, 0, 0.09, 0.24, 0.09, '#2f8f4a').add('cyl', 0, 0.67, 0, 0.12, 0.05, 0.12, '#e8d44d');
      t.mesh = bb.mesh(MAT, false, false); t.mesh.position.set(t.x, hilly ? height(t.x, t.z) : 0, t.z); this.group.add(t.mesh);
    }
    for (const car of this.cars) { car.mesh = makeCar(car.color); car.mesh.position.set(car.x, 0, car.z); car.mesh.rotation.y = car.yaw; this.group.add(car.mesh); }
    this.b = this.d = this.glow = this.flat = this.nat = null; this.tops = this.tops.length ? this.tops : [];
  }
  rect(x, z, w, d, y, color, round) { this.flat.sheet(this.X + x + w / 2, y, this.Z + z + d / 2, w, d, color, round); }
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
    else if (k < 0.66) b.add('ball', x, 0.25, z, r.range(0.6, 0.9), 0.6, r.range(0.6, 0.9), r.pick(['#1f2226', '#2c3440', '#3b5d8a']));
    else if (k < 0.8) b.add('rock', x, 0.08, z, 0.3, 0.2, 0.3, '#8b857a');
    else for (let i = 0; i < 3; i++) b.add('cone', x + i * 0.14, 0.25, z + r.range(-0.1, 0.1), 0.12, r.range(0.3, 0.6), 0.12, '#5c8f35');
  }
  tire(x, z, y = 0.14) { this.b.add('torus', x, y, z, 1.1, 1.1, 1.1, '#222428', Math.PI / 2); }
  trailer(x, z, color, face, len = 10, own = false, style) { buildTrailer(this, x, z, color, face, len, own, style); }
  car(x, z, color) {
    const id = `car:${Math.round(x)},${Math.round(z)}`;
    if (stolen.has(id)) return;
    const box = [x - 2.1, z - 1, x + 2.1, z + 1], car = { id, x, z, color, yaw: Math.PI / 2, box };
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
    if (cx !== undefined && ((z - this.Z < ROAD + 1.2 && hasRoad(cx, cz, 'top')) || (x - this.X < ROAD + 1.2 && hasRoad(cx, cz, 'left')))) return true;
    return this.hilly && (near(x, z).d < 6.5 || near(x, z, false).d < 2.8 || river(x, z)?.d < 9.5);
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
    for (let i = 0; i < 18; i++) {
      const along = r.range(1, CHUNK - 1), across = r.range(0.8, ROAD - 0.8), h = i % 2;
      this.flat.add('box', X + (h ? across : along), -0.045 + i * 0.0001, Z + (h ? along : across), r.range(0.06, 0.12), 0.1, r.range(0.8, 2.4), '#4a4745', 0, r() * 3);
    }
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
    for (let i = 0; i < 6; i++) { const [x, z] = spot(), s = r.range(0.6, 1.6); if (this.blocked(x, z)) continue; this.grow('Rock_Medium_' + (1 + (r() * 3 | 0)), x, z, s, s * 0.45); this.circles.push([x, z, s * 1.3]); }
    for (let i = 0; i < 16; i++) { const [x, z] = spot(); this.grow(r() < 0.3 ? 'Bush_Common_Flowers' : 'Bush_Common', x, z, r.range(0.7, 1.25), 0.2); }
    for (let i = 0; i < 2; i++) this.bottle(...spot());
  }
  plot() {
    const X = this.X, Z = this.Z, x0 = PLOT.x, z0 = PLOT.z, len = PLOT.n * PLOT.cell;
    if (!estate.lot) {
      const x = x0 + len / 2, z = z0 + len - 2;
      for (const k of [-1.6, 1.6]) this.cyl(x + k, z, 0.18, 1.8, '#86623c', true);
      sign(this, x, 1.9, z, 'ZU VERKAUFEN', '800 €');
      this.thing('forsale', x, z, 3);
    }
    this.cyl(x0 + 2, z0 + len + 1.5, 0.15, 1.1, '#666666', true);
    this.b.add('box', x0 + 2, 1.3, z0 + len + 1.5, 0.8, 0.45, 0.5, '#d8342c').add('box', x0 + 2.45, 1.5, z0 + len + 1.5, 0.05, 0.4, 0.2, '#ffd21f');
    // Wald rundherum, nur die Zufahrt bleibt offen
    const r = this.r;
    for (let i = 0; i < 70; i++) {
      const x = X + r.range(1, 63), z = Z + r.range(1, 63);
      const onLot = x > x0 - 2 && x < x0 + len + 2 && z > z0 - 2 && z < z0 + len + 2;
      if (!onLot && !(z > z0 + len && Math.abs(x - x0 - len / 2) < 5)) this.tree(x, z, r.range(0.9, 1.4), r() < 0.75);
    }
    this.rect(x0 + len / 2 - X - 1.8, z0 + len - Z, 3.6, Z + CHUNK - z0 - len, 0.02, '#b59a68');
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
    this.thing('police', x, z + 5.2, 2.4);
    this.map.push([x - 8, z - 4, 16, 8, '#2c4a8f']);
  }
  gunshop() {
    const x = this.X + 36, z = this.Z + 26, b = this.b;
    this.rect(16, 30, 40, 18, 0.02, '#8d8880');
    this.solid(x, z, 14, 4, 8, '#6d5a43');
    b.add('box', x, 4.25, z, 15, 0.5, 9, '#3a3f35').add('box', x, 1.3, z + 4.05, 2, 2.6, 0.08, '#222428');
    for (const dx of [-4.6, 4.6]) { b.add('box', x + dx, 2, z + 4.05, 3.4, 1.6, 0.08, '#35505c'); for (let i = -1.4; i <= 1.4; i += 0.45) b.add('box', x + dx + i, 2, z + 4.12, 0.07, 1.7, 0.05, '#17181b'); }
    b.add('box', x + 9, 0.6, z + 6, 1.2, 1.2, 1.2, '#4a5a3a').add('box', x + 9.2, 1.6, z + 6, 0.9, 0.8, 0.9, '#5a6a44');
    sign(this, x, 5.5, z + 4.2, 'BIG BUCK GUNS', 'Ammo · Knives · No questions', 7);
    this.thing('gunshop', x, z + 5.4, 2.4);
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
    this.thing('store', x, z + 6.4, 2.6);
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
    for (const [dx, dz] of [[-10, 1], [9, 3], [-6, 8], [8, 9], [2, 10], [-10.5, -6], [10, -8], [-1, 6]]) if (r() < 0.72) { const px = x + dx + r.range(-1, 1), pz = z + face * dz; if (!this.blocked(px, pz - 1.5)) DECO[r.pick(YARD)](this, px, pz); }
    // Lichterkette zwischen zwei Pfosten
    if (r() < 0.4) {
      for (const s of [-5, 5]) this.cyl(x + s, z + face * 4.5, 0.12, 2.9, '#555555', true);
      for (let i = 0; i < 15; i++) { const k = i / 14; this.glow.add('ball', x - 5 + k * 10, 2.85 - Math.sin(k * Math.PI) * 0.45, z + face * 4.5, 0.16, 0.2, 0.16, ['#ff4d4d', '#ffd23a', '#4dd2ff', '#7dff6a'][i % 4]); }
    }
    // schiefer Zaun mit Querlatten
    for (let i = -12; i <= 12; i += 0.8) if (r() < 0.86) this.b.add('box', x + i, 0.55, z - face * 12.6, 0.3, r.range(0.85, 1.15), 0.09, r.pick(['#b79a6c', '#a88a5c', '#c7ab7c']), 0, 0, r.range(-0.1, 0.1));
    for (const y of [0.35, 0.8]) this.b.add('box', x, y, z - face * 12.66, 24.6, 0.09, 0.06, '#86623c');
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
    for (let i = 0; i < 3; i++) this.car(x + r.range(-9, 9), z - 9 + i * 8, r.pick(JUNK));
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
  // Getreide oder Mais in Reihen
  *field() {
    const r = this.r, corn = seeded(Math.floor(this.cx / 2) + 71, Math.floor(this.cz / 2))() < 0.4;
    for (let dz = 3; dz < 62; dz += corn ? 2.8 : 2.2) {
      yield;
      const z = this.Z + dz;
      for (let dx = 4; dx < 61; dx += 4) {
        const x = this.X + dx;
        if (this.blocked(x, z) || this.blocked(x + 2, z) || this.blocked(x - 2, z)) continue;
        // die Reihen legen sich an den Hang, statt als Stufen in der Luft zu hängen
        const tilt = this.b.lift ? Math.atan((this.b.lift(x + 2, z) - this.b.lift(x - 2, z)) / 4) : 0, long = 1 / Math.cos(tilt);
        if (corn) for (let i = -1.5; i < 2; i += 1) {
          const h = r.range(1.3, 1.8);
          this.d.add('box', x + i, h / 2, z, 0.12, h, 0.12, '#5f8f32').add('box', x + i, h * 0.6, z, 0.75, 0.06, 0.16, '#74a63c', 0, r.range(-0.8, 0.8), 0.35).add('cone', x + i, h + 0.15, z, 0.24, 0.45, 0.24, '#d9c25a');
          if (i === -0.5) this.b.add('box', x, 0.35, z, 4 * long, 0.7, 0.5, '#6f9a38', 0, 0, tilt);
        } else {
          this.b.add('box', x, 0.24, z, 4.05 * long, 0.48, 0.55, r.pick(['#d6b44a', '#cfa93f', '#dcbc55']), 0, 0, tilt);
          for (let i = -1.5; i < 2; i += 1) this.d.add('box', x + i + r.range(-0.3, 0.3), 0.5 + r() * 0.12, z + r.range(-0.15, 0.15), r.range(0.6, 1), 0.2, r.range(0.35, 0.6), r.pick(['#e6c862', '#dbb950', '#efd67c']), 0, r.range(-0.5, 0.5), r.range(-0.12, 0.12));
        }
      }
    }
    if (r() < 0.35) { const x = this.X + r.range(10, 54), z = this.Z + r.range(10, 54); if (!this.blocked(x, z)) { this.b.add('box', x, 1.2, z, 0.14, 2.4, 0.14, '#6e543a').add('box', x, 1.7, z, 1.6, 0.12, 0.12, '#6e543a').add('box', x, 1.55, z, 0.7, 0.8, 0.3, '#a8473a').add('ball', x, 2.4, z, 0.45, 0.45, 0.45, '#e0b98a').add('cone', x, 2.75, z, 0.8, 0.35, 0.8, '#8a6a30'); this.circles.push([x, z, 0.3]); } }
  }
  // Wasser und Brücken
  river() {
    const row = this.cz, X = this.X;
    const water = stream(X, X + CHUNK, x => riverZ(x, row), x => waterLevel(x, row) - 0.45, 7.6);
    this.group.add(water);
    for (const { a, b } of segmentsIn(this.cx, this.cz)) {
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
  *forest() {
    const r = this.r, spot = () => [this.X + r.range(2, 62), this.Z + r.range(2, 62)];
    for (let i = 0; i < 22; i++) { this.tree(...spot(), r.range(0.85, 1.55), r() < 0.75); if (i % 6 === 5) yield; }
    // rund um dein Revier steht der Wald dicht
    const len = PLOT.n * PLOT.cell;
    for (let dx = 3; dx < 64; dx += 6) for (let dz = 3; dz < 64; dz += 6) {
      const x = this.X + dx + r.range(-2, 2), z = this.Z + dz + r.range(-2, 2);
      const away = Math.hypot(Math.max(PLOT.x - x, 0, x - PLOT.x - len), Math.max(PLOT.z - z, 0, z - PLOT.z - len));
      if (away > 1.5 && away < 34) { this.tree(x, z, r.range(0.9, 1.5), r() < 0.75); if (dz === 33) yield; }
    }
    for (let i = 0; i < 5; i++) this.grow('Bush_Common', ...spot(), r.range(0.7, 1.3), 0.2);
    for (let i = 0; i < 3; i++) { const [x, z] = spot(); if (!this.blocked(x, z)) this.rock(x, z); }
    for (let i = 0; i < 7; i++) { const [x, z] = spot(); this.b.add('cyl', x, 0.15, z, 0.14, 0.3, 0.14, '#f1ead8').add('ball', x, 0.32, z, 0.42, 0.24, 0.42, '#d8342c'); }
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
    DECO.cart(this, x + 12, z - 9);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * 6.28 + 0.4, px = x + Math.cos(a) * 25.5, pz = z + Math.sin(a) * 23;
      if (i % 3) this.tree(px, pz, r.range(0.8, 1.2)); else this.bottle(px, pz);
    }
    this.sofa(x + 20, z - 19, 1); this.grill(x + 15, z - 21); DECO.parasol(this, x - 20, z + 19); DECO.chair(this, x - 17, z + 20); DECO.sign(this, x - 14, z - 21);
    this.map.push([x - 19, z - 17, 38, 34, '#2f9fd0']);
  }
}

export class World {
  constructor(scene) {
    this.scene = scene; this.chunks = new Map(); this.queue = []; this.last = '';
    this.extra = { boxes: [], circles: [], things: [] }; // selbst Gebautes
    this.indoor = { boxes: [], circles: [], things: [] }; // deine Möbel
  }
  update(x, z, all) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), key = cx + ',' + cz;
    if (key !== this.last) {
      this.last = key; this.queue = [];
      for (let dx = -VIEW; dx <= VIEW; dx++) for (let dz = -VIEW; dz <= VIEW; dz++)
        if (!this.chunks.has((cx + dx) + ',' + (cz + dz))) this.queue.push([cx + dx, cz + dz, dx * dx + dz * dz]);
      this.queue.sort((a, b) => a[2] - b[2]);
      for (const [k, c] of this.chunks) if (Math.abs(c.cx - cx) > VIEW + 1 || Math.abs(c.cz - cz) > VIEW + 1) {
        this.scene.remove(c.group); c.group.traverse(o => { if (o.userData.sign) { o.material.map.dispose(); o.material.dispose(); } o.isInstancedMesh ? o.dispose() : o.geometry?.dispose(); }); this.chunks.delete(k);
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
    this.scene.remove(old.group); old.group.traverse(o => { if (o.userData.sign) { o.material.map.dispose(); o.material.dispose(); } o.isInstancedMesh ? o.dispose() : o.geometry?.dispose(); });
    const c = new Chunk(cx, cz); this.chunks.set(k, c); this.scene.add(c.group);
  }
  *near(x, z) {
    yield this.extra; yield this.loose; yield this.indoor;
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
  collide(p, rad) {
    for (const c of this.near(p.x, p.z)) {
      for (const [x1, z1, x2, z2] of c.boxes) {
        if (p.x < x1 - rad || p.x > x2 + rad || p.z < z1 - rad || p.z > z2 + rad) continue;
        const a = p.x - (x1 - rad), b = x2 + rad - p.x, d = p.z - (z1 - rad), e = z2 + rad - p.z, m = Math.min(a, b, d, e);
        if (m === a) p.x = x1 - rad; else if (m === b) p.x = x2 + rad; else if (m === d) p.z = z1 - rad; else p.z = z2 + rad;
      }
      for (const [x, z, r] of c.circles) {
        const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), min = r + rad;
        if (d < min && d > 1e-4) { p.x = x + dx / d * min; p.z = z + dz / d * min; }
      }
    }
  }
  roomAt(x, z) {
    for (const c of this.near(x, z)) for (const m of c.rooms || []) if (x > m.box[0] && x < m.box[2] && z > m.box[1] && z < m.box[3]) return m;
    return null;
  }
  // Nur zeichnen, was man sieht: Schatten und Kleinkram nur nah, weit Entferntes gar nicht
  detail(x, z) {
    for (const c of this.chunks.values()) {
      const d = Math.hypot(Math.max(c.X - x, 0, x - c.X - CHUNK), Math.max(c.Z - z, 0, z - c.Z - CHUNK)), mid = Math.hypot(c.X + 32 - x, c.Z + 32 - z), n = c.nature;
      c.group.visible = d < this.far;
      if (!c.group.visible) continue;
      if (!c.casters) c.casters = c.group.children.filter(m => m.isMesh && m.castShadow);
      for (const m of c.casters) m.castShadow = d < 22;
      if (c.merged) { c.single.visible = d < 3; c.merged.visible = d >= 3; }
      c.small.visible = mid < this.small;
      if (n) { n.near.visible = mid < this.lod; for (const m of n.near.children) m.castShadow = mid < 34; n.far.visible = !n.near.visible; n.grass.visible = mid < this.lod * 0.9; n.rocks.visible = mid < this.small; }
    }
  }
  lod = 44; small = 70; far = 140;
  inWater(x, z) {
    if (river(x, z)?.d < 6.5 && near(x, z).d > 4.8) return true;
    for (const c of this.near(x, z)) if (c.water) {
      const [wx, wz, a, b] = c.water;
      if (((x - wx) / a) ** 2 + ((z - wz) / b) ** 2 < 1) return true;
    }
    return false;
  }
}
