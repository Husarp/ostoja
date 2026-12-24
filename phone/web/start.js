// Starts the app on the phone: loads the pictures, mounts the app on the whole screen and connects it with Android
// (Back button, sharing, updates). In a browser the same page works without the Android parts.
(() => {
  const SERVER = 'https://app-relay-ostoja.small-app-relay-90dc22b9.workers.dev';
  const { version, news } = window.BUNDLE, cap = window.Capacitor, android = cap?.getPlatform?.() === 'android', plugin = n => android ? cap.Plugins?.[n] : null, ota = plugin('Ota');
  let app = null; const shown = () => new Promise(ok => { requestAnimationFrame(() => requestAnimationFrame(ok)); setTimeout(ok, 1500); });      // a hidden page draws no frames
  // The shell waits for this word: without it the start counts as failed and the version before comes back.
  const ready = async checkNotices => { if (!ota) return; const { token } = await ota.info(); await ota.appReady({ version, token, checkNotices }); };

  if (window.OstojaBoot.old) {
    window.OstojaBoot.stop('Ta wersja Androida jest za stara', 'Zaktualizuj „Android System WebView” w Sklepie Play i otwórz Ostoję ponownie.');
    ready(false).catch(() => {}); return;
  }

  let store; try { store = window.localStorage; store.getItem('ostoja'); } catch { const m = new Map(); store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }
  const log = OstojaErrors.create({ store, version, screen: () => app?.st.screen || 'start' }).watch(window);
  window.ostojaLog = log;

  // Android's WebView has no share window of its own.
  const share = plugin('Share'); if (share && !navigator.share) try { Object.defineProperty(navigator, 'share', { configurable: true, value: ({ title = '', text = '' }) => share.share({ title, text }) }); } catch { /* the app copies the text instead */ }

  const load = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([n, i]); i.onerror = () => no(new Error(`picture missing: ${n}`)); i.src = `parts/${n}.webp`; });
  const el = document.getElementById('app');

  async function start() {
    const art = Object.fromEntries(await Promise.all(Object.keys(OSTOJA_PARTS).filter(n => !/duze|portret|mewa/.test(n)).map(load)));
    app = window.app = OstojaApp.mount(el, art, { store, log, report: true, connect: onchange => OstojaOnline.create({ url: SERVER, store, onchange }) });
    app.st.version = version;
    if (el.dataset.error) throw new Error(el.dataset.error);
    const page = el.querySelector('.page');
    window.OstojaBack = () => { try { return OstojaPhoneBack.press(app, page); } catch (e) { log.report('back', e); return true; } };
    window.addEventListener('ota-window-insets', () => window.dispatchEvent(new Event('resize')));      // the free part of the screen changed

    if (ota) {
      const updates = OstojaUpdates.create({ ota, app, version, news, keep: store });
      // A game on the screen is never interrupted by an update.
      let safe = null; const calm = () => { const now = app.st.screen !== 'game'; if (now !== safe) { safe = now; ota.setSafeToInterrupt({ safe }).catch(() => {}); } };
      new MutationObserver(calm).observe(page, { attributes: true, attributeFilter: ['data-is'] });
      ota.addListener('updateStateChanged', () => updates.refresh());
      // Holding the version in the settings opens the shell's own screen: logs, limits, back to the stable version.
      let hold = 0; const drop = () => clearTimeout(hold);
      el.addEventListener('pointerdown', e => { drop(); if (e.target.closest('.ver')) hold = setTimeout(() => ota.settings().catch(() => {}), 700); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, drop);
      app.draw(); await shown(); await ready(updates.has); calm();
      updates.refresh();
    } else { app.draw(); await shown(); }
    document.body.dataset.ready = 'yes';
  }
  start().catch(e => {
    document.body.dataset.error = e.message; log.report('start', e);
    if (ota) setTimeout(() => { throw e; });      // the shell hears it and offers the way back
    else window.OstojaBoot.stop('Ostoja nie uruchomiła się', 'Coś poszło nie tak przy wczytywaniu.', 'Spróbuj ponownie');
  });
})();
