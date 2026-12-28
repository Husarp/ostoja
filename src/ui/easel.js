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
    if (cut) { const out = []; let i = 0; for (const n of cut) { const from = i, made = yield* pieces(want, W, F, art, list.slice(i, i += n), null, each && ((k, c, last) => each(from + k, c, last))); out.push(...made); } return out; }
    const out = [], x0 = Math.min(...list.map(k => k.x)), y0 = Math.min(...list.map(k => k.y)), { S, t } = list[0], cols = Math.round((Math.max(...list.map(k => k.x)) - x0) / t) + 1, rows = Math.round((Math.max(...list.map(k => k.y)) - y0) / t) + 1, side = Math.round(t * S);
    const draw = function* (x, y, w, h) { const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s: S, x, y, w: w + 8 / S, h: h + 8 / S, dark: true, bands: ROWS }); zero(d.lights, d.coast, d.mirror, d.shoal); return d.land; };
    const sheet = list.length > 1 && cols * rows === list.length ? yield* draw(x0, y0, cols * t, rows * t) : null;      // neighbours are drawn as one picture and cut: half the work of one after the other
    for (const { x, y } of list) {
      let c; if (sheet) { c = document.createElement('canvas'); c.width = c.height = side + 8; c.getContext('2d').drawImage(sheet, Math.round((x0 - x) * S), Math.round((y0 - y) * S)); } else c = yield* draw(x, y, t, t);
      const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-in'; for (let k = 0; k < 4; k++) { const e = side + (k > 1); for (const [i, j, w, h] of [[e, 0, c.width - e, c.height], [0, e, e, c.height - e]]) { g.save(); g.beginPath(); g.rect(i, j, w, h); g.clip(); g.drawImage(c, i, j, w, h, i, j, w, h); g.restore(); } } g.globalCompositeOperation = 'source-over'; yield c;      // but nothing half-clear there: the shallows would lie on the neighbour's a second time (the first of the 8 pixels keeps a part, for the soft edge of the neighbour)
      if (each) each(out.length, c, out.length === list.length - 1); out.push(each ? null : c);
    }
    if (sheet) zero(sheet); return each ? [] : out;
  }
  // parts of the whole island, drawn anew because somebody has built there: rects [[x, y, w, h] in canvas pixels, s of them for one picture pixel] -> ground and lights of each, one after the other
  function* patches(want, W, F, art, s, rects) { const out = {}; for (const [i, [x, y, w, h]] of rects.entries()) { const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s, x: x / s, y: y / s, w: w / s, h: h / s, half: true, bands: ROWS }); zero(d.coast, d.mirror, d.shoal); out[`${i}a`] = d.land; out[`${i}b`] = d.lights; } return out; }
  // a small flat piece of a map, for the settings
  function* scrap(want, W, F, art) { const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s: 1, x: 0, y: 0, w: F.w, h: F.h, whole: true, bare: true, bands: ROWS }); zero(d.coast, d.mirror, d.shoal); return { land: d.land, lights: d.lights }; }
  // only the pictures this island needs are held: its fields, its coast (drawn: with simple fields it is not pasted, and the harbours are simple too), the harbours, and the houses of those who play
  const needs = want => { const teams = new Set(want.houses.map(h => String(h.team))), docks = new Set((want.ports || []).flatMap(p => [OstojaBoard.dock(p).base[4], OstojaBoard.dock(p, 0, true).base[4]])), dyed = want.houses.some(h => h.team >= OstojaBoard.PAINTED), fields = new Set(want.cells.map(OstojaBoard.fieldArt)), ground = want.simple || want.drawn ? /^(droga-|nr-|trawa$)/ : /^(klif|skarpa|skala|tyl|pl-|rzecz|droga-|nr-|trawa$|zwir$|piasek$|brzeg-)/; return n => { if (fields.has(n) || ground.test(n)) return true; if (want.drawn && n.startsWith('port')) return false; if (n.startsWith('port')) return !docks.size || docks.has(n[4]); const m = /^(?:wies\d|miasto\d)-(l|xm?|\d+)$/.exec(n); return !!m && (m[1][0] === 'x' ? dyed : !/\d/.test(m[1]) || teams.has(m[1])); }; };      // -x, -xm: what the later colours are made of (pic in src/board.js)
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
  const picture = (dir, n) => fetch(`${dir}/${n}.webp`).then(r => { if (!r.ok) throw new Error(`picture missing: ${n}`); return r.blob(); }).then(b => createImageBitmap(b));
  // the sky: { make, hour, seconds, date } -> back (the sky without its sun and moon), front (clouds and hills over them), glint (the light on the water, only if it changed), sun and moon { r, canvas } (only if they changed). make: { w, core, horizon, deep, seed, ratio, soft, style } for a new sky; the last one stays
  if (inside && root.name === 'sky') {
    const art = {}, all = Promise.all(Object.keys(OSTOJA_PARTS).filter(n => /^(n-|dal-g$|wzgorza)/.test(n)).map(async n => { art[n] = await picture('parts', n); })); let air = null, line = all.catch(() => {});
    async function paint({ id, make, hour, seconds, date }) {
      await all; if (make) { const own = make.style.back && `dal-g-${make.style.back}`; if (own) art[own] ??= await picture('parts', own); const { w, horizon, deep, ratio, soft } = make, layer = (h, k, y = 0) => { const c = new OffscreenCanvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, -y * k); return g; }; air = { sky: OstojaSky.create({ ...make, art, style: { ...make.style, foot: OstojaScene.tone } }), back: layer(horizon + 4, ratio), front: layer(horizon + 4, ratio), glint: layer(deep, soft, horizon), low: horizon + deep, marks: {} }; }
      const steps = air.sky.drawing(air.back, hour, seconds, date, air.front); let r, t = performance.now(); while (!(r = steps.next()).done) if (performance.now() - t > 12) { await flush(r.value); await breath(); t = performance.now(); }
      const out = {}; if (r.value) for (const k of ['back', 'front']) out[k] = air[k].canvas.transferToImageBitmap(); if (air.sky.path(air.glint, air.low) !== false) out.glint = air.glint.canvas.transferToImageBitmap();
      for (const k of ['sun', 'moon']) { const d = air.sky.disc(k); if (d.mark === air.marks[k]) continue; air.marks[k] = d.mark; const c = new OffscreenCanvas(1, 1); d.paint(c); out[k] = c.transferToImageBitmap(); out[`${k}R`] = d.r; }
      postMessage({ id, out }, Object.values(out).filter(b => b.close));
    }
    root.onmessage = ({ data: o }) => { line = line.then(() => paint(o)).catch(e => postMessage({ id: o.id, error: String(e?.message || e) })); }; postMessage({ ready: true });
  }

  // ---- the island. Jobs come one after the other; between two short turns it listens, so a job nobody wants any more ends at once
  if (inside && root.name !== 'sky') {
    const loaded = { parts: new Map(), big: new Map(), far: new Map(), simple: new Map() }, jobs = [], cells = new Map(), running = [], QUIET = 40_000, HELD = 15e6; let tidy = 0;
    const load = (dir, n) => { const m = loaded[dir]; if (!m.has(n)) m.set(n, picture(dir, n)); return m.get(n); };
    const pictures = { parts: {}, big: {}, far: {}, simple: {} };      // name -> picture; one list each, so that what is made from them (src/roads.js) is kept
    async function gather(want, big, far) {      // big: [x, y, w, h] of what is shown closely, which gets the large pictures; far: the plain pictures for the whole island; what has none is taken from the others
      const need = needs(want), get = async (dir, names, which = need) => { await Promise.all(names.filter(n => which(n) && !(n in pictures[dir])).map(async n => { pictures[dir][n] = await load(dir, n); })); };
      if (want.simple) {      // simple fields and harbours at every zoom; all the rest as it would be without them
        const own = new Set(root.OSTOJA_SIMPLE), rest = { ...want, simple: false, drawn: true, ports: [], cells: want.cells.map(c => own.has(OstojaBoard.plain(c)) ? { ...c, t: '' } : c) }, [list] = await Promise.all([gather(rest, big, far), get('simple', [...own], n => !n.startsWith('port') || need(n))]);
        const key = big ? 'nearS' : far ? 'farS' : 'partsS', out = pictures[key] ??= {}; return Object.assign(out, list, pictures.simple);
      }
      if (far) { const plain = root.OSTOJA_FAR || [], all = new Set(plain); await Promise.all([get('far', plain), get('parts', Object.keys(OSTOJA_PARTS).filter(n => !all.has(n)))]); for (const n in pictures.parts) if (!all.has(n)) pictures.far[n] = pictures.parts[n]; return pictures.far; }
      const close = big && large(shown(want, ...big)); await Promise.all([get('parts', Object.keys(OSTOJA_PARTS)), big && get('big', OSTOJA_BIG, close)]); if (!big) return pictures.parts;
      // only so many large pictures are held: of those this place does not show the ones seen longest ago go (not while another job is halfway through with them)
      let held = 0; for (const n of OSTOJA_BIG) if (close(n) && n in pictures.big) { const b = pictures.big[n], p = loaded.big.get(n); delete pictures.big[n]; pictures.big[n] = b; loaded.big.delete(n); loaded.big.set(n, p); } for (const n in pictures.big) held += pictures.big[n].width * pictures.big[n].height;
      if (running.length < 2) for (const n of Object.keys(pictures.big)) { if (held <= HELD || close(n)) continue; const b = pictures.big[n]; held -= b.width * b.height; b.close(); delete pictures.big[n]; loaded.big.delete(n); if (pictures.near) pictures.near[n] = pictures.parts[n]; }
      const near = pictures.near ??= {}; for (const l of [pictures.parts, pictures.big]) for (const n in l) near[n] = l[n]; return near;
    }
    const free = () => { for (const p of loaded.big.values()) p.then(b => b.close(), () => {}); loaded.big.clear(); pictures.big = {}; pictures.near = null; pictures.nearS = null; };      // the large pictures are given back when nobody has looked closely for a while
    async function next() { while (!running.length && jobs.length) await run(jobs.shift()); }
    async function run(o) {      // o.first: somebody is looking at that place now, so it is done before what is just being drawn
      running.push(o); let some = []; try {
        if (o.big) { clearTimeout(tidy); tidy = setTimeout(free, QUIET); } const steps = KINDS[o.kind](o, await gather(o.want, o.big && [o.W, o.F, o.list ? o.list.map(k => [k.x, k.y, k.t, k.t]) : o.rects.map(r => r.map(v => v / o.s))], o.want.plain && !o.fine), o.cut && ((i, c, last) => { if (o.off) return zero(c); some.push([i, c.transferToImageBitmap()]); zero(c); if (last) { postMessage({ id: o.id, some }, some.map(x => x[1])); some = []; } })); let r = null;      // a job of many pieces hands each block on as soon as it is there
        while (!o.off) { const t = performance.now(); do r = steps.next(); while (!r.done && performance.now() - t < 12); if (r.done) break; await flush(r.value); await breath(); const i = o.first ? -1 : jobs.findIndex(j => j.first); if (i >= 0) await run(jobs.splice(i, 1)[0]); }
        if (o.off) steps.return(); else { const out = Object.entries(r.value).map(([k, c]) => [k, c.transferToImageBitmap()]); zero(...Object.values(r.value)); postMessage({ id: o.id, out }, out.map(x => x[1])); if (o.kind === 'whole') gather(o.want).catch(() => {}); }      // the detailed pictures of this island are fetched and decoded before somebody looks closely
      } catch (e) { postMessage({ id: o.id, error: String(e?.message || e) }); }
      running.splice(running.indexOf(o), 1);
    }
    root.onmessage = ({ data: o }) => {
      if (o.isle && o.cells) { cells.set(o.isle, o.cells); for (const k of cells.keys()) if (cells.size > 3) cells.delete(k); }
      if (o.stop) { const r = running.find(j => j.id === o.stop); if (r) r.off = true; const i = jobs.findIndex(j => j.id === o.stop); if (i >= 0) jobs.splice(i, 1); } else if (o.kind) { o.want.cells = cells.get(o.isle); jobs.push(o); next(); }
    };
    try { const g = new OffscreenCanvas(8, 8).getContext('2d'); g.filter = 'blur(1px)'; if (g.filter !== 'blur(1px)') throw new Error('no filter'); postMessage({ ready: true }); const first = { houses: [], cells: [], simple: root.name === 'simple' }; gather(first, false, true).then(() => gather(first)).catch(() => {}); } catch (e) { postMessage({ error: String(e?.message || e) }); }      // the pictures every island needs are fetched and decoded before the first one is asked for
  }

  // ---- a finished picture on the page: a canvas that only shows it (moving it costs the browser far less than moving a canvas somebody may draw on, and nothing is copied when it arrives); where there is no such thing, a plain canvas.
  // edit(canvas, draw): to change such a picture, or a plain canvas
  const card = b => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const r = c.getContext('bitmaprenderer'); if (r?.transferFromImageBitmap) { r.transferFromImageBitmap(b); c.card = r; } else { c.getContext('2d').drawImage(b, 0, 0); b.close(); } return c; };
  const edit = (c, draw) => { if (!c.card) return draw(c.getContext('2d')); const t = new OffscreenCanvas(c.width, c.height), g = t.getContext('2d'); g.drawImage(c, 0, 0); draw(g); c.card.transferFromImageBitmap(t.transferToImageBitmap()); };

  // ---- on the page. One for all views. ready: it has answered; when(f): f is called as soon as it has, or has failed; ask(kind, job) -> { then(done, fail), stop() }: done gets the pictures as canvases
  let desk = null, count = 0; const isles = new WeakMap();
  function open() {
    if (desk || inside) return desk; desk = { ready: false, dead: false, get waiting() { return !desk.ready && !desk.dead; }, when: f => late.push(f), ask, close }; const late = [], told = () => late.splice(0).forEach(f => f());
    const waiting = new Map(), die = why => { if (desk.dead) return; desk.dead = true; desk.ready = false; desk.why = why; w?.terminate(); clearTimeout(limit); const lost = [...waiting.values()]; waiting.clear(); told(); for (const j of lost) j.fail?.(); }, known = []; let w = null; const limit = setTimeout(() => die('no answer'), 3000); limit.unref?.();
    try { if (!root.Worker || !root.OffscreenCanvas || !root.createImageBitmap) throw new Error('no Worker'); w = new Worker('easel.js', { name: root.OstojaView?.simple ? 'simple' : '' }); } catch (e) { die(e.message); return desk; }
    w.onerror = e => { e.preventDefault?.(); die(e.message || 'the Worker did not start'); }; w.onmessage = ({ data: o }) => {
      if (o.ready) { clearTimeout(limit); desk.ready = true; return told(); } if (!o.id) return die(o.error); const j = waiting.get(o.id); waiting.delete(o.id);
      if (o.error) { if (j) waiting.set(o.id, j); return die(o.error); } if (o.some) { if (j) waiting.set(o.id, j); for (const [n, [i, b]] of o.some.entries()) if (j?.each) j.each(i, card(b), n === o.some.length - 1); else b.close(); return; } if (!j) { o.out.forEach(([, b]) => b.close()); return; }      // some: pieces of a job that is still going on
      const out = Object.fromEntries(o.out.map(([k, b]) => [k, card(b)])); j.out = j.kind === 'pieces' ? Object.values(out) : out; j.done?.(j.out);
    };
    function ask(kind, { want, ...rest }) {
      const { cells, ...more } = want, id = ++count, j = { kind, out: null, done: null, fail: null, each: null, then(done, fail) { j.done = done; j.fail = fail; if (j.out) Promise.resolve().then(() => j.done?.(j.out)); }, stop() { j.done = j.fail = j.each = null; if (waiting.delete(id)) w.postMessage({ stop: id }); else if (j.out) { zero(...Object.values(j.out)); j.out = null; } } };
      let isle = isles.get(cells); if (!isle) isles.set(cells, isle = ++count); const fresh = !known.includes(isle); if (fresh) { known.push(isle); if (known.length > 3) known.shift(); }      // the fields go over once: what is worked out for them there is kept
      waiting.set(id, j); w.postMessage({ id, kind, isle, ...fresh ? { cells } : {}, want: { ...more, cells: null }, ...rest }); return j;
    }
    function close() { die('closed'); desk = null; }
    return desk;
  }
  // The Worker of the sky: ready as above; ask({ make, hour, seconds, date }, done(out), fail)
  let loft = null; function aloft() {
    if (loft || inside) return loft; const waiting = new Map(), late = []; let w = null, n = 0; const told = () => late.splice(0).forEach(f => f()), die = why => { if (loft.dead) return; Object.assign(loft, { dead: true, ready: false, why }); w?.terminate(); clearTimeout(limit); const lost = [...waiting.values()]; waiting.clear(); told(); for (const j of lost) j.fail?.(); };
    loft = { ready: false, dead: false, get waiting() { return !loft.ready && !loft.dead; }, when: f => late.push(f), ask(job, done, fail) { waiting.set(++n, { done, fail }); w.postMessage({ id: n, ...job }); }, close() { die('closed'); loft = null; } }; const limit = setTimeout(() => die('no answer'), 3000); limit.unref?.();
    try { if (!root.Worker || !root.OffscreenCanvas || !root.createImageBitmap || !root.ImageBitmapRenderingContext) throw new Error('no Worker'); w = new Worker('easel.js', { name: 'sky' }); } catch (e) { die(e.message); return loft; }
    w.onerror = e => { e.preventDefault?.(); die(e.message || 'the Worker did not start'); }; w.onmessage = ({ data: o }) => { if (o.ready) { clearTimeout(limit); loft.ready = true; return told(); } if (o.error) return die(o.error); const j = waiting.get(o.id); waiting.delete(o.id); j?.done(o.out); }; return loft;
  }
  root.OstojaEasel = { aloft, needs, shown, large, whole, pieces, patches, scrap, open, edit, ROWS };
})(globalThis);
