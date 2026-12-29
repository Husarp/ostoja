// Reports the player sends (PLAN 246, 247, 252-254, 257-259).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import './words.js'; import './meter.js';
const { device, KINDS, PLACES } = OstojaReport, words = String(readFileSync(new URL('./words.js', import.meta.url)));
const reply = (rank, dailyLimit, cooldownMs = 60_000, blocked = false) => ({ ok: true, status: 200, body: { rank, dailyLimit, cooldownMs, blocked } });
function make({ store = new Map(), look = {}, answer = () => ({ ok: true, status: 200 }), errors = [], model } = {}) {
  let time = 1e12, arrived = 0; const calls = [], st = { sheet: 'report', lang: 'en', version: '0.5.0', look: { quality: 'auto', dice: 'malachite', ...look } }, keep = { getItem: k => store.get(k) ?? null, setItem: (k, v) => { if (keep.full) throw new Error('full'); store.set(k, String(v)); }, removeItem: k => store.delete(k) };
  const r = OstojaReport({ st, words: { say: (k, o) => o ? `${k} ${JSON.stringify(o)}` : k }, sq: () => '', B: (kind, a, html) => `<b data-a="${a}">${html}</b>`, btn: (a, html, c) => `<b class="${c}" data-a="${a}">${html}</b>`, ic: () => '', esc: s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), keep, page: { querySelector: () => null }, log: { list: () => errors }, hide: l => l, server: 'https://x', model, arrived() { arrived++; }, draw() {}, now: () => time, shut() { st.sheet = null; },
    set(v) { const [p, x] = v.split('='); st.look[p.slice(5)] = x; }, shrink: async f => { if (f === 'bad') throw new Error('x'); return `data:image/webp;base64,${f}`; }, fetch: async (url, o) => { const b = JSON.parse(o.body); calls.push([url.replace('https://x/v1/ostoja/', ''), b]); const a = await answer(url, b, calls.length); if (!a) throw new Error('no net'); return { json: async () => a.body ?? null, ...a }; } });
  const p = { r, st, keep, store, calls, arrived: () => arrived, box: () => JSON.parse(store.get('ostoja.outbox') || '[]'), html: () => r.sheets.report(), async send(text = 'It broke', kind = 'bug') { r.actions.report(); await this.attempt(text, kind); }, async attempt(text, kind = 'bug') { r.actions.rkind(kind); r.typed({ value: text }); r.actions.rsend(); await new Promise(ok => setTimeout(ok, 5)); }, later(ms) { time += ms; } }; return p;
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
const inboxFull = { ok: false, status: 503, body: { error: 'full' } };
test('a full inbox asks before saving and Cancel or Back keeps the draft and screenshot', async () => {
  for (const cancel of [p => p.r.actions.rpop(''), p => p.r.back()]) {
    let full = true;
    const p = make({ answer: url => url.endsWith('/feedback') && full ? inboxFull : { ok: true, status: 200 } });
    p.r.actions.report();
    await p.r.picked('QUJD');
    await p.attempt('Keep this');
    assert.match(p.html(), /rep\.full\.cancel.*rep\.full\.later/);
    assert.deepEqual(p.box(), []);
    assert.equal(p.store.has('ostoja.reports'), false);
    cancel(p);
    assert.doesNotMatch(p.html(), /rep\.full\.later/);
    assert.equal(p.store.get('ostoja.draft'), 'Keep this');
    assert.match(p.html(), /data:image\/webp;base64,QUJD/);
    full = false;
    p.r.mail();
    await p.r.flush();
    assert.equal(p.calls.filter(c => c[0] === 'feedback').length, 1);
  }
});
test('Send later keeps the same report and screenshot, survives restart, and retries once space returns', async () => {
  let full = true;
  const answer = url => url.endsWith('/feedback') && full ? inboxFull : { ok: true, status: 200 };
  const p = make({ answer });
  p.r.actions.report();
  await p.r.picked('QUJD');
  await p.attempt('Send this later');
  const first = p.calls.find(c => c[0] === 'feedback')[1];
  p.keep.full = true;
  p.r.actions.rfulllater();
  assert.match(p.html(), /rep\.no\.space/);
  assert.equal(p.store.get('ostoja.draft'), 'Send this later');
  assert.deepEqual(p.box(), []);
  p.keep.full = false;
  p.r.actions.rfulllater();
  p.r.actions.rfulllater();
  assert.match(p.html(), /rep\.wait/);
  assert.equal(p.store.has('ostoja.draft'), false);
  assert.deepEqual(p.box(), [first]);
  const next = make({ store: p.store, answer });
  assert.equal(await next.r.flush(), 'full');
  assert.deepEqual(next.box(), [first]);
  full = false;
  next.r.mail();
  assert.equal(await next.r.flush(), 'ok');
  assert.deepEqual(next.box(), []);
  assert.equal(await next.r.flush(), 'ok');
  assert.deepEqual(next.calls.filter(c => c[0] === 'feedback').map(c => c[1]), [first, first]);
});
test('an older queued report can hit a full inbox while a new report waits for permission', async () => {
  let mode = 'offline', finishOld;
  const p = make({ answer: (url, b) => {
    if (!url.endsWith('/feedback')) return { ok: true, status: 200 };
    if (mode === 'offline') return null;
    if (mode === 'waiting' && b.text === 'Old') return new Promise(resolve => { finishOld = resolve; });
    return { ok: true, status: 200 };
  } });
  await p.send('Old');
  p.r.actions.rend();
  p.later(61_000);
  mode = 'waiting';
  p.r.actions.report();
  const sending = p.attempt('New');
  finishOld(inboxFull);
  await sending;
  assert.match(p.html(), /rep\.full\.later/);
  assert.deepEqual(p.box().map(x => x.text), ['Old']);
  p.r.actions.rpop('');
  mode = 'open';
  p.r.mail();
  assert.equal(await p.r.flush(), 'ok');
  assert.deepEqual(p.box(), []);
  assert.ok(p.calls.filter(c => c[0] === 'feedback').every(c => c[1].text === 'Old'));
  assert.equal(p.store.get('ostoja.draft'), 'New');
});
test('a send that joins an existing flush still shows its own rejection and retains the draft', async () => {
  let finishOld, online = false;
  const p = make({ answer: (url, b) => {
    if (!online || !url.endsWith('/feedback')) return null;
    if (b.text === 'Old') return new Promise(resolve => { finishOld = resolve; });
    return { ok: false, status: 400 };
  } });
  await p.send('Old'); assert.equal(p.box().length, 1); p.r.actions.rend(); p.later(61_000);
  online = true;
  p.r.actions.report(); const sending = p.attempt('New');
  finishOld({ ok: true, status: 200 }); await sending;
  assert.match(p.html(), /rep\.no\.bad/);
  assert.equal(p.store.get('ostoja.draft'), 'New');
  assert.deepEqual(p.box(), []);
});
test('an older server falls back to five a day and one a minute, keeping the draft', async () => {
  const p = make({ answer: url => url.endsWith('/policy') ? { ok: false, status: 404 } : { ok: true, status: 200 } });
  await p.send('one'); p.r.actions.rend(); await p.send('two'); assert.match(p.html(), /rep\.no\.minute/); assert.equal(p.store.get('ostoja.draft'), 'two');
  for (const t of ['two', 'three', 'four', 'five']) { p.later(61_000); await p.send(t); p.r.actions.rend(); }
  p.later(61_000); await p.send('six'); assert.match(p.html(), /rep\.no\.day/); assert.equal(p.calls.filter(c => c[0] === 'feedback').length, 5);
  p.later(86_400_000); await p.send('six'); assert.match(p.html(), /rep\.thanks/);
});
test('a stale local daily refusal fetches a contributor policy and allows further reports', async () => {
  let policy = reply('regular', 5);
  const p = make({ answer: url => url.endsWith('/policy') ? policy : { ok: true, status: 200 } });
  for (let n = 1; n <= 5; n++) { await p.send(String(n)); p.r.actions.rend(); p.later(61_000); }
  p.r.actions.report(); await p.attempt('six'); assert.match(p.html(), /rep\.no\.day/);
  const sent = p.calls.filter(c => c[0] === 'feedback');
  assert.deepEqual(p.calls.find(c => c[0] === 'feedback/policy')[1], { phone: sent[0][1].phone });
  policy = reply('contributor', 7); p.later(31_000);
  await p.attempt('six', 'balance'); assert.match(p.html(), /rep\.thanks/);
  assert.equal(p.calls.filter(c => c[0] === 'feedback').at(-1)[1].kind, 'balance');
});
test('the cached update allowance expires offline and a refusal prompts a fresh policy check', async () => {
  const at = 1e12, bonus = reply('regular', 7); bonus.body.releaseBonusUntil = at + 1000;
  let online = true;
  const p = make({ answer: url => online && (url.endsWith('/policy') ? bonus : { ok: true, status: 200 }) });
  p.store.set('ostoja.reports', JSON.stringify(Array.from({ length: 5 }, (_, i) => ({ id: String(i), at: at - (5 - i) * 61_000, text: '' }))));
  p.r.actions.report(); await new Promise(ok => setTimeout(ok, 0));
  await p.attempt('six'); assert.match(p.html(), /rep\.thanks/);
  p.r.actions.rend(); p.r.actions.report();
  online = false; p.later(1000);
  await p.attempt('seven'); assert.match(p.html(), /rep\.no\.day/);
  assert.equal(p.store.get('ostoja.draft'), 'seven');
  assert.equal(p.calls.filter(c => c[0] === 'feedback').length, 1);
  assert.equal(p.calls.filter(c => c[0] === 'feedback/policy').length, 2);
});
test('trusted policies bypass both local caps, including offline, and retain recent history after a downgrade', async () => {
  const online = url => url.endsWith('/policy') ? reply('developer', null, 0) : { ok: true, status: 200 };
  const p = make({ answer: online }); p.r.actions.report(); await new Promise(ok => setTimeout(ok, 0));
  for (let n = 1; n <= 21; n++) { await p.attempt(String(n)); assert.match(p.html(), /rep\.thanks/); p.r.actions.rend(); }
  assert.equal(JSON.parse(p.store.get('ostoja.reports')).length, 21);
  const offline = make({ store: p.store, answer: () => null }); await offline.send('offline'); assert.match(offline.html(), /rep\.wait/);
  const regular = make({ store: p.store, answer: url => url.endsWith('/policy') ? reply('regular', 5) : { ok: true, status: 200 } });
  regular.r.actions.report(); await new Promise(ok => setTimeout(ok, 0));
  await regular.attempt('over the cap'); assert.match(regular.html(), /rep\.no\.day/);
});
test('nothing goes without a kind or a text; a blocked phone, a full phone and a bad picture are said plainly', async () => {
  const p = make({ answer: () => ({ ok: false, status: 403, body: { error: 'blocked' } }) }); p.r.actions.report(); p.r.typed({ value: 'x' }); p.r.actions.rsend(); assert.match(p.html(), /rep\.kind\.bug/); assert.equal(p.calls.filter(c => c[0] === 'feedback').length, 0);
  await p.send('  '); assert.match(p.html(), /rep\.no\.text/); await p.r.picked('bad'); assert.match(p.html(), /rep\.no\.pic/); await p.send('x'); assert.match(p.html(), /rep\.no\.blocked/); assert.deepEqual(p.box(), []);
  p.keep.full = true; await p.send('x'); assert.match(p.html(), /rep\.no\.space/);
});
test('258: "It lags" asks first, only about what is not so already; the switches work both ways', () => {
  lookWith(false, () => { const p = make({ look: { quality: 'ladna', dice: 'crystal' } }); p.r.actions.report(); p.r.actions.rkind('lag'); let h = p.html(); assert.match(h, /rplain/); assert.match(h, /rdice/); p.r.actions.rplain(); assert.equal(p.st.look.quality, 'lekka'); p.r.actions.rplain(); assert.equal(p.st.look.quality, 'ladna'); p.r.actions.rtry(); assert.deepEqual(p.st.look, { quality: 'lekka', dice: 'malachite' }); assert.equal(p.st.sheet, null); });
  lookWith(true, () => { const p = make(); p.r.actions.report(); p.r.actions.rkind('lag'); assert.doesNotMatch(p.html(), /flo /, 'simple fields and solid dice already: straight to the text'); const q = make({ look: { dice: 'crystal' } }); q.r.actions.report(); q.r.actions.rkind('lag'); assert.doesNotMatch(q.html(), /rplain/); assert.match(q.html(), /rdice/); q.r.actions.rpop(''); assert.doesNotMatch(q.html(), /flo /); });
});
test('the short word back: which version has it, once asked and kept; the text of a report is never code', async () => {
  let id; const p = make({ answer: (url, b) => { if (/answers/.test(url)) return { ok: true, status: 200, body: [{ id, answer: '0.6' }] }; if (url.endsWith('/feedback')) id = b.id; return { ok: true, status: 200 }; } }); await p.send('<img src=x> ab'); p.r.actions.rend(); assert.doesNotMatch(p.r.entry(), /rep\.fixed/); p.later(86_400_000); await p.r.answers(); assert.match(p.r.entry(), /&#60;img src=x&#62; ab.*rep\.fixed \{"v":"0\.6"\}/); const n = p.calls.length; p.later(86_400_000); await p.r.answers(); assert.equal(p.calls.length, n);
});
test('Back closes the small window first; many long errors never make a report too large', () => {
  const errors = Array.from({ length: 9 }, () => ({ what: 'é"'.repeat(700), stack: '"\n'.repeat(700), version: '1', screen: 'game', count: 1, last: 1 })), p = make({ errors }); p.r.actions.report(); p.r.actions.rpop('place'); assert.ok(p.r.back()); assert.equal(p.st.sheet, 'report'); assert.ok(p.r.back()); assert.equal(p.st.sheet, 'settings'); assert.equal(p.r.back(), false); assert.ok(JSON.stringify(p.r.about()).length <= 7000);
});
test('the phone out of the words of its browser; every kind, place and line has its words', () => {
  assert.deepEqual((({ model, system, browser }) => [model, system, browser])(device({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A; wv) AppleWebKit/537.36 Version/4.0 Chrome/120.0.1 Mobile' })), ['Pixel 7', 'Android 14', '120']); assert.equal(device({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) Chrome/120.0' }).model, '');
  for (const k of [...KINDS.map(k => `kind.${k}`), ...Object.entries(PLACES).flatMap(([g, l]) => [`at.${g}`, ...l.map(x => `at.${g}.${x}`)]), 'no.text', 'no.day', 'no.minute', 'no.space', 'no.pic', 'no.blocked', 'no.bad', ...['version', 'model', 'system', 'browser', 'memory', 'cores', 'screen', 'language', 'simpleFields', 'quality', 'dice', 'framesPerSecond', 'late', 'stops'].map(k => `d.${k}`)]) assert.ok(words.includes(`'rep.${k}':`), k);
});
test('the meter that only counts never decides anything', () => { const said = [], m = OstojaMeter.make({ only: true, down: x => said.push(x), ready: () => said.push('ready') }), n = OstojaMeter.seen.halts; for (let i = 0; i < 9; i++) { m.frame(900); m.tap(900); m.loaded(99_999); } assert.deepEqual(said, []); assert.equal(OstojaMeter.seen.halts, n + 9); });
const devices = p => p.calls.filter(c => c[0] === 'device').map(c => c[1]), soon = () => new Promise(ok => setTimeout(ok, 5));
test('what waited and has arrived is said once for all of it; what is refused, or goes at once, is not', async () => {
  let net = false, status = 200; const p = make({ answer: () => net && { ok: status === 200, status } }); await p.send('One'); p.later(61_000); p.r.actions.rend(); await p.send('Two'); assert.equal(p.box().length, 2); await p.r.flush(); assert.equal(p.arrived(), 0, 'no net yet');
  net = true; await p.r.flush(); assert.deepEqual([p.box().length, p.arrived()], [0, 1]); await p.r.flush(); assert.equal(p.arrived(), 1); p.later(61_000); p.r.actions.rend(); await p.send('At once'); assert.match(p.html(), /rep\.thanks/); assert.equal(p.arrived(), 1);
  net = false; p.later(61_000); p.r.actions.rend(); await p.send('Refused'); net = true; status = 400; await p.r.flush(); assert.deepEqual([p.box().length, p.arrived()], [0, 1]);
});
test('which phone it is goes with a report: exactly four things, twice a day at most, sooner under another name or version', async () => {
  const p = make({ model: async () => 'samsung SM-S911B' }); p.st.name = 'Ola'; p.r.actions.report(); await soon(); await p.attempt('It broke'); const [d] = devices(p), b = p.calls.find(c => c[0] === 'feedback')[1]; assert.deepEqual(d, { phone: b.phone, model: 'samsung SM-S911B', name: 'Ola', version: '0.5.0' }); assert.equal(b.info.model, 'samsung SM-S911B');
  await p.r.seen(); p.later(11 * 3_600_000); await p.r.seen(); assert.equal(devices(p).length, 1); p.later(2 * 3_600_000); await p.r.seen(); assert.equal(devices(p).length, 2); p.st.name = 'Ala'; await p.r.seen(); p.st.version = '0.6.0'; await Promise.all([p.r.seen(), p.r.seen()]); assert.deepEqual(devices(p).slice(2).map(x => [x.name, x.version]), [['Ala', '0.5.0'], ['Ala', '0.6.0']]);
});
test('a failure is silent, delays no report, and is tried again; "K" is no model', async () => {
  let up = false; const p = make({ model: async () => 'K', answer: url => url.endsWith('/device') ? up && { ok: true, status: 204 } : { ok: true, status: 200 } }); await p.send(); assert.match(p.html(), /rep\.thanks/); up = true; await p.r.seen(); assert.deepEqual(devices(p).map(x => [x.model, x.name]), [['', ''], ['', '']]); await p.r.seen(); assert.equal(devices(p).length, 2);
  const q = make({ model: () => new Promise(() => {}) }); await q.send(); assert.match(q.html(), /rep\.thanks/, 'a shell that never answers holds up nothing'); assert.equal(devices(q).length, 0); const r = make({ model: () => Promise.reject(new Error('old shell')) }); await r.r.seen(); assert.equal(devices(r)[0].model, '');
});
