// The island is painted away from the screen: the same drawing code (src/board.js) in a Worker of its own, so a finger is never held up by it (review 4, point 3). The finished pictures come back one by one.
// This file runs on both sides. In the Worker (easel.js of the built app: the drawing code and this file) it takes jobs; on the page OstojaEasel.open() gives the way there. Where a browser has no such Worker, or it fails, the view paints by itself as before.
(root => {
  const ROWS = 96, inside = typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope, zero = (...list) => { for (const c of list) c.width = c.height = 0; };
  // the whole island: land, what lies in the water around it, the lights of the windows (the last two half as large, they are soft)
  function* whole(want, W, F, art, s) {
    const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s, x: 0, y: 0, w: F.w, h: F.h, whole: true, half: true, bands: ROWS });
    if (want.simple) {      // the water around the drawn shore (src/beach.js): soft and quiet, so half as large is enough
      const k = s / 2, L = OstojaBoard.lens(want, W, F.ox, F.oy, F.w, F.h, want.cells), [dark, bright] = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = Math.ceil(d.land.width / 2); c.height = Math.ceil(d.land.height / 2); return c; }); OstojaBeach.water(want, W * k, (x, y) => L.to(F.ox + x * W, F.oy + y * W).map(v => v * k), dark, bright); yield dark; yield bright;
      const both = document.createElement('canvas'), g = both.getContext('2d'); both.width = dark.width; both.height = dark.height; for (const [c, a] of [[dark, .62], [bright, .8]]) { g.globalAlpha = a; g.drawImage(c, 0, 0); } zero(dark, bright); bright.width = bright.height = 1; yield both;      // one layer on the screen instead of two: a phone has less to put together while the island moves
      zero(d.coast, d.mirror, d.shoal); return { land: d.land, dark: both, bright, lamps: d.lights };
    }
    const { dark, bright } = yield* OstojaSea.nearing(d, W * s / 2 / 230, d.coast.width, d.coast.height, ROWS); zero(d.coast, d.mirror, d.shoal);      // shallows and dark reflections under the cliffs, as in the big scene (src/sea.js)
    return { land: d.land, dark, bright, lamps: d.lights };
  }
  // Sharp pieces for a closer zoom: list [{ S canvas pixels per picture pixel, x, y, t side in picture pixels }]. Each reaches 8 pixels under its neighbour, or a hairline of water would show between two of them
  // cut [how many of the list make the first block, the second, ...]: each block is drawn by itself, one after the other; each(i, canvas, last): a finished piece goes on at once and is not in the answer; last: its block is complete
  function* pieces(want, W, F, art, list, cut, each) {
    const out = [];
    let complete = false, sheet, c;
    try {
      if (cut) {
        let i = 0;
        for (const n of cut) {
          const from = i, made = yield* pieces(want, W, F, art, list.slice(i, i += n), null, each && ((k, tile, last) => each(from + k, tile, last)));
          out.push(...made);
        }
      } else {
        const { S, t } = list[0], side = Math.round(t * S), x0 = Math.min(...list.map(k => k.x)), y0 = Math.min(...list.map(k => k.y));
        const cols = Math.round((Math.max(...list.map(k => k.x)) - x0) / t) + 1, rows = Math.round((Math.max(...list.map(k => k.y)) - y0) / t) + 1;
        const draw = function* (x, y, w, h) {
          const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s: S, x, y, w: w + 8 / S, h: h + 8 / S, dark: true, bands: ROWS });
          zero(d.lights, d.coast, d.mirror, d.shoal); return d.land;
        };
        if (list.length > 1 && cols * rows === list.length) sheet = yield* draw(x0, y0, cols * t, rows * t);
        for (const { x, y } of list) {
          if (sheet) {
            c = document.createElement('canvas'); c.width = c.height = side + 8;
            c.getContext('2d').drawImage(sheet, Math.round((x0 - x) * S), Math.round((y0 - y) * S));
          } else c = yield* draw(x, y, t, t);
          // Keep the first seam pixel and firm up the overlap so shallows don't darken.
          const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-in';
          for (let k = 0; k < 4; k++) {
            const e = side + (k > 1);
            for (const [i, j, w, h] of [[e, 0, c.width - e, c.height], [0, e, e, c.height - e]]) {
              g.save(); g.beginPath(); g.rect(i, j, w, h); g.clip(); g.drawImage(c, i, j, w, h, i, j, w, h); g.restore();
            }
          }
          g.globalCompositeOperation = 'source-over'; yield c;
          if (each) each(out.length, c, out.length === list.length - 1);
          out.push(each ? null : c);
          c = null;
        }
      }
      complete = true;
      return each ? [] : out;
    } finally {
      if (sheet) zero(sheet);
      if (c) zero(c);
      if (!complete) zero(...out.filter(Boolean));
    }
  }
  // parts of the whole island, drawn anew because somebody has built there: rects [[x, y, w, h] in canvas pixels, s of them for one picture pixel] -> ground and lights of each, one after the other
  function* patches(want, W, F, art, s, rects) {
    const out = {};
    let complete = false;
    try {
      for (const [i, [x, y, w, h]] of rects.entries()) {
        const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s, x: x / s, y: y / s, w: w / s, h: h / s, half: true, bands: ROWS });
        zero(d.coast, d.mirror, d.shoal); out[`${i}a`] = d.land; out[`${i}b`] = d.lights;
      }
      complete = true; return out;
    } finally {
      if (!complete) zero(...Object.values(out));
    }
  }
  // a small flat piece of a map, for the settings
  function* scrap(want, W, F, art) { const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s: 1, x: 0, y: 0, w: F.w, h: F.h, whole: true, bare: true, bands: ROWS }); zero(d.coast, d.mirror, d.shoal); return { land: d.land, lights: d.lights }; }
  // only the pictures this island needs are held: its fields, its coast (drawn: with simple fields it is not pasted, and the harbours are simple too), the harbours, and the houses of those who play
  function needs(want) {
    const teams = new Set(want.houses.map(h => String(h.team))), dyed = want.houses.some(h => h.team >= OstojaBoard.PAINTED);
    const docks = new Set((want.ports || []).flatMap(p => [OstojaBoard.dock(p).base[4], OstojaBoard.dock(p, 0, true).base[4]]));
    const fields = new Set(want.cells.map(OstojaBoard.fieldArt));
    const ground = want.simple || want.drawn ? /^(droga-|nr-|trawa$)/ : /^(klif|skarpa|skala|tyl|pl-|rzecz|droga-|nr-|trawa$|zwir$|piasek$|brzeg-)/;
    return n => {
      if (fields.has(n) || ground.test(n)) return true;
      if (n.startsWith('port')) {
        const team = /-(\d+)$/.exec(n);
        return !want.drawn && docks.has(n[4]) && (!team || teams.has(team[1]));
      }
      const m = /^(?:wies\d|miasto\d)-(l|xm?|\d+)$/.exec(n);
      return !!m && (m[1][0] === 'x' ? dyed : !/\d/.test(m[1]) || teams.has(m[1]));
    };
  }
  // the part of the island a job shows, for the large pictures: its fields, and the harbours and houses beside them (areas: [x, y, w, h] in picture pixels)
  const shown = (want, W, F, areas) => {
    const B = OstojaBoard, L = B.lens(want, W, F.ox, F.oy, F.w, F.h, want.cells), id = o => `${o.q},${o.r}`, bent = want.tilt || want.bend || want.roll;
    const cells = want.cells.filter(c => {
      const [x, y] = B.centre(c), [u, v] = L.to(F.ox + x * W, F.oy + y * W), rim = 1.4 * W;
      return areas.some(([ax, ay, aw, ah]) => u > ax - rim && u < ax + aw + rim && v > ay - rim && v < ay + ah + rim);
    }), at = new Set(cells.map(id));
    // Harbours are painted on the unbent ground. Include the small overlap with
    // adjacent sharp pieces and the same warp margin as the board drawing.
    const pad = .04 * W, loose = areas.map(([x, y, w, h]) => {
      const shot = { x: x - pad, y: y - pad, w: w + 2 * pad, h: h + 2 * pad };
      return bent ? L.source(shot, 360 / W, false, .16 * W) : shot;
    });
    const ports = (want.ports || []).filter(p => {
      const own = B.holder(want, p), d = B.dock(p, own?.team, own?.kind === 'miasto');
      const tall = bent ? Math.min(1.7, Math.max(1, (1 / L.steep(F.oy + d.y * W)) ** .8)) : 1;
      const box = B.dockBox(d, tall);
      if (!box) return true;
      const [l, t, r, b] = box.map((n, i) => (i % 2 ? F.oy : F.ox) + n * W);
      return loose.some(({ x, y, w, h }) => r >= x && l <= x + w && b >= y && t <= y + h);
    });
    return { ...want, cells, ports, houses: want.houses.filter(h => at.has(id(h))), all: want.houses };
  };
  const large = part => {
    const B = OstojaBoard, need = needs(part), docks = new Set(part.ports.flatMap(p => {
      const own = B.holder({ houses: part.all }, p);
      const placements = [B.dock(p), B.dock(p, own?.team), ...own?.kind === 'miasto' ? [B.dock(p, own.team, true)] : []];
      return placements.flatMap(d => [d.name, `${d.base}-l`, ...B.from(d.name)?.slice(0, 2) ?? []]);
    })), homes = new Set(part.houses.map(h => `${h.kind}${h.team >= B.PAINTED ? 'x' : h.team}`));
    return n => { const m = /^(wies|miasto)\d-(\d+|x)/.exec(n); return m ? homes.has(m[1] + m[2]) : n.startsWith('port') ? docks.has(n) : need(n); };
  };
  const KINDS = { scrap: (o, art) => scrap(o.want, o.W, o.F, art), whole: (o, art) => whole(o.want, o.W, o.F, art, o.s), patches: (o, art) => patches(o.want, o.W, o.F, art, o.s, o.rects), pieces: (o, art, each) => pieces(o.want, o.W, o.F, art, o.list, o.cut, each) };

  // ---- in a Worker. Two of them run this file: one paints the island, one (named sky) what stands behind it
  let breath, flush; if (inside) {
    root.document = { createElement: () => new OffscreenCanvas(300, 150) }; root.OSTOJA_SND = root.OSTOJA_DATA = null;
    breath = (() => { const c = new MessageChannel(), line = []; c.port1.onmessage = () => line.shift()(); return () => new Promise(ok => { line.push(ok); c.port2.postMessage(0); }); })();      // what has come in meanwhile is heard now (a timer would wait 4 ms every time)
    flush = c => c?.width && c.height ? createImageBitmap(c, 0, 0, 1, 1).then(b => b.close()) : 0;
  }
  async function picture(dir, n, signal) {
    const r = await fetch(`${dir}/${n}.webp`, signal && { signal });
    if (!r.ok) throw new Error(`picture missing: ${n}`);
    const blob = await r.blob();
    if (signal?.aborted) return null;
    const bitmap = await createImageBitmap(blob);
    if (!signal?.aborted) return bitmap;
    bitmap.close();
    return null;
  }
  const picturePixels = atlas => Object.values(atlas).reduce((sum, image) => sum + image.width * image.height, 0);
  async function loadPictures(requests, controller = new AbortController(), slots = 3) {
    let i = 0, failure;
    const { signal } = controller;
    async function batch() {
      while (!signal.aborted && i < requests.length) {
        const [dir, name, into] = requests[i++];
        try {
          const image = await picture(dir, name, signal);
          if (image) into[name] = image;
        } catch (e) {
          if (!signal.aborted) { failure = e; controller.abort(); }
        }
      }
    }
    await Promise.all(Array.from({ length: slots }, batch));
    if (failure) throw failure;
  }
  // the sky: { make, hour, seconds, date } -> back (the sky without its sun and moon), front (clouds and hills over them), glint (the light on the water, only if it changed), sun and moon { r, canvas } (only if they changed). make: { w, core, horizon, deep, seed, ratio, soft, style } for a new sky; the last one stays
  if (inside && root.name === 'sky') {
    const art = {};
    let air = null, line = Promise.resolve();
    const skyArt = Object.keys(OSTOJA_PARTS).filter(n => /^(n-|dal-g$|wzgorza)/.test(n));
    async function paint({ id, make, hour, seconds, date }) {
      if (make) { const own = make.style.back && `dal-g-${make.style.back}`; await loadPictures([...skyArt, ...own ? [own] : []].filter(n => !(n in art)).map(n => ['parts', n, art])); const { w, horizon, deep, ratio, soft } = make, layer = (h, k, y = 0) => { const c = new OffscreenCanvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, -y * k); return g; }; air = { sky: OstojaSky.create({ ...make, art, style: { ...make.style, foot: OstojaScene.tone } }), back: layer(horizon + 4, ratio), front: layer(horizon + 4, ratio), glint: layer(deep, soft, horizon), low: horizon + deep, marks: {} }; }
      const steps = air.sky.drawing(air.back, hour, seconds, date, air.front); let r, t = performance.now(); while (!(r = steps.next()).done) if (performance.now() - t > 12) { await flush(r.value); await breath(); t = performance.now(); }
      const out = {}; if (r.value) for (const k of ['back', 'front']) out[k] = air[k].canvas.transferToImageBitmap(); if (air.sky.path(air.glint, air.low) !== false) out.glint = air.glint.canvas.transferToImageBitmap();
      for (const k of ['sun', 'moon']) { const d = air.sky.disc(k); if (d.mark === air.marks[k]) continue; air.marks[k] = d.mark; const c = new OffscreenCanvas(1, 1); d.paint(c); out[k] = c.transferToImageBitmap(); out[`${k}R`] = d.r; }
      postMessage({ id, out, pixels: picturePixels(art) }, Object.values(out).filter(b => b.close));
    }
    root.onmessage = ({ data: o }) => { line = line.then(() => paint(o)).catch(e => postMessage({ id: o.id, error: String(e?.message || e) })); }; postMessage({ ready: true });
  }

  // ---- the island. Jobs come one after the other; between two short turns it listens, so a job nobody wants any more ends at once
  if (inside && root.name !== 'sky') {
    const jobs = [], cells = new Map(), QUIET = 40_000, HELD = 15e6;
    const pictures = { parts: {}, big: {}, far: {}, simple: {} };
    const tiers = ['parts', 'big', 'far', 'simple'], used = new Map();
    const cachePixels = () => tiers.reduce((sum, tier) => sum + picturePixels(pictures[tier]), 0);
    let running = null, tidy = 0, budget = 32e6, reported = 0, order = 0, island;
    const reportCache = () => {
      const pixels = cachePixels();
      if (pixels !== reported) { reported = pixels; postMessage({ cachePixels: pixels }); }
    };
    function prune(protectedArt = new Set()) {
      let pixels = cachePixels(), big = picturePixels(pictures.big);
      if (pixels <= budget && big <= HELD) return;
      const candidates = tiers.flatMap(tier => Object.keys(pictures[tier]).map(name => {
        const key = `${tier}/${name}`;
        return { tier, name, key, ...used.get(key) };
      })).filter(asset => !protectedArt.has(asset.key));
      // Drop other islands first, then high-detail art and least recently used pieces.
      candidates.sort((a, b) => Number(a.island === island) - Number(b.island === island)
        || Number(b.tier === 'big') - Number(a.tier === 'big') || a.order - b.order);
      let removed = false;
      for (const { tier, name, key } of candidates) {
        if (pixels <= budget && (tier !== 'big' || big <= HELD)) continue;
        const atlas = pictures[tier], image = atlas[name], size = image.width * image.height;
        image.close(); delete atlas[name]; used.delete(key);
        pixels -= size;
        if (tier === 'big') big -= size;
        removed = true;
      }
      if (removed) for (const key of ['close', 'distant', 'nearS', 'farS', 'partsS']) pictures[key] = null;
    }

    async function gather(want, regions, big, far, controller, slots) {
      const requests = [], protectedArt = new Set(), { signal } = controller;
      const add = (dir, names, filter) => {
        for (const name of names) {
          if (!filter(name)) continue;
          const key = `${dir}/${name}`;
          protectedArt.add(key);
          used.set(key, { island, order: ++order });
          if (!(name in pictures[dir])) requests.push([dir, name, pictures[dir]]);
        }
      };
      const own = want.simple ? new Set(root.OSTOJA_SIMPLE) : null;
      const scene = regions ? shown(want, ...regions) : want;
      const base = part => own ? { ...part, simple: false, drawn: true, ports: [], cells: part.cells.filter(c => !own.has(OstojaBoard.plain(c))) } : part;
      // The painter still visits some off-tile objects, such as settlements.
      // Keep their base art available and limit high-resolution art to the tile.
      const need = needs(base(want)), variants = far ? root.OSTOJA_FAR || [] : [], hasFar = new Set(variants);
      add('far', variants, need);
      add('parts', Object.keys(OSTOJA_PARTS), n => need(n) && !hasFar.has(n));
      if (big && regions) add('big', root.OSTOJA_BIG || [], large(base(scene)));
      if (own) {
        const fields = new Set(want.cells.map(OstojaBoard.plain)), simpleNeed = needs(want);
        add('simple', own, n => n.startsWith('port') ? simpleNeed(n) : !/^(?:las|gory|glina|zboze|owce|pust)\d+$/.test(n) || fields.has(n));
      }
      prune(protectedArt);
      await loadPictures(requests, controller, slots);
      if (signal.aborted) return null;
      prune(protectedArt);
      reportCache();

      const atlas = far ? (pictures.distant ??= {}) : big ? (pictures.close ??= {}) : pictures.parts;
      if (atlas !== pictures.parts) {
        for (const n of Object.keys(atlas)) if (!(n in pictures.parts)) delete atlas[n];
        Object.assign(atlas, pictures.parts, far ? pictures.far : pictures.big);
      }
      if (!own) return atlas;
      const key = big ? 'nearS' : far ? 'farS' : 'partsS', out = pictures[key] ??= {};
      for (const n of Object.keys(out)) if (!(n in atlas) && !(n in pictures.simple)) delete out[n];
      return Object.assign(out, atlas, pictures.simple);
    }

    function releaseBig() {
      if (running) { tidy = setTimeout(releaseBig, QUIET); return; }
      for (const [name, image] of Object.entries(pictures.big)) { image.close(); used.delete(`big/${name}`); }
      pictures.big = {}; pictures.close = pictures.nearS = null;
      reportCache();
    }

    async function next() {
      if (running) return;
      while (jobs.length) {
        const first = jobs.findIndex(j => j.first);
        running = jobs.splice(Math.max(0, first), 1)[0];
        await run(running);
      }
      running = null;
    }

    async function run(o) {
      const controller = o.controller = new AbortController();
      island = o.isle;
      let steps, result, some = [];
      try {
        if (o.big) clearTimeout(tidy);
        const regions = (o.kind === 'pieces' || o.big) && [o.W, o.F, o.list ? o.list.map(k => [k.x, k.y, k.t, k.t]) : o.rects.map(r => r.map(v => v / o.s))];
        const art = await gather(o.want, regions, o.big, o.want.plain && !o.fine, controller, o.slots || 3);
        if (o.off) return;
        steps = KINDS[o.kind](o, art, o.cut && ((i, c, last) => {
          some.push([i, c.transferToImageBitmap()]);
          zero(c);
          if (last) { postMessage({ id: o.id, some }, some.map(x => x[1])); some = []; }
        }));
        while (!o.off) {
          const t = performance.now();
          do result = steps.next(); while (!result.done && performance.now() - t < 12);
          if (result.done) break;
          await flush(result.value); await breath();
        }
        if (!o.off) {
          const out = Object.entries(result.value).map(([k, c]) => [k, c.transferToImageBitmap()]);
          zero(...Object.values(result.value));
          postMessage({ id: o.id, out }, out.map(x => x[1]));
        }
      } catch (e) {
        if (!o.off) postMessage({ id: o.id, error: String(e?.message || e) });
      } finally {
        if (steps && !result?.done) steps.return();
        for (const [, bitmap] of some) bitmap.close();
        prune(); reportCache();
        if (o.big) tidy = setTimeout(releaseBig, QUIET);
      }
    }

    root.onmessage = ({ data: o }) => {
      if (Number.isFinite(o.budget)) {
        budget = Math.max(0, o.budget);
        if (!running && !o.kind) { prune(); reportCache(); }
      }
      if (o.isle && o.cells) { cells.set(o.isle, o.cells); for (const k of cells.keys()) if (cells.size > 3) cells.delete(k); }
      if (o.stop) {
        if (running?.id === o.stop) { running.off = true; running.controller.abort(); }
        const i = jobs.findIndex(j => j.id === o.stop);
        if (i >= 0) jobs.splice(i, 1);
      } else if (o.kind) {
        o.want.cells = cells.get(o.isle);
        jobs.push(o); next();
      }
    };
    try { const g = new OffscreenCanvas(8, 8).getContext('2d'); g.filter = 'blur(1px)'; if (g.filter !== 'blur(1px)') throw new Error('no filter'); postMessage({ ready: true }); } catch (e) { postMessage({ error: String(e?.message || e) }); }

  }

  // ---- a finished picture on the page: a canvas that only shows it (moving it costs the browser far less than moving a canvas somebody may draw on, and nothing is copied when it arrives); where there is no such thing, a plain canvas.
  // edit(canvas, draw): to change such a picture, or a plain canvas
  const card = b => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const r = c.getContext('bitmaprenderer'); if (r?.transferFromImageBitmap) { r.transferFromImageBitmap(b); c.card = r; } else { c.getContext('2d').drawImage(b, 0, 0); b.close(); } return c; };
  const presentTile = tile => typeof tile.close === 'function' ? card(tile) : tile;
  const discard = tile => typeof tile.close === 'function' ? tile.close() : zero(tile);
  const edit = (c, draw) => { if (!c.card) return draw(c.getContext('2d')); const t = new OffscreenCanvas(c.width, c.height), g = t.getContext('2d'); g.drawImage(c, 0, 0); draw(g); c.card.transferFromImageBitmap(t.transferToImageBitmap()); };

  // ---- on the page. One for all views. ready: it has answered; when(f): f is called as soon as it has, or has failed; ask(kind, job) -> { then(done, fail), stop() }: done gets the pictures as canvases
  // The main view and the worker share an estimated budget in decoded pixels.
  // Active assets may exceed it when they are needed to draw the current view.
  let pagePixels = 0, canvasPixels = 0, tilePixels = 0, workerPixels = 0, skyPixels = 0, totalPixels = 32e6;
  const budgetForWorker = () => Math.max(0, totalPixels - pagePixels - canvasPixels - tilePixels - skyPixels);
  function pageArt(pixels) { pagePixels = pixels; }
  function tileBudget(total, fixed = 0, cached = 0) {
    totalPixels = total; canvasPixels = fixed; tilePixels = cached;
    desk?.trim?.(budgetForWorker());
    return Math.max(0, total - pagePixels - fixed - workerPixels - skyPixels);
  }
  let desk = null, count = 0; const isles = new WeakMap();
  function open() {
    if (desk || inside) return desk; desk = { ready: false, dead: false, get waiting() { return !desk.ready && !desk.dead; }, when: f => late.push(f), ask, trim, close }; const late = [], told = () => late.splice(0).forEach(f => f());
    let announcedBudget;
    const waiting = new Map(), die = why => { workerPixels = 0; if (desk.dead) return; desk.dead = true; desk.ready = false; desk.why = why; w?.terminate(); clearTimeout(limit); const lost = [...waiting.values()]; waiting.clear(); told(); for (const j of lost) j.fail?.(); }, known = []; let w = null; const limit = setTimeout(() => die('no answer'), 3000); limit.unref?.();
    try { if (!root.Worker || !root.OffscreenCanvas || !root.createImageBitmap) throw new Error('no Worker'); w = new Worker('easel.js', { name: root.OstojaView?.simple ? 'simple' : '' }); } catch (e) { die(e.message); return desk; }
    w.onerror = e => { e.preventDefault?.(); die(e.message || 'the Worker did not start'); }; w.onmessage = ({ data: o }) => {
      if (o.ready) { clearTimeout(limit); desk.ready = true; return told(); }
      if (Number.isFinite(o.cachePixels)) { workerPixels = o.cachePixels; return; }
      if (!o.id) return die(o.error);
      const j = waiting.get(o.id);
      if (!j || j.accept && !j.accept()) {
        waiting.delete(o.id);
        for (const [, bitmap] of o.some || o.out || []) bitmap.close();
        if (j && o.some) w.postMessage({ stop: o.id });
        j?.done?.(null);
        return;
      }
      if (o.error) return die(o.error);
      if (o.some) {
        for (const [n, [i, b]] of o.some.entries()) if (j.each) j.each(i, j.defer ? b : card(b), n === o.some.length - 1); else b.close();
        return;
      }
      waiting.delete(o.id);
      const out = Object.fromEntries(o.out.map(([k, b]) => [k, j.defer ? b : card(b)])); j.out = j.kind === 'pieces' ? Object.values(out) : out; j.done?.(j.out);
    };
    function ask(kind, { want, accept, defer = false, ...rest }) {
      const { cells, ...more } = want, id = ++count, j = { kind, accept, defer, out: null, done: null, fail: null, each: null, then(done, fail) { j.done = done; j.fail = fail; if (j.out) Promise.resolve().then(() => j.done?.(j.out)); }, stop() { j.done = j.fail = j.each = null; if (waiting.delete(id)) w.postMessage({ stop: id }); else if (j.out) { Object.values(j.out).forEach(discard); j.out = null; } } };
      let isle = isles.get(cells); if (!isle) isles.set(cells, isle = ++count); const fresh = !known.includes(isle); if (fresh) { known.push(isle); if (known.length > 3) known.shift(); }
      const budget = announcedBudget = budgetForWorker();
      const slots = totalPixels < 24e6 ? 1 : totalPixels >= 40e6 ? 3 : 2;
      waiting.set(id, j); w.postMessage({ id, kind, isle, budget, slots, ...fresh ? { cells } : {}, want: { ...more, cells: null }, ...rest }); return j;
    }
    function trim(budget) {
      if (!desk.ready || announcedBudget === budget) return;
      announcedBudget = budget; w.postMessage({ budget });
    }
    function close() { die('closed'); desk = null; }
    return desk;
  }
  // The Worker of the sky: ready as above; ask({ make, hour, seconds, date }, done(out), fail)
  let loft = null; function aloft() {
    if (loft || inside) return loft; const waiting = new Map(), late = []; let w = null, n = 0; const told = () => late.splice(0).forEach(f => f()), die = why => { skyPixels = 0; if (loft.dead) return; Object.assign(loft, { dead: true, ready: false, why }); w?.terminate(); clearTimeout(limit); const lost = [...waiting.values()]; waiting.clear(); told(); for (const j of lost) j.fail?.(); };
    loft = { ready: false, dead: false, get waiting() { return !loft.ready && !loft.dead; }, when: f => late.push(f), ask(job, done, fail) { waiting.set(++n, { done, fail }); w.postMessage({ id: n, ...job }); }, close() { die('closed'); loft = null; } }; const limit = setTimeout(() => die('no answer'), 3000); limit.unref?.();
    try { if (!root.Worker || !root.OffscreenCanvas || !root.createImageBitmap || !root.ImageBitmapRenderingContext) throw new Error('no Worker'); w = new Worker('easel.js', { name: 'sky' }); } catch (e) { die(e.message); return loft; }
    w.onerror = e => { e.preventDefault?.(); die(e.message || 'the Worker did not start'); }; w.onmessage = ({ data: o }) => { if (o.ready) { clearTimeout(limit); loft.ready = true; return told(); } if (o.error) return die(o.error); if (Number.isFinite(o.pixels)) skyPixels = o.pixels; const j = waiting.get(o.id); waiting.delete(o.id); j?.done(o.out); }; return loft;
  }
  root.OstojaEasel = { aloft, needs, shown, large, pageArt, tileBudget, presentTile, whole, pieces, patches, scrap, open, edit, ROWS };
})(globalThis);
