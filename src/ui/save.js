// Live saving (App review 3, point 30): a game against bots, or of several people on one phone, is written down after every move and comes back after the app was closed.
// Several games may wait at once (play review of 0.2.0, point 155): each lies in a place of its own (KEYS), and what is in the places is the list. The first place is the one where 0.2.0 kept its single game, so that game is simply in the list.
// Here only the writing and a strict reading; app.js says when. An online game is not saved here: the server holds it.
// The whole state is kept, the island with it, so it comes back the same even when an update makes new islands differently.
(root => {
  const KEY = 'ostoja.game', KEYS = [KEY, ...[1, 2, 3, 4, 5].map(i => `${KEY}.${i}`)], VERSION = 1, LEVELS = 5;      // raise VERSION when the shape of the state or the rules change so that an older game cannot go on
  // LEVELS: how many levels the bots have. A game or a setup written down when there were three has no such mark (lv): easy, normal, hard are then 1, 2, 3 of today.
  const seat = p => Number.isInteger(p?.bot) ? { ...p, bot: p.bot + 1 } : p;
  const PHASES = ['start', 'roll', 'discard', 'market', 'thief', 'main'], LAND = ['las', 'gory', 'glina', 'zboze', 'owce', 'pust'];
  const need = (ok, what) => { if (!ok) throw new Error(`bad save: ${what}`); };
  // g: the game as app.js holds it (s, names, levels, people, ...); me: who had the phone
  const pack = (g, me) => JSON.stringify({ v: VERSION, lv: LEVELS, at: g.at, s: { ...g.s, last: [] }, me, names: g.names, levels: g.levels, people: g.people, hues: g.hues, waited: g.waited, asked: g.asked, shown: g.shown, setup: g.setup, log: g.log, clock: g.clock && root.OstojaRoom.clock.stop(g.clock, Date.now()) });
  // Gives back what pack() was given; throws when the text is damaged, from another version, or a game that cannot go on.
  function unpack(text) {
    const R = root.OstojaRules, M = root.OstojaMoves; let d; try { d = JSON.parse(text); } catch { throw new Error('bad save: not readable'); }      // the reader's own message could quote the text, names and all
    need(d?.v === VERSION, 'another version'); if (d.lv === undefined) { if (Array.isArray(d.levels)) d.levels = d.levels.map(l => l + 1); if (Array.isArray(d.setup?.seats)) d.setup.seats = d.setup.seats.map(seat); d.lv = LEVELS; } need(d.lv === LEVELS, 'the levels'); const { s, names, levels, people, setup } = d, n = s?.players, sits = p => Number.isInteger(p) && p >= 0 && p < n, rows = a => Array.isArray(a) && a.length === n;
    need(s?.v === 1 && !s.over && Number.isInteger(n) && n >= 2 && n <= 6 && PHASES.includes(s.phase) && sits(s.turn) && sits(s.first) && s.target > 0 && Number.isInteger(s.rng), 'the game');
    const map = s.map; need(map && [map.cells, map.ports, map.roads, map.houses, s.offers, s.rolls, s.pending, s.knights].every(Array.isArray) && map.cells.length && map.cells.every(c => Number.isInteger(c.q) && Number.isInteger(c.r) && LAND.includes(c.t) && Number.isInteger(c.n)), 'the island');
    need(rows(s.hands) && rows(s.made) && s.hands.every(h => Object.entries(h).every(([k, x]) => M.GOODS.includes(k) && Number.isInteger(x) && x >= 0)), 'the hands'); { const { rycerz, ...cost } = R.cost(s); need(R.prices('wlasne', cost), 'the costs'); }      // a game from before the choice of costs keeps the old ones
    need(rows(names) && names.every(x => typeof x === 'string' && x.length <= 100 && !/[<>"]/.test(x)) && rows(levels) && levels.every(l => [0, 1, 2, 3, 4].includes(l)), 'the players');
    need(Array.isArray(people) && people.length && people.every(sits) && new Set(people).size === people.length && rows(setup?.seats), 'the players');
    need(d.hues == null || rows(d.hues) && d.hues.every(root.OstojaRoom.isHue) && new Set(d.hues).size === n, 'the colours');      // a game of 0.2.0 has none
    const time = x => x === null || Number.isFinite(x) && x >= 0, c = d.clock; need(c == null || typeof c.key === 'string' && c.from === null && time(c.left) && c.kept && typeof c.kept === 'object' && Object.values(c.kept).every(time) && R.CLOCKS.includes(s.clock), 'the clock');
    const g = R.board(map).g; need(map.houses.every(h => sits(h.team) && ['wies', 'miasto'].includes(h.kind) && g.corners.has(M.cornerId(h, h.c))) && map.roads.every(r => sits(r.team) && g.edges.has(M.edgeId(r, r.e))), 'the pieces');
    const next = R.waiting(s); need(next.length && next.every(sits), 'nobody to move'); const moves = R.legal(R.view(s, next[0]), next[0]); need(moves.length, 'no move left'); R.apply(s, moves[0]);      // one move tried out: the state holds together
    if (!Number.isFinite(d.at)) d.at = 0;      // when the last move was made; 0.2.0 did not write it down
    return d;
  }
  root.OstojaSave = { KEY, KEYS, VERSION, LEVELS, seat, pack, unpack };
})(globalThis);
