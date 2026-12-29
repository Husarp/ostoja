// Goods for nothing (the rule gifts): the rules, the bots, a room, the stall and the small window. And the window of own points, whose buttons could not be tapped (report from 0.9.0).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains(t) { return t === this; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, B = OstojaBots, Room = OstojaRoom, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), css = String(readFileSync(new URL('./app.css', import.meta.url)));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount(store = memory()) {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, store, faults, html() { a.draw(); return kids[3].innerHTML; }, tap(x) { const [k, ...v] = x.split(':'); a.draw(); assert.ok(kids.some(n => n.innerHTML.includes(`data-a="${x}"`)), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); }, done() { assert.deepEqual(faults, []); a.end(); } };
}
const main = (gifts, o = {}) => ({ ...R.create({ map: OstojaMap.make({ seed: 3 }), players: 3, seed: 2, gifts }), phase: 'main', dice: [3, 5], hands: [{ las: 3, owce: 1 }, { glina: 2 }, {}], ...o });
const act = (s, type, player, more) => R.apply(s, { type, player, ...more }), illegal = (s, type, player, more, why) => assert.throws(() => act(s, type, player, more), why);
const GIFT = { to: [1, 2], give: { las: 2 }, get: {} };

test('gifts are off unless asked for, and then nothing is as much as mentioned', () => {
  const s = main(); assert.equal('gifts' in s, false); illegal(s, 'offer', 0, GIFT, /different goods on both sides/);
});
test('a gift goes to whoever accepts and is chosen; the hands of the others stay', () => {
  let s = act(main(true), 'offer', 0, GIFT); assert.deepEqual(s.offers[0].get, {}); assert.ok(R.legal(s, 2).some(m => m.type === 'accept'), 'with an empty hand too');
  s = act(s, 'accept', 2, { offer: 1 }); assert.deepEqual(s.hands[2], {}, 'nothing moves before the owner says so'); s = act(s, 'accept', 1, { offer: 1 }); illegal(s, 'take', 1, { offer: 1, from: 2 }, /not your offer/);
  s = act(s, 'take', 0, { offer: 1, from: 2 }); assert.deepEqual(s.hands, [{ las: 1, owce: 1 }, { glina: 2 }, { las: 2 }]); assert.deepEqual(s.offers, []);
  assert.deepEqual(R.heard(s, s.last.at(-1), 1).get, null, 'the third one does not hear what it was');
});
test('nobody asks for goods for nothing: no such offer, wish or answer, with the rule either', () => {
  const s = main(true); for (const give of [{}, null, { any: 1 }, [{ las: 1 }, { owce: 1 }], []]) illegal(s, 'offer', 0, { to: [1], give, get: {} }); illegal(s, 'offer', 0, { to: [1], give: {}, get: { las: 1 } }); illegal(s, 'offer', 0, { to: [1], give: { las: 1 }, get: [] }); illegal(s, 'offer', 0, { to: [1], give: { las: 9 }, get: {} }, /not enough/);
  illegal(s, 'wish', 0, { give: { las: 1 }, get: {} }, /no such wish/);
  const o = act(s, 'offer', 0, { to: [1], give: { las: 1 }, get: { glina: 1 } }), g = act(s, 'offer', 0, GIFT), q = act(s, 'offer', 0, { to: [1], give: null, get: null });
  for (const x of [o, g, q]) { illegal(x, 'counter', 1, { offer: 1, give: {}, get: { las: 1 } }); illegal(x, 'counter', 1, { offer: 1, give: { glina: 1 }, get: {} }); }
});
test('a gift and the question "what for these?" are counted apart', () => {
  let s = main(true); for (const get of [null, null, {}, {}]) s = act(s, 'offer', 0, { to: [1], give: { las: 1 }, get }); illegal(s, 'offer', 0, { to: [1], give: { las: 1 }, get: {} }, /same offer/); illegal(s, 'offer', 0, { to: [1], give: { las: 1 }, get: null }, /same offer/);
});
test('every bot takes a gift, whoever is close to winning; none gives one', () => {
  for (let level = 0; level < 5; level++) { const s = act(main(true, { target: 3 }), 'offer', 0, GIFT); assert.deepEqual(B.choose(R.view(s, 1), level), { type: 'accept', player: 1, offer: 1 }); assert.equal(B.choose(R.view(act(s, 'accept', 1, { offer: 1 }), 2), level).type, 'accept'); }
  let s = R.create({ map: OstojaMap.make({ seed: 9 }), players: 3, seed: 4, gifts: true, loose: true }), offers = 0;
  for (let i = 0; i < 900 && !s.over; i++) { const p = R.waiting(s)[0], m = B.choose(R.view(s, p), 2) || { type: 'end', player: p }; if (m.type === 'offer') { offers++; assert.ok(!R.gift(m)); } s = R.apply(s, m); } assert.ok(offers > 0);
});
test('a room: off by itself, the host switches it on, the game has it; an older room without the key is off', () => {
  const start = set => {
    let n = 0, made = Room.make({ code: 'ACDEFG', name: 'Ola', now: 1 }); const room = Room.open(made.data, { send() {}, now: () => 1 }), say = (t, more) => room.receive(1, JSON.stringify({ t, id: ++n, ...more })); room.arrive(1); say('seat', { seat: 1, bot: 2 });
    if (set) say('set', { set }); else delete room.data.set.gifts; say('start'); return room.data;
  };
  const on = start({ gifts: true }); assert.equal(on.set.gifts, true); assert.equal(on.state?.gifts, true); const bad = start({ gifts: 'yes' }); assert.equal(bad.set.gifts, false); assert.equal(bad.state.gifts, undefined); assert.equal(start().state.gifts, undefined);
});

const table = (gifts, hands, store) => { const p = mount(store); Object.assign(p.st.set, { size: 'srednia', gifts, seats: [{ me: 1 }, { bot: 1, name: 'Jagna' }, { bot: 1, name: 'Borys' }] }); p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands }; p.draw(); return p; };
test('the setup has the rule with its explanation, remembers it, and an older choice without it is off', () => {
  const p = mount(); p.DO.go('setup'); assert.equal(p.st.set.gifts, false); p.tap('set:set.gifts=true'); p.tap('about:gifts'); assert.match(p.html(), /Druga osoba musi się zgodzić/); p.tap('close'); p.tap('toroom'); p.tap('sheet:terms'); assert.match(p.html(), /Oddawanie kart za darmo<\/button><\/p><b>tak/i); p.done();
  const q = mount(p.store); assert.equal(q.st.set.gifts, true); q.done(); const old = JSON.parse(p.store.getItem('ostoja.setup') || '{}'); delete old.gifts; const r = mount(memory({ 'ostoja.setup': JSON.stringify(old) })); assert.equal(r.st.set.gifts, false); r.done();
});
test('the stall: without the rule an empty side is a question, as ever; with it the switch makes it a gift', () => {
  const p = table(false, [{ las: 3 }, { glina: 1 }, {}]); p.tap('sheet:trade'); p.tap('tab:gracze'); p.tap('plus:gracze:give:las'); assert.doesNotMatch(p.html(), /data-a="gift:|za darmo/); assert.match(p.html(), /inni powiedzą, co dadzą/); p.tap('swap'); assert.equal(p.st.game.s.offers[0].get, null); p.done();
  const q = table(true, [{ las: 3 }, { glina: 1 }, {}]), g = q.st.game; q.tap('sheet:trade'); q.tap('tab:gracze'); assert.doesNotMatch(q.html(), /data-a="gift:/, 'nothing is marked yet'); q.tap('plus:gracze:give:las'); assert.match(q.html(), /Zapytaj/); q.tap('gift:1'); assert.match(q.html(), /<p class="note">Oddajesz .*? za darmo<\/p>/); assert.match(q.html(), /data-a="swap"[^>]*>[^]*?Zaproponuj/); assert.doesNotMatch(q.html(), /data-a="announce"/);
  q.tap('plus:gracze:get:owce'); assert.doesNotMatch(q.html(), /data-a="gift:/); q.tap('minus:gracze:get:owce'); assert.match(q.html(), /Zapytaj/, 'a gift is chosen anew'); q.tap('gift:1'); q.tap('swap'); assert.deepEqual([g.s.offers[0].give, g.s.offers[0].get], [{ las: 1 }, {}]);
  g.s = act(g.s, 'accept', 2, { offer: 1 }); assert.match(q.html(), /Wybierz, komu oddasz/); assert.match(q.html(), /aria-label="Borys dostanie za darmo 1 × drewno"/); q.tap('take:1:2'); assert.deepEqual(g.s.hands[2].las, 1); assert.equal(g.s.hands[0].las, 2); assert.match(q.st.trade.note, /Borys dostaje od ciebie za darmo 1 × drewno/); q.tap('sheet:moves'); assert.match(q.html(), /za darmo/); q.done();
});
test('somebody gives me something: the small window says that it is for nothing, and yes is all it takes', () => {
  const p = table(true, [{}, { las: 2 }, {}]), g = p.st.game; g.s = { ...g.s, turn: 1 }; p.play({ type: 'offer', player: 1, to: [0, 2], give: { las: 2 }, get: {} }); p.st.sheet = 'offer'; const html = p.html(); assert.match(html, /oddaje za darmo/); assert.match(html, /<em>nic<\/em>/); assert.doesNotMatch(html, /data-a="reply:|proponuje wymianę/); p.tap('accept:1');
  assert.deepEqual(g.s.offers[0].answers[0], { give: {}, get: { las: 2 }, yes: true }); p.play({ type: 'take', player: 1, offer: 1, from: 0 }); assert.equal(g.s.hands[0].las, 2); p.done();
});

test('own points: nothing lies over the − and + of a row (its tap area covered them, so a tap on them did nothing)', () => {
  const p = mount(); p.DO.go('setup'); p.tap('set:set.scoring=wlasne'); p.tap('sheet:scoring'); const rows = p.html().match(/<div class="li[^"]*">(?:(?!<div class="li)[^])*?data-a="(?:better|worse|none)/g); assert.equal(rows.length, 6); for (const r of rows) assert.match(r, /^<div class="li look">/);
  const cover = css.indexOf('.ost .li::after{'), off = css.indexOf('.ost .li.look::after{content:none}'); assert.ok(cover >= 0 && off > cover); p.tap('better:wies'); p.tap('close'); assert.match(p.html(), /Wioska: 2/); p.done();
});
