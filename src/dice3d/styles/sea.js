import { kitOf, dome } from '../kit.js'; import { h31, h33 } from '../glsl.js';
// Sea-green glass poured by hand: a little uneven, full of air bubbles; pearls as pips.
const BUBBLES = Array.from({ length: 42 }, (_, i) => `vec4(${[...h33(i, 3, 6).map(x => (x - .5) * .76), .006 + .046 * h31(i, 9, 2) ** 2.6].map(x => x.toFixed(6)).join()})`);      // where they are and how large: worked out here once and not for every ray (point 132)
export const sea = { id: 'sea', name: 'Sea-green glass and pearls', make: T => kitOf(T).die('sea', {
  glass: true, r: .16, pip: dome(.094, .042, .14), cup: [.090, .030], ior: 1.5, absorb: [2.5, .42, .80], body: [.10, .36, .30], shadow: [.20, .82, .62], bounces: 5,
  skin: `void skin(inout vec3 n, vec3 p){ n = normalize(n + .10 * (vec3(vn(p * 4.2), vn(p * 4.2 + 20.), vn(p * 4.2 + 50.)) - .5)); }`,
  inside: `const vec4 AIR[42] = vec4[42](${BUBBLES.join()}); bool inside(vec3 p, vec3 d, float t, inout vec3 col, inout vec3 thr){ float best = t; ghost(p, d, t, col, thr, vec3(.62, .74, .68), .20);
    for (int i = 0; i < 42; i++) { float r = AIR[i].w; vec3 o = p - AIR[i].xyz; float b = dot(o, d), q = b * b - dot(o, o) + r * r; if (q < 0.) continue; float s = -b - sqrt(q); if (s < 0. || s > best) continue; vec3 m = (o + d * s) / r; float k = 1. - abs(dot(m, d)), rim = smoothstep(.25, .95, k); vec3 R = mat3(uM) * reflect(d, m);
      vec3 z = thr * exp(-ABS * s); col += z * (rim * env(R, .1) * 1.35 + lamps(R, .02) * .55); thr *= 1. - .85 * rim; }
    float mk = fbm(p * 2.4 + d * best, 3); col += thr * (1. - exp(-best * (.12 + .75 * mk * mk))) * mix(vec3(.02, .20, .15), vec3(.20, .55, .43), mk) * .7; return false; }`,
  look: `void look(inout V v){ float nv = max(dot(v.N, v.E), 0.); v.k = 0.; v.r = .34; v.coat = 1.; v.c = vec3(.90, .87, .80); v.c = mix(v.c, vec3(.5) + .5 * cos(6.2832 * (nv * 1.15 + vec3(.0, .33, .60)) + .6), .17); if (v.rho > .86) { v.c = vec3(.03, .10, .085); v.r = .3; } }` }) };
