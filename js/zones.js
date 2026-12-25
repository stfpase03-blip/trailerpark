// Viertel: je 4×4 Kacheln gehören zusammen
import { seeded } from './util.js';
const mod = (a, n) => ((a % n) + n) % n;

export const GANGS = {
  geier: { n: 'Asphalt-Geier', i: '🏍️', color: '#1c1c22', accent: '#d8a02a', drugs: ['brause', 'ana'], rival: 'ratten', bikes: true },
  kartell: { n: 'Jogging-Kartell', i: '👟', color: '#c4262f', accent: '#ffffff', drugs: ['tuete', 'pilz'], rival: 'zahn' },
  ratten: { n: 'Neon-Ratten', i: '🐀', color: '#4fd12f', accent: '#111111', drugs: ['pille', 'pappe'], rival: 'geier' },
  zahn: { n: 'Die Goldzähne', i: '🦷', color: '#e0b21c', accent: '#5a1a6a', drugs: ['koks', 'schmerz'], rival: 'kartell' },
};
// Kluft: alle einer Gang sehen gleich aus
const base = { tank: false, stain: false, stripes: false, shorts: false, beard: false, shades: false, hair: '#2a1c12' };
export const UNIFORM = {
  geier: { ...base, vest: '#17171c', patch: '#d8a02a', shirt: '#e8e4da', pants: '#2a3350', shoe: '#111114', style: 'cap', capColor: '#17171c', shades: true, beard: true },
  kartell: { ...base, patch: '#ffffff', shirt: '#c4262f', pants: '#c4262f', shoe: '#f4f4f4', stripes: true, style: 'cap', capColor: '#ffffff' },
  ratten: { ...base, vest: '#1a1d1a', patch: '#4fd12f', shirt: '#4fd12f', pants: '#161616', shoe: '#4fd12f', style: 'mohawk', hair: '#4fd12f' },
  zahn: { ...base, patch: '#5a1a6a', shirt: '#e0b21c', pants: '#5a1a6a', shoe: '#e0b21c', style: 'cap', capColor: '#e0b21c', shades: true },
};
// Die Welt besteht aus Orten: Trailerparks, Städtchen, Lager und viel Land dazwischen
const FIXED = {}; // 'cx,cz' -> Ort
function place(type, gang, centre, list) {
  const R = { type, gang, key: type + ':' + centre, centre: centre.split(',').map(Number) };
  for (const k of list.split(' ')) FIXED[k] = R;
  return R;
}
place('home', null, '0,0', '0,0 1,0 0,1 -1,1');
place('park', 'kartell', '0,-3', '0,-3 1,-3 -1,-3 0,-4');
place('park', 'geier', '0,3', '0,3 -1,3 1,3 0,4');
place('park', 'ratten', '3,3', '3,3 4,3 3,4 4,4');
place('park', 'zahn', '-4,-3', '-4,-3 -3,-3 -4,-4 -3,-4');
place('town', null, '4,0', '3,0 4,0 3,1 4,1 3,-1 4,-1 5,0');
place('slum', null, '-3,0', '-3,0 -3,1 -4,0');
place('nature', null, '-1,-1', '-1,-1 -1,-2 0,-2 1,-2 2,-1 -2,-1 2,0 2,1 -2,0 -1,0 0,-1 1,-1 -2,1 -2,-2 1,1 2,2 -1,2 0,2 1,2');

const S = 4, mod2 = new Map();
function seedOf(gx, gz) {
  const k = gx + ',' + gz;
  let v = mod2.get(k);
  if (!v) {
    const r = seeded(gx + 1700, gz - 1300), x = (gx + 0.15 + r() * 0.7) * S, z = (gz + 0.15 + r() * 0.7) * S, t = r();
    const type = t < 0.34 ? 'park' : t < 0.49 ? 'town' : t < 0.57 ? 'slum' : 'nature';
    mod2.set(k, v = { x, z, type, gang: type === 'park' ? Object.keys(GANGS)[r() * 4 | 0] : null, key: k, centre: [Math.floor(x), Math.floor(z)] });
  }
  return v;
}
const BUFFER = { type: 'nature', gang: null, key: 'land', centre: [1e9, 1e9] };
export function regionOf(cx, cz) {
  const fixed = FIXED[cx + ',' + cz];
  if (fixed) return fixed;
  const gx = Math.floor(cx / S), gz = Math.floor(cz / S);
  let best = null, d1 = 1e9, d2 = 1e9;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    const v = seedOf(gx + a, gz + b), d = Math.hypot(cx + 0.5 - v.x, cz + 0.5 - v.z);
    if (d < d1) { d2 = d1; d1 = d; best = v; } else if (d < d2) d2 = d;
  }
  // zwischen zwei Orten liegt offenes Land
  return d2 - d1 < 0.75 ? BUFFER : best;
}
export function zoneOf(cx, cz) {
  const r = regionOf(cx, cz);
  return r.gang || (r.type === 'town' ? 'suburb' : r.type === 'slum' ? 'slum' : 'trailer');
}

// Straßen: jede dritte Linie ist eine Hauptstraße, dazwischen gibt es nur Stücke
export function hasRoad(cx, cz, side) {
  const line = side === 'top' ? cz : cx;
  // Hauptstraßen in ungleichen Abständen, dazu die Wege ums Grundstück
  if ([0, 3, 8].includes(mod(line, 11)) || (cx === 0 && (cz === -1 || cz === 0))) return true;
  return seeded(cx * 13 + (side === 'top' ? 5 : 71), cz * 29 + 1)() < 0.2;
}
// Landschaften in unregelmäßigen Flecken statt Kachel für Kachel
export function patchOf(cx, cz) {
  const S = 2.4, gx = Math.floor(cx / S), gz = Math.floor(cz / S);
  let best = 0, bd = 1e9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const r = seeded(gx + a + 900, gz + b - 900), x = (gx + a + r()) * S, z = (gz + b + r()) * S, d = Math.hypot(cx + 0.5 - x, cz + 0.5 - z);
    if (d < bd) { bd = d; best = r(); }
  }
  return best;
}
