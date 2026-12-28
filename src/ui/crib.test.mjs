// The crib (plan 332, 333): what things cost, over the window where goods are chosen.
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
const plus = (p, side, ...goods) => { for (const k of goods) p.tap(`plus:gracze:${side}:${k}`); }, FULL = { las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 };

const ok = p => { assert.deepEqual(p.faults, []); p.end(); }, crib = p => p.html().split('class="pn crib')[1] || '';

test('332: the crib lies over the stall, shows the costs of this game, and the swap is as it was when it closes', () => {
  const p = table({ hands: [{ las: 2, glina: 1 }], set: { costs: 'ostoja' } }), g = p.st.game; assert.doesNotMatch(p.see(), /sheet:prices/, 'the book is off the bar'); p.tap('sheet:trade'); plus(p, 'give', 'las'); plus(p, 'get', 'zboze'); const was = p.html(), put = JSON.stringify(p.st.trade);
  p.tap('crib:trade'); assert.equal(p.st.sheet, 'trade'); for (const w of ['Droga', 'Wioska', 'Miasto', 'Karta rozwoju']) assert.ok(crib(p).includes(w), w);
  const costs = R.cost(g.s), numbers = [...crib(p).matchAll(/<span class="cost">(.*?)<\/span><\/span>/g)].map(m => [...m[1].matchAll(/<s>(\d+)/g)].map(x => +x[1])); assert.deepEqual(numbers, ['droga', 'wies', 'miasto', 'karta'].map(k => Object.values(costs[k])));
  const short = ['droga', 'wies', 'miasto', 'karta'].flatMap(k => Object.entries(costs[k])).filter(([k, n]) => g.s.hands[0][k] < n).length; assert.equal((crib(p).match(/class="no"/g) || []).length, short); assert.equal((crib(p).match(/i-ptaszek/g) || []).length, ['droga', 'wies', 'miasto', 'karta'].filter(k => M.canPay(g.s.hands[0], costs[k])).length);
  p.tap('uncrib'); assert.equal(p.html(), was); assert.equal(JSON.stringify(p.st.trade), put); ok(p);
});
test('332: Back closes the crib before the window; with its window it is gone, and a new one opens without it', () => {
  const p = table({ hands: [FULL] }); p.tap('sheet:trade'); assert.equal(p.a.back(), false); p.tap('crib:trade'); assert.equal(p.a.back(), true); assert.equal(crib(p), ''); assert.equal(p.st.sheet, 'trade');
  p.tap('crib:trade'); p.DO.close(); p.draw(); p.tap('sheet:trade'); assert.equal(crib(p), ''); ok(p);
});
test('332: an offer that arrives closes the crib; an offer under it can be read with it', () => {
  const p = table({ hands: [{ las: 3 }, { zboze: 3 }], more: { turn: 1 } }), g = p.st.game, offer = n => { g.s = { ...g.s, offers: [...g.s.offers, { id: n, from: 1, to: [0], give: { zboze: 1 }, get: { las: 1 }, answers: {} }] }; };
  offer(90); p.st.sheet = 'offer'; p.draw(); assert.match(p.html(), /class="b kkw x-kw lt crib-key" data-a="crib:offer" aria-label="Koszty"><i class="ic i-mlotek">/); p.tap('crib:offer'); assert.ok(crib(p)); p.draw(); assert.ok(crib(p), 'the same offer'); offer(91); p.draw(); assert.equal(crib(p), ''); assert.equal(p.st.sheet, 'offer'); ok(p);
});
test('333: also on a seven, on a market day and on the cards that ask for goods; not in the tutorial', () => {
  const p = table({ hands: [FULL, { las: 1 }], more: { phase: 'discard', pending: [0] } }), g = p.st.game; p.st.sheet = 'discard'; p.st.picks = { drop: { las: 2 } }; p.draw(); p.tap('crib:discard'); assert.ok(crib(p)); p.tap('uncrib'); assert.deepEqual(p.st.picks, { drop: { las: 2 } });
  g.s = { ...g.s, phase: 'market' }; p.st.trade = { give: 'las', get: null }; p.st.sheet = 'market'; p.draw(); p.tap('crib:market'); assert.ok(crib(p)); p.tap('uncrib'); assert.equal(p.st.trade.give, 'las');
  g.s = { ...g.s, phase: 'main', pending: [], tales: g.s.tales.map((t, i) => i ? t : { wozy: 1, danina: 1 }), fresh: undefined }; for (const k of ['wozy', 'danina']) { p.DO.tale(k); p.draw(); p.tap('crib:tale'); assert.ok(crib(p)); p.tap('uncrib'); assert.equal(p.st.tale, k); }
  g.lesson = { at: 0 }; assert.doesNotMatch(p.html(), /crib:/); delete g.lesson; ok(p);
});
test('332: the bots go on and the clock runs while the crib is open', async () => quick(async () => {
  const p = table({ hands: [FULL, FULL], set: { clock: 60 } }), g = p.st.game, c = () => p.a.clock(); p.tap('sheet:trade'); plus(p, 'give', 'las'); plus(p, 'get', 'zboze'); p.tap('swap'); p.tap('crib:trade'); assert.ok(c()?.runs !== false); await settle(() => Object.keys(g.s.offers[0]?.answers || {}).length === 2); assert.equal(Object.keys(g.s.offers[0].answers).length, 2); assert.ok(crib(p)); ok(p);
}));
