// In the page of tools/measure.mjs: starts the app like phone/web/start.js, plays a fixed piece of a game and measures it.
globalThis.measure = (() => {
  const M = { menu: 0, hidden: document.hidden }, nap = ms => new Promise(ok => setTimeout(ok, ms)), frame = () => new Promise(ok => requestAnimationFrame(ok)), painted = async () => { await frame(); await nap(0); }, long = [];
  try { new PerformanceObserver(l => long.push(...l.getEntries().map(e => [e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }); } catch { /* not in this browser */ }
  document.addEventListener('visibilitychange', () => { M.hidden ||= document.hidden; });      // a hidden tab draws no frames: its numbers mean nothing
  const canvases = new Set(), make = document.createElement; document.createElement = function (n, ...a) { const e = make.call(this, n, ...a); if (n === 'canvas') canvases.add(new WeakRef(e)); return e; };
  const megabytes = () => { let n = 0; for (const r of canvases) { const c = r.deref(); if (c) n += c.width * c.height * 4; } return n / 1e6; };
  let seed = 7; Math.random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const box = o => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
  let app, el; const load = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([n, i]); i.onerror = () => no(new Error(`picture missing: ${n}`)); i.src = `parts/${n}.webp`; });
  M.start = async () => {
    try {
      el = document.getElementById('app'); const art = Object.fromEntries(await Promise.all(Object.keys(OSTOJA_PARTS).filter(n => !/duze|portret|mewa/.test(n)).map(load)));
      app = M.app = OstojaApp.mount(el, art, { store: box({ 'ostoja.settings': '{"play.hints":false}' }) }); app.draw(); await painted(); await painted(); M.menu = performance.now();
    } catch (e) { M.error = e; document.title = e.message; }
  };
  // ---- the frames of one stretch: when each came, and how long the work in it held the page up
  const stages = [], stage = name => stages.push([performance.now(), name]);
  async function frames(name, out, f) { stage(name); const at = [performance.now()]; let on = true; const go = t => { at.push(performance.now()); if (on) requestAnimationFrame(go); }; requestAnimationFrame(go); const r = await f(); on = false; const d = at.slice(2).map((t, i) => t - at[i + 1]).sort((a, b) => a - b); out[`${name} median`] = d[d.length >> 1]; out[`${name} p95`] = d[Math.floor(d.length * .95)]; out[`${name} longest`] = d.at(-1); return r; }
  // ---- fingers
  const view = () => el.querySelector('.view'), touch = (type, id, x, y) => view().dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 71, bubbles: true, cancelable: true, clientX: x, clientY: y }));
  const over = async (ms, f) => { const t0 = performance.now(); for (let t = 0; t < 1;) { await frame(); t = Math.min(1, (performance.now() - t0) / ms); f(t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2); } };
  async function pinch(from, to, ms, each) { const cx = 180, cy = 380, set = (type, d) => { touch(type, 71, cx - d / 2, cy - d / 3); touch(type, 72, cx + d / 2, cy + d / 3); }; set('pointerdown', from); await over(ms, k => { set('pointermove', from * (to / from) ** k); each?.(); }); set('pointerup', to); }
  async function pan(path, ms, each) { let [x, y] = path[0]; touch('pointerdown', 71, x, y); for (const [a, b] of path.slice(1)) { const [u, v] = [x, y]; await over(ms, k => { touch('pointermove', 71, x = u + (a - u) * k, y = v + (b - v) * k); each?.(); }); } touch('pointerup', 71, x, y); }
  // ---- how sharp the island is right now: canvas pixels per screen pixel at points of the screen where it lies; the least of them counts, and the part of them under .76 (the plain picture is shown up to 1.3 times its size, src/ui/view.js level)
  function sharp(middle) {
    const w = el.querySelector('.v-world'), b = view().getBoundingClientRect(), W = w.getBoundingClientRect(), dpr = devicePixelRatio, l = [...w.querySelectorAll('canvas')].filter(c => !c.style.opacity && c.width && c.style.display !== 'none' && getComputedStyle(c).visibility !== 'hidden').map(c => { const r = c.getBoundingClientRect(); return [r, c.width / (r.width * dpr)]; }), out = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 15; j++) { const x = b.left + b.width * (i + .5) / 9, y = b.top + b.height * (j + .5) / 15; if (x < W.left + W.width * .12 || x > W.right - W.width * .12 || y < W.top + W.height * .2 || y > W.bottom - W.height * .15 || middle && Math.hypot(x - 180, y - 380) > 90) continue; let k = 0; for (const [r, s] of l) if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) k = s; out.push(k); }      // the last one lies on top
    return { least: out.length ? Math.min(...out) : 1, most: Math.max(1, ...out), soft: out.length ? out.filter(k => k < .76).length / out.length * 100 : 0 };
  }
  async function until(f, limit = 15000) { const t = performance.now(); while (!f() && performance.now() - t < limit) await frame(); return performance.now() - t; }
  const quiet = async (ms = 700, limit = 25000) => { const t0 = performance.now(); let last = t0; while (performance.now() - last < ms && performance.now() - t0 < limit) { if (app.V?.busy) last = performance.now(); await nap(50); } };
  M.play = async ({ size }) => {
    if (M.error) throw M.error; const out = { menu: M.menu, 'menu: longest block after': 0 }; await nap(2500); out['menu: longest block after'] = Math.max(0, ...long.filter(([t]) => t > M.menu).map(x => x[1]));
    // a new game, after four seconds on its screen: from the tap until the island is there, and until it is sharp
    stage('new game'); app.st.set.size = size; app.st.look.time = 'dzien'; app.DO.go('setup'); app.draw(); await nap(4000); let t = performance.now(); app.begin(false); { const g = app.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5] }; } app.draw();
    await until(() => app.V && !view().classList.contains('v-new') && app.V.z); out.island = performance.now() - t; await until(() => sharp().soft === 0); out['island sharp'] = performance.now() - t; out['new game: longest block'] = Math.max(0, ...long.filter(([a]) => a > t).map(x => x[1]));
    const whole = app.V.z, near = app.near(), k = Math.min(3, near * 1.1 / whole), a = 80, b = a * k; out['whole: canvas per screen pixel'] = sharp().least;
    // the first pinch comes at once, before anything is ready ahead
    await frames('pinch in', out, () => pinch(a, b, 600)); out['in: sharp middle'] = await until(() => sharp(true).least >= .76); out['in: sharp all'] = out['in: sharp middle'] + await until(() => sharp().soft === 0); out['in: least canvas per screen pixel'] = sharp().least;
    await quiet(); await frames('pan', out, () => pan([[250, 500], [90, 330], [260, 300], [120, 520], [250, 500]], 450)); await quiet();
    { let worst = 0, n = 0, soft = 0; await pan([[250, 500], [90, 330], [260, 300], [120, 520], [250, 500]], 450, () => { const s = sharp().soft; worst = Math.max(worst, s); n++; soft += s > 0; }); out['pan: soft worst %'] = worst; out['pan: soft frames %'] = soft / n * 100; } await quiet();
    await frames('pinch out', out, () => pinch(b, a, 600)); await quiet(); await pinch(a, b, 500); await quiet();
    { let worst = 0, n = 0, soft = 0, least = 9; await pinch(b, a, 900, () => { const s = sharp(); worst = Math.max(worst, s.soft); least = Math.min(least, s.least); n++; soft += s.soft > 0; }); out['out: soft worst %'] = worst; out['out: soft frames %'] = soft / n * 100; out['out: least canvas per screen pixel'] = least; out['out: sharp after'] = await until(() => sharp().soft === 0); } await quiet();
    await frames('again in', out, () => pinch(a, b, 500)); out['again: sharp all'] = await until(() => sharp().soft === 0); await quiet();
    { let worst = 0; await pinch(b, b * 1.6, 500); out['closest: sharp all'] = await until(() => sharp().soft === 0); await quiet(); await pinch(b * 1.6, a, 900, () => { worst = Math.max(worst, sharp().soft); }); out['far out: soft worst %'] = worst; await quiet(); }
    // the dice, three throws
    stage('before the dice');     for (let i = 0; i < 40 && !OstojaDice.state().ready; i++) await nap(250); out['dice 3D'] = OstojaDice.state().ready ? 1 : 0; const fx = el.querySelector('.fx'), d = [], begin = [];
    for (let i = 0; i < 3; i++) { t = performance.now(); let first = 0; stage(`throw ${i + 1}`); const at = [], r = OstojaDice.roll(fx, { dice: [2, 5], corner: { x: 280, y: 560 }, behind: OstojaDice.under(view(), app.V), heard: () => { first = performance.now(); } }); let on = true; OstojaView.rest(6000); const go = () => { if (first) at.push(performance.now()); if (on) requestAnimationFrame(go); }; requestAnimationFrame(go); await r.shown; on = false; OstojaView.rest(0); await r.gone; begin.push(first - t); d.push(...at.slice(1).map((x, j) => x - at[j])); await nap(200); }
    d.sort((x, y) => x - y); out['dice begin'] = Math.max(...begin); out['dice median'] = d[d.length >> 1]; out['dice p95'] = d[Math.floor(d.length * .95)]; out['dice longest'] = d.at(-1); out['dice sharpness'] = OstojaDice.state().sharp;
    // windows: from the tap until it is on the screen
    let slowest = 0; for (const [name, open] of [['trade', () => app.DO.sheet('trade')], ['build', () => app.DO.sheet('build')], ['tales', () => app.DO.sheet('tales')], ['pause', () => app.DO.sheet('pause')], ['settings', () => app.DO.sheet('settings')], ['stats', () => app.DO.sheet('stats')]]) { stage(`window ${name}`); t = performance.now(); open(); app.draw(); await painted(); const ms = performance.now() - t; out[`window ${name}`] = ms; slowest = Math.max(slowest, ms); app.DO.close(); app.draw(); await nap(250); } out['window slowest'] = slowest;
    out['canvas MB'] = megabytes(); { const [at, ms] = long.reduce((a, b) => b[1] > a[1] ? b : a, [0, 0]); out['longest block in all'] = ms; out['longest block at'] = stages.findLast(x => x[0] <= at + ms)?.[1] || 'start'; } for (const seed of [11, 12, 13]) { app.st.set.seed = seed; app.begin(false); app.draw(); await nap(300); await quiet(); } out['canvas MB, four games on'] = megabytes(); app.st.look.time = 'zmienna'; app.draw(); await quiet(); return out;
  };
  return M;
})();
