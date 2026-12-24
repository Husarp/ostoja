// Shader text shared by all dice: noise, the sky they mirror, the floor they stand on, light.
export const NOISE = /* glsl */`
float h31(ivec3 p){ uvec3 q = uvec3(p) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = (q.x ^ q.y ^ q.z) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n) / 4294967295.; }
vec3 h33(ivec3 p){ return vec3(h31(p), h31(p + ivec3(71, 13, 5)), h31(p + ivec3(17, 97, 41))); }
float vn(vec3 p){ ivec3 i = ivec3(floor(p)); vec3 f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define H(a,b,c) h31(i + ivec3(a, b, c))
  return mix(mix(mix(H(0,0,0), H(1,0,0), f.x), mix(H(0,1,0), H(1,1,0), f.x), f.y), mix(mix(H(0,0,1), H(1,0,1), f.x), mix(H(0,1,1), H(1,1,1), f.x), f.y), f.z); }
const mat3 ROT = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
float fbm(vec3 p, int n){ float a = .5, s = 0., w = 0.; for (int i = 0; i < n; i++) { s += a * vn(p); w += a; a *= .5; p = ROT * p * 2.03 + 7.1; } return s / w; }
// Voronoi: x = distance to the nearest point, y = distance to the border between cells, z = random number of the cell
vec3 voro(vec3 p){ ivec3 b = ivec3(floor(p)); vec3 f = fract(p), mr = vec3(0.); float md = 9.; ivec3 mc = b;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec3 g = ivec3(i, j, k); vec3 r = vec3(g) + h33(b + g) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mc = b + g; } }
  float e = 9.; for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec3 g = ivec3(i, j, k); vec3 r = vec3(g) + h33(b + g) - f, q = r - mr; if (dot(q, q) > 1e-4) e = min(e, dot(.5 * (mr + r), normalize(q))); }
  return vec3(sqrt(md), e, h31(mc + ivec3(3, 1, 9))); }
`;
// The sky: warm low sun behind bright cloud edges, cool blue above, dark wooded hills at the horizon. Everything a die mirrors comes from here.
export const SKY = /* glsl */`
const vec3 SUN = vec3(-.4954, .7926, .3555);
vec3 sky(vec3 d){
  float y = d.y, s = max(dot(d, SUN), 0.), az = atan(d.z, d.x);
  vec3 c = mix(vec3(.78, .75, .68), vec3(.085, .185, .34), pow(clamp(y, 0., 1.), .55));
  c += vec3(1., .60, .26) * (.45 * pow(s, 5.) + 1.6 * pow(s, 40.));
  vec2 q = d.xz / (max(y, 0.) + .22); float f = fbm(vec3(q * 1.15 + 3., 1.7), 5), cl = smoothstep(.46, .70, f), ed = smoothstep(.46, .56, f) * (1. - smoothstep(.56, .74, f));
  c = mix(c, mix(vec3(.50, .56, .66), vec3(1.35, 1.22, 1.02), smoothstep(.3, .95, s + .35 * f)), cl * .85 * smoothstep(0., .18, y)); c += vec3(1.6, 1.25, .8) * ed * (.25 + 1.6 * pow(s, 3.)) * smoothstep(0., .2, y);
  float hill = .055 + .05 * vn(vec3(az * 2.6, 3., 1.)) + .022 * vn(vec3(az * 11., 8., 2.)) + .012 * vn(vec3(az * 47., 1., 5.));
  c = mix(vec3(.105, .085, .070), c, smoothstep(hill - .004, hill + .004, y));
  return y < 0. ? mix(vec3(.105, .090, .075), vec3(.22, .17, .12), exp(y * 5.)) : c; }
// two big soft lights: a warm window by the sun and a cool strip behind; they draw the clean highlights on polished faces
float box2(vec3 d, vec3 c, vec3 u, vec2 h, float e){ float z = dot(d, c); if (z < .05) return 0.; vec3 v = cross(c, u); vec2 q = abs(vec2(dot(d, u), dot(d, v)) / z) - h; float m = length(max(q, 0.)) + min(max(q.x, q.y), 0.); return smoothstep(e, -e, m); }
const vec3 WC = vec3(-.62017, .74420, -.24807), WU = vec3(.76822, .64018, 0.), KC = vec3(.80322, .44624, -.39449), KU = vec3(.44090, 0., .89756), BC = vec3(-.30, .42, .8564), BU = vec3(.94378, 0., .33060);
vec3 lamps(vec3 d, float e){ return vec3(5.2, 4.35, 3.2) * box2(d, WC, WU, vec2(.34, .22), .05 + e) + vec3(1.5, 2.1, 2.9) * box2(d, KC, KU, vec2(.62, .10), .05 + e) + vec3(1.5, 1.32, 1.1) * box2(d, BC, BU, vec2(.42, .16), .10 + e); }
`;
// the random numbers of h31 and h33 in JavaScript, for what never changes
export const h31 = (x, y, z) => { let n = Math.imul(Math.imul(x, 1597334673) ^ Math.imul(y, 3812015801) ^ Math.imul(z, 2798796415), 1597334673) >>> 0; n = Math.imul(n ^ n >>> 15, 2246822519) >>> 0; return ((n ^ n >>> 13) >>> 0) / 4294967295; }, h33 = (x, y, z) => [h31(x, y, z), h31(x + 71, y + 13, z + 5), h31(x + 17, y + 97, z + 41)];
export const LIGHT = /* glsl */`
uniform sampler2D tEnv, tEnvR, tFloor, tPic; uniform int uMode; uniform mat4 uVP, uInvA, uInvB; uniform vec4 uPicR; uniform vec3 uShA, uGlowA; uniform float uTime, uHalf, uRad, uDice;
vec2 eq(vec3 d){ return vec2(atan(d.z, d.x) * .15915494 + .5, asin(clamp(d.y, -1., 1.)) * .31830989 + .5); }
vec3 envR(vec2 u, float l){ return textureLod(tEnvR, vec2(u.x, (l + clamp(u.y, .006, .994)) / 5.), 0.).rgb; }
vec3 env(vec3 d, float r){ vec2 u = eq(d); if (r < .02) return textureLod(tEnv, u, 0.).rgb; float l = clamp(r, 0., 1.) * 5. - 1.; if (l < 0.) return mix(textureLod(tEnv, u, 0.).rgb, envR(u, 0.), l + 1.); float i = min(floor(l), 3.); return mix(envR(u, i), envR(u, i + 1.), l - i); }
float sdRB(vec3 p, float h, float r){ vec3 q = abs(p) - h; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float shade1(vec3 P, mat4 M){ vec3 o = (M * vec4(P, 1.)).xyz, d = mat3(M) * SUN; float b = -dot(o, d); if (b < 0. || length(o + d * b) > 1.2) return 1.; float t = max(b - 1.05, .015), r = 1.;
  for (int i = 0; i < 18; i++) { float h = sdRB(o + d * t, uHalf, uRad); r = min(r, .5 + .5 * h / (.11 * t + .012)); if (r < 0. || t > b + 1.05) break; t += clamp(abs(h), .025, .3); } r = max(r, 0.); return r * r * (3. - 2. * r); }
float occ1(vec3 P, mat4 M){ vec3 o = (M * vec4(P, 1.)).xyz; if (dot(o, o) > 9.) return 1.; vec3 u = mat3(M) * vec3(0., 1., 0.); float a = 0., w = .55; for (int i = 1; i < 5; i++) { float h = .13 * float(i); a += w * max(0., h - sdRB(o + u * h, uHalf, uRad)) / h; w *= .72; } return clamp(1. - a * .72, 0., 1.); }
vec3 floorBlur(vec3 g, float l){ if (uMode == 1) { vec4 c = uVP * vec4(g, 1.); vec2 u = clamp(c.xy / c.w * .5 + .5, .002, .998); vec3 q = textureLod(tPic, uPicR.xy + u * uPicR.zw, 0.).rgb; return q * q; } vec3 q = textureLod(tFloor, g.xz * .125 + .5, l).rgb; return q * q; }
vec3 floorCol(vec3 g){ return floorBlur(g, .7); }
// what one die does to a point of the floor: x = how much sun gets past it, y = how much sky, z = how much of the sun it gathers there if it is glass
float through1(vec3 g, mat4 M){ vec3 o = (M * vec4(g, 1.)).xyz, d = mat3(M) * SUN, q = o - d * dot(o, d); float l = length(q), w = .5 + .5 * sin(l * 26. + 2.5 * sin(q.x * 9. + q.y * 7.)); return (1.25 * exp(-l * l * 9.) + .55 * w * exp(-l * 3.4)) * step(dot(o, d), 0.); }
vec3 veil(vec3 g, mat4 M){ return vec3(shade1(g, M), occ1(g, M), uShA.x + uShA.y + uShA.z > 0. ? through1(g, M) : 0.); }
// light arriving at a point of the floor: sun with soft shadow (coloured under glass), open sky, glow of burning dice
vec3 floorSum(vec3 a, vec3 b, float occ){ float s = a.x * b.x, o = a.y * b.y; vec3 through = uShA * (a.z + b.z); return uMode == 1 ? mix(vec3(.30, .33, .42) * mix(.55, 1., o), vec3(1.), s) + through * (1. - s) * .8 : vec3(1.22, 1.04, .82) * (s + through * (1. - s)) * occ + vec3(.24, .29, .37) * o; }
vec3 floorLight(vec3 g, float occ){ vec3 L = floorSum(veil(g, uInvA), uDice > 1.5 ? veil(g, uInvB) : vec3(1., 1., 0.), occ);
  if (uGlowA.x > 0.) { float d = length((uInvA * vec4(g, 1.)).xyz) - .5; float e = exp(-d * 3.2); if (uDice > 1.5) e += exp(-(length((uInvB * vec4(g, 1.)).xyz) - .5) * 3.2); L += uGlowA * e; }
  return L; }
// the same for the many rays inside glass, out of a small picture made once for every picture of the throw (kit.js, pool): a square of the floor around the shadow of each die
uniform sampler2D tPool; uniform vec4 uPool; const float POOL = 4.2;
vec3 pooled(vec2 g, vec2 c, float x){ vec2 u = (g - c) / POOL + .5, e = abs(u - .5); if (max(e.x, e.y) > .49) return vec3(1., 1., 0.); vec3 q = textureLod(tPool, vec2((u.x + x) * .5, u.y), 0.).rgb; return vec3(q.xy, q.z * 2.); }
vec3 poolLight(vec2 g){ return floorSum(pooled(g, uPool.xy, 0.), uDice > 1.5 ? pooled(g, uPool.zw, 1.) : vec3(1., 1., 0.), 1.); }
// keeps the hue of bright gold and fire; only a part of the very bright light runs towards yellow and white
vec3 tone(vec3 c){ float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c = max(c - o, 0.); float p = max(c.r, max(c.g, c.b)); if (p > .72) { const float d = .28; vec3 e = mix(c, 1. - d * d / (max(c, .72) + d - .72), step(.72, c)); float n = 1. - d * d / (p + d - .72); c = mix(c * n / p, e, .26); } return c; }
vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 finish(vec3 c){ c = tone(c); float l = dot(c, vec3(.3, .59, .11)); c = max(mix(vec3(l), c, 1.06), 0.); return srgb(c); }
`;
// Light on a solid die: sun, mirrored sky, mirrored floor, optional clear lacquer or glaze on top.
export const SOLID = /* glsl */`
uniform mat4 uInv, uOther; float gVar; // how fast the surface turns within one pixel, set at the start of main
float D_(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
float G_(float nv, float nl, float a){ float k = a * .5; return .25 / ((nv * (1. - k) + k) * (nl * (1. - k) + k)); }
vec2 ab(float r, float nv){ vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; return vec2(-1.04, 1.04) * a + q.zw; }
// what a mirror ray sees: the other die, the floor (darker close to the die) or the sky with its lamps
vec3 mirror(vec3 P, vec3 d, float r){
  vec3 c = env(d, r) + lamps(d, r * .55) * (1. - .72 * r);
  if (d.y < 0.02) { float t = max(P.y, .0) / max(-d.y, .03); vec3 g = P + d * t; float l = length(g.xz - P.xz); vec3 f = floorBlur(vec3(g.x, 0., g.z), 2.5 + r * 14.) * vec3(1.18, 1., .80) * mix(.20, 1.0, smoothstep(.02, .85, l)); c = mix(c, f, smoothstep(.02, -.10 - r * .3, d.y) * smoothstep(9., 3., l)); }
  if (uDice > 1.5) { vec3 o = (uOther * vec4(P, 1.)).xyz, e = mat3(uOther) * d; float b = -dot(o, e), q = length(o + e * b); if (b > 0.) c *= mix(1., .34, smoothstep(.72 + r * .3, .45, q)); }
  return c; }
vec3 lit(vec3 P, vec3 N, vec3 Nc, vec3 V, vec3 alb, float rough, float metal, float ao, float coat, vec3 sheen){
  rough = sqrt(clamp(rough * rough + gVar, 0., 1.));
  float nv = max(dot(N, V), .02), nl = max(dot(N, SUN), 0.); vec3 H = normalize(SUN + V), F0 = mix(vec3(.04), alb, metal), dif = alb * (1. - metal);
  float sh = 1.; if (uDice > 1.5) sh = shade1(P + Nc * .02, uOther); float a = max(rough * rough, .012), nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.);
  vec3 F = F0 + (1. - F0) * pow(max(1. - vh, 0.), 5.); float g = P.y; float base = mix(1., smoothstep(-.15, .42, g), max(0., .55 - Nc.y * .5)); ao *= base;
  vec3 irr = env(N, 1.) * 1.05 + floorCol(vec3(P.x + N.x * .4, 0., P.z + N.z * .4)) * .34 * max(0., .5 - .5 * N.y) * base;
  vec3 col = dif * (nl * sh * vec3(1.95, 1.62, 1.24) + irr * ao) + F * min(D_(nh, a) * G_(nv, nl, a) * nl * sh, 14.) * vec3(5.2, 4.3, 3.1);
  vec2 e = ab(rough, nv); vec3 R = reflect(-V, N); col += mirror(P, R, rough) * (F0 * e.x + e.y) * mix(ao, 1., .25) + sheen * pow(max(1. - nv, 0.), 3.) * irr;
  if (coat > 0.) { float cv = max(dot(Nc, V), .02), f = .04 + .50 * pow(max(1. - cv, 0.), 5.); f *= coat; float ch = max(dot(Nc, H), 0.); col = col * (1. - f) + mirror(P, reflect(-V, Nc), .03) * .72 * f * mix(ao, 1., .5) + vec3(5.2, 4.3, 3.1) * min(D_(ch, .02) * .25 * coat * .05 * max(dot(Nc, SUN), 0.) * sh, 8.); }
  return col; }
`;
