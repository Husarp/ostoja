// Everything one hears: short effects and the music. app.js says what happens, here is how it sounds.
// The sound starts with the first touch (a WebView plays nothing before). Without Web Audio, or when a file does not come, the game goes on in silence.
(root => {
  // The picked variant of every group (made in design/round29, 37 and 82-sound3). Another pick = another letter here, nothing else; the build takes only these files. Several letters of a piece of music are played one after the other.
  const PICK = {
    menu: 'abc',    // music in the menu: every start of the menu begins with the next one
    game: 'defgh',  // music in the game: five tunes in turn
    dice: 'a',      // the dice: shake, hits, coming to rest
    build: 'h',     // village, town, road, harbour
    tap: 'j',       // buttons, windows, switches, not possible
    turn: 'a',      // my turn
    win: 'a',       // somebody wins
    rest: 'b',      // all the others
  };
  // sound: [group, takes, loudness]. File: snd/<group>-<letter>-<sound>-<take>.ogg; music: snd/<group>-<letter>.ogg. In this order they are loaded.
  const SOUNDS = {
    tap: ['tap', 3, .55], open: ['tap', 2, .6], close: ['tap', 2, .5], flip: ['tap', 2, .55], no: ['tap', 2, .7],
    shake: ['dice', 2, .7], hit: ['dice', 4, 1], settle: ['dice', 3, .7], card: ['rest', 4, .7], away: ['rest', 3, .7],
    village: ['build', 2, 1], hammer: ['build', 4, .9], stone: ['build', 3, .8], chip: ['build', 3, .8], tower: ['build', 2, 1], spade: ['build', 2, .8], gravel: ['build', 2, .7], pat: ['build', 3, .9], pile: ['build', 3, .9], splash: ['build', 2, .7], gate: ['build', 1, .9],
    turn: ['turn', 1, .8], offer: ['rest', 1, .8], deal: ['rest', 2, .9], market: ['rest', 1, .8], buy: ['rest', 2, .8], play: ['rest', 1, .8], award: ['rest', 1, .8], join: ['rest', 1, .8], begin: ['rest', 1, .9], win: ['win', 1, .9], draw: ['rest', 1, .9],
  };
  const PAUSE = { tap: .09, open: .09, close: .09, flip: .09, no: .2, card: .06, hammer: .12 };      // what is heard often never rattles: the shortest time between two of a kind, in seconds (the others: GAP)
  const kindOf = name => SOUNDS[name][0] === 'tap' ? 'ui' : 'fx';      // which slider it belongs to: buttons and windows, or everything that happens in the game
  const OVER = 2.5, VOICES = 14, FAR = 5, GAP = .03, BLOW = 160;      // how long the end of a piece of music rings into its next beginning (made so in the files); most sounds at once, and those of the others among them; two of the same kind closer than this are one; a tool strikes again after so many ms at the earliest
  const MUSIC = 1, level = v => (v / 10) ** 1.3;      // the files themselves are made as loud as they should be next to each other
  // What is heard while a piece arrives (src/ui/placing.js): [when in ms at full speed, sound, loudness, how long].
  const BEATS = {
    village: [[240, 'hammer', .7], [500, 'hammer', .85], [790, 'hammer', 1], [960, 'pile', .7], [1150, 'village', .8]], port: [[290, 'pile'], [310, 'splash'], [560, 'pile', .8], [790, 'pile', 1]], road: [[40, 'spade'], [240, 'gravel'], [460, 'pat', .8], [690, 'pat', 1]],
    town: [[90, 'stone', .9], [300, 'chip', .8], [530, 'chip', 1], [745, 'tower'], [980, 'hammer', .8]], walls: [[80, 'stone', .9], [250, 'chip', .8], [450, 'chip', 1], [625, 'tower'], [880, 'gate']],
  };
  const file = (group, what = '', take = 0, letter = PICK[group][0]) => { const n = `${group}-${letter}${what && `-${what}-${take}`}.ogg`; return root.OSTOJA_SND?.[n] || `snd/${n}`; };      // OSTOJA_SND: the review page carries them inside

  // When the dice of a baked throw strike the table or each other, and how hard: a sudden change of their flight. [ms at full speed, 0..1]
  const blows = new WeakMap(), hits = th => {
    if (!blows.has(th)) {
      const F = th.f, l = []; for (const d of [0, 1]) for (let k = 2; k < F.length; k++) { const hard = Math.hypot(...[0, 1, 2].map(i => F[k][d][i] - 2 * F[k - 1][d][i] + F[k - 2][d][i])) * 60; if (hard > 1.2) l.push([k - 1, hard]); }
      l.sort((a, b) => a[0] - b[0]); const out = []; for (const [k, hard] of l) { const was = out.at(-1); if (was && k - was[0] < 3) was[1] = Math.max(was[1], hard); else out.push([k, hard]); }
      blows.set(th, out.map(([k, hard]) => [k * 950 / 60, Math.min(1, hard / 12)]));
    } return blows.get(th);
  };

  let live = null;      // one app sounds at a time (the review page has many)
  // set(): { all, music, ui, fx }, read anew at every sound
  function create({ set, log, keep }) {      // keep: where the last tune of the menu is remembered
    let ctx = null, none = false, asleep = false, over = false, told = false, bus = null, want = null, wake = 0; const ready = new Map(), last = new Map(), when = new Map(), voices = new Set(), songs = {};
    const fault = e => { if (!told) log?.report('sound', e instanceof Error ? e : new Error(String(e))); told = true; };      // said once
    const safe = f => { try { return f(); } catch (e) { fault(e); } }, on = kind => !over && set().all && set()[kind] > 0, slide = (p, v, s = .08) => { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(v, ctx.currentTime, s); };
    const get = async src => { try { const r = await root.fetch(src); if (!r.ok) throw new Error(`${src}: ${r.status}`); return await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { if (!over) fault(e); return null; } };

    function start() {
      const C = root.AudioContext || root.webkitAudioContext; if (!C) { none = true; return; } ctx = new C();
      const gain = to => { const g = ctx.createGain(); g.gain.value = 0; g.connect(to); return g; }, press = ctx.createDynamicsCompressor(), trim = ctx.createGain(); press.threshold.value = -12; press.knee.value = 6; press.ratio.value = 12; press.attack.value = .002; press.release.value = .18; trim.gain.value = .535; press.connect(trim); trim.connect(ctx.destination);      // many at once are pressed together instead of crackling; trim takes back what a browser adds by itself (measured: 1.87 times)
      bus = { ui: gain(press), fx: gain(press), music: gain(ctx.destination) }; (async () => { for (const [k, [group, takes]] of Object.entries(SOUNDS)) for (let n = 1; n <= takes; n++) { const b = await get(file(group, k, n)); if (over) return; if (b) ready.set(k, [...ready.get(k) || [], b]); } })();      // one after the other, nothing waits for them
    }
    // ---- one effect. at: in how many ms; loud 0..1; long: cut after so many ms; far: of another player
    function fx(name, { at = 0, loud = 1, long = 0, far = false } = {}) {
      const kind = kindOf(name); if (!ctx || asleep || !on(kind)) return; safe(() => {
        const takes = ready.get(name), t = ctx.currentTime + at / 1000; if (!takes || Math.abs(t - (when.get(name) ?? -9)) < (PAUSE[name] ?? GAP)) return;
        if (far && [...voices].filter(v => v.far).length >= FAR) return; if (voices.size >= VOICES) { const [old] = [...voices].sort((a, b) => b.far - a.far || a.t - b.t); voices.delete(old); old.s.stop(); }
        const was = last.get(name), all = takes.map((_, i) => i).filter(i => i !== was || takes.length === 1), i = all[Math.floor(Math.random() * all.length)], s = ctx.createBufferSource(), g = ctx.createGain(), v = { s, far, t }; when.set(name, t); last.set(name, i);
        const high = loud * SOUNDS[name][2] * (.88 + Math.random() * .12); s.buffer = takes[i]; s.playbackRate.value = SOUNDS[name][1] > 1 ? .96 + Math.random() * .08 : 1; g.gain.setValueAtTime(high, t); if (long) { g.gain.setValueAtTime(high, t + long / 1000 * .8); g.gain.linearRampToValueAtTime(0, t + long / 1000); }
        s.connect(g); g.connect(bus[kind]); voices.add(v); s.onended = () => { voices.delete(v); g.disconnect(); }; s.start(t); if (long) s.stop(t + long / 1000 + .02);
      });
    }
    function tick(left) {      // a soft wooden tick made here, no file: the last seconds of my time, the very last three a little firmer
      if (!ctx || asleep || !on('fx')) return; safe(() => { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(1250, t); o.frequency.exponentialRampToValueAtTime(620, t + .03); g.gain.setValueAtTime(left > 3 ? .2 : .32, t); g.gain.exponentialRampToValueAtTime(.001, t + .07); o.connect(g); g.connect(bus.fx); o.onended = () => g.disconnect(); o.start(t); o.stop(t + .08); });
    }
    const beats = (kind, rate = 1, o = {}) => { const was = {}; for (const [at, name, loud = 1] of BEATS[kind] || []) if (!(at / rate - was[name] < BLOW)) { was[name] = at / rate; fx(name, { ...o, at: at / rate, loud: loud * (o.loud ?? 1) }); } };
    function dice(th, rate = 1, o = {}) {      // the throw th as it is seen; of the others only the hard blows
      const k = o.loud ?? 1; if (!o.far) fx('shake', { ...o, long: 330 / rate }); for (const [at, hard] of o.far ? [...hits(th)].sort((a, b) => b[1] - a[1]).slice(0, 3) : hits(th)) fx(hard > .3 ? 'hit' : 'settle', { ...o, at: at / rate, loud: k * (.35 + .65 * hard) });
    }

    // ---- the music: two players for each group. One piece: its next beginning comes in while the end still rings. Several: the next one begins when this one is over
    const tunes = name => [...PICK[name]], again = name => tunes(name).length === 1, load = (name, a, n) => { a.src = file(name, '', 0, tunes(name)[a.tune = n % tunes(name).length]); };
    function song(name) {
      return songs[name] ??= (() => {
        const last = safe(() => keep?.getItem(`ostoja.tune.${name}`)), first = again(name) || !/^\d$/.test(last) ? 0 : +last + 1, s = { at: 0, two: [0, 1].map(i => {
          const a = new root.Audio(); a.preload = 'auto'; load(name, a, first + i); ctx.createMediaElementSource(a).connect(songGain(name)); a.addEventListener('error', () => { if (!over) fault(new Error(`${a.src}: not played`)); });
          a.addEventListener('timeupdate', () => { const left = a.duration - a.currentTime - (again(name) ? OVER : 0); if (s.two[s.at] !== a || s.next || a.paused || !(left < .5)) return; s.next = setTimeout(() => { s.next = 0; if (a.paused && !a.ended || s.two[s.at] !== a) return; next(name); }, Math.max(0, left * 1000)); }); a.addEventListener('ended', () => { if (s.two[s.at] === a) next(name); }); return a;      // ended: the length of the file was not known
        }) }; return s;
      })();
    }
    const gains = {}, songGain = name => gains[name] ??= (() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(bus.music); return g; })();
    const roll = name => { const s = songs[name], a = s.two[s.at]; if (a.ended || a.duration - a.currentTime < (again(name) ? OVER : 0)) a.currentTime = 0; if (!again(name)) safe(() => keep?.setItem(`ostoja.tune.${name}`, a.tune)); a.play()?.catch?.(() => {}); };      // refused before a touch: the next one tries again
    const next = name => { const s = songs[name], old = s.two[s.at]; clearTimeout(s.next); s.next = 0; s.at = 1 - s.at; roll(name); if (!again(name)) { old.pause(); load(name, old, s.two[s.at].tune + 1); } };      // the other player goes on; the first one gets the piece after that
    function music() {
      const name = !asleep && on('music') && ctx.currentTime >= wake ? want : null; for (const [k, s] of Object.entries(songs)) if (k !== name) { slide(gains[k].gain, 0, .35); clearTimeout(s.off); const quiet = () => s.two.forEach(a => a.pause()); if (asleep) quiet(); else s.off = setTimeout(quiet, 1600); s.off?.unref?.(); }
      if (!name) return; const known = songs[name], s = song(name); clearTimeout(s.off); slide(gains[name].gain, 1, .5); if (known && fresh && !again(name)) next(name); else if (s.two.every(a => a.paused)) roll(name); fresh = false;
    }
    // What the screen is now: music = which group; wait = seconds of quiet before the music (after a win)
    let was = '', fresh = false; function scene({ music: m, wait = 0 }) { if (m !== want) fresh = true; if (ctx && wait && m !== want) { wake = ctx.currentTime + wait; const t = setTimeout(update, wait * 1000 + 60); t.unref?.(); } want = m; const now = [m, JSON.stringify(set())].join(); if (now !== was) { was = now; update(); } }
    function update() {      // the settings, heard at once
      if (!ctx || over) return; safe(() => { const s = set(); for (const k of ['ui', 'fx']) slide(bus[k].gain, on(k) ? level(s[k]) : 0); slide(bus.music.gain, on('music') ? level(s.music) * MUSIC : 0); music(); });
    }
    function touch() {      // a finger: from now on there may be sound
      if (over || none) return; if (live !== me) { live?.rest(true); live = me; asleep = !!root.document?.hidden; } safe(() => { if (!ctx) { try { start(); } catch (e) { none = true; throw e; } if (none) return; } else if (ctx.state === 'running') return; if (!asleep) ctx.resume?.()?.catch?.(() => {}); update(); });
    }
    function rest(yes) { if (!yes && live !== me) return; asleep = yes; if (!ctx || over) return; safe(() => { if (yes) { music(); ctx.suspend()?.catch?.(() => {}); } else { ctx.resume()?.catch?.(() => {}); update(); } }); }      // the app went to the background, or came back
    function end() { if (over) return; over = true; if (live === me) live = null; safe(() => { for (const s of Object.values(songs)) { clearTimeout(s.off); s.two.forEach(a => { a.pause(); a.removeAttribute?.('src'); }); } ctx?.close?.()?.catch?.(() => {}); }); }
    const me = { fx, tick, beats, dice, scene, update, touch, rest, end, state: () => ({ on: !!ctx && !none, state: ctx?.state, asleep, voices: voices.size, ready: ready.size, music: want, playing: Object.entries(songs).filter(([, s]) => s.two.some(a => !a.paused)).map(([k]) => k), faults: told }) }; return me;
  }
  root.OstojaSound = { create, hits, file, PICK, SOUNDS, BEATS };
})(globalThis);
