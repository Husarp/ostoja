// The camera hole of a phone (a dot, two dots, a pill, a notch; in the middle or in a corner, of any size) and the row of players at the top of the game. The free part of the screen begins under the hole
// (phone/web/phone.css), and every window, heading and button stays in it. Only the row of players goes a little higher: as close under the hole as it can.
// Not beside a hole in a corner either: whoever is on turn stands in the middle of the screen and the others on both sides, with other names after every turn, so the row would jump up and down.
// Everything here is in pixels of the design (a phone 314 wide, app.js divides by --u). No drawing and no page, so it can be tested.
(root => {
  const UNDER = 8, AIR = 6, EDGE = 60;      // the distance of the row from the free part of the screen, and from a hole; a hole that begins lower than EDGE is not at the top of the screen
  // top: how much of the screen Android keeps free of the hole. holes: [{ left, right, top, bottom }], none = the shell tells no shapes, then the row stays where it always was.
  // Gives y (the top of the row) and lift (how much higher than usual, for what stands under it; below 0 where the hole reaches lower than the phone says).
  function row({ top, holes = [] }) {
    const plain = top + UNDER, l = holes.filter(h => h.right > h.left && h.bottom > 0 && h.top < EDGE), y = l.length ? Math.max(...l.map(h => h.bottom)) + AIR : plain; return { y, lift: plain - y };
  }
  root.OstojaHoles = { row, UNDER };
})(globalThis);
