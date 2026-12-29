// The review of the 0.9.0 reports: extra points for homes in harbours (PLAN 726, 727) and an offer to one chosen person (PLAN 731).
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './points.js'; import './player.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains(t) { return t === this; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, B = OstojaBots, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) });
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount(store = memory()) {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, store, html() { a.draw(); return kids[3].innerHTML; }, tap(x) { const [k, ...v] = x.split(':'); a.draw(); assert.ok(kids.some(n => n.innerHTML.includes(`data-a="${x}"`)), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); }, done() { assert.deepEqual(faults, []); a.end(); } };
}
const own = port => ({ wies: 1, miasto: 2, droga: 2, porty: 2, kronika: 1, port });
// The first home stands in a harbour, the second does not.
const settled = (kind, set = {}) => { const s = R.create({ map: OstojaMap.make({ seed: 3 }), players: 3, seed: 2, awards: true, ...set }), b = R.board(s.map), docks = new Set(s.map.ports.flatMap(p => M.ENDS[p.e].map(i => M.cornerId(p, i)))), all = [...b.g.corners.values()], home = c => ({ q: c.q, r: c.r, c: c.c, kind, v: 1, team: 0 }); return { ...s, phase: 'main', dice: [3, 5], map: { ...s.map, houses: [home(all.find(c => docks.has(c.id))), home(all.filter(c => !docks.has(c.id)).at(-1))] } }; };

test('727: a home in a harbour gives the same points as any other', () => {
  assert.equal(R.points(settled('wies'), 0), 2); assert.equal(R.points(settled('miasto'), 0), 4);
});
test('726: the extra for a harbour comes on top, for a village and a town alike; without it nothing changes', () => {
  for (const [kind, each] of [['wies', 1], ['miasto', 2]]) for (const port of [0, 1, 5]) { const s = settled(kind, { scoring: 'wlasne', values: own(port) }); assert.equal(R.points(s, 0), 2 * each + port); assert.equal(R.points(R.view(s, 1), 0), 2 * each + port); assert.ok(R.outlook(s, 0) >= R.points(s, 0)); }
  const { port, ...old } = own(0); assert.deepEqual(R.worths('wlasne', old), R.worths('wlasne', own(0)), 'a table from before'); for (const bad of [-1, 6, 1.5, '1', null]) assert.equal(R.worths('wlasne', own(bad)), null);
  const t = values => R.target('duza', 4, 0, { scoring: 'wlasne', values }); assert.equal(t(own(0)), R.target('duza', 4)); assert.ok(t(own(5)) > t(own(0)));
});
test('726: games with the extra are played to the end by bots, and bots go for harbours', () => {
  const homes = port => { let n = 0; for (let seed = 1; seed <= 4; seed++) { let s = R.create({ map: OstojaMap.make({ seed }), players: 3, seed, target: R.target('srednia', 3, 0, { scoring: 'wlasne', values: own(port) }), scoring: 'wlasne', values: own(port), loose: true }); for (let i = 0; i < 20000 && !s.over; i++) { const p = R.waiting(s)[0]; s = R.apply(s, B.choose(R.view(s, p), 2) || { type: 'end', player: p }); } assert.ok(s.over); for (let p = 0; p < 3; p++) n += M.harbours(s.map, p).length; } return n; };
  assert.ok(homes(3) > homes(0));
});
test('726: the window has the extra, 0 at first; it is counted among my points, and a game from before has none', () => {
  const p = mount(memory({ 'ostoja.setup': JSON.stringify({ scoring: 'wlasne', values: { wies: 1, miasto: 3, droga: 2, porty: 2, kronika: 1 } }) })); p.DO.go('setup'); assert.equal(p.st.set.values.miasto, 3, 'own points from before stay'); p.tap('sheet:scoring'); assert.match(p.html(), /Dodatek za port/); assert.doesNotMatch(p.html(), /data-a="worse:port"/); p.tap('better:port'); assert.equal(p.st.set.values.port, 1); assert.match(p.html(), /<b>\+1<\/b>/); p.tap('close');
  p.begin(false); const g = p.st.game, s = settled('wies', { scoring: 'wlasne', values: own(1) }); g.s = { ...g.s, phase: 'main', dice: [3, 5], worth: s.worth, map: { ...g.s.map, cells: s.map.cells, ports: s.map.ports, houses: s.map.houses } }; p.DO.sheet('points'); assert.match(p.html(), /W portach<\/span><b>1<\/b>/); assert.match(p.html(), /<b>3<\/b> z /); p.done();
  const { port, ...worth } = s.worth; assert.equal(R.points({ ...s, worth }, 0), 2, 'a game from before has no extra');
});

const table = (hands, o = {}) => { const p = mount(); Object.assign(p.st.set, { size: 'srednia', seats: [{ me: 1 }, { bot: 1, name: 'Jagna' }, { bot: 1, name: 'Borys' }] }); p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], turn: 0, hands, ...o }; p.draw(); return p; };
test('731: an offer to one person: only they get it and see it', () => {
  const p = table([{ las: 3 }, { glina: 1 }, { glina: 1 }]); p.tap('sheet:trade'); p.tap('tab:gracze'); assert.doesNotMatch(p.html(), /data-a="whom"/, 'nothing is marked yet'); p.tap('plus:gracze:give:las'); p.tap('plus:gracze:get:glina'); assert.match(p.html(), /Dla: wszyscy/);
  p.tap('whom'); assert.match(p.html(), /Komu składasz ofertę/); p.tap('whomis:2'); assert.match(p.html(), /Dla: Borys/); p.tap('swap'); const s = p.st.game.s; assert.deepEqual(s.offers[0].to, [2]); assert.equal(R.view(s, 1).offers.length, 0, 'Jagna sees nothing of it'); assert.equal(R.view(s, 2).offers.length, 1); assert.doesNotMatch(p.html(), /Jagna/); p.done();
});
test('731: back to everybody, and nobody to choose from when it is not my turn', () => {
  const p = table([{ las: 3 }, { glina: 1 }, {}]); p.tap('sheet:trade'); p.tap('tab:gracze'); p.tap('plus:gracze:give:las'); p.tap('plus:gracze:get:glina'); p.tap('whom'); p.tap('whomis:1'); p.tap('whom'); p.tap('whomis:all'); p.tap('swap'); assert.deepEqual(p.st.game.s.offers[0].to, [1, 2]); p.done();
  const q = table([{ las: 3 }, { glina: 1 }, {}], { turn: 1 }); assert.deepEqual(R.partners(q.st.game.s, 0), [1]); assert.throws(() => R.apply(q.st.game.s, { type: 'offer', player: 0, to: [2], give: { las: 1 }, get: { glina: 1 } }), /not allowed to trade with them now/); q.done();
});
test('731: the same offer may go to one after the other, twice to each', () => {
  let s = { ...R.create({ map: OstojaMap.make({ seed: 3 }), players: 4, seed: 2 }), phase: 'main', dice: [3, 5], hands: [{ las: 1 }, {}, {}, {}] }; const deal = { give: { las: 1 }, get: { glina: 1 } }, to = q => { s = R.apply(s, { type: 'offer', player: 0, to: q, ...deal }); };
  for (const q of [1, 2, 3, 1, 2, 3]) to([q]); assert.throws(() => to([1]), /the same offer again/); assert.ok(R.again(s, 0, deal.give, deal.get, [3]));
});
