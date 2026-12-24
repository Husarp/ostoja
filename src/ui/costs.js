// What things cost, on the screen of a new game (App review 4, point 15): the choice of a set, what it costs, and the window where own costs are put together. The sets themselves are in moves.js, what is allowed in rules.js.
(root => {
  root.OstojaCosts = c => {
    const { st, R, M, MARKS, B, btn, cot, pic, ic, cost, step, win, cards } = c, say = c.words.say, THINGS = ['droga', 'wies', 'miasto', 'karta'], sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const face = k => ({ droga: '<i class="nar p-o-droga"></i>', wies: cot(st.set.hues[0]), miasto: `<i class="nar p-miasto-${MARKS[st.set.hues[0]]}"></i>`, karta: '<i class="nar p-tb-lupek"></i>' })[k];
    const own = () => st.set.own ??= Object.fromEntries(THINGS.map(k => [k, { ...M.COSTS.klasyczne[k] }]));      // begins as the usual set, so it is right from the first tap on
    const table = () => { const p = R.prices(st.set.costs, st.set.costs === 'wlasne' ? own() : null); return THINGS.filter(k => k !== 'karta' || st.set.tales).map(k => `<span>${face(k)}${cost(p[k])}</span>`).join(''); };
    const line = () => { st.set.costs ??= 'klasyczne'; return `<div class="ln"><p>${say('costs')}</p>${step('set:set.costs', st.set.costs, ['klasyczne', 'ostoja', 'wlasne'].map(v => [v, say(`costs.${v}`)]))}</div><div class="ct">${table()}</div>${st.set.costs === 'wlasne' ? B('on', 'sheet:costs', ic('k-zmien') + say('costs.edit'), 'wide') : ''}`; };
    function costs() {
      const now = st.thing ??= 'droga', o = own();
      return win(say('costs.title'), `<div class="cl2">${THINGS.map(k => btn(`thing:${k}`, `${face(k)}<p${k === 'karta' ? ' class="dev"' : ''}>${say(`thing.${k}`)}</p>${cost(o[k])}`, `li${k === now ? ' on' : ''}`, '', ` aria-pressed="${k === now}"`)).join('')}</div>${cards({ name: now, chosen: o[now], held: () => '', add: 'dearer', less: 'cheaper' })}<p class="note">${say('costs.hint', { n: R.ANY })}</p>${B('off', 'close', ic('k-zgoda') + say('costs.done'))}`, false);
    }
    const change = (v, by) => { const [k, good] = v.split(':'), o = { ...own()[k] }, n = (o[good] || 0) + by; if (n < 1) delete o[good]; else o[good] = n; if (sum(o) < 1 || sum(o) > R.ANY) return; st.set.own = { ...own(), [k]: o }; };
    return { line, own, sheets: { costs }, actions: { thing(k) { st.thing = k; }, dearer(v) { change(v, 1); }, cheaper(v) { change(v, -1); } } };
  };
})(globalThis);
