// The light of the villages and towns at night: from the hills above, as one sees towns from very high up. Over every home lies one faint warm glow, larger and stronger over a town.
// This layer lights homes and occupied harbours.
// The glow is the ground's own daylight colours with some amber in them, laid softly over the dark ones, so a red roof stays red. All of it is one picture of the lights (src/board.js), painted with the board; the hour only sets how much of that shows (OstojaScene.lamps).
// Glows may be laid in any order, the sum is the same: each point always shows the same colour, only more of it. So a part that is painted anew fits the rest without a seam. A glow ends inside the box that is painted anew for its house (src/ui/placing.js, around() in src/ui/view.js).
(root => {
  const WARM = 'rgb(255,222,176)', AMBER = 'rgba(255,186,92,.42)', GLOW = { village: [.20, .13, .34], town: [.32, .20, .46] }, FADE = [[0, 1], [.2, .84], [.42, .46], [.65, .16], [.85, .035], [1, 0]];      // GLOW: how wide and deep in fields, how strong in the middle
  const CENTRE = { wies1: [.52, .5], wies2: [.49, .5], wies3: [.51, .5],
    miasto0: [.5, .6], miasto1: [.5, .62], miasto2: [.5, .68], miasto3: [.5, .62] };
  const centre = o => {      // Harbour positions are in tenths of the harbour sprite.
    if (o.lit) return o.lit[0].map(v => v / 10);
    if (!o.set) return CENTRE[o.name];
    const [name, x, y, w, h] = o.set, [u, v] = CENTRE[name];
    return [(x + u * w) / 10, (y + v * h) / 10];
  };
  // l: the lights canvas, land: the finished ground, H: scale from land to l, W: a field in pixels of land.
  // Homes carry sprite bounds and an optional transform so each glow follows the painted piece.
  function* lay(l, { land, H, W, homes = [] }) {
    const q = l.getContext('2d'), side = Math.ceil(W * H * GLOW.town[0] * 2.4) + 4, work = document.createElement('canvas'), g = work.getContext('2d'); work.width = work.height = side; q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1;
    try {
      const at = o => { const m = o.m || [1, 0, 0, 1, 0, 0], [u, v] = centre(o), x = o.x + u * o.w, y = o.y + v * o.h; return [(m[0] * x + m[2] * y + m[4]) * H, (m[1] * x + m[3] * y + m[5]) * H]; };
      q.globalCompositeOperation = 'destination-over'; for (const o of homes) {
        const [x, y] = at(o), [wide, deep, strong] = GLOW[o.town ? 'town' : 'village'], u = W * H * o.z, rx = u * wide, ry = u * deep, x0 = Math.max(0, Math.floor(x - rx)), y0 = Math.max(0, Math.floor(y - ry)), w = Math.min(side, l.width - x0, Math.ceil(x + rx) - x0), h = Math.min(side, l.height - y0, Math.ceil(y + ry) - y0); if (!(w > 0 && h > 0)) continue;
        const ground = () => g.drawImage(land, x0 / H, y0 / H, w / H, h / H, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; ground(); for (const [how, dye] of [['multiply', WARM], ['source-over', AMBER]]) { g.globalCompositeOperation = how; g.fillStyle = dye; g.fillRect(0, 0, w, h); } g.globalCompositeOperation = 'destination-in'; ground();
        const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [k, v] of FADE) r.addColorStop(k, `rgba(0,0,0,${v * strong})`); g.setTransform(rx, 0, 0, ry, x - x0, y - y0); g.fillStyle = r; g.fillRect(-2 * W, -2 * W, 4 * W, 4 * W); q.drawImage(work, 0, 0, w, h, x0, y0, w, h); yield l;
      }
    } finally { q.restore(); work.width = work.height = 0; }
  }
  root.OstojaGlow = { lay };
})(globalThis);
