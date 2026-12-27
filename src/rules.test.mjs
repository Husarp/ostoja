import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js';
const R = OstojaRules, M = OstojaMoves, GOODS = M.GOODS, RICH = { las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 }, total = h => Object.values(h).reduce((a, b) => a + b, 0);
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const create = (o = {}) => R.create({ map: OstojaMap.make({ seed: 5 }), players: 3, target: 20, seed: 3, ...o });
const begun = (o = {}) => { let s = create(o); while (s.phase === 'start') { const l = R.legal(s, s.turn); s = R.apply(s, l[Math.floor(l.length * .37)]); } return s; };      // after both villages of everyone
const main = (o = {}, hands = null) => { const s = begun(o); return freeze({ ...s, phase: 'main', hands: hands || s.hands }); };
const roll = (s, want) => { for (let rng = 1; rng < 5000; rng++) { const n = R.apply({ ...s, rng }, { type: 'roll', player: s.turn }); if (want(n.dice)) return n; } throw new Error('no such roll'); };
const act = (s, type, player, more) => R.apply(s, { type, player, ...more }), illegal = (s, type, player, more, why) => assert.throws(() => act(s, type, player, more), why || /Illegal move/);
const pickOf = (l, rnd) => l[rnd(l.length)];
const corner = (s, i = 0, team = 0) => { const h = s.map.houses.filter(x => x.team === team)[i]; return M.cornerId(h, h.c); };

test('start: two villages with a path each, in snake order; the second one pays its fields', () => {
  let s = create(); const order = [];
  while (s.phase === 'start') { const p = s.turn, kind = R.legal(s, p)[0].kind, before = total(s.hands[p]), m = R.legal(s, p)[7 % R.legal(s, p).length]; order.push(p + kind); for (let q = 0; q < 3; q++) if (q !== p) assert.equal(R.legal(s, q).length, 0); const step = s.start.step; s = R.apply(s, m);
    if (kind === 'wies') { const paid = R.board(s.map).g.corners.get(m.place).cells.filter(c => c.t !== 'pust').length; assert.equal(total(s.hands[p]) - before, step >= 3 ? paid : 0); }
    else { const e = R.board(s.map).g.edges.get(m.place), h = s.map.houses.at(-1), id = M.cornerId(h, h.c); assert.ok(e.a === id || e.b === id, 'the path starts at the village just placed'); } }
  assert.deepEqual(order, [0, 1, 2, 2, 1, 0].flatMap(p => [p + 'wies', p + 'droga'])); assert.equal(s.phase, 'roll'); assert.equal(s.turn, 0); assert.equal(s.map.houses.length, 6); assert.equal(s.map.roads.length, 6);
});
test('roll and harvest: the fields with the number pay, the field with the thief does not', () => {
  const s = begun(), b = R.board(s.map), h = s.map.houses.find(x => b.g.corners.get(M.cornerId(x, x.c)).cells.some(c => c.n && c.n !== 7 && c.n % 2)), f = b.g.corners.get(M.cornerId(h, h.c)).cells.find(c => c.n % 2 && c.n !== 7), empty = s.map.cells.find(c => c.t === 'pust');
  const free = roll({ ...s, thief: R.cellKey(empty) }, d => d[0] + d[1] === f.n), held = roll({ ...s, thief: R.cellKey(f) }, d => d[0] + d[1] === f.n), want = M.harvest(s.map, f.n, 3);
  want.forEach((got, p) => { for (const k of GOODS) assert.equal((free.hands[p][k] || 0) - (s.hands[p][k] || 0), got[k] || 0); });
  assert.ok((held.hands[h.team][f.t] || 0) < (free.hands[h.team][f.t] || 0)); assert.equal(free.phase, 'main'); illegal(free, 'roll', 0); illegal(s, 'roll', 1); illegal(s, 'end', 0);
});
test('seven is market day: everyone may swap one good for another, in any order', () => {
  let s = roll({ ...begun(), hands: [{ las: 4, zboze: 1 }, { gory: 1 }, {}] }, d => d[0] + d[1] === 7); assert.equal(s.phase, 'market'); assert.equal(R.SWAPS, 1); assert.deepEqual(s.pending, [0, 1], 'nothing to swap without goods'); illegal(s, 'end', 0);
  for (const [give, get] of [[{ gory: 1 }, { gory: 1 }], [{ las: 1 }, { las: 1 }], [{ las: 2 }, { owce: 1 }], [{ las: 1 }, { owce: 2 }], [{ las: 2 }, { owce: 2 }], [{ las: 1, zboze: 1 }, { owce: 2 }], [{ las: 1, zboze: 1 }, { las: 1, owce: 1 }], [{ las: 1 }, null], [null, { las: 1 }], [{ zboze: 2 }, { owce: 2 }], ['las', 'owce'], [{ las: 1.5 }, { owce: 1.5 }], [{ any: 1 }, { owce: 1 }]]) illegal(s, 'market', 0, { give, get });
  s = act(s, 'market', 1, { give: { gory: 1 }, get: { owce: 1 } }); assert.deepEqual(s.hands[1], { owce: 1 }); assert.deepEqual(s.last, [{ player: 1, type: 'market', give: { gory: 1 }, get: { owce: 1 } }]); illegal(s, 'market', 1, { give: null, get: null });
  assert.equal(act(s, 'market', 0, { give: null, get: null }).phase, 'main'); s = act(s, 'market', 0, { give: { las: 1 }, get: { gory: 1 } }); assert.deepEqual(s.hands[0], { las: 3, zboze: 1, gory: 1 }); assert.equal(s.phase, 'main');
});
test('a double wakes the thief: one or two fields, and one good from a neighbour', () => {
  const s0 = begun({ thief: true }), at = corner(s0, 0, 1), field = R.cellKey(R.board(s0.map).g.corners.get(at).cells[0]), from = R.board(s0.map).near.get(field).find(k => !R.victims(s0, k, 0).length) || R.board(s0.map).near.get(field)[0];
  const s = roll({ ...s0, thief: from, hands: [{}, { owce: 40 }, {}] }, d => d[0] === d[1]); assert.equal(s.phase, 'thief'); assert.deepEqual(R.waiting(s), [0]); illegal(s, 'end', 0);
  const b = R.board(s.map), reach = R.thiefReach(s); assert.ok(!reach.includes(from)); for (const k of reach) assert.ok(b.near.get(from).includes(k) || b.near.get(from).some(x => b.near.get(x).includes(k)));
  illegal(s, 'thief', 0, { cell: field, from: null }); illegal(s, 'thief', 0, { cell: field, from: 0 }); illegal(s, 'thief', 0, { cell: from, from: null }); const far = s.map.cells.map(R.cellKey).find(k => k !== from && !reach.includes(k)); illegal(s, 'thief', 0, { cell: far, from: null });
  const n = act(s, 'thief', 0, { cell: field, from: 1 }); assert.equal(n.thief, field); assert.equal(total(n.hands[0]) + total(n.hands[1]), total(s.hands[0]) + total(s.hands[1])); assert.equal(total(n.hands[0]), total(s.hands[0]) + 1); assert.equal(n.phase, 'main');
  assert.ok(R.view(n, 0).last.at(-1).good); assert.ok(R.view(n, 1).last.at(-1).good); assert.equal(R.view(n, 2).last.at(-1).good, null);
});
test('a knight stands at an own village or town and keeps the thief out of the fields around', () => {
  const s = main({ thief: true, knights: true }, [RICH, {}, {}]), at = corner(s), b = R.board(s.map), fields = b.g.corners.get(at).cells.map(R.cellKey); illegal(s, 'build', 0, { kind: 'rycerz', place: corner(s, 0, 1) });
  const n = act(s, 'build', 0, { kind: 'rycerz', place: at }); assert.deepEqual(n.hands[0], { las: 9, gory: 8, glina: 9, zboze: 8, owce: 7 }); illegal(n, 'build', 0, { kind: 'rycerz', place: at }); assert.equal(M.points(n.map, 0), 2);
  for (const k of b.near.get(fields[0])) for (const f of fields) assert.ok(!R.thiefReach({ ...n, thief: k }).includes(f));
  const all = { ...n, phase: 'thief', knights: [...b.g.corners.keys()].map(place => ({ place, team: 0 })) }; assert.deepEqual(R.legal(all, 0), [{ type: 'thief', player: 0, cell: all.thief, from: null }]); assert.equal(R.apply(all, R.legal(all, 0)[0]).thief, all.thief);
});
test('two days, a sunset and a night; at night the thief moves one field by itself', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 8].map(R.daytime), ['dzien', 'dzien', 'zachod', 'noc', 'dzien', 'noc']);
  let s = main({ thief: true }); const moved = []; for (let i = 0; i < 24; i++) { const before = s.thief; s = { ...act({ ...s, phase: 'main' }, 'end', s.turn), pending: [] }; if (s.thief !== before) { moved.push(s.round); assert.ok(R.board(s.map).near.get(before).includes(s.thief)); } } assert.equal(s.round, 9); assert.deepEqual(moved, [4, 8]);
});
test('building: costs, places, only on your own turn', () => {
  const s = main({}, [RICH, RICH, { las: 1 }]), road = R.places(s, 0, 'droga')[0]; illegal(s, 'build', 1, { kind: 'droga', place: R.places(s, 1, 'droga')[0].id }); illegal(s, 'build', 0, { kind: 'wies', place: corner(s) }); illegal(s, 'build', 0, { kind: 'zamek', place: corner(s) }); illegal({ ...s, turn: 2 }, 'build', 2, { kind: 'droga', place: R.places(s, 2, 'droga')[0].id }, /not enough/);
  let n = act(s, 'build', 0, { kind: 'droga', place: road.id }); assert.deepEqual(n.hands[0], { ...RICH, las: 8, glina: 8 }); n = act(n, 'build', 0, { kind: 'miasto', place: corner(n) }); assert.equal(M.points(n.map, 0), 3); assert.deepEqual([n.hands[0].gory, n.hands[0].zboze], [6, 7]);
  assert.equal(n.map.houses.length, 6); assert.equal(s.map.houses.filter(h => h.kind === 'miasto').length, 0, 'the old state stays');
});
test('bank 4 for 1, harbours 3 for 1 and 2 for 1', () => {
  const s = main({}, [{ las: 4 }, {}, {}]), inland = { ...s, map: { ...s.map, ports: [] } }, port = rate => ({ ...s, map: { ...s.map, ports: [{ q: s.map.houses.find(h => h.team === 0).q, r: s.map.houses.find(h => h.team === 0).r, e: Object.keys(M.ENDS).find(e => M.ENDS[e].includes(s.map.houses.find(h => h.team === 0).c)), good: rate === 2 ? 'las' : null, rate }] } });
  assert.deepEqual(act(inland, 'bank', 0, { give: 'las', get: 'owce' }).hands[0], { owce: 1 }); assert.deepEqual(act(port(3), 'bank', 0, { give: 'las', get: 'owce' }).hands[0], { las: 1, owce: 1 }); assert.deepEqual(act(port(2), 'bank', 0, { give: 'las', get: 'owce' }).hands[0], { las: 2, owce: 1 });
  illegal({ ...inland, hands: [{ las: 3 }, {}, {}] }, 'bank', 0, { give: 'las', get: 'owce' }); illegal(inland, 'bank', 1, { give: 'las', get: 'owce' });
});
const GIVE = { give: { las: 1 }, get: { owce: 2 } }, hands = [{ las: 2 }, { owce: 3 }, { owce: 1, gory: 2 }];
test('trade: saying yes is only an answer; the one who offers takes one of them, or none', () => {
  const s = main({}, hands), o = act(s, 'offer', 0, { to: [1, 2], ...GIVE }), id = o.offers[0].id; assert.deepEqual(R.waiting(o), [1, 2, 0]); illegal(o, 'accept', 2, { offer: id }, /not enough/); illegal(o, 'accept', 0, { offer: id });
  const yes = act(o, 'accept', 1, { offer: id }); assert.deepEqual(yes.hands, s.hands, 'nothing changes hands yet'); assert.deepEqual(yes.offers[0].answers, { 1: { give: { owce: 2 }, get: { las: 1 }, yes: true } }); assert.deepEqual(yes.last, [{ player: 1, type: 'accept', offer: id, from: 0 }]); illegal(yes, 'accept', 1, { offer: id });
  assert.equal(act(yes, 'end', 0).offers.length, 0, 'the owner may leave it'); assert.deepEqual(act(yes, 'end', 0).hands, s.hands); const back = act(yes, 'refuse', 1, { offer: id }); assert.equal(back.offers[0].answers[1], 'nie', 'a yes can be taken back'); illegal(back, 'take', 0, { offer: id, from: 1 }, /no longer possible/); assert.ok(R.legal(yes, 1).some(m => m.type === 'refuse') && !R.legal(back, 1).some(m => m.type === 'refuse'));
  const n = act(yes, 'take', 0, { offer: id, from: 1 }); assert.deepEqual(n.hands, [{ las: 1, owce: 2 }, { las: 1, owce: 1 }, hands[2]]); assert.equal(n.offers.length, 0); assert.deepEqual(n.last, [{ player: 0, type: 'take', offer: id, from: 1, give: { owce: 2 }, get: { las: 1 } }]); illegal(n, 'take', 0, { offer: id, from: 1 });
  // Everybody agrees: the owner chooses with whom.
  const all = main({}, [{ las: 2 }, { owce: 3 }, { owce: 2 }]), both = act(act(act(all, 'offer', 0, { to: [1, 2], ...GIVE }), 'accept', 1, { offer: 1 }), 'accept', 2, { offer: 1 }); assert.deepEqual(R.legal(both, 0).filter(m => m.type === 'take').map(m => m.from), [1, 2]); assert.deepEqual(act(both, 'take', 0, { offer: 1, from: 2 }).hands, [{ las: 1, owce: 2 }, { owce: 3 }, { las: 1 }]);
  for (const bad of [{ give: {}, get: { owce: 1 } }, { give: { las: 1 }, get: {} }, { give: { las: 1 }, get: { las: 1 } }, { give: { las: 3 }, get: { owce: 1 } }, { give: { las: -1 }, get: { owce: 1 } }, { give: { las: .5 }, get: { owce: 1 } }, { give: { zloto: 1 }, get: { owce: 1 } }]) illegal(s, 'offer', 0, { to: [1], ...bad }); illegal(s, 'offer', 0, { to: [0], ...GIVE }); illegal(s, 'offer', 0, { to: [], ...GIVE });
});
test('trade: several goods of several kinds on both sides', () => {
  const s = main({}, [{ las: 3, gory: 1 }, { owce: 4, zboze: 1, glina: 2 }, {}]), o = act(s, 'offer', 0, { to: [1], give: { las: 2, gory: 1 }, get: { owce: 3, zboze: 1 } }); assert.deepEqual(act(act(o, 'accept', 1, { offer: 1 }), 'take', 0, { offer: 1, from: 1 }).hands, [{ las: 1, owce: 3, zboze: 1 }, { las: 2, gory: 1, owce: 1, glina: 2 }, {}]);
  assert.deepEqual(act(act(o, 'counter', 1, { offer: 1, give: { owce: 1, glina: 2 }, get: { las: 3 } }), 'take', 0, { offer: 1, from: 1 }).hands, [{ gory: 1, owce: 1, glina: 2 }, { las: 3, owce: 3, zboze: 1 }, {}]);
});
test('trade: refuse, answer with other goods, cancel, end of turn', () => {
  const s = act(main({}, hands), 'offer', 0, { to: [1, 2], ...GIVE }), id = s.offers[0].id, no = act(s, 'refuse', 1, { offer: id }); assert.equal(no.offers[0].answers[1], 'nie'); illegal(no, 'accept', 1, { offer: id }); illegal(no, 'counter', 1, { offer: id, give: { owce: 1 }, get: { las: 1 } });
  const both = act(no, 'refuse', 2, { offer: id }); assert.equal(both.offers.length, 1, 'stays open until it is taken back'); assert.deepEqual(R.waiting(both), [0]);
  const c = act(s, 'counter', 1, { offer: id, give: { owce: 1 }, get: { las: 1 } }); assert.deepEqual(c.offers, [{ ...s.offers[0], answers: { 1: { give: { owce: 1 }, get: { las: 1 } } } }], 'an answer is no new offer'); assert.deepEqual(c.made, s.made); assert.deepEqual(c.hands, s.hands); assert.deepEqual(c.last, [{ player: 1, type: 'counter', offer: id, from: 0 }]);
  illegal(s, 'cancel', 1, { offer: id }); assert.equal(act(s, 'cancel', 0, { offer: id }).offers.length, 0); assert.equal(act(c, 'end', 0).offers.length, 0);
  const spent = act(main({}, [{ las: 1, glina: 1 }, { owce: 3 }, {}]), 'offer', 0, { to: [1], ...GIVE }); assert.equal(act(spent, 'build', 0, { kind: 'droga', place: R.places(spent, 0, 'droga')[0].id }).offers.length, 0, 'an offer goes once its goods are gone');
});
test('one open offer for each player: a new one takes the place of the one before; ten a turn, the same one twice', () => {
  let s = main({}, hands); const offer = (x, more = GIVE) => act(x, 'offer', 0, { to: [1, 2], ...more }), mine = x => R.legal(x, 0).some(m => m.type === 'offer'); assert.equal(R.OFFERS, 10);
  const first = act(act(offer(s), 'refuse', 1, { offer: 1 }), 'counter', 2, { offer: 1, give: { gory: 1 }, get: { las: 1 } }), second = offer(first, { give: { las: 2 }, get: { owce: 2 } }); assert.deepEqual(second.offers, [{ id: 2, from: 0, to: [1, 2], give: { las: 2 }, get: { owce: 2 }, answers: {} }], 'nobody has answered the new one yet'); illegal(second, 'take', 0, { offer: 1, from: 2 }, /no such offer/);
  assert.deepEqual(act(second, 'offer', 1, { to: [0], give: { owce: 1 }, get: { gory: 1 } }).offers.map(o => o.from), [0, 1], 'the offers of others stay');
  const twice = offer(offer(s)); assert.ok(R.again(twice, 0, GIVE.give, GIVE.get) && R.again(R.view(twice, 0), 0, GIVE.give, GIVE.get)); illegal(twice, 'offer', 0, { to: [1], ...GIVE }, /the same offer again/); illegal(offer(offer(s, { give: { las: 1 }, get: [{ owce: 1 }, { gory: 1 }] }), { give: { las: 1 }, get: [{ gory: 1 }, { owce: 1 }] }), 'offer', 0, { to: [2], give: { las: 1 }, get: [{ owce: 1 }, { gory: 1 }] }, /the same offer again/); assert.ok(!R.again(twice, 1, GIVE.give, GIVE.get), 'others may ask the same'); assert.ok(!act(twice, 'end', 0).same, 'a new turn, a new start'); let n = main({}, [{ las: 1 }, { gory: 1 }, {}]); for (let i = 0; i < 2; i++) n = act(n, 'offer', 0, { to: [1], give: { las: 1 }, get: { gory: 1 } }); assert.ok(!R.legal(n, 0).some(m => m.type === 'offer' && m.get.gory && m.give.las), 'not proposed to the bots either');
  for (let i = 0; i < 10; i++) { assert.ok(mine(s)); s = offer(s, { give: { las: 1 }, get: { owce: 1 + (i >> 1) } }); assert.equal(s.offers.length, 1); } assert.ok(!mine(s)); illegal(s, 'offer', 0, { to: [1], ...GIVE }, /too many offers this turn/); assert.equal(act(s, 'end', 0).made[0], 0);
});
test('"for so many of anything", up to seven: answered only with goods of your own choice', () => {
  const s = main({}, [{ gory: 2 }, { owce: 2, las: 1, gory: 1 }, { zboze: 1 }]), ask = (any, give = { gory: 1 }) => act(s, 'offer', 0, { to: [1, 2], give, get: { any } }); assert.equal(R.ANY, 7); assert.deepEqual(ask(7).offers[0].get, { any: 7 });
  for (const bad of [{ give: { gory: 1 }, get: { any: 8 } }, { give: { gory: 1 }, get: { any: 0 } }, { give: { gory: 1 }, get: { any: '1' } }, { give: { gory: 1 }, get: { any: 1, las: 1 } }, { give: { any: 3 }, get: { las: 1 } }, { give: undefined, get: { las: 1 } }]) illegal(s, 'offer', 0, { to: [1], ...bad });
  const one = ask(1), id = one.offers[0].id; assert.ok(R.asks(one.offers[0])); illegal(one, 'accept', 1, { offer: id }, /say which/); assert.ok(!R.legal(one, 1).some(m => m.type === 'accept'));
  assert.deepEqual(R.legal(one, 1).filter(m => m.type === 'counter').map(m => m.give), [{ las: 1 }, { owce: 1 }]);
  for (const [give, get] of [[{ owce: 2 }, { gory: 1 }], [{ gory: 1 }, { gory: 1 }], [{ owce: 1 }, { las: 1 }], [{ owce: 1 }, { gory: 2 }], [{ owce: 1 }, { gory: 1, las: 1 }], [{ zboze: 1 }, { gory: 1 }], [{ any: 1 }, { gory: 1 }]]) illegal(one, 'counter', 1, { offer: id, give, get });
  const a = act(one, 'counter', 1, { offer: id, give: { owce: 1 }, get: { gory: 1 } }), n = act(a, 'take', 0, { offer: id, from: 1 }); assert.deepEqual(n.hands.slice(0, 2), [{ gory: 1, owce: 1 }, { owce: 1, las: 1, gory: 2 }]); assert.equal(n.offers.length, 0);
  const two = ask(2, { gory: 2 }), t = two.offers[0].id; assert.deepEqual(R.legal(two, 1).filter(m => m.type === 'counter').map(m => m.give), [{ las: 1, owce: 1 }, { owce: 2 }]); assert.ok(!R.legal(two, 2).some(m => m.type === 'counter'), 'one good is not enough');
  illegal(two, 'counter', 1, { offer: t, give: { owce: 1 }, get: { gory: 2 } }); const b = act(two, 'counter', 1, { offer: t, give: { owce: 1, las: 1 }, get: { gory: 2 } }); assert.deepEqual(act(b, 'take', 0, { offer: t, from: 1 }).hands.slice(0, 2), [{ owce: 1, las: 1 }, { owce: 1, gory: 3 }]);
});
test('open questions: "I want X, what do you want for it?", "what are you looking for?"', () => {
  const s = main({}, [{ gory: 2 }, { owce: 2, las: 1 }, {}]), want = act(s, 'offer', 0, { to: [1, 2], give: null, get: { owce: 1 } }); assert.deepEqual(want.offers[0], { id: 1, from: 0, to: [1, 2], give: null, get: { owce: 1 }, answers: {} }); assert.ok(R.asks(want.offers[0])); illegal(want, 'accept', 1, { offer: 1 }, /say which/);
  for (const [give, get] of [[{ owce: 2 }, { gory: 1 }], [{ las: 1 }, { gory: 1 }], [{ owce: 1 }, { owce: 1 }], [{ owce: 1 }, null], [{ owce: 1 }, {}]]) illegal(want, 'counter', 1, { offer: 1, give, get }); illegal(want, 'counter', 2, { offer: 1, give: { owce: 1 }, get: { gory: 1 } }, /not enough/);
  const dear = act(want, 'counter', 1, { offer: 1, give: { owce: 1 }, get: { gory: 3 } }); illegal(dear, 'take', 0, { offer: 1, from: 1 }, /not enough/); assert.deepEqual(act(act(want, 'counter', 1, { offer: 1, give: { owce: 1 }, get: { gory: 2 } }), 'take', 0, { offer: 1, from: 1 }).hands, [{ owce: 1 }, { owce: 1, las: 1, gory: 2 }, {}]);
  const what = act(s, 'offer', 0, { to: [1], give: null, get: null }); assert.deepEqual(act(act(what, 'counter', 1, { offer: 1, give: { las: 1, owce: 1 }, get: { gory: 1 } }), 'take', 0, { offer: 1, from: 1 }).hands, [{ gory: 1, las: 1, owce: 1 }, { owce: 1, gory: 1 }, {}]);
  const some = act(s, 'offer', 0, { to: [1], give: { any: 2 }, get: { any: 1 } }); illegal(some, 'counter', 1, { offer: 1, give: { las: 1 }, get: { gory: 1 } }); assert.equal(act(some, 'counter', 1, { offer: 1, give: { las: 1 }, get: { gory: 2 } }).offers[0].answers[1].yes, undefined);
  illegal(main({}, [{}, { las: 1 }, {}]), 'offer', 0, { to: [1], give: null, get: { las: 1 } }, /not enough/); for (const x of [want, what, some, dear]) for (const p of [0, 1, 2]) for (const m of R.legal(x, p)) R.apply(x, m);
});
test('a wish stands for everybody to see, on anybody\'s turn, until it is taken back or a trade brings the good', () => {
  let s = main({}, [{ gory: 2 }, { owce: 2, las: 1 }, {}]); assert.deepEqual(s.wishes, [null, null, null]); s = act(s, 'wish', 1, { give: { owce: 1 }, get: { gory: 1 } }); assert.deepEqual(R.view(s, 2).wishes, [null, { give: { owce: 1 }, get: { gory: 1 } }, null]); assert.deepEqual(s.last, [{ player: 1, type: 'wish', give: { owce: 1 }, get: { gory: 1 } }]);
  assert.deepEqual(act(s, 'wish', 1, { give: null, get: null }).wishes[1], null); assert.deepEqual(act(s, 'wish', 1, { get: { zboze: 2 } }).wishes[1], { give: null, get: { zboze: 2 } }); assert.deepEqual(act(act(s, 'end', 0), 'wish', 2, { get: { any: 1 } }).wishes.filter(Boolean).length, 2, 'it outlives the turn'); illegal(s, 'wish', 1, { get: { zloto: 1 } }); illegal(s, 'wish', 1, { get: 'las' }); illegal(create(), 'wish', 1, { get: { las: 1 } });
  const wood = act(act(act(s, 'offer', 0, { to: [1], give: { gory: 1 }, get: { las: 1 } }), 'accept', 1, { offer: 1 }), 'take', 0, { offer: 1, from: 1 }); assert.equal(wood.wishes[1], null, 'the stone is there'); const other = main({}, [{ zboze: 1 }, { owce: 2 }, {}]), kept = act(act(act(act(other, 'wish', 1, { get: { gory: 1 } }), 'offer', 0, { to: [1], give: { zboze: 1 }, get: { owce: 1 } }), 'accept', 1, { offer: 1 }), 'take', 0, { offer: 1, from: 1 }); assert.deepEqual(kept.wishes[1], { give: null, get: { gory: 1 } });
  const old = { ...s }; delete old.wishes; assert.deepEqual(act(old, 'wish', 2, { get: { las: 1 } }).wishes, [null, null, { give: null, get: { las: 1 } }], 'a game saved before there were wishes');
});
test('several answers to one offer: the owner takes one; an answer goes once it cannot be paid, and it says nothing about the owner', () => {
  const start = main({ tradeRule: 'wszyscy' }, [{ las: 2 }, { owce: 2 }, { gory: 1 }]); let s = act(start, 'offer', 0, { to: [1, 2], ...GIVE }); const id = s.offers[0].id;
  s = act(s, 'counter', 1, { offer: id, give: { owce: 1 }, get: { las: 2 } }); assert.deepEqual(R.waiting(s), [2, 0]); s = act(s, 'counter', 2, { offer: id, give: { gory: 1 }, get: { zboze: 3 } }); assert.deepEqual(R.waiting(s), [0], 'answers stop nobody');
  assert.deepEqual(R.legal(s, 0).filter(m => m.type === 'take'), [{ type: 'take', player: 0, offer: id, from: 1 }], 'only what the owner can pay'); assert.deepEqual(R.legal(R.view(s, 0), 0), R.legal(s, 0)); assert.equal(Object.keys(s.offers[0].answers).length, 2, 'but the other answer stays');
  illegal(s, 'take', 0, { offer: id, from: 2 }, /not enough/); illegal(s, 'take', 1, { offer: id, from: 1 }, /not your offer/); for (const from of [0, 3, '1', '__proto__', 'constructor', undefined]) illegal(s, 'take', 0, { offer: id, from }, /no longer possible/); illegal(s, 'take', 0, { offer: 99, from: 1 });
  illegal({ ...s, hands: [s.hands[0], {}, s.hands[2]] }, 'take', 0, { offer: id, from: 1 }, /Illegal move: no longer possible$/); illegal({ ...start, offers: s.offers, hands: [{}, { owce: 2 }, {}] }, 'accept', 1, { offer: id }, /this offer is not for you/);
  const poor = act({ ...act(start, 'offer', 0, { to: [1], ...GIVE }), hands: [{}, { owce: 2 }, {}] }, 'accept', 1, { offer: 1 }); illegal(poor, 'take', 0, { offer: 1, from: 1 }, /not enough/);
  const taken = act(s, 'take', 0, { offer: id, from: 1 }); assert.deepEqual(taken.hands, [{ owce: 1 }, { owce: 1, las: 2 }, { gory: 1 }]); assert.equal(taken.offers.length, 0); illegal(taken, 'take', 0, { offer: id, from: 1 });
  // Player 1 gives the sheep away to player 2: the answer goes, and player 1 is asked again.
  let g = act(s, 'offer', 1, { to: [2], give: { owce: 2 }, get: { gory: 1 } }); g = act(act(g, 'accept', 2, { offer: g.offers[1].id }), 'take', 1, { offer: g.offers[1].id, from: 2 }); assert.deepEqual(Object.keys(g.offers[0].answers), []); assert.deepEqual(R.waiting(g), [1, 2, 0]); illegal(g, 'take', 0, { offer: id, from: 1 }, /no longer possible/); illegal(g, 'take', 0, { offer: id, from: 2 }, /no longer possible/);
});
test('a seven: more than seven goods means giving away half of what is above seven, then the market day', () => {
  assert.deepEqual([7, 8, 9, 10, 14, 20].map(n => R.due({ phase: 'discard', pending: [0], hands: [{ las: n }] }, 0)), [0, 1, 1, 2, 4, 7]);
  const s0 = { ...begun(), turn: 1, hands: [{ las: 8, owce: 7 }, { gory: 14 }, { las: 7 }] }, s = roll(s0, d => d[0] + d[1] === 7);
  assert.equal(s.phase, 'discard'); assert.deepEqual(s.pending, [1, 0], 'from the roller on; seven goods are still fine'); assert.deepEqual(R.waiting(s), [1, 0]); assert.equal(R.HAND, 7); assert.deepEqual([0, 1, 2].map(p => R.due(s, p)), [4, 4, 0]); assert.equal(R.due(s0, 0), 0); assert.equal(R.due(R.view(s, 2), 0), 4);
  illegal(s, 'market', 1, { give: null, get: null }); illegal(s, 'end', 1); illegal(s, 'discard', 2, { give: { las: 3 } });
  for (const give of [{ las: 3 }, { las: 5 }, { las: 4, owce: 1 }, { gory: 4 }, { las: 4, owce: 0 }, { las: 5, owce: -1 }, { las: 2.5, owce: 1.5 }, { zloto: 4 }, {}, null, undefined, 'las', [4]]) illegal(s, 'discard', 0, { give });
  assert.deepEqual(R.legal(s, 2), []); for (const p of [0, 1]) { const l = R.legal(s, p); assert.equal(l.length, 1); assert.deepEqual(R.legal(R.view(s, p), p), l); assert.equal(total(l[0].give), 4); R.apply(s, l[0]); }
  const a = act(s, 'discard', 0, { give: { las: 1, owce: 3 } }); assert.equal(a.phase, 'discard'); assert.deepEqual(a.pending, [1]); assert.deepEqual(a.hands[0], { las: 7, owce: 4 }); assert.deepEqual(a.last, [{ player: 0, type: 'discard', n: 4, give: { las: 1, owce: 3 } }]); illegal(a, 'discard', 0, { give: { las: 2 } });
  assert.deepEqual(R.view(a, 0).last, a.last); for (const p of [1, 2]) { const v = R.view(a, p); assert.deepEqual(v.last, [{ player: 0, type: 'discard', n: 4, give: null }]); assert.equal(v.hands[0], null); assert.equal(v.counts[0], 11); }
  const b = act(a, 'discard', 1, { give: { gory: 4 } }); assert.equal(b.phase, 'market'); assert.deepEqual(b.pending, [1, 2, 0]); assert.equal(R.due(b, 1), 0);
  // What was given away leaves no trace for the others: two games that differ only in that look the same to them.
  const other = act(s, 'discard', 0, { give: { las: 4 } }); assert.deepEqual(R.view(other, 1), R.view(a, 1)); assert.deepEqual(R.view(other, 2), R.view(a, 2));
  const small = roll({ ...s0, hands: [{ las: 7 }, {}, { owce: 2 }] }, d => d[0] + d[1] === 7); assert.equal(small.phase, 'market'); assert.deepEqual(small.pending, [2, 0]);
});
test('thief and knights are paused: not in a game unless it is made with them', () => {
  const s0 = begun(); assert.deepEqual(s0.on, { thief: false, knights: false, market: true }); assert.equal(s0.thief, null); assert.deepEqual(R.thiefReach(s0), []); assert.ok(!R.on(s0, 'thief') && !R.on(R.view(s0, 1), 'knights')); assert.ok(R.on(begun({ thief: true }), 'thief') && R.on({}, 'knights'), 'a game from before the switches has both');
  const d = roll(s0, x => x[0] === x[1]); assert.equal(d.phase, 'main', 'a double is a roll like any other'); const f = s0.map.cells.find(c => c.n === d.dice[0] * 2 && c.t !== 'pust'); if (f) M.harvest(s0.map, f.n, 3).forEach((got, p) => { for (const k of GOODS) assert.equal((d.hands[p][k] || 0) - (s0.hands[p][k] || 0), got[k] || 0, 'every field pays'); });
  let s = main(); for (let i = 0; i < 24; i++) { s = { ...act({ ...s, phase: 'main' }, 'end', s.turn), pending: [] }; assert.equal(s.thief, null); assert.ok(!s.last.some(e => e.type === 'night')); } assert.equal(s.round, 9);
  const rich = main({}, [RICH, {}, {}]); assert.ok(!R.legal(rich, 0).some(m => m.kind === 'rycerz')); assert.deepEqual(R.places(rich, 0, 'rycerz'), []); illegal(rich, 'build', 0, { kind: 'rycerz', place: corner(rich) }); illegal({ ...rich, phase: 'thief' }, 'thief', 0, { cell: R.cellKey(rich.map.cells[0]), from: null });
  const both = create({ tales: true, awards: true }), with_ = create({ tales: true, awards: true, knights: true }); assert.ok(!both.deck.includes('zaciag') && with_.deck.includes('zaciag')); assert.equal(with_.deck.length - both.deck.length, R.TALES.zaciag.deck[1]);
  const old = { ...begun({ thief: true, knights: true }) }; delete old.on; assert.equal(roll(old, x => x[0] === x[1]).phase, 'thief', 'a game saved before the switches goes on as it was'); assert.ok(R.places({ ...old, phase: 'main' }, 0, 'rycerz').length);
});
test('the market day after a seven can be switched off: from the seven, or from giving back, straight on', () => {
  const seven = x => x[0] + x[1] === 7, off = begun({ market: false }); assert.equal(roll({ ...off, hands: [{ las: 7 }, {}, { owce: 2 }] }, seven).phase, 'main'); assert.deepEqual(roll({ ...off, hands: [{ las: 7 }, {}, {}] }, seven).pending, []);
  const d = roll({ ...off, hands: [{ las: 9 }, { gory: 3 }, {}] }, seven); assert.equal(d.phase, 'discard'); assert.deepEqual(d.pending, [0]); const n = act(d, 'discard', 0, { give: { las: 1 } }); assert.equal(n.phase, 'main'); illegal(n, 'market', 1, { give: null, get: null }); assert.ok(R.legal(n, 0).some(m => m.type === 'end'));
  const older = { ...begun(), on: { thief: false, knights: false }, hands: [{ las: 1 }, {}, {}] }; assert.equal(roll(older, seven).phase, 'market', 'a game from before the switch has it');
});
test('known goods: what everybody saw is counted, what went unseen is not, and it gives no secret away', () => {
  const s0 = begun({ thief: true }); assert.deepEqual(s0.known, s0.hands, 'the first goods lie open'); assert.deepEqual(R.view(s0, 1).known, s0.known);
  let s = main({ costs: 'ostoja' }, [{ las: 4, gory: 2, owce: 1 }, { zboze: 3 }, {}]); s = { ...s, known: [{ las: 4, gory: 1 }, { zboze: 3 }, {}] }; let n = act(s, 'build', 0, { kind: 'droga', place: R.legal(s, 0).find(m => m.kind === 'droga').place }); assert.deepEqual(n.known[0], { las: 3 }, 'a cost is taken off, never below nothing');
  n = act(act(act(n, 'offer', 0, { to: [1], give: { las: 2 }, get: { zboze: 1 } }), 'accept', 1, { offer: 1 }), 'take', 0, { offer: 1, from: 1 }); assert.deepEqual(n.known, [{ las: 1 }, { zboze: 2 }, {}], 'what two players swap the others do not see'); n = act({ ...n, hands: [{ las: 4 }, n.hands[1], {}] }, 'bank', 0, { give: 'las', get: 'glina' }); assert.deepEqual(n.known[0], {}, 'nor what goes to the bank');
  // A seven: nobody else learns which goods went, so one less of each kind is sure for every good given away.
  const full = roll({ ...s0, hands: [{ las: 6, gory: 3, owce: 1 }, {}, {}], known: [{ las: 6, gory: 3, owce: 1 }, {}, {}] }, d => d[0] + d[1] === 7), a = act(full, 'discard', 0, { give: { las: 2 } }), b = act(full, 'discard', 0, { give: { gory: 1, owce: 1 } }); assert.deepEqual(a.known[0], { las: 4, gory: 1 }); assert.deepEqual(b.known, a.known); assert.deepEqual(R.view(b, 1), R.view(a, 1));
  // The thief: the same for the one robbed, and nothing is added for the one who took it.
  const at = corner(s0, 0, 1), field = R.cellKey(R.board(s0.map).g.corners.get(at).cells[0]), from = R.board(s0.map).near.get(field)[0], woke = { ...s0, thief: from, phase: 'thief', hands: [{}, { owce: 2, las: 2 }, {}], known: [{}, { owce: 2, las: 2 }, {}] }, got = new Map(); for (let rng = 1; rng < 40; rng++) { const x = act({ ...woke, rng }, 'thief', 0, { cell: field, from: 1 }); assert.deepEqual(x.known, [{}, { owce: 1, las: 1 }, {}]); got.set(x.last.at(-1).good, R.view(x, 2)); } assert.equal(got.size, 2); assert.deepEqual({ ...got.get('las'), rng: 0 }, { ...got.get('owce'), rng: 0 });
  const old = { ...s }; delete old.known; const went = act(old, 'bank', 0, { give: 'las', get: 'glina' }); assert.ok(!('known' in went) && !('known' in R.view(went, 0)), 'a game from before it goes on without');
});
test('roll history and its numbers, public', () => {
  let s = main(); assert.deepEqual(s.rolls, []); assert.deepEqual(R.stats(s).total, 0); assert.deepEqual(R.stats(s).sums[7], { n: 0, share: 0 }); assert.deepEqual(Object.keys(R.stats(s).sums).map(Number), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const want = []; for (let i = 0; i < 40; i++) { const n = R.apply({ ...s, phase: 'roll', rng: i * 977 }, { type: 'roll', player: s.turn }); want.push(s.turn * 100 + n.dice[0] * 10 + n.dice[1]); s = { ...n, turn: (s.turn + 1) % 3 }; }
  assert.deepEqual(s.rolls, want); assert.deepEqual(R.view(s, 2).rolls, want); const st = R.stats(R.view(s, 1)); assert.equal(st.total, 40); assert.equal(Object.values(st.sums).reduce((a, x) => a + x.n, 0), 40); assert.ok(Math.abs(Object.values(st.sums).reduce((a, x) => a + x.share, 0) - 1) < 1e-9); assert.equal(st.sums[7].n, want.filter(x => Math.floor(x / 10) % 10 + x % 10 === 7).length);
});
test('trade rule: only with the player whose turn it is, or anybody with anybody', () => {
  const swap = { give: { owce: 1 }, get: { gory: 1 } }, tura = main({ tradeRule: 'tura' }, hands), all = main({ tradeRule: 'wszyscy' }, hands); illegal(tura, 'offer', 1, { to: [2], ...swap }); illegal(tura, 'offer', 1, { to: [0, 2], ...swap }); assert.equal(act(tura, 'offer', 1, { to: [0], ...swap }).offers.length, 1); assert.ok(R.legal(tura, 1).filter(m => m.type === 'offer').every(m => m.to.join() === '0'));
  const o = act(all, 'offer', 1, { to: [2], ...swap }), n = act(act(o, 'accept', 2, { offer: o.offers[0].id }), 'take', 1, { offer: o.offers[0].id, from: 2 }); assert.deepEqual(n.hands[1], { owce: 2, gory: 1 }); assert.deepEqual(n.hands[2], { owce: 2, gory: 1 }); illegal({ ...all, phase: 'roll' }, 'offer', 1, { to: [2], ...swap });
});
test('old kinds of moves are still refused or done as before', () => {
  const s = main({}, hands); for (const type of ['inaczej', 'replace', 'trade', 'take ', '']) illegal(s, type, 0, {}); illegal(s, 'counter', 1, { offer: 1, give: { owce: 1 }, get: { las: 1 } }, /no such offer/); illegal(s, 'discard', 0, { give: { las: 1 } }, /not now/); illegal(s, 'take', 0, { offer: 1, from: 1 }, /no such offer/);
});
test('costs: a set by name or own ones, in the state of the game; everything reads them there', () => {
  const own = { droga: { owce: 1 }, wies: { las: 7 }, miasto: { gory: 1, glina: 1 }, karta: { zboze: 2 } }, road = s => ({ kind: 'droga', place: R.places(s, 0, 'droga')[0].id }), can = (s, hand, kind) => R.legal({ ...s, hands: [hand, {}, {}] }, 0).some(m => m.kind === kind);
  assert.deepEqual(Object.keys(M.COSTS), ['klasyczne', 'ostoja']); assert.deepEqual(create().cost, { droga: { las: 1, glina: 1 }, wies: { las: 1, glina: 1, owce: 1, zboze: 1 }, miasto: { gory: 3, zboze: 2 }, karta: { gory: 1, zboze: 1, owce: 1 }, rycerz: M.COST.rycerz }); assert.equal(create().costs, 'klasyczne');
  const a = main(), b = main({ costs: 'ostoja' }), c = main({ costs: 'wlasne', own }); assert.ok(can(a, { las: 1, glina: 1 }, 'droga') && !can(a, { las: 1, gory: 1 }, 'droga')); assert.ok(can(b, { las: 1, gory: 1 }, 'droga') && !can(b, { las: 1, glina: 1 }, 'droga')); assert.ok(can(c, { owce: 1 }, 'droga') && can(c, { gory: 1, glina: 1 }, 'miasto') && !can(c, { las: 1, glina: 1 }, 'droga'));
  assert.deepEqual(act({ ...c, hands: [{ owce: 2 }, {}, {}] }, 'build', 0, road(c)).hands[0], { owce: 1 }); illegal({ ...c, hands: [{ las: 9, glina: 9 }, {}, {}] }, 'build', 0, road(c), /not enough/); const card = main({ costs: 'wlasne', own, tales: true, awards: true }, [{ zboze: 3 }, {}, {}]); assert.deepEqual(act(card, 'buy', 0).hands[0], { zboze: 1 });
  assert.deepEqual(R.view(c, 1).cost, c.cost); own.droga.owce = 5; assert.equal(c.cost.droga.owce, 1, 'its own copy');
  const old = { ...a }; for (const k of ['cost', 'costs', 'early', 'wishes']) delete old[k]; assert.ok(can(old, { las: 1, gory: 1 }, 'droga') && !can(old, { las: 1, glina: 1 }, 'droga'), 'a game from before the choice keeps the costs it began with');
});
test('own costs: one to seven goods for each of the four things, nothing else', () => {
  const own = { droga: { las: 1 }, wies: { las: 7 }, miasto: { gory: 3, zboze: 4 }, karta: { owce: 1 } }, bad = [null, undefined, 5, 'x', {}, [], { ...own, droga: {} }, { ...own, droga: { las: 0 } }, { ...own, wies: { las: 8 } }, { ...own, wies: { las: 4, owce: 4 } }, { ...own, miasto: { zloto: 1 } }, { ...own, miasto: { gory: 1.5 } }, { ...own, miasto: { gory: -1, las: 3 } }, { ...own, karta: null }, { ...own, rycerz: { las: 1 } }, { droga: { las: 1 }, wies: { las: 1 }, miasto: { las: 1 } }, { ...own, karta: { any: 2 } }];
  assert.deepEqual(R.prices('wlasne', own), { ...own, rycerz: M.COST.rycerz }); for (const o of bad) { assert.equal(R.prices('wlasne', o), null, JSON.stringify(o)); assert.throws(() => create({ costs: 'wlasne', own: o }), /Unknown costs/); } for (const n of ['drogie', '', null, '__proto__', 'toString']) assert.equal(R.prices(n), null); assert.throws(() => create({ costs: 'drogie' }), /Unknown costs/);
});
test('before the roll nothing is allowed; with the option `early` cards, trade and building are, but no end of the turn', () => {
  const set = { tales: true, awards: true }, hand = [RICH, { owce: 2 }, {}], late = { ...begun(set), hands: hand }, soon = { ...begun({ ...set, early: true }), hands: hand }, road = { kind: 'droga', place: R.places(late, 0, 'droga')[0].id }, own = x => ({ ...x, tales: [{ wozy: 1 }, {}, {}] });
  assert.equal(late.phase, 'roll'); assert.equal(late.early, false); assert.ok(!R.acting(late) && R.acting(soon) && R.acting(R.view(soon, 1))); assert.deepEqual(R.legal(own(late), 0), [{ type: 'roll', player: 0 }]); assert.deepEqual(R.legal(late, 1), []);
  for (const [type, more] of [['build', road], ['buy', {}], ['bank', { give: 'las', get: 'owce' }], ['offer', { to: [1], ...GIVE }], ['play', { kind: 'wozy', get: { las: 2 } }]]) { illegal(own(late), type, 0, more, /not now/); assert.equal(act(own(soon), type, 0, more).phase, 'roll'); }
  illegal(soon, 'end', 0, {}, /not now/); illegal(soon, 'build', 1, road); illegal({ ...soon, phase: 'market', pending: [1] }, 'build', 0, road);
  const o = act(soon, 'offer', 0, { to: [1], ...GIVE }), n = act(act(o, 'accept', 1, { offer: 1 }), 'take', 0, { offer: 1, from: 1 }); assert.deepEqual(n.hands[1], { las: 1 }); assert.equal(act(o, 'roll', 0).offers.length, 0, 'the roll ends what was on offer'); assert.equal(act(act(soon, 'offer', 1, { to: [0], give: { owce: 1 }, get: { las: 1 } }), 'accept', 0, { offer: 1 }).offers[0].answers[0].yes, true);
  assert.equal(act({ ...own(soon), target: 3 }, 'build', 0, { kind: 'miasto', place: corner(soon) }).over.winner, 0, 'and a game can be won there'); const played = act(own(soon), 'play', 0, { kind: 'wozy', get: { las: 2 } }); illegal({ ...played, phase: 'main', tales: [{ wozy: 1 }, {}, {}] }, 'play', 0, { kind: 'wozy', get: { las: 2 } }, /one card a turn/);
});
test('a view hides other hands, the dice to come and the seed, and is enough for legal()', () => {
  const s = main({}, hands), v = R.view(s, 1), text = JSON.stringify(v); assert.deepEqual(v.hands, [null, hands[1], null]); assert.deepEqual(v.counts, [2, 3, 3]); assert.ok(!('rng' in v) && !text.includes('"seed"')); assert.deepEqual(R.legal(v, 1), R.legal(s, 1)); assert.deepEqual(R.legal(R.view(s, 0), 0), R.legal(s, 0));
});
test('the first to reach the target on their own turn wins at once', () => { const s = main({ target: 3 }, [RICH, {}, {}]), n = act(s, 'build', 0, { kind: 'miasto', place: corner(s) }); assert.equal(n.over.winner, 0); assert.equal(n.over.reason, 'cel'); assert.equal(n.over.draw, false); assert.deepEqual(R.legal(n, 0), []); illegal(n, 'end', 0); });

// Roads at one crossing. K has three edges; player 0 has two of them.
const crossing = () => {
  const s = { ...create(), phase: 'main', start: null, hands: [RICH, RICH, RICH] }, b = R.board(s.map), K = [...b.next.keys()].find(k => b.next.get(k).length === 3 && b.next.get(k).every(x => b.next.get(x.to).length === 3)), ways = b.next.get(K);
  const put = (map, team, k) => M.build(map, team, 'droga', b.g.edges.get(k)), house = (map, team, id) => M.build(map, team, 'wies', b.g.corners.get(id)), beyond = x => b.next.get(x.to).filter(y => y.to !== K);
  return { s, b, K, ways, put, house, beyond, map: put(put(s.map, 0, ways[0].edge), 0, ways[1].edge) };
};
const roadsFor = (s, map, team) => R.places({ ...s, map }, team, 'droga').map(e => e.id), villagesFor = (s, map, team) => R.places({ ...s, map }, team, 'wies').map(c => c.id);
test('a road does not go on through a crossing with the house of another player', () => {
  const { s, K, ways, put, house, beyond } = crossing(), own = put(s.map, 0, ways[0].edge); assert.ok(roadsFor(s, own, 0).includes(ways[2].edge)); assert.ok(roadsFor(s, house(own, 0, K), 0).includes(ways[2].edge)); const shut = roadsFor(s, house(own, 1, K), 0); assert.ok(!shut.includes(ways[1].edge) && !shut.includes(ways[2].edge)); assert.ok(shut.includes(beyond(ways[0])[0].edge) || beyond(ways[0]).length === 0);
});
test('two roads of one player pass a crossing: a third may reach it, nothing is left to go on, a village there still fits', () => {
  const { s, b, K, ways, put, beyond, map } = crossing(), third = ways[2], from = beyond(third)[0];
  const near = put(map, 1, from.edge); assert.ok(roadsFor(s, near, 1).includes(third.edge)); assert.ok(!villagesFor(s, near, 1).includes(K), 'no own road there yet');
  const there = put(near, 1, third.edge); assert.ok(b.next.get(K).every(x => !roadsFor(s, there, 1).includes(x.edge) && !roadsFor(s, there, 0).includes(x.edge))); assert.ok(villagesFor(s, there, 1).includes(K)); assert.ok(villagesFor(s, there, 0).includes(K));
  const n = act({ ...s, map: there, turn: 1 }, 'build', 1, { kind: 'wies', place: K }); assert.ok(R.longest(n.map, 0) <= 1 && R.longest(there, 0) === 2, 'the village breaks the road of the others');
  assert.ok(!villagesFor(s, M.build(there, 2, 'wies', b.g.corners.get(ways[0].to)), 1).includes(K), 'the distance rule still holds');
});

// A strip of four fields: player 0 at the left end, player 1 in the middle, so 0 is shut in.
const strip = () => {
  const cells = [0, 2, 4, 6].map(q => ({ q, r: 0, t: 'las', n: 6, v: 0 })), map = { cells, ports: [], roads: [], houses: [], size: 'mini' }, s = R.create({ map, players: 2, target: 50, seed: 1 }), house = (q, c, team) => ({ q, r: 0, c, kind: 'wies', v: 1, team });
  return { ...s, phase: 'main', start: null, hands: [RICH, RICH], map: { ...s.map, houses: [house(0, 5, 0), house(2, 0, 1), house(2, 3, 1)], roads: [{ q: 0, r: 0, e: 'NW', team: 0 }] } };
};
test('outlook: other houses block the way, own ones do not', () => {
  const s = strip(), open = { ...s, map: { ...s.map, houses: s.map.houses.filter(h => h.team === 0) } }; assert.ok(R.outlook(s, 0) < R.outlook(open, 0)); assert.equal(R.outlook(s, 0), 2 * (1 + 1), 'own village, and one more fits in front of the wall'); assert.ok(R.outlook(s, 1) > R.outlook(s, 0));
  const fresh = begun(); for (let p = 0; p < 3; p++) assert.ok(R.outlook(fresh, p) >= 20);
});
test('outlook is never too low: a rich player building alone does not get past it, and gets close', () => {
  for (let seed = 1; seed < 6; seed++) { let s = { ...begun({ target: 500, map: OstojaMap.make({ seed, shape: OstojaMap.SHAPES[seed % 4] }) }), phase: 'main' }; const top = R.outlook(s, 0); for (;;) { s = { ...s, hands: [RICH, {}, {}], over: null }; const kind = ['miasto', 'wies', 'droga'].find(k => R.places(s, 0, k).length); if (!kind) break; s = act(s, 'build', 0, { kind, place: R.places(s, 0, kind)[0].id }); } const got = M.points(s.map, 0); assert.ok(got <= top && got > top * .6, `${got} of ${top}`); }
});
test('a stuck player is passed over; the others play on', () => {
  let s = { ...strip(), target: 12 }; s = { ...s, map: { ...s.map, houses: [...s.map.houses.slice(1), { ...s.map.houses[0], kind: 'miasto' }], roads: [{ q: 0, r: 0, e: 'NW', team: 1 }, { q: 0, r: 0, e: 'W', team: 1 }] } }; assert.equal(R.outlook(s, 0), 2); assert.ok(R.legal(s, 0).every(m => m.type !== 'build' || m.kind === 'rycerz')); assert.ok(R.legal(s, 0).some(m => m.type === 'end')); const n = act(s, 'end', 0); assert.equal(n.over, null); assert.equal(n.turn, 1);
});
test('nobody can reach the target any more: most points win, equal points are a draw', () => {
  const s = strip(), road = { kind: 'droga', place: R.places(s, 0, 'droga')[0].id }, n = act(s, 'build', 0, road); assert.equal(n.over.reason, 'zasieg'); assert.equal(n.over.winner, 1); assert.deepEqual(n.over.points, [1, 2]);
  const even = { ...s, map: { ...s.map, houses: s.map.houses.slice(0, 2) } }, d = act(even, 'build', 0, road); assert.equal(d.over.draw, true); assert.equal(d.over.winner, null); assert.deepEqual(d.over.best, [0, 1]);
});
test('points of each thing: the usual ones, own ones, and those of a game from before the choice', () => {
  const values = { wies: 2, miasto: 5, droga: 0, porty: 4, kronika: 3 }, o = { tales: true, awards: true }, a = main(o), b = main({ ...o, scoring: 'wlasne', values }), town = s => act({ ...s, hands: [RICH, {}, {}] }, 'build', 0, { kind: 'miasto', place: corner(s) });
  assert.deepEqual(a.worth, { wies: 1, miasto: 2, droga: 2, rycerze: 2, porty: 2, kronika: 1 }); assert.equal(R.points(a, 0), 2); assert.equal(R.points(town(a), 0), 3); assert.equal(R.points(b, 0), 4); assert.equal(R.points(town(b), 0), 7);
  const full = s => ({ ...s, awards: { droga: 0, rycerze: null, porty: 0 }, tales: [{ kronika: 2 }, {}, {}] }); assert.equal(R.points(full(a), 0), 8); assert.equal(R.points(full(b), 0), 14); assert.equal(R.points(R.view(full(b), 1), 0), 8, 'the Kronika of the others stays hidden');
  const old = { ...a }; delete old.worth; delete old.scoring; assert.equal(R.points(town(old), 0), 4, 'a town was 3 points'); assert.equal(R.outlook(old, 0) / 3, R.outlook(a, 0) / 2);
  values.wies = 3; assert.equal(b.worth.wies, 2, 'its own copy'); assert.deepEqual(R.view(b, 1).worth, b.worth);
});
test('own points: 0 to 5, a village at least 1 and never more than a town', () => {
  const ok = { wies: 1, miasto: 2, droga: 0, porty: 5, kronika: 0 }, bad = [null, undefined, 5, 'x', {}, [], { ...ok, wies: 0 }, { ...ok, wies: 3 }, { ...ok, miasto: 6 }, { ...ok, droga: -1 }, { ...ok, droga: 1.5 }, { ...ok, porty: '2' }, { ...ok, rycerze: 2 }, { wies: 1, miasto: 2 }];
  assert.ok(R.worths('wlasne', ok)); for (const o of bad) { assert.equal(R.worths('wlasne', o), null, JSON.stringify(o)); assert.throws(() => create({ scoring: 'wlasne', values: o }), /Unknown points/); } for (const n of ['inna', '', null, '__proto__']) assert.equal(R.worths(n, ok), null);
});
test('points to win follow own points, and only those of things the game has', () => {
  const t = (values, o) => R.target('duza', 4, 0, { scoring: 'wlasne', values, ...o }), usual = { wies: 1, miasto: 2, droga: 2, porty: 2, kronika: 1 }, n = R.target('duza', 4); assert.equal(t(usual), n); assert.equal(t({ wies: 2, miasto: 4, droga: 4, porty: 4, kronika: 2 }), 2 * n); assert.ok(t({ ...usual, miasto: 3 }) > n && t({ ...usual, miasto: 1 }) < n);
  assert.ok(t({ ...usual, droga: 5 }) > n); assert.equal(t({ ...usual, droga: 5, porty: 0 }, { awards: false }), n); assert.equal(t({ ...usual, kronika: 5 }, { tales: false }), n);
  for (const size of ['srednia', 'duza', 'ogromna']) for (let p = 2; p <= 9; p++) if (R.target(size, p)) for (const more of [-10, 0]) for (let wies = 1; wies <= 5; wies++) for (let miasto = wies; miasto <= 5; miasto++) assert.ok(R.target(size, p, more, { scoring: 'wlasne', values: { wies, miasto, droga: 0, porty: 0, kronika: 0 } }) > 2 * wies);
});
test('last resort: too many rounds without a point end the game', () => { const s = main(), on = { ...s, turn: 2, round: R.STANDSTILL, gained: 1 }; assert.equal(act(on, 'end', 2).over, null); const n = act({ ...on, round: R.STANDSTILL + 1 }, 'end', 2); assert.equal(n.over.reason, 'zastoj'); assert.equal(n.over.draw, true); });
test('points to win: not more with more players, more on a bigger map; the same with and without cards', () => { const sizes = ['srednia', 'duza', 'ogromna']; assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9].map(n => R.target('srednia', n)), [9, 8, 7, 7, 7, 7, 7, null]); assert.equal(R.create({ map: OstojaMap.make({ seed: 1, size: 'srednia' }), players: 4, tales: true, awards: true }).target, 7); for (let n = 2; n <= 9; n++) sizes.forEach((z, i) => { const t = R.target(z, n); if (t === null) return; if (n > 2) assert.ok(t <= R.target(z, n - 1)); if (i) assert.ok(t > R.target(sizes[i - 1], n)); }); assert.equal(R.target('duza', 10), null); assert.throws(() => create({ players: 10 })); });

test('300 random games: always an end, never an illegal state, the old state never changes', () => {
  const ends = {}, seen = {}; let r = 1; const rnd = n => { r = Math.imul(r, 1103515245) + 12345 | 0; return (r >>> 8) % n; };
  for (let i = 0; i < 300; i++) {
    const n = 2 + i % 5; let s = R.create({ map: OstojaMap.make({ seed: i, size: i % 10 ? 'srednia' : 'ogromna', shape: OstojaMap.SHAPES[i % 4] }), players: n, seed: i, target: i % 6 ? 10 : 45, tradeRule: i % 2 ? 'tura' : 'wszyscy', thief: i % 3 > 0, knights: i % 4 > 1, costs: i % 5 > 2 ? 'ostoja' : 'klasyczne', early: i % 7 === 0 }), k = 0;
    while (!s.over) {
      if (++k > 60000) assert.fail('game ' + i + ' does not end'); const who = rnd(4) ? R.waiting(s)[0] : rnd(n), l = R.legal(s, who); if (!l.length) { assert.ok(who !== R.waiting(s)[0]); continue; }
      const b = l.filter(m => m.type === 'build'), end = l.find(m => ['end', 'refuse', 'roll'].includes(m.type)); let m = b.length && rnd(3) ? b[rnd(b.length)] : end && rnd(3) ? end : l[rnd(l.length)];
      if (m.type === 'offer' && !rnd(3)) m = { ...m, give: rnd(4) ? m.give : null, get: rnd(6) ? { any: 1 + rnd(2) } : null };
      else if (m.type === 'offer' && !rnd(3)) { const [a] = Object.keys(m.give), [b] = Object.keys(m.get), c = GOODS.find(g => g !== a && g !== b); m = { ...m, get: [m.get, { [c]: 1 + rnd(2) }] }; }
      if (m.type === 'offer' && (!m.give && !m.get && R.answered(s, who) || R.again(s, who, m.give, m.get))) continue;
      if (m.type === 'discard') { const rest = { ...s.hands[who] }, give = {}; for (let n = R.due(s, who); n > 0; n--) { const g = pickOf(Object.keys(rest).filter(x => rest[x]), rnd); rest[g]--; give[g] = (give[g] || 0) + 1; } m = { ...m, give }; assert.equal(total(give), Math.ceil((total(s.hands[who]) - 7) / 2)); }
      seen[m.type] = (seen[m.type] || 0) + 1; if (s.offers.some(o => o.id === m.offer && R.asks(o)) && m.type === 'counter') seen.any = (seen.any || 0) + 1; assert.equal(new Set(s.offers.map(o => `${o.from} ${R.silent(o)}`)).size, s.offers.length, 'one open offer each, and one question');
      if (k % 150 === 0) { const text = JSON.stringify(s); R.apply(freeze(s), m); assert.equal(JSON.stringify(s), text); assert.deepEqual(R.apply(JSON.parse(text), m), R.apply(s, m), 'the same after saving'); for (const x of l) R.apply(s, x); }
      const old = s; s = R.apply(s, m); if (m.type === 'build' && k % 20 === 0 && R.undoable(s, who)) back(old, s, who); if (!s.on.thief) assert.ok(s.thief === null && s.phase !== 'thief'); if (!s.on.knights) assert.equal(s.knights.length, 0); for (let p = 0; p < n; p++) for (const g of GOODS) assert.ok((s.known[p][g] || 0) <= (s.hands[p][g] || 0), 'known goods are really there'); assert.ok(s.known.every(h => Object.values(h).every(x => x > 0))); assert.ok(s.hands.every(h => Object.entries(h).every(([g, x]) => GOODS.includes(g) && Number.isInteger(x) && x > 0)));
      if (['accept', 'counter', 'offer', 'refuse'].includes(m.type)) assert.equal(s.hands, old.hands); if (m.type === 'bank' || m.type === 'market') assert.ok(total(s.hands[who]) <= total(old.hands[who])); if (m.type === 'discard') assert.equal(total(s.hands[who]), total(old.hands[who]) - total(m.give)); if (['take', 'thief'].includes(m.type)) assert.equal(s.hands.reduce((a, h) => a + total(h), 0), old.hands.reduce((a, h) => a + total(h), 0));
      if (m.type === 'build') { const w = R.board(s.map); assert.equal(w.house.size, s.map.houses.length); assert.equal(w.road.size, s.map.roads.length); for (const [c] of w.house) for (const x of w.next.get(c)) assert.ok(!w.house.has(x.to), 'two houses side by side'); }
    }
    ends[s.over.reason] = (ends[s.over.reason] || 0) + 1; const top = Math.max(...s.over.points); if (s.over.reason === 'cel') assert.ok(s.over.points[s.over.winner] >= s.target); else { assert.ok(s.over.points.every(x => x < s.target)); assert.equal(s.over.draw, s.over.points.filter(x => x === top).length > 1); }
  }
  console.log('ends of the random games:', ends, 'moves:', seen); assert.ok(ends.cel > 100 && ends.zasieg > 0); assert.ok(seen.discard > 50 && seen.take > 50 && seen.any > 50 && seen.counter > seen.any);
});
test('any seat may start: snake order from there, rounds count from there', () => { let s = R.create({ map: OstojaMap.make({ seed: 3 }), players: 4, seed: 3, first: 2 }); const order = []; while (s.phase === 'start') { if (!s.start.from) order.push(s.turn); s = R.apply(s, R.legal(s, s.turn)[0]); } assert.deepEqual(order, [2, 3, 0, 1, 1, 0, 3, 2]); assert.equal(s.turn, 2); });

// ---- App review 4, second part: the market day for everybody, the limit of wishes, the last building taken back, the clock as an option
const same = (a, b, why) => { const plain = s => { const { last, undo, known, hands, ...rest } = s; return { ...rest, hands: hands.map(h => Object.fromEntries(GOODS.map(k => [k, h[k] || 0]))) }; }; assert.deepEqual(plain(a), plain(b), why); };
function back(old, s, p) { same(R.apply(s, { type: 'undo', player: p }), { ...old, offers: s.offers }, 'as if it had never been built'); }
test('after the swaps of a market day everybody may trade with everybody until the turn ends', () => {
  let s = roll({ ...begun(), hands: [{ las: 2 }, { gory: 1 }, { owce: 1 }] }, d => d[0] + d[1] === 7); assert.ok(!s.fair); for (const p of [2, 0, 1]) s = act(s, 'market', p, { give: null, get: null }); assert.equal(s.fair, true); assert.ok(R.everyone(R.view(s, 1)));
  assert.deepEqual(R.partners(s, 1), [0, 2]); s = act(s, 'offer', 1, { to: [2], give: { gory: 1 }, get: { owce: 1 } }); s = act(act(s, 'accept', 2, { offer: 1 }), 'take', 1, { offer: 1, from: 2 }); assert.deepEqual(s.hands, [{ las: 2 }, { owce: 1 }, { gory: 1 }]);
  s = act(s, 'end', 0); assert.equal(s.fair, false); s = { ...s, phase: 'main' }; assert.deepEqual(R.partners(s, 2), [1]); illegal(s, 'offer', 2, { to: [0], give: { gory: 1 }, get: { las: 1 } });
  const nobody = roll({ ...begun(), hands: [{}, {}, {}] }, d => d[0] + d[1] === 7); assert.deepEqual([nobody.phase, nobody.fair], ['main', true]); const off = roll({ ...begun({ market: false }), hands: [{ las: 2 }, {}, {}] }, d => d[0] + d[1] === 7); assert.ok(!R.everyone(off)); assert.ok(!R.everyone(main()) && R.everyone(main({ tradeRule: 'wszyscy' })));
});
test('wishes: five a turn for each player, never the standing one again; taking one back is always possible', () => {
  let s = main(); const goods = ['las', 'gory', 'glina', 'zboze', 'owce', 'las']; illegal(s, 'wish', 1, { give: null, get: null }, /nothing new/); for (let i = 0; i < R.WISHES; i++) { s = act(s, 'wish', 1, { get: { [goods[i]]: 1, gory: 2 } }); illegal(s, 'wish', 1, { give: null, get: { gory: 2, ...(goods[i] === 'gory' ? {} : { [goods[i]]: 1 }) } }, i === 1 ? /./ : /nothing new/); }
  illegal(s, 'wish', 1, { get: { any: 3 } }, /too many/); assert.equal(act(s, 'wish', 2, { get: { any: 3 } }).wishes[2].get.any, 3); s = act(s, 'wish', 1, { give: null, get: null }); illegal(s, 'wish', 1, { give: null, get: null }); illegal(s, 'wish', 1, { get: { any: 3 } }, /too many/); assert.ok(act(act(s, 'end', 0), 'wish', 1, { get: { any: 3 } }).wishes[1]);
});
test('taking the last building back: path, village, town, with the goods; only the builder, only until something else is done', () => {
  const s = main({}, [RICH, RICH, {}]), road = { kind: 'droga', place: R.places(s, 0, 'droga')[0].id }, town = { kind: 'miasto', place: corner(s) }; let n = s; while (!R.places(n, 0, 'wies').length) n = act(n, 'build', 0, { kind: 'droga', place: R.places(n, 0, 'droga')[0].id }); const village = { kind: 'wies', place: R.places(n, 0, 'wies')[0].id };
  for (const [from, what] of [[s, road], [s, town], [n, village]]) {
    const built = act(from, 'build', 0, what); assert.ok(R.undoable(built, 0) && !R.undoable(built, 1) && R.undoable(R.view(built, 0), 0)); illegal(built, 'undo', 1); const u = act(built, 'undo', 0); same(u, from); assert.deepEqual(u.hands, from.hands); assert.deepEqual(u.last, [{ player: 0, type: 'undo', ...what }]); assert.equal(R.undoable(u, 0), false); illegal(u, 'undo', 0); same(act(JSON.parse(JSON.stringify(built)), 'undo', 0), from, 'also out of a saved game');
    assert.ok(R.undoable(act(act(built, 'offer', 1, { to: [0], give: { las: 1 }, get: { gory: 1 } }), 'wish', 0, { get: { las: 1 } }), 0), 'what others say changes nothing');
    for (const [type, more] of [['end'], ['bank', { give: 'owce', get: 'las' }], ['offer', { to: [1], give: { las: 1 }, get: { gory: 1 } }]]) assert.equal(R.undoable(act(built, type, 0, more), 0), false, type);
  }
  const two = act(act(s, 'build', 0, road), 'build', 0, town); illegal(act(two, 'undo', 0), 'undo', 0); const offered = act(act(act(s, 'offer', 1, { to: [0], give: { las: 1 }, get: { owce: 1 } }), 'accept', 0, { offer: 1 }), 'build', 0, road); assert.equal(R.undoable(act(offered, 'take', 1, { offer: 1, from: 0 }), 0), false, 'goods changed hands');
  const cards = main({ tales: true, awards: true }, [RICH, {}, {}]), free = { ...cards, free: 2 }, f = act(act(free, 'build', 0, road), 'undo', 0); assert.equal(f.free, 2); assert.deepEqual(f.hands[0], RICH); assert.equal(R.undoable(act(act(cards, 'build', 0, road), 'buy', 0), 0), false); assert.equal(R.undoable(act({ ...s, target: 3 }, 'build', 0, { kind: 'miasto', place: corner(s) }), 0), false, 'the game is over');
});
test('taking a path back gives an award back to who had it', () => {
  let s = main({ awards: true, target: 60 }, [{ las: 99, glina: 99 }, {}, {}]); s = { ...s, awards: { ...s.awards, droga: 1 }, map: { ...s.map } }; let before; for (let i = 0; i < 40 && s.awards.droga !== 0; i++) { before = s; const now = R.longest(s.map, 0), l = R.places(s, 0, 'droga'); s = act(s, 'build', 0, { kind: 'droga', place: (l.find(e => R.longest(M.build(s.map, 0, 'droga', e), 0) > now) || l[0]).id }); if (i === 0) s = { ...s, awards: { ...s.awards, droga: 1 } }; if (s.awards.droga === null) s = { ...s, awards: { ...s.awards, droga: 1 } }; }
  assert.equal(s.awards.droga, 0); const u = act(s, 'undo', 0); assert.equal(u.awards.droga, before.awards.droga); assert.deepEqual(u.last.find(e => e.type === 'award') && [u.last[1].player, u.last[1].from], [before.awards.droga, 0]);
});
test('taking back in the opening: until the next player begins, not a village that brought goods', () => {
  let s = create(); const step = () => { const l = R.legal(s, s.turn), m = l[5] || l[0], old = s; s = R.apply(s, m); return old; }; let old = step(); same(act(s, 'undo', 0), old); old = step(); assert.equal(s.turn, 1); same(act(s, 'undo', 0), old, 'the path, although the turn has passed on'); assert.equal(act(s, 'undo', 0).turn, 0); step(); assert.equal(R.undoable(s, 0), false); assert.equal(R.undoable(s, 1), true);
  while (s.start.step < 3) step(); step(); assert.ok(total(s.hands[2]) > 0); assert.equal(R.undoable(s, 2), false); while (s.start?.step < 5) step(); step(); old = step(); assert.equal(s.phase, 'roll'); const p = old.turn; same(act(s, 'undo', p), old); assert.equal(R.undoable(act(s, 'roll', s.turn), p), false);
});
test('no limit on paths, villages and towns', () => {
  const lots = Object.fromEntries(GOODS.map(k => [k, 9999])), s0 = R.create({ map: OstojaMap.make({ seed: 2, size: 'ogromna' }), players: 2, target: 70 }); let s = s0; while (s.phase === 'start') { const l = R.legal(s, s.turn); s = R.apply(s, l[3] || l[0]); } s = { ...s, phase: 'main', turn: 0, hands: [lots, {}] };
  for (let i = 0; i < 400 && !s.over; i++) { const kind = (i < 90 ? ['droga'] : ['wies', 'miasto']).find(k => R.places(s, 0, k).length); if (!kind) break; s = act(s, 'build', 0, { kind, place: R.places(s, 0, kind)[0].id }); } const mine = k => s.map[k].filter(x => x.team === 0).length; assert.equal(mine('roads'), 92); assert.ok(mine('houses') > 20, `${mine('houses')} houses`); assert.ok(s.over === null || s.over.reason === 'cel');
});
test('the clock is an option of the game that the rules only carry', () => { assert.equal(create().clock, 0); for (const clock of R.CLOCKS) assert.equal(R.view(create({ clock }), 1).clock, clock); for (const clock of [30, '60', null, -1]) assert.throws(() => create({ clock }), /clock/); });

// ---- Play review of 0.2.0, trade (ticket r56, points 147, 148, 151)
test('147: an offer with a choice, "one wood for one sheep or one clay": whoever answers names the way, or proposes something else', () => {
  const s = main({}, [{ las: 2, gory: 1 }, { owce: 2, glina: 1, zboze: 1 }, { glina: 1 }]), either = [{ owce: 1 }, { glina: 1 }], o = act(s, 'offer', 0, { to: [1, 2], give: { las: 1 }, get: either }); assert.deepEqual(o.offers[0].get, either); assert.ok(R.asks(o.offers[0]) && !R.open(o.offers[0]));
  illegal(o, 'accept', 1, { offer: 1 }, /say which/); assert.deepEqual(R.legal(o, 1).filter(m => m.type === 'counter').map(m => m.give), either); assert.deepEqual(R.legal(o, 2).filter(m => m.type === 'counter').map(m => m.give), [{ glina: 1 }], 'only what they have');
  const a = act(act(o, 'counter', 1, { offer: 1, give: { owce: 1 }, get: { las: 1 } }), 'counter', 2, { offer: 1, give: { glina: 1 }, get: { las: 1 } }); assert.deepEqual([a.offers[0].answers[1].yes, a.offers[0].answers[2].yes], [true, true]); assert.deepEqual(act(a, 'take', 0, { offer: 1, from: 2 }).hands, [{ las: 1, gory: 1, glina: 1 }, { owce: 2, glina: 1, zboze: 1 }, { las: 1 }]);
  assert.equal(act(o, 'counter', 1, { offer: 1, give: { zboze: 1 }, get: { las: 1 } }).offers[0].answers[1].yes, undefined, 'something else is possible, too');
  const both = act(s, 'offer', 0, { to: [1], give: [{ las: 2 }, { gory: 1 }], get: either }); assert.equal(R.legal(both, 1).filter(m => m.type === 'counter').length, 4); assert.ok(act(both, 'counter', 1, { offer: 1, give: { glina: 1 }, get: { gory: 1 } }).offers[0].answers[1].yes);
  const price = act(s, 'offer', 0, { to: [1], give: null, get: either }); illegal(price, 'counter', 1, { offer: 1, give: { zboze: 1 }, get: { las: 1 } }, /answer what was asked/); act(price, 'counter', 1, { offer: 1, give: { owce: 1 }, get: { las: 2 } });
  for (const bad of [[{ owce: 1 }], [], [{ owce: 1 }, { owce: 1 }], [{ owce: 1 }, { las: 1 }], [{ owce: 1 }, { any: 1 }], [{ owce: 1 }, null], [{ owce: 1 }, {}], [{ owce: 1 }, { glina: 1 }, { zboze: 1 }, { gory: 1 }]]) illegal(s, 'offer', 0, { to: [1], give: { las: 1 }, get: bad });
  illegal(s, 'offer', 0, { to: [1], give: [{ las: 1 }, { zboze: 1 }], get: { owce: 1 } }, /not enough/); assert.deepEqual(R.apply(JSON.parse(JSON.stringify(o)), { type: 'refuse', player: 1, offer: 1 }), act(o, 'refuse', 1, { offer: 1 }), 'the same after saving'); for (const x of [o, both, price]) for (const p of [0, 1, 2]) for (const m of R.legal(x, p)) R.apply(x, m);
});
test('147: a wish may name a choice, too; one of the two goods ends it', () => {
  let s = act(main({}, [{ las: 1 }, { glina: 1 }, {}]), 'wish', 0, { get: [{ owce: 1 }, { glina: 1 }] }); illegal(s, 'wish', 0, { get: [{ glina: 1 }, { owce: 1 }] }, /nothing new/); s = act(act(act(s, 'offer', 0, { to: [1], give: { las: 1 }, get: { glina: 1 } }), 'accept', 1, { offer: 1 }), 'take', 0, { offer: 1, from: 1 }); assert.equal(s.wishes[0], null);
});
test('148: "what are you looking for?" stands beside an offer; asked again only when goods have moved or somebody else may trade', () => {
  const s = main({}, [{ las: 2, gory: 4 }, { owce: 2 }, { glina: 1 }]), ask = x => act(x, 'offer', 0, { to: [1, 2], give: null, get: null }), GIVE = { to: [1, 2], give: { las: 1 }, get: { owce: 1 } }; let q = ask(s); assert.ok(R.answered(q, 0) && R.answered(R.view(q, 0), 0) && !R.answered(q, 1)); illegal(q, 'offer', 0, { to: [1, 2], give: null, get: null }, /nothing has changed/);
  q = act(q, 'counter', 1, { offer: 1, give: { owce: 1 }, get: { las: 1 } }); const o = act(q, 'offer', 0, GIVE); assert.deepEqual(o.offers.map(x => x.id), [1, 2]); assert.deepEqual(o.offers[0].answers, q.offers[0].answers, 'the answers stay'); assert.deepEqual(act(o, 'offer', 0, { ...GIVE, get: { owce: 2 } }).offers.map(x => x.id), [1, 3]); illegal(o, 'offer', 0, { to: [1, 2], give: null, get: null }, /nothing has changed/);
  assert.deepEqual(act(q, 'take', 0, { offer: 1, from: 1 }).hands[0], { las: 1, gory: 4, owce: 1 }, 'an answer can be taken'); const t = act(act(o, 'accept', 1, { offer: 2 }), 'take', 0, { offer: 2, from: 1 }); assert.equal(t.offers.length, 0); assert.ok(!R.answered(t, 0)); ask(t);
  const bank = act({ ...o, map: { ...o.map, ports: [] } }, 'bank', 0, { give: 'gory', get: 'zboze' }); assert.ok(!R.answered(bank, 0)); assert.equal(ask(bank).offers.filter(R.silent).length, 1, 'the new question takes the place of the old one'); assert.ok(!R.answered(act(o, 'end', 0), 0));
});
test('151: no count of offers and wishes with bots only, ten a turn among people without a clock, thirty with one', () => {
  const many = o => { let s = main(o, [{ las: 1 }, { owce: 1 }, {}]), n = 0; for (; n < 40; n++) { if (!R.legal(s, 0).some(m => m.type === 'offer')) break; s = act(s, 'offer', 0, { to: [1], give: { las: 1 }, get: { owce: 1 + (n >> 1) } }); } return n; }; assert.deepEqual([many(), many({ loose: true }), many({ clock: 90 })], [10, 40, 30]);
  let t = main({ clock: 90 }); for (let i = 0; i < 30; i++) t = act(t, 'wish', 0, { get: { las: 1 + i % 2 } }); assert.throws(() => act(t, 'wish', 0, { get: { las: 1 } }), /too many wishes/);
  let s = main({ loose: true }); for (let i = 1; i < 9; i++) s = act(s, 'wish', 0, { get: { las: i } }); const old = { ...main() }; delete old.loose; delete old.stir; assert.equal(R.limit(old), 10, 'a game from before'); const asked = act({ ...old, hands: [{ las: 1 }, {}, {}] }, 'offer', 0, { to: [1, 2], give: null, get: null }); assert.ok(R.answered(asked, 0));
});

test('counteroffer alternatives are validated independently, and take requires a particular payable swap', () => {
  const s = main({}, [{ las: 2 }, { owce: 2, glina: 2 }, {}]);
  const o = act(s, 'offer', 0, { to: [1], give: { las: 1 }, get: null });
  const reply = (give, get) => act(o, 'counter', 1, { offer: 1, give, get });
  const give = [{ owce: 2 }, { glina: 1 }], get = { las: 1 };
  const a = reply(give, get);
  assert.deepEqual(a.hands, s.hands);
  assert.deepEqual(a.offers[0].answers[1], { give, get });
  assert.deepEqual(R.legal(a, 0).filter(m => m.type === 'take').map(m => m.give), give);
  illegal(a, 'take', 0, { offer: 1, from: 1 }, /say which/);
  illegal(a, 'take', 0, { offer: 1, from: 1, give: { owce: 1 } }, /say which/);
  illegal(o, 'counter', 1, { offer: 1, give: [give[0], give[0]], get });
  illegal(o, 'counter', 1, { offer: 1, give: [give[0], { las: 1 }], get });
  illegal(o, 'counter', 1, { offer: 1, give: [give[0], { gory: 1 }], get }, /not enough goods/);
  illegal(o, 'counter', 1, { offer: 1, give, get: [{ las: 1 }, { las: 2 }] }, /answer what was asked/);
  const t = act(a, 'take', 0, { offer: 1, from: 1, give: { glina: 1 } });
  assert.deepEqual(t.hands, [{ las: 1, glina: 1 }, { owce: 2, glina: 1, las: 1 }, {}]);
  assert.deepEqual(t.last[0], { type: 'take', player: 0, from: 1, offer: 1, give: { glina: 1 }, get });
});
