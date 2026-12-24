// The agreed comforts of round 47 (PLAN 17, 35, 37, 55-62): the free swap of a market day, the clock at the name, "Cofnij", the reason why something is not possible,
// the last moves, the costs of everything, the island after the end, and the screen that stays on. app.js makes it with its helpers (c). All words are in words.js.
(root => {
  root.OstojaExtras = c => {
    const { st, G, my, me, R, M, NAMES, TEAM, B, sq, btn, ic, dom, cost, win, goods, things, act, aim, say, she, refuse } = c, W = c.words.say, turn = () => G().turn === me(), KEEP = 60;
    const bag = o => Object.entries(o || {}).filter(x => x[1]).map(([k, n]) => k === 'any' ? W('any.n', { n }) : W('amount', { n, good: NAMES[k] }).replace(/ /g, '\u00a0')).join(', ');

    // ---- the market day: said once, then one small window low on the screen; whoever wants nothing taps "Pomiń" and is asked no more
    const day = () => `<img class="dayp" src="a/szyldy-targ.webp" alt=""><span class="pn pn-maly"><b>${W('market.day')}</b></span><p>${W('market.how')}</p>`;
    function market() {
      const t = st.trade || {}, ok = t.give && t.get && t.give !== t.get;
      return `<section class="pn ofw low pn-okno mday"><div class="hd2"><h4>${W('market.day')}</h4>${sq('sheet:pause', 'zebatka', W('game.menu'), 'gear')}</div>${left()}<p class="note">${W('market.free')}</p><h5>${W('give')}</h5>${goods('give', null, k => !my()[k])}<h5>${W('get')}</h5>${goods('get', null, k => k === t.give)}<div class="two">${B('on', 'skip', `${ic('k-pomin')}${W('skip')}`)}${B('off', ok ? 'fair' : 'none', `${ic('k-wymien')}${W('port.go')}`, ok ? '' : 'off')}</div></section>`;
    }

    // ---- the clock. Calm: a thin line under the name of the one on turn, or in my own window. The last ten seconds: a number at the name; my own also at the top where a window hides the names.
    const left = () => R.CLOCKS && G().s.clock ? '<i class="tl"><i></i></i>' : '';
    let beat = 0, told = 0, chip = null; const sided = () => ['discard', 'market'].includes(G().s.phase);
    function clock({ el, row, page }) {
      clearTimeout(beat); const n = st.screen === 'game' ? c.clockNow() : null, ms = n ? Math.min(n.left, n.of) : 0, late = !!n && n.runs && ms <= root.OstojaRoom.clock.LAST, at = !!n && !sided() && n.seats.includes(G().turn), mine = !!n && n.seats.includes(me()) && !G().veil, sec = Math.ceil(ms / 1000);
      row.classList.toggle('timed', at); row.classList.toggle('late', at && late); for (const x of [row, page]) x.style.setProperty('--t', n ? (ms / n.of).toFixed(3) : 1); page.classList.toggle('late', late && mine);
      if (late && at) for (const e of row.querySelectorAll?.('.cur .clk b') || []) e.textContent = sec;
      if (!chip && root.document?.createElement && el.append) { chip = root.document.createElement('b'); chip.className = 'tick'; el.append(chip); }
      if (chip) { chip.hidden = !(late && mine && (row.hidden || !at)); chip.textContent = sec; }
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
      const g = G(), who = g.names[g.turn], ph = g.s.phase; if (g.veil) return W('no.phone'); if (g.air) return W('no.air'); if (ph === 'start') return W('no.opening'); if (['discard', 'market'].includes(ph)) return W('no.seven');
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
        const more = { roll: () => ({ dice: e.dice, got }), build: () => ({ kind: e.kind, ...got ? { got } : {} }), undo: () => ({ kind: e.kind }), bank: () => ({ give: e.give, get: e.get, rate: e.rate }), market: () => e.give && { give: e.give, get: e.get }, take: () => ({ from: e.from, give: e.give, get: e.get }), discard: () => ({ n: e.n }), buy: () => ({}), play: () => ({ kind: e.kind, good: e.good, get: e.get }), award: () => ({ award: e.award }), thief: () => ({}) }[type]?.();
        if (more) log({ type, player, ...more });
      }
    }
    const LOG = { roll: 'log.roll', bank: 'log.bank', market: 'log.market', discard: 'log.discard', buy: 'log.buy', 'log.play': 'log.play.me', award: 'award.me', 'late.other': 'log.missed', ...Object.fromEntries(['droga', 'wies', 'miasto', 'rycerz'].flatMap(k => [[`build.${k}`, `log.build.${k}`], [`undone.${k}`, `log.undo.${k}`]])) };
    const tag = p => `<b class="tn${[2, 3].includes(c.hue(p)) ? ' ink' : ''}" style="--c:${TEAM[p]}">${G().names[p]}</b>`;
    function line(e) {      // whole sentences; to the one who reads them they are said in the second person ("log."), but on a phone for several everybody goes by name
      const g = G(), mine = p => p === me() && !(g.people.length > 1), w = (key, more) => W(mine(e.player) && LOG[key] || key, { who: tag(e.player), she: she(e.player), ...more }), t = e.type, gain = (e.got || []).map((x, p) => bag(x) ? `<span>${tag(p)} ${bag(x)}</span>` : '').join('');
      const main = { roll: () => w('roll', { n: e.dice[0] + e.dice[1] }), build: () => w(`build.${e.kind}`), undo: () => w(`undone.${e.kind}`), bank: () => w('bank', { give: bag({ [e.give]: e.rate }), get: bag({ [e.get]: 1 }) }), market: () => w('market', { give: bag(e.give), get: bag(e.get) }), take: () => mine(e.player) || mine(e.from) ? W('take.me', mine(e.player) ? { who: tag(e.from), she: she(e.from), get: bag(e.give), give: bag(e.get) } : { who: tag(e.player), she: she(e.player), get: bag(e.get), give: bag(e.give) }) : w('take', { other: tag(e.from), give: bag(e.get), get: bag(e.give) }),
        discard: () => w('discard', { things: things(e.n) }), buy: () => w('buy'), play: () => `${w('log.play', { card: W(`card.${e.kind}`) })} ${W(`tale.${e.kind}`, { good: NAMES[e.good], goods: bag(e.get) })}`, award: () => (e.player === null ? W : w)(e.player === null ? 'award.nobody' : 'award', { award: W(`award.${e.award}`) }), thief: () => w('thief'), missed: () => w(e.away ? 'away.missed' : 'late.other') }[t]();
      return `<li><p>${main}</p>${gain ? `<small>${gain}</small>` : t === 'roll' ? `<small>${W('roll.nobody')}</small>` : ''}</li>`;
    }
    const moves = () => { const l = [...G().log || []].reverse(); return `<section class="pn sts pn-okno"><div class="hd2"><h4>${W('moves')}</h4>${sq('close', 'krzyzyk', W('close'))}</div>${l.length ? `<ul class="hist roll mvs">${l.map(line).join('')}</ul>` : `<p class="note">${W('moves.none')}</p>`}</section>`; };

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
    const actions = {
      undo() { if (!undoable()) return; const g = G(), was = g.s.phase; g.mode = null; act({ type: 'undo' }, () => { say(W('undo.done')); if (was !== 'start' && G().s.free > 0 && turn()) aim('droga'); }); },
      island() { st.sheet = null; st.screen = 'game'; G().mode = G().port = null; G().say = ''; setTimeout(() => c.view()?.whole()); }, toresult() { st.sheet = null; st.screen = 'result'; },
    };
    const end = () => { clearTimeout(beat); const l = lock; lock = null; st.screen = ''; l?.release().catch(() => {}); chip?.remove?.(); };
    return { sheets: { market, moves, prices }, actions, day, left, clock, late, overdue, why, place, undo, undoable, log, keep, awake, after, end, bag };
  };
})(globalThis);
