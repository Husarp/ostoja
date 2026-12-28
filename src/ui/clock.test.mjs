// The clock of a game in the app (one phone: the app keeps it; online: the server does and the phone counts down) and trade after a market day. Time is pretended.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../errors.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, C = OstojaRoom.clock, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), SEC = 1000;
const memory = () => { const m = new Map(); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function mount(store = memory()) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, log: { report: (k, e) => faults.push([k, e.message]), step() {} } });
  return { ...a, store, faults, tap(x) { const [k, ...v] = x.split(':'); a.DO[k](v.join(':')); a.draw(); } };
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

test('284: no time limit unless somebody chose one, against bots, on one phone and online', t => {
  timers(t); const p = mount(), limit = (seats, clock = 0) => { p.st.set.clock = clock; p.st.set.seats = seats; p.begin(); return p.st.game.s.clock; }, me = { me: 1 }, bot = { bot: 1 }, friend = { open: 1, local: 1 };
  assert.equal(limit([me, bot, bot]), 0); assert.equal(limit([me, friend]), 0); assert.equal(limit([me, bot], null), 0, 'a setup from before'); assert.equal(limit([me, bot], 45), 45); assert.equal(limit([me, friend], 90), 90); assert.equal(OstojaRoom.make({ code: 'ACDEFG', name: 'x' }).data.set.clock, 0); p.end();
});
test('my time is over: the turn ends by itself, open windows close, the last ten seconds are drawn; a menu and the background stop the clock', async t => {
  const pass = timers(t), p = table({ hands: [{ las: 3 }, {}] }), g = p.st.game, left = () => p.clock()?.left; assert.deepEqual(p.clock(), { left: 60 * SEC, of: 60 * SEC, seats: [0], runs: true }); await pass(20 * SEC); assert.equal(left(), 40 * SEC);
  p.tap('sheet:pause'); await pass(300 * SEC); assert.deepEqual([left(), p.clock().runs], [40 * SEC, false]); p.tap('close'); await pass(29 * SEC); p.tap('sheet:trade'); assert.equal(p.st.sheet, 'trade'); await pass(10 * SEC); assert.equal(g.s.turn, 0); assert.equal(left(), SEC); await pass(SEC); assert.equal(g.s.turn, 1); assert.equal(p.st.sheet, null); assert.equal(p.clock(), null, 'no clock is shown for a bot');
  await pass(5 * SEC); assert.ok(g.s.rolls.length > 1, 'the bot goes on'); assert.deepEqual(p.faults, []); p.end();
});
test('not rolled: the dice are rolled and the turn ends', async t => { const pass = timers(t), p = table({ more: { phase: 'roll', dice: null } }), g = p.st.game; g.s = { ...g.s, on: { ...g.s.on, market: false } }; await pass(60 * SEC); assert.equal(g.s.rolls.length > 1, true); await pass(SEC); assert.equal(g.s.turn, 1); assert.deepEqual(p.faults, []); p.end(); });
test('two people on one phone: each has a time of their own to give goods back, and the clock waits while the phone is handed over', async t => {
  const pass = timers(t), p = table({ people: 2, bots: 0, hands: [{ las: 9 }, { owce: 9 }], more: { phase: 'discard', dice: [3, 4], pending: [0, 1] } }), g = p.st.game; p.run(); await pass(10 * SEC); assert.equal(p.clock().left, 20 * SEC); await pass(21 * SEC); assert.deepEqual(g.s.pending, [1]); assert.equal(p.st.sheet, 'cover'); await pass(500 * SEC); assert.deepEqual(g.s.pending, [1]);
  p.tap('openhand'); await pass(100); assert.equal(p.st.sheet, 'discard'); assert.equal(p.clock().left, 30 * SEC - 100); await pass(30 * SEC); assert.equal(g.s.phase, 'market'); assert.deepEqual([g.s.hands[0].las, g.s.hands[1].owce], [8, 8]); assert.deepEqual(p.faults, []); p.end();
});
test('closed and opened again: the turn goes on with the time it had', async t => {
  const pass = timers(t), p = table({ hands: [{ las: 1, glina: 1 }, {}] }); await pass(30 * SEC); const road = { type: 'build', kind: 'droga', place: R.places(p.st.game.s, 0, 'droga')[0].id }; p.play({ player: 0, ...road }); const built = p.st.game.map.roads.length; p.end(); await pass(3600 * SEC); const q = mount(p.store), g = q.st.game; assert.ok(g, JSON.stringify(q.faults)); assert.equal(g.map.roads.length, built); q.tap('back'); assert.equal(q.clock().left, 30 * SEC);
  q.draw(); assert.deepEqual(g.s.hands[0], {}); assert.equal(q.clock().left, 30 * SEC); await pass(30 * SEC); assert.equal(g.s.turn, 1); assert.deepEqual(q.faults, []); q.end();
  const d = JSON.parse(p.store.getItem(OstojaSave.KEY)); for (const clock of [5, { key: 1 }, { ...d.clock, left: -1 }, { ...d.clock, kept: null }, { ...d.clock, from: 5 }]) assert.throws(() => OstojaSave.unpack(JSON.stringify({ ...d, clock }))); const old = { ...d }; delete old.clock; old.s = { ...d.s }; for (const k of ['clock', 'fair', 'wished', 'undo']) delete old.s[k]; assert.ok(OstojaSave.unpack(JSON.stringify(old)), 'a game from before the clock');
});
test('online: the phone counts down from what the server says is left, whatever its own clock shows, and hears of the last ten seconds once', async t => {
  const pass = timers(t), heard = []; let ws; class Socket { constructor() { ws = this; } send() {} close() {} } const o = OstojaOnline.create({ url: 'http://x', Socket, onchange: (s, what) => heard.push(what) }), say = m => ws.onmessage({ data: JSON.stringify(m) }); o.join('ACDEFG', 'Ola');
  const room = { t: 'room', phase: 'game', host: 1, seats: [{ who: 1 }, { who: 2 }] }, view = { map: { cells: [], ports: [], roads: [], houses: [] } }; ws.onopen(); say({ t: 'welcome', code: 'ACDEFG', me: 1, n: 1, done: 0 }); say({ ...room, clock: { left: 30 * SEC, of: 90 * SEC, seats: [1] } }); assert.deepEqual(o.state.clock, { ends: Date.now() + 30 * SEC, of: 90 * SEC, seats: [1] });
  say({ t: 'view', n: 2, view, clock: { left: 25 * SEC, of: 90 * SEC, seats: [1] } }); await pass(14 * SEC); assert.ok(!heard.includes('clock')); await pass(2 * SEC); assert.equal(heard.filter(x => x === 'clock').length, 1); say({ t: 'view', n: 3, view, clock: null }); assert.equal(o.state.clock, null); await pass(100); o.close(); assert.equal(o.state.clock, null);
});
test('after a market day off-turn bots may offer trades to all players', async t => {
  const pass = timers(t), choose = OstojaBots.choose, asked = [];
  const p = table({ bots: 2, clock: 0, hands: [{ las: 2 }] }), g = p.st.game;
  try {
    OstojaBots.choose = (v, l) => {
      if (v.turn !== v.me && v.phase === 'main') {
        asked.push([v.me, R.partners(v, v.me)]);
        return null;
      }
      return choose(v, l);
    };
    g.asked = ''; p.run(); await pass(2 * SEC);
    assert.deepEqual(asked.splice(0), [[1, [0]], [2, [0]]]);
    g.s = { ...g.s, fair: true };
    g.asked = ''; p.run(); await pass(2 * SEC);
    assert.deepEqual(asked, [[1, [0, 2]], [2, [0, 1]]]);
    assert.deepEqual(p.faults, []);
  } finally { OstojaBots.choose = choose; p.end(); }
});
