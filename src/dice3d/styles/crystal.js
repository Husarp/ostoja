import { kitOf, bowl } from '../kit.js';
// Clear rock crystal with leaf gold floating inside; the pips are cups lined with gold, seen from above and through the stone.
export const crystal = { id: 'crystal', name: 'Crystal and gold leaf', make: T => kitOf(T).die('crystal', {
  glass: true, r: .10, pip: bowl(.108, .046, .13), cup: [.106, .048], ior: 1.52, prism: .011, absorb: [.20, .09, .11], body: [.62, .70, .72], shadow: [.80, .82, .78], bounces: 5,
  inside: `bool inside(vec3 p, vec3 d, float t, inout vec3 col, inout vec3 thr){ float best = t, r = .16; vec3 n = vec3(0., 1., 0.); bool hit = false; ghost(p, d, t, col, thr, vec3(.95, .74, .42), .24);
    for (int i = 0; i < 30; i++) { vec3 a = h33(ivec3(i, 5, 2)) - .5, m = normalize(h33(ivec3(i, 8, 1)) - .5), c = a * (.34 + .34 * h31(ivec3(i, 2, 2))) * 1.15; float k = dot(d, m), s = dot(c - p, m) / k; if (s < 1e-3 || s > best) continue; vec3 q = p + d * s - c; float e = .014 + .040 * pow(h31(ivec3(i, 1, 4)), 2.);
      if (length(q) < e * (.35 + 1.15 * vn(q * 55. + float(i) * 9.))) { best = s; n = normalize(-m * sign(k) + .55 * (vec3(vn(q * 70.), vn(q * 70. + 9.), vn(q * 70. + 30.)) - .5)); hit = true; r = .22; } }
    if (hit) { col += thr * exp(-ABS * best) * GOLD(p + d * best, n, d, vec3(1., .655, .225), r); return true; } return false; }`,
  look: `void look(inout V v){ v.r = .14; v.c = vec3(1., .655, .225); if (v.rho > .87) { v.c = vec3(.16, .085, .03); v.r = .3; } v.ao = mix(1., .72, smoothstep(.95, .2, v.rho)); }` }) };
