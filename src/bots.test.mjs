import test from 'node:test'; import assert from 'node:assert/strict'; import { play } from '../tools/simulate.mjs';
const R = OstojaRules, B = OstojaBots, M = OstojaMoves, GOODS = M.GOODS, total = o => Object.values(o || {}).reduce((a, b) => a + b, 0), LIMIT = [0, 1, 2, 2, 3], sorted = o => o && Object.entries(o).sort();
const begun = (level, o = {}) => { let s = R.create({ map: OstojaMap.make({ seed: 7 }), players: 3, target: 20, seed: 3, ...o }); while (s.phase === 'start') s = R.apply(s, B.choose(R.view(s, s.turn), level, true)); return s; };
// A game in the middle of a turn of player 0 with these hands; everybody saw every good, so a level that counts knows them.
const main = (level, hands, o, more = {}) => ({ ...begun(level, o), phase: 'main', hands, known: hands.map(h => ({ ...h })), ...more });
// What a level knows, without the slips it makes in a game (choose(..., true)).
const choose = (s, p, level) => { const m = B.choose(R.view(s, p), level, true); if (m) R.apply(s, m); return m; };

// Looks on at the trading of one game: no more offers a turn than the level may make, never the same again after it came to nothing,
// and nobody is asked for goods they cannot have.
function onlooker(levels, seen) {
  const turns = new Map(), offers = new Map();
  return (s, m) => {
    const level = levels[m.player], offer = m.offer === undefined ? null : s.offers.find(o => o.id === m.offer);
    if (m.type === 'offer') {
      const key = JSON.stringify([sorted(m.give), sorted(m.get)]), turn = `${s.round},${s.turn},${m.player}`, list = turns.get(turn) || []; turns.set(turn, list);
      assert.ok(list.length < (m.player === s.turn ? LIMIT[level] : 1), `level ${level} makes too many offers in a turn`); for (const x of list) assert.ok(x.key !== key || x.traded, 'the same offer again in one turn: ' + key);
      const ways = m.get?.any ? [] : R.ways(m.get), n = m.get?.any || Math.min(...ways.map(total)), open = R.open(m); for (const q of m.to) { assert.ok(R.count(s, q) >= n, 'asked for more goods than the player holds'); if (level > 2 && !open) { const unseen = R.count(s, q) - total(s.known[q]); assert.ok(ways.some(w => Object.entries(w).every(([g, x]) => (s.known[q][g] || 0) + unseen >= x)), 'hard and master ask for a good the player cannot have'); } }
      if (!open && R.asks(m)) { seen.choice[level]++; assert.ok(level > 1, 'easy names one swap'); }
      if (level < 2) assert.ok(!open && total(m.give) === 1 && total(m.get) === 1, 'easy asks one for one'); if (open) seen.open[level]++;
      const o = { key, traded: false }; list.push(o); offers.set(s.nextOffer, o); seen.offer[level]++;
    }
    if (m.type === 'accept') seen.yes[level]++; if (m.type === 'take') { offers.get(m.offer).traded = true; seen.trade[levels[offer.from]]++; }
    if (m.type === 'counter') { seen.counter[level]++; if (level < 2) assert.ok(R.asks(offer), 'easy does not haggle'); }
  };
}

test('whole games: every move is legal, made from the view alone, the same view gives the same move, and offers are few, new and possible', () => {
  const zero = () => [0, 0, 0, 0, 0], seen = { offer: zero(), trade: zero(), open: zero(), choice: zero(), yes: zero(), counter: zero() }; let unseen = 0;
  for (const tradeRule of ['tura', 'wszyscy']) for (let i = 0; i < 10; i++) {
    let k = 0; const levels = Array.from({ length: 2 + i % 5 }, (_, p) => (p + i) % 5), look = onlooker(levels, seen);
    const o = play({ size: ['srednia', 'duza', 'ogromna'][i % 3], shape: OstojaMap.SHAPES[i % 4], levels, tradeRule, seed: 40 + i, extras: i % 2 > 0, more: i % 3 ? {} : { thief: true, knights: true }, each: (s, m, v) => {
      assert.ok(v.hands.every((h, p) => p === v.me ? h : h === null) && !('rng' in v)); look(s, m);
      if (['offer', 'counter', 'discard', 'market'].includes(m.type)) R.apply(s, m); else assert.ok(R.legal(s, m.player).some(x => JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(m).sort()) || m.kind === 'wozy' && x.kind === 'wozy' && JSON.stringify(Object.entries(x.get).sort()) === JSON.stringify(Object.entries(m.get).sort())), JSON.stringify(m));
      if (++k % 40 === 0) assert.deepEqual(B.choose(JSON.parse(JSON.stringify(v)), levels[m.player]), m);
      // Goods nobody saw change into others in every other hand: the view stays what it was, and so does the move.
      if (k % 25 === 0) { const hands = s.hands.map((h, q) => { if (q === m.player) return h; const out = { ...s.known[q] }, n = total(h) - total(out); for (let x = 0; x < n; x++) { const g = GOODS[(k + q + x) % 5]; out[g] = (out[g] || 0) + 1; } if (JSON.stringify(Object.entries(out).sort()) !== JSON.stringify(Object.entries(h).sort())) unseen++; return out; }), hidden = R.view({ ...s, hands }, m.player); assert.deepEqual(hidden, v); assert.deepEqual(B.choose(hidden, levels[m.player]), m); }
    } }); assert.ok(o.winner !== null || o.draw);
  }
  console.log('offers, trades, open questions, offers with a choice, yeses and answers with other goods by level:', JSON.stringify(seen), 'other hands tried:', unseen); assert.ok(unseen > 20);
  for (const level of [1, 2, 3, 4]) assert.ok(seen.offer[level] > (level > 1 ? 10 : 4) && seen.trade[level] > (level > 1 ? 3 : 0), `level ${level} trades`); assert.equal(seen.offer[0], 0); assert.ok(seen.yes[0] > 3, 'the weakest never asks, but it does agree'); assert.ok(seen.counter[2] + seen.counter[3] + seen.counter[4] > 5); assert.equal(seen.open[0] + seen.open[1], 0); assert.ok(seen.open[2] + seen.open[3] > 3); assert.ok(seen.choice[2] + seen.choice[3] + seen.choice[4] > 5, 'offers with a choice');
});
test('first village: normal and hard take a corner with good odds and different goods', () => {
  for (const level of [2, 3, 4]) for (let seed = 1; seed < 9; seed++) { const s = R.create({ map: OstojaMap.make({ seed }), players: 4, target: 20, seed }), b = R.board(s.map), sum = c => c.cells.reduce((a, f) => a + OstojaMap.pips(f.n), 0), all = [...b.g.corners.values()].map(sum).sort((x, y) => y - x), c = b.g.corners.get(B.choose(R.view(s, 0), level, true).place); assert.ok(sum(c) >= all[Math.floor(all.length * .2)], `level ${level}, map ${seed}: ${sum(c)}`); assert.ok(new Set(c.cells.map(f => f.t)).size >= 2); }
});
test('they win when they can', () => { for (const level of [2, 3, 4]) { const s = main(level, [{ gory: 3, zboze: 2 }, {}, {}], { target: 3 }), m = B.choose(R.view(s, 0), level); assert.equal(m.kind, 'miasto'); assert.equal(R.apply(s, m).over.winner, 0); } });
test('they swap with the bank only when it buys something', () => {
  for (const level of [2, 3, 4]) { const s = main(level, [{ gory: 3, zboze: 1, las: 4 }, {}, {}], { target: 3 }), bare = { ...s, map: { ...s.map, ports: [] } }, m = choose(bare, 0, level); assert.deepEqual([m.type, m.give, m.get], ['bank', 'las', 'zboze']); const poor = { ...bare, hands: [{ las: 4 }, {}, {}] }; assert.notEqual(choose(poor, 0, level).type, 'bank'); }
});
test('normal and hard ask the others before they pay the bank four for one; easy goes to the bank', () => {
  const hands = [{ gory: 3, zboze: 1, owce: 4 }, { las: 4, zboze: 2 }, { las: 2, zboze: 2 }];
  for (const level of [2, 3, 4]) { const s = main(level, hands), m = choose(s, 0, level); assert.equal(m.type, 'offer', 'level ' + level); assert.deepEqual(R.ways(m.get)[0], { zboze: 1 }); assert.ok(m.give === null || Object.keys(m.give).join() === 'owce', 'owce, or: what do you want for it?'); const gone = { ...s, made: [LIMIT[level], 0, 0] }; assert.equal(choose(gone, 0, level).type, 'bank', 'no offers left: the bank after all'); }
  assert.equal(choose(main(1, hands), 0, 1).type, 'bank');
});
test('normal and hard do not trade with a player close to winning', () => {
  for (const level of [2, 3, 4]) { let s = main(level, [{ las: 3, owce: 3 }, { las: 2, glina: 1, zboze: 1, gory: 2 }, {}], { target: 3 }); s = R.apply(s, { type: 'offer', player: 0, to: [1], give: { las: 3 }, get: { gory: 1 } }); assert.equal(B.choose(R.view(s, 1), level).type, 'refuse'); const own = main(level, [{ gory: 3, zboze: 1, owce: 4 }, { zboze: 2 }, { zboze: 2 }], { target: 3 }), m = choose(own, 0, level); assert.notEqual(m.type, 'offer', 'and do not ask them either'); }
});
test('a good offer is taken, a bad one refused', () => {
  for (const level of [0, 1, 2, 3, 4]) { const s = main(level, [{ zboze: 1 }, { gory: 3, zboze: 1, las: 1 }, {}]); const good = R.apply(s, { type: 'offer', player: 0, to: [1], give: { zboze: 1 }, get: { las: 1 } }), m = B.choose(R.view(good, 1), level); if (level > 1) assert.equal(m.type, 'accept', 'level ' + level); const t = main(level, [{ las: 1 }, { gory: 3, zboze: 1 }, {}]), bad = R.apply(t, { type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { gory: 2 } }); assert.equal(R.apply(bad, B.choose(R.view(bad, 1), level)).hands[1].gory, 3); }
});
test('of several answers to an own offer the best is taken, a poor one is left', () => {
  const offer = answers => [{ id: 1, from: 0, to: [1, 2], give: { owce: 1 }, get: { zboze: 1 }, answers }], hands = [{ gory: 3, zboze: 1, owce: 4 }, { zboze: 2, owce: 3 }, { zboze: 2, owce: 3 }], more = answers => ({ offers: offer(answers), made: [1, 0, 0], nextOffer: 2 });
  for (const level of [2, 3, 4]) {
    const s = main(level, hands, {}, more({ 1: { give: { zboze: 1 }, get: { owce: 3 } }, 2: { give: { zboze: 1 }, get: { owce: 1 } } })); assert.deepEqual(choose(s, 0, level), { type: 'take', player: 0, offer: 1, from: 2 }, 'level ' + level);
    const poor = main(level, hands, {}, more({ 1: { give: { zboze: 1 }, get: { owce: 4 } }, 2: 'nie' })); assert.notEqual(choose(poor, 0, level).type, 'take', 'four for one is what the bank takes');
  }
  // Not on turn: an own offer everybody has answered is closed, one way or the other.
  for (const level of [0, 1, 2, 3, 4]) { const s = { ...main(level, hands, { tradeRule: 'wszyscy' }, more({ 1: 'nie', 2: { give: { zboze: 1 }, get: { owce: 4 } } })), turn: 1 }; assert.deepEqual(choose(s, 0, level), { type: 'cancel', player: 0, offer: 1 }); }
});
test('what everybody refused is not offered again in that turn, nor anything meaner; who said no to a good is not asked for it again', () => {
  for (const level of [2, 3, 4]) {
    const hands = [{ gory: 3, zboze: 1, owce: 4 }, { las: 4, zboze: 2 }, { las: 2, zboze: 2 }], first = choose(main(level, hands), 0, level); assert.equal(first.type, 'offer');
    const said = main(level, hands, {}, { offers: [{ id: 1, from: 0, to: first.to, give: first.give, get: first.get, answers: Object.fromEntries(first.to.map(p => [p, 'nie'])) }], made: [1, 0, 0], nextOffer: 2 }), next = choose(said, 0, level);
    if (next.type === 'offer') { const g = Object.keys(first.give)[0], more = (next.give[g] || 0) > first.give[g]; assert.ok(more || !Object.keys(first.get).some(k => next.get[k]) || !next.to.some(p => first.to.includes(p)), JSON.stringify(next)); }
    assert.notEqual(next.type, 'cancel', 'the refused offer stays, so that it is remembered');
  }
});
test('"for one or two of anything": answered with that many goods the asker can use, never with the good offered', () => {
  for (const level of [2, 3, 4]) for (const any of [1, 2]) {
    let s = main(level, [{ las: 2, zboze: 2 }, { gory: 3, zboze: 1, owce: 3, glina: 2 }, { las: 1 }]); s = R.apply(s, { type: 'offer', player: 0, to: [1, 2], give: { zboze: 1 }, get: { any } }); const m = choose(s, 1, level);
    if (level === 2) assert.equal(m.type, 'counter', `level ${level}, ${any}`); if (m.type === 'counter') { assert.equal(total(m.give), any); assert.ok(!m.give.zboze && !m.give.gory, 'not the goods of its own town'); assert.deepEqual(m.get, { zboze: 1 }); }
    assert.equal(choose(s, 2, level).type, 'refuse', 'nothing to gain');
  }
  let s = main(1, [{ las: 2, zboze: 2 }, { gory: 3, zboze: 1, owce: 3 }, {}]); s = R.apply(s, { type: 'offer', player: 0, to: [1], give: { zboze: 1 }, get: { any: 1 } }); assert.ok(['refuse', 'counter'].includes(choose(s, 1, 1).type));
});
test('after a seven the goods of the next buy are kept; any hand gives exactly what is due', () => {
  for (const level of [0, 1, 2, 3, 4]) {
    const seven = hand => ({ ...main(level, [hand, {}, {}]), phase: 'discard', pending: [0] }); let m = choose(seven({ gory: 3, zboze: 2, owce: 6 }), 0, level); assert.deepEqual(m.give, { owce: 2 }, 'level ' + level);
    m = choose(seven({ owce: 15 }), 0, level); assert.deepEqual(m.give, { owce: 4 }); for (const hand of [{ las: 2, gory: 2, glina: 2, zboze: 1, owce: 1 }, { las: 20, gory: 1 }, { zboze: 9 }]) { const s = seven(hand); assert.equal(total(choose(s, 0, level).give), R.due(s, 0)); }
  }
});
test('hard and normal do not sit on a big hand: what the plan would change at the bank anyway is changed before a seven comes', () => {
  const hands = [{ gory: 1, owce: 10 }, {}, {}]; for (const level of [2, 3, 4]) { let s = main(level, hands), n = 0; for (let m = choose(s, 0, level); m.type !== 'end'; m = choose(s, 0, level)) { assert.equal(m.type, 'bank'); s = R.apply(s, m); assert.ok(++n < 4); } assert.ok(n > 0 && total(s.hands[0]) <= 8, 'level ' + level); }
  assert.equal(choose(main(1, [{ gory: 1, owce: 7 }, {}, {}]), 0, 1).type, 'end');
});
test('hard counts what everybody saw: it does not ask a player who cannot have the good, and without the count it still plays', () => {
  const hands = [{ gory: 3, zboze: 1, owce: 4 }, { las: 4, zboze: 2 }, { las: 2, zboze: 2 }], m = choose(main(3, hands), 0, 3); assert.equal(m.type, 'offer');
  const none = main(3, hands, {}, { known: [hands[0], { las: 4, glina: 2 }, { las: 2, owce: 2 }] }), n = choose(none, 0, 3); assert.ok(n.type !== 'offer' || !n.get.zboze, 'everybody was seen to hold other goods');
  for (const level of [3, 4]) { const old = main(level, hands); delete old.known; assert.ok(choose(old, 0, level), 'a game from before the count'); }
});
test('trade between everybody: a player not on turn makes at most one offer, and only now and then', () => {
  let asked = 0; for (const level of [0, 1, 2, 3, 4]) for (let round = 1; round < 7; round++) { const s = { ...main(level, [{ las: 2 }, { gory: 3, zboze: 1, owce: 4 }, { las: 2, zboze: 2, glina: 1 }], { tradeRule: 'wszyscy' }), round }, m = choose(s, 1, level); assert.ok(m === null || m.type === 'offer' && level > 1); if (m) { asked++; assert.equal(choose(R.apply(s, m), 1, level)?.type ?? null, null); } } assert.ok(asked > 0 && asked < 20);
});
test('the thief goes to others, not to oneself', () => {
  for (const level of [2, 3, 4]) for (let seed = 1; seed < 7; seed++) { const s0 = begun(level, { map: OstojaMap.make({ seed }), thief: true }), s = { ...s0, phase: 'thief', hands: [{}, { las: 3 }, { las: 3 }] }, l = R.legal(s, 0), m = B.choose(R.view(s, 0), level); if (l.some(x => x.from !== null)) assert.ok(m.from !== null); }
});
const share = (a, b, games, o = {}) => { let won = 0; for (let i = 0; i < games; i++) { const levels = [0, 1, 2, 3].map(p => (p + i) % 2 ? b : a), r = play({ levels, seed: 900 + (i >> 1), shape: OstojaMap.SHAPES[(i >> 1) % 4], ...o }); if (levels[r.winner] === a) won++; } return won / games; };
test('every level beats the one below (seats swapped on every map)', () => {      // games are short, so luck counts for much; the wide limits are for the few games here, the measured shares stand in src/bots.js
  const won = [[1, 0, 120], [2, 1, 80], [3, 2, 100], [4, 3, 120]].map(([a, b, n]) => share(a, b, n, { size: 'duza' })); console.log('easy over very easy, normal over easy, hard over normal, master over hard:', won.join(', ')); [.52, .65, .56, .5].forEach((x, i) => assert.ok(won[i] > x, `level ${i + 1}: ${won[i]}`));
});
test('a move of the best levels on the biggest map takes well under 50 ms', () => { for (const level of [3, 4]) { const o = play({ size: 'ogromna', levels: Array(4).fill(level), seed: 3, extras: true }); console.log(`level ${level}: mean ${(o.spent / o.moves).toFixed(2)} ms, slowest ${o.slowest.toFixed(0)} ms`); assert.ok(o.spent / o.moves < 20); } });
test('the weakest level builds on and never gets stuck: games of nobody else end in the usual time, and nobody sits on a heap of goods', () => {
  for (const tradeRule of ['tura', 'wszyscy']) for (let i = 0; i < 12; i++) { let most = 0; const o = play({ levels: Array(2 + i % 4).fill(0), seed: 70 + i, size: ['srednia', 'duza'][i % 2], shape: OstojaMap.SHAPES[i % 4], tradeRule, extras: i % 3 > 0, each: s => { most = Math.max(most, total(s.hands[s.turn])); } }); assert.equal(o.reason, 'cel'); assert.ok(o.rounds < 45, `${o.rounds} rounds`); assert.ok(most < 30, `${most} goods`); }
});
test('147: bots understand an offer with a choice: they name the way that suits them, and say no when none does', () => {
  for (const level of [0, 1, 2, 3, 4]) {
    const s = main(level, [{ zboze: 1 }, { gory: 3, zboze: 1, las: 1, owce: 1 }, {}]), m = choose(R.apply(s, { type: 'offer', player: 0, to: [1], give: { zboze: 1 }, get: [{ las: 1 }, { gory: 1 }] }), 1, level); if (level > 1) { assert.equal(m.type, 'counter', 'level ' + level); assert.deepEqual([m.give, m.get], [{ las: 1 }, { zboze: 1 }], 'not the stone of its own town'); } else assert.ok(['counter', 'refuse'].includes(m.type));
    const other = main(level, [{ zboze: 1, glina: 1 }, { gory: 3, zboze: 1, las: 1 }, {}]), n = choose(R.apply(other, { type: 'offer', player: 0, to: [1], give: [{ glina: 1 }, { zboze: 1 }], get: { las: 1 } }), 1, level); if (level > 1) assert.deepEqual([n.type, n.get], ['counter', { zboze: 1 }], 'level ' + level);
    const none = main(level, [{ zboze: 1 }, { gory: 3, zboze: 2 }, {}]); assert.notDeepEqual(choose(R.apply(none, { type: 'offer', player: 0, to: [1], give: { zboze: 1 }, get: [{ gory: 1 }, { las: 1 }] }), 1, level).give, { gory: 1 });
  }
});
test('152: a bot asks for a fair price and may ask for several different goods', () => {
  const count = o => Object.values(o || {}).reduce((a, n) => a + n, 0);
  const ask = (level, mine, his, get) => {
    const s = main(2, [mine, his, {}]);
    return [s, choose(R.apply(s, { type: 'offer', player: 0, to: [1], give: null, get }), 1, level)];
  };
  for (const level of [2, 3, 4]) {
    const town = { gory: 3, zboze: 2 };
    const [rich, costly] = ask(level, { owce: 9 }, town, { zboze: 1 });
    assert.ok(costly.type === 'refuse' || count(costly.get) < R.rate(rich, 0, 'owce'), 'the bank would be cheaper');
    const [, poor] = ask(level, { owce: 2 }, town, { zboze: 1 });
    assert.ok(poor.type === 'refuse' || count(poor.get) <= 2, 'nobody is asked for more than they hold');
    const [, cheap] = ask(level, { gory: 2, zboze: 2 }, { gory: 2, zboze: 2, owce: 4 }, { owce: 2 });
    assert.equal(cheap.type, 'counter');
    assert.deepEqual(cheap.give, { owce: 2 });
  }
  const [, mixed] = ask(3, { las: 6, glina: 2, owce: 1, gory: 2 }, { zboze: 3, gory: 3, owce: 1 }, { zboze: 1 });
  assert.equal(mixed.type, 'counter');
  assert.ok(Object.keys(mixed.get).length > 1 && count(mixed.get) >= 3);
});
test('329: the lower levels slip like people do: a turn without building, a middling first place; the master never, and nobody misses a win', () => {
  const ends = [0, 1, 2, 3, 4].map(level => { let n = 0; for (let round = 1; round <= 60; round++) if (B.choose(R.view({ ...main(2, [{ gory: 3, zboze: 2 }, {}, {}]), round }, 0), level).type === 'end') n++; return n / 60; }); console.log('turns gone by with a town in the hand, by level:', ends.map(x => x.toFixed(2)).join(' '));
  assert.ok(ends[0] > .3 && ends[1] > .2 && ends[2] > .08 && ends[0] < .6, ends.join(' ')); assert.ok(ends[2] > ends[4]); assert.equal(ends[4], 0);
  for (const level of [0, 1, 2, 3, 4]) for (let round = 1; round < 20; round++) { const s = { ...main(2, [{ gory: 3, zboze: 2 }, {}, {}], { target: 3 }), round }; assert.equal(R.apply(s, B.choose(R.view(s, 0), level)).over?.winner, 0, 'level ' + level); }
  const dots = [0, 1, 2, 3, 4].map(level => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const s = R.create({ map: OstojaMap.make({ seed }), players: 4, target: 20, seed }), c = R.board(s.map).g.corners.get(B.choose(R.view(s, 0), level).place); n += c.cells.reduce((a, f) => a + OstojaMap.pips(f.n), 0); } return n / 40; }); console.log('dots of the first village, by level:', dots.map(x => x.toFixed(1)).join(' ')); assert.ok(dots[0] < dots[2] && dots[2] < dots[4] && dots[0] > 5);
});
test('a bot can take the payable alternative in a counteroffer', () => {
  const s = main(2, [{ gory: 3, zboze: 1, las: 1, owce: 1 }, { zboze: 1 }, {}]);
  const o = R.apply(s, { type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { zboze: 1 } });
  const a = R.apply(o, { type: 'counter', player: 1, offer: 1, give: { zboze: 1 }, get: [{ glina: 2 }, { las: 1 }] });
  assert.deepEqual(choose(a, 0, 2), { type: 'take', player: 0, offer: 1, from: 1, get: { las: 1 } });
});

test('619: a bot compares all replies before trading and may use a reply after the human deadline', () => {
  const pending = { id: 1, from: 0, to: [1, 2], give: { owce: 1 }, get: { zboze: 1 }, answers: { 1: { give: { zboze: 1 }, get: { owce: 1 }, yes: true } } };
  const s = main(2, [{ gory: 3, zboze: 1, owce: 4 }, { zboze: 1 }, { zboze: 1 }], {}, { offers: [pending], made: [1, 0, 0], nextOffer: 2 });
  assert.notEqual(choose(s, 0, 2)?.type, 'take');
  const late = B.choose(R.view(s, 0), 2, true, pending.id);
  assert.deepEqual(late, { type: 'take', player: 0, offer: 1, from: 1 });
  const answered = R.apply(s, { type: 'accept', player: 2, offer: 1 });
  assert.equal(choose(answered, 0, 2)?.type, 'take');
});

test('620: bots consider a mixed surplus and cannot counter with a bank-equivalent price', () => {
  for (const level of [0, 1, 2, 3, 4]) {
    const goods = { las: 1, owce: 1, gory: 1 };
    const s = main(2, [goods, { glina: 4 }, {}]);
    const o = R.apply(s, { type: 'offer', player: 0, to: [1], give: goods, get: { glina: 1 } });
    assert.equal(choose(o, 1, level).type, 'accept', 'the bundle is worth keeping');
    const t = main(2, [{ owce: 9 }, { zboze: 2, gory: 3 }, {}]);
    const q = R.apply(t, { type: 'offer', player: 0, to: [1], give: null, get: { zboze: 1 } });
    const answer = choose(q, 1, level);
    if (answer.type === 'counter') assert.ok(answer.get.owce < R.rate(q, 0, 'owce'), 'a bank-equivalent price is pointless');
  }
});
