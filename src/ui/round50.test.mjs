// The look after Adam's review of leather and gold (P72, ticket r50): gold only on large buttons, the slider without a stud, long names and level words in the room, the end screen. Widths and overlaps are measured in the drawn app with design/round50/check-room.js.
import { readFileSync } from 'node:fs'; import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8'), css = read('./app.css'), skin = read('../../design/round21/look/skins/skin-9.css');
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, addEventListener() {}, contains(t) { return t === this; }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) };
await import('./save.js'); await import('./app.js');
const art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) });
function mount(connect) {
  const el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids });
  const a = OstojaApp.mount(el, art, { store: { getItem: k => k === 'ostoja.name' ? 'Ola' : null, setItem() {}, removeItem() {} }, connect, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { a, st: a.st, faults, html() { a.draw(); return kids[3].innerHTML; } };
}
const fake = () => { const c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, saved: () => c.state.code, close() {}, wake() {} }; for (const k of ['host', 'join', 'resume', 'name', 'move', 'seat', 'seats', 'set', 'start', 'again', 'leave']) c[k] = () => Promise.resolve({ ok: true }); c.connect = on => { c.on = on; return c; }; return c; };

test('2: gold corners only on the wide main buttons; everything narrow, small or square is plain', () => {
  const pic = k => skin.match(new RegExp(`\\.skin-9 \\.x-${k}(?:\\{[^}]*\\}\\.ost\\.skin-9 \\.x-${k})?::before\\{[^}]*?url\\(skin-9/([\\w-]+)`))[1]; assert.deepEqual(['1', '2', 'on', 'off', 'kw', 'gal'].map(pic), ['x1', 'x2', 'on', 'off', 'kw', 'gal']);
  assert.match(skin, /:is\(\.two,\.three\):not\(\.solo\)>\.x-1::before\{[^}]*skin-9\/on\.webp/); assert.match(skin, /:is\(\.two,\.three\):not\(\.solo\)>\.x-2::before\{[^}]*skin-9\/off\.webp/);      // the main button too, when two stand side by side
});
test('4: the slider is a filled strap: no stud, at least 44 px to grab, its end marked', () => {
  const gk = css.match(/\.sld \.gk\{([^}]*)\}/)[1]; assert.doesNotMatch(gk, /radial-gradient|border-radius/); assert.match(gk, /border-width:0 1\.5px/); assert.ok(+css.match(/\.sld input\{[^}]*height:(\d+)px/)[1] >= 44);
  assert.match(css, /\.sld \.fil\{right:auto;width:calc\(var\(--sl-knob\) \+ \(100% - var\(--sl-knob\)\)\*var\(--v\)\/10\)/);      // at 0 a piece as wide as the thumb is left to take hold of
});
test('5: a long level word stands alone and smaller, long names get smaller letters; all are cut with an ellipsis', () => {
  const T = OstojaWords.TEXT, keys = OstojaApp.LEVELS.map(l => `level.${l}`), words = keys.map(k => T[k]); ['Początkujący', 'średni', 'Średniozaawan.'].forEach((w, i) => { T[keys[i]] = [w, w]; });
  try {
    const c = fake(), p = mount(c.connect); p.a.DO.go('online'); p.html(); Object.assign(c.state, { status: 'waiting', code: 'ACDEFG', me: 1, host: true, room: { phase: 'lobby', host: 1, set: { size: 'duza', shape: 'losowa', deal: 'rowny', trade: 'tura', seed: 5, tales: true, awards: true }, people: [{ id: 1, name: 'Ola' }], seats: [{ who: 1, name: 'Ola', here: true }, { bot: 0, name: 'Aleksandrowiczów' }, { bot: 1, name: 'Ewa' }, { bot: 2, name: 'Bartłomiej' }] } }); c.on(c.state, 'room');
    const html = p.html(); assert.match(html, /<small class="">Początkujący<\/small>/); assert.match(html, /<small class="long">Średniozaawan\.<\/small>/); assert.match(html, /<small class="">bot, średni<\/small>/); assert.match(html, /nm long vlong[^>]*><span class="nme">Aleksandrowiczów/); assert.match(html, /nm long "[^>]*><span class="nme">Bartłomiej|nm long"[^>]*><span class="nme">Bartłomiej/);
    p.a.DO.pick('1'); assert.match(p.html(), /<small class="long">Początkujący<\/small>/); p.a.end(); assert.deepEqual(p.faults, []);
  } finally { keys.forEach((k, i) => { T[k] = words[i]; }); }
  assert.match(css, /:is\(\.lvl,\.plot\) small\{overflow:hidden;text-overflow:ellipsis;white-space:nowrap/); assert.match(css, /\.nme\{[^}]*text-overflow:ellipsis/); const wide = +css.match(/\.plot \.nm\{max-width:(\d+)px/)[1]; assert.ok(wide < (81.8 - 50) / 100 * 314, 'narrower than the way to the next house');
});
test('6: the end: points in the winner\'s ribbon, the others in a table, and the parts add up', () => {
  const p = mount(); p.st.set.seats = [{ me: 1 }, { bot: 1 }, { bot: 1 }]; p.a.begin(false); const g = p.st.game, R = OstojaRules; let map = g.s.map;      // each has two villages already
  [[0, 'wies'], [0, 'miasto'], [0, 'miasto'], [1, 'wies'], [2, 'miasto']].forEach(([t, k], i) => { map = OstojaMoves.build(map, t, k, OstojaMoves.places(map, t, 'wies', { first: true })[i * 4]); });
  g.s = { ...g.s, map, awards: { droga: 0, rycerze: null, porty: 1 }, tales: [{ kronika: 1 }, {}, {}] }; g.s.over = { reason: 'cel', winner: 0, best: [0], points: [0, 1, 2].map(t => R.points(g.s, t)) }; p.st.winner = 0; p.st.screen = 'result'; assert.deepEqual(g.s.over.points, [12, 5, 5]);
  const html = p.html(), won = html.match(/class="won">(.*?)<\/div>/)[1]; assert.match(html, /<small>12 punktów<\/small>|class="big">12 punktów/); for (const x of ['3 wioski', '2 miasta', 'Najdłuższa droga', 'Kronika: 1']) assert.ok(won.includes(`aria-label="${x}"`), x);
  const rows = html.match(/<div class="rest.*?<\/div>/)[0].match(/<p>.*?<\/p>/g); assert.equal(rows.length, 2); for (const r of rows) assert.match(r, /<s>[23]\.<\/s>.*<b aria-label="5 punktów">5<\/b>/); p.a.end(); assert.deepEqual(p.faults, []);
});
