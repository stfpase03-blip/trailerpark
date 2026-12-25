// Große Karte: die Welt ist berechenbar, also kann man auch Unbesuchtes zeigen
import { CHUNK, ROAD, chunkKind, PLOT } from './world.js';
import { dealerAt } from './drugs.js';
import { seeded } from './util.js';
import { GANGS, zoneOf, regionOf, hasRoad } from './zones.js';
import { edgesAround, isRiver, riverZ } from './layout.js';
import { FRIENDS, home } from './saga.js';

export const KINDS = {
  plot: { c: '#c8e86a', i: '🏠', n: 'Dein Grundstück' },
  home: { c: '#93c058', i: '🏪', n: 'Kiosk' },
  camp: { c: '#b9b478', i: '🚐', n: 'Trailerpark' },
  market: { c: '#a7a9a0', i: '🏪', n: 'Kiosk' },
  police: { c: '#8fb0e8', i: '🚓', n: 'Polizei' },
  gunshop: { c: '#8a7a5a', i: '🔫', n: 'Waffenladen' },
  baumarkt: { c: '#f0a455', i: '🧱', n: 'Baumarkt' },
  junk: { c: '#b09468', i: '🔩', n: 'Schrottplatz' },
  forest: { c: '#4f8a3a', n: 'Wald (Holz)' },
  field: { c: '#d3b95a', n: 'Feld' },
  lake: { c: '#8fc25a', i: '🎣', n: 'Tümpel' },
  party: { c: '#a9a35e', i: '🎉', n: 'Party-Ecke' },
  park: { c: '#8fbf55' },
  wild: { c: '#7cab3e' },
  cabin: { c: '#5f9a3a', i: '🛖', n: 'Waldhütte' },
  suburb: { c: '#79c458' },
  mode: { c: '#d86aaa', i: '👕', n: 'Klamotten' },
  slum: { c: '#8a7a5c', i: '⛺', n: 'Zeltlager' },
  friend: { c: '#93b85a' },
  puff: { c: '#e0507a', i: '💋', n: 'Puff' },
  hq: { c: '#7a5a9a', i: '🏴', n: 'Gang-Quartier' },
  schrott: { c: '#b09468', i: '♻️', n: 'Hehler' },
  farm: { c: '#c9a94a', i: '🚜', n: 'Acker' },
  tanke: { c: '#4fb0a0', i: '⛽', n: 'Tankstelle' },
  playground: { c: '#d8c48c', i: '🛝', n: 'Spielplatz' },
  bolz: { c: '#6f9a45', i: '⚽', n: 'Bolzplatz' },
};

const A = ['Pfand', 'Dosen', 'Jogginghosen', 'Grill', 'Kippen', 'Gartenzwerg', 'Wellblech', 'Mettwurst', 'Sperrmüll', 'Flamingo', 'Bierkasten', 'Schrott'];
const B = ['weg', 'gasse', 'ring', 'allee', 'platz', 'kamp', 'winkel', 'acker'];
const street = (cx, cz) => A[Math.abs(cx * 7 + cz * 13) % A.length] + B[Math.abs(cx * 3 + cz * 5) % B.length];

// Ecken der Flächen verrutscht, damit die Karte nicht wie Karopapier aussieht (an Straßen bleiben sie gerade)
function corner(i, j) {
  if (hasRoad(i, j, 'top') || hasRoad(i - 1, j, 'top') || hasRoad(i, j, 'left') || hasRoad(i, j - 1, 'left')) return [i * CHUNK, j * CHUNK];
  const r = seeded(i * 7 + 501, j * 3 - 77);
  return [i * CHUNK + r.range(-24, 24), j * CHUNK + r.range(-24, 24)];
}
const LOOSE = new Set(['field', 'camp', 'junk', 'wild', 'forest', 'farm', 'slum', 'suburb', 'tanke', 'bolz', 'playground']);

export class BigMap {
  constructor(root, canvas, info) {
    this.root = root; this.cv = canvas; this.g = canvas.getContext('2d'); this.info = info;
    this.x = 0; this.z = 0; this.zoom = 0.9; this.points = new Map();
    canvas.addEventListener('pointerdown', e => { this.points.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture?.(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      const old = this.points.get(e.pointerId); if (!old) return;
      const now = [e.clientX, e.clientY], other = [...this.points].find(([id]) => id !== e.pointerId)?.[1];
      if (other) this.scale(Math.hypot(now[0] - other[0], now[1] - other[1]) / (Math.hypot(old[0] - other[0], old[1] - other[1]) || 1));
      else { this.x -= (now[0] - old[0]) / this.zoom; this.z -= (now[1] - old[1]) / this.zoom; }
      this.points.set(e.pointerId, now); this.draw();
    });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => this.points.delete(e.pointerId));
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.scale(e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
  }
  scale(f) { this.zoom = Math.max(0.3, Math.min(4, this.zoom * f)); this.draw(); }
  centre() { const p = this.info().player; this.x = p.x; this.z = p.z; this.draw(); }
  // Ausschnitt so wählen, dass die ganze Route drauf ist
  fit(pts) {
    const xs = pts.map(p => p.x), zs = pts.map(p => p.z), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...zs) - Math.min(...zs);
    this.x = Math.min(...xs) + w / 2; this.z = Math.min(...zs) + h / 2;
    this.zoom = Math.max(0.3, Math.min(1.6, (innerWidth - 100) / (w + 40), (innerHeight - 120) / (h + 40)));
  }
  open() { this.root.hidden = false; this.points.clear(); this.centre(); }
  close() { this.root.hidden = true; }
  draw() {
    if (this.root.hidden) return;
    const { g, cv } = this, w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, 2);
    cv.width = w * d; cv.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#8fbf55'; g.fillRect(0, 0, w, h);
    const z = this.zoom, sx = x => (x - this.x) * z + w / 2, sy = v => (v - this.z) * z + h / 2;
    const x0 = Math.floor((this.x - w / 2 / z) / CHUNK), x1 = Math.floor((this.x + w / 2 / z) / CHUNK);
    const z0 = Math.floor((this.z - h / 2 / z) / CHUNK), z1 = Math.floor((this.z + h / 2 / z) / CHUNK);
    const icons = [];
    const info = this.info();
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const kind = chunkKind(cx, cz), k = KINDS[kind], X = sx(cx * CHUNK), Y = sy(cz * CHUNK), s = CHUNK * z;
      const fill = () => g.fillRect(X - 0.5, Y - 0.5, s + 1, s + 1);
      g.fillStyle = k.c; fill();
      if (kind === 'field') { g.fillStyle = '#b39a42'; for (let n = 1; n < 6; n++) g.fillRect(X, Y + n * s / 6, s, Math.max(1, s / 24)); }
      const gang = GANGS[zoneOf(cx, cz)];
      if (gang && kind !== 'police' && kind !== 'baumarkt') { g.globalAlpha = 0.5; g.fillStyle = gang.color; fill(); g.globalAlpha = 1; }
      g.fillStyle = '#6d6a68'; if (hasRoad(cx, cz, 'top')) g.fillRect(X, Y, s + 1, ROAD * z); if (hasRoad(cx, cz, 'left')) g.fillRect(X, Y, ROAD * z, s + 1);
      if (kind === 'lake') { g.fillStyle = '#2f9fd0'; g.beginPath(); g.ellipse(X + 36 * z, Y + 36 * z, 19 * z, 17 * z, 0, 0, 7); g.fill(); }
      if (kind === 'plot') { g.strokeStyle = '#ffd21f'; g.lineWidth = 3; g.strokeRect(sx(PLOT.x), sy(PLOT.z), PLOT.n * PLOT.cell * z, PLOT.n * PLOT.cell * z); }
      if (kind === 'forest') {
        const rr = seeded(cx * 31 + 7, cz * 17 + 3), t = 8 * z;
        g.fillStyle = '#2f6a2a'; g.beginPath();
        for (let n = 0; n < 16; n++) { const x = X + (n % 4 + 0.15 + rr() * 0.7) * s / 4, y = Y + ((n / 4 | 0) + 0.15 + rr() * 0.7) * s / 4; g.moveTo(x, y - t * 0.7); g.lineTo(x + t * 0.55, y + t * 0.4); g.lineTo(x - t * 0.55, y + t * 0.4); }
        g.fill();
      }
      if (kind !== 'forest') for (const [x, v, bw, bh, col] of info.shapes(cx, cz)) { g.fillStyle = col; g.fillRect(sx(x), sy(v), bw * z, bh * z); g.strokeStyle = '#0005'; g.lineWidth = 1; g.strokeRect(sx(x), sy(v), bw * z, bh * z); }
      if (z > 1.3 && hasRoad(cx, cz, 'top')) { g.fillStyle = '#ffffffcc'; g.font = `700 ${Math.min(13, 6 * z)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(street(cx, cz), X + s / 2, Y + ROAD * z / 2); }
      // weit herausgezoomt nur noch die wichtigen Orte
      if (k.i && (z > 0.55 || ['plot', 'police', 'baumarkt', 'gunshop', 'home', 'market'].includes(kind))) {
        // Flecken nur einmal beschriften, Symbole nicht in Reih und Glied
        const rr = seeded(cx * 11 + 2, cz * 19 + 4), j = kind === 'plot' ? 0 : 15;
        if (!LOOSE.has(kind) || (chunkKind(cx - 1, cz) !== kind && chunkKind(cx, cz - 1) !== kind)) icons.push([k.i, cx * CHUNK + 36 + rr.range(-j, j), cz * CHUNK + 36 + rr.range(-j, j), kind === 'plot' ? 30 : 22]);
      }
    }
    // Landstraßen und Waldwege
    g.lineCap = g.lineJoin = 'round';
    for (let cz = z0 - 1; cz <= z1 + 1; cz++) if (isRiver(cz)) {
      g.strokeStyle = '#3f8fb8'; g.lineWidth = Math.max(3, 15 * z); g.beginPath();
      for (let x = x0 * CHUNK, i = 0; x <= (x1 + 1) * CHUNK; x += 12, i++) i ? g.lineTo(sx(x), sy(riverZ(x, cz))) : g.moveTo(sx(x), sy(riverZ(x, cz)));
      g.stroke();
    }
    for (const e of edgesAround(x0, z0, x1, z1)) {
      g.strokeStyle = e.road ? '#5f5c5a' : '#b59a68'; g.lineWidth = Math.max(1.5, (e.road ? 9 : 4) * z);
      g.beginPath(); e.pts.forEach((q, i) => i ? g.lineTo(sx(q.x), sy(q.z)) : g.moveTo(sx(q.x), sy(q.z))); g.stroke();
    }
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) { const d = dealerAt(cx, cz); if (d && z > 0.65) icons.push(['🕶️', d.x, d.z, 20]); }
    // Ein Name je Park
    const seen = new Set();
    for (let cx = x0 - 2; cx <= x1 + 2; cx++) for (let cz = z0 - 2; cz <= z1 + 2; cz++) {
      const R = regionOf(cx, cz), gang = GANGS[R.gang];
      if ((!gang && R.type !== 'home') || seen.has(R.key) || z < 0.3) continue; seen.add(R.key);
      const name = gang ? `${gang.i} ${gang.n}` : '🤠 Redneck Park';
      if (R.type === 'town' || R.type === 'slum') continue;
      const X = sx((R.centre[0] + 0.5) * CHUNK), Y = sy((R.centre[1] + 0.15) * CHUNK);
      g.font = '800 13px sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(name, X, Y); g.fillStyle = '#fff'; g.fillText(name, X, Y);
    }
    if (info.route) {
      g.lineJoin = g.lineCap = 'round';
      for (const [col, lw] of [['#fff', 9], ['#ff3fa4', 5]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); info.route.forEach((q, i) => i ? g.lineTo(sx(q.x), sy(q.z)) : g.moveTo(sx(q.x), sy(q.z))); g.stroke(); }
      const end = info.route[info.route.length - 1]; icons.push(['📍', end.x, end.z, 30]);
    }
    for (const id of Object.keys(FRIENDS)) { const h = home(id); icons.push([{ ralle: '🧔', tina: '👩‍🔧', kalle: '👴' }[id], h.x, h.z - 8, 22, z > 0.9 ? FRIENDS[id].n : '']); }
    if (info.mark) icons.push(['⭐', info.mark.x, info.mark.z, 30]);
    icons.push(['🛵', info.moped.x, info.moped.z, 22]);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [i, x, v, size, tag] of icons) {
      const X = sx(x), Y = sy(v);
      g.fillStyle = '#ffffffdd'; g.beginPath(); g.arc(X, Y, size * 0.72, 0, 7); g.fill();
      g.font = `${size}px sans-serif`; g.fillStyle = '#000'; g.fillText(i, X, Y + 1);
      if (tag) { g.font = '800 12px sans-serif'; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(tag, X, Y + size); g.fillStyle = '#fff'; g.fillText(tag, X, Y + size); }
    }
    g.save(); g.translate(sx(info.player.x), sy(info.player.z)); g.rotate(Math.PI - info.yaw);
    g.fillStyle = '#ff2f55'; g.strokeStyle = '#fff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 6); g.lineTo(-10, 11); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
}
