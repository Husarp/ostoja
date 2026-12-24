// Starts one app in every phone frame of the review page; a frame starts when it is about to be seen and ends when it is far away, unless somebody plays in it.
(() => {
  let store; try { store = window.localStorage; } catch { store = { getItem: () => null, setItem() {} }; }
  const log = OstojaErrors.create({ store, version: 'app-19', screen: () => 'review' }).watch(window); window.ostojaLog = log; window.apps = {};
  // Online: the live server where this page may reach it (opened from a local address), else a room server inside the page (the share app lets no page out). Every phone remembers its own things.
  const SERVER = 'https://app-relay-ostoja.small-app-relay-90dc22b9.workers.dev', box = o => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
  const own = k => ({ getItem: n => store.getItem(`ostoja.page.${k}.${n}`), setItem: (n, v) => store.setItem(`ostoja.page.${k}.${n}`, v), removeItem: n => store.removeItem?.(`ostoja.page.${k}.${n}`) });
  // A live server of another version would refuse the page's phones: then the room server inside the page is used, too.
  let relay = null; const live = fetch(`${SERVER}/health`, { signal: AbortSignal.timeout(4000) }).then(r => r.ok ? r.json() : null).then(h => h?.v === OstojaRoom.VERSION, () => false).then(ok => { if (!ok) relay = OstojaRelay.create({ store }); document.body.dataset.server = ok ? 'live' : 'page'; });
  const client = (memory, r = relay) => onchange => OstojaOnline.create({ url: SERVER, store: memory, onchange, ...(r ? { Socket: r.Socket, fetch: r.fetch } : {}) });
  const waiting = () => { const r = OstojaRelay.create(), memory = box({ 'ostoja.name': 'Ola' }), more = []; return { store: memory, connect: client(memory, r), demo: a => { a.DO.newroom(); a.DO.host(); }, after: a => { const t = setInterval(() => { const code = r.rooms.keys().next().value; if (!code || a.st.screen !== 'lobby') return; clearInterval(t); for (const n of ['Kuba', 'Zosia']) { const o = client(box({}), r)(() => {}); more.push(o); o.join(code, n); } }, 100); const end = a.end; a.end = () => { clearInterval(t); more.forEach(o => o.close()); end(); r.end(); }; } }; };
  const load = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([n, i]); i.onerror = () => no(new Error(`picture missing: ${n}`)); i.src = globalThis.OSTOJA_DATA?.[n] || `parts/${n}.webp`; });
  const HAND = { las: 4, gory: 3, glina: 2, zboze: 3, owce: 1 }, set = o => a => Object.assign(a.st.set, o), six = [{ me: 1 }, { bot: 2 }, { bot: 1 }, { bot: 1 }, { bot: 0 }, { bot: 0 }];
  const game = (more, o = {}) => a => { set(o)(a); a.begin(false); const s = a.st.game.s; a.st.game.s = { ...s, phase: 'main', dice: [3, 5], hands: s.hands.map((h, i) => i ? h : HAND) }; more?.(a); };
  const sheet = (name, more) => ({ demo: game(a => { a.st.sheet = name; more?.(a); }), after: near }), tab = t => ({ demo: a => { a.st.sheet = 'settings'; a.st.tab = t; } }), upd = f => ({ demo: a => f(a.st.upd, a) });
  const end = (winner, seed) => ({ demo: game(a => { const g = a.st.game; let m = { ...g.map, houses: [], roads: [] }; (winner === null ? [6, 6, 3, 2] : winner ? [4, 9, 3, 2] : [9, 4, 3, 2]).forEach((n, t) => { for (let i = 0; i < n; i++) { const p = OstojaMoves.places(m, t, 'wies', { first: true })[i * 3 + t]; if (p) m = OstojaMoves.build(m, t, i % 2 ? 'miasto' : 'wies', p); } }); g.s = { ...g.s, map: m, over: { reason: 'cel', winner, best: winner === null ? [0, 1] : [winner] } }; a.st.winner = winner; a.st.screen = 'result'; }, { seed }) });
  const seedOf = want => { for (let seed = 1; ; seed++) if (OstojaApp.picture(OstojaMap.make({ seed, size: 'duza' })) === want) return seed; };
  const DEMO = {
    one: { store: own('one') }, two: { store: own('two') }, all: upd(o => { o.step = 'new'; }), menu: {}, saved: { demo: a => { a.begin(false); a.DO.leave(); } }, setup: { at: 'setup' }, setup6: { at: 'setup', demo: set({ size: 'duza', shape: 'laguna', seed: 7, seats: six }) },
    online: { at: 'online', store: box({ 'ostoja.name': 'Ola' }) }, join: { at: 'join', store: box({ 'ostoja.name': 'Ola' }) }, lobby: waiting, rules: { at: 'rules' },
    game: { demo: game(), after: near }, game6: { demo: game(null, { seats: six }), after: near }, whole: { demo: game() },
    build: { demo: game(a => a.DO.sheet('build')), after: near }, place: { demo: game(a => a.aim('droga')), after: near }, confirm: { demo: game(a => a.aim('droga')), after: a => { near(a); const m = a.st.game.mode; m.at = m.places[0]; a.V.show(m.at.x, m.at.y); a.draw(); } },
    port: { demo: game(), after: a => { const g = a.st.game, p = g.port = g.map.ports.find(p => p.good && p.r > 1), [x, y] = OstojaMoves.at(p, 0); a.V.look(x, y, a.near()); a.draw(); } }, port2: { look: { ports: 'zawsze' }, demo: game() },
    bank: sheet('trade', a => { a.st.trade = { tab: 'bank', give: 'las', get: 'owce', n: 1, m: 1 }; }), gracze: sheet('trade', a => { a.st.trade = { tab: 'gracze', give: 'gory', get: 'owce', n: 2, m: 1 }; }), market: sheet('market', a => { a.st.trade = { give: 'zboze', get: 'glina' }; const g = a.st.game; g.s = { ...g.s, phase: 'market', pending: [0] }; }),
    offer: sheet('offer', a => { const g = a.st.game; g.s = { ...g.s, turn: 1, tradeRule: 'wszyscy', offers: [{ id: 1, from: 1, to: [0], give: { owce: 2 }, get: { las: 1 }, answers: {} }] }; }),
    pause: sheet('pause'), look: sheet('settings'), sound: tab('dzwiek'), play: tab('gra'), appset: tab('app'),
    upd1: upd(o => { o.step = 'new'; }), upd2: upd((o, a) => a.DO.load()), upd3: upd(o => { o.step = 'ready'; }), upd4: upd((o, a) => { a.st.version = '0.2'; o.step = 'news'; }), win1: end(0, seedOf('swit')), win2: end(1, seedOf('uczta')), draw: end(null, 4),
  };
  // The states of a game, laid on the table as they are.
  const lay = (a, more) => { const g = a.st.game; g.s = { ...g.s, ...more(g.s) }; }, mine = (list, own) => list.map((x, i) => i ? x : own), every = (s, x) => s.hands.map((h, i) => i ? x : h);
  const kept = { 'ostoja.online': JSON.stringify({ code: 'ACDEFG', ticket: '0'.repeat(32), name: 'Ola' }), 'ostoja.name': 'Ola' }, FULL = { las: 3, gory: 3, glina: 3, zboze: 3, owce: 3 };
  // after a restart: a real game is begun on a spare phone, the phone is closed, and another one opens with what stayed behind
  const restart = art => { const memory = box({}), spare = OstojaApp.mount(document.createElement('div'), art, { store: memory, connect: client(memory) }); spare.begin(false); spare.end(); return { store: memory }; };
  Object.assign(DEMO, {
    restart, notices: { store: box(kept), demo: a => { a.st.upd.step = 'new'; } }, crowded: { store: box(kept), demo: a => { a.begin(false); a.DO.leave(); a.st.upd.step = 'new'; } },
    setupoff: { at: 'setup', demo: set({ market: false }), after: (a, el) => { const r = el.querySelector('.roll'); r.scrollTop = r.scrollHeight; } },
    rollnow: { demo: game(a => lay(a, () => ({ phase: 'roll', dice: null }))), after: near },
    manycards: { demo: game(a => lay(a, s => ({ hands: mine(s.hands, { las: 9, gory: 7, glina: 5, zboze: 12, owce: 1 }), tales: mine(s.tales, { danina: 1, wozy: 1, jarmark: 1 }) }))), after: near },
    doors: { demo: game(a => { a.st.game.veil = true; a.st.game.cover = 1; a.st.sheet = 'cover'; }, { seats: [{ me: 1 }, { open: 1, local: 1, name: 'Zosia' }, { bot: 1 }] }) },
    offers: sheet('trade', a => { a.st.trade = { tab: 'gracze', give: null, get: null, n: 1, m: 1 }; lay(a, s => ({ nextOffer: 4, made: mine([0, 0, 0, 0], 3), hands: every(s, FULL), offers: [
      { id: 1, from: 0, to: [1, 2, 3], give: { las: 1 }, get: { zboze: 1 }, answers: { 1: { give: { zboze: 1 }, get: { las: 1 } }, 2: 'nie' } }, { id: 2, from: 0, to: [1, 2, 3], give: { gory: 2 }, get: { any: 1 }, answers: { 2: { give: { owce: 1 }, get: { gory: 2 } } } },
      { id: 3, from: 0, to: [1, 2, 3], give: { glina: 1 }, get: { owce: 1 }, answers: { 1: 'nie', 3: { give: { owce: 1 }, get: { glina: 2 } } } }] })); }),
    anyoffer: sheet('offer', a => lay(a, () => ({ turn: 1, tradeRule: 'wszyscy', offers: [{ id: 1, from: 1, to: [0], give: { zboze: 1 }, get: { any: 2 }, answers: {} }] }))),
    discard: sheet('discard', a => { lay(a, s => ({ phase: 'discard', dice: [3, 4], pending: [0, 2], hands: mine(every(s, { las: 9 }), { las: 4, gory: 3, glina: 3, zboze: 3, owce: 1 }) })); a.st.picks = { drop: { las: 2, gory: 1 } }; }),
    tales: sheet('tales', a => lay(a, s => ({ tales: mine(s.tales, { danina: 1, wozy: 2, jarmark: 1, drogowcy: 1, kronika: 1 }) }))),
    tale: sheet('tale', a => { lay(a, s => ({ tales: mine(s.tales, { danina: 1 }) })); a.st.tale = 'danina'; a.st.ask = 'gory'; }),
    awards: { demo: game(a => lay(a, () => ({ awards: { droga: 0, rycerze: null, porty: 2 } }))), after: near },
    stats: sheet('stats', a => lay(a, () => ({ rolls: Array.from({ length: 34 }, (_, i) => (i % 4) * 100 + (1 + (i * 5 + (i >> 2)) % 6) * 10 + 1 + (i * 3 + (i >> 3)) % 6) }))),
  });
  function near(a) { const h = a.st.game.map.houses.find(h => h.team === 0), [x, y] = OstojaMoves.at(h, h.c); a.V.look(x, y, a.near()); }
  const fail = e => { log.report('page', e); document.body.dataset.error = e.message; };
  Promise.all(Object.keys(OSTOJA_PARTS).filter(n => !/duze|portret|mewa/.test(n)).map(load)).then(async list => {
    await live;
    const art = Object.fromEntries(list), seen = new IntersectionObserver(all => all.forEach(x => { if (x.isIntersecting) start(x.target); else stop(x.target); }), { rootMargin: '500px' });
    const stop = el => { const k = el.dataset.at; if (!window.apps[k] || el.dataset.used) return; window.apps[k].end(); delete window.apps[k]; };
    const start = window.startApp = el => { const k = el.dataset.at; if (window.apps[k]) return; const d = DEMO[k], { after, ...o } = typeof d === 'function' ? d(art) : { ...d }; o.store ??= box({}); o.connect ??= client(o.store); const a = window.apps[k] = OstojaApp.mount(el, art, { ...o, log }); try { after?.(a, el); } catch (e) { fail(e); } if (el.dataset.error) fail(new Error(`${k}: ${el.dataset.error}`)); };
    document.querySelectorAll('.phone').forEach(e => { seen.observe(e); e.addEventListener('pointerdown', () => { e.dataset.used = 1; }); }); document.body.dataset.ready = 'yes';
  }).catch(fail);
})();
