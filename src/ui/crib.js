// The crib: what everything costs in this game, a tap away wherever goods are chosen (plan 332, 333), and below that what I have. A small sheet over the window it was opened from; that window is not touched, so closing it leaves the swap as it was.
// It is no window of its own (st.sheet stays): clocks and bots go on, and it goes away by itself with its window or when an offer arrives.
// Where it is: the market stall (players, harbour and what others want), an offer made to me, the market day, giving goods back on a seven, and the two cards that ask for goods. Not in the build list, which shows the costs itself.
// app.js makes it with its helpers (c).
(root => {
  root.OstojaCrib = c => {
    const { st, G, my, me, R, M, sq, btn, ic, dom, cost, card } = c, W = c.words.say, waits = () => G().s.offers.filter(o => o.to.includes(me()) && !o.answers[me()]).map(o => o.id);
    // One row for each thing that can be built or bought: red is what I am short of, a tick what I could pay for now. On a covered phone nothing about my hand.
    function rows() {
      const s = G().s, p = R.cost(s), hand = G().veil ? null : my(), face = { droga: '<i class="nar p-o-droga"></i>', wies: dom(me()), miasto: `<i class="nar p-miasto-${c.T[me()]}"></i>`, rycerz: '<img src="ui/rycerz.webp" alt="">', karta: '<i class="nar p-tb-lupek"></i>' };
      return `<div class="cl2 prc">${['droga', 'wies', 'miasto', ...R.on(s, 'knights') ? ['rycerz'] : [], ...s.tales ? ['karta'] : []].map(k => `<div class="li">${face[k]}<p${k === 'karta' ? ' class="dev"' : ''}>${W(`thing.${k}`)}${M.POINTS[k] ? `<small>${c.pts(R.worth(s)[k])}</small>` : ''}</p>${cost(p[k], hand)}${hand ? `<span class="can">${M.canPay(hand, p[k]) ? ic('ptaszek') : ''}</span>` : ''}</div>`).join('')}</div>${hand ? `<p class="note">${W('prices.red')}</p><h5>${W('prices.mine')}</h5><div class="have">${M.GOODS.map(k => card(k, hand[k] || 0, hand[k] ? '' : 'none')).join('')}</div>` : ''}`;
    }

    const open = at => st.crib?.at === at;
    // The tutorial has a costs shortcut on market day only, where it is a step of its own.
    function button(at) {
      if (G().lesson && at !== 'market') return '';
      if (['market', 'trade', 'offer'].includes(at)) return sq(`crib:${at}`, 'mlotek', W('prices'), 'crib-key');
      return btn(`crib:${at}`, ic('koszty'), 'cribb', W('prices'));
    }
    const sheet = at => open(at) ? `<div class="veil_" data-a="uncrib"></div><section class="pn crib${G().lesson ? ' under' : ''} pn-okno"><div class="hd2"><h4>${W('prices')}</h4>${sq('uncrib', 'krzyzyk', W('close'))}</div>${['discard', 'market'].includes(at) ? c.left() : ''}${rows()}</section>` : '';
    const tick = () => { if (st.crib && (st.crib.at !== st.sheet || waits().some(id => !st.crib.seen.includes(id)))) st.crib = null; };      // before every drawing
    const back = () => { const was = !!st.crib; st.crib = null; return was; };      // Escape and the phone's Back close the crib first
    return { actions: { crib(at) { st.crib = { at, seen: waits() }; }, uncrib() { st.crib = null; } }, button, sheet, tick, back };
  };
})(globalThis);
