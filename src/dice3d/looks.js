// The dice that were picked (dice page, 2026-12-24), in the order of the settings. The looks themselves are in styles/ (from design/round22/dice/src/styles).
// up: how far the raised pips stand out of a side; body: light, middle, dark and outline of the edges when the throw is painted without WebGL; live: glows from inside.
// clear: one looks into it, so every point costs the phone more: while it flies it is drawn less sharp, and the settings say that it asks more of the phone (point 132).
// locked: not shown anywhere yet; a later idea may keep some looks closed until they are won.
export const LOOKS = [
  { id: 'malachite', r: .12, up: .034, body: ['#f4d88c', '#b98a34', '#6b4a16', '#3a270b'], locked: false },
  { id: 'crystal', clear: true, r: .10, up: 0, body: ['#fbfdf0', '#d3dec6', '#93a58f', '#4c5a4e'], locked: false },
  { id: 'sea', clear: true, r: .16, up: .042, body: ['#a6ecd2', '#3f9f85', '#175847', '#0d3a30'], locked: false },
  { id: 'enamel', r: .115, up: .034, body: ['#f4d88c', '#b98a34', '#6b4a16', '#2a1d10'], locked: false },
  { id: 'ember', r: .10, up: 0, body: ['#5a5250', '#2c2624', '#120d0c', '#080505'], locked: false },
  { id: 'porcelain', r: .15, up: 0, body: ['#fdf0cf', '#d8c08c', '#8a7347', '#4d4230'], locked: false },
  { id: 'lantern', clear: true, r: .12, up: .040, body: ['#f7dc90', '#bd8d35', '#6b4a16', '#3a270b'], locked: false },
  { id: 'plain', r: .11, up: 0, body: ['#ffffff', '#e4e2db', '#a9a79f', '#55534c'], locked: false },      // the ordinary ones (play review of 0.2.0)
];
export const DEFAULT = 'malachite', lookOf = id => LOOKS.find(l => l.id === id) || LOOKS[0];
