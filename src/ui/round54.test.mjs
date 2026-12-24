// Small things of the play review of 0.2.0 (ticket r54, PLAN points 115-118 and 120-123).
import { readFileSync } from 'node:fs'; import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty(k, v) { this[k] = v; } }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), sleep = ms => new Promise(ok => setTimeout(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(e), step() {} } });
  return { ...a, a, el, store, faults, row: kids[1], hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok((a.draw(), kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML).includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
// ---- 115: everybody's points, on the win screen and in the statistics
const table = (seats, { store } = {}) => { const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i ? { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] } : { me: 1 }) }); p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35] }; p.draw(); return p; };
const tally = html => [...(/<ol class="sums">(.*?)<\/ol>/.exec(html)?.[1] ?? '').matchAll(/<p[^>]*>([^<]*)<\/p><b>(\d+) <small>punkt[^<]*<\/small><\/b>/g)].map(m => [m[1], +m[2]]);      // since round 60 the window after the end is the summary
const listed = (p, points) => { const first = p.st.game.names[p.st.winner]; return p.st.game.names.map((n, t) => [n, points[t]]).sort((a, b) => (b[0] === first) - (a[0] === first) || b[1] - a[1]); };      // the winner first, as on the end screen
function finish(p, points, winner) {      // the game ends as the rules leave it, and the end screen comes
  const g = p.st.game, best = points.flatMap((x, t) => x === Math.max(...points) ? [t] : []); g.s = { ...g.s, over: { reason: winner === null ? 'zastoj' : 'cel', points, winner, best: winner === null ? best : [winner] } }; p.a.DO.back();
}
for (const [what, seats, points, winner] of [['a win', 4, [9, 4, 3, 2], 0], ['a loss', 6, [4, 9, 3, 2, 2, 1], 1], ['a draw', 3, [6, 6, 3], null], ['a duel', 2, [12, 7], 0]]) {
  test(`115: ${what}: the end screen and its statistics list the points of all ${seats}; so does the last game in the menu`, () => {
    const store = memory(), p = table(seats, { store }); p.tap('sheet:pause'); p.tap('sheet:stats'); assert.doesNotMatch(p.html(), /tally|sums/, "nobody's points during a game"); p.tap('close');
    finish(p, points, winner); assert.equal(p.st.screen, 'result'); const end = p.html(); for (const x of points) assert.ok(end.includes(OstojaWords.make('pl').say(winner === null && x === Math.max(...points) ? 'end.each' : 'pts', { n: x })), `${x} points on the end screen`);
    p.tap('sheet:stats'); assert.deepEqual(tally(p.html()), listed(p, points)); assert.match(p.html(), /Rzutów: 1\./);
    const q = mount({ store }); q.tap('sheet:mgear'); q.tap('past'); q.tap('sheet:stats'); assert.deepEqual(tally(q.html()), listed(p, points)); assert.deepEqual([...p.faults, ...q.faults], []); p.end(); q.end();
  });
}
test('115: giving up: the points are listed at once and kept, also before the first roll', () => {
  const store = memory(), p = table(4, { store }), g = p.st.game; g.s = { ...g.s, rolls: [] }; p.a.DO.lose(); assert.equal(p.st.screen, 'result'); const points = g.s.over.points;
  p.tap('sheet:stats'); assert.deepEqual(tally(p.html()), listed(p, points)); const q = mount({ store }); q.tap('sheet:mgear'); q.tap('past'); q.tap('sheet:stats'); assert.deepEqual(tally(q.html()), listed(p, points)); p.end(); q.end();
});
test('115: a game that was never finished keeps its rolls but no points', () => {
  const store = memory({ 'ostoja.stats': '{"rolls":[35],"names":["Ty","Jagna"]}' }), q = mount({ store }); q.tap('sheet:mgear'); q.tap('sheet:stats'); assert.match(q.html(), /Rzutów: 1\./); assert.doesNotMatch(q.html(), /tally/); q.end();
});
function fake() {
  const c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, saved: () => null, close() {}, wake() {} };
  for (const k of ['host', 'join', 'resume', 'name', 'move', 'seat', 'seats', 'set', 'start', 'again', 'leave']) c[k] = () => Promise.resolve({ ok: true });
  c.push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; c.connect = on => { c.on = on; return c; }; return c;
}
const SET = { size: 'srednia', shape: 'losowa', deal: 'losowy', trade: 'tura', seed: 5, tales: false, awards: false };
test('115: online, a guest: the points of everybody at the end and in the statistics', () => {
  const c = fake(), store = memory({ 'ostoja.name': 'Kuba' }), p = mount({ store, connect: c.connect }), map = OstojaMap.make(SET), s = R.create({ map, players: 2, seed: 3 });
  const seats = [{ who: 1, name: 'Ola', here: true }, { who: 2, name: 'Kuba', here: true }], room = { phase: 'game', host: 1, set: SET, people: [{ id: 1, name: 'Ola' }, { id: 2, name: 'Kuba' }], seats };
  p.tap('go:online'); c.push('room', { status: 'playing', me: 2, room }); c.push('view', { view: R.view(s, 1) }); assert.equal(p.st.screen, 'game');
  c.push('view', { view: R.view({ ...s, rolls: [35], phase: 'main', over: { reason: 'cel', points: [15, 4], winner: 0, best: [0], draw: false } }, 1) }); p.a.DO.back(); assert.equal(p.st.screen, 'result');
  p.tap('sheet:stats'); assert.deepEqual(tally(p.html()).map(x => x[1]), [15, 4]); assert.deepEqual(JSON.parse(store.getItem('ostoja.stats')).points, [15, 4]); assert.deepEqual(p.faults, []); p.end();
});

// ---- 117: the text size is a slider, normal in the middle
test('117: a slider, normal in the middle; the three old sizes keep theirs; it follows the finger and is kept', () => {
  const size = p => p.el.style['--ts'], at = text => mount({ store: memory(text === undefined ? {} : { 'ostoja.settings': JSON.stringify({ 'look.text': text }) }) });
  for (const [old, v, ts] of [[undefined, 5, 1], ['zwykly', 5, 1], ['duzy', 7, 1.12], ['wielki', 10, 1.25], [0, 0, .85], ['huge', 5, 1], [11, 5, 1]]) { const p = at(old); p.a.draw(); assert.deepEqual([p.st.look.text, size(p)], [v, ts], String(old)); p.end(); }
  const store = memory(), p = mount({ store }); p.st.sheet = 'settings'; p.st.tab = 'gra'; let html = p.html(); assert.match(html, /<b class="sv">Zwykły<\/b><span class="sld mid" style="--v:5">[^]*?<input type="range" min="0" max="10" step="1" value="5" data-range="look\.text"/); assert.doesNotMatch(html, /set:look\.text/);
  const sv = { textContent: '' }, bar = { style: { setProperty(k, v) { this[k] = v; } }, parentNode: { querySelector: () => sv } }, slide = v => p.el.on.input({ target: { dataset: { range: 'look.text' }, value: String(v), parentNode: bar, classList: { contains: () => false } } });
  slide(10); assert.deepEqual([size(p), sv.textContent, p.st.look.text], [1.25, '125%', 10]); slide(0); assert.deepEqual([size(p), sv.textContent], [.85, '85%']); slide(5); assert.deepEqual([size(p), sv.textContent], [1, 'Zwykły']); slide(2);
  assert.equal(JSON.parse(store.getItem('ostoja.settings'))['look.text'], 2); assert.deepEqual(p.faults, []); p.end();
});

// ---- 118: the very first start asks for the language
const hello = (more = {}, greet = true) => { const store = memory(more), el = node(), kids = [node(), node(), node(), node(), node()]; Object.defineProperty(el, 'children', { get: () => kids }); const faults = [], a = OstojaApp.mount(el, art, { store, greet, log: { report: (k, e) => faults.push(e), step() {} } }); return { a, store, faults, html() { a.draw(); return kids[3].innerHTML; } }; };
test('118: the first start asks before anything else, the phone\'s language marked; a tap beside does not close it; asked once', () => {
  const p = hello(); assert.equal(p.a.st.sheet, 'hello'); let html = p.html(); assert.match(html, /Język \/ Language/); assert.match(html, /b sw lt on" [^>]*data-a="set:lang=pl"|data-a="set:lang=pl"[^>]*aria-pressed="true"/); assert.match(html, /data-a="set:lang=en"/); assert.match(html, />Polski</); assert.match(html, />English</); assert.doesNotMatch(html, /data-a="close" [^>]*sq|krzyzyk/);
  p.a.DO.close(); assert.equal(p.a.st.sheet, 'hello'); assert.equal(p.store.getItem('ostoja.lang'), null);
  p.a.DO.set('lang=en'); html = p.html(); assert.equal(p.a.st.sheet, 'hello'); assert.match(html, /Continue/); p.a.DO.set('lang=pl'); p.a.DO.greet(); assert.equal(p.a.st.sheet, null); assert.equal(p.store.getItem('ostoja.lang'), 'pl'); assert.doesNotMatch(p.html(), /Język \/ Language/); assert.deepEqual(p.faults, []); p.a.end();
  const again = hello(Object.fromEntries(p.store.m)); assert.equal(again.a.st.sheet, null); again.a.end();
});
test('118: closed before the answer, it asks again; who plays or has chosen is not asked; only the phone asks', () => {
  const p = hello(); p.a.end(); const q = hello(Object.fromEntries(p.store.m)); assert.equal(q.a.st.sheet, 'hello'); q.a.end();
  for (const [key, value] of [['ostoja.lang', 'en'], ['ostoja.settings', '{}'], ['ostoja.setup', '{}'], ['ostoja.name', 'Ola'], ['ostoja.stats', '{"rolls":[35],"names":["Ty"]}'], ['ostoja.hints', '["roll"]'], ['ostoja.dice', 'sea'], ['ostoja.send', 'off'], ['ostoja.online', '{}'], ['ostoja.game', 'x']]) { const r = hello({ [key]: value }); assert.notEqual(r.a.st.sheet, 'hello', key); r.a.end(); }
  const web = hello({}, false); assert.equal(web.a.st.sheet, null); web.a.end();
});

// ---- 121: the size of the numbers on the fields
test('121: a slider in the look settings, normal in the middle; the island gets the size and it is kept', () => {
  const real = OstojaView.create, got = []; OstojaView.create = () => ({ ...real(), set: m => got.push(m.nums) });
  try {
    const store = memory(), p = table(3, { store }); assert.equal(got.at(-1), 1); p.st.sheet = 'settings'; p.st.tab = 'wyglad'; assert.match(p.html(), /<b class="sv">Zwykły<\/b><span class="sld mid" style="--v:5">[^]*?data-range="look\.nums"/);
    const sv = { textContent: '' }, bar = { style: { setProperty() {} }, parentNode: { querySelector: () => sv } }; p.el.on.input({ target: { dataset: { range: 'look.nums' }, value: '10', parentNode: bar, classList: { contains: () => false } } });
    assert.equal(sv.textContent, '150%'); assert.equal(JSON.parse(store.getItem('ostoja.settings'))['look.nums'], 10);
    const q = table(3, { store }); assert.equal(got.at(-1), 1.5); assert.deepEqual([...p.faults, ...q.faults], []); p.end(); q.end();
  } finally { OstojaView.create = real; }
});

// ---- 122: the card in the list of things to build is no taller than the other pictures there
test('122: the development card keeps to its row: its picture as high as the others, its two words tight enough for two lines', () => {
  const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8'), num = re => +re.exec(css)[1];
  const tall = num(/\.li>i\.nar\.p-tb-lupek\{width:(\d+)px/) * 512 / 330, others = num(/\.ost \.li>img\{height:(\d+)px/), row = num(/\.ost \.li\{[^}]*height:calc\((\d+)px\*var\(--tx,1\)\)/);
  assert.ok(tall <= others + 1, `${tall} against ${others}`); assert.equal(num(/\.li>i\.nar\.p-tb-lupek\{width:(\d+)px;margin:0 [\d.]+px/) + 2 * num(/\.li>i\.nar\.p-tb-lupek\{width:\d+px;margin:0 ([\d.]+)px/), num(/\.ost \.li>i\{width:(\d+)px/), 'the name starts where the others start');
  assert.ok(2 * num(/\.li p\.dev\{line-height:\.92;font-size:calc\(([\d.]+)px/) * .92 <= row);
});
