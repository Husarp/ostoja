// Round 32, speed of the dice and of the settings: what may not be done while dice fly or while somebody tries the looks. Each test fails without its fix.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, append() {}, appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
const seen = { sets: [], rests: [], pieces: 0, warm: [], ended: 0 };
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { rest: ms => seen.rests.push(ms), piece: () => { seen.pieces++; return { land: node(), lights: node() }; }, dusk: () => ({ tint: '', lamps: 0 }), create: () => ({ W: 125, x: 0, y: 0, z: 1, set(m) { seen.sets.push(m.mark); }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js');
const sleep = ms => new Promise(ok => setTimeout(ok, ms)), art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) });
function table() {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = [], m = new Map(); Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  Object.assign(a.st.set, { size: 'srednia', seats: [{ me: 1 }, { bot: 1 }] }); a.begin(false); const g = a.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35] }; a.draw(); return { a, kids, faults, tap(x) { const [k, ...v] = x.split(':'); a.DO[k](v.join(':')); a.draw(); } };
}
test('trying looks in the settings leaves the island alone; it is painted once, after they are closed', async () => {
  const { a, tap, faults } = table(); seen.sets.length = 0; tap('sheet:settings'); for (const x of ['glaz', 'plyta', 'glaz']) tap(`set:look.mark=${x}`); await sleep(150); assert.deepEqual(seen.sets, []);
  tap('close'); assert.deepEqual(seen.sets, [], 'the window goes first'); await sleep(150); assert.deepEqual(seen.sets, ['glaz']); a.draw(); await sleep(120); assert.equal(seen.sets.length, 1); assert.deepEqual(faults, []); a.end();
});
test('the piece of the island is drawn after the button has answered, and only for the last of quick changes', async () => {
  const { a, kids, tap, faults } = table(), prev = { children: [], replaceChildren(...x) { this.children = x; } }; kids[3].querySelector = s => s === '.prev' ? prev : null; globalThis.document = { createElement: node };
  tap('sheet:settings'); await sleep(100); seen.pieces = 0; for (const x of ['brak', 'mocne', 'slabe', 'srednie']) { tap(`set:look.line=${x}`); assert.equal(seen.pieces, 0); assert.equal(prev.children.length, 3, 'the piece before stays'); } await sleep(100); assert.equal(seen.pieces, 1); assert.deepEqual(faults, []); a.end(); delete globalThis.document;
});
test('nothing else is drawn while the dice are in the air', async () => {
  globalThis.requestAnimationFrame = f => setTimeout(f, 5); let land; globalThis.OstojaDice = { roll: () => { const shown = new Promise(ok => { land = ok; }); return { shown, gone: shown, stop: land }; }, warm: (skin, layer) => { seen.warm.push([skin, layer?.offsetWidth]); return Promise.resolve(true); } };
  const { a, faults } = table(), g = a.st.game; g.s = { ...g.s, phase: 'roll', dice: null, turn: 0 }; seen.rests.length = 0; a.DO.roll(); assert.ok(seen.rests.length === 1 && seen.rests[0] > 3000, `${seen.rests}`); land(); await sleep(20); assert.deepEqual(seen.rests.slice(1), [0]);
  assert.deepEqual(faults, []); assert.deepEqual(seen.warm[0], ['malachite', 314], 'the dice get ready before the first throw, for the layer they are thrown on'); a.end();
});
