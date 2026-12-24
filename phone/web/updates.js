// Updates as the player sees them: turns the state of the Android shell (com.husarp.ota) into the app's own notice
// (st.upd in src/ui/app.js) and the taps on it into calls of the shell. It works only when the app gives its notice out
// (app.offer and app.drawBar, see NEEDS.md); without that the shell shows its own plain notices and this file does nothing
// but open them.
(root => {
  const parts = v => String(v || '').split('.').map(Number);
  const newer = (a, b) => { const x = parts(a), y = parts(b); if (!a || !b || x.some(isNaN) || y.some(isNaN)) return false; for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  const FAILED = /^(Download failed|(?:Shell |Android app )?Update processing failed|Install failed|(?:Android )?App install failed|Restart failed|Could not apply)|Not enough storage/i;
  const failure = info => [info.status, info.shellStatus].find(s => FAILED.test(s || '')) || '';
  const same = (a, b) => !!a && !!b && a.channel === b.channel && a.version === b.version;

  // What the shell has now: { channel, phase, version, size, versionCode, webVersion, transfer } or null.
  // web = only the game's files; shell = the whole Android app; combined = both at once.
  function current(info) {
    if (!info || info.trial) return null;
    const is = (channel, phase, o) => ({ channel, phase, version: o.version, size: o.size, versionCode: o.versionCode, webVersion: o.webVersion, transfer: o.transfer || null });
    if (info.combined) return is('combined', info.combined.phase, info.combined);
    const app = o => o && o.versionCode > info.runningShellVersionCode, web = o => o && newer(o.version, info.webVersion);
    if (info.installingVersion) return is(info.installingChannel || 'web', 'installing', { version: info.installingVersion });
    if (info.shellDownloading && info.shellDownloadVersion) return is('shell', 'downloading', { version: info.shellDownloadVersion, versionCode: info.shellDownloadVersionCode, transfer: info.shellTransfer });
    if (info.busy !== false && newer(info.webDownloadVersion, info.webVersion)) return is('web', 'downloading', { version: info.webDownloadVersion, transfer: info.webTransfer });
    if (app(info.shellReady)) return is('shell', 'ready', info.shellReady);
    if (web(info.staged)) return is('web', 'ready', info.staged);
    if (app(info.shellAvailable)) return is('shell', 'available', info.shellAvailable);
    if (web(info.available) && !info.available.needsShell) return is('web', 'available', info.available);
    return null;
  }

  // How the check asked for at `since` ended: 'checking', 'failed' or 'done'.
  function checked(info, since, now) {
    const all = [info.updateChecks?.web, info.updateChecks?.shell].filter(Boolean);
    if (/^Checking/.test(info.status || '') || /^Checking/.test(info.shellStatus || '') || all.some(c => c.checking)) return 'checking';
    // Offline the shell records no attempt: then the check is over when it is no longer busy.
    if (!all.some(c => Math.max(c.lastAttemptAt || 0, c.lastSuccessAt || 0) > since)) return info.busy === false && now - since > 3000 ? 'failed' : 'checking';
    return all.some(c => c.error || c.code) ? 'failed' : 'done';
  }

  const mb = bytes => Math.max(.1, Math.round((bytes || 0) / 1e5) / 10), NO_FILE = 'Nie udało się pobrać', NO_ANSWER = 'Nie udało się sprawdzić';

  function create({ ota, app, version, news = [], keep, now = Date.now, every = (f, ms) => setInterval(f, ms), stop = t => clearInterval(t) }) {
    const { st, DO, offer } = app, has = !!offer && typeof app.drawBar === 'function', call = f => Promise.resolve().then(f), box = f => { try { return f(); } catch { return null; } };
    if (!has) {      // the shell's own notices do the work; the app's button opens the shell's screen, which checks at once
      DO.update = () => { call(() => ota.check()).catch(() => {}); call(() => ota.settings()).catch(() => {}); };
      return { refresh: () => Promise.resolve(), has, end() {} };
    }
    let hidden = '', asked = 0, manual = false, last = null, timer = null, busy = false, again = false, ended = false;
    let mine = null;      // a download the player started: { old: the failure the shell already showed then, until, begun }

    const step = (s, why = '') => { const o = st.upd; if (o.step === s && (o.why || '') === why) return false; o.step = s; o.why = why; return true; };
    function put(i) { offer.version = i.channel === 'combined' && i.webVersion ? i.webVersion : i.version; const size = i.transfer?.total > 0 ? i.transfer.total : i.size; if (size > 0) offer.mb = mb(size); }
    function look(info) {      // the shell's state -> the notice; true when it changed
      const o = st.upd, item = current(info), broken = failure(info), idle = !item || item.phase === 'available';
      if (item) { last = item; put(item); }
      if (mine) {
        if (!broken) mine.old = '';
        if (!idle) mine.begun = true;
        const failed = idle && (broken && broken !== mine.old || now() > mine.until);
        if (failed) { mine = null; return step('failed', NO_FILE); }
        if (idle) return false;      // the shell has not started yet
        if (item.phase !== 'downloading') mine = null;
      }
      if (!item) {
        const c = asked ? checked(info, asked, now()) : '';
        if (c === 'checking' && now() - asked < 45000) return step('check');
        if (c) { asked = 0; return c === 'done' ? step('latest') : step('failed', NO_ANSWER); }
        return ['failed', 'latest'].includes(o.step) ? false : step(null);
      }
      asked = 0;
      if (item.phase === 'downloading') { o.at = Math.min(offer.mb, (item.transfer?.done || 0) / 1e6); o.speed = (item.transfer?.speed || 0) / 1e6; return step('load'); }
      if (item.phase === 'installing') return false;
      if (item.phase === 'available' && o.step === 'failed') return false;
      return step(hidden === item.version || !st.auto && !manual ? null : item.phase === 'ready' ? 'ready' : 'new');
    }
    function watch() { const on = !!mine || ['load', 'check'].includes(st.upd.step); if (on && !timer) timer = every(refresh, 250); else if (!on && timer) { stop(timer); timer = null; } }
    function show(info) { if (['news', 'restart'].includes(st.upd.step)) return; const changed = look(info); if (changed) app.draw(); else if (st.upd.step === 'load') app.drawBar(); watch(); }
    async function refresh() {
      if (ended) return; if (busy) { again = true; return; } busy = true;
      try { do { again = false; const info = await ota.getState(); if (!ended) show(info); } while (again && !ended); } catch { /* the next event asks again */ } finally { busy = false; }
    }
    const both = i => ({ versionCode: i.versionCode, webVersion: i.webVersion });

    Object.assign(DO, {
      update() { asked = now(); hidden = ''; manual = true; step('check'); watch(); call(() => ota.check()).then(refresh, () => { asked = 0; step('failed', NO_ANSWER); app.draw(); watch(); }); },
      load() {
        const i = last; if (!i) return DO.update(); st.upd.at = 0; st.upd.speed = 0; step('load'); mine = { old: null, until: now() + 8000 };
        call(() => ota.getState()).then(s => { if (mine) mine.old = failure(s); }).then(() => i.channel === 'combined' ? ota.downloadCombined(both(i)) : i.channel === 'shell' ? ota.downloadShell({ downloadOnly: true }) : ota.download({ downloadOnly: true }))
          .then(refresh, () => { mine = null; step('failed', NO_FILE); app.draw(); watch(); });
        watch();
      },
      retry() { if (st.upd.why === NO_FILE) DO.load(); else DO.update(); },
      install() {
        const i = last; if (!i) return; st.sheet = null; st.screen = 'menu';      // never out of the middle of a game: it waits, stored, behind the menu
        if (i.channel === 'web') step('restart');
        call(() => ota.setSafeToInterrupt({ safe: true })).then(() => i.channel === 'web' ? ota.restart() : i.channel === 'combined' ? ota.installCombined(both(i)) : ota.installShell())
          .then(refresh, () => { if (st.upd.step === 'restart') st.upd.step = null; refresh(); });
      },
      later() { if (st.upd.step !== 'news') { hidden = last?.version || ''; manual = false; } st.upd.step = null; refresh(); },      // closed: quiet until the app starts again
      github() { call(() => ota.openReleases()).catch(() => {}); },
    });
    // Settings, Aplikacja: "Sprawdzaj aktualizacje". Off: nothing is offered and nothing is downloaded by itself.
    const AUTO = 'ostoja.updates', set = DO.set;
    st.auto = box(() => keep.getItem(AUTO)) !== 'no';
    DO.set = v => { const was = st.auto; set(v); if (st.auto === was) return; box(() => keep.setItem(AUTO, st.auto ? 'yes' : 'no')); call(() => ota.setUpdateSettings({ smallFixes: st.auto, shellUpdates: st.auto })).catch(() => {}); refresh(); };

    // What is new: once, on the first start of a newer version. The notes travel inside the version itself.
    const SEEN = 'ostoja.seen', seen = box(() => keep.getItem(SEEN));
    if (seen !== version) box(() => keep.setItem(SEEN, version));
    if (newer(version, seen) && news.length) { offer.version = version; offer.news = news; st.upd.step = 'news'; }
    return { refresh, has, end() { ended = true; if (timer) stop(timer); } };
  }
  root.OstojaUpdates = { create, current, checked, newer };
})(globalThis);
