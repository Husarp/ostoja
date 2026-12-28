// My fields (PLAN 334): what every field gave, counted by the rules, and the two places that show it.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './fieldinfo.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
let held = false; globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '', held: () => held }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, Save = OstojaSave, list = OstojaFieldInfo.list, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) });
const fresh = (seed, more = {}) => R.create({ map: OstojaMap.make({ size: 'srednia', shape: 'losowa', deal: 'losowy', seed }), players: 3, seed, loose: true, ...more });
// Plays on with bots; `see` gets every state before and after a move.
function on(s, n, see = () => {}) { for (let i = 0; i < n && !s.over; i++) { const p = R.waiting(s)[0], move = { ...OstojaBots.choose(R.view(s, p), 2), player: p }, was = s; s = R.apply(s, move); see(was, s, move); } return s; }
const goods = s => s.crops.by.map(f => Object.values(f).reduce((n, x) => n + x.g, 0));

test('every good a field gives is counted, town double, with and without the thief, cards too: it equals what the events say', () => {
  for (const [seed, more] of [[3, {}], [4, { tales: true, awards: true }], [5, { thief: true, tales: true }]]) {
    const got = [0, 0, 0], paid = [{}, {}, {}]; let towns = 0;
    const s = on(fresh(seed, more), 700, (was, now, move) => {
      for (const e of now.last) { if (e.type === 'harvest') e.got.forEach((x, p) => { for (const n of Object.values(x)) got[p] += n; }); if (e.type === 'play' && e.kind === 'dozynki') { got[e.player] += Object.values(e.got)[0]; paid[e.player][move.cell] = (paid[e.player][move.cell] || 0) + 1; } }
      if (was.phase === 'start' && move.kind === 'wies' && was.start.step >= 3) for (const c of R.board(was.map).g.corners.get(move.place).cells) if (c.t !== 'pust') paid[move.player][R.cellKey(c)] = 1;
      if (move.type === 'roll') { const v = now.dice[0] + now.dice[1]; for (const c of was.map.cells) { const k = R.cellKey(c); if (c.t === 'pust' || c.n !== v || k === was.thief) continue; const b = R.board(was.map); for (let p = 0; p < 3; p++) { const h = b.around.get(k).map(x => b.house.get(x)).filter(x => x?.team === p); if (h.length) { paid[p][k] = (paid[p][k] || 0) + 1; towns += h.filter(x => x.kind === 'miasto').length; } } } }
    });
    assert.ok(towns > 0, 'towns were in it'); assert.deepEqual(goods(s), got, `seed ${seed}`); for (let p = 0; p < 3; p++) for (const f of list(s, p)) { assert.equal(f.paid, paid[p][f.key] || 0); assert.ok(f.since >= 1); }
    const l = list(s, 0); assert.deepEqual(l.map(f => f.goods), l.map(f => f.goods).sort((a, b) => b - a), 'best first');
  }
});
test('the second village gives without a roll; new villages add their fields to the records', () => {
  let s = on(fresh(3), 12); assert.equal(s.phase, 'roll'); for (let p = 0; p < 3; p++) for (const f of list(s, p)) { assert.equal(f.paid, f.goods, 'once, one good'); assert.equal(f.since, 1); } assert.ok(goods(s).every(n => n > 0));
  for (let i = 0; i < 4000; i++) { const p = s.turn, spot = s.phase === 'main' && R.places(s, p, 'wies')[0]; if (spot) { const rich = { ...s, hands: s.hands.map(() => ({ las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 })) }, built = R.apply(rich, { type: 'build', player: p, kind: 'wies', place: spot.id }); assert.notDeepEqual(built.crops, s.crops); return; } s = on(s, 1); } assert.fail('no village was possible');
});
test('one sees only one\'s own; a game from before is counted from its next roll and says so; damaged counts do not lose the game', () => {
  let s = on(fresh(6), 60); const v = R.view(s, 1); assert.deepEqual(v.crops.by.map(Boolean), [false, true, false]); assert.deepEqual(list(v, 1), list(s, 1), 'the same on a phone in a room');
  const { crops, ...old } = s; assert.equal(list(old, 0)[0].goods, undefined); const after = on(old, 40); assert.equal(after.crops.from, s.rolls.length + 1); const f = list(after, 0)[0]; assert.ok(f.goods >= 0); assert.ok(goods(after).every((n, p) => n <= goods(on(s, 40))[p]));
  while (s.over || s.phase !== 'main') s = on(s, 1); const g = { s, names: ['a', 'b', 'c'], levels: [2, 2, 2], people: [0], setup: { seats: [{ me: 1 }, { bot: 2 }, { bot: 2 }] }, at: 5 }; const text = Save.pack(g, 0); assert.deepEqual(Save.unpack(text).s.crops, s.crops);
  const bad = JSON.parse(text); bad.s.crops.by = [1]; assert.equal(Save.unpack(JSON.stringify(bad)).s.crops, undefined);
});
function mount(prep) { const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const m = new Map(), a = OstojaApp.mount(el, art, { store: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } }); a.begin(false); a.st.game.s = { ...a.st.game.s, phase: 'main', dice: [3, 5] }; a.draw(); return { a, g: a.st.game, faults, html: () => { a.draw(); return kids[3].innerHTML; } }; }
test('a tap on my field opens it once no second tap or drag follows; other fields, a held finger and a double tap open nothing', t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_000_000 });
  const { a, g, faults, html } = mount(), f = list(g.s, 0)[0];
  const advance = ms => t.mock.timers.tick(ms), tap = c => a.tap(c.q / 2 + .5, c.r * .54 + .36, 80);
  const open = () => { advance(380); const sheet = a.st.sheet; a.st.sheet = null; return sheet; };
  g.asked = `${g.s.round},${g.s.turn}`;
  try {
    tap(f);
    assert.equal(a.st.sheet, null, 'not at once');
    assert.match(g.say, / przy /, 'what the field gives is said as before');
    advance(380);
    assert.equal(a.st.sheet, 'field');
    const h = html();
    assert.match(h, new RegExp(`Ile razy pole ci coś dało</p><b>${f.paid}</b>`));
    assert.doesNotMatch(h, /wypadło|bez rzutu|od rundy 1/i);
    assert.equal(h.match(/<li>/g).length, 2, 'one count and the goods');
    a.DO.close(); a.draw();

    tap(f); advance(20); tap(f);
    assert.equal(open(), null, 'double tap');
    tap(f); held = true;
    assert.equal(open(), null, 'a finger is down');
    held = false;
    const own = new Set(list(g.s, 0).map(x => x.key)), other = g.map.cells.find(c => !own.has(R.cellKey(c)) && c.t !== 'pust');
    tap(other);
    assert.equal(open(), null, 'not mine');
    tap(f); a.aim?.('droga'); g.mode = { kind: 'droga', at: null, places: [] };
    assert.equal(open(), null, 'something is being placed');
    g.mode = null;

    a.DO.sheet('stats');
    const l = html();
    assert.match(l, /Moje pola/);
    assert.equal(l.match(/class="fnr"/g).length, own.size);
    assert.deepEqual(faults, []);
  } finally { held = false; a.end(); }
});
