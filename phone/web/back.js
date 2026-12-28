// The phone's Back button. It closes what is open, asks before a game is left, and never makes a move in the game.
// Returns false only in the menu: then the app goes to the background (MainActivity).
(root => {
  // These windows wait for the player's answer: closing them is a move (skip, refuse), so Back opens the game menu over them.
  const ANSWERS = ['market', 'offer', 'discard', 'cover'];
  function press(app, page, open = root.document?.querySelector('dialog[open]')) {
    if (open) { if (!open.classList.contains('ota-setup')) open.close(); return true; }      // the first question waits for an answer (updates.js)
    const { st, DO } = app, playing = st.screen === 'game', g = playing ? st.game : null;
    if (page?.querySelector('[data-a^="letin:"]')) return true;      // somebody asks to come into the room: that window has its own answers
    if (st.sheet === 'hello' && st.greeted) { DO.ungreet(); app.draw(); return true; }
    if (st.sheet === 'hello') return false;      // the language question of the first start: Back leaves the app, and it is asked again
    if (g?.lesson && playing && st.sheet === 'settings') { DO.close(); app.draw(); return true; }
    if (g?.lesson && playing && !['name', 'report'].includes(st.sheet)) { DO[st.sheet === 'unlearn' ? 'relearn' : 'unlearn'](); app.draw(); return true; }      // the tutorial: Back is its "Skip", asked first
    if (st.sheet) {
      // one step back, to the window it was opened from
      if (app.back?.()) { /* the report: its small window first, then the settings */ }
      else if (st.sheet === 'news' && st.aback) DO.sheet('settings');
      else if (['settings', 'stats'].includes(st.sheet) && st.screen === 'menu' && page?.querySelector('[data-a="sheet:mgear"]')) DO.sheet('mgear');
      else if (st.sheet === 'fault' || !playing) DO.close();
      else if (ANSWERS.includes(st.sheet) || ['settings', 'stats', 'giveup', 'quit', 'moves'].includes(st.sheet)) DO.sheet('pause');
      else if (st.sheet === 'tale') DO.sheet('tales');
      else DO.close();      // my points and my harvest too: they are opened from the bar, not from the menu
    } else if (playing && g?.s?.over) DO.toresult();      // looking at the island after the end
    else if (playing) {
      const m = g?.mode;
      if (g?.cards?.length) DO.next();      // what waits for a tap
      else if (m && !g.opening && m.kind !== 'zlodziej') DO.stop();
      else if (g?.port) DO.noport();
      else DO.sheet('pause');
    } else if (st.screen === 'result') DO.home();
    else if (st.screen === 'menu') return false;
    else {
      const back = page?.querySelector('.hd [data-a]');      // every other screen has its own arrow
      if (back) { back.click(); return true; }
      DO.go('menu');
    }
    app.draw();
    return true;
  }
  root.OstojaPhoneBack = { press };
})(globalThis);
