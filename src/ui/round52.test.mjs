// Round 52: how fine the picture is (automatic, nice, light), and a window that goes at once.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const classes = () => { const s = new Set(); return { s, add: c => s.add(c), remove: c => s.delete(c), toggle(c, on) { on ? s.add(c) : s.delete(c); } }; };
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: classes(), on: {}, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, home: (cells, h) => ({ name: h.kind === 'wies' ? 'wies1' : 'miasto0', x: h.at[0], y: h.at[1], ax: .5, ay: .5 }), dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) };
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout;
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, ...more } = {}) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store, connect, ...more, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  const p = { ...a, a, el, store, faults, hud: kids[2], page: kids[3], see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, html() { a.draw(); return kids[3].innerHTML; },
    tap(x) { const [k, ...v] = x.split(':'); assert.ok(p.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); },
        back() { a.draw(); return Back.press(a, { querySelector: s => /Wstecz/.test(s) ? (/data-a="([^"]*)" aria-label="Wstecz"/.exec(kids[3].innerHTML) || null) && { click: () => { const [k, ...v] = /data-a="([^"]*)" aria-label="Wstecz"/.exec(kids[3].innerHTML)[1].split(':'); a.DO[k](v.join(':')); a.draw(); } } : kids[3].innerHTML.includes(s.slice(1, -1)) ? {} : null }); } };
  return p;
}
const hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
function table({ seats = 3, hands = [], more = {}, set = {}, people = 0, store } = {}) {
  const p = mount({ store }); Object.assign(p.st.set, { size: 'srednia', seats: Array.from({ length: seats }, (_, i) => i === 0 ? { me: 1 } : i <= people ? { open: 1, local: 1 } : { bot: 1, name: ['Jagna', 'Borys', 'Halka', 'Mirek', 'Wit'][i - 1] }), ...set }); p.begin(false);
  const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); return p;
}
const key = 'ostoja.light';

test('104: the picture quality is chosen in the look part of the settings, stays on the phone, and a slow phone is remembered', () => {
  const asked = []; OstojaView.fine = (how, tired, told) => asked.push({ how, tired, told }); try {
    const store = memory(), p = mount({ store }); assert.deepEqual([asked[0].how, asked[0].tired], ['auto', 2], 'automatic at first, with the simple fields'); p.tap('sheet:settings'); p.st.tab = 'wyglad'; let html = p.html(); assert.match(html, /Jakość obrazu/); assert.match(html, /data-a="set:look.quality=auto"[^>]*aria-pressed="true"/);
    assert.equal(store.getItem(key), '2'); const old = memory({ 'ostoja.stats': '{}' }), q = mount({ store: old }); assert.deepEqual([asked.at(-1).how, asked.at(-1).tired], ['auto', 0], 'who has played a whole game with the fine ones keeps them'); q.end();
    p.tap('set:look.quality=ladna'); assert.deepEqual([asked.at(-1).how, asked.at(-1).tired], ['ladna', 0]); assert.equal(store.getItem(key), '0', 'a new choice begins anew'); assert.equal(JSON.parse(store.getItem('ostoja.settings'))['look.quality'], 'ladna'); assert.match(p.html(), /data-a="set:look.quality=ladna"[^>]*aria-pressed="true"/); assert.deepEqual(p.faults, []); p.end();
  } finally { delete OstojaView.fine; }
});

test('106: a window that is closed is gone in the next frame, before the game goes on; a tap that comes sooner finds it closed', async () => {
  const frames = []; globalThis.requestAnimationFrame = f => frames.push(f); try {
    const p = table(), press = a => p.el.on.click({ stopPropagation() {}, target: { closest: () => ({ dataset: { a } }) } }), off = () => /(^| )off( |$)/.test(p.page.className) || p.page.classList.s.has('off'); p.el.contains = () => true;
    press('sheet:pause'); assert.equal(p.st.sheet, 'pause'); const html = p.page.innerHTML; press('close'); assert.ok(off(), 'hidden at once'); assert.equal(p.page.innerHTML, html, 'nothing is drawn anew before that is seen'); p.draw(); assert.ok(off(), 'and stays hidden'); frames.splice(0).forEach(f => f()); await new Promise(ok => real(ok, 5)); assert.equal(p.st.sheet, null); p.page.classList.s.clear(); p.draw(); assert.ok(!off()); assert.doesNotMatch(p.page.innerHTML, /data-a="close"/);
    press('sheet:pause'); press('close'); press('sheet:settings'); assert.equal(p.st.sheet, 'settings'); await new Promise(ok => real(ok, 200)); assert.equal(p.st.sheet, 'settings', 'closed only once'); assert.deepEqual(p.faults, []); p.end();
  } finally { delete globalThis.requestAnimationFrame; }
});
