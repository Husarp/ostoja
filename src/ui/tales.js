// Tale cards (App review 3, point 19; cards-dice page: slate cards with an arched window, 1A, kept behind the goods in the hand, 2A): buying one from the build list, the window with my cards,
// playing each of them, the card everybody is shown when somebody plays one, and who holds which award (medallions, 3A). app.js makes it with its helpers (c).
(root => {
  root.OstojaTales = c => {
    const { st, G, my, me, R, M, NAMES, TEAM, B, sq, btn, ic, pic, card, cost, act, aim, field, picker, things, she } = c, GOODS = M.GOODS, say = c.words.say;
    const chronicle = () => R.worth(G().s).kronika;      // the points a Kronika gives in this game
    const tc = (k, cls = '') => `<div class="tc ${cls}" data-tale="${k}"><i class="p-tk-lupek-${k}"></i>${cls === 'mini' ? '' : `<div class="tx"><b>${say(`card.${k}`)}</b><small>${k === 'kronika' && chronicle() !== 1 ? say('card.kronika.n', { n: chronicle() }) : say(`card.${k}.text`)}</small></div>`}</div>`;      // the small ones behind the hand are the picture alone
    const held = () => Object.entries(G().s.tales?.[me()] || {}).filter(x => x[1]);      // my cards: [kind, how many]
    const total = p => { const s = G().s; return s.tales?.[p] ? Object.values(s.tales[p]).reduce((a, b) => a + b, 0) : s.cards?.[p] || 0; };
    const deck = () => { const d = G().s.deck; return typeof d === 'number' ? d : d?.length || 0; };
    const moves = k => R.legal(G().s, me()).filter(m => m.type === 'play' && m.kind === k);
    // Why a card cannot be played now; '' when it can.
    const why = k => { const s = G().s; if (k === 'kronika') return chronicle() === 1 ? say('tale.why.kronika') : say('tale.why.kronika.n', { n: chronicle() }); if (s.turn !== me()) return say('tale.why.turn'); if (!R.acting(s)) return say('tale.why.roll'); if (s.played) return say('tale.why.one'); if (!R.ready(s, me(), k)) return say('tale.why.next'); return moves(k).length ? '' : say('tale.why.no'); };

    // The cards of somebody else, for whoever has won and only watches: to look at, nothing to play.
    const others = p => { const l = Object.entries(G().s.tales[p] || {}).filter(x => x[1]); return `<section class="tlist"><div class="hd2"><h4>${G().names[p]}</h4>${sq('close', 'krzyzyk', say('close'))}</div>${l.length ? `<div class="own">${l.map(([k, n]) => `<div class="own1">${tc(k, 'up')}${n > 1 ? `<b class="badge p-n-kolo-lipa"><s>${n}</s></b>` : ''}</div>`).join('')}</div>` : `<p class="note">${say('tales.held', { n: 0 })}</p>`}</section>`; };
    function tales() {
      if (c.peeked() !== null) return others(c.peeked()); const l = held();
      return `<section class="tlist"><div class="hd2"><h4>${say('tales')}</h4>${sq('close', 'krzyzyk', say('close'))}</div>${l.length ? `<div class="own">${l.map(([k, n]) => btn(`tale:${k}`, `${tc(k, why(k) ? 'fresh' : 'up')}${n > 1 ? `<b class="badge p-n-kolo-lipa"><s>${n}</s></b>` : ''}${why(k) ? `<span class="why">${why(k)}</span>` : `<span class="b kon x-on lt tag">${ic('k-graj')}${say('play')}</span>`}`, 'own1', `${say(`card.${k}`)}${n > 1 ? ` × ${n}` : ''}`)).join('')}</div>` : `<p class="note">${say('tales.none', { goods: Object.keys(R.cost(G().s).karta).map(k => NAMES[k]).join(', ') })}</p>`}</section>`;
    }
    // One card large, with what it asks for under it.
    function tale() {
      const k = st.tale; if (!held().some(x => x[0] === k)) return tales(); const no = why(k), back = B('on', 'sheet:tales', `${ic('k-wroc')}${say('back')}`), asks = key => `<div class="hd2"><h5>${say(key)}</h5>${c.crib.button('tale')}</div>`, two = (act_, label, ok = true) => `<div class="two">${back}${B('off', ok ? act_ : 'none', label, ok ? '' : 'off')}</div>`;
      const ask = () => {
        if (k === 'danina') return `${asks('tale.which')}<div class="gds">${GOODS.map(g => btn(`askgood:${g}`, card(g, my()[g]), `gd${st.ask === g ? ' on' : ''}`, NAMES[g])).join('')}</div>${two(`tell:${k}`, `${ic('k-graj')}${say('play')}`, !!st.ask)}`;
        if (k === 'wozy') { const n = Object.values(st.picks?.take || {}).reduce((a, b) => a + b, 0); return `${asks('tale.two')}${picker('take', (g, p) => p)}${two(`tell:${k}`, `${ic('k-zgoda')}${say('tale.take', { n })}`, n === 2)}`; }
        if (k === 'dozynki') return `<p class="note">${say('tale.field')}</p>${two(`tellat:${k}`, `${ic('k-cel')}${say('tale.field.go')}`)}`;
        if (k === 'zaciag') return `<p class="note">${say('tale.home')}</p>${two(`tellat:${k}`, `${ic('k-cel')}${say('tale.home.go')}`)}`;
        return `<p class="note">${say(k === 'drogowcy' ? 'tale.roads' : 'tale.rate')}</p>${two(`tell:${k}`, `${ic('k-graj')}${say('play')}`)}`;
      };
      return `<section class="one">${tc(k, 'big')}<div class="ask pn pn-okno">${no ? `<p class="note">${no}</p>${back}` : ask()}</div></section>${c.crib.sheet('tale')}`;
    }

    // ---- for the other screens
    const buyItem = may => {      // in the build list
      if (!G().s.tales) return ''; if (!may) return `<div class="li poor look"><i class="nar p-tb-lupek"></i><p class="dev">${say('thing.karta')}</p>${cost(R.cost(G().s).karta, G().veil ? null : my())}</div>`; const can = M.canPay(my(), R.cost(G().s).karta), ready = can && deck() > 0;
      return btn(ready ? 'buy' : 'cant:karta', `<i class="nar p-tb-lupek"></i><p class="dev">${say('thing.karta')}</p>${cost(R.cost(G().s).karta, my())}${ic('wprawo')}`, `li${ready ? '' : ' poor'}${can && deck() ? '' : ' short'}`);
    };
    // The sixth card of the hand: all my tale cards as one pile with their number. It is there from the start, grey like goods I have none of, so nothing moves when the first one comes.
    const slot = (p = me()) => {
      if (!G().s.tales) return ''; const n = total(p), under = Math.min(5, Math.max(0, n - 1));
      return btn('sheet:tales', `${Array.from({ length: under }, (_, i) => `<i class="peek p-tb-lupek" style="--d:${under - i}"></i>`).join('')}<i class="kd"><i class="pc p-tb-lupek"></i><b class="p-n-kolo-lipa"><s>${n}</s></b></i>`, `stack tale${n ? '' : ' zero'}`, say('tales.held', { n }));
    };
    const medals = p => Object.keys(R.AWARDS).filter(k => G().s.awards?.[k] === p).map(k => `<i class="p-aw-a-${k}" title="${say(`award.${k}`)}"></i>`).join('');
    // What the plate of a player shows, in words, to be read aloud: person or which bot, and the medals. Nothing else about what they have.
    const about = p => {
      const s = G().s, bot = c.botOf(p);
      return [bot === undefined ? say('person') : say('level.bot', { level: say(`level.${bot}`).toLowerCase() }), ...Object.keys(R.AWARDS).filter(k => s.awards?.[k] === p).map(k => say(`award.${k}`).toLowerCase())].join(', ');
    };
    // The card shown to everybody when somebody plays one, and my own when I have just bought it. who = the player's name, e = the event.
    function shown(e, who, mine) {
      const card = (head, title, text) => ({ pic: tc(e.kind, 'big'), html: `${head}<p>${text}</p>`, label: `${title}, ${say(`card.${e.kind}`)}. ${text}`.replace(/\.$/, '') });
      if (e.type === 'buy') return card(`<b>${say('tale.new')}</b>`, say('tale.new'), say(e.kind === 'kronika' ? 'tale.secret' : 'tale.next'));
      const what = say(`tale.${e.kind}`, { good: NAMES[e.good], goods: Object.entries(e.get || {}).map(([g, n]) => say('amount', { n, good: NAMES[g] })).join(', ') });
      const title = say('tale.tells', { who, she: she(e.player) }); return card(`<div class="ev"><span class="wh" style="--c:${TEAM[e.player]}">${c.face(e.player)}</span><b>${title}</b></div>`, title, mine && e.from?.includes(me()) ? say('tale.lose', { goods: say('amount', { n: 1, good: NAMES[e.good] }) }) : what);
    }

    const actions = {
      tale(k) { st.tale = k; st.ask = null; (st.picks ??= {}).take = {}; st.sheet = 'tale'; }, askgood(k) { st.ask = k; },
      tell(k) {
        const move = { type: 'play', kind: k, ...(k === 'danina' ? { good: st.ask } : k === 'wozy' ? { get: Object.fromEntries(Object.entries(st.picks?.take || {}).filter(x => x[1])) } : {}) };
        st.sheet = null; act(move, () => { if (k === 'drogowcy' && G().s.free > 0) aim('droga'); });
      },
      tellat(k) { const places = moves(k).map(m => m.cell || m.place); st.sheet = null; field(k, places); },
      buy() { st.sheet = null; act({ type: 'buy' }); },
    };
    return { sheets: { tales, tale }, actions, held, total, deck, tc, buyItem, slot, medals, about, shown };
  };
})(globalThis);
