// The update notice on the phone (web/updates.js) against a made-up Android shell.
import assert from 'node:assert/strict';
import test from 'node:test';
await import('../web/updates.js');
const { create, current, newer } = globalThis.OstojaUpdates;

const base = { webVersion: '0.1.0', runningShellVersionCode: 1, busy: false, status: '', shellStatus: '', updateChecks: { web: {}, shell: {} } };
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
const settle = () => new Promise(ok => setImmediate(() => setImmediate(ok)));
function phone({ keep = memory({ 'ostoja.seen': '0.1.0' }), version = '0.1.0', news = [], hooks = true, fail = {} } = {}) {
  const calls = [], screens = [], clock = { t: 1000 }; let tick = null, bars = 0;
  const shell = { ...structuredClone(base), webVersion: version };
  const ota = Object.fromEntries(['check', 'download', 'downloadShell', 'downloadCombined', 'restart', 'installShell', 'installCombined', 'setSafeToInterrupt', 'setUpdateSettings', 'openReleases', 'settings'].map(n => [n, async a => { calls.push(a === undefined ? n : [n, a]); if (fail[n]) throw new Error('refused'); }]));
  ota.getState = async () => structuredClone(shell);
  const st = { screen: 'menu', sheet: null, upd: { step: null, at: 0, speed: 2.4 } };
  const app = { st, DO: { set(v) { const [k, x] = v.split('='); st[k] = x === 'true'; } }, draw() { screens.push(st.upd.step); }, ...(hooks ? { offer: { version: '0.2', mb: 12, news: ['pretended'] }, drawBar() { bars++; } } : {}) };
  const updates = create({ ota, app, version, news, keep, now: () => clock.t, every: f => { tick = f; return 1; }, stop: () => { tick = null; } });
  return { app, st, ota, shell, calls, screens, clock, updates, keep, get bars() { return bars; }, get ticking() { return !!tick; }, async see(o, later = 0) { Object.assign(shell, o); clock.t += later; await updates.refresh(); await settle(); return st.upd.step; } };
}

test('versions are compared as numbers', () => {
  assert.ok(newer('0.10.0', '0.9.9')); assert.ok(!newer('0.1.0', '0.1.0')); assert.ok(!newer(null, '0.1.0')); assert.ok(!newer('0.2.0', null));
});
test('the shell state gives one offer at a time', () => {
  assert.equal(current(base), null);
  assert.equal(current({ ...base, trial: '0.2.0', available: { version: '0.2.0' } }), null);
  assert.equal(current({ ...base, available: { version: '0.2.0', size: 5e5 } }).phase, 'available');
  assert.equal(current({ ...base, available: { version: '0.2.0', needsShell: true } }), null);
  assert.equal(current({ ...base, staged: { version: '0.1.0' } }), null);
  assert.deepEqual([current({ ...base, shellReady: { version: '0.2.0', versionCode: 2 }, staged: { version: '0.1.1' } })].map(i => [i.channel, i.phase]), [['shell', 'ready']]);
  assert.equal(current({ ...base, combined: { version: '0.2.0', webVersion: '0.2.0', phase: 'available', versionCode: 2 } }).channel, 'combined');
});
test('notice, download with size and speed, install', async () => {
  const p = phone();
  assert.equal(await p.see({}), null); assert.deepEqual(p.screens, []);
  assert.equal(await p.see({ available: { version: '0.2.0', size: 3_440_000 } }), 'new');
  assert.equal(p.app.offer.version, '0.2.0'); assert.equal(p.app.offer.mb, 3.4);
  p.app.DO.load(); assert.equal(p.st.upd.step, 'load'); assert.ok(p.ticking); await settle();
  assert.deepEqual(p.calls, [['download', { downloadOnly: true }]]);
  assert.equal(await p.see({}, 500), 'load');      // the shell has not started yet
  assert.equal(await p.see({ busy: true, webDownloadVersion: '0.2.0', webTransfer: { done: 1_200_000, total: 3_440_000, speed: 900_000 } }), 'load');
  assert.equal(p.st.upd.at, 1.2); assert.equal(p.st.upd.speed, .9); assert.ok(p.bars > 0);
  assert.equal(await p.see({ busy: false, webDownloadVersion: null, webTransfer: null, available: null, staged: { version: '0.2.0' } }), 'ready'); assert.ok(!p.ticking);
  p.st.screen = 'game'; p.st.sheet = 'settings'; p.app.DO.install(); await settle();
  assert.equal(p.st.screen, 'menu'); assert.equal(p.st.upd.step, 'restart');
  assert.deepEqual(p.calls.slice(1), [['setSafeToInterrupt', { safe: true }], 'restart']);
});
test('a refused restart brings the notice back', async () => {
  const p = phone({ fail: { restart: true } }); await p.see({ staged: { version: '0.2.0' } }); p.app.DO.install(); await settle(); await settle(); assert.equal(p.st.upd.step, 'ready');
});
test('the whole app: full download and Android\'s installer', async () => {
  const p = phone(); await p.see({ shellAvailable: { version: '0.2.0', versionCode: 2, size: 24_000_000 } });
  p.app.DO.load(); await settle(); assert.deepEqual(p.calls, [['downloadShell', { downloadOnly: true }]]);
  await p.see({ shellAvailable: null, shellReady: { version: '0.2.0', versionCode: 2 } }); assert.equal(p.st.upd.step, 'ready');
  p.app.DO.install(); await settle(); assert.equal(p.calls.at(-1), 'installShell'); assert.equal(p.st.upd.step, 'ready');
});
test('a failed download says so, tries again and can go to GitHub', async () => {
  const p = phone(); await p.see({ status: 'Download failed. See Logs.', available: { version: '0.2.0', size: 1e6 } });
  assert.equal(p.st.upd.step, 'new');      // an old failure from the background is not the player's business
  p.app.DO.load(); await settle();
  await p.see({ status: 'Downloading', busy: true, webDownloadVersion: '0.2.0' }); assert.equal(p.st.upd.step, 'load');
  assert.equal(await p.see({ status: 'Download failed. See Logs.', busy: false, webDownloadVersion: null }), 'failed'); assert.equal(p.st.upd.why, 'Nie udało się pobrać');
  assert.equal(await p.see({}), 'failed');      // it stays until the player answers
  p.app.DO.github(); await settle(); assert.equal(p.calls.at(-1), 'openReleases');
  p.app.DO.retry(); await settle(); assert.equal(p.st.upd.step, 'load'); assert.deepEqual(p.calls.at(-1), ['download', { downloadOnly: true }]);
  assert.equal(await p.see({}, 9000), 'failed');      // the shell never started
});
test('a refused download is a failed one', async () => {
  const p = phone({ fail: { download: true } }); await p.see({ available: { version: '0.2.0', size: 1e6 } }); p.app.DO.load(); await settle(); assert.equal(p.st.upd.step, 'failed'); assert.ok(!p.ticking);
});
test('checking by hand: the newest version, no answer, offline', async () => {
  const p = phone(); p.app.DO.update(); await settle(); assert.equal(p.st.upd.step, 'check'); assert.deepEqual(p.calls, ['check']);
  const done = t => ({ web: { lastAttemptAt: t, lastSuccessAt: t }, shell: { lastAttemptAt: t, lastSuccessAt: t } });
  assert.equal(await p.see({ status: 'Checking…' }, 100), 'check');
  assert.equal(await p.see({ status: 'Ready', updateChecks: done(1200) }, 100), 'latest');
  assert.equal(await p.see({}), 'latest'); assert.ok(!p.ticking);
  p.app.DO.update(); await settle();
  assert.equal(await p.see({ updateChecks: { web: { lastAttemptAt: 1300, code: 'SERVER', error: 'x' }, shell: {} } }, 200), 'failed'); assert.equal(p.st.upd.why, 'Nie udało się sprawdzić');
  p.app.DO.retry(); assert.equal(p.st.upd.step, 'check'); await settle();
  assert.equal(await p.see({ updateChecks: { web: {}, shell: {} } }, 1000), 'check'); assert.equal(await p.see({}, 3000), 'failed');
});
test('an automatic check that fails stays silent', async () => {
  const p = phone(); assert.equal(await p.see({ updateChecks: { web: { code: 'SERVER', error: 'x', lastAttemptAt: 5000 }, shell: {} } }), null); assert.deepEqual(p.screens, []);
});
test('closed: quiet until the next start, but a check by hand shows it', async () => {
  const p = phone(); await p.see({ available: { version: '0.2.0', size: 1e6 } }); p.app.DO.later(); await settle();
  assert.equal(await p.see({}), null); assert.equal(await p.see({ available: null, staged: { version: '0.2.0' } }), null);
  p.app.DO.update(); await settle(); assert.equal(await p.see({}), 'ready');
  const q = phone({ keep: p.keep }); assert.equal(await q.see({ staged: { version: '0.2.0' } }), 'ready');
});
test('the switch in the settings', async () => {
  const p = phone(); assert.equal(p.st.auto, true); p.app.DO.set('auto=false'); await settle();
  assert.deepEqual(p.calls, [['setUpdateSettings', { smallFixes: false, shellUpdates: false }]]); assert.equal(p.keep.m.get('ostoja.updates'), 'no');
  assert.equal(await p.see({ available: { version: '0.2.0', size: 1e6 } }), null);
  p.app.DO.update(); await settle(); assert.equal(await p.see({}), 'new');
  assert.equal(phone({ keep: p.keep }).st.auto, false);
});
test('what is new: once, only after an update', async () => {
  const fresh = memory(); assert.equal(phone({ keep: fresh, news: ['Pierwsza wersja'] }).st.upd.step, null); assert.equal(fresh.m.get('ostoja.seen'), '0.1.0');
  const p = phone({ keep: fresh, version: '0.2.0', news: ['Nowe wyspy'] }); assert.equal(p.st.upd.step, 'news'); assert.deepEqual(p.app.offer, { version: '0.2.0', mb: 12, news: ['Nowe wyspy'] });
  assert.equal(await p.see({ available: { version: '0.3.0', size: 1e6 } }), 'news'); p.app.DO.later(); await settle(); assert.equal(p.st.upd.step, 'new');
  assert.equal(phone({ keep: fresh, version: '0.2.0', news: ['Nowe wyspy'] }).st.upd.step, null);
});
test('an app without the hooks leaves the notices to the shell', async () => {
  const p = phone({ hooks: false }); assert.equal(p.updates.has, false); await p.see({ available: { version: '0.2.0' } }); assert.equal(p.st.upd.step, null);
  p.app.DO.update(); await settle(); assert.deepEqual(p.calls, ['check', 'settings']);
});
