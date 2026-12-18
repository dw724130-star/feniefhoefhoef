/**
 * CheckmatePad — MultiPV Chess Search & Evaluation Engine
 * Runs inside a Web Worker (or inline async fallback) with:
 * - Iterative deepening Negamax + Alpha-Beta + Quiescence search
 * - Piece-Square Tables (middlegame/endgame tapered) + Dragon/Trojan eval
 * - Full root MultiPV move ranking for MirrorFish, BetaFish, DrawFish,
 *   GeometricFish, BlunderFish, TortureFish, SimpFish, CheckFish,
 *   ZebraFish, ScaredFish, Tony Gains, PanicFish, TiredFish, ClockFish
 */

import {
  applyMove,
  searchChild,
  positionKey,
  isInsufficientMaterial,
  generateLegalMoves,
  isInCheck,
  isLightSquare,
  isSquareBlocked,
  moveKey
} from './chess-core.js';
import { usesVariantProfile } from './difficulty.js';

const LEVELS = {
  Beginner: { depth: 1, ms: 80, noiseRating: 300 },
  Casual: { depth: 2, ms: 160, noiseRating: 1050 },
  Intermediate: { depth: 3, ms: 360, noiseRating: 2100 },
  Advanced: { depth: 5, ms: 850, best: true },
  Master: { depth: 9, ms: 3200, best: true }
};

// These variants originally ranked every move and broke near-ties within 12 cp.
// Keep the lower tiers below that ceiling without changing standard Tony.
const VARIANT_LEVELS = {
  Beginner: LEVELS.Beginner,
  Casual: LEVELS.Casual,
  Intermediate: LEVELS.Intermediate,
  Advanced: { depth: 3, ms: 420, noiseRating: 2650 },
  Master: { depth: 3, ms: 480, noiseRating: 3600 }
};

export function searchLevel(mode, elo, difficulty) {
  const variant = usesVariantProfile(mode, elo);
  return (variant ? VARIANT_LEVELS : LEVELS)[difficulty];
}

const INF = 1000000;
const MATE = 100000;

// Piece-square tables from White's perspective (index 0 = a8 .. 63 = h1)
const PST_P = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  15, 15, 24, 34, 34, 24, 15, 15,
   6,  8, 12, 26, 26, 12,  8,  6,
   0,  0,  4, 22, 22,  4,  0,  0,
   4, -4, -8,  2,  2, -8, -4,  4,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0
];

const PST_N = [
 -50,-40,-30,-30,-30,-30,-40,-50,
 -40,-20,  0,  4,  4,  0,-20,-40,
 -30,  4, 12, 16, 16, 12,  4,-30,
 -30,  6, 16, 22, 22, 16,  6,-30,
 -30,  4, 16, 22, 22, 16,  4,-30,
 -30,  6, 12, 16, 16, 12,  6,-30,
 -40,-20,  0,  5,  5,  0,-20,-40,
 -50,-40,-30,-30,-30,-30,-40,-50
];

const PST_B = [
 -20,-10,-10,-10,-10,-10,-10,-20,
 -10,  2,  0,  0,  0,  0,  2,-10,
 -10,  6,  8, 12, 12,  8,  6,-10,
 -10,  4, 12, 14, 14, 12,  4,-10,
 -10,  6, 10, 14, 14, 10,  6,-10,
 -10, 10, 10, 10, 10, 10, 10,-10,
 -10,  6,  0,  0,  0,  0,  6,-10,
 -20,-10,-10,-10,-10,-10,-10,-20
];

const PST_R = [
   0,  0,  0,  4,  4,  0,  0,  0,
   6, 12, 12, 12, 12, 12, 12,  6,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
   0,  0,  2,  8,  8,  2,  0,  0
];

const PST_Q = [
 -20,-10,-10, -5, -5,-10,-10,-20,
 -10,  0,  2,  0,  0,  0,  0,-10,
 -10,  2,  6,  6,  6,  6,  0,-10,
  -5,  0,  6,  8,  8,  6,  0, -5,
   0,  0,  6,  8,  8,  6,  0, -5,
 -10,  4,  6,  6,  6,  6,  0,-10,
 -10,  0,  4,  0,  0,  0,  0,-10,
 -20,-10,-10, -5, -5,-10,-10,-20
];

const PST_K_MG = [
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -20,-30,-30,-40,-40,-30,-30,-20,
 -10,-20,-20,-20,-20,-20,-20,-10,
  20, 20,  0,  0,  0,  0, 20, 20,
  20, 30, 10,  0,  0, 10, 30, 20
];

const PST_K_EG = [
 -50,-35,-25,-20,-20,-25,-35,-50,
 -30,-15, -5,  0,  0, -5,-15,-30,
 -25, -5, 15, 25, 25, 15, -5,-25,
 -25, -5, 25, 35, 35, 25, -5,-25,
 -25, -5, 25, 35, 35, 25, -5,-25,
 -25, -5, 15, 25, 25, 15, -5,-25,
 -30,-15,  0,  5,  5,  0,-15,-30,
 -50,-35,-25,-20,-20,-25,-35,-50
];

const BASE_VALS = {
  p: 100,
  n: 320,
  t: 350,
  b: 335,
  r: 500,
  d: 740,
  q: 920,
  k: 20000
};

// Precompute rays once. Count reachable squares without allocating move objects.
const rays = Array.from({ length: 64 }, (_, sq) =>
  [-9, -7, 7, 9, -8, 8, -1, 1].map(step => {
    const ray = [];
    for (let i = sq + step; i >= 0 && i < 64; i += step) {
      if (Math.abs((i & 7) - ((i - step) & 7)) > 1) break;
      ray.push(i);
    }
    return ray;
  })
);

function mobility(s, sq, p) {
  let count = 0;
  const start = p.type === 'r' ? 4 : 0;
  const end = p.type === 'b' ? 4 : 8;
  for (let i = start; i < end; i++) {
    const ray = rays[sq][i];
    for (const target of ray) {
      const occupant = s.board[target];
      if (occupant?.color === p.color || isSquareBlocked(s, target)) break;
      count++;
      if (occupant) break;
    }
  }
  return p.type === 'b' ? (count - 5) * 4 : p.type === 'r' ? (count - 6) * 2 : count - 10;
}

function mirrorSq(sq) {
  return ((7 - (sq >> 3)) << 3) | (sq & 7);
}

/**
 * Evaluate board from `sideToMove`'s perspective in centipawns.
 */
export function evaluate(s, opts = {}) {
  const pawnsAsQueens = !!opts.pawnsAsQueens;
  const files = new Uint8Array(20); // two padded rows for adjacent-file tests
  const pawns = [];
  let scoreW = 0;
  let scoreB = 0;
  let phase = 0; // middlegame weight
  let wBishops = 0;
  let bBishops = 0;
  let wKingSq = -1;
  let bKingSq = -1;

  for (let sq = 0; sq < 64; sq++) {
    const p = s.board[sq];
    if (!p) continue;
    const isW = p.color === 'w';
    const pstSq = isW ? sq : mirrorSq(sq);
    let val = BASE_VALS[p.type] || 100;
    let pst = 0;

    if (p.type === 'p') {
      if (pawnsAsQueens) {
        val = 920;
        pst = PST_Q[pstSq];
      } else {
        pst = PST_P[pstSq];
        files[(isW ? 1 : 11) + (sq & 7)]++;
        pawns.push(sq);
      }
    } else if (p.type === 'n' || p.type === 't') {
      pst = PST_N[pstSq];
      phase += 1;
    } else if (p.type === 'b') {
      pst = PST_B[pstSq];
      phase += 1;
      if (isW) wBishops++; else bBishops++;
    } else if (p.type === 'r') {
      pst = PST_R[pstSq];
      phase += 2;
    } else if (p.type === 'd') {
      pst = Math.round((PST_B[pstSq] + PST_N[pstSq]) * 0.7);
      phase += 3;
    } else if (p.type === 'q') {
      pst = PST_Q[pstSq];
      phase += 4;
    } else if (p.type === 'k') {
      if (isW) wKingSq = sq; else bKingSq = sq;
      continue;
    }

    if (p.type === 'b' || p.type === 'r' || p.type === 'q') pst += mobility(s, sq, p);

    // Status penalties
    const fx = s.effects[sq];
    if (fx?.cured) val = Math.round(val * 0.45);
    if (fx?.paralyzed > 0) val = Math.round(val * 0.7);

    if (isW) scoreW += val + pst;
    else scoreB += val + pst;
  }

  // Bishop pair bonus
  if (wBishops >= 2) scoreW += 35;
  if (bBishops >= 2) scoreB += 35;

  // Tapered King PST
  const mgWeight = Math.min(24, phase) / 24;
  const egWeight = 1 - mgWeight;
  if (wKingSq >= 0) {
    scoreW += Math.round(PST_K_MG[wKingSq] * mgWeight + PST_K_EG[wKingSq] * egWeight);
  }
  if (bKingSq >= 0) {
    const ms = mirrorSq(bKingSq);
    scoreB += Math.round(PST_K_MG[ms] * mgWeight + PST_K_EG[ms] * egWeight);
  }

  for (const sq of pawns) {
    const white = s.board[sq].color === 'w';
    const file = (sq & 7) + (white ? 1 : 11);
    let bonus = files[file] > 1 ? -10 : 0;
    if (!files[file - 1] && !files[file + 1]) bonus -= 13;
    const step = white ? -8 : 8;
    let passed = true;
    for (let p = sq + step; passed && p >= 0 && p < 64; p += step) {
      for (let i = p - 1; i <= p + 1; i++) {
        if ((i >> 3) !== (p >> 3)) continue;
        if (s.board[i]?.type === 'p' && s.board[i].color !== s.board[sq].color) passed = false;
      }
    }
    const advance = 6 - ((white ? sq : mirrorSq(sq)) >> 3);
    if (passed) bonus += Math.round((10 + advance * advance * 3) * (0.5 + egWeight));
    const king = white ? wKingSq : bKingSq;
    if (king >= 0 && Math.abs((king & 7) - (sq & 7)) <= 1 &&
        (king >> 3) === ((sq - step) >> 3)) bonus += Math.round(14 * mgWeight);
    if (white) scoreW += bonus;
    else scoreB += bonus;
  }

  // Encourage King proximity in lone-King endgames (helps convert mates)
  if (phase <= 4 && wKingSq >= 0 && bKingSq >= 0) {
    const wr = wKingSq >> 3, wc = wKingSq & 7;
    const br = bKingSq >> 3, bc = bKingSq & 7;
    const dist = Math.abs(wr - br) + Math.abs(wc - bc);
    if (scoreB - scoreW > 250) {
      // Black is winning: push White king to edge and bring Black king closer
      const wCenter = Math.max(Math.abs(wr - 3.5), Math.abs(wc - 3.5));
      scoreB += Math.round(wCenter * 18 + (14 - dist) * 6);
    } else if (scoreW - scoreB > 250) {
      const bCenter = Math.max(Math.abs(br - 3.5), Math.abs(bc - 3.5));
      scoreW += Math.round(bCenter * 18 + (14 - dist) * 6);
    }
  }

  const diff = scoreW - scoreB;
  return s.turn === 'w' ? diff : -diff;
}

function moveOrderScore(s, m, pawnsAsQueens) {
  let score = 0;
  if (m.captured) {
    const vic = (pawnsAsQueens && m.captured === 'p') ? 920 : (BASE_VALS[m.captured] || 100);
    const att = (pawnsAsQueens && m.piece === 'p') ? 920 : (BASE_VALS[m.piece] || 100);
    score += 10000 + vic * 10 - att;
  }
  if (m.promotion) score += 8000 + (BASE_VALS[m.promotion] || 0);
  if (m.castle) score += 300;
  // Mild center preference
  const r = m.to >> 3, c = m.to & 7;
  if (r >= 2 && r <= 5 && c >= 2 && c <= 5) score += 20;
  return score;
}

// At the horizon search forcing moves, including every legal check evasion.
function negamax(s, depth, alpha, beta, ply, ctx) {
  if ((++ctx.nodes & ctx.checkMask) === 0 && performance.now() >= ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }
  const key = ctx.table && depth > 0 ? positionKey(s) + ':' + s.halfmove : null;
  const hit = key && ctx.table.get(key);
  if (hit && hit.depth >= depth && (hit.bound === 'exact' ||
      (hit.bound === 'lower' && hit.score >= beta) ||
      (hit.bound === 'upper' && hit.score <= alpha))) return hit.score;

  let moves = generateLegalMoves(s);
  const check = isInCheck(s, s.turn);
  if (!moves.length) return check ? -MATE + ply : 0;
  if (s.halfmove >= 100 || (ctx.table && isInsufficientMaterial(s))) return 0;
  const initialAlpha = alpha;
  let best = -INF;
  if (depth <= 0) {
    if (depth <= -9) return evaluate(s, ctx.opts);
    if (!check) {
      best = evaluate(s, ctx.opts);
      if (best >= beta || depth <= -ctx.qDepth) return best;
      alpha = Math.max(alpha, best);
      moves = moves.filter(m => m.captured || m.promotion);
    }
  }
  for (const m of moves) {
    const id = m.from * 64 + m.to;
    m.order = hit?.id === id ? 100000 : moveOrderScore(s, m, ctx.opts.pawnsAsQueens)
      + (ctx.killers[ply] === id ? 5000 : 0);
  }
  moves.sort((a, b) => b.order - a.order);
  let id;
  for (const m of moves) {
    const child = searchChild(s, m);
    const score = -negamax(child, depth - 1, -beta, -alpha, ply + 1, ctx);
    if (ctx.aborted) return 0;
    if (score > best) {
      best = score;
      id = m.from * 64 + m.to;
    }
    alpha = Math.max(alpha, best);
    if (alpha >= beta) {
      if (!m.captured && !m.promotion) ctx.killers[ply] = id;
      break;
    }
  }
  // Mate scores depend on ply. Keep them out of the position cache.
  if (key && ctx.table.size < 50000 && Math.abs(best) < MATE - 100) {
    const bound = best <= initialAlpha ? 'upper' : best >= beta ? 'lower' : 'exact';
    ctx.table.set(key, { bound, depth, score: best, id });
  }
  return best;
}

/**
 * Rank all legal moves for the current side to move from best (index 0) to worst.
 * Uses iterative deepening up to `maxDepth` within `timeBudgetMs`.
 */
export function rankMoves(state, { maxDepth = 3, timeBudgetMs = 380, bestOnly = false, pawnsAsQueens = false } = {}) {
  // Worker-less browsers get a short, bounded fallback for every personality.
  const inline = typeof document !== 'undefined';
  if (inline) timeBudgetMs = Math.min(6, timeBudgetMs);
  const moves = generateLegalMoves(state, state.turn);
  if (moves.length === 0) return [];

  const deadline = performance.now() + timeBudgetMs;
  const ctx = {
    nodes: 0, checkMask: inline ? 0 : 31, deadline, aborted: false, opts: { pawnsAsQueens },
    killers: [], table: bestOnly ? new Map() : null, qDepth: bestOnly ? 6 : 3
  };

  // Initial static ordering
  let scored = moves.map(m => {
    const ns = searchChild(state, m);
    const base = -evaluate(ns, ctx.opts);
    return { move: m, score: base };
  });
  scored.sort((a, b) => b.score - a.score);

  if (moves.length === 1) {
    return scored;
  }

  for (let depth = 1; depth <= maxDepth; depth++) {
    const nextScored = [];
    let alpha = -INF;
    ctx.aborted = false;

    for (let i = 0; i < scored.length; i++) {
      const m = scored[i].move;
      const ns = searchChild(state, m);
      const score = bestOnly && state.positionCounts[positionKey(ns)] >= 2
        ? 0 : -negamax(ns, depth - 1, -INF, -alpha, 1, ctx);
      if (ctx.aborted) break;
      nextScored.push({ move: m, score, depth });
      if (bestOnly) alpha = Math.max(alpha, score);
    }

    if (!ctx.aborted && nextScored.length === scored.length) {
      nextScored.sort((a, b) => b.score - a.score);
      scored = nextScored;
    } else {
      break;
    }

    if (performance.now() + 5 >= deadline || (bestOnly && scored[0].score >= MATE - depth)) break;
  }

  return bestOnly ? scored.slice(0, 1) : scored;
}

/**
 * Helper to count remaining non-king White pieces on the board.
 */
function countPieces(state, color) {
  let count = 0;
  let hasQueen = false;
  for (let i = 0; i < 64; i++) {
    const p = state.board[i];
    if (p && p.color === color && p.type !== 'k') {
      count++;
      if (p.type === 'q') hasQueen = true;
    }
  }
  return { count, hasQueen };
}

/**
 * Pick a move by ELO rating (100 .. 3600) from ranked moves.
 */
function selectByElo(ranked, elo) {
  if (ranked.length === 1) return { entry: ranked[0], rank: 1 };

  const clamped = Math.max(100, Math.min(3600, elo));
  if (clamped >= 3000) {
    // Top move, tiny tie-break within 12cp
    const top = ranked[0].score;
    const tied = ranked.filter(r => top - r.score <= 12);
    const pick = tied[Math.floor(Math.random() * tied.length)];
    return { entry: pick, rank: ranked.indexOf(pick) + 1 };
  }

  // Noise sigma scales from ~550cp at 200 ELO down to ~28cp at 2200 ELO
  const t = (3000 - clamped) / 2900; // 0 at 3000, 1 at 100
  const noiseScale = Math.pow(t, 1.75) * 620 + 18;

  // At very low ELO (< 500), also allow outright random blunders
  if (clamped <= 450 && Math.random() < 0.38) {
    const idx = Math.floor(Math.random() * ranked.length);
    return { entry: ranked[idx], rank: idx + 1 };
  }

  let bestIdx = 0;
  let bestNoisy = -INF;
  for (let i = 0; i < ranked.length; i++) {
    // Gaussian-ish noise via sum of uniforms
    const u = ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * 2;
    const noisy = ranked[i].score + u * noiseScale;
    if (noisy > bestNoisy) {
      bestNoisy = noisy;
      bestIdx = i;
    }
  }
  return { entry: ranked[bestIdx], rank: bestIdx + 1 };
}

/**
 * Main AI decision entry point supporting all 16 bot personalities & standard chess.
 */
export function chooseBotMove(state, request = {}) {
  const {
    mode = 'standard',
    elo = 3600,
    mirrorRank = 1,
    zebraColor = 'light',
    pawnsAsQueens = false
  } = request;

  // Difficulty controls how far we look. Personality controls which move we pick.
  // Only standard chess can discard the lower-ranked alternatives.
  const level = searchLevel(mode, request.elo, request.level);
  const standard = mode === 'standard' && level;
  const fallbackDepth = elo <= 500 ? 1 : elo <= 1400 ? 2 : 3;
  const ranked = rankMoves(state, {
    bestOnly: Boolean(standard && level.best),
    maxDepth: level?.depth ?? fallbackDepth,
    timeBudgetMs: Math.min(level?.ms ?? 480, request.budget ?? Infinity),
    pawnsAsQueens: pawnsAsQueens || mode === 'scaredfish'
  });

  if (ranked.length === 0) return { move: null, note: 'No legal moves' };

  if (standard) {
    const entry = level.best ? ranked[0] : selectByElo(ranked, level.noiseRating).entry;
    return { ...entry, note: request.level };
  }

  // Mode-specific selection logic
  if (mode === 'mirrorfish') {
    const idx = Math.max(0, Math.min(ranked.length - 1, mirrorRank - 1));
    return {
      move: ranked[idx].move,
      score: ranked[idx].score,
      rank: idx + 1,
      total: ranked.length,
      note: `Mirrored your #${mirrorRank} move → played #${idx + 1} of ${ranked.length}`
    };
  }

  if (mode === 'betafish') {
    const idx = Math.min(1, ranked.length - 1);
    return {
      move: ranked[idx].move,
      score: ranked[idx].score,
      rank: idx + 1,
      total: ranked.length,
      note: `Played 2nd best move (#${idx + 1} of ${ranked.length})`
    };
  }

  if (mode === 'drawfish') {
    let best = ranked[0];
    let bestAbs = Math.abs(ranked[0].score);
    for (let i = 1; i < ranked.length; i++) {
      const a = Math.abs(ranked[i].score);
      if (a < bestAbs) {
        bestAbs = a;
        best = ranked[i];
      }
    }
    const evalStr = (best.score / 100).toFixed(2);
    return {
      move: best.move,
      score: best.score,
      rank: ranked.indexOf(best) + 1,
      total: ranked.length,
      note: `Closest to 0.00 (eval ${evalStr})`
    };
  }

  if (mode === 'geometricfish') {
    let idx = 0;
    while (idx < ranked.length - 1 && Math.random() >= 0.5) {
      idx++;
    }
    return {
      move: ranked[idx].move,
      score: ranked[idx].score,
      rank: idx + 1,
      total: ranked.length,
      note: `Geometric roll → played #${idx + 1} best move`
    };
  }

  if (mode === 'blunderfish') {
    const blundered = Math.random() < 0.05 && ranked.length > 1;
    const idx = blundered ? ranked.length - 1 : 0;
    return {
      move: ranked[idx].move,
      score: ranked[idx].score,
      rank: idx + 1,
      total: ranked.length,
      blundered,
      note: blundered ? '5% BLUNDER TRIGGERED! Played worst move!' : 'Played the top move (95%)'
    };
  }

  if (mode === 'checkfish') {
    const checks = ranked.filter(r => {
      const ns = applyMove(state, r.move);
      return isInCheck(ns, ns.turn);
    });
    if (checks.length > 0) {
      return {
        move: checks[0].move,
        score: checks[0].score,
        rank: 1,
        total: checks.length,
        forcedCheck: true,
        note: `Check available — forced to deliver check!`
      };
    }
    return {
      move: ranked[0].move,
      score: ranked[0].score,
      rank: 1,
      total: ranked.length,
      note: 'No check available — played best move'
    };
  }

  if (mode === 'zebrafish') {
    const wantLight = zebraColor === 'light';
    const matching = ranked.filter(r => isLightSquare(r.move.to) === wantLight);
    const pick = matching.length > 0 ? matching[0] : ranked[0];
    return {
      move: pick.move,
      score: pick.score,
      rank: ranked.indexOf(pick) + 1,
      total: ranked.length,
      note: matching.length > 0
        ? `Landed on a ${wantLight ? 'light' : 'dark'} square`
        : `No ${wantLight ? 'light' : 'dark'} square move — fallback`
    };
  }

  if (mode === 'torturefish') {
    const whiteInfo = countPieces(state, 'w');
    if (whiteInfo.count > 0) {
      // Avoid checkmate and stalemate until every single White piece is captured!
      let best = null;
      let bestVal = -INF;
      for (const r of ranked) {
        const ns = applyMove(state, r.move);
        const oppLegal = generateLegalMoves(ns, ns.turn);
        let adj = r.score;
        if (oppLegal.length === 0) {
          // Don't end the game while White still has pieces!
          adj = -500000;
        } else {
          if (r.move.captured) {
            adj += 650 + (BASE_VALS[r.move.captured] || 100);
          }
          // Avoid leaving White with only 1 move if close to stalemate
          if (oppLegal.length <= 2) adj -= 120;
        }
        if (adj > bestVal) {
          bestVal = adj;
          best = r;
        }
      }
      return {
        move: best.move,
        score: best.score,
        note: `Hunting your remaining ${whiteInfo.count} piece(s) before checkmate`
      };
    }
    return {
      move: ranked[0].move,
      score: ranked[0].score,
      note: 'All pieces captured — delivering checkmate!'
    };
  }

  if (mode === 'simpfish') {
    const whiteInfo = countPieces(state, 'w');
    if (whiteInfo.hasQueen) {
      let best = null;
      let bestVal = -INF;
      for (const r of ranked) {
        const ns = applyMove(state, r.move);
        const oppLegal = generateLegalMoves(ns, ns.turn);
        let adj = r.score;
        if (oppLegal.length === 0 && isInCheck(ns, ns.turn)) {
          adj = -500000; // refuses to checkmate while White Queen lives!
        } else if (r.move.captured === 'q') {
          adj += 8000; // top priority: eliminate White's Queen!
        }
        if (adj > bestVal) {
          bestVal = adj;
          best = r;
        }
      }
      return {
        move: best.move,
        score: best.score,
        note: 'Hunting your Queen before checkmating!'
      };
    }
    return {
      move: ranked[0].move,
      score: ranked[0].score,
      note: 'Queen eliminated — going for checkmate!'
    };
  }

  if (mode === 'scaredfish') {
    return {
      move: ranked[0].move,
      score: ranked[0].score,
      note: 'Treats every pawn as a 900cp Queen!'
    };
  }

  // Dynamic bots change strength within the selected tier. Their points
  // are a game mechanic, not a measured chess rating.
  const strength = (level?.noiseRating ?? 3600) * (elo / 3600);
  const { entry, rank } = selectByElo(ranked, strength);
  return {
    move: entry.move,
    score: entry.score,
    rank,
    total: ranked.length,
    note: ''
  };
}

/**
 * Evaluate the rank (1 = best) of a player's move in the pre-move state.
 * Used by MirrorFish and Tony Gains.
 */
export function evaluatePlayerMoveRank(preState, playedMove, difficulty) {
  const level = LEVELS[difficulty];
  const ranked = rankMoves(preState, {
    maxDepth: level?.depth ?? 2,
    timeBudgetMs: level?.ms ?? 260
  });
  const targetKey = moveKey(playedMove);
  let idx = ranked.findIndex(r => moveKey(r.move) === targetKey);
  if (idx < 0) idx = ranked.length - 1;
  const bestScore = ranked[0]?.score ?? 0;
  const playedScore = ranked[idx]?.score ?? 0;
  // Treat near-ties within 15cp of #1 as best move for Tony Gains fairness
  const isBest = idx === 0 || (bestScore - playedScore <= 15);
  return {
    rank: idx + 1,
    total: ranked.length,
    isBest,
    scoreDiff: bestScore - playedScore
  };
}
