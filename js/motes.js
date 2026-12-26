// Kleines Leben in der Luft: Rauch, Vögel, Motten um Laternen, fallendes Laub, Staub im Zimmer
import * as THREE from 'three';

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

  return {
    update(dt, { at, clock, indoors, night, autumn, rain, snow, lamps, height, scale }) {
      t = clock;
      for (const p of [smoke, moths, leaves, dust]) p.U.uScale.value = scale;
      const out = !indoors;
      smoke.o.visible = leaves.o.visible = out; moths.o.visible = out && night > .5 && !rain; birds.visible = out && night < .3 && !rain; dust.o.visible = !!indoors && night < .6;
      if (out) {
        if ((look -= dt) < 0) { look = 1; list = []; for (const c of world.chunks.values()) if (c.smoke) for (const s of c.smoke) { const d = (s[0] - at.x) ** 2 + (s[2] - at.z) ** 2; if (d < 4900) list.push([d, s[0], s[1] + c.group.position.y, s[2]]); } list.sort((a, b) => a[0] - b[0]); }
        for (let i = 0; i < 96; i++) {
          const e = list[i % 8], age = frac(t * .16 + h(i, 1)), wind = .9 + rain;
          if (!e) { smoke.set(i, 0, -99, 0, 0, 0); continue; }
          smoke.set(i, e[1] + age * age * 2.6 * wind + Math.sin(t * .8 + i) * .25 * age, e[2] + age * 4.2, e[3] + age * age * .9 + Math.cos(t * .7 + i * 2) * .25 * age, .3 + age * 1.5, Math.min(1, age * 7) * (1 - age));
        }
        smoke.done();
        smoke.U.uColor.value.setScalar(.55 - night * .45);
        // Laub segelt herunter, im Herbst deutlich mehr
        const n = snow > .4 ? 0 : autumn > .3 ? 70 : 16;
        for (let i = 0; i < 70; i++) {
          if (i >= n) { leaves.set(i, 0, -99, 0, 0, 0); continue; }
          const fall = frac(t * (.05 + h(i, 2) * .04) + h(i, 3)), R = 36, x = at.x + (frac(h(i, 4) - at.x / R) - .5) * R + Math.sin(t * 1.3 + i) * .7, z = at.z + (frac(h(i, 5) - at.z / R) - .5) * R + Math.cos(t * 1.1 + i * 3) * .7;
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
