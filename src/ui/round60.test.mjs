// The summary after a game (ticket r60, PLAN points 158 and 115): the same three things from every ending, and later from the menu.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty(k, v) { this[k] = v; } }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), sleep = ms => new Promise(ok => setTimeout(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, log: { report: (k, e) => faults.push(e), step() {} } });
  return { ...a, a, el, store, faults, row: kids[1], hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok((a.draw(), kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML).includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
const NAMES = ['Ola', 'Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'];
// A whole game of bots, as the rules end it.
const played = (players, seed, size = 'srednia') => { let s = R.create({ map: OstojaMap.make({ seed, size, shape: 'wyspa', deal: 'rowny' }), players, tales: true, awards: true, seed, loose: true }); for (let i = 0; !s.over && i < 5000; i++) s = R.apply(s, OstojaBots.choose(R.view(s, R.waiting(s)[0]), 3) || OstojaBots.choose(R.view(s, s.turn), 3)); assert.ok(s.over); return s; };
const GAMES = [played(2, 11), played(4, 5, 'duza'), played(6, 8, 'ogromna')];
function at(s, { store = memory(), end = 'back', many = false } = {}) {      // this game on a phone, at its end
  const p = mount({ store }); Object.assign(p.st.set, { seats: NAMES.slice(0, s.players).map((name, i) => i === 0 ? { me: 1 } : many && i === 1 ? { open: 1, local: 1, name } : { bot: 2, name }) }); p.begin(false); const g = p.st.game; g.veil = false;
  g.s = end === 'lose' ? { ...s, over: null } : s; p.a.DO[end](); p.draw(); assert.equal(p.st.screen, 'result'); return p;
}
const rows = html => [...(/<ol class="sums">(.*?)<\/ol>/.exec(html)?.[1] ?? '').matchAll(/<li[^>]*><s>(\d)\.<\/s>.*?<p[^>]*>([^<]*)<\/p><b>(\d+) <small>[^<]*<\/small><\/b>(.*?)<\/li>/g)].map(m => ({ place: +m[1], name: m[2], points: +m[3], from: [...m[4].matchAll(/aria-label="([^":]*): [^"]*">.*?<s>\+(\d+)<\/s>/g)].map(x => [x[1], +x[2]]) }));
const island = (p, s) => { p.tap('island'); assert.equal(p.st.screen, 'game'); assert.equal(p.st.game.map.houses.length, s.map.houses.length); assert.equal(p.st.game.map.roads.length, s.map.roads.length); assert.ok(p.row.hidden); assert.deepEqual([...(p.see(), p.hud.innerHTML + p.html()).matchAll(/data-a="([^"]*)"/g)].map(m => m[1]), ['toresult'], 'nothing to play, one way back'); p.tap('toresult'); assert.equal(p.st.screen, 'result'); };
const three = (p, s, points = s.over.points) => {      // points of everybody, the island and back, the summary
  const end = p.html(); for (const x of points) assert.match(end, new RegExp(`\\b${x} (punkt|point)`)); island(p, s); p.tap('sheet:stats'); const l = rows(p.html()); assert.deepEqual(l.map(x => x.points).sort((a, b) => a - b), [...points].sort((a, b) => a - b)); assert.match(p.html(), /Rzuty kośćmi|Dice rolls/); p.tap('close'); return l;
};

test('158: the summary: everybody in order, and what gave the points adds up to them', () => {
  for (const s of GAMES) {
    const p = at(s), l = three(p, s); assert.equal(l[0].points, s.over.points[s.over.winner]); assert.equal(l[0].place, 1);
    for (const x of l) { assert.ok(x.from.length, x.name); assert.equal(x.from.reduce((a, f) => a + f[1], 0), x.points, x.name); } assert.ok(l.every((x, i) => i < 2 || x.points <= l[i - 1].points)); assert.deepEqual(p.faults, []); p.end();
  }
  assert.ok(GAMES.some(s => s.over.kronika.some(Boolean))); assert.ok(GAMES.some(s => s.awards.droga !== null || s.awards.porty !== null));
});
test('158: the same points are the same place, on the end screen and in the summary', () => {
  const s = GAMES[1], p = at({ ...s, over: { ...s.over, winner: 0, best: [0], points: [12, 7, 11, 11], places: undefined } }); assert.deepEqual([...p.html().matchAll(/<p><s>(\d)\.<\/s>/g)].map(m => +m[1]), [2, 2, 4]); p.tap('sheet:stats'); assert.deepEqual(rows(p.html()).map(x => x.place), [1, 2, 2, 4]); p.end();
});
test('158: every ending on this phone: somebody else, a draw, a standstill, nothing left to win, giving up, several people', () => {
  const s = GAMES[1], over = o => ({ ...s, over: { ...s.over, ...o } });
  for (const [x, o] of [[over({ winner: 2, best: [2], points: [7, 11, 12, 11] })], [over({ reason: 'zastoj', winner: null, draw: true, best: [0, 2], points: [12, 7, 12, 11] })], [over({ reason: 'zasieg' })], [s, { many: true }]]) { const p = at(x, o); three(p, x); assert.deepEqual(p.faults, []); p.end(); }
  const p = at(s, { end: 'lose' }), l = three(p, p.st.game.s); assert.notEqual(l[0].name, 'Ty'); assert.ok(l.every(x => x.from.reduce((a, f) => a + f[1], 0) === x.points), 'the cards too'); p.tap('sheet:stats'); assert.match(p.html(), /Gra poddana/); p.tap('close'); p.a.DO.back(); assert.equal(p.html().includes('Remis'), false); assert.deepEqual(p.faults, []); p.end();
});
test('158: after a restart the last result opens from the menu, whole; the game that waits stays as it was; the way back is the menu', () => {
  const s = GAMES[2], store = memory(), p = at(s, { store }), first = p.html().replace(/<button[^>]*data-a="(?:again|goon)".*?<\/button>/g, ''); p.tap('home'); p.begin(false); const waits = p.st.game.s.map.cells.length, key = p.st.game.key; p.end();
  const q = mount({ store }), under = q.st.game; assert.equal(under.key, key); q.tap('sheet:mgear'); q.tap('past'); assert.equal(q.html(), first, 'the same end screen'); assert.doesNotMatch(q.html(), /data-a="(again|goon)"/); three(q, s);
  q.tap('home'); assert.equal(q.st.screen, 'menu'); assert.equal(q.st.game, under); assert.equal(q.st.game.s.map.cells.length, waits); q.tap('go:saves'); q.tap(`load:${key}`); assert.equal(q.st.screen, 'game'); assert.equal(q.st.game.s.over, null); assert.deepEqual([...p.faults, ...q.faults], []); q.end();
});
test('158: the last result keeps no cards, speaks the language of now, and a later game that is not over does not push it out', () => {
  const store = memory(), p = at(GAMES[1], { store }), kept = store.getItem('ostoja.result'); assert.doesNotMatch(kept, /"(hands|tales|deck|known|rng)"/); assert.ok(kept.length < 20_000, String(kept.length)); p.tap('home'); p.begin(false); p.st.game.s = { ...p.st.game.s, phase: 'main', rolls: [35] }; p.end();
  store.setItem('ostoja.stats', '{"rolls":[35],"names":["Ty","Jagna"]}'); store.setItem('ostoja.lang', 'en'); const q = mount({ store }); q.tap('sheet:mgear'); assert.match(q.html(), /data-a="sheet:stats"/); assert.match(q.html(), /Last result/); q.tap('past'); q.tap('sheet:stats'); assert.ok(rows(q.html()).some(x => x.name === 'You')); assert.deepEqual(q.faults, []); q.end();
});
test('158: a damaged last result is no result; the old numbers of 0.2.0 still open', () => {
  const store = memory(); at(GAMES[0], { store }).end(); const good = store.getItem('ostoja.result');
  for (const f of [() => 'x', () => '{}', d => (d.s.over.points = [1], d), d => (d.s.over.winner = 7, d), d => (d.names[1] = '<b>', d), d => (d.s.map.houses[0].team = 9, d), d => (d.s.map.cells = [], d), d => (d.hues = [0, 0], d), d => (d.levels = [2], d), d => (d.v = 0, d)]) {
    const x = f(JSON.parse(good)); store.setItem('ostoja.result', typeof x === 'string' ? x : JSON.stringify(x)); const q = mount({ store }); q.tap('sheet:mgear'); assert.doesNotMatch(q.html(), /data-a="past"/); q.tap('sheet:stats'); assert.match(q.html(), /class="tally/); assert.deepEqual(q.faults, []); q.end();
  }
});
test('158: a full storage: better no last result than an older one', () => {
  const store = memory(), put = store.setItem; at(GAMES[0], { store }).end(); assert.ok(store.getItem('ostoja.result')); store.setItem = (k, v) => { if (k === 'ostoja.result') throw new Error('full'); put(k, v); }; const p = at(GAMES[1], { store }); assert.equal(store.getItem('ostoja.result'), null); three(p, GAMES[1]); assert.deepEqual(p.faults, []); p.end();
});
test('158: how long the game was: rounds always, minutes when they were counted; a long break counts little; kept with the game', () => {
  const real = Date.now; let now = real(); Date.now = () => now;
  try {
    const store = memory(), p = mount({ store }); p.begin(false); const g = p.st.game;
    const move = ms => { now += ms; p.a.play({ type: g.s.phase === 'roll' ? 'roll' : 'end', player: g.s.turn }); }; assert.equal(g.spent, 0); move(60_000); if (g.s.phase === 'main') move(120_000); const spent = g.spent; assert.ok(spent >= 60_000); assert.equal(JSON.parse(store.getItem(g.key)).spent, spent); p.end();
    now += 86_400_000; const q = mount({ store }); assert.equal(q.st.game.spent, spent, 'the night does not count'); q.end();
    const old = JSON.parse(store.getItem(g.key)); delete old.spent; store.setItem(g.key, JSON.stringify(old)); const r = mount({ store }); assert.equal(r.st.game.spent, undefined); r.a.DO.lose(); r.tap('sheet:stats'); assert.match(r.html(), /Długość gry: \d+ rund[ay]?</); r.end();
    const t = at(GAMES[1]); t.st.game.spent = 4_020_000; t.tap('sheet:stats'); assert.match(t.html(), /Długość gry: \d+ rund[ay]?, 1 godz\. 7 min/); t.end();
  } finally { Date.now = real; }
});

// ---- online
function fake() {
  const c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, saved: () => null, close() {}, wake() {} };
  for (const k of ['host', 'join', 'resume', 'name', 'move', 'seat', 'seats', 'set', 'start', 'again', 'leave']) c[k] = () => Promise.resolve({ ok: true });
  c.push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; c.connect = on => { c.on = on; return c; }; return c;
}
function room(s, { store = memory({ 'ostoja.name': 'Jagna' }), host = 1 } = {}) {      // I am Jagna, on the second seat
  const c = fake(), p = mount({ store, connect: c.connect }), seats = NAMES.slice(0, s.players).map((name, i) => i < 3 ? { who: i + 1, name, here: true, hue: i } : { bot: 2, name, hue: i }), r = phase => ({ phase, host, set: { size: 'duza' }, people: seats.filter(x => x.who).map(x => ({ id: x.who, name: x.name })), seats });
  p.tap('go:online'); c.push('room', { status: 'playing', code: 'ACDEFG', me: 2, host: host === 2, room: r('game') }); c.push('view', { view: R.view({ ...s, over: null }, 1) }); c.push('view', { view: R.view(s, 1) }); c.push('room', { room: r('over') }); p.a.DO.back(); p.draw(); assert.equal(p.st.screen, 'result'); return { ...p, c, r, store };
}
test('158 online: the host has left, somebody has gone: the same three things', () => {
  const s = GAMES[1], p = room(s); three(p, s); const gone = p.r('over'); gone.host = 2; gone.seats[0] = { bot: 2, name: 'Ola', hue: 0, left: true }; p.c.push('room', { room: gone, host: true }); three(p, s); assert.deepEqual(p.faults, []); p.end();
});
test('158 online: a connection that comes back leaves the island and the summary on the screen', () => {
  const s = GAMES[1], p = room(s); p.tap('island'); p.c.push('status', { status: 'lost' }); p.c.push('view', { status: 'playing', view: R.view(s, 1) }); assert.equal(p.st.screen, 'game', 'still the island'); p.tap('toresult'); p.tap('sheet:stats'); p.c.push('status', { status: 'lost' }); p.c.push('view', { status: 'playing', view: R.view(s, 1) }); assert.equal(p.st.sheet, 'stats'); assert.deepEqual(p.faults, []); p.end();
});
test('158 online: the room is gone after the end: the end stays, with its island and its summary, and leads to the menu', () => {
  for (const [where, screen, sheet] of [[[], 'result', null], [['island'], 'game', null], [['sheet:stats'], 'result', 'stats'], [['home'], 'result', null]]) {
    const s = GAMES[1], p = room(s), before = p.html(); where.forEach(x => p.tap(x)); p.c.push('status', { status: 'off', error: 'gone', room: null, view: null, code: null }); assert.deepEqual([p.st.screen, p.st.sheet], [screen, sheet]); if (screen === 'game') p.tap('toresult'); if (sheet) p.tap('close');
    assert.equal(p.html().replace(/<div class="bts">.*/, ''), before.replace(/<div class="bts">.*/, '')); assert.doesNotMatch(p.html(), /Gospodarz zaczyna/); three(p, s); p.tap('home'); assert.equal(p.st.screen, 'menu'); assert.equal(p.st.game, null); assert.deepEqual(p.faults, []); p.end();
  }
});
test('158 online: a game that goes on still ends with the word that the room is gone', () => {
  const s = GAMES[1], p = room(s); p.st.game.s = { ...p.st.game.s, over: null }; p.st.screen = 'game'; p.c.push('status', { status: 'off', error: 'gone', room: null, view: null }); assert.deepEqual([p.st.screen, p.st.sheet], ['online', 'fault']); p.end();
});
test('158 online: a phone that slept through the start of the next game opens the new game, not the old result', () => {
  const s = GAMES[1], p = room(s), next = R.create({ map: OstojaMap.make({ seed: 77, size: 'duza' }), players: 4, seed: 9 }); p.c.push('status', { status: 'lost' }); p.c.push('room', { status: 'playing', room: p.r('game') }); p.c.push('view', { view: R.view(next, 1) });
  assert.equal(p.st.screen, 'game'); assert.equal(p.st.game.s.over, null); assert.equal(p.st.game.map.cells.length, next.map.cells.length); assert.doesNotMatch(p.html(), /class="rest/); assert.deepEqual(p.faults, []); p.end();
});
test('158 online: left after the end, the result waits in the menu with the names of the others and mine', () => {
  const s = GAMES[2], p = room(s); p.tap('home'); p.tap('quit'); assert.equal(p.st.screen, 'menu'); const q = mount({ store: p.store }); q.tap('sheet:mgear'); q.tap('past'); assert.deepEqual(three(q, s).map(x => x.name).sort(), [...NAMES].sort()); assert.deepEqual([...p.faults, ...q.faults], []); p.end(); q.end();
});
