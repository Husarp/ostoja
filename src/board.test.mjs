import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { readdirSync, readFileSync } from 'node:fs'; import './errors.js'; import './map.js'; import './roads.js'; import './beach.js'; import './board.js'; import './scene.js'; import '../design/round10/page/parts.js';
const all = Array.from({ length: 60 }, (_, i) => OstojaBoard.settle(OstojaMap.make({ seed: i + 1, size: ['srednia', 'duza', 'ogromna'][i % 3] }), 4)), { corner, ENDS } = OstojaBoard, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
test('light: day is bright, night is dark, no jumps', () => { const L = OstojaScene.light; assert.equal(L(12).night, 0); assert.equal(L(1).night, 1); for (let h = 0; h < 24; h += .05) assert.ok(Math.abs(L(h).night - L(h + .05).night) < .06 && Math.abs(L(h).glow - L(h + .05).glow) < .06); });
test('sun by day, moon by night', () => { const { bodies } = OstojaScene; assert.equal(bodies(12).sun.seen, 1); assert.equal(bodies(1).sun.seen, 0); assert.equal(bodies(1).moon.seen, 1); assert.equal(bodies(12).moon.seen, 0); });
test('nothing in the sky clicks: every part changes in tiny steps all day long', () => { const { light, bodies } = OstojaScene, all = h => { const L = light(h), b = bodies(h); return { glow: L.glow, night: L.night, sun: b.sun.seen, moon: b.moon.seen, sunPath: b.sunPath, moonPath: b.moonPath, ...Object.fromEntries([...L.top, ...L.low].map((v, i) => ['c' + i, v / 255])) }; }; let a = all(0); for (let h = .02; h <= 24.0001; h += .02) { const b = all(h % 24); for (const k in b) assert.ok(Math.abs(a[k] - b[k]) < .035, `${k} jumps at ${h.toFixed(2)}`); a = b; } });
test('every field has a picture', () => { for (const s of all) for (const c of s.cells) assert.ok(OSTOJA_PARTS[`${c.t}${c.v}`], c.t + c.v); });
test('example settlements: never too close, one road per edge', () => { for (const s of all) { for (const [i, a] of s.houses.entries()) for (const b of s.houses.slice(i + 1)) assert.ok(near(corner(a, a.c), corner(b, b.c)) > .5); const at = s.roads.map(r => { const [a, b] = ENDS[r.e].map(i => corner(r, i)); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }); for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) assert.ok(near(a, b) > .05); } });
test('a harbour belongs to whoever lives at its end', () => { const m = OstojaMap.make({ seed: 2 }), p = m.ports[0]; assert.equal(OstojaBoard.owner(m, p), undefined); m.houses.push({ q: p.q, r: p.r, c: ENDS[p.e][1], kind: 'wies', v: 1, team: 3 }); assert.equal(OstojaBoard.owner(m, p), 3); });
test('tapping stays right on a bent island: there and back is the same place, and the back only sinks, never folds', () => { for (const s of all.slice(0, 9)) for (const look of [{}, { tilt: .18, bend: .05 }, { tilt: .26, bend: .10, roll: .42 }, { tilt: .34, bend: .16, roll: .68 }]) { const W = 90, L = OstojaBoard.lens(look, W, 60, 220, 1200, 1180, s.cells); let last = -1e9; for (const c of [...s.cells].sort((a, b) => a.r - b.r)) for (let i = 0; i < 6; i++) { const [x, y] = corner(c, i), p = [60 + x * W, 220 + y * W], q = L.from(...L.to(...p)); assert.ok(near(p, q) < .05, `${p} came back as ${q}`); } for (let y = 150; y < 1100; y += 5) { const v = L.to(600, y)[1]; assert.ok(v > last); last = v; } } });
test('every barren field, free harbour and find on a beach has its picture', () => { for (const n of ['pust0', 'pust1', 'pust2', 'pust3', ...['a', 'b', 'c'].flatMap(k => [`port${k}-n`, `port${k}-n-l`]), 'rzecz0', 'rzecz19', 'droga-ziemia', 'droga-pobocze']) assert.ok(OSTOJA_PARTS[n], n); const seen = new Set(all.flatMap(s => s.cells.filter(c => c.t === 'pust').map(c => c.v))); assert.equal(seen.size, 4); });
test('the walled harbour stands on the same pier as the free one', () => { for (const e of Object.keys(ENDS)) { const p = { q: 4, r: 4, e }, a = OstojaBoard.dock(p), b = OstojaBoard.dock(p, 2, true), left = d => d.ax * OSTOJA_PARTS[d.name][0]; assert.ok(Math.abs(left(a) - left(b)) < 3, `${e}: ${left(a)} ${left(b)}`); } });
// ---- the real pictures (needs @napi-rs/canvas, like tools/render.mjs): drawn in steps, or patched by the app's view (src/ui/view.js), it must be the same picture as drawn in one go
const napi = (() => { try { return createRequire(process.env.CANVAS_DIR || '/tmp/os/node/')('@napi-rs/canvas'); } catch { return null; } })(), skip = !napi && 'no @napi-rs/canvas';
const pixels = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data, differ = (a, b, limit = 0) => { const p = pixels(a), q = pixels(b); assert.equal(p.length, q.length); let n = 0; for (let i = 0; i < p.length; i += 4) { let d = Math.abs(p[i + 3] - q[i + 3]); for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(p[i + k] * p[i + 3] - q[i + k] * q[i + 3]) / 255); if (d > limit) n++; } return n; };
let loaded; const pictures = () => loaded ??= (async () => {
  const node = () => ({ dataset: {}, style: { setProperty() {} }, classList: { toggle() {} }, children: [], innerHTML: '', addEventListener() {}, append(...c) { for (const x of c) { x.parentNode = this; this.children.push(x); } }, replaceChildren(...c) { this.children = []; this.append(...c); }, insertBefore(c) { c.parentNode = this; this.lit ??= c; }, remove() { const p = this.parentNode; if (p) p.children = p.children.filter(x => x !== this); this.parentNode = null; }, get firstChild() { return this.children[0]; } });
  const canvas = (w = 300, h = 150) => { const c = napi.createCanvas(w, h), n = node(); c.style = n.style; c.remove = n.remove; return c; };
  Object.assign(globalThis, { document: { createElement: t => t === 'canvas' ? canvas() : node() }, addEventListener() {}, devicePixelRatio: 2.625 }); await import('./sea.js'); await import('./sky.js'); await import('./ui/moves.js'); await import('./ui/easel.js'); await import('./ui/view.js');
  const dir = new URL('../design/round10/page/parts/', import.meta.url).pathname, shore = new URL('../design/round28/parts/', import.meta.url).pathname, art = Object.fromEntries(await Promise.all([...readdirSync(dir).map(f => dir + f), ...readdirSync(dir + '../../../round17/sky-parts/').map(f => dir + '../../../round17/sky-parts/' + f), ...readdirSync(shore).filter(f => f.startsWith('pl-') || f === 'brzeg-jasna.webp').map(f => shore + f), ...readdirSync(shore + '../../round39/parts/').map(f => shore + '../../round39/parts/' + f)].filter(f => f.endsWith('.webp')).map(async f => [f.split('/').at(-1).slice(0, -5), await napi.loadImage(f)])));
  for (const n in art) if (n.startsWith('pl-') || n.startsWith('brzeg-')) { const k = n.startsWith('pl-') ? 2 : 1; OSTOJA_PARTS[n] = [art[n].width / k, art[n].height / k]; } else if (n.startsWith('wies')) OSTOJA_PARTS[n] = [art[n].width, art[n].height];
  const screen = () => { const box = node(), kids = Array.from({ length: 7 }, node); kids[1].append(canvas(), node(), canvas()); kids[1].children[1].append(canvas(), canvas()); kids[2] = canvas(); Object.assign(box, { offsetWidth: 360, offsetHeight: 740, getBoundingClientRect: () => ({ left: 0, top: 0, width: 360 }) }); Object.defineProperty(box, 'children', { get: () => kids }); const off = new AbortController(), V = OstojaView.create(box, art, { tap() {}, safe: () => ({ top: 44, bottom: 146 }), signal: off.signal });
    const soft = () => kids[3].children.filter(c => c.getContext); return { V, off, top: kids[6], soft, get sharp() { return { children: kids[3].children.filter(c => !c.getContext).flatMap(c => c.children) }; }, get land() { return soft().at(-1); }, get lights() { return box.lit; } }; };
  return { art, screen };
})();
const built = () => { const M = OstojaMoves, map = OstojaBoard.settle(OstojaMap.make({ seed: 9, size: 'srednia', deal: 'losowy' }), 4), g = M.graph(map), corners = [...g.corners.values()], quay = c => map.ports.some(p => ENDS[p.e].some(i => M.cornerId(p, i) === c.id)), free = c => !map.houses.some(h => near(corner(h, h.c), [c.x, c.y]) < 1.2);
  const inland = corners.find(c => c.cells.length === 3 && free(c) && !quay(c)), port = corners.find(c => free(c) && quay(c)), edge = [...g.edges.values()].find(e => [e.a, e.b].includes(inland.id)), steps = [map];
  for (const [kind, at] of [['wies', inland], ['droga', edge], ['miasto', inland], ['wies', port], ['miasto', port]]) steps.push(M.build(steps.at(-1), 1, kind, at));
  return steps; };

test('290: villages, towns and harbours in the later colours are painted from their two pictures, everywhere the first ones are', { skip }, async () => {
  const { art } = await pictures(), more = new URL('../design/round79-colours/parts/', import.meta.url).pathname, all = { ...art }, napi = createRequire(process.env.CANVAS_DIR || '/tmp/os/node/')('@napi-rs/canvas'); for (const f of readdirSync(more)) { const n = f.slice(0, -5), i = all[n] = await napi.loadImage(more + f); if (n.endsWith('-x')) for (let k = 6; k < 12; k++) OSTOJA_PARTS[`${n.slice(0, -2)}-${k}`] = [i.width, i.height]; }
  const asked = new Set(), map = built().at(-1), at = up => ({ ...OstojaView.LOOK, mark: 'plotno', ...map, houses: map.houses.map(h => ({ ...h, team: h.team + up })), roads: map.roads.map(r => ({ ...r, team: r.team + up })) }), W = 105, F = OstojaBoard.frame(at(0), W), draw = up => OstojaBoard.draw(at(up), W, F.ox, F.oy, F.w, F.h, new Proxy(all, { get: (o, n) => { asked.add(n); return o[n]; } }), { s: 1, x: 0, y: 0, w: F.w, h: F.h, whole: true });
  const first = draw(0); asked.clear(); const later = draw(6); assert.ok([...asked].some(n => /^port.*-xm$/.test(n)) && [...asked].some(n => /^miasto.*-xm$/.test(n)) && [...asked].some(n => /^wies.*-xm$/.test(n)), 'a harbour, a town and a village of a later colour'); assert.ok(differ(first.land, later.land, 24) > 500, 'other colours'); assert.equal(differ(first.lights, later.lights, 2), 0, 'the same windows');
});
test('drawn in steps and in strips: the same pixels as drawn in one go, whole and in part', { skip }, async () => {
  const { art } = await pictures(), [map] = built(), spec = { ...OstojaView.LOOK, mark: 'plotno', ...map }, W = 105, F = OstojaBoard.frame(spec, W); spec.half = F.half;
  for (const view of [{ s: 1.2, x: 0, y: 0, w: F.w, h: F.h, whole: true }, { s: 1.2, x: 200, y: 260, w: 240, h: 200 }]) {
    const one = OstojaBoard.draw(spec, W, F.ox, F.oy, F.w, F.h, art, view), steps = OstojaBoard.drawing(spec, W, F.ox, F.oy, F.w, F.h, art, { ...view, bands: 96 }); let r, n = 0; do { r = steps.next(); n++; } while (!r.done);
    assert.ok(n > 40, `${n} steps`); for (const k of ['land', 'lights', 'coast', 'mirror', 'shoal']) assert.equal(differ(one[k], r.value[k], 2), 0, k);
  }
});

test('a new village, road, town or harbour: the patched board is the board drawn anew', { skip }, async () => {
  const { screen } = await pictures(), [first, ...rest] = built(), S = screen(); S.V.set(first); S.V.flush();
  for (const map of rest) {
    const land = S.land; S.V.set(map); S.V.flush(); assert.equal(S.land, land, 'patched, not drawn anew'); const F = screen(); F.V.set(map); F.V.flush();
    assert.ok(differ(S.land, F.land, 8) < 12, `land: ${differ(S.land, F.land, 8)}`); assert.ok(differ(S.lights, F.lights, 8) < 12, `lights: ${differ(S.lights, F.lights, 8)}`); F.off.abort();
  }
  S.off.abort();
});

test('drawing takes turns: calm sea until a new island is complete, the old picture and its signs until a change is', { skip }, async () => {
  const { screen } = await pictures(), [first, next] = built(), S = screen();
  S.V.set(first); assert.ok(S.V.busy, 'still drawing'); assert.equal(S.soft().length, 0, 'no half-drawn island'); for (let i = 0; S.V.busy; i++) { assert.ok(i < 3000, 'never ends'); await new Promise(ok => setTimeout(ok, 5)); } assert.equal(S.soft().length, 3);
  let land = S.land, was = pixels(land).slice(); S.V.signs('a'); S.V.set(next); S.V.signs('b'); assert.ok(S.V.busy); assert.equal(S.top.innerHTML, 'a', 'the old sign stays with the old picture'); assert.deepEqual(pixels(land), was, 'not a pixel before all is ready'); S.V.flush(); assert.equal(S.top.innerHTML, 'b'); assert.notDeepEqual(pixels(land), was);
  was = pixels(land).slice(); S.V.set({ ...next, mark: 'plyta' }); assert.ok(S.V.busy); assert.equal(S.land, land); assert.deepEqual(pixels(land), was, 'another look: the old picture stays'); S.V.flush(); assert.notEqual(S.land, land); S.off.abort();
});

test('at the closest zoom sharp pieces come one by one, and after a new village they change together', { skip }, async () => {
  const { screen } = await pictures(), [first, next] = built(), S = screen(), quiet = async () => { for (let i = 0, still = 0; still < 60; i++) { assert.ok(i < 6000, 'never quiet'); await new Promise(ok => setTimeout(ok, 5)); still = S.V.busy ? 0 : still + 1; } };
  S.V.set(first); S.V.flush(); const h = next.houses.at(-1), [x, y] = OstojaBoard.stand(next.cells, h); S.V.look(x, y, 1.7); await quiet(); const before = S.sharp.children.length; assert.ok(before > 1, `${before} sharp pieces`);
  const was = new Set(S.sharp.children); S.V.set(next); S.V.signs('b'); await quiet(); assert.equal(S.sharp.children.length, before); assert.ok(S.sharp.children.some(c => !was.has(c)), 'drawn again'); assert.equal(S.top.innerHTML, 'b'); S.off.abort();
});

test('an island painted ahead (setup screen, saved game) is there at once, the same picture; one that nobody needs is thrown away', { skip }, async () => {
  const { art, screen } = await pictures(), [first, next] = built(), bare = { ...first, houses: [], roads: [] }, wait = ms => new Promise(ok => setTimeout(ok, ms)), done = async n => { for (let i = 0; !n.out; i++) { assert.ok(i < 3000, 'never ready'); await wait(5); } return n.out; }, show = (...maps) => { const S = screen(); for (const m of maps) { S.V.set(m); S.V.flush(); } return S; };
  const plain = show(bare, first), n = OstojaView.ahead(bare, art); assert.equal(OstojaView.ahead(bare, art), undefined, 'already on its way'); await done(n); const S = screen(); S.V.set(first); assert.equal(S.soft().length, 3, 'no calm sea first'); S.V.flush(); for (const k of ['land', 'lights']) assert.equal(differ(S[k], plain[k], 2), 0, k);
  OstojaView.ahead(next, art); await wait(450); const H = show(next), again = show(next); assert.equal(differ(H.land, again.land, 2), 0, 'half done: the view goes on with it');
  const old = await done(OstojaView.ahead(bare, art)); show(OstojaMap.make({ seed: 3, size: 'srednia' })); assert.equal(old.land.width, 0, 'another island is played'); const last = await done(OstojaView.ahead(bare, art)); OstojaView.ahead(null); assert.equal(last.land.width, 0);
});

test('the small map of the settings is the same picture, though it is painted in turns', { skip }, async () => {
  const { art } = await pictures(), map = { ...OstojaMap.make({ seed: 5, size: 'srednia' }), harbour: 'nic' }, F = { ox: 60, oy: 40, w: 660, h: 430 }; let got = null; OstojaView.flat(map, 60, F, art, d => { got = d; }); for (let i = 0; !got; i++) { assert.ok(i < 3000, 'never ready'); await new Promise(ok => setTimeout(ok, 5)); }
  assert.equal(differ(got.land, OstojaBoard.draw(map, 60, F.ox, F.oy, F.w, F.h, art).land, 2), 0);
});

test('172: seen from far a number stops shrinking: at 28 points across, or .6 of a field where fields are small; with the switch off at 20', { skip }, async () => {
  const { screen } = await pictures(), map = { ...OstojaMap.make({ seed: 5, size: 'srednia' }), harbour: 'nic' };
  const S = screen(), set = {}; S.top.style.setProperty = (k, v) => { set[k] = v; }; for (const steady of [undefined, true, false]) { S.V.set({ ...map, steady }); S.V.flush(); const across = set['--nf'] * 17 * S.V.z, least = steady === false ? 20 : Math.max(20, Math.min(28, .6 * S.V.W * S.V.z)); assert.ok(across > least - 1e-6 && across < least * 1.051, `${steady}: ${across}`); } S.V.look(3, 3, S.V.z * 9); assert.equal(set['--nf'], 0, 'from near nothing is worked out for every number'); S.off.abort();
  assert.match(readFileSync(new URL('./ui/view.css', import.meta.url), 'utf8'), /\.num\{[^}]*scale\(max\(var\(--ns\)\*var\(--k,1\),var\(--nf,0\)\)\)/);
});

test('138: a white road is white on every ground, and has a dark rim beside it', { skip }, async () => {
  const { art } = await pictures(), M = OstojaMoves, base = { ...OstojaView.LOOK, ...OstojaMap.make({ seed: 5, size: 'srednia' }), harbour: 'nic', houses: [], roads: [] }, F = { ox: 60, oy: 40, w: 660, h: 430 }, W = 60, s = 2.5, light = d => Array.from({ length: d.length / 4 }, (_, i) => d[4 * i] * .3 + d[4 * i + 1] * .59 + d[4 * i + 2] * .11);
  for (const t of ['glina', 'gory', 'owce', 'zboze', 'pust', 'las']) {
    const map = { ...base, cells: base.cells.map(c => ({ ...c, t, v: 0 })) }, g = M.graph(map), edge = [...g.edges.values()].find(e => { const [a, b] = [e.a, e.b].map(i => g.corners.get(i)); return a.cells.length === 3 && b.cells.length === 3 && Math.abs(a.x - b.x) > .3; }), spec = M.build(map, 3, 'droga', edge), c = OstojaBoard.draw(spec, W, F.ox, F.oy, F.w, F.h, art, { s, x: 0, y: 0, w: F.w, h: F.h, dark: true }).land, L = OstojaBoard.lens(spec, W, F.ox, F.oy, F.w, F.h, spec.cells), [a, b] = [edge.a, edge.b].map(i => g.corners.get(i));
    const across = []; for (let i = 0; i < 7; i++) { const k = .3 + i * .06, [x, y] = L.to(F.ox + (a.x + (b.x - a.x) * k) * W, F.oy + (a.y + (b.y - a.y) * k) * W).map(v => Math.round(v * s)); across.push(light(c.getContext('2d').getImageData(x, y - 16, 1, 33).data)); }
    const mean = l => l.reduce((n, v) => n + v, 0) / l.length, middle = mean(across.map(l => Math.max(...[...l.keys()].slice(8, 25).map(i => mean(l.slice(i - 1, i + 2)))))), rim = mean(across.map(l => Math.min(...l.slice(4, 29)))); assert.ok(middle > 215, `${t}: ${middle}`); assert.ok(rim < 110, `${t}: ${rim}`);      // it was 193, a light brown
  }
});
