// People made of a few plain habits, to measure the bots against (tools/strength.mjs). Not in the game. person(view, kind) sees what a player sees and returns one legal move, like OstojaBots.choose.
// 'osoba', somebody who knows such games fairly well: takes corners with good dots by eye, prefers different goods; goes for whatever they miss the fewest goods for, a town before a village; asks once or twice
//   in most turns for the good they lack and gives what they have most of; goes to the bank when that finishes a buy; a tale card or a path to the longest road from spare goods; plays a card when it plainly helps.
//   They count nobody's goods, do not work out times, and look only two paths far.
// 'nowicjusz', the first or second game: misjudges the dots badly, buys the first thing they can pay, forgets to trade in most turns, does not think of awards, often forgets a card.
const R = OstojaRules, M = OstojaMoves, GOODS = M.GOODS, KINDS = { osoba: { eye: .3, forget: .3, offers: 2, awards: .6, card: .8, late: .06, eager: 0 }, nowicjusz: { eye: .9, forget: .7, offers: 1, awards: 0, card: .4, late: .2, eager: .6 } };
const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0), missing = (h, c) => M.missing(h, c), lacks = (h, c) => missing(h, c).reduce((n, x) => n + x[1], 0);
const chance = (...a) => { let h = 2166136261; for (const x of a.join('|')) h = Math.imul(h ^ x.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
export function person(v, kind) {
  const P = KINDS[kind], me = v.me, b = R.board(v.map), hand = v.hands[me], cost = R.cost(v), game = v.map.cells.map(c => c.n || 0).join(''), luck = (...a) => chance(game, me, ...a), now = (tag) => luck(v.round, v.turn, tag);
  const mine = [...b.house].filter(([, h]) => h.team === me), own = new Set(mine.flatMap(([k]) => b.g.corners.get(k).cells.map(c => c.t)));
  const eye = (k, fresh = true) => { const c = b.g.corners.get(k).cells.filter(x => x.t !== 'pust'), kinds = new Set(c.map(x => x.t)); return c.reduce((s, x) => s + OstojaMap.pips(x.n), 0) * (1 + P.eye * (luck(k) - .5)) + kinds.size + (fresh ? [...kinds].filter(t => !own.has(t)).length * 1.2 : 0); };
  const best = (l, f) => l.reduce((a, x) => a === null || f(x) > f(a) ? x : a, null), free = k => !b.house.has(k) && b.next.get(k).every(x => !b.house.has(x.to));
  if (v.over) return null;
  // What they are after: the thing with the fewest goods missing.
  const goals = () => {
    const out = mine.filter(([, h]) => h.kind === 'wies').map(([k]) => ({ kind: 'miasto', place: k, cost: cost.miasto, n: lacks(hand, cost.miasto) - 1 - eye(k, false) / 40 }));
    for (const c of R.places(v, me, 'wies')) out.push({ kind: 'wies', place: c.id, cost: cost.wies, n: lacks(hand, cost.wies) - .3 - eye(c.id) / 40 });
    for (const e of M.places(v.map, me, 'droga', { g: b.g })) for (const k of [e.a, e.b]) { const near = free(k) ? k : b.house.has(k) ? null : best(b.next.get(k).filter(x => !b.road.has(x.edge) && free(x.to)).map(x => x.to), x => eye(x)); if (near) out.push({ kind: 'droga', place: e.id, cost: cost.droga, n: lacks(hand, cost.droga) + 1 + (near === k ? 0 : 1) - eye(near) / 20 }); }
    return out.sort((x, y) => x.n - y.n);
  };
  const after = () => { const l = goals(); return l[0] || null; }, spare = c => GOODS.map(k => [k, (hand[k] || 0) - (c?.[k] || 0)]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]);
  if (v.phase === 'start') { if (v.turn !== me) return null; const l = R.legal(v, me); return l[0].kind === 'wies' ? best(l, m => eye(m.place)) : best(l, m => { const e = b.g.edges.get(m.place), to = e.a === v.start.from ? e.b : e.a; return Math.max(0, ...b.next.get(to).filter(x => x.to !== v.start.from && free(x.to)).map(x => eye(x.to))); }); }
  if (v.phase === 'discard') { if (!v.pending.includes(me)) return null; const give = {}, h = { ...hand }, c = after()?.cost || {}; for (let n = R.due(v, me); n > 0; n--) { const k = best(GOODS.filter(g => h[g]), g => h[g] - (c[g] || 0)); h[k]--; give[k] = (give[k] || 0) + 1; } return { type: 'discard', player: me, give }; }
  if (v.phase === 'market') { if (!v.pending.includes(me)) return null; const g = after(), l = g && missing(hand, g.cost)[0], s = g && spare(g.cost).find(x => x[0] !== l?.[0]); return { type: 'market', player: me, give: l && s ? { [s[0]]: 1 } : null, get: l && s ? { [l[0]]: 1 } : null }; }
  if (v.phase === 'thief') return v.turn === me ? R.legal(v, me).find(m => m.from !== null) || R.legal(v, me)[0] : null;
  const goal = after(), good = (get, give) => { const c = goal?.cost || {}, l = Object.fromEntries(missing(hand, c)); return M.canPay(hand, give) && Object.entries(give).every(([k, n]) => (hand[k] || 0) - n >= (c[k] || 0)) && (Object.keys(get).some(k => l[k]) && sum(give) <= sum(get) + 1 || Object.keys(get).some(k => !hand[k]) && Object.entries(give).every(([k, n]) => hand[k] > n) && sum(give) <= sum(get)); };      // what the goal lacks, or a good they have none of for one they have more of
  const asked = v.offers.find(o => o.to.includes(me) && !o.answers[me]);
  if (asked && R.acting(v)) { const no = { type: 'refuse', player: me, offer: asked.id }; if (R.open(asked)) return no; for (const get of R.ways(asked.give)) for (const give of R.ways(asked.get)) if (good(get, give)) return R.asks(asked) ? { ...no, type: 'counter', give: { ...give }, get: { ...get } } : { ...no, type: 'accept' }; return no; }
  if (v.turn === me && v.phase === 'roll') return { type: 'roll', player: me }; if (v.phase !== 'main') return null;
  const offers = v.offers.filter(o => o.from === me); for (const o of offers) for (const [from, a] of Object.entries(o.answers)) if (a !== 'nie' && a.give && good(a.give, a.get)) return { type: 'take', player: me, offer: o.id, from: +from };
  if (v.turn !== me) { const read = offers.find(o => o.to.every(p => o.answers[p])); return read ? { type: 'cancel', player: me, offer: read.id } : null; }
  const build = (kind, place) => kind === 'karta' ? { type: 'buy', player: me } : { type: 'build', player: me, kind, place }, end = { type: 'end', player: me }, can = k => v.tales && R.ready(v, me, k), play = (kind, more) => ({ type: 'play', player: me, kind, ...more });
  if (v.free) { const l = goals().find(x => x.kind === 'droga'), any = M.places(v.map, me, 'droga', { g: b.g })[0]; if (l || any) return build('droga', (l || any).place || any.id); }
  if (now('late') < P.late && sum(hand) <= R.HAND) return end;      // did not see it
  const first = goal && P.eager && now('eager') < P.eager ? goals().find(x => M.canPay(hand, x.cost)) : null; if (first) return build(first.kind, first.place);
  if (goal) {
    const l = missing(hand, goal.cost); if (!l.length) return build(goal.kind, goal.place);
    if (v.tales && !v.played && now('card') < P.card) {
      if (can('wozy')) { const get = {}; let n = 2; for (const [k, x] of l) { const y = Math.min(n, x); if (y) get[k] = y; n -= y; } if (n) get[l[0][0]] = (get[l[0][0]] || 0) + n; return play('wozy', { get }); }
      if (can('danina') && v.counts.some((n, p) => p !== me && n > 0)) return play('danina', { good: l[0][0] });
      if (can('dozynki')) { const m = best(R.legal(v, me).filter(x => x.type === 'play' && x.kind === 'dozynki'), x => { const c = b.cell.get(x.cell); return (l.some(y => y[0] === c.t) ? 2 : 0) + b.around.get(x.cell).reduce((s, k) => { const h = b.house.get(k); return s + (h?.team !== me ? 0 : h.kind === 'miasto' ? 2 : 1); }, 0); }); if (m) return m; }
      if (can('drogowcy') && goals().some(x => x.kind === 'droga')) return play('drogowcy');
    }
    if (l.length === 1 || lacks(hand, goal.cost) <= 2) {
      const swap = () => { const s = spare(goal.cost).find(([k, n]) => n >= R.rate(v, me, k)); return s ? { type: 'bank', player: me, give: s[0], get: l[0][0] } : null; };
      if (v.made[me] < P.offers && !offers.some(o => o.to.some(p => !o.answers[p])) && now('trade') >= P.forget) { const s = spare(goal.cost)[0], to = R.partners(v, me).filter(p => v.counts[p] > 0), n = v.made[me] ? 2 : 1; if (s && s[1] >= n && to.length) return { type: 'offer', player: me, to, give: { [s[0]]: n }, get: { [l[0][0]]: 1 } }; }
      const m = lacks(hand, goal.cost) === 1 || sum(hand) > R.HAND ? swap() : null; if (m) return m;
    }
  }
  // Spare goods: the longest road when it is near, or a tale card.
  const left = goal ? c => Object.entries(c).every(([k, n]) => (hand[k] || 0) - n >= Math.min(hand[k] || 0, goal.cost[k] || 0)) : c => M.canPay(hand, c);
  if (v.awards && M.canPay(hand, cost.droga) && (left(cost.droga) || sum(hand) > R.HAND) && now('award') < P.awards) { const n = R.longest(v.map, me), top = Math.max(4, ...Array.from({ length: v.players }, (_, p) => p === me ? 0 : R.longest(v.map, p))); if (v.awards.droga !== me && n >= 3 && top + 1 - n <= 2) { const e = M.places(v.map, me, 'droga', { g: b.g }).find(x => R.longest(M.build(v.map, me, 'droga', x), me) > n); if (e) return build('droga', e.id); } }
  if (v.tales && v.deck > 0 && M.canPay(hand, cost.karta) && (left(cost.karta) || sum(hand) > R.HAND || !goal)) return build('karta');
  return end;
}
