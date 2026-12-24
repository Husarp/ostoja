// App review 4 (tickets of round 31) as the app shows it: goods paid once and seen at once, whom to trade with, open questions, a bot that waits, the names of the bots.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains(t) { return t === this; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), sleep = ms => new Promise(ok => real(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { ...a, a, el, store, faults, row: kids[1], hud: kids[2], page: kids[3], fx: kids[4], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
  return p;
}
// The pauses of the bots pass at once; waiting for a person (HOLD, 20 s) still waits.
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 5000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const settle = async (ok = () => false, n = 80) => { for (let i = 0; i < n && !ok(); i++) await wait(); };
const M = OstojaMoves, stacks = p => { p.see(); return Object.fromEntries(M.GOODS.map(k => [k, +p.hud.innerHTML.match(new RegExp(`data-good="${k}" role="img" aria-label="[^:]*: (\\d+)"`))[1]])); };

test('16: whatever is built, the numbers in the hand fall by exactly its cost, once and at once, with every set of costs', () => {
  for (const set of [{ costs: 'klasyczne' }, { costs: 'ostoja' }, { costs: 'wlasne', own: { droga: { owce: 3 }, wies: { las: 1, gory: 2 }, miasto: { glina: 7 }, karta: { zboze: 1, owce: 1 } } }]) for (const kind of ['droga', 'wies', 'miasto', 'karta']) {
    const p = table({ hands: [{ las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 }], set }), g = p.st.game, cost = R.cost(g.s)[kind];
    if (kind === 'wies') { let s = g.s; for (let i = 0; i < 6 && !R.places(s, 0, 'wies').length; i++) s = R.apply(s, { type: 'build', player: 0, kind: 'droga', place: R.places(s, 0, 'droga').at(-1).id }); g.s = { ...s, hands: g.s.hands }; assert.ok(R.places(g.s, 0, 'wies').length); }
    const was = stacks(p); assert.deepEqual(Object.values(was), [9, 9, 9, 9, 9]); p.tap('sheet:build');
    if (kind === 'karta') p.tap('buy'); else { p.tap(`aim:${kind}`); g.mode.at = g.mode.places[0]; p.tap('put'); assert.doesNotMatch(p.see(), /data-a="put"/, 'nothing left to tap a second time'); }
    assert.deepEqual(stacks(p), Object.fromEntries(M.GOODS.map(k => [k, 9 - (cost[k] || 0)])), `${set.costs} ${kind}`); assert.deepEqual(p.faults, []); p.end();
  }
});

test('17: the market day changes as many goods as were chosen, up to three, one for one', () => {
  const p = table({ hands: [{ las: 5 }], seats: 2, more: { phase: 'market', turn: 1, pending: [0] } }), g = p.st.game; p.run(); assert.equal(p.st.sheet, 'market'); p.DO.give('las'); p.DO.get('owce'); p.DO.fair(); assert.deepEqual([g.s.hands[0].las, g.s.hands[0].owce], [4, 1]); assert.deepEqual(p.faults, []); p.end();
});

test('21: a question of a bot ("I look for clay, what do you want?") is answered in the small window; nothing moves until the bot takes it', async () => quick(async () => {
  const p = table({ hands: [{ glina: 2 }, { las: 3, owce: 3 }], seats: 2, more: { turn: 1 } }), g = p.st.game; p.play({ type: 'offer', player: 1, to: [0], give: null, get: { glina: 1 } }); p.run(); assert.equal(p.st.sheet, 'offer'); const id = g.s.offers[0].id;
  assert.match(p.html(), /Wybierz/); assert.doesNotMatch(p.html(), /data-a="accept/); p.tap(`reply:${id}`); assert.match(p.html(), /Szuka: 1 × glina\. Co chcesz w zamian\?/); p.tap('mark:get:las'); p.tap(`counter:${id}`);
  assert.deepEqual(g.s.offers[0].answers[0], { give: { glina: 1 }, get: { las: 1 } }); assert.deepEqual([g.s.hands[0].glina, g.s.hands[0].las], [2, 0]); p.play({ type: 'take', player: 1, offer: id, from: 0 }); assert.deepEqual([g.s.hands[0].glina, g.s.hands[0].las], [1, 1]); assert.deepEqual(p.faults, []); p.end();
}));

test('22: I propose something in a bot\'s turn: it waits while my stall is open, and goes on when I close it', async () => quick(async () => {
  const p = table({ hands: [{ las: 4 }, {}], seats: 2, more: { turn: 1 } }), g = p.st.game; p.tap('sheet:trade'); assert.equal(p.st.sheet, 'trade'); p.run(); await settle(undefined, 30); assert.equal(g.turn, 1); assert.equal(g.s.turn, 1, 'the bot waits');
  p.tap('tab:gracze'); p.tap('plus:gracze:give:las'); p.tap('plus:gracze:get:zboze'); p.tap('swap'); assert.deepEqual(g.s.offers.map(o => [o.from, o.to, o.give, o.get]), [[0, [1], { las: 1 }, { zboze: 1 }]]); await settle(() => g.s.offers[0]?.answers[1]); assert.ok(g.s.offers[0].answers[1], 'the bot on turn answers');
  if (g.s.offers[0].answers[1] !== 'nie') p.tap(`cancel:${g.s.offers[0].id}`); p.tap('close'); await settle(() => g.s.turn === 0); assert.equal(g.s.turn, 0, 'the bot has gone on'); assert.deepEqual(p.faults, []); p.end();
}));

test('32: the bots have other names in every game, never one of a person at the table; nobody has the same twice', () => {
  const seen = new Set(); for (let i = 0; i < 40; i++) { const p = mount({ store: memory({ 'ostoja.name': 'Ola' }) }); Object.assign(p.st.set, { size: 'srednia', seats: [{ me: 1 }, { open: 1, local: 1, name: 'marek' }, { bot: 1 }, { bot: 1 }, { bot: 1 }, { bot: 1 }] }); p.begin(false); const { names } = p.st.game, bots = names.slice(2); assert.equal(new Set(names.map(n => n.toLowerCase())).size, 6); for (const n of bots) { assert.ok(OstojaRoom.BOTS.pl.some(b => b.name === n), n); assert.ok(!['ola', 'marek'].includes(n.toLowerCase())); seen.add(n); } p.end(); }
  assert.ok(seen.size > 18, `${seen.size} names`);
});
