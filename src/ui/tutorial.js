// The tutorial (PLAN 183): a small island on the real game screen, with the real rules, but with the dice and the two bots settled beforehand, so that every step works out. The player does everything; what is meant now is lit up,
// anything else only points back to the plate with the sentence. One thing at a time: the step that is on is read from the game itself (done), so nothing can fall out of step with it.
// At the end two pages: with whom one can play, and the settings worth knowing. It starts by itself at the very first start (once more if the app was closed in the middle), later from the rules. It is never saved, and what lay on the table before comes back.
(root => {
  root.OstojaTutorial = c => {
    const { st, G, my, me, R, M, B, ic, btn, win, keep } = c, W = c.words.say, KEY = 'ostoja.lesson', GOODS = M.GOODS;
    // ---- the island: rows of fields as [q, r, what, number, picture, shore], and who has built where before the player comes in, in the order of the opening
    const CELLS = [[1, 0, 'owce', 10, 0, 'plaza'], [3, 0, 'gory', 5, 0, 'klif'], [5, 0, 'zboze', 6, 0, 'skarpa'], [0, 1, 'zboze', 4, 1, 'plaza'], [2, 1, 'las', 8, 1], [4, 1, 'glina', 9, 0], [6, 1, 'pust', 0, 0, 'klif'], [1, 2, 'gory', 11, 1, 'klif'], [3, 2, 'owce', 3, 1], [5, 2, 'zboze', 10, 0, 'skarpa'], [2, 3, 'glina', 6, 0, 'skarpa'], [4, 3, 'las', 5, 3, 'klif']];
    const isle = () => ({ seed: 1, size: 'srednia', shape: 'wyspa', deal: 'rowny', cells: CELLS.map(([q, r, t, n, v, shore]) => ({ q, r, t, n, v, ...shore ? { shore } : {} })), ports: [{ q: 1, r: 0, e: 'NW', good: 'zboze', rate: 2 }, { q: 5, r: 2, e: 'E', good: null, rate: 3 }, { q: 2, r: 3, e: 'SW', good: null, rate: 3 }], roads: [], houses: [] });
    const corner = (q, r, i) => M.cornerId({ q, r }, i), edge = (q, r, e) => M.edgeId({ q, r }, e);
    const STAND = [corner(2, 1, 5), edge(0, 1, 'NE'), corner(3, 0, 1), edge(5, 0, 'NW'), corner(6, 1, 1), edge(6, 1, 'E'), corner(0, 1, 4), edge(0, 1, 'W'), corner(1, 2, 3), edge(1, 2, 'SW')], EXTRA = { glina: 1, owce: 1 }, HANDS = [{}, { zboze: 2, owce: 1 }, { gory: 1, glina: 1 }];
    // EXTRA: comes with the first goods of the second village, so that everything after it can be paid, but for the grain of the third one: that is what the trade is for. SHORT: my goods on the market day, a grain short of a town. LATER: my goods when "a few turns have passed": a town and a card. SHOWN: the cards told about; the first is the one on top of the deck.
    const SHORT = { gory: 4, zboze: 1, owce: 1, las: 1 }, LATER = { gory: 4, zboze: 3, owce: 1, las: 1 }, SHOWN = ['wozy', 'drogowcy', 'danina'], ISLE = CELLS.map(([q, r, t, n]) => ({ q, r, t, n })), OWN = corner(2, 1, 5), SECOND = corner(2, 1, 1);      // SECOND: between 8, 9 and 5
    const FRIEND = 1, MINE = [3, 5], SEVEN = [3, 4];      // the bot that agrees to the trade and has the next turn; what I roll, what that bot rolls

    // ---- the steps. place: the only place to build on; hint: the hint of the first game (hints.js) that is learnt with it; done: is it over; view: { say, lit: the buttons that are meant (and nothing else answers), ok: more that may be tapped, next: only read, with a button to go on, more: a picture under the sentence, signs: what is shown on the island, glow: lit up without being a button to tap now }
    // Three of the sentences call the player by name (*.you), when there is one.
    const read = () => G().lesson.read, line = (key, lit = [], more) => ({ say: st.name && c.words.has(`lesson.${key}.you`) ? W(`lesson.${key}.you`, { ...more, name: c.esc(st.name) }) : W(`lesson.${key}`, more), lit }), word = (key, more = () => {}) => ({ view: () => { const { say, ...rest } = more() || {}; return { ...line(key, [], say), ...rest, next: true }; }, done: (s, i) => read() === i });
    const house = n => s => s.map.houses.filter(h => h.team === 0).length >= n, roads = n => s => s.map.roads.filter(r => r.team === 0).length >= n;
    // A place is tapped, then Build; that button has a sentence of its own only the first time. A thing from the list: hammer and row under one sentence, but for the first thing built (pick).
    const put = (key, signs, first) => () => G().mode?.at ? line(first ? 'put' : key, ['put']) : { ...line(key), signs }, build = (kind, key, { signs, pick = key } = {}) => () => G().mode ? put(`${key}.where`, signs)() : st.sheet === 'build' ? line(pick, [kind === 'karta' ? 'buy' : `aim:${kind}`]) : line(key, ['sheet:build']);
    // ---- what a step shows on the island: { fields: fields that shine, goods: with the picture of what they give, nums: with their number, large, n: how many of it, home: a corner, ringed unless there is n, that the pictures keep clear of, near: crosses where no village may stand }
    const touching = id => ISLE.filter(f => [0, 1, 2, 3, 4, 5].some(i => M.cornerId(f, i) === id)), victory = () => ({ n: R.points(G().s, 0), v: M.POINTS.wies });
    // How many of the 36 pairs of two dice give each sum: the wooden bars of the statistics.
    const odds = () => { const l = Array.from({ length: 11 }, (_, i) => i + 2), ways = v => 6 - Math.abs(7 - v); return `<div class="lodds" aria-hidden="true"><div class="chart">${l.map((v, i) => `<div class="col"><i class="bar" style="height:${ways(v) / 6 * 100}%;--at:${i * 37}px"></i></div>`).join('')}</div><div class="nums">${l.map(v => `<div><b class="${v === 6 || v === 8 ? 'hot' : ''}">${v}</b></div>`).join('')}</div></div>`; };
    const tale = l => `<ul class="lways lcards">${l.map(k => `<li><div class="tc mini"><i class="p-tk-lupek-${k}"></i></div><p><b>${W(`card.${k}`)}</b>${W(`card.${k}.text`)}</p></li>`).join('')}</ul>`;
    function signs(V) {
      if (!on() || aside() || G().air || G().rolling) return ''; const w = view().signs; if (!w) return ''; const out = [], { corners, edges } = M.graph(G().s.map), h = corners.get(w.home), at = p => `style="${V.pos(p.x, p.y)}"`;
      for (const f of w.fields || []) { const x = f.q / 2 + .5, y = f.r * .54 + .36; out.push(`<i class="hexa lhex" style="${V.pos(x, y)};width:${V.W}px;height:${V.W * .72}px"></i>`); if (w.nums) out.push(`<div class="sign lnum" ${at({ x: x + (x - h.x) * .2, y: y + (y - h.y) * .2 })}>${f.n}</div>`); if (w.goods && f.t !== 'pust') out.push(`<div class="sign lgood" ${at(h ? { x: x + (x - h.x) * .3, y: y + (y - h.y) * .3 } : { x, y: y - .17 })}>${c.pic(`g-${f.t}`)}${w.n ? `<b>×${w.n}</b>` : ''}</div>`); }
      if (h && !w.n) out.push(`<i class="hole miasto still here" ${at(h)}><i></i></i>`);
      if (w.near) { const taken = new Set(G().s.map.houses.map(h => M.cornerId(h, h.c))); for (const p of corners.values()) if (!taken.has(p.id) && p.edges.some(k => { const e = edges.get(k); return taken.has(e.a === p.id ? e.b : e.a); })) out.push(`<div class="sign lnear" ${at(p)}>${ic('krzyzyk')}</div>`); }
      return out.join('');
    }
    const offer = () => G().s.offers.find(o => o.from === 0), refused = o => !!o && o.to.every(p => o.answers[p] === 'nie');
    // The one trade that is meant: a wood for a grain. Anything else may be put on the counter and offered too; the bots say no and the stall is laid open again (tick).
    const GIVE = 'las', GET = 'zboze', one = (o, k) => Object.entries(o || {}).filter(x => x[1]).join() === `${k},1`, meant = o => one(o.give, GIVE) && one(o.get, GET);
    function trade() {
      const o = offer(), t = st.trade?.gracze || { give: {}, get: {} }; if (st.sheet !== 'trade') return line('trade', ['sheet:trade']);
      if (!o || refused(o)) {
        const over = side => Object.entries(t[side]).filter(([k, n]) => n > (k === { give: GIVE, get: GET }[side] ? 1 : 0)).map(([k]) => `minus:gracze:${side}:${k}`), ok = ['give', 'get'].flatMap(side => [...GOODS, 'any'].flatMap(k => [`plus:gracze:${side}:${k}`, `minus:gracze:${side}:${k}`])), bare = ![t.give, t.get].some(x => Object.keys(x).length);
        const v = t.get[GIVE] ? line('less', [`minus:gracze:get:${GIVE}`]) : !t.give[GIVE] ? line(o && bare ? 'no' : 'give', [`plus:gracze:give:${GIVE}`], { who: G().names[FRIEND] }) : !t.get[GET] ? line('want', [`plus:gracze:get:${GET}`]) : meant(t) ? line('offer', ['swap']) : line('less', [...over('give'), ...over('get')]);
        return { ...v, ok: [...ok, 'swap', 'wipe'] };
      }
      return R.named(o.answers[FRIEND]?.give) ? line('take', [`take:${o.id}:${FRIEND}`], { who: G().names[FRIEND] }) : line('wait');
    }
    // Market day: first the costs are looked at (the hammer with the question mark), where a town lacks one grain; that is what the bank then gives for a wood.
    function swap() {
      const t = st.trade || {}, l = G().lesson; if (st.crib) { l.crib = true; return line('crib.in', ['uncrib']); } if (!l.crib) return line('crib', ['crib:market']);
      return t.give !== GIVE ? line('swap', [`give:${GIVE}`]) : t.get !== GET ? line('swap', [`get:${GET}`]) : line('swap.go', ['fair']);
    }
    // What things cost: the hammer opened, read, closed.
    const costs = () => { const l = G().lesson, open = st.sheet === 'build'; if (open) l.costs = true; return !!l.costs && !open; };
    // A few turns later: my turn again, with enough for a town and a card (the same time of day).
    const short = () => { const g = G(), hands = g.s.hands.map((h, i) => i ? h : { ...SHORT }); g.s = { ...g.s, hands, known: hands }; };
    const later = () => { const g = G(), hands = g.s.hands.map((h, i) => i ? h : { ...LATER }); g.s = { ...g.s, turn: 0, phase: 'main', round: g.s.round + 4, fair: false, offers: [], undo: null, last: [], hands, known: hands }; };
    const STEPS = [
      word('goal'),
      word('fields', () => ({ signs: { fields: ISLE, goods: true } })),
      word('corner', () => ({ signs: { fields: touching(OWN), goods: true, home: OWN } })),
      word('why', () => { const [a, b, c] = touching(SECOND).map(f => f.n).sort((x, y) => Math.abs(7 - x) - Math.abs(7 - y) || y - x); return { say: { a, b, c }, signs: { fields: touching(SECOND), nums: true, home: SECOND } }; }),
      { place: SECOND, hint: 'place', done: house(2), view: put('village', { near: true }, true), after() { const g = G(), more = h => Object.fromEntries(GOODS.flatMap(k => (h[k] || 0) + (EXTRA[k] || 0) ? [[k, (h[k] || 0) + (EXTRA[k] || 0)]] : [])); g.s = { ...g.s, hands: g.s.hands.map((h, i) => i ? h : more(h)) }; } },
      { place: edge(2, 1, 'E'), done: roads(2), view: put('road') },
      { hint: 'roll', done: s => s.phase === 'main', view: () => line('roll', ['roll']) },
      word('goods', () => ({ signs: { fields: ISLE.filter(f => f.n === 8), goods: true }, more: `<p>${W('lesson.points')}</p>`, glow: ['sheet:points'] })),
      word('odds', () => ({ more: odds(), signs: { fields: ISLE.filter(f => f.n === 6 || f.n === 8) } })),
      { place: edge(3, 2, 'NE'), hint: 'build', done: roads(3), view: build('droga', 'build', { pick: 'build.pick' }) },
      { done: costs, view: () => st.sheet === 'build' ? line('costs.in', ['close']) : line('costs', ['sheet:build']) },
      { hint: 'trade', done: s => !!s.hands[0][GET], view: trade, after() { st.sheet = null; st.trade = undefined; } },
      { place: corner(3, 2, 1), done: house(3), view: build('wies', 'second', { signs: { near: true } }) },
      { hint: 'end', done: s => s.turn !== 0, view: () => line('end', ['end'], victory()) },
      { done: s => s.phase === 'market' && s.pending.join() === '0', view: () => line('others', [], { who: G().names[G().turn] }), after: short },
      word('seven', () => ({ say: { n: R.HAND } })),
      { done: s => s.phase !== 'market', view: swap, after: later },
      { place: SECOND, done: s => s.map.houses.some(h => h.team === 0 && h.kind === 'miasto'), view: build('miasto', 'town') },
      word('double', () => ({ say: { n: M.POINTS.miasto }, signs: { fields: touching(SECOND), goods: true, home: SECOND, n: 2 } })),
      word('cards', () => ({ more: tale(SHOWN) })),
      { done: s => Object.values(s.tales[0]).some(Boolean), view: build('karta', 'card') },
      word('card.got', () => ({ more: tale(SHOWN.slice(0, 1)), glow: ['sheet:tales'] })),
      word('win', () => ({ say: victory() })), word('awards'),
    ];

    const on = () => !!G()?.lesson && st.screen === 'game', step = () => STEPS[G().lesson.at], view = () => step()?.view() ?? { say: '', lit: [] }, aside = () => ['unlearn', 'lesson'].includes(st.sheet);
    // Goes on when the game has got there; not while dice or goods are in the air.
    function tick() {
      if (!on() || aside()) return; const g = G(), l = g.lesson; if (g.air || g.rolling) return; if (step()?.view === trade && st.trade && refused(offer())) st.trade.make = true;
      while (step()?.done(g.s, l.at)) { const { hint, after } = step(); if (hint) c.learnt(hint); after?.(); l.at++; } if (!step()) { st.sheet = 'lesson'; l.page = 0; }
    }
    const waits = () => { if (!on()) return false; tick(); return aside() || !!view().next; };      // the game stands still: something is to be read
    const only = l => { const p = on() && step()?.place; return p ? l.filter(x => x.id === p) : on() ? [] : l; };

    // ---- taps. lets: is this button meant now; back: it is not, so the plate is pointed at
    const ALWAYS = ['learn', 'unlearn', 'relearn', 'learnt', 'page'], lets = a => { if (ALWAYS.includes(a.split(':')[0]) || a === 'sheet:settings' || ['settings', 'name', 'report'].includes(st.sheet)) return true; if (aside()) return a === 'close' && st.sheet === 'unlearn'; const v = view(); return v.lit.includes(a) || !!v.ok?.includes(a); };
    const back = () => { if (G().mode) c.view()?.whole(true); c.nudge('.lesson'); };      // the place may have been moved off the screen
    function tap(x, y, reach) {      // on the island, in field widths
      const g = G(), p = !aside() && g.mode?.places[0]; if (!p || Math.hypot(p.x - x, p.y - y) > reach) return back(); g.mode.at = p; if (!st.play.confirm && !g.opening) c.put();
    }

    // ---- the others and the dice
    function think(p) {
      const { phase, offers } = G().s, o = offers.find(x => x.to.includes(p) && !x.answers[p]);
      return { player: p, ...phase === 'roll' ? { type: 'roll' } : phase === 'market' ? { type: 'market', give: null, get: null } : o ? { type: p === FRIEND && meant(o) ? 'accept' : 'refuse', offer: o.id } : { type: 'end' } };
    }
    function fate(s, move) {      // the state from which this roll falls as it should; every other move as it is
      if (!on() || move.type !== 'roll') return s; const want = (move.player === 0 ? MINE : SEVEN).join();
      for (let rng = 1; rng < 5000; rng++) if (R.apply({ ...s, rng }, move).dice.join() === want) return { ...s, rng }; return s;
    }

    // ---- what is on the screen: the plate with the sentence, over a window too; and the light around what is meant
    const skip = () => btn('unlearn', W('lesson.skip'), 'lskip');
    const plate = over => { if (!on() || aside() || over !== ['trade', 'market'].includes(st.sheet)) return ''; const v = view(); return `<div class="lesson${st.sheet === 'trade' ? ' high' : ''}${st.crib ? ' over' : ''} pn pn-maly" role="status"><p>${v.say}</p>${v.more || ''}<div class="lgo">${skip()}${v.next ? B('off', 'learn', W('next')) : ''}</div></div>`; };
    function light(layers) {
      const lit = on() && !aside() && !G().air && !G().rolling ? [...view().lit, ...view().glow || []] : [];
      for (const l of layers) for (const e of l.querySelectorAll?.('[data-a]') || []) e.classList.toggle('here_', lit.includes(e.dataset.a));
    }
    const row = (icon, title, text) => `<li>${ic(icon)}<p><b>${title}</b>${text}</p></li>`;
    const PAGES = [
      () => win(W('lesson.ways'), `<p class="note">${W('lesson.ways.how')}</p>${B('off', 'page:1', W('next'))}${skip()}`, false),
      () => win(W('lesson.sets'), `<p class="note">${W('lesson.sets.where')}</p><ul class="lways">${row('zasady', W('pace'), W('lesson.pace'))}${row('zasady', W('listed'), W('lesson.listed'))}${row('zasady', W('text'), W('lesson.text'))}${row('pedzel', W('quality'), W('lesson.quality'))}${row('nuta', W('set.sound'), W('lesson.sound'))}</ul>${B('off', 'learnt:setup', `${ic('k-nowa')}${W('menu.new')}`)}${btn('learnt:menu', W('menu'), 'lskip')}`, false),
    ];
    const sheets = {
      lesson: () => PAGES[G().lesson.page](),
      unlearn: () => win(W('lesson.ask'), `<p class="note">${W('lesson.note')}</p><div class="two">${B('on', 'relearn', `${ic('k-nie')}${W('no')}`)}${B('off', 'learnt:menu', `${ic('k-pomin')}${W('skip')}`)}</div>`, false),
    };

    // ---- beginning and end. The word on the phone: 1 = begun by itself and not finished, so once more at the next start; 2 = that was it; done
    const mark = v => { try { keep.setItem(KEY, v); } catch { /* at worst it begins once more */ } }, kept = () => { try { return keep.getItem(KEY); } catch { return null; } };
    function begin(first) {
      if (first) mark(kept() === '1' ? '2' : '1'); const under = { g: G(), me: me() }, bots = root.OstojaRoom.botNames(2, [], undefined, c.words.lang); clearTimeout(G()?.timer); c.sit(0);
      let s = R.create({ map: isle(), players: 3, target: 10, tales: true, awards: true, market: true, loose: true }); STAND.forEach((place, i) => { s = R.apply(s, { type: 'build', player: s.turn, kind: i % 2 ? 'droga' : 'wies', place }); }); s = { ...s, hands: HANDS, known: HANDS, deck: [...s.deck, SHOWN[0]], undo: null, last: [] };
      st.game = c.table({ lesson: { at: 0, page: 0, read: -1, under }, s, levels: [2, 2, 2], names: [W('you'), ...bots.map(b => b.name)], people: [0], hues: st.set.hues.slice(0, 3), log: [], setup: { seats: [{ me: 1 }, ...bots.map(b => ({ bot: 2, ...b }))] } });
      st.trade = st.reply = undefined; st.picks = {}; st.sheet = null; st.screen = 'game'; c.pictures(); setTimeout(c.run);
    }
    const actions = {
      learn() { const l = G().lesson; l.read = l.at; tick(); c.run(); }, page(n) { G().lesson.page = +n; }, tutorial() { begin(false); },
      unlearn() { if (st.sheet === 'unlearn') return; G().lesson.was = st.sheet; st.sheet = 'unlearn'; }, relearn() { st.sheet = G().lesson.was; c.run(); },
      learnt(to) { const { under } = G().lesson; mark('done'); clearTimeout(G().timer); st.game = under.g; c.sit(under.me); st.trade = st.reply = undefined; st.picks = {}; st.sheet = null; st.screen = 'menu'; if (to === 'setup') c.go('setup'); },
    };
    return { on, tick, waits, only, lets, back, tap, think, fate, plate, light, signs, begin, open: () => kept() === '1', sheets, actions };
  };
})(globalThis);
