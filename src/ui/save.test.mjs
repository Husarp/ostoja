// Round 21, last part of the app: the game that saves itself, the errors that go to the server, the market day switch, and coming back to a room. Played through the app, with an empty screen instead of a browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import { letIn, addBots } from './let-in.mjs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../errors.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, Save = OstojaSave, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), sleep = ms => new Promise(ok => real(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, log, report } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, report, log: log || { report: (k, e) => faults.push([k, e.message]), step() {} } });
  const p = { ...a, a, el, store, faults, hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
  return p;
}
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 5000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
const same = s => JSON.parse(JSON.stringify({ ...s, last: [] }));
// A game in the middle of my turn (or whatever `more` says). The state is set by hand; it is saved with the next move.
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; return p;
}
const WAITS = /data-a="go:saves"/, on = p => { if (p.st.screen !== 'saves') p.tap('go:saves'); p.tap(`load:${p.st.game.key}`); };      // the menu leads to the games that wait; the one on the table goes on
// The app is closed and opened again with what stayed on the phone.
function reopen(p) {
  const g = p.st.game, was = { s: same(g.s), names: g.names, levels: g.levels, people: g.people }; p.end(); const q = mount({ store: p.store }); assert.ok(q.st.game, `the game is back (${q.faults})`);
  assert.deepEqual(same(q.st.game.s), was.s); assert.deepEqual([q.st.game.names, q.st.game.levels, q.st.game.people], [was.names, was.levels, was.people]); assert.equal(q.st.screen, 'menu'); assert.match(q.html(), WAITS); q.tap('go:saves'); assert.match(q.html(), new RegExp(`data-a="load:${q.st.game.key}"[^>]*>(<i[^>]*></i>)?Wznów`)); assert.deepEqual(q.faults, []); return q;
}

test('30: saved after every move: the opening, between a village and its road', () => {
  const p = table(), g = p.st.game; g.s = { ...g.s, phase: 'start', start: { step: 0, from: null }, turn: 0, first: 0, dice: null, map: { ...g.s.map, houses: [], roads: [] } };
  p.play({ type: 'build', player: 0, kind: 'wies', place: R.places(g.s, 0, 'wies')[0].id }); const q = reopen(p); on(q); assert.equal(q.st.game.mode.kind, 'droga'); assert.match(q.see(), /Teraz droga od tej wioski/); q.end();
});
test('30: saved in a turn: before the dice, and the bots go on after coming back', async () => quick(async () => {
  const p = table({ seats: 2, hands: [{ las: 1 }] }); p.play({ type: 'end', player: 0 }); assert.equal(p.st.game.s.phase, 'roll'); const q = reopen(p), rolls = q.st.game.s.rolls.length; on(q);
  for (let i = 0; i < 200 && q.st.game.s.rolls.length === rolls; i++) await wait(); assert.equal(q.st.game.s.rolls.length, rolls + 1, 'the bot rolled'); assert.deepEqual(q.faults, []); q.end();
}));
test('30: saved with offers and their answers', () => {
  const p = table({ hands: [{ las: 3, gory: 2 }, { zboze: 2 }, { owce: 2 }] }), g = p.st.game; p.play({ type: 'offer', player: 0, to: [1, 2], give: { las: 1 }, get: { zboze: 1 } }); const id = g.s.offers[0].id;
  p.play({ type: 'counter', player: 1, offer: id, give: { zboze: 1 }, get: { las: 2 } }); p.play({ type: 'refuse', player: 2, offer: id }); const q = reopen(p); on(q); assert.match(q.see(), /data-a="sheet:trade"[^>]*>[^<]*<i[^>]*><\/i><span class="trade-dot"/, 'a saved answer lights the Trade dot');
  q.tap('sheet:trade'); q.tap('tab:gracze'); q.tap(`take:${id}:1`); assert.equal(q.st.game.s.hands[0].zboze, 1); assert.deepEqual(q.faults, []); q.end();
});
test('30: saved while goods are given away, and on the market day', () => {
  const p = table({ hands: [{ las: 10 }, { gory: 12 }], more: { phase: 'discard', turn: 1, dice: [3, 4], pending: [0, 1] } }); p.play({ type: 'discard', player: 1, give: { gory: 3 } });
  const q = reopen(p); on(q); assert.equal(q.st.sheet, 'discard'); assert.match(q.html(), /Oddaj <b>2<\/b>/); q.tap('mark:drop:las'); q.tap('mark:drop:las'); q.tap('discard'); assert.equal(q.st.game.s.phase, 'market'); q.end();
  const r = table({ hands: [{ las: 2 }, { gory: 2 }], more: { phase: 'market', turn: 1, dice: [3, 4], pending: [1, 0] } }); r.play({ type: 'market', player: 1, give: null, get: null });
  const s = reopen(r); on(s); assert.equal(s.st.sheet, 'market'); s.DO.skip(); s.draw(); assert.equal(s.st.game.s.phase, 'main'); s.end();
});
test('30: saved in the middle of a tale card: Drogowcy with one road still to build', async () => quick(async () => {
  const p = table({ hands: [{ las: 1 }] }), g = p.st.game; g.s = { ...g.s, tales: g.s.tales.map((t, i) => i ? t : { drogowcy: 1 }), bought: {}, played: null };
  p.play({ type: 'play', player: 0, kind: 'drogowcy' }); p.play({ type: 'build', player: 0, kind: 'droga', place: R.places(g.s, 0, 'droga')[0].id }); assert.equal(g.s.free, 1);
  const q = reopen(p); on(q); await wait(); assert.equal(q.st.game.mode?.kind, 'droga'); assert.match(q.see(), /Drogowcy: droga 2 z 2/); q.st.game.mode.at = q.st.game.mode.places[0]; q.DO.put(); assert.equal(q.st.game.s.free, 0); assert.deepEqual(q.faults, []); q.end();
}));
test('30: several people on one phone come back behind the doors, no card in sight', async () => quick(async () => {
  for (const turn of [0, 1, 2]) {      // two people and a bot; whoever is on turn, also the bot
    const p = table({ people: 1, hands: [{ las: 4 }, { owce: 3 }, { gory: 2 }], more: { turn: turn === 0 ? 2 : turn - 1 } }); p.play({ type: 'end', player: p.st.game.s.turn }); assert.equal(p.st.game.s.turn, turn);
    const q = reopen(p); assert.doesNotMatch(q.see(), /aria-label="(las|owce|gory): [1-9]/); q.DO.back(); assert.doesNotMatch(q.see(), /aria-label="(las|owce|gory): [1-9]/, 'before the doors and behind them');
    for (let i = 0; i < 300 && q.st.sheet !== 'cover'; i++) await wait(); assert.equal(q.st.sheet, 'cover'); assert.ok(q.st.game.veil); assert.doesNotMatch(q.see(), /aria-label="(las|owce|gory): [1-9]/); q.tap('openhand'); assert.equal(q.st.game.veil, false); assert.deepEqual(q.faults, []); q.end();
  }
}));
test('30: a whole game, closed and opened again every few moves, ends; a finished game is not offered again', () => {
  const real_ = Math.random; let n = 7; Math.random = () => (n = n * 16807 % 2147483647) / 2147483647;
  try {
    let p = mount(); Object.assign(p.st.set, { size: 'srednia', trade: 'wszyscy', seed: 3, seats: [{ me: 1 }, { bot: 2 }, { bot: 1 }, { bot: 0 }] }); p.begin(false); const seen = new Set(); let moves = 0, opened = 0;
    while (!p.st.game.s.over) {
      const s = p.st.game.s, w = R.waiting(s)[0]; seen.add(s.phase + (s.free ? '+free' : '') + (s.offers.some(o => Object.keys(o.answers).length) ? '+answers' : ''));
      p.play(OstojaBots.choose(R.view(s, w), 2)); assert.ok(++moves < 20000);
      if (moves % 7 === 0 && !p.st.game.s.over) { p = reopen(p); opened++; }
    }
    assert.ok(opened > 12, `opened ${opened} times`); for (const k of ['roll', 'main', 'discard', 'market', 'main+answers']) assert.ok(seen.has(k), `never seen: ${k} (${[...seen]})`);
    p.tap('home'); assert.equal(p.store.getItem(Save.KEY), null); p.end(); const q = mount({ store: p.store }); assert.equal(q.st.game, null); assert.doesNotMatch(q.html(), WAITS); q.end();
  } finally { Math.random = real_; }
});
test('30: a game given up is not offered again; a new game lies beside the saved one; "Wyjdź" keeps it', () => {
  const game = text => JSON.stringify({ ...JSON.parse(text), took: null });      // the time of whoever is on turn runs on until the menu opens
  const store = memory(), p = table({ store }); p.play({ type: 'end', player: 0 }); const first = store.getItem(Save.KEY); assert.ok(first);
  p.tap('sheet:pause'); assert.match(p.html(), /Wyjdź<\/button><p class="note kept">Gra sama się zapisuje<\/p>/); assert.doesNotMatch(p.html(), /Zapisz i wyjdź/); p.tap('leave'); assert.match(p.html(), WAITS); assert.equal(game(store.getItem(Save.KEY)), game(first));
  p.tap('go:saves'); p.tap('go:setup'); p.st.set.seats = [{ me: 1 }, { bot: 0 }]; p.tap('toroom'); p.tap('start'); assert.equal(game(store.getItem(Save.KEY)), game(first)); assert.ok(store.getItem(Save.KEYS[1])); const q = reopen(p); assert.equal(q.st.game.s.players, 2); assert.equal(q.st.set.seats.length, 2);
  on(q); q.tap('sheet:pause'); q.tap('sheet:giveup'); q.tap('lose'); assert.equal(store.getItem(Save.KEYS[1]), null); assert.equal(game(store.getItem(Save.KEY)), game(first)); q.tap('home'); assert.match(q.html(), WAITS); q.end();
  const r = mount({ store }); assert.equal(r.st.game.s.players, JSON.parse(first).s.players); r.end();
});
test('30: a damaged, older or impossible save is dropped quietly and reported once, without anything from inside it', () => {
  const p = table(); p.st.set.seats[0].name = 'Aleksandra'; p.play({ type: 'end', player: 0 }); const good = p.store.getItem(Save.KEY); p.end(); assert.doesNotThrow(() => Save.unpack(good));
  const bent = f => { const d = JSON.parse(good); f(d); return JSON.stringify(d); };
  const bad = { words: 'Aleksandra was here', cut: good.slice(0, good.length / 2), older: bent(d => { d.v = 0; }), turn: bent(d => { d.s.turn = 9; }), phase: bent(d => { d.s.phase = 'party'; }), over: bent(d => { d.s.over = { winner: 0 }; }), hands: bent(d => { d.s.hands[0].las = -1; }),
    house: bent(d => { d.s.map.houses[0].q += 40; }), island: bent(d => { d.s.map.cells = []; }), worth: bent(d => { d.s.worth.miasto = 60; }), names: bent(d => { d.names[1] = '<img>'; }), people: bent(d => { d.people = []; }), stuck: bent(d => { d.s.phase = 'discard'; d.s.pending = []; }), nothing: '{}', number: '7', empty: 'null' };
  for (const [name, text] of Object.entries(bad)) {
    const store = memory({ [Save.KEY]: text }), q = mount({ store }); assert.equal(q.st.game, null, name); assert.equal(store.getItem(Save.KEY), null, `${name}: removed`); assert.equal(q.faults.length, 1, name); assert.equal(q.faults[0][0], 'save'); assert.match(q.faults[0][1], /^a saved game was dropped: /); assert.doesNotMatch(q.faults[0][1], /Aleksandra|<img/, name); assert.doesNotMatch(q.html(), /Wróć do gry|Ojej/); q.end();
  }
});
test('694: Saved Games summarizes new and older saves without validating them, then Resume validates just its slot', t => {
  const p = table();
  p.play({ type: 'end', player: 0 });
  const packed = p.store.getItem(Save.KEY), previous = JSON.parse(packed);
  p.end();
  assert.ok(packed.startsWith('{"summary":'));
  assert.deepEqual(Object.keys(previous.summary.s), ['players', 'round', 'phase', 'over']);
  delete previous.summary;
  previous.at -= 60_000;
  const legacy = JSON.stringify(previous);
  const store = memory({ [Save.KEY]: legacy, [Save.KEYS[1]]: packed });
  const unpack = Save.unpack, checked = [];
  Save.unpack = text => { checked.push(text); return unpack(text); };
  t.after(() => { Save.unpack = unpack; });

  const q = mount({ store });
  assert.match(q.html(), WAITS);
  q.tap('go:saves');
  assert.deepEqual([...q.html().matchAll(/data-a="load:([^"]+)"/g)].map(m => m[1]), [Save.KEYS[1], Save.KEY]);
  assert.deepEqual(checked, [], 'neither card required reading the full game');
  q.tap(`load:${Save.KEY}`);
  assert.deepEqual(checked, [legacy]);
  assert.equal(q.st.game.key, Save.KEY);
  assert.equal(q.st.game.s.turn, previous.s.turn);
  assert.deepEqual(q.faults, []);
  q.end();
});
test('694: an unreadable or damaged summary never deletes a save while browsing', () => {
  const p = table();
  p.play({ type: 'end', player: 0 });
  const packed = p.store.getItem(Save.KEY), saved = JSON.parse(packed), end = packed.indexOf('\n');
  p.end();
  const damagedHeader = '{"summary":null,\n' + packed.slice(end + 1);
  assert.deepEqual(Save.summary(damagedHeader), Save.summary(packed));
  delete saved.summary;
  const damagedBody = packed.slice(0, end + 1) + JSON.stringify({
    ...saved, s: { ...saved.s, hands: saved.s.hands.map((hand, i) => i ? hand : { las: -1 }) },
  }).slice(1);
  const store = memory({ [Save.KEY]: damagedBody, [Save.KEYS[1]]: damagedHeader, [Save.KEYS[2]]: '{broken' });
  const q = mount({ store });
  q.tap('go:saves');
  assert.deepEqual(Save.KEYS.slice(0, 3).map(k => store.getItem(k)), [damagedBody, damagedHeader, '{broken']);
  assert.deepEqual(q.faults, []);
  q.tap(`load:${Save.KEY}`);
  assert.equal(store.getItem(Save.KEY), null);
  assert.equal(store.getItem(Save.KEYS[1]), damagedHeader);
  assert.match(q.faults[0][1], /^a saved game was dropped: /);
  q.tap(`load:${Save.KEYS[1]}`);
  assert.equal(q.st.screen, 'game');
  assert.equal(q.st.game.s.turn, saved.s.turn);
  assert.equal(store.getItem(Save.KEYS[2]), '{broken');
  q.end();
});
test('279: a game of 0.5.0 goes on with a town of 3 points, a new one with 2', () => {
  const p = table(); p.play({ type: 'end', player: 0 }); const d = JSON.parse(p.store.getItem(Save.KEY)), old = structuredClone(d); p.end(); delete old.s.worth; delete old.s.scoring; assert.equal(OstojaRules.worth(Save.unpack(JSON.stringify(d)).s).miasto, 2); assert.equal(OstojaRules.worth(Save.unpack(JSON.stringify(old)).s).miasto, 3);
});
test('30: a full or closed storage: the game goes on, reported once', () => {
  const store = memory(), set = store.setItem; store.setItem = (k, v) => { if (k === Save.KEY) throw Object.assign(new Error('no room'), { name: 'QuotaExceededError' }); set(k, v); };
  const p = table({ store }); p.play({ type: 'end', player: 0 }); p.play({ type: 'roll', player: 1 }); assert.equal(p.st.game.s.rolls.length, 2); assert.deepEqual(p.faults, [['save', 'the game was not saved: QuotaExceededError']]); p.end();
  const shut = { getItem() { throw new Error('closed'); }, setItem() { throw new Error('closed'); }, removeItem() { throw new Error('closed'); } }, q = table({ store: shut }); q.play({ type: 'end', player: 0 }); q.play({ type: 'roll', player: 1 }); assert.equal(q.faults.filter(f => f[0] === 'save').length, 1); q.end();
});
test('30: small and quick on the largest island', t => {
  let seed = 1; while (OstojaMap.make({ seed, size: 'ogromna' }).cells.length < 91) seed++;
  const p = table({ seats: 6, set: { size: 'ogromna', seed } }), g = p.st.game; for (let i = 0; i < 200 && !g.s.over; i++) p.play(OstojaBots.choose(R.view(g.s, R.waiting(g.s)[0]), 2));
  const text = Save.pack(g, 0), from = performance.now(); for (let i = 0; i < 200; i++) Save.pack(g, 0); const each = (performance.now() - from) / 200, readFrom = performance.now(); Save.unpack(text); const read = performance.now() - readFrom;
  t.diagnostic(`${g.s.map.cells.length} fields: ${text.length} bytes, ${each.toFixed(2)} ms to write, ${read.toFixed(1)} ms to read and check`); assert.ok(g.s.map.cells.length >= 91); assert.ok(text.length < 30_000); assert.ok(each < 5); p.end();
});

// ---- errors to the server (point 31)
const sent = [], heard = {}; let net = true;
const errors = (store = memory()) => OstojaErrors.create({ store, version: '0.1.0', screen: () => 'game' });
async function posting(f) {      // the server, the three-minute timer and the "net is back" event of this test
  const fetch_ = globalThis.fetch, every = globalThis.setInterval, listen = globalThis.addEventListener, timers = []; sent.length = 0; net = true;
  globalThis.fetch = async (url, o) => { if (!net) throw new TypeError('Failed to fetch'); sent.push({ url, list: JSON.parse(o.body) }); return { ok: true }; };
  globalThis.setInterval = (g, ms) => { if (ms === 180_000) { timers.push(g); return { unref() {} }; } return every(g, ms); }; globalThis.addEventListener = (k, g) => { heard[k] = g; };
  try { await f(() => timers.forEach(g => g())); } finally { globalThis.fetch = fetch_; globalThis.setInterval = every; globalThis.addEventListener = listen; }
}
const all = () => sent.flatMap(x => x.list.map(e => e.what));
test('31: sent at start, when something new has happened, and when the net is back', async () => posting(async tick => {
  const log = errors(); log.report('crash', new Error('before')); const p = mount({ log, report: true }); await sleep(5); assert.deepEqual(all(), ['before']); assert.match(sent[0].url, /^https:\/\/app-relay-ostoja\.[^/]+\/v1\/ostoja\/reports$/); assert.equal(log.list().length, 0);
  log.report('game', new Error('later')); await sleep(5); assert.equal(sent.length, 1, 'not at once'); tick(); await sleep(5); assert.deepEqual(all(), ['before', 'later']); tick(); await sleep(5); assert.equal(sent.length, 2, 'nothing new, nothing sent');
  net = false; log.report('game', new Error('offline')); tick(); await sleep(5); assert.equal(log.list().length, 1, 'kept for later'); net = true; heard.online(); await sleep(5); assert.equal(all().at(-1), 'offline'); assert.equal(log.list().length, 0); p.end();
}));
test('31: the review page sends nothing', async () => posting(async tick => {
  const log = errors(); log.report('crash', new Error('x')); const p = mount({ log }); tick(); heard.online?.(); await sleep(5); assert.equal(sent.length, 0); assert.equal(log.list().length, 1); p.end();
}));
test('31: switched off, nothing leaves the phone, also what was waiting; the switch is kept', async () => posting(async tick => {
  const store = memory(), log = errors(); net = false; log.report('crash', new Error('waiting')); const p = mount({ store, log, report: true }); await sleep(5);
  p.tap('sheet:settings'); p.tap('set:tab=app'); assert.match(p.html(), /aria-label="Wysyłaj anonimowe błędy" aria-pressed="true"/); p.tap('set:send=false'); await sleep(5); net = true;
  log.report('crash', new Error('while off')); tick(); heard.online(); await sleep(5); assert.equal(sent.length, 0); p.end();
  const q = mount({ store, log, report: true }); await sleep(5); assert.equal(sent.length, 0, 'still off after a new start'); q.tap('sheet:settings'); q.tap('set:tab=app'); assert.match(q.html(), /aria-pressed="false"/); q.tap('set:send=true'); await sleep(5); tick(); await sleep(5); assert.equal(sent.length, 0, 'nothing from before or from the time it was off');
  log.report('crash', new Error('after')); tick(); await sleep(5); assert.deepEqual(all(), ['after']); q.end();
}));
test('31: nothing personal goes along', async () => posting(async () => {
  const ticket = 'ab01'.repeat(8), store = memory({ 'ostoja.name': 'Ola', 'ostoja.online': JSON.stringify({ code: 'ACDEFG', ticket, name: 'Ola' }) }), log = errors();
  log.step('tap who'); const p = mount({ store, log, report: true }); p.st.set.seats = [{ me: 1 }, { open: 1, local: 1, name: 'Zbigniew K.' }]; await sleep(5); sent.length = 0;
  const e = new Error(`Ola, zbigniew k. and ACDEFG with ${ticket} or ola@example.com; Unexpected token 'a', "a secret of Ola" is not valid JSON`); e.stack = `Error: ${e.message}\n    at draw (https://localhost/app.js:2:11)\n    at Ola (app.js:3:1)`;
  log.report('crash', e); heard.online(); await sleep(5); const [entry] = sent[0].list, text = JSON.stringify(entry);
  for (const x of [/\bOla\b/i, /Zbigniew/i, /ACDEFG/, /ab01ab01/, /example\.com/, /secret/]) assert.doesNotMatch(text.replace('at Ola (app.js:3:1)', ''), x);
  assert.match(entry.what, /is not valid JSON/); assert.match(entry.stack, /at draw \(https:\/\/localhost\/app\.js:2:11\)/); assert.deepEqual(Object.keys(entry).sort(), ['count', 'first', 'id', 'kind', 'last', 'screen', 'stack', 'steps', 'version', 'what']); p.end();
}));

// ---- the market day switch (point 28)
test('28: on by default, switched off in the setup: a seven goes straight on; the rules say so', () => {
  const p = mount(); p.tap('go:setup'); assert.match(p.html(), /aria-label="Dzień targowy po siódemce" aria-pressed="true"/); p.st.set.seats = [{ me: 1 }, { bot: 1 }]; p.tap('toroom'); p.tap('start'); assert.equal(R.on(p.st.game.s, 'market'), true);
  p.tap('sheet:pause'); p.tap('go:rules'); assert.match(p.html(), /Potem dzień targowy: każdy/); p.tap('back'); p.end();
  const q = mount(); q.tap('go:setup'); q.tap('set:set.market=false'); q.st.set.seats = [{ me: 1 }, { bot: 1 }]; q.tap('toroom'); q.tap('start'); assert.equal(R.on(q.st.game.s, 'market'), false); q.tap('sheet:pause'); q.tap('go:rules'); assert.doesNotMatch(q.html(), /targow/i); q.tap('back');
  const g = q.st.game; let s = g.s; for (let i = 0; i < 400; i++) { s = { ...g.s, phase: 'roll', turn: 0, rng: i, hands: [hand({ las: 2 }), hand({ gory: 2 })] }; if (R.apply(s, { type: 'roll', player: 0 }).dice.reduce((a, b) => a + b) === 7) break; }
  g.s = s; q.play({ type: 'roll', player: 0 }); assert.equal(g.s.dice[0] + g.s.dice[1], 7); assert.equal(g.s.phase, 'main'); q.end();
  const menu = mount(); menu.tap('go:rules'); assert.match(menu.html(), /Jeśli włączony jest dzień targowy, potem: każdy/); menu.end();
});

// ---- two phones in one real room: the switch, and coming back after the app was closed
const until = async (f, why, ms = 8000) => { for (const end = Date.now() + ms; !f();) { assert.ok(Date.now() < end, `never: ${why}`); await sleep(2); } };
const FAST = { ping: 5000, silent: 20_000, answer: 3000, wake: 500, retry: [5, 10] };
function phones() {
  const relay = OstojaRelay.create({ delay: 0, times: { pause: 1, show: 1, offer: 20_000, frames: 1e9 } });
  const connect = store => onchange => OstojaOnline.create({ url: 'http://page', store, onchange, Socket: relay.Socket, fetch: relay.fetch, times: FAST });
  return { relay, phone: (name, store = memory({ 'ostoja.name': name })) => mount({ store, connect: connect(store) }), room: () => [...relay.rooms.values()][0].room };
}
test('28 online: the host sets it, the waiting room names it, the host changes it there', async () => {
  const { relay, phone, room } = phones(), a = phone('Ola'), b = phone('Kuba'); a.tap('go:online'); a.tap('newroom'); a.tap('set:set.market=false'); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room opens');
  assert.equal(room().data.set.market, false); a.tap('sheet:terms'); assert.match(a.html(), /Dzień targowy po siódemce<\/button><\/p><b>nie</); a.tap('close'); const code = /<b>(\w{6})<\/b>/.exec(a.html())[1]; b.tap('go:online'); b.tap('tojoin'); b.st.code = code; b.tap('enter'); await letIn(a); await until(() => b.st.screen === 'lobby', 'the guest is in'); b.tap('sheet:terms'); assert.match(b.html(), /Dzień targowy po siódemce<\/button><\/p><b>nie</);
  a.tap('sheet:terms'); a.tap('roomset'); assert.match(a.html(), /aria-label="Dzień targowy po siódemce" aria-pressed="false"/); a.tap('set:set.market=true'); a.tap('setroom'); await until(() => room().data.set.market === true && /Dzień targowy po siódemce<\/button><\/p><b>tak</.test(b.html()), 'changed for both');
  a.tap('launch'); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the game starts'); assert.equal(R.on(b.st.game.s, 'market'), true); assert.deepEqual([...a.faults, ...b.faults], []); a.end(); b.end(); relay.end();
});
test('30 online: host and guest close the app in the middle of a game and both come back to their seats', async () => {
  const { relay, phone, room } = phones(); let a = phone('Ola'), b = phone('Kuba'); a.tap('go:online'); a.tap('newroom'); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room opens');
  const code = /<b>(\w{6})<\/b>/.exec(a.html())[1]; b.tap('go:online'); b.tap('tojoin'); b.st.code = code; b.tap('enter'); await letIn(a); await until(() => /Kuba/.test(a.html()), 'the guest is in'); a.tap('launch'); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the game starts');
  assert.equal(a.store.getItem(Save.KEY), null, 'an online game is the server\'s'); const host = room().data.host;
  for (const who of ['host', 'guest', 'both']) {
    const stores = [a.store, b.store], closed = who === 'host' ? [0] : who === 'guest' ? [1] : [0, 1], seats = [a.st.game.s.me, b.st.game.s.me];
    for (const i of closed) [a, b][i].end(); await sleep(20);
    for (const i of closed) { const q = phone('', stores[i]); assert.match(q.html(), /data-a="resume">(<i[^>]*><\/i>)?Wróć do pokoju/, who); assert.equal(q.st.game, null); q.tap('resume'); await until(() => q.st.screen === 'game', `${who}: back in the game`); assert.equal(q.st.game.s.me, seats[i]); if (i) b = q; else a = q; }
    await until(() => room().here().length === 2, 'both here'); assert.equal(room().data.host, host, 'still the same host'); assert.deepEqual([...a.faults, ...b.faults], []);
  }
  a.end(); b.end(); relay.end();
});
test('30 online: a game on the phone waits behind the online one and is still there afterwards', async () => {
  const { relay, phone } = phones(); const solo = table({ store: memory({ 'ostoja.name': 'Ola' }) }); solo.play({ type: 'end', player: 0 }); const kept = solo.store.getItem(Save.KEY); solo.end();
  const a = phone('Ola', solo.store); a.tap('go:online'); a.tap('newroom'); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room'); await addBots(a, 1); a.tap('launch'); await until(() => a.st.screen === 'game', 'the game');
  a.a.end(); const q = phone('', solo.store); let html = q.html(); assert.match(html, /Wróć do pokoju/); assert.match(html, WAITS); q.tap('resume'); await until(() => q.st.screen === 'game', 'back'); assert.equal(q.st.kept, null, 'the save has not been opened'); assert.equal(q.store.getItem(Save.KEY), kept);
  q.tap('sheet:pause'); q.tap('sheet:quit'); q.tap('quit'); html = q.html(); assert.match(html, WAITS); assert.doesNotMatch(html, /Wróć do pokoju/); q.tap('go:saves'); q.tap(`load:${Save.KEY}`); assert.equal(q.st.game.s.players, 3); assert.deepEqual(q.faults, []); q.end(); relay.end();
});
test('16: a long name in the offers table stays on one line, cut with a dot', () => {
  const p = table({ seats: 2, hands: [{ las: 2 }] }), g = p.st.game; g.names = ['Ty', 'Aleksandrowiczka']; p.play({ type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { zboze: 1 } }); p.tap('sheet:trade'); p.tap('tab:gracze'); assert.match(p.html(), /<b class="[^"]*">Aleksandrowicz.*?<\/b>/); g.names = ['Ty', '&#60;b&#62;Ola']; assert.match(p.html(), /<b class="[^"]*">&#60;b&#62;Ola<\/b>/); p.end();
});
test('177: a game from before the new fields opens and draws: every picture number it can carry is there, near, at the closest zoom and in the list of sizes', async () => {
  const { readFileSync, existsSync } = await import('node:fs'), D = new URL('../../design/round10/page/', import.meta.url), size = JSON.parse(/^globalThis\.OSTOJA_PARTS=(\{.*?\})/s.exec(readFileSync(new URL('parts.js', D), 'utf8'))[1]);
  const BEFORE = { las: 4, gory: 2, glina: 1, zboze: 2, owce: 3, pust: 4 }, NOW = { las: 4, gory: 3, glina: 3, zboze: 2, owce: 10, pust: 4 }, there = n => size[n]?.[0] === 384 && size[n][1] > 200 && existsSync(new URL(`parts/${n}.webp`, D)) && existsSync(new URL(`big/${n}.webp`, D));
  for (const [t, n] of Object.entries(NOW)) for (let v = 0; v < Math.max(n, BEFORE[t]); v++) assert.ok(there(`${t}${v}`), `${t}${v}`);
  const p = table(), g = p.st.game, turn = {}; g.s = { ...g.s, map: { ...g.s.map, cells: g.s.map.cells.map(c => ({ ...c, v: (turn[c.t] = (turn[c.t] ?? 0) + 1) % BEFORE[c.t] })) } }; const d = Save.unpack(Save.pack(g, 0)); assert.deepEqual(d.s.map.cells, g.s.map.cells); assert.ok(d.s.map.cells.every(c => there(c.t + c.v))); p.end();
});
