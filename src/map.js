// Makes a map: its outline, the fields, the numbers and the harbours. Pure data, no drawing; the same seed gives the same map everywhere.
(root => {
  // The colours a player can choose, the only list of them: whoever needs one asks here (the board, the paths, the app, the room, tools/seat_dyes.py, tools/more_colours.py). The place in the list is what a saved game and a room write down, so a new one goes to the end.
  // mark: its letter in the names of the pictures; dye: cloth and frames; roof: the roofs; path, paint, lift, ink, deep, pale: a painted road, its rim and its light. The last six were picked so that no two are closer than blue and purple are, for weak colour sight as well.
  const COLOURS = [
    { mark: 'r', dye: '#d8463c', roof: '#ce423a', path: '#d8261c', paint: '#e02d20', lift: .06, ink: '#d3261b', deep: '#5c0d08', pale: '#ff8d7c' },      // red
    { mark: 'b', dye: '#3e7cce', roof: '#3e7cce', path: '#0f62e6', paint: '#1f6ce8', lift: .06, ink: '#1c62dc', deep: '#0a2560', pale: '#8ab8ff' },      // blue
    { mark: 'y', dye: '#eeb230', roof: '#eeb230', path: '#ffc814', paint: '#ffca1a', lift: .34, ink: '#f7bd12', deep: '#6e4a02', pale: '#ffe884' },      // yellow
    { mark: 'w', dye: '#cfd1cf', roof: '#cdcfcd', path: '#e2e4e1', paint: '#e4e6e3', lift: .2, ink: '#e2e4e1', deep: '#2f2c28', pale: '#ffffff' },      // white: a light grey, as pale stone
    { mark: 'v', dye: '#925cbe', roof: '#925cbe', path: '#9a3fe0', paint: '#a54cea', lift: .08, ink: '#9540e0', deep: '#3c1263', pale: '#d2a2ff' },      // purple
    { mark: 'k', dye: '#7a4420', roof: '#6b3a16', path: '#6a3410', paint: '#6a3410', lift: .04, ink: '#6e3812', deep: '#1e0d03', pale: '#c89058' },      // brown, in the slot older games used for black and navy
    { mark: 'o', dye: '#f0781a', roof: '#f07a1e', path: '#ff6a00', paint: '#ff7410', lift: .1, ink: '#f56a08', deep: '#5e2604', pale: '#ffc48e' },      // orange
    { mark: 'g', dye: '#1f8030', roof: '#1f8030', path: '#0a7a1e', paint: '#0f8a28', lift: .04, ink: '#007a3c', deep: '#032414', pale: '#3cc07c' },      // green
    { mark: 'p', dye: '#f787b5', roof: '#f889b7', path: '#ff7fb6', paint: '#ff8cbe', lift: .22, ink: '#fa82b4', deep: '#6b1c42', pale: '#ffd6e8' },      // pink
    { mark: 't', dye: '#1cbedb', roof: '#1ec0dc', path: '#06c2dc', paint: '#14c8e0', lift: .16, ink: '#0cbcd6', deep: '#063c48', pale: '#a8f0f8' },      // light blue
    { mark: 'l', dye: '#abee22', roof: '#adf026', path: '#b0f814', paint: '#b4fa1e', lift: .26, ink: '#aaf212', deep: '#365004', pale: '#e8ffa4' },      // lime
    { mark: 'n', dye: '#741440', roof: '#741440', path: '#6e0c34', paint: '#84143f', lift: .04, ink: '#6c0a34', deep: '#22030e', pale: '#a03c68' },      // burgundy
  ];
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const STEP = { NE: [1, -1], E: [2, 0], SE: [1, 1], SW: [-1, 1], W: [-2, 0], NW: [-1, -1] }, DIRS = Object.keys(STEP), key = (q, r) => `${q},${r}`;
  const SIZES = { srednia: { fields: 37, players: 4 }, duza: { fields: 61, players: 6 }, ogromna: { fields: 91, players: 9 } };
  const SHAPES = ['losowa', 'wyspa', 'zatoka', 'laguna', 'dluga'], LOOKS = { las: 4, gory: 3, glina: 3, zboze: 3, owce: 10, pust: 4 };      // pictures per kind of field. owce: the even ones are one meadow with its sheep in other places, the odd ones are glades. zboze: 0 mowers (until 0.5.0 a field with green strips, taken for maize: older saved games show the mowers there), 1 all gold, 2 wheat in the wind
  const FIELDS = { las: 4, zboze: 4, owce: 4, gory: 3, glina: 3, pust: 1 }, NUMBERS = { 2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 8: 2, 9: 2, 10: 2, 11: 2, 12: 1 };
  const pips = n => n ? 6 - Math.abs(7 - n) : 0;
  // The even deal lays its numbers in this order, round and round: strong ones stand well apart in it, and so do equal ones.
  const ORDER = [12, 6, 3, 9, 10, 11, 8, 4, 5, 2, 6, 3, 9, 11, 8, 10, 4, 5], CROSSING = 12;      // CROSSING: the most three fields at one crossing may bring, in 36ths
  function share(weights, n) {      // n things in the given proportions, always the same way
    const all = Object.values(weights).reduce((a, b) => a + b), list = Object.entries(weights).map(([k, w]) => ({ k, n: Math.floor(w * n / all), rest: w * n / all % 1 })); let left = n - list.reduce((a, x) => a + x.n, 0);
    for (const x of [...list].sort((a, b) => b.rest - a.rest)) if (left-- > 0) x.n++; return list.flatMap(x => Array(x.n).fill(x.k));
  }
  function outline(count, shape, R) {      // grows field by field from the best free place, so the island always holds together
    // Every island is drawn anew: a stretched blob with its own bulges, bays bitten into it and sometimes a lagoon. shape only says what it must have.
    const size = Math.sqrt(count) * .56, long = shape === 'dluga', any = shape === 'losowa', pull = long ? 1.55 + R() * .5 : 1 + R() * (any ? .55 : .25), lean = (R() - .5) * (long ? .5 : 3), waves = [2, 3, 4, 5].map(n => [n, (.05 + R() * .13) / Math.sqrt(n - 1), R() * 7]);
    const bays = Array.from({ length: shape === 'zatoka' ? 1 : any ? Math.floor(R() * 3) : 0 }, () => ({ at: shape === 'zatoka' ? (R() < .5 ? 0 : Math.PI) + (R() - .5) * 1.4 : R() * 7, deep: size * (shape === 'zatoka' ? .1 + R() * .15 : .35 + R() * .35), half: size * (.2 + R() * .14) })), hole = shape === 'laguna' || any && count > 45 && R() < .25 ? { x: (R() - .5) * size * .35, y: (R() - .5) * size * .35, r: size * (.36 + R() * .16) } : null;
    const score = (q, r) => { const x = q / 2, y = r * .87, u = (x * Math.cos(lean) + y * Math.sin(lean)) / pull, v = (y * Math.cos(lean) - x * Math.sin(lean)) * Math.sqrt(pull), at = Math.atan2(v, u); let s = Math.hypot(u, v) + size * waves.reduce((t, [n, k, p]) => t + k * Math.sin(at * n + p), 0);
      for (const b of bays) { const along = x * Math.cos(b.at) + y * Math.sin(b.at), across = Math.abs(y * Math.cos(b.at) - x * Math.sin(b.at)); if (along > b.deep && across < b.half) s += 99; } if (hole && Math.hypot(x - hole.x, y - hole.y) < hole.r) s += 99; return s; };
    const taken = new Set(), edge = new Map(), cells = [], near = (q, r) => DIRS.filter(e => taken.has(key(q + STEP[e][0], r + STEP[e][1]))).length;
    const add = (q, r) => { taken.add(key(q, r)); edge.delete(key(q, r)); cells.push({ q, r }); for (const e of DIRS) { const p = [q + STEP[e][0], r + STEP[e][1]]; if (!taken.has(key(...p))) edge.set(key(...p), { q: p[0], r: p[1], s: score(...p) + R() * .7 }); } };
    let first = [0, 0]; if (score(0, 0) > 50) { let low = 1e9; for (let r = -9; r <= 9; r++) for (let q = -18; q <= 18; q++) if ((q + r) % 2 === 0 && score(q, r) < low) { low = score(q, r); first = [q, r]; } }
    add(...first); while (cells.length < count) { let win, low = 1e9; for (const c of edge.values()) { const s = c.s - near(c.q, c.r) * .16; if (s < low) { low = s; win = c; } } add(win.q, win.r); }
    const q0 = Math.min(...cells.map(c => c.q)), r0 = Math.min(...cells.map(c => c.r)), odd = (q0 + r0) % 2 ? 1 : 0; return cells.map(c => ({ q: c.q - q0 + odd, r: c.r - r0 })).sort((x, y) => x.r - y.r || x.q - y.q);
  }
  const NUMBER_PLACEMENT = ['spirala', 'losowe'];
  const numberPlacement = ({ deal, numbers }) => NUMBER_PLACEMENT.includes(numbers) ? numbers : deal === 'losowy' ? 'losowe' : 'spirala';
  function make({ seed = 1, size = 'srednia', shape = 'losowa', deal = 'rowny', numbers: placement } = {}) {
    const R = rng(seed * 7919 + 13), mix = (a, random = R) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, full = SIZES[size]?.fields, count = full ? Math.round(full * (.935 + R() * .13)) : size, cells = outline(count, shape, R), at = new Map(cells.map(c => [key(c.q, c.r), c]));
    const by = new Map(cells.map(c => [c, DIRS.map(e => at.get(key(c.q + STEP[e][0], c.r + STEP[e][1]))).filter(Boolean)])), step = (c, d) => at.get(key(c.q + STEP[DIRS[d]][0], c.r + STEP[DIRS[d]][1]));
    // Even deal: swap pairs while it gets better. Random deal: one shuffle, nothing corrected, like shuffled tiles on a table.
    const settle = (list, prop, cost, tries) => { let now = cost(); for (let i = 0; i < tries && now > 0 && list.length > 1; i++) { const a = list[Math.floor(R() * list.length)], b = list[Math.floor(R() * list.length)]; if (a[prop] === b[prop]) continue; [a[prop], b[prop]] = [b[prop], a[prop]]; const next = cost(); if (next <= now) now = next; else [a[prop], b[prop]] = [b[prop], a[prop]]; } };
    const most = t => t === 'pust' ? 1 : (['glina', 'gory'].includes(t) ? 2 : 3) + (count > 75 ? 1 : 0);      // fields of one kind side by side
    const kin = (c, seen = new Set()) => { const q = [c]; seen.add(c); for (const x of q) for (const o of by.get(x)) if (o.t === c.t && !seen.has(o)) { seen.add(o); q.push(o); } return q; };      // a field and all of its kind that hang together with it
    const groups = () => { const seen = new Set(); let bad = 0; for (const c of cells) { if (seen.has(c)) continue; const q = kin(c, seen); bad += Math.max(0, q.length - most(c.t)); } return bad; };
    mix(share(FIELDS, count)).forEach((t, i) => { cells[i].t = t; }); if (deal === 'rowny') settle(cells, 't', groups, 4000);
    const paid = (deal === 'rowny' ? spiral() : cells).filter(c => c.t !== 'pust'), kinds = Object.keys(FIELDS).filter(t => t !== 'pust'), from = deal === 'rowny' ? Math.floor(R() * ORDER.length) : 0, numbers = deal === 'rowny' ? paid.map((_, i) => ORDER[(from + i) % ORDER.length]) : mix(share(NUMBERS, paid.length)); for (const c of cells) c.n = 0; numbers.forEach((n, i) => { paid[i].n = +n; });
    // Along the shore from field to field, then the next ring inwards, until every field has had its turn. The hand on the shore side leads; at a dead end it goes on at the nearest field of the same ring.
    function spiral(random = R) {
      const done = new Set(), way = [], hand = random() < .5 ? 1 : -1, far = (a, b) => { const x = Math.abs(a.q - b.q), y = Math.abs(a.r - b.r); return y + Math.max(0, x - y) / 2; }, near = (a, list) => list.reduce((m, c) => far(a, c) < far(a, m) ? c : m);
      let edge = cells.filter(c => by.get(c).length < 6), here = edge[Math.floor(random() * edge.length)], head = 0;
      while (edge.length) {
        edge.forEach(c => done.add(c)); const left = new Set(edge); here = near(here, edge);
        for (;;) { way.push(here); left.delete(here); if (!left.size) break; const turn = [-2, -1, 0, 1, 2, 3].map(k => (head + k * hand + 12) % 6).find(d => left.has(step(here, d))); if (turn === undefined) here = near(here, [...left]); else { head = turn; here = step(here, turn); } }
        const last = new Set(edge); edge = cells.filter(c => !done.has(c) && by.get(c).some(o => last.has(o)));
      }
      return way;
    }
    if (deal === 'rowny') { repair(paid); settle(paid, 't', () => groups() * 4 + uneven(), 4000); }
    // What the spiral cannot see, between one ring and the next: 6 and 8 or equal numbers side by side, and a crossing far richer than the others. The swap that mends most, and of those the shortest way along the spiral.
    function repair(paid, random = R) {
      const hot = n => n === 6 || n === 8, three = new Map(paid.map(c => [c, []])); for (const c of cells) for (const d of [1, 2]) { const t = [c, step(c, d), step(c, d + 1)]; if (t.every(x => x?.n)) t.forEach(x => three.get(x).push(t)); }
      const bad = c => by.get(c).reduce((s, o) => s + (o.n && (o.n === c.n || hot(o.n) && hot(c.n)) ? 10 : 0), 0) + three.get(c).reduce((s, t) => s + Math.max(0, t.reduce((a, x) => a + pips(x.n), 0) - CROSSING), 0), swap = (a, b) => { [a.n, b.n] = [b.n, a.n]; };
      for (let n = 0; n < 80; n++) {
        const now = paid.map(bad); if (!now.some(Boolean)) return; let win = null;
        paid.forEach((a, i) => { if (now[i]) paid.forEach((b, j) => { if (a.n === b.n) return; swap(a, b); const less = now[i] + now[j] - bad(a) - bad(b), way = Math.abs(i - j); swap(a, b); if (!win || less > win.less || less === win.less && way < win.way) win = { a, b, less, way }; }); });
        if (win.less > 0) swap(win.a, win.b); else swap(win.a, paid[Math.floor(random() * paid.length)]);      // stuck: shake it once
      }
    }
    // The goods get about the same share of good numbers: the average of a kind stays close to that of the island.
    function uneven() { const average = paid.reduce((s, c) => s + pips(c.n), 0) / paid.length; let bad = 0; for (const t of kinds) { const l = paid.filter(c => c.t === t); bad += Math.max(0, Math.abs(l.reduce((s, c) => s + pips(c.n), 0) / l.length - average) - .35) * 8; } return bad; }
    // The pictures of a kind take turns from a drawn one on; never the same beside itself where it can be helped, nor the same meadow
    const start = {}, uses = {}; for (const c of cells) if (!(c.t in start)) { start[c.t] = Math.floor(R() * LOOKS[c.t]); uses[c.t] = Array(LOOKS[c.t]).fill(0); }
    for (const first of cells) if (first.v === undefined) for (const c of kin(first)) {      // group by group, from each field to those beside it
      const n = uses[c.t], beside = by.get(c).filter(o => o.t === c.t && o.v !== undefined), worse = v => n[v] * 10 + beside.reduce((s, o) => s + (o.v === v ? 1000 : c.t === 'owce' && o.v % 2 === 0 && v % 2 === 0 ? 5 : 0), 0);
      c.v = n.map((_, i) => (start[c.t] + i) % n.length).filter(v => c.t !== 'zboze' || v !== 0).reduce((a, b) => worse(b) < worse(a) ? b : a); n[c.v]++;
    }
    // Harbours: few, on open sea only and never in a narrow bay, well apart; no good comes twice before all five have had one, about half are 3 for 1
    const spot = o => [o.q / 2 + STEP[o.e][0] * .25, o.r * .54 + STEP[o.e][1] * .27], open = (c, e) => [1, 2, 3].every(n => !at.has(key(c.q + n * STEP[e][0], c.r + n * STEP[e][1]))) && [1, 5].every(n => { const s = STEP[DIRS[(DIRS.indexOf(e) + n) % 6]]; return !at.has(key(c.q + STEP[e][0] + s[0], c.r + STEP[e][1] + s[1])); }), shore = cells.flatMap(c => DIRS.filter(e => !at.has(key(c.q + STEP[e][0], c.r + STEP[e][1]))).map(e => ({ q: c.q, r: c.r, e }))), ports = [], want = Math.max(5, Math.round(count / 9));
    for (const gap of [3, 2.5, 2, 1.5, 1.2]) for (const o of mix(shore)) { if (ports.length >= want) break; if (!open(o, o.e)) continue; const p = spot(o); if (ports.every(x => { const y = spot(x); return Math.hypot(p[0] - y[0], (p[1] - y[1]) * 1.4) > gap; })) ports.push(o); }
    const five = Object.keys(FIELDS).filter(t => t !== 'pust'), goods = []; while (goods.length < ports.length) goods.push(...mix(five)); ports.forEach((p, i) => { p.good = i % 2 ? null : goods[i / 2]; p.rate = p.good ? 2 : 3; });
    { const mid = [0, 1].map(k => ports.reduce((s, p) => s + spot(p)[k], 0) / ports.length), turn = p => Math.atan2((spot(p)[1] - mid[1]) * 1.4, spot(p)[0] - mid[0]), l = [...ports].sort((a, b) => turn(a) - turn(b)), gap = i => (turn(l[i]) - turn(l[(i || l.length) - 1]) + 7) % 6.2832, first = l.reduce((m, _, i) => gap(i) > gap(m) ? i : m, 0); l.forEach((_, i) => { l[(first + i) % l.length].v = i; }); }      // v: which of the painted harbours it is (dock in src/board.js), counted round the island, so neighbours differ; where the row closes lies the widest gap
    // The shore is not the same all around: each field at the sea gets a kind that suits it, and often the kind of its neighbour, so beaches run on for a while
    const SHORE = { gory: { klif: 1 }, las: { klif: 4, skarpa: 3 }, glina: { klif: 3, skarpa: 2, plaza: 2 }, zboze: { skarpa: 4, plaza: 3, klif: 1 }, owce: { plaza: 4, skarpa: 3, klif: 1 }, pust: { klif: 2, plaza: 2, skarpa: 3 } }, coast = cells.filter(c => by.get(c).length < 6);
    for (const c of coast) { const w = { ...SHORE[c.t] }; for (const o of by.get(c)) if (o.shore && w[o.shore]) w[o.shore] += 5; let n = R() * Object.values(w).reduce((a, b) => a + b); for (const [k, v] of Object.entries(w)) if ((n -= v) < 0) { c.shore = k; break; } }
    // One single edge is too short for a shore of its own: it goes on as the shore next to it, and never as a scrap of sand
    for (const c of coast) { const free = DIRS.filter(e => !at.has(key(c.q + STEP[e][0], c.r + STEP[e][1])) && !ports.some(p => p.q === c.q && p.r === c.r && p.e === e)).length, beside = by.get(c).map(o => o.shore).filter(Boolean); if (free < 2 && !(beside.length > 1 && beside.every(k => k === c.shore))) c.shore = ['skarpa', 'klif'].find(k => SHORE[c.t][k] && beside.includes(k)) || (SHORE[c.t].skarpa ? 'skarpa' : 'klif'); }
    // Keep the old seeded island for each tile deal. The independent choice only rearranges numbers.
    const chosen = numberPlacement({ deal, numbers: placement });
    if (chosen !== numberPlacement({ deal })) {
      const random = rng(seed * 9137 + 971);
      if (chosen === 'spirala') {
        const path = spiral(random).filter(c => c.n);
        const first = Math.floor(random() * ORDER.length);
        path.forEach((c, i) => { c.n = ORDER[(first + i) % ORDER.length]; });
        repair(path, random);
      } else {
        const shuffled = mix(paid.map(c => c.n), random);
        paid.forEach((c, i) => { c.n = shuffled[i]; });
      }
    }
    return { seed, size, shape, deal, ...(placement === undefined ? {} : { numbers: chosen }), cells, ports, roads: [], houses: [] };
  }
  // What lies behind the island: today's hills (''), and the shores picked on 2026-12-25 (design/round66). One is drawn when a game begins (map.back) and belongs to that game.
  const backs = ['', 'fjord', 'autumn', 'peaks', 'south', 'heath'];
  // An island drawn by an older version may name pictures that are gone (until 0.3.0 there were five mountains): it gets one of today's.
  const fresh = map => { for (const c of map.cells) if (c.v >= LOOKS[c.t]) c.v %= LOOKS[c.t]; return map; };
  root.OstojaMap = { COLOURS, make, fresh, backs, SIZES, SHAPES, NUMBER_PLACEMENT, numberPlacement, STEP, pips };
})(globalThis);
