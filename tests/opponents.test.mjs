import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, getGameById } from '../js/games-catalog.js';
import { estimatedElo } from '../js/difficulty.js';
import { createVariantSession, onAfterBlackMove } from '../js/variant-engine.js';
import { applyMove, fromFEN, generateLegalMoves } from '../js/chess-core.js';
import { chooseBotMove, evaluatePlayerMoveRank, searchLevel } from '../js/engine-core.js';

test('each game has increasing estimates aligned with its search profile', () => {
  for (const game of GAMES) {
    let previous = 0;
    for (const tier of ['Beginner', 'Casual', 'Intermediate', 'Advanced', 'Master']) {
      const estimate = estimatedElo(tier, game);
      assert.ok(estimate > previous, game.id + ' ' + tier);
      previous = estimate;
    }
  }
  assert.equal(estimatedElo('Master'), estimatedElo('Master', getGameById('tony-normal')));
  assert.ok(estimatedElo('Master', getGameById('trojan-horse')) < estimatedElo('Master'));
});

test('Master retains the original full-strength variant profile and separate Tony search', () => {
  const variants = GAMES.filter(game => game.aiMode === 'standard' && game.baseElo === 3600);
  assert.equal(variants.length, 19);
  const original = { depth: 3, ms: 480, noiseRating: 3600 };
  for (const game of variants) {
    assert.deepEqual(searchLevel(game.aiMode, game.baseElo, 'Master'), original);
  }
  assert.deepEqual(searchLevel('switchfish', 3600, 'Master'), original);
  assert.deepEqual(searchLevel('standard', 2100, 'Master'), { depth: 9, ms: 3200, best: true });
});

test('opponents use local identities across the catalog', () => {
  for (const game of GAMES) {
    const { ctx } = createVariantSession(game);
    assert.doesNotMatch(JSON.stringify(game) + ctx.telemetry, /stockfish|\belo\b|\?\?\?/i);
    if (game.aiMode === 'standard') assert.equal(ctx.opponentName, 'Tony');
  }
});

test('legacy alternator link and both capture identities work', () => {
  const { ctx, state } = createVariantSession(getGameById('stockfish-tony'));
  assert.equal(ctx.opponentName, 'SwitchFish');
  for (const name of ['Tony', 'SwitchFish']) {
    const result = onAfterBlackMove(state, ctx, { captured: 'p' });
    assert.equal(ctx.opponentName, name);
    assert.doesNotMatch(result.events.join(' ') + ctx.telemetry, /stockfish|\belo\b/i);
  }
});

test('MirrorFish keeps a full ranking at every tier', () => {
  const start = fromFEN();
  const move = generateLegalMoves(start).find(m => m.from === 52 && m.to === 36);
  const state = applyMove(start, move);
  for (const level of ['Beginner', 'Casual', 'Intermediate', 'Advanced', 'Master']) {
    const result = chooseBotMove(state, { level, mode: 'mirrorfish', mirrorRank: 4, budget: 50 });
    assert.equal(result.rank, 4);
    assert.equal(result.total, generateLegalMoves(state).length);
  }
  const info = evaluatePlayerMoveRank(start, move, 'Beginner');
  const reply = chooseBotMove(state, { mode: 'mirrorfish', level: 'Beginner', mirrorRank: info.rank });
  assert.equal(reply.rank, info.rank);
});
