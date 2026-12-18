import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove, fromFEN, generateLegalMoves, generatePseudoMoves, getGameStatus,
  isInCheck, moveKey, moveToSAN, searchChild
} from '../js/chess-core.js';
import { GAMES } from '../js/games-catalog.js';
import { createVariantSession } from '../js/variant-engine.js';
import { chooseBotMove, rankMoves } from '../js/engine-core.js';
import { createClock } from '../js/clock.js';

function perft(state, depth) {
  const moves = generateLegalMoves(state);
  if (depth === 1) return moves.length;
  return moves.reduce((n, m) => n + perft(searchChild(state, m), depth - 1), 0);
}

test('perft from start and a castling-rich position', () => {
  assert.equal(perft(fromFEN(), 4), 197281);
  const kiwipete = fromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.equal(perft(kiwipete, 3), 97862);
});

test('all game setups and special moves agree with full-copy legality checks', () => {
  assert.equal(GAMES.length, 36);
  const states = GAMES.map(game => createVariantSession(game).state);
  states.push(fromFEN('k7/4P3/8/r4pPK/8/8/8/8 w - f6 0 1'));
  const portal = fromFEN();
  portal.portals = { blue: 36, orange: 19 };
  portal.effects[51] = { paralyzed: 1 };
  states.push(portal);
  for (const s of states) {
    const before = structuredClone(s);
    const expected = generatePseudoMoves(s).filter(m =>
      s.board[m.to]?.type !== 'k' && !isInCheck(applyMove(s, m), s.turn));
    assert.deepEqual(generateLegalMoves(s), expected);
    for (const from of new Set(expected.map(m => m.from))) {
      assert.deepEqual(generateLegalMoves(s, s.turn, from), expected.filter(m => m.from === from));
    }
    assert.deepEqual(s, before);
  }
});

test('Master delivers mate and leaves game history untouched', () => {
  const s = fromFEN('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2');
  const before = structuredClone(s);
  const { move } = chooseBotMove(s, { mode: 'standard', level: 'Master' });
  assert.equal(moveToSAN(s, move), 'Qh4#');
  assert.equal(getGameStatus(applyMove(s, move)).winner, 'b');
  assert.deepEqual(s, before);
});

test('single best search agrees with full ranking and avoids a poisoned pawn', () => {
  const s = fromFEN('4k3/8/8/3q4/8/8/3P4/3RK3 b - - 0 1');
  const opts = { maxDepth: 3, timeBudgetMs: 5000 };
  const all = rankMoves(s, opts);
  const [first] = rankMoves(s, { ...opts, bestOnly: true });
  assert.equal(all.length, generateLegalMoves(s).length);
  assert.equal(first.depth, 3);
  assert.equal(first.score, all[0].score);
  assert.notEqual(moveKey(first.move), '27-51--');
});

test('clock settles, rewinds and flags exactly once', t => {
  let now = 0;
  const flags = [];
  const node = () => ({ classList: { remove() {}, toggle() {} } });
  const nodes = { w: node(), b: node() };
  const clock = createClock(nodes, loser => flags.push(loser), () => now);
  t.after(clock.stop);
  clock.reset({ w: 3000, b: 3000 });
  now = 1000;
  clock.tick();
  const undo = clock.snapshot();
  assert.equal(nodes.w.textContent, '0:02');
  clock.start('b');
  now += 1800;
  clock.tick();
  assert.equal(nodes.b.textContent, '0:02');
  clock.reset(undo);
  assert.equal(nodes.b.textContent, '0:03');
  now += 2100;
  assert.equal(clock.tick(), false);
  clock.tick();
  assert.deepEqual(flags, ['w']);
});
