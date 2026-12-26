// Wild in Wald und Gebirge: Spuren lesen, anpirschen, schießen. Mit Jagdschein oder als Wilderer
import * as THREE from 'three';
import { makeAnimal } from './models.js';
import { chunkKind, siteAt, near, river, lake } from './layout.js';
import { height } from './terrain.js';
import { play } from './audio.js';
import { pick, rnd } from './util.js';
// v: Tempo auf der Flucht, w: Gewicht der Häufigkeit, hp, loot, angry: greift an
const GAME = { deer: { n: 'Reh', v: 9, hp: 40, loot: { wild: 2, fell: 1 }, s: .5, w: 5 }, stag: { n: 'Hirsch', v: 9.5, hp: 70, loot: { wild: 3, fell: 1, geweih: 1 }, s: .55, w: 3 }, fox: { n: 'Fuchs', v: 8, hp: 22, loot: { fell: 1 }, s: .32, w: 3 }, wolf: { n: 'Wolf', v: 7.2, hp: 60, loot: { fell: 2 }, s: .42, w: 2, angry: true } };
export function makeHunt(ctx) {
  const { scene, player, P, toast } = ctx, S = () => ctx.state(), herd = [], tracks = [], g = new THREE.CircleGeometry(.09, 6).rotateX(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ color: '#4a3522', transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const wildAt = (x, z) => { const a = Math.floor(x / 64), b = Math.floor(z / 64); return !siteAt(a, b) && ['forest', 'berg', 'wild'].includes(chunkKind(a, b)) && near(x, z).d > 14 && !(river(x, z)?.d < 11) && !(lake(x, z)?.d < 4); };
  const kinds = ctx.has.filter(k => GAME[k]);
  function spawn() {
    const p = player.position, a = rnd(0, 6.28), d = rnd(45, 85), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (!wildAt(x, z) || !kinds.length) return; const bag = kinds.flatMap(k => Array(GAME[k].w).fill(k)), kind = pick(chunkKind(Math.floor(x / 64), Math.floor(z / 64)) === 'berg' ? [...bag, ...bag.filter(k => k === 'wolf' || k === 'stag')] : bag), G = GAME[kind], n = kind === 'deer' ? 1 + (Math.random() * 3 | 0) : 1;
    for (let i = 0; i < n; i++) { const obj = makeAnimal(kind); obj.scale.setScalar(ctx.scale?.[kind] || 1); obj.position.set(x + rnd(-4, 4), 0, z + rnd(-4, 4)); scene.add(obj); herd.push({ obj, kind, G, role: 'tier', name: G.n, hp: G.hp, state: 'eat', t: rnd(2, 6), yaw: rnd(0, 6.28), sp: 0, step: 0 }); }
    // Fährte vom Tier in deine Richtung
    const h = herd[herd.length - 1], q = h.obj.position; let tx = q.x, tz = q.z, ya = Math.atan2(p.x - q.x, p.z - q.z); for (let i = 0; i < 26 && tracks.length < 90; i++) { ya += rnd(-.25, .25); tx += Math.sin(ya) * 1.5; tz += Math.cos(ya) * 1.5; if (!wildAt(tx, tz)) continue; const m = new THREE.Mesh(g, mat); m.position.set(tx + (i % 2 ? .16 : -.16), height(tx, tz) + .04, tz); m.scale.setScalar(1.2); scene.add(m); tracks.push({ m, life: 150 }); }
  }
  const drop = a => { scene.remove(a.obj); a.obj.userData.free(); herd.splice(herd.indexOf(a), 1); };
  let t = 0;
  function update(dt) {
    const p = player.position; if ((t -= dt) < 0) { t = 1.6; if (herd.length < 5 && !ctx.inside() && wildAt(p.x, p.z)) spawn(); for (let i = tracks.length - 1; i >= 0; i--) if ((tracks[i].life -= 1.6) < 0 || tracks[i].m.position.distanceTo(p) > 130) { scene.remove(tracks[i].m); tracks.splice(i, 1); } }
    for (const a of [...herd]) {
      const q = a.obj.position, d = Math.hypot(q.x - p.x, q.z - p.z), loud = P.car || P.ride ? 60 : P.speed > 5 ? 26 : P.speed > 2 ? 15 : 8; if (d > 135 || a.gone && (a.gone -= dt) < 0) { drop(a); continue; }
      a.t -= dt; if (a.state !== 'dead') { if (a.G.angry && d < 16 && a.state !== 'flee' && !P.car) { a.state = 'hunt'; } else if (d < loud && a.state !== 'flee' && a.state !== 'hunt') { a.state = 'flee'; a.t = rnd(5, 9); a.yaw = Math.atan2(q.x - p.x, q.z - p.z) + rnd(-.5, .5); }
        if (a.state === 'hunt') { a.yaw = Math.atan2(p.x - q.x, p.z - q.z); a.sp = d > 1.7 ? a.G.v * .8 : 0; if (d < 1.9 && (a.bite = (a.bite || 0) - dt) < 0) { a.bite = 1.3; ctx.hurt(rnd(6, 12)); play('dog_bark', { at: q }); } if (d > 34) a.state = 'eat'; } else if (a.state === 'flee') { a.sp = a.G.v; if (a.t < 0) { a.state = 'walk'; a.t = 3; } } else if (a.t < 0) { a.state = a.state === 'eat' ? 'walk' : 'eat'; a.t = rnd(3, 9); a.yaw += rnd(-1.6, 1.6); a.sp = a.state === 'walk' ? 1.1 : 0; }
        if (a.sp) { const nx = q.x + Math.sin(a.yaw) * a.sp * dt, nz = q.z + Math.cos(a.yaw) * a.sp * dt; if (wildAt(nx, nz) || a.state === 'hunt') { q.x = nx; q.z = nz; } else a.yaw += 1.2; } }
      q.y = height(q.x, q.z); a.obj.rotation.y += Math.atan2(Math.sin(a.yaw - a.obj.rotation.y), Math.cos(a.yaw - a.obj.rotation.y)) * Math.min(1, dt * 7); a.obj.visible = d < 110;
      if (a.state === 'dead') { if (!a.fallen) { a.fall = (a.fall || 0) + dt; a.obj.userData.pose('Death', a.fall < .75 ? dt : 0, 1); if (a.fall > .75) a.fallen = true; } } else a.obj.userData.pose(a.sp > 4 ? 'Gallop' : a.sp > 0 ? 'Walk' : a.state === 'eat' ? 'Eating' : 'Idle', dt);
    }
  }
  function hit(a, dmg) { a.hp -= dmg; if (a.hp > 0) { a.state = a.G.angry ? 'hunt' : 'flee'; a.t = 9; return; } a.state = 'dead'; a.sp = 0; a.obj.userData.reset?.(); a.gone = 90; toast(`🎯 ${a.G.n} erlegt. Geh hin und nimm es aus.`); ctx.xp(15); if (!S().license && Math.random() < .4) { ctx.ranger(); } }
  function skin(a) { const s = S(); P.action = 'PickUp_Table'; P.use = 1.2; play('knife', { vol: .5 }); for (const [k, n] of Object.entries(a.G.loot)) s.goods[k] = (s.goods[k] || 0) + n; s.stats.game = (s.stats.game || 0) + 1; toast(`🥩 ${a.G.n}: ${Object.entries(a.G.loot).map(([k, n]) => `${n}× ${ctx.goods[k].n}`).join(', ')}`); drop(a); ctx.save(); }
  return { herd, update, hit, skin, nearest: p => herd.find(a => a.state === 'dead' && Math.hypot(a.obj.position.x - p.x, a.obj.position.z - p.z) < 2.4), clear: () => { for (const a of [...herd]) drop(a); } };
}
