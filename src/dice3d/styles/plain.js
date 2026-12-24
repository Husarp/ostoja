import { kitOf, bowl } from '../kit.js';
// Totally ordinary dice (Play review of 0.2.0, point 116): white with black dots, a little rounded, glossy as moulded plastic.
export const plain = { id: 'plain', name: 'Plain white', make: T => kitOf(T).die('plain', {
  r: .11, coat: .5, blur: .008, pip: bowl(.090, .034, .14),
  draw() {},
  surf: `void surf(F f, inout S s){ s.c = vec3(.76, .755, .735) * (.985 + .03 * fbm(f.p * 3., 3)); s.r = .46; s.h = .0004 * (fbm(f.p * 7., 2) - .5); }`,
  look: `void look(inout V v){ if (v.pip) { float ink = smoothstep(.99, .9, v.rho); v.c = mix(vec3(.76, .755, .735), vec3(.004), ink); v.k = 0.; v.r = .4; v.coat = .5 * (1. - ink); } }` }) };
