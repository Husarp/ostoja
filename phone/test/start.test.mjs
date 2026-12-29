// The start on the phone (web/start.js) with a stand-in for the app: what the shell says about the last, lost start.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), code = read('../web/start.js'), errors = read('../../src/errors.js');
async function start({ search = '', lastLoss, updateLog, kept = new Map() } = {}) {
  let options = null; const el = { dataset: {}, querySelector: () => ({}) }, body = { dataset: {} };
  const window = { BUNDLE: { version: '1.0.0', news: {} }, OstojaBoot: { say: k => k, stop() {} }, addEventListener() {}, dispatchEvent() {},
    localStorage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) },
    Capacitor: { getPlatform: () => 'android', Plugins: { Ota: { info: async () => ({ token: 't', lastLoss }), getUpdateLog: async () => ({ text: updateLog }) } } } };
  const context = vm.createContext({ window, location: { search }, navigator: { share() {} }, document: { getElementById: () => el, body }, OSTOJA_PARTS: {}, Image: class {}, Event, URL, setTimeout, requestAnimationFrame: f => setTimeout(f), OstojaUpdates: { create: () => ({}) }, OstojaScan: { can: () => false }, OstojaPhoneBack: {}, OstojaOnline: {},
    OstojaApp: { mount: (e, art, o) => { options = o; return { st: {}, draw() {} }; } } });
  vm.runInContext(errors, context); vm.runInContext(code, context);
  for (let i = 0; i < 100 && !body.dataset.ready && !body.dataset.error; i++) await new Promise(ok => setTimeout(ok, 5));
  assert.equal(body.dataset.error, undefined); assert.equal(body.dataset.ready, 'yes');
  return { options, log: window.ostojaLog.list(), kept };
}

test('after a lost start the shell asks for a light one', async () => {
  assert.equal((await start()).options.easy, false);
  assert.equal((await start({ search: '?light' })).options.easy, true);
});

test('what ended the last start goes into the error log, once', async () => {
  const lastLoss = { at: 5, text: 'page 1.0.0, while starting: ended by Android, out of memory' };
  const first = await start({ lastLoss });
  assert.equal(first.log.map(e => `${e.kind} ${e.what} ${e.count}`).join(), `lost ${lastLoss.text} 1`);
  assert.equal((await start({ lastLoss, kept: first.kept })).log[0].count, 1);
  assert.equal((await start({ lastLoss: { ...lastLoss, at: 6 }, kept: first.kept })).log[0].count, 2);
  assert.equal((await start()).log.length, 0);
});

test('the name of the phone is the one line of the update log that says it', async () => {
  const name = async updateLog => (await start({ updateLog })).options.model();
  assert.equal(await name('Last loss at 1\nout of memory\n\nWebView: com.google.android.webview 131\nAndroid: 15 (API 35)\nDevice: samsung SM-S911B\n\nchecked'), 'samsung SM-S911B');
  assert.equal(await name('checked'), '');
});
