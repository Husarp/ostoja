// All histories in one window, and how long everybody takes (PLAN 322, 327). Run: node --test src/ui/history.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../errors.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, C = OstojaRoom.clock, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), SEC = 1000;
const memory = () => { const m = new Map(); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function mount(store = memory()) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, log: { report: (k, e) => faults.push([k, e.message]), step() {} } });
  return { ...a, store, faults, page: () => kids[3].innerHTML, tap(x) { const [k, ...v] = x.split(':'); a.DO[k](v.join(':')); a.draw(); } };
}
function table({ people = 1, bots = 1, clock = 60, hands = [], more = {}, store } = {}) {
  const p = mount(store); Object.assign(p.st.set, { size: 'srednia', clock, seats: Array.from({ length: people + bots }, (_, i) => i === 0 ? { me: 1 } : i < people ? { open: 1, local: 1 } : { bot: 1 }) }); p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hands[i] || {}), ...more }; p.draw(); return p;
}
// A pretended clock of our own: the one of node:test loses timers when others are cleared.
function timers(t) {
  const keep = { setTimeout, clearTimeout, setInterval, now: Date.now }, list = new Map(); let now = 1e12, id = 0; const add = (f, ms = 0, every = 0) => { list.set(++id, { f, at: now + ms, every }); const n = id; return { n, unref() {} }; };
  globalThis.setTimeout = (f, ms) => add(f, ms); globalThis.setInterval = (f, ms) => add(f, ms, ms); globalThis.clearTimeout = globalThis.clearInterval = x => { list.delete(x?.n); }; Date.now = () => now; t.after(() => { Object.assign(globalThis, { setTimeout: keep.setTimeout, clearTimeout: keep.clearTimeout, setInterval: keep.setInterval, clearInterval: keep.clearTimeout }); Date.now = keep.now; });
  const settle = async () => { for (let i = 0; i < 12; i++) await null; };
  return async ms => { const end = now + ms; await settle(); for (;;) { const [n, x] = [...list].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0] || []; if (!x) break; now = Math.max(now, x.at); if (x.every) x.at += x.every; else list.delete(n); x.f(); await settle(); } now = end; };
}

const took = p => p.st.game.took.rows, page = p => { p.draw(); return p.page(); };

test('time runs only for whoever is really on turn', async t => {
  const pass = timers(t), p = table({ clock: 0 }), g = p.st.game; g.s = { ...g.s, round: 2 }; g.took = null; p.draw(); await pass(20 * SEC); p.draw(); assert.deepEqual(took(p)[2], [20 * SEC, 0]);
  p.tap('sheet:pause'); await pass(60 * SEC); p.draw(); assert.equal(took(p)[2][0], 20 * SEC, 'a menu lies over the game'); p.tap('close'); await pass(5 * SEC); p.draw(); assert.equal(took(p)[2][0], 25 * SEC);
  g.air = Promise.resolve(); p.draw(); await pass(9 * SEC); g.air = null; p.draw(); assert.equal(took(p)[2][0], 25 * SEC, 'the dice roll');
  g.s = { ...g.s, phase: 'market', pending: [0, 1] }; p.draw(); await pass(9 * SEC); p.draw(); assert.equal(took(p)[2][0], 25 * SEC, 'others have to act'); assert.deepEqual(p.faults, []); p.end();
});
test('the times are kept in the save and with the finished game; damaged ones are left out', () => {
  const S = OstojaSave, p = table(), g = p.st.game; g.took = { rows: [[1000, 2000], [3000, 0]], at: [0, 0], from: null }; g.gains = [{ r: 1, by: 'roll', n: 8, all: [{ las: 1 }, {}] }];
  const text = S.pack(g, 0), d = S.unpack(text); assert.deepEqual(d.took, g.took.rows); assert.deepEqual(d.gains, g.gains); assert.equal(d.part, false);
  const spoil = f => { const x = JSON.parse(text); f(x); return S.unpack(JSON.stringify(x)); }; assert.deepEqual(spoil(x => { x.took = [['<b>', 1]]; }).took, []); for (const bad of [undefined, 5, [{ r: 1, by: '<b>', got: {} }], [{ r: 1, by: 'bank', p: 0, got: { las: '<b>' } }]]) { const x = spoil(x => { x.gains = bad; }); assert.deepEqual(x.gains, []); assert.equal(x.part, true); }
  g.s = { ...g.s, over: { reason: 'cel', winner: 0, best: [0], points: [10, 3] } }; const end = S.unpackEnd(S.packEnd({ s: g.s, me: 0, names: g.names, levels: [null, 1], hues: [0, 1], took: g.took, gains: g.gains })); assert.deepEqual(end.took, g.took.rows); assert.deepEqual(end.gains, g.gains); p.end();
});
test('one window with tabs: every entrance opens its own, and the times show all and on average', () => {
  const p = table(), g = p.st.game; g.took = { rows: [[60_000, 0], [30_000, 10_000], [0, 20_000]], at: [0, 0], from: null }; p.tap('sheet:moves'); let html = page(p); assert.match(html, /Ostatnie ruchy/); for (const v of ['rolls', 'moves', 'goods', 'times']) assert.ok(html.includes(`data-a="hist:${v}"`), v);
  assert.match(html, /data-a="hist:goods"[^>]*>.*class="history-mixed"[^>]*><i class="p-g-las"><\/i><i class="p-g-gory"><\/i><i class="p-g-owce"><\/i>/);
  assert.match(html, /data-a="hist:times"[^>]*>.*src="ui\/history-hourglass.webp"/);
  p.tap('hist:times'); html = page(p); assert.equal(p.st.sheet, 'stats'); assert.match(html, /1:30<\/b>/); assert.match(html, /średnio 0:45 na turę/); assert.match(html, /0:30<\/b>/); assert.match(html, /średnio 0:15 na turę/); assert.doesNotMatch(html, /<polyline/, 'the chart is about points and stands elsewhere');
  p.tap('close'); p.tap('sheet:stats'); assert.match(page(p), /Czas graczy/, 'the tab is remembered'); p.tap('hist:rolls'); assert.match(page(p), /Rzuty kośćmi/);
  g.s = { ...g.s, over: { reason: 'cel', winner: 0, best: [0], points: [10, 3] } }; p.st.hist.v = 'times'; p.tap('sheet:stats'); assert.match(page(p), /Podsumowanie/, 'the end opens the summary'); assert.deepEqual(p.faults, []); p.end();
});
test('goods: mine from everywhere, of others only what the fields gave', () => {
  const p = table({ bots: 2 }), g = p.st.game; g.s = { ...g.s, round: 4 };
  const H = OstojaHistory({ st: p.st, G: () => g, me: () => 0, M: OstojaMoves, TEAM: ['#111', '#222', '#333'], sq: () => '', btn: (a, h) => h, ic: () => '', pic: n => `[${n}]`, face: () => '', wide: () => '', hot: () => false, inGame: () => true, words: OstojaWords.make('pl'), rolls: () => '', takes() {} });
  H.keep([{ type: 'roll', player: 1, dice: [3, 5] }, { type: 'harvest', got: [{ las: 2 }, { glina: 1, owce: 0 }, {}] }]); H.keep([{ type: 'harvest', got: [{}, {}, {}] }]); H.keep([{ type: 'bank', player: 0, give: 'las', get: 'owce', rate: 4 }]); H.keep([{ type: 'bank', player: 1, give: 'las', get: 'owce', rate: 4 }]);
  H.keep([{ type: 'take', player: 1, from: 0, give: { zboze: 1 }, get: { gory: 2 } }]); H.keep([{ type: 'take', player: 1, from: 2, give: { zboze: 1 }, get: { gory: 2 } }]); H.keep([{ type: 'play', player: 0, kind: 'danina', good: 'las', from: [1, 2] }]); H.keep([{ type: 'play', player: 1, kind: 'wozy', get: { las: 2 } }]); H.keep([{ type: 'play', player: 0, kind: 'jarmark' }]);
  assert.deepEqual(g.gains, [{ r: 4, by: 'roll', n: 8, all: [{ las: 2 }, { glina: 1 }, {}] }, { r: 4, by: 'bank', p: 0, got: { owce: 1 } }, { r: 4, by: 'take', p: 0, got: { gory: 2 }, from: 1 }, { r: 4, by: 'play', p: 0, got: { las: 2 }, kind: 'danina' }]);
  p.st.hist = { g, over: false, v: 'goods' }; const html = H.sheets.stats(); assert.match(html, /\[g-las\]<s>4</); assert.match(html, /Rzut: 8/); assert.match(html, /Karta: Danina/); assert.match(html, /Runda 4/); g.veil = true; assert.doesNotMatch(H.sheets.stats(), /Karta: Danina/, 'the phone is passed on'); p.end();
});
