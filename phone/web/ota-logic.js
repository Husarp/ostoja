// What the update screens show and when, without any look: pure functions over the native state (Ota.getState).
// The native part decides what is downloaded, trusted and installed; this only chooses what to say about it.
(function () {
  const defaults = {
    smallFixes: true, majorUpdates: false, shellUpdates: true,
    wifiLimitMb: 20, mobileLimitMb: 5, checkFrequency: 'open', waitForUpdates: true,
  };

  // The choices the native part accepts (core UpdateSettings.kt). -1 = no limit, 0 = never.
  const downloadLimits = { wifiLimitMb: [5, 20, 50, 100, -1], mobileLimitMb: [0, 5, 20, 50, -1] };
  const switches = {
    automatic: ['smallFixes', 'majorUpdates', 'shellUpdates'],
    notifications: ['updateNotifications', 'waitForUpdates'],
  };

  const newerVersion = (version, running) => {
    if (!version || !running) return false;
    const a = version.split('.').map(Number), b = running.split('.').map(Number);
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
    return false;
  };

  function isNewShell(state, version, versionCode) {
    if (!version) return false;
    return state.runningShellVersionCode > 0 && versionCode > 0
      ? versionCode > state.runningShellVersionCode : newerVersion(version, state.shellVersion);
  }

  const target = (channel, phase, details) => ({ ...details, channel, phase });
  const sameUpdate = (a, b) => a && b && a.channel === b.channel && (
    a.channel === 'combined' ? a.versionCode === b.versionCode && a.webVersion === b.webVersion
      : a.channel === 'shell' && a.versionCode && b.versionCode ? a.versionCode === b.versionCode : a.version === b.version
  );

  function installing(state, version) {
    if (state.combined?.phase === 'installing') return target('combined', 'installing', state.combined);
    const { installingVersion: next } = state;
    const channel = state.installingChannel || (state.shellReady?.version === next ? 'shell' : 'web');
    const versionCode = state.installingShellVersionCode || (state.shellReady?.version === next && state.shellReady?.versionCode);
    const newer = channel === 'shell' ? isNewShell(state, next, versionCode) : newerVersion(next, version);
    return newer ? target(channel, 'installing', { version: next, versionCode }) : null;
  }

  function offers(state, version = state.webVersion) {
    if (state.trial) return [];
    if (state.combined) {
      const { phase } = state.combined;
      return ['available', 'ready'].includes(phase) ? [target('combined', phase, state.combined)] : [];
    }
    const { staged, available, shellReady, shellAvailable } = state;
    const appReady = isNewShell(state, shellReady?.version, shellReady?.versionCode);
    const webReady = newerVersion(staged?.version, version);
    const active = installing(state, version);
    return [
      appReady && target('shell', 'ready', shellReady),
      webReady && target('web', 'ready', staged),
      !appReady && isNewShell(state, shellAvailable?.version, shellAvailable?.versionCode) && target('shell', 'available', shellAvailable),
      !webReady && !(available?.needsShell && (appReady || shellAvailable)) && newerVersion(available?.version, version) && target('web', 'available', available),
    ].filter(item => item && !sameUpdate(item, active));
  }

  function failureStatus(state, channel) {
    const statuses = channel === 'web' ? [state.status] : channel === 'shell' ? [state.shellStatus] : [state.status, state.shellStatus];
    return statuses.find(value => /^(Download failed|(?:Shell |Android app )?Update processing failed|Install failed|(?:Android )?App install failed|Restart failed|Could not apply)|Not enough storage/i.test(value));
  }

  function transfers(state, version, items) {
    if (state.combined) return state.combined.phase === 'downloading' ? [target('combined', 'downloading', state.combined)] : [];
    const shell = state.shellAvailable || state.shellReady;
    const shellVersion = state.shellDownloadVersion || (state.shellDownloading && shell?.version);
    const shellCode = state.shellDownloadVersionCode || (shell?.version === shellVersion && shell?.versionCode);
    return [
      state.busy !== false && newerVersion(state.webDownloadVersion, version)
        && target('web', 'downloading', { version: state.webDownloadVersion, transfer: state.webTransfer }),
      isNewShell(state, shellVersion, shellCode)
        && target('shell', 'downloading', { version: shellVersion, versionCode: shellCode, transfer: state.shellTransfer }),
    ].filter(item => item && !items.some(offer => offer.phase === 'ready' && sameUpdate(offer, item)));
  }

  // A bridge call resolves when queued. Keep its phase until snapshots catch up, with a
  // deadline for accepted requests that never start (e.g. Android permission declined).
  function selectFlow(state, request, previous, version = state.webVersion, now = Date.now()) {
    const active = installing(state, version);
    if (active) return active;
    const items = offers(state, version);
    const downloads = transfers(state, version, items);
    if (request?.phase === 'downloading') {
      const ready = items.find(item => item.phase === 'ready' && sameUpdate(item, request));
      if (ready) return ready;
      const transfer = downloads.find(item => sameUpdate(item, request));
      // Preserve the last progress across non-atomic native snapshots.
      if (transfer) return { ...request, transfer: transfer.transfer || request.transfer, until: now + 6000 };
    }
    if (request && now < request.until && (request.phase === 'downloading' || items.some(item => sameUpdate(item, request)))
      && (!failureStatus(state, request.channel) || request.baseline === failureStatus(state, request.channel))
      && !(request.channel === 'web' && state.rolledBack?.from === request.version)) return request;
    const continuing = downloads.find(item => sameUpdate(item, previous));
    if (continuing) return { ...continuing, transfer: continuing.transfer || previous.transfer };
    return downloads[0] || items.find(item => sameUpdate(item, previous) && item.phase === 'ready') || items[0] || null;
  }

  function noticeKey(type, version, channel, versionCode, webVersion) {
    return [type, channel, ['shell', 'combined'].includes(channel) && versionCode ? versionCode : version, channel === 'combined' && webVersion].filter(Boolean).join(':');
  }

  function failureKind(code, message = '') {
    if (code === 'OFFLINE') return 'offline';
    if (code === 'MANIFEST') return 'invalid';
    if (['UNREACHABLE', 'TIMEOUT', 'TLS', 'NOT_FOUND', 'DENIED', 'RATE_LIMITED', 'SERVER'].includes(code)) return 'blocked';
    if (/no internet|offline/i.test(message)) return 'offline';
    if (/signature|manifest|invalid update/i.test(message)) return 'invalid';
    return 'blocked';
  }

  // An app works offline, so a failed automatic check stays quiet. The notice comes back only after
  // two weeks without a successful check (any successful check starts the count again), and at most once in two weeks
  // (a manual check still reports at once).
  const CONNECTION_NOTICE_GAP = 14 * 24 * 60 * 60 * 1000;
  function connectionNoticeDue(checks, { shownAt = 0, firstSeenAt = 0, now = Date.now() } = {}) {
    const lastSuccess = Math.max(0, ...[checks?.web, checks?.shell].filter(Boolean).map(item => item.lastSuccessAt || 0));
    const reachedAt = lastSuccess || firstSeenAt || now;
    return now - reachedAt >= CONNECTION_NOTICE_GAP && now - (shownAt || 0) >= CONNECTION_NOTICE_GAP;
  }

  function checkStatus(state, requestedAt) {
    const checks = state.updateChecks || {};
    const entries = [checks.web, checks.shell].filter(Boolean);
    const visible = entries.filter(item => failureKind(item.code, item.error || '') !== 'offline');
    const lastAttempt = Math.max(requestedAt || 0, ...visible.map(item => item.lastAttemptAt || item.lastCheckedAt || 0));
    const lastSuccess = Math.max(0, ...entries.map(item => item.lastSuccessAt || 0));
    const last = Math.max(lastAttempt, lastSuccess);
    if (state.status?.startsWith('Checking') || state.shellStatus?.startsWith('Checking') || entries.some(item => item.checking)) {
      return { kind: 'checking', last };
    }
    const failure = visible.find(item => item.code || item.error);
    if (failure || (checks.failed && !entries.length && failureKind(null, checks.summary) !== 'offline')) {
      return { kind: failureKind(failure?.code, failure?.error || checks.summary), last, previousSuccess: lastSuccess > lastAttempt };
    }
    const [found] = offers(state);
    const checked = entries.some(item => item.lastSuccessAt != null) || visible.length !== entries.length
      ? lastSuccess : last;
    return found ? { kind: 'available', last: checked, item: found } : { kind: checked ? 'upToDate' : 'neverChecked', last: checked };
  }

  // Older shells knew "manual" (never check); it now means every 6 hours. "open" came with shell API 3.
  const checkFrequencies = values => values && Array.isArray(values.checkFrequencies) && values.checkFrequencies.includes('open')
    ? values.checkFrequencies : ['1h', '6h', '24h'];
  const frequencyValue = (value, frequencies) => {
    if (frequencies.includes(value)) return value;
    return value !== 'manual' && frequencies.includes(defaults.checkFrequency) ? defaults.checkFrequency : '6h';
  };

  // One notice at a time, the most important first.
  function nextNotice({ state, flow, canInterrupt, message, rollback, updated, retry, stale, shown, offered, isDismissed, version }) {
    const canOffer = canInterrupt && !['installing', 'downloading'].includes(flow?.phase);
    const queued = [
      flow?.phase === 'installing' && { ...flow, type: 'installing' },
      message && { type: 'message', kind: message, version },
      rollback, updated,
      flow?.phase === 'downloading' && { ...flow, type: 'downloading' },
      retry,
      canOffer && failureStatus(state) && { type: 'failed', version: flow?.version || version, channel: flow?.channel },
      canOffer && stale && !stale.dismissed && stale,
      ...(canOffer ? offered.map(item => ({ ...item, type: item.phase })) : []),
    ];
    for (const item of queued) {
      if (!item) continue;
      const subtype = item.type === 'message' || item.type === 'retry' ? ':' + item.kind : '';
      item.key = item.key || noticeKey(item.type + subtype, item.version, item.channel, item.versionCode, item.webVersion);
      if (item.key === shown?.key || !isDismissed(item.key)) return item;
    }
    return null;
  }

  // Sizes and speeds in the app's language: t(key, values), decimal('1.5') -> '1,5'.
  function formats(t, decimal) {
    const megabytes = bytes => decimal((bytes / 1000000).toFixed(1));

    function sizeText(bytes) {
      if (!Number.isFinite(bytes) || bytes < 0) return '';
      return t('mb', { n: megabytes(bytes) });
    }

    function apkDownloadNote(bytes) {
      if (bytes === 0) return '';
      const size = sizeText(bytes);
      return size ? t('apkFullSize', { size }) : t('apkFull');
    }

    const amountText = (done, total) => Number.isFinite(total) && total >= 0
      ? t('transfer', { done: megabytes(done || 0), total: sizeText(total) }) : sizeText(done);

    function transferSize(bytes) {
      // Whole kB, MB with one decimal.
      if (bytes >= 999500) return sizeText(bytes);
      if (bytes >= 1000) return t('kb', { n: Math.round(bytes / 1000) });
      return t('bytes', { n: Math.round(bytes) });
    }

    const speedText = speed => speed > 0 ? t('perSecond', { size: transferSize(speed) }) : '';

    return { sizeText, amountText, speedText, apkDownloadNote };
  }

  window.OtaLogic = {
    defaults, downloadLimits, switches, isNewShell, newerVersion, offers, failureStatus, selectFlow, noticeKey, failureKind,
    connectionNoticeDue, checkStatus, checkFrequencies, frequencyValue, nextNotice, formats,
  };
})();
