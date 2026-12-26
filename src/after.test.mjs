// After a win (PLAN 321, 323): the others play on for the next places while the winner watches; and "Draw possible": the round is played to its end. The rules, and rooms with two people and bots.
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js'; import './bots.js'; import './room.js';
const R = OstojaRules, M = OstojaMoves, B = OstojaBots, Room = OstojaRoom, RICH = { las: 9, gory: 9, glina: 9, zboze: 9, owce: 9 };
const THREE = { scoring: 'wlasne', values: { wies: 1, miasto: 3, droga: 2, porty: 2, kronika: 1 } };      // a town for three points: these games have points of their own
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const act = (s, type, player, more) => R.apply(s, { type, player, ...more }), illegal = (s, type, player, more, why = /Illegal move/) => assert.throws(() => act(s, type, player, more), why);
// Everybody has two villages; three points away from the goal with a town (village 1, town 3).
const main = (o = {}, hands) => { let s = R.create({ map: OstojaMap.make({ seed: 5 }), players: 3, target: 4, seed: 3, ...THREE, ...o }); while (s.phase === 'start') { const l = R.legal(s, s.turn); s = R.apply(s, l[Math.floor(l.length * .37)]); } return freeze({ ...s, phase: 'main', hands: hands || s.hands.map(() => RICH) }); };
const town = s => act(s, 'build', s.turn, { kind: 'miasto', place: R.places(s, s.turn, 'miasto')[0].id });
const quietRoll = s => { for (let rng = 1; ; rng++) { const n = act({ ...s, rng }, 'roll', s.turn); if (n.dice[0] + n.dice[1] !== 7) return n; } }, turn = s => act(quietRoll(s), 'end', s.turn);

test('321: the winner keeps the first place and watches; the turn goes on to the next one', () => {
  const won = freeze(town(main())); assert.deepEqual([won.over.winner, won.over.places, won.over.reason], [0, [1, 2, 2], 'cel']); assert.ok(R.goesOn(won)); assert.throws(() => R.proceed(main()), /Illegal/);
  const s = freeze(R.proceed(won)); assert.equal(s.over, null); assert.deepEqual(s.won, [{ player: 0, place: 1, points: 4 }]); assert.equal(s.turn, 1); assert.equal(s.phase, 'roll'); assert.equal(s.round, won.round); assert.deepEqual(s.hands[0], {}); assert.equal(s.map.houses.filter(h => h.team === 0).length, 2, 'their homes stay');
  assert.deepEqual(R.legal(s, 0), []); illegal(s, 'wish', 0, { get: { las: 1 } }, /already won/); illegal(s, 'roll', 0); assert.equal(B.choose(R.view(s, 0), 2), null);
  const r = quietRoll(s); illegal(r, 'offer', 1, { to: [0], give: { las: 1 }, get: { owce: 1 } }); assert.deepEqual(R.partners(r, 1), [2]); assert.deepEqual(R.partners({ ...r, fair: true }, 2), [1]); assert.deepEqual(R.partners(r, 0), []);
  const t = turn(turn(s)); assert.equal(t.turn, 1, 'the watcher is skipped'); assert.equal(t.round, s.round + 1, 'a new round all the same, though the first seat only watches');
});
test('321: a watcher harvests nothing, and nobody waits for them after a seven', () => {
  let s = R.proceed(town(main())); for (let i = 0; i < 40; i++) { s = act(s, 'roll', s.turn); const h = s.last.find(e => e.type === 'harvest'); assert.deepEqual(h.got[0], {}); assert.ok(!s.pending.includes(0)); assert.deepEqual(s.hands[0], {}); s = { ...s, phase: 'main', pending: [], hands: [{}, RICH, RICH] }; s = act(s, 'end', s.turn); }
});
test('427: a watcher sees only the current hand as turns change; whoever plays sees only their own', () => {
  const started = R.proceed(town(main({ tales: true, awards: true })));
  const s = { ...started, tales: [{}, { wozy: 2 }, { kronika: 1 }] };
  const v = R.view(s, 0);
  assert.deepEqual(v.hands, [s.hands[0], s.hands[1], null]);
  assert.deepEqual(v.tales, [{}, { wozy: 2 }, null]);
  const next = R.view({ ...s, turn: 2 }, 0);
  assert.deepEqual(next.hands, [s.hands[0], null, s.hands[2]]);
  assert.deepEqual(next.tales, [{}, null, { kronika: 1 }]);
  assert.deepEqual(R.view(R.stop(s), 0).hands, [s.hands[0], null, null]);
  for (const p of [1, 2]) {
    const own = R.view(s, p);
    assert.ok(own.hands.every((h, i) => (h === null) === (i !== p)));
    assert.ok(own.tales.every((h, i) => (h === null) === (i !== p)));
  }
  assert.equal(v.counts[1], 45); assert.ok(v.map.houses.length); assert.equal(v.turn, 1); assert.ok(!('rng' in v));
});
test('321: the second one ends a game of three, the places are final; a game of two cannot go on', () => {
  const s = R.proceed(town(main())), end = town({ ...s, phase: 'main', turn: 2 }); assert.equal(end.over.reason, 'cel'); assert.deepEqual(end.over.places, [1, 3, 2]); assert.deepEqual([end.over.winner, end.over.best, end.over.draw], [0, [0], false]); assert.ok(!R.goesOn(end));
  assert.ok(!R.goesOn(town(main({ players: 2 }))));
  const four = R.proceed(town(main({ players: 4 }))), next = town({ ...four, phase: 'main', turn: 3 }); assert.equal(next.over, null); assert.deepEqual(next.last.at(-1), { type: 'won', player: 3, place: 2 }); assert.equal(next.turn, 1); assert.equal(next.undo, null);
  const stop = R.stop({ ...next, map: M.build(next.map, 2, 'miasto', R.places({ ...next, turn: 2 }, 2, 'miasto')[0]) }); assert.equal(stop.over.reason, 'koniec'); assert.deepEqual(stop.over.places, [1, 4, 3, 2]); assert.throws(() => R.stop(main()), /Illegal/);
});
test('321: until it is decided nobody’s points are sent but the winner’s', () => {
  const won = R.hold(town(main({ tales: true }))); for (const p of [0, 1, 2]) { const { over } = R.view(won, p); assert.deepEqual(over.points, [4, null, null]); assert.ok(!('places' in over) && !('kronika' in over)); }
  assert.deepEqual(R.view(R.close(won), 1).over.points, [4, 2, 2]); assert.ok(!('open' in R.close(won).over));
});
test('323: draw possible: the round is played to its end, everybody with the points shares the win', () => {
  let s = town(main({ even: true })); assert.equal(s.over, null); assert.ok(R.undoable(s, 0)); s = act(s, 'end', 0); s = town({ ...quietRoll(s), hands: s.hands }); assert.equal(s.over, null); s = act(s, 'end', 1); assert.equal(s.over, null, 'the third one has their turn');
  s = act(quietRoll(s), 'end', 2); assert.deepEqual([s.over.reason, s.over.winner, s.over.draw, s.over.best, s.over.places], ['cel', null, true, [0, 1], [1, 1, 3]]); assert.ok(!R.goesOn(s), 'one is left');
  let one = act(town(main({ even: true })), 'end', 0); one = turn(turn(one)); assert.deepEqual([one.over.winner, one.over.draw, one.over.places], [0, false, [1, 2, 2]]); const on = R.proceed(one); assert.equal(on.turn, 1); assert.equal(on.round, one.round);
  // the last of the round reaches it: the end comes with the end of that turn
  const last = act(town({ ...main({ even: true }), turn: 2 }), 'end', 2); assert.equal(last.over.winner, 2);
});
test('323 with 321: those who tie on the way share the next place', () => {
  let s = act(town(main({ players: 5, even: true })), 'end', 0); while (!s.over) s = turn(s); s = R.proceed(s); assert.equal(s.turn, 1);
  for (const p of [1, 2]) s = act(town({ ...quietRoll(s), hands: s.hands.map((h, i) => i ? RICH : {}) }), 'end', p); s = turn(turn(s)); assert.equal(s.over, null); assert.deepEqual(s.won.map(w => [w.player, w.place]), [[0, 1], [1, 2], [2, 2]]); assert.equal(s.turn, 3);
});
// Bots play whole games down to the last place.
const play = s => { const asked = new Set(); for (let n = 0; !s.over; n++) { assert.ok(n < 30000, 'it ends'); const t = `${s.round},${s.turn}`; if (R.everyone(s) && s.phase === 'main' && !asked.has(t)) { asked.add(t); for (let q = 0; q < s.players; q++) if (q !== s.turn && s.phase === 'main') { const m = B.choose(R.view(s, q), 1); if (m) s = R.apply(s, m); } continue; } const p = R.waiting(s)[0]; assert.ok(!R.watching(s, p)); s = R.apply(s, B.choose(R.view(s, p), n % 9 ? 1 : 4)); for (const w of s.won || []) assert.deepEqual(s.hands[w.player], {}); } return s; };
for (const [players, o] of [[3, {}], [4, { tales: true, awards: true, tradeRule: 'wszyscy' }], [4, { tales: true, awards: true, even: true }], [5, { awards: true, early: true }]]) test(`321: ${players} bots play on to the last place (${Object.keys(o)})`, () => {
  let s = play(R.create({ map: OstojaMap.make({ seed: 11, size: 'srednia' }), players, target: 7, seed: 5, loose: true, ...THREE, ...o })), first = s.over.best, places = 0; assert.equal(s.over.reason, 'cel');
  if (R.goesOn(s)) { s = play(R.proceed(s)); assert.deepEqual(s.over.best, first); for (const p of first) assert.equal(s.over.places[p], 1); places = s.over.places.length; assert.equal(s.over.places.filter(x => x === 1).length, first.length); assert.ok(s.won.length > first.length || s.over.reason !== 'cel'); assert.equal(places, players); }
});

// ---- a room: Ola is the host, two more people and bots
function table(people, bots, set = {}) {
  const h = { t: 1e12, inbox: new Map(), faults: [], ids: new Map() }; let r = 1; const random = () => { r = r + 0x6D2B79F5 | 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
  const link = { send: (id, m) => { if (!h.inbox.has(id)) h.inbox.set(id, []); h.inbox.get(id).push(JSON.parse(JSON.stringify(m))); }, fault: (p, e) => h.faults.push([p, e.message]), now: () => h.t, random };
  h.room = Room.open(Room.make({ code: 'ACDEFG', name: 'Ola', now: h.t }).data, link); h.room.arrive(1); h.restart = () => { h.room = Room.open(JSON.parse(JSON.stringify(h.room.data)), link); };
  h.say = (id, t, more = {}) => { const n = (h.ids.get(id) || 0) + 1; h.ids.set(id, n); h.room.receive(id, JSON.stringify({ t, id: n, ...more })); return h.inbox.get(id).findLast(m => (m.t === 'ok' || m.t === 'no') && m.id === n); }; h.last = (id, t) => h.inbox.get(id).findLast(m => m.t === t);
  h.ids_ = [1]; for (let i = 1; i < people; i++) { const { id } = h.room.hello({ t: 'hello', v: Room.VERSION, name: `G${i}`, ticket: Room.newTicket(), join: true }); h.room.arrive(id); assert.equal(h.say(1, 'let', { who: id, in: true }).t, 'ok'); h.ids_.push(id); } for (let i = 0; i < bots; i++) h.say(1, 'seat', { seat: people + i, bot: 1 });
  assert.equal(h.say(1, 'set', { set: { size: 'srednia', seed: 7, tales: false, awards: false, clock: 0, ...THREE, ...set } }).t, 'ok'); assert.equal(h.say(1, 'start').t, 'ok'); h.seat = id => h.room.data.seats.findIndex(s => s.who === id);
  h.play = (until = () => false) => { for (let i = 0; h.room.data.phase === 'game' && !until(h.room.data.state); i++) { assert.ok(i < 20000, 'the game ends'); let moved = false; for (const id of h.ids_) { const seat = h.seat(id); if (seat < 0 || h.room.data.phase !== 'game' || !R.waiting(h.room.data.state).includes(seat)) continue; const m = B.choose(R.view(h.room.data.state, seat), 2); if (!m) continue; h.t += 300; assert.equal(h.say(id, 'move', { move: m }).t, 'ok'); moved = true; } if (!moved) { const at = h.room.next(); assert.ok(at < Infinity); h.t = Math.max(h.t, at); h.room.tick(); } } };
  // this seat wins now: it is on turn, with one town to build
  h.win = seat => { const s = h.room.data.state, p = R.points(s, seat); let main = s; h.play(x => x.phase !== 'start'); main = h.room.data.state; h.room.data.state = { ...main, phase: 'main', turn: seat, pending: [], offers: [], target: R.points(main, seat) + 2, hands: main.hands.map((x, i) => i === seat ? RICH : x) }; const m = { type: 'build', kind: 'miasto', place: R.places(h.room.data.state, seat, 'miasto')[0].id }, id = h.room.data.seats[seat].who; if (id) assert.equal(h.say(id, 'move', { move: m }).t, 'ok'); return p; };
  return h;
}
test('321 in a room: the others vote, the host sees how many and decides; the winner watches', () => {
  const h = table(3, 1), [, b, c] = h.ids_; h.win(1); assert.equal(h.room.data.phase, 'over'); const ask = id => h.last(id, 'room').ask;
  assert.deepEqual(ask(1), { yes: 0, no: 0, wait: 1, may: false, mine: null }); assert.deepEqual(ask(b), { may: false, mine: null }, 'the winner has no vote'); assert.deepEqual(ask(c), { may: true, mine: null }); for (const id of h.ids_) assert.deepEqual(h.last(id, 'view').view.over.points.map(x => x === null), [true, false, true, true]);
  assert.equal(h.say(b, 'vote', { yes: true }).why, 'bad'); assert.equal(h.say(c, 'vote', { yes: 1 }).why, 'bad'); assert.equal(h.say(c, 'vote', { yes: false }).t, 'ok'); assert.equal(ask(1).no, 1); assert.equal(h.say(c, 'vote', { yes: true }).t, 'ok'); assert.deepEqual([ask(1).yes, ask(1).no, ask(1).wait, ask(c).mine], [1, 0, 0, true]);
  for (const t of ['on', 'stop']) assert.equal(h.say(c, t).why, 'host'); h.restart(); h.room.lost(c); h.room.arrive(c); assert.equal(h.last(c, 'room').ask.mine, true, 'back after a break: the vote stands'); assert.equal(h.last(c, 'view').view.over.open, true);
  assert.equal(h.say(1, 'on').t, 'ok'); assert.equal(h.room.data.phase, 'game'); assert.equal(ask(1), undefined); const v = h.last(b, 'view').view; assert.equal(v.over, null); assert.equal(v.won[0].player, 1); assert.deepEqual(v.hands, h.room.data.state.hands.map((hand, i) => i === 1 || i === v.turn ? hand : null), 'the winner sees the active hand'); assert.deepEqual(h.last(c, 'view').view.hands.map(Boolean), [false, false, true, false], 'whoever plays only their own'); assert.equal(h.say(b, 'hold', { on: true }).why, 'phase'); assert.equal(h.say(b, 'vote', { yes: true }).why, 'phase');
  h.room.data.state = { ...h.room.data.state, target: 6 }; h.play(); const { over } = h.room.data.state; assert.equal(over.places[1], 1); assert.equal(over.winner, 1); assert.ok(over.points.every(Number.isInteger)); assert.equal(h.last(c, 'view').view.over.points.includes(null), false); assert.equal(h.say(1, 'again').t, 'ok'); assert.deepEqual(h.faults, []);
});
test('383: what somebody said is secret in the data too: the host gets only counts, the others nothing at all, not even that somebody voted; bots do not count', () => {
  const h = table(5, 2), [, b, c, d, e] = h.ids_; h.win(1); const ask = id => h.last(id, 'room').ask, many = id => h.inbox.get(id).length; assert.deepEqual(ask(1), { yes: 0, no: 0, wait: 3, may: false, mine: null });
  const before = [b, d, e].map(many); assert.equal(h.say(c, 'vote', { yes: false }).t, 'ok'); assert.deepEqual([b, d, e].map(many), before, 'nobody else hears of it'); assert.deepEqual(ask(1), { yes: 0, no: 1, wait: 2, may: false, mine: null }); assert.deepEqual(ask(c), { may: true, mine: false });
  h.say(d, 'vote', { yes: true }); assert.deepEqual(ask(1), { yes: 1, no: 1, wait: 1, may: false, mine: null }); h.room.lost(e); h.room.arrive(e); assert.deepEqual(ask(e), { may: true, mine: null }); for (const id of h.ids_) for (const m of h.inbox.get(id)) assert.ok(!('votes' in m) && (id === 1 || !m.ask || !('yes' in m.ask || 'no' in m.ask || 'wait' in m.ask)));
  h.say(1, 'leave'); const next = h.room.data.host; assert.notEqual(next, 1); if (h.room.data.votes) for (const id of [b, c, d, e]) assert.equal('yes' in ask(id), id === next, 'the counts go with the host'); assert.deepEqual(h.faults, []);
});
test('321 in a room: the host says it is over, at once or later; then everybody sees the points', () => {
  const h = table(2, 2); h.win(1); assert.equal(h.say(1, 'stop').t, 'ok'); assert.equal(h.room.data.phase, 'over'); assert.ok(h.last(2, 'view').view.over.points.every(Number.isInteger)); assert.equal(h.last(1, 'room').ask, undefined); assert.equal(h.say(1, 'on').why, 'phase');
  const k = table(2, 2); assert.equal(k.say(1, 'stop').why, 'phase', 'not in a game nobody has won'); k.win(1); k.say(1, 'on'); assert.equal(k.say(2, 'stop').why, 'host'); assert.equal(k.say(1, 'stop').t, 'ok'); assert.equal(k.room.data.phase, 'over'); assert.equal(k.room.data.state.over.reason, 'koniec'); assert.equal(k.room.data.state.over.places[1], 1); assert.deepEqual([...h.faults, ...k.faults], []);
});
test('321, 463 in a room: leaving a vote still finishes it; if only bots would play on the game waits', () => {
  const h = table(2, 2); h.win(1); h.say(1, 'leave'); assert.equal(h.last(2, 'room').ask, undefined, 'only the winner is left'); assert.ok(h.last(2, 'view').view.over.points.every(Number.isInteger));
  const k = table(2, 2); k.win(1); k.say(1, 'on'); k.say(1, 'leave'); assert.equal(k.room.data.phase, 'game'); assert.equal(k.last(2, 'room').paused, true); k.room.arrive(1); assert.equal(k.last(2, 'room').paused, undefined);
  const w = table(2, 2); w.win(0); assert.equal(w.last(2, 'room').ask.may, true); w.say(2, 'vote', { yes: true }); w.say(1, 'on'); assert.equal(w.room.data.phase, 'game', 'the host has won and lets the others play'); w.say(2, 'leave'); assert.equal(w.room.data.phase, 'game'); assert.equal(w.last(1, 'room').paused, true); w.room.arrive(2); assert.equal(w.last(1, 'room').paused, undefined);
  const one = table(1, 3); one.win(0); assert.equal(one.last(1, 'room').ask, undefined, 'won against bots'); assert.ok(one.last(1, 'view').view.over.points.every(Number.isInteger)); assert.deepEqual([...h.faults, ...k.faults, ...w.faults, ...one.faults], []);
});
test('283, 321: after a win nobody comes in, so nobody new gets a vote or a seat; the vote and the ones who left survive a restart', () => {
  const h = table(3, 1), knock = () => h.room.hello({ t: 'hello', v: Room.VERSION, name: 'N', ticket: Room.newTicket(), join: true }); h.win(1); assert.ok(h.room.data.votes); assert.deepEqual([h.last(1, 'room').door, h.last(1, 'room').ask.wait], [undefined, 1]);
  assert.equal(knock().bye, 'started'); for (const [t, more] of [['let', { who: 9, in: true }], ['out', { who: 3 }], ['lock', { on: true }], ['seat', { seat: 3, bot: null }]]) assert.equal(h.say(1, t, more).why, 'started', t); assert.equal(h.room.data.people.length, 3);
  h.say(3, 'vote', { yes: true }); const ask = h.last(3, 'room').ask; h.restart(); h.room.arrive(3); assert.deepEqual(h.last(3, 'room').ask, ask); h.room.arrive(1);
  h.say(1, 'again'); assert.equal(h.last(1, 'room').ask, undefined); const { id } = knock(); h.room.arrive(id); const r = h.last(1, 'room'); assert.deepEqual([r.door.length, r.ask], [1, undefined]); h.restart(); assert.deepEqual(h.room.here().includes(id), true); assert.equal(h.say(1, 'let', { who: id, in: true }).t, 'ok'); assert.ok(h.seat(id) >= 0); assert.deepEqual(h.faults, []);
});
test('323 in a room: the switch reaches the game', () => { assert.equal(table(2, 1).room.data.state.even, undefined); const h = table(2, 1, { even: true }); assert.equal(h.room.data.state.even, true); h.win(0); assert.equal(h.room.data.phase, 'game', 'the round goes on'); h.play(); assert.ok(h.room.data.state.over.best.includes(0)); });
test('426: with the switch off a seven takes nothing, the market day comes at once; the table and the bots know it; a normal game stays as it was', () => {
  assert.equal('safe' in R.create({ map: OstojaMap.make({ seed: 3 }), players: 3 }), false); const h = table(2, 1, { toll: false }), h0 = table(2, 1); assert.equal(h.room.data.state.safe, true); assert.equal(h0.room.data.state.safe, undefined);
  let seen = 0; for (let rng = 1; rng < 400 && seen < 3; rng++) for (const safe of [true, undefined]) {
    const s = { ...main(), phase: 'roll', turn: 0, rng, safe, hands: [{ las: 12 }, { gory: 14 }, { las: 1 }] }, a = R.apply(s, { type: 'roll', player: 0 }); if (a.dice[0] + a.dice[1] !== 7) continue; seen++;
    assert.equal(a.phase, safe ? 'market' : 'discard'); if (safe) { assert.deepEqual(a.hands.slice(0, 2), s.hands.slice(0, 2)); assert.equal(R.view(a, 1).safe, true); }
  } assert.ok(seen >= 2);
});
