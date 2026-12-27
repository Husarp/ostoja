// The update screens on the phone: the template's logic (web/ota-*.js) inside Ostoja's menu and settings (web/updates.js), against a made-up Android shell.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = f => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8'), FILES = ['ota-logic.js', 'ota-texts.js', 'ota-ui.js', 'update-words.js', 'updates.js'];
const wait = ms => new Promise(ok => setTimeout(ok, ms)), H = 3600e3, V = '0.1.0', open = new Set();
test.afterEach(() => { for (const w of open) w.close(); open.clear(); });

async function phone(state = {}, { settings = {}, keep = {}, st = {}, fail = {} } = {}) {
  const dom = new JSDOM('<body><div id="app" class="ost skin-9"><div class="page"></div></div></body>', { runScripts: 'outside-only', url: 'https://ostoja.invalid', pretendToBeVisual: true }), w = dom.window, doc = w.document; open.add(w);
  for (const [k, v] of Object.entries(keep)) w.localStorage.setItem(k, v);
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
  const calls = [], heard = [], checks = { lastAttemptAt: Date.now() - H, lastSuccessAt: Date.now() - H };
  const shell = { webVersion: V, shellVersion: '0.1.0', runningShellVersionCode: 1, shellApi: 1, token: 't', busy: false, status: 'Ready', shellStatus: 'Ready', updateChecks: { web: checks, shell: checks }, ...state,
    updateSettings: { smallFixes: true, majorUpdates: false, shellUpdates: true, wifiLimitMb: 20, mobileLimitMb: 5, checkFrequency: 'open', checkFrequencies: ['open', '1h', '6h', '24h'], waitForUpdates: true, updateNotifications: true, setupAnswered: true, ...settings } };
  const answers = { getState: () => structuredClone(shell), info: () => structuredClone(shell), appReady: () => ({ accepted: true }), setUpdateSettings: a => { Object.assign(shell.updateSettings, a); return structuredClone(shell.updateSettings); }, claimCheckNotice: a => a.stale ? { staleSince: shell.updateChecks.staleSince } : { code: 'SERVER', message: 'x' } };
  const Ota = new Proxy({}, { get: (_, n) => n === 'addListener' ? async (e, f) => { heard.push(f); return {}; } : async a => { if (n === 'getState') shell.asked = (shell.asked || 0) + 1; else calls.push(a === undefined ? n : [n, structuredClone(a)]); if (fail[n]) throw new Error('refused'); return answers[n]?.(a); } });
  w.Capacitor = { getPlatform: () => 'android', Plugins: { Ota } }; for (const f of FILES) w.eval(read(f));
  const page = doc.querySelector('.page'), app = { st: { screen: 'menu', sheet: null, ...st }, beeps: 0, beep() { this.beeps++; }, draw() { const { screen, sheet, tab } = app.st; page.innerHTML = (screen === 'menu' ? '<div class="fr home"><div class="stk"><button>Nowa gra</button></div></div>' : '') + (sheet === 'settings' ? `<section class="pg">${tab === 'app' ? '<div class="ota-slot"></div>' : ''}</section>` : ''); page.dataset.is = `${screen}/${sheet || ''}`; } };
  app.draw(); const updates = w.OstojaUpdates.create({ app, el: doc.getElementById('app'), page, version: V, news: ['Nowe wyspy'] }); await wait(90);
  const find = s => doc.querySelector(s), words = n => n?.textContent.replace(/\s+/g, ' ').trim();
  return { w, doc, app, page, shell, calls, updates, find,
    get notice() { const b = find('.stk>.ota-banner'); return b && [words(b.querySelector('strong')), words(b.querySelector('.ota-action'))].join(' | '); }, get note() { return words(find('.stk>.ota-banner [data-ota-note]')); },
    async see(o) { Object.assign(shell, o); heard[0]?.({}); await wait(30); }, async tap(s) { const b = find(s); assert.ok(b, `no ${s}`); b.click(); await wait(30); }, async settings() { app.st.sheet = 'settings'; app.st.tab = 'app'; app.draw(); await wait(10); },
    named: n => calls.filter(c => (Array.isArray(c) ? c[0] : c) === n).map(c => Array.isArray(c) ? c[1] : null), text: s => words(find(s)), change(s, v) { const i = find(s); i.value = v; i.dispatchEvent(new w.Event('change', { bubbles: true })); return wait(30); } };
}
const NEW = { version: '0.2.0', size: 3_440_000 }, APP = { version: '0.2.0', versionCode: 2, size: 24_300_000 };

test('the logic is the app-shell template\'s, untouched', t => {
  const from = path.join(os.homedir(), 'code/projects/standards/app-shell/web'); if (!existsSync(from)) return t.skip('no template here');
  for (const f of FILES.slice(0, 3)) assert.equal(read(f), readFileSync(path.join(from, f), 'utf8'), `${f}: copy the template's file again`);
});
test('both languages have the same words and the same places in them, and none that nobody asks for', () => {
  const w = {}; new Function('window', read('ota-texts.js') + read('update-words.js'))(w); const { pl, en } = w.OstojaUpdateWords, places = s => (s.match(/\{\w+\}/g) || []).sort().join();
  assert.deepEqual(Object.keys(pl), Object.keys(en)); for (const k of Object.keys(pl)) { assert.ok(pl[k] && en[k], k); assert.equal(places(pl[k]), places(en[k]), k); assert.ok(k.startsWith('own.') || k in w.OtaTexts.pl, `unknown word ${k}`); }
  assert.doesNotMatch(Object.values(en).join(), /[ąćęłńóśźż]/i);
});
test('every state of the shell and what the menu says', async () => {
  for (const [state, said, note] of [
    [{}, null], [{ available: NEW }, 'Nowa wersja: Ostoja 0.2.0 · 3,4 MB | Pobierz'], [{ busy: true, webDownloadVersion: '0.2.0', webTransfer: { done: 1_200_000, total: 3_440_000, speed: 900_000 } }, 'Pobieram: Ostoja 0.2.0 | '],
    [{ staged: { version: '0.2.0' } }, 'Pobrane: Ostoja 0.2.0 | Zainstaluj'], [{ shellAvailable: APP }, 'Nowa wersja: Ostoja 0.2.0 | Pobierz', 'Cała aplikacja, 24,3 MB'], [{ shellReady: APP }, 'Pobrane: Ostoja 0.2.0 | Zainstaluj'],
    [{ combined: { ...APP, webVersion: '0.2.0', phase: 'available' } }, 'Nowa wersja: Ostoja 0.2.0 | Pobierz', 'Cała aplikacja, 24,3 MB'], [{ available: { ...NEW, needsShell: true } }, 'Potrzebna nowa aplikacja | Ustawienia', /razem/],
    [{ installingVersion: '0.2.0', installingChannel: 'web' }, 'Instaluję: Ostoja 0.2.0… | '], [{ updated: { from: '0.0.9', to: V } }, 'Masz już nową wersję: Ostoja 0.1.0 | Co nowego'], [{ rolledBack: { from: '0.2.0', to: V } }, 'Wróciła Ostoja 0.1.0 | Szczegóły', /0\.2\.0 nie uruchomiła się/],
    [{ status: 'Download failed. See Logs.', available: NEW }, 'Aktualizacja się nie udała | Ustawienia'], [{ trial: '0.2.0', available: NEW }, null],
    [{ updateChecks: { noticePending: true, web: { code: 'SERVER', error: 'x' }, shell: {} } }, null], [{ updateChecks: { stalePending: true, staleSince: 5, web: {}, shell: {} } }, 'Dawno nie sprawdzaliśmy aktualizacji. Połącz się z internetem. | '],
  ]) { const p = await phone(state); assert.equal(p.notice, said, JSON.stringify(state)); if (note) assert.match(p.note, note instanceof RegExp ? note : new RegExp(note)); p.w.close(); }
});
test('the shell hears that this start works and that the notices are ours, and gets the colours', async () => {
  const p = await phone(); assert.deepEqual(p.named('appReady'), [{ version: V, token: 't', checkNotices: true, staleCheckNotice: true }]); assert.deepEqual(p.named('setUiTheme'), [{ lang: 'pl', theme: 'light', accent: '#8a2b1e' }]); assert.deepEqual(p.named('setSafeToInterrupt'), [{ safe: true }]);
});
test('download, progress, install', async () => {
  const p = await phone({ available: NEW }); await p.tap('.ota-banner [data-ota-action=offer]'); assert.deepEqual(p.named('download'), [{ downloadOnly: true }]); assert.match(p.notice, /^Pobieram/); assert.equal(p.app.beeps, 1);
  await p.see({ available: null, busy: true, webDownloadVersion: '0.2.0', webTransfer: { done: 1_200_000, total: 3_440_000, speed: 900_000 } }); await p.settings(); assert.equal(p.text('.ota-slot [data-ota-check]'), 'Pobieram nową wersję', 'not "the newest version" while a newer one downloads'); assert.equal(p.text('.ota-slot [data-ota-transfer]'), '34% · 1,2 / 3,4 MB · 900 kB/s');
  await p.see({ busy: false, webDownloadVersion: null, webTransfer: null, staged: { version: '0.2.0' } }); assert.equal(p.text('.ota-slot [data-ota-action=offer]'), 'Zainstaluj'); assert.ok(p.find('.ota-slot .i-k-instaluj')); await p.tap('.ota-slot [data-ota-action=offer]'); assert.equal(p.named('restart').length, 1);
});
test('all download paths emphasize the percentage and downloaded amount, and keep the original transfer text', async () => {
  const transfer = { done: 32_000_000, total: 47_000_000, speed: 2_400_000 };
  for (const state of [
    { busy: true, webDownloadVersion: NEW.version, webTransfer: transfer },
    { shellDownloadVersion: APP.version, shellDownloadVersionCode: APP.versionCode, shellTransfer: transfer },
    { combined: { ...APP, webVersion: NEW.version, phase: 'downloading', transfer } },
  ]) {
    const p = await phone(state);
    const check = container => {
      const meter = p.find(container + ' progress');
      assert.equal(Math.floor(meter.value), 68);
      assert.equal(meter.getAttribute('aria-label'), 'Postęp pobierania');
      assert.equal(p.text(container + ' .ota-percent'), '68%');
      assert.equal(p.text(container + ' .ota-stat b'), '32,0');
      assert.equal(p.find(container + ' [data-ota-transfer]').textContent, '68% · 32,0 / 47,0 MB · 2,4 MB/s');
    };
    check('[data-notice=downloading]');
    await p.settings();
    check('.ota-slot');
    p.w.close();
  }
});
test('unknown size never shows a percentage, and new localized numbers refresh the emphasis', async () => {
  const p = await phone({
    busy: true, webDownloadVersion: NEW.version,
    webTransfer: { done: 12_500_000, speed: 2_400_000 },
  });
  assert.equal(p.find('.ota-banner progress').hasAttribute('value'), false);
  assert.equal(p.find('.ota-banner .ota-percent'), null);
  assert.equal(p.text('.ota-banner [data-ota-transfer]'), '12,5 MB · 2,4 MB/s');
  p.app.st.lang = 'en';
  p.updates.changed();
  await p.see({ webTransfer: { done: 47_000_000, total: 47_000_000, speed: 2_400_000 } });
  assert.equal(p.text('.ota-banner .ota-percent'), '100%');
  assert.equal(p.text('.ota-banner .ota-stat b'), '47.0');
  assert.equal(p.text('.ota-banner [data-ota-transfer]'), '100% · 47.0 / 47.0 MB · 2.4 MB/s');
});
test('the whole app and both at once go to Android\'s installer', async () => {
  const a = await phone({ shellAvailable: APP }); await a.tap('.ota-banner [data-ota-action=offer]'); assert.deepEqual(a.named('downloadShell'), [{ downloadOnly: true }]); await a.see({ shellAvailable: null, shellReady: APP }); await a.tap('.ota-banner [data-ota-action=offer]'); assert.equal(a.named('installShell').length, 1);
  const both = { ...APP, webVersion: '0.2.0' }, ids = { versionCode: 2, webVersion: '0.2.0' }, b = await phone({ combined: { ...both, phase: 'available' } }); await b.tap('.ota-banner [data-ota-action=offer]'); await b.see({ combined: { ...both, phase: 'ready' } }); await b.tap('.ota-banner [data-ota-action=offer]'); assert.deepEqual([b.named('downloadCombined'), b.named('installCombined')], [[ids], [ids]]);
});
test('a refused download says so', async () => {
  const p = await phone({ available: NEW }, { fail: { download: true } }); await p.tap('.ota-banner [data-ota-action=offer]'); assert.match(p.notice, /^Nie udało się\. Spróbuj jeszcze raz/);
});
test('a closed notice stays closed for that version, also after a restart; the next version is shown', async () => {
  const p = await phone({ available: NEW }); await p.tap('.ota-banner .ota-close'); assert.equal(p.notice, null); const keep = Object.fromEntries(Object.keys(p.w.localStorage).map(k => [k, p.w.localStorage.getItem(k)]));
  const q = await phone({ available: NEW }, { keep }); assert.equal(q.notice, null); await q.settings(); assert.equal(q.text('.ota-slot [data-ota-action=offer]'), 'Pobierz', 'the settings still have it'); q.app.st.sheet = null; q.app.draw(); await q.see({ available: { version: '0.3.0', size: 1e6 } }); assert.match(q.notice, /0\.3\.0/);
});
test('nothing over a game, a window or another screen; the shell knows about the game', async () => {
  const p = await phone({ staged: { version: '0.2.0' } }); assert.ok(p.notice); assert.ok(p.find('.stk').classList.contains('noted'));
  p.app.st.sheet = 'name'; p.app.draw(); await wait(5); assert.equal(p.find('.ota-banner'), null); p.app.st.sheet = null; p.app.st.screen = 'game'; p.app.draw(); await wait(30); assert.equal(p.find('.ota-banner'), null); assert.deepEqual(p.named('setSafeToInterrupt').at(-1), { safe: false });
  await p.settings(); await p.tap('.ota-slot [data-ota-action=offer]'); assert.equal(p.text('.ota-slot [data-ota-feedback]'), 'Najpierw wyjdź z gry.'); assert.equal(p.named('restart').length, 0);
  p.app.st.sheet = null; p.app.st.screen = 'menu'; p.app.draw(); await wait(30); assert.deepEqual(p.named('setSafeToInterrupt').at(-1), { safe: true }); assert.ok(p.notice);
});
test('the shell is asked by a timer every second only while a download is on its way, and never during a game', async () => {
  const p = await phone(), asked = async () => { const n = p.shell.asked; await wait(2300); return p.shell.asked - n; }; assert.equal(await asked(), 0, 'nothing to wait for');
  await p.see({ busy: true, webDownloadVersion: '0.2.0', webTransfer: { done: 1, total: 9 } }); assert.ok(await asked() >= 2, 'a download in the menu');
  p.app.st.screen = 'game'; p.app.draw(); await wait(30); assert.equal(await asked(), 0, 'the same download during a game'); await p.settings(); assert.ok(await asked() >= 2, 'unless its progress is being looked at');
  p.app.st.sheet = null; p.app.draw(); await wait(30); const n = p.shell.asked; p.shell.busy = false; p.shell.webDownloadVersion = null; p.shell.staged = { version: '0.2.0' }; p.app.st.screen = 'menu'; p.app.draw(); await wait(60); assert.ok(p.shell.asked > n, 'back in the menu it asks at once'); assert.match(p.notice, /^Pobrane/);
});
test('the first start asks; "Dobrze" saves the recommended settings', async () => {
  const p = await phone({}, { settings: { setupAnswered: false } }); assert.match(p.text('dialog.ota-setup'), /Aktualizacje.*małe poprawki.*Dobrze.*Zmień/); assert.ok(p.find('dialog.ost.skin-9>section.pn-okno')); assert.equal(p.named('setUpdateSettings').length, 0);
  await p.tap('[data-ota-action=recommended]'); assert.deepEqual(p.named('setUpdateSettings'), [{ setupAnswered: true, smallFixes: true, majorUpdates: false, shellUpdates: true, wifiLimitMb: 20, mobileLimitMb: 5, checkFrequency: 'open', waitForUpdates: true }]); assert.equal(p.find('dialog'), null);
});
test('the language question of the very first start comes first: the question about updates waits for its answer', async () => {
  const p = await phone({}, { settings: { setupAnswered: false }, st: { sheet: 'hello' } }); assert.equal(p.find('dialog'), null); assert.equal(p.named('setUpdateSettings').length, 0);
  p.app.st.sheet = null; p.app.draw(); await wait(60); assert.ok(p.find('dialog.ota-setup'));
});
test('"Zmień" opens all the settings, and leaving them is an answer', async () => {
  const p = await phone({}, { settings: { setupAnswered: false } }); await p.tap('[data-ota-action=configure]'); assert.equal(p.find('dialog'), null); assert.equal(p.find('.ota-more').hidden, false); p.app.st.sheet = null; p.app.draw(); await wait(30); assert.deepEqual(p.named('setUpdateSettings'), [{ setupAnswered: true }]); assert.equal(p.find('dialog'), null);
});
test('the settings: state, check and one switch first, the rest under "Więcej"', async () => {
  const p = await phone({ webTimestamps: { publishedAt: 1.76e12, installedAt: 1.77e12 }, shellTimestamps: { installedAt: 1.75e12 } }); await p.settings(); assert.equal(p.text('.ota-slot [data-ota-check]'), 'Masz najnowszą wersję'); assert.match(p.text('.ota-slot [data-ota-check-time]'), /^Sprawdzono \d/); assert.ok(p.find('.ota-more').hidden);
  await p.tap('.ota-open'); assert.ok(!p.find('.ota-more').hidden); assert.equal(p.text('.ota-open'), 'Mniej'); assert.match(p.text('.ota-versions'), /Ostoja 0\.1\.0wydana .* · zainstalowana .*Aplikacja 0\.1\.0zainstalowana/); assert.equal(p.doc.querySelectorAll('.ota-more [data-ota-switch]').length, 5);
  await p.tap('[data-ota-field=checkFrequency] .arr:last-child'); assert.deepEqual(p.named('setUpdateSettings').pop(), { checkFrequency: '1h' }); assert.equal(p.text('[data-ota-field=checkFrequency] .step>span'), 'co godzinę');
  const wifi = '[data-ota-field=wifiLimitMb]'; assert.equal(p.text(`${wifi} .sv`), '20 MB'); await p.change(`${wifi} input`, 4); assert.deepEqual(p.named('setUpdateSettings').pop(), { wifiLimitMb: -1 }); assert.equal(p.text(`${wifi} .sv`), 'bez limitu'); await p.change('[data-ota-field=mobileLimitMb] input', 0); assert.deepEqual(p.named('setUpdateSettings').pop(), { mobileLimitMb: 0 }); assert.equal(p.text('[data-ota-field=mobileLimitMb] .sv'), 'nic');
  await p.tap('[data-ota-switch=waitForUpdates]'); assert.deepEqual(p.named('setUpdateSettings').pop(), { waitForUpdates: false }); await p.tap('[data-ota-switch=updateNotifications]'); assert.deepEqual(p.named('setUpdateSettings').pop(), { updateNotifications: false });
  for (const [a, call] of [['github', 'openReleases'], ['maintenance', 'settings'], ['logs', 'logs']]) { await p.tap(`.ota-more [data-ota-action=${a}]`); assert.equal(p.named(call).length, 1); }
  await p.tap('.ota-more [data-ota-action=news]'); assert.match(p.text('dialog.ota-news'), /Co nowego w 0\.1\.0.*Nowe wyspy/); await p.tap('dialog [data-ota-action=close]'); assert.equal(p.find('dialog'), null);
  p.app.draw(); await wait(5); assert.ok(!p.find('.ota-more').hidden, 'a redrawn window keeps the panel as it was');
});
test('the one switch turns everything automatic off and on; big versions keep asking', async () => {
  const p = await phone({}, { settings: { majorUpdates: true } }), main = '[data-own-auto]'; await p.settings(); assert.ok(p.find(main).checked);
  await p.tap(main); assert.deepEqual(p.named('setUpdateSettings').pop(), { smallFixes: false, shellUpdates: false, majorUpdates: false }); await p.see({}); assert.ok(!p.find(main).checked); assert.ok(!p.find('[data-ota-switch=smallFixes]').checked);
  await p.tap(main); assert.deepEqual(p.named('setUpdateSettings').pop(), { smallFixes: true, shellUpdates: true }); await p.see({}); assert.ok(p.find(main).checked); assert.ok(!p.find('[data-ota-switch=majorUpdates]').checked);
  const q = await phone({}, { fail: { setUpdateSettings: true } }); await q.settings(); await q.tap(main); assert.ok(q.find(main).checked, 'refused: back as it was');
});
test('a check by hand: failed, and without internet', async () => {
  const p = await phone(); await p.settings(); await p.tap('.ota-slot [data-ota-action=check]'); assert.equal(p.named('check').length, 1); await p.see({ updateChecks: { noticePending: true, web: { code: 'SERVER', error: 'x', lastAttemptAt: Date.now() }, shell: {} } }); assert.equal(p.text('.ota-slot [data-ota-check]'), 'Nie udało się sprawdzić');
  p.app.st.sheet = null; p.app.draw(); await wait(5); assert.equal(p.notice, 'Nie udało się sprawdzić | Ponów');
  const q = await phone(); Object.defineProperty(q.w.navigator, 'onLine', { value: false }); await q.settings(); await q.tap('.ota-slot [data-ota-action=check]'); assert.equal(q.text('.ota-slot [data-ota-feedback]'), 'Brak internetu. Sprawdź połączenie.');
});
test('another language redraws the panel with everything in its place', async () => {
  const p = await phone(); await p.settings(); p.app.st.lang = 'en'; p.updates.changed(); await wait(10); assert.equal(p.text('.ota-slot [data-ota-check]'), 'You’re up to date'); assert.equal(p.text('.ota-open'), 'More'); assert.equal(p.doc.querySelectorAll('.ota-more').length, 1);
});
test('outside the Android app there are no updates', () => {
  const w = new JSDOM('<div class="page"></div>', { runScripts: 'outside-only' }).window; open.add(w); for (const f of FILES) w.eval(read(f)); const app = { st: {} }; assert.equal(w.OstojaUpdates.create({ app, el: w.document.body, page: w.document.querySelector('.page'), version: V }), null); assert.equal(app.st.ota, undefined);
});
test('with the list of all updates "What is new" opens the app\'s own window instead of the template\'s', async () => {
  const p = await phone(); p.updates; let asked = 0; p.app.DO = { news() { asked++; } }; p.w.document.querySelector('.ota-banner')?.remove(); const u = p.w.OstojaUpdates.create({ app: p.app, el: p.doc.getElementById('app'), page: p.page, version: V, releases: [{ version: V, notes: ['a'], en: ['b'] }] }); u.whatsNew(); assert.equal(asked, 1); assert.equal(p.find('dialog.ota-news'), null);
});
