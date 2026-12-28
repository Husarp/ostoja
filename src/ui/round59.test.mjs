// What is shown (PLAN 139-144): descriptions and the list after a roll stay until a tap, swaps as house, goods, arrows, goods, house, new cards come down into the hand with "+1", the bottom bar, nothing built before the roll.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => { const cls = new Set(); return { cls, style: { v: {}, setProperty(k, v) { this.v[k] = v; } }, dataset: {}, classList: { add: k => cls.add(k), remove: k => cls.delete(k), toggle(k, on) { cls[on ? 'add' : 'delete'](k); } }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 }; };
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, M = OstojaMoves, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, sleep = ms => new Promise(ok => real(ok, ms)), settle = async (ok = () => false, n = 80) => { for (let i = 0; i < n && !ok(); i++) await sleep(0); };
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
// tap() goes the way of a finger: the click of the app's own listener, with its drawing; seen() is only what is really on the screen
function mount({ store = memory({ 'ostoja.settings': '{"play.hints":false}' }), connect } = {}) {
  const el = node(), kids = Array.from({ length: 7 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } }), [, row, hud, page, , notice, builds] = kids;
  const click = x => el.on.click({ stopPropagation() {}, target: { closest: () => ({ dataset: { a: x } }) } });
  return { ...a, a, el, store, faults, row, hud, page, notice, builds, click, seen: () => (row.hidden ? '' : row.innerHTML) + (hud.hidden ? '' : hud.innerHTML) + notice.innerHTML + (builds.hidden ? '' : builds.innerHTML) + page.innerHTML, tap(x) { assert.ok(this.seen().includes(`data-a="${x}"`), `no button ${x}`); click(x); } };
}
const quick = async f => { const keep = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => real(g, ms > 3000 ? ms : 0); try { return await f(); } finally { globalThis.setTimeout = keep; } };
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o }), RICH = hand({ las: 5, gory: 5, glina: 5, zboze: 5, owce: 5 });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); p.st.play.list = 'stuk'; Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1, name: ['Ola', 'Kuba'][i - 1] } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', undo: null, dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const ok = p => { assert.deepEqual(p.faults, []); p.end(); };

// online: a pretended connection, answers come when the test wants them
function online({ s, clock = null }) {
  const calls = [], c = { state: { status: 'off', room: null, view: null, clock: null }, saved: () => null, close() {}, wake() { calls.push(['wake']); } }, p = mount({ connect: on => { c.on = on; return c; } });
  for (const k of ['move', 'leave', 'hold', 'again', 'set', 'start']) c[k] = (...a) => new Promise(done => calls.push([k, ...a, done])); const push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; p.DO.go('online'); p.draw();
  const seats = [{ who: 1, name: 'Ola', here: true }, { who: 2, name: 'Kuba', here: true }, { bot: 1, name: 'Borys' }].slice(0, s.players); push('room', { status: 'playing', me: 1, host: true, room: { phase: 'game', host: 1, set: {}, people: [{ id: 1 }, { id: 2 }], seats } }); const view = s => { push('view', { view: R.view(s, 0), clock }); }; view(s); p.draw(); return { p, c, calls, push, view };
}
function started(more = {}, players = 3) { let s = R.create({ map: OstojaMap.make({ seed: 5, size: 'srednia' }), players, seed: 3, market: true, tales: true, awards: true, clock: more.clock || 0 }); while (s.phase === 'start') s = R.apply(s, OstojaBots.choose(R.view(s, s.turn), 1)); return { ...s, turn: 0, phase: 'main', dice: [3, 5], hands: Array.from({ length: players }, () => ({ ...RICH })), ...more }; }
const roll = (p, player = 0, want = got => Object.keys(got[0] || {}).length > 0) => { const g = p.st.game, s = { ...g.s, phase: 'roll', turn: player, dice: null, on: { ...g.s.on, market: false } }; for (let rng = 1; rng < 5000 || assert.fail('no such throw'); rng++) { const n = R.apply({ ...s, rng }, { type: 'roll', player }); if (want(n.last.find(e => e.type === 'harvest')?.got || [], n)) { g.s = { ...s, rng }; p.play({ type: 'roll', player }); p.draw(); return n; } } };
const read = p => { p.st.game.cards[0].at = 0; p.tap('next'); }, plain = t => t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('140: after a roll the list says who got what, me first, only what the fields gave; the bots wait for the tap and then go on', async () => quick(async () => {
  const p = table({ seats: 4, hands: [{ las: 7 }, { gory: 9 }] }), g = p.st.game, n = roll(p, 1, got => got.filter(x => Object.keys(x || {}).length).length > 2 && Object.keys(got[0]).length > 0), got = n.last.find(e => e.type === 'harvest').got; p.run(); await settle(); p.draw();
  const l = [...p.seen().matchAll(/<div class="dl(?: lots)?">(.*?)<\/div>/g)]; assert.equal(l.length, got.filter(x => Object.keys(x || {}).length).length); assert.match(plain(l[0][1]), /^ ?Ty \+/); assert.match(p.seen(), /Kliknij, żeby grać dalej/);
  assert.equal(p.seen().match(/class="dl.*?<\/small>/s)[0].match(/<s>\+\d/g).length, got.flatMap(x => Object.keys(x || {})).length); assert.doesNotMatch(plain(l.map(x => x[1]).join()), /[79]/, 'nothing about what they hold'); assert.match(p.seen(), /data-a="next" aria-label="Wynik rzutu: \d+\. Ty: /);
  const was = g.s; await sleep(60); await settle(); assert.equal(g.s, was, 'the game waits'); read(p); assert.doesNotMatch(p.seen(), /data-a="next"/); await settle(() => g.s !== was, 400); assert.notEqual(g.s, was, 'and goes on after the tap'); ok(p);
}));
test('161: a list that goes by itself does so, too, while something else lies on the table', async () => {
  const p = table(); p.DO.set('play.list=krotko'); const g = p.st.game; roll(p); g.cards = []; const real_ = globalThis.setTimeout; let due; globalThis.setTimeout = (f, ms) => { if (ms === 1500) due = f; return real_(() => {}, 0); }; try { roll(p); } finally { globalThis.setTimeout = real_; }
  assert.equal(g.cards.length, 1); p.st.game = null; due(); assert.equal(g.cards.length, 0); p.st.game = g; ok(p);
});
test('139: a tap on a button takes the description away and does what the button does; so does a tap on the island; a tap in the same moment does not', () => {
  const p = table({ hands: [RICH] }); roll(p); assert.match(p.seen(), /data-a="next"/); p.click('next'); assert.match(p.seen(), /data-a="next"/, 'it has only just come'); p.st.game.cards[0].at = 0; p.tap('sheet:build'); assert.equal(p.st.sheet, 'build'); assert.equal(p.st.game.cards.length, 0); p.tap('close');
  roll(p); p.st.game.cards[0].at = 0; p.a.tap(0, 0, 90); assert.equal(p.st.game.cards.length, 0); assert.doesNotMatch(p.seen(), /data-a="next"/);
  roll(p); p.st.game.cards[0].at = 0; p.tap('end'); assert.equal(p.st.game.s.turn, 1); ok(p);
});
test('139: a clock, a shared phone and a room do not wait for the tap: the game goes on under it, and the newest takes its place', async () => quick(async () => {
  for (const o of [{ set: { clock: 60 } }, { seats: 4, people: 1 }]) { const p = table(o), g = p.st.game; g.veil = false; roll(p, 2); assert.equal(g.cards.length, 1); const was = g.s; p.run(); await settle(() => g.s !== was, 400); assert.notEqual(g.s, was, JSON.stringify(o)); assert.ok(g.cards.length <= 1); ok(p); }
  let s = started({ turn: 1, phase: 'roll', dice: null }), n; const { p, view } = online({ s }); for (let rng = 1; rng < 5000 || assert.fail('no such throw'); rng++) { n = R.apply({ ...s, rng }, { type: 'roll', player: 1 }); if (Object.keys(n.last.find(e => e.type === 'harvest')?.got[0] || {}).length) break; } view(n); p.draw(); assert.match(p.seen(), /class="deals"><div class="dl(?: lots)?">.*?<b class="nm_">Ty<\/b>/);
  s = R.apply(n, { type: 'end', player: 1 }); s = { ...s, turn: 0, phase: 'main' }; view(s); assert.equal(p.st.game.s.turn, 0); p.st.game.cards[0].at = 0; p.tap('sheet:trade'); assert.equal(p.st.sheet, 'trade'); assert.equal(p.st.game.cards.length, 0); ok(p);
}));
test('140: with the setting off everything goes by itself and nobody waits', async () => {
  const p = table(); p.DO.set('play.wait=false'); p.DO.set('play.list=krotko'); assert.match(p.store.getItem('ostoja.settings'), /"play.wait":false/); const g = p.st.game; await quick(async () => { roll(p, 1); assert.match(p.seen(), /class="dl/); assert.doesNotMatch(p.seen(), /Kliknij, żeby grać dalej</); const was = g.s; p.run(); await settle(() => g.s !== was && !g.cards.length, 600); assert.notEqual(g.s, was); assert.equal(g.cards.length, 0); }); ok(p);
});
test('139: the market day is announced until the tap, then its window opens; a game that is opened again in the middle of one goes straight to the window', async () => quick(async () => {
  const p = table({ hands: [{ las: 1 }, { las: 1 }, { las: 1 }] }), g = p.st.game; for (let rng = 1; rng < 5000 || assert.fail('no such throw'); rng++) { const s = { ...g.s, phase: 'roll', dice: null, rng }; if (R.apply(s, { type: 'roll', player: 0 }).phase === 'market') { g.s = s; break; } }
  p.play({ type: 'roll', player: 0 }); p.run(); await settle(); p.draw(); assert.equal(p.st.sheet, null); assert.match(p.seen(), /szyldy-targ.*Dzień targowy.*Kliknij/s); read(p); await settle(() => p.st.sheet); assert.equal(p.st.sheet, 'market'); p.tap('skip'); await settle(() => g.s.phase === 'main', 400); assert.equal(g.cards.length, 0, 'not once more'); ok(p);
}));
test('139: an award and a card that somebody plays stay, one after the other; what else happens stays in its row until the next tap', () => {
  const p = table({ hands: [RICH, RICH], more: { turn: 1 } }), g = p.st.game; g.s = { ...g.s, tales: g.s.tales.map((t, i) => i === 1 ? { danina: 1 } : t) }; p.play({ type: 'play', player: 1, kind: 'danina', good: 'las' }); p.draw(); assert.match(p.seen(), /Tracisz: 1 × drewno/); read(p); assert.equal(g.s.phase, 'main');
  p.play({ type: 'build', player: 1, kind: 'droga', place: R.places(g.s, 1, 'droga')[0].id }); p.draw(); assert.match(p.seen(), /class="ev" role="img" aria-label="[^"]*drog/); g.feed.forEach(x => { x.at = 0; }); p.a.tap(0, 0, 90); p.tap(`buildnotice:${g.feed.find(x => x.build).id}`); assert.doesNotMatch(p.seen(), /class="ev"/);
  const apply = R.apply; R.apply = (s, m) => ({ ...apply(s, m), last: [{ type: 'award', award: 'droga', player: 1, from: null }, { type: 'award', award: 'porty', player: 0, from: 1 }] }); try { p.play({ type: 'bank', player: 1, give: 'zboze', get: 'owce' }); } finally { R.apply = apply; }
  p.draw(); assert.match(p.seen(), /p-aw-a-droga md_.*Jagna/s); read(p); assert.match(p.seen(), /p-aw-a-porty md_.*Ty/s); read(p); assert.doesNotMatch(p.seen(), /data-a="next"/); ok(p);
});
test('549: a notice enters from the right and leaves to the left before the next notice enters', () => {
  const p = table(), g = p.st.game, motion = [];
  p.notice.animate = (frames, options) => {
    const animation = { frames, options, cancel() {} };
    motion.push(animation);
    return animation;
  };
  const make = label => ({ label, html: `<b>${label}</b>`, ms: 0, at: 0 });
  const a = make('First notice'), b = make('Second notice'), c = make('Latest notice');
  g.cards = [a, b]; p.draw();
  assert.equal(motion[0].frames[0].transform, 'translateX(100%)');
  assert.match(p.notice.innerHTML, /First notice/);
  assert.doesNotMatch(p.notice.innerHTML, /Second notice/);
  a.at = 0; p.click('next');
  assert.equal(motion[1].frames.at(-1).transform, 'translateX(-100%)');
  assert.equal(p.notice.inert, true);
  assert.match(p.notice.innerHTML, /First notice/);
  g.cards = [c]; p.draw();
  assert.equal(motion.length, 2);
  motion[1].onfinish();
  assert.equal(motion[2].frames[0].transform, 'translateX(100%)');
  assert.match(p.notice.innerHTML, /Latest notice/);
  assert.doesNotMatch(p.notice.innerHTML, /First notice|Second notice/);
  assert.equal(p.notice.inert, false);
  ok(p);
});

function buildCards(layer) {
  const cards = new Map(), frames = new Map();
  layer.insertAdjacentHTML = (_, html) => {
    const id = +/data-build-id="(\d+)"/.exec(html)[1], card = node(), button = {};
    card.animate = steps => { const motions = frames.get(id) || []; const motion = { steps }; motions.push(motion); frames.set(id, motions); return motion; };
    card.remove = () => cards.delete(id);
    card.querySelector = () => button;
    cards.set(id, card);
  };
  layer.querySelector = selector => cards.get(+/data-build-id="(\d+)"/.exec(selector)[1]);
  return { cards, frames, slot: id => cards.get(id).style.v['--slot'] };
}
for (const timed of [false, true]) test(`600, 601: build notices enter from the left and stack in ${timed ? 'timed' : 'tap'} mode`, t => {
  const p = table({ hands: [RICH, { ...RICH, las: 10, glina: 10 }], more: { turn: 1 }, set: { awards: false } }), g = p.st.game;
  if (timed) { p.DO.set('play.wait=false'); p.DO.set('play.notice=krotko'); }

  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const timers = [];
  t.mock.method(globalThis, 'setTimeout', (f, ms) => {
    if (ms !== 1740) return real(f, ms);
    timers.push(f); return { unref() {} };
  });
  const stack = buildCards(p.builds), build = () => {
    p.play({ type: 'build', player: 1, kind: 'droga', place: R.places(g.s, 1, 'droga')[0].id });
    p.draw();
    return g.feed.filter(x => x.build).at(-1).id;
  };
  const first = build();
  now += 60;
  const second = build();
  assert.deepEqual([stack.slot(first), stack.slot(second)], [1, 0]);
  assert.match(stack.frames.get(second)[0].steps[0].transform, /translateX\(calc\(-100%/);
  assert.equal(timers.length, timed ? 2 : 0, 'each notice has its own timer as soon as it arrives');
  assert.equal(g.cards?.length || 0, 0, 'building still leaves bot play unblocked');
  p.click(`buildnotice:${second}`);
  assert.equal(g.feed.filter(x => x.build).length, 2, 'a tap during entry leaves the card alone');

  now += timed ? 1680 : 310;
  if (timed) timers[0]();
  else p.click(`buildnotice:${second}`);
  const [leaving, remaining] = timed ? [first, second] : [second, first];
  assert.deepEqual(g.feed.filter(x => x.build).map(x => x.id), [remaining]);
  assert.equal(stack.slot(remaining), 0);
  const exit = stack.frames.get(leaving).at(-1);
  assert.match(exit.steps.at(-1).transform, /translateX\(calc\(-100%/);
  exit.onfinish();
  assert.deepEqual([...stack.cards.keys()], [remaining]);

  p.play({ type: 'wish', player: 1, give: null, get: { owce: 1 } }); p.draw();
  assert.match(p.hud.innerHTML, /class="evs/, 'ordinary events stay in the feed');
  assert.doesNotMatch(p.hud.innerHTML, /class="ev" role="img" aria-label="[^"]*drog/);
  if (!timed) {
    const extra = [build(), build(), build()];
    assert.deepEqual(g.feed.filter(x => x.build).map(x => x.id), extra, 'keep the newest three');
    assert.deepEqual(extra.map(stack.slot), [2, 1, 0]);
    assert.equal(g.log.filter(e => e.type === 'build' && e.player === 1).length, 5, 'every build is kept in the Chronicle');
  }
  ok(p);
});

test('549: the game setting selects how long notices stay after entering', () => {
  const p = table(), g = p.st.game;
  p.DO.set('play.wait=false'); p.DO.set('play.notice=dlugo');
  p.DO.sheet('settings'); p.DO.set('tab=gra'); p.draw();
  assert.match(p.seen(), /data-a="set:play.notice=dlugo"[^>]*aria-pressed="true"/);
  p.DO.close();
  p.notice.animate = () => ({ cancel() {} });
  g.s = { ...g.s, turn: 1, tales: g.s.tales.map((t, i) => i ? { jarmark: 1 } : t) };
  const timers = [];
  globalThis.setTimeout = (f, ms) => { timers.push({ f, ms }); return real(() => {}, 0); };
  try { p.play({ type: 'play', player: 1, kind: 'jarmark' }); p.draw(); } finally { globalThis.setTimeout = real; }
  assert.equal(g.cards[0].ms, 5000);
  assert.deepEqual(timers.filter(t => t.ms >= 5000).map(t => t.ms), [5000, 5240]);
  timers.find(t => t.ms === 5240).f();
  assert.equal(g.cards.length, 0);
  assert.equal(p.notice.inert, true);
  ok(p);
});

test('142: my new cards come down to their pile in the hand, also when the hand is not to be seen, and "+n" stands there once for all of a kind', async () => {
  const was = { ...OstojaFx }, frame = globalThis.requestAnimationFrame, log = []; globalThis.requestAnimationFrame = () => 0; let flown; Object.assign(OstojaFx, { can: () => true, word() {}, score() {}, plus: (_, at, n) => log.push([at.y, n]), harvest: async (_, o) => { flown = o; o.cards.forEach(o.land); }, pass: (_, l) => l.forEach(c => c.to.y > 400 && log.push(['down', c.good, c.from.y < 400]) && c.land()) });
  try {
    const p = table({ hands: [{ las: 4 }] }), g = p.st.game, at = top => ({ getBoundingClientRect: () => ({ left: 50, top, width: 40, height: 60 }) }); p.a.st.play.wait = false; for (const x of p.el.children) x.getBoundingClientRect = () => ({ left: 0, top: 0, width: 340 }); const handNode = s => !/\.hand/.test(s) ? null : s.endsWith('.pc') ? at(500) : {
      querySelector: () => at(500),
      querySelectorAll: () => [at(492), at(494)],
    };
    p.hud.querySelector = handNode; p.row.querySelector = s => s.startsWith('[data-a="who:') ? at(0) : null;
    g.s = { ...g.s, map: { ...g.s.map, houses: g.s.map.houses.map(h => h.team ? h : { ...h, kind: 'miasto' }) } }; const n = roll(p, 0, got => Object.values(got[0] || {})[0] > 1); await sleep(30); const sum = Object.values(n.last.find(e => e.type === 'harvest').got[0]); assert.deepEqual(log, sum.map(x => [492, x])); const mine = flown.cards.find(c => c.player === 0); assert.ok(flown.goal(mine).y > 400); p.hud.querySelector = () => null; assert.ok(flown.goal(mine).y > 400, 'the hand is hidden');
    p.hud.querySelector = handNode; log.length = 0; g.s = { ...g.s, phase: 'market', pending: [0] }; p.play({ type: 'market', player: 0, give: { las: 1 }, get: { owce: 1 } }); await sleep(5); assert.deepEqual(log, [['down', 'owce', true], [492, 1]]);
    log.length = 0; g.s = { ...g.s, phase: 'main', tales: g.s.tales.map((t, i) => i ? t : { wozy: 1 }) }; p.play({ type: 'play', player: 0, kind: 'wozy', get: { gory: 2 } }); await sleep(5); assert.deepEqual(log, [['down', 'gory', true], [492, 2]]); assert.deepEqual(p.faults, []); p.end();
  } finally { Object.assign(OstojaFx, was); globalThis.requestAnimationFrame = frame; }
});
test('143: the bar holds its buttons inside its gilded line at every width, and its text size stays limited', () => {
  const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8');
  const dock = /\.ost \.dock\{([^}]*)\}/.exec(css)[1];
  const pad = +/--bar-pad:(\d+)px/.exec(css)[1], side = +/--bar-side:(\d+)px/.exec(css)[1], gap = +/gap:(\d+)px/.exec(dock)[1];
  const [, border, slice] = /\.dock\.x-2::before\{border-width:(\d+)px;border-image:url\([^)]*\) (\d+)/.exec(css);
  assert.match(dock, /padding:0 var\(--bar-pad\)/);
  assert.ok(pad > border * 16 / slice + 3, 'the gold line lies at 16 of the picture\'s 42');
  assert.ok(314 - 2 * side - 2 * pad - 4 * gap - 4 * 46 > 90, 'room for "Koniec tury" on the narrowest phone');
});

// ---- 144: nothing is built, bought, played or traded before the roll, whichever way one tries it; only with the setting
const ways = [['the build list', p => { p.click('sheet:build'); p.click('aim:droga'); }], ['a piece that cannot', p => p.click('cant:wies')], ['the aim itself', p => p.a.aim('wies')], ['a place that was chosen before', p => { p.st.game.mode = { kind: 'droga', at: R.places({ ...p.st.game.s, phase: 'main' }, 0, 'droga')[0], places: [] }; p.click('put'); }], ['the same without asking', p => { p.st.play.confirm = false; const x = R.places({ ...p.st.game.s, phase: 'main' }, 0, 'droga')[0]; p.st.game.mode = { kind: 'droga', at: null, places: [x] }; p.a.tap(x.x, x.y, 90); }], ['a free road from the turn before', p => { p.st.game.s = { ...p.st.game.s, free: 1 }; p.st.game.back = true; p.run(); p.a.aim('droga'); }], ['buying a card', p => { p.click('sheet:build'); p.click('buy'); }], ['playing a card', p => { p.click('sheet:tales'); p.click('tale:jarmark'); p.click('tell:jarmark'); }], ['the bank', p => { p.click('sheet:trade'); if (p.st.sheet === 'trade') { p.click('tab:port'); for (let i = 0; i < 4; i++) p.click('plus:port:give:las'); p.click('plus:port:get:owce'); p.click('swap'); } }]];
for (const [name, go] of ways) test(`144: before the roll: ${name}`, () => {
  const before = early => { const p = table({ hands: [RICH], set: { early, tales: true }, more: { phase: 'roll', dice: null } }), g = p.st.game; g.s = { ...g.s, tales: g.s.tales.map((t, i) => i ? t : { jarmark: 1 }) }; const { roads, houses } = g.map, hand = JSON.stringify(g.s.hands[0]); go(p); p.draw(); const same = g.map.roads === roads && g.map.houses === houses && JSON.stringify(g.s.hands[0]) === hand && JSON.stringify(g.s.tales[0]) === '{"jarmark":1}'; assert.equal(g.s.phase, 'roll'); return { p, same }; };
  const { p, same } = before(false); assert.ok(same, 'nothing has changed'); assert.ok(!p.st.game.mode?.places?.length || p.st.game.mode.kind !== 'droga' || !R.acting(p.st.game.s)); ok(p); ok(before(true).p);
});
test('144: the rules refuse it too, for a room as for a phone', () => {
  const s = started({ phase: 'roll', dice: null }), can = { ...s, phase: 'main' }; for (const m of [{ type: 'build', kind: 'droga', place: R.places(can, 0, 'droga')[0].id }, { type: 'bank', give: 'las', get: 'owce' }, { type: 'buy' }, { type: 'offer', to: [1], give: { las: 1 }, get: { owce: 1 } }]) { assert.throws(() => R.apply(s, { player: 0, ...m }), /not now/, m.type); assert.doesNotThrow(() => R.apply({ ...s, early: true }, { player: 0, ...m }), m.type); } assert.deepEqual(R.legal(s, 0).map(m => m.type), ['roll']);
});
