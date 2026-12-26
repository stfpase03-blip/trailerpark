// Regen, Schnee, Gewitter und Nebel rund um die Kamera; Boden wird nass oder weiß
import * as THREE from 'three';
import { weatherAt, seasonOf } from './calendar.js';
import { uSnow, uAutumn, uWet } from './world.js';
import { season } from './nature.js';
import { play } from './audio.js';
export function makeWeather(scene) {
  const N = 900, line = new Float32Array(N * 6), dots = new Float32Array(N * 3), seed = Array.from({ length: N }, () => [Math.random() * 44 - 22, Math.random() * 20, Math.random() * 44 - 22, .7 + Math.random() * .6]);
  const make = (Cls, a, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const o = new Cls(g, m); o.frustumCulled = false; o.visible = false; scene.add(o); return o; };
  const rain = make(THREE.LineSegments, line, new THREE.LineBasicMaterial({ color: '#cfe4ff', transparent: true, opacity: .42 })), snow = make(THREE.Points, dots, new THREE.PointsMaterial({ color: '#ffffff', size: .13, transparent: true, opacity: .9 }));
  let kind = 'klar', mood = { grey: 0, fog: 0, wet: 0, white: 0 }, t = 0, bolt = 0, first = true, last = 0;
  function update(dt, time, cam, inside) {
    if (Math.abs(time - last) > 45) first = true; last = time; // nach dem Schlafen sofort das neue Wetter
    kind = globalThis.__weather || weatherAt(time); const s = seasonOf(time), go = (k, v, sp) => mood[k] += (v - mood[k]) * (first ? 1 : Math.min(1, dt * sp)); const wet = kind === 'regen' || kind === 'sturm';
    go('grey', { klar: 0, wolkig: .4, regen: .75, sturm: .95, nebel: .7, schnee: .6 }[kind], .4); go('fog', kind === 'nebel' ? 1 : wet || kind === 'schnee' ? .35 : 0, .4); go('wet', wet ? 1 : 0, wet ? .15 : .03); go('white', kind === 'schnee' ? 1 : s === 0 ? .55 : 0, .06); uSnow.value = mood.white; uWet.value = mood.wet; uAutumn.value += ((s === 3 ? 1 : 0) - uAutumn.value) * (first ? 1 : Math.min(1, dt * .5)); first = false; season();
    t += dt; rain.visible = wet && !inside; snow.visible = kind === 'schnee' && !inside; const wind = kind === 'sturm' ? .35 : .08;
    if (rain.visible) { for (let i = 0; i < N; i++) { const q = seed[i], y = ((q[1] - t * 17 * q[3]) % 20 + 20) % 20 - 8, x = cam.x + q[0] - y * wind, z = cam.z + q[2]; line.set([x, cam.y + y, z, x + wind * .7, cam.y + y - .65, z], i * 6); } rain.geometry.attributes.position.needsUpdate = true; }
    if (snow.visible) { for (let i = 0; i < N; i++) { const q = seed[i], y = ((q[1] - t * 1.7 * q[3]) % 20 + 20) % 20 - 8; dots.set([cam.x + q[0] + Math.sin(t * q[3] + i) * .7, cam.y + y, cam.z + q[2] + Math.cos(t * .7 + i) * .5], i * 3); } snow.geometry.attributes.position.needsUpdate = true; }
    bolt = Math.max(0, bolt - dt * 4); if (kind === 'sturm' && Math.random() < dt * .09) { bolt = 1; play('thunder', { vol: .7, delay: .4 + Math.random() * 1.5, bus: 'amb' }); }
  }
  return { update, mood, get kind() { return kind; }, get storm() { return kind === 'sturm'; }, get rain() { return kind === 'regen' || kind === 'sturm'; }, get bolt() { return bolt; } };
}
