// Point 290: more colours than seats. One list (src/map.js), old numbers keep their colours, pictures only for the colours at the table; points 289 and 291 are pictures.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../roads.js'; import '../board.js'; import './easel.js'; import './words.js'; import './save.js';
const { COLOURS } = OstojaMap, B = OstojaBoard, D = new URL('../../design/', import.meta.url);

test('290: twelve colours, each with everything it needs; the first six are where old games look for them', () => {
  assert.equal(COLOURS.length, 12); assert.equal(OstojaRoom.HUES, 12); assert.equal(COLOURS.map(c => c.mark).join('').slice(0, 6), 'rbywvk'); assert.equal(new Set(COLOURS.map(c => c.mark)).size, 12);
  for (const [i, c] of COLOURS.entries()) { for (const k of ['dye', 'roof', 'path', 'paint', 'ink', 'deep', 'pale']) assert.match(c[k], /^#[0-9a-f]{6}$/, `${i} ${k}`); for (const l of ['pl', 'en']) { const w = OstojaWords.make(l).say(`hue.${i}`); assert.ok(w && !w.includes('hue.'), `${l} ${i}`); } }
  assert.ok(OstojaRoom.isHue(11)); assert.ok(!OstojaRoom.isHue(12));
});
test('290: every later colour has its pictures in the app, every piece of the board its two', () => {
  for (const c of COLOURS.slice(B.PAINTED)) for (const n of ['dom', 'miasto', 't-tarcza', 't-wstega', 'c-uczta']) assert.ok(existsSync(new URL(`round79-colours/a/${n}-${c.mark}.webp`, D)), `${n}-${c.mark}`);
  for (const d of ['parts', 'big', 'far']) for (const n of ['wies1', 'wies2', 'wies3', 'miasto0', 'miasto1', 'miasto2', 'miasto3']) for (const k of ['x', 'xm']) assert.ok(existsSync(new URL(`round79-colours/${d}/${n}-${k}.webp`, D)), `${d} ${n}-${k}`);
  for (const d of ['parts', 'big', 'far']) for (const l of Object.keys(B.PORTS)) for (const k of ['n', 'n-l', 'x', 'xm', 'l', 'm-x', 'm-xm', 'm-l']) assert.ok(existsSync(new URL(`round85-ports5/app/${d}/port${l}-${k}.webp`, D)), `${d} port${l}-${k}`);
});
test('290: only the colours at the table are loaded', () => {
  const at = teams => ({ cells: [{ q: 0, r: 0, t: 'las', v: 0 }], houses: teams.map(team => ({ q: 0, r: 0, c: 0, kind: 'wies', v: 1, team })), ports: [] }), old = OstojaEasel.needs(at([0, 3])), late = OstojaEasel.needs(at([1, 10]));
  assert.ok(old('wies1-0') && !old('wies1-1') && !old('wies1-x'), 'nothing of the later colours without one of them');
  assert.ok(late('wies1-1') && late('wies1-x') && !late('wies1-0'), '10 is not 1 and 0');
  assert.ok(!late('porta-m-xm'), 'a map without harbours needs no harbour art');
  const port = { q: 0, r: 0, e: 'SW', v: 0 };
  const mask = `${B.dock(port, 0, true).base}-xm`;
  assert.ok(OstojaEasel.needs({ ...at([1, 10]), ports: [port] })(mask), 'a real town harbour retains its colour mask');
  const near = OstojaEasel.large({ ...at([10]), all: [] }); assert.ok(near('wies1-x') && near('wies1-xm') && !near('wies1-1') && !near('miasto0-x'));
});
test('290: a colour is laid on once a piece, and only when it is asked for', () => {
  let made = 0; const g = new Proxy({}, { get: () => () => {}, set: () => true }), had = globalThis.document; globalThis.document = { createElement: () => { made++; return { getContext: () => g, toDataURL: () => 'data:image/webp;base64,x' }; } };
  try { const own = { width: 8, height: 8 }, art = { 'wies1-1': own, 'wies1-x': { width: 8, height: 8 }, 'wies1-xm': { width: 16, height: 8 } }; assert.equal(B.pic(art, 'wies1-1'), own); assert.equal(made, 0); const a = B.pic(art, 'wies1-7'); assert.equal(made, 2, 'the picture and a sheet for the paint'); assert.equal(B.pic({ ...art }, 'wies1-7'), a); assert.equal(made, 2); assert.notEqual(B.pic(art, 'wies1-8'), a);
    assert.equal(B.url(art, 'wies1-1'), 'parts/wies1-1.webp'); assert.match(B.url(art, 'wies1-7'), /^data:/); assert.equal(B.pic({ 'wies1-1': own }, 'wies1-7'), own, 'pictures missing: another colour, not a fault'); } finally { globalThis.document = had; }
});
