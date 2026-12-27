// Playing over Bluetooth: the room of src/room.js on the host's phone, the others over a pretended link (ui/near-radio.mjs).
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js'; import './bots.js'; import './room.js'; import './online.js'; import './nearby.js'; import { nearRadio } from './ui/near-radio.mjs';
const Rules = OstojaRules, Bots = OstojaBots, SEATS = OstojaRoom.MAX_SEATS, sleep = ms => new Promise(ok => setTimeout(ok, ms)), until = async (what, f, ms = 20_000) => { for (const end = Date.now() + ms; !f();) { assert.ok(Date.now() < end, `never: ${what}`); await sleep(3); } };
globalThis.fetch = () => { throw new Error('asked the internet'); }; globalThis.WebSocket = class { constructor() { throw new Error('asked the internet'); } };
const ROOM = { pause: 0, show: 0, offer: 200, away: 500, brief: 100, quick: 20, frames: 1e6 }, NET = { retry: [10, 30, 60], answer: 1500, wake: 250, grace: 50, hush: 50 }, memory = (l = []) => { const m = new Map(l); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function phone(radio, { store = memory(), why = null, times = {}, door = false } = {}) {      // a host lets everybody in at once, unless `door`
  const radioPhone = radio.phone(why), faults = [], near = OstojaNearby.create({ link: radioPhone.link, store, room: ROOM, net: NET, times: { linger: 60, idle: 150, heir: 400, seek: 60, scout: 100, rarely: 200, look: 50, ...times }, fault: (place, e) => faults.push(e) }), let_ = new Set();
  const o = near.connect((state, what) => {
    if (what === 'room' && !door) for (const { id } of state.room.door || []) if (!let_.has(id)) { let_.add(id); void o.let(id, true); }
    if (what === 'view') { const { view, seat } = state; if (view.me !== seat || view.hands.some((h, i) => (i === seat) !== !!h) || 'rng' in view) faults.push('saw too much'); }
  }, () => 'pl');
  return { o, state: o.state, near, store, faults, radio: radioPhone, end() { o.close(); radioPhone.die(); }, kill() { radioPhone.die(); const left = memory(store.m); o.close(); return left; } };      // kill: the app is gone at once, only what it had stored stays
}
async function table(radio, n, options) {      // n phones in one room, found by looking around
  const host = phone(radio, options), all = [host]; assert.deepEqual(await host.o.host('Ola'), { ok: true, code: host.state.code });
  for (let i = 1; i < n; i++) { const p = phone(radio, options); let rooms = []; p.near.watch(true, () => { rooms = p.near.rooms; }); await until('the room is seen', () => rooms.length); assert.deepEqual(rooms, [{ code: host.state.code, name: 'Ola' }]); p.near.watch(false); assert.equal((await p.o.join(rooms[0].code, `Gość ${i}`, i)).ok, true); all.push(p); }
  await until('everybody sits', () => host.state.room.seats.filter(s => s.who).length === n); return all;
}
async function play(all, { each = () => {}, stop = () => false, ms = 90_000 } = {}) {      // everybody plays at once, each from what their own phone shows
  const end = Date.now() + ms; let moves = 0;
  await Promise.all(all.map(async (_, i) => {
    while (!all[i].state.view?.over && !stop()) {
      const me = all[i], { view, status } = me.state; assert.ok(Date.now() < end, `the game takes too long: ${JSON.stringify([i, status, view?.phase, view?.round])}`);
      const mine = status === 'playing' && Rules.waiting(view).includes(view.me) && Bots.choose(view, 1); if (!mine) { await sleep(2); continue; } if ((await me.o.move(mine)).ok) await each(++moves);
    }
  })); return moves;
}
const calm = all => { for (const p of all) assert.deepEqual(p.faults, []); };

test('515: nearby phones receive the same shuffled number placement', async () => {
  const all = await table(nearRadio({ delay: 1 }), 2), [host] = all;
  try {
    const set = { seed: 130, size: 'srednia', shape: 'zatoka', deal: 'rowny', numbers: 'losowe' };
    assert.equal((await host.o.set(set)).ok, true);
    await until('both have the setup', () => all.every(p => p.state.room?.set?.numbers === 'losowe'));
    assert.equal((await host.o.start()).ok, true);
    await until('both see the map', () => all.every(p => p.state.view?.map));
    const expected = OstojaMap.make(set);
    for (const p of all) assert.deepEqual(p.state.view.map.cells, expected.cells);
    calm(all);
  } finally { all.forEach(p => p.end()); }
});
for (const n of [2, 4, 9]) test(`${n} phones around play a whole game`, { timeout: 120_000 }, async () => {
  const radio = nearRadio({ delay: 1 }), size = Math.min(n, SEATS), all = await table(radio, size), [host] = all;
  if (size < n) { const late = phone(radio); assert.deepEqual(await late.o.join(host.state.code, 'Za dużo'), { ok: false, why: 'full' }); late.end(); }
  assert.equal((await host.o.start()).ok, true); assert.ok(await play(all) > 30); await until('everybody sees the end', () => all.every(p => p.state.room.phase === 'over'));
  assert.equal(new Set(all.map(p => p.state.n)).size, 1); calm(all); all.forEach(p => p.end());
});
test('lost and late messages, and a cut in the middle: every move counts once and the game goes on to its end', { timeout: 120_000 }, async () => {
  const radio = nearRadio({ delay: 4 }), all = await table(radio, 4); let n = 0, cuts = 0; assert.ok((await all[0].o.start()).ok); radio.lose = () => ++n % 97 === 0;
  await play(all, { each: async k => { if (k % 25 === 0 && cuts < 5) { cuts++; radio.cut(); } } }); assert.ok(cuts >= 2); radio.lose = () => false; radio.cut();
  await until('everybody is back at the end', () => all.every(p => p.state.status === 'playing' && p.state.view.over && p.state.n === all[0].state.n)); calm(all); all.forEach(p => p.end());
});
test('the host\'s app is closed and starts again soon: the others wait, and the same host leads on', { timeout: 120_000 }, async () => {
  const radio = nearRadio({ delay: 1 }), all = await table(radio, 3, { times: { heir: 5000 } }), { code } = all[0].state; assert.ok((await all[0].o.start()).ok); await some(all, 25);
  const { n } = all[0].state, store = all[0].kill(); await until('the others notice', () => all.slice(1).every(p => p.state.status === 'lost')); await sleep(200); assert.equal(all[1].state.n, n, 'nothing moves without the host');
  all[0] = phone(radio, { store }); assert.equal(all[0].o.saved(), code); assert.equal((await all[0].o.resume()).ok, true); assert.equal(all[0].state.host, true); assert.ok(all[0].state.n >= n);
  await until('the others are back', () => all.every(p => p.state.status === 'playing')); await play(all); calm(all); all.forEach(p => p.end());
});
test('a guest starts the app again and has the same seat', async () => {
  const radio = nearRadio(), all = await table(radio, 3); assert.ok((await all[0].o.start()).ok); await until('the game', () => all[2].state.view); const { seat } = all[2].state; all[2] = phone(radio, { store: all[2].kill() }); assert.equal((await all[2].o.resume()).ok, true); await until('the view', () => all[2].state.view); assert.equal(all[2].state.seat, seat); calm(all); all.forEach(p => p.end());
});
test('the door: asked, refused, banned, let in', async () => {
  const radio = nearRadio(), host = phone(radio, { door: true }), a = phone(radio), b = phone(radio); await host.o.host('Ola'); const { code } = host.state, ja = a.o.join(code, 'Ala'); await until('Ala at the door', () => host.state.room.door?.length && a.state.status === 'asking'); assert.deepEqual([a.state.status, a.state.door], ['asking', { host: 'Ola', here: true }]);
  await host.o.let(host.state.room.door[0].id, false, true); assert.deepEqual(await ja, { ok: false, why: 'banned' }); assert.deepEqual(await a.o.join(code, 'Ala'), { ok: false, why: 'banned' });
  const jb = b.o.join(code, 'Bolek'); await until('Bolek at the door', () => host.state.room.door?.length); await host.o.let(host.state.room.door[0].id, true); assert.equal((await jb).ok, true); await until('no links are left of those who were sent away', () => host.radio.links.size === 1); assert.equal((await b.o.start()).why, 'host'); [host, a, b].forEach(p => p.end());
});
const some = async (all, much) => { let k = 0; await play(all, { each: m => { k = m; }, stop: () => k >= much }); await sleep(60); }, held = p => JSON.parse(p.store.getItem('ostoja.near.room')), led = (all, by) => until('one leads all', () => all.every(p => ['playing', 'waiting'].includes(p.state.status) && p.state.room.host === by.state.me && p.state.room.people.filter(x => x.here).length === all.length && p.state.n === by.state.n));
test('463: an explicitly departing Bluetooth host hands off immediately and can return', { timeout: 120_000 }, async () => {
  const radio = nearRadio({ delay: 1 }), all = await table(radio, 4), [a, b, c, d] = all;
  const seat = a.state.seat, { code, me } = a.state;
  try {
    await b.o.name('Basia'); assert.ok((await a.o.start()).ok); await some(all, 25);
    const hand = a.state.view.hands[seat], n = b.state.n, t = Date.now();
    await a.o.leave(); await led([b, c, d], b);
    assert.ok(Date.now() - t < 480, 'no waiting for the ordinary disconnect timer');
    assert.ok(b.state.n > n && b.state.host && !c.state.host);
    assert.equal(b.state.room.seats[seat].away, true); assert.equal(b.state.room.seats[seat].bot, undefined);
    assert.ok(Rules.absent(b.state.view, seat)); assert.equal(held(a), null); assert.equal(a.o.saved(), code);
    await until('the old one shows nothing', () => !a.radio.label && !a.radio.links.size);
    await some([b, c, d], 5);
    assert.equal((await a.o.resume()).ok, true); await led(all, b);
    assert.equal(a.state.me, me); assert.equal(a.state.seat, seat); assert.deepEqual(a.state.view.hands[seat], hand);
    assert.equal(b.state.room.seats[seat].away, undefined); assert.equal(held(a), null);
    calm(all);
  } finally { all.forEach(p => p.end()); }
});

test('463: Bluetooth guests can return, and the last hosting phone retains an empty room', async () => {
  const radio = nearRadio({ delay: 1 }), [a, b] = await table(radio, 2);
  const code = a.state.code;
  try {
    assert.equal((await a.o.start()).ok, true);
    await until('the first placement arrives', () => a.state.view && b.state.view);
    const seat = b.state.seat, hostSeat = a.state.seat;
    await b.o.leave();
    await until('one seat is away', () => a.state.room.seats[seat].away && Rules.paused(a.state.view));
    assert.equal(b.o.saved(), code);
    const old = held(a).state;
    await a.o.leave();
    await until('the last host is off air', () => !a.radio.label);
    assert.equal(a.o.saved(), code); assert.ok(held(a).state.absent.includes(hostSeat));
    assert.equal((await a.o.resume()).ok, true);
    await until('the same island is hosted again', () => a.state.view && a.state.host);
    assert.deepEqual(a.state.view.map.cells, old.map.cells); assert.ok(Rules.paused(a.state.view));
    assert.equal((await b.o.resume()).ok, true);
    await led([a, b], a); assert.equal(b.state.seat, seat); assert.equal(Rules.paused(a.state.view), false);
    calm([a, b]);
  } finally { [a, b].forEach(p => p.end()); }
});
test('the host is gone without a word: the next one leads after a while; twice in a row, and the last one alone keeps the room; the old host comes back as a guest with the old seat', { timeout: 120_000 }, async () => {
  const radio = nearRadio({ delay: 1 }), all = await table(radio, 4), [a, b, c, d] = all, seat = a.state.seat; assert.ok((await a.o.start()).ok); await some(all, 20); const { n } = b.state, t = Date.now(), store = a.kill(); await led([b, c, d], b); assert.ok(Date.now() - t >= 390, 'a short break changes nothing'); assert.ok(b.state.n >= n); assert.equal(held(b).term, 2);
  const a2 = phone(radio, { store }); assert.equal((await a2.o.resume()).ok, true); await led([a2, b, c, d], b); assert.equal(a2.state.seat, seat); assert.equal(a2.state.host, false); assert.equal(held(a2), null); await some([a2, b, c, d], 10);
  b.kill(); await led([a2, c, d], c); await some([a2, c, d], 5); assert.deepEqual(held(c).people.map(p => p.id), [3, 4, 1, 2], 'who has led stands at the end'); await c.o.leave(); await led([a2, d], d); a2.kill(); await until('alone', () => d.state.room.people.filter(x => x.here).length === 1); assert.equal((await d.o.move(Bots.choose(d.state.view, 1) || { type: 'end' })).why === 'gone', false); assert.equal(d.state.host, true); calm([a2, b, c, d]); d.end(); c.end();
});
for (const how of ['leaves', 'is gone']) test(`the host ${how} in the middle of a seven: everybody still gives back what they owe`, { timeout: 120_000 }, async () => {
  for (let i = 0; ; i++) {
    const radio = nearRadio(), all = await table(radio, 3), [a, b, c] = all, seven = () => a.state.view?.phase === 'discard' && a.state.view.pending.some(x => x !== a.state.seat); assert.ok((await a.o.start()).ok); await play(all, { stop: seven }); await sleep(30); if (!seven()) { all.forEach(p => p.end()); assert.ok(i < 20); continue; }
    const { n, view: { pending } } = a.state, { seat } = a.state; if (how === 'leaves') await a.o.leave(); else a.kill(); await led([b, c], b); if (b.state.n === n) assert.deepEqual(b.state.view.pending, pending); const rest = [b, c]; await play(rest, { stop: () => b.state.view.phase !== 'discard' }); await until('it goes on, departure settlement or the clock gives back for the old host', () => b.state.view.phase !== 'discard'); assert.ok(!pending.includes(seat) || b.state.n > n); await some(rest, 5); calm(all); return all.forEach(p => p.end());
  }
});
test('lost messages while the lead changes: nobody stays behind', { timeout: 120_000 }, async () => {
  const radio = nearRadio({ delay: 3 }), all = await table(radio, 4), [a, b, c, d] = all; let k = 0; assert.ok((await a.o.start()).ok); radio.lose = () => ++k % 23 === 0; await some(all, 15); a.kill(); await some([b, c, d], 15); await until('somebody leads', () => [b, c, d].some(p => p.state.host && p.state.status === 'playing')); await until('b has the others', () => [b, c, d].every(p => p.state.status === 'playing')); const first = [b, c, d].find(p => p.state.host), rest = [b, c, d].filter(p => p !== first); await first.o.leave(); await some(rest, 10); radio.lose = () => false; await until('one leads both', () => new Set(rest.map(p => p.state.room?.host)).size === 1 && rest.every(p => p.state.status === 'playing')); await play(rest); calm(all); all.forEach(p => p.end());
});
test('two groups lose each other and meet again: whoever kept somebody leads on, and nobody has two rooms', { timeout: 120_000 }, async () => {
  const radio = nearRadio({ delay: 1 }), all = await table(radio, 4), [a, b, c, d] = all; assert.ok((await a.o.start()).ok); await some(all, 12); const left = new Set([a.radio, c.radio]); radio.apart = (p, q) => left.has(p) !== left.has(q); b.radio.cut(); d.radio.cut();
  await until('b leads d', () => b.state.host && d.state.status === 'playing' && d.state.room.host === b.state.me); await some([a, c], 4); assert.equal(a.state.host, true); assert.deepEqual([held(a).term, held(b).term], [3, 2]); radio.apart = () => false; await led(all, a); assert.equal(b.state.host, false); assert.equal(held(b), null); await until('b shows nothing', () => !b.radio.label); await play(all); calm(all); all.forEach(p => p.end());
});
test('two phones lose each other: when they meet again, the one who took over leads', async () => {
  const radio = nearRadio(), [a, b] = await table(radio, 2), { seat } = a.state; assert.ok((await a.o.start()).ok); await sleep(30); radio.apart = () => true; a.radio.cut(); await until('b leads', () => b.state.host); assert.equal(a.state.host, true); radio.apart = () => false; await led([a, b], b); assert.equal(a.state.seat, seat); calm([a, b]); a.end(); b.end();
});
test('a guest who only walks away for a while takes nothing from the others', async () => {
  const radio = nearRadio(), all = await table(radio, 3), [a, b, c] = all; assert.ok((await a.o.start()).ok); radio.apart = (p, q) => (p === b.radio) !== (q === b.radio); b.radio.cut(); await until('b leads alone', () => b.state.host); await some([a, c], 3); const { n } = a.state; radio.apart = () => false; await led(all, a); assert.ok(b.state.n >= n); calm(all); all.forEach(p => p.end());
});
test('only the next in line holds a copy, it is the same as the room, and a move sends only what changed', { timeout: 60_000 }, async () => {
  const radio = nearRadio(), sent = [], all = await table(radio, 4), [a, b] = all;
  try { radio.lose = text => { if (text.startsWith('{"t":"copy"')) sent.push(text); return false; }; assert.ok((await a.o.start()).ok); await some(all, 60); assert.ok(sent.length > 30); assert.ok(!sent.some(x => x.includes('"all"')), 'whole only once'); const long = sent.map(x => x.length).sort((x, y) => x - y); console.log(`copy per change: median ${long[long.length >> 1]}, longest ${long.at(-1)}, whole ${a.store.getItem('ostoja.near.room').length}`); assert.ok(long[long.length >> 1] < 4000);
  const quietTurn = () => { const s = held(a).state; return !!s.over || s.phase === 'roll' && s.turn !== a.state.seat; };
  if (!quietTurn()) await play(all, { stop: quietTurn });
  await until('the next phone sees the same revision', () => b.state.n === held(a).n); await sleep(60);
  for (const p of all.slice(1)) assert.ok(![...p.store.m.values()].some(v => v.includes(held(a).secret)), 'never stored'); const was = held(a), only = d => Object.values(d.keys).map(k => k.k); await a.kill(); await led(all.slice(1), b); const now = held(b); assert.deepEqual([now.state, now.seats, now.set, only(now)], [was.state, was.seats, was.set, only(was)]); assert.deepEqual(all.slice(2).map(p => held(p)), [null, null]);
  } finally { all.forEach(p => p.end()); }
});
test('a locked room and who was banned: all as it was for the next one', async () => {
  const radio = nearRadio(), all = await table(radio, 3), [a, b, c] = all, y = phone(radio), { code } = a.state; await a.o.out(c.state.me, true); await until('out', () => c.state.status === 'off'); await a.o.lock(true); await a.o.leave(); await until('b leads', () => b.state.host && b.state.status === 'waiting'); assert.equal(b.state.room.locked, true); assert.deepEqual(await y.o.join(code, 'Nowy'), { ok: false, why: 'locked' }); assert.deepEqual(await c.o.join(code, 'Znowu'), { ok: false, why: 'banned' }); [...all, y].forEach(p => p.end());
});
test('somebody at the door when the host leaves: the next one is asked', async () => {
  const radio = nearRadio(), a = phone(radio, { door: true }), b = phone(radio), x = phone(radio); await a.o.host('Ola'); const { code } = a.state, asked = () => until('at the door', () => a.state.room.door?.length); void b.o.join(code, 'Bolek'); await asked(); await a.o.let(a.state.room.door[0].id, true); await until('in', () => b.state.status === 'waiting');
  const inside = x.o.join(code, 'Ela'); await asked(); await a.o.leave(); assert.equal((await inside).ok, true); await until('two again', () => b.state.host && b.state.room.seats.filter(s => s.who).length === 2); [a, b, x].forEach(p => p.end());
});
test('votes after a win go on with the next host', { timeout: 60_000 }, async () => {
  const radio = nearRadio(), all = await table(radio, 3), [a, b, c] = all; assert.ok((await a.o.start()).ok); await play(all); await until('asked', () => all.every(p => p.state.room.phase === 'over')); if (b.state.room.ask?.may) await b.o.vote(true); await sleep(20); const { ask } = held(a).votes ? a.state.room : {}; await a.o.leave(); await led([b, c], b); if (ask) assert.ok(held(b).votes); assert.equal(b.state.room.phase, 'over'); assert.equal((await b.o.again()).ok, true); await until('the next game', () => c.state.room.phase === 'lobby'); calm(all); all.forEach(p => p.end());
});
test('the last one leaves: nothing of the room stays', async () => { const radio = nearRadio(), [a] = await table(radio, 1); await a.o.leave(); assert.equal(held(a), null); await until('nothing is shown', () => !a.radio.label); a.end(); });
test('the proof: a phone that only calls itself the room gets no ticket, and a stolen ticket opens nothing', async () => {
  const radio = nearRadio(), all = await table(radio, 3), [a, b, c] = all, { code } = a.state; await sleep(30); const ticket = p => JSON.parse(p.store.getItem('ostoja.near.online')).ticket, stolen = ticket(c), got = [], bad = radio.phone(), thief = radio.phone();
  bad.link.addListener('message', ({ id, text }) => { got.push(text); bad.link.send({ id, text: JSON.stringify({ t: 'hi', c: 'x', p: 'y' }) }).catch(() => {}); bad.link.send({ id, text: '{"t":"bye","why":"gone"}' }).catch(() => {}); }); radio.apart = (p, q) => p === a.radio || q === a.radio; await bad.link.host({ label: `${code}|Ola|99|1|00000000` }); a.radio.cut();
  await until('they asked the false one', () => got.length > 3); assert.ok(got.every(x => !x.includes(ticket(b)) && !x.includes(stolen) && JSON.parse(x).t === 'hi')); assert.equal(c.o.saved(), code, 'and believe nothing it says'); bad.die(); radio.apart = () => false; await until('all are back', () => all.every(p => p.state.status === 'waiting'));
  const heard = []; thief.link.addListener('message', ({ text }) => heard.push(JSON.parse(text))); const { id } = await thief.link.join({ code }); await thief.link.send({ id, text: JSON.stringify({ t: 'hello', v: OstojaRoom.VERSION, name: 'C', ticket: stolen }) }); await until('sent away', () => heard.length); assert.deepEqual(heard[0], { t: 'bye', why: 'bad' }); assert.equal(c.state.status, 'waiting'); all.forEach(p => p.end()); thief.die();
});
test('the next in line is sent away: the secret and the keys they knew are worth nothing, everybody else comes back as before; the seat of the host is not for another phone', async () => {
  const radio = nearRadio(), all = await table(radio, 3), [a, b, c] = all, { code } = a.state, keys = p => JSON.parse(p.store.getItem('ostoja.near.keys'))[0][2]; await until('all have keys', () => all.every(p => held(a).keys[p.state.me]?.sure)); const was = held(a), mine = keys(c); assert.equal(was.keys[c.state.me].k, mine);
  await a.o.out(b.state.me, true); await until('new keys', () => held(a).secret !== was.secret && keys(c) !== mine && !held(a).keys[c.state.me].old.length); assert.equal(held(a).keys[c.state.me].k, keys(c)); assert.notEqual(held(a).keys[a.state.me].k, was.keys[a.state.me].k);
  a.radio.cut(); await until('back', () => c.state.status !== 'waiting'); await until('back again', () => c.state.status === 'waiting');
  const now = held(a), thief = radio.phone(), heard = [], { id } = await thief.link.join({ code }); thief.link.addListener('message', ({ text }) => heard.push(JSON.parse(text))); const say = m => thief.link.send({ id, text: JSON.stringify(m) }), host = a.state.me;
  await say({ t: 'hi', who: host, c: 'q' }); await until('an answer', () => heard.length); await say({ t: 'hello', v: OstojaRoom.VERSION, name: 'A', ticket: now.people.find(p => p.id === host).ticket, p: OstojaNearby.mac(now.keys[host].k, `guest|${code}|q|${heard[0].c}`) }); await until('sent away', () => heard.length > 1); assert.deepEqual(heard[1], { t: 'bye', why: 'bad' }); assert.equal(a.state.status, 'waiting'); all.forEach(p => p.end()); thief.die();
});
test('what the next in line knows is not enough to pass for somebody who is away; that one comes back as before', async () => {
  const radio = nearRadio(), all = await table(radio, 3), [a, b, c] = all, { code } = a.state, me = c.state.me; await until('all have keys', () => c.state.seat >= 0 && all.every(p => held(a).keys[p.state.me]?.sure)); const { seat } = c.state, copy = held(a); assert.ok(!JSON.stringify(copy).includes(JSON.parse(c.store.getItem('ostoja.near.keys'))[0][3].x), 'the secret of a phone stays there');
  radio.apart = (p, q) => p === c.radio || q === c.radio; c.radio.cut(); await until('c is away', () => !a.state.room.people?.find(p => p.id === me)?.here); await b.o.leave(); await until('another secret', () => held(a).secret !== copy.secret);
  const thief = radio.phone(), k = copy.keys[me], tries = [undefined, k.last, 'x'.repeat(64)]; for (const link of tries) { const heard = [], off = ({ text }) => heard.push(JSON.parse(text)), { id } = await thief.link.join({ code }); thief.link.addListener('message', off); const say = m => thief.link.send({ id, text: JSON.stringify(m) }); await say({ t: 'hi', who: me, c: 'q' }); await until('an answer', () => heard.some(m => m.t === 'hi')); await say({ t: 'hello', v: OstojaRoom.VERSION, name: 'C', ticket: copy.people.find(p => p.id === me).ticket, link, p: OstojaNearby.mac(k.k, `guest|${code}|q|${heard.find(m => m.t === 'hi').c}`) }); await until('sent away', () => heard.some(m => m.t === 'bye')); assert.equal(heard.find(m => m.t === 'bye').why, 'bad'); }
  { const l = JSON.parse(c.store.getItem('ostoja.near.keys')); l[0][3].n += 200; c.store.setItem('ostoja.near.keys', JSON.stringify(l)); }      // many links lost on the way lock nobody out
  thief.die(); radio.apart = () => false; await until('c is back', () => c.state.status === 'waiting' && a.state.room.people.find(p => p.id === me)?.here); assert.equal(c.state.me, me); assert.equal(c.state.seat, seat); all.forEach(p => p.end());
});
test('no copy holds the ticket of a phone that cannot prove itself yet, nor of one at the door', async () => {
  const radio = nearRadio(), [a, b] = await table(radio, 2, { door: false }), copies = [], early = []; radio.lose = text => { if (text.startsWith('{"t":"copy"')) { copies.push(text); const d = held(a); for (const x of [...d.door, ...d.people.filter(p => !d.keys[p.id]?.sure)]) if (text.includes(x.ticket)) early.push(x.name); } return false; };
  const c = phone(radio); assert.equal((await c.o.join(a.state.code, 'Nowy')).ok, true); await until('c can prove itself', () => held(a).keys[c.state.me]?.sure); await sleep(60); const { ticket } = held(a).people.find(p => p.id === c.state.me); assert.ok(copies.length > 1); assert.deepEqual(early, []); assert.ok(copies.at(-1).includes(ticket) || copies.some(x => x.includes(ticket)), 'then it is there'); assert.ok(!copies.some(x => /"(door|asks)":\{?[^}]*[0-9a-f]{32}/.test(x))); [a, b, c].forEach(p => p.end());
});
test('the sums behind the proof and the copy', async () => {
  const { createHmac } = await import('node:crypto'); for (const n of [0, 1, 47, 55, 56, 63, 64, 119, 120, 300]) { const text = 'ąb1|'.repeat(n).slice(0, n), key = OstojaRoom.newTicket(); assert.equal(OstojaNearby.mac(key, text), createHmac('sha256', key).update(text).digest('hex')); }
  const { diff, patch } = OstojaNearby; for (const [a, b] of [[{ a: [1, 2, 3], b: { c: 1 } }, { a: [1, 5], d: null }], [[1], [1, [2], { x: 1 }]], [{ a: 1 }, { a: { b: [] } }], [{ a: [] }, { a: {} }], [{ a: null }, { a: [0] }], [[1, 2], []]]) assert.deepEqual(patch(a, JSON.parse(JSON.stringify(diff(a, b)))), b); assert.equal(diff({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }), undefined);
});
test('another name is what the phones around see', async () => {
  const radio = nearRadio(), [host, a] = await table(radio, 2); await host.o.name('Aleksandra'); let rooms = []; a.near.watch(true, () => { rooms = a.near.rooms; }); await until('seen', () => rooms[0]?.name === 'Aleksandra'); host.end(); a.end();
});
test('it cannot start: every reason comes back, and nothing is left behind', async () => {
  for (const why of ['none', 'noplay', 'denied', 'off', 'location']) { const p = phone(nearRadio(), { why }); assert.deepEqual(await p.o.host('Ola'), { ok: false, why }); assert.equal(p.radio.label, null); assert.equal(p.store.getItem('ostoja.near.room'), null); let told = 0; p.near.watch(true, () => { told++; }); await until('the reason', () => told); assert.equal(p.near.why, why); p.end(); }
  const p = phone(nearRadio()); p.radio.link.host = async () => { throw new Error('radio'); }; assert.deepEqual(await p.o.host('Ola'), { ok: false, why: 'radio' }); p.end();
});
test('a host who is not there: a new guest hears it, whoever comes back to a room too, and may try again', async () => {
  const p = phone(nearRadio()); assert.deepEqual(await p.o.join('ACDEFG', 'Ola'), { ok: false, why: 'away' }); p.end();
  const radio = nearRadio(), [host, a] = await table(radio, 2), { code } = host.state; host.kill(); const b = phone(radio, { store: a.kill() }); assert.deepEqual(await b.o.resume(), { ok: false, why: 'away' }, 'the copy was only in memory'); assert.equal(b.o.saved(), code);
  b.store.setItem('ostoja.near.at', String(Date.now() - 13 * 3_600_000)); assert.equal(b.o.saved(), null, 'the room of yesterday'); b.end();
});
test('the host\'s own screen goes away without a word: the next one leads, and the old host comes back as a guest', async () => {
  const radio = nearRadio(), [host, a] = await table(radio, 2); host.o.close(); await until('the guest leads', () => a.state.host); assert.equal((await host.o.resume()).ok, true); await led([host, a], a); calm([host, a]); host.end(); a.end();
});
test('a phone that says nothing is let go; after a sleep of the host everybody gets the time to be heard', async () => {
  const radio = nearRadio(), [host, a] = await table(radio, 2, { times: { silent: 400, hello: 100, linger: 20, idle: 150, look: 40, gap: 10_000 } }); const mute = radio.phone(); await mute.link.join({ code: host.state.code }); assert.equal(host.radio.links.size, 2); await until('the mute one is gone', () => host.radio.links.size === 1);
  a.radio.say = () => {}; await until('and the frozen one', () => host.radio.links.size === 0); await until('the host sees it', () => !host.state.room.seats[1].here); host.end(); a.end(); mute.die();
});
test('the beat of the link drives the bots when the page\'s own timers hardly run', async t => {
  const radio = nearRadio(), [host] = await table(radio, 1); await host.o.seat(1, 1); const real = globalThis.setTimeout; let slow = false; t.after(() => { globalThis.setTimeout = real; });
  globalThis.setTimeout = (f, ms, ...a) => real(f, slow ? 60_000 : ms, ...a); slow = true; void host.o.start(); const wait = ms => new Promise(ok => real(ok, ms)); let i = 0; for (; i < 2000 && !(host.state.view && host.state.view.map.houses.length >= 2); i++) { await wait(2); host.radio.say('beat', {}); const { view } = host.state; if (view && Rules.waiting(view).includes(view.me)) void host.o.move(Bots.choose(view, 1)); }
  assert.ok(i < 2000, 'the bot has built'); host.end();
});
test('a phone that only pings and never says who it is does not keep its place', async () => {
  const radio = nearRadio(), [host] = await table(radio, 1, { times: { silent: 5000, hello: 150, linger: 20, idle: 150, look: 40, gap: 10_000 } }), odd = radio.phone(), { id } = await odd.link.join({ code: host.state.code });
  const t = setInterval(() => odd.link.send({ id, text: 'ping' }).catch(() => {}), 20); await until('it is gone', () => host.radio.links.size === 0); clearInterval(t); host.end(); odd.die();
});
test('a false room cannot put markup on the screen of a guest', async () => {
  const radio = nearRadio(), bad = radio.phone(), guest = phone(radio); await bad.link.host({ label: 'ABCDEF Ola' }); const seen = [];
  bad.link.addListener('message', ({ id }) => { bad.link.send({ id, text: JSON.stringify({ t: 'wait', host: '<img src=x onerror="a">', here: true, 'x"<b>': 1 }) }).catch(() => {}); }); const code = OstojaRoom.newCode(); await bad.link.host({ label: `${code} Ola` });
  void guest.o.join(code, 'Ela'); await until('the false host is heard', () => { seen.push(JSON.stringify(guest.state)); return seen.at(-1).includes('img'); }); assert.ok(!/[<>`']|\\"/.test(seen.at(-1)), seen.at(-1)); guest.end(); bad.die();
});

test('440, 441: over Bluetooth the host can skip a turn or remove a player without a bot replacement', async () => {
  const radio = nearRadio(), all = await table(radio, 3), [host, guest, other] = all;
  try {
    assert.equal((await host.o.start()).ok, true);
    await until('everybody sees the game', () => all.every(p => p.state.view));
    const { turn, round, start } = host.state.view, n = host.state.n;
    assert.equal((await guest.o.skip(turn, round, start.step)).why, 'host');
    assert.equal((await host.o.skip(turn, round, start.step)).ok, true);
    await until('both guests see the next placement', () => [guest, other].every(p => p.state.n > n));
    const { me, seat } = guest.state, code = host.state.code;
    assert.equal((await host.o.out(me)).ok, true);
    await until('the removed seat is known', () => guest.state.status === 'off' && other.state.room.seats[seat].removed);
    assert.equal(guest.state.error, 'removed');
    assert.equal(guest.o.saved(), null);
    assert.equal(other.state.room.seats[seat].bot, undefined);
    assert.ok(other.state.view.removed.includes(seat));
    assert.deepEqual(await guest.o.join(code, 'Gość 1'), { ok: false, why: 'started' });
    calm(all);
  } finally { all.forEach(p => p.end()); }
});
