// Round 51: five levels of the bots: the button of a seat and its window, the room, the name plates, and what was written down when there were three levels.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const classes = () => { const s = new Set(); return { s, add: c => s.add(c), remove: c => s.delete(c), toggle(c, on) { on ? s.add(c) : s.delete(c); } }; };
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: classes(), on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js'); await import('../../phone/web/back.js');
const R = OstojaRules, Back = OstojaPhoneBack, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), sleep = ms => new Promise(ok => real(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, ...more } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, ...more, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { ...a, a, el, store, faults, hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); },
    // the phone's Back button, with the arrow and the gear found on the page as it is drawn
    back() { a.draw(); return Back.press(a, { querySelector: s => /Wstecz/.test(s) ? (/data-a="([^"]*)" aria-label="Wstecz"/.exec(kids[3].innerHTML) || null) && { click: () => { const [k, ...v] = /data-a="([^"]*)" aria-label="Wstecz"/.exec(kids[3].innerHTML)[1].split(':'); a.DO[k](v.join(':')); a.draw(); } } : kids[3].innerHTML.includes(s.slice(1, -1)) ? {} : null }); } };
  return p;
}
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 3000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const relay = () => { const c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, calls: [], saved: () => null, close() {}, wake() {} }; for (const k of ['host', 'join', 'resume', 'name', 'move', 'seat', 'seats', 'set', 'start', 'again', 'leave']) c[k] = async (...a) => { c.calls.push(k); return { ok: true }; }; c.push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; c.connect = on => { c.on = on; return c; }; return c; };
const ROOM = { phase: 'lobby', host: 1, set: { size: 'duza', shape: 'losowa', deal: 'losowy', trade: 'tura', seed: 5, tales: true, awards: true, market: true }, people: [{ id: 1, name: 'Ola' }], seats: [{ who: 1, name: 'Ola', here: true }, {}, {}, {}] };

const NAMES = ['Bardzo łatwy', 'Łatwy', 'Średni', 'Trudny', 'Mistrz'], bots = p => p.st.set.seats.slice(1).map(s => s.bot ?? 'open');
test('a new game starts with bots of the middle level; the button of a bot opens the window with five levels and a person, choosing closes it', () => {
  const p = mount(); p.tap('go:setup'); assert.deepEqual(bots(p), [2, 2, 2]); p.tap('more'); assert.deepEqual(bots(p), [2, 2, 2, 2]); assert.doesNotMatch(p.html(), /data-a="seat:/, 'the levels are only in the window');
  p.tap('level:2'); const html = p.html(), rows = [...html.matchAll(/data-a="seat:2=(\w+)"[^>]*aria-pressed="(\w+)"/g)].map(x => x.slice(1)); assert.deepEqual(rows, [['0', 'false'], ['1', 'false'], ['2', 'true'], ['3', 'false'], ['4', 'false'], ['open', 'false']]); NAMES.forEach((n, i) => assert.match(html, new RegExp(`p-bt-${i + 1}"></i><span><b>${n}</b><small>[^<]+<`)));
  p.tap('seat:2=4'); assert.equal(p.st.sheet, null); assert.deepEqual(bots(p), [2, 4, 2, 2]); assert.match(p.html(), /data-a="level:2"[^>]*><span>Mistrz</); assert.match(p.html(), /<i class="p-bt-5 dy-y"><\/i>/);
  p.tap('level:3'); p.tap('seat:3=open'); assert.match(p.html(), /data-a="level:3"[^>]*><i class="ic i-ludzie"><\/i><span>Gracz</); p.tap('level:3'); p.tap('close'); assert.equal(p.st.set.seats[3].local, 1); p.tap('start'); assert.deepEqual([p.st.game.levels[1], p.st.game.levels[2], p.st.game.people], [2, 4, [0, 3]]); assert.deepEqual(p.faults, []); p.end();
});
test('the name plates of a game show the level of every bot and none for a person', () => {
  const p = table({ seats: 4, people: 1 }); p.st.game.levels = [2, 2, 0, 4]; p.st.game.s = { ...p.st.game.s }; p.see(); const q = table({ seats: 3 }); q.see(); const row = i => q.see().split('who:').find(x => x.startsWith(`${i}"`)); assert.match(row(1), /p-bs-2 dy-b/); assert.doesNotMatch(row(0).split('</button>')[0], /p-bs-/); p.end(); q.end();
});
test('the room: the host opens the same window at a bot, without a person in it; a new bot is of the middle level', async () => {
  const c = relay(), p = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: c.connect }); p.tap('go:online'); c.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, host: true, room: { ...ROOM, seats: [ROOM.seats[0], { bot: 0, name: 'Jagna' }, { bot: 4, name: 'Borys' }, {}] } });
  let html = p.html(); assert.match(html, /p-bt-1 dy-b"><\/i>.*bardzo łatwy</); assert.doesNotMatch(html, /bot, bardzo/); assert.match(html, /bot, mistrz</); const sent = []; c.seat = async (...a) => { sent.push(a); return { ok: true }; };
  p.tap('pick:2'); html = p.html(); assert.match(html, /seat:2=4"[^>]*aria-pressed="true"/); assert.doesNotMatch(html, /seat:2=open/); p.tap('seat:2=3'); assert.equal(p.st.sheet, null); p.tap('addbot:3'); await wait(); assert.deepEqual(sent, [[2, 3], [3, 2]]); assert.deepEqual(p.faults, []); p.end();
});
test('a new room is made with the window too: there a seat can wait for somebody online', () => {
  const p = mount({ store: memory({ 'ostoja.name': 'Ola' }) }); p.tap('go:online'); p.tap('newroom'); assert.deepEqual(bots(p), ['open', 'open', 2]); p.tap('level:1'); assert.match(p.html(), /Ktoś dołączy do pokoju/); p.tap('seat:1=0'); assert.deepEqual(bots(p), [0, 'open', 2]); p.end();
});
test('a game and a setup from when there were three levels keep their meaning, and are moved up only once', () => {
  const p = table({ seats: 4 }); p.st.game.levels = [2, 1, 2, 3]; p.st.game.setup.seats = [{ me: 1 }, { bot: 1, name: 'Jagna' }, { bot: 2, name: 'Borys' }, { bot: 3, name: 'Halka' }]; const now = JSON.parse(OstojaSave.pack(p.st.game, 0)); p.end(); assert.equal(now.lv, 5);
  const old = JSON.parse(JSON.stringify(now)); delete old.lv; old.levels = [1, 0, 1, 2]; old.setup.seats = [{ me: 1 }, { bot: 0, name: 'Jagna' }, { bot: 1, name: 'Borys' }, { bot: 2, name: 'Halka' }]; const setup = JSON.stringify({ size: 'duza', costs: 'klasyczne', seats: [{ me: 1 }, { bot: 0 }, { bot: 2 }] });
  const store = memory({ [OstojaSave.KEY]: JSON.stringify(old) }); for (let i = 0; i < 3; i++) { const q = mount({ store }); assert.deepEqual(q.st.game.levels, [2, 1, 2, 3], `opened ${i + 1} times`); assert.deepEqual(bots(q), [1, 2, 3]); store.setItem(OstojaSave.KEY, OstojaSave.pack(q.st.game, 0)); assert.deepEqual(q.faults, []); q.end(); }
  const last = memory({ 'ostoja.setup': setup }); for (let i = 0; i < 3; i++) { const q = mount({ store: last }); assert.deepEqual(bots(q), [1, 3]); if (i) { q.tap('go:setup'); q.tap('start'); assert.equal(JSON.parse(last.getItem('ostoja.setup')).lv, 5); last.removeItem(OstojaSave.KEY); } q.end(); }
  for (const bad of [{ levels: [2, 1, 2, 5] }, { lv: 7 }]) assert.throws(() => OstojaSave.unpack(JSON.stringify({ ...now, ...bad })), /bad save/); assert.throws(() => OstojaSave.unpack(JSON.stringify({ ...old, levels: [1, 0, 1, 4] })), /bad save/);
});
test('five levels everywhere: the words, the pictures in the build, the bots', () => {
  for (let i = 0; i < 5; i++) { assert.equal(OstojaWords.make('pl').say(`level.${i}`), NAMES[i]); assert.ok(OstojaWords.make('pl').say(`level.${i}.line`)); for (const k of ['bt', 'bs']) assert.ok(readFileSync(new URL(`../../design/round51/look/a/${k}-${i + 1}.webp`, import.meta.url)).length > 1000); } assert.doesNotMatch(readFileSync(new URL('./app.js', import.meta.url), 'utf8'), /zwierz/);
});
