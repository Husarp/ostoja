// For the tests with two whole apps in one room: the host sees who asks to come in and lets them in, and puts bots on seats, all with the buttons of the waiting room.
const sleep = ms => new Promise(ok => setTimeout(ok, ms)), html = p => p.page?.innerHTML ?? p.html();
async function until(f, why) { for (const end = Date.now() + 8000; !f();) { if (Date.now() > end) throw new Error(`never: ${why}`); await sleep(2); } }
export async function letIn(host, yes = true) { let m; await until(() => m = /data-a="letin:(\d+)"/.exec(html(host)), 'somebody asks to come in'); await sleep(420); host.DO[yes ? 'letin' : 'shutout'](m[1]); host.draw(); }      // 420: a tap right after the window came decides nothing
export async function addBots(host, ...seats) { for (const i of seats) { host.DO.addbot(i); await until(() => new RegExp(`data-a="pick:${i}"`).test(html(host)), `a bot on seat ${i}`); } }
