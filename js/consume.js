// Trinken, Rauchen, Essen: die Hand geht wirklich zum Mund (Zwei-Knochen-IK)
import * as THREE from 'three';
import { Builder, clamp } from './util.js';
import { GRIP } from './chars.js';

export const DUR = { bier: 3.4, korn: 2.8, cola: 3.2, wurst: 4.2, chips: 4.2, pilz: 2.6, pille: 1.4, koks: 1.6, pappe: 1.4, schmerz: 1.4, ana: 1.4, brause: 1.8, kippe: 9, tuete: 9, schnaps: 2.8 };
const TYPE = { bier: 'drink', korn: 'drink', schnaps: 'drink', cola: 'drink', brause: 'drink', wurst: 'eat', chips: 'eat', pilz: 'eat', pille: 'pill', koks: 'pill', pappe: 'pill', schmerz: 'pill', ana: 'pill', kippe: 'smoke', tuete: 'smoke' };

// Gegenstände zeigen mit +y zum Mund
function prop(kind) {
  const b = new Builder();
  if (kind === 'bier') b.add('cyl', 0, 0.04, 0, 0.14, 0.26, 0.14, '#2f8f4a').add('cyl', 0, 0.04, 0, 0.143, 0.09, 0.143, '#f4f1e6').add('cyl', 0, 0.18, 0, 0.11, 0.025, 0.11, '#c7ccd1').add('cyl', 0, -0.1, 0, 0.12, 0.02, 0.12, '#c7ccd1');
  else if (kind === 'cola') b.add('cyl', 0, 0, 0, 0.14, 0.24, 0.14, '#c4392f').add('cyl', 0, 0.15, 0, 0.08, 0.08, 0.08, '#c4392f').add('cyl', 0, 0.2, 0, 0.06, 0.04, 0.06, '#f4f1e6');
  else if (kind === 'korn' || kind === 'schnaps') b.add('cyl', 0, 0, 0, 0.14, 0.24, 0.14, '#d9e8ee').add('cyl', 0, 0.16, 0, 0.055, 0.1, 0.055, '#d9e8ee').add('cyl', 0, 0.22, 0, 0.065, 0.04, 0.065, '#c4392f').add('cyl', 0, -0.01, 0, 0.143, 0.09, 0.143, '#e8c24a');
  else if (kind === 'brause') b.add('cyl', 0, 0.02, 0, 0.11, 0.26, 0.11, '#2c6bff').add('cyl', 0, 0.02, 0, 0.113, 0.07, 0.113, '#ffe04a').add('cyl', 0, 0.16, 0, 0.09, 0.02, 0.09, '#c7ccd1');
  else if (kind === 'wurst') b.add('ball', 0, 0.02, -0.045, 0.1, 0.26, 0.07, '#e2b36a').add('cyl', 0, 0.09, 0, 0.085, 0.24, 0.085, '#a8502a').add('ball', 0, 0.21, 0, 0.085, 0.085, 0.085, '#a8502a').add('ball', 0, 0.02, 0.045, 0.1, 0.26, 0.07, '#e2b36a').add('box', 0, 0.13, 0.05, 0.025, 0.14, 0.02, '#f2c418');
  else if (kind === 'chips') b.add('box', 0, 0, 0, 0.2, 0.26, 0.11, '#e8483a').add('box', 0, 0, 0.058, 0.14, 0.12, 0.005, '#ffd23a').add('ball', 0, 0.16, 0, 0.12, 0.05, 0.08, '#f2c95a').add('ball', 0.04, 0.19, 0, 0.09, 0.04, 0.07, '#f2c95a');
  else if (kind === 'pilz') b.add('cyl', 0, 0.03, 0, 0.06, 0.16, 0.06, '#f1ead8').add('ball', 0, 0.13, 0, 0.18, 0.11, 0.18, '#d8342c').add('ball', 0.04, 0.18, 0.02, 0.035, 0.02, 0.035, '#ffffff');
  else if (['pille', 'schmerz', 'ana'].includes(kind)) b.add('ball', 0, 0.1, 0, 0.08, 0.05, 0.08, kind === 'pille' ? '#ff5fd0' : kind === 'ana' ? '#4dd2ff' : '#f4f1e6');
  else if (kind === 'pappe') b.add('box', 0, 0.1, 0, 0.08, 0.08, 0.012, '#ffd23a').add('box', 0, 0.1, 0.008, 0.04, 0.04, 0.005, '#b06ae8');
  else if (kind === 'koks') b.add('cyl', 0, 0.06, 0, 0.03, 0.18, 0.03, '#7ddc5a').add('ball', 0, -0.05, 0, 0.09, 0.05, 0.09, '#ffffff');
  else {
    const thick = kind === 'tuete' ? 0.05 : 0.032;
    b.add('cyl', 0, 0.12, 0, thick, 0.06, thick, '#d8913a');
    if (kind === 'tuete') b.add('cone', 0, -0.03, 0, 0.075, 0.24, 0.075, '#f4f1e6', Math.PI);
    else b.add('cyl', 0, 0.01, 0, thick, 0.17, thick, '#f8f6ee');
    b.add('ball', 0, kind === 'tuete' ? -0.16 : -0.085, 0, thick * 1.15, 0.04, thick * 1.15, '#ff6a1f');
  }
  const m = b.mesh(undefined, true, false);
  if (['bier', 'cola', 'korn', 'schnaps', 'brause'].includes(kind)) m.scale.setScalar(.68); // passt in die Hand
  return m;
}
// Höhe des oberen Rands über der Mitte, in Metern
const TOP = { bier: .13, cola: .15, korn: .165, schnaps: .165, brause: .115, wurst: .22, chips: .19, pilz: .18, pille: .1, schmerz: .1, ana: .1, pappe: .1, koks: .15, kippe: .15, tuete: .15 };
const SMALL = ['pill', 'smoke'];

const V = () => new THREE.Vector3();
const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
// Dreht einen Knochen in Weltkoordinaten so, dass "from" nach "to" zeigt
function aim(bone, from, to) {
  qa.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(qb); bone.parent.getWorldQuaternion(qc);
  bone.quaternion.copy(qc.invert().multiply(qa).multiply(qb));
  bone.updateMatrixWorld(true);
}

export function turnBone(bone, axis, angle) {
  qa.setFromAxisAngle(axis, angle); bone.getWorldQuaternion(qb); bone.parent.getWorldQuaternion(qc);
  bone.quaternion.copy(qc.invert().multiply(qa).multiply(qb)); bone.updateMatrixWorld(true);
}
// Zwei Knochen so beugen, dass das Ende am Ziel liegt; pole gibt die Richtung von Ellbogen/Knie an
export function ik(upper, lower, end, target, pole) {
  const S = upper.getWorldPosition(V()), E = lower.getWorldPosition(V()), H = end.getWorldPosition(V());
  const a = S.distanceTo(E), b = E.distanceTo(H), dir = target.clone().sub(S), d = clamp(dir.length(), Math.abs(a - b) + 0.02, a + b - 0.01); dir.normalize();
  const goal = S.clone().addScaledVector(dir, d);
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const E2 = S.clone().addScaledVector(dir, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos));
  aim(upper, E.sub(S), E2.sub(S));
  const E3 = lower.getWorldPosition(V());
  aim(lower, end.getWorldPosition(V()).sub(E3), goal.sub(E3));
}

export function startConsume(kind, onPuff, onBite) { return { kind, t: 0, dur: DUR[kind] || 2, onPuff, onBite, puffs: 0, bites: 0 }; }

export function endConsume(u) { u.squeeze?.(0); if (!u.prop) return; u.prop.removeFromParent(); u.prop.geometry.dispose(); u.prop = null; }

// Vor dem Mixer: Knochen in den Zustand der Animation zurücksetzen
export function restore(u) { if (!u.saved) return; for (const [bone, q] of u.saved) bone.quaternion.copy(q); u.saved = null; }

export function applyConsume(g, s, dt) {
  const u = g.userData, c = s.consume;
  if (!c || s.ko) { endConsume(u); if (s.ko) s.consume = null; return; }
  c.t += dt;
  if (c.t >= c.dur) { s.consume = null; endConsume(u); return; }
  if (u.prop?.userData.kind !== c.kind) { endConsume(u); u.prop = prop(c.kind); u.prop.userData.kind = c.kind; g.add(u.prop); }
  const type = TYPE[c.kind] || 'drink', t = c.t, env = smooth(0, 0.45, t) * (1 - smooth(c.dur - 0.45, c.dur, t));
  let w = env, tilt = 0;
  if (type === 'drink') tilt = smooth(0.45, 1.0, t) * (1 - smooth(c.dur - 0.9, c.dur - 0.5, t));
  if (type === 'pill') tilt = smooth(0.4, 0.7, t) * (1 - smooth(1.0, 1.3, t));
  if (type === 'eat') {
    const phase = Math.max(0, t - 0.3) / 1.15, k = phase % 1;
    w = env * (k < 0.5 ? 1 : 0.62);
    if (phase >= c.bites + 0.3 && c.bites < 3) { c.bites++; c.onBite?.(); }
    u.head.parent.rotation.x += k >= 0.5 ? Math.sin(t * 16) * 0.06 : 0; // kauen
    u.prop.scale.setScalar(1 - c.bites * 0.2);
  }
  if (type === 'smoke') {
    const k = (t % 3) / 3;
    w = env * (smooth(0, 0.14, k) * (1 - smooth(0.45, 0.6, k)) * 0.82 + 0.18);
    tilt = k > 0.55 && k < 0.85 ? 0.45 : 0;
  }

  const [upper, lower, hand, head] = u.arm;
  u.saved = [upper, lower, hand, head].map(b => [b, b.quaternion.clone()]);
  g.updateMatrixWorld(true);
  const gq = g.getWorldQuaternion(new THREE.Quaternion());
  const fwd = V().set(0, 0, 1).applyQuaternion(gq), right = V().set(-1, 0, 0).applyQuaternion(gq), up = V().set(0, 1, 0);
  if (tilt) { // Kopf in den Nacken
    qa.setFromAxisAngle(right, tilt * 0.45); head.getWorldQuaternion(qb); head.parent.getWorldQuaternion(qc);
    head.quaternion.copy(qc.invert().multiply(qa).multiply(qb)); head.updateMatrixWorld(true);
  }
  const mouth = u.mouth.getWorldPosition(V()), small = SMALL.includes(type), top = TOP[c.kind] || .15;
  // am Mund: die Achse des Gegenstands zeigt vom Boden zur Öffnung, die Öffnung liegt an den Lippen
  const e = type === 'drink' ? 1.35 - tilt * 1.75 : type === 'eat' ? .25 : .05;
  const axis = fwd.clone().multiplyScalar(-Math.cos(e)).addScaledVector(up, Math.sin(e)).normalize();
  const atMouth = mouth.clone().addScaledVector(fwd, .012).addScaledVector(axis, -top);
  // Hand: Daumen entlang der Achse, Finger nach vorn (beim Kippen nach oben), so liegt die Handfläche außen am Gegenstand
  const fingers = fwd.clone().multiplyScalar(1 - tilt).addScaledVector(up, tilt).addScaledVector(right, -.35);
  if (small) fingers.copy(up).addScaledVector(right, -.5);
  const thumb = small ? fwd.clone().negate().addScaledVector(right, .4) : axis.clone();
  fingers.addScaledVector(thumb.normalize(), -fingers.dot(thumb)).normalize();
  // Grundstellung der Hand: Finger nach -x, Daumen nach +z
  const from = new THREE.Matrix4().makeBasis(V().set(-1, 0, 0), V().set(0, 0, 1), V().set(0, 1, 0));
  const to = new THREE.Matrix4().makeBasis(fingers, thumb, V().crossVectors(fingers, thumb));
  const turn = new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.transpose()));
  const local = small ? V().set(-.165, -.02, .012) : V().set(-GRIP.knuckle, -(GRIP.palm + GRIP.r), .012);
  const scale = u.grip.getWorldScale(V()).x, offset = local.clone().multiplyScalar(scale).applyQuaternion(turn);
  const S = upper.getWorldPosition(V()), E = lower.getWorldPosition(V()), H = hand.getWorldPosition(V());
  const hold = small ? atMouth.clone().addScaledVector(axis, .05) : atMouth;
  const low = H.clone().addScaledVector(fwd, 0.06), goal = hold.clone().sub(offset);
  const pole = right.clone().multiplyScalar(0.7).addScaledVector(up, -1).addScaledVector(fwd, 0.15);
  ik(upper, lower, hand, low.lerp(goal, w), pole);
  // Handgelenk drehen
  const want = turn.clone().multiply(u.grip.quaternion.clone().invert()), now = hand.getWorldQuaternion(new THREE.Quaternion());
  now.slerp(want, env); hand.parent.getWorldQuaternion(qc); hand.quaternion.copy(qc.invert().multiply(now)); hand.updateMatrixWorld(true);
  u.squeeze(small ? .15 : 1);

  // der Gegenstand sitzt fest in der Hand
  const P = u.grip.localToWorld(local.clone()), lie = V().set(0, 0, 1).applyQuaternion(u.grip.getWorldQuaternion(new THREE.Quaternion()));
  if (small) lie.copy(axis).lerp(up, 1 - w).normalize();
  g.worldToLocal(u.prop.position.copy(P));
  u.prop.quaternion.copy(gq.invert()).multiply(qa.setFromUnitVectors(up, lie));
  u.prop.visible = !(type === 'pill' && t > 0.8);

  // Rauch ausatmen
  if (type === 'smoke' && c.t > 1.7 + c.puffs * 3) { c.puffs++; c.onPuff?.(mouth, fwd); }
}
