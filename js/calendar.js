// Kalender, Tageslauf, Jahreszeiten und Wetter. Alles in Spielminuten: S.time
import { seeded, clamp } from './util.js';
export const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'], MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const MONTH = 10, DAY = 1440; // ein Monat hat zehn Spieltage
const START = 3; // April
export const LENGTHS = [[6, 'Kurz'], [12, 'Normal'], [24, 'Lang'], [48, 'Sehr lang']]; // Minuten je Spieltag
export const SKIES = { klar: ['☀️', 'Sonnig'], wolkig: ['⛅', 'Wolkig'], regen: ['🌧️', 'Regen'], sturm: ['⛈️', 'Gewitter'], nebel: ['🌫️', 'Nebel'], schnee: ['❄️', 'Schnee'] };
export function when(time) {
  const d = Math.floor(time / DAY), m = time - d * DAY, month = Math.floor(d / MONTH);
  return { d, m, h: m / 60, week: d % 7, dayName: DAYS[d % 7], month, monthName: MONTHS[(month + START) % 12], moy: (month + START) % 12, dom: d % MONTH + 1, clock: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}` };
}
// 0 Winter, 1 Frühling, 2 Sommer, 3 Herbst
export const seasonOf = t => { const m = when(t).moy; return m < 2 || m === 11 ? 0 : m < 5 ? 1 : m < 8 ? 2 : 3; };
export const SEASONS = ['Winter', 'Frühling', 'Sommer', 'Herbst'];
export function weatherAt(time) {
  const slot = Math.floor(time / 300), r = seeded(slot * 3 + 11, 77), v = r(), s = seasonOf(time);
  if (s === 0) return v < .34 ? 'schnee' : v < .6 ? 'wolkig' : v < .7 ? 'nebel' : 'klar';
  if (s === 3) return v < .28 ? 'regen' : v < .33 ? 'sturm' : v < .55 ? 'wolkig' : v < .68 ? 'nebel' : 'klar';
  return v < (s === 2 ? .08 : .17) ? 'regen' : v < (s === 2 ? .14 : .19) ? 'sturm' : v < .42 ? 'wolkig' : v < .46 ? 'nebel' : 'klar';
}
// Sonnenstand: 0 Nacht bis 1 heller Tag; im Winter sind die Tage kürzer
export function daylight(time) { const { h, moy } = when(time), long = 6.1 - Math.cos((moy + .5) / 12 * Math.PI * 2) * 1.6, x = (h - 13) / long; return clamp((1 - x * x) * 1.55 + .12, 0, 1); }
export const sunAngle = time => clamp((when(time).h - 6) / 14, 0, 1) * Math.PI;
// Öffnungszeiten [auf, zu]; über Mitternacht erlaubt. tage: Wochentage, sonst jeden Tag
export const HOURS = { supermarkt: [7, 22], baecker: [5, 18], apotheke: [8, 19], buch: [9, 18], elektro: [9, 19], mode: [9, 19], barber: [9, 18], waffen: [9, 20], baumarkt: [7, 20], bar: [16, 4], strip: [19, 5], casino: [0, 24], puff: [17, 6], rathaus: [8, 16, 5], buero: [8, 18, 5], bank: [8, 17, 5], klinik: [0, 24], police: [0, 24], diner: [5, 24], tanke: [0, 24], werkstatt: [7, 18, 6], kirche: [6, 22], saloon: [14, 3], imbiss: [6, 22] };
export function isOpen(type, time) { const H = HOURS[type]; if (!H) return true; const { h, week } = when(time); if (H[2] && week >= H[2]) return false; return H[1] > H[0] ? h >= H[0] && h < H[1] : h >= H[0] || h < H[1]; }
export const hoursText = type => { const H = HOURS[type]; return !H || H[0] === 0 && H[1] === 24 ? 'rund um die Uhr' : `${H[0]} bis ${H[1] % 24} Uhr${H[2] === 5 ? ', Mo–Fr' : H[2] === 6 ? ', Mo–Sa' : ''}`; };
