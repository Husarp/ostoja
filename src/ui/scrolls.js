// "What is new": every update as a parchment scroll. The newest lies open, the older ones are rolled up and sealed; a tap unrolls or rolls them up.
// releases: [{ version, date, notes: [Polish], en: [English] }], the newest first. Small fixes (0.4.1) lie on the scroll of their version (0.4).
(root => {
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), TIME = 420, SIDE = ['tower', 'spruce', 'anchor', 'house', 'sheep'], LOW = ['mountains', 'grain', 'sheep'];      // drawings in ink on the empty places of the parchment
  function groups(releases) {
    const out = [];
    for (const r of releases || []) { const label = r.version.split('.').slice(0, 2).join('.'), last = out[out.length - 1]; if (last?.label === label) last.all.push(r); else out.push({ label, all: [r] }); }
    return out;
  }
  const day = (date, lang, year) => { if (!date) return ''; const d = new Date(`${date}T12:00:00`); return d.toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', ...String(d.getFullYear()) === year ? {} : { year: 'numeric' } }); };
  function html(releases, lang) {
    let n = 0;      // the blots before the lines: eight much alike, never the same twice in a row
    const all = groups(releases), year = all[0]?.all[0].date?.slice(0, 4), when = r => `<time>${day(r.date, lang, year)}</time>`, list = r => `<ul>${((lang === 'pl' ? r.notes : r.en) || r.notes || []).map(x => `<li class="bl${n++ * 5 % 8}">${esc(x)}</li>`).join('')}</ul>`;
    return `<div class="nwl">${all.map((g, i) => `<div class="zw${i ? '' : ' open'}" data-v="${g.label}"><div class="zwl"${i ? ' style="height:0;visibility:hidden"' : ''}><div class="sheet_"><button class="top_" data-a="unroll:${g.label}" aria-expanded="true"><b>${g.label}</b>${when(g.all[0])}</button><i class="ink d-${SIDE[i % SIDE.length]}"></i>${
      g.all.map((r, k) => `${g.all.length > 1 ? `<h6>${r.version}${k ? when(r) : ''}</h6>` : ''}${list(r)}`).join('')}${g.all.reduce((s, r) => s + (r.notes || []).length, 0) > 4 ? `<i class="ink low d-${LOW[i % LOW.length]}"></i>` : ''}</div></div><button class="rol" data-a="unroll:${g.label}" aria-expanded="false"${i ? '' : ' style="visibility:hidden"'}><b>${g.label}</b>${when(g.all[0])}</button></div>`).join('')}</div>`;
  }
  // The roll travels down and leaves the parchment behind it; rolling up is the same way back.
  function toggle(box, still) {
    const leaf = box.querySelector('.zwl'), roll = box.querySelector('.rol'), open = !box.classList.contains('open'); if (box.dataset.busy) return;
    const done = () => { delete box.dataset.busy; box.classList.remove('moves'); leaf.style.height = open ? '' : '0'; leaf.style.visibility = open ? '' : 'hidden'; roll.style.visibility = open ? 'hidden' : ''; };
    box.classList.toggle('open', open);
    if (still || !leaf.animate) return done();
    leaf.style.visibility = roll.style.visibility = ''; leaf.style.height = ''; box.dataset.busy = '1'; box.classList.add('moves');
    const full = leaf.offsetHeight, low = roll.offsetHeight, how = { duration: Math.min(700, TIME + full * .3), easing: 'cubic-bezier(.35,.1,.25,1)', direction: open ? 'normal' : 'reverse' };
    // Closed: no parchment and the whole roll. Open: the roll lies on the lower edge of the parchment and is gone.
    const a = leaf.animate([{ height: '0px' }, { height: `${full}px` }], how);
    roll.animate([{ marginTop: '0px', opacity: 1 }, { marginTop: `${-low * .75}px`, opacity: 1, offset: .85 }, { marginTop: `${-low}px`, opacity: 0 }], how);
    a.onfinish = a.oncancel = done;
  }
  root.OstojaScrolls = { html, toggle, groups };
})(globalThis);
