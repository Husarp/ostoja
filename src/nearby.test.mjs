// Phones side by side: the room of src/room.js on the host's phone, the others over a pretended link (ui/near-radio.mjs).
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js'; import './bots.js'; import './room.js'; import './online.js'; import './nearby.js'; import { nearRadio } from './ui/near-radio.mjs';
const Rules = OstojaRules, Bots = OstojaBots, SEATS = OstojaRoom.MAX_SEATS, sleep = ms => new Promise(ok => setTimeout(ok, ms)), until = async (what, f, ms = 20_000) => { for (const end = Date.now() + ms; !f();) { assert.ok(Date.now() < end, `never: ${what}`); await sleep(3); } };
globalThis.fetch = () => { throw new Error('asked the internet'); }; globalThis.WebSocket = class { constructor() { throw new Error('asked the internet'); } };
const ROOM = { pause: 0, show: 0, offer: 200, away: 500, frames: 1e6 }, NET = { retry: [10, 30, 60], answer: 1500, wake: 250, grace: 50, hush: 50 }, memory = (l = []) => { const m = new Map(l); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function phone(radio, { store = memory(), why = null, times = { linger: 60, idle: 150 }, door = false } = {}) {      // a host lets everybody in at once, unless `door`
  const radioPhone = radio.phone(why), faults = [], near = OstojaNearby.create({ link: radioPhone.link, store, room: ROOM, net: NET, times, fault: (place, e) => faults.push(e) }), let_ = new Set();
  const o = near.connect((state, what) => {
    if (what === 'room' && !door) for (const { id } of state.room.door || []) if (!let_.has(id)) { let_.add(id); void o.let(id, true); }
    if (what === 'view') { const { view, seat } = state; if (view.me !== seat || view.hands.some((h, i) => (i === seat) !== !!h) || 'rng' in view) faults.push('saw too much'); }
  }, () => 'pl');
  return { o, state: o.state, near, store, faults, radio: radioPhone, end() { o.close(); radioPhone.die(); }, kill() { radioPhone.die(); const left = memory(store.m); o.close(); return left; } };      // kill: the app is gone at once, only what it had stored stays
}
async function table(radio, n, options) {      // n phones in one room, found by looking around
  const host = phone(radio, options), all = [host]; assert.deepEqual(await host.o.host('Ola'), { ok: true, code: host.state.code });
  for (let i = 1; i < n; i++) { const p = phone(radio); let rooms = []; p.near.watch(true, () => { rooms = p.near.rooms; }); await until('the room is seen', () => rooms.length); assert.deepEqual(rooms, [{ code: host.state.code, name: 'Ola' }]); p.near.watch(false); assert.equal((await p.o.join(rooms[0].code, `Gość ${i}`, i)).ok, true); all.push(p); }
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
test('the host\'s app is closed in the middle: the others wait, and the game goes on when it starts again', { timeout: 120_000 }, async () => {
  const radio = nearRadio({ delay: 1 }), all = await table(radio, 3), { code } = all[0].state; assert.ok((await all[0].o.start()).ok); let k = 0; await play(all, { each: m => { k = m; }, stop: () => k >= 25 }); await sleep(50);
  const { n } = all[0].state, store = all[0].kill(); await until('the others notice', () => all.slice(1).every(p => p.state.status === 'lost')); await sleep(200); assert.equal(all[1].state.n, n, 'nothing moves without the host');
  assert.equal(all[1].o.saved(), code); all[0] = phone(radio, { store }); assert.equal(all[0].o.saved(), code); assert.equal((await all[0].o.resume()).ok, true); assert.equal(all[0].state.host, true); assert.ok(all[0].state.n >= n);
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
test('the host leaves for good: the room is closed for everybody and nothing of it stays', async () => {
  const radio = nearRadio(), all = await table(radio, 3); await all[0].o.start(); await until('the game', () => all.every(p => p.state.view)); await all[0].o.leave(); await until('all are out', () => all.every(p => p.state.status === 'off')); assert.deepEqual(all.map(p => p.state.error), [null, 'gone', 'gone'].map((x, i) => i ? x : all[0].state.error));
  await until('nobody sees the phone any more', () => !all[0].radio.label && !all[0].radio.links.size); for (const p of all) assert.equal(p.o.saved(), null); assert.equal(all[0].store.getItem('ostoja.near.room'), null); all.forEach(p => p.end());
});
test('the host never becomes somebody else, and another name is what the phones around see', async () => {
  const radio = nearRadio(), [host, a] = await table(radio, 2); await host.o.name('Aleksandra'); await until('the new name', () => host.radio.label === `${host.state.code}|Aleksandra`); let rooms = []; a.near.watch(true, () => { rooms = a.near.rooms; }); await until('seen', () => rooms[0]?.name === 'Aleksandra');
  assert.equal(JSON.parse(host.store.getItem('ostoja.near.room')).host, a.state.room.host); host.end(); a.end();
});
test('it cannot start: every reason comes back, and nothing is left behind', async () => {
  for (const why of ['none', 'noplay', 'denied', 'off', 'location']) { const p = phone(nearRadio(), { why }); assert.deepEqual(await p.o.host('Ola'), { ok: false, why }); assert.equal(p.radio.label, null); assert.equal(p.store.getItem('ostoja.near.room'), null); let told = 0; p.near.watch(true, () => { told++; }); await until('the reason', () => told); assert.equal(p.near.why, why); p.end(); }
  const p = phone(nearRadio()); p.radio.link.host = async () => { throw new Error('radio'); }; assert.deepEqual(await p.o.host('Ola'), { ok: false, why: 'radio' }); p.end();
});
test('a host who is not there: a new guest hears it, whoever comes back to a room too, and may try again', async () => {
  const p = phone(nearRadio()); assert.deepEqual(await p.o.join('ACDEFG', 'Ola'), { ok: false, why: 'away' }); p.end();
  const radio = nearRadio(), [host, a] = await table(radio, 2), { code } = host.state; host.kill(); const b = phone(radio, { store: a.kill() }); assert.deepEqual(await b.o.resume(), { ok: false, why: 'away' }); assert.equal(b.o.saved(), code);
  b.store.setItem('ostoja.near.at', String(Date.now() - 13 * 3_600_000)); assert.equal(b.o.saved(), null, 'the room of yesterday'); b.end();
});
test('the host\'s own screen goes away without a word: the room sleeps and wakes up with it', async () => {
  const radio = nearRadio(), [host, a] = await table(radio, 2); host.o.close(); await until('nothing is shown', () => !host.radio.label); await until('the guest waits', () => a.state.status === 'lost'); assert.equal((await host.o.resume()).ok, true); await until('the guest is back', () => a.state.status === 'waiting'); calm([host, a]); host.end(); a.end();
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
