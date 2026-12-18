/**
 * CheckmatePad — Web Worker entry point for non-blocking chess AI on iPad Safari
 */
import { chooseBotMove, evaluatePlayerMoveRank } from './engine-core.js';

self.onmessage = (e) => {
  const { id, type, state, request, playedMove, level } = e.data;
  try {
    if (type === 'chooseMove') {
      const result = chooseBotMove(state, request);
      self.postMessage({ id, ok: true, result });
    } else if (type === 'evalPlayerMove') {
      const result = evaluatePlayerMoveRank(state, playedMove, level);
      self.postMessage({ id, ok: true, result });
    } else {
      self.postMessage({ id, ok: false, error: 'Unknown command' });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: err?.message || String(err) });
  }
};
