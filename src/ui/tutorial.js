// The tutorial (PLAN 183): a small island on the real game screen, with the real rules, but with the dice and the two bots settled beforehand, so that every step works out. The player does everything; what is meant now is lit up,
// anything else only points back to the plate with the sentence. One thing at a time: the step that is on is read from the game itself (done), so nothing can fall out of step with it.
// At the end two pages: the ways to play, and the settings worth knowing. It starts by itself at the very first start (once more if the app was closed in the middle), later from the rules. It is never saved, and what lay on the table before comes back.
(root => {
  root.OstojaTutorial = c => {
    const { st, G, my, me, R, M, B, ic, btn, win, keep } = c, W = c.words.say, KEY = 'ostoja.lesson', GOODS = M.GOODS;
    // ---- the island: rows of fields as [q, r, what, number, picture, shore], and who has built where before the player comes in, in the order of the opening
    const CELLS = [[1, 0, 'owce', 10, 0, 'plaza'], [3, 0, 'gory', 5, 0, 'klif'], [5, 0, 'zboze', 6, 0, 'skarpa'], [0, 1, 'zboze', 4, 1, 'plaza'], [2, 1, 'las', 8, 1], [4, 1, 'glina', 9, 0], [6, 1, 'las', 12, 2, 'klif'], [1, 2, 'gory', 11, 1, 'klif'], [3, 2, 'owce', 3, 1], [5, 2, 'zboze', 10, 0, 'skarpa'], [2, 3, 'glina', 6, 0, 'skarpa'], [4, 3, 'las', 5, 3, 'klif']];
    const isle = () => ({ seed: 1, size: 'srednia', shape: 'wyspa', deal: 'rowny', cells: CELLS.map(([q, r, t, n, v, shore]) => ({ q, r, t, n, v, ...shore ? { shore } : {} })), ports: [{ q: 1, r: 0, e: 'NW', good: 'zboze', rate: 2 }, { q: 5, r: 2, e: 'E', good: null, rate: 3 }, { q: 2, r: 3, e: 'SW', good: null, rate: 3 }], roads: [], houses: [] });
    const corner = (q, r, i) => M.cornerId({ q, r }, i), edge = (q, r, e) => M.edgeId({ q, r }, e);
    const STAND = [corner(2, 1, 5), edge(0, 1, 'NE'), corner(3, 0, 1), edge(5, 0, 'NW'), corner(6, 1, 1), edge(6, 1, 'E'), corner(0, 1, 4), edge(0, 1, 'W'), corner(1, 2, 3), edge(1, 2, 'SW')], EXTRA = { zboze: 1, owce: 1 }, HANDS = [{}, { glina: 2, owce: 1 }, { gory: 1, zboze: 1 }];
    // EXTRA: comes with the first goods of the second village, so that everything after it can be paid.
    const FRIEND = 1, MINE = [3, 5], SEVEN = [3, 4];      // the bot that agrees to the trade and has the next turn; what I roll, what that bot rolls

    // ---- the steps. place: the only place to build on; hint: the hint of the first game (hints.js) that is learnt with it; done: is it over; view: { say, lit: the buttons that are meant (and nothing else answers), ok: more that may be tapped, next: only read, with a button to go on }
    // Three of the sentences call the player by name (*.you), when there is one.
    const read = () => G().lesson.read, line = (key, lit = [], more) => ({ say: st.name && c.words.has(`lesson.${key}.you`) ? W(`lesson.${key}.you`, { name: c.esc(st.name) }) : W(`lesson.${key}`, more), lit }), word = key => ({ view: () => ({ ...line(key), next: true }), done: (s, i) => read() === i });
    const house = n => s => s.map.houses.filter(h => h.team === 0).length >= n, roads = n => s => s.map.roads.filter(r => r.team === 0).length >= n;
    const put = key => () => G().mode?.at ? line('put', ['put']) : line(key), build = (kind, key) => () => G().mode ? put(`${key}.where`)() : st.sheet === 'build' ? line(`${key}.pick`, [`aim:${kind}`]) : line(key, ['sheet:build']);
    const offer = () => G().s.offers.find(o => o.from === 0);
    function trade() {
      const o = offer(), t = st.trade?.gracze; if (st.sheet !== 'trade') return line('trade', ['sheet:trade']);
      if (!o) return !t?.give.las ? line('give', ['plus:gracze:give:las']) : !t.get.glina ? line('want', ['plus:gracze:get:glina']) : read() !== G().lesson.at ? { ...line('kinds'), next: true } : line('offer', ['swap']);
      return R.named(o.answers[FRIEND]?.give) ? line('take', [`take:${o.id}:${FRIEND}`], { who: G().names[FRIEND] }) : line('wait');
    }
    function swap() {
      const t = st.trade || {}, own = GOODS.filter(k => my()[k]).map(k => `give:${k}`), other = GOODS.filter(k => k !== t.give).map(k => `get:${k}`);
      return { ...!t.give ? line('swap', own) : !t.get ? line('swap.get', other) : line('swap.go', ['fair']), ok: [...own, ...other, 'skip'] };
    }
    const STEPS = [
      word('goal'),
      { place: corner(2, 1, 2), hint: 'place', done: house(2), view: put('village'), after() { const g = G(), more = h => Object.fromEntries(GOODS.flatMap(k => (h[k] || 0) + (EXTRA[k] || 0) ? [[k, (h[k] || 0) + (EXTRA[k] || 0)]] : [])); g.s = { ...g.s, hands: g.s.hands.map((h, i) => i ? h : more(h)) }; } },
      { place: edge(3, 2, 'NE'), done: roads(2), view: put('road') },
      { hint: 'roll', done: s => s.phase === 'main', view: () => line('roll', ['roll']) },
      word('goods'),
      { place: edge(3, 2, 'E'), hint: 'build', done: roads(3), view: build('droga', 'build') },
      { hint: 'trade', done: s => !!s.hands[0].glina, view: trade, after() { st.sheet = null; st.trade = undefined; } },
      { place: corner(3, 2, 2), done: house(3), view: build('wies', 'second') },
      { hint: 'end', done: s => s.turn !== 0, view: () => line('end', ['end']) },
      { done: s => s.phase === 'market' && s.pending.join() === '0', view: () => line('others', [], { who: G().names[G().turn] }) },
      word('seven'),
      { done: s => s.phase !== 'market', view: swap },
      word('cards'), word('win'),
    ];

    const on = () => !!G()?.lesson && st.screen === 'game', step = () => STEPS[G().lesson.at], view = () => step()?.view() ?? { say: '', lit: [] }, aside = () => ['unlearn', 'lesson'].includes(st.sheet);
    // Goes on when the game has got there; not while dice or goods are in the air.
    function tick() {
      if (!on() || aside()) return; const g = G(), l = g.lesson; if (g.air || g.rolling) return;
      while (step()?.done(g.s, l.at)) { const { hint, after } = step(); if (hint) c.learnt(hint); after?.(); l.at++; } if (!step()) { st.sheet = 'lesson'; l.page = 0; }
    }
    const waits = () => { if (!on()) return false; tick(); return aside() || !!view().next; };      // the game stands still: something is to be read
    const only = l => { const p = on() && step()?.place; return p ? l.filter(x => x.id === p) : on() ? [] : l; };

    // ---- taps. lets: is this button meant now; back: it is not, so the plate is pointed at
    const OWN = ['learn', 'unlearn', 'relearn', 'learnt', 'page'], lets = a => { if (OWN.includes(a.split(':')[0]) || a === 'sheet:settings' || st.sheet === 'settings') return true; if (aside()) return a === 'close' && st.sheet === 'unlearn'; const v = view(); return v.lit.includes(a) || !!v.ok?.includes(a); };
    const back = () => { if (G().mode) c.view()?.whole(true); c.nudge('.lesson'); };      // the place may have been moved off the screen
    function tap(x, y, reach) {      // on the island, in field widths
      const g = G(), p = !aside() && g.mode?.places[0]; if (!p || Math.hypot(p.x - x, p.y - y) > reach) return back(); g.mode.at = p; if (!st.play.confirm && !g.opening) c.put();
    }

    // ---- the others and the dice
    function think(p) {
      const { phase, offers } = G().s, o = offers.find(x => x.to.includes(p) && !x.answers[p]);
      return { player: p, ...phase === 'roll' ? { type: 'roll' } : phase === 'market' ? { type: 'market', give: null, get: null } : o ? { type: p === FRIEND ? 'accept' : 'refuse', offer: o.id } : { type: 'end' } };
    }
    function fate(s, move) {      // the state from which this roll falls as it should; every other move as it is
      if (!on() || move.type !== 'roll') return s; const want = (move.player === 0 ? MINE : SEVEN).join();
      for (let rng = 1; rng < 5000; rng++) if (R.apply({ ...s, rng }, move).dice.join() === want) return { ...s, rng }; return s;
    }

    // ---- what is on the screen: the plate with the sentence, over a window too; and the light around what is meant
    const skip = () => btn('unlearn', W('lesson.skip'), 'lskip');
    const plate = over => { if (!on() || aside() || over !== ['trade', 'market'].includes(st.sheet)) return ''; const v = view(); return `<div class="lesson${st.sheet === 'trade' ? ' high' : ''} pn pn-maly" role="status"><p>${v.say}</p><div>${skip()}${v.next ? B('off', 'learn', W('next')) : ''}</div></div>`; };
    function light(layers) {
      const lit = on() && !aside() && !G().air && !G().rolling ? view().lit : [];
      for (const l of layers) for (const e of l.querySelectorAll?.('[data-a]') || []) e.classList.toggle('here_', lit.includes(e.dataset.a));
    }
    const row = (icon, title, text) => `<li>${ic(icon)}<p><b>${title}</b>${text}</p></li>`;
    const PAGES = [
      () => win(W('lesson.ways'), `<ul class="lways">${row('k-graj', W('lesson.bots'), W('lesson.bots.how'))}${row('ludzie', W('lesson.phone'), W('lesson.phone.how'))}${row('k-online', W('lesson.online'), W('lesson.online.how'))}</ul>${B('off', 'page:1', W('next'))}${skip()}`, false),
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
      let s = R.create({ map: isle(), players: 3, target: 10, tales: true, awards: true, market: true, loose: true }); STAND.forEach((place, i) => { s = R.apply(s, { type: 'build', player: s.turn, kind: i % 2 ? 'droga' : 'wies', place }); }); s = { ...s, hands: HANDS, known: HANDS, undo: null, last: [] };
      st.game = c.table({ lesson: { at: 0, page: 0, read: -1, under }, s, levels: [2, 2, 2], names: [W('you'), ...bots.map(b => b.name)], people: [0], hues: st.set.hues.slice(0, 3), log: [], setup: { seats: [{ me: 1 }, ...bots.map(b => ({ bot: 2, ...b }))] } });
      st.trade = st.reply = undefined; st.picks = {}; st.sheet = null; st.screen = 'game'; c.pictures(); setTimeout(c.run);
    }
    const actions = {
      learn() { const l = G().lesson; l.read = l.at; tick(); c.run(); }, page(n) { G().lesson.page = +n; }, tutorial() { begin(false); },
      unlearn() { if (st.sheet === 'unlearn') return; G().lesson.was = st.sheet; st.sheet = 'unlearn'; }, relearn() { st.sheet = G().lesson.was; c.run(); },
      learnt(to) { const { under } = G().lesson; mark('done'); clearTimeout(G().timer); st.game = under.g; c.sit(under.me); st.trade = st.reply = undefined; st.picks = {}; st.sheet = null; st.screen = 'menu'; if (to === 'setup') c.go('setup'); },
    };
    return { on, tick, waits, only, lets, back, tap, think, fate, plate, light, begin, open: () => kept() === '1', sheets, actions };
  };
})(globalThis);
