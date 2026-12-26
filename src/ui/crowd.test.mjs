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

test('351: new game: up to nine, and with nine the medium island is closed and says why', () => {
  const p = mount(); p.DO.go('setup'); p.DO.size('srednia'); while (p.st.set.seats.length < 8) p.DO.more(); assert.match(p.html(), /data-a="size:srednia"/); assert.doesNotMatch(p.html(), /mieści do 8 graczy/);
  p.DO.more(); const html = p.html(); assert.equal(p.st.set.seats.length, 9); assert.doesNotMatch(html, /data-a="size:srednia"|data-a="more"/); assert.match(html, /mieści do 8 graczy/); assert.ok(R.target(p.st.set.size, 9), 'moved on to an island with room'); p.DO.less(); assert.match(p.html(), /data-a="size:srednia"/); assert.deepEqual(p.faults, []); p.end();
});
test('351: nine in the row on top, each one to tap, all with their own colour; the game is saved and comes back', () => {
  const p = mount(); Object.assign(p.st.set, nine('duza')); p.begin(false); const row = p.row(); for (let i = 0; i < 9; i++) assert.equal(row.match(new RegExp(`data-a="who:${i}"`, 'g'))?.length, 1); assert.equal(new Set(p.st.game.names).size, 9);
  p.DO.leave(); const back = Save.unpack(p.store.getItem(Save.KEY)); assert.equal(back.s.hands.length, 9); assert.deepEqual(p.faults, []); p.end();
});
test('351: the waiting room: a third row only when six seats are taken, or somebody sits in it', () => {
  const { p, push } = online(), seat = i => ({ who: i + 1, name: `G${i}`, hue: i, here: true }), room = seats => ({ phase: 'lobby', host: 1, set: { ...Room.make({ code: 'ACDEFG', name: 'Ola', now: 1 }).data.set }, people: seats.filter(s => s.who).map(s => ({ id: s.who, name: s.name })), seats }), Room = OstojaRoom;
  const show = seats => { push('room', { status: 'waiting', code: 'ACDEFG', me: 1, seat: 0, host: true, room: room(seats) }); return p.html(); }, rows = h => ['back', 'front', 'third'].map(k => h.match(new RegExp(`class="plot ${k}`, 'g'))?.length || 0), full = n => Array.from({ length: 9 }, (_, i) => i < n ? seat(i) : {});
  assert.deepEqual(rows(show(full(5))), [3, 3, 0]); assert.match(p.html(), /4 wolne miejsca/); assert.deepEqual(rows(show(full(6))), [3, 3, 3]); assert.deepEqual(rows(show(full(9))), [3, 3, 3]); assert.match(p.html(), /data-a="launch"/); assert.match(p.html(), /data-a="lock:/); assert.deepEqual(rows(show([seat(0), ...Array(6).fill({}), seat(7), {}])), [3, 3, 3]); assert.deepEqual(p.faults, []); p.end();
});
test('353: a winner who watches taps a player and sees their goods and tale cards; again: closed. Whoever plays sees nothing', () => {
  const { p, push } = online(); let s = R.create({ map: OstojaMap.make({ seed: 5 }), players: 3, target: 8, seed: 3, tales: true, awards: true }); while (s.phase === 'start') s = R.apply(s, R.legal(s, s.turn)[0]); s = { ...s, phase: 'main', turn: 1, hands: [{}, { las: 4 }, { owce: 7 }], won: [{ player: 0, place: 1, points: 8 }] };
  const seats = ['Ola', 'Kuba', 'Iga'].map((name, i) => ({ who: i + 1, name, hue: i, here: true })), room = { phase: 'game', host: 1, set: {}, people: seats.map(x => ({ id: x.who, name: x.name })), seats };
  push('room', { status: 'playing', me: 1, seat: 0, room }); push('view', { view: R.view(s, 0) }); assert.match(p.hud(), /Stuknij gracza/); assert.doesNotMatch(p.hud(), /class="whos"/);
  p.DO.who(2); let h = p.hud(); assert.match(h, /class="whos">.*Iga/); assert.match(h, />7</); assert.doesNotMatch(h, /Stuknij gracza/); assert.equal(p.st.sheet, 'player'); assert.equal(p.hidden(), false, 'the cards are seen beside the window'); assert.doesNotMatch(h, /class="say|data-a="roll"/); p.DO.who(1); h = p.hud(); assert.match(h, /class="whos">.*Kuba/); assert.match(h, />4</); p.DO.who(1); assert.doesNotMatch(p.hud(), /class="whos"/); p.DO.who(0); assert.doesNotMatch(p.hud(), /class="whos"/, 'the own hand is empty'); assert.deepEqual(p.faults, []); p.end();
  const q = online(); q.push('room', { status: 'playing', me: 3, seat: 2, room }); q.push('view', { view: R.view(s, 2) }); q.p.DO.who(1); assert.equal(q.p.st.sheet, 'player'); assert.equal(q.p.hidden(), true); assert.doesNotMatch(q.p.hud(), /class="whos"|Stuknij gracza/); assert.deepEqual(q.p.faults, []); q.p.end();
});
