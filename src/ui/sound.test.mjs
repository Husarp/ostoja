// The sound: the engine (sound.js) with a pretended browser, and what the app lets be heard. How it sounds can only be heard: design/round29/page.
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js';
await import('./sound.js'); const Sound = OstojaSound, real = setTimeout, wait = (ms = 0) => new Promise(ok => real(ok, ms));

// ---- a browser that only writes down
function browser({ broken = false, state = 'running' } = {}) {
  const w = { ctx: null, played: [], nodes: [], songs: [], listeners: {} }, param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime(v) { this.value = v; }, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime() {} }), part = o => Object.assign({ connect(to) { this.to = to; }, disconnect() {} }, o);
  globalThis.AudioContext = class {
    constructor() { w.ctx = this; this.currentTime = 100; this.state = state; this.destination = part({}); }
    createGain() { const g = part({ gain: param() }); w.nodes.push(g); return g; }
    createDynamicsCompressor() { return part({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
    createBufferSource() { return part({ playbackRate: param(), start(t) { w.played.push({ src: this.buffer.src, t, s: this, loud: this.to?.gain.value }); }, stop() { this.stopped = true; } }); }
    createMediaElementSource() { return part({}); }
    async decodeAudioData(b) { return b; }
    async resume() { this.state = 'running'; } async suspend() { this.state = 'suspended'; } async close() { this.state = 'closed'; }
  };
  globalThis.fetch = async src => broken ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => ({ src }) };
  globalThis.Audio = class { constructor() { Object.assign(this, { src: '', paused: true, ended: false, currentTime: 0, duration: 100, on: {} }); w.songs.push(this); } addEventListener(k, f) { this.on[k] = f; } async play() { this.paused = false; } pause() { this.paused = true; } };
  w.effects = () => w.played.map(p => p.src.slice(4, -4)); w.on = () => w.songs.filter(a => !a.paused).map(a => a.src); return w;
}
const bare = () => { for (const k of ['AudioContext', 'webkitAudioContext', 'fetch', 'Audio']) delete globalThis[k]; };
async function engine(o = {}, set = { all: true, music: 4, ui: 7, fx: 7 }) { const w = browser(o), faults = [], snd = Sound.create({ set: () => set, log: { report: (k, e) => faults.push(`${k}: ${e.message}`) } }); snd.scene({ music: 'menu' }); snd.touch(); await wait(20); return { w, snd, set, faults }; }

test('nothing sounds before the first touch; then the music plays and every effect of the app is loaded', async () => {
  const w = browser(), snd = Sound.create({ set: () => ({ all: true, music: 4, ui: 7, fx: 7 }) }); snd.scene({ music: 'menu' }); snd.fx('tap'); assert.equal(w.ctx, null); snd.touch(); await wait(20);
  assert.equal(snd.state().ready, Object.keys(Sound.SOUNDS).length); assert.deepEqual(w.on(), [Sound.file('menu')]); snd.fx('tap'); assert.match(w.effects()[0], /^tap-\w-tap-[1-3]$/); snd.end(); assert.equal(w.ctx.state, 'closed'); assert.deepEqual(w.on(), []); snd.fx('tap'); assert.equal(w.effects().length, 1);
});

test('the settings are obeyed at once: off, the music, the effects', async () => {
  const { w, snd, set } = await engine(), [ui, fx, music] = w.nodes.slice(1, 4); assert.ok(fx.gain.value > .5 && music.gain.value < fx.gain.value, 'the music is quieter than the effects');
  set.fx = 2; snd.update(); assert.ok(fx.gain.value < .2); set.fx = 0; snd.update(); snd.fx('hammer'); assert.equal(fx.gain.value, 0); assert.equal(w.effects().length, 0); snd.fx('tap'); assert.equal(w.effects().length, 1, 'the buttons have a slider of their own'); assert.ok(ui.gain.value > .5); set.ui = 0; set.fx = 7; snd.update(); w.ctx.currentTime += 1; snd.fx('tap'); snd.fx('open'); assert.equal(w.effects().length, 1); snd.fx('hammer'); assert.equal(w.effects().length, 2); assert.equal(ui.gain.value, 0); assert.equal(w.on().length, 1, 'the music goes on'); w.played.length = 0; set.ui = 7;
  set.fx = 7; set.music = 10; snd.update(); assert.equal(music.gain.value, 1); set.music = 0; snd.update(); assert.equal(music.gain.value, 0); await wait(1700); assert.deepEqual(w.on(), []); set.music = 4; snd.update(); assert.equal(w.on().length, 1);
  set.all = false; snd.scene({ music: 'menu' }); snd.fx('tap'); assert.deepEqual([ui.gain.value, fx.gain.value, music.gain.value, w.effects().length], [0, 0, 0, 0]); snd.end();
});

test('without Web Audio, or without the files, everything stays silent and nothing throws; a fault is told once', async () => {
  bare(); const faults = [], s = Sound.create({ set: () => ({ all: true, music: 4, ui: 7, fx: 7 }), log: { report: k => faults.push(k) } }); s.touch(); s.scene({ music: 'game' }); s.fx('tap'); s.beats('town'); s.dice({ f: [] }); s.update(); s.rest(true); s.rest(false); s.end(); assert.deepEqual(faults, []); assert.equal(s.state().on, false);
  const { snd, faults: f, w } = await engine({ broken: true }); snd.scene({ music: 'game' }); snd.fx('hit'); snd.beats('village'); await wait(5); assert.equal(w.effects().length, 0); assert.equal(f.length, 1); assert.match(f[0], /404/); snd.end();
  browser(); globalThis.AudioContext = class { constructor() { throw new Error('no device'); } }; const l = [], q = Sound.create({ set: () => ({ all: true, music: 4, ui: 7, fx: 7 }), log: { report: (k, e) => l.push(e.message) } }); q.touch(); q.touch(); q.fx('tap'); q.end(); assert.deepEqual(l, ['no device']);
});

test('in the background it is silent, and it goes on when the app comes back', async () => {
  const { w, snd } = await engine(); w.songs[0].currentTime = 33; snd.rest(true); assert.equal(w.ctx.state, 'suspended'); assert.deepEqual(w.on(), []); snd.fx('tap'); snd.touch(); assert.equal(w.effects().length, 0); assert.deepEqual(w.on(), []);
  snd.rest(false); assert.equal(w.ctx.state, 'running'); assert.deepEqual(w.on(), [Sound.file('menu')]); assert.equal(w.songs[0].currentTime, 33); snd.fx('tap'); assert.equal(w.effects().length, 1); snd.end();
});

test('never the same take twice in a row, at most 14 voices, 5 of them of the others, one of two at the same moment', async () => {
  const { w, snd } = await engine(); let was = ''; for (let i = 0; i < 40; i++) { w.ctx.currentTime += 1; snd.fx('hit'); const now = w.effects().at(-1); assert.notEqual(now, was); was = now; w.played.at(-1).s.onended(); }
  assert.equal(snd.state().voices, 0); let n = w.effects().length; for (let i = 0; i < 12; i++) snd.fx('card', { at: i * 100, far: true, loud: .3 }); assert.equal(snd.state().voices, 5); assert.equal(w.effects().length, n + 5);
  for (let i = 0; i < 30; i++) snd.fx('stone', { at: 5000 + i * 100 }); assert.equal(snd.state().voices, 14); n = w.effects().length; snd.fx('tower', { at: 60 }); snd.fx('tower', { at: 70 }); assert.equal(w.effects().length, n + 1); assert.equal(snd.state().voices, 14); snd.end();
});

test('the end of a piece of music rings into its next beginning; another screen has another piece', async t => {
  const all = Sound.PICK.game; Sound.PICK.game = 'd'; t.after(() => { Sound.PICK.game = all; });      // as if one tune were picked
  const { w, snd } = await engine(); snd.scene({ music: 'game' }); await wait(1700); const [a, b] = w.songs.slice(2); assert.deepEqual(w.on(), [Sound.file('game')]); a.currentTime = 97.48; a.on.timeupdate(); await wait(60); assert.deepEqual([a.paused, b.paused], [false, false]); a.on.timeupdate(); await wait(20); a.paused = a.ended = true; b.currentTime = 97.49; b.on.timeupdate(); await wait(60); assert.deepEqual([a.paused, a.currentTime], [false, 0]);
  snd.scene({ music: 'menu' }); assert.equal(w.on().length, 3); await wait(1700); assert.equal(w.on().length, 1); assert.match(w.on()[0], /menu/); snd.end();
});

test('dice and pieces are heard when they are seen: every blow of a baked throw, walls first and then the tower', async () => {
  const f = Array.from({ length: 60 }, (_, k) => [0, 1].map(d => k < 20 ? [k * .3, 0, 5 - k * .25] : [6 + (k - 20) * .05, 0, 0])), blows = Sound.hits({ f }); assert.equal(blows.length, 1); assert.ok(Math.abs(blows[0][0] - 20 * 950 / 60) < 20);
  const { w, snd } = await engine(); snd.dice({ f }, 2); const hit = w.played.find(p => /hit/.test(p.src)); assert.ok(Math.abs((hit.t - 100) * 1000 - blows[0][0] / 2) < 1, 'twice as fast'); assert.ok(w.effects().some(x => /shake/.test(x))); w.played.length = 0; w.ctx.currentTime += 3; snd.beats('town'); assert.deepEqual(w.effects().map(x => x.split('-')[2]), ['stone', 'chip', 'chip', 'tower', 'hammer']); assert.ok(w.played.every((p, i, l) => !i || p.t > l[i - 1].t)); snd.end();
});

test('the menu has three tunes: another one at every start of the menu, also of the app, and one after the other', async () => {
  const kept = new Map(), keep = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) }, open = async () => { const w = browser(), snd = Sound.create({ set: () => ({ all: true, music: 4, ui: 7, fx: 7 }), keep }); snd.scene({ music: 'menu' }); snd.touch(); await wait(20); return { w, snd }; }, tune = l => `snd/menu-${l}.ogg`;
  const { w, snd } = await open(); assert.equal(Sound.PICK.menu, 'abc'); assert.equal(Sound.PICK.game, 'defgh', 'five tunes in the game, in the same way'); assert.deepEqual(w.on(), [tune('a')]); snd.update(); snd.scene({ music: 'menu' }); assert.deepEqual(w.on(), [tune('a')], 'the settings change nothing');
  const end = async () => { const a = w.songs.find(x => !x.paused); a.currentTime = 99.98; a.on.timeupdate(); a.paused = a.ended = true; await wait(60); }; await end(); assert.deepEqual(w.on(), [tune('b')]); await end(); assert.deepEqual(w.on(), [tune('c')]);
  const c = w.songs.find(x => !x.paused); c.duration = Infinity; c.on.timeupdate(); c.paused = c.ended = true; c.on.ended(); assert.deepEqual(w.on(), [tune('a')], 'also when the length is not known'); c.duration = 100;
  snd.scene({ music: 'game' }); await wait(1700); snd.scene({ music: 'menu' }); await wait(5); assert.ok(w.on().includes(tune('b'))); assert.ok(!w.on().includes(tune('a'))); snd.end();
  const again = await open(); assert.deepEqual(again.w.on(), [tune('c')], 'the app was closed and opened'); again.snd.end();
});

test('building is hammering: blows one after the other, uneven, over soon after the piece stands; at the double speed of the bots no rattle', async () => {
  const { w, snd } = await engine(), at = () => w.played.splice(0).map(p => [p.src.split('-')[2], Math.round((p.t - w.ctx.currentTime) * 1000)]); w.played.length = 0; await import('./placing.js'); const long = { village: 1250, town: 900, road: 700, port: 760, walls: 860 };
  for (const kind of Object.keys(Sound.BEATS)) for (const rate of [1, 2]) { w.ctx.currentTime += 5; snd.beats(kind, rate); const l = at(), tools = l.filter(([n]) => /village|hammer|pile|pat|chip/.test(n)); assert.ok(tools.length >= 1 && l.at(-1)[1] <= (long[kind] + 140) / rate, kind); for (const n of new Set(l.map(x => x[0]))) l.filter(x => x[0] === n).forEach((x, i, m) => assert.ok(!i || x[1] - m[i - 1][1] >= 160, `${kind} ${n}`)); }
  w.ctx.currentTime += 5; snd.beats('village'); const v = at().map(x => x[1]); assert.equal(v.length, 5); assert.notEqual(v[1] - v[0], v[2] - v[1]); snd.end();
});

test('every sound of the app is in the folder the build takes them from, and nothing of the sea, the wind or the crickets', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), at = p => new URL(p, import.meta.url), have = readdirSync(at('../../design/round29/a')), lines = readFileSync(at('../../licenses/sounds.md'), 'utf8');
  const need = [...Object.entries(Sound.SOUNDS).flatMap(([k, [g, n]]) => Array.from({ length: n }, (_, i) => `${g}-${Sound.PICK[g]}-${k}-${i + 1}.ogg`)), ...['menu', 'game'].flatMap(g => [...Sound.PICK[g]].map(l => `${g}-${l}.ogg`))]; for (const f of need) { assert.ok(have.includes(f), f); assert.ok(lines.includes(`| ${f} |`), `licence of ${f}`); }
  assert.ok(!/cricket|wind|sea-and|\| (day|night)-/i.test(lines)); assert.ok(!('day' in Sound.PICK || 'night' in Sound.PICK));
});

// ---- the app: which event is heard as what
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { (this.on[k] ??= []).push(f); }, append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 620, offsetWidth: 314 });
globalThis.OstojaBoard = { stand: (cells, h) => h.at, dock: () => ({ name: 'dock', x: 0, y: 0, s: 1, ax: .5, ay: .5, flip: false }) }; let speed = null;
globalThis.OstojaView = { create: () => ({ W: 125, x: 0, y: 0, z: 1, set(m, s) { speed = s; }, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: (x, y) => `left:${x}px;top:${y}px` }) };
await import('./save.js'); await import('./app.js');
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }, hand = (o = {}) => ({ las: 0, gory: 0, glina: 0, zboze: 0, owce: 0, ...o });
function mount(connect) {
  const heard = [], scenes = [], calls = [], el = node(), kids = [node(), node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids }); let set;
  globalThis.OstojaSound = { create: o => { set = o.set; return { fx: (n, o = {}) => heard.push([n, !!o.far, o]), beats: (k, r, o = {}) => heard.push([`beats ${k}`, !!o.far, o]), dice() {}, scene: s => scenes.push(s), update: () => calls.push('update'), touch: () => calls.push('touch'), rest() {}, end: () => calls.push('end') }; } };
  const a = OstojaApp.mount(el, new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), { store: memory(), connect, log: { report: (k, e) => faults.push(e.message), step() {} } }); globalThis.OstojaSound = Sound;
  const send = (k, target) => el.on[k].forEach(f => f({ type: k, target, stopPropagation() {} })), press = x => send('click', { closest: () => ({ dataset: { a: x } }) });
  return { ...a, st: a.st, heard, scenes, calls, faults, set: () => set(), press, send, take: () => heard.splice(0).map(([n, far]) => far ? `${n} far` : n) };
}
function table(hands = [], more = {}) {
  const p = mount(); Object.assign(p.st.set, { size: 'srednia', seats: [{ me: 1 }, { bot: 1 }, { bot: 1 }] }); p.begin(false); const g = p.st.game; g.s = { ...g.s, phase: 'main', dice: [3, 5], rolls: [35], hands: g.s.hands.map((h, i) => hand(hands[i])), ...more }; p.draw(); p.take(); return p;
}

test('the click is the quietest of all and never rattles', async () => {
  const S = Sound.SOUNDS, { w, snd } = await engine(); assert.ok(Object.entries(S).every(([k, [g, , v]]) => g === 'tap' || v > S.tap[2])); w.played.length = 0;
  for (let i = 0; i < 20; i++) { snd.fx('tap'); w.ctx.currentTime += .03; } assert.ok(w.effects().length <= 7, 'twenty in .6 s'); const l = w.effects(); assert.ok(l.every((x, i) => !i || x !== l[i - 1])); snd.end();
});

test('a button sounds like what it did', () => {
  const p = table(); p.press('sheet:pause'); p.press('sheet:settings'); p.press('set:tab=dzwiek'); p.press('close'); p.press('cant:wies'); p.press('none'); assert.deepEqual(p.take(), ['open', 'open', 'tap', 'close', 'no']); assert.ok(p.calls.includes('touch'));
  p.calls.length = 0; p.send('input', { dataset: { range: 'sound.fx' }, value: '3', classList: { contains: () => false }, parentNode: { style: { setProperty() {} } } }); assert.ok(p.calls.includes('update')); assert.equal(p.set().fx, 3); assert.equal(p.set().ui, 7); assert.deepEqual(p.take(), ['hammer']); p.send('input', { dataset: { range: 'sound.ui' }, value: '2', classList: { contains: () => false }, parentNode: { style: { setProperty() {} } } }); assert.equal(p.set().ui, 2); assert.deepEqual(p.take(), ['tap']); p.press('set:sound.tick=false'); p.press('set:look.line=mocne'); assert.deepEqual(p.take(), ['flip', 'tap']); p.end(); assert.ok(p.calls.includes('end')); assert.deepEqual(p.faults, []);
});

test('moves are heard, mine at full loudness and the others from afar', () => {
  const p = table([{ las: 9, gory: 9, zboze: 9, owce: 9, glina: 9 }, { las: 5, owce: 5, zboze: 5, gory: 5 }, { las: 5 }]), g = p.st.game; p.play({ type: 'bank', player: 0, give: 'las', get: 'owce' }); assert.deepEqual(p.take(), ['deal']);
  p.play({ type: 'offer', player: 0, to: [1, 2], give: { gory: 1 }, get: { las: 1 } }); assert.deepEqual(p.take(), []); p.play({ type: 'refuse', player: 2, offer: g.s.offers[0].id }); assert.deepEqual(p.take(), ['no']); const id = g.s.offers[0].id; p.play({ type: 'accept', player: 1, offer: id }); assert.deepEqual(p.take(), ['offer'], 'a yes is an answer, no trade yet'); p.play({ type: 'take', player: 0, offer: id, from: 1 }); assert.deepEqual(p.take(), ['deal']);
  p.play({ type: 'buy', player: 0 }); assert.equal(p.take()[0], 'buy'); p.play({ type: 'end', player: 0 }); g.s = { ...g.s, phase: 'main', dice: [3, 5] }; p.take(); p.play({ type: 'offer', player: 1, to: [0], give: { owce: 1 }, get: { las: 1 } }); assert.deepEqual(p.take(), ['offer']); p.play({ type: 'refuse', player: 0, offer: g.s.offers[0].id }); assert.deepEqual(p.take(), []);
  p.play({ type: 'buy', player: 1 }); assert.equal(p.take()[0], 'buy far'); p.play({ type: 'end', player: 1 }); p.take(); g.s = { ...g.s, phase: 'main', dice: [3, 5] }; p.play({ type: 'end', player: 2 }); assert.deepEqual(p.take(), ['turn'], 'my turn');
  p.st.play.pace = 'bardzo'; g.s = { ...g.s, turn: 1, phase: 'main', dice: [3, 5] }; p.play({ type: 'bank', player: 1, give: 'gory', get: 'las' }); assert.deepEqual(p.take(), [], 'a neighbour at the bank is not heard'); p.play({ type: 'buy', player: 1 }); assert.ok(p.heard[0][2].loud < .3, 'quick bots are quieter still'); assert.deepEqual(p.faults, []); p.end();
});

test('a seven: what is given back, and one bell for the market day', async () => {
  const p = table([{ las: 8 }, { gory: 9 }], { phase: 'discard', pending: [0, 1], dice: [3, 4], rolls: [34] }), g = p.st.game; p.play({ type: 'discard', player: 1, give: { gory: R().due(g.s, 1) } }); assert.deepEqual(p.take(), ['away far']); p.play({ type: 'discard', player: 0, give: { las: R().due(g.s, 0) } }); await wait(5); assert.deepEqual(p.take(), ['away', 'market']);
  p.play({ type: 'market', player: 1, give: null, get: null }); p.play({ type: 'market', player: 0, give: { las: 1 }, get: { owce: 1 } }); await wait(5); assert.deepEqual(p.take(), ['card']); p.end();
});
const R = () => OstojaRules;

test('a game begins with one drum, not again when I come back to it', () => { const p = mount(); p.begin(); p.draw(); p.draw(); assert.equal(p.take().filter(x => x === 'begin').length, 1); p.press('go:menu'); p.st.screen = 'game'; p.draw(); assert.ok(!p.take().includes('begin')); p.end(); });

test('a piece is heard from the moment it moves, the music follows the screen, the end has its own sound', () => {
  const p = table(); assert.equal(typeof speed.heard, 'function'); speed.heard({ kind: 'town', rate: 1, one: { team: 0 } }); speed.heard({ kind: 'road', rate: 2, one: { team: 1 } }); assert.deepEqual(p.take(), ['beats town', 'beats road far']); assert.deepEqual(p.scenes.at(-1), { music: 'game', wait: 0 });
  p.press('lose'); assert.equal(p.take()[0], 'win'); assert.equal(p.scenes.at(-1).music, 'menu'); assert.ok(p.scenes.at(-1).wait > 0); p.press('go:menu'); p.press('home'); assert.ok(!p.take().includes('win')); p.end();
});

test('somebody comes into the room: heard, but not my own coming', () => {
  let push; const c = { state: { status: 'on', code: 'ABCDEF', me: 1, seat: 0, host: true, room: null, view: null }, saved: () => null, close() {}, wake() {}, leave: async () => {}, resume: async () => ({ ok: true }) }, p = mount(on => { push = on; return c; }); p.DO.resume(); return wait(5).then(() => {
    const room = n => ({ phase: 'lobby', host: 1, set: { ...p.st.set, seed: 5 }, people: [{ id: 1, name: 'Ola' }], seats: [0, 1, 2].map(i => i < n ? { who: i + 1, name: `P${i}`, here: true } : {}) }); c.state.room = room(1); push(c.state, 'room'); assert.deepEqual(p.take(), []); c.state.room = room(2); push(c.state, 'room'); assert.deepEqual(p.take(), ['join']); push(c.state, 'room'); c.state.room = room(1); push(c.state, 'room'); assert.deepEqual(p.take(), []); p.end();
  });
});
test.after(bare);
