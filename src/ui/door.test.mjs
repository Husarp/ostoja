// PLAN 282 to 285 and 288 on the screens: a room is set up without players, people ask to come in, the setups are remembered, the colour has a button with words.
import test from 'node:test'; import assert from 'node:assert/strict'; import { letIn, addBots } from './let-in.mjs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaView = { create: () => ({ W: 125, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js'); await import('../../phone/web/back.js'); const art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), sleep = ms => new Promise(ok => setTimeout(ok, ms));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
const until = async (f, why) => { for (const end = Date.now() + 8000; !f();) { assert.ok(Date.now() < end, `never: ${why}`); await sleep(2); } };
const FAST = { ping: 5000, silent: 20_000, answer: 3000, wake: 500, grace: 300, retry: [5, 10] };
const relay = OstojaRelay.create({ delay: 0, times: { pause: 1, show: 1, again: 60_000 } }), all = [];
function mount(store = memory({ 'ostoja.name': 'Ola' })) {
  const el = node(), kids = [node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect: onchange => OstojaOnline.create({ url: 'http://page', store, onchange, Socket: relay.Socket, fetch: relay.fetch, times: FAST }), log: { report: (k, e) => faults.push(e), step() {} } });
  const p = { ...a, store, faults, page: kids[3], html: () => kids[3].innerHTML, tap(x) { const [k, ...v] = x.split(':'); assert.ok(kids[3].innerHTML.includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } }; all.push(p); return p;
}
const host = async p => { p.tap('go:online'); p.tap('newroom'); p.tap('host'); await until(() => p.st.screen === 'lobby', 'the room'); return /<b>(\w{6})<\/b>/.exec(p.html())[1]; }, guest = name => mount(memory({ 'ostoja.name': name })), knock = (p, code) => { p.DO.go('join'); p.st.code = code; p.draw(); p.tap('enter'); };
test.after(() => { all.forEach(p => p.end()); relay.end(); assert.deepEqual(all.flatMap(p => p.faults), []); });

test('282: a new room asks for the rules only; how many points it takes is a span', () => {
  const p = mount(); p.tap('go:online'); p.tap('newroom'); const h = p.html(); assert.doesNotMatch(h, /data-a="(level|more|less|hues|nameseat)/); assert.match(h, /class="sv">8–10<\/b>/); assert.match(h, /Cel zależy od liczby graczy/); assert.match(h, /bez limitu/); p.tap('size:srednia'); assert.match(p.html(), /<b class="sv">7–9<\/b>/);
  p.DO.go('menu'); p.draw(); p.tap('go:setup'); assert.doesNotMatch(p.html(), /data-a="(level|add|hues|nameseat)/, 'on this phone too'); assert.match(p.html(), /Cel zależy od liczby graczy/); assert.equal(p.st.set.size, 'duza', 'the other setup is as it was');
});
test('282, 288: the waiting room shows every seat, bots come and go, the points follow who is there, my colour has a button with words', async () => {
  const p = mount(), code = await host(p); assert.match(p.html(), /8 wolnych miejsc/); assert.equal(p.html().match(/data-a="addbot:/g).length, 8); p.tap('sheet:terms'); assert.match(p.html(), /10 przy 2 graczach/); p.tap('close'); await addBots(p, 1, 2, 3); assert.match(p.html(), /5 wolnych miejsc/); p.tap('sheet:terms'); assert.match(p.html(), /8 przy 4 graczach/); p.tap('close'); assert.equal(relay.rooms.get(code).room.data.seats.length, 9);
  assert.equal(p.html().match(/data-a="hues:0"/g).length, 1, 'one button for it'); assert.doesNotMatch(p.html(), /i-pedzel/); assert.match(p.html(), /data-a="hues:0"[^>]*><i class="p-player-palette" aria-hidden="true"><\/i><span>Mój kolor/); p.tap('hues:0'); p.tap('dye:4'); await until(() => relay.rooms.get(code).room.data.seats[0].hue === 4, 'the colour'); const q = mount(); q.tap('go:setup'); q.tap('toroom'); assert.match(q.html(), /data-a="hues:0"[^>]*><i class="p-player-palette" aria-hidden="true"><\/i><span>Mój kolor/);
});
test('438, 439: the host adds and colours a bot, and a guest knocks before claiming its colour', async () => {
  const a = mount(), code = await host(a), b = guest('Kuba'), data = () => relay.rooms.get(code).room.data;
  await addBots(a, 2);
  a.tap('pick:2'); a.tap('hues:2');
  assert.match(a.html(), /Kolor bota/);
  assert.doesNotMatch(a.html(), /data-a="dye:0"/, 'the host keeps their colour');
  a.tap('dye:5');
  await until(() => data().seats[2].hue === 5, 'the bot changed colour');
  assert.equal(a.store.getItem('ostoja.hue'), null, 'the bot choice does not change the host preference');
  knock(b, code);
  await until(() => data().door.length === 1, 'the guest is waiting');
  assert.equal(data().people.length, 1);
  await letIn(a);
  await until(() => b.st.screen === 'lobby', 'the guest was admitted');
  assert.doesNotMatch(b.html(), /data-a="addbot:/, 'only the host adds bots');
  const oldHue = data().seats[1].hue;
  b.tap('hues:1'); b.tap('dye:5');
  await until(() => data().seats[1].hue === 5, 'the guest got the bot colour');
  assert.equal(data().seats[2].hue, oldHue, 'the bot got the colour the guest freed');
});
test('439: on one phone the host can also choose a bot colour', () => {
  const p = mount();
  p.tap('go:setup'); p.tap('toroom'); p.tap('level:1'); p.tap('hues:1');
  assert.doesNotMatch(p.html(), /data-a="dye:0"/);
  p.tap('dye:5');
  assert.deepEqual(p.st.set.hues.slice(0, 2), [0, 5]);
  p.tap('hues:0'); p.tap('dye:5');
  assert.deepEqual(p.st.set.hues.slice(0, 2), [5, 0]);
});
test('283: the host is asked over whatever lies open, one after the other; a tap that comes too early decides nothing', async () => {
  const a = mount(), code = await host(a), b = guest('<b>Kuba'), c = guest('Zosia'); a.tap('rename'); a.st.nick = 'Olga'; knock(b, code); await until(() => /letin:/.test(a.html()), 'the question'); knock(c, code); await until(() => /Czeka jeszcze: 1/.test(a.html()), 'both'); assert.match(a.html(), /class="nick"/, 'the name is still being typed'); assert.match(a.html(), /&#60;b&#62;?Kuba|b Kuba/);
  assert.match(b.html(), /Czekasz, aż Ola cię wpuści/); assert.match(b.html(), /<img class="waiting-oak" src="ui\/waiting-oak.svg" width="78" height="78" alt="">/); const id = /letin:(\d+)/.exec(a.html())[1]; a.tap(`letin:${id}`); await sleep(20); assert.equal(b.st.screen, 'join', 'too early'); await letIn(a, false); await until(() => /nie wpuścił cię/.test(b.html()), 'refused'); assert.equal(b.st.screen, 'join');
  assert.match(a.html(), /Zosia/); a.tap(/data-a="(letin:\d+)"/.exec(a.html())[1]); assert.equal(c.st.screen, 'join', 'a second tap does not let the next one in'); await letIn(a); await until(() => c.st.screen === 'lobby', 'in'); assert.doesNotMatch(a.html(), /letin:/); assert.equal(a.st.sheet, 'name'); a.tap('named');
  b.tap('close'); b.tap('enter'); await until(() => /Niedawno była odmowa/.test(b.html()), 'a little later'); b.tap('close');
  // removed with the tick: banned, also for the next question
  a.tap('pick:1'); a.tap('set:ban=true'); a.tap(/data-a="(oust:\d+)"/.exec(a.html())[1]); await until(() => /zablokował/.test(c.html()), 'banned'); c.tap('close'); knock(c, code); await until(() => c.st.sheet === 'fault', 'the window'); assert.match(c.html(), /zablokował/); assert.equal(a.st.ban, false, 'the tick is off again');
});
test('375, 376: nobody is let in while the ban is ticked; with nine at the table the host first chooses whose seat is freed, a bot or a person', async () => {
  const a = mount(), code = await host(a), b = guest('Kuba'), c = guest('Zosia'), d = guest('Iga'), data = () => relay.rooms.get(code).room.data; knock(b, code); await until(() => /letin:/.test(a.html()), 'the question');
  assert.doesNotMatch(a.html(), /Zwolnij miejsce/); a.tap('set:ban=true'); assert.doesNotMatch(a.html(), /data-a="letin:/); assert.match(a.html(), /data-a="none"[^>]*>(<i[^>]*><\/i>)?Wpuść/); a.tap('set:ban=false'); await letIn(a); await until(() => b.st.screen === 'lobby', 'in');
  a.tap('pick:1'); assert.match(a.html(), /Usuń z pokoju/); assert.doesNotMatch(a.html(), /Zwolnij miejsce/); a.tap('close'); await addBots(a, 2, 3, 4, 5, 6, 7, 8); a.tap('pick:2'); assert.match(a.html(), /Usuń bota/); a.tap('close');
  knock(c, code); await until(() => /data-a="freeing"/.test(a.html()), 'nine and one more'); assert.doesNotMatch(a.html(), /data-a="letin:/); a.tap('freeing'); assert.equal(a.html().match(/data-a="vacate:/g).length, 8, 'everybody but the host'); assert.doesNotMatch(a.html(), /data-a="vacate:p1"/); a.tap('unfree'); a.tap('freeing'); await sleep(420); a.tap('vacate:b4'); await until(() => /letin:/.test(a.html()), 'a free seat'); await letIn(a); await until(() => c.st.screen === 'lobby', 'in'); assert.equal(data().seats[4].who, data().people[2].id, 'on the seat of that bot');
  knock(d, code); await until(() => /data-a="freeing"/.test(a.html()), 'full again'); a.tap('freeing'); await sleep(420); a.tap(`vacate:p${data().people[1].id}`); await until(() => /Gospodarz zwolnił/.test(b.html()), 'he is out'); await letIn(a); await until(() => d.st.screen === 'lobby', 'in'); assert.equal(data().seats[1].who, data().people[2].id); for (const p of [a, c, d]) assert.deepEqual(p.faults, []);
});
test('372, 380: a game on this phone: people and bots take their places in the room, each where the finger was', () => {
  const p = mount(memory({ 'ostoja.name': 'Ola' })); p.tap('go:setup'); p.tap('toroom'); assert.equal(p.st.screen, 'lobby'); assert.match(p.html(), /data-a="nameseat:0"[^>]*><span class="nme">Ola</); assert.match(p.html(), /5 wolnych miejsc/); assert.equal(p.html().match(/data-a="add:/g).length, 5); assert.doesNotMatch(p.html(), /class="qr"|copycode|sharecode|Kod pokoju|i-pedzel/);
  const hues = () => p.st.set.hues.slice(0, p.st.set.seats.length), was = hues(); p.tap('add:7'); p.tap('close'); assert.equal(p.st.set.seats.length, 4, 'nobody yet'); p.tap('add:7'); p.tap('seat:new=open'); p.st.nick = 'Zosia'; p.tap('named'); assert.equal(p.st.set.seats[4].name, 'Zosia'); assert.match(p.html().split('class="plot')[8], /Zosia/); assert.deepEqual(hues().slice(0, 4), was);
  p.tap('level:2'); p.tap('unseat:2'); assert.match(p.html().split('class="plot')[3], /data-a="add:2"/, 'the place stays empty, nobody moves'); assert.match(p.html().split('class="plot')[8], /Zosia/); assert.deepEqual(hues(), [was[0], was[1], was[3], hues()[3]]); assert.equal(new Set(p.st.set.hues).size, p.st.set.hues.length); p.tap('add:2'); p.tap('seat:new=4'); assert.equal(p.st.set.seats[2].bot, 4);
  for (const i of [1, 1, 1]) { p.tap(`level:${i}`); p.tap(`unseat:${i}`); } p.tap('level:1'); p.tap('unseat:1'); assert.match(p.html(), /data-a="none"[^>]*><i[^>]*><\/i>Dodaj gracza/); assert.doesNotMatch(p.html(), /data-a="start"/); p.tap('add:4'); p.tap('seat:new=0'); p.tap('go:setup'); assert.equal(p.st.screen, 'setup'); p.tap('toroom'); p.tap('start'); assert.deepEqual(p.st.game.levels, [2, 0]); assert.deepEqual(p.faults, []);
});
test('373, 378: every setting says what it is and what each choice means; the rules of the room, which the host can change from there', async () => {
  const p = mount(); p.tap('go:setup'); const keys = [...p.html().matchAll(/data-a="about:(\w+)"/g)].map(x => x[1]); assert.deepEqual(keys, ['goal', 'shape', 'deal', 'numbers', 'trade', 'clock', 'costs', 'scoring', 'early', 'tales', 'awards', 'toll', 'market', 'visible', 'gifts', 'even']);
  for (const k of keys) { p.tap(`about:${k}`); assert.match(p.html(), /<section class="pn win/); if (k !== 'goal') assert.equal(p.html().match(/data-a="aboutpick:[^"]*" aria-pressed="true"/g).length, 1, k); assert.equal(p.html().match(/data-a="aboutpick:/g)?.length || 0, { goal: 0, shape: 5, costs: 3, clock: OstojaRules.CLOCKS.length }[k] ?? 2, k); p.tap('close'); assert.equal(p.st.sheet, null); }
  p.tap('toroom'); p.tap('sheet:terms'); p.tap('about:size'); assert.doesNotMatch(p.html(), /data-a="aboutpick:/); p.DO.aboutpick('srednia'); assert.equal(p.st.set.size, 'duza'); p.tap('close'); assert.equal(p.st.sheet, 'terms', 'back to the rules'); p.tap('go:setup'); assert.equal(p.st.screen, 'setup');
  const a = mount(), code = await host(a), b = guest('Kuba'); knock(b, code); await letIn(a); await until(() => b.st.screen === 'lobby', 'in'); a.tap('sheet:terms'); assert.match(a.html(), /data-a="about:pace"/); a.tap('roomset'); a.tap('set:set.costs=ostoja'); a.tap('setroom'); assert.equal(a.st.screen, 'lobby'); assert.equal(a.st.sheet, null); await until(() => { b.st.sheet = 'terms'; b.draw(); return /z ostoi/.test(b.html()); }, 'the guest reads it'); assert.doesNotMatch(b.html(), /data-a="roomset"/); for (const x of [p, a, b]) assert.deepEqual(x.faults, []);
});
test('setting help keeps setup scroll until leaving setup', async () => {
  const p = mount(), { page } = p, { press } = OstojaPhoneBack;
  let html = p.html(), list;
  Object.defineProperty(page, 'innerHTML', { get: () => html, set(value) {
    html = value;
    list = html.includes('class="fr setup"') ? { scrollTop: 0 } : null;
  } });
  page.querySelectorAll = query => list && query.split(',').includes('.roll') ? [list] : [];

  const checkHelp = () => {
    list.scrollTop = 320;
    p.tap('about:clock');
    assert.equal(p.st.sheet, 'about');
    assert.equal(list.scrollTop, 320);
    p.tap('aboutpick:60');
    assert.equal(p.st.set.clock, 60);
    assert.match(p.html(), /data-a="aboutpick:60" aria-pressed="true"/);
    assert.equal(list.scrollTop, 320);
    p.tap('close');
    for (const [k, field] of [['costs', 'own'], ['scoring', 'values']]) {
      p.tap(`about:${k}`);
      p.tap('aboutpick:wlasne');
      assert.equal(p.st.sheet, k);
      assert.equal(p.st.set[k], 'wlasne');
      assert.ok(p.st.set[field]);
      assert.equal(list.scrollTop, 320);
      p.tap('close');
      assert.equal(p.st.sheet, 'about');
      assert.match(p.html(), /data-a="aboutpick:wlasne" aria-pressed="true"/);
      p.tap('close');
    }
    assert.equal(list.scrollTop, 320);
    p.tap('about:even');
    assert.equal(press(p, page), true);
    assert.equal(p.st.screen, 'setup');
    assert.equal(p.st.sheet, null);
    assert.equal(list.scrollTop, 320);
  };

  p.tap('go:setup');
  checkHelp();
  p.tap('go:menu');
  p.tap('go:setup');
  assert.equal(list.scrollTop, 0);

  p.tap('go:menu');
  p.tap('go:online');
  p.tap('newroom');
  assert.equal(list.scrollTop, 0);
  checkHelp();
  p.tap('host');
  await until(() => p.st.screen === 'lobby', 'the room');
  p.tap('sheet:terms');
  p.tap('roomset');
  assert.equal(list.scrollTop, 0);
  checkHelp();
});
test('283: whoever waits can give up, and hears when the host is not there', async () => {
  const a = mount(), code = await host(a), b = guest('Kuba'); knock(b, code); await until(() => /letin:/.test(a.html()), 'the question'); b.tap('unask'); await until(() => !/letin:/.test(a.html()), 'gone'); assert.match(b.html(), /data-a="enter"/); assert.equal(b.st.sheet, null);
  b.tap('enter'); await until(() => /letin:/.test(a.html()), 'again'); a.end(); await until(() => /Ola: brak połączenia/.test(b.html()), 'the host is away'); const again = mount(a.store); again.tap('resume'); await until(() => /letin:/.test(again.html()), 'asked when back'); await letIn(again); await until(() => b.st.screen === 'lobby', 'in');
});
test('285: both setups come back as they were left, each its own; the island is a new one, broken values are ignored', async () => {
  const store = memory({ 'ostoja.name': 'Ola' }), p = mount(store); p.tap('go:setup'); for (const x of ['size:ogromna', 'set:set.deal=losowy', 'set:set.tales=false', 'set:set.clock=60']) { p.DO[x.split(':')[0]](x.slice(x.indexOf(':') + 1)); p.draw(); } p.tap('toroom'); p.tap('level:1'); p.tap('seat:1=4'); const seed = p.st.set.seed;
  p.DO.go('online'); p.draw(); p.tap('newroom'); assert.deepEqual([p.st.set.size, p.st.set.deal, p.st.set.tales, p.st.set.clock], ['duza', 'rowny', true, 0]); p.DO.size('srednia'); p.DO.set('set.trade=wszyscy'); p.draw(); assert.doesNotMatch(store.getItem('ostoja.setup.online'), /seats|seed/); assert.doesNotMatch(store.getItem('ostoja.setup'), /seed/);
  const q = mount(store); q.tap('go:setup'); assert.deepEqual([q.st.set.size, q.st.set.deal, q.st.set.tales, q.st.set.clock, q.st.set.trade, q.st.set.seats[1].bot], ['ogromna', 'rowny', false, 60, 'tura', 4], 'all but random numbers, which nobody gets without asking (208)'); assert.ok(Number.isInteger(q.st.set.seed) && Number.isInteger(seed)); q.DO.go('online'); q.draw(); q.tap('newroom'); assert.deepEqual([q.st.set.size, q.st.set.trade, q.st.set.clock], ['srednia', 'wszyscy', 0]);
  const x = mount(memory({ 'ostoja.name': 'Ola', 'ostoja.setup.online': '{"size":"mini","clock":7,"costs":"wlasne","own":{"x":1},"awards":false}' })); x.tap('go:online'); x.tap('newroom'); assert.deepEqual([x.st.set.size, x.st.set.clock, x.st.set.costs, x.st.set.awards], ['duza', 0, 'klasyczne', false]);
});
test('the next game in a room begins at once while everybody is there, and opens the room when somebody has left', async () => {
  const a = mount(), code = await host(a), b = guest('Kuba'); knock(b, code); await letIn(a); await until(() => b.st.screen === 'lobby', 'in'); const room = relay.rooms.get(code).room, over = () => { room.data.phase = 'over'; room.data.state = { ...room.data.state, over: { reason: 'cel', winner: 0, best: [0], points: [1, 1] } }; relay.cut(); };
  a.tap('launch'); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the game'); over(); await until(() => a.st.screen === 'result' && room.here().length === 2, 'the end'); a.DO.again(); await until(() => room.data.phase === 'game' && a.st.screen === 'game', 'the next one');
  over(); await until(() => a.st.screen === 'result' && room.here().length === 2, 'the end'); b.end(); await until(() => room.here().length === 1, 'gone'); a.DO.again(); await until(() => a.st.screen === 'lobby', 'the room'); assert.equal(room.data.seats.length, 9);
});
