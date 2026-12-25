// Beaches: one painted band (meadow, dry sand, wet sand, shallows, clear sea) laid along the shore like a ribbon. The band is a picture (art: brzeg-*), endless along the shore; which place of it a pixel shows comes from the nearest place of a softened coast line.
// Two passes: ground() lays the solid part under everything else on the flat land; bed() slips the see-through shallows under the finished, bent and firmed picture.
(root => {
  const K = .72, STEP = .07, Q = 64, B = () => root.OstojaBoard;      // the ground is seen at a slant: K of its depth is left
  const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // How each beach lies. band: its picture; t: picture pixels for one field; from: the row that lies on the softened edge of the land; swing: how much its width changes from place to place; water: the row where the water begins; drift: how far it moves in and out (fields); sea: how much the width of the shallows changes, on its own
  // things: [pictures, how many for a field of shore, from row, to row, size, how much the size changes]
  const STYLES = {
    jasna: { band: 'brzeg-jasna', water: 250, t: 830, from: 34, swing: .42, drift: .055, sea: .5 },
  };
  const five = n => [0, 1, 2, 3, 4].map(i => `pl-${n}${i}`), TUFT = [0, 1, 2, 3].map(i => `pl-trawa${i}`), CLUMP = [4, 5, 6, 7].map(i => `pl-trawa${i}`), LOG = [5, 6, 7, 8, 9].map(i => `rzecz${i}`);
  STYLES.jasna.things = [[TUFT, 3.4, 60, 170, 1], [CLUMP, 1.0, 50, 100, .9], [five('kam'), 1.6, 130, 270, .75], [five('glaz'), 1.2, 130, 330, .75], [LOG, .35, 150, 220, .9], [five('sznur'), .8, 190, 260, .8]];
  // The softened coast line of a map, once per map: points on the ground { x, y, nx, ny (outwards), s (length so far), m (1 on a beach, runs out under its neighbours), k (narrower where other land is near) }
  const quays = spec => (spec.ports || []).map(p => { const [a, b] = B().ENDS[p.e].map(i => B().corner(p, i)); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });
  const lines = new WeakMap(); function coast(spec) {
    let done = lines.get(spec.cells); if (done) return done; const { ENDS, corner } = B(), S = root.OstojaMap.STEP, at = new Set(spec.cells.map(c => `${c.q},${c.r}`)), id = p => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`, edges = new Map();
    for (const c of spec.cells) for (const e in ENDS) if (!at.has(`${c.q + S[e][0]},${c.r + S[e][1]}`)) { const a = corner(c, ENDS[e][0]), b = corner(c, ENDS[e][1]); edges.set(id(a), { a, b, to: id(b), sand: c.shore === 'plaza' }); }
    const loops = []; while (edges.size) { let k = ([...edges].find(([, o]) => !o.sand) || [...edges][0])[0]; const loop = []; while (edges.has(k)) { const o = edges.get(k); edges.delete(k); loop.push(o); k = o.to; } loops.push(loop); }      // starts off the beach, so the band's seam is out of sight
    done = loops.map(loop => {
      const raw = []; for (const o of loop) { const n = Math.round(Math.hypot(o.b[0] - o.a[0], (o.b[1] - o.a[1]) / K) / STEP); for (let i = 0; i < n; i++) raw.push({ x: o.a[0] + (o.b[0] - o.a[0]) * i / n, y: (o.a[1] + (o.b[1] - o.a[1]) * i / n) / K, m: o.sand ? 1 : 0 }); }
      const N = raw.length, wrap = i => (i % N + N) % N, soft = (get, r) => raw.map((_, i) => { let s = 0, t = 0; for (let j = -Math.ceil(r * 2.5); j <= r * 2.5; j++) { const w = Math.exp(-j * j / (2 * r * r)); s += w * get(raw[wrap(i + j)]); t += w; } return s / t; });
      const round = get => { const one = soft(get, 3.6), two = soft(p => one[p.i], 3.6); return one.map((v, i) => 2 * v - two[i]); }; raw.forEach((p, i) => { p.i = i; }); const X = round(p => p.x), Y = round(p => p.y), away = raw.map((p, i) => { for (let d = 1; d < 9; d++) if (raw[wrap(i + d)].m !== p.m || raw[wrap(i - d)].m !== p.m) return p.m ? d : 1 - d; return p.m ? 9 : -9; });
      let s = 0; const pts = raw.map((p, i) => { const j = wrap(i + 1), h = wrap(i - 1), dx = X[j] - X[h], dy = Y[j] - Y[h], l = Math.hypot(dx, dy) || 1, o = { x: X[i], y: Y[i], nx: dy / l, ny: -dx / l, s, m: ease(-5, 7, away[i]), k: 1 }; s += Math.hypot(X[j] - X[i], Y[j] - Y[i]); return o; });
      return { pts, length: s, sand: raw.some(p => p.m) };
    });
    const all = done.flatMap((l, n) => l.pts.map(p => ({ p, n })));      // a strait stays open: the band is as narrow as the water in front of it asks for
    done.forEach((l, n) => { if (!l.sand) return; const N = l.pts.length, gap = l.pts.map(p => { let g = 9; if (p.m) for (const { p: q, n: m } of all) { const dx = q.x - p.x, dy = q.y - p.y, f = dx * p.nx + dy * p.ny; if (f < .15 || m === n && Math.min(Math.abs(q.s - p.s), l.length - Math.abs(q.s - p.s)) < 1) continue; const d = Math.hypot(dx, dy); if (f > d * .5) g = Math.min(g, d); } return g; }); l.pts.forEach((p, i) => { let g = 0, t = 0; for (let j = -6; j <= 6; j++) { const w = 7 - Math.abs(j); g += w * Math.min(1, Math.max(.45, gap[(i + j + N) % N] / 1.15)); t += w; } p.k = g / t; }); });
    for (const l of done) for (const p of l.pts) for (const q of quays(spec)) p.k *= .42 + .58 * ease(.45, 1, Math.hypot(q[0] - p.x, q[1] / K - p.y));      // a harbour stands in deep water, or its boat would lie on the sand
    done = done.filter(l => l.sand); lines.set(spec.cells, done); return done;
  }
  // the band as numbers, and in halves for smaller scales; solid: the row above which nothing is see-through
  const seen = new WeakMap(); function* levels(img) {      // in steps: reading a large picture takes a while
    let list = seen.get(img); if (list) return list; list = []; let w = img.width, h = img.height, from = img; for (let i = 0; i < 4; i++) {
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, w, h); yield c;
      const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y += 64) { d.set(g.getImageData(0, y, w, Math.min(64, h - y)).data, y * w * 4); yield c; }
      let solid = 0; for (let a = 3; a < d.length && d[a] > 240; a += 4) solid = a >> 2; list.push({ w, h, k: w / img.width, d, solid: Math.floor(solid / w) }); from = c; w >>= 1; h >>= 1;
    }
    seen.set(img, list); return list;
  }
  const noise = R0 => { const n = (i, j, z) => { let v = Math.imul(i * 374761393 + j * 668265263 + z * 69069 + R0 * 8191, 1274126177); v = Math.imul(v ^ v >>> 15, 2246822519); return ((v ^ v >>> 13) >>> 0) / 2147483648 - 1; }; return (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, u = f * f * (3 - 2 * f), v = k * k * (3 - 2 * k); return (n(i, j, z) * (1 - u) + n(i + 1, j, z) * u) * (1 - v) + (n(i, j + 1, z) * (1 - u) + n(i + 1, j + 1, z) * u) * v; }; };
  // How a beach changes from place to place. along(s), at a length of shore: [width, moved out by, width of the shallows]; bent(x, y, d): how far the ground there is pushed out of its row, d fields from the shore (never so much that a row folds)
  const shape = (st, grain) => { const cut = (v, a) => 1 + a * Math.max(-1, Math.min(1, v)); return {
    along: s => [cut(grain(s * 1.7, 0, 1) * .8 + grain(s * 4.3, 0, 2) * .4, st.swing), st.drift * (grain(s * 1.3, 0, 3) + .5 * grain(s * 5.1, 0, 4)), cut(grain(s * 1.2, 0, 5) + .45 * grain(s * 3.7, 0, 6), st.sea)],
    bent: (x, y) => WARP * (.75 * grain(x * 1.2 + y * .9, y * 1.2 - x * .9, 7) + .5 * grain(x * 1.7 - y * .8, y * 1.7 + x * .8, 9) + .42 * grain(x * 3.6 + y * 1.4, y * 3.6 - x * 1.4, 8)), reach: row => (Math.min(row, st.water) - st.from + Math.max(0, row - st.water) * (1 + st.sea)) / st.t * (1 + st.swing) + 1.5 * st.drift + 1.67 * WARP }; }, WARP = .085, deeper = d => Math.max(0, Math.min(1, d / .3));
  // Paints the band on canvas c. where(i, j) -> the place on the ground of a pixel, in fields. scale: canvas pixels for one field. deep: only the see-through part
  // Worked out at the corners of squares of 16 pixels and drawn out between them. How far a place is from the shore, and how wide the beach is there, comes from all the shore around it, so it never breaks; the place along the shore is a soft mean of the points near it, and between the two sides of a bay one picture melts into the other.
  function* lay(c, { spec, art, scale, where }, deep) {
    const g = c.getContext('2d'), { width: w, height: h } = c, st = STYLES[spec.sand], pic = art[st.band], R0 = (spec.seed ?? 1) % 97, { along, bent, reach: upto } = shape(st, noise(R0)), list = yield* levels(pic), lv = [...list].reverse().find(l => l.k * st.t >= scale * .9) || list[0], T = st.t * lv.k, { d: D, w: PW, h: PH, solid } = lv, F = st.from * lv.k, V = st.water * lv.k, U = R0 * 397 * lv.k, w0 = solid - 30 * lv.k, w1 = solid + 60 * lv.k, last = deep ? PH - 1 : Math.min(PH - 1, w1), reach = upto(last / lv.k), least = deep ? -.001 : -.24;
    const G = 16, C1 = Q / G + 1, gx = new Float64Array(C1 * C1), gy = gx.slice(), gb = gx.slice(), known = new Int32Array(C1 * C1), L = new Float64Array(C1 * C1 * 6), f1 = new Float64Array(4), f2 = f1.slice(), f = f1.slice(), rgb = f1.slice(), two = f1.slice(), feet = new Float64Array(C1 * C1 * 3); let block = 0;
    const all = coast(spec).flatMap((l, n) => l.pts.map((a, i) => { const b = l.pts[(i + 1) % l.pts.length]; return [a.x, a.y, a.nx, a.ny, b.x, b.y, b.nx, b.ny, a.s + n * 1000, a.m, a.k, ...along(a.s + n * 1000)]; }));
    const land = (near, n) => {      // corner n -> distance to the shore (inside: negative), m, k, width, moved out by, width of the shallows
      const x = gx[n], y = gy[n]; let d = 9, bd = 0, v = 99, side = 1; for (const o of near) { const dx0 = x - o[0], dy0 = y - o[1], q = dx0 * dx0 + dy0 * dy0; if (q < v) { v = q; side = dx0 * o[2] + dy0 * o[3] < 0 ? -1 : 1; } const e0 = dy0 * o[2] - dx0 * o[3]; if (e0 < 0) continue; const e1 = (y - o[5]) * o[6] - (x - o[4]) * o[7]; if (e1 >= 0) continue; const t = e0 / (e0 - e1), dx = dx0 - (o[4] - o[0]) * t, dy = dy0 - (o[5] - o[1]) * t, r = Math.sqrt(dx * dx + dy * dy); if (r < d) { d = r; bd = dx * (o[2] + o[6]) + dy * (o[3] + o[7]) < 0 ? -r : r; } }
      if (d * d > v + .01) { d = Math.sqrt(v); bd = d * side; } const s2 = 2 * Math.max(.07, Math.min(.26, .42 * d)) ** 2, sum = [0, 0, 0, 0, 0]; let W = 0; for (const o of near) { const q = ((x - o[0]) ** 2 + (y - o[1]) ** 2 - v) / s2; if (q > 7) continue; const e = Math.exp(-q); W += e; for (let i = 0; i < 5; i++) sum[i] += e * o[9 + i]; }
      n *= 6; L[n] = bd - gb[n / 6] * deeper(bd); for (let i = 0; i < 5; i++) L[n + 1 + i] = sum[i] / W;
    };
    const foot = (near, ref, x, y) => {      // the length of shore that belongs to x, y on the side of ref, and how far that side is
      let v = 99, W = 0, S = 0; for (const o of near) if (Math.abs(o[8] - ref) < .45) v = Math.min(v, (x - o[0]) ** 2 + (y - o[1]) ** 2); const s2 = 2 * Math.max(.07, Math.min(.26, .42 * Math.sqrt(v))) ** 2; for (const o of near) { const far = Math.abs(o[8] - ref); if (far > 1.2) continue; const q = ((x - o[0]) ** 2 + (y - o[1]) ** 2 - v) / s2; if (q > 7) continue; const e = Math.exp(-q) * (far > .8 ? 1 - ease(.8, 1.2, far) : 1); W += e; S += e * o[8]; } return [S / W, Math.sqrt(v)];
    };
    const tell = (u, v, to) => { u = (u * T + U) % PW; const i0 = u | 0, j0 = v | 0, fu = u - i0, fv = v - j0, a = (j0 * PW + i0) * 4, b = (j0 * PW + (i0 + 1) % PW) * 4, c = a + PW * 4, e = b + PW * 4, wa = (1 - fu) * (1 - fv) * D[a + 3], wb = fu * (1 - fv) * D[b + 3], wc = (1 - fu) * fv * D[c + 3], we = fu * fv * D[e + 3], al = to[3] = wa + wb + wc + we; if (al >= 1) for (let i = 0; i < 3; i++) to[i] = (wa * D[a + i] + wb * D[b + i] + wc * D[c + i] + we * D[e + i]) / al; };
    for (let by = 0; by < h; by += Q) for (let bx = 0; bx < w; bx += Q) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let j = 0, n = 0; j < C1; j++) for (let i = 0; i < C1; i++, n++) { const p = where(bx + i * G, by + j * G); gx[n] = p[0]; gy[n] = p[1] / K; x0 = Math.min(x0, gx[n]); x1 = Math.max(x1, gx[n]); y0 = Math.min(y0, gy[n]); y1 = Math.max(y1, gy[n]); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + reach + .3, near = []; let any = false; for (const o of all) { const dx = o[0] - cx, dy = o[1] - cy; if (dx < r && dx > -r && dy < r && dy > -r && dx * dx + dy * dy < r * r) { near.push(o); any ||= o[9] > 0; } } if (!any) continue; block++; for (let n = 0; n < C1 * C1; n++) gb[n] = bent(gx[n], gy[n]);
      const bw = Math.min(Q, w - bx), bh = Math.min(Q, h - by), img = g.createImageData(bw, bh), O = img.data; let used = false;
      for (let cj = 0; cj * G < bh; cj++) for (let ci = 0; ci * G < bw; ci++) {
        const n = cj * C1 + ci, at = [n, n + 1, n + C1, n + C1 + 1], mx = (gx[n] + gx[at[3]]) / 2, my = (gy[n] + gy[at[3]]) / 2; let q1 = 99, r1 = 0, q2 = 99, r2 = 0; for (const o of near) { const q = (o[0] - mx) ** 2 + (o[1] - my) ** 2; if (q < q1) { q1 = q; r1 = o[8]; } } if (q1 > (reach + .1) ** 2) continue;
        for (const z of at) if (known[z] !== block) { known[z] = block; feet[z * 3] = -9; land(near, z); } const [a, b, c, d] = at.map(z => z * 6); if (Math.max(L[a], L[b], L[c], L[d]) < least || Math.max(L[a + 1], L[b + 1], L[c + 1], L[d + 1]) <= .02) continue;
        for (const o of near) if (Math.abs(o[8] - r1) > .8) { const q = (o[0] - mx) ** 2 + (o[1] - my) ** 2; if (q < q2) { q2 = q; r2 = o[8]; } }      // the other side of a bay, if there is one
        const both = q2 < 99 && Math.sqrt(q2) - Math.sqrt(q1) < .3;
        for (let i = 0; i < 4; i++) { const x = gx[at[i]], y = gy[at[i]], z = at[i] * 3; if (Math.abs(feet[z] - r1) > .15) { const p = foot(near, r1, x, y); feet[z] = r1; feet[z + 1] = p[0]; feet[z + 2] = p[1]; } f1[i] = feet[z + 1]; f[i] = 0; if (both) { const o = foot(near, r2, x, y); f2[i] = o[0]; f[i] = ease(0, .08, Math.abs(o[0] - f1[i])) * ease(-.13, .13, feet[z + 2] - o[1]); } }
        for (let y = cj * G; y < Math.min(bh, cj * G + G); y++) for (let x = ci * G; x < Math.min(bw, ci * G + G); x++) {
          const fx = (x + .5) / G - ci, fy = (y + .5) / G - cj, a0 = (1 - fx) * (1 - fy), a1 = fx * (1 - fy), a2 = (1 - fx) * fy, a3 = fx * fy, of = i => L[a + i] * a0 + L[b + i] * a1 + L[c + i] * a2 + L[d + i] * a3, bd = of(0), m = of(1); if (m <= .02 || bd < -.24) continue;
          let v = F + (bd - of(4)) / (of(3) * of(2) * (.35 + .65 * m)) * T; if (v > V) v = V + (v - V) / of(5); if (v >= last || deep && v < w0 - 3) continue; if (v < 0) v = 0; tell(f1[0] * a0 + f1[1] * a1 + f1[2] * a2 + f1[3] * a3, v, rgb);
          const k = f[0] * a0 + f[1] * a1 + f[2] * a2 + f[3] * a3; if (k > .01) { tell(f2[0] * a0 + f2[1] * a1 + f2[2] * a2 + f2[3] * a3, v, two); const al = rgb[3] * (1 - k) + two[3] * k; if (al > 0) for (let i = 0; i < 3; i++) rgb[i] = (rgb[i] * rgb[3] * (1 - k) + two[i] * two[3] * k) / al; rgb[3] = al; }
          const wet = v <= w0 || m >= .95 ? 0 : ease(w0, w1, v), al = deep ? rgb[3] * (1 - wet + wet * ease(.05, .95, m)) : 255 * ease(225, 252, rgb[3] * (1 - wet + wet * ease(.05, .95, m))); if (al < 1) continue; const q = (y * bw + x) * 4; O[q] = rgb[0]; O[q + 1] = rgb[1]; O[q + 2] = rgb[2]; O[q + 3] = al; used = true;
        }
      }
      if (used) { g.putImageData(img, bx, by); yield c; }
    }
    yield c;
  }
  // Places for the things that lie on a beach: { name, x, y, flip, s, shade }, from the back to the front. Nothing reaches over the edge of a field, stands where a house may stand or in front of a harbour
  function things(spec) {
    const { corner, rng } = B(), size = root.OSTOJA_PARTS, st = STYLES[spec.sand], R0 = (spec.seed ?? 1) % 97, R = rng(R0 * 911 + 7), { along, bent } = shape(st, noise(R0)), list = [], ports = quays(spec), hexes = spec.cells.map(c => [0, 1, 2, 3, 4, 5].map(i => corner(c, i)));
    const field = (x, y) => hexes.some(h => { let s = 0; for (let i = 0; i < 6; i++) { const a = h[i], b = h[(i + 1) % 6]; s += Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])); } return Math.abs(s) === 6; }), cliff = (l, x, y) => l.pts.some(p => p.m < .5 && Math.hypot(p.x - x, p.y - y / K + .14) < .3), house = (x, y) => hexes.some(h => h.some(p => Math.hypot(p[0] - x, (p[1] - y) * 1.3) < .15));
    for (const [n, l] of coast(spec).entries()) for (const [names, many, r0, r1, big = 1, more = .25] of st.things || []) for (let i = Math.round(l.length * many); i > 0; i--) { const at = R(), flip = R() < .5, name = names[Math.floor(R() * names.length)], s = big * (1 - more + 2 * more * R()), P = l.pts, p = P[Math.min(P.length - 1, Math.floor(at * P.length))]; let row = R();
      if (p.m < .75) continue; const u = size[name][0] / 320 * s, tall = size[name][1] / 320 * s * 1.35; for (let go = 0; go < 4; go++, row = Math.min(1, row + .3)) {      // too near the field: a step towards the water
        const v = r0 + (r1 - r0) * row; const [wide, out, sea] = along(p.s + n * 1000), d = (Math.min(v, st.water) - st.from + Math.max(0, v - st.water) * sea) / st.t * wide * p.k + out; let e = d; for (let i = 0; i < 3; i++) e = d + bent(p.x + p.nx * e, p.y + p.ny * e) * deeper(e); const x = p.x + p.nx * e, y = (p.y + p.ny * e) * K;
        if (field(x - u * .5, y) || field(x + u * .5, y) || field(x, y - tall * .9) || field(x - u * .42, y - tall * .6) || field(x + u * .42, y - tall * .6)) continue; if (list.some(o => Math.hypot(o.x - x, (o.y - y) * 1.3) < (o.u + u) * .36) || cliff(l, x, y) || u > .1 && house(x, y - .03) || ports.some(q => Math.hypot(q[0] - x, (q[1] - y) * 1.3) < .5)) break;
        const under = v > st.water && name.startsWith('pl-') && size[`${name}-w`]; list.push({ name: under ? `${name}-w` : name, x, y, u, flip, s, shade: under || /sznur|kam/.test(name) ? 0 : /trawa/.test(name) ? .16 : .26 }); break;
      } }
    return list.sort((a, b) => a.y - b.y);
  }
  // ---- The shore of the picture quality "Simple fields": no pictures, one plain band of rock, earth or sand that goes from the edge of the land down into the water, all around, so the island never looks cut off. out: how far its foot lies outside, down: how much lower, for a shore we look at from the front
  const BANDS = { klif: { out: .115, down: .205, hues: [[122, 117, 106], [58, 57, 60]] }, skarpa: { out: .135, down: .165, hues: [[152, 135, 86], [86, 74, 48]] }, plaza: { out: .235, down: .035, hues: [[213, 180, 134], [168, 146, 108]] } }, bands = new WeakMap();
  // The band as loops of points once around each piece of land: { x, y the edge of the land, u, v the foot, k how far we look at it from the front, light, sand }
  function drawn(spec) {
    let done = bands.get(spec.cells); if (done) return done; const { ENDS, corner } = B(), S = root.OstojaMap.STEP, at = new Set(spec.cells.map(c => `${c.q},${c.r}`)), id = p => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`, edges = new Map(), grain = noise((spec.seed ?? 1) % 97), N = 5;
    for (const c of spec.cells) for (const e in ENDS) if (!at.has(`${c.q + S[e][0]},${c.r + S[e][1]}`)) { const a = corner(c, ENDS[e][0]), b = corner(c, ENDS[e][1]); edges.set(id(a), { a, b, to: id(b), kind: BANDS[c.shore] || BANDS.klif }); }
    done = []; while (edges.size) {
      let k = edges.keys().next().value; const raw = []; while (edges.has(k)) { const { a, b, to, kind } = edges.get(k), dx = b[0] - a[0], dy = (b[1] - a[1]) / K, l = Math.hypot(dx, dy); edges.delete(k); for (let i = 0; i < N; i++) raw.push({ x: a[0] + (b[0] - a[0]) * i / N, y: a[1] + (b[1] - a[1]) * i / N, nx: dy / l, ny: -dx / l, kind }); k = to; }
      const n = raw.length, mean = (i, f, r) => { let t = 0; for (let j = -r; j <= r; j++) t += f(raw[(i + j + n) % n]); return t / (2 * r + 1); };
      done.push(raw.map((p, i) => { const nx = mean(i, o => o.nx, 2), ny = mean(i, o => o.ny, 2), k = ease(-.55, .55, ny), g = grain(p.x * 5.1, p.y * 7.3, 11), sand = mean(i, o => o.kind === BANDS.plaza ? 1 : 0, 2), out = mean(i, o => o.kind.out, 3) * (1 + .34 * g), down = mean(i, o => o.kind.down, 3) * (.14 + .86 * k) * (1 + .30 * grain(p.x * 6.3, p.y * 5.9, 12)); return { x: p.x, y: p.y, u: p.x + nx * out, v: p.y + ny * out * K * (1 + .3 * (1 - k)) + down, k, sand, light: .5 - nx * .34 + grain(p.x * 9.7, p.y * 8.9, 13) * .26, hues: p.kind.hues }; }));
    }
    bands.set(spec.cells, done); return done;
  }
  // Paints the band on g. X, Y: canvas pixels of a place on the ground; off(x, y, r): nothing of it falls on this canvas
  function band(g, spec, W, X, Y, off = () => false) {
    const list = drawn(spec).flatMap(l => l.map((a, i) => [a, l[(i + 1) % l.length]])).filter(([a]) => !off(a.x, a.y, .5)).sort((a, b) => a[0].v - b[0].v), tone = ([hi, lo], k) => `rgb(${hi.map((v, i) => Math.round(lo[i] + (v - lo[i]) * Math.min(1.12, Math.max(0, k))))})`; g.lineWidth = 1; g.lineJoin = 'round';
    const face = (a, b, p, q, col) => { g.fillStyle = g.strokeStyle = col; g.beginPath(); for (const [o, k] of [[a, p], [b, p], [b, q], [a, q]]) g.lineTo(X(o.x + (o.u - o.x) * k), Y(o.y + (o.v - o.y) * k)); g.closePath(); g.fill(); g.stroke(); };
    for (const [a, b] of list) { face(a, b, 0, 1, tone(a.hues, a.light + .22)); face(a, b, a.sand > .5 ? .72 : .5 + .3 * a.light, 1, tone(a.hues, a.light - .20)); }      // its foot is wet and darker
  }
  // The water around it, already on the bent ground (to: place on the ground -> canvas pixel): the dark reflection, and the shallows with a thin waterline. Plain strokes, nothing is blurred
  function water(spec, W, to, dark, bright) {
    const loops = drawn(spec), trace = (g, down = 0) => { g.beginPath(); for (const l of loops) { l.forEach((p, i) => { const q = to(p.u, p.v + down * p.k); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.closePath(); } }, d = dark.getContext('2d'), b = bright.getContext('2d'); d.lineJoin = b.lineJoin = 'round';
    d.fillStyle = 'rgba(16,44,50,.17)'; for (let i = 1; i <= 7; i++) { trace(d, i * .03); d.fill(); }
    b.strokeStyle = 'rgba(110,170,160,.03)'; for (let i = 1; i <= 8; i++) { b.lineWidth = i * .055 * W; trace(b); b.stroke(); } b.strokeStyle = 'rgba(207,226,221,.30)'; b.lineWidth = Math.max(1, .022 * W); trace(b); b.stroke();
  }
  root.OstojaBeach = { lay, things, coast, drawn, band, water, STYLES };
})(globalThis);
