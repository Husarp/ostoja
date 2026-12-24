// A room server inside this page or test: the real src/room.js behind something that looks like WebSocket and fetch. It does what AppRelay/src/ostoja.js does.
// For the published review page (which may not reach any other address) and for src/ui/online.test.mjs.
//   const relay = OstojaRelay.create({ store: localStorage });  OstojaOnline.create({ url: 'http://page', Socket: relay.Socket, fetch: relay.fetch, ... })
(root => {
  const ROOM = root.OstojaRoom, KEY = 'ostoja.relay';
  function create({ store = null, times = {}, delay = 40 } = {}) {
    const rooms = new Map(), box = f => { try { return f(); } catch { return null; } }, later = f => setTimeout(f, delay), relay = { down: false, rooms };
    const keep = () => box(() => store.setItem(KEY, JSON.stringify([...rooms.values()].map(e => e.room.data))));
    function open(data) {
      const e = { sockets: new Map(), timer: 0 }; rooms.set(data.code, e);
      e.room = ROOM.open(data, { send: (id, m) => e.sockets.get(id)?.hear(JSON.stringify(m)), drop: (id, why) => bye(e.sockets.get(id), why, e, id), fault: (place, err) => { throw err; }, times }); for (const id of e.room.here()) e.room.lost(id); return e;
    }
    function bye(s, why, e, id) { if (!s) return; e?.sockets.delete(id); s.id = null; s.hear(JSON.stringify({ t: 'bye', why })); later(() => s.shut()); }
    function settle(e) {
      clearTimeout(e.timer); if (e.room.closed) { rooms.delete(e.room.data.code); keep(); return; } if (e.room.dirty) { e.room.dirty = false; keep(); }
      const at = e.room.next(); if (at < Infinity) { e.timer = setTimeout(() => { e.room.tick(); settle(e); }, Math.min(2 ** 31 - 1, Math.max(0, at - Date.now()))); e.timer.unref?.(); }
    }
    relay.Socket = class {
      constructor(url) { this.code = new URL(url).searchParams.get('code'); this.open = true; later(() => { if (!this.open) return; if (relay.down) return this.shut(); this.onopen?.(); }); }
      hear(text) { later(() => { if (this.open) this.onmessage?.({ data: text }); }); }
      send(raw) { later(() => { if (this.open) this.take(raw); }); }
      take(raw) {
        if (raw === 'ping') return this.hear('pong'); const e = rooms.get(this.code); if (!e) return bye(this, 'gone');
        if (this.id) { e.room.receive(this.id, raw); return settle(e); }
        const said = e.room.hello(ROOM.read(raw)); if (said.bye) return bye(this, said.bye); bye(e.sockets.get(said.id), 'replaced', e, said.id); this.id = said.id; e.sockets.set(said.id, this); e.room.arrive(said.id); settle(e);
      }
      shut() { if (!this.open) return; this.close(); this.onclose?.(); }
      close() { this.open = false; const e = rooms.get(this.code); if (this.id && e?.sockets.get(this.id) === this) { e.sockets.delete(this.id); e.room.lost(this.id); settle(e); } }
    };
    relay.fetch = async (url, { body }) => { await new Promise(later); if (relay.down) throw new Error('no network'); const m = JSON.parse(body); if (m.v !== ROOM.VERSION) return { ok: false, json: async () => ({ error: 'version' }) }; const { ticket, data } = ROOM.make({ code: ROOM.newCode(), name: m.name }), e = open(data); e.room.dirty = true; settle(e); return { ok: true, json: async () => ({ code: data.code, ticket }) }; };
    relay.cut = () => { for (const e of rooms.values()) for (const s of [...e.sockets.values()]) s.shut(); };      // every connection breaks
    relay.end = () => { relay.down = true; for (const e of rooms.values()) clearTimeout(e.timer); };
    for (const data of box(() => JSON.parse(store.getItem(KEY))) || []) if (data.v === ROOM.VERSION && Date.now() < data.seen + ROOM.TIMES.age) settle(open(data)); return relay;
  }
  root.OstojaRelay = { create };
})(globalThis);
