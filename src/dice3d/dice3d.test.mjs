// The throw of the seven looks: every pair ends on its numbers, nothing sinks into the ground, the pictures step in without WebGL. No graphics chip needed: node --test src/dice3d (needs @napi-rs/canvas in /tmp/dice-dev or DICE_DEV, see tools/node-dice.mjs)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { start } from '../../tools/node-dice.mjs';
const LIB = process.env.DICE_DEV || '/tmp/dice-dev', ROOT = new URL('../../', import.meta.url), throws = JSON.parse(fs.readFileSync(new URL('design/round16/src/throws.json', ROOT))).wyspa; globalThis.OstojaThrows = { wyspa: throws };
if (!fs.existsSync(`${LIB}/node_modules/@napi-rs/canvas`)) { test('dice', { skip: `no canvas in ${LIB}` }, () => {}); process.exitCode = 0; setTimeout(() => process.exit(0), 200); await new Promise(() => {}); }
const errors = []; globalThis.ostojaLog = { report: (k, e) => errors.push(e.message) };
const { mod, layer, made } = await start(LIB, { webgl: false }), { LOOKS, DEFAULT } = mod.looks, { plan, shown, Vector3, SIDE, AX } = mod.throw, UP = new Vector3(0, 1, 0), D = globalThis.OstojaDice, { THREE } = await import('./three.js');
const model = async id => (await import(`./styles/${id}.js`))[id].make(THREE);

test('all 36 pairs, every throw, every look: the wanted numbers lie on top and then look at the player', () => {
  let n = 0; for (const look of LOOKS) for (const th of throws) for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) {
    const p = plan(th, [a, b], 360, 640, look); assert.deepEqual(p.fly(1).dice.map(d => shown(d.q, UP)), [a, b]); for (const d of p.st.dice) assert.ok(Math.max(...AX.map(v => v.clone().applyQuaternion(d.q).y)) > .999, 'lies flat');
    const st = p.rise(1); assert.deepEqual(st.dice.map(d => shown(d.q, st.cam.dir)), [a, b]); assert.ok(st.dice.every(d => [d.p.x, d.p.y, d.p.z, d.q.w].every(Number.isFinite))); n++;
  } assert.equal(n, 8 * 5 * 36);
});
test('the models carry 1 to 6 pips on the sides the throw counts on', async () => {
  for (const { id } of LOOKS) { const g = (await model(id)).geometry, P = g.attributes.position, A = g.attributes.aP;
    for (let f = 0; f < 6; f++) { const spots = []; for (let i = 0; i < P.count; i++) { if (A.getX(i) < .5 || A.getZ(i) !== f || (id !== 'enamel' && A.getY(i) > .01)) continue; const v = new Vector3().fromBufferAttribute(P, i); if (!spots.some(s => s.distanceTo(v) < (id === 'enamel' ? .2 : .1))) spots.push(v); }
      if (id === 'enamel') { const mids = new Set(); for (let i = 0; i < P.count; i++) if (A.getX(i) > .5 && A.getZ(i) === f && A.getY(i) === 0) mids.add([P.getX(i), P.getY(i), P.getZ(i)].map(x => x.toFixed(3)).join()); if (SIDE[f] > 1) assert.equal(mids.size, SIDE[f], `enamel ${SIDE[f]}`); else assert.ok(mids.size > 6, 'the one is a moon'); } else assert.equal(spots.length, SIDE[f], `${id} ${SIDE[f]}`); } }
});
test('no die sinks into the ground or hangs above it', async () => {
  for (const look of LOOKS) { const P = (await model(look.id)).geometry.attributes.position, all = Array.from({ length: P.count }, (_, i) => new Vector3().fromBufferAttribute(P, i)), low = d => all.reduce((m, v) => { const w = v.x * d.r[0] + v.y * d.r[1] + v.z * d.r[2]; return w < m ? w : m; }, 9) + d.p.y, row = ({ p, q }) => ({ p, r: [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)].map(a => a.applyQuaternion(q).y) });
    for (const th of throws) { for (let v = 1; v < 7; v++) for (const d of plan(th, [v, 7 - v], 360, 640, look).fly(1).dice) { const y = low(row(d)); assert.ok(y > -.004 && y < .02, `${look.id} rests at ${y}`); }
      const p = plan(th, [2, 5], 360, 640, look); for (let i = 0; i <= 60; i += 3) for (const d of p.fly(i / 60).dice) { const y = low(row(d)); assert.ok(y > -.05, `${look.id} sinks ${y}`); } } }
});
test('the looks are the picked seven and the plain white one, malachite first; nothing about locks on the screen', () => {
  assert.deepEqual(LOOKS.map(l => l.id).sort(), ['crystal', 'ember', 'enamel', 'lantern', 'malachite', 'plain', 'porcelain', 'sea']); assert.equal(DEFAULT, 'malachite'); assert.ok(LOOKS.every(l => l.locked === false));
  const html = D.tiles('ember'); assert.equal(html.match(/data-a="set:look\.dice=/g).length, 8); assert.match(html, /ko-kafel on" data-a="set:look\.dice=ember"/); assert.doesNotMatch(html, /lock/); assert.match(D.face('sea', 4), /ko-sea-4\.webp/); assert.match(D.face('no such look', 4), /ko-malachite-4\.webp/);
  for (const l of LOOKS) { for (const n of [1, 2, 3, 4, 5, 6, 'para']) assert.ok(fs.existsSync(new URL(`design/round25/a/ko-${l.id}-${n}.webp`, ROOT)), l.id + n); const old = new URL(`design/round22/dice/src/styles/${l.id}.js`, ROOT); if (fs.existsSync(old)) assert.equal(fs.readFileSync(new URL(`styles/${l.id}.js`, import.meta.url), 'utf8'), fs.readFileSync(old, 'utf8'), `${l.id} was changed`); }
});
const inked = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n; };
async function watch(skin, dice, o = {}) { const l = layer(); made.length = 0; const r = D.roll(l, { dice, skin, speed: 6, corner: { x: 320, y: 500 }, ...o }); let most = 0; const t = setInterval(() => { for (const c of made) if (c.width > 200 && !c.style.probe) most = Math.max(most, inked(c)); }, 15); await r.shown; const sum = l.children.find(e => e.className.startsWith('sum'))?.innerHTML; await r.gone; clearInterval(t); return { most, sum, left: l.children.length }; }
test('without WebGL every look rolls as pictures, the promises hold, nothing is left behind', async () => {
  for (const { id } of LOOKS) { const w = await watch(id, [2, 5]); assert.ok(w.most > 2000, `${id} ${w.most}`); assert.equal(w.sum, '<b>7</b>'); assert.equal(w.left, 0); } assert.deepEqual(errors, []); assert.equal(D.state().none, true);
});
test('a missing picture still shows a die with its pips; a stopped roll ends at once', async () => {
  const I = globalThis.Image; globalThis.Image = class { decode() { return Promise.reject(new Error('gone')); } }; const w = await watch('ember', [6, 6]); globalThis.Image = I; assert.ok(w.most > 2000); assert.equal(w.sum, '<b>12</b>');
  const l = layer(), r = D.roll(l, { dice: [1, 1] }); setTimeout(r.stop, 30); await r.shown; await r.gone; assert.equal(l.children.length, 0); assert.deepEqual(errors, []);
});
test('a halt in the middle does not eat the throw: the dice still fly for all to see', async () => {
  const real = globalThis.requestAnimationFrame; let late = 0; globalThis.requestAnimationFrame = f => setTimeout(() => f(performance.now() + (late += 2000)), 1);      // every picture comes two seconds late
  const r = D.roll(layer(), { dice: [2, 5], skin: 'sea' }); await r.shown; r.stop(); globalThis.requestAnimationFrame = real; assert.ok(late / 2000 > 20, `only ${late / 2000} pictures`); assert.deepEqual(errors, []);
});
test('the circles of the filigree that are written down are the ones a search finds', async () => {
  const { pack, nameOf } = await import('./ornament.js'), { CIRCLES } = await import('./circles.js'), names = Object.keys(CIRCLES); assert.equal(names.length, 12);
  for (const name of names) { const n = +name[0], o = Object.fromEntries(JSON.parse(name.slice(2))); assert.equal(nameOf(n, o), name); assert.deepEqual(pack(n, o), pack(n, o, [])); }
  for (const id of ['porcelain', 'lantern']) { const asked = new Set(), text = fs.readFileSync(new URL(`styles/${id}.js`, import.meta.url), 'utf8'), [, list] = /filigree\(c, n, (\{[^}]*\})\)/.exec(text); for (let n = 1; n < 7; n++) { const { w, style, leaves, bud, ...o } = Function('n', `return (${list})`)(n); asked.add(nameOf(n, o)); } for (const x of asked) assert.ok(names.includes(x), `${id}: run tools/build-dice-circles.mjs`); }
});
test('the models stay light enough for a phone: no triangles smaller than a pixel by the thousand', async () => { for (const { id } of LOOKS) { const n = (await model(id)).geometry.index.count / 3; assert.ok(n < 11000, `${id} ${n}`); } });
