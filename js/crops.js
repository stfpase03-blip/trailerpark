// Feldfrüchte als Instanzen: Weizenbüschel, Maisstauden, Stoppeln, wiegen sich im Wind
import * as THREE from 'three';
import { windUniforms, WIND_GLSL, BEND_GLSL } from './wind.js';
import { uSnow } from './util.js';

function builder() {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  // Streifen aus Punkten [x, y, z, halbe Breite] entlang einer Richtung (dx, dz)
  const strip = (pts, dx, dz, color, shade = .55, top = 1.1) => {
    c.set(color); const b = pos.length / 3, high = pts[pts.length - 1][1] || 1;
    pts.forEach(([x, y, z, w], i) => {
      const k = shade + (top - shade) * Math.min(1, y / high);
      for (const s of [-1, 1]) { pos.push(x + dx * w * s, y, z + dz * w * s); nor.push(-dz * .5, .85, dx * .5); col.push(c.r * k, c.g * k, c.b * k); }
      if (i) { const a = b + (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
  };
  const done = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; };
  return { strip, done };
}
let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, range = (a, b) => a + r() * (b - a);

function wheat() {
  const g = builder();
  for (let i = 0; i < 16; i++) {
    const x = range(-.55, .55), z = range(-.3, .3), h = range(.55, .78), lx = range(-.13, .13), lz = range(-.13, .13), a = range(0, 6.28), dx = Math.cos(a), dz = Math.sin(a);
    g.strip([[x, 0, z, .012], [x + lx * .4, h * .6, z + lz * .4, .008], [x + lx, h, z + lz, .006]], dx, dz, '#c9a648');
    g.strip([[x + lx, h - .01, z + lz, .01], [x + lx * 1.15, h + .07, z + lz * 1.15, .03], [x + lx * 1.4, h + .17, z + lz * 1.4, .004]], dx, dz, '#e8c766', .9, 1.15);
  }
  return g.done();
}
function corn() {
  const g = builder(), h = 1.75;
  g.strip([[0, 0, 0, .03], [0, h, 0, .018]], 1, 0, '#6d9236'); g.strip([[0, 0, 0, .03], [0, h, 0, .018]], 0, 1, '#6d9236');
  for (let i = 0; i < 7; i++) {
    const y = .2 + i * .21, a = i * 2.4 + range(-.3, .3), cx = Math.cos(a), cz = Math.sin(a), l = range(.38, .62) * (i > 5 ? .6 : 1);
    g.strip([[0, y, 0, .02], [cx * l * .45, y + .22, cz * l * .45, .06], [cx * l, y + .08, cz * l, .004]], -cz, cx, i < 2 ? '#a8a04c' : i % 2 ? '#5f9230' : '#74a63a', .75, 1.1);
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.26; g.strip([[0, h - .02, 0, .008], [Math.cos(a) * .12, h + .22, Math.sin(a) * .12, .004]], -Math.sin(a), Math.cos(a), '#d9c268', .9, 1.1); }
  g.strip([[.04, .85, 0, .02], [.1, 1.0, 0, .045], [.13, 1.14, 0, .01]], 0, 1, '#d8d27a', .9, 1.1);
  return g.done();
}
function stubble() {
  const g = builder();
  for (let i = 0; i < 26; i++) { const x = range(-.6, .6), z = range(-.16, .16), a = range(0, 6.28); g.strip([[x, 0, z, .018], [x + range(-.05, .05), range(.1, .24), z + range(-.05, .05), .008]], Math.cos(a), Math.sin(a), '#cbb072', .6, 1.15); }
  return g.done();
}

const material = (high, stiff) => {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, windUniforms); s.uniforms.uSnow = uSnow;
    // Böen laufen als Wellen über das Feld, Körper und Räder drücken die Halme weg
    s.vertexShader = WIND_GLSL + BEND_GLSL + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed = bendPlant(transformed, clamp(position.y / ${high.toFixed(2)}, 0.0, 1.0), ${high.toFixed(2)} * length(instanceMatrix[1].xyz), ${stiff.toFixed(2)});`);
    s.fragmentShader = 'uniform float uSnow; varying float vFlat;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.42, 0.34), vFlat);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.95), uSnow * 0.55);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= gl_FrontFacing ? 1.0 : -1.0;');
  };
  m.customProgramCacheKey = () => 'frucht' + high;
  return m;
};
const KINDS = { weizen: [wheat(), material(.8, 1.5)], mais: [corn(), material(1.75, .6)], stoppel: [stubble(), material(.22, .5)] };

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
// list: [Art, x, y, z, Drehung, Höhe, Ton]
export function cropMeshes(list) {
  const group = new THREE.Group(), by = {};
  for (const e of list) (by[e[0]] ||= []).push(e);
  for (const [kind, l] of Object.entries(by)) {
    // gemischt, damit man in der Ferne einfach die hintere Hälfte weglassen kann
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    const m = new THREE.InstancedMesh(KINDS[kind][0], KINDS[kind][1], l.length);
    l.forEach(([, x, y, z, a, h, v], i) => { m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, a), S.set(1, h, 1))); m.setColorAt(i, C.setRGB(v * 1.04, v, v * .9)); });
    m.receiveShadow = true; m.userData.shared = true; m.userData.full = l.length;
    m.computeBoundingSphere();
    group.add(m);
  }
  return group;
}
