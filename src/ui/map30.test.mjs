// Review 4, points 1 to 9: the map (only a new town may move it: src/ui/round58.test.mjs). First the app's part of it (taps, signs, what shines, that nothing moves by itself) on a view that only writes down what it is told; then the view itself (src/ui/view.js) on an empty screen.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import { readFileSync, readdirSync } from 'node:fs'; import '../map.js'; import '../roads.js'; import '../glow.js'; import '../board.js'; import '../scene.js'; import '../sea.js'; import '../sky.js'; import '../../design/round10/page/parts.js'; import '../test-fixtures/harbour-sizes.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const quiet = canvas => new Proxy({ canvas }, { get: (t, k) => k in t ? t[k] : /^create.*(Gradient|Pattern)$/.test(k) ? () => ({ addColorStop() {} }) : /ImageData$/.test(k) ? (a, b, c, d) => ({ data: new Uint8ClampedArray((c ?? a) * (d ?? b) * 4) }) : k === 'measureText' ? () => ({ width: 1 }) : () => {} });
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, children: [], on: {}, width: 300, height: 150, innerHTML: '', offsetWidth: 314, offsetHeight: 620, getContext() { return this.g ??= quiet(this); }, addEventListener(k, f) { this.on[k] = f; }, append(...c) { for (const x of c) { x.parent = this; this.children.push(x); } }, appendChild() {}, replaceChildren(...c) { this.children = []; this.append(...c); }, insertBefore(c) { (this.put ??= []).push(c); }, remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }, setPointerCapture() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 0 }), contains: () => true, get firstChild() { return this.children[0]; } });
for (const n of [1, 2, 3]) for (const t of '012345l') OSTOJA_PARTS[`wies${n}-${t}`] = [136, 90];      // the village of round 39
await import('./save.js'); await import('./app.js'); const R = OstojaRules, M = OstojaMoves, B = OstojaBoard, art = Object.fromEntries(Object.entries(OSTOJA_PARTS).map(([name, [width, height]]) => [name, { name, width, height }]));
Object.assign(globalThis, { document: { createElement: node }, devicePixelRatio: 2.625 }); const heard = {}; globalThis.addEventListener = (k, f) => { heard[k] = f; }; await import('./easel.js'); delete globalThis.OstojaView; await import('./view.js'); const real = globalThis.OstojaView;
// ---- the app over a view that notes every call
let view; const noted = { create: (box, _, o) => { const calls = []; view = { calls, W: 125, z: 1, x: 0, y: 0, html: '', lit: [], tap: o.tap, set() {}, time() {}, signs(h) { this.html = h; }, glow(c) { this.lit.push(c); }, pos: (x, y) => `left:${x}px;top:${y}px`, along: () => ({ x: 40, y: 50, angle: 30, length: 100 }) }; for (const k of ['whole', 'look', 'show', 'zoom']) view[k] = (...a) => calls.push([k, ...a]); return view; } };
function table(o = {}) { globalThis.OstojaView = noted; const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { ...o, log: { report: (k, e) => faults.push(e), step() {} } }); Object.assign(a.st.set, { seed: 25, size: 'duza', shape: 'losowa' }); return { a, st: a.st, DO: a.DO, faults, see() { a.draw(); return kids.map(k => k.innerHTML).join(''); } }; }
const portAt = p => { const s = OstojaMap.STEP[p.e]; return [p.q / 2 + .5 + s[0] * .4, p.r * .54 + .36 + s[1] * .5]; };
async function opening(seed) { const p = table(); if (seed) p.st.set.seed = seed; p.a.begin(true); const g = p.st.game; while (g.s.turn !== 0 || g.s.phase !== 'start') g.s = R.apply(g.s, OstojaBots.choose(R.view(g.s, g.s.turn), 2)); await p.a.run(); p.a.draw(); assert.equal(g.mode?.kind, 'wies'); return { p, g }; }

test('1: a harbour shows its trade during the first placement too, and what was chosen stays', async () => {
  const { p, g } = await opening(), port = g.map.ports[0], ends = M.ENDS[port.e].map(i => M.at(port, i)), [x, y] = portAt(port), far = g.mode.places.find(q => Math.hypot(q.x - x, q.y - y) > 2), list = g.mode.places;
  view.tap(far.x, far.y, 100); assert.equal(g.mode.at, far); view.tap(x, y, 100); assert.equal(g.port, port); assert.equal(g.mode.at, far, 'the chosen place stays'); assert.equal(g.mode.places, list); assert.doesNotMatch(view.html, /class="sign port/); assert.match(p.see(), /class="portinfo/); assert.match(p.see(), /data-a="put"/);
  view.tap(far.x + .1, far.y, 100); assert.equal(g.port, null, 'the next tap on a place closes the bubble'); assert.equal(g.mode.at, far);
  const end = g.mode.places.find(q => Math.hypot(q.x - ends[0][0], q.y - ends[0][1]) < .05); if (end) { view.tap(end.x, end.y, 100); assert.equal(g.mode.at, end, 'a free place comes first where the finger is on it'); assert.equal(g.port, null); }
  g.mode = { kind: 'droga', at: null, places: g.mode.places.slice(0, 0) }; view.tap(x, y, 100); assert.equal(g.port, port, 'also while a road is being placed'); assert.deepEqual(p.faults, []);
});

test('536: a tap-only port fades after five idle seconds; a new choice and permanent signs keep their own timing', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = table(); p.a.begin(false); p.a.draw();
  const g = p.st.game, [first, second] = g.map.ports, tap = port => {
    const [x, y] = portAt(port), step = OstojaMap.STEP[port.e];
    view.tap(x, y - (step[1] < 0 ? .06 * step[1] : 0) - .05, 100);
  };
  g.mode = { kind: 'droga', at: null, places: [] };
  tap(first);
  assert.equal(g.port, first);
  t.mock.timers.tick(4999);
  tap(second);
  t.mock.timers.tick(1);
  assert.equal(g.port, second);
  assert.doesNotMatch(view.html, /port-fade/);
  t.mock.timers.tick(4999);
  assert.doesNotMatch(view.html, /port-fade/);
  assert.match(p.see(), /class="portinfo[^"]*port-fade/);
  t.mock.timers.tick(240);
  assert.equal(g.port, null);
  assert.doesNotMatch(p.see(), /class="portinfo/);

  p.DO.set('look.ports=zawsze');
  tap(first);
  t.mock.timers.tick(6000);
  assert.equal(g.port, first);
  assert.equal((view.html.match(/port sea/g) || []).length, g.map.ports.length);
  p.DO.go('menu'); p.a.draw();
});

test('a water-side harbour tap uses its painted extent, even on a fast second tap', () => {
  const p = table(); p.a.begin(false); p.a.draw();
  const g = p.st.game, port = g.map.ports.find(o => o.v === 2);
  const c = g.g.corners.get(M.cornerId(port, M.ENDS[port.e][0]));
  const map = M.build(M.build(g.map, 0, 'wies', c), 0, 'miasto', c);
  g.s = { ...g.s, map };
  const dock = B.dock(port, 0, true), [l, t, r, b] = B.dockBox(dock, 1);
  const xs = [l + .08 * (r - l), r - .08 * (r - l)], ys = [t + .08 * (b - t), b - .08 * (b - t)];
  const land = (x, y) => g.map.cells.some(o => { const [a, b] = B.centre(o), dx = Math.abs(x - a); return dx < .5 && Math.abs(y - b) < .36 - dx * .36; });
  const point = xs.flatMap(x => ys.map(y => [x, y])).filter(([x, y]) => !land(x, y)).sort((a, b) => Math.hypot(b[0] - dock.x, b[1] - dock.y) - Math.hypot(a[0] - dock.x, a[1] - dock.y))[0];
  assert.ok(point && Math.hypot(point[0] - dock.x, point[1] - dock.y) > .3);
  view.calls.length = 0;
  view.tap(...point, 250); view.tap(...point, 250);
  assert.equal(g.port, port);
  assert.match(p.see(), /class="portinfo/);
  assert.doesNotMatch(view.html, /class="sign port/);
  assert.ok(!view.calls.some(([k]) => ['look', 'whole', 'zoom'].includes(k)));
  p.DO.go('menu'); p.a.draw();
});

test('4: without the circles of free places a tap still finds one, and the chosen one is marked', async () => {
  const { p, g } = await opening(), n = () => (view.html.match(/class="hole /g) || []).length; assert.equal(n(), g.mode.places.length); assert.equal(p.st.play.spots, true, 'on unless switched off'); p.DO.set('play.spots=false'); p.a.draw(); assert.equal(n(), 0);
  const q = g.mode.places[7]; view.tap(q.x + .05, q.y, 100); assert.equal(g.mode.at, q); assert.equal(n(), 0); assert.match(view.html, /class="ghost/); g.mode = { kind: 'droga', at: q, places: [q] }; p.a.draw(); assert.match(view.html, /class="way"/); p.st.tab = 'gra'; p.DO.sheet('settings'); assert.match(p.see(), /Kółka wolnych miejsc/);
});

test('5: nothing lies beside a harbour that is chosen, tapped or lived in: its houses are not laid out like the bottom bar', async () => {
  const { p, g } = await opening(6), dirs = new Set();
  for (const port of g.map.ports) for (const kind of ['wies', 'miasto']) {
    const at = [...g.g.corners.values()].find(c => M.ENDS[port.e].some(i => { const [x, y] = M.at(port, i); return Math.hypot(x - c.x, y - c.y) < .05; })); g.mode = { kind, at, places: [at] }; g.port = null; p.a.draw(); dirs.add(port.e); const tags = [...view.html.matchAll(/class="([^"]*)"/g)].map(m => m[1].split(' ')); assert.ok(!tags.some(l => l.includes('dock')), 'the class of the bottom bar'); assert.equal(tags.filter(l => l.includes('quay')).length, 1, port.e);
    const d = B.dock(port, 0, kind === 'miasto'), css = /class="ghost quay" style="([^"]*)"/.exec(view.html)[1]; assert.ok(css.startsWith(`left:${d.x}px;top:${d.y}px`), `${port.e} ${kind}: where the harbour is painted`); assert.match(css, new RegExp(`translate\\(${((d.flip ? 1 : -1) * d.ax * 100).toString().slice(0, 7)}`), `${port.e} ${kind}: turned round about its foot`);
  }
  assert.equal(dirs.size, 6, 'all six directions'); const port = g.map.ports[0], [x, y] = M.at(port, M.ENDS[port.e][0]), c = [...g.g.corners.values()].find(c => Math.hypot(c.x - x, c.y - y) < .05); g.mode = null; p.DO.set('look.ports=zawsze'); g.port = port; p.a.draw(); assert.equal(view.html.match(/hole still/g).length, 2, 'free: its two corners are ringed');
  g.s = { ...g.s, map: M.build(g.s.map, 1, 'wies', c) }; p.a.draw(); assert.doesNotMatch(view.html, /hole still/, 'held: no rings beside the houses'); assert.match(view.html, /class="sign port/);
});

test('290: the place that is chosen shows the house in a later colour too, by the sea and inland', async () => {
  const { p, g } = await opening(6), corners = [...g.g.corners.values()], port = g.map.ports[0], sea = corners.find(c => M.ENDS[port.e].some(i => { const [x, y] = M.at(port, i); return Math.hypot(x - c.x, y - c.y) < .05; })), land = corners.find(c => c.cells.length === 3 && !g.map.ports.some(o => M.ENDS[o.e].some(i => { const [x, y] = M.at(o, i); return Math.hypot(x - c.x, y - c.y) < .05; })));
  for (const n of Object.keys(art).filter(n => /^(wies|miasto|port).*-1$/.test(n))) { const { width, height } = art[n], k = n.slice(0, -1); art[`${k}x`] = { width, height }; art[`${k}xm`] = { width: width * 2, height }; } g.hues = [7, ...[1, 2, 3, 4, 5].slice(0, g.names.length - 1)];
  for (const at of [sea, land]) for (const kind of ['wies', 'miasto']) { g.mode = { kind, at, places: [at] }; p.a.draw(); assert.match(view.html, at === sea ? /class="ghost quay"/ : /class="ghost at"/); assert.doesNotMatch(view.html, /parts\/[a-z0-9-]+-7\.webp|NaN|undefined/, 'no file of that name is there'); } assert.deepEqual(p.faults, []); clearTimeout(g.timer);
});

test('6: the game never moves the map: whole turns of bots, the windows, a choice of places', async () => {
  const p = table(); p.a.begin(false); p.a.draw(); const g = p.st.game; g.s = R.create({ map: OstojaMap.make(p.st.set), players: 4, tradeRule: 'tura', thief: true, seed: 5, first: 0 }); p.a.draw(); view.calls.length = 0; let builds = 0, thief = 0;
  for (let i = 0; i < 700 && !g.s.over; i++) { const t = R.waiting(g.s)[0], m = OstojaBots.choose(R.view(g.s, t), 2); if (m.type === 'build') builds++; if (m.type === 'thief') thief++; p.a.play(m); p.a.draw(); }
  assert.ok(builds > 10 && thief > 0, `${builds} built, the thief went ${thief} times`); g.s = { ...g.s, over: null, phase: 'main', turn: 0, hands: g.s.hands.map(() => ({ las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 })) }; for (const s of ['build', 'trade', 'pause', 'settings']) { p.DO.sheet(s); p.a.draw(); p.DO.close(); p.a.draw(); } for (const k of ['droga', 'wies', 'miasto']) { p.a.aim(k); p.a.draw(); p.DO.stop(); p.a.draw(); }
  assert.deepEqual(view.calls, []); assert.deepEqual(p.faults, []); clearTimeout(g.timer);
});

test('8: the oval of a road place and the bar of the chosen one reach almost from corner to corner', () => {
  const p = table(); p.a.begin(false); const g = p.st.game, e = [...g.g.edges.values()].slice(0, 2); g.mode = { kind: 'droga', at: e[0], places: e }; p.a.draw(); const lane = +/class="hole lane"[^>]*--len:([\d.]+)px/.exec(view.html)[1], bar = +/class="way"[^>]*;width:([\d.]+)px/.exec(view.html)[1];
  for (const n of [lane, bar]) assert.ok(n >= 80 && n <= 92, `${n} of 100: long, but the circles of the houses stay free`); assert.match(view.html, /class="hole lane" style="left:40\.00px;top:50\.00px;--a:30\.0deg/);
});

test('9: exactly the fields with the rolled number shine, but not where the thief sits, and not the barren ones', () => {
  const p = table(); p.a.begin(false); p.a.draw(); const g = p.st.game; let rolls = 0;
  for (let rng = 1; rng < 60; rng++) { const s = { ...g.s, rng, phase: 'roll', turn: 1 }, two = R.apply(s, { type: 'roll', player: 1 }), sum = two.dice[0] + two.dice[1], same = g.map.cells.filter(c => c.n === sum); if (sum === 7 || same.length < 2) continue; g.s = { ...s, thief: R.cellKey(same[0]) }; view.lit.length = 0; p.a.play({ type: 'roll', player: 1 }); rolls++; assert.equal(view.lit.length, 1, 'one light for one roll'); assert.deepEqual(view.lit[0].map(R.cellKey).sort(), same.slice(1).filter(c => c.t !== 'pust').map(R.cellKey).sort()); }
  assert.ok(rolls > 20); assert.deepEqual(p.faults, []);
});

test('no two movements in the style sheets share a name, or the later one takes the place of the other', () => {
  const dir = new URL('.', import.meta.url), all = readdirSync(dir).filter(f => f.endsWith('.css')).flatMap(f => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/@keyframes ([\w-]+)/g)].map(m => m[1])); assert.deepEqual(all.filter((n, i) => all.indexOf(n) !== i), []);
});

// ---- the view itself. Its layers are the kids of a box; the browser's own things are as small as they can be
function screen(o = {}) {
  const box = node(), kids = Array.from({ length: 7 }, node), taps = [], edge = { top: 44, bottom: 146 }; kids[1].append(node(), node(), node()); kids[1].children[1].append(node(), node()); Object.assign(box, { offsetWidth: 412, offsetHeight: 892, getBoundingClientRect: () => ({ left: 0, top: 0, width: box.offsetWidth }) }); Object.defineProperty(box, 'children', { get: () => kids });
  const off = new AbortController(), V = real.create(box, art, { tap: (...a) => taps.push(a), safe: () => ({ ...edge }), near: () => 126 / V.W, signal: off.signal, ...o }), finger = (type, id, x, y) => box.on[type]({ pointerId: id, type, clientX: x, clientY: y, target: { closest: () => null } });
  return { V, box, kids, off, edge, taps, finger, at: () => [V.x, V.y, V.z], shore: kids[0], heaven: kids[1].firstChild, glint: kids[2], world: kids[3], top: kids[6], lit: box.put.find(e => e.className === 'v-lit'), sharp: () => ['v-under', 'v-sharp'].flatMap(n => kids[3].children.find(c => c.className === n).children) };
}
const isle = (seed, size, shape = 'losowa') => B.settle(OstojaMap.make({ seed, size, shape }), 4), moved = css => { const m = /translate\((-?[\d.e+-]+)px,(-?[\d.e+-]+)px\) scale\(([\d.e+-]+)\)/.exec(css); return [+m[1], +m[2], +m[3]]; }, close = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);
const grown = map => { const g = R.board(map).g, free = [...g.corners.values()].find(c => !map.houses.some(h => { const [x, y] = B.corner(h, h.c); return Math.hypot(x - c.x, y - c.y) < 1.2; })); return M.build(map, 1, 'wies', free); };

test('535: a fixed-size number cancels the board scale at every zoom in both graphics modes', async () => {
  await import('../beach.js');
  const island = isle(9, 'duza'), map = { ...island, cells: island.cells.map(c => ({ ...c, shore: 'klif' })) };
  const { V, off, box, top } = screen(), classes = new Set(), style = {};
  box.classList.toggle = (name, on) => on ? classes.add(name) : classes.delete(name);
  top.style.setProperty = (name, value) => { style[name] = value; };
  try {
    for (const quality of ['ladna', 'lekka']) {
      real.fine(quality);
      V.set({ ...map, fixedNumbers: true });
      await new Promise(resolve => setImmediate(resolve)); V.flush();
      assert.ok(classes.has('fixed-numbers'));
      for (const move of [() => V.whole(), () => V.zoom(5), () => V.zoom(.5)]) {
        move(); close(style['--fixed-number-scale'] * V.z, 1);
      }
    }
    V.set(map); V.flush();
    assert.ok(!classes.has('fixed-numbers'));
  } finally { off.abort(); real.fine('auto'); delete globalThis.OstojaBeach; }
});

test('2: a plain view from above at a slant: straight lines stay straight, nothing leans to a side, farther is smaller', () => {
  assert.equal(real.LOOK.bend, 0); assert.equal(real.LOOK.roll, 0); const map = isle(9, 'ogromna'), { V, off } = screen(), at = (x, y) => { const m = /left:([-\d.]+)px;top:([-\d.]+)px/.exec(V.pos(x, y)); return [+m[1], +m[2]]; }; V.set(map); V.flush();
  const xs = map.cells.map(c => c.q / 2 + .5), ys = map.cells.map(c => c.r * .54 + .36), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; for (const y of [y0, (y0 + y1) / 2, y1]) { const l = [0, .25, .5, .75, 1].map(k => at(x0 + (x1 - x0) * k, y)); for (const p of l) close(p[1], l[0][1], .02); for (let i = 1; i < 5; i++) close(l[i][0] - l[i - 1][0], l[1][0] - l[0][0], .03); }      // a row is level and even
  const [a, b, c] = [y0, (y0 + y1) / 2, y1].map(y => at(x0, y)); close((c[0] - a[0]) * (b[1] - a[1]), (b[0] - a[0]) * (c[1] - a[1]), 8); const wide = y => at(x1, y)[0] - at(x0, y)[0]; assert.ok(wide(y0) < wide(y1) * .95 && wide(y0) > wide(y1) * .5, `${wide(y0)} ${wide(y1)}`); const mid = l => (l[0] + l[1]) / 2; close(mid([at(x0, y0)[0], at(x1, y0)[0]]), mid([at(x0, y1)[0], at(x1, y1)[0]]), V.W * .4); off.abort();
});

test('6: nothing but a finger moves the view: a new house, new signs, a window that opens, bars that come and go; a turned phone shows the whole island', () => {
  const map = isle(9, 'duza'), s = screen(), { V } = s; V.set(map); V.flush(); V.look(6, 2, 1); const was = s.at(); assert.notDeepEqual(was, (V.whole(), s.at())); V.look(6, 2, 1); assert.deepEqual(s.at(), was);
  V.set(grown(map)); V.flush(); assert.deepEqual(s.at(), was); V.signs('<b></b>'); V.time(20); V.glow(map.cells.slice(0, 3)); s.edge.bottom = 420; V.set(grown(grown(map))); V.flush(); assert.deepEqual(s.at(), was, 'the building list is open'); s.box.offsetHeight = 820; heard.resize(); assert.deepEqual(s.at(), was, 'a bar of the phone came'); s.edge.bottom = 146; s.box.offsetHeight = 892; heard.resize(); assert.deepEqual(s.at(), was);
  s.finger('pointerdown', 1, 200, 400); s.finger('pointermove', 1, 212, 400); s.finger('pointermove', 1, 230, 410); close(V.x, was[0] + 30); close(V.y, was[1] + 10); s.finger('pointerup', 1, 230, 410); s.box.offsetWidth = 892; s.box.offsetHeight = 412; heard.resize(); assert.ok(V.z < .9, 'the whole island'); s.off.abort();
});

test('6: a window over the lower half does not push an island that lies at the edge: the finger goes on from where it is', () => {
  const s = screen(), { V } = s; V.set(isle(9, 'duza')); V.flush(); V.look(0, -99, .5); const was = s.at(); s.edge.bottom = 620; s.finger('pointerdown', 1, 200, 400); s.finger('pointermove', 1, 200, 408); s.finger('pointermove', 1, 200, 409); assert.ok(Math.abs(V.y - was[1]) <= 10 && Math.abs(V.x - was[0]) < 1e-6, `${s.at()} ${was}`); s.off.abort();
});

test('7: sky, far shore and island move and grow as one, and no edge of what lies behind ever shows', () => {
  for (const [seed, size, shape] of [[9, 'srednia'], [9, 'duza'], [9, 'ogromna'], [25, 'duza'], [48, 'ogromna', 'dluga']]) {
    const s = screen(), { V } = s; V.set(isle(seed, size, shape)); V.flush(); const z0 = V.z, wide = css => parseFloat(css.width ?? /width:([\d.]+)px/.exec(css.cssText)[1]), layers = [s.shore, s.heaven, s.glint];
    for (const z of [z0, z0 * 1.6, z0 * 2.5, 1.2, 1.7]) {
      const seen = [[-99, -99], [99, -99], [-99, 99], [99, 99], [4, 2]].map(([x, y]) => { V.look(x, y, z); return { v: s.at(), l: layers.map(e => moved(e.style.transform)) }; });
      for (const { v, l } of seen) { for (const [i, [tx, , f]] of l.entries()) { assert.ok(tx <= .01 && tx + wide(layers[i].style) * f >= 412 - .01, `${size} z ${z}: a gap beside ${['the shore', 'the sky', 'the light on the water'][i]}`); close(f, l[0][2]); close(tx, l[0][0]); } close(l[0][0] - seen[0].l[0][0], v[0] - seen[0].v[0], .01); close(l[0][1] - seen[0].l[0][1], v[1] - seen[0].v[1], 1.01); }      // sideways exactly with the island, up and down to the pixel
    }
    V.look(4, 2, .8); const a = moved(s.shore.style.transform)[2]; V.look(4, 2, 1.6); close(moved(s.shore.style.transform)[2] / a, 2, .01); s.off.abort();
  }
});

test('9: the light lies on the ground of just those fields as they are seen, once, and goes out by itself', () => {
  const s = screen(), { V, lit } = s, map = isle(9, 'duza'); V.set(map); V.flush(); const lines = [], drawn = document.createElement; document.createElement = () => { const c = node(), g = c.getContext(); c.g = new Proxy(g, { get: (t, k) => k === 'lineTo' ? (x, y) => lines.push([x, y]) : t[k], set: () => true }); return c; };
  try { const cells = map.cells.filter(c => c.n === 6); V.glow(cells); assert.equal(lit.children.length, 1); assert.equal(lines.length, cells.length * 6 * 2); const at = c => { const m = /left:([-\d.]+)px;top:([-\d.]+)px/.exec(V.pos(...c)); return [+m[1], +m[2]]; }; for (const [n, c] of cells.entries()) for (let i = 0; i < 6; i++) { const p = lines[n * 6 + i], q = at(B.corner(c, i)); assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < V.W * .05, 'along the outline as it is seen'); }
    const first = lit.children[0]; V.glow(cells.slice(1)); assert.equal(lit.children.length, 1); assert.notEqual(lit.children[0], first, 'a new roll ends the old light'); lit.children[0].on.animationend(); assert.equal(lit.children.length, 0); V.glow(cells); V.set(isle(10, 'duza')); assert.equal(lit.children.length, 0, 'gone with its island'); V.glow(cells, true); V.glow(cells); assert.equal(lit.children.length, 2, 'a roll leaves the light that stays alone'); V.glow([]); assert.equal(lit.children.length, 1); V.glow([], true); assert.equal(lit.children.length, 0); } finally { document.createElement = drawn; s.off.abort(); }
});

// ---- point 3: the pictures come from a Worker. Here one that is played by hand
const workers = []; class Hand { constructor() { this.jobs = []; workers.push(this); } postMessage(o) { this.jobs.push(o); } terminate() { this.gone = true; } say(data) { this.onmessage({ data }); } answer(o) { const n = o.kind === 'whole' ? ['land', 'dark', 'bright', 'lamps'] : o.list.map((_, i) => i), size = o.kind === 'whole' ? [900, 600] : [520, 520]; this.say({ id: o.id, out: n.map(k => [k, { width: size[0], height: size[1], close() {} }]) }); } }
const tick = (ms = 0) => new Promise(ok => setTimeout(ok, ms)), withWorker = async f => { const old = globalThis.createImageBitmap; Object.assign(globalThis, { Worker: Hand, OffscreenCanvas: class {}, createImageBitmap: async () => ({ close() {} }) }); OstojaEasel.open().close(); try { await f(); } finally { OstojaEasel.open().close(); delete globalThis.Worker; delete globalThis.OffscreenCanvas; globalThis.createImageBitmap = old; } };

const tileJobs = w => w.jobs.filter(o => o.kind === 'pieces');
const answerVisible = async (w, since = 0) => {
  const tiles = [];
  for (let at = since, idle = 0; idle < 22;) {
    if (w.jobs[at]) {
      const o = w.jobs[at++];
      if (o.kind === 'pieces') { tiles.push(o); w.answer(o); idle = 0; }
    } else idle++;
    await tick(12);
  }
  return tiles;
};

test('3: with a Worker the island and its sharp pieces are painted away from the screen: from far only those of the double tap, ahead; from close those on the screen and a rim around it, the middle one first, and so many of them at most', () => withWorker(async () => {
  const s = screen(), { V } = s, map = isle(9, 'ogromna'); V.set(map); const w = workers.at(-1); w.say({ ready: true }); assert.equal(w.jobs[0].kind, 'whole'); assert.equal(w.jobs[0].cells.length, map.cells.length); w.answer(w.jobs[0]); await tick(); assert.equal(s.world.children.length, 5, 'the island is there');
  assert.equal(w.jobs[0].want.plain, true, 'from far: the plain pictures'); await tick(400); assert.equal(w.jobs.length, 2); { const o = w.jobs[1], S = o.list[0].S; assert.ok(o.kind === 'pieces' && !o.first && o.fine && !o.big, 'seen whole, the pieces of the double tap are painted ahead'); assert.ok(o.list.every(k => k.S === S) && o.list.length * 520 ** 2 <= 14e6, `${o.list.length} pieces of one sharpness, the whole island`); assert.equal(o.cut.reduce((a, b) => a + b), o.list.length); assert.ok(o.cut.every(n => n >= 1 && n <= 4) && o.cut.some(n => n === 4), 'in blocks of neighbours, which come back one by one'); } assert.equal(s.sharp().length, 0, 'none of them is shown');
  V.look(6, 3, 126 / V.W); const land = s.world.children[2], asked = []; for (let i = 1, idle = 0; idle < 12; ) { if (w.jobs[i]) { const o = w.jobs[i++]; idle = 0; if (o.kind) { assert.equal(o.kind, 'pieces'); assert.equal(o.cells, undefined, 'the fields go over once'); assert.equal(o.fine, true, 'from close: the detailed pictures'); asked.push(o); w.answer(o); } } else idle++; await tick(20); }
  { const o = asked.find(o => o.first), mid = [412, 892].map((n, i) => (n / 2 - [V.x, V.y][i]) / V.z); const rest = asked[asked.indexOf(o) + 1]; assert.ok(o && !o.cut && o.list.length === 1, 'the first one alone'); assert.ok(rest.cut && rest.list.length > 3 && rest.list.every(k => k.S === o.list[0].S), 'then all the rest of the screen in one job'); assert.ok(Math.abs(o.list[0].x + o.list[0].t / 2 - mid[0]) <= o.list[0].t && Math.abs(o.list[0].y + o.list[0].t / 2 - mid[1]) <= o.list[0].t, 'and that is the middle one'); } await tick(300); assert.equal(land.style.visibility, 'hidden', 'and with the last pieces the plain picture goes'); assert.ok(s.sharp().filter(c => c.on).every(c => /v-in|none/.test(c.style.animation)) && s.sharp().some(c => /v-in/.test(c.style.animation)), 'softly');
  const [w0, h0] = [412, 892].map(n => n / V.z), rim = .3 * h0, made = s.sharp(); assert.ok(made.length > 3); assert.ok(made.reduce((n, c) => n + c.width * c.height, 0) <= 14e6, 'the memory they take is bounded'); for (const c of made) { const [x, y] = c.at, l = -V.x / V.z, t = -V.y / V.z; assert.ok(c.low || x < l + w0 + rim && x + c.side > l - rim && y < t + h0 + rim && y + c.side > t - rim, 'nothing sharper than the double tap far off the screen'); } assert.ok(made.some(c => !c.low) && made.some(c => c.low)); s.off.abort();
}));

test('181: the Worker gets the middle piece, then all others of the screen at once, and hands them back block by block; what it paints ahead makes way for what the screen needs, and stops while the island is moved', () => withWorker(async () => {
  const s = screen(), { V } = s, bit = () => ({ width: 520, height: 520, close() {} }), pieces = () => w.jobs.filter(o => o.kind === 'pieces'); V.set(isle(9, 'ogromna')); const w = workers.at(-1); w.say({ ready: true }); w.answer(w.jobs[0]); await tick(400); const ahead = pieces()[0]; assert.ok(ahead && !ahead.first);
  w.say({ id: ahead.id, some: ahead.list.slice(0, ahead.cut[0]).map((_, i) => [i, bit()]) }); await tick(20); assert.equal(s.sharp().length, ahead.cut[0], 'the first block is there while the rest is being painted'); assert.ok(s.sharp().every(c => !c.on), 'kept, not shown: seen whole the plain picture is enough'); assert.equal(pieces().length, 1, 'and nothing is asked again meanwhile');
  V.look(6, 3, 126 / V.W); await tick(250); assert.ok(w.jobs.some(o => o.stop === ahead.id), 'the screen needs sharper ones: painting ahead stops'); const mid = pieces().at(-1); assert.ok(mid.first && !mid.cut && mid.list.length === 1 && mid.list[0].S > ahead.list[0].S, 'the middle one alone');
  w.say({ id: ahead.id, some: [[ahead.cut[0], bit()]] }); await tick(20); assert.equal(s.sharp().length, ahead.cut[0], 'a late piece of a job that was stopped is thrown away');
  w.answer(mid); await tick(60); const now = pieces().at(-1); assert.ok(now !== mid && now.cut && now.list.length > 3, 'then all the rest of the screen at once');
  w.say({ id: now.id, some: now.list.slice(0, now.cut[0]).map((_, i) => [i, bit()]) }); await tick(20); assert.equal(s.sharp().filter(c => c.S === now.list[0].S).length, 1 + now.cut[0], 'its first block is on the screen at once'); const n = w.jobs.length; await tick(300); assert.equal(w.jobs.length, n, 'the job goes on, nothing new is asked');
  for (let i = 1, from = now.cut[0]; i < now.cut.length; from += now.cut[i++]) w.say({ id: now.id, some: now.list.slice(from, from + now.cut[i]).map((_, k) => [from + k, bit()]) }); w.say({ id: now.id, out: [] }); await tick(300); assert.equal(s.sharp().filter(c => c.S === now.list[0].S).length, now.list.length + 1); assert.equal(s.world.children[2].style.visibility, 'hidden', 'all of the screen is sharp');
  const rest = pieces().at(-1); assert.ok(rest !== now && !rest.first, 'then the Worker paints ahead again: the rim, and the rest of the island'); s.finger('pointerdown', 1, 200, 400); for (let k = 0; k <= 10; k++) s.finger('pointermove', 1, 200 - k * 30, 400 - k * 40); await tick(260); assert.ok(w.jobs.some(o => o.stop === rest.id), 'not while a finger moves the island');
  const moved = pieces().at(-1); assert.ok(moved !== rest && moved.list.every(k => k.S === now.list[0].S), 'only what the screen lacks now'); s.finger('pointerup', 1, 0, 0); s.off.abort();
}));

test('49c: nothing gets soft when the island is made a little smaller or moved: the pieces of the double tap stay under all others and reach past the screen', () => withWorker(async () => {
  const s = screen(), { V } = s; V.set(isle(9, 'duza')); const w = workers.at(-1); w.say({ ready: true }); w.answer(w.jobs[0]); let i = 1; const all = async (turns = 14) => { for (let idle = 0; idle < turns; ) { if (w.jobs[i]) { const o = w.jobs[i++]; idle = 0; if (o.kind) w.answer(o); } else idle++; await tick(12); } }; await all(); V.look(6, 6, 126 / V.W); await all(); await tick(260);
  const land = s.world.children[2], [under] = ['v-under'].map(n => s.world.children.find(c => c.className === n)), low = under.children.length; assert.ok(low > 3, `${low} pieces`); assert.ok(w.jobs.some(o => o.list?.length > 1), 'neighbours are drawn in one go'); assert.equal(land.style.visibility, 'hidden'); s.finger('pointerdown', 1, 200, 400); for (let k = 0; k <= 10; k++) { s.finger('pointermove', 1, 200 + k * 9, 400 + k * 15); assert.equal(land.style.visibility, 'hidden', 'moved'); } s.finger('pointerup', 1, 0, 0); await all();
  const two = async (from, to, steps, each) => { s.finger('pointerdown', 1, 206 - from / 2, 430); s.finger('pointerdown', 2, 206 + from / 2, 430); for (let k = 0; k <= steps; k++) { const d = from * (to / from) ** (k / steps); s.finger('pointermove', 1, 206 - d / 2, 430); s.finger('pointermove', 2, 206 + d / 2, 430); each?.(); } s.finger('pointerup', 1, 206 - to / 2, 430); s.finger('pointerup', 2, 206 + to / 2, 430); };
  await two(150, 380, 12); await all(); assert.ok(under.children.length >= 1, 'they stay under the sharpest ones'); assert.ok(s.sharp().length > under.children.length, 'which are there, too'); await tick(260);
  const z = V.z; let soft = 0; await two(380, 270, 24, () => { if (land.style.visibility !== 'hidden') soft++; }); assert.ok(V.z < z / 1.3); assert.equal(soft, 0, 'the soft picture never shows on the way'); s.off.abort();
}));

test('134: what was drawn out of sight is handed to the screen in quiet moments, one a frame and too faint to be seen; then it lies as it was drawn, and nothing waits any more when a pinch needs it', () => withWorker(async () => {
  let frames = []; const real_ = globalThis.requestAnimationFrame; globalThis.requestAnimationFrame = f => frames.push(f); try {
    const s = screen(), { V } = s, map = isle(9, 'duza'); V.set(map); const w = workers.at(-1); w.say({ ready: true }); w.answer(w.jobs[0]); let i = 1; const faint = () => [...s.sharp(), s.world.children[2]].filter(c => c.style.opacity === '.004'), all = async each => { for (let idle = 0; idle < 14; ) { const l = frames; frames = []; l.forEach(f => f(0)); each?.(); if (w.jobs[i]) { const o = w.jobs[i++]; idle = 0; if (o.kind) w.answer(o); } else idle += l.length ? 0 : 1; await tick(12); } }; let one = 0; const seen = () => { const l = faint(); assert.ok(l.length <= 1, 'one a frame'); one += l.length; for (const c of l) assert.ok(!c.on && !c.style.display); }; await all(seen); assert.ok(one > 4, 'seen whole: the pieces painted ahead'); V.look(6, 6, 126 / V.W);
    await all(seen);
    const ahead = s.sharp().filter(c => !c.on); assert.ok(ahead.length > 1 && one >= ahead.length, `${one} times for ${ahead.length}`); for (const c of s.sharp()) { assert.equal(c.unknown, false); assert.equal(c.style.opacity || '', ''); assert.equal(c.style.transform, undefined, 'where its cssText has put it'); } assert.ok(ahead.every(c => c.style.display === 'none'));
    const land = s.world.children[2]; assert.equal(land.style.visibility, 'hidden'); land.unknown = true; V.look(6, 6, 126 / V.W); await tick(200); await all(); assert.equal(land.unknown, false, 'the whole picture, too, after somebody has built'); assert.equal(land.style.visibility, 'hidden'); assert.equal(land.style.opacity, '');
    land.unknown = true; s.finger('pointerdown', 1, 200, 400); await tick(200); await all(() => assert.equal(faint().length, 0, 'not under a finger')); assert.equal(land.unknown, true); s.finger('pointerup', 1, 0, 0); s.off.abort();
  } finally { globalThis.requestAnimationFrame = real_; }
}));

const withFrames = async test => {
  const request = globalThis.requestAnimationFrame, cancel = globalThis.cancelAnimationFrame;
  const queued = new Map(); let id = 0;
  globalThis.requestAnimationFrame = f => { queued.set(++id, f); return id; };
  globalThis.cancelAnimationFrame = i => queued.delete(i);
  const frame = t => {
    const next = [...queued.keys()];
    for (const i of next) { const f = queued.get(i); queued.delete(i); f?.(t); }
  };
  try { await test(frame); }
  finally { globalThis.requestAnimationFrame = request; globalThis.cancelAnimationFrame = cancel; }
};

test('692: pan and pinch render once per frame and read the last position on release', () => withFrames(async frame => {
  const s = screen(), { V, finger } = s;
  try {
    V.set(isle(9, 'duza')); V.flush(); V.look(6, 3, 1);
    let writes = 0, transform = s.world.style.transform;
    Object.defineProperty(s.world.style, 'transform', { get: () => transform, set(v) { transform = v; writes++; } });
    const first = s.at();
    finger('pointerdown', 1, 200, 400);
    finger('pointermove', 1, 211, 403);
    finger('pointermove', 1, 222, 408);
    finger('pointermove', 1, 230, 410);
    assert.deepEqual(s.at(), first);
    assert.equal(writes, 0);
    frame(16);
    close(V.x, first[0] + 30); close(V.y, first[1] + 10);
    assert.equal(writes, 1);
    finger('pointerup', 1, 240, 418);
    close(V.x, first[0] + 40); close(V.y, first[1] + 18);
    assert.equal(writes, 2);
    frame(32);
    assert.equal(writes, 2);
    assert.equal(s.taps.length, 0);

    const before = s.at();
    finger('pointerdown', 1, 150, 450); finger('pointerdown', 2, 250, 450);
    finger('pointermove', 1, 140, 450); finger('pointermove', 2, 275, 450);
    finger('pointermove', 2, 280, 450);
    assert.deepEqual(s.at(), before);
    frame(48);
    close(V.z, before[2] * 1.4);
    close((210 - V.x) / V.z, (200 - before[0]) / before[2]);
    assert.equal(writes, 3);
    finger('pointerup', 1, 130, 450);
    close(V.z, before[2] * 1.5);
    finger('pointerup', 2, 280, 450);
    assert.equal(writes, 4);
    assert.equal(s.taps.length, 0);

    const last = s.at();
    finger('pointerdown', 1, 200, 400);
    finger('pointermove', 1, 240, 400);
    heard.blur();
    frame(64);
    assert.deepEqual(s.at(), last, 'blur discards queued pointer movement');
    finger('pointerdown', 1, 200, 400); finger('pointermove', 1, 240, 400); finger('pointercancel', 1, 240, 400);
    frame(80);
    assert.deepEqual(s.at(), last, 'cancellation discards queued pointer movement');
    finger('pointerdown', 1, 200, 400); finger('pointerup', 1, 202, 402);
    assert.equal(s.taps.length, 1, 'a tap still reaches the board before the next frame');
  } finally { s.off.abort(); }
}));

test('losing pointer capture or leaving the board releases a held pinch', () => {
  const { V, off, finger, at, taps } = screen();
  V.set(isle(9, 'duza')); V.flush();
  try {
    finger('pointerdown', 1, 200, 400);
    finger('lostpointercapture', 1, 200, 400);
    assert.ok(!V.held());
    assert.equal(taps.length, 0);
    finger('pointerdown', 1, 180, 400);
    finger('pointerdown', 2, 220, 400);
    const before = at(); heard.blur();
    assert.ok(!V.held());
    finger('pointermove', 2, 320, 400);
    assert.deepEqual(at(), before);
  } finally { off.abort(); }
});

test('the island is still there after the game was left while its sharp pieces were being drawn', () => withWorker(async () => {
  const s = screen(), { V } = s; V.set(isle(9, 'duza')); const w = workers.at(-1); w.say({ ready: true }); w.answer(w.jobs[0]); await tick(); const land = s.world.children[2]; V.look(6, 6, 126 / V.W); let i = 1; for (let k = 0; k < 40 && !w.jobs[i]; k++) await tick(12);
  s.box.offsetWidth = s.box.offsetHeight = 0; for (let idle = 0; idle < 14; ) { if (w.jobs[i]) { const o = w.jobs[i++]; idle = 0; if (o.kind) w.answer(o); } else idle++; await tick(12); } assert.notEqual(land.style.visibility, 'hidden', 'a box without a size is not a full screen');
  s.box.offsetWidth = 412; s.box.offsetHeight = 892; V.shown(); for (let idle = 0; idle < 14; ) { if (w.jobs[i]) { const o = w.jobs[i++]; idle = 0; if (o.kind) w.answer(o); } else idle++; await tick(20); } assert.ok(s.sharp().some(c => c.on), 'and the sharp pieces come when it is seen again'); s.off.abort();
}));

test('689: Simple fields sharpen the settled viewport without a neighboring ring', () => withWorker(async () => {
  real.fine('lekka');
  const s = screen(), { V } = s;
  try {
    V.set(isle(9, 'duza'));
    const w = workers.at(-1);
    w.say({ ready: true }); w.answer(w.jobs[0]);
    V.look(6, 6, 1.65);
    const visible = await answerVisible(w, 1);
    assert.ok(visible.length);
    assert.ok(visible.every(o => o.want.simple));
    await tick(1300);
    assert.equal(tileJobs(w).length, visible.length);
  } finally { s.off.abort(); real.fine('auto'); }
}));

test('49b: a day that passes is painted only as often as it can be seen, and ends in its own light', () => {
  const s = screen(), { V } = s, tint = s.kids[4]; V.set(isle(9, 'srednia')); V.flush(); V.time(16); const seen = new Set(), steps = []; for (let h = 16; h < 23; h += .04) steps.push(h); for (const h of [...steps, 23]) { V.time(h); seen.add(tint.style.backgroundColor); }
  assert.ok(seen.size > 8, 'evening comes in small steps'); assert.ok(seen.size < steps.length / 2, `${seen.size} lights in ${steps.length} seconds`); assert.equal(tint.style.backgroundColor, real.dusk(23).tint); s.off.abort();
});

test('3: where the Worker does not start, or fails on the way, the view paints by itself', () => withWorker(async () => {
  const s = screen(), { V } = s; V.set(isle(9, 'srednia')); assert.equal(s.world.children.length, 2); const w = workers.at(-1); w.onerror({ message: 'blocked' }); assert.ok(w.gone); V.flush(); assert.equal(s.world.children.length, 5, 'did not start'); s.off.abort();
  OstojaEasel.open().close(); const t = screen(); t.V.set(isle(9, 'srednia')); const v = workers.at(-1); v.say({ ready: true }); assert.equal(v.jobs.length, 1); v.say({ id: v.jobs[0].id, error: 'picture missing' }); for (let i = 0; i < 400 && t.V.busy; i++) await tick(5); assert.equal(t.world.children.length, 5, 'failed on the way'); t.off.abort();
}));

test('3: the soft picture makes way while two fingers zoom, and a finger never waits for a piece drawn here', async () => {
  const s = screen(), { V } = s; V.set(isle(9, 'srednia')); V.flush(); s.finger('pointerdown', 1, 150, 400); s.finger('pointerdown', 2, 250, 400); s.finger('pointermove', 2, 251, 400); const z = V.z; s.finger('pointermove', 2, 351, 400); assert.ok(V.z > z * 1.5); let busy = 0; for (let i = 0; i < 30; i++) { await tick(10); if (V.busy) busy++; } assert.equal(busy + s.sharp().length, 0, 'nothing is drawn under the fingers'); s.finger('pointerup', 1, 150, 400); s.finger('pointerup', 2, 351, 400); for (let i = 0; i < 300 && !s.sharp().length; i++) await tick(10); assert.ok(s.sharp().length, 'but as soon as they are lifted'); assert.deepEqual(s.taps, []); s.off.abort();
});

test('43: while the Worker only starts, neither the island ahead nor the small map of the settings is painted here', () => withWorker(async () => {
  const map = isle(9, 'duza'), whole = OstojaEasel.whole, scrap = OstojaEasel.scrap, F = { ox: 0, oy: 0, w: 660, h: 430 }; let here = 0, got = null; OstojaEasel.whole = function* (...a) { here++; return yield* whole(...a); }; OstojaEasel.scrap = function* (...a) { here++; return yield* scrap(...a); };
  try {
    real.flat(map, 40, F, {}, () => assert.fail('an older one')); real.flat(map, 50, F, {}, d => { got = d; }); real.ahead(map, {}); await tick(420); const w = workers.at(-1); assert.equal(w.jobs.length, 0); assert.equal(here, 0);
    w.say({ ready: true }); assert.deepEqual(w.jobs.map(o => o.kind), ['scrap', 'whole'], 'the small map first, and only the last one'); w.say({ id: w.jobs[0].id, out: [['land', { width: 660, height: 430, close() {} }]] }); await tick(); assert.equal(got.land.width, 660); assert.equal(here, 0);
  } finally { real.ahead(null); Object.assign(OstojaEasel, { whole, scrap }); }
}));

test('43: what is painted on the page waits while a finger moves the island, but the island itself not for long', async () => {
  const s = screen(), { V } = s, map = isle(9, 'duza'); V.set(map); V.flush(); s.finger('pointerdown', 1, 200, 400); const c = map.cells[5]; V.set({ ...map, houses: [{ q: c.q, r: c.r, c: 0, team: 0 }] }); await tick(500); assert.ok(V.busy, 'the finger comes first'); s.finger('pointerup', 1, 200, 400);
  for (let i = 0; i < 200 && V.busy; i++) await tick(20); assert.ok(!V.busy, 'then it goes on'); s.off.abort();
});

test('104: the picture gets lighter when the app says so, and only then', () => withWorker(async () => {
  const s = screen(), { V } = s, was = globalThis.devicePixelRatio; globalThis.devicePixelRatio = 2.6; try {
    real.fine('auto'); assert.equal(real.light, false);
    V.set(isle(9, 'duza')); const w = workers.at(-1); w.say({ ready: true }); w.answer(w.jobs[0]); await tick(); V.look(6, 6, 126 / V.W); await tick(250); const fine = w.jobs.find(o => o.kind === 'pieces' && o.first).list[0].S; for (const o of w.jobs.slice(1)) if (o.kind) w.answer(o); await tick(20);
    real.fine('auto', 1); assert.equal(real.light, true);
    const from = w.jobs.length; await tick(60); for (const o of w.jobs) if (o.kind === 'pieces' && !o.done) { o.done = true; try { w.answer(o); } catch { /* answered */ } } await tick(300); const next = w.jobs.slice(from - 1).filter(o => o.kind === 'pieces').at(-1); assert.ok(next && next.list[0].S < fine * .8, 'coarser pieces, less to paint');
    real.fine('ladna', true); assert.equal(real.light, false);  real.fine('lekka'); assert.equal(real.light, true); real.fine('auto', true); assert.equal(real.light, true, 'known from last time');
  } finally { real.fine('auto', false); globalThis.devicePixelRatio = was; s.off.abort(); }
}));

test('106: the large pictures are fetched only for what a sharp piece shows, and none of those is missing', () => {
  const drawn = new Set(), make = document.createElement; document.createElement = () => { const c = node(), g = c.getContext(); c.g = new Proxy(g, { get: (t, k) => k === 'drawImage' ? (i, ...r) => { const [x, y, w, h] = r.length > 4 ? r.slice(4) : r; if (i.name && !(x > c.width || y > c.height || x + w < 0 || y + h < 0)) drawn.add(i.name); } : k === 'createPattern' ? i => { if (i.name) drawn.add(i.name); return {}; } : t[k], set: (t, k, v) => { t[k] = v; return true; } }); return c; };
  try { for (const seed of [9, 25]) {
    const map = isle(seed, 'duza'), W = 125, want = { ...real.LOOK, ...map }, F = B.frame(want, W); want.half = F.half; let all = 0, some = 0, n = 0; const names = Object.keys(OSTOJA_PARTS), need = OstojaEasel.needs(want);
    for (let y = F.box[1]; y < F.box[3]; y += 300) for (let x = F.box[0]; x < F.box[2]; x += 300) { drawn.clear(); const k = { S: 640 / W, x, y, t: 768 * W / 640 }, steps = OstojaEasel.pieces(want, W, F, art, [k]); while (!steps.next().done); const large = OstojaEasel.large(OstojaEasel.shown(want, W, F, [[x, y, k.t, k.t]])), lost = [...drawn].filter(m => need(m) && !large(m)); assert.deepEqual(lost, [], `${seed} ${x} ${y}`); n++; for (const m of names) if (need(m)) { all++; some += large(m); } }
    assert.ok(some < all * .75, `${some / n} of ${all / n}`);
  } } finally { document.createElement = make; }
});

test('103: sun and moon glide on canvases of their own, moved and not painted; the sky behind them comes from a Worker', () => withWorker(async () => {
  OstojaEasel.aloft().close(); globalThis.ImageBitmapRenderingContext = class {}; const from = workers.length, pic = (w, h) => ({ width: w, height: h, close() {} }); try {
    const s = screen(), { V } = s, [back, discs, front] = s.kids[1].children, [sun, moon] = discs.children; let changed = 0; for (const c of [back, front, sun, moon, s.glint]) { c.cloneNode = node; c.replaceWith = () => changed++; } V.set(isle(9, 'srednia')); const all = workers.slice(from), w = all.find((x, i) => i === 0); assert.equal(all.length, 2, 'one for the island, one for the sky'); w.say({ ready: true });
    assert.equal(w.jobs.length, 0, 'sky waits for the board overview');
    const board = all[1]; board.say({ ready: true }); board.answer(board.jobs[0]); await tick();
    const first = w.jobs.find(o => o.make); assert.ok(first, 'the sky is asked for'); w.say({ id: first.id, out: { back: pic(900, 200), front: pic(900, 200), glint: pic(9, 9), sun: pic(200, 200), sunR: 80, moon: pic(240, 240), moonR: 95 } }); assert.deepEqual([back.width, front.width, sun.width], [900, 900, 200]); assert.equal(sun.style.width, '160px'); assert.equal(back.style.transform, discs.style.transform); assert.equal(back.style.transform, front.style.transform);
    V.time(9); await tick(30); for (const o of w.jobs.slice(1)) w.say({ id: o.id, out: {} }); const asked = w.jobs.length, was = sun.style.transform; await tick(60); V.time(9.03); assert.equal(w.jobs.length, asked, 'nothing is painted for a small step'); assert.notEqual(sun.style.transform, was); assert.match(sun.style.transition, /^transform \d+(\.\d+)?ms steps\(\d+\)/, 'the browser moves it there by itself'); V.time(14); assert.equal(sun.style.transition, 'none', 'another hour of the settings is there at once');
    w.say({ error: 'out of memory' }); await tick(); assert.ok(w.gone && changed >= 4, 'it goes on without that Worker, on fresh canvases'); s.off.abort();
  } finally { OstojaEasel.aloft().close(); delete globalThis.ImageBitmapRenderingContext; }
}));

test('103: after a new game the pictures are loaded a few at a time, and with a Worker none of the large ones on the page', () => withWorker(async () => {
  const made = [], were = globalThis.Image; globalThis.Image = class { constructor() { made.push(this); } set src(v) { this.name = v; setTimeout(() => this.onload(), 1); } }; globalThis.OSTOJA_BIG = Array.from({ length: 185 }, (_, i) => `gross${i}`); globalThis.OSTOJA_FAR = Array.from({ length: 40 }, (_, i) => `fern${i}`);
  try { const s = screen(); s.V.set(isle(9, 'duza')); const w = workers.at(-1); w.say({ ready: true }); w.answer(w.jobs[0]); let most = 0; for (let i = 0, n = 0; i < 90; i++) { await tick(10); most = Math.max(most, made.length - n); n = made.length; } assert.ok(most <= 8, `${most} at once`); assert.ok(!made.some(i => i.name.startsWith('big/')), 'the Worker has those'); s.off.abort(); } finally { globalThis.Image = were; delete globalThis.OSTOJA_BIG; delete globalThis.OSTOJA_FAR; }
}));

// An image distinct from its base-size copy, so tests can see which atlas
// supplied the real drawing and which paths never ask for the large image.
async function withLargeArt(run) {
  const prior = globalThis.Image, priorBig = globalThis.OSTOJA_BIG, requested = [];
  globalThis.OSTOJA_BIG = ['las0', 'las1', 'las2', 'las3', 'glina2', 'wies1-0', 'wies2-0', 'wies3-0', 'miasto0-0', 'not-used'];
  globalThis.Image = class {
    set src(url) {
      this.name = url;
      if (url.startsWith('big/')) requested.push(url);
      const n = url.split('/')[1].replace(/\.webp$/, '');
      const [w, h] = OSTOJA_PARTS[n] || [60, 60];
      this.width = w * 2; this.height = h * 2;
      queueMicrotask(() => this.onload?.());
    }
  };
  try { await run(requested); }
  finally { globalThis.Image = prior; globalThis.OSTOJA_BIG = priorBig; }
}
const nearAndFar = () => {
  const map = isle(43, 'ogromna', 'dluga');
  const left = map.cells.reduce((a, b) => a.q < b.q ? a : b), right = map.cells.reduce((a, b) => a.q > b.q ? a : b);
  for (const cell of map.cells) if (cell.t === 'las') cell.v = 1;
  Object.assign(left, { t: 'las', v: 0 }); Object.assign(right, { t: 'las', v: 2 });
  return { map, left, right };
};
const waitZoom = async ready => {
  for (let i = 0; i < 80 && !ready(); i++) await tick(8);
  assert.ok(ready(), 'the sharp region is ready');
};
test('497: a healthy Worker handles close zoom without loading large images on the page, then construction loads only its patch', () => withWorker(() => withLargeArt(async got => {
  let env;
  const prior = globalThis.OstojaPlacing;
  globalThis.OstojaPlacing = { board(o) { env = o; return { shown: s => s, stop: () => [] }; } };
  const s = screen(), { V } = s, { map, left } = nearAndFar();
  const neighbour = map.cells.find(c => Object.values(OstojaMap.STEP).some(([q, r]) => c.q === left.q + q && c.r === left.r + r));
  Object.assign(neighbour, { t: 'glina', v: 2 });
  try {
    V.set(map);
    const w = workers.at(-1), sharp = () => w.jobs.find(o => o.kind === 'pieces' && o.big);
    w.say({ ready: true }); w.answer(w.jobs[0]);
    V.look(...B.centre(left), 2.8);
    await waitZoom(sharp);
    const piece = sharp(); w.answer(piece);
    await tick(60);
    assert.deepEqual(got, [], 'the island Worker has the large zoom art');

    const { W, L, F, spec } = env.now(), [x, y] = B.centre(left), [px, py] = L.to(F.ox + x * W, F.oy + y * W);
    const house = { q: left.q, r: left.r, c: 2, kind: 'wies', team: 0 };
    const after = { ...spec, houses: [house] }, area = { s: 640 / W, x: px - 10, y: py - 10, w: 20, h: 20 };
    let done;
    assert.ok(env.away([[after, area, false]], out => { done = out; }));
    const patch = w.jobs.find(o => o.kind === 'patches'), bit = () => ({ width: 4, height: 4, close() {} });
    assert.ok(patch?.big);
    w.say({ id: patch.id, out: [['0a', bit()], ['0b', bit()]] });
    await waitZoom(() => done);
    assert.equal(done[0].land.width, 4);
    assert.equal(done[0].lights.height, 4);
    assert.ok(got.includes('big/las0.webp'));
    assert.ok(got.includes('big/glina2.webp'), 'the neighbour can overlap the edge of the small patch');
    assert.ok(got.includes('big/wies1-0.webp'), 'the local construction image is also available');
    assert.ok(!got.includes('big/las2.webp'), 'the far end is never loaded for this patch');
    assert.ok(!got.includes('big/not-used.webp'));
  } finally { s.off.abort(); globalThis.OstojaPlacing = prior; }
})));
test('497: without the Worker the view loads large art only as each area comes into close view', () => withLargeArt(async got => {
  const prior = globalThis.OstojaPlacing;
  globalThis.OstojaPlacing = undefined;
  const s = screen(), { V } = s, { map, left, right } = nearAndFar(); left.v = 3;
  try {
    V.set(map); V.flush();
    await tick(770);
    assert.ok(!got.includes('big/las2.webp'), 'no fallback atlas prefetch after the overview');
    V.look(...B.centre(right), 2.8);
    await waitZoom(() => got.includes('big/las2.webp'));
    assert.ok(!got.includes('big/not-used.webp'));
    assert.ok(!got.includes('big/las3.webp'), 'the unseen end is left out');
    V.look(...B.centre(left), 2.8);
    await waitZoom(() => got.includes('big/las3.webp'));
    V.look(...B.centre(right), 2.8);
    await tick(120);
    assert.equal(got.filter(name => name === 'big/las2.webp').length, 1, 'nearby tiles share and retain the same request');
  } finally { s.off.abort(); globalThis.OstojaPlacing = prior; }
}));

test('111: a quick tap whose finger rolls a little is a tap; a drag, or a finger that stays and moves, is not', async () => {
  const s = screen(), { V } = s; V.set(isle(9, 'srednia')); V.flush(); const go = async (dx, ms = 0) => { const n = s.taps.length; s.finger('pointerdown', 1, 200, 400); s.finger('pointermove', 1, 200 + dx, 400); if (ms) await tick(ms); s.finger('pointerup', 1, 200 + dx, 400); return s.taps.length - n; };
  assert.equal(await go(0), 1); assert.equal(await go(6), 1); assert.equal(await go(13), 1); assert.equal(await go(30), 0); assert.equal(await go(13, 350), 0); s.off.abort();
});
