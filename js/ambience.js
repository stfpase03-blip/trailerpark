// Klangkulisse: Motoren, Reifen, Schritte und alles, was im Park so Geräusche macht
import { play, loop, listener } from './audio.js';
import { CHUNK } from './world.js';
import { hasRoad } from './zones.js';
import { areaOf } from './layout.js';
import { when } from './calendar.js';
import { rnd, pick, seeded, clamp } from './util.js';

export function makeAmbience({ player, world, life, P, state, npcs }) {
  const L = (name, o) => loop(name, o);
  const car = [L('car_idle', { bus: 'sfx' }), L('car_drive', { bus: 'sfx' })], moped = [L('moped_idle', { bus: 'sfx' }), L('moped_drive', { bus: 'sfx' })];
  const biker = L('moped_drive', { spatial: true, ref: 4 }), tyres = L('gravel_tires', { bus: 'sfx' });
  const wind = L('wind'), night = L('crickets'), rain = L('rain');
  const fire = L('campfire', { spatial: true, ref: 3 }), tv = L('tv', { spatial: true, ref: 2.5 });
  const city = L('city'), club = L('club', { spatial: true, ref: 5 }); let bellH = -1, work = 4, horn = 9;
  let chirp = 3, dog = 6, roof = 9, engineT = 0, last = -1, lastYaw = 0;

  function surface(p) {
    if (world.inWater(p.x, p.z)) return 'water';
    const room = world.roomAt(p.x, p.z);
    if (room) return ['trailer', 'eigen', 'wohnung', 'saloon', 'bar', 'kirche', 'rathaus'].includes(room.type) ? 'wood' : 'asphalt';
    const cx = Math.floor(p.x / CHUNK), cz = Math.floor(p.z / CHUNK);
    if ((p.x - cx * CHUNK < 9 && hasRoad(cx, cz, 'left')) || (p.z - cz * CHUNK < 9 && hasRoad(cx, cz, 'top'))) return 'asphalt';
    const k = world.chunks.get(cx + ',' + cz)?.kind;
    return ['junk', 'slum', 'farm', 'playground', 'schrott', 'party'].includes(k) ? 'gravel' : ['market', 'police', 'baumarkt', 'tanke', 'mode', 'barber', 'hq', 'downtown', 'cityblock', 'cityshops', 'mainstreet', 'rathaus', 'casino', 'strip', 'klinik', 'blocks', 'industrie', 'diner'].includes(k) ? 'asphalt' : 'grass';
  }
  function footstep(p, vol, at) {
    const f = surface(p);
    play(f === 'water' ? 'splash' : f + '_step', { at, vol: vol * rnd(0.85, 1.15), rate: rnd(0.9, 1.1) });
  }
  // Schritte genau dann, wenn in der Laufbewegung ein Fuß aufsetzt (zweimal pro Durchlauf)
  function steps() {
    const a = player.userData.base, clip = a?.getClip();
    if (!clip || !/Walk|Jog|Sprint/.test(clip.name) || P.air || P.ride || P.car || P.sit) { last = -1; return; }
    const half = Math.floor(a.time / clip.duration * 2);
    if (half !== last && last >= 0) footstep(player.position, /Sprint/.test(clip.name) ? 0.7 : /Jog/.test(clip.name) ? 0.55 : 0.4);
    last = half;
  }
  function engines(dt) {
    const on = P.car || P.ride, speed = P.roll || 0, k = clamp(speed / (P.car ? 21 : 15), 0, 1);
    engineT = on ? engineT + dt : 0;
    const fade = clamp((engineT - 0.5) * 2, 0, 1); // erst nach dem Anlassen
    for (const [set, mine] of [[car, !!P.car], [moped, !!P.ride && !P.car]]) {
      const v = mine ? fade : 0;
      set[0].set(v * 0.3 * Math.max(0, 1 - k * 2.2), 0.92 + k * 0.3);
      set[1].set(v * Math.min(1, k * 2.2) * 0.34, 0.82 + k * 0.42); // nicht zu hoch drehen, sonst kreischt es
    }
    const s = surface(player.position);
    tyres.set(on && s === 'gravel' ? k * 0.2 : 0, 0.85 + k * 0.3);
    let near = null, nd = 40;
    for (const n of npcs) if (n.ride) { const d = n.obj.position.distanceTo(player.position); if (d < nd) { nd = d; near = n.obj.position; } }
    biker.set(near ? 0.4 : 0, 1.05, near);
  }
  // nächstes Ding einer Sorte
  function nearest(list, range) {
    const p = player.position;
    let best = null, bd = range;
    for (const t of list) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = t; } }
    return best;
  }
  const around = (min, max, y) => { const a = rnd(0, 6.28), d = rnd(min, max), p = player.position; return { x: p.x + Math.cos(a) * d, y, z: p.z + Math.sin(a) * d }; };

  return {
    surface, footstep,
    silence() { for (const l of [...car, ...moped, tyres]) l.set(0); },
    update(dt, { day, storm, yaw }) {
      const p = player.position, evening = day > 0.72 || day < 0.22;
      listener(p.x, p.z, yaw); steps(); engines(dt);
      const things = [], rooms = [];
      for (const c of world.near(p.x, p.z)) { things.push(...c.things); rooms.push(...c.rooms || []); }
      wind.set(storm ? 0.6 : 0.09, storm ? 1.2 : 1); night.set(evening ? 0.3 : 0); rain.set(storm ? 0.6 : 0);
      // Jeder Ort klingt anders: Stadtrauschen, Bässe aus dem Club, Glocke im Dorf, Maschinen im Hafen, Kühe auf dem Hof
      const kinds = [...world.near(p.x, p.z)].map(c => c.kind), area = areaOf(Math.floor(p.x / CHUNK), Math.floor(p.z / CHUNK)), { h } = when(state().time), town = area === 'city' ? 1 : ['slum', 'suburb'].includes(area) ? .35 : 0;
      city.set(town * (h > 6 && h < 22 ? .5 : .22), 1);
      const party = h > 19 || h < 4 ? nearest(rooms.filter(m => ['strip', 'bar', 'casino'].includes(m.shop)).map(m => ({ x: m.cx, z: m.cz, m })), 45) : null; club.set(party ? .8 : 0, 1, party, party && world.inside?.room === party.m ? 1 : .16);
      if (kinds.includes('kirche') && Math.floor(h) !== bellH) { const c = [...world.near(p.x, p.z)].find(c => c.kind === 'kirche'); if (bellH >= 0) for (let i = 0; i < Math.min(4, (Math.floor(h) + 11) % 12 + 1); i++) play('bell', { at: { x: c.X + 34, y: 12, z: c.Z + 30 }, delay: i * 2, range: 160, ref: 26, bus: 'amb' }); } bellH = Math.floor(h);
      if ((work -= dt) <= 0) { work = rnd(1.6, 4); if (h > 6 && h < 19) { if (kinds.includes('industrie')) play(pick(['press', 'press', 'metal', 'chain']), { at: around(14, 40, 3), vol: .7, range: 70, ref: 10, bus: 'amb' }); else if (kinds.includes('saegewerk')) play(pick(['saw', 'saw', 'chop', 'plank']), { at: around(10, 30, 1), vol: .6, range: 60, ref: 9, bus: 'amb' }); else if (kinds.includes('bauland')) play('hammer', { at: around(20, 45, 1), vol: .4, range: 60, ref: 8, bus: 'amb' }); } }
      if ((horn -= dt) <= 0) { horn = rnd(9, 26); if (town === 1) play(Math.random() < .2 ? 'police_siren' : 'car_horn', { at: around(45, 90, 1), vol: .3, range: 110, ref: 14, bus: 'amb' }); }
      const f = nearest(things.filter(t => t.type === 'fire'), 16); fire.set(f ? 0.9 : 0, 1, f);
      // Radio oder Fernseher: je Wohnwagen fest, von draußen dumpf
      const homes = rooms.filter(m => !m.own).map(m => ({ x: (m.box[0] + m.box[2]) / 2, z: (m.box[1] + m.box[3]) / 2, m }));
      const inside = world.roomAt(p.x, p.z);
      const box = nearest(homes.filter(h => { const r = seeded(Math.round(h.x) + 5, Math.round(h.z))(); return r >= 0.22 && r < 0.45; }), 18);
      tv.set(box ? 0.2 : 0, 1, box, box && inside === box.m ? 1 : 0.12);
      if ((dog -= dt) <= 0) { dog = rnd(7, 20); play('dog_bark', { at: around(30, 70, 0.5), range: 90, ref: 12, rate: rnd(0.85, 1.15), bus: 'amb' }); }
      if ((roof -= dt) <= 0) {
        roof = storm ? rnd(2, 5) : rnd(9, 24);
        const h = nearest(homes, 28); if (h) play('tin_roof', { at: { ...h, y: 3 }, vol: storm ? 1 : 0.45, bus: 'amb', rate: rnd(0.85, 1.1) });
      }
      if ((chirp -= dt) <= 0) {
        chirp = rnd(2.5, 9);
        if (storm) play('thunder', { vol: 0.7, bus: 'amb' });
        else if (!evening) play(pick(['bird', 'bird', 'bird', 'crow']), { at: around(8, 28, 6), vol: 0.5, ref: 7, bus: 'amb' });
        const a = life.list.find(a => a.obj.position.distanceTo(p) < 16 && Math.random() < 0.25);
        if (a && !['horse', 'donkey'].includes(a.kind)) play(a.kind === 'bird' ? 'flap' : a.kind === 'dog' ? 'dog_bark' : a.kind === 'cat' ? 'cat_meow' : 'cow', { at: a.obj.position, vol: 0.8 });
      }
    },
  };
}
