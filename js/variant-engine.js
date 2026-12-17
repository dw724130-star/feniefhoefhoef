/**
 * CheckmatePad — Variant Controller for All 36 Game Modes
 * Handles custom board setups, dynamic ELO bots, iPad touch powerups,
 * challenges, and all 13 Horror Chess anomaly behaviors.
 */

import {
  START_FEN,
  fromFEN,
  createEmptyState,
  cloneState,
  applyMove,
  generateLegalMoves,
  isInCheck,
  isSquareAttacked,
  isSquareBlocked,
  getSniperBishopTargets,
  findKing,
  sqToAlg,
  sqToRowCol,
  rowColToSq,
  inBounds,
  positionKey
} from './chess-core.js';

const DRAGON_SPAWN_ORDER = [
  59, 61, 58, 62, 57, 56, 63, // rank 1 around e1 (60)
  52, 51, 53, 50, 54, 49, 55, 48 // rank 2
];

function randChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getAdjacentSquares(sq) {
  const [r, c] = sqToRowCol(sq);
  const res = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      if (inBounds(r + dr, c + dc)) res.push(rowColToSq(r + dr, c + dc));
    }
  }
  return res;
}

function getEmptySquares(state, minRow = 1, maxRow = 6) {
  const res = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = rowColToSq(r, c);
      if (!state.board[sq] && !isSquareBlocked(state, sq)) {
        res.push(sq);
      }
    }
  }
  return res;
}

/**
 * Create a fresh initial game state + variant runtime context for any of the 36 games.
 */
export function createVariantSession(game, options = {}) {
  let state;
  const ctx = {
    gameId: game.id,
    elo: game.baseElo,
    eloDisplay: game.eloLabel,
    opponentName: game.opponentName,
    activeTool: 'move', // iPad touch mode ('move', 'portal-blue', 'portal-orange', 'midas', 'sniper', 'catapult', 'spawn-pawn', 'spot-waldo')
    // Bot-specific state
    isStockfishMode: true, // stockfish-tony
    checksGiven: 0, // panicfish
    botMoves: 0, // tiredfish
    zebraNext: 'light', // zebrafish
    lastMirrorRank: 1, // mirrorfish
    turnStartTime: Date.now(), // clockfish
    // Challenge state
    dragonCount: options.dragonCount || 1,
    infiniteMode: options.infiniteMode || 'and', // 'and' | 'or'
    mustPlacePawn: false, // in 'and' mode after white moves
    // Horror state
    turnCounter: 0,
    maloTargetSq: null,
    maloWarningSq: null,
    crackTarget: null, // { sq, countdown }
    containCooldown: 0,
    containActiveTurns: 0,
    scp4000Mimic: 'n',
    telemetry: '',
    lastEvent: ''
  };

  if (game.id === 'dragons-tony') {
    state = createEmptyState();
    // Black gets standard full army
    const std = fromFEN(START_FEN);
    for (let sq = 0; sq < 16; sq++) {
      state.board[sq] = std.board[sq];
    }
    state.castling = { wK: false, wQ: false, bK: true, bQ: true };
    // White gets King on e1 + N Dragons!
    state.board[60] = { type: 'k', color: 'w' };
    const count = Math.max(1, Math.min(15, ctx.dragonCount));
    for (let i = 0; i < count; i++) {
      state.board[DRAGON_SPAWN_ORDER[i]] = { type: 'd', color: 'w' };
    }
    state.positionCounts[positionKey(state)] = 1;
    ctx.telemetry = `Dragons: ${count} · Beat Tony (2100) with as few as possible`;
  } else if (game.id === 'trojan-horse') {
    state = fromFEN(START_FEN);
    // Replace White Knights on b1 (57) and g1 (62) with Trojan Horses ('t')
    state.board[57] = { type: 't', color: 'w' };
    state.board[62] = { type: 't', color: 'w' };
    ctx.telemetry = '2 Trojan Horses active — burst into 3 pawns when captured or unleashed';
  } else {
    state = fromFEN(START_FEN);
  }

  // Initial Horror Anomaly Placements
  if (game.id === 'scp-096') {
    state.anomalies.push({ id: 'scp096', kind: 'scp-096', sq: 24, blocking: true, state: 'docile', label: 'SCP-096' }); // a5
    ctx.telemetry = 'SCP-096 status: DOCILE — Do NOT attack its square!';
  } else if (game.id === 'boiled-one') {
    state.anomalies.push({ id: 'boiled', kind: 'boiled-one', sq: 27, blocking: true, label: 'Boiled One' }); // d5
    ctx.telemetry = 'The Boiled One stares down rank 5 & file d';
  } else if (game.id === 'scp-049') {
    state.anomalies.push({ id: 'scp049', kind: 'scp-049', sq: 28, blocking: true, label: 'SCP-049' }); // e5
    ctx.telemetry = 'SCP-049 is searching for pieces to "cure"...';
  } else if (game.id === 'scp-966') {
    state.anomalies.push({ id: 'scp966', kind: 'scp-966', sq: 35, blocking: false, label: 'SCP-966' }); // d4
    ctx.telemetry = 'SCP-966 lurks invisibly — keep your pieces moving!';
  } else if (game.id === 'containment-breach') {
    state.anomalies.push({ id: 'scp096', kind: 'scp-096', sq: 24, blocking: true, state: 'docile', label: 'SCP-096' });
    state.anomalies.push({ id: 'scp049', kind: 'scp-049', sq: 31, blocking: true, label: 'SCP-049' });
    ctx.telemetry = 'SITE-19 BREACH: SCP-096, SCP-049 & Locust active!';
  } else if (game.id === 'malo') {
    state.anomalies.push({ id: 'malo', kind: 'malo', sq: 34, blocking: false, label: 'Mal0' }); // c4
    ctx.telemetry = 'Mal0 is watching from behind...';
  } else if (game.id === 'deer') {
    state.anomalies.push({ id: 'deer', kind: 'deer', sq: 27, blocking: false, label: 'SCP-2845' });
    ctx.telemetry = 'Next reality transmutation in 3 turns';
  } else if (game.id === 'waldo') {
    const startSq = randChoice([18, 21, 26, 29, 34, 37]);
    state.anomalies.push({ id: 'waldo', kind: 'waldo', sq: startSq, blocking: false, label: 'Waldo' });
    ctx.telemetry = 'Waldo is hiding on the board — spot him before he reaches you!';
  } else if (game.id === 'dark') {
    ctx.telemetry = 'Fog of War active — only lit squares are visible';
  } else if (game.id === 'crack') {
    ctx.telemetry = 'Listening for SCP-4975 ticking...';
  } else if (game.id === 'scp-4000') {
    state.anomalies.push({ id: 'scp4000', kind: 'scp-4000', sq: 28, blocking: false, label: 'SCP-4000' });
    ctx.telemetry = 'SCP-4000 currently mimics: Knight';
  } else if (game.id === 'scp-2521') {
    ctx.telemetry = 'Avoid loud checks & undefended pieces — ████████ listens';
  } else if (game.id === 'zebrafish') {
    ctx.telemetry = 'Next ZebraFish target: Light squares ⬜';
  } else if (game.id === 'panicfish') {
    ctx.telemetry = 'PanicFish ELO: 3600 (Checks delivered: 0)';
  } else if (game.id === 'tiredfish') {
    ctx.telemetry = 'TiredFish ELO: 3600 (-50 per move)';
  } else if (game.id === 'tony-gains') {
    ctx.telemetry = 'Tony ELO: 250 (+200 if you miss #1 best move)';
  } else if (game.id === 'stockfish-tony') {
    ctx.telemetry = 'Active Persona: Stockfish (3600) — flips on capture';
  } else if (game.id === 'clockfish') {
    ctx.telemetry = 'ClockFish climbs 200 → 3600 ELO over 5s! Move fast!';
  } else if (game.id === 'infinite-pawns') {
    ctx.telemetry = ctx.infiniteMode === 'and'
      ? 'Mode: Move + Add 1 Pawn every turn'
      : 'Mode: Move OR Add 1 Pawn each turn';
  } else if (game.id === 'portal-chess') {
    ctx.telemetry = 'Place a Blue & Orange portal using the iPad dock below';
  } else if (game.id === 'midas-touch') {
    ctx.telemetry = 'Tap ✨ Midas Touch to turn any attacked Black piece to Gold (free!)';
  } else if (game.id === 'sniper-bishops') {
    ctx.telemetry = 'Tap 🎯 Sniper Shot to eliminate any diagonally attacked piece';
  } else if (game.id === 'catapult-chess') {
    ctx.telemetry = 'Tap 🏹 Launch Pawn, then drag backward from any White pawn!';
  }

  return { state, ctx };
}

/**
 * Computes which squares are visible in "The Void" (`dark`) fog-of-war mode.
 */
export function getVisibleSquares(state) {
  const visible = new Set();
  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (p && p.color === 'w') {
      visible.add(sq);
      for (const adj of getAdjacentSquares(sq)) {
        visible.add(adj);
      }
    }
  }
  const legal = generateLegalMoves(state, 'w');
  for (const m of legal) {
    visible.add(m.to);
    if (m.viaPortal !== undefined && m.viaPortal !== null) visible.add(m.viaPortal);
  }
  return visible;
}

/**
 * Returns valid Midas Touch target squares (Black non-King pieces attacked by White).
 */
export function getMidasTargets(state) {
  const targets = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (p && p.color === 'b' && p.type !== 'k' && isSquareAttacked(state, sq, 'w')) {
      targets.push(sq);
    }
  }
  return targets;
}

/**
 * Apply Midas Touch (free action, does not switch turn).
 */
export function applyMidasTouch(state, sq) {
  const p = state.board[sq];
  if (!p || p.color !== 'b' || p.type === 'k' || !isSquareAttacked(state, sq, 'w')) {
    return null;
  }
  const ns = cloneState(state);
  ns.board[sq] = null;
  ns.blocked[sq] = { kind: 'gold', origType: p.type, origColor: 'b' };
  return {
    state: ns,
    event: `✨ Turned Black’s ${p.type.toUpperCase()} on ${sqToAlg(sq)} into an immovable Gold Blocker!`
  };
}

/**
 * Apply Sniper Bishop shot (consumes White's turn).
 */
export function applySniperShot(state, targetSq) {
  const map = getSniperBishopTargets(state, 'w');
  const bishopSq = map.get(targetSq);
  if (bishopSq === undefined) return null;
  const victim = state.board[targetSq];
  if (!victim || victim.color !== 'b' || victim.type === 'k') return null;

  const ns = cloneState(state);
  ns.captured.w.push(victim.type);
  ns.board[targetSq] = null;
  delete ns.effects[targetSq];
  ns.turn = 'b';
  ns.halfmove = 0;
  return {
    state: ns,
    bishopSq,
    targetSq,
    san: `B${sqToAlg(bishopSq)}🎯x${sqToAlg(targetSq)}`,
    event: `🎯 Sniper Bishop on ${sqToAlg(bishopSq)} eliminated ${victim.type.toUpperCase()} on ${sqToAlg(targetSq)}!`
  };
}

/**
 * Compute Catapult landing square from pawn square and pull-back vector (dx, dy in squares).
 * Pulling backward (down/sideways) launches the pawn in the opposite direction up to 4 squares.
 */
export function computeCatapultTarget(state, pawnSq, pullDx, pullDy) {
  const [r, c] = sqToRowCol(pawnSq);
  // Launch opposite to pull vector, clamped to distance 1..4
  const dist = Math.hypot(pullDx, pullDy);
  if (dist < 0.45) return null;
  const power = Math.min(4, Math.max(1, Math.round(dist * 1.4)));
  const ux = -pullDx / dist;
  const uy = -pullDy / dist;
  const tr = Math.round(r + uy * power);
  const tc = Math.round(c + ux * power);
  if (!inBounds(tr, tc)) return null;
  const targetSq = rowColToSq(tr, tc);
  if (targetSq === pawnSq) return null;
  if (isSquareBlocked(state, targetSq)) return null;
  const occ = state.board[targetSq];
  // Cannot land on own piece or directly crush enemy King
  if (occ && (occ.color === 'w' || occ.type === 'k')) return null;
  return targetSq;
}

/**
 * Execute Catapult Pawn launch (consumes White's turn).
 */
export function applyCatapultLaunch(state, pawnSq, targetSq) {
  const p = state.board[pawnSq];
  if (!p || p.color !== 'w' || p.type !== 'p') return null;
  if (isSquareBlocked(state, targetSq)) return null;
  const occ = state.board[targetSq];
  if (occ && (occ.color === 'w' || occ.type === 'k')) return null;

  const ns = cloneState(state);
  ns.board[pawnSq] = null;
  if (occ) ns.captured.w.push(occ.type);
  // Promote automatically if launched onto rank 8!
  const targetRow = targetSq >> 3;
  ns.board[targetSq] = { type: targetRow === 0 ? 'q' : 'p', color: 'w' };
  ns.turn = 'b';
  ns.halfmove = 0;

  // Ensure White king isn't left in check
  if (isInCheck(ns, 'w')) return null;

  return {
    state: ns,
    san: `🏹${sqToAlg(pawnSq)}→${sqToAlg(targetSq)}${targetRow === 0 ? '=Q' : ''}`,
    event: occ
      ? `🏹 Pawn launched from ${sqToAlg(pawnSq)} and CRUSHED ${occ.type.toUpperCase()} on ${sqToAlg(targetSq)}!`
      : `🏹 Pawn launched from ${sqToAlg(pawnSq)} to ${sqToAlg(targetSq)}!`
  };
}

/**
 * Unleash Trojan Horse pawns on empty adjacent squares (up to 3 pawns).
 */
export function deployTrojanPawns(state, centerSq, removeHorse = false) {
  const ns = cloneState(state);
  if (removeHorse) {
    ns.board[centerSq] = null;
  }
  const adj = getAdjacentSquares(centerSq).filter(sq => {
    const r = sq >> 3;
    return r > 0 && r < 7 && !ns.board[sq] && !isSquareBlocked(ns, sq);
  });
  // Shuffle and place up to 3 White pawns
  for (let i = adj.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [adj[i], adj[j]] = [adj[j], adj[i]];
  }
  const spawned = adj.slice(0, 3);
  for (const sq of spawned) {
    ns.board[sq] = { type: 'p', color: 'w' };
  }
  return { state: ns, spawned };
}

/**
 * Spawn a White pawn on an empty rank 2–6 square (for Infinite Pawns).
 */
export function applyInfinitePawnSpawn(state, sq, endsTurn) {
  const r = sq >> 3;
  if (r < 1 || r > 6) return null;
  if (state.board[sq] || isSquareBlocked(state, sq)) return null;
  const ns = cloneState(state);
  ns.board[sq] = { type: 'p', color: 'w' };
  if (isInCheck(ns, 'w')) return null;
  if (endsTurn) {
    ns.turn = 'b';
  }
  return {
    state: ns,
    san: `+P@${sqToAlg(sq)}`,
    event: `♟️ Summoned a White pawn on ${sqToAlg(sq)}!`
  };
}

/**
 * Process variant effects right AFTER White plays a move (before Black responds).
 */
export function onAfterWhiteMove(state, ctx, move, evalInfo = null) {
  let ns = cloneState(state);
  const events = [];
  ctx.turnCounter++;

  // Decrement paralysis counters on White pieces
  for (const k of Object.keys(ns.effects)) {
    const sq = Number(k);
    if (ns.board[sq]?.color === 'w' && ns.effects[sq]?.paralyzed > 0) {
      ns.effects[sq].paralyzed--;
      if (ns.effects[sq].paralyzed <= 0) delete ns.effects[sq].paralyzed;
    }
  }

  // Bot gimmicks triggered by White's move
  if (ctx.gameId === 'mirrorfish' && evalInfo) {
    ctx.lastMirrorRank = evalInfo.rank;
    ctx.telemetry = `Your move ranked #${evalInfo.rank} of ${evalInfo.total} — MirrorFish will play #${evalInfo.rank}`;
  }

  if (ctx.gameId === 'tony-gains' && evalInfo) {
    if (!evalInfo.isBest) {
      ctx.elo = Math.min(3600, ctx.elo + 200);
      ctx.eloDisplay = String(ctx.elo);
      events.push(`📈 Not the #1 move (#${evalInfo.rank}) — Tony gains +200 ELO → ${ctx.elo}!`);
    } else {
      events.push(`✅ Best move! Tony stays at ${ctx.elo} ELO.`);
    }
    ctx.telemetry = `Tony ELO: ${ctx.elo} (+200 when you miss #1 best move)`;
  }

  if (ctx.gameId === 'panicfish') {
    if (isInCheck(ns, 'b')) {
      ctx.checksGiven++;
      ctx.elo = Math.max(100, ctx.elo - 300);
      ctx.eloDisplay = String(ctx.elo);
      events.push(`😱 Check! PanicFish panics and drops -300 ELO → ${ctx.elo}!`);
    }
    ctx.telemetry = `PanicFish ELO: ${ctx.elo} (Checks given: ${ctx.checksGiven})`;
  }

  if (ctx.gameId === 'clockfish') {
    const elapsedSec = Math.min(5, (Date.now() - ctx.turnStartTime) / 1000);
    ctx.elo = Math.round(200 + (elapsedSec / 5) * 3400);
    ctx.eloDisplay = String(ctx.elo);
    events.push(`⏱️ Took ${elapsedSec.toFixed(1)}s → ClockFish locked at ${ctx.elo} ELO!`);
    ctx.telemetry = `Last turn: ${elapsedSec.toFixed(1)}s → ClockFish played at ${ctx.elo} ELO`;
  }

  // Containment Breach cooldown/active ticks
  if (ctx.gameId === 'containment-breach') {
    if (ctx.containCooldown > 0) ctx.containCooldown--;
    if (ctx.containActiveTurns > 0) {
      ctx.containActiveTurns--;
      ctx.telemetry = `🛡️ Containment Pulse active (${ctx.containActiveTurns} turns left)`;
      return { state: ns, events };
    }
  }

  // ==================== HORROR POST-WHITE-MOVE EFFECTS ====================

  // 1. SCP-096: Did any White piece attack SCP-096's square?
  if (ctx.gameId === 'scp-096' || ctx.gameId === 'containment-breach') {
    const a096 = ns.anomalies.find(a => a.kind === 'scp-096');
    if (a096) {
      if (isSquareAttacked(ns, a096.sq, 'w')) {
        a096.state = 'enraged';
        // Find an offending White non-King piece (preferring the one that just moved)
        let victimSq = -1;
        if (ns.board[move.to]?.color === 'w' && ns.board[move.to]?.type !== 'k') {
          victimSq = move.to;
        } else {
          for (let sq = 0; sq < 64; sq++) {
            const p = ns.board[sq];
            if (p && p.color === 'w' && p.type !== 'k') {
              victimSq = sq;
              break;
            }
          }
        }
        if (victimSq >= 0) {
          const victim = ns.board[victimSq];
          ns.captured.b.push(victim.type);
          ns.board[victimSq] = null;
          a096.sq = victimSq;
          events.push(`🚨 YOU LOOKED AT SCP-096! It charged to ${sqToAlg(victimSq)} and obliterated your ${victim.type.toUpperCase()}!`);
        } else {
          events.push(`🚨 SCP-096 SCREAMS! Don’t attack ${sqToAlg(a096.sq)}!`);
        }
      } else {
        a096.state = 'docile';
        // Drift 1 square randomly to an empty safe square
        const empties = getAdjacentSquares(a096.sq).filter(s => !ns.board[s] && !isSquareBlocked(ns, s));
        if (empties.length > 0 && Math.random() < 0.65) {
          a096.sq = randChoice(empties);
        }
      }
      if (ctx.gameId === 'scp-096') {
        ctx.telemetry = `SCP-096 on ${sqToAlg(a096.sq)} (${a096.state.toUpperCase()}) — Do NOT attack it!`;
      }
    }
  }

  // 2. The Boiled One: Paralyzes White piece aligned on same rank or file
  if (ctx.gameId === 'boiled-one') {
    const boiled = ns.anomalies.find(a => a.kind === 'boiled-one');
    if (boiled) {
      const [br, bc] = sqToRowCol(boiled.sq);
      const [mr, mc] = sqToRowCol(move.to);
      if ((mr === br || mc === bc) && ns.board[move.to]?.type !== 'k') {
        ns.effects[move.to] = { ...(ns.effects[move.to] || {}), paralyzed: 2 };
        events.push(`👁️ You looked at The Boiled One! Your piece on ${sqToAlg(move.to)} is PARALYZED for 2 turns!`);
      }
      // Shift Boiled One occasionally
      if (ctx.turnCounter % 3 === 0) {
        const candidates = getEmptySquares(ns, 2, 5);
        if (candidates.length > 0) boiled.sq = randChoice(candidates);
      }
      ctx.telemetry = `The Boiled One stares from ${sqToAlg(boiled.sq)} — avoid rank ${8 - (boiled.sq >> 3)} & file ${'abcdefgh'[boiled.sq & 7]}`;
    }
  }

  // 3. SCP-966 (Sleep Slasher): Pieces near SCP-966 that don't move fall into sleep paralysis
  if (ctx.gameId === 'scp-966') {
    const s966 = ns.anomalies.find(a => a.kind === 'scp-966');
    if (s966) {
      // Stalk toward a random White piece
      const adj = getAdjacentSquares(s966.sq).filter(s => !isSquareBlocked(ns, s));
      if (adj.length > 0) s966.sq = randChoice(adj);
      // Any White non-King piece adjacent to SCP-966 (that didn't just move) gets 1 turn of sleep-deprivation freeze
      const nearby = getAdjacentSquares(s966.sq).filter(s =>
        s !== move.to && ns.board[s]?.color === 'w' && ns.board[s]?.type !== 'k'
      );
      if (nearby.length > 0) {
        const target = randChoice(nearby);
        ns.effects[target] = { ...(ns.effects[target] || {}), paralyzed: 1 };
        events.push(`💤 SCP-966 drained stamina from your piece on ${sqToAlg(target)} (frozen 1 turn)!`);
      }
      ctx.telemetry = `SCP-966 thermal trace flickered near ${sqToAlg(s966.sq)}…`;
    }
  }

  // 4. Mal0: Appears directly behind White's moved piece!
  if (ctx.gameId === 'malo') {
    const malo = ns.anomalies.find(a => a.kind === 'malo');
    if (malo) {
      // If previously haunting a piece that didn't move away, Mal0 claims it!
      if (ctx.maloWarningSq !== null && ctx.maloWarningSq !== move.from && ns.board[ctx.maloWarningSq]?.color === 'w' && ns.board[ctx.maloWarningSq]?.type !== 'k') {
        const victim = ns.board[ctx.maloWarningSq];
        if (Math.random() < 0.5) {
          ns.captured.b.push(victim.type);
          ns.board[ctx.maloWarningSq] = null;
          events.push(`🐺 Mal0 caught up to your stationary ${victim.type.toUpperCase()} on ${sqToAlg(ctx.maloWarningSq)}!`);
        }
      }
      const [mr, mc] = sqToRowCol(move.to);
      const behindR = Math.min(7, mr + 1);
      malo.sq = rowColToSq(behindR, mc);
      ctx.maloWarningSq = ns.board[move.to]?.type !== 'k' ? move.to : null;
      ctx.telemetry = `Mal0 is right behind ${sqToAlg(move.to)} (on ${sqToAlg(malo.sq)})…`;
    }
  }

  // 5. SCP-2521: Redacts dramatic moves (checks / high-value captures)
  if (ctx.gameId === 'scp-2521') {
    const loud = isInCheck(ns, 'b') || (move.captured && ['q', 'r', 'b', 'n'].includes(move.captured));
    if (loud) {
      // Look for an undefended White non-King piece
      const undefended = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = ns.board[sq];
        if (p && p.color === 'w' && p.type !== 'k' && !isSquareAttacked(ns, sq, 'w')) {
          undefended.push(sq);
        }
      }
      if (undefended.length > 0 && Math.random() < 0.55) {
        const pick = randChoice(undefended);
        const lost = ns.board[pick];
        ns.captured.b.push(lost.type);
        ns.board[pick] = null;
        events.push(`⬛ ████████ manifested and abducted your undefended ${lost.type.toUpperCase()} on ${sqToAlg(pick)}!`);
      } else {
        events.push(`⬛ ████████ ██████ — your move was redacted!`);
      }
    }
    ctx.telemetry = '████████ watches for checks & undefended pieces';
  }

  return { state: ns, events };
}

/**
 * Process variant effects right AFTER Black plays a move.
 */
export function onAfterBlackMove(state, ctx, blackMove, aiResult = null) {
  let ns = cloneState(state);
  const events = [];

  // Trojan Horse burst if Black captured a White Trojan Horse!
  if (ctx.gameId === 'trojan-horse' && blackMove.captured === 't') {
    const burst = deployTrojanPawns(ns, blackMove.to, false);
    ns = burst.state;
    if (burst.spawned.length > 0) {
      events.push(`🐴 TROJAN AMBUSH! ${burst.spawned.length} hidden pawns burst out around ${sqToAlg(blackMove.to)}!`);
    }
  }

  // Variant Bot post-Black-move state updates
  if (ctx.gameId === 'tiredfish') {
    ctx.botMoves++;
    ctx.elo = Math.max(100, 3600 - ctx.botMoves * 50);
    ctx.eloDisplay = String(ctx.elo);
    ctx.telemetry = `TiredFish ELO: ${ctx.elo} (Move #${ctx.botMoves}, -50 ELO/move)`;
  }

  if (ctx.gameId === 'stockfish-tony') {
    if (blackMove.captured) {
      ctx.isStockfishMode = !ctx.isStockfishMode;
      ctx.elo = ctx.isStockfishMode ? 3600 : 250;
      ctx.eloDisplay = String(ctx.elo);
      ctx.opponentName = ctx.isStockfishMode ? 'Stockfish' : 'Tony';
      events.push(`🔄 Capture! Bot switched to ${ctx.opponentName} (${ctx.elo} ELO)!`);
    }
    ctx.telemetry = `Active Persona: ${ctx.opponentName} (${ctx.elo}) — flips on capture`;
  }

  if (ctx.gameId === 'zebrafish') {
    ctx.zebraNext = ctx.zebraNext === 'light' ? 'dark' : 'light';
    ctx.telemetry = `Next ZebraFish target: ${ctx.zebraNext === 'light' ? 'Light squares ⬜' : 'Dark squares ⬛'}`;
  }

  if (ctx.gameId === 'clockfish') {
    ctx.turnStartTime = Date.now();
  }

  if (aiResult?.blundered) {
    events.push(`💥 BlunderFish rolled its 5% BLUNDER!`);
  }

  // Skip Horror triggers if Containment Breach pulse is active
  if (ctx.gameId === 'containment-breach' && ctx.containActiveTurns > 0) {
    return { state: ns, events };
  }

  // ==================== HORROR POST-BLACK-MOVE EFFECTS ====================

  // 1. The Locust (and Containment Breach): Devour existing locust square, then 66% chance to spawn new locust
  if (ctx.gameId === 'locust' || ctx.gameId === 'containment-breach') {
    const existingLocusts = ns.anomalies.filter(a => a.kind === 'locust');
    for (const loc of existingLocusts) {
      const victim = ns.board[loc.sq];
      if (victim && victim.type === 'k') {
        // Relocate king to a safe adjacent empty square if possible instead of cheap instant-kill
        const escape = getAdjacentSquares(loc.sq).find(s => !ns.board[s] && !isSquareBlocked(ns, s));
        if (escape !== undefined) {
          ns.board[escape] = victim;
          ns.board[loc.sq] = null;
          ns.blocked[loc.sq] = { kind: 'void' };
          events.push(`🦗 The Locust devoured ${sqToAlg(loc.sq)}! Your King barely escaped to ${sqToAlg(escape)}!`);
        }
      } else {
        if (victim) {
          ns.captured[victim.color === 'w' ? 'b' : 'w'].push(victim.type);
          ns.board[loc.sq] = null;
        }
        ns.blocked[loc.sq] = { kind: 'void' };
        events.push(`🦗 The Locust devoured ${sqToAlg(loc.sq)}${victim ? ` and the ${victim.type.toUpperCase()} on it` : ''} — square destroyed!`);
      }
    }
    ns.anomalies = ns.anomalies.filter(a => a.kind !== 'locust');

    // 66% chance to spawn a new Locust (40% in Containment Breach to stay balanced)
    const spawnChance = ctx.gameId === 'locust' ? 0.66 : 0.4;
    if (Math.random() < spawnChance) {
      const candidates = [];
      for (let sq = 0; sq < 64; sq++) {
        if (!isSquareBlocked(ns, sq) && ns.board[sq]?.type !== 'k') {
          candidates.push(sq);
        }
      }
      if (candidates.length > 0) {
        const pick = randChoice(candidates);
        ns.anomalies.push({ id: 'locust-' + ctx.turnCounter, kind: 'locust', sq: pick, blocking: false, label: 'Locust' });
        events.push(`🦗 A Locust landed on ${sqToAlg(pick)}! Move off before next turn!`);
      }
    }
    if (ctx.gameId === 'locust') {
      const voidCount = Object.values(ns.blocked).filter(b => b.kind === 'void').length;
      ctx.telemetry = `Destroyed squares: ${voidCount} · 66% Locust spawn each turn`;
    }
  }

  // 2. SCP-049 (Plague Doctor): Stalks toward nearest White piece & cures adjacent White pieces
  if (ctx.gameId === 'scp-049' || ctx.gameId === 'containment-breach') {
    const doc = ns.anomalies.find(a => a.kind === 'scp-049');
    if (doc) {
      // Find nearest uncured White non-King piece
      let bestTarget = -1;
      let bestDist = 99;
      const [dr, dc] = sqToRowCol(doc.sq);
      for (let sq = 0; sq < 64; sq++) {
        const p = ns.board[sq];
        if (p && p.color === 'w' && p.type !== 'k' && !ns.effects[sq]?.cured) {
          const [pr, pc] = sqToRowCol(sq);
          const dist = Math.abs(pr - dr) + Math.abs(pc - dc);
          if (dist < bestDist) { bestDist = dist; bestTarget = sq; }
        }
      }
      if (bestTarget >= 0) {
        const [tr, tc] = sqToRowCol(bestTarget);
        const adj = getAdjacentSquares(doc.sq).filter(s => !ns.board[s] && !isSquareBlocked(ns, s));
        if (adj.length > 0) {
          adj.sort((a, b) => {
            const [ar, ac] = sqToRowCol(a);
            const [br, bc] = sqToRowCol(b);
            return (Math.abs(ar - tr) + Math.abs(ac - tc)) - (Math.abs(br - tr) + Math.abs(bc - tc));
          });
          doc.sq = adj[0];
        }
      }
      // Cure any adjacent uncured White piece (non-King)
      for (const s of getAdjacentSquares(doc.sq)) {
        const p = ns.board[s];
        if (p && p.color === 'w' && p.type !== 'k' && !ns.effects[s]?.cured) {
          ns.effects[s] = { ...(ns.effects[s] || {}), cured: true };
          events.push(`🩺 SCP-049 "CURED" your ${p.type.toUpperCase()} on ${sqToAlg(s)}! It can now only move 1 square until it captures.`);
          break;
        }
      }
      if (ctx.gameId === 'scp-049') {
        ctx.telemetry = `SCP-049 stalks at ${sqToAlg(doc.sq)} — capture to break the cure!`;
      }
    }
  }

  // 3. SCP-2845 (The Deer): Every 3 turns, transmutes a random non-King piece!
  if (ctx.gameId === 'deer') {
    const deer = ns.anomalies.find(a => a.kind === 'deer');
    const rem = 3 - (ctx.turnCounter % 3);
    if (ctx.turnCounter > 0 && ctx.turnCounter % 3 === 0) {
      const pieces = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = ns.board[sq];
        if (p && p.type !== 'k') pieces.push(sq);
      }
      if (pieces.length > 0) {
        const sq = randChoice(pieces);
        const orig = ns.board[sq];
        const pool = ['p', 'n', 'b', 'r'].filter(t => t !== orig.type);
        const nextType = randChoice(pool);
        ns.board[sq] = { type: nextType, color: orig.color };
        if (deer) deer.sq = sq;
        events.push(`🦌 SCP-2845 warped reality! ${orig.color === 'w' ? 'White' : 'Black'} ${orig.type.toUpperCase()} on ${sqToAlg(sq)} transmuted into a ${nextType.toUpperCase()}!`);
      }
      ctx.telemetry = 'Reality warped! Next transmutation in 3 turns';
    } else {
      ctx.telemetry = `Next SCP-2845 reality transmutation in ${rem} turn${rem === 1 ? '' : 's'}`;
    }
  }

  // 4. Waldo: Creeps closer to White's pieces; abducts if he reaches one!
  if (ctx.gameId === 'waldo') {
    let waldo = ns.anomalies.find(a => a.kind === 'waldo');
    if (!waldo) {
      const empties = getEmptySquares(ns, 1, 4);
      if (empties.length > 0) {
        waldo = { id: 'waldo', kind: 'waldo', sq: randChoice(empties), blocking: false, label: 'Waldo' };
        ns.anomalies.push(waldo);
        events.push('🔍 Waldo slipped back onto the board...');
      }
    } else {
      // Step 1 square closer to a White non-King piece
      const [wr, wc] = sqToRowCol(waldo.sq);
      const targets = [];
      for (let sq = 0; sq < 64; sq++) {
        if (ns.board[sq]?.color === 'w' && ns.board[sq]?.type !== 'k') targets.push(sq);
      }
      if (targets.length > 0) {
        targets.sort((a, b) => {
          const [ar, ac] = sqToRowCol(a), [br, bc] = sqToRowCol(b);
          return (Math.abs(ar - wr) + Math.abs(ac - wc)) - (Math.abs(br - wr) + Math.abs(bc - wc));
        });
        const [tr, tc] = sqToRowCol(targets[0]);
        const stepR = wr + Math.sign(tr - wr);
        const stepC = wc + Math.sign(tc - wc);
        if (inBounds(stepR, stepC)) {
          const nextSq = rowColToSq(stepR, stepC);
          waldo.sq = nextSq;
          if (ns.board[nextSq]?.color === 'w' && ns.board[nextSq]?.type !== 'k') {
            const victim = ns.board[nextSq];
            ns.captured.b.push(victim.type);
            ns.board[nextSq] = null;
            events.push(`🔴⚪ WALDO FOUND YOU on ${sqToAlg(nextSq)} and stole your ${victim.type.toUpperCase()}!`);
            // Respawn Waldo elsewhere
            const empties = getEmptySquares(ns, 1, 3);
            if (empties.length > 0) waldo.sq = randChoice(empties);
          }
        }
      }
    }
    ctx.telemetry = 'Tap 🔍 Spot Waldo, then tap his striped tile to banish him!';
  }

  // 5. SCP-4975 ("Crack"): 3 -> 2 -> 1 -> CRACK countdown on a White piece
  if (ctx.gameId === 'crack') {
    if (ctx.crackTarget) {
      ctx.crackTarget.countdown--;
      const tSq = ctx.crackTarget.sq;
      // Update anomaly display
      ns.anomalies = ns.anomalies.filter(a => a.kind !== 'crack');
      if (ctx.crackTarget.countdown <= 0) {
        const victim = ns.board[tSq];
        if (victim && victim.type !== 'k') {
          ns.captured[victim.color === 'w' ? 'b' : 'w'].push(victim.type);
          ns.board[tSq] = null;
          events.push(`💀 CRACK! SCP-4975 shattered the ${victim.type.toUpperCase()} on ${sqToAlg(tSq)}!`);
        } else {
          events.push(`🦴 CRACK on ${sqToAlg(tSq)} — you escaped just in time!`);
        }
        ctx.crackTarget = null;
      } else {
        ns.anomalies.push({
          id: 'crack',
          kind: 'crack',
          sq: tSq,
          blocking: false,
          countdown: ctx.crackTarget.countdown,
          label: `CRACK ${ctx.crackTarget.countdown}`
        });
        events.push(`🦴 Tick... ${sqToAlg(tSq)} cracks in ${ctx.crackTarget.countdown} turn${ctx.crackTarget.countdown === 1 ? '' : 's'}!`);
      }
    } else {
      // Pick a new White non-King piece to target
      const candidates = [];
      for (let sq = 0; sq < 64; sq++) {
        if (ns.board[sq]?.color === 'w' && ns.board[sq]?.type !== 'k') candidates.push(sq);
      }
      if (candidates.length > 0) {
        const pick = randChoice(candidates);
        ctx.crackTarget = { sq: pick, countdown: 3 };
        ns.anomalies.push({ id: 'crack', kind: 'crack', sq: pick, blocking: false, countdown: 3, label: 'CRACK 3' });
        events.push(`🦴 SCP-4975 clicks… ${sqToAlg(pick)} will CRACK in 3 turns!`);
      }
    }
    ctx.telemetry = ctx.crackTarget
      ? `⚠️ ${sqToAlg(ctx.crackTarget.sq)} cracks in ${ctx.crackTarget.countdown}!`
      : 'Listening for the next crack…';
  }

  // 6. SCP-4000: Moves, swaps places with a neighboring piece, and copies its identity
  if (ctx.gameId === 'scp-4000') {
    const a4000 = ns.anomalies.find(a => a.kind === 'scp-4000');
    if (a4000) {
      // Move 1-2 squares based on mimicked identity
      const [r, c] = sqToRowCol(a4000.sq);
      const stepDirs = ctx.scp4000Mimic === 'n'
        ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
        : ctx.scp4000Mimic === 'b'
        ? [[-2, -2], [-2, 2], [2, -2], [2, 2], [-1, -1], [-1, 1], [1, -1], [1, 1]]
        : [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]];
      const moves = [];
      for (const [dr, dc] of stepDirs) {
        if (inBounds(r + dr, c + dc)) {
          const nsq = rowColToSq(r + dr, c + dc);
          if (!isSquareBlocked(ns, nsq) && !ns.board[nsq]) moves.push(nsq);
        }
      }
      if (moves.length > 0) a4000.sq = randChoice(moves);

      // Swap places with a neighboring non-King piece if one exists!
      const neighbors = getAdjacentSquares(a4000.sq).filter(s => ns.board[s] && ns.board[s].type !== 'k');
      if (neighbors.length > 0) {
        const swapSq = randChoice(neighbors);
        const swappedPiece = ns.board[swapSq];
        const oldAnomalySq = a4000.sq;
        // Move piece into anomaly's old square, anomaly moves into piece's square
        if (!ns.board[oldAnomalySq]) {
          ns.board[oldAnomalySq] = swappedPiece;
          ns.board[swapSq] = null;
          a4000.sq = swapSq;
          ctx.scp4000Mimic = swappedPiece.type;
          const names = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen' };
          events.push(`🎭 SCP-4000 swapped with ${swappedPiece.type.toUpperCase()} (${sqToAlg(swapSq)} ↔ ${sqToAlg(oldAnomalySq)}) and copied ${names[swappedPiece.type] || 'Piece'} movement!`);
        }
      }
      ctx.telemetry = `SCP-4000 on ${sqToAlg(a4000.sq)} · Mimicking: ${ctx.scp4000Mimic.toUpperCase()}`;
    }
  }

  return { state: ns, events };
}
