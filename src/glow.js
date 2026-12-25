// What the lit windows do to a village at night. The windows themselves are pictures (wies1-l, miasto0-l, porta-l ...); from those pictures and from the ground as it is painted this makes the rest, so a new house, colour or harbour needs nothing of its own:
// brighter windows with a bloom round each, walls and ground near the windows lit warm, a faint pool of light round the village, a little of it on the roads beside it.
// Lit means: the ground's own daylight colours, a little warmer, laid softly over the dark ones. So a red roof becomes red again and nothing turns into a yellow blob. All of it goes into the one picture of the lights (src/board.js), drawn once with it; the hour only sets how much of that shows (OstojaScene.lamps).
// The pools may be laid in any order and in pieces, the sum is the same: each point always shows the same colour, only more of it. So a part that is painted anew fits the rest without a seam.
(root => {
  const WARM = 'rgb(255,214,160)', BLOOM = '#ff9d2e', POOL = [.47, .30, .42], ROAD = { all: .13, near: .38, far: .40, wide: [.12, .075, .035] };      // POOL: how wide and deep in fields, how strong in the middle. ROAD: every road / beside a village at most, and how many fields from it that ends; the strokes one over the other that make its soft edge
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  // The windows of a picture, washed out: tight = just round them, wide = what they light up. Small, and made once for each picture; across: how many fields wide it stands on the map, so the light reaches as far from a harbour's windows as from a village's. Many faint copies beside each other instead of a blur, which weak phones pay for dearly
  const kept = new WeakMap(), FIELD = 230;
  function halo(pic, across) {
    let o = kept.get(pic); if (o) return o; const w = Math.max(8, Math.round(FIELD * across)), h = Math.max(1, Math.round(w * pic.height / pic.width));
    const soft = (r, times, dye) => { const c = sheet(w, h), q = c.getContext('2d'), N = 24; q.globalCompositeOperation = 'lighter'; q.globalAlpha = 1 / N; for (let i = 0; i < N; i++) { const l = r * 1.5 * Math.sqrt((i + .5) / N), t = i * 2.4; q.drawImage(pic, Math.cos(t) * l, Math.sin(t) * l, w, h); } const d = sheet(w, h), t = d.getContext('2d'); for (let i = 0; i < times; i++) t.drawImage(c, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = dye; t.fillRect(0, 0, w, h); c.width = c.height = 0; return d; };
    kept.set(pic, o = { tight: soft(1.6, 2, BLOOM), wide: soft(6, 6, '#000') }); return o;
  }
  // l: the lights' canvas, land: the finished ground, H canvas pixels of l for one of land; W a field in pixels of land; seat(x, y) -> [px, py, z] a place in fields -> on land, and how large things are there
  // pics [{ pic, x, y, w, h, m }]: the window pictures and where they lie (m: turned and bent first), houses [[x, y]] places of villages and towns, roads [{ a, b, on }]; bare: only what the houses do, for the ground round a new one
  function* lay(l, { land, H, W, seat, pics = [], houses = [], roads = [], bare = false }) {
    const q = l.getContext('2d'), side = Math.ceil(W * H * 1.5) + 4, work = sheet(side, side), g = work.getContext('2d'), mask = sheet(side, side), k = mask.getContext('2d'); q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1;
    try {
      // the box x0 y0 x1 y1 (pixels of l) of the ground in warm daylight, as much of it as paint(g) covers in one stroke
      const lit = (x0, y0, x1, y1, paint) => { x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); const w = Math.min(side, l.width - x0, Math.ceil(x1) - x0), h = Math.min(side, l.height - y0, Math.ceil(y1) - y0); if (!(w > 0 && h > 0)) return;
        const ground = () => g.drawImage(land, x0 / H, y0 / H, w / H, h / H, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; ground(); g.globalCompositeOperation = 'multiply'; g.fillStyle = WARM; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; ground(); g.save(); g.translate(-x0, -y0); paint(g, x0, y0, w, h); g.restore(); q.globalCompositeOperation = 'destination-over'; q.drawImage(work, 0, 0, w, h, x0, y0, w, h); };
      const put = (c, pic, o) => { c.save(); c.scale(H, H); if (o.m) c.transform(...o.m); c.drawImage(pic, o.x, o.y, o.w, o.h); c.restore(); };
      for (const o of pics) { const { tight, wide } = halo(o.pic, o.w / W), at = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => { const x = o.x + i * o.w, y = o.y + j * o.h, m = o.m || [1, 0, 0, 1, 0, 0]; return [(m[0] * x + m[2] * y + m[4]) * H, (m[1] * x + m[3] * y + m[5]) * H]; }), xs = at.map(p => p[0]), ys = at.map(p => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; if (box[2] < 0 || box[3] < 0 || box[0] > l.width || box[1] > l.height) continue;
        q.globalCompositeOperation = 'lighter'; q.globalAlpha = .7; put(q, o.pic, o); q.globalAlpha = 1; put(q, tight, o); lit(...box, c => put(c, wide, o)); yield l; }
      const near = houses.map(([x, y]) => { const [px, py, z] = seat(x, y); return [px * H, py * H, W * H * z]; });
      const round = (c, x, y, u, a) => { const r = c.createRadialGradient(x, y, 0, x, y, u); for (const [at, v] of [[0, 1], [.35, .78], [.65, .32], [.85, .08], [1, 0]]) r.addColorStop(at, `rgba(0,0,0,${v * a})`); return r; };
      for (const [x, y, u] of near) lit(x - u * POOL[0], y - u * POOL[1], x + u * POOL[0], y + u * POOL[1], c => { c.translate(x, y); c.scale(u * POOL[0], u * POOL[1]); c.fillStyle = round(c, 0, 0, 1, POOL[2]); c.fillRect(-1, -1, 2, 2); }); yield l;
      let done = 0; for (const r of roads) {
        const line = Array.from({ length: 9 }, (_, i) => { const [x, y, z] = seat(...r.on ? r.on(i / 8) : [0, 1].map(n => r.a[n] + (r.b[n] - r.a[n]) * i / 8)); return [x * H, y * H, z * W * H]; }), u = line[4][2], xs = line.map(p => p[0]), ys = line.map(p => p[1]), rim = u * ROAD.wide[0] / 2 + 1, by = near.filter(([x, y, v]) => line.some(p => Math.hypot(p[0] - x, p[1] - y) < v * ROAD.far)); if (bare && !by.length) continue;
        lit(Math.min(...xs) - rim, Math.min(...ys) - rim, Math.max(...xs) + rim, Math.max(...ys) + rim, (c, x0, y0, w, h) => {
          k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, side, side); k.lineCap = 'butt'; k.lineJoin = 'round'; const path = () => { k.beginPath(); for (const p of line) k.lineTo(p[0] - x0, p[1] - y0); }, n = ROAD.wide.length;
          for (const v of ROAD.wide) { const wide = v * u; if (!bare) { path(); k.lineWidth = wide; k.strokeStyle = `rgba(0,0,0,${ROAD.all / n})`; k.stroke(); } for (const [x, y, v] of by) { path(); k.lineWidth = wide; k.strokeStyle = round(k, x - x0, y - y0, v * ROAD.far, ROAD.near / n); k.stroke(); } }
          c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(mask, 0, 0, w, h, 0, 0, w, h); });
        if (++done % 12 === 0) yield l;
      }
    } finally { q.restore(); work.width = work.height = mask.width = mask.height = 0; }
  }
  root.OstojaGlow = { lay, halo };
})(globalThis);
