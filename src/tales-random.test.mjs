// 300 random games with tale cards and awards, in a file of its own so that it runs beside the other tests.
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js';
const R = OstojaRules, GOODS = OstojaMoves.GOODS, events = (s, type) => s.last.filter(e => e.type === type), freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
test('300 random games with cards and awards: always an end, never an illegal state', () => {
  const ends = {}, played = {}; let r = 1, moved = 0; const rnd = n => { r = Math.imul(r, 1103515245) + 12345 | 0; return (r >>> 8) % n; };
  for (let i = 0; i < 300; i++) {
    const n = 2 + i % 5; let k = 0, s = R.create({ tales: true, awards: true, map: OstojaMap.make({ seed: i, size: i % 20 ? 'srednia' : 'ogromna', shape: OstojaMap.SHAPES[i % 4] }), players: n, seed: i, target: i % 15 ? 12 : 45, tradeRule: i % 2 ? 'tura' : 'wszyscy', thief: i % 3 > 0, knights: i % 4 > 1 });
    while (!s.over) {
      if (++k > 60000) assert.fail('game ' + i + ' does not end'); const who = rnd(4) ? R.waiting(s)[0] : rnd(n), l = R.legal(s, who); if (!l.length) { assert.ok(who !== R.waiting(s)[0]); continue; }
      const kinds = [...new Set(l.filter(m => ['build', 'play', 'buy'].includes(m.type)).map(m => m.type + m.kind))], b = kinds.length ? l.filter(m => m.type + m.kind === kinds[rnd(kinds.length)]) : [], some = b.length ? b : l, end = l.find(m => m.type === 'end' || m.type === 'refuse'), m = b.length && rnd(3) ? b[rnd(b.length)] : end && rnd(3) ? end : some[rnd(some.length)];
      if (k % 400 === 0) { const text = JSON.stringify(s); R.apply(freeze(s), m); assert.equal(JSON.stringify(s), text); assert.deepEqual(R.apply(JSON.parse(text), m), R.apply(s, m)); for (const x of l) R.apply(s, x); assert.deepEqual(R.legal(R.view(s, who), who), l, 'a view is enough to know the moves'); }
      s = R.apply(s, m); if (m.type === 'play') played[m.kind] = (played[m.kind] || 0) + 1; moved += events(s, 'award').length; assert.ok(s.hands.every(h => Object.entries(h).every(([g, x]) => GOODS.includes(g) && Number.isInteger(x) && x > 0))); assert.ok(s.tales.every(t => Object.values(t).every(x => x > 0))); assert.ok(s.free >= 0 && s.free <= 2); assert.equal(new Set(s.knights.map(x => x.place)).size, s.knights.length); if (!s.on.knights) assert.ok(!s.knights.length && s.awards.rycerze === null && !s.tales.some(t => t.zaciag)); if (!s.on.thief) assert.ok(s.thief === null && s.phase !== 'thief');
      if (['build', 'play'].includes(m.type)) { const seen = R.awards(s.awards, s.map, s.knights, n); assert.deepEqual(seen, s.awards); for (const [a, p] of Object.entries(s.awards)) if (p !== null) for (let q = 0; q < n; q++) assert.ok(R.tally[a](s.map, s.knights, p) >= Math.max(R.AWARDS[a].least, R.tally[a](s.map, s.knights, q))); }
    }
    ends[s.over.reason] = (ends[s.over.reason] || 0) + 1; assert.deepEqual(s.over.points, s.hands.map((_, p) => R.points(s, p))); if (s.over.reason === 'cel') assert.ok(s.over.points[s.over.winner] >= s.target); else assert.ok(s.over.points.every((x, p) => x < s.target || p !== s.turn));
  }
  console.log('ends:', ends, 'played:', played, 'awards moved:', moved); assert.equal(Object.keys(played).length, 6); assert.ok(ends.cel > 100);
});
