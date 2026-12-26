// Alle Oberflächen der Welt, beim Start selbst berechnet (keine Bilddateien, keine Lizenzfragen).
// Ein Stapel aus 256er-Kacheln: R = Helligkeit (0.5 = unverändert), G = Rauheit, BA = Normale.
import * as THREE from 'three';

export const N = 256;
export const L = { PAINT: 0, WOOD: 1, STONE: 2, LEAF: 3, SIDING: 4, RIBS: 5, BRICK: 6, CONCRETE: 7, PLASTER: 8, SHINGLE: 9, FABRIC: 10, ASPHALT: 11, DIRT: 12, GRAVEL: 13, GRASS: 14, TILE: 15 };
// Kantenlänge einer Kachel in Metern (Texel-Dichte: 64 bis 256 Pixel je Meter)
export const SIZE = [2, 2, 1.5, 1.2, 2, 1.2, 2, 3, 2, 2, 1, 4, 3, 2, 3, 1.2];
const COUNT = SIZE.length;

// ---------- kachelbares Rauschen ----------
let seed = 9871;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const GRID = Float32Array.from({ length: 8192 }, rand);
function vnoise(x, y, fx, fy, o = 0) {
  const a = x / N * fx, b = y / N * fy, i = a | 0, j = b | 0, u = a - i, v = b - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  const c = (p, q) => GRID[((p % fx) * 131 + (q % fy) * 577 + o * 977) & 8191];
  return (c(i, j) * (1 - s) + c(i + 1, j) * s) * (1 - t) + (c(i, j + 1) * (1 - s) + c(i + 1, j + 1) * s) * t;
}
const fbm = (x, y, f, o) => vnoise(x, y, f, f, o) * .5 + vnoise(x, y, f * 2, f * 2, o + 1) * .3 + vnoise(x, y, f * 4, f * 4, o + 2) * .2;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;

// Steine, Kiesel, Laub: kleine Scheiben, die sich überlappen
function stamps(count, rMin, rMax, fn) {
  const h = new Float32Array(N * N), v = new Float32Array(N * N);
  for (let k = 0; k < count; k++) {
    const cx = rand() * N, cy = rand() * N, r = rMin + rand() * rand() * (rMax - rMin), tone = rand(), a = rand() * 3.14, sq = .55 + rand() * .45, ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(r);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = (x * ca + y * sa) / r, w = (-x * sa + y * ca) / (r * sq), d = u * u + w * w;
      if (d >= 1) continue;
      const i = (((cy + y) | 0) & (N - 1)) * N + (((cx + x) | 0) & (N - 1)), z = fn(d, u, w);
      if (z > h[i]) { h[i] = z; v[i] = tone; }
    }
  }
  return { h, v };
}
// Striche: Grashalme, Stroh, Kratzer
function strokes(count, lMin, lMax, width) {
  const h = new Float32Array(N * N), v = new Float32Array(N * N);
  for (let k = 0; k < count; k++) {
    let x = rand() * N, y = rand() * N; const a = rand() * 6.283, l = lMin + rand() * (lMax - lMin), dx = Math.cos(a), dy = Math.sin(a), tone = rand();
    for (let n = 0; n < l; n++, x += dx, y += dy) for (let w = 0; w < (n < l * .6 ? width : 1); w++) {
      const i = (((y + w) | 0) & (N - 1)) * N + ((x | 0) & (N - 1)), z = .35 + .65 * n / l;
      if (z > h[i]) { h[i] = z; v[i] = tone; }
    }
  }
  return { h, v };
}

// Jede Kachel: fill(x, y) liefert [Helligkeit, Höhe, Rauheit]; die Normale folgt aus der Höhe
function layer(data, index, bump, fill) {
  const H = new Float32Array(N * N), A = new Float32Array(N * N), R = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, v = fill(x, y, i); A[i] = v[0]; H[i] = v[1]; R[i] = v[2]; }
  const off = index * N * N * 4;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = H[y * N + ((x + 1) & 255)] - H[y * N + ((x - 1) & 255)], dy = H[((y + 1) & 255) * N + x] - H[((y - 1) & 255) * N + x];
    const nx = -dx * bump, ny = -dy * bump, l = Math.hypot(nx, ny, 1);
    data[off + i * 4] = clamp(A[i] * .5) * 255; data[off + i * 4 + 1] = clamp(R[i]) * 255;
    data[off + i * 4 + 2] = (nx / l * .5 + .5) * 255; data[off + i * 4 + 3] = (ny / l * .5 + .5) * 255;
  }
}

function build() {
  const data = new Uint8Array(N * N * 4 * COUNT);
  // Lack: feine Apfelsinenhaut, große blasse Flecken
  layer(data, L.PAINT, .7, (x, y) => { const big = fbm(x, y, 4, 1), fine = vnoise(x, y, 90, 90, 4); return [.9 + big * .2 + (fine - .5) * .05, fine * .3 + big * .3, .55 + big * .15]; });
  // Holz: Bretter 14 cm, Maserung längs, Fugen
  {
    const boards = 14;
    layer(data, L.WOOD, 2.6, (x, y) => {
      const p = y / N * boards, row = p | 0, f = p - row, shift = GRID[row * 7] * N, xx = (x + shift) % N;
      const gap = smooth(0, .07, f) * smooth(1, .93, f), end = Math.abs(((x + shift * 3) % (N / 1)) - N / 2) < 1.2 ? .55 : 1;
      const ring = Math.sin((f * 3 + vnoise(xx, y, 3, 40, row) * 3) * 6.283) * .5 + .5, grain = vnoise(xx, y, 6, 128, 5 + row);
      const a = (.72 + GRID[row * 13 + 3] * .3 + ring * .14 + grain * .22) * (.45 + gap * .55) * end;
      return [a, gap * .7 + grain * .15 + (end < 1 ? -.3 : 0), .62 + grain * .25];
    });
  }
  // Stein, Guss, gestrichenes Grau: körnig mit Sprenkeln
  layer(data, L.STONE, 2.2, (x, y) => { const g = vnoise(x, y, 128, 128, 7), m = fbm(x, y, 8, 9), big = vnoise(x, y, 3, 3, 12); return [.82 + m * .3 + (g - .5) * .22 + (big - .5) * .14, m * .7 + g * .2, .7 + g * .2]; });
  // Laub
  {
    const s = stamps(1500, 4, 11, (d, u) => .4 + (1 - d) * .4 + u * .2);
    layer(data, L.LEAF, 3, (x, y, i) => [.4 + s.h[i] * .75 + s.v[i] * .25, s.h[i], .75]);
  }
  // Stülpschalung: Bretter 20 cm mit Schattenkante
  layer(data, L.SIDING, 4, (x, y) => {
    const p = y / N * 10, row = p | 0, f = p - row, n = vnoise(x, y, 8, 64, 20 + row), edge = smooth(0, .08, f), streak = vnoise(x, y, 48, 3, 22);
    return [(.9 + n * .12 + GRID[row * 5] * .06) * (.62 + .38 * edge) * (1.02 - .06 * f) * (.95 + streak * .1), (1 - f) * .8 * edge + n * .05, .55 + n * .2];
  });
  // Wellblech: Rippen 15 cm
  layer(data, L.RIBS, 3.4, (x, y) => {
    const w = Math.sin(x / N * 8 * 6.283), n = fbm(x, y, 6, 30), streak = vnoise(x, y, 64, 2, 33), row = (y / N * 2) % 1, seam = row < .012 ? .7 : 1;
    return [(.9 + w * .14 + (n - .5) * .18 + (streak - .5) * .14) * seam, w * .5 + .5, .42 + n * .3];
  });
  // Ziegel: 25 x 7,1 cm, Läuferverband, Fugen
  layer(data, L.BRICK, 3.2, (x, y) => {
    const rows = 26, cols = 8, p = y / N * rows, row = p | 0, f = p - row, q = x / N * cols + (row % 2) * .5, col = (q | 0) % cols, g = q - (q | 0);
    const m = smooth(.02, .06, g) * smooth(.98, .94, g) * smooth(.07, .17, f) * smooth(.93, .83, f), n = vnoise(x, y, 100, 100, 40), t = GRID[(row * 31 + col * 7) & 8191], burnt = t > .86 ? .62 : 1;
    const brick = (.74 + t * .34) * burnt + (n - .5) * .24, mortar = 1.72 + (n - .5) * .3;
    return [mortar + (brick - mortar) * m, m * (.75 + n * .25), .82 + n * .12];
  });
  // Beton: Poren, Wasserflecken, Haarrisse
  layer(data, L.CONCRETE, 1.6, (x, y) => {
    const g = vnoise(x, y, 128, 128, 50), m = fbm(x, y, 5, 51), stain = smooth(.55, .8, fbm(x, y, 3, 55)), pore = g > .86 ? 1 : 0;
    const crack = smooth(.012, .0, Math.abs(fbm(x, y, 3, 58) - .5)) * smooth(.45, .65, vnoise(x, y, 4, 4, 60));
    return [.9 + m * .2 + (g - .5) * .1 - stain * .13 - pore * .18 - crack * .4, m * .4 - pore * .4 - crack * .6, .75 + g * .2 - stain * .15];
  });
  // Putz: rau, abgeplatzte Stellen
  layer(data, L.PLASTER, 2.4, (x, y) => {
    const g = vnoise(x, y, 90, 90, 61), m = fbm(x, y, 12, 62), big = fbm(x, y, 3, 65);
    return [.92 + (m - .5) * .16 + (g - .5) * .08 + (big - .5) * .2, m * .6 + g * .25, .85];
  });
  // Dachschindeln 30 x 15 cm
  layer(data, L.SHINGLE, 4, (x, y) => {
    const rows = 13, p = y / N * rows, row = p | 0, f = p - row, q = x / N * 7 + GRID[row * 3] , col = q | 0, g = q - col, t = GRID[(row * 17 + col % 7) & 8191], n = vnoise(x, y, 100, 100, 70);
    const gap = smooth(.0, .05, g) * smooth(1, .95, g), lip = smooth(0, .12, f);
    return [(.72 + t * .42 + (n - .5) * .3) * (.55 + .45 * gap) * (.65 + .35 * lip), (1 - f) * lip * gap + n * .2, .8];
  });
  // Stoff: Gewebe
  layer(data, L.FABRIC, 1.5, (x, y) => { const w = (Math.sin(x * 1.57) * Math.sin(y * 1.57)) * .5 + .5, n = fbm(x, y, 8, 75); return [.88 + w * .12 + (n - .5) * .22, w * .5 + n * .2, .95]; });
  // Asphalt: Splitt, Teerflicken, Risse
  {
    const s = stamps(5200, 1, 2.6, d => 1 - d);
    layer(data, L.ASPHALT, 2.4, (x, y, i) => {
      const m = fbm(x, y, 5, 80), patch = smooth(.6, .66, fbm(x, y, 3, 85));
      const crack = smooth(.01, .0, Math.abs(fbm(x, y, 4, 88) - .5)) * smooth(.55, .72, vnoise(x, y, 3, 3, 90));
      return [.82 + s.h[i] * s.v[i] * .55 + (m - .5) * .24 - patch * .2 - crack * .2, s.h[i] * .5 - crack * .35 + patch * .15, .86 - patch * .2 - s.h[i] * s.v[i] * .2];
    });
  }
  // Erde: Krümel und Steinchen
  {
    const s = stamps(1500, 1.5, 6, d => Math.sqrt(1 - d));
    layer(data, L.DIRT, 2.2, (x, y, i) => { const m = fbm(x, y, 6, 95), g = vnoise(x, y, 128, 128, 98), stone = s.h[i] > 0 && s.v[i] > .7 ? 1 : 0; return [.76 + m * .44 + (g - .5) * .2 + stone * (s.v[i] - .7) * 1.4 - (s.h[i] > 0 && !stone ? .06 : 0), m * .6 + s.h[i] * .45, .92]; });
  }
  // Schotter und Kies
  {
    const s = stamps(2600, 2.5, 7, d => Math.sqrt(1 - d * .9));
    layer(data, L.GRAVEL, 2.4, (x, y, i) => { const g = vnoise(x, y, 100, 100, 99), m = fbm(x, y, 4, 101); return [(s.h[i] > 0 ? .62 + s.v[i] * .72 + s.h[i] * .12 : .5) + (g - .5) * .2 + (m - .5) * .2, s.h[i] + g * .1, .8]; });
  }
  // Grasboden: Halme von oben, Klee, trockene Stellen
  {
    const s = strokes(3400, 7, 19, 2), c = stamps(240, 2, 5, d => 1 - d);
    layer(data, L.GRASS, 2.4, (x, y, i) => { const m = fbm(x, y, 5, 105); return [.46 + s.h[i] * .72 + s.v[i] * .28 + (m - .5) * .34 + c.h[i] * .18, s.h[i] + m * .3, .88]; });
  }
  // Fliesen und Gehwegplatten
  layer(data, L.TILE, 2, (x, y) => {
    const p = x / N * 2, q = y / N * 2, f = p % 1, g = q % 1, m = smooth(.004, .018, f) * smooth(.996, .982, f) * smooth(.004, .018, g) * smooth(.996, .982, g), t = GRID[((p | 0) * 41 + (q | 0) * 67) & 8191], n = fbm(x, y, 16, 110), dot = vnoise(x, y, 120, 120, 113) > .84 ? .86 : 1;
    return [(.9 + t * .16 + (n - .5) * .22) * (.55 + .45 * m) * dot, m * .8 + n * .12, .72 + n * .2];
  });
  const t = new THREE.DataArrayTexture(data, N, N, COUNT);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true;
  return t;
}
export const uMaps = { value: build() };
export const TEX_BYTES = N * N * 4 * COUNT * 4 / 3;

// GLSL: Kachel abgreifen und Normale ohne gespeicherte Tangenten verbiegen
export const GLSL = /* glsl */`
float pudH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pudN(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(pudH(i), pudH(i + vec2(1, 0)), f.x), mix(pudH(i + vec2(0, 1)), pudH(i + vec2(1, 1)), f.x), f.y); }
float puddle(vec2 p) { return smoothstep(0.6, 0.66, pudN(p * 0.27) * 0.72 + pudN(p * 0.9) * 0.28); }

uniform highp sampler2DArray uMaps;
vec4 surf(vec2 m, float layer, float size) { return texture(uMaps, vec3(m / size, layer)); }
// Tangentenraum aus den Ableitungen: m sind Meter auf der Fläche, n2 die Normale aus der Kachel
vec3 bumped(vec3 N, vec3 viewPos, vec2 m, vec2 n2) {
  vec3 q0 = dFdx(viewPos), q1 = dFdy(viewPos); vec2 st0 = dFdx(m), st1 = dFdy(m);
  vec3 q1perp = cross(q1, N), q0perp = cross(N, q0);
  vec3 T = q1perp * st0.x + q0perp * st1.x, B = q1perp * st0.y + q0perp * st1.y;
  float det = max(dot(T, T), dot(B, B));
  float s = det == 0.0 ? 0.0 : inversesqrt(det);
  return normalize(T * (n2.x * s) + B * (n2.y * s) + N * sqrt(max(0.05, 1.0 - dot(n2, n2))));
}
`;
