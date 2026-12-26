// Review of 0.3.0 (PLAN 187-200): the points to win on a slider, the shore that belongs to a game, two trade buttons without small print.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import './scan.js'; import '../vendor/jsqr.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append(x) { x.parentNode = this; }, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
const shown = []; globalThis.OstojaView = { create: (el, map) => { shown.push(map); return { W: 125, x: 0, y: 0, z: 1, set(m) { shown.push(m); }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }; } };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, Save = OstojaSave, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = (ms = 0) => new Promise(ok => real(ok, ms)), css = String(readFileSync(new URL('./app.css', import.meta.url)));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, camera } = {}) {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, camera, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, store, faults, row: kids[1], page: kids[3], html() { a.draw(); return kids[3].innerHTML; }, see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, type: (cls, value) => el.on.input({ target: { dataset: {}, value, classList: { contains: c => c === cls } } }), tap(x) { const [k, ...v] = x.split(':'); assert.ok(this.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
const start = (p, seats, more = {}) => { Object.assign(p.st.set, { size: 'srednia', ...more }); if (seats) p.st.set.seats = seats; p.begin(false); p.st.game.s = { ...p.st.game.s, phase: 'main', dice: [3, 5] }; p.draw(); return p.st.game; };
const end = p => p.play({ type: 'end', player: 0 }), clean = p => { assert.deepEqual(p.faults, []); p.end(); };

test('197: the points to win follow the slider: the measured number in the middle, six tenths on the left, twice as many on the right', () => {
  for (const size of ['srednia', 'duza', 'ogromna']) for (let n = 2; n <= 9; n++) if (R.target(size, n)) { const l = Array.from({ length: 21 }, (_, i) => R.target(size, n, i - 10)), mid = R.target(size, n); assert.equal(l[10], mid); assert.equal(l[0], Math.round(mid * .6)); assert.equal(l[20], 2 * mid); assert.deepEqual(l, [...l].sort((a, b) => a - b)); }
});
test('197: new game: the slider says the points, the game is played to them, and they are there next time', () => {
  const p = mount(); p.DO.go('setup'); p.st.set.size = 'duza'; assert.match(p.html(), /Punkty do wygranej<\/button><\/span><b class="sv">8–10<\/b><span class="sld" style="--v:5">/); p.st.set.more = 7; assert.match(p.html(), /gra do <b>14–\d+<\/b> punktów/); p.tap('toroom'); p.tap('sheet:terms'); assert.match(p.html(), /<b>14 przy 4 graczach/); p.tap('close');
  p.tap('start'); assert.equal(p.st.game.s.target, 14); clean(p); const q = mount({ store: p.store }); assert.equal(q.st.set.more, 7); assert.equal(q.st.game.s.target, 14); clean(q);
});
test('199: every shore comes up, the game keeps its own after a restart, an unknown one is today\'s', () => {
  const seen = new Set(); for (let i = 0; i < 120; i++) { const p = mount(), g = start(p); seen.add(g.s.map.back); if (i < 3) { end(p); const back = p.st.game.s.map.back, q = mount({ store: p.store }); assert.equal(q.st.game.s.map.back, back); q.end(); } p.end(); } assert.deepEqual([...seen].sort(), [...OstojaMap.backs].sort());
  assert.match(String(readFileSync(new URL('./view.js', import.meta.url))), /backs\.includes\(map\.back\)/);
});
test('190: the two trade buttons say one word', () => { const p = mount(); start(p); p.tap('sheet:trade'); p.st.trade.gracze = { give: { las: 1 }, get: { owce: 1 } }; p.st.trade.tab = 'gracze'; assert.match(p.html(), />Ogłoś<\/button>/); assert.match(p.html(), />Zaproponuj<\/button>/); assert.doesNotMatch(p.html(), /napis na targu|odpowiedzą od razu/); clean(p); });
