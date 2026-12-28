// The agreed comforts of round 47 (PLAN 17, 35, 37, 50, 55-62, 64): market day, clock at the name, lost phones, taking back, reasons, last moves, the island after the end, costs, the sixth card, hints.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => { const cls = new Set(); return { cls, style: { v: {}, setProperty(k, v) { this.v[k] = v; } }, dataset: {}, classList: { add: k => cls.add(k), remove: k => cls.delete(k), toggle(k, on) { cls[on ? 'add' : 'delete'](k); } }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains(t) { return t === this; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 }; };
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, W = OstojaWords.make('pl'), art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = () => new Promise(ok => real(ok, 0)), settle = async (ok = () => false, n = 80) => { for (let i = 0; i < n && !ok(); i++) await wait(); };
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory({ 'ostoja.settings': '{"play.hints":false}' }), connect } = {}) {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, TAP: a.tap, store, faults, row: kids[1], hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; }, tap(x) { const [k, ...v] = x.split(':'); assert.ok(this.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 3000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1, name: ['Ola', 'Kuba'][i - 1] } : { bot: 1, name: ['Jagna', 'Borys', 'Halka'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', undo: null, dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const line = p => /class="say[^"]*"><p>(.*?)<\/p>/.exec(p.see())?.[1] ?? '', ok = p => { assert.deepEqual(p.faults, []); p.end(); };

test('17: the market day: one good for another in a small window; then everybody gets the trade window with its sign, whoever passed the swap, too', async () => quick(async () => {
  for (const passes of [false, true]) {
    const p = table({ hands: [{ las: 2 }, { owce: 1 }, { gory: 1 }], more: { phase: 'market', pending: [0, 1, 2], dice: [3, 4] } }), g = p.st.game; p.run(); assert.equal(p.st.sheet, 'market'); let html = p.html(); assert.match(html, /class="pn ofw low/); assert.doesNotMatch(html, /data-a="fair"/); assert.match(html, /data-a="skip"/);
    if (passes) p.tap('skip'); else { p.tap('give:gory'); assert.equal(p.st.trade.give, null, 'nothing I do not have'); p.tap('give:las'); p.tap('get:las'); assert.equal(p.st.trade.get, null, 'not for the same'); p.tap('get:glina'); p.tap('fair'); assert.deepEqual([g.hands[0].las, g.hands[0].glina], [1, 1]); }
    await settle(() => g.s.phase === 'main'); await settle(); assert.ok(g.s.fair); assert.equal(p.st.sheet, 'trade'); assert.equal(p.st.trade.tab, 'gracze'); assert.match(p.html(), /class="fair">Dziś handluje każdy z każdym/); p.tap('close'); assert.equal(p.st.sheet, null); ok(p);
  }
}));
test('37: the setup has the choice of the clock; it is told in the waiting room; the line at the name runs, the last ten seconds stand out, and what happened is said', async () => {
  const s = mount(); s.DO.go('setup'); assert.match(s.html(), /Czas na turę.*bez limitu/s); s.tap('set:set.clock=45'); assert.match(s.html(), /45 s/); s.tap('toroom'); s.tap('sheet:terms'); assert.match(s.html(), /45 s/); s.tap('close'); s.tap('start'); assert.equal(s.st.game.s.clock, 45); ok(s);
  const p = table({ set: { clock: 60 }, hands: [{ las: 9 }] }), g = p.st.game; assert.ok(p.row.cls.has('timed')); assert.equal(p.row.style.v['--t'], '1.000'); g.clock = { ...g.clock, left: 30_000, from: null }; p.draw(); assert.equal(p.row.style.v['--t'], '0.500'); assert.ok(!p.row.cls.has('late')); g.clock = { ...g.clock, left: 9_000, from: null }; p.draw(); assert.ok(p.row.cls.has('late'));
  g.clock = { ...g.clock, left: 5, from: null }; p.draw(); await new Promise(ok => real(ok, 30)); assert.match(line(p), /Czas minął: tura przeszła dalej/); p.tap('sheet:moves'); assert.match(p.html(), /aria-label="Twój czas minął"/); ok(p);
});
test('62: a lost phone: said at the name, and when its turn passes; the others play on', () => {
  const calls = [], c = { state: { status: 'off', room: null, view: null, clock: null }, saved: () => null, close() {}, wake() {} }, p = mount({ connect: on => { c.on = on; return c; } }); for (const k of ['move', 'leave', 'hold', 'again', 'set', 'start']) c[k] = (...a) => { calls.push(k); if (k === 'again') c.push('room', { room: { ...c.state.room, phase: 'lobby' } }); return Promise.resolve({ ok: true }); };
  c.push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; p.DO.go('online'); p.draw(); assert.ok(c.on, 'connected');
  let s = R.create({ map: OstojaMap.make({ seed: 5, size: 'srednia' }), players: 2, seed: 3, clock: 60 }); while (s.phase === 'start') s = R.apply(s, OstojaBots.choose(R.view(s, s.turn), 1)); s = { ...s, turn: 1, phase: 'main' };
  const seats = here => [{ who: 1, name: 'Ola', here: true }, { who: 2, name: 'Kuba', here }], room = here => ({ phase: 'game', host: 1, set: {}, people: [{ id: 1 }, { id: 2 }], seats: seats(here) });
  c.push('room', { status: 'playing', me: 1, host: true, room: room(false) }); c.push('view', { view: R.view(s, 0), clock: { ends: Date.now() + 100, of: 60_000, seats: [1] } }); p.draw(); assert.doesNotMatch(p.row.innerHTML, /Ty<\/span><\/b><span class="aw_"><small/); assert.match(p.row.innerHTML, /Kuba<\/span><\/b><span class="aw_"><small title="bez połączenia"/);
  s = R.apply(s, { type: 'end', player: 1 }); c.push('view', { view: R.view(s, 0), clock: { ends: Date.now() + 60_000, of: 60_000, seats: [0] } }); assert.match(line(p), /Kuba: bez połączenia, tura przepada/); assert.equal(p.st.sheet, null); ok(p);
});
test('624: gameplay has no Undo after a build or with an old save', () => {
  const p = table({ hands: [{ las: 2, glina: 2 }, {}] }), g = p.st.game;
  const place = R.places(g.s, 0, 'droga')[0].id, n = g.map.roads.length;
  p.play({ type: 'build', player: 0, kind: 'droga', place });
  assert.equal(g.map.roads.length, n + 1);
  assert.equal(g.hands[0].las, 1);
  assert.doesNotMatch(p.see(), /data-a="undo"/);
  g.s = { ...g.s, undo: { player: 0, kind: 'droga', place } };
  assert.doesNotMatch(p.see(), /data-a="undo"/);
  assert.equal(p.DO.undo, undefined);
  ok(p);
});
test('57: what is not possible says why: the bar, the dice, the list, the trade window, a wrong place on the map', () => {
  const p = table({ hands: [{ las: 1, owce: 5 }], more: { phase: 'roll', dice: null } }), g = p.st.game, tap = a => { const [k, ...v] = a.split(':'); g.no = ''; p.DO[k](v.join(':')); return line(p); };
  assert.equal(tap('end'), 'Najpierw rzuć kośćmi'); assert.equal(tap('sheet:trade'), 'Najpierw rzuć kośćmi'); g.s = { ...g.s, turn: 1 }; for (const a of ['end', 'roll']) assert.equal(tap(a), 'Teraz gra Jagna'); assert.equal(tap('sheet:trade'), 'Poczekaj, aż padną kości'); g.s = { ...g.s, turn: 0, phase: 'main', dice: [1, 2] }; assert.equal(tap('roll'), 'Kości już rzucone, graj dalej');
  p.DO.sheet('build'); assert.equal(tap('cant:droga').replace(/\u00a0/g, ' '), 'Brakuje: 1 × glina'); p.DO.close(); g.s = { ...g.s, hands: [hand({ las: 5, glina: 5, gory: 5, zboze: 5, owce: 5 }), ...g.s.hands.slice(1)] };
  const own = R.board(g.s.map).g.corners.get(M.cornerId(g.map.houses.find(h => h.team === 0), g.map.houses.find(h => h.team === 0).c)); g.mode = { kind: 'wies', at: null, places: [] }; g.no = ''; p.tap; app(p).tap(own.x, own.y, 125); assert.equal(line(p), 'To miejsce jest zajęte'); const next = R.board(g.s.map).g.edges.get(own.edges[0]), o = R.board(g.s.map).g.corners.get(next.a === own.id ? next.b : next.a); app(p).tap(o.x, o.y, 125); assert.equal(line(p), 'Za blisko innej wioski');
  app(p).tap(g.map.cells[0].q / 2 + .5, g.map.cells[0].r * .54 + .36, 125); assert.equal(line(p), 'Wioska staje na rogu pól'); g.mode = null; p.DO.sheet('trade'); p.DO.tab('port'); g.s = { ...g.s, hands: [hand({ las: 3 }), ...g.s.hands.slice(1)] }; p.DO.plus('port:give:las'); assert.match(p.html(), /drewno: potrzeba \d za 1/); p.DO.tab('gracze'); p.DO.plus('gracze:give:glina'); assert.match(p.html(), /Nie masz więcej: glina/); ok(p);
});
const app = p => ({ tap: (x, y, px) => p.TAP(x, y, px) });
test('58: the last moves: pictures with the names, each with its whole sentence to be read aloud, the newest first; my own secrets stay out; kept with the game', () => {
  const store = memory(), p = table({ store, hands: [{ gory: 1, zboze: 1, owce: 1 }, { las: 5, glina: 1 }] }), g = p.st.game; g.setup.seats[1].she = true; p.play({ type: 'buy', player: 0 }); const kind = Object.keys(g.s.tales[0])[0]; p.play({ type: 'end', player: 0 }); g.s = { ...g.s, phase: 'main' }; p.play({ type: 'build', player: 1, kind: 'droga', place: R.places(g.s, 1, 'droga')[0].id }); g.say = 'x';
  assert.match(p.see(), /data-a="sheet:moves" role="button" class="say"/); p.tap('sheet:moves'); const html = p.html(), all = [...html.matchAll(/<li><div class="ev" role="img" aria-label="(.*?)"/g)].map(m => m[1]); assert.deepEqual(all, ['Jagna zbudowała drogę', 'Kupujesz kartę rozwoju']); assert.match(html, /class="wh" style="--c:#3e7cce">.*?<b class="nm_">Jagna/); assert.ok(!JSON.stringify(g.log).includes(kind)); assert.doesNotMatch(html, new RegExp(OstojaWords.TEXT[`card.${kind}`][0])); p.DO.leave(); p.end();
  const q = mount({ store }); assert.deepEqual(q.faults, []); q.tap('go:saves'); q.tap(`load:${q.st.game.key}`); q.tap('sheet:pause'); q.tap('sheet:moves'); assert.match(q.html(), /zbudowała drogę/); ok(q);
  const d = JSON.parse(store.getItem(OstojaSave.KEY)); d.log = [{ type: 'discard', player: 0, n: '<b>' }]; const w = mount({ store: memory({ [OstojaSave.KEY]: JSON.stringify(d) }) }); w.tap('go:saves'); w.tap(`load:${w.st.game.key}`); w.tap('sheet:pause'); w.tap('sheet:moves'); assert.match(w.html(), /Jeszcze nic/); w.end();
});
test('642, 643: live harvest names the recipients and uses plain dice without a roller portrait', t => {
  const dice = globalThis.OstojaDice;
  t.after(() => { globalThis.OstojaDice = dice; });
  globalThis.OstojaDice = { face: (skin, value) => `<i data-die="${skin}-${value}"></i>` };
  const extras = OstojaExtras({
    st: { look: { dice: 'malachite' } },
    G: () => ({ names: ['Ola', 'Jagna'] }),
    me: () => 0, hot: () => false, words: W, ic: () => '',
    NAMES: { las: 'drewno' }, TEAM: ['brown', 'blue'],
    face: p => `<i data-player="${p}"></i>`, pic: name => `<i class="p-${name}"></i>`,
  });
  const result = extras.dealt([
    { type: 'roll', player: 1, dice: [2, 4] },
    { type: 'harvest', got: [{ las: 2 }, {}] },
  ]);
  assert.match(result.html, /^<div class="ev harvest-roll"><span class="dd"><i data-die="plain-2"><\/i><i data-die="plain-4"><\/i><\/span><b>6<\/b><\/div>/);
  assert.match(result.html, /class="dl"><span class="wh" style="--c:brown">.*?Ola.*?\+2/);
  assert.doesNotMatch(result.html, /Jagna|data-player="1"|class="dl mine"/);
  assert.match(result.label, /^Wynik rzutu: 6\. Ola:/);
});
test('665: every rounded board die uses its correct atlas column with a coloured throw selected', () => {
  const p = table(), game = p.st.game;
  p.st.look.dice = 'malachite';
  p.st.look.leather = true;
  for (let value = 1; value <= 6; value++) {
    game.s = { ...game.s, dice: [value, 7 - value] };
    const hud = p.see();
    const dice = hud.match(/data-a="roll"[^>]*>(.*?)<\/button>/)?.[1];
    assert.equal(dice, `<i class="board-die" style="--face:${(value - 1) * 20}%"></i><i class="board-die" style="--face:${(6 - value) * 20}%"></i>`);
    assert.match(hud, /class="hand leather-hand"/);
  }
  ok(p);
});
test('478, 479: Chronicle opens one harvest dialog and preserves its scroll and focus', t => {
  const p = table(), g = p.st.game, dice = globalThis.OstojaDice;
  t.after(() => { globalThis.OstojaDice = dice; });
  globalThis.OstojaDice = { face: (skin, value) => `<i data-die="${skin}-${value}"></i>` };
  p.st.look.dice = 'sea';
  g.log = [
    { round: 1, turn: 0, player: 0, type: 'roll', dice: [2, 4], got: [{ las: 3 }, { zboze: 1 }] },
    { round: 1, turn: 0, player: 0, type: 'build', kind: 'droga' },
    { round: 1, turn: 0, player: 1, type: 'build', kind: 'wies' },
    { round: 1, turn: 0, player: 0, type: 'buy' },
    { round: 2, turn: 1, player: 1, type: 'roll', dice: [1, 2] },
    { round: 2, turn: 1, player: 1, type: 'discard', n: 3 },
  ];
  p.DO.sheet('moves'); p.draw();
  const html = p.html();
  assert.ok(html.indexOf('Runda 2') < html.indexOf('Runda 1'), 'newest round first');
  assert.equal((html.match(/class="chronicle-turn"/g) || []).length, 2);
  assert.deepEqual([...html.matchAll(/data-die="([^"]+)"/g)].map(x => x[1]), ['plain-1', 'plain-2', 'plain-2', 'plain-4']);
  assert.match(html, /build-hammer[^>]*><i class="p-tb-lupek cd"/);
  assert.equal((html.match(/class="build-hammer"/g) || []).length, 3);
  assert.match(html, /aria-label="Budujesz drogę"><img class="build-hammer"/);
  assert.match(html, /aria-label="Jagna: nowa wioska"><span class="wh"/);
  assert.match(html, /harvest-none[^>]*>Nikt nic nie dostał/);
  assert.match(html, /class="g discard-loss"><s>−3<\/s>/);
  const trigger = html.match(/data-a="(moveharvest:\d+)"/)?.[1];
  assert.ok(trigger, 'only a roll with recipients has a trigger');
  assert.equal((html.match(/data-a="moveharvest:/g) || []).length, 1);
  assert.match(html, /aria-haspopup="dialog">Zbiory<\/button>/);
  assert.doesNotMatch(html, /<dialog|harvest-fan/); assert.doesNotMatch(html.slice(html.indexOf('class="chronicle-turn"')), /p-g-las/);
  const position = { scrollTop: 140 };
  let markup = p.page.innerHTML, focused = false, drawDialog;
  Object.defineProperty(p.page, 'innerHTML', { get: () => markup, set: value => { markup = value; position.scrollTop = 0; drawDialog = null; } });
  p.page.querySelectorAll = query => query.includes('.roll') ? [position] : [];
  p.page.querySelector = query => {
    if (query === '.move-harvest-popup' && markup.includes('class="move-harvest-popup"')) {
      drawDialog ??= { open: false, isConnected: true, addEventListener(event, callback) { this[event] = callback; }, showModal() { this.open = true; } };
      return drawDialog;
    }
    if (query === `[data-a="${trigger}"]`) return { focus(options) { focused = options.preventScroll; } };
    return null;
  };
  p.tap(trigger);
  const harvest = p.html().match(/<dialog.*?<\/dialog>/)?.[0];
  assert.ok(drawDialog.open, 'the harvest opens as a modal');
  assert.match(harvest, /aria-label="Kto dostał surowce"/);
  assert.equal((harvest.match(/<li>/g) || []).length, g.names.length, 'one row per player');
  assert.match(harvest, /Jagna/); assert.match(harvest, /Borys.*aria-label="Bez surowców"/);
  assert.match(harvest, /\+3<\/s><i class="p-g-las"/);
  assert.match(harvest, /\+1<\/s><i class="p-g-zboze"/);
  assert.equal(position.scrollTop, 140);
  // A move arriving while the dialog is open does not change the selected harvest.
  g.log.push({ round: 3, turn: 1, player: 1, type: 'roll', dice: [4, 4], got: [{}, {}, { gory: 2 }] });
  assert.doesNotMatch(p.html().match(/<dialog.*?<\/dialog>/)?.[0], /p-g-gory/);
  p.tap('closemoveharvest');
  assert.equal(p.st.sheet, 'moves'); assert.doesNotMatch(p.html(), /<dialog/);
  assert.equal(position.scrollTop, 140); assert.equal(focused, true);
  p.tap(trigger);
  drawDialog.close();      // the phone's Back button calls the native dialog close
  assert.doesNotMatch(p.html(), /<dialog/);
  assert.equal(position.scrollTop, 140);  ok(p);
});
test('58: what the bots do is on the list too', async () => quick(async () => { const p = table({ more: { turn: 1, phase: 'roll', dice: null, rolls: [] } }), g = p.st.game; p.run(); await settle(() => g.log?.some(e => e.player === 1 && e.type === 'roll')); assert.ok(g.log.some(e => e.player === 1 && e.type === 'roll')); p.end(); }));
test('59, 60: after the end the island can be looked at and the result opened again; "jeszcze raz" begins at once with the same people and settings', async () => {
  const p = table({ people: 1, set: { early: true, clock: 120 } }), g = p.st.game; g.veil = false; p.DO.lose(); p.draw(); assert.equal(p.st.screen, 'result'); p.tap('island'); assert.equal(p.st.screen, 'game'); assert.ok(p.row.hidden); assert.doesNotMatch(p.see(), /data-a="(end|roll|sheet:build)"/); p.tap('toresult'); assert.equal(p.st.screen, 'result');
  const names = g.names, seed = g.setup.seed; p.st.set.early = false; p.tap('again'); const n = p.st.game; assert.notEqual(n, g); assert.equal(p.st.screen, 'game'); assert.deepEqual(n.names, names); assert.ok(n.s.early && n.s.clock === 120 && !n.s.over); assert.notEqual(n.setup.seed, seed); ok(p);
});
test('35, 61: the costs of this game a tap away from a swap, no longer in the menu, and how often every number came against how often it should', () => {
  const p = table({ set: { costs: 'ostoja' }, hands: [{ las: 1 }], more: { rolls: Array.from({ length: 36 }, () => 34) } }); p.tap('sheet:pause'); assert.doesNotMatch(p.html(), /sheet:prices/); p.tap('close'); p.tap('sheet:trade'); p.tap('crib:trade'); const html = p.html(); for (const w of ['Droga', 'Wioska', 'Miasto', 'Karta rozwoju', '1 punkt', '2 punkty']) assert.ok(html.includes(w), w); assert.equal((html.match(/class="no"/g) || []).length, Object.values(M.COSTS.ostoja).slice(0, 5).filter((_, i) => i !== 3).reduce((n, c) => n + Object.keys(c).filter(k => k !== 'las').length, 0)); p.tap('uncrib'); p.tap('close'); p.tap('sheet:pause'); p.tap('sheet:stats'); assert.match(p.html(), /36<small>100%<\/small><\/em>/); assert.match(p.html(), /<b class="">7<\/b><small>6,0<\/small>/); ok(p);
});
test('50: the tale cards are the sixth card of the hand, there from the start, with their number', () => {
  const p = table(), g = p.st.game, cards = () => p.see().match(/class="stack[^"]*"/g); assert.equal(cards().length, 6); assert.match(p.see(), /class="stack tale zero" data-a="sheet:tales" aria-label="Karty rozwoju: 0"/); g.s = { ...g.s, tales: g.s.tales.map((t, i) => i ? t : { wozy: 2, kronika: 1 }) }; assert.equal(cards().length, 6); assert.match(p.see(), /class="stack tale" data-a="sheet:tales" aria-label="Karty rozwoju: 3"/); p.tap('sheet:tales'); assert.match(p.html(), /Weź z banku dwa.*Zagraj/s); assert.match(p.html(), /Zostaje tajemnicą/);
  g.veil = true; p.st.sheet = null; assert.equal(p.see().match(/class="stack veiled"/g).length, 6); ok(p); const q = table({ set: { tales: false } }); assert.equal(q.see().match(/class="stack[^"]*"/g).length, 5); ok(q);
});
test('64: hints: one at a time, each once, also after a restart; they can be switched off on the first one and brought back', () => {
  const store = memory(), roll = { phase: 'roll', dice: null }, p = table({ store, more: roll }), g = p.st.game; assert.match(p.see(), /class="hint at-roll".*Wyłącz podpowiedzi/s); g.s = { ...g.s, phase: 'main', dice: [1, 2] }; assert.equal((p.see().match(/class="hint /g) || []).length, 1); assert.match(p.see(), /hint at-trade/); assert.doesNotMatch(p.see(), /Wyłącz podpowiedzi/); p.tap('hinted'); assert.doesNotMatch(p.see(), /class="hint/, 'one a turn'); g.s = { ...g.s, round: 9 }; assert.match(p.see(), /hint at-end/); p.end();
  const q = table({ store, more: roll }); assert.doesNotMatch(q.see(), /class="hint/); q.DO.set('play.hints=false'); q.DO.set('play.hints=true'); assert.match(q.see(), /hint at-roll/); q.tap('nohints'); assert.doesNotMatch(q.see(), /class="hint/); q.end(); const w = table({ store, more: roll }); assert.equal(w.st.play.hints, false); ok(w);
});
test('55: the screen is asked to stay on during a game and let go afterwards', async () => {
  const kept = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), did = []; Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'pl', wakeLock: { request: async k => { did.push(k); return { released: false, release: async () => { did.push('off'); } }; } } } });
  try { const p = table(); await wait(); p.draw(); await wait(); assert.deepEqual(did, ['screen']); p.DO.leave(); p.draw(); await wait(); assert.deepEqual(did, ['screen', 'off']); ok(p); } finally { Object.defineProperty(globalThis, 'navigator', kept); }
});
