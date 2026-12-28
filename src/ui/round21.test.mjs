// Round 21: the screen changes of the app (copy and share, menu notice, new game, build list, dice, hand and bottom bar, sliders, places to build), checked on the markup it draws.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import { readFileSync } from 'node:fs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { list: new Set(), add(c) { this.list.add(c); }, remove(c) { this.list.delete(c); }, toggle() {} }, addEventListener() {}, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
let view; globalThis.OstojaView = { create: (box, art, o) => view = { W: 125, z: 1, html: '', tap: o.tap, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs(h) { this.html = h; }, pos: (x, y) => `left:${x}px;top:${y}px` } };
await import('./save.js'); await import('./app.js'); const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), wait = () => new Promise(ok => setTimeout(ok, 0));
function mount(o = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { ...o, log: { report: (k, e) => faults.push(e), step() {} } });
  return { ...a, a, el, faults, hud: kids[2], page: kids[3], see() { a.draw(); return kids[2].innerHTML + kids[3].innerHTML; } };
}
const mine = (more = {}, o) => { const p = mount(o); p.begin(false); const g = p.st.game, s = g.s; g.s = { ...s, phase: 'main', dice: [3, 5], hands: s.hands.map((h, i) => i ? h : { las: 4, gory: 3, glina: 1, zboze: 0, owce: 12, ...more }) }; p.draw(); return p; };
const fake = () => { const c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, saved: () => c.room || null, close() {}, wake() {} }; for (const k of ['host', 'join', 'resume', 'name', 'move', 'seat', 'seats', 'set', 'start', 'again', 'leave']) c[k] = () => Promise.resolve({ ok: true }); c.push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; c.connect = on => { c.on = on; return c; }; return c; };
const ROOM = { phase: 'lobby', host: 1, set: { size: 'srednia', shape: 'losowa', deal: 'losowy', trade: 'tura', seed: 5, tales: true, awards: true }, people: [{ id: 1, name: 'Aleksandrowicz' }], seats: [{ who: 1, name: 'Aleksandrowicz', here: true }, { bot: 1, name: 'Borys' }] };
const lobby = () => { const c = fake(), p = mount({ store: { getItem: k => k === 'ostoja.name' ? 'Ola' : null, setItem() {}, removeItem() {} }, connect: c.connect }); p.DO.go('online'); p.draw(); c.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, host: true, room: ROOM }); p.draw(); return p; };
const nav = value => Object.defineProperty(globalThis, 'navigator', { value: Object.assign({ language: 'pl' }, value), configurable: true, writable: true });

test('1: the room code has one copy and one share button; share without the system window copies', async () => {
  const copied = [], shared = []; nav({ clipboard: { writeText: async t => { copied.push(t); } }, share: async d => { shared.push(d); } });
  const p = lobby(), html = p.see(); assert.equal(html.match(/data-a="copycode"/g).length, 1); assert.equal(html.match(/data-a="sharecode"/g).length, 1);
  p.DO.copycode(); await wait(); assert.deepEqual(copied, ['ACDEFG']); assert.match(p.see(), /Skopiowano/);
  p.DO.sharecode(); await wait(); assert.equal(shared[0].title, 'Ostoja'); assert.match(shared[0].text, /ACDEFG/);
  nav({ clipboard: { writeText: async t => { copied.push(t); } } }); p.DO.sharecode(); await wait(); assert.match(copied.at(-1), /ACDEFG/);
  p.a.end(); assert.deepEqual(p.faults, []);
});
test('8: the waiting room stands on its own picture, six plots in two rows', () => {
  const p = lobby(), html = p.see(); assert.equal(html.match(/class="plot back/g).length, 3); assert.equal(html.match(/class="plot front/g).length, 3); assert.doesNotMatch(html, /g-ulica|class="street"/); assert.equal(p.page.className, 'page bg-room'); p.a.end();
});
test('2, 6: the way back to a room stands in one column with the other buttons; the notice about a new version joins it there (phone/test/updates.test.mjs)', () => {
  for (const room of [false, true]) for (const game of [false, true]) {
    const c = fake(); if (room) c.room = 'ACDEFG'; const p = mount({ connect: c.connect }); if (game) { p.begin(false); p.DO.leave(); } const html = p.see(), stk = html.slice(html.indexOf('class="stk'));
    assert.match(html, /class="fr home"/); assert.equal(/Wróć do pokoju/.test(stk), room); assert.equal(/data-a="go:saves"/.test(stk), game); assert.equal(/data-a="go:setup"/.test(stk), !game); p.a.end();
  }
});
test('4: no rectangle on a button, the keyboard focus follows the shape', () => {
  const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8');
  assert.match(css, /\.ost button:focus\{outline:0\}/); assert.match(css, /-webkit-tap-highlight-color:transparent/); assert.match(css, /button:focus-visible[^{]*\{[^}]*drop-shadow/);
});
test('7: bot levels are picked by their badge, arrows have nothing under them, tales and awards are switches', () => {
  const p = mount(); p.DO.go('setup'); p.DO.toroom(); let html = p.see(); assert.equal(html.match(/<small[^>]*>bot, średni</g).length, 3); for (const m of ['b', 'y', 'w']) assert.match(html, new RegExp(`<i class="p-bt-3 dy-${m}"></i>`)); p.DO.go('setup'); html = p.see(); assert.match(html, /data-a="set:set\.tales=false"/); assert.match(html, /data-a="set:set\.awards=false"/); assert.match(html, /class="[^"]*\barr\b/);
  p.DO.seat('1=2'); assert.equal(p.st.set.seats[1].bot, 2); p.DO.level('1'); assert.match(p.see(), /data-a="seat:1=2"[^>]*aria-pressed="true"/); p.DO.seat('1=2'); assert.equal(p.st.sheet, null);
  p.DO.set('set.tales=false'); p.DO.start(); p.draw(); assert.equal(p.st.game.s.tales, undefined); assert.ok(p.st.game.s.awards); assert.doesNotMatch(p.hud.innerHTML, /sheet:tales/);
});
test('12: the build list dims only what is missing and what cannot be paid for', () => {
  const p = mine({ las: 1, gory: 0, glina: 1, zboze: 0, owce: 0 }); p.DO.sheet('build'); const html = p.see();
  const li = k => html.match(new RegExp(`<button type="button" class="([^"]*)" data-a="(?:aim|cant):${k}"`))[1];
  assert.doesNotMatch(li('droga'), /\bshort\b/); assert.match(li('wies'), /\bshort\b/); assert.match(li('miasto'), /\bshort\b/);
});
test('13, 22: on my turn the dice are large with their words; the hand keeps the harvest until they lie', async () => {
  assert.doesNotMatch(readFileSync(new URL('./app.js', import.meta.url), 'utf8'), /Rozstaw za mnie/);
  let land; globalThis.requestAnimationFrame = () => 0; globalThis.OstojaDice = { roll: () => ({ shown: new Promise(ok => { land = ok; }), gone: new Promise(() => {}), stop() {} }) };
  try {
    for (let seed = 1; seed < 60; seed++) {
      const p = mount(); p.st.set.seed = seed; p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'roll', seed: seed * 7919 }; let html = p.see(); assert.match(html, /class="[^"]*dice now/); assert.match(html, /Rzuć kośćmi/);
      const before = { ...g.s.hands[0] }; p.DO.roll(); const got = g.s.last.find(e => e.type === 'harvest')?.got[0]; if (!got || !Object.values(got).some(Boolean)) { p.a.end(); continue; }
      const k = Object.keys(got).find(x => got[x]), shows = () => +p.see().match(new RegExp(`data-good="${k}" role="img" aria-label="[^:]*: (\\d+)"`))[1];
      assert.equal(shows(), before[k] || 0); assert.doesNotMatch(p.see(), /dice now/); land(); await new Promise(ok => setTimeout(ok, 600)); assert.equal(shows(), (before[k] || 0) + got[k]); p.a.end(); return;
    }
    assert.fail('no roll brought me anything');
  } finally { delete globalThis.OstojaDice; delete globalThis.requestAnimationFrame; }
});
test('366: the third button of the bar opens my points, always; nothing to choose in the settings, and an older choice does no harm', () => {
  const p = mine({ las: 1 }); p.st.play.bar = 'ruchy'; const l = p.see().match(/<div class="dock.*$/s)[0].match(/<button.*?<\/button>/gs); assert.equal(l.length, 5); assert.match(l[2], /data-a="sheet:points" aria-label="Punkty zwycięstwa"><i class="ic i-points-star">/); p.st.tab = 'gra'; p.DO.sheet('settings'); assert.doesNotMatch(p.see(), /play\.bar/);
});
test('309: the book opens at any time; when I cannot build it only shows what things cost', () => {
  const p = mine({ las: 1 }), g = p.st.game, was = g.s, look = (more, extra = {}) => { Object.assign(g, { veil: false, air: null }, extra); g.s = { ...was, ...more }; p.st.sheet = null; assert.match(p.see(), /data-a="sheet:build" aria-label="Buduj"><i class="ic i-mlotek">/); p.DO.sheet('build'); assert.equal(p.st.sheet, 'build'); assert.ok(!g.no); return p.see().match(/<div class="scroll.*$/s)[0]; };
  for (const [more, extra] of [[{ turn: 1 }], [{ phase: 'roll' }], [{ phase: 'market', pending: [1] }], [{ turn: 1 }, { veil: true }]]) { const html = look(more, extra); assert.match(html, /<h5>Koszty<\/h5>/); assert.equal(html.match(/class="li /g).length, 4); assert.doesNotMatch(html, /data-a="(aim|cant|buy)/); }
  g.veil = false; assert.match(look({ turn: 0, phase: 'main' }), /Co budujesz\?.*data-a="(aim|cant):droga"/s);
});
test('15: cards are stacks with at most three edges, one bar at the bottom ends with the gear', () => {
  const p = mine({ las: 25, gory: 5, glina: 2, zboze: 1, owce: 0 }), html = p.see();
  const stack = k => html.match(new RegExp(`<div class="stack[^>]*data-good="${k}".*?(?=<div class="stack|<button type="button" class="stack|<div class="dock)`, 's'))[0], edges = k => (stack(k).match(/class="peek /g) || []).length;
  assert.deepEqual(['las', 'gory', 'glina', 'zboze', 'owce'].map(edges), [3, 3, 1, 0, 0]); assert.match(stack('owce'), /stack zero/);
  const dock = html.slice(html.indexOf('<div class="dock')), order = [...dock.matchAll(/data-a="([^"]+)"/g)].map(m => m[1]); assert.deepEqual(order, ['sheet:build', 'sheet:trade', 'sheet:points', 'end', 'sheet:pause']);
  p.DO.sheet('tales'); assert.match(p.see(), /Nie masz jeszcze żadnej karty rozwoju\.<br>Kupisz ją przy budowaniu: kamień, zboże, owce\.<\/p>/); const g = p.st.game, k = Object.keys(R.TALES)[0]; g.s = { ...g.s, tales: g.s.tales.map((t, i) => i ? t : { [k]: 2 }) }; assert.match(p.see(), new RegExp(`data-a="tale:${k}" aria-label="${OstojaWords.TEXT[`card.${k}`][0]} × 2".*data-tale="${k}"`));
});
test('486, 487: the optional leather is remembered and caps both types of stack at two cards', () => {
  const values = new Map([['ostoja.settings', '{"look.steady":false}']]);
  const store = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
  const full = () => {
    const p = mine({ las: 10 }, { store }), g = p.st.game;
    g.s = { ...g.s, tales: g.s.tales.map((t, i) => i ? t : { wozy: 8 }) };
    return p;
  };
  const check = (p, leather) => {
    const html = p.see(), edges = pattern => [...html.matchAll(pattern)].length;
    assert.equal(html.includes('leather-hand'), leather);
    assert.equal(html.includes('leather-dock'), leather);
    assert.equal(edges(/class="peek p-k-lipa-las"/g), leather ? 1 : 3);
    assert.equal(edges(/class="peek p-tb-lupek"/g), leather ? 1 : 3);
    assert.match(html, /data-good="las" role="img" aria-label="Drewno: 10"/i);
    assert.match(html, /data-a="sheet:tales" aria-label="Karty rozwoju: 8"/);
  };
  const p = full(); assert.equal(p.st.look.leather, false); check(p, false);
  p.DO.sheet('settings'); p.DO.set('tab=wyglad');
  assert.match(p.see(), /data-a="set:look\.leather=true" aria-label="Skórzana oprawa kart" aria-pressed="false"/);
  p.DO.set('look.leather=true'); p.DO.close(); check(p, true); p.a.end();
  const next = full(); assert.equal(next.st.look.leather, true); check(next, true);
  next.DO.set('look.leather=false'); check(next, false); next.a.end();
  assert.equal(JSON.parse(values.get('ostoja.settings'))['look.leather'], false);
});
test('550: up to six full piles fit narrow screens and show their true counts', () => {
  const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8');
  const normalWidth = +/\.ost \.stack\{[^}]*width:(\d+)px/.exec(css)[1];
  const normalSide = +/\.ost \.hand\{position:absolute;left:(\d+)px/.exec(css)[1];
  const normalShift = +/translate\(calc\(var\(--d\)\*-([.\d]+)px\)/.exec(css)[1];
  const leatherWidth = +/\.ost \.hand\.leather-hand\{--card-width:(\d+)px/.exec(css)[1];
  const leatherShift = +/\.ost \.leather-hand \.stack>\.peek\{transform:translate\(-([.\d]+)px/.exec(css)[1];
  const counts = { las: 15, gory: 22, glina: 30, zboze: 49, owce: 50 };
  for (const width of [240, 280, 314, 390]) for (const leather of [false, true]) for (const tales of [false, true]) {
    const p = mine(counts), g = p.st.game;
    p.el.offsetWidth = width;
    p.st.look.leather = leather;
    g.s = { ...g.s, tales: tales ? g.s.tales.map((t, i) => i ? t : { wozy: 15 }) : null };
    const html = p.see(), zoom = Math.min(width / 314, p.el.offsetHeight / 620), board = width / zoom;
    const piles = html.match(/class="stack[^"]*"[^]*?<s>\d+<\/s>/g);
    const expected = [...Object.values(counts), ...(tales ? [15] : [])];
    assert.deepEqual(piles.map(pile => +/<s>(\d+)<\/s>/.exec(pile)[1]), expected);
    const card = leather ? leatherWidth : normalWidth;
    const depth = leather ? 1 : 3;
    const shift = leather ? leatherShift : depth * normalShift;
    assert.ok(piles.every(pile => pile.match(/class="peek /g)?.length === depth));
    // The leather insets are its 4px outer margin, 9px padding and half the difference from a 42px key.
    const inset = leather ? 4 + 9 + (42 - card) / 2 : normalSide;
    const spare = Math.min(board - 2 * inset, leather ? 352 - 2 * (inset - 4) : 326) - card * piles.length;
    const gap = spare / (piles.length - (leather ? 1 : 0));
    const first = inset + (leather ? 0 : gap / 2), right = board - first;
    assert.ok(gap > shift, `${width}px, ${piles.length} piles, leather ${leather}`);
    assert.ok((first - shift) * zoom > 0 && right * zoom < width);
    p.end();
  }
});

test('20: sound goes in ten steps with its number, 0 is off; the switches are another thing', () => {
  const p = mount(); p.st.tab = 'dzwiek'; p.DO.sheet('settings'); let html = p.see();
  assert.equal(html.match(/type="range" min="0" max="10" step="1"/g).length, 3); assert.match(html, /class="tgl"/); p.st.sound.music = 0; assert.match(p.see(), /class="sv">wył\.</);
});
test('26, 27: road places lie along the road; all stay lit, a tap elsewhere moves the piece, a tap beside does nothing', () => {
  const p = mine({ las: 9, glina: 9 }); p.a.aim('droga'); p.draw(); const g = p.st.game, list = g.mode.places; assert.ok(list.length > 1);
  assert.equal(view.html.match(/class="hole lane" style="[^"]*--a:[-\d.]+rad;--len:[\d.]+px/g).length, list.length); assert.doesNotMatch(view.html, /class="hole wies"/);
  view.along = () => ({ x: 40, y: 50, angle: 30, length: 100 }); p.draw(); assert.match(view.html, /class="hole lane" style="left:40\.00px;top:50\.00px;--a:30\.0deg;--len:84px/, 'the view says where a road lies on the bent ground'); delete view.along; p.draw();
  const at = q => view.tap(q.x, q.y, 100); at(list[0]); assert.equal(g.mode.at, list[0]); assert.equal(view.html.match(/class="hole lane"/g).length, list.length - 1); assert.match(view.html, /class="way"/);
  at(list[1]); assert.equal(g.mode.at, list[1]); view.tap(-50, -50, 100); assert.equal(g.mode.at, list[1]); assert.equal(view.html.match(/class="hole lane"/g).length, list.length - 1);
  assert.match(p.see(), /data-a="put"/); assert.doesNotMatch(p.see(), /data-a="unpick"/);
});
test('a button set is loaded by look.skin', () => { const p = mount({ look: { skin: '3' } }); assert.ok(p.el.classList.list.has('skin-3')); assert.ok(mount().el.classList.list.has('skin-9'));
  const old = { 'ostoja.settings': JSON.stringify({ 'look.skin': '4', 'look.text': 'duzy' }) }, q = mount({ store: { getItem: k => old[k] ?? null, setItem() {}, removeItem() {} } }); assert.ok(q.el.classList.list.has('skin-9')); assert.equal(q.st.look.text, 7, 'the large text of before keeps its size');      // settings kept from the time of another button set
});

test('r30, 6: choosing what to build never moves the island, also when no free place is in the picture', () => {
  const at = [], p = mine({ las: 9, glina: 9 }); for (const k of ['show', 'look', 'whole', 'zoom']) view[k] = (...a) => at.push([k, ...a]);
  p.a.aim('droga'); p.draw(); assert.ok(p.st.game.mode.places.length); p.DO.unaim?.(); p.st.game.mode = null; p.DO.sheet('build'); p.draw(); p.DO.close(); p.draw(); assert.deepEqual(at, []);
});
