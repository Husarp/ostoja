// Things that move over the game, in the .fx layer that stays while the screen is drawn anew: the harvest cards (cards-dice page, 5B "fan above the field, then dealt"), an award changing hands (3A, medallions),
// and the doors of the house when the phone is handed over (7B). Taken over from tools/page-round16.js; only the harvest is quicker. Without a document or with reduced motion nothing moves.
(root => {
  const can = layer => !!(layer?.append && root.document?.createElement && root.requestAnimationFrame && !root.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const scenes = new WeakMap();      // what is moving in a layer: stop() takes it all away
  function scene(layer, rate = 1) {      // rate: how fast everything in it goes; hurry() makes the rest of it quick
    let live = true; const anims = [], nodes = [], timers = [], ends = [], waits = new Set();
    const wait = ms => new Promise(ok => { const done = () => { waits.delete(done); if (live) ok(); }; waits.add(done); timers.push(setTimeout(done, ms / rate)); });
    const ani = (el, frames, ms, o = {}) => new Promise(ok => { const a = el.animate(frames, { duration: ms, fill: 'both', easing: 'cubic-bezier(.3,.7,.3,1)', ...o }); a.playbackRate = rate; anims.push(a); a.onfinish = () => live && ok(); });
    const add = (cls, html = '', style = '') => { const e = root.document.createElement('div'); e.className = cls; e.innerHTML = html; e.style.cssText = style; layer.append(e); nodes.push(e); return e; };
    const stop = () => { if (!live) return; live = false; anims.forEach(a => a.cancel()); timers.forEach(clearTimeout); nodes.forEach(e => e.remove()); ends.forEach(f => f()); scenes.get(layer)?.delete(s); };
    const quicken = () => { rate = 6; for (const a of anims) a.playbackRate = rate; for (const f of [...waits]) f(); };
    const s = { wait, ani, add, stop, quicken, onstop: f => ends.push(f) }; (scenes.get(layer) || scenes.set(layer, new Set()).get(layer)).add(s); return s;
  }
  const stop = layer => [...scenes.get(layer) || []].forEach(s => s.stop());
  const hurry = layer => [...scenes.get(layer) || []].forEach(s => s.brisk && s.quicken());      // only what a roll or a payment shows
  const arc = (a, b, lift, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, c = { x: (a.x + b.x) / 2 + (b.x - a.x) * .12, y: Math.min(a.y, b.y) - lift }, u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y, t }; });

  // cards: [{ key, good, team, player, n, from: { x, y } }], goal(card) -> { x, y, k, plate }, land(card): it has arrived.
  // Gives a promise that is done when the last card lies (under a second and a half); it is done, too, when the animation is stopped.
  function harvest(layer, { cards, goal, land, rate }) {      // the fields themselves shine on the map (V.glow in src/ui/view.js)
    const rest = new Set(cards), all = () => { rest.forEach(land); rest.clear(); };
    if (!can(layer) || !cards.length) { all(); return Promise.resolve(); }
    const s = scene(layer, rate); s.brisk = true; let done; const landed = new Promise(ok => { done = ok; }); s.onstop(() => { all(); done(); if (![...scenes.get(layer)].some(x => x !== s && x.low)) layer.classList?.remove('low'); }); s.low = true; layer.classList?.add('low');      // low: the cards fly behind the words at the top (app.css)
    (async () => {
      const groups = new Map(); for (const c of cards) { if (!groups.has(c.key)) groups.set(c.key, []); groups.get(c.key).push(c); }
      const flies = [...groups.values()].flatMap(l => l.map((c, i) => { const m = i - (l.length - 1) / 2; return { c, i, dx: m * 25, dy: -34 + m * m * 3, r: m * 7, e: s.add('fly', `<i class="p-k-lipa-${c.good}"></i><u class="p-dom-${c.team}"></u>${c.n > 1 ? `<b>${c.n}</b>` : ''}`, `left:${c.from.x}px;top:${c.from.y}px`) }; }));
      await Promise.all(flies.map(x => s.ani(x.e, [{ transform: 'translate(-50%,0%) scale(.2)', opacity: 0 }, { transform: `translate(${x.dx}px,${x.dy}px) translate(-50%,-50%) rotate(${x.r}deg) scale(1)`, opacity: 1 }], 260, { delay: x.i * 30, easing: 'cubic-bezier(.2,1.25,.4,1)' }))); await s.wait(180);
      const step = Math.min(90, 360 / Math.max(1, flies.length - 1)), piles = new Map();
      await Promise.all(flies.map(async (x, i) => {
        await s.wait(i * step); const from = { x: x.c.from.x + x.dx, y: x.c.from.y + x.dy }, to = goal(x.c);
        await s.ani(x.e, arc(from, to, 16).map(p => ({ transform: `translate(${p.x - x.c.from.x}px,${p.y - x.c.from.y}px) translate(-50%,-50%) rotate(${x.r * (1 - p.t)}deg) scale(${1 + (to.k - 1) * p.t})` })), 420, { easing: 'cubic-bezier(.5,0,.5,1)' });
        x.e.remove(); if (to.plate) { if (!piles.has(x.c.player)) piles.set(x.c.player, s.add('got', '', `left:${to.x}px;top:${to.y}px`)); const c = root.document.createElement('i'); c.className = `p-k-lipa-${x.c.good}`; piles.get(x.c.player).append(c); s.ani(c, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], 180); }
        rest.delete(x.c); land(x.c);
      }));
      done(); await s.wait(700); for (const p of piles.values()) s.ani(p, [{ opacity: 1 }, { opacity: 0 }], 260); await s.wait(280); s.stop();
    })().catch(e => { s.stop(); root.ostojaLog?.report('harvest', e); });
    return landed;
  }

  // Goods that change hands, a card for every kind with its number: { good (or pic: the class of its picture), n, from: { x, y }, to: { x, y, k }, land() }.
  function pass(layer, cards) {
    if (!can(layer) || !cards.length) return; const s = scene(layer); s.brisk = true;
    Promise.all(cards.map(async (c, i) => {
      await s.wait(i * 80); const e = s.add('fly', `<i class="${c.pic || `p-k-lipa-${c.good}`}"></i>${c.n > 1 ? `<b>${c.n}</b>` : ''}`, `left:${c.from.x}px;top:${c.from.y}px`);
      await s.ani(e, arc(c.from, c.to, 14).map(p => ({ transform: `translate(${p.x - c.from.x}px,${p.y - c.from.y}px) translate(-50%,-50%) scale(${1 + (c.to.k - 1) * p.t})`, opacity: p.t > .85 ? 1 - (p.t - .85) * 4 : 1 })), 620, { easing: 'cubic-bezier(.4,0,.4,1)' }); e.remove(); c.land?.();
    })).then(s.stop).catch(e => { s.stop(); root.ostojaLog?.report('pass', e); });
  }
  // "+1" over the pile in the hand on which a card has just come down.
  function plus(layer, { x, y }, n) {
    if (!can(layer)) return; const s = scene(layer);
    (async () => { const e = s.add('plus', `+${n}`, `left:${x}px;top:${y}px`); await s.ani(e, [{ transform: 'translate(-50%,calc(-100% - 4px)) scale(.65)', opacity: 0 }, { transform: 'translate(-50%,calc(-100% - 7px)) scale(1.12)', opacity: 1, offset: .6 }, { transform: 'translate(-50%,calc(-100% - 4px))', opacity: 1 }], 260); await s.wait(1600); await s.ani(e, [{ transform: 'translate(-50%,calc(-100% - 4px))', opacity: 1 }, { transform: 'translate(-50%,calc(-100% - 16px))', opacity: 0 }], 300); s.stop(); })().catch(e => { s.stop(); root.ostojaLog?.report('plus', e); });
  }
  // The local score changes in place, using the same diamonds and final crown as its sheet.
  function score(layer, jewels) {
    if (!can(layer)) return;
    const s = scene(layer);
    (async () => {
      const entrance = 230, pause = 500;
      const e = s.add('score-change', jewels, `--score-delay:${entrance + pause}ms`);
      await s.ani(e, [{ transform: 'translateY(12px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], entrance);
      await s.wait(pause + 800);
      await s.ani(e, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-12px)', opacity: 0 }], 250);
      s.stop();
    })().catch(e => { s.stop(); root.ostojaLog?.report('score', e); });
    return s.stop;
  }

  // A few words under the large number of a roll.
  function word(layer, text) {
    if (!can(layer)) return; const s = scene(layer); s.brisk = true;
    (async () => { const e = s.add('word', `<p>${text}</p>`); await s.ani(e, [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220); await s.wait(1100); await s.ani(e, [{ opacity: 1 }, { opacity: 0 }], 260); s.stop(); })().catch(e => { s.stop(); root.ostojaLog?.report('word', e); });
  }

  // The medal leaves the plate it lay on, turns over in the middle with its name, and lands on the new plate. from, to: { x, y } or null. held: it has been shown in the middle already and only goes to its plate.
  function award(layer, { kind, title, from, to, held }) {
    if (!can(layer)) return; const s = scene(layer), mid = { x: layer.offsetWidth / 2, y: 215 }, a = from || { x: mid.x, y: -60 }, k = 24 / 112;
    (async () => {
      const e = s.add('medal', `<i class="p-aw-a-${kind}"></i><p>${title}</p>`, `left:${mid.x}px;top:${mid.y}px`), [i, p] = e.children;
      if (!held) { s.ani(p, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], 620);
      await s.ani(i, [0, .25, .5, .75, 1].map(t => ({ transform: `translate(${(a.x - mid.x) * (1 - t)}px,${(a.y - mid.y) * (1 - t) ** 1.6}px) scale(${k + (1 - k) * t}) perspective(400px) rotateY(${360 * t}deg)` })), 640, { easing: 'cubic-bezier(.3,.6,.3,1)' }); await s.wait(700); }
      s.ani(p, [{ opacity: held ? 0 : 1 }, { opacity: 0 }], 160); await s.ani(i, [{ transform: 'none', opacity: 1 }, to ? { transform: `translate(${to.x - mid.x}px,${to.y - mid.y}px) scale(${k})`, opacity: 1 } : { transform: 'scale(.6)', opacity: 0 }], 430, { easing: 'cubic-bezier(.5,0,.5,1)' }); s.stop();
    })().catch(err => { s.stop(); root.ostojaLog?.report('award', err); });
  }

  // The two leaves of the door swing open over the game, which already stands behind them.
  function doors(layer, sign) {
    if (!can(layer)) return; const s = scene(layer);
    (async () => {
      const e = s.add('cover doors out', `<i class="leaf l"></i><i class="leaf r"></i><div class="sign">${sign}</div>`), [l, r, words] = e.children;
      s.ani(words, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-14px)' }], 240); await s.wait(120);
      s.ani(l, [{ transform: 'none' }, { transform: 'rotateY(-104deg)' }], 850, { easing: 'cubic-bezier(.45,0,.3,1)' }); await s.ani(r, [{ transform: 'none' }, { transform: 'rotateY(104deg)' }], 850, { easing: 'cubic-bezier(.45,0,.3,1)' }); s.stop();
    })().catch(err => { s.stop(); root.ostojaLog?.report('doors', err); });
  }
  // and the cards of the new holder turn their faces up
  const flip = list => [...list].forEach((e, i) => e.animate?.([{ transform: 'rotateY(180deg)', filter: 'brightness(.5)' }, { transform: 'translateY(-12px) rotateY(90deg)', filter: 'brightness(.8)' }, { transform: 'rotateY(0deg)', filter: 'none' }], { duration: 420, delay: 380 + i * 80, fill: 'backwards' }));
  root.OstojaFx = { hurry, pass, plus, score, word, harvest, award, doors, flip, stop, can };
})(globalThis);
