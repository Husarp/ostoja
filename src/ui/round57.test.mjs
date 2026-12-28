// Before a game (play review of 0.2.0, PLAN 153, 155-157): a colour of one's own, several games that wait, names in full, the code of a room on the whole screen and read by the camera.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../errors.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import './scan.js'; import '../vendor/jsqr.js';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, contains: () => true, append(x) { x.parentNode = this; }, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
const shown = []; globalThis.OstojaView = { create: (el, map) => { shown.push(map); return { W: 125, x: 0, y: 0, z: 1, set(m) { shown.push(m); }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }; } };
await import('./save.js'); await import('./app.js');
const R = OstojaRules, Save = OstojaSave, art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), real = setTimeout, wait = (ms = 0) => new Promise(ok => real(ok, ms)), css = String(readFileSync(new URL('./app.css', import.meta.url)));
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function mount({ store = memory(), connect, camera } = {}) {
  const el = node(), kids = Array.from({ length: 5 }, node), faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const a = OstojaApp.mount(el, art, { store, connect, camera, log: { report: (k, e) => faults.push(`${k}: ${e.message}`), step() {} } });
  return { ...a, store, faults, row: kids[1], page: kids[3], html() { a.draw(); return kids[3].innerHTML; }, see() { a.draw(); return kids[1].innerHTML + kids[2].innerHTML + kids[3].innerHTML; }, type: (cls, value) => el.on.input({ target: { dataset: {}, value, classList: { contains: c => c === cls } } }), tap(x) { const [k, ...v] = x.split(':'); assert.ok(this.see().includes(`data-a="${x}"`), `no button ${x}`); a.DO[k](v.join(':')); a.draw(); } };
}
const start = (p, seats, more = {}) => { Object.assign(p.st.set, { size: 'srednia', ...more }); if (seats) p.st.set.seats = seats; p.begin(false); p.st.game.s = { ...p.st.game.s, phase: 'main', dice: [3, 5] }; p.draw(); return p.st.game; };
const end = p => p.play({ type: 'end', player: 0 }), clean = p => { assert.deepEqual(p.faults, []); p.end(); };

test('153: offline: my colour in the room opens all colours; the bots take what is left; the choice is remembered', () => {
  const p = mount(); p.DO.go('setup'); p.tap('toroom'); p.tap('hues:0'); assert.equal((p.html().match(/data-a="dye:\d+"/g) || []).length, OstojaMap.COLOURS.length); assert.match(p.html(), /data-a="dye:0"[^>]*aria-pressed="true"/); p.tap('dye:4'); assert.equal(p.st.sheet, null);
  assert.equal(p.st.set.hues[0], 4); assert.deepEqual([...p.st.set.hues].sort((a, b) => a - b), OstojaMap.COLOURS.map((_, i) => i), 'everybody has a colour of their own'); assert.match(p.html(), /p-dom-v[^]*?data-a="nameseat:0"/, 'my house is purple and the colour button is separate');
  const g = start(p, [{ me: 1 }, { bot: 1 }, { bot: 1 }, { bot: 1 }]); assert.equal(new Set(g.hues).size, 4); assert.equal(g.hues[0], 4); assert.ok(g.s.map.houses.some(h => h.team === 0), 'the rules know seats, not colours'); assert.ok(shown.at(-1).houses.some(h => h.team === 4) && !shown.at(-1).houses.some(h => !g.hues.includes(h.team)), 'the island is drawn in the colours'); clean(p);
  const q = mount({ store: p.store }); assert.equal(q.st.set.hues[0], 4, 'remembered on this phone'); assert.equal(q.st.game.hues[0], 4); clean(q);
});
test('153: offline: a colour somebody has changes places with mine; several people on one phone choose theirs beside the name', () => {
  const p = mount(); p.DO.go('setup'); p.st.set.seats = [{ me: 1 }, { open: 1, local: 1, name: 'Zosia' }, { bot: 2 }]; p.st.name = 'Ola'; p.tap('toroom'); p.tap('level:1'); p.tap('nameseat:1'); assert.match(p.html(), /class="nick"/); p.tap('dye:0'); assert.equal(p.st.sheet, 'name', 'the name is still being typed'); p.tap('named'); assert.deepEqual(p.st.set.hues.slice(0, 3), [1, 0, 2]); assert.equal(p.store.getItem('ostoja.hue'), null, 'the colour of the phone is only what I chose for myself'); clean(p);
});
test('153: a game of 0.2.0 opens with the colours of then, whatever is chosen now', () => {
  const p = mount(); start(p, [{ me: 1 }, { bot: 1 }, { bot: 1 }]); end(p); const old = JSON.parse(p.store.getItem(Save.KEY)); p.end(); delete old.hues; delete old.at; delete old.setup.hues;
  const q = mount({ store: memory({ [Save.KEY]: JSON.stringify(old), 'ostoja.hue': '5' }) }); assert.ok(q.st.game, 'it is there'); q.tap('go:saves'); q.tap(`load:${q.st.game.key}`); assert.ok(shown.at(-1).houses.every(h => h.team < 3)); assert.ok(shown.at(-1).houses.some(h => h.team === 0)); assert.equal(q.st.set.hues[0], 5, 'the next game has the chosen one'); clean(q);
});
// ---- a pretended connection
function fake(answers = {}) {
  const calls = [], c = { state: { status: 'off', code: null, me: null, seat: -1, host: false, room: null, view: null, error: null }, calls, saved: () => c.room || null, close() {}, wake() {} };
  for (const k of ['host', 'join', 'resume', 'name', 'hue', 'move', 'seat', 'seats', 'set', 'start', 'again', 'leave']) c[k] = (...a) => { calls.push([k, ...a]); return Promise.resolve(answers[k] || { ok: true }); };
  c.push = (what, more) => { Object.assign(c.state, more); c.on(c.state, what); }; c.connect = on => { c.on = on; return c; }; return c;
}
const SET = { size: 'srednia', shape: 'losowa', deal: 'losowy', trade: 'tura', seed: 5, tales: false, awards: false };
const lobby = () => ({ phase: 'lobby', host: 1, set: SET, people: [{ id: 1, name: 'Ola' }, { id: 2, name: 'Kuba' }], seats: [{ who: 1, name: 'Ola', here: true, hue: 0 }, { who: 2, name: '<b>Kuba', here: true, hue: 3 }, { bot: 2, name: 'Iga', hue: 1 }] });
test('153: in a room: what people have is in sight but closed, a bot\'s is free; the server\'s no is said', async () => {
  const c = fake(), p = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: c.connect }); p.tap('go:online'); c.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, seat: 0, host: true, room: lobby() }); p.tap('hues:0');
  const html = p.html(); assert.doesNotMatch(html, /data-a="dye:3"/); assert.match(html, /class="[^"]*held"[^]*?&#60;b&#62;Kuba/); assert.doesNotMatch(html, /<b>Kuba/); for (const h of [1, 2, 4, 5]) assert.ok(html.includes(`data-a="dye:${h}"`));
  p.tap('dye:1'); await wait(5); assert.deepEqual(c.calls.at(-1), ['hue', 1]); assert.equal(p.store.getItem('ostoja.hue'), '1'); clean(p);
  const d = fake({ hue: { ok: false, why: 'hue' } }), q = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: d.connect }); q.tap('go:online'); d.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, seat: 0, host: true, room: lobby() }); q.tap('hues:0'); q.tap('dye:2'); await wait(5); assert.match(q.html(), /Ten kolor ma już ktoś inny/); assert.equal(q.store.getItem('ostoja.hue'), null, 'not mine, not remembered'); clean(q);
});
test('155, 169, 684: my games: a card for each, the last played first; each goes on or, asked once, is deleted; without any "Graj" begins a new one', async () => {
  const p = mount(), menu = () => { p.DO.go('menu'); p.draw(); return p.html(); }, order = () => [...p.html().matchAll(/data-a="load:([^"]*)"/g)].map(x => x[1]); assert.match(menu(), /data-a="go:setup"[^]*?Graj/); assert.doesNotMatch(p.html(), /go:saves|Wróć do gry/);
  const first = start(p, [{ me: 1 }, { bot: 1, name: 'Iga' }]); end(p); p.DO.leave(); await wait(3); const second = start(p, [{ me: 1 }, { bot: 1 }, { bot: 1 }]); end(p); p.DO.leave(); assert.match(p.html(), /data-a="go:saves"[^]*?Graj/); assert.doesNotMatch(p.html(), /Wróć do gry/); p.tap('go:saves'); assert.match(p.html(), /Twoje gry/);
  assert.deepEqual(order(), [second.key, first.key], 'the last played first'); assert.equal(p.html().match(/class="game-seat"/g).length, 5); assert.match(p.html(), /runda \d+ · 2 graczy · dziś, \d/);
  assert.equal(p.html().match(/<p class="game-people">Ty<\/p>/g).length, 2);
  assert.doesNotMatch(p.html(), /Iga|punkt/i, 'bot names and points stay out of the list');
  p.DO.set('lang=en');
  assert.equal(p.html().match(/<p class="game-people">You<\/p>/g).length, 2);
  p.DO.set('lang=pl');
  p.tap(`load:${first.key}`); assert.equal(p.st.screen, 'game'); assert.equal(p.st.game.s.players, 2); await wait(3); p.play({ type: 'roll', player: p.st.game.s.turn }); p.DO.leave(); p.tap('go:saves'); assert.equal(order()[0], first.key, 'played now, first now');
  p.tap(`unsave:${second.key}`); assert.ok(p.store.getItem(second.key), 'asked first'); assert.match(p.html(), /Usunąć tę grę\?/); p.DO.close(); p.draw(); assert.equal(p.st.screen, 'saves'); p.tap(`unsave:${second.key}`); p.tap('unsaved'); assert.equal(p.store.getItem(second.key), null); assert.deepEqual(order(), [first.key]); p.tap('go:setup'); p.tap('go:saves'); p.tap('go:menu'); clean(p);
});
test('685: saved games show bare seat art and human names, with localized metadata', () => {
  const p = mount(), seats = [{ me: 1, name: 'Marta' }, { open: 1, local: 1, name: 'Aleksandra-Łucja' }, ...Array.from({ length: 7 }, (_, i) => ({ bot: i % 5, name: `Automat${i + 1}` }))];
  const g = start(p, seats, { size: 'duza', seed: 56 });
  g.s = { ...g.s, round: 9 };
  end(p); p.DO.leave(); p.tap('go:saves');
  for (const [lang, heading, meta, names] of [
    ['pl', 'Duża wyspa', 'runda 8 · 9 graczy', 'Marta i Aleksandra-Łucja'],
    ['en', 'Large island', 'round 8 · 9 players', 'Marta and Aleksandra-Łucja'],
  ]) {
    p.DO.set(`lang=${lang}`);
    const html = p.html();
    assert.ok(html.includes(`<h5>${heading}</h5>`));
    assert.ok(html.includes(`class="game-meta">${meta} · `));
    assert.ok(html.includes(`class="game-people">${names}</p>`));
    assert.equal((html.match(/class="game-seat"><i class="p-dom-/g) || []).length, 2);
    assert.equal((html.match(/class="game-seat"><i class="p-bs-/g) || []).length, 7);
    assert.doesNotMatch(html, /class="wh"|Automat/);
  }
  clean(p);
});
test('155: a finished game leaves the list, the others stay; after a restart the newest lies on the table', () => {
  const p = mount(); const a = start(p); end(p); p.DO.leave(); const b = start(p, [{ me: 1 }, { bot: 0 }]); end(p); p.DO.lose(); assert.equal(p.store.getItem(b.key), null); assert.ok(p.store.getItem(a.key)); p.end(); const q = mount({ store: p.store }); assert.equal(q.st.game.key, a.key); clean(q);
});
test('191: ten games wait: the eleventh begins only when one was deleted', () => {
  const p = mount(); for (let i = 0; i < 10; i++) { start(p, [{ me: 1 }, { bot: 1 }]); p.DO.leave(); } assert.deepEqual(Save.KEYS.map(k => !!p.store.getItem(k)), Array(10).fill(true)); const was = Save.KEYS.map(k => p.store.getItem(k));
  p.tap('go:saves'); assert.match(p.html(), /Czeka już 10 gier\. Usuń jedną/); assert.doesNotMatch(p.html(), /data-a="go:setup"/); assert.deepEqual(Save.KEYS.map(k => p.store.getItem(k)), was, 'nothing is lost'); p.tap(`unsave:${Save.KEYS[2]}`); p.tap('unsaved'); assert.equal(p.st.screen, 'saves'); p.tap('go:setup'); p.tap('toroom'); p.tap('start'); assert.equal(p.st.screen, 'game'); assert.equal(p.st.game.key, Save.KEYS[2]); clean(p);
});
test('155: no room in the storage: it is said, the game goes on, and what was saved before stays', () => {
  const store = memory(), p = mount({ store }), a = start(p); end(p); p.DO.leave(); const was = store.getItem(a.key), set = store.setItem; store.setItem = (k, v) => { if (k.startsWith(Save.KEY)) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); set(k, v); };
  start(p, [{ me: 1 }, { bot: 1 }]); end(p); assert.match(p.html(), /w telefonie brakuje miejsca/); assert.equal(p.st.screen, 'game'); p.tap('close'); p.play({ type: 'roll', player: p.st.game.s.turn }); assert.equal(p.st.sheet, null, 'said once'); p.tap('sheet:pause'); assert.match(p.html(), /Tej gry nie udaje się zapisać/); assert.equal(store.getItem(a.key), was); p.end();
});
test('155: a game that could not be saved is written down as soon as another was deleted, and a new game does not take its place', () => {
  const store = memory(), p = mount({ store }), a = start(p); end(p); p.DO.leave(); const set = store.setItem; store.setItem = (k, v) => { if (k.startsWith(Save.KEY)) throw new Error('full'); set(k, v); }; const b = start(p, [{ me: 1 }, { bot: 1 }]); end(p); p.tap('close'); p.DO.leave(); assert.equal(store.getItem(b.key), null); p.tap('go:saves'); assert.ok(p.html().includes(`load:${b.key}`), 'in the list all the same');
  store.setItem = set; p.tap(`unsave:${a.key}`); p.tap('unsaved'); assert.ok(store.getItem(b.key)); p.tap('go:setup'); p.tap('toroom'); p.tap('start'); assert.notEqual(p.st.game.key, b.key); assert.ok(store.getItem(b.key)); assert.equal(Save.KEYS.filter(k => store.getItem(k)).length, 2); p.end();
});
test('155: the room I am still in has its own button in the menu, beside my games', async () => {
  const c = fake(); c.room = 'ACDEFG'; const p = mount({ connect: c.connect }); for (let i = 0; i < 2; i++) { start(p); p.DO.leave(); } assert.match(p.html(), /Wróć do pokoju[^]*data-a="go:saves"/); p.tap('resume'); await wait(5); assert.ok(c.calls.some(x => x[0] === 'resume')); clean(p);
});
test('156: a name has room for the tails of j g y ą and the marks over Ż Ś, in the field and wherever a line is cut off', () => {
  // Measured in the browser: the lowest tail of the fonts for names goes .25 of the size under the line, the highest mark .27 over a capital; a line is as high as a capital (.72), so what clips needs 1.26 and more.
  const [, high, line] = css.match(/:is\(\.code,\.nick\)\{[^}]*height:(\d+)px[^}]*font:800 \d+px\/(\d+)px/); assert.ok(line - high >= 6, 'the field: its line is higher than the field itself, else Chrome cuts at the height of a capital');
  const [, list, room] = css.match(/\.ost :is\(([^)]*)\)\{padding-block:([.\d]+)em;margin-block:-\.3em\}/); assert.ok(+room >= .28); for (const at of ['.whose h4', '.rowp p>b', '.ofw .nme', '.rib .nme', '.plot .nme', '.rest p>span']) assert.ok(list.split(',').includes(at), at);
});
test('157: a tap on the code shows it on the whole screen, a tap closes it', () => {
  const c = fake(), p = mount({ store: memory({ 'ostoja.name': 'Ola' }), connect: c.connect }); p.tap('go:online'); c.push('room', { status: 'waiting', code: 'ACDEFG', me: 1, seat: 0, host: true, room: lobby() }); p.tap('sheet:qr'); assert.match(p.html(), /class="qrall" data-a="close"[^]*class="qr"[^]*ACDEFG/); p.tap('close'); assert.equal(p.st.sheet, null); assert.match(css, /\.qrall\{[^}]*background:#fff/); clean(p);
});
test('157: the reader of the camera understands the code the room shows', () => {
  for (const code of ['ACDEFG', 'MECH9G', 'XYZ234']) {
    const m = OstojaApp.qrOf(`OSTOJA:${code}`), k = 6, edge = 4, w = (m.length + 2 * edge) * k, px = new Uint8ClampedArray(w * w * 4).fill(255); m.forEach((l, y) => l.forEach((v, x) => { if (v) for (let i = 0; i < k * k; i++) { const at = (((y + edge) * k + (i / k | 0)) * w + (x + edge) * k + i % k) * 4; px[at] = px[at + 1] = px[at + 2] = 0; } }));
    assert.equal(OstojaJsQR(px, w, w, { inversionAttempts: 'dontInvert' })?.data, `OSTOJA:${code}`);
  }
});
test('157: scanning: the button only where a camera can be asked for; the camera only after the tap; no leave, no camera and foreign codes are said, typing still works', async () => {
  const c = fake(), store = () => memory({ 'ostoja.name': 'Ola' }), off = mount({ store: store(), connect: c.connect, camera: false }); off.tap('go:online'); off.tap('tojoin'); assert.doesNotMatch(off.html(), /data-a="scan"/); clean(off);
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), doc = globalThis.document; let asked = 0, freed = 0, give; const say = [], track = { stop: () => freed++, addEventListener() {} }, video = { ...node(), setAttribute() {}, play: async () => {}, readyState: 4, videoWidth: 100, videoHeight: 100 };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'pl', languages: ['pl'], mediaDevices: { getUserMedia: async () => { asked++; return give(); } } } }); globalThis.document = { hidden: false, createElement: () => video, addEventListener() {}, removeEventListener() {}, head: { append() {} } }; const read = []; globalThis.BarcodeDetector = class { async detect() { return read.map(rawValue => ({ rawValue })); } };
  try {
    const p = mount({ store: store(), connect: c.connect }); p.tap('go:online'); p.tap('tojoin'); assert.equal(asked, 0, 'not before the tap');
    give = () => { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); }; p.tap('scan'); assert.equal(asked, 1); await wait(5); assert.match(p.html(), /nie ma zgody na aparat/); p.tap('close'); p.type('code', 'ACD'); assert.equal(p.st.code, 'ACD');
    give = () => { throw Object.assign(new Error('no'), { name: 'NotFoundError' }); }; p.tap('scan'); await wait(5); assert.match(p.html(), /Aparat nie działa/); p.tap('close');
    give = () => ({ getTracks: () => [track], getVideoTracks: () => [track] }); read.push('https://example.com'); p.tap('scan'); await wait(20); assert.match(p.html(), /To nie jest kod pokoju/); assert.equal(freed, 0); p.DO.close(); p.draw(); assert.equal(freed, 1, 'closed: the camera is let go');
    read[0] = 'OSTOJA:MECH9G'; p.tap('scan'); await wait(20); assert.equal(p.st.sheet, null); assert.equal(freed, 2); assert.deepEqual(c.calls.filter(x => x[0] === 'join'), [['join', 'MECH9G', 'Ola', 0]]); clean(p);
  } finally { Object.defineProperty(globalThis, 'navigator', nav); if (doc) globalThis.document = doc; else delete globalThis.document; delete globalThis.BarcodeDetector; }
});
test('157: the shell of the phone app: may ask for the camera, needs none, and says that it can', () => {
  const at = f => String(readFileSync(new URL(`../../phone/${f}`, import.meta.url))), xml = at('android/app/src/main/AndroidManifest.xml'); assert.match(xml, /uses-permission android:name="android\.permission\.CAMERA"/); for (const f of ['camera"', 'camera.autofocus"']) assert.match(xml, new RegExp(`android\\.hardware\\.${f.replace('.', '\\.')} android:required="false"`)); assert.match(at('android/app/src/main/java/com/husarp/ota/Updater.kt'), /put\("camera", true\)/); assert.match(at('web/start.js'), /camera: !android/); assert.match(at('web/start.js'), /camera === true/);
});
