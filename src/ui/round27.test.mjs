// Round 27, the look through the whole game: faults found by playing it, and small comforts. Each test fails without its fix.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import { readFileSync } from 'node:fs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const classes = () => { const s = new Set(); return { s, add: c => s.add(c), remove: c => s.delete(c), toggle(c, on) { on ? s.add(c) : s.delete(c); } }; };
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: classes(), on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js'); await import('../../phone/web/back.js');
const R = OstojaRules, Back = OstojaPhoneBack, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), sleep = ms => new Promise(ok => real(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, ...more } = {}) {
  const el = node(), kids = Array.from({ length: 7 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, ...more, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { ...a, a, el, store, faults, hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML + kids[5].innerHTML + kids[6].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); },
    // the phone's Back button, with the arrow and the gear found on the page as it is drawn
    back() { a.draw(); return Back.press(a, { querySelector: s => /Wstecz/.test(s) ? (/data-a="([^"]*)" aria-label="Wstecz"/.exec(kids[3].innerHTML) || null) && { click: () => { const [k, ...v] = /data-a="([^"]*)" aria-label="Wstecz"/.exec(kids[3].innerHTML)[1].split(':'); a.DO[k](v.join(':')); a.draw(); } } : kids[3].innerHTML.includes(s.slice(1, -1)) ? {} : null }); } };
  return p;
}
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 3000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const settle = async (ok = () => false, n = 80) => { for (let i = 0; i < n && !ok(); i++) await wait(); };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
// An online room without a server: `push` is what would come from it.
const relay = () => { const c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, calls: [], saved: () => null, close() {}, wake() {} }; for (const k of ['host', 'join', 'resume', 'name', 'move', 'seat', 'seats', 'set', 'start', 'again', 'leave']) c[k] = async (...a) => { c.calls.push(k); return { ok: true }; }; c.push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; c.connect = on => { c.on = on; return c; }; return c; };
const ROOM = { phase: 'lobby', host: 1, set: { size: 'duza', shape: 'losowa', deal: 'losowy', trade: 'tura', seed: 5, tales: true, awards: true, market: true }, people: [{ id: 1, name: 'Ola' }], seats: [{ who: 1, name: 'Ola', here: true }, {}, {}, {}] };

test('the settings are still there after the app was closed; a damaged or foreign value is left out', () => {
  const p = mount(), q0 = p.store; for (const x of ['look.text=10', 'look.mark=glaz', 'look.line=mocne', 'look.time=noc', 'look.speed=szybko', 'look.ports=zawsze', 'sound.all=false', 'play.confirm=false', 'play.pace=bardzo', 'play.turns=false', 'play.spots=false', 'play.notice=dlugo']) p.DO.set(x);
  p.el.on.input({ target: { dataset: { range: 'sound.music' }, value: '9', classList: { contains: () => false }, parentNode: { style: { setProperty() {} } } } }); p.end();
  const q = mount({ store: q0 }); assert.deepEqual([q.st.look.text, q.st.look.mark, q.st.look.line, q.st.look.time, q.st.look.speed, q.st.look.ports], [10, 'glaz', 'mocne', 'noc', 'szybko', 'zawsze']); assert.deepEqual(q.st.sound, { all: false, music: 9, ui: 7, fx: 7, tick: true }); assert.deepEqual(q.st.play, { confirm: false, turns: false, spots: false, pace: 'bardzo', hints: true, wait: true, pass: false, visit: true, pauseBots: false, list: 'srednio', notice: 'dlugo' }); q.end();q.end();
  const w = mount({ store: memory({ 'ostoja.settings': '{"look.text":"ogromny","sound.music":99,"play.pace":"tak","look.mark":"plyta"}' }) }); assert.deepEqual([w.st.look.text, w.st.sound.music, w.st.play.pace, w.st.look.mark], [5, 4, 'spokojne', 'plyta']); assert.deepEqual(w.faults, []); w.end(); const o = mount({ store: memory({ 'ostoja.settings': '{"sound.fx":2}' }) }); assert.deepEqual([o.st.sound.ui, o.st.sound.fx], [2, 2], 'the one slider of before counts for both'); o.end();
  const b = mount({ store: memory({ 'ostoja.settings': '{{' }) }); assert.equal(b.st.look.text, 5); b.end(); assert.equal(mount({ store: q0, look: { text: 'duzy' } }).st.look.text, 7, 'what the page asks for goes first');
});

test('the new-game screen starts with what was played last', () => {
  const p = mount(); p.DO.go('setup'); p.DO.toroom(); p.DO.unseat(3); p.DO.seat('1=2'); p.DO.seat('2=open'); p.DO.nameseat('2'); p.st.nick = 'Zosia'; p.DO.named(); p.DO.size('ogromna'); p.DO.set('set.shape=zatoka'); p.DO.set('set.tales=false'); p.DO.start(); p.end();
  p.store.removeItem(OstojaSave.KEY); const q = mount({ store: p.store }); q.DO.go('setup'); const s = q.st.set; assert.deepEqual([s.size, s.shape, s.tales, s.awards], ['ogromna', 'zatoka', false, true]); assert.deepEqual(s.seats, [{ me: 1 }, { bot: 2 }, { open: 1, local: 1, name: 'Zosia' }]); q.end();
  const w = mount({ store: memory({ 'ostoja.setup': '{"size":"mini","seats":[{"me":1},{"bot":7}]}' }) }); assert.equal(w.st.set.size, 'duza'); assert.equal(w.st.set.seats.length, 4); assert.deepEqual(w.faults, []); w.end();
});

test('a new game over an unfinished one asks nothing: both wait in the menu', () => {
  const p = table(), old = p.st.game; p.DO.leave(); p.tap('go:saves'); p.tap('go:setup'); p.tap('toroom'); p.tap('start'); assert.notEqual(p.st.game, old); assert.equal(p.st.screen, 'game'); assert.equal(p.st.sheet, null); assert.deepEqual(OstojaSave.KEYS.map(k => !!p.store.getItem(k)), [true, true, ...Array(8).fill(false)]); assert.deepEqual(p.faults, []); p.end();
});

test('687: menu and saves wait for no art, and a resumed board uses only the current request', async () => {
  const prior = table(), store = prior.store;
  prior.DO.leave();
  prior.end();
  const loads = [];
  const p = mount({ store, loadArt: (map, hues, sky, signal) =>
    new Promise(ready => loads.push({ map, hues, sky, signal, ready })) });
  try {
    await wait();
    assert.equal(loads.length, 0);
    p.tap('go:saves');
    await wait();
    assert.equal(loads.length, 0);
    const key = p.st.game.key;
    p.tap(`load:${key}`);
    await wait();
    assert.equal(loads.length, 1);
    assert.ok(loads[0].map.cells.length);
    assert.equal(loads[0].sky, true);
    assert.match(p.hud.innerHTML, /class="map-loading"/);
    assert.equal(p.a.V, undefined);

    p.DO.leave();
    p.draw();
    assert.ok(loads[0].signal.aborted);
    loads[0].ready();
    await wait();
    assert.equal(p.a.V, undefined);

    if (p.st.screen !== 'saves') p.tap('go:saves');
    p.tap(`load:${key}`);
    await wait();
    assert.equal(loads.length, 2);
    loads[1].ready();
    await settle(() => p.a.V);
    assert.ok(p.a.V);
    assert.doesNotMatch(p.hud.innerHTML, /class="map-loading"/);
    assert.deepEqual(p.faults, []);
  } finally { p.end(); }
});

test('what a roll gave me keeps its own line while the bots go on', async () => {
  const p = table({ more: { phase: 'roll', turn: 1, dice: null } }), g = p.st.game, cell = g.map.cells.find(c => c.t !== 'pust' && c.n);
  const [corner] = [...R.board(g.s.map).g.corners.values()].filter(c => c.cells.includes(cell)); g.s = { ...g.s, map: OstojaMoves.build(g.s.map, 0, 'wies', corner) };
  let s; for (let rng = 1; ; rng++) { s = R.apply({ ...g.s, rng }, { type: 'roll', player: 1 }); if (s.dice[0] + s.dice[1] === cell.n) { g.s = { ...g.s, rng }; break; } }
  p.play({ type: 'roll', player: 1 }); assert.match(p.see(), /class="deals"><div class="dl(?: lots)?">.*?<b class="nm_">Ty<\/b>/, 'who got what, me first'); g.s = { ...g.s, phase: 'main' }; const rows = () => [...p.see().matchAll(/<div class="(ev[^"]*)" role="img" aria-label="(.*?)"/g)].map(m => [m[1], m[2]]); let l;
  g.s = { ...g.s, hands: g.s.hands.map((h, i) => i === 1 ? hand({ gory: 9 }) : h) }; p.play({ type: 'offer', player: 1, to: [2], give: { gory: 1 }, get: { las: 1 } }); p.play({ type: 'refuse', player: 2, offer: g.s.offers[0].id }); g.s = { ...g.s, hands: g.s.hands.map((h, i) => i === 1 ? hand({ las: 1, glina: 1 }) : h) }; p.play({ type: 'build', player: 1, kind: 'droga', place: R.places(g.s, 1, 'droga')[0].id }); g.say = 'Jagna: droga';
  assert.match(p.see(), /<p>Jagna: droga<\/p>/); assert.match(p.see(), /class="deals"><div class="dl(?: lots)?">.*?<b class="nm_">Ty<\/b>/, 'still there after what came next'); g.cards[0].at = 0; p.tap('next'); assert.doesNotMatch(p.see(), /class="dl/); l = rows(); assert.match(l.at(-1)[1], /drog/); assert.ok(l.length <= 3); assert.deepEqual(p.faults, []); p.end();
});
test('the flying cards pass behind the words: the layer is low while they fly, and the words lie above it', () => {
  const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8'), z = sel => +new RegExp(`${sel.replace(/\./g, '\\.')}\\{[^}]*z-index:(\\d)`).exec(css)?.[1];
  assert.ok(z('.ost .fx.low') < z('.ost .say'), 'low is under the words'); assert.ok(z('.ost .fx') >= z('.ost .say')); assert.doesNotMatch(css, /\.ost \.hud[^{]*\{[^}]*(z-index|isolation)/, 'the words are not shut in the layer of the hand');
  const keep = [globalThis.document, globalThis.requestAnimationFrame]; globalThis.document = { createElement: () => ({ ...node(), animate: () => ({ cancel() {} }), append() {} }) }; globalThis.requestAnimationFrame = () => 0;
  try { const layer = node(); let landed = 0; OstojaFx.harvest(layer, { cards: [{ key: 'a', good: 'las', team: 'r', player: 0, n: 1, from: { x: 1, y: 1 } }], hexes: [], goal: () => ({ x: 0, y: 0, k: 1 }), land: () => landed++ }); assert.ok(layer.classList.s.has('low')); OstojaFx.stop(layer); assert.ok(!layer.classList.s.has('low')); assert.equal(landed, 1); }
  finally { [globalThis.document, globalThis.requestAnimationFrame] = keep; }
});

test('the last building is seen standing before the end screen; coming back from elsewhere shows the end', async () => quick(async () => {
  const can = OstojaFx.can; OstojaFx.can = () => true;
  try {
    const win = () => { const p = table(); const g = p.st.game; g.s = { ...g.s, target: 1, hands: g.s.hands.map(() => hand({ gory: 9, zboze: 9 })) }; const c = R.places({ ...g.s, phase: 'start', start: { step: 0, from: null } }, 0, 'wies')[0]; g.s = { ...g.s, map: OstojaMoves.build(g.s.map, 0, 'wies', c) }; p.play({ type: 'build', player: 0, kind: 'miasto', place: c.id }); return p; };
    const p = win(); assert.ok(p.st.game.s.over); assert.equal(p.st.screen, 'game', 'not at once'); assert.doesNotMatch(p.see(), /class="[^"]*endt" data-a="end"/, 'nothing can be done any more'); p.DO.lose(); assert.equal(p.st.game.s.over.reason, 'cel'); await settle(() => p.st.screen === 'result'); assert.equal(p.st.screen, 'result'); assert.equal(p.st.winner, 0); assert.deepEqual(p.faults, []); p.end();
    const q = win(); q.DO.leave(); await settle(); assert.equal(q.st.screen, 'menu'); q.DO.back(); assert.equal(q.st.screen, 'result'); assert.deepEqual(q.faults, []); q.end();
  } finally { OstojaFx.can = can; }
}));

test('a buzz when the turn comes to me, as the switch says', () => {
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), hums = []; Object.defineProperty(globalThis, 'navigator', { value: { language: 'pl', vibrate: n => hums.push(n) }, configurable: true });
  try {
    const p = table({ seats: 2, more: { turn: 1 } }); p.play({ type: 'end', player: 1 }); assert.equal(hums.length, 0, 'the first move after opening the app is no news'); p.st.game.s = { ...p.st.game.s, phase: 'main' }; p.play({ type: 'end', player: 0 }); p.st.game.s = { ...p.st.game.s, phase: 'main' }; p.play({ type: 'end', player: 1 }); assert.equal(hums.length, 1);
    p.DO.set('play.turns=false'); for (const player of [0, 1]) { p.st.game.s = { ...p.st.game.s, phase: 'main' }; p.play({ type: 'end', player }); } assert.equal(hums.length, 1, 'switched off'); assert.deepEqual(p.faults, []); p.end();
  } finally { Object.defineProperty(globalThis, 'navigator', nav); }
});

test('the rules in the waiting room say for how many players the points are', () => {
  const c = relay(), p = mount({ connect: c.connect }); p.DO.go('online'); p.draw(); c.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, host: true, room: ROOM }); p.st.sheet = 'terms'; assert.match(p.html(), new RegExp(`${R.target('duza', 2)} przy 2 graczach`));
  c.push('room', { room: { ...ROOM, seats: [ROOM.seats[0], { bot: 1, name: 'Jagna' }, { bot: 1, name: 'Borys' }, {}] } }); assert.match(p.html(), new RegExp(`${R.target('duza', 3)} przy 3 graczach`)); assert.deepEqual(p.faults, []); p.end();
});

test('leaving a room after the game is asked, by the button and by Back', () => {
  const c = relay(), p = mount({ connect: c.connect, store: memory({ 'ostoja.name': 'Ola' }) }), map = OstojaMap.make({ size: 'srednia', seed: 5 }), s = R.create({ map, players: 2, seed: 3 }), room = { ...ROOM, phase: 'over', people: [{ id: 1, name: 'Ola' }, { id: 2, name: 'Kuba' }], seats: [{ who: 1, name: 'Ola', here: true }, { who: 2, name: 'Kuba', here: true }] };
  c.push('room', { status: 'playing', me: 1, room, host: true }); c.push('view', { view: { ...R.view(s, 0), over: { reason: 'cel', winner: 0, best: [0], points: [9, 3] } } }); assert.equal(p.st.screen, 'result');
  p.tap('home'); assert.ok(!c.calls.includes('leave')); assert.match(p.html(), /Wyjść z pokoju\?/); p.tap('close'); assert.equal(p.st.sheet, null); assert.equal(p.back(), true); assert.equal(p.st.sheet, 'quit'); assert.equal(p.back(), true); assert.equal(p.st.sheet, null); p.tap('home'); p.tap('quit'); assert.ok(c.calls.includes('leave')); assert.deepEqual(p.faults, []); p.end();
});

test('Back on the phone goes one window back, and never past the doors of a shared phone', async () => quick(async () => {
  const p = table({ people: 1, more: { tales: [{ danina: 1 }, {}, {}] } }); p.run(); await settle(); if (p.st.sheet === 'cover') p.tap('openhand');
  p.DO.sheet('tales'); p.tap('tale:danina'); p.back(); assert.equal(p.st.sheet, 'tales'); p.back(); assert.equal(p.st.sheet, null); p.tap('sheet:pause'); p.tap('sheet:stats'); p.back(); assert.equal(p.st.sheet, 'pause'); p.back(); assert.equal(p.st.sheet, null);
  p.play({ type: 'end', player: 0 }); p.run(); await settle(() => p.st.sheet === 'cover'); assert.equal(p.st.sheet, 'cover'); p.back(); assert.equal(p.st.sheet, 'pause'); p.back(); assert.equal(p.st.sheet, 'cover', 'the doors are shut again'); assert.equal(p.st.game.veil, true); p.DO.leave(); assert.equal(p.back(), false); assert.deepEqual(p.faults, []); p.end();
  const q = mount({ store: memory({ 'ostoja.stats': '{"rolls":[35],"names":["Ty"]}' }) }); q.tap('sheet:mgear'); q.tap('sheet:settings'); q.back(); assert.equal(q.st.sheet, 'mgear'); q.back(); assert.equal(q.st.sheet, null); assert.equal(q.back(), false); q.end();
}));

test('"Wielkość tekstu" reaches the main menu, the new game, the waiting room and the end', () => {
  const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8'), rule = /\.ost :is\(([^)]*)\)\{--tx:var\(--ts,1\)\}\.ost :is\(([^)]*)\)\{--tx:var\(--tq\)\}/.exec(css); for (const c of ['.stk', '.setup', '.room', '.wn', '.hd']) assert.ok(rule[2].split(',').includes(c), c);
  for (const sel of ['.ost .v1 .rest', '.ost .won>b', '.ost .v3 .rest', '.ost .v3 .big', '.ost .v5 .rest', '.ost .v5 .big']) assert.match(new RegExp(`${sel.replace(/\./g, '\\.')}\\{[^}]*font:([^;}]*)`).exec(css)[1], /--tx/, sel);
});

test('only a field somebody types in is focused again after a redraw: a switch or a slider of the update panel has the focus too', () => {
  assert.match(readFileSync(new URL('./app.js', import.meta.url), 'utf8'), /typing = f\?\.tagName === 'INPUT' && f\.type === 'text'/);
});
