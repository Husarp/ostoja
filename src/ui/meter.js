// How well this phone keeps up. It only looks at times: frames (while something moves), taps, the painting of an island.
// down(why): too slow for the fine pictures, asked for at most once; ready(): with the simple ones there was room to spare for a good while, said once.
(root => {
  const WINDOW = 2000, BAD = 10_000, HALT = 700, HALTS = 60_000, TAP = 500, LOAD = 8000, GOOD = 15, PLAYED = 180_000;
  // How it ran since the start, for a report the player sends: pictures, their time, the time of late ones, halts
  const seen = { n: 0, ms: 0, late: 0, halts: 0 };
  function make({ down, ready, now = () => performance.now(), fine = true, patient = false, only = false }) {      // only: nothing to decide any more, just count
    let frames = [], span = 0, bad = [], halts = [], taps = [], good = [], over = only; const began = now();
    const fall = why => { if (over || !fine) return; over = true; down?.(why); }, need = patient ? 3 : 2;      // patient: the player chose the fine pictures
    function close() {
      const l = frames.sort((a, b) => a - b), mid = l[l.length >> 1], late = l.reduce((n, x) => n + (x > 50 ? x : 0), 0), t = now(); frames = []; const all = span; span = 0;
      if (mid > 33 || late > all * .25) { bad = [...bad.filter(x => t - x < BAD * (need - 1)), t]; if (bad.length >= need) fall('frames'); }
      if (fine || over) return; good = [...good, l.length > 60 && l[Math.floor(l.length * .95)] <= 20 && l[l.length - 1] <= 100].slice(-GOOD);
      if (good.length === GOOD && good.filter(Boolean).length >= GOOD - 2 && t - began >= PLAYED && taps.filter(x => x > 150).length < 2) { over = true; ready?.(); }
    }
    return {
      frame(ms) { if (ms > 0 && ms < 10_000) { seen.n++; seen.ms += ms; if (ms > 50) seen.late += ms; if (ms >= HALT) seen.halts++; } if (over || !(ms > 0 && ms < 10_000)) return; if (ms >= HALT) { const t = now(); halts = [...halts.filter(x => t - x < HALTS), t]; if (halts.length > 1) return fall('halt'); } frames.push(ms); span += ms; if (span >= WINDOW) close(); },
      tap(ms) { if (over || !(ms >= 0 && ms < 10_000)) return; taps = [...taps, ms].slice(-5); if (taps.filter(x => x > TAP).length > 1) fall('tap'); },
      loaded(ms) { if (ms > LOAD) fall('island'); },
      // A picture that breaks off (the app went away): what was begun does not count
      rest() { frames = []; span = 0; },
    };
  }
  root.OstojaMeter = { make, LOAD, seen };
})(globalThis);
