// Round 58: the map, second part. Simple fields as a picture quality, the closest zoom, the map that glides to a new town.
import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import '../roads.js'; import '../glow.js'; import '../board.js'; import '../beach.js'; import '../scene.js'; import '../sea.js'; import '../sky.js'; import '../../design/round10/page/parts.js'; import '../test-fixtures/harbour-sizes.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
globalThis.OstojaBeach = { ...globalThis.OstojaBeach, STYLES: {} };      // the painted beach reads the pixels of its picture, which these have not
const quiet = canvas => new Proxy({ canvas }, { get: (t, k) => k in t ? t[k] : /^create.*(Gradient|Pattern)$/.test(k) ? () => ({ addColorStop() {} }) : /ImageData$/.test(k) ? (a, b, c, d) => ({ data: new Uint8ClampedArray((c ?? a) * (d ?? b) * 4) }) : k === 'measureText' ? () => ({ width: 1 }) : () => {} });
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, children: [], on: {}, width: 300, height: 150, innerHTML: '', offsetWidth: 314, offsetHeight: 620, getContext() { return this.g ??= quiet(this); }, addEventListener(k, f) { this.on[k] = f; }, append(...c) { for (const x of c) { x.parent = this; this.children.push(x); } }, appendChild() {}, replaceChildren(...c) { this.children = []; this.append(...c); }, insertBefore(c) { (this.put ??= []).push(c); }, remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }, setPointerCapture() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 0 }), contains: () => true, get firstChild() { return this.children[0]; } });
for (const n of [1, 2, 3]) for (const t of '012345l') OSTOJA_PARTS[`wies${n}-${t}`] = [136, 90];      // the village of round 39
await import('./save.js'); await import('./app.js'); const M = OstojaMoves, R = OstojaRules, B = OstojaBoard, art = Object.fromEntries(Object.entries(OSTOJA_PARTS).map(([name, [width, height]]) => [name, { name, width, height }])), near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
// ---- the app over a view that notes what it is told
let view; const noted = { create: () => view = { W: 125, z: 1, x: 0, y: 0, backs: 0, sets: [], set(m, speed) { this.sets.push([m, speed]); }, back() { this.backs++; }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, signs() {}, glow() {}, pos: () => '' } };
function table(o = {}) { const el = node(), kids = Array.from({ length: 5 }, node), faults = []; el.children = kids; const a = OstojaApp.mount(el, art, { ...o, log: { report: (k, e) => faults.push(e), step() {} } }); return { a, st: a.st, DO: a.DO, faults, html() { a.draw(); return kids[3].innerHTML; } }; }

// ---- the view itself, on an empty screen; the pieces on their way (src/ui/placing.js) are played by hand
let env, P; globalThis.OstojaPlacing = { board: e => { env = e; const list = []; return P = { list, get busy() { return list.length > 0; }, shown: s => s, play(added, gone, speed) { if (!speed) return false; list.push(...added.map(one => ({ one }))); return true; }, stop() { return list.splice(0).map(o => o.one); }, done(o) { list.splice(list.indexOf(o), 1); env.over(o); } }; } };
Object.assign(globalThis, { document: { createElement: node }, devicePixelRatio: 2.625, addEventListener() {}, Image: class { set src(v) { Promise.resolve().then(() => this.onload?.()); } } }); await import('./easel.js'); await import('./view.js'); const real = globalThis.OstojaView;
let frames = []; globalThis.requestAnimationFrame = f => frames.push(f); globalThis.cancelAnimationFrame = i => { frames[i - 1] = null; }; const tick = (ms = 0) => new Promise(ok => setTimeout(ok, ms)), run = async (ms, each) => { for (const end = performance.now() + ms; performance.now() < end;) { const l = frames; frames = []; l.forEach(f => f?.(performance.now())); each?.(); await tick(4); } };
function screen(w = 412, h = 892) {
  const box = node(), kids = Array.from({ length: 7 }, node); kids[1].append(node(), node(), node()); kids[1].children[1].append(node(), node()); Object.assign(box, { offsetWidth: w, offsetHeight: h, getBoundingClientRect: () => ({ left: 0, top: 0, width: box.offsetWidth }) }); Object.defineProperty(box, 'children', { get: () => kids });
  const off = new AbortController(), V = real.create(box, art, { tap() {}, safe: () => ({ top: 44, bottom: 146 }), near: () => 96 * Math.min(w / 314, h / 620) / V.W, signal: off.signal }), finger = (type, id, x, y) => box.on[type]({ pointerId: id, type, clientX: x, clientY: y, target: { closest: () => null } }); return { V, off, finger, top: kids[6], at: () => [V.x, V.y, V.z] };
}
const isle = (seed, size) => B.settle(OstojaMap.make({ seed, size, shape: 'losowa' }), 4), town = (map, i) => { const h = map.houses.filter(h => h.kind === 'wies')[i]; return M.build(map, h.team, 'miasto', { id: M.cornerId(h, h.c), q: h.q, r: h.r, c: h.c }); }, seat = (V, h, map) => { const m = /left:([-\d.]+)px;top:([-\d.]+)px/.exec(V.pos(...B.stand(map.cells, h))); return [V.x + m[1] * V.z, V.y + m[2] * V.z]; };
const calm = (more = {}) => Object.assign(() => 1, { visit: () => ({ ms: 60, stay: 40, ...more }) });

test('131: simple fields are one of the three picture qualities, in both languages; how slow this phone was is kept in two steps', () => {
  const asked = []; globalThis.OstojaView = { ...noted, fine: (...a) => asked.push(a) }; try {
    const store = memory(), p = table({ store }); p.DO.sheet('settings'); p.st.tab = 'wyglad'; const html = p.html(); assert.equal(html.match(/data-a="set:look\.quality=/g).length, 3); assert.match(html, /data-a="set:look\.quality=lekka"[^>]*>(<[^>]*>)*Proste pola/); assert.deepEqual(OstojaWords.TEXT['quality.lekka'], ['Proste pola', 'Simple fields']);
    assert.deepEqual(asked[0].slice(0, 2), ['auto', 2]); assert.equal(store.getItem('ostoja.light'), '2'); table({ store }); assert.deepEqual(asked.at(-1).slice(0, 2), ['auto', 2], 'the next start knows it'); p.DO.set('look.quality=lekka'); assert.deepEqual(asked.at(-1).slice(0, 2), ['lekka', 2]); assert.deepEqual(p.faults, []);
  } finally { delete globalThis.OstojaView; }
});

test('137, 297: the map may go to a new construction only while no window lies over the island and nobody chooses a place; quicker bots, quicker way; it can be switched off', () => {
  globalThis.OstojaView = noted; try {
    const p = table(); p.a.begin(false); const g = p.st.game; g.s = { ...R.create({ map: OstojaMap.make(p.st.set), players: 4, tradeRule: 'tura', thief: true, seed: 5, first: 0 }), phase: 'main', turn: 0 }; p.a.draw(); const how = (t, kind = 'miasto') => view.sets.at(-1)[1].visit(t, kind); clearTimeout(g.timer);
    assert.ok(how(1).ms > 0 && how(1).ms + how(1).stay < 1000); assert.ok(!how(0), 'my own build keeps the camera still'); p.st.play.pace = 'szybkie'; assert.ok(how(1).ms < 300 && how(1).stay < 200, 'quicker'); p.st.play.pace = 'bardzo'; assert.ok(how(1).ms <= 200 && how(1).stay < 100); p.st.play.pace = 'spokojne';
    assert.ok(how(1, 'wies'), 'opening villages are shown'); assert.ok(!how(0, 'wies'), 'my own village keeps the camera still'); p.DO.set('play.visit=false'); assert.ok(!how(1) && !how(0)); p.DO.set('play.visit=true');
    view.visiting = true; p.a.draw(); assert.equal(view.backs, 0, 'nothing in the way'); for (const s of ['trade', 'pause', 'build']) { p.st.sheet = s; assert.ok(!how(1), s); p.a.draw(); assert.equal(view.backs, 1, `${s}: the map goes back`); view.backs = 0; p.st.sheet = null; }
    g.mode = { kind: 'droga', at: null, places: [] }; assert.ok(!how(1)); p.a.draw(); assert.equal(view.backs, 1); g.mode = null; g.cards = [{ html: '', at: 0, key: 1 }]; assert.equal(how(1).low, true, 'the build is shown below the card'); g.s = { ...g.s, clock: 60 }; assert.equal(how(1).low, true, 'the game goes on under it, as online: so does the map, below the card'); g.s = { ...g.s, clock: 0 }; g.cards = []; assert.equal(how(1).low, false);
    globalThis.matchMedia = () => ({ matches: true }); assert.ok(!how(1), 'reduced motion keeps the camera still'); assert.deepEqual(p.faults, []); clearTimeout(g.timer);
  } finally { delete globalThis.matchMedia; delete globalThis.OstojaView; }
});

test('134: the setup screen is seen before its island is made; it is made once for the small map and the game', async () => {
  const frames = [], { make } = OstojaMap, made = [], ahead = [], real = globalThis.requestAnimationFrame; OstojaMap.make = o => { made.push(o.size); return make(o); }; globalThis.requestAnimationFrame = f => frames.push(f); globalThis.OstojaView = { ...noted, fine() {}, ahead: m => ahead.push(m) }; try {
    const p = table(); p.DO.go('setup'); p.st.set.size = 'duza'; assert.match(p.html(), /data-map/); assert.deepEqual([made.length, ahead.filter(Boolean).length], [0, 0]); frames.splice(0).forEach(f => f()); await new Promise(ok => setTimeout(ok, 20));
    assert.deepEqual(made, ['duza']); assert.equal(ahead.filter(Boolean).length, 0, 'only the visible setup preview gets art work'); p.html(); p.html(); assert.equal(made.length, 1, 'a tap on the screen makes no new one'); p.DO.seed(); p.html(); assert.equal(made.length, 1); p.a.begin(); assert.equal(made.length, 2, 'the game does not wait for a frame'); assert.equal(p.st.game.map.seed, p.st.set.seed); assert.deepEqual(p.faults, []); await new Promise(ok => setTimeout(ok, 5)); clearTimeout(p.st.game.timer); p.a.end();
  } finally { OstojaMap.make = make; globalThis.requestAnimationFrame = real; delete globalThis.OstojaView; }
});

test('126: two fingers come as close on every size of island: a field takes about three quarters of a phone, and the sharp pieces are nearly as fine as the screen there', () => {
  for (const size of ['srednia', 'duza', 'ogromna']) { const s = screen(), { V } = s; V.set(isle(9, size)); V.flush(); V.zoom(99); const px = V.z * V.W; assert.ok(px > 288 && px < 320, `${size}: ${px}`); assert.ok(px > 1.7 * V.W - 1e-6, 'never less than before'); V.zoom(1e-9); assert.ok(V.z * V.W < 60); s.off.abort(); }
});

test('134: two fingers that make the island small paint its numbers anew only a few times, never smaller than what can be read from afar, and at the end in the exact size', () => {
  const s = screen(), { V } = s, set = []; s.top.style.setProperty = (k, v) => { if (k === '--nf') set.push([v, V.z]); }; V.set(isle(9, 'duza')); V.flush(); V.zoom(4); set.length = 0; s.finger('pointerdown', 1, 100, 400); s.finger('pointerdown', 2, 312, 400); for (let i = 0; i <= 60; i++) { s.finger('pointermove', 2, 312 - 3 * i, 400); if (i % 10 === 0) frames.splice(0).forEach(f => f?.(performance.now())); }
  assert.ok(V.z * V.W < 60, `${V.z * V.W}`); const seen = set.filter(([v]) => v); assert.ok(seen.length > 1 && seen.length < 9, `${seen.length} sizes`); const least = z => Math.max(20, Math.min(28, .6 * V.W * z)); for (const [v, z] of seen) assert.ok(v * 17 * z > least(z) - 1e-6 && v * 17 * z < least(z) * 1.165); s.finger('pointerup', 2, 132, 400); const now = set.at(-1)[0] * 17 * V.z; assert.ok(now > least(V.z) - 1e-6 && now < least(V.z) * 1.051, `${now}`); s.off.abort();
});

test('137: a town that is placed: the map glides there, a little closer, the town begins once it is there, and the map glides back to the very same place', async () => {
  const s = screen(), { V } = s, map = isle(9, 'duza'); V.set(map); V.flush(); const was = s.at(), next = town(map, 0), h = next.houses.at(-1); V.set(next, calm()); const o = P.list[0]; assert.equal(o.one.kind, 'miasto'); assert.ok(V.visiting); assert.ok(env.hold(o), 'it waits for the map');
  await run(150); assert.ok(!env.hold(o), 'now it may begin'); assert.ok(V.z > was[2] * 1.5 && V.z * V.W < 126, 'a little closer'); const [x, y] = seat(V, h, next); assert.ok(x > 90 && x < 322 && y > 150 && y < 700, `in the middle: ${x} ${y}`); const there = s.at(); await run(60); assert.deepEqual(s.at(), there, 'it stays while the town is built'); P.done(o); await run(220); assert.ok(!V.visiting); assert.deepEqual(s.at(), was);
  const all = town(town(next, 0), 0); V.set(all, calm()); const [a, b] = P.list; await run(120); assert.ok(!env.hold(a) && env.hold(b), 'one after the other'); P.done(a); await run(120); assert.ok(!env.hold(b)); P.done(b); await run(220); assert.deepEqual(s.at(), was, 'home from the last one'); s.off.abort();
});

test('137: a finger ends the visit at once and keeps the map; roads get the same visit and a held finger keeps the view', async () => {
  const s = screen(), { V } = s, map = isle(9, 'duza'); V.set(map); V.flush(); const was = s.at(); V.set(town(map, 0), calm()); await run(30); s.finger('pointerdown', 1, 200, 400); const here = s.at(); assert.notDeepEqual(here, was); assert.ok(!V.visiting); const o = P.list[0]; assert.ok(!env.hold(o), 'the town does not wait any longer'); await run(120); assert.deepEqual(s.at(), here); P.done(o); await run(120); assert.deepEqual(s.at(), here);
  const two = town(town(map, 0), 0); V.set(two, calm()); assert.ok(!V.visiting, 'a finger is on the map'); s.finger('pointerup', 1, 200, 400); P.list.splice(0); V.whole(); const three = town(two, 0); V.set(three, calm()); assert.ok(!V.visiting, 'it has just been there'); P.list.splice(0); const four = town(three, 0); V.set(four, Object.assign(() => 1, { visit: () => false })); assert.ok(!V.visiting, 'the camera stays when the app declines a visit'); P.list.splice(0); s.off.abort();
  const t = screen(); t.V.set(map); t.V.flush(); const at = t.at(), g = M.graph(map), v = M.places(map, 1, 'wies', { first: true })[0], e = M.places(map, 1, 'droga')[0]; t.V.set(M.build(map, 1, 'droga', e), calm()); assert.equal(P.list.length, 1); await run(100); assert.notDeepEqual(t.at(), at, 'the camera moves to the road'); P.done(P.list[0]); await run(220); assert.deepEqual(t.at(), at); t.V.set(map); t.V.flush(); t.V.set(M.build(map, 1, 'wies', v), calm()); await run(100); assert.ok(t.V.visiting, 'a village'); t.V.back(); await run(320); assert.deepEqual(t.at(), at); P.list.splice(0); t.V.set(map); t.V.flush(); const h = map.houses.find(h => h.kind === 'wies'), [x, y] = B.stand(map.cells, h); t.V.look(x, y, 1); const close = t.at(); t.V.set(town(map, 0), calm()); assert.ok(t.V.visiting); await run(120); P.done(P.list[0]); await run(220); assert.deepEqual(t.at(), close, 'return to an already close view'); t.V.whole(); t.V.set(map); t.V.flush(); const w = t.at(); t.V.set(town(map, 0), Object.assign(() => 1, { visit: () => null })); await run(80); assert.deepEqual(t.at(), w, 'the app says no'); assert.ok(g); t.off.abort();
});

test('297: a town built while the map is still on its way back ends at the same place; a tap that moved nothing does not keep the next one from being shown; reduced motion keeps the current view', async () => {
  const s = screen(), { V } = s, map = isle(9, 'duza'); V.set(map); V.flush(); const was = s.at(); let now = town(map, 0); V.set(now, calm()); await run(120); P.list.splice(0); V.back(); await run(40); assert.notDeepEqual(s.at(), was); V.set(now = town(now, 0), calm()); await run(120); assert.ok(V.visiting); P.done(P.list[0]); await run(220); assert.deepEqual(s.at(), was);
  s.finger('pointerdown', 1, 200, 400); s.finger('pointerup', 1, 200, 400); await run(480); V.set(now = town(now, 0), calm()); assert.ok(V.visiting); V.back(); await run(320); P.list.splice(0); s.finger('pointerdown', 1, 200, 400); s.finger('pointermove', 1, 230, 400); s.finger('pointerup', 1, 230, 400); await run(480); const moved = s.at(); V.set(now = town(now, 0), calm()); assert.ok(!V.visiting, 'the map was moved a moment ago'); assert.deepEqual(s.at(), moved); P.list.splice(0);
  await run(800); const play = P.play; P.play = () => false; globalThis.matchMedia = () => ({ matches: true }); try { V.set(town(now, 0), calm()); V.flush(); assert.ok(!V.visiting); assert.deepEqual(s.at(), moved); } finally { delete globalThis.matchMedia; P.play = play; s.off.abort(); }
});

test('533: a build waits for an in-progress board patch, and a board correction cancels its visit', async () => {
  const s = screen(), { V } = s, map = isle(9, 'duza'), old = town(map, 0);
  V.set(old); V.flush(); const home = s.at();
  try {
    real.rest(400);
    V.set(map);
    V.set(town(map, 1), calm());
    assert.ok(!V.visiting, 'the old town is still being erased');
    real.rest(0); V.flush();
    const [building] = P.list;
    assert.ok(V.visiting && env.hold(building), 'the new town still waits for the camera');
    V.set(map); V.flush();
    assert.ok(!V.visiting && !P.list.length, 'the board correction releases the pending construction');
    await run(350);
    assert.deepEqual(s.at(), home);
  } finally { real.rest(0); s.off.abort(); }
});

test('131: from fine to lighter to simple fields and back: the island is painted anew only when its fields change; the frames of a movement reach the meter', async () => {
  const anew = [], { whole } = OstojaEasel; OstojaEasel.whole = (want, ...a) => { anew.push(want.simple); return whole(want, ...a); }; real.fine('auto', 0); const s = screen(), { V } = s; V.set(isle(9, 'srednia')); V.flush(); assert.ok(!V.busy); real.fine('auto', 1); assert.ok(real.light); assert.equal(real.simple, false); assert.ok(!V.busy, 'lighter pictures come with the next pieces');
  real.fine('auto', 2); assert.ok(real.simple); for (let i = 0; i < 99 && anew.length < 2; i++) await tick(10); assert.deepEqual(anew, [false, true], 'the island is painted anew'); V.flush();  real.fine('ladna'); assert.ok(!real.simple && V.busy); V.flush(); real.fine('lekka'); assert.ok(real.simple && real.light && V.busy); V.flush(); real.fine('auto', 2); assert.ok(real.simple && !V.busy, 'nothing changes'); real.fine('auto', 1); assert.ok(!real.simple && real.light); s.off.abort(); real.fine('auto'); OstojaEasel.whole = whole;
});

// ---- the Worker, with pictures that only have a name
test('131: with simple fields the Worker paints every field from simple/, from far and from close, without the pictures of the coast', async () => {
  const got = [], out = [], lists = [], FAR = ['las0', 'zboze1', 'trawa', 'klif0'], SIMPLE = ['las0', 'zboze1', 'gory0', 'trawa'], sizes = { las0: [384, 280], zboze1: [384, 260], gory0: [384, 280], trawa: [1800, 1200], klif0: [90, 90], 'nr-plotno': [90, 90] };
  const box = { OSTOJA_PARTS: sizes, OSTOJA_BIG: Object.keys(sizes), OSTOJA_FAR: FAR, OSTOJA_SIMPLE: SIMPLE, WorkerGlobalScope: { [Symbol.hasInstance]: () => true }, name: 'simple', performance, AbortController, setTimeout: (...a) => { const t = setTimeout(...a); t.unref(); return t; }, clearTimeout, console, MessageChannel: class { constructor() { let f; this.port1 = { set onmessage(v) { f = v; } }; this.port2 = { postMessage: () => setImmediate(() => f()) }; } }, postMessage: o => out.push(o), fetch: async u => ({ ok: true, blob: async () => u }), createImageBitmap: async (u, ...a) => { if (typeof u === 'string') got.push([u, a.at(-1)?.resizeWidth]); return { u, width: 10, height: 10, close() {} }; }, OffscreenCanvas: class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return { filter: '', drawImage() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {} }; } transferToImageBitmap() { return {}; } } };
  box.OstojaBoard = { ...Object.fromEntries(['lens', 'centre', 'holder', 'dock', 'plain', 'fieldArt'].map(k => [k, B[k]])), drawing: function* (want, W, ox, oy, w, h, pics) { lists.push(Object.fromEntries(Object.entries(pics).map(([n, p]) => [n, p.u]))); const c = () => new box.OffscreenCanvas(8, 8); return { land: c(), lights: c(), coast: c(), mirror: c(), shoal: c() }; } }; box.OstojaBeach = { water() {} }; box.OstojaSea = { nearing: function* () { return { dark: new box.OffscreenCanvas(8, 8), bright: new box.OffscreenCanvas(8, 8) }; } };
  vm.createContext(box); vm.runInContext(readFileSync(new URL('./easel.js', import.meta.url), 'utf8'), box); const cells = [{ q: 0, r: 0, t: 'las', v: 0, n: 5 }, { q: 2, r: 0, t: 'zboze', v: 1, n: 6 }], want = { cells, houses: [], roads: [], ports: [], plain: true }, F = { ox: 60, oy: 60, w: 400, h: 300 }; let id = 0;
  const ask = async (kind, simple, more) => { const from = lists.length; box.onmessage({ data: { id: ++id, kind, isle: 1, cells, want: { ...want, simple }, W: 100, F, ...more } }); for (let i = 0; i < 300 && lists.length === from; i++) await tick(5); await tick(20); return lists.at(-1); }, piece = { list: [{ S: 4, x: 0, y: 0, t: 128 }], fine: true, first: true };
  await tick(30); const far = await ask('whole', true, { s: 1 }); assert.deepEqual([far.las0, far.zboze1, far.trawa, far.klif0, far['nr-plotno']], ['simple/las0.webp', 'simple/zboze1.webp', 'simple/trawa.webp', undefined, 'parts/nr-plotno.webp']);
  const mid = await ask('pieces', true, piece); assert.equal(mid.las0, 'simple/las0.webp'); assert.ok(!got.some(([u]) => /^(parts|far|big)\/(las|zboze)/.test(u)), 'the detailed fields are not even fetched'); got.length = 0; const big = await ask('pieces', true, { ...piece, big: true }); assert.equal(big.las0, 'simple/las0.webp'); assert.match(big['nr-plotno'], /^big\//); assert.ok(!got.some(([u]) => u.startsWith('simple/')), 'one size for every zoom, fetched once');
  const nice = await ask('pieces', false, piece); assert.deepEqual([nice.las0, nice.trawa], ['parts/las0.webp', 'parts/trawa.webp'], 'and the detailed ones again'); const back = await ask('whole', false, { s: 1 }); assert.deepEqual([back.las0, back.klif0], ['far/las0.webp', 'far/klif0.webp']); assert.ok(!out.some(o => o.error), JSON.stringify(out.find(o => o.error)));
});

test('689: the board worker limits decodes, closes canceled images, and does not gather without a scene', async () => {
  const requests = [], out = [], decoding = [];
  let drawn = 0, closed = 0, active = 0, peak = 0;
  const sizes = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`nr-${i}`, [10, 10]]));
  const box = {
    OSTOJA_PARTS: sizes, WorkerGlobalScope: { [Symbol.hasInstance]: () => true }, AbortController, performance,
    MessageChannel: class { constructor() { let f; this.port1 = { set onmessage(v) { f = v; } }; this.port2 = { postMessage: () => setImmediate(() => f()) }; } },
    postMessage: m => out.push(m),
    fetch: async (name, { signal }) => { requests.push([name, signal]); return { ok: true, blob: async () => name }; },
    createImageBitmap: () => {
      active++; peak = Math.max(peak, active);
      return new Promise(resolve => decoding.push(() => { active--; resolve({ close() { closed++; } }); }));
    },
    OffscreenCanvas: class {
      getContext() { return { filter: '' }; }
      transferToImageBitmap() { return {}; }
    },
    OstojaBoard: { fieldArt: B.fieldArt, *drawing() { drawn++; const canvas = () => new box.OffscreenCanvas(); return { land: canvas(), lights: canvas(), coast: canvas(), mirror: canvas(), shoal: canvas() }; } },
  };
  vm.createContext(box); vm.runInContext(readFileSync(new URL('./easel.js', import.meta.url), 'utf8'), box);
  await tick(10);
  assert.equal(requests.length, 0);
  const cells = [{ q: 0, r: 0, t: 'las', v: 0, n: 5 }], want = { houses: [], ports: [], cells: null }, F = { ox: 60, oy: 60, w: 400, h: 300 };
  box.onmessage({ data: { id: 1, kind: 'scrap', isle: 1, cells, want, F, W: 100 } });
  await tick(10);
  assert.equal(requests.length, 3);
  assert.equal(decoding.length, 3);
  box.onmessage({ data: { stop: 1 } });
  for (const resolve of decoding.splice(0)) resolve();
  await tick(10);
  assert.ok(requests.every(([, signal]) => signal.aborted));
  assert.equal(requests.length, 3, 'no more assets start after cancellation');
  assert.equal(closed, 3);
  assert.ok(!out.some(o => o.id === 1));
  assert.equal(drawn, 0);

  box.onmessage({ data: { id: 2, kind: 'scrap', isle: 1, want: { ...want }, F, W: 100 } });
  for (let i = 0; i < 20 && !out.some(o => o.id === 2); i++) {
    await tick(5);
    for (const resolve of decoding.splice(0)) resolve();
  }
  assert.equal(peak, 3);
  assert.equal(drawn, 1);
  assert.ok(out.some(o => o.id === 2 && o.out));
  assert.equal(requests.length, 13, 'no speculative gather after handing the requested picture back');
});

test('403: a simple island is painted with one or two pictures of a kind, whatever its map names, and the map keeps its numbers; the detailed one names its own', () => {
  const kinds = { las: 4, gory: 3, glina: 3, zboze: 3, owce: 10, pust: 4 }, cells = Object.entries(kinds).flatMap(([t, n], r) => Array.from({ length: n }, (_, v) => ({ q: v * 2 + r % 2, r, t, v, n: 5 }))), was = JSON.stringify(cells), used = simple => { const names = new Set(), pics = Object.fromEntries(Object.keys(OSTOJA_PARTS).map(n => [n, { name: n, width: 10, height: 10 }])), make = document.createElement; document.createElement = (...a) => { const c = make(...a), g = c.getContext(); c.getContext = () => new Proxy(g, { get: (t, k) => k === 'drawImage' ? i => { if (i?.name) names.add(i.name); } : t[k], set: (t, k, v) => { t[k] = v; return true; } }); return c; }; try { const map = { seed: 1, cells, ports: [], houses: [], roads: [], road: 'barwa', simple, plain: true }, F = B.frame(map, 100); B.draw(map, 100, F.ox, F.oy, F.w, F.h, pics, { s: 1, x: 0, y: 0, w: F.w, h: F.h, whole: true, bare: true }); } finally { document.createElement = make; } return [...names].filter(n => /^(las|gory|glina|zboze|owce|pust)\d$/.test(n)).sort(); };
  assert.deepEqual(used(false), [...new Set(cells.map(B.fieldArt))].sort()); const few = used(true); assert.deepEqual(few, [...new Set(cells.map(B.plain))].sort()); for (const t in kinds) assert.ok([1, 2].includes(few.filter(n => n.startsWith(t)).length), t); assert.equal(JSON.stringify(cells), was);
});

test('404: with simple fields the harbours are the simple ones too: free, of a village and of a town, only those the table needs, and no detailed one is fetched', async () => {
  const got = [], lists = [], ports = ['n', 'n-l', 'l', '0', '1', 'x', 'xm'].flatMap(k => ['porta-', 'porta-m-'].map(b => b + k)), SIMPLE = ['las0', 'trawa', ...ports], sizes = Object.fromEntries([...SIMPLE, 'wies1-1', 'wies3-3'].map(n => [n, [90, 90]]));
  const box = { OSTOJA_PARTS: sizes, OSTOJA_BIG: Object.keys(sizes), OSTOJA_FAR: Object.keys(sizes), OSTOJA_SIMPLE: SIMPLE, WorkerGlobalScope: { [Symbol.hasInstance]: () => true }, name: 'simple', performance, AbortController, setTimeout: (...a) => { const t = setTimeout(...a); t.unref(); return t; }, clearTimeout, console, MessageChannel: class { constructor() { let f; this.port1 = { set onmessage(v) { f = v; } }; this.port2 = { postMessage: () => setImmediate(() => f()) }; } }, postMessage() {}, fetch: async u => ({ ok: true, blob: async () => u }), createImageBitmap: async u => { if (typeof u === 'string') got.push(u); return { u, width: 10, height: 10, close() {} }; }, OffscreenCanvas: class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return { filter: '', drawImage() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {} }; } transferToImageBitmap() { return {}; } } };
  box.OstojaBoard = { ...Object.fromEntries(['lens', 'centre', 'holder', 'dock', 'dockBox', 'plain', 'fieldArt', 'from'].map(k => [k, B[k]])), PAINTED: 6, drawing: function* (want, W, ox, oy, w, h, pics) { lists.push(Object.fromEntries(Object.entries(pics).map(([n, p]) => [n, p.u]))); const c = () => new box.OffscreenCanvas(8, 8); return { land: c(), lights: c(), coast: c(), mirror: c(), shoal: c() }; } }; box.OstojaBeach = { water() {} };
  vm.createContext(box); vm.runInContext(readFileSync(new URL('./easel.js', import.meta.url), 'utf8'), box); const cells = [{ q: 0, r: 0, t: 'las', v: 0, n: 5 }, { q: 8, r: 0, t: 'las', v: 0, n: 5 }], want = { cells, houses: [{ q: 0, r: 0, c: 3, kind: 'wies', v: 1, team: 1 }, { q: 8, r: 0, c: 3, kind: 'wies', v: 1, team: 3 }], roads: [], ports: [{ q: 0, r: 0, e: 'SW', rate: 3 }], plain: true, simple: true }, F = { ox: 60, oy: 60, w: 400, h: 300 }; let id = 0;
  await tick(30); got.length = 0; for (const [kind, more] of [['whole', { s: 1 }], ['pieces', { list: [{ S: 4, x: 0, y: 0, t: 128 }], fine: true, first: true, big: true }]]) { const from = lists.length; box.onmessage({ data: { id: ++id, kind, isle: 1, cells, want, W: 100, F, ...more } }); for (let i = 0; i < 300 && lists.length === from; i++) await tick(5); assert.equal(lists.length, from + 1, kind); const l = lists.at(-1); for (const n of ['porta-n', 'porta-n-l', 'porta-1', 'porta-m-1', 'porta-m-l', 'las0']) assert.equal(l[n], `simple/${n}.webp`, `${kind} ${n}`); }
  assert.equal(lists.at(-1)['wies3-3'], 'parts/wies3-3.webp', 'the tile painter can visit a house outside the high-resolution region');
  assert.ok(!got.some(u => /^(parts|big|far)\/(port|las)/.test(u)), got.join()); assert.ok(!got.some(u => /port\S*-0\./.test(u)), 'nobody at the table has these colours');
});

test('170: with simple fields the shore is one drawn band all around, no picture of the coast is touched and nothing is blurred, for the whole island and for a sharp piece', async () => {
  const make = document.createElement, used = new Set(); let blurs = 0, faces = 0; document.createElement = (...a) => { const n = make(...a), g = n.getContext(), more = { drawImage: i => { if (i?.pic) used.add(i.pic); }, fill: () => { faces++; }, set filter(v) { if (v !== 'none') blurs++; } }; n.getContext = () => new Proxy(g, { get: (t, k) => k in more ? more[k] : t[k], set: (t, k, v) => { if (k === 'filter') more.filter = v; else t[k] = v; return true; } }); return n; }; try {
    const pics = Object.fromEntries(Object.keys(OSTOJA_PARTS).map(n => [n, { pic: n, width: 100, height: 100 }])), COAST = /^(klif|skarpa|skala|tyl|pl-|rzecz|zwir|piasek|brzeg)/;
    for (const seed of [9, 11, 12]) { const map = { ...isle(seed, 'duza'), tilt: .12, high: 1.2, road: 'barwa', beach: 2, sand: 'jasna', plain: true, simple: true }, F = B.frame(map, 125); map.half = F.half; const out = B.run(OstojaEasel.whole(map, 125, F, pics, 1)); assert.deepEqual(Object.keys(out).sort(), ['bright', 'dark', 'lamps', 'land']); assert.equal(out.dark.width, Math.ceil(out.land.width / 2)); assert.equal(out.bright.width, 1, 'one layer of water, not two'); B.run(OstojaEasel.pieces(map, 125, F, pics, [{ S: 3, x: 0, y: 0, t: 160 }])); }
    assert.deepEqual([...used].filter(n => COAST.test(n)), []); assert.ok(used.has('las0') || used.has('las1')); assert.equal(blurs, 0); assert.ok(faces > 300);
    // every edge at the sea has its band, and its foot lies outside the land
    const map = isle(9, 'duza'), at = new Set(map.cells.map(c => `${c.q},${c.r}`)), edges = map.cells.reduce((n, c) => n + Object.values(OstojaMap.STEP).filter(([q, r]) => !at.has(`${c.q + q},${c.r + r}`)).length, 0), loops = OstojaBeach.drawn(map); assert.equal(loops.flat().length, edges * 5); const inside = (x, y) => map.cells.some(c => { const [u, v] = B.centre(c), dx = Math.abs(x - u), dy = Math.abs(y - v); return dx < .49 && dy < .35 - .36 * dx; });
    assert.ok(loops.flat().filter(p => inside(p.u, p.v)).length < loops.flat().length * .02); const least = Math.min(...loops.flat().map(p => Math.hypot(p.u - p.x, p.v - p.y))); assert.ok(least > .035, `nowhere is the land cut off: ${least}`);
  } finally { document.createElement = make; }
});

test('695: the shared worker budget closes art from the oldest island first', async () => {
  const fetched = [], closed = [], out = [];
  const box = {
    OSTOJA_PARTS: { las0: [10, 10], las1: [10, 10], las2: [10, 10] },
    WorkerGlobalScope: { [Symbol.hasInstance]: () => true }, AbortController, performance,
    MessageChannel: class { constructor() { let f; this.port1 = { set onmessage(v) { f = v; } }; this.port2 = { postMessage: () => setImmediate(() => f()) }; } },
    postMessage: message => out.push(message),
    fetch: async name => { fetched.push(name); return { ok: true, blob: async () => name }; },
    createImageBitmap: async name => ({ width: 10, height: 10, close() { closed.push(name); } }),
    OffscreenCanvas: class {
      getContext() { return { filter: '' }; }
      transferToImageBitmap() { return {}; }
    },
    OstojaBoard: { fieldArt: B.fieldArt, *drawing() {
      const canvas = () => new box.OffscreenCanvas();
      return { land: canvas(), lights: canvas(), coast: canvas(), mirror: canvas(), shoal: canvas() };
    } },
  };
  vm.createContext(box);
  vm.runInContext(readFileSync(new URL('./easel.js', import.meta.url), 'utf8'), box);
  const F = { ox: 60, oy: 60, w: 400, h: 300 };
  async function render(id, isle, v) {
    const cells = [{ q: 0, r: 0, t: 'las', v, n: 5 }], want = { houses: [], ports: [], cells: null };
    box.onmessage({ data: { id, kind: 'scrap', isle, cells, want, F, W: 100, budget: 200 } });
    for (let i = 0; i < 80 && !out.some(message => message.id === id); i++) await tick(5);
    assert.ok(out.find(message => message.id === id)?.out);
  }
  await render(1, 1, 0);
  await render(2, 2, 1);
  await render(3, 3, 2);
  assert.deepEqual(closed, ['parts/las0.webp']);
  assert.equal(out.findLast(message => message.cachePixels !== undefined).cachePixels, 200);
  await render(4, 2, 1);
  assert.equal(fetched.filter(name => name === 'parts/las1.webp').length, 1, 'recent art remains usable');
});
