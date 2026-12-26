// Alle Schilder der Welt teilen sich wenige große Bilder: scharf, aber kaum Zeichenaufrufe
import * as THREE from 'three';
const N = 2048, COLS = 4, ROWS = 16, CW = N / COLS, CH = N / ROWS, pages = [], known = new Map();
function page() { const cv = document.createElement('canvas'); cv.width = cv.height = N; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const p = { g: cv.getContext('2d'), t, n: 0, mat: new THREE.MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .1 }) }; pages.push(p); return p; }
const fit = (g, text, size, w, font = 'sans-serif') => { do g.font = `900 ${size}px ${font}`; while (g.measureText(text).width > w && (size -= 2) > 14); g.fillText(text, 0, 0); };
// style: holz | neon | tafel | blech
export function cell(text, sub = '', color = '#f2e3b8', style = 'holz') {
  const key = [text, sub, color, style].join('|'); let c = known.get(key); if (c) return c;
  let p = pages[pages.length - 1]; if (!p || p.n >= COLS * ROWS) p = page();
  const i = p.n++, x = i % COLS * CW, y = Math.floor(i / COLS) * CH, g = p.g; g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip(); g.translate(x, y);
  const dark = style === 'neon', ink = dark ? color : style === 'holz' ? '#7a2a1c' : style === 'blech' ? '#ffffff' : '#22262c', back = dark ? '#15131c' : color, frame = dark ? color : style === 'holz' ? '#5a3a24' : '#ffffff';
  g.fillStyle = frame; g.fillRect(0, 0, CW, CH); g.fillStyle = back; g.fillRect(8, 8, CW - 16, CH - 16);
  if (!dark) for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(60,40,20,${Math.random() * .1})`; g.fillRect(Math.random() * CW, 8, 1 + Math.random() * 3, CH - 16); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; if (dark) { g.shadowColor = color; g.shadowBlur = 14; }
  g.translate(CW / 2, sub ? CH * .4 : CH * .52); fit(g, text, sub ? 62 : 76, CW - 50);
  if (sub) { g.translate(0, CH * .37); g.shadowBlur = 0; g.fillStyle = dark ? '#fff' : style === 'blech' ? '#ffffff' : '#3a2a1a'; fit(g, sub, 28, CW - 50); }
  g.restore(); p.t.needsUpdate = true; known.set(key, c = { p, u0: (x + 2) / N, u1: (x + CW - 2) / N, v1: 1 - (y + 2) / N, v0: 1 - (y + CH - 2) / N }); return c;
}
export const signLight = v => { for (const p of pages) p.mat.emissiveIntensity = v; };
// Sammelt Schilder einer Kachel: quad um die Mitte, Drehung ry, beide Seiten möglich
export class Signs {
  constructor() { this.by = new Map(); }
  add(x, y, z, w, ry, c, back = false) {
    let q = this.by.get(c.p); if (!q) this.by.set(c.p, q = { pos: [], nor: [], uv: [], idx: [] });
    const h = w * CH / CW / 2, cs = Math.cos(ry), sn = Math.sin(ry), b = q.pos.length / 3;
    for (const [a, e, u, v] of [[-1, -1, c.u0, c.v0], [1, -1, c.u1, c.v0], [1, 1, c.u1, c.v1], [-1, 1, c.u0, c.v1]]) { q.pos.push(x + a * w / 2 * cs, y + e * h, z - a * w / 2 * sn); q.nor.push(sn, 0, cs); q.uv.push(u, v); }
    q.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); if (back) this.add(x - sn * .1, y, z - cs * .1, w, ry + Math.PI, c);
  }
  mesh(p) { return this.done?.get(p); }
  meshes(group) { this.done = new Map(); for (const [p, q] of this.by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); g.setIndex(q.idx); const m = new THREE.Mesh(g, p.mat); group.add(m); this.done.set(p, m); } }
}
