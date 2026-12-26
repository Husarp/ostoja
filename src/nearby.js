// Playing over Bluetooth, without the internet: one phone runs the whole room itself (room.js, the same rules as on the server), the others reach it over a link between phones.
// Needs room.js, online.js. No screen code, and nothing in here ever asks the internet: online.js gets its Socket and its fetch from here.
//   const near = OstojaNearby.create({ link, store });  near.connect(onchange, lang)      -> a client like OstojaOnline.create, with the same calls and the same state
//   near.watch(on, changed)      looks for rooms around (or stops). near.rooms: [{ code, name }], near.why: why it cannot look; the words are in ui/words.js (near.why.…)
// link: Android's NearbyPlugin.kt (tests: ui/near-radio.mjs). Calls: ready({ search }) -> { why? }, host({ label }), unhost(), search(), rest(), join({ code, fresh? }) -> { id }, send({ id, text }), close({ id? });
// events: found { code, name }, missing { code }, connected { id } (only for the one who hosts), message { id, text }, disconnected { id }, beat (every second while it hosts: a page behind a dark screen gets its own timers too seldom).
// label: "CODE|name|term|host|seal"; what comes after the code is the `name` of found.
// The state of the whole game lies on the host's phone, everybody's cards too. The host's own screen gets the same view() of their seat as any other phone and shows no more; whoever takes the phone apart could read the rest.
// ---- When the host goes, the next one takes the room over (PLAN 417). The line is data.people in the order they came in; a former host stands at its end.
// The first in line who is connected, the heir, and nobody else, holds a copy of the room: whole at first, then only what changed. It lies in memory, is never shown, logged or stored, and is thrown away when it is not needed.
// A goodbye of the host brings the last copy with `over`: the heir leads at once. When the link just breaks, the heir first tries to come back for T.heir. The others look for the code and find whoever leads now.
// Two hosts at once: every takeover makes data.term one higher, and the higher one leads, on the same number the smaller host id. A host who loses the heir and still has somebody makes it two higher: so whoever only walked away
// for a while does not undo the game of the rest. While somebody is missing the host looks around now and then (T.scout), and a host who starts again looks first (T.seek); who finds a higher one follows it as a guest, with the old seat.
// The moves of the lower group are lost then. If the host and the heir go in the same moment, nobody has a copy, and the others wait for one of the two.
// ---- Is it the real room? Everybody who was let in gets a key of their own. From then on their phone gives its ticket only to a phone that has proven to know this key, and the ticket alone opens nothing without a proof by the guest.
// The key lies in the copy of the next in line, too, so it does not say who a guest is: for that every phone has a chain of its own (chain()). The room knows only its last link, and whoever comes back shows the one before it.
// The very first question at the door cannot be proven: there one trusts the name in the list. The seal does the same between hosts: only who holds the room can make it.
(root => {
  const ROOM = root.OstojaRoom, SAVED = 'ostoja.near.room', AT = 'ostoja.near.at', KEYS = 'ostoja.near.keys', FRESH = 12 * 3_600_000, LINKS = 16, MISSES = 3;      // FRESH: how long "back to the room" is offered
  const TIMES = { hello: 10_000, silent: 75_000, linger: 1500, idle: 5000, look: 5000, gap: 15_000, heir: 20_000, seek: 8000, scout: 20_000, rarely: 300_000 };      // silent: the link itself says when a phone is gone, this is only for the case that it does not; linger: a goodbye gets out before the link is closed; idle: the host's own screen has left the room without a word, so it sleeps; gap: this phone itself was asleep that long; heir: how long the next one tries to come back before it takes the room over; seek: how long one looks for another host of the room; scout, rarely: how often, at first and later
  const NET = { answer: 40_000, wake: 6000, silent: 75_000 };      // for online.js: finding a phone takes longer than calling a server

  // HMAC-SHA-256 in a few lines: crypto.subtle is missing where a page does not come over https.
  const [K, H0] = (() => { const k = [], h = []; for (let n = 2; k.length < 64; n++) { let i = 2; while (i * i <= n && n % i) i++; if (i * i <= n) continue; const part = x => (x - Math.floor(x)) * 2 ** 32 | 0; if (h.length < 8) h.push(part(Math.sqrt(n))); k.push(part(Math.cbrt(n))); } return [k, h]; })();
  function sha(bytes) {
    const size = (bytes.length + 72 >> 6) * 64, all = new Uint8Array(size), v = new DataView(all.buffer), h = [...H0], w = new Int32Array(64), r = (x, n) => x >>> n | x << 32 - n; all.set(bytes); all[bytes.length] = 128; v.setUint32(size - 4, bytes.length * 8);
    for (let at = 0; at < size; at += 64) {
      for (let i = 0; i < 64; i++) w[i] = i < 16 ? v.getInt32(at + i * 4) : (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16];
      let [a, b, c, d, e, f, g, j] = h; for (let i = 0; i < 64; i++) { const x = j + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0, y = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & b ^ a & c ^ b & c) | 0; j = g; g = f; f = e; e = d + x | 0; d = c; c = b; b = a; a = x + y | 0; }
      [a, b, c, d, e, f, g, j].forEach((x, i) => { h[i] = h[i] + x | 0; });
    }
    const out = new Uint8Array(32); h.forEach((x, i) => new DataView(out.buffer).setInt32(i * 4, x)); return out;
  }
  function mac(key, text) { const utf = new TextEncoder(), k = new Uint8Array(64), pad = (x, rest) => { const l = new Uint8Array(64 + rest.length); k.forEach((b, i) => { l[i] = b ^ x; }); l.set(rest, 64); return sha(l); }; k.set(utf.encode(key)); return [...pad(0x5c, pad(0x36, utf.encode(text)))].map(b => b.toString(16).padStart(2, '0')).join(''); }      // key: 64 letters at most

  // A secret hashed over and over: from a link everybody can count on to the later ones, and nobody back to the earlier ones.
  const LINKS_ = 1000, chain = (x, n) => { while (n-- > 0) x = mac('chain', x); return x; };      // LINKS_: how often one may come back to a room, with all that got lost on the way (counted only once the host has proven itself)
  const follows = (shown, last) => { if (typeof shown !== 'string' || shown.length > 64) return false; for (let i = 0, x = shown; i < LINKS_; i++) if ((x = mac('chain', x)) === last) return true; return false; };

  // What changed between two plain JSON values: undefined = nothing, [b] = this instead, { s: { key: change }, g: keys that are gone, or the new length of a list }.
  const plain = x => x !== null && typeof x === 'object';
  function diff(a, b) {
    if (a === b) return; const list = Array.isArray(b); if (!plain(a) || !plain(b) || Array.isArray(a) !== list) return [b];
    const s = {}, g = list ? b.length < a.length ? b.length : undefined : Object.keys(a).filter(k => !Object.hasOwn(b, k)); for (const k of Object.keys(b)) { const d = Object.hasOwn(a, k) ? diff(a[k], b[k]) : [b[k]]; if (d) s[k] = d; }
    return Object.keys(s).length || (list ? g !== undefined : g.length) ? { s, g } : undefined;
  }
  function patch(a, d) { if (!d) return a; if (Array.isArray(d)) return d[0]; const o = Array.isArray(a) ? a.slice(0, d.g ?? a.length) : { ...a }; if (!Array.isArray(a)) for (const k of d.g) delete o[k]; for (const [k, x] of Object.entries(d.s)) o[k] = patch(o[k], x); return o; }

  function create({ link, store = null, times = {}, room: pace = {}, net = {}, fault = () => {} }) {
    const T = { ...TIMES, ...times }, box = f => { try { return f(); } catch { return null; } }, wait = (f, ms) => { const t = setTimeout(f, ms); t.unref?.(); return t; }, soon = f => { void Promise.resolve().then(f); };
    const quiet = job => { Promise.resolve(job).catch(() => {}); }, on = (name, f) => quiet(link.addListener(name, f));
    const wires = new Map();      // link id -> what hears it: hear(text), gone()
    let hub = null, asking = null, met = null, tried = null, misses = 0, wrong = 0;      // met: the code of the room this phone was connected with; misses: how often in a row the host of the room it tries was not found; wrong: how often it could not prove that it is the one
    let client = null, copy = null, heirs = null, lostAt = 0, fresh = null;      // copy: the room of the host, when this phone is the next in line: { i, data, skew }; heirs: the timer until it takes over; fresh: the code whose host has just changed, so what was seen of it no longer counts
    // On a phone everything that is asked for once more while the question is still on the screen gets the same answer.
    const ready = search => asking ??= Promise.resolve(link.ready({ search })).then(r => r?.why || null, () => 'radio').finally(() => { asking = null; });

    // ---- the room on this phone
    const saved = () => { const d = box(() => JSON.parse(store.getItem(SAVED))); return d && d.v === ROOM.VERSION && Date.now() < d.seen + ROOM.TIMES.age ? d : null; };
    const seal = (d, term = d.term, host = d.host) => mac(d.secret, `room|${d.code}|${term}|${host}`).slice(0, 8), label = h => { const d = h.room.data; return `${d.code}|${d.people.find(p => p.id === h.own)?.name ?? '?'}|${d.term}|${h.own}|${seal(d, d.term, h.own)}`; };
    const higher = (d, shown) => { const [, t, h, mark] = shown.split('|'), term = +t, host = +h; return Number.isSafeInteger(term) && Number.isSafeInteger(host) && (term > d.term || term === d.term && host < d.host) && mark === seal(d, term, host); };
    const keyOf = code => (box(() => JSON.parse(store.getItem(KEYS))) || []).find(k => k[0] === code), keepKey = (code, id, key, own = keyOf(code)?.[1] === id && keyOf(code)[3] || { x: ROOM.newTicket(), n: 0 }) => box(() => store.setItem(KEYS, JSON.stringify([[code, id, key, own], ...(box(() => JSON.parse(store.getItem(KEYS))) || []).filter(k => k[0] !== code)].slice(0, 8))));
    const shown = code => { const [, id, key, own] = keyOf(code); if (own.n + 1 >= LINKS_) return null; own.n++; keepKey(code, id, key, own); return chain(own.x, LINKS_ - own.n); };      // counted before it is sent: no link is shown twice, and the secret itself never
    function open(data) {
      data.term ??= 1; data.secret ??= ROOM.newTicket(); data.keys ??= {}; data.knew = [...new Set([...data.knew ?? [], data.host])];      // keys: { person: { k, old, sure, last } }, sure: their phone has one; last: the link of their chain that was shown last; old: earlier ones, until the phone has said that it holds the newest. They stay when somebody is sent away: so that phone can believe it. knew: who has held the whole room, so also the secret and all keys
      const h = { peers: new Map(), all: new Set(), timer: 0, at: Date.now(), own: data.host, idle: 0, label: '', heir: null, last: 0, scout: null };      // own: the person of this very phone, always the host: their phone holds the room; heir: { peer, i, was }, who holds the copy, and what was sent; last: who had it last
      h.room = ROOM.open(data, { send: (id, m) => h.peers.get(id)?.tell(JSON.stringify(m)), drop: (id, why) => bye(h, h.peers.get(id), why), fault, times: { ...pace, host: Infinity }, localHost: true });
      for (const id of h.room.here()) h.room.lost(id); hub = h; lonely(h); return h;
    }
    const lonely = h => { clearTimeout(h.idle); h.idle = wait(() => { if (hub === h && !h.peers.has(h.own)) sleep(); }, T.idle); };
    async function show(h) { const l = label(h); if (h.label === l) return; h.label = l; await link.host({ label: l }); }      // what the phones around see; a new name of the host, too
    function bye(h, p, why, text = JSON.stringify({ t: 'bye', why })) { if (!p || p.over) return; p.over = true; if (h.peers.get(p.id) === p) h.peers.delete(p.id); p.tell(text); if (p.own) p.shut(); else wait(() => p.shut(), T.linger); }
    function settle(h) {
      if (hub !== h) return; clearTimeout(h.timer); if (h.room.closed) return end('gone'); const d = h.room.data;
      if (d.knew.some(id => !d.people.some(x => x.id === id))) {      // a former host or next in line has left or was sent away: what they knew opens nothing any more
        d.knew = d.knew.filter(id => d.people.some(x => x.id === id)); d.secret = ROOM.newTicket(); h.room.dirty = true;
        for (const { id } of d.people) { const k = d.keys[id]; if (k) { k.old = [k.k, ...k.old].slice(0, 4); k.k = ROOM.newTicket(); } } for (const p of h.peers.values()) p.given = false;
      }
      for (const [id, p] of h.peers) { const k = d.keys[id]; if (p.given || k?.sure && !k.old.length || !d.people.some(x => x.id === id)) continue; p.given = h.room.dirty = true; p.tell(JSON.stringify({ t: 'key', id, key: (d.keys[id] ??= { k: ROOM.newTicket(), old: [], sure: false }).k })); }
      inherit(h); if (h.room.dirty || !h.text) { h.room.dirty = false; h.text = JSON.stringify(d); box(() => store.setItem(SAVED, h.text)); share(h); } else if (h.heir && !h.heir.was) share(h);
      if (h.label) quiet(show(h)); h.timer = wait(() => beat(h), Math.max(0, Math.min(T.look, h.room.next() - Date.now())));
    }
    // ---- the next in line
    function inherit(h) {
      const d = h.room.data, next = d.people.find(p => p.id !== h.own && h.peers.has(p.id)), peer = next && h.peers.get(next.id), old = h.heir; if (old?.peer === peer) return;
      if (old && h.all.has(old.peer) && !old.peer.over) old.peer.tell(OFF); h.heir = next ? { peer, i: 0, was: null } : null; if (!next) return;
      if (h.last && h.last !== next.id && !h.peers.has(h.last)) { d.term += 2; h.room.dirty = true; } h.last = next.id; if (!d.knew.includes(next.id)) { d.knew.push(next.id); h.room.dirty = true; }
    }
    function share(h, over) { const x = h.heir; if (!x) return; const now = JSON.parse(h.text); for (const p of now.people) if (!now.keys[p.id]?.sure) p.ticket = null; now.door = []; now.asks = {};      // whoever waits at the door knocks again at the next host's; until a phone has a chain its ticket alone would let anybody in: the next in line gets it only then
      const d = x.was && diff(x.was, now); if (x.was && !d && !over) return; const m = JSON.stringify({ t: 'copy', i: ++x.i, now: Date.now(), ...(x.was ? { d } : { all: now }), over }); x.was = now; if (over) bye(h, x.peer, '', m); else x.peer.tell(m); }
    const OFF = '{"t":"copy","off":true}', MOVED = '{"t":"moved"}';      // OFF: you are not the next in line (any more); MOVED, to the others: somebody else leads now, look for the room again
    function goodbye(h, p, raw) {
      h.room.receive(p.id, raw);
      const d = h.room.data, leaving = d.people.find(x => x.id === h.own);
      if (h.room.closed) return end('gone');
      if (leaving && !leaving.away) return settle(h);
      if (d.host === h.own || !h.peers.has(d.host)) {      // no phone can take over; the last host retains the room on this phone
        if (!leaving) return end('gone');
        d.host = h.own; return sleep();
      }
      inherit(h); h.text = JSON.stringify(d); share(h, true); part(h); box(() => store.removeItem(SAVED));
    }
    function part(h) { for (const x of [...h.all]) bye(h, x, '', x.own ? '' : MOVED); stop(h); }
    function lead(at) {      // this phone takes the room over. at: until when the old host was there; since then the time stood still
      clearTimeout(heirs); heirs = null; const c = copy; copy = null; if (!c || hub || !client || client.state.status === 'off' || client.state.code !== c.data.code) return;
      const d = c.data, me = keyOf(d.code)?.[1], old = d.host; if (!d.people.some(p => p.id === me)) return; ROOM.shift(d, c.skew + Date.now() - at);
      d.term++; d.host = me; if (old !== me) d.people = [...d.people.filter(p => p.id !== old), ...d.people.filter(p => p.id === old)]; const h = open(d); h.room.dirty = true; settle(h); client.wake();
    }
    const seekers = new Set();      // who looks for a higher host of a room just now
    const look = (d, ms) => new Promise(ok => { const s = { d, done(yes) { if (!seekers.delete(s)) return; clearTimeout(t); if (!looking && !seekers.size) quiet(link.rest()); ok(yes); } }, t = wait(() => s.done(false), ms); seekers.add(s); Promise.resolve(link.search()).catch(() => s.done(false)); });
    function scout(h, now) {
      if (h.room.data.people.every(p => h.peers.has(p.id))) { h.scout = null; return; } const s = h.scout ??= { at: now + T.scout, gap: T.scout }; if (now < s.at) return;
      s.gap = Math.min(T.rarely, s.gap * 2); s.at = now + T.seek + s.gap; void look(h.room.data, T.seek).then(yes => { if (yes && hub === h) part(h); });      // what was saved stays until the other one has let this phone in
    }
    function beat(h = hub) {      // from its own timer, or from the link when the screen is dark
      if (!h || hub !== h) return; const now = Date.now(); if (now - h.at > T.gap) for (const p of h.all) p.heard = p.since = now; h.at = now;      // nobody could be heard while this phone slept
      for (const p of [...h.all]) if (!p.own && !p.over && now - p.heard > T.silent || !p.own && !p.over && !p.id && now - p.since > T.hello) p.shut();
      if (hub === h && now >= h.room.next()) h.room.tick(); if (hub === h) scout(h, now); settle(h);
    }
    const proofs = (k, text) => [k.k, ...k.old].map(x => mac(x, text));
    function take(h, p, raw) {
      p.heard = Date.now(); if (raw === 'ping') return p.tell('pong'); if (p.over || hub !== h) return;
      const m = ROOM.read(raw), d = h.room.data;
      if (p.id) {
        if (raw === 'again') { if (h.heir?.peer === p) { h.heir.was = null; settle(h); } return; }
        if (m?.t === 'key') { const k = d.keys[p.id]; if (k && m.p === mac(k.k, 'key') && (!k.sure || k.old.length)) { k.sure = h.room.dirty = true; k.old = []; k.last ??= String(m.last).slice(0, 64); settle(h); } return; }
        if (p.own && m?.t === 'leave') return goodbye(h, p, raw); h.room.receive(p.id, raw); return settle(h);
      }
      if (m?.t === 'hi') { const k = Object.hasOwn(d.keys, m.who) && d.keys[m.who]; Object.assign(p, { who: m.who, asked: String(m.c), c: ROOM.newTicket() }); return p.tell(JSON.stringify({ t: 'hi', c: p.c, ...(k ? { p: proofs(k, `host|${d.code}|${p.asked}|${p.c}`) } : {}) })); }
      const known = d.people.find(x => x.ticket === m?.ticket), k = known && d.keys[known.id];
      if (!p.own && known && (known.id === h.own || k?.sure && !(p.who === known.id && proofs(k, `guest|${d.code}|${p.asked}|${p.c}`).includes(m.p) && follows(m.link, k.last)))) return bye(h, p, 'bad');      // the ticket of somebody else; the seat of the host is only for the screen of this phone
      if (!p.own && k?.sure) { k.last = m.link; h.room.dirty = true; }
      const said = h.room.hello(m); if (said.bye) return bye(h, p, said.bye);
      bye(h, h.peers.get(said.id), 'replaced'); p.id = said.id; h.peers.set(said.id, p); h.room.arrive(said.id); inherit(h); if (!p.own && h.heir?.peer !== p) p.tell(OFF); settle(h);      // whoever comes back may still have an old copy; the heir keeps it until the new one is there
    }
    function join(h, p) { p.heard = p.since = Date.now(); p.id = null; p.over = p.given = false; h.all.add(p); return p; }
    function lose(h, p) { h.all.delete(p); if (p.id && h.peers.get(p.id) === p) { h.peers.delete(p.id); h.room.lost(p.id); h.scout = null; settle(h); } if (p.own) lonely(h); }
    function stop(h) { clearTimeout(h.timer); clearTimeout(h.idle); hub = null; quiet(link.unhost()); }
    function end(why) { const h = hub; if (!h) return; for (const p of [...h.all]) bye(h, p, why); stop(h); box(() => store.removeItem(SAVED)); }      // for good
    function sleep() { const h = hub; if (!h) return; for (const p of h.all) if (!p.own) p.shut(); for (const id of h.room.here()) h.room.lost(id); box(() => store.setItem(SAVED, JSON.stringify(h.room.data))); stop(h); }      // the others look for it for a while, then the next one leads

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
      heard(text) {      // from the phone that holds the room. What is only for this file stays here
        if (!this.open) return; const kind = /^\{"t":"(hi|key|copy|moved|welcome|bye)"/.exec(text)?.[1], m = kind && JSON.parse(text), { code } = this;
        if (this.ask) {      // nothing counts before the proof
          if (kind !== 'hi') return; const { first, c, key } = this.ask, sign = who => mac(key, `${who}|${code}|${c}|${m.c}`); if (![].concat(m.p).includes(sign('host'))) { if (met !== code && ++wrong >= MISSES) { wrong = 0; return this.no('away'); } return this.fail(); }
          this.ask = null; met = code; wrong = 0; return this.out(JSON.stringify({ ...JSON.parse(first), p: sign('guest'), link: shown(code) }));
        }
        if (kind === 'key') { keepKey(code, m.id, m.key); const own = keyOf(code)?.[3]; return this.out(JSON.stringify({ t: 'key', p: mac(m.key, 'key'), last: own && chain(own.x, LINKS_ - own.n) })); } if (kind === 'moved') { fresh = code; return this.fail(); }
        if (kind === 'copy') {
          if (m.off) { copy = null; return; } const data = m.all || copy && copy.i + 1 === m.i && patch(copy.data, m.d); if (!data) return this.out('again'); copy = { i: m.i, data, skew: Date.now() - m.now };
          if (m.over) { this.fail(); lead(Date.now()); } return;
        }
        if (kind === 'welcome' && !this.own) { clearTimeout(heirs); heirs = null; box(() => store.removeItem(SAVED)); } if (kind === 'bye') copy = null; this.hear(text);
      }
      fail() { if (!this.open) return; this.close(); this.onclose?.(); }
      no(why) { this.hear(JSON.stringify({ t: 'bye', why })); }
      async home() {      // the room is on this phone
        const old = hub ? null : saved(), others = old?.people.length > 1, why = await ready(others); if (!this.open) return; if (why) return this.no(why); if (others && !hub && await look({ secret: '', term: 1, ...old }, T.seek)) return this.open ? this.away() : undefined; if (!this.open) return;
        const h = hub || open(old); this.own = true; try { await show(h); } catch { h.label = ''; if (hub === h) sleep(); return this.no('radio'); }
        if (!this.open || hub !== h) return this.fail(); const p = join(h, { own: true, tell: text => soon(() => this.heard(text)), shut: () => soon(() => this.fail()) }); this.out = raw => take(h, p, raw); this.end = () => lose(h, p); this.onopen?.();
      }
      async away() {
        const { code } = this, why = await ready(true); if (!this.open) return; if (why) return this.no(why); if (hub) end('gone'); if (tried !== code) { tried = code; misses = wrong = 0; } let id;
        try { ({ id } = await link.join({ code, ...(fresh === code ? { fresh: true } : {}) })); } catch { if (met !== code && ++misses >= MISSES && this.open) { misses = 0; return this.no('away'); } return this.fail(); }
        if (!this.open) return quiet(link.close({ id })); misses = 0; fresh = null; const mine = keyOf(code); if (!mine) met = code;
        wires.set(id, { hear: text => this.heard(harmless(text)), gone: () => this.fail() }); const out = text => { link.send({ id, text }).catch(() => this.fail()); };
        this.out = !mine ? out : text => { this.out = out; this.ask = { first: text, c: ROOM.newTicket(), key: mine[2] }; out(JSON.stringify({ t: 'hi', who: mine[1], c: this.ask.c })); }; this.end = () => { if (wires.delete(id)) quiet(link.close({ id })); }; this.onopen?.();
      }
      send(text) { soon(() => { if (this.open) this.out?.(text); }); }
      close() {
        if (!this.open) return; this.open = false; this.end?.(); if (copy?.data.code !== this.code || heirs) return; lostAt = Date.now(); heirs = wait(() => lead(lostAt), T.heir);      // the next in line has lost the host
        soon(() => { if (client?.state.status === 'off') { clearTimeout(heirs); heirs = copy = null; } });      // no: this phone has left
      }
    }
    async function fetch(url, { body }) {      // the only question online.js asks: a new room
      const m = JSON.parse(body), no = error => ({ ok: false, json: async () => ({ error }) }), why = await ready(false); if (why) return no(why); end('gone');
      const { ticket, data } = ROOM.make({ code: ROOM.newCode(), name: m.name }), h = open(data); h.room.dirty = true; try { await show(h); } catch { h.label = ''; if (hub === h) end('gone'); return no('radio'); }
      settle(h); return { ok: true, json: async () => ({ code: data.code, ticket }) };
    }

    // ---- looking around
    const near = { rooms: [], why: null, watch }; let looking = null, changed = () => {}; const list = l => { near.rooms = l; changed(); };
    on('found', ({ code, name: shown }) => { for (const s of [...seekers]) if (s.d.code === code && higher(s.d, shown)) s.done(true); const name = shown.split('|')[0]; if (looking && ROOM.CODE.test(code)) list([...near.rooms.filter(r => r.code !== code), { code, name: ROOM.cleanName(name) }].sort((a, b) => a.name.localeCompare(b.name) || (a.code < b.code ? -1 : 1))); }); on('missing', ({ code }) => { if (looking) list(near.rooms.filter(r => r.code !== code)); });
    function watch(want, then = changed) {
      changed = then; if (!!looking === want) return; if (!want) { looking = null; near.rooms = []; if (!seekers.size) quiet(link.rest()); return; }
      const mine = looking = {}; near.why = null; near.rooms = []; void (async () => { let why = await ready(true); if (!why && looking === mine) try { await link.search(); } catch { why = 'radio'; } if (looking === mine) { near.why = why; changed(); } else if (!looking && !seekers.size) quiet(link.rest()); })();
    }

    // Its own room and ticket lie beside those of the internet. A room of yesterday is not offered any more: its host is not here.
    const own = k => k.replace('ostoja.', 'ostoja.near.'), shelf = { getItem: k => k === 'ostoja.online' && !(Date.now() - store.getItem(AT) < FRESH) ? null : store.getItem(own(k)), setItem(k, v) { store.setItem(AT, String(Date.now())); store.setItem(own(k), v); }, removeItem: k => store.removeItem(own(k)) };
    near.connect = (onchange, lang) => client = root.OstojaOnline.create({ url: 'http://near', store: shelf, onchange, lang, Socket, fetch, times: { ...NET, ...net } });
    return near;
  }
  root.OstojaNearby = { create, mac, diff, patch };
})(globalThis);
