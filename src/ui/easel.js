// The island is painted away from the screen: the same drawing code (src/board.js) in a Worker of its own, so a finger is never held up by it (review 4, point 3). The finished pictures come back one by one.
// This file runs on both sides. In the Worker (easel.js of the built app: the drawing code and this file) it takes jobs; on the page OstojaEasel.open() gives the way there. Where a browser has no such Worker, or it fails, the view paints by itself as before.
(root => {
  const ROWS = 96, inside = typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope, zero = (...list) => { for (const c of list) c.width = c.height = 0; };
  // the whole island: land, what lies in the water around it, the lights of the windows (the last two half as large, they are soft)
  function* whole(want, W, F, art, s) {
    const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s, x: 0, y: 0, w: F.w, h: F.h, whole: true, half: true, bands: ROWS });
    const { dark, bright } = yield* OstojaSea.nearing(d, W * s / 2 / 230, d.coast.width, d.coast.height, ROWS); zero(d.coast, d.mirror, d.shoal);      // shallows and dark reflections under the cliffs, as in the big scene (src/sea.js)
    return { land: d.land, dark, bright, lamps: d.lights };
  }
  // Sharp pieces for a closer zoom: list [{ S canvas pixels per picture pixel, x, y, t side in picture pixels }]. Each reaches 8 pixels under its neighbour, or a hairline of water would show between two of them
  function* pieces(want, W, F, art, list) {
    const out = [], x0 = Math.min(...list.map(k => k.x)), y0 = Math.min(...list.map(k => k.y)), { S, t } = list[0], cols = Math.round((Math.max(...list.map(k => k.x)) - x0) / t) + 1, rows = Math.round((Math.max(...list.map(k => k.y)) - y0) / t) + 1, side = Math.round(t * S);
    const draw = function* (x, y, w, h) { const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s: S, x, y, w: w + 8 / S, h: h + 8 / S, dark: true, bands: ROWS }); zero(d.lights, d.coast, d.mirror, d.shoal); return d.land; };
    const sheet = list.length > 1 && cols * rows === list.length ? yield* draw(x0, y0, cols * t, rows * t) : null;      // neighbours are drawn as one picture and cut: half the work of one after the other
    for (const { x, y } of list) {
      let c; if (sheet) { c = document.createElement('canvas'); c.width = c.height = side + 8; c.getContext('2d').drawImage(sheet, Math.round((x0 - x) * S), Math.round((y0 - y) * S)); } else c = yield* draw(x, y, t, t);
      const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-in'; for (let k = 0; k < 4; k++) { const e = side + (k > 1); for (const [i, j, w, h] of [[e, 0, c.width - e, c.height], [0, e, e, c.height - e]]) { g.save(); g.beginPath(); g.rect(i, j, w, h); g.clip(); g.drawImage(c, i, j, w, h, i, j, w, h); g.restore(); } } g.globalCompositeOperation = 'source-over'; yield c;      // but nothing half-clear there: the shallows would lie on the neighbour's a second time (the first of the 8 pixels keeps a part, for the soft edge of the neighbour)
      out.push(c);
    }
    if (sheet) zero(sheet); return out;
  }
  // parts of the whole island, drawn anew because somebody has built there: rects [[x, y, w, h] in canvas pixels, s of them for one picture pixel] -> ground and lights of each, one after the other
  function* patches(want, W, F, art, s, rects) { const out = {}; for (const [i, [x, y, w, h]] of rects.entries()) { const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s, x: x / s, y: y / s, w: w / s, h: h / s, half: true, bands: ROWS }); zero(d.coast, d.mirror, d.shoal); out[`${i}a`] = d.land; out[`${i}b`] = d.lights; } return out; }
  // a small flat piece of a map, for the settings
  function* scrap(want, W, F, art) { const d = yield* OstojaBoard.drawing(want, W, F.ox, F.oy, F.w, F.h, art, { s: 1, x: 0, y: 0, w: F.w, h: F.h, whole: true, bare: true, bands: ROWS }); zero(d.coast, d.mirror, d.shoal); return { land: d.land, lights: d.lights }; }
  // only the pictures this island needs are held: its fields, its coast, the harbours, and the houses of those who play
  const needs = want => { const teams = new Set(want.houses.map(h => String(h.team))), fields = new Set(want.cells.map(c => c.t + c.v)), ground = /^(klif|skarpa|skala|tyl|pl-|rzecz|droga-|nr-|trawa$|zwir$|piasek$|brzeg-)/; return n => { if (fields.has(n) || ground.test(n)) return true; const m = /^(?:port[abc](?:-m)?|wies\d|miasto\d)-(n|n-l|l|\d)$/.exec(n); return !!m && (!/\d/.test(m[1]) || teams.has(m[1])); }; };
  const KINDS = { scrap: (o, art) => scrap(o.want, o.W, o.F, art), whole: (o, art) => whole(o.want, o.W, o.F, art, o.s), patches: (o, art) => patches(o.want, o.W, o.F, art, o.s, o.rects), pieces: (o, art) => pieces(o.want, o.W, o.F, art, o.list) };

  // ---- in the Worker. Jobs come one after the other; between two short turns it listens, so a job nobody wants any more ends at once
  if (inside) {
    root.document = { createElement: () => new OffscreenCanvas(300, 150) }; root.OSTOJA_SND = root.OSTOJA_DATA = null;
    const loaded = { parts: new Map(), big: new Map(), far: new Map() }, jobs = [], cells = new Map(), running = [], QUIET = 40_000; let tidy = 0;
    const load = (dir, n) => { const m = loaded[dir]; if (!m.has(n)) m.set(n, fetch(`${dir}/${n}.webp`).then(r => { if (!r.ok) throw new Error(`picture missing: ${n}`); return r.blob(); }).then(b => createImageBitmap(b))); return m.get(n); };
    const pictures = { parts: {}, big: {}, far: {} };      // name -> picture; one list each, so that what is made from them (src/roads.js) is kept
    async function gather(want, big, far) {      // far: the plain pictures for the whole island; what has none is taken from the others
      const need = needs(want), get = async (dir, names) => { await Promise.all(names.filter(n => need(n) && !(n in pictures[dir])).map(async n => { pictures[dir][n] = await load(dir, n); })); };
      if (far) { const plain = root.OSTOJA_FAR || [], all = new Set(plain); await Promise.all([get('far', plain), get('parts', Object.keys(OSTOJA_PARTS).filter(n => !all.has(n)))]); for (const n in pictures.parts) if (!all.has(n)) pictures.far[n] = pictures.parts[n]; return pictures.far; }
      await Promise.all([get('parts', Object.keys(OSTOJA_PARTS)), big && get('big', OSTOJA_BIG)]); if (!big) return pictures.parts;
      const near = pictures.near ??= {}; for (const l of [pictures.parts, pictures.big]) for (const n in l) near[n] = l[n]; return near;
    }
    const free = () => { for (const p of loaded.big.values()) p.then(b => b.close(), () => {}); loaded.big.clear(); pictures.big = {}; pictures.near = null; };      // the large pictures are given back when nobody has looked closely for a while
    const breath = (() => { const c = new MessageChannel(), line = []; c.port1.onmessage = () => line.shift()(); return () => new Promise(ok => { line.push(ok); c.port2.postMessage(0); }); })();      // what has come in meanwhile is heard now (a timer would wait 4 ms every time)
    const flush = c => c?.width && c.height ? createImageBitmap(c, 0, 0, 1, 1).then(b => b.close()) : 0;
    async function next() { while (!running.length && jobs.length) await run(jobs.shift()); }
    async function run(o) {      // o.first: somebody is looking at that place now, so it is done before what is just being drawn
      running.push(o); try {
        if (o.big) { clearTimeout(tidy); tidy = setTimeout(free, QUIET); } const steps = KINDS[o.kind](o, await gather(o.want, o.big, o.want.plain && o.kind !== 'pieces')); let r = null;
        while (!o.off) { const t = performance.now(); do r = steps.next(); while (!r.done && performance.now() - t < 12); if (r.done) break; await flush(r.value); await breath(); const i = o.first ? -1 : jobs.findIndex(j => j.first); if (i >= 0) await run(jobs.splice(i, 1)[0]); }
        if (o.off) steps.return(); else { const out = Object.entries(r.value).map(([k, c]) => [k, c.transferToImageBitmap()]); zero(...Object.values(r.value)); postMessage({ id: o.id, out }, out.map(x => x[1])); }
      } catch (e) { postMessage({ id: o.id, error: String(e?.message || e) }); }
      running.splice(running.indexOf(o), 1);
    }
    root.onmessage = ({ data: o }) => {
      if (o.isle && o.cells) { cells.set(o.isle, o.cells); for (const k of cells.keys()) if (cells.size > 3) cells.delete(k); }
      if (o.stop) { const r = running.find(j => j.id === o.stop); if (r) r.off = true; const i = jobs.findIndex(j => j.id === o.stop); if (i >= 0) jobs.splice(i, 1); } else if (o.kind) { o.want.cells = cells.get(o.isle); jobs.push(o); next(); }
    };
    try { const g = new OffscreenCanvas(8, 8).getContext('2d'); g.filter = 'blur(1px)'; if (g.filter !== 'blur(1px)') throw new Error('no filter'); postMessage({ ready: true }); gather({ houses: [], cells: [] }, false, true).then(() => gather({ houses: [], cells: [] })).catch(() => {}); } catch (e) { postMessage({ error: String(e?.message || e) }); }      // the pictures every island needs are fetched and decoded before the first one is asked for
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
    try { if (!root.Worker || !root.OffscreenCanvas || !root.createImageBitmap) throw new Error('no Worker'); w = new Worker('easel.js'); } catch (e) { die(e.message); return desk; }
    w.onerror = e => { e.preventDefault?.(); die(e.message || 'the Worker did not start'); }; w.onmessage = ({ data: o }) => {
      if (o.ready) { clearTimeout(limit); desk.ready = true; return told(); } if (!o.id) return die(o.error); const j = waiting.get(o.id); waiting.delete(o.id);
      if (o.error) { if (j) waiting.set(o.id, j); return die(o.error); } if (!j) { o.out.forEach(([, b]) => b.close()); return; }
      const out = Object.fromEntries(o.out.map(([k, b]) => [k, card(b)])); j.out = j.kind === 'pieces' ? Object.values(out) : out; j.done?.(j.out);
    };
    function ask(kind, { want, ...rest }) {
      const { cells, ...more } = want, id = ++count, j = { kind, out: null, done: null, fail: null, then(done, fail) { j.done = done; j.fail = fail; if (j.out) Promise.resolve().then(() => j.done?.(j.out)); }, stop() { j.done = j.fail = null; if (waiting.delete(id)) w.postMessage({ stop: id }); else if (j.out) { zero(...Object.values(j.out)); j.out = null; } } };
      let isle = isles.get(cells); if (!isle) isles.set(cells, isle = ++count); const fresh = !known.includes(isle); if (fresh) { known.push(isle); if (known.length > 3) known.shift(); }      // the fields go over once: what is worked out for them there is kept
      waiting.set(id, j); w.postMessage({ id, kind, isle, ...fresh ? { cells } : {}, want: { ...more, cells: null }, ...rest }); return j;
    }
    function close() { die('closed'); desk = null; }
    return desk;
  }
  root.OstojaEasel = { needs, whole, pieces, patches, scrap, open, edit, ROWS };
})(globalThis);
