// After a win on the screen (PLAN 321, 323): "Play on?" on one phone and in a room, the watcher's screen, saving, and the switch "Win in the same round".
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../errors.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import './player.js';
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
// A game in which `who` is one town away from the points and on turn; people: how many sit at this phone, the rest are bots.
function table({ people = 1, bots = 3, who = 0, set = {}, store } = {}) {
  const p = mount({ store }), seats = [{ me: 1, name: 'Ala' }, ...['Olek', 'Iga'].slice(0, people - 1).map(name => ({ open: 1, local: 1, name })), ...['Jagna', 'Borys', 'Halka'].slice(0, bots).map(name => ({ bot: 1, name }))]; Object.assign(p.st.set, { size: 'srednia', tales: false, awards: false, scoring: 'wlasne', values: { wies: 1, miasto: 3, droga: 2, porty: 2, kronika: 1 }, seats, ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', turn: who, dice: [3, 5], rolls: [35], target: R.points(g.s, who) + 2, hands: g.s.hands.map((h, i) => hand(i === who ? { gory: 9, zboze: 9 } : {})) }; return p;
}
const win = (p, who = 0) => { const g = p.st.game; p.play({ type: 'build', player: who, kind: 'miasto', place: R.places(g.s, who, 'miasto')[0].id }); p.st.screen = 'result'; p.draw(); };

test('321: alone with bots: won, there is nothing more; lost, there is simply the button, and the game goes on', () => {
  const p = table(); win(p); assert.doesNotMatch(p.html(), /goon|nxt/); assert.equal(p.store.getItem(Save.KEY), null); p.end();
  const q = table({ who: 1 }); win(q, 1); const html = q.html(); assert.match(html, /data-a="goon"/); assert.doesNotMatch(html, /nxt/); assert.match(html, /<div class="rest/); assert.match(html, /data-a="island"[^>]*><i class="ic i-k-wyspa/); assert.match(html, /data-a="again"/);
  q.tap('goon'); assert.equal(q.st.screen, 'game'); const s = q.st.game.s; assert.equal(s.over, null); assert.equal(s.won[0].player, 1); assert.doesNotMatch(q.see(), /data-a="who:1"/, 'who has finished is gone from the row'); for (const i of [0, 2, 3]) assert.match(q.see(), new RegExp(`data-a="who:${i}"`)); assert.match(q.see(), /Gramy dalej o 2\. miejsce/); assert.ok(Save.unpack(q.store.getItem(Save.KEY)).s.won, 'saved as it goes on');
  q.tap('sheet:pause'); assert.doesNotMatch(q.html(), /giveup/); q.tap('sheet:halt'); q.tap('halt'); assert.equal(q.st.screen, 'result'); assert.equal(q.st.game.s.over.reason, 'koniec'); assert.match(q.html(), /<s>2\.<\/s>/); assert.equal(q.store.getItem(Save.KEY), null); assert.deepEqual(q.faults, []); q.end();
});
test('321, 383: several people on one phone: whoever holds it decides, nobody votes in front of the others, no points before it is decided', () => {
  const p = table({ people: 3, bots: 1 }); win(p); let html = p.html(); assert.match(html, /class="nxt"[^>]*>Gracie dalej/); assert.doesNotMatch(html, /<div class="rest|sheet:stats|vote:|cnts/); assert.ok(!p.store.getItem(Save.LAST));
  p.tap('goon'); assert.equal(p.st.screen, 'game'); assert.ok(p.st.game.veil); assert.deepEqual(p.faults, []); p.end();
  const q = table({ people: 2, bots: 1 }); win(q); q.tap('halt'); assert.match(q.html(), /<div class="rest/); assert.doesNotMatch(q.html(), /goon|nxt/); assert.ok(q.store.getItem(Save.LAST)); assert.equal(q.store.getItem(Save.KEY), null); q.end();
});
test('321: everybody at this phone has won: only bots are left, so that was it', () => {
  const p = table({ people: 2, bots: 2 }); win(p); p.tap('goon'); const g = p.st.game; g.s = { ...g.s, turn: 1, phase: 'main', target: R.points(g.s, 1) + 2, hands: g.s.hands.map(() => hand({ gory: 9, zboze: 9 })) }; win(p, 1); assert.equal(g.s.over.reason, 'koniec'); assert.deepEqual(g.s.over.places.slice(0, 2), [1, 2]); assert.doesNotMatch(p.html(), /goon/); p.end();
});
test('321: the app is closed while it is not decided: the game waits with its question; "Menu" ends it', () => {
  const p = table({ people: 2, bots: 1 }); win(p); p.end(); const q = mount({ store: p.store }); q.tap('go:saves'); assert.match(q.html(), /Gracie dalej\?/); q.tap(`load:${Save.KEY}`); assert.equal(q.st.screen, 'result'); assert.match(q.html(), /class="nxt/); q.tap('goon'); assert.equal(q.st.game.s.over, null); q.end();
  const r = mount({ store: q.store }); assert.equal(r.st.game.s.won.length, 1); r.end(); const t = table({ who: 1 }); win(t, 1); t.tap('home'); assert.equal(t.store.getItem(Save.KEY), null); assert.ok(OstojaSave.unpackEnd(t.store.getItem(Save.LAST))); t.tap('sheet:mgear'); t.tap('past'); assert.doesNotMatch(t.html(), /goon/); assert.deepEqual([...q.faults, ...r.faults, ...t.faults], []); t.end();
  const good = p.store.getItem(Save.KEY) && JSON.parse(q.store.getItem(Save.KEY)); for (const f of [d => { d.s.won[0].player = 9; }, d => { d.s.won = 'x'; }, d => { d.s.won.push(d.s.won[0]); }, d => { d.s.won[0].place = 'a'; }]) { const d = JSON.parse(JSON.stringify(good)); f(d); assert.throws(() => Save.unpack(JSON.stringify(d)), /bad save/); }
});
test('323: the switch, the line for whoever has the points, and a shared win with different points', () => {
  const p = mount(); p.tap('go:setup'); assert.match(p.html(), /Wygrana w tej samej rundzie/); p.tap('set:set.even=true'); assert.equal(p.st.set.even, true); p.end();
  const q = table({ bots: 2, set: { even: true } }), g = q.st.game; assert.equal(g.s.even, true); q.play({ type: 'build', player: 0, kind: 'miasto', place: R.places(g.s, 0, 'miasto')[0].id }); assert.equal(g.s.over, null); g.say = ''; g.cards = []; assert.match(q.see(), /Runda toczy się do końca/); q.DO.go('rules'); assert.match(q.html(), /Wygrywa każdy, kto ma co najmniej tyle punktów na końcu rundy/);
  g.s = { ...g.s, over: { reason: 'cel', points: [5, 4, 2], winner: null, draw: true, best: [0, 1], places: [1, 1, 3] } }; q.st.winner = null; q.st.screen = 'result'; const html = q.html(); assert.match(html, /5 punktów[^]*4 punkty/); assert.doesNotMatch(html, /class="big"/); assert.match(html, /<s>3\.<\/s>/); assert.deepEqual(q.faults, []); q.end();
});
// ---- in a room: a pretended connection, the game as the server would send it
test('321 online: a guest votes, the winner waits, the host decides; then the winner watches', async () => {
  const calls = [], c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, saved: () => null, close() {}, wake() {} }; for (const k of ['vote', 'on', 'stop', 'move', 'hold', 'leave']) c[k] = (...a) => { calls.push([k, ...a]); return Promise.resolve({ ok: true }); };
  const p = mount({ connect: on => { c.go = on; return c; } }), push = (what, more) => { Object.assign(c.state, more); c.go(c.state, what); }; p.DO.go('online');
  let s = R.create({ map: OstojaMap.make({ seed: 5 }), players: 3, target: 4, seed: 3, scoring: 'wlasne', values: { wies: 1, miasto: 3, droga: 2, porty: 2, kronika: 1 } }); while (s.phase === 'start') s = R.apply(s, R.legal(s, s.turn)[0]); s = { ...s, phase: 'main', hands: s.hands.map(() => hand({ gory: 3, zboze: 2 })) };
  const seats = ['Ola', 'Kuba', 'Iga'].map((name, i) => ({ who: i + 1, name, hue: i, here: true })), room = (ask, phase = 'over') => ({ phase, host: 1, set: {}, people: seats.map(x => ({ id: x.who, name: x.name })), seats, ...ask ? { ask } : {} });
  push('room', { status: 'playing', me: 2, room: room(null, 'game') }); push('view', { view: R.view(s, 1) }); const won = R.hold(R.apply(s, { type: 'build', player: 0, kind: 'miasto', place: R.places(s, 0, 'miasto')[0].id }));
  push('view', { view: R.view(won, 1) }); await sleep(5); p.st.screen = 'result'; push('room', { room: room({ may: true, mine: null }) }); assert.match(p.html(), /data-a="vote:0"/); assert.doesNotMatch(p.html(), /goon|"halt|<div class="rest|cnts|undefined/); p.tap('vote:1'); assert.deepEqual(calls.at(-1), ['vote', true]);
  push('room', { room: room({ may: true, mine: true }) }); assert.match(p.html(), /Teraz decyduje gospodarz/); assert.match(p.html(), /class="[^"]*mine[^"]*"[^>]*data-a="vote:1"|data-a="vote:1"[^>]*mine/); push('room', { room: room({ may: false, mine: null }) }); assert.match(p.html(), /Gospodarz decyduje/); assert.doesNotMatch(p.html(), /vote:/);
  const poll = (yes, no, wait) => push('room', { host: true, room: room({ yes, no, wait, may: false, mine: null }) });
  const marks = () => [...(p.html().match(/<span class="cnts" aria-hidden="true">(.*?)<\/span>/)?.[1] || '').matchAll(/i-k-(zgoda|nie|pytanie)/g)].map(([, mark]) => mark);
  poll(0, 0, 0); assert.match(p.html(), /goon/); assert.doesNotMatch(p.html(), /cnts/, 'nobody else to ask');
  poll(0, 0, 4); assert.deepEqual(marks(), Array(4).fill('pytanie'));
  poll(1, 0, 3); assert.deepEqual(marks(), ['zgoda', 'pytanie', 'pytanie', 'pytanie']);
  poll(1, 1, 2); assert.deepEqual(marks(), ['zgoda', 'nie', 'pytanie', 'pytanie']);
  assert.match(p.html(), /Za: 1, przeciw: 1, niezdecydowani: 2/);
  poll(0, 0, 8); assert.deepEqual(marks(), Array(8).fill('pytanie'));
  p.tap('goon'); assert.deepEqual(calls.at(-1), ['on']); p.tap('halt'); assert.deepEqual(calls.at(-1), ['stop']);
  const old = p.st.game; push('room', { room: room(null, 'game') }); push('view', { view: R.view(R.proceed(won), 1) }); assert.equal(p.st.game, old, 'the same game goes on'); assert.equal(p.st.screen, 'game'); assert.equal(p.st.game.s.over, null); assert.deepEqual(p.faults, []);
  // The spectator sees the current hand without tapping, and a popup never changes it.
  const playing = R.proceed(won);
  const watching = (turn) => R.view({
    ...playing, turn, hands: [hand(), hand({ gory: 2 }), hand({ gory: 7 })],
    tales: [{}, { wozy: 2 }, { kronika: 1 }], deck: [],
  }, 0);
  push('view', { view: watching(1) });
  const ore = () => p.hud.innerHTML.match(/data-good="gory"[^>]+aria-label="[^"]+: (\d+)"/)?.[1];
  assert.equal(ore(), '2'); assert.doesNotMatch(p.hud.innerHTML, /data-a="sheet:tales"/);
  p.tap('who:2'); assert.equal(ore(), '2'); assert.match(p.page.innerHTML, /Iga/);
  assert.match(p.page.innerHTML, /punkty zwycięstwa/); assert.match(p.page.innerHTML, /punkty zwycięstwa mogą być ukryte w kartach/);
  push('view', { view: watching(2) });
  assert.equal(ore(), '7'); assert.doesNotMatch(p.hud.innerHTML, /data-a="sheet:tales"/);
  p.tap('close');
  // The win notice can still be dismissed.
  push('view', { view: R.view(R.proceed(won), 0) }); assert.match(p.see(), /class="watch"><p>Kończysz na 1\. miejscu\.<br>Jesteś widzem\./); assert.doesNotMatch(p.see(), /data-a="who:0"/); p.tap('unwatch'); assert.doesNotMatch(p.see(), /class="watch"/, 'closed and gone'); push('view', { view: R.view(R.proceed(won), 0) }); assert.doesNotMatch(p.see(), /class="watch"/); p.DO.sheet('trade'); assert.notEqual(p.st.sheet, 'trade'); assert.match(p.st.game.no, /oglądasz/); push('view', { view: R.view(R.stop(R.proceed(won)), 0) }); assert.ok(p.store.getItem(Save.LAST)); assert.deepEqual(p.faults, []); p.end();
});
