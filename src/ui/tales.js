// Tale cards (App review 3, point 19; cards-dice page: slate cards with an arched window, 1A, kept behind the goods in the hand, 2A): buying one from the build list, the window with my cards,
// playing each of them, the card everybody is shown when somebody plays one, and who holds which award (medallions, 3A). app.js makes it with its helpers (c).
(root => {
  root.OstojaTales = c => {
    const { st, G, my, me, R, M, NAMES, B, sq, btn, ic, pic, dom, card, cost, count, act, aim, field, picker, things } = c, GOODS = M.GOODS, say = root.OstojaWords.say;
    const tc = (k, cls = '') => `<div class="tc ${cls}" data-tale="${k}"><i class="p-tk-lupek-${k}"></i>${cls === 'mini' ? '' : `<div class="tx"><b>${R.TALES[k].name}</b><small>${R.TALES[k].text}</small></div>`}</div>`;      // the small ones behind the hand are the picture alone
    const held = () => Object.entries(G().s.tales?.[me()] || {}).filter(x => x[1]);      // my cards: [kind, how many]
    const total = p => { const s = G().s; return s.tales?.[p] ? Object.values(s.tales[p]).reduce((a, b) => a + b, 0) : s.cards?.[p] || 0; };
    const deck = () => { const d = G().s.deck; return typeof d === 'number' ? d : d?.length || 0; };
    const moves = k => R.legal(G().s, me()).filter(m => m.type === 'play' && m.kind === k);
    // Why a card cannot be played now; '' when it can.
    const why = k => { const s = G().s; if (k === 'kronika') return say('tale.why.kronika'); if (s.turn !== me()) return say('tale.why.turn'); if (!R.acting(s)) return say('tale.why.roll'); if (s.played) return say('tale.why.one'); if (!R.ready(s, me(), k)) return say('tale.why.next'); return moves(k).length ? '' : say('tale.why.no'); };

    function tales() {
      const l = held();
      return `<section class="tlist"><div class="hd2"><h4>Opowieści</h4>${sq('close', 'krzyzyk', 'Zamknij')}</div>${l.length ? `<div class="own">${l.map(([k, n]) => btn(`tale:${k}`, `${tc(k, why(k) ? 'fresh' : 'up')}${n > 1 ? `<b class="badge p-n-kolo-lipa"><s>${n}</s></b>` : ''}${why(k) ? `<span class="why">${why(k)}</span>` : `<span class="b kon x-on lt tag">${ic('k-graj')}Zagraj</span>`}`, 'own1', `${R.TALES[k].name}${n > 1 ? ` × ${n}` : ''}`)).join('')}</div>` : `<p class="note">Nie masz jeszcze żadnej opowieści.<br>Kupisz ją przy budowaniu: ${Object.keys(R.cost(G().s).karta).map(k => NAMES[k]).join(', ')}.</p>`}</section>`;
    }
    // One card large, with what it asks for under it.
    function tale() {
      const k = st.tale; if (!held().some(x => x[0] === k)) return tales(); const no = why(k), back = B('on', 'sheet:tales', `${ic('k-wroc')}Wróć`), two = (act_, label, ok = true) => `<div class="two">${back}${B('off', ok ? act_ : 'none', label, ok ? '' : 'off')}</div>`;
      const ask = () => {
        if (k === 'danina') return `<h5>Który towar?</h5><div class="gds">${GOODS.map(g => btn(`askgood:${g}`, card(g, my()[g]), `gd${st.ask === g ? ' on' : ''}`, NAMES[g])).join('')}</div>${two(`tell:${k}`, `${ic('k-graj')}Zagraj`, !!st.ask)}`;
        if (k === 'wozy') { const n = Object.values(st.picks?.take || {}).reduce((a, b) => a + b, 0); return `<h5>Weź dwa towary</h5>${picker('take', (g, p) => p)}${two(`tell:${k}`, `${ic('k-zgoda')}Biorę ${n} z 2`, n === 2)}`; }
        if (k === 'dozynki') return `<p class="note">Wybierz pole przy swoim domu.</p>${two(`tellat:${k}`, `${ic('k-cel')}Wybierz pole`)}`;
        if (k === 'zaciag') return `<p class="note">Wybierz swój dom.</p>${two(`tellat:${k}`, `${ic('k-cel')}Wybierz dom`)}`;
        return `<p class="note">${k === 'drogowcy' ? 'Postawisz dwie drogi za darmo.' : 'Do końca tury bank bierze 2 za 1.'}</p>${two(`tell:${k}`, `${ic('k-graj')}Zagraj`)}`;
      };
      return `<section class="one">${tc(k, 'big')}<div class="ask pn pn-okno">${no ? `<p class="note">${no}</p>${back}` : ask()}</div></section>`;
    }

    // ---- for the other screens
    const buyItem = may => {      // in the build list
      if (!G().s.tales) return ''; const can = M.canPay(my(), R.cost(G().s).karta), ready = may && can && deck() > 0;
      return btn(ready ? 'buy' : 'cant:karta', `<i class="nar p-tb-lupek"></i><p>Opowieść</p>${cost(R.cost(G().s).karta, my())}${ic('wprawo')}`, `li${ready ? '' : ' poor'}${can && deck() ? '' : ' short'}`);
    };
    // The sixth card of the hand: all my tale cards as one pile with their number. It is there from the start, grey like goods I have none of, so nothing moves when the first one comes.
    const slot = () => {
      if (!G().s.tales) return ''; const n = total(me()), under = Math.min(5, Math.max(0, n - 1));
      return btn('sheet:tales', `${Array.from({ length: under }, (_, i) => `<i class="peek p-tb-lupek" style="--d:${under - i}"></i>`).join('')}<i class="kd"><i class="pc p-tb-lupek"></i><b class="p-n-kolo-lipa"><s>${n}</s></b></i>`, `stack tale${n ? '' : ' zero'}`, `Opowieści: ${n}`);
    };
    const medals = p => Object.keys(R.AWARDS).filter(k => G().s.awards?.[k] === p).map(k => `<i class="p-aw-a-${k}" title="${R.AWARDS[k].name}"></i>`).join('');
    const about = p => { const s = G().s, cards = total(p), prizes = Object.keys(R.AWARDS).filter(k => s.awards?.[k] === p).map(k => R.AWARDS[k].name.toLowerCase()); return `${things(R.count(s, p))}${s.tales && cards ? `, ${count(cards, 'opowieść', 'opowieści', 'opowieści')}` : ''}${prizes.length ? `, ${prizes.join(', ')}` : ''}`; };
    // The card shown to everybody when somebody plays one, and my own when I have just bought it. who = the player's name, e = the event.
    function shown(e, who, mine) {
      const plate = t => `<span class="pn pn-maly">${dom(e.player)}<b>${t}</b></span>`;
      if (e.type === 'buy') return `${tc(e.kind, 'big')}${plate(say('tale.new'))}<p>${say(e.kind === 'kronika' ? 'tale.secret' : 'tale.next')}</p>`;
      const what = say(`tale.${e.kind}`, { good: NAMES[e.good], goods: Object.entries(e.get || {}).map(([g, n]) => `${n} × ${NAMES[g]}`).join(', ') });
      return `${tc(e.kind, 'big')}${plate(say('tale.tells', { who }))}<p>${mine && e.from?.includes(me()) ? say('tale.lose', { goods: `1 × ${NAMES[e.good]}` }) : what}</p>`;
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
