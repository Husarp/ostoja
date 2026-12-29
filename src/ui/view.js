// The board on the phone: drag, zoom, tap. The island lies in perspective. It is drawn once per map into one picture and that picture is moved and stretched;
// for closer zooms sharper pieces of it are laid on top. Where the browser can, a Worker draws all that (src/ui/easel.js), and falls back to the main thread if needed. Without it, detail waits for the view to stand still. The player moves the view. A construction visit is the one automatic move.
// Every point goes through the same lens as the picture, forwards (pos, along) and back (tap). Signs above it keep their size.
// All drawing comes in steps (OstojaBoard.drawing), a few milliseconds at a time, so the screen answers in between; what is on the screen stays until the new picture is complete.
(root => {
  const LOOK = { tilt: .12, bend: 0, roll: 0, high: 1.20, road: 'logs', beach: 2, sand: 'jasna', plain: true }, SKY = { moon: 'a', stars: 'milky', glow: 'gold', clouds: 'lofty' };      // the picked look; a map may say otherwise (map.sky for the sky)
  const tone = L => OstojaScene.tone(L);
  const dusk = hour => { const L = OstojaScene.light(hour); return { tint: `rgb(${tone(L)})`, lamps: OstojaScene.lamps(L) }; };      // the same as css, and how bright the windows are
  // the sky's own size (it is stretched to the screen): all of it, so that it reaches past the screen wherever the island is moved to, and the middle part one sees with the whole island; the height of its hills, of the water under them. A sharp piece in canvas pixels a side (drawn here: small, so one piece never holds a finger up for long; by the Worker), how many pixels of them are kept, and how many at most the close-up pieces have, which stay for the whole island
  const SW = 1400, CORE = 800, HZ = 260, SHORE = CORE + 28, DEEP = 240, TILE = 512, KEPT = 14e6, FLOOR = 8.5e6, RIM = .3, FADE = 220;
  const zero = (...list) => { for (const c of list) c.width = c.height = 0; };      // a canvas that is done gives its memory back at once
  const sized = (w, h, c = document.createElement('canvas')) => { c.width = Math.round(w); c.height = Math.round(h); return c; };
  // ---- work in turns. soon(f): after whatever the screen has waiting
  const soon = (() => { const C = root.MessageChannel; if (!C) return f => setTimeout(f, 0); const c = new C(), line = []; c.port1.onmessage = () => line.shift()?.(); c.port1.unref?.(); c.port2.unref?.(); return f => { line.push(f); c.port2.postMessage(0); }; })();
  // drawing on a canvas is only noted down until somebody needs it: it is done now, or one later step would pay for all of it
  const flush = c => { if (c?.width && c.height) root.createImageBitmap?.(c, 0, 0, 1, 1).then(b => b.close?.(), () => {}); };
  let calm = 0;      // until then nothing of this is drawn: the dice are in the air and have the phone for themselves (rest)
  const TURN = 8, ROWS = 96;      // milliseconds of work before the screen has its turn; the rows of one strip of a large canvas
  function worker(soonest = soon, turnOf = TURN) {      // one job at a time: run(kind, steps, done, want, far) takes the steps in turns and hands their result to done; far: the same job at the Worker (if it fails, the steps are taken here); give(): somebody else goes on with it
    let job = null;
    const turn = (j, all) => { if (j !== job) return; const t = performance.now(); let r; if (!all && t < calm) { setTimeout(() => turn(j), 60).unref?.(); return; } try { do { r = j.steps.next(); if (!r.done && !all) flush(r.value); } while (!r.done && (all || performance.now() - t < turnOf)); } catch (e) { job = null; throw e; } if (r.done) { job = null; j.done(r.value); } else if (!all) soonest(() => turn(j)); };
    const stop = () => { const j = job; job = null; j?.far?.stop(); j?.steps.return(); };
    return { get job() { return job; }, stop, give() { const j = job; job = null; return j; }, finish() { while (job) { job.far?.stop(); job.far = null; turn(job, true); } },
      run(kind, steps, done, want, far, failed) { stop(); const j = job = { kind, steps, done, want, far: far || null }; if (far) far.then(out => { if (j !== job) return; job = null; done(out); }, () => {
        if (j !== job) return; j.far = null; if (failed) { stop(); failed(); } else turn(j);
      }); else turn(j); } };
  }
  // ---- how much this phone can take. 'ladna': as fine as it goes; 'lekka': coarser pieces, the plain picture longer, clouds more seldom, dice from pictures, and simple pictures of the fields (simple/, made by tools/simple_parts.py) at every zoom.
  // 'auto': what the app says (tired): 0 as fine as it goes, 1 all of the second but the simple fields, 2 all of it. meter (src/ui/meter.js) hears how long the frames take while something moves
  let quality = 'auto', tired = 0, meter = null; const views = new Set(), light = () => quality === 'lekka' || quality === 'auto' && tired > 0, simple = () => quality === 'lekka' || quality === 'auto' && tired > 1;
  function fine(how, was = 0, m = null) { const before = [light(), simple()].join(); quality = how; tired = +was; meter = m; if ([light(), simple()].join() !== before) for (const f of views) f(); }
  const desk = () => root.OstojaEasel.open(), ask = (kind, o) => desk().ready && desk().ask(kind, o);      // the way to the Worker; ask: false without one
  const able = f => desk().waiting ? desk().when(f) : f();      // f once it is known whether there is one: while it only starts, nothing big is painted here
  // The main-thread fallback also shares a small queue, including the loads for construction.
  const loading = [];
  let activeLoads = 0;
  function nextImage() {
    while (activeLoads < 2 && loading.length) {
      const job = loading.shift();
      if (job.signal?.aborted || job.into[job.name]) { job.done(); continue; }
      activeLoads++;
      const image = new Image();
      let decoding = false;
      const finish = loaded => {
        image.onload = image.onerror = null;
        job.signal?.removeEventListener('abort', stop);
        if (loaded && !job.signal?.aborted) job.into[job.name] = image;
        activeLoads--; job.done(); nextImage();
      };
      const stop = () => {
        if (decoding) return;      // an Image decode already in progress still occupies its slot
        image.onload = image.onerror = null; image.removeAttribute?.('src'); finish(false);
      };
      image.onload = async () => {
        decoding = true;
        try { await image.decode?.(); finish(true); } catch { finish(false); }
      };
      image.onerror = () => finish(false);
      job.signal?.addEventListener('abort', stop, { once: true });
      image.src = `${job.dir}/${job.name}.webp`;
    }
  }
  function load(dir, names, into, signal) {
    return Promise.all([...names || []].map(name => new Promise(done => {
      loading.push({ dir, name, into, signal, done });
      nextImage();
    })));
  }
  const bigDone = new Set();
  let BIG = {}, close = new WeakMap();
  function clearBig() {
    BIG = {}; bigDone.clear(); close = new WeakMap();
  }
  function bigNames(want, W, F, areas) {
    if (!root.OSTOJA_BIG?.length) return [];
    const part = OstojaEasel.shown(want, W, F, areas);
    if (want.simple) {
      const plain = new Set(root.OSTOJA_SIMPLE);
      part.cells = part.cells.filter(c => !plain.has(OstojaBoard.plain(c)));
      part.ports = [];
    }
    return root.OSTOJA_BIG.filter(OstojaEasel.large(part));
  }
  function loadBig(names, signal) {
    const fresh = [...new Set(names)].filter(n => !bigDone.has(n));
    if (!fresh.length) return null;
    const atlas = BIG;
    return load('big', fresh, atlas, signal).then(() => {
      if (atlas !== BIG) return;
      for (const n of fresh) if (!signal?.aborted || atlas[n]) bigDone.add(n);
      close = new WeakMap();
    });
  }
  const closer = art => { if (!bigDone.size) return art; if (!close.has(art)) close.set(art, { ...art, ...BIG }); return close.get(art); };
  let easyLoad, easyIn = false;
  const EASY = {}, loadEasy = () => easyLoad ??= load('simple', root.OSTOJA_SIMPLE, EASY).then(() => { easyIn = true; }), easy = new WeakMap();
  const dressed = (want, art) => {
    if (!want?.simple || !easyIn) return art;
    if (!easy.has(art)) easy.set(art, { ...art, ...EASY });
    const l = easy.get(art);
    for (const n in art) if (!(n in EASY)) l[n] = art[n];
    return l;
  };
  // ---- the whole island as one picture, about one and a half million pixels: sharp from far, closer zooms get pieces of their own. Onto canvases of its own
  const fieldOf = n => n < 25 ? 170 : n < 45 ? 150 : n < 70 ? 125 : 105, sharpness = F => Math.min(root.devicePixelRatio || 1, 4096 / Math.max(F.w, F.h), Math.sqrt(1.5e6 / (F.w * F.h)));
  // The island somebody is about to play on (the setup screen, a saved game) is painted ahead, in the pauses, once the choice has stood still for a moment; the view takes it over, finished or half done. No map: it is not needed any more.
  const early = worker(f => setTimeout(f, 6)), same = s => JSON.stringify({ ...s, houses: 0, roads: 0 }); let next = null;
  function ahead(map, art) {
    if (!map) { if (next) { clearTimeout(next.timer); early.stop(); if (next.out) zero(...Object.values(next.out)); next = null; } return; }
    const want = { ...LOOK, ...map, simple: simple() }, W = fieldOf(map.cells.length), F = OstojaBoard.frame(want, W); want.half = F.half; const key = same(want), s = sharpness(F); if (next?.key === key && next.s === s) return; ahead(null);
    const n = next = { key, want, s, out: null, timer: setTimeout(() => able(() => n === next && early.run('ahead', OstojaEasel.whole(want, W, F, dressed(want, art), s), out => { n.out = out; }, want, ask('whole', { want, W, F, s }))), 350) }; n.timer.unref?.(); desk(); return n;
  }
  function taken(spec, s) {      // what was painted ahead, if it is this island: { want, steps, far } for the view's own worker
    if (next?.key !== same(spec) || next.s !== s) return ahead(null); const { want, out, timer } = next, job = early.give(); clearTimeout(timer); next = null; if (out) return { want, steps: (function* () { return out; })() }; return job && { want, steps: job.steps, far: job.far };
  }
  const previews = worker(); let preview = null;
  function piece(map, art, w, h, W) {      // a few fields from the middle of a map, drawn like the board itself but flat: the most varied spot, if possible with houses; the two canvases are filled a moment later
    const near = (c, d) => map.cells.filter(o => Math.abs(o.q - c.q) <= d * 2 + 1 && Math.abs(o.r - c.r) <= d + 1), worth = c => { const l = near(c, 1); return l.length * 3 + new Set(l.map(o => o.t)).size * 2 + (c.n ? 1 : 0) + 2 * map.houses.filter(o => Math.abs(o.q - c.q) < 3 && Math.abs(o.r - c.r) < 2).length; };
    const c = map.cells.reduce((a, b) => worth(b) > worth(a) ? b : a), cells = near(c, 2), at = new Set(cells.map(o => `${o.q},${o.r}`)), on = o => at.has(`${o.q},${o.r}`), [x, y] = OstojaBoard.centre(c);
    const spec = { road: LOOK.road, beach: LOOK.beach, sand: LOOK.sand, ...map, cells, ports: [], houses: map.houses.filter(on), roads: map.roads.filter(on) }, now = { land: sized(w, h), lights: sized(w, h) }, last = preview, lay = (to, from) => { const g = to.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(from, 0, 0); g.globalCompositeOperation = 'source-over'; };
    if (last?.land.width) { lay(now.land, last.land); lay(now.lights, last.lights); zero(last.land, last.lights); }      // the piece that was there until the new one is ready
    preview = now; const F = { ox: w / 2 - x * W, oy: h / 2 - y * W, w, h }; flat(spec, W, F, art, d => { lay(now.land, d.land); lay(now.lights, d.lights); zero(d.land, d.lights); });
    return now;
  }
  let latest = 0;
  function flat(want, W, F, art, done) {
    const id = ++latest;
    want = { ...want, simple: simple() };
    previews.stop();
    const go = () => {
      if (id !== latest) return;
      if (want.simple && !easyIn && !desk().ready) return void loadEasy().then(go);
      previews.run('piece', OstojaEasel.scrap(want, W, F, dressed(want, art)), done, want, ask('scrap', { want, W, F, first: true }), go);
    };
    able(go);
  }
  function create(box, art, { tap, safe, near, signal }) {      // near(): the usual close-up zoom; its sharp pieces are drawn ahead
    box.innerHTML = '<div class="v-far"></div><div class="v-sky"><canvas></canvas><div class="v-discs"><canvas></canvas><canvas></canvas></div><canvas></canvas></div><canvas class="v-glint"></canvas><div class="v-world"></div><div class="v-tint"></div><div class="v-haze"></div><div class="v-top"></div>';
    let [shore, sky, glint, world, tint, haze, top] = box.children, [heaven, discs, front] = sky.children; let [sun, moon] = discs.children; const lights = document.createElement('canvas'), under = document.createElement('div'), sharp = document.createElement('div'), lit = document.createElement('div'), tiles = new Map(), at = new Map(), V = { x: 0, y: 0, z: 1, W: 150 };
    lights.className = 'v-lights'; under.className = 'v-under'; sharp.className = 'v-sharp'; lit.className = 'v-lit'; shore.style.cssText = `width:${SW}px;height:${330 * SHORE / 1536}px;background-size:${SHORE * 2}px 100%;background-position:${(SW - SHORE) / 2}px 0`;      // the shore's mirror image lies in the picture twice, the second time turned round, as beside the shore in the sky
    box.insertBefore(lights, top); box.insertBefore(lit, top); let map, spec, F, L, s0 = 1, land, bright, air, hour = 10, date = 300, far = 0, scale = 1, timer = 0, soft = [];
    // painted: what the picture on the screen shows (null: there is none yet), spec: what it should show; held: signs that wait for the picture they belong to
    let grip = 0; const unheld = (f, long = 1500) => { if (at.size && performance.now() - grip < long) setTimeout(() => unheld(f, long), 60).unref?.(); else soon(f); };      // what is painted here waits while fingers move the island (grip: since when): the sky as long as they do, the island itself a moment at most
    const work = worker(unheld), cuts = worker(unheld), skies = worker(f => unheld(f, Infinity)); let painted = null, held = null;      // work: the island and what is built on it; cuts: its sharp pieces
    let skyDue = false, skyLate = false, skyAt = 0, late = 0;
    let kept = null; const size = () => { if (kept) return kept.size; const r = box.getBoundingClientRect(); scale = r.width / box.offsetWidth || 1; return [box.offsetWidth, box.offsetHeight]; }, rim = () => kept?.rim || safe(), dpr = () => (root.devicePixelRatio || 1) * (light() ? .7 : 1);      // kept: measured once for a whole gesture, or every step of it would make the browser lay out the page
    const lay = (x, y) => [F.ox + x * V.W, F.oy + y * V.W], bent = (x, y) => L.to(...lay(x, y));      // field widths -> the flat picture -> the bent one
    // ---- the picture
    const ready = worker(soon, 28), P = root.OstojaPlacing?.board({      // pieces on their way to the board (src/ui/placing.js); until one has arrived, the picture is drawn without it
      world, draw: (o, view, pics) => OstojaBoard.draw(o, V.W, F.ox, F.oy, F.w, F.h, pics, view), drawing: (o, view, pics) => OstojaBoard.drawing(o, V.W, F.ox, F.oy, F.w, F.h, pics, view), prepare: steps => steps ? ready.run('piece', steps, () => {}) : ready.stop(), away, drop: id => drop(id), done: () => { if (paused) clearBig(); else later(0); }, hold: o => !!trip && trip.line.includes(o) && trip.there !== o, over: o => seenOff(o),
      now: () => { const S = trip?.line.length ? level(trip.z) : shown, big = S * V.W > 360; return { spec, F, L, W: V.W, s0, S, land, lights, tiles, art: whole(), pics: dressed(spec, big ? closer(art) : S ? art : whole()) }; },
    });
    function away(list, done) {
      const W = V.W, F0 = F, worker = desk().ready, got = [], controller = new AbortController();
      const names = list.flatMap(([want, { s, x, y, w, h }, far]) => {
        return !far && s * W > 360 ? bigNames(want, W, F0, [[x, y, w, h]]) : [];
      });
      const pictures = loadBig(names, controller.signal);
      if (!worker && !pictures) return false;
      let stopped = false, lost = false;
      const clean = () => { for (const d of got) if (d) zero(d.land, d.lights); got.length = 0; };
      const finish = out => {
        const show = () => { if (!stopped) { got.length = 0; done(out); } };
        const easy = !out && spec.simple && !easyIn && loadEasy();
        if (pictures || easy) Promise.all([pictures, easy]).then(show); else show();
      };
      const jobs = worker ? list.map(([want, { s, x, y, w, h }, far], i) => {
        const job = desk().ask('patches', { want, W, F: F0, s, rects: [[x * s, y * s, w * s, h * s].map(Math.round)], fine: !far, big: !far && s * W > 360, first: true });
        job.then(out => {
          const land = out['0a'], lights = out['0b'];
          if (stopped || lost) { zero(land, lights); return; }
          got[i] = { land, lights };
          if (got.filter(Boolean).length === list.length) finish([...got]);
        }, () => { if (!stopped && !lost) { lost = true; clean(); finish(null); } });
        return job;
      }) : [];
      if (!worker) finish(null);
      return { stop() { stopped = true; controller.abort(); jobs.forEach(job => job.stop()); clean(); } };
    }
    const whole = () => dressed(spec, art);      // the pictures the whole island is painted with
    const bare = s => P ? P.shown(s) : s;      // without the pieces that are still on their way
    const less = (s, l) => { const x = new Set(l.map(o => JSON.stringify(o))), keep = o => !x.has(JSON.stringify(o)); return { ...s, houses: s.houses.filter(keep), roads: s.roads.filter(keep) }; };
    const rest = s => JSON.stringify({ ...s, cells: 0, houses: 0, roads: 0 }), list = s => [...s.houses, ...s.roads].map(o => JSON.stringify(o)), only = (a, b) => { const x = new Set(list(b)); return list(a).filter(o => !x.has(o)).map(o => JSON.parse(o)); };
    const changed = (a, b) => [...only(a, b), ...only(b, a)];
    const dim = els => { for (const e of els) { e.style.width = `${F.w}px`; e.style.height = `${F.h}px`; } };
    function arrive(out, want, s) {      // the finished island takes the place of the old one in one go
      zero(...soft); drop(); s0 = s; painted = want; land = out.land; bright = out.bright; out.dark.style.opacity = want.simple ? 1 : .62; bright.style.display = want.simple ? 'none' : ''; soft = [out.dark, bright, land]; world.replaceChildren(...soft, under, sharp);
      sized(out.lamps.width, out.lamps.height, lights).getContext('2d').drawImage(out.lamps, 0, 0); zero(out.lamps); dim([world, top, lit, land]); for (const e of [lights, ...soft.slice(0, 2)]) { e.style.width = `${e.width * 2 / s}px`; e.style.height = `${e.height * 2 / s}px`; }      // half as large, to the pixel
      box.classList.toggle('v-new', false); box.classList.toggle('fixed-numbers', !!want.fixedNumbers); sizes(); V.time(hour); go();
    }
    // ---- a new house or road: only the ground around it is drawn again, nothing farther off changes
    function around(list) {      // the rectangles of the picture that pieces can change, on whole and even canvas pixels (the lights are half as large)
      const B = OstojaBoard, W = V.W, size = root.OSTOJA_PARTS, out = [], W0 = Math.round(F.w * s0), H0 = Math.round(F.h * s0), even = (v, up, end) => Math.max(0, Math.min(end, Math.ceil(v * s0 / 2 * up) * up * 2));
      for (const o of list) {
        const ends = (o.e ? B.ENDS[o.e] : [o.c]).map(i => B.corner(o, i)), at = o.e ? ends : [...ends, B.stand(spec.cells, o)], [l, r, u, d] = o.e ? [.35, .35, .45, .3] : [.5, .5, .85, .4], reach = at.flatMap(p => { const [x, y] = bent(...p); return [[x - l * W, y - u * W], [x + r * W, y + d * W]]; });
        if (!o.e) for (const p of spec.ports) { if (!B.ENDS[p.e].some(i => Math.hypot(...B.corner(p, i).map((v, k) => v - ends[0][k])) < .05)) continue; for (const [team, town] of [[o.team, false], [o.team, true], [null, false], [null, true]]) {      // a harbour's picture is large: as it is with houses and without, village or town
          const q = B.dock(p, team, town); if (!size[q.name]) continue; const [pw, ph] = size[q.name], tall = V.tall(q.y);
          for (const [i, j] of [[-.03, -.03], [1.03, -.03], [-.03, 1.03], [1.03, 1.03]]) reach.push(bent(q.x + (q.flip ? -1 : 1) * (i - q.ax) * pw / 320 * q.s, q.y + (j - q.ay) * ph / 320 * q.s * tall)); } }
        const xs = reach.map(p => p[0]), ys = reach.map(p => p[1]); let a = [even(Math.min(...xs), -1, W0), even(Math.min(...ys), -1, H0), even(Math.max(...xs), 1, W0), even(Math.max(...ys), 1, H0)];
        for (let i = out.length; i--;) { const b = out[i]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) { out.splice(i, 1); a = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; i = out.length; } }      // those that touch become one
        out.push(a);
      }
      return out.map(([x, y, r, b]) => [x, y, r - x, b - y]).filter(([, , w, h]) => w > 0 && h > 0);
    }
    function mend(rects, made, want) {      // made: ground and lights of each of them, one after the other
      const out = rects.map((r, i) => [...r, { land: made[i * 2], lights: made[i * 2 + 1] }]), now = bare(want), seen0 = new Map(), old = of => { if (!seen0.has(of)) seen0.set(of, changed(of, now).length > 0); return seen0.get(of); };
      painted = want; const l = lights.getContext('2d'), seenNow = shown ? seen(shown).map(k => k.id) : [];
      OstojaEasel.edit(land, g => { for (const [x, y, w, h, d] of out) { g.clearRect(x, y, w, h); g.drawImage(d.land, x, y); } });
      for (const [x, y, w, h, d] of out) {
        l.clearRect(x / 2, y / 2, w / 2, h / 2); l.drawImage(d.lights, x / 2, y / 2);      // the places are whole and even
        zero(d.land, d.lights);
        for (const [id, c] of [...tiles]) if (old(c.of) && c.at[0] < (x + w) / s0 && c.at[0] + c.side > x / s0 && c.at[1] < (y + h) / s0 && c.at[1] + c.side > y / s0) { if (seenNow.includes(id) && (!at.size || desk().ready)) c.stale = true; else drop(id); }      // a sharp piece in sight stays until its new self is there (not under a moving finger if they are drawn here: nothing is drawn then)
      }
      if (stale()) { clearTimeout(late); late = setTimeout(() => { for (const [id, c] of [...tiles]) if (c.stale) drop(id); release(); }, desk().ready ? 1200 : 500); late.unref?.(); }      // on a slow machine the new state is shown at once after all, soft until the sharp pieces are there
      go();
    }
    function go() {      // whatever of the picture is not as it should be is put to work
      if (!F || signal?.aborted) return;
      const full = !painted || rest(painted) !== rest(spec), job = work.job;
      if (job) { if (job.kind === 'paint' ? rest(job.want) === rest(spec) : !full) return; work.stop(); }
      const want = spec, speed = buildSpeed;
      buildSpeed = null;
      if (!full && P && changed(painted, want).length) {
        const added = only(want, painted);
        if (added.length && P.play(added, only(painted, want), speed)) {
          if (!desk().ready) stopDetail();
          call(speed?.visit, added); watch();
          for (const [id, c] of [...tiles]) if (c.stale) drop(id);
          painted = want;
          release();
          later(0);
          return;
        }
      }
      if (P?.busy && (full || changed(painted, want).length)) {
        V.back();
        const waiting = P.stop();
        if (painted) painted = less(painted, waiting);
      }
      if (full && desk().waiting) return desk().when(go);
      if (want.simple && !easyIn && !desk().ready) return void loadEasy().then(go);
      if (full) {
        stopDetail();
        const s = sharpness(F), now = bare(want), had = painted ? null : taken(now, s);
        work.run('paint', had?.steps ?? OstojaEasel.whole(now, V.W, F, dressed(now, art), s), out => arrive(out, had?.want ?? want, s), had?.want ?? want, had ? had.far : ask('whole', { want: now, W: V.W, F, s, first: true }), go);
        return release();
      }
      const pieces = changed(painted, want);
      if (pieces.length) {
        yields();
        const rects = around(pieces), o = { want: bare(want), W: V.W, F, s: s0, rects, first: true };
        return work.run('patch', OstojaEasel.patches(o.want, V.W, F, dressed(o.want, art), s0, rects), made => mend(rects, Object.values(made), want), want, ask('patches', o), go);
      }
      release(); later(0);
    }
    let lastSigns = null;
    const putSigns = html => { if (html !== lastSigns) { lastSigns = html; top.innerHTML = html; sizes(); } };
    const stale = () => [...tiles.values()].some(c => c.stale), release = () => { if (held !== null && work.job?.kind !== 'patch' && !stale()) { putSigns(held); held = null; } };
    // ---- sharper pieces for closer zooms, one at a time. Here they are drawn only while the view stands still; the Worker draws them under a moving finger too, and in quiet moments those around the screen and, from far, those of the usual close-up zoom
    let shown = 0;      // the sharpness of the pieces on the screen now, 0: the whole picture is enough
    const base = () => { const s = (near?.() ?? 126 / V.W) * dpr() * scale, w = s * V.W; return Math.min(w > 360 && w < 424 ? 360 / V.W : s, Math.sqrt(FLOOR / (F.w * F.h))); }, level = (z = V.z) => { const need = z * dpr() * scale; if (!F || need <= s0 * (light() ? 1.05 : 1.3)) return 0; let s = base(); while (s < need * .85) s *= 1.3; return Math.min(s, 800 / V.W); };      // canvas pixels for one picture pixel, in few steps; the first one is for a close-up
    function seen(S, v = V, rim = 0, any = false) {      // the pieces of this sharpness that are on the screen (rim: and so many screens around it), the middle first (any: in no order, for every frame of a moving island)
      const [bw, bh] = size(), t = TILE / S, m = V.W * .9, B = F.box, mx = (bw / 2 - v.x) / v.z, my = (bh / 2 - v.y) / v.z, r = rim * Math.max(bw, bh) / v.z, x0 = Math.max(0, -v.x / v.z - r, B[0] - m), x1 = Math.min(F.w, (bw - v.x) / v.z + r, B[2] + m), y0 = Math.max(0, -v.y / v.z - r, B[1] - m), y1 = Math.min(F.h, (bh - v.y) / v.z + r, B[3] + m), out = [], name = `${S.toFixed(3)} `;
      for (let j = Math.floor(y0 / t); j * t < y1; j++) for (let i = Math.floor(x0 / t); i * t < x1; i++) out.push({ id: `${name}${i} ${j}`, S, x: i * t, y: j * t, t, d: any ? 0 : Math.hypot((i + .5) * t - mx, (j + .5) * t - my) });
      return any ? out : out.sort((a, b) => a.d - b.d);
    }
    // what lies lower makes room for the pieces above it: two half-clear shallows on top of each other would be darker
    const cut = (e, l) => { const d = l.length ? `path(evenodd,"M0 0H${F.w}V${F.h}H0Z${l.map(({ at: [x, y], side }) => `M${x} ${y}h${side}v${side}h${-side}Z`).join('')}")` : ''; if (e.cut !== d) e.style.clipPath = e.cut = d; };
    const hole = () => { const l = [...tiles.values()].filter(firm); cut(land, land.style.visibility ? [] : l); cut(under, l.some(c => c.low) ? l.filter(c => !c.low) : []); };
    // From the plain picture to the detailed pieces and back the change is soft: a new piece comes in slowly, and all of them when another sharpness is shown. Until a piece is all there, what lies under it is not cut away
    const firm = c => c.on && performance.now() - c.since >= FADE; let showed = 0, fading = 0;
    // What was drawn out of sight costs its first frame on the screen much more than the next ones, and a pinch would need five such pieces and the whole picture at once: so each is handed over in a quiet moment, one a frame, far too faint to be seen
    let handing = null; const handed = () => { const c = handing; if (!c) return; handing = null; c.style.opacity = ''; if (c === land) { c.style.visibility = 'hidden'; return; } c.style.transform = c.place; if (!c.on) c.style.display = 'none'; };
    function hand() {
      const next = root.requestAnimationFrame; if (!next || handing || at.size || goal || root.document.hidden || signal?.aborted) return; const c = land?.unknown && land.style.visibility ? land : [...tiles.values()].find(c => c.unknown && !c.on); if (!c) return;
      handing = c; c.style.opacity = '.004'; if (c === land) c.style.visibility = ''; else { const [bw, bh] = size(); c.place = c.style.transform; c.style.transform = `translate(${(bw / 2 - V.x) / V.z}px,${(bh / 2 - V.y) / V.z}px) scale(${8 / c.width / V.z})`; c.style.display = ''; }      // a piece may lie outside the screen: as a speck in the middle of it
      next(() => next(() => { if (handing === c) { c.unknown = false; handed(); } hand(); }));
    }
    function put(c, on, soft) {
      if (handing === c) { if (!on) return; handed(); } if (on) c.unknown = false;
      if (!c.on === !on) { if (!on && !c.style.display && performance.now() - c.since >= FADE) c.style.display = 'none'; return; } c.on = on; c.since = soft ? performance.now() : -1e9; if (on) c.style.display = ''; else if (!soft) c.style.display = 'none';
      c.style.animation = soft ? `${on ? 'v-in' : 'v-out'} ${FADE}ms linear both` : 'none'; if (soft) { clearTimeout(fading); fading = setTimeout(cover, FADE + 20); fading.unref?.(); }
    }
    function cover() {      // The close-up pieces lie under all others as soon as they fill the screen, so nothing gets soft when the island is moved or made smaller. Of the other sharpnesses at hand the one that fills most of the screen is shown, and only what lies on the screen; under a full set of its pieces the soft picture would only shine out around their edges
      if (!land || !size()[0]) return; if (handing === land) handed(); const S = level(), on = new Set(); let best = 0, full = false; shown = 0;      // size(): under a finger the one measured when it came down, so that no frame of its way makes the browser lay out the page
      if (S) { const S0 = base(), low = seen(S0, V, 0, true); full = low.every(k => tiles.has(k.id)); if (!full || S !== S0) for (const s of new Set([S, ...[...tiles.values()].map(c => c.S)])) { if (full && s === S0) continue; const l = seen(s, V, 0, true), have = l.filter(k => tiles.has(k.id)), n = have.length / l.length; if (n > best) { best = n; shown = s; on.clear(); for (const k of have) on.add(k.id); } } if (full && best < 1) { shown ||= S0; for (const k of low) on.add(k.id); } }
      const turn = !shown !== !showed; showed = shown; for (const [id, c] of tiles) { put(c, on.has(id), turn || on.has(id) && c.fresh); c.fresh = false; } const v = (full || best === 1) && [...on].every(id => firm(tiles.get(id))) ? 'hidden' : ''; if (land.style.visibility !== v) land.style.visibility = v; if (!v) land.unknown = false; hole();
    }
    function drop(id) {      // a piece out of sight goes without a trace: only one that was on the screen brings the soft picture back
      let on = !id;
      for (const k of id ? [id] : [...tiles.keys()]) { const c = tiles.get(k); if (!c) continue; if (handing === c) handing = null; on ||= c.on; c.remove(); zero(c); tiles.delete(k); }
      if (land && on) { if (handing === land) handed(); land.style.visibility = ''; hole(); }
    }
    function block(k, all) {      // k and its neighbours, up to four, if they are missing too: drawn in one go
      const at = (x, y) => all.find(o => o.S === k.S && Math.abs(o.x - x) < 1e-6 && Math.abs(o.y - y) < 1e-6); let out = [k];
      for (const w of [k.t, -k.t]) for (const h of [k.t, -k.t]) for (const l of [[k, at(k.x + w, k.y)], [k, at(k.x, k.y + h)], [k, at(k.x + w, k.y), at(k.x, k.y + h), at(k.x + w, k.y + h)]]) if (l.length > out.length && l.every(Boolean)) out = l; return out;
    }
    function pump() {
      const far = desk().ready, on = cuts.job; if (on && !on.left || work.job && !(far && work.job.kind === 'patch') || !F || !box.offsetWidth || signal?.aborted || !painted || paused || root.document?.hidden || details || (P?.busy || at.size) && !far) return; const v = goal || V, S0 = base(), zooming = far && at.size > 1, S = zooming ? level(v.z) && S0 : level(v.z), list = S ? seen(S, v) : [], brim = light() ? 0 : RIM;      // sharpnesses two fingers only pass through are not drawn
      for (const [id, c] of [...tiles]) if (c.stale && c.S !== S) drop(id);
      // isle: the whole island as sharp as at the usual close-up zoom. The Worker paints it ahead in quiet moments while one looks at all of it: zooming in that far then waits for nothing. Only as many as there is room for: they push out no piece that was seen
      const lack = l => l.filter(k => !tiles.has(k.id)), old = list.filter(k => tiles.get(k.id)?.stale), low = far && S ? seen(S0, v, brim) : [], isle = far && !S && brim && S0 * V.W <= 360 ? seen(S0, v, 99) : [], most = Math.max(list.length + (S === S0 ? 0 : low.length), Math.floor(KEPT / (TILE + 8) ** 2)), more = S && S !== S0 && far ? [...low, ...seen(S, v, brim)] : low; let next = old.length ? old : lack(list);      // pieces that show an old state change together
      const keep = [...new Set([...list, ...more].map(k => k.id))].slice(0, most), idle = !at.size && !goal && !P?.busy, ahead = !next.length;
      if (on) { if (ahead ? on.ahead && idle : !on.ahead && !old.length && on.left.has(next[0].id)) return; cuts.stop(); }      // the Worker is in the middle of many pieces: it goes on while the screen needs one of them, or, painting ahead, while the island lies still
      if (ahead) { cover(); release(); hand(); if (idle) { next = lack(more).filter(k => keep.includes(k.id)); if (!next.length) next = lack(isle).slice(0, Math.max(0, most - tiles.size)); } if (!next.length) return; }
      let cut = null; if (far && !old.length) { next = next.filter(k => k.S === next[0].S); if (!ahead && list.length === next.length) next = next.slice(0, 1); else { const groups = []; for (let l = next; l.length;) { const b = block(l[0], l); groups.push(b); l = l.filter(k => !b.includes(k)); } next = groups.flat(); cut = groups.map(b => b.length); } }      // nothing of the screen is there: the middle one alone, it waits for no picture the others need. Then the Worker gets all the rest at once, in blocks of up to four neighbours; each comes back as soon as it is done
      else if (!old.length) next = next.slice(0, 1);
      const big = next[0].S * V.W > 360, want = bare(far ? spec : painted), late = () => far && changed(want, bare(spec)).length > 0;
      if (big && !far) {
        const controller = new AbortController(), pending = loadBig(bigNames(want, V.W, F, next.map(({ x, y, t }) => [x, y, t, t])), controller.signal);
        if (pending) { details = controller; return void pending.then(() => { if (details !== controller) return; details = null; later(0); }); }
      }
      const lay = ({ id, S, x, y, t }, c) => { const old = tiles.has(id); drop(id); Object.assign(c, { S, at: [x, y], side: t, of: want, fresh: !old, unknown: true, on: false, since: 0 }); c.style.cssText = `left:0;top:0;width:${c.width}px;height:${c.height}px;transform-origin:0 0;transform:translate(${x}px,${y}px) scale(${1 / S})`; c.low = S === S0; tiles.set(id, c); (c.low ? under : sharp).append(c); };      // placed by a transform: left and top would be rounded to whole pixels, and the lines of two pieces would not meet
      const tidy = () => { const rank = id => { const i = keep.indexOf(id); return i < 0 ? 1 / 0 : i; }; for (const id of [...tiles.keys()].sort((a, b) => rank(b) - rank(a)).slice(0, Math.max(0, tiles.size - most))) drop(id); cover(); release(); hand(); };      // too many: those of another sharpness go first, then the farthest
      const job = ask('pieces', { want, W: V.W, F, list: next, ...cut ? { cut } : {}, fine: true, big, first: list.includes(next[0]) && !list.some(k => tiles.has(k.id)) });      // only the very first one goes ahead of a new house
      cuts.run('tiles', OstojaEasel.pieces(want, V.W, F, dressed(want, big && !far ? closer(art) : art), next), made => { if (late()) { zero(...made); return later(0); } for (const [i, c] of made.entries()) lay(next[i], c); tidy(); later(0); }, want, job, big ? () => later(0) : null);
      if (cut && job) { const j = cuts.job; j.left = new Set(next.map(k => k.id)); j.ahead = ahead; job.each = (i, c, last) => { if (cuts.job !== j) return zero(c); if (late()) { zero(c); cuts.stop(); return later(0); } j.left.delete(next[i].id); lay(next[i], c); if (last) tidy(); }; }
    }
    let due = false; function later(ms = 150) { if (ms && due && desk().ready) return; clearTimeout(timer); due = true; timer = setTimeout(() => { due = false; pump(); }, ms); timer.unref?.(); }      // the Worker is asked every now and then, also while the view moves; without it: once the view stands still
    let details = null, paused = false;      // details: the large pictures on their way, where there is no Worker
    function stopDetail() { clearTimeout(timer); due = false; cuts.stop(); details?.abort(); details = null; }
    const yields = () => { if (!desk().ready) stopDetail(); else if (cuts.job?.left) cuts.stop(); };      // a long row of sharp pieces would keep new ground waiting; a piece drawn here would hold up a finger
    // ---- moving
    const closest = () => Math.max(1.7, 2.4 * (near?.() ?? 126 / V.W));      // two fingers zoom in until a field is 2.4 times as large as at the usual close-up zoom, on every size of island: about three quarters of a phone's width
    const fit = () => { const [bw, bh] = size(), s = rim(), B = F.box, R = F.reach; return Math.min(bw / Math.max(B[2] - B[0] + V.W * .8, R[2] - R[0] + V.W * .12), (bh - s.top - s.bottom) / Math.max(B[3] - B[1] + V.W * 2.1, R[3] - R[1] + V.W * .8)); };
    function bound({ x, y, z }, [ex, ey] = [0, 0]) {      // the nearest place where the island still lies well on the screen; ex, ey: how far out the view may be already
      const [bw, bh] = size(), s = rim(), B = F.box, W = V.W, room = 60, avail = bh - s.top - s.bottom, y0 = B[1] - W * .9, y1 = B[3] + W * .8;
      const keep = (v, a, b, lo, hi, e) => { const c = (b - a) * z, m = c <= hi - lo ? [lo - room, hi - c + room] : [hi - c - room, lo + room]; return Math.min(m[1] + Math.max(0, e), Math.max(m[0] + Math.min(0, e), v + a * z)) - a * z; };
      return [keep(x, B[0] - W * .5, B[2] + W * .5, 0, bw, ex), keep(y, y0, y1, s.top + ((y1 - y0) * z > avail ? W * z * 1.1 : 0), bh - s.bottom, ey)];      // room above the island for the hills
    }
    const beyond = () => { const [x, y] = bound(V); return [V.x - x, V.y - y]; }, renew = () => { apply(); cover(); later(); if (skyLate && far > 4) paintSky(); };      // a window that opened or closed moves the borders, not the island: the finger goes on from where it is
    function move(change) { if (!F) return; if (!desk().ready) stopDetail(); const e = beyond(); change(); [V.x, V.y] = bound(V, e); renew(); }
    // to another place at once, or gliding there (after a tap); a finger on the screen ends the glide
    let timingFrame = null;
    const watch = () => {
      if (timingFrame !== null || !meter || !root.requestAnimationFrame) return;
      let last = null;
      const next = t => {
        timingFrame = null;
        if (!painted || paused || root.document?.hidden || signal?.aborted) return;
        if (Number.isFinite(t)) {
          if (last !== null && t > last) meter?.frame(t - last);
          last = t;
        }
        if (at.size || goal || P?.busy) timingFrame = root.requestAnimationFrame(next);
      };
      timingFrame = root.requestAnimationFrame(next);
    };
    const stopWatch = () => {
      if (timingFrame !== null) root.cancelAnimationFrame?.(timingFrame);
      timingFrame = null;
    };
    const lighter = () => { if (!F) return; if (!!spec.simple !== simple()) V.set(map); cover(); later(0); }; views.add(lighter); signal?.addEventListener('abort', () => views.delete(lighter)); V.shown = () => { paused = false; if (F) lighter(); }; V.pause = () => {
      if (paused) return;
      paused = true; clearFingers(); stopWatch(); stopDetail();
      for (const [id, c] of tiles) if (c.stale || !c.on) drop(id);
      if (!P?.busy) clearBig();
    };      // the island is on the screen again: while it was hidden nothing was measured or drawn
    let goal = null, flight = 0, trip = null, free = 0, visitTimer = 0;
    const halt = () => { if (goal) root.cancelAnimationFrame?.(flight); goal = null; };
    const stopVisit = () => { clearTimeout(visitTimer); trip = null; };
    const motion = () => root.requestAnimationFrame && !root.document.hidden && !root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    function travel(to, glide, trek) {      // trek completes a leg of a visit; other travel ends the visit
      halt(); if (!trek) stopVisit(); if (!desk().ready) stopDetail();
      const there = () => { trek?.(); renew(); };
      if (!glide || !motion()) { Object.assign(V, to); return there(); }
      const from = { x: V.x, y: V.y, z: V.z }, start = performance.now(), same = Math.abs(to.z / from.z - 1) < 1e-6; goal = to; later(0); watch();
      const step = () => {
        if (goal !== to || signal?.aborted) return;
        if (trek && !motion()) { halt(); stopVisit(); return; }
        const t = Math.min(1, (performance.now() - start) / (glide === true ? 280 : glide)), e = !trek ? 1 - (1 - t) ** 3 : t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, z = from.z * (to.z / from.z) ** e, k = same ? e : (z - from.z) / (to.z - from.z);
        if (t === 1) { goal = null; Object.assign(V, to); return there(); }
        V.z = z; V.x = from.x + (to.x - from.x) * k; V.y = from.y + (to.y - from.y) * k; apply(); cover(); flight = root.requestAnimationFrame(step);
      };
      flight = root.requestAnimationFrame(step);
    }
    // The chosen construction waits for its turn and for the camera to arrive.
    const at0 = (p, z, low) => { const [bw, bh] = size(), s = rim(), [u, v] = bent(...p), [x, y] = bound({ x: bw / 2 - u * z, y: s.top + (bh - s.top - s.bottom) * (low ? .78 : .55) - v * z, z }); return { x, y, z }; };
    function visit() {
      const t = trip, next = t.line[0];
      clearTimeout(visitTimer);
      t.there = null;
      if (!next) {
        visitTimer = setTimeout(() => { if (trip === t) travel(t.home, t.ms, stopVisit); }, t.stay);
        visitTimer.unref?.();
        return;
      }
      const B = OstojaBoard, piece = next.one;
      let p;
      if (piece.e) {
        const [a, b] = B.ENDS[piece.e].map(i => B.corner(piece, i));
        p = a.map((v, i) => (v + b[i]) / 2);
      } else {
        const bounds = next.harbour && B.dockBox(next.harbour, V.tall(next.harbour.y));
        p = bounds ? [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2] : B.stand(spec.cells, piece);
      }
      const to = at0(p, t.z, t.low);
      const begin = () => { if (trip === t && t.line[0] === next) t.there = next; };
      if (Math.hypot(to.x - V.x, to.y - V.y) < 1 && Math.abs(to.z - V.z) < 1e-6) { halt(); begin(); }
      else travel(to, t.ms, begin);
    }
    const seenOff = o => {
      const i = trip?.line.indexOf(o) ?? -1;
      if (i < 0) return;
      trip.line.splice(i, 1);
      if (i === 0) { halt(); visit(); }
    };
    function call(how, added) {
      if (!how || !motion() || at.size) return;
      for (const o of P.list) {
        if (!added.includes(o.one)) continue;
        const h = how(o.one.team, o.one.kind);
        if (!h || performance.now() < free) continue;
        if (!trip) {
          const home = goal ? { ...goal } : { x: V.x, y: V.y, z: V.z };
          trip = { home, line: [], there: null, z: Math.max(home.z, .85 * (near?.() ?? 126 / V.W)) };
        }
        trip.line.push(o);
        if (trip.line.length === 1) { Object.assign(trip, h); visit(); }
      }
    }
    V.back = (glide = true) => { if (trip) travel(trip.home, glide); };
    Object.defineProperty(V, 'visiting', { get: () => !!trip });
    let least = '', fixedScale = '';
    function sizes() {
      // Fixed discs cancel both the map transform and any scale on the view itself.
      if (painted?.fixedNumbers) {
        const fixed = 1 / (V.z * scale);
        if (fixed !== fixedScale) top.style.setProperty('--fixed-number-scale', fixedScale = fixed);
      } else {
        // The usual distant labels have a minimum size, rounded into steps to avoid repainting every frame.
        const step = at.size > 1 || goal ? 1.16 : 1.05, k = V.W * V.z, n = (spec?.steady === false ? 20 : Math.max(20, Math.min(28, .6 * k))) / 17 / V.z, now = L && n < V.W * .33 / 17 * L.small(-1e9) ** .8 ? 0 : step ** Math.ceil(Math.log(n) / Math.log(step)); if (now !== least) top.style.setProperty?.('--nf', least = now);
      }
      for (const e of top.children) if (!e.classList.contains('num')) e.style.setProperty('--iz', 1 / V.z);
    }
    const apply = () => {      // island, water, hills, sky: one picture, they move and grow together
      if (!F) return; const [bw, bh] = size(), k = V.W * V.z, B = F.box, t = `translate(${V.x}px,${V.y}px) scale(${V.z})`;
      world.style.transform = top.style.transform = lights.style.transform = lit.style.transform = t; sizes(); box.style.backgroundSize = `${1000 * V.z}px auto`; box.style.backgroundPosition = `${V.x}px ${V.y}px`; box.classList.toggle('far', k < 74); box.classList.toggle('tiny', k < 58);
      far = Math.round(V.y + B[1] * V.z - Math.max(.9 * k, Math.min(.16 * bw, .09 * bh)));      // the horizon on the screen: the sea's far edge lies a little behind the island; on a whole pixel, or a hairline shows between sky and water
      const c = (B[2] - B[0] + V.W) * V.z, f = Math.max(bw, k * Math.max(9, c / k / 2 + 2)) * 1.15 / CORE, tx = Math.min(0, Math.max(bw - SW * f, V.x + (B[0] + B[2]) / 2 * V.z - SW * f / 2));      // what lies behind goes along with the island and grows as it does (smaller than a screen seen whole it never gets); wide enough for wherever the island may be moved to
      sky.style.height = tint.style.top = `${Math.max(0, far)}px`; haze.style.top = `${far}px`; haze.style.height = `${k * 1.1}px`;
      heaven.style.transform = discs.style.transform = front.style.transform = `translate(${tx}px,${far - HZ * f}px) scale(${f})`; heaven.style.webkitMaskImage = front.style.webkitMaskImage = far > HZ * f ? 'linear-gradient(transparent,#000 22%)' : ''; discs.k = f;      // a large island seen whole: the painted sky ends below the top of the screen, softly
      glint.style.transform = `translate(${tx}px,${far}px) scale(${f})`;
      shore.style.transform = `translate(${tx}px,${far}px) scale(${f})`;      // the far shore mirrored below the horizon
    };
    // ---- sky and light. The sky is painted now and then by a Worker of its own (src/ui/easel.js), or here where there is none: its back, clouds and hills in front, the light on the water. Sun and moon lie between them on canvases of their own
    let aloft = false; const loft = () => OstojaEasel.aloft(), hung = (c, b) => { if (c.width !== b.width || c.height !== b.height) { c.width = b.width; c.height = b.height; } (c.card ??= c.getContext('bitmaprenderer')).transferFromImageBitmap(b); }, plain = c => { if (!c.card) return c; const n = c.cloneNode(false); c.replaceWith(n); return n; };      // aloft: the Worker has one in hand
    function makeSky() {
      const back = OstojaMap.backs.includes(map.back) ? map.back : '', style = { ...SKY, ...map.sky, back }; box.dataset.back = back; const key = JSON.stringify([map.seed, style]); if (key === air?.key) return; skies.stop(); skyDue = false; if (loft().waiting) { air = null; return loft().when(() => { if (!signal?.aborted && !air) { makeSky(); paintSky(); } }); }
      const ratio = Math.min(1.3, Math.max(.8, dpr() * size()[0] * 1.15 / CORE)), GR = .8; heaven.style.width = front.style.width = glint.style.width = `${SW}px`; heaven.style.height = front.style.height = `${HZ + 4}px`; glint.style.height = `${DEEP}px`; const make = { w: SW, core: CORE, horizon: HZ, deep: DEEP, soft: GR, seed: map.seed ?? 4, ratio, style };
      if (loft().ready) { air = { key, style, make }; return; }
      [heaven, front, glint, sun, moon] = [heaven, front, glint, sun, moon].map(plain); const g = sized(SW * ratio, (HZ + 4) * ratio, heaven).getContext('2d'), a = sized(SW * ratio, (HZ + 4) * ratio, front).getContext('2d'), w = sized(SW * GR, DEEP * GR, glint).getContext('2d');
      g.setTransform(ratio, 0, 0, ratio, 0, 0); a.setTransform(ratio, 0, 0, ratio, 0, 0); w.setTransform(GR, 0, 0, GR, 0, -HZ * GR); const own = back && `dal-g-${back}`; if (own && !(own in art) && root.Image) { const i = art[own] = new Image(); i.onload = () => { if (!signal?.aborted && air?.sky && air.style.back === back) { air = null; makeSky(); paintSky(); } }; i.onerror = () => {}; i.src = `parts/${own}.webp`; }      // the shore of this game, fetched when it is wanted: until it is here the sky stands without it
      air = { key, style, g, a, w, marks: {}, sky: OstojaSky.create({ ...make, art, style: { ...style, foot: tone } }) };
    }
    function paintSky() {
      skyLate = true; if (!air || !painted || paused || !box.offsetWidth || root.document.hidden || V.still || performance.now() < calm) return;      // still: the settings lie over it
      skyLate = false; skyAt = performance.now(); if (simple()) glide(0); sky.style.backgroundColor = `rgb(${OstojaSky.tone(hour, air.style.glow).far[3].map(Math.round)})`;
      if (skies.job || aloft) { skyDue = true; return true; }      // one sky at a time: a slow one is not thrown away for the next
      const next = () => { if (skyDue) { skyDue = false; paintSky(); } }, now = performance.now() / 1000, mine = air;
      if (air.sky) { skies.run('sky', air.sky.drawing(air.g, hour, now, date, air.a), () => { air.sky.path(air.w, HZ + DEEP); for (const [k, c] of [['sun', sun], ['moon', moon]]) { const d = air.sky.disc?.(k); if (d && d.mark !== air.marks[k]) { air.marks[k] = d.mark; d.paint(c); disc(c, d.r); } } next(); }); return true; }
      aloft = true; loft().ask({ make: air.make, hour, seconds: now, date }, out => {
        aloft = false; if (mine !== air) { for (const k in out) out[k].close?.(); return next(); } for (const [k, c] of [['back', heaven], ['front', front], ['glint', glint], ['sun', sun], ['moon', moon]]) if (out[k]) hung(c, out[k]); for (const [k, c] of [['sun', sun], ['moon', moon]]) if (out[`${k}R`]) disc(c, out[`${k}R`]); next();
      }, () => { aloft = false; if (signal?.aborted) return; air = null; makeSky(); paintSky(); }); air.make = null; return true;
    }
    // Sun and moon glide on by themselves (a transform: the browser moves them beside all other work) from one word of the clock to the next, in steps of half a pixel of the screen
    const disc = (c, r) => { c.style.width = c.style.height = `${2 * r}px`; if (c.r !== r) { c.r = r; glide(0); } };
    function glide(ms) {
      const at = OstojaSky.where({ w: SW, core: CORE, horizon: HZ }, hour); for (const [c, { x, y, seen }] of [[sun, at.sun], [moon, at.moon]]) { if (!c.r) continue; const way = c.at ? Math.hypot(x - c.at[0], y - c.at[1]) * (discs.k || 1) * dpr() : 1e9; c.at = [x, y];
        c.style.transition = ms && way < 90 ? `transform ${ms}ms steps(${Math.max(1, Math.ceil(way * 2))}),opacity ${ms}ms linear` : 'none'; c.style.transform = `translate(${(x - c.r).toFixed(2)}px,${(y - c.r).toFixed(2)}px)`; c.style.opacity = seen.toFixed(3); c.style.visibility = seen ? '' : 'hidden'; }
    }
    const drift = setInterval(() => { if (!at.size && far > 4 && !skies.job && !aloft && performance.now() - skyAt >= (simple() ? 60_000 : light() ? 7000 : 0)) paintSky(); }, 2500); drift.unref?.();      // the clouds drift
    signal?.addEventListener('abort', () => { P?.stop(); clearBig(); clearInterval(drift); clearTimeout(slow); halt(); stopVisit(); clearFingers(); stopWatch(); stopDetail(); clearTimeout(late); clearTimeout(fading); work.stop(); skies.stop(); drop(); air = null; zero(...soft, lights, heaven, sun, moon, front, glint); });
    let shone = null, lit0 = null, told = 0;      // the hour and the picture that have their light already: most calls change nothing; lit0: the light that lies on the island, that of the last call
    V.time = h => {
      if (shone && shone[0] === h && shone[1] === air && shone[2] === bright) return; const jump = !lit0 || lit0.bright !== bright || Math.abs(h - hour) > .25;
      if (h < hour - 12) date++; else if (h > hour + 12) date--; const same = h === hour, gap = Math.min(1500, performance.now() - told); told = performance.now(); hour = h; if (!same && (jump || !simple())) glide(jump ? 0 : gap); const l = OstojaScene.light(h), t = tone(l), lamps = OstojaScene.lamps(l), now = [...t, ...l.low.map(v => v / 3), lamps * 100, OstojaSea.glint(l) * 100];
      if (jump || now.some((v, i) => Math.abs(v - lit0.on[i]) >= 5) || now.every((v, i) => v === lit0.last[i]) && now.some((v, i) => v !== lit0.on[i])) {      // a day passes by: a change too small to be seen waits until it is worth a drawing, or the light stands still
        const c = l.low.map(Math.round); tint.style.backgroundColor = `rgb(${t})`; tint.style.visibility = t.every(v => v > 254) ? 'hidden' : ''; lights.style.opacity = lamps; lights.style.visibility = lamps ? '' : 'hidden'; haze.style.background = `linear-gradient(rgba(${c},.08),rgba(${c},.18) 14%,rgba(${c},0))`; if (bright) bright.style.opacity = OstojaSea.glint(l); lit0 = { bright, on: now, last: now };
      } else lit0.last = now;
      if (!jump && (simple() || far <= 4 || performance.now() - skyAt < 2400)) { skyLate = !simple() || far <= 4; shone = [h, air, bright]; return; }      // no sky on the screen, or it has just been painted: the next drift takes the hour along
      shone = paintSky() ? [h, air, bright] : null;
    };
    let slow = 0, buildSpeed = null; V.set = (next, speed) => {      // a changed map keeps the place we look at; speed(team): how fast a new piece of this player arrives, 0 or nothing: it simply stands there
      const old = map, was = spec; map = next; V.W = fieldOf(map.cells.length);
      box.style.setProperty('--ns', V.W * .33 / 17); spec = { ...LOOK, ...map, simple: simple() }; F = OstojaBoard.frame(spec, V.W); spec.half = F.half; L = OstojaBoard.lens(spec, V.W, F.ox, F.oy, F.w, F.h, map.cells);
      const fresh = !old || (old.cells !== map.cells && JSON.stringify(old.cells) !== JSON.stringify(map.cells));
      if (!fresh && !changed(was, spec).length && rest(was) === rest(spec)) spec = was;      // nothing new: what is being drawn goes on
      if (fresh) {      // another island: the old one goes at once, calm sea under the sky until the new one is complete
        clearTimeout(slow); slow = setTimeout(() => { if (!painted && !root.document?.hidden) meter?.loaded(9000); }, 8000); slow.unref?.(); work.stop(); clearFingers(); stopDetail(); drop(); halt(); stopVisit(); P?.stop(); if (old) clearBig(); buildSpeed = null; V.glow([]); V.glow([], true); zero(...soft, lights); soft = []; land = bright = undefined; painted = held = null; world.replaceChildren(under, sharp); box.classList.toggle('v-new', true); dim([world, top, lit, lights]); makeSky();
      }
      if (!fresh && spec !== was) buildSpeed = rest(was) === rest(spec) ? speed : null;
      if (fresh) V.whole(); else apply(); V.time(hour); go();
    };
    // for tests and tools: is something still being drawn; flush(): draw it all now
    Object.defineProperty(V, 'busy', { get: () => !!(work.job || cuts.job || skies.job || aloft) }); V.flush = () => { while (work.job || cuts.job || skies.job) { work.finish(); cuts.finish(); skies.finish(); } };
    // ---- the places the app asks for; x, y in field widths, the answers in pixels of the world layer
    let wide = 0; V.whole = glide => { if (!F) return; const [bw, bh] = size(), s = rim(), B = F.box, z = fit(), [x, y] = bound({ x: (bw - (F.reach[0] + F.reach[2]) * z) / 2, y: s.top + (bh - s.top - s.bottom) / 2 - (B[1] + B[3] - V.W * .5) / 2 * z + 8, z }); wide = bw; travel({ x, y, z }, glide); };
    V.look = (px, py, z = V.z, glide) => { const [bw, bh] = size(), s = rim(), [u, v] = bent(px, py), [x, y] = bound({ x: bw / 2 - u * z, y: s.top + (bh - s.top - s.bottom) / 2 - v * z, z }); travel({ x, y, z }, glide); };
    V.show = (x, y) => { const [bw, bh] = size(), s = rim(), [u, v] = bent(x, y), px = V.x + u * V.z, py = V.y + v * V.z, dx = Math.max(95 - px, 0) + Math.min(bw - 95 - px, 0), dy = Math.max(s.top + 160 - py, 0) + Math.min(bh - s.bottom - 40 - py, 0); if (dx || dy) travel({ x: V.x + dx, y: V.y + dy, z: V.z }, true); };      // something the player has just tapped slides out from under the edge, no farther than needed
    function scaleView(k, from, to = from) {
      move(() => {
        const z = Math.min(closest(), Math.max(Math.min(fit(), 46 / V.W), V.z * k)), f = z / V.z;
        V.x = to[0] - (from[0] - V.x) * f;
        V.y = to[1] - (from[1] - V.y) * f;
        V.z = z;
      });
    }
    V.zoom = (k, px, py) => {
      if (!F) return;
      const [bw, bh] = size();
      halt(); stopVisit(); free = performance.now() + 1200;
      scaleView(k, [px ?? bw / 2, py ?? bh / 2]);
    };
    V.signs = html => { if (work.job?.kind === 'patch' || stale()) held = html; else { held = null; putSigns(html); } };      // a sign that made way for a piece stays until the piece is there
    // --k: how large a thing standing there is; --m: how a shape lying there is turned and pressed
    V.pos = (x, y) => { const [X, Y] = lay(x, y), [u, v] = L.to(X, Y), a = L.to(X + 1, Y), b = L.to(X, Y + 1); return `left:${u.toFixed(2)}px;top:${v.toFixed(2)}px;--k:${(L.small(Y) ** .8).toFixed(3)};--m:matrix(${[a[0] - u, a[1] - v, b[0] - u, b[1] - v].map(n => n.toFixed(4))},0,0)`; };
    V.tall = y => Math.min(1.7, Math.max(1, (1 / L.steep(F.oy + y * V.W)) ** .8));      // how much a harbour there is raised, as src/board.js paints it (rise)
    V.along = e => {      // a road place (q, r, e): the middle of its edge on the bent ground, the angle in degrees and the length between its two corners
      const ends = OstojaBoard.ENDS[e.e].map(i => OstojaBoard.corner(e, i)), [a, b] = ends.map(p => bent(...p)), [x, y] = bent((ends[0][0] + ends[1][0]) / 2, (ends[0][1] + ends[1][1]) / 2);
      return { x, y, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
    };
    V.glow = (cells, stay = false) => {      // these fields { q, r } shine warmly for a moment and go out again by themselves (css: ost-shine); a new call or a new island ends the old light. stay: they shine until the next such call, a roll meanwhile leaves them alone
      const old = [...lit.children].filter(x => x.stay === stay); zero(...old); for (const x of old) x.remove(); if (!F || !cells.length) return; const W = V.W, s = Math.min(1, 90 / W), pad = W * .25, shapes = cells.map(c => [0, 1, 2, 3, 4, 5].map(i => bent(...OstojaBoard.corner(c, i)))), xs = shapes.flat().map(p => p[0]), ys = shapes.flat().map(p => p[1]), x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x0, h = Math.max(...ys) + pad - y0;
      const c = sized(w * s, h * s), g = c.getContext('2d'); g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); g.lineJoin = 'round';
      for (const [r, a, line] of [[.075, .66, 0], [.05, .75, .07]]) { g.filter = `blur(${W * r * s}px)`; for (const l of shapes) { const mx = l.reduce((t, p) => t + p[0], 0) / 6, my = l.reduce((t, p) => t + p[1], 0) / 6, k = line ? .9 : .95; g.beginPath(); for (const [x, y] of l) g.lineTo(mx + (x - mx) * k, my + (y - my) * k); g.closePath(); if (line) { g.lineWidth = W * line; g.strokeStyle = `rgba(164,106,62,${a})`; g.stroke(); } else { g.fillStyle = `rgba(164,106,62,${a})`; g.fill(); } } }      // the ground, and brighter towards its real outline; css lays it on as light (color-dodge), so a number, a tree and a house keep their shapes
      c.style.cssText = `left:${x0}px;top:${y0}px;width:${w}px;height:${h}px`; c.stay = stay; if (stay) c.className = 'stay'; else c.addEventListener('animationend', () => { zero(c); c.remove(); }); lit.append(c);
    };
    // ---- fingers and mouse
    V.held = () => at.size > 0;      // a finger is on the island
    let moved = 0, start = null, down = 0, pointerFrame = null;
    const spot = e => {
      const r = kept?.r || box.getBoundingClientRect();
      if (!kept) size();
      return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale];
    };
    function cancelPointerFrame() {
      if (pointerFrame !== null) root.cancelAnimationFrame?.(pointerFrame);
      pointerFrame = null;
    }
    function clearFingers() {
      cancelPointerFrame();
      at.clear(); kept = null;
    }
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    function flushMotion() {
      cancelPointerFrame();
      if (!F || !at.size || signal?.aborted) return;
      const [a, b] = at.values();
      if (!b) {
        const dx = a.next[0] - a.last[0], dy = a.next[1] - a.last[1];
        if (moved <= 7 || !dx && !dy) return;
        a.last = a.next;
        move(() => { V.x += dx; V.y += dy; });
        return;
      }
      const old = distance(a.last, b.last), next = distance(a.next, b.next);
      const from = midpoint(a.last, b.last), to = midpoint(a.next, b.next);
      a.last = a.next; b.last = b.next;
      if (old && next && (old !== next || distance(from, to))) scaleView(next / old, from, to);
    }
    function record(p, n) {
      p.next = n;
      if (at.size === 1) moved = Math.max(moved, distance(n, start));
    }
    box.addEventListener('pointerdown', e => {
      halt(); stopVisit();
      if (e.target.closest('button')) { free = performance.now() + 450; return; }
      flushMotion();      // finish the current drag before adding a second pointer
      try { box.setPointerCapture(e.pointerId); } catch { /* finger already gone */ }
      if (!at.size) {
        kept = { size: size(), rim: safe(), r: box.getBoundingClientRect() };
        grip = down = performance.now(); moved = 0; start = spot(e);
      } else moved = 99;
      const n = spot(e); at.set(e.pointerId, { last: n, next: n });
      if (!desk().ready) { stopDetail(); for (const [id, c] of [...tiles]) if (c.stale) drop(id); } release();      // a moving finger is not held up by pieces drawn here; the Worker goes on under it
    });
    box.addEventListener('pointermove', e => {
      const p = at.get(e.pointerId);
      if (!p) return;
      record(p, spot(e));
      if (moved <= 7 || pointerFrame !== null) return;
      watch();
      if (root.requestAnimationFrame) pointerFrame = root.requestAnimationFrame(() => { pointerFrame = null; flushMotion(); });
      else flushMotion();
    });
    const up = e => {
      const p = at.get(e.pointerId);
      if (!p) return;
      const released = e.type === 'pointerup', n = released ? spot(e) : p.next;
      if (released) {
        record(p, n);
        flushMotion();      // apply the terminal position before deciding between a drag and a tap
      } else {
        cancelPointerFrame();
        for (const point of at.values()) point.last = point.next;
      }
      at.delete(e.pointerId);
      free = performance.now() + (moved > 7 ? 1200 : 450);
      if (at.size) {
        const remaining = at.values().next().value;
        if (at.size === 1) { start = remaining.next; remaining.last = remaining.next; if (F) sizes(); }
        return;
      }
      kept = null; cover(); later(desk().ready ? 0 : 150);
      if (!released || moved > (performance.now() - down < 300 ? 16 : 7) || !F) return;
      const [x, y] = n, [X, Y] = L.from((x - V.x) / V.z, (y - V.y) / V.z);
      tap((X - F.ox) / V.W, (Y - F.oy) / V.W, V.W * V.z * L.small(Y));
    };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(event, up);
    const releaseFingers = event => {
      halt(); stopVisit(); clearFingers(); stopWatch(); stopDetail();
      if (F && box.offsetWidth && !root.document?.hidden) {
        if (event?.type === 'visibilitychange') paused = false;
        renew(); go();
      }
    };
    root.addEventListener?.('blur', releaseFingers, { signal });
    root.document?.addEventListener?.('visibilitychange', releaseFingers, { signal });
    root.addEventListener('resize', () => { if (!map || !box.offsetWidth) return; clearFingers(); if (box.offsetWidth !== wide) V.whole(); else renew(); }, { signal }); return V;      // a turned phone shows the whole island; bars that come and go at the top or bottom move nothing
  }
  const rest = ms => { calm = ms ? performance.now() + ms : 0; };
  root.OstojaView = { create, piece, flat, ahead, dusk, rest, fine, get light() { return light(); }, get simple() { return simple(); }, warm: () => { desk(); OstojaEasel.aloft(); }, LOOK };
})(globalThis);
