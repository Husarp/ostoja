// The tutorial (PLAN 183): every step can be done, whatever else is tapped changes nothing, it can be skipped, it comes once more after it was closed in the middle, and it leaves nothing behind.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './harvest.js'; import './points.js'; import './player.js'; import './extras.js'; import './hints.js'; import '../../phone/web/back.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
let signed = '';      // what lies on the island
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: .5, looks: [], set() {}, look(...args) { this.looks.push(args); }, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs(h) { signed = h; }, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const W = OstojaWords, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
// The line to the server: the menu may ask whether a room waits; anything else would be a fault.
const quietNet = faults => ({ state: { status: 'off' }, saved: () => null, close() {}, wake() {}, ...Object.fromEntries(['host', 'join', 'resume', 'move', 'start', 'set', 'seat'].map(k => [k, () => { faults.push(`server: ${k}`); return Promise.resolve({ ok: false, why: 'bad' }); }])) });
function mount({ store = memory(), greet = true, report } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, greet, report, connect: () => quietNet(faults), log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { a, st: a.st, store, faults, el, all: () => { a.draw(); return [kids[1], ...kids[2].hidden ? [] : [kids[2]], ...kids[3].className?.includes(' none') && a.st.sheet !== 'offer' ? [] : [kids[3]]].map(x => x.innerHTML).join(''); },      // a real tap: through the click of the app, and only on a button that is there
    tap(x) { assert.ok(p.all().includes(`data-a="${x}"`), `no button ${x}`); el.on.click({ stopPropagation() {}, target: { closest: () => ({ dataset: { a: x } }) } }); }, plate: () => /class="lesson[^>]*><p>(.*?)<\/p>/.exec(p.all())?.[1], map: (x, y) => { a.tap(x, y, 125); a.draw(); } };
  return p;
}
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 5000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const until = async (p, ok, what) => { for (let i = 0; i < 300; i++) { p.a.draw(); if (ok()) return; await wait(); } assert.fail(`never: ${what} (${p.plate()})`); };
// The whole way, as somebody taps it: [the step's words, what is tapped]. A place on the map is a function.
const spot = p => { const { x, y } = p.st.game.mode.places[0]; p.map(x, y); };
const accept = async p => { await until(p, () => /data-a="accept:/.test(p.all()), 'the bot’s offer'); p.st.popped = 0; p.tap(/data-a="(accept:[^"]*)"/.exec(p.all())[1]); };
const take = p => p.tap(/data-a="(take:[^"]*)"/.exec(p.all())[1]);
const WAY = [
  ['goal', 'learn'], ['fields', 'learn'], ['corner', 'learn'], ['why', 'learn'],
  ['village', spot], ['put', 'put'], ['road', spot], ['road', 'put'],
  ['village.again', spot], ['village.again', 'put'], ['road.again', spot], ['road.again', 'put'],
  ['roll', 'roll'], ['goods', 'learn'], ['odds', 'learn'],
  ['build', 'sheet:build'], ['build.pick', 'aim:droga'], ['build.where', spot], ['build.where', 'put'],
  ['end.first', 'end'], ['bot.offer', accept], ['roll.again', 'roll'],
  ['second', 'sheet:build'], ['second', 'aim:wies'], ['second.where', spot], ['second.where', 'put'],
  ['costs', 'sheet:build'], ['costs.in', 'close'],
  ['trade', 'sheet:trade'], ['give', 'plus:gracze:give:las'], ['want', 'plus:gracze:get:zboze'], ['offer', 'swap'], ['take', take],
  ['port', 'sheet:trade'], ['port.tab', 'tab:port'], ['port.give', 'plus:port:give:las'], ['port.get', 'plus:port:get:gory'], ['port.go', 'swap'],
  ['end', 'end'], ['seven', 'learn'], ['crib', 'crib:market'], ['crib.in', 'uncrib'],
  ['swap', 'give:las'], ['swap', 'get:zboze'], ['swap.go', 'fair'], ['roll.town', 'roll'],
  ['town', 'sheet:build'], ['town', 'aim:miasto'], ['town.where', spot], ['town.where', 'put'], ['double', 'learn'],
  ['cards', 'learn'], ['card', 'sheet:build'], ['card', 'buy'], ['card.got', 'end'], ['roll.card', 'roll'],
  ['card.open', 'sheet:tales'], ['card.choose', 'tale:wozy'], ['card.choose.goods', 'mark:take:glina'],
  ['card.choose.goods', 'mark:take:zboze'], ['card.play', 'tell:wozy'], ['win', 'learn'], ['awards', 'learn'],
], STEPS = new Set(WAY.map(x => x[0])).size;
const said = (p, key) => { const g = p.st.game, t = W.make(p.st.lang).say(`lesson.${key}`, { who: g.names[1], a: 8, b: 9, c: 5, n: key === 'seven' ? OstojaRules.HAND : key === 'double' ? OstojaMoves.POINTS.miasto : OstojaRules.points(g.s, 0), v: OstojaMoves.POINTS.wies }); return p.plate() === t; };
async function walk(p, to = WAY.length, each = () => {}) { for (const [i, [key, what]] of WAY.slice(0, to).entries()) { await until(p, () => said(p, key), key); await each(key, i); if (typeof what === 'string') p.tap(what); else await what(p); } }
const start = o => { const p = mount(o); p.a.DO.set('lang=pl'); p.a.DO.greet(); p.a.DO.greet(); return p; };

test('the first start: right after the language the tutorial begins, every step works out, and its end leads to a new game', () => quick(async () => {
  for (const lang of ['pl', 'en']) {
    const p = mount(); assert.equal(p.st.sheet, 'hello'); p.a.DO.set(`lang=${lang}`); p.a.DO.greet(); p.a.DO.greet(); assert.equal(p.st.screen, 'game');
    const seen = new Set(), R = OstojaRules, g = p.st.game;
    assert.deepEqual(g.s.map.houses, []);
    let boughtIn;
    await walk(p, WAY.length, key => {
      seen.add(p.plate()); assert.match(p.all(), /data-a="unlearn"/, `${key}: Skip is there`);
      if (key === 'village.again') assert.deepEqual(g.s.map.houses.map(h => h.team), [0, 1, 2, 2, 1]);
      if (key === 'bot.offer') {
        const { from, give, get } = g.s.offers[0];
        assert.deepEqual({ from, give, get }, { from: 1, give: { glina: 1 }, get: { las: 1 } });
      }
      if (key === 'roll.again') assert.equal(g.s.hands[0].glina, 1);
      if (key === 'port.go') assert.equal(R.rate(g.s, 0, 'las'), 2);
      if (key === 'end') assert.ok(g.s.last.some(e => e.type === 'bank' && e.give === 'las' && e.get === 'gory' && e.rate === 2));
      if (key === 'card.got') { boughtIn = g.s.round; assert.equal(R.ready(g.s, 0, 'wozy'), false); }
      if (key === 'card.play') { assert.ok(g.s.round > boughtIn); assert.equal(R.ready(g.s, 0, 'wozy'), true); }
    });
    await until(p, () => p.st.sheet === 'lesson', 'the last pages');
    assert.equal(seen.size, STEPS); assert.match(p.all(), lang === 'pl' ? /Boty i\u00a0ludzie/ : /Bots and people/); assert.doesNotMatch(p.all(), /<ul/);
    p.tap('page:1'); assert.match(p.all(), lang === 'pl' ? /Jakość obrazu/ : /Picture quality/);
    assert.deepEqual(g.s.map.houses.filter(h => h.team === 0).map(h => h.kind).sort(), ['miasto', 'wies', 'wies']);
    assert.deepEqual(g.s.rolls, [35, 124, 235, 23, 123, 234, 46, 123, 245, 35]);
    assert.deepEqual(g.s.tales[0], {}); assert.equal(g.s.played, 'wozy');
    p.tap('learnt:setup'); assert.equal(p.st.screen, 'setup'); assert.equal(p.st.game, null); assert.equal(p.st.sheet, null); assert.deepEqual(p.faults, []); p.a.end();
  }
}));
test('whatever else is tapped does nothing: buttons, the map, a wrong place', () => quick(async () => {
  const p = start(), T = () => JSON.stringify([p.st.game.s, p.st.sheet, p.st.game.mode, p.st.trade, p.st.screen, p.st.game.lesson.at]);
  await walk(p, WAY.length, async (key, i) => {
    const goal = WAY[i][1], was = T(); for (const [, x] of p.all().matchAll(/data-a="([^"]*)"/g)) { if (x === goal || typeof goal !== 'string' && x.startsWith('take') || ['unlearn', 'learn', 'sheet:settings'].includes(x) || key === 'bot.offer' && x.startsWith('accept:') || key.startsWith('card.') && /^(mark|unmark):take:/.test(x) || ['give', 'want', 'offer'].includes(key) && /^(plus|minus|wipe|swap)/.test(x)) continue; p.tap(x); assert.equal(T(), was, `${key}: ${x}`); }
    for (const [x, y] of [[0, 0], [.4, 1.9], [9, 9]]) p.map(x, y); assert.equal(T(), was, `${key}: the map`); assert.ok(said(p, key), key);
  }); assert.deepEqual(p.faults, []); p.a.end();
}));
test('what a step speaks of is on the island or under its sentence: the goods of the fields, the crossings that are too close, the odds, the cards', () => quick(async () => {
  const p = start(), n = (t, x) => t.split(x).length - 1, seen = {}; await walk(p, WAY.length, key => { const h = p.all(); seen[key] ??= [signed, h]; });
  for (const k of OstojaMoves.GOODS) assert.ok(n(seen.fields[0], `p-g-${k}`) > 0, k);
  // every cross is a place the rules refuse for its distance alone, and none is missing
  const s = p.st.game.s, g = OstojaRules.board(s.map).g, third = OstojaMoves.cornerId({ q: 1, r: 0 }, 5), own = s.map.houses.map(h => OstojaMoves.cornerId(h, h.c)).filter(k => k !== third), beside = l => [...g.corners.values()].filter(c => !l.includes(c.id) && c.edges.some(k => { const e = g.edges.get(k); return l.includes(e.a === c.id ? e.b : e.a); })).length;
  assert.equal(n(seen.village[0], 'lnear'), 0); assert.ok(n(seen['village.again'][0], 'lnear') > 10); assert.equal(n(seen['second.where'][0], 'lnear'), beside(own));
  assert.equal(n(seen.odds[1], 'class="bar"'), 11); assert.equal(n(seen.odds[0], 'lhex'), 3); assert.equal(n(seen.double[0], '×2'), 3); assert.equal(n(seen.cards[1], 'tc mini'), 3); assert.match(seen.goods[1], /Punkty zwycięstwa/); assert.match(seen.goods[1], /data-a="sheet:points"/); assert.match(seen['costs.in'][1], /class="no"[^§]*p-g-zboze/); assert.doesNotMatch(seen.roll[0], /lhex|lnear|lgood/); p.a.end();
}));
test('every sentence is short', () => {
  for (const [key, l] of Object.entries(W.TEXT)) if (key.startsWith('lesson.')) for (const t of l) { assert.ok(t.split(/\s+/).length <= 21, `${key}: ${t}`); for (const s of t.split(/[.:!?] /)) assert.ok(s.split(/\s+/).length <= 13, `${key}: ${s}`); }
});
test('the first village the player places: its fields have 8, 9 and 5, they shine and the sentence says so', () => quick(async () => {
  const p = start(); await walk(p, 4, key => {
    if (key === 'corner') { assert.match(p.plate(), /liczba wypadnie na kościach/); assert.deepEqual(p.a.V.looks, []); }
    if (key === 'why') {
      assert.match(p.plate(), /Czerwone 6 i 8 dają surowce najczęściej\. Tu pola mają 8, 9 i\u00a05/);
      assert.equal(signed.split('lhex').length - 1, 3);
      assert.equal(signed.split('miasto still here').length - 1, 1);
      assert.doesNotMatch(signed, /lnum/);
      const [[x, y, z, glide]] = p.a.V.looks;
      assert.deepEqual([x, y, glide], [2, .72, true]);
      assert.ok(z > p.a.V.z);
      assert.equal(p.a.V.looks.length, 1);
    }
  });
  await until(p, () => said(p, 'village'), 'village'); const { id } = p.st.game.mode.places[0], s = p.st.game.s, near = s.map.cells.filter(f => [0, 1, 2, 3, 4, 5].some(i => OstojaMoves.cornerId(f, i) === id)); assert.deepEqual(near.map(f => f.n).sort(), [5, 8, 9]); p.a.end();
}));
test('the trade: other goods may be tapped and offered, the bots say no in a friendly way and the wanted goods are meant again; only wood for grain is taken; nothing can be announced', () => quick(async () => {
  const p = start(), at = WAY.findIndex(x => x[0] === 'give'); await walk(p, at); await until(p, () => said(p, 'give'), 'give'); const hand = JSON.stringify(p.st.game.s.hands), t = () => p.st.trade.gracze, clear = () => assert.deepEqual(t(), { give: {}, get: {} });
  const lit = () => { let l; const e = [...p.all().matchAll(/data-a="([^"]*)"/g)].map(([, a]) => ({ dataset: { a }, classList: { toggle(_, on) { if (on) l.push(a); } } })), kids = p.el.children; l = []; const was = kids[2].querySelectorAll; kids[2].querySelectorAll = () => e; p.a.draw(); kids[2].querySelectorAll = was; return [...new Set(l)].join(); };      // what glows
  for (const [give, get] of [[['gory'], ['glina']], [['gory'], ['zboze']], [['las', 'las'], ['zboze']], [['las', 'gory'], ['zboze']], [['las'], ['zboze', 'zboze']], [['any'], ['zboze']], [['las'], ['any']], [['las'], []], [[], ['zboze']]]) {
    for (const k of give) p.tap(`plus:gracze:give:${k}`); for (const k of get) p.tap(`plus:gracze:get:${k}`); const n = p.st.game.s.nextOffer; p.tap('swap'); assert.equal(p.st.game.s.nextOffer, n + 1);
    await until(p, () => said(p, 'no'), `no: ${give} for ${get}`); clear(); assert.equal(JSON.stringify(p.st.game.s.hands), hand); assert.equal(lit(), 'plus:gracze:give:las'); assert.match(p.all(), /data-a="swap"|data-a="none"/);
  }
  // wood wanted instead of given, and too much of something: the way back is lit
  p.tap('plus:gracze:get:las'); assert.ok(said(p, 'less')); assert.equal(lit(), 'minus:gracze:get:las'); p.tap('minus:gracze:get:las'); p.tap('plus:gracze:give:las'); assert.equal(lit(), 'plus:gracze:get:zboze'); p.tap('plus:gracze:give:gory'); p.tap('plus:gracze:get:zboze'); assert.ok(said(p, 'less')); assert.equal(lit(), 'minus:gracze:give:gory'); assert.doesNotMatch(p.all(), /data-a="announce"/); p.tap('minus:gracze:give:gory'); assert.equal(lit(), 'swap'); assert.doesNotMatch(p.all(), /data-a="announce"/);
  p.tap('swap'); await until(p, () => said(p, 'take'), 'take'); p.tap(/data-a="(take:[^"]*)"/.exec(p.all())[1]); await until(p, () => said(p, 'port'), 'port'); assert.deepEqual(p.st.game.s.wishes?.[0] ?? null, null); assert.deepEqual(p.faults, []); p.a.end();
}));
test('Skip asks once; No goes on where it was, also in a window; Yes leads to the menu and it does not come again', () => quick(async () => {
  const p = start(); await walk(p, WAY.findIndex(x => x[0] === 'want')); await until(p, () => said(p, 'want'), 'want'); p.tap('unlearn'); assert.match(p.all(), /Pominąć samouczek\?/); assert.match(p.all(), /w Zasadach/); p.tap('relearn'); assert.equal(p.st.sheet, 'trade'); assert.ok(said(p, 'want')); p.tap('unlearn'); p.tap('learnt:menu'); assert.equal(p.st.screen, 'menu'); assert.equal(p.st.game, null); assert.deepEqual(p.faults, []); p.a.end();
  const q = mount({ store: p.store }); assert.equal(q.st.screen, 'menu'); assert.equal(q.st.sheet, null); q.a.end();
}));
test('Back and Escape ask the same question and never make a move', () => quick(async () => {
  const p = start(); await until(p, () => said(p, 'goal'), 'goal'); assert.equal(OstojaPhoneBack.press(p.a, null, null), true); assert.equal(p.st.sheet, 'unlearn'); OstojaPhoneBack.press(p.a, null, null); assert.equal(p.st.sheet, null); const key = { key: 'Escape', target: {} }; p.el.on.keydown(key); assert.equal(p.st.sheet, 'unlearn'); p.el.on.keydown(key); assert.equal(p.st.sheet, null); assert.ok(said(p, 'goal')); p.a.end();
}));
test('the name window and the report, opened from the settings during the tutorial, work and can be closed', () => quick(async () => {
  const p = start(); await until(p, () => said(p, 'goal'), 'goal'); p.tap('sheet:settings'); p.a.DO.rename(); assert.equal(p.st.sheet, 'name'); p.tap('close'); assert.notEqual(p.st.sheet, 'name'); p.tap('sheet:settings'); p.a.DO.rename(); p.st.nick = 'Ola'; p.tap('named'); assert.notEqual(p.st.sheet, 'name'); assert.equal(p.st.name, 'Ola'); assert.deepEqual(p.faults, []);
}));
test('closed in the middle: at the next start once more from the beginning, and then never by itself', () => quick(async () => {
  const p = start(); await walk(p, 12); p.a.end(); const q = mount({ store: p.store }); assert.equal(q.st.sheet, null); await until(q, () => said(q, 'goal'), 'once more'); q.a.end(); const r = mount({ store: p.store }); assert.equal(r.st.screen, 'menu'); assert.equal(r.st.sheet, null); r.a.end();
}));
test('nobody who has played gets it, nor the app without the first question', () => {
  for (const [k, v] of [['ostoja.settings', '{}'], ['ostoja.stats', '{}'], ['ostoja.lang', 'pl'], ['ostoja.setup', '{}']]) { const p = mount({ store: memory({ [k]: v }) }); assert.equal(p.st.screen, 'menu', k); assert.equal(p.st.sheet, null); p.a.end(); } const p = mount({ greet: false }); assert.equal(p.st.screen, 'menu'); p.a.end();
});
test('from the rules, with a game that waits: the games, the numbers, the last setup and the result stay as they were, and that game lies on the table again', () => quick(async () => {
  const store = memory({ 'ostoja.lang': 'pl', 'ostoja.result': 'x', 'ostoja.stats': 'y' }), old = mount({ store }); old.a.begin(false); old.a.end(); const p = mount({ store }), g = p.st.game; assert.ok(g); const was = new Map([...store.m].filter(([k]) => !['ostoja.hints', 'ostoja.lesson', 'ostoja.art'].includes(k)));
  p.a.DO.go('rules'); p.tap('tutorial'); await walk(p); await until(p, () => p.st.sheet === 'lesson', 'the end'); p.tap('page:1'); p.tap('learnt:menu'); assert.equal(p.st.game, g); assert.equal(p.st.screen, 'menu'); for (const [k, v] of was) assert.equal(store.getItem(k), v, k); assert.deepEqual([...store.m.keys()].filter(k => !was.has(k)).sort(), ['ostoja.art', 'ostoja.hints', 'ostoja.lesson']);
  assert.deepEqual(JSON.parse(store.getItem('ostoja.hints')).sort(), ['build', 'end', 'place', 'roll', 'trade']); assert.deepEqual(p.faults, []); p.a.end();
}));
test('from the rules opened during a game there is no tutorial button', () => { const p = mount({ store: memory({ 'ostoja.lang': 'pl' }) }); p.a.begin(false); p.a.DO.go('rules'); assert.doesNotMatch(p.all(), /data-a="tutorial"/); p.a.end(); });
test('it works with every choice in the settings that changes how a turn goes', () => quick(async () => {
  for (const set of [{ 'play.confirm': false, 'play.spots': false, 'play.wait': false, 'play.hints': false, 'play.pace': 'bardzo', 'look.ports': 'zawsze' }]) { const p = mount({ store: memory({ 'ostoja.settings': JSON.stringify(set) }) }); p.a.DO.tutorial(); for (const [key, what] of WAY) { if (what === 'put' && !p.st.game.mode) continue; await until(p, () => said(p, key), key); if (typeof what === 'string') p.tap(what); else await what(p); } await until(p, () => p.st.sheet === 'lesson', 'the end'); assert.deepEqual(p.faults, []); p.a.end(); }
}));
test('737: at the end, where reports are possible, the settings open where one is sent, once; closing them goes on, too', () => quick(async () => {
  for (const [lang, leave] of [['pl', p => p.tap('page:1')], ['en', p => p.tap('close')]]) {
    const store = memory({ 'ostoja.lang': lang }), p = mount({ store, report: async () => ({ ok: true, status: 200, json: async () => null }) }), tab = p.st.tab; p.a.DO.go('rules'); p.tap('tutorial'); await walk(p); await until(p, () => p.st.sheet === 'lesson', 'the end');
    p.tap('page:1'); assert.equal(p.st.sheet, 'settings'); assert.equal(p.st.tab, 'app'); assert.match(p.all(), lang === 'pl' ? /Masz pomysł albo coś nie działa/ : /Got an idea/); assert.match(p.all(), /data-a="report"/);
    p.tap('report'); assert.equal(p.st.sheet, 'report'); p.a.DO.rend(); p.a.draw(); assert.equal(p.st.sheet, 'settings', 'a look at the report leads back');
    leave(p); await until(p, () => p.st.sheet === 'lesson', 'the last page'); assert.match(p.all(), /data-a="learnt:setup"/); assert.equal(p.st.tab, tab); p.tap('learnt:menu'); assert.equal(p.st.screen, 'menu'); assert.deepEqual(p.faults, []); p.a.end();
  }
}));
