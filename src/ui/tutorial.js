// The tutorial (PLAN 183): a small island on the real game screen, with the real rules, but with the dice and the two bots settled beforehand, so that every step works out. The player does everything; what is meant now is lit up,
// anything else only points back to the plate with the sentence. One thing at a time: the step that is on is read from the game itself (done), so nothing can fall out of step with it.
// At the end two pages: with whom one can play, and the settings worth knowing. It starts by itself at the very first start (once more if the app was closed in the middle), later from the rules. It is never saved, and what lay on the table before comes back.
(root => {
  root.OstojaTutorial = c => {
    const { st, G, my, me, R, M, B, ic, btn, win, keep } = c, W = c.words.say, KEY = 'ostoja.lesson', GOODS = M.GOODS;
    // The opening follows the usual snake order. The first and last seats are the player's.
    const CELLS = [[1, 0, 'owce', 10, 0, 'plaza'], [3, 0, 'gory', 5, 0, 'klif'], [5, 0, 'zboze', 6, 0, 'skarpa'], [0, 1, 'zboze', 10, 1, 'plaza'], [2, 1, 'las', 8, 1], [4, 1, 'glina', 9, 0], [6, 1, 'pust', 0, 0, 'klif'], [1, 2, 'gory', 11, 1, 'klif'], [3, 2, 'owce', 3, 1], [5, 2, 'zboze', 10, 0, 'skarpa'], [2, 3, 'glina', 6, 0, 'skarpa'], [4, 3, 'las', 5, 3, 'klif']];
    const isle = () => ({ seed: 1, size: 'srednia', shape: 'wyspa', deal: 'rowny', cells: CELLS.map(([q, r, t, n, v, shore]) => ({ q, r, t, n, v, ...shore ? { shore } : {} })), ports: [{ q: 1, r: 0, e: 'NW', good: 'las', rate: 2 }, { q: 5, r: 2, e: 'E', good: null, rate: 3 }, { q: 2, r: 3, e: 'SW', good: null, rate: 3 }], roads: [], houses: [] });
    const corner = (q, r, i) => M.cornerId({ q, r }, i), edge = (q, r, e) => M.edgeId({ q, r }, e);
    const FIRST = corner(2, 1, 1), SECOND = corner(2, 1, 5), HARBOUR = corner(1, 0, 5), FIRST_ROAD = edge(2, 1, 'E'), SECOND_ROAD = edge(0, 1, 'NE');
    const OPENING = [[FIRST, FIRST_ROAD], [corner(3, 0, 1), edge(5, 0, 'NW')], [corner(6, 1, 1), edge(6, 1, 'E')], [corner(0, 1, 4), edge(0, 1, 'W')], [corner(1, 2, 3), edge(1, 2, 'SW')], [SECOND, SECOND_ROAD]];
    const STARTER = { las: 2, glina: 1, gory: 1 }, SHOWN = ['wozy', 'drogowcy', 'danina'], ISLE = CELLS.map(([q, r, t, n]) => ({ q, r, t, n }));
    const FRIEND = 1, ROLLS = [[[3, 5], [2, 4], [3, 5]], [[2, 3], [2, 3], [3, 4]], [[4, 6], [2, 3], [4, 5]], [[3, 5]]];

    // ---- the steps. place: the only place to build on; hint: the hint of the first game (hints.js) that is learnt with it; done: is it over; view: { say, lit: the buttons that are meant (and nothing else answers), ok: more that may be tapped, next: only read, with a button to go on, more: a picture under the sentence, signs: what is shown on the island, glow: lit up without being a button to tap now }
    // Three of the sentences call the player by name (*.you), when there is one.
    const read = () => G().lesson.read, line = (key, lit = [], more) => ({ say: st.name && c.words.has(`lesson.${key}.you`) ? W(`lesson.${key}.you`, { ...more, name: c.esc(st.name) }) : W(`lesson.${key}`, more), lit }), word = (key, more = () => {}) => ({ view: () => { const { say, ...rest } = more() || {}; return { ...line(key, [], say), ...rest, next: true }; }, done: (s, i) => read() === i });
    const house = n => s => s.map.houses.filter(h => h.team === 0).length >= n, roads = n => s => s.map.roads.filter(r => r.team === 0).length >= n;
    // A place is tapped, then Build; that button has a sentence of its own only the first time. A thing from the list: hammer and row under one sentence, but for the first thing built (pick).
    const put = (key, signs, first) => () => G().mode?.at ? line(first ? 'put' : key, ['put']) : { ...line(key), signs }, build = (kind, key, { signs, pick = key } = {}) => () => G().mode ? put(`${key}.where`, signs)() : st.sheet === 'build' ? line(pick, [kind === 'karta' ? 'buy' : `aim:${kind}`]) : line(key, ['sheet:build']);
    // ---- what a step shows on the island: { fields: fields that shine, goods: with the picture of what they give, n: how many of it, home: a corner, ringed unless there is n, that the pictures keep clear of, near: crosses where no village may stand }
    const touching = id => ISLE.filter(f => [0, 1, 2, 3, 4, 5].some(i => M.cornerId(f, i) === id)), victory = () => ({ n: R.points(G().s, 0), v: M.POINTS.wies });
    function showNumbers() {
      const { x, y } = M.graph(G().s.map).corners.get(FIRST), V = c.view();
      V?.look(x, y, 104 / V.W, true);
    }
    // How many of the 36 pairs of two dice give each sum: the wooden bars of the statistics.
    const odds = () => { const l = Array.from({ length: 11 }, (_, i) => i + 2), ways = v => 6 - Math.abs(7 - v); return `<div class="lodds" aria-hidden="true"><div class="chart">${l.map((v, i) => `<div class="col"><i class="bar" style="height:${ways(v) / 6 * 100}%;--at:${i * 37}px"></i></div>`).join('')}</div><div class="nums">${l.map(v => `<div><b class="${v === 6 || v === 8 ? 'hot' : ''}">${v}</b></div>`).join('')}</div></div>`; };
    const tale = l => `<ul class="lways lcards">${l.map(k => `<li><div class="tc mini"><i class="p-tk-lupek-${k}"></i></div><p><b>${W(`card.${k}`)}</b>${W(`card.${k}.text`)}</p></li>`).join('')}</ul>`;
    function signs(V) {
      if (!on() || aside() || G().air || G().rolling) return ''; const w = view().signs; if (!w) return ''; const out = [], { corners, edges } = M.graph(G().s.map), h = corners.get(w.home), at = p => `style="${V.pos(p.x, p.y)}"`;
      for (const f of w.fields || []) { const x = f.q / 2 + .5, y = f.r * .54 + .36; out.push(`<i class="hexa lhex" style="${V.pos(x, y)};width:${V.W}px;height:${V.W * .72}px"></i>`); if (w.goods && f.t !== 'pust') out.push(`<div class="sign lgood" ${at(h ? { x: x + (x - h.x) * .3, y: y + (y - h.y) * .3 } : { x, y: y - .17 })}>${c.pic(`g-${f.t}`)}${w.n ? `<b>×${w.n}</b>` : ''}</div>`); }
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
    // Market day: first the costs are looked at (the open book), where a town lacks one grain; that is what the bank then gives for a wood.
    function swap() {
      const t = st.trade || {}, l = G().lesson; if (st.crib) { l.crib = true; return line('crib.in', ['uncrib']); } if (!l.crib) return line('crib', ['crib:market']);
      return t.give !== GIVE ? line('swap', [`give:${GIVE}`]) : t.get !== GET ? line('swap', [`get:${GET}`]) : line('swap.go', ['fair']);
    }
    const costs = () => { const l = G().lesson, open = st.sheet === 'build'; if (open) l.costs = true; return !!l.costs && !open; };
    const closeTrade = () => { st.sheet = null; st.trade = undefined; c.holdOn(false); };
    const ownTurn = (s, n) => s.round === n && s.turn === 0;
    const roll = (round, key = 'roll') => ({ done: s => ownTurn(s, round) && s.phase === 'main', view: () => ownTurn(G().s, round) ? line(key, ['roll']) : line('others', [], { who: G().names[G().turn] }) });
    const end = (key = 'end') => ({ done: s => s.turn !== 0, view: () => line(key, ['end'], victory()) });
    const built = (kind, key, place, done, more = {}) => ({ place, done, view: build(kind, key, more) });
    function starter() {
      const g = G(), hand = { ...g.s.hands[0] };
      for (const [k, n] of Object.entries(STARTER)) hand[k] = (hand[k] || 0) + n;
      const hands = g.s.hands.map((h, i) => i ? h : hand), known = g.s.known.map((h, i) => i ? h : hand);
      g.s = { ...g.s, hands, known };
    }
    function botOffer() {
      const g = G(), o = g.s.offers.find(x => x.from === FRIEND && x.to.includes(0));
      if (!o) return line('others', [], { who: g.names[g.turn] });
      return o.answers[0] ? line('bot.wait', [], { who: g.names[FRIEND] }) : line('bot.offer', [`accept:${o.id}`], { who: g.names[FRIEND] });
    }
    function harbour() {
      if (st.sheet !== 'trade') return line('port', ['sheet:trade']);
      if (st.trade?.tab !== 'port') return line('port.tab', ['tab:port']);
      const t = st.trade.port;
      if (!t.give.las) return line('port.give', ['plus:port:give:las']);
      if (!t.get.gory) return line('port.get', ['plus:port:get:gory']);
      return line('port.go', ['swap']);
    }
    function playCard() {
      if (st.sheet === 'tales') return line('card.choose', ['tale:wozy']);
      if (st.sheet !== 'tale') return line('card.open', ['sheet:tales']);
      const chosen = Object.values(st.picks?.take || {}).reduce((n, count) => n + count, 0);
      const unmark = GOODS.filter(k => st.picks?.take?.[k]).map(k => `unmark:take:${k}`);
      return chosen === 2 ? { ...line('card.play', ['tell:wozy']), ok: unmark } : { ...line('card.choose.goods', GOODS.map(k => `mark:take:${k}`)), ok: unmark };
    }
    const STEPS = [
      word('goal'),
      word('fields', () => ({ signs: { fields: ISLE, goods: true } })),
      { ...word('corner', () => ({ signs: { fields: touching(FIRST), goods: true, home: FIRST } })), after: showNumbers },
      word('why', () => { const [a, b, c] = touching(FIRST).map(f => f.n).sort((x, y) => Math.abs(7 - x) - Math.abs(7 - y) || y - x); return { say: { a, b, c }, signs: { fields: touching(FIRST), home: FIRST } }; }),
      { place: FIRST, hint: 'place', done: house(1), view: put('village', { near: true }, true) },
      { place: FIRST_ROAD, done: roads(1), view: put('road') },
      { done: s => s.phase === 'start' && s.start.step === 5 && s.turn === 0, view: () => line('opening', [], { who: G().names[G().turn] }) },
      { place: SECOND, done: house(2), view: put('village.again', { near: true }) },
      { place: SECOND_ROAD, done: roads(2), view: put('road.again'), after: starter },
      { ...roll(1), hint: 'roll' },
      word('goods', () => ({ signs: { fields: ISLE.filter(f => f.n === 8), goods: true }, more: `<p>${W('lesson.points')}</p>`, glow: ['sheet:points'] })),
      word('odds', () => ({ more: odds(), signs: { fields: ISLE.filter(f => f.n === 6 || f.n === 8) } })),
      { ...built('droga', 'build', edge(1, 0, 'W'), roads(3), { pick: 'build.pick' }), hint: 'build' },
      { ...end('end.first'), hint: 'end' },
      { done: s => s.last.some(e => e.type === 'take' && e.player === FRIEND && e.from === 0), view: botOffer },
      roll(2, 'roll.again'),
      built('wies', 'second', HARBOUR, house(3), { signs: { near: true } }),
      { done: costs, view: () => st.sheet === 'build' ? line('costs.in', ['close']) : line('costs', ['sheet:build']) },
      { hint: 'trade', done: s => !!s.hands[0][GET], view: trade, after: closeTrade },
      { done: s => s.last.some(e => e.type === 'bank' && e.player === 0 && e.rate === 2), view: harbour, after: closeTrade },
      end(),
      { done: s => s.phase === 'market' && s.pending[0] === 0, view: () => line('others', [], { who: G().names[G().turn] }) },
      word('seven', () => ({ say: { n: R.HAND } })),
      { done: s => !s.pending.includes(0), view: swap, after() { G().swapped = null; closeTrade(); } },
      roll(3, 'roll.town'),
      built('miasto', 'town', FIRST, s => s.map.houses.some(h => h.team === 0 && h.kind === 'miasto')),
      word('double', () => ({ say: { n: M.POINTS.miasto }, signs: { fields: touching(FIRST), goods: true, home: FIRST, n: 2 } })),
      word('cards', () => ({ more: tale(SHOWN) })),
      { done: s => !!s.tales[0].wozy, view: build('karta', 'card') },
      { ...end('card.got'), view: () => ({ ...line('card.got', ['end']), more: tale(SHOWN.slice(0, 1)) }) },
      roll(4, 'roll.card'),
      { done: s => s.played === 'wozy', view: playCard },
      word('win', () => ({ say: victory() })), word('awards'),
    ];

    const on = () => !!G()?.lesson && st.screen === 'game', step = () => STEPS[G().lesson.at], view = () => step()?.view() ?? { say: '', lit: [] }, aside = () => ['unlearn', 'lesson'].includes(st.sheet);
    // Before the last page, where reports can be sent: the settings open on their tab "App" with the button lit (PLAN 737). It is over with a tap on "Next" or when the settings are closed.
    const shown = () => ['settings', 'name', 'report'].includes(st.sheet), tour = () => { const l = G().lesson; l.tour = { tab: st.tab }; st.tab = 'app'; st.sheet = 'settings'; }, toured = () => { const l = G().lesson; st.tab = l.tour.tab; l.tour = null; l.told = true; l.page = 1; st.sheet = 'lesson'; };
    // Goes on when the game has got there; not while dice or goods are in the air.
    function tick() {
      if (!on() || aside()) return; const g = G(), l = g.lesson; if (l.tour) { if (!shown()) toured(); return; } if (g.air || g.rolling) return; if (step()?.view === trade && st.trade && refused(offer())) st.trade.make = true;
      while (step()?.done(g.s, l.at)) { const { hint, after } = step(); if (hint) c.learnt(hint); after?.(); l.at++; } if (!step()) { st.sheet = 'lesson'; l.page = 0; }
    }
    const waits = () => { if (!on()) return false; tick(); return aside() || !!G().lesson.tour || !!view().next; };      // the game stands still: something is to be read
    const only = l => { const p = on() && step()?.place; return p ? l.filter(x => x.id === p) : on() ? [] : l; };

    // ---- taps. lets: is this button meant now; back: it is not, so the plate is pointed at
    const ALWAYS = ['learn', 'unlearn', 'relearn', 'learnt', 'page'], lets = a => { if (ALWAYS.includes(a.split(':')[0]) || a === 'sheet:settings' || ['settings', 'name', 'report'].includes(st.sheet)) return true; if (aside()) return a === 'close' && st.sheet === 'unlearn'; const v = view(); return v.lit.includes(a) || !!v.ok?.includes(a); };
    const back = () => { if (G().mode) c.view()?.whole(true); c.nudge('.lesson'); };      // the place may have been moved off the screen
    function tap(x, y, reach) {      // on the island, in field widths
      const g = G(), p = !aside() && g.mode?.places[0]; if (!p || Math.hypot(p.x - x, p.y - y) > reach) return back(); g.mode.at = p; if (!st.play.confirm && !g.opening) c.put();
    }

    // ---- the others and the dice
    function think(p) {
      const s = G().s, o = s.offers.find(x => x.to.includes(p) && !x.answers[p]);
      if (s.phase === 'start') {
        const road = !!s.start.from;
        return { type: 'build', player: p, kind: road ? 'droga' : 'wies', place: OPENING[s.start.step][+road] };
      }
      if (s.phase === 'roll') return { type: 'roll', player: p };
      if (s.phase === 'market' || s.phase === 'discard') return R.legal(s, p)[0];
      if (o) return { type: p === FRIEND && meant(o) ? 'accept' : 'refuse', player: p, offer: o.id };
      if (s.turn !== p) return null;
      if (s.round === 1 && p === FRIEND) {
        const started = s.offers.find(x => x.from === p);
        if (started?.answers[0] && started.answers[0] !== 'nie') return { type: 'take', player: p, offer: started.id, from: 0 };
        if (!started && !s.last.some(e => e.type === 'take')) return { type: 'offer', player: p, to: [0], give: { glina: 1 }, get: { las: 1 } };
      }
      return { type: 'end', player: p };
    }
    function fate(s, move) {      // the result is planned, but the normal roll and harvest rules still apply
      const dice = ROLLS[s.round - 1]?.[move.player];
      if (!on() || move.type !== 'roll' || !dice) return s;
      for (let rng = 1; rng < 5000; rng++) {
        const rolled = R.apply({ ...s, rng }, move).dice;
        if (rolled[0] === dice[0] && rolled[1] === dice[1]) return { ...s, rng };
      }
      return s;
    }

    // ---- what is on the screen: the plate with the sentence, over a window too; and the light around what is meant
    const skip = () => btn('unlearn', W('lesson.skip'), 'lskip');
    const ABOVE = ['trade', 'market', 'offer', 'tales', 'tale'];
    const plate = over => { if (on() && G().lesson.tour) return over && st.sheet === 'settings' ? `<div class="lesson high tour_ pn pn-maly" role="status"><p>${W('lesson.report')}</p><p class="more_">${W('lesson.report.limit')}</p><div class="lgo">${B('off', 'page:1', W('next'))}</div></div>` : ''; if (!on() || aside() || over !== ABOVE.includes(st.sheet)) return ''; const v = view(); return `<div class="lesson${ABOVE.includes(st.sheet) && st.sheet !== 'market' ? ' high' : ''}${st.crib ? ' over' : ''} pn pn-maly" role="status"><p>${v.say}</p>${v.more || ''}<div class="lgo">${skip()}${v.next ? B('off', 'learn', W('next')) : ''}</div></div>`; };
    function light(layers) {
      const lit = on() && !aside() && !G().air && !G().rolling ? [...G().lesson.tour ? ['report'] : [], ...view().lit, ...view().glow || []] : [];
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
      const s = R.create({ map: isle(), players: 3, target: 10, tales: true, awards: true, market: true, loose: true });
      const [sample] = s.deck.splice(s.deck.indexOf(SHOWN[0]), 1); s.deck.push(sample);
      st.game = c.table({ lesson: { at: 0, page: 0, read: -1, under }, s, levels: [2, 2, 2], names: [W('you'), ...bots.map(b => b.name)], people: [0], hues: st.set.hues.slice(0, 3), log: [], setup: { seats: [{ me: 1 }, ...bots.map(b => ({ bot: 2, ...b }))] } });
      st.trade = st.reply = undefined; st.picks = {}; st.sheet = null; st.screen = 'game'; c.pictures(); setTimeout(c.run);
    }
    const actions = {
      learn() { const l = G().lesson; l.read = l.at; tick(); c.run(); }, page(n) { const l = G().lesson; if (l.tour) toured(); else if (+n === 1 && !l.told && c.reports?.()) tour(); else l.page = +n; }, tutorial() { begin(false); },
      unlearn() { if (st.sheet === 'unlearn') return; G().lesson.was = st.sheet; st.sheet = 'unlearn'; }, relearn() { st.sheet = G().lesson.was; c.run(); },
      learnt(to) { const { under } = G().lesson; mark('done'); clearTimeout(G().timer); st.game = under.g; c.sit(under.me); st.trade = st.reply = undefined; st.picks = {}; st.sheet = null; st.screen = 'menu'; if (to === 'setup') c.go('setup'); },
    };
    return { on, tick, waits, only, lets, back, tap, think, fate, plate, light, signs, begin, open: () => kept() === '1', sheets, actions };
  };
})(globalThis);
