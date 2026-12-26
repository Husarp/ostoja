// Starts the app on the phone: loads the pictures, mounts the app on the whole screen and connects it with Android
// (Back button, sharing, updates). In a browser the same page works without the Android parts.
(() => {
  const SERVER = 'https://app-relay-ostoja.small-app-relay-90dc22b9.workers.dev';
  const { version, news, releases } = window.BUNDLE, cap = window.Capacitor, android = cap?.getPlatform?.() === 'android', plugin = n => android ? cap.Plugins?.[n] : null, ota = plugin('Ota');
  let app = null; const shown = () => new Promise(ok => { requestAnimationFrame(() => requestAnimationFrame(ok)); setTimeout(ok, 1500); });      // a hidden page draws no frames

  const { say } = window.OstojaBoot;
  if (window.OstojaBoot.old) {
    window.OstojaBoot.stop(say('old'), say('oldNote'));
    // The shell waits for this word (else ota-ui.js says it): without it the start counts as failed and the version before comes back.
    if (ota) ota.info().then(({ token }) => ota.appReady({ version, token })).catch(() => {});
    return;
  }

  let store; try { store = window.localStorage; store.getItem('ostoja'); } catch { const m = new Map(); store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }
  const log = OstojaErrors.create({ store, version, screen: () => app?.st.screen || 'start' }).watch(window);
  window.ostojaLog = log;

  // Android's WebView has no share window of its own.
  const share = plugin('Share'); if (share && !navigator.share) try { Object.defineProperty(navigator, 'share', { configurable: true, value: ({ title = '', text = '' }) => share.share({ title, text }) }); } catch { /* the app copies the text instead */ }

  // With the simple fields the screen may take it easy (only a shell that knows how: the ones up to 0.3.0 do not).
  const calm = plugin('Calm'); if (calm) window.OstojaCalm = on => { calm.set({ on }).catch(() => {}); };

  // Playing with phones side by side: only a shell that has the plugin (0.6.0 and newer); without it the way is not shown.
  const link = plugin('Nearby'), nearby = link ? OstojaNearby.create({ link, store, fault: (place, e) => log.report(`room ${place}`, e) }) : null;

  // "?light" comes from the shell when the last start died: simple fields and nothing got ready ahead, for this once.
  const load = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([n, i]); i.onerror = () => no(new Error(`picture missing: ${n}`)); i.src = `parts/${n}.webp`; });
  const el = document.getElementById('app');

  // The page cannot see its own end; the shell can, and says it at the next start. Once into the error reports.
  const lost = l => { if (!l?.at || store.getItem('ostoja.lost') === String(l.at)) return; store.setItem('ostoja.lost', String(l.at)); log.report('lost', l.text); };

  async function start() {
    const art = Object.fromEntries(await Promise.all(Object.keys(OSTOJA_PARTS).filter(n => !/duze|portret|mewa/.test(n)).map(load)));
    app = window.app = OstojaApp.mount(el, art, { store, log, nearby, report: true, camera: !android, greet: true, easy: /[?&]light\b/.test(location.search), connect: (onchange, lang) => OstojaOnline.create({ url: SERVER, store, onchange, lang }) });
    app.st.version = version; app.st.releases = releases;
    if (ota) ota.info().then(i => { lost(i.lastLoss); if (i.camera === true && OstojaScan.can()) { app.st.camera = true; app.draw(); } }).catch(() => {});      // only a shell that has the permission says so; 0.2.0 and older do not, and there the button stays away
    if (el.dataset.error) throw new Error(el.dataset.error);
    const page = el.querySelector('.page');
    window.OstojaBack = () => { try { return OstojaPhoneBack.press(app, page); } catch (e) { log.report('back', e); return true; } };
    window.addEventListener('ota-window-insets', () => window.dispatchEvent(new Event('resize')));      // the free part of the screen changed

    app.draw(); await shown();
    if (ota) window.ostojaUpdates = OstojaUpdates.create({ app, el, page, version, news, releases });
    document.body.dataset.ready = 'yes';
  }
  start().catch(e => {
    document.body.dataset.error = e.message; log.report('start', e);
    if (ota) setTimeout(() => { throw e; });      // the shell hears it and offers the way back
    else window.OstojaBoot.stop(say('failed'), say('failedNote'), say('again'));
  });
})();
