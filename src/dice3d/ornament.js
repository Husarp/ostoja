// Ornaments drawn on a canvas in die units (1 = the side of the die, y up). Red, green and blue are three free layers for the style.
import { PIPS, SIDE } from './kit.js';
import { CIRCLES } from './circles.js';
export async function drawAtlas(draw, C, L, G, F, step) {      // step(): after every side the screen has its turn
  const cv = typeof document === 'undefined' ? globalThis.makeCanvas(C * 3, C * 2) : Object.assign(document.createElement('canvas'), { width: C * 3, height: C * 2 }), c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, C * 3, C * 2);
  if (draw) for (let f = 0; f < 6; f++) { c.save(); const x = f % 3, y = 1 - (f / 3 | 0); c.beginPath(); c.rect(x * C, y * C, C, C); c.clip(); c.translate((x + .5) * C, (y + .5) * C); const k = C * G / (2 * L); c.scale(k, -k); c.lineCap = c.lineJoin = 'round'; c.globalCompositeOperation = 'lighter'; draw(c, SIDE[f], { side: f, L, F, px: 1 / k }); c.restore(); await step?.(); }
  return cv;
}
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// the mirror images under which a side of n pips looks the same
const M = { a: [1, 0, 0, 1], x: [-1, 0, 0, 1], y: [1, 0, 0, -1], r: [-1, 0, 0, -1], d: [0, 1, 1, 0], e: [0, -1, -1, 0], q: [0, 1, -1, 0], w: [0, -1, 1, 0] };
export const SYM = { 1: Object.values(M), 4: Object.values(M), 5: Object.values(M), 6: [M.a, M.x, M.y, M.r], 2: [M.a, M.r, M.d, M.e], 3: [M.a, M.r, M.d, M.e] };
const turn = (m, [x, y]) => [m[0] * x + m[1] * y, m[2] * x + m[3] * y];
// Filigree: the free place between pips and frame is filled with circles that touch each other; each circle later holds a scroll.
// Finding them takes a phone more than a second, so the ones of the picked looks are written down in circles.js (tools/build-dice-circles.mjs); found: where a search puts what it finds, and then nothing is looked up.
export const nameOf = (n, o) => `${n} ${JSON.stringify(Object.entries(o).sort())}`;
export function pack(n, o = {}, found = null) {
  const { half = .4, pip = .12, min = .016, max = .075, keep = [], round = .06, gap = 0, grid = 150, count = 200 } = o, S = SYM[n], known = !found && CIRCLES[nameOf(n, o)], out = [], pts = []; for (let j = 0; j <= grid; j++) for (let i = 0; i <= grid; i++) pts.push([(i / grid * 2 - 1) * half, (j / grid * 2 - 1) * half]);
  const put = (b, v) => { const r = v - gap, seen = []; for (const m of S) { const p = turn(m, pts[b]); if (seen.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6)) continue; seen.push(p); out.push({ x: p[0], y: p[1], r, m, own: S.filter(k => { const z = turn(k, pts[b]); return Math.hypot(z[0] - pts[b][0], z[1] - pts[b][1]) < 1e-6; }).length }); } return seen; };
  if (known) { for (const [b, v] of known) put(b, v); return out; }
  const obs = [...PIPS[n].map(p => [...p, pip]), ...keep], wall = (x, y) => { const h = half - round, a = Math.abs(x) - h, b = Math.abs(y) - h; return round - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0); };
  const free = pts.map(([x, y]) => { let d = wall(x, y); for (const [a, b, r] of obs) d = Math.min(d, Math.hypot(x - a, y - b) - r); for (const m of S) { const [a, b] = turn(m, [x, y]), q = Math.hypot(a - x, b - y) / 2; if (q > half / grid * .9) d = Math.min(d, q); } return d; });
  while (out.length < count) {
    let b = -1, v = min; free.forEach((d, i) => { const w = Math.min(d, max) + 1e-6 * i / pts.length; if (w > v) { v = w; b = i; } }); if (b < 0) break;
    const top = Math.min(free[b], max), r = top - gap, seen = put(b, top); found?.push([b, top]);
    for (const p of seen) pts.forEach(([x, y], i) => { const d = Math.hypot(x - p[0], y - p[1]) - r - gap * 2; if (d < free[i]) free[i] = d; });
  }
  return out;
}
export const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
// a line that swells and thins like a pen stroke
export function stroke(c, pts, w) { for (let i = 0; i < pts.length - 1; i++) { c.beginPath(); c.moveTo(...pts[i]); c.lineTo(...pts[i + 1]); c.lineWidth = Math.max(1e-4, typeof w === 'function' ? w((i + .5) / (pts.length - 1)) : w); c.stroke(); } }
export const leaf = (c, x, y, a, l, w) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .3, w, l * .75, w * .8, l, 0); c.bezierCurveTo(l * .75, -w * .8, l * .3, -w, 0, 0); c.fill(); c.restore(); };
export const flower = (c, x, y, r, n = 6, a = 0) => { for (let i = 0; i < n; i++) leaf(c, x + Math.cos(a + i / n * 6.2832) * r * .22, y + Math.sin(a + i / n * 6.2832) * r * .22, a + i / n * 6.2832, r * .78, r * 1.5 / n); dot(c, x, y, r * .17); };
export function star(c, x, y, r, n = 5, k = .42, a = Math.PI / 2) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const t = a + i * Math.PI / n, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } c.closePath(); c.fill(); }
// the scroll in a circle: it leaves the point where it touches its neighbour, winds in to a bud and sheds leaves outwards
function scroll(c, r, a, w, leaves) {
  const turns = r > .055 ? 1.7 : 1.2, p = [], at = t => { const q = r * (1 - .84 * t ** .8); return [Math.cos(a + t * turns * 6.2832) * q, Math.sin(a + t * turns * 6.2832) * q]; }; for (let i = 0; i <= 60; i++) p.push(at(i / 60)); stroke(c, p, t => w * (1.2 - .65 * t)); dot(c, ...p.at(-1), w * 1.5);
  if (leaves) for (const [t, l, s] of r > .055 ? [[.05, .62, 1], [.20, .60, 1], [.34, .5, 1], [.5, .36, -1], [.66, .26, -1]] : [[.08, .75, 1], [.3, .55, 1]]) { const [x, y] = at(t), [u, v] = at(t + .02), g = Math.atan2(v - y, u - x); leaf(c, x, y, g + s * -.62, r * l * .62, r * .105); leaf(c, x, y, g + s * .62, r * l * .8, r * .13); }
}
export function filigree(c, n, { w = .0105, style = 'white', leaves = true, bud = .024, ...o } = {}) {
  const S = SYM[n], cs = pack(n, o); c.save(); c.globalCompositeOperation = 'lighten'; c.fillStyle = c.strokeStyle = style; const done = [];
  cs.forEach((k, i) => { // draw one circle, then its mirror images with the mirrored pen
    if (k.m !== M.a) return; const near = done.length ? done.reduce((b, q) => { const d = Math.abs(Math.hypot(q.x - k.x, q.y - k.y) - q.r - k.r); return d < b[0] - 1e-6 ? [d, q] : b; }, [9, done[0]]) : null, a = k.own > 1 ? Math.atan2(k.y, k.x) : near ? Math.atan2(near[1].y - k.y, near[1].x - k.x) : Math.atan2(-k.y, -k.x);
    for (const m of S) { c.save(); c.transform(m[0], m[2], m[1], m[3], 0, 0); c.translate(k.x, k.y); const q = Math.min(w, k.r * .22);
      if (k.r < bud) dot(c, 0, 0, Math.min(k.r * .55, w * 1.1)); else if (k.own > 1) flower(c, 0, 0, k.r * .92, k.own > 2 ? 8 : 6, a); else scroll(c, k.r * .96, a, q, leaves);
      c.restore(); }
    for (const p of cs.slice(i, i + S.length)) done.push(p);
  });
  c.restore(); return cs;
}
export function frame(c, h, r, w) { c.beginPath(); c.roundRect(-h, -h, 2 * h, 2 * h, r); c.lineWidth = w; c.stroke(); }
export const ring = (c, x, y, r, w) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = w; c.stroke(); };
export { PIPS, SIDE, rnd };
