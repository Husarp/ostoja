// A tap on a player (PLAN 399): a small window with who it is, their villages and towns, how long their road and how many their harbours are, with the medal lit when they hold it, and the points all that makes.
// Only what everybody can count on the island: points hidden in cards are not in it and the window says so. My own cards count when I look at myself. No shade: the row of players stays, the next one is a tap away.
(root => {
  root.OstojaPlayer = c => {
    const { st, G, R, M, me, sq, pic, dom, face, TEAM, B, ic } = c, W = c.words.say;
    const player = () => {
      const g = G(), p = st.seen, s = g.s, w = R.worth(s), homes = k => s.map.houses.filter(h => h.team === p && h.kind === k).length, own = p === me() && !g.veil ? s.tales?.[p]?.kronika || 0 : 0;
      const row = (pict, name, many, points, on = true) => `<div${on ? '' : ' class="o"'}>${pict}<span>${name}</span><b>${many}</b>${points ? `<em>+${points}</em>` : '<em></em>'}</div>`;
      const v = homes('wies'), t = homes('miasto'), docked = w.port ? M.harbours(s.map, p).length : 0, kinds = ['droga', ...s.awards ? ['porty', ...R.on(s, 'knights') ? ['rycerze'] : []] : []], held = k => s.awards?.[k] === p ? w[k] : 0;
      const sum = M.points(s.map, p, w) + kinds.reduce((n, k) => n + held(k), 0) + own * w.kronika;
      const id = c.managePlayer(p), remove = () => B('on', 'roomout', ic('k-usun') + W('room.game.remove'));
      const host = !id ? '' : st.kick === id
        ? `<p class="note">${W('room.game.remove.note')}</p><div class="two">${B('on', 'keepplayer', W('back'))}${remove()}</div>`
        : `<div class="room-controls">${p === s.turn && !s.skipped && !c.roomPaused(g) ? B('on', 'roomskip', ic('k-pomin') + W('room.game.skip')) : ''}${remove()}</div>`;
      return `<section class="pn ofw pn-okno plw"><div class="hd2"><span class="wh" style="--c:${TEAM[p]}">${face(p)}</span><h4>${g.names[p]}</h4>${sq('close', 'krzyzyk', W('close'))}</div><div class="phas">${row(dom(p), W('points.villages'), v, v * w.wies)}${row(`<i class="nar p-miasto-${c.T[p]}"></i>`, W('points.towns'), t, t * w.miasto)}${w.port ? row('<img class="haven" src="a/szyldy-port.webp" alt="">', W('points.port'), docked, docked * w.port) : ''}${kinds.map(k => row(pic(`aw-a-${k}`), W(held(k) ? `award.${k}` : `player.${k}`), R.tally[k](s.map, s.knights, p), held(k), !s.awards || !!held(k))).join('')}${own ? row('<i class="nar p-tb-lupek"></i>', W('card.kronika'), own, own * w.kronika) : ''}</div><p class="psum"><b>${sum}</b> ${W('player.sum', { n: sum }).replace(/^\d+\s*/, '')}</p>${s.tales && p !== me() ? `<p class="note">${W('player.more')}</p>` : ''}${host}</section>`;
    };
    return { sheets: { player } };
  };
})(globalThis);
