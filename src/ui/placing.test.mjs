// Pieces on their way to the board: the land stands still, nothing is lost, and the end is the finished board. Draws real pictures, so it needs @napi-rs/canvas like tools/render.mjs.
import test from 'node:test'; import assert from 'node:assert/strict'; import { stand, frame, pixels, art } from '../../design/round26/stand.mjs';
const M = OstojaMoves, B = OstojaBoard, W = 105, mine = () => 1, bot = () => 2, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .05, SEEDS = [4, 9, 23];
const setup = seed => { const map = OstojaMap.make({ seed, size: 'srednia' }), g = M.graph(map), corners = [...g.corners.values()], quay = c => map.ports.some(p => M.ENDS[p.e].some(i => M.cornerId(p, i) === c.id)), has = (c, ...t) => t.every(k => c.cells.some(x => x.t === k)), free = corners.filter(c => c.cells.length === 3 && !quay(c)); return { map, g, corners, free, hill: free.find(c => has(c, 'gory')), wood: free.find(c => has(c, 'las') && !has(c, 'gory')), port: corners.filter(quay) }; };
const copy = c => pixels(c).slice(), diff = (a, b, w, skip, limit = 0) => { let n = 0; for (let i = 0; i < a.length; i += 4) { const p = i / 4; if (skip?.(p % w, p / w | 0)) continue; for (let k = 0; k < 4; k++) if (Math.abs(a[i + k] - b[i + k]) > limit) { n++; break; } } return n; };
const inside = (o, s, more = 0) => { const b = { x: (o.x - more) * s - 2, y: (o.y - more) * s - 2, r: (o.x + o.w + more) * s + 2, b: (o.y + o.h + more) * s + 2 }; return (x, y) => x >= b.x && x <= b.r && y >= b.y && y <= b.b; };
let clock = 0; const playAll = S => { let n = 0; while (S.P.busy) { frame(clock += 40); assert.ok(++n < 400, 'never ends'); } return n; };

for (const seed of SEEDS) test(`seed ${seed}: beside mountain and forest not one pixel of the land changes, before, in every frame and after`, () => {
  const T = setup(seed); let frames = 0; for (const at of [T.hill, T.wood]) {
    const S = stand(T.map, { W }), w = S.land.width; let map = T.map;
    for (const kind of ['wies', 'miasto']) {
      const was = copy(S.land), lamps = copy(S.lights), next = M.build(map, 0, kind, at); assert.ok(S.set(next, mine)); const o = S.P.list[0], box = inside(o.box, S.s0), lbox = inside(o.box, S.s0 / 2); assert.equal(o.kind, kind === 'wies' ? 'village' : 'town'); assert.ok(o.box.w < W * 1.1 && o.box.h < W * 1.3, 'a small box');
      const [q] = [o], home = q.house, rim = 3 / S.s0;
      while (S.P.busy) { frame(clock += 60); if (!S.P.busy) break; frames++; assert.equal(diff(was, pixels(S.land), w), 0, 'the board itself is not touched before the end'); assert.equal(diff(lamps, pixels(S.lights), S.lights.width, lbox), 0); 
        const c = S.over[0]; assert.equal(S.over.length, 1);      // where the small canvas is empty the land is seen; where it is not, only the piece may be: nothing of it lies outside the space the piece flies through
        const a = q.all, wide = home.w * 1.35 + .2 * W; const p = pixels(c), s = c.width / a.w; for (let i = 3; i < p.length; i += 4) if (p[i] > 3) { const x = a.x + (i >> 2) % c.width / s; assert.ok(Math.abs(x - home.x) < wide, `${kind}: something moves ${Math.round(x - home.x)} px beside the piece`); } }
      const now = copy(S.land); assert.equal(diff(was, now, w, box), 0, 'outside its box'); assert.ok(diff(was, now, w, (x, y) => !box(x, y), 12) > 100, 'the piece stands');
      // inside the box: beside the picture of the house and the trodden ground the land is the same, too
      const k = kind === 'wies' ? [.19, .085, .05] : [.29, .14, .1], u = W * home.z, own = (x, y) => { x /= S.s0; y /= S.s0; return Math.abs(x - home.x) < home.w / 2 + rim && y > home.y - home.h - rim && y < home.y + rim || ((x - home.x) / (k[0] * u + rim)) ** 2 + ((y - home.y + k[2] * u) / (k[1] * u + rim)) ** 2 < 1; };
      assert.ok(diff(was, now, w, own, 14) < 12, `only the house itself is new: ${diff(was, now, w, own, 14)} pixels differ`); map = next; assert.equal(S.over.length, 0);
    }
    const fresh = S.full(); assert.ok(diff(pixels(S.land), pixels(fresh.land), w, null, 24) < 60, 'the same board as one drawn anew');
  } assert.ok(frames > 40);
});
test('road, harbour and walled harbour: nothing outside their own box, and the end is the board drawn anew', () => {
  const T = setup(4), edge = [...T.g.edges.values()].find(e => [e.a, e.b].includes(T.wood.id)), v = M.build(T.map, 1, 'wies', T.wood);
  for (const [kind, a, b] of [['road', v, M.build(v, 1, 'droga', edge)], ...T.port.slice(0, 5).flatMap(p => { const x = M.build(T.map, 2, 'wies', p); return [['port', T.map, x], ['walls', x, M.build(x, 2, 'miasto', p)]]; })]) {
    const S = stand(a, { W }), was = copy(S.land), w = S.land.width; assert.ok(S.set(b, mine)); const o = S.P.list[0], box = inside(o.box, S.s0); assert.equal(o.kind, kind); while (S.P.busy) { frame(clock += 90); if (S.P.busy) assert.equal(diff(was, pixels(S.land), w), 0); }
    assert.equal(diff(was, pixels(S.land), w, box), 0, kind); const n = diff(pixels(S.land), pixels(S.full().land), w, null, 24); assert.ok(n < 60, `${kind}: ${n} pixels are not as on a new board`);
  }
});
test('no jump: the last frame over the old board is the new board, by day and by night', () => {
  const T = setup(4), v = M.build(T.map, 0, 'wies', T.hill); for (const [a, b] of [[T.map, v], [v, M.build(v, 0, 'miasto', T.hill)]]) for (const hour of [11, 23]) { const S = stand(a, { W }); S.set(b, mine); frame(clock); const o = S.P.list[0]; frame(clock += 10); frame(clock += o.ms - .5); assert.ok(S.P.busy); const seen = copy(S.see(hour)); frame(clock += 1); assert.ok(!S.P.busy); const n = diff(seen, pixels(S.see(hour)), S.land.width, null, 4); assert.ok(n < 25, `${n} pixels jump`); }
});
test('many at once: everything plays, touching pieces one after the other, nothing is lost', () => {
  const T = setup(4), S = stand(T.map, { W }), far = T.free.filter(c => Math.hypot(c.x - T.hill.x, c.y - T.hill.y) > 2)[0], e = [...T.g.edges.values()].find(e => [e.a, e.b].includes(T.hill.id)); let m = M.build(T.map, 0, 'wies', T.hill); m = M.build(m, 0, 'droga', e); m = M.build(m, 1, 'wies', far);
  assert.ok(S.set(m, bot)); assert.equal(S.P.list.length, 3); frame(clock); frame(clock); assert.equal(S.over.length, 2, 'two that do not touch run together, the third waits'); const land = copy(S.land); assert.equal(S.P.shown(S.spec).houses.length, 0); assert.equal(S.P.shown(S.spec).roads.length, 0);
  frame(clock += 30); m = M.build(m, 0, 'miasto', T.hill); assert.ok(S.set(m, bot), 'a town for a village that has not even landed'); assert.equal(S.P.list.length, 4); assert.equal(S.P.shown(S.spec).houses.length, 0); assert.equal(diff(land, pixels(S.land), S.land.width), 0);
  playAll(S); assert.equal(S.over.length, 0); assert.equal(S.done, 1); assert.deepEqual(S.P.shown(S.spec), S.spec); const n = diff(pixels(S.land), pixels(S.full().land), S.land.width, null, 24); assert.ok(n < 90, `${n} pixels are not as on a new board`);
});
test('people at full speed, bots twice as fast, and not at all with less motion or when nobody looks', () => {
  const T = setup(4), next = M.build(T.map, 0, 'wies', T.hill), long = speed => { const S = stand(T.map, { W }); assert.ok(S.set(next, speed)); frame(clock); frame(clock += 5); const from = clock; while (S.P.busy) frame(clock += 5); return clock - from; };
  assert.ok(Math.abs(long(mine) - 720) <= 5); assert.ok(Math.abs(long(bot) - 360) <= 5); const S = stand(T.map, { W }); assert.equal(S.set(next, () => 0), false); assert.equal(stand(T.map, { W }).set(next), false); document.hidden = true; assert.equal(stand(T.map, { W }).set(next, mine), false); document.hidden = false; assert.ok(!S.P.busy);
});
test('stopped in the middle: the canvas goes and the caller hears which pieces it has to draw', () => { const T = setup(4), S = stand(T.map, { W }); S.set(M.build(T.map, 0, 'wies', T.hill), mine); frame(clock); frame(clock += 100); assert.equal(S.over.length, 1); const l = S.P.stop(); assert.equal(l.length, 1); assert.equal(l[0].kind, 'wies'); assert.equal(S.over.length, 0); assert.ok(!S.P.busy); frame(clock += 100); assert.equal(S.over.length, 0); });
test('at the closest zoom the sharp pieces of the board get the new piece, none is thrown away', () => {
  const T = setup(4), sharp = 4, S = stand(T.map, { W, sharp }), [x, y] = S.L.to(S.F.ox + T.hill.x * W, S.F.oy + T.hill.y * W), t = 512 / sharp, i = Math.floor(x / t), j = Math.floor(y / t), list = [[0, 0], [1, 0], [0, -1], [-1, 0], [0, 1]].map(([a, b]) => S.tile((i + a) * t, (j + b) * t, t)), was = list.map(copy); S.set(M.build(T.map, 0, 'wies', T.hill), mine); const o = S.P.list[0]; frame(clock); assert.ok(Math.abs(S.over[0].width / o.all.w - sharp) < .01, 'as sharp as they are'); playAll(S); assert.equal(S.dropped, 0); assert.equal(S.tiles.size, 5);
  let changed = 0; list.forEach((c, k) => { const box = inside({ ...o.box, x: o.box.x - c.at[0], y: o.box.y - c.at[1] }, sharp); assert.equal(diff(was[k], pixels(c), c.width, box), 0); changed += diff(was[k], pixels(c), c.width, null, 12); const again = S.tile(...c.at, t); assert.ok(diff(pixels(c), pixels(again), c.width, null, 30) < 80); }); assert.ok(changed > 500);
});
