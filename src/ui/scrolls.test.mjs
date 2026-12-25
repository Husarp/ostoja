// What is new, on scrolls (PLAN 243, 244).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import './scrolls.js';
const { JSDOM } = createRequire(new URL('../../phone/package.json', import.meta.url))('jsdom');
const { html, toggle, groups } = OstojaScrolls, L = [{ version: '0.5.1', date: '2027-01-03', notes: ['Poprawka <b>'], en: ['A fix <b>'] }, { version: '0.5.0', date: '2027-01-02', notes: ['Nowe'], en: ['New'] }, { version: '0.4.0', date: '2026-12-25', notes: ['Stare'], en: ['Old'] }];
const page = lang => { const d = new JSDOM(html(L, lang)).window.document; return { d, all: [...d.querySelectorAll('.zw')] }; };
test('the newest lies open, the older ones are rolled up; a small fix lies on the scroll of its version', () => {
  assert.deepEqual(groups(L).map(g => [g.label, g.all.length]), [['0.5', 2], ['0.4', 1]]); const { all } = page('en');
  assert.deepEqual(all.map(z => z.classList.contains('open')), [true, false]); assert.match(all[0].textContent, /0\.5\.1.*A fix <b>.*0\.5\.0.*New/); assert.equal(all[0].querySelector('li b'), null, 'the text is never code');
  assert.equal(all[1].querySelector('.zwl').style.height, '0px'); assert.match(all[0].querySelector('time').textContent, /^January 3$|^3 January$/); assert.match(all[1].querySelector('time').textContent, /2026/, 'another year is said');
});
test('it speaks the language of the app only', () => { assert.match(page('pl').d.body.textContent, /Poprawka.*Nowe.*Stare/); assert.match(page('pl').d.body.textContent, /3 stycznia/); assert.doesNotMatch(page('pl').d.body.textContent, /New|Old/); });
test('a tap unrolls and rolls up: the parchment grows, the roll goes ahead of it; without movement at once', () => {
  const { all } = page('en'), z = all[1], leaf = z.querySelector('.zwl'), roll = z.querySelector('.rol'), runs = []; toggle(z, true); assert.ok(z.classList.contains('open')); assert.equal(leaf.style.height, ''); assert.equal(roll.style.visibility, 'hidden'); toggle(z, true); assert.equal(leaf.style.height, '0px'); assert.equal(roll.style.visibility, '');
  Object.defineProperty(leaf, 'offsetHeight', { value: 200 }); for (const x of [leaf, roll]) x.animate = (k, o) => { const r = { k, o }; runs.push(r); return r; };
  toggle(z); assert.equal(runs.length, 2); assert.equal(runs[0].k[1].height, '200px'); assert.ok(runs[0].o.duration >= 300 && runs[0].o.duration <= 700); assert.ok(z.classList.contains('moves')); toggle(z); assert.equal(runs.length, 2, 'a second tap waits'); runs[0].onfinish(); assert.ok(!z.classList.contains('moves')); assert.ok(z.classList.contains('open'));
  toggle(z); assert.equal(runs[2].o.direction, 'reverse'); runs[2].onfinish(); assert.equal(leaf.style.height, '0px'); assert.ok(!z.classList.contains('open'));
});
test('every update of the app has its day and both languages', () => { for (const r of JSON.parse(readFileSync(new URL('../../phone/whatsnew.json', import.meta.url)))) { assert.match(r.date, /^20\d\d-\d\d-\d\d$/, r.version); assert.equal(r.notes.length, r.en.length, r.version); } });
