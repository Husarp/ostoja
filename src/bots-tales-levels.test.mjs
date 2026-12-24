// Are the levels still clearly apart with tale cards and awards? In a file of its own because it plays many games.
import test from 'node:test'; import assert from 'node:assert/strict'; import { play } from '../tools/simulate.mjs';
const share = (a, b, games) => { let won = 0; for (let i = 0; i < games; i++) { const levels = [0, 1, 2, 3].map(p => (p + i) % 2 ? b : a), r = play({ levels, seed: 900 + (i >> 1), shape: OstojaMap.SHAPES[(i >> 1) % 4], extras: true }); if (levels[r.winner] === a) won++; } return won / games; };
test('normal beats easy, hard beats normal', () => { const n = share(1, 0, 60), h = share(2, 1, 120); console.log(`normal over easy ${n}, hard over normal ${h}`); assert.ok(n > .55, 'normal ' + n); assert.ok(h > .52, 'hard ' + h); });
