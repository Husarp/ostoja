// Review of 0.3.0 (PLAN 187-200): the points to win on a slider, the shore that belongs to a game, two trade buttons without small print.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import './scan.js'; import '../vendor/jsqr.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append(x) { x.parentNode = this; }, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
const shown = []; globalThis.OstojaView = { create: (el, map) => { shown.push(map); return { W: 125, x: 0, y: 0, z: 1, set(m) { shown.push(m); }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }; } };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, Save = OstojaSave, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = (ms = 0) => new Promise(ok => real(ok, ms)), css = String(readFileSync(new URL('./app.css', import.meta.url)));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, camera, row = node(), page = node() } = {}) {
  const el = node(), kids = [node(), row, node(), page, node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, camera, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, store, faults, row: kids[1], page: kids[3], html() { a.draw(); return kids[3].innerHTML; }, see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, type: (cls, value) => el.on.input({ target: { dataset: {}, value, classList: { contains: c => c === cls } } }), tap(x) { const [k, ...v] = x.split(':'); assert.ok(this.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
const start = (p, seats, more = {}) => { Object.assign(p.st.set, { size: 'srednia', ...more }); if (seats) p.st.set.seats = seats; p.begin(false); p.st.game.s = { ...p.st.game.s, phase: 'main', dice: [3, 5] }; p.draw(); return p.st.game; };
const end = p => p.play({ type: 'end', player: 0 }), clean = p => { assert.deepEqual(p.faults, []); p.end(); };

test('197: the points to win follow the slider: the measured number in the middle, six tenths on the left, twice as many on the right', () => {
  for (const size of ['srednia', 'duza', 'ogromna']) for (let n = 2; n <= 9; n++) if (R.target(size, n)) { const l = Array.from({ length: 21 }, (_, i) => R.target(size, n, i - 10)), mid = R.target(size, n); assert.equal(l[10], mid); assert.equal(l[0], Math.round(mid * .6)); assert.equal(l[20], 2 * mid); assert.deepEqual(l, [...l].sort((a, b) => a - b)); }
});
test('197: new game: the slider says the points, the game is played to them, and they are there next time', () => {
  const p = mount(); p.DO.go('setup'); p.st.set.size = 'duza'; assert.match(p.html(), /Punkty do wygranej<\/button><\/span><b class="sv">8–10<\/b><span class="sld" style="--v:5">/);
  p.st.set.more = 7;
  const setup = p.html();
  assert.match(setup, /<p class="fact">około <b>61<\/b> pól<\/p>/);
  assert.match(setup, /<b class="sv">14–17<\/b>/);
  assert.equal(setup.match(/14–17/g)?.length, 1);
  assert.match(setup, /Cel zależy od liczby graczy. Przesuń suwak, by go zmienić./);
  p.tap('toroom'); p.tap('sheet:terms'); assert.match(p.html(), /<b>14 przy 4 graczach/); p.tap('close');
  p.tap('start'); assert.equal(p.st.game.s.target, 14); clean(p); const q = mount({ store: p.store }); assert.equal(q.st.set.more, 7); assert.equal(q.st.game.s.target, 14); clean(q);
});
test('a medium island uses its supported player counts and custom scoring for the goal range', () => {
  const p = mount();
  p.DO.go('setup');
  Object.assign(p.st.set, { size: 'srednia', scoring: 'wlasne', values: { wies: 2, miasto: 4, droga: 1, porty: 0, kronika: 5 }, awards: false, tales: false });
  for (const [tales, awards] of [[false, false], [true, false], [false, true], [true, true]]) {
    Object.assign(p.st.set, { tales, awards });
    const few = R.target('srednia', 2, 0, p.st.set), many = R.target('srednia', 8, 0, p.st.set);
    assert.ok(p.html().includes(`<b class="sv">${many}–${few}</b>`));
  }
  clean(p);
});
test('514: setup fits the board artwork and harbours within both frame dimensions', async t => {
  await import('../board.js'); await import('../../design/round10/page/parts.js'); await import('../test-fixtures/harbour-sizes.js');
  const page = node(), canvas = { clientWidth: 250, clientHeight: 136, getContext: () => ({ drawImage() {} }) };
  page.querySelector = key => key === '[data-map]' && page.innerHTML.includes('data-map') ? canvas : null;
  let frames = 0;
  OstojaView.flat = (map, W, F, art, done) => {
    const bounds = OstojaBoard.frame(map, W), x = F.ox - bounds.ox, y = F.oy - bounds.oy;
    assert.ok(x >= 7 && x + bounds.w <= F.w - 7);
    assert.ok(y >= 7 && y + bounds.h <= F.h - 7);
    assert.ok(Math.min(x, y) < 9, 'the board uses the available width or height');
    frames++;
    done({ land: { width: F.w, height: F.h }, lights: {} });
  };
  t.after(() => { delete OstojaView.flat; });
  const p = mount({ page }); p.DO.go('setup');
  for (const clientWidth of [250, 340]) for (const size of Object.keys(OstojaMap.SIZES)) for (const shape of OstojaMap.SHAPES) {
    canvas.clientWidth = clientWidth;
    Object.assign(p.st.set, { size, shape, seed: 63 });
    p.draw();
    assert.equal(canvas.height, Math.round(660 * canvas.clientHeight / clientWidth));
  }
  assert.equal(frames, Object.keys(OstojaMap.SIZES).length * OstojaMap.SHAPES.length * 2);
  assert.match(css, /\.ost \.mapa canvas\{[^}]*object-fit:contain/);
  clean(p);
});
function turnFixture(t, seats) {
  const events = {}, frames = new Map(), row = node(), clock = node();
  const classes = new Set();
  Object.assign(row.classList, { add: name => classes.add(name), remove: name => classes.delete(name) });
  const scroll = {
    ...node(), clientWidth: 100, scrollWidth: 400, scrollLeft: 0,
    getBoundingClientRect: () => ({ left: 0, width: 100 }),
    querySelector: key => key === '.cur' ? { getBoundingClientRect: () => ({ left: 130 - scroll.scrollLeft, width: 40 }) } : null,
    querySelectorAll: () => plates,
    set innerHTML(html) { this.cards = html; this.scrollLeft = 0; lay(html); },
  };
  let plates = [];
  function lay(html) {
    const box = (x, y, width, height) => ({
      style: { opacity: '', transform: '' },
      getBoundingClientRect: () => ({ left: x - width / 2 - scroll.scrollLeft, top: y - height / 2, width, height }),
    });
    plates = Array.from(html.matchAll(/<button type="button" class="s([^"]*)" data-a="(who:\d+)"[^>]*>[^<]*<i[^>]*><\/i><b><span>([^<]*)<\/span>/g), (match, index) => {
      const [, classes, a, label] = match, active = classes.includes(' cur'), x = 70 + index * 75;
      const icon = active ? box(x, 24, 39, 28) : box(x - 15, 36, 24, 20);
      const name = active ? box(x, 53, 54, 18) : box(x + 13, 36, 39, 13);
      return Object.assign(active ? box(x, 36, 80, 62) : box(x, 36, 64, 36), { dataset: { a }, label, children: [icon, { firstElementChild: name }] });
    });
  }
  Object.defineProperty(row, 'innerHTML', { get() { return this.html; }, set(html) { this.html = html; lay(html); } });
  row.querySelector = key => !row.innerHTML ? null : key === '.turn-scroll' ? scroll : key === '.now' ? clock : null;
  let raf = 0;
  const globals = {
    addEventListener: (key, fn) => { events[key] = fn; },
    requestAnimationFrame: fn => { frames.set(++raf, fn); return raf; },
    cancelAnimationFrame: id => frames.delete(id),
  };
  for (const [k, fn] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: fn, writable: true, configurable: true });
    t.after(() => original ? Object.defineProperty(globalThis, k, original) : delete globalThis[k]);
  }
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = mount({ row }), g = start(p, seats);
  return {
    p, g, row, scroll, events, frames, classes,
    plate(seat) { return plates.find(p => p.dataset.a === `who:${seat}`); },
    swipe(left) { scroll.scrollLeft = left; row.on.scroll({ target: scroll }); },
    frame(time) {
      const queued = [...frames.values()];
      frames.clear();
      queued.forEach(fn => fn(time));
      row.on.scroll({ target: scroll });
    },
  };
}
test('the player row keeps its place through redraws and centres after five idle seconds', t => {
  const { p, g, row, scroll, frames, swipe, frame } = turnFixture(t), tick = ms => t.mock.timers.tick(ms);
  assert.equal(scroll.scrollLeft, 100);
  assert.doesNotMatch(row.innerHTML, /class="glow"/);
  assert.match(css, /\.ost \.turn\{position:absolute;left:0;right:0;/);
  assert.match(css, /\.ost \.turn \.all\{[^}]*display:flex;[^}]*width:max-content;min-width:100%;/);
  assert.match(css, /\.ost \.turn \.side\{display:flex;flex:1 0 auto\}/);
  assert.match(css, /\.ost \.turn-scroll\{[^}]*overscroll-behavior-x:none;/);
  swipe(180);
  tick(3000);
  g.s = { ...g.s, awards: { droga: 1 } };
  p.draw();
  assert.equal(scroll.scrollLeft, 180, 'a redraw preserves the manual offset even if rebuilding cards changes it');
  swipe(195);
  tick(4999);
  assert.equal(frames.size, 0);
  tick(1);
  assert.equal(frames.size, 1);
  frame(8000);
  frame(8150);
  assert.ok(scroll.scrollLeft > 100 && scroll.scrollLeft < 195);
  frame(8300);
  assert.equal(scroll.scrollLeft, 100);
  tick(5000);
  assert.equal(frames.size, 0, 'centering does not restart the idle timer');
  clean(p);
});
test('the player row waits for a lifted touch, respects reduced motion, and cancels while hidden', t => {
  const { p, row, scroll, events, frames, swipe } = turnFixture(t), tick = ms => t.mock.timers.tick(ms);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  Object.defineProperty(globalThis, 'matchMedia', { value: () => ({ matches: true }), configurable: true });
  t.after(() => original ? Object.defineProperty(globalThis, 'matchMedia', original) : delete globalThis.matchMedia);
  const touch = { changedTouches: [{ identifier: 1 }] };
  row.on.touchstart(touch);
  events.pointercancel({ pointerType: 'touch', pointerId: 1 });
  swipe(190);
  tick(6000);
  assert.equal(scroll.scrollLeft, 190);
  events.touchend(touch);
  tick(4999);
  assert.equal(scroll.scrollLeft, 190);
  tick(1);
  assert.equal(scroll.scrollLeft, 100);
  assert.equal(frames.size, 0);
  swipe(210);
  p.st.sheet = 'settings';
  p.draw();
  assert.equal(row.hidden, true);
  tick(5000);
  assert.equal(scroll.scrollLeft, 210);
  p.st.sheet = null;
  p.draw();
  assert.equal(scroll.scrollLeft, 100);
  swipe(175);
  clean(p);
  tick(5000);
  assert.equal(scroll.scrollLeft, 175);
});
test('a turn slides each named plate and moves its icon and name between horizontal and stacked layouts', t => {
  const { p, g, classes, plate, frame, frames } = turnFixture(t, [{ me: true }, { bot: 2 }, { bot: 2 }, { bot: 2 }]);
  const names = [plate(0).label, plate(1).label];
  g.s = { ...g.s, turn: 1 };
  p.draw();
  assert.equal(classes.has('turn-sliding'), true);
  const outgoing = plate(0), incoming = plate(1), wrapping = plate(3);
  const metrics = element => element.style.transform.match(/-?[\d.]+/g).map(Number);
  const [x0, , , startHeight] = metrics(outgoing);
  const [x1, , , startIncomingHeight] = metrics(incoming);
  assert.ok(x0 > 0 && x1 > 0, 'both players start where their former cards were');
  assert.ok(startHeight > 1 && startIncomingHeight < 1);
  assert.deepEqual([outgoing.label, incoming.label], names);
  const [icon, { firstElementChild: name }] = incoming.children;
  const firstIconY = metrics(icon)[1], firstNameY = metrics(name)[1];
  assert.ok(firstIconY > 0 && firstNameY < 0);
  frame(1000);
  frame(1325);
  assert.ok(metrics(outgoing)[0] < x0 && metrics(incoming)[0] < x1);
  assert.ok(metrics(outgoing)[3] < startHeight && metrics(incoming)[3] > startIncomingHeight);
  assert.ok(metrics(icon)[1] < firstIconY && metrics(name)[1] > firstNameY);
  assert.equal(+wrapping.style.opacity, 0, 'the end plate crosses between edges while transparent');
  assert.deepEqual([plate(0).label, plate(1).label], names);
  frame(1650);
  assert.equal(classes.has('turn-sliding'), false);
  assert.equal(incoming.style.transform, '');
  assert.equal(name.style.transform, '');
  assert.equal(frames.size, 0);
  clean(p);
});
test('swiping or resizing the row cancels an active turn handoff', t => {
  const { p, g, scroll, events, frames, classes, swipe } = turnFixture(t);
  g.s = { ...g.s, turn: 1 };
  p.draw();
  assert.equal(classes.has('turn-sliding'), true);
  swipe(190);
  assert.equal(scroll.scrollLeft, 190);
  assert.equal(classes.has('turn-sliding'), false);
  g.s = { ...g.s, turn: 0 };
  p.draw();
  assert.equal(scroll.scrollLeft, 190);
  assert.equal(frames.size, 0);
  t.mock.timers.tick(5000);
  events.resize();
  g.s = { ...g.s, turn: 1 };
  p.draw();
  assert.equal(classes.has('turn-sliding'), true);
  events.resize();
  assert.equal(classes.has('turn-sliding'), false);
  assert.equal(frames.size, 0);
  clean(p);
});
test('199: every shore comes up, the game keeps its own after a restart, an unknown one is today\'s', () => {
  const seen = new Set(); for (let i = 0; i < 120; i++) { const p = mount(), g = start(p); seen.add(g.s.map.back); if (i < 3) { end(p); const back = p.st.game.s.map.back, q = mount({ store: p.store }); assert.equal(q.st.game.s.map.back, back); q.end(); } p.end(); } assert.deepEqual([...seen].sort(), [...OstojaMap.backs].sort());
  assert.match(String(readFileSync(new URL('./view.js', import.meta.url))), /backs\.includes\(map\.back\)/);
});
test('190: the two trade buttons say one word', () => { const p = mount(); start(p); p.tap('sheet:trade'); p.st.trade.gracze = { give: { las: 1 }, get: { owce: 1 } }; p.st.trade.tab = 'gracze'; assert.match(p.html(), />Ogłoś<\/button>/); assert.match(p.html(), />Zaproponuj<\/button>/); assert.doesNotMatch(p.html(), /napis na targu|odpowiedzą od razu/); clean(p); });
