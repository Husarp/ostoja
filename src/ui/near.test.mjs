// The screens for playing over Bluetooth: two whole apps, one room on the host's phone (../nearby.js) and a pretended link (near-radio.mjs).
import test from 'node:test'; import assert from 'node:assert/strict'; import './in-polish.mjs'; import '../map.js'; import './moves.js'; import '../rules.js'; import '../bots.js'; import '../room.js'; import '../online.js'; import '../nearby.js'; import '../../tools/page-relay.js'; import './fx.js'; import './words.js'; import './trade.js'; import './costs.js'; import './tales.js'; import './stats.js'; import './extras.js'; import './hints.js'; import { letIn } from './let-in.mjs'; import { nearRadio } from './near-radio.mjs';
const node = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {}, remove() {} }, on: {}, addEventListener(k, f) { this.on[k] = f; }, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, width: 0 }), contains: () => true, innerHTML: '', offsetHeight: 700, offsetWidth: 340 });
globalThis.OstojaView = { create: () => ({ W: 125, z: 1, set() {}, look() {}, show() {}, whole() {}, zoom() {}, time() {}, see() {}, signs() {}, pos: () => '' }) }; await import('./save.js'); await import('./app.js');
const art = new Proxy({}, { get: () => ({ width: 90, height: 90 }) }), sleep = ms => new Promise(ok => setTimeout(ok, ms)), until = async (f, why, ms = 8000) => { for (const end = Date.now() + ms; !f();) { assert.ok(Date.now() < end, `never: ${why}`); await sleep(2); } };
const memory = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function app(radio, name, { store = memory({ 'ostoja.name': name }), why = null, relay = OstojaRelay.create({ delay: 0 }) } = {}) {
  const el = node(), kids = [node(), node(), node(), node()], faults = []; Object.defineProperty(el, 'children', { get: () => kids }); const p = radio?.phone(why), nearby = p ? OstojaNearby.create({ link: p.link, store, room: { pause: 1, show: 1 }, net: { retry: [5, 20], grace: 100, hush: 50 }, times: { idle: 100, linger: 20, heir: 300, seek: 40, look: 50 }, fault: (place, e) => faults.push(e) }) : null;
  const a = OstojaApp.mount(el, art, { store, nearby, connect: onchange => OstojaOnline.create({ url: 'http://page', store, onchange, Socket: relay.Socket, fetch: relay.fetch }), log: { report: (k, e) => faults.push(e), step() {} } }), html = () => kids[3].innerHTML;
  return { ...a, a, store, faults, radio: p, page: kids[3], html, tap(x) { const [k, ...v] = x.split(':'); assert.ok(html().includes(`data-a="${x}"`), `no button ${x} in ${html().slice(0, 1500)}`); a.DO[k](v.join(':')); a.draw(); }, stop() { a.end(); p?.die(); relay.end(); } };
}
test('without the plugin (a browser, an older app) the way is not shown', () => { const a = app(null, 'Ola'); a.tap('go:online'); assert.doesNotMatch(a.html(), /Bluetooth|linkby/); a.stop(); });
test('a room for phones around: created, found by the name of its host, the door, the game, the way back after a restart, the host leaves and the other one leads', async () => {
  const radio = nearRadio(), a = app(radio, 'Ola'); let b = app(radio, '<b>Kuba'); try { a.tap('go:online'); assert.equal(a.radio.asked.length, 0, 'no question before somebody starts to play this way'); a.tap('linkby:near'); for (const x of ['newroom', 'tojoin', 'rename', 'linkby:web']) assert.ok(a.html().includes(`data-a="${x}"`)); assert.doesNotMatch(a.html(), /obok siebie|Wi-|hotspot/i); a.tap('newroom'); assert.equal(a.radio.asked.length, 0); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room');
  assert.match(a.html(), /Pokój prowadzi<\/small><b class="nme">Ola/); assert.doesNotMatch(a.html(), /Kod pokoju|class="qr"|copycode/); const { code } = JSON.parse(a.store.getItem('ostoja.near.room'));
  b.tap('go:online'); b.tap('linkby:near'); b.tap('tojoin'); assert.match(b.html(), /Pokoje w pobliżu/); assert.match(b.html(), /role="status">Szukam pokoi/); assert.doesNotMatch(b.html(), /class="code"/); await until(() => b.html().includes(`data-a="goin:${code}"`), 'the room is seen'); assert.match(b.html(), /Ola/); assert.doesNotMatch(b.html(), /U kogo grasz/); b.tap(`goin:${code}`); await until(() => /Czekasz, aż Ola/.test(b.html()), 'he waits at the door'); assert.equal(b.radio.looking, false);
  await until(() => /data-a="letin:/.test(a.html()), 'the door'); assert.match(a.html(), /&#60;b&#62;Kuba|chce dołączyć/); await letIn(a); await until(() => b.st.screen === 'lobby', 'he is in'); assert.doesNotMatch(b.html(), /Na innych telefonach|Pokoje w pobliżu|class="code"/); assert.equal((b.html().match(/class="plot /g) || []).length, 9); await until(() => /data-a="launch"/.test(a.html()), 'two are enough'); a.tap('launch'); await until(() => a.st.screen === 'game' && b.st.screen === 'game', 'the game');
  const { store } = b, seat = b.st.game.s.me; b.stop(); b = app(radio, '', { store }); assert.match(b.html(), /Wróć do pokoju/); b.tap('resume'); await until(() => b.st.screen === 'game', 'back in the game'); assert.equal(b.st.game.s.me, seat);
  a.DO.sheet('quit'); a.draw(); assert.match(a.html(), /Gospodarzem zostanie .*Kuba/); assert.match(a.html(), /Zachowasz swoje miejsce i budowle/); a.tap('quit');
  await until(() => /Teraz ty jesteś gospodarzem/.test(b.st.game.say), 'he hears that he leads'); assert.equal(b.st.screen, 'game'); assert.equal(b.st.sheet, null); assert.equal(a.st.screen, 'menu');
  await until(() => !a.radio.label, 'the first phone stops hosting');
  await until(() => /Wróć do pokoju/.test(a.html()), 'the original host can return');
  a.tap('resume'); await until(() => a.st.screen === 'game' && !b.st.game.seats[0].away, 'the host returned to the original seat');
  assert.equal(a.st.game.s.me, 0); assert.deepEqual([...a.faults, ...b.faults], []);
  } finally { a.stop(); b.stop(); }
});
test('462: two Bluetooth hosts can be nearby and only the selected host gets a request', async () => {
  const radio = nearRadio(), a = app(radio, 'Ola'), b = app(radio, 'Kuba'), guest = app(radio, 'Iga');
  try {
    for (const host of [a, b]) for (const action of ['go:online', 'linkby:near', 'newroom', 'host']) host.tap(action);
    await until(() => [a, b].every(host => host.st.screen === 'lobby'), 'both rooms are open');
    const codes = [a, b].map(host => JSON.parse(host.store.getItem('ostoja.near.room')).code);
    for (const action of ['go:online', 'linkby:near', 'tojoin']) guest.tap(action);
    await until(() => codes.every(code => guest.html().includes(`data-a="goin:${code}"`)), 'both rooms are found');
    assert.doesNotMatch(guest.html(), /class="code"/);
    assert.deepEqual([a, b].map(host => /data-a="letin:/.test(host.html())), [false, false]);
    guest.tap(`goin:${codes[1]}`);
    await until(() => /data-a="letin:/.test(b.html()), 'only Kuba is asked');
    assert.doesNotMatch(a.html(), /data-a="letin:/);
    await letIn(b);
    await until(() => guest.st.screen === 'lobby', 'the guest is in the shared lobby');
  } finally { a.stop(); b.stop(); guest.stop(); }
});
test('no permission: said in plain words where it is needed, asked again only by a button', async () => {
  const radio = nearRadio(), a = app(radio, 'Ola', { why: 'denied' }); a.tap('go:online'); a.tap('linkby:near'); a.tap('tojoin'); await until(() => /Urządzenia w pobliżu/.test(a.html()), 'the words'); const n = a.radio.asked.length; a.draw(); a.draw(); await sleep(5); assert.equal(a.radio.asked.length, n); a.radio.why = null; a.tap('lookagain'); await until(() => a.radio.looking, 'it looks');
  a.tap('go:online'); await until(() => !a.radio.looking, 'it stops when somebody goes elsewhere'); a.radio.why = 'off'; a.tap('newroom'); a.tap('host'); await until(() => a.st.sheet === 'fault', 'the window'); assert.match(a.html(), /Włącz Bluetooth/); assert.equal(a.st.opening, false); assert.deepEqual(a.faults, []); a.stop();
});
test('the two ways do not mix: a room on the internet and one beside each other, the last one is offered', async () => {
  const radio = nearRadio(), relay = OstojaRelay.create({ delay: 0 }), store = memory({ 'ostoja.name': 'Ola' }); let a = app(radio, '', { store, relay }); a.tap('go:online'); a.tap('newroom'); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room on the server'); assert.match(a.html(), /Kod pokoju/); const web = JSON.parse(store.getItem('ostoja.online')).code; a.a.end(); a.radio.die();
  a = app(radio, '', { store, relay }); a.tap('go:online'); a.tap('linkby:near'); a.tap('newroom'); a.tap('host'); await until(() => a.st.screen === 'lobby', 'the room on this phone'); assert.doesNotMatch(a.html(), /Kod pokoju/); assert.equal(JSON.parse(store.getItem('ostoja.online')).code, web); a.a.end(); a.radio.die();
  a = app(radio, '', { store, relay }); a.tap('resume'); await until(() => a.st.screen === 'lobby', 'back'); assert.equal(a.st.near, true); a.DO.sheet('quit'); a.draw(); a.tap('quit'); await sleep(20); a.draw(); a.tap('resume'); await until(() => a.st.screen === 'lobby', 'the other one'); assert.equal(a.st.near, false); assert.match(a.html(), new RegExp(web)); assert.deepEqual(a.faults, []); a.stop();
});
test('online or Bluetooth: the choice stays for the next time, and the same buttons lie below', () => {
  const store = memory({ 'ostoja.name': 'Ola' }), radio = nearRadio(); let a = app(radio, '', { store }); a.tap('go:online'); assert.equal(a.st.near, false); const same = () => a.html().match(/data-a="[a-z:]+"/g).join(); const web = same(); a.tap('linkby:near'); assert.equal(same(), web); assert.equal(a.st.screen, 'online'); a.tap('go:menu'); a.tap('go:online'); assert.equal(a.st.near, true); a.stop();
  a = app(radio, '', { store }); a.tap('go:online'); assert.equal(a.st.near, true); assert.match(a.html(), /aria-pressed="true"><u[^>]*><\/u><u[^>]*><\/u><span><i class="ic i-k-bluetooth/); a.stop(); a = app(null, '', { store }); a.tap('go:online'); assert.equal(a.st.near, false, 'a phone that cannot'); a.stop();
});
test('the host is gone without a word: the guest leads after a while, one message says so, and in the room too the question says who is next', async () => {
  const radio = nearRadio(), a = app(radio, 'Ola'), b = app(radio, 'Kuba'); for (const x of ['go:online', 'linkby:near', 'newroom', 'host']) a.tap(x); await until(() => a.st.screen === 'lobby', 'the room'); const { code } = JSON.parse(a.store.getItem('ostoja.near.room')); for (const x of ['go:online', 'linkby:near', 'tojoin']) b.tap(x); await until(() => b.html().includes(`goin:${code}`), 'seen'); b.tap(`goin:${code}`); await letIn(a); await until(() => b.st.screen === 'lobby', 'in');
  a.DO.sheet('quit'); a.draw(); assert.match(a.html(), /Gospodarzem zostanie Kuba/); a.DO.close(); a.draw(); await until(() => /data-a="launch"/.test(a.html()), 'two are enough'); a.tap('launch'); await until(() => b.st.screen === 'game', 'the game'); await sleep(30); a.stop(); await until(() => /Teraz ty jesteś gospodarzem/.test(b.st.game.say), 'he leads'); assert.equal(b.st.sheet, null); assert.deepEqual(b.faults, []); b.stop();
});
