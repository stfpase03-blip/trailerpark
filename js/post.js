// Nachbearbeitung: Leuchten um Lichter, Tonwerte (ACES), Farbgebung, leichte Vignette
import * as THREE from 'three';

const VERT = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, ...o });

export function makePost(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene();
  quad.frustumCulled = false; stage.add(quad);
  const opts = { type: THREE.HalfFloatType, depthBuffer: false };
  let hdr = null, mips = [], samples = 0;
  const U = { uTex: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 } };
  const down = pass(U, `uniform sampler2D uTex; uniform vec2 uPx; uniform float uCut; varying vec2 vU;
    void main(){
      vec3 c = (texture2D(uTex, vU + uPx * vec2(-1.0, -1.0)).rgb + texture2D(uTex, vU + uPx * vec2(1.0, -1.0)).rgb + texture2D(uTex, vU + uPx * vec2(-1.0, 1.0)).rgb + texture2D(uTex, vU + uPx * vec2(1.0, 1.0)).rgb) * 0.25;
      if (uCut > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= max(l - uCut, 0.0) / max(l, 0.001); c = min(c, vec3(6.0)); }
      gl_FragColor = vec4(c, 1.0);
    }`);
  const up = pass(U, `uniform sampler2D uTex; uniform vec2 uPx; varying vec2 vU;
    void main(){
      vec3 c = texture2D(uTex, vU).rgb * 4.0 + (texture2D(uTex, vU + vec2(uPx.x, 0.0)).rgb + texture2D(uTex, vU - vec2(uPx.x, 0.0)).rgb + texture2D(uTex, vU + vec2(0.0, uPx.y)).rgb + texture2D(uTex, vU - vec2(0.0, uPx.y)).rgb) * 2.0
        + texture2D(uTex, vU + uPx).rgb + texture2D(uTex, vU - uPx).rgb + texture2D(uTex, vU + vec2(uPx.x, -uPx.y)).rgb + texture2D(uTex, vU + vec2(-uPx.x, uPx.y)).rgb;
      gl_FragColor = vec4(c / 16.0, 1.0);
    }`, { blending: THREE.AdditiveBlending, transparent: true });
  const C = { uTex: { value: null }, uBloom: { value: null }, uExposure: { value: 1 }, uSat: { value: 1 }, uCon: { value: 1 }, uShadow: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: .6 }, uAspect: { value: 1 }, uTexel: { value: new THREE.Vector2() } };
  const comp = pass(C, `uniform sampler2D uTex; uniform sampler2D uBloom; uniform float uExposure; uniform float uSat; uniform float uCon; uniform vec3 uShadow; uniform float uGlow; uniform float uAspect; uniform vec2 uTexel; varying vec2 vU;
    vec3 fit(vec3 v) { return (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); }
    void main(){
      // Nachschärfen: nur so weit, wie die Nachbarn reichen, damit keine hellen Säume entstehen
      vec3 m = texture2D(uTex, vU).rgb, n = texture2D(uTex, vU + vec2(0.0, uTexel.y)).rgb, s = texture2D(uTex, vU - vec2(0.0, uTexel.y)).rgb, e = texture2D(uTex, vU + vec2(uTexel.x, 0.0)).rgb, w = texture2D(uTex, vU - vec2(uTexel.x, 0.0)).rgb;
      vec3 lo = min(m, min(min(n, s), min(e, w))), hi = max(m, max(max(n, s), max(e, w)));
      vec3 c = clamp(m + (m * 4.0 - n - s - e - w) * 0.22, lo, hi) + texture2D(uBloom, vU).rgb * uGlow;
      c *= uExposure / 0.6;
      c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
      c = fit(c);
      c = clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
      c = pow(c, vec3(1.0 / 2.2));
      float l = dot(c, vec3(0.25, 0.62, 0.13));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.45) * uCon + 0.45;
      c *= mix(uShadow, vec3(1.0), smoothstep(0.0, 0.55, l));
      vec2 q = (vU - 0.5) * vec2(min(uAspect, 1.6), 1.0);
      c *= 1.0 - smoothstep(0.35, 1.05, length(q)) * 0.3;
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0);
    }`);

  const size = new THREE.Vector2();
  function fit(n) {
    renderer.getDrawingBufferSize(size);
    if (hdr && hdr.width === size.x && hdr.height === size.y && samples === n && mips.length) return;
    hdr?.dispose(); mips.forEach(m => m.dispose()); samples = n;
    hdr = new THREE.WebGLRenderTarget(size.x, size.y, { ...opts, depthBuffer: true, samples: n });
    mips = []; for (let i = 1; i <= 4; i++) mips.push(new THREE.WebGLRenderTarget(Math.max(1, size.x >> i), Math.max(1, size.y >> i), opts));
  }
  const draw = (mat, target, clear = true) => { quad.material = mat; renderer.setRenderTarget(target); renderer.autoClear = clear; renderer.render(stage, cam); renderer.autoClear = true; };

  // grade: { exposure, sat, con, shadow, glow }; msaa: 0 = ohne Nachbearbeitung
  function render(scene, camera, grade, msaa) {
    if (!msaa) { renderer.toneMappingExposure = grade.exposure; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    fit(msaa);
    renderer.setRenderTarget(hdr); renderer.render(scene, camera);
    const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    let src = hdr;
    for (let i = 0; i < mips.length; i++) { U.uTex.value = src.texture; U.uPx.value.set(.5 / mips[i].width, .5 / mips[i].height); U.uCut.value = i ? 0 : 1.05; draw(down, mips[i]); src = mips[i]; }
    for (let i = mips.length - 1; i > 0; i--) { U.uTex.value = mips[i].texture; U.uPx.value.set(1 / mips[i].width, 1 / mips[i].height); draw(up, mips[i - 1], false); }
    C.uTex.value = hdr.texture; C.uBloom.value = mips[0].texture; C.uExposure.value = grade.exposure; C.uSat.value = grade.sat; C.uCon.value = grade.con; C.uShadow.value.copy(grade.shadow); C.uGlow.value = grade.glow * .28; C.uAspect.value = size.x / size.y; C.uTexel.value.set(1 / size.x, 1 / size.y);
    draw(comp, null);
    last = info;
  }
  let last = null;
  return { render, get stats() { return last; } };
}
