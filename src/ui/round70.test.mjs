// Further changes of 25 December (PLAN 201-205): who is in the list after a roll, offers that decline themselves, three new mountains.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import './scan.js'; import '../vendor/jsqr.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append(x) { x.parentNode = this; }, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
const shown = []; globalThis.OstojaView = { create: (el, map) => { shown.push(map); return { W: 125, x: 0, y: 0, z: 1, set(m) { shown.push(m); }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }; } };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, Save = OstojaSave, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = (ms = 0) => new Promise(ok => real(ok, ms)), css = String(readFileSync(new URL('./app.css', import.meta.url)));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, camera, easy } = {}) {
  const el = node(), kids = Array.from({ length: 6 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, camera, easy, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, store, faults, row: kids[1], page: kids[3], html() { a.draw(); return kids[3].innerHTML; }, see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML + kids[5].innerHTML; }, type: (cls, value) => el.on.input({ target: { dataset: {}, value, classList: { contains: c => c === cls } } }), tap(x) { const [k, ...v] = x.split(':'); assert.ok(this.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
const start = (p, seats, more = {}) => { Object.assign(p.st.set, { size: 'srednia', ...more }); if (seats) p.st.set.seats = seats; p.begin(false); p.st.game.s = { ...p.st.game.s, phase: 'main', dice: [3, 5] }; p.draw(); return p.st.game; };
const end = p => p.play({ type: 'end', player: 0 }), clean = p => { assert.deepEqual(p.faults, []); p.end(); };
const settle = async (ok, n = 200) => { for (let i = 0; i < n && !ok(); i++) await wait(10); assert.ok(ok()); };

test('203: able() says whether a hand can give what an offer asks for, whatever way it asks', () => {
  const able = (hand, give, get) => R.able(hand, { give, get });
  assert.ok(able({ las: 1 }, { owce: 1 }, { las: 1 })); assert.ok(!able({ las: 1 }, { owce: 1 }, { las: 2 })); assert.ok(!able({ glina: 5 }, { owce: 1 }, { las: 1 }));
  assert.ok(able({ glina: 1 }, { owce: 1 }, [{ las: 1 }, { glina: 1 }])); assert.ok(!able({ zboze: 1 }, { owce: 1 }, [{ las: 1 }, { glina: 1 }]));
  assert.ok(able({ glina: 1 }, { owce: 1 }, null)); assert.ok(!able({ owce: 3 }, { owce: 1 }, null)); assert.ok(able({ glina: 1, las: 1 }, { owce: 1 }, { any: 2 })); assert.ok(!able({ glina: 1, owce: 4 }, { owce: 1 }, { any: 2 }));
  assert.ok(able({ las: 1 }, null, { las: 1 })); assert.ok(!able({ owce: 1 }, null, { las: 1 })); assert.ok(!able({}, null, null));
});
const offered = (pass, hand) => { const p = mount(), g = start(p, [{ me: 1 }, { bot: 2 }, { bot: 2 }]); if (pass) p.DO.set('play.pass=true'); g.s = { ...g.s, tradeRule: 'wszyscy', turn: 1, hands: [hand, { owce: 2 }, {}] }; p.play({ type: 'offer', player: 1, to: [0], give: { owce: 1 }, get: { las: 1 } }); p.run(); return [p, g]; };
test('203: off by default: the offer comes up although I have not the goods', async () => { const [p, g] = offered(false, { glina: 1 }); assert.equal(p.st.play.pass, false); await settle(() => p.st.sheet === 'offer'); assert.equal(g.s.offers[0].answers[0], undefined); clean(p); });
test('203: switched on it is declined without a window; one I can pay for still comes up', async () => {
  const [p, g] = offered(true, { glina: 1 }), id = g.s.offers[0].id; await settle(() => !g.s.offers.some(o => o.id === id && !o.answers[0])); assert.notEqual(p.st.sheet, 'offer'); clean(p);
  const [q] = offered(true, { las: 1 }); await settle(() => q.st.sheet === 'offer'); clean(q);
});
test('203: the switch is in the settings and stays on the phone', () => { const p = mount(); start(p); p.DO.set('play.pass=true'); assert.match(p.store.getItem('ostoja.settings'), /"play.pass":true/); const q = mount({ store: p.store }); assert.equal(q.st.play.pass, true); clean(p); q.end(); });
test('201: whoever gets nothing from a roll is not in the list, me too', () => {
  for (const [who, want, n] of [[1, got => !Object.keys(got[0] || {}).length && Object.keys(got[1] || {}).length, 1], [1, got => Object.keys(got[0] || {}).length && !Object.keys(got[2] || {}).length, 0]]) {
    const p = mount(), g = start(p, [{ me: 1 }, { bot: 2 }, { bot: 2 }]), cells = g.s.map.cells.filter(c => c.n && c.t !== 'pust'), map = { ...g.s.map, houses: [0, 1, 2].map(team => ({ q: cells[team * 4].q, r: cells[team * 4].r, c: 0, team, kind: 'wies', v: 1 })) }, s = { ...g.s, map, phase: 'roll', turn: who, dice: null, on: { ...g.s.on, market: false } };
    let got; for (let rng = 1; !got; rng++) { assert.ok(rng < 9000, 'no such throw'); const l = R.apply({ ...s, rng }, { type: 'roll', player: who }).last.find(e => e.type === 'harvest')?.got || []; if (want(l)) { got = l; g.s = { ...s, rng }; } } p.play({ type: 'roll', player: who });
    const html = p.see(), rows = [...html.matchAll(/<div class="dl(?: lots)?">(.*?)<\/div>/g)].map(x => x[1]); assert.equal(rows.length, got.filter(x => Object.keys(x || {}).length).length); assert.equal(rows.some(x => /<b class="nm_">Ty<\/b>/.test(x)), !n); assert.doesNotMatch(html, /<s>0<\/s><\/span><\/div>/); clean(p);
  }
});
test('208, 515: spiral numbers are the default, and an explicit shuffle is independent of the tile deal and survives saving', () => {
  const p = mount(); p.DO.go('setup'); assert.equal(p.st.set.numbers, 'spirala');
  p.DO.set('set.deal=losowy'); assert.equal(p.st.set.numbers, 'spirala');
  p.DO.set('set.deal=rowny'); p.tap('about:numbers'); p.tap('aboutpick:losowe'); p.tap('close'); p.tap('toroom'); p.tap('start');
  const map = p.st.game.s.map;
  assert.equal(map.deal, 'rowny');
  assert.equal(map.numbers, 'losowe');
  clean(p);
  const q = mount({ store: p.store });
  assert.equal(q.st.set.numbers, 'losowe');
  assert.deepEqual(q.st.game.s.map.cells, map.cells);
  clean(q);
});
test('209: what a setting does stands under it', () => { const p = mount(); start(p); p.DO.sheet('settings'); p.st.tab = 'gra'; assert.match(p.html(), /Kto co dostał po rzucie<\/span><small class="sm">Jak długo lista jest na ekranie</); assert.match(p.html(), /<small>Gdy nie masz tego, czego ktoś chce, jego oferty nie widzisz<\/small>/); clean(p); });
test('205: three mountains; an island with a picture that is gone gets one of today\'s, also out of a saved game', () => {
  const seen = new Set(); for (let seed = 1; seed < 30; seed++) for (const c of OstojaMap.make({ seed, size: 'srednia' }).cells) if (c.t === 'gory') seen.add(c.v); assert.deepEqual([...seen].sort(), [0, 1, 2]);
  const p = mount(), g = start(p); end(p); const key = [...p.store.m.keys()].find(k => k.startsWith('ostoja.game')), d = JSON.parse(p.store.getItem(key)); for (const c of d.s.map.cells) if (c.t === 'gory') c.v = 4; const back = Save.unpack(JSON.stringify(d)); assert.ok(back.s.map.cells.filter(c => c.t === 'gory').every(c => c.v === 1)); clean(p);
});
const first = store => { const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, greet: true, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } }); return { a, faults, html() { a.draw(); return kids[3].innerHTML; }, all() { a.draw(); return kids.map(k => k.innerHTML).join(''); }, type: v => el.on.input({ target: { dataset: {}, value: v, classList: { contains: c => c === 'nick' } } }) }; };
test('215, 222: the first start asks for the language, then for the name, nothing else; the name stays, and no name is fine', () => {
  const s = memory(), p = first(s); assert.match(p.html(), /Choose your language/); assert.doesNotMatch(p.html(), /class="nick"|quality/); p.a.DO.greet(); assert.equal(s.getItem('ostoja.lang'), null, 'nothing is kept before the end'); assert.match(p.html(), /class="nick"/); assert.match(p.html(), /your name\?/); p.type('  Ola '); p.a.DO.ungreet(); assert.match(p.html(), /Choose your language/); p.a.DO.greet(); assert.match(p.html(), /value="[^"]*Ola/); p.a.DO.greet(); assert.equal(p.a.st.name, 'Ola'); assert.equal(s.getItem('ostoja.name'), 'Ola'); assert.equal(s.getItem('ostoja.lang'), 'en'); assert.equal(p.a.st.sheet, null); assert.deepEqual(p.faults, []); p.a.end();
  const t = memory(), q = first(t); q.a.DO.greet(); q.a.DO.greet(); assert.equal(t.getItem('ostoja.name'), null); assert.deepEqual(q.faults, []); q.a.end();
});
test('222, 223: English is chosen on every phone, also a Polish one; a flag beside each; Polish only after a tap, the question stays English', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { value: { language: 'pl-PL', languages: ['pl-PL'] }, configurable: true });
  try {
    const p = first(memory()), on = l => new RegExp(`data-a="set:lang=${l}"[^>]*aria-pressed="true"`); let h = p.html(); assert.match(h, on('en')); assert.doesNotMatch(h, on('pl')); assert.equal(h.match(/class="flag"/g).length, 2); assert.ok(h.indexOf('lang=en') < h.indexOf('lang=pl'));
    p.a.DO.set('lang=pl'); h = p.html(); assert.match(h, on('pl')); assert.match(h, /Choose your language/); p.a.DO.greet(); assert.match(p.html(), /Jak masz na imię\?/); assert.deepEqual(p.faults, []); p.a.end();
  } finally { if (had) Object.defineProperty(globalThis, 'navigator', had); else delete globalThis.navigator; }
});
test('221: the tutorial calls the player by the name typed at the start, as plain text; without a name it does not', () => {
  const p = first(memory()); p.a.DO.greet(); p.type('<b>Ola'); p.a.DO.greet(); assert.match(p.all(), /Hello, &#60;b&#62;Ola! The goal/); assert.deepEqual(p.faults, []); p.a.end();
  const q = first(memory()); q.a.DO.greet(); q.a.DO.greet(); assert.match(q.all(), /<p>The goal is victory points/); q.a.end();
});
await import('./meter.js');
const graded = async (store, f) => { const { make } = OstojaMeter, asked = [], hears = [], had = OstojaView.fine; Object.assign(OstojaView, { simple: true, fine(how, g) { asked.push(`${how} ${g}`); OstojaView.simple = how === 'lekka' || how === 'auto' && g > 1; } }); OstojaMeter.make = o => { if (!o.only) hears.push(o); return { frame() {}, tap() {}, loaded() {}, rest() {} }; }; try { await f(asked, hears); } finally { OstojaMeter.make = make; delete OstojaView.simple; if (had) OstojaView.fine = had; else delete OstojaView.fine; } };
test('214, 216: simple at first; nicer fields are offered once, after my turn; too slow there: back to simple, said once, never offered again', () => { const store = memory(); return graded(store, async (asked, hears) => {
  const p = mount({ store }); start(p); assert.deepEqual(asked, ['auto 2']); assert.equal(hears[0].fine, false); hears[0].ready(); assert.equal(p.st.sheet, null, 'not in the middle of a turn'); p.DO.end(); assert.equal(p.st.sheet, 'finer'); assert.match(p.html(), /Ładniejsze pola\?/); p.tap('finer'); assert.equal(asked.at(-1), 'auto 0'); assert.equal(hears.at(-1).fine, true); assert.equal(store.getItem('ostoja.light'), '0');
  p.draw(); assert.equal(store.getItem('ostoja.risk'), '1', 'new on the screen: a crash now would be remembered'); hears.at(-1).down('frames'); await wait(5); assert.equal(asked.at(-1), 'auto 2'); assert.equal(store.getItem('ostoja.risk'), null); assert.match(p.st.game.say, /wróciły proste/); const n = hears.length; p.end(); const q = mount({ store }); start(q); assert.equal(hears.length, n, 'nobody asks again'); assert.equal(asked.at(-1), 'auto 2'); q.end(); assert.deepEqual([...p.faults, ...q.faults], []);
}); });
test('214, 517: keeping simple in Auto is an answer; either manual choice ignores earlier meter callbacks', () => { const store = memory(); return graded(store, async (asked, hears) => {
  const p = mount({ store }); start(p); hears[0].ready(); p.DO.end(); p.tap('close'); assert.equal(p.st.sheet, null); assert.equal(asked.at(-1), 'auto 2'); const q = mount({ store }); assert.equal(hears.length, 1); q.end();
  for (const [quality, tier] of [['ladna', 0], ['lekka', 2]]) {
    p.DO.set(`look.quality=${quality}`);
    hears[0].down('tap'); hears[0].ready(); await wait(5);
    assert.equal(p.st.look.quality, quality);
    assert.equal(asked.at(-1), `${quality} ${tier}`);
    assert.equal(hears.length, 1, 'manual settings use a meter that only counts');
    assert.equal(JSON.parse(store.getItem('ostoja.settings'))['look.quality'], quality);
    assert.equal(store.getItem('ostoja.risk'), null);
  }
  clean(p);
}); });
test('216, 517: a previous drawing crash starts Auto simple and preserves any manual choice', async () => {
  for (const [quality, tier] of [['auto', 2], ['ladna', 0], ['lekka', 0]]) {
    const store = memory({ 'ostoja.risk': '1', 'ostoja.light': '0', 'ostoja.settings': JSON.stringify({ 'look.quality': quality }) });
    await graded(store, async asked => {
      const p = mount({ store }); assert.equal(asked.at(-1), `${quality} ${tier}`); assert.equal(store.getItem('ostoja.risk'), null);
      start(p);
      if (quality === 'auto') assert.match(p.st.game.say, /prostymi polami/);
      else assert.doesNotMatch(p.st.game.say || '', /prostymi polami/);
      assert.equal(p.st.look.quality, quality);
      assert.equal(JSON.parse(store.getItem('ostoja.settings'))['look.quality'], quality);
      clean(p);
    });
  }
});
test('216: simple fields stand still: every endless movement of the stylesheet is stopped there', () => {
  const calm = css.slice(css.indexOf('.ost.calm')); for (const [, sel] of css.matchAll(/([^{}]+)\{[^{}]*infinite[^{}]*\}/g)) { const last = sel.replace(/\/\*[^]*?\*\//g, '').trim().split(/\s+/).at(-1); assert.ok(calm.includes(last.replace('.here_.here_', '.here_')) || calm.includes(last), sel); }
});
test('216: the settings open in the middle of the tutorial and leave it where it was', () => { const s = memory(), p = first(s); p.a.DO.set('lang=pl'); p.a.DO.greet(); p.a.DO.greet(); const g = p.a.st.game, at = g.lesson.at; p.a.DO.next?.(); assert.match(readFileSync(new URL('./app.js', import.meta.url), 'utf8'), /lesson \? 'sheet:settings' : 'sheet:pause'/); p.a.DO.sheet('settings'); assert.match(p.html(), /Ustawienia/); p.a.DO.set('look.quality=lekka'); p.a.DO.close(); assert.equal(p.a.st.sheet, null); assert.equal(p.a.st.game, g); assert.equal(g.lesson.at, at); assert.deepEqual(p.faults, []); p.a.end(); });
test('393: the numbers from afar are discs, without a choice; a choice kept by an older version does no harm', () => {
  const p = mount({ store: memory({ 'ostoja.settings': '{"look.far":"plotno","play.bar":"ruchy","look.mark":"glaz"}' }) }); assert.equal(p.st.look.mark, 'glaz'); assert.equal(p.st.look.far, undefined); p.DO.sheet('settings'); p.DO.set('tab=wyglad'); assert.match(p.html(), /Wygląd numerów pól/); assert.doesNotMatch(p.html(), /look\.far/); assert.match(p.html(), /look\.steady/); assert.deepEqual(p.faults, []); p.end();
});
test('228, 229: the die on the end of the turn, the sack for any good', () => { const app = String(readFileSync(new URL('./app.js', import.meta.url))), trade = String(readFileSync(new URL('./trade.js', import.meta.url))); assert.match(app, /game\.end\.two'\)\}<\/span>\$\{pic\('koniec'\)\}/); assert.match(trade, /class="pc p-any"/); assert.doesNotMatch(css, /\.any::after/); });
const dice = f => { const had = globalThis.OstojaDice; globalThis.OstojaDice = { ...had, tiles: () => '', LOOKS: [{ id: 'krysztal', clear: true }, { id: 'drewno' }] }; try { f(); } finally { globalThis.OstojaDice = had; } };
test('249: every tab of the settings has its own picture and colours, one frame for all', async () => {
  const { existsSync } = await import('node:fs'), p = mount(); p.DO.sheet('settings');
  dice(() => { for (const t of ['dzwiek', 'wyglad', 'kosci', 'gra', 'app']) { p.DO.set(`tab=${t}`); assert.match(p.html(), new RegExp(`class="pn stg pn-okno u-${t}"><i class="plc">`)); assert.ok(css.includes(`.u-${t}`), t); assert.ok(existsSync(new URL(`../../design/round76/look/ust-${t}.webp`, import.meta.url)), t); } });
  clean(p);
});
test('250: "see-through dice may lag" stands there only when such dice are chosen', () => {
  const p = mount();
  dice(() => { p.DO.sheet('settings'); p.DO.set('tab=kosci'); p.st.look.dice = 'drewno'; assert.doesNotMatch(p.html(), /class="hvy"/); p.st.look.dice = 'krysztal'; assert.match(p.html(), /class="hvy" role="status"/); clean(p); });
});
test('274: after a start that died the app begins light for this once: simple fields, nothing got ready ahead, the choice stays', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const store = memory({ 'ostoja.light': '0', 'ostoja.settings': '{"look.quality":"ladna"}' });
  return graded(store, asked => {
    let warmed = 0, p, q;
    OstojaView.warm = () => { warmed++; };
    try {
      p = mount({ store, easy: true });
      assert.equal(asked.at(-1), 'lekka 0');
      t.mock.timers.tick(1300);
      assert.equal(warmed, 0);
      assert.equal(JSON.parse(store.getItem('ostoja.settings'))['look.quality'], 'ladna');
      p.DO.set('look.quality=ladna');
      assert.equal(asked.at(-1), 'ladna 0', 'the player may still choose');
      p.end(); p = null;
      q = mount({ store });
      assert.equal(asked.at(-1), 'ladna 0');
      t.mock.timers.tick(1300);
      assert.equal(warmed, 0, "the menu never warms the board");
    } finally { p?.end(); q?.end(); delete OstojaView.warm; }
  });
});
