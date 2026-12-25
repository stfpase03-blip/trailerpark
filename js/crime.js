// Einbrechen: Bewohner zu Hause, Zeugen, Schläge oder Polizei
import { pick, seeded } from './util.js';

export function makeCrime(ctx) {
  const { npcs, player, world, say, toast } = ctx;
  let t = 0, warned = 0;
  const roomKey = m => Math.round(m.box[0]) + ',' + Math.round(m.box[1]);
  const roomOf = o => world.roomAt(o.x, o.z);

  // Weg durch die Tür statt gegen die Wand
  function route(from, to) {
    const a = roomOf(from), b = roomOf(to);
    if (a === b) return to;
    const d = (a || b).door, inner = { x: d.x - d.dx * 0.9, z: d.z - d.dz * 0.9 }, outer = { x: d.x + d.dx * 1.3, z: d.z + d.dz * 1.3 };
    const first = a ? inner : outer, second = a ? outer : inner;
    const lateral = Math.abs((from.x - d.x) * d.dz - (from.z - d.z) * d.dx);
    return lateral < 0.45 && Math.hypot(from.x - d.x, from.z - d.z) < 2 ? second : first;
  }

  function witness() {
    const p = player.position, mine = roomOf(p);
    return npcs.find(n => {
      if (n.ko || (n.role !== 'owner' && n.role !== 'bewohner')) return false;
      const q = n.obj.position, d = q.distanceTo(p), his = roomOf(q);
      if (mine) return his === mine || (d < 6 && Math.hypot(q.x - mine.door.x, q.z - mine.door.z) < 4.5);
      return !his && d < 10;
    });
  }
  function react(n) {
    n.consume = null;
    if (Math.random() < 0.55) { n.state = 'fight'; n.target = ctx.P; say(n.obj, pick(['Finger weg von meinem Zeug!', 'DIEB! Jetzt knallt es!', 'Ich brech dir die Finger!'])); }
    else { n.state = 'call'; n.t = 6; n.idle = 'Idle_TalkingPhone_Loop'; say(n.obj, 'Ich ruf die Bullen!'); toast('📱 Jemand ruft die Polizei. Hau ihn um oder hau ab!'); }
  }

  return {
    route,
    // nach jedem Klau aufrufen
    steal() {
      const n = witness();
      if (n) react(n); else toast('Keiner hat was gesehen.');
    },
    update(dt) {
      t -= dt; if (t > 0) return; t = 0.4;
      const p = player.position;
      for (const c of world.near(p.x, p.z)) for (const m of c.rooms || []) {
        if (m.own) continue;
        const key = roomKey(m), x = (m.box[0] + m.box[2]) / 2, z = (m.box[1] + m.box[3]) / 2;
        // Gut die Hälfte ist zu Hause
        if (Math.hypot(x - p.x, z - p.z) > 38 || npcs.some(n => n.home === key) || seeded(Math.round(x), Math.round(z))() > 0.55) continue;
        const n = ctx.spawnNPC(x + 1.2, z, 'owner'); n.home = key; n.brave = true; n.idle = pick(['Idle_Loop', 'Idle_FoldArms_Loop', 'Idle_TalkingPhone_Loop']);
      }
      const mine = roomOf(p);
      const owner = mine && npcs.find(n => n.role === 'owner' && !n.ko && n.state === 'idle' && roomOf(n.obj.position) === mine);
      if (!owner) { warned = 0; return; }
      if (!warned) say(owner.obj, pick(['Ey! Raus aus meiner Bude!', 'Hast du geklingelt?! Raus!', 'Verschwinde, sofort!']));
      warned += 0.4;
      if (warned > 4.5) { warned = 0; react(owner); }
    },
  };
}
