import { kitOf, bowl } from '../kit.js'; import { h31, h33 } from '../glsl.js';
// Clear rock crystal with leaf gold floating inside; the pips are cups lined with gold, seen from above and through the stone.
// where the leaves float, how large they are and how they lie: worked out here once and not for every ray (point 132)
const unit = v => v.map(x => x / Math.hypot(...v)), vec = v => `vec${v.length}(${v.map(x => x.toFixed(6)).join()})`, LEAVES = Array.from({ length: 30 }, (_, i) => ({ at: [...h33(i, 5, 2).map(x => (x - .5) * (.34 + .34 * h31(i, 2, 2)) * 1.15), .014 + .040 * h31(i, 1, 4) ** 2], lie: unit(h33(i, 8, 1).map(x => x - .5)) }));
export const crystal = { id: 'crystal', name: 'Crystal and gold leaf', make: T => kitOf(T).die('crystal', {
  glass: true, r: .10, pip: bowl(.108, .046, .13), cup: [.106, .048], ior: 1.52, prism: .011, absorb: [.20, .09, .11], body: [.62, .70, .72], shadow: [.80, .82, .78], bounces: 5,
  inside: `const vec4 LEAF[30] = vec4[30](${LEAVES.map(l => vec(l.at)).join()}); const vec3 LIE[30] = vec3[30](${LEAVES.map(l => vec(l.lie)).join()});
  bool inside(vec3 p, vec3 d, float t, inout vec3 col, inout vec3 thr){ float best = t; int on = -1; vec3 o; ghost(p, d, t, col, thr, vec3(.95, .74, .42), .24);
    for (int i = 0; i < 30; i++) { vec4 l = LEAF[i]; vec3 c = l.xyz - p; float b = dot(c, d); if (dot(c, c) - b * b > l.w * l.w * 2.25) continue; vec3 m = LIE[i]; float s = dot(c, m) / dot(d, m); if (s < 1e-3 || s > best) continue; vec3 q = d * s - c; if (dot(q, q) < l.w * l.w * 2.25 && length(q) < l.w * (.35 + 1.15 * vn(q * 55. + float(i) * 9.))) { best = s; on = i; o = q; } }
    if (on < 0) return false; vec3 n = normalize(-LIE[on] * sign(dot(d, LIE[on])) + .55 * (vec3(vn(o * 70.), vn(o * 70. + 9.), vn(o * 70. + 30.)) - .5)); col += thr * exp(-ABS * best) * GOLD(p + d * best, n, d, vec3(1., .655, .225), .22); return true; }`,
  look: `void look(inout V v){ v.r = .14; v.c = vec3(1., .655, .225); if (v.rho > .87) { v.c = vec3(.16, .085, .03); v.r = .3; } v.ao = mix(1., .72, smoothstep(.95, .2, v.rho)); }` }) };
