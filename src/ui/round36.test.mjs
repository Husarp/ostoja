// Round 36: two languages. The table of words, the language of the phone and the switch, every screen in English, the last moves in the second person, a room with a Polish and an English phone, and a look through the code for words that are not in the table.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { letIn, addBots } from './let-in.mjs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: () => ({ name: 'wies1', x: 0, y: 0, ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
let TAP; globalThis.OstojaView = { create: (box, art, o) => { TAP = o.tap; return { W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }; } };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, { TEXT, LANGS, make, ofPhone } = OstojaWords, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), sleep = ms => new Promise(ok => setTimeout(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { ...a, a, el, store, faults, see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; }, tap(x) { assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); const [k, ...v] = x.split(':'); a.DO[k](v.join(':')); a.draw(); }, done() { a.end(); assert.deepEqual(faults, []); } }; return p;
}
const FULL = { las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 };
function table({ lang = 'pl', seats = 4, people = 0, store = memory(), more = {}, set = {} } = {}) {
  store.setItem('ostoja.lang', lang); const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Emma', 'Ben', 'Zoe', 'Max', 'Leo'][i - 1], she: i % 2 === 1 }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map(() => ({ ...FULL })), ...more }; p.draw(); return p;
}
const plain = html => html.replace(/ (?:aria-label|title|placeholder)="([^"]*)"[^>]*>/g, '> $1 <i>').replace(/<[^>]+>/g, ' ').replace(/&#\d+;|\u00a0/g, ' ');
// Words that only the Polish side of the table has. Names of bots and "Ostoja" are the same in both.
const wordsOf = i => new Set(Object.entries(TEXT).filter(([k]) => !k.startsWith('lang.')).flatMap(([, t]) => [t[i]].flat()).flatMap(t => t.replace(/<[^>]+>|\{\w+#?|[}|]/g, ' ').match(/\p{L}{2,}/gu) || []).map(w => w.toLowerCase()));
const EN = wordsOf(1), PL = new Set([...wordsOf(0)].filter(w => !EN.has(w) && !OstojaRoom.BOTS.en.some(b => b.name.toLowerCase() === w))), polishIn = text => (text.match(/\p{L}{2,}/gu) || []).filter(w => PL.has(w.toLowerCase()) || /[ąćęłńóśźż]/i.test(w));

test('both languages have every key, with the same places for names and numbers and the right number of forms', () => {
  const places = s => [...new Set([...s.matchAll(/\{(\w+)/g)].map(m => m[1]))].sort().join(), tags = s => (s.match(/<\/?\w+>/g) || []).join(); assert.deepEqual(LANGS, ['pl', 'en']);
  for (const [k, t] of Object.entries(TEXT)) {
    assert.equal(t.length, 2, k); const [pl, en] = t, all = [pl].flat(); assert.ok(Array.isArray(pl) ? pl.length === 3 : typeof pl === 'string', k); assert.equal(typeof en, 'string', k); assert.equal(!!en, !!all[0], `${k}: empty in one language`);
    for (const x of all) { assert.equal(places(x), places(en), k); assert.equal(tags(x), tags(en), k); } for (const x of all) for (const m of x.matchAll(/#([^}]*)\}/g)) assert.equal(m[1].split('|').length, 3, k); for (const m of en.matchAll(/#([^}]*)\}/g)) assert.equal(m[1].split('|').length, 2, k);
    assert.doesNotMatch(en.replace('Polski', '').replace('Język / Language', ''), /[ąćęłńóśźż]/i, k);      // the language asked for and the question about it stand in their own words assert.doesNotMatch(en, /harbour|colour|neighbour|\bcatan\b|settler/i, `${k}: American, and no names of other games`); assert.doesNotMatch(all.join(), /opowie[sś]/i, `${k}: development cards, not tales`);
  }
});
test('numbers and gender: the forms of Polish, one and many in English', () => {
  const pl = make('pl').say, en = make('en').say;
  for (const [n, a, b] of [[1, '1 punkt', '1 point'], [2, '2 punkty', '2 points'], [4, '4 punkty', '4 points'], [5, '5 punktów', '5 points'], [0, '0 punktów', '0 points'], [12, '12 punktów', '12 points'], [22, '22 punkty', '22 points'], [25, '25 punktów', '25 points'], [112, '112 punktów', '112 points']]) { assert.equal(pl('pts', { n }), a); assert.equal(en('pts', { n }), b); }
  for (const [n, a, b] of [[1, '1 punkt', '1 point'], [3, '3 punkty', '3 points'], [11, '11 punktów', '11 points']]) { assert.equal(pl('pts', { n }), a); assert.equal(en('pts', { n }), b); } assert.equal(pl('end.each', { n: 12 }), 'po 12 punktów'); assert.equal(en('things', { n: 1 }), '1 resource');
  for (const [she, a] of [[true, 'Emma kupiła kartę rozwoju'], [false, 'Emma kupił kartę rozwoju'], [undefined, 'Emma: nowa karta rozwoju']]) { assert.equal(pl('buy', { who: 'Emma', she }), a); assert.equal(en('buy', { who: 'Emma', she }), 'Emma bought a development card'); }
  assert.throws(() => en('nothing.like.this'), /no words/); assert.equal(make('de').lang, 'pl');
});
test('the language is the phone\'s until somebody chooses; the choice is kept and wins', () => {
  for (const [nav, lang] of [[{ language: 'pl' }, 'pl'], [{ language: 'pl-PL', languages: ['pl-PL', 'en'] }, 'pl'], [{ language: 'en-US', languages: ['en-US', 'pl'] }, 'en'], [{ language: 'de' }, 'en'], [{}, 'en'], [undefined, 'en'], [{ language: 'plx' }, 'en']]) assert.equal(ofPhone(nav), nav === undefined ? ofPhone() : lang, JSON.stringify(nav));
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), phone = (language, store) => { Object.defineProperty(globalThis, 'navigator', { value: { language }, configurable: true }); try { return mount({ store }); } finally { Object.defineProperty(globalThis, 'navigator', nav); } }, store = memory();
  const a = phone('fr', store); assert.match(a.see(), /Settings.*How to play|Settings.*Play</s); assert.equal(store.getItem('ostoja.lang'), null, 'nothing was chosen'); assert.equal(a.st.lang, 'en'); assert.equal(a.el.lang, 'en'); a.done();
  const b = phone('pl', store); assert.match(b.see(), /Graj</); b.tap('sheet:settings'); b.tap('set:tab=app'); assert.match(b.see(), /Język.*aria-pressed="true"[^>]*>.*Polski.*English/); b.tap('set:lang=en'); assert.match(b.see(), /Language/); assert.match(b.see(), /Settings.*How to play|Settings.*Play</s); assert.equal(b.el.lang, 'en'); b.done();
  const c = phone('pl', store); assert.match(c.see(), /Settings.*How to play|Settings.*Play</s, 'chosen before'); c.done(); const d = phone('pl', memory({ 'ostoja.lang': 'xx' })); assert.equal(d.st.lang, 'pl'); d.done();
});
test('in the middle of a game another language says everything anew, and the game goes on; after a restart too', () => {
  const store = memory(), p = table({ store }), g = p.st.game; p.play({ type: 'build', player: 0, kind: 'droga', place: R.places(g.s, 0, 'droga')[0].id }); assert.match(p.see(), /<span class="turn-yours">Twoja tura<\/span>/); assert.match(p.see(), /Koniec tury/);
  const s = g.s; p.DO.sheet('settings'); p.DO.set('lang=en'); p.DO.close(); const html = p.see(); assert.equal(g.s, s, 'the game itself is untouched'); assert.match(html, /<span class="turn-yours">Your turn<\/span>/); assert.match(html, /aria-label="End turn"/); assert.match(html, /aria-label="wood: 8"/); assert.deepEqual(polishIn(plain(html)), []); p.done();
  // the phone is Polish, the choice was English; and a game that was saved in Polish by a version that knew nothing else
  const q = mount({ store }); q.tap('go:saves'); q.tap(`load:${q.st.game.key}`); assert.match(q.see(), /<span class="turn-yours">Your turn<\/span>/); q.tap('sheet:pause'); q.tap('sheet:moves'); assert.match(q.html(), /aria-label="You built a road"/); q.done();
  const d = JSON.parse(store.getItem(OstojaSave.KEY)); assert.equal(d.names[0], 'You'); d.names[0] = 'Ty'; const old = mount({ store: memory({ [OstojaSave.KEY]: JSON.stringify(d), 'ostoja.lang': 'en' }) }); assert.equal(old.st.game.names[0], 'You'); old.done();
  const two = table({ lang: 'en', people: 1, seats: 3 }); assert.deepEqual(two.st.game.names, ['Player 1', 'Player 2', 'Ben']); two.DO.set('lang=pl'); assert.deepEqual(two.st.game.names, ['Gracz 1', 'Gracz 2', 'Ben']); two.done();
});
test('the last moves speak to the reader; on a phone for several everybody goes by name', () => {
  const all = p => [...(p.DO.sheet('moves'), p.html()).matchAll(/<li><div class="ev" role="img" aria-label="(.*?)"/g)].map(m => m[1].replace(/\u00a0/g, ' ').replace(/\. (Nikt nic nie dostał|Nobody gets anything|Nobody got anything)$/, '')).reverse();
  const log = [{ type: 'roll', player: 0, dice: [2, 4] }, { type: 'bank', player: 0, give: 'las', get: 'gory', rate: 4 }, { type: 'build', player: 0, kind: 'wies' }, { type: 'undo', player: 0, kind: 'wies' }, { type: 'build', player: 0, kind: 'miasto' }, { type: 'market', player: 0, give: { las: 1 }, get: { owce: 1 } }, { type: 'discard', player: 0, n: 5 }, { type: 'buy', player: 0 }, { type: 'play', player: 0, kind: 'jarmark' }, { type: 'award', player: 0, award: 'droga' }, { type: 'missed', player: 0 }, { type: 'take', player: 0, from: 1, give: { las: 1 }, get: { owce: 2 } }, { type: 'take', player: 1, from: 0, give: { las: 1 }, get: { owce: 2 } }, { type: 'take', player: 1, from: 2, give: { las: 1 }, get: { owce: 2 } }, { type: 'roll', player: 1, dice: [2, 4] }, { type: 'play', player: 1, kind: 'jarmark' }, { type: 'award', player: 2, award: 'droga' }, { type: 'award', player: null, award: 'droga' }];
  const p = table({ lang: 'pl' }); p.st.game.log = log;
  assert.deepEqual(all(p), ['Wyrzucasz 6', 'Wymieniasz w banku 4 × drewno na 1 × kamień', 'Budujesz wioskę', 'Cofasz wioskę', 'Budujesz miasto', 'Wymieniasz na targu 1 × drewno na 1 × owce', 'Oddajesz 5 surowców', 'Kupujesz kartę rozwoju', 'Grasz kartę: Jarmark. Bank bierze teraz 2 za 1.', 'Masz nagrodę: Najdłuższa droga', 'Twój czas minął', 'Emma dała ci 1 × drewno za 2 × owce', 'Emma dała ci 2 × owce za 1 × drewno', 'Emma i Ben wymieniają się surowcami', 'Emma wyrzuciła 6', 'Emma zagrała kartę: Jarmark. Bank bierze teraz 2 za 1.', 'Ben zdobył nagrodę: Najdłuższa droga', 'Nikt już nie ma nagrody: Najdłuższa droga']);
  p.DO.set('lang=en');
  assert.deepEqual(all(p), ['You rolled 6', 'You traded 4 wood to the bank for 1 stone', 'You built a village', 'You took back a village', 'You built a town', 'You swapped 1 wood for 1 sheep at the market', 'You gave back 5 resources', 'You bought a development card', 'You played a card: Town fair. The bank now trades 2 for 1.', 'You won an award: Longest road', 'Your time ran out', 'Emma gave you 1 wood for 2 sheep', 'Emma gave you 2 sheep for 1 wood', 'Emma and Ben traded', 'Emma rolled 6', 'Emma played a card: Town fair. The bank now trades 2 for 1.', 'Ben won an award: Longest road', 'Nobody holds this award now: Longest road']); p.done();
  const q = table({ lang: 'pl', people: 1 }); q.st.game.log = log.slice(0, 2); assert.deepEqual(all(q), ['Gracz 1: wypadło 6', 'Gracz 1, wymiana w banku: 4 × drewno na 1 × kamień'], 'my own swap, while I hold the phone'); q.done();
});

test('every screen, window, setting and line of a game in English, without a Polish word', async () => {
  const seen = new Set(), look = (p, what) => { const html = p.see(); seen.add(what); assert.deepEqual(polishIn(plain(html)), [], `${what}: ${plain(html).replace(/\s+/g, ' ').slice(0, 300)}`); return html; };
  const p = mount({ store: memory({ 'ostoja.lang': 'en', 'ostoja.name': 'Bob' }) }); look(p, 'menu'); for (const s of ['setup', 'online', 'join', 'rules']) { p.DO.go(s); look(p, s); }
  p.DO.go('setup'); for (const path of ['set.costs=ostoja', 'set.costs=wlasne', 'set.trade=wszyscy', 'set.deal=losowy', 'set.clock=60', 'set.shape=laguna', 'set.early=true']) { p.DO.set(path); look(p, path); } p.DO.sheet('costs'); look(p, 'costs'); p.DO.close(); p.DO.set('set.seats=x'); p.st.set.seats = [{ me: 1 }, { open: 1, local: 1 }, { bot: 2 }]; look(p, 'people'); p.DO.nameseat(1); look(p, 'name'); p.DO.close();
  p.DO.go('menu'); p.DO.sheet('settings'); await import('./dice3d.js'); const { tiles } = OstojaDice; globalThis.OstojaDice = { tiles }; for (const tab of ['dzwiek', 'wyglad', 'kosci', 'gra', 'app']) { p.DO.set(`tab=${tab}`); const html = look(p, `settings ${tab}`); if (tab === 'kosci') assert.match(html, /Sea glass/); } delete globalThis.OstojaDice; p.DO.close(); for (const why of ['full', 'gone', 'nothing-known']) { p.st.fault = why; p.st.sheet = 'fault'; look(p, `fault ${why}`); } p.done();
  const g = table({ lang: 'en', more: {} }), G = g.st.game, lay = more => { G.s = { ...G.s, ...more }; G.say = G.no = G.gain = ''; G.mode = G.port = null; g.st.sheet = null; };
  for (const s of ['build', 'pause', 'giveup', 'moves', 'stats', 'quit', 'anew', 'tales']) { g.st.sheet = s; look(g, s); } g.st.sheet = null; for (const t of ['port', 'gracze', 'targ']) { g.DO.sheet('trade'); g.DO.tab(t); look(g, t); g.DO.close(); }
  const spot = k => { const { corners, edges } = G.g ?? {}; return k === 'droga' ? [...edges.values()].slice(0, 2) : [...corners.values()].slice(0, 2); };
  for (const k of ['droga', 'wies', 'miasto', 'rycerz']) { lay({}); G.mode = { kind: k, at: null, places: spot(k) }; look(g, k); G.mode.at = G.mode.places[0]; look(g, `${k} here`); } for (const k of ['zlodziej', 'dozynki', 'zaciag']) { G.mode = { kind: k, at: null, places: spot(k) }; look(g, k); G.mode.at = G.mode.places[0]; look(g, `${k} here`); }
  lay({ tales: G.s.tales.map((t, i) => i ? t : { danina: 1, zaciag: 1, drogowcy: 1, wozy: 1, jarmark: 1, dozynki: 1, kronika: 1 }) }); g.DO.sheet('tales'); look(g, 'my cards'); for (const k of Object.keys(R.TALES)) { g.DO.tale(k); look(g, `card ${k}`); }
  for (const port of G.map.ports) { lay({}); G.port = port; look(g, `harbor ${port.good}`); } for (const c of G.map.cells) { lay({}); G.port = null; TAP(c.q / 2 + .5, c.r * .54 + .36, 125); if (G.say) look(g, `tile ${c.t}`); }
  lay({ phase: 'discard', pending: [0, 1] }); g.st.sheet = 'discard'; look(g, 'a seven'); lay({ pending: [1, 2] }); look(g, 'waiting'); lay({ phase: 'market', pending: [0] }); g.st.trade = { give: 'las', get: 'gory' }; g.st.sheet = 'market'; look(g, 'market day');
  for (const o of [{ give: { las: 1 }, get: { gory: 1 } }, { give: null, get: { gory: 1 } }, { give: { las: 1 }, get: null }, { give: null, get: null }, { give: { las: 1 }, get: { any: 2 } }]) { lay({ phase: 'main', pending: [], turn: 1, offers: [{ id: 1, from: 1, to: [0], ...o, answers: {} }] }); g.st.sheet = 'offer'; g.st.reply = null; look(g, 'offer'); g.DO.reply('1'); look(g, 'reply'); g.st.reply = null; }
  lay({ turn: 0, offers: [{ id: 1, from: 0, to: [1, 2, 3], give: { las: 1 }, get: { gory: 1 }, answers: { 1: 'nie', 2: { give: { gory: 1 }, get: { las: 2 } } } }], wishes: [null, { give: null, get: { las: 1 } }, null, null] }); for (const t of ['gracze', 'targ']) { g.DO.sheet('trade'); g.DO.tab(t); look(g, `answers ${t}`); }
  for (const over of [{ reason: 'cel', winner: 0, best: [0] }, { reason: 'zastoj', winner: 1, best: [1] }, { reason: 'zasieg', winner: null, best: [0, 1] }]) { lay({ offers: [], over: { ...over, points: [12, 12, 5, 1] }, awards: { droga: 0, rycerze: null, porty: 1 } }); g.st.winner = over.winner; g.st.screen = 'result'; look(g, over.reason); g.st.screen = 'game'; look(g, 'the island after'); } g.done();
  const two = table({ lang: 'en', people: 1, seats: 3 }); two.st.game.veil = true; two.st.game.cover = 1; two.st.sheet = 'cover'; look(two, 'the doors'); two.done(); assert.ok(seen.size > 70, `${seen.size}`);
});
test('whole games of bots are told in English: every line that comes up', () => {
  const said = new Set();
  for (const seed of [7, 12]) {
    const p = table({ lang: 'en', seats: 4, set: { tales: true, awards: true, market: true, trade: 'wszyscy' } }), g = p.st.game;
    g.s = R.create({ map: g.s.map, players: 4, tradeRule: 'wszyscy', tales: true, awards: true, market: true, seed, first: 0 });
    for (let n = 0; !g.s.over && n < 900; n++) {
      const q = R.waiting(g.s)[0], v = R.view(g.s, q);
      p.play({ ...OstojaBots.choose(v, 1), player: q });
      for (const t of [g.say, g.no, ...(g.feed || []).map(x => x.label)]) if (t) said.add(t);
    }
    p.st.screen = 'game'; g.s = { ...g.s, over: null }; p.DO.sheet('moves');
    for (const x of p.html().matchAll(/<li>.*?aria-label="(.*?)"/g)) said.add(x[1]);
    p.done();
  }
  assert.ok(said.size > 50, `${said.size}`);
  for (const t of said) assert.deepEqual(polishIn(t), [], t);
});

const FAST = { ping: 5000, silent: 20_000, answer: 3000, wake: 500, retry: [5, 10] }, until = async (ok, what) => { for (let i = 0; i < 400; i++) { if (ok()) return; await sleep(5); } throw new Error(`waited for: ${what}`); };
test('a Polish and an English phone in one room: each reads its own language, the bots are named in the host\'s', async () => {
  const relay = OstojaRelay.create({ delay: 0 }), phone = (name, lang) => { const store = memory({ 'ostoja.name': name, 'ostoja.lang': lang }); return mount({ store, connect: (onchange, lang) => OstojaOnline.create({ url: 'http://page', store, onchange, lang, Socket: relay.Socket, fetch: relay.fetch, times: FAST }) }); }, page = p => plain(p.see());
  for (const [one, two] of [['en', 'pl'], ['pl', 'en']]) {
    const before = new Set(relay.rooms.keys()), a = phone('Bob', one), b = phone('Ala', two); a.tap('go:online'); a.tap('newroom'); a.st.set.size = 'srednia'; a.draw(); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room'); const code = [...relay.rooms.keys()].find(k => !before.has(k));
    b.st.code = code; await addBots(a, 2, 3); b.DO.enter(); await letIn(a); await until(() => b.st.screen === 'lobby' && /Ala/.test(page(a)), 'the guest'); const seats = relay.rooms.get(code).room.data.seats.filter(s => s.bot !== undefined); assert.equal(seats.length, 2); for (const s of seats) assert.ok(OstojaRoom.BOTS[one].some(x => x.name === s.name), `${s.name} is a name for ${one}`);
    const [en, pl] = one === 'en' ? [a, b] : [b, a], names = /\b(Ala|Bob)\b/g; const bots = new RegExp(seats.map(s => s.name).join('|'), 'g'); en.DO.sheet('terms'); assert.match(page(en), /Island +medium +.*Shape +random/s); en.DO.close(); pl.DO.sheet('terms'); assert.match(page(pl), /Wyspa +średnia +.*Kształt +losowy/s); pl.DO.close(); assert.deepEqual(polishIn(page(en).replace(bots, '').replaceAll(code, '')), [], 'the letters of a code are no words');
    a.DO.launch(); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the game'); assert.match(page(en), /You/); assert.match(page(pl), /Ty/); assert.deepEqual(polishIn(page(en).replace(bots, '').replace(names, '').replaceAll(code, '')), []); assert.ok(polishIn(page(pl)).length);
    // a switch in the middle of an online game: names, too
    en.DO.set('lang=pl'); assert.ok(en.st.game.names.includes('Ty')); assert.match(page(en), /Menu gry/); en.DO.set('lang=en'); assert.ok(en.st.game.names.includes('You')); a.done(); b.done();
  }
});
test('a phone from before there were two languages keeps its Polish bots; the room refuses no message because of the language', () => {
  const { data } = OstojaRoom.make({ code: 'ACDEFG', name: 'Ola' }), got = [], room = OstojaRoom.open(data, { send: (id, m) => got.push(m) }); room.arrive(1); let id = 1; const say = (t, m) => room.receive(1, JSON.stringify({ t, id: id++, ...m })), bot = i => room.data.seats[i].name, of = l => OstojaRoom.BOTS[l].map(b => b.name);
  say('seat', { seat: 1, bot: 1 }); assert.ok(of('pl').includes(bot(1))); say('seat', { seat: 2, bot: 1, lang: 'en' }); assert.ok(of('en').includes(bot(2))); say('seat', { seat: 3, bot: 1, lang: 'constructor' }); assert.ok(of('en').includes(bot(3)), 'an unknown language changes nothing'); assert.equal(got.filter(m => m.t === 'no').length, 0); assert.ok(!JSON.stringify(got).match(/[a-z]+ [a-z]+ [a-z]+/), 'codes and data only');
});
test('a reason the app does not know is told in general words', () => { const p = mount({ store: memory({ 'ostoja.lang': 'en' }) }); p.st.fault = 'brand-new'; p.st.sheet = 'fault'; assert.match(p.html(), /Something went wrong\./); p.done(); const room = readFileSync(new URL('../room.js', import.meta.url), 'utf8'), online = readFileSync(new URL('../online.js', import.meta.url), 'utf8'); for (const [, why] of [...room.matchAll(/(?:bye: |need\([^;]*?, |out\(\w+, |drop\([^;]*?, |no\()'([a-z]+)'/g), ...online.matchAll(/(?:finish\(|why: )'([a-z]+)'/g)]) assert.ok(TEXT[`why.${why}`], why); });

test('no words for the player are left in the code', () => {
  const dir = new URL('./', import.meta.url), web = new URL('../../phone/web/', import.meta.url), files = [...readdirSync(dir).filter(f => /\.js$/.test(f) && !['words.js', 'dice3d.js'].includes(f)).map(f => new URL(f, dir)), ...readdirSync(new URL('../', import.meta.url)).filter(f => /\.js$/.test(f)).map(f => new URL(`../${f}`, import.meta.url)), ...readdirSync(new URL('../dice3d/', import.meta.url)).filter(f => /\.js$/.test(f)).map(f => new URL(`../dice3d/${f}`, import.meta.url)), ...readdirSync(web).filter(f => /\.(js|html)$/.test(f) && !['boot.js', 'ota-texts.js', 'update-words.js'].includes(f)).map(f => new URL(f, web))], found = [];
  for (const f of files) {
    const name = f.pathname.split('/').pop(); let src = readFileSync(f, 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, ''); if (name === 'room.js') src = src.replace(/BOTS = \{[^]*?\n {2}\};/, '');      // the names of the bots are names in either language
    for (const m of src.matchAll(/[^\s'"`<>(){}[\],.;:]*[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ][^\s'"`<>]*/g)) found.push(`${name}: ${m[0]}`);
    // Texts without a Polish letter: a capital letter first, in quotes or between tags, and in the Polish side of the table. The codes of the game (las, droga) are small letters.
    for (const m of src.matchAll(/(?:['"`>}]|\\n)(\p{Lu}\p{Ll}{2,})(?=[ '"`<:.,!?…])/gu)) if (PL.has(m[1].toLowerCase())) found.push(`${name}: ${m[1]}`);
  }
  assert.ok(files.length > 30); assert.deepEqual(found, []);
});
