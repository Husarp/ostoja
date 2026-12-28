import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('startup mounts before artwork and only decodes the chosen scene in pairs', async () => {
  const source = readFileSync(new URL('../web/start.js', import.meta.url), 'utf8');
  const previews = [], fetches = [], selector = [];
  let active = 0, peak = 0, loader;
  class Image {
    set src(url) {
      fetches.push(url);
      active++;
      peak = Math.max(peak, active);
      setTimeout(() => this.onload?.(), 0);
    }
    decode() {
      return new Promise(resolve => setTimeout(() => {
        active--;
        resolve();
      }, 0));
    }
    removeAttribute() {}
  }
  const el = { dataset: {}, querySelector: () => ({}) }, document = { body: { dataset: {} }, getElementById: () => el };
  const window = { BUNDLE: { version: '0.8.0' }, OstojaBoot: { say() {} }, addEventListener() {} };
  runInNewContext(source, {
    window, document, navigator: {}, location: { search: '' }, Image,
    setTimeout: (callback, ms) => setTimeout(callback, Math.min(ms, 1)),
    requestAnimationFrame: callback => queueMicrotask(callback),
    OSTOJA_PARTS: { field1: [], field2: [], field3: [], field4: [], 'n-sky': [], offscreen: [] },
    OstojaErrors: { create: () => ({ watch() { return this; } }) },
    OstojaEasel: { needs: want => { selector.push(want); return n => want.cells.includes(n); } },
    OstojaApp: { mount(el, art, options) { previews.push(art); loader = options.loadArt; return { st: {}, draw() {} }; } },
  });
  assert.equal(previews.length, 1);
  assert.deepEqual(fetches, [], 'startup is interactive before board assets');
  const map = { cells: ['field1', 'field2', 'field3', 'field4'], houses: [] };
  const controller = new AbortController();
  await loader(map, [1, 4], false, controller.signal);
  assert.deepEqual(fetches, ['parts/field1.webp', 'parts/field2.webp', 'parts/field3.webp', 'parts/field4.webp']);
  assert.equal(peak, 2);
  assert.deepEqual(Object.keys(previews[0]).sort(), [...map.cells]);
  assert.deepEqual(Array.from(selector[0].houses, h => h.team), [1, 4], 'future construction art follows the selected colours');
  await loader(map, [1, 4], true, controller.signal);
  assert.equal(fetches.at(-1), 'parts/n-sky.webp');
  assert.equal(fetches.length, 5, 'previously prepared art is reused');
});
