// One online room: who sits where, the running game, bots, the clock, lost phones. No Cloudflare, no sockets, no timers in here:
// a host carries the messages. On the server that is AppRelay/src/ostoja.js; over Bluetooth it is one of the phones (nearby.js).
// The host calls hello() for the first message of a connection, then arrive(), receive(), lost(), also for somebody who still waits at the door until the room's host lets them in; it calls tick() at the time next() names,
// and stores `data` (plain JSON) whenever `dirty` is set. Every phone gets only OstojaRules.view() of its own seat.
// Needs map.js, ui/moves.js, rules.js, bots.js.
(root => {
  const R = root.OstojaRules, B = root.OstojaBots, Map_ = root.OstojaMap;
  const VERSION = 10;      // raise it whenever rules, map making or messages change so that an old phone and a new server no longer understand each other
  const LETTERS = 'ACDEFGHJKMNPRTUWXY3479', CODE = new RegExp(`^[${LETTERS}]{6}$`), TICKET = /^[0-9a-f]{32}$/;      // no 0 O Q, 1 I L, 2 Z, 5 S, 6, 8 B, V
  // First names for the computer players, by the language of whoever starts the game; she: which form of a verb goes with the name ("zbudowała", "zbudował").
  const named = (she, he) => [...she.map(name => ({ name, she: true })), ...he.map(name => ({ name, she: false }))], BOTS = {
    pl: named(['Barbara', 'Bogna', 'Bogumiła', 'Bogusława', 'Bożena', 'Bronisława', 'Czesława', 'Danuta', 'Dąbrówka', 'Dobrawa', 'Dobrosława', 'Grażyna', 'Halszka', 'Jadwiga', 'Jagienka', 'Jagna', 'Jarosława', 'Kinga', 'Kunegunda', 'Ludmiła', 'Lubomira', 'Mirosława', 'Radosława', 'Rzepicha', 'Salomea', 'Sława', 'Stanisława', 'Wanda', 'Wisława', 'Zdzisława'],
      ['Bogdan', 'Bogumił', 'Bogusław', 'Bolesław', 'Borzywoj', 'Bronisław', 'Czcibor', 'Czesław', 'Dobiesław', 'Dobromir', 'Gniewomir', 'Jaromir', 'Kazimierz', 'Lech', 'Leszek', 'Lubomir', 'Mieczysław', 'Mieszko', 'Mirosław', 'Przemysław', 'Radomir', 'Sędziwój', 'Siemowit', 'Sławomir', 'Stanisław', 'Wacław', 'Władysław', 'Wojciech', 'Zbigniew', 'Zbyszko']),      // Old Polish names
    en: named(['Aldith', 'Beatrice', 'Bertha', 'Cecily', 'Edburga', 'Edith', 'Edwina', 'Elfrida', 'Elswith', 'Emmeline', 'Estrid', 'Freda', 'Godiva', 'Gunnora', 'Hawise', 'Hilda', 'Isolde', 'Mabel', 'Matilda', 'Maud', 'Mildred', 'Millicent', 'Rosamund', 'Rowena', 'Sunniva', 'Thora', 'Wilfreda', 'Winifred', 'Wynn', 'Yolande'],
      ['Alaric', 'Aldred', 'Aldwin', 'Alfred', 'Athelstan', 'Baldwin', 'Cedric', 'Cuthbert', 'Dunstan', 'Edgar', 'Edmund', 'Edric', 'Edwin', 'Egbert', 'Godfrey', 'Godric', 'Godwin', 'Harold', 'Kenelm', 'Leofric', 'Osbert', 'Osric', 'Oswald', 'Oswin', 'Radulf', 'Sigbert', 'Siward', 'Wilfred', 'Wulfric', 'Wystan']),
  };
  const PACE = { spokojne: [1, 1], szybkie: [.7, .8], bardzo: [.35, .4] };      // the bots' pace, chosen by the host: how much of TIMES is left of the pause before a bot's move and of the time bots alone think about an offer; and of the pause after a bot's own roll or trade, as much as the phones shorten what they show of it (app.js, haste). What gives people their time never changes
  // Opening pairs get a full village visit before the road, then a short pause before the next village.
  const OPENING = { spokojne: 3800, szybkie: 3200, bardzo: 2600 };
  const openingPause = (pace, roadNext) => Math.round((OPENING[pace] ?? OPENING.spokojne) * (roadNext ? .7 : .3));
  const SET = { size: 'duza', shape: 'losowa', deal: 'rowny', costs: 'klasyczne', own: null, scoring: 'zwykle', values: null, early: false, trade: 'tura', tales: true, awards: true, thief: false, knights: false, market: true, clock: 0, pace: 'spokojne', more: 0, visible: false, even: false, toll: true, gifts: false };
  const ALLOWED = { size: Object.keys(Map_.SIZES), shape: Map_.SHAPES, deal: ['rowny', 'losowy'], numbers: Map_.NUMBER_PLACEMENT, costs: [...Object.keys(root.OstojaMoves.COSTS), 'wlasne'], scoring: ['zwykle', 'wlasne'], early: [true, false], trade: ['tura', 'wszyscy'], tales: [true, false], awards: [true, false], thief: [true, false], knights: [true, false], market: [true, false], visible: [true, false], even: [true, false], toll: [true, false], gifts: [true, false], clock: R.CLOCKS, pace: Object.keys(PACE), more: Array.from({ length: 21 }, (_, i) => i - 10) };
  const MAX_TEXT = 2048, MAX_PEOPLE = 12, MAX_SEATS = 9, FRAMES_IN = 10_000, CHANGES = 15_000, SHARE = 2500, LOBBY = 2000;      // CHANGES: how many moves and changes one room may make a day, about ten long games of nine (measured: 900 to 1300 a game, 2500 with twice the points); SHARE: how many messages that change something one person may send a day, a move counts twice in CHANGES: so nobody can use up more than a third of it for all; LOBBY: what all guests together may change before a game begins (asking to come in counts), a pot of its own: whoever leaves and comes in again wins nothing by it, and it takes nothing from the host or from a running game
  // Whoever comes with the code waits at the door until the host lets them in. WAITS: how many at most at once; NAGS: how often one phone may ask a day (a broken connection asks anew, too); after a refusal the next question has to wait, twice as long each time, from `again` to `never`.
  const WAITS = 6, NAGS = 30, KEPT = 200;      // KEPT: how many phones a room remembers that were refused or banned
  const TIMES = { pause: 900, show: 2000, offer: 20_000, brief: 10_000, quick: 3000, muse: [1000, 5000], glance: [500, 2000], away: 60_000, host: 300_000, age: 7 * 86_400_000, lobby: 86_400_000, frames: 40, door: 600_000, again: 20_000, never: 600_000 };      // bot's pause; pause after dice, thief, trade; how long a bot waits for answers, and for somebody who is just putting an offer together; muse: how long a bot thinks about an offer that people were asked, too, so that they have their chance, glance: about one only bots were asked (from, to; see muse()); after how long without a connection somebody counts as away: offers to them are a no, a seven is settled for them; how long the game then waits for somebody who has missed two turns; how long a turn of somebody away lasts in a game without a clock; when another person becomes host; when a started game nobody comes to goes away, and a room still waiting for its game; frames: messages one phone may send in ten seconds; door: how long somebody waits for the host's answer, longer than `host`, so that the next host gets the question, too
  // How long a bot thinks about an offer before it answers: every bot and every offer another time, the same whenever it is asked for, so that nothing has to be kept. people: somebody at the table was asked, too.
  const muse = (o, seat, people, T = TIMES, quick = 1) => { const [from, to] = people ? T.muse : T.glance.map(t => t * quick), x = Math.imul(o.id * 7 + seat + 1, 0x9E3779B1); return Math.round(from + (to - from) * ((x ^ x >>> 15) >>> 0) / 2 ** 32); };

  const number = () => root.crypto.getRandomValues(new Uint32Array(1))[0];
  const newTicket = () => [...root.crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  function newCode() { let code = ''; const top = 256 - 256 % LETTERS.length; while (code.length < 6) for (const b of root.crypto.getRandomValues(new Uint8Array(12))) if (b < top && code.length < 6) code += LETTERS[b % LETTERS.length]; return code; }
  // Names for this many bots, drawn at random: all different, and none that somebody at the table has already.
  function botNames(count, taken = [], random = number, lang = 'pl') { const has = new Set(taken.map(n => String(n).toLowerCase())), left = BOTS[lang].filter(b => !has.has(b.name.toLowerCase())); return Array.from({ length: count }, () => ({ ...left.splice(random() % left.length, 1)[0] })); }
  // Letters, digits and a few harmless signs only, so a name can never carry markup or invisible characters.
  const cleanName = name => (typeof name === 'string' ? [...name.slice(0, 200).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim() : '') || '?';
  function read(raw) { if (typeof raw !== 'string' || raw.length > MAX_TEXT) return null; try { const m = JSON.parse(raw); return m && typeof m === 'object' && !Array.isArray(m) && typeof m.t === 'string' ? m : null; } catch { return null; } }
  class Refused extends Error { constructor(why, text = '') { super(text || why); this.why = why; } }
  const need = (ok, why, text) => { if (!ok) throw new Refused(why, text); };

  // The colour of a seat (hue): its place in the list of src/map.js. Only a taken seat has one, and no two the same. dye gives seat i the colour it wants: a bot makes room for a person, a person never has to;
  // without a wish, or when a person has that one, the seat keeps its own or gets the first that is free.
  const HUES = root.OstojaMap.COLOURS.length, isHue = h => Number.isInteger(h) && h >= 0 && h < HUES;
  function dye(seats, i, want) {
    const holds = h => seats.findIndex((s, j) => j !== i && s.hue === h), own = seats[i].hue ?? Array.from({ length: HUES }, (_, h) => h).find(h => holds(h) < 0), j = isHue(want) ? holds(want) : -1, ok = isHue(want) && (j < 0 || seats[j].bot !== undefined);
    return seats.map((s, k) => k === i ? { ...s, hue: ok ? want : own } : ok && k === j ? { ...s, hue: own } : s);
  }

  const simple = all => all.find(x => ['end', 'refuse', 'market', 'discard', 'cancel'].includes(x.type)) || all[0];      // a move that always brings the game on (app.js, too)

  // ---- The clock of a game, for a room and for the app alike. The state holds only the choice (s.clock, seconds a turn, 0 = none); the time itself lies beside it in a small plain object c, a new one after every change:
  // { key: what it runs for, left: ms at the moment `from` (null = without end), from: null while it stands still, or a moment to come while the dice roll, began: when this began, kept: what other turns have left }.
  // A turn has one clock for everything in it, trading too. It stands still while others must act: giving goods back and the market day have one of their own, SIDE.
  const SIDE = 30_000, LAST = 10_000, sided = s => s.phase === 'discard' || s.phase === 'market';      // LAST: how long before the end the screens are told
  const keyOf = (s, who) => s.phase === 'start' ? `start,${s.start.step}` : sided(s) ? `${s.phase},${s.rolls.length},${who}` : `${s.round},${s.turn}`;
  const leftOf = (c, t) => c.left === null ? null : Math.max(0, c.left - (c.from === null ? 0 : Math.max(0, t - c.from)));
  const clock = {
    SIDE, LAST, left: leftOf, ends: c => c.left === null || c.from === null ? Infinity : c.from + c.left,
    stop: (c, t) => c.from === null ? c : { ...c, left: leftOf(c, t), from: null }, go: (c, t) => c.from === null ? { ...c, from: t, began: t } : c,
    // After any move, or as often as one likes. air: ms in which the dice roll; who: on one phone everybody has a time of their own to give goods back. A turn that comes back (taking a path back in the opening) goes on with what it had left.
    follow(c, s, t, air = 0, who = '') {
      const key = keyOf(s, who); if (c?.key === key) return air && c.from !== null ? { ...c, left: leftOf(c, t), from: t + air } : c;
      const kept = c ? { ...c.kept, [c.key]: leftOf(c, t) } : {}, back = Object.hasOwn(kept, key), full = !s.clock ? null : sided(s) ? SIDE : s.clock * 1000;
      return { key, left: back ? kept[key] : full, from: c?.from === null ? null : t + air, began: t + air, kept: back || sided(s) || !c ? kept : { [c.key]: kept[c.key] } };
    },
    // What is done for a player whose time is over (v: what that player sees): roll, a good place in the opening, the most plentiful goods given back, no swap, or the end of the turn, which also ends offers and paths from a card.
    late(v) {
      if (v.phase === 'roll' || v.phase === 'main') return { type: v.phase === 'roll' ? 'roll' : 'end', player: v.me }; const l = R.legal(v, v.me);
      if (!sided(v)) try { const m = B.choose(v, 2, true); if (m) return m; } catch {} return l[0];
    },
  };

  // ---- How long everybody takes, with or without a clock (PLAN 322); for a room and for the app alike. { rows: [round][seat] = ms, in the first row the placing before round 1; at: [row, seat] the time runs for; from: since when,
  // null while it stands still, or a moment to come while the dice roll }, a new one after every change. The time so far goes to whoever it ran for, so it is called right after a move, too.
  const took = {
    step(k, s, t, on, air = 0) {
      const rows = [...k?.rows || []];
      if (k && k.from !== null && t > k.from) { const [r, p] = k.at; while (rows.length <= r) rows.push(Array(s.players).fill(0)); rows[r] = rows[r].map((x, i) => i === p ? x + t - k.from : x); }
      return { rows, at: [s.phase === 'start' ? 0 : s.round, s.turn], from: on ? Math.max(t + air, k?.from ?? 0) : null };
    },
    // Is it really the one on turn who is waited for? Not after a seven and on the market day, and not while a bot only waits for the answers to its offer.
    counts: (s, bot) => !s.over && !sided(s) && !(bot && s.offers.some(o => o.from === s.turn && o.to.some(p => !o.answers[p]))),
    read: (x, n) => Array.isArray(x) && x.every(r => Array.isArray(r) && r.length === n && r.every(v => Number.isFinite(v) && v >= 0)) ? x : [],
  };

  const table = seats => Array.from({ length: MAX_SEATS }, (_, i) => seats[i] || {});      // a waiting room always shows every seat; the empty ones do not go into the game
  function make({ code, name, now = Date.now() }) {      // a new room; its maker is the host and sits on the first seat
    const ticket = newTicket();
    return { ticket, data: { v: VERSION, code, host: 1, nextId: 2, people: [{ id: 1, name: cleanName(name), ticket, done: 0, gone: now }], seats: table([{ who: 1, hue: 0 }]), door: [], asks: {}, banned: [], set: { ...SET, seed: 1 + number() % 1e6 }, phase: 'lobby', n: 0, state: null, at: now, pause: 0, waited: 0, talked: '', seen: now, day: now, changes: 0 } };
  }

  // A room that goes on on another phone (nearby.js), whose clock says something else: every moment in it is moved by `by` ms. A new moment kept in data belongs in here, too.
  function shift(d, by) {
    const move = (o, ...keys) => { for (const k of keys) if (typeof o?.[k] === 'number' && o[k]) o[k] += by; }; move(d, 'seen', 'day', 'at'); d.people.forEach(p => move(p, 'gone')); d.door.forEach(k => move(k, 'at')); Object.values(d.asks).forEach(a => move(a, 'till'));
    for (const o of [d.asked, d.held?.seats]) if (o) move(o, ...Object.keys(o)); move(d.clock, 'from', 'began'); move(d.took, 'from'); return d;
  }

  // send(personId, message), drop(personId, why): given by the host. fault(place, error): something broke inside; the text holds no player data.
  function open(data, { send, drop = () => {}, fault = () => {}, now = Date.now, random = number, times = {}, localHost = false }) {
    const T = { ...TIMES, ...times }, frames = new Map(), here = new Set(data.people.filter(p => p.gone === null).map(p => p.id));
    const room = { data, dirty: false, closed: false, hello, arrive, receive, lost, tick, next, here: () => [...here, ...data.door.map(k => k.id)] };
    const outside = id => data.door.find(k => k.id === id), told = new Map();      // outside: who waits at the door; told: what each of them heard last
    const person = id => data.people.find(p => p.id === id), seatOf = id => data.seats.findIndex(s => s.who === id), touch = () => { data.seen = now(); room.dirty = true; };
    const botAt = i => data.seats[i].bot !== undefined, quick = () => PACE[data.set.pace] || PACE.spokojne, alone = seats => seats.filter(s => s.who).length < 2, playing = () => data.phase === 'game';

    const activeAlone = s => data.seats.filter((seat, i) => seat.who && !R.absent(s, i)).length < 2;

    // ---- what the phones are told
    function lobby() {      // public things only: no tickets
      return { t: 'room', code: data.code, phase: data.phase, host: data.host, ...(playing() && needsPlayers(data.state) ? { paused: true } : {}), ...(data.locked ? { locked: true } : {}), set: data.set, people: data.people.map(p => ({ id: p.id, name: p.name, here: here.has(p.id), ...(p.away ? { away: true } : {}) })),
        seats: data.seats.map(s => { if (s.removed) return { removed: true, name: s.name, hue: s.hue }; if (s.bot !== undefined) return { bot: s.bot, name: s.name, hue: s.hue, ...(s.she === undefined ? {} : { she: s.she }) }; if (!s.who) return {}; const p = person(s.who); return { who: p.id, name: p.name, hue: s.hue, here: here.has(p.id), ...(p.away ? { away: true } : {}) }; }) };
    }
    // Nine people do not fit on the medium island: the ninth brings the large one, so a room can always start.
    const widen = () => { if (data.phase === 'lobby' && !R.target(data.set.size, Math.max(2, data.seats.filter(s => s.who || s.bot !== undefined).length))) data.set = { ...data.set, size: 'duza' }; };
    const tellRoom = only => { widen(); const m = lobby(); for (const id of here) if (!only || only.includes(id)) send(id, playing() ? { ...m, clock: time(seatOf(id)) } : { ...m, ...(id === data.host && data.door.length ? { door: data.door.map(({ id, name }) => ({ id, name })) } : {}), ...(data.votes ? { ask: asking(id) } : {}) }); data.door.forEach(tellDoor); };      // only the host hears who waits; only: these people and nobody else
    function tellDoor(k) { const h = person(data.host), m = { t: 'wait', host: h.name, here: here.has(h.id) }, text = JSON.stringify(m); if (told.get(k.id) !== text) { told.set(k.id, text); send(k.id, m); } }
    // ---- after a win: do the others play on? data.votes: { person: true or false } while that is not decided. Everybody who has not won says what they want, the host decides (the host's own vote is that decision). What somebody said is secret (PLAN 383): each hears only their own answer, the host also how many said what, and nobody else hears that anybody voted at all.
    const human = i => data.seats[i].who !== undefined, playingOn = () => data.seats.some((_, i) => human(i) && !R.watching(data.state, i)), losers = () => data.seats.flatMap((s, i) => human(i) && !data.state.over.best.includes(i) ? [s.who] : []);
    const needsPlayers = s => R.paused(s) || !!s.absent?.length && !data.seats.some((_, i) => human(i) && !R.watching(s, i) && !R.absent(s, i));
    function asking(id) { const l = losers().filter(x => x !== data.host), n = v => l.filter(x => data.votes[x] === v).length; return { ...(id === data.host ? { yes: n(true), no: n(false), wait: n(undefined) } : {}), may: l.includes(id), mine: data.votes[id] ?? null }; }
    // Looked at after every move and whenever somebody has left for good. Points stay hidden until it is decided, except where only one person is at the table. Nobody left who plays: nothing to decide, and nothing to play.
    function weigh() {
      const s = data.state; if (playing() && !s.over && s.won && !playingOn()) data.state = R.stop(s);
      if (data.state?.over && playing()) { data.phase = 'over'; if (R.goesOn(data.state) && losers().length) { data.votes = {}; if (!alone(data.seats)) data.state = R.hold(data.state); } }
      if (data.votes && !losers().length) closed();
    }
    function closed() { data.votes = null; data.state = R.close(data.state); }
    // The time as a phone may show it: how many ms from now until the game goes on without `seats`, of how many; null when it waits as long as it takes. Never a moment of the server's own clock.
    function time(seat) { const l = due(), own = l.find(x => x.i === seat), at = own ? own.at : Math.max(...l.map(x => x.at)); return !l.length || at === Infinity ? null : { left: Math.max(0, at - now()), of: sided(data.state) ? SIDE : data.state.clock * 1000 || T.away, seats: l.map(x => x.i) }; }
    function tellGame(id, whole, mapNew) {      // the fields and harbours never change, so they go out only once per connection
      const seat = seatOf(id); if (!data.state || seat < 0) return;
      const { map, ...rest } = R.view(data.state, seat);
      send(id, { t: 'view', n: data.n, clock: time(seat), took: data.took?.rows, view: whole ? { ...rest, map } : mapNew ? { ...rest, map: { roads: map.roads, houses: map.houses } } : rest });
    }

    // ---- coming and going
    // First message of a connection: gives { id } or { bye: reason }. The ticket is a phone's private random key, made by the phone itself, so that joining twice after a lost answer is still one person.
    function hello(m) {
      if (m?.t !== 'hello') return { bye: 'bad' };
      if (m.v !== VERSION) return { bye: 'version' }; if (data.v !== VERSION) return { bye: 'gone' };
      if (typeof m.ticket !== 'string' || !TICKET.test(m.ticket)) return { bye: 'bad' };
      const known = data.people.find(p => p.ticket === m.ticket); if (known) return { id: known.id }; if (m.join !== true) return { bye: 'gone' }; const waits = data.door.find(k => k.ticket === m.ticket); if (waits) return { id: waits.id }; if (data.banned.includes(m.ticket)) return { bye: 'banned' }; if (data.locked && data.phase === 'lobby') return { bye: 'locked' };      // before anything is counted: knocking at a locked room costs it nothing
      if (spent() || data.lobby >= LOBBY) return { bye: 'busy' };
      if (data.phase !== 'lobby') return { bye: 'started' };
      const t = now(), asked = data.asks[m.ticket]; if (asked && (asked.n >= NAGS || t < asked.till)) return { bye: 'later' };
      if (data.door.length >= WAITS || data.people.length + data.door.length >= MAX_PEOPLE) return { bye: 'busy' };
      const k = { id: data.nextId++, name: cleanName(m.name), ticket: m.ticket, hue: isHue(m.hue) ? m.hue : null, at: t }; note(m.ticket, { n: (asked?.n || 0) + 1 }); data.door.push(k); data.lobby = (data.lobby || 0) + 1; data.changes++; room.dirty = true; return { id: k.id };      // it does not count as a sign of life: nobody keeps a forgotten room open by knocking
    }
    // The seat for the next one who comes in: a free one, else that of the last bot; -1 when a person sits on every seat: whoever knocks then waits until the host has freed one (PLAN 376).
    const place = () => { const i = data.seats.findIndex(s => !s.who && s.bot === undefined); return i < 0 ? data.seats.findLastIndex(s => s.bot !== undefined) : i; };
    function note(ticket, more) { const old = data.asks[ticket]; delete data.asks[ticket]; data.asks[ticket] = { n: 0, no: 0, till: 0, ...old, ...more }; const all = Object.keys(data.asks); if (all.length > KEPT) delete data.asks[all[0]]; }      // the one that was heard of longest ago is forgotten first
    function ban(ticket) { data.banned = [...data.banned.filter(x => x !== ticket), ticket].slice(-KEPT); }
    function away(id, why) { data.door = data.door.filter(k => k.id !== id); told.delete(id); room.dirty = true; if (why) drop(id, why); }      // from the door
    function arrive(id) {      // the connection of this person is up
      if (outside(id)) { told.delete(id); return tellRoom(); } const p = person(id), t = now(); if (!p) return;
      if (!here.size && !localHost && person(data.host)?.away) data.host = id;
      if (!here.size) { for (const o of data.people) if (o !== p) o.gone = t; data.at = t; if (data.clock) data.clock = clock.go(data.clock, t); }      // everybody was away: the others get their full time to come back, too
      here.add(id); p.gone = null;
      const i = seatOf(id), seat = data.seats[i], returned = playing() && p.away && i >= 0;
      delete p.away; if (seat) delete seat.missed;
      if (returned) { const s = R.setAbsent(data.state, i, false); rememberGame({ ...s, loose: activeAlone(s) }); weigh(); }
      if (playing()) syncClock(data.state);
      pass(); touch();
      send(id, { t: 'welcome', v: VERSION, code: data.code, me: id, n: data.n, done: p.done }); tellRoom(); tellGame(id, true);
      if (returned) for (const other of here) if (other !== id) tellGame(other, false);
    }
    function lost(id) { if (outside(id)) { away(id); return tellRoom(); } const p = person(id); if (!here.delete(id) || !p) return; p.gone = now(); empty(); pass(); touch(); tellRoom(); }
    function empty() { if (!here.size && data.clock) data.clock = clock.stop(data.clock, now()); }      // nobody looks on: time stands still
    function suspend(id) {
      const i = seatOf(id), p = person(id), old = data.state;
      const s = R.setAbsent({ ...old, rng: random() | 0 }, i, true);
      here.delete(id); frames.delete(id); p.gone = now(); p.away = true;
      if (data.host === id) data.host = data.people.find(x => here.has(x.id))?.id ?? id;
      updateGame(old, { ...s, loose: activeAlone(s) }, 'away', i, true);
      drop(id, 'leftgame');
    }
    function remove(id) {      // permanent exit outside a running match; no return via the old ticket
      const i = seatOf(id), p = person(id); here.delete(id); empty(); frames.delete(id); data.people = data.people.filter(x => x !== p);
      if (i >= 0) { data.seats[i] = data.phase === 'lobby' ? {} : { bot: 2, name: p.name, hue: data.seats[i].hue, left: true }; if (data.state) { data.state = { ...data.state, loose: alone(data.seats) }; const { state } = data; weigh(); if (data.state !== state) { data.n++; for (const x of here) tellGame(x, false); } } }
      pass();
      if (!data.people.length) { for (const k of data.door) away(k.id, 'gone'); room.closed = true; return; }
      if (data.host === id) data.host = (data.people.find(x => here.has(x.id)) || data.people[0]).id;
    }

    // ---- messages
    function spent() { const t = now(); if (t - data.day >= 86_400_000) { data.day = t; data.changes = data.lobby = 0; data.asks = {}; for (const p of data.people) delete p.used; } return data.changes >= CHANGES; }
    function out(id, why) { drop(id, why); lost(id); }
    function receive(id, raw) {
      if (outside(id)) return out(id, 'bad');      // at the door there is nothing to say
      const p = person(id), t = now(); if (!p || !here.has(id)) return;
      const f = frames.get(id); if (!f || t - f.from >= FRAMES_IN) frames.set(id, { from: t, count: 1 }); else if (++f.count > T.frames) return out(id, 'busy');
      if (spent() || p.used >= SHARE) return out(id, 'busy'); const m = read(raw); if (!m) return out(id, 'bad');
      const no = (why, text) => send(id, { t: 'no', id: m.id, why, text });
      if (!Number.isSafeInteger(m.id) || m.id < 1) return no('bad');
      if (m.id <= p.done) return send(id, { t: 'ok', id: m.id });      // sent again after a lost connection: it was done already
      if (!Object.hasOwn(DO, m.t)) return no('bad'); const guest = data.phase === 'lobby' && data.host !== id; if (guest && m.t !== 'leave' && data.lobby >= LOBBY) return no('busy');
      let same = false; try { same = DO[m.t](id, m, p) === false; } catch (e) {
        if (e instanceof Refused) return no(e.why, e.message);
        if (/^Illegal move: /.test(e?.message)) return no('move', e.message.slice(14));
        fault(`message ${m.t}`, e); return no('bad');
      }
      p.done = m.id; if (!same) { data.changes++; if (guest) data.lobby = (data.lobby || 0) + 1; else p.used = (p.used || 0) + 1; touch(); }      // what changed nothing costs nothing
      if (here.has(id)) send(id, { t: 'ok', id: m.id });
    }
    const inLobby = () => need(data.phase === 'lobby', 'started'), hostOnly = id => need(data.host === id, 'host'), seatNo = i => { need(Number.isInteger(i) && i >= 0 && i < data.seats.length, 'bad'); return data.seats[i]; };
    function colour(i, hue) {
      need(isHue(hue), 'bad'); if (data.seats[i].hue === hue) return false;
      const next = dye(data.seats, i, hue); need(next[i].hue === hue, 'hue'); data.seats = next; tellRoom();
    }
    const names = () => [...data.people.map(p => p.name), ...data.seats.filter(s => s.bot !== undefined).map(s => s.name)], drawn = () => botNames(1, names(), random, data.lang)[0];
    function rename() { const has = new Set(data.people.map(p => p.name.toLowerCase())); data.seats = data.seats.map(s => s.bot !== undefined && has.has(s.name.toLowerCase()) ? { ...s, ...drawn() } : s); }      // a person came with the name of a bot: the bot gets another one
    // The bots get names in the language of the host's phone, which comes with the messages that may draw one (seat, again). A phone from before that sends none: Polish, as it was.
    const tongue = m => { if (Object.hasOwn(BOTS, m.lang)) data.lang = m.lang; };
    const DO = {      // false: nothing has changed
      name(id, m, p) { inLobby(); if (cleanName(m.name) === p.name) return false; p.name = cleanName(m.name); rename(); tellRoom(); },
      sit(id, m) { inLobby(); const s = seatNo(m.seat); need(!s.who && s.bot === undefined, 'taken'); const old = seatOf(id), { hue } = data.seats[old] || {}; if (old >= 0) data.seats[old] = {}; data.seats[m.seat] = { who: id }; data.seats = dye(data.seats, m.seat, hue); tellRoom(); },
      hue(id, m) {      // everybody chooses their own colour, from those no other person has; of two who want the same one the first gets it
        inLobby(); const i = seatOf(id); need(i >= 0, 'seat'); return colour(i, m.hue);
      },
      botHue(id, m) {
        inLobby(); hostOnly(id); const s = seatNo(m.seat); need(s.bot !== undefined, 'seat'); return colour(m.seat, m.hue);
      },
      stand(id) { inLobby(); const i = seatOf(id); need(i >= 0, 'seat'); data.seats[i] = {}; tellRoom(); },
      seat(id, m) {      // the host puts a bot on a seat or takes it away. A seat a person has taken in the meantime stays theirs: people are removed by name, see out
        inLobby(); hostOnly(id); const s = seatNo(m.seat); need(m.bot === null || [0, 1, 2, 3, 4].includes(m.bot), 'bad'); need(!s.who, 'taken'); if ((s.bot ?? null) === m.bot) return false;
        tongue(m); data.seats[m.seat] = {}; if (m.bot !== null) { data.seats[m.seat] = { ...(s.bot === undefined ? drawn() : s), bot: m.bot }; data.seats = dye(data.seats, m.seat); } tellRoom();
      },
      out(id, m) {      // the host removes this very person from the room, on whatever seat or on none; with ban for good
        if (!playing()) inLobby();
        hostOnly(id); need(Number.isInteger(m.who) && (m.ban === undefined || typeof m.ban === 'boolean'), 'bad'); need(m.who !== id, 'seat'); const p = person(m.who); if (!p) return false;      // has left in the meantime
        if (playing()) {
          const i = seatOf(p.id); need(i >= 0 && !R.watching(data.state, i), 'seat');
          const old = data.state, s = R.removePlayer({ ...old, rng: random() | 0 }, i);
          const { hue } = data.seats[i]; data.seats[i] = { removed: true, name: p.name, hue, left: true };
          here.delete(p.id); frames.delete(p.id); data.people = data.people.filter(x => x !== p);
          if (m.ban) ban(p.ticket); drop(p.id, m.ban ? 'banned' : 'removed');
          updateGame(old, { ...s, loose: activeAlone(s) }, 'removed', i, true);
          return;
        }
        if (m.ban) ban(p.ticket); drop(p.id, m.ban ? 'banned' : 'removed'); remove(p.id); tellRoom();
      },
      skip(id, m) {
        hostOnly(id); need(playing(), 'phase'); seatNo(m.seat); need(Number.isInteger(m.round), 'bad');
        const old = data.state;
        if (m.seat !== old.turn || m.round !== old.round || m.step !== old.start?.step || old.skipped) return false;
        updateGame(old, R.skipTurn({ ...old, rng: random() | 0 }, old.turn), 'skip', old.turn);
      },
      lock(id, m) { inLobby(); hostOnly(id); need(typeof m.on === 'boolean', 'bad'); if (!!data.locked === m.on) return false; data.locked = m.on; if (m.on) for (const k of data.door) away(k.id, 'locked'); tellRoom(); },      // nobody new may knock, not even in the next game, until the host unlocks it; who is in the room may come back
      let(id, m) {      // the host answers somebody at the door. A refusal alone only makes them wait a little before they may ask again
        inLobby(); hostOnly(id); need(typeof m.in === 'boolean' && (m.ban === undefined || typeof m.ban === 'boolean'), 'bad'); const k = outside(m.who); if (!k) return false;      // gone in the meantime
        if (!m.in) { const no = data.asks[k.ticket]?.no || 0; note(k.ticket, { no: no + 1, till: now() + Math.min(T.never, T.again * 2 ** no) }); if (m.ban) ban(k.ticket); away(k.id, m.ban ? 'banned' : 'refused'); return tellRoom(); }
        const i = place(); need(i >= 0, 'full'); tongue(m); away(k.id); data.people.push({ id: k.id, name: k.name, ticket: k.ticket, done: 0, gone: null }); here.add(k.id); data.seats[i] = { who: k.id }; data.seats = dye(data.seats, i, k.hue); rename(); arrive(k.id);
      },
      set(id, m) {
        inLobby(); hostOnly(id); need(m.set && typeof m.set === 'object' && !Array.isArray(m.set), 'bad'); const next = { ...data.set };
        for (const [k, v] of Object.entries(m.set)) { need(k === 'seed' ? Number.isInteger(v) && v >= 1 && v <= 1e6 : k === 'own' ? v === null || R.prices('wlasne', v) : k === 'values' ? v === null || R.worths('wlasne', v) : Object.hasOwn(ALLOWED, k) && ALLOWED[k].includes(v), 'bad'); next[k] = v; }
        need(R.prices(next.costs, next.own) && R.worths(next.scoring, next.values), 'bad'); if (Object.keys(next).every(k => JSON.stringify(next[k]) === JSON.stringify(data.set[k]))) return false; data.set = next; tellRoom();
      },
      start(id) {
        inLobby(); hostOnly(id); need(seatOf(id) >= 0, 'seat'); const seats = data.seats.filter(s => s.who || s.bot !== undefined), { trade, tales, awards, thief, knights, market, costs, own, scoring, values, early, clock: limit, pace, more, visible, even, toll, gifts, ...land } = data.set; need(seats.length >= 2, 'players'); need(R.target(land.size, seats.length), 'crowded'); for (const k of data.door) away(k.id, 'started');
        const state = R.create({ map: { ...Map_.make(land), back: Map_.backs[random() % Map_.backs.length] }, players: seats.length, target: R.target(land.size, seats.length, more, data.set), tradeRule: trade, tales, awards, thief, knights, market, costs, own, scoring, values, early, visible, even, toll, gifts, clock: limit, loose: alone(seats), seed: random(), first: random() % seats.length });
        for (const p of [...data.people]) if (!seats.some(s => s.who === p.id)) { drop(p.id, 'started'); remove(p.id); }
        Object.assign(data, { seats, state, phase: 'game', n: data.n + 1, at: now(), pause: T.show, waited: 0, talked: '', held: null, votes: null, clock: clock.follow(null, state, now(), T.show), took: null }); pass(T.show); tellRoom(); for (const x of here) tellGame(x, true);
      },
      move(id, m) { need(playing(), 'phase'); const seat = seatOf(id); need(m.move && typeof m.move === 'object' && !Array.isArray(m.move), 'bad'); play(seat, m.move); },
      // Somebody is putting an offer together during a bot's turn: the bot waits, once a turn for everybody and T.offer at most. on: false = done, it may go on. With a clock the turn ends in any case when its time is over.
      hold(id, m) {
        need(playing(), 'phase'); need(typeof m.on === 'boolean', 'bad'); const seat = seatOf(id); need(!R.watching(data.state, seat), 'phase'); const turn = turnNow(), held = data.held?.turn === turn ? data.held.seats : {};
        if (m.on ? !botAt(data.state.turn) || seat in held : !(held[seat] > now())) return false; data.held = { turn, seats: { ...held, [seat]: m.on ? now() + T.offer : 0 } }; pass();
      },
      vote(id, m) { need(data.votes, 'phase'); need(typeof m.yes === 'boolean' && asking(id).may, 'bad'); if (data.votes[id] === m.yes) return false; data.votes = { ...data.votes, [id]: m.yes }; tellRoom([id, data.host]); },
      on(id) {      // the host: the others play on
        hostOnly(id); need(data.votes, 'phase'); const state = R.proceed({ ...data.state, rng: random() | 0 }); Object.assign(data, { state, votes: null, phase: 'game', n: data.n + 1, at: now(), pause: T.show, held: null, clock: clock.follow(null, state, now()) }); weigh(); tellRoom(); for (const x of here) tellGame(x, false);
      },
      stop(id) {      // the host: that was it, right after the win or later, while the others play on
        hostOnly(id); if (data.votes) closed(); else { need(playing() && data.state.won, 'phase'); data.state = R.stop(data.state); weigh(); } data.n++; for (const x of here) tellGame(x, false); tellRoom();
      },
      again(id, m) { hostOnly(id); need(data.phase === 'over', 'phase'); tongue(m); data.phase = 'lobby'; data.state = data.clock = data.took = data.votes = null; for (const s of data.seats) delete s.missed; data.seats = table(data.seats.map(s => s.left ? {} : s)); for (const s of data.seats) if (s.bot !== undefined) delete s.name; data.seats = data.seats.map(s => s.bot === undefined ? s : { ...drawn(), bot: s.bot, hue: s.hue }); tellRoom(); },      // a new game, new bots
      leave(id) {
        if (playing() && seatOf(id) >= 0) return suspend(id);
        drop(id, 'left'); remove(id); tellRoom();
      },
    };

    // ---- the game
    const turnNow = () => `${data.state.round},${data.state.turn}`;
    const pondered = (o, seat) => (data.asked?.[o.id] ?? data.at) + muse(o, seat, o.to.some(p => !botAt(p)), T, quick()[0]);
    const heldTill = () => data.held?.turn === turnNow() ? Math.max(0, ...Object.entries(data.held.seats).map(([i, t]) => here.has(data.seats[i].who) ? t : 0)) : 0;
    // How long everybody takes is counted here, not on the phones: a phone in a pocket sees nothing of the others' turns. It runs while the one on turn is there (and somebody looks on), not while a bot waits for an offer a person puts together.
    function pass(air = 0) { const s = data.state; if (!s) return; const bot = botAt(s.turn); data.took = took.step(data.took, s, now(), playing() && !needsPlayers(s) && here.size > 0 && (bot ? heldTill() <= now() : here.has(data.seats[s.turn].who)) && took.counts(s, bot), air); }
    function play(seat, move) {      // throws when the rules forbid it, and then nothing has changed
      const old = data.state;
      // New chance for every move: the engine's own numbers follow from 32 bits, which a patient player could work out from the dice seen so far.
      updateGame(old, R.apply({ ...old, rng: random() | 0 }, { ...move, player: seat }), move.type, seat);
    }
    function syncClock(s, air = 0) {
      const t = now(), c = clock.follow(data.clock, s, t, air);
      data.clock = here.size && !needsPlayers(s) ? clock.go(c, t) : clock.stop(c, t);
    }
    function rememberGame(s, air = 0) {
      data.state = s; data.n++;
      data.asked = Object.fromEntries(s.offers.map(o => [o.id, data.asked?.[o.id] ?? now()]));
      if (!s.over) syncClock(s, air);
      room.dirty = true;
    }
    function updateGame(old, s, type, seat, seatsChanged = false) {
      const air = type === 'roll' ? T.show : 0;
      rememberGame(s, air); data.changes++;
      if (type !== 'wish') {
        data.at = now();
        data.pause = s.phase === 'start' && type === 'build' ? openingPause(data.set.pace, !!s.start.from)
          : Math.round(['roll', 'thief', 'take'].includes(type) ? T.show * (botAt(seat) ? quick()[1] : 1) : T.pause * quick()[0]);
      }
      weigh(); pass(air); for (const id of here) tellGame(id, false, s.map !== old.map); if (seatsChanged || !playing()) tellRoom();
    }
    function think(seat, sure = true, expired = null) {      // a bot's move; if the bot fails, any simple legal move keeps the game going
      let m = null; const v = R.view(data.state, seat); try { m = B.choose(v, data.seats[seat].bot ?? 2, false, expired); if (m || !sure) return m; } catch (e) { fault('bot', e); if (!sure) return null; }
      return simple(R.legal(v, seat));
    }
    function byBot(seat, move) { try { play(seat, move); } catch (e) { fault('bot move', e); play(seat, simple(R.legal(R.view(data.state, seat), seat))); } }
    // Whom the game waits for, and when it goes on without them: at the end of their time; for somebody without a connection sooner, but no bot ever plays for them. Whoever comes back has all the time again that the clock still shows.
    function due() {
      if (!playing() || !here.size || needsPlayers(data.state)) return []; const s = data.state, c = data.clock, side = sided(s);
      return (side ? s.pending : [s.turn]).filter(i => !botAt(i)).map(i => {
        const { gone } = person(data.seats[i].who), end = clock.ends(c), since = Math.max(c.began, gone); if (gone === null) return { i, at: end };
        return { i, at: Math.max(c.from, Math.min(end, side ? Math.max(c.began, gone + T.brief) + T.quick : data.seats[i].missed >= 2 ? since + T.quick : s.clock ? Infinity : since + T.away)) };
      });
    }
    // An offer to somebody who is away counts as a no.
    function deaf() { const l = data.state.offers.flatMap(o => o.to.flatMap(i => { const p = !o.answers[i] && !botAt(i) && person(data.seats[i].who); return p && p.gone !== null ? [{ at: Math.max(data.at + data.pause, p.gone + T.brief), seat: i, deaf: o.id }] : []; })); return R.acting(data.state) ? l : []; }
    function job() {      // what has to happen next without anybody's message, and when
      if (!playing() || !here.size || needsPlayers(data.state)) return null;      // nobody looks on, or too few seats can play
      const over = Math.min(...due().map(x => x.at)); return [bots(), ...deaf(), over < Infinity ? { at: over, late: true } : null].reduce((a, x) => x && (!a || x.at < a.at) ? x : a, null);
    }
    const owes = i => data.state.offers.some(o => o.to.includes(i) && !o.answers[i]);
    function bots() {
      const s = data.state, list = R.waiting(s), soon = Math.min(data.at + data.pause, clock.ends(data.clock)), seats = data.seats.map((_, i) => i), main = R.acting(s), asked = list.find(i => botAt(i) && (!main || i !== s.turn || owes(i)));      // the bot on turn answers together with the others, too, and does not wait for whoever has asked it
      if (asked !== undefined && !main) return { at: soon, seat: asked };
      if (asked !== undefined) return s.offers.flatMap(o => o.to.filter(i => botAt(i) && !o.answers[i]).map(i => ({ at: Math.min(pondered(o, i), clock.ends(data.clock)), seat: i }))).reduce((a, x) => x.at < a.at ? x : a);      // every bot thinks for a time of its own, all at once
      const read = main && s.offers.find(o => o.from !== s.turn && botAt(o.from) && o.to.every(p => o.answers[p]));      // every answer is in: the bot takes one or gives its offer up
      if (read) return { at: soon, seat: read.from, read: read.id };
      if (s.phase === 'main' && (R.everyone(s) || !botAt(s.turn)) && data.talked !== turnNow() && seats.some(i => i !== s.turn && botAt(i))) return { at: soon, talk: seats.filter(i => i !== s.turn && botAt(i)) };
      if (!main || !botAt(s.turn)) return null;
      // A bot's turn waits a while for a person who has an offer to answer, or an answer to their own offer to take.
      const open = s.offers.some(o => o.id > data.waited && (o.to.some(p => !o.answers[p] && !botAt(p)) || o.from !== s.turn && here.has(data.seats[o.from].who) && Object.values(o.answers).some(a => a !== 'nie'))); return { at: Math.max(soon, Math.min(clock.ends(data.clock), Math.max(open ? data.at + T.offer : soon, heldTill()))), seat: s.turn, waited: open };
    }
    function late() {      // their time is over
      const s = data.state, t = now(), limit = data.clock.key;
      for (const { i, at } of due()) {
        if (at > t || data.clock.key !== limit) continue; const m = clock.late(R.view(data.state, i)), seat = data.seats[i], { gone } = person(seat.who);
        if (gone !== null && (m.type === 'end' || s.phase === 'start' && m.kind === 'droga')) seat.missed = (seat.missed || 0) + 1; byBot(i, m);
      }
    }
    function step(j) {
      if (j.late) return late(); if (j.deaf) return play(j.seat, { type: 'refuse', offer: j.deaf }); const s = data.state;
      if (j.talk) { data.talked = turnNow(); room.dirty = true; for (const i of j.talk) { if (data.state.phase !== 'main') break; const m = think(i, false); if (m) byBot(i, m); } return; }
      if (j.read) { const m = think(j.seat, false); return byBot(j.seat, m?.type === 'take' ? m : { type: 'cancel', offer: j.read }); }
      if (j.waited) { data.waited = s.nextOffer - 1; room.dirty = true; const own = s.offers.find(o => o.from === j.seat && o.to.some(p => !o.answers[p] && !botAt(p))); if (own) { const m = think(j.seat, true, own.id); return byBot(j.seat, m.type === 'take' ? m : { type: 'cancel', offer: own.id }); } }      // people had their time to answer
      byBot(j.seat, think(j.seat));
      for (let i = 0; i < 12; i++) {      // further bots that answer an offer, or give their goods away or swap one after a seven, do it at once, together
        const k = job(); if (!k || k.talk || k.late || k.deaf || k.waited || k.read || k.at > now() && R.acting(data.state) || R.acting(data.state) && k.seat === data.state.turn && !owes(k.seat) || !R.acting(data.state) && !['market', 'discard'].includes(data.state.phase)) return;
        const m = think(k.seat); if (!['accept', 'counter', 'refuse', 'discard', 'market'].includes(m.type)) return; byBot(k.seat, m);
      }
    }
    const hostGone = () => { const h = person(data.host); return h && h.gone !== null && here.size ? h.gone + T.host : Infinity; };
    const life = () => data.phase === 'lobby' ? T.lobby : T.age;
    function next() { return Math.min(data.seen + life(), hostGone(), ...data.door.map(k => k.at + T.door), job()?.at ?? Infinity); }
    function tick() {
      const t = now(); if (t >= data.seen + life()) { for (const id of room.here()) drop(id, 'gone'); room.closed = true; return; }
      if (t >= hostGone()) { data.host = data.people.find(p => here.has(p.id)).id; room.dirty = true; tellRoom(); }
      if (data.door.some(k => t >= k.at + T.door)) { for (const k of data.door) if (t >= k.at + T.door) away(k.id, 'nobody'); tellRoom(); }
      const j = job(); if (!j || t < j.at) return;
      if (spent()) { for (const id of [...here]) out(id, 'busy'); return; } step(j);
    }
    return room;
  }
  root.OstojaRoom = { MAX_SEATS, table, muse, simple, openingPause, clock, took, BOTS, botNames, VERSION, HUES, isHue, CODE, newTicket, LETTERS, TIMES, MAX_TEXT, make, shift, open, read, cleanName, newCode };
})(globalThis);
