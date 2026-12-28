// Tale cards and awards: only on when a game is made with `tales` / `awards`.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import './map.js'; import './ui/moves.js'; import './rules.js';
const R = OstojaRules, M = OstojaMoves, GOODS = M.GOODS, KINDS = Object.keys(R.TALES), total = o => Object.values(o).reduce((a, b) => a + b, 0), act = (s, type, player, more) => R.apply(s, { type, player, ...more }), no = (f, why) => assert.throws(f, new RegExp('Illegal move: ' + why));
const create = o => R.create({ map: OstojaMap.make({ seed: 7 }), players: 3, target: 40, seed: 3, tales: true, awards: true, costs: 'ostoja', ...o });      // the costs these tests were written with; the others are in rules.test.mjs and ledger.test.mjs
const begun = o => { let s = create(o); while (s.phase === 'start') s = R.apply(s, R.legal(s, s.turn)[0]); return s; };
const main = (o, more) => ({ ...begun(o), phase: 'main', hands: [{}, {}, {}], awards: { droga: null, rycerze: null, porty: null }, ...more }), holding = (cards, more, o) => main(o, { tales: [cards, {}, {}], ...more });
const events = (s, type) => s.last.filter(e => e.type === type);
const road = (map, team, ids) => { const b = R.board(map); return ids.reduce((m, k) => M.build(m, team, 'droga', b.g.edges.get(k)), map); }, house = (map, team, id, kind = 'wies') => M.build(map, team, kind, R.board(map).g.corners.get(id));
// A line of n paths over the bare island that never touches itself: corners and the edges between them.
function line(map, n, from, not = new Set()) { const b = R.board(map); let found = null; const go = (at, corners, edges) => { if (found) return; if (edges.length === n) { found = { corners, edges }; return; } for (const { edge, to } of b.next.get(at)) if (!corners.includes(to) && !not.has(to) && !b.next.get(to).some(x => x.to !== at && corners.includes(x.to))) go(to, [...corners, to], [...edges, edge]); }; for (const k of from ? [from] : b.next.keys()) { if (!not.has(k)) go(k, [k], []); if (found) return found; } }
const bare = s => ({ ...s, map: { ...s.map, roads: [], houses: [], ports: [] } });

test('options off: state, events and moves are what they were before the cards came', () => {
  const { COST } = OstojaMoves, now = { ...COST }; Object.assign(COST, { wies: { las: 2, glina: 1, zboze: 1 }, miasto: { glina: 2, gory: 2, owce: 1 } });      // the costs of that day
  // A small island written out here, so that a change of src/map.js does not matter. The sum was taken again with round 21 (roll history, goods given away after a seven, three offers, answers);
  // up to the first such discard the states were checked to be those from before, apart from the history.
  // Taken once more for the pause of thief and knights (both are on here) and for `known`: with the old amount to give away after a seven and without the new `on` and `known` the sum was the old one, 95b22a...
  // And with App review 4: a yes no longer trades, one open offer each, up to three goods on the market day, costs and wishes in the state. What each of these does is in rules.test.mjs.
  // And with its second part: trade with everybody after a market day; without that and without the new `clock`, `wished`, `fair` and `undo` the sum was the old one, 6255c7...
  // And with round 56 (offers with a choice): without the new `loose` and `stir` the sum was the old one, ba9cb9..., so it stays.
  // Ten offers a turn and the same one only twice (0.3.0): with nine, any number of times and without the new `same` the sum was the old one, ba9cb9...
  // And with private trades (round 79): without `known`, the new `visible` and what the views leave out now, old and new gave the same sum: the games themselves are the same.
  // Playing on after a win: without the new `places` in `over` the sum stays.
  // Building is now permanent. Omit the old Undo record when comparing the other state, events and moves.
  const cells = []; ['las', 'gory', 'glina', 'zboze', 'owce', 'pust', 'las', 'zboze', 'owce', 'glina', 'gory', 'las', 'zboze', 'owce', 'glina', 'gory', 'las', 'zboze', 'owce'].forEach((t, i) => { const row = [3, 4, 5, 4, 3]; let r = 0, k = i; while (k >= row[r]) k -= row[r++]; cells.push({ q: 2 * k + 5 - row[r], r, t, n: t === 'pust' ? 0 : [6, 5, 9, 4, 3, 8, 10, 11, 12, 2][i % 10] }); });
  const map = { seed: 1, size: 'srednia', cells, ports: [{ q: 2, r: 0, e: 'NW', good: 'las', rate: 2 }, { q: 0, r: 2, e: 'W', good: null, rate: 3 }], roads: [], houses: [] }, h = createHash('md5'); let r = 5; const rnd = n => { r = Math.imul(r, 1103515245) + 12345 | 0; return (r >>> 8) % n; }, old = x => JSON.stringify(x, (key, value) => key === 'undo' ? undefined : value).replaceAll(',"market":true', '').replaceAll(',"loose":false', '').replace(/,"stir":\d+|,"places":\[[\d,]*\]/g, '').replace(/,"scoring":"wlasne","worth":\{[^}]*\}/g, '').replace(/,"crops":.*?(?=,"last":)/g, '');      // without the later switch for the market day, what round 56 added, and the points of each thing (played with the old ones, a town 3), and what the fields gave (PLAN 334)
  for (let g = 0; g < 6; g++) { let s = R.create({ map, players: 2 + g % 3, target: 12, seed: g, tradeRule: g % 2 ? 'tura' : 'wszyscy', thief: true, knights: true, costs: 'ostoja', scoring: 'wlasne', values: { wies: 1, miasto: 3, droga: 2, porty: 2, kronika: 1 } }); for (let i = 0; i < 1500 && !s.over; i++) { const p = R.waiting(s)[0], l = R.legal(s, p), b = l.filter(m => m.type === 'build'); h.update(old([s, l, R.view(s, 0)])); s = R.apply(s, b.length ? b[rnd(b.length)] : l[rnd(l.length)]); } h.update(old(s)); }
  Object.assign(COST, now); assert.equal(h.digest('hex'), '13f321d53a5e062a5d6c62b913a4bff4');
  const s = R.create({ map, players: 2, target: 12 }); for (const k of ['deck', 'tales', 'awards', 'free', 'played', 'bought']) assert.ok(!(k in s) && !(k in R.view(s, 0)), k);
});
test('one option without the other', () => { const a = begun({ awards: false }), b = begun({ tales: false }); assert.ok(a.deck && !('awards' in a)); assert.ok(b.awards && !('deck' in b)); const s = { ...b, phase: 'main', hands: [{ las: 1, zboze: 1, owce: 1 }, {}, {}] }; assert.ok(!R.legal(s, 0).some(m => m.type === 'buy')); no(() => act(s, 'buy', 0), 'not now'); no(() => act(s, 'play', 0, { kind: 'wozy', get: { las: 2 } }), 'not now'); });

test('the deck: right number of each kind, own order for every seed, one card a buy, then empty', () => {
  assert.ok(!create().deck.includes('zaciag'), 'no knights, no card for them'); for (let n = 2; n <= 6; n++) { const s = create({ players: n, knights: true }); for (const k of KINDS) assert.equal(s.deck.filter(x => x === k).length, R.TALES[k].deck[n - 2]); } assert.deepEqual(create().deck, create().deck); assert.notDeepEqual(create().deck, create({ seed: 4 }).deck);
  let s = main({}, { hands: [{ las: 99, zboze: 99, owce: 99 }, {}, {}] }); const deck = s.deck; assert.ok(R.legal(s, 0).some(m => m.type === 'buy')); s = act(s, 'buy', 0); assert.deepEqual(s.hands[0], { las: 98, zboze: 98, owce: 98 }); assert.deepEqual(s.tales[0], { [deck.at(-1)]: 1 }); assert.deepEqual(events(s, 'buy'), [{ player: 0, type: 'buy', kind: deck.at(-1) }]);
  while (s.deck.length) s = act(s, 'buy', 0); assert.equal(total(s.tales[0]), deck.length); no(() => act(s, 'buy', 0), 'no cards left'); assert.ok(!R.legal(s, 0).some(m => m.type === 'buy'));
  no(() => act(main(), 'buy', 0), 'not enough goods'); no(() => act(main({}, { hands: [{}, { las: 1, zboze: 1, owce: 1 }, {}] }), 'buy', 1), 'not now'); no(() => act({ ...s, deck, phase: 'roll' }, 'buy', 0), 'not now');
});
test('not in the turn it was bought, one a turn, an older one of the same kind may be played', () => {
  const rich = { las: 9, zboze: 9, owce: 9 }; let s = main({}, { hands: [rich, {}, {}], deck: ['wozy', 'jarmark', 'jarmark'] }); s = act(s, 'buy', 0); assert.ok(!R.legal(s, 0).some(m => m.type === 'play')); no(() => act(s, 'play', 0, { kind: 'jarmark' }), 'no such card');
  const later = { ...s, bought: {} }, both = act(later, 'buy', 0); assert.deepEqual(both.tales[0], { jarmark: 2 }); const p = act(both, 'play', 0, { kind: 'jarmark' }); assert.deepEqual(p.tales[0], { jarmark: 1 }); no(() => act(p, 'play', 0, { kind: 'jarmark' }), 'one card a turn'); assert.ok(!R.legal(p, 0).some(m => m.type === 'play'));
  const next = act(p, 'end', 0); assert.equal(next.played, null); assert.deepEqual(next.bought, {}); no(() => act(holding({}, { tales: [{}, { wozy: 1 }, {}] }), 'play', 1, { kind: 'wozy', get: { las: 2 } }), 'not now');
});
test('Danina: one of the good from everybody who has it', () => {
  const s = holding({ danina: 1 }, { hands: [{ las: 1 }, { las: 2, owce: 1 }, { owce: 3 }] }), n = act(s, 'play', 0, { kind: 'danina', good: 'owce' }); assert.deepEqual(n.hands, [{ las: 1, owce: 2 }, { las: 2 }, { owce: 2 }]); assert.deepEqual(events(n, 'play'), [{ player: 0, type: 'play', kind: 'danina', good: 'owce', from: [1, 2] }]); assert.deepEqual(n.tales[0], {});
  assert.deepEqual(act(s, 'play', 0, { kind: 'danina', good: 'gory' }).hands, s.hands); no(() => act(s, 'play', 0, { kind: 'danina' }), 'choose a good'); no(() => act({ ...s, hands: [{}, {}, {}] }, 'play', 0, { kind: 'danina', good: 'las' }), 'nobody'); assert.equal(R.legal(s, 0).filter(m => m.kind === 'danina').length, 5);
  const o = act({ ...s, tradeRule: 'wszyscy' }, 'offer', 2, { to: [0], give: { owce: 3 }, get: { las: 1 } }); assert.equal(act(o, 'play', 0, { kind: 'danina', good: 'owce' }).offers.length, 0, 'an offer that cannot be kept goes');
});
test('Zaciag: a free knight at an own house', () => { const off = holding({ zaciag: 1 }); assert.ok(!R.legal(off, 0).some(m => m.kind === 'zaciag')); no(() => act(off, 'play', 0, { kind: 'zaciag', place: M.cornerId(off.map.houses[0], off.map.houses[0].c) }), 'that cannot'); const s = holding({ zaciag: 1 }, {}, { knights: true }), at = R.places(s, 0, 'rycerz')[0].id, n = act(s, 'play', 0, { kind: 'zaciag', place: at }); assert.deepEqual(n.knights, [{ place: at, team: 0 }]); assert.equal(events(n, 'play')[0].place, at); no(() => act(s, 'play', 0, { kind: 'zaciag', place: R.places(s, 1, 'rycerz')[0].id }), 'that cannot'); no(() => act({ ...s, knights: n.knights }, 'play', 0, { kind: 'zaciag', place: at }), 'that cannot'); assert.equal(R.legal(s, 0).filter(m => m.kind === 'zaciag').length, 2); });
test('Drogowcy: the next two paths cost nothing, what is left ends with the turn', () => {
  const s = holding({ drogowcy: 1 }); let n = act(s, 'play', 0, { kind: 'drogowcy' }); assert.equal(n.free, 2); for (const left of [1, 0]) { const m = R.legal(n, 0).find(x => x.kind === 'droga'); n = R.apply(n, m); assert.equal(n.free, left); assert.equal(events(n, 'build')[0].free, true); } assert.ok(!R.legal(n, 0).some(x => x.kind === 'droga')); assert.deepEqual(n.hands[0], {}); assert.equal(n.map.roads.length, s.map.roads.length + 2);
  assert.equal(act(act(s, 'play', 0, { kind: 'drogowcy' }), 'end', 0).free, 0); const pays = act({ ...s, hands: [{ las: 1, gory: 1 }, {}, {}] }, 'build', 0, { kind: 'droga', place: R.places(s, 0, 'droga')[0].id }); assert.deepEqual(pays.hands[0], {}); assert.ok(!('free' in events(pays, 'build')[0]));
});
test('Dwa wozy: any two goods', () => { const s = holding({ wozy: 1 }), w = get => act(s, 'play', 0, { kind: 'wozy', get }); assert.deepEqual(w({ las: 2 }).hands[0], { las: 2 }); assert.deepEqual(w({ las: 1, gory: 1 }).hands[0], { las: 1, gory: 1 }); for (const bad of [{ las: 1 }, { las: 3 }, { zloto: 2 }, {}, undefined, { las: 3, gory: -1 }]) no(() => w(bad), 'choose two'); assert.equal(R.legal(s, 0).filter(m => m.kind === 'wozy').length, 15); });
test('Jarmark: 2 for 1 with the bank, this turn only and only for this player', () => {
  const s = holding({ jarmark: 1 }, { hands: [{ las: 4 }, { las: 4 }, {}] }), b = { ...s, map: { ...s.map, ports: [] } }; assert.equal(R.rate(b, 0, 'las'), 4); const n = act(b, 'play', 0, { kind: 'jarmark' }); assert.equal(R.rate(n, 0, 'las'), 2); assert.equal(R.rate(R.view(n, 1), 0, 'las'), 2); assert.equal(R.rate(n, 1, 'las'), 4); const x = act(act(n, 'bank', 0, { give: 'las', get: 'owce' }), 'bank', 0, { give: 'las', get: 'owce' }); assert.deepEqual(x.hands[0], { owce: 2 }); assert.equal(events(x, 'bank')[0].rate, 2); assert.equal(R.rate(act(n, 'end', 0), 0, 'las'), 4);
});
test('Dozynki: one field beside an own house pays this player again, guarded or not, never the field of the thief', () => {
  const s = holding({ dozynki: 1 }), b = R.board(s.map), [at] = [...b.house].find(([k, h]) => h.team === 0 && b.g.corners.get(k).cells.some(c => c.t !== 'pust')), c = b.g.corners.get(at).cells.find(x => x.t !== 'pust'), cell = R.cellKey(c), base = { ...s, thief: [...b.cell.keys()].find(k => !b.around.get(k).some(x => b.house.has(x))), knights: [{ place: at, team: 0 }] }, own = b.around.get(cell).filter(k => b.house.get(k)?.team === 0).length;
  const n = act(base, 'play', 0, { kind: 'dozynki', cell }); assert.deepEqual(n.hands, [{ [c.t]: own }, {}, {}]); const e = events(n, 'play')[0]; assert.deepEqual(e.got, { [c.t]: own }); assert.deepEqual(e.fields.find(x => x.place === at), { cell, place: at, player: 0, good: c.t, n: 1 });
  const town = { ...base, map: house(base.map, 0, at, 'miasto') }; assert.equal(act(town, 'play', 0, { kind: 'dozynki', cell }).hands[0][c.t], own + 1); no(() => act({ ...base, thief: cell }, 'play', 0, { kind: 'dozynki', cell }), 'that field'); no(() => act(base, 'play', 0, { kind: 'dozynki', cell: base.thief }), 'that field');
});
test('Kronika: a secret point, never played, counts for winning', () => {
  const s = holding({ kronika: 1 }, { hands: [{ las: 1, zboze: 1, owce: 1 }, {}, {}] }); no(() => act(s, 'play', 0, { kind: 'kronika' }), 'this card is not played'); assert.ok(!R.legal(s, 0).some(m => m.type === 'play')); assert.equal(R.points(s, 0), 3); assert.equal(R.points(R.view(s, 0), 0), 3); assert.equal(R.points(R.view(s, 1), 0), 2);
  const n = act({ ...s, target: 4, deck: ['wozy', 'kronika'] }, 'buy', 0); assert.equal(n.over.winner, 0); assert.deepEqual(n.over.points, [4, 2, 2]); assert.deepEqual(n.over.kronika, [2, 0, 0]);
});
test('secrecy: a view shows numbers of cards, not kinds, order or what somebody bought', () => {
  const s = act(main({}, { hands: [{ las: 1, zboze: 1, owce: 1 }, {}, {}], tales: [{ kronika: 1 }, { wozy: 2 }, {}] }), 'buy', 0), v = R.view(s, 1); assert.equal(v.deck, s.deck.length); assert.deepEqual(v.cards, [2, 2, 0]); assert.deepEqual(v.tales, [null, { wozy: 2 }, null]); assert.equal(v.bought, null); assert.equal(events(v, 'buy')[0].kind, null); assert.ok(!('rng' in v)); assert.equal(events(R.view(s, 0), 'buy')[0].kind, s.deck.length && events(s, 'buy')[0].kind); assert.deepEqual(R.view(s, 0).bought, s.bought);
  // Two games that differ only in what is hidden look the same to the others.
  const kinds = [...s.deck].reverse(), t = { ...s, deck: kinds, rng: 5, tales: [{ danina: 2 }, { wozy: 2 }, {}], bought: { danina: 1 }, last: [{ ...s.last[0], kind: 'danina' }] }; assert.deepEqual(R.view(t, 1), v); assert.deepEqual(R.legal(R.view(t, 1), 1), R.legal(t, 1));
});

const award = (s, team, kind, place, more = {}) => act({ ...s, turn: team, hands: s.hands.map(() => ({ las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 })), ...more }, 'build', team, { kind, place });
test('longest road: five in one line, forks do not add up, no path twice, a circle counts whole', () => {
  const s = bare(main()), l = line(s.map, 7), b = R.board(s.map); assert.equal(R.longest(road(s.map, 0, l.edges.slice(0, 4)), 0), 4); assert.equal(R.longest(road(s.map, 0, l.edges), 0), 7); assert.equal(R.longest(road(s.map, 0, l.edges), 1), 0);
  const fork = b.next.get(l.corners[3]).find(x => !l.edges.includes(x.edge)); if (fork) assert.equal(R.longest(road(s.map, 0, [...l.edges, fork.edge]), 0), 7);
  const c = s.map.cells.find(x => R.board(s.map).near.get(R.cellKey(x)).length === 6), ring = Object.keys(M.ENDS).map(e => M.edgeId(c, e)), out = b.next.get(M.cornerId(c, 0)).find(x => !ring.includes(x.edge)).edge; assert.equal(R.longest(road(s.map, 0, ring), 0), 6); assert.equal(R.longest(road(s.map, 0, [...ring, out]), 0), 7);
  assert.equal(R.longest(house(road(s.map, 0, l.edges), 1, l.corners[3]), 0), 4, 'a house of somebody else breaks it'); assert.equal(R.longest(house(road(s.map, 0, l.edges), 0, l.corners[3]), 0), 7, 'an own house does not'); assert.equal(R.longest(house(road(s.map, 0, l.edges), 1, l.corners[0]), 0), 7, 'nor one at the end');
});
test('longest road against trying everything out, on random nets', () => {
  let r = 9; const rnd = n => { r = Math.imul(r, 1103515245) + 12345 | 0; return (r >>> 8) % n; }, map0 = bare(main()).map, b = R.board(map0), ids = [...b.g.edges.keys()];
  for (let i = 0; i < 150; i++) {
    let map = map0; const start = b.g.edges.get(ids[rnd(ids.length)]), mine = new Set([start.id]); while (mine.size < 4 + i % 14) { const all = [...mine].flatMap(k => { const e = b.g.edges.get(k); return [e.a, e.b].flatMap(c => b.next.get(c).map(x => x.edge)); }).filter(k => !mine.has(k)); mine.add(all[rnd(all.length)]); } map = road(map, 0, [...mine]); const walls = new Set(); for (let k = 0; k < i % 3; k++) { const e = b.g.edges.get([...mine][rnd(mine.size)]); if (b.next.get(e.a).every(x => !walls.has(x.to))) { walls.add(e.a); } } for (const k of walls) map = house(map, 1, k);
    let best = 0; const walk = (at, used) => { best = Math.max(best, used.size); if (used.size && walls.has(at)) return; for (const { edge, to } of b.next.get(at)) if (mine.has(edge) && !used.has(edge)) walk(to, new Set([...used, edge])); }; for (const k of b.next.keys()) walk(k, new Set()); assert.equal(R.longest(map, 0), best, 'net ' + i);
  }
});
test('longest road: gained, kept in a tie, taken by strictly more', () => {
  const s0 = bare(main()), l = line(s0.map, 6), m = line(s0.map, 7, null, new Set(l.corners)); let s = { ...s0, map: road(road(s0.map, 0, l.edges.slice(0, 4)), 1, m.edges.slice(0, 4)) };
  s = award(s, 0, 'droga', l.edges[4]); assert.equal(s.awards.droga, 0); assert.deepEqual(events(s, 'award'), [{ type: 'award', award: 'droga', player: 0, from: null, value: 5 }]); assert.equal(R.points(s, 0), 2); assert.equal(R.points(R.view(s, 1), 0), 2); assert.equal(s.gained, s.round);
  s = award(s, 1, 'droga', m.edges[4]); assert.equal(s.awards.droga, 0, 'a tie changes nothing'); assert.equal(events(s, 'award').length, 0); s = award(s, 1, 'droga', m.edges[5]); assert.deepEqual(events(s, 'award')[0], { type: 'award', award: 'droga', player: 1, from: 0, value: 6 }); assert.equal(R.points(s, 0), 0);
});
test('a broken road: lost to nobody, to a tie of others, or to the one alone in front', () => {
  const s0 = bare(main()), a = line(s0.map, 6), b = line(s0.map, 5, null, new Set(a.corners)), c = line(s0.map, 5, null, new Set([...a.corners, ...b.corners])), way = k => R.board(s0.map).next.get(k).find(x => !a.edges.includes(x.edge)), cut = a.corners.slice(2, 5).find(way);
  const go = others => { let map = road(s0.map, 0, a.edges); others.forEach((l, i) => { map = road(map, 1 + i, l.edges); }); map = road(map, 1, [way(cut).edge]); return award({ ...s0, map, awards: { ...s0.awards, droga: 0 } }, 1, 'wies', cut); };
  let n = go([]); assert.equal(R.longest(n.map, 0), Math.max(a.corners.indexOf(cut), 6 - a.corners.indexOf(cut))); assert.equal(n.awards.droga, null); assert.deepEqual(events(n, 'award')[0], { type: 'award', award: 'droga', player: null, from: 0, value: null });
  n = go([b]); assert.equal(n.awards.droga, 1); n = go([b, c]); assert.equal(n.awards.droga, null, 'two others level');
  assert.equal(R.awards({ droga: null }, n.map, [], 3).droga, null, 'and it stays there'); const more = R.places({ ...n, turn: 2 }, 2, 'droga').find(e => R.longest(M.build(n.map, 2, 'droga', e), 2) === 6); if (more) assert.equal(award(n, 2, 'droga', more.id).awards.droga, 2, 'until one is alone in front');
});
test('most knights: three, by building or by Zaciag, kept in a tie, moves with strictly more', () => {
  const s0 = main({ knights: true }), b = R.board(s0.map), spots = [...b.g.corners.keys()].filter(k => !b.house.has(k)), free = []; for (const k of spots) if (b.next.get(k).every(x => !b.house.has(x.to) && !free.includes(x.to))) free.push(k); let map = s0.map; free.slice(0, 4).forEach((k, i) => { map = house(map, i % 2, k); }); const own = p => [...R.board(map).house].filter(([, h]) => h.team === p).map(([k]) => k), kn = (p, n) => own(p).slice(0, n).map(place => ({ place, team: p }));
  let s = award({ ...s0, map, knights: kn(0, 2) }, 0, 'rycerz', own(0)[2]); assert.equal(s.awards.rycerze, 0); assert.equal(events(s, 'award')[0].value, 3); assert.equal(act({ ...s0, map, knights: kn(0, 2), tales: [{ zaciag: 1 }, {}, {}] }, 'play', 0, { kind: 'zaciag', place: own(0)[2] }).awards.rycerze, 0);
  s = award({ ...s, knights: [...s.knights, ...kn(1, 2)] }, 1, 'rycerz', own(1)[2]); assert.equal(s.awards.rycerze, 0); s = award(s, 1, 'rycerz', own(1)[3]); assert.equal(s.awards.rycerze, 1); assert.equal(events(s, 'award')[0].from, 0);
});
test('most harbours: two, kept in a tie', () => {
  const s0 = main(), map0 = { ...s0.map, roads: [], houses: [] }, ends = map0.ports.map(p => M.ENDS[p.e].map(i => M.cornerId(p, i))); const at = i => ends[i][0], b = R.board(map0), way = k => b.next.get(k)[0].edge; let map = house(house(map0, 0, at(0)), 1, at(2)); map = road(road(map, 0, [way(at(1))]), 1, [way(at(3))]);
  let s = award({ ...s0, map }, 0, 'wies', at(1)); assert.equal(s.awards.porty, 0); assert.equal(events(s, 'award')[0].value, 2); s = award(s, 1, 'wies', at(3)); assert.equal(s.awards.porty, 0); s = award({ ...s, map: road(s.map, 1, [way(at(4))]) }, 1, 'wies', at(4)); assert.equal(s.awards.porty, 1);
});
test('awards win games: at once in the own turn, at the start of the own turn when it came in between', () => {
  const s0 = bare(main({}, { target: 2 })), l = line(s0.map, 5), s = award({ ...s0, map: road(s0.map, 0, l.edges.slice(0, 4)) }, 0, 'droga', l.edges[4]); assert.equal(s.over.reason, 'cel'); assert.equal(s.over.winner, 0); assert.deepEqual(s.over.points, [2, 0, 0]);
  const t = act({ ...s0, awards: { ...s0.awards, droga: 1 } }, 'end', 0); assert.equal(t.over.winner, 1); assert.equal(act({ ...s0, awards: { ...s0.awards, droga: 2 } }, 'end', 0).over, null);
});
test('a game is not called off while cards or awards could still win it', () => {
  const s = begun(), top = Math.max(...[0, 1, 2].map(p => R.outlook(s, p))), rich = { hands: [{ las: 9, gory: 9 }, {}, {}], phase: 'main' }, go = more => R.apply({ ...s, ...rich, ...more }, { type: 'build', player: 0, kind: 'droga', place: R.places(s, 0, 'droga')[0].id }).over; const { deck, tales, bought, played, free, awards, ...old } = s;
  assert.equal(R.apply({ ...old, ...rich, target: top + 5 }, { type: 'build', player: 0, kind: 'droga', place: R.places(s, 0, 'droga')[0].id }).over.reason, 'zasieg'); assert.equal(go({ target: top + 5 }), null); assert.equal(go({ target: top + 40 }).reason, 'zasieg');
});
test('harvest events say which field gave what to whom', () => {
  let seen = 0; const s0 = begun({ map: OstojaMap.make({ seed: 8 }) }); for (let i = 1; i < 200; i++) { const s = act({ ...s0, rng: i * 7919 }, 'roll', 0), e = events(s, 'harvest')[0], got = [{}, {}, {}]; for (const f of e.fields) { seen++; got[f.player][f.good] = (got[f.player][f.good] || 0) + f.n; assert.notEqual(f.cell, s.thief); assert.equal(R.board(s.map).cell.get(f.cell).n, s.dice[0] + s.dice[1]); assert.equal(R.board(s.map).house.get(f.place).team, f.player); } assert.deepEqual(got, e.got); } assert.ok(seen > 10);
});
