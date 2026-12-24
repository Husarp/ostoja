// The play review of 0.2.0 (PLAN 107-114): buttons that did nothing, the market day closed with the X, the row of players, the time on every screen, events as pictures, nothing secret after a tap on a player.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => { const cls = new Set(); return { cls, style: { v: {}, setProperty(k, v) { this.v[k] = v; } }, dataset: {}, classList: { add: k => cls.add(k), remove: k => cls.delete(k), toggle(k, on) { cls[on ? 'add' : 'delete'](k); } }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 }; };
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, sleep = ms => new Promise(ok => real(ok, ms)), settle = async (ok = () => false, n = 80) => { for (let i = 0; i < n && !ok(); i++) await sleep(0); };
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
// tap() goes the way of a finger: the click of the app's own listener, with its drawing; seen() is only what is really on the screen
function mount({ store = memory({ 'ostoja.settings': '{"play.hints":false}' }), connect } = {}) {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } }), [, row, hud, page] = kids;
  const click = x => el.on.click({ stopPropagation() {}, target: { closest: () => ({ dataset: { a: x } }) } });
  return { ...a, a, el, store, faults, row, hud, page, click, seen: () => (row.hidden ? '' : row.innerHTML) + (hud.hidden ? '' : hud.innerHTML) + page.innerHTML, tap(x) { assert.ok(this.seen().includes(`data-a="${x}"`), `no button ${x}`); click(x); } };
}
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 3000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o }), RICH = hand({ las: 5, gory: 5, glina: 5, zboze: 5, owce: 5 });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1, name: ['Ola', 'Kuba'][i - 1] } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', undo: null, dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const ok = p => { assert.deepEqual(p.faults, []); p.end(); };

// ---- 111: a button always does something or says why
test('111: "Ogłoś" a second time with the same goods, and the sixth in one turn: said in the window, the choice stays, the wish is not taken back', () => {
  const p = table({ hands: [{ las: 3 }] }), g = p.st.game, wish = good => { p.tap('tab:gracze'); if (!p.st.trade.gracze.get[good]) p.tap(`plus:gracze:get:${good}`); p.tap('announce'); }; p.tap('sheet:trade'); wish('owce'); assert.deepEqual(g.s.wishes[0].get, { owce: 1 }); assert.match(p.seen(), /Ogłaszasz:/);
  wish('owce'); assert.match(p.seen(), /Już to ogłaszasz/); assert.deepEqual(g.s.wishes[0]?.get, { owce: 1 }); assert.deepEqual(p.st.trade.gracze.get, { owce: 1 }); p.tap('minus:gracze:get:owce');
  for (const good of ['glina', 'gory', 'zboze', 'las']) { wish(good); assert.deepEqual(g.s.wishes[0].get, { [good]: 1 }); } wish('owce'); assert.match(p.seen(), /W tej turze już nie możesz ogłaszać/); assert.deepEqual(g.s.wishes[0].get, { las: 1 }); ok(p);
});
test('111: what is no longer possible when the finger comes down says so and leaves a screen that works: an offer that is gone, a building in a turn that is over', async () => quick(async () => {
  const p = table({ hands: [RICH, { zboze: 3 }], more: { turn: 1 } }), g = p.st.game; p.play({ type: 'offer', player: 1, to: [0], give: { zboze: 1 }, get: { las: 1 } }); p.run(); p.draw(); assert.equal(p.st.sheet, 'offer'); const { id } = g.s.offers[0];
  g.s = { ...g.s, offers: [] }; p.click(`accept:${id}`); assert.equal(p.st.sheet, null); assert.match(p.seen(), /Tej oferty już nie ma/); ok(p);
  const q = table({ hands: [RICH] }); q.tap('sheet:build'); q.st.game.s = { ...q.st.game.s, turn: 1 }; q.click('aim:droga'); assert.equal(q.st.game.mode, null); assert.match(q.seen(), /Teraz gra Jagna/);
  q.st.game.s = { ...q.st.game.s, turn: 0 }; q.aim('droga'); q.st.game.mode.at = q.st.game.mode.places[0]; q.draw(); const n = q.st.game.map.roads.length; q.st.game.s = { ...q.st.game.s, turn: 1 }; q.click('put'); assert.equal(q.st.game.map.roads.length, n); assert.match(q.seen(), /Teraz gra Jagna|Tego ruchu nie można teraz zrobić/); q.click('put'); assert.deepEqual(q.faults, []); ok(q);
}));
test('111: a fault in what is only shown never stops the move, the drawing or the bots', async () => quick(async () => {
  const p = table({ hands: [RICH] }), g = p.st.game, n = g.map.roads.length, keep = OstojaFx.can; p.aim('droga'); g.mode.at = g.mode.places[0]; p.draw(); OstojaFx.can = () => { throw new Error('picture'); };
  try { p.tap('put'); assert.equal(g.map.roads.length, n + 1); assert.doesNotMatch(p.seen(), /data-a="put"/, 'drawn anew'); p.tap('end'); await settle(() => g.s.turn === 0 && g.s.phase === 'roll', 400); assert.equal(g.s.turn, 0, 'the bots have played'); } finally { OstojaFx.can = keep; } assert.ok(p.faults.length && p.faults.every(f => /picture/.test(f))); p.end();
}));
test('111: the stall is opened while a bot is about to move: its turn waits', async () => {
  const p = table({ hands: [{ las: 2 }], more: { turn: 1 } }), g = p.st.game; p.st.play.pace = 'bardzo'; g.s = { ...g.s, hands: g.s.hands.map((h, i) => i ? hand() : h) }; p.run(); await sleep(20); p.tap('sheet:trade'); const was = g.s; await sleep(500); assert.equal(g.s, was, 'nothing has happened under the open window'); assert.equal(p.st.sheet, 'trade'); p.tap('close'); await sleep(500); assert.notEqual(g.s, was); ok(p);
});
// online: a pretended connection, answers come when the test wants them
function online({ s, clock = null }) {
  const calls = [], c = { state: { status: 'off', room: null, view: null, clock: null }, saved: () => null, close() {}, wake() { calls.push(['wake']); } }, p = mount({ connect: on => { c.on = on; return c; } });
  for (const k of ['move', 'leave', 'hold', 'again', 'set', 'start']) c[k] = (...a) => new Promise(done => calls.push([k, ...a, done])); const push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; p.DO.go('online'); p.draw();
  const seats = [{ who: 1, name: 'Ola', here: true }, { who: 2, name: 'Kuba', here: true }, { bot: 1, name: 'Borys' }].slice(0, s.players); push('room', { status: 'playing', me: 1, host: true, room: { phase: 'game', host: 1, set: {}, people: [{ id: 1 }, { id: 2 }], seats } }); const view = s => { push('view', { view: R.view(s, 0), clock }); }; view(s); p.draw(); return { p, c, calls, push, view };
}
function started(more = {}, players = 3) { let s = R.create({ map: OstojaMap.make({ seed: 5, size: 'srednia' }), players, seed: 3, market: true, tales: true, awards: true, clock: more.clock || 0 }); while (s.phase === 'start') s = R.apply(s, OstojaBots.choose(R.view(s, s.turn), 1)); return { ...s, turn: 0, phase: 'main', dice: [3, 5], hands: Array.from({ length: players }, () => ({ ...RICH })), ...more }; }
test('111: online a move that has no answer yet: a second tap says that it is on its way, and after a moment that is said by itself', async () => {
  const { p, calls } = online({ s: started() }), g = p.st.game; const build = () => { p.aim('wies'); if (!g.mode) p.aim('droga'); g.mode.at = g.mode.places[0]; p.draw(); p.tap('put'); }; build(); assert.equal(calls.filter(x => x[0] === 'move').length, 1); build(); assert.equal(calls.filter(x => x[0] === 'move').length, 1); assert.match(p.seen(), /Czekam na serwer/); g.no = ''; g.say = '';
  await sleep(1300); assert.match(p.seen(), /Czekam na serwer/); calls.find(x => x[0] === 'move').at(-1)({ ok: false, why: 'late' }); await sleep(5); assert.doesNotMatch(p.seen(), /Czekam na serwer/); assert.match(p.seen(), /gra poszła dalej/); ok(p);
});
test('111: online the stall stays open when the turn passes to somebody else, with what was chosen', () => {
  let s = started({ turn: 2 }); const { p, view } = online({ s }); p.tap('sheet:trade'); p.tap('tab:gracze'); p.tap('plus:gracze:give:las'); s = R.apply(s, { type: 'end', player: 2 }); view(s); assert.equal(p.st.sheet, 'trade'); assert.match(p.seen(), /Poczekaj, aż padną kości/); assert.deepEqual(p.st.trade.gracze.give, { las: 1 }); p.tap('plus:gracze:get:owce'); p.tap('announce'); assert.equal(p.st.sheet, 'trade'); ok(p);
});
test('111: online an offer that is taken back while its window is open says so', () => {
  let s = started({ turn: 2 }); s = R.apply(s, { type: 'offer', player: 2, to: [0], give: { las: 1 }, get: { owce: 1 } }); const { p, view } = online({ s }); assert.equal(p.st.sheet, 'offer'); s = R.apply(s, { type: 'cancel', player: 2, offer: s.offers[0].id }); view(s); assert.equal(p.st.sheet, null); assert.match(p.seen(), /Tej oferty już nie ma/); ok(p);
});
test('111: a connection that has died without a word is noticed as soon as a move gets no answer, and the move is done once', async () => {
  const relay = OstojaRelay.create({ delay: 0 }), store = memory(); let deaf = false; class Socket extends relay.Socket { send(raw) { if (!this.gone && !(deaf && (this.gone = true))) super.send(raw); } hear(t) { if (!this.gone) super.hear(t); } }
  const o = OstojaOnline.create({ url: 'http://page', store, Socket, fetch: relay.fetch, times: { ping: 60_000, silent: 60_000, answer: 1000, wake: 60, retry: [5] } }), was = []; assert.ok((await o.host('Ola')).ok); await sleep(20); const say = o.name('Ela'); assert.ok((await say).ok);
  deaf = true; const name = o.name('Iga'); await sleep(20); deaf = false; const r = await Promise.race([name, sleep(800).then(() => 'never')]); assert.deepEqual(r, { ok: true }); assert.equal(o.state.room.people[0].name, 'Iga'); o.close(); relay.end();
});
