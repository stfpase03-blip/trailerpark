// Dichtes Gras rund um den Spieler: Büschel als Instanzen, im Wind, nach außen weich kleiner werdend
import * as THREE from 'three';
import { uTime } from './water.js';
import { uSnow, uAutumn } from './util.js';
import { CHUNK, height } from './layout.js';
import { noise } from './ground.js';

// ein Büschel: sieben schmale, gebogene Halme
function clump() {
  const pos = [], nor = [], tip = [], idx = [];
  let s = 99; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 7; i++) {
    const a = r() * 6.28, rad = i ? .05 + r() * .2 : 0, x = Math.cos(a) * rad, z = Math.sin(a) * rad, lean = .12 + r() * .35, h = .55 + r() * .45, w = .022 + r() * .016, side = a + 1.57 + r() - .5, sx = Math.cos(side) * w, sz = Math.sin(side) * w, b = pos.length / 3;
    const lx = Math.cos(a) * lean, lz = Math.sin(a) * lean;
    pos.push(x - sx, 0, z - sz, x + sx, 0, z + sz, x + lx * .35 - sx * .65, h * .62, z + lz * .35 - sz * .65, x + lx * .35 + sx * .65, h * .62, z + lz * .35 + sz * .65, x + lx, h, z + lz);
    tip.push(0, 0, .62, .62, 1);
    for (let k = 0; k < 5; k++) nor.push(0, 1, 0);
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); g.setIndex(idx);
  return g;
}

export function makeGrass(scene, world) {
  const MAX = 9000, U = { uTime, uSnow, uAutumn, uAt: { value: new THREE.Vector3() }, uReach: { value: 20 } };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute float tip; uniform float uTime; uniform vec3 uAt; uniform float uReach; varying float vTip;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTip = tip;
      vec3 o = instanceMatrix[3].xyz;
      float near = 1.0 - smoothstep(uReach * 0.6, uReach, distance(o.xz, uAt.xz));
      transformed *= near;
      float gust = sin(uTime * 1.9 + o.x * 0.55 + o.z * 0.4) * 0.6 + sin(uTime * 3.7 + o.x * 1.7 - o.z * 1.3) * 0.4;
      transformed.x += gust * tip * tip * 0.12; transformed.z += gust * tip * tip * 0.07;
      // unter den Füßen legt sich das Gras weg
      vec2 away = o.xz - uAt.xz; float close = 1.0 - smoothstep(0.2, 0.9, length(away));
      transformed.xz += normalize(away + 0.001) * close * tip * 0.35; transformed.y *= 1.0 - close * 0.5;`);
    s.fragmentShader = 'uniform float uSnow; uniform float uAutumn; varying float vTip;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= mix(0.62, 1.45, vTip);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.7, 1.05, 0.5), uAutumn * 0.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.95), uSnow * vTip * 0.9);`)
      // Halme von beiden Seiten gleich beleuchten
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));');
  };
  const mesh = new THREE.InstancedMesh(clump(), mat, MAX); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const hash = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  let cx = 1e9, cz = 1e9, reach = 19, cell = .6, wait = 0, count = 0, density = 1;

  function fill(x, z) {
    let n = 0;
    const R = reach + 3, i0 = Math.floor((x - R) / cell), i1 = Math.floor((x + R) / cell), j0 = Math.floor((z - R) / cell), j1 = Math.floor((z + R) / cell);
    let chunk = null, ck = '';
    for (let i = i0; i <= i1 && n < MAX; i++) for (let j = j0; j <= j1 && n < MAX; j++) {
      const px = (i + hash(i, j, 1)) * cell, pz = (j + hash(i, j, 2)) * cell;
      if ((px - x) ** 2 + (pz - z) ** 2 > R * R) continue;
      const k = Math.floor(px / CHUNK) + ',' + Math.floor(pz / CHUNK);
      if (k !== ck) { ck = k; chunk = world.chunks.get(k); }
      if (!chunk?.paint || chunk.kind === 'field') continue;
      const at = chunk.paint.at(px, pz);
      if (at.grass < .22) continue;
      // Wiese ist fleckig: dichte und kahle Stellen
      const patch = noise(px / 3.3, pz / 3.3), rim = at.grass < .75;
      if (hash(i, j, 3) > (rim ? .75 : .42 + patch * .65)) continue;
      // nichts wächst durch Häuser und Autos
      if (chunk.boxes.some(b => px > b[0] - .15 && px < b[2] + .15 && pz > b[1] - .15 && pz < b[3] + .15)) continue;
      const tall = rim && hash(i, j, 4) > .7 ? 1.8 : 1, size = (.1 + patch * patch * .3 + hash(i, j, 5) * .06) * tall * (.55 + at.grass * .45);
      P.set(px, (chunk.hilly ? height(px, pz) : chunk.group.position.y - .1) - .02, pz);
      M.compose(P, Q.setFromAxisAngle(UP, hash(i, j, 6) * 6.28), S.set(.75 + size, size, .75 + size));
      mesh.setMatrixAt(n, M);
      C.setRGB(at.r / 255, at.g / 255, at.b / 255, THREE.SRGBColorSpace);
      const dry = noise(px / 9 + 5, pz / 9), v = .85 + hash(i, j, 7) * .35;
      C.r *= v * (1 + Math.max(0, dry - .55) * 1.3); C.g *= v; C.b *= v * .8;
      mesh.setColorAt(n, C);
      n++;
    }
    mesh.count = count = n;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  }
  return {
    // dichte: 0 aus, 1 mittel, 2 hoch
    quality(d) { density = d; reach = d > 1 ? 26 : 19; cell = d > 1 ? .5 : .6; U.uReach.value = reach; cx = 1e9; },
    update(p, dt, indoors) {
      mesh.visible = !indoors && density > 0;
      if (!mesh.visible) return;
      U.uAt.value.copy(p);
      wait -= dt;
      if (Math.hypot(p.x - cx, p.z - cz) > 2.5 || wait <= 0) { cx = p.x; cz = p.z; wait = 3; fill(p.x, p.z); }
    },
    get count() { return count; },
  };
}
