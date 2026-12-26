// The seat of things on the bent island (src/ui/view.js): the app's own view, on an empty screen that only remembers where pictures were put.
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './roads.js'; import './glow.js'; import './board.js'; import './scene.js'; import './sea.js'; import './sky.js'; import '../design/round10/page/parts.js'; import '../design/round85-ports5/app/sizes.js';
// ---- an empty screen
const drawn = [], ctx = canvas => new Proxy({ canvas }, { get: (t, k) => k in t ? t[k] : k === 'drawImage' ? (i, ...a) => { if (i?.name) drawn.push([i.name, ...a, canvas]); } : k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' ? () => ({ addColorStop() {} }) : k === 'createImageData' || k === 'getImageData' ? (a, b, c, d) => ({ data: new Uint8ClampedArray((c ?? a) * (d ?? b) * 4) }) : k === 'measureText' ? () => ({ width: 1 }) : () => {} });
const node = () => ({ dataset: {}, style: { setProperty() {} }, classList: { toggle() {} }, children: [], on: {}, width: 300, height: 150, getContext() { return this.g ??= ctx(this); }, addEventListener(k, f) { this.on[k] = f; }, append(...c) { this.children.push(...c); }, replaceChildren(...c) { this.children = c; }, insertBefore() {}, remove() {}, setPointerCapture() {}, get firstChild() { return this.children[0]; } });
Object.assign(globalThis, { document: { createElement: node }, addEventListener() {}, devicePixelRatio: 3 }); await import('./ui/easel.js'); await import('./ui/view.js');
for (const n of [1, 2, 3]) for (const t of '012345l') OSTOJA_PARTS[`wies${n}-${t}`] = [136, 90];      // the village of round 39
const art = Object.fromEntries(Object.entries(OSTOJA_PARTS).map(([name, [width, height]]) => [name, { name, width, height }]));
const screen = () => { const box = node(), kids = Array.from({ length: 7 }, node); kids[1].append(node(), node(), node()); kids[1].children[1].append(node(), node()); Object.assign(box, { offsetWidth: 360, offsetHeight: 740, getBoundingClientRect: () => ({ left: 0, top: 0, width: 360 }) }); Object.defineProperty(box, 'children', { get: () => kids }); let got = null; const off = new AbortController(), V = OstojaView.create(box, art, { tap: (x, y, px) => { got = [x, y, px]; }, safe: () => ({ top: 44, bottom: 74 }), signal: off.signal });
  return { V, off, tap(x, y) { got = null; const e = { pointerId: 1, type: 'pointerup', clientX: x, clientY: y, target: { closest: () => null } }; box.on.pointerdown(e); box.on.pointerup(e); return got; } }; };
const px = css => { const m = /left:([-\d.]+)px;top:([-\d.]+)px/.exec(css); return [+m[1], +m[2]]; }, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const LOOKS = [{}, { tilt: .18, bend: .05, roll: 0 }, { tilt: .34, bend: .16, roll: .68 }, { tilt: 0, bend: 0, roll: 0 }], MAPS = ['srednia', 'duza', 'ogromna'].flatMap(size => ['wyspa', 'zatoka', 'laguna', 'dluga'].map((shape, i) => [size, shape, i + 3]));

test('numbers and houses of the picture stand exactly where pos() puts the signs, on every map', () => {
  for (const [size, shape, seed] of MAPS) {
    const map = OstojaBoard.settle(OstojaMap.make({ seed, size, shape }), 4), { V, off } = screen(); drawn.length = 0; V.set(map); V.flush();
    const F = OstojaBoard.frame({ ...OstojaView.LOOK, ...map }, V.W), S = Math.min(3, 4096 / Math.max(F.w, F.h), Math.sqrt(1.5e6 / (F.w * F.h))), seats = list => drawn.filter(d => list.includes(d[0]) && d.length === 6).map(([name, x, y, w, h]) => [name, (x + w / 2) / S, (y + h) / S]), fine = .5 / (1.7 * 3);      // S: the view's canvas pixels per picture pixel; fine: half a pixel of the screen at the closest zoom
    const numbers = seats(['nr-plotno']); assert.equal(numbers.length, map.cells.filter(c => c.n).length, size);
    for (const c of map.cells) if (c.n) { const at = px(V.pos(c.q / 2 + .5, c.r * .54 + .36 + .13)); assert.ok(numbers.some(([, x, y]) => near(at, [x, y]) < fine), `${size} ${shape}: number at ${c.q},${c.r}`); }
    const { corner, ENDS } = OstojaBoard, quay = h => map.ports.some(p => ENDS[p.e].some(i => near(corner(p, i), corner(h, h.c)) < .05)), own = map.houses.filter(h => !quay(h));      // (a house at a harbour is part of the harbour's picture)
    assert.ok(own.length > 0); for (const h of own) { const { name, x, y, ax, ay } = OstojaBoard.home(map.cells, h), at = px(V.pos(x, y)); assert.ok(drawn.some(([n, a, b, u, v]) => n === `${name}-${h.team}` && near(at, [(a + ax * u) / S, (b + ay * v) / S]) < fine), `${size} ${shape}: house at ${h.q},${h.r},${h.c}`); } off.abort();
  }
});

test('a tap comes back to the place under the finger, at every zoom, on every map and look', () => {
  for (const [size, shape, seed] of MAPS) for (const look of LOOKS) {
    const map = { ...OstojaMap.make({ seed, size, shape }), houses: [], roads: [], ...look }, { V, off, tap } = screen(); V.set(map); V.flush(); const R = OstojaBoard.rng(seed);
    for (const z of [V.z, 96 / V.W, 1.7]) for (let i = 0; i < 40; i++) {
      const c = map.cells[Math.floor(R() * map.cells.length)], p = [c.q / 2 + .5 + (R() - .5) * .9, c.r * .54 + .36 + (R() - .5) * .6]; V.look(p[0], p[1], z);
      const [u, v] = px(V.pos(...p)), got = tap(V.x + u * V.z, V.y + v * V.z); assert.ok(got, 'no tap'); assert.ok(near(got, p) * got[2] * 3 < .5, `${size} ${shape} z ${z}: ${p} came back as ${got}`);
    }
    off.abort();
  }
});

test('along(): a marker lies on the bent edge, from corner to corner', () => {
  const map = OstojaBoard.settle(OstojaMap.make({ seed: 30, size: 'ogromna' }), 6), { V, off } = screen(); V.set(map); V.flush();
  for (const c of map.cells) for (const e of Object.keys(OstojaBoard.ENDS)) {
    const [a, b] = OstojaBoard.ENDS[e].map(i => px(V.pos(...OstojaBoard.corner(c, i)))), got = V.along({ q: c.q, r: c.r, e });
    assert.ok(near([got.x, got.y], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) < .02 * V.W); assert.ok(Math.abs(got.length - near(a, b)) < .05); assert.ok(Math.abs(got.angle - Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) < .05);
  }
  off.abort();
});

test('the island fits its picture: no field is bent out of it, and there is room around for trees and cliffs', () => {
  for (const [size, shape, seed] of MAPS) { const map = OstojaMap.make({ seed, size, shape }), W = map.cells.length < 45 ? 150 : 105, F = OstojaBoard.frame({ ...map, ...OstojaView.LOOK }, W); assert.ok(F.box[0] > W * .3 && F.box[2] < F.w - W * .3 && F.box[1] > W && F.box[3] < F.h - W * .8, JSON.stringify(F)); assert.ok(F.w < 4096 && F.h < 4096); }
});

test('the whole island is on the screen, every field of it, on the largest maps too', () => {
  for (const [size, shape, seed] of MAPS) { const map = OstojaMap.make({ seed, size, shape }), { V, off } = screen(); V.set(map); V.flush(); V.whole(); for (const c of map.cells) { const [u, v] = px(V.pos(...OstojaBoard.centre(c))), x = V.x + u * V.z, y = V.y + v * V.z; assert.ok(x > 0 && x < 360 && y > 44 && y < 740 - 74, `${size} ${shape}: field ${c.q},${c.r} at ${x},${y}`); } off.abort(); }
});
