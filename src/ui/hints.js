// Hints of the first game (PLAN 64): six short ones, one at a time, each beside the thing it speaks of and each shown once. They stop nothing: whatever is done instead takes them away.
(root => {
  const KEY = 'ostoja.hints', ALL = ['place', 'map', 'roll', 'build', 'trade', 'end'];
  root.OstojaHints = c => {
    const { st, G, my, me, R, M, keep, btn, ic, free } = c, W = c.words.say; let seen; try { seen = JSON.parse(keep.getItem(KEY)); } catch { /* damaged: as if new */ } seen = Array.isArray(seen) ? seen.filter(x => ALL.includes(x)) : [];
    const store = () => { try { keep.setItem(KEY, JSON.stringify(seen)); } catch { /* shown again next time */ } }, done = id => { if (!seen.includes(id)) { seen.push(id); store(); } };
    // Which one fits what the player sees right now.
    const fits = id => {
      const g = G(), s = g.s, main = g.turn === me() && s.phase === 'main' && !g.mode; if (g.opening) return g.turn === me() && g.mode?.kind === 'wies' && !g.mode.at && id === (g.opening === 1 ? 'place' : 'map');
      if (id === 'roll') return g.turn === me() && s.phase === 'roll' && !g.mode; if (!main) return false;
      if (id === 'build') return ['droga', 'wies', 'miasto'].some(k => M.canPay(my(), R.cost(s)[k]) && free(me(), k).length); return id === 'trade' ? seen.includes('roll') : id === 'end' && seen.includes('trade');
    };
    function now() {      // the hint to show, or null. One a turn and phase; one whose moment is gone counts as shown
      const g = G(); if (!g || g.lesson || !st.play.hints || seen.length === ALL.length) return null; if (g.hint && !fits(g.hint)) { done(g.hint); g.hint = null; } if (g.veil || g.air || g.rolling || st.sheet || g.s.over) return null;
      const at = `${g.s.round},${g.s.phase},${g.opening}`; if (!g.hint && g.hinted !== at) { g.hint = ALL.find(id => !seen.includes(id) && fits(id)) || null; if (g.hint) g.hinted = at; } return g.hint;
    }
    const show = () => { const id = now(); return id ? `<div class="hint at-${id}" role="status"><p>${W(`hint.${id}`)}</p>${btn('hinted', ic('krzyzyk'), 'hx', W('hint.close'))}${seen.length ? '' : btn('nohints', W('hint.off'), 'ho')}</div>` : ''; };
    return { show, now, learnt: done, reset() { seen = []; store(); if (G()) G().hint = G().hinted = null; }, actions: { hinted() { const g = G(); if (g?.hint) done(g.hint); if (g) g.hint = null; }, nohints() { st.play.hints = false; c.settle(); if (G()) G().hint = null; } } };
  };
})(globalThis);
