// Fernsicht: die ganze Karte als grobes Relief, die Skyline der Großstadt, gestaffelte Bergketten und Wahrzeichen
import * as THREE from 'three';
import { WORLD, CHUNK, ground, chunkKind, river, lake, siteAt } from './layout.js';
import { Builder, MAT, seeded } from './util.js';

// Weithin sichtbare Orientierungspunkte: [Art, x, z]
export const LANDMARKS = [['wasser', -96, -160], ['kirche', -800, 96], ['funk', 160, -608], ['silo', 480, 96], ['silo', -416, 480], ['wasser', 800, -544], ['kirche', 288, 800]];
export const FOOT = { wasser: [[-3, -3, .4], [3, -3, .4], [-3, 3, .4], [3, 3, .4]], kirche: [[0, 0, 3.4], [6, 0, 4.2], [10, 0, 4.2]], funk: [[0, 0, 2]], silo: [[0, 0, 3.2], [6.6, 0, 3.2], [3.3, 6, 2.4]] };

function shape(b, kind, x, y, z) {
  if (kind === 'wasser') {
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) b.add('cyl', x + dx, y + 9, z + dz, .5, 19, .5, '#6e7276');
    for (const h of [6, 13]) { for (const s of [-3, 3]) { b.add('box', x, y + h, z + s, 6.4, .18, .18, '#6e7276'); b.add('box', x + s, y + h, z, .18, .18, 6.4, '#6e7276'); } }
    b.add('cyl', x, y + 9, z, .9, 18, .9, '#8c9094');
    b.add('cyl', x, y + 22, z, 9.4, 6.2, 9.4, '#b9c4c2'); b.add('ball', x, y + 19, z, 9.4, 3.6, 9.4, '#aab5b3'); b.add('ball', x, y + 25.1, z, 9.4, 3.8, 9.4, '#b9c4c2');
    b.add('cyl', x, y + 21.2, z, 9.6, 1, 9.6, '#9a4a36'); b.add('box', x, y + 28, z, .15, 2.2, .15, '#3c4044');
  } else if (kind === 'kirche') {
    b.add('box', x, y + 10, z, 6, 22, 6, '#c9bda4'); b.add('box', x + 9, y + 5, z, 13, 11, 9, '#c9bda4');
    for (const h of [8.5, 15, 20.6]) b.add('box', x, y + h, z, 6.6, .45, 6.6, '#a89a80');
    b.add('cone', x, y + 29, z, 7.4, 16, 7.4, '#4d6a5e');
    for (const s of [-1, 1]) b.add('box', x + 9, y + 12, z + s * 2.35, 13.6, .5, 5.8, '#8a4030', 0, s * .68);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.add('box', x + Math.sin(a) * 3.02, y + 17.8, z + Math.cos(a) * 3.02, i % 2 ? .12 : 1.5, 3, i % 2 ? 1.5 : .12, '#33302c'); }
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.add('box', x + 5.5 + i * 3.6, y + 5, z + s * 4.52, 1.3, 4.6, .12, '#3a4150');
    b.add('box', x, y + 38.2, z, .16, 2.6, .16, '#d8b850'); b.add('box', x, y + 38.6, z, 1.1, .16, .16, '#d8b850');
  } else if (kind === 'funk') {
    for (let i = 0; i < 14; i++) { const h = i * 4.6, w = 3.4 - i * .2, c = i % 2 ? '#d8dad8' : '#b4483a'; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add('box', x + dx * w / 2, y + h + 2.3, z + dz * w / 2, .18, 4.7, .18, c); for (const s of [-1, 1]) { b.add('box', x, y + h + 4.6, z + s * w / 2, w, .12, .12, c); b.add('box', x + s * w / 2, y + h + 4.6, z, .12, .12, w, c); b.add('box', x, y + h + 2.3, z + s * w / 2, .09, Math.hypot(w, 4.4), .09, c, 0, 0, s * Math.atan2(w, 4.4)); } }
    b.add('cyl', x, y + 68, z, .25, 8, .25, '#c8ccd0');
    for (const h of [44, 52, 60]) b.add('cyl', x + 1.2, y + h, z, .3, 2.6, 1.4, '#e8e8e4');
  } else {
    for (const [dx, dz, r, h] of [[0, 0, 6, 18], [6.6, 0, 6, 16], [3.3, 6, 4.4, 12]]) { b.add('cyl', x + dx, y + h / 2 - .5, z + dz, r, h + 1, r, '#c4c8c4'); b.add('ball', x + dx, y + h, z + dz, r, r * .55, r, '#9aa6ae'); for (let k = 3; k < h; k += 3.2) b.add('cyl', x + dx, y + k, z + dz, r + .12, .16, r + .12, '#8a9096'); }
    b.add('box', x + 3.3, y + 19, z, 7.4, .5, .9, '#70757a'); b.add('box', x + 8.8, y + 9.5, z + 2.4, .7, 20, .7, '#70757a');
  }
}

// Verblassen in den Dunst je nach Entfernung
function hazed(mat, U, extra) {
  mat.fog = false;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying float vFar;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vFar = -mvPosition.z;');
    s.fragmentShader = 'uniform vec3 uSkyC; uniform float uFog; varying float vFar;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, uSkyC, clamp((vFar - 70.0) / mix(900.0, 220.0, uFog), 0.0, 0.82));`);
  };
  mat.customProgramCacheKey = () => extra;
  return mat;
}

export function makeHorizon(scene) {
  const S = 32, nx = (WORLD.x1 - WORLD.x0 + 1) * 2, nz = (WORLD.z1 - WORLD.z0 + 1) * 2, X = WORLD.x0 * CHUNK, Z = WORLD.z0 * CHUNK, pos = [], col = [], idx = [], c = new THREE.Color(), COL = { forest: '#35561f', field: '#a8883c', wild: '#647c32', berg: '#6a7452' }, rock = new THREE.Color('#7f7d74'), snow = new THREE.Color('#eef2f6'), r0 = seeded(7, 3);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X + i * S, z = Z + j * S, h = ground(x, z), k = chunkKind(Math.floor(x / 64), Math.floor(z / 64)), wet = river(x, z)?.d < 8 || lake(x, z)?.d < 0; c.set(wet ? '#3f6a80' : COL[k] || (siteAt(Math.floor(x / 64), Math.floor(z / 64))?.type === 'city' ? '#77746e' : '#76784e')); const e = 8, slope = Math.hypot(ground(x + e, z) - h, ground(x, z + e) - h) / e; if (!wet) c.lerp(rock, Math.min(.9, Math.max(0, (h - 40) / 34) + Math.max(0, slope - .5))); if (h > 90) c.lerp(snow, Math.min(1, (h - 90) / 14)); const sh = (.82 + Math.max(-.3, Math.min(.35, (ground(x + e, z + e) - h) / e * -.7))) * (.86 + r0() * .28); pos.push(x, h - 2.2 + (k === 'forest' && !wet ? 3 + r0() * 4 : 0), z); col.push(c.r * sh, c.g * sh, c.b * sh); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const U = { uHole: { value: 120 }, uSkyC: { value: new THREE.Color() }, uAt: { value: new THREE.Vector2() }, uFar: { value: 1100 }, uLit: { value: new THREE.Color(1, 1, 1) }, uSnowF: { value: 0 }, uFog: { value: 0 } };
  const haze = (extra = '') => ({ uniforms: U, vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec3 vP; void main(){ vC = color; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `uniform float uHole; uniform vec3 uSkyC; uniform vec2 uAt; uniform float uFar; uniform vec3 uLit; uniform float uSnowF; uniform float uFog; varying vec3 vC; varying vec3 vP; void main(){ float d = distance(vP.xz, uAt); if (d < uHole) discard; vec3 c = mix(vC, vec3(0.88, 0.91, 0.95), uSnowF * 0.75) * uLit; ${extra} float f = clamp(0.22 + (d - 100.0) / uFar, 0.0, 0.9); f = mix(f, 0.96, uFog); f = max(f, 0.6 * exp(-max(vP.y - 2.0, 0.0) / 22.0) * smoothstep(100.0, 500.0, d)); gl_FragColor = vec4(mix(c, uSkyC * mix(vec3(0.58, 0.74, 0.96), vec3(1.0), uFog), f), 1.0); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const land = new THREE.Mesh(g, new THREE.ShaderMaterial(haze())); land.frustumCulled = false; land.renderOrder = -1; scene.add(land);

  // Drei Bergketten hintereinander: Wald unten, Fels, Schnee oben; nach Norden höher
  const ranges = new THREE.Group(); scene.add(ranges);
  const R = { uSkyC: U.uSkyC, uLit: U.uLit, uSnowF: U.uSnowF, uFog: U.uFog };
  [[1350, 105, .22, 1], [1750, 170, .44, 2], [2250, 250, .64, 3]].forEach(([rad, high, fade, seed]) => {
    const N = 360, V = 7, p = [], h = [], ix = [], wave = (a, f, o) => Math.sin(a * f + o) * .5 + .5;
    const rs = seeded(seed, 11), off = Array.from({ length: 6 }, () => rs() * 6.28);
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, north = .45 + .55 * Math.max(0, -Math.cos(a));
      const peak = high * north * (.34 + .3 * Math.pow(1 - Math.abs(Math.sin(a * 5 + off[0])), 2) + .18 * Math.pow(1 - Math.abs(Math.sin(a * 13 + off[1])), 2) + .12 * wave(a, 29, off[2]) + .06 * wave(a, 71, off[3]));
      for (let j = 0; j < V; j++) { const t = j / (V - 1), y = -20 + t * (peak + 20), back = t * t * 140; p.push(Math.sin(a) * (rad + back), y, Math.cos(a) * (rad + back)); h.push(y / high, wave(a, 47 + j * 13, off[4]) * .6 + wave(a, 131, off[5] + j) * .4, t); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < V - 1; j++) { const q = i * V + j; ix.push(q, q + 1, q + V, q + 1, q + V + 1, q + V); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('info', new THREE.Float32BufferAttribute(h, 3)); geo.setIndex(ix);
    const mat = new THREE.ShaderMaterial({ uniforms: { ...R, uFade: { value: fade } }, side: THREE.DoubleSide, vertexShader: 'attribute vec3 info; varying vec3 vI; void main(){ vI = info; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', fragmentShader: `uniform vec3 uSkyC; uniform vec3 uLit; uniform float uSnowF; uniform float uFog; uniform float uFade; varying vec3 vI;
      void main(){ float h = vI.x, n = vI.y;
        vec3 c = vec3(0.035, 0.075, 0.035) * (0.7 + n * 0.6);
        c = mix(c, vec3(0.17, 0.155, 0.14) * (0.6 + n * 0.8), smoothstep(0.22, 0.42, h + (n - 0.5) * 0.24));
        c = mix(c, vec3(0.62, 0.68, 0.8), smoothstep(0.74, 0.8, h + (n - 0.5) * 0.34 + uSnowF * 0.3));
        c *= uLit;
        float f = mix(uFade, 0.98, uFog); f = mix(1.0, f, smoothstep(-0.02, 0.2, h) * 0.55 + 0.45);
        gl_FragColor = vec4(mix(c, uSkyC * mix(vec3(0.5, 0.66, 0.95), vec3(1.0), uFog), f), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = -1.5 - seed * .01; ranges.add(m);
  });

  // Wahrzeichen
  const lm = new Builder(); for (const [kind, x, z] of LANDMARKS) shape(lm, kind, x, ground(x, z), z);
  const marks = lm.mesh(hazed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), U, 'marke'), false, false); marks.frustumCulled = false; scene.add(marks);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.9, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a1a', fog: false })); { const [, x, z] = LANDMARKS.find(l => l[0] === 'funk'); beacon.position.set(x, ground(x, z) + 72.5, z); } scene.add(beacon);

  // Hochhäuser der Innenstadt als Silhouette
  const b = new Builder(), r = seeded(5, 9); for (let cx = 12; cx <= 21; cx++) for (let cz = -7; cz <= 1; cz++) { const k = chunkKind(cx, cz), n = k === 'downtown' ? 3 : ['cityblock', 'cityshops', 'blocks', 'casino', 'strip'].includes(k) ? 3 : 1; for (let i = 0; i < n; i++) { const h = k === 'downtown' ? r.range(30, 60) : k === 'blocks' ? 22 : r.range(8, 16), w = r.range(12, 18), x = cx * 64 + 14 + r() * 38, z = cz * 64 + 14 + r() * 38, tint = r.pick(['#7f8c98', '#75685c', '#56707e', '#9c8e76', '#6c767e']); b.add('box', x, 5 + h / 2, z, w, h, w, tint); if (k === 'downtown') { b.add('box', x, 6.5 + h, z, w * .6, 3, w * .6, tint); if (r() < .5) b.add('box', x, 12 + h, z, .5, 9, .5, '#50565c'); } else b.add('box', x + r.range(-3, 3), 6 + h, z + r.range(-3, 3), 3, 2, 3, '#6a6660'); } }
  const m = b.mesh(MAT, false, false); const cg = new THREE.BufferGeometry(); cg.setAttribute('position', m.geometry.attributes.position); const n = m.geometry.attributes.normal, cc = m.geometry.attributes.color, out = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const l = .62 + .3 * Math.max(0, n.getX(i) * .5 + n.getY(i) * .6 + n.getZ(i) * .5); out.set([cc.getX(i) * l, cc.getY(i) * l, cc.getZ(i) * l], i * 3); } cg.setAttribute('color', new THREE.BufferAttribute(out, 3)); cg.setIndex(m.geometry.index);
  const NU = { ...U, uNightF: { value: 0 } }, city = new THREE.Mesh(cg, new THREE.ShaderMaterial({ ...haze('vec2 g2 = vec2(vP.x + vP.z, vP.y) / vec2(3.1, 3.4), q = fract(g2), id = floor(g2); float r = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5); float win = step(0.25, q.x) * step(0.3, q.y) * step(q.y, 0.8); c = mix(c, c * 0.5, win * 0.6) + vec3(1.6, 1.15, 0.6) * win * step(0.62, r) * uNightF;'), uniforms: NU })); city.material.fragmentShader = 'uniform float uNightF;\n' + city.material.fragmentShader; city.frustumCulled = false; city.renderOrder = -1; scene.add(city);

  let t = 0;
  return {
    update(p, sky, light, far, snow, air) {
      U.uAt.value.set(p.x, p.z); U.uSkyC.value.copy(sky); U.uHole.value = far - 22; U.uSnowF.value = snow;
      // Licht auf den Fernflächen: Himmel plus Sonne oder Mond
      U.uLit.value.copy(air.sky).multiplyScalar(air.hemiI * .45).add(tmp.copy(air.sun).multiplyScalar(air.sunI * .22));
      U.uFog.value = Math.max(0, air.cover - .8) * 2.2;
      NU.uNightF.value = 1 - Math.min(1, light * 1.6);
      ranges.position.set(p.x, 0, p.z);
      t += .016; beacon.visible = Math.sin(t * 3) > 0;
    },
  };
}
const tmp = new THREE.Color();
