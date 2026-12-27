// The online room without any network: who may do what, what each phone gets to see, lost phones, bots taking over, restarts, limits.
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js'; import './bots.js'; import './room.js';
const Room = OstojaRoom, R = OstojaRules, T = Room.TIMES, SEC = 1000;

// A host with a clock of its own; phone(i) keeps what each person got. Chance and islands are the same on every run, so no test depends on luck.
function table({ times = {}, seed = 1 } = {}) {
  const h = { t: 1e12, inbox: new Map(), byes: [], faults: [], ids: new Map(), forced: null };
  let r = seed; const random = () => { if (h.forced !== null) { const x = h.forced; h.forced = null; return x; } r = r + 0x6D2B79F5 | 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
  const link = { send: (id, m) => { const c = JSON.parse(JSON.stringify(m)); if (!h.inbox.has(id)) h.inbox.set(id, []); h.inbox.get(id).push(c); }, drop: (id, why) => h.byes.push([id, why]), fault: (p, e) => h.faults.push([p, e]), now: () => h.t, random, times };
  const made = Room.make({ code: 'ACDEFG', name: 'Ola', now: h.t }); h.room = Room.open(made.data, link); h.ticket = made.ticket; h.room.arrive(1);
  h.hello = (name, more = {}) => h.room.hello({ t: 'hello', v: Room.VERSION, name, ticket: Room.newTicket(), join: true, ...more });
  h.knock = (name, more) => { const { id, bye } = h.hello(name, more); assert.equal(bye, undefined); h.room.arrive(id); return id; }; h.join = (name, more) => { const id = h.knock(name, more); assert.equal(h.say(h.room.data.host, 'let', { who: id, in: true }).t, 'ok'); return id; };
  h.say = (id, t, more = {}) => { const n = (h.ids.get(id) || 0) + 1; h.ids.set(id, n); h.room.receive(id, JSON.stringify({ t, id: n, ...more })); const all = h.inbox.get(id) || []; return all.findLast(m => (m.t === 'ok' || m.t === 'no') && m.id === n); };
  h.last = (id, t) => h.inbox.get(id)?.findLast(m => m.t === t);
  h.pass = ms => { const end = h.t + ms; for (let i = 0; h.room.next() <= end && !h.room.closed; i++) { assert.ok(i < 5000, 'the clock goes on'); h.t = Math.max(h.t, h.room.next()); h.room.tick(); } h.t = end; };
  h.restart = () => { h.room = Room.open(JSON.parse(JSON.stringify(h.room.data)), link); };
  h.game = (people, bots, set = {}) => { const ids = [1, ...Array.from({ length: people - 1 }, (_, i) => h.join(`Gracz ${i}`))]; for (let i = 0; i < bots; i++) assert.equal(h.say(1, 'seat', { seat: people + i, bot: 1 + i % 3 }).t, 'ok'); assert.equal(h.say(1, 'set', { set: { size: 'srednia', seed: 7, ...set } }).t, 'ok'); assert.equal(h.say(1, 'start').t, 'ok'); return ids; };
  return h;
}
// People play like bots, but only from what their phone got.
function person(h, id) {
  const seat = h.room.data.seats.findIndex(s => s.who === id), v = R.view(h.room.data.state, seat); return OstojaBots.choose(v, 2);
}
function playOn(h, ids, { until = () => false, each = () => {} } = {}) {
  for (let i = 0; h.room.data.phase === 'game' && !until(h.room.data.state); i++) {
    assert.ok(i < 20000, 'the game ends'); let moved = false;
    for (const id of ids) { if (!h.room.here().includes(id) || h.room.data.phase !== 'game') continue; const seat = h.room.data.seats.findIndex(s => s.who === id); if (!R.waiting(h.room.data.state).includes(seat)) continue; const m = person(h, id); if (!m) continue; h.t += 300; const a = h.say(id, 'move', { move: m }); assert.equal(a.t, 'ok', a.text); moved = true; each(); }
    if (!moved) { const at = h.room.next(); assert.ok(at < Infinity); h.t = Math.max(h.t, at); h.room.tick(); each(); }
  }
}

test('515: the room validates the number choice and uses the same seeded map as solo', () => {
  const h = table();
  h.join('Kuba');
  assert.equal(h.say(1, 'set', { set: { numbers: 'anything' } }).why, 'bad');
  const set = { seed: 67, size: 'srednia', shape: 'laguna', deal: 'rowny', numbers: 'losowe' };
  assert.equal(h.say(1, 'set', { set }).t, 'ok');
  assert.equal(h.last(1, 'room').set.numbers, 'losowe');
  assert.equal(h.say(1, 'start').t, 'ok');
  const { back, ...map } = h.room.data.state.map;
  assert.deepEqual(map, OstojaMap.make(set));
});
test('153: everybody has a colour of their own; a taken one stays closed, a bot makes room, one that is given up is free again', () => {
  const h = table(), b = h.join('Kuba'), hues = () => h.last(1, 'room').seats.map(s => s.hue ?? null).slice(0, 4); assert.deepEqual(hues(), [0, 1, null, null]); const at = id => h.last(1, 'room').seats.find(s => s.who === id).hue;
  assert.equal(h.say(b, 'hue', { hue: 0 }).why, 'hue', 'the host has it'); for (const hue of [Room.HUES, -1, 1.5, '2', null, undefined]) assert.equal(h.say(b, 'hue', { hue }).why, 'bad');
  assert.equal(h.say(1, 'hue', { hue: 4 }).t, 'ok'); assert.equal(h.say(b, 'hue', { hue: 0 }).t, 'ok', 'given up by the host'); assert.deepEqual(hues(), [4, 0, null, null]);
  assert.equal(h.say(1, 'hue', { hue: 2 }).t, 'ok'); assert.equal(h.say(b, 'hue', { hue: 2 }).why, 'hue', 'the second of two is told'); assert.deepEqual(hues(), [2, 0, null, null]);
  assert.equal(h.say(1, 'seat', { seat: 2, bot: 1 }).t, 'ok'); assert.deepEqual(hues(), [2, 0, 1, null]); assert.equal(h.say(b, 'hue', { hue: 1 }).t, 'ok', 'a bot makes room'); assert.deepEqual(hues(), [2, 1, 0, null]); assert.equal(h.say(1, 'seat', { seat: 2, bot: 3 }).t, 'ok'); assert.equal(hues()[2], 0, 'another level, the same colour');
  const changes = h.room.data.changes; assert.equal(h.say(b, 'hue', { hue: 1 }).t, 'ok'); assert.equal(h.room.data.changes, changes, 'the same one again changes nothing');
  assert.equal(h.say(b, 'sit', { seat: 3 }).t, 'ok'); assert.equal(at(b), 1, 'the colour goes along to another seat'); assert.equal(h.say(b, 'stand').t, 'ok'); assert.equal(h.say(b, 'hue', { hue: 5 }).why, 'seat'); assert.equal(h.say(b, 'sit', { seat: 1 }).t, 'ok');
  // whoever comes in brings the colour they like: they get it when it is free or a bot has it
  for (const [want, got] of [[5, 5], [2, 1], [0, 0], ['x', 1]]) { const k = table(); k.say(1, 'hue', { hue: 2 }); k.say(1, 'seat', { seat: 1, bot: 1 }); assert.equal(k.last(1, 'room').seats[1].hue, 0); k.join('Ala', { hue: want }); const l = k.last(1, 'room').seats; assert.equal(l[2].hue, got, `asked for ${want}`); assert.equal(new Set(l.map(s => s.hue).filter(x => x !== undefined)).size, 3); }
});
test('439: only the host colours bots, and a person can claim that colour', () => {
  const h = table(), guest = h.join('Kuba'), seats = () => h.last(guest, 'room').seats;
  assert.equal(h.say(1, 'seat', { seat: 2, bot: 2 }).t, 'ok');
  assert.equal(h.say(guest, 'botHue', { seat: 2, hue: 5 }).why, 'host');
  assert.equal(h.say(1, 'botHue', { seat: 0, hue: 5 }).why, 'seat');
  assert.equal(h.say(1, 'botHue', { seat: 2, hue: 1 }).why, 'hue');
  assert.equal(h.say(1, 'botHue', { seat: 2, hue: 5 }).t, 'ok');
  assert.deepEqual(seats().slice(0, 3).map(s => s.hue), [0, 1, 5]);
  assert.equal(h.say(guest, 'hue', { hue: 5 }).t, 'ok');
  assert.deepEqual(seats().slice(0, 3).map(s => s.hue), [0, 5, 1]);
  assert.equal(h.say(1, 'start').t, 'ok');
  assert.equal(h.say(1, 'botHue', { seat: 2, hue: 4 }).why, 'started');
});
test('153: the colours go into the game with their seats, stay when somebody leaves, and into the next one', () => {
  const h = table(), b = h.join('Kuba'); h.say(b, 'sit', { seat: 3 }); h.say(1, 'hue', { hue: 5 }); h.say(b, 'hue', { hue: 2 }); h.say(1, 'seat', { seat: 1, bot: 1 }); h.say(1, 'start'); const hues = () => h.last(1, 'room').seats.map(s => s.hue ?? null); assert.deepEqual(hues(), [5, 0, 2], 'the empty seat is gone, nobody changes colour');
  assert.equal(h.say(1, 'hue', { hue: 1 }).why, 'started'); h.say(b, 'leave'); assert.deepEqual(hues(), [5, 0, 2]);
  assert.equal(h.last(1, 'room').seats[2].away, true); assert.equal(h.last(1, 'room').seats[2].bot, undefined);
  h.room.arrive(b); assert.equal(h.last(1, 'room').seats[2].away, undefined);
  playOn(h, [1, b]); assert.equal(h.say(1, 'again').t, 'ok'); assert.deepEqual(hues(), [5, 0, 2, ...Array(6).fill(null)], 'the returning player keeps their colour next game');
  const k = table(); const ids = [1, ...Array.from({ length: 8 }, (_, i) => k.join(`G${i}`))]; assert.deepEqual(k.last(1, 'room').seats.map(s => s.hue), [0, 1, 2, 3, 4, 5, 6, 7, 8]); for (const id of ids) for (let hue = 0; hue < 9; hue++) if (hue !== ids.indexOf(id)) assert.equal(k.say(id, 'hue', { hue }).why, 'hue');
});
test('lobby: seats, names, bots and settings; only the host decides', () => {
  const h = table(), b = h.join('  <b>Ku\u202eba</b> & "x"  onclick=1  '); assert.equal(h.last(b, 'room').seats[1].name, 'b Ku ba b x oncl'); assert.equal(Room.cleanName(undefined), '?'); assert.equal(Room.cleanName('\u0000\u200b'), '?'); assert.equal(Room.cleanName('Żółć 7'), 'Żółć 7');
  for (const [t, more] of [['let', { who: 9, in: true }], ['seat', { seat: 2, bot: 1 }], ['set', { set: { size: 'duza' } }], ['start', {}], ['again', {}]]) assert.equal(h.say(b, t, more).why, 'host', t);
  assert.equal(h.say(b, 'sit', { seat: 0 }).why, 'taken'); assert.equal(h.say(b, 'sit', { seat: 9 }).why, 'bad'); assert.equal(h.say(b, 'sit', { seat: 3 }).t, 'ok'); assert.deepEqual(h.last(1, 'room').seats.map(s => s.who || 0), [1, 0, 0, b, 0, 0, 0, 0, 0]);
  assert.equal(h.say(1, 'seat', { seat: 1, bot: 2 }).t, 'ok'); assert.equal(h.last(b, 'room').seats[1].bot, 2); assert.equal(h.say(b, 'sit', { seat: 1 }).why, 'taken');
  for (const set of [{ size: 5000 }, { size: 'constructor' }, { shape: 'x' }, { seed: 1.5 }, { target: 1 }, { __proto__x: 1 }, { trade: ['tura'] }, { scoring: 'x' }, { scoring: 'wlasne' }, { values: { wies: 0 } }, null, [1]]) assert.equal(h.say(1, 'set', { set }).why, 'bad'); assert.equal(h.room.data.set.size, 'duza');
  assert.equal(h.say(b, 'stand').t, 'ok'); assert.equal(h.say(b, 'name', { name: 'Kuba' }).t, 'ok'); assert.equal(h.last(1, 'room').people[1].name, 'Kuba');
  assert.equal(h.say(1, 'start').t, 'ok', 'one person and a bot are enough'); assert.deepEqual(h.byes, [[b, 'started']]); assert.equal(h.last(1, 'room').seats.length, 2); assert.equal(h.hello('late').bye, 'started'); assert.deepEqual(h.faults, []);
});

test('lobby: the room fills up, the host can remove somebody, and the next one becomes host', () => {
  const h = table(), b = h.join('B'), c = h.join('C'), d = h.join('D'); for (const x of 'EFHIJ') h.join(x); const g = h.knock('G'); assert.equal(h.say(1, 'let', { who: g, in: true }).why, 'full', 'nine people: a seat has to be freed first');
  assert.equal(h.say(1, 'out', { who: b }).t, 'ok'); assert.deepEqual(h.byes, [[b, 'removed']]); assert.ok(!h.room.data.people.some(p => p.id === b)); assert.equal(h.say(1, 'let', { who: g, in: true }).t, 'ok');
  assert.equal(h.say(1, 'seat', { seat: 0, bot: 1 }).why, 'taken'); assert.equal(h.say(1, 'seat', { seat: 0, bot: null }).why, 'taken'); assert.equal(h.say(1, 'out', { who: 1 }).why, 'seat'); h.say(1, 'leave'); assert.equal(h.room.data.host, c); assert.equal(h.last(d, 'room').host, c);
  h.room.lost(c); h.pass(T.host - 1); assert.equal(h.room.data.host, c, 'five minutes for writing the code to friends'); h.pass(1); assert.notEqual(h.room.data.host, c);
});

test('joining twice with the same ticket is one person; a wrong or missing ticket gives nothing', () => {
  const h = table(), ticket = Room.newTicket(), a = h.hello('B', { ticket }), again = h.hello('B', { ticket }); assert.equal(a.id, again.id); assert.equal(h.room.data.door.length, 1); h.room.arrive(a.id); h.say(1, 'let', { who: a.id, in: true }); assert.equal(h.hello('B', { ticket }).id, a.id); assert.equal(h.room.data.people.length, 2);
  assert.equal(h.hello('X', { join: undefined }).bye, 'gone'); for (const ticket of [undefined, null, 1, '', 'A'.repeat(32), '0'.repeat(33), ['0'.repeat(32)], {}]) assert.equal(h.hello('X', { ticket }).bye, 'bad'); assert.equal(h.room.hello(null).bye, 'bad'); assert.equal(h.room.hello({ t: 'move' }).bye, 'bad'); assert.equal(h.hello('', { ticket: h.ticket, join: undefined }).id, 1);
});

test('an old phone and an old room are told apart', () => {
  const h = table(); for (const v of [Room.VERSION + 1, undefined, String(Room.VERSION)]) assert.equal(h.hello('X', { v }).bye, 'version'); h.room.data.v = 0; assert.equal(h.hello('X').bye, 'gone');
});

for (const [people, bots, trade, extras] of [[2, 2, 'tura', false], [3, 3, 'wszyscy', false], [3, 1, 'tura', true]]) test(`secrecy through a whole game, ${people} people and ${bots} bots, trade ${trade}${extras ? ', tale cards and awards' : ''}`, () => {
  let hidden = 0; const h = table(), ids = h.game(people, bots, { trade, tales: extras, awards: extras }), tickets = h.room.data.people.map(p => p.ticket); let checked = 0;
  const each = () => {
    for (const id of ids) {
      const seat = h.room.data.seats.findIndex(s => s.who === id), all = h.inbox.get(id); h.inbox.set(id, all.filter(m => m.t === 'room').slice(-1));
      for (const m of all) {
        const text = JSON.stringify(m); assert.ok(!/"rng"|"ticket"/.test(text)); for (const t of tickets) assert.ok(!text.includes(t));
        if (m.t !== 'view') continue; checked++; const v = m.view; assert.equal(v.me, seat); v.hands.forEach((x, i) => i === seat ? assert.ok(x) : assert.equal(x, null)); assert.equal(v.map?.seed, undefined);
        for (const e of v.last) if (e.type === 'thief' && e.player !== seat && e.from !== seat) assert.equal(e.good, null);
        if (extras) {
          assert.equal(typeof v.deck, 'number'); v.tales.forEach((x, i) => i === seat ? assert.ok(x) : assert.equal(x, null)); if (v.turn !== seat) assert.equal(v.bought, null); assert.ok(v.awards);
          for (const e of v.last) { if (e.type === 'buy' && e.player !== seat) { assert.equal(e.kind, null); hidden++; } if (e.type !== 'over') assert.equal(e.kronika, undefined); } if (!v.over) assert.ok(!text.replace(/"worth":\{[^}]*\}/, '').includes('"kronika"') || v.tales[seat].kronika > 0, 'nobody hears about a Kronika of others');
        }
      }
      const v = all.findLast(m => m.t === 'view'); if (v && v.n === h.room.data.n) { const { map, ...rest } = R.view(h.room.data.state, seat); const { map: _, ...got } = v.view; assert.deepEqual(got, JSON.parse(JSON.stringify(rest))); }
    }
  };
  if (extras) {      // one card is bought for certain: the first person to have their turn gets the goods for it
    const person = s => h.room.data.seats[s.turn].who; playOn(h, ids, { each, until: s => s.phase === 'main' && person(s) !== undefined }); const s = h.room.data.state;
    h.room.data.state = { ...s, hands: s.hands.map((x, i) => i === s.turn ? Object.entries(R.cost(s).karta).reduce((o, [k, n]) => ({ ...o, [k]: (o[k] || 0) + n }), x) : x) }; h.t += SEC; assert.equal(h.say(person(s), 'move', { move: { type: 'buy' } }).t, 'ok'); each();
  }
  playOn(h, ids, { each });
  assert.equal(h.room.data.phase, 'over'); assert.ok(checked > 200); if (extras) assert.ok(hidden > 0, 'somebody bought a card'); assert.deepEqual(h.faults, []); assert.equal(h.last(1, 'room').phase, 'over');
  assert.equal(h.say(1, 'move', { move: { type: 'roll' } }).why, 'phase'); assert.equal(h.say(1, 'again').t, 'ok'); assert.equal(h.last(ids[1], 'room').phase, 'lobby'); assert.equal(h.say(1, 'start').t, 'ok'); assert.equal(h.last(1, 'view').view.phase, 'start');
});

test('the dice cannot be worked out: every move gets new chance, and nothing of it is sent', () => {
  const h = table(), ids = h.game(2, 0); playOn(h, ids, { until: s => s.phase === 'roll' }); const before = h.room.data.state, seen = new Set();
  for (let i = 0; i < 60; i++) { h.room.data.state = before; const id = h.room.data.seats[before.turn].who; h.t += 11 * SEC; h.say(id, 'move', { move: { type: 'roll' } }); seen.add(h.room.data.state.last[0].dice.join()); h.room.data.phase = 'game'; } assert.ok(seen.size > 10, 'the same state rolls differently');
});

test('only legal moves of the right player; a refused one changes nothing', () => {
  const h = table(), ids = h.game(2, 1), turn = () => h.room.data.state.turn; h.pass(5 * SEC); while (h.room.data.seats[turn()].who === undefined) h.pass(SEC);
  const mine = h.room.data.seats[turn()].who, other = ids.find(x => x !== mine), place = R.legal(h.room.data.state, turn())[0].place, before = JSON.stringify([h.room.data.state, h.room.data.n]);
  const bad = (id, move, why = 'move') => { h.t += SEC; const a = h.say(id, 'move', { move }); assert.equal(a.why, why, JSON.stringify(move)); assert.ok(a.text); assert.equal(JSON.stringify([h.room.data.state, h.room.data.n]), before); };
  bad(other, { type: 'build', kind: 'wies', place }); bad(other, { type: 'build', kind: 'wies', place, player: turn() }); bad(mine, { type: 'roll' }); bad(mine, { type: 'build', kind: 'wies', place: 'nowhere' }); bad(mine, { type: 'build', kind: '__proto__', place }); bad(mine, { type: 'end' }); bad(mine, {}); bad(mine, null, 'bad'); bad(mine, [1], 'bad'); bad(mine, 'roll', 'bad');
  assert.equal(h.say(mine, 'constructor').why, 'bad'); assert.equal(h.say(mine, 'start').why, mine === 1 ? 'started' : 'started'); assert.equal(h.say(mine, 'move', { move: { type: 'build', kind: 'wies', place } }).t, 'ok'); assert.deepEqual(h.faults, []);
});

test('odd trade messages in the main phase are refused with a reason', () => {
  const h = table(), ids = h.game(2, 0); playOn(h, ids, { until: s => s.phase === 'main' }); const s = h.room.data.state, id = h.room.data.seats[s.turn].who, to = [1 - s.turn], text = JSON.stringify(s);
  for (const move of [{ type: 'offer' }, { type: 'offer', to, give: { las: 1e9 }, get: { gory: 1 } }, { type: 'offer', to, give: { las: -1 }, get: { gory: 1 } }, { type: 'offer', to: [0, 0], give: { las: 1 }, get: { gory: 1 } }, { type: 'offer', to: 'x', give: 'las', get: 'gory' }, { type: 'offer', to, give: { las: '1' }, get: { gory: .5 } }, { type: 'accept', offer: 99 }, { type: 'bank', give: { a: 1 }, get: ['las'] }, { type: 'thief', cell: '0,0' }]) { h.t += SEC; const a = h.say(id, 'move', { move }); assert.equal(a.t, 'no', JSON.stringify(move)); assert.equal(JSON.stringify(h.room.data.state), text); } assert.deepEqual(h.faults, []);
});

test('a move sent again after a break is done only once', () => {
  const h = table(), ids = h.game(2, 0), s = h.room.data.state, id = h.room.data.seats[s.turn].who, place = R.legal(s, s.turn)[0].place, m = JSON.stringify({ t: 'move', id: 500, move: { type: 'build', kind: 'wies', place } });
  h.room.receive(id, m); const n = h.room.data.n; h.room.lost(id); h.restart(); h.room.arrive(id); assert.equal(h.last(id, 'welcome').done, 500); assert.equal(h.last(id, 'welcome').n, n); assert.ok(h.last(id, 'view').view.map.cells, 'the whole view comes again'); h.room.receive(id, m); assert.equal(h.last(id, 'ok').id, 500); assert.equal(h.room.data.n, n); assert.equal(ids.length, 2);
});

// ---- the clock, and phones without a connection: no bot ever plays for them
const turnOf = h => h.room.data.seats[h.room.data.state.turn].who, state = h => h.room.data.state;
// Two people and `bots` at the beginning of a turn (phase roll) of the first person; what happened there before does not matter.
function clocked(clock, bots = 0, more = {}) { const h = table(), ids = h.game(2, bots, { clock, ...more }), a = ids[0]; playOn(h, ids, { until: s => s.phase === 'roll' && turnOf(h) === a && s.round > 1 }); return { h, a, b: ids[1], seat: h.room.data.seats.findIndex(s => s.who === a) }; }
const noSeven = h => { for (let rng = 1; ; rng++) { const d = R.apply({ ...state(h), rng }, { type: 'roll', player: state(h).turn }).dice; if (d[0] + d[1] !== 7) { h.forced = rng; return; } } };
test('the clock: a turn that is not played is rolled and ended when its time is over; trading does not stretch it', () => {
  const { h, a, b, seat } = clocked(60), say = () => h.last(b, 'view').clock; assert.deepEqual(say(), { left: 60 * SEC, of: 60 * SEC, seats: [seat] }); h.pass(60 * SEC - 1); assert.equal(state(h).phase, 'roll'); noSeven(h); h.pass(1); assert.equal(state(h).phase, 'main', 'rolled for the player'); assert.equal(h.room.data.state.turn, seat); h.pass(T.show); assert.notEqual(state(h).turn, seat); assert.equal(say().left, 60 * SEC);
  playOn(h, [b], { until: () => turnOf(h) === a }); h.t += 20 * SEC; noSeven(h); assert.equal(h.say(a, 'move', { move: { type: 'roll' } }).t, 'ok'); assert.equal(say().left, 40 * SEC + T.show, 'no time runs while the dice roll'); set(h, { hands: [{ las: 9 }, { las: 9 }] });
  for (let i = 0; i < 9; i++) { h.t += 3 * SEC; assert.equal(h.say(a, 'move', { move: { type: 'offer', to: [1 - seat], give: { las: 1 }, get: { gory: 1 } } }).t, 'ok'); } assert.equal(say().left, 13 * SEC + T.show); h.pass(13 * SEC + T.show); assert.notEqual(state(h).turn, seat); assert.deepEqual(state(h).offers, []); assert.equal(h.room.data.seats[seat].missed, undefined, 'only somebody away misses turns'); assert.deepEqual(h.faults, []);
});
test('the clock: a path from a card that was not laid is lost', () => { const { h, seat } = clocked(45); set(h, { phase: 'main', free: 2 }); h.pass(45 * SEC); assert.deepEqual([state(h).free, state(h).turn], [0, 1 - seat]); });
test('the clock: a seven has a time of its own, the turn goes on with what it had', () => {
  const { h, a, b, seat } = clocked(60); set(h, { hands: [{ las: 9, gory: 2 }, { owce: 9 }] }); h.t += 10 * SEC; forceSeven(h); assert.equal(h.say(a, 'move', { move: { type: 'roll' } }).t, 'ok'); let c = h.last(b, 'view').clock; assert.deepEqual([c.left, c.of, c.seats.length], [30 * SEC + T.show, 30 * SEC, 2]);
  h.t += 5 * SEC; assert.equal(h.say(b, 'move', { move: { type: 'discard', give: { owce: 1 } } }).t, 'ok'); h.pass(25 * SEC + T.show); assert.equal(state(h).phase, 'market'); assert.deepEqual(state(h).hands[seat], { las: 7, gory: 2 }, 'the most plentiful goods'); assert.equal(h.last(a, 'view').clock.left, 30 * SEC);
  assert.equal(h.say(a, 'move', { move: { type: 'market', give: { las: 1 }, get: { zboze: 1 } } }).t, 'ok'); assert.deepEqual(h.last(a, 'view').clock.seats, [1 - seat]); h.pass(30 * SEC); assert.equal(state(h).phase, 'main'); assert.deepEqual(state(h).hands[1 - seat], { owce: 8 }, 'no swap'); assert.equal(state(h).fair, true); assert.equal(h.last(a, 'view').clock.left, 50 * SEC); h.pass(50 * SEC); assert.equal(state(h).turn, 1 - seat);
});
test('the clock in the opening: a good place is taken; a path taken back brings no new time', () => {
  const h = table(), ids = h.game(2, 0, { clock: 45 }), first = turnOf(h), other = ids.find(x => x !== first); h.pass(45 * SEC + T.show); assert.equal(turnOf(h), other); assert.deepEqual([state(h).map.houses.length, state(h).map.roads.length], [1, 1]);
  h.t += 20 * SEC; for (let i = 0; i < 2; i++) { const m = person(h, other); assert.equal(h.say(other, 'move', { move: m }).t, 'ok'); } assert.equal(h.last(other, 'view').clock.left, 45 * SEC); assert.equal(turnOf(h), other); h.t += SEC; assert.equal(h.say(other, 'move', { move: { type: 'undo' } }).t, 'ok'); assert.equal(h.last(first, 'view').clock.left, 25 * SEC); assert.equal(h.last(first, 'view').view.map.roads.length, 1, 'the others see it go'); h.pass(120 * SEC); assert.equal(state(h).start, null); assert.deepEqual(h.faults, []);
});
test('without a clock the game waits for whoever is there, a minute for whoever is away', () => {
  const { h, a, b, seat } = clocked(0), n = h.room.data.n; assert.equal(h.last(b, 'view').clock, null); h.pass(3600 * SEC); assert.equal(h.room.data.n, n); h.room.lost(a); assert.deepEqual(h.last(b, 'room').clock, { left: T.away, of: T.away, seats: [seat] }); h.pass(T.away - 1); assert.equal(h.room.data.n, n); noSeven(h); h.pass(1); assert.equal(h.room.data.n, n + 1); h.pass(30 * SEC + T.show); assert.notEqual(turnOf(h), a);
});
test('gone in the own turn: the clock ends it, nothing built or traded; after two missed turns it passes quickly; the first sign of life gives everything back', () => {
  const { h, a, b, seat } = clocked(60), built = s => s.map.roads.filter(r => r.team === seat).length + s.map.houses.filter(x => x.team === seat).length, was = built(state(h)); h.t += 10 * SEC; h.room.lost(a); const shown = () => h.last(b, 'room').seats[seat]; assert.deepEqual(shown(), { who: a, name: 'Ola', hue: seat, here: false });
  const mine = () => { const from = h.t; while (turnOf(h) === a) { if (R.waiting(state(h)).some(i => i !== seat)) set(h, { phase: 'main', pending: [] }); h.t = Math.max(h.t, h.room.next()); h.room.tick(); } return h.t - from; }, others = () => playOn(h, [b], { until: () => turnOf(h) === a && state(h).phase === 'roll' });
  noSeven(h); assert.equal(mine(), 50 * SEC + T.show); others(); noSeven(h); assert.equal(mine(), 60 * SEC + T.show); assert.equal(h.room.data.seats[seat].missed, 2); others(); noSeven(h); assert.equal(mine(), T.quick + T.show); assert.equal(built(state(h)), was); assert.ok(h.room.data.seats[seat].who === a, 'still the same seat');
  others(); const from = h.t; h.t += SEC; h.room.arrive(a); assert.equal(h.room.data.seats[seat].missed, undefined); assert.equal(h.last(a, 'view').clock.left, 60 * SEC - (h.t - from), 'back in the middle of the own turn: all the time that is left'); assert.ok(h.last(a, 'view').view.hands[seat]); assert.equal(h.last(b, 'room').seats[seat].here, true); noSeven(h); assert.equal(h.say(a, 'move', { move: { type: 'roll' } }).t, 'ok'); assert.deepEqual(h.faults, []);
});
test('gone in somebody else\'s turn: goods still come, an offer to them is a no after a short while', () => {
  const { h, a, b, seat } = clocked(90); set(h, { turn: 1 - seat, phase: 'main', hands: [{ las: 3 }, { las: 3 }], made: [0, 0] }); h.room.lost(a); h.t += SEC; assert.equal(h.say(b, 'move', { move: { type: 'offer', to: [seat], give: { las: 1 }, get: { gory: 1 } } }).t, 'ok'); h.pass(T.brief - SEC - 1); assert.deepEqual(state(h).offers[0].answers, {}); h.pass(1); assert.deepEqual(state(h).offers[0].answers, { [seat]: 'nie' }); assert.equal(turnOf(h), b);
  const c = clocked(90), g = c.h; g.room.lost(c.a); set(g, { turn: 1 - c.seat, hands: [{}, {}] }); const b_ = R.board(state(g).map), n = state(g).map.houses.filter(x => x.team === c.seat).flatMap(x => b_.g.corners.get(OstojaMoves.cornerId(x, x.c)).cells).find(f => f.n && f.n !== 7).n; for (let rng = 1; ; rng++) { const d = R.apply({ ...state(g), rng }, { type: 'roll', player: 1 - c.seat }).dice; if (d[0] + d[1] === n) { g.forced = rng; break; } } g.say(c.b, 'move', { move: { type: 'roll' } }); assert.ok(R.count(state(g), c.seat) > 0);
});
test('gone during a seven: goods are given back and the swap is passed for them, also when two are gone at once', () => {
  const h = table(), ids = h.game(3, 0, { clock: 90 }); playOn(h, ids, { until: s => s.phase === 'roll' && turnOf(h) === 1 }); set(h, { hands: [{ las: 9 }, { gory: 9 }, { owce: 9 }] }); for (const id of ids.slice(1)) h.room.lost(id); h.t += T.brief; forceSeven(h); assert.equal(h.say(1, 'move', { move: { type: 'roll' } }).t, 'ok'); assert.equal(h.say(1, 'move', { move: { type: 'discard', give: R.legal(state(h), 0)[0].give } }).t, 'ok');
  h.pass(T.show + T.quick); assert.equal(state(h).phase, 'market'); assert.equal(h.say(1, 'move', { move: { type: 'market', give: null, get: null } }).t, 'ok'); h.pass(T.quick); assert.equal(state(h).phase, 'main'); assert.deepEqual([1, 2].map(i => R.count(state(h), i)), [8, 8]); assert.equal(turnOf(h), 1);
  h.say(1, 'move', { move: { type: 'end' } }); for (let i = 0; i < 6; i++) playOn(h, [1], { until: s => s.round > i + 3 && turnOf(h) === 1 }); assert.ok(ids.slice(1).every(id => h.room.data.seats.find(s => s.who === id).missed > 1)); assert.deepEqual(h.faults, []);
});
test('gone during the opening: good places are taken when the time is over', () => {
  const h = table(), ids = h.game(2, 1, { clock: 45 }); h.room.lost(ids[1]); playOn(h, [1], { until: s => s.phase !== 'start' }); assert.equal(state(h).phase, 'roll'); assert.equal(state(h).map.houses.length, 6); assert.ok(h.room.data.people.some(p => p.id === ids[1])); assert.deepEqual(h.faults, []);
});
test('nobody there: the game and its clock stand still, also over a restart of the server; whoever comes back first gives the others their time', () => {
  const { h, a, b, seat } = clocked(60, 1); h.t += 20 * SEC; h.room.lost(b); h.room.lost(a); const n = h.room.data.n; h.pass(3600 * SEC); h.restart(); h.pass(3600 * SEC); assert.equal(h.room.data.n, n); h.room.arrive(b); assert.deepEqual(h.last(b, 'view').clock, { left: 40 * SEC, of: 60 * SEC, seats: [seat] }); h.pass(40 * SEC - 1); assert.equal(h.room.data.n, n); h.restart(); h.pass(1); assert.equal(h.room.data.n, n + 1);
});
test('a bot on turn cannot be held up for longer than a turn lasts', () => {
  const t = trading('tura', 'bot', v => v.offers.some(o => o.to.includes(v.me) && !o.answers[v.me]) ? { type: 'accept', player: v.me, offer: v.offers[0].id } : { type: 'end', player: v.me }, 45), { h, me, other } = t; try { h.room.data.clock = Room.clock.follow(null, state(h), h.t); for (let i = 0; i < 9 && state(h).turn === other; i++) { h.say(1, 'move', { move: { type: 'offer', to: [other], give: { las: 1 }, get: { gory: 1 } } }); h.pass(15 * SEC); } assert.equal(state(h).turn, me); assert.ok(state(h).made.every(x => x === 0)); assert.ok(h.t - h.room.data.clock.began < 20 * SEC); } finally { t.done(); }
});
test('wishes do not keep a bot from moving, and what changes nothing costs nothing', () => {
  const t = trading('tura', 'bot', v => ({ type: 'end', player: v.me })), { h, me, other } = t; try { const at = h.room.next(); h.t += 500; for (const get of [{ las: 1 }, { las: 2 }]) assert.equal(h.say(1, 'move', { move: { type: 'wish', get } }).t, 'ok'); assert.equal(h.room.next(), at); assert.equal(state(h).turn, other);
    assert.equal(h.say(1, 'hold', { on: false }).t, 'ok'); const n = () => { const { changes, seen, held } = h.room.data; h.room.dirty = false; return JSON.stringify([changes, seen, held]); }, quiet = (type, more) => { const was = n(); h.t += 1; assert.equal(h.say(1, type, more).t, 'ok'); assert.equal(n(), was, type); }; let was = n(); h.say(1, 'hold', { on: true }); assert.notEqual(n(), was); quiet('hold', { on: true }); was = n(); h.say(1, 'hold', { on: false }); assert.notEqual(n(), was); quiet('hold', { on: false }); quiet('hold', { on: true }); h.pass(3 * SEC); assert.equal(state(h).turn, me); quiet('hold', { on: true }); quiet('hold', { on: false });
  } finally { t.done(); }
  const h2 = table(), n = h2.room.data.changes; for (const [type, more] of [['name', { name: 'Ola' }], ['seat', { seat: 2, bot: null }], ['set', { set: { size: 'duza', own: null } }]]) assert.equal(h2.say(1, type, more).t, 'ok'); assert.equal(h2.room.data.changes, n); assert.equal(h2.room.dirty, true, 'only from its making');
});
test('one person cannot use up the changes of a room for all', () => {
  const h = table(), b = h.join('B'); h.room.data.people.find(p => p.id === b).used = 2499; assert.equal(h.say(1, 'start').t, 'ok'); for (let i = 0; i < 9 && h.room.here().includes(b); i++) { h.t += 300; h.say(b, 'hold', { on: i % 2 === 0 }); if (i === 0) h.room.data.people.find(p => p.id === b).used = 2500; } assert.deepEqual(h.byes, [[b, 'busy']]); h.room.arrive(b); h.say(b, 'hold', { on: true }); assert.ok(!h.room.here().includes(b)); assert.ok(h.room.here().includes(1)); h.t += 86_400_001; h.say(1, 'hold', { on: true }); h.room.arrive(b); assert.equal(h.say(b, 'hold', { on: true }).t, 'ok');
});

test('463: a two-person game pauses without its host and either player can return to the same seat', () => {
  const { h, a, b, seat } = clocked(60), before = state(h), bTicket = h.room.data.people.find(p => p.id === b).ticket;
  h.t += 7 * SEC; h.say(a, 'leave');
  assert.deepEqual(h.byes.at(-1), [a, 'leftgame']); assert.equal(h.room.data.host, b);
  assert.deepEqual(h.last(b, 'room').seats[seat], { who: a, name: 'Ola', hue: 0, here: false, away: true });
  assert.equal(h.hello('', { ticket: h.ticket, join: undefined }).id, a);
  assert.ok(R.paused(state(h))); assert.equal(state(h).map, before.map); assert.deepEqual(state(h).hands, before.hands);
  assert.equal(h.room.data.clock.left, 53 * SEC); assert.equal(h.room.data.clock.from, null);
  const n = h.room.data.n; h.pass(600 * SEC); assert.equal(h.room.data.n, n);
  h.say(b, 'leave'); assert.equal(h.room.closed, false); h.restart();
  assert.equal(h.hello('', { ticket: bTicket, join: undefined }).id, b);
  h.room.arrive(a); assert.equal(h.room.data.host, a); assert.ok(R.paused(state(h)));
  h.room.arrive(b); assert.equal(R.paused(state(h)), false);
  assert.equal(h.last(a, 'view').clock.left, 53 * SEC);
  assert.equal(turnOf(h), a); assert.deepEqual(state(h).hands, before.hands); assert.deepEqual(h.faults, []);
});

test('463: an away seat keeps its hand but skips turns, harvests and trades until it returns', () => {
  const h = table(), ids = h.game(3, 0), [host, guest, other] = ids;
  guestTurn(h, guest);
  const p = seatOf(h, guest), initial = state(h), resources = initial.hands[p];
  h.say(guest, 'leave');
  const current = state(h);
  assert.equal(turnOf(h), other); assert.equal(current.phase, 'roll'); assert.equal(R.paused(current), false);
  assert.ok(R.absent(current, p)); assert.equal(current.map, initial.map); assert.deepEqual(current.hands[p], resources);
  assert.ok(!R.partners(current, current.turn).includes(p)); assert.deepEqual(R.legal(current, p), []);
  const crops = current.map.cells.find(c => R.yields(initial, c.n)[p][c.t]);
  assert.ok(crops); assert.deepEqual(R.yields(current, crops.n)[p], {});
  const move = R.legal(current, current.turn)[0];
  assert.equal(send(h, other, move).t, 'ok');
  assert.deepEqual(state(h).hands[p], resources);
  h.room.arrive(guest); assert.equal(R.absent(state(h), p), false);
  assert.deepEqual(h.last(guest, 'view').view.hands[p], resources);
  h.say(guest, 'leave'); assert.equal(h.say(host, 'out', { who: guest }).t, 'ok');
  assert.ok(R.removed(state(h), p)); assert.equal(R.absent(state(h), p), false); assert.deepEqual(h.faults, []);
});

test('a bot waits a while for answers to its offer, then goes on without them', () => {
  let seen = 0, games = 0;                // the bots offer a person little, so one game may not show it three times
  for (let seed = 7; seed < 27 && seen < 3; seed++, games++) { const h = table(), ids = h.game(1, 3, { seed }); for (let i = 0; i < 20000 && seen < 3 && h.room.data.phase === 'game'; i++) {
    const s = h.room.data.state, seat = h.room.data.seats.findIndex(x => x.who), o = s.offers.find(o => o.from === s.turn && o.from !== seat && o.to.includes(seat) && !o.answers[seat]);
    if (o && !R.waiting(s).some(p => p !== seat && p !== s.turn)) { const t = h.t; while (h.room.data.state.offers.some(x => x.id === o.id)) { h.t = Math.max(h.t, h.room.next()); h.room.tick(); } assert.ok(h.t - t <= T.offer + 100 && h.t - t >= T.offer - 100, `${h.t - t}`); seen++; continue; }
    if (R.waiting(s)[0] === seat) { h.t += 300; const m = person(h, ids[0]); if (m) { h.say(1, 'move', { move: m }); continue; } } h.t = Math.max(h.t, h.room.next()); h.room.tick();
  } } assert.equal(seen, 3, `${games} games`);
});

test('a restart from storage in the middle of a game loses nothing', () => {
  const h = table(), ids = h.game(3, 1); let i = 0; playOn(h, ids, { each() { if (++i % 7 === 0) { const text = JSON.stringify(h.room.data); h.restart(); assert.equal(JSON.stringify(h.room.data), text); assert.deepEqual(h.room.here().sort(), ids); } } }); assert.equal(h.room.data.phase, 'over'); assert.ok(i > 100); assert.deepEqual(h.faults, []);
});

test('limits: too many, too long or broken messages, changes a day, and a room nobody uses', () => {
  let h = table(), b = h.join('B'); for (let i = 0; i < 60; i++) h.say(b, 'name', { name: `n${i}` }); assert.deepEqual(h.byes, [[b, 'busy']]); assert.ok(!h.room.here().includes(b)); assert.equal(h.last(1, 'room').people[1].name, 'n39'); assert.equal(h.last(1, 'room').people[1].here, false);
  for (const raw of ['x', '[]', 'null', '{}', `{"t":"name","id":1,"name":"${'a'.repeat(3000)}"}`, 5]) { h = table(); h.room.receive(1, raw); assert.deepEqual(h.byes, [[1, 'bad']]); } h = table(); for (const id of [0, -1, 1.5, '1', null, 1e300]) { h.room.receive(1, JSON.stringify({ t: 'name', id, name: 'x' })); assert.equal(h.last(1, 'no').why, 'bad'); } assert.equal(h.room.data.people[0].name, 'Ola');
  h = table(); h.room.data.changes = 1e6; h.say(1, 'name', { name: 'x' }); assert.deepEqual(h.byes, [[1, 'busy']]); assert.equal(h.hello('B').bye, 'busy'); h.t += 86_400_001; assert.ok(h.hello('B').id);
  h = table(); h.pass(T.lobby - 1); assert.equal(h.room.closed, false); h.pass(1); assert.equal(h.room.closed, true); assert.deepEqual(h.byes, [[1, 'gone']]);
  // A started game waits seven days for its people, a room that only waits for its game one day.
  assert.deepEqual([T.lobby, T.age], [86_400_000, 7 * 86_400_000]); h = table(); h.game(1, 1); h.room.lost(1); const seen = h.room.data.seen; h.pass(T.lobby + 1); assert.equal(h.room.closed, false); h.restart(); h.pass(seen + T.age - 1 - h.t); assert.equal(h.room.closed, false); assert.ok(h.room.data.state); h.pass(1); assert.equal(h.room.closed, true);
});

test('a broken bot does not stop the game', () => {
  const h = table(), ids = h.game(1, 1), choose = OstojaBots.choose; let n = 0; try { OstojaBots.choose = (v, l) => { if (v.me === 1) { n++; if (n % 2) throw new Error('broken'); return { type: 'nonsense' }; } return choose(v, l); }; playOn(h, ids, { until: s => s.round > 3 }); } finally { OstojaBots.choose = choose; } assert.ok(h.faults.length > 5); assert.ok(h.room.data.state.round > 3);
});

// Trade and the seven in a room. forceSeven: the number for the next move that makes the dice show seven.
const forceSeven = h => { for (let rng = 1; ; rng++) { const s = R.apply({ ...h.room.data.state, rng }, { type: 'roll', player: h.room.data.state.turn }); if (s.dice[0] + s.dice[1] === 7) { h.forced = rng; return; } } };
const seatOf = (h, id) => h.room.data.seats.findIndex(s => s.who === id), idAt = (h, seat) => h.room.data.seats[seat].who;
const set = (h, more) => { h.room.data.state = { ...h.room.data.state, ...more }; };
const send = (h, id, move) => { h.t += 300; return h.say(id, 'move', { move }); };

test('new rooms: tale cards and awards on, both can be switched off', () => {
  const h = table(); assert.deepEqual([h.room.data.set.tales, h.room.data.set.awards, h.room.data.v], [true, true, 8]); assert.equal(h.say(1, 'set', { set: { tales: false, awards: false } }).t, 'ok'); h.say(1, 'seat', { seat: 1, bot: 1 }); h.say(1, 'start'); const s = h.room.data.state; assert.ok(!('deck' in s) && !('awards' in s)); assert.deepEqual(s.rolls, []);
});

test('new rooms: thief and knights are paused, a room can still be set to have them', () => {
  let h = table(); assert.deepEqual([h.room.data.set.thief, h.room.data.set.knights], [false, false]); h.say(1, 'seat', { seat: 1, bot: 1 }); h.say(1, 'start'); let s = h.room.data.state; assert.deepEqual(s.on, { thief: false, knights: false, market: true }); assert.equal(s.thief, null); assert.ok(!s.deck.includes('zaciag'));
  h = table(); assert.equal(h.say(1, 'set', { set: { thief: 1 } }).why, 'bad'); assert.equal(h.say(1, 'set', { set: { thief: true, knights: true } }).t, 'ok'); h.say(1, 'seat', { seat: 1, bot: 1 }); h.say(1, 'start'); s = h.room.data.state; assert.deepEqual(s.on, { thief: true, knights: true, market: true }); assert.ok(s.thief && s.deck.includes('zaciag'));
  h = table(); delete h.room.data.set.thief; delete h.room.data.set.knights; h.say(1, 'seat', { seat: 1, bot: 1 }); assert.equal(h.say(1, 'start').t, 'ok', 'a room made before the switches'); assert.deepEqual(h.room.data.state.on, { thief: false, knights: false, market: true });
});
test('new rooms: the market day after a seven is on and can be switched off', () => {
  let h = table(); assert.equal(h.room.data.set.market, true); assert.equal(h.say(1, 'set', { set: { market: 0 } }).why, 'bad'); assert.equal(h.say(1, 'set', { set: { market: false } }).t, 'ok'); h.say(1, 'seat', { seat: 1, bot: 1 }); h.say(1, 'start'); assert.equal(h.room.data.state.on.market, false);
  h = table(); delete h.room.data.set.market; h.say(1, 'seat', { seat: 1, bot: 1 }); h.say(1, 'start'); assert.equal(h.room.data.state.on.market, true, 'a room made before the switch');
});
test('a seven in a room: bots give away at once, people choose, nobody else learns what; for an away person it is done', () => {
  const h = table(), ids = h.game(2, 1, { clock: 0 }); playOn(h, ids, { until: s => s.phase === 'roll' && idAt(h, s.turn) !== undefined });
  set(h, { hands: [{ las: 8, gory: 7 }, { glina: 15 }, { owce: 9, zboze: 6 }] }); forceSeven(h); const [a, b] = ids, bot = h.room.data.seats.findIndex(s => s.bot !== undefined);
  assert.equal(send(h, idAt(h, h.room.data.state.turn), { type: 'roll' }).t, 'ok'); assert.equal(h.room.data.state.phase, 'discard'); assert.equal(h.room.data.state.pending.length, 3);
  const views = id => h.inbox.get(id).filter(m => m.t === 'view').map(m => m.view), gave = (id, seat) => views(id).flatMap(v => v.last).find(e => e.type === 'discard' && e.player === seat);
  h.pass(5 * SEC); assert.ok(!h.room.data.state.pending.includes(bot), 'the bot has chosen'); assert.equal(h.room.data.state.pending.length, 2); for (const id of ids) assert.deepEqual({ ...gave(id, bot), give: 0 }, { player: bot, type: 'discard', n: 4, give: 0 }); assert.equal(gave(a, bot).give, null); assert.equal(gave(b, bot).give, null);
  const n = h.room.data.n; h.pass(20 * SEC); assert.equal(h.room.data.n, n, 'the game waits for the people');
  const sa = seatOf(h, a), due = R.due(h.room.data.state, sa), mine = h.room.data.state.hands[sa]; assert.equal(send(h, a, { type: 'discard', give: { las: 1 } }).why, 'move'); const give = R.legal(h.room.data.state, sa)[0].give; assert.equal(send(h, a, { type: 'discard', give }).t, 'ok');
  assert.deepEqual(gave(a, sa).give, give); assert.equal(gave(b, sa).give, null); assert.equal(gave(b, sa).n, due);
  h.room.lost(b); h.room.arrive(b); const again = h.last(b, 'view').view; assert.equal(again.last.find(e => e.type === 'discard').give, null, 'also when it is sent again'); assert.equal(again.hands[sa], null); assert.ok(!JSON.stringify(again).includes(JSON.stringify(mine)));
  h.room.lost(b); h.pass(T.brief + T.quick); assert.notEqual(h.room.data.state.phase, 'discard'); assert.equal(gave(a, seatOf(h, b)).give, null); assert.deepEqual(h.faults, []);
});

test('a broken bot cannot hold up a seven', () => {
  const h = table(), ids = h.game(1, 2); playOn(h, ids, { until: s => s.phase === 'roll' && idAt(h, s.turn) !== undefined }); const choose = OstojaBots.choose;
  try { OstojaBots.choose = () => { throw new Error('broken'); }; set(h, { hands: [{ las: 8 }, { gory: 8 }, { owce: 8 }] }); forceSeven(h); assert.equal(send(h, 1, { type: 'roll' }).t, 'ok'); assert.equal(h.room.data.state.phase, 'discard'); h.pass(5 * SEC); assert.deepEqual(h.room.data.state.pending, [seatOf(h, 1)]); } finally { OstojaBots.choose = choose; } assert.ok(h.faults.length >= 2);
});

// One person and one bot, the trade rule 'wszyscy' or 'tura', at a main phase where `who` has the turn; the bot's moves come from `bot`.
function trading(trade, who, bot, clock = 0) {
  const h = table(), ids = h.game(1, 1, { trade, clock }), me = seatOf(h, 1), other = 1 - me; playOn(h, ids, { until: s => s.phase === 'main' }); h.say(1, 'name', { name: 'x' });
  set(h, { phase: 'main', turn: who === 'me' ? me : other, offers: [], made: [0, 0], nextOffer: 50, hands: [{ las: 3, gory: 3 }, { las: 3, gory: 3 }] }); h.room.data.waited = 0; h.room.data.at = h.t; h.room.data.pause = T.pause; h.room.data.talked = `${h.room.data.state.round},${h.room.data.state.turn}`;
  const choose = OstojaBots.choose, seen = []; OstojaBots.choose = v => { const m = bot(v); seen.push(m?.type); return m; }; return { h, me, other, seen, done: () => { OstojaBots.choose = choose; assert.deepEqual(h.faults, []); } };
}
const offer = (from, to, id = 1) => ({ id, from, to: [to], give: { las: 1 }, get: { gory: 1 }, answers: {} });
test('a bot that has all answers to its offer takes one or gives the offer up, also when it is not its turn', () => {
  for (const takes of [true, false]) {
    const t = trading('wszyscy', 'me', v => takes ? { type: 'take', player: v.me, offer: 1, from: 1 - v.me } : null), { h, me, other } = t;
    try { set(h, { offers: [offer(other, me)] }); assert.equal(send(h, 1, { type: 'counter', offer: 1, give: { gory: 2 }, get: { las: 1 } }).t, 'ok'); h.pass(3 * SEC); assert.deepEqual(h.room.data.state.offers, []); const e = h.last(1, 'view').view.last[0]; assert.equal(e.type, takes ? 'take' : 'cancel'); assert.deepEqual(h.room.data.state.hands[me], takes ? { las: 4, gory: 1 } : { las: 3, gory: 3 }); } finally { t.done(); }
  }
});
test('a bot\'s turn waits a while for a person to take its answer, then goes on', () => {
  for (const takes of [true, false]) {
    const t = trading('tura', 'bot', v => { const o = v.offers.find(o => o.from !== v.me && !o.answers[v.me]); return o ? { type: 'counter', player: v.me, offer: o.id, give: { gory: 1 }, get: { las: 2 } } : { type: 'end', player: v.me }; }), { h, me, other } = t;
    try {
      h.room.data.at = h.t - T.pause; assert.equal(send(h, 1, { type: 'offer', to: [other], give: { las: 1 }, get: { gory: 1 } }).t, 'ok'); h.pass(3 * SEC); assert.equal(h.room.data.state.offers[0].answers[other].give.gory, 1); assert.equal(h.room.data.state.turn, other, 'still waiting');
      if (takes) { assert.equal(send(h, 1, { type: 'take', offer: 50, from: other }).t, 'ok'); assert.equal(h.last(1, 'view').view.last[0].type, 'take'); h.pass(3 * SEC); assert.equal(h.room.data.state.turn, me, 'and goes on at once'); }
      else { h.pass(T.offer); assert.equal(h.room.data.state.turn, me); assert.deepEqual(h.room.data.state.offers, []); }
    } finally { t.done(); }
  }
});
test('the real bots take an answer only when it is plainly good, and say what they would give for "anything", or no', () => {
  const h = table(), ids = h.game(1, 1); playOn(h, ids, { until: s => s.phase === 'main' }); const s = h.room.data.state, bot = 1 - seatOf(h, 1);
  const at = { ...s, phase: 'main', turn: bot, hands: [{ las: 3, gory: 3, owce: 3 }, { las: 3, gory: 3, owce: 3 }], offers: [{ id: 1, from: 1 - bot, to: [bot], give: { las: 1 }, get: { any: 1 }, answers: {} }] };
  const said = OstojaBots.choose(R.view(at, bot), 2); assert.ok(['refuse', 'counter'].includes(said.type)); if (said.type === 'counter') assert.deepEqual([Object.values(said.give), said.get], [[1], { las: 1 }]); R.apply(at, said);
  const poor = { ...at, hands: s.hands.map((_, i) => i === bot ? { owce: 5 } : { las: 3, gory: 3 }), offers: [{ id: 1, from: bot, to: [1 - bot], give: { owce: 1 }, get: { las: 1 }, answers: { [1 - bot]: { give: { las: 1 }, get: { owce: 2 } } } }] };
  assert.notEqual(OstojaBots.choose(R.view(poor, bot), 2).type, 'take', 'two for one is not taken');
  const good = { ...poor, offers: [{ ...poor.offers[0], answers: { [1 - bot]: { give: { las: 1, gory: 1 }, get: { owce: 2 } } } }] }; const m = OstojaBots.choose(R.view(good, bot), 2); assert.deepEqual(m, { type: 'take', player: bot, offer: 1, from: 1 - bot }); R.apply(good, m);
});

test('codes: six letters or digits without look-alikes, hardly ever the same', () => { const l = Array.from({ length: 2000 }, Room.newCode); for (const c of l) assert.match(c, Room.CODE); assert.ok(new Set(l).size > 1990); assert.ok(!/[O0QI1LZ2S5B8V6]/.test(Room.LETTERS)); });

test('names of the bots: natural ones of both kinds, drawn anew for every game, never one that somebody at the table has', () => {
  for (const [lang, l] of Object.entries(Room.BOTS)) { const n = 60; assert.equal(l.length, n); assert.equal(new Set(l.map(b => b.name)).size, n); assert.equal(l.filter(b => b.she).length, n / 2); for (const b of l) { if (lang === 'pl') assert.equal(b.she, /a$/.test(b.name), b.name); assert.equal(Room.cleanName(b.name), b.name); assert.ok(b.name.length <= 10); } }
  for (let i = 0; i < 200; i++) { const l = Room.botNames(5, ['jagna', 'Mieszko', 'x']); assert.equal(new Set(l.map(b => b.name)).size, 5); assert.ok(l.every(b => typeof b.she === 'boolean' && !['Jagna', 'Mieszko'].includes(b.name))); } assert.equal(new Set(Room.botNames(60).map(b => b.name)).size, 60);
  const seen = new Set(), bots = h => h.room.data.seats.filter(s => s.bot !== undefined); for (let seed = 1; seed < 40; seed++) { const h = table({ seed }); h.game(1, 5); const l = bots(h); assert.equal(new Set(l.map(s => s.name)).size, 5); assert.ok(!l.some(s => s.name === 'Ola')); for (const s of l) { seen.add(s.name); assert.equal(s.she, Room.BOTS.pl.find(b => b.name === s.name).she); } assert.deepEqual(h.last(1, 'room').seats[1], { bot: 1, name: l[0].name, hue: 1, she: l[0].she }); } assert.ok(seen.size > 45, `only ${seen.size} of the names come up`);
  // Somebody comes with the name of a bot, or takes it: the bot gets another one. The level can change without a new name.
  const h = table(); h.say(1, 'seat', { seat: 1, bot: 1 }); const first = bots(h)[0].name; h.say(1, 'seat', { seat: 1, bot: 2 }); assert.equal(bots(h)[0].name, first); h.join(first.toUpperCase()); const second = bots(h)[0]; assert.notEqual(second.name, first); assert.equal(second.bot, 2); h.say(1, 'name', { name: second.name }); assert.ok(![first, second.name].includes(bots(h)[0].name));
  const g = table(), ids = g.game(1, 3), before = bots(g).map(s => s.name).join(); playOn(g, ids); g.say(1, 'again'); assert.notEqual(bots(g).map(s => s.name).join(), before, 'a new game, new bots'); assert.deepEqual(bots(g).map(s => s.bot), [1, 2, 3]);
});
test('costs and the time before the roll are settings of the room, own costs are checked here too', () => {
  const own = { droga: { las: 1 }, wies: { las: 7 }, miasto: { gory: 3, zboze: 4 }, karta: { owce: 1 } }, h = table(), set_ = set => h.say(1, 'set', { set }); assert.deepEqual([h.room.data.set.costs, h.room.data.set.own, h.room.data.set.early, h.room.data.set.deal], ['klasyczne', null, false, 'rowny']);
  for (const bad of [{ costs: 'drogie' }, { costs: '__proto__' }, { costs: 'wlasne' }, { costs: 'wlasne', own: { ...own, wies: { las: 8 } } }, { own: { ...own, karta: {} } }, { own: { ...own, more: { las: 1 } } }, { own: 5 }, { early: 1 }, { costs: null }]) { h.t += SEC; assert.equal(set_(bad).why, 'bad', JSON.stringify(bad)); } assert.equal(h.room.data.set.costs, 'klasyczne'); h.t += 11 * SEC;
  assert.equal(set_({ costs: 'wlasne', own, early: true }).t, 'ok'); assert.deepEqual(h.last(1, 'room').set.own, own); assert.equal(set_({ own: null }).why, 'bad', 'they are in use'); h.say(1, 'seat', { seat: 1, bot: 1 }); h.say(1, 'start'); const v = h.last(1, 'view').view; assert.deepEqual([v.costs, v.cost.wies, v.early], ['wlasne', { las: 7 }, true]);
  const g = table(), ids = g.game(1, 2, { costs: 'ostoja' }); assert.deepEqual(g.room.data.state.cost.droga, { las: 1, gory: 1 }); playOn(g, ids); assert.equal(g.room.data.phase, 'over'); assert.deepEqual(g.faults, []);
  const e = table(), more = e.game(2, 2, { early: true }); playOn(e, more); assert.equal(e.room.data.phase, 'over'); assert.deepEqual(e.faults, []);
});
test('the bots say yes, no or something else, each after a time of its own, and nothing changes hands before the person takes one of them', () => {
  const h = table(), ids = h.game(1, 3, { clock: 0 }); playOn(h, ids, { until: s => s.phase === 'main' && s.turn === 0 }); set(h, { hands: [{ las: 4, zboze: 1 }, { glina: 2, owce: 1 }, { glina: 2, owce: 1 }, { glina: 1 }], offers: [], made: [0, 0, 0, 0], nextOffer: 50, target: 90 }); const hands = JSON.stringify(h.room.data.state.hands), choose = OstojaBots.choose;
  try { OstojaBots.choose = v => !v.offers.some(o => o.id === 50 && !o.answers[v.me]) ? null : v.me === 3 ? { type: 'refuse', player: 3, offer: 50 } : { type: 'accept', player: v.me, offer: 50 };
    const n = h.room.data.n; assert.equal(send(h, 1, { type: 'offer', to: [1, 2, 3], give: { las: 1 }, get: { glina: 1 } }).t, 'ok'); h.pass(T.glance[0] - 1); assert.equal(h.room.data.n, n + 1, 'nobody at once'); h.pass(T.glance[1]); assert.equal(h.room.data.n, n + 4, 'all three'); assert.deepEqual(h.room.data.state.offers[0].answers, { 1: { give: { glina: 1 }, get: { las: 1 }, yes: true }, 2: { give: { glina: 1 }, get: { las: 1 }, yes: true }, 3: 'nie' }); h.pass(60 * SEC); assert.equal(JSON.stringify(h.room.data.state.hands), hands); assert.equal(h.room.data.state.offers.length, 1);
    assert.equal(send(h, 1, { type: 'take', offer: 50, from: 3 }).why, 'move'); assert.equal(send(h, 1, { type: 'take', offer: 50, from: 2 }).t, 'ok'); assert.deepEqual(h.room.data.state.hands, [{ las: 3, zboze: 1, glina: 1 }, { glina: 2, owce: 1 }, { glina: 1, owce: 1, las: 1 }, { glina: 1 }]);
  } finally { OstojaBots.choose = choose; } assert.deepEqual(h.faults, []);
});
test('somebody puts an offer together during a bot\'s turn: the bot waits, once a turn and not for ever, answers, and waits for the person to take it', () => {
  const t = trading('tura', 'bot', v => v.offers.some(o => o.to.includes(v.me) && !o.answers[v.me]) ? { type: 'accept', player: v.me, offer: v.offers[0].id } : { type: 'end', player: v.me }), { h, me, other } = t, state = () => h.room.data.state;
  try {
    assert.equal(h.say(1, 'hold', { on: 1 }).why, 'bad'); assert.equal(h.say(1, 'hold', { on: true }).t, 'ok'); h.pass(T.offer - 1); assert.equal(state().turn, other, 'it waits');
    assert.equal(send(h, 1, { type: 'offer', to: [other], give: { las: 1 }, get: { gory: 1 } }).t, 'ok'); h.pass(T.muse[1]); assert.equal(state().offers[0].answers[other].yes, true); assert.equal(send(h, 1, { type: 'take', offer: 50, from: other }).t, 'ok'); assert.deepEqual(state().hands, [{ las: 3, gory: 3 }, { las: 3, gory: 3 }].map((x, i) => i === me ? { las: 2, gory: 4 } : { las: 4, gory: 2 }));
    assert.equal(h.say(1, 'hold', { on: true }).t, 'ok', 'a second time does nothing'); h.pass(T.show + T.pause); assert.notEqual(state().turn, other);
  } finally { t.done(); }
  const u = trading('tura', 'bot', v => ({ type: 'end', player: v.me })); try { u.h.say(1, 'hold', { on: true }); u.h.pass(2 * SEC); u.h.say(1, 'hold', { on: false }); u.h.pass(T.pause); assert.notEqual(u.h.room.data.state.turn, u.other, 'closed again: it goes on'); } finally { u.done(); }
  const w = trading('tura', 'bot', v => ({ type: 'end', player: v.me })); try { w.h.say(1, 'hold', { on: true }); w.h.pass(T.offer + T.pause); assert.notEqual(w.h.room.data.state.turn, w.other, 'nothing came: it goes on'); } finally { w.done(); }
});

test('guests in the lobby share one pot: coming again under a new ticket wins nothing, and the host and the game lose nothing', () => {
  const h = table(); let k = 0, no = null; for (; k < 300 && !no; k++) { const r = h.hello(`N${k}`); if (r.bye) { no = r.bye; break; } h.room.arrive(r.id); h.say(1, 'let', { who: r.id, in: true }); for (let i = 0; i < 100; i++) { h.t += 300; h.say(r.id, 'name', { name: `n${k}x${i}` }); } h.say(r.id, 'leave'); }
  assert.equal(no, 'busy'); assert.ok(h.room.data.changes < 2100, `${h.room.data.changes} changes`); assert.equal(h.say(1, 'name', { name: 'Ala' }).t, 'ok'); h.t += 86_400_001; assert.ok(h.hello('Next').id, 'the next day the room takes people again');
  const g = table(), b = g.join('B'); g.room.data.lobby = 2000; assert.equal(g.say(b, 'name', { name: 'x' }).why, 'busy'); assert.ok(g.room.here().includes(b), 'nobody is thrown out for what others did'); assert.equal(g.say(1, 'start').t, 'ok'); const p = g.room.data.people.find(p => p.id === b); assert.equal(p.used || 0, 0, 'the game begins with a full share');
});
test('174: every bot that is asked thinks, each another time, the one on turn as well, and it does not wait for whoever has asked it', () => {
  const h = table(), ids = h.game(1, 3, { trade: 'wszyscy' }), me = seatOf(h, 1); playOn(h, ids, { until: s => s.phase === 'main' }); const turn = (me + 2) % 4, before = h.room.data.n; set(h, { turn, phase: 'main', offers: [], made: [0, 0, 0, 0], hands: Array(4).fill({ las: 3, gory: 3 }) }); h.room.data.talked = `${h.room.data.state.round},${turn}`; h.room.data.waited = 0;
  assert.equal(h.say(1, 'hold', { on: true }).t, 'ok'); assert.equal(send(h, 1, { type: 'offer', to: [0, 1, 2, 3].filter(p => p !== me), give: { las: 1 }, get: { gory: 1 } }).t, 'ok'); const at = h.t, own = () => h.room.data.state.offers.find(o => o.from === me); assert.deepEqual(own().answers, {});
  const when = []; for (let i = 1; i < 4; i++) { h.t = h.room.next(); h.room.tick(); when.push(h.t - at); assert.equal(Object.keys(own().answers).length, i); } assert.equal(new Set(when).size, 3, 'each at its own time'); assert.ok(when[0] >= T.glance[0] && when[2] <= T.glance[1] + 1, `only bots were asked: ${when}`); assert.ok(h.room.data.n > before); assert.deepEqual(h.faults, []);
});
test('174: how long a bot thinks: one to five seconds about an offer to people, less when only bots were asked; spread out, and the same whenever it is worked out', () => {
  for (const people of [true, false]) { const [from, to] = people ? T.muse : T.glance, l = Array.from({ length: 400 }, (_, i) => Room.muse({ id: 1 + (i >> 2) }, i % 4, people)); assert.ok(l.every(x => x >= from && x <= to)); for (let k = 0; k < 4; k++) assert.ok(l.filter(x => x >= from + (to - from) * k / 4 && x <= from + (to - from) * (k + 1) / 4).length > 60, `quarter ${k}`); assert.deepEqual(l, l.map((_, i) => Room.muse({ id: 1 + (i >> 2) }, i % 4, people))); }
});
test('151: offers are not counted while one person plays with bots; when others have left, too', () => {
  const alone = table(); alone.game(1, 2, { clock: 0 }); assert.equal(R.limit(alone.room.data.state), Infinity); const h = table(), ids = h.game(2, 1, { clock: 0 }); assert.equal(R.limit(h.room.data.state), 10); h.say(ids[1], 'leave'); assert.equal(R.limit(h.room.data.state), Infinity);
});
test('151: with a clock nobody can hold up the turn of a bot by offering again and again: when its time is over it plays on at once', () => {
  const h = table(), ids = h.game(2, 1, { clock: 45, trade: 'wszyscy' }), me = seatOf(h, 1); playOn(h, ids, { until: s => s.phase === 'main' }); const turn = h.room.data.seats.findIndex(s => s.bot !== undefined); set(h, { turn, phase: 'main', offers: [], made: [0, 0, 0], hands: Array(3).fill({ las: 3, gory: 3 }) });
  const from = h.t, mine = () => { const s = h.room.data.state; return s.turn === turn && s.phase === 'main'; }; let n = 0; h.say(1, 'hold', { on: true }); h.room.data.clock = { ...h.room.data.clock, from, left: 2000 };
  for (; mine() && n < 200; n++) { h.t += 200; send(h, 1, { type: 'offer', to: [turn], give: { las: 1 + n % 2 }, get: { gory: 1 } }); for (let i = 0; i < 50 && mine() && h.room.next() <= h.t; i++) h.room.tick(); }
  assert.ok(!mine(), 'the turn is over'); assert.ok(h.t - from <= 3000, `after ${h.t - from} ms`); assert.deepEqual(h.faults, []);
});
test('280: a room can have its own points for things; the game is played with them, to a number that fits', () => {
  const h = table(), b = h.join('Kuba'), values = { wies: 1, miasto: 4, droga: 0, porty: 3, kronika: 2 }; assert.equal(h.say(1, 'set', { set: { scoring: 'wlasne', values } }).t, 'ok'); assert.equal(h.say(1, 'set', { set: { values: null } }).why, 'bad'); assert.deepEqual(h.last(b, 'room').set.values, values);
  assert.equal(h.say(1, 'start').t, 'ok'); const v = h.last(b, 'view').view; assert.deepEqual(v.worth, { ...values, rycerze: 2 }); assert.equal(v.target, R.target('duza', v.players, 0, { scoring: 'wlasne', values })); assert.deepEqual(h.faults, []);
});
test('197, 199: a room has its own number of points, only sensible ones, and everybody sees the same shore', () => {
  const h = table(), b = h.join('Kuba'); for (const more of [11, -11, 1.5, '3', null]) assert.equal(h.say(1, 'set', { set: { more } }).why, 'bad'); assert.equal(h.say(b, 'set', { set: { more: 5 } }).why, 'host'); assert.equal(h.say(1, 'set', { set: { size: 'duza', more: 10 } }).t, 'ok'); assert.equal(h.say(1, 'start').t, 'ok');
  const [x, y] = [1, b].map(id => h.last(id, 'view').view); assert.equal(x.target, 2 * R.target('duza', x.players)); assert.ok(OstojaMap.backs.includes(x.map.back)); assert.equal(x.map.back, y.map.back); assert.deepEqual(h.faults, []);
});
// ---- how long everybody takes (PLAN 322)
test('the room counts the time of whoever is on turn: not while they are away, others must act or the dice roll; every phone gets it', () => {
  const h = table(), [a, b] = h.game(2, 0, { clock: 0, market: false }); const d = h.room.data, seat = () => d.state.turn, id = () => d.seats[seat()].who, rows = () => h.last(a, 'view').took;
  const first = seat(); h.t += T.show + 7000; assert.equal(h.say(id(), 'move', { move: person(h, id()) }).t, 'ok'); assert.equal(rows()[0][first], 7000); assert.deepEqual(h.last(b, 'view').took, rows());
  h.room.lost(id()); h.t += 5000; h.room.arrive(id()); h.t += 1000; assert.equal(h.say(id(), 'move', { move: person(h, id()) }).t, 'ok'); assert.equal(rows()[0][first], 8000, 'the time away does not count');
  while (d.state.phase === 'start') assert.equal(h.say(id(), 'move', { move: person(h, id()) }).t, 'ok'); const p = seat(), before = rows()[1]?.[p] ?? 0; h.t += 3000; h.say(id(), 'move', { move: { type: 'roll' } }); assert.equal(rows()[1][p], before + 3000);
  if (d.state.phase === 'main') { h.t += T.show + 2000; h.say(id(), 'move', { move: { type: 'end' } }); assert.equal(rows()[1][p], before + 5000, 'the dice do not count'); } assert.deepEqual(h.faults, []);
  const old = JSON.parse(JSON.stringify(d)); delete old.took; const r = Room.open(old, { send() {}, now: () => h.t }); r.lost(a); assert.deepEqual(old.took.rows, [], 'a room from before goes on');
});
test('341: the host chooses the pace of the bots; what gives people their time stays as it is', () => {
  const pauses = pace => { const h = table(); assert.equal(h.room.data.set.pace, 'spokojne'); if (pace) assert.equal(h.say(1, 'set', { set: { pace } }).t, 'ok'); const ids = h.game(1, 1, { clock: 0 }), at = (phase, mine) => { playOn(h, ids, { until: s => s.phase === phase && (s.turn === seatOf(h, 1)) === mine && s.last[0]?.type === (phase === 'main' ? 'roll' : 'end') }); return h.room.data.pause; }, l = [at('main', true), at('roll', false), at('main', false)]; assert.deepEqual(h.faults, []); return l; };      // after a person's roll, before a bot's, after a bot's
  assert.deepEqual([undefined, 'szybkie', 'bardzo'].map(pauses), [[T.show, T.pause, T.show], [T.show, 630, 1600], [T.show, 315, 800]]);
  const h = table(), b = h.join('B'); assert.equal(h.say(1, 'set', { set: { pace: 'zaraz' } }).why, 'bad'); assert.equal(h.say(b, 'set', { set: { pace: 'bardzo' } }).why, 'host'); assert.equal(h.say(1, 'set', { set: { pace: 'bardzo' } }).t, 'ok'); assert.equal(h.last(b, 'room').set.pace, 'bardzo');
  const o = { id: 7 }; assert.ok(Room.muse(o, 1, false, T, .35) <= T.glance[1] * .35); assert.equal(Room.muse(o, 1, true, T, .35), Room.muse(o, 1, true));
});

test('532: openings in rooms leave time to watch consecutive bot villages at every pace', () => {
  for (const pace of ['spokojne', 'szybkie', 'bardzo']) {
    const h = table(), ids = h.game(1, 3, { pace }), villages = [];
    let lastVillage = 0;
    playOn(h, ids, { until: s => s.phase !== 'start', each() {
      const d = h.room.data, move = d.state.last[0];
      if (move?.type !== 'build' || move.kind !== 'wies') return;
      if (d.seats[move.player].bot === undefined) { lastVillage = 0; return; }
      if (lastVillage) villages.push(h.t - lastVillage);
      lastVillage = h.t;
    } });
    assert.ok(villages.length);
    assert.ok(villages.every(ms => ms >= 2500 && ms <= 4000), `${pace}: ${villages}`);
  }
});

// ---- PLAN 283: whoever comes with the code waits at the door
test('283: the host alone hears who asks to come in; let in, they sit on the next seat with the colour they like', () => {
  const h = table(), b = h.join('Kuba'), c = h.knock('  <b>Zosia ', { hue: 4 }); assert.deepEqual(h.last(1, 'room').door, [{ id: c, name: 'b Zosia' }]); assert.equal(h.last(b, 'room').door, undefined); assert.deepEqual(h.inbox.get(c), [{ t: 'wait', host: 'Ola', here: true }], 'nothing about the room or the people in it');
  assert.ok(!JSON.stringify(h.last(1, 'room')).includes(h.room.data.door[0].ticket)); assert.equal(h.room.data.people.length, 2); assert.equal(h.say(b, 'let', { who: c, in: true }).why, 'host'); for (const more of [{ who: c }, { who: c, in: 1 }, { who: c, in: false, ban: 'x' }]) assert.equal(h.say(1, 'let', more).why, 'bad');
  assert.equal(h.say(1, 'let', { who: c, in: true }).t, 'ok'); assert.equal(h.last(c, 'welcome').me, c); const s = h.last(c, 'room').seats; assert.equal(s.length, Room.MAX_SEATS); assert.deepEqual([s[2].who, s[2].hue, s[2].here], [c, 4, true]); assert.equal(h.last(1, 'room').door, undefined); assert.equal(h.say(1, 'let', { who: c, in: false, ban: true }).t, 'ok', 'answered already'); assert.deepEqual(h.byes, []);
  h.room.lost(c); assert.equal(h.hello('Zosia', { ticket: h.room.data.people[2].ticket, join: undefined }).id, c, 'back without asking'); assert.deepEqual(h.faults, []);
});
test('283: a refusal is no ban: they may ask again after a while, a longer one each time; a ban holds for the room, through its next game too', () => {
  const h = table(), ticket = Room.newTicket(), ask = () => h.hello('Kuba', { ticket }), no = (more = {}) => { const { id } = ask(); h.room.arrive(id); assert.equal(h.say(1, 'let', { who: id, in: false, ...more }).t, 'ok'); return h.byes.at(-1); };
  assert.equal(no()[1], 'refused'); assert.equal(ask().bye, 'later'); h.t += T.again; assert.equal(no()[1], 'refused'); h.t += T.again; assert.equal(ask().bye, 'later'); h.t += T.again; assert.equal(no()[1], 'refused'); h.t += T.never; assert.equal(no({ ban: true })[1], 'banned'); h.t += 86_400_001; assert.equal(ask().bye, 'banned'); assert.equal(h.room.data.people.length, 1);
  h.restart(); assert.equal(ask().bye, 'banned'); h.say(1, 'seat', { seat: 1, bot: 1 }); h.say(1, 'start'); playOn(h, [1]); h.say(1, 'again'); assert.equal(ask().bye, 'banned'); assert.ok(h.hello('Kuba').id, 'by the phone, not by the name'); assert.equal(table().hello('Kuba', { ticket }).bye, undefined, 'another room knows nothing of it');
});
test('283: the host may ban somebody who sits in the room; without the tick they may ask again at once', () => {
  const h = table(), t = [Room.newTicket(), Room.newTicket()], [b, c] = t.map(ticket => h.join('X', { ticket })); assert.equal(h.say(1, 'out', { who: b, ban: 1 }).why, 'bad'); assert.equal(h.say(c, 'out', { who: b }).why, 'host'); h.say(1, 'out', { who: b }); h.say(1, 'out', { who: c, ban: true }); assert.deepEqual(h.byes, [[b, 'removed'], [c, 'banned']]); assert.ok(h.hello('X', { ticket: t[0] }).id); assert.equal(h.hello('X', { ticket: t[1] }).bye, 'banned');
});
test('283: the host is away: the one who waits is told, the next host gets the question, and after ten minutes it is over', () => {
  const h = table(), b = h.join('Kuba'), c = h.knock('Zosia'); h.room.lost(1); assert.deepEqual(h.last(c, 'wait'), { t: 'wait', host: 'Ola', here: false }); h.pass(T.host); assert.equal(h.room.data.host, b); assert.deepEqual(h.last(b, 'room').door, [{ id: c, name: 'Zosia' }]); assert.deepEqual(h.last(c, 'wait'), { t: 'wait', host: 'Kuba', here: true });
  h.pass(T.door - T.host - 1); assert.deepEqual(h.byes, []); h.pass(1); assert.deepEqual(h.byes, [[c, 'nobody']]); assert.equal(h.last(b, 'room').door, undefined);
  const k = table(), d = k.knock('Iga'); k.room.lost(1); k.pass(T.host * 1.5); k.room.arrive(1); assert.deepEqual(k.last(1, 'room').door, [{ id: d, name: 'Iga' }], 'alone in the room: the question waits for the way back'); k.say(1, 'leave'); assert.deepEqual(k.byes, [[1, 'left'], [d, 'gone']]); assert.ok(k.room.closed);
});
test('283: full rooms: a bot makes room for a person, nine people do not until the host frees a seat; whoever still waits when the game begins is told', () => {
  const h = table(); for (let seat = 1; seat < 9; seat++) h.say(1, 'seat', { seat, bot: 1 }); const b = h.join('Kuba'); assert.deepEqual(h.last(1, 'room').seats.map(s => s.who || 'bot'), [1, ...Array(7).fill('bot'), b]); assert.equal(new Set(h.last(1, 'room').seats.map(s => s.hue)).size, 9); const c = h.knock('Zosia'); h.say(1, 'start'); assert.deepEqual(h.byes, [[c, 'started']]); assert.equal(h.last(1, 'room').seats.length, 9);
  const k = table(); for (const x of 'ABC') k.join(x); const all = Array.from({ length: 6 }, (_, i) => k.knock(`G${i}`)); assert.equal(k.hello('one more').bye, 'busy'); for (const who of all.slice(0, 5)) k.say(1, 'let', { who, in: true }); assert.deepEqual(k.byes, []); assert.equal(k.last(1, 'room').door.length, 1, 'still at the door');
});
test('283: at the door: a broken connection gives the place up, a word is one too many, and asking without end is not possible', () => {
  const h = table(), b = h.knock('Kuba'); assert.deepEqual(h.room.here(), [1, b]); h.restart(); assert.deepEqual(h.room.here(), [1, b], 'also after a restart of the server'); h.room.lost(b); assert.equal(h.last(1, 'room').door, undefined); const c = h.knock('Zosia'); h.say(c, 'start'); assert.deepEqual(h.byes, [[c, 'bad']]); assert.equal(h.room.data.door.length, 0);
  const ticket = Room.newTicket(); let n = 0; for (; n < 99; n++) { const r = h.hello('Nag', { ticket }); if (r.bye) { assert.equal(r.bye, 'later'); break; } h.room.arrive(r.id); h.room.lost(r.id); } assert.equal(n, 30);
  let k = 0, bye; for (; k < 5000 && !bye; k++) { const r = h.hello('N'); bye = r.bye; if (!bye) { h.room.arrive(r.id); h.room.lost(r.id); } } assert.equal(bye, 'busy'); assert.ok(h.room.data.changes < 2100); assert.ok(Object.keys(h.room.data.asks).length <= 200); assert.equal(h.say(1, 'name', { name: 'Ala' }).t, 'ok', 'the host goes on');
});
test('283: whoever stands up is still seen by the host, and can be removed and banned', () => {
  const h = table(), ticket = Room.newTicket(), b = h.join('Kuba', { ticket }), c = h.join('Zosia'); h.say(b, 'stand'); h.say(c, 'stand'); let r = h.last(1, 'room'); assert.ok(!r.seats.some(s => s.who === b)); assert.ok(r.people.some(p => p.id === b));
  assert.equal(h.say(1, 'out', { who: b, ban: true }).t, 'ok'); assert.deepEqual(h.byes, [[b, 'banned']]); assert.equal(h.hello('Kuba', { ticket }).bye, 'banned'); h.room.lost(c); assert.equal(h.say(1, 'out', { who: c }).t, 'ok', 'also without a connection'); assert.deepEqual(h.last(1, 'room').people.map(p => p.id), [1]); assert.equal(h.last(1, 'room').seats.filter(s => s.who).length, 1); assert.deepEqual(h.faults, []);
});
test('283: a removal hits the one it names, never whoever sits there by now', () => {
  const h = table(), b = h.join('Kuba'), c = h.join('Zosia'); h.say(b, 'stand'); h.say(c, 'sit', { seat: 1 }); for (const bot of [null, 2]) assert.equal(h.say(1, 'seat', { seat: 1, bot }).why, 'taken', 'the seat has changed hands'); assert.deepEqual(h.byes, []);
  h.say(b, 'sit', { seat: 4 }); h.say(1, 'out', { who: b }); assert.deepEqual(h.byes, [[b, 'removed']], 'found on another seat'); assert.equal(h.last(1, 'room').seats[1].who, c); const { changes } = h.room.data; assert.equal(h.say(1, 'out', { who: b, ban: true }).t, 'ok', 'has left already'); assert.equal(h.room.data.changes, changes); assert.equal(h.say(1, 'out', { who: 'x' }).why, 'bad'); assert.equal(h.say(1, 'out', {}).why, 'bad');
});
test('283: a locked room: nobody new may knock, those who are in come back; it holds over a restart, another host and the next game', () => {
  const h = table(), t = Room.newTicket(), b = h.join('Kuba', { ticket: t }), c = h.knock('Zosia'); assert.equal(h.say(b, 'lock', { on: true }).why, 'host'); assert.equal(h.say(1, 'lock', { on: 1 }).why, 'bad'); assert.equal(h.last(1, 'room').locked, undefined);
  assert.equal(h.say(1, 'lock', { on: true }).t, 'ok'); assert.deepEqual(h.byes, [[c, 'locked']], 'who waited is told'); assert.equal(h.last(1, 'room').locked, true); assert.equal(h.last(1, 'room').door, undefined); h.restart();
  const before = JSON.stringify(h.room.data); for (let i = 0; i < 50; i++) assert.equal(h.hello('N').bye, 'locked'); assert.equal(JSON.stringify(h.room.data), before, 'knocking there costs nothing'); assert.equal(h.room.dirty, false);
  h.room.lost(b); assert.equal(h.hello('Kuba', { ticket: t, join: undefined }).id, b); assert.equal(h.hello('Kuba', { ticket: t }).id, b); h.room.arrive(b); h.say(1, 'start'); assert.equal(h.hello('N').bye, 'started'); playOn(h, [1, b]); h.say(1, 'again'); assert.equal(h.hello('N').bye, 'locked');
  h.say(1, 'leave'); assert.equal(h.room.data.host, b); assert.equal(h.hello('N').bye, 'locked'); assert.equal(h.say(b, 'lock', { on: false }).t, 'ok'); assert.ok(h.hello('N').id); assert.deepEqual(h.faults, []);
});
test('284: a new room has no time limit', () => { const h = table(); assert.equal(h.last(1, 'room').set.clock, 0); });

const placeUntil = (h, step = Infinity) => {
  while (state(h).phase === 'start' && state(h).start.step < step) {
    const s = state(h), move = R.legal(s, s.turn)[0];
    assert.equal(send(h, turnOf(h), move).t, 'ok');
  }
};
const guestTurn = (h, id) => {
  placeUntil(h);
  set(h, { turn: seatOf(h, id) });
};

test('440: only the host removes a player, whose pieces stay and seat never plays or reconnects', () => {
  const h = table(), ids = h.game(4, 0), [host, guest, other, last] = ids;
  placeUntil(h);
  const a = seatOf(h, guest), b = seatOf(h, other), initial = state(h), turn = initial.turn;
  const target = turn === a ? b : a, who = ids[target], ticket = h.room.data.people.find(p => p.id === who).ticket;
  assert.ok(initial.map.houses.some(x => x.team === target));
  assert.equal(h.say(other, 'out', { who: guest }).why, 'host');
  assert.equal(h.say(host, 'out', { who: host }).why, 'seat');
  assert.equal(state(h), initial);
  h.room.lost(who);
  assert.equal(h.hello('', { ticket, join: undefined }).id, who, 'an ordinary disconnect keeps the seat');
  assert.equal(h.say(host, 'out', { who }).t, 'ok');
  assert.equal(state(h).turn, turn, 'removing somebody else does not change the turn');
  assert.equal(state(h).map, initial.map);
  assert.deepEqual(h.byes.at(-1), [who, 'removed']);
  const gone = h.last(host, 'room').seats[target];
  assert.equal(gone.removed, true); assert.equal(gone.bot, undefined); assert.equal(gone.who, undefined);
  assert.ok(!h.room.here().includes(who)); assert.deepEqual(R.legal(state(h), target), []);
  assert.ok(!R.partners(state(h), turn).includes(target));
  assert.equal(h.hello('', { ticket, join: undefined }).bye, 'gone');
  assert.equal(h.hello('', { ticket }).bye, 'started');
  assert.equal(h.say(who, 'move', { move: { type: 'roll' } }), undefined);
  h.restart();
  assert.ok(R.removed(state(h), target));
  assert.equal(h.hello('', { ticket, join: undefined }).bye, 'gone');
  playOn(h, ids.filter(id => id !== who), { until: s => s.round > initial.round });
  assert.notEqual(state(h).turn, target);
  assert.ok(h.last(last, 'view').view.removed.includes(target));
  assert.deepEqual(h.faults, []);
});

test('440: removing the current player advances, and removing the last opponent ends the game', () => {
  const h = table(), ids = h.game(3, 0), [host, guest, other] = ids;
  guestTurn(h, guest);
  const first = state(h);
  assert.equal(h.say(host, 'out', { who: guest }).t, 'ok');
  assert.equal(turnOf(h), other);
  assert.equal(state(h).phase, 'roll');
  assert.equal(h.say(host, 'out', { who: other }).t, 'ok');
  assert.equal(h.room.data.phase, 'over');
  assert.equal(state(h).over.winner, 0);
  assert.deepEqual(state(h).over.best, [0]);
  assert.equal(state(h).map, first.map);
  assert.equal(h.say(host, 'skip', { seat: 0, round: 1 }).why, 'phase');
  assert.equal(h.say(host, 'again').t, 'ok');
  assert.deepEqual(h.last(host, 'room').seats.slice(1, 3), [{}, {}]);
  assert.deepEqual(h.faults, []);
});

test('441: only the host skips the expected turn and the same player keeps their seat, cards and pieces', () => {
  const h = table(), ids = h.game(3, 0), [host, guest] = ids;
  guestTurn(h, guest);
  const { turn, round, map, hands } = state(h);
  assert.equal(h.say(guest, 'skip', { seat: turn, round }).why, 'host');
  assert.equal(h.say(guest, 'move', { move: { type: 'skip' } }).why, 'move');
  assert.equal(h.say(host, 'skip', { seat: turn, round: round - 1 }).t, 'ok');
  assert.equal(state(h).turn, turn, 'a stale command cannot skip a new round');
  assert.equal(h.say(host, 'skip', { seat: turn, round }).t, 'ok');
  assert.equal(state(h).phase, 'roll');
  assert.equal(state(h).turn, (turn + 1) % ids.length);
  assert.deepEqual(state(h).hands, hands);
  assert.equal(state(h).map, map);
  assert.equal(seatOf(h, guest), turn);
  assert.deepEqual(h.byes, []);
  while (state(h).turn !== turn) {
    const s = state(h); assert.equal(h.say(host, 'skip', { seat: s.turn, round: s.round }).t, 'ok');
  }
  assert.ok(R.legal(state(h), turn).some(x => x.type === 'roll'));
  assert.deepEqual(h.faults, []);
});

test('440, 441: initial placement can skip a turn or remove a seat without blocking the snake order', () => {
  const h = table(), ids = h.game(4, 0), [host] = ids;
  placeUntil(h, 3);
  const { turn, round } = state(h), before = state(h).map;
  assert.equal(h.say(host, 'skip', { seat: turn, round, step: 3 }).t, 'ok');
  assert.equal(state(h).turn, turn, 'the same seat opens the return leg');
  assert.equal(state(h).start.step, 4);
  assert.equal(h.say(host, 'skip', { seat: turn, round, step: 3 }).t, 'ok');
  assert.equal(state(h).start.step, 4, 'the old command cannot skip its second placement');
  const removed = ids.find((id, p) => id !== host && p !== turn);
  assert.equal(h.say(host, 'out', { who: removed }).t, 'ok');
  assert.equal(state(h).map, before);
  placeUntil(h);
  assert.ok(!R.removed(state(h), state(h).turn));
  assert.deepEqual(h.faults, []);
});

test('440, 441: moderation clears only the affected discard and market choices before advancing', () => {
  for (const action of ['skip current', 'remove current', 'remove other']) {
    const h = table(), ids = h.game(3, 0), [host, guest, other] = ids;
    guestTurn(h, guest);
    const turn = state(h).turn, target = action === 'remove other' ? other : guest;
    set(h, { hands: ids.map(() => ({ las: 10 })) }); forceSeven(h);
    assert.equal(send(h, guest, { type: 'roll' }).t, 'ok');
    assert.equal(state(h).phase, 'discard');
    const acted = action.startsWith('skip') ? h.say(host, 'skip', { seat: turn, round: state(h).round }) : h.say(host, 'out', { who: target });
    assert.equal(acted.t, 'ok');
    assert.deepEqual(state(h).pending, [turn, (turn + 1) % ids.length, (turn + 2) % ids.length].filter(p => p !== ids.indexOf(target)));
    if (action.startsWith('skip')) assert.deepEqual(state(h).hands[turn], { las: 8 });
    h.restart();
    for (const player of [...state(h).pending]) assert.equal(send(h, ids[player], { type: 'discard', give: { las: 2 } }).t, 'ok');
    assert.equal(state(h).phase, 'market');
    assert.equal(state(h).pending.includes(ids.indexOf(target)), false);
    for (const player of [...state(h).pending]) assert.equal(send(h, ids[player], { type: 'market', give: null, get: null }).t, 'ok');
    if (action === 'remove other') { assert.equal(state(h).turn, turn); assert.equal(state(h).phase, 'main'); }
    else { assert.equal(turnOf(h), other); assert.equal(state(h).phase, 'roll'); assert.equal(state(h).skipped, undefined); }
    assert.deepEqual(h.faults, []);
  }
});

test('463: leaving during a seven settles the departing seat and preserves other players’ choices', () => {
  const h = table(), ids = h.game(3, 0), [host, guest, other] = ids;
  guestTurn(h, guest);
  set(h, { hands: ids.map(() => ({ las: 10 })) }); forceSeven(h);
  assert.equal(send(h, guest, { type: 'roll' }).t, 'ok');
  assert.equal(state(h).phase, 'discard');
  h.say(guest, 'leave');
  assert.deepEqual(state(h).pending, [seatOf(h, other), seatOf(h, host)]);
  assert.deepEqual(state(h).hands[seatOf(h, guest)], { las: 8 });
  for (const p of [...state(h).pending]) assert.equal(send(h, ids[p], { type: 'discard', give: { las: 2 } }).t, 'ok');
  assert.equal(state(h).phase, 'market');
  assert.deepEqual(state(h).pending, [seatOf(h, other), seatOf(h, host)]);
  for (const p of [...state(h).pending]) assert.equal(send(h, ids[p], { type: 'market', give: null, get: null }).t, 'ok');
  assert.equal(turnOf(h), other); assert.equal(state(h).phase, 'roll');
  h.room.arrive(guest);
  assert.deepEqual(h.last(guest, 'view').view.hands[seatOf(h, guest)], { las: 8 });
  assert.deepEqual(h.faults, []);
});

test('463: an opening placement waits for its returning player', () => {
  const h = table(), ids = h.game(3, 0), id = turnOf(h), before = state(h);
  h.say(id, 'leave');
  assert.ok(R.paused(state(h)));
  assert.equal(state(h).start, before.start); assert.equal(state(h).turn, before.turn);
  assert.deepEqual(R.waiting(state(h)), []);
  h.room.arrive(id);
  assert.equal(R.paused(state(h)), false);
  assert.equal(send(h, id, R.legal(state(h), before.turn)[0]).t, 'ok');
  placeUntil(h);
  assert.deepEqual(ids.map((_, p) => state(h).map.houses.filter(x => x.team === p).length), [2, 2, 2]);
  assert.deepEqual(h.faults, []);
});
