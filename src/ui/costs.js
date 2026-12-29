// What things cost, on the screen of a new game (App review 4, point 15): the choice of a set, what it costs, and the window where own costs are put together. The sets themselves are in moves.js, what is allowed in rules.js.
// The same for how many points each thing gives (PLAN 280): the usual values, or own ones.
// A tap on a setting name shows what it means. The room's rules group the settings and list the building costs.
(root => {
  root.OstojaCosts = c => {
    const { st, R, M, MARKS, B, btn, cot, pic, ic, cost, step, win, cards, pts } = c, say = c.words.say, THINGS = ['droga', 'wies', 'miasto', 'karta'], sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const face = k => ({ droga: '<i class="nar p-o-droga"></i>', wies: cot(st.set.hues[0]), miasto: `<i class="nar p-miasto-${MARKS[st.set.hues[0]]}"></i>`, karta: '<i class="nar p-tb-lupek"></i>' })[k];
    const own = () => st.set.own ??= Object.fromEntries(THINGS.map(k => [k, { ...M.COSTS.klasyczne[k] }]));      // begins as the usual set, so it is right from the first tap on
    const priced = (p, tales) => THINGS.filter(k => k !== 'karta' || tales).map(k => `<span>${face(k)}${cost(p[k])}</span>`).join(''), table = () => priced(R.prices(st.set.costs, st.set.costs === 'wlasne' ? own() : null), st.set.tales);
    const line = () => { st.set.costs ??= 'klasyczne'; return `<div class="ln"><p>${name('costs')}</p>${step('set:set.costs', st.set.costs, ['klasyczne', 'ostoja', 'wlasne'].map(v => [v, say(`costs.${v}`)]))}</div><div class="ct">${table()}</div>${st.set.costs === 'wlasne' ? B('on', 'sheet:costs', ic('k-zmien') + say('costs.edit'), 'wide') : ''}`; };
    function costs() {
      const now = st.thing ??= 'droga', o = own();
      return win(say('costs.title'), `<div class="cl2">${THINGS.map(k => btn(`thing:${k}`, `${face(k)}<p${k === 'karta' ? ' class="dev"' : ''}>${say(`thing.${k}`)}</p>${cost(o[k])}`, `li${k === now ? ' on' : ''}`, '', ` aria-pressed="${k === now}"`)).join('')}</div>${cards({ name: now, chosen: o[now], held: () => '', add: 'dearer', less: 'cheaper' })}<p class="note">${say('costs.hint', { n: R.ANY })}</p>${B('off', 'close', ic('k-zgoda') + say('costs.done'))}`, false);
    }
    const change = (v, by) => { const [k, good] = v.split(':'), o = { ...own()[k] }, n = (o[good] || 0) + by; if (n < 1) delete o[good]; else o[good] = n; if (sum(o) < 1 || sum(o) > R.ANY) return; st.set.own = { ...own(), [k]: o }; };
    // ---- points: values are { wies, miasto, droga, porty, kronika, port } (rules.js: worths); port is the extra of a house in a harbour, not shown while it is 0; awards and the Kronika are only shown when the game has them
    const badge = { wies: () => face('wies'), miasto: () => face('miasto'), droga: () => pic('aw-a-droga'), porty: () => pic('aw-a-porty'), kronika: () => pic('tk-lupek-kronika'), port: () => '<img class="haven" src="a/szyldy-port.webp" alt="">' }, named = { wies: 'thing.wies', miasto: 'thing.miasto', droga: 'award.droga', porty: 'award.porty', kronika: 'card.kronika', port: 'thing.port' }, usual = () => Object.fromEntries(Object.keys(badge).map(k => [k, R.WORTH[k] || 0]));
    const values = () => st.set.values = { ...usual(), ...st.set.values }, played = () => Object.keys(badge).filter(k => k === 'kronika' ? st.set.tales : ['droga', 'porty'].includes(k) ? st.set.awards : true);
    const points = () => { st.set.scoring ??= 'zwykle'; const w = R.worths(st.set.scoring, st.set.scoring === 'wlasne' ? values() : null); return `<div class="ln"><p>${name('scoring')}</p>${step('set:set.scoring', st.set.scoring, ['zwykle', 'wlasne'].map(v => [v, say(`scoring.${v}`)]))}</div><div class="ct vals">${played().filter(k => k !== 'port' || w.port).map(k => `<span role="img" aria-label="${say(named[k])}: ${pts(w[k])}">${badge[k]()}<b>${k === 'port' ? '+' : ''}${w[k]}</b></span>`).join('')}</div>${st.set.scoring === 'wlasne' ? B('on', 'sheet:scoring', ic('k-zmien') + say('scoring.edit'), 'wide') : ''}`; };
    const least = k => ['wies', 'miasto'].includes(k) ? 1 : 0;
    function scoring() {
      const o = values(), same = Object.entries(usual()).every(([k, n]) => o[k] === n), knob = (k, a, sign, word, ok) => B('on', ok ? `${a}:${k}` : 'none', sign, `pm${ok ? '' : ' off'}`, `${say(named[k])}: ${say(word)}`);
      return win(say('scoring.title'), `<div class="cl2 vals_">${played().map(k => `<div class="li look">${badge[k]()}<p>${say(named[k])}</p>${knob(k, 'worse', '−', 'scoring.less', o[k] > least(k))}<b>${k === 'port' && o[k] ? '+' : ''}${o[k]}</b>${knob(k, 'better', '+', 'scoring.more', o[k] < R.MOST)}</div>`).join('')}</div><p class="note">${say('scoring.hint', { n: R.MOST })}</p><div class="two">${B('on', same ? 'none' : 'usual', ic('k-wroc') + say('scoring.reset'), same ? 'off' : '')}${B('off', 'close', ic('k-zgoda') + say('costs.done'))}</div>`, false);
    }
    // A town never gives less than a village: the one that is changed takes the other along.
    const value = (k, by) => { const o = { ...values() }, n = o[k] + by; if (n < least(k) || n > R.MOST) return; o[k] = n; if (k === 'wies') o.miasto = Math.max(o.miasto, n); if (k === 'miasto') o.wies = Math.min(o.wies, n); st.set.values = o; };
    // ---- what a setting is, and each of its choices in a sentence (words: about.*). The name itself is the button, with a dotted line under it
    const YES = ['true', 'false'], KEYS = { size: Object.keys(OstojaMap.SIZES), goal: [], shape: OstojaMap.SHAPES, deal: ['losowy', 'rowny'], numbers: OstojaMap.NUMBER_PLACEMENT, trade: ['tura', 'wszyscy'], clock: R.CLOCKS.map(String), pace: ['spokojne', 'szybkie', 'bardzo'], costs: ['klasyczne', 'ostoja', 'wlasne'], scoring: ['zwykle', 'wlasne'], early: YES, tales: YES, awards: YES, toll: YES, market: YES, visible: YES, gifts: YES, even: YES };
    const label = k => say({ size: 'setup.island', pace: 'pace.bots', market: 'market.set' }[k] || k), name = k => btn(`about:${k}`, label(k), 'abt'), called = (k, v) => KEYS[k] === YES ? say(v === 'true' ? 'about.yes' : 'about.no') : k === 'clock' && v !== '0' ? say(v === 'n' ? 'about.clock.some' : 'clock.n', { n: v }) : say(`${k}.${v}`);
    const valueOf = (s, k) => k === 'numbers' ? OstojaMap.numberPlacement(s) : s[k] ?? { clock: 0, costs: 'klasyczne', scoring: 'zwykle', pace: 'spokojne', market: true, toll: true }[k] ?? false;
    const editing = () => st.screen === 'setup' && st.sheet === 'about' && !st.opening;
    const allowed = (k, v) => KEYS[k]?.includes(v) && (k !== 'size' || R.target(v, st.host === 'set' ? Math.max(2, c.inRoom().n) : 2));
    function about() {
      const k = st.about, edit = editing(), s = edit ? st.set : c.inRoom().s, chosen = String(valueOf(s, k));
      const clock = k === 'clock', now = !edit && clock && chosen !== '0' ? 'n' : chosen, options = !edit && clock ? ['0', 'n'] : KEYS[k];
      const option = v => {
        const on = v === now, desc = say(`about.${k}.${clock && v !== '0' ? 'n' : v}`);
        const html = `<b>${called(k, v)}</b><span>${desc}</span>`, cls = `abt-option${on ? ' on' : ''}`;
        if (!edit) return `<div class="${cls}">${html}</div>`;
        const can = allowed(k, v);
        return btn(`aboutpick:${v}`, html, cls, '', ` aria-pressed="${on}"${can ? '' : ' disabled'}`);
      };
      return win(label(k), `<p class="note">${say(`about.${k}`)}</p>${options.length ? `<div class="abts" role="group" aria-label="${label(k)}">${options.map(option).join('')}</div>` : ''}`);
    }
    function aboutpick(v) {
      const k = st.about;
      if (!editing() || !allowed(k, v)) return;
      c.setRule(k, v);
      if (v === 'wlasne' && (k === 'costs' || k === 'scoring')) { st.aboutEdit = k; st.sheet = k; }
    }
    function terms() {
      const { s, n, host, far } = c.inRoom(), many = Math.max(2, n), val = k => k === 'goal' ? say('terms.goal', { goal: R.target(s.size, many, s.more, s), n: many }) : k === 'clock' ? say(s.clock ? 'clock.n' : 'clock.0', { n: s.clock }) : called(k, String(valueOf(s, k))).toLowerCase();
      const prices = R.prices(s.costs || 'klasyczne', s.own);
      const priceRows = THINGS.filter(k => k !== 'karta' || s.tales).map(k => `<li>${face(k)}<span>${say(`thing.${k}`)}</span>${cost(prices[k])}</li>`).join('');
      const w = s.scoring === 'wlasne' && R.worths('wlasne', s.values);
      const pointRows = w ? `<div class="ct vals">${Object.keys(badge).filter(k => k === 'port' ? w.port : k === 'kronika' ? s.tales : ['droga', 'porty'].includes(k) ? s.awards : true).map(k => `<span role="img" aria-label="${say(named[k])}: ${pts(w[k])}">${badge[k]()}<b>${k === 'port' ? '+' : ''}${w[k]}</b></span>`).join('')}</div>` : '';
      const row = k => `<div class="ln"><p>${name(k)}</p><b>${val(k)}</b></div>`;
      const scroll = (title, icon, html, open = false) => `<details class="zw room-scroll"${open ? ' open' : ''}><summary class="rol">${ic(icon)}<b>${say(title)}</b></summary><div class="sheet_">${html}</div></details>`;
      const island = scroll('setup.island', 'k-wyspa', ['size', 'goal', 'shape', 'deal', 'numbers'].map(row).join(''), true);
      const play = scroll('terms.play', 'k-graj', ['trade', 'clock', ...(far ? ['pace'] : []), 'early', 'tales', 'awards', 'toll', 'market', 'visible', 'gifts', 'even'].map(row).join(''));
      const building = scroll('terms.costs', 'mlotek', `${row('costs')}<ul class="term-costs">${priceRows}</ul>${row('scoring')}${pointRows}`, true);
      return `<section class="pn win pn-okno termw"><div class="hd2"><h4>${say('rules')}</h4>${c.sq('close', 'krzyzyk', say('close'))}</div><div class="roll">${island}${play}${building}</div>${host ? B('off', far ? 'roomset' : 'go:setup', ic('k-zmien') + say('terms.edit')) : ''}</section>`;
    }
    return { name, label, line, own, points, values, sheets: { costs, scoring, about, terms }, actions: { about(k) { if (KEYS[k]) { st.about = k; st.aboutEdit = null; st.sheet = 'about'; } }, aboutpick, better(k) { value(k, 1); }, worse(k) { value(k, -1); }, usual() { st.set.values = usual(); }, thing(k) { st.thing = k; }, dearer(v) { change(v, 1); }, cheaper(v) { change(v, -1); } } };
  };
})(globalThis);
