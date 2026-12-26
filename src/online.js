// The phone's side of an online room: connects, comes back by itself after a lost connection, sends moves exactly once. No screen code.
// Needs room.js (version, code letters). Works in the browser, in the phone app and in Node.
//   const o = OstojaOnline.create({ url: 'https://...', store: localStorage, onchange: (state, what) => draw(state) });
// lang: () => 'pl' or 'en', the language of this phone: the bots of a room get names in the language of its host.
//   await o.host('Ola')  /  await o.join('ACDEFG', 'Ola')  /  await o.resume()      -> { ok: true } or { ok: false, why }; the words for why are in ui/words.js
// state.n: the number of the move the view shows; state.took: how long everybody took so far (room.js), undefined from a server that does not count it
// Also for the host: o.out(id, ban) removes a person from the room; o.skip(seat, round, step) skips the current turn; o.lock(true) lets nobody new knock (state.room.locked).
//   o.state = { status, code, me, seat, host, room, view, clock, error, door }      status: off, connecting, asking (at the door: the host has not let me in yet; door = { host: their name, here }), waiting (in the room), playing, lost (coming back by itself)
// onchange's `what` is 'status', 'room', 'view' or 'clock'. 'view' comes once per move, so view.last can be shown move by move; 'clock' once, when the last ten seconds begin.
// state.clock = { ends, of, seats }: the moment (by this phone's own Date.now(), however wrong it is) at which the game goes on without these seats, of how many ms; null = it waits as long as it takes.
// For the host state.room.door lists who asks to come in, the first one first: [{ id, name }]; o.let(id, true)  /  o.let(id, false, ban).
(root => {
  const ROOM = root.OstojaRoom, KEY = 'ostoja.online', ASKED = 'ostoja.asked', API = '/v1/ostoja/', TIMES = { ping: 20_000, silent: 45_000, answer: 10_000, wake: 4000, grace: 20_000, hush: 8000, retry: [500, 1000, 2000, 4000, 8000, 15_000, 30_000] }, TRIES = 4;

  function create({ url, store = null, lang = () => undefined, onchange = () => {}, Socket = root.WebSocket, fetch = root.fetch?.bind(root), times = {} }) {
    const T = { ...TIMES, ...times }, base = String(url).replace(/\/+$/, ''), box = f => { try { return f(); } catch { return null; } };      // the storage may be blocked
    const state = { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, clock: null, error: null, door: null };
    let ws = null, up = false, key = null, tries = 0, met = false, turn = 0, heard = 0, nextId = 1, n = 0, retry, beat, limit, last, queue = [], sent = false, entered = null, quiet, told = null;      // turn: counts entries, so that an answer to an older one is ignored; told: the room as the server said it last
    // A short break is not spoken of: somebody else is shown as gone only after `grace` without a connection (looking at a message takes less, the server acts for them after a minute at the earliest), so who is back
    // before was never gone; my own break is `brief` for `hush`, time for the first four tries to come back. The server and what it decides are as they were.
    const known = new Map();      // person -> { here: as shown, timer }
    const still = () => { for (const k of known.values()) { clearTimeout(k.timer); delete k.timer; } };
    function calm(m) {
      for (const p of m.people || []) {
        const k = known.get(p.id);
        if (!p.here && !p.away && k?.here) { k.timer ??= setTimeout(() => { known.set(p.id, { here: false }); state.room = calm(told); show('room'); }, T.grace); k.timer.unref?.(); }
        else { clearTimeout(k?.timer); known.set(p.id, { here: p.here }); }
      }
      const as = (id, x) => ({ ...x, here: known.get(id)?.here ?? x.here });
      return { ...m, people: m.people?.map(p => as(p.id, p)), seats: m.seats.map(s => s.who ? as(s.who, s) : s) };
    }

    const tell = what => onchange(state, what), status = (s, error = state.error) => { if (state.status === s && state.error === error) return; state.status = s; state.error = error; tell('status'); };
    function timed(m) {      // the server says how long is left, never when: only the way of the message is missing in it
      if (m.clock === undefined) return; clearTimeout(last); if (!m.clock) { state.clock = null; return; } const { left, of, seats } = m.clock; state.clock = { ends: Date.now() + left, of, seats };
      if (left > ROOM.clock.LAST) { last = setTimeout(() => tell('clock'), left - ROOM.clock.LAST); last.unref?.(); }
    }
    const saved = () => { const k = box(() => JSON.parse(store.getItem(KEY))); return k && typeof k.ticket === 'string' && ROOM.CODE.test(k.code) ? k : null; };
    const keep = k => box(() => k ? store.setItem(KEY, JSON.stringify(k)) : store.removeItem(KEY));
    // The ticket this phone used for a room stays, let in or not, for the last few rooms: so the room knows who asks once more.
    function ticketFor(code) { const l = box(() => JSON.parse(store.getItem(ASKED))), all = Array.isArray(l) ? l.filter(x => Array.isArray(x) && /^[0-9a-f]{32}$/.test(x[1])) : [], old = saved(), t = old?.code === code ? old.ticket : all.find(x => x[0] === code)?.[1] || ROOM.newTicket(); box(() => store.setItem(ASKED, JSON.stringify([[code, t], ...all.filter(x => x[0] !== code)].slice(0, 8)))); return t; }
    const settle = out => { entered?.(out); entered = null; };
    function cut() { still(); up = sent = false; clearTimeout(retry); clearTimeout(limit); clearInterval(beat); const old = ws; ws = null; if (old) { old.onopen = old.onmessage = old.onclose = old.onerror = null; box(() => old.close()); } }
    function finish(why) {      // out of the room, no coming back by itself
      cut(); clearTimeout(last); clearTimeout(quiet); known.clear(); state.brief = false; turn++; key = null; Object.assign(state, { code: null, me: null, seat: -1, host: false, room: null, view: null, clock: null, door: null }); const left = queue; queue = [];
      status('off', why); settle({ ok: false, why: why || 'left' }); for (const q of left) q.done({ ok: false, why: why || 'left' });
    }
    function failed(least = 0) {      // the connection broke or never came up
      cut(); clearTimeout(last); if (!key) return; tries++; if (!met && key.join && tries >= TRIES) return finish('network');
      const how = met || !key.join ? 'lost' : 'connecting'; if (how === 'lost' && state.status !== 'lost') hush(); status(how); const wait = Math.max(least, T.retry[Math.min(tries, T.retry.length) - 1]); retry = setTimeout(dial, wait * (.75 + Math.random() * .5));      // not all phones at the same moment
    }
    function hush() { state.brief = true; clearTimeout(quiet); quiet = setTimeout(() => { state.brief = false; tell('status'); }, T.hush); quiet.unref?.(); }
    function dial() {
      cut(); let s; try { s = new Socket(`${base.replace(/^http/, 'ws')}${API}socket?code=${key.code}`); } catch { return failed(); }
      ws = s; limit = setTimeout(failed, T.answer);
      s.onopen = () => s.send(JSON.stringify({ t: 'hello', v: ROOM.VERSION, name: key.name, ticket: key.ticket, ...(key.join ? { join: true, hue: key.hue } : {}) }));
      s.onclose = s.onerror = () => failed(); s.onmessage = e => { heard = Date.now(); if (e.data === 'pong') return; const m = box(() => JSON.parse(e.data)); if (m && Object.hasOwn(GOT, m.t)) GOT[m.t](m); };
    }
    function listen() { clearInterval(beat); heard = Date.now(); beat = setInterval(() => { if (Date.now() - heard > T.silent) failed(); else ping(); }, T.ping); }
    const ping = () => box(() => ws.send('ping'));
    const GOT = {
      wait(m) { clearTimeout(limit); tries = 0; if (state.status !== 'asking') listen(); state.door = { host: m.host, here: m.here }; state.status = 'asking'; state.error = null; tell('status'); },
      welcome(m) {
        clearTimeout(limit); clearTimeout(quiet); state.brief = false; up = met = true; tries = 0; n = m.n; nextId = Math.max(nextId, m.done + 1); key = { code: key.code, ticket: key.ticket, name: key.name }; keep(key); Object.assign(state, { code: m.code, me: m.me, door: null }); listen();
        const all = queue; queue = []; for (const [i, q] of all.entries()) if (i === 0 && q.id && m.done >= q.id) q.done({ ok: true }); else if (q.n !== m.n) q.done({ ok: false, why: 'late' }); else queue.push(q);      // done before the break; overtaken by the game; or still to do
        settle({ ok: true, code: m.code }); pump();
      },
      room(m) { told = m; state.room = calm(m); state.host = m.host === state.me; state.seat = m.seats.findIndex(s => s.who === state.me); if (m.phase !== 'game') state.clock = null; if (m.phase === 'lobby') state.view = null; timed(m); show('room'); },
      view(m) { const old = state.view, map = m.view.map ? { ...old?.map, ...m.view.map } : old?.map; if (!map?.cells) return failed(); n = state.n = m.n; state.took = m.took; state.view = { ...m.view, map }; timed(m); show('view'); },      // the fields stay the same object: the rules keep their tables by it
      ok(m) { answer(m.id, { ok: true }); }, no(m) { answer(m.id, { ok: false, why: m.why, text: m.text }); },
      bye(m) { if (m.why === 'leftgame') { keep(key); return finish(null); } if (m.why === 'busy' && (met || !key.join)) return failed(30_000); if (['gone', 'left', 'removed', 'started'].includes(m.why) || met && m.why === 'banned') keep(null); finish(m.why); },
    };
    function show(what) { state.status = state.room && state.room.phase !== 'lobby' && state.view ? 'playing' : 'waiting'; state.error = null; tell(what); }
    function answer(id, out) { if (queue[0]?.id !== id) return; const q = queue.shift(); sent = false; q.done(out); pump(); }
    function pump() { if (!up || sent || !queue.length) return; const q = queue[0]; q.id ??= nextId++; sent = true; const since = Date.now(), s = ws; box(() => ws.send(JSON.stringify({ ...q.body, id: q.id }))); const t = setTimeout(() => { if (ws === s && up && sent && queue[0] === q && heard <= since) failed(); }, T.wake); t.unref?.(); }      // one at a time, so the number alone says what was done. Not a word back for a while: the connection has died without saying so (a phone that changed its net); a new one brings the answer
    const ask = body => key ? new Promise(done => { queue.push({ body, n, done }); pump(); }) : Promise.resolve({ ok: false, why: 'gone' });
    function enter(k) { finish(null); key = k; met = false; tries = 0; n = 0; nextId = 1; state.code = k.code; state.error = null; status('connecting', null); return new Promise(ok => { entered = ok; dial(); }); }

    return {
      state, saved: () => saved()?.code ?? null,      // the code of the room this phone was in, for a "back to the game" button
      async host(name) {
        finish(null); const mine = ++turn; status('connecting', null); let r, body; const stop = new AbortController(), late = setTimeout(() => stop.abort(), T.answer);
        try { r = await fetch(`${base}${API}rooms`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v: ROOM.VERSION, name }), signal: stop.signal }); body = await r.json(); } catch { body = null; } finally { clearTimeout(late); }
        if (mine !== turn) return { ok: false, why: 'left' }; if (!r?.ok || !body?.ticket) { const why = body?.error || 'network'; finish(why); return { ok: false, why }; }
        return enter({ code: body.code, ticket: body.ticket, name });
      },
      join(code, name, hue) { code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!ROOM.CODE.test(code)) { finish('code'); return Promise.resolve({ ok: false, why: 'code' }); } return enter({ code, name, ticket: ticketFor(code), join: true, hue }); },
      resume() { const k = saved(); return k ? enter(k) : Promise.resolve({ ok: false, why: 'gone' }); },
      name: name => ask({ t: 'name', name }), hue: hue => ask({ t: 'hue', hue }), sit: seat => ask({ t: 'sit', seat }), stand: () => ask({ t: 'stand' }), move: move => ask({ t: 'move', move }), hold: on => ask({ t: 'hold', on }),      // hold: this phone's player puts an offer together, a bot on turn waits for it
      botHue: (seat, hue) => ask({ t: 'botHue', seat, hue }),
      seat: (seat, bot = null) => ask({ t: 'seat', seat, bot, lang: lang() }), out: (who, ban) => ask({ t: 'out', who, ...ban ? { ban } : {} }), lock: on => ask({ t: 'lock', on }), let: (who, yes, ban) => ask({ t: 'let', who, in: yes, lang: lang(), ...ban ? { ban } : {} }), set: set => ask({ t: 'set', set }), start: () => ask({ t: 'start' }), again: () => ask({ t: 'again', lang: lang() }), on: () => ask({ t: 'on' }), stop: () => ask({ t: 'stop' }),      // these only for the host; on, stop: after a win the others play on, or do not (any more)
      skip: (seat, round, step) => ask({ t: 'skip', seat, round, step }),
      vote: yes => ask({ t: 'vote', yes }),      // do I want to play on? state.room.ask says how it stands
      async leave() {
        const returnable = state.room?.phase === 'game' && state.seat >= 0;
        if (returnable) keep(key);
        if (up) await Promise.race([ask({ t: 'leave' }), new Promise(ok => setTimeout(ok, T.wake))]);
        if (!returnable) keep(null);
        finish(null);
      },
      close() { finish(null); },      // only this phone stops; resume() comes back to the same seat
      wake() { if (!key) return; if (!up && state.status !== 'asking') { tries = 0; if (state.status === 'lost') hush(); dial(); return; } const since = heard; ping(); clearTimeout(limit); limit = setTimeout(() => { if (heard === since) failed(); }, T.wake); },      // call it when the app comes to the front or the network is back
    };
  }

  // For errors.js: log.flush(OstojaOnline.report(url))
  const report = (url, fetch = root.fetch?.bind(root)) => async entries => {
    for (let i = 0; i < entries.length; i += 5) { const r = await fetch(`${String(url).replace(/\/+$/, '')}${API}reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entries.slice(i, i + 5)) }); if (!r.ok && r.status !== 400) throw new Error(`reports: ${r.status}`); }      // 400: the server will never take this batch, so it is done with
  };
  root.OstojaOnline = { create, report };
})(globalThis);
