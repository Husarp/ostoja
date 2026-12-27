// The agreed comforts of round 47 (PLAN 17, 35, 37, 55-62): the free swap of a market day, the clock at the name, "Cofnij", the reason why something is not possible,
// the last moves, the island after the end, and the screen that stays on. app.js makes it with its helpers (c). All words are in words.js.
(root => {
  root.OstojaExtras = c => {
    const { st, G, my, me, R, M, NAMES, TEAM, T, B, sq, btn, ic, pic, dom, cost, win, goods, things, act, aim, say, she, refuse } = c, W = c.words.say, turn = () => G().turn === me(), KEEP = 60;
    const bag = o => Object.entries(o || {}).filter(x => x[1]).map(([k, n]) => k === 'any' ? W('any.n', { n }) : W('amount', { n, good: NAMES[k] }).replace(/ /g, '\u00a0')).join(', ');

    // ---- the market day: said once, then one small window low on the screen; whoever wants nothing taps "Bez wymiany"; the X only closes the window (app.js, swapping). That passes the swap with the bank only: the trade between players opens for everybody
    const day = () => ({ pic: '<img class="dayp" src="a/szyldy-targ.webp" alt="">', html: `<b>${W('market.day')}</b><p>${W('market.how')}</p>`, label: `${W('market.day')}. ${W('market.how')}` });
    function market() {
      const t = st.trade || {}, ok = t.give && t.get && t.give !== t.get;
      return `<section class="pn ofw low pn-okno mday"><div class="hd2"><h4>${W('market.day')}</h4><span class="hr">${c.crib.button('market')}${sq('close', 'krzyzyk', W('close'))}</span></div>${left()}<p class="note">${W('market.free')}</p><h5>${W('give')}</h5>${goods('give', null, k => !my()[k])}<h5>${W('get')}</h5>${goods('get', null, k => k === t.give)}<div class="two">${B('on', 'skip', `${ic('k-pomin')}${W('market.pass')}`, 'tight')}${B('off', ok ? 'fair' : 'none', `${ic('k-wymien')}${W('port.go')}`, ok ? '' : 'off')}</div></section>${c.crib.sheet('market')}`;
    }

    // ---- the clock. In the row of players the ring of the one on turn gets shorter, and the seconds stand under it; wherever that row is not to be seen they stand alone at the top. The last ten seconds: red.
    const left = () => R.CLOCKS && G().s.clock ? '<i class="tl"><i></i></i>' : '';
    let beat = 0, told = 0, chip = null; const sided = () => ['discard', 'market'].includes(G().s.phase);
    function clock({ el, row, page }) {
      clearTimeout(beat); const n = ['game', 'rules'].includes(st.screen) && G() && !G().s.over ? c.clockNow() : null, ms = n ? Math.min(n.left, n.of) : 0, late = !!n && n.runs && ms <= root.OstojaRoom.clock.LAST, at = !!n && !sided() && n.seats.includes(G().turn), mine = !!n && n.seats.includes(me()) && !G().veil, sec = Math.ceil(ms / 1000);
      row.classList.toggle('timed', at); row.classList.toggle('late', late); for (const x of [row, page, el]) x.style?.setProperty?.('--t', n ? (ms / n.of).toFixed(3) : 1); for (const x of [page, el]) x.classList?.toggle('late', late && mine);
      for (const e of row.querySelectorAll?.('.sec') || []) e.textContent = n ? W('clock.n', { n: sec }) : '';
      if (!chip && root.document?.createElement && el.append) { chip = root.document.createElement('b'); chip.className = 'tick'; el.append(chip); }
      if (chip) { chip.hidden = !(n && row.hidden); chip.textContent = W('clock.n', { n: sec }); chip.classList?.toggle('late', late); el.classList.toggle('clocked', !chip.hidden); el.classList.toggle('stalled', !chip.hidden && [st.sheet, st.under].includes('trade')); }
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
      const g = G(), who = g.names[g.turn], ph = g.s.phase; if (g.veil) return W('no.phone'); if (c.roomPaused(g)) return W('room.play.wait'); if (R.watching(g.s, me())) return W('no.won'); if (g.air) return W('no.air'); if (ph === 'start') return W('no.opening'); if (['discard', 'market'].includes(ph)) return W('no.seven');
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

    // ---- the last moves: what this player has seen, never more (R.heard: on this phone the whole of it is kept, and what is shown is for whoever holds it). Kept with the game, the newest first on the screen.
    const log = (e, s = G().s) => {
      const l = G().log ??= [];
      l.push({ ...e, round: s.phase === 'start' ? 0 : s.round, turn: s.turn });
      if (l.length > KEEP) l.splice(0, l.length - KEEP);
    };
    function keep(ev, before) {
      c.gains(ev);
      const got = ev.find(e => e.type === 'harvest')?.got.map(x => Object.fromEntries(Object.entries(x || {}).filter(y => y[1])));
      for (const { type, player, ...e } of ev) {
        const more = { roll: () => ({ dice: e.dice, got }), build: () => ({ kind: e.kind, ...got ? { got } : {} }), undo: () => ({ kind: e.kind }), bank: () => ({ give: e.give, get: e.get, rate: e.rate }), market: () => e.give && { give: e.give, get: e.get }, take: () => ({ from: e.from, give: e.give, get: e.get }), discard: () => ({ n: e.n }), buy: () => ({}), play: () => ({ kind: e.kind, good: e.good, get: e.get }), award: () => ({ award: e.award }), won: () => ({ place: e.place }), thief: () => ({}) }[type]?.();
        if (more) log({ type, player, ...more }, before);
      }
    }
    const LOG = { roll: 'log.roll', bank: 'log.bank', market: 'log.market', discard: 'log.discard', buy: 'log.buy', 'log.play': 'log.play.me', award: 'award.me', won: 'won.me', 'late.other': 'log.missed', ...Object.fromEntries(['droga', 'wies', 'miasto', 'rycerz'].flatMap(k => [[`build.${k}`, `log.build.${k}`], [`undone.${k}`, `log.undo.${k}`]])) };
    function sentence(e, harvest = true) {      // the whole sentence, for whoever has it read aloud; to the one who hears it in the second person ("log."), but on a phone for several everybody goes by name
      const g = G(), mine = p => p === me() && !c.hot(), who = p => g.names[p], w = (key, more) => W(mine(e.player) && LOG[key] || key, { who: who(e.player), she: she(e.player), ...more }), t = e.type, gain = (Array.isArray(e.got) ? e.got : []).map((x, p) => bag(x) ? `${who(p)}: ${bag(x)}` : '').filter(Boolean).join('; ');
      const main = { roll: () => w('roll', { n: e.dice[0] + e.dice[1] }), build: () => w(`build.${e.kind}`), undo: () => w(`undone.${e.kind}`), bank: () => w('bank', { give: bag({ [e.give]: e.rate }), get: bag({ [e.get]: 1 }) }), market: () => w('market', { give: bag(e.give), get: bag(e.get) }), take: () => mine(e.player) || mine(e.from) ? W('take.me', mine(e.player) ? { who: who(e.from), she: she(e.from), get: bag(e.give), give: bag(e.get) } : { who: who(e.player), she: she(e.player), get: bag(e.get), give: bag(e.give) }) : e.give ? w('take', { other: who(e.from), give: bag(e.get), get: bag(e.give) }) : w('take.quiet', { other: who(e.from) }),
        discard: () => w('discard', { things: things(e.n) }), buy: () => w('buy'), play: () => `${w('log.play', { card: W(`card.${e.kind}`) })} ${W(`tale.${e.kind}`, { good: NAMES[e.good], goods: bag(e.get) })}`, award: () => (e.player === null ? W : w)(e.player === null ? 'award.nobody' : 'award', { award: W(`award.${e.award}`) }), thief: () => w('thief'), won: () => w('won', { n: e.place }), missed: () => w(e.away ? 'away.missed' : 'late.other') }[t]?.() ?? '';
      if (!harvest) return main;
      return `${main}${gain ? `. ${gain}` : t === 'roll' ? `. ${W('roll.nobody')}` : ''}`;
    }

    // ---- what happens, as pictures: who (house or chair on their colour) and what, goods with their numbers. The same in the rows over the island and in the list of the last moves (there with the name)
    const who = (p, named, title = false) => `<span class="wh" style="--c:${TEAM[p]}">${c.face(p)}</span>${named ? `<b class="nm_"${title ? ` style="--c:${TEAM[p]}"` : ''}>${G().names[p]}</b>` : ''}`, bunch = (o, sign = '') => Object.entries(o || {}).filter(x => x[1]).map(([k, n]) => `<span class="g"><s>${sign}${n}</s>${k === 'any' ? '<i class="p-any"></i>' : pic(`g-${k}`)}</span>`).join('');
    const hammer = '<img class="build-hammer" src="ui/build-hammer.webp" alt="">';
    const ARROW = ic('wprawo'), SWAP = `<span class="sw_">${ic('wymiana')}</span>`, thing = (k, p) => `<span class="th">${{ droga: '<i class="p-o-droga"></i>', wies: `<img src="parts/wies1-${c.hue(p)}.webp" alt="">`, miasto: `<i class="p-miasto-${T[p]}"></i>`, rycerz: '<img src="ui/rycerz.webp" alt="">' }[k]}</span>`;
    function scene(e, named) {
      const p = e.player, W_ = i => who(i, named, e.type === 'roll'), side = g => R.ways(g).map(x => bunch(x)).join(`<em>${W('or')}</em>`) || '<b>?</b>', swap = (give, get) => side(give) + SWAP + side(get);
      return { roll: () => `${W_(p)}<span class="dd">${e.dice.map(d => root.OstojaDice?.face?.(named ? 'plain' : st.look.dice, d) ?? pic(`kosc${d}`)).join('')}</span><b>${e.dice[0] + e.dice[1]}</b>`, build: () => W_(p) + hammer + thing(e.kind, p), undo: () => `${W_(p)}${ic('k-wroc')}${thing(e.kind, p)}`, bank: () => W_(p) + swap({ [e.give]: e.rate }, { [e.get]: 1 }), market: () => W_(p) + swap(e.give, e.get), take: () => {
          const [[a, x], [b, y]] = e.from === me() ? [[e.from, e.give], [p, e.get]] : [[p, e.get], [e.from, e.give]];
          const side_ = o => `<span class="exchange-goods">${o ? bunch(o) : '<i class="p-any exchange-hidden"></i>'}</span>`;
          return `<span class="exchange"><span class="exchange-side"><span class="exchange-player">${W_(a)}</span>${side_(x)}</span>${SWAP}<span class="exchange-side"><span class="exchange-player">${W_(b)}</span>${side_(y)}</span></span>`;
        },
        discard: () => `${W_(p)}<span class="g discard-loss"><s>−${e.n}</s><i class="p-any"></i></span>`, buy: () => `${W_(p)}${hammer}<i class="p-tb-lupek cd"></i>`, play: () => `${W_(p)}${ARROW}<i class="p-tk-lupek-${e.kind} cd"></i>${e.get || e.got ? bunch(e.get || e.got, '+') : e.good ? bunch({ [e.good]: 1 }) : ''}`, award: () => p === null ? `<i class="p-aw-a-${e.award} md"></i>${ic('krzyzyk')}` : `<i class="p-aw-a-${e.award} md"></i>${ARROW}${W_(p)}`,
        thief: () => `${W_(p)}<span class="th"><img src="ui/zlodziej.webp" alt=""></span>${e.good && !named && !c.hot() && [p, e.from].includes(me()) ? bunch({ [e.good]: 1 }, p === me() ? '+' : '−') : ''}`, missed: () => `${W_(p)}${ic('klepsydra')}`, won: () => `${W_(p)}<b>${W('won.place', { n: e.place })}</b>`, wish: () => W_(p) + swap(e.give, e.get), accept: () => W_(p) + ic('ptaszek'), refuse: () => W_(p) + ic('krzyzyk'), counter: () => W_(p) + SWAP + '<b>?</b>' }[e.type]?.() ?? '';
    }
    // ---- what stands over the island until a tap (present in app.js): { pic: a picture over the plate, html: what is on the plate, label: the same in words }
    const message = (x, tap) => c.btn('next', `<span class="pn ${x.harvest ? 'pn-maly' : 'moves-frame'}">${x.pic || ''}${x.html}${tap ? `<small class="on_">${W('tap.on')}</small>` : ''}</span>`, 'msg', `${x.label}. ${W('tap.on')}`);
    // After a roll: who got what, me first; whoever got nothing is not in the list. No more than what everybody has just seen flying from the fields.
    function dealt(ev) {
      const e = ev.find(x => x.type === 'roll'), { got } = ev.find(x => x.type === 'harvest'), n = got.length, own = !c.hot(), l = got.map((_, i) => own ? (me() + i) % n : i).filter(i => bag(got[i]));
      return { harvest: true, html: `<div class="ev">${scene(e)}</div><div class="deals">${l.map(i => `<div class="dl${own && i === me() ? ' mine' : ''}${Object.values(got[i] || {}).filter(Boolean).length > 3 ? ' lots' : ''}">${who(i, true)}<span class="gd_">${bunch(got[i], '+')}</span></div>`).join('')}</div>`, label: `${sentence({ ...e, got })}` };
    }
    const prize = e => ({ pic: `<i class="p-aw-a-${e.award} md_"></i>`, html: `<b>${W(`award.${e.award}`)}</b><div class="ev">${who(e.player, true)}</div>`, label: sentence(e) });
    const placed = e => ({ html: `<b>${W('won.place', { n: e.place })}</b><div class="ev">${who(e.player, true)}</div>`, label: sentence(e) });      // the next place is taken, the game goes on
    // One event as rows for the screen: { html, label, mine }; none for what needs words, for what I have just done myself and see anyway, and for what is nobody's business.
    function pictures(e) {
      const many = c.hot(), p = e.player, mine = !many && p === me(), row = (html, label, mine) => ({ html, label, mine: !!mine, trade: e.type === 'take', build: e.type === 'build' });
      if (e.type === 'harvest') {
        const l = e.got.flatMap((x, i) => bag(x) ? [[x, i]] : []), own = many ? null : l.find(x => x[1] === me()), rest = l.filter(x => x !== own);
        return [...own ? [row(who(me()) + bunch(own[0], '+'), W('harvest.me', { goods: bag(own[0]) }), true)] : [], ...rest.length ? [row(rest.map(([x, i]) => `<span class="one_">${who(i)}${bunch(x, '+')}</span>`).join(''), rest.map(([x, i]) => `${G().names[i]}: ${bag(x)}`).join('; '))] : []];
      }
      if (e.type === 'play') { const out = mine ? [] : [row(scene(e), sentence(e))], lost = !many && e.from?.includes?.(me()), won = mine && (e.get || e.got) ? e.get || e.got : mine && e.kind === 'danina' && e.from?.length ? { [e.good]: e.from.length } : null; if (won) out.push(row(who(p) + bunch(won, '+'), W('harvest.me', { goods: bag(won) }), true)); if (lost) out.push(row(who(me()) + bunch({ [e.good]: 1 }, '−'), W('tale.lose', { goods: bag({ [e.good]: 1 }) }), true)); return out; }
      if (['accept', 'refuse', 'counter', 'wish', 'thief', 'roll'].includes(e.type)) { const label = c.tell(e); return label ? [row(scene(e), label, !many && e.type === 'thief' && (mine || e.from === me()))] : []; }
      if (e.type === 'market' && !e.give || ['build', 'undo', 'buy'].includes(e.type) && mine || !['build', 'undo', 'buy', 'bank', 'market', 'take', 'discard', 'award'].includes(e.type)) return [];
      return [row(scene(e), sentence(e), mine || !many && e.type === 'take' && e.from === me())];
    }
    const eventRow = x => `<div class="ev${x.mine ? ' mine' : ''}" role="img" aria-label="${x.label}">${x.html}</div>`;
    const buildNotice = x => c.btn(`buildnotice:${x.id}`, eventRow(x), 'build-note moves-frame', `${x.label}. ${W('close')}`);
    function feed(l) {
      const rows = l?.filter(x => !x.build);
      return rows?.length ? `<div class="evs moves-frame${rows.some(x => x.trade) ? ' moves-parchment' : ''}">${rows.sort((a, b) => b.mine - a.mine).map(eventRow).join('')}</div>` : '';
    }
    const harvestKeys = new WeakMap(); let harvestNumber = 0, selectedHarvest = null, returnHarvest = null;
    const moveFor = raw => R.heard(G().s, raw, G().veil ? -1 : me());
    const hasHarvest = e => Array.isArray(e?.got) && e.got.some(goods => !!bag(goods));
    function moveharvest(key) {
      if (st.sheet !== 'moves') return;
      const raw = G().log?.find(entry => harvestKeys.get(entry) === +key);
      if (raw && hasHarvest(moveFor(raw))) selectedHarvest = { game: G(), raw, key: +key };
    }
    function closemoveharvest() {
      if (!selectedHarvest) return false;
      returnHarvest = selectedHarvest.key; selectedHarvest = null;
      return true;
    }
    function harvestDialog() {
      if (st.sheet !== 'moves' || selectedHarvest?.game !== G()) return '';
      const harvest = moveFor(selectedHarvest.raw);
      if (!hasHarvest(harvest)) return '';
      const heading = W('moves.harvest');
      return `<dialog class="move-harvest-popup" aria-label="${heading}"><div class="hd2"><h4>${heading}</h4>${sq('closemoveharvest', 'krzyzyk', W('close'))}</div><ul class="move-harvest-recipients">${G().names.map((_, p) => {
        const goods = harvest.got[p], label = bag(goods);
        return `<li><span class="move-harvest-player">${who(p, true)}</span><span class="move-harvest-goods" role="img" aria-label="${label || W('moves.harvest.zero')}">${label ? bunch(goods, '+') : '—'}</span></li>`;
      }).join('')}</ul></dialog>`;
    }
    function syncHarvest(page, draw) {
      if (st.sheet !== 'moves') { selectedHarvest = returnHarvest = null; return; }
      const dialog = page.querySelector?.('.move-harvest-popup');
      if (dialog && !dialog.open) {
        dialog.addEventListener('close', () => { if (dialog.isConnected && closemoveharvest()) draw(); }, { once: true });
        dialog.showModal();
      } else if (!dialog && returnHarvest !== null) {
        const trigger = page.querySelector?.(`[data-a="moveharvest:${returnHarvest}"]`) || page.querySelector?.('.sts .hd2 [data-a="close"]');
        trigger?.focus?.({ preventScroll: true });
        returnHarvest = null;
      }
    }
    function line(e, raw) {
      try {
        let details = '';
        if (hasHarvest(e)) {
          if (!harvestKeys.has(raw)) harvestKeys.set(raw, ++harvestNumber);
          const name = W('moves.harvest.open');
          details = btn(`moveharvest:${harvestKeys.get(raw)}`, name, 'move-harvest-trigger', `${name}. ${sentence(e, false)}`, ' aria-haspopup="dialog"');
        } else if (e.type === 'roll') {
          details = `<span class="harvest-none">${W(e.dice[0] + e.dice[1] === 7 ? 'seven' : 'roll.nobody')}</span>`;
        }
        return `<li><div class="ev" role="img" aria-label="${sentence(e, false)}">${scene(e, true)}</div>${details}</li>`;
      } catch {
        return '';
      }
    }
    function moves() {
      const g = G(), groups = [];
      for (const raw of g.log || []) {
        const e = moveFor(raw);
        if (!e || e.type === 'market' && !e.give) continue;
        const round = Number.isSafeInteger(e.round) && e.round >= 0 ? e.round : null;
        const turn = round !== null && Number.isInteger(e.turn) ? e.turn : null;
        const group = groups.at(-1), row = line(e, raw);
        if (!row) continue;
        const sameTurn = group?.round === round && group.turn === turn, current = sameTurn ? group : { round, turn, rows: [] };
        if (turn !== null && e.type === 'roll') current.roll = row;
        else current.rows.push(row);
        if (!sameTurn) groups.push(current);
      }
      const list = groups.reverse().map((g, i) => {
        const title = g.round !== null && g.round !== groups[i - 1]?.round ? `<h6><span>${W(g.round ? 'hist.round' : 'got.start', { n: g.round })}</span></h6>` : '';
        return `${title}<ul class="chronicle-turn">${g.roll || ''}${g.rows.reverse().join('')}</ul>`;
      }).join('');
      return `<section class="pn sts pn-okno">${c.head('moves')}${list ? `<div class="hist roll mvs">${list}</div>` : `<p class="note">${W('moves.none')}</p>`}</section>${harvestDialog()}`;
    }

    // ---- the screen stays on while a game is on it (Screen Wake Lock; without it, or refused, the phone does as it always does)
    let lock = null, asking = false; const wakeful = () => st.screen === 'game' && !!G() && !G().s.over && !root.document?.hidden;
    async function awake() {
      const api = root.navigator?.wakeLock; if (!api || asking) return; if (!wakeful()) { const l = lock; lock = null; l?.release().catch(() => {}); return; } if (lock && !lock.released) return;
      asking = true; try { lock = await api.request('screen'); } catch { lock = null; } asking = false; if (!wakeful()) awake();      // refused (low battery): the next drawing asks again
    }

    // ---- after the end: the island without a game on it, and back
    const after = () => `<div class="after">${B('off', 'toresult', `${ic('k-wroc')}${W('result.back')}`)}</div>`;
    // ---- after a win: do the others play on? In place of the points of the others, which nobody sees before that is decided. In a room everybody says it on their own phone and sees only their own answer; the host's button counts them and decides (PLAN 383). On one phone whoever holds it decides.
    const further = () => { const g = G(); return (g.online ? c.poll() && c.host() : c.more(g)) ? B('1', 'goon', `${ic('k-graj')}${W('on.go')}`) : ''; };      // one person with bots: just the button
    function ballot() {
      const g = G(), q = g.online ? c.poll() : {}, host = !g.online || c.host(); if (!q) return ''; const said = typeof q.mine === 'boolean', two = (a, b) => `<div class="two">${a}${b}</div>`;
      const island = B('2', 'island', `${ic('k-wyspa')}${W('on.island')}`), home = B('2', 'home', `${ic('k-dom')}${W('menu')}`), n = host && q.yes + q.no + q.wait > 0 ? { yes: q.yes, no: q.no, wait: q.wait } : null;
      const marks = n ? `<span class="cnts" aria-hidden="true">${[['k-zgoda', n.yes], ['k-nie', n.no], ['k-pytanie', n.wait]].flatMap(([icon, count]) => Array.from({ length: count }, () => ic(icon))).join('')}</span>` : '', say_ = (yes, icon, label) => B('1', `vote:${yes ? 1 : 0}`, `${ic(icon)}${W(label)}`, !said ? '' : q.mine === yes ? 'mine' : 'not_', '');
      return `<p class="nxt" role="status">${W(host || q.may && !said ? 'on.next' : q.may ? 'on.host' : 'on.rest')}</p><div class="bts">${host ? B('1', 'goon', `${ic('k-graj')}${W('on.go')}${marks}`, '', n ? `${W('on.go')}. ${W('on.count', n)}` : '') + two(B('2', 'halt', `${ic('k-koniec')}${W('on.end')}`), island) + home : (q.may ? two(say_(true, 'k-graj', 'on.yes'), say_(false, 'k-nie', 'on.no')) : '') + two(island, home)}</div>`;
    }
    const actions = {
      moveharvest, closemoveharvest,
      undo() { if (!undoable()) return; const g = G(), was = g.s.phase; g.mode = null; act({ type: 'undo' }, () => { say(W('undo.done')); if (was !== 'start' && G().s.free > 0 && turn()) aim('droga'); }); },
      island() { st.sheet = null; st.screen = 'game'; G().mode = G().port = null; G().say = ''; setTimeout(() => c.view()?.whole()); }, toresult() { st.sheet = null; st.screen = 'result'; },
    };
    const end = () => { clearTimeout(beat); const l = lock; lock = null; st.screen = ''; l?.release().catch(() => {}); chip?.remove?.(); };
    return { sheets: { market, moves }, actions, day, left, clock, late, overdue, why, place, undo, undoable, log, keep, awake, after, end, bag, pictures, feed, message, buildNotice, dealt, prize, placed, further, ballot, sentence, syncHarvest, closemoveharvest };
  };
})(globalThis);
