// My points (PLAN 357, 358, src/ui/points.js): always what the rules count for me, never anything about the others.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './harvest.js'; import './points.js'; import './player.js'; import './extras.js'; import './hints.js'; import './scan.js'; import '../vendor/jsqr.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append(x) { x.parentNode = this; }, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
const lights = []; globalThis.OstojaView = { create: (el, map) => { return { W: 125, x: 0, y: 0, z: 1, set() {}, glow(...a) { lights.push(a); }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }; } };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) });
function mount() {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const m = new Map(), a = OstojaApp.mount(el, art, { store: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, faults, row: kids[1], hud: kids[2], page: kids[3], html() { a.draw(); return kids[3].innerHTML; } };
}
const start = (p, seats) => { Object.assign(p.st.set, { size: 'srednia', seed: 6 }); if (seats) p.st.set.seats = seats; p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'main', turn: 0, dice: [3, 5] }; p.draw(); return g; };
const clean = p => { assert.deepEqual(p.faults, []); p.end(); };
const read = html => ({
  sum: html.match(/<p class="psum"><b>(\d+)<\/b> z (\d+)/).slice(1).map(Number),
  rows: [...html.matchAll(/<div(?: class="o")?>.*?<span>([^<]+)(?:<small>×(\d+)<\/small>)?<\/span><b>(\d+)<\/b><\/div>/g)].map(x => [x[1], +x[3]]),
  town: +html.match(/class="ptown" src="a\/mp-town(\d)/)[1],
  grid: html.match(/class="pjew(?: short)?" aria-hidden="true" style="--c:(\d+);--r:(\d+)"/).slice(1).map(Number),
  places: [...html.matchAll(/class="pstone(?: (lower|tuck))?" style="grid-row:(\d+);grid-column:(\d+)\/span 2"/g)].map(m => [+m[2], +m[3], m[1] || '']),
  stones: [...html.matchAll(/mp-((?:small|big)\d(?:-0)?)\.webp/g)].map(m => m[1]),
});
const homes = (g, l) => { const c = g.s.map.cells.filter(f => f.n); g.s = { ...g.s, map: { ...g.s.map, houses: l.map(([team, kind], i) => ({ q: c[i].q, r: c[i].r, c: 0, kind, team, v: 1 })) } }; };

test('the third button opens my points; the rows add up to the sum, and the sum is what the rules count', () => {
  const p = mount(); Object.assign(p.st.set, { tales: true, awards: true }); const g = start(p, [{ me: 1 }, { bot: 2 }, { bot: 2 }]); homes(g, [[0, 'wies'], [0, 'wies'], [0, 'miasto'], [1, 'miasto'], [1, 'miasto'], [2, 'wies']]); g.s = { ...g.s, awards: { ...g.s.awards, droga: 0, porty: 1 }, tales: g.s.tales.map((t, i) => i ? { kronika: 3 } : { kronika: 2 }) };
  p.draw(); assert.match(p.hud.innerHTML, /data-a="sheet:points"/); p.DO.sheet('points'); const x = read(p.html()); assert.equal(x.sum[0], R.points(g.s, 0)); assert.equal(x.sum[1], g.s.target); assert.equal(x.rows.reduce((n, r) => n + r[1], 0), x.sum[0]);
  assert.deepEqual(Object.fromEntries(x.rows), { Wioski: 2 * R.worth(g.s).wies, Miasta: R.worth(g.s).miasto, Droga: R.worth(g.s).droga, Porty: 0, Karty: 2 * R.worth(g.s).kronika }); assert.doesNotMatch(p.html(), new RegExp(g.names[1])); clean(p);
});
test('diamonds fill along alternating staggered rows up to the crown, and the town grows with my share', () => {
  const p = mount(), g = start(p); homes(g, Array.from({ length: 6 }, () => [0, 'wies'])); const at = target => { g.s = { ...g.s, target }; p.DO.sheet('points'); return read(p.html()); }, one = R.points(g.s, 0) / 6; assert.equal(one, 1);
  const places = counts => counts.flatMap((count, band) => Array.from(
    { length: count }, (_, i) => [2 * band + i % 2 + 1, i + 1, i % 2 ? 'lower' : band ? 'tuck' : '']
  ));
  assert.deepEqual([at(6).town, at(8).town, at(12).town, at(30).town], [5, 4, 3, 2]);
  for (const [goal, columns, bands] of [[10, 14, [9]], [14, 18, [13]], [15, 19, [14]], [25, 17, [12, 12]], [30, 21, [16, 13]], [44, 21, [16, 14, 13]]]) {
    const x = at(goal);
    assert.deepEqual(x.grid, [columns, bands.length * 2], `${goal}`);
    assert.deepEqual(x.stones, [...Array(6).fill('small4'), ...Array(goal - 7).fill('small4-0'), 'big2-0'], `${goal}`);
    assert.deepEqual(x.places, places(bands), `${goal}`);
    assert.match(p.html(), /<img class="pcrown" src="a\/mp-big2-0.webp" alt=""><\/div>/);
  }
  const grouped = at(100);
  assert.deepEqual(grouped.grid, [23, 6]);
  assert.deepEqual(grouped.places, places([18, 16, 16]));
  assert.deepEqual(grouped.stones, [...Array(3).fill('small4'), ...Array(47).fill('small4-0'), 'big2-0']);
  assert.deepEqual(at(2).grid, [4, 1]);
  assert.deepEqual(at(2).stones, ['small4', 'big2']);
  assert.deepEqual(at(6).stones, [...Array(5).fill('small4'), 'big2']);
  homes(g, Array.from({ length: 10 }, () => [0, 'wies']));
  assert.deepEqual(at(10).stones, [...Array(9).fill('small4'), 'big2']);
  homes(g, []);
  assert.equal(at(12).town, 1);
  g.s = { ...g.s, tales: [{ kronika: 98 }, {}, {}] };
  assert.deepEqual(at(100).stones.slice(-2), ['small4-0', 'big2-0']);
  g.s.tales[0].kronika++;
  assert.deepEqual(at(100).stones, [...Array(50).fill('small4'), 'big2-0']);
  g.s.tales[0].kronika++;
  assert.deepEqual(at(100).stones, [...Array(50).fill('small4'), 'big2']);
  clean(p);
});
test('631: score gains fill the last crown, losses empty stones, and a hidden score clears the effect', t => {
  const effects = [], fx = OstojaFx;
  globalThis.OstojaFx = {
    can: () => true,
    score: (_, html) => { const effect = { html, stopped: false }; effects.push(effect); return () => { effect.stopped = true; }; },
  };
  t.after(() => { globalThis.OstojaFx = fx; });
  let n = 8, player = 0;
  const game = { s: { target: 10 } };
  const points = OstojaPoints({ G: () => game, R: { points: () => n }, me: () => player, words: { say() {} } });
  points.sync({}, true);
  assert.equal(effects.length, 0, 'loading a score establishes a baseline');
  n = 10;
  points.sync({}, true);
  assert.match(effects[0].html, /class="pcrown" data-score="before" src="a\/mp-big2-0\.webp"/);
  assert.match(effects[0].html, /class="pcrown" data-score="after" src="a\/mp-big2\.webp"/);
  n = 8;
  points.sync({}, true);
  assert.ok(effects[0].stopped, 'only the latest change is shown');
  assert.match(effects[1].html, /data-score="before" src="a\/mp-small4\.webp"/);
  assert.match(effects[1].html, /data-score="after" src="a\/mp-small4-0\.webp"/);
  points.sync({}, false);
  assert.ok(effects[1].stopped);
  player = 1;
  n = 7;
  points.sync({}, true);
  assert.equal(effects.length, 2);
});
test('668: a later winner sees the crown fill and keeps the score at the finish', t => {
  const effects = [], fx = OstojaFx;
  globalThis.OstojaFx = { ...fx, can: () => true, score: (_, html) => { effects.push(html); } };
  t.after(() => { globalThis.OstojaFx = fx; });
  let n = 9;
  const game = { s: { target: 10, won: [{ player: 1, points: 10 }] } };
  const points = OstojaPoints({ G: () => game, R: { points: () => n }, me: () => 0, words: { say() {} } });
  points.sync({}, true);
  game.s.won.push({ player: 0, points: 10 });
  n = 10;
  points.sync({}, true);
  assert.match(effects[0], /class="pcrown" data-score="after" src="a\/mp-big2\.webp"/);
  n = 8;
  points.sync({}, true);
  assert.equal(effects.length, 1);
});

test('668: a visible shared-phone score animates and handover clears it', t => {
  const effects = [], fx = OstojaFx;
  globalThis.OstojaFx = {
    ...fx, can: () => true,
    score: (_, html) => {
      const effect = { html, stopped: false };
      effects.push(effect);
      return () => { effect.stopped = true; };
    },
  };
  t.after(() => { globalThis.OstojaFx = fx; });
  const p = mount(), g = start(p, [{ me: 1 }, { open: 1, local: 1, name: 'Ola' }, { bot: 2 }]);
  homes(g, [[0, 'wies'], [0, 'wies'], [0, 'miasto']]);
  p.draw();
  assert.equal(effects.length, 1);
  g.veil = true;
  p.draw();
  assert.ok(effects[0].stopped);
  p.draw();
  assert.equal(effects.length, 1);
  clean(p);
});
test('from there to my harvest, the statistics and the moves; a game without awards and cards has no rows for them; nothing while the phone goes from hand to hand', () => {
  const p = mount(); Object.assign(p.st.set, { tales: false, awards: false }); const g = start(p); p.DO.sheet('points'); for (const a of ['harvest', 'stats', 'moves']) assert.ok(p.html().includes(`data-a="sheet:${a}"`), a); assert.deepEqual(read(p.html()).rows.map(r => r[0]), ['Wioski', 'Miasta']);
  g.veil = true; assert.doesNotMatch(p.html(), /psum/); g.veil = false; clean(p);
});
test('399: a tap on a player shows what everybody can count, and never the points hidden in cards', () => {
  const p = mount(); Object.assign(p.st.set, { tales: true, awards: true }); const g = start(p, [{ me: 1 }, { bot: 2 }, { bot: 2 }]); homes(g, [[1, 'wies'], [1, 'wies'], [1, 'miasto'], [0, 'wies']]); g.s = { ...g.s, awards: { ...g.s.awards, droga: 1 }, tales: g.s.tales.map((t, i) => i ? { kronika: 3 } : { kronika: 2 }) };
  const w = R.worth(g.s), sum = () => +p.html().match(/<p class="psum"><b>(\d+)/)[1]; p.DO.who('1'); assert.equal(p.st.sheet, 'player'); assert.equal(sum(), 2 * w.wies + w.miasto + w.droga); assert.ok(p.html().includes(g.names[1])); assert.match(p.html(), /Najdłuższa droga/); assert.match(p.html(), /mogą|może mieć ukryte/); assert.doesNotMatch(p.html(), /Kronika/); assert.equal(p.row.hidden, false);
  p.DO.who('0'); assert.equal(sum(), R.points(g.s, 0)); assert.match(p.html(), /Kronika/); g.veil = true; assert.doesNotMatch(p.html(), /Kronika/); g.veil = false; p.DO.who('0'); assert.equal(p.st.sheet, null, 'the same player again closes it'); clean(p);
});
