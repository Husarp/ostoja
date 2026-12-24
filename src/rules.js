// The whole game as data: state + move -> new state. No screen code; the phone, the bots and the server all use it.
// Needs src/map.js and src/ui/moves.js. A state is plain JSON and is never changed, only replaced.
(root => {
  const M = root.OstojaMoves, STEP = root.OstojaMap.STEP, GOODS = M.GOODS, HAND = 7, OFFERS = 9, ANY = 7, SWAPS = 1, WISHES = 5, CLOCKS = [0, 45, 60, 90, 120], STANDSTILL = 30;      // goods a seven lets a player keep whole; offers one player may make in one turn (only the newest stays open); the most in "for so many of anything"; goods one may swap on the market day; wishes one player may say in one turn; seconds a turn may last, 0 = no clock; rounds without any point before the game is called off
  // Points to win, [players 2, 3, 4, 5, 6]; the same with and without tale cards and awards. Measured with tools/simulate.mjs. null = too crowded, not allowed.
  const TARGETS = { srednia: [13, 11, 10, 10, 10], duza: [15, 13, 12, 12, 12], ogromna: [17, 15, 14, 14, 14] };
  const target = (size, players) => TARGETS[size]?.[players - 2] ?? null;
  // Tale cards: how many of each kind are in the deck, [players 2, 3, 4, 5, 6].
  const TALES = {
    danina: { name: 'Danina', text: 'Wybierz towar. Każdy, kto go ma, oddaje ci jeden.', deck: [2, 3, 3, 4, 4] },
    zaciag: { name: 'Zaciąg', text: 'Postaw rycerza przy swoim domu za darmo.', deck: [4, 5, 6, 7, 8] },
    drogowcy: { name: 'Drogowcy', text: 'Zbuduj dwie drogi za darmo.', deck: [3, 3, 4, 5, 6] },
    wozy: { name: 'Dwa wozy', text: 'Weź z banku dwa dowolne towary.', deck: [3, 3, 4, 5, 6] },
    jarmark: { name: 'Jarmark', text: 'W tej turze bank wymienia 2 za 1.', deck: [2, 2, 3, 3, 4] },
    dozynki: { name: 'Dożynki', text: 'Jedno pole przy twoim domu daje ci plon jeszcze raz.', deck: [3, 3, 4, 5, 6] },
    kronika: { name: 'Kronika', text: 'Jeden punkt. Zostaje tajemnicą do końca gry.', deck: [2, 3, 3, 4, 4] },
  };
  const AWARDS = { droga: { name: 'Najdłuższa droga', least: 5, points: 2 }, rycerze: { name: 'Najwięcej rycerzy', least: 3, points: 2 }, porty: { name: 'Najwięcej portów', least: 2, points: 2 } };
  const must = (ok, why) => { if (!ok) throw new Error('Illegal move: ' + why); }, cellKey = c => `${c.q},${c.r}`, sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0), clean = o => Object.fromEntries(Object.entries(o).filter(x => x[1]));
  const on = (s, k) => s.on?.[k] ?? true;      // is this part of the game played? `on` holds the switches of a game (thief, knights, market); a game from before them has everything
  const daytime = round => ['dzien', 'dzien', 'zachod', 'noc'][(round - 1) % 4];
  const acting = s => s.phase === 'main' || !!s.early && s.phase === 'roll';      // may the player on turn build, trade and play cards now? Before the roll only in a game with `early`
  // What things cost in this game; a game from before the choice has the old costs. prices: the table for a set of costs by its name, or for own ones (1 to 7 goods a thing), null when they are not right.
  const cost = s => s.cost || M.COST, PRICED = ['droga', 'wies', 'miasto', 'karta'];
  const prices = (name, own) => name === 'wlasne' ? own && typeof own === 'object' && Object.keys(own).length === PRICED.length && PRICED.every(k => Object.hasOwn(own, k) && bundle(own[k]) && sum(own[k]) <= 7) ? { ...M.COST, ...Object.fromEntries(PRICED.map(k => [k, { ...own[k] }])) } : null : Object.hasOwn(M.COSTS, name) ? M.COSTS[name] : null;
  const count = (s, p) => s.hands[p] ? sum(s.hands[p]) : s.counts[p];      // works on a state and on a view
  function draw(s) { const r = s.rng + 0x6D2B79F5 | 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; s.rng = r; return ((t ^ t >>> 14) >>> 0) / 4294967296; }      // only on a fresh copy
  const pick = (s, list) => list[Math.floor(draw(s) * list.length)];

  const graphs = new WeakMap(), boards = new WeakMap();
  function ground(cells) {      // what never changes during a game: corners, edges, fields
    if (!graphs.has(cells)) { const g = M.graph({ cells }), cell = new Map(cells.map(c => [cellKey(c), c])), near = new Map(cells.map(c => [cellKey(c), Object.values(STEP).map(([q, r]) => `${c.q + q},${c.r + r}`).filter(k => cell.has(k))])), next = new Map([...g.corners.values()].map(c => [c.id, c.edges.map(k => { const e = g.edges.get(k); return { edge: k, to: e.a === c.id ? e.b : e.a }; })])), around = new Map(); for (const c of g.corners.values()) for (const f of c.cells) { const k = cellKey(f); if (!around.has(k)) around.set(k, []); around.get(k).push(c.id); } graphs.set(cells, { g, cell, near, next, around }); }
    return graphs.get(cells);
  }
  function board(map) {      // the same, plus who stands where
    if (!boards.has(map)) boards.set(map, { ...ground(map.cells), house: new Map(map.houses.map(h => [M.cornerId(h, h.c), h])), road: new Map(map.roads.map(r => [M.edgeId(r, r.e), r])) });
    return boards.get(map);
  }

  const guarded = s => { const b = board(s.map); return new Set(s.knights.flatMap(k => b.g.corners.get(k.place).cells.map(cellKey))); };
  function thiefReach(s, steps = 2) { if (s.thief === null) return []; const b = board(s.map), no = guarded(s), seen = new Set([s.thief]); let edge = [s.thief]; for (let i = 0; i < steps; i++) { edge = edge.flatMap(k => b.near.get(k)).filter(k => !no.has(k) && !seen.has(k) && seen.add(k)); } seen.delete(s.thief); return [...seen]; }
  function victims(s, cell, player) { const b = board(s.map); return [...new Set(b.around.get(cell).map(k => b.house.get(k)?.team))].filter(t => t !== undefined && t !== player && count(s, t) > 0); }
  function places(s, player, kind) {
    const b = board(s.map);
    if (kind === 'rycerz') return !on(s, 'knights') ? [] : [...b.house].filter(([k, h]) => h.team === player && !s.knights.some(x => x.place === k)).map(([k]) => b.g.corners.get(k));
    if (s.phase === 'start') return kind === (s.start.from ? 'droga' : 'wies') ? M.places(s.map, player, kind, { g: b.g, first: true, from: s.start.from }) : [];
    return M.places(s.map, player, kind, { g: b.g });
  }

  // The most points this player can still get if nobody else builds any more: every village a town, plus the most villages that fit on the corners they can still reach.
  function outlook(s, player) {
    const b = board(s.map), own = s.map.houses.filter(h => h.team === player).length, seen = new Set(), todo = [];
    const see = k => { if (!seen.has(k)) { seen.add(k); todo.push(k); } };
    if (s.phase === 'start') for (const k of b.g.corners.keys()) see(k);
    else { for (const [k, h] of b.house) if (h.team === player) see(k); for (const [k, r] of b.road) if (r.team === player) { const e = b.g.edges.get(k); see(e.a); see(e.b); } }
    for (const k of todo) { const h = b.house.get(k); if (h && h.team !== player) continue; for (const { edge, to } of b.next.get(k)) { const r = b.road.get(edge); if (!r || r.team === player) see(to); } }
    const free = new Set([...seen].filter(k => !b.house.has(k) && b.next.get(k).every(x => !b.house.has(x.to))));
    // Corners of a hex board split into two halves that only touch each other, so "most villages with none next to another" = corners minus the largest matching.
    const pair = new Map(), even = [...free].filter(k => b.g.corners.get(k).c % 2 === 0);
    const join = (k, tried) => { for (const { to } of b.next.get(k)) { if (!free.has(to) || tried.has(to)) continue; tried.add(to); if (!pair.has(to) || join(pair.get(to), tried)) { pair.set(to, k); return true; } } return false; };
    let joined = 0; for (const k of even) if (join(k, new Set())) joined++;
    return M.POINTS.miasto * (own + free.size - joined);
  }

  // --- Tale cards and awards. A state has `deck` and `tales` only with the first option, `awards` only with the second.
  const left = s => typeof s.deck === 'number' ? s.deck : s.deck.length, cards = (s, p) => s.tales[p] ? sum(s.tales[p]) : s.cards[p];      // work on a state and on a view
  const ready = (s, p, kind) => kind !== 'kronika' && s.turn === p && !s.played && (s.tales[p]?.[kind] || 0) > (s.bought?.[kind] || 0);      // may this card be played now?
  const awardPoints = (s, p) => s.awards ? Object.keys(AWARDS).reduce((n, k) => n + (s.awards[k] === p ? AWARDS[k].points : 0), 0) : 0;
  const points = (s, p) => M.points(s.map, p) + awardPoints(s, p) + (s.tales?.[p]?.kronika || 0);      // on a view the others' Kronika is not in it
  const rate = (s, p, good) => { const r = M.rate(s.map, p, good); return s.played === 'jarmark' && s.turn === p ? Math.min(2, r) : r; };
  const plenty = s => { const b = board(s.map); return [...b.cell].filter(([k, c]) => c.t !== 'pust' && k !== s.thief && b.around.get(k).some(x => b.house.get(x)?.team === s.turn)).map(([k]) => k); };      // fields for Dożynki

  // The longest unbroken line of this player's paths: no path twice, another player's house breaks it.
  const roads = new WeakMap();
  function longest(map, player) {
    if (!roads.has(map)) roads.set(map, []); const done = roads.get(map); if (done[player] !== undefined) return done[player];
    const b = board(map), at = new Map(), join = (k, line) => { if (!at.has(k)) at.set(k, []); at.get(k).push(line); };
    for (const [k, r] of b.road) if (r.team === player) { const e = b.g.edges.get(k), [x, y] = [e.a, e.b].map(c => { const h = b.house.get(c); return h && h.team !== player ? c + '|' + k : c; }), line = { x, y, n: 1, used: false }; join(x, line); join(y, line); }
    // Paths in a row without a fork become one long piece, so only forks are left to try out.
    for (const [k, l] of at) if (l.length === 2 && l[0] !== l[1]) { const [p, q] = l, far = i => i.x === k ? i.y : i.x, line = { x: far(p), y: far(q), n: p.n + q.n, used: false }; for (const [end, old] of [[line.x, p], [line.y, q]]) at.get(end).splice(at.get(end).indexOf(old), 1, line); at.delete(k); }
    let best = 0, tries = 0; const seen = new Set();
    for (const start of at.keys()) {
      if (seen.has(start)) continue; const part = [start], lines = new Set(); seen.add(start); for (const k of part) for (const i of at.get(k)) { lines.add(i); for (const o of [i.x, i.y]) if (!seen.has(o)) { seen.add(o); part.push(o); } }
      let all = 0; for (const i of lines) all += i.n;
      const walk = (k, n, rest) => { if (n > best) best = n; if (n + rest <= best || ++tries > 50000) return; for (const i of at.get(k)) if (!i.used) { i.used = true; walk(i.x === k ? i.y : i.x, n + i.n, rest - i.n); i.used = false; } };      // the limit is far above any real game
      for (const k of part) walk(k, 0, all);
    }
    return done[player] = best;
  }
  const docks = new WeakMap(), harbours = (map, p) => { if (!docks.has(map)) { const b = board(map); docks.set(map, map.ports.map(x => M.ENDS[x.e].map(i => b.house.get(M.cornerId(x, i))?.team).find(t => t !== undefined))); } return docks.get(map).filter(t => t === p).length; };      // who has a house at each harbour; its two ends lie side by side, so only one can
  const tally = { droga: (map, knights, p) => longest(map, p), rycerze: (map, knights, p) => knights.filter(k => k.team === p).length, porty: (map, knights, p) => harbours(map, p) };
  // Who holds each award once the board looks like this. It moves only to somebody with strictly more, and lies on the table while the best are level.
  function awards(now, map, knights, players) {
    const out = {};
    for (const k of Object.keys(AWARDS)) { const n = Array.from({ length: players }, (_, p) => tally[k](map, knights, p)), top = Math.max(...n), best = n.flatMap((x, p) => x === top ? [p] : []); out[k] = top < AWARDS[k].least ? null : best.includes(now[k]) ? now[k] : best.length === 1 ? best[0] : null; }
    return out;
  }
  function settle(s) {
    if (!s.awards) return; const next = awards(s.awards, s.map, s.knights, s.players);
    for (const k of Object.keys(AWARDS)) if (next[k] !== s.awards[k]) { s.last.push({ type: 'award', award: k, player: next[k], from: s.awards[k], value: next[k] === null ? null : tally[k](s.map, s.knights, next[k]) }); if (next[k] !== null) s.gained = s.round; }
    s.awards = next;
  }
  // The most points anybody may still hope for; Kronika counts for whoever has unplayed cards, so ending or not ending a game gives nothing away.
  const hope = (s, p) => outlook(s, p) + (s.awards ? Object.entries(AWARDS).reduce((n, [k, a]) => n + (k === 'rycerze' && !on(s, 'knights') ? 0 : a.points), 0) : 0) + (s.tales ? Math.min(TALES.kronika.deck[s.players - 2], cards(s, p) + left(s)) : 0);
  const hopeless = s => !Array.from({ length: s.players }, (_, i) => i).some(i => hope(s, i) >= s.target);

  function create({ map, players, target: goal, tradeRule = 'tura', seed = 1, first = 0, tales = false, awards = false, thief = false, knights = false, market: fair = true, early = false, costs = 'klasyczne', own = null, clock = 0 }) {      // first: who starts; the first seat wins a little more often, so the app draws it. thief, knights: paused parts of the game, off unless asked for; market: the market day after a seven; early: cards, trade and building before the roll too; costs: a set of M.COSTS, or 'wlasne' with the table in `own`; clock: one of CLOCKS. The rules know no time: whoever runs the game (src/room.js, the app) keeps it
    if (!(players >= 2 && players <= 6)) throw new Error('2 to 6 players');
    if (!['tura', 'wszyscy'].includes(tradeRule)) throw new Error('Unknown trade rule');
    if (!CLOCKS.includes(clock)) throw new Error('Unknown clock'); const table = prices(costs, own); if (!table) throw new Error('Unknown costs');
    const points = goal ?? target(map.size, players); if (!(points > 0)) throw new Error('No target for this map and number of players');
    const s = { v: 1, map: { ...map, roads: [], houses: [] }, players, target: points, tradeRule, rng: Math.imul(seed, 7919) + 101 | 0, on: { thief: !!thief, knights: !!knights, market: !!fair }, early: !!early, clock, costs, cost: table, phase: 'start', start: { step: 0, from: null }, first, turn: first, round: 1, dice: null, rolls: [], hands: Array.from({ length: players }, () => ({})), known: Array.from({ length: players }, () => ({})), knights: [], thief: null, offers: [], made: Array(players).fill(0), nextOffer: 1, wishes: Array(players).fill(null), wished: Array(players).fill(0), fair: false, undo: null, pending: [], gained: 1, over: null, last: [] };
    const bare = map.cells.filter(c => c.t === 'pust'), den = cellKey(pick(s, bare.length ? bare : map.cells)); if (thief) s.thief = den;      // drawn in any case, so the same seed gives the same dice with and without the thief
    if (tales) { s.deck = Object.entries(TALES).flatMap(([k, t]) => k === 'zaciag' && !knights ? [] : Array(t.deck[players - 2]).fill(k)); for (let i = s.deck.length - 1; i > 0; i--) { const j = Math.floor(draw(s) * (i + 1)); [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]]; } s.tales = Array.from({ length: players }, () => ({})); s.bought = {}; s.played = null; s.free = 0; }      // bought: this turn, not playable yet; free: paths of Drogowcy still to build
    if (awards) s.awards = { droga: null, rycerze: null, porty: null };
    return s;
  }
  const everyone = s => s.tradeRule === 'wszyscy' || !!s.fair;      // may everybody trade with everybody now? With 'tura' only for the rest of a turn after a market day (`fair`)
  const partners = (s, player) => !everyone(s) && player !== s.turn ? [s.turn] : Array.from({ length: s.players }, (_, i) => i).filter(i => i !== player);
  const waits = (o, p) => o.to.includes(p) && !o.answers[p];
  // How many goods this player must still give away after a seven: half of what is above seven, rounded up (8 -> 1, 10 -> 2, 14 -> 4). Works on a state and on a view.
  const due = (s, p) => s.phase === 'discard' && s.pending.includes(p) ? Math.ceil((count(s, p) - HAND) / 2) : 0;
  // How often every sum was rolled. `rolls` holds one number a roll: player * 100 + first die * 10 + second die.
  function stats(s) { const total = s.rolls.length, sums = {}; for (let v = 2; v <= 12; v++) { const n = s.rolls.filter(x => Math.floor(x / 10) % 10 + x % 10 === v).length; sums[v] = { n, share: total ? n / total : 0 }; } return { total, sums }; }
  // Who the game waits for, first one first. Open offers never stop the player whose turn it is; they are listed so that bots answer them first. Answers that wait for their offer's owner stop nobody.
  function waiting(s) { if (s.over) return []; if (s.phase === 'market' || s.phase === 'discard') return [...s.pending]; const asked = s.offers.flatMap(o => o.to.filter(p => waits(o, p) && p !== s.turn)); return [...new Set([...asked, s.turn])]; }

  const partnersLeft = (s, p) => Array.from({ length: s.players }, (_, i) => i).some(i => i !== p && count(s, i) > 0);      // Danina needs somebody with goods
  // Everything this player may do now. Takes a state or a view. Offers, swaps on the market day and answers with other goods are listed only as 1 for 1 (to an open question: one good of a kind for what is left open,
  // for one or two of anything every possible bundle), and of all the ways to give goods away after a seven only one; apply() takes any amounts. Open questions and wishes are not listed: they are always possible; nor is taking a building back: undoable().
  function legal(s, player) {
    if (s.over) return []; const hand = s.hands[player], out = [], add = (type, more) => out.push({ type, player, ...more }), have = GOODS.filter(k => hand[k] > 0), swaps = (from, to, f) => { for (const a of from) for (const b of to) if (a !== b) f(a, b); };
    if (s.phase === 'discard') { if (s.pending.includes(player)) { const rest = { ...hand }, give = {}; for (let n = due(s, player); n > 0; n--) { const k = GOODS.reduce((a, b) => (rest[b] || 0) > (rest[a] || 0) ? b : a); rest[k]--; give[k] = (give[k] || 0) + 1; } add('discard', { give }); } return out; }
    if (s.phase === 'market') { if (s.pending.includes(player)) { add('market', { give: null, get: null }); swaps(have, GOODS, (a, b) => add('market', { give: { [a]: 1 }, get: { [b]: 1 } })); } return out; }
    const mine = s.turn === player;
    if (s.phase === 'start') { if (mine) { const kind = s.start.from ? 'droga' : 'wies'; for (const p of places(s, player, kind)) add('build', { kind, place: p.id }); } return out; }
    if (s.phase === 'roll') { if (mine) add('roll'); if (!acting(s)) return out; }
    if (s.phase === 'thief') { if (mine) { const cells = thiefReach(s); if (!cells.length) add('thief', { cell: s.thief, from: null }); for (const cell of cells) { const v = victims(s, cell, player); for (const from of v.length ? v : [null]) add('thief', { cell, from }); } } return out; }
    if (mine) {
      if (s.phase === 'main') add('end'); for (const kind of ['droga', 'wies', 'miasto', 'rycerz']) if (M.canPay(hand, cost(s)[kind]) || kind === 'droga' && s.free) for (const p of places(s, player, kind)) add('build', { kind, place: p.id });
      for (const give of have) { const r = rate(s, player, give); if (hand[give] >= r) for (const get of GOODS) if (get !== give) add('bank', { give, get }); }
      if (s.tales) {
        if (left(s) && M.canPay(hand, cost(s).karta)) add('buy'); const play = (kind, more) => add('play', { kind, ...more }), can = kind => ready(s, player, kind);
        if (can('danina') && partnersLeft(s, player)) for (const good of GOODS) play('danina', { good });
        if (can('zaciag')) for (const p of places(s, player, 'rycerz')) play('zaciag', { place: p.id });
        if (can('drogowcy') && places(s, player, 'droga').length) play('drogowcy');
        if (can('wozy')) GOODS.forEach((a, i) => { for (const c of GOODS.slice(i)) play('wozy', { get: a === c ? { [a]: 2 } : { [a]: 1, [c]: 1 } }); });
        if (can('jarmark')) play('jarmark');
        if (can('dozynki')) for (const cell of plenty(s)) play('dozynki', { cell });
      }
    }
    if (s.made[player] < OFFERS) swaps(have, GOODS, (a, b) => add('offer', { to: partners(s, player), give: { [a]: 1 }, get: { [b]: 1 } }));
    for (const o of s.offers) {
      if (o.from === player) { add('cancel', { offer: o.id }); for (const [from, a] of Object.entries(o.answers)) if (a !== 'nie' && M.canPay(hand, a.get)) add('take', { offer: o.id, from: +from }); }
      if (!waits(o, player)) { if (o.answers[player]?.give) add('refuse', { offer: o.id }); continue; }      // a yes can be taken back until somebody has taken it
      add('refuse', { offer: o.id });
      if (asks(o)) {
        const singles = (from, n) => from.map(k => ({ [k]: n })), spare = have.filter(k => !o.give?.[k]), n = o.get?.any, bundles = !o.get ? singles(have, 1) : !n ? [o.get] : n === 2 ? spare.flatMap((a, i) => spare.slice(i).map(b => a === b ? { [a]: 2 } : { [a]: 1, [b]: 1 })) : singles(spare, n);
        for (const give of bundles) if (M.canPay(hand, give)) for (const get of o.give && !o.give.any ? [o.give] : singles(GOODS, o.give?.any || 1)) if (swapable(give, get)) add('counter', { offer: o.id, give: { ...give }, get: { ...get } }); continue;
      }
      if (M.canPay(hand, o.get)) add('accept', { offer: o.id }); swaps(have, Object.keys(o.give), (a, b) => add('counter', { offer: o.id, give: { [a]: 1 }, get: { [b]: 1 } }));
    }
    return out;
  }

  // `known`: what everybody at the table can be sure this player holds, counted from all that happened in the open (harvests, costs, swaps, cards). A good that changes hands unseen
  // (stolen, or given away after a seven) is added to nobody and makes one of each kind unsure for the one who lost it. Never more than the hand, the same in every view; a game from before it has none.
  const sure = (s, p, f) => { if (s.known) s.known = s.known.map((h, i) => i === p ? clean(f(h)) : h); }, unsure = (s, p, n) => sure(s, p, h => Object.fromEntries(Object.entries(h).map(([k, x]) => [k, Math.max(0, x - n)])));
  const gain = (s, p, goods, seen = true) => { const more = h => { const n = { ...h }; for (const [k, x] of Object.entries(goods)) n[k] = (n[k] || 0) + x; return n; }; s.hands = s.hands.map((h, i) => i === p ? clean(more(h)) : h); if (seen) sure(s, p, h => Object.fromEntries(Object.entries(more(h)).map(([k, x]) => [k, Math.max(0, x)]))); };
  const lose = (s, p, goods, seen = true) => gain(s, p, Object.fromEntries(Object.entries(goods).map(([k, x]) => [k, -x])), seen);
  // After goods changed hands: an offer goes once its owner cannot pay it, an answer once the one who gave it cannot (that player is then asked again).
  // What the owner of an offer holds never counts for the answers, so an answer tells nothing about it.
  const tidy = s => { s.offers = s.offers.filter(o => affords(s.hands[o.from], o.give)).map(o => { const all = Object.entries(o.answers), good = all.filter(([p, a]) => a === 'nie' || M.canPay(s.hands[p], a.give)); return good.length === all.length ? o : { ...o, answers: Object.fromEntries(good) }; }); };
  // A side of an offer: goods, or left open for the others to say: { any: n } = so many of anything, null = whatever they like. An offer with an open side is a question: nobody can just agree to it, an answer names the goods.
  const anything = g => !!g && typeof g === 'object' && Object.keys(g).join() === 'any' && Number.isInteger(g.any) && g.any >= 1 && g.any <= ANY, side = g => g === null || anything(g) || bundle(g), plain = g => !!g && !g.any, asks = o => !plain(o.give) || !plain(o.get);
  const affords = (hand, g) => plain(g) ? M.canPay(hand, g) : sum(hand) >= (g?.any || 1), fits = (goods, g) => g === null || (g.any ? sum(goods) === g.any : GOODS.every(k => (goods[k] || 0) === (g[k] || 0)));
  const swapable = (give, get) => bundle(give) && bundle(get) && !Object.keys(give).some(k => get[k]);
  const met = (s, p, got) => { const w = s.wishes?.[p]; if (w && (w.get ? GOODS.some(k => w.get[k] && got[k]) || w.get.any : true)) s.wishes = s.wishes.map((x, i) => i === p ? null : x); };      // a trade that brings what somebody wished for ends the wish
  const market = s => { s.pending = on(s, 'market') ? seats(s).filter(i => count(s, i) > 0) : []; if (s.pending.length) s.phase = 'market'; else opened(s); };
  const opened = s => { s.phase = 'main'; s.fair = on(s, 'market'); };      // the free swaps are over: for the rest of this turn everybody may trade with everybody
  const alike = (a, b) => !a || !b ? !a && !b : [...GOODS, 'any'].every(k => (a[k] || 0) === (b[k] || 0));      // the same side of a wish
  // Taking back the last path, village or town, until its builder does anything else. `undo` in the state says which one, and what it changed. Not when it brought goods (the second village) or ended the game;
  // in the opening only until the next player begins. Words change nothing about it: a wish, a no, an offer withdrawn, and what others say; a trade does.
  const undoable = (s, p) => !s.over && s.undo?.player === p;
  function settled(s, type, p) { const u = s.undo, quiet = ['wish', 'refuse', 'cancel']; if (u && type !== 'undo' && !(p === u.player ? quiet : p === s.turn ? [] : [...quiet, 'offer', 'accept', 'counter']).includes(type)) s.undo = null; }
  const seats = s => Array.from({ length: s.players }, (_, i) => (s.turn + i) % s.players);      // from the one whose turn it is
  const bundle = b => b && typeof b === 'object' && Object.keys(b).length > 0 && Object.entries(b).every(([k, n]) => GOODS.includes(k) && Number.isInteger(n) && n > 0);
  function finish(s, reason, winner = null) { const all = Array.from({ length: s.players }, (_, p) => points(s, p)), top = Math.max(...all), best = all.flatMap((x, p) => x === top ? [p] : []); s.over = { reason, points: all, winner: winner ?? (best.length === 1 ? best[0] : null), draw: winner === null && best.length > 1, best: winner === null ? best : [winner], ...(s.tales ? { kronika: s.tales.map(t => t.kronika || 0) } : {}) }; s.offers = []; s.undo = null; s.last.push({ type: 'over', reason }); }
  // Which field gave which good to which house, for the cards that fly over the screen; only in games with a new option, so old games keep their events.
  const flights = (s, cell, only = null) => { const b = board(s.map), c = b.cell.get(cell); return b.around.get(cell).flatMap(k => { const h = b.house.get(k); return h && (only === null || h.team === only) ? [{ cell, place: k, player: h.team, good: c.t, n: h.kind === 'miasto' ? 2 : 1 }] : []; }); };
  const paid = (s, cells, only) => s.tales || s.awards ? { fields: cells.filter(c => c.t !== 'pust').flatMap(c => flights(s, cellKey(c), only)) } : {};
  function harvest(s, roll) {
    const b = board(s.map), got = M.harvest(s.map, roll, s.players, b.g), f = b.cell.get(s.thief);
    if (f && f.n === roll && f.t !== 'pust') for (const k of b.around.get(s.thief)) { const h = b.house.get(k); if (h) got[h.team][f.t] -= h.kind === 'miasto' ? 2 : 1; }
    got.forEach((x, p) => gain(s, p, x)); s.last.push({ type: 'harvest', got: got.map(clean), ...paid(s, s.map.cells.filter(c => c.n === roll && c !== f)) });
  }
  function offer(s, from, to, give, get) {      // the newest offer of a player takes the place of the one before
    must(side(give) && side(get) && !(plain(give) && plain(get) && !swapable(give, get)), 'an offer needs different goods on both sides'); must(affords(s.hands[from], give), 'not enough goods'); must(s.made[from] < OFFERS, 'too many offers this turn');
    must(Array.isArray(to) && to.length && new Set(to).size === to.length && to.every(p => partners(s, from).includes(p)), 'not allowed to trade with them now');
    s.offers = [...s.offers.filter(o => o.from !== from), { id: s.nextOffer++, from, to: [...to], give: give && { ...give }, get: get && { ...get }, answers: {} }]; s.made = s.made.map((x, p) => p === from ? x + 1 : x);
  }

  function apply(state, move) {
    const s = { ...state, last: [] }, { type, player: p } = move, b = board(s.map), mine = p === s.turn, main = acting(s), note = x => s.last.push({ player: p, ...x });
    must(!s.over, 'the game is over'); must(Number.isInteger(p) && p >= 0 && p < s.players, 'unknown player'); settled(s, type, p);
    const find = () => { must(main, 'not now'); const o = s.offers.find(x => x.id === move.offer); must(o, 'no such offer'); return o; }, answer = (o, a) => { must(waits(o, p), 'this offer is not for you'); s.offers = s.offers.map(x => x === o ? { ...o, answers: { ...o.answers, [p]: a } } : x); };
    if (type === 'roll') {
      must(mine && s.phase === 'roll', 'not now'); s.offers = []; const d = [1 + Math.floor(draw(s) * 6), 1 + Math.floor(draw(s) * 6)]; s.dice = d; s.rolls = [...s.rolls, p * 100 + d[0] * 10 + d[1]]; note({ type, dice: d }); harvest(s, d[0] + d[1]);
      if (d[0] + d[1] !== 7) s.phase = d[0] === d[1] && on(s, 'thief') ? 'thief' : 'main';
      else { const full = seats(s).filter(i => count(s, i) > HAND); if (full.length) { s.phase = 'discard'; s.pending = full; } else market(s); }
    } else if (type === 'discard') {
      must(s.phase === 'discard' && s.pending.includes(p), 'not now'); const { give } = move, n = due(s, p); must(bundle(give) && sum(give) === n, `give away exactly ${n}`); must(M.canPay(s.hands[p], give), 'not enough goods'); lose(s, p, give, false); unsure(s, p, n);
      s.pending = s.pending.filter(i => i !== p); note({ type, n, give: { ...give } }); if (!s.pending.length) market(s);
    } else if (type === 'market') {
      must(s.phase === 'market' && s.pending.includes(p), 'not now'); const { give, get } = move;
      if (give || get) { must(swapable(give, get) && sum(give) === sum(get) && sum(give) <= SWAPS, `swap ${SWAPS} good for another`); must(M.canPay(s.hands[p], give), 'not enough goods'); lose(s, p, give); gain(s, p, get); }
      s.pending = s.pending.filter(i => i !== p); if (!s.pending.length) opened(s); note({ type, give: give ? { ...give } : null, get: get ? { ...get } : null });
    } else if (type === 'thief') {
      must(mine && s.phase === 'thief', 'not now'); const { cell, from = null } = move, cells = thiefReach(s);
      if (cells.length) { must(cells.includes(cell), 'the thief cannot go there'); const v = victims(s, cell, p); must(v.length ? v.includes(from) : from === null, 'choose a neighbour of that field'); } else must(cell === s.thief && from === null, 'the thief cannot move');
      s.thief = cell; let good = null; if (from !== null) { good = pick(s, GOODS.flatMap(k => Array(s.hands[from][k] || 0).fill(k))); lose(s, from, { [good]: 1 }, false); unsure(s, from, 1); gain(s, p, { [good]: 1 }, false); }
      s.phase = 'main'; note({ type, cell, from, good });
    } else if (type === 'build') {
      must(mine && (main || s.phase === 'start'), 'not now'); const { kind, place } = move, spot = (kind === 'rycerz' ? b.g.corners.get(place) : (kind === 'droga' ? b.g.edges : b.g.corners).get(place)); must(spot && ['droga', 'wies', 'miasto', 'rycerz'].includes(kind) && !(s.phase === 'start' && kind === 'rycerz'), 'nothing to build there'); must(places(s, p, kind).some(x => x.id === place), 'that cannot stand there');
      const free = main && kind === 'droga' && s.free > 0; if (free) s.free--; else if (main) { must(M.canPay(s.hands[p], cost(s)[kind]), 'not enough goods'); lose(s, p, cost(s)[kind]); }
      const { phase, turn, start, gained, awards: held } = s, at = kind === 'miasto' ? s.map.houses.indexOf(b.house.get(place)) : -1; let gave = false; s.undo = null;
      if (kind === 'rycerz') s.knights = [...s.knights, { place, team: p }]; else s.map = M.build(s.map, p, kind, spot);
      note({ type, kind, place, ...(free ? { free } : {}) }); settle(s);
      if (s.phase === 'start') {
        if (kind === 'wies') { s.start = { ...s.start, from: place }; if (s.start.step >= s.players) { const got = {}; for (const c of spot.cells) if (c.t !== 'pust') got[c.t] = (got[c.t] || 0) + 1; gave = sum(got) > 0; gain(s, p, got); s.last.push({ type: 'harvest', got: s.hands.map((_, i) => i === p ? got : {}), ...(s.tales || s.awards ? { fields: spot.cells.filter(c => c.t !== 'pust').map(c => ({ cell: cellKey(c), place, player: p, good: c.t, n: 1 })) } : {}) }); } }
        else { const step = s.start.step + 1, n = s.players; s.start = { step, from: null }; if (step === 2 * n) { s.start = null; s.phase = 'roll'; s.turn = s.first; } else s.turn = (s.first + (step < n ? step : 2 * n - 1 - step)) % n; }
      } else {
        if (kind === 'wies' || kind === 'miasto') s.gained = s.round;
        if (points(s, p) >= s.target) finish(s, 'cel', p);
        else if (kind !== 'rycerz' && kind !== 'miasto' && hopeless(s)) finish(s, 'zasieg');
        else tidy(s);
      }
      if (!s.over && kind !== 'rycerz' && !gave) s.undo = { player: p, kind, place, free, was: { phase, turn, start, gained, ...(held ? { awards: held } : {}) }, ...(at < 0 ? {} : { village: { at, house: state.map.houses[at] } }) };
    } else if (type === 'undo') {
      must(undoable(s, p), 'nothing to take back'); const { kind, place, free, was, village } = s.undo, { awards: held, ...rest } = was;
      if (kind === 'droga') s.map = { ...s.map, roads: s.map.roads.filter(r => M.edgeId(r, r.e) !== place) };
      else { const houses = s.map.houses.filter(h => M.cornerId(h, h.c) !== place); if (village) houses.splice(village.at, 0, village.house); s.map = { ...s.map, houses }; }
      Object.assign(s, rest, { undo: null }); if (free) s.free++; else if (s.phase !== 'start') gain(s, p, cost(s)[kind]); note({ type, kind, place });
      if (held) { for (const k of Object.keys(AWARDS)) if (held[k] !== s.awards[k]) s.last.push({ type: 'award', award: k, player: held[k], from: s.awards[k], value: held[k] === null ? null : tally[k](s.map, s.knights, held[k]) }); s.awards = held; }
    } else if (type === 'bank') {
      must(mine && main, 'not now'); const { give, get } = move; must(GOODS.includes(give) && GOODS.includes(get) && give !== get, 'no such swap'); const r = rate(s, p, give); must((s.hands[p][give] || 0) >= r, 'not enough goods'); lose(s, p, { [give]: r }); gain(s, p, { [get]: 1 }); tidy(s); note({ type, give, get, rate: r });
    } else if (type === 'buy') {
      must(mine && main && s.tales, 'not now'); must(left(s) > 0, 'no cards left'); must(M.canPay(s.hands[p], cost(s).karta), 'not enough goods'); lose(s, p, cost(s).karta);
      const kind = s.deck.at(-1), more = o => ({ ...o, [kind]: (o[kind] || 0) + 1 }); s.deck = s.deck.slice(0, -1); s.tales = s.tales.map((t, i) => i === p ? more(t) : t); s.bought = more(s.bought); s.gained = s.round; note({ type, kind }); if (left(s) < TALES.kronika.deck[s.players - 2] && hopeless(s)) finish(s, 'zasieg'); else tidy(s);
    } else if (type === 'play') {
      must(mine && main && s.tales, 'not now'); const { kind } = move; must(Object.hasOwn(TALES, kind) && kind !== 'kronika', 'this card is not played'); must(!s.played, 'one card a turn'); must(ready(s, p, kind), 'no such card to play now'); const what = {};
      if (kind === 'danina') { const { good } = move; must(GOODS.includes(good), 'choose a good'); must(partnersLeft(s, p), 'nobody has any goods'); what.good = good; what.from = s.hands.flatMap((h, i) => i !== p && h[good] ? [i] : []); for (const i of what.from) lose(s, i, { [good]: 1 }); if (what.from.length) gain(s, p, { [good]: what.from.length }); }
      if (kind === 'zaciag') { must(places(s, p, 'rycerz').some(x => x.id === move.place), 'that cannot stand there'); what.place = move.place; s.knights = [...s.knights, { place: move.place, team: p }]; }
      if (kind === 'drogowcy') { must(places(s, p, 'droga').length, 'no room for a path'); s.free = 2; }
      if (kind === 'wozy') { must(bundle(move.get) && sum(move.get) === 2, 'choose two goods'); what.get = { ...move.get }; gain(s, p, move.get); }
      if (kind === 'dozynki') { must(plenty(s).includes(move.cell), 'that field gives nothing'); what.cell = move.cell; what.fields = flights(s, move.cell, p); what.got = { [what.fields[0].good]: what.fields.reduce((n, x) => n + x.n, 0) }; gain(s, p, what.got); }
      s.tales = s.tales.map((t, i) => i === p ? clean({ ...t, [kind]: t[kind] - 1 }) : t); s.played = kind; note({ type, kind, ...what }); settle(s); if (left(s) < TALES.kronika.deck[s.players - 2] && hopeless(s)) finish(s, 'zasieg'); else tidy(s);
    } else if (type === 'offer') {
      must(main, 'not now'); offer(s, p, move.to, move.give, move.get); note({ type, offer: s.nextOffer - 1 });
    } else if (type === 'accept') {      // only an answer, too: nothing changes hands before the owner of the offer takes it
      const o = find(); must(waits(o, p), 'this offer is not for you'); must(!asks(o), 'say which goods'); must(M.canPay(s.hands[p], o.get), 'not enough goods'); answer(o, { give: { ...o.get }, get: { ...o.give }, yes: true }); note({ type, offer: o.id, from: o.from });
    } else if (type === 'refuse') {      // also takes back a yes nobody has taken yet
      const o = find(); must(o.to.includes(p) && o.answers[p] !== 'nie', 'this offer is not for you'); s.offers = s.offers.map(x => x === o ? { ...o, answers: { ...o.answers, [p]: 'nie' } } : x); tidy(s); note({ type, offer: o.id, from: o.from });
    } else if (type === 'counter') {      // only an answer: the owner of the offer may take it
      const o = find(), { give, get } = move; must(waits(o, p), 'this offer is not for you'); must(swapable(give, get), 'an answer needs different goods on both sides');
      if (asks(o)) must(fits(give, o.get) && fits(get, o.give), 'answer what was asked');
      must(M.canPay(s.hands[p], give), 'not enough goods'); answer(o, { give: { ...give }, get: { ...get } }); note({ type, offer: o.id, from: o.from });
    } else if (type === 'take') {      // the owner closes the offer with one of the answers; give and get are seen from the one who answered
      const o = find(), { from } = move; must(o.from === p, 'not your offer'); const a = Number.isInteger(from) && Object.hasOwn(o.answers, from) ? o.answers[from] : null; must(a && a !== 'nie', 'no longer possible'); must(M.canPay(s.hands[p], a.get), 'not enough goods'); must(M.canPay(s.hands[from], a.give), 'no longer possible');
      lose(s, p, a.get); gain(s, from, a.get); lose(s, from, a.give); gain(s, p, a.give); s.offers = s.offers.filter(x => x !== o); tidy(s); met(s, p, a.give); met(s, from, a.get); note({ type, offer: o.id, from, give: a.give, get: a.get });
    } else if (type === 'wish') {      // said aloud and left standing for everybody to see, on anybody's turn; both sides null: taken back. Only words: nobody checks the hand, and it does nothing by itself
      const { give = null, get = null } = move; must(s.phase !== 'start', 'not now'); must(side(give) && side(get), 'no such wish'); const now = s.wishes?.[p] ?? null, said = s.wished || Array(s.players).fill(0); must(give || get ? !now || !alike(now.give, give) || !alike(now.get, get) : now, 'nothing new');
      if (give || get) { must(said[p] < WISHES, 'too many wishes this turn'); s.wished = said.map((x, i) => i === p ? x + 1 : x); }
      s.wishes = Array.from({ length: s.players }, (_, i) => i !== p ? s.wishes?.[i] ?? null : give || get ? { give: give && { ...give }, get: get && { ...get } } : null); note({ type, give, get });
    } else if (type === 'cancel') { const o = find(); must(o.from === p, 'not your offer'); s.offers = s.offers.filter(x => x !== o); note({ type, offer: o.id });
    } else if (type === 'end') {
      must(mine && s.phase === 'main', 'not now'); s.offers = []; s.made = s.made.map(() => 0); s.wished = s.made; s.fair = false; s.phase = 'roll'; s.dice = null; s.turn = (p + 1) % s.players; note({ type }); if (s.tales) { s.bought = {}; s.played = null; s.free = 0; }
      if (s.turn === s.first) {
        s.round++; if ((s.tales || s.awards) && points(s, s.turn) >= s.target) finish(s, 'cel', s.turn); else if (s.round - s.gained > STANDSTILL) finish(s, 'zastoj');
        else if (daytime(s.round) === 'noc') { const to = thiefReach(s, 1); if (to.length) { s.thief = pick(s, to); s.last.push({ type: 'night', cell: s.thief }); } }
      }
    } else must(false, 'unknown move');
    if ((s.tales || s.awards) && !s.over && s.phase !== 'start' && points(s, s.turn) >= s.target) finish(s, 'cel', s.turn);      // a card, an award, or an award that came to this player during somebody else's turn
    return s;
  }

  // What one player may see: no dice to come, others' goods and tale cards only as a number, a stolen good only for the two it concerns,
  // goods given away after a seven only for the one who gave them.
  // The map's seed stays out too, in case the same seed was used for the dice.
  function view(s, player) {
    const { rng, ...open } = s, { seed, ...map } = s.map; if (s.tales) Object.assign(open, { deck: left(s), cards: s.tales.map(sum), tales: s.tales.map((t, i) => i === player ? t : null), bought: s.turn === player ? s.bought : null });
    return { ...open, map: views.get(s.map) || (views.set(s.map, map), map), me: player, counts: s.hands.map(sum), hands: s.hands.map((h, i) => i === player ? h : null), last: s.last.map(e => e.type === 'thief' && e.player !== player && e.from !== player ? { ...e, good: null } : e.type === 'buy' && e.player !== player ? { ...e, kind: null } : e.type === 'discard' && e.player !== player ? { ...e, give: null } : e) };
  }
  const views = new WeakMap();
  root.OstojaRules = { create, legal, apply, view, on, acting, cost, prices, asks, outlook, waiting, everyone, undoable, target, daytime, places, thiefReach, victims, board, count, partners, cellKey, points, rate, longest, awards, tally, ready, due, stats, TALES, AWARDS, TARGETS, HAND, OFFERS, ANY, SWAPS, WISHES, CLOCKS, STANDSTILL };
})(globalThis);
