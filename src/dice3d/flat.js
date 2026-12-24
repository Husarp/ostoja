// The same throw on a plain 2D canvas: for phones without WebGL and whenever the 3D fails. Two cubes with rounded corners that carry the pictures of a look (a/ko-<look>-1..6.webp).
import { AX, DEPTH, PIPS, RT, SIDE, SUN, UP, onLayer, shadowOf, Vector3 } from './throw.js';
const R = .15, corners = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push(new Vector3(x, y, z).multiplyScalar(.5 - R));
const sets = new Map(); export const pictures = (id, n) => `a/ko-${id}-${n}.webp`;
export const load = id => { if (!sets.has(id)) sets.set(id, Promise.all([1, 2, 3, 4, 5, 6].map(n => { const i = new globalThis.Image(); i.src = pictures(id, n); return i.decode().then(() => i, () => null); })).then(l => { if (l.includes(null)) sets.delete(id); return l; })); return sets.get(id); };
const hull = ps => { ps = [...ps].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = l => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(ps), ...half(ps.reverse())]; };
const trace = (c, ps) => { c.beginPath(); ps.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); }, light = n => .5 + .56 * Math.max(0, n.dot(SUN));
export function open({ box, look, sharp, img }) {
  const el = document.createElement('canvas'), k = Math.min(2, sharp); el.width = Math.round(box.w * k); el.height = Math.round(box.h * k); const c = el.getContext('2d');
  const at = (cam, v) => { const [x, y] = onLayer(cam, v); return [(x - box.x) * k, (y - box.y) * k]; };
  return { el, end() { el.remove(); el.width = el.height = 0; }, draw({ cam, dice, scale, shade }) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height); c.imageSmoothingQuality = 'high'; c.lineJoin = 'round';
    if (shade > .01) for (const { p, q } of dice) {      // the shadow falls away from the sun and gets softer the higher the die is
      const ps = corners.map(v => at(cam, shadowOf(v.clone().multiplyScalar(scale * 1.3).applyQuaternion(q).add(p)))), h = Math.max(0, p.y - .5), far = 9000;
      c.save(); c.shadowColor = `rgba(8,12,18,${.62 * shade / (1 + h * .35)})`; c.shadowBlur = (3 + h * 5) * k; c.shadowOffsetX = far; c.fillStyle = '#000'; c.translate(-far, 0); trace(c, hull(ps)); c.fill(); c.restore();
    }
    for (const { p, q } of [...dice].sort((a, b) => a.p.dot(cam.dir) - b.p.dot(cam.dir))) {
      const u = cam.unit * scale * (1 + p.dot(cam.dir) * DEPTH) * k, mid = at(cam, p), spot = v => [mid[0] + v.dot(cam.right) * u, mid[1] - v.dot(cam.up) * u];
      const gr = c.createLinearGradient(mid[0] - u * .6, mid[1] - u * .6, mid[0] + u * .6, mid[1] + u * .6); look.body.slice(0, 3).forEach((s, i) => gr.addColorStop([0, .45, 1][i], s));
      trace(c, hull(corners.map(v => spot(v.clone().applyQuaternion(q))))); c.lineWidth = 2 * R * u + 1.2 * k; c.strokeStyle = look.body[3]; c.stroke(); c.lineWidth = 2 * R * u; c.strokeStyle = c.fillStyle = gr; c.stroke(); c.fill();
      AX.forEach((a, i) => {
        const n = a.clone().applyQuaternion(q); if (n.dot(cam.dir) < .015) return; const o = spot(n.clone().multiplyScalar(.5)), r = RT[i].clone().applyQuaternion(q), v = UP[i].clone().applyQuaternion(q), F = .985, pic = img[SIDE[i] - 1], l = light(n);
        c.save(); c.setTransform(r.dot(cam.right) * u, -r.dot(cam.up) * u, -v.dot(cam.right) * u, v.dot(cam.up) * u, o[0], o[1]);
        if (pic) c.drawImage(pic, -F / 2, -F / 2, F, F); else { c.fillStyle = look.body[3]; for (const [x, y] of PIPS[SIDE[i]]) { c.beginPath(); c.arc(x, -y, .1, 0, 7); c.fill(); } }      // never a die without its number
        c.beginPath(); c.roundRect?.(-F / 2, -F / 2, F, F, look.r); c.fillStyle = l < 1 ? `rgba(14,12,20,${(1 - l) * .8})` : `rgba(255,250,230,${(l - 1) * 2})`; c.fill(); c.restore();
      });
    }
  } };
}
