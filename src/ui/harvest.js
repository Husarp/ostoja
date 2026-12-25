// My harvest (PLAN 312): one row for each number that pays me something, from 2 to 12: the number on its disc as on the island seen whole, then the goods with their amounts. What pays is asked from the rules (R.yields), so it is always what the next roll gives.
// A low window without a shade: the island above it stays in sight and under the finger, a tap on it closes the window (tap in app.js), and as long as the window is open the fields that pay me shine.
(root => {
  root.OstojaHarvest = c => {
    const { st, G, R, M, me, sq, pic, NAMES } = c, W = c.words.say;
    const rows = () => G().veil ? [] : Array.from({ length: 11 }, (_, i) => i + 2).flatMap(n => { const got = R.yields(G().s, n)[me()], l = M.GOODS.filter(k => got[k]).map(k => [k, got[k]]); return l.length ? [[n, l]] : []; });      // several on one phone: nothing while it goes from hand to hand
    const row = ([n, l]) => `<li role="img" aria-label="${n}: ${l.map(([k, x]) => W('amount', { n: x, good: NAMES[k] })).join(', ')}"><b class="nr_${n === 6 || n === 8 ? ' hot' : ''}">${n}</b>${l.map(([k, x]) => `<span class="g"><s>${x}</s>${pic(`g-${k}`)}</span>`).join('')}</li>`;
    const harvest = () => { const l = rows(); return `<section class="pn ofw low pn-okno hvs"><div class="hd2"><h4>${W('harvest')}</h4>${sq('close', 'krzyzyk', W('close'))}</div>${l.length ? `<ul class="hist roll">${l.map(row).join('')}</ul>` : `<p class="note">${W(G().veil ? 'no.phone' : 'harvest.none')}</p>`}</section>`; };
    // The fields that pay me: told to the island only when they change.
    let on = ''; const light = () => {
      const V = c.view(), s = G()?.s, open = V && st.screen === 'game' && st.sheet === 'harvest' && !G().veil, b = open && R.board(s.map), l = open ? s.map.cells.filter(f => f.n && f.t !== 'pust' && R.cellKey(f) !== s.thief && b.around.get(R.cellKey(f)).some(k => b.house.get(k)?.team === me())) : [], is = l.map(R.cellKey).join(' ');
      if (is !== on) { on = is; V?.glow?.(l, true); }
    };
    return { sheets: { harvest }, light };
  };
})(globalThis);
