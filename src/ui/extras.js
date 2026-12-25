// The agreed comforts of round 47 (PLAN 17, 35, 37, 55-62): the free swap of a market day, the clock at the name, "Cofnij", the reason why something is not possible,
// the last moves, the costs of everything, the island after the end, and the screen that stays on. app.js makes it with its helpers (c). All words are in words.js.
(root => {
  root.OstojaExtras = c => {
    const { st, G, my, me, R, M, NAMES, TEAM, T, B, sq, btn, ic, pic, dom, cost, win, goods, things, act, aim, say, she, refuse } = c, W = c.words.say, turn = () => G().turn === me(), KEEP = 60;
    const bag = o => Object.entries(o || {}).filter(x => x[1]).map(([k, n]) => k === 'any' ? W('any.n', { n }) : W('amount', { n, good: NAMES[k] }).replace(/ /g, '\u00a0')).join(', ');

    // ---- the market day: said once, then one small window low on the screen; whoever wants nothing taps "Bez wymiany" or the X. That passes the swap with the bank only: the trade between players opens for everybody
    const day = () => ({ pic: '<img class="dayp" src="a/szyldy-targ.webp" alt="">', html: `<b>${W('market.day')}</b><p>${W('market.how')}</p>`, label: `${W('market.day')}. ${W('market.how')}` });
    function market() {
      const t = st.trade || {}, ok = t.give && t.get && t.give !== t.get;
      return `<section class="pn ofw low pn-okno mday"><div class="hd2"><h4>${W('market.day')}</h4><span class="hr">${sq('sheet:pause', 'zebatka', W('game.menu'), 'gear')}${sq('close', 'krzyzyk', W('market.pass'))}</span></div>${left()}<p class="note">${W('market.free')}</p><h5>${W('give')}</h5>${goods('give', null, k => !my()[k])}<h5>${W('get')}</h5>${goods('get', null, k => k === t.give)}<div class="two">${B('on', 'skip', `${ic('k-pomin')}${W('market.pass')}`, 'tight')}${B('off', ok ? 'fair' : 'none', `${ic('k-wymien')}${W('port.go')}`, ok ? '' : 'off')}</div></section>`;
    }

    // ---- the clock. In the row of players the ring of the one on turn gets shorter, and the seconds stand under it; wherever that row is not to be seen they stand alone at the top. The last ten seconds: red.
    const left = () => R.CLOCKS && G().s.clock ? '<i class="tl"><i></i></i>' : '';
    let beat = 0, told = 0, chip = null; const sided = () => ['discard', 'market'].includes(G().s.phase);
    function clock({ el, row, page }) {
      clearTimeout(beat); const n = ['game', 'rules'].includes(st.screen) && G() && !G().s.over ? c.clockNow() : null, ms = n ? Math.min(n.left, n.of) : 0, late = !!n && n.runs && ms <= root.OstojaRoom.clock.LAST, at = !!n && !sided() && n.seats.includes(G().turn), mine = !!n && n.seats.includes(me()) && !G().veil, sec = Math.ceil(ms / 1000);
      row.classList.toggle('timed', at); row.classList.toggle('late', late); for (const x of [row, page]) x.style.setProperty('--t', n ? (ms / n.of).toFixed(3) : 1); page.classList.toggle('late', late && mine);
      for (const e of row.querySelectorAll?.('.sec') || []) e.textContent = n ? W('clock.n', { n: sec }) : '';
      if (!chip && root.document?.createElement && el.append) { chip = root.document.createElement('b'); chip.className = 'tick'; el.append(chip); }
      if (chip) { chip.hidden = !(n && row.hidden); chip.textContent = W('clock.n', { n: sec }); chip.classList?.toggle('late', late); el.classList.toggle('clocked', !chip.hidden); el.classList.toggle('stalled', !chip.hidden && st.sheet === 'trade'); }
      if (late && mine && told !== sec) { if (st.sound.tick) c.sound()?.tick(sec); told = sec; } if (!late) told = 0;
      if (n?.runs && ms > 0) { beat = setTimeout(() => { if (G()) clock({ el, row, page }); }, ms % 1000 || 1000); beat.unref?.(); }
    }
    // What happened when the time was over, for the line at the top; other: somebody else's
    const late = (m, p, away) => p === me() && !away ? W(`late.${m.type}`, { things: things(Object.values(m.give || {}).reduce((a, b) => a + b, 0)) }) : W(away ? 'away.missed' : 'late.other', { who: G().names[p] });
    // Online the server moves for whoever is late: known by the time that was up. Gives the sentence, or nothing.
    function overdue(ev) {
      const g = G(), t = g.time, e = ev.find(x => ['roll', 'end', 'build', 'discard', 'market'].includes(x.type)); if (!t || !e || !t.seats.includes(e.player) || Date.now() < t.ends - 1200) return ''; const mine = e.player === me(), away = !mine && g.seats[e.player]?.here === false;
      if (mine && g.out.some(k => k.startsWith(`${e.type} `))) return ''; if (e.type === 'end') log({ type: 'missed', player: e.player, away }); return mine || e.type === 'end' || e.type === 'build' ? late(e, e.player, away) : '';
    }

    // ---- why something is not possible now; '' when it is
    function why(what) {
      const g = G(), who = g.names[g.turn], ph = g.s.phase; if (g.veil) return W('no.phone'); if (R.watching(g.s, me())) return W('no.won'); if (g.air) return W('no.air'); if (ph === 'start') return W('no.opening'); if (['discard', 'market'].includes(ph)) return W('no.seven');
      if (what === 'roll') return !turn() ? W('no.turn', { who }) : ph === 'main' ? W('no.rolled') : ''; if (what !== 'trade' && !turn()) return W('no.turn', { who }); if (ph === 'roll' && (what === 'end' || !R.acting(g.s))) return W(turn() ? 'no.roll' : 'dice.first'); return '';
    }
    // The same for a place on the map: x, y in field widths, for the piece that is being placed.
    function place(kind, x, y) {
      const g = G(), b = R.board(g.s.map), near = l => [...l].map(p => [Math.hypot(p.x - x, p.y - y), p]).sort((a, c) => a[0] - c[0])[0]; if (kind === 'zlodziej') return W('place.thief'); if (kind === 'dozynki') return W('place.dozynki'); if (kind === 'zaciag' || kind === 'rycerz') return W('place.zaciag');
      if (kind === 'droga') { const [d, e] = near(b.g.edges.values()); return W(d > .2 ? 'place.edge' : b.road.has(e.id) ? 'place.road' : g.s.start?.from ? 'place.start' : 'place.line'); }
      const [d, p] = near(b.g.corners.values()), h = b.house.get(p.id); if (kind === 'miasto') return W(h && h.team === me() && h.kind === 'miasto' ? 'place.town' : 'place.village');
      return W(d > .25 ? 'place.corner' : h ? 'place.taken' : p.edges.some(k => { const e = b.g.edges.get(k); return b.house.has(e.a === p.id ? e.b : e.a); }) ? 'place.close' : 'place.far');
    }

    // ---- taking the last building back
    const undoable = () => { const g = G(); return !g.veil && !g.air && R.undoable(g.s, me()); }, undo = () => undoable() ? B('on', 'undo', `${ic('k-wroc')}${W('undo')}`, 'undo', W(`undo.${G().s.undo.kind}`)) : '';

    // ---- the last moves: what everybody at the table has seen, never more. Kept with the game, the newest first on the screen.
    const log = e => { const l = G().log ??= []; l.push(e); if (l.length > KEEP) l.splice(0, l.length - KEEP); };
    function keep(ev) {
      const got = ev.find(e => e.type === 'harvest')?.got.map(x => Object.fromEntries(Object.entries(x || {}).filter(y => y[1])));
      for (const { type, player, ...e } of ev) {
        const more = { roll: () => ({ dice: e.dice, got }), build: () => ({ kind: e.kind, ...got ? { got } : {} }), undo: () => ({ kind: e.kind }), bank: () => ({ give: e.give, get: e.get, rate: e.rate }), market: () => e.give && { give: e.give, get: e.get }, take: () => ({ from: e.from, give: e.give, get: e.get }), discard: () => ({ n: e.n }), buy: () => ({}), play: () => ({ kind: e.kind, good: e.good, get: e.get }), award: () => ({ award: e.award }), won: () => ({ place: e.place }), thief: () => ({}) }[type]?.();
        if (more) log({ type, player, ...more });
      }
    }
    const LOG = { roll: 'log.roll', bank: 'log.bank', market: 'log.market', discard: 'log.discard', buy: 'log.buy', 'log.play': 'log.play.me', award: 'award.me', won: 'won.me', 'late.other': 'log.missed', ...Object.fromEntries(['droga', 'wies', 'miasto', 'rycerz'].flatMap(k => [[`build.${k}`, `log.build.${k}`], [`undone.${k}`, `log.undo.${k}`]])) };
    function sentence(e) {      // the whole sentence, for whoever has it read aloud; to the one who hears it in the second person ("log."), but on a phone for several everybody goes by name
      const g = G(), mine = p => p === me() && !c.hot(), who = p => g.names[p], w = (key, more) => W(mine(e.player) && LOG[key] || key, { who: who(e.player), she: she(e.player), ...more }), t = e.type, gain = (Array.isArray(e.got) ? e.got : []).map((x, p) => bag(x) ? `${who(p)}: ${bag(x)}` : '').filter(Boolean).join('; ');
      const main = { roll: () => w('roll', { n: e.dice[0] + e.dice[1] }), build: () => w(`build.${e.kind}`), undo: () => w(`undone.${e.kind}`), bank: () => w('bank', { give: bag({ [e.give]: e.rate }), get: bag({ [e.get]: 1 }) }), market: () => w('market', { give: bag(e.give), get: bag(e.get) }), take: () => mine(e.player) || mine(e.from) ? W('take.me', mine(e.player) ? { who: who(e.from), she: she(e.from), get: bag(e.give), give: bag(e.get) } : { who: who(e.player), she: she(e.player), get: bag(e.get), give: bag(e.give) }) : w('take', { other: who(e.from), give: bag(e.get), get: bag(e.give) }),
        discard: () => w('discard', { things: things(e.n) }), buy: () => w('buy'), play: () => `${w('log.play', { card: W(`card.${e.kind}`) })} ${W(`tale.${e.kind}`, { good: NAMES[e.good], goods: bag(e.get) })}`, award: () => (e.player === null ? W : w)(e.player === null ? 'award.nobody' : 'award', { award: W(`award.${e.award}`) }), thief: () => w('thief'), won: () => w('won', { n: e.place }), missed: () => w(e.away ? 'away.missed' : 'late.other') }[t]?.() ?? '';
      return `${main}${gain ? `. ${gain}` : t === 'roll' ? `. ${W('roll.nobody')}` : ''}`;
    }

    // ---- what happens, as pictures: who (house or chair on their colour) and what, goods with their numbers. The same in the rows over the island and in the list of the last moves (there with the name)
    const who = (p, named) => `<span class="wh" style="--c:${TEAM[p]}">${c.face(p)}</span>${named ? `<b class="nm_">${G().names[p]}</b>` : ''}`, bunch = (o, sign = '') => Object.entries(o || {}).filter(x => x[1]).map(([k, n]) => `<span class="g"><s>${sign}${n}</s>${k === 'any' ? '<i class="p-any"></i>' : pic(`g-${k}`)}</span>`).join('');
    const ARROW = ic('wprawo'), SWAP = `<span class="sw_">${ic('wymiana')}</span>`, thing = (k, p) => `<span class="th">${{ droga: '<i class="p-o-droga"></i>', wies: `<img src="parts/wies1-${c.hue(p)}.webp" alt="">`, miasto: `<i class="p-miasto-${T[p]}"></i>`, rycerz: '<img src="ui/rycerz.webp" alt="">' }[k]}</span>`;
    function scene(e, named) {
      const p = e.player, W_ = i => who(i, named), side = g => R.ways(g).map(x => bunch(x)).join(`<em>${W('or')}</em>`) || '<b>?</b>', swap = (give, get) => side(give) + SWAP + side(get);
      return { roll: () => `${W_(p)}<span class="dd">${e.dice.map(d => root.OstojaDice?.face?.(st.look.dice, d) ?? pic(`kosc${d}`)).join('')}</span><b>${e.dice[0] + e.dice[1]}</b>`, build: () => W_(p) + ARROW + thing(e.kind, p), undo: () => `${W_(p)}${ic('k-wroc')}${thing(e.kind, p)}`, bank: () => W_(p) + swap({ [e.give]: e.rate }, { [e.get]: 1 }), market: () => W_(p) + swap(e.give, e.get), take: () => { const l = [[p, e.get], [e.from, e.give]], [[a, x], [b, y]] = e.from === me() ? l.reverse() : l; return `<span class="one_">${W_(a)}${bunch(x)}</span><span class="one_">${SWAP}${bunch(y)}${W_(b)}</span>`; },      // house, goods, arrows, goods, house; me on the left
        discard: () => `${W_(p)}<span class="g"><s>−${e.n}</s><i class="p-any"></i></span>`, buy: () => `${W_(p)}${ARROW}<i class="p-tb-lupek cd"></i>`, play: () => `${W_(p)}${ARROW}<i class="p-tk-lupek-${e.kind} cd"></i>${e.get || e.got ? bunch(e.get || e.got, '+') : e.good ? bunch({ [e.good]: 1 }) : ''}`, award: () => p === null ? `<i class="p-aw-a-${e.award} md"></i>${ic('krzyzyk')}` : `<i class="p-aw-a-${e.award} md"></i>${ARROW}${W_(p)}`,
        thief: () => `${W_(p)}<span class="th"><img src="ui/zlodziej.webp" alt=""></span>${e.good && !named && !c.hot() && [p, e.from].includes(me()) ? bunch({ [e.good]: 1 }, p === me() ? '+' : '−') : ''}`, missed: () => `${W_(p)}${ic('klepsydra')}`, won: () => `${W_(p)}<b>${W('won.place', { n: e.place })}</b>`, wish: () => W_(p) + swap(e.give, e.get), accept: () => W_(p) + ic('ptaszek'), refuse: () => W_(p) + ic('krzyzyk'), counter: () => W_(p) + SWAP + '<b>?</b>' }[e.type]?.() ?? '';
    }
    // ---- what stands over the island until a tap (present in app.js): { pic: a picture over the plate, html: what is on the plate, label: the same in words }
    const message = (x, tap) => c.btn('next', `${x.pic || ''}<span class="pn pn-maly">${x.html}${tap ? `<small class="on_">${W('tap.on')}</small>` : ''}</span>`, 'msg', `${x.label}. ${W('tap.on')}`);
    // After a roll: who got what, me first; whoever got nothing is not in the list. No more than what everybody has just seen flying from the fields.
    function dealt(ev) {
      const e = ev.find(x => x.type === 'roll'), { got } = ev.find(x => x.type === 'harvest'), n = got.length, own = !c.hot(), l = got.map((_, i) => own ? (me() + i) % n : i).filter(i => bag(got[i]));
      return { html: `<div class="ev">${scene(e)}</div><div class="deals">${l.map(i => `<div class="dl${own && i === me() ? ' mine' : ''}${Object.values(got[i] || {}).filter(Boolean).length > 3 ? ' lots' : ''}">${who(i, true)}<span class="gd_">${bunch(got[i], '+')}</span></div>`).join('')}</div>`, label: `${sentence({ ...e, got })}` };
    }
    const prize = e => ({ pic: `<i class="p-aw-a-${e.award} md_"></i>`, html: `<b>${W(`award.${e.award}`)}</b><div class="ev">${who(e.player, true)}</div>`, label: sentence(e) });
    const placed = e => ({ html: `<b>${W('won.place', { n: e.place })}</b><div class="ev">${who(e.player, true)}</div>`, label: sentence(e) });      // the next place is taken, the game goes on
    // One event as rows for the screen: { html, label, mine }; none for what needs words, for what I have just done myself and see anyway, and for what is nobody's business.
    function pictures(e) {
      const many = c.hot(), p = e.player, mine = !many && p === me(), row = (html, label, mine) => ({ html, label, mine: !!mine });
      if (e.type === 'harvest') {
        const l = e.got.flatMap((x, i) => bag(x) ? [[x, i]] : []), own = many ? null : l.find(x => x[1] === me()), rest = l.filter(x => x !== own);
        return [...own ? [row(who(me()) + bunch(own[0], '+'), W('harvest.me', { goods: bag(own[0]) }), true)] : [], ...rest.length ? [row(rest.map(([x, i]) => `<span class="one_">${who(i)}${bunch(x, '+')}</span>`).join(''), rest.map(([x, i]) => `${G().names[i]}: ${bag(x)}`).join('; '))] : []];
      }
      if (e.type === 'play') { const out = mine ? [] : [row(scene(e), sentence(e))], lost = !many && e.from?.includes?.(me()), won = mine && (e.get || e.got) ? e.get || e.got : mine && e.kind === 'danina' && e.from?.length ? { [e.good]: e.from.length } : null; if (won) out.push(row(who(p) + bunch(won, '+'), W('harvest.me', { goods: bag(won) }), true)); if (lost) out.push(row(who(me()) + bunch({ [e.good]: 1 }, '−'), W('tale.lose', { goods: bag({ [e.good]: 1 }) }), true)); return out; }
      if (['accept', 'refuse', 'counter', 'wish', 'thief', 'roll'].includes(e.type)) { const label = c.tell(e); return label ? [row(scene(e), label, !many && e.type === 'thief' && (mine || e.from === me()))] : []; }
      if (e.type === 'market' && !e.give || ['build', 'undo', 'buy'].includes(e.type) && mine || !['build', 'undo', 'buy', 'bank', 'market', 'take', 'discard', 'award'].includes(e.type)) return [];
      return [row(scene(e), sentence(e), mine || !many && e.type === 'take' && e.from === me())];
    }
    const feed = l => l?.length ? `<div class="evs">${[...l].sort((a, b) => b.mine - a.mine).map(x => `<div class="ev${x.mine ? ' mine' : ''}" role="img" aria-label="${x.label}">${x.html}</div>`).join('')}</div>` : '';
    function line(e) {      // in the list: the same pictures with the names, and under a roll who got what
      const gain = (Array.isArray(e.got) ? e.got : []).map((x, p) => bag(x) ? `<span class="one_">${who(p)}${bunch(x, '+')}</span>` : '').join('');
      return `<li><div class="ev" role="img" aria-label="${sentence(e)}">${scene(e, true)}</div>${gain ? `<div class="gain" aria-hidden="true">${gain}</div>` : ''}</li>`;
    }
    const moves = () => { const l = [...G().log || []].reverse(); return `<section class="pn sts pn-okno"><div class="hd2"><h4>${W('moves')}</h4>${sq('close', 'krzyzyk', W('close'))}</div>${l.length ? `<ul class="hist roll mvs">${l.map(e => { try { return line(e); } catch { return ''; } }).join('')}</ul>` : `<p class="note">${W('moves.none')}</p>`}</section>`; };

    // ---- what everything costs in this game, with what I am short of
    function prices() {
      const s = G().s, p = R.cost(s), face = { droga: '<i class="nar p-o-droga"></i>', wies: dom(me()), miasto: `<i class="nar p-miasto-${c.T[me()]}"></i>`, rycerz: '<img src="ui/rycerz.webp" alt="">', karta: '<i class="nar p-tb-lupek"></i>' };
      return win(W('prices'), `<div class="cl2 prc">${['droga', 'wies', 'miasto', ...R.on(s, 'knights') ? ['rycerz'] : [], ...s.tales ? ['karta'] : []].map(k => `<div class="li">${face[k]}<p${k === 'karta' ? ' class="dev"' : ''}>${W(`thing.${k}`)}${M.POINTS[k] ? `<small>${c.pts(M.POINTS[k])}</small>` : ''}</p>${cost(p[k], G().veil ? null : my())}</div>`).join('')}</div>${G().veil ? '' : `<p class="note">${W('prices.red')}</p>`}`);
    }

    // ---- the screen stays on while a game is on it (Screen Wake Lock; without it, or refused, the phone does as it always does)
    let lock = null, asking = false; const wakeful = () => st.screen === 'game' && !!G() && !G().s.over && !root.document?.hidden;
    async function awake() {
      const api = root.navigator?.wakeLock; if (!api || asking) return; if (!wakeful()) { const l = lock; lock = null; l?.release().catch(() => {}); return; } if (lock && !lock.released) return;
      asking = true; try { lock = await api.request('screen'); } catch { lock = null; } asking = false; if (!wakeful()) awake();      // refused (low battery): the next drawing asks again
    }

    // ---- after the end: the island without a game on it, and back
    const after = () => `<div class="after">${B('off', 'toresult', `${ic('k-wroc')}${W('result.back')}`)}</div>`;
    // ---- after a win: do the others play on? In place of the points of the others, which nobody sees before that is decided. In a room everybody says yes or no on their own phone and the host decides; on one phone everybody taps beside their name and whoever holds it decides.
    const further = () => { const g = G(); return (g.online ? c.poll() && c.host() : c.more(g)) ? B('1', 'goon', `${ic('k-graj')}${W('on.go')}`) : ''; };      // one person with bots: just the button
    function ballot() {
      const g = G(), q = g.online ? c.poll() : { may: false }, host = !g.online || c.host(); if (!q) return '';
      const yn = (t, now) => [[1, 'on.yes', 'k-zgoda'], [0, 'on.no', 'k-nie']].map(([v, l, i]) => B('on', `vote:${t}=${v}`, `${ic(i)}${W(l)}`, typeof now !== 'boolean' ? '' : now === !!v ? 'mine' : 'not_')).join('');
      const all = g.online ? [] : g.people.filter(p => !g.s.over.best.includes(p)), votes = g.votes || {}, n = v => g.online ? q[v ? 'yes' : 'no'] : all.filter(p => votes[p] === v).length, wait = g.online ? q.wait : all.filter(p => votes[p] === undefined).length, any = n(true) + n(false) + wait;
      return `<div class="ballot pn-okno"><h5>${W('on.ask')}</h5><p>${W('on.note')}</p>${all.map(p => `<div class="vt">${who(p, true)}<div class="two">${yn(p, votes[p])}</div></div>`).join('')}${q.may ? `<div class="two">${yn('', q.mine)}</div>` : ''}${any ? `<p class="cnt_" role="status">${W('on.count', { yes: n(true), no: n(false) })}${wait ? `, ${W('on.wait', { n: wait })}` : ''}</p>` : ''}${host ? '' : `<p>${W('on.host')}</p>`}</div>`
        + `<div class="bts">${host ? `<div class="two">${B('off', 'halt', `${ic('k-koniec')}${W('on.end')}`)}${B('off', 'goon', `${ic('k-graj')}${W('on.go')}`)}</div>` : ''}<div class="two">${B('2', 'island', `${ic('k-oko')}${W('on.island')}`)}${B('2', 'home', `${ic('k-dom')}${W('menu')}`)}</div></div>`;
    }
    const actions = {
      undo() { if (!undoable()) return; const g = G(), was = g.s.phase; g.mode = null; act({ type: 'undo' }, () => { say(W('undo.done')); if (was !== 'start' && G().s.free > 0 && turn()) aim('droga'); }); },
      island() { st.sheet = null; st.screen = 'game'; G().mode = G().port = null; G().say = ''; setTimeout(() => c.view()?.whole()); }, toresult() { st.sheet = null; st.screen = 'result'; },
    };
    const end = () => { clearTimeout(beat); const l = lock; lock = null; st.screen = ''; l?.release().catch(() => {}); chip?.remove?.(); };
    return { sheets: { market, moves, prices }, actions, day, left, clock, late, overdue, why, place, undo, undoable, log, keep, awake, after, end, bag, pictures, feed, message, dealt, prize, placed, further, ballot, sentence };
  };
})(globalThis);
