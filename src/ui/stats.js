// Statistics (App review 3, point 11): how often every sum of the two dice came, against how often it comes on average, and the rolls one by one, the newest first. The numbers of the last game stay on the phone.
// After the end (only then: nobody's points are shown during a game) the window also lists everybody's points (Play review of 0.2.0, point 115).
(root => {
  root.OstojaStats = c => {
    const { G, R, cot, hue, DYES, B, sq, btn, ic, keep, inGame } = c, KEY = 'ostoja.stats', say = c.words.say, yous = root.OstojaWords.TEXT.you;
    const scored = (points, names) => Array.isArray(points) && points.length === names.length && points.every(Number.isInteger) ? points : null, final = () => { const g = G(); return g?.s.over ? g.names.map((_, p) => g.s.over.points?.[p] ?? R.points(g.s, p)) : null; };
    const read = () => { try { const x = JSON.parse(keep.getItem(KEY)); return x && Array.isArray(x.rolls) && Array.isArray(x.names) && x.rolls.every(Number.isInteger) && (x.rolls.length || scored(x.points, x.names)) ? { rolls: x.rolls, hues: Array.isArray(x.hues) ? x.hues : [], names: x.names.map(n => yous.includes(n) ? say('you') : String(n).replace(/</g, '&#60;')), points: scored(x.points, x.names) } : null; } catch { return null; } };
    // Kept after every roll, so that a game that was never finished has its numbers too; after the end, with the points.
    const save = () => { const g = G(), points = final(); if (g?.s.rolls?.length || points) try { keep.setItem(KEY, JSON.stringify({ rolls: g.s.rolls || [], names: g.real || g.names, hues: g.names.map((_, i) => hue(i)), ...(points ? { points } : {}) })); } catch { /* a full or closed store: the numbers are a nicety */ } };
    const source = () => inGame() ? { rolls: G().s.rolls || [], names: G().names, hues: G().names.map((_, i) => hue(i)), points: final() } : read();
    const table = (points, names, hues) => points ? `<h5>${say('stats.points')}</h5><ol class="tally${names.length > 3 ? ' two' : ''}">${names.map((n, p) => ({ n, p, x: points[p] })).sort((a, b) => b.x - a.x).map(o => `<li>${cot(hues[o.p] ?? o.p)}<span>${o.n}</span><b>${o.x}</b></li>`).join('')}</ol>` : '';
    function stats() {
      const { rolls, names, points, hues } = source() || { rolls: [], names: [], hues: [] }, s = R.stats({ rolls }), list = Array.from({ length: 11 }, (_, i) => i + 2), usual = v => (6 - Math.abs(7 - v)) / 36, top = Math.max(1 / 6, ...list.map(v => s.sums[v].share));
      const line = list.map((v, i) => `${((i + .5) / 11 * 100).toFixed(2)},${(100 - usual(v) / top * 100).toFixed(2)}`).join(' ');
      const bars = list.map((v, i) => `<div class="col"><i class="bar" style="height:${(s.sums[v].share / top * 100).toFixed(1)}%;--at:${i * 37}px"></i><em style="bottom:${(s.sums[v].share / top * 100).toFixed(1)}%">${s.sums[v].n || ''}</em></div>`).join('');
      const rows = [...rolls].reverse().map((x, i) => { const p = Math.floor(x / 100), h = hues[p] ?? p, a = Math.floor(x / 10) % 10, b = x % 10; return `<li style="--c:${DYES[h]}">${cot(h)}<p>${names[p] ?? ''}</p><i class="p-kosc${a}"></i><i class="p-kosc${b}"></i><b>${a + b}</b><s>${rolls.length - i}.</s></li>`; }).join('');
      return `<section class="pn sts pn-okno"><div class="hd2"><h4>${say('stats')}</h4>${sq('close', 'krzyzyk', say('close'))}</div>${table(points, names, hues)}<p class="note">${s.total ? say('stats.note', { n: s.total }) : say('stats.none')}</p><div class="chart" role="img" aria-label="${list.map(v => `${v}: ${s.sums[v].n}`).join(', ')}">${bars}<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${line}"/></svg></div><div class="nums">${list.map(v => `<div><b class="${v === 6 || v === 8 ? 'hot' : ''}">${v}</b><small>${(usual(v) * s.total).toFixed(1).replace('.', say('decimal'))}</small></div>`).join('')}</div><p class="usual">${say('stats.usual')}</p>${s.total ? `<h5>${say('stats.last')}</h5><ul class="hist roll">${rows}</ul>` : ''}</section>`;
    }
    // The gear of the main menu, once there is a last game: its numbers beside the settings.
    const mgear = () => `<section class="pn win pn-okno"><div class="hd2"><h4>${say('menu')}</h4>${sq('close', 'krzyzyk', say('close'))}</div>${B('on', 'sheet:settings', `${ic('k-ustawienia')}${say('settings')}`)}${B('on', 'sheet:stats', `${ic('k-statystyki')}${say('stats.game')}`)}</section>`;
    return { sheets: { stats, mgear }, actions: {}, save, read };
  };
})(globalThis);
