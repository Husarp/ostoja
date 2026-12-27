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
    // Diamonds alternate between staggered rows. Long tracks divide the pairs into balanced bands. Past sixty points, each jewel stands for more than one.
    const ROW = 10, ALL = 60;
    const jewels = (n, goal) => {
      const each = Math.ceil(goal / ALL), all = Math.ceil(goal / each), diamonds = all - 1;
      const short = diamonds < 2, pairs = Math.ceil(diamonds / 2);
      const bands = Math.max(1, Math.ceil(pairs / ROW)), rows = short ? 1 : 2 * bands;
      const perBand = Math.floor(pairs / bands), longer = pairs % bands;
      const columns = short ? 2 * all : Math.min(diamonds, 2 * Math.ceil(pairs / bands)) + 5;
      const stone = (kind, slot, attrs) => {
        const filled = n >= Math.min(goal, slot * each);
        return `<img ${attrs} src="a/mp-${kind}${filled ? '' : '-0'}.webp" alt="">`;
      };
      let seen = 0, track = '';
      for (let band = 0; band < bands; band++) {
        const count = Math.min(diamonds - seen, 2 * (perBand + (band < longer ? 1 : 0)));
        for (let i = 0; i < count; i++) {
          const lower = i % 2, row = 2 * band + lower + 1;
          const lane = lower ? ' lower' : band ? ' tuck' : '';
          track += stone('small4', seen + i + 1, `class="pstone${lane}" style="grid-row:${row};grid-column:${i + 1}/span 2"`);
        }
        seen += count;
      }
      return `<div class="pjew${short ? ' short' : ''}" aria-hidden="true" style="--c:${columns};--r:${rows}">${track}${stone('big2', all, 'class="pcrown"')}</div>`;
    };
    const points = () => {
      const g = G(), more = `<div class="more_">${[['harvest', 'points.harvest'], ['stats', 'stats'], ['moves', 'moves.menu']].map(([to, name]) => B('on', `sheet:${to}`, W(name))).join('')}</div>`;
      if (g.veil) return win(W('points'), `<p class="note">${W('no.phone')}</p>`);      // several on one phone: nothing while it goes from hand to hand
      const n = R.points(g.s, me()), goal = g.s.target;
      return win(W('points'), `<div class="pall"><img class="ptown" src="a/mp-town${STAGE(n / goal)}.webp" alt="">${jewels(n, goal)}<p class="psum"><b>${n}</b> ${W('points.of', { n: goal })}</p><div class="pfrom">${from().map(([face, k, many, p]) => `<div${p ? '' : ' class="o"'}>${face}<span>${W(`points.${k}`)}${many > 1 ? `<small>×${many}</small>` : ''}</span><b>${p}</b></div>`).join('')}</div></div>${more}`).replace('pn win', 'pn win mypts');      // the middle scrolls where a phone has no room for all of it
    };
    return { sheets: { points } };
  };
})(globalThis);
