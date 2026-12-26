// "Send a report" in the settings: the window, the waiting box, and the way to the server (AppRelay src/ostoja-feedback.js).
// A report goes only when the player taps Send. It waits on the phone until the server has it; this phone is known to the server only by a random number.
(root => {
  const API = '/v1/ostoja/', BOX = 'ostoja.outbox', SENT = 'ostoja.reports', PHONE = 'ostoja.phone', DRAFT = 'ostoja.draft', DAY = 86_400_000, MAX = 1000, A_DAY = 3, GAP = 60_000, WIDE = 720, BYTES = 200 * 1024, ASK = DAY / 2;
  const KINDS = ['bug', 'lag', 'idea', 'other'], PLACES = { menu: ['games', 'new', 'online', 'rules', 'update'], game: ['island', 'cards', 'trade', 'build', 'dice', 'texts'], end: ['points', 'stats'], sets: ['sound', 'look', 'dice', 'game', 'app'], else: [] };

  // The picture a player picked, made small enough: at most 720 points wide and 200 KB. Drawing it anew also drops what a photo knows about its place and camera.
  async function shrink(file) {
    const url = URL.createObjectURL(file); try {
      const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('not a picture')); im.src = url; });
      for (let w = Math.min(WIDE, im.naturalWidth), q = .8, n = 0; n < 6; n++, w = Math.round(w * .8), q = Math.max(.5, q - .1)) {
        const c = document.createElement('canvas'); c.width = w; c.height = Math.max(1, Math.round(im.naturalHeight * w / im.naturalWidth)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const out = c.toDataURL('image/webp', q); c.width = c.height = 0; if (!out.startsWith('data:image/webp')) break; if ((out.length - 23) * .75 <= BYTES) return out;
      }
      throw new Error('too large');
    } finally { URL.revokeObjectURL(url); }
  }
  // The phone in the words of its browser: model, Android, browser
  function device(nav = root.navigator || {}) {
    const ua = String(nav.userAgent || ''), a = /Android ([\d.]+)(?:; ([^;)]+?))?(?: Build[^;)]*)?[;)]/.exec(ua), scr = root.screen;
    return { model: a?.[2] && a[2] !== 'K' ? a[2] : '', system: a ? `Android ${a[1]}` : ua.match(/\(([^;)]+)/)?.[1] || '', browser: /Chrome\/([\d]+)/.exec(ua)?.[1] || '', memory: nav.deviceMemory ? `${nav.deviceMemory} GB` : '', cores: nav.hardwareConcurrency || 0, screen: scr ? `${scr.width}×${scr.height} ×${Math.round((root.devicePixelRatio || 1) * 100) / 100}` : '' };
  }

  root.OstojaReport = c => {
    const { st, words: W, sq, B, btn, ic, esc, keep, page, log, hide, server, draw } = c, now = c.now || Date.now, get = c.fetch || ((...a) => root.fetch(...a)), say = (k, o) => W.say(`rep.${k}`, o);
    const box = f => { try { return f(); } catch { return undefined; } }, read = (k, or) => { const v = box(() => JSON.parse(keep.getItem(k))); return Array.isArray(v) ? v : or; }, write = (k, v) => { try { keep.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
    const hex = n => [...(root.crypto?.getRandomValues?.(new Uint8Array(n)) || Array.from({ length: n }, () => Math.random() * 256 | 0))].map(x => x.toString(16).padStart(2, '0')).join('');
    const phone = () => { let p = box(() => keep.getItem(PHONE)); if (!/^[0-9a-f]{24}$/.test(p || '')) { p = hex(12); box(() => keep.setItem(PHONE, p)); } return p; };
    let model = '', sending = false, asked = 0; const blank = () => ({ kind: '', place: '', text: '', pic: '', note: '', pop: '', open: '', was: {} });
    const rep = () => st.rep ??= { ...blank(), text: box(() => keep.getItem(DRAFT))?.slice(0, MAX) || '' };

    // ---- what goes along
    const clearDice = () => !!root.OstojaDice?.LOOKS?.find(l => l.id === st.look.dice)?.clear, plain = () => st.look.quality === 'lekka' || st.look.quality === 'auto' && root.OstojaView?.simple !== false;
    function about() {
      const d = device(), s = root.OstojaMeter?.seen, list = (hide(log?.list?.() || [])).slice(-3).reverse().map(e => ({ what: e.what.slice(0, 300), stack: e.stack.slice(0, 600), version: e.version, screen: e.screen, count: e.count, last: new Date(e.last).toISOString() }));
      const out = { ...d, model: model || d.model, language: st.lang, simpleFields: plain(), quality: st.look.quality, dice: st.look.dice, ...s?.ms > 5000 ? { framesPerSecond: Math.round(s.n / s.ms * 1000), late: `${Math.round(s.late / s.ms * 100)}%`, stops: s.halts } : {}, errors: list };
      while (JSON.stringify(out).length > 7000 && out.errors.length) out.errors.pop(); return out;
    }

    // ---- the window
    const pop = (title, body, c = '') => `<div class="veil_" data-a="rpop:" role="button" aria-label="${W.say('close')}"></div><div class="flo pn-maly ${c}"><h5>${title}</h5><div class="roll">${body}</div></div>`, line = (a, text, on, c = 'oq') => btn(a, text, `${c}${on ? ' on' : ''}`, '', ` aria-pressed="${!!on}"`);
    const place = p => { const [g, x] = p.split('.'); return x ? `${say(`at.${g}`)}: ${say(`at.${g}.${x}`)}` : say(`at.${g}`); };
    const try_ = (a, l, on) => btn(a, `<span>${l}</span><i class="tgl"><i class="x-kw"></i>${ic('ptaszek')}</i>`, `rw${on ? ' on' : ''}`, l, ` aria-pressed="${on}"`);
    const POPS = {
      kind: r => pop(say('kind'), KINDS.map(k => line(`rkind:${k}`, say(`kind.${k}`), r.kind === k)).join('')),
      place: r => pop(say('place'), Object.entries(PLACES).map(([g, l]) => l.length ? `${btn(`ropen:${g}`, `<span>${say(`at.${g}`)}</span><i class="arq"></i>`, `gq${r.open === g ? ' op' : ''}`, '', ` aria-expanded="${r.open === g}"`)}${r.open === g ? l.map(x => line(`rplace:${g}.${x}`, say(`at.${g}.${x}`), r.place === `${g}.${x}`, 'sq_')).join('') : ''}` : line(`rplace:${g}`, say(`at.${g}`), r.place === g, 'gq')).join('')),
      // Whoever says it lags hears first what a setting cures. Only what is not so already.
      lag: r => pop(say('lag'), `<p>${say('lag.note')}</p>${r.ask.fields ? try_('rplain', say('lag.fields'), plain()) : ''}${r.ask.dice ? try_('rdice', say('lag.dice'), !clearDice()) : ''}<div class="two">${B('on', 'rpop:', say('lag.write'))}${B('off', 'rtry', say('lag.try'))}</div>`, 'lag_'),
      what: () => { const { errors, ...d } = about(), rows = { version: st.version, ...d }; return pop(say('what'), `<p>${say('what.note')}</p><dl>${Object.entries(rows).filter(([, v]) => v !== '' && v !== 0).map(([k, v]) => `<dt>${say(`d.${k}`)}</dt><dd>${v === true ? say('yes') : v === false ? W.say('no') : k === 'dice' ? W.say(`dice.${v}`) : k === 'quality' ? W.say(`quality.${v}`) : esc(String(v))}</dd>`).join('')}</dl>${errors.length ? `<h6>${say('what.errors')}</h6>${errors.map(e => `<pre>${esc(`${e.what} (${e.version}, ${e.screen}, ×${e.count}, ${e.last})\n${e.stack}`)}</pre>`).join('')}` : `<p>${say('what.none')}</p>`}`, 'what_'); },
      sent: r => pop(say(r.sent === 'wait' ? 'wait' : 'thanks'), `<i class="ink d-${{ bug: 'hammer', lag: 'die', idea: 'sun', other: 'leaf' }[r.kind] || 'leaf'}"></i><p>${say(r.sent === 'wait' ? 'wait.note' : 'thanks.note')}</p>${B('off', 'rend', W.say('close'))}`, 'sent_'),
    };
    const field = (l, a, v, empty, more = '') => `<div class="fq"><span>${l}${more && `<small>${more}</small>`}</span>${btn(a, `<b>${v || empty}</b><i class="arq"></i>`, `selq${v ? '' : ' em'}`, `${l} ${v || empty}`)}</div>`;
    const report = () => { const r = rep(); return `<section class="pn stg rpt pn-okno u-app"><i class="plc"></i><div class="hd2"><h4>${say('title')}</h4>${sq('sheet:settings', 'krzyzyk', W.say('close'))}</div>${field(say('kind'), 'rpop:kind', r.kind && say(`kind.${r.kind}`), say('choose'))}${field(say('place'), 'rpop:place', r.place && place(r.place), say('choose.may'), say('may'))}
<label class="bxq"><textarea class="rtx" maxlength="${MAX}" placeholder="${say('text')}" aria-label="${say('text')}"></textarea><small class="rcnt"></small></label>
${r.pic ? `<div class="picq"><img src="${r.pic}" alt="${say('pic.mine')}">${B('on', 'rnopic', say('pic.off'))}</div>` : `<div class="picq">${B('on', 'rpic', say(r.busy ? 'pic.busy' : 'pic'))}</div>`}<input class="rfile" type="file" accept="image/*" aria-label="${say('pic')}" hidden>${r.note ? `<p class="nope_" role="alert">${say(`no.${r.note}`)}</p>` : ''}${B('1', 'rsend', say('send'))}${btn('rpop:what', say('what'), 'whq')}${r.pop ? POPS[r.pop](r) : ''}</section>`; };
    // The text is never part of the drawn page, so typing does not draw it anew and the keyboard stays open.
    const count = t => { const n = t.parentNode?.querySelector?.('.rcnt'); if (n) n.textContent = `${t.value.length} / ${MAX}`; };
    const size = t => {
      if (!t.style) return;
      t.style.height = '0px';
      t.style.height = `${t.scrollHeight}px`;
    };
    function after() {
      const t = st.sheet === 'report' && page.querySelector?.('.rtx');
      if (!t) return;
      const text = rep().text;
      if (t.value !== text) { t.value = text; size(t); }
      else if (!t.style?.height) size(t);
      count(t);
    }
    function typed(t) { rep().text = t.value.slice(0, MAX); box(() => keep.setItem(DRAFT, rep().text)); size(t); count(t); }
    async function picked(file) { const r = rep(); if (!file) return; r.busy = true; r.note = ''; draw(); try { r.pic = await (c.shrink || shrink)(file); } catch { r.note = 'pic'; } r.busy = false; draw(); }

    // ---- the way to the server
    const call = async (path, body) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30_000); t.unref?.(); try { const res = await get(`${server}${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal }); return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) }; } finally { clearTimeout(t); } };
    // The oldest first. What the server will never take goes; whatever else fails waits for the next time.
    async function flush(mine) {      // says what became of the report `mine`
      if (sending) return 'network'; sending = true; let said = 'ok'; try {
        for (let l; (l = read(BOX, [])).length;) { const res = await call('feedback', l[0]).catch(() => null); if (!res || !res.ok && ![400, 403].includes(res.status)) return res?.body?.error || 'network'; write(BOX, read(BOX, []).filter(x => x.id !== l[0].id)); if (!res.ok && l[0].id === mine) said = res.status === 403 ? 'blocked' : 'bad'; }
        return said;
      } finally { sending = false; }
    }
    // What became of the earlier ones: asked at most twice a day, and only while something is open.
    async function answers() {
      const l = read(SENT, []); if (now() - asked < ASK || !l.some(x => x.answer === undefined && now() - x.at < 180 * DAY)) return; asked = now();
      const res = await call('feedback/answers', { phone: phone() }).catch(() => null); if (!res?.ok || !Array.isArray(res.body)) return; const done = new Map(res.body.map(x => [x.id, String(x.answer || '')])), fresh = l.filter(x => x.answer === undefined && done.has(x.id));
      if (fresh.length) { write(SENT, read(SENT, []).map(x => done.has(x.id) ? { ...x, answer: done.get(x.id) } : x)); if (st.sheet === 'settings') draw(); }
    }
    const mail = () => { if (!server) return; void flush().catch(() => {}); void answers().catch(() => {}); };
    async function send() {
      const r = rep(), t = r.text.trim(), at = now(), mine = read(SENT, []).filter(x => at - x.at < DAY), no = why => { r.note = why; draw(); }; if (r.going) return;
      if (!r.kind) { r.pop = 'kind'; return draw(); } if (!t) return no('text'); if (r.busy) return; if (mine.length >= A_DAY) return no('day'); if (mine.some(x => at - x.at < GAP)) return no('minute');
      const one = { id: `${at.toString(36)}-${hex(4)}`, phone: phone(), kind: r.kind, place: r.place, text: t, version: String(st.version), info: about(), picture: r.pic.split(',')[1] || '' };
      if (!write(BOX, [...read(BOX, []), one])) return no('space'); r.going = true; r.note = '';
      const said = await flush(one.id); r.going = false; if (said === 'blocked' || said === 'bad') return no(said);
      write(SENT, [...read(SENT, []), { id: one.id, at, text: t.slice(0, 40) }].slice(-20)); box(() => keep.removeItem(DRAFT)); Object.assign(r, blank(), { kind: r.kind, pop: 'sent', sent: said === 'ok' ? 'ok' : 'wait' }); draw();
    }
    // In the settings, under "App": the way in, and what became of the last ones
    const entry = () => server ? `<div class="blk rin">${B('on', 'report', say('title'))}${read(SENT, []).filter(x => x.answer !== undefined).slice(-2).reverse().map(x => `<small class="sm">“${esc(x.text)}${x.text.length >= 40 ? '…' : ''}” ${x.answer ? say('fixed', { v: esc(x.answer) }) : say('done')}</small>`).join('')}</div>` : '';

    const first = () => root.OstojaDice?.LOOKS?.find(l => !l.clear)?.id;
    const actions = {
      report() { rep(); st.sheet = 'report'; root.navigator?.userAgentData?.getHighEntropyValues?.(['model']).then(x => { model = x.model || ''; }, () => {}); mail(); },
      rpop(v) { const r = rep(); r.pop = v; r.note = ''; if (v === 'place') r.open = r.place.split('.')[0]; }, ropen(g) { const r = rep(); r.open = r.open === g ? '' : g; }, rplace(v) { const r = rep(); r.place = r.place === v ? '' : v; r.pop = ''; },
      rkind(k) { const r = rep(); r.kind = k; r.ask = { fields: !plain(), dice: clearDice() }; r.pop = k === 'lag' && (r.ask.fields || r.ask.dice) ? 'lag' : ''; },
      rplain() { const r = rep(); if (plain()) c.set(`look.quality=${r.was.quality || 'auto'}`); else { r.was.quality = st.look.quality; c.set('look.quality=lekka'); } }, rdice() { const r = rep(); if (clearDice()) { r.was.dice = st.look.dice; c.set(`look.dice=${first()}`); } else if (r.was.dice) c.set(`look.dice=${r.was.dice}`); },
      rtry() { const r = rep(); if (r.ask.fields && !plain()) actions.rplain(); if (r.ask.dice && clearDice()) actions.rdice(); r.pop = ''; r.kind = ''; st.sheet = null; c.shut(); },
      rpic() { if (!rep().busy) page.querySelector?.('.rfile')?.click?.(); }, rnopic() { rep().pic = ''; }, rsend() { void send(); }, rend() { st.rep = null; st.sheet = 'settings'; },
    };
    // Back: first the small window, then the report itself; false = nothing of ours is open
    const back = () => { if (st.sheet !== 'report') return false; const r = rep(); if (r.pop === 'sent') actions.rend(); else if (r.pop) r.pop = ''; else st.sheet = 'settings'; return true; };
    return { sheets: { report }, actions, entry, after, typed, picked, mail, back, about, flush, answers };
  };
  Object.assign(root.OstojaReport, { device, shrink, KINDS, PLACES });
})(globalThis);
