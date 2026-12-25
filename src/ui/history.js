// All histories of a game in one window with tabs (PLAN 327): the moves (extras.js), the rolls or, after the end, the summary (stats.js), and here the goods that came in and how long everybody takes (PLAN 322; room.js counts it).
// Nothing in it is secret: of others only what the fields gave them, which everybody saw, and their time. Swaps, the bank, cards and the thief are written down only for whoever holds this phone, and points are never said.
// It is made of the two windows that were there before, "stats" and "moves", so whatever opens or closes those does the same with every tab.
(root => {
  root.OstojaHistory = c => {
    const { st, G, me, M, TEAM, sq, btn, ic, pic, face, wide, hot, inGame } = c, W = c.words.say, over = () => !!G()?.s.over;
    // The tab is remembered as long as this game is on; its end opens the summary first.
    const tab = () => inGame() && st.hist?.g === G() && st.hist.over === over() ? st.hist.v : 'rolls', name = v => W({ moves: 'moves', rolls: over() && inGame() ? 'sum' : 'sum.dice', goods: 'goods', times: 'times' }[v]);
    // The top of the window. A game that is only known by its rolls (from the main menu) has no tabs, and a finished one from the menu no list of moves: that was not kept.
    function head(v) {
      const l = ['rolls', 'moves', 'goods', 'times'].filter(x => x !== 'moves' || v === x || !G()?.past || G().log?.length), icon = { rolls: ic(over() ? 'statystyki' : 'kostka'), moves: ic('ksiega'), goods: pic('g-zboze'), times: ic('klepsydra') };
      return `<div class="hd2"><h4>${name(v)}</h4>${sq('close', 'krzyzyk', W('close'))}</div>${inGame() ? `<div class="tabs">${l.map(x => btn(`hist:${x}`, `<u class="x-on"></u><u class="x-off"></u>${icon[x]}`, `tbk${x === v ? ' on' : ''}`, name(x), x === v ? ' aria-current="true"' : '')).join('')}</div>` : ''}`;
    }
    const page = (v, html) => `<section class="pn sts pn-okno">${head(v)}<div class="hist roll his">${html}</div></section>`, none = key => `<p class="note">${W(key)}</p>`, nick = (p, max) => `<p${wide(G().names[p], max) ? ' class="long"' : ''}>${G().names[p]}</p>`, who = p => `<span class="wh" style="--c:${TEAM[p]}">${face(p)}</span>`;

    // ---- the goods. One entry: { r: round (0 = the placing), by, all: what the fields gave everybody } or { r, by, p: whose, got, from, kind }
    const only = b => Object.fromEntries(Object.entries(b || {}).filter(x => x[1])), some = b => Object.keys(only(b)).length > 0;
    function keep(ev) {
      const g = G(), r = g.s.phase === 'start' ? 0 : g.s.round, l = g.gains ??= [], roll = ev.find(e => e.type === 'roll'), add = (by, p, got, more) => { if (g.people.includes(p) && some(got)) l.push({ r, by, p, got: only(got), ...more }); };
      for (const e of ev) {
        const p = e.player; if (e.type === 'harvest' && e.got.some(some)) l.push({ r, by: roll ? 'roll' : 'start', ...roll ? { n: roll.dice[0] + roll.dice[1] } : {}, all: e.got.map(only) });
        if (e.type === 'bank') add('bank', p, { [e.get]: 1 }); if (e.type === 'market') add('market', p, e.get); if (e.type === 'take') { add('take', p, e.give, { from: e.from }); add('take', e.from, e.get, { from: p }); }
        if (e.type === 'thief' && e.good) add('thief', p, { [e.good]: 1 }, { from: e.from }); if (e.type === 'play') add('play', p, e.kind === 'danina' ? { [e.good]: e.from.length } : e.get || e.got, { kind: e.kind });
      }
    }
    const sum = l => l.reduce((a, b) => { for (const [k, n] of Object.entries(b)) a[k] = (a[k] || 0) + n; return a; }, {}), bag = o => Object.entries(o).map(([k, n]) => `<span class="g"><s>+${n}</s>${pic(`g-${k}`)}</span>`).join('');
    function goods() {
      const g = G(), l = g.gains || [], land = l.filter(x => x.all), mine = g.veil ? [] : l.flatMap(x => { const got = x.all ? x.all[me()] : x.p === me() ? x.got : null; return got && some(got) ? [{ ...x, got }] : []; }), total = sum(mine.map(x => x.got)), part = g.part ? none('hist.part') : '';
      if (!l.length) return page('goods', part || none('goods.none'));
      const from = x => W(`got.${x.by}`, { n: x.n, who: g.names[x.from] ?? '', card: x.kind ? W(`card.${x.kind}`) : '' }), cells = o => M.GOODS.map(k => `<b${o[k] ? '' : ' class="nil"'}>${o[k] || 0}</b>`).join(''), icons = M.GOODS.map(k => pic(`g-${k}`)).join('');
      const rounds = [...new Set(mine.map(x => x.r))].reverse().map(r => `<h6>${r ? W('hist.round', { n: r }) : W('got.start')}</h6>${mine.filter(x => x.r === r).reverse().map(x => `<li><p>${from(x)}</p><span class="gd_">${bag(x.got)}</span></li>`).join('')}`).join('');
      return page('goods', `${part}${mine.length ? `<h5>${W('goods.mine')}${hot() ? `: ${g.names[me()]}` : ''}</h5><div class="own_">${M.GOODS.map(k => `<span class="g${total[k] ? '' : ' nil'}">${pic(`g-${k}`)}<s>${total[k] || 0}</s></span>`).join('')}</div>` : ''}<h5>${W('goods.land')}</h5><div class="land_"><div class="top_"><span></span>${icons}</div>${g.names.map((_, p) => `<div>${who(p)}${nick(p, 8)}${cells(sum(land.map(x => x.all[p] || {})))}</div>`).join('')}</div>${mine.length ? `<h5>${W('goods.list')}</h5><ul>${rounds}</ul>` : ''}`);
    }

    // ---- the times
    const clock = ms => { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), two = x => String(x).padStart(2, '0'); return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`; };
    // Everybody's time: all of it, and on average for a turn (the placing before round 1 counts as one turn).
    const taken = rows => rows[0]?.map((_, p) => { const l = rows.map(r => r[p]).filter(x => x > 0), all = l.reduce((a, b) => a + b, 0); return { p, all, turn: l.length ? all / l.length : 0 }; }) || [];
    // One line for each player, what they have taken so far after every round. The name stands at the end of its line, so nobody has to tell the colours apart; names that would lie on each other move aside, and a thin line leads to them.
    const TALL = 170, GAP = 18;
    function lines(rows) {
      const n = rows.length, sums = rows[0].map((_, p) => { let a = 0; return rows.map(r => a += r[p]); }), step = [5, 10, 20, 30, 60, 120, 180, 300, 600, 900, 1200, 1800, 3600, 7200, 14_400, 36_000].map(s => s * 1000), most = Math.max(...sums.map(l => l.at(-1)), 1000), by = step.find(s => most / s <= 4) ?? most / 4, top = Math.max(most, by), X = i => i / (n - 1) * 100, Y = v => (1 - v / top) * 100;
      const ends = sums.map((l, p) => ({ p, y: Y(l.at(-1)) / 100 * TALL })).sort((a, b) => a.y - b.y || a.p - b.p); ends.forEach((e, i) => { e.at = Math.max(e.y, i ? ends[i - 1].at + GAP : 0); }); for (let i = ends.length - 1, low = TALL; i >= 0; i--, low -= GAP) ends[i].at = Math.min(ends[i].at, low);
      const path = p => sums[p].map((v, i) => `${X(i).toFixed(2)},${Y(v).toFixed(2)}`).join(' '), ticks = Array.from({ length: Math.floor(top / by) + 1 }, (_, i) => i * by), every = [1, 2, 5, 10, 20, 50, 100].find(k => (n - 1) / k <= 6) ?? 200, marks = Array.from({ length: n - 1 }, (_, i) => i + 1).filter(i => i % every === 0);
      return `<h5>${W('times.grow')}</h5><div class="grow_" aria-hidden="true" style="height:${TALL}px">${ticks.map(v => `<s class="y_" style="top:${Y(v).toFixed(2)}%"><b>${clock(v)}</b></s>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none">${ends.map(e => `<line x1="100" y1="${(e.y / TALL * 100).toFixed(2)}" x2="107" y2="${(e.at / TALL * 100).toFixed(2)}"/>`).join('')}${['ink_', ''].map(k => ends.map(e => `<polyline${k ? ` class="${k}"` : ` style="stroke:${TEAM[e.p]}"`} points="${path(e.p)}"/>`).join('')).join('')}</svg>${ends.map(e => `<span class="nm_" style="top:${e.at.toFixed(1)}px;--c:${TEAM[e.p]}">${G().names[e.p]}</span>`).join('')}${marks.map(i => `<b class="x_" style="left:${X(i).toFixed(2)}%">${i}</b>`).join('')}</div><p class="usual">${W('times.round')}</p>`;
    }
    function times() {
      c.takes(); const g = G(), rows = g.took?.rows || [], l = taken(rows), most = Math.max(...l.map(x => x.all), 1), part = g.part && !g.online ? none('hist.part') : ''; if (!l.some(x => x.all)) return page('times', part || none('times.none'));
      return page('times', `${part}<ul>${l.sort((a, b) => b.all - a.all || a.p - b.p).map(x => `<li class="tm_">${who(x.p)}${nick(x.p)}<b>${clock(x.all)}</b><i class="len_"><i style="width:${(x.all / most * 100).toFixed(1)}%;background-color:${TEAM[x.p]}"></i></i><small>${W('times.turn', { t: clock(x.turn) })}</small></li>`).join('')}</ul>${rows.length > 1 ? lines(rows) : ''}`);
    }
    const sheets = { stats: () => ({ goods, times }[tab()] || c.rolls)() }, actions = { hist(v) { if (v !== 'moves') st.hist = { g: G(), over: over(), v }; st.sheet = v === 'moves' ? v : 'stats'; } };
    return { sheets, actions, head, tab, keep, taken, clock };
  };
})(globalThis);
