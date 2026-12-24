// Plays whole games through the app itself (its buttons and windows), with an empty screen instead of a browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {} }, addEventListener() {}, querySelector: () => null, getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaView = { create: () => ({ W: 125, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js'); const R = OstojaRules, real = setTimeout, soon = f => real(f, 0), wait = () => new Promise(ok => real(ok, 0)), art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) });
const mount = () => { const el = node(), kids = [node(), node(), node(), node()]; Object.defineProperty(el, 'children', { get: () => kids }); const faults = [], a = OstojaApp.mount(el, art, { log: { report: (k, e) => faults.push(e), step() {} } }); return { a, el, faults, page: kids[3], hud: kids[2], row: kids[1] }; };
async function game({ trade, seats }) {
  const { a, faults, page, hud, row } = mount(), { DO, st } = a, met = new Set(); DO.go('setup'); st.set.seats = [{ me: 1 }, ...Array.from({ length: seats - 1 }, (_, i) => ({ bot: i % 3 }))]; st.set.size = 'srednia'; st.set.trade = trade; DO.start(); a.draw();
  for (let i = 0, still = 0; st.screen === 'game'; i++) {
    await wait(); if (faults.length) throw faults[0]; if (st.sheet === 'trade') DO.close(); const g = st.game, s = g.s, mine = s.offers.some(o => o.to.includes(0) && !o.answers[0]);
    if (!(R.waiting(s)[0] === 0 || mine && st.sheet === 'offer')) { assert.ok(++still < 400, `stuck: ${s.phase}, turn ${s.turn}, window ${st.sheet}`); continue; } still = 0; assert.ok(i < 60000);
    if (mine) { if (st.sheet === 'offer') { met.add('offer'); assert.match(page.innerHTML, /proponuje/); const o = s.offers.find(o => o.to.includes(0) && !o.answers[0]); DO[!R.asks(o) && OstojaMoves.canPay(s.hands[0], o.get) && i % 2 ? 'accept' : 'refuse'](o.id); a.draw(); } continue; }
    if (s.phase === 'discard') { met.add('discard'); DO.discard(OstojaBots.choose(R.view(s, 0), 1).give); }
    else if (s.phase === 'market') { if (st.sheet !== 'market') continue; met.add('market'); const m = OstojaBots.choose(R.view(s, 0), 1); if (m.give) { DO.give(Object.keys(m.give)[0]); DO.get(Object.keys(m.get)[0]); DO.fair(); } else DO.close(); }
    else if (s.phase === 'roll') DO.roll();
    else { const m = OstojaBots.choose(R.view(s, 0), 1);
      if (m.type === 'build' || m.type === 'thief') { if (s.phase === 'main') DO.aim(m.kind); else if (!g.mode) continue; met.add(m.kind || 'thief'); assert.ok(g.mode, 'places light up'); g.mode.at = g.mode.places.find(p => p.id === (m.place || m.cell)); assert.ok(g.mode.at, 'the place is one of those lit up'); DO.put(); if (st.sheet === 'victim') { met.add('victim'); DO.rob(m.from); } }
      else if (m.type === 'end') DO.end();
      else if (m.type !== 'bank' && !(m.type === 'offer' && !R.asks(m))) { met.add(m.type); a.play({ ...m, player: 0 }); a.run(); }      // no window for these yet
      else { DO.sheet('trade'); a.draw(); { const k = o => typeof o === 'string' ? { [o]: 1 } : o, tab = m.type === 'bank' ? 'port' : 'gracze'; DO.tab(tab); for (const [side, o] of [['give', m.type === 'bank' ? k(m.give) : m.give], ['get', k(m.get)]]) for (const [good, n] of Object.entries(o)) for (let i = 0; i < n; i++) DO.plus(`${tab}:${side}:${good}`); } met.add(m.type); const made = s.made[0]; DO.swap(); a.draw(); DO.close(); if (g.s === s) DO.end(); } }
    a.draw(); if (st.screen === 'game') { assert.ok(hud.innerHTML.length > 50); assert.doesNotMatch(row.innerHTML + hud.innerHTML + page.innerHTML, /punkt|pkt/, 'nobody sees points during a game'); }
  }
  assert.ok(st.game.s.over); assert.match(page.innerHTML, /\d punkt/); return met;
}
test('whole games from the first village to the result, both trade rules, 2 to 6 players', async () => { globalThis.setTimeout = soon; try { const met = new Set(); for (const o of [{ trade: 'tura', seats: 4 }, { trade: 'wszyscy', seats: 3 }, { trade: 'tura', seats: 2 }, { trade: 'wszyscy', seats: 6 }]) for (let i = 0; i < 2; i++) for (const x of await game(o)) met.add(x); for (const k of ['wies', 'droga', 'miasto', 'discard', 'bank']) assert.ok(met.has(k), `never seen: ${k} (${[...met]})`); } finally { globalThis.setTimeout = real; } });
test('leaving and coming back keeps the game', async () => { const { a } = mount(); a.begin(false); const s = a.st.game.s; a.DO.leave(); assert.equal(a.st.screen, 'menu'); a.DO.back(); assert.equal(a.st.game.s, s); assert.equal(a.st.screen, 'game'); a.DO.home(); });
const end = (seed, winner, seats = 4) => { const { a, page } = mount(), { st } = a; st.set.seats = [{ me: 1 }, ...['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'].slice(0, seats - 1).map(name => ({ bot: 1, name }))]; st.set.size = 'srednia'; st.set.seed = seed; a.begin(false); const s = st.game.s; st.game.s = { ...s, over: { reason: 'cel', best: winner === null ? [0, 2] : [winner], winner } }; st.winner = winner; st.screen = 'result'; a.draw(); return page.innerHTML; };
const seedFor = want => { for (let seed = 1; ; seed++) if (OstojaApp.picture(OstojaMap.make({ seed, size: 'srednia', shape: 'losowa', deal: 'rowny' })) === want) return seed; }, SUN = seedFor('swit'), FEAST = seedFor('uczta');
test('the end: the island picks the picture, the winner its colour', () => {
  for (const w of [0, 1, 3]) { const c = 'rbyw'[w]; assert.match(end(SUN, w), /bg-w-swit/); assert.match(end(FEAST, w), /bg-w-uczta/); assert.equal(end(SUN, w), end(SUN, w)); if (w) { assert.ok(end(SUN, w).includes(`p-c-swit-${c}`)); assert.ok(end(FEAST, w).includes(`p-c-uczta-${c}`)); } assert.ok(end(SUN, w).includes(`p-t-wstega-${c}`)); }
  const d = end(FEAST, null); assert.match(d, /bg-w-remis/); assert.match(d, /Remis/); assert.match(d, /p-c-remis2-y/); assert.equal(d.match(/class="rib"/g).length, 2);
});
test('update: notice, download with speed, install, and only then what is new', () => {
  const { a, page } = mount(), { st, DO } = a, see = () => { a.draw(); return page.innerHTML; }; test.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  try {
    assert.doesNotMatch(see(), /Pobierz/); DO.update(); assert.match(see(), /Nowa wersja 0\.2.*12 MB.*Pobierz/); DO.load(); assert.match(see(), /--v:0%/); assert.match(see(), /0 z 12 MB, 2,4 MB\/s/); test.mock.timers.tick(2000); assert.match(see(), /[3-6] z 12 MB, \d,\d MB\/s/); assert.doesNotMatch(see(), /Co nowego/);
    test.mock.timers.tick(6000); test.mock.timers.tick(600); assert.equal(st.upd.at, 12); assert.match(see(), /Zainstaluj/); assert.doesNotMatch(see(), /Co nowego/); assert.equal(st.version, '0.1'); DO.install(); assert.doesNotMatch(see(), /Co nowego/); test.mock.timers.tick(1500); assert.match(see(), /Co nowego w 0\.2/); assert.equal(st.version, '0.2'); DO.later(); assert.doesNotMatch(see(), /Co nowego/); DO.update(); assert.equal(st.upd.step, 'latest');
  } finally { test.mock.timers.reset(); }
});
test('the turn row slides on to the player on move', () => { const { a, row } = mount(); a.begin(false); a.draw(); assert.equal(row.innerHTML.match(/data-a="who:0"/g).length, 5); assert.doesNotMatch(row.innerHTML, /punkt/); });
