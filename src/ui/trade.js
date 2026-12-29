// Trade and the seven (App review 3, points 14 and 16; App review 4, points 19-26 and 48): the market stall with its three hanging signs (harbour, players, who wants what), the small window for an offer somebody made to me,
// and the window where goods are given away after a seven. app.js makes it with its helpers (c); the windows are markup, the taps are actions that go into app.js's DO. All words are in words.js.
// The stall has one size for everything: the signs, a middle part of a fixed height, a place for one line on the counter, the buttons. Whatever is chosen changes only what is painted in them.
(root => {
  root.OstojaTrade = c => {
    const { st, G, my, me, R, M, NAMES, B, sq, btn, ic, pic, TEAM, card, sw, things, stand, act, settle, holdOn } = c, GOODS = M.GOODS, say = c.words.say, TABS = ['port', 'gracze', 'targ'];
    const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0), clean = o => Object.fromEntries(Object.entries(o || {}).filter(x => x[1] > 0)), ways = R.ways;
    const picks = name => (st.picks ??= {})[name] ??= {}, label = p => ({ who: G().real?.[p] ?? G().names[p] });
    const short = (name, max = 12) => { const c = name.match(/&[^;]+;|[\s\S]/gu) || []; return c.length > max ? `${c.slice(0, max - 1).join('').trim()}.` : name; };      // a long name stays on one line, cut with a dot; &#60; is one letter
    // Goods as small pictures. mine: they would come out of my hand, so what I do not have is red.
    // A side with a choice ("one sheep or one clay") is a list of ways, the word between them.
    const lacks = (o, k, n) => k !== 'any' && (my()[k] || 0) < n;
    const bag = (o, mine) => Object.entries(o || { any: '?' }).map(([k, n]) => `<span${mine && lacks(o, k, n) ? ' class="lack"' : ''}>${n === '?' ? '' : `<s>${n}</s>`}${k === 'any' ? '<i class="p-any"></i>' : pic(`g-${k}`)}</span>`).join(''), list = (o, mine = false) => `<span class="gs">${ways(o).map(x => bag(x, mine)).join(`<em class="or">${say('or')}</em>`)}</span>`;
    const words = o => !o ? say('any') : Array.isArray(o) ? o.map(words).join(` ${say('or')} `) : Object.entries(o).map(([k, n]) => k === 'any' ? say('any.n', { n }) : say('amount', { n, good: NAMES[k] })).join(', '), missing = o => o && !o.any ? words(Object.fromEntries(M.missing(my(), o))) : '';
    const plate = p => `<span class="wh" style="--c:${TEAM[p]}">${c.face(p)}</span>`;      // who: a person's house or a bot's chair on their colour, as in the row of players
    const own = quiet => G().s.offers.find(o => o.from === me() && R.silent(o) === quiet), mine = () => own(false), question = () => own(true), asked = () => G().s.offers.filter(o => o.to.includes(me()) && !o.answers[me()] && !G().out?.some(k => k.endsWith(` ${o.id}`)) && !c.hidden(o));      // online my answer may still be on its way (out)
    const incoming = (all = asked()) => (st.sheet === 'offer' && all.find(o => o.id === st.reply?.id || o.id === st.underOffer)) || all[0];
    const declined = o => !!o?.to.length && o.to.every(p => o.answers[p] === 'nie');
    // Keep the last declined deal and question for each person, even after the turn clears the live offers.
    const results = new WeakMap();
    function rememberResults() {
      const g = G();
      if (!results.has(g)) results.set(g, { offers: null, seats: [] });
      const seen = results.get(g);
      if (seen.offers !== g.s.offers) {
        seen.offers = g.s.offers;
        for (const o of seen.offers) {
          if (!g.people.includes(o.from) || !declined(o)) continue;
          const seat = seen.seats[o.from] ??= {}, key = R.silent(o) ? 'targ' : 'gracze';
          if (!seat[key] || seat[key].offer.id < o.id) seat[key] = { offer: o, unread: true };
        }
      }
      return seen.seats[me()] || {};
    }
    const result = tab => rememberResults()[tab];
    const unread = () => Number(!!result('gracze')?.unread) + Number(!!result('targ')?.unread);
    // Payable responses and unread declines both use the same dot on the Trade button.
    const payable = g => !!g && ways(g).some(x => M.canPay(my(), x));
    const ready = o => Object.values(o?.answers || {}).filter(a => a !== 'nie' && payable(a.get)).length, waiting = () => ready(mine()) + ready(question()) + unread();
    function readResult() {
      const shown = st.trade?.shownResult;
      if (st.crib || G().veil || !shown?.unread) return false;
      shown.unread = false;
      return true;
    }
    const open = () => G().s.made[me()] < R.limit(G().s), now = () => R.acting(G().s) && !G().air, left = g => !g || !!g.any;      // left: this side of an offer is left open

    // The cards for choosing goods: a tap adds, the plate under a card takes away. The number at the top is what I hold, the large one what is chosen; nothing grows or moves.
    const cards = ({ name, chosen, held = k => my()[k], none = () => false, under = () => '', add = 'mark', less = 'unmark', any }) => `<div class="gds pick${any ? ' six' : ''}">${[...GOODS, ...any ? ['any'] : []].map(k => {
      const n = chosen[k] || 0, way = /(give|drop)$/.test(name) ? 'minus' : /(get|take)$/.test(name) ? 'plus' : '', word = k === 'any' ? say('any') : NAMES[k], face = k === 'any' ? '<i class="kd"><i class="pc p-any"></i></i>' : card(k, held(k));
      return `<div class="pk">${btn(`${add}:${name}:${k}`, `${face}${n ? `<b class="sel ${way || 'p-n-kolo-lipa'}"><s>${{ minus: '−', plus: '+' }[way] || ''}${n}</s></b>` : ''}`, `gd${n ? ' on' : ''}${none(k) ? ' none' : ''}`, say('add', { good: word }))}${n ? B('on', `${less}:${name}:${k}`, '−', 'less', say('less', { good: word })) : `<span class="less">${under(k)}</span>`}</div>`;
    }).join('')}</div>`;
    const picker = (name, shown, none) => cards({ name, chosen: picks(name), held: k => shown(k, picks(name)[k] || 0), none });

    // ---- the market stall
    // A harbour opens its rates. Otherwise show unread results before the regular players tab.
    const fresh = tab => {
      const g = G(), port = !tab && !!g.port;
      if (port) g.port = null;
      const first = tab || (port ? 'port' : result('gracze')?.unread ? 'gracze' : result('targ')?.unread || !ready(mine()) && ready(question()) ? 'targ' : 'gracze');
      return { tab: first, port: { give: {}, get: {} }, gracze: { give: {}, get: {} }, one: {}, note: '', make: false, seen: null };
    };
    const T = () => st.trade?.port ? st.trade : st.trade = fresh();
    const signs = tab => `<div class="tb3">${TABS.map(k => {
      const badge = (k === 'targ' ? asked().length : 0) + Number(k !== tab && !!result(k)?.unread);
      return btn(`tab:${k}`, `<img src="a/szyldy-${k}.webp" alt=""><span>${say(`tab.${k}`)}</span>${badge ? `<b class="badge new_"><s>${badge}</s></b>` : ''}`, k === tab ? 'on' : '', say(`tab.${k}`), ` aria-pressed="${k === tab}"`);
    }).join('')}</div>`;
    const counter = (html, note) => `<div class="cnt"><div>${note ? `<p class="note">${note.replace(/(\d) × /g, '$1\u00a0×\u00a0')}</p>` : html}</div></div>`, line = (a, b = '') => `<p class="note">${a}${b ? ` ${b}` : ''}</p>`, deal = (give, get, mine) => `<div class="deal">${list(give, mine)}${ic('wymiana')}${list(get)}</div>`;
    const wipe = on => on ? B('on', 'wipe', ic('krzyzyk') + say('offer.wipe'), 'drop wipe') : '', most = () => say('offers.none', { n: R.limit(G().s) });
    const go = (a, text, ok) => B('off', ok ? a : 'none', text, ok ? '' : 'off');
    // What is marked on one side of the new offer: everything together, or with `one` a choice between the kinds; nothing marked = the others say.
    const kinds = o => Object.keys(clean(o)).length;
    const marked = (o, one) => !sum(o) ? null : one && kinds(o) > 1 ? Object.entries(clean(o)).map(([k, n]) => ({ [k]: n })) : clean(o);
    const how = (a, one) => `<span class="how">${sw(`${a}:all`, say('how.all'), !one)}${sw(`${a}:one`, say('how.one'), !!one)}</span>`;
    // Goods for nothing (the rule gifts): only what I give is marked, and the switch beside the other side says so.
    const giving = t => !!G().s.gifts && !!t.one.gift && sum(t.gracze.give) > 0 && !t.gracze.give.any && !sum(t.gracze.get), sides = t => giving(t) ? { give: marked(t.gracze.give), get: {} } : { give: marked(t.gracze.give, t.one.give), get: marked(t.gracze.get, t.one.get) };
    const free = () => `<span class="gs"><em class="or">${say('gift.free')}</em></span>`;
    const side = (tab, name, title, more) => { const t = T()[tab], other = t[name === 'give' ? 'get' : 'give'], people = tab === 'gracze'; return `<div class="hn"><h5>${title}</h5>${!people || name === 'give' && giving(T()) ? '' : kinds(t[name]) > 1 ? how(`how:${name}`, T().one[name]) : name === 'get' && G().s.gifts && !sum(t.get) && sum(other) && !other.any ? `<span class="how">${sw('gift:0', say('gift.price'), !T().one.gift)}${sw('gift:1', say('gift.free'), !!T().one.gift)}</span>` : !sum(t[name]) && sum(other) ? `<small>${say(`open.${name}`)}</small>` : ''}</div>${cards({ name: `${tab}:${name}`, chosen: t[name], add: 'plus', less: 'minus', any: people, ...more, none: k => !!other[k] && k !== 'any' || more.none(k) })}`; };
    const lots = () => { const { give } = T().port; return Object.entries(give).reduce((n, [k, x]) => n + x / rate(k), 0); }, rate = k => R.rate(G().s, me(), k);

    function port(t) {
      const { give, get } = t.port, n = lots(), m = sum(get), turn = G().turn === me(), can = GOODS.some(k => my()[k] >= rate(k)), ok = turn && now() && n > 0 && n === m;
      const hint = !turn ? say('port.turn') : !now() ? say('dice.first') : !n && !m ? say(can ? 'port.pick' : 'port.none') : n > m ? say('port.more', { things: things(n - m) }) : n < m ? say('port.over', { things: things(n) }) : '';
      return [side('port', 'give', say('give'), { none: k => my()[k] < rate(k), under: k => `<small>${say('rate', { n: rate(k) })}</small>` }) + side('port', 'get', say('get'), { none: () => false }), counter(`<div class="own2">${deal(give, get)}${wipe(n || m)}</div>`, t.note || hint), `<div class="two solo">${go('swap', ic('k-wymien') + say('port.go'), ok)}</div>`];
    }
    // Who a new offer goes to: everybody I can trade with now, or the one chosen (t.whom). The others do not see an offer made to one person, unless the game shows all trades.
    const aim = t => { const all = R.partners(G().s, me()); return all.length > 1 && all.includes(t.whom) ? [t.whom] : all; };
    function whom(t) {
      const all = R.partners(G().s, me()), one = aim(t).length === 1, pick = (v, on) => B(on ? 'off' : 'on', `whomis:${v}`, say('row.pick')), open_ = G().s.visible;
      return [`<div class="hn"><h5>${say('offer.whom')}</h5></div><div class="wl${all.length > 5 ? ' more' : ''}"><div class="rowp all_"><p><b>${say('offer.all.row')}</b><span class="ex">${say('offer.all.note')}</span></p>${pick('all', !one)}</div>${others().filter(p => all.includes(p)).map(p => row(p, open_ ? '' : `<em>${say('offer.one.note')}</em>`, pick(p, one && t.whom === p))).join('')}</div>`,
        counter(open_ ? line(say('offer.visible')) : ''), `<div class="two solo">${B('on', 'whomback', ic('k-wroc') + say('back'))}</div>`];
    }
    function players(t) {
      const o = mine(), live = o && !declined(o), receipt = result('gracze');
      const answer = live ? o : receipt && (receipt.unread || receipt.offer.id === t.seen) ? receipt.offer : null;
      if (answer && !t.make) {
        t.seen = answer.id;
        if (declined(answer)) t.shownResult = receipt;
        return answers(t, answer);
      }
      const { give, get } = sides(t), gift = giving(t), a = !!give, b = !!get, ok = now() && (a || b), to = aim(t), choice = ok && !G().lesson && R.partners(G().s, me()).length > 1;
      if (choice && t.choosing) return whom(t);
      const what = !a && !b ? line(say('offer.pick')) : !a ? line(say('offer.whatFor'), list(get)) : !b ? line(say('offer.whatGive'), list(give)) : gift ? line(`${say('give')} ${list(give)}`, say('gift.free')) : deal(give, get), who = choice ? `<span class="how whom_">${sw('whom', say('offer.for', { who: to.length === 1 ? short(G().names[to[0]]) : say('offer.all') }), to.length === 1)}</span>` : to.length === 1 && G().names.length > 2 && ok ? `<small>${say('offer.to', { who: short(G().names[to[0]]) })}</small>` : '';
      return [side('gracze', 'give', say('give'), { none: k => k !== 'any' && !my()[k] }) + side('gracze', 'get', say('want'), { none: () => false }), counter((a || b ? `<div class="own2${Object.keys(give || {}).length + Object.keys(get || {}).length > 4 ? ' lots' : ''}">${what}${wipe(true)}</div>` : what) + who, t.note || (!now() ? say('dice.first') : '')),
        `<div class="two">${answer ? B('on', 'offers', ic('k-wroc') + say('back')) : B('on', (a || b) && !gift && !G().lesson ? 'announce' : 'none', say('wish.go'), (a || b) && !gift && !G().lesson ? '' : 'off')}${go('swap', say(ok && !(a && b) ? 'ask.go' : 'offer.go'), ok)}</div>`];
    }
    // One player in a list: the house, the name, what it is about, and at most one button.
    const row = (p, html, button = '', cls = '') => `<div class="rowp ${cls}">${plate(p)}<p><b class="${c.wide(G().names[p], 12).trim()}">${short(G().names[p], 16)}</b><span class="ex">${html}</span></p>${button}</div>`;
    const take = (o, p) => { const a = o.answers[p], can = payable(a.get), choice = R.asks(a); if (a.yes && R.gift(o)) return row(p, `<em>${say('row.yes')}</em>`, B('off', `take:${o.id}:${p}`, say('gift.go'), '', say('gift.label', { ...label(p), goods: words(a.get) })), 'yes'); return row(p, `${a.yes && !R.asks(o) ? `<em>${say('row.yes')}</em>` : `<em>${say(R.asks(o) ? 'row.gives' : 'row.rather')}</em>${list(a.give)}<em>${say('row.for')}</em>${list(a.get, true)}`}`, B('off', can ? `${choice ? 'picktake' : 'take'}:${o.id}:${p}` : 'none', say(choice ? 'row.pick' : 'row.take'), can ? '' : 'off', `${say('row.label', { ...label(p), give: words(a.give), get: words(a.get) })}${can || choice ? '' : ` ${say('row.short', { goods: missing(a.get) })}`}`), 'yes'); };
    const thinks = p => row(p, `<em>${say('row.thinks')}</em><i class="dots"><i></i><i></i><i></i></i>`, '', 'wait'), no = (p, o) => row(p, `${ic('krzyzyk')}<em>${say(o && R.gift(o) ? 'gift.no' : 'row.no')}</em>`, '', 'no');
    const others = () => { const n = G().names.length; return Array.from({ length: n - 1 }, (_, i) => (me() + 1 + i) % n); };
    function answers(t, o) {      // everybody I asked, one row each: I choose with whom, or nobody
      const l = others().filter(p => o.to.includes(p)), none = l.every(p => o.answers[p] === 'nie'), hint = ready(o) ? say(R.gift(o) ? 'gift.choose' : 'offer.choose') : none ? '' : l.every(p => o.answers[p]) ? say('offer.short') : say('offer.wait');
      const many = [o.give, o.get].reduce((n, x) => n + ways(x).reduce((m, w) => m + Object.keys(w || { any: 1 }).length, 0), 0) > 3;      // many kinds: the title on a line of its own, the goods have the whole width
      return [`<div class="hn mine${many ? ' lots' : ''}"><h5>${say(none ? 'offer.allNo' : R.open(o) ? 'offer.asked' : 'offer.mine')}</h5><div class="deal">${list(o.give)}${R.gift(o) ? free() : ic('wymiana') + list(o.get)}</div></div><div class="wl${G().names.length > 6 ? ' more' : ''}">${l.map(p => !o.answers[p] ? thinks(p) : o.answers[p] === 'nie' ? no(p, o) : take(o, p)).join('')}</div>`, counter(hint && line(hint), t.note),
        `<div class="two${none ? ' solo' : ''}">${none ? '' : B('on', `cancel:${o.id}`, ic('k-nie') + say('offer.back'))}${go('newoffer', say('offer.new'), true)}</div>`];
    }
    function wants(t) {      // what everybody looks for, without a word about my own goods: their offers to me, the answers to my question, what they have announced
      const s = G().s, active = question(), receipt = result('targ');
      const finished = receipt && (!active || active.id <= receipt.offer.id) && (receipt.unread || receipt.offer.id === t.seenQuestion);
      if (finished) { t.seenQuestion = receipt.offer.id; t.shownResult = receipt; }
      const q = active || (finished ? receipt.offer : null), own = s.wishes?.[me()], able = now(), told = R.answered(s, me()), his = p => asked().some(o => o.from === p);      // told: nothing has changed hands since I asked, so everybody would say the same again
      const about = p => {
        const o = asked().find(x => x.from === p), a = q?.answers[p], w = s.wishes?.[p];
        if (o) { const plain = !R.asks(o), can = !plain || M.canPay(my(), o.get); return row(p, `<em>${say('row.gives')}</em>${list(o.give)}${R.gift(o) ? free() : `<em>${say('row.for')}</em>${list(o.get, true)}`}`, plain ? B('off', can ? `agree:${o.id}` : 'none', say('row.agree'), can ? '' : 'off', can ? '' : say('ofw.lack', { goods: missing(o.get) })) : B('off', `answer:${o.id}`, say('row.answer')), 'yes'); }
        if (a && a !== 'nie') return take(q, p); if (q && q.to.includes(p) && !a) return thinks(p);
        if (w) return row(p, `${w.get ? `<em>${say('row.wants')}</em>${list(w.get)}` : ''}${w.give ? `<em>${say('row.offers')}</em>${list(w.give)}` : ''}`, able && R.partners(s, me()).includes(p) ? B('on', `have:${p}`, say('row.have')) : '');
        return a ? no(p) : row(p, `<em>${say('row.silent')}</em>`, '', 'wait');
      };
      const hint = own ? `<div class="own2"><p class="note">${say('wants.mine')}</p><div class="deal">${own.give ? list(own.give) : ''}${ic('wymiana')}${own.get ? list(own.get) : ''}</div>${B('on', 'hush', ic('krzyzyk'), 'drop', say('wants.stop'))}</div>` : line(say(told ? 'wants.same' : 'wants.hint'));
      return [`<div class="hn"><h5>${say('wants')}</h5>${finished ? `<small>${say('offer.allNo')}</small>` : ''}</div><div class="wl${G().names.length > 6 ? ' more' : ''}">${[...others()].sort((a, b) => his(b) - his(a)).map(about).join('')}</div>`, counter(hint, t.note || (!now() ? say('dice.first') : '')), `<div class="two solo">${go('ask', ic('k-wyslij') + say(told ? 'wants.told' : R.partners(s, me()).length > 1 ? 'wants.ask' : 'wants.askOne'), able && !told)}</div>`];
    }
    const taking = () => {
      const t = T().take, o = G().s.offers.find(x => x.id === t?.id && x.from === me()), a = o?.answers[t.from];
      return a && a !== 'nie' && R.asks(a) ? { ...t, a } : null;
    };
    function chooseTake(t) {
      const { a, from } = t, give = selected(a.get, t.get, true), get = selected(a.give, t.give), lack = missing(give);
      return [`<div class="hn"><h5>${G().names[from]}</h5></div><div class="take-ways"><h5>${say('give')}</h5><h5>${say('get')}</h5>${choices(a.get, give, 'takeway:get', true)}${choices(a.give, get, 'takeway:give')}</div>`, counter(lack ? line(say('ofw.lack', { goods: lack })) : '', ''),
        `<div class="two">${B('on', 'untake', ic('k-wroc') + say('back'))}${go('confirmtake', ic('k-wymien') + say('row.take'), M.canPay(my(), give))}</div>`];
    }
    function trade() { const t = T(), a = taking(); t.shownResult = null; const [body, note, buttons] = a ? chooseTake(a) : { port, gracze: players, targ: wants }[t.tab](t); return stand(`${G().s.fair ? `<p class="fair">${say('market.open')}</p>` : ''}${signs(t.tab)}<div class="mid">${body}</div>${note}${buttons}`) + c.crib.button('trade') + c.crib.sheet('trade'); }

    // ---- an offer somebody made to me: a small window, the island stays in sight
    // An offer with a choice: I tap the way I want; until then the first one I can pay. st.way holds it for one offer.
    const selected = (goods, i, mine) => { const l = ways(goods); return l[i] ?? l[Math.max(0, mine ? l.findIndex(x => !x || M.canPay(my(), x)) : 0)]; };
    const way = (o, name) => selected(o[name], st.way?.id === o.id ? st.way[name] : undefined, name === 'get');
    const choices = (goods, picked, action, mine) => !Array.isArray(goods) ? list(goods, mine) : `<span class="ways">${goods.map((x, i) => btn(`${action}:${i}`, list(x, mine), x === picked ? 'on' : '', words(x), ` aria-pressed="${x === picked}"`)).join(`<em class="or">${say('or')}</em>`)}</span>`;
    const choose = (o, name) => choices(o[name], way(o, name), `way:${o.id}:${name}`, name === 'get');
    const panel = (html, cls = '') => `<section class="pn ofw pn-okno ${cls}">${html}</section>${c.crib.sheet(st.sheet)}`;
    const opposite = name => name === 'give' ? 'get' : 'give';
    const replySide = (o, name, title, none) => {
      const control = !o[opposite(name)]?.any && kinds(picks(name)) > 1 ? how(`replyhow:${name}`, st.reply.one[name]) : '';
      return `${title || control ? `<div class="reply-side">${title ? `<h5>${title}</h5>` : ''}${control}</div>` : ''}${picker(name, k => my()[k], none)}`;
    };
    const replyGoods = (o, name) => {
      const other = opposite(name), original = o[other];
      return R.open(o) && !left(original) ? way(o, other) : marked(picks(name), !original?.any && st.reply.one[name]);
    };
    function offer() {
      const g = G(), all = asked(), o = incoming(all); if (!o) return '';
      const head = `<div class="who1">${plate(o.from)}<p><span class="nme">${g.names[o.from]}</span><small>${say(R.gift(o) ? 'gift.head' : 'ofw.head')}</small></p>${all.length > 1 ? `<b class="nr">${say('ofw.count', { n: all.length })}</b>` : ''}${c.crib.button('offer')}</div>`, pickGive = left(o.get), pickGet = left(o.give), any = pickGive || pickGet, his = left(o.give) ? o.give : way(o, 'give'), price = left(o.get) ? o.get : way(o, 'get');      // a question: the answer names what was left open
      if (st.reply?.id === o.id) {
        const give = picks('give'), get = picks('get'), full = (g, p) => g?.any ? sum(p) === g.any : sum(p) > 0, so = (g, p) => g?.any ? `<br>${say('ofw.chosen', { n: sum(p), of: g.any })}` : '', two = ok => `<div class="two">${B('on', 'unreply', ic('k-wroc') + say('back'))}${go(`counter:${o.id}`, ic('k-wyslij') + say('ofw.send'), ok)}</div>`;
        if (any) {
          const ok = (!pickGive || full(o.get, give)) && (!pickGet || full(o.give, get)) && M.canPay(my(), pickGive ? clean(give) : price);
          return panel(`${head}<p class="note">${pickGet ? pickGive ? say('ofw.both') : say('ofw.whatFor', { goods: words(price) }) : say('ofw.whatGive', { goods: words(his) })}${so(o.get, give)}${so(o.give, get)}</p>${pickGive ? replySide(o, 'give', pickGet && say('ofw.give'), k => !!his?.[k] || !!get[k] || !my()[k]) : ''}${pickGet ? replySide(o, 'get', pickGive && say('want'), k => !!price?.[k] || !!give[k]) : ''}${two(ok)}`, 'low');
        }
        return panel(`${head}${replySide(o, 'give', say('ofw.give'), k => !my()[k] || !!get[k])}${replySide(o, 'get', say('want'), k => !!give[k])}${two(sum(give) && sum(get) && M.canPay(my(), give))}`, 'low');
      }
      const can = o.get?.any ? GOODS.reduce((n, k) => n + (his?.[k] ? 0 : my()[k]), 0) >= o.get.any : !o.get || M.canPay(my(), price), short_ = missing(price);
      return panel(`${head}<div class="two lbl"><h5>${say('give')}</h5><h5>${say('get')}</h5></div><div class="deal">${R.gift(o) ? `<span class="gs"><em>${say('gift.nothing')}</em></span>` : choose(o, 'get')}${ic('wymiana')}${choose(o, 'give')}</div><p class="note lackn">${short_ ? say('ofw.lack', { goods: short_ }) : ''}</p><div class="${any || R.gift(o) ? 'two' : 'three'}">${B('on', `refuse:${o.id}`, ic('k-nie') + say('ofw.no'))}${any ? go(`reply:${o.id}`, ic('k-dalej') + say('ofw.pick'), can) : (R.gift(o) ? '' : B('on', `reply:${o.id}`, say('ofw.other'))) + go(`${R.asks(o) ? 'oneway' : 'accept'}:${o.id}`, ic('k-zgoda') + say('ofw.yes'), can)}</div>`);
    }

    // ---- a seven: more than seven goods, half of what is above goes back to the bank; the window stays until that is done
    function discard() {
      const g = G(), n = R.due(g.s, me()), chosen = sum(picks('drop')), ok = chosen === n;
      return panel(`<div class="hd2"><h4>${say('seven')}</h4><span class="hr">${c.crib.button('discard')}</span></div><p class="note">${say('seven.how', { things: things(R.count(g.s, me())), n, hand: R.HAND })}</p>${c.left()}${picker('drop', k => my()[k], k => !my()[k])}${B('off', ok ? 'discard' : 'none', `${ic('k-zgoda')}${say('seven.go', { n: chosen, of: n })}`, `go${ok ? '' : ' off'}`)}`, 'low');
    }

    const at = v => { const [tab, name, k] = v.split(':'), t = T()[tab]; return { tab, k, o: t[name], other: t[name === 'give' ? 'get' : 'give'], give: name === 'give' }; };
    const ask = (give, get, done, to = R.partners(G().s, me())) => {
      const t = T();
      if (!now()) return c.note(say('dice.first'));
      if (!open()) { c.note(most()); return c.nudge(); }
      if (R.again(G().s, me(), give, get, to)) { c.note(say('offers.same')); return c.nudge(); }
      const next = G().s.nextOffer;
      Object.assign(t, { make: false, note: '' });
      act({ type: 'offer', to, give, get }, () => {
        const sent = mine();
        if ((give || get) && sent?.id >= next) t.seen = sent.id;
        done?.();
      });
    };
    const actions = {
      tab(k) { const t = T(); Object.assign(t, { tab: k, make: false, choosing: false, note: '', seen: null, seenQuestion: null, take: null }); if (!G().lesson) settle(); },
      plus(v) {
        const { tab, k, o, other, give } = at(v), hand = my(), n = o[k] || 0, no = (key, more) => { c.note(say(key, { good: NAMES[k], ...more })); c.nudge(); }; T().note = '';
        if (k === 'any') { if (n < Math.min(R.ANY, give ? sum(hand) : R.ANY)) { for (const x of GOODS) delete o[x]; o.any = n + 1; } else no('no.more'); return; }
        if (other[k]) return no('no.side'); if (tab === 'gracze' && !n && !o.any && T().one[v.split(':')[1]] && kinds(o) >= R.WAYS) return no('how.most', { n: R.WAYS }); const step = tab === 'port' && give ? rate(k) : 1; if (give && hand[k] < n + step) return tab === 'port' && !n ? no('no.rate', { n: step }) : no('no.more');
        if (tab === 'port' && !give && sum(o) >= (lots() || GOODS.reduce((s, x) => s + Math.floor(hand[x] / rate(x)), 0))) return lots() ? no('port.over', { things: things(lots()) }) : no('no.bank');      // no more than the bank will give
        delete o.any; o[k] = n + step; if (!give) delete T().one.gift;
      },
      minus(v) { const { tab, k, o, give } = at(v); T().note = ''; const n = (o[k] || 0) - (tab === 'port' && give ? rate(k) : 1); if (n > 0) o[k] = n; else delete o[k]; },
      wipe() { const t = T(); t.note = ''; t[t.tab] = { give: {}, get: {} }; t.one = {}; t.whom = null; },
      whom() { Object.assign(T(), { choosing: true, note: '' }); }, whomback() { T().choosing = false; }, whomis(p) { Object.assign(T(), { whom: p === 'all' ? null : +p, choosing: false }); },
      how(v) { const [name, k] = v.split(':'), t = T(); t.note = ''; if (k === 'one' && kinds(t.gracze[name]) > R.WAYS) { c.note(say('how.most', { n: R.WAYS })); return c.nudge(); } t.one[name] = k === 'one'; },
      gift(on) { const t = T(); t.note = ''; t.one.gift = on === '1'; },
      newoffer() { Object.assign(T(), { make: true, note: '' }); }, offers() { Object.assign(T(), { make: false, note: '' }); },
      ask() { ask(null, null); }, hush() { act({ type: 'wish', give: null, get: null }); },
      announce() {
        const t = T(), wish = { give: marked(t.gracze.give, t.one.give), get: marked(t.gracze.get, t.one.get) }, s = G().s; if (!wish.give && !wish.get) return c.nudge(); if (JSON.stringify(s.wishes?.[me()] ?? null) === JSON.stringify(wish)) return c.note(say('wish.same')); if (s.wished?.[me()] >= R.saying(s)) return c.note(say('wish.none'));
        Object.assign(t, { tab: 'targ', note: '', gracze: { give: {}, get: {} }, one: {} }); act({ type: 'wish', ...wish });
      },
      have(p) {      // I have what this player looks for: the offer lies ready, I only send it
        const w = G().s.wishes?.[p], t = T(); if (!w) return; const hand = my(), can = ways(w.get).filter(x => !x?.any && M.canPay(hand, x || {})), give = w.get?.any ? { any: Math.min(w.get.any, sum(hand)) } : can.length ? Object.assign({}, ...can) : Object.fromEntries(Object.entries(ways(w.get)[0] || {}).map(([k, n]) => [k, Math.min(n, hand[k])]));
        Object.assign(t, { tab: 'gracze', make: true, note: '', gracze: { give: clean(give), get: Object.assign({}, ...ways(w.give)) }, one: { give: can.length > 1, get: ways(w.give).length > 1 } });
      },
      agree(id) { T().note = ''; act({ type: 'accept', offer: +id }); }, answer(id) { st.under = st.sheet; st.underOffer = +id; st.sheet = 'offer'; const o = G().s.offers.find(x => x.id === +id); if (o && R.open(o) && !Array.isArray(o.give) && !Array.isArray(o.get)) actions.reply(id); },
      way(v) { const [id, name, i] = v.split(':'); st.way = { ...(st.way?.id === +id ? st.way : { id: +id }), [name]: +i }; },
      oneway(id) { const o = G().s.offers.find(x => x.id === +id); if (!o) return; c.respond({ type: 'counter', offer: o.id, give: { ...way(o, 'get') }, get: { ...way(o, 'give') } }); },
      mark(v) {
        const [name, k] = v.split(':'), p = picks(name), o = st.sheet === 'offer' ? incoming() : null, total = sum(p), other = opposite(name);
        const most = st.sheet === 'discard' ? R.due(G().s, me()) : name === 'take' ? 2 : o && o[other]?.any || Infinity;
        if (total >= most || name !== 'get' && name !== 'take' && (p[k] || 0) >= my()[k]) return c.nudge();
        if (o && (picks(other)[k] || R.open(o) && way(o, name)?.[k])) return c.refuse(say('ofw.both.sides'));
        if (o && st.reply?.one[name] && !p[k] && kinds(p) >= R.WAYS) return c.refuse(say('how.most', { n: R.WAYS }));
        p[k] = (p[k] || 0) + 1;
      },
      unmark(v) { const [name, k] = v.split(':'), p = picks(name); if (p[k]) p[k]--; },
      reply(id) { const o = G().s.offers.find(x => x.id === +id); if (!o) return; holdOn(true); st.reply = { id: +id, one: {} }; const q = R.open(o), give = q ? {} : clean(Object.fromEntries(Object.entries(way(o, 'get')).map(([k, n]) => [k, Math.min(n, my()[k])]))); Object.assign(st.picks ??= {}, { give, get: q ? {} : { ...way(o, 'give') } }); }, unreply() { if (st.under !== 'trade') holdOn(false); st.reply = null; },
      replyhow(v) {
        const [name, k] = v.split(':'), o = incoming(); if (!o || o.id !== st.reply?.id || o[opposite(name)]?.any) return;
        if (k === 'one' && kinds(picks(name)) > R.WAYS) return c.refuse(say('how.most', { n: R.WAYS }));
        st.reply.one[name] = k === 'one';
      },
      counter(id) { const o = G().s.offers.find(x => x.id === +id); if (!o || o.id !== st.reply?.id) return; c.respond({ type: 'counter', offer: o.id, give: replyGoods(o, 'give'), get: replyGoods(o, 'get') }); },
      picktake(v) { const [id, from] = v.split(':'); T().take = { id: +id, from: +from }; },
      takeway(v) { const [name, i] = v.split(':'); T().take[name] = +i; },
      untake() { T().take = null; },
      confirmtake() {
        const t = taking(); if (!t) return;
        const { a, from, id } = t, give = selected(a.give, t.give), get = selected(a.get, t.get, true);
        const way = R.answerWays(a).find(w => w.give === give && w.get === get);
        const trade = T(), pick = trade.take;
        if (way && M.canPay(my(), get)) act({ type: 'take', offer: id, from, ...way.choice }, () => { if (trade.take === pick) trade.take = null; });
      },
      take(v) { const [id, from] = v.split(':'); if (st.trade) st.trade.note = ''; act({ type: 'take', offer: +id, from: +from }); },
      discard(give) { const d = give && typeof give === 'object' ? give : clean(picks('drop')); st.sheet = null; st.picks = {}; act({ type: 'discard', give: d }); },
      swap() {
        const t = T(); t.note = '';
        if (t.tab === 'gracze') { const { give, get } = sides(t); if (!give && !get) return; ask(give, get, () => Object.assign(t, { gracze: { give: {}, get: {} }, one: {} }), aim(t)); return; }      // refused, or overtaken by a break in the connection: what is marked stays
        const { give, get } = t.port; if (!sum(get) || lots() !== sum(get)) return; t.port = { give: {}, get: {} };      // several at once: one swap after the other, each when the one before is done
        const out = Object.entries(give).flatMap(([k, n]) => Array(n / rate(k)).fill(k)), back = Object.entries(get).flatMap(([k, n]) => Array(n).fill(k)), next = i => i === out.length ? c.note(say('port.done', { give: words(give), get: words(get) })) : act({ type: 'bank', give: out[i], get: back[i] }, () => next(i + 1)); next(0);
      },
    };
    return { sheets: { trade, offer, discard }, actions, fresh, waiting, unread, rememberResults, readResult, asked, incoming, picker, cards, words };
  };
})(globalThis);
