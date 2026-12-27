// How strong is every level of the bots, against people (tools/person.mjs) and against each other? Real rules, tale cards and awards on.
//   node tools/strength.mjs [--games 200] [--players 34] [--cores 2] [--size srednia] [--bots other/bots.js] [--seed 1] [--only osoba,nowicjusz,levels] [--levels 01234] [--time 170: seconds after which it stops and shows what it has]
// A person line: one person at a table where all others are bots of one level; par is 33 % with three players, 25 % with four. A level line: the stronger and the weaker level share the table in halves (four players) or one stronger among two weaker (three).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import { play } from './simulate.mjs'; import { person } from './person.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
if (!isMainThread) {
  if (workerData.bots) await import(pathToFileURL(resolve(workerData.bots)));
  const think = (v, l) => typeof l === 'string' ? person(v, l) : globalThis.OstojaBots.choose(v, l);
  parentPort.on('message', j => { if (!j) return process.exit(0); const o = play({ ...j, think }); parentPort.postMessage({ line: j.line, n: j.levels.length, won: o.winner !== null && j.levels[o.winner] === j.who, rounds: o.rounds, points: o.points.reduce((a, x, p) => a + (j.levels[p] === j.who ? x : 0), 0) / j.levels.filter(l => l === j.who).length, target: o.target }); });
} else {
  const games = +arg('games', 200), size = arg('size', 'srednia'), only = arg('only', 'osoba,nowicjusz,levels').split(','), jobs = [], start = Date.now(), seed0 = +arg('seed', 1), levels = [...arg('levels', '01234')].map(Number);
  // Rotate through every seat within each shape. Keep each game's seed, shape and seats the same when comparing different bots.
  const add = (line, who, seats) => {
    const shapes = OstojaMap.SHAPES;
    for (let i = 0; i < games; i++) {
      const shape = shapes[Math.floor(i / seats.length) % shapes.length];
      const levels = seats.map((_, p) => seats[(p + i) % seats.length]);
      jobs.push({ line, who, size, shape, seed: seed0 + i, extras: true, levels });
    }
  };
  for (const n of [...arg('players', '34')].map(Number)) for (const k of only) if (k === 'levels') for (const a of levels.filter(Boolean)) add(`${n}: level ${a} against ${a - 1}`, a, n === 3 ? [a, a - 1, a - 1] : Array.from({ length: n }, (_, p) => p % 2 ? a - 1 : a)); else for (const l of levels) add(`${n}: ${k} against ${l}`, k, [k, ...Array(n - 1).fill(l)]);
  jobs.sort((a, b) => a.seed - b.seed); const done = []; await Promise.all(Array.from({ length: +arg('cores', 2) }, () => new Promise((ok, bad) => { const w = new Worker(import.meta.filename, { workerData: { bots: arg('bots') }, argv: process.argv.slice(2) }), next = () => w.postMessage(Date.now() - start < 1000 * arg('time', 170) && jobs.shift() || null); w.on('message', r => { done.push(r); next(); }); w.on('error', bad); w.on('exit', ok); next(); })));
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length, rows = {};
  for (const line of [...new Set(done.map(r => r.line))].sort()) {
    const l = done.filter(r => r.line === line), wins = l.filter(r => r.won).length;
    rows[line] = { games: l.length, wins, 'wins %': +(100 * wins / l.length).toFixed(1), 'points of the first': +mean(l.map(r => r.points)).toFixed(1), target: l[0].target, rounds: +mean(l.map(r => r.rounds)).toFixed(1) };
  }
  console.table(rows); console.log(`${done.length} of ${done.length + jobs.length} games, ${((Date.now() - start) / 1000).toFixed(0)} s`);
}
