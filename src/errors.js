// Error log: catches what breaks, keeps the last 50 on the device, sends them later through one function.
// Stored: time, app version, screen, what broke, stack, a few last steps. Never names, chat, tokens or room codes.
(root => {
  const KEY = 'ostoja.errors', MAX = 50, STEPS = 12;
  function create({ store, now = Date.now, version = 'dev', screen = () => '' } = {}) {
    const steps = []; let list = [], sending = false;
    const box = f => { try { return f(); } catch { return undefined; } };        // storage may be blocked or full; the log must never break the game
    list = box(() => JSON.parse(store.getItem(KEY))) || []; if (!Array.isArray(list)) list = [];
    const keep = () => box(() => store.setItem(KEY, JSON.stringify(list)));
    const clean = s => String(s ?? '').replace(/([?#])[^\s:)]*/g, '$1…').slice(0, 1500);
    return {
      step(name) { steps.push(`${name}`.slice(0, 60)); if (steps.length > STEPS) steps.shift(); },
      report(kind, err) {
        const what = clean(err?.message ?? err), stack = clean(err?.stack), old = list.find(e => e.kind === kind && e.what === what && e.version === version);
        if (old) { old.count++; old.last = now(); } else { list.push({ id: `${now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, kind, what, stack, version, screen: screen(), steps: [...steps], first: now(), last: now(), count: 1 }); if (list.length > MAX) list.shift(); }
        keep();
      },
      list: () => list.map(e => ({ ...e })),
      async flush(send) {          // send(entries) must resolve only after the server confirmed; otherwise everything stays for next time
        if (sending || !list.length) return 0; sending = true; const batch = list.map(e => ({ ...e }));
        try { await send(batch); list = list.filter(e => { const b = batch.find(x => x.id === e.id); return !b || e.count > b.count; }); keep(); return batch.length; } catch { return 0; } finally { sending = false; }
      },
      watch(win) {
        win.addEventListener('error', e => /^ResizeObserver loop/.test(e.message) ? 0 : e.target && e.target !== win && e.target.src ? this.report('file', `did not load: ${e.target.src.split('/').pop()}`) : this.report('crash', e.error || e.message), true);
        win.addEventListener('unhandledrejection', e => this.report('promise', e.reason)); return this;
      },
    };
  }
  root.OstojaErrors = { create };
})(globalThis);
