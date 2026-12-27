// The whole game as data: state + move -> new state. No screen code; the phone, the bots and the server all use it.
// Needs src/map.js and src/ui/moves.js. A state is plain JSON and is never changed, only replaced.
(root => {
  const M = root.OstojaMoves, STEP = root.OstojaMap.STEP, GOODS = M.GOODS, HAND = 7, OFFERS = 10, TWICE = 2, FLOOD = 30, ANY = 7, WAYS = 3, SWAPS = 1, WISHES = 5, CLOCKS = [0, 45, 60, 90, 120], STANDSTILL = 30;      // goods a seven lets a player keep whole; offers one player may make in one turn (only the newest stays open, and beside it the question "what are you looking for?"), see limit(), and how often the same one, see again(); the most in "for so many of anything"; how many ways to pay one offer may name; goods one may swap on the market day; wishes one player may say in one turn; seconds a turn may last, 0 = no clock; rounds without any point before the game is called off
  // Points to win, [players 2 to 9]; the same with and without tale cards and awards. Measured with tools/simulate.mjs. null = too crowded, not allowed: nine on the medium map often have no room for a third village (tools/simulate.mjs --players 9 --target 14 --size srednia ends without a winner in one game of ten).
  const TARGETS = { srednia: [9, 8, 7, 7, 7, 7, 7, null], duza: [10, 9, 8, 8, 8, 8, 8, 8], ogromna: [11, 10, 9, 9, 9, 9, 9, 9] };
  // more: the slider of a new game, -10 to 10, 0 = as measured. To the right up to twice as many: with up to 2.4 times as many the bots still got there in every one of 1200 games, without cards and awards too, in about half as many rounds again (tools/simulate.mjs --target); to the left down to six tenths.
  // set: { scoring, values, tales, awards } of the game. With own values the number grows or shrinks as much as what a winner usually has at the end, so that a game stays about as long.
  // haul: those points. Measured, large map, 4 players: the more a town gives beside a village, the more of about five houses become towns; an award takes goods from the houses, so its points hardly change anything; the dearer the Kronika, the more of them are bought.
  const haul = (w, { tales, awards }) => { const step = w.miasto - w.wies, x = step / w.wies; return w.wies * (5.3 - .45 * Math.min(x, 2)) + step * Math.min(1.65 * x, 3.6) + (awards === false ? 0 : .9 * w.wies + .2 * w.droga + .1 * w.porty) + (tales === false ? 0 : .6 * w.kronika); };
  function target(size, players, more = 0, set = {}) {
    const n = TARGETS[size]?.[players - 2]; if (!n) return null; const w = worths(set.scoring ?? 'zwykle', set.values) || WORTH;
    return Math.max(2 * w.wies + 1, Math.round(n * (haul(w, set) / haul(WORTH, set)) * (1 + more * (more > 0 ? .1 : .04))));      // two villages stand before the first turn
  }
  // Tale cards: how many of each kind are in the deck, [players 2 to 9].
  const TALES = {
    danina: { deck: [2, 3, 3, 4, 4, 5, 5, 6] },
    zaciag: { deck: [4, 5, 6, 7, 8, 9, 10, 11] },
    drogowcy: { deck: [3, 3, 4, 5, 6, 7, 8, 9] },
    wozy: { deck: [3, 3, 4, 5, 6, 7, 8, 9] },
    jarmark: { deck: [2, 2, 3, 3, 4, 4, 5, 5] },
    dozynki: { deck: [3, 3, 4, 5, 6, 7, 8, 9] },
    kronika: { deck: [2, 3, 3, 4, 4, 5, 5, 6] },
  };
  const AWARDS = { droga: { least: 5 }, rycerze: { least: 3 }, porty: { least: 2 } };
  const must = (ok, why) => { if (!ok) throw new Error('Illegal move: ' + why); }, cellKey = c => `${c.q},${c.r}`, sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0), clean = o => Object.fromEntries(Object.entries(o).filter(x => x[1]));
  const on = (s, k) => s.on?.[k] ?? true;      // is this part of the game played? `on` holds the switches of a game (thief, knights, market); a game from before them has everything
  const daytime = round => ['dzien', 'dzien', 'zachod', 'noc'][(round - 1) % 4];
  const acting = s => s.phase === 'main' || !!s.early && s.phase === 'roll';      // may the player on turn build, trade and play cards now? Before the roll only in a game with `early`
  // What things cost in this game; a game from before the choice has the old costs. prices: the table for a set of costs by its name, or for own ones (1 to 7 goods a thing), null when they are not right.
  const cost = s => s.cost || M.COST, PRICED = ['droga', 'wies', 'miasto', 'karta'];
  const prices = (name, own) => name === 'wlasne' ? own && typeof own === 'object' && Object.keys(own).length === PRICED.length && PRICED.every(k => Object.hasOwn(own, k) && bundle(own[k]) && sum(own[k]) <= 7) ? { ...M.COST, ...Object.fromEntries(PRICED.map(k => [k, { ...own[k] }])) } : null : Object.hasOwn(M.COSTS, name) ? M.COSTS[name] : null;
  // How many points each thing gives in this game: the two buildings, the three awards, the Kronika card. A game from before the choice (0.5.0 and older) keeps its town of 3 points.
  // worths: the table for the usual values by their name, or for own ones, null when they are not right: whole numbers up to MOST, a village at least 1, a town no less than a village.
  const WORTH = { ...M.POINTS, droga: 2, rycerze: 2, porty: 2, kronika: 1 }, BEFORE = { ...WORTH, miasto: 3 }, MOST = 5, worth = s => s.worth || BEFORE, VALUED = ['wies', 'miasto', 'droga', 'porty', 'kronika'];
  const worths = (name, own) => name === 'zwykle' ? WORTH : name === 'wlasne' && own && typeof own === 'object' && Object.keys(own).length === VALUED.length && VALUED.every(k => Object.hasOwn(own, k) && Number.isInteger(own[k]) && own[k] >= 0 && own[k] <= MOST) && own.wies >= 1 && own.miasto >= own.wies ? { ...WORTH, ...own } : null;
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
  function victims(s, cell, player) { const b = board(s.map); return [...new Set(b.around.get(cell).map(k => b.house.get(k)?.team))].filter(t => t !== undefined && t !== player && !absent(s, t) && count(s, t) > 0); }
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
    return worth(s).miasto * (own + free.size - joined);
  }

  // --- Tale cards and awards. A state has `deck` and `tales` only with the first option, `awards` only with the second.
  const left = s => typeof s.deck === 'number' ? s.deck : s.deck.length, cards = (s, p) => s.tales[p] ? sum(s.tales[p]) : s.cards[p];      // work on a state and on a view
  const ready = (s, p, kind) => kind !== 'kronika' && s.turn === p && !s.played && (s.tales[p]?.[kind] || 0) > (s.bought?.[kind] || 0);      // may this card be played now?
  const awardPoints = (s, p) => s.awards ? Object.keys(AWARDS).reduce((n, k) => n + (s.awards[k] === p ? worth(s)[k] : 0), 0) : 0;
  const points = (s, p) => M.points(s.map, p, worth(s)) + awardPoints(s, p) + (s.tales?.[p]?.kronika || 0) * worth(s).kronika;      // on a view the others' Kronika is not in it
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
  const hope = (s, p) => outlook(s, p) + (s.awards ? Object.keys(AWARDS).reduce((n, k) => n + (k === 'rycerze' && !on(s, 'knights') ? 0 : worth(s)[k]), 0) : 0) + (s.tales ? worth(s).kronika * Math.min(TALES.kronika.deck[s.players - 2], cards(s, p) + left(s)) : 0);
  const hopeless = (s, out = () => false) => !Array.from({ length: s.players }, (_, i) => i).some(i => !finished(s, i) && !out(i) && hope(s, i) >= s.target);

  // --- Playing on after a win. `won` in the state: who has won so far, in order: [{ player, place, points }]; missing until somebody has won and the others play on. Whoever is in it only watches: no turn, no harvest, no goods, no trade.
  // Their buildings stay and block, and an award they hold stays theirs until somebody beats it. Their points are those they won with.
  const watching = (s, p) => !!s.won?.some(w => w.player === p);
  const removed = (s, p) => !!s.removed?.includes(p), absent = (s, p) => !!s.absent?.includes(p);
  const finished = (s, p) => removed(s, p) || watching(s, p), inactive = (s, p) => finished(s, p) || absent(s, p);
  const paused = s => !s.over && !!s.absent?.length && (s.phase === 'start' && absent(s, s.turn) || s.hands.filter((_, p) => !inactive(s, p)).length < 2);
  const remaining = s => s.players - (s.removed?.length || 0) - (s.won?.length || 0);

  function create({ map, players, target: goal, tradeRule = 'tura', seed = 1, first = 0, tales = false, awards = false, thief = false, knights = false, market: fair = true, toll = true, early = false, costs = 'klasyczne', own = null, scoring = 'zwykle', values = null, clock = 0, loose = false, visible = false, even = false }) {      // even: whoever reaches the points does not end the game at once: the round is played to its end, and all who have the points then share the win; first: who starts; the first seat wins a little more often, so the app draws it. thief, knights: paused parts of the game, off unless asked for; market: the market day after a seven; early: cards, trade and building before the roll too; costs: a set of M.COSTS, or 'wlasne' with the table in `own`; scoring: 'zwykle' or 'wlasne' with the points of each thing in `values`; clock: one of CLOCKS. The rules know no time: whoever runs the game (src/room.js, the app) keeps it; loose: only one person plays, the others are bots, so offers are not counted; visible: everybody sees what two players swap (what goes to the bank nobody ever sees)
    if (!(players >= 2 && players <= 9)) throw new Error('2 to 9 players');
    if (!['tura', 'wszyscy'].includes(tradeRule)) throw new Error('Unknown trade rule');
    if (!CLOCKS.includes(clock)) throw new Error('Unknown clock'); const table = prices(costs, own); if (!table) throw new Error('Unknown costs'); const gives = worths(scoring, values); if (!gives) throw new Error('Unknown points');
    const points = goal ?? target(map.size, players, 0, { scoring, values, tales, awards }); if (!(points > 0)) throw new Error('No target for this map and number of players');
    const s = { v: 1, map: { ...map, roads: [], houses: [] }, players, target: points, tradeRule, rng: Math.imul(seed, 7919) + 101 | 0, on: { thief: !!thief, knights: !!knights, market: !!fair }, early: !!early, clock, loose: !!loose, visible: !!visible, ...(even ? { even: true } : {}), ...(toll === false ? { safe: true } : {}), costs, cost: table, scoring, worth: gives, phase: 'start', start: { step: 0, from: null }, first, turn: first, round: 1, dice: null, rolls: [], hands: Array.from({ length: players }, () => ({})), known: Array.from({ length: players }, () => ({})), knights: [], thief: null, offers: [], made: Array(players).fill(0), nextOffer: 1, stir: 0, wishes: Array(players).fill(null), wished: Array(players).fill(0), fair: false, undo: null, pending: [], gained: 1, over: null, crops: { from: 0, by: Array.from({ length: players }, () => ({})) }, score: { by: Array.from({ length: players }, () => [0]) }, last: [] };
    const bare = map.cells.filter(c => c.t === 'pust'), den = cellKey(pick(s, bare.length ? bare : map.cells)); if (thief) s.thief = den;      // drawn in any case, so the same seed gives the same dice with and without the thief
    if (tales) { s.deck = Object.entries(TALES).flatMap(([k, t]) => k === 'zaciag' && !knights ? [] : Array(t.deck[players - 2]).fill(k)); for (let i = s.deck.length - 1; i > 0; i--) { const j = Math.floor(draw(s) * (i + 1)); [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]]; } s.tales = Array.from({ length: players }, () => ({})); s.bought = {}; s.played = null; s.free = 0; }      // bought: this turn, not playable yet; free: paths of Drogowcy still to build
    if (awards) s.awards = { droga: null, rycerze: null, porty: null };
    return s;
  }
  const everyone = s => s.tradeRule === 'wszyscy' || !!s.fair;      // may everybody trade with everybody now? With 'tura' only for the rest of a turn after a market day (`fair`)
  const partners = (s, player) => inactive(s, player) ? [] : Array.from({ length: s.players }, (_, i) => i).filter(i => i !== player && !inactive(s, i) && (everyone(s) || i === s.turn || player === s.turn));
  const limit = s => s.loose ? Infinity : s.clock ? FLOOD : OFFERS, saying = s => limit(s) === OFFERS ? WISHES : limit(s);      // offers one player may make in one turn: as many as they like when no other person has to wait for it, and with a clock, which ends the turn anyway, only so few that nobody can flood the others. saying: the same for wishes
  const waits = (o, p) => o.to.includes(p) && !o.answers[p];
  // How many goods this player must still give away after a seven: half of what is above seven, rounded up (8 -> 1, 10 -> 2, 14 -> 4). Works on a state and on a view.
  const due = (s, p) => s.phase === 'discard' && s.pending.includes(p) ? Math.ceil((count(s, p) - HAND) / 2) : 0;
  // How often every sum was rolled. `rolls` holds one number a roll: player * 100 + first die * 10 + second die.
  function stats(s) { const total = s.rolls.length, sums = {}; for (let v = 2; v <= 12; v++) { const n = s.rolls.filter(x => Math.floor(x / 10) % 10 + x % 10 === v).length; sums[v] = { n, share: total ? n / total : 0 }; } return { total, sums }; }
  // Who the game waits for, first one first. Open offers never stop the player whose turn it is; they are listed so that bots answer them first. Answers that wait for their offer's owner stop nobody.
  function waiting(s) { if (s.over || paused(s)) return []; if (s.phase === 'market' || s.phase === 'discard') return [...s.pending]; const asked = s.offers.flatMap(o => o.to.filter(p => waits(o, p) && p !== s.turn)); return [...new Set([...asked, s.turn])]; }

  const partnersLeft = (s, p) => Array.from({ length: s.players }, (_, i) => i).some(i => i !== p && !inactive(s, i) && count(s, i) > 0);      // Danina needs somebody with goods
  // Everything this player may do now. Takes a state or a view. Offers, swaps on the market day and answers with other goods are listed only as 1 for 1 (to an open question: one good of a kind for what is left open,
  // for one or two of anything every possible bundle), and of all the ways to give goods away after a seven only one; apply() takes any amounts. Open questions and wishes are not listed: they are always possible; nor is taking a building back: undoable().
  function legal(s, player) {
    if (s.over || paused(s) || inactive(s, player)) return []; const hand = s.hands[player], out = [], add = (type, more) => out.push({ type, player, ...more }), have = GOODS.filter(k => hand[k] > 0), swaps = (from, to, f) => { for (const a of from) for (const b of to) if (a !== b) f(a, b); };
    if (s.phase === 'discard') { if (s.pending.includes(player)) add('discard', { give: automaticDiscard(s, player) }); return out; }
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
    if (s.made[player] < limit(s)) swaps(have, GOODS, (a, b) => again(s, player, { [a]: 1 }, { [b]: 1 }) || add('offer', { to: partners(s, player), give: { [a]: 1 }, get: { [b]: 1 } }));
    for (const o of s.offers) {
      if (o.from === player) {
        add('cancel', { offer: o.id });
        for (const [from, a] of Object.entries(o.answers)) for (const { get, choice } of answerWays(a)) {
          if (M.canPay(hand, get)) add('take', { offer: o.id, from: +from, ...choice });
        }
      }
      if (!waits(o, player)) { if (o.answers[player]?.give) add('refuse', { offer: o.id }); continue; }      // a yes can be taken back until somebody has taken it
      add('refuse', { offer: o.id });
      if (asks(o)) {
        const singles = (from, n) => from.map(k => ({ [k]: n })), spare = have.filter(k => !o.give?.[k]), n = o.get?.any, bundles = !o.get ? singles(have, 1) : !n ? ways(o.get) : n === 2 ? spare.flatMap((a, i) => spare.slice(i).map(b => a === b ? { [a]: 2 } : { [a]: 1, [b]: 1 })) : singles(spare, n);
        for (const give of bundles) if (M.canPay(hand, give)) for (const get of named(o.give) ? ways(o.give) : singles(GOODS, o.give?.any || 1)) if (swapable(give, get)) add('counter', { offer: o.id, give: { ...give }, get: { ...get } }); continue;
      }
      if (M.canPay(hand, o.get)) add('accept', { offer: o.id }); swaps(have, Object.keys(o.give), (a, b) => add('counter', { offer: o.id, give: { [a]: 1 }, get: { [b]: 1 } }));
    }
    return out;
  }

  // `known`: what everybody at the table can be sure this player holds, counted from all that happened in the open (harvests, costs, cards, and swaps where the game shows them). A good that changes hands unseen
  // (stolen, given away after a seven, swapped with the bank or between two players) is added to nobody and makes one of each kind unsure for the one who lost it. Never more than the hand, the same in every view; a game from before it has none.
  const sure = (s, p, f) => { if (s.known) s.known = s.known.map((h, i) => i === p ? clean(f(h)) : h); }, unsure = (s, p, n) => sure(s, p, h => Object.fromEntries(Object.entries(h).map(([k, x]) => [k, Math.max(0, x - n)])));
  // stir: how often goods have come or gone so far, so that everybody knows whether anything is different since a question was asked.
  const gain = (s, p, goods, seen = true) => { const more = h => { const n = { ...h }; for (const [k, x] of Object.entries(goods)) n[k] = (n[k] || 0) + x; return n; }; s.hands = s.hands.map((h, i) => i === p ? clean(more(h)) : h); if (Object.values(goods).some(Boolean)) s.stir = (s.stir || 0) + 1; if (seen) sure(s, p, h => Object.fromEntries(Object.entries(more(h)).map(([k, x]) => [k, Math.max(0, x)]))); };
  const lose = (s, p, goods, seen = true) => gain(s, p, Object.fromEntries(Object.entries(goods).map(([k, x]) => [k, -x])), seen);
  // After goods changed hands: an offer goes once its owner cannot pay it, an answer once the one who gave it cannot (that player is then asked again).
  // What the owner of an offer holds never counts for the answers, so an answer tells nothing about it.
  const tidy = s => { s.offers = s.offers.filter(o => affords(s.hands[o.from], o.give)).map(o => { const all = Object.entries(o.answers), good = all.filter(([p, a]) => a === 'nie' || affords(s.hands[p], a.give)); return good.length === all.length ? o : { ...o, answers: Object.fromEntries(good) }; }); };
  // A side of an offer: goods, or left open for the others to say: { any: n } = so many of anything, null = whatever they like, or a list of two or three ways: "one sheep or one clay". With an open side or a list nobody can just agree: an answer names the goods.
  const anything = g => !!g && typeof g === 'object' && Object.keys(g).join() === 'any' && Number.isInteger(g.any) && g.any >= 1 && g.any <= ANY, list = g => Array.isArray(g) && g.length >= 2 && g.length <= WAYS && g.every(bundle) && g.every((a, i) => !g.slice(0, i).some(b => alike(a, b))), side = g => g === null || anything(g) || list(g) || !Array.isArray(g) && bundle(g);
  const plain = g => !!g && !g.any && !Array.isArray(g), named = g => !!g && !g.any, ways = g => Array.isArray(g) ? g : [g], asks = o => !plain(o.give) || !plain(o.get), open = o => !named(o.give) || !named(o.get), silent = o => !o.give && !o.get, copy = g => Array.isArray(g) ? g.map(x => ({ ...x })) : g && { ...g };      // open: a side is left for the others to say; silent: "what are you looking for?"
  const affords = (hand, g) => named(g) ? ways(g).every(x => M.canPay(hand, x)) : sum(hand) >= (g?.any || 1), fits = (goods, g) => g === null || (g.any ? sum(goods) === g.any : ways(g).some(x => alike(goods, x)));
  const swapable = (give, get) => bundle(give) && bundle(get) && !Object.keys(give).some(k => get[k]);
  // Only a side that leaves a choice needs to be named when taking an answer.
  const answerWays = a => !a?.give ? [] : ways(a.give).flatMap(give => ways(a.get).map(get => ({
    give, get, choice: { ...(Array.isArray(a.give) ? { give } : {}), ...(Array.isArray(a.get) ? { get } : {}) },
  })));
  const met = (s, p, got) => { const w = s.wishes?.[p]; if (w && (w.get ? w.get.any || ways(w.get).some(x => GOODS.some(k => x[k] && got[k])) : true)) s.wishes = s.wishes.map((x, i) => i === p ? null : x); };      // a trade that brings what somebody wished for ends the wish
  const market = s => { s.pending = on(s, 'market') ? seats(s).filter(i => !inactive(s, i) && !(s.skipped && i === s.turn) && count(s, i) > 0) : []; if (s.pending.length) s.phase = 'market'; else opened(s); };
  const opened = s => { if (s.skipped && !paused(s)) return pass(s); s.phase = 'main'; s.fair = on(s, 'market'); };      // the free swaps are over: for the rest of this turn everybody may trade with everybody
  const alike = (a, b) => !a || !b ? !a && !b : Array.isArray(a) || Array.isArray(b) ? ways(a).length === ways(b).length && ways(a).every(x => ways(b).some(y => alike(x, y))) : [...GOODS, 'any'].every(k => (a[k] || 0) === (b[k] || 0));      // the same side of an offer or a wish
  // Taking back the last path, village or town, until its builder does anything else. `undo` in the state says which one, and what it changed. Not when it brought goods (the second village) or ended the game;
  // in the opening only until the next player begins. Words change nothing about it: a wish, a no, an offer withdrawn, and what others say; a trade does.
  const undoable = (s, p) => !s.over && s.undo?.player === p;
  // Could this hand give what the offer asks for? Where the choice is mine, anything but what I would get for it counts.
  const able = (hand, o) => { const own = plain(o.give) ? o.give : {}, n = o.get ? o.get.any : 1; return n ? GOODS.reduce((s, k) => s + (own[k] ? 0 : hand[k] || 0), 0) >= n : ways(o.get).some(x => M.canPay(hand, x)); };
  function settled(s, type, p) { const u = s.undo, quiet = ['wish', 'refuse', 'cancel']; if (u && type !== 'undo' && !(p === u.player ? quiet : p === s.turn ? [] : [...quiet, 'offer', 'accept', 'counter']).includes(type)) s.undo = null; }
  const seats = s => Array.from({ length: s.players }, (_, i) => (s.turn + i) % s.players);      // from the one whose turn it is
  const bundle = b => b && typeof b === 'object' && Object.keys(b).length > 0 && Object.entries(b).every(([k, n]) => GOODS.includes(k) && Number.isInteger(n) && n > 0 && n < 1000);
  // The end. first: who has just won, null when nobody did; those who won before (won) keep their places, the others stand behind them by their points. places: the place of every player, level ones share it.
  function finish(s, reason, first = null) {
    const all = Array.from({ length: s.players }, (_, p) => s.won?.find(w => w.player === p)?.points ?? points(s, p));
    const top = Math.max(...all.filter((_, p) => !removed(s, p))), done = s.won || (first || []).map(player => ({ player, place: 1 }));
    const rest = all.filter((_, p) => !removed(s, p) && !done.some(w => w.player === p));
    const places = all.map((x, p) => removed(s, p) ? s.players : done.find(w => w.player === p)?.place ?? 1 + done.length + rest.filter(y => y > x).length);
    const best = done.length ? done.filter(w => w.place === 1).map(w => w.player) : all.flatMap((x, p) => x === top && !removed(s, p) ? [p] : []);
    s.over = { reason, points: all, winner: best.length === 1 ? best[0] : null, draw: best.length > 1, best, places, ...(s.tales ? { kronika: s.tales.map(t => t.kronika || 0) } : {}) }; s.offers = []; s.undo = null; s.last.push({ type: 'over', reason });
  }
  // These players are done and watch from now on: what they hold goes back.
  function rests(s, list) { const place = 1 + (s.won?.length || 0), out = p => list.includes(p); s.won = [...s.won || [], ...list.map(player => ({ player, place, points: points(s, player) }))]; s.hands = s.hands.map((h, i) => out(i) ? {} : h); if (s.known) s.known = s.known.map((h, i) => out(i) ? {} : h); if (s.wishes) s.wishes = s.wishes.map((w, i) => out(i) ? null : w); s.offers = []; s.undo = null; }
  // These players have reached the points. The first time that is the end (proceed() may lead on from there); when the others already play on, the next place is theirs, until only one is left.
  function reach(s, list) {
    if (!s.won) return finish(s, 'cel', list); rests(s, list); if (remaining(s) < 2) return finish(s, 'cel');
    for (const player of list) s.last.push({ type: 'won', player, place: s.won.at(-1).place }); if (watching(s, s.turn) && !paused(s)) pass(s);
  }
  const crown = s => { while (!s.even && (s.tales || s.awards) && !s.over && !paused(s) && s.phase !== 'start' && !s.skipped && !inactive(s, s.turn) && points(s, s.turn) >= s.target) reach(s, [s.turn]); };      // a card, an award, or an award that came to this player during somebody else's turn
  function pass(s) {      // the turn goes to the next one who still plays
    let round = false; do { s.turn = (s.turn + 1) % s.players; round ||= s.turn === s.first; } while (inactive(s, s.turn));
    s.offers = []; s.pending = []; s.made = s.made.map(() => 0); s.wished = s.made; delete s.same; delete s.skipped; s.fair = false; s.phase = 'roll'; s.dice = null; if (s.tales) { s.bought = {}; s.played = null; s.free = 0; } if (!round) return;
    s.round++; const list = s.even ? Array.from({ length: s.players }, (_, p) => p).filter(p => !inactive(s, p) && points(s, p) >= s.target) : []; if (list.length) return reach(s, list); crown(s); if (s.over) return;
    if (s.round - s.gained > STANDSTILL) finish(s, 'zastoj'); else if (daytime(s.round) === 'noc') { const to = thiefReach(s, 1); if (to.length) { s.thief = pick(s, to); s.last.push({ type: 'night', cell: s.thief }); } }
  }
  function nextOpening(s) {
    const n = s.players;
    for (let step = s.start.step + 1; step < 2 * n; step++) {
      const turn = (s.first + (step < n ? step : 2 * n - 1 - step)) % n;
      if (!finished(s, turn)) { s.start = { step, from: null }; s.turn = turn; return; }
    }
    s.start = null; s.phase = 'roll'; s.turn = s.first;
    if (!paused(s)) while (inactive(s, s.turn)) s.turn = (s.turn + 1) % n;
  }

  const sidePhase = s => s.phase === 'discard' || s.phase === 'market';
  function finishSide(s, p) {
    s.pending = s.pending.filter(i => i !== p);
    if (!s.pending.length && !paused(s)) {
      if (s.phase === 'discard') market(s);
      else opened(s);
    }
  }

  function skipTurn(state, p) {
    must(!state.over && !paused(state) && !state.skipped && state.turn === p && !inactive(state, p), 'not now');
    const s = { ...state, undo: null, last: [{ type: 'skip', player: p }] };
    if (s.phase === 'start') nextOpening(s);
    else if (sidePhase(s)) {
      s.skipped = true;
      settleDiscard(s, p);
      finishSide(s, p);
    } else pass(s);
    crown(s); scored(s); return s;
  }

  // Choices pending when a phone leaves are resolved before its seat is suspended.
  function automaticDiscard(s, player) {
    const rest = { ...s.hands[player] }, give = {}; for (let n = due(s, player); n > 0; n--) { const k = GOODS.reduce((a, b) => (rest[b] || 0) > (rest[a] || 0) ? b : a); rest[k]--; give[k] = (give[k] || 0) + 1; }
    return give;
  }
  function settleDiscard(s, p) {
    if (s.phase !== 'discard' || !s.pending.includes(p)) return;
    const give = automaticDiscard(s, p); lose(s, p, give, false); unsure(s, p, sum(give));
  }
  function clearOffers(s, p) {
    s.offers = s.offers.filter(o => o.from !== p).map(o => {
      if (!o.to.includes(p)) return o;
      const { [p]: _, ...answers } = o.answers;
      return { ...o, to: o.to.filter(i => i !== p), answers };
    }).filter(o => o.to.length);
    if (s.wishes) s.wishes = s.wishes.map((w, i) => i === p ? null : w);
  }
  function advanceVacant(s, p) {
    if (s.over) return;
    if (sidePhase(s)) { if (inactive(s, s.turn)) s.skipped = true; finishSide(s, p); }
    else if (!paused(s) && s.phase !== 'start' && (inactive(s, s.turn) || s.skipped)) pass(s);
  }

  // A voluntarily away seat keeps its cards and pieces. It can play again on return.
  function setAbsent(state, p, away) {
    must(!state.over && !removed(state, p) && Number.isInteger(p) && p >= 0 && p < state.players, 'not now');
    if (absent(state, p) === away) return state;
    const s = { ...state, last: [] };
    if (away) {
      settleDiscard(s, p);
      s.absent = [...s.absent || [], p];
      if (s.undo?.player === p) s.undo = null;
      clearOffers(s, p);
    } else {
      s.absent = s.absent.filter(i => i !== p);
      if (!s.absent.length) delete s.absent;
    }
    advanceVacant(s, away ? p : null);
    crown(s); scored(s); return s;
  }

  // Keep the seat index and its pieces, but take the player out of turns, offers and rankings.
  function removePlayer(state, p) {
    must(!state.over && Number.isInteger(p) && p >= 0 && p < state.players && !finished(state, p), 'not now');
    const clear = (rows, value) => rows?.map((row, i) => i === p ? value : row);
    const s = { ...state, removed: [...state.removed || [], p], last: [{ type: 'removed', player: p }], undo: null };
    s.hands = clear(s.hands, {}); if (s.known) s.known = clear(s.known, {}); if (s.tales) s.tales = clear(s.tales, {});
    if (s.absent) { s.absent = s.absent.filter(i => i !== p); if (!s.absent.length) delete s.absent; }
    clearOffers(s, p);
    if (remaining(s) < 2) { s.pending = []; delete s.skipped; finish(s, 'koniec'); }
    else if (s.turn === p && s.phase === 'start') nextOpening(s);
    else advanceVacant(s, p);
    crown(s); scored(s); return s;
  }

  // May the others play on after this end? Asked once a game: somebody has won, at least two are left, and one of them can still get there.
  const goesOn = s => s.over?.reason === 'cel' && !s.won && remaining(s) - s.over.best.length > 1 && !hopeless(s, p => s.over.best.includes(p));
  function proceed(state) {      // they do: the winner keeps the first place and watches
    must(goesOn(state), 'the game is over'); const s = { ...state, over: null, last: [{ type: 'on' }] }; rests(s, state.over.best); if (inactive(s, s.turn) && !paused(s)) pass(s); crown(s); return s;
  }
  const stop = state => { must(!state.over && state.won, 'not now'); const s = { ...state, last: [...state.last] }; finish(s, 'koniec'); return s; };      // the others have had enough
  // While it is not decided yet whether the others play on, nobody's points are shown but the winner's: open in `over`, see view().
  const hold = s => ({ ...s, over: { ...s.over, open: true } }), close = s => { const { open, ...over } = s.over; return { ...s, over }; };
  const shut = ({ kronika, places, ...o }) => ({ ...o, points: o.points.map((x, p) => o.best.includes(p) ? x : null) });
  // Which field gave which good to which house, for the cards that fly over the screen; only in games with a new option, so old games keep their events.
  const flights = (s, cell, only = null) => { const b = board(s.map), c = b.cell.get(cell); return b.around.get(cell).flatMap(k => { const h = b.house.get(k); return h && !inactive(s, h.team) && (only === null || h.team === only) ? [{ cell, place: k, player: h.team, good: c.t, n: h.kind === 'miasto' ? 2 : 1 }] : []; }); };
  const paid = (s, cells, only) => s.tales || s.awards ? { fields: cells.filter(c => c.t !== 'pust').flatMap(c => flights(s, cellKey(c), only)) } : {};
  function yields(s, roll) {      // what a roll of this number gives everybody, in a state or a view; the field with the thief gives nothing
    const b = board(s.map), got = M.harvest(s.map, roll, s.players, b.g), f = b.cell.get(s.thief);
    if (f && f.n === roll && f.t !== 'pust') for (const k of b.around.get(s.thief)) { const h = b.house.get(k); if (h) got[h.team][f.t] -= h.kind === 'miasto' ? 2 : 1; }
    return got.map((goods, p) => removed(s, p) || absent(s, p) ? {} : goods);
  }
  function harvest(s, roll) {
    const got = yields(s, roll), f = board(s.map).cell.get(s.thief);
    got.forEach((x, p) => { if (inactive(s, p)) got[p] = {}; else gain(s, p, x); }); s.last.push({ type: 'harvest', got: got.map(clean), ...paid(s, s.map.cells.filter(c => c.n === roll && c !== f)) });
    for (const c of s.map.cells) if (c.n === roll && c !== f && c.t !== 'pust') { const all = {}; for (const x of flights(s, cellKey(c))) all[x.player] = (all[x.player] || 0) + x.n; for (const [p, g] of Object.entries(all)) crop(s, +p, cellKey(c), { n: 1, g }); }
  }
  // `crops`: what every field has given every player so far, { from, by: [{ field: { r, n, g, x, e } }] }: r = the round its first village came to stand there, n = how many rolls paid, g = goods in all, x = those of them without a roll (the second village, Dożynki), e = how many times that was.
  // from: the first roll that is counted, 0 = the whole game; a game from before there was this count begins it with its next move. In a view only one's own.
  function crop(s, p, cell, { n = 0, g = 0, x = 0, r }) { const { from, by } = s.crops, was = by[p]?.[cell] || { n: 0, g: 0, x: 0, e: 0 }; s.crops = { from, by: by.map((f, i) => i === p ? { ...f, [cell]: { ...was, ...(r ? { r } : {}), n: was.n + n, g: was.g + g, x: was.x + x, e: (was.e ?? (was.x ? 1 : 0)) + (x ? 1 : 0) } } : f) }; }
  // `score`: everybody's points at the end of every round, { by: [[after the placing, after round 1, ...]] }, for the chart of points; the last number is as it is now. A game from before it has none and gets none, as its first rounds are not known.
  // Only one's own in a view until the end, then everybody's.
  const scored = s => { if (s.score) s.score = { by: s.score.by.map((l, p) => { const i = s.phase === 'start' ? 0 : s.round - (s.over && s.turn === s.first && s.last.some(e => e.type === 'end') ? 1 : 0), n = s.over?.points?.[p] ?? s.won?.find(w => w.player === p)?.points ?? points(s, p); return [...l.slice(0, i), n]; }) }; };
  // Has this player asked "what are you looking for?" and nothing has changed hands since? Then the answers on the table still hold and there is nothing new to ask. Works on a state and on a view.
  const answered = (s, p) => s.offers.some(o => o.from === p && silent(o) && o.at === (s.stir || 0) && partners(s, p).every(q => o.to.includes(q)));
  // The same offer again and again is no use to anybody: where the number of offers is limited (people, no clock), the same one goes out twice a turn at most, whoever it is for.
  const sign = (give, get) => [give, get].map(g => ways(g).map(x => Object.entries(x || {}).filter(y => y[1]).sort().join()).sort().join('|')).join('>'), again = (s, p, give, get) => limit(s) === OFFERS && !silent({ give, get }) && (s.same?.[p]?.[sign(give, get)] || 0) >= TWICE;
  function offer(s, from, to, give, get) {      // the newest offer of a player takes the place of the one before; the question "what are you looking for?" stands beside it, so its answers stay
    must(side(give) && side(get) && !(named(give) && named(get) && !ways(give).every(a => ways(get).every(b => swapable(a, b)))), 'an offer needs different goods on both sides'); must(affords(s.hands[from], give), 'not enough goods'); must(s.made[from] < limit(s), 'too many offers this turn'); must(!again(s, from, give, get), 'the same offer again');
    must(Array.isArray(to) && to.length && new Set(to).size === to.length && to.every(p => partners(s, from).includes(p)), 'not allowed to trade with them now'); const quiet = silent({ give, get }); must(!quiet || !answered(s, from), 'nothing has changed since you asked');
    s.offers = [...s.offers.filter(o => o.from !== from || silent(o) !== quiet), { id: s.nextOffer++, from, to: [...to], give: copy(give), get: copy(get), answers: {}, ...(quiet ? { at: s.stir || 0 } : {}) }]; s.made = s.made.map((x, p) => p === from ? x + 1 : x);
    if (!quiet && limit(s) === OFFERS) { const k = sign(give, get); s.same = { ...s.same, [from]: { ...s.same?.[from], [k]: (s.same?.[from]?.[k] || 0) + 1 } }; }
  }

  function apply(state, move) {
    const s = { ...state, last: [] }, { type, player: p } = move, b = board(s.map), mine = p === s.turn, main = acting(s), note = x => s.last.push({ player: p, ...x });
    must(!s.over, 'the game is over'); must(!paused(s), 'waiting for players'); must(Number.isInteger(p) && p >= 0 && p < s.players, 'unknown player'); must(!removed(s, p), 'removed player'); must(!absent(s, p), 'away player'); must(!watching(s, p), 'you have already won'); settled(s, type, p);
    if (!s.crops) s.crops = { from: s.rolls.length + 1, by: Array.from({ length: s.players }, () => ({})) };
    const find = () => { must(main, 'not now'); const o = s.offers.find(x => x.id === move.offer); must(o, 'no such offer'); return o; }, answer = (o, a) => { must(waits(o, p), 'this offer is not for you'); s.offers = s.offers.map(x => x === o ? { ...o, answers: { ...o.answers, [p]: a } } : x); };
    if (type === 'roll') {
      must(mine && s.phase === 'roll', 'not now'); s.offers = []; const d = [1 + Math.floor(draw(s) * 6), 1 + Math.floor(draw(s) * 6)]; s.dice = d; s.rolls = [...s.rolls, p * 100 + d[0] * 10 + d[1]]; note({ type, dice: d }); harvest(s, d[0] + d[1]);
      if (d[0] + d[1] !== 7) s.phase = d[0] === d[1] && on(s, 'thief') ? 'thief' : 'main';
      else { const full = s.safe ? [] : seats(s).filter(i => !inactive(s, i) && count(s, i) > HAND);      // safe: nobody loses anything on a seven (426)
        if (full.length) { s.phase = 'discard'; s.pending = full; } else market(s); }
    } else if (type === 'discard') {
      must(s.phase === 'discard' && s.pending.includes(p), 'not now'); const { give } = move, n = due(s, p); must(bundle(give) && sum(give) === n, `give away exactly ${n}`); must(M.canPay(s.hands[p], give), 'not enough goods'); lose(s, p, give, false); unsure(s, p, n);
      note({ type, n, give: { ...give } }); finishSide(s, p);
    } else if (type === 'market') {
      must(s.phase === 'market' && s.pending.includes(p), 'not now'); const { give, get } = move;
      if (give || get) { must(swapable(give, get) && sum(give) === sum(get) && sum(give) <= SWAPS, `swap ${SWAPS} good for another`); must(M.canPay(s.hands[p], give), 'not enough goods'); lose(s, p, give, false); gain(s, p, get, false); }
      unsure(s, p, SWAPS); s.stir = (state.stir || 0) + 1;      // the same whether something was swapped or not: nobody else is to know
      note({ type, give: give ? { ...give } : null, get: get ? { ...get } : null }); finishSide(s, p);
    } else if (type === 'thief') {
      must(mine && s.phase === 'thief', 'not now'); const { cell, from = null } = move, cells = thiefReach(s);
      if (cells.length) { must(cells.includes(cell), 'the thief cannot go there'); const v = victims(s, cell, p); must(v.length ? v.includes(from) : from === null, 'choose a neighbour of that field'); } else must(cell === s.thief && from === null, 'the thief cannot move');
      s.thief = cell; let good = null; if (from !== null) { good = pick(s, GOODS.flatMap(k => Array(s.hands[from][k] || 0).fill(k))); lose(s, from, { [good]: 1 }, false); unsure(s, from, 1); gain(s, p, { [good]: 1 }, false); }
      s.phase = 'main'; note({ type, cell, from, good });
    } else if (type === 'build') {
      must(mine && (main || s.phase === 'start'), 'not now'); const { kind, place } = move, spot = (kind === 'rycerz' ? b.g.corners.get(place) : (kind === 'droga' ? b.g.edges : b.g.corners).get(place)); must(spot && ['droga', 'wies', 'miasto', 'rycerz'].includes(kind) && !(s.phase === 'start' && kind === 'rycerz'), 'nothing to build there'); must(places(s, p, kind).some(x => x.id === place), 'that cannot stand there');
      const free = main && kind === 'droga' && s.free > 0; if (free) s.free--; else if (main) { must(M.canPay(s.hands[p], cost(s)[kind]), 'not enough goods'); lose(s, p, cost(s)[kind]); }
      const { phase, turn, start, gained, awards: held } = s, { stir } = state, at = kind === 'miasto' ? s.map.houses.indexOf(b.house.get(place)) : -1; let gave = false; s.undo = null;
      if (kind === 'rycerz') s.knights = [...s.knights, { place, team: p }]; else s.map = M.build(s.map, p, kind, spot);
      if (kind === 'wies') for (const c of spot.cells) if (c.t !== 'pust' && !b.around.get(cellKey(c)).some(k => b.house.get(k)?.team === p)) crop(s, p, cellKey(c), { r: s.round });
      note({ type, kind, place, ...(free ? { free } : {}) }); settle(s);
      if (s.phase === 'start') {
        if (kind === 'wies') { s.start = { ...s.start, from: place }; if (s.start.step >= s.players) { const got = {}; for (const c of spot.cells) if (c.t !== 'pust') got[c.t] = (got[c.t] || 0) + 1; gave = sum(got) > 0; gain(s, p, got); for (const c of spot.cells) if (c.t !== 'pust') crop(s, p, cellKey(c), { g: 1, x: 1 }); s.last.push({ type: 'harvest', got: s.hands.map((_, i) => i === p ? got : {}), ...(s.tales || s.awards ? { fields: spot.cells.filter(c => c.t !== 'pust').map(c => ({ cell: cellKey(c), place, player: p, good: c.t, n: 1 })) } : {}) }); } }
        else nextOpening(s);
      } else {
        if (kind === 'wies' || kind === 'miasto') s.gained = s.round;
        if (!s.even && points(s, p) >= s.target) reach(s, [p]);
        else if (kind !== 'rycerz' && kind !== 'miasto' && hopeless(s)) finish(s, 'zasieg');
        else tidy(s);
      }
      if (!s.over && !watching(s, p) && kind !== 'rycerz' && !gave) s.undo = { player: p, kind, place, free, was: { phase, turn, start, gained, stir, ...(held ? { awards: held } : {}) }, ...(at < 0 ? {} : { village: { at, house: state.map.houses[at] } }) };
    } else if (type === 'undo') {
      must(undoable(s, p), 'nothing to take back'); const { kind, place, free, was, village } = s.undo, { awards: held, stir, ...rest } = was;
      if (kind === 'droga') s.map = { ...s.map, roads: s.map.roads.filter(r => M.edgeId(r, r.e) !== place) };
      else { const houses = s.map.houses.filter(h => M.cornerId(h, h.c) !== place); if (village) houses.splice(village.at, 0, village.house); s.map = { ...s.map, houses }; }
      if (kind === 'wies') { const now = board(s.map); s.crops = { ...s.crops, by: s.crops.by.map((f, i) => i === p ? Object.fromEntries(Object.entries(f || {}).filter(([k]) => now.around.get(k).some(x => now.house.get(x)?.team === p))) : f) }; }
      Object.assign(s, rest, { undo: null }); if (free) s.free++; else if (s.phase !== 'start') gain(s, p, cost(s)[kind]); s.stir = stir; note({ type, kind, place });
      if (held) { for (const k of Object.keys(AWARDS)) if (held[k] !== s.awards[k]) s.last.push({ type: 'award', award: k, player: held[k], from: s.awards[k], value: held[k] === null ? null : tally[k](s.map, s.knights, held[k]) }); s.awards = held; }
    } else if (type === 'bank') {
      must(mine && main, 'not now'); const { give, get } = move; must(GOODS.includes(give) && GOODS.includes(get) && give !== get, 'no such swap'); const r = rate(s, p, give); must((s.hands[p][give] || 0) >= r, 'not enough goods'); lose(s, p, { [give]: r }, false); unsure(s, p, r); gain(s, p, { [get]: 1 }, false); tidy(s); note({ type, give, get, rate: r });
    } else if (type === 'buy') {
      must(mine && main && s.tales, 'not now'); must(left(s) > 0, 'no cards left'); must(M.canPay(s.hands[p], cost(s).karta), 'not enough goods'); lose(s, p, cost(s).karta);
      const kind = s.deck.at(-1), more = o => ({ ...o, [kind]: (o[kind] || 0) + 1 }); s.deck = s.deck.slice(0, -1); s.tales = s.tales.map((t, i) => i === p ? more(t) : t); s.bought = more(s.bought); s.gained = s.round; note({ type, kind }); if (left(s) < TALES.kronika.deck[s.players - 2] && hopeless(s)) finish(s, 'zasieg'); else tidy(s);
    } else if (type === 'play') {
      must(mine && main && s.tales, 'not now'); const { kind } = move; must(Object.hasOwn(TALES, kind) && kind !== 'kronika', 'this card is not played'); must(!s.played, 'one card a turn'); must(ready(s, p, kind), 'no such card to play now'); const what = {};
      if (kind === 'danina') { const { good } = move; must(GOODS.includes(good), 'choose a good'); must(partnersLeft(s, p), 'nobody has any goods'); what.good = good; what.from = s.hands.flatMap((h, i) => i !== p && !inactive(s, i) && h[good] ? [i] : []); for (const i of what.from) lose(s, i, { [good]: 1 }); if (what.from.length) gain(s, p, { [good]: what.from.length }); }
      if (kind === 'zaciag') { must(places(s, p, 'rycerz').some(x => x.id === move.place), 'that cannot stand there'); what.place = move.place; s.knights = [...s.knights, { place: move.place, team: p }]; }
      if (kind === 'drogowcy') { must(places(s, p, 'droga').length, 'no room for a path'); s.free = 2; }
      if (kind === 'wozy') { must(bundle(move.get) && sum(move.get) === 2, 'choose two goods'); what.get = { ...move.get }; gain(s, p, move.get); }
      if (kind === 'dozynki') { must(plenty(s).includes(move.cell), 'that field gives nothing'); what.cell = move.cell; what.fields = flights(s, move.cell, p); what.got = { [what.fields[0].good]: what.fields.reduce((n, x) => n + x.n, 0) }; gain(s, p, what.got); { const g = sum(what.got); crop(s, p, move.cell, { g, x: g }); } }
      s.tales = s.tales.map((t, i) => i === p ? clean({ ...t, [kind]: t[kind] - 1 }) : t); s.played = kind; note({ type, kind, ...what }); settle(s); if (left(s) < TALES.kronika.deck[s.players - 2] && hopeless(s)) finish(s, 'zasieg'); else tidy(s);
    } else if (type === 'offer') {
      must(main, 'not now'); offer(s, p, move.to, move.give, move.get); note({ type, offer: s.nextOffer - 1 });
    } else if (type === 'accept') {      // only an answer, too: nothing changes hands before the owner of the offer takes it
      const o = find(); must(waits(o, p), 'this offer is not for you'); must(!asks(o), 'say which goods'); must(M.canPay(s.hands[p], o.get), 'not enough goods'); answer(o, { give: { ...o.get }, get: { ...o.give }, yes: true }); note({ type, offer: o.id, from: o.from });
    } else if (type === 'refuse') {      // also takes back a yes nobody has taken yet
      const o = find(); must(o.to.includes(p) && o.answers[p] !== 'nie', 'this offer is not for you'); s.offers = s.offers.map(x => x === o ? { ...o, answers: { ...o.answers, [p]: 'nie' } } : x); tidy(s); note({ type, offer: o.id, from: o.from });
    } else if (type === 'counter') {      // only an answer: the owner of the offer may take it
      const o = find(), { give, get } = move; must(waits(o, p), 'this offer is not for you');
      must((list(give) || bundle(give)) && (list(get) || bundle(get)) && ways(give).every(a => ways(get).every(b => swapable(a, b))), 'an answer needs different goods on both sides');
      const fit = ways(give).every(x => fits(x, o.get)) && ways(get).every(x => fits(x, o.give)); if (open(o)) must(fit, 'answer what was asked');
      must(affords(s.hands[p], give), 'not enough goods'); answer(o, { give: copy(give), get: copy(get), ...(fit && asks(o) && !open(o) ? { yes: true } : {}) }); note({ type, offer: o.id, from: o.from });
    } else if (type === 'take') {      // the owner closes the offer with one of the answers; give and get are seen from the one who answered
      const o = find(), { from } = move; must(o.from === p, 'not your offer');
      const answer = Number.isInteger(from) && Object.hasOwn(o.answers, from) ? o.answers[from] : null; must(answer && answer !== 'nie', 'no longer possible');
      const matches = (side, given) => given === undefined ? !side : !!side && bundle(given) && alike(side, given);
      const a = answerWays(answer).find(({ choice }) => matches(choice.give, move.give) && matches(choice.get, move.get));
      must(a, 'say which goods'); must(M.canPay(s.hands[p], a.get), 'not enough goods'); must(M.canPay(s.hands[from], a.give), 'no longer possible');
      const open_ = !!s.visible; lose(s, p, a.get, open_); lose(s, from, a.give, open_); if (!open_) { unsure(s, p, sum(a.get)); unsure(s, from, sum(a.give)); } gain(s, from, a.get, open_); gain(s, p, a.give, open_); s.offers = s.offers.filter(x => x !== o && !(silent(x) && (x.from === p || x.from === from))); tidy(s); met(s, p, a.give);      // whoever has traded may ask anew what everybody is looking for
      met(s, from, a.get); note({ type, offer: o.id, from, give: a.give, get: a.get });
    } else if (type === 'wish') {      // said aloud and left standing for everybody to see, on anybody's turn; both sides null: taken back. Only words: nobody checks the hand, and it does nothing by itself
      const { give = null, get = null } = move; must(s.phase !== 'start', 'not now'); must(side(give) && side(get), 'no such wish'); const now = s.wishes?.[p] ?? null, said = s.wished || Array(s.players).fill(0); must(give || get ? !now || !alike(now.give, give) || !alike(now.get, get) : now, 'nothing new');
      if (give || get) { must(said[p] < saying(s), 'too many wishes this turn'); s.wished = said.map((x, i) => i === p ? x + 1 : x); }
      s.wishes = Array.from({ length: s.players }, (_, i) => i !== p ? s.wishes?.[i] ?? null : give || get ? { give: copy(give), get: copy(get) } : null); note({ type, give, get });
    } else if (type === 'cancel') { const o = find(); must(o.from === p, 'not your offer'); s.offers = s.offers.filter(x => x !== o); note({ type, offer: o.id });
    } else if (type === 'end') {
      must(mine && s.phase === 'main', 'not now'); note({ type }); pass(s);
    } else must(false, 'unknown move');
    crown(s); scored(s); return s;
  }

  // One event as this player may hear of it (null: not at all; player -1: somebody who looks on). What goes to the bank, in a harbour or on a market day, is seen only by the one who does it; what two players swap only by
  // these two, unless the game shows it to everybody (visible): the others hear that they have swapped, not what. Works on a state and on a view, and twice in a row it changes nothing.
  function heard(s, e, p) {
    if (e.player === p) return e; const t = e.type;
    if (t === 'bank') return null; if (t === 'market' || t === 'take' && !s.visible && e.from !== p) return { ...e, give: null, get: null };
    return t === 'thief' && e.from !== p ? { ...e, good: null } : t === 'buy' ? { ...e, kind: null } : t === 'discard' ? { ...e, give: null } : e;
  }
  // The offers somebody may see: their own and those made to them; what others have answered is for the owner alone, who said no may be known. All of it where the game shows the trades.
  const offered = (s, p) => s.visible ? s.offers : s.offers.filter(o => o.from === p || o.to.includes(p)).map(o => o.from === p ? o : { ...o, answers: Object.fromEntries(Object.entries(o.answers).map(([q, a]) => [q, +q === p || a === 'nie' ? a : {}])) });
  // What one player may see: no dice to come, others' goods and tale cards only as a number, a stolen good only for the two it concerns,
  // goods given away after a seven only for the one who gave them, swaps and offers as heard() and offered() say.
  // A spectator also sees the current player's hand while the game continues.
  // The map's seed stays out too, in case the same seed was used for the dice.
  function view(s, player) {
    if (s.over?.open) s = { ...s, over: shut(s.over) };
    const watchTurn = !s.over && !inactive(s, s.turn) && watching(s, player), canSeeHand = i => i === player || watchTurn && i === s.turn;
    const { rng, ...open } = s, { seed, ...map } = s.map; if (s.tales) Object.assign(open, { deck: left(s), cards: s.tales.map(sum), tales: s.tales.map((t, i) => canSeeHand(i) ? t : null), bought: s.turn === player ? s.bought : null }); if (s.crops) open.crops = { ...s.crops, by: s.crops.by.map((f, i) => i === player ? f : null) };
    if (s.score && (!s.over || s.over.open)) open.score = { by: s.score.by.map((l, i) => i === player ? l : null) };
    return { ...open, map: views.get(s.map) || (views.set(s.map, map), map), me: player, counts: s.hands.map(sum), hands: s.hands.map((h, i) => canSeeHand(i) ? h : null), offers: offered(s, player), ...(s.same ? { same: { [player]: s.same[player] } } : {}), last: s.last.map(e => heard(s, e, player)).filter(Boolean) };
  }
  const views = new WeakMap();
  root.OstojaRules = { create, legal, apply, view, yields, heard, on, acting, cost, prices, worth, worths, asks, able, open, ways, answerWays, named, silent, answered, limit, again, saying, outlook, waiting, everyone, undoable, target, daytime, places, thiefReach, victims, board, count, partners, cellKey, points, rate, longest, awards, tally, ready, due, stats, watching, removed, absent, paused, setAbsent, removePlayer, skipTurn, goesOn, proceed, stop, hold, close, TALES, AWARDS, TARGETS, WORTH, MOST, HAND, OFFERS, ANY, WAYS, SWAPS, WISHES, CLOCKS, STANDSTILL };
})(globalThis);
