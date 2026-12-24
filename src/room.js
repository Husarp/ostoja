// One online room: who sits where, the running game, bots, lost phones. No Cloudflare, no sockets, no timers in here:
// a host carries the messages. On the server that is AppRelay/src/ostoja.js; over Bluetooth later it is one of the phones.
// The host calls hello() for the first message of a connection, then arrive(), receive(), lost(); it calls tick() at the time next() names,
// and stores `data` (plain JSON) whenever `dirty` is set. Every phone gets only OstojaRules.view() of its own seat.
// Needs map.js, ui/moves.js, rules.js, bots.js.
(root => {
  const R = root.OstojaRules, B = root.OstojaBots, Map_ = root.OstojaMap;
  const VERSION = 4;      // raise it whenever rules, map making or messages change so that an old phone and a new server no longer understand each other
  const LETTERS = 'ACDEFGHJKMNPRTUWXY3479', CODE = new RegExp(`^[${LETTERS}]{6}$`), TICKET = /^[0-9a-f]{32}$/;      // no 0 O Q, 1 I L, 2 Z, 5 S, 6, 8 B, V
  // First names for the computer players; she: which form of a verb goes with the name ("zbudowała", "zbudował").
  const BOTS = [...['Ania', 'Basia', 'Ewa', 'Gosia', 'Hania', 'Julia', 'Kasia', 'Magda', 'Marta', 'Monika', 'Ola', 'Zosia'].map(name => ({ name, she: true })), ...['Bartek', 'Janek', 'Krzysiek', 'Kuba', 'Marek', 'Michał', 'Olek', 'Paweł', 'Piotrek', 'Staszek', 'Tomek', 'Wojtek'].map(name => ({ name, she: false }))];
  const SET = { size: 'duza', shape: 'losowa', deal: 'rowny', costs: 'klasyczne', own: null, early: false, trade: 'tura', tales: true, awards: true, thief: false, knights: false, market: true };
  const ALLOWED = { size: Object.keys(Map_.SIZES), shape: Map_.SHAPES, deal: ['rowny', 'losowy'], costs: [...Object.keys(root.OstojaMoves.COSTS), 'wlasne'], early: [true, false], trade: ['tura', 'wszyscy'], tales: [true, false], awards: [true, false], thief: [true, false], knights: [true, false], market: [true, false] };
  const MAX_TEXT = 2048, MAX_PEOPLE = 12, MAX_SEATS = 6, FRAMES_IN = 10_000, CHANGES = 10_000;      // CHANGES: how many moves and changes one room may make a day, about ten long games
  const TIMES = { pause: 900, show: 2000, offer: 20_000, away: 60_000, host: 300_000, age: 7 * 86_400_000, lobby: 86_400_000, frames: 40 };      // bot's pause; pause after dice, thief, trade; how long a bot waits for answers, and for somebody who is just putting an offer together; when a bot takes a seat over; when another person becomes host; when a started game nobody comes to goes away, and a room still waiting for its game; frames: messages one phone may send in ten seconds

  const number = () => root.crypto.getRandomValues(new Uint32Array(1))[0];
  const newTicket = () => [...root.crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  function newCode() { let code = ''; const top = 256 - 256 % LETTERS.length; while (code.length < 6) for (const b of root.crypto.getRandomValues(new Uint8Array(12))) if (b < top && code.length < 6) code += LETTERS[b % LETTERS.length]; return code; }
  // Names for this many bots, drawn at random: all different, and none that somebody at the table has already.
  function botNames(count, taken = [], random = number) { const has = new Set(taken.map(n => String(n).toLowerCase())), left = BOTS.filter(b => !has.has(b.name.toLowerCase())); return Array.from({ length: count }, () => ({ ...left.splice(random() % left.length, 1)[0] })); }
  // Letters, digits and a few harmless signs only, so a name can never carry markup or invisible characters.
  const cleanName = name => (typeof name === 'string' ? [...name.slice(0, 200).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim() : '') || 'Gracz';
  function read(raw) { if (typeof raw !== 'string' || raw.length > MAX_TEXT) return null; try { const m = JSON.parse(raw); return m && typeof m === 'object' && !Array.isArray(m) && typeof m.t === 'string' ? m : null; } catch { return null; } }
  class Refused extends Error { constructor(why, text = '') { super(text || why); this.why = why; } }
  const need = (ok, why, text) => { if (!ok) throw new Refused(why, text); };

  const simple = all => all.find(x => ['end', 'refuse', 'market', 'discard', 'cancel'].includes(x.type)) || all[0];      // a move that always brings the game on (app.js, too)

  function make({ code, name, now = Date.now() }) {      // a new room; its maker is the host and sits on the first seat
    const ticket = newTicket();
    return { ticket, data: { v: VERSION, code, host: 1, nextId: 2, people: [{ id: 1, name: cleanName(name), ticket, done: 0, gone: now }], seats: [{ who: 1 }, {}, {}, {}], set: { ...SET, seed: 1 + number() % 1e6 }, phase: 'lobby', n: 0, state: null, at: now, pause: 0, waited: 0, talked: '', seen: now, day: now, changes: 0 } };
  }

  // send(personId, message), drop(personId, why): given by the host. fault(place, error): something broke inside; the text holds no player data.
  function open(data, { send, drop = () => {}, fault = () => {}, now = Date.now, random = number, times = {} }) {
    const T = { ...TIMES, ...times }, frames = new Map(), here = new Set(data.people.filter(p => p.gone === null).map(p => p.id));
    const room = { data, dirty: false, closed: false, hello, arrive, receive, lost, tick, next, here: () => [...here] };
    const person = id => data.people.find(p => p.id === id), seatOf = id => data.seats.findIndex(s => s.who === id), touch = () => { data.seen = now(); room.dirty = true; };
    const botAt = i => { const s = data.seats[i]; return s.bot !== undefined || !!s.auto; }, playing = () => data.phase === 'game';

    // ---- what the phones are told
    function lobby() {      // public things only: no tickets
      const t = now();
      return { t: 'room', code: data.code, phase: data.phase, host: data.host, set: data.set, people: data.people.map(p => ({ id: p.id, name: p.name, here: here.has(p.id) })),
        seats: data.seats.map(s => { if (s.bot !== undefined) return { bot: s.bot, name: s.name, ...(s.she === undefined ? {} : { she: s.she }) }; if (!s.who) return {}; const p = person(s.who); return { who: p.id, name: p.name, here: here.has(p.id), auto: !!s.auto, ...(playing() && p.gone !== null && !s.auto ? { botIn: Math.max(0, p.gone + T.away - t) } : {}) }; }) };
    }
    const tellRoom = () => { const m = lobby(); for (const id of here) send(id, m); };
    function tellGame(id, whole, mapNew) {      // the fields and harbours never change, so they go out only once per connection
      const seat = seatOf(id); if (!data.state || seat < 0) return;
      const { map, ...rest } = R.view(data.state, seat);
      send(id, { t: 'view', n: data.n, view: whole ? { ...rest, map } : mapNew ? { ...rest, map: { roads: map.roads, houses: map.houses } } : rest });
    }

    // ---- coming and going
    // First message of a connection: gives { id } or { bye: reason }. The ticket is a phone's private random key, made by the phone itself, so that joining twice after a lost answer is still one person.
    function hello(m) {
      if (m?.t !== 'hello') return { bye: 'bad' };
      if (m.v !== VERSION) return { bye: 'version' }; if (data.v !== VERSION) return { bye: 'gone' };
      if (typeof m.ticket !== 'string' || !TICKET.test(m.ticket)) return { bye: 'bad' };
      const known = data.people.find(p => p.ticket === m.ticket); if (known) return { id: known.id }; if (m.join !== true) return { bye: 'gone' };
      if (spent()) return { bye: 'busy' };
      if (data.phase !== 'lobby') return { bye: 'started' };
      const free = data.seats.findIndex(s => !s.who && s.bot === undefined); if (free < 0 || data.people.length >= MAX_PEOPLE) return { bye: 'full' };
      const p = { id: data.nextId++, name: cleanName(m.name), ticket: m.ticket, done: 0, gone: now() }; data.people.push(p); data.seats[free] = { who: p.id }; rename(); data.changes++; touch(); return { id: p.id };
    }
    function arrive(id) {      // the connection of this person is up
      const p = person(id), t = now(); if (!p) return;
      if (!here.size) { for (const o of data.people) if (o !== p) o.gone = t; data.at = t; }      // everybody was away: the others get their full time to come back, too
      here.add(id); p.gone = null; const s = data.seats[seatOf(id)]; if (s) delete s.auto; touch();
      send(id, { t: 'welcome', v: VERSION, code: data.code, me: id, n: data.n, done: p.done }); tellRoom(); tellGame(id, true);
    }
    function lost(id) { const p = person(id); if (!here.delete(id) || !p) return; p.gone = now(); touch(); tellRoom(); }
    function remove(id) {      // for good; in a running game a bot keeps the seat
      const i = seatOf(id), p = person(id); here.delete(id); frames.delete(id); data.people = data.people.filter(x => x !== p);
      if (i >= 0) data.seats[i] = data.phase === 'lobby' ? {} : { bot: 1, name: p.name, left: true };
      if (!data.people.length) { room.closed = true; return; }
      if (data.host === id) data.host = (data.people.find(x => here.has(x.id)) || data.people[0]).id;
    }

    // ---- messages
    function spent() { const t = now(); if (t - data.day >= 86_400_000) { data.day = t; data.changes = 0; } return data.changes >= CHANGES; }
    function out(id, why) { drop(id, why); lost(id); }
    function receive(id, raw) {
      const p = person(id), t = now(); if (!p || !here.has(id)) return;
      const f = frames.get(id); if (!f || t - f.from >= FRAMES_IN) frames.set(id, { from: t, count: 1 }); else if (++f.count > T.frames) return out(id, 'busy');
      if (spent()) return out(id, 'busy'); const m = read(raw); if (!m) return out(id, 'bad');
      const no = (why, text) => send(id, { t: 'no', id: m.id, why, text });
      if (!Number.isSafeInteger(m.id) || m.id < 1) return no('bad');
      if (m.id <= p.done) return send(id, { t: 'ok', id: m.id });      // sent again after a lost connection: it was done already
      if (!Object.hasOwn(DO, m.t)) return no('bad');
      try { DO[m.t](id, m, p); } catch (e) {
        if (e instanceof Refused) return no(e.why, e.message);
        if (/^Illegal move: /.test(e?.message)) return no('move', e.message.slice(14));
        fault(`message ${m.t}`, e); return no('bad');
      }
      p.done = m.id; data.changes++; touch(); if (here.has(id)) send(id, { t: 'ok', id: m.id });
    }
    const inLobby = () => need(data.phase === 'lobby', 'started'), hostOnly = id => need(data.host === id, 'host'), seatNo = i => { need(Number.isInteger(i) && i >= 0 && i < data.seats.length, 'bad'); return data.seats[i]; };
    const names = () => [...data.people.map(p => p.name), ...data.seats.filter(s => s.bot !== undefined).map(s => s.name)], drawn = () => botNames(1, names(), random)[0];
    function rename() { const has = new Set(data.people.map(p => p.name.toLowerCase())); data.seats = data.seats.map(s => s.bot !== undefined && has.has(s.name.toLowerCase()) ? { ...s, ...drawn() } : s); }      // a person came with the name of a bot: the bot gets another one
    const DO = {
      name(id, m, p) { inLobby(); p.name = cleanName(m.name); rename(); tellRoom(); },
      sit(id, m) { inLobby(); const s = seatNo(m.seat); need(!s.who && s.bot === undefined, 'taken'); const old = seatOf(id); if (old >= 0) data.seats[old] = {}; data.seats[m.seat] = { who: id }; tellRoom(); },
      stand(id) { inLobby(); const i = seatOf(id); need(i >= 0, 'seat'); data.seats[i] = {}; tellRoom(); },
      seat(id, m) {      // the host puts a bot on a seat or empties it; a person who sat there is out of the room
        inLobby(); hostOnly(id); const s = seatNo(m.seat); need(m.bot === null || [0, 1, 2].includes(m.bot), 'bad'); need(s.who !== id, 'seat');
        if (s.who) { drop(s.who, 'removed'); remove(s.who); }
        data.seats[m.seat] = {}; if (m.bot !== null) data.seats[m.seat] = { ...(s.bot === undefined ? drawn() : s), bot: m.bot }; tellRoom();
      },
      seats(id, m) { inLobby(); hostOnly(id); need(Number.isInteger(m.count) && m.count >= 2 && m.count <= MAX_SEATS, 'bad'); need(!data.seats.slice(m.count).some(s => s.who), 'taken'); data.seats = Array.from({ length: m.count }, (_, i) => data.seats[i] || {}); tellRoom(); },
      set(id, m) {
        inLobby(); hostOnly(id); need(m.set && typeof m.set === 'object' && !Array.isArray(m.set), 'bad'); const next = { ...data.set };
        for (const [k, v] of Object.entries(m.set)) { need(k === 'seed' ? Number.isInteger(v) && v >= 1 && v <= 1e6 : k === 'own' ? v === null || R.prices('wlasne', v) : Object.hasOwn(ALLOWED, k) && ALLOWED[k].includes(v), 'bad'); next[k] = v; }
        need(R.prices(next.costs, next.own), 'bad'); data.set = next; tellRoom();
      },
      start(id) {
        inLobby(); hostOnly(id); need(seatOf(id) >= 0, 'seat'); const seats = data.seats.filter(s => s.who || s.bot !== undefined), { trade, tales, awards, thief, knights, market, costs, own, early, ...land } = data.set; need(seats.length >= 2, 'players'); need(R.target(land.size, seats.length), 'crowded');
        const state = R.create({ map: Map_.make(land), players: seats.length, tradeRule: trade, tales, awards, thief, knights, market, costs, own, early, seed: random(), first: random() % seats.length });
        for (const p of [...data.people]) if (!seats.some(s => s.who === p.id)) { drop(p.id, 'started'); remove(p.id); }
        Object.assign(data, { seats, state, phase: 'game', n: data.n + 1, at: now(), pause: T.show, waited: 0, talked: '', held: null }); tellRoom(); for (const x of here) tellGame(x, true);
      },
      move(id, m) { need(playing(), 'phase'); const seat = seatOf(id); need(m.move && typeof m.move === 'object' && !Array.isArray(m.move), 'bad'); play(seat, m.move); },
      // Somebody is putting an offer together during a bot's turn: the bot waits, once a turn for everybody and T.offer at most. on: false = done, it may go on.
      hold(id, m) {
        need(playing(), 'phase'); need(typeof m.on === 'boolean', 'bad'); const seat = seatOf(id), turn = turnNow(); if (!m.on) return free(seat); if (data.held?.turn !== turn) data.held = { turn, seats: {} };
        if (seat !== data.state.turn && !(seat in data.held.seats)) data.held.seats = { ...data.held.seats, [seat]: now() + T.offer };
      },
      again(id) { hostOnly(id); need(data.phase === 'over', 'phase'); data.phase = 'lobby'; data.state = null; for (const s of data.seats) delete s.auto; data.seats = data.seats.map(s => s.left ? {} : s); for (const s of data.seats) if (s.bot !== undefined) delete s.name; data.seats = data.seats.map(s => s.bot === undefined ? s : { ...drawn(), bot: s.bot }); tellRoom(); },      // a new game, new bots
      leave(id) { drop(id, 'left'); remove(id); tellRoom(); },
    };

    // ---- the game
    const turnNow = () => `${data.state.round},${data.state.turn}`, free = seat => { if (data.held?.seats[seat]) data.held = { ...data.held, seats: { ...data.held.seats, [seat]: 0 } }; };
    const heldTill = () => data.held?.turn === turnNow() ? Math.max(0, ...Object.entries(data.held.seats).map(([i, t]) => here.has(data.seats[i].who) ? t : 0)) : 0;
    function play(seat, move) {      // throws when the rules forbid it, and then nothing has changed
      const old = data.state;
      // New chance for every move: the engine's own numbers follow from 32 bits, which a patient player could work out from the dice seen so far.
      const s = R.apply({ ...old, rng: random() | 0 }, { ...move, player: seat });
      data.state = s; data.n++; data.changes++; data.at = now(); data.pause = ['roll', 'thief', 'take'].includes(move.type) ? T.show : T.pause; room.dirty = true;
      if (s.over) data.phase = 'over'; for (const id of here) tellGame(id, false, s.map !== old.map); if (s.over) tellRoom();
    }
    function think(seat, sure = true) {      // a bot's move; if the bot fails, any simple legal move keeps the game going
      let m = null; const v = R.view(data.state, seat); try { m = B.choose(v, data.seats[seat].bot ?? 1); if (m || !sure) return m; } catch (e) { fault('bot', e); if (!sure) return null; }
      return simple(R.legal(v, seat));
    }
    function byBot(seat, move) { try { play(seat, move); } catch (e) { fault('bot move', e); play(seat, simple(R.legal(R.view(data.state, seat), seat))); } }
    function job() {      // what the bots have to do next, and when
      if (!playing() || !here.size) return null;      // nobody looks on: the game waits
      const s = data.state, list = R.waiting(s), soon = data.at + data.pause, seats = data.seats.map((_, i) => i), main = R.acting(s), asked = list.find(i => botAt(i) && !(main && i === s.turn));
      if (asked !== undefined) return { at: soon, seat: asked };
      const read = main && s.offers.find(o => o.from !== s.turn && botAt(o.from) && o.to.every(p => o.answers[p]));      // every answer is in: the bot takes one or gives its offer up
      if (read) return { at: soon, seat: read.from, read: read.id };
      if (s.phase === 'main' && s.tradeRule === 'wszyscy' && data.talked !== turnNow() && seats.some(i => i !== s.turn && botAt(i))) return { at: soon, talk: seats.filter(i => i !== s.turn && botAt(i)) };
      if (!main || !botAt(s.turn)) return null;
      // A bot's turn waits a while for a person who has an offer to answer, or an answer to their own offer to take.
      const open = s.offers.some(o => o.id > data.waited && (o.to.some(p => !o.answers[p] && !botAt(p)) || o.from !== s.turn && !botAt(o.from) && Object.values(o.answers).some(a => a !== 'nie'))); return { at: Math.max(open ? data.at + T.offer : soon, heldTill()), seat: s.turn, late: open };
    }
    function step(j) {
      const s = data.state;
      if (j.talk) { data.talked = turnNow(); room.dirty = true; for (const i of j.talk) { if (data.state.phase !== 'main') break; const m = think(i, false); if (m) byBot(i, m); } return; }
      if (j.read) { const m = think(j.seat, false); return byBot(j.seat, m?.type === 'take' ? m : { type: 'cancel', offer: j.read }); }
      if (j.late) { data.waited = s.nextOffer - 1; room.dirty = true; const own = s.offers.find(o => o.from === j.seat && o.to.some(p => !o.answers[p] && !botAt(p))); if (own) { const m = think(j.seat); return byBot(j.seat, m.type === 'take' ? m : { type: 'cancel', offer: own.id }); } }      // people had their time to answer
      byBot(j.seat, think(j.seat));
      for (let i = 0; i < 12; i++) {      // further bots that answer an offer, or give their goods away after a seven, do it at once, together
        const k = job(); if (!k || k.talk || k.late || k.read || R.acting(data.state) && k.seat === data.state.turn || !R.acting(data.state) && !['market', 'discard'].includes(data.state.phase)) return;
        const m = think(k.seat); if (!['accept', 'counter', 'refuse', 'discard'].includes(m.type) && !(m.type === 'market' && !m.give)) return; byBot(k.seat, m);
      }
    }
    const hostGone = () => { const h = person(data.host); return h && h.gone !== null && here.size ? h.gone + T.host : Infinity; };
    const seatsGone = () => playing() && here.size ? data.seats.flatMap((s, i) => s.who && !s.auto && person(s.who).gone !== null ? [{ i, at: person(s.who).gone + T.away }] : []) : [];
    const life = () => data.phase === 'lobby' ? T.lobby : T.age;
    function next() { return Math.min(data.seen + life(), hostGone(), job()?.at ?? Infinity, ...seatsGone().map(x => x.at)); }
    function tick() {
      const t = now(); if (t >= data.seen + life()) { for (const id of [...here]) drop(id, 'gone'); room.closed = true; return; }
      let told = false; if (t >= hostGone()) { data.host = data.people.find(p => here.has(p.id)).id; told = true; }
      for (const x of seatsGone()) if (t >= x.at) { data.seats[x.i].auto = true; told = true; } if (told) { room.dirty = true; tellRoom(); }
      const j = job(); if (!j || t < j.at) return;
      if (spent()) { for (const id of [...here]) out(id, 'busy'); return; } step(j);
    }
    return room;
  }
  root.OstojaRoom = { simple, BOTS, botNames, VERSION, CODE, newTicket, LETTERS, TIMES, MAX_TEXT, make, open, read, cleanName, newCode };
})(globalThis);
