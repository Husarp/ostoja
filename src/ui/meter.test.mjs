// How well a phone keeps up (PLAN 213-216): when the fine pictures go, and when they are offered.
import test from 'node:test'; import assert from 'node:assert/strict'; import './meter.js';
const run = o => { let t = 0; const said = [], m = OstojaMeter.make({ ...o, now: () => t, down: w => said.push(w), ready: () => said.push('ready') }); return { said, m, get t() { return t; }, pass: ms => { t += ms; }, feed(list, ms) { for (const end = t + ms, l = list.values ? list : [list]; t < end && !said.length;) for (const x of l) { t += x; m.frame(x); } return t; } }; };
test('a slideshow, a slow picture and short halts all end the fine pictures within seconds; a steady one never does', () => {
  for (const [list, within] of [[[60], 4200], [[44], 4200], [[...Array(9).fill(25), 300], 4600], [[...Array(9).fill(25), 1200], 4500], [[40, 60], 4200]]) { const p = run({}); assert.ok(p.feed(list, 60_000) <= within, `${list}: ${p.t}`); assert.equal(p.said.length, 1); }
  for (const list of [[16.7], [8.3], [16.7, 16.7, 16.7, 33], [11.1], [33, 32, 31]]) { const p = run({}); p.feed(list, 300_000); assert.deepEqual(p.said, [], String(list)); }
});
test('one bad moment is forgiven, also one long halt; who chose the fine pictures gets more patience', () => {
  const p = run({}); p.feed([60], 2000); p.feed([16], 30_000); p.feed([60], 2000); p.feed([16], 9000); p.m.frame(900); p.pass(70_000); p.m.frame(900); assert.deepEqual(p.said, []);
  const a = run({}), b = run({ patient: true }); assert.ok(b.feed([60], 60_000) > a.feed([60], 60_000) + 1500); assert.deepEqual(b.said, ['frames']);
});
test('taps that wait and an island that does not come count too', () => {
  const p = run({}); for (const ms of [40, 600, 50, 30]) p.m.tap(ms); assert.deepEqual(p.said, []); p.m.tap(700); assert.deepEqual(p.said, ['tap']);
  const q = run({}); q.m.loaded(7000); assert.deepEqual(q.said, []); q.m.loaded(9000); q.m.loaded(9000); assert.deepEqual(q.said, ['island']);
});
test('nicer pictures are offered once, after three minutes with room to spare, and never on a phone that only just keeps up', () => {
  const p = run({ fine: false }); p.feed([16.7], 100_000); assert.deepEqual(p.said, []); assert.ok(p.feed([16.7], 200_000) <= 184_000); assert.deepEqual(p.said, ['ready']); p.m.frame(3000); p.m.frame(3000); assert.deepEqual(p.said, ['ready']);
  for (const list of [[24], [16.7, 16.7, 16.7, 33], [...Array(90).fill(16.7), 140]]) { const q = run({ fine: false }); q.feed(list, 600_000); assert.deepEqual(q.said, [], String(list)); }
  const r = run({ fine: false }); r.feed([60], 60_000); assert.deepEqual(r.said, [], 'there is nothing simpler');
});

test('696: the render budget reacts on manual graphics too and returns in steps', () => {
  const { m, said } = run({ only: true });
  for (let i = 0; i < 16; i++) m.frame(1000 / 120);
  assert.equal(m.renderBudget.tiles, 1);
  m.frame(14); m.frame(14); m.frame(14);
  assert.equal(m.renderBudget.fade, 0, 'three missed high-refresh frames ease off');
  assert.equal(m.renderBudget.prefetch, false);
  const low = m.renderBudget.pixels;
  for (let i = 0; i < 100; i++) m.frame(1000 / 120);
  assert.equal(m.renderBudget.tiles, 1, 'recovery does not immediately reach the fast budget');
  assert.ok(m.renderBudget.pixels > low);
  for (let i = 0; i < 90; i++) m.frame(1000 / 120);
  assert.equal(m.renderBudget.tiles, 2);
  assert.deepEqual(said, [], 'scheduling does not override manual graphics');
  m.tap(200); m.tap(200);
  assert.equal(m.renderBudget.fade, 0);
});
