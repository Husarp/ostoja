// Statistics (App review 3, point 11): how often every sum of the two dice came, against how often it comes on average, and the rolls one by one, the newest first. The numbers of the last game stay on the phone.
// After the end (only then: nobody's points are shown during a game) the same window is the summary (Play review of 0.2.0, points 115 and 158): everybody's points in order, where they come from, how long the game was, and the dice.
// The finished game itself is kept too (save.js), so that its end screen, its island and this summary can be opened from the menu later.
(root => {
  root.OstojaStats = c => {
    const { G, R, M, me, cot, pic, hue, T, TEAM, DYES, B, sq, ic, wide, pts, botOf, face, keep, inGame } = c, KEY = 'ostoja.stats', Save = () => root.OstojaSave, say = c.words.say, yous = root.OstojaWords.TEXT.you;
    const scored = (points, names) => Array.isArray(points) && points.length === names.length && points.every(Number.isInteger) ? points : null, each = g => g.names.map((_, p) => g.s.over?.points?.[p] ?? R.points(g.s, p)), final = () => G()?.s.over && !G().s.over.open ? each(G()) : null;      // open: it is not decided yet whether the others play on
    const read = () => { try { const x = JSON.parse(keep.getItem(KEY)); return x && Array.isArray(x.rolls) && Array.isArray(x.names) && x.rolls.every(Number.isInteger) && (x.rolls.length || scored(x.points, x.names)) ? { rolls: x.rolls, hues: Array.isArray(x.hues) ? x.hues : [], names: x.names.map(n => yous.includes(n) ? say('you') : String(n).replace(/</g, '&#60;')), points: scored(x.points, x.names) } : null; } catch { return null; } };
    // Kept after every roll, so that a game that was never finished has its numbers too; after the end, with the points.
    const save = () => { const g = G(), points = final(); if (g?.lesson) return; if (g?.s.rolls?.length || points) try { keep.setItem(KEY, JSON.stringify({ rolls: g.s.rolls || [], names: g.real || g.names, hues: g.names.map((_, i) => hue(i)), ...(points ? { points } : {}) })); } catch { /* a full or closed store: the numbers are a nicety */ } if (points) { newest = undefined; try { keep.setItem(Save().LAST, Save().packEnd(record(g))); } catch { try { keep.removeItem(Save().LAST); } catch { /* closed */ } } } };      // no room for it: better none than an older one
    // The finished game as it is kept; and the kept one, read once, null when there is none. "You" follows the language.
    const record = g => ({ s: { ...g.s, over: { ...g.s.over, open: undefined, points: each(g) } }, me: me(), names: g.real || g.names, levels: g.names.map((_, i) => botOf(i) ?? null), hues: g.names.map((_, i) => hue(i)), spent: g.spent, took: g.took, gains: g.gains, part: g.part });
    let newest; const last = () => { if (newest === undefined) try { const x = keep.getItem(Save().LAST); newest = x ? Save().unpackEnd(x) : null; } catch { newest = null; } return newest && { ...newest, names: newest.names.map(n => yous.includes(n) ? say('you') : n) }; };
    const source = () => inGame() ? { rolls: G().s.rolls || [], names: G().names, hues: G().names.map((_, i) => hue(i)), points: final() } : read();
    const table = (points, names, hues) => points ? `<h5>${say('stats.points')}</h5><ol class="tally${names.length > 3 ? ' two' : ''}">${names.map((n, p) => ({ n, p, x: points[p] })).sort((a, b) => b.x - a.x).map(o => `<li>${cot(hues[o.p] ?? o.p)}<span>${o.n}</span><b>${o.x}</b></li>`).join('')}</ol>` : '';
    // Where the points of a player come from: [picture, name, points] for villages, towns, cards and awards; nothing when they do not add up to the points.
    function sources(s, p) {
      const n = kind => s.map.houses.filter(h => h.team === p && h.kind === kind).length * R.worth(s)[kind], l = [
        [`<img src="parts/wies1-${hue(p)}.webp" alt="">`, 'sum.wies', n('wies')], [pic(`miasto-${T[p]}`), 'sum.miasto', n('miasto')], [pic('tk-lupek-kronika'), 'card.kronika', (s.over.kronika?.[p] || 0) * R.worth(s).kronika],
        ...Object.entries(s.awards || {}).map(([k, who]) => [pic(`aw-a-${k}`), `award.${k}`, who === p ? R.worth(s)[k] : 0])].filter(x => x[2]);
      return l.reduce((a, x) => a + x[2], 0) === final()[p] ? l : [];
    }
    const nick = n => `<p${wide(n) ? ' class="long"' : ''}>${n}</p>`, time = ms => { const m = Math.max(1, Math.round(ms / 60_000)), h = Math.floor(m / 60); return h ? say('sum.hours', { h, m: m % 60 }) : say('sum.minutes', { n: m }); };
    // Everybody in order: { t: seat, p: points, place }. The winner first; the same points are the same place.
    const ranks = () => { const all = each(G()), w = G().s.over?.winner, key = t => (t === w ? 1e6 : 0) + all[t]; return all.map((p, t) => ({ t, p, place: G().s.over?.places?.[t] ?? 1 + all.filter((_, q) => key(q) > key(t)).length })).sort((a, b) => a.place - b.place || a.t - b.t); };
    function summary() {
      const g = G(), s = g.s, names = g.real || g.names;
      const why = { zasieg: 'end.reach', zastoj: 'end.still', poddanie: 'end.gaveup' }[s.over.reason], rounds = Math.max(1, s.round - 1);
      const row = ({ t: p, p: n, place }) => { const from = sources(s, p); return `<li style="--c:${TEAM[p]}"><s>${place}.</s><span class="wh" style="--c:${TEAM[p]}">${face(p)}</span>${nick(names[p])}<b>${pts(n).replace(/ (.*)/, ' <small>$1</small>')}</b>${from.length ? `<div class="from">${from.map(([html, name, x]) => `<span class="g" role="img" aria-label="${say(name)}: ${pts(x)}">${html}<s>+${x}</s></span>`).join('')}</div>` : ''}</li>`; };
      return `<ol class="sums">${ranks().map(row).join('')}</ol><p class="note long_">${why ? `${say(why)}<br>` : ''}${say(g.spent === undefined ? 'sum.length' : 'sum.length.time', { rounds, time: g.spent === undefined ? '' : time(g.spent) })}</p><h5>${say('sum.dice')}</h5>`;
    }
    function stats() {
      const end = inGame() && G().s.over && !G().s.over.open, { rolls, names, points, hues } = source() || { rolls: [], names: [], hues: [] }, s = R.stats({ rolls }), list = Array.from({ length: 11 }, (_, i) => i + 2), usual = v => (6 - Math.abs(7 - v)) / 36, top = Math.max(1 / 6, ...list.map(v => s.sums[v].share));
      const line = list.map((v, i) => `${((i + .5) / 11 * 100).toFixed(2)},${(100 - usual(v) / top * 100).toFixed(2)}`).join(' ');
      const bars = list.map((v, i) => `<div class="col"><i class="bar" style="height:${(s.sums[v].share / top * 100).toFixed(1)}%;--at:${i * 37}px"></i><em style="bottom:${(s.sums[v].share / top * 100).toFixed(1)}%">${s.sums[v].n ? `${s.sums[v].n}<small>${Math.round(s.sums[v].share * 100)}%</small>` : ''}</em></div>`).join('');
      const mine = inGame() ? c.fields?.() || '' : '';      // my fields (fieldinfo.js); they scroll together with the rolls
      const rows = [...rolls].reverse().map((x, i) => { const p = Math.floor(x / 100), h = hues[p] ?? p, a = Math.floor(x / 10) % 10, b = x % 10; return `<li style="--c:${DYES[h]}">${cot(h)}${nick(names[p] ?? '')}<i class="p-kosc${a}"></i><i class="p-kosc${b}"></i><b>${a + b}</b><s>${rolls.length - i}.</s></li>`; }).join('');
      return `<section class="pn sts pn-okno">${c.head('rolls')}${end ? `<div class="hist roll sum">${summary()}` : table(points, names, hues)}<p class="note">${s.total ? say('stats.note', { n: s.total }) : say('stats.none')}</p><div class="chart" role="img" aria-label="${list.map(v => `${v}: ${s.sums[v].n} (${Math.round(s.sums[v].share * 100)}%)`).join(', ')}">${bars}<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${line}"/></svg></div><div class="nums">${list.map(v => `<div><b class="${v === 6 || v === 8 ? 'hot' : ''}">${v}</b><small>${(usual(v) * s.total).toFixed(1).replace('.', say('decimal'))}</small></div>`).join('')}</div><p class="usual">${say('stats.usual')}</p>${mine && !end ? '<div class="hist roll sum">' : ''}${mine}${s.total ? `<h5>${say('stats.last')}</h5><ul class="hist${end || mine ? '' : ' roll'}">${rows}</ul>` : ''}${end || mine ? '</div>' : ''}</section>`;
    }
    // The gear of the main menu, once there is a last game: its end beside the settings; and the dice of a later one that is not over yet (or of one from before the end was kept).
    const mgear = () => `<section class="pn win pn-okno"><div class="hd2"><h4>${say('menu')}</h4>${sq('close', 'krzyzyk', say('close'))}</div>${B('on', 'sheet:settings', `${ic('k-ustawienia')}${say('settings')}`)}${last() ? B('on', 'past', `${ic('k-statystyki')}${say('sum.last')}`) : ''}${read() && !(last() && read().points) ? B('on', 'sheet:stats', `${ic(last() ? 'k-lista' : 'k-statystyki')}${say(last() ? 'sum.dice' : 'stats.game')}`) : ''}</section>`;
    return { sheets: { stats, mgear }, actions: {}, save, read, last, record, ranks };
  };
})(globalThis);
