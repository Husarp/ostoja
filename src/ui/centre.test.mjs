// Words in the middle of their buttons, the outlines beside them and the look of the whole app (App review 4, points 44, 46, 47). The rendered pictures themselves are measured with tools/check-centre.js.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readdirSync, readFileSync } from 'node:fs'; import { brotliDecompressSync } from 'node:zlib';
const ROOT = new URL('../../', import.meta.url), read = f => readFileSync(new URL(f, ROOT)), build = String(read('tools/build-round10-app.py')), ui = ['app', 'trade', 'tales', 'stats', 'costs', 'extras', 'hints'].map(f => String(read(`src/ui/${f}.js`))).join('\n'), css = String(read('src/ui/app.css'));
// The height of a capital letter over the size of the font, as the font file itself says (WOFF2: a list of tables, all packed together; OS/2 and head are never transformed).
function capOf(file) {
  const b = read(file); let at = 48, start = 0; const long = () => { let v = 0, x; do { x = b[at++]; v = v << 7 | x & 127; } while (x & 128); return v; }, tables = {};
  for (let i = b.readUInt16BE(12); i; i--) { const f = b[at++], id = f & 63, way = f >> 6, tag = id === 63 ? b.toString('latin1', at, at += 4) : id, full = long(), size = (id === 10 || id === 11 ? way !== 3 : way !== 0) ? long() : full; tables[tag] = start; start += size; }
  const d = brotliDecompressSync(b.subarray(at, at + b.readUInt32BE(20))); return d.readInt16BE(tables[6] + 88) / d.readUInt16BE(tables[1] + 18);
}
test('46: a capital letter stands in the middle of its line in every font of the buttons', () => {
  const CAP = Object.fromEntries([...build.match(/^CAP = \{([^}]*)\}/m)[1].matchAll(/'([\w-]+)': ([\d.]+)/g)].map(x => [x[1], +x[2]])), files = readdirSync(new URL('design/round14/look/f/', ROOT));
  for (const f of ['cinzel', 'brygada-1918', 'yeseva-one', 'fondamento']) for (const file of files.filter(x => x.startsWith(`${f}-latin-`))) {
    const off = Math.abs(CAP[f] - capOf(`design/round14/look/f/${file}`)) / 2; assert.ok(off * 26 < .25, `${file}: ${(off * 26).toFixed(2)} px off at 26 px`);      // 26 px: the largest word on a button
  }
  assert.match(build, /ascent-override:\{CAP\[f\]:\.1%\};descent-override:0%/);
});
test('47: every outline has its picture and none lies unused; all of one family', () => {
  const used = new Set([...(ui + read('phone/web/updates.js')).matchAll(/'k-([a-z]+)'/g)].map(x => x[1])), files = readdirSync(new URL('design/round42/look/a/', ROOT)).map(f => f.slice(4, -4)); assert.deepEqual([...used].sort(), files.sort());
  for (const f of files) assert.match(String(read(`design/round42/look/a/i-k-${f}.svg`)), /viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/, f);
});
test('47: a painted icon never stands beside the word of a button', () => {
  for (const [, id, word] of ui.matchAll(/\$\{ic\('([\w-]+)'\)\}([A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]+)/g)) assert.ok(id.startsWith('k-') || word === 'Wracam', `${id} beside ${word}`);      // Wracam do gry…: a notice, no button
});
test('44: leather and gold is there with all its pictures, and only it goes into the phone app', () => {
  const own = ui.match(/\bskin: '([^']*)'/)[1], S = 'design/round21/look/skins/', sheet = String(read(`${S}skin-${own}.css`)); assert.equal(own, '9'); assert.ok(build.includes(`!= 'skin-${own}'`));
  const named = new Set([...sheet.matchAll(/url\(([^)]+)\)/g)].map(x => x[1])); for (const f of named) assert.ok(existsSync(new URL(S + f, ROOT)), f); assert.deepEqual(readdirSync(new URL(`${S}skin-${own}/`, ROOT)).map(f => `skin-${own}/${f}`).sort(), [...named].sort());
});
test('45: the slider can be grabbed on at least 44 px and shows its number', () => {
  assert.ok(+css.match(/\.sld input\{[^}]*height:(\d+)px/)[1] >= 44); assert.match(ui, /class="sv">\$\{amount\(path, v\)\}/); assert.match(ui, /amount = \(path, v\) => .*: loud\(v\);/); assert.doesNotMatch(ui, /class="ticks"/);
});
