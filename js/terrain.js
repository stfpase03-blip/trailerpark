// Hügel: nur in den Naturkacheln, an Straßen und Grundstücken läuft alles flach aus
import { seeded } from './util.js';
import { chunkKind, CHUNK, ROAD } from './world.js';
import { hasRoad } from './zones.js';

export const HILLY = new Set(['wild', 'forest']);
const cache = new Map();
function info(cx, cz) {
  const k = cx + ',' + cz;
  let v = cache.get(k);
  if (!v) cache.set(k, v = { kind: chunkKind(cx, cz), top: hasRoad(cx, cz, 'top'), left: hasRoad(cx, cz, 'left') });
  return v;
}
const lattice = new Map();
function dot(i, j) {
  const k = i * 65536 + j;
  let v = lattice.get(k);
  if (v === undefined) lattice.set(k, v = seeded(i + 511, j - 377)());
  return v;
}
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  let u = x - i, v = z - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
  return (dot(i, j) * (1 - u) + dot(i + 1, j) * u) * (1 - v) + (dot(i, j + 1) * (1 - u) + dot(i + 1, j + 1) * u) * v;
}
// Abstand zu einem Rechteck
const rect = (x, z, x1, z1, x2, z2) => Math.hypot(Math.max(x1 - x, 0, x - x2), Math.max(z1 - z, 0, z - z2));
export function height(x, z) {
  const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), own = info(cx, cz);
  if (!HILLY.has(own.kind)) return 0;
  const RAMP = 17;
  let d = RAMP;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const n = info(cx + a, cz + b), X = (cx + a) * CHUNK, Z = (cz + b) * CHUNK;
    if (!HILLY.has(n.kind)) d = Math.min(d, rect(x, z, X, Z, X + CHUNK, Z + CHUNK) - 1);
    if (n.top) d = Math.min(d, rect(x, z, X, Z, X + CHUNK, Z + ROAD) - 1.5);
    if (n.left) d = Math.min(d, rect(x, z, X, Z, X + ROAD, Z + CHUNK) - 1.5);
  }
  // Lichtung für den Wohnwagen im Wald
  if (own.kind === 'forest') d = Math.min(d, Math.hypot(x - cx * CHUNK - 36, z - cz * CHUNK - 38) - 9);
  if (d <= 0) return 0;
  const m = Math.min(1, d / RAMP), big = noise(x / 27, z / 27), fine = noise(x / 11 + 40, z / 11);
  return m * m * (3 - 2 * m) * (0.6 + big * big * 9 + fine * 1.6);
}
