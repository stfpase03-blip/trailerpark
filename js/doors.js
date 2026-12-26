// Türen und Treppen ohne Knopf: Wer darauf zuläuft, ist drin. Wer daran vorbeiläuft, nicht
export function makeDoors(ctx) {
  const { world, inside, player } = ctx;
  let cool = 0, spent = null, stair = null, armed = true, liftArmed = true;
  const near = p => { const out = []; for (const c of world.near(p.x, p.z)) for (const t of c.things) if (t.type === 'door' && Math.abs(t.x - p.x) < 14 && Math.abs(t.z - p.z) < 14) out.push(t.room); return out; };
  // So nah kommt man wirklich an die Tür: Stufen, Vordächer und Sockel sind verschieden tief
  const reach = new WeakMap();
  function stop(room) {
    let v = reach.get(room); if (v !== undefined) return v; const d = inside.doorOf(room), nx = Math.sin(d.yaw), nz = Math.cos(d.yaw), q = { x: 0, y: 0, z: 0 };
    for (v = 4; v > .5; v -= .1) { q.x = d.wall.x + nx * (v - .1); q.z = d.wall.z + nz * (v - .1); const x = q.x, z = q.z; world.collide(q, .45); if (Math.hypot(q.x - x, q.z - z) > .03) break; }
    reach.set(room, v); return v;
  }
  // dir: Richtung, in die die Figur laufen will (null, wenn sie steht)
  function update(dt, dir) {
    cool -= dt; const p = player.position;
    if (!inside.now) {
      stair = null; let ahead = null;
      for (const room of near(p)) {
        const a = inside.atDoor(room, p), into = dir ? -(dir.x * a.nx + dir.z * a.nz) : 0;
        // verschlossene Tür: erst wieder rütteln, wenn man weg war
        if (spent === room && (a.s > stop(room) + 1 || Math.abs(a.lat) > 1.4)) spent = null;
        const at = Math.max(.6, stop(room));
        if (into < .45 || a.s < -.4 || a.s > at + 1.8 || Math.abs(a.lat) > .9 + Math.max(0, a.s - at) * .25) continue;
        if (ctx.riding()) continue;
        const why = ctx.locked(room);
        if (a.s < at + .3 && cool <= 0) {
          if (ctx.knock(room)) { cool = 1.5; return; }
          if (why) { if (spent !== room) { spent = room; inside.rattle(room); ctx.toast(why); } return; }
          cool = .8; inside.enter(room); return;
        }
        if (!why && cool <= 0) ahead = room;
      }
      inside.peek(ahead); return;
    }
    inside.peek(null);
    const { room, floor, things } = inside.now;
    // hinaus
    if (!floor) {
      const a = inside.atDoor(room, p), out = dir ? dir.x * a.nx + dir.z * a.nz : 0;
      if (cool <= 0 && out > .45 && a.s > -.75 && Math.abs(a.lat) < .75) { cool = .8; inside.leave(); return; }
    }
    // Aufzug: nur hier wird die Etage gewählt
    const lift = things.find(t => t.type === 'stairs' && t.lift);
    if (lift) { const d = Math.hypot(lift.x - p.x, lift.z - p.z); if (d > 1.3) liftArmed = true; else if (d < .7 && liftArmed && dir) { liftArmed = false; ctx.lift(lift); } return; }
    // Treppe: auf der Bahn läuft man sichtbar hoch oder runter, oben kommt das nächste Stockwerk
    let on = null;
    for (const t of things) if (t.type === 'stairs') {
      const dx = t.b.x - t.a.x, dz = t.b.z - t.a.z, l = Math.hypot(dx, dz), k = ((p.x - t.a.x) * dx + (p.z - t.a.z) * dz) / l, side = Math.abs((p.x - t.a.x) * dz - (p.z - t.a.z) * dx) / l;
      if (side < .5 && k > -.15 && k < l + .4) on = { t, k: k / l, into: dir ? (dir.x * dx + dir.z * dz) / l : 0 };
    }
    if (!on) { stair = null; if (things.every(t => t.type !== 'stairs' || Math.hypot(t.a.x - p.x, t.a.z - p.z) > .9)) armed = true; return; }
    if (stair !== on.t) { if (!armed || on.k > .35) return; stair = on.t; }
    if (on.k > .72 && on.into > .3 && cool <= 0) {
      cool = .8; armed = false; stair = null; const next = floor + (on.t.up ? 1 : -1), dx = on.t.b.x - on.t.a.x, dz = on.t.b.z - on.t.a.z, l = Math.hypot(dx, dz);
      // oben angekommen steht man neben dem Treppenkopf, mit dem Rücken zur Bahn
      inside.toFloor(next, { x: on.t.a.x - dx / l * .75, z: on.t.a.z - dz / l * .75 });
    }
  }
  // Höhe auf der Treppe
  const lift = () => { if (!stair || !inside.now) return 0; const t = stair, dx = t.b.x - t.a.x, dz = t.b.z - t.a.z, l2 = dx * dx + dz * dz, k = Math.max(0, Math.min(1, ((player.position.x - t.a.x) * dx + (player.position.z - t.a.z) * dz) / l2)); return t.up ? k * 1.5 : -k * .8; };
  return { update, stop, lift, reset: () => { cool = .8; stair = null; } };
}
