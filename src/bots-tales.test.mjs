// The computer players with tale cards and awards.
import test from 'node:test'; import assert from 'node:assert/strict'; import { play } from '../tools/simulate.mjs';
const R = OstojaRules, B = OstojaBots, M = OstojaMoves, same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const main = (level, hand, more = {}, o = {}) => { let s = R.create({ map: OstojaMap.make({ seed: 7 }), players: 3, target: 40, seed: 3, tales: true, awards: true, ...o }); while (s.phase === 'start') s = R.apply(s, B.choose(R.view(s, s.turn), level, true)); return { ...s, phase: 'main', hands: [hand, {}, {}], awards: { droga: null, rycerze: null, porty: null }, ...more }; };
const choose = (s, level) => { const m = B.choose(R.view(s, s.turn), level, true); R.apply(s, m); return m; };      // true: what the level knows, without its slips
// The first `n` paths of the longest line player 0 can lay from where it stands.
const longer = (s, n) => { const b = R.board(s.map); let map = s.map; while (R.longest(map, 0) < n) { const now = R.longest(map, 0), e = M.places(map, 0, 'droga', { g: b.g }).find(x => R.longest(M.build(map, 0, 'droga', x), 0) > now); assert.ok(e); map = M.build(map, 0, 'droga', e); } return { ...s, map }; };

test('every move of every level is legal, from a view without secrets, and the same view gives the same move', () => {
  const kinds = Array.from({ length: 5 }, () => new Set()); for (let i = 0; i < 45; i++) { let k = 0; const levels = Array.from({ length: 2 + i % 5 }, (_, p) => (p + i + Math.floor(i / 5)) % 5); const o = play({ size: ['srednia', 'duza', 'ogromna'][i % 3], shape: OstojaMap.SHAPES[i % 4], levels, tradeRule: i % 2 ? 'tura' : 'wszyscy', seed: 60 + i, extras: true, more: i % 2 ? { thief: true, knights: true } : {}, each: (s, m, v) => {
    assert.ok(v.hands.every((h, p) => p === v.me || h === null) && v.tales.every((t, p) => p === v.me || t === null) && typeof v.deck === 'number' && !('rng' in v)); if (['offer', 'counter', 'discard', 'market'].includes(m.type)) R.apply(s, m); else assert.ok(R.legal(s, m.player).some(x => same(x, m) || m.kind === 'wozy' && x.kind === 'wozy' && same(x.get, m.get)), JSON.stringify(m));
    if (['play', 'buy'].includes(m.type)) kinds[levels[m.player]].add(m.kind || 'buy'); if (++k % 40 === 0) assert.deepEqual(B.choose(JSON.parse(JSON.stringify(v)), levels[m.player]), m); } }); assert.ok(o.winner !== null || o.draw); }
  kinds.forEach((k, level) => assert.ok(k.size >= (level > 1 ? 6 : 4 + level), `level ${level} buys and plays the cards (one bot may miss a rare one in 45 games): ${[...k]}`)); assert.equal(new Set(kinds.slice(2).flatMap(k => [...k])).size, 7, 'normal and better play every kind');
});
test('a card or an award that wins is taken', () => {
  for (const level of [0, 1, 2, 3, 4]) { const s = longer(main(level, { las: 1, glina: 1 }, {}, { target: 4 }), 4), m = choose(s, level); assert.equal(m.kind, 'droga', 'level ' + level); assert.equal(R.apply(s, m).over.winner, 0); }
  for (const level of [2, 3, 4]) { const s0 = main(level, {}, {}, { target: 4 }), s = { ...longer(s0, 3), tales: [{ drogowcy: 1 }, {}, {}] }; let n = R.apply(s, choose(s, level)); assert.equal(n.played, 'drogowcy'); while (!n.over && n.free) n = R.apply(n, choose(n, level)); assert.equal(n.over?.winner, 0, 'level ' + level); }
});
test('two goods, a harvest and the fair are used for what is missing', () => {
  for (const level of [2, 3, 4]) {
    let s = main(level, { gory: 2, zboze: 1 }, { tales: [{ wozy: 1 }, {}, {}] }), m = choose(s, level); assert.deepEqual([m.kind, m.get], ['wozy', { gory: 1, zboze: 1 }]); s = R.apply(s, m); assert.equal(choose(s, level).kind, 'miasto');
    s = main(level, { gory: 3, zboze: 1, las: 2 }, { tales: [{ jarmark: 1 }, {}, {}] }); s = { ...s, map: { ...s.map, ports: [] } }; m = choose(s, level); assert.equal(m.kind, 'jarmark'); s = R.apply(s, m); m = choose(s, level); assert.deepEqual([m.type, m.give, m.get], ['bank', 'las', 'zboze']); assert.equal(choose(R.apply(s, m), level).kind, 'miasto');
  }
});
test('an award in danger is defended', () => {
  for (const level of [2, 3, 4]) { let s = longer(main(level, { las: 2, glina: 3 }), 5); const b = R.board(s.map); let map = s.map; while (R.longest(map, 1) < 5) { const now = R.longest(map, 1), e = M.places(map, 1, 'droga', { g: b.g }).find(x => R.longest(M.build(map, 1, 'droga', x), 1) > now); assert.ok(e); map = M.build(map, 1, 'droga', e); } s = { ...s, map, awards: { ...s.awards, droga: 0 } }; const m = choose(s, level); assert.equal(m.kind, 'droga'); assert.equal(R.longest(R.apply(s, m).map, 0), 6, 'level ' + level); }
});
for (const level of [3, 4]) test(`a move of level ${level} on the biggest map is quick`, () => { let n = 0; const all = [], at = () => process.cpuUsage().user / 1000; let t = at(); play({ size: 'ogromna', levels: Array(4).fill(level), seed: 3, extras: true, each: (s, m, v) => { if (++n % 7 === 0) { t = at(); B.choose({ ...v, map: { ...v.map } }, level); all.push(at() - t); } } }); all.sort((a, b) => a - b); const mean = all.reduce((a, b) => a + b, 0) / all.length; console.log(`processor time a move: mean ${mean.toFixed(1)} ms, 95 of 100 under ${all[Math.floor(all.length * .95)].toFixed(1)} ms, slowest ${all.at(-1).toFixed(1)} ms`); assert.ok(mean < (level > 3 ? 30 : 15)); assert.ok(all[Math.floor(all.length * .95)] < (level > 3 ? 100 : 50)); });
