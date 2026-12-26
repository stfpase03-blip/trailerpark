// Bäume, Büsche, Felsen und Gras (Quaternius, CC0), gebündelt als Instanzen
import * as THREE from 'three';
import { windUniforms, WIND_GLSL, BEND_GLSL } from './wind.js';
import { uSnow, uAutumn } from './util.js';

const base = new URL('../models/nature/', import.meta.url).href;
const [info, bin] = await Promise.all([fetch(base + 'nature.json').then(r => r.json()), fetch(base + 'nature.bin').then(r => r.arrayBuffer())]);
const loader = new THREE.TextureLoader(), textures = {};
const tex = file => textures[file] ||= Object.assign(loader.load(base + file), { flipY: false, anisotropy: 16, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });

// Spieler im Sichtfeld der Kamera: was davor steht, wird durchsichtig
export const uHero = { value: new THREE.Vector3(0, 0, -10) };
// Wind in den Blättern und ein Verlauf von unten dunkel nach oben hell
function material(o, { sway = 0, low = 1, high = 1, height = 1, turn = 0, snow = 0, tall = false }) {
  const m = new THREE.MeshLambertMaterial(o);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, windUniforms); s.uniforms.uHero = uHero; s.uniforms.uSnow = uSnow; s.uniforms.uAutumn = uAutumn;
    s.vertexShader = 'varying float vH; varying float vTone;\n' + WIND_GLSL + BEND_GLSL + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vH = clamp(position.y / ${height.toFixed(2)}, 0.0, 1.0); vTone = 0.5;
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9;
      vTone = fract(sin(ph * 3.7) * 437.5);
      ${!sway ? '' : tall ? `// Krone schwankt mit dem Wind, Böen ziehen sichtbar durch
      vec2 ow = (modelMatrix * instanceMatrix[3]).xz, off = windAt(ow, ph) * ${(sway * 9).toFixed(2)} * vH * vH;
      off += vec2(sin(uWind.w * 3.1 + ph + position.y * 2.0), cos(uWind.w * 2.6 + ph + position.x * 2.0)) * ${(sway * .25).toFixed(3)} * vH * (0.3 + uWind.z);
      mat3 mi = mat3(instanceMatrix); vec3 wo = vec3(off.x, 0.0, off.y);
      transformed += vec3(dot(mi[0], wo) / dot(mi[0], mi[0]), 0.0, dot(mi[2], wo) / dot(mi[2], mi[2]));` : `transformed = bendPlant(transformed, vH, ${height.toFixed(2)} * length(instanceMatrix[1].xyz), 0.6);`}
      #endif`)
      // Steht die Kamera in einer Baumkrone, verschwindet der ganze Baum statt angeschnittener Äste
      .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
      if (${tall} && distance(cameraPosition.xz, (modelMatrix * instanceMatrix[3]).xz) < 6.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      #endif`);
    s.fragmentShader = 'uniform vec3 uHero; uniform float uSnow; uniform float uAutumn; varying float vH; varying float vTone;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float t = dot(-vViewPosition, uHero) / dot(uHero, uHero);
      float nah = length(vViewPosition), dit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (nah < 6.0) discard;
      if (t > 0.0 && t < 0.93 && length(-vViewPosition - uHero * t) < 2.6 && (t < 0.6 || dit < 0.82)) discard;
      diffuseColor.rgb *= mix(${low.toFixed(2)}, ${high.toFixed(2)}, vH);
      float grau = dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15));
      diffuseColor.rgb = mix(diffuseColor.rgb, grau * 1.3 * mix(mix(vec3(2.6, 0.75, 0.2), vec3(2.3, 1.25, 0.2), smoothstep(0.0, 0.55, vTone)), vec3(1.5, 1.25, 0.35), smoothstep(0.6, 1.0, vTone)), uAutumn * ${turn.toFixed(2)});
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.98) * (0.6 + grau * 1.2), clamp(uSnow * ${snow.toFixed(2)} * (0.35 + vH * 0.9), 0.0, 0.92));`);
  };
  m.customProgramCacheKey = () => [sway, low, high, height, turn, snow, tall].join();
  return m;
}
const leaf = (file, color, o) => material({ map: tex(file), color, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide }, o);
const MATS = {
  Bark_NormalTree: material({ map: tex('bark.jpg'), color: '#ffe0c8' }, { tall: true }),
  Leaves_NormalTree: leaf('leaf.png', new THREE.Color(2.2, 2.2, 1.2), { sway: 0.14, low: 0.55, high: 1.3, height: 7.5, turn: .95, snow: .85, tall: true }),
  Leaves_Pine: leaf('pine.png', new THREE.Color(2, 2.45, 1.7), { sway: 0.1, low: 0.6, high: 1.4, height: 7.5, snow: .8, tall: true }),
  Leaves_TwistedTree: leaf('leaf.png', new THREE.Color(1.7, 1.9, 1), { sway: 0.05, low: 0.55, high: 1.3, height: 1.3, turn: .7, snow: .9 }),
  Rocks: material({ map: tex('rock.jpg'), color: '#e8e4d8' }, { low: 0.8, high: 1.2, height: 2, snow: .7 }),
  Grass: material({ color: '#86c33f', side: THREE.DoubleSide }, { sway: 0.16, low: 0.62, high: 1.3, height: 1.2, turn: .5, snow: .8 }),
  Flowers: leaf('flowers.png', '#ffffff', { sway: 0.1, height: 2, snow: .8 }),
  Leaves: leaf('leaves.png', '#ffffff', { sway: 0.1, low: 0.7, high: 1.2, height: 2, turn: .6, snow: .8 }),
};

const MODELS = {};
for (const [name, parts] of Object.entries(info)) {
  MODELS[name] = parts.map(p => {
    const g = new THREE.BufferGeometry(), grass = p.mat === 'Grass';
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, p.pos, p.verts * 3), 3));
    const nor = new Int8Array(bin, p.nor, p.verts * 3);
    // Gras beleuchtet wie der Boden, sonst wirkt es fleckig
    g.setAttribute('normal', grass ? new THREE.BufferAttribute(Float32Array.from({ length: p.verts * 3 }, (_, i) => i % 3 === 1 ? 1 : 0), 3) : new THREE.BufferAttribute(nor, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin, p.uv, p.verts * 2), 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.idx, p.tris * 3), 1));
    return { g, mat: MATS[p.mat] || MATS.Leaves };
  });
}

// Grobe Ersatzformen für die Ferne
const simple = (geo, y, color) => ({ g: geo.translate(0, y, 0), mat: new THREE.MeshLambertMaterial({ color }) });
const tiers = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 9);
const FAR = {
  pine: [simple(tiers([[0.3, 0], [2.3, 0.2], [1.1, 2], [1.75, 2.1], [0.75, 3.9], [1.15, 4], [0, 6.2]]), 1.7, '#4f7f2e'), simple(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6), 1.1, '#7a553a')],
  leaf: [simple(new THREE.SphereGeometry(2.2, 10, 7).scale(1, 1.15, 1), 5.2, '#76a52c'), simple(new THREE.CylinderGeometry(0.25, 0.35, 3.6, 6), 1.8, '#7a553a')],
};
// Fernbäume färben sich mit der Jahreszeit mit
const LEAF = new THREE.Color('#76a52c'), PINE = new THREE.Color('#4f7f2e'), GOLD = new THREE.Color('#c8812c'), WHITE = new THREE.Color('#dfe6ee');
export function season() { FAR.leaf[0].mat.color.copy(LEAF).lerp(GOLD, uAutumn.value * .9).lerp(WHITE, Math.min(1, uSnow.value) * .75); FAR.pine[0].mat.color.copy(PINE).lerp(WHITE, Math.min(1, uSnow.value) * .6); }
for (const k in MODELS) MODELS[k].far = k.startsWith('Pine') ? FAR.pine : k.startsWith('CommonTree') ? FAR.leaf : null;

const C = new THREE.Color(), T = new THREE.Quaternion(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function instances(parts, list, shadow) {
  return parts.map(({ g, mat }) => {
    const m = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach(([, x, y, z, s, a], i) => {
      // jede Pflanze etwas anders: leicht geneigt, gestreckt und getönt
      const h = k => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.7) * 43758.5453; return v - Math.floor(v); };
      Q.setFromAxisAngle(UP, a).premultiply(T.setFromAxisAngle(S.set(h(1) - .5, 0, h(2) - .5).normalize(), h(3) * .06));
      m.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S.set(s * (.92 + h(4) * .16), s * (.86 + h(5) * .3), s * (.92 + h(6) * .16))));
      const v = .78 + h(7) * .34; m.setColorAt(i, C.setRGB(v * (.94 + h(8) * .14), v, v * (.9 + h(9) * .14)));
    });
    m.castShadow = shadow; m.receiveShadow = true; m.userData.shared = true;
    return m;
  });
}
// list: [Modell, x, y, z, Größe, Drehung]; ergibt Gruppen für nah, fern und Bodendecker
export function plant(list, group) {
  const near = new THREE.Group(), far = new THREE.Group(), grass = new THREE.Group(), rocks = new THREE.Group();
  const by = {};
  for (const e of list) (by[e[0]] ||= []).push(e);
  for (const [name, l] of Object.entries(by)) {
    if (name.startsWith('Grass') || name.startsWith('Flower')) grass.add(...instances(MODELS[name], l, false));
    else if (MODELS[name].far) { near.add(...instances(MODELS[name], l, true)); far.add(...instances(MODELS[name].far, l, false)); }
    else rocks.add(...instances(MODELS[name], l, true));
  }
  far.visible = false;
  group.add(near, far, grass, rocks);
  return { near, far, grass, rocks };
}
