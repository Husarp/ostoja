// What things cost, on the screen of a new game (App review 4, point 15): the choice of a set, what it costs, and the window where own costs are put together. The sets themselves are in moves.js, what is allowed in rules.js.
// The same for how many points each thing gives (PLAN 280): the usual values, or own ones.
(root => {
  root.OstojaCosts = c => {
    const { st, R, M, MARKS, B, btn, cot, pic, ic, cost, step, win, cards, pts } = c, say = c.words.say, THINGS = ['droga', 'wies', 'miasto', 'karta'], sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const face = k => ({ droga: '<i class="nar p-o-droga"></i>', wies: cot(st.set.hues[0]), miasto: `<i class="nar p-miasto-${MARKS[st.set.hues[0]]}"></i>`, karta: '<i class="nar p-tb-lupek"></i>' })[k];
    const own = () => st.set.own ??= Object.fromEntries(THINGS.map(k => [k, { ...M.COSTS.klasyczne[k] }]));      // begins as the usual set, so it is right from the first tap on
    const table = () => { const p = R.prices(st.set.costs, st.set.costs === 'wlasne' ? own() : null); return THINGS.filter(k => k !== 'karta' || st.set.tales).map(k => `<span>${face(k)}${cost(p[k])}</span>`).join(''); };
    const line = () => { st.set.costs ??= 'klasyczne'; return `<div class="ln"><p>${say('costs')}</p>${step('set:set.costs', st.set.costs, ['klasyczne', 'ostoja', 'wlasne'].map(v => [v, say(`costs.${v}`)]))}</div><div class="ct">${table()}</div>${st.set.costs === 'wlasne' ? B('on', 'sheet:costs', ic('k-zmien') + say('costs.edit'), 'wide') : ''}`; };
    function costs() {
      const now = st.thing ??= 'droga', o = own();
      return win(say('costs.title'), `<div class="cl2">${THINGS.map(k => btn(`thing:${k}`, `${face(k)}<p${k === 'karta' ? ' class="dev"' : ''}>${say(`thing.${k}`)}</p>${cost(o[k])}`, `li${k === now ? ' on' : ''}`, '', ` aria-pressed="${k === now}"`)).join('')}</div>${cards({ name: now, chosen: o[now], held: () => '', add: 'dearer', less: 'cheaper' })}<p class="note">${say('costs.hint', { n: R.ANY })}</p>${B('off', 'close', ic('k-zgoda') + say('costs.done'))}`, false);
    }
    const change = (v, by) => { const [k, good] = v.split(':'), o = { ...own()[k] }, n = (o[good] || 0) + by; if (n < 1) delete o[good]; else o[good] = n; if (sum(o) < 1 || sum(o) > R.ANY) return; st.set.own = { ...own(), [k]: o }; };
    // ---- points: values are { wies, miasto, droga, porty, kronika } (rules.js: worths); awards and the Kronika are only shown when the game has them
    const badge = { wies: () => face('wies'), miasto: () => face('miasto'), droga: () => pic('aw-a-droga'), porty: () => pic('aw-a-porty'), kronika: () => pic('tk-lupek-kronika') }, named = { wies: 'thing.wies', miasto: 'thing.miasto', droga: 'award.droga', porty: 'award.porty', kronika: 'card.kronika' }, usual = () => Object.fromEntries(Object.keys(badge).map(k => [k, R.WORTH[k]]));
    const values = () => st.set.values ??= usual(), played = () => Object.keys(badge).filter(k => k === 'kronika' ? st.set.tales : ['droga', 'porty'].includes(k) ? st.set.awards : true);
    const points = () => { st.set.scoring ??= 'zwykle'; const w = R.worths(st.set.scoring, st.set.scoring === 'wlasne' ? values() : null); return `<div class="ln"><p>${say('scoring')}</p>${step('set:set.scoring', st.set.scoring, ['zwykle', 'wlasne'].map(v => [v, say(`scoring.${v}`)]))}</div><div class="ct vals">${played().map(k => `<span role="img" aria-label="${say(named[k])}: ${pts(w[k])}">${badge[k]()}<b>${w[k]}</b></span>`).join('')}</div>${st.set.scoring === 'wlasne' ? B('on', 'sheet:scoring', ic('k-zmien') + say('scoring.edit'), 'wide') : ''}`; };
    const least = k => ['wies', 'miasto'].includes(k) ? 1 : 0;
    function scoring() {
      const o = values(), same = Object.entries(usual()).every(([k, n]) => o[k] === n), knob = (k, a, sign, word, ok) => B('on', ok ? `${a}:${k}` : 'none', sign, `pm${ok ? '' : ' off'}`, `${say(named[k])}: ${say(word)}`);
      return win(say('scoring.title'), `<div class="cl2 vals_">${played().map(k => `<div class="li">${badge[k]()}<p>${say(named[k])}</p>${knob(k, 'worse', '−', 'scoring.less', o[k] > least(k))}<b>${o[k]}</b>${knob(k, 'better', '+', 'scoring.more', o[k] < R.MOST)}</div>`).join('')}</div><p class="note">${say('scoring.hint', { n: R.MOST })}</p><div class="two">${B('on', same ? 'none' : 'usual', ic('k-wroc') + say('scoring.reset'), same ? 'off' : '')}${B('off', 'close', ic('k-zgoda') + say('costs.done'))}</div>`, false);
    }
    // A town never gives less than a village: the one that is changed takes the other along.
    const value = (k, by) => { const o = { ...values() }, n = o[k] + by; if (n < least(k) || n > R.MOST) return; o[k] = n; if (k === 'wies') o.miasto = Math.max(o.miasto, n); if (k === 'miasto') o.wies = Math.min(o.wies, n); st.set.values = o; };
    return { line, own, points, values, sheets: { costs, scoring }, actions: { better(k) { value(k, 1); }, worse(k) { value(k, -1); }, usual() { st.set.values = usual(); }, thing(k) { st.thing = k; }, dearer(v) { change(v, 1); }, cheaper(v) { change(v, -1); } } };
  };
})(globalThis);
