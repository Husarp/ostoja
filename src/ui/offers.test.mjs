// Tickets of round 79, trade: whose swap is whose business, offers on top of every window, a market day one can walk away from, the bar. Through the app's own buttons: alone against bots, on one phone, and two phones in a real room.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import { letIn, addBots } from './let-in.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import './harvest.js'; import './points.js'; import './player.js'; import './crib.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };      // where a house would stand: the drawing is not tested here
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), sleep = ms => new Promise(ok => real(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(e), step() {} } });
  const p = { ...a, a, el, store, faults, row: kids[1], hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
  return p;
}
// The pauses of the bots pass at once; waiting for a person (HOLD, 20 s) still waits.
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 5000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
// A game in the middle of my turn (or whatever `more` says), against bots. hands: by seat.
function table({ seats = 4, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const settle = async (p, ok = () => false, n = 60) => { for (let i = 0; i < n && !ok(); i++) await wait(); };

const until = async (f, why, ms = 8000) => { for (const end = Date.now() + ms; !f();) { assert.ok(Date.now() < end, `never: ${why}`); await sleep(2); } };
const FAST = { ping: 5000, silent: 20_000, answer: 3000, wake: 500, retry: [5, 10] };
async function pair() {
  const relay = OstojaRelay.create({ delay: 0, times: { pause: 1, show: 1, offer: 20_000, frames: 1e9 } });
  const phone = name => { const store = memory({ 'ostoja.name': name }); return mount({ store, connect: onchange => OstojaOnline.create({ url: 'http://page', store, onchange, Socket: relay.Socket, fetch: relay.fetch, times: FAST }) }); };
  const a = phone('Ola'), b = phone('Aleksandrowiczka'); a.tap('go:online'); a.tap('newroom'); a.st.set.size = 'srednia'; a.draw(); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room opens');
  const code = /<b>(\w{6})<\/b>/.exec(a.page.innerHTML)[1]; b.tap('go:online'); b.tap('tojoin'); b.st.code = code; b.tap('enter'); await letIn(a); await until(() => b.st.screen === 'lobby' && /Aleksandro/.test(a.html()), 'the guest is in'); await addBots(a, 2); a.tap('launch'); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the game starts');
  const room = () => [...relay.rooms.values()][0].room;
  // the server's table set up for the test; both phones then connect again and see it
  const set = async f => { const e = room().data; e.state = { ...e.state, ...f(e.state) }; room().dirty = true; const was = [a.st.game.s, b.st.game.s]; relay.cut(); await until(() => a.st.game.s !== was[0] && b.st.game.s !== was[1], 'the new table arrives'); };
  return { relay, a, b, room, set };
}

const say = (s, move) => ({ ...R.apply(s, move) }), row = (p, a) => new RegExp(`class="b[^"]*"[^>]*data-a="${a}"|data-a="${a}"[^>]*>`).exec(p.hud.innerHTML)?.[0] || p.hud.innerHTML.match(new RegExp(`<button[^>]*data-a="${a}"[^>]*>`))?.[0], cls = (p, a) => { p.see(); return p.hud.innerHTML.match(new RegExp(`<button type="button" class="([^"]*)" data-a="${a}"`))?.[1].split(' ') || []; };
// Somebody makes me an offer. The bots are kept from thinking: the state is only laid there, and the game looks at it.
const offered = (p, from, more = {}) => { const g = p.st.game, id = g.s.nextOffer; g.s = { ...g.s, nextOffer: id + 1, offers: [...g.s.offers.filter(o => o.from !== from), { id, from, to: [0], give: { las: 1 }, get: { glina: 1 }, answers: {}, ...more }] }; return id; };
const withdrawn = (p, id) => { const g = p.st.game; g.s = { ...g.s, offers: g.s.offers.filter(o => o.id !== id) }; };

// ---- 299, 300: who hears of what
test('299: what a bot swaps with the bank or on a market day is nowhere on my screen: no line, no row, not in the last moves; my own is', async () => quick(async () => {
  const p = table({ seats: 3, hands: [{ glina: 8 }, { las: 4 }, { gory: 1 }], more: { turn: 0 } }), g = p.st.game; g.log = [];
  g.s = { ...g.s, turn: 1 }; p.play({ type: 'bank', player: 1, give: 'las', get: 'owce' }); assert.deepEqual([g.feed || [], g.say], [[], '']); assert.doesNotMatch(p.see(), /w banku/); g.s = { ...g.s, turn: 0 }; p.play({ type: 'bank', player: 0, give: 'glina', get: 'zboze' });
  p.DO.sheet('moves'); let w = p.html(); assert.match(w, /Wymieniasz w banku 4/); assert.equal((w.match(/<li>/g) || []).length, 1); p.DO.close();
  g.s = { ...g.s, phase: 'market', pending: [1, 0], rolls: [34] }; p.play({ type: 'market', player: 1, give: { owce: 1 }, get: { las: 1 } }); assert.doesNotMatch(p.see(), /na targu/); p.DO.sheet('moves'); w = p.html(); assert.deepEqual(w.match(/[^"]*(w banku|na targu)[^"]*/g)?.length, 1, String(w.match(/[^"]*(w banku|na targu)[^"]*/g))); assert.equal(g.log.filter(e => ['bank', 'market'].includes(e.type)).length, 3, 'the phone itself keeps all of it, for whoever holds it'); assert.deepEqual(p.faults, []); p.a.end();
}));
for (const visible of [false, true]) test(`300: two others swap: ${visible ? 'with the switch everybody sees the goods' : 'I hear that they did, not what'}`, () => {
  const p = table({ seats: 3, hands: [{}, { las: 1 }, { gory: 1 }], more: { turn: 1, visible } }), g = p.st.game; g.log = [];
  g.s = say(say(g.s, { type: 'offer', player: 1, to: [2], give: { las: 1 }, get: { gory: 1 } }), { type: 'accept', player: 2, offer: g.s.nextOffer }); p.play({ type: 'take', player: 1, offer: g.s.offers[0].id, from: 2 });
  assert.match(p.see(), /class="evs moves-frame moves-parchment"[^]*class="exchange"[^]*class="sw_"/);
  p.st.sheet = 'moves'; const w = p.html(); assert.match(w, visible ? /Jagna i Borys wymieniają się: / : /Jagna i Borys wymieniają się surowcami/); const rows = w.slice(w.indexOf('class="chronicle-turn"')); assert[visible ? 'match' : 'doesNotMatch'](rows, /p-g-(las|gory)/); assert[visible ? 'match' : 'doesNotMatch'](g.feed.map(x => x.html + x.label).join(), /p-g-|1 × /); assert.deepEqual(p.faults, []); p.a.end();
});
test('299: one phone for several: the next one to hold it reads nothing of the swap before', async () => {
  const p = table({ seats: 3, people: 1, hands: [{ las: 4 }, { gory: 2 }, {}] }), g = p.st.game; g.veil = false; g.log = []; p.draw(); p.play({ type: 'bank', player: 0, give: 'las', get: 'owce' }); assert.deepEqual(g.feed, []);
  p.DO.sheet('moves'); assert.match(p.html(), /w banku/); p.DO.close(); g.veil = true; p.st.sheet = 'moves'; assert.doesNotMatch(p.html(), /w banku/); g.cover = 1; p.DO.openhand(); p.st.sheet = 'moves'; assert.doesNotMatch(p.html(), /w banku/); assert.deepEqual(p.faults, []); p.a.end();
});
test('300: the switch stands in the setup of a game, off at first, is kept, and is told in the waiting room', () => {
  const store = memory(), p = mount({ store }); p.DO.go('setup'); assert.match(p.html(), /data-a="set:set.visible=true"/); assert.match(p.html(), /Wymiany widoczne dla wszystkich/); p.tap('set:set.visible=true'); p.DO.start(); assert.equal(p.st.game.s.visible, true); assert.equal(mount({ store }).st.set.visible, true); p.a.end();
});

// ---- 301, 302: offers on top
const OPEN = { trade: p => { p.DO.sheet('trade'); p.DO.tab('port'); p.DO.plus('port:give:glina'); }, stats: p => p.DO.sheet('stats'), moves: p => p.DO.sheet('moves'), pause: p => p.DO.sheet('pause'), settings: p => p.DO.sheet('settings'), build: p => p.DO.sheet('build'), tales: p => p.DO.sheet('tales'), tale: p => { p.DO.sheet('tales'); p.DO.tale('wozy'); p.DO.mark('take:las'); }, giveup: p => p.DO.sheet('giveup') };
for (const [name, open] of Object.entries(OPEN)) test(`301: ${name} is open and an offer comes: it lies on top, and after the answer the window is there as it was`, async () => quick(async () => {
  const p = table({ seats: 3, hands: [{ glina: 8 }, { las: 2 }, { las: 2 }], more: { tales: [{ wozy: 1 }, {}, {}] } }), g = p.st.game; g.asked = '1,0'; open(p); p.draw(); const was = JSON.stringify([p.st.sheet, p.st.trade, p.st.tale, p.st.picks]), html = p.html();
  g.asked = `${g.s.round},0`; const a = offered(p, 1), b = offered(p, 2); p.run(); p.draw(); assert.equal(p.st.sheet, 'offer'); assert.match(p.html(), /class="pn ofw/); assert.match(p.html(), /1 z 2/); if (name !== 'build') assert.ok(p.html().includes(html.slice(html.indexOf('<section'), html.indexOf('<section') + 200)), 'the window is still to be seen under it');
  p.tap(`refuse:${a}`); assert.equal(p.st.sheet, 'offer', 'the next one at once'); assert.ok(p.html().includes(`refuse:${b}`)); assert.ok(!p.html().includes(`refuse:${a}`)); p.tap(`refuse:${b}`); assert.equal(JSON.stringify([p.st.sheet, p.st.trade, p.st.tale, p.st.picks]), was); assert.equal(p.html(), html); assert.deepEqual(p.faults, []); p.a.end();
}));
test('301: an offer that is gone goes from the screen by itself, and the next one or the window under it is there', async () => quick(async () => {
  const p = table({ seats: 3, hands: [{ glina: 8 }, { las: 2 }, { las: 2 }] }), g = p.st.game; g.asked = `${g.s.round},0`; p.DO.sheet('trade'); const a = offered(p, 1), b = offered(p, 2); p.run(); withdrawn(p, a); p.run(); p.draw(); assert.equal(p.st.sheet, 'offer'); assert.ok(p.html().includes(`refuse:${b}`)); withdrawn(p, b); p.run(); assert.equal(p.st.sheet, 'trade'); assert.match(p.see(), /Tej oferty już nie ma/); p.a.end();
}));
test('302: while a place is being chosen the offer comes too, and the place stays chosen', async () => quick(async () => {
  const p = table({ seats: 3, hands: [{ las: 2, glina: 3 }, { las: 2 }, {}] }), g = p.st.game; g.asked = `${g.s.round},0`; p.aim('droga'); g.mode.at = g.mode.places[0]; const at = g.mode.at, a = offered(p, 1); p.run(); p.draw(); assert.equal(p.st.sheet, 'offer'); p.tap(`refuse:${a}`); assert.equal(p.st.sheet, null); assert.equal(g.mode.at, at); assert.match(p.see(), /data-a="put"/); p.a.end();
}));
test('302: whoever opens the costs while an offer lies there looks at the costs; it is back when they close. The trade window goes under it', async () => quick(async () => {
  const p = table({ seats: 3, hands: [{ glina: 3 }, { las: 2 }, {}] }), g = p.st.game; g.asked = `${g.s.round},0`; offered(p, 1); p.run(); p.draw(); p.DO.sheet('harvest'); p.run(); p.draw(); assert.equal(p.st.sheet, 'harvest'); p.tap('close'); assert.equal(p.st.sheet, 'offer'); p.tap('sheet:trade'); assert.deepEqual([p.st.sheet, p.st.under], ['offer', 'trade']); p.a.end();
}));
test('302: a finger that was just tapping does not answer an offer that has come under it', async () => {
  const p = table({ seats: 3, hands: [{ glina: 3 }, { las: 2 }, {}] }), g = p.st.game; g.asked = `${g.s.round},0`; const a = offered(p, 1); p.run(); p.draw();
  const b = { dataset: { a: `refuse:${a}` }, closest: q => q === '.ofw' || q === '[data-a]' ? b : null }, click = () => p.el.on.click({ stopPropagation() {}, target: b, timeStamp: 0 }); p.el.contains = () => true;
  click(); assert.equal(p.st.sheet, 'offer'); assert.deepEqual(g.s.offers[0].answers, {}); p.st.popped -= 600; click(); assert.equal(p.st.sheet, null); assert.ok(!g.s.offers[0]?.answers[0] || g.s.offers[0].answers[0] === 'nie'); assert.deepEqual(p.faults, []); p.a.end();
});
test('302: a bot on turn goes on waiting for my half made offer after I have answered its own', async () => quick(async () => {
  const p = table({ seats: 3, hands: [{ glina: 3 }, { las: 2 }, {}], more: { turn: 1 } }), g = p.st.game; g.asked = `${g.s.round},1`; p.DO.sheet('trade'); assert.equal(g.hold, true); const a = offered(p, 1); p.run(); p.draw(); p.tap(`reply:${a}`); p.tap('unreply'); p.tap(`refuse:${a}`); assert.equal(p.st.sheet, 'trade'); assert.equal(g.hold, true); p.tap('close'); assert.equal(g.hold, false); p.a.end();
}));
test('301: two phones, both in the trade window: each can answer the other, and both are back in their window', async () => {
  const { relay, a, b, set } = await pair();
  await set(() => ({ phase: 'main', turn: 0, tradeRule: 'wszyscy', dice: [3, 5], offers: [], pending: [], made: [0, 0, 0], hands: [hand({ las: 4 }), hand({ zboze: 4 }), hand({})] }));
  for (const p of [a, b]) { p.st.game.cards = []; if (p.st.sheet !== 'trade') p.tap('sheet:trade'); p.tap('tab:gracze'); }
  b.tap('plus:gracze:give:zboze'); a.tap('plus:gracze:give:las'); a.tap('plus:gracze:get:zboze'); a.tap('swap'); await until(() => b.st.sheet === 'offer', 'on top of the stall'); assert.equal(b.st.under, 'trade'); assert.match(b.html(), /class="pn stall"[\s\S]*class="pn ofw/);
  const x = b.st.game.s.offers.find(o => o.from === 0).id; b.tap(`accept:${x}`); assert.equal(b.st.sheet, 'trade'); assert.deepEqual(b.st.trade.gracze.give, { zboze: 1 }, 'what was marked is still marked'); await until(() => a.html().includes(`data-a="take:${x}:1"`), 'the yes'); assert.equal(b.st.sheet, 'trade', 'not asked again while the answer was on its way');
  b.tap('plus:gracze:get:las'); b.tap('swap'); await until(() => a.st.sheet === 'offer', 'the other way round'); const y = a.st.game.s.offers.find(o => o.from === 1).id; a.tap(`refuse:${y}`); assert.equal(a.st.sheet, 'trade'); await until(() => b.st.game.s.offers.find(o => o.id === y)?.answers[0] === 'nie', 'the no'); assert.deepEqual([...a.faults, ...b.faults], []); a.end(); b.end(); relay.end();
});

test('302: over my harvest, too: afterwards it is open again; and an offer closes the crib, not the window under it', async () => quick(async () => {
  const p = table({ seats: 3, hands: [{ glina: 3 }, { las: 2 }, {}] }), g = p.st.game; g.asked = `${g.s.round},0`; p.DO.sheet('harvest'); const a = offered(p, 1); p.run(); p.draw(); assert.deepEqual([p.st.sheet, p.st.under], ['offer', 'harvest']); assert.match(p.html(), /hvs[\s\S]*pn ofw/); p.tap(`refuse:${a}`); assert.equal(p.st.sheet, 'harvest'); p.tap('close');
  p.tap('sheet:trade'); p.tap('tab:gracze'); p.tap('plus:gracze:give:glina'); p.tap('crib:trade'); assert.match(p.html(), /class="pn crib/); const b = offered(p, 1); p.run(); await settle(p, () => p.st.sheet === 'offer'); p.draw(); assert.equal(p.st.sheet, 'offer'); assert.doesNotMatch(p.html(), /class="pn crib/); p.tap('crib:offer'); assert.match(p.html(), /class="pn crib/); p.tap('uncrib'); p.tap(`refuse:${b}`); assert.equal(p.st.sheet, 'trade'); assert.deepEqual(p.st.trade.gracze.give, { glina: 1 }); assert.deepEqual(p.faults, []); p.a.end();
}));

// ---- 313, 317, 318, 328
test('313: a window says one thing about each player: nobody agreed, or what somebody would rather give; and that I cannot pay for it', () => {
  const p = table({ seats: 3, hands: [{ las: 3 }, { owce: 2 }, { gory: 2 }] }), g = p.st.game; g.asked = `${g.s.round},0`; p.tap('sheet:trade'); p.play({ type: 'offer', player: 0, to: [1, 2], give: { las: 1 }, get: { glina: 1 } }); const id = g.s.offers[0].id, answer = (q, m) => { g.s = say(g.s, { player: q, offer: id, ...m }); }; answer(1, { type: 'refuse' });
  answer(2, { type: 'counter', give: { gory: 1 }, get: { las: 1 } }); let w = p.html(); assert.match(w, /woli dać/); assert.match(w, /Wybierz, z kim/); g.s = { ...g.s, offers: g.s.offers.map(o => ({ ...o, answers: { ...o.answers, 2: { give: { gory: 1 }, get: { las: 9 } } } })) }; w = p.html(); assert.match(w, /Na te wymiany brakuje ci surowców/); assert.doesNotMatch(w, /Wybierz, z kim/);
  p.play({ type: 'refuse', player: 2, offer: id });
  w = p.html();
  assert.equal(w.match(/Nikt się nie zgodził/g).length, 1);
  assert.match(w, /class="hn mine"[^]*class="deal"[^]*p-g-las[^]*p-g-glina/, 'the final answers keep the terms above them');
  assert.doesNotMatch(w.split('class="wl"')[1], /p-g-/, 'no goods beside a no');
  p.DO.close();
  assert.deepEqual(g.feed, [], 'refusals are not replayed on the board');
  assert.deepEqual(p.faults, []); p.a.end();
});
test('617: an authored offer keeps its terms even when the first draw follows every refusal', async () => quick(async () => {
  const p = table({ seats: 2, hands: [{ las: 3 }, {}] }), g = p.st.game;
  try {
    p.tap('sheet:trade');
    p.tap('plus:gracze:give:las');
    p.tap('plus:gracze:get:owce');
    p.DO.swap();
    await settle(p, () => g.s.offers[0]?.answers[1] === 'nie');
    assert.equal(g.s.offers[0].answers[1], 'nie');
    assert.match(p.page.innerHTML, /Nikt się nie zgodził[^]*class="deal"[^]*p-g-las[^]*p-g-owce/);
    p.tap('close');
    p.tap('sheet:trade');
    assert.match(p.html(), /plus:gracze:give:las/);
    assert.deepEqual(p.faults, []);
  } finally { p.a.end(); }
}));
test('617, 630: a refusal after closing Trade stays behind the dot, even after the turn ends', async () => quick(async () => {
  const p = table({ seats: 2, hands: [{ las: 3 }, {}] }), g = p.st.game;
  try {
    p.tap('sheet:trade');
    p.tap('plus:gracze:give:las');
    p.tap('plus:gracze:get:owce');
    p.tap('swap');
    p.tap('close');
    await settle(p, () => g.s.offers[0]?.answers[1] === 'nie');
    assert.equal(g.s.offers[0].answers[1], 'nie');
    assert.match(p.see(), /class="trade-dot"/);
    assert.deepEqual(g.feed, []);
    p.play({ type: 'end', player: 0 });
    assert.equal(g.s.offers.length, 0);
    assert.match(p.see(), /class="trade-dot"/);
    p.tap('sheet:trade');
    assert.match(p.html(), /Nikt się nie zgodził[^]*class="deal"[^]*p-g-las[^]*p-g-owce/);
    assert.doesNotMatch(p.see(), /class="trade-dot"/);
    assert.deepEqual(p.faults, []);
  } finally { p.a.end(); }
}));
test('617, 630: the dot opens an unread declined question and clears after viewing it', async () => quick(async () => {
  const p = table({ seats: 2, hands: [{ las: 3 }, {}] }), g = p.st.game;
  try {
    p.tap('sheet:trade');
    p.tap('tab:targ');
    p.tap('ask');
    p.tap('close');
    await settle(p, () => g.s.offers[0]?.answers[1] === 'nie');
    assert.equal(g.s.offers[0].answers[1], 'nie');
    assert.match(p.see(), /class="trade-dot"/);
    assert.deepEqual(g.feed, []);
    p.tap('sheet:trade');
    assert.equal(p.st.trade.tab, 'targ');
    assert.match(p.html(), /Kto czego szuka[^]*Nikt się nie zgodził/);
    assert.doesNotMatch(p.see(), /class="trade-dot"/);
    p.tap('close');
    p.tap('sheet:trade');
    assert.equal(p.st.trade.tab, 'gracze');
    assert.doesNotMatch(p.html(), /Nikt się nie zgodził/);
    assert.deepEqual(p.faults, []);
  } finally { p.a.end(); }
}));

test('619, 621, 639: solo bots answer immediately while a person has time to answer the same offer', async () => {
  const store = memory({ 'ostoja.settings': JSON.stringify({ 'play.asks': false }) });
  const p = table({ store, seats: 3, hands: [{ las: 1 }, { zboze: 1 }, { las: 1 }] });
  const muse = OstojaRoom.muse, delays = [];
  try {
    const g = p.st.game;
    g.asked = `${g.s.round},0`;
    const id = offered(p, 1, { to: [0, 2], give: { zboze: 1 }, get: { las: 1 } });
    OstojaRoom.muse = (...args) => { delays.push(args); return muse(...args); };
    await p.run();
    assert.ok(g.s.offers[0].answers[2], 'the bot answers while the offer still awaits the human');
    assert.equal(g.s.offers[0].answers[0], undefined);
    assert.equal(p.st.sheet, 'offer', 'the old setting cannot hide an offer on my turn');
    assert.equal(g.s.offers[0].id, id, 'the bot cannot close it before the human decides');
    assert.deepEqual(delays, [], 'solo replies do not use the room think delay');
    assert.deepEqual(p.faults, []);
  } finally { OstojaRoom.muse = muse; p.a.end(); }
});

test('317: "who wants what": whoever has an offer for me stands first', () => {
  const p = table({ seats: 4, hands: [{ glina: 3 }, {}, {}, { las: 2 }] }), g = p.st.game; g.asked = `${g.s.round},0`; p.tap('sheet:trade'); p.tap('tab:targ'); offered(p, 3); const w = p.html().split('class="wl"')[1]; assert.ok(w.indexOf('Halka') < w.indexOf('Jagna') && w.indexOf('Jagna') < w.indexOf('Borys')); p.a.end();
});
test('318: only offers I can pay: in a room the no takes a while, as a thinking person does, and nothing shows meanwhile; on a shared phone nobody is passed over', async () => {
  const { relay, a, b, set } = await pair(); b.DO.set('play.pass=true'); await set(() => ({ phase: 'main', turn: 0, dice: [3, 5], offers: [], pending: [], made: [0, 0, 0], hands: [hand({ las: 4 }), hand({ zboze: 4 }), hand({})] })); a.st.game.cards = []; b.st.game.cards = [];
  a.DO.sheet('trade'); a.DO.tab('gracze'); a.DO.plus('gracze:give:las'); a.DO.plus('gracze:get:glina'); const t = Date.now(); a.DO.swap(); await until(() => b.st.game.s.offers.length, 'it arrives'); b.draw(); assert.notEqual(b.st.sheet, 'offer'); assert.doesNotMatch(b.see(), /class="badge/); const id = a.st.game.s.offers[0].id;
  await until(() => a.st.game.s.offers.find(o => o.id === id)?.answers[1] === 'nie', 'the no'); assert.ok(Date.now() - t >= 900, 'not at once'); assert.deepEqual([...a.faults, ...b.faults], []); a.end(); b.end(); relay.end();
  const q = table({ seats: 3, people: 1, hands: [{ las: 1 }, { las: 1 }, {}] }); q.DO.set('play.pass=true'); q.st.game.asked = `${q.st.game.s.round},0`; q.st.game.veil = false; q.play({ type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { glina: 1 } }); q.run(); assert.equal(q.st.game.s.offers[0].answers[1], undefined); q.a.end();
});
test('328: under the usual trade rules a bot can offer a trade to the player on turn', async () => quick(async () => {
  const p = table({ seats: 3, hands: [{ glina: 3 }, { las: 2 }, {}] }), g = p.st.game; g.asked = `${g.s.round},0`; assert.equal(g.s.tradeRule, 'tura'); assert.throws(() => say(g.s, { type: 'offer', player: 1, to: [2], give: { las: 1 }, get: { glina: 1 } })); g.s = say(g.s, { type: 'offer', player: 1, to: [0], give: { las: 1 }, get: { glina: 1 } }); p.run(); p.draw(); assert.equal(p.st.sheet, 'offer'); p.a.end();
}));

// ---- 303: the market day
const fairday = more => table({ seats: 3, hands: [{ glina: 3 }, { las: 2 }, {}], more: { phase: 'market', turn: 0, dice: [3, 4], rolls: [34], pending: [0, 1], ...more } });
test('303: the X only closes the market: I look at the island, the lit trade button opens it again as it was; "Bez wymiany" ends it', async () => quick(async () => {
  const p = fairday(), g = p.st.game; g.day = 1; g.fair = 1; p.run(); p.draw(); assert.equal(p.st.sheet, 'market'); p.tap('give:glina'); p.tap('close'); assert.equal(p.st.sheet, null); assert.deepEqual(g.s.pending, [0, 1]); await settle(p); assert.equal(p.st.sheet, null, 'it does not come back by itself'); assert.match(p.see(), /Dzień targowy trwa/); assert.ok(cls(p, 'sheet:trade').includes('lit'));
  p.DO.sheet('harvest'); p.tap('close'); assert.equal(p.st.sheet, null); p.tap('sheet:trade'); assert.equal(p.st.sheet, 'market'); assert.equal(p.st.trade.give, 'glina'); p.tap('get:las'); p.tap('fair'); assert.equal(g.s.hands[0].las, 1); await settle(p, () => g.s.phase === 'main'); assert.equal(g.s.phase, 'main'); assert.deepEqual(p.faults, []); p.a.end();
  const q = fairday(); q.st.game.day = 1; q.run(); q.draw(); q.tap('skip'); assert.ok(!q.st.game.s.pending.includes(0)); q.a.end();
}));
test('303: the time of the market day runs on while its window is closed', () => {
  const p = fairday({ clock: 60 }), g = p.st.game; g.day = 1; p.run(); p.draw(); p.tap('close'); assert.ok(g.clock.from !== null); assert.match(p.see(), /class="tl"/); p.a.end();
});
test('303: two phones: one leaves the market and comes back; the other sees only that somebody is still busy, and never what was swapped', async () => {
  const { relay, a, b, set } = await pair(); await set(() => ({ phase: 'market', turn: 0, dice: [3, 4], rolls: [34], offers: [], pending: [0, 1], made: [0, 0, 0], hands: [hand({ las: 2 }), hand({ gory: 2 }), hand({})], known: [{ las: 2 }, { gory: 2 }, {}] }));
  await until(() => a.st.sheet === 'market' && b.st.sheet === 'market', 'both windows'); a.tap('close'); await sleep(20); a.draw(); assert.equal(a.st.sheet, null); b.tap('give:gory'); b.tap('get:owce'); b.st.game.log = []; a.st.game.log = []; b.tap('fair'); await until(() => a.st.game.s.pending.join() === '0', 'the other is done');
  assert.equal(a.st.sheet, null); const v = JSON.stringify(a.st.game.s.last); assert.doesNotMatch(v, /owce|gory/); assert.deepEqual(a.st.game.s.known[1], { gory: 1 }); assert.deepEqual(a.st.game.log, []); assert.equal(b.st.game.log.length, 1); assert.match(b.see(), /Czekamy na: Ola/); a.tap('sheet:trade'); assert.equal(a.st.sheet, 'market'); a.tap('skip'); await until(() => a.st.game.s.phase === 'main', 'on with it'); assert.deepEqual([...a.faults, ...b.faults], []); a.end(); b.end(); relay.end();
});

// ---- 304: the bar
test('644: the market button marks pending activity with one unnumbered dot', () => {
  const p = table({ seats: 2, hands: [{ las: 2 }, { owce: 2 }] }), g = p.st.game;
  const button = () => p.see().match(/<button[^>]+data-a="sheet:trade"[^>]*>.*?<\/button>/)?.[0] ?? '';
  try {
    assert.match(button(), /aria-label="Handel"/);
    assert.doesNotMatch(button(), /trade-dot/);
    g.s = R.apply(g.s, { type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { owce: 1 } });
    g.s = R.apply(g.s, { type: 'accept', player: 1, offer: g.s.offers[0].id });
    assert.match(button(), /aria-label="Handel · nowe odpowiedzi lub oferty"/);
    assert.match(button(), /<span class="trade-dot" aria-hidden="true"><\/span>/);
    assert.doesNotMatch(button(), /<s>|class="badge/);
  } finally { p.a.end(); }
});

test('304: on the bar only what does nothing is grey, whoever is on turn and whatever is waited for', () => {
  const look = more => { const p = table({ seats: 3, hands: [{ glina: 3 }, { las: 2 }, {}], more }), on = ['sheet:build', 'sheet:trade', 'sheet:points', 'end', 'sheet:pause'].map(a => +!cls(p, a).includes('off')).join(''); p.a.end(); return on; };
  assert.equal(look({}), '11111'); assert.equal(look({ turn: 1 }), '11101', 'another turn: I may trade'); assert.equal(look({ phase: 'roll', dice: null }), '10101'); assert.equal(look({ phase: 'roll', dice: null, early: true }), '11101'); assert.equal(look({ phase: 'market', pending: [0], rolls: [34] }), '11101'); assert.equal(look({ phase: 'market', pending: [1], rolls: [34] }), '10101'); assert.equal(look({ phase: 'discard', pending: [1], rolls: [34] }), '10101');
});

test('537: solo bots wait under gameplay windows and resume when closed', async () => quick(async () => {
  const p = table({ seats: 2, more: { turn: 1 } }), g = p.st.game;
  const choose = OstojaBots.choose;
  try {
    OstojaBots.choose = v => ({ type: 'end', player: v.me });
    p.DO.set('play.pauseBots=true');
    const before = g.s;
    const run = p.run();
    p.DO.sheet('moves'); p.draw();
    await run;
    assert.equal(g.s, before, 'a window opened during the delay prevents the move');
    p.DO.close();
    await settle(p, () => g.turn === 0);
    assert.equal(g.turn, 0, 'closing the window resumes the game');
    assert.deepEqual(p.faults, []);
  } finally { OstojaBots.choose = choose; p.end(); }
}));

test('537: the market lets me respond even when a bot is first, and a bot still answers an open trade', async () => quick(async () => {
  const p = table({ seats: 2, hands: [{ las: 3 }, { gory: 2 }], more: { turn: 1 } }), g = p.st.game;
  const choose = OstojaBots.choose;
  try {
    p.DO.set('play.pauseBots=true');
    g.s = { ...g.s, phase: 'market', pending: [1, 0] };
    await p.run();
    assert.equal(p.st.sheet, 'market');
    assert.deepEqual(g.s.pending, [1, 0], 'the bot waits while the market window is open');
    p.DO.skip(); await settle(p, () => g.s.phase !== 'market');
    assert.notEqual(g.s.phase, 'market', 'my response lets the bot complete market day');

    g.s = { ...g.s, phase: 'main', turn: 0 };
    g.asked = `${g.s.round},0`;
    p.DO.sheet('trade');
    OstojaBots.choose = v => ({ type: 'accept', player: v.me, offer: v.offers[0].id });
    const offer = g.s.nextOffer;
    p.play({ type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { gory: 1 } });
    await p.run();
    assert.equal(g.s.offers.find(o => o.id === offer).answers[1].yes, true);
    assert.equal(p.st.sheet, 'trade');
    assert.deepEqual(p.faults, []);
  } finally { OstojaBots.choose = choose; p.end(); }
}));
