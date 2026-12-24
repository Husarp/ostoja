// Goods leave a hand exactly once (App review 4, point 16). The costs, exchanges and trades are worked out here once more, apart from the rules, after every single move of whole games;
// then the same for what one phone is shown of an online room, a move sent twice included.
import test from 'node:test'; import assert from 'node:assert/strict'; import './map.js'; import './ui/moves.js'; import './rules.js'; import './bots.js'; import './room.js';
const R = OstojaRules, B = OstojaBots, M = OstojaMoves, Room = OstojaRoom, GOODS = M.GOODS;
const COSTS = { klasyczne: { droga: { las: 1, glina: 1 }, wies: { las: 1, glina: 1, owce: 1, zboze: 1 }, miasto: { gory: 3, zboze: 2 }, karta: { gory: 1, zboze: 1, owce: 1 } }, ostoja: { droga: { las: 1, gory: 1 }, wies: { las: 1, glina: 1, owce: 1, zboze: 1 }, miasto: { gory: 3, zboze: 2 }, karta: { las: 1, zboze: 1, owce: 1 } }, wlasne: { droga: { owce: 2 }, wies: { glina: 1, las: 2 }, miasto: { gory: 2, zboze: 2, las: 1 }, karta: { zboze: 1, glina: 1 } } };
const put = (l, p, goods, sign) => { for (const [k, n] of Object.entries(goods || {})) l[p][k] = (l[p][k] || 0) + sign * n; }, pay = (l, p, goods) => put(l, p, goods, -1), get = (l, p, goods) => put(l, p, goods, 1);
// What every hand must hold after these events, from what it held before. `hands`: known hands, others may be left out (a view).
function book(hands, events, costs, turn, free) {
  const l = hands.map(h => h ? { ...h } : {});
  for (const e of events) {
    if (e.type === 'build' && !e.first && !(e.kind === 'droga' && free > 0)) pay(l, e.player, costs[e.kind]); if (e.type === 'buy') pay(l, e.player, costs.karta);
    if (e.type === 'bank') { pay(l, e.player, { [e.give]: e.rate }); get(l, e.player, { [e.get]: 1 }); } if (e.type === 'market') { pay(l, e.player, e.give); get(l, e.player, e.get); } if (e.type === 'discard') pay(l, e.player, e.give); if (e.type === 'harvest') e.got.forEach((x, p) => get(l, p, x));
    if (e.type === 'take') { pay(l, e.player, e.get); get(l, e.from, e.get); pay(l, e.from, e.give); get(l, e.player, e.give); }
    if (e.type === 'play') { if (e.kind === 'danina') for (const p of e.from) { pay(l, p, { [e.good]: 1 }); get(l, e.player, { [e.good]: 1 }); } get(l, e.player, e.kind === 'wozy' ? e.get : e.got); }
  }
  return l;
}
const same = (a, b) => GOODS.every(k => (a[k] || 0) === (b[k] || 0)), text = h => JSON.stringify(h);

test('whole games: every build, card, exchange, trade and seven moves exactly the goods it should, once', () => {
  const seen = {};
  for (let i = 0; i < 30; i++) {
    const costs = Object.keys(COSTS)[i % 3], n = 2 + i % 5; let s = R.create({ map: OstojaMap.make({ seed: i + 1, size: 'srednia' }), players: n, seed: i + 50, tales: true, awards: true, costs, own: COSTS.wlasne, early: i % 4 === 0, tradeRule: i % 2 ? 'wszyscy' : 'tura' }), k = 0;
    while (!s.over && ++k < 9000) {
      const read = s.phase === 'main' && s.offers.find(o => o.from !== s.turn && o.to.every(q => o.answers[q])), p = read ? read.from : R.waiting(s)[0], old = s, m = B.choose(R.view(s, p), 1) || { type: 'cancel', player: p, offer: read.id };
      s = R.apply(s, m); const first = old.phase === 'start', want = book(old.hands, s.last.map(e => ({ ...e, first })), COSTS[costs], old.turn, old.free); s.hands.forEach((h, q) => assert.ok(same(h, want[q]), `${m.type} ${m.kind || ''} of ${p}, hand of ${q}: ${text(old.hands[q])} became ${text(h)}, not ${text(want[q])}`));
      const kind = m.type === 'build' ? first ? 'the start' : old.free > 0 && m.kind === 'droga' ? 'free path' : m.kind : m.type; seen[kind] = (seen[kind] || 0) + 1; if (['accept', 'counter', 'refuse', 'offer', 'cancel', 'end', 'free path'].includes(kind)) assert.deepEqual(s.hands, old.hands);
    }
    assert.ok(s.over);
  }
  for (const k of ['droga', 'wies', 'miasto', 'buy', 'free path', 'bank', 'take', 'accept', 'counter', 'market', 'discard', 'play']) assert.ok(seen[k] > 5, `${k}: ${seen[k]}`);
});
test('online: what a phone sees of its hand is right after every move, also when a move is sent twice', () => {
  const seen = {}; let twice = 0;
  for (let seed = 1; seed < 7; seed++) {
    let t = 1e6, r = seed; const { data } = Room.make({ code: 'ACDEFG', name: 'Ewa', now: t }), out = [], random = () => (r = Math.imul(r, 1103515245) + 12345 >>> 0) >>> 3, room = Room.open(data, { send: (id, m) => out.push(m), now: () => t, random, fault: (at, e) => { throw e; } }); let id = 0;
    const say = m => room.receive(1, JSON.stringify({ id: ++id, ...m })); room.arrive(1); say({ t: 'set', set: { size: 'srednia', costs: seed % 2 ? 'klasyczne' : 'ostoja' } }); for (const seat of [1, 2]) say({ t: 'seat', seat, bot: 1 }); say({ t: 'seats', count: 3 }); say({ t: 'start' });
    let view = null, map = null; const read = () => { for (const m of out.splice(0)) { if (m.t === 'no') assert.fail(`${m.why} ${m.text}`); if (m.t !== 'view') continue; const v = m.view, me = v.me; if (view) { const first = view.phase === 'start', last = v.last.map(e => ({ ...e, first, ...(e.type === 'discard' && e.player !== me ? { give: {} } : {}) })), want = book(view.hands, last, COSTS[v.costs], view.turn, view.free); assert.ok(same(v.hands[me], want[me]), `${text(v.last)}: ${text(view.hands[me])} became ${text(v.hands[me])}`); assert.equal(v.counts[me], Object.values(v.hands[me]).reduce((a, b) => a + b, 0)); for (const e of last) if (e.player === me) seen[e.type] = (seen[e.type] || 0) + 1; } map = v.map?.cells ? v.map : { ...map, ...v.map }; view = { ...v, map }; } };
    read(); for (let i = 0; i < 6000 && data.phase === 'game'; i++) {
      const s = data.state, answers = s.phase === 'main' && s.offers.find(o => o.from === 0 && o.to.every(q => o.answers[q])), mine = answers || R.waiting(s)[0] === 0 ? B.choose(R.view(s, 0), 1) : null;
      if (mine) { const { player, ...move } = mine, same_ = JSON.stringify({ id: ++id, t: 'move', move }), before = JSON.stringify(data.state.hands); t += 500; room.receive(1, same_); const after = JSON.stringify(data.state.hands); read(); room.receive(1, same_); assert.equal(JSON.stringify(data.state.hands), after, 'the second one does nothing'); if (before !== after) twice++; read(); } else { t = Math.max(t + 1, room.next()); room.tick(); read(); }
    }
    assert.equal(data.phase, 'over');
  }
  assert.ok(twice > 60 && seen.build > 30 && seen.buy > 0 && seen.take > 0 && seen.offer > 5, JSON.stringify({ twice, ...seen }));
});
