// Wer wann wo unterwegs ist: morgens zur Arbeit, mittags essen, abends in die Bar, nachts nach Hause
import { hasRoad, areaOf, gangOf, chunkKind, siteAt } from './layout.js';
import { GANGS } from './zones.js';
import { isOpen, when } from './calendar.js';
import { districtAt } from './district.js';
import { randomLook, femaleLook, NAMES } from './chars.js';
import { pick, rnd, seeded } from './util.js';
const chunk = (x, z) => [Math.floor(x / 64), Math.floor(z / 64)];
const FOOD = ['baecker', 'diner', 'imbiss'], NIGHT = ['bar', 'saloon', 'strip', 'casino', 'puff'], WORK = ['buero', 'bank', 'supermarkt', 'elektro', 'mode', 'werkstatt', 'lager', 'klinik', 'rathaus', 'baumarkt', 'police'], HOME = ['wohnung', 'trailer'];
// Stoßzeiten je Gegend, 0 bis 1
export function bustle(area, h) {
  const v = [[0, .3], [2, .12], [5, .14], [7, .75], [9, .8], [12, 1], [14, .85], [17, 1], [20, .8], [22, .5], [24, .3]]; let i = 0; while (v[i + 1][0] < h) i++; const [a, b] = [v[i], v[i + 1]], k = a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]);
  return area === 'city' ? Math.min(1, k * 1.15 + .1) : area === 'suburb' ? k * .8 : area === 'slum' ? .35 + k * .35 : ['village', 'villa'].includes(area) ? k * .5 : area === 'redneck' ? .15 + k * .55 : .12 + k * .6;
}
const SHIRTS = { city: ['#2b3442', '#7a8a9a', '#c8ccd2', '#3a4a6a', '#8a3a44', '#e8e4da', '#26282e', '#5a7a6a', '#d8a04a'], villa: ['#f4f1e6', '#d8c8a8', '#2a3a5a', '#e8d0d0', '#a8b8c8'], suburb: ['#cfe0ea', '#f2ead8', '#2f5f9a', '#8aa86a', '#d88a9a'], village: ['#7a8a5a', '#a8694a', '#c8b48a', '#5a6a7a', '#8a4a3a'], redneck: ['#a83a2e', '#5a6a3a', '#c8a45a', '#e8e4da', '#4a4a4a'] }, PANTS = { city: ['#22262e', '#3a4250', '#4a4a52', '#2a3350'], villa: ['#e8dcc0', '#2a2a32', '#8a7a5a'], suburb: ['#3a4250', '#8a7a5a', '#4a3a2a'], village: ['#4a5a7a', '#6a5a3a', '#3a3a32'], redneck: ['#3d5a80', '#5a4a32', '#4a5a3a'] };
export function lookFor(area, female, job) {
  const base = randomLook(), neat = ['city', 'villa', 'suburb'].includes(area); let l = { ...base, shirt: pick(SHIRTS[area] || SHIRTS.village), pants: pick(PANTS[area] || PANTS.village), shoe: pick(neat ? ['#1c1c22', '#5a3a2a', '#e8e4da'] : ['#5a3a2a', '#3a2a1e', '#2e8b6d']) };
  if (neat) l = { ...l, stain: false, tank: false, stripes: false, shorts: false, shades: Math.random() < .2, beard: !female && Math.random() < .3, style: pick(['short', 'short', 'bald', 'cap']), build: pick(['slim', 'normal', 'normal', 'wide']) }; if (area === 'redneck') l = { ...l, tank: Math.random() < .5, beard: Math.random() < .7, style: pick(['cap', 'mullet', 'hat', 'cap']), build: pick(['belly', 'wide', 'normal']) }; if (area === 'village') l = { ...l, tank: false, shorts: false, style: pick(['hat', 'short', 'cap', 'bald']) };
  if (job) l = { ...l, ...job }; return female ? femaleLook(l) : l;
}
const JOBS = { police: { shirt: '#2c4a8f', pants: '#1c2540', style: 'cap', capColor: '#1c2540' }, klinik: { shirt: '#e8f4f4', pants: '#9fd0d0' }, werkstatt: { shirt: '#3a5a8a', pants: '#3a5a8a', stain: true }, baecker: { shirt: '#f4f1e6', pants: '#8a7a6a' }, diner: { shirt: '#c4262f', pants: '#26282e' }, bank: { shirt: '#26303e', pants: '#26303e' }, casino: { shirt: '#26282e', pants: '#26282e', vest: '#8a1f2a' }, rathaus: { shirt: '#3a4a5a', pants: '#2a3340' }, saloon: { shirt: '#e8dcc0', pants: '#4a3a2a', vest: '#5a3a24' }, kirche: { shirt: '#1c1c22', pants: '#1c1c22', style: 'bald' } };
const LINES = ['hat heute frei und keinen Plan', 'zählt seine Schritte', 'war mal fast berühmt', 'sucht seinen Schlüssel', 'kommt gerade von der Schicht', 'hat Rücken', 'riecht nach Pommes', 'redet mit Tauben', 'will schon lange umziehen', 'schwört auf Mettbrötchen', 'hat im Lotto drei Richtige', 'streitet mit seinem Vermieter'];

export function makePeople(ctx) {
  const { npcs, player, world, spawnNPC, removeNPC, under, districts: D } = ctx, S = () => ctx.state();
  const free = n => n.role === 'bewohner' && !n.inside;
  function resident(room, floor) { if (!HOME.includes(room.type)) return null; const r = seeded(Math.round(room.cx * 7) + floor * 13, Math.round(room.cz * 5)), female = r() < .5, area = room.area || 'village'; const keep = Math.random; let s = r() * 1e9 | 0; Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; const look = lookFor(area === 'trailer' ? 'redneck' : area, female); Math.random = keep; return { name: r.pick(NAMES), look, fix: { female, voice: female ? r.pick(['f1', 'f2', 'f3']) : r.pick(['m1', 'm2', 'm3']) } }; }
  // Personal und Gäste drinnen
  function staff(q, room) {
    const type = room.shop || room.type, female = q.kind === 'dancer' ? true : Math.random() < .5, area = ['trailer', 'slum'].includes(room.area) ? 'redneck' : room.area || 'city', look = lookFor(area, female, q.kind === 'clerk' ? JOBS[type] : q.kind === 'guard' ? { shirt: '#17171c', pants: '#17171c', shades: true } : null);
    const n = spawnNPC(q.x, q.z, q.kind === 'guard' ? 'owner' : 'gast', { key: 'in', x: q.x, z: q.z }, look, { female, voice: female ? pick(['f1', 'f2', 'f3']) : pick(['m1', 'm2', 'm3']) }); n.name = q.name || (q.kind === 'clerk' ? { bar: 'Wirt', saloon: 'Wirt', diner: 'Bedienung', klinik: 'Schwester', bank: 'Schalter', police: 'Wache' }[type] || 'Verkäufer' : n.name); if (female && n.name === 'Verkäufer') n.name = 'Verkäuferin'; n.yaw = q.yaw; n.fixed = true; n.brave = q.kind === 'guard'; n.idle = q.idle || (q.kind === 'dancer' ? 'Dance_Loop' : q.kind === 'clerk' ? 'Idle_Loop' : pick(['Idle_Loop', 'Idle_Talking_Loop', 'Idle_FoldArms_Loop'])); if (q.sit) { n.sit = true; n.idle = 'Sitting_Idle_Loop'; } return n;
  }
  const describe = n => `${n.name} ${LINES[(n.name.length * 7 + n.name.charCodeAt(1)) % LINES.length]}.`;

  // ---------- Wege auf dem Gehsteig ----------
  function lane(p) { const [cx, cz] = chunk(p.x, p.z); let best = null, bd = 60; for (const [k, side] of [[0, 'z'], [1, 'z'], [0, 'x'], [1, 'x']]) for (const e of [.7, 8.3]) { const road = side === 'z' ? hasRoad(cx, cz + k, 'top') : hasRoad(cx + k, cz, 'left'); if (!road) continue; const c = ((side === 'z' ? cz : cx) + k) * 64 + e, d = Math.abs((side === 'z' ? p.z : p.x) - c); if (d < bd) { bd = d; best = { side, c }; } } return best; }
  const put = (l, p) => l.side === 'z' ? { x: p.x, z: l.c } : { x: l.c, z: p.z };
  function way(a, b) { const A = lane(a), B = lane(b); if (!A || !B) return null; const p = put(A, a), q = put(B, b), mid = []; if (A.side !== B.side) mid.push(A.side === 'z' ? { x: B.c, z: A.c } : { x: A.c, z: B.c }); else if (Math.abs(A.c - B.c) > 1) { const k = A.side === 'z' ? Math.round((p.x + q.x) / 128) * 64 + 8.3 : Math.round((p.z + q.z) / 128) * 64 + 8.3; mid.push(A.side === 'z' ? { x: k, z: A.c } : { x: A.c, z: k }, A.side === 'z' ? { x: k, z: B.c } : { x: B.c, z: k }); } return [p, ...mid, q, b]; }
  function doors(min, max) { const p = player.position, out = []; for (const c of world.chunks.values()) if (Math.abs(c.X + 32 - p.x) < max + 40 && Math.abs(c.Z + 32 - p.z) < max + 40) for (const t of c.things) if (t.type === 'door') { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d > min && d < max) out.push({ x: t.x, z: t.z, room: t.room, d }); } return out; }
  // Wohin geht man um diese Zeit?
  function goal(list, h, t) { const of = kinds => list.filter(d => kinds.includes(d.room.shop || d.room.type) && (HOME.includes(d.room.type) || isOpen(d.room.shop || d.room.type, t))); const plan = h < 5 ? [HOME] : h < 10 ? [WORK, FOOD] : h < 11.5 ? [WORK, ['supermarkt', 'apotheke', 'buch', 'mode', 'barber']] : h < 14 ? [FOOD, WORK] : h < 17 ? [['supermarkt', 'elektro', 'buch', 'mode', 'apotheke'], WORK] : h < 20 ? [HOME, ['supermarkt', 'diner'], HOME] : h < 23.5 ? [NIGHT, HOME, NIGHT] : [HOME, NIGHT]; for (const k of [pick(plan), ...plan, HOME]) { const l = of(k); if (l.length) return pick(l); } return list.length ? pick(list) : null; }
  let t = 0;
  function update(dt) {
    if ((t -= dt) > 0 || ctx.inside()) return; t = .25; const p = player.position, [cx, cz] = chunk(p.x, p.z), area = areaOf(cx, cz), time = S().time, { h } = when(time), s = siteAt(cx, cz), storm = ctx.storm() ? .4 : 1, want = Math.round((s ? 1 : .22) * ctx.max() * bustle(area, h) * storm * (.7 + D.bloom(districtAt(p)) / 160)), have = npcs.filter(n => !n.inside).length;
    if (have > want + 3) { const far = npcs.filter(n => free(n) && !n.tag && n.state !== 'fight' && n.obj.position.distanceTo(p) > 45); if (far.length) removeNPC(pick(far)); return; }
    if (have >= want) return; const list = doors(have < want * .5 ? 9 : 26, 72), grid = s?.grid;
    if (grid && list.length) {
      const from = goal(list, (h + 21) % 24, time) || pick(list), to = goal(list.filter(d => Math.hypot(d.x - from.x, d.z - from.z) > 18), h, time), z = gangOf(...chunk(from.x, from.z)); if (!to || npcs.some(n => Math.hypot(n.obj.position.x - from.x, n.obj.position.z - from.z) < 2)) return;
      let n; if (z && GANGS[z] && Math.random() < .4) n = under.ambient({ x: from.x, z: from.z }); else if (area === 'slum') n = under.ambient({ x: from.x, z: from.z }); else { const female = Math.random() < .5; n = spawnNPC(from.x, from.z, 'bewohner', null, lookFor(area, female, h < 10 && WORK.includes(to.room.type) ? JOBS[to.room.shop || to.room.type] : null), { female, voice: female ? pick(['f1', 'f2', 'f3']) : pick(['m1', 'm2', 'm3']) }); n.snob = ['villa', 'suburb'].includes(area) || area === 'city' && Math.random() < .35; n.brave = !n.snob && Math.random() < .5; }
      if (n && !n.gang) { n.path = way(from, to); n.to = to; n.drunk = h > 23 || h < 4; }
    } else { const a = rnd(0, 6.28), d = rnd(22, 70), q = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }, c = chunk(q.x, q.z), k = chunkKind(...c); if (!siteAt(...c) && Math.random() < .8 || ['berg'].includes(k) || world.inWater(q.x, q.z)) return; world.collide(q, .5); const ar = areaOf(...c); if (['village', 'redneck'].includes(ar) && !gangOf(...c)) { const female = Math.random() < .5, n = spawnNPC(q.x, q.z, 'bewohner', null, lookFor(ar, female), { female, voice: female ? pick(['f1', 'f2']) : pick(['m1', 'm2', 'm3']) }); n.brave = ar === 'redneck'; } else under.ambient(q); }
  }
  // folgt dem Weg; true = läuft gerade nach Plan
  function follow(n, dt) {
    if (!n.path?.length) return false; const p = n.obj.position, q = n.path[0], d = Math.hypot(q.x - p.x, q.z - p.z); if (d < (n.path.length > 1 ? .9 : 1.1)) { n.path.shift(); if (!n.path.length) { removeNPC(n); return true; } return true; }
    n.yaw = Math.atan2(q.x - p.x, q.z - p.z) + (n.drunk ? Math.sin(n.phase + S().time * 1.7) * .5 : 0); n.speed = n.pace2 ||= rnd(1.25, 1.85); if (n.lastD !== undefined && d > n.lastD - .002) { n.stuck = (n.stuck || 0) + dt; if (n.stuck > 1.2) { n.stuck = 0; n.dodge = 1.1; n.side = Math.random() < .5 ? 1.35 : -1.35; } } n.lastD = d; if (n.dodge > 0) { n.dodge -= dt; n.yaw += n.side; n.lastD = undefined; } return true;
  }
  return { update, follow, staff, resident, describe, doors, lookFor };
}
