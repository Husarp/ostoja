// Found by the review of the whole round after 0.2.0.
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
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 5000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const settle = async (ok = () => false, n = 80) => { for (let i = 0; i < n && !ok(); i++) await wait(); };
const M = OstojaMoves, stacks = p => { p.see(); return Object.fromEntries(M.GOODS.map(k => [k, +p.hud.innerHTML.match(new RegExp(`data-good="${k}" role="img" aria-label="[^:]*: (\\d+)"`))[1]])); };
const plus = (p, side, ...goods) => { for (const k of goods) p.tap(`plus:gracze:${side}:${k}`); }, FULL = { las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 };

// ---- what the review of the whole round found
test('a question with both sides open can be answered: goods can be marked on both sides', () => {
  const p = table({ hands: [{ las: 2 }, { owce: 2 }], more: { turn: 1 } }), g = p.st.game; g.s = R.apply(g.s, { type: 'offer', player: 1, to: [0], give: null, get: null }); p.st.sheet = 'offer'; p.see(); if (!p.st.reply) p.DO.reply(String(g.s.offers[0].id));
  p.tap('mark:get:owce'); p.tap('mark:give:las'); const { give, get } = p.st.picks; assert.deepEqual([give.las, get.owce], [1, 1]); assert.deepEqual(p.faults, []); p.end();
});
test('a wish for one of several goods is drawn as goods with "or" between them, in the rows and in the list of moves', () => {
  const p = table({ hands: [{ las: 2 }] }), g = p.st.game, wish = { type: 'wish', player: 1, give: null, get: [{ las: 1 }, { owce: 1 }] }; g.log = [wish, { type: 'roll', player: 1, dice: null }]; p.st.sheet = 'moves'; const html = p.see(); assert.match(html, /p-g-las.*?<em>albo<\/em>.*?p-g-owce/); assert.doesNotMatch(html, /\[object/); assert.deepEqual(p.faults, [], 'a broken line of the list is left out'); p.end();
});
test('a window that is being closed never closes the market day that comes in the meantime', async () => {
  globalThis.requestAnimationFrame = f => real(f, 16); globalThis.cancelAnimationFrame = clearTimeout;
  try { for (const sheet of ['build', 'trade']) {
    const F = { las: 3, gory: 3, glina: 3, zboze: 3, owce: 3 }, p = table({ hands: [F, F, F], more: { turn: 1, undo: null } }), g = p.st.game, click = x => p.el.on.click({ stopPropagation() {}, target: { closest: () => ({ dataset: { a: x } }) } }); p.el.contains = () => true; p.st.sheet = sheet; p.draw();
    click('close'); g.s = { ...g.s, phase: 'market', pending: [0] }; p.a.run(); await sleep(200); assert.equal(p.st.sheet, 'market', sheet); assert.deepEqual(g.s.pending, [0]); clearTimeout(g.timer); p.end();
  } } finally { delete globalThis.requestAnimationFrame; delete globalThis.cancelAnimationFrame; }
});
test('a saved game with a broken date, broken dice or a broken harbour never blocks the others', () => {
  const p = table(), text = OstojaSave.pack(p.st.game, 0), read = f => { const d = JSON.parse(text); f(d); return OstojaSave.unpack(JSON.stringify(d)); }; assert.equal(read(d => { d.at = 1e300; }).at, 0); assert.equal(read(d => { d.shown = [3, 'x']; }).shown, null); assert.deepEqual(read(d => { d.shown = [3, 6]; }).shown, [3, 6]);
  for (const f of [d => { d.s.dice = [7, 1]; }, d => { d.s.map.ports[0].e = 5; }, d => { d.s.map.ports[0] = null; }]) assert.throws(() => read(f), /bad save/); p.end();
});
test('nobody can offer or wish for absurd numbers of goods', () => {
  const p = table({ hands: [{ las: 2 }] }), g = p.st.game; for (const n of [1000, 1e300]) assert.throws(() => R.apply(g.s, { type: 'wish', player: 0, give: null, get: { owce: n } }), /no such wish/); p.end();
});
