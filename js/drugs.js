// Stoff, Wirkung und Straßendealer. Alles erfunden und überzeichnet: reine Spielmechanik
import { seeded } from './util.js';
import { siteAt, chunkKind } from './layout.js';

export const DRUGS = {
  tuete: { n: 'Knuffelkraut', i: '🌿', p: 8, sec: 60, d: 'Du erholst dich viel schneller. Dafür langsam und Fressflash.' },
  koks: { n: 'Frostzucker', i: '❄️', p: 25, sec: 90, d: 'Kein Hunger, mehr Energie, höher springen. Danach Absturz.' },
  brause: { n: 'Zappelpulver', i: '⚡', p: 18, sec: 45, d: 'Rennen und schlagen wie irre. Kostet Gesundheit.' },
  pille: { n: 'Knutschkugeln', i: '💊', p: 12, sec: 60, d: 'Alle haben sich lieb, keiner haut dich. Macht durstig.' },
  pappe: { n: 'Bunte Schnipsel', i: '🌈', p: 15, sec: 60, d: 'Die Welt dreht völlig durch. Laune bis zum Anschlag.' },
  pilz: { n: 'Wackelpilze', i: '🍄', p: 10, sec: 45, d: 'Alle haben plötzlich Riesenköpfe.' },
  schmerz: { n: 'Watteperlen', i: '🩹', p: 14, sec: 60, d: 'Du steckst fast alles weg. Etwas träge.' },
  ana: { n: 'Muckifix', i: '💪', p: 30, sec: 60, d: 'Du wirst breiter und haust doppelt so hart zu.' },
};

const NAMES = ['Ali B.', 'Schnupfen-Sven', 'Tante Gisela', 'Der Lange', 'Mofa-Mike', 'Brillen-Bert', 'Zahnlos-Zoran', 'Nachtschicht-Nadine', 'Opa Krümel', 'Flüster-Flo'];
const mod = (a, n) => ((a % n) + n) % n;

// Feste Stammplätze: in jeder neunten Kachel steht jemand mit eigenem Angebot
export function dealerAt(cx, cz) {
  if (cx === 0 && cz === 0) return { key: '0,0', name: 'Kalle', x: 59, z: 47, offer: ['tuete', 'pille', 'pilz', 'schmerz'], factor: 1 };
  if (mod(cx, 3) !== 1 || mod(cz, 3) !== 2 || !siteAt(cx, cz) || ['villen', 'klinik', 'kirche', 'police'].includes(chunkKind(cx, cz))) return null;
  const r = seeded(cx * 5 + 3, cz * 5 + 1), ids = Object.keys(DRUGS), offer = [];
  if (cx === 13 && cz === 2) offer.push('koks', 'brause', 'ana', 'pappe'); // die Ecke neben deinem Grundstück
  else while (offer.length < 4) { const id = r.pick(ids); if (!offer.includes(id)) offer.push(id); }
  return { key: `${cx},${cz}`, name: cx === 13 && cz === 2 ? 'Schnupfen-Sven' : r.pick(NAMES), x: cx * 64 + 11.5, z: cz * 64 + 12, offer, factor: cx === 13 && cz === 2 ? 1 : r.range(0.75, 1.35) };
}
export const priceOf = (dealer, id) => Math.max(1, Math.round(DRUGS[id].p * dealer.factor));
