// Everything the dice share. A die is a unit cube around its own middle; its sides never change place:
// +x 1, -x 6, +y 2, -y 5, +z 3, -z 4 (the same order as SIDE and AX in src/ui/dice.js, so the baked throws fit).
import { NOISE, SKY, LIGHT, SOLID } from './glsl.js';
import { drawAtlas } from './ornament.js';
export const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], SIDE = [1, 6, 2, 5, 3, 4];
export const UP = AX.map((_, i) => AX[(i + 2) % 6]), RT = AX.map((n, i) => { const u = UP[i]; return [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]]; });
const Q = .232; export const PIPS = { 1: [[0, 0]], 2: [[-Q, Q], [Q, -Q]], 3: [[-Q, Q], [0, 0], [Q, -Q]], 4: [[-Q, Q], [Q, Q], [-Q, -Q], [Q, -Q]], 5: [[-Q, Q], [Q, Q], [0, 0], [-Q, -Q], [Q, -Q]], 6: [[-Q, Q], [Q, Q], [-Q, 0], [Q, 0], [-Q, -Q], [Q, -Q]] };
const SUN = { x: -.4954, y: .7926, z: .3555 }, FLAT = SKY.replace(/vec3 sky[\s\S]*?return y < 0[^}]*}/, ''), GUT = .97, v3 = a => `vec3(${a.map(x => x.toFixed(1)).join(',')})`;
const CHART = R => /* glsl */`const float FL = ${(.5 - R).toFixed(5)}, RD = ${R.toFixed(5)}, LL = ${(.5 - R + R * Math.PI / 4).toFixed(5)}; const vec3 AN[6] = vec3[6](${AX.map(v3)}), AU[6] = vec3[6](${UP.map(v3)}), AR[6] = vec3[6](${RT.map(v3)});
void chart(int f, vec2 q, out vec3 p, out vec3 n){ vec2 a = clamp(q, -FL, FL), t = tan(clamp((q - a) / RD, -1.2, 1.2)); n = normalize(AR[f] * t.x + AU[f] * t.y + AN[f]); p = AR[f] * a.x + AU[f] * a.y + AN[f] * FL + RD * n; }`;
const kits = new WeakMap();
export const kitOf = T => { if (!kits.has(T)) kits.set(T, build(T)); return kits.get(T); };

function build(T) {
  const VS = `out vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }`, quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.Camera(); quad.frustumCulled = false; qs.add(quad);
  const screen = (frag, uniforms = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: `precision highp float; precision highp int; in vec2 vU; out vec4 o_;\n${frag}`, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending });
  const compiled = (renderer, m, target) => { quad.material = m; renderer.setRenderTarget(target); const ok = renderer.compileAsync(qs, qc); renderer.setRenderTarget(null); return ok; };      // compiled beside the page, so nothing stands still meanwhile
  const blit = (renderer, m, target) => { const old = renderer.getRenderTarget(), sc = renderer.getScissorTest(); renderer.setScissorTest(false); quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); renderer.setRenderTarget(old); renderer.setScissorTest(sc); };
  async function pass(renderer, target, frag, uniforms) { const m = screen(frag, uniforms); await compiled(renderer, m, target); blit(renderer, m, target); m.dispose(); }
  const rt = (w, h, half, mip, wrap = T.ClampToEdgeWrapping) => new T.WebGLRenderTarget(w, h, { type: half ? T.HalfFloatType : T.UnsignedByteType, format: T.RGBAFormat, magFilter: T.LinearFilter, minFilter: mip ? T.LinearMipmapLinearFilter : T.LinearFilter, generateMipmaps: !!mip, depthBuffer: false, wrapS: wrap, wrapT: wrap, anisotropy: mip && !half ? 8 : 1 });
  const U = { tEnv: { value: null }, tEnvR: { value: null }, tFloor: { value: null }, tPic: { value: null }, uMode: { value: 0 }, uVP: { value: new T.Matrix4() }, uInvA: { value: new T.Matrix4() }, uInvB: { value: new T.Matrix4() }, uPicR: { value: new T.Vector4(0, 0, 1, 1) }, uShA: { value: new T.Vector3() }, uGlowA: { value: new T.Vector3() }, uTime: { value: 0 }, tPool: { value: null }, uPool: { value: new T.Vector4() }, uHalf: { value: .36 }, uRad: { value: .14 }, uDice: { value: 2 } };
  let ready = false;
  // sky, its blurred copies for rough surfaces, and the table; once per renderer
  async function world(renderer) {
    if (ready) return;
    const DIR = `vec3 dirOf(vec2 u){ float a = (u.x - .5) * 6.2831853, e = (u.y - .5) * 3.14159265; return vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); }\n`;
    const e0 = rt(1024, 512, true, true); e0.texture.wrapS = T.RepeatWrapping; await pass(renderer, e0, NOISE + SKY + DIR + `void main(){ o_ = vec4(sky(dirOf(vU)), 1.); }`); U.tEnv.value = e0.texture;
    const e1 = rt(192, 480, true, false); e1.texture.wrapS = T.RepeatWrapping;
    await pass(renderer, e1, SKY.replace(/vec3 sky[\s\S]*?return y < 0[^}]*}/, '') + DIR + `uniform sampler2D t; vec2 eq(vec3 d){ return vec2(atan(d.z, d.x) * .15915494 + .5, asin(clamp(d.y, -1., 1.)) * .31830989 + .5); }
      float vdc(uint b){ b = (b << 16) | (b >> 16); b = ((b & 0x55555555u) << 1) | ((b & 0xAAAAAAAAu) >> 1); b = ((b & 0x33333333u) << 2) | ((b & 0xCCCCCCCCu) >> 2); b = ((b & 0x0F0F0F0Fu) << 4) | ((b & 0xF0F0F0F0u) >> 4); b = ((b & 0x00FF00FFu) << 8) | ((b & 0xFF00FF00u) >> 8); return float(b) * 2.3283064365386963e-10; }
      void main(){ float y = vU.y * 5., l = floor(y), r = (l + 1.) / 5., a = r * r; vec3 n = dirOf(vec2(vU.x, fract(y))), u = normalize(cross(abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), n)), v = cross(n, u), s = vec3(0.); float w = 0.;
        for (uint i = 0u; i < 160u; i++) { vec2 x = vec2((float(i) + .5) / 160., vdc(i)); float c = sqrt((1. - x.x) / (1. + (a * a - 1.) * x.x)), k = sqrt(1. - c * c), p = 6.2831853 * x.y; vec3 h = u * cos(p) * k + v * sin(p) * k + n * c, d = 2. * dot(n, h) * h - n; float nl = dot(n, d); if (nl > 0.) { s += (textureLod(t, eq(d), 2. + r * 3.).rgb + lamps(d, .12) * (l > 3.5 ? .55 : 0.)) * nl; w += nl; } } o_ = vec4(s / w, 1.); }`, { t: { value: e0.texture } }); U.tEnvR.value = e1.texture;
    ready = true;      // the wooden table of the review page (design/round22) is left out: in the game the dice stand on the island
  }
  // ---- shape: six charts bent over the rounded edges, with the pips cut out as real bowls or raised as real domes
  // Coarser than the picked models (at most 4 arc steps, half the steps along an edge): on a phone a die is 130 pixels wide, and triangles smaller than a pixel make the chip paint every pixel several times.
  // o: r edge radius, seg arc steps, along steps along an edge, pip {r, h(rho), rings, n}, warp(p, n) moves points in and out
  function shape(o) {
    const r = o.r, F = .5 - r, L = F + r * Math.PI / 4, k = Math.min(4, o.seg ?? 4), m = Math.ceil((o.along ?? 1) / 2), P = [], N = [], UVs = [], TG = [], PT = [], I = [], base = [], p2 = o.pip;
    const at = (f, s, t) => { const c = (x) => Math.max(-F, Math.min(F, x)), a = c(s), b = c(t), x = Math.tan((s - a) / r), y = Math.tan((t - b) / r), l = Math.hypot(x, y, 1), n = [0, 1, 2].map(j => (RT[f][j] * x + UP[f][j] * y + AX[f][j]) / l); return [[0, 1, 2].map(j => RT[f][j] * a + UP[f][j] * b + AX[f][j] * F + r * n[j]), n]; };
    const put = (f, s, t, h = 0, nn = null, part = 0, rho = 0) => { let [p, n] = at(f, s, t); if (o.warp && !part) { const d = o.warp(p, n); p = p.map((x, j) => x + n[j] * d); } P.push(p[0] + AX[f][0] * h, p[1] + AX[f][1] * h, p[2] + AX[f][2] * h); const q = nn || n; N.push(...q); const cx = f % 3, cy = f / 3 | 0; UVs.push((cx + .5 + s / L * .5 * GUT) / 3, (cy + .5 + t / L * .5 * GUT) / 2); TG.push(...RT[f]); PT.push(part, rho, f); return P.length / 3 - 1; };
    for (let f = 0; f < 6; f++) {
      const arc = Array.from({ length: k + 1 }, (_, i) => F + r * Math.PI / 4 * i / k), mid = Array.from({ length: m + 1 }, (_, i) => -F + 2 * F * i / m), line = [...arc.slice(1).reverse().map(x => -x), ...mid, ...arc.slice(1)], n = line.length, id = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const inner = i > k && i < n - 1 - k && j > k && j < n - 1 - k; id.push(inner ? -1 : put(f, line[i], line[j])); }
      const g = (i, j) => id[j * n + i];
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (i >= k && i < n - 1 - k && j >= k && j < n - 1 - k) continue; const a = g(i, j), b = g(i + 1, j), c = g(i + 1, j + 1), d = g(i, j + 1); I.push(a, b, c, a, c, d); }
      const rim = [], K = n - 1 - k, add = (i, j) => rim.push({ i: g(i, j), v: new T.Vector2(line[i], line[j]) }); for (let i = k; i < K; i++) add(i, k); for (let j = k; j < K; j++) add(K, j); for (let i = K; i > k; i--) add(i, K); for (let j = K; j > k; j--) add(k, j);
      const holes = [], hid = [], C = p2 ? PIPS[SIDE[f]] : [], seg = p2?.n ?? 36;
      for (const [x, y] of C) { const h = [], ids = []; for (let a = 0; a < seg; a++) { const t = -a / seg * Math.PI * 2, s = x + Math.cos(t) * p2.r, u = y + Math.sin(t) * p2.r; h.push(new T.Vector2(s, u)); ids.push(put(f, s, u)); } holes.push(h); hid.push(ids); }
      const all = [...rim.map(x => x.i), ...hid.flat()]; for (const t of T.ShapeUtils.triangulateShape(rim.map(x => x.v), holes)) I.push(all[t[0]], all[t[1]], all[t[2]]);
      if (p2) for (const [x, y] of C) { // rings from the rim to the middle; a ring named twice gives a crisp edge
        const R = p2.rings, rows = R.map((q, z) => { const e = 1e-3, up = R[z + 1] === q, lo = Math.max(0, q - e), hi = Math.min(1, q + e), dn = R[z - 1] === q, sl = up ? (p2.h(hi) - p2.h(q + 1e-9)) / Math.max(1e-9, hi - q) : dn ? (p2.h(q - 1e-9) - p2.h(lo)) / (q - lo) : (p2.h(hi) - p2.h(lo)) / (hi - lo), g = sl / p2.r, l = Math.hypot(g, 1), row = [];
          for (let a = 0; a < seg; a++) { const t = a / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), nx = -g * c / l, ny = -g * s / l, nz = 1 / l; row.push(put(f, x + c * q * p2.r, y + s * q * p2.r, p2.h(q - (dn ? 1e-9 : -1e-9)), [0, 1, 2].map(j => RT[f][j] * nx + UP[f][j] * ny + AX[f][j] * nz), 1, q)); } return row; });
        for (let z = 0; z < rows.length - 1; z++) { if (R[z] === R[z + 1] && p2.h(R[z]) === p2.h(R[z] - 1e-9)) continue; for (let a = 0; a < seg; a++) { const b = (a + 1) % seg, A = rows[z], B = rows[z + 1]; I.push(A[a], A[b], B[a], A[b], B[b], B[a]); } }
      }
    }
    if (o.stamps) for (let f = 0; f < 6; f++) o.stamps(SIDE[f], (a, b, c, rho = 1, part = 1) => { // a, b, c = [s, t, height]
      const w = [a, b, c].map(([s, t, h]) => [0, 1, 2].map(j => RT[f][j] * s + UP[f][j] * t + AX[f][j] * (.5 + h))), e = [0, 1, 2].map(j => w[1][j] - w[0][j]), g = [0, 1, 2].map(j => w[2][j] - w[0][j]); let n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; const l = Math.hypot(...n) || 1, flip = n[0] * AX[f][0] + n[1] * AX[f][1] + n[2] * AX[f][2] < 0; n = n.map(x => flip ? -x / l : x / l);
      const ids = [a, b, c].map(([s, t], i) => { P.push(...w[i]); N.push(...n); UVs.push((f % 3 + .5 + s / L * .5 * GUT) / 3, ((f / 3 | 0) + .5 + t / L * .5 * GUT) / 2); TG.push(...RT[f]); PT.push(part, Array.isArray(rho) ? rho[i] : rho, f); return P.length / 3 - 1; }); I.push(ids[0], ...(flip ? [ids[2], ids[1]] : [ids[1], ids[2]])); });
    if (o.warp) { // new normals after moving points, joined across the charts by position
      const map = new Map(), key = i => P.slice(i * 3, i * 3 + 3).map(x => Math.round(x * 2e4)).join(), acc = new Map(); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], e = [0, 1, 2].map(j => P[b * 3 + j] - P[a * 3 + j]), g = [0, 1, 2].map(j => P[c * 3 + j] - P[a * 3 + j]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; for (const v of [a, b, c]) if (!PT[v * 3]) { const q = key(v), s = acc.get(q) || [0, 0, 0]; acc.set(q, s.map((x, j) => x + n[j])); } }
      for (let i = 0; i < P.length / 3; i++) if (!PT[i * 3] && Math.max(...N.slice(i * 3, i * 3 + 3).map(Math.abs)) < .9999) { const s = acc.get(key(i)); if (!s) continue; const l = Math.hypot(...s) || 1; for (let j = 0; j < 3; j++) N[i * 3 + j] = s[j] / l; }
    }
    return pack(P, N, UVs, TG, PT, I);
  }
  // the same die for the flight, with far fewer triangles: there a pip is 15 pixels wide, and the 280 triangles it is made of would have every pixel painted several times (point 132)
  const coarse = o => ({ ...o, seg: 2, along: o.along && o.along / 2, pip: o.pip && { ...o.pip, n: 12, rings: o.pip.few } });
  function pack(P, N, UVs, TG, PT, I) { const g = new T.BufferGeometry(), a = (n, d, s) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(d), s)); a('position', P, 3); a('normal', N, 3); a('uv', UVs, 2); a('aT', TG, 3); a('aP', PT, 3); g.setIndex(I); return g; }
  // ---- textures: ornament drawn on a canvas -> blurred copy -> colour and relief computed on the graphics chip
  // surf (GLSL): void surf(F f, inout S s). f: q place on the side, p/n place and direction in the die, side, v pip count, m ornament (r,g,b), b blurred, d pip distance; s: c colour, h height, r roughness, k metal, g glow
  const sets = new Map();
  async function bake(renderer, id, o, step) {      // step(): the screen has its turn; it throws when this look is not wanted any more
    const C = o.size ?? 512, W = C * 3, H = C * 2, made = [], keep = x => { made.push(x); return x; }; let done = null;
    try {
    const cv = await drawAtlas(o.draw, C, .5 - o.r + o.r * Math.PI / 4, GUT, .5 - o.r, step), mt = keep(new T.CanvasTexture(cv)); mt.generateMipmaps = true; mt.minFilter = T.LinearMipmapLinearFilter; mt.flipY = true; mt.colorSpace = T.NoColorSpace;
    const b1 = keep(rt(W / 2, H / 2, true)), b2 = keep(rt(W / 2, H / 2, true)), blur = `uniform sampler2D t; uniform vec2 e; void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = -12; i <= 12; i++) { float x = float(i) / 5., g = exp(-x * x * .7); s += g * texture(t, vU + e * float(i)); w += g; } o_ = s / w; }`, bl = (o.blur ?? .012) / 12 * C / (2 * (.5 - o.r + o.r * Math.PI / 4)) * GUT * 2.2;
    await pass(renderer, b1, blur, { t: { value: mt }, e: { value: new T.Vector2(bl / W, 0) } }); await pass(renderer, b2, blur, { t: { value: b1.texture }, e: { value: new T.Vector2(0, bl / H) } }); await step();
    const head = NOISE + CHART(o.r) + `uniform sampler2D tM, tB; struct F { vec2 q; vec3 p, n; int side, v; vec4 m, b; float d; vec2 dq; float e; }; struct S { vec3 c; float h, r, k, g; };
      const int CNT[6] = int[6](1, 6, 2, 5, 3, 4); const vec2 PP[21] = vec2[21](${[1, 2, 3, 4, 5, 6].flatMap(n => PIPS[n]).map(p => `vec2(${p.map(x => x.toFixed(4)).join(',')})`)}); const int P0[7] = int[7](0, 0, 1, 3, 6, 10, 15);
      ${o.surf}
      void eval(vec2 u, out F f, out S s){ vec2 c = u * vec2(3., 2.), ce = floor(c); f.side = int(ce.x) + 3 * int(ce.y); f.v = CNT[f.side]; f.q = (fract(c) - .5) * 2. * LL / ${GUT}; chart(f.side, f.q, f.p, f.n); f.m = texture(tM, u); f.b = texture(tB, u); f.d = 9.; f.dq = vec2(0.); for (int i = 0; i < f.v; i++) { vec2 w = f.q - PP[P0[f.v] + i]; float l = length(w); if (l < f.d) { f.d = l; f.dq = w; } } f.e = LL - max(abs(f.q.x), abs(f.q.y)); s = S(vec3(.5), 0., .5, 0., 0.); surf(f, s); }\n`, u = { tM: { value: mt }, tB: { value: b2.texture } };
    const col = keep(rt(W, H, false, true)), nor = keep(rt(W, H, false, true)), hgt = keep(rt(W, H, true, false));
    await pass(renderer, col, head + `void main(){ F f; S s; eval(vU, f, s); o_ = vec4(sqrt(clamp(s.c, 0., 1.)), s.g); }`, u); await step(); await pass(renderer, hgt, head + `void main(){ F f; S s; eval(vU, f, s); o_ = vec4(s.h, s.r, s.k, f.m.r); }`, u); await step();
    await pass(renderer, nor, `uniform sampler2D t; void main(){ ivec2 i = ivec2(gl_FragCoord.xy), z = ivec2(${W - 1}, ${H - 1}); \n#define G(a, b) texelFetch(t, clamp(i + ivec2(a, b), ivec2(0), z), 0).x
      vec4 c = texelFetch(t, i, 0); vec2 g = vec2(G(1, 0) - G(-1, 0) + .5 * (G(1, 1) - G(-1, 1) + G(1, -1) - G(-1, -1)), G(0, 1) - G(0, -1) + .5 * (G(1, 1) - G(1, -1) + G(-1, 1) - G(-1, -1))) / 4. * ${(C * GUT / (2 * (.5 - o.r + o.r * Math.PI / 4))).toFixed(3)}; vec2 n = -g / sqrt(1. + dot(g, g)); o_ = vec4(.5 + .5 * sign(n) * sqrt(abs(n)), c.y, c.z); }`, { t: { value: hgt.texture } });
    return done = { col, nor, size: [W, H] };
    } finally { for (const x of made) if (x !== done?.col && x !== done?.nor) x.dispose(); }
  }
  const VERT = `in vec3 aT, aP; out vec3 vP, vN, vL, vT; out vec2 vV; flat out vec3 vA; out float vRho; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vL = position; vN = mat3(modelMatrix) * normal; vT = mat3(modelMatrix) * aT; vV = uv; vA = aP; vRho = aP.y; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const HEAD = `precision highp float; precision highp int; in vec3 vP, vN, vL, vT; in vec2 vV; flat in vec3 vA; in float vRho; out vec4 o_; uniform sampler2D tC, tN;\n`;
  // a die made of one solid body; look (GLSL) may change what the textures say: void look(inout V v)
  const solid = (o, tx) => new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, tC: tx.c, tN: tx.n, uInv: { value: new T.Matrix4() }, uOther: { value: new T.Matrix4() } }, vertexShader: VERT, side: o.side ?? T.FrontSide, fragmentShader: HEAD + (o.noise ? NOISE : '') + SKY.replace(/vec3 sky[\s\S]*?return y < 0[^}]*}/, '') + LIGHT + SOLID + `struct V { vec3 c, N, Ng, E, glow; float r, k, ao, coat, a; vec3 sheen; bool pip; float rho; int part; };
    ${o.look ?? 'void look(inout V v){}'}
    void main(){ vec3 Ng = normalize(vN), E = normalize(cameraPosition - vP); vec4 c = texture(tC, vV), n = texture(tN, vV); vec2 x = n.xy * 2. - 1.; x = sign(x) * x * x; vec3 t = normalize(vT - Ng * dot(vT, Ng)), b = cross(Ng, t);
      V v; v.c = c.rgb * c.rgb; v.Ng = Ng; v.N = normalize(t * x.x + b * x.y + Ng * sqrt(max(0., 1. - dot(x, x)))); v.E = E; v.r = n.z; v.k = n.w; v.ao = 1.; v.coat = ${(o.coat ?? 0).toFixed(3)}; v.glow = vec3(0.); v.sheen = vec3(${(o.sheen ?? 0).toFixed(3)}); v.pip = vA.x > .5; v.rho = vRho; v.part = int(vA.x + .5); v.a = c.a; { vec3 dx = dFdx(v.N), dy = dFdy(v.N); gVar = min(.5 * (dot(dx, dx) + dot(dy, dy)), .22); } look(v);
      o_ = vec4(finish(lit(vP, v.N, v.Ng, E, v.c, v.r, v.k, v.ao, v.coat, v.sheen) + v.glow), 1.); }` });
  // ---- glass: every pixel follows the bent ray inside the die, off its walls and onto whatever is enclosed
  // o.inside (GLSL): bool inside(vec3 p, vec3 d, float t, inout vec3 col, inout vec3 thr) for enclosed things; returns true when the ray ends there
  const glass = (o, tx) => new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, tC: tx?.c ?? { value: null }, tN: tx?.n ?? { value: null }, uInv: { value: new T.Matrix4() }, uOther: { value: new T.Matrix4() }, uM: { value: new T.Matrix4() }, uDeep: { value: o.bounces ?? 5 } }, vertexShader: VERT, fragmentShader: HEAD + NOISE + SKY.replace(/vec3 sky[\s\S]*?return y < 0[^}]*}/, '') + LIGHT + SOLID + `uniform mat4 uM; uniform int uDeep; const float IOR = ${(o.ior ?? 1.5).toFixed(3)}; const vec3 ABS = vec3(${(o.absorb ?? [0, 0, 0]).map(x => x.toFixed(3))}); const vec3 BUD = vec3(${(o.body ?? [.5, .5, .5]).map(x => x.toFixed(3))}); const float FROST = ${(o.frost ?? 0).toFixed(3)};
    float fres(float c){ float f = ${((((o.ior ?? 1.5) - 1) / ((o.ior ?? 1.5) + 1)) ** 2).toFixed(4)}; return f + (1. - f) * pow(1. - clamp(c, 0., 1.), 5.); }
    ${o.hull ?? `vec3 wallN(vec3 p){ vec3 q = abs(p) - uHalf; return normalize(sign(p) * max(q, 1e-5)); }
    float wall(vec3 p, vec3 d, out vec3 n){ vec3 m = 1. / d, a = -m * p + abs(m) * .5; float t = min(a.x, min(a.y, a.z)); for (int i = 0; i < 4; i++) { vec3 q = p + d * t; n = wallN(q); t -= sdRB(q, uHalf, uRad) / max(dot(n, d), .2); } n = wallN(p + d * t); return max(t, 0.); }`}
    // light that comes to the die from outside, for a ray leaving it at p (die space)
    vec3 outside(vec3 p, vec3 d){ vec3 P = (uM * vec4(p, 1.)).xyz, D = normalize(mat3(uM) * d); vec3 c = env(D, FROST) + lamps(D, FROST * .5) * .85;
      if (D.y < -.004) { float t = max(P.y, 0.) / -D.y; vec3 g = P + D * t; float l = length(g.xz - P.xz); if (l < 9.) c = mix(floorCol(vec3(g.x, 0., g.z)) * poolLight(g.xz), c, smoothstep(5., 9., l)); }
      if (uDice > 1.5) { vec3 q = (uOther * vec4(P, 1.)).xyz, e = mat3(uOther) * D; float b = -dot(q, e), l = length(q + e * b); if (b > 0.) c = mix(c, BUD * (.35 + .5 * max(D.y + .5, 0.)), smoothstep(.62, .5, l) * .85); } return c; }
    vec3 GOLD(vec3 p, vec3 n, vec3 d, vec3 f0, float r){ vec3 R = mat3(uM) * reflect(d, n), N = mat3(uM) * n; float up = R.y; vec3 e = env(R, r) + lamps(R, r) * .5; if (up < 0.) e = mix(e, vec3(.30, .26, .21), smoothstep(0., -.2, up)); return f0 * (e * .8 + max(dot(N, SUN), 0.) * .5 + .10); }
    ${CHART(o.r ?? .14)}
    const int CNT[6] = int[6](1, 6, 2, 5, 3, 4); const vec2 PP[21] = vec2[21](${[1, 2, 3, 4, 5, 6].flatMap(n => PIPS[n]).map(p => `vec2(${p.map(x => x.toFixed(4)).join(',')})`)}); const int P0[7] = int[7](0, 0, 1, 3, 6, 10, 15);
    // the pips as they look from within: small cups of metal set into the walls
    bool cups(vec3 p, vec3 d, float t, inout float best, out vec3 n){ bool hit = false; ${o.cup ? `const float A = ${o.cup[0].toFixed(4)}, B = ${o.cup[1].toFixed(4)}; for (int f = 0; f < 6; f++) { float h = dot(AN[f], p), v = dot(AN[f], d); if (max(h, h + v * t) < .5 - B) continue; int c = CNT[f]; for (int i = 0; i < c; i++) { vec2 w = PP[P0[c] + i]; vec3 o = p - (AN[f] * .5 + AR[f] * w.x + AU[f] * w.y); vec3 a = vec3(dot(o, AR[f]), dot(o, AU[f]), dot(o, AN[f])) / vec3(A, A, B), e = vec3(dot(d, AR[f]), dot(d, AU[f]), v) / vec3(A, A, B); float k = dot(e, e), b = dot(a, e), q = b * b - k * (dot(a, a) - 1.); if (q < 0.) continue; float s = (-b - sqrt(q)) / k; if (s > 1e-4 && s < best) { best = s; vec3 m = (a + e * s) / vec3(A, A, B); n = normalize(AR[f] * m.x + AU[f] * m.y + AN[f] * m.z); hit = true; } } }` : ''} return hit; }
    // the far pips are only hinted at, so that the near ones can be read; ends the ray never, dims it a little
    void ghost(vec3 p, vec3 d, float t, inout vec3 col, inout vec3 thr, vec3 tint, float k){ float b = t; vec3 n; if (cups(p, d, t, b, n)) { float e = smoothstep(.0, .5, abs(dot(n, d))); vec3 N = mat3(uM) * n; col += thr * exp(-ABS * b) * tint * k * e * (env(N, .8) + .25); thr *= 1. - k * e; } }
    ${o.inside ?? 'bool inside(vec3 p, vec3 d, float t, inout vec3 col, inout vec3 thr){ return false; }'}
    ${o.skin ?? 'void skin(inout vec3 n, vec3 p){}'}
    vec3 trace(vec3 p, vec3 rd, vec3 n){ vec3 g = n; skin(g, p); if (dot(g, rd) > -.02) g = n; float f = fres(-dot(rd, g)); vec3 P = (uM * vec4(p, 1.)).xyz, col = f * mirror(P, mat3(uM) * reflect(rd, g), FROST * .7), thr = vec3(1. - f), d = refract(rd, g, 1. / IOR); p -= n * 2e-3;
      for (int i = 0; i < uDeep; i++) { vec3 m; float t = wall(p, d, m); if (inside(p, d, t, col, thr)) return col; thr *= exp(-ABS * t); vec3 q = p + d * t, h = m; skin(h, q); vec3 x = refract(d, -h, IOR);
        if (dot(x, x) > .01) { float r = fres(dot(x, h)); ${o.prism ? `vec3 a = refract(d, -h, IOR * ${(1 - o.prism).toFixed(4)}), b = refract(d, -h, IOR * ${(1 + o.prism).toFixed(4)}); if (dot(a, a) < .01) a = x; if (dot(b, b) < .01) b = x; col += thr * (1. - r) * vec3(outside(q, a).r, outside(q, x).g, outside(q, b).b);` : 'col += thr * (1. - r) * outside(q, x);'} thr *= r; if (max(thr.r, max(thr.g, thr.b)) < .04) return col; }
        d = reflect(d, -h); p = q - m * 2e-3; }
      return col + thr * BUD * .6; }
    struct V { vec3 c, N, Ng, E, glow; float r, k, ao, coat, a; vec3 sheen; bool pip; float rho; int part; };
    ${o.look ?? 'void look(inout V v){}'}
    void main(){ vec3 Ng = normalize(vN), E = normalize(cameraPosition - vP); { vec3 dx = dFdx(Ng), dy = dFdy(Ng); gVar = min(.5 * (dot(dx, dx) + dot(dy, dy)), .22); }
      if (vA.x > .5) { V v; v.c = vec3(1., .70, .27); v.N = v.Ng = Ng; v.E = E; v.r = .2; v.k = 1.; v.ao = 1.; v.coat = v.a = 0.; v.sheen = v.glow = vec3(0.); v.pip = true; v.rho = vRho; v.part = int(vA.x + .5); look(v); o_ = vec4(finish(lit(vP, v.N, v.Ng, E, v.c, v.r, v.k, v.ao, v.coat, v.sheen) + v.glow), 1.); return; }
      vec3 rd = mat3(uInv) * -E, n = normalize(mat3(uInv) * Ng); vec3 c = trace(vL, rd, n); vec3 H = normalize(E + SUN); vec3 sn = n; skin(sn, vL); float nh = max(dot(normalize(mat3(uM) * sn), H), 0.); float sh = uDice > 1.5 ? shade1(vP, uOther) : 1.;
      c += vec3(5.2, 4.3, 3.1) * min(D_(nh, ${(.035 + (o.frost ?? 0) * .5).toFixed(3)}) * .012 * sh, 6.); ${o.after ?? ''} o_ = vec4(finish(c), 1.); }` });
  // ---- the floor: carries shadow, light through glass and glow
  const ground = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U }, vertexShader: `out vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 vP; out vec4 o_;\n` + SKY.replace(/vec3 sky[\s\S]*?return y < 0[^}]*}/, '') + LIGHT + `void main(){ vec3 c = texture(tFloor, vP.xz * .125 + .5).rgb, L = floorLight(vP, 1.); c = uMode == 1 ? floorCol(vP) : c * c; if (uMode == 1) { L = min(L, vec3(1.35)); o_ = vec4(srgbPic(c * L), 1.); return; } float v = length(vP.xz * vec2(.30, .36) - vec2(-.12, .1)); L *= mix(1.12, .30, smoothstep(.1, 1.7, v)); o_ = vec4(finish(c * L), 1.); }`.replace('srgbPic(c * L)', 'sqrt(clamp(c * L, 0., 1.))') })); ground.frustumCulled = false;
  // one die: geometry + material, ready to be put in a scene; userData tells how it was made
  function die(id, o) {
    const tx = { c: { value: null }, n: { value: null } }; let geo = sets.get(id + '#g'); if (!geo) sets.set(id + '#g', geo = [o, coarse(o)].map(o => (o.geometry ?? shape)(o, { shape, pack, T, at: null }))); if (!sets.has(id + '#t')) sets.set(id + '#t', tx); const t = sets.get(id + '#t');
    const mesh = new T.Mesh(geo[0], o.glass ? glass(o, t) : solid(o, t)), all = [mesh]; mesh.name = id; for (const e of o.extra?.(api, t) ?? []) { mesh.add(e); all.push(e); }
    const u = mesh.userData = { id, glass: !!o.glass, quick(on) { const w = mesh.material.uniforms; mesh.geometry = geo[+on]; if (w.uDeep) w.uDeep.value = on ? 3 : o.bounces ?? 5; }, r: o.r, shadow: o.shadow ?? [0, 0, 0], light: o.light ?? [0, 0, 0], other: null, triangles: all.reduce((n, m) => n + m.geometry.index.count / 3, 0), texture: o.surf ? [(o.size ?? 512) * 3, (o.size ?? 512) * 2] : null, dispose() { geo.forEach(g => g.dispose()); const b = sets.get(id + '#b'); if (b) { b.col.dispose(); b.nor.dispose(); sets.delete(id + '#b'); t.c.value = t.n.value = null; } },
      async prepare(renderer, step = async () => {}) { await world(renderer); if (o.glass) { await step(); await dig(renderer); } if (o.surf && !sets.has(id + '#b')) { const b = await bake(renderer, id, o, step); sets.set(id + '#b', b); t.c.value = b.col.texture; t.n.value = b.nor.texture; } } };
    for (const m of all) m.onBeforeRender = () => { const w = m.material.uniforms; if (w.uInv) w.uInv.value.copy(mesh.matrixWorld).invert(); if (w.uM) w.uM.value.copy(mesh.matrixWorld); if (w.uOther && u.other) w.uOther.value.copy(u.other.matrixWorld).invert(); m.material.uniformsNeedUpdate = true; };
    return mesh;
  }
  // tell the shared light where the dice stand, right before drawing them
  function scene(camera, dice, pic) { camera.updateMatrixWorld(); dice.forEach(d => d.updateMatrixWorld()); const u = dice[0].userData; U.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); U.uInvA.value.copy(dice[0].matrixWorld).invert(); if (dice[1]) U.uInvB.value.copy(dice[1].matrixWorld).invert(); U.uDice.value = dice.length; U.uRad.value = u.r; U.uHalf.value = .5 - u.r; U.uShA.value.set(...u.shadow); U.uGlowA.value.set(...u.light); U.uPool.value.set(...[0, 1].flatMap(i => under(dice[i] ?? dice[0]))); U.uMode.value = pic ? 1 : 0; if (pic) { U.tPic.value = pic.texture; U.uPicR.value.set(...pic.rect); } }
  // The light on the floor around the two dice, for the rays inside glass: drawn small right before every picture (src/dice3d/glsl.js, poolLight), or each of these rays would look for the shadows of both dice by itself
  const SPOT = 128, under = d => { const p = d.position, k = p.y / SUN.y * (p.y < 1.5 ? .5 : 1); return [p.x - SUN.x * k, p.z - SUN.z * k]; }; let lake = null;
  async function dig(renderer) { if (lake) return; const target = rt(SPOT * 2, SPOT), m = screen(FLAT + LIGHT + `void main(){ bool b = vU.x > .5; vec2 u = vec2(b ? vU.x * 2. - 1. : vU.x * 2., vU.y), g = (u - .5) * POOL + (b ? uPool.zw : uPool.xy); vec3 q = veil(vec3(g.x, 0., g.y), b ? uInvB : uInvA); o_ = vec4(q.xy, q.z * .5, 1.); }`, { ...U, tPool: { value: null } }); await compiled(renderer, m, target); U.tPool.value = target.texture; lake = { target, m }; }
  function pool(renderer, dice) { if (lake && dice[0].userData.glass) blit(renderer, lake.m, lake.target); }
  const api = { T, U, pool, NOISE, LIGHT, SOLID, die, shape, pack, solid, glass, ground, scene, world, pass, rt }; return api;
}
// Two ready pip shapes. rho 1 = rim, 0 = middle.
export const bowl = (r, d, lip = .1) => ({ r, n: 20, rings: [1, 1 - lip * .5, 1 - lip, 1 - lip, .8, .55, .28, .001], few: [1, 1 - lip, 1 - lip, .6, .001], h: q => { const e = 1 - lip, k = d * .16; if (q > e) return -k * (1 - (1 - (1 - q) / lip) ** 2) ** 1 * ((1 - q) / lip); return -k - (d - k) * (1 - (q / e) ** 2) ** .8; } });
export const dome = (r, h, collar = .12) => ({ r, n: 20, rings: [1, 1 - collar, 1 - collar, .86 - collar * .4, .62, .32, .001], few: [1, 1 - collar, 1 - collar, .6, .001], h: q => { const e = 1 - collar; if (q > e) return -.012 * (1 - q) / collar; return -.012 + (h + .012) * Math.sqrt(Math.max(0, 1 - (q / e) ** 2)); } });
