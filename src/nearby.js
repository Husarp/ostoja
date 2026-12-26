// Phones side by side, without the internet: one phone runs the whole room itself (room.js, the same rules as on the server), the others reach it over a link between phones.
// Needs room.js, online.js. No screen code, and nothing in here ever asks the internet: online.js gets its Socket and its fetch from here.
//   const near = OstojaNearby.create({ link, store });  near.connect(onchange, lang)      -> a client like OstojaOnline.create, with the same calls and the same state
//   near.watch(on, changed)      looks for rooms around (or stops). near.rooms: [{ code, name }], near.why: why it cannot look; the words are in ui/words.js (near.why.…)
// link: Android's NearbyPlugin.kt (tests: ui/near-radio.mjs). Calls: ready({ search }) -> { why? }, host({ label }), unhost(), search(), rest(), join({ code }) -> { id }, send({ id, text }), close({ id? });
// events: found { code, name }, missing { code }, connected { id } (only for the one who hosts), message { id, text }, disconnected { id }, beat (every second while it hosts: a page behind a dark screen gets its own timers too seldom).
// The state of the whole game lies on the host's phone, everybody's cards too. The host's own screen gets the same view() of their seat as any other phone and shows no more; whoever takes the phone apart could read the rest.
(root => {
  const ROOM = root.OstojaRoom, SAVED = 'ostoja.near.room', AT = 'ostoja.near.at', FRESH = 12 * 3_600_000, LINKS = 16, MISSES = 3;      // FRESH: how long "back to the room" is offered
  const TIMES = { hello: 10_000, silent: 75_000, linger: 1500, idle: 5000, look: 5000, gap: 15_000 };      // silent: the link itself says when a phone is gone, this is only for the case that it does not; linger: a goodbye gets out before the link is closed; idle: the host's own screen has left the room without a word, so it sleeps; gap: this phone itself was asleep that long
  const NET = { answer: 40_000, wake: 6000, silent: 75_000 };      // for online.js: finding a phone takes longer than calling a server

  function create({ link, store = null, times = {}, room: pace = {}, net = {}, fault = () => {} }) {
    const T = { ...TIMES, ...times }, box = f => { try { return f(); } catch { return null; } }, wait = (f, ms) => { const t = setTimeout(f, ms); t.unref?.(); return t; }, soon = f => { void Promise.resolve().then(f); };
    const quiet = job => { Promise.resolve(job).catch(() => {}); }, on = (name, f) => quiet(link.addListener(name, f));
    const wires = new Map();      // link id -> what hears it: hear(text), gone()
    let hub = null, asking = null, met = null, tried = null, misses = 0;      // met: the code of the room this phone was connected with; misses: how often in a row the host of the room it tries was not found
    // On a phone everything that is asked for once more while the question is still on the screen gets the same answer.
    const ready = search => asking ??= Promise.resolve(link.ready({ search })).then(r => r?.why || null, () => 'radio').finally(() => { asking = null; });

    // ---- the room on this phone
    const saved = () => { const d = box(() => JSON.parse(store.getItem(SAVED))); return d && d.v === ROOM.VERSION && Date.now() < d.seen + ROOM.TIMES.age ? d : null; };
    const label = h => `${h.room.data.code}|${h.room.data.people.find(p => p.id === h.own)?.name ?? '?'}`;
    function open(data) {
      const h = { peers: new Map(), all: new Set(), timer: 0, at: Date.now(), own: data.host, idle: 0, label: '' };      // own: the person of this very phone, always the host: their phone holds the room
      h.room = ROOM.open(data, { send: (id, m) => h.peers.get(id)?.tell(JSON.stringify(m)), drop: (id, why) => bye(h, h.peers.get(id), why), fault, times: { ...pace, host: Infinity } });
      for (const id of h.room.here()) h.room.lost(id); hub = h; lonely(h); return h;
    }
    const lonely = h => { clearTimeout(h.idle); h.idle = wait(() => { if (hub === h && !h.peers.has(h.own)) sleep(); }, T.idle); };
    async function show(h) { const l = label(h); if (h.label === l) return; h.label = l; await link.host({ label: l }); }      // what the phones around see; a new name of the host, too
    function bye(h, p, why) { if (!p || p.over) return; p.over = true; if (h.peers.get(p.id) === p) h.peers.delete(p.id); p.tell(JSON.stringify({ t: 'bye', why })); if (p.own) p.shut(); else wait(() => p.shut(), T.linger); }
    function settle(h) {
      if (hub !== h) return; clearTimeout(h.timer); if (h.room.closed) return end('gone'); if (h.room.dirty) { h.room.dirty = false; box(() => store.setItem(SAVED, JSON.stringify(h.room.data))); }
      if (h.label) quiet(show(h)); h.timer = wait(() => beat(h), Math.max(0, Math.min(T.look, h.room.next() - Date.now())));
    }
    function beat(h = hub) {      // from its own timer, or from the link when the screen is dark
      if (!h || hub !== h) return; const now = Date.now(); if (now - h.at > T.gap) for (const p of h.all) p.heard = p.since = now; h.at = now;      // nobody could be heard while this phone slept
      for (const p of [...h.all]) if (!p.own && !p.over && now - p.heard > T.silent || !p.own && !p.over && !p.id && now - p.since > T.hello) p.shut();
      if (hub === h && now >= h.room.next()) h.room.tick(); settle(h);
    }
    function take(h, p, raw) {
      p.heard = Date.now(); if (raw === 'ping') return p.tell('pong'); if (p.over || hub !== h) return;
      if (p.id) { if (p.own && ROOM.read(raw)?.t === 'leave') { for (const x of [...h.all]) if (!x.own) bye(h, x, 'gone'); h.room.receive(p.id, raw); return end('gone'); } h.room.receive(p.id, raw); return settle(h); }      // the host leaves for good: the room goes with them
      const said = h.room.hello(ROOM.read(raw)); if (said.bye) return bye(h, p, said.bye);
      bye(h, h.peers.get(said.id), 'replaced'); p.id = said.id; h.peers.set(said.id, p); h.room.arrive(said.id); settle(h);
    }
    function join(h, p) { p.heard = p.since = Date.now(); p.id = null; p.over = false; h.all.add(p); return p; }
    function lose(h, p) { h.all.delete(p); if (p.id && h.peers.get(p.id) === p) { h.peers.delete(p.id); h.room.lost(p.id); settle(h); } if (p.own) lonely(h); }
    function stop(h) { clearTimeout(h.timer); clearTimeout(h.idle); hub = null; quiet(link.unhost()); }
    function end(why) { const h = hub; if (!h) return; for (const p of [...h.all]) bye(h, p, why); stop(h); box(() => store.removeItem(SAVED)); }      // for good
    function sleep() { const h = hub; if (!h) return; for (const p of h.all) if (!p.own) p.shut(); for (const id of h.room.here()) h.room.lost(id); box(() => store.setItem(SAVED, JSON.stringify(h.room.data))); stop(h); }      // the others wait and look for it; the room goes on when its host comes back

    on('connected', ({ id }) => {
      const h = hub, all = h && [...h.all].filter(p => !p.own); if (!h || all.length >= LINKS) return quiet(link.close({ id }));
      const p = join(h, { own: false, tell: text => { link.send({ id, text }).catch(() => p.shut()); }, shut() { if (wires.delete(id)) quiet(link.close({ id })); lose(h, p); } });
      wires.set(id, { hear: text => take(h, p, text), gone: () => lose(h, p) });
    });
    on('message', ({ id, text }) => wires.get(id)?.hear(text)); on('disconnected', ({ id }) => { const w = wires.get(id); wires.delete(id); w?.gone(); }); on('beat', () => beat());
    quiet(link.close({}));      // what an earlier page left behind

    // ---- what online.js uses instead of the internet
    // Any phone nearby can call itself a room: nothing it says may become markup on this screen.
    const MARK = { '<': '\u2039', '>': '\u203a', '"': '\u201d', "'": '\u2019', '`': '\u2019' }, harmless = text => text === 'pong' ? text : box(() => JSON.stringify(JSON.parse(text, (k, v) => /[<>"'`]/.test(k) ? undefined : typeof v === 'string' ? v.replace(/[<>"'`]/g, c => MARK[c]) : v))) ?? '';
    class Socket {
      constructor(url) { this.code = new URL(url).searchParams.get('code'); this.open = true; soon(() => (hub?.room.data.code === this.code || saved()?.code === this.code ? this.home() : this.away()).catch(() => this.fail())); }
      hear(text) { if (this.open) this.onmessage?.({ data: text }); }
      fail() { if (!this.open) return; this.close(); this.onclose?.(); }
      no(why) { this.hear(JSON.stringify({ t: 'bye', why })); }
      async home() {      // the room is on this phone
        const why = await ready(false); if (!this.open) return; if (why) return this.no(why); const h = hub || open(saved()); try { await show(h); } catch { h.label = ''; if (hub === h) sleep(); return this.no('radio'); }
        if (!this.open || hub !== h) return this.fail(); const p = join(h, { own: true, tell: text => soon(() => this.hear(text)), shut: () => soon(() => this.fail()) }); this.out = raw => take(h, p, raw); this.end = () => lose(h, p); this.onopen?.();
      }
      async away() {
        const { code } = this, why = await ready(true); if (!this.open) return; if (why) return this.no(why); if (hub) end('gone'); if (tried !== code) { tried = code; misses = 0; } let id;
        try { ({ id } = await link.join({ code })); } catch { if (met !== code && ++misses >= MISSES && this.open) { misses = 0; return this.no('away'); } return this.fail(); }
        if (!this.open) return quiet(link.close({ id })); met = code; misses = 0;
        wires.set(id, { hear: text => this.hear(harmless(text)), gone: () => this.fail() }); this.out = text => { link.send({ id, text }).catch(() => this.fail()); }; this.end = () => { if (wires.delete(id)) quiet(link.close({ id })); }; this.onopen?.();
      }
      send(text) { soon(() => { if (this.open) this.out?.(text); }); }
      close() { if (!this.open) return; this.open = false; this.end?.(); }
    }
    async function fetch(url, { body }) {      // the only question online.js asks: a new room
      const m = JSON.parse(body), no = error => ({ ok: false, json: async () => ({ error }) }), why = await ready(false); if (why) return no(why); end('gone');
      const { ticket, data } = ROOM.make({ code: ROOM.newCode(), name: m.name }), h = open(data); h.room.dirty = true; try { await show(h); } catch { h.label = ''; if (hub === h) end('gone'); return no('radio'); }
      settle(h); return { ok: true, json: async () => ({ code: data.code, ticket }) };
    }

    // ---- looking around
    const near = { rooms: [], why: null, watch }; let looking = null, changed = () => {}; const list = l => { near.rooms = l; changed(); };
    on('found', ({ code, name }) => { if (looking && ROOM.CODE.test(code)) list([...near.rooms.filter(r => r.code !== code), { code, name: ROOM.cleanName(name) }].sort((a, b) => a.name.localeCompare(b.name) || (a.code < b.code ? -1 : 1))); }); on('missing', ({ code }) => { if (looking) list(near.rooms.filter(r => r.code !== code)); });
    function watch(want, then = changed) {
      changed = then; if (!!looking === want) return; if (!want) { looking = null; near.rooms = []; quiet(link.rest()); return; }
      const mine = looking = {}; near.why = null; near.rooms = []; void (async () => { let why = await ready(true); if (!why && looking === mine) try { await link.search(); } catch { why = 'radio'; } if (looking === mine) { near.why = why; changed(); } else if (!looking) quiet(link.rest()); })();
    }

    // Its own room and ticket lie beside those of the internet. A room of yesterday is not offered any more: its host is not here.
    const own = k => k.replace('ostoja.', 'ostoja.near.'), shelf = { getItem: k => k === 'ostoja.online' && !(Date.now() - store.getItem(AT) < FRESH) ? null : store.getItem(own(k)), setItem(k, v) { store.setItem(AT, String(Date.now())); store.setItem(own(k), v); }, removeItem: k => store.removeItem(own(k)) };
    near.connect = (onchange, lang) => root.OstojaOnline.create({ url: 'http://near', store: shelf, onchange, lang, Socket, fetch, times: { ...NET, ...net } });
    return near;
  }
  root.OstojaNearby = { create };
})(globalThis);
