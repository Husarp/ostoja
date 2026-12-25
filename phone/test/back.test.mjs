// The Back button (web/back.js) on every screen and window of the app.
import assert from 'node:assert/strict';
import test from 'node:test';
await import('../web/back.js');
const { press } = globalThis.OstojaPhoneBack;
function run(st, arrow, knocks) {
  const did = []; const app = { st: { sheet: null, game: null, ...st }, draw: () => did.push('draw'), DO: new Proxy({}, { get: (_, n) => v => did.push(v === undefined ? n : `${n}:${v}`) }) };
  return [press(app, { querySelector: q => q.includes('letin') ? knocks || null : arrow ? { click: () => did.push('arrow') } : null }), ...did];
}
test('the menu lets the app go to the background, but closes the news first; the first question waits', () => {
  assert.deepEqual(run({ screen: 'menu' }), [false]);
  let closed = 0; const dialog = setup => ({ classList: { contains: () => setup }, close: () => closed++ });
  assert.equal(press({}, null, dialog(false)), true); assert.equal(closed, 1); assert.equal(press({}, null, dialog(true)), true); assert.equal(closed, 1);
});
test('the first start: from the name back to the language, from the language out of the app', () => { assert.deepEqual(run({ screen: 'menu', sheet: 'hello' }), [false]); assert.deepEqual(run({ screen: 'menu', sheet: 'hello', greeted: true }), [true, 'ungreet', 'draw']); });
test('what is new: back to the settings it was opened from, else away', () => { assert.deepEqual(run({ screen: 'menu', sheet: 'news', aback: true }), [true, 'sheet:settings', 'draw']); assert.deepEqual(run({ screen: 'menu', sheet: 'news', aback: false }), [true, 'close', 'draw']); });
test('windows close first', () => {
  assert.deepEqual(run({ screen: 'menu', sheet: 'settings' }), [true, 'close', 'draw']);
  for (const sheet of ['build', 'trade', 'tales', 'victim', 'pause', 'fault', 'harvest']) assert.deepEqual(run({ screen: 'game', sheet, game: {} }), [true, 'close', 'draw']);
  for (const sheet of ['settings', 'giveup', 'quit']) assert.deepEqual(run({ screen: 'game', sheet, game: {} }), [true, 'sheet:pause', 'draw']);
});
test('round 47: the lists of the game menu lead back to it, the island after the end to the result', () => {
  for (const sheet of ['moves', 'prices']) assert.deepEqual(run({ screen: 'game', sheet, game: {} }), [true, 'sheet:pause', 'draw']);
  assert.deepEqual(run({ screen: 'game', game: { s: { over: {} } } }), [true, 'toresult', 'draw']);
});
test('Back never answers for the player', () => {
  for (const sheet of ['market', 'offer', 'discard']) assert.deepEqual(run({ screen: 'game', sheet, game: {} }), [true, 'sheet:pause', 'draw']);
});
test('in a game: placing stops, a harbour note closes, else the game menu asks', () => {
  assert.deepEqual(run({ screen: 'game', game: { mode: { kind: 'droga' } } }), [true, 'stop', 'draw']);
  assert.deepEqual(run({ screen: 'game', game: { mode: { kind: 'wies' }, opening: 1 } }), [true, 'sheet:pause', 'draw']);
  assert.deepEqual(run({ screen: 'game', game: { mode: { kind: 'zlodziej' } } }), [true, 'sheet:pause', 'draw']);
  assert.deepEqual(run({ screen: 'game', game: { port: {} } }), [true, 'noport', 'draw']);
  assert.deepEqual(run({ screen: 'game', game: { cards: [{}], port: {} } }), [true, 'next', 'draw'], 'what waits for a tap goes first');
  assert.deepEqual(run({ screen: 'game', game: {} }), [true, 'sheet:pause', 'draw']);
});
test('somebody asks to come in: Back opens nothing under that window', () => { assert.deepEqual(run({ screen: 'lobby' }, true, {}), [true]); });
test('the tutorial: its name window and the report close, everything else asks whether to skip', () => {
  assert.deepEqual(run({ screen: 'game', sheet: 'name', game: { lesson: {} } }), [true, 'close', 'draw']); assert.deepEqual(run({ screen: 'game', game: { lesson: {} } }), [true, 'unlearn', 'draw']);
});
test('other screens use their own arrow', () => {
  assert.deepEqual(run({ screen: 'lobby' }, true), [true, 'arrow']);
  assert.deepEqual(run({ screen: 'setup' }), [true, 'go:menu', 'draw']);
  assert.deepEqual(run({ screen: 'result', game: {} }), [true, 'home', 'draw']);
});
