// Measures the built app as a weak and a middle phone would run it: start, first island, pinch, pan, sharpness, dice, windows, rest. .loki/performance-checklist.md says what for.
//   node tools/measure.mjs <folder of the built app> [more folders to compare] [--port 8877] [--slow 6] [--size duza] [--times 3] [--view 360x800x2] [--map: only the island, no dice and no further games]
// It serves the folders and prints a line for Playwright (browser_run_code: a function of a page) that opens the app in a small window of its own, slowed down, and returns at once. The screen's pixel ratio is only claimed (the canvases are as large as on the phone, the window is not).
// The numbers come back here; when all runs are in, the medians are printed. A number over its limit (LIMITS) ends the program with 1. A run whose page was hidden on the way, or lost its slow-down, is played again.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const only = args.includes('--map') && !!args.splice(args.indexOf('--map'), 1), port = +opt('port', 8877), slow = +opt('slow', 6), size = opt('size', 'duza'), times = +opt('times', 3), [vw, vh, vd] = opt('view', '360x800x2').split('x').map(Number), folders = args.map(f => path.resolve(f)); if (!folders.length) throw new Error('which folder?');
// what must hold on the last folder, the weak phone (--slow 6); times in ms, soft: the part of the island that is drawn with less than .76 of the screen's pixels
const LIMITS = { menu: 3000, island: 1500, 'pinch in p95': 34, 'pinch in longest': 100, 'pan p95': 34, 'pan longest': 100, 'pinch out p95': 34, 'pinch out longest': 100, 'out: soft worst %': 0, 'in: sharp middle': 150, 'in: sharp all': 1000, 'dice begin': 150, 'dice p95': 34, 'window slowest': 200, 'rest: work ms/s': 20, 'canvas MB': 150 };
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg' }, PAGE = fs.readFileSync(new URL('./measure-page.js', import.meta.url), 'utf8');
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="app.css"><style>body{margin:0;background:#0c2530}#app{position:fixed;inset:0;overflow:hidden}</style><body><div id="app"></div><script>Object.defineProperty(window, 'devicePixelRatio', { get: () => ${vd} })</script><script>${PAGE}</script><script src="parts.js"></script><script>OSTOJA_DATA=null;OSTOJA_SND=null</script><script src="app.js"></script><script>measure.start().then(() => measure.auto({ size: '${size}', slow: ${slow}, map: ${only} }))</script>`;
const got = folders.map(() => []), line = [], tries = new Map(); for (let i = 0; i < times; i++) for (let n = 0; n < folders.length; n++) line.push(n); let runs = 0;
const server = http.createServer((q, r) => {
  if (q.headers.host !== `127.0.0.1:${port}` || q.method === 'POST' && q.headers.origin !== `http://127.0.0.1:${port}`) { r.writeHead(403).end(); return; }      // only the page it serves itself, no other site open in the browser
  const url = new URL(q.url, 'http://x'), [, n, ...rest] = url.pathname.split('/'), root = folders[+n];
  if (q.method === 'POST') { if (!root) { r.writeHead(404).end(); return; } let t = ''; q.on('data', d => { t += d; }); q.on('end', () => { let d; try { d = JSON.parse(t); } catch { /* not a result */ } if (!d || typeof d !== 'object') { r.writeHead(400).end(); return; }
    const name = `${path.basename(path.dirname(folders[+n]))}/${path.basename(folders[+n])}`, k = (tries.get(runs) || 0) + 1, lost = d.hidden || slow > 1 && !(d['slowed down, at the end'] > slow * .6);      // a run whose page was hidden, or was no longer slowed down at the end, says nothing: once more
    if (lost && !d.error && k < 3) { tries.set(runs, k); console.log(`run ${runs + 1}: ${name} once more (${d.hidden ? 'hidden' : `slowed down only ${(+d['slowed down, at the end']).toFixed(1)} times at the end`})`); r.end(`/${n}/measure.html?${Date.now()}`); return; }
    got[+n].push(d); console.log(`run ${++runs}/${folders.length * times}: ${name}${d.error ? ` ERROR ${String(d.error).replace(/[\x00-\x1f\x7f]/g, ' ')}` : ''}${lost ? ' (NOT slowed down to the end)' : ''}`); const next = line.shift(); r.end(next === undefined ? '' : `/${next}/measure.html?${Date.now()}`); if (next === undefined) report(); }); return; }
  if (url.pathname === '/run.js') { r.end(RUN); return; } if (!root) { r.writeHead(404).end(); return; } const f = rest.join('/');
  if (f === 'measure.html') { r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(html); return; }
  if (f === 'easel.js' && slow > 1) { r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }).end(fs.readFileSync(path.join(root, f), 'utf8') + SLOWED); return; }
  let file = ''; try { file = path.resolve(root, decodeURIComponent(f)); } catch { /* a broken address */ } if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(file).pipe(r);
}).listen(port, '127.0.0.1');
// The browser slows down only the page, not its Workers: so the Worker of the island waits after every step of its drawing and every picture it hands over, until the step has taken as long as on the slow phone
const SLOWED = `\n;(() => { if (typeof WorkerGlobalScope === 'undefined' || self.name === 'sky') return; const K = ${slow}, spin = t => { const end = performance.now() + (performance.now() - t) * (K - 1); while (performance.now() < end); };
  const slowly = steps => ({ next(v) { const t = performance.now(); try { return steps.next(v); } finally { spin(t); } }, return: v => steps.return(v), throw: e => steps.throw(e), [Symbol.iterator]() { return this; } });
  for (const [o, n] of [[OstojaBoard, 'drawing'], [OstojaSea, 'nearing']]) { const f = o[n]; o[n] = (...a) => slowly(f(...a)); }
  for (const [o, n] of [[OffscreenCanvas.prototype, 'transferToImageBitmap'], [self, 'createImageBitmap']]) { const f = o[n]; o[n] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { spin(t); } }; } })();\n`;
// The page is a small window of its own, as large as the phone's screen (a tab is hidden, and draws no frames, as soon as another tab of its window is looked at). It plays all runs one after the other by itself and sends each result here; the browser only slows it down
const RUN = `async page => {
  const opened = page.context().waitForEvent('page'); await page.evaluate(() => { window.open('about:blank', '_blank', 'popup,width=${vw},height=${vh}'); }); const p = await opened;
  const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: ${slow} }); await p.goto('http://127.0.0.1:${port}/${line.shift()}/measure.html'); return 'started';
}`;
console.log(`run this in the browser:\nasync page => { const f = (0, eval)('(' + await (await page.request.get('http://127.0.0.1:${port}/run.js')).text() + ')'); return f(page); }`);
function report() {
  const names = [...new Set(got.flat().flatMap(d => Object.keys(d)))].filter(n => n !== 'error'), mid = (l, n) => { const v = l.map(d => d[n]).filter(x => typeof x === 'number').sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN; }; let bad = 0;
  console.log(`\nsize ${size}, ${vw}x${vh} at ${vd}, ${slow} times slower, median of ${times}\n| what | ${folders.map(f => path.basename(f)).join(' | ')} | limit |\n|---|${folders.map(() => '---|').join('')}---|`);
  for (const n of names) { const v = got.map(l => mid(l, n)), max = LIMITS[n], over = max !== undefined && !(v.at(-1) <= max + .05); if (over) bad++; const words = got.map(l => l.at(-1)?.[n]); if (typeof words.at(-1) === 'string') { console.log(`| ${n} | ${words.join(' | ')} | |`); continue; } console.log(`| ${n} | ${v.map(x => Number.isNaN(x) ? '-' : x.toFixed(x < 10 ? 1 : 0)).join(' | ')} | ${max ?? ''}${over ? ' OVER' : ''} |`); }
  server.close(); server.closeAllConnections?.(); process.exitCode = bad || got.flat().some(d => d.error) ? 1 : 0;
}
