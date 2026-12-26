// Up to nine players, and winners who see the cards while they watch (PLAN 351, 353): the rules and the room.
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js'; import './bots.js'; import './room.js';
const R = OstojaRules, B = OstojaBots, Room = OstojaRoom;
const PLAYS = [[7, 'srednia'], [8, 'srednia'], [9, 'duza'], [9, 'ogromna']];
const game = (players, size, seed, o = {}) => R.create({ map: OstojaMap.make({ size, seed }), players, seed, target: R.target(size, players), tales: true, awards: true, ...o });
const step = s => { const p = R.waiting(s)[0]; return R.apply(s, B.choose(R.view(s, p), 2)); };

test('351: seven to nine play to the end, everybody opens twice, there and back', () => {
  for (const [n, size] of PLAYS) { let s = game(n, size, 11), order = []; while (s.phase === 'start') { if (order.at(-1) !== s.turn || s.map.houses.length === n) order.push(s.turn); s = step(s); }
    for (let p = 0; p < n; p++) { assert.equal(s.map.houses.filter(h => h.team === p).length, 2); assert.ok(order.includes(p)); }
    for (let i = 0; !s.over; i++) { assert.ok(i < 20000, 'the game ends'); s = step(s); } assert.equal(s.over.reason, 'cel', `${n} on ${size}`); assert.equal(s.over.points.length, n); }
});
test('351: nine first pairs always fit, also on the medium island and when everybody picks at random', () => {
  for (let seed = 1; seed <= 12; seed++) { let s = R.create({ map: OstojaMap.make({ size: 'srednia', seed }), players: 9, seed, target: 7 }), i = seed; while (s.phase === 'start') { const l = R.legal(s, s.turn); assert.ok(l.length, `seed ${seed}`); s = R.apply(s, l[(i = i * 7919 + 13) % l.length]); } assert.equal(s.map.houses.length, 18); }
});

// A room of `people`, all in; the inbox of each keeps everything their phone was sent.
function table(people, size) {
  const h = { t: 1e12, inbox: new Map(), faults: [], most: 0 }; let r = 5, n = 0; const random = () => (r = r * 16807 % 2147483647) / 2147483647 * 4294967296 >>> 0;
  h.room = Room.open(Room.make({ code: 'ACDEFG', name: 'Ola', now: h.t }).data, { send: (id, m) => { const s = JSON.stringify(m); h.most = Math.max(h.most, s.length); if (!h.inbox.has(id)) h.inbox.set(id, []); h.inbox.get(id).push(JSON.parse(s)); }, fault: (p, e) => h.faults.push([p, e.message]), now: () => h.t, random }); h.room.arrive(1);
  h.say = (id, t, more = {}) => { h.room.receive(id, JSON.stringify({ t, id: ++n, ...more })); return h.inbox.get(id).findLast(m => m.t === 'ok' || m.t === 'no'); }; h.last = (id, t) => h.inbox.get(id).findLast(m => m.t === t); h.ids = [1];
  h.join = () => { const { id } = h.room.hello({ t: 'hello', v: Room.VERSION, name: `G${h.ids.length}`, ticket: Room.newTicket(), join: true }); h.room.arrive(id); assert.equal(h.say(1, 'let', { who: id, in: true }).t, 'ok'); h.ids.push(id); };
  if (size) h.say(1, 'set', { set: { size, seed: 7 } }); while (h.ids.length < people) h.join(); return h;
}
test('351: the ninth at the table makes a medium island large, and nobody can make it medium again; eight keep it', () => {
  const h = table(8, 'srednia'); assert.equal(h.last(1, 'room').set.size, 'srednia'); h.join(); for (const id of h.ids) assert.equal(h.last(id, 'room').set.size, 'duza'); h.say(1, 'set', { set: { size: 'srednia' } }); assert.equal(h.last(1, 'room').set.size, 'duza'); h.say(1, 'set', { set: { size: 'ogromna' } }); assert.equal(h.last(1, 'room').set.size, 'ogromna');
  const k = table(8, 'srednia'); k.say(1, 'seat', { seat: 8, bot: 1 }); assert.equal(k.last(1, 'room').set.size, 'duza', 'a bot counts too'); assert.deepEqual([...h.faults, ...k.faults], []);
});
test('351, 427: nine people in a room, played on until three have won: a winner sees the active hand only', () => {
  const h = table(9, 'duza'); assert.equal(h.say(1, 'start').t, 'ok'); let seen = 0, watched = 0; const at = new Map();
  const look = () => { for (const id of h.ids) { const all = h.inbox.get(id), seat = h.room.data.seats.findIndex(s => s.who === id); for (let i = at.get(id) || 0; i < all.length; i++) { const v = all[i].t === 'view' && all[i].view; if (!v || v.over && !v.over.open) continue;
    const won = v.won?.some(w => w.player === seat); for (let p = 0; p < 9; p++) if (p !== seat) { const hidden = !won || !!v.over || p !== v.turn; assert.equal(v.hands[p] === null, hidden, `seat ${seat} and the hand of ${p}`); if (v.tales) assert.equal(v.tales[p] === null, hidden, `seat ${seat} and the tales of ${p}`); } won ? watched++ : seen++; } at.set(id, all.length); } };
  for (let i = 0; ; i++) { assert.ok(i < 20000, 'the game ends'); look();
    if (h.room.data.phase === 'over') { if ((h.room.data.state.won?.length || 0) >= 2) break; assert.equal(h.say(1, 'on').t, 'ok'); continue; }
    const s = h.room.data.state, seat = R.waiting(s).find(p => B.choose(R.view(s, p), 2)); if (seat === undefined) { h.t = Math.max(h.t, h.room.next()); h.room.tick(); continue; } h.t += 300; assert.equal(h.say(h.room.data.seats[seat].who, 'move', { move: B.choose(R.view(s, seat), 2) }).t, 'ok'); }
  look(); assert.ok(h.room.data.state.won.length >= 2); assert.ok(seen > 1000 && watched > 50, `${seen} and ${watched}`); assert.ok(h.most < 16_000, `the largest message ${h.most}`); assert.deepEqual(h.faults, []);
});
test('353: a bot gets nothing more: its view is the same whether a winner watches or not', () => {
  let s = game(3, 'srednia', 4); while (s.phase === 'start') s = step(s); s = { ...s, phase: 'main', turn: 1, hands: [{}, { las: 2, glina: 1 }, { owce: 3 }], won: [{ player: 0, place: 1, points: 8 }] };
  const a = R.view(s, 1), b = R.view({ ...s, hands: [{}, s.hands[1], { gory: 3 }] }, 1); assert.deepEqual(a.hands, [null, s.hands[1], null]); assert.deepEqual(a, b, 'three sheep or three stones: not to be told apart'); for (const level of [2, 3, 4]) assert.deepEqual(B.choose(a, level), B.choose(b, level)); assert.deepEqual(R.view(s, 0).hands, [s.hands[0], s.hands[1], null]);
});
