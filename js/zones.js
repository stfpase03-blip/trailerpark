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
const FIXED = { '0,0': 'trailer', '1,0': 'suburb', '2,0': 'suburb', '-1,0': 'slum', '-2,0': 'slum' };
for (const [gang, list] of Object.entries({ geier: '0,1 -1,1 0,2 -1,2', kartell: '0,-1 1,-1 0,-2 1,-2', ratten: '1,1 2,1 1,2 2,2', zahn: '-1,-1 -2,-1 -1,-2 -2,-2' })) for (const k of list.split(' ')) FIXED[k] = gang;
export function zoneOf(cx, cz) {
  const rx = Math.floor((cx + 2) / 4), rz = Math.floor((cz + 2) / 4);
  const fixed = FIXED[rx + ',' + rz];
  if (fixed) return fixed;
  // weiter draußen: Gebiete aus 2×2 Vierteln
  const r = seeded(Math.floor(rx / 2) * 5 + 3, Math.floor(rz / 2) * 9 - 1)();
  return r < 0.14 ? 'suburb' : r < 0.26 ? 'slum' : r < 0.58 ? Object.keys(GANGS)[(r * 997 | 0) % 4] : 'trailer';
}
export const local = (cx, cz) => [mod(cx + 2, 4), mod(cz + 2, 4)];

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
