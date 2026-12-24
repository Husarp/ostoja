// Measures the built app as a weak and a middle phone would run it: start, first island, pinch, pan, sharpness, dice, windows, rest. .loki/performance-checklist.md says what for.
//   node tools/measure.mjs <folder of the built app> [more folders to compare] [--port 8877] [--slow 6] [--size duza] [--times 3]
// It serves the folders and prints a line for Playwright (browser_run_code: a function of a page) that opens the app in tabs of its own, slowed down, and returns at once.
// The numbers come back here; when all runs are in, the medians are printed. A number over its limit (LIMITS) ends the program with 1. A run whose tab was hidden on the way is played again.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const port = +opt('port', 8877), slow = +opt('slow', 6), size = opt('size', 'duza'), times = +opt('times', 3), folders = args.map(f => path.resolve(f)); if (!folders.length) throw new Error('which folder?');
// what must hold on the last folder, the weak phone (--slow 6); times in ms, soft: the part of the island that is drawn with less than .85 of the screen's pixels
const LIMITS = { menu: 3000, island: 1500, 'pinch in p95': 34, 'pinch in longest': 100, 'pan p95': 34, 'pan longest': 100, 'pinch out p95': 34, 'pinch out longest': 100, 'out: soft worst %': 0, 'in: sharp middle': 150, 'in: sharp all': 1000, 'dice begin': 150, 'dice p95': 34, 'window slowest': 200, 'rest: work ms/s': 20, 'canvas MB': 150 };
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg' }, PAGE = fs.readFileSync(new URL('./measure-page.js', import.meta.url), 'utf8');
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="app.css"><style>body{margin:0;background:#0c2530}#app{position:fixed;inset:0;overflow:hidden}</style><body><div id="app"></div><script>${PAGE}</script><script src="parts.js"></script><script>OSTOJA_DATA=null;OSTOJA_SND=null</script><script src="app.js"></script><script>measure.start()</script>`;
const got = folders.map(() => []); let runs = 0;
const server = http.createServer((q, r) => {
  if (q.headers.host !== `127.0.0.1:${port}` || q.method === 'POST' && q.headers.origin !== `http://127.0.0.1:${port}`) { r.writeHead(403).end(); return; }      // only the page it serves itself, no other site open in the browser
  const url = new URL(q.url, 'http://x'), [, n, ...rest] = url.pathname.split('/'), root = folders[+n];
  if (q.method === 'POST') { if (!root) { r.writeHead(404).end(); return; } let t = ''; q.on('data', d => { t += d; }); q.on('end', () => { let d; try { d = JSON.parse(t); } catch { /* not a result */ } if (!d || typeof d !== 'object') { r.writeHead(400).end(); return; } r.end('ok'); got[+n].push(d); console.log(`run ${++runs}/${folders.length * times}: ${path.basename(path.dirname(folders[+n]))}/${path.basename(folders[+n])}${d.error ? ` ERROR ${String(d.error).replace(/[\x00-\x1f\x7f]/g, ' ')}` : ''}`); if (runs === folders.length * times) report(); }); return; }
  if (url.pathname === '/run.js') { r.end(RUN); return; } if (!root) { r.writeHead(404).end(); return; } const f = rest.join('/');
  if (f === 'measure.html') { r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(html); return; }
  let file = ''; try { file = path.resolve(root, decodeURIComponent(f)); } catch { /* a broken address */ } if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(file).pipe(r);
}).listen(port, '127.0.0.1');
const RUN = `async page => {
  for (let i = 0; i < ${times}; i++) for (let n = 0; n < ${folders.length}; n++) for (let again = 0; again < 4; again++) {
    const p = await page.context().newPage(); let d; await p.bringToFront();
    try {
      const c = await p.context().newCDPSession(p); await c.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 2, mobile: true }); await c.send('Performance.enable');
      const url = 'http://127.0.0.1:${port}/' + n + '/measure.html'; await c.send('Emulation.setCPUThrottlingRate', { rate: ${slow} }); await p.goto(url); await p.waitForFunction(() => window.measure?.menu, null, { timeout: 60000, polling: 200 });
      d = await p.evaluate(o => measure.play(o), { size: '${size}' });
      const cpu = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value])), a = await cpu(); await p.waitForTimeout(6000); const b = await cpu(); d['rest: work ms/s'] = (b.TaskDuration - a.TaskDuration) * 1000 / (b.Timestamp - a.Timestamp); d['rest: styles/s'] = (b.RecalcStyleCount - a.RecalcStyleCount) / (b.Timestamp - a.Timestamp); d['JS heap MB'] = b.JSHeapUsedSize / 1e6;
    } catch (e) { d = { error: String(e.message).slice(0, 300) }; }
    const lost = await p.evaluate(() => measure.hidden).catch(() => false); if (lost && again < 3) { await p.close(); continue; }
    await p.evaluate(x => fetch('/' + x.n + '/done', { method: 'POST', body: JSON.stringify(x.d) }).then(r => r.text()), { n, d }).catch(() => {}); await p.close(); break;
  }
}`;
console.log(`run this in the browser:\nasync page => { const f = (0, eval)('(' + await (await page.request.get('http://127.0.0.1:${port}/run.js')).text() + ')'); f(page); }`);
function report() {
  const names = [...new Set(got.flat().flatMap(d => Object.keys(d)))].filter(n => n !== 'error'), mid = (l, n) => { const v = l.map(d => d[n]).filter(x => typeof x === 'number').sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN; }; let bad = 0;
  console.log(`\nsize ${size}, ${slow} times slower, median of ${times}\n| what | ${folders.map(f => path.basename(f)).join(' | ')} | limit |\n|---|${folders.map(() => '---|').join('')}---|`);
  for (const n of names) { const v = got.map(l => mid(l, n)), max = LIMITS[n], over = max !== undefined && !(v.at(-1) <= max + .05); if (over) bad++; const words = got.map(l => l.at(-1)?.[n]); if (typeof words.at(-1) === 'string') { console.log(`| ${n} | ${words.join(' | ')} | |`); continue; } console.log(`| ${n} | ${v.map(x => Number.isNaN(x) ? '-' : x.toFixed(x < 10 ? 1 : 0)).join(' | ')} | ${max ?? ''}${over ? ' OVER' : ''} |`); }
  server.close(); server.closeAllConnections?.(); process.exitCode = bad || got.flat().some(d => d.error) ? 1 : 0;
}
