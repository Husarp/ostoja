// What may be built where, what it costs and what a field pays. Pure data, no screen code. Numbers come from "Rules draft 2" in PLAN.md.
(root => {
  const GOODS = ['las', 'gory', 'glina', 'zboze', 'owce'], COST = { droga: { las: 1, gory: 1 }, wies: { las: 1, glina: 1, owce: 1, zboze: 1 }, miasto: { gory: 3, zboze: 2 }, rycerz: { gory: 1, zboze: 1, owce: 2 }, karta: { las: 1, zboze: 1, owce: 1 } }, POINTS = { wies: 1, miasto: 2 };
  // The sets of costs a game can be made with. COST is the one of the games before there was a choice. What a game really costs lies in its state: OstojaRules.cost(s).
  const COSTS = { klasyczne: { ...COST, droga: { las: 1, glina: 1 }, karta: { gory: 1, zboze: 1, owce: 1 } }, ostoja: COST };
  const C = [[0, -.36], [.5, -.18], [.5, .18], [0, .36], [-.5, .18], [-.5, -.18]], ENDS = { NE: [0, 1], E: [1, 2], SE: [2, 3], SW: [3, 4], W: [4, 5], NW: [5, 0] };
  const at = (c, i) => [c.q / 2 + .5 + C[i][0], c.r * .54 + .36 + C[i][1]], id = p => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`, cornerId = (c, i) => id(at(c, i)), edgeId = (c, e) => { const [a, b] = ENDS[e].map(i => at(c, i)); return id([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); };
  function graph(map) {      // every corner and edge once, with its neighbours
    const corners = new Map(), edges = new Map();
    for (const c of map.cells) {
      for (let i = 0; i < 6; i++) { const [x, y] = at(c, i), k = id([x, y]); if (!corners.has(k)) corners.set(k, { id: k, x, y, q: c.q, r: c.r, c: i, cells: [], edges: [] }); corners.get(k).cells.push(c); }
      for (const e of Object.keys(ENDS)) { const k = edgeId(c, e); if (edges.has(k)) continue; const [a, b] = ENDS[e].map(i => cornerId(c, i)), p = corners.get(a), q = corners.get(b); edges.set(k, { id: k, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, q: c.q, r: c.r, e, a, b }); p.edges.push(k); q.edges.push(k); }
    }
    return { corners, edges };
  }
  function owners(map) { return { house: new Map(map.houses.map(h => [cornerId(h, h.c), h])), road: new Map(map.roads.map(r => [edgeId(r, r.e), r])) }; }
  // Places where this player may build. first = the villages everyone places before the first turn.
  function places(map, team, kind, { first = false, from = null, g = graph(map) } = {}) {
    const { house, road } = owners(map), mine = k => road.get(k)?.team === team;
    if (kind === 'miasto') return [...g.corners.values()].filter(c => house.get(c.id)?.team === team && house.get(c.id).kind === 'wies');
    if (kind === 'wies') return [...g.corners.values()].filter(c => !house.has(c.id) && c.edges.every(k => { const e = g.edges.get(k); return !house.has(e.a === c.id ? e.b : e.a); }) && (first || c.edges.some(mine)));
    if (kind === 'droga') return [...g.edges.values()].filter(e => !road.has(e.id) && [e.a, e.b].some(k => { if (from) return k === from; const h = house.get(k); return h ? h.team === team : g.corners.get(k).edges.some(mine); }));
    return [];
  }
  function build(map, team, kind, place) {      // returns a new map; the old one stays as it was
    if (kind === 'droga') return { ...map, roads: [...map.roads, { q: place.q, r: place.r, e: place.e, team }] };
    const rest = map.houses.filter(h => cornerId(h, h.c) !== place.id); return { ...map, houses: [...rest, { q: place.q, r: place.r, c: place.c, kind, v: kind === 'miasto' ? [0, 3][team % 2] : 1 + team % 2, team }] };
  }
  const missing = (hand, cost) => Object.entries(cost).flatMap(([k, n]) => (hand[k] || 0) < n ? [[k, n - (hand[k] || 0)]] : []), canPay = (hand, cost) => !missing(hand, cost).length, pay = (hand, cost) => { const h = { ...hand }; for (const [k, n] of Object.entries(cost)) h[k] -= n; return h; };
  function harvest(map, roll, players, g = graph(map)) { const got = Array.from({ length: players }, () => ({})); for (const h of map.houses) for (const c of g.corners.get(cornerId(h, h.c)).cells) if (c.n === roll && c.t !== 'pust') got[h.team][c.t] = (got[h.team][c.t] || 0) + (h.kind === 'miasto' ? 2 : 1); return got; }
  const harbours = (map, team) => { const { house } = owners(map); return map.ports.filter(p => ENDS[p.e].some(i => house.get(cornerId(p, i))?.team === team)); };
  const rate = (map, team, good) => Math.min(4, ...harbours(map, team).filter(p => !p.good || p.good === good).map(p => p.rate));      // the bank takes 4, harbours 3 or 2
  const points = (map, team, worth = POINTS) => map.houses.filter(h => h.team === team).reduce((s, h) => s + worth[h.kind], 0) + (worth.port ? worth.port * harbours(map, team).length : 0);      // worth: OstojaRules.worth(s), a game may have values of its own
  root.OstojaMoves = { GOODS, COST, COSTS, POINTS, ENDS, graph, places, build, missing, canPay, pay, harvest, harbours, rate, points, cornerId, edgeId, at };
})(globalThis);
