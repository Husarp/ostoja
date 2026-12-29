// The throw in real 3D: the picked looks on a transparent picture over the island. One WebGL context for the whole app, one look in memory at a time.
// ready(look) makes everything a look needs (before the first throw, so that nothing freezes then); open(...) lends the canvas to one throw.
import { THREE } from './three.js';
import { kitOf } from './kit.js';
import { SKY } from './glsl.js';
import { lookOf } from './looks.js';
import { DEPTH, SUN, UNIT, onLayer, shadowOf } from './throw.js';
import { crystal } from './styles/crystal.js'; import { sea } from './styles/sea.js'; import { enamel } from './styles/enamel.js'; import { ember } from './styles/ember.js'; import { porcelain } from './styles/porcelain.js'; import { malachite } from './styles/malachite.js'; import { lantern } from './styles/lantern.js'; import { plain } from './styles/plain.js';
const STYLES = { crystal, sea, enamel, ember, porcelain, malachite, lantern, plain }, FAR = 1 / DEPTH, TRIES = 3, QUICK = .8, CLEAR = .65;      // QUICK: while the dice fly they are drawn less sharp, nobody can see it; those one looks into (LOOKS, clear) still less, and rays inside glass end sooner
const KEY = 'ostoja.dice.sharp', known = () => { try { const v = +globalThis.localStorage.getItem(KEY); return v >= .45 && v < 1 ? v : 1; } catch { return 1; } }, keep = () => { try { globalThis.localStorage.setItem(KEY, sharp); } catch { /* it is found out again */ } };      // how sharp this phone can draw them in time, so that the first throw of the day is as smooth as the last one
let G = null, fails = 0, none = false, line = Promise.resolve(), want = null, busy = false, sharp = known(), crawl = 0, need = [64, 64]; const broken = new Set(), STOP = new Error('another look is wanted');
export const state = () => ({ on: !!G, ready: G?.id ?? null, sharp, none, broken: [...broken] });
export const usable = id => !none && !broken.has(id) && crawl < 2;

function create() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) { none = ++fails >= TRIES || !globalThis.WebGL2RenderingContext; return null; }
  const T = { ...THREE }, renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true, premultipliedAlpha: true }), kit = kitOf(T), g = { T, canvas, renderer, kit, id: null, bad: '' }; renderer.setClearColor(0, 0); renderer.autoClear = false;
  renderer.debug.onShaderError = (c, p, v, f) => { g.bad = `${c.getProgramInfoLog(p)} ${c.getShaderInfoLog(v)} ${c.getShaderInfoLog(f)}`.slice(0, 600) || 'shader'; };
  canvas.addEventListener('webglcontextlost', () => { if (G !== g) return; G = null; if (++fails >= TRIES) none = true; else if (want) { const id = want; setTimeout(() => { if (!busy) ready(id).catch(() => {}); }, 1500); } });      // a phone may take the graphics chip away from an app in the background; the next throw has it again
  // the ground is not drawn, only what the dice do to it: their shadow, the coloured light under glass, the glow. As a layer over the island, so nothing below has to be known exactly.
  g.uShade = { value: 1 }; g.ground = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...kit.U, uShade: g.uShade }, blending: T.NoBlending, vertexShader: 'out vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; precision highp int; in vec3 vP; out vec4 o_; uniform float uShade;\n${SKY.replace(/vec3 sky[\s\S]*?return y < 0[^}]*}/, '')}${kit.LIGHT}void main(){ vec3 L = min(floorLight(vP, 1.), vec3(1.35)), m = mix(vec3(1.), sqrt(max(L, 0.)), uShade), b = clamp(sqrt(floorCol(vP)), 0., .96), up = b * (m - 1.) / (1. - b);
      float a = clamp(max(1. - min(m.r, min(m.g, m.b)), max(up.r, max(up.g, up.b))), 0., 1.); o_ = vec4(clamp(b * (m - 1. + a), 0., a), a); }` })); g.ground.frustumCulled = false; g.ground.renderOrder = 1;      // after the dice: what they hide costs nothing
  g.scene = new T.Scene(); g.scene.add(g.ground); g.cam = new T.PerspectiveCamera(10, 1, FAR - 30, FAR + 30); g.cam.position.set(0, 0, 0); return g;
}
function aim(g, W, H, box, cam, scale) {      // the same view as onLayer(): the middle of the layer is the middle of the throw
  const c = g.cam; c.position.copy(cam.dir).multiplyScalar(FAR); c.up.copy(cam.up); c.lookAt(0, 0, 0); c.fov = 2 * Math.atan(H / 2 / (cam.unit * scale) / FAR) * 180 / Math.PI; c.aspect = W / H; c.setViewOffset(W, H, box.x, box.y, box.w, box.h);
}
// The canvas only grows, and every throw is drawn into its lower left corner: a new size would make the chip clear and hand out all its picture memory again, in the middle of a throw.
export function reserve(w, h) { need = [Math.max(need[0], w), Math.max(need[1], h)].map(x => Math.ceil(x / 64) * 64); }
function grow(g) { if (g.w >= need[0] && g.h >= need[1]) return; [g.w, g.h] = need; g.renderer.setSize(g.w, g.h, false); }
const breath = () => new Promise(ok => globalThis.requestIdleCallback ? requestIdleCallback(() => ok(), { timeout: 100 }) : setTimeout(ok));      // the screen has its turn
const gone = g => !!g.renderer.getContext().isContextLost?.();      // the graphics chip was taken away: whatever three.js says then (its shader logs are null) is no fault of the look; it is made ready again after webglcontextlost
function leave(g) { if (!g.dice) return; for (const d of g.dice) { g.scene.remove(d); d.material.dispose(); } g.dice[0].userData.dispose(); g.dice = g.id = null; }
const POSE = { cam: { dir: { x: 0, y: .829, z: .559 }, up: { x: 0, y: .559, z: -.829 }, unit: UNIT }, box: { x: 0, y: 0, w: 48, h: 48 } };
// everything for one look: its textures and programs, proved by a first tiny picture; the look before it is thrown out
export function ready(id) {
  want = id; if (!usable(id)) return Promise.reject(new Error('no WebGL')); if (G?.id === id) return Promise.resolve();
  return line = line.catch(() => {}).then(async () => {
    if (want !== id || G?.id === id) return; if (busy) await busy; G ??= create(); const g = G; if (!g) throw new Error('no WebGL'); leave(g); const step = async () => { await breath(); if (G !== g) throw new Error('context lost'); if (want !== id) throw STOP; }; await breath(); if (want !== id) return;
    const a = STYLES[id].make(g.T), b = STYLES[id].make(g.T); a.userData.other = b; b.userData.other = a; g.dice = [a, b]; g.scene.add(a, b); a.position.set(-.9, .5, 0); b.position.set(.9, .5, 0); g.bad = '';
    try {
      await step(); await a.userData.prepare(g.renderer, step); aim(g, 48, 48, POSE.box, POSE.cam, .3); g.kit.scene(g.cam, g.dice, { texture: null, rect: [0, 0, 1, 1] }); await g.renderer.compileAsync(g.scene, g.cam); await step();
      grow(g); g.kit.pool(g.renderer, g.dice); g.renderer.setViewport(0, 0, 48, 48); g.renderer.setScissorTest(false); g.renderer.clear(); g.renderer.render(g.scene, g.cam); if (g.bad) throw new Error(g.bad); g.id = id;
    } catch (e) { if (gone(g)) throw new Error('context lost'); if (G === g) { leave(g); if (e !== STOP) { broken.add(id); globalThis.ostojaLog?.report?.('dice', e); } } throw e; }
  });
}
export const isReady = id => !!G && G.id === id && !busy;
export const forget = () => { if (G && !busy) leave(G); };

// one throw: W x H the layer, box the part of it that is drawn, k picture pixels for one layer pixel, under a canvas with the island below that part; steady: always fully sharp (still pictures)
export function open({ W, H, box, k, under, steady }) {
  const g = G, { T, renderer, canvas, kit } = g, [a, b] = g.dice, clear = lookOf(g.id).clear; let free; busy = new Promise(ok => { free = () => { busy = false; ok(); }; });
  const pic = new T.CanvasTexture(under); pic.minFilter = T.LinearFilter; pic.generateMipmaps = false; const t0 = performance.now(); let last = 0, slow = 0, quick = 0, drawn = 0, late = 0, size = 0, pw = 2, ph = 2;
  reserve(box.w * k, box.h * k); grow(g); canvas.style.cssText = ''; const lost = () => G !== g || !!renderer.getContext().isContextLost?.();
  const fit = s => { if (s === size) return; size = s; pw = Math.max(2, Math.round(box.w * s)); ph = Math.max(2, Math.round(box.h * s)); renderer.setViewport(0, 0, pw, ph); const w = g.w * box.w / pw, h = g.h * box.h / ph; canvas.style.cssText = `position:absolute;left:${box.x}px;top:${box.y + box.h - h}px;width:${w}px;height:${h}px`; }; fit(k);
  return { el: canvas, lost, area: () => [pw, ph], draw(st, still) {
    const now = performance.now(), gap = now - last; last = now; if (drawn++ > 1 && gap < 500 && !steady) { slow = gap > 27 ? slow + 1 : 0; quick += gap < 20; late += gap > 60; if (slow >= 3 && sharp > .45) { sharp = Math.max(.45, sharp * Math.max(.6, Math.min(.85, 22 / gap))); slow = 0; } }      // too slow for this phone: less sharp from now on
    const { cam, scale, shade } = st; const flies = scale === 1 && !steady; fit(steady || still ? k : k * Math.max(.4, sharp * (flies ? clear ? CLEAR : QUICK : 1))); for (const d of g.dice) d.userData.quick(flies); [a, b].forEach((m, i) => { m.position.copy(st.dice[i].p).multiplyScalar(1 / scale); m.quaternion.copy(st.dice[i].q); });      // growing = the camera comes closer; the light sums inside the looks want dice of size one
    aim(g, W, H, box, cam, scale); kit.U.uTime.value = (now - t0) / 1000; g.uShade.value = shade; g.ground.visible = shade > .01; kit.scene(g.cam, g.dice, { texture: pic, rect: [0, 0, 1, 1] }); kit.pool(renderer, g.dice);
    const area = [box.w, box.h, 0, 0], grow = ([x, y], r) => { area[0] = Math.min(area[0], x - box.x - r); area[1] = Math.min(area[1], y - box.y - r); area[2] = Math.max(area[2], x - box.x + r); area[3] = Math.max(area[3], y - box.y + r); };
    for (const { p } of st.dice) { grow(onLayer(cam, p), UNIT * scale * 1.05); if (shade > .01) grow(onLayer(cam, shadowOf(p)), UNIT * 2.1); }
    renderer.setScissorTest(false); renderer.setRenderTarget(null); renderer.clear(); const x = Math.max(0, area[0]), y = Math.max(0, area[1]), w = Math.min(box.w, area[2]) - x, h = Math.min(box.h, area[3]) - y; if (w <= 0 || h <= 0) return;
    renderer.setScissor(Math.floor(x * size), Math.floor((box.h - y - h) * size), Math.ceil(w * size), Math.ceil(h * size)); renderer.setScissorTest(true); renderer.render(g.scene, g.cam); renderer.setScissorTest(false);
    if (g.bad) { broken.add(g.id); throw new Error(g.bad); }
  }, end() {
    if (!free) return; canvas.remove(); pic.dispose(); if (!lost()) fails = 0; if (quick > drawn * .8 && sharp < 1) sharp = Math.min(1, sharp * 1.3); keep(); if (drawn > 5 && late > drawn / 2 && sharp <= .45) crawl++; else crawl = 0; free(); free = null;
  } };
}
