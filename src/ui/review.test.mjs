// Faults a reviewer and a tester found in round 21 of the app (numbered as in their list). Each test fails with the fault and passes without it.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains(t) { return t === this; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), sleep = ms => new Promise(ok => real(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { ...a, a, el, store, faults, row: kids[1], hud: kids[2], page: kids[3], fx: kids[4], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
  return p;
}
// The pauses of the bots pass at once; waiting for a person (HOLD, 20 s) still waits.
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 5000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const settle = async (ok = () => false, n = 80) => { for (let i = 0; i < n && !ok(); i++) await wait(); };
const bot = (give, get) => (v, level) => ({ type: 'offer', player: v.me, to: [v.turn], give, get });      // a bot that only ever proposes one trade to whoever is on turn
const dock = p => /<div class="dock[\s\S]*/.exec(p.hud.innerHTML)[0], off = (p, a) => new RegExp(`class="[^"]*\\boff\\b[^"]*" data-a="${a}"`).test(dock(p));

test('1: giving up and the end screen count awards and cards, not houses alone', () => {
  const p = table({ more: { awards: { droga: 2, rycerze: null, porty: 2 } } }), g = p.st.game, points = g.hands.map((_, t) => R.points(g.s, t)); assert.ok(points[2] > points[0], 'the awards count');
  p.tap('sheet:pause'); p.tap('sheet:giveup'); p.tap('lose'); assert.equal(p.st.screen, 'result'); assert.equal(p.st.winner, 2); assert.deepEqual(g.s.over.points, points);
  const html = p.html(); assert.match(html, new RegExp(`Borys</b><small>${points[2]} punkt`)); assert.doesNotMatch(html, /class="won"/, 'only the points, as Adam wants it');
  g.s = { ...g.s, over: { reason: 'cel', winner: 1, best: [1], points: [3, 9, 1] } }; p.st.winner = 1; const end = p.html(); assert.match(end, /<small>9 punktów|class="big">9 punktów/); assert.ok(end.indexOf('3 punkty') < end.indexOf('1 punkt<'), 'the order follows the points'); assert.deepEqual(p.faults, []); p.end();
});

test('2: a new game begun while a bot of the old one still moves goes on by itself', async () => quick(async () => {
  const p = table({ more: { phase: 'roll', turn: 1, dice: null } }); p.run();      // waits before the bot's move
  p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'roll', turn: 1, dice: null };
  await settle(() => g.s.phase !== 'roll' || g.s.turn !== 1); assert.ok(g.s.phase !== 'roll' || g.s.turn !== 1, 'the bot of the new game has moved'); assert.deepEqual(p.faults, []); p.end();
}));
test('2: an online game begun while an offline one still has bots moving: my first village is lit', async () => quick(async () => {
  const c = { state: { status: 'off', room: null, view: null }, saved: () => null, close() {}, wake() {}, leave: async () => ({}), join: async () => ({ ok: true }), connect(on) { c.on = on; return c; }, push(what, more) { Object.assign(c.state, more); c.on(c.state, what); } };
  const p = mount({ connect: c.connect, store: memory({ 'ostoja.name': 'Ola' }) }); Object.assign(p.st.set, { size: 'srednia', seats: [{ me: 1 }, { bot: 1 }, { bot: 1 }] }); p.begin(false);
  const old = p.st.game; old.s = { ...old.s, phase: 'roll', turn: 1, dice: null }; p.run(); p.DO.leave(); p.st.inside = false; p.DO.enter(); await wait();
  const map = OstojaMap.make({ size: 'srednia', seed: 5 }), s = R.create({ map, players: 3, seed: 3 }), me = s.turn, room = { phase: 'game', host: 1, set: {}, people: [{ id: 1, name: 'Ola' }], seats: [{ who: 1, name: 'Ola', here: true }, { bot: 1, name: 'Jagna' }, { bot: 1, name: 'Borys' }] };
  c.push('room', { status: 'playing', me: 1, room }); c.push('view', { view: R.view(s, me) }); await settle(() => p.st.game.mode);
  assert.equal(p.st.screen, 'game'); assert.ok(p.st.game.mode?.places.length, 'the places are lit'); assert.deepEqual(p.faults, []); p.end();
}));

test('3: behind the menu or the rules the bots do not play, and no window opens there', async () => quick(async () => {
  for (const away of [p => p.DO.leave(), p => p.DO.go('rules')]) {
    const p = table({ more: { phase: 'roll', turn: 1, dice: null } }), g = p.st.game, s = g.s; p.run(); away(p); p.draw(); await settle(); assert.equal(g.s, s, 'nothing moved'); assert.equal(p.st.sheet, null); assert.notEqual(p.st.screen, 'game');
    p.DO.back(); await settle(() => g.s !== s); assert.notEqual(g.s, s, 'it goes on after coming back'); assert.deepEqual(p.faults, []); p.end();
    const q = table({ hands: [{ las: 3 }, { owce: 3 }], more: { turn: 1 } }), h = q.st.game; h.s = R.apply(h.s, { type: 'offer', player: 1, to: [0], give: { owce: 1 }, get: { las: 1 } }); away(q); q.run(); await settle(); assert.equal(q.st.sheet, null, 'the offer waits'); q.DO.back(); assert.equal(q.st.sheet, 'offer'); q.end();
  }
}));

test('4: offline an offer lies over the open settings, and the settings are back after the answer', async () => quick(async () => {
  const p = table({ hands: [{ las: 3 }, { owce: 3 }], more: { turn: 1 } }), g = p.st.game; g.s = R.apply(g.s, { type: 'offer', player: 1, to: [0], give: { owce: 1 }, get: { las: 1 } }); p.DO.sheet('settings'); p.run(); await settle(); assert.equal(p.st.sheet, 'offer'); assert.equal(p.st.under?.sheet ?? p.st.under, 'settings');
  p.DO.refuse(g.s.offers[0].id); assert.equal(p.st.sheet, 'settings'); assert.deepEqual(p.faults, []); p.end();
}));

test('5: on a shared phone, out to the menu and back: the doors come first, no hand is in sight', async () => quick(async () => {
  const p = table({ people: 1, hands: [{ las: 4 }, { owce: 4 }] }), g = p.st.game; p.run(); if (p.st.sheet === 'cover') p.DO.openhand(); await settle(); assert.match(p.see(), /aria-label="drewno: 4"/);
  p.tap('sheet:pause'); p.tap('leave'); p.DO.back(); p.draw(); assert.equal(p.st.sheet, 'cover'); assert.equal(g.veil, true); assert.doesNotMatch(p.hud.innerHTML + p.page.innerHTML, /aria-label="drewno: 4"/); p.tap('openhand'); assert.match(p.see(), /aria-label="drewno: 4"/); assert.deepEqual(p.faults, []); p.end();
}));

test('6: a window is written only when it differs, never under a finger, and its list keeps the place', async () => {
  const on = {}, was = globalThis.addEventListener; globalThis.addEventListener = (k, f) => { on[k] = f; };
  try {
    const p = table({ more: { rolls: [16, 134, 266, 25] } }), g = p.st.game; let html = '', writes = 0, list = { scrollTop: 0 };
    Object.defineProperty(p.page, 'innerHTML', { get: () => html, set: v => { html = v; writes++; list = { scrollTop: 0 }; } }); p.page.querySelectorAll = s => s.startsWith('.roll') ? [list] : [];
    p.DO.sheet('stats'); p.draw(); writes = 0; p.draw(); p.draw(); assert.equal(writes, 0, 'nothing changed, nothing written');
    list.scrollTop = 120; g.s = { ...g.s, rolls: [...g.s.rolls, 35] }; p.draw(); assert.equal(writes, 1); assert.equal(list.scrollTop, 120, 'the list is where it was');
    p.el.on.pointerdown({ target: p.page }); g.s = { ...g.s, rolls: [...g.s.rolls, 45] }; p.draw(); assert.equal(writes, 1, 'held while the finger is down');
    on.pointercancel({ pointerType: 'touch' }); await sleep(200); assert.equal(writes, 1, 'a touch that scrolls is still down');
    on.touchend({}); await sleep(200); assert.equal(writes, 2, 'drawn when the finger is up'); assert.match(html, /Rzutów: 6\./); assert.deepEqual(p.faults, []); p.end();
  } finally { globalThis.addEventListener = was; }
});

test('7: each with each, offline: on my turn the bots propose too, once, after the dice', async () => quick(async () => {
  const choose = OstojaBots.choose;
  try {
    const p = table({ set: { trade: 'wszyscy' }, hands: [{ las: 3 }, { owce: 3 }, { owce: 3 }] }), g = p.st.game; OstojaBots.choose = bot({ owce: 1 }, { las: 1 }); p.run(); await settle(() => g.s.offers.length === 2); assert.deepEqual(g.s.offers.map(o => [o.from, o.to]), [[1, [0]], [2, [0]]]); assert.equal(p.st.sheet, 'offer');
    for (const id of g.s.offers.map(o => o.id)) p.DO.refuse(id); await settle(); p.run(); await settle(); assert.equal(g.s.made[1] + g.s.made[2], 2, 'not again this turn'); assert.deepEqual(p.faults, []); p.end();
    OstojaBots.choose = choose; const q = table({ hands: [{ las: 3 }, { owce: 3 }, { owce: 3 }] }); OstojaBots.choose = bot({ owce: 1 }, { las: 1 }); q.run(); await settle(() => q.st.game.s.offers.length === 2); assert.deepEqual(q.st.game.s.offers.map(o => o.to), [[0], [0]], 'where only the player on turn trades, that player is asked too'); q.end();
    OstojaBots.choose = choose; const n = table({ hands: [{ las: 3 }, { owce: 3 }, { owce: 3 }], store: memory({ 'ostoja.settings': JSON.stringify({ 'play.asks': false }) }) });
    OstojaBots.choose = bot({ owce: 1 }, { las: 1 }); n.run(); await settle(() => n.st.game.s.offers.length === 2);
    assert.deepEqual(n.st.game.s.offers.map(o => o.to), [[0], [0]], 'an old preference does not disable offers'); n.end();
  } finally { OstojaBots.choose = choose; }
}));

test('8: online two quick answers both go out; the same button twice goes once', async () => {
  const sent = [], c = { state: { status: 'off', room: null, view: null }, saved: () => null, close() {}, wake() {}, join: async () => ({ ok: true }), move: m => { sent.push(`${m.type} ${m.offer}`); return new Promise(() => {}); }, connect(on) { c.on = on; return c; }, push(what, more) { Object.assign(c.state, more); c.on(c.state, what); } };
  const p = mount({ connect: c.connect, store: memory({ 'ostoja.name': 'Ola' }) }); p.DO.enter(); await wait();
  const map = OstojaMap.make({ size: 'srednia', seed: 5 }); let s = R.create({ map, players: 3, seed: 3 }); s = { ...s, start: null, phase: 'main', turn: 0, dice: [3, 5], hands: s.hands.map(() => hand({ las: 3, owce: 3 })) };
  s = R.apply(s, { type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { owce: 1 } }); s = R.apply(s, { type: 'offer', player: 1, to: [0], give: { las: 1 }, get: { owce: 2 } });
  const room = { phase: 'game', host: 1, set: {}, people: [{ id: 1, name: 'Ola' }], seats: [{ who: 1, name: 'Ola', here: true }, { bot: 1, name: 'Jagna' }, { bot: 1, name: 'Borys' }] };
  c.push('room', { status: 'playing', me: 1, room }); c.push('view', { view: R.view(s, 0) }); const [a, b] = p.st.game.s.offers.map(o => o.id); p.DO.cancel(a); p.DO.refuse(b); p.DO.cancel(a);
  assert.deepEqual(sent, [`cancel ${a}`, `refuse ${b}`]); assert.deepEqual(p.faults, []); p.end();
});

test('9: a bot that throws does not stop the game; the fault is in the log', async () => quick(async () => {
  const choose = OstojaBots.choose;
  try { const p = table({ more: { phase: 'roll', turn: 1, dice: null } }), g = p.st.game; g.s = { ...g.s, on: { ...g.s.on, market: false } };      // a market day would rightly wait for me
    OstojaBots.choose = () => { throw new Error('a broken bot'); }; p.st.play.wait = false; p.run(); await settle(() => g.s.turn === 0, 300); assert.equal(g.s.turn, 0, 'both bots have had their turns'); assert.ok(p.faults.includes('bot: a broken bot')); p.end(); }
  finally { OstojaBots.choose = choose; }
}));

test('10: a report the server refuses with 400 is dropped, one it could not take is sent again', async () => {
  const log = OstojaErrors.create({ store: memory() }); for (let i = 0; i < 7; i++) log.report('app', new Error(`fault ${i}`));
  assert.equal(await log.flush(OstojaOnline.report('http://x', async () => ({ ok: false, status: 500 }))), 0); assert.equal(log.list().length, 7);
  let n = 0; assert.equal(await log.flush(OstojaOnline.report('http://x', async () => n++ ? { ok: true, status: 200 } : { ok: false, status: 400 })), 7); assert.equal(n, 2, 'the batches after the refused one are still sent'); assert.equal(log.list().length, 0);
});

test('11: the goods chosen for a seven are still chosen after a look into the menu', async () => quick(async () => {
  const p = table({ hands: [{ las: 9 }], more: { phase: 'discard', turn: 1, pending: [0] } }); p.run(); assert.equal(p.st.sheet, 'discard'); p.DO.mark('drop:las'); p.DO.sheet('pause'); p.draw(); p.tap('close'); await settle();
  assert.equal(p.st.sheet, 'discard'); assert.deepEqual(p.st.picks, { drop: { las: 1 } }); assert.deepEqual(p.faults, []); p.end();
}));

test('14: the stall opens with my offers when an answer to one of them waits', () => {
  const p = table({ hands: [{ las: 3 }, { zboze: 3 }] }), g = p.st.game; p.tap('sheet:trade'); assert.equal(p.st.trade.tab, 'gracze'); assert.doesNotMatch(p.html(), /Twoja oferta/); p.tap('close');
  p.play({ type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { zboze: 1 } }); p.play({ type: 'counter', player: 1, offer: g.s.offers[0].id, give: { zboze: 1 }, get: { las: 2 } });
  p.tap('sheet:trade'); assert.equal(p.st.trade.tab, 'gracze'); assert.match(p.html(), /Twoja oferta/); assert.deepEqual(p.faults, []); p.end();
});

test('15: the note in the stall goes with the next action, and after a while by itself', async () => {
  const yes = p => { const g = p.st.game; p.tap('sheet:trade'); p.tap('tab:gracze'); p.tap('plus:gracze:give:las'); p.tap('plus:gracze:get:zboze'); p.tap('swap'); const id = g.s.offers[0].id; p.play({ type: 'accept', player: 1, offer: id }); p.tap(`take:${id}:1`); assert.match(p.html(), /Jagna: dostajesz/); };
  const p = table({ hands: [{ las: 3 }, { zboze: 3 }] }); yes(p); p.tap('plus:gracze:give:las'); assert.doesNotMatch(p.html(), /Jagna: dostajesz/); assert.deepEqual(p.faults, []); p.end();
  await quick(async () => { const q = table({ hands: [{ las: 3 }, { zboze: 3 }] }); yes(q); await settle(); assert.doesNotMatch(q.html(), /Jagna: dostajesz/); q.end(); });
});

test('16: while the dice are in the air the turn cannot be ended, nothing traded, built or played; at once when they land', async () => {
  let land; const stubs = { OstojaDice: { roll: () => ({ shown: new Promise(ok => { land = ok; }), gone: Promise.resolve(), stop() {} }) }, requestAnimationFrame: () => 0 }; Object.assign(globalThis, stubs);
  try {
    const p = table({ more: { phase: 'roll', turn: 0, dice: null } }), g = p.st.game; p.DO.roll(); p.draw(); assert.ok(g.air, 'in the air');
    p.DO.sheet('tales'); assert.equal(p.st.sheet, null); assert.match(p.see(), /Kości jeszcze się toczą/); p.DO.sheet('build'); assert.equal(p.st.sheet, 'build'); assert.doesNotMatch(p.see(), /data-a="(aim|cant|buy)/, 'only to look at the costs'); p.DO.close(); p.draw();
    p.DO.sheet('trade'); assert.equal(p.st.sheet, null); assert.doesNotMatch(dock(p), /data-a="end"(?![^>]*)|class="[^"]*\bturnend\b(?![^"]*off)[^"]*" data-a="end"/);
    land(); await wait(); await wait(); assert.equal(g.air, null); assert.ok(!off(p, 'sheet:build')); p.DO.sheet('build'); assert.equal(p.st.sheet, 'build'); assert.deepEqual(p.faults, []); p.end();
    globalThis.matchMedia = () => ({ matches: true }); const q = table({ more: { phase: 'roll', turn: 0, dice: null } }); q.DO.roll(); q.draw(); assert.ok(!q.st.game.air, 'with reduced motion nothing is locked'); assert.ok(!off(q, 'sheet:build')); q.end();
  } finally { delete globalThis.OstojaDice; delete globalThis.requestAnimationFrame; delete globalThis.matchMedia; }
});

test('17: after Drogowcy the task is on the screen at once, over whatever was just said', () => {
  const p = table({ hands: [{ las: 1 }] }), g = p.st.game; g.s = { ...g.s, tales: g.s.tales.map((t, i) => i ? t : { drogowcy: 1 }) }; g.say = 'Jagna buduje drogę';
  p.tap('sheet:tales'); p.tap('tale:drogowcy'); p.tap('tell:drogowcy'); assert.match(p.see(), /class="say aim"><p>Drogowcy: droga 1 z 2<\/p>/); assert.deepEqual(p.faults, []); p.end();
});
