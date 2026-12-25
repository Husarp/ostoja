// The bots know what a person on the same seat sees, and nothing else: the same view with other secrets behind it gives the same choice.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { play } from '../tools/simulate.mjs';
const R = OstojaRules, B = OstojaBots, GOODS = OstojaMoves.GOODS, total = o => Object.values(o || {}).reduce((a, b) => a + b, 0), copy = x => JSON.parse(JSON.stringify(x)), LEVELS = [0, 1, 2, 3, 4];
const frozen = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(frozen); } return x; };
// The same game for whoever sits at `me`, with everything changed that they cannot know: dice to come, the order of the cards, the cards of the others (points among them), and the goods of the others that nobody saw.
function otherwise(s, me, k) {
  const hands = s.hands.map((h, q) => { if (q === me) return h; const out = { ...s.known[q] }; for (let i = total(h) - total(out); i > 0; i--) { const g = GOODS[(k + q * 2 + i) % 5]; out[g] = (out[g] || 0) + 1; } return out; });
  const pile = [...s.deck, ...s.tales.flatMap((t, q) => q === me ? [] : Object.entries(t).flatMap(([c, n]) => Array(n).fill(c)))].reverse(), tales = s.tales.map((t, q) => { if (q === me) return t; const out = {}; for (let i = total(t); i > 0; i--) { const c = pile.splice((k * 7 + i) % pile.length, 1)[0]; out[c] = (out[c] || 0) + 1; } return out; });
  return { ...s, rng: s.rng ^ 0x5a5a5a + k, map: { ...s.map, seed: 987654 }, hands, deck: pile, tales };
}
test('314: other hands, cards, card pile and dice to come behind the same view: the same choice, on every level', () => {
  let tried = 0, goods = 0, cards = 0; for (const tradeRule of ['tura', 'wszyscy']) for (let i = 0; i < 4; i++) { let k = 0; play({ levels: [0, 1, 2, 3, 4].slice(0, 3 + i % 3).map((l, p) => (l + i + p) % 5), tradeRule, seed: 300 + i, extras: true, each: (s, m) => {
    if (++k % 12) return; const me = m.player, t = otherwise(s, me, k), v = R.view(s, me), w = R.view(t, me); assert.deepEqual(copy(w), copy(v), 'the view tells nothing of it'); tried++;
    if (JSON.stringify(t.hands) !== JSON.stringify(s.hands)) goods++; if (JSON.stringify(t.tales) !== JSON.stringify(s.tales)) cards++;
    for (const level of LEVELS) assert.deepEqual(B.choose(frozen(copy(w)), level), B.choose(v, level), `level ${level}`);
  } }); }
  console.log(`${tried} situations, in ${goods} the others held other goods, in ${cards} other cards`); assert.ok(tried > 40 && goods > 15 && cards > 10);
});
test('314: nothing stays from a look through the eyes of another seat', () => {
  let k = 0; play({ levels: [3, 4, 2, 1], seed: 320, extras: true, each: (s, m, v) => { if (++k % 15) return; const alone = LEVELS.map(l => B.choose(copy(v), l)); for (let q = 0; q < s.players; q++) for (const l of LEVELS) B.choose(R.view(s, q), l); assert.deepEqual(LEVELS.map(l => B.choose(R.view(s, m.player), l)), alone); } }); assert.ok(k > 60);
});
// Swaps with the bank and between two others are private (R.heard came with that rule).
test('314: what others swapped in private changes nothing', { skip: !R.heard && 'swaps are still open in these rules' }, () => {
  let s = R.create({ map: OstojaMap.make({ seed: 7 }), players: 3, seed: 3, tales: true, awards: true }); while (s.phase === 'start') s = R.apply(s, B.choose(R.view(s, s.turn), 3)); const hands = [{ las: 5, owce: 5 }, { gory: 3, zboze: 1, owce: 2 }, { gory: 2, glina: 2 }], base = { ...s, phase: 'main', hands, known: copy(hands) };
  const same = (a, b, me) => { assert.deepEqual(copy(R.view(a, me)), copy(R.view(b, me))); for (const x of [a, b]) x.over = null; for (const turn of [x => x, x => ({ ...x, turn: me, phase: 'main', offers: [] })]) for (const l of LEVELS) assert.deepEqual(B.choose(R.view(turn(a), me), l), B.choose(R.view(turn(b), me), l), `level ${l}`); };
  const bank = get => R.apply(base, { type: 'bank', player: 0, give: 'las', get }); same(bank('zboze'), bank('gory'), 1);
  const fair = (give, get) => R.apply({ ...base, phase: 'market', pending: [0, 1] }, { type: 'market', player: 0, give, get }); same(fair({ las: 1 }, { zboze: 1 }), fair(null, null), 1);
  const deal = (give, get) => { let x = R.apply(base, { type: 'offer', player: 0, to: [2], give, get }); x = R.apply(x, { type: 'accept', player: 2, offer: x.offers[0].id }); return R.apply(x, { type: 'take', player: 0, offer: x.offers[0].id, from: 2 }); }; same(deal({ las: 1 }, { gory: 1 }), deal({ owce: 1 }, { glina: 1 }), 1);
});
test('314: the app and the room hand a bot nothing but the view of its seat', () => {
  const read = f => readFileSync(new URL(f, import.meta.url), 'utf8'), app = [...read('./ui/app.js').matchAll(/OstojaBots\.choose\((.{7})/g)], room = read('./room.js'); assert.ok(app.length > 1); for (const x of app) assert.equal(x[1], 'R.view(');
  for (const x of room.matchAll(/B\.choose\((.)/g)) assert.equal(x[1], 'v'); assert.match(room, /const v = R\.view\(data\.state, seat\); try \{ m = B\.choose\(v,/); for (const x of [...room.matchAll(/[^ ]late\((.{7})/g)]) assert.equal(x[1], 'R.view(');
});
