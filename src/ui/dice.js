// The dice roll that was picked (cards-dice page, 4A "dice roll over the island"; taken from tools/page-round16.js): two real cubes on a
// plain 2D canvas play a baked throw over the island, stand up in the middle, the sum shows, and they go back to their corner.
// A double, when the thief is in the game: night falls for a moment and the thief comes with his lantern. Needs OstojaThrows (design/round16/src/throws.json,
// put in front by the build) and a layer that stays while the screen is drawn anew (.fx in app.js).
(root => {
  const SIDE = [1, 6, 2, 5, 3, 4], R = .17, ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  class Vec {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } clone() { return new Vec(this.x, this.y, this.z); } copy(v) { return this.set(v.x, v.y, v.z); }
    add(v, k = 1) { return this.set(this.x + v.x * k, this.y + v.y * k, this.z + v.z * k); } multiplyScalar(k) { return this.set(this.x * k, this.y * k, this.z * k); }
    dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; } cross(v) { return new Vec(this.y * v.z - this.z * v.y, this.z * v.x - this.x * v.z, this.x * v.y - this.y * v.x); } normalize() { return this.multiplyScalar(1 / (Math.sqrt(this.dot(this)) || 1)); }
    lerpVectors(a, b, t) { return this.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); }
    turn(q) { const u = new Vec(q.x, q.y, q.z), t = u.cross(this).multiplyScalar(2), c = u.cross(t); return this.add(t, q.w).add(c); }
  }
  class Quat {
    constructor(x = 0, y = 0, z = 0, w = 1) { this.set(x, y, z, w); }
    set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } clone() { return new Quat(this.x, this.y, this.z, this.w); } copy(q) { return this.set(q.x, q.y, q.z, q.w); }
    normalize() { const l = Math.hypot(this.x, this.y, this.z, this.w) || 1; return this.set(this.x / l, this.y / l, this.z / l, this.w / l); }
    multiply(b) { const a = this; return this.set(a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z); }
    axis(v, a) { const s = Math.sin(a / 2); return this.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); }
    between(a, b) { const d = a.dot(b); if (d < -.99999) { const o = Math.abs(a.x) < .9 ? new Vec(1, 0, 0) : new Vec(0, 1, 0); return this.axis(a.cross(o).normalize(), Math.PI); } const c = a.cross(b); return this.set(c.x, c.y, c.z, 1 + d).normalize(); }
    slerp(b, t) { return this.slerpQuaternions(this.clone(), b, t); }
    slerpQuaternions(a, b, t) { let d = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w, k = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d)); const o = Math.acos(d), s = Math.sin(o), p = s < 1e-4 ? 1 - t : Math.sin((1 - t) * o) / s, q = (s < 1e-4 ? t : Math.sin(t * o) / s) * k; return this.set(a.x * p + b.x * q, a.y * p + b.y * q, a.z * p + b.z * q, a.w * p + b.w * q).normalize(); }
  }
  const V3 = (...a) => new Vec(...a), AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => V3(...a)), UP = AX.map((n, i) => AX[(i + 2) % 6]), RT = AX.map((n, i) => UP[i].cross(n)), SUN = V3(-.5, .8, .36).normalize();
  const corners = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push(V3(x, y, z).multiplyScalar(.5 - R));
  let faces, turnNo = 0;
  const load = () => faces ??= Promise.all([1, 2, 3, 4, 5, 6].map(n => { const i = new root.Image(); i.src = `a/sc-${n}.webp`; return i.decode().then(() => i, () => i); }));
  const hull = ps => { ps = [...ps].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = l => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(ps), ...half(ps.reverse())]; };
  const trace = (c, ps) => { c.beginPath(); ps.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); }, light = n => .5 + .56 * Math.max(0, n.dot(SUN));
  function paint(st, cv, img, alpha = 1) {      // cv is as large as the layer; st.cam says where the middle of the throw is
    const { cam, dice, shade, W, H } = st, c = cv.getContext('2d'), k = Math.min(3, Math.max(2, root.devicePixelRatio || 1)); if (cv.width !== Math.round(W * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); } c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.globalAlpha = alpha; c.imageSmoothingQuality = 'high'; c.lineJoin = 'round';
    const px = v => { const z = 1 + v.dot(cam.dir) * .012; return [(cam.cx + v.x * cam.unit * z) * k, (cam.cy - v.dot(cam.up) * cam.unit * z) * k]; };
    if (shade > .01) for (const { g } of dice) {      // the shadow falls away from the sun and gets softer the higher the die is
      const ps = corners.map(v => { const p = v.clone().multiplyScalar(g.scale * 1.35).turn(g.quaternion).add(g.position), t = Math.max(0, p.y) / SUN.y; return px(V3(p.x - SUN.x * t * .8, 0, p.z - SUN.z * t * .8)); }), h = Math.max(0, g.position.y - .5), far = 9000;
      c.save(); c.shadowColor = `rgba(8,12,18,${.62 * shade / (1 + h * .35)})`; c.shadowBlur = (3 + h * 5) * k; c.shadowOffsetX = far; c.fillStyle = '#000'; c.translate(-far, 0); trace(c, hull(ps)); c.fill(); c.restore();
    }
    for (const { g, m } of [...dice].sort((a, b) => a.g.position.dot(cam.dir) - b.g.position.dot(cam.dir))) {
      const q = g.quaternion.clone().multiply(m), z = 1 + g.position.dot(cam.dir) * .012, u = cam.unit * g.scale * z * k, mid = px(g.position), at2 = v => [mid[0] + v.dot(cam.right) * u, mid[1] - v.dot(cam.up) * u];
      const body = hull(corners.map(v => at2(v.clone().turn(q)))), gr = c.createLinearGradient(mid[0] - u * .6, mid[1] - u * .6, mid[0] + u * .6, mid[1] + u * .6); gr.addColorStop(0, '#f6e6c8'); gr.addColorStop(.45, '#d9c19a'); gr.addColorStop(1, '#8f7653');
      trace(c, body); c.lineWidth = 2 * R * u + 1.6 * k; c.strokeStyle = '#4a3823'; c.stroke(); c.lineWidth = 2 * R * u; c.strokeStyle = c.fillStyle = gr; c.stroke(); c.fill();
      AX.forEach((n0, i) => { const n = n0.clone().turn(q); if (n.dot(cam.dir) < .015) return; const o = at2(n.clone().multiplyScalar(.5)), r = RT[i].clone().turn(q), v = UP[i].clone().turn(q); c.save(); c.setTransform(r.dot(cam.right) * u, -r.dot(cam.up) * u, -v.dot(cam.right) * u, v.dot(cam.up) * u, o[0], o[1]); const F = .955; c.drawImage(img[SIDE[i] - 1], -F / 2, -F / 2, F, F);
        const l = light(n); c.beginPath(); c.roundRect?.(-F / 2, -F / 2, F, F, .19); c.fillStyle = l < 1 ? `rgba(38,20,8,${(1 - l) * .82})` : `rgba(255,250,230,${(l - 1) * 2})`; c.fill(); c.restore(); });
    }
    c.globalAlpha = 1;
  }
  // the nearest pose in which the side "up" looks straight at the viewer, a little tilted
  function facing(q, up, cam, tilt) {
    const n = AX[up].clone().turn(q), t = new Quat().between(n, cam.dir).multiply(q), side = AX[(up + 2) % 6].clone().turn(t);
    let a = Math.atan2(side.dot(cam.up), side.dot(cam.right)); a -= Math.round(a / (Math.PI / 2)) * Math.PI / 2; return new Quat().axis(cam.dir, tilt - a).multiply(t);
  }
  const onScreen = (cam, x, y, near) => cam.right.clone().multiplyScalar(x / cam.unit).add(cam.up, -y / cam.unit).add(cam.dir, near);

  // One roll, drawn into `layer`. dice = [a, b]; corner = the middle of the small dice, in the layer's own pixels; speed > 1 is faster;
  // thief = the picture of the thief, shown on a double. Gives { shown (promise: the sum stands), gone (promise), stop() }.
  function roll(layer, { dice: val, corner, speed = 1, thief = '' }) {
    let live = true, done, over; const anims = [], nodes = [], shown = new Promise(ok => { done = ok; }), gone = new Promise(ok => { over = ok; });
    const wait = ms => new Promise(ok => setTimeout(() => live && ok(), ms / speed)), ani = (el, frames, ms, o = {}) => { const a = el.animate(frames, { duration: ms, fill: 'both', easing: 'cubic-bezier(.3,.7,.3,1)', ...o }); a.playbackRate = speed; anims.push(a); return new Promise(ok => { a.onfinish = () => live && ok(); }); };
    const tick = (ms, f) => new Promise(ok => { let t = 0, last = performance.now(); const go = n => { if (!live) return; t = Math.min(1, t + Math.max(0, n - last) * speed / ms); last = n; f(t); t < 1 ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); });
    const add = (tag, cls, html = '') => { const e = root.document.createElement(tag); e.className = cls; e.innerHTML = html; layer.append(e); nodes.push(e); return e; };
    const stop = () => { if (!live) return; live = false; anims.forEach(a => a.cancel()); nodes.forEach(e => e.remove()); done(); over(); };
    (async () => {
      const img = await load(); if (!live) return;
      const W = layer.offsetWidth || 314, H = layer.offsetHeight || 620, e = 56 * Math.PI / 180, cam = { dir: V3(0, Math.sin(e), Math.cos(e)), up: V3(0, Math.cos(e), -Math.sin(e)), right: V3(1, 0, 0), unit: 42, cx: W / 2, cy: H / 2 };
      const sets = root.OstojaThrows?.wyspa || [], th = sets[turnNo++ % sets.length], st = { cam, W, H, shade: 1, dice: [0, 1].map(() => ({ g: { position: V3(), quaternion: new Quat(), scale: 1 }, m: new Quat() })) };
      if (!th) return stop();
      st.dice.forEach((d, i) => d.m.between(AX[SIDE.indexOf(val[i])], AX[th.up[i]]));      // turn the die inside so that the wanted number ends on top
      const night = thief && val[0] === val[1] ? add('div', 'night') : null, cv = add('canvas', 'throw'), sum = add('div', 'sum x-2 dk', `<b>${val[0] + val[1]}</b>`); sum.style.top = `${H / 2 + 26}px`; sum.style.visibility = 'hidden';
      const F = th.f, n = F.length - 1, q = [0, 1].map(() => new Quat()), q2 = new Quat();
      await tick(n / 60 * 950, t => { const f = t * n, k = Math.min(n - 1, f | 0), u = f - k; st.dice.forEach((d, i) => { const a = F[k][i], b = F[k + 1][i]; d.g.position.set(...[0, 1, 2].map(j => a[j] + (b[j] - a[j]) * u)); q[i].set(...a.slice(3)); q2.set(...b.slice(3)); d.g.quaternion.copy(q[i].normalize().slerp(q2.normalize(), u)); }); paint(st, cv, img, Math.min(1, t * 12)); });
      await wait(70);
      const left = st.dice[0].g.position.x < st.dice[1].g.position.x ? 0 : 1, from = st.dice.map(d => [d.g.position.clone(), d.g.quaternion.clone(), d.g.scale]), to = st.dice.map((d, i) => [onScreen(cam, (i === left ? -1 : 1) * 33 * 1.45, -30, 3), facing(d.g.quaternion, th.up[i], cam, i === left ? .09 : -.07)]);
      await tick(260, t => { const k = ease(t); st.dice.forEach((d, i) => { d.g.position.lerpVectors(from[i][0], to[i][0], k); d.g.position.add(cam.dir, Math.sin(k * Math.PI) * .8); d.g.quaternion.slerpQuaternions(from[i][1], to[i][1], k); d.g.scale = from[i][2] + (1.45 - from[i][2]) * k; }); st.shade = 1 - k; paint(st, cv, img); });
      sum.style.visibility = ''; await ani(sum, [{ transform: 'translateX(-50%) scale(.3)', opacity: 0 }, { transform: 'translateX(-50%) scale(1.12)', opacity: 1, offset: .6 }, { transform: 'translateX(-50%) scale(1)', opacity: 1 }], 240);
      done();
      if (night) {      // a double: the night, and the thief walks in with his lantern
        night.style.setProperty('--x', `${W / 2}px`); night.style.setProperty('--y', `${H * .72}px`); ani(night, [{ opacity: 0 }, { opacity: 1 }], 350);
        if (thief) { const t = add('img', 'walker'); t.src = thief; t.alt = ''; t.style.left = `${W / 2}px`; t.style.top = `${H * .72}px`; await ani(t, Array.from({ length: 9 }, (_, i) => ({ transform: `translate(${-90 * (1 - i / 8)}px,${i % 2 ? -4 : 0}px) rotate(${i % 2 ? 2 : -2}deg)`, opacity: Math.min(1, i / 2) })), 700, { easing: 'linear' }); }
      }
      await wait(night ? 900 : 900);
      const tx = corner ? corner.x - W / 2 : W / 2 - 40, ty = corner ? corner.y - H / 2 : H / 2 - 120;
      ani(sum, [{ opacity: 1 }, { opacity: 0 }], 200); if (night) ani(night, [{ opacity: 1 }, { opacity: 0 }], 340);
      nodes.filter(x => x.className === 'walker').forEach(x => ani(x, [{ opacity: 1 }, { opacity: 0 }], 300));
      await ani(cv, [{ transform: 'none', opacity: 1 }, { transform: `translate(${tx}px,${ty}px) scale(.18)`, opacity: .2 }], 320, { easing: 'ease-in' });
      stop();
    })().catch(err => { stop(); root.ostojaLog?.report('dice', err); });
    return { shown, gone, stop };
  }
  root.OstojaDice = { roll };
})(globalThis);
