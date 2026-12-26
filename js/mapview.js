// Große Karte: die Welt ist berechenbar, also kann man auch Unbesuchtes zeigen
import { CHUNK, ROAD, chunkKind } from './world.js';
import { dealerAt } from './drugs.js';
import { seeded } from './util.js';
import { GANGS, zoneOf, regionOf, hasRoad } from './zones.js';
import { edgesAround, RIVERS, LAKES, lake, SITES, WORLD } from './layout.js';
import { DISTRICTS } from './district.js';
import { FRIENDS, home } from './saga.js';

export const KINDS = {
  plot: { c: '#c8e86a', i: '🏗️', n: 'Großes Grundstück' }, bauland: { c: '#c8d87a', i: '🏗️', n: 'Bauland' }, berg: { c: '#a8a694', n: 'Gebirge' },
  downtown: { c: '#a8b0ba' }, cityblock: { c: '#b0aca4' }, cityshops: { c: '#bcb4a4', i: '🛍️', n: 'Läden' }, citypark: { c: '#79b458', i: '🌳', n: 'Park' }, rathaus: { c: '#d8cdb4', i: '🏛️', n: 'Rathaus' }, casino: { c: '#b88a94', i: '🎰', n: 'Casino' }, strip: { c: '#c88ab0', i: '💃', n: 'Stripclub' }, mainstreet: { c: '#c4bca8', i: '🛍️', n: 'Läden' }, villen: { c: '#93cc6a' }, industrie: { c: '#a09a8e', i: '🏭', n: 'Industrie' }, blocks: { c: '#98948a' }, klinik: { c: '#b8d0d4', i: '🏥', n: 'Krankenhaus' }, kirche: { c: '#a4c884', i: '⛪', n: 'Kirche' }, diner: { c: '#c8a89a', i: '🍔', n: 'Diner' }, dorf: { c: '#a4c46a' }, saloon: { c: '#b89a6a', i: '🥃', n: 'Saloon' }, saegewerk: { c: '#b49a6a', i: '🪚', n: 'Sägewerk' },
  home: { c: '#93c058', i: '🏪', n: 'Kiosk' },
  camp: { c: '#b9b478' },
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
  cabin: { c: '#5f9a3a' },
  suburb: { c: '#79c458' },
  mode: { c: '#d86aaa', i: '👕', n: 'Klamotten' },
  barber: { c: '#3fb8c8', i: '💈', n: 'Friseur' },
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
    this.x = 0; this.z = 0; this.zoom = 0.9; this.last = null;
    // Touch: es zählen nur die Finger, die gerade wirklich aufliegen (nichts kann hängen bleiben)
    const fingers = e => {
      const t = [...e.touches].slice(0, 2);
      if (!t.length) return null;
      const x = t.reduce((a, q) => a + q.clientX, 0) / t.length, y = t.reduce((a, q) => a + q.clientY, 0) / t.length;
      return { id: t.map(q => q.identifier).join(), x, y, d: t.length > 1 ? Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) : 0 };
    };
    let press = null;
    const touch = e => {
      e.preventDefault();
      const now = fingers(e), old = this.last; this.last = now;
      // kurz getippt, ohne zu wischen: das ist ein neues Ziel
      const f = e.touches[0] || e.changedTouches[0];
      if (e.type === 'touchstart') press = e.touches.length > 1 ? null : { x: f.clientX, y: f.clientY, t: performance.now() };
      else if (press && (e.touches.length > 1 || e.type === 'touchcancel' || Math.hypot(f.clientX - press.x, f.clientY - press.y) > 12)) press = null;
      else if (press && e.type === 'touchend') { if (performance.now() - press.t < 600) this.tap(press.x, press.y); press = null; }
      if (!now || !old || now.id !== old.id || e.type !== 'touchmove') return;
      this.pan(now.x - old.x, now.y - old.y);
      if (now.d && old.d) this.scale(now.d / old.d, now.x, now.y); // Finger auseinander = näher ran
      this.redraw();
    };
    for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(t, touch, { passive: false });
    // Maus
    let drag = null, down = null;
    canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; drag = [e.clientX, e.clientY]; down = drag; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag || e.pointerType !== 'mouse') return; if (!e.buttons) { drag = null; return; } this.pan(e.clientX - drag[0], e.clientY - drag[1]); drag = [e.clientX, e.clientY]; this.redraw(); });
    canvas.addEventListener('pointerup', e => { drag = null; if (e.pointerType === 'mouse' && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) this.tap(down[0], down[1]); down = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.scale(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }, { passive: false });
    // Safari soll nicht die ganze Seite zoomen
    for (const t of ['gesturestart', 'gesturechange']) root.addEventListener(t, e => e.preventDefault());
  }
  // Bildschirmpunkt -> Welt; liegt ein Symbol unter dem Finger, gilt genau dessen Ort
  tap(px, py) {
    const at = (x, z) => [(x - this.x) * this.zoom + innerWidth / 2, (z - this.z) * this.zoom + innerHeight / 2];
    let x = this.x + (px - innerWidth / 2) / this.zoom, z = this.z + (py - innerHeight / 2) / this.zoom, best = 26;
    for (const [, ix, iz] of this.icons || []) { const [a, b] = at(ix, iz), d = Math.hypot(a - px, b - py); if (d < best) { best = d; x = ix; z = iz; } }
    this.onTap?.(x, z);
  }
  pan(dx, dy) { this.x -= dx / this.zoom; this.z -= dy / this.zoom; }
  // um den Punkt (cx, cy) zoomen, damit er unter den Fingern bleibt
  scale(f, cx = innerWidth / 2, cy = innerHeight / 2) {
    const zoom = Math.max(0.1, Math.min(4, this.zoom * f));
    this.x += (cx - innerWidth / 2) * (1 / this.zoom - 1 / zoom); this.z += (cy - innerHeight / 2) * (1 / this.zoom - 1 / zoom);
    this.zoom = zoom; this.redraw();
  }
  // höchstens einmal je Bild neu zeichnen
  redraw() { if (!this.waiting) this.waiting = requestAnimationFrame(() => { this.waiting = 0; this.draw(); }); }
  centre() { const p = this.info().player; this.x = p.x; this.z = p.z; this.draw(); }
  // Ausschnitt so wählen, dass die ganze Route drauf ist
  fit(pts) {
    const xs = pts.map(p => p.x), zs = pts.map(p => p.z), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...zs) - Math.min(...zs);
    this.x = Math.min(...xs) + w / 2; this.z = Math.min(...zs) + h / 2;
    this.zoom = Math.max(0.1, Math.min(1.6, (innerWidth - 100) / (w + 40), (innerHeight - 120) / (h + 40)));
  }
  open() { this.root.hidden = false; this.last = null; this.centre(); }
  close() { this.root.hidden = true; }
  draw() {
    if (this.root.hidden) return;
    const { g, cv } = this, w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, 2);
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = w * d; cv.height = h * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#8fbf55'; g.fillRect(0, 0, w, h);
    const z = this.zoom, sx = x => (x - this.x) * z + w / 2, sy = v => (v - this.z) * z + h / 2;
    const x0 = Math.floor((this.x - w / 2 / z) / CHUNK), x1 = Math.floor((this.x + w / 2 / z) / CHUNK);
    const z0 = Math.floor((this.z - h / 2 / z) / CHUNK), z1 = Math.floor((this.z + h / 2 / z) / CHUNK);
    const icons = [];
    const info = this.info();
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      if (cx < WORLD.x0 || cx > WORLD.x1 || cz < WORLD.z0 || cz > WORLD.z1) continue; const kind = chunkKind(cx, cz), k = KINDS[kind] || KINDS.wild, X = sx(cx * CHUNK), Y = sy(cz * CHUNK), s = CHUNK * z;
      const fill = () => g.fillRect(X - 0.5, Y - 0.5, s + 1, s + 1);
      g.fillStyle = k.c; fill();
      if (kind === 'field') { g.fillStyle = '#b39a42'; for (let n = 1; n < 6; n++) g.fillRect(X, Y + n * s / 6, s, Math.max(1, s / 24)); }
      const gang = GANGS[zoneOf(cx, cz)];
      if (gang && true) { g.globalAlpha = 0.5; g.fillStyle = gang.color; fill(); g.globalAlpha = 1; }
      g.fillStyle = '#6d6a68'; if (hasRoad(cx, cz, 'top')) g.fillRect(X, Y, s + 1, ROAD * z); if (hasRoad(cx, cz, 'left')) g.fillRect(X, Y, ROAD * z, s + 1);
      if (kind === 'lake') { g.fillStyle = '#2f9fd0'; g.beginPath(); g.ellipse(X + 36 * z, Y + 36 * z, 19 * z, 17 * z, 0, 0, 7); g.fill(); }
      if (kind === 'forest') {
        const rr = seeded(cx * 31 + 7, cz * 17 + 3), t = 8 * z;
        g.fillStyle = '#2f6a2a'; g.beginPath();
        for (let n = 0; n < (z < 0.5 ? 6 : 16); n++) { const x = X + (n % 4 + 0.15 + rr() * 0.7) * s / 4, y = Y + ((n / 4 | 0) + 0.15 + rr() * 0.7) * s / 4; g.moveTo(x, y - t * 0.7); g.lineTo(x + t * 0.55, y + t * 0.4); g.lineTo(x - t * 0.55, y + t * 0.4); }
        g.fill();
      }
      if (kind !== 'forest') for (const [x, v, bw, bh, col] of info.shapes(cx, cz)) { g.fillStyle = col; g.fillRect(sx(x), sy(v), bw * z, bh * z); g.strokeStyle = '#0005'; g.lineWidth = 1; g.strokeRect(sx(x), sy(v), bw * z, bh * z); }
      if (z > 1.3 && hasRoad(cx, cz, 'top')) { g.fillStyle = '#ffffffcc'; g.font = `700 ${Math.min(13, 6 * z)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(street(cx, cz), X + s / 2, Y + ROAD * z / 2); }
      // weit herausgezoomt nur noch die wichtigen Orte
      if (k.i && (z > 0.55 || ['plot', 'police', 'rathaus', 'casino', 'klinik', 'home', 'bauland', 'saloon'].includes(kind))) {
        // Flecken nur einmal beschriften, Symbole nicht in Reih und Glied
        const rr = seeded(cx * 11 + 2, cz * 19 + 4), j = kind === 'plot' ? 0 : 15;
        if (!LOOSE.has(kind) || (chunkKind(cx - 1, cz) !== kind && chunkKind(cx, cz - 1) !== kind)) icons.push([k.i, cx * CHUNK + 36 + rr.range(-j, j), cz * CHUNK + 36 + rr.range(-j, j), kind === 'plot' ? 30 : 22]);
      }
    }
    // Landstraßen und Waldwege
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#3f8fb8'; g.lineWidth = Math.max(3, 15 * z); for (const r of RIVERS) { g.beginPath(); r.forEach((p, i) => i ? g.lineTo(sx(p.x), sy(p.z)) : g.moveTo(sx(p.x), sy(p.z))); g.stroke(); }
    g.fillStyle = '#3f8fb8'; for (const l of LAKES) { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283, k = 1 + Math.sin(a * 3 + l.s) * .09 + Math.sin(a * 5 + l.s * 2.3) * .05; const X = sx(l.x + Math.cos(a) * l.rx * k), Y = sy(l.z + Math.sin(a) * l.rz * k); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.fill(); }
    for (const e of edgesAround(x0, z0, x1, z1)) {
      g.strokeStyle = e.road ? '#5f5c5a' : '#b59a68'; g.lineWidth = Math.max(1.5, (e.road ? 9 : 4) * z);
      g.beginPath(); e.pts.forEach((q, i) => i ? g.lineTo(sx(q.x), sy(q.z)) : g.moveTo(sx(q.x), sy(q.z))); g.stroke();
    }
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) { const d = dealerAt(cx, cz); if (d && z > 0.65) icons.push(['🕶️', d.x, d.z, 20]); }
    // Ortsnamen, eigene Grundstücke
    for (const [x, v, w2, h2] of info.lands || []) { g.strokeStyle = '#ffd21f'; g.lineWidth = 3; g.strokeRect(sx(x), sy(v), w2 * z, h2 * z); }
    for (const l of [...SITES.filter(s => s.grid || s.gang || s.type === 'home').map(s => ({ n: s.gang ? `${GANGS[s.gang].i} ${s.name}` : s.name, x: (s.x0 + s.x1 + 1) * 32, z: s.z0 * 64 - 26, b: s.grid })), ...LAKES.map(l => ({ n: l.n, x: l.x, z: l.z, w: 1 }))]) { if (z < .3 && !l.b) continue; const X = sx(l.x), Y = sy(l.z); g.font = `800 ${l.b ? 16 : 13}px sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = l.w ? '#1c4a6a' : '#000'; g.strokeText(l.n, X, Y); g.fillStyle = '#fff'; g.fillText(l.n, X, Y); }
    if (info.route) {
      g.lineJoin = g.lineCap = 'round';
      for (const [col, lw] of [['#fff', 9], ['#ff3fa4', 5]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); info.route.forEach((q, i) => i ? g.lineTo(sx(q.x), sy(q.z)) : g.moveTo(sx(q.x), sy(q.z))); g.stroke(); }
      const end = info.route[info.route.length - 1]; icons.push(['📍', end.x, end.z, 30]);
    }
    for (const id of Object.keys(FRIENDS)) { const h = home(id); icons.push(['🤝', h.x, h.z - 8, 22, z > 0.9 ? FRIENDS[id].n : '']); }
    if (info.mark) icons.push(['⭐', info.mark.x, info.mark.z, 30]);
    icons.push(['🛵', info.moped.x, info.moped.z, 22]);
    icons.push(['🛻', info.truck.x, info.truck.z, 24]);
    icons.push(['🔑', 36, 20, 28, 'Mein Trailer']); for (const [i, x, v] of info.houses || []) icons.push([i, x, v, 22]); // zuletzt, damit nichts darüber liegt
    g.textAlign = 'center'; g.textBaseline = 'middle';
    this.icons = icons;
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
