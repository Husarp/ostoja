// Play review of 0.2.0, trade (ticket r56, points 145-152) as the app shows it.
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
const M = OstojaMoves, stacks = p => { p.see(); return Object.fromEntries(M.GOODS.map(k => [k, +p.hud.innerHTML.match(new RegExp(`data-good="${k}" role="img" aria-label="[^:]*: (\\d+)"`))[1]])); };
const plus = (p, side, ...goods) => { for (const k of goods) p.tap(`plus:gracze:${side}:${k}`); }, FULL = { las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 };

test('174: solo bots answer one by one without artificial think delays', async () => quick(async () => {
  const p = table({ seats: 5, hands: [{ las: 2 }, { zboze: 2 }, { zboze: 2 }, { owce: 1 }, {}] }), g = p.st.game; p.tap('sheet:trade'); plus(p, 'give', 'las'); plus(p, 'get', 'zboze'); const seen = new Set(); p.tap('swap'); assert.equal(p.html().match(/rowp wait/g).length, 4);
  await settle(() => { seen.add(Object.keys(g.s.offers[0]?.answers || {}).length); return Object.keys(g.s.offers[0].answers).length === 4; }); assert.deepEqual([...seen], [0, 1, 2, 3, 4], 'one by one'); assert.doesNotMatch(p.html(), /rowp wait/); assert.deepEqual(p.faults, []); p.end();
}));
test('146: the window opens at the players; at the harbour when one was tapped on the island', () => {
  const p = table({ hands: [FULL] }), g = p.st.game; p.tap('sheet:trade'); assert.equal(p.st.trade.tab, 'gracze'); p.tap('tab:port'); p.tap('close'); p.tap('sheet:trade'); assert.equal(p.st.trade.tab, 'gracze', 'whatever was open last'); p.tap('close');
  g.port = g.map.ports[0]; p.tap('sheet:trade'); assert.equal(p.st.trade.tab, 'port'); p.tap('close'); p.tap('sheet:trade'); assert.equal(p.st.trade.tab, 'gracze', 'only that once'); assert.deepEqual(p.faults, []); p.end();
});
test('147: one switch makes the marked goods a choice; the offer says "albo", at most three ways', () => {
  const p = table({ hands: [FULL, { owce: 2, glina: 1 }] }), g = p.st.game; p.tap('sheet:trade'); plus(p, 'give', 'las'); plus(p, 'get', 'owce'); assert.doesNotMatch(p.html(), /data-a="how:/, 'one good: nothing to choose'); plus(p, 'get', 'glina'); assert.match(p.html(), /data-a="how:get:all" [^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-a="how:get:all"|how:get:all/); p.tap('how:get:one'); assert.match(p.html(), /albo/);
  plus(p, 'get', 'zboze'); p.DO.plus('gracze:get:gory'); assert.deepEqual(Object.keys(p.st.trade.gracze.get), ['owce', 'glina', 'zboze']); assert.match(p.html(), /najwyżej 3/); p.tap('minus:gracze:get:zboze'); p.tap('swap'); assert.deepEqual([g.s.offers[0].give, g.s.offers[0].get], [{ las: 1 }, [{ owce: 1 }, { glina: 1 }]]); assert.match(p.html(), /albo/);
  p.play({ type: 'counter', player: 1, offer: g.s.offers[0].id, give: { glina: 1 }, get: { las: 1 } }); assert.match(p.html(), /Jagna da 1 × glina za 1 × drewno/); p.tap(`take:${g.s.offers[0].id}:1`); assert.deepEqual([g.s.hands[0].las, g.s.hands[0].glina], [8, 10]);
  plus(p, 'give', 'las', 'gory'); assert.doesNotMatch(p.html(), /albo/, 'the next offer begins with everything'); p.tap('how:give:one'); p.tap('announce'); assert.deepEqual(g.s.wishes[0], { give: [{ las: 1 }, { gory: 1 }], get: null }); assert.deepEqual(p.faults, []); p.end();
});
test('147: an offer with a choice to me: the first way I can pay is marked, I tap another, or propose something else', async () => quick(async () => {
  const give = { type: 'offer', player: 1, to: [0], give: { las: 1 }, get: [{ gory: 1 }, { glina: 1 }, { zboze: 1 }] }, open = () => { const p = table({ hands: [{ glina: 1, zboze: 1 }, { las: 3 }], seats: 2, more: { turn: 1 } }); p.play(give); p.run(); assert.equal(p.st.sheet, 'offer'); return p; };
  const p = open(), g = p.st.game, id = g.s.offers[0].id, on = p => /class="on" data-a="way:\d+:get:(\d)"/.exec(p.html())?.[1]; assert.equal(on(p), '1'); p.tap(`way:${id}:get:0`); assert.match(p.html(), /Brakuje ci: 1 × kamień/); assert.doesNotMatch(p.html(), /data-a="oneway/); p.tap(`way:${id}:get:2`); assert.equal(on(p), '2'); p.tap(`oneway:${id}`); assert.deepEqual(g.s.last.find(e => e.type === 'counter') && g.s.offers[0]?.answers[0], { give: { zboze: 1 }, get: { las: 1 }, yes: true }); assert.deepEqual(p.faults, []); p.end();
  const q = open(); q.tap(`reply:${q.st.game.s.offers[0].id}`); q.tap('mark:get:las'); q.tap(`counter:${q.st.game.s.offers[0].id}`); assert.deepEqual(q.st.game.s.offers[0]?.answers[0], { give: { glina: 1 }, get: { las: 2 } }); assert.deepEqual(q.faults, []); q.end();
}));
test('148, 149: "ask everyone" once: the answers stay, the button says so, and the players sign is free for a new offer at once', () => {
  const p = table({ hands: [{ las: 3, gory: 4 }, { owce: 2 }, { zboze: 1 }] }), g = p.st.game; g.s = { ...g.s, map: { ...g.s.map, ports: [] } }; p.tap('sheet:trade'); p.tap('tab:targ'); p.tap('ask'); const id = g.s.offers[0].id; p.play({ type: 'counter', player: 1, offer: id, give: { owce: 1 }, get: { las: 1 } }); p.play({ type: 'refuse', player: 2, offer: id });
  assert.match(p.html(), /Już zapytane/); assert.match(p.html(), /Odpowiedzi zmienią się dopiero po wymianie/); assert.doesNotMatch(p.html(), /data-a="ask"/); p.tap('tab:gracze'); assert.doesNotMatch(p.html(), /Z nikim|Twoje pytanie/); plus(p, 'give', 'las'); plus(p, 'get', 'zboze'); p.tap('swap'); assert.equal(g.s.offers.length, 2);
  p.tap('tab:targ'); assert.ok(p.html().includes(`data-a="take:${id}:1"`), 'still there'); p.tap(`take:${id}:1`); assert.match(p.html(), /data-a="ask"/, 'goods have moved'); p.tap('ask'); p.tap('tab:port'); p.DO.plus('port:give:gory'); p.DO.plus('port:get:glina'); p.DO.swap(); p.draw(); p.tap('tab:targ'); assert.match(p.html(), /data-a="ask"/, 'the bank counts, too'); assert.deepEqual(p.faults, []); p.end();
});
test('149: an offer everybody has refused is out of the way; one still open can be withdrawn or replaced', () => {
  const p = table({ hands: [{ las: 3 }, { zboze: 1 }, {}] }), g = p.st.game; p.tap('sheet:trade'); plus(p, 'give', 'las'); plus(p, 'get', 'zboze'); p.tap('swap'); assert.match(p.html(), /Wycofaj/); p.tap('newoffer'); plus(p, 'give', 'las', 'las'); plus(p, 'get', 'owce'); p.tap('swap'); assert.deepEqual(g.s.offers.map(o => o.give), [{ las: 2 }], 'the old one is replaced');
  for (const q of [1, 2]) p.play({ type: 'refuse', player: q, offer: g.s.offers[0].id }); assert.match(p.html(), /Nikt się nie zgodził/); assert.doesNotMatch(p.html(), /data-a="cancel/); p.tap('tab:targ'); p.tap('tab:gracze'); assert.match(p.html(), /data-a="plus:gracze:give:las"/); p.tap('close'); p.tap('sheet:trade'); assert.match(p.html(), /data-a="plus:gracze:give:las"/); assert.deepEqual(p.faults, []); p.end();
});
test('announcing what stands there already, or too often, breaks nothing', () => {
  const p = table({ hands: [{ las: 3 }], people: 1, set: { clock: 0 } }), g = p.st.game; const say = k => { p.tap('sheet:trade'); plus(p, 'get', k); p.tap('announce'); assert.equal(p.st.sheet, 'trade'); }; say('owce'); assert.equal(p.st.trade.tab, 'targ'); p.tap('close'); say('owce'); assert.equal(g.s.wished[0], 1); p.tap('close'); for (const k of ['zboze', 'glina', 'gory', 'las']) { say(k); p.tap('close'); } say('owce'); assert.equal(p.st.trade.tab, 'gracze'); assert.match(p.html(), /już nic nie ogłosisz/); assert.deepEqual(p.faults, []); p.end();
});
test('152: only what I want is marked: a bot names a payable price that beats the bank', async () => quick(async () => {
  const p = table({ seats: 2, hands: [{ las: 6, glina: 3, owce: 4 }, { gory: 3, zboze: 5, owce: 4 }] }), g = p.st.game;
  g.levels[1] = 3; g.s = { ...g.s, known: g.s.hands };
  p.tap('sheet:trade'); plus(p, 'get', 'zboze');
  assert.match(p.html(), /inni powiedzą, za ile/);
  p.tap('swap'); assert.equal(g.s.offers[0].give, null);
  await settle(() => g.s.offers[0].answers[1]);
  const answer = g.s.offers[0].answers[1];
  assert.ok(answer && answer !== 'nie', 'the bot proposed a price for surplus wheat');
  const { get } = answer, bank = Object.entries(get).reduce((n, [k, x]) => n + Math.floor(x / R.rate(g.s, 0, k)), 0);
  assert.equal(bank, 0, 'the same payment cannot buy the wheat from the bank');
  p.tap(`take:${g.s.offers[0].id}:1`);
  assert.equal(g.s.hands[0].zboze, 1); assert.deepEqual(p.faults, []); p.end();
}));
test('151: a saved game of one person with bots goes on without a count of offers', () => {
  const store = memory(), p = table({ hands: [{ las: 9 }], store }), g = p.st.game; delete g.s.loose; delete g.s.stir; g.s = { ...g.s, made: [9, 0, 0] }; store.setItem(OstojaSave.KEY, OstojaSave.pack(g, 0)); p.end(); const q = mount({ store }); q.tap('go:saves'); q.tap(`load:${q.st.game.key}`); assert.equal(R.limit(q.st.game.s), Infinity); q.tap('sheet:trade'); assert.doesNotMatch(q.html(), /już nie możesz proponować/); assert.deepEqual(q.faults, []); q.end();
});
test('an open counteroffer lets me ask for all marked goods or any one kind', () => {
  for (const one of [false, true]) {
    const p = table({ hands: [{ zboze: 2 }, { las: 3, owce: 2 }], seats: 2, more: { turn: 1 } }), g = p.st.game;
    p.play({ type: 'offer', player: 1, to: [0], give: null, get: { zboze: 1 } }); p.run();
    const id = g.s.offers[0].id;
    p.tap(`reply:${id}`); p.tap('mark:get:las'); assert.doesNotMatch(p.html(), /replyhow:/);
    p.tap('mark:get:las'); p.tap('mark:get:owce'); p.tap('replyhow:get:one');
    if (!one) p.tap('replyhow:get:all');
    p.tap(`counter:${id}`);
    assert.deepEqual(g.s.offers[0].answers[0], { give: { zboze: 1 }, get: one ? [{ las: 2 }, { owce: 1 }] : { las: 2, owce: 1 } });
    assert.deepEqual(p.faults, []); p.end();
  }
});
test('both trade tabs let the proposer select a payable counteroffer alternative', () => {
  for (const tab of ['gracze', 'targ']) {
    const p = table({ hands: [{ las: 2 }, { zboze: 2, owce: 2 }], seats: 2 }), g = p.st.game;
    p.tap('sheet:trade'); p.tap(`tab:${tab}`);
    if (tab === 'targ') p.tap('ask'); else { plus(p, 'give', 'las'); plus(p, 'get', 'zboze'); p.tap('swap'); }
    const id = g.s.offers[0].id;
    p.play({ type: 'counter', player: 1, offer: id, give: [{ zboze: 1 }, { owce: 2 }], get: [{ gory: 1 }, { las: 1 }] });
    p.tap(`picktake:${id}:1`); assert.match(p.html(), /class="on" data-a="takeway:get:1"/);
    p.tap('takeway:get:0'); assert.match(p.html(), /Brakuje ci: 1.*kamień/); assert.doesNotMatch(p.html(), /data-a="confirmtake"/);
    p.tap('takeway:get:1'); p.tap('takeway:give:1'); p.tap('confirmtake');
    const trade = g.s.last.find(e => e.type === 'take');
    assert.deepEqual([trade.give, trade.get], [{ owce: 2 }, { las: 1 }]);
    assert.deepEqual([g.s.hands[0].owce, g.s.hands[0].las], [2, 1]);
    assert.deepEqual(p.faults, []); p.end();
  }
});
test('a count of any goods still takes that exact number, with a choice only on the open side', () => {
  const p = table({ seats: 2, hands: [{ zboze: 2, glina: 2 }, { las: 3 }], more: { turn: 1 } }), g = p.st.game;
  p.play({ type: 'offer', player: 1, to: [0], give: null, get: { any: 2 } }); p.run();
  const id = g.s.offers[0].id; p.tap(`reply:${id}`);
  p.tap('mark:give:glina'); p.tap('mark:give:zboze'); assert.doesNotMatch(p.html(), /replyhow:give/);
  p.tap('mark:get:las'); p.tap('mark:get:owce'); p.tap('replyhow:get:one'); p.tap(`counter:${id}`);
  assert.deepEqual(g.s.offers[0].answers[0], { give: { glina: 1, zboze: 1 }, get: [{ las: 1 }, { owce: 1 }] });
  assert.deepEqual(p.faults, []); p.end();
});
test('the market opens the selected question and keeps its offered choices available', () => {
  const p = table({ hands: [{ zboze: 2, glina: 2 }, { gory: 2 }, { las: 2, owce: 2 }] }), g = p.st.game;
  p.tap('sheet:trade'); p.tap('tab:targ');
  p.play({ type: 'offer', player: 1, to: [0], give: { gory: 1 }, get: null });
  p.play({ type: 'offer', player: 2, to: [0], give: [{ las: 1 }, { owce: 1 }], get: null });
  const [first, second] = g.s.offers;
  p.tap(`answer:${second.id}`); p.tap(`way:${second.id}:give:1`); p.tap(`reply:${second.id}`);
  p.tap('mark:give:glina'); p.tap('mark:give:zboze'); p.tap('replyhow:give:one'); p.tap(`counter:${second.id}`);
  assert.equal(g.s.offers.find(o => o.id === first.id).answers[0], undefined);
  assert.deepEqual(g.s.offers.find(o => o.id === second.id).answers[0], { give: [{ glina: 1 }, { zboze: 1 }], get: { owce: 1 } });
  assert.deepEqual(p.faults, []); p.end();
});
