import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js';
const { make, SIZES, SHAPES, STEP } = OstojaMap, at = m => new Map(m.cells.map(c => [`${c.q},${c.r}`, c])), next = (m, c, a = at(m)) => Object.values(STEP).map(s => a.get(`${c.q + s[0]},${c.r + s[1]}`)).filter(Boolean);
const groups = (m, same) => { const a = at(m), seen = new Set(), out = []; for (const c of m.cells) { if (seen.has(c)) continue; const q = [c]; seen.add(c); for (const x of q) for (const o of next(m, x, a)) if (same(o, c) && !seen.has(o)) { seen.add(o); q.push(o); } out.push(q.length); } return out; };
const every = fn => { for (const size of Object.keys(SIZES)) for (const shape of SHAPES) for (let seed = 1; seed <= 12; seed++) fn({ size, shape, seed }); };
test('every map is one whole piece with the promised number of fields', () => every(o => { const m = make(o); const full = SIZES[o.size].fields; assert.ok(Math.abs(m.cells.length - full) <= full * .07 + .5, `${m.cells.length} of ${full}`); assert.deepEqual(groups(m, () => true), [m.cells.length]); assert.ok(m.cells.every(c => (c.q + c.r) % 2 === 0 && c.q >= 0 && c.r >= 0)); }));
test('the same seed gives the same map', () => assert.deepEqual(make({ seed: 9 }), make({ seed: 9 })));
// The even deal is what a game gets unless it asks for the random one.
const LUMP = { srednia: { glina: 2, gory: 2, las: 3, zboze: 3, owce: 3, pust: 1 }, duza: { glina: 2, gory: 2, las: 3, zboze: 3, owce: 3, pust: 1 }, ogromna: { glina: 3, gory: 3, las: 4, zboze: 4, owce: 4, pust: 2 } }, pips = n => n ? 6 - Math.abs(7 - n) : 0;
const lumps = m => { const a = at(m), seen = new Set(), top = {}; for (const c of m.cells) { if (seen.has(c)) continue; const q = [c]; seen.add(c); for (const x of q) for (const o of next(m, x, a)) if (o.t === c.t && !seen.has(o)) { seen.add(o); q.push(o); } top[c.t] = Math.max(top[c.t] || 0, q.length); } return top; };
// The most that three fields around one crossing give together.
const crossing = m => { const a = at(m), D = Object.values(STEP); let top = 0; for (const c of m.cells) for (let i = 0; i < 6; i++) { const [x, y] = [D[i], D[(i + 1) % 6]].map(d => a.get(`${c.q + d[0]},${c.r + d[1]}`)); if (x && y) top = Math.max(top, pips(c.n) + pips(x.n) + pips(y.n)); } return top; };
test('even deal, the default: no big lumps, above all of clay and hills', () => every(o => { const m = make(o), top = lumps(m); assert.deepEqual(m, make({ ...o, deal: 'rowny' })); for (const [k, n] of Object.entries(top)) assert.ok(n <= LUMP[o.size][k], `${n} × ${k} ${JSON.stringify(o)}`); }));
test('even deal: 6 and 8 never touch, equal numbers never touch, no crossing far above the rest', () => every(o => { const m = make(o), a = at(m); for (const c of m.cells) if (c.n) for (const x of next(m, c, a)) assert.ok(x.n !== c.n && !([6, 8].includes(c.n) && [6, 8].includes(x.n)), `${c.n} beside ${x.n} ${JSON.stringify(o)}`); assert.ok(crossing(m) <= 12, `${crossing(m)} ${JSON.stringify(o)}`); }));
test('even deal: every good gets its fair share of good numbers', () => every(o => { const m = make(o), mean = k => { const l = m.cells.filter(c => c.t === k); return l.reduce((s, c) => s + pips(c.n), 0) / l.length; }, all = ['las', 'gory', 'glina', 'zboze', 'owce'].map(mean); assert.ok(Math.max(...all) - Math.min(...all) < 1, `${all.map(x => x.toFixed(2))} ${JSON.stringify(o)}`); }));
test('even deal: the numbers are one run of the fixed sequence, and along the straight shore they still lie in its order', () => {
  const ORDER = [12, 6, 3, 9, 10, 11, 8, 4, 5, 2, 6, 3, 9, 11, 8, 10, 4, 5], sorted = l => [...l].sort((a, b) => a - b).join(), follows = new Set(ORDER.map((n, i) => `${n},${ORDER[(i + 1) % 18]}`)); let runs = 0, chance = 0, pairs = 0;
  every(o => { const m = make(o), a = at(m), n = m.cells.filter(c => c.n).map(c => c.n); assert.ok(ORDER.some((_, i) => sorted(n.map((_, k) => ORDER[(i + k) % 18])) === sorted(n)), JSON.stringify(o)); for (const c of m.cells) if (c.n && next(m, c, a).length < 6) for (const x of next(m, c, a)) if (x.n && next(m, x, a).length < 6) { pairs++; if (follows.has(`${c.n},${x.n}`) || follows.has(`${x.n},${c.n}`)) runs++; } });
  assert.ok(runs / pairs > .5, `${(runs / pairs).toFixed(2)} of the neighbours on the shore follow each other in the sequence`);
});
test('random deal keeps the same tiles but corrects nothing', () => { let touch = 0; for (let seed = 1; seed < 20; seed++) { const m = make({ seed, deal: 'losowy' }), e = make({ seed, deal: 'rowny' }); const count = x => x.cells.map(c => c.t).sort().join(); assert.equal(count(m), count(e)); touch += m.cells.some(c => [6, 8].includes(c.n) && next(m, c).some(x => [6, 8].includes(x.n))); } assert.ok(touch > 15); });
test('515: number placement changes only tokens, and the old seeded recipes still match', () => {
  const land = m => m.cells.map(({ n, ...cell }) => cell), numbers = m => m.cells.map(c => c.n);
  for (const size of Object.keys(SIZES)) for (const deal of ['rowny', 'losowy']) {
    const set = { size, deal, seed: 493, shape: 'dluga' }, legacy = make(set);
    const original = OstojaMap.numberPlacement(set), other = original === 'spirala' ? 'losowe' : 'spirala';
    const { numbers: choice, ...same } = make({ ...set, numbers: original });
    assert.equal(choice, original);
    assert.deepEqual(same, legacy);
    const changed = make({ ...set, numbers: other });
    assert.deepEqual(changed, make({ ...set, numbers: other }));
    assert.deepEqual(land(changed), land(legacy));
    assert.deepEqual(changed.ports, legacy.ports);
    assert.notDeepEqual(numbers(changed), numbers(legacy));
    assert.ok(changed.cells.every(c => c.t === 'pust' ? c.n === 0 : c.n >= 2 && c.n <= 12 && c.n !== 7));
    if (other === 'losowe') assert.deepEqual(numbers(changed).sort(), numbers(legacy).sort());
    else { const cells = at(changed); assert.ok(changed.cells.every(c => !c.n || next(changed, c, cells).every(o => o.n !== c.n && !([6, 8].includes(c.n) && [6, 8].includes(o.n))))); }
  }
});
test('barren fields have no number, all others do, never a seven', () => every(o => make(o).cells.forEach(c => assert.ok(c.t === 'pust' ? c.n === 0 : c.n >= 2 && c.n <= 12 && c.n !== 7))));
test('few harbours, at open sea, both kinds, no good twice before all five', () => every(o => { const m = make(o), a = at(m), n = m.ports.length, own = m.ports.map(p => p.good).filter(Boolean); assert.ok(n >= 5 && n <= m.cells.length / 6, `${JSON.stringify(o)} ${n}`); for (const p of m.ports) { assert.ok(!a.has(`${p.q + STEP[p.e][0]},${p.r + STEP[p.e][1]}`)); assert.equal(p.rate, p.good ? 2 : 3); } assert.ok(own.length < n && new Set(own).size === Math.min(5, own.length)); }));
test('islands differ: other outline and field count from game to game', () => { for (const size of Object.keys(SIZES)) { const all = Array.from({ length: 20 }, (_, i) => make({ seed: i + 1, size })); assert.ok(new Set(all.map(m => m.cells.length)).size >= 4); assert.equal(new Set(all.map(m => m.cells.map(c => `${c.q},${c.r}`).join())).size, 20); } });
test('every field at the sea has a kind of shore, no inner field has one, all three kinds are used', () => { const used = new Set(); every(o => { const m = make(o), a = at(m); for (const c of m.cells) { assert.equal(!!c.shore, next(m, c, a).length < 6); if (c.shore) used.add(c.shore); } }); assert.deepEqual([...used].sort(), ['klif', 'plaza', 'skarpa']); });
test('no harbour has land right beside it', () => every(o => { const m = make(o), a = at(m), D = Object.keys(STEP); for (const p of m.ports) { const q = p.q + STEP[p.e][0], r = p.r + STEP[p.e][1]; for (const n of [1, 5]) { const s = STEP[D[(D.indexOf(p.e) + n) % 6]]; assert.ok(!a.has(`${q + s[0]},${r + s[1]}`), JSON.stringify([o, p])); } } }));
test('the pictures of the fields: all of them are used, evenly, and never the same side by side where it can be helped', () => {
  const LOOKS = { las: 4, gory: 3, glina: 3, zboze: 2, owce: 10, pust: 4 }, seen = {}; let ground = 0, glades = 0;
  every(o => { const m = make(o), a = at(m), n = {}; for (const c of m.cells) { const first = Number(c.t === 'zboze'); assert.ok(Number.isInteger(c.v) && c.v >= first && c.v < LOOKS[c.t] + first, `${c.t}${c.v}`); ((seen[c.t] ??= {})[c.v] ??= 0); seen[c.t][c.v]++; ((n[c.t] ??= {})[c.v] ??= 0); n[c.t][c.v]++; if (LOOKS[c.t] > 2) for (const x of next(m, c, a)) assert.ok(x.t !== c.t || x.v !== c.v, `${c.t}${c.v} twice ${JSON.stringify(o)}`); if (c.t === 'owce') c.v % 2 ? glades++ : ground++; }
    assert.ok(Math.max(...Object.values(n.owce)) <= Math.ceil(m.cells.filter(c => c.t === 'owce').length / 10) + 1, JSON.stringify([o, n.owce])); });
  for (const [t, n] of Object.entries(LOOKS)) { const l = Object.values(seen[t]), mean = l.reduce((x, y) => x + y) / n; assert.equal(l.length, n, t); for (const x of l) assert.ok(Math.abs(x / mean - 1) < .25, `${t} ${l}`); } assert.ok(Math.abs(glades / ground - 1) < .15, `${glades} glades, ${ground} meadows`);
});
test('every field an island may name has its picture, small and twice as large; an older saved game keeps its fields', async () => {
  const { existsSync } = await import('node:fs'), page = new URL('../design/round10/page/', import.meta.url); await import('../design/round10/page/parts.js'); await import('./test-fixtures/harbour-sizes.js'); const names = new Set(); every(o => { for (const c of make(o).cells) names.add(c.t + c.v); }); assert.ok(names.has('zboze2') && !names.has('zboze3'));
  for (const n of names) { assert.ok(OSTOJA_PARTS[n], n); for (const d of ['parts', 'big']) assert.ok(existsSync(new URL(`${d}/${n}.webp`, page)), `${d}/${n}`); }
  const old = { cells: [0, 1].map(v => ({ t: 'zboze', v })) }; assert.deepEqual(OstojaMap.fresh(old).cells.map(c => c.v), [0, 1]);
});
