// My harvest (PLAN 312, src/ui/harvest.js): a row for each number that pays me, always what the rules would really give.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './harvest.js'; import './points.js'; import './player.js'; import './extras.js'; import './hints.js'; import './scan.js'; import '../vendor/jsqr.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append(x) { x.parentNode = this; }, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
const lights = []; globalThis.OstojaView = { create: (el, map) => { return { W: 125, x: 0, y: 0, z: 1, set() {}, glow(...a) { lights.push(a); }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }; } };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) });
function mount() {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const m = new Map(), a = OstojaApp.mount(el, art, { store: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, faults, row: kids[1], hud: kids[2], page: kids[3], html() { a.draw(); return kids[3].innerHTML; } };
}
const start = (p, seats) => { Object.assign(p.st.set, { size: 'srednia', seed: 6 }); if (seats) p.st.set.seats = seats; p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'main', turn: 0, dice: [3, 5] }; p.draw(); return g; };
const clean = p => { assert.deepEqual(p.faults, []); p.end(); };
const rows = html => [...html.matchAll(/<li role="img" aria-label="(\d+): ([^"]*)">(.*?)<\/li>/g)].map(x => ({ n: +x[1], label: x[2], html: x[3], got: Object.fromEntries([...x[3].matchAll(/<s>(\d+)<\/s><i class="p-g-(\w+)/g)].map(y => [y[2], +y[1]])) }));
const plain = o => Object.fromEntries(Object.entries(o || {}).filter(x => x[1]));
const real = (s, n) => { for (let rng = 1; ; rng++) { assert.ok(rng < 9000, 'no such throw'); const l = R.apply({ ...s, phase: 'roll', dice: null, turn: 0, rng, on: { ...s.on, market: false } }, { type: 'roll', player: 0 }).last; if (l.find(e => e.type === 'roll').dice.reduce((a, b) => a + b) === n) return l.find(e => e.type === 'harvest')?.got || []; } };

test('each row is what a real roll of that number gives, the numbers that give nothing are left out', () => {
  const p = mount(), g = start(p, [{ me: 1 }, { bot: 2 }, { bot: 2 }]); g.s = { ...g.s, map: { ...g.s.map, houses: g.s.map.houses.map((h, i) => ({ ...h, team: i % 2, kind: i % 4 ? 'wies' : 'miasto' })) } };
  p.DO.sheet('harvest'); const l = rows(p.html()); assert.ok(l.length > 1); assert.deepEqual(l.map(x => x.n), l.map(x => x.n).sort((a, b) => a - b));
  for (const n of [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]) assert.deepEqual(l.find(x => x.n === n)?.got || {}, plain(real(g.s, n)[0]), `number ${n}`);
  for (const x of l) assert.equal(/class="nr_ hot"/.test(x.html), x.n === 6 || x.n === 8); assert.doesNotMatch(p.html(), /%(?!")[^;]*<\/li>|\d%<|\/36/); clean(p);
});
test('two homes at one number are added up, a town counts twice, and the field with the thief gives nothing', () => {
  const p = mount(), g = start(p), f = g.s.map.cells.find(c => c.n && c.t !== 'pust'), at = (c, kind) => ({ q: f.q, r: f.r, c, kind, team: 0, v: 1 }), alone = houses => { g.s = { ...g.s, map: { ...g.s.map, houses } }; p.DO.sheet('harvest'); return rows(p.html()).find(x => x.n === f.n)?.got[f.t] || 0; };
  const base = R.board(g.s.map).g, corners = [0, 1, 2, 3, 4, 5]; assert.ok(base); const one = alone([at(0, 'wies')]), three = alone([at(corners[0], 'wies'), at(corners[2], 'miasto')]); assert.ok(one >= 1); assert.ok(three >= one + 2);
  g.s = { ...g.s, thief: R.cellKey(f) }; assert.equal(rows(p.html()).find(x => x.n === f.n)?.got[f.t] || 0, three - 3); clean(p);
});
test('before anything is built one short sentence', () => { const p = mount(), g = start(p); g.s = { ...g.s, map: { ...g.s.map, houses: [] } }; p.DO.sheet('harvest'); const h = p.html(); assert.equal(rows(h).length, 0); assert.match(h, /<p class="note">Na razie żadna liczba/); clean(p); });
test('open in the turn of others too, with nothing behind it dimmed; the fields that pay shine as long as it is open', () => {
  const p = mount(), g = start(p); g.s = { ...g.s, turn: 1 }; lights.length = 0; p.DO.sheet('harvest'); const h = p.html(); assert.ok(rows(h).length); assert.doesNotMatch(h, /class="shade/); assert.equal(p.row.hidden, false); assert.equal(p.hud.hidden, true);
  p.draw(); assert.equal(lights.length, 1, 'told once'); const [cells, stay] = lights[0]; assert.equal(stay, true); assert.ok(cells.length); const nums = new Set(rows(h).map(x => x.n)); assert.deepEqual(new Set(cells.map(c => c.n)), nums); assert.ok(cells.every(c => c.t !== 'pust'));
  p.DO.close(); p.draw(); assert.deepEqual(lights.at(-1), [[], true]); assert.equal(lights.length, 2); clean(p);
});
test('several on one phone: nothing is said while it goes from hand to hand, then it is of whoever has it', async () => {
  const p = mount(), g = start(p, [{ me: 1 }, { open: 1, local: 1 }, { bot: 2 }]); p.play({ type: 'end', player: 0 }); p.run(); for (let i = 0; i < 200 && !g.veil; i++) await new Promise(ok => setTimeout(ok, 10)); assert.ok(g.veil); p.DO.sheet('harvest'); assert.equal(rows(p.html()).length, 0); assert.match(p.html(), /Telefon czeka/);
  p.DO.openhand(); p.DO.sheet('harvest'); const l = rows(p.html()); assert.ok(l.length); for (const x of l) assert.deepEqual(x.got, plain(R.yields(g.s, x.n)[1])); clean(p);
});
test('a view, as a phone gets it from the server, gives the same as the whole state', () => { const p = mount(), g = start(p); for (let n = 2; n < 13; n++) assert.deepEqual(R.yields(R.view(g.s, 1), n), R.yields(g.s, n)); clean(p); });
test('it is in the list of files of the app', () => assert.match(String(readFileSync(new URL('../../tools/build-round10-app.py', import.meta.url))), /'ui\/harvest\.js'/));
