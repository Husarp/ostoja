// The camera hole and the row of players (holes.js), and the name in the settings (PLAN 276, 278).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './holes.js'; import './hints.js';
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) }; await import('./save.js'); await import('./app.js');
const { row } = OstojaHoles, SHAPES = {      // in design pixels, as on phones 412 wide
  centre: { top: 36, holes: [{ left: 146, right: 168, top: 8, bottom: 30 }] }, left: { top: 36, holes: [{ left: 12, right: 36, top: 8, bottom: 30 }] }, right: { top: 36, holes: [{ left: 278, right: 302, top: 8, bottom: 30 }] },
  pill: { top: 40, holes: [{ left: 118, right: 196, top: 8, bottom: 34 }] }, notch: { top: 30, holes: [{ left: 75, right: 239, top: 0, bottom: 28 }] }, strip: { top: 30, holes: [{ left: 0, right: 314, top: 0, bottom: 30 }] },
};
test('no hole, or a shell that tells no shapes: the row stays where it always was, under the free part', () => {
  assert.deepEqual(row({ top: 0 }), { y: 8, lift: 0 }); assert.deepEqual(row({ top: 36, holes: [] }), { y: 44, lift: 0 });
  assert.equal(row({ top: 36, holes: [{ left: 140, right: 170, top: 780, bottom: 800 }] }).lift, 0, 'a hole at the bottom is not of the row'); assert.equal(row({ top: 36, holes: [{ left: 0, right: 0, top: 0, bottom: 0 }] }).lift, 0);
});
test('whatever the shape, the row stands right under the hole and never lower than before', () => {
  for (const [name, s] of Object.entries(SHAPES)) { const r = row(s), low = Math.max(...s.holes.map(h => h.bottom)); assert.ok(r.y >= low + 6 || r.y === s.top + 8, name); assert.ok(r.y <= s.top + 8 && r.lift === s.top + 8 - r.y, name); }
  assert.ok(row(SHAPES.centre).lift > 0);
});
// As real phones have them, in dp: the same camera on a small and on a large phone. [width, height, distance from the top], and where: the middle, or how far from the edge.
test('394: every camera, in the middle, on the left and on the right, small and large, on 360 and 412: the row is clear of it, and as high as it can be', () => {
  const HOLES = { round24: [24, 24, 10], round40: [40, 40, 6], two: [70, 30, 8], pill: [126, 37, 11], notch: [200, 30, 0], drop: [28, 44, 0] };
  for (const W of [360, 412]) for (const [name, [w, h, t]] of Object.entries(HOLES)) for (const at of ['middle', ...w <= 70 ? [30, 60].flatMap(d => [d, -d]) : []]) for (const bar of [24, 30, 36, 44, 50]) {
    const u = W / 314, mid = at === 'middle' ? W / 2 : at > 0 ? Math.max(at, w / 2) : W + Math.min(at, -w / 2), top = Math.max(bar, t + h), r = row({ top: top / u, holes: [{ left: (mid - w / 2) / u, right: (mid + w / 2) / u, top: t / u, bottom: (t + h) / u }] }), what = `${name} ${at} ${W} ${bar}`;
    assert.ok(r.y * u >= t + h + 6, what); assert.ok(r.y * u <= t + h + 8, `${what}: no lower than it must be`); assert.ok(r.lift >= 2 - 1e-9, what); assert.ok(Math.abs(r.y + r.lift - top / u - 8) < 1e-9, what);
  }
});
test('394: two holes: the lower one counts; a hole that reaches lower than the phone says still covers nothing; status bars alone', () => {
  assert.equal(row({ top: 40, holes: [{ left: 10, right: 30, top: 8, bottom: 28 }, { left: 280, right: 304, top: 8, bottom: 34 }] }).y, 40);
  assert.deepEqual(row({ top: 24, holes: [{ left: 140, right: 170, top: 6, bottom: 36 }] }), { y: 42, lift: -10 }); assert.deepEqual(row({ top: 0, holes: [{ left: 140, right: 170, top: 0, bottom: 30 }] }), { y: 36, lift: -28 });
  for (const top of [24, 36, 50]) assert.deepEqual(row({ top }), { y: top + 8, lift: 0 });
});
test('on the phone nothing that is tapped or read lies outside the free part', () => {
  const css = String(readFileSync(new URL('../../phone/web/phone.css', import.meta.url))); assert.match(css, /:is\(\.lesson,\.nope\)[^}]*margin-top:calc\(var\(--st\)/); assert.match(css, /\.cover>\.gear/); assert.match(css, /\.wn>\.pic\{top:[^}]*height:calc\(100% \+/, 'the picture of the end runs under the hole'); assert.match(css, /ota-dialog\{[^}]*padding:var\(--st\)/); assert.match(css, /\.stop\{[^}]*var\(--st\)/);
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
