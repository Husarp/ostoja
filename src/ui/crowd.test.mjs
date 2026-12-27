// Nine players on the screen, and the cards a winner may look at (PLAN 351, 353), checked on the markup the app draws.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, addEventListener() {}, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js'); const R = OstojaRules, Save = OstojaSave, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) });
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function mount(o = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const store = memory(), a = OstojaApp.mount(el, art, { store, ...o, log: { report: (k, e) => faults.push(e), step() {} } });
  return { ...a, a, store, faults, hud: () => { a.draw(); return kids[2].innerHTML; }, hidden: () => { a.draw(); return kids[2].hidden; }, row: () => { a.draw(); return kids[1].innerHTML; }, html: () => { a.draw(); return kids[3].innerHTML; } };
}
const nine = size => ({ size, seats: [{ me: 1 }, ...Array.from({ length: 8 }, (_, i) => ({ bot: i % 4 }))] });
function online() { const c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, saved: () => null, close() {}, wake() {} }, p = mount({ connect: on => { c.go = on; return c; } }); p.DO.go('online'); return { p, push(what, more) { Object.assign(c.state, more); c.go(c.state, what); } }; }

test('351: new game: up to nine; the ninth brings the large island and it is said why', () => {
  const p = mount(), add = i => { p.DO.add(i); p.DO.seat('new=2'); }; p.DO.go('setup'); p.DO.size('srednia'); p.DO.toroom(); for (let i = 4; i < 8; i++) add(i); assert.equal(p.st.set.size, 'srednia'); assert.doesNotMatch(p.html(), /mieści do 8 graczy/);
  add(8); const html = p.html(); assert.equal(p.st.set.seats.length, 9); assert.doesNotMatch(html, /data-a="add:/); assert.match(html, /mieści do 8 graczy/); assert.ok(R.target(p.st.set.size, 9), 'moved on to an island with room'); p.DO.unseat(8); assert.doesNotMatch(p.html(), /mieści do 8 graczy/); add(8); p.DO.go('setup'); p.DO.size('srednia'); p.DO.toroom(); assert.equal(p.st.set.size, 'duza', 'nor by the way back'); assert.deepEqual(p.faults, []); p.end();
});
test('351: nine in the row on top, each one to tap, all with their own colour; the game is saved and comes back', () => {
  const p = mount(); Object.assign(p.st.set, nine('duza')); p.begin(false); const row = p.row(); for (let i = 0; i < 9; i++) assert.equal(row.match(new RegExp(`data-a="who:${i}"`, 'g'))?.length, 1); assert.equal(new Set(p.st.game.names).size, 9); assert.match(row, /class="turn-scroll"/); for (const name of p.st.game.names.slice(1)) assert.ok(row.includes(`<b><span>${name}</span></b>`));
  p.DO.leave(); const back = Save.unpack(p.store.getItem(Save.KEY)); assert.equal(back.s.hands.length, 9); assert.deepEqual(p.faults, []); p.end();
});
test('377: the room always shows all nine places, and says as many free ones as it draws', () => {
  const { p, push } = online(), seat = i => ({ who: i + 1, name: `G${i}`, hue: i, here: true }), room = seats => ({ phase: 'lobby', host: 1, set: { ...Room.make({ code: 'ACDEFG', name: 'Ola', now: 1 }).data.set }, people: seats.filter(s => s.who).map(s => ({ id: s.who, name: s.name })), seats }), Room = OstojaRoom;
  const show = seats => { push('room', { status: 'waiting', code: 'ACDEFG', me: 1, seat: 0, host: true, room: room(seats) }); return p.html(); }, rows = h => ['back', 'front', 'third'].map(k => h.match(new RegExp(`class="plot ${k}`, 'g'))?.length || 0), full = n => Array.from({ length: 9 }, (_, i) => i < n ? seat(i) : {});
  for (const n of [1, 5, 6]) { assert.deepEqual(rows(show(full(n))), [3, 3, 3]); assert.equal(+/>(\d) woln/.exec(p.html())[1], p.html().match(/data-a="addbot:/g).length); } assert.deepEqual(rows(show(full(9))), [3, 3, 3]); assert.match(p.html(), /data-a="launch"/); assert.match(p.html(), /Wszystkie miejsca zajęte/); assert.doesNotMatch(p.html(), /data-a="lock:|Bez miejsca/); assert.deepEqual(rows(show([seat(0), ...Array(6).fill({}), seat(7), {}])), [3, 3, 3]); assert.deepEqual(p.faults, []); p.end();
});
test('427: the spectator hand follows the turn independently of the player popup', () => {
  const { p, push } = online(); let s = R.create({ map: OstojaMap.make({ seed: 5 }), players: 3, target: 8, seed: 3, tales: true, awards: true }); while (s.phase === 'start') s = R.apply(s, R.legal(s, s.turn)[0]); s = { ...s, phase: 'main', turn: 1, hands: [{}, { las: 4 }, { owce: 7 }], won: [{ player: 0, place: 1, points: 8 }] };
  const seats = ['Ola', 'Kuba', 'Iga'].map((name, i) => ({ who: i + 1, name, hue: i, here: true })), room = { phase: 'game', host: 1, set: {}, people: seats.map(x => ({ id: x.who, name: x.name })), seats };
  push('room', { status: 'playing', me: 1, seat: 0, room }); push('view', { view: R.view(s, 0) });
  const sees = n => assert.match(p.hud(), new RegExp(`aria-label="[^"]+: ${n}"`));
  sees(4); assert.doesNotMatch(p.hud(), /aria-label="[^"]+: 7"/);
  p.DO.who(2); sees(4); assert.equal(p.st.sheet, 'player'); assert.equal(p.hidden(), false);
  assert.doesNotMatch(p.hud(), /class="say|data-a="roll"|data-a="sheet:tales"/);
  push('view', { view: R.view({ ...s, turn: 2 }, 0) }); sees(7);
  p.DO.close(); sees(7); assert.deepEqual(p.faults, []); p.end();
  const q = online(); q.push('room', { status: 'playing', me: 3, seat: 2, room }); q.push('view', { view: R.view(s, 2) }); q.p.DO.who(1); assert.equal(q.p.st.sheet, 'player'); assert.equal(q.p.hidden(), true); assert.doesNotMatch(q.p.hud(), /class="watchhand"/); assert.deepEqual(q.p.faults, []); q.p.end();
});
