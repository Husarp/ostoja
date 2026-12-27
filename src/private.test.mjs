// What the others may know of a trade (round 79, points 299 and 300): the server sends every phone OstojaRules.view() of its own seat, and nothing else.
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js'; import './bots.js'; import './room.js';
const R = OstojaRules, GOODS = OstojaMoves.GOODS;
const game = (hands, more = {}) => { let s = R.create({ map: OstojaMap.make({ size: 'srednia', seed: 5 }), players: hands.length, seed: 2, ...more.make }); while (s.phase === 'start') s = R.apply(s, OstojaBots.choose(R.view(s, s.turn), 2)); return { ...s, phase: 'main', turn: 0, hands, known: hands.map(h => ({ ...h })), offers: [], undo: null, ...more.set }; };
const text = (s, p) => JSON.stringify(R.view(s, p));

test('299: a swap with the bank: whoever does it sees it, for the others there is none, and what they can be sure of shrinks', () => {
  const s = R.apply(game([{ las: 4, gory: 5 }, { owce: 1 }, {}]), { type: 'bank', player: 0, give: 'las', get: 'glina' }); assert.equal(R.view(s, 0).last[0].type, 'bank'); assert.deepEqual(R.view(s, 1).last, []); assert.equal(R.view(s, 1).counts[0], 6); assert.ok(!s.known[0].glina && !s.known[0].las); assert.ok(GOODS.every(k => (s.known[0][k] || 0) <= (s.hands[0][k] || 0)));
});
test('299: a market day: with or without a swap, the others get exactly the same', () => {
  const s = game([{ las: 4 }, { owce: 1 }, {}], { set: { phase: 'market', pending: [0, 1] } }), [yes, no] = [{ give: { las: 1 }, get: { gory: 1 } }, { give: null, get: null }].map(x => R.apply(s, { type: 'market', player: 0, ...x })); assert.equal(text(yes, 1), text(no, 1)); assert.equal(text(yes, 2), text(no, 2)); assert.deepEqual(R.view(yes, 0).last[0].get, { gory: 1 });
});
for (const visible of [false, true]) test(`300: a trade of two players ${visible ? 'with' : 'without'} the switch, as the third one gets it`, () => {
  let s = game([{ las: 3 }, { owce: 2 }, { gory: 1 }], { make: { visible } }); s = R.apply(s, { type: 'offer', player: 0, to: [1], give: { las: 1 }, get: { glina: 1 } }); assert.equal(R.view(s, 2).offers.length, +visible); assert.equal(R.view(s, 1).offers.length, 1); assert.equal(!!R.view(s, 2).same?.[0], false);
  s = R.apply(s, { type: 'counter', player: 1, offer: 1, give: { owce: 2 }, get: { las: 1 } }); const t = R.apply(s, { type: 'take', player: 0, offer: 1, from: 1 }), v = R.view(t, 2).last[0]; assert.deepEqual([v.type, v.player, v.from], ['take', 0, 1]); assert.deepEqual([v.give, v.get], visible ? [{ owce: 2 }, { las: 1 }] : [null, null]);
  for (const p of [0, 1]) assert.deepEqual(R.view(t, p).last[0].give, { owce: 2 }); assert.deepEqual(t.known, visible ? [{ las: 2, owce: 2 }, { las: 1 }, { gory: 1 }] : [{ las: 2 }, {}, { gory: 1 }]);
});
test('300: of an offer to several everybody sees the offer, but only its owner what the others would give', () => {
  let s = game([{ las: 3 }, { owce: 2 }, { gory: 1 }]); s = R.apply(s, { type: 'offer', player: 0, to: [1, 2], give: { las: 1 }, get: null }); s = R.apply(s, { type: 'counter', player: 1, offer: 1, give: { owce: 2 }, get: { las: 1 } });
  assert.deepEqual(R.view(s, 2).offers[0].answers, { 1: {} }); assert.deepEqual(R.view(s, 0).offers[0].answers[1].give, { owce: 2 }); assert.deepEqual(R.view(s, 1).offers[0].answers[1].give, { owce: 2 }); assert.deepEqual(R.heard(s, R.heard(s, { type: 'take', player: 0, from: 1, give: {}, get: {} }, 2), 2).give, null);
});
test('a game written down before the switch, and a room of before it, keep the trades private', () => { const { visible, ...s } = game([{ las: 1 }, {}, {}]); assert.equal(R.heard(s, { type: 'take', player: 0, from: 1, give: { las: 1 }, get: { owce: 1 } }, 2).give, null); });
test('300: online: the host sets the switch, everybody is told, and the game has it', () => {
  const { data, ticket } = OstojaRoom.make({ code: 'ACDEFG', name: 'Ola' }), out = []; const room = OstojaRoom.open(data, { send: (id, m) => out.push(m) }), { id } = room.hello({ t: 'hello', v: OstojaRoom.VERSION, ticket }); room.arrive(id); let n = 0; const tell = (t, more) => room.receive(id, JSON.stringify({ t, id: ++n, ...more }));
  assert.equal(data.set.visible, false); tell('set', { set: { visible: 'yes' } }); assert.equal(out.at(-1).why, 'bad'); tell('set', { set: { visible: true } }); assert.equal(out.filter(m => m.t === 'room').at(-1).set.visible, true); tell('seat', { seat: 1, bot: 2 }); tell('start'); assert.equal(data.state.visible, true);
});
test('9: a bot moves the same whatever two others have swapped: it is handed nothing it could tell them apart by', () => {
  const hands = [{ las: 3, zboze: 1 }, { owce: 2, glina: 2 }, { gory: 2, zboze: 3, las: 1 }], swapped = [{ owce: 1 }, { glina: 1 }].map(get => { let s = game(hands); s = R.apply(s, { type: 'offer', player: 0, to: [1], give: { las: 1 }, get }); s = R.apply(s, { type: 'accept', player: 1, offer: 1 }); s = R.apply(s, { type: 'take', player: 0, offer: 1, from: 1 }); return { ...s, turn: 2 }; });
  const seen = swapped.map(s => R.view(s, 2)); assert.equal(JSON.stringify(seen[0]), JSON.stringify(seen[1]));
  for (const level of [2, 3, 4]) assert.deepEqual(...seen.map(v => OstojaBots.choose(v, level)));
});
test('counteroffer alternatives follow trade visibility, and history records only the chosen swap', () => {
  for (const visible of [false, true]) {
    const s = game([{ las: 3 }, { owce: 2 }, {}], { make: { visible } });
    const o = R.apply(s, { type: 'offer', player: 0, to: [1, 2], give: null, get: { owce: 1 } });
    const get = [{ gory: 1 }, { las: 1 }];
    const a = R.apply(o, { type: 'counter', player: 1, offer: 1, give: { owce: 1 }, get });
    assert.deepEqual(R.view(a, 2).offers[0].answers[1], visible ? { give: { owce: 1 }, get } : {});
    assert.deepEqual(R.view(a, 0).offers[0].answers[1].get, get);
    assert.deepEqual(R.view(a, 0).last[0], { type: 'counter', player: 1, offer: 1, from: 0 });
    const t = R.apply(a, { type: 'take', player: 0, offer: 1, from: 1, get: { las: 1 } });
    assert.deepEqual(R.view(t, 2).last[0].get, visible ? { las: 1 } : null);
    assert.deepEqual(R.view(t, 1).last[0].get, { las: 1 });
  }
});
