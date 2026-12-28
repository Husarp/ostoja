// Pieces on their way to the board: the land stands still, nothing is lost, and the end is the finished board. Draws real pictures, so it needs @napi-rs/canvas like tools/render.mjs.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync } from 'node:fs'; import { createRequire } from 'node:module'; import { setFlagsFromString } from 'node:v8'; import { runInNewContext } from 'node:vm'; import { stand as board, frame, pixels, art, big } from '../../design/round26/stand.mjs';
await import('../test-fixtures/harbour-sizes.js');
{ const { loadImage } = createRequire(process.env.CANVAS_DIR || '/tmp/os/node/')('@napi-rs/canvas'), dir = new URL('../../design/round39/', import.meta.url).pathname; for (const [d, to] of [['parts', art], ['big', big]]) for (const f of readdirSync(dir + d)) { const n = f.slice(0, -5), i = to[n] = await loadImage(`${dir}${d}/${f}`); if (to === art) OSTOJA_PARTS[n] = [i.width, i.height]; } }      // the village
const M = OstojaMoves, B = OstojaBoard, W = 105, mine = () => 1, bot = () => 2, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .05, SEEDS = [4, 9, 23];
const setup = seed => { const map = OstojaMap.make({ seed, size: 'srednia' }), g = M.graph(map), corners = [...g.corners.values()], quay = c => map.ports.some(p => M.ENDS[p.e].some(i => M.cornerId(p, i) === c.id)), has = (c, ...t) => t.every(k => c.cells.some(x => x.t === k)), free = corners.filter(c => c.cells.length === 3 && !quay(c)); return { map, g, corners, free, hill: free.find(c => has(c, 'gory')), wood: free.find(c => has(c, 'las') && !has(c, 'gory')), port: corners.filter(quay) }; };
const copy = c => pixels(c).slice(), diff = (a, b, w, skip, limit = 0) => { let n = 0; for (let i = 0; i < a.length; i += 4) { const p = i / 4; if (skip?.(p % w, p / w | 0)) continue; for (let k = 0; k < 4; k++) if (Math.abs(a[i + k] - b[i + k]) > limit) { n++; break; } } return n; };
const inside = (o, s, more = 0) => { const b = { x: (o.x - more) * s - 2, y: (o.y - more) * s - 2, r: (o.x + o.w + more) * s + 2, b: (o.y + o.h + more) * s + 2 }; return (x, y) => x >= b.x && x <= b.r && y >= b.y && y <= b.b; };
// The canvases live outside node's own memory, so it does not see how much they hold and never cleans up in time: this file grew to 6-9 GB.
setFlagsFromString('--expose_gc'); const sweep = runInNewContext('gc'), breath = () => new Promise(ok => setImmediate(ok)), stand = async (...a) => { sweep(); await breath(); return board(...a); };      // what the sweep found is only given back between two turns of the event loop
let clock = 0; const playAll = S => { let n = 0; while (S.P.busy) { frame(clock += 40); assert.ok(++n < 400, 'never ends'); } return n; };

for (const seed of SEEDS) test(`seed ${seed}: beside mountain and forest not one pixel of the land changes, before, in every frame and after`, async () => {
  const T = setup(seed); let frames = 0; for (const at of [T.hill, T.wood]) {
    const S = await stand(T.map, { W }), w = S.land.width; let map = T.map;
    for (const kind of ['wies', 'miasto']) {
      const was = copy(S.land), lamps = copy(S.lights), next = M.build(map, 0, kind, at); assert.ok(S.set(next, mine)); const o = S.P.list[0], box = inside(o.box, S.s0), lbox = inside(o.box, S.s0 / 2); assert.equal(o.kind, kind === 'wies' ? 'village' : 'town'); assert.ok(o.box.w < W * 1.1 && o.box.h < W * 1.3, 'a small box');
      const [q] = [o], home = q.house, rim = 3 / S.s0;
      while (S.P.busy) { frame(clock += 60); if (!S.P.busy) break; frames++; assert.equal(diff(was, pixels(S.land), w), 0, 'the board itself is not touched before the end'); assert.equal(diff(lamps, pixels(S.lights), S.lights.width, lbox), 0); 
        const c = S.over[0]; assert.equal(S.over.length, 1);      // where the small canvas is empty the land is seen; where it is not, only the piece may be: nothing of it lies outside the space the piece flies through
        const a = q.all, wide = home.w * 1.35 + .2 * W; const p = pixels(c), s = c.width / a.w; for (let i = 3; i < p.length; i += 4) if (p[i] > 3) { const x = a.x + (i >> 2) % c.width / s; assert.ok(Math.abs(x - home.x) < wide, `${kind}: something moves ${Math.round(x - home.x)} px beside the piece`); } }
      const now = copy(S.land); assert.equal(diff(was, now, w, box), 0, 'outside its box'); assert.ok(diff(was, now, w, (x, y) => !box(x, y), 12) > 100, 'the piece stands');
      // inside the box: beside the picture of the house and the trodden ground the land is the same, too
      const k = kind === 'wies' ? [0, 0, 0] : [.29, .14, .1], u = W * home.z, own = (x, y) => { x /= S.s0; y /= S.s0; return Math.abs(x - home.x) < home.w / 2 + rim && y > home.y - home.h - rim && y < home.y + rim || ((x - home.x) / (k[0] * u + rim)) ** 2 + ((y - home.y + k[2] * u) / (k[1] * u + rim)) ** 2 < 1; };
      assert.ok(diff(was, now, w, own, 14) < 12, `only the house itself is new: ${diff(was, now, w, own, 14)} pixels differ`); map = next; assert.equal(S.over.length, 0);
    }
    const fresh = S.full(); assert.ok(diff(pixels(S.land), pixels(fresh.land), w, null, 24) < 60, 'the same board as one drawn anew');
  } assert.ok(frames > 40);
});
test('road, harbour and walled harbour: nothing outside their own box, and the end is the board drawn anew', async () => {
  const T = setup(4), edge = [...T.g.edges.values()].find(e => [e.a, e.b].includes(T.wood.id)), v = M.build(T.map, 1, 'wies', T.wood);
  for (const [kind, a, b] of [['road', v, M.build(v, 1, 'droga', edge)], ...T.port.slice(0, 5).flatMap(p => { const x = M.build(T.map, 2, 'wies', p); return [['port', T.map, x], ['walls', x, M.build(x, 2, 'miasto', p)]]; })]) {
    const S = await stand(a, { W }), was = copy(S.land), w = S.land.width; assert.ok(S.set(b, mine)); const o = S.P.list[0], box = inside(o.box, S.s0); assert.equal(o.kind, kind); while (S.P.busy) { frame(clock += 90); if (S.P.busy) assert.equal(diff(was, pixels(S.land), w), 0); }
    assert.equal(diff(was, pixels(S.land), w, box), 0, kind); const n = diff(pixels(S.land), pixels(S.full().land), w, null, 24); assert.ok(n < 60, `${kind}: ${n} pixels are not as on a new board`);
  }
});
test('no jump: the last frame over the old board is the new board, by day and by night', async () => {
  const T = setup(4), v = M.build(T.map, 0, 'wies', T.hill); for (const [a, b] of [[T.map, v], [v, M.build(v, 0, 'miasto', T.hill)]]) for (const hour of [11, 23]) { const S = await stand(a, { W }); S.set(b, mine); frame(clock); const o = S.P.list[0]; frame(clock += 10); frame(clock += o.ms - .5); assert.ok(S.P.busy); const seen = copy(S.see(hour)); frame(clock += 1); assert.ok(!S.P.busy); const n = diff(seen, pixels(S.see(hour)), S.land.width, null, 4); assert.ok(n < 60, `${n} pixels jump`); }
});
test('many at once: everything plays, touching pieces one after the other, nothing is lost', async () => {
  const T = setup(4), S = await stand(T.map, { W }), far = T.free.filter(c => Math.hypot(c.x - T.hill.x, c.y - T.hill.y) > 2)[0], e = [...T.g.edges.values()].find(e => [e.a, e.b].includes(T.hill.id)); let m = M.build(T.map, 0, 'wies', T.hill); m = M.build(m, 0, 'droga', e); m = M.build(m, 1, 'wies', far);
  assert.ok(S.set(m, bot)); assert.equal(S.P.list.length, 3); frame(clock); frame(clock); assert.equal(S.over.length, 2, 'two that do not touch run together, the third waits'); const land = copy(S.land); assert.equal(S.P.shown(S.spec).houses.length, 0); assert.equal(S.P.shown(S.spec).roads.length, 0);
  frame(clock += 30); m = M.build(m, 0, 'miasto', T.hill); assert.ok(S.set(m, bot), 'a town for a village that has not even landed'); assert.equal(S.P.list.length, 4); assert.equal(S.P.shown(S.spec).houses.length, 0); assert.equal(diff(land, pixels(S.land), S.land.width), 0);
  playAll(S); assert.equal(S.over.length, 0); assert.equal(S.done, 1); assert.deepEqual(S.P.shown(S.spec), S.spec); const n = diff(pixels(S.land), pixels(S.full().land), S.land.width, null, 24); assert.ok(n < 90, `${n} pixels are not as on a new board`);
});
test('people at full speed, bots twice as fast, and not at all with less motion or when nobody looks', async () => {
  const T = setup(4), next = M.build(T.map, 0, 'wies', T.hill), long = async speed => { const S = await stand(T.map, { W }); assert.ok(S.set(next, speed)); frame(clock); frame(clock += 5); const from = clock; while (S.P.busy) frame(clock += 5); return clock - from; };
  assert.ok(Math.abs(await long(mine) - 1450) <= 5); assert.ok(Math.abs(await long(bot) - 725) <= 5); const S = await stand(T.map, { W }); assert.equal(S.set(next, () => 0), false); assert.equal((await stand(T.map, { W })).set(next), false); document.hidden = true; assert.equal((await stand(T.map, { W })).set(next, mine), false); document.hidden = false; assert.ok(!S.P.busy);
});
test('stopped in the middle: the canvas goes and the caller hears which pieces it has to draw', async () => { const T = setup(4), S = await stand(T.map, { W }); S.set(M.build(T.map, 0, 'wies', T.hill), mine); frame(clock); frame(clock += 100); assert.equal(S.over.length, 1); const l = S.P.stop(); assert.equal(l.length, 1); assert.equal(l[0].kind, 'wies'); assert.equal(S.over.length, 0); assert.ok(!S.P.busy); frame(clock += 100); assert.equal(S.over.length, 0); });
test('at the closest zoom the sharp pieces of the board get the new piece, none is thrown away', async () => {
  const T = setup(4), sharp = 4, S = await stand(T.map, { W, sharp }), [x, y] = S.L.to(S.F.ox + T.hill.x * W, S.F.oy + T.hill.y * W), t = 512 / sharp, i = Math.floor(x / t), j = Math.floor(y / t), list = [[0, 0], [1, 0], [0, -1], [-1, 0], [0, 1]].map(([a, b]) => S.tile((i + a) * t, (j + b) * t, t)), was = list.map(copy); S.set(M.build(T.map, 0, 'wies', T.hill), mine); const o = S.P.list[0]; frame(clock); assert.ok(Math.abs(S.over[0].width / o.all.w - sharp) < .01, 'as sharp as they are'); playAll(S); assert.equal(S.dropped, 0); assert.equal(S.tiles.size, 5);
  let changed = 0; list.forEach((c, k) => { const box = inside({ ...o.box, x: o.box.x - c.at[0], y: o.box.y - c.at[1] }, sharp); assert.equal(diff(was[k], pixels(c), c.width, box), 0); changed += diff(was[k], pixels(c), c.width, null, 12); const again = S.tile(...c.at, t); assert.ok(diff(pixels(c), pixels(again), c.width, null, 30) < 80); }); assert.ok(changed > 500);
});
// ---- the village inside its palisade (review "Villages", 1F and 4C)
const VIEWS = [{}, { tilt: .12, bend: 0, roll: 0, high: 1.20 }];      // the plain map, and the view of the game (src/ui/view.js, LOOK)
test('the middle of the palisade lies exactly on the corner, also by the sea and in another view', async () => {
  // the outermost stakes on the ground, measured by hand in design/round39/big: left x, right x, the widest place y
  const RINGS = { wies1: [37.5, 265, 101], wies2: [40.5, 250, 99], wies3: [47.5, 256.5, 110] }, seen = new Set(); let many = 0;
  for (const look of VIEWS) for (const seed of SEEDS) { const T = setup(seed), map = { ...T.map, ...look }, S = await stand(map, { W, soft: 1 }), quay = new Set(T.port.map(c => c.id)), size = OSTOJA_PARTS;
    for (const c of T.corners) { if (quay.has(c.id)) continue; const h = M.build(map, 0, 'wies', c).houses[0], at = B.home(map.cells, h), [pw, ph] = size[`${at.name}-0`], [l, r, y] = RINGS[at.name], big0 = big[`${at.name}-0`], z = S.L.small(S.F.oy + at.y * W) ** .8 * W / 320, [px, py] = S.L.to(S.F.ox + at.x * W, S.F.oy + at.y * W), [cx, cy] = S.L.to(S.F.ox + c.x * W, S.F.oy + c.y * W);
      const x0 = px - at.ax * pw * z, y0 = py - at.ay * ph * z, mx = x0 + (l + r) / 2 / big0.width * pw * z, my = y0 + y / big0.height * ph * z; assert.ok(Math.hypot(mx - cx, my - cy) < .01 * W, `${at.name} at ${c.id}: ${Math.hypot(mx - cx, my - cy)} px off`); seen.add(`${at.name}${c.cells.length}`); many++; } }
  assert.ok(many > 300); for (const n of ['wies11', 'wies12', 'wies13', 'wies21', 'wies22', 'wies23', 'wies33']) assert.ok(seen.has(n), n);
});
test('drawn there, too: what a village changes on the board is its picture around the corner; no neighbour, number or harbour is touched', async () => {
  const T = setup(4), w0 = OSTOJA_PARTS, coast = T.corners.filter(c => c.cells.length < 3 && !T.port.includes(c)); for (const c of [T.hill, T.wood, coast[0], coast.at(-1)]) for (const look of VIEWS) {
    const S = await stand({ ...T.map, ...look }, { W, soft: 2 }), was = copy(S.land), next = M.build(S.spec, 0, 'wies', c), now = pixels(S.full(next).land), w = S.land.width, b = [1e9, 1e9, 0, 0]; for (let i = 0; i < was.length; i += 4) if ([0, 1, 2].some(k => Math.abs(was[i + k] - now[i + k]) > 24)) { const x = i / 4 % w, y = i / 4 / w | 0; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    const at = B.home(S.spec.cells, next.houses[0]), [pw, ph] = w0[`${at.name}-0`], z = S.L.small(S.F.oy + at.y * W) ** .8 * W / 320 * S.s0, [cx, cy] = S.L.to(S.F.ox + c.x * W, S.F.oy + c.y * W).map(v => v * S.s0), want = [cx - at.ax * pw * z, cy - at.ay * ph * z, cx + (1 - at.ax) * pw * z, cy + (1 - at.ay) * ph * z]; want.forEach((v, i) => assert.ok(i < 2 ? b[i] > v - 3 && b[i] < v + 8 : b[i] < v + 3 && b[i] > v - 8, `side ${i}: ${b[i]} instead of ${v}`));
  }
});
test('first the rocks and trees around, then the huts one after another, then the palisade; it ends as the standing picture, also over the sea', async () => {
  const T = setup(4), coast = T.corners.filter(c => c.cells.length === 1 && !T.port.includes(c)).sort((a, b) => b.y - a.y)[0]; for (const c of [T.hill, T.wood, coast]) {
    const S = await stand(T.map, { W }), land = copy(S.land); S.set(M.build(T.map, 0, 'wies', c), mine); frame(clock); const o = S.P.list[0]; frame(clock += 1); const t0 = clock, h = o.house, part = OstojaPlacing.village, box = o.all, s = S.s0;
    const drawn = (fx, fy) => { const c = S.over[0], x = Math.round((h.x + (fx / 10 - .5) * h.w - box.x) * s), y = Math.round((h.y + (fy / 10 - 1) * h.h - box.y) * s); return pixels(c, x, y, 1, 1)[3]; }, at = t => { frame(clock = t0 + t); }, HUTS = { wies1: [[5.8, 2], [2.9, 3.4], [8, 3.3], [4.8, 5.2], [6.6, 5.5]], wies2: [[5.4, 2], [2.8, 3.5], [7.2, 3.6], [4.2, 5.2], [6, 5.4]], wies3: [[5.8, 2], [3, 3.5], [7.8, 3.6], [4.8, 5.2], [6.5, 5.4]] }[h.name], STAKE = { wies1: [2.6, 7], wies2: [2.4, 6.6], wies3: [2.6, 6.7] }[h.name];
    assert.equal(part.ms, 1450);
    const spot = (fx, fy) => { const c = S.over[0], x = Math.round((h.x + (fx / 10 - .5) * h.w - box.x) * s), y = Math.round((h.y + (fy / 10 - 1) * h.h - box.y) * s); return pixels(c, x - 1, y - 1, 3, 3).slice(); }, off = (a, b) => a.reduce((n, v, k) => n + Math.abs(v - b[k]), 0) / a.length; at(1310); const SEEN = HUTS.filter(p => drawn(...p) > 230), end = SEEN.map(p => spot(...p)), stake = spot(...STAKE), there = () => SEEN.filter((p, k) => off(spot(...p), end[k]) < 3).length;
    assert.ok(SEEN.length > 2, 'not behind the number'); at(228); { const [x, y] = { wies1: [.8, 6.4], wies2: [1.3, 3.4], wies3: [1, 5] }[h.name]; assert.ok(drawn(x, y) > 225, `${h.name}: rocks and trees are there before the huts: ${drawn(x, y)}`); } assert.equal(there(), 0, 'no hut yet'); let had = 0; for (const t of [240, 400, 560, 690, 815]) { at(t); const n = there(); assert.ok(n <= Math.ceil((t - 230) / 125) && n >= had, `${h.name} at ${t}: ${n} huts`); had = n; }
    at(905); assert.ok(off(spot(...STAKE), stake) > 8, 'no palisade yet'); at(1065); assert.equal(there(), SEEN.length);
    { at(1310); const before = copy(S.see(11)); at(1449); const n = diff(before, pixels(S.see(11)), S.land.width, null, 40); assert.ok(n < 60, `${h.name}: ${n} pixels change once everything stands`); }
    assert.equal(diff(land, pixels(S.land), S.land.width), 0); at(1449.5); const seen = copy(S.see(11)); at(1450); assert.ok(!S.P.busy); const n = diff(seen, pixels(S.see(11)), S.land.width, null, 6); assert.ok(n < 40, `${h.name}: ${n} pixels jump`);
  }
});
test('a town for a village by the sea: nothing of the village stays over the water', async () => {
  const T = setup(4); for (const c of T.corners.filter(c => c.cells.length < 3 && !T.port.includes(c)).slice(0, 3)) { const v = M.build(T.map, 0, 'wies', c), S = await stand(v, { W }), empty = pixels(S.full({ ...S.spec, houses: [] }).land).slice(); S.set(M.build(v, 0, 'miasto', c), mine); frame(clock); const o = S.P.list[0], box = inside(o.was ? { x: o.was.x - o.was.w / 2, y: o.was.y - o.was.h, w: o.was.w, h: o.was.h } : o.box, S.s0, -2); const left = diff(pixels(S.land), empty, S.land.width, (x, y) => !box(x, y), 40); assert.ok(left < 30, `${left} pixels of it are left`); while (S.P.busy) frame(clock += 60); assert.ok(diff(pixels(S.land), pixels(S.full().land), S.land.width, null, 24) < 60); }
});
test('a town for a village: its houses stand inside the wall before the tower comes', async () => {
  const T = setup(4), v = M.build(T.map, 0, 'wies', T.hill), S = await stand(v, { W }); S.set(M.build(v, 0, 'miasto', T.hill), mine); frame(clock); const o = S.P.list[0], h = o.house; frame(clock += 1); frame(clock += 530); const box = inside({ x: h.x - h.w * .3, y: h.y - h.h * .5, w: h.w * .6, h: h.h * .3 }, S.s0), seen = copy(S.see(11)); while (S.P.busy) frame(clock += 60);
  const other = (x, y) => !box(x, y), n = diff(seen, pixels(S.see(11)), S.land.width, other, 40); assert.ok(n < 120, `${n} pixels between the walls are not there yet`);
});
test('the Worker is not ready yet: the piece is drawn here, arrives and leaves nothing over the board', async () => {
  const T = setup(4), S = await stand(T.map, { W, away: () => false }); S.set(M.build(T.map, 0, 'wies', T.hill), mine); playAll(S); await breath(); assert.equal(S.over.length, 0);
});
