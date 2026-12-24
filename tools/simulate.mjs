// Plays whole games between bots, in parallel, and prints what came out.
//   node tools/simulate.mjs                         every map and number of players with the target from src/rules.js
//   node tools/simulate.mjs levels                  win rates by level and by seat
//   options: --games 40 (per line) --level 1 --size duza --players 4 --target 20 --rule wszyscy --seed 1 --cores 4 --pair 21 (levels: only hard against normal) --extras 1 (tale cards and awards) --paused 1 (with thief and knights)
import { fork } from 'node:child_process'; import os from 'node:os'; import '../src/map.js'; import '../src/ui/moves.js'; import '../src/rules.js'; import '../src/bots.js';
const R = OstojaRules, B = OstojaBots;

export function play({ size = 'srednia', shape = 'wyspa', levels, target, tradeRule = 'tura', seed = 1, extras = false, each = null, more = {} }) {      // more: further options of the game, e.g. { thief: true, knights: true }
  let s = R.create({ map: OstojaMap.make({ seed, size, shape }), players: levels.length, target, tradeRule, seed: seed + 5000, ...(extras ? { tales: true, awards: true } : {}), ...more }), moves = 0, slowest = 0, spent = 0, gap = 0; const asked = new Set(), made = {}, played = {};
  const act = p => { const v = R.view(s, p), t = performance.now(), m = B.choose(v, levels[p]), d = performance.now() - t; spent += d; if (moves > 200) slowest = Math.max(slowest, d); if (m) { each?.(s, m, v); s = R.apply(s, m); moves++; made[m.type] = (made[m.type] || 0) + 1; if (m.type === 'play') played[m.kind] = (played[m.kind] || 0) + 1; for (const e of s.last) if (e.type === 'award') made['award ' + e.award] = (made['award ' + e.award] || 0) + 1; gap = Math.max(gap, s.round - s.gained); } return m; };
  // The order of a room (src/room.js): whoever is asked answers first; then an offer of somebody not on turn that everybody has answered is taken or given up by its owner;
  // with trade between everybody the others get a word in once per turn; then the player on turn moves.
  while (!s.over) {
    if (moves > 100000) throw new Error(`Game never ends: ${JSON.stringify({ size, shape, levels, target, seed })}`);
    const [p] = R.waiting(s), main = s.phase === 'main', must = q => { if (!act(q)) throw new Error(`Bot ${q} does not move in phase ${s.phase}`); };
    if (!main || p !== s.turn) { must(p); continue; }
    const read = s.offers.find(o => o.from !== s.turn && o.to.every(q => o.answers[q])); if (read) { const m = B.choose(R.view(s, read.from), levels[read.from]); if (m?.type === 'take') must(read.from); else { s = R.apply(s, { type: 'cancel', player: read.from, offer: read.id }); moves++; } continue; }
    const turn = `${s.round},${s.turn}`; if (tradeRule === 'wszyscy' && !asked.has(turn)) { asked.add(turn); for (let q = 0; q < s.players; q++) if (q !== s.turn && s.phase === 'main' && !s.over) act(q); continue; }
    must(p);
  }
  return { rounds: s.round, ...s.over, target: s.target, moves, slowest, spent, gap, made, knights: s.knights.length, ...(extras ? { played, deck: s.deck.length, awards: s.awards } : {}) };
}

if (process.send) process.on('message', jobs => { if (!jobs) return process.exit(0); process.send(jobs.map(j => ({ ...j, out: play(j) }))); });
else if (import.meta.filename === process.argv[1]) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, games = +arg('games', 40), level = +arg('level', 1), seed0 = +arg('seed', 1), rule = arg('rule', 'tura'), extras = !!+arg('extras', 0), more = +arg('paused', 0) ? { thief: true, knights: true } : {}, cores = Math.max(1, Math.min(+arg('cores', 99), Math.floor(os.cpus().length / 2))), sizes = arg('size') ? [arg('size')] : ['srednia', 'duza', 'ogromna'], counts = arg('players') ? [+arg('players')] : [2, 3, 4, 5, 6], shapes = OstojaMap.SHAPES, jobs = [], start = Date.now();
  if (process.argv[2] === 'levels') for (const [a, b] of arg('pair') ? [[...arg('pair')].map(Number)] : [[1, 0], [2, 1], [2, 0]]) for (const size of sizes) for (const n of arg('players') ? counts : [2, 4]) for (let i = 0; i < games; i++) jobs.push({ line: `${a} against ${b}, ${size}, ${n} players`, strong: a, size, shape: shapes[(i >> 1) % 4], tradeRule: rule, extras, more, seed: seed0 + (i >> 1), target: arg('target') ? +arg('target') : undefined, levels: Array.from({ length: n }, (_, p) => (p + i) % 2 ? b : a) });      // each map twice, with the seats swapped
  else for (const size of sizes) for (const n of counts) { const target = arg('target') ? +arg('target') : R.target(size, n, extras); if (target) for (let i = 0; i < games; i++) jobs.push({ line: `${size}, ${n} players`, size, shape: shapes[i % 4], tradeRule: rule, extras, more, seed: seed0 + i, target, levels: Array(n).fill(level) }); }
  const queue = jobs.sort((a, b) => (a.seed * 31 + a.levels.length) % 97 - (b.seed * 31 + b.levels.length) % 97), done = [];
  await Promise.all(Array.from({ length: cores }, () => new Promise((ok, bad) => { const w = fork(import.meta.filename), next = () => { const part = queue.splice(0, 4); w.send(part.length ? part : null); }; w.on('message', l => { done.push(...l); next(); }); w.on('exit', c => c ? bad(new Error('worker stopped')) : ok()); next(); })));
  const mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1), at = (l, q) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))], pct = x => (100 * x).toFixed(0) + '%', rows = {};
  const wins = (l, f) => l.reduce((s, j) => s + (j.out.winner !== null && f(j.out.winner, j) ? 1 : 0), 0), trades = o => (o.made.accept || 0) + (o.made.take || 0), sumOf = (l, f) => l.reduce((s, o) => s + f(o), 0);
  for (const line of [...new Set(done.map(j => j.line))].sort()) {
    const l = done.filter(j => j.line === line), out = l.map(j => j.out), n = l[0].levels.length;
    rows[line] = { games: l.length, target: out[0].target, rounds: mean(out.map(o => o.rounds)).toFixed(1), 'rounds 10-90%': `${at(out.map(o => o.rounds), .1)}-${at(out.map(o => o.rounds), .9)}`, reached: pct(mean(out.map(o => +(o.reason === 'cel')))), draws: out.filter(o => o.draw).length, 'longest wait': Math.max(...out.map(o => o.gap)), points: mean(out.map(o => mean(o.points))).toFixed(1), ...(l[0].strong !== undefined ? { 'stronger wins': pct(wins(l, (w, j) => j.levels[w] === j.strong) / l.length) } : {}), seats: Array.from({ length: n }, (_, p) => pct(wins(l, w => w === p) / l.length)).join(' '), trades: mean(out.map(trades)).toFixed(1), 'offers a turn': (sumOf(out, o => o.made.offer || 0) / sumOf(out, o => o.made.end || 1)).toFixed(2), 'offers traded': pct(sumOf(out, trades) / (sumOf(out, o => o.made.offer || 0) || 1)), 'given away': mean(out.map(o => o.made.discard || 0)).toFixed(1), knights: mean(out.map(o => o.knights)).toFixed(1), 'ms/move': (out.reduce((s, o) => s + o.spent, 0) / out.reduce((s, o) => s + o.moves, 0)).toFixed(2), 'slowest ms': Math.max(...out.map(o => o.slowest)).toFixed(0) };
  }
  console.table(rows);
  if (extras) { const g = done.map(j => j.out), per = f => mean(g.map(f)).toFixed(2), table = {}; for (const [k, t] of Object.entries(R.TALES)) table[t.name] = { 'in the deck': mean(done.map(j => k === 'zaciag' && !j.more.knights ? 0 : t.deck[j.levels.length - 2])).toFixed(1), 'played a game': k === 'kronika' ? per(o => o.kronika.reduce((a, b) => a + b, 0)) + ' held' : per(o => o.played[k] || 0) }; console.table(table); console.log(`cards bought ${per(o => o.made.buy || 0)}, left in the deck ${per(o => o.deck)}`); for (const [k, a] of Object.entries(R.AWARDS)) console.log(`${a.name}: held at the end in ${pct(mean(g.map(o => +(o.awards[k] !== null))))}, by the winner in ${pct(mean(g.map(o => +(o.winner !== null && o.awards[k] === o.winner))))}, changed ${per(o => o.made['award ' + k] || 0)} times`); }
  if (process.argv[2] === 'levels') for (const n of new Set(done.map(j => j.line.split(',')[0]))) { const l = done.filter(j => j.line.startsWith(n + ',')); console.log(`${n}: the stronger level wins ${pct(wins(l, (w, j) => j.levels[w] === j.strong) / l.length)} of ${l.length} games`); }
  console.log(`${done.length} games, ${cores} processes, ${((Date.now() - start) / 1000).toFixed(0)} s`);
}
