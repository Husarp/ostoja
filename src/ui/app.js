// The whole app as screens that lead to each other (see flow/). A prototype: a real game against real bots (src/rules.js, src/bots.js); and real rooms on the server (src/online.js): there the server holds the game and this file only shows what it sends.
(root => {
  const M = OstojaMoves;
  const DYES = OstojaMap.COLOURS.map(c => c.dye), MARKS = OstojaMap.COLOURS.map(c => c.mark), LEVELS = [0, 1, 2, 3, 4], SIZE = ['srednia', 'duza', 'ogromna'], SHAPE = ['losowa', 'wyspa', 'zatoka', 'laguna', 'dluga'], HOURS = { swit: 6.1, dzien: 11, wieczor: 19.3, noc: 23.5 }, DAYS = { wolno: 20, srednio: 10, szybko: 3 };      // minutes a whole day lasts, when the time of day changes
  const HOLD = 20_000, FOOT = 146;      // the game screen's lower part: the hand above one bar with the buttons
  const ARTS = ['menu', 'start-mgla', 'start-port', 'start-las', 'start-zima', 'start-fjord', 'start-south', 'start-latarnia', 'start-wiosna'], ART = 'ostoja.art';      // the start pictures: another one at each start
  const SERVER = 'https://app-relay-ostoja.small-app-relay-90dc22b9.workers.dev', NAME = 'ostoja.name', SEND = 'ostoja.send', HUE = 'ostoja.hue', MAIL = 3 * 60_000;      // SEND: the switch for error reports; MAIL: how often new ones may go out
  const PREFS = 'ostoja.settings', LANG = 'ostoja.lang', LAST = 'ostoja.setup', NET = 'ostoja.setup.online', LIGHT = 'ostoja.light', YESNO = [true, false], LOUD = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];      // the settings and the last new game (NET: the last room, its rules only) stay on the phone; a stored value counts only when it is one of these
  // The text size is a slider (play review of 0.2.0, point 117): normal in the middle, smaller to the left, larger to the right. OLD: the three sizes of before keep theirs.
  const SIZES = [.85, .88, .91, .94, .97, 1, 1.05, 1.12, 1.16, 1.2, 1.25], OLD = { zwykly: 5, duzy: 7, wielki: 10 }, LISTED = { stuk: 0, krotko: 1500, srednio: 3000, dlugo: 5000 };      // LISTED: how long the list of who got what after a roll stays; 0 = until a tap
  const NOTICE = { krotko: 1500, srednio: 2800, dlugo: 5000 }, NOTICE_IN = 240, NOTICE_OUT = 200;
  const VISIT = { spokojne: { ms: 480, stay: 500 }, szybkie: { ms: 280, stay: 180 }, bardzo: { ms: 200, stay: 80 } };      // how the map goes to the new construction and back: the way there, and how long it stays once the piece stands
  const SETTINGS_TABS = [['dzwiek', 'sound', 'nuta'], ['wyglad', 'look', 'pedzel'], ['kosci', 'dice', 'kostka'], ['gra', 'game', 'zasady'], ['app', 'app', 'telefon']];
  const CHOICE = { 'look.mark': ['plotno', 'glaz', 'plyta'], 'look.line': ['brak', 'slabe', 'srednie', 'mocne'], 'look.time': ['zmienna', ...Object.keys(HOURS)], 'look.speed': Object.keys(DAYS), 'look.quality': ['auto', 'ladna', 'lekka'], 'look.text': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'look.steady': YESNO, 'look.fixedNumbers': YESNO, 'look.leather': YESNO, 'look.ports': ['zawsze', 'dotyk'], 'sound.all': YESNO, 'sound.music': LOUD, 'sound.ui': LOUD, 'sound.fx': LOUD, 'sound.tick': YESNO, 'play.hints': YESNO, 'play.confirm': YESNO, 'play.pace': ['spokojne', 'szybkie', 'bardzo'], 'play.turns': YESNO, 'play.spots': YESNO, 'play.wait': YESNO, 'play.pass': YESNO, 'play.visit': YESNO, 'play.pauseBots': YESNO, 'play.list': Object.keys(LISTED), 'play.notice': Object.keys(NOTICE) };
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
  const gilt = t => String(t).replace(/(^|>)([^<>]*\p{L}[^<>]*)/gu, (_, a, w) => `${a}<b class="gt" data-t="${w.trim()}">${w.trim()}</b>`);      // the words of what is chosen, in gold (415)
  const sw = (a, text, on) => btn(a, `<u class="x-on"></u><u class="x-off"></u><span>${on ? gilt(text) : text}</span>`, `b sw lt${on ? ' on' : ''}`, '', ` aria-pressed="${!!on}"`), seg = (path, now, list, c = '') => `<div class="seg ${c}">${list.map(([v, l]) => sw(`set:${path}=${v}`, l, String(now) === String(v))).join('')}</div>`;
  const arr = (a, i, label) => btn(a, ic(i), 'arr', label);      // a plain drawn arrow with nothing under it, in a finger-sized area
  const turnTo = (list, now, by) => list[(list.findIndex(x => x[0] === String(now)) + by + list.length) % list.length][0];
  // on / off is a square stone with a tick; a loudness is a leather strap filled up to its value and its number (0 = off): the two must not look alike.
  const flip = (path, on, l, note = '') => btn(`set:${path}=${!on}`, `<span>${l}${note && `<small>${note}</small>`}</span><i class="tgl"><i class="x-kw"></i>${ic('ptaszek')}</i>`, `rw${on ? ' on' : ''}`, l, ` aria-pressed="${!!on}"`);
  const card = (k, n, c = '') => `<i class="kd ${c}"><i class="pc p-k-lipa-${k}"></i><b class="p-n-kolo-lipa"><s>${n}</s></b></i>`, cost = (c, hand) => `<span class="cost">${Object.entries(c).map(([k, n]) => `<span class="${hand && (hand[k] || 0) < n ? 'no' : ''}">${pic(`g-${k}`)}<s>${n}</s></span>`).join('')}</span>`;
  const pause = ms => new Promise(ok => setTimeout(ok, ms));

  // The colours of the seats of a table when nobody chose any, and as long as a choice does not say otherwise: a list with each colour once.
  const PLAIN = DYES.map((_, i) => i), whole = l => [...l, ...PLAIN.filter(h => !l.includes(h))], fair = (l, n = l?.length) => Array.isArray(l) && l.length === n && l.every(OstojaRoom.isHue) && new Set(l).size === n;

  const FLAGS = { en: '<svg class="flag" viewBox="0 0 60 36" aria-hidden="true"><path fill="#012169" d="M0 0h60v36H0z"/><path stroke="#fff" stroke-width="7.2" d="M0 0l60 36M60 0L0 36"/><clipPath id="jack"><path d="M30 18h30v18zv18H0zH0V0zV0h30z"/></clipPath><path stroke="#c8102e" stroke-width="4.8" clip-path="url(#jack)" d="M0 0l60 36M60 0L0 36"/><path stroke="#fff" stroke-width="12" d="M30 0v36M0 18h60"/><path stroke="#c8102e" stroke-width="7.2" d="M30 0v36M0 18h60"/></svg>', pl: '<svg class="flag" viewBox="0 0 60 36" aria-hidden="true"><path fill="#fff" d="M0 0h60v18H0z"/><path fill="#dc143c" d="M0 18h60v18H0z"/></svg>' };
  function mount(el, art, { at = 'menu', look = {}, demo, log, store, connect, nearby = null, loadArt, report, camera = true, greet = false, easy = false, model } = {}) {      // store: remembers the name, the room and the game; connect(onchange, lang): makes the online client (tests, the review page); nearby: playing with phones around without the internet (src/nearby.js), null where the phone cannot; report: send the error log (the phone only); camera: false when the phone's shell has no camera (start.js); greet: ask for the language at the very first start (the phone only); easy: the last start died, so this once simple fields and nothing got ready ahead; model: () => what the shell calls this phone, a promise
    const off = new AbortController(), box0 = f => { try { return f(); } catch { return null; } }, keep = store || box0(() => root.localStorage) || { getItem: () => null, setItem() {}, removeItem() {} };
    // The language: what was chosen in the settings, else the phone's own. Every word on the screen comes from W, so that a switch changes everything with the next drawing; NAMES: the goods.
    // The very first start (play review of 0.2.0, point 118): nothing is chosen yet and nothing was ever played on this phone.
    const hello = greet && [LANG, PREFS, LAST, NAME, SEND, 'ostoja.game', 'ostoja.stats', 'ostoja.online', 'ostoja.hints', 'ostoja.dice', HUE].every(k => box0(() => keep.getItem(k)) == null);
    const W = root.OstojaWords.make(box0(() => keep.getItem(LANG)) || (hello ? 'en' : root.OstojaWords.ofPhone())), NAMES = Object.defineProperties({}, Object.fromEntries(M.GOODS.map(k => [k, { enumerable: true, get: () => W.say(`good.${k}`) }]))), choices = (name, list) => list.map(v => [v, W.say(`${name}.${v}`)]), pts = n => W.say('pts', { n }), things = n => W.say('things', { n }), loud = v => v ? String(v) : W.say('off');
    const step = (act, now, list, c = '') => `<div class="step ${c}">${arr(`${act}=${turnTo(list, now, -1)}`, 'wlewo', W.say('step.before'))}<span>${list.find(x => x[0] === String(now))[1]}</span>${arr(`${act}=${turnTo(list, now, 1)}`, 'wprawo', W.say('step.after'))}</div>`;
    const level = (l, max = 8) => `<small class="${wide(l.replace(/m/g, 'mmm'), max).trim()}">${l}</small>`;
    // Bot level: a seat that grows from a stool to a throne. The plate of a bot in the room opens a window with the five, and with a person where somebody can sit instead (open: which words go with that).
    const lvl = (v, small, hue_) => v === 'open' ? ic('ludzie') : pic(`b${small ? 's' : 't'}-${+v + 1}${hue_ === undefined ? '' : ` dy-${MARKS[hue_]}`}`);
    const levels = (act, now, open) => `<div class="five">${[...LEVELS.map(l => [l, `level.${l}.line`]), ...open ? [['open', open]] : []].map(([v, line]) => btn(`${act}=${v}`, `${lvl(v)}<span><b>${W.say(`level.${v}`)}</b><small>${W.say(line)}</small></span>`, `it${v === now ? ' on' : ''}${v === 'open' ? ' ktos' : ''}`, '', ` aria-pressed="${v === now}"`)).join('')}</div>`;
    const amount = (path, v) => path === 'set.more' ? aim_(v) : path === 'look.text' ? v === OLD.zwykly ? W.say('text.zwykly', { n: v + 1 }) : String(v + 1) : loud(v);
    const way = (v, low) => (v - low) * 10 / (10 - low), aim_ = v => { const r = st.host === 'set' && client?.state?.room, n = r ? Math.max(2, taken(r)) : st.set.seats.length; return st.host !== 'set' ? span(v) : OstojaRules.target(st.set.size, n, v, st.set); };
    const span = v => {      // in a new game, the number of players has yet to be chosen
      const { size } = st.set, max = OstojaRoom.MAX_SEATS;
      const few = OstojaRules.target(size, 2, v, st.set), many = OstojaRules.target(size, max, v, st.set) ?? OstojaRules.target(size, max - 1, v, st.set);
      return few === many ? few : `${Math.min(few, many)}–${Math.max(few, many)}`;
    };
    const slide = (path, v, l, low = 0, name = l) => `<div class="rw sl s-${path.split('.').pop()}"><span>${name}</span><b class="sv">${amount(path, v)}</b><span class="sld" style="--v:${way(v, low)}"><i class="fil"></i><i class="gk"></i><input type="range" min="${low}" max="10" step="1" value="${v}" data-range="${path}" aria-label="${l}"${path === 'look.text' ? ` aria-valuetext="${amount(path, v)}"` : ''}></span></div>`;
    const st = { lang: W.lang, screen: 'menu', near: false, sheet: null, tab: 'wyglad', look: { mark: 'plotno', line: 'slabe', time: 'zmienna', speed: 'srednio', quality: 'auto', text: OLD.zwykly, steady: true, fixedNumbers: false, leather: false, ports: 'dotyk', skin: '9', dice: box0(() => keep.getItem('ostoja.dice')) || 'malachite', ...look }, sound: { all: true, music: 4, ui: 7, fx: 7, tick: true }, play: { confirm: true, pace: 'spokojne', turns: true, spots: true, hints: true, wait: true, pass: false, visit: true, pauseBots: false, list: 'srednio', notice: 'srednio' }, set: { size: 'duza', shape: 'losowa', deal: 'rowny', numbers: 'spirala', costs: 'klasyczne', own: null, scoring: 'zwykle', values: null, early: false, trade: 'tura', tales: true, awards: true, market: true, visible: false, gifts: false, even: false, toll: true, clock: 0, pace: 'spokojne', more: 0, seed: 4, seats: [{ me: 1 }, { bot: 2 }, { bot: 2 }, { bot: 2 }], hues: PLAIN }, game: null, code: '', hue: 0, host: false, name: box0(() => keep.getItem(NAME)) || '', version: '0.1', art: '', picks: {}, reply: null, tale: null, ask: null, send: box0(() => keep.getItem(SEND)) !== 'off' };
    { const p = box0(() => JSON.parse(keep.getItem(PREFS))) || {}; if (p['play.fast'] === true) p['play.pace'] ??= 'bardzo'; p['sound.ui'] ??= p['sound.fx']; p['look.text'] = OLD[p['look.text']] ?? p['look.text']; st.look.text = OLD[st.look.text] ?? st.look.text; for (const [path, list] of Object.entries(CHOICE)) { const [a, b] = path.split('.'); if (list.includes(p[path]) && !(a === 'look' && b in look)) st[a][b] = p[path]; } }
    const settle = () => box0(() => keep.setItem(PREFS, JSON.stringify(Object.fromEntries(Object.keys(CHOICE).map(path => { const [a, b] = path.split('.'); return [path, st[a][b]]; })))));      // the settings are written down
    // How fine the picture is. Everybody begins with the simple fields (LIGHT 2) unless this phone has already played a whole game with the fine ones; once it has shown room to spare it is offered the fine ones, and where they are too slow the simple ones come back by themselves (src/ui/meter.js).
    // RISK: written while the fine pictures are new on the screen and taken away when all went well, so after a crash or a freeze the next start is simple. NICER: they were offered or have failed here
    const RISK = 'ostoja.risk', NICER = 'ostoja.nicer'; let meter = null, brave = 0;
    let tier = box0(() => keep.getItem(LIGHT)); const grade = (v = tier) => { v = v == null ? box0(() => keep.getItem('ostoja.stats')) == null ? 2 : 0 : +v || 0; if (String(v) !== String(tier)) box0(() => keep.setItem(LIGHT, String(v))); return tier = v; };
    const weigh = () => {
      const g = grade(), how = st.look.quality, auto = how === 'auto', fine = !easy && (how === 'ladna' || auto && g < 2);
      const next = root.OstojaMeter?.make({ only: easy || !auto || !fine && box0(() => keep.getItem(NICER)) != null, fine,
        down: () => { if (auto && meter === next && st.look.quality === 'auto') plainer(W.say('finer.slow')); },
        ready: () => { if (auto && meter === next && st.look.quality === 'auto') st.finer = true; },
      });
      meter = next || null;
      root.OstojaView?.fine?.(easy ? 'lekka' : how, g, meter); el.classList?.toggle('calm', !fine); root.OstojaCalm?.(!fine);
    };
    const plainer = why => { safe_(); box0(() => keep.setItem(NICER, 'failed')); grade(2); weigh(); st.slower = why; setTimeout(() => safely(draw)); };
    const daring = () => { if (st.look.quality !== 'auto' || brave || root.OstojaView?.simple !== false || root.document?.hidden || st.screen !== 'game') return; box0(() => keep.setItem(RISK, '1')); brave = setTimeout(() => { box0(() => keep.removeItem(RISK)); }, 20_000); brave.unref?.(); }, safe_ = () => { clearTimeout(brave); brave = 0; box0(() => keep.removeItem(RISK)); };
    if (box0(() => keep.getItem(RISK)) != null) {
      safe_();
      if (st.look.quality === 'auto') { box0(() => keep.setItem(NICER, 'failed')); grade(2); st.slower = W.say('finer.crash'); }
    }
    weigh();
    // The new-game screen starts as it was left last time: once for games on this phone and once for rooms, which know only the rules, nobody's seat. A value counts only when it is one of these; the island itself is new each time. The tile deal starts balanced (PLAN 208), and the independent number choice starts in a spiral.
    const RULES = { size: SIZE, shape: SHAPE, deal: ['rowny'], numbers: OstojaMap.NUMBER_PLACEMENT, costs: [...Object.keys(M.COSTS), 'wlasne'], scoring: ['zwykle', 'wlasne'], early: YESNO, trade: ['tura', 'wszyscy'], tales: YESNO, awards: YESNO, market: YESNO, visible: YESNO, gifts: YESNO, even: YESNO, toll: YESNO, clock: OstojaRules.CLOCKS, pace: Object.keys(PACE), more: Array.from({ length: 21 }, (_, i) => i - 10) };
    const rulesOf = o => Object.fromEntries([...Object.keys(RULES), 'own', 'values'].map(k => [k, o[k]])), PURE = rulesOf(st.set), stored_ = key => box0(() => JSON.parse(keep.getItem(key))) || {};
    const known = d => { const s = { ...PURE }; for (const [k, list] of Object.entries(RULES)) if (list.includes(d[k])) s[k] = d[k]; s.numbers = OstojaMap.numberPlacement({ deal: s.deal, numbers: d.numbers }); if (OstojaRules.prices('wlasne', d.own)) s.own = d.own; else if (s.costs === 'wlasne') s.costs = 'klasyczne'; if (OstojaRules.worths('wlasne', d.values)) s.values = d.values; else if (s.scoring === 'wlasne') s.scoring = 'zwykle'; return s; };
    const rest = { [LAST]: known(stored_(LAST)), [NET]: known(stored_(NET)) }; let kind = LAST;      // rest: the rules of the kind of game that is not on the screen; kind: the one that is
    const turnSet = to => { if (to === kind) return; rest[kind] = rulesOf(st.set); Object.assign(st.set, rest[to]); kind = to; };
    let written = ''; const remember = () => { const { seed, ...set } = st.set, text = JSON.stringify(kind === NET ? rulesOf(set) : { ...set, lv: OstojaSave.LEVELS }); if (text !== written) { written = text; box0(() => keep.setItem(kind, text)); } };
    {
      const d = stored_(LAST), s = st.set; Object.assign(s, rest[LAST]);
      if (d.lv === undefined && Array.isArray(d.seats)) d.seats = d.seats.map(OstojaSave.seat);      // from when there were three levels
      if (Array.isArray(d.seats) && d.seats.length > 1 && d.seats.length <= OstojaRoom.MAX_SEATS && d.seats.every((p, i) => i === 0 ? p?.me : p?.local || [0, 1, 2, 3, 4].includes(p?.bot))) s.seats = d.seats.map((p, i) => ({ ...i === 0 ? { me: 1 } : p.local ? { open: 1, local: 1 } : { bot: p.bot }, ...p.bot === undefined && typeof p.name === 'string' && p.name ? { name: p.name.slice(0, 16) } : {} }));
    }
    // Colours. st.hue: mine, kept on the phone. st.set.hues: whose is which on the screen of a new game, by seat, the ones left over behind them; so a colour that is chosen changes places with the one that was there.
    const swapHue = (i, hue) => { const l = [...st.set.hues], j = l.indexOf(hue); [l[i], l[j]] = [l[j], l[i]]; st.set.hues = l; }, likes = hue => { st.hue = hue; box0(() => keep.setItem(HUE, String(hue))); };
    { const d = box0(() => JSON.parse(keep.getItem(LAST)))?.hues, own = box0(() => JSON.parse(keep.getItem(HUE))); if (fair(d)) st.set.hues = whole(d); if (OstojaRoom.isHue(own)) st.hue = own; swapHue(0, st.hue); }
    // In a game everything that is coloured asks by the seat; only the board gets the colours themselves (dyed). A game from before the choice (0.2.0) has none: seat and colour are the same number.
    const hue = seat => G()?.hues?.[seat] ?? seat, bySeat = list => Object.defineProperties([], Object.fromEntries(list.map((_, i) => [i, { enumerable: true, get: () => list[hue(i)] }]))), TEAM = bySeat(DYES), T = bySeat(MARKS), dom = t => pic(`dom-${T[t]}`), drawn_ = n => root.OstojaBoard?.pic?.(art, n) ?? art[n], image = n => root.OstojaBoard?.url?.(art, n) || `parts/${n}.webp`, dyed = m => ({ ...m, houses: m.houses.map(h => ({ ...h, team: hue(h.team) })), roads: m.roads.map(h => ({ ...h, team: hue(h.team) })) });
    st.camera = camera && !!root.OstojaScan?.can();      // the button for scanning is there only where a camera can be asked for
    { const last = box0(() => keep.getItem(ART)), pool = ARTS.filter(a => a !== last); st.art = pool[Math.floor(Math.random() * pool.length)]; box0(() => keep.setItem(ART, st.art)); }
    el.classList.add('ost'); el.innerHTML = '<div class="view"></div><div class="turn"></div><div class="hud"></div><div class="page"></div><div class="fx"></div><div class="notice"></div><div class="build-notices"></div>'; const [box, row, hud, page, fx, notice, builds] = el.children; let V, over = 0, u = 1, raise = 0;      // fx: what flies over the game and stays while the screen is drawn anew
    if (st.look.skin) { el.classList.add(`skin-${st.look.skin}`); const l = root.document?.createElement?.('link'); if (l && el.appendChild) { l.rel = 'stylesheet'; l.href = `skins/skin-${st.look.skin}.css`; el.appendChild(l); } }      // another button set (design/round21/look/skins); no setting in the menu
    let tall = [0, 0];      // the width and the greatest height seen with it: much less means that the keyboard is open
    const fit = () => { const w = el.offsetWidth, h = el.offsetHeight; tall = [w, w === tall[0] ? Math.max(tall[1], h) : h]; const keys = st?.sheet === 'report' && h < tall[1] * .78; el.classList?.toggle('keys', keys); u = (keys ? w / 314 : Math.min(w / 314, h / 620)) || 1; el.style.setProperty('--u', u); for (const x of [row, hud, page, fx, notice, builds]) if (x) x.style.zoom = u; };      // the design is a phone 314 wide
    let me = 0, game = null, waitingSave = false;
    const G = () => game, my = () => G().hands[me], canAct = () => { const g = G(); return !!g && !g.veil && !g.air && !roomPaused(g) && g.turn === me && R.acting(g.s); };      // R.acting: after the dice, or before them too in a game made so. air: the dice have not landed yet; veil: several people on this phone and none of them has it in hand: no cards are shown
    // Drawing reads the active game through G(). An explicit read of st.game still gives a caller the restored game.
    Object.defineProperty(st, 'game', { get: () => game ?? (waitingSave ? restore() : null), set: g => { game = g; waitingSave = false; } });
    // Once the dice lie everybody may make an offer: the player on turn to all, the others to the one on turn, with "each with each" to all.
    const roomPaused = g => !!g?.online && (R.paused(g.s) || !!client?.state.room?.paused);
    const canTrade = () => { const g = G(); return !!g && !g.veil && !g.air && !roomPaused(g) && (R.acting(g.s) || g.s.phase === 'roll' && Trade.unread()) && !R.watching(g.s, me); }, hot = () => G()?.people?.length > 1;
    // What is heard (sound.js): what I do at its full loudness, bots and other players clearly quieter, quick bots more quietly still.
    const Snd = root.OstojaSound?.create({ set: () => st.sound, log, keep }), whose = p => G()?.people.includes(p) ? {} : { loud: tempo() === 'bardzo' ? .22 : .35, far: true };
    const near = () => 96 * u / V.W, safe = () => ({ top: ((G()?.lesson ? 150 : 44) - raise) * u - (box.offsetTop || 0), bottom: ({ build: 262, harvest: 300 }[base()] || FOOT) * u });      // near: a field is as big as on the picked picture
    const goal = (n = st.set.seats.length) => OstojaRules.target(st.set.size, n, st.set.more, st.set);      // points to win follow the map, the number of players and what things give
    const PAGES = { menu, saves, setup, online, join, lobby, rules, result };

    // ---- the game itself: src/rules.js holds the state, src/bots.js plays the others; here only what is on the screen
    const R = OstojaRules, FULL = Object.fromEntries(M.GOODS.map(k => [k, 0])), list = o => Object.entries(o).filter(x => x[1]).map(([k, n]) => W.say('amount', { n, good: NAMES[k] })).join(', ');
    const table = more => Object.assign({
      mode: null, port: null, say: '', since: Date.now(), asked: '', waited: 0, opened: 0, until: null, hold: false, gains: [],      // waited / opened: the newest offer of mine that a bot's turn has waited for / whose answers opened the stall; hold: I have opened the stall in somebody else's turn
      get map() { return this.s.map; }, get g() { return R.board(this.s.map).g; }, get turn() { return this.s.turn; }, get rolled() { return this.s.phase === 'main'; }, get opening() { return this.s.phase === 'start' ? (this.s.start.step >= this.s.players ? 2 : 1) : null; }, get dice() { return this.s.dice || this.shown || [3, 4]; }, get target() { return this.s.target; }, get round() { return this.s.round - 1; }, get hands() { return this.s.hands.map(h => ({ ...FULL, ...h })); },
    }, more), pictures = () => { if (root.Image) for (const n of ['w-swit', 'w-uczta', 'w-remis', 'g-stoisko', 'szyldy-port', 'szyldy-gracze', 'szyldy-targ']) new Image().src = `a/${n}.webp`; };
    const person = (p, i, many) => p.me && !many ? W.say('you') : esc(p.name || i === 0 && st.name || W.say('player.n', { n: i + 1 })), here = p => p.me || p.open;      // on one phone with others everybody has a name
    // The name of the bot on seat i: drawn once for the next game, and never one that a person at the table has.
    const bot = i => { const l = st.set.seats, p = l[i], people = l.flatMap((q, j) => here(q) ? [q.name || person(q, j, true)] : []); if (!p.name || people.some(n => n.toLowerCase() === p.name.toLowerCase())) Object.assign(p, OstojaRoom.botNames(1, [...people, ...l.map(q => q.name).filter(Boolean)], undefined, W.lang)[0]); return p.name; };
    const chosen = ({ size, shape, deal, numbers, trade, seed, tales, awards, market, visible, costs, own, scoring, values, early, even, toll, gifts, clock, pace, more }) => ({ size, shape, deal, numbers: OstojaMap.numberPlacement({ deal, numbers }), trade, seed, tales, awards, market, visible: !!visible, costs, own, scoring: scoring ?? 'zwykle', values: values ?? null, early, even: !!even, toll: toll !== false, gifts: !!gifts, clock: clock ?? 0, pace: pace ?? 'spokojne', more: more ?? 0 });      // what a room is told
    // The island that is chosen on the setup screen, made once for all who ask for it: that takes a weak phone a tenth of a second
    let made = {}; const chosenIsle = () => { const { seed, size, shape, deal, numbers } = st.set; return [seed, size, shape, deal, numbers].join(); }, island = () => { const k = chosenIsle(); if (made.k !== k) made = { k, map: OstojaMap.make(st.set) }; return made.map; };
    function begin(place = true) {
      const seats = st.set.seats, n = seats.length, people = seats.flatMap((p, i) => here(p) ? [i] : []), random = () => 1 + Math.floor(Math.random() * 1e6);
      me = people[0] ?? 0; const g = st.game = table({ key: Save.KEYS.find(k => box0(() => keep.getItem(k)) === null), s: R.create({ map: { ...island(), back: OstojaMap.backs[Math.floor(Math.random() * OstojaMap.backs.length)] }, players: n, target: goal(n), tradeRule: st.set.trade, tales: st.set.tales, awards: st.set.awards, market: st.set.market, visible: st.set.visible, costs: st.set.costs, own: st.set.own, scoring: st.set.scoring, values: st.set.values, early: st.set.early, even: st.set.even, toll: st.set.toll, gifts: st.set.gifts, clock: st.set.clock ?? 0, loose: people.length < 2, seed: random(), first: Math.floor(Math.random() * n) }), levels: seats.map(p => p.bot ?? 2), names: seats.map((p, i) => here(p) ? person(p, i, people.length > 1) : bot(i)), people, hues: st.set.hues.slice(0, n), spent: 0, veil: people.length > 1, setup: JSON.parse(JSON.stringify(st.set)) });
      if (!place) { while (g.s.phase === 'start') g.s = R.apply(g.s, OstojaBots.choose(R.view(g.s, g.s.turn), 2, true)); g.s = { ...g.s, turn: me, first: me }; g.veil = false; } else setTimeout(run);
      st.screen = 'game'; st.sheet = null; st.trade = st.reply = undefined; st.picks = {}; pictures(); persist(); if (place) remember();
    }
    // ---- live saving (save.js): every game on this phone is written down after every move, each in its own place (g.key); a finished one is forgotten
    let unsaved = false, stock = null;
    // How long a game has been played, for its summary: the time between its moves, of a longer break five minutes. Not known (undefined) for a game that began before this was counted, or on another phone.
    const lasts = g => { const t = Date.now(); if (g.spent !== undefined) g.spent += Math.min(Math.max(0, t - g.since), 300_000); g.since = t; };
    function persist() {
      const g = G(); if (!g || g.online || g.past || g.lesson) return; takes(); stock = null; if (g.kept !== g.s) { g.kept = g.s; g.at = Date.now(); lasts(g); }
      try { if (g.s.over && !more(g)) { if (g.key) keep.removeItem(g.key); } else if (g.key) keep.setItem(g.key, Save.pack(g, me)); else throw new Error('no place left'); g.lost = false; }
      catch (e) { if (!unsaved) log?.report('save', new Error(`the game was not saved: ${e?.name}`)); unsaved = g.lost = true; if (!g.warned && !st.sheet && st.screen === 'game') { g.warned = true; fault('space'); } }      // the storage is full or closed: the game goes on, what was written before stays, and it is said once
    }
    // ---- playing on after a win (rules.js, proceed). more: may the others, and is there a person among them? Until that is decided (done) the game stays saved. With several people on this phone nobody's points are shown before; one person alone simply has the button.
    const more = g => !g.online && !g.past && !g.lesson && !g.done && R.goesOn(g.s) && g.people.some(p => !g.s.over.best.includes(p));
    const moved = s => { const g = G(); if (g.lesson) return s; if (!s.over && s.won && g.people.every(p => R.watching(s, p))) return R.stop(s); return s.over && hot() && more({ ...g, s, people: g.people }) ? R.hold(s) : s; };      // after every move: only bots are left, then that was it
    function decided() { const g = G(); if (!g || g.online || g.past || g.lesson || g.done || !g.s.over) return; g.done = true; g.kept = g.s = R.close(g.s); persist(); Stats.save(); }      // nobody plays on
    // Saved Games only needs card metadata. A damaged summary leaves the slot available to inspect or delete.
    const games = () => { const g = G(), l = stored(); return !g || g.online || g.past || g.lesson || g.s.over || l.some(x => x.key === g.key) ? l : [{ key: String(g.key), d: Save.onTable(g) }, ...l]; };      // the one on the table that could not be written down, too
    const stored = () => stock ??= Save.KEYS.flatMap(key => {
      const text = box0(() => keep.getItem(key));
      return text == null ? [] : [{ key, d: box0(() => Save.summary(text)) }];
    }).sort((a, b) => (b.d?.at || 0) - (a.d?.at || 0));
    function recall() {
      const saved = stored();
      waitingSave = !!saved.length;
      const setup = saved.find(x => x.d)?.d.setup;
      if (setup && box0(() => keep.getItem(LAST)) === null) {
        Object.assign(st.set, known(setup), { seats: setup.seats.map(p => ({ ...p })) });
        if (Number.isSafeInteger(setup.seed)) st.set.seed = setup.seed;
      }
    }
    function readSave(key) {
      const text = keep.getItem(key);
      if (text == null) { stock = null; return null; }
      try { return Save.unpack(text); }
      catch (e) {
        box0(() => { if (keep.getItem(key) === text) keep.removeItem(key); });
        stock = null;
        log?.report('save', new Error(`a saved game was dropped: ${e.message}`));
        return null;
      }
    }
    function restore() {
      waitingSave = false;
      for (const { key } of stored()) {
        const d = box0(() => readSave(key));
        if (d) { lay({ key, d }); return G(); }
      }
      return null;
    }
    function lay({ key, d }) {
      const many = d.people.length > 1; me = many && d.people.includes(d.me) ? d.me : d.people[0];
        st.game = table({ key, at: d.at, kept: d.s, s: { ...d.s, loose: !many }, levels: d.levels, names: d.names, people: d.people, hues: d.hues, waited: d.waited, asked: d.asked, shown: d.shown, setup: d.setup, clock: d.clock, spent: d.spent, took: { rows: d.took, at: [0, 0], from: null }, gains: d.gains, part: d.part, log: Array.isArray(d.log) && !/[<>]/.test(JSON.stringify(d.log)) ? d.log : [], veil: many, back: true }); relabel(st.game); pictures();      // several people on one phone: the doors first
    }
    // ---- the last finished game once more (play review of 0.2.0, point 158): its end screen with the island and the summary, as it was. Nothing can be played in it (past); under: what lay on the table before, and who had the phone
    const relive = (d, under) => table({ past: true, under, rung: true, s: d.s, levels: d.levels, names: d.names, people: d.levels.flatMap((l, i) => l === null ? [i] : []), hues: d.hues, spent: d.spent, took: { rows: d.took?.rows || d.took || [] }, gains: d.gains || [], part: d.part, log: d.log || [] });
    const asked = () => Trade.asked()[0];      // an offer that waits for my answer
    // On a shared phone, skipping offers for a player would reveal their lack of goods.
    const unwanted = (o, p) => st.play.pass && !hot() && !R.able(G().s.hands[p], o), hidden = o => !G().lesson && G().passed !== o.id && unwanted(o, me);
    const hopeless = (people = G().people) => { const g = G(); if (g.lesson || !R.acting(g.s)) return null; for (const o of g.s.offers) for (const p of people) if (o.to.includes(p) && !o.answers[p] && unwanted(o, p)) return { type: 'refuse', player: p, offer: o.id }; return null; };
    const free = (t, k) => Lesson.only(R.places({ ...G().s, turn: t }, t, k));
    const say = (t, ms = 2600) => { const g = G(), n = ++over; g.say = t; g.tapped = false; setTimeout(() => { if (n === over && G() === g) { g.say = ''; draw(); } }, ms); };
    // A tap that cannot do anything says why, before every other line; or the words already in the window are pointed at.
    let denied = false; const refuse = text => { const g = G(); denied = true; g.no = text; const n = ++noes; const timer = setTimeout(() => { if (n === noes && G() === g) { g.no = ''; draw(); } }, 2600); timer.unref?.(); }; let noes = 0;
    const nudge = where => { const e = where ? el.querySelector?.(where) : page.querySelector?.(st.sheet === 'offer' ? '.ofw .note' : '.cnt .note,.ofw .note,.one .note,.win .note,.mygames .note') || page.querySelector?.('.fr h5'); if (!e) return; denied = true; if (!quiet()) e.animate?.([{ transform: 'none' }, { transform: 'scale(1.09)' }, { transform: 'none' }], 300); };
    const cellAt = k => G().map.cells.find(c => `${c.q},${c.r}` === k), middle = c => ({ x: c.q / 2 + .5, y: c.r * .54 + .36 });
    const she = p => (G().online ? G().seats : G().setup?.seats)?.[p]?.she;      // she: which form of a verb goes with the name; not known for people
    function tell(e) {      // one event of the rules as a short sentence, or nothing. The words are in words.js
      const g = G(), many = hot(), who = g.names[e.player], mine = !many && e.player === me, me_ = !many && e.from === me, t = e.type, w = (key, more) => W.say(key, { who, she: she(e.player), ...more }), bag = o => Trade.words(o);      // on a shared phone everybody is called by name
      if (t === 'roll') { g.shown = e.dice; return w(mine ? 'roll.me' : 'roll', { n: e.dice[0] + e.dice[1] }); } if (t === 'harvest') { const x = many ? '' : list(e.got[me] || {}); return x ? w('harvest.me', { goods: x }) : ''; }
      if (t === 'thief') return me_ ? w('thief.fromMe', { goods: NAMES[e.good] }) : mine && e.good ? w('thief.me', { goods: NAMES[e.good] }) : mine ? '' : w('thief'); if (t === 'night') return w('night'); if (t === 'skip') return w('net.skipped');
      if (t === 'build') return mine ? '' : w(`build.${e.kind}`); if (['accept', 'refuse', 'counter'].includes(t)) return me_ ? w(t) : ''; if (t === 'wish') return mine || !e.get && !e.give ? '' : e.get ? w('wish.get', { get: bag(e.get) }) : w('wish.give', { give: bag(e.give) });
      if (t === 'bank') return mine ? '' : w('bank', { give: bag({ [e.give]: e.rate }), get: bag({ [e.get]: 1 }) }); if (t === 'market') return mine || !e.give ? '' : w('market', { give: bag(e.give), get: bag(e.get) });
      if (t === 'take' && R.gift({ get: e.give })) return w(mine ? 'gift.out' : me_ ? 'gift.in' : 'gift', { other: g.names[e.from], goods: bag(e.get) }); if (t === 'take' && !e.give) return w('take.quiet', { other: g.names[e.from] }); if (t === 'take') return me_ ? w('take.me', { get: bag(e.get), give: bag(e.give) }) : mine ? w('take.me', { who: g.names[e.from], she: she(e.from), get: bag(e.give), give: bag(e.get) }) : w('take', { other: g.names[e.from], give: bag(e.get), get: bag(e.give) });
      if (t === 'undo') return mine ? '' : w(`undone.${e.kind}`); if (t === 'discard') return w(mine ? 'discard.me' : 'discard', { things: things(e.n) }); if (t === 'buy') return mine ? '' : w('buy'); if (t === 'play') return mine ? w('play.me', { card: W.say(`card.${e.kind}`) }) : '';
      if (t === 'won') return w(mine ? 'won.me' : 'won', { n: e.place }); if (t === 'on') return W.say('on.said', { n: g.s.won.length + 1 });
      if (t === 'award') return w(e.player === null ? 'award.nobody' : mine ? 'award.me' : 'award', { award: W.say(`award.${e.award}`) }); return '';
    }
    function play(move) {      // every move of anybody goes through here
      const g = G(), before = g.s; g.s = moved(R.apply(Lesson.fate(g.s, move), move)); Extras.keep(g.s.last, before); persist(); show_();
    }
    const show_ = () => { try { told(); } catch (e) { log?.report('told', e); el.dataset.error = e.message; } };      // the move is done: a fault in what is only shown of it must not stop the game
    function told(before) {      // what just happened, as a line; and the end. Only what whoever holds this phone may hear of it (R.heard); on a phone for several the lines stay for the next one, so there only what everybody may (open). A roll is told once its dice lie and the cards have flown; what it gave me has a line of its own, which the next words do not push out.
      const g = G(), told_ = (l, p) => l.map(e => R.heard(g.s, e, p)).filter(Boolean), ev = told_(g.s.last, g.veil ? -1 : me), open = hot() ? told_(ev, -1) : ev, r = ev.find(e => e.type === 'roll'), none = !!r && !ev.some(e => e.type === 'harvest' && e.got.some(x => Object.values(x || {}).some(Boolean))), more = [g.online ? Extras.overdue(ev) : '', opens(ev)];
      Trade.rememberResults();
      if (r) { g.shown = r.dice; g.cards = []; }
      const speak = thrown => { const deal = r && !none, l = open.filter(e => !((thrown || deal) && e.type === 'roll' || deal && e.type === 'harvest' || e.type === 'refuse' || large.has(e))); if (deal) { g.feed = g.feed?.filter(x => x.build) || []; present({ ...Extras.dealt(ev), list: true, ms: LISTED[st.play.list] }); } const pics = l.flatMap(e => Extras.pictures(e)), t = [...l.filter(e => !Extras.pictures(e).length).map(tell), none && !thrown ? W.say('roll.nobody') : '', ...more].filter(Boolean).join('. '); if (t) say(t, 3200); feed(pics); }, seen_ = st.screen === 'game', mine = g.veil ? null : ev.find(e => e.type === 'harvest')?.got[me] || ev.find(e => e.kind === 'dozynki' && e.player === me)?.got;
      if (r) Stats.save(); if (g.online) Extras.keep(ev, before); called(); const large = new Set(seen_ ? announce(ev) : []); if (seen_ && Fx?.can(fx)) setTimeout(() => passed(ev)); const pay = payout(ev, r), lit = r ? g.s.map.cells.filter(c => c.n === r.dice[0] + r.dice[1] && c.t !== 'pust' && R.cellKey(c) !== g.s.thief) : [...new Set((pay || []).map(c => c.key))].map(cellAt);      // lit: every field with the rolled number, but the thief's (or the one of a tale card)
      for (const e of ev) if (e.type === 'take' && e.player === me) note(tell(e));      // said in the stall too: the offer leaves the table
      if (r && (g.rolling = seen_ ? tumble(r.dice, r.player) : null)) {      // until the dice lie (air), nothing of the turn can be done
        const roll = g.air = g.rolling; g.held = mine; roll.then(() => { if (g.air !== roll) return; g.air = null; if (G() === g) draw(); });
        // one after the other: the number stands large (dice.js), the fields light up and the goods fly; or it says that there was nothing. A tap on the island hurries what is left of it.
        const show = g.show = {}, on = () => G() === g && st.screen === 'game', breath = ms => show.fast ? null : new Promise(ok => { show.skip = ok; setTimeout(ok, ms * Math.min(1, haste(r.player))); });
        g.rolling = roll.then(() => { if (on() && none) Fx?.word(fx, W.say('roll.nobody')); if (on()) V?.glow?.(lit); return on() && breath(none ? 1100 : 480); }).then(() => on() && fly(pay)).then(() => { g.held = g.show = null; if (G() === g) { speak(true); draw(); } });
      } else { if (r && seen_) Snd?.fx('settle', whose(r.player)); if (seen_ && lit.length) V?.glow?.(lit); if (seen_ && pay && Fx?.can(fx)) { g.held = mine; setTimeout(() => G() === g && fly(pay).then(() => { g.held = null; if (G() === g) draw(); })); } speak(); }
      if (seen_ && g.s.phase === 'market' && g.day !== g.s.rolls.length && !ev.some(e => e.type === 'market')) {      // a market day is announced once, when the dice and what they gave are done; only then its window opens (run). Where others wait for me or the clock runs, that window says the same words and comes by itself
        g.day = g.s.rolls.length; const day = () => { if (G() === g) { present(Extras.day()); draw(); } }; if (st.play.wait && alone()) { if (g.rolling) g.rolling = g.rolling.then(day); else present(Extras.day()); } else if (Fx?.can(fx)) g.rolling = Promise.resolve(g.rolling).then(() => { if (G() !== g || st.screen !== 'game') return null; present({ ...Extras.day(), ms: 1700 }); draw(); return pause(1700 + NOTICE_IN + NOTICE_OUT); });
      }
      if (Snd && seen_) hear(ev); ended(false);
    }
    // What has to be read stands over the island until a tap (extras.js, message): who got what after a roll, a card somebody played, an award, the market day. The game waits for that tap only where one person plays alone and without a clock;
    // everywhere else it goes on underneath, and the next one takes the place of the last. Any tap takes it away, and a button does its own work with the same tap. Switched off (settings) it goes by itself.
    const alone = () => { const g = G(); return !g.online && g.people.length === 1 && !g.s.clock; }, unread = () => alone() && !!G().cards?.some(x => st.play.wait || x.list);
    function present(x) {
      const g = G(); if (g.lesson) return; const one = { ...x, ms: x.ms ?? (st.play.wait ? 0 : NOTICE[st.play.notice]) }; g.cards = [...alone() ? (g.cards || []).filter(y => st.play.wait || y.list) : [], one]; if (g.cards[0] === one) lies(g, one);
    }
    function lies(g, one, entering = 0) {      // ms is the time to read at the centre, or 0 to wait for a tap
      clearTimeout(one.timer); one.at = Date.now();
      if (!one.ms) return;
      one.timer = setTimeout(() => { if (off.signal.aborted || g.cards[0] !== one) return; past(g); if (G() === g) { draw(); run(); } }, one.ms + entering); one.timer.unref?.();
    }
    function past(g) { const [one, next] = g.cards; clearTimeout(one.timer); g.cards = g.cards.slice(1); if (next) lies(g, next); one.gone?.(); }
    const message = () => !st.sheet && G()?.cards?.[0];
    let shownNotice, noticeMotion, departing;
    function drawNotice(g) {
      if (!notice) return;
      const visible = st.screen === 'game' && !g.s.over && !hud.hidden && !st.sheet, next = visible ? message() : null;
      const slide = notice.animate && !quiet();
      if (!visible || !slide) { noticeMotion?.cancel(); noticeMotion = departing = null; }
      if (departing || shownNotice === next) return;
      if (visible && shownNotice && slide) {
        const from = root.getComputedStyle?.(notice).transform || 'none';
        noticeMotion?.cancel();
        notice.inert = true;
        const motion = departing = noticeMotion = notice.animate([{ transform: from }, { transform: 'translateX(-100%)' }], { duration: NOTICE_OUT, easing: 'ease-in', fill: 'forwards' });
        motion.onfinish = () => {
          if (off.signal.aborted || departing !== motion) return;
          motion.cancel(); noticeMotion = departing = shownNotice = null;
          write(notice, ''); safely(draw);
        };
        return;
      }
      noticeMotion?.cancel();
      shownNotice = next; notice.inert = false;
      write(notice, next ? Extras.message(next, !next.ms) : '');
      if (next && slide && !next.entered) {
        next.entered = true; lies(g, next, NOTICE_IN);
      }
      if (next && slide) noticeMotion = notice.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: NOTICE_IN, easing: 'ease-out' });
    }
    function dismiss() {      // gives true when something that was waited for is gone: then the game goes on (run)
      const g = G(), t = Date.now(); if (!g || st.screen !== 'game' || hud.hidden) return false;
      const one = message();
      if (st.play.wait && g.feed) g.feed = g.feed.filter(x => x.build || t - x.at < 300);
      if (!one || notice && (shownNotice !== one || departing) || t - (one.at ?? t) < 300) return false;      // a tap that was meant for something else just before
      past(g); return true;
    }
    // Build notices share the recent-event feed, with their own three places along the left edge.
    let buildSerial = 0, leavingBuild;
    const buildCards = new Map(), buildEntries = g => g?.feed?.filter(x => x.build) || [];
    function feed(list) {
      const g = G(), l = g.feed ??= [];
      for (const x of list) {
        x.ms = st.play.wait ? 0 : x.build ? NOTICE[st.play.notice] : x.mine ? 4600 : 3200;
        l.push(x);
        if (x.build) x.id = ++buildSerial;
        else { x.at = Date.now(); feedTimer(g, x); }
      }
      const ordinary = l.filter(x => !x.build);
      while (ordinary.length > 3) ordinary.splice(Math.max(0, ordinary.findIndex(x => !x.mine)), 1);
      const recent = new Set([...ordinary, ...buildEntries(g).slice(-3)]);
      for (const x of l) if (!recent.has(x)) clearTimeout(x.timer);
      g.feed = l.filter(x => recent.has(x));
    }
    function drawBuildNotices(g) {
      if (!builds) return;
      builds.hidden = st.screen !== 'game' || g.s.over || hud.hidden || !!st.sheet || !!shownNotice;
      const entries = buildEntries(g), active = new Set(entries), moving = !builds.hidden && !quiet();
      if (builds.hidden) { leavingBuild?.remove(); leavingBuild = null; }
      for (const [x, card] of buildCards) {
        if (active.has(x)) continue;
        buildCards.delete(x);
        if (!moving || !card.animate) { card.remove(); continue; }
        leavingBuild?.remove(); leavingBuild = card;
        card.classList.add('leaving');
        card.querySelector('button').disabled = true;
        const from = root.getComputedStyle?.(card).transform || 'none';
        const motion = card.animate([{ transform: from }, { transform: 'translateX(calc(-100% - 14px))' }], { duration: NOTICE_OUT, easing: 'ease-in', fill: 'forwards' });
        motion.onfinish = () => { card.remove(); if (leavingBuild === card) leavingBuild = null; };
      }
      const html = (x, slot) => `<div class="build-card" data-build-id="${x.id}" style="--slot:${slot}">${Extras.buildNotice(x)}</div>`;
      entries.forEach((x, i) => {
        const slot = entries.length - i - 1;
        let card = buildCards.get(x);
        if (!card && !builds.hidden && builds.insertAdjacentHTML) {
          builds.insertAdjacentHTML('beforeend', html(x, slot));
          card = builds.querySelector(`[data-build-id="${x.id}"]`);
          buildCards.set(x, card);
          if (moving) card.animate?.([{ transform: 'translateX(calc(-100% - 14px))' }, { transform: 'none' }], { duration: NOTICE_IN, easing: 'ease-out' });
        }
        if (card) card.style.setProperty('--slot', slot);
        if (!builds.hidden && x.at === undefined) {
          x.at = Date.now(); feedTimer(g, x, moving && card?.animate ? NOTICE_IN : 0);
        }
      });
      if (!builds.insertAdjacentHTML) write(builds, builds.hidden ? '' : entries.map((x, i) => html(x, entries.length - i - 1)).join(''));
    }
    function dismissBuild(id) {
      const g = G(), x = buildEntries(g).find(x => x.id === Number(id));
      if (!x || builds?.hidden || x.at === undefined || Date.now() - x.at < 300) return;
      clearTimeout(x.timer); g.feed = g.feed.filter(y => y !== x);
    }
    function feedTimer(g, x, entering = 0) {
      clearTimeout(x.timer);
      if (!x.ms) return;
      x.timer = setTimeout(() => {
        if (off.signal.aborted || !g.feed.includes(x)) return;
        g.feed = g.feed.filter(y => y !== x); if (G() === g) draw();
      }, x.ms + entering); x.timer.unref?.();
    }
    // The free swaps of a market day are over: from now on everybody trades with everybody, also whoever did not want to swap: the trade window opens by itself for everybody who was asked, except where only the time was up.
    function opens(ev) {
      const g = G(), mine = ev.find(e => e.type === 'market' && e.player === me); if (g.lesson) return ''; if (mine) g.swapped = Extras.overdue([mine]) || g.lapsed ? null : g.s.rolls.length; if (!g.s.fair || g.s.phase !== 'main' || !ev.some(e => e.type === 'market')) return ''; const asked_ = g.swapped === g.s.rolls.length; g.swapped = null;
      if (asked_ && !hot() && !st.sheet && !g.mode && st.screen === 'game' && canTrade()) { st.trade = Trade.fresh('gracze'); holdOn(true); st.sheet = 'trade'; } return W.say('market.open');
    }
    function hear(ev) {      // the dice, the cards in the air and the pieces that arrive are heard from where they move
      const g = G(), deal = e => Snd.fx('deal', whose(e.from === me ? me : e.player));
      for (const e of ev) {
        const o = whose(e.player), t = e.type; if (t === 'take') deal(e); if (t === 'bank') Snd.fx('deal', o); if (t === 'discard') Snd.fx('away', o); if (t === 'market' && e.give) Snd.fx('card', o); if (t === 'buy' || t === 'play') Snd.fx(t, o); if (t === 'award' && e.player !== null) Snd.fx('award', { ...o, at: 900 }); if (t === 'won') Snd.fx('award', o);
        if (t === 'offer' && !g.veil && g.s.offers.find(x => x.id === e.offer)?.to.includes(me) && !hidden(g.s.offers.find(x => x.id === e.offer))) Snd.fx('offer'); if ((t === 'accept' || t === 'counter') && e.from === me) Snd.fx('offer', { loud: .7 }); if (t === 'refuse' && e.from === me) Snd.fx('no', { loud: .7 }); if (t === 'undo') Snd.fx('away', o);
        if (t === 'thief' && e.from !== null) Snd.fx(e.from === me ? 'away' : 'card', e.from === me ? {} : o); if (t === 'build' && e.kind === 'rycerz') Snd.fx('stone', o); if (t === 'build' && e.kind !== 'rycerz' && quiet()) Snd.beats({ droga: 'road', wies: 'village', miasto: 'town' }[e.kind], 1, o);      // nothing moves: heard at once
      }
      if (g.s.phase === 'market' && g.fair !== g.s.rolls.length) { g.fair = g.s.rolls.length; Promise.resolve(g.air).then(() => G() === g && Snd.fx('market', { loud: g.s.pending.includes(me) ? 1 : .5 })); }      // once a seven, when the dice lie
    }
    // A word in the stall about what has just happened: the next tap there takes it away, or a few seconds.
    let noted = 0; const note = text => { const t = st.trade; if (!t) return; const n = ++noted; t.note = text; const timer = setTimeout(() => { if (!off.signal.aborted && n === noted && st.trade === t && t.note === text) { t.note = ''; draw(); } }, 5000); timer.unref?.(); };
    // The pace of the others: on this phone its own setting, in a room what its host chose (room.js plays the bots there), so that the phone's setting never changes a game online.
    const tempo = () => G()?.online ? client?.state.room?.set?.pace || 'spokojne' : st.play.pace;
    // How fast what this player does is shown, 1 = the pace of a person's own moves; and a tap that hurries the show after a roll.
    const haste = p => G().people.includes(p) ? 1 : { spokojne: 1, szybkie: .8, bardzo: .4 }[tempo()];
    function hurry() { const show = G()?.show; if (!show || show.fast) return false; show.fast = true; dice?.stop(); show.skip?.(); Fx?.hurry(fx); return true; }
    // Goods that leave my hand are seen going where they go: to the place that was built on, to the player who gets them, to the bank; what a trade or the thief brings me comes the same way.
    function passed(ev) {
      const g = G(); if (!Fx?.can(fx) || off.signal.aborted || !g || g.veil || hud.hidden || st.screen !== 'game') return; const out = [], cell = k => middleOf(hud.querySelector?.(`.hand [data-good="${k}"] .pc`)), up = { x: fx.offsetWidth / 2, y: 90 };
      const send = (goods, to) => { for (const [k, n] of Object.entries(goods || {})) { const from = cell(k); if (from && to) out.push({ good: k, n, from, to: { ...to, k: .5 } }); } }, bring = (goods, from) => { for (const [k, n] of Object.entries(goods || {})) { const to = cell(k); if (from && to) out.push({ good: k, n, from, to: { ...to, k: 1 }, land: () => showGain(k, n) }); } };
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
    function showGain(good, amount) {
      const stack = hud.querySelector?.(`.hand [data-good="${good}"]`);
      const face = stack?.querySelector('.pc')?.getBoundingClientRect();
      if (!face?.width) return;
      const layer = fx.getBoundingClientRect();
      if (!layer.width) return;
      const top = Math.min(face.top, ...[...stack.querySelectorAll('.peek, .kd b')].map(e => e.getBoundingClientRect().top));
      const scale = fx.offsetWidth / layer.width;
      Fx.plus(fx, { x: (face.left + face.width / 2 - layer.left) * scale, y: (top - layer.top) * scale }, amount);
    }
    function fly(cards) {      // the cards go down to my hand, or to the name plate of who got them
      const g = G(); if (!cards || !Fx || !V) return Promise.resolve();
      const left = {}; for (const c of cards) if (c.player === me) (left[c.good] ??= []).push(c);
      for (const c of cards) c.from = spot(...Object.values(middle(cellAt(c.key))));
      return Fx.harvest(fx, {
        rate: g.show?.fast ? 6 : g.show ? 1 / haste(g.s.last.find(e => e.type === 'roll')?.player ?? me) : 1, cards,
        goal: c => { if (c.player === me && !g.veil) return { ...pile(c.good) || { x: fx.offsetWidth / 2, y: fx.offsetHeight - 100 }, k: 1 }; const p = plate(c.player); return p ? { x: p.x, y: p.y + 20, k: .45, plate: true } : { x: fx.offsetWidth / 2, y: 24, k: .3 }; },
        land: c => { if (!whose(c.player).far) Snd?.fx('card');      // the cards of the others come after every throw: not heard
          if (c.player !== me) return;
          if (g.held?.[c.good]) { g.held = { ...g.held, [c.good]: g.held[c.good] - c.n }; if (G() === g) draw(); }
          const l = left[c.good];
          if (l.at(-1) === c && !g.veil && G() === g && st.screen === 'game') showGain(c.good, l.reduce((n, x) => n + x.n, 0));
        },
      });
    }
    // A tale card somebody plays (or the one I have just bought) is shown large, and so is an award that changes hands: it goes to the plate of its new holder. Gives the events that need no row of their own any more.
    function announce(ev) {
      const g = G(), out = [], on = () => G() === g && st.screen === 'game';
      for (const e of ev) {
        const mine = e.player === me; if (e.type === 'play' && (hot() || !mine)) { present({ ...Tales.shown(e, g.names[e.player], !hot() && !mine), ...mine ? { ms: 1000 } : {} }); out.push(e); }      // my own card (shared phone) is gone quickly
        if (e.type === 'buy' && !hot() && mine && e.kind) present({ ...Tales.shown(e), gone: () => setTimeout(() => { const to = on() && !g.veil && middleOf(hud.querySelector?.('.hand .tale .pc')); if (to) Fx?.pass(fx, [{ pic: 'p-tb-lupek', n: 1, from: { x: fx.offsetWidth / 2, y: 190 }, to: { ...to, k: 1 }, land: () => Fx.plus(fx, to, 1) }]); }) });
        if (e.type === 'won') { present(Extras.placed(e)); out.push(e); }
        if (e.type === 'award' && e.player !== null) { const fly = more => on() && Fx?.award(fx, { kind: e.award, title: W.say(`award.${e.award}`), from: e.from === null ? null : plate(e.from), to: plate(e.player), ...more }); if (st.play.wait) { present({ ...Extras.prize(e), gone: () => fly({ held: true }) }); out.push(e); } else setTimeout(fly, 500); }
      }
      return out;
    }
    const quiet = () => !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches; let toss = false, threw = false, dice = null;      // dice: the roll that is on the screen right now
    let still = null; const calm = roll => { if (!roll || still === roll) return; still = roll; OstojaView.rest?.(6000); roll.shown.then(() => { if (still === roll) { still = null; OstojaView.rest?.(0); } }); };      // while dice are in the air nothing else is drawn
    function tumble(values, player) {      // the picked roll over the island (dice.js); null where nothing can or should move
      if (!fx?.append || !root.OstojaDice || !root.requestAnimationFrame || quiet()) return null; dice?.stop();
      const g = G(), roll = dice = OstojaDice.roll(fx, { skin: st.look.dice, heard: (th, speed) => Snd?.dice(th, speed, whose(player)), behind: OstojaDice.under?.(box, V), dice: values, corner: { x: fx.offsetWidth - 34, y: fx.offsetHeight - FOOT - 8 }, speed: player === me || g.people.includes(player) ? 1 : { spokojne: 1.1, szybkie: 1.4, bardzo: 2.4 }[tempo()], thief: R.on(g.s, 'thief') && g.s.thief !== null ? 'ui/zlodziej.webp' : '', pictures: !!OstojaView.light });
      calm(roll); el.classList.add('rolling'); roll.gone.then(() => { if (dice === roll) el.classList.remove('rolling'); }); return roll.shown;
    }
    function ended(at_once = true) {      // the end screen; after the last building a moment later, so that it is seen standing
      const g = G(); if (!g.s.over) return; if (!g.s.over.open) Stats.save(); const show = () => { g.air = null; if (G() !== g || !g.s.over || st.screen !== 'game') return; st.sheet = null; st.screen = 'result'; }; st.winner = g.s.over.winner; st.sheet = null; g.mode = null;
      if (at_once || !Fx?.can(fx) || st.screen !== 'game') { st.screen = 'result'; g.air = null; return; }
      g.air = pause(1800).then(async () => {
        for (const until = Date.now() + 2200; !gone.signal.aborted && G() === g && st.screen === 'game' && V?.visiting && Date.now() < until;) await pause(40);
        if (!gone.signal.aborted) safely(() => { show(); draw(); });
      });      // air: nothing can be tapped meanwhile
    }
    // "Wibracja na moją turę": a short buzz when the turn comes to me from somebody else (not on a phone that goes from hand to hand).
    function called() { const g = G(), now = g.s.turn === me && !g.s.over && !hot(); if (now && g.called === false) { Snd?.fx('turn'); if (st.play.turns) buzz(); } g.called = now; }
    const buzz = () => box0(() => root.navigator?.vibrate?.(60));
    const pace = () => G()?.lesson ? 1 : PACE[st.play.pace], after = ms => pause(ms * Math.min(1.6, pace())); let running = false, pausedBots = null;
    const solo = g => g && !g.online && !g.lesson && g.people.length === 1;
    const pauseBots = (g, trading = false) => st.play.pauseBots && solo(g) && !!st.sheet && !(trading && (st.sheet === 'offer' || base() === 'trade'));
    const idle = () => !st.sheet && (!G().mode || G().opening);
    // An offer of somebody else comes at once and on top of whatever is open, the oldest first; after the answer the next one, and then what was open (under) is there again as it was. Only where something is being written, or
    // where the phone goes to somebody else, it waits (LATER). apart: the offer I have put aside myself by opening a window from the bar (the costs, my cards): it comes back when that one closes.
    // faced / popped: which offer lies there and since when: a finger that was just tapping something else must not answer it (TOUCH).
    const LATER = ['report', 'cover', 'hello', 'lesson', 'unlearn'], TOUCH = 500, base = () => st.sheet === 'offer' ? st.under : st.sheet;
    function rise() {
      const g = G(), o = g && st.screen === 'game' && !g.veil && !g.rolling && !g.s.over && R.acting(g.s) && asked(); if (!o || st.sheet === 'offer' || LATER.includes(st.sheet) || !st.sheet && unread() || o.id === st.apart && (st.sheet || g.mode)) return false;
      st.apart = null; st.under = st.sheet; st.sheet = 'offer'; return true;
    }
    const lower = () => { if (st.sheet !== 'offer') return; const was = st.under ?? null; st.under = st.underOffer = st.reply = null; st.sheet = was; if (was !== 'trade') holdOn(false); }, respond = move => { lower(); act(move); rise(); };      // the bot on turn goes on waiting while the stall under it is open
    // A bot's move; if the bot fails, any simple legal move keeps the game going, as in the room (room.js).
    const think = q => { if (G().lesson) return Lesson.think(q); try { return OstojaBots.choose(R.view(G().s, q), G().levels[q]); } catch (e) { log?.report('bot', e); return null; } };
    function botPlay(q, m) {      // m is null when the bot failed although it has to move
      const g = G(), before = g.s, simple = () => OstojaRoom.simple(R.legal(R.view(g.s, q), q));
      try { g.s = moved(R.apply(Lesson.fate(g.s, m || simple()), m || simple())); } catch (e) { log?.report('bot move', e); g.s = moved(R.apply(g.s, simple())); } Extras.keep(g.s.last, before); persist(); show_();
    }
    // Which bot answers next, and when: since is when each offer that lies there was made.
    function thought(s, instant = false) {
      const g = G(), since = g.since_ = Object.fromEntries(s.offers.map(o => [o.id, g.since_?.[o.id] ?? Date.now()]));
      return s.offers.flatMap(o => o.to.filter(q => !g.people.includes(q) && !o.answers[q]).map(q => ({ seat: q, at: since[o.id] + (instant ? 0 : g.lesson ? 600 * q : OstojaRoom.muse(o, q, false) * Math.min(1, pace())) }))).reduce((a, x) => !a || x.at < a.at ? x : a, null);
    }
    async function run() {      // lets the others act until it is a person's move; offline only while the game screen is shown
      const g = G(); if (!g) return; if (g.online) return g.rolling ? g.rolling.then(() => { g.rolling = null; if (G() === g && !g.s.over) { wanted(); draw(); } }) : wanted(); if (running || off.signal.aborted) return; running = true; pausedBots = null;
      try { while (!off.signal.aborted && G() === g && !g.s.over && st.screen === 'game') {
        if (g.rolling) { const r = g.rolling; await r; if (g.rolling === r) g.rolling = null; continue; }      // nothing opens or moves while the dice are in the air
        let went = false; if (V?.visiting && g.turn !== me && !g.opening) { went = true; for (const t = Date.now(); !off.signal.aborted && V?.visiting && Date.now() - t < 4000;) await pause(40); if (G() !== g || g.s.over || st.screen !== 'game') continue; }      // the map shows what a bot has built: its next move waits until the map is back, and then hardly any longer
        if (Lesson.waits()) { draw(); return; }
        if (unread()) { if (rise()) draw(); return; }      // something is to be read: the tap that takes it away calls run again
        const pass = hopeless(); if (pass) { botPlay(pass.player, pass); draw(); continue; }
        const s = g.s, many = hot(); if (st.sheet === 'offer' && !asked()) { lower(); refuse(W.say('offer.gone')); }      // the offer in the window is gone
        // In solo games, answer as soon as the bot has decided, even while the player is answering that offer.
        const reply = solo(g) && R.acting(s) && thought(s, true);
        if (reply && !pauseBots(g, true)) {
          await pause(0);
          if (off.signal.aborted || G() !== g || g.s !== s || st.screen !== 'game' || pauseBots(g, true)) continue;
          botPlay(reply.seat, think(reply.seat)); g.until = null; draw(); continue;
        }
        // every answer to a bot's offer is in: it takes one or gives the offer up, also when it is not its turn (as the room does)
        const read = R.acting(s) && s.offers.find(o => o.from !== s.turn && !g.people.includes(o.from) && o.to.every(p => o.answers[p]));
        if (read) {
          if (pauseBots(g, true)) pausedBots = { g, trading: true };
          else {
            await pause(420 * pace());
            if (off.signal.aborted || G() !== g || g.s !== s || st.screen !== 'game' || pauseBots(g, true)) continue;
            const m = think(read.from); botPlay(read.from, m?.type === 'take' ? m : { type: 'cancel', player: read.from, offer: read.id }); draw(); continue;
          }
        }
        const p = R.waiting(s)[0], human = g.people.includes(p);
        // once a turn, after the dice, the bots not on turn may offer something: where everybody trades with everybody, and to a person on turn always (as the room does)
        const turn = `${s.round},${s.turn}`, talk = (R.everyone(s) || g.people.includes(s.turn) && !g.lesson) && s.phase === 'main' && g.asked !== turn && (human || p === s.turn) ? g.names.map((_, q) => q).filter(q => q !== s.turn && !g.people.includes(q)) : [];
        if (many && human && (p !== me || g.veil)) { handOver(p); draw(); return; }      // somebody else on this phone: the doors first
        if (!g.veil && asked()) { if (rise()) draw(); if (p === me || g.turn !== me) return; }
        if (human) { prompt(); draw(); if (!talk.length) return; }
        else {
          if (many && g.turn !== me && !g.veil) { g.veil = true; shut(); draw(); }
          if ((s.phase === 'discard' || s.phase === 'market' && st.play.pauseBots && solo(g)) && !g.veil && s.pending.includes(me) && st.sheet !== s.phase) { prompt(); draw(); }      // my window opens at once, the bots give theirs away meanwhile
          // a bot's turn waits a while for a person who has an answer to their own offer to take
          const holding = R.acting(s) && p === s.turn && !s.offers.some(o => o.to.includes(p) && !o.answers[p]) && !g.veil && s.offers.find(o => o.from === me && s.turn !== me && o.id > g.waited && Object.values(o.answers).some(a => a !== 'nie'));
          if (!holding && g.hold && (st.sheet === 'trade' || st.sheet === 'offer') && R.acting(s) && p === s.turn && !s.offers.some(o => o.to.includes(p) && !o.answers[p])) { draw(); return; }      // I am putting an offer together: the bot on turn waits until I close the stall
          if (holding) { g.until ??= Date.now() + HOLD; if (Date.now() < g.until) { if (!st.sheet && g.opened !== holding.id) { g.opened = holding.id; st.trade = undefined; st.sheet = 'trade'; } draw(); clearTimeout(g.timer); g.timer = setTimeout(() => G() === g && run(), g.until - Date.now()); g.timer.unref?.(); return; } g.waited = s.nextOffer - 1; g.until = null; }
        }
        const owes = q => g.s.offers.some(o => o.to.includes(q) && !o.answers[q]), asks = !human && R.acting(s) && owes(p), next = asks && thought(s);
        const trading = !!asks;
        if (pauseBots(g, trading)) { pausedBots = { g, trading }; return; }
        const held = g.hold; if (!human) {
          const opening = s.phase === 'start' && !g.lesson;
          // The opening delay includes the camera visit. It continues to count while a window is open.
          const space = opening ? g.map.houses.length ? OstojaRoom.openingPause(tempo(), !!s.start.from) : OstojaRoom.TIMES.show : 0;
          const delay = opening ? Math.max(0, space - (Date.now() - (g.at ?? g.since)))
            : g.turn === me && s.phase !== 'start' ? 420 * Math.min(1, pace()) : went ? 200 : (s.phase === 'start' ? 420 : 620) * pace();
          await pause(asks ? Math.max(0, next.at - Date.now()) : delay);
          if (off.signal.aborted || G() !== g || g.s.over || st.screen !== 'game' || g.s !== s || R.waiting(g.s)[0] !== p || g.hold && !held && p === s.turn || pauseBots(g, trading)) continue;
        }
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
    const MENUS = ['pause', 'settings', 'giveup', 'halt', 'stats', 'mgear', 'moves', 'points', 'harvest', 'player', 'news'], C = OstojaRoom.clock, timed = g => ['discard', 'market'].includes(g.s.phase) ? g.s.pending.filter(p => p === me) : g.people.filter(p => p === g.turn); let bell;
    // How long everybody takes (room.js, took), with or without a clock. Here it stands still while the clock would, and while a bot waits for me: for something to be read, for an offer I put together. Online the server counts, and between two of its messages this phone goes on from there.
    function takes() {
      const g = G(); if (!g?.s || g.past || g.lesson) return; const bot = botOf(g.turn) !== undefined, K = OstojaRoom.took;
      g.took = K.step(g.took, g.s, Date.now(), !g.air && !root.document?.hidden && (g.online ? client?.state.status === 'playing' && (bot || !!g.seats[g.turn]?.here) : st.screen === 'game' && !g.veil && !MENUS.includes(st.sheet) && !(bot && (g.hold || unread() || pauseBots(g)))) && K.counts(g.s, bot));
    }
    function timing() {
      takes();
      const g = G(); clearTimeout(bell); if (!g || g.online || !g.s.clock || g.s.over) return;
      const t = Date.now(), runs = st.screen === 'game' && !g.veil && !g.air && !root.document?.hidden && !MENUS.includes(base());
      g.clock = C[runs ? 'go' : 'stop'](C.follow(g.clock, g.s, t, 0, hot() ? me : ''), t); if (!runs || !timed(g).length) return;
      const left = C.left(g.clock, t); bell = setTimeout(() => { if (G() === g) safely(() => { if (!C.left(g.clock, Date.now())) overtime(); draw(); }); }, left > C.LAST ? left - C.LAST : left); bell.unref?.();      // drawn again when the last seconds begin
    }
    function overtime() { const g = G(), [p] = timed(g); if (p === undefined) return; shut(); const m = C.late(R.view(g.s, p)); if (m.type === 'end') Extras.log({ type: 'missed', player: p }); g.lapsed = true; botPlay(p, m); g.lapsed = false; say(Extras.late(m, me), 3600); run(); }
    // For the screens, online or not: { left: ms, of: ms in all, seats: whose time it is, runs }, or null without a clock.
    const clockNow = () => { const g = G(), t = Date.now(), c = g?.online ? client?.state.clock : g?.clock; if (!c || g.s.over || !g.online && !timed(g).length) return null; return g.online ? { left: Math.max(0, c.ends - t), of: c.of, seats: c.seats, runs: true } : { left: C.left(c, t), of: ['discard', 'market'].includes(g.s.phase) ? C.SIDE : g.s.clock * 1000, seats: timed(g), runs: c.from !== null }; };
    // The bot on turn waits while I put an offer together: here run() does, in a room the server.
    const holdOn = on => { const g = G(); if (!g || g.hold === on || on && (g.turn === me || g.people.includes(g.turn))) return; const b = g.seats?.[g.turn]; if (g.online && (g.hold || b?.bot !== undefined || b?.auto)) client.hold?.(on); g.hold = on; };
    const shut = () => { const g = G(); st.sheet = base(); g.mode = g.port = null; st.reply = null; st.picks = {}; if (['trade', 'tales', 'tale', 'build', 'offer', 'market', 'discard', 'victim'].includes(st.sheet)) st.sheet = null; };      // windows that show one person's cards
    const handOver = p => { const g = G(); shut(); g.veil = true; g.cover = p; st.sheet = 'cover'; };
    // The goods chosen for a seven are cleared once, when its window first opens: a look into the menu keeps them. One seven has one roll.
    const first = what => { const g = G(), k = `${what} ${g.s.rolls.length}`; if (g.chose === k) return false; g.chose = k; return true; };
    // The market day is not over for me before I have swapped or said that I do not want to: its window may be closed (left: on the day of which roll), and the trade button opens it again as it was.
    const swapping = () => { const g = G(); return !!g && !g.veil && !g.air && g.s.phase === 'market' && g.s.pending.includes(me); }, fairday = () => { if (first('market') || !st.trade) st.trade = { give: null, get: null }; G().left = null; st.sheet = 'market'; };
    function prompt() {      // what the game now wants from me
      const g = G(), ph = g.s.phase, busy = ['pause', 'settings', 'quit', 'giveup', 'halt', 'finer', 'stats', 'moves', 'points', 'harvest', 'player', 'news'].includes(st.sheet); if (g.back && R.acting(g.s)) { g.back = false; if (g.s.free > 0 && g.turn === me && !g.mode && !st.sheet) aim('droga'); } if (ph === 'start') { if (!g.mode) aim(g.s.start.from ? 'droga' : 'wies'); } else if (ph === 'thief') { const l = R.thiefReach(g.s); if (!l.length) { (g.online ? act : play)({ type: 'thief', player: me, cell: g.s.thief, from: null }); return; } if (!g.mode) { g.mode = { kind: 'zlodziej', at: null, places: l.map(k => ({ id: k, ...middle(cellAt(k)) })) }; } } else if (ph === 'market' && g.s.pending.includes(me) && st.sheet !== 'market' && !busy && g.left !== g.s.rolls.length) fairday(); else if (ph === 'discard' && g.s.pending.includes(me) && st.sheet !== 'discard' && !busy) { g.mode = g.port = null; if (first('discard')) st.picks = {}; st.sheet = 'discard'; }
    }
    function act(move, done) {      // my own move. Offline at once; online the server decides, and done() runs after its answer
      const g = G(); if (!g.online) { try { play({ player: me, ...move }); } catch (e) { if (!/^Illegal move: /.test(e?.message)) throw e; refuse(too(move)); run(); return; } run(); done?.(); return; }      // no longer possible: something came in between
      const key = `${move.type} ${move.offer ?? ''}`; if (g.out.includes(key)) return refuse(sent()); g.out.push(key);      // a second tap on the same button before the answer; another offer has its own
      const slow = setTimeout(() => { if (g.out.includes(key) && G() === g) safely(() => { g.slow = true; draw(); }); }, 1200); slow.unref?.();
      client.move(move).then(r => safely(() => { clearTimeout(slow); g.out = g.out.filter(t => t !== key); if (!g.out.length) g.slow = false; if (G() !== g) return; if (r.ok) done?.(); else { Snd?.fx('no'); refuse(r.why === 'move' ? too(move) : textOf(r.why)); } run(); draw(); }));
    }

    // Why a move of mine was refused, in words
    const too = m => ['accept', 'refuse', 'counter', 'take'].includes(m.type) && !G().s.offers.some(o => o.id === m.offer) ? W.say('offer.gone') : Extras.why('move') || W.say('why.move');

    // ---- playing online: the server holds the game (src/room.js) and plays the bots, src/online.js keeps the connection; here only what the screens show of it. Over Bluetooth (st.near) the same client talks to src/nearby.js instead, and nothing else is different
    const clients = {}, WAY = 'ostoja.way', BY = 'ostoja.by'; let guests = null, client = null, going = Promise.resolve(), leaving = false;      // going: the last goodbye on its way to the server; nothing new starts before it
    const made_ = near => clients[near] ??= (near ? nearby.connect : connect || ((onchange, lang) => OstojaOnline.create({ url: SERVER, store: keep, onchange, lang })))((state, what) => { if (client === clients[near]) onNet(state, what); }, () => W.lang), net = () => client = made_(st.near), into = () => { box0(() => keep.setItem(WAY, st.near ? 'near' : 'web')); return net(); }, textOf = why => W.say(st.near && W.has(`near.why.${why}`) ? `near.why.${why}` : W.has(`why.${why}`) ? `why.${why}` : 'why.bad'), sent = () => W.say(st.near ? 'near.sent' : 'net.sent');      // WAY: which of the two ways was the last, its room is the one to go back to. BY: what is chosen on the screen Play online
    const linkTo = near => { if (st.near !== near) { hush(); st.near = near; net(); } };
    const rooms = () => leaving ? [] : [...connect || root.OstojaOnline ? [false] : [], ...nearby ? [true] : []]; const saved = () => { if (connect || root.OstojaOnline) client ??= made_(st.near); const l = rooms().filter(near => made_(near).saved()), last = box0(() => keep.getItem(WAY)) === 'near'; return l.length ? { near: l.includes(last) ? last : l[0] } : null; }; const seeking = () => !!client && !st.inside && ['connecting', 'lost', 'asking'].includes(client.state.status), hush = () => { if (st.opening || seeking()) { st.opening = false; client.close(); } };      // hush: whoever goes elsewhere no longer waits for the connection
    const fault = why => { if (why !== 'left') { st.fault = why; st.sheet = 'fault'; } }, ask = job => Promise.resolve(job).then(r => safely(() => { if (!r.ok) fault(r.why); draw(); }), e => { log?.report('online', e); });
    const atDoor = () => st.inside && client.state.host && client.state.room?.phase === 'lobby' && client.state.room.door?.find(k => !st.told?.includes(k.id)) || null;      // the first one who asks to come in; told: whom I have answered already
    const taken = r => r.seats.filter(s => s.who || s.bot !== undefined).length;
    function out(screen) { if (G()?.online) { st.game = st.kept || null; st.kept = null; me = 0; if (!G()) recall(); } st.inside = st.host = false; st.told = []; st.sheet = null; st.screen = screen; }      // a game against bots that was open before comes back
    function quit() { leaving = true; going = client.leave().catch(e => { log?.report('online', e); }).then(() => { leaving = false; if (!gone.signal.aborted) draw(); }); out('menu'); }
    function onNet(state, what) {
      const all = state.room?.phase === 'lobby' ? state.room.seats.filter(s => s.who).length + (state.room.door?.length || 0) : null; if (guests !== null && all > guests && !leaving) Snd?.fx('join'); guests = all;      // somebody came into the room or asks to
      if (leaving) return; safely(() => {
        if (what === 'status') { if (state.status === 'lost') st.lost = true; if (state.status === 'off') { if (st.inside && G()?.online && G().s.over) return aside(); if (st.inside) out('online'); if (state.error) fault(state.error); } }
        else if (st.opening) return; else if (state.room.phase === 'lobby') toLobby(); else if (what === 'view') seen(state.view); else if (G()?.online) people(state.room);
        if (G()?.online) G().time = state.clock; draw();
      });
    }
    // The room is gone after the end (the server closed it, the game was opened on another phone): the end stays on the screen as the last game, with its island and its summary.
    function aside() { const g = G(), d = { ...Stats.record(g), log: g.log }, kept = st.kept || null, screen = st.screen === 'game' ? 'game' : 'result', sheet = st.sheet; out(screen); st.game = relive({ ...d, s: { ...g.s, ...d.s } }, { g: kept, me: 0 }); me = d.me; st.sheet = sheet === 'stats' ? sheet : null; draw(); }
    const begun = () => st.inside && client.state.room?.phase !== 'lobby';      // a game in a room: the server keeps the names it began with
    function toLobby() { if (!st.inside && !st.near) void Report.seen(); if (st.renamed) { st.renamed = false; ask(client.name(called_())); } if (G()?.online || !st.inside) out('lobby'); else if (st.host !== 'set') st.screen = 'lobby'; st.inside = true; st.lost = false; }
    function naming(g, r) { g.seats = r.seats; g.lead = r.host; g.hues = r.seats.map(s => s.hue); g.real = r.seats.map(s => esc(s.name)); g.names = g.real.map((n, i) => i === me ? W.say('you') : n); }
    function people(r) {      // who left for good is said once. A lost connection is only a sign on the plate (turnRow), which goes when they are back
      const g = G(), { seats: old, lead } = g; naming(g, r); r.seats.forEach((s, i) => { const o = old[i]; if (!o?.who || i === me) return; if (!s.who) say(W.say(s.removed ? 'net.out' : 'net.bot', { who: g.names[i] }), 3200); });
      if (st.near && lead !== undefined && lead !== r.host) { say(r.host === client.state.me ? W.say('near.lead.me') : W.say('near.lead', { who: esc(r.people.find(p => p.id === r.host)?.name) }), 3600); g.tapped = true; }      // the host has gone, the next one leads. tapped: said even while I place my first village
    }
    function seen(view) {      // the game after a move of anybody, as far as I may see it
      const over = G()?.online && !!G().s.over, on = over && !view.over && !!view.won, fresh = !G()?.online || over && !view.over && !on;      // on: the others play on after a win
      if (fresh) { out('game'); st.kept = G(); st.game = table({ online: true, out: [], cells: view.map.cells, ports: view.map.ports, mark: isle(view.map) }); st.inside = true; pictures(); }
      const g = G(), before = g.s, was = before?.phase; if (fresh && view.phase === 'start' && !view.map.houses.length) g.spent = 0; else lasts(g); me = view.me; g.people = [me]; if (g.raw !== view.map) { g.raw = OstojaMap.fresh(view.map); g.land = isle(view.map) === g.mark ? { ...view.map, cells: g.cells, ports: g.ports } : view.map; }      // after a lost connection the same fields come again: the picture stays where it is
      g.s = { ...view, map: g.land }; naming(g, client.state.room); { const { n, took } = client.state; if (took) g.took = { rows: OstojaRoom.took.read(took, g.s.players), at: [0, 0], from: null }; if (fresh ? view.map.houses.length : st.lost && n !== g.n) g.part = true; g.n = n; } if (on) { st.screen = 'game'; st.sheet = null; g.rung = false; } else if (over && !fresh) { st.lost = false; if (!g.s.over.open) Stats.save(); return; } if (fresh || st.lost) { st.lost = false; ended(); } else told(before);
      const p = g.s.phase, want = p === 'start' ? (g.s.start.from ? 'droga' : 'wies') : p === 'thief' ? 'zlodziej' : null, old = g.mode; if (old && (g.turn !== me || !(['start', 'thief'].includes(p) || R.acting(g.s)) || was === 'start' && p !== 'start' || (want ? old.kind !== want : old.kind === 'zlodziej'))) { g.mode = null; }      // windows and lit places that no longer fit
      if (st.sheet === 'victim' && !g.mode?.at || st.sheet === 'market' && !(p === 'market' && g.s.pending.includes(me)) || st.sheet === 'discard' && !(p === 'discard' && g.s.pending.includes(me)) || st.sheet === 'trade' && g.s.over) st.sheet = null; if (st.sheet === 'offer' && !asked()) { lower(); if (g.s.over) st.sheet = null; else refuse(W.say('offer.gone')); }      // the stall stays open when a turn is over: it says itself that the dice come first
      run();
    }
    function wanted() {      // online: what the game wants from me now. A window in which I am busy stays; what waits comes when it closes
      const g = G(); if (st.screen !== 'game' || g.out.length || g.s.over || roomPaused(g)) return;      // nothing opens over another screen: coming back asks again
      const pass = hopeless([me]);
      if (pass && g.passed !== pass.offer) {      // tried once: when it did not get through, the window comes as always. The no takes as long as a person would think: one that comes at once would tell that I have not the goods
        if (g.mulled?.id !== pass.offer) g.mulled = { id: pass.offer, at: Date.now() + OstojaRoom.muse({ id: pass.offer }, me, true) }; const left = g.mulled.at - Date.now(); if (left <= 0) { g.passed = pass.offer; return act(pass); }
        clearTimeout(g.timer); g.timer = setTimeout(() => G() === g && run(), left); g.timer.unref?.();
      }
      if (g.s.phase === 'discard' && g.s.pending.includes(me)) return prompt();
      if (asked()) rise(); else if (g.s.phase === 'market' ? idle() && g.s.pending.includes(me) : g.turn === me) prompt();
      const answer = g.turn !== me && g.s.offers.find(o => o.from === me && Object.values(o.answers).some(a => a !== 'nie'));      // somebody on turn waits for me
      if (answer && !st.sheet && g.opened !== answer.id) { g.opened = answer.id; st.trade = undefined; st.sheet = 'trade'; }
    }
    const called_ = () => /[\p{L}\p{N}]/u.test(st.name) ? st.name : W.say('player');      // the server keeps letters and digits only: a name without any gets a word here
    function open() {      // a new room with what was chosen on the screen before
      const s = st.set, c = into(); if (st.opening) return; st.opening = true;
      const steps = async () => { await going; if (!st.opening) return { ok: false, why: 'left' }; let r = await c.host(called_()); if (r.ok && st.hue) await c.hue(st.hue); if (r.ok) r = await c.set(chosen(s)); return r; };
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
      const g = G(); if (!g) return; wakePort(); if (g.lesson) { if (!hurry()) Lesson.tap(x, y, 40 * u / px); return draw(); } const read = dismiss(); if (read) run(); if ((read || hurry()) && !g.mode) return draw(); if (g.no) g.no = ''; if (['build', 'harvest', 'player'].includes(st.sheet)) { st.sheet = null; if (!g.mode) { run(); return draw(); } }
      const twice = Date.now() - last < 320; last = Date.now();
      const close = (list, r, far) => { let win = null, low = r / px; for (const p of list) { const d = far(p); if (d < low) { low = d; win = p; } } return win; };
      const cell = g.map.cells.find(c => { const dx = Math.abs(x - c.q / 2 - .5), dy = Math.abs(y - c.r * .54 - .36); return dx < .5 && dy < .36 - dx * .36; });
      if (g.mode) {      // another place: the piece moves there. A harbour shows its trade also now, and what was chosen stays; a free place comes first only where the finger is really on it
        const { kind, places } = g.mode, field = ['zlodziej', 'dozynki'].includes(kind), far = kind === 'droga' ? e => toRoad(e, x, y) : p => Math.hypot(p.x - x, p.y - y), p = close(places, field ? px * .42 : 30 * u, far), on = field ? px * .28 : (px < 58 ? 8 : px < 74 ? 11 : 14) * u, h = !(p && far(p) * px < on) && harbourAt(g.map, x, y, px, cell), had = g.port;
        g.port = null; if (h) { last = 0; g.port = h; return draw(); } if (!p) { if (!had) refuse(Extras.place(kind, x, y)); return draw(); }
        g.mode.at = p; if (!st.play.confirm && !g.opening) return put(), draw(); return draw();      // a tap beside changes nothing
      }
      const had = g.port, h = harbourAt(g.map, x, y, px, cell); g.port = null; if (h) { last = 0; g.port = h; return draw(); }
      if (!had && !twice) { const c = cell; if (c) say(c.t === 'pust' ? W.say('land.none') : W.say('land.gives', { land: W.say(`land.${c.t}`), good: NAMES[c.t], n: c.n })); if (c && Fields?.mine(c)) { const at = last; setTimeout(() => { if (last === at && G() === g && st.screen === 'game' && !root.document?.hidden && !st.sheet && !g.mode && !g.port && !g.veil && !g.air && !g.rolling && !unread() && !V?.held?.() && !off.signal.aborted) safely(() => { Fields.open(c); draw(); }); }, 340); } }      // one of my fields: what it gave me so far (fieldinfo.js), once it is sure that no second tap or drag follows
      draw();
    }
    const lord = p => G().names.findIndex((_, t) => M.harbours(G().map, t).includes(p));      // whose harbour it is, -1: nobody's yet; then its two corners are ringed
    const portAt = p => { const s = OstojaMap.STEP[p.e]; return { x: p.q / 2 + .5 + s[0] * .40, y: p.r * .54 + .36 + s[1] * (s[1] < 0 ? .56 : .50) - .05 }; };
    function harbourAt(map, x, y, px, cell) {
      const B = root.OstojaBoard, radius = Math.min(28 * u / px, cell ? .23 : .45), pad = Math.min(17 * u / px, .16);
      const distance = p => Math.hypot(p.x - x, p.y - y);
      let nearest = null, best = Infinity;
      for (const p of map.ports) {
        const marker = st.look.ports === 'zawsze' ? distance(seaAt(p)) : Infinity;
        let score = Math.min(distance(portAt(p)), marker);
        if (!cell && B?.dockBox) {      // water has room for a forgiving target without hiding land or building sites
          const own = B.holder(map, p), dock = B.dock(p, own?.team, own?.kind === 'miasto');
          const bounds = B.dockBox(dock, V?.tall?.(dock.y) ?? 1);
          if (bounds) {
            const [left, top, right, bottom] = bounds;
            if (x >= left - pad && x <= right + pad && y >= top - pad && y <= bottom + pad) {
              score = Math.min(score, radius * (.6 + .39 * Math.min(1, distance(dock))));
            }
          }
        }
        if (score < Math.min(best, radius)) { nearest = p; best = score; }
      }
      return nearest;
    }
    let portIdle = null;
    const PORT_IDLE = 5000, PORT_FADE = 240;
    function clearPortTimer() {
      clearTimeout(portIdle?.timer);
      portIdle = null;
    }
    function syncPort(active) {
      const g = G(), port = active && st.look.ports === 'dotyk' && g?.port;
      if (portIdle && (portIdle.game !== g || portIdle.port !== port)) {
        if ((!active || portIdle.game !== g) && portIdle.game.port === portIdle.port) portIdle.game.port = null;
        clearPortTimer();
      }
      if (port && !portIdle) {
        portIdle = { game: g, port, fading: false };
        wakePort();
      }
    }
    function wakePort() {
      const idle = portIdle;
      if (!idle || G() !== idle.game || idle.game.port !== idle.port || st.look.ports !== 'dotyk' || st.screen !== 'game') return;
      clearTimeout(idle.timer);
      const closing = idle.fading;
      idle.fading = false;
      const current = () => portIdle === idle && G() === idle.game && idle.game.port === idle.port && st.look.ports === 'dotyk' && st.screen === 'game' && !off.signal.aborted;
      const hide = () => {
        if (!current()) return;
        idle.game.port = null;
        clearPortTimer();
        safely(draw);
      };
      idle.timer = setTimeout(() => {
        if (!current()) return;
        if (V?.held?.() || finger) return wakePort();
        if (quiet()) return hide();
        idle.fading = true;
        idle.timer = setTimeout(hide, PORT_FADE); idle.timer.unref?.();
        safely(draw);
      }, PORT_IDLE); idle.timer.unref?.();
      if (closing) safely(draw);
    }
    function signs() {
      const g = G(), out = [], near = (p, html, c = '') => `<div class="sign ${c}" style="${V.pos(p.x, p.y)}">${html}</div>`, laid = (e, k) => { const a = V.along?.(e); if (a) return [`left:${a.x.toFixed(2)}px;top:${a.y.toFixed(2)}px;--a:${a.angle.toFixed(1)}deg`, a.length * k]; const [[ax, ay], [bx, by]] = ends(e); return [`${V.pos(e.x, e.y)};--a:${Math.atan2(by - ay, bx - ax)}rad`, Math.hypot(bx - ax, by - ay) * V.W * k]; }, bar = p => { const [at, w] = laid(p, .88); return `<i class="way" style="${at};--c:${TEAM[me]};width:${w}px;height:max(${V.W * .045}px,calc(4px*var(--s)))"></i>`; }, lane = q => { const [at, w] = laid(q, .84); return `<i class="hole lane" style="${at};--len:${w}px"><i></i></i>`; };
      if (st.look.ports === 'zawsze') {
        if (g.port && lord(g.port) < 0) for (const i of M.ENDS[g.port.e]) {
          const [x, y] = M.at(g.port, i);
          out.push(`<i class="hole still${g.mode ? ' here' : ''}" style="${V.pos(x, y)}"><i></i></i>`);
        }
        for (const p of g.map.ports) out.push(near(seaAt(p), `${p.good ? pic(`g-${p.good}`) : ''}<b>${p.rate}:1</b>`, 'port sea'));
      }
      for (const c of g.map.cells) if (c.n) out.push(`<b class="num${[6, 8].includes(c.n) ? ' hot' : ''}" style="${V.pos(c.q / 2 + .5, c.r * .54 + .36)}">${c.n}</b>`);
      const man = (pic, x, y, c = '', team) => `<div class="man ${c}" style="${V.pos(x, y)};width:${V.W * .115}px${team === undefined ? '' : `;--c:${TEAM[team]}`}"><img src="ui/${pic}.webp" alt=""></div>`, th = g.s.thief === null ? null : middle(cellAt(g.s.thief)); if (th) out.push(man('zlodziej', th.x - .2, th.y + .16)); for (const k of g.s.knights) { const c = g.g.corners.get(k.place); out.push(man('rycerz', c.x + .19, c.y + .13, 'own', k.team)); }
      const around = (kind, p) => { if (kind === 'droga' || kind === 'wies') return [p.x, p.y]; const quay = g.map.ports.some(o => M.ENDS[o.e].some(i => { const [x, y] = M.at(o, i); return Math.hypot(x - p.x, y - p.y) < .05; })), [x, y] = OstojaBoard.stand(g.map.cells, { at: [p.x, p.y] }); return quay ? [p.x, p.y] : [x, y + .02]; };      // a house by the sea stands a little inland: its circle goes with it
      const ghost = (kind, p) => { if (kind === 'droga') return bar(p); if (kind === 'rycerz' || kind === 'zaciag') return man('rycerz', p.x + .17, p.y + .12, 'own', me); const quay = g.map.ports.find(o => M.ENDS[o.e].some(i => { const [x, y] = M.at(o, i); return Math.hypot(x - p.x, y - p.y) < .05; })); if (quay) {      // the harbour with its roofs, exactly as it will be painted
          const town = kind === 'miasto', d = OstojaBoard.dock(quay, hue(me), town), i = drawn_(d.name), v = V.tall?.(d.y) ?? 1, w = i.width / 320 * d.s;
          return `<i class="ghost quay" style="${V.pos(d.x, d.y)};--v:${v};width:${w * V.W}px;--at:translate(${(d.flip ? d.ax : -d.ax) * 100}%,${-d.ay * 100}%) scaleX(${d.flip ? -1 : 1})"><img src="${image(d.name)}" alt=""></i>`;
        }
        const h = OstojaBoard.home(g.map.cells, { kind, v: 0, at: [p.x, p.y] }), n = `${h.name}-${hue(me)}`; return `<img class="ghost at" src="${image(n)}" alt="" style="${V.pos(h.x, h.y)};width:${drawn_(n).width * V.W / 320}px;--at:translate(${-h.ax * 100}%,${-h.ay * 100}%)">`; };
      if (g.mode?.kind === 'zlodziej' || g.mode?.kind === 'dozynki') { const { at: p, places } = g.mode; for (const q of places) out.push(`<i class="hexa${q === p ? ' on' : ''}" style="${V.pos(q.x, q.y)};width:${V.W}px;height:${V.W * .72}px"></i>`); }
      else if (g.mode) { const { kind, at: p, places } = g.mode; if (st.play.spots || g.lesson) for (const q of places) if (q !== p) out.push(kind === 'droga' ? lane(q) : `<i class="hole ${kind === 'zaciag' ? 'rycerz' : kind}" style="${V.pos(...around(kind === 'zaciag' ? 'rycerz' : kind, q))}"><i></i></i>`); if (p) out.push(ghost(kind, p)); }      // a road: a long shape lying along it; a house: a circle; all stay while one is chosen; switched off (settings) only the chosen place shows
      if (g.lesson) out.push(Lesson.signs(V)); V.signs(out.join(''));
    }

    // ---- game screen: the island gets the room; nobody's points are shown before the end
    const PIC = () => ({ droga: '<i class="nar p-o-droga"></i>', wies: `<img src="${image(`wies1-${hue(me)}`)}" alt="">`, miasto: `<i class="nar p-miasto-${T[me]}"></i>`, rycerz: '<img src="ui/rycerz.webp" alt="">' });
    // The top card shows the count, with one rear card on leather or up to three on the board.
    const cardEdges = (picture, n) => {
      const under = Math.min(st.look.leather ? 1 : 3, Math.max(0, n - 1));
      return Array.from({ length: under }, (_, i) => `<i class="peek p-${picture}" style="--d:${under - i}"></i>`).join('');
    };
    const stack = (k, n) => `<div class="stack${n ? '' : ' zero'}" data-good="${k}" role="img" aria-label="${NAMES[k]}: ${n}">${cardEdges(`k-lipa-${k}`, n)}${card(k, n)}</div>`;
    // The one bar at the bottom: building costs, trade, my points, end of turn, and the gear at the right end.
    // Grey is only what does nothing at this moment: ending a turn that is not mine or not yet begun, trading while nobody may; what things cost, my cards and the menu can always be looked at. A market day still open for me lights the trade button.
    function dock(mine, act, leather) {
      const no = G().air || G().veil ? 'off' : '', day = swapping(), lit = k => Hints.now() === k ? ' lit' : '', stay = !act || G().s.phase !== 'main', gear = sq(G().lesson ? 'sheet:settings' : 'sheet:pause', 'zebatka', W.say('game.menu'), 'gear'), pending = G().veil ? 0 : Trade.waiting() + Trade.asked().length, dot = pending ? '<span class="trade-dot" aria-hidden="true"></span>' : '';
      return `<div class="dock x-2${mine ? '' : ' wait'}${leather ? ' leather-dock' : ''}">${sq('sheet:build', 'mlotek', W.say('game.build'), `ham${lit('build')}`)}${B('kw', 'sheet:trade', `${ic('handel')}${dot}`, day ? 'lit' : canTrade() ? (mine ? '' : 'live') + lit('trade') : 'off', W.say(pending ? 'game.trade.pending' : 'game.trade'))}${sq('sheet:points', 'points-star', W.say('points'))}${B('on', 'end', `<span>${W.say('game.end.two')}</span>${pic('koniec')}`, `endt${stay ? ' off' : ''}${lit('end')}`, W.say('game.end'))}${gear}</div>`;
    }
    // A spectator's fixed hand follows the turn. Player popups are independent of it.
    const watchingHand = () => {
      const g = G();
      return !hot() && !g.veil && R.watching(g.s, me) && !R.removed(g.s, g.turn) && g.s.hands[g.turn] ? g.turn : null;
    };
    const watchNote = g => g.aware ? '' : `<div class="watch"><p>${W.say('watch', { n: g.s.won.find(w => w.player === me).place })}<br>${W.say('watch.now')}</p>${sq('unwatch', 'krzyzyk', W.say('close'))}</div>`;
    function screenGame() {
      const g = G(), mine = g.turn === me && !g.veil, act = canAct(), mode = g.mode, list = base() === 'build', thief = mode?.kind === 'zlodziej', tale = ['dozynki', 'zaciag'].includes(mode?.kind), aiming = mode && (!thief || mode.at), rollNow = mine && g.s.phase === 'roll' && !g.rolling && !roomPaused(g);
      if (g.s.over) return `${g.say ? `<div class="say"><p>${g.say}</p></div>` : ''}${Extras.after()}`;      // the island after the end
      const task = !mode ? '' : mode.at ? W.say(thief ? 'here.thief' : tale ? 'here.tale' : 'here.build') : thief ? W.say('task.thief') : tale ? W.say(`task.${mode.kind}`) : mode.kind === 'droga' && g.s.free && !g.opening ? W.say('task.roads', { n: 3 - g.s.free }) : !g.opening ? '' : mode.kind === 'droga' ? W.say('task.road') : W.say(g.opening === 1 ? 'task.first' : 'task.second');
      const due = ['discard', 'market'].includes(g.s.phase) && !g.s.pending.includes(me) ? W.say(g.s.phase === 'market' ? 'wait.market' : 'wait', { who: g.s.pending.map(p => g.names[p]).join(', ') }) : gone_(g.seats?.[g.turn]) && g.turn !== me ? W.say('wait', { who: g.names[g.turn] }) : '', day = swapping() && st.sheet !== 'market' ? W.say('market.back') : '', line = g.no || (g.tapped && g.say) || (roomPaused(g) ? W.say('room.play.wait') : '') || (g.slow ? sent() : '') || (g.opening || mode?.kind === 'droga' && g.s.free > 0) && task || g.say || task || (g.rolling ? '' : due) || (g.s.even && !g.veil && !g.opening && !R.watching(g.s, me) && R.points(g.s, me) >= g.target ? W.say('even.mine') : '');
      const whole = t => t.replace(/ × /g, '\u00a0×\u00a0'), say = g.lesson ? Lesson.plate(false) : `<div data-a="sheet:moves" role="button" class="say${mode ? ' aim' : ''}">${line ? `<p>${whole(line)}</p>` : ''}${due && line !== due && !g.opening ? `<p>${due}</p>` : ''}${day ? `<p>${day}</p>${Extras.left()}` : ''}${message() || shownNotice ? '' : Extras.feed(g.feed)}</div>${message() || list ? '' : Hints.show()}`;      // who the game waits for is said as long as it waits
      const piece = k => { const free_ = k === 'droga' && g.s.free > 0, can = free_ || M.canPay(my(), R.cost(g.s)[k]), ready = act && can && free(me, k).length; return btn(`${ready ? 'aim' : 'cant'}:${k}`, `${PIC()[k]}<p>${W.say(`thing.${k}`)}</p>${free_ ? `<span class="cost">${W.say('free')}</span>` : cost(R.cost(g.s)[k], my())}${ic('wprawo')}`, `li${mode?.kind === k ? ' on' : ''}${ready ? '' : ' poor'}${can ? '' : ' short'}`); };      // poor: not to be tapped now; short: cannot be paid
      const look = k => `<div class="li poor look">${PIC()[k]}<p>${W.say(`thing.${k}`)}</p>${cost(R.cost(g.s)[k], g.veil ? null : my())}</div>`;      // whenever I cannot build: the same list, only to read what things cost
      if (list) return `${say}<div class="scroll pn-zwoj"><div class="hd2"><h5>${W.say(act ? 'build.what' : 'prices')}</h5>${peg('close', 'krzyzyk', W.say('close'))}</div>${['droga', 'wies', 'miasto', ...R.on(g.s, 'knights') ? ['rycerz'] : []].map(act ? piece : look).join('')}${Tales.buyItem(act)}</div>`;
      const info = g.port ? `<div class="portinfo pn-maly${aiming ? ' low' : ''}${portIdle?.fading ? ' port-fade' : ''}">${g.port.good ? pic(`g-${g.port.good}`) : ic('kotwica')}<p><b>${W.say('port.info', { n: g.port.rate, good: g.port.good ? NAMES[g.port.good] : W.say('port.any') })}</b>${lord(g.port) === me ? W.say('port.mine') : lord(g.port) < 0 ? W.say('port.free') : W.say('port.taken', { who: g.names[lord(g.port)] })}</p></div>` : '';
      if (aiming) return `${say}${info}<div class="chosen${mode.at ? ' yes' : ''}">${thief ? '' : B('on', g.opening || mode.at || tale ? 'none' : 'sheet:build', tale ? W.say(`card.${mode.kind}`) : PIC()[mode.kind] + W.say(`thing.${mode.kind}`))}${mode.at ? B('off', 'put', `${ic('k-zgoda')}${W.say(thief ? 'go.thief' : tale ? 'play' : 'go.build')}`) : ''}${g.opening || thief ? '' : sq('stop', 'krzyzyk', W.say('stop'))}${g.opening || thief ? sq('sheet:pause', 'zebatka', W.say('game.menu'), 'gear') : ''}</div>`;
      const watched = watchingHand(), spectator = !g.veil && R.watching(g.s, me), leather = st.look.leather && (!spectator || watched !== null);
      const hand = spectator ? watchNote(g) + (watched === null ? '' : M.GOODS.map(k => stack(k, g.hands[watched][k])).join('') + Tales.slot(watched)) : g.veil ? [...M.GOODS, ...g.s.tales ? ['karta'] : []].map(() => '<div class="stack veiled"><i class="kd"><i class="pc p-kb-lipa"></i></i></div>').join('') : M.GOODS.map(k => stack(k, Math.max(0, my()[k] - (g.held?.[k] || 0)))).join('') + Tales.slot();
      
      const beside = st.sheet === 'player' && watchingHand() !== null;
      return `${beside ? '' : say + info + btn('roll', g.dice.map(d => rollNow ? root.OstojaDice?.face?.('plain', d) ?? pic(`kosc${d}`) : `<i class="board-die" style="--face:${(d - 1) * 20}%"></i>`).join('') + (rollNow ? `<span>${W.say('game.roll')}</span>` : ''), `dice${rollNow ? ' now' : ''}`, W.say('game.roll'))}<div class="hand${watched === null ? '' : ' watchhand'}${leather ? ' leather-hand' : ''}">${hand}</div>${dock(mine, act, leather)}`;
    }
    const goods = (side, sub, none = () => false) => `<div class="gds">${M.GOODS.map(k => btn(`${side}:${k}`, `${card(k, my()[k])}${sub ? `<small>${sub(k)}</small>` : ''}`, `gd${st.trade[side] === k ? ' on' : ''}${none(k) ? ' none' : ''}`, NAMES[k])).join('')}</div>`;
    const win = (title, html, x = true) => `<section class="pn win pn-okno"><div class="hd2"><h4>${title}</h4>${x ? sq('close', 'krzyzyk', W.say('close')) : ''}</div>${html}</section>`, stand = html => `<section class="pn stall"><i class="tbg"></i>${html}</section>${sq('close', 'krzyzyk', W.say('close'), 'shut')}`;      // the market stall: the painted counter with the bar the signs hang on (trade.js)
    const chair = (hue, name, html) => `<section class="pn win seats pn-okno"><div class="hd2"><div class="whose">${hue === undefined ? '' : cot(hue)}<h4>${name}</h4></div>${sq('close', 'krzyzyk', W.say('close'))}</div>${html}</section>`;      // who sits on a seat, and what else could
    // The six colours as six houses; held: { colour: whose }, they cannot be taken.
    const hues = (now, held = {}) => `<div class="hues">${PLAIN.map(h => btn(held[h] ? 'none' : `dye:${h}`, `${cot(h)}<small class="nme">${held[h] ? esc(held[h]) : ''}</small>`, `hu${h === now ? ' on' : ''}${held[h] ? ' held' : ''}`, `${W.say(`hue.${h}`)}${held[h] ? `, ${esc(held[h])}` : ''}`, ` aria-pressed="${h === now}"`)).join('')}</div>`;
    const SHEETS = {
      news: () => `<section class="pn nws pn-okno"><div class="hd2"><h4>${W.say('news')}</h4>${sq(st.aback ? 'sheet:settings' : 'close', 'krzyzyk', W.say('close'))}</div>${root.OstojaScrolls.html(st.releases, st.lang)}</section>`,
      // Asked before anything else, in both languages at once; the phone's own is marked already (W was made with it).
      hello: () => !st.greeted ? `<section class="pn win pn-okno hello"><h4>${W.say('hello')}</h4>${seg('lang', st.lang, choices('lang', ['en', 'pl']).map(([v, l]) => [v, FLAGS[v] + l]), 'langs')}${B('1', 'greet', W.say('hello.go'))}</section>`      // first the language, asked in English with English chosen; then the name, in that language
        : `<section class="pn win pn-okno hello"><h4>${W.say('hello.who')}</h4><div class="ask_"><input class="nick" maxlength="16" value="${esc(st.nick)}" aria-label="${W.say('name')}" autocomplete="off" spellcheck="false"><small>${W.say('hello.name')}</small></div>${B('1', 'greet', W.say('hello.go'))}${btn('ungreet', W.say('back'), 'lskip')}</section>`,
      victim() { const g = G(); return win(W.say('victim'), R.victims(g.s, g.mode.at.id, me).map(t => B('on', `rob:${t}`, `${dom(t)}<span class="nme">${g.names[t]}</span><small>${things(R.count(g.s, t))}</small>`)).join('')); },
      pause: () => win(W.say('pause'), B('off', 'close', `${ic('k-wroc')}${W.say('game.back')}`) + `${B('on', 'go:rules', `${ic('k-zasady')}${W.say('rules')}`)}<div class="two mn">${B('on', 'sheet:stats', `${ic('k-statystyki')}${W.say('stats')}`)}${B('on', 'sheet:moves', `${ic('k-lista')}${W.say('moves.menu')}`)}</div>` + B('on', 'sheet:settings', `${ic('k-ustawienia')}${W.say('settings')}`) + (G()?.online ? B('on', 'sheet:quit', `${ic('k-wyjdz')}${W.say('quit.game')}`) : B('on', 'leave', `${ic('k-wyjdz')}${W.say('leave')}`) + `<p class="note kept">${W.say(G()?.lost ? 'kept.no' : 'kept')}</p>` + (G()?.s.won ? '' : B('on', 'sheet:giveup', `${ic('k-poddaj')}${W.say('lose')}`))) + (G()?.s.won && (!G().online || client.state.host) ? B('on', 'sheet:halt', `${ic('k-koniec')}${W.say('on.stop')}`) : '')),
      finer: () => win(W.say('finer'), `<p class="note">${W.say('finer.note')}</p><div class="two">${B('on', 'close', W.say('finer.no'))}${B('off', 'finer', W.say('finer.yes'))}</div>`),
      giveup: () => win(W.say('lose.ask'), `<p class="note">${W.say('lose.note')}</p><div class="two">${B('on', 'sheet:pause', `${ic('k-nie')}${W.say('no')}`)}${B('off', 'lose', `${ic('k-poddaj')}${W.say('lose.go')}`)}</div>`),
      halt: () => win(W.say('on.stop.ask'), `<p class="note">${W.say('on.stop.note')}</p><div class="two">${B('on', 'sheet:pause', `${ic('k-nie')}${W.say('no')}`)}${B('off', 'halt', `${ic('k-koniec')}${W.say('on.end')}`)}</div>`),
      settings,
      // the games that wait, the last played first, and the room this phone is still in; on the way to a new game only when there is no place for one more
      unsave: () => win(W.say('unsave.ask'), `<p class="note">${W.say('unsave.note')}</p><div class="two">${B('on', 'close', `${ic('k-nie')}${W.say('no')}`)}${B('off', 'unsaved', `${ic('k-kosz')}${W.say('unsave')}`)}</div>`, false),
      // my colour: alone, or (several on one phone) together with the name; in a room what other people have stays in sight, but closed
      hue() {
        const far = st.inside, i = far && !st.botHue ? client.state.seat : st.pick, l = far ? client.state.room?.seats ?? [] : st.set.seats;
        const seat = l[i];
        if (st.botHue && (seat?.bot === undefined || far && !client.state.host)) return win(W.say('hue.bot'), `<p class="note">${W.say('seat.gone')}</p>`);
        const held = far ? l.flatMap((s, k) => s.who && k !== i ? [[s.hue, s.name]] : [])
          : st.botHue ? l.flatMap((s, k) => here(s) ? [[st.set.hues[k], s.name || (s.me && st.name) || W.say('player.n', { n: k + 1 })]] : []) : [];
        return win(W.say(st.botHue ? 'hue.bot' : far || seat?.me ? 'hue' : 'hue.who'), hues(far ? seat?.hue : st.set.hues[i], Object.fromEntries(held)));
      },
      qr: () => `<div class="qrall" data-a="close" role="button" aria-label="${W.say('close')}">${qr(client.state.code)}<b>${esc(client.state.code)}</b><p>${W.say('qr.close')}</p></div>`,
      scan: () => win(W.say('scan'), `${['denied', 'none'].includes(st.cam) ? '' : '<div class="cam"></div>'}<p class="note" role="status">${W.say(`scan.${st.cam || 'wait'}`)}</p>${B('on', 'close', `${ic('k-zmien')}${W.say('scan.type')}`)}`),
      quit() {
        const game = G()?.online && st.screen === 'game', r = client?.state.room;
        const next = client?.state.host && r?.people.find(p => p.id !== client.state.me && p.here);
        const note = game ? next ? W.say('near.quit', { who: esc(next.name) }) : W.say(st.near && client?.state.host ? 'near.quit.alone' : 'quit.note')
          : client?.state.host && r?.people.length > 1 ? next ? W.say('near.quit.room', { who: esc(next.name) }) : W.say('quit.note.host') : '';
        return win(W.say(game ? 'quit.ask' : 'quit.ask.room'), `${note ? `<p class="note">${note}</p>` : ''}<div class="two">${B('on', game ? 'sheet:pause' : 'close', `${ic('k-nie')}${W.say('no')}`)}${B('off', 'quit', `${ic('k-wyjdz')}${W.say('quit.go')}`)}</div>`, false);
      },
      name: () => win(W.say(st.seatName ? 'setup.mine' : 'name'), `<input class="nick" maxlength="16" value="${esc(st.nick)}" aria-label="${W.say('name')}" autocomplete="off" spellcheck="false">${st.seatName == null ? '' : hues(st.set.hues[st.seatName])}${st.after !== 'toset' && st.seatName == null ? B('off', 'named', `${ic('k-dalej')}${W.say('next')}`) : `${begun() && st.seatName == null ? `<p class="note">${W.say('name.later')}</p>` : ''}${B('off', 'named', `${ic('k-zgoda')}${W.say('ok')}`)}`}`),
      seat() {      // a bot by its seat, a person by who they are: whoever sits there by now is not meant
        const r = client?.state.room, nme = s => `<span class="nme${wide(esc(s.name))}">${esc(s.name)}</span>`;
        if (st.guest) { const p = r?.people.find(x => x.id === st.guest), s = r?.seats.find(x => x.who === st.guest); return !p ? win(W.say('seat'), `<p class="note">${W.say('seat.left')}</p>`) : chair(s?.hue, nme(p), `${flip('ban', st.ban, W.say('door.ban'))}${B('off', `oust:${p.id}`, `${ic('k-usun')}${W.say('seat.out')}`)}`); }
        const s = r?.seats[st.pick]; return s?.bot === undefined ? win(W.say('seat'), `<p class="note">${W.say(s?.who ? 'why.taken' : 'seat.gone')}</p>`) : chair(s.hue ?? st.pick, nme(s), `${B('on', `hues:${st.pick}`, W.say('hue.bot'))}${levels(`seat:${st.pick}`, s.bot)}${B('off', `free:${st.pick}`, `${ic('k-usun')}${W.say('seat.nobot')}`)}`);
      },
      level() {      // a game on this phone: who takes a free place (st.adding), or who sits on a seat and what else could; a person here has a name and a colour
        const i = st.pick, p = st.set.seats[i]; if (st.adding != null) return chair(undefined, W.say('setup.more'), levels('seat:new', null, 'level.open.line')); if (!p || p.me) return '';
        return chair(st.set.hues[i], here(p) ? person(p, i, true) : bot(i), `${here(p) ? B('on', `nameseat:${i}`, `${ic('pedzel')}<span>${W.say('setup.mine')}</span>`) : B('on', `hues:${i}`, W.say('hue.bot'))}${levels(`seat:${i}`, p.open ? 'open' : p.bot, 'level.open.line')}${B('off', `unseat:${i}`, `${ic('k-usun')}${W.say(here(p) ? 'setup.less' : 'seat.nobot')}`)}`);
      },
      // Somebody asks to come in. With nine at the table a seat has to be freed first, and the host chooses whose (st.freeing: that list), bots too
      door() {
        const k = atDoor(), { room: r, me: id } = client.state, all = r.door.filter(x => !st.told?.includes(x.id)), full = taken(r) >= MOST, shut = st.ban || full;
        if (full && st.freeing) return win(W.say('door.whose'), `<div class="outs">${r.seats.map((s, i) => s.who === id ? '' : B('on', `vacate:${s.who ? `p${s.who}` : `b${i}`}`, `<span class="wh">${s.who ? cot(s.hue) : lvl(s.bot, true, s.hue)}</span><span class="nme">${esc(s.name)}</span>`)).join('')}</div>${B('on', 'unfree', `${ic('k-wroc')}${W.say('back')}`)}`, false);
        return win(W.say('door'), `<div class="who1 knock"><b class="nme">${esc(k.name)}</b><span>${W.say('door.ask')}</span></div>${full ? `<p class="note">${W.say('door.full')}</p>${B('on', 'freeing', `${ic('k-usun')}${W.say('seat.free')}`)}` : ''}${flip('ban', st.ban, W.say('door.ban'))}<div class="two">${B('on', `shutout:${k.id}`, `${ic('k-nie')}${W.say('door.no')}`)}${B('off', shut ? 'none' : `letin:${k.id}`, `${ic('k-zgoda')}${W.say('door.yes')}`, shut ? 'off' : '')}</div>${all.length > 1 ? `<p class="note">${W.say('door.more', { n: all.length - 1 })}</p>` : ''}`, false);
      },
      fault: () => win(W.say('fault'), `<p class="note">${textOf(st.fault)}</p>${B('off', 'close', `${ic('k-zgoda')}${W.say('ok')}`)}`, false),
      // several people on one phone (cards-dice page, 7B): the doors of the house stay shut until the right one has the phone
      cover: () => `<div class="cover doors"><i class="leaf l"></i><i class="leaf r"></i>${sq('sheet:pause', 'zebatka', W.say('game.menu'), 'gear')}<div class="sign">${doorSign(G().cover)}</div>${B('1', 'openhand', `${ic('k-klucz')}${W.say('cover.open')}`, 'open')}</div>`,
    };
    const doorSign = p => `<small>${W.say('cover.give')}</small>${dom(p)}<div class="rib${wide(G().names[p])}">${pic(`t-wstega-${T[p]}`)}<span><b class="nme">${G().names[p]}</b></span></div>`;
    // Keep the current tab on screen until the next tab's painted trim is ready.
    const settingsArt = new Map(); let tabRequest = null;
    function warmSettings() {
      if (settingsArt.size || !root.Image?.prototype?.decode) return;
      for (const [tab] of SETTINGS_TABS) {
        const art = { ready: false };
        art.wait = Promise.all(['', '-okno', '-off', '-off-l', '-sw-on', '-sw-off'].map(tail => {
          const image = new root.Image(); image.src = `a/ust-${tab}${tail}.webp`;
          return image.decode().catch(() => {});
        })).then(() => { art.ready = true; });
        settingsArt.set(tab, art);
      }
    }
    function settingsTab(tab) {
      tabRequest = null;
      const art = settingsArt.get(tab);
      if (tab === st.tab || !art || art.ready || st.sheet !== 'settings') { st.tab = tab; return; }
      const request = tabRequest = {};
      art.wait.then(() => {
        if (tabRequest !== request || st.sheet !== 'settings' || off.signal.aborted) return;
        tabRequest = null; st.tab = tab; safely(draw);
      });
    }
    function settings() {
      warmSettings();
      const L = st.look, S = st.sound, P = st.play, blk = (l, html, more = '', note = '') => `<div class="blk">${more ? `<div class="hn"><span>${l}</span>${more}</div>` : `<span>${l}</span>`}${note && `<small class="sm">${note}</small>`}${html}</div>`, about = k => W.say(`${k}.note`), day = L.time === 'zmienna';
      return `<section class="pn stg pn-okno u-${st.tab}"><i class="plc"></i><div class="hd2"><h4>${W.say('settings')}</h4>${sq('close', 'krzyzyk', W.say('close'))}</div><div class="tabs">${SETTINGS_TABS.map(([v, l, i]) => btn(`set:tab=${v}`, `<u class="x-on"></u><u class="x-off"></u>${ic(i)}`, `tbk${st.tab === v ? ' on' : ''}`, W.say(`set.${l}`), ` aria-pressed="${st.tab === v}"`)).join('')}</div><div class="pg${st.tab === 'gra' ? ' full' : st.tab === 'wyglad' ? ' look' : ''}">${{
        dzwiek: () => flip('sound.all', S.all, W.say('set.sound')) + slide('sound.music', S.music, W.say('set.music')) + slide('sound.ui', S.ui, W.say('set.ui')) + slide('sound.fx', S.fx, W.say('set.fx')) + flip('sound.tick', S.tick, W.say('clock.tick')),
        wyglad: () => `<div class="prev"></div>${blk(W.say('mark'), seg('look.mark', L.mark, choices('mark', CHOICE['look.mark'])) + flip('look.steady', L.steady, W.say('steady')) + flip('look.fixedNumbers', L.fixedNumbers, W.say('fixedNumbers')))}${blk(W.say('line'), seg('look.line', L.line, choices('line', CHOICE['look.line'])))}${flip('look.leather', L.leather, W.say('leather'))}${blk(W.say('time'), seg('look.time', L.time, choices('time', CHOICE['look.time']), 'tight'), `<span class="${day ? '' : 'hidden'}">${step('set:look.speed', L.speed, choices('speed', CHOICE['look.speed']))}</span>`)}${blk(W.say('quality'), seg('look.quality', L.quality, choices('quality', CHOICE['look.quality'])), '', about('quality'))}`,
        kosci: () => `${OstojaDice.tiles(st.look.dice, undefined, id => W.say(`dice.${id}`))}${OstojaDice.LOOKS?.find(l => l.id === st.look.dice)?.clear ? `<p class="hvy" role="status">${ic('klepsydra')}<span>${W.say('dice.heavy')}</span></p>` : ''}`,
        gra: () => flip('play.confirm', P.confirm, W.say('set.confirm'), about('set.confirm')) + flip('play.turns', P.turns, W.say('set.turns')) + flip('play.spots', P.spots, W.say('set.spots'), about('set.spots')) + flip('play.wait', P.wait, W.say('set.wait'), about('set.wait')) + (P.wait ? '' : blk(W.say('set.notice'), seg('play.notice', P.notice, choices('listed', CHOICE['play.notice']), 'tight'))) + flip('play.visit', P.visit, W.say('set.visit'), about('set.visit')) + (!G() || solo(G()) ? flip('play.pauseBots', P.pauseBots, W.say('set.pauseBots'), about('set.pauseBots')) : '') + flip('play.pass', P.pass, W.say('set.pass'), about('set.pass')) + flip('play.hints', P.hints, W.say('hints')) + blk(W.say('listed'), seg('play.list', P.list, choices('listed', CHOICE['play.list']), 'tight'), '', about('listed')) + blk(W.say('pace'), G()?.online ? '' : seg('play.pace', P.pace, Object.keys(PACE).map(v => [v, W.say(`pace.${v}`)]), 'tight'), '', G()?.online ? W.say('pace.room', { pace: W.say(`pace.${tempo()}`) }) : about('pace')) + blk(W.say('ports'), seg('look.ports', L.ports, choices('ports', CHOICE['look.ports'])), '', about('ports')) + slide('look.text', L.text, W.say('text')),
        app: () => `${st.ota ? '<div class="ota-slot"></div>' : ''}${blk(W.say('lang'), seg('lang', st.lang, choices('lang', root.OstojaWords.LANGS)))}${blk(W.say('name'), `<div class="myn"><b class="nme">${esc(st.name) || '…'}</b>${B('on', 'myname', `${ic('k-zmien')}${W.say('name.change')}`)}</div>`)}${flip('send', st.send, W.say('set.send'))}${Report.entry()}<small class="ver">${W.say('version', { v: st.version })}</small>`,
      }[st.tab]()}</div></section>`;
    }

    // ---- screens around the game
    const head = (title, back) => `<div class="hd">${sq(back, 'wstecz', W.say('back.screen'))}<h4>${title}</h4></div>`, fr = (html, c = '') => `<div class="fr ${c}">${html}</div>`;
    function menu() {      // one button to play: to the games that wait, or straight to a new one where none does
      const back = saved(), bg = `bg-${st.art}`;
      return [bg, fr(`${sq(Stats.read() || Stats.last() ? 'sheet:mgear' : 'sheet:settings', 'zebatka', W.say('settings'), 'gear')}<h4 class="ttl">Ostoja</h4><div class="stk${back ? ' four' : ''}">${back ? B('1', seeking() ? 'none' : 'resume', seeking() ? W.say('net.wait') : `${ic('k-dom')}${W.say('menu.room')}`, seeking() ? 'off' : '') : ''}${B(back ? '2' : '1', games().length ? 'go:saves' : 'go:setup', `${ic('k-graj')}${W.say('menu.play')}`)}${B('2', 'go:online', `${ic('k-online')}${W.say('menu.online')}`)}${B('2', 'go:rules', `${ic('k-zasady')}${W.say('rules')}`)}</div>`, 'home')];
    }
    // My games: the last played first, with an icon for every seat and names for the people.
    function saves() {
      const l = games(), day = at => { const d = new Date(at), today = new Date(), ago = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5), time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; return ago === 0 ? W.say('day.today', { time }) : ago === 1 ? W.say('day.before', { time }) : W.say('day.other', { day: `${d.getDate()} ${W.say(`month.${d.getMonth() + 1}`)}`, time }); };
      const card = ({ key, d }) => {
        const remove = sq(`unsave:${key}`, 'k-kosz', W.say('unsave'));
        const resume = B('off', `load:${key}`, `${ic('k-graj')}${W.say('saves.go')}`);
        if (!d) return `<div class="game"><div class="game-head"><h5>${W.say('pause')}</h5>${remove}</div>${resume}</div>`;
        const humans = d.names.filter((_, i) => d.people.includes(i));
        const names = humans.length === 1 ? W.say('you') : W.say('saves.people', { names: humans.slice(0, -1).join(', '), last: humans.at(-1) });
        const island = W.say('saves.island', { size: W.say(`size.${d.setup.size}`) });
        const round = d.s.over ? W.say('on.ask') : d.s.phase === 'start' ? W.say('round.0') : W.say('round.n', { n: d.s.round - 1 });
        const facts = [round, W.say('saves.players', { n: d.s.players }), d.at ? day(d.at) : ''].filter(Boolean).join(' · ');
        const seats = d.names.map((_, i) => {
          const h = d.hues?.[i] ?? i;
          return `<span class="game-seat">${d.people.includes(i) ? cot(h) : lvl(d.levels[i], true, h)}</span>`;
        }).join('');
        return `<div class="game"><div class="game-head"><div><h5>${island}</h5><small class="game-meta">${facts}</small></div>${remove}</div><div class="game-seats" aria-hidden="true">${seats}</div><p class="game-people">${names}</p>${resume}</div>`;
      };
      const full = l.length >= Save.KEYS.length;
      return [`bg-${st.art} dim`, fr(`${head(W.say('saves'), 'go:menu')}<div class="pn pn-okno"><div class="roll games">${l.map(card).join('')}</div>${full ? `<p class="note">${W.say('saves.full', { n: l.length })}</p>` : ''}</div>${B('1', full ? 'none' : 'go:setup', `${ic('k-nowa')}${W.say('menu.new')}`, `go${full ? ' off' : ''}`)}`, 'mygames')];
    }
    // A new game: only its rules, for a room and for this phone alike. Who plays is chosen on the next screen, the room (lobby). A tap on the name of a setting says what it means (costs.js, about).
    function setup() {
      const s = st.set, on = st.host, inside = on === 'set', n = inside ? Math.max(2, taken(client.state.room)) : 2, line = (key, html) => `<div class="ln"><p>${Costs.name(key)}</p>${html}</div>`, tick = key => `<div class="rw${s[key] ? ' on' : ''}"><span>${Costs.name(key)}</span>${btn(`set:set.${key}=${!s[key]}`, `<i class="tgl"><i class="x-kw"></i>${ic('ptaszek')}</i>`, 'tgb', Costs.label(key), ` aria-pressed="${!!s[key]}"`)}</div>`;
      const fact = { fields: OstojaMap.SIZES[s.size].fields }, go = st.opening ? ['none', W.say('setup.opening'), ' off'] : inside ? ['setroom', `${ic('k-zgoda')}${W.say('costs.done')}`, ''] : on ? ['host', `${ic('k-pokoj')}${W.say('setup.host')}`, ''] : ['toroom', `${ic('k-dalej')}${W.say('next')}`, ''];
      return [`bg-${st.art} dim`, fr(`${head(W.say(inside ? 'rules' : on ? 'setup.room' : 'menu.new'), inside ? 'go:lobby' : on ? 'go:online' : games().length ? 'go:saves' : 'go:menu')}<div class="pn pn-okno"><div class="roll"><div class="mapa"><canvas data-map></canvas>${peg('seed', 'kostka', W.say('setup.other'))}</div><div class="seg">${choices('size', SIZE).map(([v, l]) => OstojaRules.target(v, n) ? sw(`size:${v}`, l, s.size === v) : btn('none', `<u class="x-off"></u><span>${l}</span>`, 'b sw lt shut_', `${l}, ${W.say('size.eight')}`)).join('')}</div><p class="fact">${W.say('setup.fields', fact)}</p>${slide('set.more', s.more, W.say('goal'), -10, Costs.name('goal'))}<p class="goal-note">${W.say(inside ? 'setup.goal.room' : 'setup.goal.new', { n })}</p>${line('shape', step('set:set.shape', s.shape, choices('shape', SHAPE)))}${line('deal', step('set:set.deal', s.deal, choices('deal', ['losowy', 'rowny'])))}${line('numbers', step('set:set.numbers', s.numbers, choices('numbers', RULES.numbers)))}${line('trade', step('set:set.trade', s.trade, choices('trade', ['tura', 'wszyscy'])))}${line('clock', step('set:set.clock', s.clock ?? 0, OstojaRules.CLOCKS.map(n => [String(n), W.say(n ? 'clock.n' : 'clock.0', { n })])))}${on ? line('pace', step('set:set.pace', s.pace, Object.keys(PACE).map(v => [v, W.say(`pace.${v}`).toLowerCase()]))) : ''}${Costs.line()}${Costs.points()}${['early', 'tales', 'awards', 'toll', 'market', 'visible', 'gifts', 'even'].map(tick).join('')}</div></div>${B('1', go[0], go[1], `go${go[2]}`)}`, 'setup')];
    }
    function online() { return [`bg-${st.art} dim`, fr(`${head(W.say('menu.online'), 'go:menu')}<div class="stk mid">${nearby ? `<div class="seg by">${[['web', 'k-online'], ['near', 'k-bluetooth']].map(([v, i]) => sw(`linkby:${v}`, ic(i) + W.say(`by.${v}`), st.near === (v === 'near'))).join('')}</div>` : ''}${B('1', 'newroom', `${ic('k-pokoj')}${W.say('online.new')}`)}${B('2', 'tojoin', `${ic('k-dolacz')}${W.say('online.join')}`)}${st.name ? B('on', 'rename', `${ic('k-zmien')}<span class="nme">${W.say('online.as', { who: esc(st.name) })}</span>`) : ''}</div>`)]; }
    function hostsNear() {      // the rooms of phones around, by the names of their hosts
      const wait = seeking(), { rooms: l, why } = nearby, list = l.map(x => B('off', `goin:${x.code}`, `${ic('k-pokoj')}<span class="nme">${esc(x.name)}</span>`)).join('');
      if (wait) return `${ic('klepsydra')}<p role="status">${W.say('join.wait')}</p>`;
      if (why) return `<p class="note why" role="status">${textOf(why)}</p>${B('off', 'lookagain', `${ic('k-jeszcze')}${W.say('near.again')}`)}`;
      return list || `${ic('klepsydra')}<p role="status">${W.say('near.looking')}</p><p class="note">${W.say('near.none')}</p>`;
    }
    const codeFit = code => Math.min(1, 4.5 / [...code].reduce((n, c) => n + (c === 'W' ? 1.05 : c === 'M' ? .97 : 'NHK'.includes(c) ? .82 : /\d/.test(c) ? .58 : .74), 0)).toFixed(2);      // a room code of wide letters is written a little smaller
    const LENGTH = 6; function join() { const ok = st.code.length === LENGTH, wait = seeking(), d = client?.state.door; if (wait && client.state.status === 'asking' && d) return [`bg-${st.art} dim`, fr(`${head(W.say('join'), 'go:online')}<section class="pn win pn-okno asking"><img class="waiting-oak" src="ui/waiting-oak.svg" width="78" height="78" alt=""><p>${W.say('door.wait', { who: esc(d.host) })}</p>${d.here ? '' : `<p class="note">${W.say('door.away', { who: esc(d.host) })}</p>`}${B('on', 'unask', `${ic('k-nie')}${W.say('door.cancel')}`)}</section>`)]; if (st.near) return [`bg-${st.art} dim`, fr(`${head(W.say('near.hosts'), 'go:online')}<section class="pn win pn-okno asking around">${hostsNear()}</section>`)]; return [`bg-${st.art} dim`, fr(`${head(W.say('join'), 'go:online')}<section class="pn win pn-okno"><p class="note">${W.say('join.note')}</p><input class="code" value="${esc(st.code)}" placeholder="••••••" aria-label="${W.say('join.code')}" autocapitalize="characters" autocomplete="off" spellcheck="false">${B('off', ok && !wait ? 'enter' : 'none', wait ? W.say('join.wait') : `${ic('k-dolacz')}${W.say('join')}`, ok && !wait ? '' : 'off')}${st.camera ? B('on', 'scan', `${ic('k-skanuj')}${W.say('scan')}`) : ''}</section>`)]; }
    let qrs = {}; const qr = code => qrs[W.lang + code] ??= `<svg class="qr" viewBox="-2 -2 25 25" aria-label="${W.say('room.qr')}"><path fill="#fff" d="M-2-2h25v25h-25z"/><path d="${qrOf(`OSTOJA:${code}`).flatMap((l, y) => l.map((v, x) => v ? `M${x} ${y}h1v1h-1z` : '')).join('')}"/></svg>`;
    const byName = (r, host) => { const { name } = r.people.find(p => p.id === r.host); return `<div class="kod" style="--fit:${Math.min(1, 9 / name.length).toFixed(2)}"><small>${W.say('near.shown')}</small><b class="nme">${esc(name)}</b></div></div>${host ? `<p class="inf">${W.say('near.how')}</p>` : ''}`; };      // phones around find the room by the name of its host, not by a code
    // Who sits where in a game on this phone: st.set.seats and the colours in the order of play, spots the place of each one on the square, so that somebody new stands where the finger was. After the ninth the medium island is too small (as room.js, widen).
    const MOST = OstojaRoom.MAX_SEATS, spots = () => st.spots?.length === st.set.seats.length ? st.spots : st.spots = st.set.seats.map((_, i) => i);
    const widen = () => { if (OstojaRules.target(st.set.size, Math.max(2, st.set.seats.length))) return; st.set.size = 'duza'; st.medium = 'here'; };
    function seatAt(spot, p) { const at = spots(), i = at.filter(x => x < spot).length, { seats, hues } = st.set, n = seats.length, l = [...hues]; if (n >= MOST || at.includes(spot)) return -1; l.splice(i, 0, ...l.splice(n, 1)); st.set.hues = l; st.set.seats = [...seats.slice(0, i), p, ...seats.slice(i)]; st.spots = [...at.slice(0, i), spot, ...at.slice(i)]; widen(); return i; }
    function unseat(i) { const at = spots(), l = [...st.set.hues], n = st.set.seats.length; if (!st.set.seats[i] || st.set.seats[i].me) return; l.splice(n - 1, 0, ...l.splice(i, 1)); st.set.hues = l; st.set.seats = st.set.seats.filter((_, k) => k !== i); st.spots = at.filter((_, k) => k !== i); }
    // The room, where people and bots take their seats: the same for a room on the server, for phones side by side and for a game on this phone (not st.inside), which only has nobody to call in. Always all nine places, so that the number of free ones is what the eye counts.
    function lobby() {      // st.medium: this room had the medium island before the ninth came (room.js, widen)
      const far = st.inside, { room: r, host, code, me: id, seat: mySeat } = far ? client.state : { host: true, code: 'here', me: 1, seat: 0 }; if (far && r.set.size === 'srednia') st.medium = code;
      const all = far ? OstojaRoom.table(r.seats) : Array.from({ length: MOST }, (_, spot) => { const i = spots().indexOf(spot), p = st.set.seats[i]; return !p ? {} : { i, hue: st.set.hues[i], ...here(p) ? { who: i + 1, name: p.name || i === 0 && st.name || W.say('player.n', { n: i + 1 }) } : { bot: p.bot, name: bot(i) } }; }), free = all.filter(s => !s.who && s.bot === undefined).length, n = MOST - free, full = n > 1, hue_ = all.find(s => s.who === id)?.hue;
      const levelOf = i => W.say(`level.${i}`).toLowerCase(), plate = (a, name) => B('on', a, `<span class="nme">${esc(name)}</span>`, `nm${wide(esc(name), 9)}${wide(esc(name), 11) && ' vlong'}`), plot = (s, i) => {
        const bot = s.bot !== undefined, mine = s.who === id, free = !bot && !s.who, house = bot ? lvl(s.bot, false, s.hue ?? i) : `<i class="hs p-dom-${free ? 'pusty' : MARKS[s.hue ?? i]}"></i>`;
        const name = free ? !host ? B('on', 'none', '…', 'nm') : B('off', `${far ? 'addbot' : 'add'}:${i}`, `${ic('k-plus')}${far ? 'Bot' : W.say('room.add')}`, 'nm') : plate(mine ? far ? 'rename' : 'nameseat:0' : !host ? 'none' : far ? `pick:${i}` : `level:${s.i}`, s.name);
        const line = bot ? level(levelOf(s.bot).length > 8 ? levelOf(s.bot) : W.say('level.bot', { level: levelOf(s.bot) }), 13) : `<small>${W.say(free ? host ? 'room.empty' : 'room.waits' : !far ? mine ? 'room.me' : 'level.open' : s.who === r.host ? 'room.host' : mine ? 'room.me' : s.here ? 'room.here' : 'room.away')}</small>`;
        return `<div class="plot ${['back', 'front', 'third'][Math.floor(i / 3)]}${bot ? ' sits' : ''}" style="left:${[18.2, 50, 81.8][i % 3]}%">${house}${bot || mine || free || !far ? '' : `<span class="ok${s.here ? '' : ' wait'}">${ic(s.here ? 'ptaszek' : 'klepsydra')}</span>`}${name}${line}</div>`;
      };
      const out = (which, icon, label) => { const done = st.flash?.[0] === which; return B('on', `${which}code`, `${ic(done ? 'k-zgoda' : icon)}<span>${done ? st.flash[1] : label}</span>`); };
      const top = !far ? head(W.say('tab.gracze'), 'go:setup') : `<div class="hd">${sq('sheet:quit', 'wstecz', W.say('back.screen'))}${st.near ? byName(r, host) : `${btn('sheet:qr', qr(code), 'qrb', W.say('qr.big'))}<div class="kod" style="--fit:${codeFit(code)}"><small>${W.say('join.code')}</small><b>${esc(code)}</b></div></div><div class="give">${out('copy', 'k-kopiuj', W.say('room.copy'))}${out('share', 'k-udostepnij', W.say('room.share'))}</div>`}`;
      const colour = hue_ === undefined ? '' : B('on', `hues:${mySeat}`, `<i class="p-player-palette" aria-hidden="true"></i><span>${W.say('room.hue')}</span>`, 'myhue', W.say('hue.go')), note = st.medium === code && !R.target('srednia', Math.max(2, n));
      return ['bg-room', fr(`${top}${B('on', 'sheet:terms', `${ic('k-zasady')}${W.say('rules')}`, 'terms')}<p class="frees">${note ? `${W.say('size.eight')}<br>` : ''}${free ? W.say('room.left', { n: free }) : W.say('room.full')}</p>${all.map(plot).join('')}<div class="foot">${colour}${host ? B('1', !full ? 'none' : far ? 'launch' : 'start', full ? `${ic('k-graj')}${W.say('start')}` : far ? W.say('room.wait') : `${ic('k-dodaj')}${W.say('room.alone')}`, `go${full ? '' : ' off'}`) : `<p>${W.say('room.guest')}</p>`}</div>`, 'room nine')];
    }
    const ink = n => `<i class="ink d-${n}"></i>`;      // the small drawings in ink (design/round77), only where there is paper and room
    function rules() {      // the rules as they are played now; from a game, only the parts that game has
      const back = G() && st.from === 'game', s = back ? G().s : null, part = k => s ? R.on(s, k) : false, tales = s ? !!s.tales : true, prizes = s ? !!s.awards : true, sec = (h, ...p) => `<h4>${h}</h4>${p.filter(Boolean).map(x => `<p>${x}</p>`).join('')}`;
      const w = s ? R.worth(s) : R.worths(st.set.scoring ?? 'zwykle', st.set.values), hand = R.HAND, same = {}; for (const k of ['droga', 'porty', ...part('knights') ? ['rycerze'] : []]) (same[w[k]] ??= []).push(W.say(`prize.${k}`, { n: R.AWARDS[k].least }));      // awards that give the same share one sentence
      const prizeList = Object.entries(same).map(([n, l]) => W.say(l.length > 1 ? 'rules.awards.each' : 'rules.awards.one', { n: +n, list: l.join(', ') })).join(' ');
      return [`bg-${st.art} dim`, fr(`${head(W.say('rules'), back ? 'back' : 'go:menu')}<div class="pn pn-okno"><div class="roll">${back ? '' : B('off', 'tutorial', `${ic('k-graj')}${W.say('lesson')}`, 'learnb')}${sec(W.say('rules.turn') + ink('die'), W.say('rules.turn.1'), (s ? s.early : st.set.early) ? W.say('early.rule') : '')}<h4>${W.say('costs')}${ink('hammer')}</h4>${['droga', 'wies', 'miasto', ...part('knights') ? ['rycerz'] : [], ...tales ? ['karta'] : []].map(k => `<div class="ln"><span style="flex:1">${W.say(`thing.${k}`)}</span>${cost((s ? R.cost(s) : R.prices(st.set.costs, st.set.own))[k])}</div>`).join('')}${sec(W.say('rules.where') + ink('house'), W.say('rules.where.1'))}${sec(W.say('seven'), (s ? s.safe : st.set.toll === false) ? W.say('rules.seven.0') : W.say('rules.seven.1', { hand }), s && !part('market') ? '' : W.say(s ? 'rules.market' : 'rules.market.if'))}${sec(W.say('trade') + ink('anchor'), W.say('rules.trade.1'), W.say('rules.trade.2'), (s || st.set).gifts ? W.say('rules.gifts') : '')}${tales ? sec(W.say('tales'), W.say('rules.tales.1'), W.say('rules.tales.2', { n: w.kronika })) : ''}${prizes ? sec(W.say('awards'), `${prizeList} ${W.say('rules.awards.1')}`) : ''}${part('thief') ? sec(W.say('rules.thief'), W.say('rules.thief.1') + (part('knights') ? ` ${W.say('rules.thief.2')}` : '')) : ''}${sec(W.say('rules.win') + ink('tower'), W.say(back ? 'rules.win.n' : 'rules.win.1', { v: w.wies, t: w.miasto, n: back && G().target }), w.port ? W.say('rules.port', { n: w.port }) : '', (s ? s.even : st.set.even) ? W.say('even.rule') : '', W.say('rules.on'))}${sec(W.say('rules.map') + ink('mountains'), W.say('rules.map.1'))}</div></div>`, 'rules')];
    }
    // The end. The island picks the picture, so everybody at the table sees the same one; the cloth of the feast takes the winner's colour (red is painted in the picture itself), elsewhere the ribbon carries it.
    function result() {
      const g = G(), w = st.winner, names = g.real || g.names, guest = g.online && !client.state.host, best = g.s.over?.best || [], draw = w === null, score = t => g.s.over?.points?.[t] ?? R.points(g.s, t), all = Stats.ranks(), rest = all.filter(x => draw ? !best.includes(x.t) : x.t !== w), cloth = (n, t) => t === undefined || T[t] === 'r' ? '' : `<i class="cl at-${n} p-${n}-${T[t]}"></i>`, scene = (n, x = '') => `<div class="pic bg-${n}">${x}</div>`, rib = (t, p) => `<div class="rib${wide(names[t])}">${pic(`t-wstega-${T[t]}`)}<span><b class="nme">${names[t]}</b>${p === undefined ? '' : `<small>${pts(p)}</small>`}</span></div>`;
      const why = { zasieg: `<b>${W.say('end.reach')}</b>`, zastoj: `<b>${W.say('end.still')}</b>` }[g.s.over?.reason] || '', won = why && `<div class="won">${why}</div>`, table = g.s.over?.open ? '' : `<div class="rest${rest.length > 3 ? ' many' : ''}">${rest.map(x => `<p><s>${x.place}.</s>${pic(`t-tarcza-${T[x.t]}`)}<span class="${wide(names[x.t]).trim()}">${names[x.t]}</span><b>${pts(x.p)}</b></p>`).join('')}</div>`, end = g.s.over?.open ? Extras.ballot() : `<div class="bts">${Extras.further()}${g.past ? '' : guest ? B('1', 'none', W.say('end.wait'), 'off') : B('1', 'again', `${ic('k-jeszcze')}${W.say('end.again')}`)}<div class="two sum_">${B('2', 'island', `${ic('k-wyspa')}${W.say('on.island')}`)}${B('2', 'sheet:stats', `${ic('k-statystyki')}${W.say('sum')}`)}</div>${B('2', 'home', `${ic('k-dom')}${W.say('menu')}`)}</div>`;
      const level = best.every(t => score(t) === score(best[0]));      // players who win in the same round may have different scores
      if (draw) return ['black', fr(`${scene('w-remis')}<h4>${W.say('end.draw')}</h4><div class="two2${level ? '' : ' pt_'}">${best.map(t => rib(t, level ? undefined : score(t))).join('')}</div>${level ? `<p class="big">${W.say('end.each', { n: score(best[0]) })}</p>` : ''}${won}${table}${end}`, 'wn v5')];
      return ['black', picture(g.map) === 'uczta' ? fr(`${scene('w-uczta', cloth('c-uczta', w))}<small class="pre">${W.say(names[w] === W.say('you') ? 'end.feast.me' : 'end.feast')}</small><h4 class="${wide(names[w])}">${names[w]}</h4><p class="big">${pts(score(w))}</p>${won}${table}${end}`, 'wn v3') : fr(`${scene('w-swit')}<h4>${W.say(names[w] === W.say('you') ? 'end.win' : 'end.win.other')}</h4>${rib(w, score(w))}${won}${table}${end}`, 'wn v1')];
    }

    // ---- the room code for somebody else: copied, with a short word on the button that says so
    let unflash = 0; const flash = (which, text) => { st.flash = [which, text]; draw(); clearTimeout(unflash); unflash = setTimeout(() => { st.flash = null; draw(); }, 1800); unflash.unref?.(); };
    const copy = async text => { try { await root.navigator.clipboard.writeText(text); return true; } catch { try { const d = root.document, t = d.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; d.body.appendChild(t); t.select(); const ok = d.execCommand('copy'); t.remove(); return ok; } catch { return false; } } };      // the second way is for places where the first is refused
    const copyFor = (text, which) => copy(text).then(ok => flash(which, W.say(ok ? 'room.copied' : 'room.failed')));

    // ---- errors go to the server, only with `report` and while the switch is on: at start, when the net is back, and every few minutes for what is new
    function hide(list) {      // the log takes no names or codes itself; should an error's own text quote one, it is cut out here
      const kept = box0(() => JSON.parse(keep.getItem('ostoja.online'))) || {}, seats = [...st.set.seats, ...G()?.setup?.seats || [], ...G()?.seats || [], ...client?.state.room?.people || []];
      const own = [st.name, kept.name, kept.code, kept.ticket, client?.state.code, ...seats.map(p => p.name)].filter(Boolean).sort((a, b) => b.length - a.length);
      const names = own.map(x => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
      const separator = /[^\p{L}\p{N}]/u.source, word = /[\p{L}\p{N}]/u.source;
      const re = names && new RegExp(`(^|${separator})(?:${names})(?!${word})`, 'giu');
      const cut = t => { const x = String(t).replace(/"[^]*"(\.\.\.)? is not valid JSON/g, '"…" is not valid JSON').replace(/[0-9a-f]{32}/gi, '…').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '…'); return re ? x.replace(re, '$1…') : x; };
      return list.map(e => ({ ...e, what: cut(e.what), stack: e.stack.split('\n').map(l => /^\s+at /.test(l) ? l : cut(l)).join('\n'), steps: e.steps.map(cut) }));      // the places in the code stay whole
    }
    const mail = () => { Report.mail(); if (report && st.send) log?.flush?.(list => OstojaOnline.report(SERVER)(hide(list))); }, post = report ? setInterval(mail, MAIL) : 0; post?.unref?.();

    // With the fine pictures two seconds of every fifteen are watched even when nothing is touched; the simple ones have nothing below them, so there the phone may rest
    const pulse = setInterval(() => { if (!meter || st.screen !== 'game' || root.OstojaView?.simple !== false || root.document?.hidden || !root.requestAnimationFrame) return; const t0 = performance.now(); let last = 0; const go = t => { if (last && !root.document.hidden) meter?.frame(t - last); last = t; if (t - t0 < 2100 && !off.signal.aborted) root.requestAnimationFrame(go); }; root.requestAnimationFrame(go); }, 15_000); pulse.unref?.();

    // ---- time of day: only a picture, it changes nothing in the game
    let clock = 9, show = 11; const hour = () => st.look.time === 'zmienna' ? clock : HOURS[st.look.time], tick = setInterval(() => { if (st.screen !== 'game' || !V || st.look.time !== 'zmienna') return; clock = (clock + 24 / 60 / DAYS[st.look.speed]) % 24; V.time(clock); }, 1000); tick.unref?.();
    const air = () => { const game = st.screen === 'game'; Snd?.scene({ music: game && !G()?.s.over ? 'game' : 'menu', wait: st.screen === 'result' ? 6 : 0 }); };      // the end has its own sound first
    // the piece of the island in the settings: drawn by the same code as the board; a changing day passes there within seconds
    let part = null, partOf = '', cutting = 0, film = null; const light = () => { const p = page.querySelector('.prev'); if (!p?.children[2]) return; const o = OstojaView.dusk(st.look.time === 'zmienna' ? show : HOURS[st.look.time]); p.children[1].style.backgroundColor = o.tint; p.children[2].style.opacity = o.lamps; };
    const sampleMap = () => G() ? dyed(G().map) : (piece.map ??= OstojaMap.make({ seed: 4, size: 'srednia' }));
    function piece(p) {
      const map = sampleMap(), k = [st.look.mark, st.look.line, isle(map), map.houses?.length, map.roads?.length, OstojaView.simple].join();
      const lay = to => { if (part) to.replaceChildren(part.land, document.createElement('div'), part.lights); light(); }; lay(p);
      if (k !== partOf) { partOf = k; clearTimeout(cutting); cutting = setTimeout(() => { if (gone.signal.aborted) return; part = OstojaView.piece({ ...map, ...lookOf(), fixedNumbers: false }, art, 598, 304, 213); const q = page.querySelector('.prev'); if (q) lay(q); }, 40); cutting.unref?.(); }      // the button answers first; the piece before stays until then
      film ??= setInterval(() => { if (st.sheet !== 'settings' || st.tab !== 'wyglad') { clearInterval(film); film = null; } else if (st.look.time === 'zmienna') { show = (show + 2.4 / { wolno: 18, srednio: 9, szybko: 4 }[st.look.speed]) % 24; light(); } }, 100); film.unref?.();
    }
    const lookOf = () => ({ mark: st.look.mark, steady: st.look.steady, fixedNumbers: st.look.fixedNumbers, harbour: 'nic', ...{ brak: { lines: false }, slabe: { line: .010, through: .22 }, srednie: { line: .014, through: .30 }, mocne: { line: .020, through: .45 } }[st.look.line] });

    // ---- update: a pretended one. notice -> download with speed -> install -> the app starts again and only then says what is new

    // ---- drawing
    let drawn = '', shot = '';
    // What the island wears. In the settings only the small piece changes with every tap; the whole island is painted anew once, when the settings are closed and gone from the screen.
    let worn = null, dressing = 0; const dress = () => { const is = [st.look.mark, st.look.line, st.look.steady, st.look.fixedNumbers].join(); if (!worn) worn = { is, look: lookOf() }; else if (worn.is !== is && st.sheet !== 'settings' && !dressing) { dressing = setTimeout(() => { dressing = 0; if (gone.signal.aborted || st.sheet === 'settings') return; worn = null; safely(draw); }, 80); dressing.unref?.(); } };
    let heard = st.screen;
    const managePlayer = p => {
      const g = G();
      return g?.online && st.screen === 'game' && !g.s.over && client.state.host && p !== me && !R.watching(g.s, p) ? g.seats[p]?.who : null;
    };
    const gone_ = x => !!x?.who && x.here === false, tail = i => gone_(G().seats?.[i]) ? `<small title="${W.say('away')}">${ic('k-koniec')}</small>` : '';      // the mark of somebody without a connection
    const won_ = i => { const w = G().s.won?.find(x => x.player === i); return w ? `<small class="plc" title="${W.say('won', { who: G().names[i], n: w.place })}">${w.place}.</small>` : ''; };      // who has won already and only watches
    const botOf = i => { const g = G(); return g.online ? g.seats[i]?.bot : g.people.includes(i) ? undefined : g.levels[i]; }, face = i => botOf(i) === undefined ? dom(i) : lvl(botOf(i), true, hue(i));      // a person is the house in their colour, a bot its seat with the cushion in theirs
    // The highlighted plate follows the turn. Extra players remain in the same swipeable row.
    let rowOf = null, rowTurn = -1, needsCentre = true, turnWait = 0, turnFrame = 0, turnLeft = 0;
    const turnHands = new Set(), turnScroll = () => row.querySelector?.('.turn-scroll');
    const turnVisible = () => st.screen === 'game' && !row.hidden && !G()?.s.over && !root.document?.hidden && !off.signal.aborted;
    let turnSlide;
    const stopSlide = () => {
      const pending = turnSlide?.stop();
      turnSlide = null;
      if (pending) queueMicrotask(() => { if (!off.signal.aborted) safely(draw); });
    };
    const stopTurn = () => { clearTimeout(turnWait); turnWait = 0; if (turnFrame) root.cancelAnimationFrame?.(turnFrame); turnFrame = 0; stopSlide(); };
    const resetTurn = () => { stopTurn(); turnHands.clear(); needsCentre = true; };
    const moveTurn = (scroll, left) => { scroll.scrollLeft = left; turnLeft = scroll.scrollLeft; };
    function waitTurn() {
      stopTurn();
      if (!turnVisible() || turnHands.size) return;
      turnWait = setTimeout(() => { turnWait = 0; centreTurn(true); }, 5000);
      turnWait.unref?.();
    }
    function centreTurn(smooth = false) {
      clear();
      if (!turnVisible() || turnHands.size || turnWait) return;
      stopSlide();
      const scroll = turnScroll(), cur = scroll?.querySelector?.('.cur');
      if (!scroll?.clientWidth || !cur) return;
      const { left, width } = scroll.getBoundingClientRect(), plate = cur.getBoundingClientRect();
      if (!width) return;
      const from = scroll.scrollLeft, middle = from + (plate.left + plate.width / 2 - left - width / 2) * scroll.clientWidth / width;
      const to = Math.max(0, Math.min(middle, scroll.scrollWidth - scroll.clientWidth));
      needsCentre = false;
      stopTurn();
      if (!smooth || quiet() || !root.requestAnimationFrame || !root.cancelAnimationFrame || Math.abs(to - from) < 1) { moveTurn(scroll, to); return; }
      // Track the position written by each frame so its scroll event cannot restart the idle timer.
      let start;
      const frame = time => {
        if (!turnVisible() || turnHands.size || scroll !== turnScroll()) { turnFrame = 0; return; }
        start ??= time;
        const part = Math.min(1, (time - start) / 300);
        moveTurn(scroll, from + (to - from) * (1 - (1 - part) ** 3));
        turnFrame = part < 1 ? root.requestAnimationFrame(frame) : 0;
      };
      turnFrame = root.requestAnimationFrame(frame);
    }
    function turnCards(scroll) {
      const boxOf = element => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2, w: width, h: height };
      };
      return Array.from(scroll.querySelectorAll('.s[data-a]'), card => {
        const [icon, labels] = card.children, name = labels.firstElementChild;
        const opacity = card.style.opacity === '' ? 1 : Number(card.style.opacity);
        return { card, icon, name, plate: boxOf(card), picture: boxOf(icon), text: boxOf(name), seat: card.dataset.a, opacity };
      });
    }
    function slideTurn(scroll, before, active) {
      const after = turnCards(scroll), scale = scroll.getBoundingClientRect().width / scroll.clientWidth;
      if (!scale || !after.length) return;
      const incoming = `who:${active}`;
      const shift = Math.sign(after.findIndex(p => p.seat === incoming) - before.findIndex(p => p.seat === incoming));
      const sameSeats = after.length === before.length && after.every(p => before.some(q => q.seat === p.seat));
      const cards = after.flatMap((next, index) => {
        const from = before.findIndex(p => p.seat === next.seat);
        if (from < 0 || !next.plate.w || !next.plate.h) return [];
        return [{ next, old: before[from], wraps: sameSeats && shift && Math.sign(index - from) === -shift }];
      });
      if (!cards.length) return;
      let start, frame, pending = false;
      const stop = () => {
        root.cancelAnimationFrame(frame);
        row.classList.remove('turn-sliding');
        for (const { next: { card, icon, name } } of cards) {
          card.style.transform = card.style.opacity = card.style.zIndex = '';
          icon.style.transform = name.style.transform = '';
        }
        return pending;
      };
      turnSlide = { stop, redraw() { pending = true; } };
      row.classList.add('turn-sliding');
      const blend = (from, to, p) => from + (to - from) * p;
      const transform = (element, x, y, sx, sy) => {
        element.style.transform = `translate(${x / scale}px,${y / scale}px) scale(${sx},${sy})`;
      };
      const paint = p => {
        for (const { next, old, wraps } of cards) {
          const { card, icon, name, plate } = next;
          const distance = Math.min(40 * scale, plate.w / 2);
          const x = !wraps ? blend(old.plate.x, plate.x, p)
            : p < .5 ? old.plate.x + shift * 2 * p * distance : plate.x - shift * 2 * (1 - p) * distance;
          const y = blend(old.plate.y, plate.y, p);
          const sx = blend(old.plate.w / plate.w, 1, p), sy = blend(old.plate.h / plate.h, 1, p);
          transform(card, x - plate.x, y - plate.y, sx, sy);
          card.style.zIndex = Math.round(blend(old.plate.h, plate.h, p));
          if (wraps || old.opacity < 1) {
            card.style.opacity = wraps ? p < .5 ? old.opacity * (1 - 2 * p) : 2 * p - 1 : blend(old.opacity, 1, p);
          }
          // Move the art and lettering inside the card as their layout changes from horizontal to stacked.
          for (const [part, a, b] of [[icon, old.picture, next.picture], [name, old.text, next.text]]) {
            if (!b.w || !b.h) continue;
            const dx = blend(a.x - old.plate.x, b.x - plate.x, p), dy = blend(a.y - old.plate.y, b.y - plate.y, p);
            transform(part, dx / sx - (b.x - plate.x), dy / sy - (b.y - plate.y),
              blend(a.w / b.w, 1, p) / sx, blend(a.h / b.h, 1, p) / sy);
          }
        }
      };
      const animate = time => {
        start ??= time;
        const p = Math.min(1, (time - start) / 650);
        if (p === 1 || !turnVisible() || st.sheet || quiet()) { stopSlide(); return; }
        paint(p * p * (3 - 2 * p));
        frame = root.requestAnimationFrame(animate);
      };
      paint(0);
      frame = root.requestAnimationFrame(animate);
    }
    function rowTouched(e, down) {
      const ids = e.changedTouches ? Array.from(e.changedTouches, t => `touch:${t.identifier}`) : e.pointerType !== 'touch' ? [e.pointerId] : [];
      let changed = false;
      for (const id of ids) {
        if (down) { turnHands.add(id); changed = true; }
        else changed = turnHands.delete(id) || changed;
      }
      if (changed) waitTurn();
    }
    function turnRow() {
      const g = G(), all = g.names.map((_, i) => i).filter(i => !R.removed(g.s, i) && (g.s.over || i === g.turn || !R.watching(g.s, i)));
      const active = roomPaused(g) ? null : g.turn;
      const n = all.length, now = all.indexOf(active), before = n === 2 ? now : n - 1 >> 1, mine = active === me && !hot();
      const fresh = rowOf !== g;
      if (fresh) resetTurn();
      if (pausedBots && (st.screen !== 'game' || G() !== pausedBots.g || !pauseBots(pausedBots.g, pausedBots.trading))) {
        pausedBots = null; queueMicrotask(run);
      }
      const changed = rowTurn !== active, previous = rowTurn;
      if (changed) needsCentre = true;
      rowOf = g; rowTurn = active;
      if (g.s.over || !!base() && !['discard', 'market', 'build', 'harvest', 'player'].includes(base())) {
        row.hidden = true;
        resetTurn();
        return;
      }
      const visible = !row.hidden;
      row.hidden = false;
      const scroll = turnScroll(), left = scroll?.scrollLeft;
      if (left !== undefined && left !== turnLeft) {
        turnLeft = left;
        if (!fresh) waitTurn();
      }
      const plate = i => { const cur = now >= 0 && i === g.turn, away = gone_(g.seats?.[i]); return btn(`who:${i}`, `${face(i)}<b><span>${g.names[i]}</span>${cur && mine ? `<span class="turn-yours">${W.say('turn.me')}</span>` : ''}</b><span class="aw_">${tail(i) || won_(i)}</span><span class="aws">${Tales.medals(i)}</span>${cur ? '<svg class="ring" aria-hidden="true"><rect class="way_" x="1.6" y="1.6" rx="7.4"/><rect class="left_" x="1.6" y="1.6" rx="7.4" pathLength="100"/></svg>' : ''}`, `s${cur ? ' cur' : ''}${cur && mine ? ' mine' : ''}${away ? ' gone' : ''}`, `${g.names[i]}, ${Tales.about(i)}${away ? `, ${W.say('away')}` : ''}${cur ? `, ${W.say('turn.now')}` : ''}`, ` style="--c:${TEAM[i]}"`); };
      const side = (from, to) => `<div class="side">${Array.from({ length: to - from }, (_, k) => plate(all[(now + from + k + n) % n])).join('')}</div>`;
      const shown = now < 0 ? side(1, n + 1) : side(-before, 0) + plate(g.turn) + side(1, n - before);
      const cards = `<div class="all">${shown}</div>`;
      if (turnSlide && !changed && !st.sheet && !quiet()) {
        if (holds.get(scroll) !== cards) turnSlide.redraw();
        return;
      }
      const handoff = changed && !fresh && visible && previous != null && previous >= 0 && now >= 0
        && turnVisible() && !st.sheet && !turnWait && !turnFrame && !quiet()
        && scroll?.clientWidth && root.requestAnimationFrame && root.cancelAnimationFrame;
      const old = handoff ? turnCards(scroll) : [];
      stopSlide();
      let rewritten;
      if (scroll) {
        rewritten = write(scroll, cards);
        const clock = row.querySelector('.now');
        clock.hidden = now < 0;
        clock.style.setProperty('--c', TEAM[g.turn]);
        if (rewritten && scroll.scrollLeft !== left) moveTurn(scroll, left);
      } else {
        rewritten = write(row, `<div class="turn-scroll">${cards}</div><p class="now" style="--c:${TEAM[g.turn]}"${now < 0 ? ' hidden' : ''}><b class="sec"></b></p>`);
        const live = turnScroll();
        if (live) holds.set(live, cards);
      }
      if (needsCentre || rewritten && !turnFrame) centreTurn();
      if (rewritten && old.length) slideTurn(scroll, old, active);
    }
    // The camera hole (holes.js; the shell tells its shape): the row stands right under it. --lift: how much higher than usual; what is under the row goes up with it.
    function clear() {
      const x = el.offsetLeft || 0, holes = (root.__otaWindowInsets?.rects || []).map(r => ({ left: (r.left - x) / u, right: (r.right - x) / u, top: r.top / u, bottom: r.bottom / u })), up = root.OstojaHoles?.row({ top: (el.offsetTop || 0) / u, holes }).lift || 0;
      if (raise !== up) { raise = up; el.style.setProperty('--lift', `${raise}px`); }
    }
    // A window, the hand or the bar is written only when its markup changes, and not while a finger is down on it: a button or a slider under it would be torn away.
    // A list in it stays where it was scrolled to.
    const LISTS = '.roll,.own,.mx,.pg,.in,.wl,.abts', holds = new WeakMap(); let finger = false, missed = false, lift, closing = null;
    const scrollKey = key => ['setup/about', 'setup/costs', 'setup/scoring'].includes(key) ? 'setup/' : key?.replace('+', '');      // the setting help opens over the same list
    let lastSettings = '';
    function write(layer, html, same, settings = '') {      // same: still the same window
      const previous = holds.get(layer);
      if (previous === html) return false;
      if (layer === page) {
        // A tab switch keeps the painted panel, shade and focused tab button in place.
        const panel = same && settings && lastSettings && previous.replace(lastSettings, '') === html.replace(settings, '') && page.querySelector('.stg');
        lastSettings = settings;
        if (panel && !panel.classList.contains(`u-${st.tab}`)) {
          const template = root.document.createElement('template'); template.innerHTML = settings;
          const next = template.content.firstElementChild, body = panel.querySelector('.pg'), position = body.scrollTop;
          panel.className = next.className;
          for (const button of panel.querySelectorAll('.tbk')) {
            const active = button.dataset.a === `set:tab=${st.tab}`;
            button.classList.toggle('on', active); button.setAttribute('aria-pressed', active);
          }
          const target = next.querySelector('.pg'); body.replaceWith(target); target.scrollTop = position;
          holds.set(layer, html); return true;
        }
      }
      const at = same ? [...layer.querySelectorAll?.(LISTS) || []].map(e => e.scrollTop) : [];
      layer.innerHTML = html; holds.set(layer, html);
      if (at.some(Boolean)) [...layer.querySelectorAll(LISTS)].forEach((e, i) => { e.scrollTop = at[i] || 0; }); return true;
    }
    const press = e => { clearTimeout(lift); finger = [row, hud, page, notice, builds].some(x => x?.contains?.(e.target)); };
    const lifted = () => { clearTimeout(lift); lift = setTimeout(() => { finger = false; if (missed) safely(draw); }, 150); lift.unref?.(); };      // the click comes first
    // An outline beside a word that does not fit its button (larger text, a longer language): first everything moves together, then the outline goes, at last the word gets a little smaller; these two on all buttons of a row.
    function snug() {
      const all = [...new Set([hud, page].flatMap(x => [...x.querySelectorAll?.('.b>.i-k,.three>.b,.seg.tight>.b') || []].map(i => i.closest('.b'))))], pair = b => b.parentNode.matches('.two,.three,.seg') ? all.filter(x => x.parentNode === b.parentNode) : [b];
      for (const step of ['', 'tight', 'bare', 'slim']) {
        const full = step ? all.filter(b => { const w = b.getBoundingClientRect(), r = root.document.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().width > w.width - w.height * .36; }) : all;
        for (const b of step === 'bare' || step === 'slim' ? full.flatMap(pair) : full) { b.classList.remove('tight', 'bare', 'slim'); if (step) b.classList.add(...step === 'slim' ? ['bare', step] : [step]); }
      }
    }
    const mapFree = g => G() === g && st.screen === 'game' && !st.sheet && (!g.mode || g.opening && !g.mode.at) && !g.lesson && !quiet();      // a selected site or window takes priority; a message leaves room below it
    let snugged = ''; root.document?.fonts?.ready?.then(() => { if (!off.signal.aborted) { snug(); centreTurn(); } });      // snugged: it measures every button, so only when something has changed
    let shownOffer = null;      // the offer that was on the screen at the last drawing
    let artJob = null, diceTimer = 0, warmedDice;
    const stopArt = () => { artJob?.controller.abort(); artJob = null; };
    function boardArt(map, hues, sky) {
      if (!loadArt) return true;      // test and review callers already supply their own art
      if (!map || root.document?.hidden) { if (artJob && (!artJob.ready || !map)) stopArt(); return false; }
      const colours = hues.join();
      if (artJob?.cells === map.cells && artJob.ports === map.ports && artJob.colours === colours && artJob.sky === sky) return artJob.ready;
      stopArt();
      const controller = new AbortController();
      const job = artJob = { cells: map.cells, ports: map.ports, colours, sky, controller, ready: false, failed: false };
      Promise.resolve().then(() => loadArt(map, hues, sky, controller.signal)).then(() => {
        if (job !== artJob || off.signal.aborted) return;
        job.ready = true;
        safely(draw);
      }, error => {
        if (job !== artJob || off.signal.aborted) return;
        job.failed = true;
        log?.report('map', error);
        safely(draw);
      });
      return false;
    }
    function checkDiceWarm() {
      if (diceTimer || warmedDice === st.look.dice || quiet() || easy || OstojaView.light || st.sheet) return;
      diceTimer = setTimeout(() => {
        diceTimer = 0;
        if (off.signal.aborted || st.screen !== 'game' || st.sheet || box.hidden || box.classList.contains?.('v-new')
          || root.document?.hidden || V?.held?.() || V?.visiting || G()?.air || G()?.rolling) return;
        warmedDice = st.look.dice;
        root.OstojaDice?.warm?.(warmedDice, fx);
      }, 700);
      diceTimer.unref?.();
    }
    function draw() {
      if (st.sheet !== 'settings') tabRequest = null;
      if (st.screen === 'setup' && st.host !== 'set' || st.screen === 'lobby' && !st.inside) remember();
      Lesson.tick(); Crib.tick(); if (st.sheet !== 'offer') st.under = st.underOffer = st.faced = null; else { const o = Trade.incoming(); if (o && o.id !== st.faced) { st.faced = o.id; st.popped = Date.now(); } } if (heard === 'game' && st.screen === 'result' && !G().rung) { G().rung = true; Snd?.fx(Number.isInteger(st.winner) ? 'win' : 'draw', G().people.includes(st.winner) ? {} : { loud: .7 }); } if (heard !== 'game' && st.screen === 'game' && G().opening && !G().s.start.step && !G().begun) { G().begun = true; Snd?.fx('begin'); } heard = st.screen; Extras.awake(); air(); timing();
      if (st.screen !== 'game') { dice?.stop(); Fx?.stop(fx); } fit(); el.style.setProperty('--ts', SIZES[st.look.text] ?? 1); const game = st.screen === 'game', g = G(), again = game && box.hidden;
      const blank = st.screen === 'setup' && made.k !== chosenIsle() && !!root.requestAnimationFrame;
      const appearance = st.sheet === 'settings' && st.tab === 'wyglad';
      const mapForArt = loadArt && (game ? g.map : appearance ? sampleMap() : st.screen === 'setup' && !blank ? island() : null);
      const ready = boardArt(mapForArt, mapForArt && g && (game || appearance) ? g.names.map((_, t) => hue(t)) : [], game);
      box.hidden = !game || !ready;
      if (box.hidden) V?.pause?.();
      syncPort(game && !g?.s.over);
      Points?.sync(fx, game && !g.veil && g.people.includes(me));
      if (game) { daring(); if (st.slower && !st.sheet && !g.veil) { const t = st.slower; st.slower = ''; say(t, 7000); } else if (st.arrived && !st.sheet && !g.veil && !g.air && !g.rolling && !g.held && !g.say && !g.no && !g.mode && !g.lesson && !g.s.over && !message()) { st.arrived = false; say(W.say('rep.arrived'), 4000); } }
      if (game && ready) safely(() => { V ??= OstojaView.create(box, art, { tap, safe, near, signal: off.signal }); dress(); const m = { ...dyed(g.map), ...worn.look }, k = [worn.is, g.hues, g.map.houses.length, g.map.roads.length, g.hands.map((_, t) => M.points(g.map, t)), isle(g.map)].join(); if (k !== drawn) { drawn = k; const seat = team => g.names.findIndex((_, t) => hue(t) === team), speed = team => { const t = seat(team); return quiet() ? 0 : t === me || g.online && g.seats[t]?.who && !g.seats[t].auto ? 1 : { spokojne: 1.25, szybkie: 2, bardzo: 3 }[tempo()]; }; speed.heard = o => Snd?.beats(o.kind, o.rate, whose(seat(o.one.team))); speed.visit = team => { const t = seat(team); return t >= 0 && t !== me && st.play.visit && mapFree(g) && { ...VISIT[g.online && g.seats[t]?.who && !g.seats[t].auto ? 'spokojne' : tempo()], low: !!message() }; }; V.set(m, speed); } if (again) V.shown?.(); if (V.visiting && (!st.play.visit || !mapFree(g))) V.back(); V.still = !!st.sheet || !!g.rolling; V.time(hour()); signs(); Harvest?.light(); checkDiceWarm(); }); else { worn = null; V?.back?.(false); }      // a fault in the island leaves the buttons working
      if (blank) root.requestAnimationFrame(() => setTimeout(() => { if (off.signal.aborted || st.screen !== 'setup' || made.k === chosenIsle()) return; safely(() => { island(); draw(); }); }));      // the screen is seen first, then its island is made
      if (finger || turnHands.size) { missed = true; return; } missed = false;
      if (!game) { row.hidden = true; rowOf = null; resetTurn(); }
      hud.hidden = !game; let anew = false;
      if (game) { hud.hidden = !!base() && !['build', 'discard', 'market'].includes(base()) && !(st.sheet === 'player' && watchingHand() !== null); turnRow(); if (g.s.over) row.hidden = true; }
      drawNotice(g); drawBuildNotices(g);
      if (game) anew = write(hud, ready ? screenGame() : `<p class="map-loading" role="status">${W.say(artJob?.failed ? 'map.loadFailed' : 'map.loading')}</p>${sq('sheet:pause', 'zebatka', W.say('game.menu'), 'gear')}`, true);
      const cover = st.sheet === 'cover' && game, sheet = !cover && st.sheet && SHEETS[st.sheet]?.(), was = page.dataset.is, now = `${st.screen}/${base() || ''}${base() === 'stats' ? History.tab() : ''}${st.sheet === 'offer' ? '+' : ''}`, low = game && st.under && st.under !== 'build' ? SHEETS[st.under]?.() : '', f = root.document?.activeElement, typing = f?.tagName === 'INPUT' && f.type === 'text' && page.contains(f) ? [f.className, f.selectionStart] : null, [cls, html] = game ? ['', ''] : PAGES[st.screen](), aside = game && ['offer', 'harvest', 'player'].includes(st.sheet) && !st.under; page.className = `page ${cls}${game && !cover && (!sheet || aside) ? ' none' : ''}${sheet ? ' under' : ''}${closing ? ' off' : ''}`;      // an offer, and my harvest, lie over the game and leave the island to the finger
      nearby?.watch(!!st.near && st.screen === 'join' && !seeking(), () => { if (!gone.signal.aborted) safely(draw); }); const asks = atDoor(); if (!asks) st.freeing = false; if (asks?.id !== rang.id) rang = { id: asks?.id, at: Date.now() };      // somebody at the door: over whatever the host does in the room, and what lies below stays as it is
      const told_ = st.arrived && !game && !sheet && !asks && !closing && !st.opening; if (told_ && !mailed) { mailed = setTimeout(() => { mailed = 0; st.arrived = false; safely(draw); }, 4000); mailed.unref?.(); }      // a report that had waited has reached the server: outside a game it stands for a moment at the top
      const fresh = write(page, cover ? SHEETS.cover() : html + (low ? `<div class="shade" data-a="none"></div><div class="fr" style="pointer-events:none">${low}</div>` : '') + (sheet ? `${aside ? '' : `<div class="shade${['discard', 'market'].includes(st.sheet) ? ' thin' : ''}" data-a="${st.under ? 'none' : 'close'}"></div>`}<div class="fr" style="pointer-events:none">${sheet}</div>` : '') + (asks ? `<div class="shade" data-a="none"></div><div class="fr" style="pointer-events:none">${SHEETS.door()}</div>` : '') + (st.inside && client.state.status === 'lost' && !client.state.brief ? `<div class="fr" style="pointer-events:none"><div class="lost pn-maly">${ic('klepsydra')}${W.say('net.wait')}</div></div>` : '') + (game && sheet ? Lesson.plate(true) : '') + (game && sheet && st.sheet !== 'build' && (g.no || g.slow) ? `<p class="nope" role="status">${g.no || sent()}</p>` : '') + (told_ ? `<p class="nope" role="status">${W.say('rep.arrived')}</p>` : ''), scrollKey(was) === scrollKey(now), st.sheet === 'settings' ? sheet : ''); if (fresh && st.faced && st.faced !== shownOffer && Fx?.can(fx)) page.querySelector('.ofw:not(.hvs)')?.animate?.([{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' }); page.dataset.is = now; shownOffer = st.faced; Extras.syncHarvest(page, () => safely(draw));      // an offer comes up calmly
      const i = !fresh ? null : typing ? page.querySelector(`input.${typing[0]}`) : was !== now && st.sheet === 'name' ? page.querySelector('.nick') : null; if (i) { i.focus({ preventScroll: true }); const k = typing ? typing[1] : i.value.length; i.setSelectionRange(k, k); }      // drawn anew while somebody types
      if (cam && st.sheet !== 'scan') { cam.stop(); cam = null; } const eye = cam && !cam.over && page.querySelector('.cam'); if (eye && cam.video.parentNode !== eye) { eye.append(cam.video); cam.video.play()?.catch?.(() => {}); }
      const c = page.querySelector('[data-map]'); if (c && ready && !appearance) preview(c, blank); const p = page.querySelector('.prev'); if (p && ready) piece(p); const k = page.querySelector('.ko-stol'); if (k) { calm(OstojaDice.preview(k, st.look.dice, toss, (th, speed) => Snd?.dice(th, speed))); toss = false; } else if (threw) OstojaDice.preview(null); threw = !!k; Extras.clock({ el, row, page }); const sized = [st.look.text, hud.hidden].join(); if (anew || fresh || sized !== snugged) { snugged = sized; snug(); }
      if (game && ready && !closing && !asks && st.sheet === 'trade' && Trade.readResult()) write(hud, screenGame(), true);
      Report.after(); Lesson.light([hud, page]);
    }
    let mailed = 0;      // the time the word about a report stands
    let rang = {};      // who asks to come in right now, and since when the window shows it
    let cam = null;      // the camera, while its window is open
    let small; function preview(c, blank) {      // the real map, small; until a new one is painted the last one stays
      const w = 660, h = c.clientWidth && c.clientHeight ? Math.round(w * c.clientHeight / c.clientWidth) : 430;
      const k = [chosenIsle(), st.look.mark, OstojaView.simple, h].join();
      const show = c => {
        if (!c || !small) return;
        c.width = small.width; c.height = small.height;
        c.getContext('2d').drawImage(small, 0, 0);
      };
      show(c);
      if (blank || k === shot || !OstojaView.flat || !root.OstojaBoard) return;
      shot = k;
      const m = island(), full = OstojaBoard.frame(m, 100), scale = Math.min((w - 16) / full.w, (h - 16) / full.h);
      const F = { w, h, ox: full.ox * scale + (w - full.w * scale) / 2, oy: full.oy * scale + (h - full.h * scale) / 2 };
      OstojaView.flat({ ...m, mark: st.look.mark, harbour: 'nic' }, 100 * scale, F, art, d => {
        if (d.lights) d.lights.width = d.lights.height = 0;
        if (off.signal.aborted || k !== shot) { d.land.width = d.land.height = 0; return; }
        if (small) small.width = small.height = 0;
        small = d.land; show(page.querySelector('[data-map]'));
      });
    }
    // Another language, at once and in the middle of a game too: the next drawing says everything anew. What is kept with the game is data; only the names that are words ("you", "player 2") and the bots of the next game change.
    function relabel(g) { const l = g.setup?.seats; if (!l) return; g.names = g.names.map((n, i) => l[i] && here(l[i]) ? person(l[i], i, g.people.length > 1) : n); }
    function mother() { const d = root.document?.documentElement; el.lang = W.lang; if (d) d.lang = W.lang; }
    function speak(lang) {
      W.use(lang); st.lang = W.lang; box0(() => keep.setItem(LANG, st.lang)); mother(); for (const p of st.set.seats) if (!here(p)) { delete p.name; delete p.she; }
      for (const g of [G(), st.kept]) if (g) { if (g.online) { if (client?.state.room) naming(g, client.state.room); } else relabel(g); g.say = g.no = ''; g.feed = []; g.cards = []; } if (st.trade) st.trade.note = ''; persist();
    }
    mother();
    const answer = (id, yes) => { if (atDoor()?.id !== id || Date.now() - rang.at < 400) return nudge(); const { ban } = st; st.ban = false; st.told = [...st.told || [], id]; ask(client.let(id, yes, !yes && ban).then(r => { if (!r.ok) st.told = st.told.filter(x => x !== id); return r; })); };
    const setPath = (path, v) => { const k = path.split('.'), last = k.pop(), o = k.reduce((a, x) => a[x], st); o[last] = v === 'true' ? true : v === 'false' ? false : v !== '' && !isNaN(v) ? +v : v; };
    const DO = {
      unroll(v) { const b = page.querySelector(`.zw[data-v="${v}"]`); if (b) root.OstojaScrolls.toggle(b, !Fx?.can(fx)); }, news() { st.aback = st.sheet === 'settings'; st.sheet = 'news'; draw(); }, ungreet() { st.greeted = false; }, greet() { if (!st.greeted) { st.greeted = true; return; } const n = [...(st.nick || '').trim()].slice(0, 16).join(''); if (n) { st.name = n; box0(() => keep.setItem(NAME, n)); } speak(st.lang); st.sheet = null; Lesson.begin(true); }, none() { nudge(); }, next() { if (dismiss()) run(); }, buildnotice: dismissBuild, linkby(v) { linkTo(v === 'near'); box0(() => keep.setItem(BY, v)); }, lookagain() { nearby.watch(false); }, goin(code) { ask(going.then(() => into().join(code, called_(), st.hue))); }, go(v) { hush(); if (v === 'online' && st.screen === 'menu') linkTo(!!nearby && box0(() => keep.getItem(BY)) === 'near'); st.from = st.screen; if (['menu', 'online', 'lobby'].includes(v)) st.host = false; if (['menu', 'rules'].includes(v) && !st.inside) turnSet(LAST); if (v === 'setup' && ['menu', 'saves'].includes(st.screen)) { st.host = false; turnSet(LAST); DO.seed(); st.medium = null; swapHue(0, st.hue); st.set.seats = st.set.seats.map(p => p.me || p.local ? p : { bot: p.bot ?? 2 }); } st.sheet = null; st.screen = v; }, back() { hush(); if (!G() && !restore()) return; st.screen = 'game'; st.sheet = null; if (G().s.over) return ended(); run(); }, sheet(v) { if (v === 'trade' && swapping()) return fairday(); if (v === 'trade' && !canTrade() || v === 'tales' && (G()?.veil || G()?.air)) return refuse(Extras.why(v)); if (v === 'trade') { st.trade = undefined; holdOn(true); } if (G() && !['settings', 'pause', 'build', 'quit', 'stats', 'moves', 'points', 'harvest'].includes(v) && !G().opening && G().mode?.kind !== 'zlodziej') G().mode = null; if (v === 'build') G().port = null; if (st.sheet === 'offer') st.apart = v === 'trade' ? null : asked()?.id; st.sheet = v; if (v === 'trade') rise(); }, close() { const s = st.sheet; if (s === 'name' && st.after === 'toset') { st.after = null; return DO.toset(); } if (s === 'unlearn') return DO.relearn(); if (s && s === st.aboutEdit) { st.aboutEdit = null; st.sheet = 'about'; return; } if (s === 'about' && st.screen === 'lobby') { st.sheet = 'terms'; return; } if (s === 'market') G().left = G().s.rolls.length; if (s === 'offer' || s === 'discard' || s === 'cover' || s === 'hello') return nudge(); if (s === 'trade') holdOn(false); if (s === 'trade' && G() && G().turn !== me) { G().waited = G().s.nextOffer - 1; G().until = null; } if (s === 'name') { st.after = null; st.seatName = null; } if (s === 'victim') G().mode.at = null; st.sheet = null; if (G() && st.screen === 'game') run(); },
      set(v) { const [p, x] = v.split('='); if (p === 'tab') return settingsTab(x); setPath(p, x); if (CHOICE[p]) settle(); if (p === 'set.costs' && x === 'wlasne') Costs.own(); if (p === 'set.scoring' && x === 'wlasne') Costs.values(); if (p === 'look.dice') { toss = true; box0(() => keep.setItem('ostoja.dice', x)); } if (p === 'look.time') show = 11; if (p === 'look.quality') { safe_(); easy = false; grade(x === 'ladna' ? 0 : 2); if (x === 'auto') box0(() => keep.removeItem(NICER)); st.finer = false; st.slower = ''; weigh(); } if (p === 'play.hints' && st.play.hints) Hints.reset(); if (['play.wait', 'play.list', 'play.notice'].includes(p) && G()) { G().cards = []; G().feed = []; } if (p === 'play.turns' && st.play.turns) buzz(); if (p === 'lang') speak(x); if (p === 'send') { box0(() => keep.setItem(SEND, st.send ? 'on' : 'off')); log?.flush?.(async () => {}); } }, size(v) { st.set.size = v; }, seed() { st.set.seed = 1 + Math.floor(Math.random() * 9999); },
      // the room of a game on this phone
      toroom() { hush(); st.host = false; st.sheet = null; widen(); st.screen = 'lobby'; }, add(spot) { st.adding = +spot; st.sheet = 'level'; }, level(i) { st.pick = +i; st.adding = null; st.sheet = 'level'; }, unseat(i) { unseat(+i); st.sheet = null; },
      seat(v) { const [i, k] = v.split('='), p = k === 'open' ? { open: 1, local: 1 } : { bot: +k }; st.sheet = null; if (st.inside) return ask(client.seat(+i, +k)); const at = i === 'new' ? seatAt(st.adding, p) : +i; st.adding = null; if (at < 1) return; const was = st.set.seats[at]; if (i !== 'new' && !(p.open && was.open)) st.set.seats[at] = p; if (p.open && !(i !== 'new' && was.open)) DO.nameseat(at); },
      // nine at the table and one at the door
      freeing() { st.freeing = true; }, unfree() { st.freeing = false; },
      vacate(v) {
        if (!st.freeing || !atDoor() || Date.now() - rang.at < 400) return nudge();
        const r = client.state.room, i = +v.slice(1), person = v[0] === 'p';
        if (taken(r) < MOST || (person ? i === r.host || !r.seats.some(s => s.who === i) : v[0] !== 'b' || r.seats[i]?.bot === undefined)) return nudge();
        st.freeing = false; ask(person ? client.out(i, false) : client.seat(i));
      },


      // colours: the window, and the choice
      hues(i) {
        const botSeat = st.inside ? st.sheet === 'seat' && !st.guest : st.sheet === 'level';
        st.botHue = botSeat && st.pick === +i; st.pick = +i; st.sheet = 'hue';
      },
      dye(v) {
        const h = +v;
        if (st.sheet === 'hue' && st.botHue) {
          const i = st.pick;
          if (!OstojaRoom.isHue(h)) return nudge();
          if (st.inside) { st.sheet = null; return ask(client.botHue(i, h)); }
          if (st.set.seats[i]?.bot === undefined || st.set.seats.some((s, k) => here(s) && st.set.hues[k] === h)) return nudge();
          swapHue(i, h); st.sheet = null; return;
        }
        if (st.inside) { st.sheet = null; return ask(client.hue(h).then(r => { if (r.ok) { likes(h); swapHue(0, h); } return r; })); }
        const i = st.sheet === 'name' ? st.seatName : st.pick; swapHue(i, h); if (st.set.seats[i].me) likes(h); if (st.sheet === 'hue') st.sheet = null;
      },
      // the games that wait
      load(key) {
        if (!games().some(x => x.key === key)) return;
        if (String(G()?.key) !== key) {
          let d;
          try { d = readSave(key); } catch { return fault('bad'); }
          if (!d) { if (!games().length) st.screen = 'menu'; return; }
          clearTimeout(G()?.timer); persist(); lay({ key, d });
        }
        DO.back();
      }, unsave(key) { st.pick = key; st.sheet = 'unsave'; },
      unsaved() {
        try { keep.removeItem(st.pick); } catch { return fault('bad'); }
        stock = null;
        if (G() && String(G().key) === st.pick) { clearTimeout(G().timer); st.game = null; recall(); }
        persist(); st.sheet = null;
        if (st.screen === 'saves' && !games().length) st.screen = 'menu';
      },
      // the camera reads the code of a room: OSTOJA:ABCDEF, as qr() writes it
      scan() {
        st.cam = null; st.sheet = 'scan'; const s = cam = OstojaScan.scan({ state: w => safely(() => { if (cam !== s) return; st.cam = w; draw(); }), found: text => {
          const code = /^OSTOJA:(\w{6})$/i.exec(String(text).trim())?.[1].toUpperCase(); if (cam !== s || !OstojaRoom.CODE.test(code || '')) return false; safely(() => { st.code = code; st.sheet = null; Snd?.fx('tap'); DO.enter(); draw(); }); return true;
        } });
      },
      // online: the room
      nameseat(i) { st.seatName = +i; st.nick = st.set.seats[i].name || +i === 0 && st.name || W.say('player.n', { n: +i + 1 }); st.sheet = 'name'; }, myname() { st.after = 'toset'; DO.rename(); }, toset() { DO.sheet('settings'); }, rename() { st.seatName = null; st.nick = st.name; st.sheet = 'name'; }, named() { const n = [...(st.nick || '').trim()].slice(0, 16).join(''), then = st.after; if (!n) { nudge('.nick'); el.querySelector?.('.nick')?.focus?.(); return; } if (st.seatName != null) { st.set.seats[st.seatName] = { ...st.set.seats[st.seatName], name: n }; st.seatName = st.sheet = null; return; } st.name = n; box0(() => keep.setItem(NAME, n)); st.sheet = st.after = null; if (st.inside) { if (begun()) st.renamed = true; else ask(client.name(called_())); } if (then && (!st.inside || then === 'toset')) DO[then](); },
      tojoin() { if (!st.name) { st.after = 'tojoin'; return DO.rename(); } st.screen = 'join'; }, enter() { ask(going.then(() => into().join(st.code, called_(), st.hue))); }, resume() { st.sheet = null; const s = saved(); if (s) linkTo(s.near); ask(going.then(() => into().resume())); }, host() { open(); }, quit() { quit(); }, launch() { ask(client.start()); },
      addbot(i) { ask(client.seat(+i, 2)); }, pick(i) { st.pick = +i; st.guest = client.state.room.seats[i].who || null; st.ban = false; st.sheet = 'seat'; }, free(i) { st.sheet = null; ask(client.seat(+i)); }, oust(id) { const { ban } = st; st.ban = false; st.sheet = null; ask(client.out(+id, ban)); },
      // the door: a tap that was meant for what lay there a moment ago, or for the one before, decides nothing
      letin(id) { answer(+id, true); }, shutout(id) { answer(+id, false); }, unask() { hush(); },
      roomset() { st.sheet = null; turnSet(NET); Object.assign(st.set, chosen(client.state.room.set)); st.host = 'set'; st.screen = 'setup'; }, setroom() { remember(); st.host = false; st.screen = 'lobby'; ask(client.set(chosen(st.set))); },
      copycode() { copyFor(client.state.code, 'copy'); },
      sharecode() { const code = client.state.code, text = W.say('room.invite', { code }), nav = root.navigator; if (!nav?.share) return void copyFor(text, 'share'); nav.share({ title: 'Ostoja', text }).catch(e => { if (e?.name !== 'AbortError') copyFor(text, 'share'); }); },
      start() { if (games().length >= Save.KEYS.length) st.screen = 'saves'; else { hush(); persist(); begin(true); } },      // the game on the table waits with the others; no place for one more: one has to go first
      openhand() {      // the phone is in the right hands: the doors swing open, the cards turn their faces up
        const g = G(), p = g.cover, sign = doorSign(p); me = p; g.veil = false; st.sheet = null; st.trade = undefined; st.picks = {}; Fx?.doors(fx, sign); setTimeout(() => Fx?.flip(hud.querySelectorAll?.('.hand .stack') || [])); run();
      }, newroom() { if (!st.name) { st.after = 'newroom'; return DO.rename(); } st.host = true; turnSet(NET); DO.seed(); st.screen = 'setup'; },
      roll() { if (G().turn === me && !G().veil && !roomPaused(G()) && G().s.phase === 'roll') { G().mode = G().port = null; act({ type: 'roll' }); } else refuse(Extras.why('roll')); }, end() { if (canAct() && G().s.phase === 'main') { Object.assign(G(), { mode: null, port: null }); act({ type: 'end' }); if (st.look.quality === 'auto' && st.finer && !st.sheet && !G().s.over && !G().lesson) { st.finer = false; box0(() => keep.setItem(NICER, 'asked')); st.sheet = 'finer'; } } else refuse(Extras.why('end')); }, finer() { st.sheet = null; if (st.look.quality === 'auto') { grade(0); weigh(); } if (G()) run(); }, aim(k) { aim(k); }, put() { put(); }, stop() { const g = G(); g.mode = null; run(); }, noport() { G().port = null; }, rob(t) { put(+t); }, accept(id) { respond({ type: 'accept', offer: +id }); }, refuse(id) { respond({ type: 'refuse', offer: +id }); }, cancel(id) { if (st.trade) st.trade.note = ''; act({ type: 'cancel', offer: +id }); }, skip() { st.sheet = null; act({ type: 'market', give: null, get: null }); }, fair() { const { give, get } = st.trade; st.sheet = null; act({ type: 'market', give: { [give]: 1 }, get: { [get]: 1 } }); },
      who(t) { const g = G(); if (g.lesson || (g.opening || g.mode) && !managePlayer(+t) || st.sheet && !['harvest', 'player'].includes(st.sheet)) { say(g.names[t]); g.tapped = true; return; } st.sheet = st.sheet === 'player' && st.seen === +t ? null : 'player'; st.seen = +t; st.kick = null; }, cant(k) { const g = G(), miss = M.missing(my(), R.cost(g.s)[k]); refuse(R.watching(g.s, me) ? W.say('no.won') : g.turn !== me ? W.say('no.build') : !R.acting(g.s) ? W.say('no.roll') : k === 'karta' && !Tales.deck() ? W.say('no.deck') : miss.length ? W.say('no.goods', { goods: list(Object.fromEntries(miss)) }) : W.say(`no.room.${k}`)); }, leave() { if (hot()) { shut(); G().veil = G().back = true; } st.screen = 'menu'; st.sheet = null; }, lose() { const g = G(); if (g.s.over) return; const points = g.hands.map((_, t) => R.points(g.s, t)); st.winner = points.map((_, t) => t).filter(t => t !== me).sort((a, b) => points[b] - points[a])[0]; g.s = { ...g.s, over: { reason: 'poddanie', points, winner: st.winner, best: [st.winner], ...g.s.tales ? { kronika: g.s.tales.map(t => t.kronika || 0) } : {} } }; st.sheet = null; st.screen = 'result'; persist(); Stats.save(); }, again() {      // the same people and settings on a new island. Online at once when everybody is still there, else the room opens, so that others can come
        const g = G(); if (g.online) return ask((async () => { const all = client.state.room.seats, same = all.every(s => s.bot !== undefined || s.here) && all.length; let r = await client.again(); if (r.ok) r = await client.set({ seed: 1 + Math.floor(Math.random() * 9999) }); return r.ok && same && client.state.room && taken(client.state.room) === same ? client.start() : r; })());
        turnSet(LAST); decided(); Object.assign(st.set, { hues: PLAIN }, JSON.parse(JSON.stringify(g.setup))); st.set.hues = whole(st.set.hues); st.game = null; DO.seed(); begin(true);
      }, past() { const d = Stats.last(); if (!d) return; hush(); clearTimeout(G()?.timer); st.game = relive(d, { g: G(), me }); me = d.me; st.winner = d.s.over.winner; st.sheet = null; st.screen = 'result'; }, home() { const { past, under } = G(); if (past) { st.game = under.g; me = under.me; st.sheet = null; st.screen = 'menu'; return; } if (G().online) { st.sheet = 'quit'; return; } decided(); st.game = null; st.screen = 'menu'; recall(); },
      // after a win: what somebody wants, and what the host (on one phone whoever holds it) decides
      roomskip() {
        const { s } = G(), p = st.seen;
        if (!managePlayer(p) || roomPaused(G()) || p !== s.turn || s.skipped) return;
        st.sheet = null; return ask(client.skip(p, s.round, s.start?.step));
      },
      roomout() {
        const id = managePlayer(st.seen);
        if (!id) return;
        if (st.kick !== id) { st.kick = id; return; }
        st.kick = null; st.sheet = null; return ask(client.out(id));
      },
      keepplayer() { st.kick = null; },
      vote(yes) { if (G().online) return ask(client.vote(yes === '1')); }, unwatch() { G().aware = true; },      // unwatch: whoever watches has read that they do
      goon() {
        const g = G(); if (g.online) return ask(client.on()); if (!more(g)) return; g.s = moved(R.proceed(g.s)); Object.assign(g, { rung: false, since: Date.now(), air: null, cards: [], feed: [], veil: hot() }); st.sheet = null; st.screen = 'game'; Extras.keep(g.s.last); persist(); show_(); run();
      },
      halt() { const g = G(); st.sheet = null; if (g.online) return ask(client.stop()); if (g.s.over) return decided(); g.s = R.stop(g.s); persist(); ended(); },
      give(k) { if (!my()[k]) return nudge(); st.trade.give = k; if (st.trade.get === k) st.trade.get = null; }, get(k) { if (st.trade.give === k) return nudge(); st.trade.get = k; },      // the market day
    };
    // ---- the parts that live in their own files: trade, tale cards, statistics
    const Fx = root.OstojaFx, Save = root.OstojaSave, ctx = { reports: () => !!Report.entry(), setRule: (k, v) => k === 'size' ? DO.size(v) : DO.set(`set.${k}=${v}`), inRoom: () => st.inside ? { s: client.state.room.set, n: taken(client.state.room), host: client.state.host, far: true } : { s: st.set, n: st.set.seats.length, host: true }, more, managePlayer, roomPaused, poll: () => client?.state.room?.ask, host: () => !!client?.state.host, st, G, my, me: () => me, R, M, NAMES, T, TEAM, MARKS, DYES, B, sq, btn, ic, pic, dom, cot, hue, card, cardEdges, cost, sw, seg, step, wide, lvl, botOf, face, hot, tell, things, stand, win, note, act, aim, field, settle, holdOn, respond, hidden, nudge, goods, refuse, say, words: W, esc, she, pts, free, clockNow, left: () => Extras.left(), view: () => V, sound: () => Snd, cards: (...a) => Trade.cards(...a), picker: (...a) => Trade.picker(...a), keep, head: v => History.head(v), gains: ev => History.keep(ev), takes: () => takes(), inGame: () => !!G() && ['game', 'result'].includes(st.screen) };
    const Crib = ctx.crib = root.OstojaCrib(ctx), Trade = root.OstojaTrade(ctx), Tales = root.OstojaTales(ctx), Stats = root.OstojaStats(ctx), Costs = root.OstojaCosts(ctx), Harvest = root.OstojaHarvest?.(ctx), Points = root.OstojaPoints?.(ctx), Player = root.OstojaPlayer?.(ctx), Extras = root.OstojaExtras(ctx), Hints = root.OstojaHints(ctx), History = root.OstojaHistory({ ...ctx, rolls: () => Stats.sheets.stats() }), Report = root.OstojaReport({ ...ctx, page, log, hide, server: report ? SERVER : '', model, arrived: () => { st.arrived = true; safely(draw); }, draw: () => safely(draw), set: v => DO.set(v), shut: () => DO.close(), fetch: typeof report === 'function' ? report : undefined }), Lesson = root.OstojaTutorial({ ...ctx, table, pictures, learnt: id => Hints.learnt(id), sit: p => { me = p; }, run: () => run(), put: () => put(), go: v => DO.go(v) });
    Object.assign(SHEETS, Trade.sheets, Tales.sheets, Stats.sheets, Costs.sheets, Harvest?.sheets, Points?.sheets, Player?.sheets, Extras.sheets, History.sheets, Report.sheets, Lesson.sheets); Object.assign(DO, Trade.actions, Tales.actions, Costs.actions, Crib.actions, Extras.actions, History.actions, Hints.actions, Report.actions, Lesson.actions);
    const safely = (fn, or) => { try { fn(); } catch (e) { log?.report('app', e); el.dataset.error = e.message; or?.(); } };
    const gone = { signal: off.signal };
    const Fields = root.OstojaFieldInfo?.(ctx); Object.assign(SHEETS, Fields?.sheets);
    const clack = (a, was, v) => { if (denied) return Snd?.fx('no'); if (a === 'none' || a === 'roll') return; const now = st.sheet; if (a === 'unroll' || a === 'set' && /=(true|false)$/.test(v)) return Snd?.fx(a === 'set' ? 'flip' : 'open'); Snd?.fx(a === 'cant' || a === 'aim' && !G()?.mode || now === 'fault' ? 'no' : a === 'openhand' || now && now !== was ? 'open' : was && !now && a !== 'aim' ? 'close' : 'tap'); };      // what a button sounds like: what it did
    for (const k of ['pointerup', 'touchend', 'click', 'keydown']) el.addEventListener(k, () => Snd?.touch(), { ...gone, capture: true, passive: true });      // sound may only begin with a touch
    const turnPassive = { ...gone, passive: true };
    for (const k of ['pointerdown', 'touchstart']) row.addEventListener(k, e => rowTouched(e, true), turnPassive);
    for (const k of ['wheel', 'click', 'keydown']) row.addEventListener(k, waitTurn, turnPassive);
    row.addEventListener('scroll', e => {
      if (e.target !== turnScroll() || e.target.scrollLeft === turnLeft) return;
      turnLeft = e.target.scrollLeft;
      waitTurn();
    }, { ...turnPassive, capture: true });
    for (const k of ['pointerdown', 'pointerup', 'wheel', 'keydown']) el.addEventListener(k, wakePort, { ...gone, capture: true, passive: true });
    el.addEventListener('pointerdown', e => { clearTimeout(diceTimer); diceTimer = 0; press(e); }, gone); el.addEventListener('touchstart', press, { ...gone, passive: true });
    // the finger is up: a touch that scrolls cancels its pointer while it is still down, so there only the touch itself counts
    for (const k of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) root.addEventListener?.(k, e => {
      rowTouched(e, false);
      if (k !== 'pointercancel' || e.pointerType !== 'touch') lifted();
      if (st.screen === 'game' && V && !box.hidden) checkDiceWarm();
    }, gone);
    root.addEventListener?.('blur', () => { resetTurn(); lifted(); }, gone);
    // A window that is closed goes in the very next frame; what the game then does (it goes on, everything is drawn anew) follows right after it
    const vanish = f => { const go = () => { if (closing === go) { closing = null; f(); } }; if (!root.requestAnimationFrame) return f(); closing = go; page.classList.add('off'); root.requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 150); };
    el.addEventListener('click', e => { e.stopPropagation(); finger = false; closing?.(); const b = e.target.closest('[data-a]'); if (!b || !el.contains(b)) return; const over = st.sheet === 'offer', on_ = !!b.closest?.('.ofw'); if (over && on_ && Date.now() - st.popped < TOUCH) return; if (over && !on_ && missed) { st.sheet = st.under ?? null; st.under = null; }      // an offer that has come under this very finger is not answered by it; and the button of the window it had not yet covered still does its work
      const [a, ...v] = b.dataset.a.split(':'), meant = !Lesson.on() || Lesson.lets(b.dataset.a); log?.step(`tap ${a}`); if (meter && root.requestAnimationFrame) root.requestAnimationFrame(() => meter?.tap(performance.now() - e.timeStamp)); const act = () => { const was = st.sheet, read = a !== 'next' && a !== 'buildnotice' && dismiss(); denied = false; safely(() => meant ? DO[a](v.join(':')) : Lesson.back(), () => { if (G() && st.screen === 'game') { refuse(textOf('bad')); run(); } }); if (read) run(); if (over && !on_) safely(rise); safely(() => { draw(); clack(a, was, v.join(':')); }); }; if (meant && a === 'close' && st.sheet && !['offer', 'discard', 'cover', 'unsave'].includes(st.sheet)) { const shut = st.sheet; vanish(() => st.sheet === shut ? act() : draw()); } else act(); }, gone);      // whatever goes wrong in a button, the screen is drawn and says so
    el.addEventListener('change', e => { if (['look.text', 'set.more'].includes(e.target.dataset?.range)) draw(); if (e.target.classList?.contains('rfile')) void Report.picked(e.target.files[0]); }, gone);      // the finger let go: what is measured (the outlines beside the words) follows the new size
    el.addEventListener('input', e => { if (e.target.dataset.range) { const v = +e.target.value, bar = e.target.parentNode, t = bar.parentNode?.querySelector?.('.sv'); setPath(e.target.dataset.range, v); settle(); bar.style.setProperty('--v', way(v, +e.target.min)); if (t) t.textContent = amount(e.target.dataset.range, v); if (e.target.dataset.range === 'look.text') { el.style.setProperty('--ts', SIZES[v]); e.target.setAttribute?.('aria-valuetext', amount('look.text', v)); } Snd?.update(); const own = { 'sound.ui': 'tap', 'sound.fx': 'hammer' }[e.target.dataset.range]; if (own) Snd?.fx(own); } if (e.target.classList.contains('rtx')) Report.typed(e.target); if (e.target.classList.contains('nick')) st.nick = e.target.value; if (e.target.classList.contains('code')) { const was = st.code.length; st.code = e.target.value = [...e.target.value.toUpperCase()].filter(c => OstojaRoom.LETTERS.includes(c)).slice(0, LENGTH).join(''); if ((was === LENGTH) !== (st.code.length === LENGTH)) draw(); } }, gone);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && ['nick', 'code'].includes(e.target.className)) safely(() => { if (e.target.className === 'nick') st.sheet === 'hello' ? DO.greet() : DO.named(); else if (st.code.length === LENGTH && !seeking()) DO.enter(); draw(); }); if (e.key === 'Escape') safely(() => { if (Lesson.on()) DO[st.sheet === 'unlearn' ? 'relearn' : 'unlearn'](); else if (Extras.closemoveharvest()) e.preventDefault?.(); else if (Report.back() || Crib.back()); else if (st.sheet) DO.close(); else if (message()) DO.next(); else if (G()?.mode && !G().opening) DO.stop(); draw(); }); }, gone);
    root.addEventListener?.('resize', () => { fit(); snug(); centreTurn(); const map = page.querySelector('[data-map]'); if (map) draw(); }, gone);
    root.document?.addEventListener?.('visibilitychange', () => { Snd?.rest(root.document.hidden); if (root.document.hidden) { if (artJob && !artJob.ready) stopArt(); V?.pause?.(); resetTurn(); meter?.rest(); safe_(); } else { daring(); centreTurn(); draw(); } timing(); persist(); Extras.awake(); if (root.document.hidden) lifted(); else client?.wake(); }, gone); root.addEventListener?.('online', () => { client?.wake(); mail(); }, gone);
    const end = () => { stopArt(); clearTimeout(diceTimer); resetTurn(); safe_(); if (small) small.width = small.height = 0; clearInterval(pulse); cam?.stop(); cam = null; Extras.end(); clearPortTimer(); off.abort(); leaving = true; Object.values(clients).forEach(c => c.close()); nearby?.watch(false); [tick, film, post].forEach(clearInterval); clearTimeout(lift); clearTimeout(unflash); clearTimeout(st.game?.timer); clearTimeout(bell); noticeMotion?.cancel(); dice?.stop(); Fx?.stop(fx); Snd?.end(); st.game = null; el.querySelectorAll('canvas').forEach(c => { c.width = 0; }); el.innerHTML = ''; };      // gives the memory back
    const app = { st, DO, clock: clockNow, beep: () => Snd?.fx('tap'), end, begin, aim, draw, near, get V() { return V; }, free, tap, play, run, back: () => Extras.closemoveharvest() || Report.back() || Crib.back() }; safely(() => { recall(); if (at === 'game') restore(); if (at !== 'menu') st.screen = at; demo?.(app); if (hello) st.sheet = 'hello'; else if (greet && at === 'menu' && Lesson.open()) Lesson.begin(true); draw(); }); app.after?.(); mail(); return app;
  }
  root.OstojaApp = { mount, picture, seaAt, qrOf, LEVELS };
})(globalThis);
