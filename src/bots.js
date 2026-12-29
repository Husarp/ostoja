// The computer players. choose(view, level) gets only what a player may see and returns one legal move. Levels: 0 very easy, 1 easy, 2 normal, 3 hard, 4 master.
// A player whose turn it is not gets null back when there is nothing it wants to do. Nothing is remembered between two calls: the same view always gives the same move.
// Idea: every plan (a town, or a village with the paths to it) has a time: how many rounds until its goods are there, from dice odds, the hand and the exchange rates.
// Very easy follows a vague plan and spends the goods on whatever it can build at once; easy takes a roughly good plan, normal the best next plan, hard plays the rest of the game through in its head for each plan and takes the one that wins soonest.
// Master looks at the whole table after each thing it could buy, swap or give away, guesses everybody's chance to win from it, and does what helps itself most, which can be holding somebody else up.
// Below the master every level also makes slips (SLIPS). Medium looks at fewer starting corners and is more willing than Hard to wait a turn or keep goods for a later bank swap.
// With tools/strength.mjs (medium map, cards and awards on, 120 games per matchup, seed 701), the human proxy beat Medium in 41% of three-seat and 32% of four-seat games. Two against two, Medium beat Easy in 66% and Hard beat Medium in 68%.
// Trading: a swap is worth the time it saves. Very easy never asks, and says yes to a fair swap it needs. Easy asks for what it lacks and takes what looks about fair. Normal weighs every swap against its plan and keeps away from whoever is about to win.
// Hard and master also work out what the others are after and what they hold from the goods everybody saw (`known` in the view, never a hidden hand), and swap only where they gain more than they give.
(root => {
  const M = root.OstojaMoves, R = root.OstojaRules, GOODS = M.GOODS, N = GOODS.length, NEVER = 999, pips = root.OstojaMap.pips;
  const vec = o => GOODS.map(k => o?.[k] || 0), plus = (a, b, n = 1) => a.map((x, i) => x + b[i] * n), total = a => a.reduce((x, y) => x + y, 0);
  const NONE = Array(N).fill(0);
  // The costs of the game at hand, as lists; choose() sets them before anything else, a move is worked out in one go. VILLAGE[d]: a village with d paths on the way.
  // What things give in points: WORTH, all of them; TOWN, a town more than its village; HOME, a village and a little for the town it can become; CARD, a tale card (most give two or three goods, some Kronika); LEAP, the most one move is likely to bring.
  // UNIT: how much a point counts for in goods, against the games all other numbers in here were measured in (a town gave 3 points then); so with every value twice as high the bots play just the same.
  let COST, VILLAGE, WORTH, TOWN, HOME, CARD, LEAP, UNIT; const dock = port => port ? WORTH.port || 0 : 0, price = v => { WORTH = R.worth(v); TOWN = WORTH.miasto - WORTH.wies; HOME = WORTH.wies + .2 * TOWN; UNIT = WORTH.miasto / 3; CARD = .86 * UNIT + .14 * WORTH.kronika; LEAP = Math.max(WORTH.wies + (WORTH.port || 0), TOWN, ...(v.awards ? [WORTH.droga, WORTH.porty] : [])); COST = Object.fromEntries(Object.entries(R.cost(v)).map(([k, c]) => [k, vec(c)])); VILLAGE = Array.from({ length: 9 }, (_, d) => plus(COST.wies, COST.droga, d)); };
  let GAME = 0, SHARP = false;      // SHARP: no slips (see choose)
  const noise = (...a) => { let h = GAME; for (const x of a.join('|')) h = Math.imul(h ^ x.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; };      // 0..1, always the same for the same situation; GAME: a number made of the island, so that a habit does not come in the same rounds of every game

  // What makes the lower levels beatable: slips a person makes, never a silly move and never anything on the screen that looks broken. By level, how often: `late` a whole turn goes by without seeing what could be built,
  // `ask` nobody is asked for a swap, `bank` the goods for the bank are kept and the hand grows, `card` a tale card stays in the hand. SEES: how many corners it compares for its first villages, so the place is good but not the best.
  // The two lowest do not aim at awards before one would win the game. Never with a hand a seven would halve, and never right before winning. The master makes none.
  const SLIPS = { late: [.45, .35, .22, .03, 0], ask: [1, .32, .16, .06, 0], bank: [.6, .5, .32, 0, 0], card: [.6, .45, .25, .05, 0] }, SEES = [4, 6, 8, 40, 999];
  const slip = (v, level, what) => !SHARP && noise(v.me, v.round, v.turn, what) < SLIPS[what][level];

  // Rounds until this cost can be paid; what is left over is exchanged at the player's rates.
  function wait(hand, income, rates, cost) {
    let t = 0; if (hand[0] >= cost[0] && hand[1] >= cost[1] && hand[2] >= cost[2] && hand[3] >= cost[3] && hand[4] >= cost[4]) return 0;
    for (let turn = 0; turn < 12; turn++) { let f = 0, slope = 0; for (let i = 0; i < N; i++) { const x = hand[i] + income[i] * t - cost[i]; if (x < -1e-9) { f += x; slope += income[i]; } else { f += x / rates[i]; slope += income[i] / rates[i]; } } if (f >= -1e-6) return t; if (slope < 1e-6) return NEVER; t -= f / slope; }
    return Math.min(t, NEVER);
  }
  function spend(hand, income, rates, cost, t) {      // the hand after waiting and paying
    const h = hand.map((x, i) => x + income[i] * t - cost[i]); let owe = 0, spare = 0; for (let i = 0; i < N; i++) if (h[i] < 0) { owe -= h[i]; h[i] = 0; } else spare += h[i] / rates[i];
    if (owe > 0 && spare > 0) { const keep = Math.max(0, 1 - owe / spare); for (let i = 0; i < N; i++) h[i] *= keep; } return h;
  }

  const yields = new WeakMap();
  function fields(map) {      // per corner: what a village there earns, in 36ths of a good per roll
    const b = R.board(map); if (!yields.has(b.g)) { const m = new Map(); for (const c of b.g.corners.values()) { const v = Array(N).fill(0); for (const f of c.cells) { const i = GOODS.indexOf(f.t); if (i >= 0) v[i] += pips(f.n); } m.set(c.id, v); } const port = new Map(); for (const p of map.ports) for (const i of M.ENDS[p.e]) port.set(M.cornerId(p, i), p); yields.set(b.g, { pay: m, port, sum: new Map([...m].map(([k, x]) => [k, total(x) + (port.has(k) ? 2 : 0)])) }); }
    return yields.get(b.g);
  }
  const better = (rates, port) => port ? rates.map((r, i) => !port.good || GOODS[i] === port.good ? Math.min(r, port.rate) : r) : rates;

  function player(v, p, map = v.map) {      // what anybody can work out about a player from the board
    const b = R.board(map), f = fields(map), houses = map.houses.filter(h => h.team === p).map(h => ({ id: M.cornerId(h, h.c), town: h.kind === 'miasto' })); let income = Array(N).fill(0), rates = Array(N).fill(4);
    for (const h of houses) { income = plus(income, f.pay.get(h.id), (h.town ? 2 : 1) * v.players / 36); rates = better(rates, f.port.get(h.id)); }
    const t = v.thief && b.cell.get(v.thief), i = t ? GOODS.indexOf(t.t) : -1; if (i >= 0) { let off = 0; for (const k of b.around.get(v.thief)) { const h = b.house.get(k); if (h?.team === p) off += h.kind === 'miasto' ? 2 : 1; } income[i] = Math.max(0, income[i] - off * pips(t.n) * v.players / 36 * .5); }      // the thief moves on after a while
    return { p, houses, income, rates, points: R.points(map === v.map ? v : { ...v, map }, p) };
  }
  // Free corners for a village this player can still get to, with the paths missing on the way (at most `far`).
  function sites(map, p, far) {
    const b = R.board(map), dist = new Map(), from = new Map(), rows = [[]], out = [], see = (k, d, back) => { if (d > far || dist.has(k) && dist.get(k) <= d) return; dist.set(k, d); from.set(k, back); (rows[d] ||= []).push(k); };
    for (const [k, h] of b.house) if (h.team === p) see(k, 0, null); for (const [k, r] of b.road) if (r.team === p) { const e = b.g.edges.get(k); see(e.a, 0, null); see(e.b, 0, null); }
    for (let d = 0; d < rows.length; d++) for (const k of rows[d] || []) { const h = b.house.get(k); if (h && h.team !== p) continue; for (const { edge, to } of b.next.get(k)) if (!b.road.has(edge)) see(to, d + 1, { edge, k }); }
    for (const [k, d] of dist) if (!b.house.has(k) && b.next.get(k).every(x => !b.house.has(x.to))) { const paths = []; for (let x = from.get(k); x; x = from.get(x.k)) paths.unshift(x.edge); out.push({ id: k, d, paths }); }
    return out;
  }

  // How many rounds this player still needs to win, buying the best thing again and again. Gives up once it takes longer than `limit`.
  function rounds(v, me, hand, places, limit = NEVER, first = null) {      // first: gets the cost and the waiting time of the first buy
    const f = fields(v.map), b = R.board(v.map); let { income, rates, points } = me, towns = me.houses.filter(h => !h.town).map(h => f.pay.get(h.id)), left = places, time = 0, deep = 0;
    towns.sort((x, y) => total(y) - total(x));
    while (points < v.target) {
      const need = v.target - points, worth = .035 * Math.min(1.5 * UNIT, need / 8); let best = null; const waits = [];
      const look = (cost, gainPoints, more, get, t) => { const s = (Math.min(gainPoints, need) + worth * more) / (t + .35); if (t < NEVER && (!best || s > best.s)) best = { t, s, cost, get }; };
      if (towns.length) look(COST.miasto, TOWN, total(towns[0]), null, wait(hand, income, rates, COST.miasto));
      for (const x of left) { const d = x.d <= 1 ? x.d : Math.max(1, x.d - deep); look(VILLAGE[d], HOME + dock(f.port.get(x.id)), f.sum.get(x.id), x, waits[d] ??= wait(hand, income, rates, VILLAGE[d])); }
      if (!best) return NEVER + need * 10;
      if (first && !first.cost) { first.cost = best.cost; first.t = Math.max(best.t, .08); } time += Math.max(best.t, .08); hand = spend(hand, income, rates, best.cost, best.t);
      if (best.get) { const x = best.get, pay = f.pay.get(x.id), near = new Set(b.next.get(x.id).map(n => n.to)); points += WORTH.wies + dock(f.port.get(x.id)); deep = Math.max(deep, x.d); income = plus(income, pay, v.players / 36); rates = better(rates, f.port.get(x.id)); towns.push(pay); towns.sort((a, c) => total(c) - total(a)); left = left.filter(y => y !== x && !near.has(y.id)); }
      else { points += TOWN; income = plus(income, towns.shift(), v.players / 36); }
      if (time > limit) return NEVER + need * 10;
    }
    return time;
  }

  // What does not depend on the hand is worked out once per look at the game: own position, free corners, and when the others could be there.
  const known = new WeakMap();
  function look(v) {
    if (!known.has(v)) {
      const all = sites(v.map, v.me, 7), reach = new Map(), who = new Map(), near = [], them = []; if (R.acting(v)) for (let q = 0; q < v.players; q++) if (q !== v.me && !R.watching(v, q)) { const o = them[q] = player(v, q), spare = Array(N).fill(v.counts[q] / N), costs = [0, 1, 2, 3].map(d => wait(spare, o.income, o.rates, VILLAGE[d]) + .5); near[q] = 9; for (const x of sites(v.map, q, 3)) { near[q] = Math.min(near[q], x.d); if (costs[x.d] < (reach.get(x.id) ?? NEVER)) { reach.set(x.id, costs[x.d]); who.set(x.id, q); } } }
      known.set(v, { me: player(v, v.me), all, reach, who, near, them, others: [[], [], [], [], []] });
    }
    return known.get(v);
  }

  // --- Awards. What a changed board would bring: points for this player, and half as much for taking them from somebody.
  const swing = (v, map, knights = v.knights) => { const next = R.awards(v.awards, map, knights, v.players); let own = 0, hurt = 0; for (const k of Object.keys(R.AWARDS)) { const was = v.awards[k], now = next[k], a = WORTH[k]; if (was === now) continue; if (now === v.me) own += a; if (was === v.me) own -= a; if (was !== null && was !== v.me) hurt += a / 2; if (now !== null && now !== v.me) hurt -= a / 2; } return { own, hurt }; };
  const NOTHING = { own: 0, hurt: 0 }, change = new WeakMap(), lay = (b, map, p, paths) => paths.reduce((m, k) => M.build(m, p, 'droga', b.g.edges.get(k)), map);
  function siteSwing(v, x) {      // the same for a village with its paths; remembered as long as the board stays
    if (!v.awards) return NOTHING; if (!change.has(v.map)) change.set(v.map, []); const seen = change.get(v.map)[v.me] ||= new Map(); if (!seen.has(x.id)) { const b = R.board(v.map); seen.set(x.id, swing(v, M.build(lay(b, v.map, v.me, x.paths), v.me, 'wies', b.g.corners.get(x.id)))); } return seen.get(x.id);
  }
  const lines = new WeakMap();      // per board and player, like `change`
  function extend(v, most) {      // paths that make the own longest road longer, one after another, as far as `most`
    if (!lines.has(v.map)) lines.set(v.map, []); const l = lines.get(v.map)[v.me] ||= { map: v.map, paths: [], stuck: false }, b = R.board(v.map);
    while (!l.stuck && l.paths.length < most) {
      const now = R.longest(l.map, v.me); let best = null;
      for (const e of M.places(l.map, v.me, 'droga', { g: b.g })) { const map = M.build(l.map, v.me, 'droga', e), n = R.longest(map, v.me); if (n <= now) continue; const open = [e.a, e.b].reduce((s, c) => { const h = b.house.get(c); return s + (h && h.team !== v.me ? 0 : b.next.get(c).filter(x => !R.board(map).road.has(x.edge)).length); }, 0), s = n * 10 + open; if (!best || s > best.s) best = { s, map, id: e.id }; }
      if (best) { l.map = best.map; l.paths = [...l.paths, best.id]; } else l.stuck = true;
    }
    return l.paths.slice(0, most);
  }
  // What is missing for an award this player does not hold, or one step ahead for one that somebody is about to take.
  function goals(v, level) {
    const out = [], other = k => Math.max(...Array.from({ length: v.players }, (_, p) => p === v.me ? 0 : R.tally[k](v.map, v.knights, p)));
    for (const k of ['droga', 'rycerze']) if (WORTH[k]) {
      const mine = R.tally[k](v.map, v.knights, v.me), top = other(k), holds = v.awards[k] === v.me, n = holds ? 1 : Math.max(R.AWARDS[k].least, top + 1) - mine; if (holds && (level < 2 || mine - top > (level > 2 ? 1 : 0)) || n < 1 || n > (k === 'droga' ? 4 : 3)) continue;
      const own = holds ? 0 : WORTH[k], extra = (holds ? 1.2 : (v.awards[k] !== null ? .5 : 0) - (top >= mine + n - 1 ? .3 : 0)) * WORTH[k] / 2;      // close races are less sure
      if (k === 'droga') { const paths = extend(v, n); if (paths.length === n) out.push({ kind: 'droga', place: paths.at(-1), paths: paths.slice(0, -1), cost: COST.droga.map(x => x * n), own, extra }); }
      else { const spots = R.places(v, v.me, 'rycerz'); if (spots.length >= n) out.push({ kind: 'rycerz', place: knight(v)?.place ?? spots[0].id, paths: [], cost: COST.rycerz.map(x => x * n), own, extra }); }
    }
    return out;
  }
  // Every plan of this player, best first; `score` is higher for better. The hard level plays on only for the first `deep` of them.
  function plans(v, level, hand = vec(v.hands[v.me]), deep = 8) {
    const { me, all, reach } = look(v), f = fields(v.map), out = [], need = v.target - me.points, near = all.filter(x => x.d <= (level > 1 ? 4 : 3)), few = new Set(GOODS.map((_, i) => i).filter(i => me.income[i] === 0));
    const none = Array(N).fill(0), add = (kind, place, paths, cost, pts, pay, port, gain = NOTHING) => { const t = wait(hand, me.income, me.rates, cost), more = total(pay), fresh = pay.filter((x, i) => x && few.has(i)).length; pts += gain.own + gain.hurt; out.push({ kind, place, paths, cost, pay, port, t, gain, score: (Math.min(pts, need) + Math.min(1.5 * UNIT, need / 8) * (.035 * more + .12 * fresh + (port ? .08 : 0))) / (t + .8) }); };
    for (const h of me.houses) if (!h.town) add('miasto', h.id, [], COST.miasto, TOWN, f.pay.get(h.id));
    for (const x of near) add('wies', x.id, x.paths, VILLAGE[x.d], HOME + dock(f.port.get(x.id)), f.pay.get(x.id), f.port.get(x.id), siteSwing(v, x));
    if (v.awards && R.acting(v) && (level > 1 || danger(v, v.me))) for (const x of goals(v, level)) add(x.kind, x.place, x.paths, x.cost, 0, none, undefined, { own: x.own, hurt: x.extra });
    if (v.tales && R.acting(v) && v.deck > 0) add('karta', 'karta', [], COST.karta, CARD, none);
    if (!out.length && all.length) { const x = all.reduce((a, c) => c.d < a.d ? c : a); add('wies', x.id, x.paths, VILLAGE[x.d], HOME + dock(f.port.get(x.id)), f.pay.get(x.id), f.port.get(x.id)); }
    if (level < 2) for (const x of out) x.score *= (level ? .35 : .05) + noise(v.me, x.place, v.round >> 2);
    if (level > 1 && R.acting(v)) {      // the race: somebody else may get there first
      for (const x of out) if (x.kind === 'wies' && reach.has(x.place)) { const r = reach.get(x.place); x.risk = x.t / (x.t + r + .01); x.score *= r < x.t ? 1 - .6 * x.risk : 1.15; }
    }
    out.sort((a, c) => c.score - a.score);
    if (level > 2) {
      const best = out.slice(0, deep); let least = NEVER;
      for (const x of best) {
        const next = { ...me, houses: x.kind === 'miasto' ? me.houses.map(h => h.id === x.place ? { ...h, town: true } : h) : x.kind === 'wies' ? [...me.houses, { id: x.place, town: false }] : me.houses, income: plus(me.income, x.pay, v.players / 36), rates: x.kind === 'wies' ? better(me.rates, x.port) : me.rates, points: me.points + ({ wies: WORTH.wies + dock(x.port), miasto: TOWN }[x.kind] || 0) + x.gain.own };
        const b = R.board(v.map), shut = new Set(x.kind === 'wies' ? [x.place, ...b.next.get(x.place).map(n => n.to)] : []), t = Math.max(x.t, .08), then = {};
        const blocks = [...shut].reduce((best, id) => {
          const rival = look(v).who.get(id), eta = reach.get(id);
          if (rival === undefined || eta >= x.t + 2) return best;
          const ready = vec(v.known?.[rival]), timing = eta < x.t ? .4 : 1;
          const rivalTown = enough(ready, COST.wies) || danger(v, rival);
          return Math.max(best, BLOCK * timing * threat(v, rival) * f.sum.get(id) * (rivalTown ? 2 : 1));
        }, 0);
        x.then = then; then.income = next.income; then.rates = next.rates;
        x.rounds = t + (x.t >= NEVER ? NEVER : rounds(v, next, spend(hand, me.income, me.rates, x.cost, x.t), all.filter(s => !shut.has(s.id)), least - t + 2, then)) + (x.risk || 0) * x.t * .8 - (x.risk > .3 && x.risk < .5 ? .3 : 0);
        if (x.rounds < NEVER) x.rounds -= (x.gain.hurt + (x.kind === 'karta' ? CARD : 0)) * (x.rounds - t) / Math.max(1, v.target - next.points) + blocks;
        least = Math.min(least, x.rounds);
      }
      best.sort((a, c) => a.rounds - c.rounds); return best;
    }
    return out;
  }

  const step = x => x.paths.length ? { kind: 'droga', place: x.paths[0], cost: COST.droga } : { kind: x.kind, place: x.place, cost: COST[x.kind] };
  const enough = (hand, cost) => hand.every((x, i) => x >= cost[i]);
  // Exchanges with the bank that make this cost payable right now, or null. Only goods the cost does not need are given away.
  function exchange(hand, rates, cost) { const h = [...hand], list = []; for (let i = 0; i < N; i++) while (h[i] < cost[i]) { let from = -1; for (let j = 0; j < N; j++) if (j !== i && h[j] - cost[j] >= rates[j] && (from < 0 || (h[j] - cost[j]) / rates[j] > (h[from] - cost[from]) / rates[from])) from = j; if (from < 0) return null; h[from] -= rates[from]; h[i]++; list.push([from, i]); } return list; }
  // How good a hand is, lower is better: rounds to win (hard) or to the best plan (others).
  const speeds = new WeakMap();
  function speed(v, level, hand) { if (!speeds.has(v)) speeds.set(v, new Map()); const m = speeds.get(v), k = level + ':' + hand.join(); if (!m.has(k)) { const l = plans(v, level, hand, 6), { me } = look(v); m.set(k, !l.length ? 0 : level > 2 ? l[0].rounds : 1 / l[0].score - over(hand, me, l[0].cost) / (l[0].score * (l[0].t + .8))); } return m.get(k); }
  // What the goods left after a buy are worth, in rounds: without it a swap that saves three goods at the bank would count for nothing. Hard plays on with them anyway.
  const SPARE = .5, over = (hand, me, cost) => SPARE * total(spend(hand, NONE, me.rates, cost, 0)) / Math.max(1, total(me.income));
  const leader = v => { const p = Array.from({ length: v.players }, (_, i) => i === v.me || R.watching(v, i) ? -1 : R.points(v, i)), top = Math.max(0, ...p); return p.map(x => x === top); };      // whoever has won already is no rival any more
  const danger = (v, p) => R.points(v, p) >= v.target - LEAP;

  function firstPlaces(v, level) {      // the two villages and paths before the first turn
    const list = R.legal(v, v.me), f = fields(v.map), b = R.board(v.map), me = player({ ...v, thief: null }, v.me), have = me.income.map(x => x > 0), supply = Array(N).fill(0); for (const c of v.map.cells) { const i = GOODS.indexOf(c.t); if (i >= 0) supply[i] += pips(c.n); }
    const mean = total(supply) / N, basis = basket(v), most = level > 2 ? .8 : .5, need = basis.map(x => 1 - most + most * x * N / total(basis)), worth = (id, second) => { const pay = f.pay.get(id), port = f.port.get(id); let s = 0; for (let i = 0; i < N; i++) if (pay[i]) s += pay[i] * need[i] * Math.min(1.3, Math.max(.8, mean / supply[i])) + (level > 1 ? second && have[i] ? 0 : level > 2 ? 1 : 1.6 : 0); if (port && level > 1) s += port.good ? .12 * (pay[GOODS.indexOf(port.good)] + me.income[GOODS.indexOf(port.good)] * 36 / v.players) + .4 : 1; return s + 3 * dock(port) / UNIT; };
    if (list[0].kind === 'wies') {
      const second = me.houses.length > 0, few = SHARP || level > 3 ? list : list.map(m => [noise(v.me, m.place, 'sees'), m]).sort((a, c) => a[0] - c[0]).slice(0, SEES[level]).map(x => x[1]); let l = few.map(m => ({ m, s: worth(m.place, second) })).sort((a, c) => c.s - a.s);
      if (level > 2) { l = l.slice(0, 10); for (const x of l) { const map = M.build(v.map, v.me, 'wies', b.g.corners.get(x.m.place)), them = { ...v, map, thief: null }, all = sites(map, v.me, 6); let room = 0; for (const s of all) if (s.d <= 3) room = Math.max(room, worth(s.id, true) / (s.d + 1)); x.s = x.s + room * .5 - (second ? rounds(them, player(them, v.me), Array(N).fill(0), all) * .5 : 0); } l.sort((a, c) => c.s - a.s); }
      return l[0].m;
    }
    const at = v.start.from, value = m => { const e = b.g.edges.get(m.place), to = e.a === at ? e.b : e.a; let s = 0; for (const { to: k } of b.next.get(to)) if (k !== at && !b.house.has(k) && b.next.get(k).every(x => !b.house.has(x.to))) s = Math.max(s, worth(k, true)); return s * (level > 1 ? 1 : noise(m.place, v.me)); };
    return list.reduce((a, m) => value(m) > value(a) ? m : a);
  }

  function thief(v, level) {      // hurt the others, most of all the leader; never oneself
    const b = R.board(v.map), top = leader(v), list = R.legal(v, v.me);
    const score = m => { const c = b.cell.get(m.cell); let s = m.from === null ? 0 : 2.5 + (level > 1 && top[m.from] ? 1.5 : 0); if (GOODS.includes(c.t)) for (const k of b.around.get(m.cell)) { const h = b.house.get(k); if (h) s += pips(c.n) * (h.kind === 'miasto' ? 2 : 1) * (h.team === v.me ? -1.5 : level > 1 && top[h.team] ? 1.4 : level > 2 && danger(v, h.team) ? 1.4 : .8); } return level > 1 ? s : s * noise(m.cell, m.from, v.round); };
    return list.reduce((a, m) => score(m) > score(a) ? m : a);
  }

  function knight(v) {      // where a knight would save the most, and how much
    const b = R.board(v.map), safe = new Set(v.knights.flatMap(k => b.g.corners.get(k.place).cells)), close = new Set([v.thief, ...R.thiefReach(v, 4)]); let best = null;
    for (const c of R.places(v, v.me, 'rycerz')) { let s = 0; for (const x of c.cells) if (!safe.has(x) && close.has(R.cellKey(x)) && GOODS.includes(x.t)) for (const k of b.around.get(R.cellKey(x))) { const h = b.house.get(k); if (h?.team === v.me) s += pips(x.n) * (h.kind === 'miasto' ? 2 : 1); } if (s > 0 && (!best || s > best.s)) best = { s, place: c.id }; }
    return best;
  }

  // ---- Trading
  const LIMIT = [0, 1, 2, 2, 3], COUNTS = [false, false, false, true, true], BLOCK = .02, DEAR = .12;      // offers a turn; which level keeps count of the goods everybody saw; what taking a corner from a rival is worth, in rounds per 36th of a good; what a good twice as dear as the others is worth beyond its use, in rounds
  const one = (i, n = 1) => { const x = Array(N).fill(0); x[i] = n; return x; }, bag = a => Object.fromEntries(a.flatMap((x, i) => x ? [[GOODS[i], x]] : [])), swap = (hand, get, give) => hand.map((x, i) => x + get[i] - give[i]);
  // A fast guess of speed() for other hands: the same few plans; only the time to the plan, and for hard to the buy after it, is worked out again.
  // Good enough to put many swaps in order; what is really done is weighed with speed().
  function judge(l, level, income, rates) {
    const me = { income, rates };
    const top = l.slice(0, 4).filter(x => x.t < NEVER && (level < 3 || x.rounds < NEVER)).map(x => level < 3 ? { cost: x.cost, rest: .8, k: 1 / (x.score * (x.t + .8)) } : { cost: x.cost, then: x.then.cost ? x.then : null, rest: x.rounds - x.t - (x.then.t || 0), k: 1 });
    return hand => { let best = NEVER; for (const x of top) { let s = wait(hand, income, rates, x.cost); if (x.then && s < NEVER) s += wait(spend(hand, income, rates, x.cost, s), x.then.income, x.then.rates, x.then.cost); s = (s + x.rest - (level < 3 ? over(hand, me, x.cost) : 0)) * x.k; if (s < best) best = s; } return best; };
  }
  const quickly = (v, level, l) => judge(l, level, look(v).me.income, look(v).me.rates);
  const gap = (level, now) => level > 2 ? .04 : .02 * now;      // what a swap must bring at least
  // How dear every good is in this game, 1 = like the others: what the usual buys take of it against what the island gives of it, and a little more while at most one player has a field with it.
  const dears = new WeakMap();
  function dear(v) {
    if (!dears.has(v)) {
      const mean = a => a.map(x => x * N / Math.max(1, total(a)));
      const terrain = [...NONE], stock = [...NONE], makers = [...NONE], income = [...NONE];
      for (const c of v.map.cells) { const i = GOODS.indexOf(c.t); if (i >= 0) terrain[i] += pips(c.n); }
      for (let q = 0; q < v.players; q++) {
        if (R.watching(v, q) || R.removed(v, q)) continue;
        const o = q === v.me ? look(v).me : look(v).them[q] || player(v, q);
        o.income.forEach((x, i) => { income[i] += x; if (x > 0) makers[i]++; });
        if (q !== v.me) vec(v.known?.[q]).forEach((x, i) => { stock[i] += x; });
      }
      const need = mean(basket(v)), fields = mean(terrain), actual = mean(income), publicGoods = mean(stock);
      const there = total(income) ? fields.map((x, i) => .45 * x + .55 * actual[i]) : fields;
      dears.set(v, need.map((x, i) => Math.max(.5, Math.min(2, x / Math.max(.1, there[i]))) + (makers[i] < 2 ? .25 : 0) + (total(stock) >= 5 ? .15 * (1 - publicGoods[i]) : 0)));
    }
    return dears.get(v);
  }
  const basket = v => plus(plus(plus(COST.droga.map(x => x * 4), COST.wies, 3), COST.miasto, 3), COST.karta, v.tales ? 2 : 0);
  const premium = (v, level, now, get, give) => { const d = dear(v); let s = 0; for (let i = 0; i < N; i++) s += (get[i] - give[i]) * (d[i] - 1); return s * (level > 2 ? DEAR : .06 * now); };
  // How much of another player's gain is one's own loss: most of it with two players, more for whoever is in front.
  function threat(v, q) { const near = i => { const x = R.points(v, i) / v.target; return .1 + x * x; }; let all = 0; for (let i = 0; i < v.players; i++) if (i !== v.me && !R.watching(v, i)) all += near(i); return .7 * near(q) / all; }
  // What anybody at the table could say about another player: roughly what they hold, and from that what they would plan next (the same plans a normal player makes, without awards).
  // A level that counts starts from the goods everybody saw them get and spend; the others spread the number of goods over the fields the player has.
  function other(v, q, level) {
    const L = look(v), k = +(COUNTS[level] && !!v.known), seen = L.others[level]; if (seen[q]) return seen[q];
    const o = L.them[q] || player(v, q), n = v.counts[q], sure = k ? vec(v.known[q]) : NONE, hidden = Math.max(0, n - total(sure)), all = total(o.income), hand = sure.map((x, i) => x + hidden * (all > 0 ? o.income[i] / all : 1 / N)), most = Math.max(...o.income, 1e-9);
    const as = { ...v, me: q, awards: undefined }; known.set(as, { me: o, all: sites(v.map, q, 4), reach: new Map(), who: new Map(), near: [], them: [], others: [[], [], [], [], []] });
    const kind = level > 2 ? 3 : 2, l = plans(as, kind, hand, 4), value = judge(l, kind, o.income, o.rates), unit = kind > 2 || !l.length ? 1 : l[0].score * (l[0].t + .8), need = h => value(h) * unit;      // how far this player is from the next buy; hard takes everybody for as careful as itself
    return seen[q] = { ...o, n, hand, sure, hidden, counted: !!k, need, now: need(hand), rare: o.income.map(x => 1 - x / most) };
  }
  // How likely this player holds these goods: sure for goods everybody saw, else from the number of unseen goods and the share of the player's fields that give the good.
  function mayHave(o, get) { if (total(get) > o.n) return 0; const all = total(o.income); let p = 1; for (let i = 0; i < N; i++) if (get[i] > o.sure[i]) { const n = o.counted ? o.hidden : o.n, share = all > 0 ? (o.income[i] + all * .02) / (all * 1.1) : 1 / N; if (o.sure[i] + n < get[i]) return 0; p *= (1 - (1 - share) ** n) ** (get[i] - o.sure[i]); } return p; }
  // Rounds this player's next buy comes sooner by getting and giving these goods; a little for goods their own fields hardly give.
  function helps(o, gets, gives) { let s = 0; for (let i = 0; i < N; i++) s += .08 * o.rare[i] * (gets[i] - gives[i]); return o.now >= NEVER ? s : s + Math.max(-3, Math.min(3, o.now - o.need(o.hand.map((x, i) => Math.max(0, x + gets[i] - gives[i]))))); }
  // Every named swap in an offer, as lists of goods seen from its owner: one, more when it leaves a choice, none for an open question.
  const pairs = o => R.open(o) ? [] : R.ways(o.give).flatMap(a => R.ways(o.get).map(b => [vec(a), vec(b)]));
  const refused = (mine, p, give, get) => mine.some(o => o.answers[p] === 'nie' && pairs(o).some(([a, b]) => get.some((x, i) => x && b[i]) && !give.some((x, i) => x > a[i] && a[i])));      // this player said no to a swap for that good, and no more is given for it now
  // A second way that is as good for this player, laid into the same offer: "one wood for one sheep or one clay", or "one wood or one grain for one sheep". Whoever is asked says which; the two are different goods. list: other swaps worth asking for; good(give, get, p): would this player take it from p?
  function widen(x, list, good) {
    const text = JSON.stringify, other = (a, b) => text(a) === text(b) ? 0 : GOODS.some(k => a[k] && b[k]) ? 2 : 1, y = list.find(y => y !== x && !R.asks(y) && other(y.give, x.give) + other(y.get, x.get) === 1 && x.to.every(p => good(vec(y.give), vec(y.get), p))); if (!y) return x;
    const either = side => other(x[side], y[side]) ? [x[side], y[side]] : x[side], give = either('give'), get = either('get'); if (R.ways(give).some(a => R.ways(get).some(b => GOODS.some(k => a[k] && b[k])))) return x;
    return { ...x, give, get, to: [...x.to, ...y.to.filter(p => !x.to.includes(p) && good(vec(x.give), vec(x.get), p))] };
  }
  const keen = his => Math.max(.15, Math.min(1, (his - .05) / .42)), SURE = [.25, .19, .23, .27, .25];      // how likely a player with this gain says yes; how likely a yes must be before a level asks at all

  // Every swap worth asking for, best first: a good the plan lacks for one it can spare, with the players who could have it and could use what they get. What somebody said aloud (a standing wish) counts.
  // Whoever said no to a swap for a good in this turn is not asked for that good again, unless more is given for it.
  function asks(v, level, l, hand) {
    const q = quickly(v, level, l), now = q(hand), cost = l[0].cost, out = [], least = level > 2 ? .1 : .02 * now; if (now >= NEVER) return out;
    const them = R.partners(v, v.me).filter(p => v.counts[p] > 0 && !(level > 1 && danger(v, p))).map(p => other(v, p, level)), mine = v.offers.filter(o => o.from === v.me); if (!them.length) return out;
    const wish = (p, side, goods) => { const w = v.wishes?.[p]?.[side]; return !!w && R.ways(w).some(x => GOODS.some((k, i) => goods[i] && x[k])); };
    const add = (give, get) => {
      const gain = now - q(swap(hand, get, give)) + premium(v, level, now, get, give); if (gain <= least) return; const to = []; let miss = 1;
      for (const o of them) { const has = Math.max(mayHave(o, get), total(get) <= o.n && wish(o.p, 'give', get) ? .9 : 0); if (has < .15 || refused(mine, o.p, give, get)) continue; const his = helps(o, give, get) + (wish(o.p, 'get', give) ? .4 : 0); if (his < -.05 || level > 2 && gain <= threat(v, o.p) * his + .05) continue; to.push(o.p); miss *= 1 - has * keen(his); }
      if (to.length && 1 - miss >= SURE[level] + (mine.length ? .15 : 0)) out.push({ give: bag(give), get: bag(get), to, s: gain * (1 - miss) });
    };
    let lack = 0, most = -1; for (let j = 0; j < N; j++) if (hand[j] < cost[j]) { lack++; if (most < 0 || cost[j] - hand[j] > cost[most] - hand[most]) most = j; for (let i = 0; i < N; i++) if (i !== j && hand[i] > cost[i]) { add(one(i), one(j)); if (level > 1 && hand[i] - cost[i] >= 2) add(one(i, 2), one(j)); if (level > 2 && cost[j] - hand[j] >= 2) add(one(i), one(j, 2)); } }
    // Two questions, only answered with something that helps are they worth anything. "One of these for one of anything": when several goods are missing, nobody seems to have the right one to spare, and somebody wants the good on offer;
    // two for one where nobody else has that good. "I look for this, what do you want for it?": when only this one good is missing, a named swap came to nothing or there is none, and there is enough to choose from.
    if (level > 1 && lack > 1 && !out.length && !v.made[v.me] && (v.round + v.me) % 3 === 0) for (let i = 0; i < N; i++) if (hand[i] - cost[i] >= 3) { const to = them.filter(o => helps(o, one(i), NONE) > .25).map(o => o.p), rare = level > 2 && them.every(o => o.income[i] === 0 && o.sure[i] === 0); if (to.length) out.push({ give: bag(one(i)), get: { any: rare ? 2 : 1 }, to, s: to.length + (hand[i] - cost[i]) / 100 }); }
    out.sort((a, c) => c.s - a.s);
    if (level > 1 && lack === 1 && cost[most] - hand[most] === 1 && !out.length && total(hand) - total(cost) >= 1) { const to = them.filter(o => mayHave(o, one(most)) >= .4 && !mine.some(x => x.answers[o.p] === 'nie' && R.ways(x.get).some(get => get?.[GOODS[most]]))).map(o => o.p); if (to.length) out.push({ give: null, get: bag(one(most)), to, s: 0 }); }
    return out;
  }
  // The next offer of this turn. It takes the place of the one before, so that one is remembered: neither the same nor anything less generous is asked again.
  // Only what this player would really take is offered, so whoever says yes is not left standing.
  const meaner = (o, give, get) => pairs(o).some(([a, b]) => give.every((x, i) => x <= a[i]) && get.every((x, i) => x >= b[i]));      // the same as this offer, or less generous
  function proposal(v, level, l, hand, limit = LIMIT[level]) {
    if (level > 3) return propose(v, hand);
    const mine = v.offers.filter(o => o.from === v.me), made = v.made[v.me]; if (made >= limit || !l.length || enough(hand, l[0].cost) || slip(v, level, 'ask')) return null;
    const open = R.asks, old = x => mine.some(o => R.open(o) || open(x) ? JSON.stringify([o.give, o.get]) === JSON.stringify([x.give, x.get]) : meaner(o, vec(x.give), vec(x.get))), good = (give, get, p) => worth(v, level, hand, give, get, p, 0) > 0;
    const list = asks(v, level, l, hand).filter(x => !old(x)); for (const x of list.slice(made - mine.length)) {      // offers that are gone again (taken, or no answer in time) count too: the next one is always another
      const to = open(x) ? x.to : x.to.filter(p => good(vec(x.give), vec(x.get), p)); if (!to.length) continue; const y = open(x) || level < 2 ? { ...x, to } : widen({ ...x, to }, list, good); return { type: 'offer', player: v.me, to: y.to, give: y.give, get: y.get };
    }
    return null;
  }
  // The master looks at every small swap: what it brings against what it brings the others, and how likely one of them says yes.
  // After an offer that is gone (accepted, withdrawn, or no longer possible) it asks no more in that turn: what it was cannot be seen any more, and nobody should be asked the same twice.
  function propose(v, hand) {
    const mine = v.offers.filter(o => o.from === v.me), made = v.made[v.me]; if (made >= LIMIT[4] || made > mine.length) return null; const q = quickly(v, 3, plans(v, 3)), now = q(hand);
    const them = R.partners(v, v.me).filter(p => v.counts[p] > 0 && !danger(v, p)).map(p => other(v, p, 4)), out = [], old = (give, get) => mine.some(o => meaner(o, give, get));
    for (let i = 0; i < N; i++) if (hand[i]) for (let j = 0; j < N; j++) if (i !== j) for (const [a, b] of [[1, 1], [2, 1], [1, 2]]) {
      const give = one(i, a), get = one(j, b); if (hand[i] < a || old(give, get)) continue; const to = []; let miss = 1; for (const o of them) { const has = mayHave(o, get); if (has < .15 || refused(mine, o.p, give, get)) continue; const his = helps(o, give, get); if (his < -.05) continue; to.push(o.p); miss *= 1 - has * keen(his); } if (!to.length || 1 - miss < SURE[4]) continue;
      out.push({ give, get, to, yes: 1 - miss, s: (now - q(swap(hand, get, give)) + .2) * (1 - miss) });
    }
    const list = out.sort((a, c) => c.s - a.s).slice(0, 6).map(x => { const l = x.to.map(p => ({ p, s: worth(v, 4, hand, x.give, x.get, p, 0) })).filter(y => y.s > 0); return { ...x, to: l.map(y => y.p), s: Math.max(...l.map(y => y.s)) * x.yes }; }).filter(x => x.to.length).sort((a, c) => c.s - a.s);
    const named = list.map(x => ({ to: x.to, give: bag(x.give), get: bag(x.get) })); return named.length ? { type: 'offer', player: v.me, ...widen(named[0], named, (give, get, p) => worth(v, 4, hand, give, get, p, 0) > 0) } : null;
  }

  // An own offer somebody could still accept, although it no longer helps (the good came another way).
  function stale(v, level, l, hand) { const q = quickly(v, level, l), now = q(hand), o = v.offers.find(o => o.from === v.me && !R.open(o) && o.to.some(p => !o.answers[p]) && pairs(o).every(([give, get]) => now - q(swap(hand, get, give)) <= 0)); return o ? { type: 'cancel', player: v.me, offer: o.id } : null; }

  // Surplus cards still have value for later turns. Each additional copy is less useful, especially when that field pays regularly.
  function surplus(v, level, hand, give, get) {
    if (total(get) <= total(give)) return 0;
    const { income } = look(v).me, rare = level > 2 ? dear(v) : null;
    const stock = (x, i) => (rare?.[i] ?? 1) * Math.log1p(x / (2 + income[i]));
    return hand.reduce((n, x, i) => n + stock(x + get[i] - give[i], i) - stock(x, i), 0);
  }

  // Is this swap worth it? `give` and `get` as this player sees them. Easy: about fair and something the plan lacks. Normal: it brings the plan on. Hard: it brings more than it gives the other.
  function worth(v, level, hand, give, get, from, id) {
    if (!enough(hand, give) || bankBeats(v, v.me, give, get) || level > 1 && danger(v, from)) return 0;
    if (level < 2) { const p = plans(v, level)[0], lax = level && noise(id, v.me, v.round) < .3; return p && (get.some((x, i) => x && hand[i] < p.cost[i]) || surplus(v, level, hand, give, get) > .12) && give.every((x, i) => !x || hand[i] - x >= (lax ? 0 : p.cost[i])) && total(give) <= total(get) + (lax ? 1 : 0) ? 1 : 0; }
    if (level > 3) { const q = from, had = guess(v, q), his = plus(plus(had, give), get, -1).map(x => Math.max(0, x)), mine = swap(hand, get, give), acts = v.turn === v.me && R.acting(v), them = h => ({ ...v, known: v.known?.map((k, i) => i === q ? bag(h) : k), counts: v.counts.map((n, i) => i === q ? 0 : n) }), rates = look(v).me.rates, val = (h, o) => { const w = them(o); look(w).them[q] ||= look(v).them[q] || player(v, q); return acts ? shop(w, h, rates).top : chance(w, { hand: h }); }; const gain = val(mine, his) - val(hand, had); return gain - .01 + (gain > -.02 ? .055 * Math.max(0, surplus(v, level, hand, give, get)) : 0); }
    const now = speed(v, level, hand), time = now - speed(v, level, swap(hand, get, give)), later = time > -.05 ? Math.max(0, surplus(v, level, hand, give, get)) : 0, mine = time + (now < NEVER ? premium(v, level, now, get, give) : 0) + later * (level > 2 ? .4 : Math.min(.35, .12 * now)); return mine - (level > 2 ? threat(v, from) * Math.max(.1, helps(other(v, from, level), give, get)) : 0) - gap(level, now);
  }
  const bankBeats = (v, payer, give, get) => give.reduce((n, x, i) => n + (x ? Math.floor(x / R.rate(v, payer, GOODS[i])) : 0), 0) >= total(get);
  // The best answer to an own offer, if one is good enough.
  function taken(v, level, expired) {
    const hand = vec(v.hands[v.me]); let best = null;
    for (const o of v.offers) if (o.from === v.me && (o.id === expired || o.to.every(p => o.answers[p]))) for (const [from, answer] of Object.entries(o.answers)) for (const a of R.answerWays(answer)) {
      const s = worth(v, level, hand, vec(a.get), vec(a.give), +from, o.id), p = R.points(v, +from);
      const tie = level > 1 ? -p : noise(v.round, o.id, from);
      if (s > 0 && (!best || s > best.s + 1e-9 || s > best.s - 1e-9 && tie > best.tie)) best = { s, tie, m: { type: 'take', player: v.me, offer: o.id, from: +from, ...a.choice } };
    }
    return best?.m || null;
  }

  // After a seven: the goods whose loss holds the plans up least; easy just gives what lies furthest above its next buy.
  function discard(v, level) {
    const hand = vec(v.hands[v.me]), l = plans(v, level), cost = l[0]?.cost || NONE, q = level > 1 && l.length ? quickly(v, level, l) : null, { rates } = look(v).me, give = {};
    for (let n = R.due(v, v.me); n > 0; n--) { let top = -1, best = Infinity; for (let i = 0; i < N; i++) if (hand[i] > 0) { hand[i]--; const s = (q ? q(hand) : 0) - (hand[i] + 1 - cost[i] + rates[i] / 10) * (q ? .01 : 1) + (level > 1 ? 0 : noise(v.round, v.me, i) * 1.5); hand[i]++; if (s < best) { best = s; top = i; } } hand[top]--; give[GOODS[top]] = (give[GOODS[top]] || 0) + 1; }
    return { type: 'discard', player: v.me, give };
  }

  // An offer of somebody else: yes, no, or what this player would swap instead. The answer to an open question ("one of anything", "what do you want for it?", "what are you looking for?") is a swap it would really make, and says no more than that.
  // Of an offer with a choice it takes the way that does most for it.
  function answer(v, level, o) {
    const no = { type: 'refuse', player: v.me, offer: o.id }, hand = vec(v.hands[v.me]), open = R.open(o), named = R.named; if (R.gift(o)) return { ...no, type: 'accept' }; if (level > 1 && danger(v, o.from)) return no;
    let way = null; for (const [get, give] of pairs(o)) { const s = worth(v, level, hand, give, get, o.from, o.id); if (s > 0 && (!way || s > way.s)) way = { s, give, get }; }
    if (way) return R.asks(o) ? { ...no, type: 'counter', give: bag(way.give), get: bag(way.get) } : { ...no, type: 'accept' };
    if (level < 2 && (!open || noise(o.id, v.me, 'any') < .5)) return no;      // easy does not haggle, and often has no idea what to say to an open question
    const l = plans(v, level), q = l.length ? quickly(v, level, l) : null, now = q ? q(hand) : NEVER; if (now >= NEVER) return no; const own = other(v, o.from, level), least = gap(level, now) * 1.5, singles = GOODS.map((_, i) => one(i)), all = g => R.ways(g).map(vec), has = (g, k) => named(g) && R.ways(g).some(x => x[k]);
    // n goods, each time the one that does best: to give (from the hand, not what the offer gives) or to get (what the other could have).
    const pack = (n, get) => { let p = NONE; for (let x = 0; x < n; x++) { let top = null; for (const a of singles) { const y = plus(p, a), i = a.indexOf(1); if (get ? mayHave(own, y) < .2 || has(o.get, GOODS[i]) : y[i] > hand[i] || has(o.give, GOODS[i])) continue; const s = get ? -q(plus(hand, y)) : -q(plus(hand, y, -1)) + .3 * helps(own, y, NONE); if (!top || s > top.s) top = { s, y }; } if (!top) return []; p = top.y; } return [p]; };
    const twos = singles.flatMap((a, i) => singles.slice(i).map(b => plus(a, b))), many = named(o.give) && R.ways(o.give).some(x => total(vec(x)) > 1), gives = named(o.get) ? [...all(o.get), ...open ? [] : singles] : !o.get ? many ? [...singles, ...twos] : singles : o.get.any === 1 ? singles : o.get.any === 2 ? twos : pack(o.get.any, false);      // whoever gives several goods is offered two for them, too
    const said = named(o.give), ways = said ? all(o.give) : [], first = said ? [...ways, ...open ? [] : ways.flatMap(w => singles.filter((_, i) => w[i]).map(a => plus(w, a)))] : !o.give ? [...singles, ...twos] : pack(o.give.any, true);
    const find = gets => {
      let best = null;
      for (const give of gives) for (const get of gets) {      // for something other than asked, or a little more for it: only what the other could use, too
        if (give.some((x, i) => x && (x > hand[i] || get[i])) || bankBeats(v, v.me, give, get) || bankBeats(v, o.from, get, give)) continue; const sure = ways.includes(get) ? 1 : mayHave(own, get); if (sure < .2) continue;
        const his = helps(own, give, said && open ? NONE : get), gain = now - q(swap(hand, get, give)) + premium(v, level, now, get, give) - (level > 2 ? threat(v, o.from) * Math.max(.1, helps(own, give, get)) : 0); if (gain <= least || !open && his <= .05) continue;
        const variation = noise(o.id, v.me, give.join(), get.join()) * Math.min(.1, gain * .1);
        const duplicate = Object.values(o.answers).some(a => R.answerWays(a).some(b => give.every((x, i) => x === (b.give[GOODS[i]] || 0)) && get.every((x, i) => x === (b.get[GOODS[i]] || 0))));
        const s = (said ? (his + .15 * gain) * sure : sure * gain * (.1 + keen(his))) * (duplicate ? .85 : 1) + variation;
        if (!best || s > best.s) best = { s, give, get };
      }
      return best && worth(v, level, hand, best.give, best.get, o.from, o.id) > 0 ? best : null;
    };
    // "What do you want for this?": when one or two goods are not enough, the lowest viable price, at most four cards in a mixed bundle; only what the asker may well hold, from what everybody saw.
    let best = find(first); if (!o.give && named(o.get)) for (let n = 3; !best && n <= 4; n++) best = find([...singles.map(a => a.map(x => x * n)), ...pack(n, true)]);
    return best ? { type: 'counter', player: v.me, offer: o.id, give: bag(best.give), get: bag(best.get) } : no;
  }

  // The master's swap on the market day, and what it gives away after a seven.
  function fairSwap(v) { const hand = vec(v.hands[v.me]); let best = { s: chance(v, { hand }), give: null, get: null }; for (let i = 0; i < N; i++) if (hand[i]) for (let j = 0; j < N; j++) if (i !== j) { const s = chance(v, { hand: swap(hand, one(j), one(i)) }) - .002; if (s > best.s) best = { s, give: bag(one(i)), get: bag(one(j)) }; } return { type: 'market', player: v.me, give: best.give, get: best.get }; }
  function drop(v) { let hand = vec(v.hands[v.me]); const give = Array(N).fill(0); for (let n = R.due(v, v.me); n > 0; n--) { let best = null; for (let i = 0; i < N; i++) if (hand[i]) { const h = plus(hand, one(i), -1), s = chance(v, { hand: h }); if (!best || s > best.s) best = { s, i, h }; } hand = best.h; give[best.i]++; } return { type: 'discard', player: v.me, give: bag(give) }; }
  function market(v, level) {      // one swap after another, as long as each brings the plan on
    const hand = vec(v.hands[v.me]), l = plans(v, level), net = Array(N).fill(0), move = (i, j) => { hand[i]--; hand[j]++; net[i]--; net[j]++; }, cost = l[0]?.cost;
    for (let n = 0; cost && n < R.SWAPS; n++) {
      let give = -1, get = -1;
      if (level > 2) { let best = speed(v, level, hand) - .01; for (let i = 0; i < N; i++) if (hand[i] > cost[i] && net[i] <= 0) for (let j = 0; j < N; j++) if (i !== j && net[j] >= 0) { const h = [...hand]; h[i]--; h[j]++; const s = speed(v, level, h); if (s < best) { best = s; give = i; get = j; } } }
      else for (let i = 0; i < N; i++) { const x = hand[i] - cost[i]; if (x > 0 && net[i] <= 0 && (give < 0 || x > hand[give] - cost[give])) give = i; if (x < 0 && (get < 0 || x < hand[get] - cost[get])) get = i; }
      if (give < 0 || get < 0) break; move(give, get);
    }
    const some = net.some(Boolean); return { type: 'market', player: v.me, give: some ? bag(net.map(x => Math.max(0, -x))) : null, get: some ? bag(net.map(x => Math.max(0, x))) : null };
  }

  // Which tale card to play now, or null. `gain` compares what the hand is worth with and without the goods.
  function tale(v, level, l, hand) {
    const me = v.me, can = k => R.ready(v, me, k); if (!v.tales || v.played || !Object.keys(R.TALES).some(can) || slip(v, level, 'card')) return null;
    const play = (kind, more) => ({ type: 'play', player: me, kind, ...more }), best = l[0], out = [], add = (s, m) => out.push({ s, m }), smart = Math.min(level, 2), base = speed(v, smart, hand), worth = more => { const h = plus(hand, more); return total(more) * .15 + (base < NEVER ? Math.max(0, base - speed(v, smart, h)) / Math.max(.2, base) * 3 : 1) + (best && !enough(hand, best.cost) && enough(h, best.cost) ? 1 : 0); }, one = (i, n = 1) => { const x = Array(N).fill(0); x[i] = n; return x; };
    if (can('drogowcy')) { const road = level > 1 ? goalsNow(v).find(x => x.kind === 'droga') : null, far = l.find(x => x.paths.length && x.kind !== 'karta'); if (road && road.paths.length < 2) add(4, play('drogowcy')); else if (far && R.places(v, me, 'droga').length) add(far === best ? 2.5 : far.paths.length > 1 ? 1.4 : .8, play('drogowcy')); }
    if (can('zaciag')) { const spots = R.places(v, me, 'rycerz'), k = knight(v), place = k?.place ?? spots[0]?.id; if (place) { const s = v.awards ? swing(v, v.map, [...v.knights, { place, team: me }]) : NOTHING; add(.6 + (k ? k.s * .05 : 0) + (s.own + s.hurt) * 1.5, play('zaciag', { place })); } }
    if (can('wozy')) { let top = null; for (let i = 0; i < N; i++) for (let j = i; j < N; j++) { const s = worth(plus(one(i), one(j))); if (!top || s > top.s) top = { s, i, j }; } add(top.s, play('wozy', { get: top.i === top.j ? { [GOODS[top.i]]: 2 } : { [GOODS[top.i]]: 1, [GOODS[top.j]]: 1 } })); }
    if (can('dozynki')) { const b = R.board(v.map); let top = null; for (const [cell, c] of b.cell) { if (c.t === 'pust' || cell === v.thief) continue; let n = 0; for (const k of b.around.get(cell)) { const h = b.house.get(k); if (h?.team === me) n += h.kind === 'miasto' ? 2 : 1; } if (!n) continue; const s = worth(one(GOODS.indexOf(c.t), n)); if (!top || s > top.s) top = { s, cell, n }; } if (top && (top.n > 1 || top.s > .9 || v.cards[me] > 2)) add(top.s, play('dozynki', { cell: top.cell })); }
    if (can('danina')) { let top = null; const them = Array.from({ length: v.players }, (_, p) => p).filter(p => p !== me && v.counts[p] > 0).map(p => ({ n: v.counts[p], income: player(v, p).income })); if (them.length) { for (let i = 0; i < N; i++) { let n = 0; for (const o of them) n += 1 - (1 - (o.income[i] + .1) / (total(o.income) + .5)) ** o.n; const s = worth(one(i, n)) + n * .1; if (!top || s > top.s) top = { s, i, n }; } if (top.n > .9 || v.cards[me] > 2) add(top.s, play('danina', { good: GOODS[top.i] })); } }
    if (can('jarmark')) { const rates = look(v).me.rates.map(x => Math.min(2, x)); for (const x of l.slice(0, level > 1 ? 3 : 1)) if (!enough(hand, x.cost)) { const now = exchange(hand, rates, x.cost), before = exchange(hand, look(v).me.rates, x.cost); if (now && !before) { add(x === best ? 2.2 : 1.2, play('jarmark')); break; } } }
    if (!out.length) return null; const top = out.reduce((a, x) => x.s > a.s ? x : a); return top.s > .3 ? top.m : null;
  }
  const goalsNow = v => v.awards ? goals(v, 3) : [];
  function freePath(v, level, l) {      // Drogowcy: first the longest road if it is in reach, then the way to the next village
    const all = R.places(v, v.me, 'droga'); if (!all.length) return null; const road = level > 1 ? goalsNow(v).find(x => x.kind === 'droga' && x.paths.length < v.free) : null, far = l.find(x => x.kind === 'wies' && x.paths.length); const id = road ? [...road.paths, road.place][0] : far ? far.paths[0] : (v.awards && extend(v, 1)[0]) || look(v).all.filter(x => x.paths.length).sort((a, c) => a.d - c.d)[0]?.paths[0] || all[0].id;
    return { type: 'build', player: v.me, kind: 'droga', place: id };
  }

  function turn(v, level, expired) {
    const trade = taken(v, level, expired); if (trade) return trade;
    const me = v.me, hand = vec(v.hands[me]), l = plans(v, level), end = { type: 'end', player: me }, big = level > 1 && !v.safe && total(hand) > R.HAND + (level > 2 ? 0 : 2), build = x => x.kind === 'karta' ? { type: 'buy', player: me } : { type: 'build', player: me, kind: x.kind, place: x.place }, rates = v.played === 'jarmark' ? GOODS.map(g => R.rate(v, me, g)) : look(v).me.rates;
    if (v.free) { const path = freePath(v, level, l); if (path) return path; } const calm = (v.safe || total(hand) <= R.HAND) && !danger(v, me), keeps = calm && slip(v, level, 'bank'); if (calm && slip(v, level, 'late')) return end; const card = tale(v, level, l, hand); if (card) return card;
    const buy = x => { const s = step(x); if (enough(hand, s.cost)) return build(s); if (keeps) return null; const e = exchange(hand, rates, level > 1 ? x.cost : s.cost); return e?.length ? { type: 'bank', player: me, give: GOODS[e[0][0]], get: GOODS[e[0][1]] } : null; };
    if (level > 3) {
      const x = shop(v, hand, rates).best; if (x) { const s = step(x); return x.swaps?.length ? { type: 'bank', player: me, give: GOODS[x.swaps[0][0]], get: GOODS[x.swaps[0][1]] } : build(s); }
      const old = stale(v, level, l, hand); if (old) return old; const ask = proposal(v, level, l, hand); if (ask) return ask;
    } else if (l.length) {
      const best = l[0], now = buy(best); if (now && (now.type !== 'bank' || level < 2)) return now;
      const old = stale(v, level, l, hand); if (old) return old;
      const ask = proposal(v, level, l, hand); if (ask) return ask; if (now) return now;      // the bank takes four for one, so normal and hard ask the others first
      // Something else on the side, if the plan does not suffer from it
      if (level < 2) { const x = l.slice(1).find(y => enough(hand, step(y).cost)); if (x && (!level || noise(me, v.round, 'side') < .5)) return build(step(x)); }
      else for (const x of l.slice(1, 6)) if (enough(hand, x.cost) && wait(plus(hand, x.cost, -1), plus(look(v).me.income, x.pay, v.players / 36), rates, best.cost) <= best.t + (level > 2 ? .4 : .25) + (x.gain.own || x.gain.hurt > 1 ? .6 : 0)) return build(step(x));
      if (v.tales && level > 1 && v.deck && enough(hand, COST.karta) && wait(plus(hand, COST.karta, -1), look(v).me.income, rates, best.cost) <= best.t + (big && level > 2 ? .8 : .3)) return { type: 'buy', player: me };
    }
    if (enough(hand, COST.rycerz)) { const k = knight(v), later = l.length ? wait(plus(hand, COST.rycerz, -1), look(v).me.income, rates, l[0].cost) - l[0].t : 0; if (k && (level > 1 ? later < .1 + k.s * .02 : noise(v.round, me, 'knight') < .4)) return { type: 'build', player: me, kind: 'rycerz', place: k.place }; }
    // Half of what is above seven goods is lost at the next seven: what the plan would change at the bank anyway is changed now.
    if (big && l.length) { const cost = l[0].cost; let i = -1, j = -1; for (let k = 0; k < N; k++) { if (hand[k] < cost[k] && (j < 0 || cost[k] - hand[k] > cost[j] - hand[j])) j = k; if (hand[k] - cost[k] >= rates[k] && (i < 0 || (hand[k] - cost[k]) / rates[k] > (hand[i] - cost[i]) / rates[i])) i = k; } if (i >= 0 && j >= 0) return { type: 'bank', player: me, give: GOODS[i], get: GOODS[j] }; }
    return end;
  }

  // --- The master. It weighs the whole table after everything it could do, instead of following one plan.
  const grounds = new WeakMap();      // per map (and where the thief stands, he can move without a new map) and player: fields, rates, free corners. was: the map before one more house or path of the one who looks; for the others only a corner of theirs that is taken changes anything
  function ground(v, map, q, was = null, taken = null) {
    let l = grounds.get(map); if (l?.thief !== v.thief || !l) grounds.set(map, l = Object.assign([], { thief: v.thief })); if (l[q]) return l[q]; const old = was && ground(v, was, q);
    if (old && q !== v.me) {
      const b = R.board(map), before = R.board(was);
      const nearby = taken && new Set([taken, ...b.next.get(taken).map(x => x.to)]);
      const blocked = new Set([...b.road.keys()].filter(k => !before.road.has(k)));
      const reaches = old.all.some(x => nearby?.has(x.id) || x.paths.some(k => blocked.has(k) || taken && [b.g.edges.get(k).a, b.g.edges.get(k).b].includes(taken)));
      if (!reaches) return l[q] = old;
    } const o = player({ ...v, map }, q, map); o.all = old && !taken && map.roads.length === was.roads.length ? old.all : sites(map, q, 5); o.memo = new Map(); return l[q] = o;
  }
  function guess(v, q) { const o = look(v).them[q] || player(v, q), sure = v.known ? vec(v.known[q]) : NONE, hidden = Math.max(0, v.counts[q] - total(sure)), all = total(o.income); return sure.map((x, i) => x + hidden * (all > 0 ? o.income[i] / all : 1 / N)); }
  // What speaks for a player: points missing, rounds still needed (two shapes of it), all income, income of the first four goods, goods in hand up to seven and above, tale cards,
  // lead on the longest road, the two awards, the best free corner near by, how far off the next turn is, villages that can become towns.
  // The weights were fitted on some 5000 games between levels 3 and 4, when a town gave 3 points (every turn's end, and who won): the sums tell best who goes on to win.
  const WEIGHTS = [-.351, -.36, .481, .812, .099, .194, .188, .343, .131, .107, .665, .292, -1.318, -.239, .029, -.252, .201];
  function traits(v, map, q, hand, awards, cards, kronika, was, taken) {
    const o = ground(v, map, q, was, taken), points = M.points(map, q, WORTH) + (awards ? Object.keys(R.AWARDS).reduce((n, k) => n + (awards[k] === q ? WORTH[k] : 0), 0) : 0) + kronika * WORTH.kronika, need = Math.max(0, v.target - points), n = total(hand), f = fields(map), key = points + ',' + hand.join();
    let m = o.memo.get(key); if (!m) { let best = 0; for (const x of o.all) if (x.d <= 3) best = Math.max(best, f.sum.get(x.id) / (x.d + 1)); m = { best, left: Math.min(60, rounds({ ...v, map }, { ...o, points }, hand, o.all)) }; o.memo.set(key, m); }
    const lead = awards ? Math.max(-3, Math.min(3, R.longest(map, q) - Math.max(4, ...Array.from({ length: v.players }, (_, p) => p === q ? 0 : R.longest(map, p))))) : 0;
    return [need / UNIT, m.left, 5 / (m.left + 1), Math.sqrt(total(o.income)), ...o.income.slice(0, 4).map(Math.sqrt), Math.min(n, 7), Math.max(0, n - 7), cards, lead, +(awards?.droga === q), +(awards?.porty === q), m.best, ((q - v.turn + v.players) % v.players || v.players) / v.players, o.houses.filter(h => !h.town).length];
  }
  // One row of traits for every player, from what `v` shows; the second argument changes something in it: the board, the own hand, ...
  function table(v, { map = v.map, hand = vec(v.hands[v.me]), cards = v.cards, tales = v.tales, knights = v.knights, taken = null } = {}) { const awards = v.awards ? R.awards(v.awards, map, knights, v.players) : null; return Array.from({ length: v.players }, (_, q) => traits(v, map, q, q === v.me ? hand : guess(v, q), awards, cards ? cards[q] : 0, q === v.me ? tales?.[q]?.kronika || 0 : 0, map === v.map ? null : v.map, taken)); }

  // How likely this player wins from here (as a logarithm): everybody's traits weighed and set against each other.
  function chance(v, more) { const rows = table(v, more); if (rows[v.me][0] <= 0) return 9; const x = rows.filter((_, q) => !R.watching(v, q)).map(t => { let a = 0; for (let i = 0; i < t.length; i++) a += t[i] * WEIGHTS[i]; return a; }), top = Math.max(...x), mine = v.me - (v.won || []).filter(w => w.player < v.me).length; return x[mine] - top - Math.log(x.reduce((a, y) => a + Math.exp(y - top), 0)); }
  // Everything that can be bought now, whole plans with their paths and with swaps at the bank, and what it would be worth to stop after it. The best one, or null when it is better to keep the goods.
  function shop(v, hand, rates) {
    const b = R.board(v.map), me = v.me, stay = chance(v, { hand }), out = [], o = ground(v, v.map, me);
    const add = (kind, place, paths, cost) => { let h = hand, swaps = null; if (!enough(hand, cost)) { swaps = exchange(hand, rates, cost); if (!swaps) return; h = [...hand]; for (const [i, j] of swaps) { h[i] -= rates[i]; h[j]++; } } h = plus(h, cost, -1);
      const map = kind === 'karta' ? v.map : kind === 'droga' ? lay(b, v.map, me, [...paths, place]) : M.build(lay(b, v.map, me, paths), me, kind, b.g.corners.get(place)); out.push({ kind, place, paths, cost, swaps, s: chance(v, { map, hand: h, ...(kind === 'wies' ? { taken: place } : {}), ...(kind === 'karta' ? { cards: v.cards.map((n, q) => n + (q === me ? 1 : 0)) } : {}) }) }); };
    for (const h of o.houses) if (!h.town) add('miasto', h.id, [], COST.miasto); for (const x of o.all) if (x.d <= 3) add('wies', x.id, x.paths, VILLAGE[x.d]);
    if (enough(hand, COST.droga)) for (const e of M.places(v.map, me, 'droga', { g: b.g })) add('droga', e.id, [], COST.droga); const line = v.awards ? extend(v, 3) : []; for (let n = 2; n <= line.length; n++) add('droga', line[n - 1], line.slice(0, n - 1), COST.droga.map(x => x * n));
    if (v.tales && v.deck) add('karta', 'karta', [], COST.karta);
    let best = null; for (const x of out) if (!best || x.s > best.s) best = x; return { stay, best: best && best.s > stay ? best : null, top: Math.max(stay, best?.s ?? -NEVER) };
  }

  function choose(v, level = 2, sharp = false, expired = null) {      // sharp: without slips, so that a test can ask what a level knows
    const me = v.me; if (v.over || R.watching(v, me)) return null; price(v); SHARP = sharp; GAME = v.map.cells.reduce((h, c) => Math.imul(h ^ (c.n || 0) + 16 * c.t.length, 16777619), 2166136261);
    if (v.phase === 'discard') return v.pending.includes(me) ? level > 3 ? drop(v) : discard(v, level) : null;
    if (v.phase === 'market') return v.pending.includes(me) ? level > 3 ? fairSwap(v) : market(v, level) : null;
    if (v.turn === me && v.phase === 'start') return firstPlaces(v, level);
    if (v.turn === me && v.phase === 'thief') return thief(v, level);
    const asked = v.offers.find(o => o.to.includes(me) && !o.answers[me]); if (asked && R.acting(v)) return answer(v, level, asked);
    if (v.turn === me && v.phase === 'roll') { const first = v.early && level > 1 ? turn(v, level) : null; return ['build', 'buy'].includes(first?.type) ? first : { type: 'roll', player: me }; }      // what can be bought already is safe from a seven, and a new house is paid by this roll
    if (v.phase !== 'main') return null;
    if (v.turn === me) return turn(v, level, expired);
    const trade = taken(v, level, expired); if (trade) return trade; const read = v.offers.find(o => o.from === me && o.to.every(p => o.answers[p])); if (read) return { type: 'cancel', player: me, offer: read.id };
    if (level < 2 || v.offers.some(o => o.from === me) || v.made[me] || (R.everyone(v) ? (v.round + v.turn + me) % (level > 2 ? 2 : 3) : (v.round + v.turn + me) % 2 || v.made.some((n, p) => n && p !== v.turn))) return null;      // not on turn: now and then one offer, so that a turn does not fill up with them. Where only the one on turn trades, that one is asked seldom, and never by two in the same turn
    const l = plans(v, level); return l.length ? proposal(v, level, l, vec(v.hands[me]), 1) : null;
  }
  root.OstojaBots = { choose };
})(globalThis);
