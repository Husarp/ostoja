// Everything one hears: short effects, the island's own air (sea and wind, crickets at night) and the music. app.js says what happens, here is how it sounds.
// The sound starts with the first touch (a WebView plays nothing before). Without Web Audio, or when a file does not come, the game goes on in silence.
(root => {
  // The picked variant of every group on the listening page (design/round29/page). Another pick = another letter here, nothing else; the build takes only these files.
  const PICK = {
    menu: 'a',      // music in the menu
    game: 'a',      // music in the game
    day: 'a',       // the island by day
    night: 'a',     // the island at night
    dice: 'a',      // the dice: shake, hits, coming to rest
    build: 'a',     // village, town, road, harbour
    tap: 'a',       // buttons
    turn: 'a',      // my turn
    win: 'a',       // somebody wins
    rest: 'a',      // all the others
  };
  // sound: [group, takes, loudness]. File: snd/<group>-<letter>-<sound>-<take>.ogg; music and air: snd/<group>-<letter>.ogg. In this order they are loaded.
  const SOUNDS = {
    tap: ['tap', 3, .8], open: ['rest', 2, .8], close: ['rest', 2, .7], no: ['rest', 2, .8],
    shake: ['dice', 2, .7], hit: ['dice', 4, 1], settle: ['dice', 3, .7], card: ['rest', 4, .7], away: ['rest', 3, .7],
    village: ['build', 2, 1], stone: ['build', 4, .7], tower: ['build', 2, 1], road: ['build', 2, .8], pat: ['build', 2, .8], harbour: ['build', 2, .9],
    turn: ['turn', 1, .8], offer: ['rest', 1, .8], deal: ['rest', 2, .9], market: ['rest', 1, .8], buy: ['rest', 2, .8], play: ['rest', 1, .8], award: ['rest', 1, .8], join: ['rest', 1, .8], win: ['win', 1, .9], draw: ['rest', 1, .9],
  };
  const PERIOD = 24, OVER = 2.5, VOICES = 14, FAR = 5, GAP = .03;      // seconds after which the air repeats; how long the end of a piece of music rings into its next beginning (made so in the files); most sounds at once, and those of the others among them; two of the same kind closer than this are one
  const MUSIC = 1, AIR = 1, level = v => (v / 10) ** 1.3;      // the files themselves are made as loud as they should be next to each other
  // What is heard while a piece arrives (src/ui/placing.js): [when in ms at full speed, sound, loudness, how long].
  const BEATS = {
    village: [[330, 'village']], port: [[290, 'harbour'], [460, 'harbour', .8]], road: [[40, 'road', 1, 540], [600, 'pat']],
    town: [[90, 'stone', .7], [200, 'stone', .85], [310, 'stone', .9], [430, 'stone', 1], [745, 'tower']], walls: [[90, 'stone', .8], [180, 'stone', .9], [270, 'stone', 1], [625, 'tower']],
  };
  const file = (group, what = '', take = 0) => { const n = `${group}-${PICK[group]}${what && `-${what}-${take}`}.ogg`; return root.OSTOJA_SND?.[n] || `snd/${n}`; };      // OSTOJA_SND: the review page carries them inside

  // When the dice of a baked throw strike the table or each other, and how hard: a sudden change of their flight. [ms at full speed, 0..1]
  const blows = new WeakMap(), hits = th => {
    if (!blows.has(th)) {
      const F = th.f, l = []; for (const d of [0, 1]) for (let k = 2; k < F.length; k++) { const hard = Math.hypot(...[0, 1, 2].map(i => F[k][d][i] - 2 * F[k - 1][d][i] + F[k - 2][d][i])) * 60; if (hard > 1.2) l.push([k - 1, hard]); }
      l.sort((a, b) => a[0] - b[0]); const out = []; for (const [k, hard] of l) { const was = out.at(-1); if (was && k - was[0] < 3) was[1] = Math.max(was[1], hard); else out.push([k, hard]); }
      blows.set(th, out.map(([k, hard]) => [k * 950 / 60, Math.min(1, hard / 12)]));
    } return blows.get(th);
  };

  let live = null;      // one app sounds at a time (the review page has many)
  // set(): { all, music, fx }, read anew at every sound
  function create({ set, log }) {
    let ctx = null, none = false, asleep = false, over = false, told = false, bus = null, want = { music: null, night: null }, wake = 0; const ready = new Map(), last = new Map(), when = new Map(), voices = new Set(), songs = {}, air = {};
    const fault = e => { if (!told) log?.report('sound', e instanceof Error ? e : new Error(String(e))); told = true; };      // said once
    const safe = f => { try { return f(); } catch (e) { fault(e); } }, on = kind => !over && set().all && set()[kind] > 0, slide = (p, v, s = .08) => { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(v, ctx.currentTime, s); };
    const get = async src => { try { const r = await root.fetch(src); if (!r.ok) throw new Error(`${src}: ${r.status}`); return await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { if (!over) fault(e); return null; } };

    function start() {
      const C = root.AudioContext || root.webkitAudioContext; if (!C) { none = true; return; } ctx = new C();
      const gain = to => { const g = ctx.createGain(); g.gain.value = 0; g.connect(to); return g; }, press = ctx.createDynamicsCompressor(), trim = ctx.createGain(); press.threshold.value = -12; press.knee.value = 6; press.ratio.value = 12; press.attack.value = .002; press.release.value = .18; trim.gain.value = .535; press.connect(trim); trim.connect(ctx.destination);      // many at once are pressed together instead of crackling; trim takes back what a browser adds by itself (measured: 1.87 times)
      bus = { fx: gain(press), air: gain(press), music: gain(ctx.destination) }; (async () => { for (const [k, [group, takes]] of Object.entries(SOUNDS)) for (let n = 1; n <= takes; n++) { const b = await get(file(group, k, n)); if (over) return; if (b) ready.set(k, [...ready.get(k) || [], b]); } })();      // one after the other, nothing waits for them
    }
    // ---- one effect. at: in how many ms; loud 0..1; long: cut after so many ms; far: of another player
    function fx(name, { at = 0, loud = 1, long = 0, far = false } = {}) {
      if (!ctx || asleep || !on('fx')) return; safe(() => {
        const takes = ready.get(name), t = ctx.currentTime + at / 1000; if (!takes || Math.abs(t - (when.get(name) ?? -9)) < GAP) return;
        if (far && [...voices].filter(v => v.far).length >= FAR) return; if (voices.size >= VOICES) { const [old] = [...voices].sort((a, b) => b.far - a.far || a.t - b.t); voices.delete(old); old.s.stop(); }
        const was = last.get(name), all = takes.map((_, i) => i).filter(i => i !== was || takes.length === 1), i = all[Math.floor(Math.random() * all.length)], s = ctx.createBufferSource(), g = ctx.createGain(), v = { s, far, t }; when.set(name, t); last.set(name, i);
        const high = loud * SOUNDS[name][2] * (.88 + Math.random() * .12); s.buffer = takes[i]; s.playbackRate.value = SOUNDS[name][1] > 1 ? .96 + Math.random() * .08 : 1; g.gain.setValueAtTime(high, t); if (long) { g.gain.setValueAtTime(high, t + long / 1000 * .8); g.gain.linearRampToValueAtTime(0, t + long / 1000); }
        s.connect(g); g.connect(bus.fx); voices.add(v); s.onended = () => { voices.delete(v); g.disconnect(); }; s.start(t); if (long) s.stop(t + long / 1000 + .02);
      });
    }
    const beats = (kind, rate = 1, o = {}) => { for (const [at, name, loud = 1, long = 0] of BEATS[kind] || []) fx(name, { ...o, at: at / rate, loud: loud * (o.loud ?? 1), long: long / rate }); };
    function dice(th, rate = 1, o = {}) {      // the throw th as it is seen; of the others only the hard blows
      const k = o.loud ?? 1; if (!o.far) fx('shake', { ...o, long: 330 / rate }); for (const [at, hard] of o.far ? [...hits(th)].sort((a, b) => b[1] - a[1]).slice(0, 3) : hits(th)) fx(hard > .3 ? 'hit' : 'settle', { ...o, at: at / rate, loud: k * (.35 + .65 * hard) });
    }

    // ---- the music: two players for each piece, the next beginning comes in while the end still rings
    function song(name) {
      return songs[name] ??= { at: 0, two: [0, 1].map(i => { const a = new root.Audio(file(name)); a.preload = 'auto'; ctx.createMediaElementSource(a).connect(songGain(name)); a.addEventListener('error', () => { if (!over) fault(new Error(`${file(name)}: not played`)); }); a.addEventListener('timeupdate', () => { const s = songs[name], left = a.duration - a.currentTime - OVER; if (s?.two[s.at] !== a || s.next || a.paused || !(left < .5)) return; s.next = setTimeout(() => { s.next = 0; if (a.paused && !a.ended || s.two[s.at] !== a) return; s.at = 1 - i; roll(name); }, Math.max(0, left * 1000)); }); return a; }) };
    }
    const gains = {}, songGain = name => gains[name] ??= (() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(bus.music); return g; })();
    const roll = name => { const s = songs[name], a = s.two[s.at]; if (a.ended || a.duration - a.currentTime < OVER) a.currentTime = 0; a.play()?.catch?.(() => {}); };      // refused before a touch: the next one tries again
    function music() {
      const name = !asleep && on('music') && ctx.currentTime >= wake ? want.music : null; for (const [k, s] of Object.entries(songs)) if (k !== name) { slide(gains[k].gain, 0, .35); clearTimeout(s.off); const quiet = () => s.two.forEach(a => a.pause()); if (asleep) quiet(); else s.off = setTimeout(quiet, 1600); s.off?.unref?.(); }
      if (!name) return; const s = song(name); clearTimeout(s.off); slide(gains[name].gain, 1, .5); if (s.two.every(a => a.paused)) roll(name);
    }
    // ---- the air of the island: day and night are always both there, only their loudness changes
    function breeze() {
      const n = want.night; if (n === null && !air.day) return;
      for (const [k, v] of [['day', n === null ? 0 : Math.cos(n * Math.PI / 2)], ['night', n === null ? 0 : Math.sin(n * Math.PI / 2)]]) {
        const a = air[k] ??= (() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(bus.air); get(file(k)).then(b => { if (!b || over) return; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .25; s.loopEnd = .25 + PERIOD; s.connect(g); s.start(); }); return g; })(); slide(a.gain, v, .7);
      }
    }
    // What the screen is now: music = which piece; night = 0 (day) to 1, null: not on the island; wait = seconds of quiet before the music (after a win)
    let was = ''; function scene(next) { const { music: m, night, wait = 0 } = next; if (ctx && wait && m !== want.music) { wake = ctx.currentTime + wait; const t = setTimeout(update, wait * 1000 + 60); t.unref?.(); } want = { music: m, night }; const now = [m, night?.toFixed(2), JSON.stringify(set())].join(); if (now !== was) { was = now; update(); } }
    function update() {      // the settings, heard at once
      if (!ctx || over) return; safe(() => { const s = set(); slide(bus.fx.gain, on('fx') ? level(s.fx) : 0); slide(bus.air.gain, on('fx') ? level(s.fx) * AIR : 0); slide(bus.music.gain, on('music') ? level(s.music) * MUSIC : 0); breeze(); music(); });
    }
    function touch() {      // a finger: from now on there may be sound
      if (over || none) return; if (live !== me) { live?.rest(true); live = me; asleep = !!root.document?.hidden; } safe(() => { if (!ctx) { try { start(); } catch (e) { none = true; throw e; } if (none) return; } else if (ctx.state === 'running') return; if (!asleep) ctx.resume?.()?.catch?.(() => {}); update(); });
    }
    function rest(yes) { if (!yes && live !== me) return; asleep = yes; if (!ctx || over) return; safe(() => { if (yes) { music(); ctx.suspend()?.catch?.(() => {}); } else { ctx.resume()?.catch?.(() => {}); update(); } }); }      // the app went to the background, or came back
    function end() { if (over) return; over = true; if (live === me) live = null; safe(() => { for (const s of Object.values(songs)) { clearTimeout(s.off); s.two.forEach(a => { a.pause(); a.removeAttribute?.('src'); }); } ctx?.close?.()?.catch?.(() => {}); }); }
    const me = { fx, beats, dice, scene, update, touch, rest, end, state: () => ({ on: !!ctx && !none, state: ctx?.state, asleep, voices: voices.size, ready: ready.size, music: want.music, playing: Object.entries(songs).filter(([, s]) => s.two.some(a => !a.paused)).map(([k]) => k), faults: told }) }; return me;
  }
  root.OstojaSound = { create, hits, file, PICK, SOUNDS, BEATS };
})(globalThis);
