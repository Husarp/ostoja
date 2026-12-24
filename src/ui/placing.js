// How a piece arrives on the board (review "Placing pieces", 2026-12-24): village and harbour are dropped in, a town gets its walls first and its tower last, a road is rolled out.
// The land never moves: until a piece has arrived the board under it stays the picture it was, and only the piece, its shadow, the trodden ground, the crumbs and the push of air are drawn, on a small canvas above it. Then the piece is painted into the board and the small canvas goes.
// The first part is the movement: a function (p, t) paints the moment t (milliseconds) and nothing else, .ms = how long it takes at full speed. The second part, board(), knows the board of src/ui/view.js.
(root => {
  const clamp = v => Math.min(1, Math.max(0, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), soft = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, fall = v => v * v, mix = (a, b, k) => a + (b - a) * k;
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const give = (a, k) => a <= 0 ? 0 : k * Math.sin(a / 30) * Math.exp(-a / 62);      // what weight does after it lands: down once, a breath back, still

  // p: g canvas · F width of a field in canvas pixels at this spot · seed · house, old { x, y foot, w, h, pic, shade, part {}, base } · patch(k) the trodden ground · road { at(u) -> [x, y] from the owner's end (0) to the far one (1), side(u) -> across it, show(paint(mask canvas)), all(a) } · port { things, walls, tower, foot, rest(a) all but walls and tower, all(a) }
  function put(g, o, { dy = 0, sx = 1, sy = 1, a = 1, pic = o.pic } = {}) { if (a <= 0) return; g.save(); g.globalAlpha *= a; g.translate(o.x, o.y + dy); g.scale(sx, sy); g.drawImage(pic, -o.w / 2, -o.h, o.w, o.h); g.restore(); }      // a thing on its feet
  // The light comes from the front left, so a shadow falls to the right and away from us; the higher the thing, the further off, the larger and the weaker its shadow.
  function shadow(g, p, o, high, a = 1) { if (a <= 0) return; const u = high / p.F, s = 1 + u * .22; g.save(); g.globalAlpha *= a * .72 / (1 + u * 1.1); g.translate(o.x + high * .20, o.y - .03 * p.F - high * .06); g.transform(s, 0, -.42 * s, .36 * s, 0, 0); g.drawImage(o.shade, -o.w * .625, -o.h * 1.125, o.w * 1.25, o.h * 1.25); g.restore(); }
  function contact(g, p, o, a, wide = 1) { if (a <= 0) return; g.save(); g.translate(o.x + .01 * p.F, o.y - o.w * .10); g.scale(o.w * .56 * wide, o.w * .20 * wide); const s = g.createRadialGradient(0, 0, .3, 0, 0, 1); s.addColorStop(0, `rgba(40,34,12,${.62 * a})`); s.addColorStop(1, 'rgba(40,34,12,0)'); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore(); }
  function ring(g, o, t, a, ms) {      // the push of air over the ground, low and gone at once
    const s = seg(t, 0, ms); if (s <= 0 || s >= 1) return; const r = o.w * (.46 + .30 * out(s)); g.save(); g.translate(o.x, o.y - o.w * .11); g.scale(r, r * .40); const c = g.createRadialGradient(0, 0, .55, 0, 0, 1), k = a * (1 - s) ** 1.4; c.addColorStop(0, 'rgba(214,196,146,0)'); c.addColorStop(.55, `rgba(214,196,146,${k})`); c.addColorStop(1, 'rgba(214,196,146,0)'); g.fillStyle = c; g.fillRect(-1, -1, 2, 2); g.restore();
  }
  const EARTH = ['#5a4122', '#6f532d', '#866a3c', '#5f6b2a'], STONE = ['#8f8878', '#a9a190', '#6d665a'];
  const clod = (g, x, y, u, turn, col) => { const five = (k, dx, dy, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 5; i++) { const a = turn + i * 1.257, q = u * k * (i % 2 ? .72 : 1.05); g.lineTo(x + dx * u + Math.cos(a) * q, y + dy * u + Math.sin(a) * q * .74); } g.closePath(); g.fill(); }; five(1.15, .12, .22, '#2c210f'); five(1, 0, 0, col); five(.5, -.18, -.2, 'rgba(255,238,196,.32)'); };
  function bits(g, p, x, y, t, { n, wide, up, ms = 330, size = .009, colours = EARTH, front = false, salt = 0 }) {      // a few crumbs that are thrown up around a spot and stay behind for a moment
    const s = t / ms; if (s <= 0 || s >= 1) return; const R = rng(p.seed + salt); g.save();
    for (let i = 0; i < n; i++) { const a = front ? R() * Math.PI : R() * Math.PI * 2, d = .8 + R() * .3, far = .25 + R() * .5, high = up * (.4 + R() * .9) * p.F, u = size * (.5 + R() * .8) * p.F, turn = R() * 3, col = colours[Math.floor(R() * colours.length)], q = d + far * out(s), px = x + Math.cos(a) * wide * p.F * q, py = y + Math.sin(a) * wide * p.F * .4 * q - high * 4 * s * (1 - s);
      g.globalAlpha = (1 - seg(s, .7, 1)) * p.last; clod(g, px, py, u, turn, col); } g.restore();
  }
  const outline = (g, o, line) => line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](o.x + (x / 10 - .5) * o.w, o.y + (y / 10 - 1) * o.h)), trace = (g, line) => { line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
  function rising(g, o, d, more = {}) {      // d pixels of it are still in the ground: everything below its own foot line stays hidden
    g.save(); g.beginPath(); outline(g, o, o.base); g.lineTo(o.x + o.w, o.y - o.h * .5); g.lineTo(o.x + o.w, o.y - o.h * 3); g.lineTo(o.x - o.w, o.y - o.h * 3); g.lineTo(o.x - o.w, o.y - o.h * .5); g.closePath(); g.clip(); put(g, o, { dy: d, ...more }); g.restore();
  }
  const make = (ms, f) => Object.assign((p, t) => { p.last = seg(ms - t, 0, 90); f(p, t); }, { ms });

  const village = make(720, (p, t) => {
    const hit = 330, { g, F, house: o } = p, a = t - hit, u = seg(t, 70, hit), high = .85 * F * (1 - fall(u)), q = give(a, .085); p.patch(seg(t, hit - 30, hit + 90));
    shadow(g, p, o, high, seg(t, 0, 110) * (1 - soft(seg(a, 60, 330)))); contact(g, p, o, u ** 4 * (1 - soft(seg(a, 40, 330)))); ring(g, o, a, .34, 300);
    if (t > 40) put(g, o, { dy: -high, sx: 1 + q * .5 - (a < 0 ? .015 * u : 0), sy: 1 - q + (a < 0 ? .03 * u : 0), a: seg(t, 40, 130) }); bits(g, p, o.x, o.y - o.w * .10, a, { n: 12, wide: o.w / F * .46, up: .075, front: true });
  });
  const town = make(900, (p, t) => {      // the wall runs round from both sides and meets at the gate, the houses rise inside, the tower comes last
    const { g, house: o } = p, N = 26, inside = out(seg(t, 230, 500)), high = seg(t, 540, 780); p.patch(seg(t, 160, 420)); contact(g, p, o, seg(t, 40, 200) * (1 - soft(seg(t, 700, 880))) * .8); if (t > 850) return put(g, o);
    if (high > 0) { g.save(); g.beginPath(); g.rect(o.x - o.w, o.y - o.h * 2, o.w * 2, o.h * (1 + o.part.towerFoot)); g.clip(); put(g, o, { pic: o.part.tower, dy: (1 - out(high)) * o.h * o.part.towerFoot * 1.02 + give(t - 740, .02) * o.h }); g.restore(); }
    const down = seg(t, 130, 330); if (down < 1) rising(g, p.old, soft(down) * p.old.h * 1.05); if (inside > 0) rising(g, o, (1 - inside) * o.h * .55, { pic: o.part.inner });
    const stones = []; g.save(); g.beginPath(); outline(g, o, o.base); g.lineTo(o.x + o.w, o.y - o.h); g.lineTo(o.x - o.w, o.y - o.h); g.closePath(); g.clip();
    if (t > 485) put(g, o, { pic: o.part.front }); else for (let i = 0; i < N; i++) { const x = (i + .5) / N, from = Math.abs(x - .5) * 2, s = out(seg(t, 60 + (1 - from) * 250, 230 + (1 - from) * 250)); if (s <= 0) continue; const pic = o.part.front, sw = pic.width / N, dw = o.w / N; g.drawImage(pic, i * sw, 0, sw, pic.height, o.x - o.w / 2 + i * dw, o.y - o.h + (1 - s) * o.h * .42, dw + .6, o.h); if (s > .02 && s < .98 && i % 3 === 0) stones.push(() => bits(g, p, o.x + (x - .5) * o.w, o.y - o.h * .06 * (1 + from * 3), (s * 200) | 0, { n: 3, wide: .03, up: .05, colours: STONE, ms: 210, salt: i })); }
    g.restore(); stones.forEach(f => f());
  });

  // a road from its owner's end to the next crossing, rolled out like a carpet; the roll gets thinner on its way
  const strip = (p, m, u0, u1, half) => { const n = Math.max(2, Math.ceil((u1 - u0) * 14)), l = [], r = []; for (let i = 0; i <= n; i++) { const u = mix(u0, u1, i / n), [x, y] = p.road.at(u), [a, b] = p.road.side(u), w = half * p.F; l.push([x + a * w, y + b * w]); r.push([x - a * w, y - b * w]); } m.beginPath(); trace(m, [...l, ...r.reverse()]); m.fill(); };
  const upTo = (p, m, f, half, tip) => { if (f <= 0) return; const e = Math.max(0, f - tip); if (e > 0) strip(p, m, -.02, e, half); const n = 8; for (let i = 0; i <= n; i++) { const [x, y] = p.road.at(mix(e, f, i / n)), w = half * Math.sqrt(1 - (i / n) ** 2 * .8) * p.F; m.beginPath(); m.ellipse(x, y, w, w * .66, 0, 0, 7); m.fill(); } };
  const road = make(700, (p, t) => {
    const { g, F } = p, s = seg(t, 40, 560), f = (soft(s) * .6 + s * .4) * 1.04, lie = seg(t, 540, 640); p.road.show(m => upTo(p, m, f, .085, .02));
    if (lie < 1 && t > 20) { const u = Math.min(1, f), [x, y] = p.road.at(u), [a, b] = p.road.side(u), r = mix(.042, .014, f) * F * (1 - lie) * out(seg(t, 0, 90)), w = .037 * F, k = b < 0 ? -1 : 1, x0 = x - a * w * k, y0 = y - b * w * k - r, x1 = x + a * w * k, y1 = y + b * w * k - r, len = Math.hypot(x1 - x0, y1 - y0), turn = Math.atan2(y1 - y0, x1 - x0), flat = mix(.34, .92, Math.min(1, Math.abs(y1 - y0) / len)); g.save();
      g.fillStyle = 'rgba(34,28,10,.34)'; g.beginPath(); g.ellipse(x + r * .9, y + r * .15, len / 2 + r * .8, r * .95, turn, 0, 7); g.fill();
      const end = (ex, ey) => { for (const [q, c] of [[1, p.ink[1]], [.86, p.ink[0]], [.62, p.ink[1]], [.52, '#c9a673'], [.30, p.ink[1]], [.20, '#c9a673']]) { g.fillStyle = c; g.beginPath(); g.ellipse(ex, ey, r * q * flat, r * q, turn, 0, 7); g.fill(); } }, body = (d, wide, c) => { const nx = Math.sin(turn) * d * r, ny = -Math.cos(turn) * d * r; g.strokeStyle = c; g.lineWidth = wide * r; g.beginPath(); g.moveTo(x0 + nx, y0 + ny); g.lineTo(x1 + nx, y1 + ny); g.stroke(); };
      g.lineCap = 'butt'; end(x0, y0); body(0, 2, '#7d5d34'); body(.10, 1.72, '#a27c4a'); body(.28, 1.2, '#bf9a65'); body(.48, .62, '#d8b885'); for (const q of [.10, .90]) { g.strokeStyle = p.ink[0]; g.lineWidth = len * .13; const mx = mix(x0, x1, q), my = mix(y0, y1, q); g.beginPath(); g.moveTo(mx + Math.sin(turn) * r * .95, my - Math.cos(turn) * r * .95); g.lineTo(mx - Math.sin(turn) * r * .95, my + Math.cos(turn) * r * .95); g.globalAlpha = .85; g.stroke(); g.globalAlpha = 1; } end(x1, y1); g.restore(); }
    p.road.all(seg(t, 600, 700));
  });

  // a harbour that gets its houses, one after the other
  const port = make(760, (p, t) => { const { g, F } = p; p.port.things.forEach((o, i) => { const hit = 290 + i * 170, a = t - hit, u = seg(t, hit - 230, hit), high = .55 * F * (1 - fall(u)), q = give(a, .07); shadow(g, p, o, high, seg(u, 0, .4) * (1 - soft(seg(a, 40, 240)))); contact(g, p, o, u ** 4 * (1 - soft(seg(a, 40, 260))) * .8, .9); ring(g, o, a, .3, 230); if (u > 0) put(g, o, { dy: -high, sx: 1 + q * .5, sy: 1 - q, a: seg(u, 0, .35) }); }); p.port.all(seg(t, 700, 760)); });
  // the same harbour when its village becomes a town: its houses stay, and as with every town the walls come first and the tower last
  const walls = make(860, (p, t) => {
    const { g, port: o } = p, up = out(seg(t, 40, 420)), high = seg(t, 400, 660); o.rest(seg(t, 40, 380));
    if (up > 0) { g.save(); g.beginPath(); o.walls.forEach(l => trace(g, l)); g.clip(); const ys = o.walls.flat().map(q => q[1]), low = Math.max(...ys), top = mix(low, Math.min(...ys), up); g.beginPath(); g.rect(-1e5, top, 2e5, low + 2 - top); g.clip(); o.all(1); g.restore(); }
    if (high > 0) { const q = o.tower; g.save(); g.beginPath(); trace(g, [...o.foot, [o.foot.at(-1)[0], q.y - q.h * 2], [o.foot[0][0], q.y - q.h * 2]]); g.clip(); put(g, q, { dy: (1 - out(high)) * q.h * 1.02 + give(t - 620, .02) * q.h }); g.restore(); }
    for (const [i, l] of o.walls.entries()) { const xs = l.map(q => q[0]), foot = x => Math.max(...l.map(([x0, y0], n) => { const [x1, y1] = l[(n + 1) % l.length]; return (x0 - x) * (x1 - x) > 0 || x0 === x1 ? -1e9 : mix(y0, y1, (x - x0) / (x1 - x0)); })); for (const k of [0, 1, 2]) { const x = mix(Math.min(...xs), Math.max(...xs), (k + .5) / 3); bits(g, p, x, foot(x) - .02 * p.F, t - 90 - k * 90, { n: 4, wide: .04, up: .05, colours: STONE, ms: 210, salt: i * 3 + k }); } } o.all(seg(t, 760, 860));
  });

  // ---- the pictures, cut into parts; outlines in tenths of the picture's width and height
  const ROUND = [[-.2, 7.7], [.3, 8.6], [1.2, 9.25], [2.5, 9.75], [4, 10.05], [6, 10.05], [7.5, 9.75], [8.8, 9.25], [9.7, 8.6], [10.2, 7.7]];
  const CUT = {
    wies1: { base: [[-.2, 9], [.5, 9.45], [3.6, 10.1], [7.7, 9.9], [9.7, 9.5], [10.2, 9]] }, wies2: { base: [[-.2, 9.1], [.7, 9.5], [3.2, 9.95], [5.8, 9.1], [6.1, 9.8], [8.1, 10.1], [9.7, 9.3], [10.2, 9]] },
    miasto0: { base: ROUND, towerFoot: .55, tower: [[5.2, 2.4], [6.0, -.2], [7.4, -.2], [7.3, 2.4], [7.05, 2.7], [7.05, 5.0], [6.7, 5.1], [6.3, 5.5], [6.12, 5.0], [5.6, 4.5], [5.45, 2.7]], front: [[-.2, 5.9], [.2, 6.1], [1.2, 6.85], [1.9, 7.0], [2.6, 7.35], [3.6, 7.4], [3.65, 6.7], [6.45, 6.7], [6.5, 7.35], [7.4, 7.25], [8.2, 6.85], [8.9, 6.4], [9.4, 6.1], [10.2, 5.7], [10.2, 10.3], [-.2, 10.3]] },
    miasto3: { base: ROUND, towerFoot: .54, tower: [[3.7, 1.0], [5.3, -.2], [6.7, -.2], [6.7, 1.6], [6.45, 2], [6.4, 4.7], [5.8, 5.3], [5.2, 5.4], [5.0, 4.8], [4.7, 4.4], [4.1, 4.5], [4.0, 3.8], [4.0, 2.0]], front: [[-.2, 6.8], [.4, 6.8], [1.0, 7.3], [1.8, 7.2], [2.7, 7.6], [3.85, 7.7], [3.85, 6.9], [6.35, 6.85], [6.35, 7.55], [7.2, 7.45], [8.2, 7.2], [9.3, 6.8], [10.2, 6.5], [10.2, 10.3], [-.2, 10.3]] },
  };
  // a harbour's houses; and, when it is a town's, its walls, its tower and the line behind which the tower comes up
  const DOCK = {
    porta: { houses: [[[1.85, 2.75], [2.25, 2.13], [3.95, 1.53], [3.96, 1.15], [4.3, 1.15], [4.32, 1.4], [4.78, 2.52], [4.68, 2.7], [4.66, 4.35], [2.95, 4.85], [2, 4.4], [2, 2.85]], [[6.3, 4.25], [6.91, 3.19], [7.7, 3.66], [7.7, 3.3], [8.05, 3.3], [8.06, 3.95], [8.77, 4.56], [8.68, 4.65], [8.65, 5.7], [7.9, 6.05], [7.75, 6], [7.75, 5.65], [7.5, 5.28], [7.23, 5.65], [6.43, 5.35], [6.43, 4.35]]],
      walls: [[[4.35, 2.8], [4.7, 2.75], [5.4, 2.75], [5.45, 3.1], [5.8, 3.25], [6.12, 3.15], [6.12, 3], [6.45, 3.05], [8.05, 3.75], [8, 4.35], [7.8, 4.2], [7.65, 4.3], [7.65, 4.6], [6.9, 4.12], [6.4, 4.65], [6.1, 4.5], [5.6, 4.25], [4.65, 4], [4.67, 3.4]]], tower: [[5.23, 1.2], [5.88, -.05], [6.6, 1.2], [6.62, 1.7], [6.43, 2.2], [6.48, 3.05], [6.12, 3.03], [6.12, 3.15], [5.8, 3.25], [5.4, 3.1], [5.38, 2.2], [5.22, 1.7]], foot: [[5, 3.1], [5.4, 3.1], [5.8, 3.25], [6.12, 3.15], [6.12, 3.03], [6.8, 3.05]] },
    portb: { houses: [[[4.55, 2.45], [4.82, 1.03], [6.25, 1.25], [6.25, .9], [6.53, .9], [6.53, 1.38], [6.8, 1.45], [6.95, 1.9], [6.75, 2.05], [6.75, 3.4], [6.6, 4], [6.6, 4.53], [4.65, 4.35], [4.67, 2.55]], [[6.3, 6.25], [6.37, 5.1], [7.07, 4.34], [7.75, 5.05], [7.78, 6.35], [7.73, 6.4], [7.73, 7.3], [7, 7.55], [6.45, 7.55], [6.45, 6.4]]],
      walls: [[[6.65, 2.7], [6.9, 2.65], [7.4, 2.85], [7.6, 3.05], [8.2, 3.3], [8.18, 3.85], [8, 4.1], [7.93, 4.8], [7.65, 4.3], [7.7, 4.1], [7.4, 4.1], [7.1, 4.45], [6.9, 4.4], [6.6, 3.6], [6.8, 3.05]], [[5.05, 2.35], [5.3, 2.2], [6.25, 2.2], [6.7, 2.55], [6.68, 2.8], [6.25, 2.55], [6.2, 2.7], [5.05, 2.6]]], tower: [[7.42, 1.3], [8.04, -.05], [8.72, 1.3], [8.72, 1.95], [8.53, 2.3], [8.53, 3.1], [8.66, 3.6], [8.55, 3.8], [8.2, 3.85], [8.2, 3.3], [7.6, 3.05], [7.6, 2.3], [7.43, 1.95]], foot: [[7.2, 3.05], [7.6, 3.05], [8.2, 3.3], [8.2, 3.85], [8.55, 3.83], [8.9, 3.65]] },
    portc: { houses: [[[1.95, 5.6], [2.2, 5.43], [2.7, 5.12], [2.7, 4.5], [3, 4.5], [3, 4.8], [3.85, 4.25], [4.4, 5.6], [4.35, 5.75], [4.37, 6.8], [3.05, 7.55], [2.1, 7], [2.1, 5.75]], [[5.8, 3.4], [6.15, 3.1], [6.55, 2.82], [6.62, 2.66], [6.8, 2.5], [7.6, 1.9], [7.77, 1.6], [8, 1.6], [8.02, 1.85], [8.2, 2], [8.5, 2.8], [8.4, 3], [8.4, 4.4], [7.1, 5.8], [6, 5], [6, 3.5]]],
      walls: [[[6.72, 3.6], [7.2, 3.3], [7.75, 3.1], [8.16, 3.05], [8.5, 3.3], [8.5, 4.5], [8.28, 4.85], [7.8, 5.25], [7.78, 4.8], [7.9, 4.7], [7.5, 4], [7.45, 4.35], [7.2, 4.1], [7.15, 3.9], [6.75, 4.05]]], tower: [[8.03, 1.8], [8.4, 1.2], [8.7, .55], [8.7, -.05], [8.96, -.05], [8.96, .5], [9.3, 1.2], [9.68, 1.8], [9.68, 2.5], [9.53, 2.9], [9.56, 3.7], [9.7, 4.35], [9.7, 4.85], [9.2, 5.08], [8.6, 5], [8.28, 4.8], [8.5, 4.5], [8.5, 3.3], [8.18, 3.3], [8.16, 2.8], [8.03, 2.45]], foot: [[7.9, 3.3], [8.5, 3.35], [8.48, 4.5], [8.28, 4.85], [8.6, 5.05], [9.2, 5.1], [9.9, 4.7]] },
  };
  const INK = ['#d3261b', '#1c62dc', '#f7bd12', '#fbf8ee', '#9540e0', '#2b2d38'], DEEP = ['#5c0d08', '#0a2560', '#6e4a02', '#8d8570', '#3c1263', '#07080c'];
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }, zero = (...list) => { for (const c of list) if (c) c.width = c.height = 0; };
  const cut = (pic, shapes, how) => { const c = canvas(pic.width, pic.height), g = c.getContext('2d'); g.drawImage(pic, 0, 0); g.globalCompositeOperation = how; g.beginPath(); for (const s of shapes) trace(g, s.map(([x, y]) => [x / 10 * c.width, y / 10 * c.height])); g.fill(); return c; };      // keep only these outlines, or all but them
  const shade = (pic, w, h) => { const t = canvas(w, h), q = t.getContext('2d'), c = canvas(w * 1.25, h * 1.25), g = c.getContext('2d'); q.drawImage(pic, 0, 0, w, h); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#1c180a'; q.fillRect(0, 0, t.width, t.height); g.filter = `blur(${(w * .035).toFixed(1)}px)`; g.drawImage(t, w * .125, h * .125); g.filter = 'none'; zero(t); return c; };
  const sets = new WeakMap(), parts = (name, pic) => { if (!sets.has(pic)) { const o = CUT[name]; sets.set(pic, { towerFoot: o.towerFoot, tower: cut(pic, [o.tower], 'destination-in'), front: cut(pic, [o.front], 'destination-in'), inner: cut(cut(pic, [o.tower], 'destination-out'), [o.front], 'destination-out') }); } return sets.get(pic); };

  // ---- on the board. env: world, the layer that holds the picture of the island · draw(spec, view, pics) as OstojaBoard.draw · if there: drawing(...), the same in steps, and prepare(steps), which takes them in short turns so that nothing on the screen stands still (null: stop) · now() -> { spec, F, L, W, s0, S, land, lights, tiles, art, pics } of src/ui/view.js (S: sharpness of the closest zoom or 0, pics: the pictures for it) · drop(id) a sharp piece goes · done() after the last piece
  function board(env) {
    const list = [], B = root.OstojaBoard; let loop = 0;
    const id = o => [o.q, o.r, o.e ?? o.c, o.kind ?? 'droga', o.team].join(), corner = o => B.corner(o, o.c), same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .05;
    // the island as its picture is now: without the pieces that are still on their way
    const undo = (spec, l) => l.reduceRight((s, { one, old }) => one.e ? { ...s, roads: s.roads.filter(o => id(o) !== id(one)) } : { ...s, houses: [...s.houses.filter(o => id(o) !== id(one)), ...old ? [old] : []] }, spec);
    const meet = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

    // Where a piece stands and the box around it, in pixels of the island's picture: outside that box nothing of the board is ever painted anew.
    function place(one, old) {
      const { spec, F, L, W } = env.now(), size = root.OSTOJA_PARTS, seat = (x, y) => [...L.to(F.ox + x * W, F.oy + y * W), L.small(F.oy + y * W) ** .8], round = (pts, l, t, r, b) => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs) - l * W, y = Math.min(...ys) - t * W; return { x, y, w: Math.max(...xs) + r * W - x, h: Math.max(...ys) + b * W - y }; };
      const house = o => { const [x, y] = B.stand(spec.cells, o), [px, py, z] = seat(x, y + (o.kind === 'miasto' ? .13 : .075)), [pw, ph] = size[`${o.kind}${o.v}-${o.team}`]; return { x: px, y: py, z, w: pw / 320 * W * z, h: ph / 320 * W * z }; };
      if (one.e) {
        const [r] = root.OstojaRoadLine({ spec, houses: [], roads: [one].map(r => { const [a, b] = B.ENDS[r.e].map(i => B.corner(r, i)); return { ...r, a, b }; }) }), team = p => spec.houses.some(h => h.team === one.team && same(corner(h), p)), runs = p => spec.roads.some(o => o.team === one.team && id(o) !== id(one) && B.ENDS[o.e].some(i => same(B.corner(o, i), p))), from = p => team(p) ? 2 : runs(p) ? 1 : 0, back = from(r.b) > from(r.a), line = Array.from({ length: 25 }, (_, i) => seat(...r.on(back ? 1 - i / 24 : i / 24)));
        const peaks = [r.a, r.b].filter(p => spec.cells.some(c => c.t === 'gory' && same(B.corner(c, 0), p))).flatMap(([x, y]) => [[-.42, -.3], [.42, -.3], [-.42, .2], [.42, .2]].map(([a, b]) => seat(x + a, y + b)));      // src/roads.js ends a peak behind a road at the edge of its field
        const box = round(line, .17, .20, .17, .13); if (!peaks.length) return { kind: 'road', line, box }; const b = round(peaks, .02, .02, .02, .02), x = Math.min(b.x, box.x), y = Math.min(b.y, box.y); return { kind: 'road', line, box: { x, y, w: Math.max(b.x + b.w, box.x + box.w) - x, h: Math.max(b.y + b.h, box.y + box.h) - y } };
      }
      if (!CUT[`${one.kind}${one.v}`] || one.kind === 'miasto' && !old) return null;
      const quay = spec.ports.find(p => B.ENDS[p.e].some(c => same(B.corner(p, c), corner(one))));
      if (quay) {
        const big = !!old, d = B.dock(quay, one.team, big), [pw, ph] = size[d.name], ay = big ? 1 - size[`${d.base.slice(0, 5)}-n`][1] * (1 - d.ay) / ph : d.ay, v = Math.min(1.7, Math.max(1, (1 / L.steep(F.oy + d.y * W)) ** .8)), at = ([u, q]) => L.to(F.ox + (d.x + (d.flip ? -1 : 1) * (u / 10 - d.ax) * pw / 320 * d.s) * W, F.oy + (d.y + (q / 10 - ay) * ph / 320 * d.s * v) * W), o = DOCK[d.base.slice(0, 5)], z = L.small(F.oy + d.y * W) ** .8;
        return { kind: big ? 'walls' : 'port', z, shapes: big ? { walls: o.walls.map(l => l.map(at)), tower: o.tower.map(at), foot: o.foot.map(at) } : { houses: o.houses.map(l => l.map(at)) }, box: round([...[[0, 0], [5, 0], [10, 0], [0, 10], [5, 10], [10, 10]].map(at), ...[[-.3, -.32], [.3, .2]].map(([x, y]) => { const c = B.stand(spec.cells, one); return seat(c[0] + x, c[1] + y); })], .03, .03, .03, .03) };      // the second part: what grew beside a road at that corner makes room for its owner's house
      }
      const h = house(one), was = old && house(old), near = old ? .36 : .24;
      return { kind: old ? 'town' : 'village', house: h, was, box: round([[h.x - h.w / 2, h.y - h.h], [h.x + h.w / 2, h.y], [h.x - near * W * h.z, h.y - .4 * W * h.z], [h.x + near * W * h.z, h.y], ...was ? [[was.x - was.w / 2, was.y - was.h], [was.x + was.w / 2, was.y]] : []], .02, .03, .02, .06) };
    }

    const snap = (b, s, more = [0, 0, 0, 0]) => { const x = Math.floor((b.x - more[0]) * s / 2) * 2, y = Math.floor((b.y - more[1]) * s / 2) * 2; return { s, x: x / s, y: y / s, w: Math.ceil((b.x + b.w + more[2] - x / s) * s / 2) * 2 / s, h: Math.ceil((b.y + b.h + more[3] - y / s) * s / 2) * 2 / s }; };      // on whole pixels, and even ones: the lights are half as large
    const small = d => { zero(d.coast, d.mirror, d.shoal); return d; }, crop = (spec, view, pics) => small(env.draw(spec, { ...view, half: true }, pics)), cropping = function* (spec, view, pics) { return env.drawing ? small(yield* env.drawing(spec, { ...view, half: true }, pics)) : crop(spec, view, pics); };
    // The half-clear pixels along the shore are in the board already; laid over it once more they would show as a line, so the pictures for the animation go without them.
    function firm(pic) { const c = canvas(pic.width, pic.height), g = c.getContext('2d'), n = canvas(pic.width, pic.height), q = n.getContext('2d'); q.fillRect(0, 0, n.width, n.height); q.globalCompositeOperation = 'destination-out'; q.drawImage(pic, 0, 0); q.globalCompositeOperation = 'source-over'; for (let i = 0; i < 6; i++) q.drawImage(n, 0, 0); g.drawImage(pic, 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(n, 0, 0); zero(n); return c; }
    function* begin(o) {      // everything a piece needs is drawn once, before its first moment; o.show is there when it is ready
      const n = env.now(), { W, spec } = n, s = n.S || n.s0, view = snap(o.box, s), F = W * (o.house?.z ?? o.z ?? o.line[12][2]), shown = undo(spec, list), after = o.after = undo(spec, list.filter(x => x !== o)), room = { village: [.45, 1, .55, .2], town: [.35, .3, .35, .2], road: [.05, .1, .05, .05], port: [.2, .5, .35, .1], walls: [.1, .1, .1, .1] }[o.kind].map(v => v * F);
      const size = root.OSTOJA_PARTS, { pics } = n, c = o.canvas = canvas(8, 8), all = snap(o.box, s, room), X = v => v * s, { one, old } = o; o.view = view; o.d = yield* cropping(after, view, pics); yield o.d.land; const solid = o.solid = firm(o.d.land); yield solid; c.width = Math.round(all.w * s); c.height = Math.round(all.h * s);
      Object.assign(c.style, { left: 0, top: 0, width: `${c.width}px`, height: `${c.height}px`, transformOrigin: '0 0', transform: `translate(${all.x}px,${all.y}px) scale(${1 / s})` }); c.className = 'v-piece'; o.all = all;
      const g = c.getContext('2d'), p = { g, F: F * s, seed: Math.round((o.house ? o.house.x : o.box.x) * 13 / W) + 7, ink: [INK[one.team], DEEP[one.team]] }, whole = (d, a) => { if (a <= 0) return; g.save(); g.globalAlpha = a; g.drawImage(d, X(view.x), X(view.y)); g.restore(); };
      const standing = (h, q) => { const name = `${h.kind}${h.v}`, w = X(q.w), high = X(q.h), pic = pics[`${name}-${h.team}`]; return { x: X(q.x), y: X(q.y), w, h: high, pic, base: CUT[name]?.base }; };
      const trodden = (h, town, a) => { if (a <= 0) return; const u = p.F, r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(.55, 'rgba(120,112,70,.85)'); r.addColorStop(1, 'rgba(120,112,70,0)'); g.save(); g.globalAlpha = Math.min(1, a); g.translate(h.x, h.y - (town ? .1 : .05) * u); g.scale(u * (town ? .29 : .19), u * (town ? .14 : .085)); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); };
      if (o.house) { p.house = standing(one, o.house); if (one.kind === 'miasto') p.house.part = parts(`miasto${one.v}`, p.house.pic); else p.house.shade = shade(p.house.pic, p.house.w, p.house.h); p.patch = a => trodden(p.house, one.kind === 'miasto', a); yield p.house.shade || p.house.part.inner; }
      if (o.was) {      // the same ground with nothing on it: it lies over the village in the picture, so the village can go
        p.old = standing(old, o.was); for (const k of [old.team, 'l']) if (!size[`wiesx-${k}`]) Object.defineProperty(size, `wiesx-${k}`, { value: [1, 1] }); const none = canvas(1, 1), low = snap({ x: o.was.x - o.was.w / 2, y: o.was.y - o.was.h, w: o.was.w, h: o.was.h }, s, [2, 2, 2, 2]), d = yield* cropping({ ...shown, houses: shown.houses.map(h => id(h) === id(old) ? { ...h, v: 'x' } : h) }, low, { ...pics, [`wiesx-${old.team}`]: none, 'wiesx-l': none }); zero(d.lights); o.bare = d.land; p.bare = () => g.drawImage(o.bare, X(low.x), X(low.y)); yield o.bare;
      }
      if (o.line) { const l = o.line.map(([x, y]) => [X(x), X(y)]), k = l.length - 1, at = u => { const i = Math.min(k - 1, Math.max(0, Math.floor(u * k))), f = u * k - i; return [l[i][0] + (l[i + 1][0] - l[i][0]) * f, l[i][1] + (l[i + 1][1] - l[i][1]) * f]; }, T = .60, side = u => { const a = at(u - .03), b = at(u + .03), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy / T); return [-dy / T / len, dx * T / len]; }, m = o.mask = canvas(solid.width, solid.height), q = m.getContext('2d');
        p.road = { at, side, all: a => whole(solid, a), show(paint) { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, m.width, m.height); q.fillStyle = '#000'; q.translate(-X(view.x), -X(view.y)); paint(q); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in'; q.drawImage(solid, 0, 0); g.drawImage(m, X(view.x), X(view.y)); } }; }
      if (o.shapes) {
        const own = shape => { const l = shape.map(([x, y]) => [X(x), X(y)]), x0 = Math.floor(Math.min(...l.map(z => z[0]))), y0 = Math.floor(Math.min(...l.map(z => z[1]))), w = Math.ceil(Math.max(...l.map(z => z[0]))) - x0, h = Math.ceil(Math.max(...l.map(z => z[1]))) - y0, k = canvas(w, h), q = k.getContext('2d'); q.beginPath(); trace(q, l.map(([x, y]) => [x - x0, y - y0])); q.clip(); q.drawImage(solid, Math.round(X(view.x)) - x0, Math.round(X(view.y)) - y0); return { x: x0 + w / 2, y: y0 + h, w, h, pic: k, shade: shade(k, w, h) }; }, px = l => l.map(([x, y]) => [X(x), X(y)]), { houses, walls, tower, foot } = o.shapes;
        p.port = { all: a => whole(solid, a), ...houses ? { things: houses.map(own).sort((a, b) => a.y - b.y) } : { walls: walls.map(px), foot: px(foot), tower: own(tower) } }; if (walls) { const c = o.rest = canvas(solid.width, solid.height), q = c.getContext('2d'); q.drawImage(solid, 0, 0); q.globalCompositeOperation = 'destination-out'; q.translate(-X(view.x), -X(view.y)); for (const l of [...walls, tower]) { q.beginPath(); trace(q, px(l)); q.fill(); } p.port.rest = a => whole(c, a); } yield o.rest || solid;
      }
      // Who stands in front: houses and numbers cut their shape out of everything drawn here, so the picture below shows them. A number behind the piece comes forward again at the end, as on the board.
      const L = n.L, fr = n.F, seat = (x, y) => [...L.to(fr.ox + x * W, fr.oy + y * W), L.small(fr.oy + y * W) ** .8], deep = o.line ? -1e9 : p.house ? p.house.y : p.port.things ? p.port.things.at(-1).y : p.port.tower.y, front = [], behind = [], add = (pic, name, x, y, number) => { const [px, py, z] = seat(x, y), [pw, ph] = size[name], k = W / 320 * z * s, b = { pic, x: X(px) - pw * k / 2, y: X(py) - ph * k, w: pw * k, h: ph * k }; if (b.x > X(all.x + all.w) || b.x + b.w < X(all.x) || b.y > X(all.y + all.h) || b.y + b.h < X(all.y)) return; if (X(py) > deep) front.push(b); else if (number) behind.push(b); };
      const held = h => spec.ports.some(q => B.ENDS[q.e].some(i => same(B.corner(q, i), corner(h)))); for (const h of shown.houses) if (!held(h) && !(old && id(h) === id(old))) { const [x, y] = B.stand(spec.cells, h); add(pics[`${h.kind}${h.v}-${h.team}`], `${h.kind}${h.v}-${h.team}`, x, y + (h.kind === 'miasto' ? .13 : .075)); }
      const mark = `nr-${spec.mark || 'plotno'}`; for (const c of spec.cells) if (c.n) { const [x, y] = B.centre(c); add(pics[mark], mark, x, y + (mark === 'nr-plyta' ? .10 : .13), true); }
      const f = OstojaPlacing[o.kind], hole = (l, a) => { if (a <= 0 || !l.length) return; g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = a; for (const b of l) g.drawImage(b.pic, b.x, b.y, b.w, b.h); g.restore(); };
      o.ms = f.ms; o.show = t => {      // one moment; the last one is the finished board itself
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.translate(-X(all.x), -X(all.y)); if (t >= f.ms) whole(solid, 1); else { p.bare?.(); f(p, t); hole(front, 1); hole(behind, seg(t, f.ms * .8, f.ms)); if (o.house) whole(solid, seg(t, f.ms - 90, f.ms)); } glow(o, t / f.ms);
      };
      o.lamps = o.line ? null : lamps(o, n); o.show(0); env.world.append(c);
    }
    // the windows: the lights of the board are one picture over everything, so the new ones come up in it, at the end; those of a village that is replaced go out first
    function lamps(o, { lights, s0 }) { const at = snap(o.box, s0), px = [at.x, at.y, at.w, at.h].map(v => Math.round(v * s0 / 2)), was = canvas(px[2], px[3]); was.getContext('2d').drawImage(lights, -px[0], -px[1]); const old = o.was && [o.was.x - o.was.w / 2, o.was.y - o.was.h, o.was.w, o.was.h].map((v, i) => v * s0 / 2 - (i < 2 ? px[i] : 0)); return { g: lights.getContext('2d'), px, was, old, k: -1, to: [o.view.x, o.view.y, o.view.w, o.view.h].map((v, i) => v * s0 / 2 - (i < 2 ? px[i] : 0)) }; }
    function glow(o, t) {
      const l = o.lamps; if (!l) return; const gone = l.old ? seg(t, .05, .3) : 0, lit = seg(t, .78, 1), [x, y, w, h] = l.px; if (l.k === gone + lit) return; l.k = gone + lit; const { g } = l, sheet = l.sheet ??= canvas(w, h), q = sheet.getContext('2d');
      q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, w, h); q.drawImage(l.was, 0, 0); if (gone) { q.globalCompositeOperation = 'destination-out'; q.globalAlpha = gone; q.fillRect(...l.old); } if (lit) { q.globalCompositeOperation = 'destination-out'; q.globalAlpha = lit; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'lighter'; q.drawImage(o.d.lights, ...l.to); }
      g.clearRect(x, y, w, h); g.drawImage(sheet, x, y);
    }
    // the piece has arrived: into the picture of the island, and into its sharp pieces if there are any
    function settle(o) {
      list.splice(list.indexOf(o), 1); const n = env.now(), { s0, land, lights, tiles } = n, at = snap(o.box, s0), same0 = o.d && Math.abs(o.view.s - s0) < 1e-9, d = same0 ? o.d : crop(undo(n.spec, list), at, n.art), [x, y, w, h] = [at.x, at.y, at.w, at.h].map(v => Math.round(v * s0)), g = land.getContext('2d'), l = lights.getContext('2d');
      g.clearRect(x, y, w, h); g.drawImage(d.land, x, y); l.clearRect(x / 2, y / 2, w / 2, h / 2); l.drawImage(d.lights, x / 2, y / 2, w / 2, h / 2); const b = o.view ?? at;
      for (const [k, c] of [...tiles]) { if (!meet(b, { x: c.at[0], y: c.at[1], w: c.width / c.S, h: c.height / c.S })) continue; if (!o.d || same0 || c.S !== b.s) { env.drop(k); continue; } const q = c.getContext('2d'), u = Math.round((b.x - c.at[0]) * b.s), v = Math.round((b.y - c.at[1]) * b.s); q.clearRect(u, v, o.d.land.width, o.d.land.height); q.drawImage(o.d.land, u, v); }
      if (d !== o.d) zero(d.land, d.lights); clean(o);
    }
    function clean(o) { o.canvas?.remove(); zero(o.canvas, o.solid, o.d?.land, o.d?.lights, o.bare, o.mask, o.rest, o.lamps?.was, o.lamps?.sheet); }
    function* guarded(o) { try { yield* begin(o); } catch (e) { setTimeout(() => { throw e; }); if (list.includes(o)) settle(o); } }
    function step(now) {
      loop = 0; let one = true; try { for (const o of [...list]) try {
        if (!o.show) { if (one && !list.some(x => x.job && !x.show) && !list.slice(0, list.indexOf(o)).some(x => meet(x.box, o.box))) { one = false; o.job = true; if (env.prepare) env.prepare(guarded(o)); else root.OstojaBoard.run(begin(o)); } continue; }      // pieces that touch come one after the other, all others together, but made ready one by one; the clock starts with the first moment that is seen
        if (o.start === undefined) { o.start = now; o.heard?.(o); } const t = (now - o.start) * o.rate; if (t < o.ms) o.show(t); else settle(o);
      } catch (e) { setTimeout(() => { throw e; }); if (list.includes(o)) settle(o); } } finally { if (list.length) run(); else env.done(); }      // a fault is reported, and the piece stands there all the same
    }
    const run = () => { loop ||= root.requestAnimationFrame(step); };
    return {
      get busy() { return list.length > 0; }, list,
      shown: spec => list.length ? undo(spec, list) : spec,
      // added and gone: what changed on the map; speed.heard: told when a piece begins to arrive, for its sound. false: this is not something that can be built, or nobody sees it; then the board is simply drawn anew
      play(added, gone, speed) {
        if (!speed || !added.length || !root.requestAnimationFrame || document.hidden || !env.world.offsetParent) return false; const left = [...gone], more = [];
        for (const one of added) { const rate = speed(one.team); if (!rate) return false; const i = one.kind === 'miasto' ? left.findIndex(o => o.kind === 'wies' && o.team === one.team && same(corner(o), corner(one))) : -1, [old] = i < 0 ? [] : left.splice(i, 1), at = place(one, old); if (!at) return false; more.push({ ...at, one, old, rate, heard: speed.heard }); }
        if (left.length) return false; list.push(...more); run(); return true;
      },
      stop() { root.cancelAnimationFrame?.(loop); loop = 0; env.prepare?.(null); const l = list.splice(0); l.forEach(clean); return l.map(o => o.one); },      // the pieces that had not arrived: whoever calls this draws them
    };
  }
  root.OstojaPlacing = { village, town, road, port, walls, board };
})(globalThis);
