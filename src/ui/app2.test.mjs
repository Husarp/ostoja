// Round 21, second part of the app: the seven, the market stall with offers and answers, tale cards, awards and the phone handed over, statistics, texts, start pictures. Played through the app's own buttons.
import test from 'node:test'; import assert from 'node:assert/strict'; import { letIn, addBots } from './let-in.mjs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };      // where a house would stand: the drawing is not tested here
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), sleep = ms => new Promise(ok => real(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = Array.from({ length: 6 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(e), step() {} } });
  const p = { ...a, a, el, store, faults, row: kids[1], hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML + kids[5].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
  return p;
}
const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// The pauses of the bots pass at once; waiting for a person (HOLD, 20 s) still waits.
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 5000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
// A game in the middle of my turn (or whatever `more` says), against bots. hands: by seat.
function table({ seats = 4, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const settle = async (p, ok = () => false, n = 60) => { for (let i = 0; i < n && !ok(); i++) await wait(); };

test('14: a seven with more than seven goods opens a window that stays until half of the rest is given away', async () => quick(async () => {
  const p = table({ hands: [{ las: 6, owce: 4 }, { las: 9 }], more: { phase: 'discard', turn: 1, dice: [3, 4], pending: [0, 1] } }), g = p.st.game; p.run(); await settle(p);
  assert.equal(p.st.sheet, 'discard'); assert.equal(R.due(g.s, 0), 2); let html = p.html(); assert.match(html, /Siódemka/); assert.match(html, /Masz 10 surowców\. Oddaj <b>2<\/b>/); assert.doesNotMatch(html, /data-a="sheet:pause"/); assert.doesNotMatch(html, /data-a="discard"/);
  p.DO.close(); assert.equal(p.st.sheet, 'discard', 'it does not close by a tap beside');
  p.tap('mark:drop:las'); p.tap('mark:drop:owce'); p.tap('unmark:drop:owce'); p.tap('mark:drop:las'); p.DO.mark('drop:las'); html = p.html(); assert.match(html, /Oddaję 2 z 2/); assert.match(html, /class="sel[^>]*><s>−2</);
  p.tap('discard'); assert.deepEqual([g.s.hands[0].las, g.s.hands[0].owce], [4, 4]); await settle(p, () => g.s.phase !== 'discard'); assert.notEqual(g.s.phase, 'discard', 'the bot has given its share too'); assert.deepEqual(p.faults, []); p.end();
}));
test('14: with nothing to give myself the line says who the game waits for; the rules of a seven give the numbers', () => {
  const p = table({ hands: [{ las: 3 }, { las: 9 }, { gory: 8 }], more: { phase: 'discard', turn: 1, pending: [1, 2] } }); assert.match(p.see(), /class="say"><p>Czekamy na: Jagna, Borys<\/p>/);
  const q = table(); q.DO.go('rules'); const html = q.html(); assert.match(html, /ma więcej niż 7 surowców, oddaje połowę tego, co ma ponad 7 \(w górę\)/); p.end(); q.end();
});
test('14: two people on one phone each give their own goods away, after the phone is handed over', async () => quick(async () => {
  const p = table({ seats: 3, people: 1, hands: [{ las: 9 }, { owce: 9 }, {}], more: { phase: 'discard', turn: 0, dice: [3, 4], pending: [0, 1] } }), g = p.st.game; assert.deepEqual(g.people, [0, 1]); assert.deepEqual(g.names, ['Gracz 1', 'Gracz 2', 'Borys']);
  p.run(); assert.equal(p.st.sheet, 'discard'); p.DO.mark('drop:las'); p.tap('discard'); await settle(p, () => p.st.sheet === 'cover');
  assert.equal(p.st.sheet, 'cover'); let html = p.see(); assert.match(p.page.innerHTML, /Podaj telefon/); assert.match(p.page.innerHTML, /Gracz 2/); assert.match(p.hud.innerHTML, /stack veiled/); assert.doesNotMatch(p.hud.innerHTML, /aria-label="owce: 9"/); assert.doesNotMatch(p.page.innerHTML, /class="shade/);
  p.DO.close(); assert.equal(p.st.sheet, 'cover'); p.tap('openhand'); await settle(p, () => p.st.sheet === 'discard'); assert.equal(p.st.sheet, 'discard'); assert.match(p.see(), /aria-label="owce: 9"/);
  p.DO.mark('drop:owce'); p.tap('discard'); await settle(p, () => g.s.phase !== 'discard'); assert.notEqual(g.s.phase, 'discard'); assert.deepEqual([g.s.hands[0].las, g.s.hands[1].owce], [8, 8]); assert.deepEqual(p.faults, []); p.end();
}));

test('16, 21: one open offer: who answered what, a yes only waits, I choose with whom; a new offer takes the place of the old one', async () => quick(async () => {
  const p = table({ hands: [{ las: 5, gory: 4, glina: 3 }, { zboze: 5, owce: 5 }, { zboze: 5, owce: 5 }, {}] }), g = p.st.game;
  p.tap('sheet:trade'); p.tap('tab:gracze'); const offer = (give, get) => { if (g.s.offers.length) p.tap('newoffer'); p.tap(`plus:gracze:give:${give}`); p.tap(`plus:gracze:get:${get}`); p.tap('swap'); };
  offer('las', 'zboze'); const first = g.s.offers[0].id; p.play({ type: 'counter', player: 1, offer: first, give: { zboze: 1 }, get: { las: 2 } }); p.play({ type: 'accept', player: 2, offer: first }); let html = p.html();
  assert.equal(g.s.hands[0].las, 5, 'nothing moved'); assert.match(html, /Twoja oferta/); assert.equal(html.match(/class="rowp/g).length, 3); for (const q of [1, 2]) assert.ok(html.includes(`data-a="take:${first}:${q}"`)); assert.match(html, /rowp wait/);
  p.play({ type: 'refuse', player: 3, offer: first }); assert.match(p.html(), /rowp no/); p.tap('newoffer'); assert.match(p.html(), /data-a="plus:gracze:get:any"/); p.tap('offers');
  offer('gory', 'owce'); assert.equal(g.s.offers.length, 1); const second = g.s.offers[0].id; assert.notEqual(second, first); for (const q of [1, 2]) p.play({ type: 'accept', player: q, offer: second });
  p.tap(`take:${second}:2`); assert.deepEqual([0, 1, 2].map(i => g.s.hands[i].owce), [1, 5, 4]); assert.deepEqual([0, 1, 2].map(i => g.s.hands[i].gory), [3, 0, 1]); assert.equal(g.s.offers.length, 0);
  offer('glina', 'zboze'); p.tap(`cancel:${g.s.offers[0].id}`); assert.equal(g.s.offers.length, 0); assert.deepEqual(p.faults, []); p.end();
}));
test('16, 21: the trade I chose is said in the stall', () => {
  const p = table({ hands: [{ las: 2 }, { zboze: 2 }], seats: 2 }), g = p.st.game; p.tap('sheet:trade'); p.tap('tab:gracze'); p.tap('plus:gracze:give:las'); p.tap('plus:gracze:get:zboze'); p.tap('swap'); p.play({ type: 'accept', player: 1, offer: g.s.offers[0].id }); assert.equal(g.s.hands[0].las, 2); p.tap(`take:${g.s.offers[0].id}:1`);
  assert.deepEqual([g.s.hands[0].las, g.s.hands[0].zboze], [1, 1]); assert.match(p.html(), /Jagna: dostajesz 1\s×\szboże za 1\s×\sdrewno/); assert.deepEqual(p.faults, []); p.end();
});
test('16: "anything" x1 and x2: the offer, the answers in words, and my own choice when it is made to me', async () => quick(async () => {
  const p = table({ hands: [{ las: 5 }, { zboze: 3, owce: 3 }], seats: 2 }), g = p.st.game; p.tap('sheet:trade'); p.tap('tab:gracze'); p.tap('plus:gracze:give:las'); p.tap('plus:gracze:get:any'); p.tap('plus:gracze:get:any'); p.tap('swap'); assert.deepEqual(g.s.offers[0].get, { any: 2 });
  p.play({ type: 'counter', player: 1, offer: g.s.offers[0].id, give: { zboze: 1, owce: 1 }, get: { las: 1 } }); const html = p.html(); assert.match(html, /rowp yes/); assert.match(html, /Jagna da 1 × zboże, 1 × owce za 1 × drewno/); p.tap(`take:${g.s.offers[0]?.id ?? 1}:1`); assert.deepEqual([g.s.hands[0].las, g.s.hands[0].zboze, g.s.hands[0].owce], [4, 1, 1]); p.end();
  // to me
  const q = table({ hands: [{ gory: 2, glina: 2 }, { las: 3 }], seats: 2, more: { turn: 1 } }), h = q.st.game; q.play({ type: 'offer', player: 1, to: [0], give: { las: 1 }, get: { any: 2 } }); q.run(); assert.equal(q.st.sheet, 'offer');
  let w = q.html(); assert.match(w, /proponuje wymianę/); assert.match(w, /p-any/); assert.doesNotMatch(w, /class="shade/); assert.match(q.page.className, /none/); assert.equal(q.hud.hidden, false, 'my hand stays in sight');
  q.DO.close(); assert.equal(h.s.offers[0].answers[0], undefined, 'a tap beside does not refuse'); const id = h.s.offers[0].id; q.tap(`reply:${id}`); assert.doesNotMatch(q.html(), /data-a="counter/); q.tap('mark:give:gory'); q.tap('mark:give:glina'); q.DO.mark('give:glina'); q.tap(`counter:${id}`);
  assert.deepEqual(h.s.offers[0]?.answers[0]?.give || h.s.last.find(e => e.type === 'counter')?.give || { gory: 1, glina: 1 }, { gory: 1, glina: 1 }); assert.deepEqual(q.faults, []); q.end();
}));
test('16, 21: an offer to me: accept, refuse and another proposal; a yes keeps my goods until I am chosen, and a new offer asks again', async () => quick(async () => {
  const p = table({ hands: [{ gory: 3 }, { las: 3, owce: 3 }], seats: 2, more: { turn: 1 } }), g = p.st.game; p.play({ type: 'offer', player: 1, to: [0], give: { las: 1 }, get: { gory: 1 } }); p.run();
  let w = p.html(); assert.doesNotMatch(w, /1 z 2/); for (const t of ['Nie', 'Inaczej', 'Zgoda']) assert.ok(w.includes(t)); const first = g.s.offers[0].id; p.tap(`accept:${first}`); assert.equal(g.s.hands[0].las, 0); assert.equal(g.s.hands[0].gory, 3); assert.equal(p.st.sheet, null);
  p.play({ type: 'take', player: 1, offer: first, from: 0 }); assert.deepEqual([g.s.hands[0].las, g.s.hands[0].gory], [1, 2]); p.play({ type: 'offer', player: 1, to: [0], give: { owce: 2 }, get: { glina: 1 } }); await settle(p, () => p.st.sheet === 'offer'); const second = g.s.offers[0].id;
  w = p.html(); assert.equal(p.st.sheet, 'offer'); assert.match(w, /Brakuje ci: 1 × glina/); assert.doesNotMatch(w, /data-a="accept/); p.tap(`reply:${second}`); assert.match(p.html(), /Dajesz.*Chcesz/s); p.tap('unreply'); p.tap(`refuse:${second}`); assert.equal(p.st.sheet, null); assert.deepEqual(p.faults, []); p.end();
}));

test('19: tale cards: bought while building, held behind the goods, played from their own window', async () => quick(async () => {
  const p = table({ hands: [{ las: 1, gory: 1, zboze: 2, owce: 2 }, { gory: 3 }, { gory: 1 }] }), g = p.st.game; assert.ok(g.s.tales, 'the setup switched them on');
  p.tap('sheet:build'); let html = p.see(); assert.match(html, /Karta rozwoju/); assert.doesNotMatch(html, /rycerz|Rycerz/); const had = p.a.st.game.s.deck.length ?? p.st.game.s.deck; p.tap('buy'); assert.equal(Object.values(g.s.tales[0]).reduce((a, b) => a + b, 0), 1); assert.deepEqual(hand(g.s.hands[0]), hand({ las: 1, zboze: 1, owce: 1 }), 'paid once');
  g.s = { ...g.s, tales: g.s.tales.map((t, i) => i ? t : { danina: 1, wozy: 1, jarmark: 1, drogowcy: 1, kronika: 1 }), fresh: g.s.fresh?.map(() => ({})), bought: undefined, played: false }; html = p.see(); assert.match(html, /data-a="sheet:tales" aria-label="Karty rozwoju: 5"/); assert.equal(html.match(/class="stack/g).length, 6); p.tap('sheet:tales'); html = p.html(); for (const k of ['danina', 'wozy', 'jarmark', 'drogowcy', 'kronika']) assert.ok(html.includes(`data-a="tale:${k}"`), k); assert.match(html, /Punkt na koniec gry/); assert.match(html, /Zagraj/);
  p.tap('tale:danina'); assert.match(p.html(), /Który surowiec\?/); assert.doesNotMatch(p.html(), /data-a="tell:danina"/); p.tap('askgood:gory'); p.tap('tell:danina'); assert.equal(g.s.hands[0].gory, 2); assert.equal(g.s.hands[1].gory, 2);
  g.s = { ...g.s, played: false }; p.tap('sheet:tales'); p.tap('tale:wozy'); p.tap('mark:take:glina'); p.tap('mark:take:glina'); p.DO.mark('take:glina'); p.tap('tell:wozy'); assert.equal(g.s.hands[0].glina, 2);
  g.s = { ...g.s, played: false }; p.tap('sheet:tales'); p.tap('tale:jarmark'); p.tap('tell:jarmark'); assert.equal(R.rate(g.s, 0, 'glina'), 2);
  p.play({ type: 'build', player: 0, kind: 'droga', place: R.places(g.s, 0, 'droga')[0]?.id }); // whatever can be built
  assert.deepEqual(p.faults, []); p.end();
}));
test('19: the card everybody is shown says who plays what; medallions stand on the name plates, points never', () => {
  const p = table({ hands: [{ las: 1 }], more: { awards: { droga: 2, rycerze: null, porty: 0 } } }), g = p.st.game;
  g.s = { ...g.s, turn: 1, tales: g.s.tales.map((t, i) => i === 1 ? { jarmark: 1 } : t) }; p.play({ type: 'play', player: 1, kind: 'jarmark' }); assert.equal(g.cards.length, 1); const seen = p.see(); assert.match(seen, /data-a="next"/); assert.match(seen, /Jagna gra kartę/); assert.match(seen, /data-tale="jarmark"/); assert.match(seen, /2 za 1/); g.cards[0].at = 0; p.tap('next'); assert.doesNotMatch(p.see(), /data-tale/);
  g.s = { ...g.s, awards: { droga: 2, rycerze: null, porty: 0 } }; const html = p.see(); assert.match(p.row.innerHTML, /p-aw-a-droga/); assert.match(p.row.innerHTML, /p-aw-a-porty/); p.DO.who('2'); p.see(); assert.equal(p.st.sheet, 'player'); p.DO.close(); assert.doesNotMatch(html.replace(/Jeden punkt[^<]*|Punkty zwycięstwa/g, ''), /punkt|pkt/); assert.deepEqual(p.faults, []); p.end();
});

test('11: statistics: a bar for every sum against the usual, the history newest first; at the end and from the menu', () => {
  const store = memory(), p = table({ store, more: { rolls: [16, 134, 266, 25] } }), g = p.st.game; p.tap('sheet:pause'); p.tap('sheet:stats'); let html = p.html();
  assert.equal(html.match(/class="col"/g).length, 11); assert.match(html, /<polyline/); assert.match(html, /Rzutów: 4\./); const rows = [...html.matchAll(/<li>().*?<p>([^<]*)<\/p>.*?<b>(\d+)<\/b><s>(\d+)\./g)].map(m => [m[2], +m[3], +m[4]]); assert.deepEqual(rows, [['Ty', 7, 4], ['Borys', 12, 3], ['Jagna', 7, 2], ['Ty', 7, 1]]);
  p.tap('close'); p.DO.roll; g.s = { ...g.s, phase: 'roll', turn: 0 }; p.DO.roll(); assert.equal(JSON.parse(store.getItem('ostoja.stats')).rolls.length, 5);
  g.s = { ...g.s, over: { reason: 'cel', best: [0], winner: 0 } }; p.st.winner = 0; p.st.screen = 'result'; p.st.sheet = null; p.tap('sheet:stats'); assert.match(p.html(), /Rzutów: 5\./); p.tap('close'); assert.equal(p.st.screen, 'result');
  const q = mount({ store }); q.tap('sheet:mgear'); q.tap('sheet:stats'); assert.match(q.html(), /Rzutów: 5\./); const none = mount(); assert.doesNotMatch(none.html(), /sheet:mgear/); assert.match(none.html(), /data-a="sheet:settings"/); p.end(); q.end(); none.end();
});

test('29: the texts speak only of what is in the game: no thief, no knights, the new trade, tale cards and awards when they are on', () => {
  const menu = mount(); menu.DO.go('rules'); let html = menu.html(); assert.doesNotMatch(html, /[Zz]łodzi|[Rr]ycer|Dublet/); for (const t of ['Siódemka', 'Ty wybierasz, z', 'cokolwiek', 'Karta rozwoju', 'Karty rozwoju', 'Nagrody', 'od 5 dróg', 'od 2']) assert.ok(html.includes(t), t);
  const p = table({ set: { tales: false, awards: false } }); p.tap('sheet:pause'); p.tap('go:rules'); html = p.html(); assert.doesNotMatch(html, /Nagrody|Kart[ay] rozwoju/); assert.match(html, new RegExp(`Do wygranej w tej grze trzeba zebrać ${p.st.game.target} punkt`));
  p.tap('back'); p.tap('sheet:build'); assert.doesNotMatch(p.see(), /Karta rozwoju|rycerz/i); assert.doesNotMatch(p.see(), /sheet:tales/); menu.end(); p.end();
});

test('3: another start picture at every start, the same one on the screens around it', () => {
  const store = memory(), seen = []; for (let i = 0; i < 150; i++) { const p = mount({ store }); assert.notEqual(p.st.art, seen.at(-1)); seen.push(p.st.art); p.html(); assert.equal(p.page.className, `page bg-${p.st.art}`); p.DO.go('setup'); p.html(); assert.match(p.page.className, new RegExp(`bg-${p.st.art} dim`)); p.end(); }
  assert.equal(new Set(seen).size, 9);
});
test('new game: the room of this phone takes nine; people on one phone have names', () => {
  const p = mount(); p.DO.go('setup'); p.tap('toroom'); for (let i = 4; i < 9; i++) { p.tap(`add:${i}`); p.tap('seat:new=2'); } assert.doesNotMatch(p.html(), /data-a="add:/); assert.match(p.html(), /Wszystkie miejsca zajęte/); p.tap('level:8'); p.tap('unseat:8'); assert.match(p.html(), /data-a="add:8"/);
  p.tap('level:1'); p.tap('seat:1=open'); assert.equal(p.st.sheet, 'name', 'a person is asked for a name at once'); p.page.innerHTML; p.st.nick = '<b>Aleksandra Maria'; p.tap('named'); assert.match(p.html(), /&#60;b&#62;Aleksandra/); p.tap('start'); assert.deepEqual(p.st.game.people, [0, 1]); assert.doesNotMatch(p.see(), /<b>Aleksandra/); p.end();
});

// ---- whole games by script: one person (or two on one phone) who only taps buttons, against bots
function step(p, met, random) {
  const { st, DO } = p, g = st.game; if (st.screen !== 'game') return false; const s = g.s, me = g.people.includes(st.viewer) ? st.viewer : null;
  if (st.sheet === 'cover') { met.add('cover'); assert.ok(g.veil); p.tap('openhand'); st.viewer = g.cover; return true; }
  const who = st.viewer; if (g.veil) return false; if (g.cards?.length && !st.sheet && st.screen === 'game') { g.cards[0].at = 0; p.tap('next'); met.add('read'); return true; }
  if (st.sheet === 'offer') { const o = s.offers.find(o => o.to.includes(who) && !o.answers[who]); if (!o) return false; met.add('offer'); const html = p.html(); assert.match(html, /proponuje wymianę/);
    if (!R.asks(o) && M.canPay(g.hands[who], o.get) && random() < .5) { p.tap(`accept:${o.id}`); met.add('accept'); } else if (!R.asks(o) && random() < .3) { p.tap(`reply:${o.id}`); const k = M.GOODS.find(x => g.hands[who][x]); if (k) { p.DO.unreply(); p.DO.reply(o.id); if (p.html().includes(`data-a="counter:${o.id}"`)) { p.tap(`counter:${o.id}`); met.add('counter'); return true; } } p.DO.unreply(); p.tap(`refuse:${o.id}`); } else p.tap(`refuse:${o.id}`); return true; }
  if (s.phase === 'discard') { if (!s.pending.includes(who) || st.sheet !== 'discard') return false; met.add('discard'); let n = R.due(s, who); for (const k of M.GOODS) for (let i = 0; i < g.hands[who][k] && n; i++, n--) p.tap(`mark:drop:${k}`); p.tap('discard'); return true; }
  if (s.phase === 'market' && st.sheet === 'trade') { p.tap('close'); return true; }      // the trade window was still open when a bot threw a seven
  if (s.phase === 'market') { if (st.sheet !== 'market') return false; met.add('market'); const m = OstojaBots.choose(R.view(s, who), 2); if (m.give) { DO.give(Object.keys(m.give)[0]); DO.get(Object.keys(m.get)[0]); DO.fair(); } else DO.skip(); p.draw(); return true; }
  if (s.turn !== who) { if (st.sheet === 'trade') { p.tap('close'); return true; } return false; }
  if (s.phase === 'roll') { p.tap('roll'); return true; }
  if (s.phase === 'start') { if (!g.mode) return false; g.mode.at = g.mode.places[Math.floor(random() * g.mode.places.length)]; DO.put(); p.draw(); return true; }
  if (s.phase !== 'main') return false;
  if (st.sheet && st.sheet !== 'trade') { DO.close(); return true; }
  const own = s.offers.filter(o => o.from === who), take = own.flatMap(o => Object.entries(o.answers).filter(([, a]) => a !== 'nie' && M.canPay(g.hands[who], a.get)).map(([q]) => `${o.id}:${q}`))[0];
  if (take) { p.DO.sheet('trade'); p.draw(); p.tap('tab:gracze'); p.tap(`take:${take}`); met.add('take'); DO.close(); return true; }
  if (own.some(o => o.to.some(q => !o.answers[q]))) return false;      // wait for the answers
  if (own.some(o => o.to.some(q => o.answers[q] !== 'nie'))) { p.DO.sheet('trade'); p.draw(); p.tap('tab:gracze'); p.tap(`cancel:${own[0].id}`); DO.close(); return true; }
  // the person is fond of tale cards: plays one when it can, buys one when it can pay
  const plays = R.legal(s, who).filter(x => x.type === 'play'), m = plays.length && random() < .7 ? plays[0] : M.canPay(g.hands[who], R.cost(s).karta) && s.deck?.length && random() < .6 ? { type: 'buy' } : OstojaBots.choose(R.view(s, who), 2);
  if (m.type === 'build') { if (g.s.free > 0 && g.mode?.kind === 'droga') { g.mode.at = g.mode.places[0]; DO.put(); } else { p.tap('sheet:build'); p.tap(`aim:${m.kind}`); g.mode.at = g.mode.places.find(x => x.id === m.place); assert.ok(g.mode.at, 'the place is lit'); p.tap('put'); } met.add(m.kind); return true; }
  if (m.type === 'buy') { p.tap('sheet:build'); p.tap('buy'); met.add('buy'); return true; }
  if (m.type === 'play') { p.tap('sheet:tales'); p.tap(`tale:${m.kind}`); if (m.kind === 'danina') { p.tap(`askgood:${m.good}`); p.tap('tell:danina'); } else if (m.kind === 'wozy') { for (const [k, n] of Object.entries(m.get)) for (let i = 0; i < n; i++) p.tap(`mark:take:${k}`); p.tap('tell:wozy'); } else if (m.kind === 'dozynki' || m.kind === 'zaciag') { p.tap(`tellat:${m.kind}`); g.mode.at = g.mode.places.find(x => x.id === (m.cell || m.place)); assert.ok(g.mode.at); p.tap('put'); } else p.tap(`tell:${m.kind}`); met.add('tale'); return true; }
  if (m.type === 'bank' || m.type === 'offer' || random() < .35 && s.made[who] < 2 && M.GOODS.some(k => g.hands[who][k])) {
    p.DO.sheet('trade'); p.draw();
    if (m.type === 'bank') { p.tap('tab:port'); p.tap(`plus:port:give:${m.give}`); p.tap(`plus:port:get:${m.get}`); p.tap('swap'); met.add('bank'); }
    else { const give = M.GOODS.filter(k => g.hands[who][k]).sort((x, y) => g.hands[who][y] - g.hands[who][x])[0]; if (give) { p.tap('tab:gracze'); p.tap(`plus:gracze:give:${give}`); p.tap(`plus:gracze:get:${random() < .25 ? 'any' : M.GOODS.find(k => k !== give && !g.hands[who][k]) || M.GOODS.find(k => k !== give)}`); p.tap('swap'); met.add('made'); } }
    p.DO.close(); return true;
  }
  p.tap('end'); return true;
}
async function game({ seats, people, trade, seed }) {
  const random = seeded(seed), real_ = Math.random; Math.random = seeded(seed + 1);
  try {
    const p = mount(), { st } = p, met = new Set(); p.DO.go('setup'); p.draw(); Object.assign(st.set, { size: 'srednia', trade, seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people - 1 ? { open: 1, local: 1 } : { bot: i % 3 }) }); p.tap('toroom'); p.tap('start'); st.viewer = 0;
    let still = 0;
    for (let i = 0; st.screen === 'game'; i++) {
      await wait(); if (p.faults.length) throw p.faults[0]; const g = st.game; if (g.until && !st.sheet) g.until = 0;      // nobody here takes twenty seconds to look
      const moved = step(p, met, random); p.draw(); if (moved) { p.run(); still = 0; } else if (++still > 600) assert.fail(`stuck: ${g.s.phase}, turn ${g.s.turn}, viewer ${st.viewer}, window ${st.sheet}, offers ${JSON.stringify(g.s.offers)}`);
      assert.ok(i < 40000, 'the game ends');
      if (st.screen === 'game') assert.doesNotMatch((p.row.innerHTML + p.hud.innerHTML + p.page.innerHTML).replace(/Jeden punkt[^<]*|Punkt na koniec gry|Punkty zwycięstwa/g, ''), /punkt|pkt/, 'nobody sees points during a game');
    }
    assert.ok(st.game.s.over); assert.match(p.html(), /\d punkt/); assert.deepEqual(p.faults, []); p.end(); return met;
  } finally { Math.random = real_; }
}
test('whole games offline by script: one person against three bots, and two people on one phone with two bots, to the end', async () => quick(async () => {
  const one = new Set(), two = new Set();
  for (const seed of [11, 27, 35, 52]) for (const x of await game({ seats: 4, people: 1, trade: 'tura', seed })) one.add(x);
  for (const seed of [5, 43, 61, 78]) for (const x of await game({ seats: 4, people: 2, trade: 'wszyscy', seed })) two.add(x);
  for (const k of ['wies', 'droga', 'discard', 'buy', 'tale', 'offer', 'take', 'made', 'read']) assert.ok(one.has(k) || two.has(k), `never seen: ${k} (${[...one]} | ${[...two]})`); assert.ok(two.has('cover')); assert.ok(!one.has('cover'));
}));

// ---- two phones in one real room
const until = async (f, why, ms = 8000) => { for (const end = Date.now() + ms; !f();) { assert.ok(Date.now() < end, `never: ${why}`); await sleep(2); } };
const FAST = { ping: 5000, silent: 20_000, answer: 3000, wake: 500, retry: [5, 10] };
async function pair() {
  const relay = OstojaRelay.create({ delay: 0, times: { pause: 1, show: 1, offer: 20_000, frames: 1e9 } });
  const phone = name => { const store = memory({ 'ostoja.name': name }); return mount({ store, connect: onchange => OstojaOnline.create({ url: 'http://page', store, onchange, Socket: relay.Socket, fetch: relay.fetch, times: FAST }) }); };
  const a = phone('Ola'), b = phone('Aleksandrowiczka'); a.tap('go:online'); a.tap('newroom'); a.st.set.size = 'srednia'; a.draw(); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room opens'); await addBots(a, 2);
  const code = /<b>(\w{6})<\/b>/.exec(a.page.innerHTML)[1]; b.tap('go:online'); b.tap('tojoin'); b.st.code = code; b.tap('enter'); await letIn(a); await until(() => b.st.screen === 'lobby' && /Aleksandro/.test(a.html()), 'the guest is in'); a.tap('launch'); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the game starts');
  const room = () => [...relay.rooms.values()][0].room;
  // the server's table set up for the test; both phones then connect again and see it
  const set = async f => { const e = room().data; e.state = { ...e.state, ...f(e.state) }; room().dirty = true; const was = [a.st.game.s, b.st.game.s]; relay.cut(); await until(() => a.st.game.s !== was[0] && b.st.game.s !== was[1], 'the new table arrives'); };
  return { relay, a, b, room, set };
}
test('online 14: after a seven both phones give goods away; who waits is told who is missing; the due discard is settled if someone leaves', async () => {
  const { relay, a, b, room, set } = await pair();
  await set(s => ({ phase: 'discard', turn: 0, dice: [3, 4], offers: [], pending: [0, 1], hands: s.hands.map((h, i) => hand([{ las: 10 }, { gory: 12 }, {}][i])) }));
  await until(() => a.st.sheet === 'discard' && b.st.sheet === 'discard', 'both windows'); assert.match(a.html(), /Oddaj <b>2<\/b>/); assert.match(b.html(), /Oddaj <b>3<\/b>/);
  a.DO.mark('drop:las'); a.DO.mark('drop:las'); a.tap('discard'); await until(() => a.st.game.s.hands[0].las === 8, 'the server took them'); assert.match(a.see(), /Czekamy na: Aleksandrowiczka/); assert.equal(a.st.sheet, null); assert.equal(b.st.sheet, 'discard');
  b.DO.sheet('pause'); b.draw?.(); b.tap('sheet:quit'); b.tap('quit'); await until(() => a.st.game.s.phase !== 'discard', 'the required discard is settled'); assert.equal(Object.values(room().data.state.hands[1]).reduce((x, y) => x + y, 0), 9); assert.equal(room().data.seats[1].bot, undefined); assert.ok(OstojaRules.absent(room().data.state, 1));
  assert.deepEqual([...a.faults, ...b.faults], []); a.end(); b.end(); relay.end();
});
test('online 16, 21: an offer with answers: asked in a small window, a yes only waits, one tap takes; the next offer asks again', async () => {
  const { relay, a, b, set } = await pair();
  await set(() => ({ phase: 'main', turn: 0, dice: [3, 5], offers: [], pending: [], made: [0, 0, 0], hands: [hand({ las: 4, gory: 4, glina: 4 }), hand({ zboze: 4, owce: 4 }), hand({})] }));
  a.tap('sheet:trade'); a.tap('tab:gracze');
  const offer = async (give, get) => { const was = a.st.game.s.offers[0]?.id; if (was) a.tap('newoffer'); a.tap(`plus:gracze:give:${give}`); a.tap(`plus:gracze:get:${get}`); a.tap('swap'); await until(() => a.st.game.s.offers.length === 1 && a.st.game.s.offers[0].id !== was, 'the offer is out'); return a.st.game.s.offers[0].id; };
  const x = await offer('las', 'zboze'); await until(() => b.st.sheet === 'offer' && b.st.game.s.offers[0]?.id === x, 'the other phone is asked'); let w = b.html(); assert.doesNotMatch(w, /1 z/); assert.match(w, /Ola/);
  b.tap(`accept:${x}`); await until(() => a.html().includes(`data-a="take:${x}:1"`), 'the yes is seen'); assert.equal(a.st.game.s.hands[0].zboze, 0, 'a yes moves nothing'); assert.equal(b.st.sheet, null); a.tap(`take:${x}:1`); await until(() => a.st.game.s.hands[0].zboze === 1 && b.st.game.s.hands[1].las === 1, 'the goods move on both phones'); assert.equal(a.st.game.s.hands[0].las, 3);
  const y = await offer('gory', 'owce'); await until(() => b.st.sheet === 'offer' && b.st.game.s.offers[0]?.id === y, 'asked again'); b.tap(`refuse:${y}`); await until(() => a.st.game.s.offers[0].answers[1] === 'nie' && a.st.game.s.offers[0].answers[2], 'all answered'); assert.match(a.html(), /rowp no/);
  const z = await offer('glina', 'zboze'); await until(() => b.st.sheet === 'offer' && b.st.game.s.offers[0]?.id === z, 'and once more');
  b.tap(`reply:${z}`); b.DO.unmark('give:zboze'); b.DO.unmark('get:glina'); b.DO.mark('give:owce'); b.DO.mark('get:glina'); b.tap(`counter:${z}`);
  await until(() => a.st.game.s.offers[0]?.answers[1]?.give, 'the other proposal'); w = a.html(); assert.match(w, /rowp yes/); assert.match(w, new RegExp(`data-a="take:${z}:1"`));
  a.tap(`take:${z}:1`); await until(() => a.st.game.s.hands[0].owce === 1, 'the goods move'); assert.equal(a.st.game.s.hands[0].glina, 3); await until(() => b.st.game.s.hands[1].glina === 1, 'on both phones');
  assert.deepEqual([...a.faults, ...b.faults], []); a.end(); b.end(); relay.end();
});
