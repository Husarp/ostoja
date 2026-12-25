// The sky of Ostoja and the far hills under it: colours by the hour, sun, moon with its phases, stars, clouds, and the light path on the water.
//   const sky = OstojaSky.create({ w, core, horizon, art, seed, ratio, style });      // art: name -> picture; without the "n-" pictures it falls back to the old clouds and a plain drawn moon
//   core: the middle part of the width (else all of it): sun, moon and the size of everything belong to it, to the left and right of it the same sky and shore go on
//   style: { moon, stars, glow, clouds (a mood), phase, foot(light) -> the colour the water below the far shore is multiplied with }
//   For a sky whose sun and moon glide by themselves (src/ui/view.js): draw(..., front) leaves the two discs out and paints clouds and hills on front, a second canvas that lies over them; OstojaSky.where says where the discs are, sky.disc paints one
//   sky.draw(g, hour, seconds, date) -> true when something was painted;  sky.path(g, h) paints the light path on the water below the horizon, on a layer of its own
// Slow parts (colours, hills, the light on each cloud) are kept and only made again when the light has really changed; a call in between costs next to nothing.
(root => {
  const lerp = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), css = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`, row = s => s.split(' ').map(hex);
  const hash = (...n) => { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ (v | 0), 16777619); h = Math.imul(h ^ h >>> 13, 1540483477); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };
  // hour | the sky towards the sun, from the horizon up | the sky on the other side (after sunset: the blue shadow of the earth with a rosy belt over it) | light and shade of the clouds | what the hills are multiplied with
  const UP = [0, .36, .64, 1], KEYS = [
    [0, '#22335a #17254a #0e1938 #070d22', '#1f3056 #162448 #0d1836 #070d22', '#6f7fa6 #1b2747', '#3c4a74'],
    [3.7, '#26385f #18284e #0f1b3c #080f26', '#203158 #16254a #0d1938 #070e24', '#66769c #1b2747', '#3c4a74'],
    [4.5, '#b98468 #6f6a83 #34477a #172552', '#34456c #2b3a66 #1c2b55 #111c40', '#a78a92 #323d63', '#56618c'],
    [5.3, '#ffc487 #eda894 #8f8db4 #42588f', '#6c7da0 #a994b2 #7f88b4 #455a92', '#ffcdb0 #7f7f9f', '#9d94a8'],
    [6.2, '#ffe0ad #f8cfae #aab7d2 #5f86c0', '#a6acc6 #cdb9c8 #96acd2 #567cb8', '#ffe6cc #97a0ba', '#d0c0bc'],
    [7.6, '#f4ecd8 #cfe0ea #97c0e6 #5792d4', '#d0dde8 #b2d0e8 #7fb0e2 #4a87cc', '#fffaf0 #a3b2c8', '#f2ece4'],
    [12, '#dcebf2 #b0d5ef #76b1e6 #3b82cd', '#d6e8f2 #a9d1ee #6faae2 #387ec9', '#ffffff #a4b6cd', '#ffffff'],
    [15.8, '#e6ecec #bcd9ec #82b6e4 #4486cc', '#d4e4ee #a9ceea #6fa8de #3a7cc4', '#fffdf6 #a4b3ca', '#fffaf0'],
    [17.4, '#ffe6b4 #f3dfc2 #abc4dc #5a8dc6', '#c4cfde #b0c6de #80a9d6 #4679ba', '#fff0d2 #a0a4bb', '#f6e2cc'],
    [18.4, '#ffc26a #fcc288 #ccab9f #677db0', '#a7a5be #c6b0c2 #879acb #4668a8', '#ffd9a4 #8f86a4', '#dcb9a6'],
    [19.1, '#ff9a48 #f99e67 #b98698 #505f98', '#717b9d #b395ae #7a83b4 #3c528c', '#ffb27c #75698e', '#a88a92'],
    [19.8, '#f5743c #dc7768 #855f8a #35457c', '#4d5c84 #84739a #5b6498 #2c3f72', '#f28d6c #54507a', '#77698a'],
    [20.5, '#cc6440 #935b70 #4b4a7c #1f2d5a', '#34436c #474b7a #333f70 #1a274c', '#a8697a #373c64', '#525a86'],
    [21.3, '#6a4e62 #403f68 #223159 #101b3c', '#26355a #1f2e55 #162346 #0b142f', '#6c678c #232d50', '#424e7a'],
    [22.3, '#22335a #17254a #0e1938 #070d22', '#1f3056 #162448 #0d1836 #070d22', '#6f7fa6 #1b2747', '#3c4a74'],
  ];
  KEYS.push([24, ...KEYS[0].slice(1)]);
  // three characters of a sunset: how far its colours are drawn towards which tone (sky near the sun, light on the clouds)
  const GLOW = { gold: null, fire: [row('#ff7a2a #f2603c #a8506e #3a4a86'), hex('#ff8a58')], rose: [row('#ffb58c #f394a0 #a987bd #5668ac'), hex('#ffb0b4')] };
  const table = KEYS.map(([h, a, b, c, d]) => ({ h, sun: row(a), far: row(b), cloud: row(c), hill: hex(d) })), blend = (a, b, k) => a.map((c, i) => mix(c, b[i], k));
  function tone(hour, glow = 'gold') {
    const h = ((hour % 24) + 24) % 24, i = Math.max(1, table.findIndex(k => h <= k.h)), a = table[i - 1], b = table[i], k = (h - a.h) / (b.h - a.h), t = { sun: blend(a.sun, b.sun, k), far: blend(a.far, b.far, k), cloud: blend(a.cloud, b.cloud, k), hill: mix(a.hill, b.hill, k) }, G = GLOW[glow], red = soft(17, 19, h) * (1 - soft(19.9, 21.6, h)) + soft(4, 5.2, h) * (1 - soft(5.6, 7, h)) * .8;
    if (G && red) { t.sun = blend(t.sun, G[0], red * .72); t.cloud[0] = mix(t.cloud[0], G[1], red * .6); } return t;
  }
  const at = (stops, v) => { v = clamp(v); let i = 1; while (i < 3 && v > UP[i]) i++; const k = (v - UP[i - 1]) / (UP[i] - UP[i - 1]); return mix(stops[i - 1], stops[i], k * k * (3 - 2 * k) * .5 + k * .5); };
  const night = (hour, date) => ((hour % 24) + 24) % 24 < 12 ? date - 1 : date;      // a night begins in the evening and keeps its number after midnight
  // 0 and 1 = new moon (never shown), .25 = right half lit, .5 = full, .75 = left half lit
  const PHASES = [.5, .57, .65, .75, .86, .14, .25, .35, .43], phase = n => PHASES[((n % 9) + 9) % 9], lit = p => (1 - Math.cos(p * 2 * Math.PI)) / 2;

  // Which clouds stand in the sky on a day: a plan made from the seed alone, so it is the same whenever one asks. Each cloud has hours in which it slowly forms and dissolves.
  const KINDS = { pierz: { wide: [300, 520], up: [.72, .95], v: .3, haze: .15, a: .7, rim: .1, fade: true, tall: 1.5 }, wieze: { wide: [210, 350], up: [.52, .6], v: .16, haze: .5, a: 1, rim: 1, fade: true }, pasma: { wide: [330, 620], up: [.46, .8], v: .26, haze: .3, a: .95, rim: .2 }, kleby: { wide: [105, 215], up: [.58, .88], v: .5, haze: .16, a: 1, rim: 1 }, nocne: { wide: [230, 400], up: [.52, .92], v: .42, haze: .2, a: 1, rim: .7 } }, ORDER = Object.keys(KINDS);
  const MOODS = { fair: { kleby: 3, wieze: 1, pierz: 1 }, grand: { wieze: 3, kleby: 2 }, airy: { pierz: 3, kleby: 1 }, mixed: { kleby: 3, wieze: 2, pierz: 1 }, none: {}, lofty: { pierz: 2, wieze: 2, kleby: 1 } }, EVE = { fair: { pasma: 2, pierz: 1 }, grand: { wieze: 0, pasma: 2, pierz: 1 }, airy: { pierz: 2, pasma: 1 }, mixed: { pasma: 3, pierz: 1 }, lofty: { pierz: 2, pasma: 1 } };      // none: a clear sky; lofty: thin high cloud and towers far off; both only when asked for
  const shuffle = (n, ...key) => { const l = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(hash(...key, i) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const moodOf = (seed, date) => Object.keys(MOODS)[Math.floor(hash(seed, date, 5) * 4)];
  function cast(seed, date, counts, force) {
    if (force === 'none') return []; const mood = force || moodOf(seed, date), out = [], K = k => ORDER.indexOf(k), deck = (k, d) => shuffle(counts[k] || 0, seed, d, K(k)), morning = d => ({ pasma: deck('pasma', d).slice(0, 2), pierz: deck('pierz', d).slice(0, 1) }), rest = (k, used) => deck(k, date).filter(i => !used.includes(i));
    const add = (part, plan, from, to) => { for (const kind in plan) plan[kind].forEach((n, i, l) => { const r = j => hash(seed, date, part, K(kind), i, j), o = KINDS[kind]; out.push({ id: `${date}.${part}.${kind}.${i}`, kind, n, x: (i + .15 + .7 * r(1)) / l.length + hash(seed, date, part, K(kind)), up: lerp(...o.up, l.length > 1 ? (((i * 2 + 1) % l.length) + r(2)) / l.length : r(2)), wide: lerp(...o.wide, r(3)), flip: r(4) < .5, from: date * 24 + from + 1.8 * r(5), to: date * 24 + to + 1.8 * r(6) }); }); };
    const dawn = morning(date), next = morning(date + 1), D = MOODS[mood], E = EVE[mood], cirrus = rest('pierz', dawn.pierz), day = { wieze: deck('wieze', date).slice(0, D.wieze || 0), kleby: deck('kleby', date).slice(0, D.kleby || 0), pierz: cirrus.slice(0, D.pierz ? Math.min(D.pierz, 2) : 0) };
    const eve = { pasma: rest('pasma', [...dawn.pasma, ...next.pasma]).slice(0, E.pasma), pierz: cirrus.slice(2, 2 + E.pierz) }; if (eve.pasma.length < E.pasma) eve.pasma.push(...rest('pasma', [...eve.pasma, ...next.pasma]).slice(0, E.pasma - eve.pasma.length));
    add(1, dawn, 2.6, 6.6); add(2, day, 5.2, 17); add(3, eve, 15, 20.6); const dark = deck('nocne', date); /* 0 and 3, 1 and 4 are of the same make: never two of them on one night */ add(4, { nocne: dark.filter((n, i) => dark.findIndex(m => m % 3 === n % 3) === i).slice(0, mood === 'airy' ? 2 : 3) }, 19.4, 28); return out;
  }
  const LIFE = 1.5, cover = (c, t) => soft(c.from, c.from + LIFE, t) * (1 - soft(c.to, c.to + LIFE, t));
  const plans = new Map(), planOf = (...a) => { const k = JSON.stringify(a); if (!plans.has(k)) { if (plans.size > 60) plans.clear(); plans.set(k, cast(...a)); } return plans.get(k); };
  function clouds(seed, date, hour, counts, force) { const t = date * 24 + hour; return [date - 1, date].flatMap(d => planOf(seed, d, counts, force)).map(c => ({ ...c, a: cover(c, t) })).filter(c => c.a > 0).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)); }

  const DENSE = Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * (i / 255) ** .68);
  // light that falls off as it does around a real lamp in haze: many small steps, no visible edge
  function glow(g, x, y, r, col, f) { const z = g.createRadialGradient(x, y, 0, x, y, r), end = f(1); for (let i = 0; i <= 14; i++) { const d = (i / 14) ** 1.6; z.addColorStop(d, css(col, Math.max(0, (f(d) - end) * (1 - d * d)).toFixed(4))); } g.fillStyle = z; g.fillRect(x - r, y - r, 2 * r, 2 * r); }

  const height = (horizon, y) => horizon + 14 - y * (horizon - 34 * Math.min(1, horizon / 196) - 14 * clamp(horizon / 196 - 1));
  // the middle of sun and moon in the picture of the sky, and how much of them is seen
  const where = ({ w, core = w, horizon }, hour) => { const { sun, moon } = root.OstojaScene.bodies(hour), at = (b, seen) => ({ x: (.5 + (b.x - .5) * core / w) * w, y: height(horizon, b.y), seen }); return { sun: at(sun, sun.y > 0 ? 1 : 0), moon: at(moon, moon.seen) }; };

  function create({ w, core = w, horizon, art, seed = 1, ratio = 1, style = {} }) {
    const make = (x, y) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(x)); c.height = Math.max(1, Math.round(y)); return c; }, H = horizon + 4, u = core / 1200, broad = w / core, spread = x => .5 + (x - .5) / broad, R = (() => { let n = 0; return () => hash(seed, 77, n++); })(), full = () => { const c = make(w * ratio, H * ratio); c.getContext('2d').scale(ratio, ratio); return c; };
    const o = { moon: 'a', stars: 'milky', glow: 'gold', clouds: null, phase: null, ...style }, sets = {}, plain = {}; for (const n in art) { const m = /^n-(pierz|wieze|pasma|kleby|nocne)(\d+)$/.exec(n); if (m) (sets[m[1]] ||= []).push(n); }
    if (!sets.kleby) { sets.kleby = ['chmura0', 'chmura1', 'chmura2'].filter(n => art[n]); sets.nocne = ['chmura3', 'chmura4', 'chmura5'].filter(n => art[n]); for (const n of [...sets.kleby, ...sets.nocne]) plain[n] = true; } for (const k in sets) sets[k].sort(); const counts = Object.fromEntries(Object.entries(sets).map(([k, l]) => [k, l.length]));
    const base = full(), cloud = full(), hills = [full(), full()], starry = full(), spare = full(), foot = full(), field = make(120, 40), pixels = field.getContext('2d').createImageData(120, 40), face = make(4, 4), body = make(360, 360), ready = new Map(); let mark = null, lightMark = '', hillMark = [], hillStep = '', pathMark = '', airMark = '', moonMark = '', last = null, T, now, due = [], fresh = false, today = false, fast = false, turn = 0; const work = () => { if (due.length) due.splice(turn++ % due.length, 1)[0](); };
    const grain = (() => { const c = make(192, 192), g = c.getContext('2d'), d = g.createImageData(192, 192); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = R() < .5 ? 0 : 255; d.data[i + 3] = R() * 3.6; } g.putImageData(d, 0, 0); return c; })();      // a breath of grain: smooth colours show no steps

    function* sprinkle() {      // stars: many faint, few bright, slightly different colours, more of them higher up; they do not blink
      const g = starry.getContext('2d'), many = { few: 260, milky: 620, rich: 1150 }[o.stars] ?? 620, band = { few: 0, milky: 1, rich: 1.7 }[o.stars] ?? 1, area = w * horizon / (1200 * 196 * u * u), ang = -.62, cx = w * (.3 + .25 * R()), cy = horizon * .3, off = (x, y) => (x - cx) * Math.sin(ang) - (y - cy) * Math.cos(ang), on = (x, y) => (x - cx) * Math.cos(ang) + (y - cy) * Math.sin(ang), wide = 40 * u * Math.sqrt(area);
      if (band) {
        const q = 3, a = make(w / q, H / q), c = a.getContext('2d'), d = c.createImageData(a.width, a.height), val = (x, y, s) => { const X = Math.floor(x), Y = Math.floor(y), f = soft(0, 1, x - X), e = soft(0, 1, y - Y); return lerp(lerp(hash(seed, s, X, Y), hash(seed, s, X + 1, Y), f), lerp(hash(seed, s, X, Y + 1), hash(seed, s, X + 1, Y + 1), f), e); }, fbm = (x, y, s) => val(x, y, s) * .5 + val(x * 2.1, y * 2.1, s + 1) * .27 + val(x * 4.3, y * 4.3, s + 2) * .15 + val(x * 8.7, y * 8.7, s + 3) * .08;
        for (let y = 0, i = 0; y < a.height; y++, y % 8 || (yield starry)) for (let x = 0; x < a.width; x++, i += 4) { const X = x * q, Y = y * q, J = 900 + on(X, Y) / u, I = 900 + off(X, Y) / u, n = fbm(J / 70, I / 34, 20), e = off(X, Y) + (n - .5) * 44 * u, core = Math.exp(-((e / wide) ** 2)), lane = soft(.4, .72, fbm(J / 95 + I / 120, I / 15, 30)) * Math.exp(-(((e + 5 * u) / wide / .42) ** 2)), v = 1 - Y / horizon, p = core * (.35 + .9 * n) * (1 - .8 * lane) * soft(.2, .7, v) * band, k = clamp(core * n * 1.5); d.data[i] = lerp(112, 192, k); d.data[i + 1] = lerp(142, 204, k); d.data[i + 2] = lerp(222, 246, k); d.data[i + 3] = 255 * clamp(p * .34); }
        c.putImageData(d, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, w, H);
      }
      const dot = (x, y, b, r) => { const t = R(), col = t < .16 ? [255, 214, 176] : t < .34 ? [255, 238, 214] : t < .7 ? [240, 244, 255] : [196, 214, 255], v = 1 - y / horizon; g.globalAlpha = clamp(b * soft(.12, .62, v)); g.fillStyle = css(col); g.beginPath(); g.arc(x, y, r * u, 0, 7); g.fill(); if (b > .8) glow(g, x, y, r * 4.5 * u, col, d => .3 * Math.exp(-d * 4)); };
      for (let i = 0; i < many * area; i++) { if (i % 80 === 79) yield starry; const y = (R() ** 1.35) * horizon * .9, b = R() ** 5; dot(R() * w, y, .22 + .78 * b, .42 + .6 * b); }
      for (let i = 0; i < 900 * band * area; i++) { if (i % 150 === 149) yield starry; const x = R() * w, y = R() * horizon * .85; if (R() < Math.exp(-((off(x, y) / wide) ** 2))) dot(x, y, .12 + .3 * R() ** 2, .36 + .14 * R()); } g.globalAlpha = 1;
    }
    function colours(sunX) {
      const { sun, far } = T, d = pixels.data, S = [], F = []; for (let y = 0; y < 40; y++) { const v = 1 - y / 39; S.push(at(sun, v)); F.push(at(far, v)); }
      for (let y = 0, i = 0; y < 40; y++) for (let x = 0; x < 120; x++, i += 4) { const v = 1 - y / 39, e = (x / 119 - sunX) * broad / (.5 - .14 * v), k = Math.exp(-e * e), a = S[y], b = F[y]; d[i] = lerp(b[0], a[0], k) + .5; d[i + 1] = lerp(b[1], a[1], k) + .5; d[i + 2] = lerp(b[2], a[2], k) + .5; d[i + 3] = 255; }
      field.getContext('2d').putImageData(pixels, 0, 0); const g = base.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalAlpha = 1; g.drawImage(field, .5, .5, 119, 39, 0, 0, w, H); g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, w, H);
    }
    const here = (x, v) => { const e = (x / w - now.sunX) * broad / (.5 - .14 * v); return mix(at(T.far, v), at(T.sun, v), Math.exp(-e * e)); };      // the colour of the sky at a place

    function moonFace(p) {      // the picture of the full moon with the shadow of its phase; black lets the sky through
      const pic = art[`n-ksiezyc-${o.moon}`] || art['n-ksiezyc-a'], n = 360; face.width = face.height = n; const g = face.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, n, n);
      if (pic) g.drawImage(pic, 0, 0, n, n); else { g.fillStyle = '#e6e6de'; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 1, 0, 7); g.fill(); g.filter = 'blur(7px)'; g.fillStyle = 'rgba(120,126,140,.6)'; for (const [x, y, r] of [[.36, .3, .13], [.54, .28, .1], [.62, .4, .1], [.27, .47, .15], [.42, .62, .1], [.78, .33, .05], [.3, .66, .06]]) { g.beginPath(); g.arc(x * n, y * n, r * n, 0, 7); g.fill(); } g.filter = 'none'; }
      const d = g.getImageData(0, 0, n, n), a = (p - .5) * 2 * Math.PI, tilt = -.35, sx = -Math.sin(a), sz = Math.cos(a), whole = Math.abs(p - .5) < .01;
      for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const X = (x + .5) / n * 2 - 1, Y = (y + .5) / n * 2 - 1, r = X * X + Y * Y; if (r >= 1) { d.data[i + 3] = 0; continue; } const z = Math.sqrt(1 - r), nx = X * Math.cos(tilt) - Y * Math.sin(tilt), l = whole ? 1 : soft(-.04, .3, nx * sx + z * sz), k = (.075 + .925 * l) * (.72 + .28 * Math.sqrt(z)); d.data[i] *= k; d.data[i + 1] *= k; d.data[i + 2] = Math.min(255, d.data[i + 2] * k * lerp(1.25, 1, l)); d.data[i + 3] *= soft(1, .985, Math.sqrt(r)); }
      g.putImageData(d, 0, 0);
    }
    const ball = (g, x, y, low) => { const r = (19 + 5 * low) * u * clamp(horizon / 196, 1, 1.25), white = mix([255, 255, 250], [255, 240, 205], soft(.5, .95, low)), z = g.createRadialGradient(x, y, 0, x, y, r); for (const [d, a] of [[0, 1], [.45, .98], [.6, .88], [.72, .64], [.84, .3], [.93, .09], [1, 0]]) z.addColorStop(d, css(white, a)); g.fillStyle = z; g.fillRect(x - r, y - r, 2 * r, 2 * r); };      // the sun itself
    function moonBody(ph, y) {      // the moon of tonight on its canvas: golden while it stands low
      const warm = Math.round(20 * Math.max(.8 * (1 - soft(.2, .62, y)), o.moon === 'c' ? 1 : 0)) / 20, k = `${ph}${o.moon}`, q = body.getContext('2d'); if (!moonMark.startsWith(`${k}/`)) moonFace(ph); if (moonMark !== `${k}/${warm}`) { moonMark = `${k}/${warm}`; q.globalCompositeOperation = 'copy'; q.drawImage(face, 0, 0); q.globalCompositeOperation = 'multiply'; q.globalAlpha = warm; q.fillStyle = o.moon === 'c' ? '#ffcf86' : '#ffd9a0'; q.fillRect(0, 0, 360, 360); q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(face, 0, 0); }
    }
    // One disc with the light close around it, on a canvas of its own: { mark, r half its side, paint(canvas) }; it is made anew only when mark changes. As it lies over the sky without being mixed with it, the dark side of the moon is see-through instead of dark
    function disc(kind) {
      if (!now) return null; const side = r => Math.max(2, Math.round(2 * r * ratio)), open = (c, r) => { c.width = c.height = side(r); const g = c.getContext('2d'); g.setTransform(c.width / 2 / r, 0, 0, c.width / 2 / r, c.width / 2, c.height / 2); return g; };
      if (kind === 'sun') { const low = Math.round((1 - now.sun.y) * 40) / 40, r = 122 * u; return { mark: `${low}`, r, paint(c) { const g = open(c, r); glow(g, 0, 0, (96 + 26 * low) * u, mix([255, 250, 234], [255, 176, 92], soft(.35, .95, low)), d => 1.05 * Math.exp(-d * 5)); ball(g, 0, 0, low); } }; }
      const { ph, full, moon } = now, mr = clamp(horizon * .105, 17 * u, 34 * u) * ({ c: 1.3 }[o.moon] || 1), r = mr * 4.2, warm = Math.round((1 - soft(.25, .7, moon.y)) * 20) / 20; return { mark: `${ph}/${warm}`, r, paint(c) {
        const g = open(c, r), n = side(mr), m = make(n, n), q = m.getContext('2d', { willReadFrequently: true }); glow(g, (ph < .5 ? 1 : -1) * mr * .8 * (1 - full), 0, mr * 3.4, mix(mix([176, 200, 246], [238, 206, 170], warm), [240, 244, 255], .4), d => (.14 + .86 * full) * .5 * Math.exp(-d * 5));
        moonBody(ph, moon.y); q.imageSmoothingQuality = 'high'; q.drawImage(body, 0, 0, n, n); const p = q.getImageData(0, 0, n, n), d = p.data; for (let i = 0; i < d.length; i += 4) { const top = Math.max(d[i], d[i + 1], d[i + 2]) || 1; for (let j = 0; j < 3; j++) d[i + j] *= 255 / top; d[i + 3] *= top / 255; } q.putImageData(p, 0, 0); g.drawImage(m, -mr, -mr, 2 * mr, 2 * mr); } };
    }
    const cloudMark = c => `${hillStep}/${Math.round(c.a * 30)}`;
    // pixels of a cloud picture: red = its light, green = which side it faces (left 0, right 255), blue = faces up or down
    function relight(c, box) {
      const name = sets[c.kind][c.n], pic = art[name], W = Math.max(8, Math.min(pic.width, Math.round(box.w * ratio))), Hh = Math.max(4, Math.round(pic.height * W / pic.width)); let e = ready.get(c.id); if (!e || e.cv.width !== W) { const cv = make(W, Hh), g = cv.getContext('2d'), t = make(W, Hh).getContext('2d', { willReadFrequently: true }); t.imageSmoothingQuality = 'high'; t.drawImage(pic, 0, 0, W, Hh); e = { cv, g, src: t.getImageData(0, 0, W, Hh), out: g.createImageData(W, Hh) }; ready.set(c.id, e); }
      const k0 = KINDS[c.kind], s = e.src.data, d = e.out.data, old = plain[name], lamp = now.lamp, side = clamp((lamp.x * w - box.x - box.w / 2) / (core * .32), -1, 1) * (c.flip ? -1 : 1), low = 1 - soft(.12, .75, lamp.y), under = now.under, [L0, D0] = T.cloud, near = Math.exp(-(((lamp.x * w - box.x - box.w / 2) / (core * .3)) ** 2)), warm = now.night > .5 ? 0 : low, light = mix(L0, here(box.x + box.w / 2, .2), warm * .15), dark = mix(D0, here(box.x + box.w / 2, .75), .28), lut = new Float32Array(256 * 3), hz = KINDS[c.kind].haze, rim = now.rim * (.35 + .65 * near) * KINDS[c.kind].rim * (1 - .75 * under), thick = c.kind === 'nocne', melt = k0.fade ? 0 : (1 - c.a) * .8, rimCol = now.night > .5 ? [214, 226, 255] : mix([255, 255, 255], [255, 214, 150], low);
      for (let i = 0; i < 256; i++) { const q = mix(dark, light, (i / 255) ** 1.12); lut.set(q, i * 3); }
      for (let y = 0, i = 0; y < Hh; y++) {
        const v = clamp((horizon - box.y - (y + .5) / Hh * box.h) / horizon), f = hz * (1 - soft(.15, .85, v)), F = here(box.x + box.w / 2, v * .8);
        for (let x = 0; x < W; x++, i += 4) {
          const a = s[i + 3]; if (!a) { d[i + 3] = 0; continue; } const L = old ? clamp((s[i] - 150) / 105) : s[i] / 255, sx = old ? 0 : (s[i + 1] - 128) / 127, sy = old ? 0 : (s[i + 2] - 128) / 127, A = a / 255;
          const I = clamp(lerp(L, (.16 + .56 * L) * (1 - .55 * under) + .62 * sx * side * (1 - .4 * under) + (.22 + .7 * sy) * under, low)), j = Math.round(I * 255) * 3, b = 4 * A * (1 - A) * rim * (1 - f);
          let r = lut[j], g = lut[j + 1], q = lut[j + 2]; r += (F[0] - r) * f; g += (F[1] - g) * f; q += (F[2] - q) * f; d[i] = r + (rimCol[0] - r) * b; d[i + 1] = g + (rimCol[1] - g) * b; d[i + 2] = q + (rimCol[2] - q) * b; d[i + 3] = melt ? a * soft(melt * 1.35 - .35, melt * 1.35, A * (.75 + .25 * L)) : a; if (thick) d[i + 3] = DENSE[d[i + 3]];      // it dissolves from its thin edges inwards, and forms the other way round
        }
      }
      e.g.putImageData(e.out, 0, 0); e.mark = cloudMark(c); e.box = box.x; return e;
    }
    const shores = new Map(), shoreline = (g, i, y, hh) => {      // the picture of a shore in the middle, its mirror images beside it: no seam. As one picture, or 'destination-in' would keep only what all of them share
      let c = shores.get(i); if (!c) { c = make(w * ratio, hh * ratio); shores.set(i, c); const q = c.getContext('2d'), a = Math.round((w - core - 28) / 2 * ratio), b = Math.round((w + core + 28) / 2 * ratio), n = Math.max(0, Math.ceil(a / (b - a))); q.imageSmoothingQuality = 'high'; for (let k = -n; k <= n; k++) { q.setTransform(k % 2 ? -1 : 1, 0, 0, 1, a + k * (b - a) + (k % 2 ? b - a : 0), 0); q.drawImage(i, 0, 0, b - a, c.height); } }
      g.drawImage(c, 0, y, w, hh);
    };
    function paintHills(l) {      // 0: the far range, 1: the shore
      hillMark[l] = hillStep;
      const g = hills[l].getContext('2d'), t = spare, q = t.getContext('2d'); g.clearRect(0, 0, w, H); g.imageSmoothingQuality = q.imageSmoothingQuality = 'high'; const X = now.sunX * w, day = 1 - now.night;
      for (const [n, y, a, haze, back] of [[o.back ? '' : 'wzgorza1', horizon - 6 * u, .9, .46, 1], [o.back ? `dal-g-${o.back}` : 'dal-g', horizon + 1, 1, .2, 0]].slice(l, l + 1)) {
        const i = art[n]; if (!i?.width) continue; const hh = i.height * (back ? .8 * u : (core + 28) / i.width), put = () => shoreline(q, i, y - hh, hh); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, H); for (let k = 0; k < 4; k++) put();
        q.globalCompositeOperation = 'multiply'; q.fillStyle = css(T.hill); q.fillRect(0, 0, w, H); q.globalCompositeOperation = 'source-over'; q.globalAlpha = haze * (.55 + .45 * day);      // (drawn four times: full colour right to the edge, the soft edge comes back at the end) the air in front of them takes the colour of the sky behind them
        const z = q.createLinearGradient(0, 0, w, 0); for (let k = 0; k <= 6; k++) z.addColorStop(k / 6, css(here(k / 6 * w, .16))); q.fillStyle = z; q.fillRect(0, 0, w, H); q.globalAlpha = 1; const m = q.createLinearGradient(0, y - 46 * u, 0, y); for (let k = 0; k <= 5; k++) m.addColorStop(k / 5, css(here(w / 2, .1), (back ? .5 : .26) * (k / 5) ** 2)); q.fillStyle = m; q.fillRect(0, 0, w, H);
        if (now.fire > .02) glow(q, X, horizon - 60 * u, 420 * u, mix(T.sun[0], [255, 220, 170], .3), d => now.fire * (back ? .62 : .34) * Math.exp(-d * 2.6)); if (now.moonLight > .02) glow(q, now.moon.x * w, horizon - 70 * u, 460 * u, [150, 176, 226], d => now.moonLight * (back ? .3 : .13) * Math.exp(-d * 2.4));
        if (!back) { const b = foot, e = b.getContext('2d'); e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, w, H); shoreline(e, i, y - hh, hh); e.globalCompositeOperation = 'multiply'; e.fillStyle = css(o.foot?.(now.L) ?? mix(mix([255, 255, 255], [232, 188, 200], now.fire0), [74, 92, 142], now.night)); e.fillRect(0, 0, w, H); e.globalCompositeOperation = 'destination-in'; const m = e.createLinearGradient(0, horizon - 30 * u, 0, horizon); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, '#000'); e.fillStyle = m; e.fillRect(0, 0, w, H); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.drawImage(b, 0, 0, w, H); }      // the foot of the shore has the light of its mirror image in src/sea.js, so there is no line on the water
        q.globalCompositeOperation = 'destination-in'; put(); g.globalAlpha = a; g.drawImage(t, 0, 0, w, H); g.globalAlpha = 1;
      }
    }

    const stars = sprinkle();
    const draw = (...a) => { const steps = drawing(...a); let r; do r = steps.next(); while (!r.done); return r.value; };
    // The same in steps (src/ui/view.js takes them a few at a time), after a step: the canvas that has drawing waiting. The slow work goes onto canvases of its own, g is painted in the last step. -> false: nothing has moved, g is untouched
    function* drawing(g, hour, seconds = 0, date = 0, front = null) {
      for (let r = stars.next(); !r.done; r = stars.next()) yield r.value;      // (not yield*: a drawing that is given up must not take the half made stars with it)
      hour = ((hour % 24) + 24) % 24; const { sun, moon, sunPath, moonPath } = root.OstojaScene.bodies(hour); for (const b of [sun, moon]) b.x = spread(b.x); const L = root.OstojaScene.light(hour), ph = o.phase ?? phase(night(hour, date)), full = lit(ph), Y = p => height(horizon, p.y), sunX = sun.seen > 0 || (hour >= 5 && hour <= 20) ? sun.x : spread(hour > 12 ? .94 : .06);
      const q = 2 * ratio, spots = [hour * 16, ...sun.y > 0 ? [sun.x * w * q, Y(sun) * q] : [0, 0], ...moon.seen ? [moon.x * w * q, Y(moon) * q] : [0, 0], seconds * .5 * u * q, date * 9];
      if (mark && !fresh && spots.every((v, i) => Math.abs(v - mark[i]) < 1)) { work(); if (!due.length && today) { fresh = true; today = false; } fast = false; return false; } mark = spots; fresh = today = false;      // while nothing moves, one slow job at a time is done ahead for the next picture
      let finished = false; try {
      const step = Math.round(hour * (L.glow > .05 && L.glow < 1 || L.night > 0 && L.night < 1 ? 24 : 8)), light = `${step}`, jump = last === null || Math.abs(hour - last) > .25; last = hour;
      const lamp = L.night > .75 ? moon : { x: sunX, y: sun.y }; if (light !== lightMark || jump) T = tone(hour, o.glow);
      now = { sunX, sun, moon, lamp, night: L.night, fire: L.glow * (1 - L.night * .5), fire0: L.glow, moonLight: moon.seen * L.night * (.18 + .82 * full), under: soft(18.6, 20, hour) * (1 - soft(20.9, 21.8, hour)) + soft(3.8, 4.6, hour) * (1 - soft(5, 6, hour)), rim: L.night > .75 ? .75 * moon.seen * (.4 + .6 * full) : .22 + .5 * L.glow, ph, full, L, sunPath, moonPath };
      hillStep = `${Math.round(step / 2)}`; if (light !== lightMark || jump) { lightMark = light; colours(sunX); yield base; } due = []; for (const l of [0, 1]) if (jump) { paintHills(l); yield hills[l]; } else if (hillMark[l] !== hillStep) due.push(() => { paintHills(l); today = true; });
      // the clouds are lit before anything is painted on g
      const list = clouds(seed, date, hour, counts, o.clouds), size = u * clamp(horizon / 230, .82, 1.3), sheets = []; for (const id of ready.keys()) if (!list.some(c => c.id === id)) ready.delete(id);
      for (const c of list) {
        const k = KINDS[c.kind], pic = art[sets[c.kind][c.n]], bw = c.wide * size, bh = pic.height * bw / pic.width * (k.tall || 1), span = core + bw + 40 * u, bx = (((c.x % 1) * span + seconds * k.v * u) % span) - bw - 20 * u + (w - core) / 2, by = c.kind === 'wieze' ? horizon * .7 - bh * .8 : Math.max(horizon * (1 - c.up) - bh / 2, c.kind === 'kleby' ? 5 * u : -bh * .15), box = { x: bx, y: by, w: bw, h: bh }; if (bx > w || bx + bw < 0) continue;
        let e = ready.get(c.id); if (!e || jump) { e = relight(c, box); yield e.cv; } else if (e.mark !== cloudMark(c) || Math.abs(e.box - bx) > 40 * u) due.push(() => { relight(c, box); today = true; }); for (const x of [bx - span, bx, bx + span]) if (x < w && x + bw > 0) sheets.push({ c, k, e, bx: x, by, bw, bh });      // far to the sides the same clouds again
      }

      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, H); g.drawImage(base, 0, 0, w, H); const mx = moon.x * w, my = Y(moon), mr = clamp(horizon * .105, 17 * u, 34 * u) * ({ c: 1.3 }[o.moon] || 1), sx = sun.x * w, sy = Y(sun), low = 1 - sun.y, C = cloud.getContext('2d'); g.save(); g.beginPath(); g.rect(0, 0, w, H); g.clip();
      if (front) { front.save(); front.globalAlpha = 1; front.globalCompositeOperation = 'source-over'; front.clearRect(0, 0, w, H); front.beginPath(); front.rect(0, 0, w, H); front.clip(); }
      const dark = soft(.35, 1, L.night); if (dark > 0) {      // the light of the moon drowns the stars around it
        C.globalCompositeOperation = 'source-over'; C.globalAlpha = 1; C.clearRect(0, 0, w, H); C.drawImage(starry, 0, 0, w, H); if (moon.seen) { C.globalCompositeOperation = 'destination-out'; glow(C, mx, my, 330 * u, [0, 0, 0], d => moon.seen * (.35 + .65 * full) * 1.25 * Math.exp(-d * 2.4)); C.beginPath(); C.arc(mx, my, mr, 0, 7); C.fillStyle = '#000'; C.globalAlpha = moon.seen; C.fill(); C.globalAlpha = 1; C.globalCompositeOperation = 'source-over'; }
        g.globalAlpha = dark * (1 - .3 * moon.seen * full); g.drawImage(cloud, 0, 0, w, H); g.globalAlpha = 1;
      }
      g.globalCompositeOperation = 'screen'; const hot = mix([255, 250, 234], [255, 176, 92], soft(.35, .95, low)), far = mix([255, 246, 224], [255, 138, 74], soft(.3, .95, low));
      if (sun.y > 0) { glow(g, sx, sy, (380 + 220 * low) * u, far, d => (.32 + .14 * low) * Math.exp(-d * 4) + .1 * Math.exp(-d * 1.4)); if (!front) glow(g, sx, sy, (96 + 26 * low) * u, hot, d => 1.05 * Math.exp(-d * 5)); }
      if (moon.seen) { const p = moon.seen * (.14 + .86 * full), warm = 1 - soft(.25, .7, moon.y), col = mix([176, 200, 246], [238, 206, 170], warm); const lx = mx + (ph < .5 ? 1 : -1) * mr * .8 * (1 - full); glow(g, lx, my, 300 * u, col, d => p * (.17 * Math.exp(-d * 5.5) + .09 * Math.exp(-d * 1.8))); if (!front) glow(g, lx, my, mr * 3.4, mix(col, [240, 244, 255], .4), d => p * .5 * Math.exp(-d * 5)); }
      g.globalCompositeOperation = 'source-over'; if (sun.y > 0 && !front) ball(g, sx, sy, low);
      if (moon.seen && !front) { moonBody(ph, moon.y);
        g.globalCompositeOperation = 'screen'; g.globalAlpha = moon.seen; g.imageSmoothingQuality = 'high'; g.drawImage(body, mx - mr, my - mr, mr * 2, mr * 2); g.globalAlpha = 1; }

      // clouds on their own layer, so that the light near the sun or the moon falls on them only
      C.globalCompositeOperation = 'source-over'; C.clearRect(0, 0, w, H);
      for (const { c, k, e, bx, by, bw, bh } of sheets) { C.globalAlpha = (k.fade ? c.a : soft(0, .8, c.a)) * k.a; C.save(); if (c.flip) { C.translate(2 * bx + bw, 0); C.scale(-1, 1); } C.imageSmoothingQuality = 'high'; C.drawImage(e.cv, bx, by, bw, bh); C.restore(); }
      C.globalAlpha = 1; C.globalCompositeOperation = 'source-atop'; if (sun.y > 0 || now.fire > .02) glow(C, sunX * w, sun.y > 0 ? sy : horizon, (330 + 160 * low) * u, far, d => (.2 + .3 * L.glow) * Math.exp(-d * 2.6)); if (moon.seen) glow(C, mx, my, 270 * u, [206, 220, 250], d => now.moonLight * .62 * Math.exp(-d * 4.2));
      const near = (g, how) => { g.globalCompositeOperation = how; if (sun.y > 0) glow(g, sx, sy, 150 * u, far, d => .34 * Math.exp(-d * 4)); if (moon.seen) glow(g, mx + (ph < .5 ? 1 : -1) * mr * .8 * (1 - full), my, mr * 4.2, [190, 208, 246], d => moon.seen * L.night * full * .2 * Math.exp(-d * 3.4)); }, shine = g => { glow(g, sx, Math.min(sy, horizon - 40 * u), 260 * u, far, d => .2 * L.glow * Math.exp(-d * 3)); };      // light over sky and clouds; and over the hills
      if (front) { near(g, 'screen'); near(C, 'source-atop'); front.drawImage(cloud, 0, 0, w, H); for (const c of hills) front.drawImage(c, 0, 0, w, H); if (sun.y > 0 && L.glow > .05) { shine(g); front.globalCompositeOperation = 'source-atop'; shine(front); } front.restore(); g.restore(); g.globalCompositeOperation = 'source-over'; if (fast) work(); fast = finished = true; return true; }
      g.globalCompositeOperation = 'source-over'; g.drawImage(cloud, 0, 0, w, H); near(g, 'screen');
      g.globalCompositeOperation = 'source-over'; for (const c of hills) g.drawImage(c, 0, 0, w, H); if (sun.y > 0 && L.glow > .05) { g.globalCompositeOperation = 'screen'; shine(g); } g.restore(); g.globalCompositeOperation = 'source-over'; if (fast) work(); fast = finished = true; return true;
      } finally { if (!finished) { mark = null; last = null; } }      // given up half way: the next call does it all
    }

    // the path of light on the water: a drawn field of small glints, long and close together far away, larger and looser near us. It lies still.
    let glints, tinted; const airy = make(24, 24), pixelsAir = airy.getContext('2d').createImageData(24, 24); function sparkle(deep) {
      glints = make(480, deep / u / 2); tinted = make(480, deep / u / 2); const g = glints.getContext('2d'), n = glints.height; g.fillStyle = '#fff'; for (let i = 0; i < 2600; i++) { const t = R() ** 1.9, y = t * n, e = (R() + R() + R() + R() - 2) / 2, spread = 34 + 150 * t; g.globalAlpha = soft(-.004, .02, t) * (1 - t) ** 1.3 * (.25 + .55 * R()) * (1 - .6 * Math.abs(e)); g.beginPath(); g.ellipse(240 + e * spread, y, (2.5 + 15 * t) * (.4 + R()), .3 + 1.5 * t * (.4 + .6 * R()), 0, 0, 7); g.fill(); }
    }
    function path(g, h) {
      if (!now) return; const deep = h - horizon, list = [[now.sunX, now.sunPath * (.25 + .75 * now.L.glow), mix(T.sun[0], [255, 246, 224], .55), 1 + .5 * (1 - now.L.glow)], [now.moon.x, now.moonPath * (.3 + .7 * now.full), [206, 220, 250], .85]], sign = list.map(([x, k]) => `${k > .01 ? Math.round(x * w) : 0},${Math.round(k * 40)}`).join() + hillStep; if (sign === pathMark) return false; pathMark = sign; if (!glints) sparkle(deep); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, horizon - 2, w, deep + 2);
      if (airMark !== hillStep) { airMark = hillStep; const d = pixelsAir.data, C = Array.from({ length: 24 }, (_, x) => here(x / 23 * w, .5)); for (let y = 0, i = 0; y < 24; y++) for (let x = 0; x < 24; x++, i += 4) { const t = y / 23; for (let j = 0; j < 3; j++) d[i + j] = C[x][j]; d[i + 3] = 255 * (.2 + .24 * now.L.glow) * (1 - t) ** 1.2 * soft(0, .16, t); } airy.getContext('2d').putImageData(pixelsAir, 0, 0); }
      g.imageSmoothingQuality = 'high'; g.drawImage(airy, .5, .5, 23, 23, 0, horizon, w, deep);      // the water carries a little of the sky above it
      for (const [x, k, col, wide] of list) if (k > .01) {
        g.save(); g.beginPath(); g.rect(0, horizon, w, deep); g.clip(); g.translate(x * w, horizon); g.scale(wide, 3.4); glow(g, 0, 0, 150 * u, col, d => k * .42 * Math.exp(-d * 3)); g.restore();
        const tint = css(mix(col, [255, 255, 255], .35)), t = tinted, q = t.getContext('2d'); if (tint !== t.tint) { t.tint = tint; q.globalCompositeOperation = 'copy'; q.drawImage(glints, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = tint; q.fillRect(0, 0, t.width, t.height); } g.globalAlpha = clamp(k * .62); g.drawImage(t, x * w - 240 * u * wide, horizon + 1, 480 * u * wide, deep); g.globalAlpha = 1;
      }
    }
    return { draw, drawing, path, disc, get now() { return now; } };
  }
  root.OstojaSky = { create, where, tone, clouds, cast, cover, phase, night, lit, MOODS, GLOW };
})(globalThis);
