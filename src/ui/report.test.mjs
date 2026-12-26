// Reports the player sends (PLAN 246, 247, 252-254, 257-259).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import './words.js'; import './meter.js';
const { device, KINDS, PLACES } = OstojaReport, words = String(readFileSync(new URL('./words.js', import.meta.url)));
function make({ store = new Map(), look = {}, answer = () => ({ ok: true, status: 200 }), errors = [] } = {}) {
  let time = 1e12; const calls = [], st = { sheet: 'report', lang: 'en', version: '0.5.0', look: { quality: 'auto', dice: 'malachite', ...look } }, keep = { getItem: k => store.get(k) ?? null, setItem: (k, v) => { if (keep.full) throw new Error('full'); store.set(k, String(v)); }, removeItem: k => store.delete(k) };
  const r = OstojaReport({ st, words: { say: (k, o) => o ? `${k} ${JSON.stringify(o)}` : k }, sq: () => '', B: (kind, a, html) => `<b data-a="${a}">${html}</b>`, btn: (a, html, c) => `<b class="${c}" data-a="${a}">${html}</b>`, ic: () => '', esc: s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), keep, page: { querySelector: () => null }, log: { list: () => errors }, hide: l => l, server: 'https://x', draw() {}, now: () => time, shut() { st.sheet = null; },
    set(v) { const [p, x] = v.split('='); st.look[p.slice(5)] = x; }, shrink: async f => { if (f === 'bad') throw new Error('x'); return `data:image/webp;base64,${f}`; }, fetch: async (url, o) => { const b = JSON.parse(o.body); calls.push([url.replace('https://x/v1/ostoja/', ''), b]); const a = await answer(url, b, calls.length); if (!a) throw new Error('no net'); return { json: async () => a.body ?? null, ...a }; } });
  const p = { r, st, keep, store, calls, box: () => JSON.parse(store.get('ostoja.outbox') || '[]'), html: () => r.sheets.report(), async send(text = 'It broke', kind = 'bug') { r.actions.report(); r.actions.rkind(kind); r.typed({ value: text }); r.actions.rsend(); await new Promise(ok => setTimeout(ok, 5)); }, later(ms) { time += ms; } }; return p;
}
const lookWith = (simple, f) => { const v = globalThis.OstojaView, d = globalThis.OstojaDice; globalThis.OstojaView = { ...v, simple }; globalThis.OstojaDice = { ...d, LOOKS: [{ id: 'malachite' }, { id: 'crystal', clear: true }] }; try { return f(); } finally { globalThis.OstojaView = v; globalThis.OstojaDice = d; } };

test('a report goes with its kind, place, text and picture; the draft goes, the same phone number stays', async () => {
  const p = make(); p.r.actions.report(); p.r.actions.rplace('game.trade'); await p.r.picked('QUJD'); await p.send();
  const [path, b] = p.calls.find(c => c[0] === 'feedback'); assert.equal(path, 'feedback'); assert.deepEqual([b.kind, b.place, b.text, b.picture, b.version], ['bug', 'game.trade', 'It broke', 'QUJD', '0.5.0']);
  assert.match(b.phone, /^[0-9a-f]{24}$/); assert.match(b.id, /^[a-z0-9]{1,12}-[a-z0-9]{1,12}$/); assert.deepEqual(Object.keys(b).sort(), ['id', 'info', 'kind', 'phone', 'picture', 'place', 'text', 'version']); assert.ok(JSON.stringify(b.info).length < 8000);
  assert.deepEqual(p.box(), []); assert.equal(p.store.has('ostoja.draft'), false); assert.match(p.html(), /rep\.thanks/); p.r.actions.rend(); assert.equal(p.st.sheet, 'settings');
  p.later(61_000); p.st.sheet = 'report'; await p.send('Again'); assert.equal(p.calls.filter(c => c[0] === 'feedback').at(-1)[1].phone, b.phone);
});
test('493: report text grows as it is typed and keeps the draft', () => {
  const p = make(), text = { value: 'A short report', style: {}, scrollHeight: 65 };
  p.r.typed(text);
  assert.equal(text.style.height, '65px');
  text.value += '\nMore detail';
  text.scrollHeight = 145;
  p.r.typed(text);
  assert.equal(text.style.height, '145px');
  assert.equal(p.store.get('ostoja.draft'), text.value);
});
test('without the internet it waits on the phone and goes later, once', async () => {
  let net = false; const p = make({ answer: () => net && { ok: true, status: 200 } }); await p.send(); assert.match(p.html(), /rep\.wait/); assert.equal(p.box().length, 1);
  net = true; assert.equal(await p.r.flush(), 'ok'); assert.deepEqual(p.box(), []); const n = p.calls.length; await p.r.flush(); assert.equal(p.calls.length, n);
});
test('three a day and one a minute: it says so and the text stays', async () => {
  const p = make(); await p.send('one'); p.r.actions.rend(); await p.send('two'); assert.match(p.html(), /rep\.no\.minute/); assert.equal(p.store.get('ostoja.draft'), 'two');
  for (const t of ['two', 'three']) { p.later(61_000); await p.send(t); p.r.actions.rend(); } p.later(61_000); await p.send('four'); assert.match(p.html(), /rep\.no\.day/); assert.equal(p.calls.filter(c => c[0] === 'feedback').length, 3);
  p.later(86_400_000); await p.send('four'); assert.match(p.html(), /rep\.thanks/);
});
test('nothing goes without a kind or a text; a blocked phone, a full phone and a bad picture are said plainly', async () => {
  const p = make({ answer: () => ({ ok: false, status: 403, body: { error: 'blocked' } }) }); p.r.actions.report(); p.r.typed({ value: 'x' }); p.r.actions.rsend(); assert.match(p.html(), /rep\.kind\.bug/); assert.equal(p.calls.length, 0);
  await p.send('  '); assert.match(p.html(), /rep\.no\.text/); await p.r.picked('bad'); assert.match(p.html(), /rep\.no\.pic/); await p.send('x'); assert.match(p.html(), /rep\.no\.blocked/); assert.deepEqual(p.box(), []);
  p.keep.full = true; await p.send('x'); assert.match(p.html(), /rep\.no\.space/);
});
test('258: "It lags" asks first, only about what is not so already; the switches work both ways', () => {
  lookWith(false, () => { const p = make({ look: { quality: 'ladna', dice: 'crystal' } }); p.r.actions.report(); p.r.actions.rkind('lag'); let h = p.html(); assert.match(h, /rplain/); assert.match(h, /rdice/); p.r.actions.rplain(); assert.equal(p.st.look.quality, 'lekka'); p.r.actions.rplain(); assert.equal(p.st.look.quality, 'ladna'); p.r.actions.rtry(); assert.deepEqual(p.st.look, { quality: 'lekka', dice: 'malachite' }); assert.equal(p.st.sheet, null); });
  lookWith(true, () => { const p = make(); p.r.actions.report(); p.r.actions.rkind('lag'); assert.doesNotMatch(p.html(), /flo /, 'simple fields and solid dice already: straight to the text'); const q = make({ look: { dice: 'crystal' } }); q.r.actions.report(); q.r.actions.rkind('lag'); assert.doesNotMatch(q.html(), /rplain/); assert.match(q.html(), /rdice/); q.r.actions.rpop(''); assert.doesNotMatch(q.html(), /flo /); });
});
test('the short word back: which version has it, once asked and kept; the text of a report is never code', async () => {
  let id; const p = make({ answer: (url, b) => { if (/answers/.test(url)) return { ok: true, status: 200, body: [{ id, answer: '0.6' }] }; id = b.id; return { ok: true, status: 200 }; } }); await p.send('<img src=x> ab'); p.r.actions.rend(); assert.doesNotMatch(p.r.entry(), /rep\.fixed/); p.later(86_400_000); await p.r.answers(); assert.match(p.r.entry(), /&#60;img src=x&#62; ab.*rep\.fixed \{"v":"0\.6"\}/); const n = p.calls.length; p.later(86_400_000); await p.r.answers(); assert.equal(p.calls.length, n);
});
test('Back closes the small window first; many long errors never make a report too large', () => {
  const errors = Array.from({ length: 9 }, () => ({ what: 'é"'.repeat(700), stack: '"\n'.repeat(700), version: '1', screen: 'game', count: 1, last: 1 })), p = make({ errors }); p.r.actions.report(); p.r.actions.rpop('place'); assert.ok(p.r.back()); assert.equal(p.st.sheet, 'report'); assert.ok(p.r.back()); assert.equal(p.st.sheet, 'settings'); assert.equal(p.r.back(), false); assert.ok(JSON.stringify(p.r.about()).length <= 7000);
});
test('the phone out of the words of its browser; every kind, place and line has its words', () => {
  assert.deepEqual((({ model, system, browser }) => [model, system, browser])(device({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A; wv) AppleWebKit/537.36 Version/4.0 Chrome/120.0.1 Mobile' })), ['Pixel 7', 'Android 14', '120']); assert.equal(device({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) Chrome/120.0' }).model, '');
  for (const k of [...KINDS.map(k => `kind.${k}`), ...Object.entries(PLACES).flatMap(([g, l]) => [`at.${g}`, ...l.map(x => `at.${g}.${x}`)]), 'no.text', 'no.day', 'no.minute', 'no.space', 'no.pic', 'no.blocked', 'no.bad', ...['version', 'model', 'system', 'browser', 'memory', 'cores', 'screen', 'language', 'simpleFields', 'quality', 'dice', 'framesPerSecond', 'late', 'stops'].map(k => `d.${k}`)]) assert.ok(words.includes(`'rep.${k}':`), k);
});
test('the meter that only counts never decides anything', () => { const said = [], m = OstojaMeter.make({ only: true, down: x => said.push(x), ready: () => said.push('ready') }), n = OstojaMeter.seen.halts; for (let i = 0; i < 9; i++) { m.frame(900); m.tap(900); m.loaded(99_999); } assert.deepEqual(said, []); assert.equal(OstojaMeter.seen.halts, n + 9); });
