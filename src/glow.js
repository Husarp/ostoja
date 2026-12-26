// The light of the villages and towns at night: from the hills above, as one sees towns from very high up. Over every home lies one soft warm glow, small over a village, larger and stronger over a town, and one to three windows shine in it.
// Nothing else is lit: no harbour without an owner, no road. So a light always means that somebody lives there, and the number of houses can be seen in the dark.
// The glow is the ground's own daylight colours with some amber in them, laid softly over the dark ones, so a red roof stays red. All of it is one picture of the lights (src/board.js), painted with the board; the hour only sets how much of that shows (OstojaScene.lamps).
// Glows may be laid in any order, the sum is the same: each point always shows the same colour, only more of it. So a part that is painted anew fits the rest without a seam. A glow ends inside the box that is painted anew for its house (src/ui/placing.js, around() in src/ui/view.js).
(root => {
  const WARM = 'rgb(255,222,176)', AMBER = 'rgba(255,186,92,.42)', GLOW = { village: [.28, .18, .62], town: [.46, .29, .84] }, FADE = [[0, 1], [.2, .84], [.42, .46], [.65, .16], [.85, .035], [1, 0]], PANE = .024;      // GLOW: how wide and deep in fields, how strong in the middle; PANE: half the piece that is cut out for one window
  // by picture: the middle of the glow, then the windows that are lit, in parts of it
  const LIT = { wies1: [[.52, .5], [.475, .352], [.385, .636]], wies2: [[.49, .5], [.432, .366], [.345, .638]], wies3: [[.51, .5], [.47, .355], [.382, .63]],
    miasto0: [[.5, .6], [.492, .881], [.29, .675], [.655, .271]], miasto1: [[.5, .62], [.482, .884], [.76, .648], [.5, .481]], miasto2: [[.5, .68], [.49, .891], [.258, .633], [.578, .333]], miasto3: [[.5, .62], [.507, .881], [.362, .698], [.67, .698]] };
  const lit = o => o.lit?.map(p => p.map(v => v / 10)) ?? (o.set ? LIT[o.set[0]].map(([u, v]) => [(o.set[1] + u * o.set[3]) / 10, (o.set[2] + v * o.set[4]) / 10]) : LIT[o.name]);      // lit: the places themselves, in tenths (simple harbours: tools/simple_ports.py); set: a harbour's picture, the settlement that stands in it and where, in tenths (PORTS in src/board.js)
  // l: the lights' canvas, land: the finished ground, H canvas pixels of l for one of land; W a field in pixels of land
  // homes [{ name, set, pic, x, y, w, h, m, z, town }]: the picture of the windows of each, where it lies on land (m: turned and bent first) and how large things are there
  function* lay(l, { land, H, W, homes = [] }) {
    const q = l.getContext('2d'), side = Math.ceil(W * H * GLOW.town[0] * 2.4) + 4, work = document.createElement('canvas'), g = work.getContext('2d'); work.width = work.height = side; q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1;
    try {
      const lie = o => { const m = o.m || [1, 0, 0, 1, 0, 0]; return { m, at: ([i, j]) => { const x = o.x + i * o.w, y = o.y + j * o.h; return [(m[0] * x + m[2] * y + m[4]) * H, (m[1] * x + m[3] * y + m[5]) * H]; } }; };
      q.globalCompositeOperation = 'lighter'; for (const o of homes) { const { m, at } = lie(o), r = W * H * o.z * PANE; q.save(); q.beginPath(); for (const p of lit(o).slice(1)) { const [x, y] = at(p); q.rect(x - r, y - r, 2 * r, 2 * r); } q.clip(); q.scale(H, H); q.transform(...m); q.drawImage(o.pic, o.x, o.y, o.w, o.h); q.restore(); }
      q.globalCompositeOperation = 'destination-over'; for (const o of homes) {
        const [x, y] = lie(o).at(lit(o)[0]), [wide, deep, strong] = GLOW[o.town ? 'town' : 'village'], u = W * H * o.z, rx = u * wide, ry = u * deep, x0 = Math.max(0, Math.floor(x - rx)), y0 = Math.max(0, Math.floor(y - ry)), w = Math.min(side, l.width - x0, Math.ceil(x + rx) - x0), h = Math.min(side, l.height - y0, Math.ceil(y + ry) - y0); if (!(w > 0 && h > 0)) continue;
        const ground = () => g.drawImage(land, x0 / H, y0 / H, w / H, h / H, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; ground(); for (const [how, dye] of [['multiply', WARM], ['source-over', AMBER]]) { g.globalCompositeOperation = how; g.fillStyle = dye; g.fillRect(0, 0, w, h); } g.globalCompositeOperation = 'destination-in'; ground();
        const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [k, v] of FADE) r.addColorStop(k, `rgba(0,0,0,${v * strong})`); g.setTransform(rx, 0, 0, ry, x - x0, y - y0); g.fillStyle = r; g.fillRect(-2 * W, -2 * W, 4 * W, 4 * W); q.drawImage(work, 0, 0, w, h, x0, y0, w, h); yield l;
      }
    } finally { q.restore(); work.width = work.height = 0; }
  }
  root.OstojaGlow = { lay };
})(globalThis);
