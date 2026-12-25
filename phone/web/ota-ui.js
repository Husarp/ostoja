// The update notice, Settings > Updates and the first-start choice. Looks: ota.css. Decisions: ota-logic.js. Texts: ota-texts.js.
//
// const updates = OtaUI.mount({ version, appName, ... }) returns null outside the Android app.
//   version         version of the running web bundle (version.js)
//   appName         name for the texts
//   notes           array: what is new in this version (optional)
//   language()      'en', 'pl', ...; a language without texts gets the first one
//   texts           { en: { key: 'text' } }: the app's own wording (optional)
//   theme()         { theme: 'dark' | 'light', accent: '#RRGGBB' } for the native notices and screens (optional)
//   canInterrupt()  false while a restart would hurt (a running game, an unsaved form). Meanwhile nothing is asked by a timer either,
//                   so tell updates.changed() when it changes
//   screenReady     promise: the first screen is drawn and its data loaded. Only then the bundle counts as working
//   showSettings()  opens the screen that holds the panel
//   onWhatsNew()    the app's own "what's new" screen (optional; without it a small window opens)
//   storage         prefix of the localStorage keys, 'ota.' by default
// updates.renderSettings(element)   draws the panel into the app's settings screen
// updates.settingsClosed()          the user left that screen
// updates.changed()                 language, theme or canInterrupt() changed
// updates.setupDone                 promise: the first-start question is answered (ask your own questions after it)
(function () {
  const L = window.OtaLogic;
  const events = ['updateStateChanged', 'updateAvailable', 'updateStaged', 'updated', 'rolledBack', 'shellUpdateReady', 'updateSettingsChanged'];
  const icons = {
    download: '<path d="M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4"/>',
    ready: '<path d="m5 12 4 4L19 6"/>',
    installing: '<path d="M20 11a8 8 0 1 0-2 6m2-12v6h-6"/>',
    rollback: '<path d="M9 5l-5 5 5 5m-5-5h10a5 5 0 0 1 0 10"/>',
    warning: '<path d="M12 5v9m0 4h.01"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const icon = name => `<svg class="ota-icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name] || ''}</svg>`;
  const esc = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };
  const setMarkup = (element, markup) => { if (element.otaMarkup !== markup) { element.otaMarkup = markup; element.innerHTML = markup; } };

  function mount(options) {
    const capacitor = window.Capacitor;
    const ota = capacitor && capacitor.getPlatform() === 'android' && capacitor.Plugins && capacitor.Plugins.Ota;
    return ota ? start(ota, options) : null;
  }

  function start(ota, options) {
    const { version: VERSION, appName, notes = [], storage = 'ota.' } = options;
    const canInterrupt = options.canInterrupt || (() => true);
    const doc = window.document;

    // --- texts -------------------------------------------------------------------------------------------------------
    const language = () => {
      const wanted = options.language ? options.language() : doc.documentElement.lang;
      return window.OtaTexts[wanted] ? wanted : Object.keys(window.OtaTexts)[0];
    };
    function t(key, values = {}) {
      const own = options.texts && options.texts[language()];
      const text = own && own[key] || window.OtaTexts[language()][key] || window.OtaTexts.en[key];
      return text.replace(/\{(\w+)\}/g, (_, name) => name === 'app' ? appName : values[name] == null ? '' : values[name]);
    }
    const decimal = text => text.replace('.', (1.5).toLocaleString(language()).charAt(1));
    const { sizeText, amountText, speedText, apkDownloadNote } = L.formats(t, decimal);
    const dateTime = ms => new Date(ms).toLocaleString(language(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const updateName = item => t({ combined: 'combinedName', shell: 'shellName', web: 'webName' }[item.channel || 'web'], { v: item.version, web: item.webVersion });
    // An APK always downloads whole; an app bundle only its changed files.
    const apkNote = item => item.phase !== 'available' ? ''
      : item.channel === 'shell' ? apkDownloadNote(item.size)
        : item.channel === 'combined' ? apkDownloadNote(item.apkSize == null ? (item.estimatedSize ? undefined : item.size) : item.apkSize) : '';

    // --- state -------------------------------------------------------------------------------------------------------
    let launch, state, unavailable = false, pending, again = false;
    let flow, request, busy = false, message = '', messageTimer;
    let requestedAt = 0, checkBusy = false, retry, claiming = false, claimAttempted = false, stale, claimingStale = false;
    let updated, updatedTimer, rollback, shellUpgrade, storedNotes, firstSnapshot = true;
    let saving, saveError = false, policyRevision = 0, setup, setupChosen = false, configuring = false, openPanel = false;
    let themeSent, safeSent, safeTask;
    let timer, every = 0;
    let panel, banner, bannerKey, shown;
    let resolveSetup;
    const setupDone = new Promise(resolve => { resolveSetup = resolve; });

    const read = (key, session) => { try { return (session ? window.sessionStorage : window.localStorage).getItem(storage + key); } catch (e) { return null; } };
    const write = (key, value, session) => { try { (session ? window.sessionStorage : window.localStorage).setItem(storage + key, value); } catch (e) { /* storage blocked */ } };
    const dismissed = new Set();
    const isDismissed = key => dismissed.has(key) || read('dismiss:' + key) === '1';
    const dismiss = key => { dismissed.add(key); write('dismiss:' + key, '1'); };
    let checkClaimed = read('checkClaimed', true) === '1';

    // A bridge call that never answers must not block the screens.
    function call(method, args, ms = 3000) {
      return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('OTA ' + method + ' timed out')), ms);
        const done = finish => value => { window.clearTimeout(timer); finish(value); };
        Promise.resolve().then(() => args === undefined ? ota[method]() : ota[method](args)).then(done(resolve), done(reject));
      });
    }

    async function syncSafety() {
      while (state && safeSent !== canInterrupt()) {
        if (safeTask) { await safeTask; continue; }
        const safe = canInterrupt();
        safeTask = call('setSafeToInterrupt', { safe });
        try { await safeTask; safeSent = safe; } finally { safeTask = null; }
      }
    }

    function syncTheme() {
      if (!launch) return;
      const look = Object.assign({ lang: language() }, options.theme && options.theme());
      const key = JSON.stringify(look);
      if (themeSent === key) return;
      themeSent = key;
      call('setUiTheme', look).catch(() => {});
    }

    // --- actions -----------------------------------------------------------------------------------------------------
    function say(key) {
      message = key;
      window.clearTimeout(messageTimer);
      messageTimer = window.setTimeout(() => { message = ''; paint(); }, 5000);
      paint();
    }

    async function activate(item) {
      if (!item || busy || item.needsShell) return;
      const install = item.phase === 'ready';
      if (install && !canInterrupt()) { say('finishFirst'); return; }
      busy = true;
      request = {
        channel: item.channel, version: item.version, versionCode: item.versionCode, webVersion: item.webVersion,
        phase: install ? 'installing' : 'downloading', transfer: { done: 0, total: item.estimatedSize ? undefined : item.size },
        baseline: L.failureStatus(state, item.channel), until: Date.now() + (install ? 60000 : 6000),
      };
      paint();
      const combined = { versionCode: item.versionCode, webVersion: item.webVersion };
      try {
        if (install) {
          await syncSafety();
          if (item.channel === 'combined') await call('installCombined', combined, 60000);
          else if (item.channel === 'shell') await call('installShell', undefined, 60000);
          else await call('restart');
          if (request) request.until = Date.now() + 6000;
        } else if (item.channel === 'combined') await call('downloadCombined', combined);
        else await call(item.channel === 'web' ? 'download' : 'downloadShell', { downloadOnly: true });
      } catch (e) { request = null; say('actionFailed'); }
      busy = false;
      refresh();
    }

    async function check() {
      if (!state || checkBusy) return;
      checkBusy = true;
      retry = null;
      if (!checkClaimed) claimAttempted = false;
      paint();
      // The native part keeps a missing connection to itself, so whoever asked by hand hears it here.
      try { await call('check'); requestedAt = Date.now(); if (window.navigator.onLine === false) say('offline'); } catch (e) { say('actionFailed'); }
      checkBusy = false;
      refresh();
    }

    // Failed checks: the native part hands each one out once. Automatic ones stay quiet for two weeks.
    async function claimCheckNotice() {
      if (doc.hidden || checkClaimed || claiming || claimAttempted || !(state.updateChecks && state.updateChecks.noticePending)) return;
      claiming = claimAttempted = true;
      try {
        const failure = await call('claimCheckNotice', { token: launch.token });
        const kind = failure && (failure.message || failure.code) ? L.failureKind(failure.code, failure.message) : 'offline';
        const manual = requestedAt && Date.now() - requestedAt < 120000;
        const quiet = kind === 'blocked' && !manual;
        if (quiet && !read('firstSeenAt')) write('firstSeenAt', String(Date.now()));
        const due = !quiet || L.connectionNoticeDue(state.updateChecks, {
          shownAt: Number(read('connectionNoticeAt')) || 0, firstSeenAt: Number(read('firstSeenAt')) || 0,
        });
        if (kind !== 'offline' && due) {
          if (quiet) write('connectionNoticeAt', String(Date.now()));
          checkClaimed = true;
          write('checkClaimed', '1', true);
          retry = { type: 'retry', kind, quiet, version: VERSION };
          paint();
        }
      } catch (e) { claimAttempted = false; }
      claiming = false;
    }

    // No successful check for 30 days: one reminder.
    async function claimStaleNotice() {
      if (doc.hidden || !canInterrupt() || claimingStale || stale || !(state && state.updateChecks && state.updateChecks.stalePending)
        || (shown && !['available', 'ready'].includes(shown.type))) return;
      claimingStale = true;
      try {
        const { staleSince: since } = await call('claimCheckNotice', { token: launch.token, stale: true });
        if (since && since === state.updateChecks.staleSince) {
          stale = { type: 'stale', key: 'stale-check:' + since, version: VERSION, since };
          paint();
        }
      } catch (e) { /* tried again with the next state */ }
      claimingStale = false;
    }

    // "Updated" and "back on the previous version", each once, also when the app was closed in between.
    function trackRelease() {
      const rolled = state.rolledBack;
      if (rolled && rolled.from && rolled.to === VERSION) {
        const key = L.noticeKey('rollback', rolled.from, 'web');
        if (!isDismissed(key)) rollback = Object.assign({}, rolled, { type: 'rollback', key });
      }
      const change = state.updated && state.updated.to === VERSION ? state.updated : null;
      const { shellVersion, runningShellVersionCode: versionCode } = state;
      let webUpgrade = !!change;
      if (firstSnapshot) {
        let before = null;
        try { before = JSON.parse(read('versions')); } catch (e) { /* damaged entry */ }
        shellUpgrade = !!before && L.isNewShell({ shellVersion: before.shell, runningShellVersionCode: before.code }, shellVersion, versionCode);
        webUpgrade = webUpgrade || !!before && L.newerVersion(VERSION, before.web);
        write('versions', JSON.stringify({ web: VERSION, shell: shellVersion, code: versionCode }));
        firstSnapshot = false;
      }
      if (rolled && rolled.to === VERSION) webUpgrade = false;
      const key = webUpgrade ? L.noticeKey('updated', VERSION) : L.noticeKey('updated', shellVersion, 'shell', versionCode);
      if ((webUpgrade || shellUpgrade) && !isDismissed(key)) {
        updated = { type: 'updated', key, channel: webUpgrade ? (shellUpgrade ? 'combined' : 'web') : 'shell',
          version: shellUpgrade ? shellVersion : VERSION, webVersion: VERSION, versionCode };
        if (webUpgrade && shellUpgrade) dismiss(L.noticeKey('updated', shellVersion, 'shell', versionCode));
      }
      if (change && change.notes) storedNotes = change.notes;
    }

    function refresh() {
      if (!launch || doc.hidden) return Promise.resolve();
      if (pending) { again = true; return pending; }
      const policy = policyRevision;
      const finish = () => {
        pending = null;
        if (again) { again = false; refresh(); }
      };
      pending = call('getState').then(current => {
        // During a restart the old page is still on screen; its "Installing" stays until the native part takes over.
        if (!current || current.token !== launch.token || current.webVersion !== VERSION) return;
        if (!(current.updateChecks && current.updateChecks.noticePending)) claimAttempted = false;
        if (stale && stale.since !== (current.updateChecks && current.updateChecks.staleSince)) stale = null;
        state = policy === policyRevision ? current : Object.assign({}, current, { updateSettings: state.updateSettings });
        trackRelease();
        paint();
        claimCheckNotice();
      }).catch(error => { console.warn('Update state', error); if (!state) resolveSetup(); }).then(finish, finish);
      return pending;
    }

    // --- the notice --------------------------------------------------------------------------------------------------
    const button = (action, label, look = '') => `<button type="button" class="ota-button ${look}" data-ota-action="${action}">${label}</button>`;
    const progressMarkup = () => `<div class="ota-progress" hidden>
      <progress max="100"></progress><span class="ota-track" aria-hidden="true"></span>
      <span data-ota-transfer></span><span data-ota-keep></span></div>`;

    const transferTextAt = new WeakMap();
    function paintProgress(container, item) {
      const wrap = container.querySelector('.ota-progress');
      wrap.hidden = !item || item.phase !== 'downloading';
      if (wrap.hidden) { transferTextAt.delete(wrap); return; }
      const { done, total, speed } = item.transfer || {};
      const bar = wrap.querySelector('progress');
      if (total >= 0) bar.value = total === 0 ? 100 : 100 * Math.min(total, Math.max(0, done || 0)) / total;
      else bar.removeAttribute('value');
      wrap.querySelector('.ota-track').style.setProperty('--ota-done', bar.hasAttribute('value') ? bar.value / 100 : 0);
      bar.setAttribute('aria-label', t('progress'));
      // The bar moves with every report; the numbers change once a second, so they can be read.
      const key = L.noticeKey('downloading', item.version, item.channel, item.versionCode, item.webVersion);
      const previous = transferTextAt.get(wrap), now = Date.now();
      if (!previous || key !== previous.key || now >= previous.next || (done > 0 && !previous.started) || bar.value === 100) {
        const percent = bar.hasAttribute('value') ? Math.floor(bar.value) + '%' : '';
        setText(wrap.querySelector('[data-ota-transfer]'), [percent, amountText(done, total), speedText(speed)].filter(Boolean).join(' · '));
        transferTextAt.set(wrap, { key, next: now + 1000, started: done > 0 });
      }
      setText(wrap.querySelector('[data-ota-keep]'), t('keepUsing'));
    }

    function noticeContent(item) {
      const v = updateName(item);
      switch (item.type) {
        case 'available': case 'ready': {
          if (item.needsShell) return { icon: 'download', label: t('appRequired'), note: t('needsApp'), action: ['details', 'details'] };
          const ready = item.type === 'ready';
          const known = !ready && item.channel === 'web' && !item.estimatedSize && sizeText(item.size);
          return { icon: ready ? 'ready' : 'download', label: t(ready ? 'ready' : 'updateVersion', { v }) + (known ? ' · ' + known : ''),
            note: apkNote(item), action: ['offer', ready ? 'installRestart' : 'download'] };
        }
        case 'updated': return { icon: 'ready', label: t('updated', { v }), action: ['news', 'whatsNew'] };
        case 'rollback': return { icon: 'rollback', label: t('rollback', { v: item.to }), note: t('rollbackNote', { v: item.from }), action: ['logs', 'rollbackDetails'] };
        case 'retry': return { icon: 'warning', label: t(item.quiet ? 'connectionQuiet' : 'check.' + item.kind),
          note: item.quiet ? t('connectionQuietNote') : item.kind === 'blocked' ? t('blockedHint') : '', action: ['check', 'retry'] };
        case 'stale': return { icon: 'warning', label: t('staleCheck') };
        case 'message': return { icon: 'warning', label: t(item.kind), note: item.kind === 'finishFirst' ? t('finishFirstNote') : '' };
        case 'failed': return { icon: 'warning', label: t('failed'), note: t('failedNote'), action: ['details', 'details'] };
        default: return { icon: item.type === 'installing' ? 'installing' : 'download', label: t(item.type, { v }) };
      }
    }

    function dismissBanner() {
      if (!shown) return;
      if (shown.type === 'stale') stale.dismissed = true;
      else dismiss(shown.key);
      if (shown.type === 'updated') { updated = null; window.clearTimeout(updatedTimer); }
      if (shown.type === 'rollback') rollback = null;
      if (shown.type === 'retry') retry = null;
      if (shown.type === 'message') message = '';
      shown = null;
      paint();
    }

    function createBanner() {
      banner = doc.createElement('aside');
      banner.className = 'ota-banner';
      banner.innerHTML = `<span class="ota-symbol"></span><div class="ota-body"><strong role="status"></strong>
        <p class="ota-muted" data-ota-note></p>${progressMarkup()}<div class="ota-action"></div></div>
        <button type="button" class="ota-close" data-ota-action="dismiss">${icon('close')}</button>`;
      banner.addEventListener('click', event => {
        const control = event.target.closest('button');
        switch (control && control.dataset.otaAction) {
          case 'dismiss': dismissBanner(); break;
          case 'offer': activate(shown); break;
          case 'check': check(); break;
          case 'details': showSettings(); break;
          case 'news': whatsNew(); dismissBanner(); break;
          case 'logs': call('logs').catch(() => say('actionFailed')); break;
        }
      });
      doc.body.appendChild(banner);
    }

    function paintBanner() {
      const item = state && !doc.hidden ? L.nextNotice({
        state, flow, message, rollback, updated, retry, stale, shown, isDismissed,
        canInterrupt: canInterrupt(), offered: currentOffers(), version: VERSION,
      }) : null;
      shown = item;
      if (!item) {
        if (banner) banner.classList.remove('ota-shown');
        bannerKey = null;
        return;
      }
      if (!banner) { createBanner(); banner.getBoundingClientRect(); }
      const content = noticeContent(item);
      const key = JSON.stringify([item.key, language(), content]);
      if (key !== bannerKey) {
        bannerKey = key;
        banner.dataset.notice = item.type;
        setMarkup(banner.querySelector('.ota-symbol'), icon(content.icon));
        setText(banner.querySelector('strong'), content.label);
        setText(banner.querySelector('[data-ota-note]'), content.note || '');
        setMarkup(banner.querySelector('.ota-action'), content.action ? button(content.action[0], esc(t(content.action[1])), 'ota-primary') : '');
        const close = banner.querySelector('.ota-close');
        close.hidden = item.type === 'installing';
        close.setAttribute('aria-label', t('dismiss'));
      }
      banner.classList.add('ota-shown');
      paintProgress(banner, item);
      if (item.type === 'rollback') dismiss(item.key);
      if (item.type === 'updated' && !isDismissed(item.key)) {
        dismiss(item.key);
        updatedTimer = window.setTimeout(() => { updated = null; paint(); }, 15000);
      }
    }

    function dialog(className, markup) {
      const element = doc.createElement('dialog');
      element.className = 'ota-dialog ' + className;
      element.setAttribute('aria-labelledby', 'ota-dialog-title');
      element.innerHTML = markup;
      doc.body.appendChild(element);
      element.showModal();
      return element;
    }

    function whatsNew() {
      if (options.onWhatsNew) { options.onWhatsNew(); return; }
      const lines = notes.length ? notes : (storedNotes || '').split('\n').filter(Boolean);
      const news = dialog('ota-news', `<h2 id="ota-dialog-title">${esc(t('whatsNewIn', { v: VERSION }))}</h2>
        <ul>${lines.map(line => `<li>${esc(line)}</li>`).join('')}</ul>${button('close', esc(t('close')), 'ota-primary')}`);
      news.addEventListener('close', () => news.remove());
      news.querySelector('button').onclick = () => news.close();
    }

    // --- Settings > Updates ------------------------------------------------------------------------------------------
    function currentOffers() {
      const items = L.offers(state, VERSION);
      if (flow && flow.phase === 'ready') return [flow, ...items.filter(item => item.channel !== flow.channel || item.phase !== flow.phase)];
      const waiting = items.find(item => !item.needsShell && shown
        && L.noticeKey(item.phase, item.version, item.channel, item.versionCode, item.webVersion) === shown.key);
      return waiting ? [waiting, ...items.filter(item => item !== waiting)] : items;
    }
    const panelOffer = () => !state || busy || (flow && ['installing', 'downloading'].includes(flow.phase)) ? null
      : currentOffers().find(item => !item.needsShell);

    function showSettings() {
      openPanel = true;
      if (options.showSettings) options.showSettings();
      if (openPanel && panel && panel.isConnected) reveal();
    }
    function reveal() {
      openPanel = false;
      window.requestAnimationFrame(() => { if (panel && panel.scrollIntoView) panel.scrollIntoView(); });
    }

    const optionLabel = (key, value) => key === 'checkFrequency' ? t('frequency.' + value)
      : value === -1 ? t('noLimit') : value === 0 ? t('never') : t('mb', { n: value });
    const select = key => `<label class="ota-row" data-ota-field="${key}"><span>${esc(t(key))}</span><select data-ota-select="${key}"></select></label>`;
    const toggle = key => `<label class="ota-row" data-ota-field="${key}"><span><b>${esc(t(key))}</b><small class="ota-muted">${esc(t(key + 'Note'))}</small></span>
      <input type="checkbox" role="switch" data-ota-switch="${key}"></label>`;
    const group = (name, content) => `<fieldset class="ota-group" data-ota-group="${name}"><legend>${esc(t('group.' + name))}</legend>${content}</fieldset>`;

    let panelLanguage;
    function renderSettings(container) {
      panel = container;
      panelLanguage = language();
      panel.classList.add('ota-settings');
      panel.innerHTML = `<div class="ota-check"><span class="ota-symbol"></span>
          <div role="status"><strong data-ota-check></strong><small class="ota-muted" data-ota-check-time></small></div>${button('check', esc(t('checkNow')))}</div>
        ${button('offer', '', 'ota-primary')}
        <p class="ota-muted" data-ota-offer-note></p>
        ${progressMarkup()}<p class="ota-muted" data-ota-feedback role="status"></p>
        ${select('checkFrequency')}
        ${group('automatic', L.switches.automatic.map(toggle).join(''))}
        ${group('notifications', L.switches.notifications.map(toggle).join(''))}
        ${group('limits', select('wifiLimitMb') + select('mobileLimitMb') + `<p class="ota-muted">${esc(t('limitNote'))}</p>`)}
        <div class="ota-versions"></div>
        <div class="ota-links">${button('news', esc(t('whatsNew')))}${button('github', esc(t('github')))}${button('maintenance', esc(t('maintenance')))}${button('logs', esc(t('logs')))}</div>`;
      panel.onchange = event => {
        const { otaSwitch, otaSelect } = event.target.dataset;
        if (otaSwitch) save({ [otaSwitch]: event.target.checked });
        if (otaSelect) save({ [otaSelect]: otaSelect === 'checkFrequency' ? event.target.value : Number(event.target.value) });
      };
      panel.onclick = event => {
        const control = event.target.closest('button');
        const action = control && control.dataset.otaAction;
        if (action === 'check') check();
        if (action === 'offer') activate(panelOffer());
        if (action === 'news') whatsNew();
        const method = { github: 'openReleases', maintenance: 'settings', logs: 'logs' }[action];
        if (method) call(method).catch(() => say(action === 'github' ? 'browserUnavailable' : 'actionFailed'));
      };
      paintPanel();
      if (openPanel) reveal();
    }

    function versionLine(channel) {
      const dates = state[channel + 'Timestamps'] || {};
      const name = channel === 'web' ? t('webName', { v: state.webVersion }) : t('appVersion', { v: state.shellVersion, api: state.shellApi });
      const times = ['publishedAt', 'availableAt', 'downloadedAt', 'installedAt'].filter(key => dates[key] > 0)
        .map(key => t('date.' + key, { d: dateTime(dates[key]) }));
      return `<p><b>${esc(name)}</b><small class="ota-muted">${esc(times.join(' · '))}</small></p>`;
    }

    function paintPanel() {
      if (!panel) return;
      if (!panel.isConnected) { panel = null; return; }
      if (panelLanguage !== language()) { renderSettings(panel); return; }
      const find = selector => panel.querySelector(selector);
      const values = state && Object.assign({}, state.updateSettings, saving);
      for (const input of panel.querySelectorAll('[data-ota-switch]')) {
        const key = input.dataset.otaSwitch;
        // An older shell does not know the newer switches.
        input.closest('.ota-row').hidden = L.switches.notifications.includes(key) && !(values && typeof values[key] === 'boolean');
        input.checked = !!values && values[key] === true;
        input.disabled = !values || !!saving;
      }
      find('[data-ota-group=notifications]').hidden = !find('[data-ota-group=notifications] .ota-row:not([hidden])');
      for (const control of panel.querySelectorAll('select')) {
        const key = control.dataset.otaSelect, frequency = key === 'checkFrequency';
        const choices = frequency ? L.checkFrequencies(values) : L.downloadLimits[key];
        setMarkup(control, choices.map(value => `<option value="${value}">${esc(optionLabel(key, value))}</option>`).join(''));
        const value = values ? values[key] : undefined;
        control.value = String(frequency ? L.frequencyValue(value, choices) : value == null ? L.defaults[key] : value);
        control.disabled = !values || !!saving;
      }
      find('[data-ota-action=check]').disabled = !state || checkBusy;
      const item = panelOffer(), get = find('[data-ota-action=offer]');
      get.hidden = !item;
      setText(get, !item ? '' : item.phase === 'ready' ? t('installRestart') : t('get', { v: updateName(item) }));
      const needsShell = state && currentOffers().some(offer => offer.needsShell);
      setText(find('[data-ota-offer-note]'), needsShell ? t('needsApp') : item ? apkNote(item) : '');
      const status = state && L.checkStatus(state, requestedAt);
      // While it downloads, the native part has no offer: the check alone would say that this is the newest version.
      const loading = !!flow && flow.phase === 'downloading';
      const kind = unavailable ? 'unavailable' : loading ? 'downloading' : checkBusy ? 'checking' : status ? status.kind : '';
      const symbols = { upToDate: 'ready', checking: 'installing', available: 'download', downloading: 'download', neverChecked: '', '': '' };
      setMarkup(find('.ota-symbol'), icon(kind in symbols ? symbols[kind] : 'warning'));
      find('.ota-check').dataset.check = kind;
      setText(find('[data-ota-check]'), !kind ? '' : kind === 'unavailable' ? t('unavailable') : t('check.' + kind, { v: status && status.item ? updateName(status.item) : '' }));
      setText(find('[data-ota-check-time]'), !loading && status && status.last ? t(status.previousSuccess ? 'lastSuccess' : 'checkedAt', { d: dateTime(status.last) }) : '');
      setText(find('[data-ota-feedback]'), saveError ? t('saveFailed') : message ? t(message)
        : flow && flow.phase === 'installing' ? t('installing', { v: updateName(flow) }) : state && L.failureStatus(state) ? t('actionFailed') : '');
      paintProgress(panel, flow);
      setMarkup(find('.ota-versions'), state ? versionLine('web') + versionLine('shell') : '');
    }

    async function save(patch) {
      if (!state || saving) return;
      // Whoever goes through the settings at the first start has answered with them.
      if (configuring) patch.setupAnswered = true;
      saving = patch;
      saveError = false;
      paint();
      try {
        if (patch.setupAnswered) await syncSafety();
        const values = await call('setUpdateSettings', patch);
        policyRevision++;
        state.updateSettings = Object.assign({}, state.updateSettings, patch, values);
      } catch (e) { saveError = true; }
      saving = null;
      paint();
      refresh();
    }

    // --- the first start ---------------------------------------------------------------------------------------------
    // The native part downloads nothing by itself until setupAnswered is saved: this question must be asked.
    function paintSetup() {
      const unanswered = !!state && state.updateSettings.setupAnswered === false;
      if (setup && (!unanswered || !canInterrupt())) { setup.close(); setup.remove(); setup = null; }
      if (state && (!unanswered || (setupChosen && !configuring))) resolveSetup();
      if (!setup && unanswered && !setupChosen && !doc.hidden && canInterrupt() && !doc.querySelector('dialog[open]')) {
        setup = dialog('ota-setup', `<h2 id="ota-dialog-title">${esc(t('title'))}</h2><p>${esc(t('setupNote'))}</p>
          <p class="ota-muted" data-ota-setup-error role="status"></p>
          <div class="ota-links">${button('recommended', esc(t('recommended')), 'ota-primary')}${button('configure', esc(t('configure')))}</div>`);
        setup.addEventListener('cancel', event => event.preventDefault());
        setup.querySelector('[data-ota-action=recommended]').onclick = () => {
          const known = Object.keys(L.defaults).filter(key => key !== 'waitForUpdates' || typeof state.updateSettings[key] === 'boolean');
          const patch = { setupAnswered: true };
          for (const key of known) patch[key] = L.defaults[key];
          patch.checkFrequency = L.frequencyValue(patch.checkFrequency, L.checkFrequencies(state.updateSettings));
          save(patch);
        };
        setup.querySelector('[data-ota-action=configure]').onclick = () => {
          setupChosen = configuring = true;
          setup.close(); setup.remove(); setup = null;
          showSettings();
        };
      }
      if (!setup) return;
      for (const control of setup.querySelectorAll('button')) control.disabled = !!saving;
      setText(setup.querySelector('[data-ota-setup-error]'), saveError ? t('saveFailed') : '');
    }

    function settingsClosed() {
      openPanel = false;
      if (configuring) {
        if (state && state.updateSettings.setupAnswered === false && !saving) save({ setupAnswered: true });
        configuring = false;
      }
      paint();
    }

    // The native part reports every change itself. The timer only catches what got lost: every second while something is under way
    // (and in a game only when somebody looks at it), otherwise once a minute, and never during a game or in the background.
    function schedule() {
      const seen = (panel && panel.isConnected) || (shown && banner && banner.isConnected);
      const active = checkBusy || !!request || !!flow && ['downloading', 'installing'].includes(flow.phase)
        || !!state && L.checkStatus(state, requestedAt).kind === 'checking';
      const free = canInterrupt();
      const next = !launch || doc.hidden ? 0 : active && (free || seen) ? 1000 : free ? 60000 : 0;
      if (next === every) return;
      const waking = !every && !!state;
      window.clearInterval(timer);
      every = next;
      if (next) timer = window.setInterval(refresh, next);
      if (next && waking) refresh();
    }

    function paint() {
      if (state) {
        flow = L.selectFlow(state, request, flow, VERSION);
        if (request) request = flow && flow.until ? flow : null;
      }
      paintPanel();
      paintBanner();
      paintSetup();
      claimStaleNotice();
      schedule();
      syncSafety().catch(() => {});
    }

    async function initialize() {
      await Promise.all(events.map(event => Promise.resolve().then(() => ota.addListener(event, () => { refresh(); })).catch(() => {})));
      await options.screenReady;
      await new Promise(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
      // The first calls on a slow phone can take seconds; giving up early would roll back a working bundle.
      const info = await call('info', undefined, 10000);
      if (!info || info.webVersion !== VERSION || !info.token) throw new Error('OTA launch does not match this version');
      const ready = await call('appReady', { version: VERSION, token: info.token, checkNotices: true, staleCheckNotice: true }, 10000);
      if (!ready || !ready.accepted) throw new Error('OTA readiness was not accepted');
      launch = info;
      syncTheme();
      doc.addEventListener('visibilitychange', () => { schedule(); if (!doc.hidden) refresh(); });
      schedule();
      refresh();
    }
    initialize().catch(error => { console.error(error); unavailable = true; resolveSetup(); paintPanel(); });

    return { renderSettings, settingsClosed, setupDone, whatsNew, changed() { syncTheme(); paint(); } };
  }

  window.OtaUI = { mount };
})();
