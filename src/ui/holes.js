// The camera hole of a phone (a dot, a pill, a notch) and the row of players at the top of the game. The free part of the screen begins under the hole (phone/web/phone.css), and every
// window, heading and button stays in it. Only the row of players may go higher: beside the hole where all of it fits there, else as close under the hole as it can.
// Everything here is in pixels of the design (a phone 314 wide, app.js divides by --u). No drawing and no page, so it can be tested.
(root => {
  const ROW = 38, UNDER = 8, AIR = 6, EDGE = 4;      // the height of the row; its distance from the free part without a hole, from a hole, and from the top of the glass
  // width: of the screen. top: how much of it Android keeps free of the hole. holes: [{ left, right, top, bottom }], none = the shell tells no shapes, then the row stays where it always was.
  // sizes: the widths of the plates; gap: between two of them.
  // Gives y (the top of the row), lift (how much higher than usual, for what stands under it) and, beside a hole, at: { index of a plate: its left edge } for the first plate of each side.
  function row({ width, top, holes = [], sizes = [], gap = 7 }) {
    const plain = top + UNDER, put = (y, at = null) => ({ y, lift: plain - y, at }), l = holes.filter(h => h.right > h.left && h.bottom > 0 && h.top < top).sort((a, b) => a.left - b.left);
    if (!(top > 0) || !l.length) return put(plain);
    const low = Math.max(...l.map(h => h.bottom)), under = Math.min(plain, low + AIR), mid = low - (low - Math.min(...l.map(h => h.top))) / 2;
    const y = Math.max(EDGE, mid - ROW / 2, low - ROW - AIR); if (y >= under || !sizes.length) return put(under);
    // the glass is round in the corners, about as much as the strip with the hole is high: the higher the row, the further from the sides
    const side = Math.max(8, top * .42), parts = []; let x = side; for (const h of l) { parts.push([x, h.left - AIR]); x = Math.max(x, h.right + AIR); } parts.push([x, width - side]);
    const least = Math.min(...sizes), free = parts.filter(([a, b]) => b - a >= least); if (!free.length || free.length > 2) return put(under);
    const long = (a, b) => sizes.slice(a, b).reduce((s, w) => s + w + gap, -gap), n = sizes.length; let best = null;
    for (let k = 0; k <= n; k++) {      // k plates left of the hole, the others right of it; one side alone takes them all
      if (free.length === 1 && k) break; const sides = free.length === 1 ? [[0, n]] : [[0, k], [k, n]], rest = sides.map(([a, b], i) => b > a ? free[i][1] - free[i][0] - long(a, b) : 1e3);
      if (rest.some(r => r < 0)) continue; const even = Math.min(...rest); if (!best || even > best.even) best = { even, at: Object.fromEntries(sides.flatMap(([a, b], i) => b > a ? [[a, free[i][0] + rest[i] / 2]] : [])) };
    }
    return best ? put(y, best.at) : put(under);
  }
  root.OstojaHoles = { row, ROW, UNDER };
})(globalThis);
