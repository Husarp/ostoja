// How roads look. Every style may have: ground(api) paints on the land before the fields, cover(api, through) after them, things(api) returns [{ y, f }] that stand on the land and are sorted with the houses.
// api: { spec, W field width in pixels, k = W / 320, g canvas, art, size, make() new canvas of the same size, put(), X(), Y() field widths to pixels, R random 0-1, thick, TEAMS, PATHS, corner(), centre(), roads [{ a, b, id, team, q, r, e }] with ends in field widths, houses [{ at, id, team, kind }], lights (if given: the canvas that glows at night) }
(root => {
  const rgbOf = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const kreska = {      // a line exactly as thick as the white one, in the owner's colour
    draw(api) { const c = api.make(), t = c.getContext('2d'); t.lineCap = t.lineJoin = 'round'; t.lineWidth = api.thick; for (const r of api.roads) { const k = api.spec.tint ?? .82, dye = rgbOf(api.PATHS[r.team]); t.shadowColor = 'rgba(30,22,10,.75)'; t.shadowBlur = api.thick * 1.1; t.strokeStyle = `rgb(${[206, 180, 138].map((v, i) => Math.round(v + (dye[i] - v) * k))})`; t.beginPath(); t.moveTo(api.X(r.a[0]), api.Y(r.a[1])); t.lineTo(api.X(r.b[0]), api.Y(r.b[1])); t.stroke(); } return c; },
    ground(api) { api.paths = this.draw(api); api.g.drawImage(api.paths, 0, 0); },
    cover(api, through) { api.g.globalAlpha = Math.min(1, through * 1.9); api.g.drawImage(api.paths, 0, 0); api.g.globalAlpha = 1; },
  };

  // Painted roads. A road is a thing with a body, not a line: it lies on a strip of grass between two fields, and what the owner built there carries his colour.
  // Pieces: design/round13/parts/droga-*.webp, made by tools/gen-round13-roads.py. droga-X holds the natural colours, droga-X-m the painted parts in grey, dyed here for each player.
  const TILT = .6235, { COLOURS } = root.OstojaMap, DYE = COLOURS.map(c => c.paint), LIFT = COLOURS.map(c => c.lift);      // ground is this much flattened; paint of each team; how much its shadows are lightened
  const spot = p => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`, rng = s => root.OstojaBoard.rng(s), box = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const cache = new WeakMap(), kept = (api, id, f) => { const { art, W } = api; if (!cache.has(art)) cache.set(art, new Map()); const all = cache.get(art); if (!all.has(W)) { all.set(W, {}); if (all.size > 3) all.delete(all.keys().next().value); } return all.get(W)[id] ??= f(); };      // made once for a board, for the last three scales: the whole island, its sharp pieces and one more
  const fill = (g, mode, style) => { g.globalCompositeOperation = mode; g.fillStyle = style; g.fillRect(0, 0, g.canvas.width, g.canvas.height); };
  const scaled = (api, n) => { const [w, h] = api.size[n], c = box(w * api.k, h * api.k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(api.art[n], 0, 0, c.width, c.height); return c; };
  const paint = (api, name, team) => kept(api, `${name}-farba${team}`, () => { const m = scaled(api, `droga-${name}-m`), c = box(m.width, m.height), g = c.getContext('2d'); g.drawImage(m, 0, 0); if (LIFT[team]) fill(g, 'lighter', `rgba(255,255,255,${LIFT[team]})`); fill(g, 'multiply', DYE[team]); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); return c; });
  const shade = (api, name) => { const c = scaled(api, `droga-${name}`); fill(c.getContext('2d'), 'source-in', '#1a1d0c'); return c; };
  const plain = (api, name, team) => { const c = scaled(api, `droga-${name}`); if (team !== undefined) c.getContext('2d').drawImage(paint(api, name, team), 0, 0); return c; };
  const sheet = (api, name, team) => kept(api, name + team, () => { const s = shade(api, name), c = box(s.width, s.height), g = c.getContext('2d'); g.globalAlpha = .16; for (const d of [2, 4, 6, 8]) g.drawImage(s, d * .7 * api.k, d * api.k); g.globalAlpha = 1; g.drawImage(plain(api, name, team), 0, 0); return c; });      // every piece with its shade under it
  const blob = api => kept(api, 'plama', () => { const c = box(48, 48), g = c.getContext('2d'), s = g.createRadialGradient(24, 24, 0, 24, 24, 24); for (const [at, a] of [[0, 1], [.5, .86], [1, 0]]) s.addColorStop(at, `rgba(0,0,0,${a})`); g.fillStyle = s; g.fillRect(0, 0, 48, 48); return c; });

  // What the styles need to know about each road. It always runs from the left, or from the front; its look only depends on its place, so building one road never changes another.
  function lie(api) { if (api.lie) return api.lie; const { spec, roads } = api, at = new Map(spec.cells.map(c => [`${c.q},${c.r}`, c])), STEP = { NE: [1, -1], E: [2, 0], SE: [1, 1], SW: [-1, 1], W: [-2, 0], NW: [-1, -1] }; api.homes = api.houses.map(h => ({ ...h, at: root.OstojaBoard.stand?.(spec.cells, h) ?? h.at }));
    return api.lie = roads.map(r => { let { a, b } = r; if (a[0] > b[0] + .01 || Math.abs(a[0] - b[0]) < .01 && a[1] < b[1]) [a, b] = [b, a];
      let seed = 7; for (const c of spot(a) + spot(b)) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619); seed >>>= 0; const R = rng(seed), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy / TILT), nx = -dy / TILT / len, ny = dx / len * TILT, col = Math.abs(dx) < .01 ? 0 : dy < 0 ? 1 : 2, row = Math.floor(R() * 3), B = rng(row * 3 + col + 40), bend = [(B() < .5 ? -1 : 1) * (.010 + B() * .012), (B() - .5) * .022];      // n points to the front, or to the left; three directions, three bends in each
      const here = at.get(`${r.q},${r.r}`), there = at.get(`${r.q + STEP[r.e][0]},${r.r + STEP[r.e][1]}`), first = r.e[0] === 'S' || r.e === 'E' ? here : there, second = first === here ? there : here;
      const approach = p => {
        const h = api.houses.find(o => o.kind === 'miasto' && spot(o.at) === spot(p));
        if (!h || spec.ports?.some(port => root.OstojaBoard.ENDS[port.e].some(i => spot(root.OstojaBoard.corner(port, i)) === spot(p)))) return [0, 0];
        const [x, y] = root.OstojaBoard.stand(spec.cells, h);
        return [x - p[0], y - p[1] + .10];
      };
      const entry = spec.road === 'logs' ? [approach(a), approach(b)] : [[0, 0], [0, 0]];
      return { ...r, a, b, len, nx, ny, seed, col, row, sides: col ? [first?.t, second?.t] : [second?.t, first?.t], town: api.homes.find(h => h.kind === 'miasto' && col === 0 && spot(h.at) === spot(a)),      // sides: field behind and in front, or right and left; town: it hides this road
        on: (t, off = 0, wind = 1, gate = false) => {
          const w = wind * (Math.sin(Math.PI * t) * bend[0] + Math.sin(2 * Math.PI * t) * bend[1]) + off;
          const p = [a[0] + dx * t + nx * w, a[1] + dy * t + ny * w];
          if (!gate) return p;
          const k = Math.max(0, 1 - t * 5) ** 2, l = Math.max(0, t * 5 - 4) ** 2;
          return p.map((v, i) => v + k * entry[0][i] + l * entry[1][i]);
        } }; }); }
  const clear = (api, p) => api.homes.every(h => Math.hypot(h.at[0] - p[0], (h.at[1] - p[1]) / TILT) > (h.kind === 'miasto' ? .27 : .20));

  // A road runs over the foot of a mountain; the mountain itself never changes (2026-12-24).
  // The ground of a road is stamped: every direction and bend is painted once for a board. f(g, X, Y, canvas, R) paints it.
  function stamp(api, id, r, f) { const { W } = api, mx = (r.a[0] + r.b[0]) / 2, my = (r.a[1] + r.b[1]) / 2, c = kept(api, `${id}/${r.col}/${r.row}`, () => { const c = box((r.b[0] - r.a[0] + .26) * W, (Math.abs(r.b[1] - r.a[1]) + .26) * W); f(c.getContext('2d'), x => c.width / 2 + (x - mx) * W, y => c.height / 2 + (y - my) * W, c, rng(r.row * 3 + r.col + 1)); return c; }); api.g.drawImage(c, Math.round(api.X(mx) - c.width / 2), Math.round(api.Y(my) - c.height / 2)); }
  // 2. The road lies in a strip of grass; trees behind it look over it, trees in front of it are cut away here and small ones planted beside the road (see beside).
  const verge = (api, wide, some = lie(api)) => { for (const r of some) stamp(api, `trawa${wide}`, r, (q, X, Y, c, R) => { const b = blob(api); for (let i = 0; i <= 26; i++) { const [x, y] = r.on(i / 26, (R() - .5) * .012), z = wide * (1.15 + R() * .5) * api.W; q.drawImage(b, X(x) - z, Y(y) - z * TILT, 2 * z, 2 * z * TILT); }
    q.globalCompositeOperation = 'source-in'; q.drawImage(api.art.trawa, 250 * r.row, 170 * r.col, c.width / api.k / 1.25, c.height / api.k / 1.25, 0, 0, c.width, c.height); }); };
  // a trodden path with an uneven rim, a darker edge and two ruts; roads run into each other at a corner
  function trail(api, wide, wind = 1) { const { W, k } = api, N = 22, layer = (id, paint) => { for (const r of lie(api)) stamp(api, `${id}${wide}/${wind}`, r, (g, X, Y, c, R) => { g.lineCap = g.lineJoin = 'round'; paint(r, g, X, Y, R); }); };
    const body = (r, g, X, Y, R, more) => { const rim = Array.from({ length: 2 * N + 2 }, () => wide * (.82 + R() * .42) + more), to = (i, off) => { const [x, y] = r.on(i / N, off, wind); g.lineTo(X(x), Y(y)); }; g.beginPath(); for (let i = 0; i <= N; i++) to(i, -rim[i]); for (let i = N; i >= 0; i--) to(i, rim[N + 1 + i]); g.closePath(); for (const p of [r.a, r.b]) { const x = X(p[0]), y = Y(p[1]), u = (wide + more) * W; g.moveTo(x + u, y); g.ellipse(x, y, u, u * TILT * 1.1, 0, 0, Math.PI * 2); } };
    layer('brzeg', (r, g, X, Y, R) => { body(r, g, X, Y, R, wide * .32); g.fillStyle = 'rgba(61,58,20,.5)'; g.fill(); });
    layer('ziemia', (r, g, X, Y, R) => { body(r, g, X, Y, R, 0); const z = k * 1.2 * api.size['droga-ziemia'][0] / api.art['droga-ziemia'].width; g.scale(z, z); g.fillStyle = g.createPattern(api.art['droga-ziemia'], 'repeat'); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); for (const [shift, w, col] of [[0, .3, 'rgba(92,66,34,.42)'], [.2, .14, 'rgba(255,240,205,.3)']]) for (const s of [-.5, .5]) { g.strokeStyle = col; g.lineWidth = W * wide * w; g.beginPath(); for (let i = 0; i <= 12; i++) { const [x, y] = r.on(i / 12, (s + shift) * wide, wind); g.lineTo(X(x), Y(y)); } g.stroke(); } }); }

  // One plant or stone out of a row of n, standing on the ground with its shade
  const potted = (api, name, n, team, flip) => kept(api, `${name}${team}${flip}`, () => { const s = shade(api, name), p = plain(api, name, team), w = s.width / n, h = s.height, c = box(n * (w + 1.2 * h), h * 1.1), g = c.getContext('2d'); for (let i = 0; i < n; i++) { g.setTransform(1, 0, 0, 1, (i + .5) * c.width / n, h); g.save(); g.globalAlpha = .3; g.transform(1, 0, -.55, .35, 0, 0); g.drawImage(s, i * w, 0, w, h, -w / 2, -h, w, h); g.restore(); if (flip) g.scale(-1, 1); g.drawImage(p, i * w, 0, w, h, -w / 2, -h, w, h); } return c; });
  function plant(api, name, i, n, team, [x, y], s, flip) { const c = potted(api, name, n, team, flip), w = c.width / n; api.g.drawImage(c, i * w, 0, w, c.height, api.X(x) - w * s / 2, api.Y(y) + 2 * api.k * s - c.height * s / 1.1, w * s, c.height * s); }
  const GROWS = { las: [0, 1, 2, 3, 2, 10], gory: [4, 5, 6, 7, 4, 2], zboze: [8, 9, 8, 13, 12], owce: [12, 13, 10, 11, 5], glina: [15, 15, 5, 14], pust: [14, 14, 6, 13] }, SHORE = [12, 13, 5, 11];
  // what grows beside the road belongs to the field next to it: small spruces at a forest, stones at a mountain, wheat, heather. It keeps its feet and its top off the road.
  const beside = (api, half, wind = 0) => lie(api).flatMap(r => { const R = rng(r.seed + 3), out = []; for (const [kind, side, n] of [[r.sides[0], -1, 3], [r.sides[1], 1, r.col ? 5 : 3]]) for (let i = 0; i < n; i++) {
    const list = GROWS[kind] || SHORE, what = list[Math.floor(R() * list.length)], tree = what < 4, t = (i + .25 + R() * .5) / n, tall = tree ? .115 : what < 8 ? .036 : .052, p = r.on(t, side * (half + (r.col && side > 0 ? tall * .9 / TILT : tree ? .024 : .014) + R() * .012), wind), s = .8 + R() * .35, flip = R() < .5; if (t > .07 && t < .93 && clear(api, p)) out.push({ y: p[1], f: () => plant(api, 'pobocze', what, 16, undefined, p, s, flip) }); } return out; });

  const fat = api => 1 + .5 * Math.min(1, Math.max(0, (150 - api.W) / 90));      // on a small board the pieces are thicker, so the colour can still be seen
  // One painted piece as long as the road. The sheet has a column for each direction and three variants below each other.
  function piece(api, name, r, src = sheet(api, name, r.team), to = api.g) { const { k } = api, cx = (183 + 367 * r.col) / 2 * k, cy = (175 + 337 * r.row) / 2 * k, w = 91 * k, h = 83 * k, f = fat(api);
    to.save(); to.translate(api.X((r.a[0] + r.b[0]) / 2), api.Y((r.a[1] + r.b[1]) / 2 - (r.town ? .03 : 0)));      // 3. a road that runs away behind a town is pushed out as far as it goes, so its end looks over the towers
    if (r.col) to.transform(1, (1 - f) * [0, -.36, .36][r.col], 0, f, 0, 0); else to.scale(f, 1); to.drawImage(src, cx - w, cy - h, 2 * w, 2 * h, -w, -h, 2 * w, 2 * h); to.restore(); }
  const pieces = (api, name) => lie(api).map(r => ({ y: Math.min(r.a[1], r.b[1]) + .012, f: () => piece(api, name, r) }));      // just behind the houses at both ends, so the road comes out from under them
  const built = (name, half, wide = 0) => ({ cover(api) { verge(api, half + .012); if (wide) trail(api, wide, 0); }, things: api => [...pieces(api, name), ...beside(api, half)] });

  // roads of one owner grow together at a corner: a handful from the middle of a piece covers the joint
  const joints = (api, name) => { const at = new Map(); for (const r of lie(api)) for (const p of [r.a, r.b]) { const id = spot(p) + r.team, l = at.get(id) || []; at.set(id, l); l.push({ p, r }); } return [...at.values()].filter(l => l.length > 1).map(l => { const { p, r } = l[0]; return { y: p[1] + .013, f: () => { const { g, k, W } = api, src = sheet(api, name, r.team), u = .036 * W, v = u * .72; g.save(); g.translate(api.X(p[0]), api.Y(p[1])); g.beginPath(); for (let i = 0; i < 14; i++) { const z = i % 2 ? 1 : .78; g.lineTo(Math.cos(i * Math.PI / 7) * u * z, Math.sin(i * Math.PI / 7) * v * z); } g.closePath(); g.clip(); for (const [dx, dy] of [[-.024, .008], [.024, -.008], [0, 0]]) g.drawImage(src, 183.5 * 1.5 * k - .026 * W, 87.5 * k - .02 * W, .052 * W, .04 * W, dx * W - .026 * W, dy * W - .02 * W, .052 * W, .04 * W); g.restore(); } }; }); };
  const aleja = {      // a dirt road, trees in blossom along it
    cover(api) { verge(api, .05); trail(api, .024); },
    things: api => [...lie(api).flatMap(r => { const R = rng(r.seed + 4), n = r.col ? 6 : 3; return (r.col ? [-1] : [-1, 1]).flatMap(side => Array.from({ length: n }, (_, i) => { const t = r.town ? .58 + i * .16 + side * .04 : (i + (side > 0 ? .15 : .5)) / n, p = r.on(t, side * .036), v = Math.floor(R() * 4), s = .7 * fat(api) * (.88 + R() * .24), flip = R() < .5, f = () => plant(api, 'drzewka', v, 4, r.team, p, s, flip); return clear(api, p) && { y: p[1], f }; })).filter(Boolean); }), ...beside(api, .04, 1)],
  };
  // lanterns glow in their colour at night, but not through the houses in front of them
  const lampiony = { ...built('lampiony', .035, .024) }, day = lampiony.things, glow = api => { const l = api.lights; for (const r of lie(api)) piece(api, 'lampiony', r, paint(api, 'lampiony', r.team), l); l.save(); l.globalCompositeOperation = 'destination-out'; for (const h of api.homes) { const o = root.OstojaBoard.home(api.spec.cells, { ...h, at: null }); api.put(`${o.name}-${h.team}`, o.x, o.y, { ax: o.ax, ay: o.ay, to: l }); } l.restore(); };
  lampiony.things = api => [...day(api), ...(api.lights ? [{ y: -9, f: () => glow(api) }] : [])];
  const platki = built('platki', .045, .03), petals = platki.things; platki.things = api => [...petals(api), ...joints(api, 'platki')];
  // A path with an edge of its own along both sides, in the owner's colour. No pieces: it is painted along the road, so at a crossing the edges open up and the paths run into each other.
  // half: half the width of the path in fields; rim: width of the edge (both grow on a small board, the edge more, so the colour is seen from afar); edge: how it is built; tint: how much of the colour lies on the path itself
  const INK = COLOURS.map(c => c.ink), DEEP = COLOURS.map(c => c.deep), PALE = COLOURS.map(c => c.pale);
  const blend = (a, b, k) => { const x = rgbOf(a), y = rgbOf(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k))})`; };
  const path = ({ half, rim, edge = 'farba', tint = 0, verge: wide = .02 }) => ({
    *cover(api) { const all = lie(api); for (let i = 0; i < all.length; i += 4) { verge(api, half + rim + wide, all.slice(i, i + 4)); yield api.g.canvas; } yield* this.lay(api); },
    *lay(api) {      // in steps (see src/board.js); after a step: the canvas that has drawing waiting
      const { g, W, k, X, Y } = api, small = Math.min(1, Math.max(0, (150 - W) / 90)), a = half * (1 + .45 * small), b = rim * (1 + 1.15 * small), all = lie(api), body = a + b, near = api.bounds(); for (const r of all) for (const p of [r.a, r.b]) near.add(X(p[0]), Y(p[1]), (body + .16) * W); const part = api.area(near, 2); if (!part) return;      // nothing is painted outside of part
      const c = api.within(api.make(), part), q = c.getContext('2d'), N = 14, px = (r, t, off) => { const p = r.on(t, off, 1, timber); return [X(p[0]), Y(p[1])]; };
      const meets = new Map(); for (const r of all) for (const id of r.id) meets.set(id, (meets.get(id) || 0) + 1);
      const timber = edge === 'logs';
      const pen = (q, half, col, { off = 0, up = 0, rough = 0, some = all, salt = 0, open = false } = {}) => {
        q.save(); q.scale(1, TILT); q.lineJoin = 'round'; q.lineCap = timber ? 'butt' : 'round';
        for (const r of some) {
          q.strokeStyle = typeof col === 'function' ? col(r) : col;
          const R = rng(r.seed + salt), at = t => { const [x, y] = px(r, t, off); return [x, (y - up) / TILT]; };
          const joinsStart = meets.get(spot(r.a)) > 1, joinsEnd = meets.get(spot(r.b)) > 1;
          const gap = open ? (a + b) * 1.15 / r.len : 0, l = joinsStart ? gap : 0, h = joinsEnd ? 1 - gap : 1;
          q.lineWidth = half * 2 * W;
          q.beginPath();
          for (let i = 0; i <= N; i++) q.lineTo(...at(l + (h - l) * i / N));
          q.stroke();
          // Fill joined corners, leaving loose ends square so the soil and rails end together.
          if (timber && !open) {
            q.fillStyle = q.strokeStyle;
            for (const t of [...joinsStart ? [0] : [], ...joinsEnd ? [1] : []]) {
              q.beginPath(); q.arc(...at(t), half * W, 0, 7); q.fill();
            }
          }
          if (rough && !api.spec.plain) for (let i = 0; i < N * 2; i++) {
            const t = R(), [x, y] = px(r, t, (R() < .5 ? -1 : 1) * half * .82), u = W * rough * (.4 + R() * .9);
            q.fillStyle = q.strokeStyle;
            q.beginPath(); q.ellipse(x, (y - up) / TILT, u * 1.6, u, R() * 3, 0, 7); q.fill();
          }
        }
        q.restore();
      };
      // 1. the edge: one band per owner, later the path is laid over its middle
      const tall = timber || edge === 'belka' ? .013 : edge === 'sznur' ? .008 : 0, dark = r => DEEP[r.team], ink = r => tint ? blend(INK[r.team], DEEP[r.team], r.team === 3 ? .04 : .22) : INK[r.team], white = tint ? all.filter(r => r.team === 3) : [];      // white: between white lines, on sand, snow and ripe grain only a dark rim twice as wide and a path without the brown of its ground stand out
      pen(q, body + .013, 'rgba(44,38,14,.26)', { up: -.012 * W, rough: .012, salt: 1 });
      if (timber) {      // continuous rounded timber, with the path cut out of its middle at every junction
        pen(q, body + b * .13, dark, { up: -tall * .55 * W });
        pen(q, body, ink);
        pen(q, body - b * .21, r => blend(INK[r.team], PALE[r.team], .63), { up: b * .11 * W });
        pen(q, body - b * .49, ink);
      }
      else if (edge === 'kamien') pen(q, body + .003, 'rgba(74,64,34,.55)', { rough: .008, salt: 2 });
      else { pen(q, body + b * .22, dark, { rough: b * .22, salt: 3 }); if (white.length) pen(q, body + b * .62, DEEP[3], { rough: b * .22, salt: 3, some: white }); yield c; if (tall) pen(q, body, dark, { up: -tall * .6 * W }); pen(q, body, ink, { rough: b * .20, salt: 4 }); yield c;
        if (!tint) { pen(q, body - b * .28, r => blend(INK[r.team], PALE[r.team], .62), { up: .2 * b * W, rough: b * .12, salt: 5 }); pen(q, body - b * .56, ink); } }
      if (!tall && edge !== 'kamien' && !api.spec.plain) { q.save(); q.globalCompositeOperation = 'source-atop'; let done = 0; for (const r of all) { if (++done % 12 === 0) yield c; const R = rng(r.seed + 6); for (let i = 0; i < 46; i++) { const [x, y] = px(r, R(), (R() < .5 ? -1 : 1) * (a + b * R())), u = b * W * (.16 + R() * .3); q.globalAlpha = .22 + R() * .3; q.fillStyle = [DEEP[r.team], PALE[r.team], '#cdae78'][Math.floor(R() * 3)]; q.beginPath(); q.ellipse(x, y, u * 1.8, u * .7, 0, 0, 7); q.fill(); } } q.restore(); }      // worn paint
      // 2. The trodden ground stays open at junctions. Loose timber ends share the rails' cut; the other trails taper into the grass.
      yield c; const mask = api.within(api.make(), part), m = mask.getContext('2d'); pen(m, a, '#000', { rough: a * .13, salt: 7 });
      if (!timber) for (const r of all) for (const [p, n, t] of [[r.a, 0, -1], [r.b, 1, 1]]) { const loose = meets.get(spot(p)) < 2, R = rng(r.seed + n + 20), ux = (r.b[0] - r.a[0]) * t, uy = (r.b[1] - r.a[1]) * t; for (let i = 0; i < (loose ? 12 : 1); i++) { const d = loose ? i / 11 * .045 : 0, z = loose ? body * (1.08 - i * .07) * (.75 + R() * .4) : a * 1.1, w = loose ? (R() - .5) * .016 : 0; m.beginPath(); m.ellipse(X(p[0] + ux / r.len * d + w), Y(p[1] + uy / r.len * d + w * .5), z * W, z * W * TILT, 0, 0, 7); m.fill(); } }
      yield mask; const soil = api.within(api.make(), part), s = soil.getContext('2d'); s.drawImage(mask, 0, 0); yield soil; s.globalCompositeOperation = 'source-in'; if (api.art['droga-ziemia']) { const ax = api.ax || 0, ay = api.ay || 0, z = k * .8 * api.size['droga-ziemia'][0] / api.art['droga-ziemia'].width; yield* api.banded(soil, () => { s.save(); s.translate(ax, ay); s.scale(z, z); s.fillStyle = s.createPattern(api.art['droga-ziemia'], 'repeat'); s.fillRect(-ax / z, -ay / z, c.width / z, c.height / z); s.restore(); }, part); } else { s.fillStyle = '#d2b482'; s.fillRect(0, 0, c.width, c.height); } s.globalCompositeOperation = 'source-atop';
      if (tint) { const dye = api.within(api.make(), part), e = dye.getContext('2d'); pen(e, body, r => blend(INK[r.team], PALE[r.team], .30)); yield dye; e.globalCompositeOperation = 'multiply'; e.globalAlpha = .55; e.drawImage(soil, 0, 0); yield dye; s.globalAlpha = tint; s.drawImage(dye, 0, 0); s.globalAlpha = 1; if (white.length) { s.globalAlpha = .62; pen(s, body, INK[3], { some: white }); s.globalAlpha = 1; } yield soil; dye.width = dye.height = 0; }
      const specks = tint ? r => [DEEP[r.team], PALE[r.team], INK[r.team], '#cdae78'] : () => ['#7a5a30', '#f6e3b8', '#8d6c3e', '#a89a84']; let specked = 0; if (!api.spec.plain) for (const r of all) { if (++specked % 12 === 0) yield soil; const R = rng(r.seed + 9), set = specks(r); for (let i = 0; i < (tint ? 60 : 34); i++) { const [x, y] = px(r, R(), (R() - .5) * 1.9 * a), u = W * a * (.05 + R() * .16); s.fillStyle = set[Math.floor(R() * 4)]; s.globalAlpha = .2 + R() * .3; s.beginPath(); s.ellipse(x, y, u * 2, u * .8, (R() - .5) * .6, 0, 7); s.fill(); } } s.globalAlpha = 1;
      if (!tint) for (const o of [-.4, .4]) pen(s, a * .11, 'rgba(98,68,34,.26)', { off: o * a, rough: a * .07, salt: 12, open: true });
      const seam = r => r.team === 3 ? '#a89e89' : DEEP[r.team]; pen(s, b * .42, tint ? seam : 'rgba(64,44,18,.62)', { off: -(a + b * .05), open: true }); if (tint) pen(s, b * .3, seam, { off: a + b * .02, open: true });      // the far edge throws a little shade on the path (light on a white one: seen from afar it would turn grey)
      yield soil; q.drawImage(soil, 0, 0); for (const o of [soil, mask]) o.width = o.height = 0; yield c;
      // 3. edges built out of single things stand along both sides and leave the crossings open
      const free = (r, x, y) => all.every(o => { if (o === r) return true; const ax = X(o.a[0]), ay = Y(o.a[1]) / TILT, dx = X(o.b[0]) - ax, dy = Y(o.b[1]) / TILT - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y / TILT - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(ax + dx * t - x, ay + dy * t - y / TILT) > (a + b * .45) * W; });
      if (edge === 'kamien') { const list = []; for (const r of all) { const R = rng(r.seed + 11); for (const side of [-1, 1]) for (let t = .01 + R() * .03; t < .99;) { const z = b * (.55 + R() * .75), [x, y] = px(r, t, side * (a + b * (.42 + R() * .2))); if (free(r, x, y)) list.push({ x, y, r, u: z * W, v: R(), c: rng(r.seed + list.length) }); t += (z * 2 + b * R() * .35) / r.len * .92; } }
        list.sort((p, o) => p.y - o.y).forEach(({ x, y, r, u, v, c }) => { const p = Array.from({ length: 7 }, (_, i) => { const n = (i + c() * .5) / 7 * Math.PI * 2, d = .84 + c() * .26; return [Math.cos(n) * d * 1.06, Math.sin(n) * d * .68]; }), rock = (dx, dy, k, col) => { q.fillStyle = col; q.beginPath(); p.forEach(([i, j], n) => { const [i2, j2] = p[(n + 1) % 7]; q.quadraticCurveTo(x + (i * k + dx) * u, y + (j * k + dy) * u, x + ((i + i2) / 2 * k + dx) * u, y + ((j + j2) / 2 * k + dy) * u); }); q.closePath(); q.fill(); }, plain = v < .2, base = plain ? '#8d8676' : blend(INK[r.team], '#8a8272', .12 + v * .22); rock(.12, .34, 1.1, 'rgba(38,30,12,.55)'); rock(0, .20, 1, plain ? '#4c4638' : DEEP[r.team]); rock(0, 0, .98, base); rock(-.13, -.12, .60, plain ? '#aca593' : blend(INK[r.team], PALE[r.team], .22 + v * .3)); }); }
      if (edge === 'belka') { q.save(); q.lineCap = 'round'; for (const r of all) for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const R = rng(r.seed + i * 7 + side), p = px(r, (i + .10) / 4, side * (a + b * (.5 + (R() - .5) * .3))), o = px(r, (i + .92) / 4, side * (a + b * (.5 + (R() - .5) * .3))); if (!free(r, ...p) || !free(r, ...o)) continue; const bar = (dy, w, col) => { q.strokeStyle = col; q.lineWidth = b * W * w; q.beginPath(); q.moveTo(p[0], p[1] + dy * W); q.lineTo(o[0], o[1] + dy * W); q.stroke(); }; bar(.007, 1.15, 'rgba(38,30,12,.6)'); bar(.003, .95, DEEP[r.team]); bar(-.002, .86, INK[r.team]); bar(-.0045, .30, blend(INK[r.team], PALE[r.team], .75)); q.fillStyle = '#d9b27c'; q.beginPath(); q.ellipse(o[0], o[1], b * W * .26, b * W * .32, 0, 0, 7); q.fill(); } q.restore(); }
      if (edge === 'sznur') { q.save(); q.lineCap = 'round'; for (const r of all) for (const side of [-1, 1]) { const n = Math.max(6, Math.round(r.len / b / .95)); for (let i = 0; i < n; i++) { const [x, y] = px(r, (i + .5) / n, side * (a + b * .5)); if (!free(r, x, y)) continue; const [u, v] = px(r, (i + .9) / n, side * (a + b * .5)), l = Math.hypot(u - x, v - y) || 1, cx = (u - x) / l, cy = (v - y) / l, w = b * W * .52; q.strokeStyle = DEEP[r.team]; q.globalAlpha = .7; q.lineWidth = Math.max(.6, b * W * .20); q.beginPath(); q.moveTo(x - cy * w - cx * w * .7, y + cx * w * .8 - cy * w * .7); q.lineTo(x + cy * w + cx * w * .7, y - cx * w * .8 + cy * w * .7); q.stroke(); } } q.restore(); }
      yield c; g.drawImage(c, ...part, ...part); c.width = c.height = 0; yield g.canvas;
    },
    things: api => api.size['droga-pobocze'] ? beside(api, half + rim + .012, 1) : [],
  });
  root.OstojaRoads = { kreska, aleja, kwiaty: built('kwiaty', .055, .022), platki, kryty: built('kryty', .04), deski: built('deski', .04), belka: built('belka', .035), kamienie: built('kamienie', .04), lampiony,
    piasek: path({ half: .025, rim: .010 }), kamyki: path({ half: .024, rim: .014, edge: 'kamien' }), sznur: path({ half: .024, rim: .012, edge: 'sznur' }), belki: path({ half: .024, rim: .014, edge: 'belka' }), logs: path({ half: .028, rim: .021, edge: 'logs' }), barwa: path({ half: .019, rim: .008, edge: 'plama', tint: .70 }), barwa2: path({ half: .028, rim: .010, edge: 'plama', tint: .70 }) };
  root.OstojaRoadLine = lie;      // the line a road runs along, for src/ui/placing.js
})(globalThis);
