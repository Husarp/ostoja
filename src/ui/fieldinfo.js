// My fields (PLAN 334): how often the number of a field was rolled, how often the field paid me, how many goods it gave me in all and since when I am there. Counted by the rules as the game goes (`crops` in src/rules.js), so towns, sevens and cards are right and it comes back with the game.
// Two entrances: a tap on one of my fields on the island (tap in app.js) opens the small window; the statistics list them all, best first (stats.js). Only my own fields, nothing about the others'.
(root => {
  // Everything about the fields beside which this player has a village or a town, best first: { key, q, r, t, n: its number, rolled, paid, goods, extra: goods without a roll, since: round }. Works on a state and on a view; paid and the rest are missing where the game does not count them (a server from before).
  const list = (s, p) => {
    const R = root.OstojaRules, b = R.board(s.map), sums = R.stats(s).sums, by = s.crops?.by[p];
    return s.map.cells.flatMap(c => { const key = R.cellKey(c); if (c.t === 'pust' || !b.around.get(key).some(k => b.house.get(k)?.team === p)) return []; const x = by?.[key]; return [{ key, q: c.q, r: c.r, t: c.t, n: c.n, rolled: sums[c.n].n, ...(by ? { paid: x?.n || 0, goods: x?.g || 0, extra: x?.x || 0, since: x?.r } : {}) }]; }).sort((a, b) => b.goods - a.goods || b.paid - a.paid || b.rolled - a.rolled || a.n - b.n);
  };
  root.OstojaFieldInfo = c => {
    const { st, G, me, sq, pic } = c, W = c.words.say, FACE = { plotno: 46, glaz: 45, plyta: 40 };      // how high the number sits on each marker, as in src/board.js
    const all = () => G() && !G().veil ? list(G().s, me()) : [], same = x => f => f.q === x.q && f.r === x.r;      // several on one phone: nothing while it goes from hand to hand
    const disc = n => `<span class="fnr" style="--y:${FACE[st.look.mark]}%"><img src="parts/nr-${st.look.mark}.webp" alt=""><b${n === 6 || n === 8 ? ' class="hot"' : ''}>${n}</b></span>`, good = f => `<span class="g">${pic(`g-${f.t}`)}<s>${f.goods}</s></span>`;
    const from = () => { const x = G().s.crops; return x ? x.from ? `<p class="note">${W('field.from', { n: x.from })}</p>` : '' : `<p class="note">${W('field.old')}</p>`; };
    let at = null; function field() {
      const f = at && all().find(same(at)); if (!f) return `<section class="pn ofw low pn-okno"><div class="hd2"><h4>${W('fields')}</h4>${sq('close', 'krzyzyk', W('close'))}</div></section>`;
      const row = (name, html) => `<li><p>${name}</p>${html}</li>`, known = f.goods !== undefined;
      return `<section class="pn ofw low pn-okno fld"><div class="hd2">${disc(f.n)}<h4>${W(`land.${f.t}`)}</h4>${sq('close', 'krzyzyk', W('close'))}</div><ul class="hist">${row(W('field.rolled', { n: f.n }), `<b>${f.rolled}</b>`)}${known ? row(W('field.paid'), `<b>${f.paid}</b>`) + row(W('field.goods'), good(f)) : ''}</ul>${f.extra ? `<p class="note">${W('field.extra', { n: f.extra })}</p>` : ''}${f.since ? `<p class="note">${W('field.since', { n: f.since })}</p>` : ''}${from()}</section>`;
    }
    // The part of the statistics window; nothing before I stand anywhere.
    c.fields = () => {
      const l = all(); if (!l.length) return ''; const known = l[0].goods !== undefined, x = v => `<b>${v}×</b>`;
      return `<h5>${W('fields')}</h5><ul class="hist flds"><li class="top" aria-hidden="true"><p></p><small>${W('fields.rolled')}</small>${known ? `<small>${W('fields.paid')}</small><small>${W('fields.goods')}</small>` : ''}</li>${l.map(f => `<li${known ? ` role="img" aria-label="${W('fields.row', { land: W(`land.${f.t}`), n: f.n, rolled: f.rolled, paid: f.paid, goods: f.goods })}"` : ''}>${disc(f.n)}<p>${pic(`g-${f.t}`)}</p>${x(f.rolled)}${known ? `${x(f.paid)}<b>${f.goods}</b>` : ''}</li>`).join('')}</ul>${from()}`;
    };
    return { sheets: { field }, mine: x => all().some(same(x)), open: x => { at = { q: x.q, r: x.r }; st.sheet = 'field'; } };
  };
  root.OstojaFieldInfo.list = list;
})(globalThis);
