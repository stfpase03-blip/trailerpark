// Straßenrand: Ampeln mit echtem Takt, Zebrastreifen, Stoppschilder, Straßennamen, Bushäuschen, Briefkästen
import * as THREE from 'three';
import { Builder, GLASS, METAL } from './util.js';
import { cell } from './signs.js';
const uT = { value: 0 }, ROUND = 18, GREEN = 7, YELLOW = 1.4;
// Lampen leuchten nach Takt: Farbe r = Lampe (0 rot, .5 gelb, 1 grün), g = Fahrtrichtung
const LAMPS = new THREE.ShaderMaterial({ uniforms: { uT }, vertexShader: 'attribute vec3 color; varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vC; uniform float uT; void main(){ float t = mod(uT + (vC.g > .5 ? ${ROUND / 2}.0 : 0.0), ${ROUND}.0), s = t < ${GREEN}.0 ? 1.0 : t < ${(GREEN + YELLOW).toFixed(1)} ? .5 : 0.0; float on = 1.0 - step(.2, abs(s - vC.r)); vec3 c = vC.r < .25 ? vec3(1.0, .12, .08) : vC.r < .75 ? vec3(1.0, .72, .1) : vec3(.15, 1.0, .42); gl_FragColor = vec4(c * (.14 + on * .95), 1.0); }` });
export const runLights = t => { uT.value = t % (ROUND * 100); };
// axis 0: Verkehr in x-Richtung, 1: in z-Richtung
export const isRed = axis => (uT.value + (axis ? ROUND / 2 : 0)) % ROUND > GREEN;
const A = ['Pfand', 'Dosen', 'Jogginghosen', 'Grill', 'Kippen', 'Gartenzwerg', 'Wellblech', 'Mettwurst', 'Sperrmüll', 'Flamingo', 'Bierkasten', 'Schrott', 'Kronkorken', 'Vokuhila', 'Latzhosen', 'Kuckucks'], B = ['weg', 'gasse', 'ring', 'allee', 'damm', 'kamp', 'winkel', 'straße'];
// k: Zeile (side 0, Straße läuft quer) oder Spalte (side 1) der Karte
export const streetName = (k, side) => { const h = Math.abs(k * 7 + (side ? 31 : 5) + (k * k) % 11); return A[h % A.length] + B[(h * 3 + side) % B.length]; };

function light(c, L, x, z, sx, sz) { // Mast an der Ecke, zwei Ausleger über die Fahrbahn
  const { b } = c; c.cyl(x, z, .2, 5.4, '#3a4048', true); b.add('cyl', x, .15, z, .42, .3, .42, '#3a4048');
  for (const [ax, dx, dz, fx, fz] of [[0, 0, sz * 3.4, sx, 0], [1, sx * 3.4, 0, 0, -sz]]) {
    b.add('box', x + dx / 2, 5.2, z + dz / 2, Math.abs(dx) || .12, .12, Math.abs(dz) || .12, '#3a4048'); const hx = x + dx, hz = z + dz; b.add('box', hx, 4.72, hz, .34, 1.02, .34, '#1f2226').add('box', hx - fx * .16, 4.72, hz - fz * .16, fx ? .03 : .56, 1.24, fx ? .56 : .03, '#26292e');
    for (let i = 0; i < 3; i++) { const y = 5.02 - i * .3; L.add('ball', hx + fx * .17, y, hz + fz * .17, fx ? .08 : .23, .23, fx ? .23 : .08, new THREE.Color(i / 2, ax, 0)); b.add('box', hx + fx * .24, y + .13, hz + fz * .24, fx ? .18 : .28, .03, fx ? .28 : .18, '#1f2226'); }
  }
}
export function mailbox(c, x, z, face = 1, color = '#c9cdd2') { c.d.add('box', x, .5, z, .09, 1, .09, '#8a6a48').add('box', x, 1.08, z, .26, .22, .5, color, 0, 0, 0, METAL).add('cyl', x, 1.19, z, .26, .5, .26, color, Math.PI / 2, 0, 0, METAL).add('box', x + .15, 1.24, z - face * .1, .03, .26, .05, '#d8342c').add('box', x, 1.1, z + face * .26, .2, .16, .02, '#5a6068'); }
export function roadside(c, top, left, right, below, kind) {
  const { X, Z, b, d, r } = c, city = kind === 'city'; const L = new Builder();
  if (city) {
    if (top && left) { light(c, L, X + 9.7, Z + 9.7, -1, -1); for (let i = 0; i < 8; i++) { c.rect(10.6, .55 + i * 1.02, 2.5, .5, .026, '#e4e2d8'); c.rect(.55 + i * 1.02, 10.6, .5, 2.5, .026, '#e4e2d8'); } c.rect(13.7, 4.7, .35, 3.9, .026, '#e4e2d8'); c.rect(4.7, 13.7, 3.9, .35, .026, '#e4e2d8'); }
    if (right && below) light(c, L, X + 63.3, Z + 63.3, 1, 1);
    if (top && r() < .4) { // Bushäuschen
      const x = X + 40, z = Z + 11.4; for (const s of [-1.7, 1.7]) c.cyl(x + s, z + .5, .09, 2.4, '#4a5058', true); b.add('box', x, 2.45, z, 4.1, .1, 1.6, '#4a5058').add('box', x, 1.3, z + .6, 3.4, 1.9, .05, '#a8c4d0', 0, 0, 0, GLASS).add('box', x, .5, z + .3, 2.6, .08, .42, '#8a5a34').add('box', x - 1.2, .25, z + .3, .08, .5, .36, '#4a5058').add('box', x + 1.2, .25, z + .3, .08, .5, .36, '#4a5058'); c.boxes.push([x - 1.4, z + .1, x + 1.4, z + .7]); c.thing('sofa', x, z + .3, 1.3, { yaw: Math.PI, face: -1 });
      c.cyl(x + 3, z - 1.2, .07, 2.7, '#d8d8d4', true); c.sign(x + 3, 2.6, z - 1.2, 'BUS 13', 'kommt vielleicht', 1.1, 'blech', '#2f7a4a', Math.PI);
    }
  }
  if (!city && ['town', 'rost'].includes(kind) && top && left) { const x = X + 9.9, z = Z + 9.9; c.cyl(x, z, .09, 2.75, '#9aa0a6', true); d.add('cyl', x, 2.35, z + .05, .82, .05, .82, '#f4f1ec', Math.PI / 2).add('cyl', x, 2.35, z + .07, .74, .05, .74, '#c4262f', Math.PI / 2); c.signs.add(x, 2.35, z + .105, .66, 0, cell('STOPP', '', '#c4262f', 'blech')); }
  if (!city && top && r() < .55) { const x = X + r.range(22, 58), z = Z + 9.8, a = r.range(-.16, .16); b.add('cyl', x, 1.05, z, .07, 2.1, .07, '#9aa0a6', 0, 0, a); c.circles.push([x, z, .1]); c.signs.add(x - a * 1.95, 1.95, z + .06, .95, 0, cell('PARKEN', 'nur mit Grund', '#f4f1ec', 'tafel')); c.signs.add(x - a * 1.95, 1.95, z - .06, .95, Math.PI, cell('PARKEN', 'nur mit Grund', '#f4f1ec', 'tafel')); }
  if (!['city'].includes(kind) && (top || left)) for (let i = 0; i < 12; i++) { const e = top && (!left || r() < .5), t = r.range(12, 62); c.grow(r() < .6 ? 'Grass_Common_Short' : 'Grass_Wispy_Tall', X + (e ? t : 9.25), Z + (e ? 9.25 : t), r.range(.25, .5)); } // Unkraut am Bordstein
  if (top && left) { const x = X + (city ? 11.6 : 9.9), z = Z + 9.9, y = city ? 2.7 : 3.0; if (city) c.cyl(x, z, .09, 2.9, '#9aa0a6', true); c.sign(x, y, z, streetName(c.cz, 0).toUpperCase(), '', 1.7, 'blech', '#23417a', 0); c.sign(x, y + .36, z, streetName(c.cx, 1).toUpperCase(), '', 1.7, 'blech', '#23417a', Math.PI / 2); }
  if (L.count) { const m = L.mesh(LAMPS, false, false); c.group.add(m); }
}
