// The sea is one painted, still picture. The island stands in it: dark reflections under the cliffs, a little shallow water, a thin waterline, and the bays and reflections of the far shore, so there is no straight cut under the hills.
(root => {
  // What lies in the water around the land, as two pictures of w x h: the dark reflections under the cliffs, and the light bottom with the thin waterline (only as long as the sun reaches it: see glint). u: the size of the island, 1 = the big scene's.
  const near = (...a) => OstojaBoard.run(nearing(...a));
  function* nearing({ coast, mirror, shoal }, u, w, h, rows = 0) {      // in steps (see src/board.js)
    const strips = OstojaBoard.strips, make = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, dyed = (c, col) => { const q = c.getContext('2d'); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, w, h); return c; };
    const bright = make(), n = bright.getContext('2d'), shallow = make(), s = shallow.getContext('2d'); for (const y of [8 * u, 15 * u]) yield* strips(shallow, rows, () => { s.filter = `blur(${11 * u}px)`; s.drawImage(coast, 0, y); s.filter = 'none'; }); dyed(shallow, '#5f9c9a'); yield shallow; n.globalAlpha = .24; n.drawImage(shallow, 0, 0); n.globalAlpha = 1; if (shoal) n.drawImage(shoal, 0, 0); yield bright;
    const dark = make(), d = dark.getContext('2d'); yield* strips(dark, rows, () => { d.filter = `blur(${2.2 * u}px)`; d.drawImage(mirror, 0, 0); d.filter = 'none'; }); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(14,48,56,.62)'; d.fillRect(0, 0, w, h); yield dark;
    const edge = make(), e = edge.getContext('2d'); yield* strips(edge, rows, () => { e.filter = `blur(${.8 * u}px)`; e.drawImage(coast, 0, 1.5 * u); e.filter = 'none'; }); e.globalCompositeOperation = 'destination-out'; e.drawImage(coast, 0, -1); dyed(edge, '#cfe2dd'); yield edge; const R = OstojaBoard.rng(9); e.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { e.globalAlpha = R(); e.beginPath(); e.ellipse(R() * w, R() * h, (6 + R() * 26) * u, (3 + R() * 9) * u, 0, 0, 7); e.fill(); if (i % 150 === 149) yield edge; } n.globalAlpha = .20; n.drawImage(edge, 0, 0); yield bright; shallow.width = shallow.height = edge.width = edge.height = 0;
    return { dark, bright };
  }
  const glint = L => (1 - .62 * L.glow) * (1 - .88 * L.night);      // how strong the light bottom still is: weak at night, or the shore would look outlined
  function create(cv, horizon, picture, far) {
    const w = cv.width, h = cv.height, g = cv.getContext('2d'), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    let layers = [], drawn = '';      // what lies in the water around the land
    return { shore(isle) {
      const { dark, bright } = near(isle, w / 1200, w, h); layers = [[dark, .62, 0], [bright, 1, 1]]; drawn = '';
    }, draw(L, sky) {
      const now = [L.glow * .4, L.night * .4, sky.sunPath * L.glow * .4, sky.moonPath * .4, sky.sun.x, sky.moon.x].map(v => v.toFixed(3)).join(); if (now === drawn) return; drawn = now;      // nothing to repaint while the light stands still, or changes by less than one shade of a colour
      const deep = h - horizon; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.drawImage(picture, 0, horizon, w, deep); if (far) g.drawImage(far, -14, horizon, w + 28, far.height * (w + 28) / far.width); for (const [c, a, lit] of layers) { g.globalAlpha = a * (lit ? glint(L) : 1); g.drawImage(c, 0, 0); } g.globalAlpha = 1;      // the bottom only shows as long as the sun reaches it, or the shore would glow in the dark
      g.globalCompositeOperation = 'overlay'; for (const [p, k, c] of [[sky.sun, sky.sunPath * L.glow, '255,190,120'], [sky.moon, sky.moonPath * .8, '200,220,255']]) if (k > .004) { g.save(); g.translate(p.x * w, horizon); g.scale(1, 4.5); const q = g.createRadialGradient(0, 0, 0, 0, 0, 105); q.addColorStop(0, `rgba(${c},${.75 * k})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-110, 0, 220, deep / 4.5); g.restore(); }
      g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${mix(mix([255, 255, 255], [232, 188, 200], L.glow), [74, 92, 142], L.night).map(Math.round)})`; g.fillRect(0, horizon, w, deep);
      g.globalCompositeOperation = 'source-over'; const s = g.createLinearGradient(0, horizon, 0, horizon + deep * .55), c = L.low.map(Math.round); s.addColorStop(0, `rgba(${c},0)`); s.addColorStop(.07, `rgba(${c},${.16 - .05 * L.glow})`); s.addColorStop(.14, `rgba(${c},${.12 - .05 * L.glow})`); s.addColorStop(.45, `rgba(${c},.06)`); s.addColorStop(1, `rgba(${c},0)`); g.fillStyle = s; g.fillRect(0, horizon, w, deep);
    } };
  }
  root.OstojaSea = { create, near, nearing, glint };
})(globalThis);
