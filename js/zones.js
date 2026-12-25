// Viertel: je 4×4 Kacheln gehören zusammen
import { seeded } from './util.js';
const mod = (a, n) => ((a % n) + n) % n;

export const GANGS = {
  geier: { n: 'Asphalt-Geier', i: '🏍️', color: '#1c1c22', accent: '#d8a02a', drugs: ['brause', 'ana'], rival: 'ratten', bikes: true },
  kartell: { n: 'Jogging-Kartell', i: '👟', color: '#c4262f', accent: '#ffffff', drugs: ['tuete', 'pilz'], rival: 'zahn' },
  ratten: { n: 'Neon-Ratten', i: '🐀', color: '#4fd12f', accent: '#111111', drugs: ['pille', 'pappe'], rival: 'geier' },
  zahn: { n: 'Die Goldzähne', i: '🦷', color: '#e0b21c', accent: '#5a1a6a', drugs: ['koks', 'schmerz'], rival: 'kartell' },
};
export function zoneOf(cx, cz) {
  const rx = Math.floor((cx + 2) / 4), rz = Math.floor((cz + 2) / 4);
  const fixed = { '0,0': 'trailer', '1,0': 'suburb', '-1,0': 'slum', '0,1': 'geier', '0,-1': 'kartell', '1,1': 'ratten', '-1,-1': 'zahn' }[rx + ',' + rz];
  if (fixed) return fixed;
  const r = seeded(rx * 5 + 3, rz * 9 - 1)();
  return r < 0.14 ? 'suburb' : r < 0.26 ? 'slum' : r < 0.58 ? Object.keys(GANGS)[(r * 997 | 0) % 4] : 'trailer';
}
export const local = (cx, cz) => [mod(cx + 2, 4), mod(cz + 2, 4)];
