// The throw that was picked (cards-dice page, 4A), without any drawing: where both dice are at every moment. The same for every look and for both ways of painting.
import { Matrix4, Quaternion, Vector3 } from 'three';
const V3 = (...a) => new Vector3(...a);
export const SIDE = [1, 6, 2, 5, 3, 4], AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => V3(...a)), UP = AX.map((n, i) => AX[(i + 2) % 6]), RT = AX.map((n, i) => UP[i].clone().cross(n)), SUN = V3(-.5, .8, .36).normalize();
export const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, UNIT = 42, BIG = 1.45, DEPTH = .012, LEAN = .27;      // a die on the ground is 42 px, standing up in the middle 61 px; how much nearer things look larger
const E = 56 * Math.PI / 180, Q = .232, PIPS = { 1: [[0, 0]], 2: [[-Q, Q], [Q, -Q]], 3: [[-Q, Q], [0, 0], [Q, -Q]], 4: [[-Q, Q], [Q, Q], [-Q, -Q], [Q, -Q]], 5: [[-Q, Q], [Q, Q], [0, 0], [-Q, -Q], [Q, -Q]], 6: [[-Q, Q], [Q, Q], [-Q, 0], [Q, 0], [-Q, -Q], [Q, -Q]] };
export { PIPS };
export const camera = (W, H) => ({ dir: V3(0, Math.sin(E), Math.cos(E)), up: V3(0, Math.cos(E), -Math.sin(E)), right: V3(1, 0, 0), unit: UNIT, cx: W / 2, cy: H / 2 });
export const onLayer = (cam, v) => { const z = 1 + v.dot(cam.dir) * DEPTH; return [cam.cx + v.x * cam.unit * z, cam.cy - v.dot(cam.up) * cam.unit * z]; };
export const shadowOf = v => { const t = Math.max(0, v.y) / SUN.y; return V3(v.x - SUN.x * t, 0, v.z - SUN.z * t); };

// The throws were made with plain cubes a little smaller than the dice. How much higher a die of this look has to lie, turned like this, so that its edges and raised pips touch the ground and never sink in.
const tips = SIDE.map((n, f) => PIPS[n].map(([x, y]) => RT[f].clone().multiplyScalar(x).addScaledVector(UP[f], y))), down = V3(), back = new Quaternion();
export function lift(q, look) {
  down.set(0, -1, 0).applyQuaternion(back.copy(q).invert()); const sum = Math.abs(down.x) + Math.abs(down.y) + Math.abs(down.z); let low = (.5 - look.r) * sum + look.r;
  if (look.up) for (let f = 0; f < 6; f++) { const h = down.dot(AX[f]); if (h > .5) for (const t of tips[f]) low = Math.max(low, down.dot(t) + h * (.5 + look.up)); }
  return low - .485 * sum;
}
// the nearest pose in which the side "up" looks at the viewer, a little tilted, and leaning back by LEAN: straight on, a polished side mirrors the bright sky by the sun and turns pale, and nothing shows that the die is solid
function facing(q, up, cam, tilt) {
  const n = AX[up].clone().applyQuaternion(q), t = new Quaternion().setFromUnitVectors(n, cam.dir).multiply(q), side = AX[(up + 2) % 6].clone().applyQuaternion(t);
  let a = Math.atan2(side.dot(cam.up), side.dot(cam.right)); a -= Math.round(a / (Math.PI / 2)) * Math.PI / 2; return new Quaternion().setFromAxisAngle(cam.right, -LEAN).multiply(new Quaternion().setFromAxisAngle(cam.dir, tilt - a)).multiply(t);
}
const onScreen = (cam, x, y, near) => cam.right.clone().multiplyScalar(x / cam.unit).addScaledVector(cam.up, -y / cam.unit).addScaledVector(cam.dir, near);

// One throw th of the numbers val on a layer of W x H pixels. fly(0..1) and then rise(0..1) put st in place: st.dice[i] = { p, q } (place of the middle, turn), st.scale, st.shade (how strong the shadows are).
export function plan(th, val, W, H, look) {
  const cam = camera(W, H), F = th.f, n = F.length - 1, turn = val.map((v, i) => new Quaternion().setFromUnitVectors(AX[SIDE.indexOf(v)], AX[th.up[i]]));      // the die is turned inside the cube so that the wanted number ends on top
  const st = { cam, W, H, scale: 1, shade: 1, dice: [0, 1].map(() => ({ p: V3(), q: new Quaternion() })) }, cube = [new Quaternion(), new Quaternion()], next = new Quaternion(); let from, to;
  const put = (d, i) => { d.q.copy(cube[i]).multiply(turn[i]); d.p.y += lift(d.q, look) * st.shade; };
  const fly = t => { const f = t * n, k = Math.min(n - 1, f | 0), u = f - k; st.scale = st.shade = 1; st.dice.forEach((d, i) => { const a = F[k][i], b = F[k + 1][i]; d.p.set(...[0, 1, 2].map(j => a[j] + (b[j] - a[j]) * u)); cube[i].set(...a.slice(3)).normalize().slerp(next.set(...b.slice(3)).normalize(), u); put(d, i); }); return st; };
  const rise = t => {
    if (!from) { fly(1); const last = F[n], left = last[0][0] < last[1][0] ? 0 : 1; from = last.map((a, i) => [V3(...a.slice(0, 3)), cube[i].clone()]); to = last.map((a, i) => [onScreen(cam, (i === left ? -1 : 1) * 33 * BIG, -30, 3), facing(from[i][1], th.up[i], cam, i === left ? .09 : -.07)]); }
    const k = ease(t); st.shade = 1 - k; st.scale = 1 + (BIG - 1) * k; st.dice.forEach((d, i) => { d.p.lerpVectors(from[i][0], to[i][0], k).addScaledVector(cam.dir, Math.sin(k * Math.PI) * .8); cube[i].slerpQuaternions(from[i][1], to[i][1], k); put(d, i); }); return st;
  };
  // the part of the layer the dice and their shadows ever touch; nothing outside it needs pixels
  const box = [W, H, 0, 0], grow = ([x, y], r) => { box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r); };
  for (let i = 0; i <= n; i += 2) for (const d of fly(i / n).dice) { grow(onLayer(cam, d.p), UNIT); grow(onLayer(cam, shadowOf(d.p)), UNIT * 1.7); } for (const d of rise(1).dice) grow(onLayer(cam, d.p), UNIT * BIG); fly(0);
  const x = Math.max(0, Math.floor(box[0])), y = Math.max(0, Math.floor(box[1])); st.box = { x, y, w: Math.max(1, Math.min(W, Math.ceil(box[2])) - x), h: Math.max(1, Math.min(H, Math.ceil(box[3])) - y) };
  return { st, fly, rise, frames: n };
}
// which number a turned die shows in a direction
export const shown = (q, dir) => SIDE[AX.map(a => a.clone().applyQuaternion(q).dot(dir)).reduce((b, v, i, l) => v > l[b] ? i : b, 0)];
export { Matrix4, Quaternion, Vector3 };
