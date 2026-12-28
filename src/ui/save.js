// Live saving (App review 3, point 30): a game against bots, or of several people on one phone, is written down after every move and comes back after the app was closed.
// Several games may wait at once (play review of 0.2.0, point 155): each lies in a place of its own (KEYS), and what is in the places is the list. The first place is the one where 0.2.0 kept its single game, so that game is simply in the list.
// Here only the writing and a strict reading; app.js says when. An online game is not saved here: the server holds it.
// The whole state is kept, the island with it, so it comes back the same even when an update makes new islands differently.
(root => {
  const KEY = 'ostoja.game', KEYS = [KEY, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `${KEY}.${i}`)], VERSION = 1, LEVELS = 5;      // raise VERSION when the shape of the state or the rules change so that an older game cannot go on
  // LEVELS: how many levels the bots have. A game or a setup written down when there were three has no such mark (lv): easy, normal, hard are then 1, 2, 3 of today.
  const seat = p => Number.isInteger(p?.bot) ? { ...p, bot: p.bot + 1 } : p;
  const PHASES = ['start', 'roll', 'discard', 'market', 'thief', 'main'], LAND = ['las', 'gory', 'glina', 'zboze', 'owce', 'pust'];
  const need = (ok, what) => { if (!ok) throw new Error(`bad save: ${what}`); };
  const json = text => { try { return JSON.parse(text); } catch { throw new Error('bad save: not readable'); } };
  const HEADER = '{"summary":', HEADER_LIMIT = 8192;
  const card = d => ({
    v: d.v, lv: d.lv, at: d.at, names: d.names, people: d.people, levels: d.levels, hues: d.hues, setup: d.setup,
    s: { players: d.s?.players, round: d.s?.round, phase: d.s?.phase, over: !!d.s?.over },
  });
  // g: the game as app.js holds it (s, names, levels, people, ...); me: who had the phone
  const pack = (g, me) => {
    const data = { v: VERSION, lv: LEVELS, at: g.at, s: { ...g.s, last: [] }, me, names: g.names, levels: g.levels, people: g.people, hues: g.hues, waited: g.waited, asked: g.asked, shown: g.shown, setup: g.setup, log: g.log, clock: g.clock && root.OstojaRoom.clock.stop(g.clock, Date.now()), spent: g.spent, took: g.took?.rows, gains: g.gains, part: g.part };
    // A JSON first member on its own line. The card and the full save stay in the same atomic storage write.
    return HEADER + JSON.stringify(card(data)) + ',\n' + JSON.stringify(data).slice(1);
  };
  const onTable = g => ({ ...card(g), v: VERSION, lv: LEVELS });
  // How long everybody took and what came to whom (history.js), as they are read back; what is damaged is left out, the game goes on without it.
  const bag = b => b && typeof b === 'object' && Object.entries(b).every(([k, x]) => root.OstojaMoves.GOODS.includes(k) && Number.isInteger(x) && x >= 0), gain = (x, n) => x && Number.isInteger(x.r) && x.r >= 0 && /^[a-z]+$/.test(x.by) && [x.n, x.p, x.from].every(i => i == null || Number.isInteger(i)) && (x.kind === undefined || Object.hasOwn(root.OstojaRules.TALES, x.kind)) && (x.all ? Array.isArray(x.all) && x.all.length === n && x.all.every(bag) : bag(x.got));
  const past = (d, n) => { d.took = root.OstojaRoom.took.read(d.took, n); if (!Array.isArray(d.gains) || !d.gains.every(x => gain(x, n))) { d.gains = []; d.part = true; } d.part = !!d.part; };
  // The island and what stands on it, as they are read back: damaged data never reaches the board.
  const isle = map => need(map && [map.cells, map.ports, map.roads, map.houses].every(Array.isArray) && map.cells.length && map.cells.every(c => Number.isInteger(c.q) && Number.isInteger(c.r) && LAND.includes(c.t) && Number.isInteger(c.n)) && map.ports.every(p => Number.isInteger(p?.q) && Number.isInteger(p.r) && Number.isInteger(p.rate) && typeof p.e === 'string' && (p.good == null || LAND.includes(p.good))), 'the island');
  const pieces = (map, sits) => { const M = root.OstojaMoves, g = root.OstojaRules.board(map).g; need(map.houses.every(h => sits(h.team) && ['wies', 'miasto'].includes(h.kind) && g.corners.has(M.cornerId(h, h.c))) && map.roads.every(r => sits(r.team) && g.edges.has(M.edgeId(r, r.e))), 'the pieces'); };
  const called = names => names.every(x => typeof x === 'string' && x.length <= 100 && !/[<>"]/.test(x)), dyes = (hues, n) => Array.isArray(hues) && hues.length === n && hues.every(root.OstojaRoom.isHue) && new Set(hues).size === n, span = x => Number.isFinite(x) && x >= 0 ? x : undefined;
  const date = at => at > 0 && at < 8.64e15 ? at : 0;
  function listed(data) {
    const d = card(data ?? {}), n = d.s.players, old = d.lv === undefined;
    need(d.v === VERSION && (old || d.lv === LEVELS), 'another version');
    need(Number.isInteger(n) && n >= 2 && n <= root.OstojaRoom.MAX_SEATS && PHASES.includes(d.s.phase), 'the game');
    if (old && Array.isArray(d.levels)) d.levels = d.levels.map(l => l + 1);
    if (old && Array.isArray(d.setup?.seats)) d.setup = { ...d.setup, seats: d.setup.seats.map(seat) };
    need(Array.isArray(d.names) && d.names.length === n && called(d.names) && Array.isArray(d.levels) && d.levels.length === n && d.levels.every(l => [0, 1, 2, 3, 4].includes(l)), 'the players');
    need(Array.isArray(d.people) && d.people.length && d.people.every(i => Number.isInteger(i) && i >= 0 && i < n) && new Set(d.people).size === d.people.length, 'the players');
    need(d.hues == null || dyes(d.hues, n), 'the colours');
    need(Array.isArray(d.setup?.seats) && d.setup.seats.length === n, 'the setup');
    if (!Object.hasOwn(root.OstojaMap.SIZES, d.setup.size)) d.setup = { ...d.setup, size: 'srednia' };
    d.at = date(d.at);
    return d;
  }
  function summary(text) {
    if (text.startsWith(HEADER)) {
      const end = text.slice(0, HEADER_LIMIT).indexOf('\n');
      if (end > HEADER.length && text[end - 1] === ',') {
        try { return listed(json(text.slice(HEADER.length, end - 1))); } catch { /* The full record can still be read. */ }
      }
    }
    return listed(json(text));
  }
  const given = s => { if (s.worth === undefined) return; const { rycerze, ...own } = s.worth || {}; need(rycerze === root.OstojaRules.WORTH.rycerze && root.OstojaRules.worths('wlasne', own), 'the points'); };
  // What the fields gave (R, crops) is a nicety: damaged, it is counted anew instead of losing the game.
  const crops = s => { const n = x => Number.isInteger(x) && x >= 0, c = s.crops; if (!(c && n(c.from) && Array.isArray(c.by) && c.by.length === s.players && c.by.every(f => f === null || typeof f === 'object' && Object.values(f).every(x => x && [x.n, x.g, x.x, x.e ?? 0, x.r ?? 0].every(n))))) delete s.crops; };
  const score = s => { const l = s.score?.by; if (!(Array.isArray(l) && l.length === s.players && l.every(x => Array.isArray(x) && x.length === l[0].length && x.every(n => Number.isInteger(n) && n >= 0)))) delete s.score; };      // the points round by round, the same: without them there is only no chart
  // Gives back what pack() was given; throws when the text is damaged, from another version, or a game that cannot go on.
  function unpack(text) {
    const R = root.OstojaRules, M = root.OstojaMoves, d = json(text);      // the reader's own message could quote the text, names and all
    need(d?.v === VERSION, 'another version'); if (d.lv === undefined) { if (Array.isArray(d.levels)) d.levels = d.levels.map(l => l + 1); if (Array.isArray(d.setup?.seats)) d.setup.seats = d.setup.seats.map(seat); d.lv = LEVELS; } need(d.lv === LEVELS, 'the levels'); const { s, names, levels, people, setup } = d, n = s?.players, sits = p => Number.isInteger(p) && p >= 0 && p < n, rows = a => Array.isArray(a) && a.length === n, marks = a => rows(a) && a.every(Number.isInteger), apart = a => Array.isArray(a) && a.length && a.every(sits) && new Set(a).size === a.length;
    need(s?.v === 1 && Number.isInteger(n) && n >= 2 && n <= OstojaRoom.MAX_SEATS && PHASES.includes(s.phase) && sits(s.turn) && sits(s.first) && s.target > 0 && Number.isInteger(s.rng), 'the game');
    const map = s.map; isle(map); root.OstojaMap.fresh(map); crops(s); score(s); need([s.offers, s.rolls, s.pending, s.knights].every(Array.isArray), 'the game');
    need(rows(s.hands) && rows(s.made) && s.hands.every(h => Object.entries(h).every(([k, x]) => M.GOODS.includes(k) && Number.isInteger(x) && x >= 0)), 'the hands'); { const { rycerz, ...cost } = R.cost(s); need(R.prices('wlasne', cost), 'the costs'); } given(s);      // a game from before the choice of costs keeps the old ones, and so does one from before the choice of points
    need(rows(names) && called(names) && rows(levels) && levels.every(l => [0, 1, 2, 3, 4].includes(l)), 'the players');
    need(Array.isArray(people) && people.length && people.every(sits) && new Set(people).size === people.length && rows(setup?.seats), 'the players');
    need(d.hues == null || dyes(d.hues, n), 'the colours');      // a game of 0.2.0 has none
    const time = x => x === null || Number.isFinite(x) && x >= 0, c = d.clock; need(c == null || typeof c.key === 'string' && c.from === null && time(c.left) && c.kept && typeof c.kept === 'object' && Object.values(c.kept).every(time) && R.CLOCKS.includes(s.clock), 'the clock');
    pieces(map, sits);
    // a game somebody has won waits only while it is not decided whether the others play on; and one in which they do
    need(s.won === undefined || Array.isArray(s.won) && apart(s.won.map(w => w?.player)) && s.won.length < n - 1 && s.won.every(w => Number.isInteger(w.place) && w.place > 0 && Number.isInteger(w.points)), 'who has won'); need(!s.over || marks(s.over.points) && marks(s.over.places) && apart(s.over.best) && R.goesOn(s), 'the end');
    const t = s.over ? R.proceed(s) : s, next = R.waiting(t); need(next.length && next.every(sits), 'nobody to move'); const moves = R.legal(R.view(t, next[0]), next[0]); need(moves.length, 'no move left'); R.apply(t, moves[0]);      // one move tried out: the state holds together
    d.at = date(d.at); const thrown = x => Array.isArray(x) && x.length === 2 && x.every(e => Number.isInteger(e) && e >= 1 && e <= 6); if (!thrown(d.shown)) d.shown = null; need(s.dice === null || thrown(s.dice), 'the dice'); d.spent = span(d.spent); past(d, n);      // when the last move was made, and how long the game has been played; 0.2.0 did not write them down
    return d;
  }
  // The last finished game (play review of 0.2.0, point 158), in a place of its own: what its end screen, its summary and its island need, and nobody's cards. One is kept, the newest.
  const LAST = 'ostoja.result', SHOWN = ['v', 'map', 'players', 'target', 'worth', 'on', 'awards', 'knights', 'thief', 'rolls', 'round', 'turn', 'over', 'crops', 'score', 'removed'];
  // names: as the end screen says them; levels: the level of a bot, null for a person
  const packEnd = ({ s, me, names, levels, hues, spent, took, gains, part }) => JSON.stringify({ v: VERSION, at: Date.now(), s: Object.fromEntries(SHOWN.filter(k => s[k] !== undefined).map(k => [k, s[k]])), me, names, levels, hues, spent, took: took?.rows, gains, part });
  function unpackEnd(text) {
    let d; try { d = JSON.parse(text); } catch { throw new Error('bad result: not readable'); }
    const s = d?.s, n = s?.players, sits = p => Number.isInteger(p) && p >= 0 && p < n, whole = (l, least = 0) => Array.isArray(l) && l.length === n && l.every(x => Number.isInteger(x) && x >= least), o = s?.over;
    need(d?.v === VERSION && s?.v === 1 && Number.isInteger(n) && n >= 2 && n <= OstojaRoom.MAX_SEATS && sits(d.me) && sits(s.turn) && Number.isInteger(s.round) && Array.isArray(s.rolls) && s.rolls.every(Number.isInteger) && Array.isArray(s.knights), 'the game');
    need(s.removed === undefined || Array.isArray(s.removed) && s.removed.every(sits) && new Set(s.removed).size === s.removed.length && !s.removed.includes(d.me), 'the removed players');
    need(o && whole(o.points) && (o.winner === null ? Array.isArray(o.best) && o.best.length > 1 && o.best.every(sits) : sits(o.winner)) && (o.kronika === undefined || whole(o.kronika)) && (o.places === undefined || whole(o.places, 1)) && (s.awards == null || Object.values(s.awards).every(p => p === null || sits(p))), 'the end'); given(s);
    need(Array.isArray(d.names) && d.names.length === n && called(d.names) && Array.isArray(d.levels) && d.levels.length === n && d.levels.every(l => l === null || [0, 1, 2, 3, 4].includes(l)) && dyes(d.hues, n), 'the players'); isle(s.map); root.OstojaMap.fresh(s.map); pieces(s.map, sits); crops(s); score(s); d.spent = span(d.spent); past(d, n);
    d.s = { ...s, phase: 'main', clock: 0, dice: null, hands: Array.from({ length: n }, () => ({})), offers: [], pending: [], last: [] }; return d;      // the rest of a game, empty: nothing is played any more
  }
  root.OstojaSave = { LAST, packEnd, unpackEnd, KEY, KEYS, VERSION, LEVELS, seat, pack, unpack, summary, onTable };
})(globalThis);
