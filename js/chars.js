import * as THREE from 'three';
import { Builder, pick, rnd } from './util.js';

const SKIN = ['#f2c29b', '#e0a57a', '#c98a5e', '#a86d47', '#7d4e32', '#f5cdb0', '#eaa98c'];
const SHIRT = ['#f2f0e6', '#e8e4d0', '#d8442f', '#2f7fd8', '#8a4fc2', '#f2b01e', '#3f9b55', '#ee6fa8', '#333a42'];
const PANTS = ['#3d5a80', '#2b2b33', '#6b6f57', '#8d5a3b', '#9aa0a6', '#b23b6b', '#1f3b2f'];
const HAIR = ['#2a1a10', '#5a3618', '#c9a24a', '#b4552d', '#8c8c8c', '#111111', '#e24fa0'];
export const NAMES = ['Kevin', 'Schantall', 'Ronny', 'Mandy', 'Uwe', 'Jacqueline', 'Dieter', 'Cindy', 'Horst', 'Peggy', 'Maik', 'Sabrina', 'Günni', 'Biggi', 'Manni', 'Doreen', 'Enrico', 'Uschi', 'Bernd', 'Chantal'];

export function randomLook() {
  return {
    skin: pick(SKIN), shirt: pick(SHIRT), pants: pick(PANTS), hair: pick(HAIR),
    style: pick(['bald', 'mullet', 'cap', 'curlers', 'mohawk', 'bun', 'hat']),
    belly: Math.random() < 0.45, stain: Math.random() < 0.5, shades: Math.random() < 0.15,
    beard: Math.random() < 0.3, tank: Math.random() < 0.5,
  };
}

function part(fn) { const b = new Builder(); fn(b); return b.mesh(undefined, true, false); }

export function makeCharacter(look = randomLook()) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const l = look, w = l.belly ? 1.25 : 1;
  const torso = part(b => {
    b.add('cyl', 0, 1.02, 0, 0.66 * w, 0.62, 0.5 * w, l.shirt);
    b.add('ball', 0, 1.3, 0, 0.68 * w, 0.34, 0.5 * w, l.tank ? l.skin : l.shirt);
    if (l.tank) for (const s of [-1, 1]) b.add('box', s * 0.17, 1.38, 0, 0.1, 0.16, 0.44, l.shirt);
    if (l.belly) { b.add('ball', 0, 0.94, 0.14, 0.66, 0.5, 0.55, l.shirt); b.add('ball', 0, 0.76, 0.2, 0.5, 0.2, 0.4, l.skin); }
    if (l.stain) b.add('ball', 0.1, 1.08, 0.25 * w, 0.17, 0.2, 0.05, '#9a7a45');
    b.add('cyl', 0, 0.72, 0, 0.62 * w, 0.14, 0.46 * w, l.pants);
  });
  body.add(torso);

  const head = new THREE.Group(); head.position.y = 1.45; body.add(head);
  head.add(part(b => {
    b.add('cyl', 0, 0.04, 0, 0.2, 0.18, 0.2, l.skin);
    b.add('ball', 0, 0.46, 0, 0.82, 0.86, 0.76, l.skin);
    for (const s of [-1, 1]) {
      b.add('ball', s * 0.17, 0.53, 0.32, 0.27, 0.29, 0.14, '#ffffff');
      b.add('ball', s * 0.16 + rnd(-0.02, 0.02), 0.52, 0.395, 0.08, 0.09, 0.04, '#141414');
      b.add('box', s * 0.17, 0.7, 0.34, 0.22, 0.045, 0.08, l.hair, 0, 0, s * rnd(-0.3, 0.25));
      b.add('ball', s * 0.41, 0.45, 0, 0.14, 0.2, 0.1, l.skin);
    }
    b.add('ball', 0, 0.4, 0.4, 0.17, 0.2, 0.2, l.skin);
    b.add('ball', 0, 0.21, 0.33, 0.24, 0.07, 0.08, '#6e2b2b');
    if (l.beard) b.add('ball', 0, 0.15, 0.2, 0.55, 0.3, 0.36, l.hair);
    if (l.shades) { for (const s of [-1, 1]) b.add('box', s * 0.18, 0.53, 0.42, 0.26, 0.15, 0.04, '#111111'); b.add('box', 0, 0.56, 0.42, 0.12, 0.03, 0.03, '#111111'); }
    const h = l.hair;
    if (l.style === 'mullet') { b.add('ball', 0, 0.74, -0.05, 0.84, 0.4, 0.78, h); b.add('ball', 0, 0.34, -0.28, 0.66, 0.66, 0.34, h); }
    if (l.style === 'cap') { b.add('ball', 0, 0.74, 0, 0.84, 0.44, 0.8, l.pants); b.add('box', 0, 0.76, -0.45, 0.4, 0.05, 0.32, l.pants); }
    if (l.style === 'curlers') { b.add('ball', 0, 0.72, -0.06, 0.82, 0.4, 0.74, h); for (let i = 0; i < 9; i++) b.add('cyl', rnd(-0.28, 0.28), rnd(0.86, 0.96), rnd(-0.25, 0.15), 0.14, 0.24, 0.14, '#ff77c8', 0, 0, Math.PI / 2); }
    if (l.style === 'mohawk') for (let i = 0; i < 6; i++) b.add('cone', 0, 0.92 - Math.abs(i - 2) * 0.05, 0.24 - i * 0.11, 0.12, 0.32, 0.14, h);
    if (l.style === 'bun') { b.add('ball', 0, 0.7, -0.08, 0.86, 0.48, 0.76, h); b.add('ball', 0, 1.0, -0.1, 0.34, 0.34, 0.34, h); }
    if (l.style === 'hat') { b.add('cyl', 0, 0.78, 0, 1.04, 0.05, 1.0, '#7a7048'); b.add('cyl', 0, 0.92, 0, 0.66, 0.26, 0.64, '#8a8052'); }
  }));

  const limb = (x, y, len, thick, upper, lower, foot) => {
    const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p);
    p.add(part(b => {
      b.add('cyl', 0, -len * 0.25, 0, thick, len * 0.52, thick, upper);
      b.add('cyl', 0, -len * 0.72, 0, thick * 0.85, len * 0.48, thick * 0.85, lower);
      if (foot) { b.add('box', 0, -len + 0.03, 0.07, 0.23, 0.1, 0.36, foot); }
      else b.add('ball', 0, -len, 0, 0.21, 0.21, 0.21, l.skin);
    }));
    return p;
  };
  const sleeve = l.tank ? l.skin : l.shirt;
  const armL = limb(-0.43 * w, 1.3, 0.66, 0.17, sleeve, l.skin);
  const armR = limb(0.43 * w, 1.3, 0.66, 0.17, sleeve, l.skin);
  const shoe = pick(['#e86a8f', '#3b3b3b', '#2e8b6d', '#f0ead6']);
  const legL = limb(-0.18, 0.7, 0.66, 0.23, l.pants, l.skin, shoe);
  const legR = limb(0.18, 0.7, 0.66, 0.23, l.pants, l.skin, shoe);
  g.userData = { body, head, armL, armR, legL, legR };
  return g;
}

// Laufen, Schlagen, Trinken/Rauchen, Umfallen, Sitzen
export function animate(g, s, dt) {
  const u = g.userData;
  s.phase = (s.phase || 0) + dt * (s.speed || 0) * 2.6;
  const amp = Math.min(1, (s.speed || 0) / 3), sw = Math.sin(s.phase) * 0.8 * amp;
  u.legL.rotation.x = sw; u.legR.rotation.x = -sw;
  let al = -sw * 0.8, ar = sw * 0.8;
  if (s.punch > 0) {
    s.punch -= dt;
    const k = Math.sin((1 - Math.max(0, s.punch) / 0.3) * Math.PI) * -1.7;
    if (s.hand) al = k; else ar = k;
  }
  if (s.use > 0) { s.use -= dt; ar = -2.0 + Math.sin(s.use * 5) * 0.15; }
  u.armL.rotation.x = al; u.armR.rotation.x = ar;
  u.armL.rotation.z = -0.12; u.armR.rotation.z = 0.12;
  u.body.position.y = Math.abs(Math.cos(s.phase)) * 0.07 * amp;
  if (s.sit) { u.legL.rotation.x = u.legR.rotation.x = -1.45; u.body.position.y = -0.2; }
  const lie = s.ko ? -Math.PI / 2 : 0;
  u.body.rotation.x += (lie - u.body.rotation.x) * Math.min(1, dt * 9);
  if (s.ko) u.body.position.y = 0.3;
}
