// Stimmung: Himmel, Sonne und Mond, Fülllicht, Umgebungsbild, Dunst und Farbgebung für jede Uhrzeit und jedes Wetter
import * as THREE from 'three';

// ---------- Höhendunst und Luftperspektive für alle Materialien ----------
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying float vFogHigh;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = -mvPosition.z; vFogHigh = dot(viewMatrix[1].xyz, mvPosition.xyz);
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying float vFogHigh;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  {
    float ff = smoothstep(fogNear, fogFar, vFogDepth);
    float low = exp(-max(vFogHigh + 5.0, 0.0) / 16.0);
    float haze = (1.0 - exp(-max(vFogDepth - 14.0, 0.0) / (fogNear * 2.6 + 30.0))) * (0.18 + 0.82 * low) * 0.5;
    ff = 1.0 - (1.0 - ff) * (1.0 - haze);
    vec3 hc = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(0.25, 0.6, 0.15))), ff * 0.35);
    gl_FragColor.rgb = mix(hc, fogColor, ff);
  }
#endif`;

// ---------- Farbdrehbuch: Schlüsselbilder über den Sonnenstand (negativ = Nacht) ----------
const K = (s, o) => ({ s, ...o, zenith: new THREE.Color(o.zenith), horizon: new THREE.Color(o.horizon), sun: new THREE.Color(o.sun), sky: new THREE.Color(o.sky), ground: new THREE.Color(o.ground), shadow: new THREE.Color(o.shadow) });
const KEYS = [
  K(-.55, { zenith: '#04091a', horizon: '#121c38', sun: '#8aa6f4', sunI: .95, sky: '#5872b0', ground: '#2a2a36', hemiI: 1.02, env: .55, exposure: 1.14, sat: .92, con: 1.06, shadow: '#e6ecff' }),
  K(-.16, { zenith: '#12204a', horizon: '#46507e', sun: '#8a7ab8', sunI: .45, sky: '#6a7cc0', ground: '#2c2630', hemiI: .85, env: .65, exposure: 1.12, sat: .98, con: 1.05, shadow: '#e4e8ff' }),
  K(.1, { zenith: '#40649e', horizon: '#f0a46c', sun: '#ff9038', sunI: 2.9, sky: '#8ea2d8', ground: '#7a5238', hemiI: .62, env: .55, exposure: 1.02, sat: 1.1, con: 1.07, shadow: '#e2e4ff' }),
  K(.42, { zenith: '#3f7cc8', horizon: '#d4d2c4', sun: '#ffd29a', sunI: 3.0, sky: '#a8c4f0', ground: '#7a6a4c', hemiI: .66, env: .55, exposure: .94, sat: 1.06, con: 1.06, shadow: '#eceefc' }),
  K(.8, { zenith: '#2f6cc0', horizon: '#a9c6de', sun: '#ffefd6', sunI: 3.05, sky: '#b0d0ff', ground: '#7d7454', hemiI: .7, env: .55, exposure: .9, sat: 1.05, con: 1.07, shadow: '#eef2ff' }),
];
const mix = (a, b, t) => a + (b - a) * t;
const state = { zenith: new THREE.Color(), horizon: new THREE.Color(), sun: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color(), shadow: new THREE.Color(), sunI: 1, hemiI: 1, env: .5, exposure: 1, sat: 1, con: 1, cloud: new THREE.Color(), cloudDark: new THREE.Color(), cover: .3, stars: 0, night: 0, dir: new THREE.Vector3(0, 1, 0), moon: false };
const grey = new THREE.Color(), tmp = new THREE.Color();
export const phase = (hour, moy) => { const long = 6.1 - Math.cos((moy + .5) / 12 * Math.PI * 2) * 1.6, x = (hour - 13) / long; return Math.max(-.8, 1 - x * x); };

export function script(hour, moy, mood, bolt = 0) {
  const s = phase(hour, moy);
  let i = 0; while (i < KEYS.length - 2 && s > KEYS[i + 1].s) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s)));
  for (const k of ['zenith', 'horizon', 'sun', 'sky', 'ground', 'shadow']) state[k].copy(a[k]).lerp(b[k], t);
  for (const k of ['sunI', 'hemiI', 'env', 'exposure', 'sat', 'con']) state[k] = mix(a[k], b[k], t);
  state.night = Math.max(0, Math.min(1, (.14 - s) / .4));
  // Wetter: bedeckt, Regen, Nebel
  const g = mood.grey, fog = mood.fog, wet = mood.wet;
  const lum = c => c.r * .25 + c.g * .6 + c.b * .15;
  const day = lum(state.horizon);
  grey.setRGB(day * .78, day * .84, day * .93);
  state.zenith.lerp(tmp.copy(grey).multiplyScalar(.72), g * .9);
  state.horizon.lerp(grey, g * .85);
  state.sky.lerp(tmp.setRGB(lum(state.sky) * .93, lum(state.sky), lum(state.sky) * 1.1), g * .8);
  state.sunI *= 1 - g * .8; state.hemiI *= 1 + g * .42; state.env *= 1 + g * .3; state.sat *= 1 - g * .14 - wet * .03; state.con *= 1 - fog * .05;
  state.exposure *= 1 + g * .06;
  if (bolt > .5) { state.hemiI += 2; state.horizon.lerp(tmp.set('#ffffff'), .5); state.zenith.lerp(tmp, .35); }
  state.cover = Math.min(1, .32 + g * .75);
  state.cloud.copy(state.horizon).lerp(state.sun, .35 * (1 - g)).multiplyScalar(1 + (1 - state.night) * .25 - g * .12);
  state.cloudDark.copy(state.zenith).lerp(state.horizon, .55).multiplyScalar(1 - g * .12);
  state.stars = state.night * (1 - g);
  // Sonnenbahn (tagsüber) oder Mond
  state.moon = s < -.02;
  const az = Math.max(.06, Math.min(.94, (hour - 5.5) / 15)) * Math.PI;
  if (state.moon) state.dir.set(-.45, .72, .52).normalize(); else state.dir.set(Math.cos(az), Math.max(.2, Math.min(1.35, s * 1.35)), .55).normalize();
  // gestuft, damit die Schattenkanten nicht zittern
  state.dir.set(Math.round(state.dir.x * 80) / 80, Math.round(state.dir.y * 80) / 80, Math.round(state.dir.z * 80) / 80).normalize();
  return state;
}

// ---------- Himmel ----------
const skyU = {
  uZenith: { value: state.zenith }, uHorizon: { value: state.horizon }, uSun: { value: state.sun }, uDir: { value: state.dir }, uCloud: { value: state.cloud }, uCloudDark: { value: state.cloudDark },
  uCover: { value: .3 }, uStars: { value: 0 }, uMoon: { value: 0 }, uTime: { value: 0 }, uDisc: { value: 1 }, uGround: { value: new THREE.Color() }, uEnv: { value: 0 },
};
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uDir; uniform vec3 uCloud; uniform vec3 uCloudDark; uniform vec3 uGround;
    uniform float uCover; uniform float uStars; uniform float uMoon; uniform float uTime; uniform float uDisc; uniform float uEnv; varying vec3 vD;
    float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec3 d = normalize(vD);
      float up = max(d.y, 0.0);
      vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.62, up), 0.75));
      float sd = max(dot(d, uDir), 0.0);
      // Hof um Sonne und Mond, Abendrot zur Sonnenseite
      c += uSun * (pow(sd, 8.0) * 0.16 + pow(sd, 180.0) * 0.5) * (1.0 - uCover * 0.7) * (1.0 - uMoon * 0.7);
      // Wolken: Rauschen auf einer Ebene über dem Kopf
      if (d.y > 0.015) {
        vec2 p = d.xz / (d.y + 0.16) * 1.35 + vec2(uTime * 0.006, uTime * 0.002);
        float n = vn(p * 1.4) * 0.5 + vn(p * 3.1 + 3.7) * 0.28 + vn(p * 7.3 + 9.1) * 0.15 + vn(p * 17.0) * 0.07;
        float m = smoothstep(0.78 - uCover * 0.55, 0.98 - uCover * 0.4, n) * smoothstep(0.015, 0.13, d.y);
        float n2 = vn((p + uDir.xz * 0.12) * 1.4) * 0.5 + vn((p + uDir.xz * 0.12) * 3.1 + 3.7) * 0.28;
        vec3 cc = mix(uCloudDark, uCloud, clamp(0.55 + (n * 0.78 - n2) * 2.4, 0.0, 1.0));
        cc += uSun * pow(sd, 14.0) * 0.3 * (1.0 - uCover) * (1.0 - uMoon);
        c = mix(c, cc, m * mix(0.92, 1.0, uCover));
        if (uStars > 0.01) { vec3 q = d * 210.0; vec3 i = floor(q); float r = h21(i.xy + i.z * 17.0); float s = step(0.9935, r) * smoothstep(0.42, 0.12, length(fract(q) - 0.5)); c += vec3(0.85, 0.9, 1.0) * s * uStars * (1.0 - m) * (0.4 + fract(r * 91.0) * 1.4) * smoothstep(0.02, 0.2, d.y); }
        float disc = smoothstep(0.99935, 0.99965, sd) * uDisc * (1.0 - m) * (1.0 - uCover * 0.85);
        if (uMoon > 0.5) { float crater = vn(d.xz * 260.0) * 0.35; c = mix(c, vec3(1.5, 1.62, 1.85) * (0.8 + crater), smoothstep(0.99975, 0.9999, sd) * uDisc * (1.0 - m)); }
        else c = mix(c, uSun * 9.0, disc);
      }
      // unter dem Horizont: Boden (für das Umgebungsbild) bzw. Dunst
      c = mix(c, mix(uHorizon, uGround, uEnv), smoothstep(0.0, -0.09, d.y));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

export function makeAtmo(renderer, scene, camera) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), skyMat); sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
  const hemi = new THREE.HemisphereLight('#cfe0ff', '#7a7250', .7); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffefd6', 3); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 130 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  scene.fog = new THREE.Fog(new THREE.Color(), 60, 200); scene.background = scene.fog.color;

  // Umgebungsbild aus dem Himmel, neu nur wenn sich die Stimmung merklich ändert
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), skyMat));
  let env = null, sig = [], wait = 0;
  function refresh(st, force) {
    const now = [st.zenith.r, st.zenith.g, st.zenith.b, st.horizon.r, st.horizon.g, st.horizon.b, st.dir.x, st.dir.y, st.cover];
    if (!force && env && !now.some((v, i) => Math.abs(v - sig[i]) > .035)) return;
    sig = now; skyU.uEnv.value = 1; skyU.uDisc.value = .0; skyU.uGround.value.copy(st.ground).multiplyScalar(.25 + (1 - st.night) * .55);
    const next = pmrem.fromScene(envScene, 0.02, 1, 100);
    skyU.uEnv.value = 0; skyU.uDisc.value = 1;
    env?.dispose(); env = next; scene.environment = next.texture;
  }

  const R = new THREE.Vector3(), U = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3();
  // Schattenkasten um den Spieler, auf ganze Schattenpunkte gerastet (kein Flimmern beim Laufen)
  function aim(st, at) {
    const texel = (sun.shadow.camera.right * 2) / sun.shadow.mapSize.x;
    R.crossVectors(Y, st.dir).normalize(); U.crossVectors(st.dir, R);
    const x = Math.round(at.dot(R) / texel) * texel, y = Math.round(at.dot(U) / texel) * texel, z = at.dot(st.dir);
    T.copy(R).multiplyScalar(x).addScaledVector(U, y).addScaledVector(st.dir, z);
    sun.target.position.copy(T); sun.position.copy(T).addScaledVector(st.dir, 60); sun.target.updateMatrixWorld();
  }

  function update(dt, st, at, clock) {
    sky.position.copy(camera.position);
    skyU.uCover.value = st.cover; skyU.uStars.value = st.stars; skyU.uMoon.value = st.moon ? 1 : 0; skyU.uTime.value = clock;
    hemi.color.copy(st.sky); hemi.groundColor.copy(st.ground); hemi.intensity = st.hemiI;
    sun.color.copy(st.sun); sun.intensity = st.sunI;
    scene.fog.color.copy(st.horizon);
    scene.environmentIntensity = st.env;
    aim(st, at);
    wait -= dt; if (wait <= 0) { wait = 1.5; refresh(st, false); }
  }
  return { sun, hemi, sky, update, refresh: st => refresh(st, true) };
}
