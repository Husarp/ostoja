// The whole app as screens that lead to each other (see flow/). A prototype: a real game against real bots (src/rules.js, src/bots.js); and real rooms on the server (src/online.js): there the server holds the game and this file only shows what it sends.
(root => {
  const M = OstojaMoves;
  const DYES = ['#d8463c', '#3e7cce', '#eeb230', '#f0f0ea', '#925cbe', '#50525f'], MARKS = ['r', 'b', 'y', 'w', 'v', 'k'], LEVELS = [0, 1, 2, 3, 4], SIZE = ['srednia', 'duza', 'ogromna'], SHAPE = ['losowa', 'wyspa', 'zatoka', 'laguna', 'dluga'], HOURS = { swit: 6.1, dzien: 11, wieczor: 19.3, noc: 23.5 }, DAYS = { wolno: 20, srednio: 10, szybko: 3 };      // minutes a whole day lasts, when the time of day changes
  const HOLD = 20_000, TURN = 90, FOOT = 146;      // the game screen's lower part: the hand above one bar with the buttons
  const ARTS = ['menu', 'start-mgla', 'start-port', 'start-las', 'start-zima'], ART = 'ostoja.art';      // the start pictures: another one at each start
  const SERVER = 'https://app-relay-ostoja.small-app-relay-90dc22b9.workers.dev', NAME = 'ostoja.name', SEND = 'ostoja.send', HUE = 'ostoja.hue', MAIL = 3 * 60_000;      // SEND: the switch for error reports; MAIL: how often new ones may go out
  const PREFS = 'ostoja.settings', LANG = 'ostoja.lang', LAST = 'ostoja.setup', LIGHT = 'ostoja.light', YESNO = [true, false], LOUD = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];      // the settings and the last new game stay on the phone; a stored value counts only when it is one of these
  // The text size is a slider (play review of 0.2.0, point 117): normal in the middle, smaller to the left, larger to the right. OLD: the three sizes of before keep theirs.
  const SIZES = [.85, .88, .91, .94, .97, 1, 1.05, 1.12, 1.16, 1.2, 1.25], OLD = { zwykly: 5, duzy: 7, wielki: 10 }, LISTED = { stuk: 0, krotko: 1500, srednio: 3000, dlugo: 5000 };      // LISTED: how long the list of who got what after a roll stays; 0 = until a tap
  const CHOICE = { 'look.mark': ['plotno', 'glaz', 'plyta'], 'look.line': ['brak', 'slabe', 'srednie', 'mocne'], 'look.time': ['zmienna', ...Object.keys(HOURS)], 'look.speed': Object.keys(DAYS), 'look.quality': ['auto', 'ladna', 'lekka'], 'look.text': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'look.steady': YESNO, 'look.ports': ['zawsze', 'dotyk'], 'sound.all': YESNO, 'sound.music': LOUD, 'sound.fx': LOUD, 'sound.tick': YESNO, 'play.hints': YESNO, 'play.confirm': YESNO, 'play.pace': ['spokojne', 'szybkie', 'bardzo'], 'play.turns': YESNO, 'play.spots': YESNO, 'play.wait': YESNO, 'play.list': Object.keys(LISTED) };
  const PACE = { spokojne: 2.4, szybkie: 1, bardzo: .35 };      // how long everything of the others lasts
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), wide = (html, max = 10) => html.replace(/&[^;]+;/g, 'x').length > max ? ' long' : '';      // names come from other people: they are escaped where they enter, wide = needs smaller letters
  // One number for an island, the same on every phone: online the seed stays on the server, the fields do not.
  const isles = new WeakMap(), isle = map => { if (!isles.has(map.cells)) { let h = 2166136261; for (const c of map.cells) for (const x of [c.q, c.r, c.t.charCodeAt(0), c.t.charCodeAt(1), c.n]) h = Math.imul(h ^ x, 16777619); isles.set(map.cells, (h ^ h >>> 15) >>> 0); } return isles.get(map.cells); }, picture = map => isle(map) >>> 7 & 1 ? 'uczta' : 'swit';
  // Where a harbour's always shown sign floats: on the sea field in front of it, clear of every number. In field widths.
  const seaAt = p => { const s = OstojaMap.STEP[p.e]; return { x: p.q / 2 + .5 + s[0] * (s[1] ? .5 : .45), y: p.r * .54 + .36 + s[1] * .58 }; };
  // A real QR code: version 1, error correction M, letters and digits only (up to 20), mask 0. Gives rows of 0 and 1.
  function qrOf(text) {
    const abc = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', v = [...text].map(c => abc.indexOf(c)), n = 21, bits = [], put = (x, len) => { for (let i = len - 1; i >= 0; i--) bits.push(x >> i & 1); };
    if (v.length > 20 || v.includes(-1)) throw new Error('QR: text'); put(2, 4); put(v.length, 9); for (let i = 0; i < v.length; i += 2) if (i + 1 < v.length) put(v[i] * 45 + v[i + 1], 11); else put(v[i], 6);
    put(0, Math.min(4, 128 - bits.length)); while (bits.length % 8) bits.push(0); const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < 16; i++) data.push(i % 2 ? 17 : 236);
    const mul = (a, b) => { let x = 0; for (let i = 7; i >= 0; i--) { x = x << 1 ^ (x >> 7) * 285; if (b >> i & 1) x ^= a; } return x; }; let gen = [1], power = 1; for (let i = 0; i < 10; i++) { const next = [...gen, 0]; gen.forEach((g, k) => { next[k + 1] ^= mul(g, power); }); gen = next; power = mul(power, 2); }
    const rest = [...data, ...Array(10).fill(0)]; for (let i = 0; i < 16; i++) { const f = rest[i]; if (f) gen.forEach((g, k) => { rest[i + k] ^= mul(g, f); }); } const all = [...data, ...rest.slice(16)].flatMap(b => [7, 6, 5, 4, 3, 2, 1, 0].map(i => b >> i & 1));
    const m = Array.from({ length: n }, () => Array(n).fill(null)); for (const [a, b] of [[0, 0], [14, 0], [0, 14]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) if (m[b + y]?.[a + x] !== undefined) { const d = Math.max(Math.abs(x - 3), Math.abs(y - 3)); m[b + y][a + x] = d === 4 || d === 2 ? 0 : 1; }
    for (let i = 8; i < 13; i++) m[6][i] = m[i][6] = i % 2 ? 0 : 1; const F = 0x5412, f = i => F >> i & 1; for (let i = 0; i < 6; i++) m[i][8] = f(i); m[7][8] = f(6); m[8][8] = f(7); m[8][7] = f(8); for (let i = 9; i < 15; i++) m[8][14 - i] = f(i); for (let i = 0; i < 8; i++) m[8][n - 1 - i] = f(i); for (let i = 8; i < 15; i++) m[n - 15 + i][8] = f(i); m[13][8] = 1;
    let k = 0, up = true; for (let x = n - 1; x > 0; x -= 2) { if (x === 6) x--; for (let j = 0; j < n; j++) { const y = up ? n - 1 - j : j; for (const c of [x, x - 1]) if (m[y][c] === null) m[y][c] = (all[k++] || 0) ^ ((y + c) % 2 ? 0 : 1); } up = !up; } return m;
  }
  // The stone look (design/round14): painted parts are CSS classes, see app.css. on / off = pale / dark small button, 1 / 2 the same as a big one, kw = square, gal = round.
  const ic = n => `<i class="ic i-${n}${n.startsWith('k-') ? ' i-k' : ''}"></i>`, pic = n => `<i class="p-${n}"></i>`, btn = (a, html, c = '', label = '', more = '') => `<button type="button" class="${c}" data-a="${a}"${label ? ` aria-label="${label}"` : ''}${more}>${html}</button>`, cot = hue => pic(`dom-${MARKS[hue]}`);      // cot: a house by its colour, dom (in mount): by the seat in the game
  const B = (kind, a, html, c = '', label = '') => btn(a, html, `b k${kind} x-${kind} ${['2', 'off'].includes(kind) ? 'dk' : 'lt'} ${c}`, label), sq = (a, i, label, c = '') => B('kw', a, ic(i), c, label), peg = (a, i, label) => B('gal', a, ic(i), '', label);
  const sw = (a, text, on) => btn(a, `<u class="x-on"></u><u class="x-off"></u><span>${text}</span>`, `b sw lt${on ? ' on' : ''}`, '', ` aria-pressed="${!!on}"`), seg = (path, now, list, c = '') => `<div class="seg ${c}">${list.map(([v, l]) => sw(`set:${path}=${v}`, l, String(now) === String(v))).join('')}</div>`;
  const arr = (a, i, label) => btn(a, ic(i), 'arr', label);      // a plain drawn arrow with nothing under it, in a finger-sized area
  const turnTo = (list, now, by) => list[(list.findIndex(x => x[0] === String(now)) + by + list.length) % list.length][0];
  // on / off is a square stone with a tick; a loudness is a leather strap filled up to its value and its number (0 = off): the two must not look alike.
  const flip = (path, on, l) => btn(`set:${path}=${!on}`, `<span>${l}</span><i class="tgl"><i class="x-kw"></i>${ic('ptaszek')}</i>`, `rw${on ? ' on' : ''}`, l, ` aria-pressed="${!!on}"`);
  const card = (k, n, c = '') => `<i class="kd ${c}"><i class="pc p-k-lipa-${k}"></i><b class="p-n-kolo-lipa"><s>${n}</s></b></i>`, cost = (c, hand) => `<span class="cost">${Object.entries(c).map(([k, n]) => `<span class="${hand && (hand[k] || 0) < n ? 'no' : ''}">${pic(`g-${k}`)}<s>${n}</s></span>`).join('')}</span>`;
  const pause = ms => new Promise(ok => setTimeout(ok, ms));

  // The colours of the six seats of a table when nobody chose any, and as long as a choice does not say otherwise: a list with each of 0-5 once.
  const PLAIN = [0, 1, 2, 3, 4, 5], fair = (l, n = 6) => Array.isArray(l) && l.length === n && l.every(OstojaRoom.isHue) && new Set(l).size === n;

  function mount(el, art, { at = 'menu', look = {}, demo, log, store, connect, report, camera = true, greet = false } = {}) {      // store: remembers the name, the room and the game; connect(onchange, lang): makes the online client (tests, the review page); report: send the error log (the phone only); camera: false when the phone's shell has no camera (start.js); greet: ask for the language at the very first start (the phone only)
    const off = new AbortController(), box0 = f => { try { return f(); } catch { return null; } }, keep = store || box0(() => root.localStorage) || { getItem: () => null, setItem() {}, removeItem() {} };
    // The language: what was chosen in the settings, else the phone's own. Every word on the screen comes from W, so that a switch changes everything with the next drawing; NAMES: the goods.
    // The very first start (play review of 0.2.0, point 118): nothing is chosen yet and nothing was ever played on this phone.
    const hello = greet && [LANG, PREFS, LAST, NAME, SEND, 'ostoja.game', 'ostoja.stats', 'ostoja.online', 'ostoja.hints', 'ostoja.dice', HUE].every(k => box0(() => keep.getItem(k)) == null);
    const W = root.OstojaWords.make(box0(() => keep.getItem(LANG)) || root.OstojaWords.ofPhone()), NAMES = Object.defineProperties({}, Object.fromEntries(M.GOODS.map(k => [k, { enumerable: true, get: () => W.say(`good.${k}`) }]))), choices = (name, list) => list.map(v => [v, W.say(`${name}.${v}`)]), pts = n => W.say('pts', { n }), things = n => W.say('things', { n }), loud = v => v ? String(v) : W.say('off');
    const step = (act, now, list, c = '') => `<div class="step ${c}">${arr(`${act}=${turnTo(list, now, -1)}`, 'wlewo', W.say('step.before'))}<span>${list.find(x => x[0] === String(now))[1]}</span>${arr(`${act}=${turnTo(list, now, 1)}`, 'wprawo', W.say('step.after'))}</div>`;
    const level = (l, max = 8) => `<small class="${wide(l.replace(/m/g, 'mmm'), max).trim()}">${l}</small>`;
    // Bot level: a seat that grows from a stool to a throne. The button of a bot opens a window with the five, and with a person where somebody can sit instead (open: which words go with that).
    const lvl = (v, small) => v === 'open' ? ic('ludzie') : pic(`b${small ? 's' : 't'}-${+v + 1}`), lvb = (i, now) => B('on', `level:${i}`, `${lvl(now)}<span>${W.say(`level.${now}`)}</span>${ic('wprawo')}`, 'lvb');
    const levels = (act, now, open) => `<div class="five">${[...LEVELS.map(l => [l, `level.${l}.line`]), ...open ? [['open', open]] : []].map(([v, line]) => btn(`${act}=${v}`, `${lvl(v)}<span><b>${W.say(`level.${v}`)}</b><small>${W.say(line)}</small></span>`, `it${v === now ? ' on' : ''}${v === 'open' ? ' ktos' : ''}`, '', ` aria-pressed="${v === now}"`)).join('')}</div>`;
    const amount = (path, v) => path === 'look.text' ? v === OLD.zwykly ? W.say('text.zwykly') : `${Math.round(SIZES[v] * 100)}%` : loud(v);
    const slide = (path, v, l, more = '', row = '') => `<div class="rw sl${row}"><span>${l}</span><b class="sv">${amount(path, v)}</b><span class="sld${more}" style="--v:${v}"><i class="fil"></i><i class="gk"></i><input type="range" min="0" max="10" step="1" value="${v}" data-range="${path}" aria-label="${l}"></span></div>`;
    const st = { lang: W.lang, screen: 'menu', sheet: null, tab: 'wyglad', look: { mark: 'plotno', line: 'slabe', time: 'zmienna', speed: 'srednio', quality: 'auto', text: OLD.zwykly, steady: true, ports: 'dotyk', skin: '9', dice: box0(() => keep.getItem('ostoja.dice')) || 'malachite', ...look }, sound: { all: true, music: 4, fx: 7, tick: true }, play: { confirm: true, pace: 'spokojne', turns: true, spots: true, hints: true, wait: true, list: 'srednio' }, set: { size: 'duza', shape: 'losowa', deal: 'rowny', costs: 'klasyczne', own: null, early: false, trade: 'tura', tales: true, awards: true, market: true, clock: null, seed: 4, seats: [{ me: 1 }, { bot: 2 }, { bot: 2 }, { bot: 2 }], hues: PLAIN }, game: null, code: '', hue: 0, host: false, name: box0(() => keep.getItem(NAME)) || '', version: '0.1', art: '', picks: {}, reply: null, tale: null, ask: null, send: box0(() => keep.getItem(SEND)) !== 'off' };
    { const p = box0(() => JSON.parse(keep.getItem(PREFS))) || {}; if (p['play.fast'] === true) p['play.pace'] ??= 'bardzo'; p['look.text'] = OLD[p['look.text']] ?? p['look.text']; st.look.text = OLD[st.look.text] ?? st.look.text; for (const [path, list] of Object.entries(CHOICE)) { const [a, b] = path.split('.'); if (list.includes(p[path]) && !(a === 'look' && b in look)) st[a][b] = p[path]; } }
    const settle = () => box0(() => keep.setItem(PREFS, JSON.stringify(Object.fromEntries(Object.keys(CHOICE).map(path => { const [a, b] = path.split('.'); return [path, st[a][b]]; })))));      // the settings are written down
    const weigh = () => root.OstojaView?.fine?.(st.look.quality, +box0(() => keep.getItem(LIGHT)) || 0, n => box0(() => keep.setItem(LIGHT, n))); weigh();      // fine, light or simple pictures; how much this phone was too slow for (1: the fine ones, 2: the detailed fields too) stays on it
    {      // the new-game screen starts with what was played last
      const d = box0(() => JSON.parse(keep.getItem(LAST))) || {}, s = st.set, ok = { size: SIZE, shape: SHAPE, deal: ['rowny', 'losowy'], costs: [...Object.keys(M.COSTS), 'wlasne'], early: YESNO, trade: ['tura', 'wszyscy'], tales: YESNO, awards: YESNO, market: YESNO, clock: OstojaRules.CLOCKS }; if (!d.costs) delete d.deal; for (const [k, list] of Object.entries(ok)) if (list.includes(d[k])) s[k] = d[k]; if (OstojaRules.prices('wlasne', d.own)) s.own = d.own; else if (s.costs === 'wlasne') s.costs = 'klasyczne';      // written down before there were costs: the deal was not chosen then, only what the game began with
      if (d.lv === undefined && Array.isArray(d.seats)) d.seats = d.seats.map(OstojaSave.seat);      // from when there were three levels
      if (Array.isArray(d.seats) && d.seats.length > 1 && d.seats.length < 7 && d.seats.every((p, i) => i === 0 ? p?.me : p?.local || [0, 1, 2, 3, 4].includes(p?.bot))) s.seats = d.seats.map((p, i) => ({ ...i === 0 ? { me: 1 } : p.local ? { open: 1, local: 1 } : { bot: p.bot }, ...p.bot === undefined && typeof p.name === 'string' && p.name ? { name: p.name.slice(0, 16) } : {} }));
    }
    // Colours. st.hue: mine, kept on the phone. st.set.hues: whose is which on the screen of a new game, by seat, the ones left over behind them; so a colour that is chosen changes places with the one that was there.
    const swapHue = (i, hue) => { const l = [...st.set.hues], j = l.indexOf(hue); [l[i], l[j]] = [l[j], l[i]]; st.set.hues = l; }, likes = hue => { st.hue = hue; box0(() => keep.setItem(HUE, String(hue))); };
    { const d = box0(() => JSON.parse(keep.getItem(LAST)))?.hues, own = box0(() => JSON.parse(keep.getItem(HUE))); if (fair(d)) st.set.hues = d; if (OstojaRoom.isHue(own)) st.hue = own; swapHue(0, st.hue); }
    // In a game everything that is coloured asks by the seat; only the board gets the colours themselves (dyed). A game from before the choice (0.2.0) has none: seat and colour are the same number.
    const hue = seat => G()?.hues?.[seat] ?? seat, bySeat = list => Object.defineProperties([], Object.fromEntries(list.map((_, i) => [i, { enumerable: true, get: () => list[hue(i)] }]))), TEAM = bySeat(DYES), T = bySeat(MARKS), dom = t => pic(`dom-${T[t]}`), dyed = m => ({ ...m, houses: m.houses.map(h => ({ ...h, team: hue(h.team) })), roads: m.roads.map(h => ({ ...h, team: hue(h.team) })) });
    st.camera = camera && !!root.OstojaScan?.can();      // the button for scanning is there only where a camera can be asked for
    { const last = box0(() => keep.getItem(ART)), pool = ARTS.filter(a => a !== last); st.art = pool[Math.floor(Math.random() * pool.length)]; box0(() => keep.setItem(ART, st.art)); }
    el.classList.add('ost'); el.innerHTML = '<div class="view"></div><div class="turn"></div><div class="hud"></div><div class="page"></div><div class="fx"></div>'; const [box, row, hud, page, fx] = el.children; let V, over = 0, u = 1;      // fx: what flies over the game and stays while the screen is drawn anew
    if (st.look.skin) { el.classList.add(`skin-${st.look.skin}`); const l = root.document?.createElement?.('link'); if (l && el.appendChild) { l.rel = 'stylesheet'; l.href = `skins/skin-${st.look.skin}.css`; el.appendChild(l); } }      // another button set (design/round21/look/skins); no setting in the menu
    const fit = () => { u = Math.min(el.offsetWidth / 314, el.offsetHeight / 620) || 1; el.style.setProperty('--u', u); for (const x of [row, hud, page, fx]) if (x) x.style.zoom = u; };      // the design is a phone 314 wide
    let me = 0; const G = () => st.game, my = () => G().hands[me], canAct = () => { const g = G(); return !!g && !g.veil && !g.air && g.turn === me && R.acting(g.s); };      // R.acting: after the dice, or before them too in a game made so. air: the dice have not landed yet; veil: several people on this phone and none of them has it in hand: no cards are shown
    // Once the dice lie everybody may make an offer: the player on turn to all, the others to the one on turn, with "each with each" to all.
    const canTrade = () => { const g = G(); return !!g && !g.veil && !g.air && R.acting(g.s); }, hot = () => G()?.people?.length > 1;
    // What is heard (sound.js): what I do at its full loudness, bots and other players clearly quieter, quick bots more quietly still.
    const Snd = root.OstojaSound?.create({ set: () => st.sound, log, keep }), whose = p => G()?.people.includes(p) ? {} : { loud: st.play.pace === 'bardzo' ? .22 : .35, far: true };
    const near = () => 96 * u / V.W, safe = () => ({ top: 44 * u - (box.offsetTop || 0), bottom: (st.sheet === 'build' ? 262 : FOOT) * u });      // near: a field is as big as on the picked picture
    const goal = (n = st.set.seats.length) => OstojaRules.target(st.set.size, n);      // points to win follow the map and the number of players
    const PAGES = { menu, saves, setup, online, join, lobby, rules, result };

    // ---- the game itself: src/rules.js holds the state, src/bots.js plays the others; here only what is on the screen
    const R = OstojaRules, FULL = Object.fromEntries(M.GOODS.map(k => [k, 0])), list = o => Object.entries(o).filter(x => x[1]).map(([k, n]) => W.say('amount', { n, good: NAMES[k] })).join(', ');
    const table = more => Object.assign({
      mode: null, port: null, say: '', since: Date.now(), asked: '', waited: 0, opened: 0, until: null, hold: false,      // waited / opened: the newest offer of mine that a bot's turn has waited for / whose answers opened the stall; hold: I have opened the stall in somebody else's turn
      get map() { return this.s.map; }, get g() { return R.board(this.s.map).g; }, get turn() { return this.s.turn; }, get rolled() { return this.s.phase === 'main'; }, get opening() { return this.s.phase === 'start' ? (this.s.start.step >= this.s.players ? 2 : 1) : null; }, get dice() { return this.s.dice || this.shown || [3, 4]; }, get target() { return this.s.target; }, get round() { return this.s.round - 1; }, get hands() { return this.s.hands.map(h => ({ ...FULL, ...h })); },
    }, more), pictures = () => { if (root.Image) for (const n of ['w-swit', 'w-uczta', 'w-remis', 'g-stoisko', 'szyldy-port', 'szyldy-gracze', 'szyldy-targ']) new Image().src = `a/${n}.webp`; };
    const person = (p, i, many) => p.me && !many ? W.say('you') : esc(p.name || i === 0 && st.name || W.say('player.n', { n: i + 1 })), here = p => p.me || p.open;      // on one phone with others everybody has a name
    // The name of the bot on seat i: drawn once for the next game, and never one that a person at the table has.
    const bot = i => { const l = st.set.seats, p = l[i], people = l.flatMap((q, j) => here(q) ? [q.name || person(q, j, true)] : []); if (!p.name || people.some(n => n.toLowerCase() === p.name.toLowerCase())) Object.assign(p, OstojaRoom.botNames(1, [...people, ...l.map(q => q.name).filter(Boolean)], undefined, W.lang)[0]); return p.name; };
    const chosen = ({ size, shape, deal, trade, seed, tales, awards, market, costs, own, early, clock }) => ({ size, shape, deal, trade, seed, tales, awards, market, costs, own, early, clock: clock ?? TURN });      // what a room is told
    const limit = () => st.set.clock ?? (st.set.seats.filter(here).length > 1 ? TURN : 0);      // seconds a turn lasts; not chosen (null): only where people wait for each other
    // The island that is chosen on the setup screen, made once for all who ask for it: that takes a weak phone a tenth of a second
    let made = {}; const chosenIsle = () => { const { seed, size, shape, deal } = st.set; return [seed, size, shape, deal].join(); }, island = () => { const k = chosenIsle(); if (made.k !== k) made = { k, map: OstojaMap.make(st.set) }; return made.map; };
    function begin(place = true) {
      const seats = st.set.seats, n = seats.length, people = seats.flatMap((p, i) => here(p) ? [i] : []), random = () => 1 + Math.floor(Math.random() * 1e6);
      me = people[0] ?? 0; const g = st.game = table({ key: Save.KEYS.find(k => box0(() => keep.getItem(k)) === null), s: R.create({ map: island(), players: n, tradeRule: st.set.trade, tales: st.set.tales, awards: st.set.awards, market: st.set.market, costs: st.set.costs, own: st.set.own, early: st.set.early, clock: limit(), loose: people.length < 2, seed: random(), first: Math.floor(Math.random() * n) }), levels: seats.map(p => p.bot ?? 2), names: seats.map((p, i) => here(p) ? person(p, i, people.length > 1) : bot(i)), people, hues: st.set.hues.slice(0, n), spent: 0, veil: people.length > 1, setup: JSON.parse(JSON.stringify(st.set)) });
      if (!place) { while (g.s.phase === 'start') g.s = R.apply(g.s, OstojaBots.choose(R.view(g.s, g.s.turn), 2)); g.s = { ...g.s, turn: me, first: me }; g.veil = false; } else setTimeout(run);
      st.screen = 'game'; st.sheet = null; st.trade = st.reply = undefined; st.picks = {}; pictures(); persist(); if (place) box0(() => keep.setItem(LAST, JSON.stringify({ ...st.set, lv: Save.LEVELS })));
    }
    // ---- live saving (save.js): every game on this phone is written down after every move, each in its own place (g.key); a finished one is forgotten
    let unsaved = false, stock = null;
    // How long a game has been played, for its summary: the time between its moves, of a longer break five minutes. Not known (undefined) for a game that began before this was counted, or on another phone.
    const lasts = g => { const t = Date.now(); if (g.spent !== undefined) g.spent += Math.min(Math.max(0, t - g.since), 300_000); g.since = t; };
    function persist() {
      const g = G(); if (!g || g.online || g.past) return; stock = null; if (g.kept !== g.s) { g.kept = g.s; g.at = Date.now(); lasts(g); }
      try { if (g.s.over) { if (g.key) keep.removeItem(g.key); } else if (g.key) keep.setItem(g.key, Save.pack(g, me)); else throw new Error('no place left'); g.lost = false; }
      catch (e) { if (!unsaved) log?.report('save', new Error(`the game was not saved: ${e?.name}`)); unsaved = g.lost = true; if (!g.warned && !st.sheet && st.screen === 'game') { g.warned = true; fault('space'); } }      // the storage is full or closed: the game goes on, what was written before stays, and it is said once
    }
    // All games that wait, the last played first: [{ key, d }]. One that cannot be read is dropped here.
    const games = () => { const g = G(), l = stored(); return !g || g.online || g.past || g.s.over || l.some(x => x.key === g.key) ? l : [{ key: String(g.key), d: Save.unpack(Save.pack(g, me)) }, ...l]; };      // the one on the table that could not be written down, too
    const stored = () => stock ??= Save.KEYS.flatMap(key => {
      const text = box0(() => keep.getItem(key)); if (!text) return [];
      try { return [{ key, d: Save.unpack(text) }]; } catch (e) { box0(() => keep.removeItem(key)); log?.report('save', new Error(`a saved game was dropped: ${e.message}`)); return []; }
    }).sort((a, b) => b.d.at - a.d.at);
    function recall() {      // the last played game lies on the table again; it is the first of my games
      const [last] = games(); if (!last) return; lay(last);
      if (box0(() => keep.getItem(LAST)) === null) { const { hues, ...set } = JSON.parse(JSON.stringify(last.d.setup)); Object.assign(st.set, set); }
    }
    function lay({ key, d }) {
      const many = d.people.length > 1; me = many && d.people.includes(d.me) ? d.me : d.people[0];
        st.game = table({ key, at: d.at, kept: d.s, s: { ...d.s, loose: !many }, levels: d.levels, names: d.names, people: d.people, hues: d.hues, waited: d.waited, asked: d.asked, shown: d.shown, setup: d.setup, clock: d.clock, spent: d.spent, log: Array.isArray(d.log) && !/[<>]/.test(JSON.stringify(d.log)) ? d.log : [], veil: many, back: true }); relabel(st.game); pictures();      // several people on one phone: the doors first
    }
    // ---- the last finished game once more (play review of 0.2.0, point 158): its end screen with the island and the summary, as it was. Nothing can be played in it (past); under: what lay on the table before, and who had the phone
    const relive = (d, under) => table({ past: true, under, rung: true, s: d.s, levels: d.levels, names: d.names, people: d.levels.flatMap((l, i) => l === null ? [i] : []), hues: d.hues, spent: d.spent, log: [] });
    const asked = () => G().s.offers.find(o => o.to.includes(me) && !o.answers[me]);      // an offer that waits for my answer
    const free = (t, k) => R.places({ ...G().s, turn: t }, t, k);
    const say = (t, ms = 2600) => { const g = G(), n = ++over; g.say = t; setTimeout(() => { if (n === over && G() === g) { g.say = ''; draw(); } }, ms); };
    // A tap that cannot do anything says why, before every other line; or the words already in the window are pointed at.
    let denied = false; const refuse = text => { const g = G(); denied = true; g.no = text; const n = ++noes; const timer = setTimeout(() => { if (n === noes && G() === g) { g.no = ''; draw(); } }, 2600); timer.unref?.(); }; let noes = 0;
    const nudge = () => { const e = page.querySelector?.('.cnt .note,.ofw .note,.one .note,.win .note'); if (!e) return; denied = true; if (!quiet()) e.animate?.([{ transform: 'none' }, { transform: 'scale(1.09)' }, { transform: 'none' }], 300); };
    const cellAt = k => G().map.cells.find(c => `${c.q},${c.r}` === k), middle = c => ({ x: c.q / 2 + .5, y: c.r * .54 + .36 });
    const she = p => (G().online ? G().seats : G().setup?.seats)?.[p]?.she;      // she: which form of a verb goes with the name; not known for people
    function tell(e) {      // one event of the rules as a short sentence, or nothing. The words are in words.js
      const g = G(), many = hot(), who = g.names[e.player], mine = !many && e.player === me, me_ = !many && e.from === me, t = e.type, w = (key, more) => W.say(key, { who, she: she(e.player), ...more }), bag = o => Trade.words(o);      // on a shared phone everybody is called by name
      if (t === 'roll') { g.shown = e.dice; return w(mine ? 'roll.me' : 'roll', { n: e.dice[0] + e.dice[1] }); } if (t === 'harvest') { const x = many ? '' : list(e.got[me] || {}); return x ? w('harvest.me', { goods: x }) : ''; }
      if (t === 'thief') return me_ ? w('thief.fromMe', { goods: NAMES[e.good] }) : mine && e.good ? w('thief.me', { goods: NAMES[e.good] }) : mine ? '' : w('thief'); if (t === 'night') return w('night');
      if (t === 'build') return mine ? '' : w(`build.${e.kind}`); if (['accept', 'refuse', 'counter'].includes(t)) return me_ ? w(t) : ''; if (t === 'wish') return mine || !e.get && !e.give ? '' : e.get ? w('wish.get', { get: bag(e.get) }) : w('wish.give', { give: bag(e.give) });
      if (t === 'bank') return mine ? '' : w('bank', { give: bag({ [e.give]: e.rate }), get: bag({ [e.get]: 1 }) }); if (t === 'market') return mine || !e.give ? '' : w('market', { give: bag(e.give), get: bag(e.get) });
      if (t === 'take') return me_ ? w('take.me', { get: bag(e.get), give: bag(e.give) }) : mine ? w('take.me', { who: g.names[e.from], she: she(e.from), get: bag(e.give), give: bag(e.get) }) : w('take', { other: g.names[e.from], give: bag(e.get), get: bag(e.give) });
      if (t === 'undo') return mine ? '' : w(`undone.${e.kind}`); if (t === 'discard') return w(mine ? 'discard.me' : 'discard', { things: things(e.n) }); if (t === 'buy') return mine ? '' : w('buy'); if (t === 'play') return mine ? w('play.me', { card: W.say(`card.${e.kind}`) }) : '';
      if (t === 'award') return w(e.player === null ? 'award.nobody' : mine ? 'award.me' : 'award', { award: W.say(`award.${e.award}`) }); return '';
    }
    function play(move) {      // every move of anybody goes through here
      const g = G(); g.s = R.apply(g.s, move); Extras.keep(g.s.last); persist(); show_();
    }
    const show_ = () => { try { told(); } catch (e) { log?.report('told', e); el.dataset.error = e.message; } };      // the move is done: a fault in what is only shown of it must not stop the game
    function told() {      // what just happened, as a line; and the end. A roll is told once its dice lie and the cards have flown; what it gave me has a line of its own, which the next words do not push out.
      const g = G(), ev = g.s.last, r = ev.find(e => e.type === 'roll'), none = !!r && !ev.some(e => e.type === 'harvest' && e.got.some(x => Object.values(x || {}).some(Boolean))), more = [g.online ? Extras.overdue(ev) : '', opens(ev)];
      if (r) { g.shown = r.dice; g.cards = []; }
      const speak = thrown => { const deal = r && !none, l = ev.filter(e => !((thrown || deal) && e.type === 'roll' || deal && e.type === 'harvest' || large.has(e))); if (deal) { g.feed = []; present({ ...Extras.dealt(ev), list: true, ms: LISTED[st.play.list] }); } const pics = l.flatMap(e => Extras.pictures(e)), t = [...l.filter(e => !Extras.pictures(e).length).map(tell), none && !thrown ? W.say('roll.nobody') : '', ...more].filter(Boolean).join('. '); if (t) say(t, 3200); feed(pics); }, seen_ = st.screen === 'game', mine = g.veil ? null : ev.find(e => e.type === 'harvest')?.got[me] || ev.find(e => e.kind === 'dozynki' && e.player === me)?.got;
      if (r) Stats.save(); if (g.online) Extras.keep(ev); called(); const large = new Set(seen_ ? announce(ev) : []); if (seen_ && Fx?.can(fx)) setTimeout(() => passed(ev)); const pay = payout(ev, r), lit = r ? g.s.map.cells.filter(c => c.n === r.dice[0] + r.dice[1] && c.t !== 'pust' && R.cellKey(c) !== g.s.thief) : [...new Set((pay || []).map(c => c.key))].map(cellAt);      // lit: every field with the rolled number, but the thief's (or the one of a tale card)
      for (const e of ev) if (e.type === 'take' && e.player === me) note(tell(e));      // said in the stall too: the offer leaves the table
      if (r && (g.rolling = seen_ ? tumble(r.dice, r.player) : null)) {      // until the dice lie (air), nothing of the turn can be done
        const roll = g.air = g.rolling; g.held = mine; roll.then(() => { if (g.air !== roll) return; g.air = null; if (G() === g) draw(); });
        // one after the other: the number stands large (dice.js), the fields light up and the goods fly; or it says that there was nothing. A tap on the island hurries what is left of it.
        const show = g.show = {}, on = () => G() === g && st.screen === 'game', breath = ms => show.fast ? null : new Promise(ok => { show.skip = ok; setTimeout(ok, ms * Math.min(1, haste(r.player))); });
        g.rolling = roll.then(() => { if (on() && none) Fx?.word(fx, W.say('roll.nobody')); if (on()) V?.glow?.(lit); return on() && breath(none ? 1100 : 480); }).then(() => on() && fly(pay)).then(() => { g.held = g.show = null; if (G() === g) { speak(true); draw(); } });
      } else { if (r && seen_) Snd?.fx('settle', whose(r.player)); if (seen_ && lit.length) V?.glow?.(lit); if (seen_ && pay && Fx?.can(fx)) { g.held = mine; setTimeout(() => G() === g && fly(pay).then(() => { g.held = null; if (G() === g) draw(); })); } speak(); }
      if (seen_ && g.s.phase === 'market' && g.day !== g.s.rolls.length && !ev.some(e => e.type === 'market')) {      // a market day is announced once, when the dice and what they gave are done; only then its window opens (run). Where others wait for me or the clock runs, that window says the same words and comes by itself
        g.day = g.s.rolls.length; const day = () => { if (G() === g) { present(Extras.day()); draw(); } }; if (st.play.wait && alone()) { if (g.rolling) g.rolling = g.rolling.then(day); else present(Extras.day()); } else if (Fx?.can(fx)) g.rolling = Promise.resolve(g.rolling).then(() => { if (G() !== g || st.screen !== 'game') return null; present({ ...Extras.day(), ms: 1700 }); draw(); return pause(1900); });
      }
      if (Snd && seen_) hear(ev); ended(false);
    }
    // What has to be read stands over the island until a tap (extras.js, message): who got what after a roll, a card somebody played, an award, the market day. The game waits for that tap only where one person plays alone and without a clock;
    // everywhere else it goes on underneath, and the next one takes the place of the last. Any tap takes it away, and a button does its own work with the same tap. Switched off (settings) it goes by itself.
    const alone = () => { const g = G(); return !g.online && g.people.length === 1 && !g.s.clock; }, unread = () => alone() && !!G().cards?.some(x => st.play.wait || x.list);
    function present(x) {
      const g = G(), one = { ...x, ms: x.ms ?? (st.play.wait ? 0 : 2800), key: ++shows }; g.cards = [...alone() ? (g.cards || []).filter(y => st.play.wait || y.list) : [], one]; if (g.cards[0] === one) lies(g, one);
    }
    function lies(g, one) {      // it is on the screen from now on; ms: how long, 0 = until a tap
      one.at = Date.now(); if (!one.ms) return; const t = setTimeout(() => { if (G() !== g || off.signal.aborted || g.cards[0] !== one) return; past(g); draw(); run(); }, one.ms); t.unref?.();
    }
    function past(g) { const [one, next] = g.cards; g.cards = g.cards.slice(1); if (next) lies(g, next); one.gone?.(); }
    let shows = 0, popped = 0; const message = () => !st.sheet && G()?.cards?.[0];
    function dismiss() {      // gives true when something that was waited for is gone: then the game goes on (run)
      const g = G(), t = Date.now(); if (!g || st.screen !== 'game' || hud.hidden) return false; if (st.play.wait && g.feed) g.feed = g.feed.filter(x => t - x.at < 300);
      const one = message(); if (!one || t - one.at < 300) return false; past(g); return true;      // 300 ms: a tap that was meant for something else just before
    }
    // What happens, as pictures under the row of players (extras.js): three rows at most, mine first. They stop nothing and stay until the next tap, or go by themselves when that is switched off.
    function feed(list) {
      const g = G(), l = g.feed ??= []; for (const x of list) { x.at = Date.now(); l.push(x); if (st.play.wait) continue; const t = setTimeout(() => { if (!g.feed.includes(x)) return; g.feed = g.feed.filter(y => y !== x); if (G() === g && !off.signal.aborted) draw(); }, x.mine ? 4600 : 3200); t.unref?.(); }
      while (l.length > 3) l.splice(Math.max(0, l.findIndex(x => !x.mine)), 1);
    }
    // The free swaps of a market day are over: from now on everybody trades with everybody, also whoever did not want to swap: the trade window opens by itself for everybody who was asked, except where only the time was up.
    function opens(ev) {
      const g = G(), mine = ev.find(e => e.type === 'market' && e.player === me); if (mine) g.swapped = Extras.overdue([mine]) || g.lapsed ? null : g.s.rolls.length; if (!g.s.fair || g.s.phase !== 'main' || !ev.some(e => e.type === 'market')) return ''; const asked_ = g.swapped === g.s.rolls.length; g.swapped = null;
      if (asked_ && !hot() && !st.sheet && !g.mode && st.screen === 'game' && canTrade()) { st.trade = Trade.fresh('gracze'); holdOn(true); st.sheet = 'trade'; } return W.say('market.open');
    }
    function hear(ev) {      // the dice, the cards in the air and the pieces that arrive are heard from where they move
      const g = G(), deal = e => Snd.fx('deal', whose(e.from === me ? me : e.player));
      for (const e of ev) {
        const o = whose(e.player), t = e.type; if (t === 'take') deal(e); if (t === 'bank') Snd.fx('deal', o); if (t === 'discard') Snd.fx('away', o); if (t === 'market' && e.give) Snd.fx('card', o); if (t === 'buy' || t === 'play') Snd.fx(t, o); if (t === 'award' && e.player !== null) Snd.fx('award', { ...o, at: 900 });
        if (t === 'offer' && !g.veil && g.s.offers.find(x => x.id === e.offer)?.to.includes(me)) Snd.fx('offer'); if ((t === 'accept' || t === 'counter') && e.from === me) Snd.fx('offer', { loud: .7 }); if (t === 'refuse' && e.from === me) Snd.fx('no', { loud: .7 }); if (t === 'undo') Snd.fx('away', o);
        if (t === 'thief' && e.from !== null) Snd.fx(e.from === me ? 'away' : 'card', e.from === me ? {} : o); if (t === 'build' && e.kind === 'rycerz') Snd.fx('stone', o); if (t === 'build' && e.kind !== 'rycerz' && quiet()) Snd.beats({ droga: 'road', wies: 'village', miasto: 'town' }[e.kind], 1, o);      // nothing moves: heard at once
      }
      if (g.s.phase === 'market' && g.fair !== g.s.rolls.length) { g.fair = g.s.rolls.length; Promise.resolve(g.air).then(() => G() === g && Snd.fx('market', { loud: g.s.pending.includes(me) ? 1 : .5 })); }      // once a seven, when the dice lie
    }
    // A word in the stall about what has just happened: the next tap there takes it away, or a few seconds.
    let noted = 0; const note = text => { const t = st.trade; if (!t) return; const n = ++noted; t.note = text; const timer = setTimeout(() => { if (!off.signal.aborted && n === noted && st.trade === t && t.note === text) { t.note = ''; draw(); } }, 5000); timer.unref?.(); };
    // How fast what this player does is shown, 1 = the pace of a person's own moves; and a tap that hurries the show after a roll.
    const haste = p => G().people.includes(p) ? 1 : { spokojne: 1, szybkie: .8, bardzo: .4 }[st.play.pace];
    function hurry() { const show = G()?.show; if (!show || show.fast) return false; show.fast = true; dice?.stop(); show.skip?.(); Fx?.hurry(fx); return true; }
    // Goods that leave my hand are seen going where they go: to the place that was built on, to the player who gets them, to the bank; what a trade or the thief brings me comes the same way.
    function passed(ev) {
      const g = G(); if (!Fx?.can(fx) || off.signal.aborted || !g || g.veil || hud.hidden || st.screen !== 'game') return; const out = [], cell = k => middleOf(hud.querySelector?.(`.hand [data-good="${k}"] .pc`)), up = { x: fx.offsetWidth / 2, y: 90 };
      const send = (goods, to) => { for (const [k, n] of Object.entries(goods || {})) { const from = cell(k); if (from && to) out.push({ good: k, n, from, to: { ...to, k: .5 } }); } }, bring = (goods, from) => { for (const [k, n] of Object.entries(goods || {})) { const to = cell(k); if (from && to) out.push({ good: k, n, from, to: { ...to, k: 1 }, land: () => Fx.plus(fx, to, n) }); } };
      for (const e of ev) {
        const mine = e.player === me, t = e.type; if (t === 'build' && mine && !e.free && g.s.phase !== 'start' && g.s.rolls.length) { const b = R.board(g.s.map).g, p = b.corners.get(e.place) || b.edges.get(e.place); send(R.cost(g.s)[e.kind], p && V && spot(p.x, p.y)); }
        if (t === 'buy' && mine) send(R.cost(g.s).karta, up); if (t === 'discard' && mine) send(e.give, up); if (t === 'bank' && mine) { send({ [e.give]: e.rate }, up); bring({ [e.get]: 1 }, up); }
        if (t === 'take' && (mine || e.from === me)) { const other = plate(mine ? e.from : e.player); send(mine ? e.get : e.give, other); bring(mine ? e.give : e.get, other); }
        if (t === 'market' && mine && e.give) { send(e.give, up); bring(e.get, up); } if (t === 'play' && mine) { bring(e.kind === 'wozy' && e.get, up); if (e.kind === 'danina') for (const p of e.from) bring({ [e.good]: 1 }, plate(p)); } if (t === 'play' && !mine && e.from?.includes?.(me)) send({ [e.good]: 1 }, plate(e.player));
        if (t === 'undo' && mine && g.s.phase !== 'start' && !(e.kind === 'droga' && g.s.free > 0)) bring(R.cost(g.s)[e.kind], up);
        if (t === 'thief' && e.good) { if (e.from === me) send({ [e.good]: 1 }, plate(e.player)); else if (mine) bring({ [e.good]: 1 }, plate(e.from)); }
      }
      Fx.pass(fx, out);
    }
    // Which field gives whom what, for the cards: from the events, or worked out here in a game without tale cards and awards.
    function payout(ev, roll) {
      const g = G(), h = ev.find(e => e.type === 'harvest'), extra = ev.find(e => e.type === 'play' && e.kind === 'dozynki'); let fields = h?.fields || extra?.fields;
      if (!fields && h && roll) { const b = R.board(g.s.map), sum = roll.dice[0] + roll.dice[1]; fields = g.s.map.cells.filter(c => c.n === sum && c.t !== 'pust' && R.cellKey(c) !== g.s.thief).flatMap(c => b.around.get(R.cellKey(c)).flatMap(k => { const house = b.house.get(k); return house ? [{ cell: R.cellKey(c), player: house.team, good: c.t, n: house.kind === 'miasto' ? 2 : 1 }] : []; })); }
      return fields?.length ? fields.map(f => ({ key: f.cell, good: f.good, player: f.player, team: T[f.player], n: f.n })) : null;
    }
    // ---- where things are on the screen, in the .fx layer's own pixels
    const spot = (x, y) => { const m = /left:(-?[\d.]+)px;top:(-?[\d.]+)px/.exec(V?.pos(x, y) || ''); return m ? { x: (V.x + m[1] * V.z) / u, y: (V.y + m[2] * V.z) / u } : { x: 0, y: 0 }; };
    const middleOf = e => { const a = e?.getBoundingClientRect?.(); if (!a?.width) return null; const b = fx.getBoundingClientRect(); if (!b.width) return null; const k = fx.offsetWidth / b.width; return { x: (a.left + a.width / 2 - b.left) * k, y: (a.top + a.height / 2 - b.top) * k }; };
    const plate = p => middleOf(row.querySelector?.(`[data-a="who:${p}"]`));      // the middle of a player's box
    const pile = good => middleOf(hud.querySelector?.(`.hand [data-good="${good}"] .pc`));      // the middle of a pile in my hand; null when the hand is not to be seen
    function fly(cards) {      // the cards go down to my hand, or to the name plate of who got them
      const g = G(); if (!cards || !Fx || !V) return Promise.resolve();
      const left = {}; for (const c of cards) if (c.player === me) (left[c.good] ??= []).push(c);
      for (const c of cards) c.from = spot(...Object.values(middle(cellAt(c.key))));
      return Fx.harvest(fx, {
        rate: g.show?.fast ? 6 : g.show ? 1 / haste(g.s.last.find(e => e.type === 'roll')?.player ?? me) : 1, cards,
        goal: c => { if (c.player === me && !g.veil) return { ...pile(c.good) || { x: fx.offsetWidth / 2, y: fx.offsetHeight - 100 }, k: 1 }; const p = plate(c.player); return p ? { x: p.x, y: p.y + 20, k: .45, plate: true } : { x: fx.offsetWidth / 2, y: 24, k: .3 }; },
        land: c => { Snd?.fx('card', whose(c.player)); const l = left[c.good], at = c.player === me && l.at(-1) === c && !g.veil && G() === g && st.screen === 'game' && pile(c.good); if (at) Fx.plus(fx, at, l.reduce((n, x) => n + x.n, 0)); if (c.player === me && g.held?.[c.good]) { g.held = { ...g.held, [c.good]: g.held[c.good] - c.n }; if (G() === g) draw(); } },
      });
    }
    // A tale card somebody plays (or the one I have just bought) is shown large, and so is an award that changes hands: it goes to the plate of its new holder. Gives the events that need no row of their own any more.
    function announce(ev) {
      const g = G(), out = [], on = () => G() === g && st.screen === 'game';
      for (const e of ev) {
        const mine = e.player === me; if (e.type === 'play' && (hot() || !mine)) { present({ ...Tales.shown(e, g.names[e.player], !hot() && !mine), ...mine ? { ms: 1000 } : {} }); out.push(e); }      // my own card (shared phone) is gone quickly
        if (e.type === 'buy' && !hot() && mine && e.kind) present({ ...Tales.shown(e), gone: () => setTimeout(() => { const to = on() && !g.veil && middleOf(hud.querySelector?.('.hand .tale .pc')); if (to) Fx?.pass(fx, [{ pic: 'p-tb-lupek', n: 1, from: { x: fx.offsetWidth / 2, y: 190 }, to: { ...to, k: 1 }, land: () => Fx.plus(fx, to, 1) }]); }) });
        if (e.type === 'award' && e.player !== null) { const fly = more => on() && Fx?.award(fx, { kind: e.award, title: W.say(`award.${e.award}`), from: e.from === null ? null : plate(e.from), to: plate(e.player), ...more }); if (st.play.wait) { present({ ...Extras.prize(e), gone: () => fly({ held: true }) }); out.push(e); } else setTimeout(fly, 500); }
      }
      return out;
    }
    const quiet = () => !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches; let toss = false, threw = false, dice = null;      // dice: the roll that is on the screen right now
    let still = null; const calm = roll => { if (!roll || still === roll) return; still = roll; OstojaView.rest?.(6000); roll.shown.then(() => { if (still === roll) { still = null; OstojaView.rest?.(0); } }); };      // while dice are in the air nothing else is drawn
    function tumble(values, player) {      // the picked roll over the island (dice.js); null where nothing can or should move
      if (!fx?.append || !root.OstojaDice || !root.requestAnimationFrame || quiet()) return null; dice?.stop();
      const g = G(), roll = dice = OstojaDice.roll(fx, { skin: st.look.dice, heard: (th, speed) => Snd?.dice(th, speed, whose(player)), behind: OstojaDice.under?.(box, V), dice: values, corner: { x: fx.offsetWidth - 34, y: fx.offsetHeight - FOOT - 8 }, speed: player === me || g.people.includes(player) ? 1 : { spokojne: 1.1, szybkie: 1.4, bardzo: 2.4 }[st.play.pace], thief: R.on(g.s, 'thief') && g.s.thief !== null ? 'ui/zlodziej.webp' : '', pictures: !!OstojaView.light });
      calm(roll); el.classList.add('rolling'); roll.gone.then(() => { if (dice === roll) el.classList.remove('rolling'); }); return roll.shown;
    }
    function ended(at_once = true) {      // the end screen; after the last building a moment later, so that it is seen standing
      const g = G(); if (!g.s.over) return; Stats.save(); const show = () => { g.air = null; if (G() !== g || st.screen !== 'game') return; st.sheet = null; st.screen = 'result'; }; st.winner = g.s.over.winner; st.sheet = null; g.mode = null;
      if (at_once || !Fx?.can(fx) || st.screen !== 'game') { st.screen = 'result'; g.air = null; return; }
      g.air = pause(1800).then(() => safely(() => { if (gone.signal.aborted) return; show(); draw(); }));      // air: nothing can be tapped meanwhile
    }
    // "Wibracja na moją turę": a short buzz when the turn comes to me from somebody else (not on a phone that goes from hand to hand).
    function called() { const g = G(), now = g.s.turn === me && !g.s.over && !hot(); if (now && g.called === false) { Snd?.fx('turn'); if (st.play.turns) buzz(); } g.called = now; }
    const buzz = () => box0(() => root.navigator?.vibrate?.(60));
    const pace = () => PACE[st.play.pace], after = ms => pause(ms * Math.min(1.6, pace())); let running = false;
    // An offer of somebody else never covers what I am doing: it comes when no window is open and no place is being chosen; until then its number stands on the trade button.
    const idle = () => !st.sheet && (!G().mode || G().opening);
    // A bot's move; if the bot fails, any simple legal move keeps the game going, as in the room (room.js).
    const think = q => { try { return OstojaBots.choose(R.view(G().s, q), G().levels[q]); } catch (e) { log?.report('bot', e); return null; } };
    function botPlay(q, m) {      // m is null when the bot failed although it has to move
      const g = G(), simple = () => OstojaRoom.simple(R.legal(R.view(g.s, q), q));
      try { g.s = R.apply(g.s, m || simple()); } catch (e) { log?.report('bot move', e); g.s = R.apply(g.s, simple()); } Extras.keep(g.s.last); persist(); show_();
    }
    // Which bot answers next, and when: since is when each offer that lies there was made.
    function thought(s) {
      const g = G(), since = g.since_ = Object.fromEntries(s.offers.map(o => [o.id, g.since_?.[o.id] ?? Date.now()]));
      return s.offers.flatMap(o => o.to.filter(q => !g.people.includes(q) && !o.answers[q]).map(q => ({ seat: q, at: since[o.id] + OstojaRoom.muse(o, q, false) * Math.min(1, pace()) }))).reduce((a, x) => x.at < a.at ? x : a);
    }
    async function run() {      // lets the others act until it is a person's move; offline only while the game screen is shown
      const g = G(); if (!g) return; if (g.online) return g.rolling ? g.rolling.then(() => { g.rolling = null; if (G() === g && !g.s.over) { wanted(); draw(); } }) : wanted(); if (running) return; running = true;
      try { while (G() === g && !g.s.over && st.screen === 'game') {
        if (g.rolling) { const r = g.rolling; await r; if (g.rolling === r) g.rolling = null; continue; }      // nothing opens or moves while the dice are in the air
        if (unread()) return;      // something is to be read: the tap that takes it away calls run again
        const s = g.s, many = hot(); if (st.sheet === 'offer' && !asked()) { st.sheet = st.reply = null; refuse(W.say('offer.gone')); }      // the offer in the window is gone
        // every answer to a bot's offer is in: it takes one or gives the offer up, also when it is not its turn (as the room does)
        const read = R.acting(s) && s.offers.find(o => o.from !== s.turn && !g.people.includes(o.from) && o.to.every(p => o.answers[p]));
        if (read) { await pause(420 * pace()); if (G() !== g || g.s !== s || st.screen !== 'game') continue; const m = think(read.from); botPlay(read.from, m?.type === 'take' ? m : { type: 'cancel', player: read.from, offer: read.id }); draw(); continue; }
        const p = R.waiting(s)[0], human = g.people.includes(p);
        // everybody with everybody: once a turn, after the dice, the bots not on turn may offer something, on a person's turn too (as the room does)
        const turn = `${s.round},${s.turn}`, talk = R.everyone(s) && s.phase === 'main' && g.asked !== turn && (human || p === s.turn) ? g.names.map((_, q) => q).filter(q => q !== s.turn && !g.people.includes(q)) : [];
        if (many && human && (p !== me || g.veil)) { handOver(p); draw(); return; }      // somebody else on this phone: the doors first
        if (!g.veil && asked() && (p === me || g.turn !== me)) { if (st.sheet !== 'offer' && idle()) { st.sheet = 'offer'; draw(); } return; }      // a busy window is closed first
        if (human) { prompt(); draw(); if (!talk.length) return; }
        else {
          if (many && g.turn !== me && !g.veil) { g.veil = true; shut(); draw(); }
          if (s.phase === 'discard' && !g.veil && s.pending.includes(me) && st.sheet !== 'discard') { prompt(); draw(); }      // my window opens at once, the bots give theirs away meanwhile
          // a bot's turn waits a while for a person who has an answer to their own offer to take
          const holding = R.acting(s) && p === s.turn && !s.offers.some(o => o.to.includes(p) && !o.answers[p]) && !g.veil && s.offers.find(o => o.from === me && s.turn !== me && o.id > g.waited && Object.values(o.answers).some(a => a !== 'nie'));
          if (!holding && g.hold && (st.sheet === 'trade' || st.sheet === 'offer') && R.acting(s) && p === s.turn && !s.offers.some(o => o.to.includes(p) && !o.answers[p])) { draw(); return; }      // I am putting an offer together: the bot on turn waits until I close the stall
          if (holding) { g.until ??= Date.now() + HOLD; if (Date.now() < g.until) { if (!st.sheet && g.opened !== holding.id) { g.opened = holding.id; st.trade = undefined; st.sheet = 'trade'; } draw(); clearTimeout(g.timer); g.timer = setTimeout(() => G() === g && run(), g.until - Date.now()); g.timer.unref?.(); return; } g.waited = s.nextOffer - 1; g.until = null; }
        }
        const owes = q => g.s.offers.some(o => o.to.includes(q) && !o.answers[q]), asks = !human && R.acting(s) && owes(p), next = asks && thought(s);
        const held = g.hold; if (!human) { await pause(asks ? Math.max(0, next.at - Date.now()) : g.turn === me && g.s.phase !== 'start' ? 420 * Math.min(1, pace()) : g.s.phase === 'start' && R.undoable(g.s, me) ? 2200 : (g.s.phase === 'start' ? 420 : 620) * pace()); if (G() !== g || g.s.over || st.screen !== 'game' || g.s !== s || R.waiting(g.s)[0] !== p || g.hold && !held && p === s.turn) continue; }      // after a wait everything is looked at again; on a person's turn nothing waits, the dice have been the pause
        // An offer: every bot that was asked thinks at the same time, each for a time of its own (as in the room), and answers when it is done.
        if (asks) { botPlay(next.seat, think(next.seat)); g.until = null; draw(); continue; }
        if (talk.length) {
          if (g.s !== s) continue; g.asked = turn;
          for (const q of talk) { if (g.s.phase !== 'main') break; const m = think(q); if (!m) continue; if (many && m.type === 'offer' && g.people.includes(g.s.turn)) { m.to = m.to.filter(t => t === g.s.turn || !g.people.includes(t)); if (!m.to.length) continue; } botPlay(q, m); }      // on a shared phone a bot does not ask those who do not hold it
          if (g.s !== s || human) { draw(); continue; }
        }
        botPlay(p, think(p)); const e = g.s.last[0]?.type; g.until = null; draw();
        if (e === 'roll' && !g.rolling || e === 'thief' || e === 'take') if (!unread()) await after(900); if (e === 'play' && !unread()) await after(1700);
      } } catch (e) { log?.report('game', e); el.dataset.error = e.message; } finally { running = false; if (G() !== g) run(); }      // another game was begun meanwhile: its bots have waited for this loop
    }
    // The clock of a game on this phone (what it does is in room.js; online the server keeps it). It stands still while a menu lies over the game, the phone goes from hand to hand, the dice roll, or the app is in the background.
    const C = OstojaRoom.clock, timed = g => ['discard', 'market'].includes(g.s.phase) ? g.s.pending.filter(p => p === me) : g.people.filter(p => p === g.turn); let bell;
    function timing() {
      const g = G(); clearTimeout(bell); if (!g || g.online || !g.s.clock || g.s.over) return;
      const t = Date.now(), runs = st.screen === 'game' && !g.veil && !g.air && !root.document?.hidden && !['pause', 'settings', 'giveup', 'stats', 'mgear', 'moves', 'prices'].includes(st.sheet);
      g.clock = C[runs ? 'go' : 'stop'](C.follow(g.clock, g.s, t, 0, hot() ? me : ''), t); if (!runs || !timed(g).length) return;
      const left = C.left(g.clock, t); bell = setTimeout(() => { if (G() === g) safely(() => { if (!C.left(g.clock, Date.now())) overtime(); draw(); }); }, left > C.LAST ? left - C.LAST : left); bell.unref?.();      // drawn again when the last seconds begin
    }
    function overtime() { const g = G(), [p] = timed(g); if (p === undefined) return; shut(); const m = C.late(R.view(g.s, p)); if (m.type === 'end') Extras.log({ type: 'missed', player: p }); g.lapsed = true; botPlay(p, m); g.lapsed = false; say(Extras.late(m, me), 3600); run(); }
    // For the screens, online or not: { left: ms, of: ms in all, seats: whose time it is, runs }, or null without a clock.
    const clockNow = () => { const g = G(), t = Date.now(), c = g?.online ? client?.state.clock : g?.clock; if (!c || g.s.over || !g.online && !timed(g).length) return null; return g.online ? { left: Math.max(0, c.ends - t), of: c.of, seats: c.seats, runs: true } : { left: C.left(c, t), of: ['discard', 'market'].includes(g.s.phase) ? C.SIDE : g.s.clock * 1000, seats: timed(g), runs: c.from !== null }; };
    // The bot on turn waits while I put an offer together: here run() does, in a room the server.
    const holdOn = on => { const g = G(); if (!g || g.hold === on || on && (g.turn === me || g.people.includes(g.turn))) return; const b = g.seats?.[g.turn]; if (g.online && (g.hold || b?.bot !== undefined || b?.auto)) client.hold?.(on); g.hold = on; };
    const shut = () => { const g = G(); g.mode = g.port = null; st.reply = null; st.picks = {}; if (['trade', 'tales', 'tale', 'build', 'offer', 'market', 'discard', 'victim'].includes(st.sheet)) st.sheet = null; };      // windows that show one person's cards
    const handOver = p => { const g = G(); shut(); g.veil = true; g.cover = p; st.sheet = 'cover'; };
    // The goods chosen for a seven are cleared once, when its window first opens: a look into the menu keeps them. One seven has one roll.
    const first = what => { const g = G(), k = `${what} ${g.s.rolls.length}`; if (g.chose === k) return false; g.chose = k; return true; };
    function prompt() {      // what the game now wants from me
      const g = G(), ph = g.s.phase, busy = ['pause', 'settings', 'quit', 'giveup', 'stats', 'moves', 'prices'].includes(st.sheet); if (g.back && R.acting(g.s)) { g.back = false; if (g.s.free > 0 && g.turn === me && !g.mode && !st.sheet) aim('droga'); } if (ph === 'start') { if (!g.mode) aim(g.s.start.from ? 'droga' : 'wies'); } else if (ph === 'thief') { const l = R.thiefReach(g.s); if (!l.length) { (g.online ? act : play)({ type: 'thief', player: me, cell: g.s.thief, from: null }); return; } if (!g.mode) { g.mode = { kind: 'zlodziej', at: null, places: l.map(k => ({ id: k, ...middle(cellAt(k)) })) }; } } else if (ph === 'market' && g.s.pending.includes(me) && st.sheet !== 'market' && !busy) { if (first('market') || !st.trade) st.trade = { give: null, get: null }; st.sheet = 'market'; } else if (ph === 'discard' && g.s.pending.includes(me) && st.sheet !== 'discard' && !busy) { g.mode = g.port = null; if (first('discard')) st.picks = {}; st.sheet = 'discard'; }
    }
    function act(move, done) {      // my own move. Offline at once; online the server decides, and done() runs after its answer
      const g = G(); if (!g.online) { try { play({ player: me, ...move }); } catch (e) { if (!/^Illegal move: /.test(e?.message)) throw e; refuse(too(move)); run(); return; } run(); done?.(); return; }      // no longer possible: something came in between
      const key = `${move.type} ${move.offer ?? ''}`; if (g.out.includes(key)) return refuse(W.say('net.sent')); g.out.push(key);      // a second tap on the same button before the answer; another offer has its own
      const slow = setTimeout(() => { if (g.out.includes(key) && G() === g) safely(() => { g.slow = true; draw(); }); }, 1200); slow.unref?.();
      client.move(move).then(r => safely(() => { clearTimeout(slow); g.out = g.out.filter(t => t !== key); if (!g.out.length) g.slow = false; if (G() !== g) return; if (r.ok) done?.(); else { Snd?.fx('no'); refuse(r.why === 'move' ? too(move) : textOf(r.why)); } run(); draw(); }));
    }

    // Why a move of mine was refused, in words
    const too = m => ['accept', 'refuse', 'counter', 'take'].includes(m.type) && !G().s.offers.some(o => o.id === m.offer) ? W.say('offer.gone') : Extras.why('move') || W.say('why.move');

    // ---- playing online: the server holds the game (src/room.js) and plays the bots, src/online.js keeps the connection; here only what the screens show of it
    let guests = null, client = null, going = Promise.resolve(), leaving = false;      // going: the last goodbye on its way to the server; nothing new starts before it
    const net = () => client ??= (connect || ((onchange, lang) => OstojaOnline.create({ url: SERVER, store: keep, onchange, lang })))(onNet, () => W.lang), textOf = why => W.say(W.has(`why.${why}`) ? `why.${why}` : 'why.bad');
    const saved = () => !leaving && (connect || root.OstojaOnline) ? net().saved() : null, seeking = () => !!client && !st.inside && ['connecting', 'lost'].includes(client.state.status), hush = () => { if (st.opening || seeking()) { st.opening = false; client.close(); } };      // hush: whoever goes elsewhere no longer waits for the connection
    const fault = why => { if (why !== 'left') { st.fault = why; st.sheet = 'fault'; } }, ask = job => Promise.resolve(job).then(r => safely(() => { if (!r.ok) fault(r.why); draw(); }), e => { log?.report('online', e); });
    const taken = r => r.seats.filter(s => s.who || s.bot !== undefined).length;
    function out(screen) { if (st.game?.online) { st.game = st.kept || null; st.kept = null; me = 0; } st.inside = st.host = false; st.sheet = null; st.screen = screen; }      // a game against bots that was open before comes back
    function quit() { leaving = true; going = client.leave().catch(e => { log?.report('online', e); }).then(() => { leaving = false; if (!gone.signal.aborted) draw(); }); out('menu'); }
    function onNet(state, what) {
      const all = state.room?.phase === 'lobby' ? state.room.seats.filter(s => s.who).length : null; if (guests !== null && all > guests && !leaving) Snd?.fx('join'); guests = all;      // somebody came into the room
      if (leaving) return; safely(() => {
        if (what === 'status') { if (state.status === 'lost') st.lost = true; if (state.status === 'off') { if (st.inside && G()?.online && G().s.over) return aside(); if (st.inside) out('online'); if (state.error) fault(state.error); } }
        else if (st.opening) return; else if (state.room.phase === 'lobby') toLobby(); else if (what === 'view') seen(state.view); else if (G()?.online) people(state.room);
        if (G()?.online) G().time = state.clock; draw();
      });
    }
    // The room is gone after the end (the server closed it, the game was opened on another phone): the end stays on the screen as the last game, with its island and its summary.
    function aside() { const g = G(), d = Stats.record(g), kept = st.kept || null, screen = st.screen === 'game' ? 'game' : 'result', sheet = st.sheet; out(screen); st.game = relive({ ...d, s: { ...g.s, ...d.s } }, { g: kept, me: 0 }); me = d.me; st.sheet = sheet === 'stats' ? sheet : null; draw(); }
    function toLobby() { if (st.game?.online || !st.inside) out('lobby'); else if (st.host !== 'set') st.screen = 'lobby'; st.inside = true; st.lost = false; }
    function naming(g, r) { g.seats = r.seats; g.hues = r.seats.map(s => s.hue); g.real = r.seats.map(s => esc(s.name)); g.names = g.real.map((n, i) => i === me ? W.say('you') : n); }
    function people(r) {      // who lost the connection, who is back, where a bot took over
      const g = G(), old = g.seats; naming(g, r); r.seats.forEach((s, i) => { const o = old[i]; if (!o?.who || i === me) return; if (!s.who || s.auto && !o.auto) say(W.say('net.bot', { who: g.names[i] }), 3200); else if (o.here && !s.here) say(W.say('net.lost', { who: g.names[i] }), 3200); else if (!o.here && s.here) say(W.say('net.back', { who: g.names[i] })); });
    }
    function seen(view) {      // the game after a move of anybody, as far as I may see it
      const over = G()?.online && !!G().s.over, fresh = !G()?.online || over && !view.over; if (fresh) { out('game'); st.kept = G(); st.game = table({ online: true, out: [], cells: view.map.cells, ports: view.map.ports, mark: isle(view.map) }); st.inside = true; pictures(); }
      const g = G(), was = g.s?.phase; if (fresh && view.phase === 'start' && !view.map.houses.length) g.spent = 0; else lasts(g); me = view.me; g.people = [me]; if (g.raw !== view.map) { g.raw = view.map; g.land = isle(view.map) === g.mark ? { ...view.map, cells: g.cells, ports: g.ports } : view.map; }      // after a lost connection the same fields come again: the picture stays where it is
      g.s = { ...view, map: g.land }; naming(g, client.state.room); if (over && !fresh) { st.lost = false; return; } if (fresh || st.lost) { st.lost = false; ended(); } else told();
      const p = g.s.phase, want = p === 'start' ? (g.s.start.from ? 'droga' : 'wies') : p === 'thief' ? 'zlodziej' : null, old = g.mode; if (old && (g.turn !== me || !(['start', 'thief'].includes(p) || R.acting(g.s)) || was === 'start' && p !== 'start' || (want ? old.kind !== want : old.kind === 'zlodziej'))) { g.mode = null; }      // windows and lit places that no longer fit
      if (st.sheet === 'victim' && !g.mode?.at || st.sheet === 'market' && !(p === 'market' && g.s.pending.includes(me)) || st.sheet === 'discard' && !(p === 'discard' && g.s.pending.includes(me)) || st.sheet === 'trade' && g.s.over) st.sheet = null; if (st.sheet === 'offer' && !asked()) { st.sheet = st.reply = null; if (!g.s.over) refuse(W.say('offer.gone')); }      // the stall stays open when a turn is over: it says itself that the dice come first
      run();
    }
    function wanted() {      // online: what the game wants from me now. A window in which I am busy stays; what waits comes when it closes
      const g = G(); if (st.screen !== 'game' || g.out.length || g.s.over) return;      // nothing opens over another screen: coming back asks again
      if (g.s.phase === 'discard' && g.s.pending.includes(me)) return prompt();
      if (asked()) { if (idle()) st.sheet = 'offer'; } else if (g.s.phase === 'market' ? idle() && g.s.pending.includes(me) : g.turn === me) prompt();
      const answer = g.turn !== me && g.s.offers.find(o => o.from === me && Object.values(o.answers).some(a => a !== 'nie'));      // somebody on turn waits for me
      if (answer && !st.sheet && g.opened !== answer.id) { g.opened = answer.id; st.trade = undefined; st.sheet = 'trade'; }
    }
    const called_ = () => /[\p{L}\p{N}]/u.test(st.name) ? st.name : W.say('player');      // the server keeps letters and digits only: a name without any gets a word here
    function open() {      // a new room with what was chosen on the screen before
      const s = st.set, c = net(); if (st.opening) return; st.opening = true;
      const steps = async () => { await going; if (!st.opening) return { ok: false, why: 'left' }; let r = await c.host(called_()); if (r.ok && st.hue) await c.hue(st.hue); if (r.ok && s.seats.length !== c.state.room?.seats.length) r = await c.seats(s.seats.length); if (r.ok) r = await c.set(chosen(s)); for (const [i, p] of s.seats.entries()) if (r.ok && p.bot !== undefined) r = await c.seat(i, p.bot); return r; };
      ask(steps().finally(() => { st.opening = false; if (c.state.room) safely(toLobby); }));
    }

    // ---- building by tapping. The map stays where the player has it: no turn, no window and nobody's piece moves it (review 4, point 6)
    function field(kind, ids) {      // a tale card asks for a field (Dożynki) or a house (Zaciąg): they light up like places to build
      const g = G(), places = ids.map(k => kind === 'dozynki' ? { id: k, ...middle(cellAt(k)) } : R.board(g.s.map).g.corners.get(k)); g.port = null; g.mode = { kind, at: null, places };
    }
    function aim(kind) { const g = G(); st.sheet = null; g.port = null; if (!g.opening && !canAct()) { g.mode = null; return refuse(Extras.why('build') || W.say('no.build')); } g.mode = { kind, at: null, places: free(me, kind) }; if (!g.mode.places.length) { g.mode = null; refuse(W.say(`no.room.${kind}`)); return; } }
    function put(from) {
      const g = G(), { kind, at: p } = g.mode || {}; if (!p) return refuse(Extras.why('build') || W.say('why.move'));
      if (kind === 'zlodziej') { const v = R.victims(g.s, p.id, me); if (v.length > 1 && from === undefined) { st.sheet = 'victim'; return; } g.mode = null; st.sheet = null; return act({ type: 'thief', cell: p.id, from: from ?? v[0] ?? null }); }
      if (kind === 'dozynki' || kind === 'zaciag') { g.mode = null; return act({ type: 'play', kind, [kind === 'dozynki' ? 'cell' : 'place']: p.id }); }
      g.mode = null; const start = g.s.phase === 'start'; act({ type: 'build', kind, place: p.id }, () => { if (!start && !g.s.over) { say(W.say(`built.${kind}`)); if (g.s.free > 0 && kind === 'droga' && g.turn === me) aim('droga'); } });
    }
    let last = 0;
    const ends = e => M.ENDS[e.e].map(i => M.at(e, i));      // a road place: its two corners, in field widths
    const toRoad = (e, x, y) => { const [[ax, ay], [bx, by]] = ends(e), dx = bx - ax, dy = by - ay, k = Math.max(.15, Math.min(.85, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * k, y - ay - dy * k); };      // how far a tap is from the road's middle part
    function tap(x, y, px) {      // x, y in field widths; px = how many pixels one field takes
      const g = G(); if (!g) return; const read = dismiss(); if (read) run(); if ((read || hurry()) && !g.mode) return draw(); if (g.no) g.no = ''; if (st.sheet === 'build') { st.sheet = null; if (!g.mode) { run(); return draw(); } } const twice = Date.now() - last < 320; last = Date.now(); const close = (list, r, far = p => Math.hypot(p.x - x, p.y - y)) => { let win = null, low = r / px; for (const p of list) { const d = far(p); if (d < low) { low = d; win = p; } } return win; }, harbours = g.map.ports.flatMap(p => [{ ...portAt(p), p }, ...st.look.ports === 'zawsze' ? [{ ...seaAt(p), p }] : []]);
      if (g.mode) {      // another place: the piece moves there. A harbour shows its trade also now, and what was chosen stays; a free place comes first only where the finger is really on it
        const { kind, places } = g.mode, field = ['zlodziej', 'dozynki'].includes(kind), far = kind === 'droga' ? e => toRoad(e, x, y) : p => Math.hypot(p.x - x, p.y - y), p = close(places, field ? px * .42 : 30 * u, far), on = field ? px * .28 : (px < 58 ? 8 : px < 74 ? 11 : 14) * u, h = !(p && far(p) * px < on) && close(harbours, Math.min(28 * u, px * .42)), had = g.port;
        g.port = null; if (h) { last = 0; g.port = h.p; return draw(); } if (!p) { if (!had) refuse(Extras.place(kind, x, y)); return draw(); }
        g.mode.at = p; if (!st.play.confirm && !g.opening) return put(), draw(); return draw();      // a tap beside changes nothing
      }
      if (twice) { g.say = ''; if (px < 74) V.look(x, y, near(), true); else V.whole(true); return draw(); }      // two taps: closer, or the whole island
      const had = g.port, h = close(harbours, 28 * u); g.port = null; if (h) { last = 0; g.port = h.p; return draw(); }
      if (!had) { const c = g.map.cells.find(c => { const dx = Math.abs(x - c.q / 2 - .5), dy = Math.abs(y - c.r * .54 - .36); return dx < .5 && dy < .36 - dx * .36; }); if (c) say(c.t === 'pust' ? W.say('land.none') : W.say('land.gives', { land: W.say(`land.${c.t}`), good: NAMES[c.t], n: c.n })); }
      draw();
    }
    const lord = p => G().names.findIndex((_, t) => M.harbours(G().map, t).includes(p));      // whose harbour it is, -1: nobody's yet; then its two corners are ringed
    const portAt = p => { const s = OstojaMap.STEP[p.e]; return { x: p.q / 2 + .5 + s[0] * .40, y: p.r * .54 + .36 + s[1] * (s[1] < 0 ? .56 : .50) - .05 }; };
    let shown = null;      // the harbour whose bubble was up at the last drawing, so it jumps out only once and then leaves like a ghost
    function signs() {
      const g = G(), out = [], near = (p, html, c = '') => `<div class="sign ${c}" style="${V.pos(p.x, p.y)}">${html}</div>`, laid = (e, k) => { const a = V.along?.(e); if (a) return [`left:${a.x.toFixed(2)}px;top:${a.y.toFixed(2)}px;--a:${a.angle.toFixed(1)}deg`, a.length * k]; const [[ax, ay], [bx, by]] = ends(e); return [`${V.pos(e.x, e.y)};--a:${Math.atan2(by - ay, bx - ax)}rad`, Math.hypot(bx - ax, by - ay) * V.W * k]; }, bar = p => { const [at, w] = laid(p, .88); return `<i class="way" style="${at};--c:${TEAM[me]};width:${w}px;height:max(${V.W * .045}px,calc(4px*var(--s)))"></i>`; }, lane = q => { const [at, w] = laid(q, .84); return `<i class="hole lane" style="${at};--len:${w}px"><i></i></i>`; };
      if (g.port && lord(g.port) < 0) for (const i of M.ENDS[g.port.e]) { const [x, y] = M.at(g.port, i); out.push(`<i class="hole still${g.mode ? ' here' : ''}" style="${V.pos(x, y)}"><i></i></i>`); }
      const sea = p => near(seaAt(p), `${p.good ? pic(`g-${p.good}`) : ''}<b>${p.rate}:1</b>`, 'port sea'), board = (p, c = g.port === p ? ` on${shown === p ? '' : ' pop'}` : '') => near(portAt(p), `${p.good ? pic(`g-${p.good}`) : ''}<b>${p.rate}:1</b>`, `port${p.e[0] === 'S' && lord(p) >= 0 ? ' held' : ''}${c}`); if (st.look.ports === 'zawsze') out.push(...g.map.ports.map(sea)); else { if (g.port) out.push(board(g.port)); if (shown && shown !== g.port && g.map.ports.includes(shown)) out.push(board(shown, ' bye')); } shown = g.port;
      for (const c of g.map.cells) if (c.n) out.push(`<b class="num${[6, 8].includes(c.n) ? ' hot' : ''}" style="${V.pos(c.q / 2 + .5, c.r * .54 + .36)}">${c.n}</b>`);
      const man = (pic, x, y, c = '', team) => `<div class="man ${c}" style="${V.pos(x, y)};width:${V.W * .115}px${team === undefined ? '' : `;--c:${TEAM[team]}`}"><img src="ui/${pic}.webp" alt=""></div>`, th = g.s.thief === null ? null : middle(cellAt(g.s.thief)); if (th) out.push(man('zlodziej', th.x - .2, th.y + .16)); for (const k of g.s.knights) { const c = g.g.corners.get(k.place); out.push(man('rycerz', c.x + .19, c.y + .13, 'own', k.team)); }
      const around = (kind, p) => { if (kind === 'droga' || kind === 'wies') return [p.x, p.y]; const quay = g.map.ports.some(o => M.ENDS[o.e].some(i => { const [x, y] = M.at(o, i); return Math.hypot(x - p.x, y - p.y) < .05; })), [x, y] = OstojaBoard.stand(g.map.cells, { at: [p.x, p.y] }); return quay ? [p.x, p.y] : [x, y + .02]; };      // a house by the sea stands a little inland: its circle goes with it
      const ghost = (kind, p) => { if (kind === 'droga') return bar(p); if (kind === 'rycerz' || kind === 'zaciag') return man('rycerz', p.x + .17, p.y + .12, 'own', me); const quay = g.map.ports.find(o => M.ENDS[o.e].some(i => { const [x, y] = M.at(o, i); return Math.hypot(x - p.x, y - p.y) < .05; })); if (quay) {      // the harbour with its roofs, exactly as it will be painted: the grass of the fields hides what reaches over their edge, only the walls of a town stand in front of it
          const town = kind === 'miasto', d = OstojaBoard.dock(quay, hue(me), town), i = art[d.name], ay = town ? 1 - art[d.name.replace('-m', '')].height * (1 - d.ay) / i.height : d.ay, v = V.tall?.(d.y) ?? 1, w = i.width / 320 * d.s, m = middle(quay), [[ax, ay_], [bx, by]] = M.ENDS[quay.e].map(i => M.at(quay, i)), at = (x, y) => `${((d.ax + (d.flip ? d.x - x : x - d.x) / w) * 100).toFixed(1)}% ${((ay + (y - d.y) / (i.height / 320 * d.s * v)) * 100).toFixed(1)}%`, [ex, ey, ox, oy] = [(bx - ax) * 2, (by - ay_) * 2, (d.x - m.x) * 4, (d.y - m.y) * 4];
          return `<i class="ghost quay" style="${V.pos(d.x, d.y)};--v:${v};width:${w * V.W}px;--at:translate(${(d.flip ? d.ax : -d.ax) * 100}%,${-ay * 100}%) scaleX(${d.flip ? -1 : 1})"><img src="parts/${d.name}.webp" alt=""${town && quay.e[0] !== 'N' ? '' : ` style="clip-path:polygon(${[[ax - ex, ay_ - ey], [bx + ex, by + ey], [bx + ex + ox, by + ey + oy], [ax - ex + ox, ay_ - ey + oy]].map(p => at(...p)).join()})"`}></i>`;
        }
        const h = OstojaBoard.home(g.map.cells, { kind, v: 0, at: [p.x, p.y] }), n = `${h.name}-${hue(me)}`; return `<img class="ghost at" src="parts/${n}.webp" alt="" style="${V.pos(h.x, h.y)};width:${art[n].width * V.W / 320}px;--at:translate(${-h.ax * 100}%,${-h.ay * 100}%)">`; };
      if (g.mode?.kind === 'zlodziej' || g.mode?.kind === 'dozynki') { const { at: p, places } = g.mode; for (const q of places) out.push(`<i class="hexa${q === p ? ' on' : ''}" style="${V.pos(q.x, q.y)};width:${V.W}px;height:${V.W * .72}px"></i>`); }
      else if (g.mode) { const { kind, at: p, places } = g.mode; if (st.play.spots) for (const q of places) if (q !== p) out.push(kind === 'droga' ? lane(q) : `<i class="hole ${kind === 'zaciag' ? 'rycerz' : kind}" style="${V.pos(...around(kind === 'zaciag' ? 'rycerz' : kind, q))}"><i></i></i>`); if (p) out.push(ghost(kind, p)); }      // a road: a long shape lying along it; a house: a circle; all stay while one is chosen; switched off (settings) only the chosen place shows
      V.signs(out.join(''));
    }

    // ---- game screen: the island gets the room; nobody's points are shown before the end
    const PIC = () => ({ droga: '<i class="nar p-o-droga"></i>', wies: `<img src="parts/wies1-${hue(me)}.webp" alt="">`, miasto: `<i class="nar p-miasto-${T[me]}"></i>`, rycerz: '<img src="ui/rycerz.webp" alt="">' });
    // A kind of goods as a pile: each further card peeks out a little (up to five edges, then only the number counts).
    const stack = (k, n) => { const under = Math.min(5, Math.max(0, n - 1)); return `<div class="stack${n ? '' : ' zero'}" data-good="${k}" role="img" aria-label="${NAMES[k]}: ${n}">${Array.from({ length: under }, (_, i) => `<i class="peek p-k-lipa-${k}" style="--d:${under - i}"></i>`).join('')}${card(k, n)}</div>`; };
    // The one bar at the bottom: hammer, trade, what everything costs, end of turn, and the gear at the right end.
    function dock(mine, act) {
      const air = G().air ? 'off' : '', off = act || !mine ? '' : 'off', lit = k => Hints.now() === k ? ' lit' : '', stay = off || (mine && G().s.phase !== 'main' ? 'off' : ''), gear = sq('sheet:pause', 'zebatka', W.say('game.menu'), 'gear'), badge = k => k ? `<b class="badge p-n-kolo-lipa"><s>${k}</s></b>` : '';
      return `<div class="dock x-2${mine ? '' : ' wait'}">${sq('sheet:build', 'mlotek', W.say('game.build'), air + lit('build'))}${B('kw', 'sheet:trade', `${ic('handel')}${badge(Trade.waiting() + (G().veil ? 0 : Trade.asked().length))}`, air || (mine ? off : canTrade() ? 'live' : '') + lit('trade'), W.say('game.trade'))}${sq('sheet:prices', 'ksiega', W.say('prices'))}${B('on', 'end', `<span>${W.say('game.end.two')}</span>${ic('k-koniec')}`, `endt${stay ? ' off' : ''}${lit('end')}`, W.say('game.end'))}${gear}</div>`;
    }
    function screenGame() {
      const g = G(), mine = g.turn === me && !g.veil, act = canAct(), mode = g.mode, list = st.sheet === 'build', thief = mode?.kind === 'zlodziej', tale = ['dozynki', 'zaciag'].includes(mode?.kind), aiming = mode && (!thief || mode.at), rollNow = mine && g.s.phase === 'roll' && !g.rolling;
      if (g.s.over) return `${g.say ? `<div class="say"><p>${g.say}</p></div>` : ''}${Extras.after()}`;      // the island after the end
      const task = !mode ? '' : mode.at ? W.say(thief ? 'here.thief' : tale ? 'here.tale' : 'here.build') : thief ? W.say('task.thief') : tale ? W.say(`task.${mode.kind}`) : mode.kind === 'droga' && g.s.free && !g.opening ? W.say('task.roads', { n: 3 - g.s.free }) : !g.opening ? '' : mode.kind === 'droga' ? W.say('task.road') : W.say(g.opening === 1 ? 'task.first' : 'task.second');
      const due = ['discard', 'market'].includes(g.s.phase) && !g.s.pending.includes(me) ? W.say(g.s.phase === 'market' ? 'wait.market' : 'wait', { who: g.s.pending.map(p => g.names[p]).join(', ') }) : '', line = g.no || (g.slow ? W.say('net.sent') : '') || (g.opening || mode?.kind === 'droga' && g.s.free > 0) && task || g.say || task || (g.rolling ? '' : due);
      const whole = t => t.replace(/ × /g, '\u00a0×\u00a0'), say = `<div data-a="sheet:moves" role="button" class="say${mode ? ' aim' : ''}">${line ? `<p>${whole(line)}</p>` : ''}${due && line !== due && !g.opening ? `<p>${due}</p>` : ''}${message() ? Extras.message(message(), !message().ms) : Extras.feed(g.feed)}</div>${message() || list || Extras.undoable() && g.s.phase !== 'roll' ? '' : Hints.show()}${list ? '' : Extras.undo()}`;      // who the game waits for is said as long as it waits
      const piece = k => { const free_ = k === 'droga' && g.s.free > 0, can = free_ || M.canPay(my(), R.cost(g.s)[k]), ready = act && can && free(me, k).length; return btn(`${ready ? 'aim' : 'cant'}:${k}`, `${PIC()[k]}<p>${W.say(`thing.${k}`)}</p>${free_ ? `<span class="cost">${W.say('free')}</span>` : cost(R.cost(g.s)[k], my())}${ic('wprawo')}`, `li${mode?.kind === k ? ' on' : ''}${ready ? '' : ' poor'}${can ? '' : ' short'}`); };      // poor: not to be tapped now; short: cannot be paid
      if (list) return `${say}<div class="scroll pn-zwoj"><div class="hd2"><h5>${W.say('build.what')}</h5>${peg('close', 'krzyzyk', W.say('close'))}</div>${['droga', 'wies', 'miasto', ...R.on(g.s, 'knights') ? ['rycerz'] : []].map(piece).join('')}${Tales.buyItem(act)}</div>`;
      const info = g.port ? `<div class="portinfo pn-maly${aiming ? ' low' : ''}">${g.port.good ? pic(`g-${g.port.good}`) : ic('kotwica')}<p><b>${W.say('port.info', { n: g.port.rate, good: g.port.good ? NAMES[g.port.good] : W.say('port.any') })}</b>${lord(g.port) === me ? W.say('port.mine') : lord(g.port) < 0 ? W.say('port.free') : W.say('port.taken', { who: g.names[lord(g.port)] })}</p></div>` : '';
      if (aiming) return `${say}${info}<div class="chosen${mode.at ? ' yes' : ''}">${thief ? '' : B('on', g.opening || mode.at || tale ? 'none' : 'sheet:build', tale ? W.say(`card.${mode.kind}`) : PIC()[mode.kind] + W.say(`thing.${mode.kind}`))}${mode.at ? B('off', 'put', `${ic('k-zgoda')}${W.say(thief ? 'go.thief' : tale ? 'play' : 'go.build')}`) : ''}${g.opening || thief ? '' : sq('stop', 'krzyzyk', W.say('stop'))}${g.opening || thief ? sq('sheet:pause', 'zebatka', W.say('game.menu'), 'gear') : ''}</div>`;
      const hand = g.veil ? [...M.GOODS, ...g.s.tales ? ['karta'] : []].map(() => '<div class="stack veiled"><i class="kd"><i class="pc p-kb-lipa"></i></i></div>').join('') : M.GOODS.map(k => stack(k, Math.max(0, my()[k] - (g.held?.[k] || 0)))).join('') + Tales.slot();
      return `${say}${info}${btn('roll', g.dice.map(d => root.OstojaDice?.face?.(st.look.dice, d) ?? pic(`kosc${d}`)).join('') + (rollNow ? `<span>${W.say('game.roll')}</span>` : ''), `dice${rollNow ? ' now' : ''}`, W.say('game.roll'))}<div class="hand">${hand}</div>${dock(mine, act)}`;
    }
    const goods = (side, sub, none = () => false) => `<div class="gds">${M.GOODS.map(k => btn(`${side}:${k}`, `${card(k, my()[k])}${sub ? `<small>${sub(k)}</small>` : ''}`, `gd${st.trade[side] === k ? ' on' : ''}${none(k) ? ' none' : ''}`, NAMES[k])).join('')}</div>`;
    const win = (title, html, x = true) => `<section class="pn win pn-okno"><div class="hd2"><h4>${title}</h4>${x ? sq('close', 'krzyzyk', W.say('close')) : ''}</div>${html}</section>`, stand = html => `<section class="pn stall"><i class="tbg"></i>${html}</section>${sq('close', 'krzyzyk', W.say('close'), 'shut')}`;      // the market stall: the painted counter with the bar the signs hang on (trade.js)
    const chair = (hue, name, html) => `<section class="pn win seats pn-okno"><div class="hd2"><div class="whose">${cot(hue)}<h4>${name}</h4></div>${sq('close', 'krzyzyk', W.say('close'))}</div>${html}</section>`;      // who sits on a seat, and what else could
    // The six colours as six houses; held: { colour: whose }, they cannot be taken.
    const hues = (now, held = {}) => `<div class="hues">${PLAIN.map(h => btn(held[h] ? 'none' : `dye:${h}`, `${cot(h)}<small class="nme">${held[h] ? esc(held[h]) : ''}</small>`, `hu${h === now ? ' on' : ''}${held[h] ? ' held' : ''}`, `${W.say(`hue.${h}`)}${held[h] ? `, ${esc(held[h])}` : ''}`, ` aria-pressed="${h === now}"`)).join('')}</div>`;
    const SHEETS = {
      // Asked before anything else, in both languages at once; the phone's own is marked already (W was made with it).
      hello: () => `<section class="pn win pn-okno hello"><h4>${W.say('hello')}</h4>${seg('lang', st.lang, choices('lang', root.OstojaWords.LANGS))}${B('1', 'greet', W.say('hello.go'))}</section>`,
      victim() { const g = G(); return win(W.say('victim'), R.victims(g.s, g.mode.at.id, me).map(t => B('on', `rob:${t}`, `${dom(t)}<span class="nme">${g.names[t]}</span><small>${things(R.count(g.s, t))}</small>`)).join('')); },
      pause: () => win(W.say('pause'), B('off', 'close', `${ic('k-wroc')}${W.say('game.back')}`) + `<div class="two mn">${B('on', 'go:rules', `${ic('k-zasady')}${W.say('rules')}`)}${B('on', 'sheet:prices', `${ic('k-koszt')}${W.say('prices')}`)}${B('on', 'sheet:stats', `${ic('k-statystyki')}${W.say('stats')}`)}${B('on', 'sheet:moves', `${ic('k-lista')}${W.say('moves.menu')}`)}</div>` + B('on', 'sheet:settings', `${ic('k-ustawienia')}${W.say('settings')}`) + (G()?.online ? B('on', 'sheet:quit', `${ic('k-wyjdz')}${W.say('quit.game')}`) : B('on', 'leave', `${ic('k-wyjdz')}${W.say('leave')}`) + `<p class="note kept">${W.say(G()?.lost ? 'kept.no' : 'kept')}</p>` + B('on', 'sheet:giveup', `${ic('k-poddaj')}${W.say('lose')}`))),
      giveup: () => win(W.say('lose.ask'), `<p class="note">${W.say('lose.note')}</p><div class="two">${B('on', 'sheet:pause', `${ic('k-nie')}${W.say('no')}`)}${B('off', 'lose', `${ic('k-poddaj')}${W.say('lose.go')}`)}</div>`),
      settings,
      // the games that wait, the last played first, and the room this phone is still in; on the way to a new game only when there is no place for one more
      unsave: () => win(W.say('unsave.ask'), `<p class="note">${W.say('unsave.note')}</p><div class="two">${B('on', 'close', `${ic('k-nie')}${W.say('no')}`)}${B('off', 'unsaved', `${ic('k-kosz')}${W.say('unsave')}`)}</div>`, false),
      // my colour: alone, or (several on one phone) together with the name; in a room what other people have stays in sight, but closed
      hue() { const i = st.inside ? client.state.seat : +st.pick, l = st.inside && client.state.room?.seats || [], now = st.inside ? l[i]?.hue : st.set.hues[i]; return win(W.say(st.inside || st.set.seats[i].me ? 'hue' : 'hue.who'), hues(now, Object.fromEntries(l.flatMap((s, k) => s.who && k !== i ? [[s.hue, s.name]] : [])))); },
      qr: () => `<div class="qrall" data-a="close" role="button" aria-label="${W.say('close')}">${qr(client.state.code)}<b>${esc(client.state.code)}</b><p>${W.say('qr.close')}</p></div>`,
      scan: () => win(W.say('scan'), `${['denied', 'none'].includes(st.cam) ? '' : '<div class="cam"></div>'}<p class="note" role="status">${W.say(`scan.${st.cam || 'wait'}`)}</p>${B('on', 'close', `${ic('k-zmien')}${W.say('scan.type')}`)}`),
      quit() { const g = G()?.online && st.screen === 'game', others = client?.state.host && client.state.room?.people.length > 1; return win(W.say(g ? 'quit.ask' : 'quit.ask.room'), `${g || others ? `<p class="note">${W.say(g ? 'quit.note' : 'quit.note.host')}</p>` : ''}<div class="two">${B('on', g ? 'sheet:pause' : 'close', `${ic('k-nie')}${W.say('no')}`)}${B('off', 'quit', `${ic('k-wyjdz')}${W.say('quit.go')}`)}</div>`, false); },
      name: () => win(W.say('name'), `<input class="nick" maxlength="16" value="${esc(st.nick)}" aria-label="${W.say('name')}" autocomplete="off" spellcheck="false">${st.seatName == null ? '' : hues(st.set.hues[st.seatName])}${B('off', 'named', `${ic('k-dalej')}${W.say('next')}`)}`),
      seat() { const s = client?.state.room?.seats[st.pick], bot = s?.bot !== undefined; return !s || !bot && !s.who ? win(W.say('seat'), `<p class="note">${W.say('seat.gone')}</p>`) : chair(s.hue ?? st.pick, `<span class="nme${wide(esc(s.name))}">${esc(s.name)}</span>`, `${bot ? levels(`seat:${st.pick}`, s.bot) : ''}${B('off', `free:${st.pick}`, `${ic('k-usun')}${W.say('seat.free')}`)}`); },
      level() { const i = st.pick, p = st.set.seats[i]; return !p || p.me ? '' : chair(st.set.hues[i], st.host ? W.say(p.open ? 'setup.free' : 'bot') : here(p) ? person(p, i, true) : bot(i), levels(`seat:${i}`, p.open ? 'open' : p.bot, st.host ? 'level.open.room' : 'level.open.line')); },
      fault: () => win(W.say('fault'), `<p class="note">${textOf(st.fault)}</p>${B('off', 'close', `${ic('k-zgoda')}${W.say('ok')}`)}`, false),
      // several people on one phone (cards-dice page, 7B): the doors of the house stay shut until the right one has the phone
      cover: () => `<div class="cover doors"><i class="leaf l"></i><i class="leaf r"></i>${sq('sheet:pause', 'zebatka', W.say('game.menu'), 'gear')}<div class="sign">${doorSign(G().cover)}</div>${B('1', 'openhand', `${ic('k-klucz')}${W.say('cover.open')}`, 'open')}</div>`,
    };
    const doorSign = p => `<small>${W.say('cover.give')}</small>${dom(p)}<div class="rib${wide(G().names[p])}">${pic(`t-wstega-${T[p]}`)}<span><b class="nme">${G().names[p]}</b></span></div>`;
    function settings() {
      const L = st.look, S = st.sound, P = st.play, blk = (l, html, more = '') => `<div class="blk">${more ? `<div class="hn"><span>${l}</span>${more}</div>` : `<span>${l}</span>`}${html}</div>`, day = L.time === 'zmienna';
      return `<section class="pn stg pn-okno"><div class="hd2"><h4>${W.say('settings')}</h4>${sq('close', 'krzyzyk', W.say('close'))}</div><div class="tabs">${[['dzwiek', 'sound', 'nuta'], ['wyglad', 'look', 'pedzel'], ['kosci', 'dice', 'kostka'], ['gra', 'game', 'zasady'], ['app', 'app', 'telefon']].map(([v, l, i]) => btn(`set:tab=${v}`, `<u class="x-on"></u><u class="x-off"></u>${ic(i)}`, `tbk${st.tab === v ? ' on' : ''}`, W.say(`set.${l}`))).join('')}</div><div class="pg${st.tab === 'gra' ? ' full' : st.tab === 'wyglad' ? ' look' : ''}">${{
        dzwiek: () => flip('sound.all', S.all, W.say('set.sound')) + slide('sound.music', S.music, W.say('set.music')) + slide('sound.fx', S.fx, W.say('set.fx')) + flip('sound.tick', S.tick, W.say('clock.tick')),
        wyglad: () => `<div class="prev"></div>${blk(W.say('mark'), seg('look.mark', L.mark, choices('mark', CHOICE['look.mark'])) + flip('look.steady', L.steady, W.say('steady')))}${blk(W.say('line'), seg('look.line', L.line, choices('line', CHOICE['look.line'])))}${blk(W.say('time'), seg('look.time', L.time, choices('time', CHOICE['look.time']), 'tight'), `<span class="${day ? '' : 'hidden'}">${step('set:look.speed', L.speed, choices('speed', CHOICE['look.speed']))}</span>`)}${blk(W.say('quality'), seg('look.quality', L.quality, choices('quality', CHOICE['look.quality'])))}`,
        kosci: () => `${OstojaDice.tiles(st.look.dice, undefined, id => W.say(`dice.${id}`))}<small class="ver">${W.say('dice.heavy')}</small>`,
        gra: () => flip('play.confirm', P.confirm, W.say('set.confirm')) + flip('play.turns', P.turns, W.say('set.turns')) + flip('play.spots', P.spots, W.say('set.spots')) + flip('play.wait', P.wait, W.say('set.wait')) + flip('play.hints', P.hints, W.say('hints')) + blk(W.say('listed'), seg('play.list', P.list, choices('listed', CHOICE['play.list']), 'tight')) + blk(W.say('pace'), seg('play.pace', P.pace, Object.keys(PACE).map(v => [v, W.say(`pace.${v}`)]), 'tight')) + blk(W.say('ports'), seg('look.ports', L.ports, choices('ports', CHOICE['look.ports']))) + slide('look.text', L.text, W.say('text'), ' mid'),
        app: () => `${st.ota ? '<div class="ota-slot"></div>' : ''}${blk(W.say('lang'), seg('lang', st.lang, choices('lang', root.OstojaWords.LANGS)))}${flip('send', st.send, W.say('set.send'))}<small class="ver">${W.say('version', { v: st.version })}</small>`,
      }[st.tab]()}</div></section>`;
    }

    // ---- screens around the game
    const head = (title, back) => `<div class="hd">${sq(back, 'wstecz', W.say('back.screen'))}<h4>${title}</h4></div>`, fr = (html, c = '') => `<div class="fr ${c}">${html}</div>`;
    function menu() {      // one button to play: to the games that wait, or straight to a new one where none does
      const back = saved(), bg = `bg-${st.art}`;
      return [bg, fr(`${sq(Stats.read() || Stats.last() ? 'sheet:mgear' : 'sheet:settings', 'zebatka', W.say('settings'), 'gear')}<h4 class="ttl">Ostoja</h4><div class="stk${back ? ' four' : ''}">${back ? B('1', seeking() ? 'none' : 'resume', seeking() ? W.say('net.wait') : `${ic('k-dom')}${W.say('menu.room')}`, seeking() ? 'off' : '') : ''}${B(back ? '2' : '1', games().length ? 'go:saves' : 'go:setup', `${ic('k-graj')}${W.say('menu.play')}`)}${B('2', 'go:online', `${ic('k-online')}${W.say('menu.online')}`)}${B('2', 'go:rules', `${ic('k-zasady')}${W.say('rules')}`)}</div>`, 'home')];
    }
    // My games: every one that waits is a card with everybody at its table, the last played first; a new one below. Points are not said here, as nowhere before the end.
    function saves() {
      const l = games(), day = at => { const d = new Date(at), today = new Date(), ago = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5), time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; return ago === 0 ? W.say('day.today', { time }) : ago === 1 ? W.say('day.before', { time }) : W.say('day.other', { day: `${d.getDate()} ${W.say(`month.${d.getMonth() + 1}`)}`, time }); };
      const card = ({ key, d }) => {
        const mine = d.people.length > 1 ? null : d.people[0], seat = (n, i) => { const h = d.hues?.[i] ?? i; return `<span class="who_"><span class="wh" style="--c:${DYES[h]}">${d.people.includes(i) ? cot(h) : lvl(d.levels[i], true)}</span><s>${i === mine ? W.say('you') : n}</s></span>`; };
        const facts = [W.say(`size.${d.setup.size}`), d.s.phase === 'start' ? W.say('round.0') : W.say('round.n', { n: d.s.round - 1 }), d.at ? day(d.at) : ''].filter(Boolean).join(' · ');
        return `<div class="game">${sq(`unsave:${key}`, 'k-kosz', W.say('unsave'))}<div class="table_">${d.names.map(seat).join('')}</div><small>${facts}</small>${B('off', `load:${key}`, `${ic('k-graj')}${W.say('saves.go')}`)}</div>`;
      };
      const full = l.length >= Save.KEYS.length;
      return [`bg-${st.art} dim`, fr(`${head(W.say('saves'), 'go:menu')}<div class="pn pn-okno"><div class="roll games">${l.map(card).join('')}</div>${full ? `<p class="note">${W.say('saves.full', { n: l.length })}</p>` : ''}</div>${B('1', full ? 'none' : 'go:setup', `${ic('k-nowa')}${W.say('menu.new')}`, `go${full ? ' off' : ''}`)}`, 'mygames')];
    }
    function setup() {
      const s = st.set, on = st.host, inside = on === 'set', n = s.seats.length, line = (l, html) => `<div class="ln"><p>${l}</p>${html}</div>`;
      const many = !on && s.seats.filter(here).length > 1, face = (p, i) => { const nm = on ? W.say(p.me ? 'you' : p.open ? 'setup.free' : 'bot') : here(p) ? person(p, i, many) : bot(i); const own = cot(st.set.hues[i]), dye = `<span class="dye">${own}${ic('pedzel')}</span>`; return many && here(p) ? btn(`nameseat:${i}`, `${dye}<p>${nm}</p>`, 'face named', W.say('setup.rename')) : p.me ? btn(`hues:${i}`, `${dye}<p>${nm}</p>`, 'face', W.say('hue.go')) : `<div class="face">${own}<p>${nm}</p></div>`; };      // my house: its colour; people on one phone: name and colour
      const player = (p, i) => `<div class="pl">${face(p, i)}${p.me ? '' : lvb(i, p.open ? 'open' : p.bot)}</div>`;
      return [`bg-${st.art} dim`, fr(`${head(W.say(inside ? 'setup.island' : on ? 'setup.room' : 'menu.new'), inside ? 'go:lobby' : on ? 'go:online' : games().length ? 'go:saves' : 'go:menu')}<div class="pn pn-okno"><div class="roll"><div class="mapa"><canvas data-map></canvas>${peg('seed', 'kostka', W.say('setup.other'))}</div><div class="seg">${choices('size', SIZE).map(([v, l]) => sw(`size:${v}`, l, s.size === v)).join('')}</div><p class="fact">${W.say(on ? 'setup.fact.room' : 'setup.fact', { fields: OstojaMap.SIZES[s.size].fields, goal: goal(inside ? Math.max(2, taken(client.state.room)) : n), n: inside ? Math.max(2, taken(client.state.room)) : n })}</p>${inside ? '' : `${s.seats.map(player).join('')}<div class="add">${n < 6 ? B('on', 'more', `${ic('k-dodaj')}${W.say('setup.more')}`) : ''}${n > 2 ? B('on', 'less', n < 6 ? '−' : `${ic('k-usun')}${W.say('setup.less')}`, n < 6 ? '' : 'only', W.say('setup.less.label')) : ''}</div>`}${line(W.say('shape'), step('set:set.shape', s.shape, choices('shape', SHAPE)))}${line(W.say('deal'), step('set:set.deal', s.deal, choices('deal', ['losowy', 'rowny'])))}${line(W.say('trade'), step('set:set.trade', s.trade, choices('trade', ['tura', 'wszyscy'])))}${line(W.say('clock'), step('set:set.clock', s.clock ?? (on ? TURN : limit()), OstojaRules.CLOCKS.map(n => [String(n), W.say(n ? 'clock.n' : 'clock.0', { n })])))}${Costs.line()}${flip('set.early', s.early, W.say('early'))}${flip('set.tales', s.tales, W.say('tales'))}${flip('set.awards', s.awards, W.say('awards'))}${flip('set.market', s.market, W.say('market.set'))}</div></div>${B('1', st.opening ? 'none' : inside ? 'setroom' : on ? 'host' : 'start', st.opening ? W.say('setup.opening') : inside ? `${ic('k-zgoda')}${W.say('costs.done')}` : on ? `${ic('k-pokoj')}${W.say('setup.host')}` : `${ic('k-graj')}${W.say('start')}`, `go${st.opening ? ' off' : ''}`)}`, 'setup')];
    }
    function online() { return [`bg-${st.art} dim`, fr(`${head(W.say('menu.online'), 'go:menu')}<div class="stk mid">${B('1', 'newroom', `${ic('k-pokoj')}${W.say('online.new')}`)}${B('2', 'tojoin', `${ic('k-dolacz')}${W.say('online.join')}`)}${st.name ? B('on', 'rename', `${ic('k-zmien')}<span class="nme">${W.say('online.as', { who: esc(st.name) })}</span>`) : ''}</div>`)]; }
    const LENGTH = 6; function join() { const ok = st.code.length === LENGTH, wait = seeking(); return [`bg-${st.art} dim`, fr(`${head(W.say('join'), 'go:online')}<section class="pn win pn-okno"><p class="note">${W.say('join.note')}</p><input class="code" value="${esc(st.code)}" placeholder="••••••" aria-label="${W.say('join.code')}" autocapitalize="characters" autocomplete="off" spellcheck="false">${B('off', ok && !wait ? 'enter' : 'none', wait ? W.say('join.wait') : `${ic('k-dolacz')}${W.say('join')}`, ok && !wait ? '' : 'off')}${st.camera ? B('on', 'scan', `${ic('k-skanuj')}${W.say('scan')}`) : ''}</section>`)]; }
    let qrs = {}; const qr = code => qrs[W.lang + code] ??= `<svg class="qr" viewBox="-2 -2 25 25" aria-label="${W.say('room.qr')}"><path fill="#fff" d="M-2-2h25v25h-25z"/><path d="${qrOf(`OSTOJA:${code}`).flatMap((l, y) => l.map((v, x) => v ? `M${x} ${y}h1v1h-1z` : '')).join('')}"/></svg>`;
    function lobby() {
      const levelOf = i => W.say(`level.${i}`).toLowerCase(), { room: r, host, code } = client.state, n = taken(r), full = n > 1, at = i => `style="left:${[18.2, 50, 81.8][i % 3]}%"`, plotAt = (i, html) => `<div class="plot ${i < 3 ? 'back' : 'front'}" ${at(i)}>${html}</div>`, empty = i => plotAt(i, `<i class="hs p-dom-pusty"></i>${host && i === r.seats.length ? `${B('off', `addbot:${i}`, `${ic('k-plus')}Bot`, 'nm')}<small>${W.say('room.empty')}</small>` : ''}`);
      const plate = (a, name) => B('on', a, `<span class="nme">${esc(name)}</span>`, `nm${wide(esc(name), 9)}${wide(esc(name), 11) && ' vlong'}`), plot = (s, i) => { const bot = s.bot !== undefined, mine = s.who === client.state.me, free = !bot && !s.who; const house = `<i class="hs p-dom-${free ? 'pusty' : MARKS[s.hue ?? i]}"></i>`; return plotAt(i, `${mine ? btn(`hues:${i}`, house + ic('pedzel'), 'dye', W.say('hue.go')) : house}${bot ? `<span class="botic">${lvl(s.bot, true)}</span>` : mine || free ? '' : `<span class="ok${s.here ? '' : ' wait'}">${ic(s.here ? 'ptaszek' : 'klepsydra')}</span>`}${bot || s.who ? plate(mine ? 'rename' : host ? `pick:${i}` : 'none', s.name) : host ? B('off', `addbot:${i}`, `${ic('k-plus')}Bot`, 'nm') : B('on', 'none', '…', 'nm')}${bot ? level(levelOf(s.bot).length > 8 ? levelOf(s.bot) : W.say('level.bot', { level: levelOf(s.bot) }), 13) : `<small>${!s.who ? W.say(host ? 'room.empty' : 'room.waits') : W.say(s.who === r.host ? 'room.host' : mine ? 'room.me' : s.here ? 'room.here' : 'room.away')}</small>`}`); };
      const six = Array.from({ length: 6 }, (_, i) => r.seats[i] ? plot(r.seats[i], i) : empty(i)), S = r.set, facts = [W.say('fact.island', { size: W.say(`size.${S.size}`), n: OstojaMap.SIZES[S.size].fields, shape: W.say(`shape.${S.shape}`) }).replace(/(\d) /, '$1\u00a0'), W.say('fact.goal', { goal: R.target(S.size, Math.max(2, n)), n: Math.max(2, n) }), `${W.say(`fact.trade.${S.trade}`)}, ${W.say(S.market === false ? 'fact.market.no' : 'fact.market')}`, `${W.say(S.tales && S.awards ? 'fact.both' : S.tales ? 'fact.tales' : S.awards ? 'fact.awards' : 'fact.none')}, ${W.say(S.clock ? 'clock.fact' : 'clock.fact.0', { n: S.clock })}`, [S.costs && S.costs !== 'klasyczne' ? W.say('costs.fact', { name: W.say(`costs.${S.costs}`) }) : '', S.early ? W.say('early.fact') : ''].filter(Boolean).join(', ')].filter(Boolean).join('<br>');      // the points grow and shrink with the number of players, so the line says for how many
      const out = (which, icon, label) => { const done = st.flash?.[0] === which; return B('on', `${which}code`, `${ic(done ? 'k-zgoda' : icon)}<span>${done ? st.flash[1] : label}</span>`); };
      return ['bg-room', fr(`<div class="hd">${sq('sheet:quit', 'wstecz', W.say('back.screen'))}${btn('sheet:qr', qr(code), 'qrb', W.say('qr.big'))}<div class="kod"><small>${W.say('join.code')}</small><b>${esc(code)}</b></div></div><div class="give">${out('copy', 'k-kopiuj', W.say('room.copy'))}${out('share', 'k-udostepnij', W.say('room.share'))}</div>${host ? btn('roomset', `<span>${facts}</span>${ic('k-ustawienia')}`, 'inf', W.say('room.change')) : `<p class="inf">${facts}</p>`}${six.join('')}${host ? B('1', full ? 'launch' : 'none', full ? `${ic('k-graj')}${W.say('start')}` : W.say('room.wait'), `go${full ? '' : ' off'}`) : `<p class="inf last">${W.say('room.guest')}</p>`}`, 'room')];
    }
    function rules() {      // the rules as they are played now; from a game, only the parts that game has
      const back = st.game && st.from === 'game', s = back ? G().s : null, part = k => s ? R.on(s, k) : false, tales = s ? !!s.tales : true, prizes = s ? !!s.awards : true, sec = (h, ...p) => `<h4>${h}</h4>${p.filter(Boolean).map(x => `<p>${x}</p>`).join('')}`;
      const prizeList = ['droga', 'porty', ...part('knights') ? ['rycerze'] : []].map(k => W.say(`prize.${k}`, { n: R.AWARDS[k].least })).join(', '), hand = R.HAND;
      return [`bg-${st.art} dim`, fr(`${head(W.say('rules'), back ? 'back' : 'go:menu')}<div class="pn pn-okno"><div class="roll">${sec(W.say('rules.turn'), W.say('rules.turn.1'), (s ? s.early : st.set.early) ? W.say('early.rule') : '')}<h4>${W.say('costs')}</h4>${['droga', 'wies', 'miasto', ...part('knights') ? ['rycerz'] : [], ...tales ? ['karta'] : []].map(k => `<div class="ln"><span style="flex:1">${W.say(`thing.${k}`)}</span>${cost((s ? R.cost(s) : R.prices(st.set.costs, st.set.own))[k])}</div>`).join('')}${sec(W.say('rules.where'), W.say('rules.where.1'))}${sec(W.say('seven'), W.say('rules.seven.1', { hand }), s && !part('market') ? '' : W.say(s ? 'rules.market' : 'rules.market.if'))}${sec(W.say('trade'), W.say('rules.trade.1'), W.say('rules.trade.2'))}${tales ? sec(W.say('tales'), W.say('rules.tales.1'), W.say('rules.tales.2')) : ''}${prizes ? sec(W.say('awards'), W.say('rules.awards.1', { list: prizeList })) : ''}${part('thief') ? sec(W.say('rules.thief'), W.say('rules.thief.1') + (part('knights') ? ` ${W.say('rules.thief.2')}` : '')) : ''}${sec(W.say('rules.win'), W.say(back ? 'rules.win.n' : 'rules.win.1', { n: back && G().target }))}${sec(W.say('rules.map'), W.say('rules.map.1'))}</div></div>`, 'rules')];
    }
    // The end. The island picks the picture, so everybody at the table sees the same one; cloths and banners take the winner's colour (red is painted in the picture itself).
    function result() {
      const g = G(), w = st.winner, names = g.real || g.names, guest = g.online && !client.state.host, best = g.s.over?.best || [], draw = w === null, score = t => g.s.over?.points?.[t] ?? R.points(g.s, t), all = Stats.ranks(), rest = all.filter(x => draw ? !best.includes(x.t) : x.t !== w), cloth = (n, t) => t === undefined || n !== 'c-remis2' && T[t] === 'r' || n === 'c-remis2' && T[t] === 'b' ? '' : `<i class="cl at-${n} p-${n}-${T[t]}"></i>`, scene = (n, x) => `<div class="pic bg-${n}">${x}</div>`, rib = (t, p) => `<div class="rib${wide(names[t])}">${pic(`t-wstega-${T[t]}`)}<span><b class="nme">${names[t]}</b>${p === undefined ? '' : `<small>${pts(p)}</small>`}</span></div>`;
      const why = { zasieg: `<b>${W.say('end.reach')}</b>`, zastoj: `<b>${W.say('end.still')}</b>` }[g.s.over?.reason] || '', won = why && `<div class="won">${why}</div>`, table = `<div class="rest${rest.length > 3 ? ' many' : ''}">${rest.map(x => `<p><s>${x.place}.</s>${pic(`t-tarcza-${T[x.t]}`)}<span class="${wide(names[x.t]).trim()}">${names[x.t]}</span><b>${pts(x.p)}</b></p>`).join('')}</div>`, end = `<div class="bts">${g.past ? '' : guest ? B('1', 'none', W.say('end.wait'), 'off') : B('1', 'again', `${ic('k-jeszcze')}${W.say('end.again')}`)}<div class="two">${B('2', 'island', `${ic('k-oko')}${W.say('result.island')}`)}${B('2', 'sheet:stats', `${ic('k-statystyki')}${W.say('sum')}`)}</div>${B('2', 'home', `${ic('k-dom')}${W.say('menu')}`)}</div>`;
      if (draw) return ['black', fr(`${scene('w-remis', cloth('c-remis1', best[0]) + cloth('c-remis2', best[1]))}<h4>${W.say('end.draw')}</h4><div class="two2">${best.map(t => rib(t)).join('')}</div><p class="big">${W.say('end.each', { n: all[0].p })}</p>${won}${table}${end}`, 'wn v5')];
      return ['black', picture(g.map) === 'uczta' ? fr(`${scene('w-uczta', cloth('c-uczta', w))}<small class="pre">${W.say(names[w] === W.say('you') ? 'end.feast.me' : 'end.feast')}</small><h4 class="${wide(names[w])}">${names[w]}</h4><p class="big">${pts(score(w))}</p>${won}${table}${end}`, 'wn v3') : fr(`${scene('w-swit', cloth('c-swit', w))}<h4>${W.say(names[w] === W.say('you') ? 'end.win' : 'end.win.other')}</h4>${rib(w, score(w))}${won}${table}${end}`, 'wn v1')];
    }

    // ---- the room code for somebody else: copied, with a short word on the button that says so
    let unflash = 0; const flash = (which, text) => { st.flash = [which, text]; draw(); clearTimeout(unflash); unflash = setTimeout(() => { st.flash = null; draw(); }, 1800); unflash.unref?.(); };
    const copy = async text => { try { await root.navigator.clipboard.writeText(text); return true; } catch { try { const d = root.document, t = d.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; d.body.appendChild(t); t.select(); const ok = d.execCommand('copy'); t.remove(); return ok; } catch { return false; } } };      // the second way is for places where the first is refused
    const copyFor = (text, which) => copy(text).then(ok => flash(which, W.say(ok ? 'room.copied' : 'room.failed')));

    // ---- errors go to the server, only with `report` and while the switch is on: at start, when the net is back, and every few minutes for what is new
    function hide(list) {      // the log takes no names or codes itself; should an error's own text quote one, it is cut out here
      const kept = box0(() => JSON.parse(keep.getItem('ostoja.online'))) || {}, seats = [...st.set.seats, ...G()?.setup?.seats || [], ...G()?.seats || [], ...client?.state.room?.people || []];
      const own = [st.name, kept.name, kept.code, kept.ticket, client?.state.code, ...seats.map(p => p.name)].filter(Boolean).sort((a, b) => b.length - a.length), re = own.length && new RegExp(`(?<![\\p{L}\\p{N}])(${own.map(x => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
      const cut = t => { const x = String(t).replace(/"[^]*"(\.\.\.)? is not valid JSON/g, '"…" is not valid JSON').replace(/[0-9a-f]{32}/gi, '…').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '…'); return re ? x.replace(re, '…') : x; };
      return list.map(e => ({ ...e, what: cut(e.what), stack: e.stack.split('\n').map(l => /^\s+at /.test(l) ? l : cut(l)).join('\n'), steps: e.steps.map(cut) }));      // the places in the code stay whole
    }
    const mail = () => { if (report && st.send) log?.flush?.(list => OstojaOnline.report(SERVER)(hide(list))); }, post = report ? setInterval(mail, MAIL) : 0; post?.unref?.();

    // ---- time of day: only a picture, it changes nothing in the game
    let clock = 9, show = 11; const hour = () => st.look.time === 'zmienna' ? clock : HOURS[st.look.time], tick = setInterval(() => { if (st.screen !== 'game' || !V || st.look.time !== 'zmienna') return; clock = (clock + 24 / 60 / DAYS[st.look.speed]) % 24; V.time(clock); }, 1000); tick.unref?.();
    const air = () => { const game = st.screen === 'game'; Snd?.scene({ music: game && !G()?.s.over ? 'game' : 'menu', wait: st.screen === 'result' ? 6 : 0 }); };      // the end has its own sound first
    // the piece of the island in the settings: drawn by the same code as the board; a changing day passes there within seconds
    let part = null, partOf = '', cutting = 0, film = null; const light = () => { const p = page.querySelector('.prev'); if (!p?.children[2]) return; const o = OstojaView.dusk(st.look.time === 'zmienna' ? show : HOURS[st.look.time]); p.children[1].style.backgroundColor = o.tint; p.children[2].style.opacity = o.lamps; };
    function piece(p) {
      const map = G() ? dyed(G().map) : (piece.map ??= OstojaMap.make({ seed: 4, size: 'srednia' })), k = [st.look.mark, st.look.line, isle(map), map.houses?.length, map.roads?.length, OstojaView.simple].join();
      const lay = to => { if (part) to.replaceChildren(part.land, document.createElement('div'), part.lights); light(); }; lay(p);
      if (k !== partOf) { partOf = k; clearTimeout(cutting); cutting = setTimeout(() => { if (gone.signal.aborted) return; part = OstojaView.piece({ ...map, ...lookOf() }, art, 598, 304, 213); const q = page.querySelector('.prev'); if (q) lay(q); }, 40); cutting.unref?.(); }      // the button answers first; the piece before stays until then
      film ??= setInterval(() => { if (st.sheet !== 'settings' || st.tab !== 'wyglad') { clearInterval(film); film = null; } else if (st.look.time === 'zmienna') { show = (show + 2.4 / { wolno: 18, srednio: 9, szybko: 4 }[st.look.speed]) % 24; light(); } }, 100); film.unref?.();
    }
    const lookOf = () => ({ mark: st.look.mark, steady: st.look.steady, harbour: 'nic', ...{ brak: { lines: false }, slabe: { line: .010, through: .22 }, srednie: { line: .014, through: .30 }, mocne: { line: .020, through: .45 } }[st.look.line] });

    // ---- update: a pretended one. notice -> download with speed -> install -> the app starts again and only then says what is new

    // ---- drawing
    let drawn = '', shot = '';
    // What the island wears. In the settings only the small piece changes with every tap; the whole island is painted anew once, when the settings are closed and gone from the screen.
    let worn = null, dressing = 0; const dress = () => { const is = [st.look.mark, st.look.line, st.look.steady].join(); if (!worn) worn = { is, look: lookOf() }; else if (worn.is !== is && st.sheet !== 'settings' && !dressing) { dressing = setTimeout(() => { dressing = 0; if (gone.signal.aborted || st.sheet === 'settings') return; worn = null; safely(draw); }, 80); dressing.unref?.(); } };
    let heard = st.screen;
    const gone_ = x => !!x?.who && x.here === false, tail = i => gone_(G().seats?.[i]) ? `<small title="${W.say('away')}">${ic('k-koniec')}</small>` : '';      // the mark of somebody without a connection
    const botOf = i => { const g = G(); return g.online ? g.seats[i]?.bot : g.people.includes(i) ? undefined : g.levels[i]; }, face = i => botOf(i) === undefined ? dom(i) : lvl(botOf(i), true);      // a person is the house in their colour, a bot its chair
    function turnRow() {      // everybody in one row; too many for the screen: it goes sideways under the finger. A thick bar in their own colour, inside the plate, marks who is on move, and in a game with a clock it runs out (extras.js)
      const g = G(); row.hidden = !!st.sheet && !['offer', 'discard', 'market', 'build'].includes(st.sheet); const mine = g.turn === me && !hot(), was = row.querySelector?.('.all')?.scrollLeft || 0;
      if (!write(row, `<div class="all">${g.names.map((name, i) => btn(`who:${i}`, `${face(i)}<b>${name}</b><span class="aw_">${tail(i)}</span><span class="aws">${Tales.medals(i)}</span>${i === g.turn ? '<svg class="ring" aria-hidden="true"><rect class="way_" x="3" y="3" rx="6.5"/><rect class="left_" x="3" y="3" rx="6.5" pathLength="100"/></svg>' : ''}`, `s${i === g.turn ? ' cur' : ''}${gone_(g.seats?.[i]) ? ' gone' : ''}`, `${name}, ${Tales.about(i)}${gone_(g.seats?.[i]) ? `, ${W.say('away')}` : ''}${i === g.turn ? `, ${W.say('turn.now')}` : ''}`, ` style="--c:${TEAM[i]}"`)).join('')}</div><p class="now" style="--c:${TEAM[g.turn]}">${mine ? W.say('turn.me') : W.say('turn.who', { who: g.names[g.turn] })}<b class="sec"></b></p>`)) return; roomy(was);
    }
    let near_ = -1; function roomy(was = 0) {      // the row stays where the finger left it; somebody else's turn: they come to the middle
      const all = row.querySelector('.all'), cur = all?.querySelector?.('.cur'); if (!cur || !all.scrollTo) return; all.classList.remove('close', 'more'); for (const c of ['close', 'more']) if (all.scrollWidth > all.clientWidth + 1) all.classList.add(c); all.scrollLeft = was;
      const t = G()?.turn; if (near_ !== t || !was) all.scrollTo({ left: cur.offsetLeft - (all.clientWidth - cur.offsetWidth) / 2, behavior: near_ < 0 || quiet() ? 'auto' : 'smooth' }); near_ = t;
    }
    // A window, the hand or the bar is written only when its markup changes, and not while a finger is down on it: a button or a slider under it would be torn away.
    // A list in it stays where it was scrolled to.
    const LISTS = '.roll,.own,.mx,.pg,.in', holds = new WeakMap(); let finger = false, missed = false, lift, closing = null;
    function write(layer, html, same) {      // same: still the same window
      if (holds.get(layer) === html) return false;
      const at = same ? [...layer.querySelectorAll?.(LISTS) || []].map(e => e.scrollTop) : []; layer.innerHTML = html; holds.set(layer, html);
      if (at.some(Boolean)) [...layer.querySelectorAll(LISTS)].forEach((e, i) => { e.scrollTop = at[i] || 0; }); return true;
    }
    const press = e => { clearTimeout(lift); finger = [row, hud, page].some(x => x.contains?.(e.target)); };
    const lifted = () => { clearTimeout(lift); lift = setTimeout(() => { finger = false; if (missed) safely(draw); }, 150); lift.unref?.(); };      // the click comes first
    // An outline beside a word that does not fit its button (larger text, a longer language): first everything moves together, then the outline goes, at last the word gets a little smaller; these two on all buttons of a row.
    function snug() {
      const all = [...new Set([hud, page].flatMap(x => [...x.querySelectorAll?.('.b>.i-k,.three>.b,.seg.tight>.b') || []].map(i => i.closest('.b'))))], pair = b => b.parentNode.matches('.two,.three,.seg') ? all.filter(x => x.parentNode === b.parentNode) : [b];
      for (const step of ['', 'tight', 'bare', 'slim']) {
        const full = step ? all.filter(b => { const w = b.getBoundingClientRect(), r = root.document.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().width > w.width - w.height * .36; }) : all;
        for (const b of step === 'bare' || step === 'slim' ? full.flatMap(pair) : full) { b.classList.remove('tight', 'bare', 'slim'); if (step) b.classList.add(...step === 'slim' ? ['bare', step] : [step]); }
      }
    }
    const mapFree = () => { const g = G(); return !st.sheet && !g.mode && !g.cards?.length && !g.veil && !g.s.over && !quiet(); };      // nothing lies over the island and nobody chooses a place on it: only then may the map glide to a new town (view.js, visit)
    let snugged = ''; root.document?.fonts?.ready?.then(() => { if (!off.signal.aborted) { snug(); roomy(); } });      // snugged: it measures every button, so only when something has changed
    function draw() {
      if (heard === 'game' && st.screen === 'result' && !G().rung) { G().rung = true; Snd?.fx(Number.isInteger(st.winner) ? 'win' : 'draw', G().people.includes(st.winner) ? {} : { loud: .7 }); } heard = st.screen; Extras.awake(); air(); timing();
      if (st.screen !== 'game') { dice?.stop(); Fx?.stop(fx); } fit(); el.style.setProperty('--ts', SIZES[st.look.text] ?? 1); const game = st.screen === 'game', g = G(), again = game && box.hidden; box.hidden = !game;
      if (game) safely(() => { if (!V && !quiet() && !root.OstojaView?.light) root.OstojaDice?.warm?.(st.look.dice, fx); V ??= OstojaView.create(box, art, { tap, safe, near, signal: off.signal }); dress(); const m = { ...dyed(g.map), ...worn.look }, k = [worn.is, g.hues, g.map.houses.length, g.map.roads.length, g.hands.map((_, t) => M.points(g.map, t)), isle(g.map)].join(); if (k !== drawn) { drawn = k; const seat = team => g.names.findIndex((_, t) => hue(t) === team), speed = team => { const t = seat(team); return quiet() ? 0 : t === me || g.online && g.seats[t]?.who && !g.seats[t].auto ? 1 : { spokojne: 1.25, szybkie: 2, bardzo: 3 }[st.play.pace]; }; speed.heard = o => Snd?.beats(o.kind, o.rate, whose(seat(o.one.team))); speed.visit = team => { const how = mapFree() && { spokojne: { ms: 420, stay: 350 }, szybkie: { ms: 280, stay: 120 } }[st.play.pace]; return how && { ...how, own: seat(team) === me }; }; V.set(m, speed); } if (again) V.shown?.(); if (V.visiting && !mapFree()) V.back(); V.still = st.sheet === 'settings'; V.time(hour()); signs(); }); else worn = null;      // a fault in the island leaves the buttons working
      const blank = st.screen === 'setup' && made.k !== chosenIsle() && !!root.requestAnimationFrame; if (blank) root.requestAnimationFrame(() => setTimeout(() => { if (off.signal.aborted || st.screen !== 'setup' || made.k === chosenIsle()) return; safely(() => { island(); draw(); }); }));      // the screen is seen first, then its island is made
      if (!blank) OstojaView.ahead?.(st.screen === 'setup' && !st.host ? { ...island(), ...lookOf(), houses: [], roads: [] } : g && !V && ['menu', 'setup'].includes(st.screen) ? { ...dyed(g.map), ...lookOf() } : null, art);      // the island somebody is about to play on is painted already now
      if (finger) { missed = true; return; } missed = false;
      row.hidden = true; hud.hidden = !game; let anew = false; if (game) { anew = write(hud, screenGame(), true); const m = message(); if (m && m.key !== popped) { popped = m.key; if (Fx?.can(fx)) hud.querySelector?.('.msg')?.animate?.([{ transform: 'translateY(18px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,1.1,.4,1)' }); } hud.hidden = !!st.sheet && !['build', 'offer', 'discard', 'market'].includes(st.sheet); turnRow(); if (g.s.over) row.hidden = true; }
      const cover = st.sheet === 'cover' && game, sheet = !cover && st.sheet && SHEETS[st.sheet]?.(), was = page.dataset.is, now = `${st.screen}/${st.sheet || ''}`, f = root.document?.activeElement, typing = f?.tagName === 'INPUT' && f.type === 'text' && page.contains(f) ? [f.className, f.selectionStart] : null, [cls, html] = game ? ['', ''] : PAGES[st.screen](), aside = game && st.sheet === 'offer'; page.className = `page ${cls}${game && !cover && (!sheet || aside) ? ' none' : ''}${sheet ? ' under' : ''}${closing ? ' off' : ''}`;      // an offer lies over the game and leaves the island to the finger
      const fresh = write(page, cover ? SHEETS.cover() : html + (sheet ? `${aside ? '' : `<div class="shade${['discard', 'market'].includes(st.sheet) ? ' thin' : ''}" data-a="${st.sheet === 'market' ? 'none' : 'close'}"></div>`}<div class="fr" style="pointer-events:none">${sheet}</div>` : '') + (st.inside && client.state.status === 'lost' && !client.state.brief ? `<div class="fr" style="pointer-events:none"><div class="lost pn-maly">${ic('klepsydra')}${W.say('net.wait')}</div></div>` : '') + (game && sheet && st.sheet !== 'build' && (g.no || g.slow) ? `<p class="nope" role="status">${g.no || W.say('net.sent')}</p>` : ''), was === now); if (fresh && was !== now && aside && Fx?.can(fx)) page.querySelector('.ofw')?.animate?.([{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' }); page.dataset.is = now;      // an offer comes up calmly
      const i = !fresh ? null : typing ? page.querySelector(`input.${typing[0]}`) : was !== now && st.sheet === 'name' ? page.querySelector('.nick') : null; if (i) { i.focus({ preventScroll: true }); const k = typing ? typing[1] : i.value.length; i.setSelectionRange(k, k); }      // drawn anew while somebody types
      if (cam && st.sheet !== 'scan') { cam.stop(); cam = null; } const eye = cam && !cam.over && page.querySelector('.cam'); if (eye && cam.video.parentNode !== eye) { eye.append(cam.video); cam.video.play()?.catch?.(() => {}); }
      const c = page.querySelector('[data-map]'); if (c) preview(c, blank); const p = page.querySelector('.prev'); if (p) piece(p); const k = page.querySelector('.ko-stol'); if (k) { calm(OstojaDice.preview(k, st.look.dice, toss, (th, speed) => Snd?.dice(th, speed))); toss = false; } else if (threw) OstojaDice.preview(null); threw = !!k; Extras.clock({ el, row, page }); const sized = [st.look.text, hud.hidden].join(); if (anew || fresh || sized !== snugged) { snugged = sized; snug(); }
    }
    let cam = null;      // the camera, while its window is open
    let small; function preview(c, blank) {      // the real map, small; until a new one is painted the last one stays
      const s = st.set, k = [s.seed, s.size, s.shape, s.deal, OstojaView.simple].join(), show = c => { if (!c || !small) return; c.width = 660; c.height = 430; c.getContext('2d').drawImage(small, 0, 0); }; show(c); if (blank || k === shot) return; shot = k;
      const m = island(), cw = Math.max(...m.cells.map(x => x.q)) / 2 + 1, ch = Math.max(...m.cells.map(x => x.r)) * .54 + .72, W = Math.min(620 / (cw + 1.1), 400 / (ch + .9));
      OstojaView.flat?.({ ...m, mark: st.look.mark, harbour: 'nic' }, W, { ox: (660 - cw * W) / 2, oy: (430 - ch * W) / 2 - W * .05, w: 660, h: 430 }, art, d => { if (small) small.width = small.height = 0; small = d.land; show(page.querySelector('[data-map]')); });
    }
    // Another language, at once and in the middle of a game too: the next drawing says everything anew. What is kept with the game is data; only the names that are words ("you", "player 2") and the bots of the next game change.
    function relabel(g) { const l = g.setup?.seats; if (!l) return; g.names = g.names.map((n, i) => l[i] && here(l[i]) ? person(l[i], i, g.people.length > 1) : n); }
    function mother() { const d = root.document?.documentElement; el.lang = W.lang; if (d) d.lang = W.lang; }
    function speak(lang) {
      W.use(lang); st.lang = W.lang; box0(() => keep.setItem(LANG, st.lang)); mother(); for (const p of st.set.seats) if (!here(p)) { delete p.name; delete p.she; }
      for (const g of [G(), st.kept]) if (g) { if (g.online) { if (client?.state.room) naming(g, client.state.room); } else relabel(g); g.say = g.no = ''; g.feed = []; g.cards = []; } if (st.trade) st.trade.note = ''; persist();
    }
    mother();
    const setPath = (path, v) => { const k = path.split('.'), last = k.pop(), o = k.reduce((a, x) => a[x], st); o[last] = v === 'true' ? true : v === 'false' ? false : v !== '' && !isNaN(v) ? +v : v; };
    const DO = {
      greet() { speak(st.lang); st.sheet = null; }, none() { nudge(); }, next() { if (dismiss()) run(); }, go(v) { hush(); st.from = st.screen; if (['menu', 'online', 'lobby'].includes(v)) st.host = false; if (v === 'setup' && ['menu', 'saves'].includes(st.screen)) { st.host = false; DO.seed(); swapHue(0, st.hue); st.set.seats = st.set.seats.map(p => p.me || p.local ? p : { bot: p.bot ?? 2 }); } st.sheet = null; st.screen = v; }, back() { hush(); st.screen = 'game'; st.sheet = null; if (G().s.over) return ended(); run(); }, sheet(v) { if (v === 'trade' && !canTrade() || ['build', 'tales'].includes(v) && (G()?.veil || G()?.air)) return refuse(Extras.why(v)); if (v === 'trade') { st.trade = undefined; holdOn(true); } if (G() && !['settings', 'pause', 'build', 'quit', 'stats', 'moves', 'prices'].includes(v) && !G().opening && G().mode?.kind !== 'zlodziej') G().mode = null; if (v === 'build') G().port = null; st.sheet = v; }, close() { const s = st.sheet; if (s === 'market') return DO.skip(); if (s === 'offer' || s === 'discard' || s === 'cover' || s === 'hello') return nudge(); if (s === 'trade') holdOn(false); if (s === 'trade' && G() && G().turn !== me) { G().waited = G().s.nextOffer - 1; G().until = null; } if (s === 'name') { st.after = null; st.seatName = null; } if (s === 'victim') G().mode.at = null; st.sheet = null; if (G() && st.screen === 'game') run(); },
      set(v) { const [p, x] = v.split('='); setPath(p, x); if (CHOICE[p]) settle(); if (p === 'set.costs' && x === 'wlasne') Costs.own(); if (p === 'look.dice') { toss = true; box0(() => keep.setItem('ostoja.dice', x)); } if (p === 'look.time') show = 11; if (p === 'look.quality') { box0(() => keep.removeItem(LIGHT)); weigh(); } if (p === 'play.hints' && st.play.hints) Hints.reset(); if (['play.wait', 'play.list'].includes(p) && G()) { G().cards = []; G().feed = []; } if (p === 'play.turns' && st.play.turns) buzz(); if (p === 'lang') speak(x); if (p === 'send') { box0(() => keep.setItem(SEND, st.send ? 'on' : 'off')); log?.flush?.(async () => {}); } }, size(v) { st.set.size = v; }, fits() { DO.size(OstojaMap.forPlayers(st.set.seats.length)); }, seed() { st.set.seed = 1 + Math.floor(Math.random() * 9999); },
      level(i) { st.pick = +i; st.sheet = 'level'; }, seat(v) { const [i, k] = v.split('='); st.sheet = null; if (st.inside) return ask(client.seat(+i, +k)); st.set.seats[i] = k === 'open' ? { open: 1, ...st.host ? {} : { local: 1 } } : { bot: +k }; }, more() { st.set.seats.push(st.host ? { open: 1 } : { bot: 2 }); DO.fits(); }, less() { st.set.seats.pop(); DO.fits(); },
      
      // colours: the window, and the choice
      hues(i) { st.pick = +i; st.sheet = 'hue'; }, dye(v) {
        const h = +v; if (st.inside) { st.sheet = null; return ask(client.hue(h).then(r => { if (r.ok) { likes(h); swapHue(0, h); } return r; })); }
        const i = st.sheet === 'name' ? st.seatName : st.pick; swapHue(i, h); if (st.set.seats[i].me) likes(h); if (st.sheet === 'hue') st.sheet = null;
      },
      // the games that wait
      load(key) { const x = games().find(x => x.key === key); if (!x) return; if (String(G()?.key) !== key) { clearTimeout(G()?.timer); persist(); lay(x); } DO.back(); }, unsave(key) { st.pick = key; st.sheet = 'unsave'; },
      unsaved() { box0(() => keep.removeItem(st.pick)); stock = null; if (G() && String(G().key) === st.pick) { clearTimeout(G().timer); st.game = null; recall(); } st.sheet = null; if (st.screen === 'saves' && !games().length) st.screen = 'menu'; },
      // the camera reads the code of a room: OSTOJA:ABCDEF, as qr() writes it
      scan() {
        st.cam = null; st.sheet = 'scan'; const s = cam = OstojaScan.scan({ state: w => safely(() => { if (cam !== s) return; st.cam = w; draw(); }), found: text => {
          const code = /^OSTOJA:(\w{6})$/i.exec(String(text).trim())?.[1].toUpperCase(); if (cam !== s || !OstojaRoom.CODE.test(code || '')) return false; safely(() => { st.code = code; st.sheet = null; Snd?.fx('tap'); DO.enter(); draw(); }); return true;
        } });
      },
      // online: the room
      nameseat(i) { st.seatName = +i; st.nick = st.set.seats[i].name || +i === 0 && st.name || W.say('player.n', { n: +i + 1 }); st.sheet = 'name'; }, rename() { st.seatName = null; st.nick = st.name; st.sheet = 'name'; }, named() { const n = [...(st.nick || '').trim()].slice(0, 16).join(''), then = st.after; if (!n) return; if (st.seatName != null) { st.set.seats[st.seatName] = { ...st.set.seats[st.seatName], name: n }; st.seatName = st.sheet = null; return; } st.name = n; box0(() => keep.setItem(NAME, n)); st.sheet = st.after = null; if (st.inside) ask(client.name(called_())); else if (then) DO[then](); },
      tojoin() { if (!st.name) { st.after = 'tojoin'; return DO.rename(); } st.screen = 'join'; }, enter() { ask(going.then(() => net().join(st.code, called_(), st.hue))); }, resume() { st.sheet = null; ask(going.then(() => net().resume())); }, host() { open(); }, quit() { quit(); }, launch() { ask(client.start()); },
      addbot(i) { const add = () => client.seat(+i, 2); ask(+i < client.state.room.seats.length ? add() : client.seats(+i + 1).then(r => r.ok ? add() : r)); }, pick(i) { st.pick = +i; st.sheet = 'seat'; }, free(i) { st.sheet = null; ask(client.seat(+i, null)); },
      roomset() { Object.assign(st.set, chosen(client.state.room.set)); if (st.set.clock === TURN) st.set.clock = null; st.host = 'set'; st.screen = 'setup'; }, setroom() { st.host = false; st.screen = 'lobby'; ask(client.set(chosen(st.set))); },
      copycode() { copyFor(client.state.code, 'copy'); },
      sharecode() { const code = client.state.code, text = W.say('room.invite', { code }), nav = root.navigator; if (!nav?.share) return void copyFor(text, 'share'); nav.share({ title: 'Ostoja', text }).catch(e => { if (e?.name !== 'AbortError') copyFor(text, 'share'); }); },
      start() { if (games().length >= Save.KEYS.length) st.screen = 'saves'; else { hush(); begin(true); } },      // the game on the table waits with the others; no place for one more: one has to go first
      openhand() {      // the phone is in the right hands: the doors swing open, the cards turn their faces up
        const g = G(), p = g.cover, sign = doorSign(p); me = p; g.veil = false; st.sheet = null; st.trade = undefined; st.picks = {}; Fx?.doors(fx, sign); setTimeout(() => Fx?.flip(hud.querySelectorAll?.('.hand .stack') || [])); run();
      }, newroom() { if (!st.name) { st.after = 'newroom'; return DO.rename(); } st.host = true; st.set.seats = [{ me: 1 }, { open: 1 }, { open: 1 }, { bot: 2 }]; DO.fits(); st.screen = 'setup'; },
      roll() { if (G().turn === me && !G().veil && G().s.phase === 'roll') { G().mode = G().port = null; act({ type: 'roll' }); } else refuse(Extras.why('roll')); }, end() { if (canAct() && G().s.phase === 'main') { Object.assign(G(), { mode: null, port: null }); act({ type: 'end' }); } else refuse(Extras.why('end')); }, aim(k) { aim(k); }, put() { put(); }, stop() { const g = G(); g.mode = null; run(); }, noport() { G().port = null; }, rob(t) { put(+t); }, accept(id) { holdOn(false); st.sheet = st.reply = null; act({ type: 'accept', offer: +id }); }, refuse(id) { holdOn(false); st.sheet = st.reply = null; act({ type: 'refuse', offer: +id }); }, cancel(id) { if (st.trade) st.trade.note = ''; act({ type: 'cancel', offer: +id }); }, skip() { st.sheet = null; act({ type: 'market', give: null, get: null }); }, fair() { const { give, get } = st.trade; st.sheet = null; act({ type: 'market', give: { [give]: 1 }, get: { [get]: 1 } }); },
      who(t) { const g = G(); say(W.say('who.about', { who: g.names[t], things: Tales.about(+t) })); }, cant(k) { const g = G(), miss = M.missing(my(), R.cost(g.s)[k]); refuse(g.turn !== me ? W.say('no.build') : !R.acting(g.s) ? W.say('no.roll') : k === 'karta' && !Tales.deck() ? W.say('no.deck') : miss.length ? W.say('no.goods', { goods: list(Object.fromEntries(miss)) }) : W.say(`no.room.${k}`)); }, leave() { if (hot()) { shut(); G().veil = G().back = true; } st.screen = 'menu'; st.sheet = null; }, lose() { const g = G(); if (g.s.over) return; const points = g.hands.map((_, t) => R.points(g.s, t)); st.winner = points.map((_, t) => t).filter(t => t !== me).sort((a, b) => points[b] - points[a])[0]; g.s = { ...g.s, over: { reason: 'poddanie', points, winner: st.winner, best: [st.winner], ...g.s.tales ? { kronika: g.s.tales.map(t => t.kronika || 0) } : {} } }; st.sheet = null; st.screen = 'result'; persist(); Stats.save(); }, again() {      // the same people and settings on a new island. Online at once when everybody is still there, else the room opens, so that others can come
        const g = G(); if (g.online) return ask((async () => { let r = await client.again(); if (r.ok) r = await client.set({ seed: 1 + Math.floor(Math.random() * 9999) }); const l = client.state.room?.seats || []; return r.ok && l.length > 1 && l.every(s => s.bot !== undefined || s.who && s.here) ? client.start() : r; })());
        Object.assign(st.set, { hues: PLAIN }, JSON.parse(JSON.stringify(g.setup))); st.game = null; DO.seed(); begin(true);
      }, past() { const d = Stats.last(); if (!d) return; hush(); clearTimeout(G()?.timer); st.game = relive(d, { g: G(), me }); me = d.me; st.winner = d.s.over.winner; st.sheet = null; st.screen = 'result'; }, home() { const { past, under } = G(); if (past) { st.game = under.g; me = under.me; st.sheet = null; st.screen = 'menu'; return; } if (G().online) { st.sheet = 'quit'; return; } st.game = null; st.screen = 'menu'; recall(); },
      give(k) { if (!my()[k]) return nudge(); st.trade.give = k; if (st.trade.get === k) st.trade.get = null; }, get(k) { if (st.trade.give === k) return nudge(); st.trade.get = k; },      // the market day
    };
    // ---- the parts that live in their own files: trade, tale cards, statistics
    const Fx = root.OstojaFx, Save = root.OstojaSave, ctx = { st, G, my, me: () => me, R, M, NAMES, T, TEAM, MARKS, DYES, B, sq, btn, ic, pic, dom, cot, hue, card, cost, sw, seg, step, wide, lvl, botOf, face, hot, tell, things, stand, win, note, act, aim, field, settle, holdOn, nudge, goods, refuse, say, words: W, she, pts, free, clockNow, left: () => Extras.left(), view: () => V, sound: () => Snd, cards: (...a) => Trade.cards(...a), picker: (...a) => Trade.picker(...a), keep, inGame: () => !!G() && ['game', 'result'].includes(st.screen) };
    const Trade = root.OstojaTrade(ctx), Tales = root.OstojaTales(ctx), Stats = root.OstojaStats(ctx), Costs = root.OstojaCosts(ctx), Extras = root.OstojaExtras(ctx), Hints = root.OstojaHints(ctx);
    Object.assign(SHEETS, Trade.sheets, Tales.sheets, Stats.sheets, Costs.sheets, Extras.sheets); Object.assign(DO, Trade.actions, Tales.actions, Costs.actions, Extras.actions, Hints.actions);
    const safely = (fn, or) => { try { fn(); } catch (e) { log?.report('app', e); el.dataset.error = e.message; or?.(); } };
    const gone = { signal: off.signal };
    const clack = (a, was) => { if (denied) return Snd?.fx('no'); if (a === 'none' || a === 'roll') return; const now = st.sheet; Snd?.fx(a === 'cant' || a === 'aim' && !G()?.mode || now === 'fault' ? 'no' : a === 'openhand' || now && now !== was ? 'open' : was && !now && a !== 'aim' ? 'close' : 'tap'); };      // what a button sounds like: what it did
    for (const k of ['pointerup', 'touchend', 'click', 'keydown']) el.addEventListener(k, () => Snd?.touch(), { ...gone, capture: true, passive: true });      // sound may only begin with a touch
    el.addEventListener('pointerdown', press, gone); el.addEventListener('touchstart', press, { ...gone, passive: true });
    // the finger is up: a touch that scrolls cancels its pointer while it is still down, so there only the touch itself counts
    for (const k of ['pointerup', 'pointercancel']) root.addEventListener?.(k, e => { if (k === 'pointerup' || e.pointerType !== 'touch') lifted(); }, gone); for (const k of ['touchend', 'touchcancel']) root.addEventListener?.(k, lifted, gone);
    // A window that is closed goes in the very next frame; what the game then does (it goes on, everything is drawn anew) follows right after it
    const vanish = f => { const go = () => { if (closing === go) { closing = null; f(); } }; if (!root.requestAnimationFrame) return f(); closing = go; page.classList.add('off'); root.requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 150); };
    el.addEventListener('click', e => { e.stopPropagation(); finger = false; closing?.(); const b = e.target.closest('[data-a]'); if (!b || !el.contains(b)) return; const [a, ...v] = b.dataset.a.split(':'); log?.step(`tap ${a}`); const act = () => { const was = st.sheet, read = a !== 'next' && dismiss(); denied = false; safely(() => DO[a](v.join(':')), () => { if (G() && st.screen === 'game') { refuse(textOf('bad')); run(); } }); if (read) run(); safely(() => { draw(); clack(a, was); }); }; if (a === 'close' && st.sheet && !['market', 'offer', 'discard', 'cover', 'unsave'].includes(st.sheet)) { const shut = st.sheet; vanish(() => st.sheet === shut ? act() : draw()); } else act(); }, gone);      // whatever goes wrong in a button, the screen is drawn and says so
    el.addEventListener('change', e => { if (e.target.dataset?.range === 'look.text') draw(); }, gone);      // the finger let go: what is measured (the outlines beside the words) follows the new size
    el.addEventListener('input', e => { if (e.target.dataset.range) { const v = +e.target.value, bar = e.target.parentNode, t = bar.parentNode?.querySelector?.('.sv'); setPath(e.target.dataset.range, v); settle(); bar.style.setProperty('--v', v); if (t) t.textContent = amount(e.target.dataset.range, v); if (e.target.dataset.range === 'look.text') el.style.setProperty('--ts', SIZES[v]); Snd?.update(); if (e.target.dataset.range === 'sound.fx') Snd?.fx('tap'); } if (e.target.classList.contains('nick')) st.nick = e.target.value; if (e.target.classList.contains('code')) { const was = st.code.length; st.code = e.target.value = [...e.target.value.toUpperCase()].filter(c => OstojaRoom.LETTERS.includes(c)).slice(0, LENGTH).join(''); if ((was === LENGTH) !== (st.code.length === LENGTH)) draw(); } }, gone);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && ['nick', 'code'].includes(e.target.className)) safely(() => { if (e.target.className === 'nick') DO.named(); else if (st.code.length === LENGTH && !seeking()) DO.enter(); draw(); }); if (e.key === 'Escape') safely(() => { if (st.sheet) DO.close(); else if (message()) DO.next(); else if (G()?.mode && !G().opening) DO.stop(); draw(); }); }, gone);
    root.addEventListener?.('resize', () => { fit(); snug(); roomy(); }, gone);
    root.document?.addEventListener?.('visibilitychange', () => { Snd?.rest(root.document.hidden); timing(); persist(); Extras.awake(); if (root.document.hidden) lifted(); else client?.wake(); }, gone); root.addEventListener?.('online', () => { client?.wake(); mail(); }, gone);
    const end = () => { cam?.stop(); cam = null; Extras.end(); off.abort(); leaving = true; client?.close(); [tick, film, post].forEach(clearInterval); clearTimeout(lift); clearTimeout(unflash); clearTimeout(st.game?.timer); clearTimeout(bell); dice?.stop(); Fx?.stop(fx); Snd?.end(); st.game = null; el.querySelectorAll('canvas').forEach(c => { c.width = 0; }); el.innerHTML = ''; };      // gives the memory back
    const app = { st, DO, clock: clockNow, beep: () => Snd?.fx('tap'), end, begin, aim, draw, near, get V() { return V; }, free, tap, play, run }; safely(() => { recall(); if (at !== 'menu') st.screen = at; demo?.(app); if (hello) st.sheet = 'hello'; draw(); }); app.after?.(); mail(); if (!quiet()) setTimeout(() => { if (!gone.signal.aborted) { root.OstojaView?.warm?.(); if (!root.OstojaView?.light) root.OstojaDice?.warm?.(st.look.dice, fx); } }, 1200).unref?.(); return app;      // the dice get ready while nobody waits for them
  }
  root.OstojaApp = { mount, picture, seaAt, qrOf, LEVELS };
})(globalThis);
