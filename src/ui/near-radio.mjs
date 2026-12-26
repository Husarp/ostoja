// For the tests: phones around each other, with something that behaves like Android's NearbyPlugin.kt. Everything arrives in order, `delay` ms late; a link can break, a message can get lost (then its link breaks a moment later, as NearbyPlugin.kt sees to it), a phone can be out of reach: of everybody (die), or of some, radio.apart = (p, q) => true.
//   const radio = nearRadio(); const phone = radio.phone(); OstojaNearby.create({ link: phone.link, store })
export function nearRadio({ delay = 0 } = {}) {
  const phones = new Set(), later = f => setTimeout(f, delay), radio = { delay, phones, sent: 0, lose: () => false, apart: () => false, phone, cut: () => { for (const p of phones) p.cut(); } }; let ids = 0;
  function phone(why = null) {
    const on = {}, links = new Map(), p = { why, label: null, looking: false, gone: false, links, asked: [], hosted: 0 }, say = (name, data) => { if (!p.gone) for (const f of on[name] || []) f(data); };
    const tell = f => new Promise((ok, no) => later(() => { if (p.gone) return; try { ok(f() ?? {}); } catch (e) { no(e); } })), hosts = () => [...phones].filter(q => q !== p && q.label && !q.gone && !radio.apart(p, q)), term = q => +q.label.split('|')[2] || 0;
    const drop = (id, both) => { const l = links.get(id); if (!l) return; links.delete(id); if (both) say('disconnected', { id }); later(() => { if (l.phone.links.delete(l.id)) l.phone.say('disconnected', { id: l.id }); }); };
    Object.assign(p, { say, cut() { for (const id of [...links.keys()]) drop(id, true); }, die() { p.gone = true; p.label = null; for (const id of [...links.keys()]) drop(id); phones.delete(p); }, seen(q) { if (p.looking && !radio.apart(p, q)) say('found', { code: q.label.slice(0, 6), name: q.label.slice(7) }); } });
    p.link = {
      addListener: async (name, f) => { (on[name] ??= []).push(f); }, ready: async o => { p.asked.push(o); return p.why ? { why: p.why } : {}; },
      host: ({ label }) => tell(() => { p.label = label; p.hosted++; for (const q of phones) if (q !== p) q.seen(p); }), unhost: () => tell(() => { const { label } = p; p.label = null; if (label) for (const q of phones) if (q.looking) q.say('missing', { code: label.slice(0, 6) }); }),
      search: () => tell(() => { p.looking = true; for (const q of hosts()) p.seen(q); }), rest: () => tell(() => { p.looking = false; }),
      join: ({ code }) => tell(() => { const q = hosts().filter(x => x.label.startsWith(code)).sort((a, b) => term(b) - term(a))[0]; if (!q) throw new Error('not found'); const mine = `n${++ids}`, theirs = `n${++ids}`; links.set(mine, { phone: q, id: theirs }); q.links.set(theirs, { phone: p, id: mine }); q.say('connected', { id: theirs }); return { id: mine }; }),
      send: async ({ id, text }) => { const l = links.get(id); if (!l) throw new Error('not connected'); radio.sent++; if (radio.lose(text)) return void setTimeout(() => drop(id, true), delay + 20); later(() => { if (l.phone.links.has(l.id)) l.phone.say('message', { id: l.id, text }); }); },
      close: ({ id }) => tell(() => { if (id) drop(id); else { p.label = null; p.looking = false; for (const x of [...links.keys()]) drop(x); } }),
    };
    phones.add(p); return p;
  }
  return radio;
}
