// The board on the phone: drag, zoom, tap. The island lies bent (look reviews 16-17). It is drawn once per map into one picture and that picture is moved and stretched, nothing is drawn while a finger moves;
// at the closest zoom sharper pieces of it are drawn once the view stands still. Every point goes through the same lens as the picture, forwards (pos, along) and back (tap). Signs above it keep their size.
// All drawing comes in steps (OstojaBoard.drawing), a few milliseconds at a time, so the screen answers in between; what is on the screen stays until the new picture is complete.
(root => {
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const LOOK = { tilt: .26, bend: .10, roll: .42, road: 'barwa', beach: 2, sand: 'jasna' }, SKY = { moon: 'a', stars: 'milky', glow: 'gold', clouds: 'lofty' };      // the picked look; a map may say otherwise (map.sky for the sky)
  const tone = L => mix(mix([255, 255, 255], [226, 172, 178], L.glow), [112, 128, 178], L.night);      // the light of an hour on land and water
  const dusk = hour => { const L = OstojaScene.light(hour); return { tint: `rgb(${tone(L)})`, lamps: L.night * .8 + L.glow * .25 }; };      // the same as css, and how bright the windows are
  // the sky's own size (it is stretched to the screen), the height of its hills and of the water under them; a sharp piece, how many are kept
  const SW = 800, HZ = 260, HILLS = 151 * (SW + 28) / 1536, DEEP = 240, TILE = 512, TILES = 30, BIG = {};      // canvas pixels a side: small, so one piece never holds a finger up for long
  const zero = (...list) => { for (const c of list) c.width = c.height = 0; };      // a canvas that is done gives its memory back at once
  const sized = (w, h, c = document.createElement('canvas')) => { c.width = Math.round(w); c.height = Math.round(h); return c; };
  // ---- work in turns. soon(f): after whatever the screen has waiting
  const soon = (() => { const C = root.MessageChannel; if (!C) return f => setTimeout(f, 0); const c = new C(), line = []; c.port1.onmessage = () => line.shift()?.(); c.port1.unref?.(); c.port2.unref?.(); return f => { line.push(f); c.port2.postMessage(0); }; })();
  // drawing on a canvas is only noted down until somebody needs it: it is done now, or one later step would pay for all of it
  const flush = c => { if (c?.width && c.height) root.createImageBitmap?.(c, 0, 0, 1, 1).then(b => b.close?.(), () => {}); };
  let calm = 0;      // until then nothing of this is drawn: the dice are in the air and have the phone for themselves (rest)
  const TURN = 8, ROWS = 96;      // milliseconds of work before the screen has its turn; the rows of one strip of a large canvas
  function worker(soonest = soon, turnOf = TURN) {      // one job at a time: run(kind, steps, done, want) takes the steps in turns and hands their result to done; give(): somebody else goes on with it
    let job = null;
    const turn = (j, all) => { if (j !== job) return; const t = performance.now(); let r; if (!all && t < calm) { setTimeout(() => turn(j), 60).unref?.(); return; } try { do { r = j.steps.next(); if (!r.done && !all) flush(r.value); } while (!r.done && (all || performance.now() - t < turnOf)); } catch (e) { job = null; throw e; } if (r.done) { job = null; j.done(r.value); } else if (!all) soonest(() => turn(j)); };
    const stop = () => { const j = job; job = null; j?.steps.return(); };
    return { get job() { return job; }, stop, give() { const j = job; job = null; return j; }, run(kind, steps, done, want) { stop(); job = { kind, steps, done, want }; turn(job); }, finish() { while (job) turn(job, true); } };
  }
  // the twice as large pictures (big/) for the closest zoom: all of them loaded in a quiet moment after the island is there, at the latest when it is that close; decoded by the browser only when drawn
  let bigLoad, bigIn = false;
  const loadBig = () => bigLoad ??= Promise.all((root.OSTOJA_BIG || []).map(n => new Promise(ok => { const i = new Image(); i.onload = () => { BIG[n] = i; ok(); }; i.onerror = ok; i.src = `big/${n}.webp`; }))).then(() => { bigIn = true; });
  const close = new WeakMap(), closer = art => { if (!bigIn) return art; if (!close.has(art)) close.set(art, { ...art, ...BIG }); return close.get(art); };      // the pictures for the closest zoom; one list, so that what is made from them (src/roads.js) is kept
  // ---- the whole island as one picture, about one and a half million pixels: sharp from far, closer zooms get pieces of their own. Onto canvases of its own
  const fieldOf = n => n < 25 ? 170 : n < 45 ? 150 : n < 70 ? 125 : 105, sharpness = F => Math.min(root.devicePixelRatio || 1, 4096 / Math.max(F.w, F.h), Math.sqrt(1.5e6 / (F.w * F.h)));
  function* painting(want, W, F, art, s) {      // the lights and the water are drawn half as large: they are soft
    const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s, x: 0, y: 0, w: F.w, h: F.h, whole: true, half: true, bands: ROWS });
    const water = yield* OstojaSea.nearing(d, W * s / 2 / 230, d.coast.width, d.coast.height, ROWS); zero(d.coast, d.mirror, d.shoal);      // shallows and dark reflections under the cliffs, as in the big scene (src/sea.js)
    return { land: d.land, water, lamps: d.lights };
  }
  // The island somebody is about to play on (the setup screen, a saved game) is painted ahead, in the pauses, once the choice has stood still for a moment; the view takes it over, finished or half done. No map: it is not needed any more.
  const early = worker(f => setTimeout(f, 6)), same = s => JSON.stringify({ ...s, houses: 0, roads: 0 }); let next = null;
  function ahead(map, art) {
    if (!map) { if (next) { clearTimeout(next.timer); early.stop(); if (next.out) zero(next.out.land, next.out.lamps, next.out.water.dark, next.out.water.bright); next = null; } return; }
    const want = { ...LOOK, ...map }, W = fieldOf(map.cells.length), F = OstojaBoard.frame(want, W); want.half = F.half; const key = same(want), s = sharpness(F); if (next?.key === key && next.s === s) return; ahead(null);
    const n = next = { key, want, s, out: null, timer: setTimeout(() => early.run('ahead', painting(want, W, F, art, s), out => { n.out = out; }), 350) }; n.timer.unref?.(); return n;
  }
  function taken(spec, s) {      // what was painted ahead, if it is this island: { want, steps } for the view's own worker
    if (next?.key !== same(spec) || next.s !== s) return ahead(null); const { want, out, timer } = next, job = early.give(); clearTimeout(timer); next = null; if (out) return { want, steps: (function* () { return out; })() }; return job && { want, steps: job.steps };
  }
  const previews = worker(); let preview = null;
  function piece(map, art, w, h, W) {      // a few fields from the middle of a map, drawn like the board itself but flat: the most varied spot, if possible with houses; the two canvases are filled a moment later
    const near = (c, d) => map.cells.filter(o => Math.abs(o.q - c.q) <= d * 2 + 1 && Math.abs(o.r - c.r) <= d + 1), worth = c => { const l = near(c, 1); return l.length * 3 + new Set(l.map(o => o.t)).size * 2 + (c.n ? 1 : 0) + 2 * map.houses.filter(o => Math.abs(o.q - c.q) < 3 && Math.abs(o.r - c.r) < 2).length; };
    const c = map.cells.reduce((a, b) => worth(b) > worth(a) ? b : a), cells = near(c, 2), at = new Set(cells.map(o => `${o.q},${o.r}`)), on = o => at.has(`${o.q},${o.r}`), [x, y] = OstojaBoard.centre(c);
    const spec = { road: LOOK.road, beach: LOOK.beach, sand: LOOK.sand, ...map, cells, ports: [], houses: map.houses.filter(on), roads: map.roads.filter(on) }, now = { land: sized(w, h), lights: sized(w, h) }, last = preview, lay = (to, from) => { const g = to.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(from, 0, 0); g.globalCompositeOperation = 'source-over'; };
    if (last) { lay(now.land, last.land); lay(now.lights, last.lights); zero(last.land, last.lights); }      // the piece that was there until the new one is ready
    preview = now; previews.run('piece', OstojaBoard.drawing(spec, W, w / 2 - x * W, h / 2 - y * W, w, h, art, { s: 1, x: 0, y: 0, w, h, whole: true, bare: true, bands: ROWS }), d => { lay(now.land, d.land); lay(now.lights, d.lights); zero(d.land, d.lights); });
    return now;
  }
  function create(box, art, { tap, safe, signal }) {
    box.innerHTML = '<div class="v-far"></div><div class="v-sky"><canvas></canvas></div><canvas class="v-glint"></canvas><div class="v-world"></div><div class="v-tint"></div><div class="v-haze"></div><div class="v-top"></div>';
    const [shore, sky, glint, world, tint, haze, top] = box.children, heaven = sky.firstChild, lights = document.createElement('canvas'), sharp = document.createElement('div'), tiles = new Map(), at = new Map(), V = { x: 0, y: 0, z: 1, W: 150 };
    lights.className = 'v-lights'; sharp.className = 'v-sharp'; box.insertBefore(lights, top); let map, spec, F, L, s0 = 1, land, bright, air, hour = 10, date = 300, far = 0, scale = 1, timer = 0, soft = [];
    // painted: what the picture on the screen shows (null: there is none yet), spec: what it should show; held: signs that wait for the picture they belong to
    const work = worker(); let painted = null, held = null;
    const skies = worker(); let skyDue = false, late = 0;
    const size = () => { const r = box.getBoundingClientRect(); scale = r.width / box.offsetWidth || 1; return [box.offsetWidth, box.offsetHeight]; }, dpr = () => root.devicePixelRatio || 1;
    const lay = (x, y) => [F.ox + x * V.W, F.oy + y * V.W], bent = (x, y) => L.to(...lay(x, y));      // field widths -> the flat picture -> the bent one
    // ---- the picture
    const ready = worker(soon, 28), P = root.OstojaPlacing?.board({      // pieces on their way to the board (src/ui/placing.js); until one has arrived, the picture is drawn without it
      world, draw: (o, view, pics) => OstojaBoard.draw(o, V.W, F.ox, F.oy, F.w, F.h, pics, view), drawing: (o, view, pics) => OstojaBoard.drawing(o, V.W, F.ox, F.oy, F.w, F.h, pics, view), prepare: steps => steps ? ready.run('piece', steps, () => {}) : ready.stop(), drop: id => drop(id), done: () => later(0),
      now: () => { const S = level(), big = S * V.W > 360; return { spec, F, L, W: V.W, s0, S: big && !bigIn ? 0 : S, land, lights, tiles, art, pics: big ? closer(art) : art }; },
    });
    const less = (s, l) => { const x = new Set(l.map(o => JSON.stringify(o))), keep = o => !x.has(JSON.stringify(o)); return { ...s, houses: s.houses.filter(keep), roads: s.roads.filter(keep) }; };
    const shot = (spec, view, pics = art) => OstojaBoard.drawing(P ? P.shown(spec) : spec, V.W, F.ox, F.oy, F.w, F.h, pics, view);
    const rest = s => JSON.stringify({ ...s, cells: 0, houses: 0, roads: 0 }), list = s => [...s.houses, ...s.roads].map(o => JSON.stringify(o)), only = (a, b) => { const x = new Set(list(b)); return list(a).filter(o => !x.has(o)).map(o => JSON.parse(o)); };
    const changed = (a, b) => [...only(a, b), ...only(b, a)];
    const dim = els => { for (const e of els) { e.style.width = `${F.w}px`; e.style.height = `${F.h}px`; } };
    function arrive(out, want, s) {      // the finished island takes the place of the old one in one go
      zero(...soft); drop(); s0 = s; painted = want; land = out.land; bright = out.water.bright; out.water.dark.style.opacity = .62; soft = [out.water.dark, bright, land]; world.replaceChildren(...soft, sharp);
      sized(out.lamps.width, out.lamps.height, lights).getContext('2d').drawImage(out.lamps, 0, 0); zero(out.lamps); dim([world, top, land]); for (const e of [lights, ...soft.slice(0, 2)]) { e.style.width = `${e.width * 2 / s}px`; e.style.height = `${e.height * 2 / s}px`; }      // half as large, to the pixel
      box.classList.toggle('v-new', false); V.time(hour); go(); if (dpr() > 1.4 && !bigLoad) setTimeout(() => { if (!signal?.aborted) loadBig(); }, 700).unref?.();
    }
    // ---- a new house or road: only the ground around it is drawn again, nothing farther off changes
    function around(list) {      // the rectangles of the picture that pieces can change, on whole and even canvas pixels (the lights are half as large)
      const B = OstojaBoard, W = V.W, size = root.OSTOJA_PARTS, out = [], W0 = Math.round(F.w * s0), H0 = Math.round(F.h * s0), even = (v, up, end) => Math.max(0, Math.min(end, Math.ceil(v * s0 / 2 * up) * up * 2));
      for (const o of list) {
        const ends = (o.e ? B.ENDS[o.e] : [o.c]).map(i => B.corner(o, i)), at = o.e ? ends : [...ends, B.stand(spec.cells, o)], [l, r, u, d] = o.e ? [.35, .35, .45, .3] : [.5, .5, .7, .4], reach = at.flatMap(p => { const [x, y] = bent(...p); return [[x - l * W, y - u * W], [x + r * W, y + d * W]]; });
        if (!o.e) for (const p of spec.ports) { if (!B.ENDS[p.e].some(i => Math.hypot(...B.corner(p, i).map((v, k) => v - ends[0][k])) < .05)) continue; for (const [team, town] of [[o.team, false], [o.team, true], [null, false], [null, true]]) {      // a harbour's picture is large: as it is with houses and without, village or town
          const q = B.dock(p, team, town); if (!size[q.name]) continue; const [pw, ph] = size[q.name], ay = town ? 1 - size[q.base.slice(0, 5) + '-n'][1] * (1 - q.ay) / ph : q.ay, tall = Math.min(1.7, Math.max(1, (1 / L.steep(F.oy + q.y * W)) ** .8));
          for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) reach.push(bent(q.x + (q.flip ? -1 : 1) * (i - q.ax) * pw / 320 * q.s, q.y + (j - ay) * ph / 320 * q.s * tall)); } }
        const xs = reach.map(p => p[0]), ys = reach.map(p => p[1]); let a = [even(Math.min(...xs), -1, W0), even(Math.min(...ys), -1, H0), even(Math.max(...xs), 1, W0), even(Math.max(...ys), 1, H0)];
        for (let i = out.length; i--;) { const b = out[i]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) { out.splice(i, 1); a = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; i = out.length; } }      // those that touch become one
        out.push(a);
      }
      return out.map(([x, y, r, b]) => [x, y, r - x, b - y]).filter(([, , w, h]) => w > 0 && h > 0);
    }
    function* patching(want, rects, s) { const out = []; for (const [x, y, w, h] of rects) { const d = yield* shot(want, { s, x: x / s, y: y / s, w: w / s, h: h / s, half: true, bands: ROWS }); zero(d.coast, d.mirror, d.shoal); out.push([x, y, w, h, d]); } return out; }
    function mend(out, want) {
      painted = want; const g = land.getContext('2d'), l = lights.getContext('2d'), seenNow = level() ? seen(level()).map(k => k.id) : [];
      for (const [x, y, w, h, d] of out) {
        g.clearRect(x, y, w, h); g.drawImage(d.land, x, y);
        l.clearRect(x / 2, y / 2, w / 2, h / 2); l.drawImage(d.lights, x / 2, y / 2);      // the places are whole and even
        zero(d.land, d.lights);
        for (const [id, c] of [...tiles]) if (c.at[0] < (x + w) / s0 && c.at[0] + c.side > x / s0 && c.at[1] < (y + h) / s0 && c.at[1] + c.side > y / s0) { if (seenNow.includes(id) && !at.size) c.stale = true; else drop(id); }      // a sharp piece in sight stays until its new self is there (not under a moving finger: nothing is drawn then)
      }
      if (stale()) { clearTimeout(late); late = setTimeout(() => { for (const [id, c] of [...tiles]) if (c.stale) drop(id); release(); }, 500); late.unref?.(); }      // on a slow machine the new state is shown at once after all, soft until the sharp pieces are there
      go();
    }
    function go() {      // whatever of the picture is not as it should be is put to work
      if (!F || signal?.aborted) return;
      const full = !painted || rest(painted) !== rest(spec), job = work.job;
      if (job) { if (job.kind === 'paint' ? rest(job.want) === rest(spec) : job.kind === 'patch' ? !full : !full && !changed(painted, spec).length) return; work.stop(); }
      const want = spec;
      if (full) { const s = sharpness(F), bare = P ? P.shown(want) : want, had = painted ? null : taken(bare, s); work.run('paint', had?.steps ?? painting(bare, V.W, F, art, s), out => arrive(out, had?.want ?? want, s), had?.want ?? want); return release(); }
      const pieces = changed(painted, want); if (pieces.length) return work.run('patch', patching(want, around(pieces), s0), out => mend(out, want), want);
      release(); later(0);
    }
    const stale = () => [...tiles.values()].some(c => c.stale), release = () => { if (held !== null && work.job?.kind !== 'patch' && !stale()) { top.innerHTML = held; held = null; } };
    // ---- sharper pieces for the closest zoom: one at a time, only while the view stands still
    const level = () => { const need = V.z * dpr() * scale; if (!F || need <= s0 * 1.25) return 0; let s = s0; while (s < need * .85) s *= 1.3; return Math.min(s, 640 / V.W); };      // canvas pixels for one picture pixel; 0: the whole picture is enough
    function seen(S) {      // the pieces of this sharpness that are on the screen, the middle first
      const [bw, bh] = size(), t = TILE / S, m = V.W * .9, B = F.box, mx = (bw / 2 - V.x) / V.z, my = (bh / 2 - V.y) / V.z, x0 = Math.max(0, -V.x / V.z, B[0] - m), x1 = Math.min(F.w, (bw - V.x) / V.z, B[2] + m), y0 = Math.max(0, -V.y / V.z, B[1] - m), y1 = Math.min(F.h, (bh - V.y) / V.z, B[3] + m), out = [];
      for (let j = Math.floor(y0 / t); j * t < y1; j++) for (let i = Math.floor(x0 / t); i * t < x1; i++) out.push({ id: `${S.toFixed(3)} ${i} ${j}`, S, x: i * t, y: j * t, t, d: Math.hypot((i + .5) * t - mx, (j + .5) * t - my) });
      return out.sort((a, b) => a.d - b.d);
    }
    const hole = () => { land.style.clipPath = tiles.size && !land.style.visibility ? `path(evenodd,"M0 0H${F.w}V${F.h}H0Z${[...tiles.values()].map(({ at: [x, y], side }) => `M${x} ${y}h${side}v${side}h${-side}Z`).join('')}")` : ''; };      // the soft picture makes room for the sharp pieces: two half-clear shallows on top of each other would be darker
    const cover = () => { if (!land) return; const S = level(); land.style.visibility = S && seen(S).every(k => tiles.has(k.id)) ? 'hidden' : ''; hole(); };      // under a full set of sharp pieces the soft picture would only shine out around their edges
    const drop = id => { for (const k of id ? [id] : [...tiles.keys()]) { const c = tiles.get(k); if (!c) continue; c.remove(); zero(c); tiles.delete(k); } if (land) { land.style.visibility = ''; hole(); } };
    function* sharpening(want, list) {      // the pieces asked for, each a canvas in its place
      const out = [];
      for (const { id, S, x, y, t } of list) {
        const d = yield* shot(want, { s: S, x, y, w: t + 8 / S, h: t + 8 / S, dark: true, bands: ROWS }, S * V.W > 360 ? closer(art) : art), c = d.land; zero(d.lights, d.coast, d.mirror, d.shoal);      // 8 pixels under the neighbour, or a hairline of water shows between two pieces
        const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-in'; for (let k = 0; k < 4; k++) { const e = TILE + (k > 1); for (const [i, j, w, h] of [[e, 0, c.width - e, c.height], [0, e, e, c.height - e]]) { g.save(); g.beginPath(); g.rect(i, j, w, h); g.clip(); g.drawImage(c, i, j, w, h, i, j, w, h); g.restore(); } } g.globalCompositeOperation = 'source-over'; yield c;      // but nothing half-clear there: the shallows would lie on the neighbour's a second time (the first of the 8 pixels keeps a part, for the soft edge of the neighbour)
        Object.assign(c, { S, at: [x, y], side: t }); c.style.cssText = `left:0;top:0;width:${c.width}px;height:${c.height}px;transform-origin:0 0;transform:translate(${x}px,${y}px) scale(${1 / S})`; out.push([id, c]);      // placed by a transform: left and top would be rounded to whole pixels, and the lines of two pieces would not meet
      }
      return out;
    }
    function pump() {
      if (work.job || at.size || !F || !box.offsetWidth || signal?.aborted || !painted || P?.busy) return; const S = level(); if (!S) { drop(); return release(); }
      if (S * V.W > 360 && !bigIn) return loadBig().then(() => later(0));      // the soft picture waits a moment for them
      for (const [id, c] of [...tiles]) if (c.stale && c.S !== S) drop(id);
      const list = seen(S), old = list.filter(k => tiles.get(k.id)?.stale), next = old.length ? old : list.filter(k => !tiles.has(k.id)).slice(0, 1);      // pieces that show an old state change together
      if (!next.length) { for (const [id, c] of tiles) if (c.S !== S || c.stale) drop(id); cover(); return release(); }
      work.run('tiles', sharpening(painted, next), made => {
        for (const [id, c] of made) { drop(id); tiles.set(id, c); sharp.append(c); }
        for (const id of [...tiles.keys()].filter(id => !list.some(k => k.id === id)).slice(0, Math.max(0, tiles.size - TILES))) drop(id);      // the oldest out of sight go
        cover(); release(); later(0);
      });
    }
    function later(ms = 150) { clearTimeout(timer); timer = setTimeout(pump, ms); timer.unref?.(); }
    // ---- moving
    const fit = () => { const [bw, bh] = size(), s = safe(), B = F.box; return Math.min(bw / (B[2] - B[0] + V.W * .8), (bh - s.top - s.bottom) / (B[3] - B[1] + V.W * 2.1)); };
    function move() {
      if (!F) return; const [bw, bh] = size(), s = safe(), B = F.box, W = V.W, room = 60, avail = bh - s.top - s.bottom;
      const keep = (v, a, b, lo, hi) => { const c = (b - a) * V.z, p = v + a * V.z; return (c <= hi - lo ? Math.min(hi - c + room, Math.max(lo - room, p)) : Math.min(lo + room, Math.max(hi - c - room, p))) - a * V.z; };
      const y0 = B[1] - W * .9, y1 = B[3] + W * .8; V.x = keep(V.x, B[0] - W * .5, B[2] + W * .5, 0, bw); V.y = keep(V.y, y0, y1, s.top + ((y1 - y0) * V.z > avail ? W * V.z * 1.1 : 0), bh - s.bottom);      // room above the island for the hills
      apply(); cover(); later();
    }
    const apply = () => {      // island, water, hills, sky: one picture, they move and grow together
      if (!F) return; const [bw, bh] = size(), k = V.W * V.z, B = F.box, t = `translate(${V.x}px,${V.y}px) scale(${V.z})`;
      world.style.transform = top.style.transform = lights.style.transform = t; box.style.setProperty('--iz', 1 / V.z); box.style.setProperty('--ns', V.W * .33 / 17); box.style.backgroundSize = `${1000 * V.z}px auto`; box.style.backgroundPosition = `${V.x}px ${V.y}px`; box.classList.toggle('far', k < 74); box.classList.toggle('tiny', k < 58);
      far = Math.round(V.y + B[1] * V.z - Math.max(.9 * k, Math.min(.16 * bw, .09 * bh)));      // the horizon on the screen: the sea's far edge lies a little behind the island; on a whole pixel, or a hairline shows between sky and water
      const f = Math.min(Math.max(bw * 1.15 / SW, k * 1.25 / HILLS), Math.max(1.2, bw * 1.15 / SW)), tx = Math.min(0, Math.max(bw - SW * f, V.x + (B[0] + B[2]) / 2 * V.z - SW * f / 2)), m = f * (SW + 28) / 1536;
      sky.style.height = tint.style.top = `${Math.max(0, far)}px`; haze.style.top = `${far}px`; haze.style.height = `${k * 1.1}px`;
      heaven.style.transform = `translate(${tx}px,${far - HZ * f}px) scale(${f})`; heaven.style.webkitMaskImage = far > HZ * f ? 'linear-gradient(transparent,#000 22%)' : '';      // a large island seen whole: the painted sky ends below the top of the screen, softly
      glint.style.transform = `translate(${tx}px,${far}px) scale(${f})`;
      shore.style.top = `${far}px`; shore.style.height = `${330 * m}px`; shore.style.backgroundPosition = `${tx - 14 * f}px 0`;      // 330 pixels: the far shore mirrored below the horizon
    };
    // ---- sky and light
    function makeSky() {
      const style = { ...SKY, ...map.sky }, key = JSON.stringify([map.seed, style]); if (key === air?.key) return; skies.stop(); skyDue = false;
      const ratio = Math.min(1.3, Math.max(.8, dpr() * size()[0] * 1.15 / SW)), GR = .8, g = sized(SW * ratio, (HZ + 4) * ratio, heaven).getContext('2d'), w = sized(SW * GR, DEEP * GR, glint).getContext('2d');
      g.setTransform(ratio, 0, 0, ratio, 0, 0); w.setTransform(GR, 0, 0, GR, 0, -HZ * GR); heaven.style.width = glint.style.width = `${SW}px`; heaven.style.height = `${HZ + 4}px`; glint.style.height = `${DEEP}px`;
      air = { key, style, g, w, sky: OstojaSky.create({ w: SW, horizon: HZ, art, seed: map.seed ?? 4, ratio, style: { ...style, foot: tone } }) };
    }
    function paintSky() {
      if (!air || !box.offsetWidth || root.document.hidden || V.still || performance.now() < calm) return;      // still: the settings lie over it sky.style.backgroundColor = `rgb(${OstojaSky.tone(hour, air.style.glow).far[3].map(Math.round)})`;
      if (skies.job) { skyDue = true; return true; }      // one sky at a time: a slow one is not thrown away for the next
      skies.run('sky', air.sky.drawing(air.g, hour, performance.now() / 1000, date), () => { air.sky.path(air.w, HZ + DEEP); if (skyDue) { skyDue = false; paintSky(); } }); return true;
    }
    const drift = setInterval(() => { if (!at.size && far > 4 && !skies.job) paintSky(); }, 1500); drift.unref?.();      // the clouds drift
    signal?.addEventListener('abort', () => { P?.stop(); clearInterval(drift); clearTimeout(timer); clearTimeout(late); work.stop(); skies.stop(); drop(); zero(...soft, lights, heaven, glint); });
    let lit = null;      // the hour and the picture that have their light already: most calls change nothing
    V.time = h => {
      if (lit && lit[0] === h && lit[1] === air && lit[2] === bright) return;
      if (h < hour - 12) date++; else if (h > hour + 12) date--; hour = h; const l = OstojaScene.light(h), d = dusk(h), c = l.low.map(Math.round);
      tint.style.backgroundColor = d.tint; lights.style.opacity = d.lamps; haze.style.background = `linear-gradient(rgba(${c},.08),rgba(${c},.18) 14%,rgba(${c},0))`; if (bright) bright.style.opacity = OstojaSea.glint(l); lit = paintSky() ? [h, air, bright] : null;
    };
    V.set = (next, speed) => {      // a changed map keeps the place we look at; speed(team): how fast a new piece of this player arrives, 0 or nothing: it simply stands there
      const old = map, was = spec; map = next; V.W = fieldOf(map.cells.length);
      spec = { ...LOOK, ...map }; F = OstojaBoard.frame(spec, V.W); spec.half = F.half; L = OstojaBoard.lens(spec, V.W, F.ox, F.oy, F.w, F.h, map.cells);
      const fresh = !old || (old.cells !== map.cells && JSON.stringify(old.cells) !== JSON.stringify(map.cells));
      if (!fresh && !changed(was, spec).length && rest(was) === rest(spec)) spec = was;      // nothing new: what is being drawn goes on
      if (fresh) {      // another island: the old one goes at once, calm sea under the sky until the new one is complete
        work.stop(); drop(); zero(...soft, lights); soft = []; land = bright = undefined; painted = held = null; world.replaceChildren(sharp); box.classList.toggle('v-new', true); dim([world, top, lights]); makeSky();
      }
      if (P && (fresh || rest(was) !== rest(spec) || changed(was, spec).length)) {
        if (!fresh && rest(was) === rest(spec) && painted && work.job?.kind !== 'paint' && work.job?.kind !== 'patch' && P.play(only(spec, was), only(was, spec), speed)) { work.stop(); for (const [id, c] of [...tiles]) if (c.stale) drop(id); painted = spec; release(); }      // the new pieces arrive one by one
        else { const l = P.stop(); if (painted) painted = less(painted, l); }      // or everything on its way is simply there, drawn with the rest
      }
      if (fresh) V.whole(); else move(); V.time(hour); go();
    };
    // for tests and tools: is something still being drawn; flush(): draw it all now
    Object.defineProperty(V, 'busy', { get: () => !!(work.job || skies.job) }); V.flush = () => { while (work.job || skies.job) { work.finish(); skies.finish(); } };
    // ---- the places the app asks for; x, y in field widths, the answers in pixels of the world layer
    V.whole = () => { if (!F) return; const [bw, bh] = size(), s = safe(), B = F.box; V.z = fit(); V.x = (bw - (B[0] + B[2]) * V.z) / 2; V.y = s.top + (bh - s.top - s.bottom) / 2 - (B[1] + B[3] - V.W * .5) / 2 * V.z + 8; move(); };
    V.look = (x, y, z = V.z) => { const [bw, bh] = size(), s = safe(), [u, v] = bent(x, y); V.z = z; V.x = bw / 2 - u * z; V.y = s.top + (bh - s.top - s.bottom) / 2 - v * z; move(); };
    V.see = ([x, y, z]) => { Object.assign(V, { x, y, z }); move(); };
    V.off = (x, y) => { const [bw, bh] = size(), s = safe(), [u, v] = bent(x, y), px = V.x + u * V.z, py = V.y + v * V.z; return Math.hypot(Math.max(20 - px, 0, px - bw + 20), Math.max(s.top + 20 - py, 0, py - bh + s.bottom + 20)); };      // how far outside the picture a place lies, 0 = it can be seen
    V.show = (x, y) => { const [bw, bh] = size(), s = safe(), [u, v] = bent(x, y), px = V.x + u * V.z, py = V.y + v * V.z, dx = Math.max(95 - px, 0) + Math.min(bw - 95 - px, 0), dy = Math.max(s.top + 160 - py, 0) + Math.min(bh - s.bottom - 40 - py, 0); if (dx || dy) { V.x += dx; V.y += dy; const [ax, ay] = [V.x, V.y]; move(); V.x = ax; V.y = ay; V.free = true; apply(); cover(); } };
    V.zoom = (k, px, py) => { const [bw, bh] = size(); px ??= bw / 2; py ??= bh / 2; const z = Math.min(1.7, Math.max(Math.min(fit(), 46 / V.W), V.z * k)), f = z / V.z; V.x = px - (px - V.x) * f; V.y = py - (py - V.y) * f; V.z = z; move(); };
    V.signs = html => { if (work.job?.kind === 'patch' || stale()) held = html; else { held = null; top.innerHTML = html; } };      // a sign that made way for a piece stays until the piece is there
    // --k: how large a thing standing there is; --m: how a shape lying there is turned and pressed
    V.pos = (x, y) => { const [X, Y] = lay(x, y), [u, v] = L.to(X, Y), a = L.to(X + 1, Y), b = L.to(X, Y + 1); return `left:${u.toFixed(2)}px;top:${v.toFixed(2)}px;--k:${(L.small(Y) ** .8).toFixed(3)};--m:matrix(${[a[0] - u, a[1] - v, b[0] - u, b[1] - v].map(n => n.toFixed(4))},0,0)`; };
    V.along = e => {      // a road place (q, r, e): the middle of its edge on the bent ground, the angle in degrees and the length between its two corners
      const ends = OstojaBoard.ENDS[e.e].map(i => OstojaBoard.corner(e, i)), [a, b] = ends.map(p => bent(...p)), [x, y] = bent((ends[0][0] + ends[1][0]) / 2, (ends[0][1] + ends[1][1]) / 2);
      return { x, y, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
    };
    // ---- fingers and mouse
    let moved = 0, gap = 0, start = null; const spot = e => { const r = box.getBoundingClientRect(); size(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };
    box.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; try { box.setPointerCapture(e.pointerId); } catch { /* finger already gone */ } at.set(e.pointerId, spot(e)); clearTimeout(timer); if (work.job?.kind === 'tiles') work.stop(); for (const [id, c] of [...tiles]) if (c.stale) drop(id); release(); if (at.size === 1) { moved = 0; start = spot(e); } gap = 0; });      // a moving finger is not held up by sharp pieces
    box.addEventListener('pointermove', e => { const p = at.get(e.pointerId); if (!p) return; const n = spot(e); if (at.size === 1) { moved = Math.max(moved, Math.hypot(n[0] - start[0], n[1] - start[1])); if (moved > 7) { V.x += n[0] - p[0]; V.y += n[1] - p[1]; move(); } at.set(e.pointerId, n); } else { moved = 99; at.set(e.pointerId, n); const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) V.zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; } });
    const up = e => {
      if (!at.delete(e.pointerId)) return; gap = 0; later(); if (e.type !== 'pointerup' || at.size || moved > 7 || !F) return;
      const [x, y] = spot(e), [X, Y] = L.from((x - V.x) / V.z, (y - V.y) / V.z); tap((X - F.ox) / V.W, (Y - F.oy) / V.W, V.W * V.z * L.small(Y));      // back through the lens; how large a field is there
    };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('wheel', e => { e.preventDefault(); V.zoom(Math.exp(-e.deltaY * .0015), ...spot(e)); }, { passive: false });
    root.addEventListener('resize', () => { if (map && box.offsetWidth) V.whole(); }, { signal }); return V;
  }
  const rest = ms => { calm = ms ? performance.now() + ms : 0; };
  root.OstojaView = { create, piece, ahead, dusk, rest, LOOK };
})(globalThis);
