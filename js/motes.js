// Kleines Leben in der Luft: Rauch, Vögel, Motten um Laternen, fallendes Laub, Staub im Zimmer
import * as THREE from 'three';
import { wind, gust } from './wind.js';
import { play } from './audio.js';

function points(scene, n, { size, color, opacity = 1, soft = 1 }) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), a = new Float32Array(n * 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('info', new THREE.BufferAttribute(a, 2));
  const U = { uColor: { value: new THREE.Color(color) }, uScale: { value: 400 }, uOpacity: { value: opacity } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 info; uniform float uScale; varying float vA; void main(){ vA = info.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = ${size.toFixed(3)} * info.x * uScale / max(-p.z, 0.3); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float k = 1.0 - smoothstep(${(1 - soft).toFixed(2)}, 1.0, d); if (k * vA < 0.01) discard; gl_FragColor = vec4(uColor, k * vA * uOpacity); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 3; scene.add(o);
  return { o, U, set(i, x, y, z, s, alpha) { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; a[i * 2] = s; a[i * 2 + 1] = alpha; }, done() { g.attributes.position.needsUpdate = true; g.attributes.info.needsUpdate = true; } };
}
const frac = v => v - Math.floor(v), h = (i, k) => frac(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);

export function makeMotes(scene, world) {
  const smoke = points(scene, 96, { size: 1, color: '#b8bcc4', opacity: .34 });
  const moths = points(scene, 24, { size: .06, color: '#ffe8b0', soft: .6 });
  const leaves = points(scene, 70, { size: .09, color: '#8a9a3a', soft: .15 });
  const dust = points(scene, 110, { size: .022, color: '#fff2d8', opacity: .7 });
  // Vögel: zwei Flügel, die schlagen
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .1, -.55, 0, -.06, 0, 0, -.1, 0, 0, .1, 0, 0, -.1, .55, 0, -.06], 3));
  const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: '#23262c', side: THREE.DoubleSide }), 14); birds.frustumCulled = false; scene.add(birds);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
  let t = 0, list = [], look = 0;

  // Aufgewirbeltes: Halme, Blätter, Staub. Fliegt, fällt, treibt mit dem Wind
  const N = 140, chaff = [points(scene, N, { size: .07, color: '#d9bd6a', soft: .1 }), points(scene, N, { size: .08, color: '#6f9a3a', soft: .1 }), points(scene, 60, { size: .7, color: '#b9a582', opacity: .38 })];
  const parts = chaff.map((p, k) => Array.from({ length: k === 2 ? 60 : N }, () => ({ life: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, floor: 0, max: 1 }))), next = [0, 0, 0];
  function burst(kind, x, y, z, vx, vz, n = 1) {
    for (let i = 0; i < n; i++) {
      const list_ = parts[kind], p = list_[next[kind] = (next[kind] + 1) % list_.length], dust = kind === 2;
      p.max = p.life = dust ? .8 + Math.random() * .5 : 1 + Math.random() * 1.2; p.floor = y;
      p.x = x + (Math.random() - .5) * 1.4; p.z = z + (Math.random() - .5) * 1.4; p.y = y + (dust ? .25 : .4 + Math.random() * .7);
      p.vx = vx * (dust ? .08 : .25) + (Math.random() - .5) * 2.4; p.vz = vz * (dust ? .08 : .25) + (Math.random() - .5) * 2.4; p.vy = dust ? .4 + Math.random() * .4 : 1.2 + Math.random() * 2.4;
    }
  }
  function flyChaff(dt) {
    for (let k = 0; k < 3; k++) {
      const dust = k === 2;
      parts[k].forEach((p, i) => {
        if (p.life <= 0) { chaff[k].set(i, 0, -99, 0, 0, 0); return; }
        p.life -= dt; const push = 1 + gust(p.x, p.z);
        p.vx += (wind.x * wind.s * 2.2 * push - p.vx) * dt * 1.1; p.vz += (wind.z * wind.s * 2.2 * push - p.vz) * dt * 1.1; p.vy -= (dust ? .5 : 6) * dt; p.vy = Math.max(p.vy, dust ? -.1 : -1.3);
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor + .03) { p.y = p.floor + .03; p.vx *= .9; p.vz *= .9; }
        const age = 1 - p.life / p.max; chaff[k].set(i, p.x + Math.sin(p.life * 9 + i) * .06, p.y, p.z + Math.cos(p.life * 8 + i) * .06, dust ? .6 + age * 1.6 : 1, Math.min(1, p.life * 3) * (dust ? 1 - age : 1));
      });
      chaff[k].done();
    }
  }

  // Vögel am Boden: picken herum und fliegen auf, wenn man ihnen zu nahe kommt
  const SIT = 12, sitting = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: '#3a332c', side: THREE.DoubleSide }), SIT); sitting.frustumCulled = false; scene.add(sitting);
  const flock = Array.from({ length: SIT }, () => ({ x: 0, y: 0, z: 0, state: 0, t: Math.random() * 3, vx: 0, vy: 0, vz: 0, yaw: 0 }));
  function perch(dt, at, threats, ground, ok) {
    flock.forEach((b, i) => {
      if (b.state === 0) { // neu landen: in kleinen Gruppen, nie direkt vor den Füßen
        if ((b.t -= dt) <= 0) { b.t = .5; const lead = flock[i - i % 4], own = lead === b || lead.state !== 1, a = Math.random() * 6.28, d = 18 + Math.random() * 22, x = own ? at.x + Math.cos(a) * d : lead.x + (Math.random() - .5) * 2.4, z = own ? at.z + Math.sin(a) * d : lead.z + (Math.random() - .5) * 2.4; if (ok(x, z)) { b.x = x; b.z = z; b.y = ground(x, z) + .08; b.state = 1; b.yaw = Math.random() * 6.28; } }
        P.set(0, -99, 0);
      } else if (b.state === 1) {
        const scare = threats.find(q => Math.hypot(q.x - b.x, q.z - b.z) < q.r);
        if (scare) { const a = Math.atan2(b.z - scare.z, b.x - scare.x) + (Math.random() - .5); b.state = 2; b.t = 3.5; b.vx = Math.cos(a) * 6; b.vz = Math.sin(a) * 6; b.vy = 4 + Math.random() * 2; b.yaw = Math.atan2(b.vx, b.vz); if (i % 4 === 0) play('flap', { vol: .5 }); }
        else if (Math.hypot(b.x - at.x, b.z - at.z) > 55) { b.state = 0; b.t = 1; }
        else if ((b.t -= dt) <= 0) { b.t = .4 + Math.random() * 1.6; b.yaw += (Math.random() - .5) * 2.4; const x = b.x + Math.sin(b.yaw) * .25, z = b.z + Math.cos(b.yaw) * .25; if (ok(x, z)) { b.x = x; b.z = z; b.y = ground(x, z) + .08; } }
        P.set(b.x, b.y + (b.t < .15 ? -.03 : 0), b.z);
      } else {
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy += dt * 1.2; if ((b.t -= dt) <= 0) { b.state = 0; b.t = 4 + Math.random() * 6; }
        P.set(b.x, b.y, b.z);
      }
      const flap = b.state === 2 ? Math.abs(Math.sin(t * 17 + i)) : .12;
      sitting.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(0, b.yaw, 0)), S.set(.18 + flap * .32, 1, .8)));
    });
    sitting.instanceMatrix.needsUpdate = true;
  }

  return {
    burst,
    ground(dt, at, threats, ground, ok, visible) { sitting.visible = visible; if (visible) perch(dt, at, threats, ground, ok); flyChaff(dt); chaff.forEach(c => c.o.visible = visible); },
    update(dt, { at, clock, indoors, night, autumn, rain, snow, lamps, height, scale }) {
      t = clock;
      for (const p of [smoke, moths, leaves, dust, ...chaff]) p.U.uScale.value = scale;
      const out = !indoors;
      smoke.o.visible = leaves.o.visible = out; moths.o.visible = out && night > .5 && !rain; birds.visible = out && night < .3 && !rain; dust.o.visible = !!indoors && night < .6;
      if (out) {
        if ((look -= dt) < 0) { look = 1; list = []; for (const c of world.chunks.values()) if (c.smoke) for (const s of c.smoke) { const d = (s[0] - at.x) ** 2 + (s[2] - at.z) ** 2; if (d < 4900) list.push([d, s[0], s[1] + c.group.position.y, s[2]]); } list.sort((a, b) => a[0] - b[0]); }
        for (let i = 0; i < 96; i++) {
          const e = list[i % 8], age = frac(t * .16 + h(i, 1)), drift = e ? age * age * wind.s * (3.4 + gust(e[1], e[3]) * 4) : 0;
          if (!e) { smoke.set(i, 0, -99, 0, 0, 0); continue; }
          smoke.set(i, e[1] + wind.x * drift + Math.sin(t * .8 + i) * .25 * age, e[2] + age * (4.2 - Math.min(2, wind.s)), e[3] + wind.z * drift + Math.cos(t * .7 + i * 2) * .25 * age, .3 + age * 1.5, Math.min(1, age * 7) * (1 - age));
        }
        smoke.done();
        smoke.U.uColor.value.setScalar(.55 - night * .45);
        // Laub segelt herunter, im Herbst deutlich mehr
        const n = snow > .4 ? 0 : autumn > .3 ? 70 : 16;
        for (let i = 0; i < 70; i++) {
          if (i >= n) { leaves.set(i, 0, -99, 0, 0, 0); continue; }
          const fall = frac(t * (.05 + h(i, 2) * .04) + h(i, 3)), R = 36, x = at.x + (frac(h(i, 4) + wind.x * wind.phase * .025 - at.x / R) - .5) * R + Math.sin(t * 1.3 + i) * .7, z = at.z + (frac(h(i, 5) + wind.z * wind.phase * .025 - at.z / R) - .5) * R + Math.cos(t * 1.1 + i * 3) * .7;
          leaves.set(i, x, at.y + 5.5 * (1 - fall) + .05, z, .7 + h(i, 6) * .6, (Math.sin(t * 5 + i) * .3 + .7) * Math.min(1, fall * 8));
        }
        leaves.done(); leaves.U.uColor.value.set(autumn > .3 ? '#c8782a' : '#7f9a3c').multiplyScalar(1 - night * .7);
        for (let i = 0; i < 24; i++) {
          const l = lamps[i % 3];
          if (!l?.userData.on) { moths.set(i, 0, -99, 0, 0, 0); continue; }
          const a = t * (2 + h(i, 7) * 3) * (i % 2 ? 1 : -1) + i, r = .2 + h(i, 8) * .5 + Math.sin(t * 3 + i) * .12;
          moths.set(i, l.position.x - .55 + .4 + Math.cos(a) * r, l.position.y + .2 + Math.sin(t * 4.3 + i * 5) * .3, l.position.z - .45 + Math.sin(a) * r, 1, .9);
        }
        moths.done();
        for (let i = 0; i < 14; i++) {
          const flock = i < 8 ? 0 : 1, a = t * (flock ? -.11 : .085) + flock * 2.4 + h(i, 9) * .5, R = (flock ? 58 : 36) + h(i, 10) * 8, flap = Math.sin(t * 9 + i * 2.1);
          P.set(at.x + Math.cos(a) * R, height + (flock ? 34 : 23) + Math.sin(t * .4 + i) * 2 + h(i, 11) * 3, at.z + Math.sin(a) * R);
          Q.setFromEuler(E.set(0, flock ? -a + Math.PI : -a, 0));
          birds.setMatrixAt(i, M.compose(P, Q, S.set(.75 + Math.abs(flap) * .25, 1, 1)));
        }
        birds.instanceMatrix.needsUpdate = true;
      } else {
        const r = indoors.room, a = (r.face % 2 ? r.d : r.w) / 2, c = (r.face % 2 ? r.w : r.d) / 2;
        for (let i = 0; i < 110; i++) {
          const x = r.cx + (h(i, 12) - .5) * 2 * Math.min(a, 6) * .9 + (at.x - r.cx) * (a > 6 ? 1 : 0), z = r.cz + (h(i, 13) - .5) * 2 * c * .85;
          dust.set(i, x + Math.sin(t * .21 + i) * .25, indoors.base + .2 + frac(h(i, 14) + t * .008) * 2.3 + Math.sin(t * .5 + i * 7) * .05, z + Math.cos(t * .17 + i * 3) * .25, .6 + h(i, 15), (.3 + .7 * Math.max(0, Math.sin(t * .9 + i * 4))) * (1 - night));
        }
        dust.done();
      }
    },
  };
}
