// The update screens in Ostoja's look. What to say and when, the calls of the Android shell and the texts come from the
// app-shell template (ota-logic.js, ota-texts.js, ota-ui.js: exact copies, replace them with newer ones, never edit them).
// This file only puts them into the app: the notice stands among the buttons of the menu, the panel in the settings, part App,
// buttons, sliders and windows get the leather look (updates.css). Words: update-words.js.
(root => {
  const LOOK = { theme: 'light', accent: '#8a2b1e' };      // the shell's own notices: parchment with the red of the leather
  const ICONS = { check: 'k-odswiez', github: 'k-link', news: 'k-lista', maintenance: 'k-ustawienia', logs: 'k-zasady', recommended: 'k-zgoda', configure: 'k-zmien', close: 'k-zgoda', details: 'k-dalej' };

  function create({ app, el, page, version, news = [], releases = null, ui = root.OtaUI, words = root.OstojaUpdateWords }) {
    const doc = root.document, { st } = app, lang = () => words[st.lang] ? st.lang : 'pl', say = key => words[lang()][key];
    const make = html => { const t = doc.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
    const icon = name => `<i class="ic i-${name}${name.startsWith('k-') ? ' i-k' : ''}"></i>`;
    // What is new in both languages, { pl: [...], en: [...] }, or one list for all. The template keeps the list it is given, so the lines in it are changed.
    const lines = [], tell = () => { spoken = lang(); lines.splice(0, lines.length, ...Array.isArray(news) ? news : news[spoken] || news.pl || []); }; let spoken; tell();
    let banner = null, standing = false, panel = null, more = false, scroll = 0, wish = null, updates = null;

    // ---- buttons and windows: the template's elements get the app's classes; safe to repeat
    function buttons(box) {
      for (const b of box.querySelectorAll('.ota-button')) {
        const main = b.classList.contains('ota-primary'), a = b.dataset.otaAction, name = a === 'offer' ? b.textContent === say('installRestart') ? 'k-instaluj' : 'k-pobierz' : ICONS[a];
        if (!b.classList.contains('b')) b.classList.add('b', ...main ? ['koff', 'x-off', 'dk'] : ['kon', 'x-on', 'lt']);
        if (!name || !b.textContent || b.querySelector(`.i-${name}`)) continue;
        for (const old of b.querySelectorAll('.ic')) old.remove();
        b.prepend(make(icon(name)));
      }
    }
    function windows() {      // the first question and "what is new"
      for (const d of doc.querySelectorAll('dialog.ota-dialog')) {
        if (!d.classList.contains('ost')) {
          d.classList.add(...el.classList); for (const v of ['--u', '--ts']) d.style.setProperty(v, el.style.getPropertyValue(v));
          d.addEventListener('click', e => { if (e.target.closest('[data-ota-action=configure]')) more = true; }, true);      // who wants to change something sees it all
          const box = make('<section class="pn win pn-okno" tabindex="-1"></section>'); box.append(...d.childNodes); d.append(box); box.focus({ preventScroll: true });
          for (const li of box.querySelectorAll('li')) li.prepend(make(icon('ptaszek')));
        }
        buttons(d);
      }
    }

    // Dress the template's localized figures without changing the text it compares on the next update.
    function progress(box) {
      const transfer = box.querySelector('.ota-progress:not([hidden]) [data-ota-transfer]');
      if (!transfer || !transfer.textContent || transfer.firstElementChild) return;
      const parts = transfer.textContent.split(' · '), figures = doc.createDocumentFragment();
      for (const [i, part] of parts.entries()) {
        const figure = doc.createElement('span');
        figure.className = /^\d+%$/.test(part) ? 'ota-percent' : 'ota-stat';
        const divider = part.indexOf(' / ');
        if (divider >= 0) {
          const done = doc.createElement('b');
          done.textContent = part.slice(0, divider);
          figure.append(done, part.slice(divider));
        } else figure.textContent = part;
        if (i) {
          const space = doc.createElement('span');
          space.className = 'ota-figure-separator';
          space.textContent = ' · ';
          figures.append(space);
        }
        figures.append(figure);
      }
      transfer.textContent = '';
      transfer.append(figures);
    }

    // ---- the notice: only in the menu, never over a game or a window
    function notice() {
      banner ??= doc.querySelector('.ota-banner'); if (!banner) return;
      if (!banner.classList.contains('nt')) { banner.classList.add('nt', 'pn-maly'); const x = banner.querySelector('.ota-close'); x.className += ' b kkw x-kw lt x'; x.innerHTML = icon('krzyzyk'); watch.observe(banner, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true }); }
      buttons(banner); progress(banner);
      const menu = page.querySelector('.home .stk'), on = !!menu && !st.sheet && banner.classList.contains('ota-shown');
      if (on !== standing) { standing = on; banner.classList.toggle('ota-in', on); }      // it slides in once, not with every redrawing of the menu
      if (on && banner.parentNode !== menu) menu.prepend(banner); else if (!on && banner.parentNode) banner.remove();
      if (menu) menu.classList.toggle('noted', on);
    }

    // ---- the panel: the state, the check and one switch; everything else under "More"
    const field = (key, html) => { const row = panel.querySelector(`[data-ota-field=${key}]`); row.append(make(html)); return row.lastChild; };
    const pick = (select, i) => { select.selectedIndex = i; select.dispatchEvent(new root.Event('change', { bubbles: true })); };
    function arrange() {
      const find = s => panel.querySelector(s), all = s => [...panel.querySelectorAll(s)], rest = make('<div class="ota-more"></div>');
      rest.append(...all('.ota-settings>.ota-row,.ota-group,.ota-versions,.ota-links'));
      find('[data-ota-feedback]').after(find('[data-ota-action=check]'));      // what is new comes before another check
      panel.append(make(`<label class="ota-row"><span><b>${say('own.auto')}</b></span><input type="checkbox" role="switch" data-own-auto></label>`), make('<button type="button" class="rw ota-open"><span></span></button>'), rest);
      for (const select of all('select')) {      // the choice itself stays the template's, hidden; the app's arrows or slider turn it
        const key = select.dataset.otaSelect, turn = by => { if (!select.disabled) pick(select, (select.selectedIndex + by + select.length) % select.length); };
        select.hidden = true;
        if (key === 'checkFrequency') {
          const step = field(key, `<div class="step"><button type="button" class="arr" aria-label="${say('own.before')}">${icon('wlewo')}</button><span role="status"></span><button type="button" class="arr" aria-label="${say('own.after')}">${icon('wprawo')}</button></div>`);
          step.firstChild.onclick = () => turn(-1); step.lastChild.onclick = () => turn(1);
        } else {
          const row = select.closest('.ota-row'), bar = field(key, '<b class="sv"></b>') && field(key, '<span class="sld"><i class="fil"></i><i class="gk"></i><input type="range" min="0" step="1"></span>'), input = bar.querySelector('input');
          row.classList.add('rw', 'sl'); input.setAttribute('aria-label', row.querySelector('span').textContent);
          const show = i => { const text = select.options[i]?.textContent || ''; bar.style.setProperty('--v', select.length > 1 ? 10 * i / (select.length - 1) : 0); row.querySelector('.sv').textContent = text; input.setAttribute('aria-valuetext', text); };
          input.oninput = () => { input.held = true; show(+input.value); }; input.onchange = () => { input.held = false; pick(select, +input.value); }; input.show = show;
        }
      }
      // The template paints its panel now and then and tells nobody. Each time it sets "disabled" of the check button: then ours is painted too.
      const button = find('[data-ota-action=check]'), own = Object.getOwnPropertyDescriptor(root.HTMLButtonElement.prototype, 'disabled');
      Object.defineProperty(button, 'disabled', { configurable: true, get() { return own.get.call(this); }, set(v) { own.set.call(this, v); root.queueMicrotask(paint); } });
      find('[data-own-auto]').onchange = e => auto(e.target.checked);
      find('.ota-open').onclick = () => { more = !more; paint(); };
      paint();
    }
    // Off: nothing downloads by itself. On: what the first question recommends; big versions keep asking.
    function auto(on) {
      wish = { on, until: Date.now() + 3000 }; const over = () => { wish = null; updates.changed(); };
      Promise.resolve().then(() => root.Capacitor.Plugins.Ota.setUpdateSettings({ smallFixes: on, shellUpdates: on, ...on ? {} : { majorUpdates: false } })).catch(over);
    }
    function paint() {
      if (!panel?.querySelector('.ota-more')) return;
      const find = s => panel.querySelector(s), text = (n, t) => { if (n.textContent !== t) n.textContent = t; };
      for (const select of panel.querySelectorAll('select')) {
        const row = select.closest('.ota-row'), range = row.querySelector('input[type=range]'), i = select.selectedIndex;
        if (!range) text(row.querySelector('.step>span'), select.options[i]?.textContent || '');
        else if (!range.held) { range.max = select.length - 1; range.value = i; range.show(i); }
        for (const x of row.querySelectorAll('input,button')) x.disabled = select.disabled;
      }
      const parts = root.OtaLogic.switches.automatic.map(k => find(`[data-ota-switch=${k}]`)), now = parts.some(x => x.checked), main = find('[data-own-auto]');
      if (wish && (wish.on === now || Date.now() > wish.until)) wish = null;
      main.checked = wish ? wish.on : now; main.disabled = !!wish || parts[0].disabled;
      text(find('.ota-open span'), say(more ? 'own.less' : 'own.more')); find('.ota-open').setAttribute('aria-expanded', more); find('.ota-more').hidden = !more;
    }
    function place() {
      const slot = page.querySelector('.ota-slot');
      if (!slot && panel) { panel = null; updates.settingsClosed(); }
      else if (slot && slot !== panel) { const again = !!panel; panel = slot; updates.renderSettings(slot); arrange(); buttons(slot); const list = slot.closest('.pg'); if (list && again) list.scrollTop = scroll; }
      else if (slot && !slot.querySelector('.ota-more')) arrange();      // drawn anew by the template, in another language
      if (panel) { buttons(panel); progress(panel); }
    }

    const tidy = () => { if (!updates) return; if (spoken !== lang()) { tell(); updates.changed(); } place(); notice(); windows(); watch.takeRecords(); };
    const watch = new root.MutationObserver(list => { tidy(); if (list.some(m => m.attributeName === 'data-is')) updates?.changed(); });
    updates = ui.mount({
      version, appName: 'Ostoja', notes: lines, texts: words, storage: 'ostoja.ota.', language: lang, theme: () => LOOK,
      canInterrupt: () => st.screen !== 'game' && st.sheet !== 'hello',      // a game on the screen is never interrupted, nor the language question of the first start: the question about updates comes after it
      ...releases ? { onWhatsNew() { app.DO.news(); tidy(); } } : {},      // all updates, on scrolls (src/ui/scrolls.js)
      showSettings() { st.sheet = 'settings'; st.tab = 'app'; app.draw(); tidy(); },
    });
    if (!updates) return null;
    watch.observe(page, { attributes: true, attributeFilter: ['data-is'], childList: true, subtree: true });
    watch.observe(doc.body, { childList: true });
    page.addEventListener('scroll', e => { if (e.target.classList?.contains('pg')) scroll = e.target.scrollTop; }, true);
    doc.body.addEventListener('click', e => { if (e.target.closest?.('.ota-button,.ota-close,.ota-open,.ota-slot .arr,.ota-slot input')) app.beep?.(); }, true);
    st.ota = true;
    return updates;
  }
  root.OstojaUpdates = { create };
})(globalThis);
