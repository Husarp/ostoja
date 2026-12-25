// The tutorial (PLAN 183): every step can be done, whatever else is tapped changes nothing, it can be skipped, it comes once more after it was closed in the middle, and it leaves nothing behind.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import '../../phone/web/back.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const W = OstojaWords, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
// The line to the server: the menu may ask whether a room waits; anything else would be a fault.
const quietNet = faults => ({ state: { status: 'off' }, saved: () => null, close() {}, wake() {}, ...Object.fromEntries(['host', 'join', 'resume', 'move', 'start', 'set', 'seat'].map(k => [k, () => { faults.push(`server: ${k}`); return Promise.resolve({ ok: false, why: 'bad' }); }])) });
function mount({ store = memory(), greet = true } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, greet, connect: () => quietNet(faults), log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { a, st: a.st, store, faults, el, all: () => { a.draw(); return [kids[1], ...kids[2].hidden ? [] : [kids[2]], ...kids[3].className?.includes(' none') ? [] : [kids[3]]].map(x => x.innerHTML).join(''); },      // a real tap: through the click of the app, and only on a button that is there
    tap(x) { assert.ok(p.all().includes(`data-a="${x}"`), `no button ${x}`); el.on.click({ stopPropagation() {}, target: { closest: () => ({ dataset: { a: x } }) } }); }, plate: () => /class="lesson[^>]*><p>(.*?)<\/p>/.exec(p.all())?.[1], map: (x, y) => { a.tap(x, y, 125); a.draw(); } };
  return p;
}
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 5000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const until = async (p, ok, what) => { for (let i = 0; i < 300; i++) { p.a.draw(); if (ok()) return; await wait(); } assert.fail(`never: ${what} (${p.plate()})`); };
// The whole way, as somebody taps it: [the step's words, what is tapped]. A place on the map is a function.
const spot = p => { const { x, y } = p.st.game.mode.places[0]; p.map(x, y); }, WAY = [['goal', 'learn'], ['village', spot], ['put', 'put'], ['road', spot], ['put', 'put'], ['roll', 'roll'], ['goods', 'learn'], ['build', 'sheet:build'], ['build.pick', 'aim:droga'], ['build.where', spot], ['put', 'put'], ['trade', 'sheet:trade'], ['give', 'plus:gracze:give:las'], ['want', 'plus:gracze:get:glina'], ['kinds', 'learn'], ['offer', 'swap'], ['take', p => p.tap(/data-a="(take:[^"]*)"/.exec(p.all())[1])], ['second', 'sheet:build'], ['second.pick', 'aim:wies'], ['second.where', spot], ['put', 'put'], ['end', 'end'], ['seven', 'learn'], ['swap', 'give:owce'], ['swap.get', 'get:gory'], ['swap.go', 'fair'], ['cards', 'learn'], ['win', 'learn']];
const said = (p, key) => { const g = p.st.game, t = W.make(p.st.lang).say(`lesson.${key}`, { who: g.names[1] }); return p.plate() === t; };
async function walk(p, to = WAY.length, each = () => {}) { for (const [i, [key, what]] of WAY.slice(0, to).entries()) { await until(p, () => said(p, key), key); await each(key, i); if (typeof what === 'string') p.tap(what); else what(p); } }
const start = o => { const p = mount(o); p.a.DO.set('lang=pl'); p.a.DO.greet(); p.a.DO.greet(); return p; };

test('the first start: right after the language the tutorial begins, every step works out, and its end leads to a new game', () => quick(async () => {
  for (const lang of ['pl', 'en']) {
    const p = mount(); assert.equal(p.st.sheet, 'hello'); p.a.DO.set(`lang=${lang}`); p.a.DO.greet(); p.a.DO.greet(); assert.equal(p.st.screen, 'game'); const seen = new Set(); await walk(p, WAY.length, key => { seen.add(p.plate()); assert.match(p.all(), /data-a="unlearn"/, `${key}: Skip is there`); });
    await until(p, () => p.st.sheet === 'lesson', 'the last pages'); assert.ok(seen.size >= WAY.length - 3); assert.match(p.all(), /QR/); p.tap('page:1'); assert.match(p.all(), lang === 'pl' ? /Jakość obrazu/ : /Picture quality/); const g = p.st.game; assert.equal(g.s.map.houses.filter(h => h.team === 0).length, 3); assert.deepEqual(g.s.rolls, [35, 134]); assert.equal(g.s.hands[0].gory, 1);
    p.tap('learnt:setup'); assert.equal(p.st.screen, 'setup'); assert.equal(p.st.game, null); assert.equal(p.st.sheet, null); assert.deepEqual(p.faults, []); p.a.end();
  }
}));
test('whatever else is tapped does nothing: buttons, the map, a wrong place', () => quick(async () => {
  const p = start(), T = () => JSON.stringify([p.st.game.s, p.st.sheet, p.st.game.mode, p.st.trade, p.st.screen, p.st.game.lesson.at]);
  await walk(p, WAY.length, async (key, i) => {
    const goal = WAY[i][1], was = T(); for (const [, x] of p.all().matchAll(/data-a="([^"]*)"/g)) { if (x === goal || typeof goal !== 'string' && x.startsWith('take') || ['unlearn', 'learn', 'sheet:settings'].includes(x) || key.startsWith('swap')) continue; p.tap(x); assert.equal(T(), was, `${key}: ${x}`); }
    for (const [x, y] of [[0, 0], [.4, 1.9], [9, 9]]) p.map(x, y); assert.equal(T(), was, `${key}: the map`); assert.ok(said(p, key), key);
  }); assert.deepEqual(p.faults, []); p.a.end();
}));
test('every sentence is short', () => {
  for (const [key, l] of Object.entries(W.TEXT)) if (key.startsWith('lesson.')) for (const t of l) { assert.ok(t.split(/\s+/).length <= 21, `${key}: ${t}`); for (const s of t.split(/[.:!?] /)) assert.ok(s.split(/\s+/).length <= 13, `${key}: ${s}`); }
});
test('Skip asks once; No goes on where it was, also in a window; Yes leads to the menu and it does not come again', () => quick(async () => {
  const p = start(); await walk(p, 13); await until(p, () => said(p, 'want'), 'want'); p.tap('unlearn'); assert.match(p.all(), /Pominąć samouczek\?/); assert.match(p.all(), /w Zasadach/); p.tap('relearn'); assert.equal(p.st.sheet, 'trade'); assert.ok(said(p, 'want')); p.tap('unlearn'); p.tap('learnt:menu'); assert.equal(p.st.screen, 'menu'); assert.equal(p.st.game, null); assert.deepEqual(p.faults, []); p.a.end();
  const q = mount({ store: p.store }); assert.equal(q.st.screen, 'menu'); assert.equal(q.st.sheet, null); q.a.end();
}));
test('Back and Escape ask the same question and never make a move', () => quick(async () => {
  const p = start(); await until(p, () => said(p, 'goal'), 'goal'); assert.equal(OstojaPhoneBack.press(p.a, null, null), true); assert.equal(p.st.sheet, 'unlearn'); OstojaPhoneBack.press(p.a, null, null); assert.equal(p.st.sheet, null); const key = { key: 'Escape', target: {} }; p.el.on.keydown(key); assert.equal(p.st.sheet, 'unlearn'); p.el.on.keydown(key); assert.equal(p.st.sheet, null); assert.ok(said(p, 'goal')); p.a.end();
}));
test('closed in the middle: at the next start once more from the beginning, and then never by itself', () => quick(async () => {
  const p = start(); await walk(p, 8); p.a.end(); const q = mount({ store: p.store }); assert.equal(q.st.sheet, null); await until(q, () => said(q, 'goal'), 'once more'); q.a.end(); const r = mount({ store: p.store }); assert.equal(r.st.screen, 'menu'); assert.equal(r.st.sheet, null); r.a.end();
}));
test('nobody who has played gets it, nor the app without the first question', () => {
  for (const [k, v] of [['ostoja.settings', '{}'], ['ostoja.stats', '{}'], ['ostoja.lang', 'pl'], ['ostoja.setup', '{}']]) { const p = mount({ store: memory({ [k]: v }) }); assert.equal(p.st.screen, 'menu', k); assert.equal(p.st.sheet, null); p.a.end(); } const p = mount({ greet: false }); assert.equal(p.st.screen, 'menu'); p.a.end();
});
test('from the rules, with a game that waits: the games, the numbers, the last setup and the result stay as they were, and that game lies on the table again', () => quick(async () => {
  const store = memory({ 'ostoja.lang': 'pl', 'ostoja.result': 'x', 'ostoja.stats': 'y' }), old = mount({ store }); old.a.begin(false); old.a.end(); const p = mount({ store }), g = p.st.game; assert.ok(g); const was = new Map([...store.m].filter(([k]) => !['ostoja.hints', 'ostoja.lesson', 'ostoja.art'].includes(k)));
  p.a.DO.go('rules'); p.tap('tutorial'); await walk(p); await until(p, () => p.st.sheet === 'lesson', 'the end'); p.tap('page:1'); p.tap('learnt:menu'); assert.equal(p.st.game, g); assert.equal(p.st.screen, 'menu'); for (const [k, v] of was) assert.equal(store.getItem(k), v, k); assert.deepEqual([...store.m.keys()].filter(k => !was.has(k)).sort(), ['ostoja.art', 'ostoja.hints', 'ostoja.lesson']);
  assert.deepEqual(JSON.parse(store.getItem('ostoja.hints')).sort(), ['build', 'end', 'place', 'roll', 'trade']); assert.deepEqual(p.faults, []); p.a.end();
}));
test('from the rules opened during a game there is no tutorial button', () => { const p = mount({ store: memory({ 'ostoja.lang': 'pl' }) }); p.a.begin(false); p.a.DO.go('rules'); assert.doesNotMatch(p.all(), /data-a="tutorial"/); p.a.end(); });
test('it works with every choice in the settings that changes how a turn goes', () => quick(async () => {
  for (const set of [{ 'play.confirm': false, 'play.spots': false, 'play.wait': false, 'play.hints': false, 'play.pace': 'bardzo', 'look.ports': 'zawsze' }]) { const p = mount({ store: memory({ 'ostoja.settings': JSON.stringify(set) }) }); p.a.DO.tutorial(); for (const [key, what] of WAY) { await until(p, () => said(p, key) || key === 'put', key); if (key === 'put' && !said(p, 'put')) continue; if (typeof what === 'string') p.tap(what); else what(p); } await until(p, () => p.st.sheet === 'lesson', 'the end'); assert.deepEqual(p.faults, []); p.a.end(); }
}));
