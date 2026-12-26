// My points (PLAN 357, 358): a village that becomes a town the nearer I am to the win, a jewel for every point, what gave me the points, and how they grew (the chart is made in stats.js). Behind the third button of the bar, never always in sight.
// Only ever my own points (R.points and R.worth on what I see); the others' are nobody's business until the end. Below: my harvest, the statistics and the moves.
(root => {
  root.OstojaPoints = c => {
    const { st, G, R, me, win, pic, dom, B } = c, W = c.words.say;
    const STAGE = part => part >= 1 ? 5 : part >= .62 ? 4 : part >= .3 ? 3 : part > 0 ? 2 : 1;
    // What the points come from: [picture, word, how many, points]. Awards and cards only in a game that has them.
    const from = () => {
      const s = G().s, p = me(), w = R.worth(s), mine = k => s.map.houses.filter(h => h.team === p && h.kind === k).length, v = mine('wies'), t = mine('miasto'), k = s.tales?.[p]?.kronika || 0;
      return [[dom(p), 'villages', v, v * w.wies], [`<i class="nar p-miasto-${c.T[p]}"></i>`, 'towns', t, t * w.miasto],
        ...s.awards ? ['droga', 'porty', ...R.on(s, 'knights') ? ['rycerze'] : []].map(a => [pic(`aw-a-${a}`), a, 1, s.awards[a] === p ? w[a] : 0]) : [], ...s.tales ? [['<i class="nar p-tb-lupek"></i>', 'cards', k, k * w.kronika]] : []];
    };
    // The jewels: a setting for every point, filled as far as I am. Up to twelve in one row, else rows of ten, each row another stone; every fifth is a richer one and no two of those are alike. Past sixty points a jewel stands for more than one.
    const ROW = 10, ONE = 12, ALL = 60, STONES = 6, RICH = 8;
    const jewels = (n, goal) => {
      const each = Math.ceil(goal / ALL), all = Math.ceil(goal / each), wide = all <= ONE ? all : ROW;
      return `<div class="pjew" aria-hidden="true" style="--c:${wide}">${Array.from({ length: all }, (_, i) => `<img src="a/mp-${(i + 1) % 5 ? `small${1 + Math.floor(i / wide) % STONES}` : `big${1 + ((i + 1) / 5 - 1) % RICH}`}${n >= Math.min(goal, (i + 1) * each) ? '' : '-0'}.webp" alt="">`).join('')}</div>`;
    };
    const points = () => {
      const g = G(), more = `<div class="more_">${[['harvest', 'points.harvest'], ['stats', 'stats'], ['moves', 'moves.menu']].map(([to, name]) => B('on', `sheet:${to}`, W(name))).join('')}</div>`;
      if (g.veil) return win(W('points'), `<p class="note">${W('no.phone')}</p>`);      // several on one phone: nothing while it goes from hand to hand
      const n = R.points(g.s, me()), goal = g.s.target;
      return win(W('points'), `<div class="pall"><img class="ptown${goal > 30 ? ' low' : ''}" src="a/mp-town${STAGE(n / goal)}.webp" alt="">${jewels(n, goal)}<p class="psum"><b>${n}</b> ${W('points.of', { n: goal })}</p><div class="pfrom">${from().map(([face, k, many, p]) => `<div${p ? '' : ' class="o"'}>${face}<span>${W(`points.${k}`)}${many > 1 ? `<small>×${many}</small>` : ''}</span><b>${p}</b></div>`).join('')}</div></div>${more}`).replace('pn win', 'pn win mypts');      // the middle scrolls where a phone has no room for all of it
    };
    return { sheets: { points } };
  };
})(globalThis);
