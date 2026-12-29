// App review 4, points 14, 15, 18-28, 31 and 48 (ticket r35): the trade stall, the pace of the others, what happens after a roll, own costs, trading before the roll, whole sentences.
import { readFileSync } from 'node:fs'; import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains(t) { return t === this; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: (box, art_, o) => ({ tap: o.tap, W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), sleep = ms => new Promise(ok => real(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = Array.from({ length: 7 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { ...a, a, el, store, faults, row: kids[1], hud: kids[2], page: kids[3], fx: kids[4], builds: kids[6], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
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

const plus = (p, tab, side, ...goods) => { for (const k of goods) p.tap(`plus:${tab}:${side}:${k}`); };
const W = OstojaWords.make('pl'), TEXT = OstojaWords.TEXT, FULL = { las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 };

test('19, 48: three signs, one place at a time; it opens at the players, whatever was open last', () => {
  const store = memory(), p = table({ hands: [FULL], store }); p.tap('sheet:trade'); for (const k of ['port', 'gracze', 'targ']) { p.tap(`tab:${k}`); assert.equal(p.html().match(/aria-pressed="true"[^>]*><img/g).length, 1); assert.match(p.html(), new RegExp(`data-a="tab:${k}"[^>]*aria-pressed="true"`)); assert.equal(p.html().match(/class="mid"/g).length, 1); }
  p.tap('tab:port'); p.tap('close'); p.tap('sheet:trade'); assert.equal(p.st.trade.tab, 'gracze'); p.begin(false); p.st.trade = undefined; p.st.game.s = { ...p.st.game.s, phase: 'main', dice: [3, 5] }; p.DO.sheet('trade'); p.draw(); assert.equal(p.st.trade.tab, 'gracze'); p.end();
  assert.deepEqual(p.faults, []);
});
test('20: several of a good on both sides; a tap adds, the plate under the card takes away, the amount stands on the card', () => {
  const p = table({ hands: [{ las: 3, gory: 1 }] }), g = p.st.game; p.tap('sheet:trade'); p.tap('tab:gracze'); plus(p, 'gracze', 'give', 'las', 'las', 'gory'); plus(p, 'gracze', 'get', 'zboze', 'owce', 'owce');
  assert.match(p.html(), /data-a="plus:gracze:give:las"[^>]*>.*?class="sel [^>]*><s>−2</s); p.tap('minus:gracze:get:owce'); p.tap('swap'); assert.deepEqual([g.s.offers[0].give, g.s.offers[0].get], [{ las: 2, gory: 1 }, { zboze: 1, owce: 1 }]);
  p.tap('newoffer'); for (let i = 0; i < 5; i++) p.DO.plus('gracze:give:las'); assert.equal(p.st.trade.gracze.give.las, 3, 'never more than I have'); p.DO.plus('gracze:get:las'); assert.deepEqual(p.st.trade.gracze.get, {}, 'the same good is not on both sides'); assert.deepEqual(p.faults, []); p.end();
});
test('20: any three: the sixth card counts, and a certain good takes its place again', () => {
  const p = table({ hands: [{ las: 3 }] }), g = p.st.game; p.tap('sheet:trade'); p.tap('tab:gracze'); plus(p, 'gracze', 'give', 'las'); plus(p, 'gracze', 'get', 'owce', 'any', 'any', 'any'); assert.deepEqual(p.st.trade.gracze.get, { any: 3 }); plus(p, 'gracze', 'get', 'owce'); assert.deepEqual(p.st.trade.gracze.get, { owce: 1 }); p.tap('minus:gracze:get:owce'); plus(p, 'gracze', 'get', 'any', 'any', 'any'); p.tap('swap'); assert.deepEqual(g.s.offers[0].get, { any: 3 }); p.end();
});
test('21: what I do not have is red and said: in the window of an offer and in the list', async () => quick(async () => {
  const p = table({ hands: [{ glina: 1 }, { zboze: 3 }], more: { turn: 1 } }), g = p.st.game; p.play({ type: 'offer', player: 1, to: [0], give: { zboze: 1 }, get: { glina: 3 } }); p.run(); assert.equal(p.st.sheet, 'offer');
  assert.match(p.html(), /class="lack"><s>3</); assert.match(p.html(), /Brakuje ci: 2 × glina/); assert.doesNotMatch(p.html(), /data-a="accept/); p.DO.close(); p.tap('sheet:trade'); p.tap('tab:targ'); assert.match(p.html(), /class="lack"><s>3</); assert.doesNotMatch(p.html(), /data-a="agree/);
  g.s = { ...g.s, hands: g.s.hands.map((h, i) => i ? h : hand({ glina: 3 })) }; assert.doesNotMatch(p.html(), /class="lack"/); p.tap(`agree:${g.s.offers[0].id}`); assert.equal(g.s.offers[0].answers[0].yes, true); assert.deepEqual(p.faults, []); p.end();
}));
test('22: one side may be left out: "what do you give for this?", and "what are you looking for?" with nothing said about my goods', () => {
  const p = table({ hands: [{ las: 3 }, { owce: 1 }] }), g = p.st.game; p.tap('sheet:trade'); p.tap('tab:gracze'); assert.doesNotMatch(p.html(), /data-a="swap"/); plus(p, 'gracze', 'get', 'zboze'); assert.match(p.html(), /Oddajesz<\/h5><small>inni powiedzą, za ile</); assert.doesNotMatch(p.html(), /Pomiń/); assert.match(p.html(), />Zapytaj</); p.tap('swap'); assert.deepEqual([g.s.offers[0].give, g.s.offers[0].get], [null, { zboze: 1 }]);
  p.tap('newoffer'); plus(p, 'gracze', 'give', 'las'); plus(p, 'gracze', 'get', 'zboze'); p.tap('minus:gracze:get:zboze'); assert.match(p.html(), /inni powiedzą, co dadzą/); p.tap('swap'); assert.deepEqual([g.s.offers[0].give, g.s.offers[0].get], [{ las: 1 }, null]);
  p.tap('tab:targ'); p.tap('ask'); assert.equal(g.s.offers.length, 2, 'the question stands beside the offer'); assert.deepEqual([g.s.offers[1].give, g.s.offers[1].get], [null, null]); assert.match(p.html(), /myśli/); p.play({ type: 'counter', player: 1, offer: g.s.offers[1].id, give: { owce: 1 }, get: { las: 1 } }); assert.match(p.html(), new RegExp(`data-a="take:${g.s.offers[1].id}:1"`)); assert.deepEqual(p.faults, []); p.end();
});
test('22: a wish stands at the player; "I have it" lays the offer ready; my own can be taken back', () => {
  const p = table({ hands: [{ las: 1 }, { owce: 3 }] }), g = p.st.game; p.play({ type: 'wish', player: 1, give: { owce: 1 }, get: { las: 2 } }); p.tap('sheet:trade'); p.tap('tab:targ'); assert.match(p.html(), /szuka.*odda/s); p.tap('have:1'); assert.deepEqual([p.st.trade.tab, p.st.trade.gracze], ['gracze', { give: { las: 1 }, get: { owce: 1 } }]); assert.equal(g.s.offers.length, 0, 'nothing is sent before I say so');
  p.tap('announce'); assert.deepEqual(g.s.wishes[0], { give: { las: 1 }, get: { owce: 1 } }); assert.match(p.html(), /Ogłaszasz:/); p.tap('hush'); assert.equal(g.s.wishes[0], null); assert.deepEqual(p.faults, []); p.end();
});
test('23, 24: everybody who agrees is shown, I choose one or nobody, a line says what came of it', () => {
  const p = table({ seats: 4, hands: [{ las: 4 }, { zboze: 2 }, { zboze: 2 }, {}] }), g = p.st.game; Object.assign(g.setup.seats[2], { she: false }); const offer = () => { plus(p, 'gracze', 'give', 'las'); plus(p, 'gracze', 'get', 'zboze'); p.tap('swap'); const { id } = g.s.offers[0]; for (const q of [1, 2]) p.play({ type: 'accept', player: q, offer: id }); p.play({ type: 'refuse', player: 3, offer: id }); return id; };
  p.tap('sheet:trade'); p.tap('tab:gracze'); let id = offer(); assert.equal(p.html().match(/data-a="take:/g).length, 2); assert.match(p.html(), /rowp no/); p.tap(`cancel:${id}`); assert.deepEqual([g.s.offers.length, g.s.hands[0].las], [0, 4], 'with nobody');
  id = offer(); p.tap(`take:${id}:2`); assert.deepEqual([g.s.hands[0].las, g.s.hands[0].zboze, g.s.hands[1].las, g.s.hands[2].las], [3, 1, 0, 1]); assert.match(p.html(), /Borys dał ci 1\s×\szboże za 1\s×\sdrewno/); assert.deepEqual(p.faults, []); p.end();
});
test('25: an offer comes over what I am doing, and what I was doing is there again after the answer', async () => quick(async () => {
  const p = table({ hands: [{ las: 9, gory: 9 }, { zboze: 3 }], more: { turn: 1 } }), g = p.st.game; p.tap('sheet:pause'); p.play({ type: 'offer', player: 1, to: [0], give: { zboze: 1 }, get: { las: 1 } }); p.run(); await settle(undefined, 10); assert.equal(p.st.sheet, 'offer'); p.st.popped = 0;
  p.tap(`refuse:${g.s.offers[0].id}`); assert.equal(g.s.offers[0]?.answers[0] ?? 'nie', 'nie'); assert.equal(p.st.sheet, 'pause'); assert.deepEqual(p.faults, []); p.end();
}));
test('26: in a bot\'s turn I offer only to the one on turn', () => {
  const p = table({ seats: 4, hands: [{ las: 4 }], more: { turn: 2 } }), g = p.st.game; p.tap('sheet:trade'); p.tap('tab:gracze'); plus(p, 'gracze', 'give', 'las'); plus(p, 'gracze', 'get', 'zboze'); assert.match(p.html(), /Trafi do: Borys/); p.tap('swap'); assert.deepEqual(g.s.offers[0].to, [2]); p.end();
});
test('20: the harbour changes several goods at once, never more than was paid for', () => {
  const p = table({ hands: [{ las: 9, gory: 4 }] }), g = p.st.game; g.s = { ...g.s, map: { ...g.s.map, ports: [] } }; p.tap('sheet:trade'); p.tap('tab:port'); plus(p, 'port', 'give', 'las', 'las'); assert.equal(p.st.trade.port.give.las, 8); plus(p, 'port', 'give', 'gory'); plus(p, 'port', 'get', 'zboze', 'zboze'); assert.doesNotMatch(p.html(), /data-a="swap"/); assert.match(p.html(), /Wybierz jeszcze 1 surowiec/); plus(p, 'port', 'get', 'owce'); p.DO.plus('port:get:owce'); assert.equal(p.st.trade.port.get.owce, 1);
  p.tap('swap'); assert.deepEqual({ ...hand(), ...g.s.hands[0] }, hand({ las: 1, zboze: 2, owce: 1 })); assert.match(p.html(), /Wymienione: 8\s×\sdrewno, 4\s×\skamień na 2\s×\szboże, 1\s×\sowce/); assert.deepEqual(p.faults, []); p.end();
});
test('the stall keeps its bones whatever is chosen: the same parts, buttons and cards in the same order on every tab', () => {
  const p = table({ hands: [FULL] }), bones = () => p.html().replace(/<div class="cnt">.*?<\/div><\/div>/s, '').match(/<(?:section|h5|img|div class="(?:tb3|mid|hn|gds|pk|two)|button[^>]*class="gd)/g).join(); p.tap('sheet:trade');
  for (const tab of ['port', 'gracze']) { p.tap(`tab:${tab}`); const was = bones(); plus(p, tab, 'give', 'las', 'gory'); assert.equal(bones(), was); plus(p, tab, 'get', 'owce'); assert.equal(bones(), was); p.tap(`minus:${tab}:give:las`); assert.equal(bones(), was); } p.end();
});

test('18: calm by default; the old "quick bots" is carried over as the quickest', () => {
  const p = mount(); assert.equal(p.st.play.pace, 'spokojne'); p.DO.set('play.pace=szybkie'); p.end(); const q = mount({ store: p.store }); assert.equal(q.st.play.pace, 'szybkie'); q.end();
  const old = mount({ store: memory({ 'ostoja.settings': '{"play.fast":true}' }) }); assert.equal(old.st.play.pace, 'bardzo'); old.st.sheet = 'settings'; old.st.tab = 'gra'; assert.match(old.html(), /Tempo ruchów innych.*Spokojne.*Szybkie.*Bardzo szybkie/s); assert.doesNotMatch(old.html(), /Szybkie boty/); old.end();
  const was = mount({ store: memory({ 'ostoja.settings': '{"play.fast":false}' }) }); assert.equal(was.st.play.pace, 'spokojne'); was.end();
});
// What the layer over the map is asked to show, in order.
const watched = async f => { const keep = { ...OstojaFx }, dice = globalThis.OstojaDice, frame = globalThis.requestAnimationFrame, log = []; let land; globalThis.requestAnimationFrame = () => 0; globalThis.OstojaDice = { roll: () => ({ shown: new Promise(ok => { land = ok; }), gone: new Promise(() => {}), stop() { log.push('dice hurried'); land(); } }) };
  Object.assign(OstojaFx, { can: () => true, word: (_, t) => log.push(t), harvest: async () => { log.push('fly'); }, pass: (_, l) => l.length && log.push(['pass', l]), hurry: () => log.push('hurried') }); try { return await f(log, () => land()); } finally { Object.assign(OstojaFx, keep); globalThis.OstojaDice = dice; globalThis.requestAnimationFrame = frame; } };
const roll = (p, want) => { const g = p.st.game; g.s = { ...g.s, phase: 'roll', dice: null }; for (let rng = 1; ; rng++) { const s = R.apply({ ...g.s, rng }, { type: 'roll', player: g.s.turn }), got = (s.last.find(e => e.type === 'harvest')?.got || []).some(x => Object.values(x || {}).some(Boolean)); if (s.dice[0] + s.dice[1] !== 7 && got === want) { g.s = { ...g.s, rng }; break; } } };
test('27: after a roll the dice, the light, then the goods; "Nikt nic nie dostał" when the fields give nobody anything; a tap hurries it', async () => watched(async (log, land) => {
  const p = table(); p.a.V.glow = l => log.push(`light ${l.length > 0}`); roll(p, true); p.play({ type: 'roll', player: 0 }); await settle(undefined, 3); assert.deepEqual(log, []); land(); await sleep(20); assert.deepEqual(log, ['light true'], 'a breath between'); await sleep(600); assert.deepEqual(log, ['light true', 'fly']);
  log.length = 0; roll(p, false); p.play({ type: 'roll', player: 0 }); land(); await sleep(20); assert.ok(log.includes('Nikt nic nie dostał'), `${log}`); assert.ok(!log.includes('fly')); await sleep(1300);
  log.length = 0; roll(p, true); p.play({ type: 'roll', player: 0 }); await wait(); p.a.V.tap(0, 0, 60); await sleep(30); assert.ok(log.includes('dice hurried') && log.includes('fly'), `${log}`); assert.deepEqual(p.faults, []); p.end();
}));
test('28: goods that are paid leave the hand in sight, and what a trade brings comes from the one who gave it', async () => watched(async log => {
  const at = (left, top) => ({ getBoundingClientRect: () => ({ left, top, width: 40, height: 60 }) }), p = table({ hands: [FULL, { owce: 2 }] }), g = p.st.game; p.hud.querySelector = s => at(M.GOODS.findIndex(k => s.includes(`"${k}"`)) * 50, 500); p.fx.getBoundingClientRect = () => ({ left: 0, top: 0, width: 340 }); p.row.querySelector = () => at(100, 0); p.row.querySelectorAll = () => [at(0, 0), at(100, 0), at(200, 0)];
  p.play({ type: 'build', player: 0, kind: 'droga', place: R.places(g.s, 0, 'droga')[0].id }); await sleep(5); assert.deepEqual(log[0]?.[1].map(c => [c.good, c.n]), Object.entries(R.cost(g.s).droga)); assert.ok(log[0][1].every(c => c.from.y > 400));
  log.length = 0; p.play({ type: 'bank', player: 0, give: 'gory', get: 'owce' }); await sleep(5); assert.deepEqual(log[0][1].map(c => c.good), ['gory', 'owce']); assert.ok(log[0][1][0].from.y > 400 && log[0][1][1].from.y < 400); assert.deepEqual(p.faults, []); p.end();
}));

test('280: own points: they begin as the usual ones, a tap changes them within their limits, and back; the game is played with them', () => {
  const p = mount(), was = p.st.set.values; p.DO.go('setup'); assert.equal(was, null); assert.match(p.html(), /Punktacja/); assert.doesNotMatch(p.html(), /data-a="sheet:scoring"/); p.DO.set('set.scoring=wlasne'); p.tap('sheet:scoring'); assert.deepEqual(p.st.set.values, { wies: 1, miasto: 2, droga: 2, porty: 2, kronika: 1, port: 0 });
  assert.doesNotMatch(p.html(), /data-a="worse:wies"/, 'a village gives at least 1'); for (let i = 0; i < 9; i++) p.DO.worse('droga'); for (let i = 0; i < 9; i++) p.DO.better('porty'); p.tap('better:wies'); p.tap('better:wies'); assert.deepEqual(p.st.set.values, { wies: 3, miasto: 3, droga: 0, porty: 5, kronika: 1, port: 0 }); p.tap('worse:miasto'); assert.equal(p.st.set.values.wies, 2, 'a village never gives more than a town');
  p.tap('usual'); assert.equal(p.st.set.values.miasto, 2); p.tap('better:miasto'); p.st.set.awards = false; assert.doesNotMatch(p.html(), /better:droga/); p.st.set.awards = true; p.tap('close'); p.tap('toroom'); p.tap('sheet:terms'); const goal = /<b>(\d+) przy 4 graczach/.exec(p.html())[1]; p.tap('close');
  p.tap('start'); assert.equal(R.worth(p.st.game.s).miasto, 3); assert.equal(p.st.game.s.target, +goal); assert.deepEqual(p.faults, []); p.end(); const q = mount({ store: p.store }); q.DO.go('setup'); assert.deepEqual([q.st.set.scoring, q.st.set.values.miasto], ['wlasne', 3]); q.DO.go('rules'); assert.match(q.html(), /Wioska to 1 punkt, miasto 3\./); q.end();
});
test('15: own costs: they begin as the usual ones, a tap makes a thing dearer or cheaper, always 1 to 7 goods; the game is played with them', () => {
  const p = mount(); p.DO.go('setup'); assert.match(p.html(), /klasyczne/); assert.doesNotMatch(p.html(), /data-a="sheet:costs"/); p.DO.set('set.costs=wlasne'); p.tap('sheet:costs'); assert.deepEqual(p.st.set.own.miasto, M.COSTS.klasyczne.miasto);
  p.tap('thing:droga'); p.tap('cheaper:droga:las'); assert.deepEqual(p.st.set.own.droga, { glina: 1 }); p.tap('cheaper:droga:glina'); assert.deepEqual(p.st.set.own.droga, { glina: 1 }, 'nothing is free'); for (let i = 0; i < 9; i++) p.DO.dearer('droga:owce'); assert.deepEqual(p.st.set.own.droga, { glina: 1, owce: 6 }); p.tap('close');
  Object.assign(p.st.set, { size: 'srednia' }); p.tap('toroom'); p.tap('start'); assert.deepEqual(R.cost(p.st.game.s).droga, { glina: 1, owce: 6 }); assert.deepEqual(p.faults, []); p.end(); const q = mount({ store: p.store }); q.DO.go('setup'); assert.deepEqual([q.st.set.costs, q.st.set.own.droga], ['wlasne', { glina: 1, owce: 6 }]); q.end();
});
test('14: trading and building before the roll, when the game was made so: build and trade are open, the turn cannot end, then the dice', () => {
  for (const early of [false, true]) { const p = table({ hands: [FULL], set: { early }, more: { phase: 'roll', dice: null } }), g = p.st.game, open = k => p.see().includes(`data-a="sheet:${k}"`); assert.match(p.see(), /data-a="roll"/); assert.match(p.see(), /endt off/); p.DO.end(); assert.equal(g.s.turn, 0);
    if (early) { assert.ok(open('build') && open('trade')); p.tap('sheet:build'); p.tap('aim:droga'); g.mode.at = g.mode.places[0]; p.tap('put'); assert.equal(g.s.hands[0].las, 8); p.tap('sheet:trade'); p.tap('tab:gracze'); plus(p, 'gracze', 'give', 'las'); plus(p, 'gracze', 'get', 'owce'); p.tap('swap'); assert.equal(g.s.offers.length, 1); p.tap('close'); p.tap('roll'); assert.notEqual(g.s.phase, 'roll'); }
    else assert.equal(R.acting(g.s), false); assert.deepEqual(p.faults, []); p.end(); }
});

test('31: whole sentences with the right gender, and without one when it is not known', () => {
  assert.equal(W.say('build.miasto', { who: 'Borys', she: false }), 'Borys zbudował miasto'); assert.equal(W.say('build.miasto', { who: 'Jagna', she: true }), 'Jagna zbudowała miasto'); assert.equal(W.say('build.miasto', { who: 'Ola' }), 'Ola: nowe miasto'); assert.throws(() => W.say('nothing like this'), /no words/);
  for (const [k, v] of Object.entries(TEXT).map(([k, v]) => [k, v[0]])) if (Array.isArray(v)) { assert.equal(v.length, 3, k); const slots = s => (s.match(/\{\w+\}/g) || []).sort().join(); assert.equal(slots(v[0]), slots(v[1]), k); assert.equal(slots(v[0]), slots(v[2]), k); }
  const p = table({ hands: [{}, FULL, FULL], seats: 3 }), g = p.st.game; Object.assign(g.setup.seats[1], { she: true }); Object.assign(g.setup.seats[2], { she: false }); for (const [t, who, say] of [[1, 'Jagna', 'Jagna zbudowała drogę'], [2, 'Borys', 'Borys zbudował drogę']]) { g.s = { ...g.s, turn: t }; p.play({ type: 'build', player: t, kind: 'droga', place: R.places(g.s, t, 'droga')[0].id }); p.draw(); assert.ok(p.builds.innerHTML.includes(`aria-label="${say}"`), `${who}: ${p.builds.innerHTML}`); } assert.deepEqual(p.faults, []); p.end();
});
test('31: no key is asked for that has no words, and none lies unused', () => {
  const src = ['app.js', 'trade.js', 'costs.js', 'crib.js', 'tales.js', 'stats.js', 'harvest.js', 'points.js', 'player.js', 'fieldinfo.js', 'extras.js', 'history.js', 'hints.js', 'tutorial.js'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n'), keys = Object.keys(TEXT), said = [...src.matchAll(/(?:\bsay|\bw|\bW|W\.say)\(\s*'([\w.-]+)'/g)].map(m => m[1]).filter(k => /^[a-z]+(\.|$)/.test(k)); for (const k of said) assert.ok(keys.includes(k), `no words: ${k}`);
  const dynamic = [...src.matchAll(/`([a-z.]+\.)\$\{/g)].map(m => m[1]).concat([...src.matchAll(/choices\('(\w+)'/g)].map(m => `${m[1]}.`)); const rep = readFileSync(new URL('report.js', import.meta.url), 'utf8'), own = [...rep.matchAll(/`([a-z.]+\.)\$\{/g)].map(m => `rep.${m[1]}`);      // the report asks for its words without their "rep."
  for (const k of keys) assert.ok(k.startsWith('rep.') && (rep.includes(`'${k.slice(4)}'`) || own.some(d => k.startsWith(d))) || src.includes(`'${k}'`) || dynamic.some(d => k.startsWith(d)), `unused: ${k}`);
});
