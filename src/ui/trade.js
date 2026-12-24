// Trade and the seven (App review 3, points 14 and 16; App review 4, points 19-26 and 48): the market stall with its three hanging signs (harbour, players, who wants what), the small window for an offer somebody made to me,
// and the window where goods are given away after a seven. app.js makes it with its helpers (c); the windows are markup, the taps are actions that go into app.js's DO. All words are in words.js.
// The stall has one size for everything: the signs, a middle part of a fixed height, a place for one line on the counter, the buttons. Whatever is chosen changes only what is painted in them.
(root => {
  root.OstojaTrade = c => {
    const { st, G, my, me, R, M, NAMES, B, sq, btn, ic, pic, dom, card, sw, things, stand, act, settle, holdOn } = c, GOODS = M.GOODS, say = c.words.say, TABS = ['port', 'gracze', 'targ'];
    const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0), clean = o => Object.fromEntries(Object.entries(o || {}).filter(x => x[1] > 0)), copy = o => o && { ...o };
    const picks = name => (st.picks ??= {})[name] ??= {}, label = p => ({ who: G().real?.[p] ?? G().names[p] });
    const short = (name, max = 12) => { const c = name.match(/&[^;]+;|[\s\S]/gu) || []; return c.length > max ? `${c.slice(0, max - 1).join('').trim()}.` : name; };      // a long name stays on one line, cut with a dot; &#60; is one letter
    // Goods as small pictures. mine: they would come out of my hand, so what I do not have is red.
    const lacks = (o, k, n) => k !== 'any' && (my()[k] || 0) < n;
    const list = (o, mine = false) => `<span class="gs">${Object.entries(o || { any: '?' }).map(([k, n]) => `<span${mine && lacks(o, k, n) ? ' class="lack"' : ''}><s>${n}</s>${k === 'any' ? '<i class="p-kb-lipa any"></i>' : pic(`g-${k}`)}</span>`).join('')}</span>`;
    const words = o => !o ? say('any') : Object.entries(o).map(([k, n]) => k === 'any' ? say('any.n', { n }) : say('amount', { n, good: NAMES[k] })).join(', '), missing = o => o && !o.any ? words(Object.fromEntries(M.missing(my(), o))) : '';
    const mine = () => G().s.offers.find(o => o.from === me()), asked = () => G().s.offers.filter(o => o.to.includes(me()) && !o.answers[me()]);
    // Answers of others that I could take right now: with the offers that wait for me the number on the trade button.
    const waiting = () => Object.values(mine()?.answers || {}).filter(a => a !== 'nie' && M.canPay(my(), a.get)).length;
    const open = () => G().s.made[me()] < R.OFFERS, now = () => R.acting(G().s) && !G().air, left = g => !g || !!g.any, silent = o => !o.give && !o.get;      // left: this side of an offer is left open; silent: "what are you looking for?"

    // The cards for choosing goods: a tap adds, the plate under a card takes away. The number at the top is what I hold, the large one what is chosen; nothing grows or moves.
    const cards = ({ name, chosen, held = k => my()[k], none = () => false, under = () => '', add = 'mark', less = 'unmark', any }) => `<div class="gds pick${any ? ' six' : ''}">${[...GOODS, ...any ? ['any'] : []].map(k => {
      const n = chosen[k] || 0, word = k === 'any' ? say('any') : NAMES[k], face = k === 'any' ? '<i class="kd"><i class="pc p-kb-lipa any"></i></i>' : card(k, held(k));
      return `<div class="pk">${btn(`${add}:${name}:${k}`, `${face}${n ? `<b class="sel p-n-kolo-lipa"><s>${n}</s></b>` : ''}`, `gd${n ? ' on' : ''}${none(k) ? ' none' : ''}`, say('add', { good: word }))}${n ? B('on', `${less}:${name}:${k}`, '−', 'less', say('less', { good: word })) : `<span class="less">${under(k)}</span>`}</div>`;
    }).join('')}</div>`;
    const picker = (name, shown, none) => cards({ name, chosen: picks(name), held: k => shown(k, picks(name)[k] || 0), none });

    // ---- the market stall
    const fresh = tab => ({ tab: tab || (waiting() ? silent(mine()) ? 'targ' : 'gracze' : st.play.stall), port: { give: {}, get: {} }, gracze: { give: {}, get: {} }, note: '', make: false });
    const T = () => st.trade?.port ? st.trade : st.trade = fresh();
    const signs = tab => `<div class="tb3">${TABS.map(k => btn(`tab:${k}`, `<img src="a/szyldy-${k}.webp" alt=""><span>${say(`tab.${k}`)}</span>${k === 'targ' && asked().length ? `<b class="badge p-n-kolo-lipa"><s>${asked().length}</s></b>` : ''}`, k === tab ? 'on' : '', say(`tab.${k}`), ` aria-pressed="${k === tab}"`)).join('')}</div>`;
    const counter = (html, note) => `<div class="cnt"><div>${note ? `<p class="note">${note.replace(/(\d) × /g, '$1\u00a0×\u00a0')}</p>` : html}</div></div>`, line = (a, b = '') => `<p class="note">${a}${b ? ` ${b}` : ''}</p>`, deal = (give, get, mine) => `<div class="deal">${list(give, mine)}${ic('wymiana')}${list(get)}</div>`;
    const go = (a, text, ok) => B('off', ok ? a : 'none', text, ok ? '' : 'off');
    const side = (tab, name, title, more) => { const t = T()[tab], other = t[name === 'give' ? 'get' : 'give'], skip = tab === 'gracze'; return `<div class="hn"><h5>${title}</h5>${skip ? sw(`open:${name}`, say('skip'), !sum(t[name]) && sum(other) > 0) : ''}</div>${cards({ name: `${tab}:${name}`, chosen: t[name], add: 'plus', less: 'minus', any: skip, ...more, none: k => !!other[k] && k !== 'any' || more.none(k) })}`; };
    const lots = () => { const { give } = T().port; return Object.entries(give).reduce((n, [k, x]) => n + x / rate(k), 0); }, rate = k => R.rate(G().s, me(), k);

    function port(t) {
      const { give, get } = t.port, n = lots(), m = sum(get), turn = G().turn === me(), can = GOODS.some(k => my()[k] >= rate(k)), ok = turn && now() && n > 0 && n === m;
      const hint = !turn ? say('port.turn') : !now() ? say('dice.first') : !n && !m ? say(can ? 'port.pick' : 'port.none') : n > m ? say('port.more', { things: things(n - m) }) : n < m ? say('port.over', { things: things(n) }) : '';
      return [side('port', 'give', say('give'), { none: k => my()[k] < rate(k), under: k => `<small>${say('rate', { n: rate(k) })}</small>` }) + side('port', 'get', say('get'), { none: () => false }), counter(deal(give, get), t.note || hint), `<div class="two solo">${go('swap', ic('k-wymien') + say('port.go'), ok)}</div>`];
    }
    function players(t) {
      const o = mine(); if (o && !(t.make && open())) return answers(t, o);
      const { give, get } = t.gracze, a = sum(give), b = sum(get), able = now() && open(), ok = able && (a || b), to = R.partners(G().s, me());
      const what = !a && !b ? line(say('offer.pick')) : !a ? line(say('offer.whatFor'), list(get)) : !b ? line(say('offer.whatGive'), list(give)) : deal(give, get), who = to.length === 1 && G().names.length > 2 && ok ? `<small>${say('offer.to', { who: short(G().names[to[0]]) })}</small>` : '';
      return [side('gracze', 'give', say('give'), { none: k => k !== 'any' && !my()[k] }) + side('gracze', 'get', say('want'), { none: () => false }), counter(what + who, t.note || (!now() ? say('dice.first') : !open() ? say('offers.none') : '')),
        `<div class="two">${o ? B('on', 'offers', ic('k-wroc') + say('back')) : B('on', a || b ? 'announce' : 'none', say('wish.go'), a || b ? '' : 'off')}${go('swap', say(ok && !(a && b) ? 'ask.go' : 'offer.go'), ok)}</div>`];
    }
    // One player in a list: the house, the name, what it is about, and at most one button.
    const row = (p, html, button = '', cls = '') => `<div class="rowp ${cls}">${dom(p)}<p><b class="${c.wide(G().names[p], 12).trim()}">${short(G().names[p], 16)}</b><span class="ex">${html}</span></p>${button}</div>`;
    const take = (o, p) => { const a = o.answers[p], can = M.canPay(my(), a.get); return row(p, `${a.yes ? `<em>${say('row.yes')}</em>` : `<em>${say('row.gives')}</em>${list(a.give)}<em>${say('row.for')}</em>${list(a.get, true)}`}`, B('off', can ? `take:${o.id}:${p}` : 'none', say('row.take'), can ? '' : 'off', `${say('row.label', { ...label(p), give: words(a.give), get: words(a.get) })}${can ? '' : ` ${say('row.short', { goods: missing(a.get) })}`}`), 'yes'); };
    const thinks = p => row(p, `<em>${say('row.thinks')}</em><i class="dots"><i></i><i></i><i></i></i>`, '', 'wait'), no = p => row(p, `${ic('krzyzyk')}<em>${say('row.no')}</em>`, '', 'no');
    const others = () => { const n = G().names.length; return Array.from({ length: n - 1 }, (_, i) => (me() + 1 + i) % n); };
    function answers(t, o) {      // everybody I asked, one row each: I choose with whom, or nobody
      const l = others().filter(p => o.to.includes(p)), hint = waiting() ? say('offer.choose') : l.every(p => o.answers[p] === 'nie') ? say('offer.allNo') : l.every(p => o.answers[p]) ? say('offer.choose') : say('offer.wait');
      return [`<div class="hn mine"><h5>${say(R.asks(o) ? 'offer.asked' : 'offer.mine')}</h5><div class="deal">${list(o.give)}${ic('wymiana')}${list(o.get)}</div></div><div class="wl">${l.map(p => !o.answers[p] ? thinks(p) : o.answers[p] === 'nie' ? no(p) : take(o, p)).join('')}</div>`, counter(line(hint), t.note),
        `<div class="two">${B('on', `cancel:${o.id}`, ic('k-nie') + say('offer.nobody'))}${go('newoffer', say('offer.new'), open())}</div>`];
    }
    function wants(t) {      // what everybody looks for, without a word about my own goods: their offers to me, the answers to my question, what they have announced
      const s = G().s, o = mine(), q = o && silent(o) ? o : null, own = s.wishes?.[me()], able = now() && open();
      const about = p => {
        const his = asked().find(x => x.from === p), a = q?.answers[p], w = s.wishes?.[p];
        if (his) { const plain = !R.asks(his), can = !plain || M.canPay(my(), his.get); return row(p, `<em>${say('row.gives')}</em>${list(his.give)}<em>${say('row.for')}</em>${list(his.get, true)}`, plain ? B('off', can ? `agree:${his.id}` : 'none', say('row.agree'), can ? '' : 'off', can ? '' : say('ofw.lack', { goods: missing(his.get) })) : B('off', `answer:${his.id}`, say('row.answer')), 'yes'); }
        if (a && a !== 'nie') return take(q, p); if (q && q.to.includes(p) && !a) return thinks(p);
        if (w) return row(p, `${w.get ? `<em>${say('row.wants')}</em>${list(w.get)}` : ''}${w.give ? `<em>${say('row.offers')}</em>${list(w.give)}` : ''}`, able && R.partners(s, me()).includes(p) ? B('on', `have:${p}`, say('row.have')) : '');
        return a ? no(p) : row(p, `<em>${say('row.silent')}</em>`, '', 'wait');
      };
      const hint = own ? `<div class="own2"><p class="note">${say('wants.mine')}</p><div class="deal">${own.give ? list(own.give) : ''}${ic('wymiana')}${own.get ? list(own.get) : ''}</div>${B('on', 'hush', ic('krzyzyk'), 'drop', say('wants.stop'))}</div>` : line(say('wants.hint'));
      return [`<div class="hn"><h5>${say('wants')}</h5></div><div class="wl">${others().map(about).join('')}</div>`, counter(hint, t.note || (!now() ? say('dice.first') : !open() ? say('offers.none') : '')), `<div class="two solo">${go('ask', ic('k-wyslij') + say(R.partners(s, me()).length > 1 ? 'wants.ask' : 'wants.askOne'), able)}</div>`];
    }
    function trade() { const t = T(), [body, note, buttons] = { port, gracze: players, targ: wants }[t.tab](t); return stand(`${G().s.fair ? `<p class="fair">${say('market.open')}</p>` : ''}${signs(t.tab)}<div class="mid">${body}</div>${note}${buttons}`); }

    // ---- an offer somebody made to me: a small window, the island stays in sight
    const panel = (html, cls = '') => `<section class="pn ofw pn-okno ${cls}">${html}</section>`;
    function offer() {
      const g = G(), all = asked(), o = all[0]; if (!o) return '';
      const head = `<div class="who1">${dom(o.from)}<p><span class="nme">${g.names[o.from]}</span><small>${say('ofw.head')}</small></p>${all.length > 1 ? `<b class="nr">${say('ofw.count', { n: all.length })}</b>` : ''}</div>`, pickGive = left(o.get), pickGet = left(o.give), any = pickGive || pickGet;      // a question: the answer names what was left open
      if (st.reply?.id === o.id) {
        const give = picks('give'), get = picks('get'), full = (g, p) => g?.any ? sum(p) === g.any : sum(p) > 0, so = (g, p) => g?.any ? `<br>${say('ofw.chosen', { n: sum(p), of: g.any })}` : '', two = ok => `<div class="two">${B('on', 'unreply', ic('k-wroc') + say('back'))}${go(`counter:${o.id}`, ic('k-wyslij') + say('ofw.send'), ok)}</div>`;
        if (any) {
          const ok = (!pickGive || full(o.get, give)) && (!pickGet || full(o.give, get)) && M.canPay(my(), pickGive ? clean(give) : o.get);
          return panel(`${head}<p class="note">${pickGet ? pickGive ? say('ofw.both') : say('ofw.whatFor', { goods: words(o.get) }) : say('ofw.whatGive', { goods: words(o.give) })}${pickGive ? so(o.get, give) : so(o.give, get)}</p>${pickGive ? `${pickGet ? `<h5>${say('ofw.give')}</h5>` : ''}${picker('give', k => my()[k], k => !!o.give?.[k] || !!get[k] || !my()[k])}` : ''}${pickGet ? `${pickGive ? `<h5>${say('want')}</h5>` : ''}${picker('get', k => my()[k], k => !!o.get?.[k] || !!give[k])}` : ''}${two(ok)}`, 'low');
        }
        return panel(`${head}<h5>${say('ofw.give')}</h5>${picker('give', k => my()[k], k => !my()[k] || !!get[k])}<h5>${say('want')}</h5>${picker('get', k => my()[k], k => !!give[k])}${two(sum(give) && sum(get) && M.canPay(my(), give))}`, 'low');
      }
      const can = o.get?.any ? GOODS.reduce((n, k) => n + (o.give?.[k] ? 0 : my()[k]), 0) >= o.get.any : !o.get || M.canPay(my(), o.get), short_ = missing(o.get);
      return panel(`${head}<div class="two lbl"><h5>${say('give')}</h5><h5>${say('get')}</h5></div>${deal(o.get, o.give, true)}<p class="note lackn">${short_ ? say('ofw.lack', { goods: short_ }) : ''}</p><div class="${any ? 'two' : 'three'}">${B('on', `refuse:${o.id}`, ic('k-nie') + say('ofw.no'))}${any ? go(`reply:${o.id}`, ic('k-dalej') + say('ofw.pick'), can) : B('on', `reply:${o.id}`, say('ofw.other')) + go(`accept:${o.id}`, ic('k-zgoda') + say('ofw.yes'), can)}</div>`);
    }

    // ---- a seven: more than seven goods, half of what is above goes back to the bank; the window stays until that is done
    function discard() {
      const g = G(), n = R.due(g.s, me()), chosen = sum(picks('drop')), ok = chosen === n;
      return panel(`<div class="hd2"><h4>${say('seven')}</h4>${sq('sheet:pause', 'zebatka', say('game.menu'), 'gear')}</div><p class="note">${say('seven.how', { things: things(R.count(g.s, me())), n, hand: R.HAND })}</p>${c.left()}${picker('drop', k => my()[k], k => !my()[k])}${B('off', ok ? 'discard' : 'none', `${ic('k-zgoda')}${say('seven.go', { n: chosen, of: n })}`, `go${ok ? '' : ' off'}`)}`, 'low');
    }

    const at = v => { const [tab, name, k] = v.split(':'), t = T()[tab]; return { tab, k, o: t[name], other: t[name === 'give' ? 'get' : 'give'], give: name === 'give' }; };
    const ask = (give, get) => { const t = T(); if (!open() || !now()) return c.note(say(now() ? 'offers.none' : 'dice.first')); const again = !give && !get && mine() && silent(mine()); Object.assign(t, { make: false, note: '' }); act({ type: 'offer', to: R.partners(G().s, me()), give, get }); if (again) c.note(say('offer.wait')); };
    const actions = {
      tab(k) { const t = T(); Object.assign(t, { tab: k, make: false, note: '' }); st.play.stall = k; settle(); },
      plus(v) {
        const { tab, k, o, other, give } = at(v), hand = my(), n = o[k] || 0, no = (key, more) => { c.note(say(key, { good: NAMES[k], ...more })); c.nudge(); }; T().note = '';
        if (k === 'any') { if (n < Math.min(R.ANY, give ? sum(hand) : R.ANY)) { for (const x of GOODS) delete o[x]; o.any = n + 1; } else no('no.more'); return; }
        if (other[k]) return no('no.side'); const step = tab === 'port' && give ? rate(k) : 1; if (give && hand[k] < n + step) return tab === 'port' && !n ? no('no.rate', { n: step }) : no('no.more');
        if (tab === 'port' && !give && sum(o) >= (lots() || GOODS.reduce((s, x) => s + Math.floor(hand[x] / rate(x)), 0))) return lots() ? no('port.over', { things: things(lots()) }) : no('no.bank');      // no more than the bank will give
        delete o.any; o[k] = n + step;
      },
      minus(v) { const { tab, k, o, give } = at(v); T().note = ''; const n = (o[k] || 0) - (tab === 'port' && give ? rate(k) : 1); if (n > 0) o[k] = n; else delete o[k]; },
      open(name) { const t = T(); t.gracze[name] = {}; t.note = ''; }, newoffer() { Object.assign(T(), { make: true, note: '' }); }, offers() { Object.assign(T(), { make: false, note: '' }); },
      ask() { ask(null, null); }, hush() { act({ type: 'wish', give: null, get: null }); },
      announce() {
        const t = T(), { give, get } = t.gracze, s = G().s, w = s.wishes?.[me()], same = (a, b) => [...GOODS, 'any'].every(k => (a?.[k] || 0) === (b?.[k] || 0)); if (!sum(give) && !sum(get)) return c.nudge(); if (w && same(w.give, give) && same(w.get, get)) return c.note(say('wish.same')); if (s.wished?.[me()] >= R.WISHES) return c.note(say('wish.many'));
        Object.assign(t, { tab: 'targ', note: '', gracze: { give: {}, get: {} } }); act({ type: 'wish', give: sum(give) ? copy(give) : null, get: sum(get) ? copy(get) : null });
      },
      have(p) {      // I have what this player looks for: the offer lies ready, I only send it
        const w = G().s.wishes?.[p], t = T(); if (!w) return; const give = w.get?.any ? { any: Math.min(w.get.any, sum(my())) } : Object.fromEntries(Object.entries(w.get || {}).map(([k, n]) => [k, Math.min(n, my()[k])])); Object.assign(t, { tab: 'gracze', make: true, note: '', gracze: { give: clean(give), get: { ...w.give } } });
      },
      agree(id) { T().note = ''; act({ type: 'accept', offer: +id }); }, answer(id) { st.sheet = 'offer'; actions.reply(id); },
      mark(v) {
        const [name, k] = v.split(':'), p = picks(name), o = st.sheet === 'offer' ? asked()[0] : null, total = sum(p);
        const most = st.sheet === 'discard' ? R.due(G().s, me()) : name === 'take' ? 2 : o && (name === 'give' ? o.get : o.give)?.any || Infinity;
        if (total >= most || name !== 'get' && name !== 'take' && (p[k] || 0) >= my()[k]) return c.nudge(); if (o && (picks(name === 'give' ? 'get' : 'give')[k] || left(name === 'give' ? o.get : o.give) && (name === 'give' ? o.give : o.get)?.[k])) return c.nudge();
        p[k] = (p[k] || 0) + 1;
      },
      unmark(v) { const [name, k] = v.split(':'), p = picks(name); if (p[k]) p[k]--; },
      reply(id) { const o = G().s.offers.find(x => x.id === +id); if (!o) return; holdOn(true); st.reply = { id: +id }; const q = R.asks(o), give = q ? {} : clean(Object.fromEntries(Object.entries(o.get).map(([k, n]) => [k, Math.min(n, my()[k])]))); Object.assign(st.picks ??= {}, { give, get: q ? {} : { ...o.give } }); }, unreply() { holdOn(false); st.reply = null; },
      counter(id) { const o = G().s.offers.find(x => x.id === +id); if (!o) return; const q = R.asks(o), give = q && !left(o.get) ? { ...o.get } : clean(picks('give')), get = q && !left(o.give) ? { ...o.give } : clean(picks('get')); holdOn(false); st.sheet = st.reply = null; act({ type: 'counter', offer: o.id, give, get }); },
      take(v) { const [id, from] = v.split(':'); if (st.trade) st.trade.note = ''; act({ type: 'take', offer: +id, from: +from }); },
      discard(give) { const d = give && typeof give === 'object' ? give : clean(picks('drop')); st.sheet = null; st.picks = {}; act({ type: 'discard', give: d }); },
      swap() {
        const t = T(); t.note = '';
        if (t.tab === 'gracze') { const { give, get } = t.gracze; if (!sum(give) && !sum(get) || !open()) return; t.gracze = { give: {}, get: {} }; return ask(sum(give) ? copy(give) : null, sum(get) ? copy(get) : null); }
        const { give, get } = t.port; if (!sum(get) || lots() !== sum(get)) return; t.port = { give: {}, get: {} };      // several at once: one swap after the other, each when the one before is done
        const out = Object.entries(give).flatMap(([k, n]) => Array(n / rate(k)).fill(k)), back = Object.entries(get).flatMap(([k, n]) => Array(n).fill(k)), next = i => i === out.length ? c.note(say('port.done', { give: words(give), get: words(get) })) : act({ type: 'bank', give: out[i], get: back[i] }, () => next(i + 1)); next(0);
      },
    };
    return { sheets: { trade, offer, discard }, actions, fresh, waiting, asked, picker, cards, words };
  };
})(globalThis);
