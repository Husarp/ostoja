// The online screens: with a pretended connection, and as two whole apps in one room of the real src/room.js in memory.
import test from 'node:test'; import assert from 'node:assert/strict'; import { letIn, addBots } from './let-in.mjs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import './player.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaView = { create: () => ({ W: 125, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js'); const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), sleep = ms => new Promise(ok => setTimeout(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, ...more }) {
  const el = node(), kids = [node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, ...more, log: { report: (k, e) => faults.push(e), step() {} } });
  return { ...a, a, store, faults, page: kids[3], hud: kids[2], row: kids[1], type: (cls, value) => el.on.input({ target: { dataset: {}, value, classList: { contains: c => c === cls } } }), tap(x) { const [k, ...v] = x.split(':'); assert.ok(`${kids[1].innerHTML}${kids[2].innerHTML}${kids[3].innerHTML}`.includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
// ---- a pretended connection
function fake(answers = {}) {
  const calls = [], c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, calls, saved: () => c.room || null, close() { calls.push(['close']); }, wake() { calls.push(['wake']); } };
  for (const k of ['host', 'join', 'resume', 'name', 'move', 'hue', 'seat', 'seats', 'set', 'start', 'again', 'leave', 'out', 'skip']) c[k] = (...a) => { calls.push([k, ...a]); return Promise.resolve(answers[k] || { ok: true }); };
  c.push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; c.connect = on => { c.on = on; return c; }; return c;
}
const SET = { size: 'srednia', shape: 'losowa', deal: 'losowy', trade: 'tura', seed: 5, tales: false, awards: false }, BAD = '<img src=x onerror=1>"&\'';
const lobby = (host = 1) => ({ phase: 'lobby', host, set: SET, people: [{ id: 1, name: BAD }, { id: 2, name: 'Kuba' }], seats: [{ who: 1, name: BAD, hue: 0, here: true }, { who: 2, name: 'Kuba', hue: 1, here: false }, { bot: 2, name: BAD, hue: 2 }, {}] });
const said = (c, k) => c.calls.filter(x => x[0] === k);

test('the name is asked once, kept, and can be changed', async () => {
  const c = fake(), store = memory(), p = mount({ store, connect: c.connect }); p.tap('go:online'); assert.doesNotMatch(p.page.innerHTML, /Grasz jako/); p.tap('tojoin'); assert.match(p.page.innerHTML, /Twoje imię/); p.type('nick', '   '); p.tap('named'); assert.equal(p.st.sheet, 'name'); p.type('nick', '<b>Ola'); p.tap('named'); assert.equal(p.st.screen, 'join');
  p.tap('go:online'); assert.match(p.page.innerHTML, /Grasz jako &#60;b&#62;Ola/); p.tap('newroom'); assert.equal(p.st.screen, 'setup'); assert.equal(mount({ store, connect: fake().connect }).st.name, '<b>Ola'); assert.deepEqual(p.faults, []);
});
test('joining: six signs of the room alphabet, errors in a stone window, no scan button', async () => {
  const c = fake({ join: { ok: false, why: 'full' } }), p = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: c.connect }); p.tap('go:online'); p.tap('tojoin'); assert.doesNotMatch(p.page.innerHTML, /Skanuj/); p.type('code', 'acd-0o1'); assert.equal(p.st.code, 'ACD'); assert.doesNotMatch(p.page.innerHTML, /data-a="enter"/); p.type('code', 'acd efgh'); assert.equal(p.st.code, 'ACDEFG');
  p.tap('enter'); await sleep(5); assert.deepEqual(said(c, 'join'), [['join', 'ACDEFG', 'Ola', 0]]); assert.match(p.page.innerHTML, /W pokoju nie ma wolnych miejsc/); p.tap('close'); assert.equal(p.st.screen, 'join'); assert.deepEqual(p.faults, []);
});
test('waiting room: the host changes things, a guest only looks, names never become markup', async () => {
  const c = fake(), p = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: c.connect }); p.st.name; p.tap('go:online'); c.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, host: true, room: lobby() }); assert.equal(p.st.screen, 'lobby'); const html = p.page.innerHTML; assert.doesNotMatch(html, /<img/); assert.match(html, /&#60;img/); assert.match(html, /class="qr"/); assert.match(html, /zaraz wróci/); assert.match(html, /bot, średni/); assert.match(html, /p-player-palette/); assert.match(html, /Zaproś/);
  p.tap('pick:2'); assert.doesNotMatch(p.page.innerHTML, /<img/); p.tap('seat:2=1'); p.tap('pick:2'); p.tap('free:2'); p.tap('addbot:3'); p.tap('addbot:4'); assert.match(p.page.innerHTML, /6 wolnych miejsc/); await sleep(5); assert.deepEqual(c.calls.filter(x => /^seat/.test(x[0])), [['seat', 2, 1], ['seat', 2], ['seat', 3, 2], ['seat', 4, 2]]);
  p.tap('sheet:terms'); assert.equal(p.page.innerHTML.match(/<details class="zw room-scroll"/g).length, 3); assert.match(p.page.innerHTML, /class="term-costs"/); p.tap('roomset'); c.push('room', {}); assert.equal(p.st.screen, 'setup', 'news from the room does not pull the host away'); assert.match(p.page.innerHTML, /<b class="sv">8<\/b>/); assert.match(p.page.innerHTML, /Cel dla 3 graczy/); p.tap('size:duza'); p.tap('about:numbers'); p.tap('aboutpick:losowe'); p.tap('close'); p.tap('setroom'); await sleep(5); assert.equal(said(c, 'set')[0][1].size, 'duza'); assert.equal(said(c, 'set')[0][1].numbers, 'losowe'); p.tap('launch'); assert.equal(said(c, 'start').length, 1);
  c.push('room', { me: 2, host: false }); assert.doesNotMatch(p.page.innerHTML, /data-a="(pick|addbot|roomset|launch|seat)/); assert.match(p.page.innerHTML, /Gospodarz zaczyna grę/); c.push('status', { status: 'off', error: 'removed', room: null }); assert.equal(p.st.screen, 'online'); assert.match(p.page.innerHTML, /Gospodarz zwolnił/); assert.deepEqual(p.faults, []);
});
test('440, 441: only the host sees player removal and skip controls', async () => {
  const c = fake(), p = mount({ connect: c.connect });
  try {
    p.tap('go:online');
    let s = R.create({ map: OstojaMap.make(SET), players: 3, seed: 3 });
    while (s.phase === 'start') s = R.apply(s, R.legal(s, s.turn)[0]);
    s = { ...s, turn: 1, phase: 'main' };
    const game = { ...lobby(), phase: 'game', seats: lobby().seats.slice(0, 3) };
    c.push('room', { status: 'playing', me: 1, host: true, room: game });
    c.push('view', { view: R.view(s, 0) });
    p.tap('who:1');
    assert.match(p.page.innerHTML, /data-a="roomskip"/);
    p.tap('roomskip');
    assert.deepEqual(said(c, 'skip'), [['skip', 1, s.round, undefined]]);
    p.tap('who:1'); p.tap('roomout');
    assert.equal(said(c, 'out').length, 0);
    assert.match(p.page.innerHTML, /budowle zostaną/);
    p.tap('roomout');
    assert.deepEqual(said(c, 'out'), [['out', 2]]);
    c.push('room', { host: false });
    p.tap('who:1'); assert.doesNotMatch(p.page.innerHTML, /data-a="room(?:skip|out)"/);
    assert.deepEqual(p.faults, []);
  } finally { p.end(); }
});

test('341: the host chooses the pace of the bots in the room; in its game this phone\'s own setting is not offered and changes nothing', async () => {
  const c = fake(), p = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: c.connect }), pace = () => { p.st.sheet = 'settings'; p.st.tab = 'gra'; p.draw(); return p.page.innerHTML; }; assert.match(pace(), /data-a="set:play\.pace=szybkie"/); assert.match(pace(), /Online wybiera|online wybiera gospodarz/); p.st.sheet = null;
  p.tap('go:setup'); assert.doesNotMatch(p.page.innerHTML, /set\.pace/, 'on one phone it stays in the settings'); p.tap('go:menu'); p.tap('go:online'); c.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, host: true, room: lobby() }); p.tap('sheet:terms'); assert.doesNotMatch(p.page.innerHTML, /<b>szybkie/); p.tap('roomset'); p.tap('set:set.pace=szybkie'); p.tap('setroom'); await sleep(5); assert.equal(said(c, 'set')[0][1].pace, 'szybkie');
  const set = { ...SET, pace: 'szybkie' }; c.push('room', { room: { ...lobby(), set } }); p.tap('sheet:terms'); assert.match(p.page.innerHTML, /<b>szybkie/); p.tap('close'); const s = R.create({ map: OstojaMap.make(SET), players: 2, seed: 3 }); c.push('room', { status: 'playing', room: { ...lobby(), set, phase: 'game', seats: lobby().seats.slice(0, 2) } }); c.push('view', { view: R.view(s, 0) });
  assert.equal(p.st.screen, 'game'); assert.doesNotMatch(pace(), /play\.pace/); assert.match(pace(), /Szybkie\. W pokoju wybiera je gospodarz/); assert.deepEqual(p.faults, []);
});
test('a lost connection shows a notice; the menu offers the room again; a bot game stays', async () => {
  const c = fake(); c.room = 'ACDEFG'; const p = mount({ connect: c.connect }); assert.match(p.page.innerHTML, /Wróć do pokoju/); p.begin(false); const own = p.st.game; p.DO.leave(); p.draw(); p.tap('resume'); await sleep(2); assert.equal(said(c, 'resume').length, 1); c.push('status', { status: 'lost' }); assert.match(p.page.innerHTML, /Wracam do gry/); p.tap('go:rules'); assert.equal(said(c, 'close').length, 1, 'whoever goes elsewhere no longer waits');
  const map = OstojaMap.make(SET), s = R.create({ map, players: 2, seed: 3 }), room = { ...lobby(), phase: 'game', seats: lobby().seats.slice(0, 2) }; c.push('room', { status: 'playing', me: 2, room }); c.push('view', { view: R.view(s, 1) }); assert.equal(p.st.screen, 'game'); assert.notEqual(p.st.game, own); assert.doesNotMatch(p.row.innerHTML + p.hud.innerHTML, /<img src=x/); c.push('status', { status: 'lost' }); assert.match(p.page.innerHTML, /Wracam do gry/);
  p.tap('sheet:pause'); assert.doesNotMatch(p.page.innerHTML, /Poddaj/); p.tap('sheet:quit'); assert.match(p.page.innerHTML, /Zachowasz swoje miejsce i budowle/); assert.equal(said(c, 'leave').length, 0); p.tap('quit'); assert.equal(said(c, 'leave').length, 1); assert.equal(p.st.game, own); await sleep(5); assert.equal(p.st.screen, 'menu'); assert.deepEqual(p.faults, []);
});
// ---- two apps, one bot, one real room
const until = async (f, why, ms = 8000) => { for (const end = Date.now() + ms; !f();) { assert.ok(Date.now() < end, `never: ${why}`); await sleep(2); } };
const FAST = { ping: 5000, silent: 20_000, answer: 3000, wake: 500, grace: 300, hush: 300, retry: [5, 10] };
async function pair(relay, trade = 'tura') {
  const phone = name => { const store = memory({ 'ostoja.name': name }); return mount({ store, connect: onchange => OstojaOnline.create({ url: 'http://page', store, onchange, Socket: relay.Socket, fetch: relay.fetch, times: FAST }) }); };
  const a = phone('Ola'), b = phone('Kuba'); a.tap('go:online'); a.tap('newroom'); Object.assign(a.st.set, { size: 'srednia', trade }); a.draw(); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room opens'); await addBots(a, 2);
  const code = /<b>(\w{6})<\/b>/.exec(a.page.innerHTML)[1]; b.tap('go:online'); b.tap('tojoin'); b.type('code', code); b.tap('enter'); await letIn(a); await until(() => b.st.screen === 'lobby' && /Kuba/.test(a.page.innerHTML), 'the guest is in'); b.tap('sheet:terms'); assert.match(b.page.innerHTML, /<b>średnia/); b.tap('close'); a.tap('launch'); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the game starts'); return [a, b];
}
function turn(p, met) {      // one step of a person who plays like a bot, only through buttons
  const { st, DO } = p, g = st.game; if (st.screen !== 'game' || g.out.length) return; const s = g.s, me = s.me, go = f => { f(); p.draw(); };
  if (st.sheet === 'trade') { met.add('fair'); go(DO.close); }      // opened by itself on a market day
  if (st.sheet === 'offer') { const o = s.offers.find(o => o.to.includes(me) && !o.answers[me]); met.add('offer'); return go(() => DO[!R.asks(o) && OstojaMoves.canPay(g.hands[me], o.get) ? 'accept' : 'refuse'](o.id)); }
  if (s.phase === 'discard') { if (!s.pending.includes(me)) return; met.add('discard'); return go(() => DO.discard(OstojaBots.choose(s, 2).give)); }
  if (st.sheet === 'market') { met.add('market'); const m = OstojaBots.choose(s, 2); return go(() => { if (m.give) { DO.give(Object.keys(m.give)[0]); DO.get(Object.keys(m.get)[0]); DO.fair(); } else DO.skip(); }); }
  if (s.turn !== me || s.phase === 'market') return; const own = s.offers.find(o => o.from === me); if (own) { if (own.to.every(q => own.answers[q])) { const yes = own.to.find(q => own.answers[q] !== 'nie' && OstojaMoves.canPay(g.hands[me], own.answers[q].get)); if (yes === undefined) go(() => DO.cancel(own.id)); else { met.add('take'); go(() => DO.take(`${own.id}:${yes}`)); } } return; } if (s.phase === 'roll') return go(DO.roll);
  const m = OstojaBots.choose(s, 2); if (m.type === 'build' || m.type === 'thief') return go(() => { if (s.phase === 'main') DO.aim(m.kind); if (!g.mode) return; met.add(m.kind || 'thief'); g.mode.at = g.mode.places.find(x => x.id === (m.place || m.cell)); assert.ok(g.mode.at); DO.put(); if (st.sheet === 'victim') DO.rob(m.from); });
  if (m.type === 'end') return go(DO.end); if (m.type !== 'bank' && (m.type !== 'offer' || R.asks(m))) return go(DO.end); met.add(m.type); go(() => { DO.sheet('trade'); p.draw(); { const k = o => typeof o === 'string' ? { [o]: 1 } : o, tab = m.type === 'bank' ? 'port' : 'gracze'; DO.tab(tab); for (const [side, o] of [['give', m.type === 'bank' ? k(m.give) : m.give], ['get', k(m.get)]]) for (const [good, n] of Object.entries(o)) for (let i = 0; i < n; i++) DO.plus(`${tab}:${side}:${good}`); } DO.swap(); DO.close(); });
}
test('two apps and a bot play a whole game in a real room, with broken connections and one app started anew', async () => {
  const relay = OstojaRelay.create({ delay: 0, times: { pause: 1, show: 1, offer: 300, frames: 1e9 } }); let [a, b] = await pair(relay, 'wszyscy'); const met = new Set(), was = [];
  for (let i = 0, still = 0, n = 0; a.st.screen !== 'result' || b.st.screen !== 'result'; i++) {
    for (const p of [a, b]) { turn(p, met); if (p.faults.length) throw p.faults[0]; const g = p.st.game; if (g?.s && p.st.screen === 'game') { assert.equal(g.s.hands.filter(Boolean).length, 1); assert.ok(g.s.hands[g.s.me]); } } await sleep(1);
    const now = [...relay.rooms.values()][0].room.data.n; still = now === n ? still + 1 : 0; n = now; assert.ok(still < 4000, `stuck: ${a.st.game?.s.phase} ${a.st.sheet} ${b.st.sheet}`);
    if (n > 40 && !was[0]) { was[0] = 1; const cells = a.st.game.map.cells; relay.down = true; relay.cut(); await until(() => /Wracam do gry/.test(a.page.innerHTML), 'the notice'); relay.down = false; await until(() => !/Wracam do gry/.test(a.page.innerHTML + b.page.innerHTML), 'both are back'); assert.equal(a.st.game.map.cells, cells, 'the picture stays'); }
    if (n > 80 && !was[1]) { was[1] = 1; const s = b.st.game.s.me; b.end(); b = mount({ store: b.store, connect: onchange => OstojaOnline.create({ url: 'http://page', store: b.store, onchange, Socket: relay.Socket, fetch: relay.fetch, times: FAST }) }); b.tap('resume'); await until(() => b.st.screen === 'game', 'the new app is in the game'); assert.equal(b.st.game.s.me, s); }
  }
  assert.ok(was[1]); /* a seven with more than seven goods is chance; app2.test.mjs has it for certain */ for (const k of ['wies', 'droga']) assert.ok(met.has(k), `never seen: ${k} (${[...met]})`);
  if (a.st.game.s.over.open) { assert.doesNotMatch(b.page.innerHTML, /<div class="rest|data-a="(goon|halt)"/, 'no points and no decision for a guest'); a.tap('halt'); await until(() => !a.st.game.s.over.open && !b.st.game.s.over.open, 'that was it'); }
  const look = p => [/bg-w-\w+/.exec(p.page.innerHTML)[0], /<div class="rest.*?<\/div>/.exec(p.page.innerHTML)[0]]; assert.deepEqual(look(a), look(b), 'the same picture and the same places'); assert.match(a.page.innerHTML, /Kuba|Ola/); assert.doesNotMatch(b.page.innerHTML, /data-a="again"/);
  const old = a.st.game.mark; a.tap('again'); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the next game, without anybody touching anything'); assert.notEqual(b.st.game.mark, old, 'a new island');
  b.tap('sheet:pause'); b.tap('sheet:quit'); b.tap('quit'); await until(() => a.st.game.seats[1].away, 'the seat is reserved');
  assert.equal(a.st.game.seats[1].bot, undefined);
  await until(() => /Wróć do pokoju/.test(b.page.innerHTML), 'can return from the menu');
  b.tap('resume'); await until(() => b.st.screen === 'game' && !a.st.game.seats[1].away, 'back on the same seat');
  assert.equal(b.st.game.s.me, 1); a.end(); b.end(); relay.end(); assert.deepEqual([...a.faults, ...b.faults], []);
});
test('no network: hosting says so and nothing hangs', async () => { const relay = OstojaRelay.create({ delay: 0 }); relay.down = true; const p = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: onchange => OstojaOnline.create({ url: 'http://page', onchange, Socket: relay.Socket, fetch: relay.fetch, times: FAST }) }); p.tap('go:online'); p.tap('newroom'); p.tap('host'); await until(() => p.st.sheet === 'fault', 'the window'); assert.match(p.page.innerHTML, /Brak połączenia/); assert.equal(p.st.opening, false); p.end(); });
test('the island alone picks the win picture: the same with and without its seed, and both come up', () => { const seen = new Set(); for (let seed = 1; seed < 60; seed++) { const m = OstojaMap.make({ seed }), { seed: _, ...open } = JSON.parse(JSON.stringify(m)); assert.equal(OstojaApp.picture(m), OstojaApp.picture(open)); seen.add(OstojaApp.picture(m)); } assert.equal(seen.size, 2); });
test('harbour signs that are always shown never touch a number, even with the smallest fields', () => {
  let n = 0; for (const u of [1, 1.15, 1.3]) for (let seed = 1; seed < 80; seed++) for (const size of ['srednia', 'duza', 'ogromna']) { const m = OstojaMap.make({ seed, size }), W = 46; for (const p of m.ports) { const { x, y } = OstojaApp.seaAt(p); for (const c of m.cells) if (c.n) { const dx = Math.abs(x - c.q / 2 - .5) * W, dy = Math.abs(y - c.r * .54 - .36) * W; assert.ok(dx > (20 + 8.5) * u || dy > (8.5 + 8.5) * u, `${size} ${seed} ${p.e} u${u}: ${dx} ${dy}`); n++; } } } assert.ok(n > 1000);
});

// Play review of 0.2.0 (PLAN 123): a break of a moment is not spoken of, the host's neither.
for (const [who, lost, other] of [['a guest', 1, 0], ['the host', 0, 1]]) {
  test(`123: ${who} loses the connection for a moment: nothing is said, on either phone; for longer: a sign on their plate and no message, however often; my own notice only then (PLAN 326)`, async () => {
    const relay = OstojaRelay.create({ delay: 0 }), both = await pair(relay), p = both[lost], q = both[other], seat = lost, said = () => q.st.game.say ?? '', shown = () => q.st.game.seats[seat].here;
    const room = [...relay.rooms.values()][0], socket = () => room.sockets.get(room.room.data.seats[seat].who), heard = [], look = setInterval(() => heard.push(/brak połączenia|wraca do gry/.test(said()) || /Wracam do gry/.test(p.page.innerHTML) || shown() === false), 2);
    socket().shut(); await until(() => socket(), 'back at once'); await sleep(450); clearInterval(look); assert.ok(heard.length > 20 && !heard.includes(true), 'a break of a moment');
    const start = Date.now(); relay.down = true; socket().shut(); await sleep(150); assert.equal(shown(), true); assert.doesNotMatch(said(), /brak połączenia/); assert.doesNotMatch(p.page.innerHTML, /Wracam do gry/);
    await until(() => shown() === false, 'marked'); assert.ok(Date.now() - start >= 290); assert.match(q.row.innerHTML, new RegExp(`class="[^"]*gone" data-a="who:${seat}"|data-a="who:${seat}"[^>]*gone`)); assert.equal(said(), ''); await until(() => /Wracam do gry/.test(p.page.innerHTML), 'my own notice');
    relay.down = false; await until(() => shown() === true && !/Wracam do gry/.test(p.page.innerHTML), 'back'); q.draw(); assert.doesNotMatch(q.row.innerHTML, /gone/, 'the sign is gone'); for (let i = 0; i < 2; i++) { relay.down = true; socket().shut(); await until(() => shown() === false, 'marked again'); assert.equal(said(), ''); relay.down = false; await until(() => shown() === true, 'back again'); assert.equal(said(), ''); } both.forEach(x => x.end()); relay.end(); assert.deepEqual([...p.faults, ...q.faults], []);
  });
}
// PLAN 203: with "decline impossible offers" the phone answers by itself, and only where the goods are missing.
for (const [has, name] of [[false, 'is declined by the phone'], [true, 'waits for an answer']]) test(`an offer in a room I ${has ? 'can' : 'cannot'} pay for ${name}`, async () => {
  const relay = OstojaRelay.create({ delay: 0, times: { pause: 1, show: 1, offer: 60_000, frames: 1e9 } }), [a, b] = await pair(relay, 'wszyscy'), met = new Set(); try { b.DO.set('play.pass=true');
  for (const t = Date.now(); a.st.game.s.phase !== 'main' || a.st.game.s.turn !== 0;) { assert.ok(Date.now() - t < 8000, 'my turn never comes'); for (const p of [a, b]) turn(p, met); await sleep(1); }
  const d = [...relay.rooms.values()][0].room.data, put = o => { for (const k in o) if (o[k]?.hands) o[k] = { ...o[k], hands: [{ las: 2 }, has ? { glina: 1 } : { owce: 1 }, {}], offers: [], made: o[k].made.map(() => 0) }; }; put(d); relay.cut(); await until(() => a.st.game.s.hands[0]?.las === 2 && b.st.game.s.hands[1]?.las === undefined && !a.st.game.slow, 'the cards are dealt anew'); b.st.sheet = null; b.st.game.cards = [];
  a.st.sheet = null; a.DO.sheet('trade'); a.draw(); a.DO.tab('gracze'); a.DO.plus('gracze:give:las'); a.DO.plus('gracze:get:glina'); await until(() => b.st.game.s.offers.length || a.st.game.s.offers[0]?.answers[1] || void a.DO.swap(), 'the offer is made');      // sent while the connection breaks it is refused as late: what is marked stays, and it is tapped again
  if (has) { await until(() => b.st.sheet === 'offer', 'the window').catch(e => { const g = b.st.game; e.message += JSON.stringify([b.st.sheet, b.st.screen, g.mode, g.cards, g.air, g.veil, g.opening, g.s.phase, g.s.offers, g.out, g.day, g.back]).slice(0, 900); throw e; }); await sleep(40); assert.equal(b.st.game.s.offers[0].answers[1], undefined); } else { await until(() => !b.st.game.s.offers.length || b.st.game.s.offers[0].answers[1] === 'nie', 'the answer'); assert.notEqual(b.st.sheet, 'offer'); }
  assert.deepEqual([...a.faults, ...b.faults], []); } finally { a.end(); b.end(); relay.end(); }
});
const relay_ = (answer = () => true) => { const sent = [], report = async (url, o) => { const path = url.split('/v1/ostoja/')[1]; sent.push([path, JSON.parse(o.body)]); const ok = answer(path); return { ok, status: ok ? 200 : 500, json: async () => null }; }; return { sent, report, devices: () => sent.filter(x => x[0] === 'device').map(x => x[1]) }; };
test('which phone it is: said once when an online room is made or joined, never over Bluetooth, on one phone or without the mail', async () => {
  const r = relay_(), c = fake(), store = memory({ 'ostoja.name': 'Ola' }), p = mount({ store, connect: c.connect, report: r.report, model: async () => 'Google Pixel 9' }); p.st.version = '1.2.3'; p.DO.go('setup'); p.begin(false); p.DO.leave?.(); await sleep(5); assert.equal(r.devices().length, 0); p.DO.go('online'); p.draw(); await sleep(5); assert.equal(r.devices().length, 0);
  for (let i = 0; i < 3; i++) c.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, host: true, room: lobby() }); await sleep(5); assert.equal(r.devices().length, 1); const { phone, ...d } = r.devices()[0]; assert.match(phone, /^[0-9a-f]{24}$/); assert.deepEqual(d, { model: 'Google Pixel 9', name: 'Ola', version: '1.2.3' }); assert.deepEqual(p.faults, []); p.end();
  const b = relay_(), n = fake(), q = mount({ store: memory({ 'ostoja.name': 'Ola', 'ostoja.by': 'near' }), connect: fake().connect, nearby: { connect: n.connect, watch() {}, rooms: [] }, report: b.report }); q.tap('go:online'); assert.equal(q.st.near, true); n.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, host: true, room: lobby() }); await sleep(5); assert.equal(q.st.screen, 'lobby'); assert.equal(b.sent.filter(x => x[0] === 'device').length, 0); assert.deepEqual(q.faults, []); q.end();
});
test('a report that waited: its arrival is said at the top of the menu, and in a game only once nothing else is on the screen', async () => {
  const waiting = () => ({ 'ostoja.name': 'Ola', 'ostoja.outbox': JSON.stringify([{ id: 'a-b', text: 'x' }]) }), word = /Serwer odebrał twoje zgłoszenie/, all = p => { p.draw(); return p.hud.innerHTML + p.page.innerHTML; };
  const p = mount({ store: memory(waiting()), connect: fake().connect, report: relay_().report }); await sleep(10); assert.match(all(p), word); p.DO.sheet('settings'); assert.doesNotMatch(all(p), word, 'not over a window'); assert.deepEqual(p.faults, []); p.end();
  const r = relay_(), s = memory({ 'ostoja.name': 'Ola' }), q = mount({ store: s, connect: fake().connect, report: r.report }); Object.assign(q.st.set, { size: 'srednia', seats: [{ me: 1 }, { bot: 1 }] }); q.begin(false); const g = q.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], turn: 0 }; g.mode = null; q.st.sheet = 'settings'; q.draw(); s.setItem('ostoja.outbox', waiting()['ostoja.outbox']);
  q.DO.report(); await sleep(10); assert.doesNotMatch(all(q), word, 'the window of reports is open'); q.st.sheet = null; assert.match(all(q), word); assert.equal(q.st.arrived, false); assert.deepEqual(q.faults, []); q.end();
  const no = mount({ store: memory(waiting()), connect: fake().connect, report: relay_(() => false).report }); await sleep(10); assert.doesNotMatch(all(no), word); no.end();
});
