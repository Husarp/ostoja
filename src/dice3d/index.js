// Dice of the game: OstojaDice.roll(layer, { dice, corner, speed, thief, skin, behind }), the same promises as before ({ shown, gone, stop }), now with the seven picked looks and a plain white one.
// Built into src/ui/dice3d.js by tools/build-round25-dice.py. Needs OstojaThrows (design/round16/src/throws.json) and the pictures a/ko-*.webp.
import island from './island.webp';
import { DEFAULT, LOOKS, lookOf } from './looks.js';
import * as gl from './gl.js';
import * as flat from './flat.js';
import { plan } from './throw.js';
const root = globalThis, quiet = () => !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches; let turnNo = 0, sea = null, last = DEFAULT, stage = null, act = null, own = null, watched = false;      // own: may the pictures of this page be read (null: not known yet)
const spare = () => { if (!sea) { sea = new root.Image(); sea.src = island; sea.ok = sea.decode().catch(() => {}); } return sea; };      // a piece of the island, for glass to look through when the real one cannot be read
const cover = (c, W, H, i = spare()) => { c.fillStyle = '#74853f'; c.fillRect(0, 0, W, H); if (!i.naturalWidth) return; const s = Math.max(W / i.naturalWidth, H / i.naturalHeight), w = i.naturalWidth * s, h = i.naturalHeight * s; c.drawImage(i, (W - w) / 2, (H - h) / 2, w, h); };
const readable = i => { if (own !== null || !i) return; const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'); try { c.drawImage(i, 0, 0, 1, 1); c.getImageData(0, 0, 1, 1); own = true; } catch { own = false; } };
function ground(behind, W, H, box) {      // what lies under the throw, as one small picture
  const s = 1.5, cv = document.createElement('canvas'), draw = f => { cv.width = Math.ceil(box.w * s); cv.height = Math.ceil(box.h * s); const c = cv.getContext('2d'); c.setTransform(s, 0, 0, s, -box.x * s, -box.y * s); f(c, W, H); if (own === null) c.getImageData(0, 0, 1, 1); };      // reading a pixel is the test, and it makes the phone finish all its drawing first: only when readable() has not told yet
  if (behind && own !== false) try { draw(behind); return cv; } catch { /* pictures of another origin may not go to the graphics chip */ } draw((c, w, h) => cover(c, w, h)); return cv;
}
// what the island view (src/ui/view.js) shows right now, for behind: its canvases, moved as they are on the screen, in the light of the hour
const island_ = (box, V) => (c, W, H) => {
  c.fillStyle = '#2a6a78'; c.fillRect(0, 0, W, H); for (const x of box.querySelectorAll('.v-world>canvas')) { c.globalAlpha = +(x.style.opacity || 1); c.drawImage(x, V.x, V.y, parseFloat(x.style.width) * V.z, parseFloat(x.style.height) * V.z); } c.globalAlpha = 1;
  const t = box.querySelector('.v-tint')?.style.backgroundColor; if (t) { c.globalCompositeOperation = 'multiply'; c.fillStyle = t; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
};

const sharpness = (layer, W) => Math.min(3, Math.max(2, (root.devicePixelRatio || 1) * ((layer.getBoundingClientRect?.().width || W) / W)));      // picture pixels for one pixel of the layer
// Get a look ready ahead of time: soon after the app has started, when a game starts and when another look is chosen. layer: where it will be thrown, so that the picture has its size already.
function warm(skin = last, layer = null) {
  last = lookOf(skin).id; spare(); flat.load(last).then(l => readable(l.find(Boolean)));
  if (layer?.offsetWidth) { const W = layer.offsetWidth, H = layer.offsetHeight, k = sharpness(layer, W); for (const th of root.OstojaThrows?.wyspa || []) { const { w, h } = plan(th, [3, 4], W, H, lookOf(last)).st.box; gl.reserve((w + 6) * k, (h + 6) * k); } }
  if (!watched) { watched = true; root.document?.addEventListener?.('visibilitychange', () => { if (!root.document.hidden && gl.usable(last) && !gl.isReady(last)) warm(); }); }      // back from the background the graphics may be gone
  return gl.usable(last) ? gl.ready(last).then(() => true, () => false) : Promise.resolve(false); }

const STEP = 50;      // a picture that comes late moves the throw on by so many ms at most: after a longer halt (the phone was busy, the app in the background) it goes on where it was, and never just lies there
// One roll, drawn into `layer`. dice = [a, b]; corner = the middle of the small dice, in the layer's own pixels; speed > 1 is faster; thief = the picture of the thief, shown on a double (none: no night);
// skin = the look; heard(throw, speed) is told when the dice begin to fly, for their sound; behind(c, W, H) paints what lies under the layer (for glass); size < 1 makes everything smaller; patience = how long to wait for the 3D in ms, then the pictures play; pictures = never the 3D (tests).
function roll(layer, { dice: val, corner, speed = 1, thief = '', skin = last, heard, behind, size = 1, patience = 350, pictures = false }) {
  if (act && layer !== stage.children[1]) act.stop();      // a throw in the settings makes room for a real one
  let live = true, done, over, brush = null; const look = lookOf(skin), anims = [], nodes = [], shown = new Promise(ok => { done = ok; }), gone = new Promise(ok => { over = ok; });
  const wait = ms => new Promise(ok => setTimeout(() => live && ok(), ms / speed)), ani = (el, frames, ms, o = {}) => { const a = el.animate(frames, { duration: ms, fill: 'both', easing: 'cubic-bezier(.3,.7,.3,1)', ...o }); a.playbackRate = speed; anims.push(a); return new Promise(ok => { a.onfinish = () => live && ok(); }); };
  const tick = (ms, f) => new Promise((ok, no) => { let t = 0, last = performance.now(); const go = n => { if (!live) return; t = Math.min(1, t + Math.min(STEP, Math.max(0, n - last)) * speed / ms); last = n; try { f(t); } catch (e) { return no(e); } t < 1 ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); });
  const W = (layer.offsetWidth || 314) / size, H = (layer.offsetHeight || 620) / size; let floor = layer;
  const add = (tag, cls, html = '') => { const e = root.document.createElement(tag); e.className = cls; e.innerHTML = html; floor.append(e); nodes.push(e); return e; };
  const stop = () => { if (!live) return; live = false; anims.forEach(a => a.cancel()); brush?.end(); nodes.forEach(e => e.remove()); done(); over(); };
  (async () => {
    const sets = root.OstojaThrows?.wyspa || [], th = sets[turnNo++ % sets.length]; if (!th) return stop();
    const img = flat.load(look.id), { st, fly, rise, frames } = plan(th, val, W, H, look), { box } = st;
    if (size !== 1) { const e = add('div', 'ko-male'); e.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;transform:scale(${size})`; floor = e; }
    if (!pictures && gl.usable(look.id) && !gl.isReady(look.id)) await Promise.race([warm(look.id), new Promise(ok => setTimeout(ok, patience))]); if (!live) return;
    const night = thief && val[0] === val[1] ? add('div', 'night') : null, cv = add('div', 'throw'), sum = add('div', 'sum x-2 dk', `<b>${val[0] + val[1]}</b>`); sum.style.top = `${H / 2 + 26}px`; sum.style.visibility = 'hidden';
    const k = sharpness(cv, W);
    const take = b => { brush = b; if (!b.area) b.el.style.cssText = `position:absolute;left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px`; cv.append(b.el); };
    const plain = async () => { const l = await Promise.race([img, new Promise(ok => setTimeout(ok, 600, []))]); if (live) take(flat.open({ box, look, sharp: k, img: l })); };
    if (!pictures && gl.isReady(look.id)) try { take(gl.open({ W, H, box, k, under: ground(behind, W, H, box) })); } catch (e) { root.ostojaLog?.report('dice', e); brush = null; } if (!brush) await plain(); if (!live) return;
    let pics = []; img.then(l => { pics = l; }); const paint = (s, still) => {      // the 3D may break in the middle of a throw: the same throw goes on with the pictures
      if (brush.lost?.()) { brush.end(); take(flat.open({ box, look, sharp: k, img: pics })); }
      try { brush.draw(s, still); } catch (e) { if (!brush.lost) throw e; if (!brush.lost()) root.ostojaLog?.report('dice', e); brush.end(); take(flat.open({ box, look, sharp: k, img: pics })); brush.draw(s); }
    };
    cv.style.opacity = 0; paint(fly(0)); await new Promise(ok => requestAnimationFrame(ok)); if (!live) return;      // the first picture costs the most: the throw begins after it
    heard?.(th, speed); await tick(frames / 60 * 950, t => { cv.style.opacity = Math.min(1, t * 12); paint(fly(t)); });
    await wait(70); await tick(260, t => paint(rise(t), t === 1));      // standing still they are fully sharp on every phone
    sum.style.visibility = ''; await ani(sum, [{ transform: 'translateX(-50%) scale(.3)', opacity: 0 }, { transform: 'translateX(-50%) scale(1.12)', opacity: 1, offset: .6 }, { transform: 'translateX(-50%) scale(1)', opacity: 1 }], 240);
    done(); let walker = null;
    if (night) {      // a double: the night, and the thief walks in with his lantern
      night.style.setProperty('--x', `${W / 2}px`); night.style.setProperty('--y', `${H * .72}px`); ani(night, [{ opacity: 0 }, { opacity: 1 }], 350);
      const t = walker = add('img', 'walker'); t.src = thief; t.alt = ''; t.style.left = `${W / 2}px`; t.style.top = `${H * .72}px`; await ani(t, Array.from({ length: 9 }, (_, i) => ({ transform: `translate(${-90 * (1 - i / 8)}px,${i % 2 ? -4 : 0}px) rotate(${i % 2 ? 2 : -2}deg)`, opacity: Math.min(1, i / 2) })), 700, { easing: 'linear' });
    }
    await wait(900);
    const tx = corner ? corner.x / size - W / 2 : W / 2 - 40, ty = corner ? corner.y / size - H / 2 : H / 2 - 120;
    ani(sum, [{ opacity: 1 }, { opacity: 0 }], 200); if (night) ani(night, [{ opacity: 1 }, { opacity: 0 }], 340); if (walker) ani(walker, [{ opacity: 1 }, { opacity: 0 }], 300);
    await ani(cv, [{ transform: 'none', opacity: 1 }, { transform: `translate(${tx}px,${ty}px) scale(.18)`, opacity: .2 }], 320, { easing: 'ease-in' });
    stop();
  })().catch(err => { stop(); root.ostojaLog?.report('dice', err); });
  return { shown, gone, stop };
}

// ---- the dice at rest, and the part "Kości" of the settings
const face = (skin, n) => `<i class="ko" style="background-image:url(${flat.pictures(lookOf(skin).id, n)})"></i>`, pair = id => `background-image:url(a/ko-${id}-para.webp),url(a/ko-wyspa.webp)`;
// The slot for the piece of the island and eight tiles; action is what a tile tells the app (data-a) with the id of its look behind it; name gives the word for an id.
const tiles = (skin, action = 'set:look.dice=', name = id => id) => `<div class="ko-stol"></div><div class="ko-rzad">${LOOKS.map(l => `<button type="button" class="ko-kafel${l.id === lookOf(skin).id ? ' on' : ''}" data-a="${action}${l.id}" aria-pressed="${l.id === lookOf(skin).id}"><u class="x-on"></u><u class="x-off"></u><i style="${pair(l.id)}"></i><span>${name(l.id)}</span></button>`).join('')}</div>`;
// Puts the piece of the island into el and, with play, throws two dice of that look on it. It is one element that moves along when the app draws its window anew, so a throw is never cut. No el: it is not on the screen any more, the throw ends.
function preview(el, skin, play = true, heard) {
  if (!el) return act?.stop(); const id = lookOf(skin).id; if (!stage) { stage = document.createElement('div'); stage.className = 'ko-scena'; stage.innerHTML = '<i></i><div class="fx"></div>'; }
  if (stage.parentNode !== el) el.replaceChildren(stage); const [still, fx] = stage.children; still.style.cssText = pair(id); if (act && stage.dataset.skin === id) return act; act?.stop(); act = null; stage.dataset.skin = id; stage.classList.remove('gra'); if (!play || quiet()) { warm(id); return null; }
  const d = () => 1 + Math.floor(Math.random() * 6), W = fx.offsetWidth || 300, H = fx.offsetHeight || 150, r = act = roll(fx, { dice: [d(), d()], skin: id, heard: (...a) => { stage.classList.add('gra'); heard?.(...a); }, size: .9, patience: 5000, corner: { x: W / 2, y: H / 2 }, behind: (c, w, h) => cover(c, w, h) }); r.gone.then(() => { if (act === r) { act = null; stage.classList.remove('gra'); } }); return r;
}
root.OstojaDice = { roll, warm, face, tiles, preview, LOOKS, DEFAULT, under: island_, state: gl.state };
