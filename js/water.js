// Tümpel mit unregelmäßigem Ufer und bewegtem Wasser
import * as THREE from 'three';

export const uTime = { value: 0 };
const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
mat.onBeforeCompile = s => {
  s.uniforms.uTime = uTime;
  s.vertexShader = 'attribute float edge; varying float vEdge; varying vec2 vW; uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvEdge = edge; vW = (modelMatrix * vec4(position, 1.0)).xz;\ntransformed.y += (sin(vW.x * 0.9 + uTime * 1.6) + sin(vW.y * 1.3 - uTime * 1.1)) * 0.018 * (1.0 - edge);');
  s.fragmentShader = 'varying float vEdge; varying vec2 vW; uniform float uTime;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float a = sin(vW.x * 1.7 + uTime * 1.3 + sin(vW.y * 0.8)), b = sin(vW.y * 2.1 - uTime * 1.7 + sin(vW.x * 1.1));
    diffuseColor.rgb += vec3(0.09, 0.13, 0.13) * smoothstep(0.7, 1.0, a * b) + vec3(0.025) * (a + b);
    float foam = smoothstep(0.82, 0.93, vEdge + sin(vW.x * 3.0 + vW.y * 2.0 + uTime * 2.0) * 0.035);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.93, 0.9), foam * 0.7);`);
};

// Flussstück von x0 bis x1: Ufer schäumt, Mitte ist dunkel
export function stream(x0, x1, middle, level, half) {
  const pos = [], col = [], edge = [], idx = [], C = new THREE.Color();
  const lanes = [[-1, '#8fc4b8', 1], [-0.6, '#3f8fa8', 0.45], [0, '#2f7391', 0.2], [0.6, '#3f8fa8', 0.45], [1, '#8fc4b8', 1]];
  let n = 0;
  for (let x = x0; x <= x1; x += 4, n++) for (const [o, c, f] of lanes) {
    C.set(c); pos.push(x, level(x), middle(x) + o * half); col.push(C.r, C.g, C.b); edge.push(f);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}

// Scheibe aus Ringen; radius(a) liefert den Faktor für den Winkel a
export function blob(x, z, rx, rz, y, radius, colors, material) {
  const SEG = 56, pos = [], col = [], edge = [], idx = [], C = new THREE.Color();
  colors.forEach(([f, c], ring) => {
    C.set(c);
    for (let i = 0; i < SEG; i++) {
      const a = i / SEG * Math.PI * 2, k = f * radius(a);
      pos.push(x + Math.cos(a) * rx * k, y, z + Math.sin(a) * rz * k); col.push(C.r, C.g, C.b); edge.push(f);
      if (ring) { const o = ring * SEG, p = o - SEG, j = (i + 1) % SEG; idx.push(p + i, p + j, o + i, o + i, p + j, o + j); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material || mat); m.receiveShadow = true; return m;
}
