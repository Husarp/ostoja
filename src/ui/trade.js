// Trade and the seven (App review 3, points 14 and 16): the market stall with the bank and with my offer and what everybody answers, the small window for an offer somebody made to me,
// and the window where goods are given away after a seven. app.js makes it with its helpers (c); the windows are markup, the taps are actions that go into app.js's DO.
(root => {
  root.OstojaTrade = c => {
    const { st, G, my, me, R, M, NAMES, B, sq, btn, ic, pic, dom, card, sw, seg, things, goods, deal, stall, amount, act } = c, GOODS = M.GOODS;
    const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0), clean = o => Object.fromEntries(Object.entries(o || {}).filter(x => x[1] > 0));
    const picks = name => (st.picks ??= {})[name] ??= {};
    // Five cards for choosing several goods: a tap on a card adds one to the pile `name`, the small plate under it takes one back.
    const picker = (name, shown, none = () => false) => `<div class="gds pick">${GOODS.map(k => { const n = picks(name)[k] || 0; return `<div class="pk">${btn(`mark:${name}:${k}`, card(k, shown(k, n)), `gd${n ? ' on' : ''}${none(k) ? ' none' : ''}`, `${NAMES[k]}: dodaj`)}${n ? B('on', `unmark:${name}:${k}`, `−${n}`, 'less', `${NAMES[k]}: odejmij`) : '<i class="less"></i>'}</div>`; }).join('')}</div>`;
    const short = (name, max = 9) => { const c = name.match(/&[^;]+;|[\s\S]/gu) || []; return c.length > max ? `${c.slice(0, max - 1).join('').trim()}.` : name; };      // a long name stays on one line, cut with a dot; &#60; is one letter
    const list = o => Object.entries(o || { any: '?' }).map(([k, n]) => k === 'any' ? `<span><s>${n}</s><i class="p-kb-lipa any"></i></span>` : `<span><s>${n}</s>${pic(`g-${k}`)}</span>`).join('');
    const words = o => !o ? 'cokolwiek' : Object.entries(o).map(([k, n]) => k === 'any' ? `${n} × cokolwiek` : `${n} × ${NAMES[k]}`).join(', ');
    const mine = () => G().s.offers.filter(o => o.from === me()), asked = () => G().s.offers.filter(o => o.to.includes(me()) && !o.answers[me()]);
    // Answers of others that I could take right now: the number on the trade button.
    const waiting = () => mine().reduce((n, o) => n + Object.values(o.answers).filter(a => a !== 'nie' && M.canPay(my(), a.get)).length, 0);
    const open = () => G().s.made[me()] < R.OFFERS, left = g => !g || !!g.any;      // left: this side of an offer is left open

    // My offers side by side, a column each; a row for every player, so that who answered what is read across.
    function table(offers) {
      const g = G(), n = g.names.length, rows = Array.from({ length: n - 1 }, (_, i) => (me() + 1 + i) % n).filter(p => offers.some(o => o.to.includes(p))), one = offers.length === 1;
      const cell = (o, p) => {
        if (!o.to.includes(p)) return '<div class="an"></div>'; const a = o.answers[p];
        if (!a) return `<div class="an wait">${one ? 'myśli' : ''}<i class="dots"><i></i><i></i><i></i></i></div>`; if (a === 'nie') return `<div class="an no">${ic('krzyzyk')}nie</div>`;
        const can = M.canPay(my(), a.get), body = a.yes ? `${ic('ptaszek')}tak` : o.get?.any ? `${one ? '<em>da</em>' : ''}<span class="gs">${list(a.give)}${one ? `<em>${Object.keys(a.give).map(k => NAMES[k]).join(' i ')}</em>` : ''}</span>` : `<span class="gs">${list(a.give)}</span><span class="za"><em>za</em><span class="gs">${list(a.get)}</span></span>`;
        return B('on', can ? `take:${o.id}:${p}` : 'none', body, `an yes${can ? '' : ' off'}${one ? ' wide' : ''}`, `${g.real?.[p] ?? g.names[p]} daje ${words(a.give)} za ${words(a.get)}${can ? '' : ' (nie stać cię)'}`);
      };
      return `<div class="mx n${offers.length}"><i class="corner"></i>${offers.map(o => `<div class="of"><span class="gs">${list(o.give)}</span>${ic('wprawo')}<span class="gs">${list(o.get)}</span>${B('on', `cancel:${o.id}`, `${ic('krzyzyk')}${one ? '<em>wycofaj</em>' : ''}`, 'drop', `Wycofaj ofertę: ${words(o.give)} za ${words(o.get)}`)}</div>`).join('')}${rows.map(p => `<div class="who">${dom(p)}<p class="${c.wide(g.names[p], 9).trim()}">${short(g.names[p])}</p></div>${offers.map(o => cell(o, p)).join('')}`).join('')}</div>`;
    }
    function builder(t) {
      const any = t.get === 'any';
      return `<div class="hn"><h5>Oddajesz</h5>${amount('n')}</div>${goods('give', null, k => my()[k] < t.n)}<div class="hn"><h5>Chcesz</h5>${any ? '' : amount('m')}</div>${goods('get')}<div class="anyrow">${sw('anyget:1', 'cokolwiek × 1', any && t.m === 1)}${sw('anyget:2', 'cokolwiek × 2', any && t.m === 2)}</div>`;
    }
    function trade() {
      const g = G(), mineTurn = g.turn === me(), t = st.trade ??= { tab: mineTurn && !waiting() ? 'bank' : 'gracze', give: null, get: null, n: 1, m: 1 }, bank = t.tab === 'bank' && mineTurn, tabs = mineTurn ? seg('trade.tab', t.tab, [['bank', 'Bank i porty'], ['gracze', 'Gracze']]) : '', note = t.note ? `<p class="note">${t.note}</p>` : '';
      if (bank) { const r = k => R.rate(g.s, me(), k), need = t.give && r(t.give), ok = t.give && t.get && t.get !== 'any' && t.give !== t.get && my()[t.give] >= need; return stall(`${tabs}<div class="hn"><h5>Oddajesz</h5></div>${goods('give', k => `${r(k)} za 1`, k => my()[k] < r(k))}${t.give && t.get && t.get !== 'any' ? deal({ [t.give]: need }, { [t.get]: 1 }) : '<div class="deal"></div>'}<div class="hn"><h5>Dostajesz</h5></div>${goods('get')}${note}${B('off', ok ? 'swap' : 'none', `${ic('k-wymien')}Wymień`, `go${ok ? '' : ' off'}`)}`); }
      const offers = mine(), more = open();
      if (offers.length && !(t.make && more)) return stall(`${tabs}<div class="hn"><h5>Twoja oferta</h5></div>${table(offers)}<p class="note">${t.note || (waiting() ? 'Stuknij, by wymienić.' : 'Czekasz na odpowiedzi.')}</p>${more ? B('off', 'newoffer', `${ic('k-plus')}Nowa oferta`, 'go') : ''}`);
      const main = g.s.phase === 'main' && !g.air, ok = main && t.give && t.get && t.give !== t.get && my()[t.give] >= t.n;
      return stall(`${tabs}${builder(t)}${!main ? '<p class="note">Poczekaj, aż padną kości.</p>' : note}<div class="two${offers.length ? '' : ' solo'}">${offers.length ? B('on', 'offers', `${ic('k-wroc')}Wróć`) : ''}${B('off', ok ? 'swap' : 'none', `${ic('k-wyslij')}Zaproponuj`, ok ? '' : 'off')}</div>`);
    }

    // ---- an offer somebody made to me: a small window, the island stays in sight
    const panel = (html, cls = '') => `<section class="pn ofw pn-okno ${cls}">${html}</section>`;
    function offer() {
      const g = G(), all = asked(), o = all[0]; if (!o) return '';
      const head = `<div class="who1">${dom(o.from)}<p><span class="nme">${g.names[o.from]}</span><small>proponuje wymianę</small></p>${all.length > 1 ? `<b class="nr">1 z ${all.length}</b>` : ''}</div>`, pickGive = left(o.get), pickGet = left(o.give), any = pickGive || pickGet;      // a question: the answer names what was left open
      if (st.reply?.id === o.id) {
        const give = picks('give'), get = picks('get'), full = (g, p) => g?.any ? sum(p) === g.any : sum(p) > 0, so = (g, p) => g?.any ? `<br>Wybrane: ${sum(p)} z ${g.any}.` : '';
        if (any) {
          const ok = (!pickGive || full(o.get, give)) && (!pickGet || full(o.give, get)) && M.canPay(my(), pickGive ? clean(give) : o.get);
          return panel(`${head}<p class="note">${pickGet ? pickGive ? 'Czego szukasz i co za to dasz?' : `Szuka: ${words(o.get)}. Co chcesz w zamian?` : `Dostajesz ${words(o.give)}. Co dasz w zamian?`}${pickGive ? so(o.get, give) : so(o.give, get)}</p>${pickGive ? picker('give', (k, p) => my()[k] - p, k => !!o.give?.[k] || !!get[k] || !my()[k]) : ''}${pickGet ? picker('get', (k, p) => p, k => !!o.get?.[k] || !!give[k]) : ''}<div class="two">${B('on', 'unreply', `${ic('k-wroc')}Wróć`)}${B('off', ok ? `counter:${o.id}` : 'none', `${ic('k-wyslij')}Wyślij`, ok ? '' : 'off')}</div>`, 'low');
        }
        const ok = sum(give) && sum(get) && M.canPay(my(), give);
        return panel(`${head}<h5>Dajesz</h5>${picker('give', (k, p) => my()[k] - p, k => !my()[k] || !!get[k])}<h5>Chcesz</h5>${picker('get', (k, p) => p, k => !!give[k])}<div class="two">${B('on', 'unreply', `${ic('k-wroc')}Wróć`)}${B('off', ok ? `counter:${o.id}` : 'none', `${ic('k-wyslij')}Wyślij`, ok ? '' : 'off')}</div>`, 'low');
      }
      const can = o.get?.any ? GOODS.reduce((n, k) => n + (o.give?.[k] ? 0 : my()[k]), 0) >= o.get.any : !o.get || M.canPay(my(), o.get);
      return panel(`${head}<div class="two lbl"><h5>Oddajesz</h5><h5>Dostajesz</h5></div>${deal(o.get, o.give)}${can ? '' : '<p class="note">Nie masz tych towarów.</p>'}<div class="${any ? 'two' : 'three'}">${B('on', `refuse:${o.id}`, `${ic('k-nie')}Nie`)}${any ? B('off', can ? `reply:${o.id}` : 'none', `${ic('k-dalej')}Wybierz`, can ? '' : 'off') : B('on', `reply:${o.id}`, 'Inaczej') + B('off', can ? `accept:${o.id}` : 'none', `${ic('k-zgoda')}Zgoda`, can ? '' : 'off')}</div>`);
    }

    // ---- a seven: more than seven goods, half of what is above goes back to the bank; the window stays until that is done
    function discard() {
      const g = G(), n = R.due(g.s, me()), chosen = sum(picks('drop')), ok = chosen === n;
      return panel(`<div class="hd2"><h4>Siódemka</h4>${sq('sheet:pause', 'zebatka', 'Menu gry', 'gear')}</div><p class="note">Masz ${things(R.count(g.s, me()))}. Oddaj <b>${n}</b>: połowę tego, co ponad ${R.HAND}.</p>${picker('drop', (k, p) => my()[k] - p, k => !my()[k])}${B('off', ok ? 'discard' : 'none', `${ic('k-zgoda')}Oddaję ${chosen} z ${n}`, `go${ok ? '' : ' off'}`)}`, 'low');
    }

    const actions = {
      anyget(n) { Object.assign(st.trade, { get: 'any', m: +n, note: '' }); }, newoffer() { Object.assign(st.trade, { make: true, note: '' }); }, offers() { Object.assign(st.trade, { make: false, note: '' }); },
      mark(v) {
        const [name, k] = v.split(':'), p = picks(name), g = G(), o = st.sheet === 'offer' ? asked()[0] : null, total = sum(p);
        const most = st.sheet === 'discard' ? R.due(g.s, me()) : name === 'take' ? 2 : o && (name === 'give' ? o.get : o.give)?.any || Infinity;
        if (total >= most || name !== 'get' && name !== 'take' && (p[k] || 0) >= my()[k]) return; if (o && (picks(name === 'give' ? 'get' : 'give')[k] || left(name === 'give' ? o.get : o.give) && (name === 'give' ? o.give : o.get)?.[k])) return;
        p[k] = (p[k] || 0) + 1;
      },
      unmark(v) { const [name, k] = v.split(':'), p = picks(name); if (p[k]) p[k]--; },
      reply(id) { const o = G().s.offers.find(x => x.id === +id); if (!o) return; st.reply = { id: +id }; const q = R.asks(o), give = q ? {} : clean(Object.fromEntries(Object.entries(o.get).map(([k, n]) => [k, Math.min(n, my()[k])]))); Object.assign(st.picks ??= {}, { give, get: q ? {} : { ...o.give } }); }, unreply() { st.reply = null; },
      counter(id) { const o = G().s.offers.find(x => x.id === +id); if (!o) return; const q = R.asks(o), give = q && !left(o.get) ? { ...o.get } : clean(picks('give')), get = q && !left(o.give) ? { ...o.give } : clean(picks('get')); st.sheet = st.reply = null; act({ type: 'counter', offer: o.id, give, get }); },
      take(v) { const [id, from] = v.split(':'); if (st.trade) st.trade.note = ''; act({ type: 'take', offer: +id, from: +from }); },
      discard(give) { const d = give && typeof give === 'object' ? give : clean(picks('drop')); st.sheet = null; st.picks = {}; act({ type: 'discard', give: d }); },
      swap() {
        const t = st.trade; t.note = '';
        if (t.tab === 'bank' && G().turn === me()) { const { give, get } = t; act({ type: 'bank', give, get }, () => c.note(`Wymienione: masz ${my()[get]} × ${NAMES[get]}`)); }
        else {
          if (!open()) { t.note = 'W tej turze już nie możesz proponować'; return; }
          const give = { [t.give]: t.n }, get = t.get === 'any' ? { any: t.m } : { [t.get]: t.m }; Object.assign(t, { make: false, note: '', n: 1, m: 1 }); t.give = t.get = null; return act({ type: 'offer', to: R.partners(G().s, me()), give, get });
        }
        t.give = t.get = null;
      },
    };
    return { sheets: { trade, offer, discard }, actions, waiting, picker };
  };
})(globalThis);
