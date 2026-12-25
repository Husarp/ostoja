// The camera hole and the row of players (holes.js), and the name in the settings (PLAN 276, 278).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './holes.js'; import './hints.js';
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) }; await import('./save.js'); await import('./app.js');
const { row, ROW } = OstojaHoles, W = 314, SHAPES = {      // in design pixels, as on phones 412 wide
  centre: { top: 36, holes: [{ left: 146, right: 168, top: 8, bottom: 30 }] }, left: { top: 36, holes: [{ left: 12, right: 36, top: 8, bottom: 30 }] }, right: { top: 36, holes: [{ left: 278, right: 302, top: 8, bottom: 30 }] },
  pill: { top: 40, holes: [{ left: 118, right: 196, top: 8, bottom: 34 }] }, notch: { top: 30, holes: [{ left: 75, right: 239, top: 0, bottom: 28 }] }, strip: { top: 30, holes: [{ left: 0, right: 314, top: 0, bottom: 30 }] },
};
// where every plate stands: [left, right]
const plates = (r, sizes, gap = 7) => { let x = 0; return sizes.map((w, i) => { x = r.at[i] ?? x; const p = [x, x + w]; x += w + gap; return p; }); };
test('no hole, or a shell that tells no shapes: the row stays where it always was, under the free part', () => {
  assert.deepEqual(row({ width: W, top: 0, sizes: [70, 70] }), { y: 8, lift: 0, at: null }); assert.deepEqual(row({ width: W, top: 36, holes: [], sizes: [70, 70] }), { y: 44, lift: 0, at: null });
  assert.equal(row({ width: W, top: 36, holes: [{ left: 140, right: 170, top: 780, bottom: 800 }], sizes: [70] }).lift, 0, 'a hole at the bottom is not of the row'); assert.equal(row({ width: W, top: 36, holes: [{ left: 0, right: 0, top: 0, bottom: 0 }], sizes: [70] }).lift, 0);
});
test('whatever the shape and the table, no plate touches a hole or the edge, and the row is never lower than before', () => {
  for (const [name, s] of Object.entries(SHAPES)) for (const sizes of [[70, 70], [60, 80, 75], [70, 70, 70, 70], [80, 80, 80, 80, 80, 80], [300]]) {
    const r = row({ width: W, sizes, ...s }), low = Math.max(...s.holes.map(h => h.bottom)); assert.ok(r.lift >= 0 && r.y >= 4, name); if (!r.at) { assert.ok(r.y >= Math.min(s.top + 8, low + 6), name); continue; }
    assert.ok(r.y + ROW >= low, `${name}: the words under the row are clear of the hole`); const l = plates(r, sizes); l.forEach(([a, b], i) => { assert.ok(a >= 8 && b <= W - 8, `${name}: ${a} ${b}`); if (i) assert.ok(a >= l[i - 1][1] + 6.9); for (const h of s.holes) assert.ok(b <= h.left - 5.9 || a >= h.right + 5.9, `${name}: ${a}-${b}`); });
  }
});
test('a hole in the middle has a player on each side; a corner has them all beside it; a whole line is won', () => {
  const c = row({ width: W, sizes: [80, 90], ...SHAPES.centre }), [a, b] = plates(c, [80, 90]); assert.ok(a[1] < 146 && b[0] > 168); assert.ok(c.lift >= ROW);
  const l = row({ width: W, sizes: [70, 70, 70], ...SHAPES.left }); assert.deepEqual(Object.keys(l.at), ['0']); assert.ok(l.at[0] >= 42); assert.ok(l.lift >= ROW); assert.ok(row({ width: W, sizes: [70, 70, 70], ...SHAPES.right }).lift >= ROW);
});
test('too many for the place beside it: the row goes close under the hole; a wide notch and a strip across too', () => {
  for (const k of ['centre', 'left', 'pill']) { const r = row({ width: W, sizes: [80, 80, 80, 80], ...SHAPES[k] }); assert.equal(r.at, null); assert.ok(r.lift > 0); }
  assert.equal(row({ width: W, sizes: [70, 70], ...SHAPES.notch }).at, null); assert.equal(row({ width: W, sizes: [70, 70], ...SHAPES.strip }).at, null);
});
test('on the phone nothing that is tapped or read lies outside the free part', () => {
  const css = String(readFileSync(new URL('../../phone/web/phone.css', import.meta.url))); assert.match(css, /:is\(\.lesson,\.nope\)[^}]*margin-top:calc\(var\(--st\)/); assert.match(css, /\.cover>\.gear/); assert.match(css, /ota-dialog\{[^}]*padding:var\(--st\)/); assert.match(css, /\.stop\{[^}]*var\(--st\)/);
  assert.match(css, /--st:var\(--safe-area-inset-top,env\(safe-area-inset-top,0px\)\)/, 'a shell that tells nothing: what the browser knows');
});

// ---- the name in the settings
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append(x) { x.parentNode = this; }, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect } = {}) {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), { store, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, store, faults, html() { a.draw(); return kids[3].innerHTML; }, tap(x) { const [k, ...v] = x.split(':'); assert.ok(this.html().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
const app = p => { p.DO.sheet('settings'); p.st.tab = 'app'; };
test('278: settings, App: the name is there with a button; saved, the settings come back with the new one; the cross changes nothing', () => {
  const p = mount({ store: memory({ 'ostoja.name': 'Ola' }) }); app(p); assert.match(p.html(), /Twoje imię[^]*Ola[^]*Zmień/); p.tap('myname'); assert.match(p.html(), /class="nick"[^>]*value="Ola"/); p.st.nick = 'Zosia'; p.tap('close'); assert.equal(p.st.sheet, 'settings'); assert.equal(p.st.name, 'Ola');
  p.tap('myname'); p.st.nick = '  <b>Zosia '; p.tap('named'); assert.equal(p.st.sheet, 'settings'); assert.match(p.html(), /&#60;b&#62;Zosia/); assert.equal(p.store.getItem('ostoja.name'), '<b>Zosia'); assert.equal(p.st.after, null); assert.deepEqual(p.faults, []); p.end();
});
test('278: in a waiting room the others see it at once; in a running game after it, back in the room', async () => {
  const calls = [], room = phase => ({ code: 'ABCDE', phase, host: 1, set: { ...p?.st?.set }, people: [{ id: 1, name: 'Ola', here: true }], seats: [{ who: 1, name: 'Ola', hue: 0, here: true }, { bot: 1, name: 'Lech', hue: 1 }] }); let p, tell;
  const c = { state: { status: 'waiting', code: 'ABCDE', me: 1, seat: 0, host: true, room: null, view: null, error: null }, saved: () => null, close() {}, wake() {}, name: n => { calls.push(n); return Promise.resolve({ ok: true }); } };
  p = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: f => { tell = f; return c; } }); p.DO.go('online'); c.state.room = room('lobby'); p.DO.tojoin(); p.st.code = 'ABCDE'; c.join = () => Promise.resolve({ ok: true }); p.DO.enter(); await new Promise(r => setTimeout(r)); tell(c.state, 'room'); assert.ok(p.st.inside);
  app(p); p.tap('myname'); assert.doesNotMatch(p.html(), /starym imieniem/); p.st.nick = 'Ewa'; p.tap('named'); assert.deepEqual(calls, ['Ewa']); assert.equal(p.st.sheet, 'settings');
  c.state.room = room('game'); p.tap('myname'); assert.match(p.html(), /starym imieniem/); p.st.nick = 'Iza'; p.tap('named'); assert.deepEqual(calls, ['Ewa'], 'the server would refuse it now'); assert.equal(p.store.getItem('ostoja.name'), 'Iza');
  c.state.room = room('lobby'); tell(c.state, 'room'); assert.deepEqual(calls, ['Ewa', 'Iza']); tell(c.state, 'room'); assert.equal(calls.length, 2, 'once'); assert.deepEqual(p.faults, []); p.end();
});
