/**
 * CheckmatePad — Core Chess Rules & Variant Engine
 * Supports standard FIDE chess plus:
 * - Dragon fairy pieces ('d': Bishop + Knight)
 * - Trojan Horse pieces ('t': Knight that spawns pawns)
 * - Gold blockers (immovable/uncapturable obstacles)
 * - Destroyed void squares (impassable holes)
 * - Blue/Orange Portals (teleportation)
 * - Paralyzed & Cured (Plague) piece statuses
 * - Board anomaly entities
 */

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const PIECE_VALUES = {
  p: 100,
  n: 320,
  t: 350, // Trojan Horse
  b: 330,
  r: 500,
  d: 720, // Dragon (Bishop + Knight)
  q: 900,
  k: 20000
};

export function sqToRowCol(sq) {
  return [sq >> 3, sq & 7];
}

export function rowColToSq(r, c) {
  return (r << 3) | c;
}

export function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function sqToAlg(sq) {
  return FILES[sq & 7] + RANKS[sq >> 3];
}

export function algToSq(alg) {
  if (!alg || alg.length < 2) return -1;
  const c = FILES.indexOf(alg[0]);
  const r = RANKS.indexOf(alg[1]);
  if (c < 0 || r < 0) return -1;
  return (r << 3) | c;
}

export function isLightSquare(sq) {
  return (((sq >> 3) + (sq & 7)) & 1) === 0;
}

export function opposite(color) {
  return color === 'w' ? 'b' : 'w';
}

export function createEmptyState() {
  return {
    board: new Array(64).fill(null),
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    ep: -1,
    halfmove: 0,
    fullmove: 1,
    // Variant extensions:
    // blocked: { [sq]: { kind: 'gold' | 'void', origType?: string, origColor?: string } }
    blocked: {},
    // portals: { blue: number | null, orange: number | null }
    portals: { blue: null, orange: null },
    // effects: { [sq]: { paralyzed?: number, cured?: boolean, idle?: number } }
    effects: {},
    // anomalies: array of { id, kind, sq, blocking?: boolean, label?, state?, turns? }
    anomalies: [],
    positionCounts: {},
    captured: { w: [], b: [] } // captured.w = pieces captured BY white (black pieces)
  };
}

export function cloneState(s) {
  const board = new Array(64);
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    board[i] = p ? { type: p.type, color: p.color } : null;
  }
  const blocked = {};
  for (const k in s.blocked) blocked[k] = { ...s.blocked[k] };
  const effects = {};
  for (const k in s.effects) effects[k] = { ...s.effects[k] };
  const anomalies = s.anomalies.map(a => ({ ...a }));
  const positionCounts = { ...s.positionCounts };
  return {
    board,
    turn: s.turn,
    castling: { ...s.castling },
    ep: s.ep,
    halfmove: s.halfmove,
    fullmove: s.fullmove,
    blocked,
    portals: { blue: s.portals.blue, orange: s.portals.orange },
    effects,
    anomalies,
    positionCounts,
    captured: {
      w: s.captured.w.slice(),
      b: s.captured.b.slice()
    }
  };
}

export function fromFEN(fen = START_FEN) {
  const s = createEmptyState();
  const parts = fen.trim().split(/\s+/);
  const rows = parts[0].split('/');
  let sq = 0;
  for (let r = 0; r < 8; r++) {
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        sq += parseInt(ch, 10);
      } else {
        const color = ch === ch.toUpperCase() ? 'w' : 'b';
        const type = ch.toLowerCase();
        s.board[sq] = { type, color };
        sq++;
      }
    }
  }
  s.turn = parts[1] === 'b' ? 'b' : 'w';
  const castle = parts[2] || '-';
  s.castling = {
    wK: castle.includes('K'),
    wQ: castle.includes('Q'),
    bK: castle.includes('k'),
    bQ: castle.includes('q')
  };
  s.ep = parts[3] && parts[3] !== '-' ? algToSq(parts[3]) : -1;
  s.halfmove = parseInt(parts[4] || '0', 10) || 0;
  s.fullmove = parseInt(parts[5] || '1', 10) || 1;
  const key = positionKey(s);
  s.positionCounts[key] = 1;
  return s;
}

export function toFEN(s) {
  let out = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = s.board[(r << 3) | c];
      if (!p) {
        empty++;
      } else {
        if (empty) { out += empty; empty = 0; }
        out += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty) out += empty;
    if (r < 7) out += '/';
  }
  let cStr = '';
  if (s.castling.wK) cStr += 'K';
  if (s.castling.wQ) cStr += 'Q';
  if (s.castling.bK) cStr += 'k';
  if (s.castling.bQ) cStr += 'q';
  if (!cStr) cStr = '-';
  const epStr = s.ep >= 0 ? sqToAlg(s.ep) : '-';
  return `${out} ${s.turn} ${cStr} ${epStr} ${s.halfmove} ${s.fullmove}`;
}

export function positionKey(s) {
  let key = '';
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (p) key += p.color + p.type;
    else if (s.blocked[i]) key += s.blocked[i].kind[0];
    else key += '.';
  }
  key += '|' + s.turn + '|' +
    (s.castling.wK ? 'K' : '') + (s.castling.wQ ? 'Q' : '') +
    (s.castling.bK ? 'k' : '') + (s.castling.bQ ? 'q' : '') +
    '|' + s.ep;
  return key;
}

export function isSquareBlocked(s, sq) {
  if (s.blocked[sq]) return true;
  for (let i = 0; i < s.anomalies.length; i++) {
    const a = s.anomalies[i];
    if (a.blocking && a.sq === sq) return true;
  }
  return false;
}

export function findKing(s, color) {
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (p && p.color === color && p.type === 'k') return i;
  }
  return -1;
}

const KNIGHT_OFFSETS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING_OFFSETS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const QUEEN_DIRS = BISHOP_DIRS.concat(ROOK_DIRS);

/**
 * Check whether square `sq` is attacked by any piece of `byColor`.
 */
export function isSquareAttacked(s, sq, byColor) {
  if (sq < 0 || sq > 63) return false;
  const r = sq >> 3;
  const c = sq & 7;

  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1; // where attacking pawn would sit
  const pr = r + pawnDir;
  if (pr >= 0 && pr < 8) {
    if (c > 0) {
      const p = s.board[(pr << 3) | (c - 1)];
      if (p && p.color === byColor && p.type === 'p' && !s.effects[(pr << 3) | (c - 1)]?.cured) return true;
    }
    if (c < 7) {
      const p = s.board[(pr << 3) | (c + 1)];
      if (p && p.color === byColor && p.type === 'p' && !s.effects[(pr << 3) | (c + 1)]?.cured) return true;
    }
  }

  // Knight / Trojan / Dragon knight jumps
  for (let i = 0; i < 8; i++) {
    const nr = r + KNIGHT_OFFSETS[i][0];
    const nc = c + KNIGHT_OFFSETS[i][1];
    if (inBounds(nr, nc)) {
      const nsq = (nr << 3) | nc;
      const p = s.board[nsq];
      if (p && p.color === byColor && (p.type === 'n' || p.type === 't' || p.type === 'd')) {
        if (!s.effects[nsq]?.cured) return true;
      }
    }
  }

  // King & Cured pieces (1-square reach)
  for (let i = 0; i < 8; i++) {
    const kr = r + KING_OFFSETS[i][0];
    const kc = c + KING_OFFSETS[i][1];
    if (inBounds(kr, kc)) {
      const ksq = (kr << 3) | kc;
      const p = s.board[ksq];
      if (p && p.color === byColor && (p.type === 'k' || s.effects[ksq]?.cured)) {
        return true;
      }
    }
  }

  // Diagonal sliders: Bishop, Queen, Dragon
  for (let d = 0; d < 4; d++) {
    const dr = BISHOP_DIRS[d][0];
    const dc = BISHOP_DIRS[d][1];
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const nsq = (nr << 3) | nc;
      if (isSquareBlocked(s, nsq)) break;
      const p = s.board[nsq];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q' || p.type === 'd') && !s.effects[nsq]?.cured) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Orthogonal sliders: Rook, Queen
  for (let d = 0; d < 4; d++) {
    const dr = ROOK_DIRS[d][0];
    const dc = ROOK_DIRS[d][1];
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const nsq = (nr << 3) | nc;
      if (isSquareBlocked(s, nsq)) break;
      const p = s.board[nsq];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q') && !s.effects[nsq]?.cured) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isInCheck(s, color) {
  const ksq = findKing(s, color);
  if (ksq < 0) return false;
  return isSquareAttacked(s, ksq, opposite(color));
}

/**
 * Returns list of squares attacked diagonally by a White Bishop (for Sniper Bishops)
 */
export function getSniperBishopTargets(s, color = 'w') {
  const targets = new Map(); // targetSq -> bishopSq
  for (let sq = 0; sq < 64; sq++) {
    const p = s.board[sq];
    if (!p || p.color !== color || p.type !== 'b') continue;
    const r = sq >> 3, c = sq & 7;
    for (const [dr, dc] of BISHOP_DIRS) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const nsq = (nr << 3) | nc;
        if (isSquareBlocked(s, nsq)) break;
        const occ = s.board[nsq];
        if (occ) {
          if (occ.color !== color && occ.type !== 'k') {
            targets.set(nsq, sq);
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }
  return targets;
}

/**
 * Generate pseudo-legal moves for side `color`
 */
export function generatePseudoMoves(s, color = s.turn, fromSquare = null) {
  const moves = [];
  const enemy = opposite(color);
  const hasPortals = s.portals.blue !== null && s.portals.orange !== null && s.portals.blue !== s.portals.orange;

  const pushMove = (from, to, opts = {}) => {
    // Portal check: if moving onto a portal entry square, redirect to exit portal
    if (hasPortals && !opts.castle && (to === s.portals.blue || to === s.portals.orange)) {
      const exitSq = to === s.portals.blue ? s.portals.orange : s.portals.blue;
      if (!isSquareBlocked(s, exitSq)) {
        const exitOcc = s.board[exitSq];
        if (!exitOcc || exitOcc.color === enemy) {
          moves.push({
            from,
            to: exitSq,
            viaPortal: to,
            piece: s.board[from].type,
            captured: exitOcc ? exitOcc.type : null,
            ...opts,
            ep: false // portal exit overrides ep
          });
        }
      }
      return;
    }

    const occ = s.board[to];
    moves.push({
      from,
      to,
      piece: s.board[from].type,
      captured: opts.ep ? 'p' : (occ ? occ.type : null),
      ...opts
    });
  };

  const end = fromSquare === null ? 64 : fromSquare + 1;
  for (let sq = fromSquare ?? 0; sq < end; sq++) {
    const p = s.board[sq];
    if (!p || p.color !== color) continue;

    // Paralyzed pieces cannot move (Boiled One)
    const fx = s.effects[sq];
    if (fx && fx.paralyzed > 0) continue;

    const r = sq >> 3;
    const c = sq & 7;

    // Cured pieces (SCP-049) shamble 1 square in any direction
    if (fx && fx.cured && p.type !== 'k') {
      for (let i = 0; i < 8; i++) {
        const nr = r + KING_OFFSETS[i][0];
        const nc = c + KING_OFFSETS[i][1];
        if (!inBounds(nr, nc)) continue;
        const nsq = (nr << 3) | nc;
        if (isSquareBlocked(s, nsq)) continue;
        const occ = s.board[nsq];
        if (!occ || occ.color === enemy) {
          pushMove(sq, nsq);
        }
      }
      continue;
    }

    if (p.type === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRank = color === 'w' ? 6 : 1;
      const promoRank = color === 'w' ? 0 : 7;

      // Forward 1
      const nr = r + dir;
      if (inBounds(nr, c)) {
        const fwd1 = (nr << 3) | c;
        if (!s.board[fwd1] && !isSquareBlocked(s, fwd1)) {
          if (nr === promoRank) {
            for (const promo of ['q', 'r', 'b', 'n']) {
              pushMove(sq, fwd1, { promotion: promo });
            }
          } else {
            pushMove(sq, fwd1);
            // Forward 2
            if (r === startRank) {
              const nr2 = r + dir * 2;
              const fwd2 = (nr2 << 3) | c;
              if (!s.board[fwd2] && !isSquareBlocked(s, fwd2)) {
                pushMove(sq, fwd2, { doublePawn: true });
              }
            }
          }
        }
      }

      // Captures (and portal diagonal entry if enemy sits on exit? standard captures)
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const capSq = (nr << 3) | nc;
        if (isSquareBlocked(s, capSq)) continue;
        const occ = s.board[capSq];
        if (occ && occ.color === enemy) {
          if (nr === promoRank) {
            for (const promo of ['q', 'r', 'b', 'n']) {
              pushMove(sq, capSq, { promotion: promo });
            }
          } else {
            pushMove(sq, capSq);
          }
        } else if (capSq === s.ep) {
          pushMove(sq, capSq, { ep: true });
        }
      }
    } else if (p.type === 'n' || p.type === 't' || p.type === 'd') {
      // Knight moves (shared by n, t, d)
      for (let i = 0; i < 8; i++) {
        const nr = r + KNIGHT_OFFSETS[i][0];
        const nc = c + KNIGHT_OFFSETS[i][1];
        if (!inBounds(nr, nc)) continue;
        const nsq = (nr << 3) | nc;
        if (isSquareBlocked(s, nsq)) continue;
        const occ = s.board[nsq];
        if (!occ || occ.color === enemy) {
          pushMove(sq, nsq);
        }
      }
      // Dragon also has Bishop slides
      if (p.type === 'd') {
        for (let d = 0; d < 4; d++) {
          let nr = r + BISHOP_DIRS[d][0];
          let nc = c + BISHOP_DIRS[d][1];
          while (inBounds(nr, nc)) {
            const nsq = (nr << 3) | nc;
            if (isSquareBlocked(s, nsq)) break;
            const occ = s.board[nsq];
            if (!occ) {
              pushMove(sq, nsq);
            } else {
              if (occ.color === enemy) pushMove(sq, nsq);
              break;
            }
            nr += BISHOP_DIRS[d][0];
            nc += BISHOP_DIRS[d][1];
          }
        }
      }
    } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
      const dirs = p.type === 'b' ? BISHOP_DIRS : p.type === 'r' ? ROOK_DIRS : QUEEN_DIRS;
      for (let d = 0; d < dirs.length; d++) {
        let nr = r + dirs[d][0];
        let nc = c + dirs[d][1];
        while (inBounds(nr, nc)) {
          const nsq = (nr << 3) | nc;
          if (isSquareBlocked(s, nsq)) break;
          const occ = s.board[nsq];
          if (!occ) {
            pushMove(sq, nsq);
          } else {
            if (occ.color === enemy) pushMove(sq, nsq);
            break;
          }
          nr += dirs[d][0];
          nc += dirs[d][1];
        }
      }
    } else if (p.type === 'k') {
      for (let i = 0; i < 8; i++) {
        const nr = r + KING_OFFSETS[i][0];
        const nc = c + KING_OFFSETS[i][1];
        if (!inBounds(nr, nc)) continue;
        const nsq = (nr << 3) | nc;
        if (isSquareBlocked(s, nsq)) continue;
        const occ = s.board[nsq];
        if (!occ || occ.color === enemy) {
          pushMove(sq, nsq);
        }
      }
      // Castling
      const homeRank = color === 'w' ? 7 : 0;
      const kingStart = (homeRank << 3) | 4;
      if (sq === kingStart && !isSquareAttacked(s, kingStart, enemy)) {
        // Kingside
        const canK = color === 'w' ? s.castling.wK : s.castling.bK;
        const rookK = (homeRank << 3) | 7;
        const fSq = (homeRank << 3) | 5;
        const gSq = (homeRank << 3) | 6;
        if (canK && s.board[rookK]?.type === 'r' && s.board[rookK]?.color === color &&
            !s.board[fSq] && !s.board[gSq] && !isSquareBlocked(s, fSq) && !isSquareBlocked(s, gSq) &&
            !isSquareAttacked(s, fSq, enemy) && !isSquareAttacked(s, gSq, enemy)) {
          pushMove(sq, gSq, { castle: 'K' });
        }
        // Queenside
        const canQ = color === 'w' ? s.castling.wQ : s.castling.bQ;
        const rookQ = (homeRank << 3) | 0;
        const dSq = (homeRank << 3) | 3;
        const cSq = (homeRank << 3) | 2;
        const bSq = (homeRank << 3) | 1;
        if (canQ && s.board[rookQ]?.type === 'r' && s.board[rookQ]?.color === color &&
            !s.board[dSq] && !s.board[cSq] && !s.board[bSq] &&
            !isSquareBlocked(s, dSq) && !isSquareBlocked(s, cSq) && !isSquareBlocked(s, bSq) &&
            !isSquareAttacked(s, dSq, enemy) && !isSquareAttacked(s, cSq, enemy)) {
          pushMove(sq, cSq, { castle: 'Q' });
        }
      }
    }
  }

  return moves;
}

/**
 * Apply move cleanly onto a NEW state (pure functional clone for safety in UI & AI).
 */
export function applyMove(s, move) {
  const ns = cloneState(s);
  applyMoveInPlace(ns, move);
  return ns;
}

/**
 * Apply move in-place (used inside clone or fast search).
 */
export function applyMoveInPlace(s, move, record = true) {
  const piece = s.board[move.from];
  if (!piece) return;
  const color = piece.color;
  const enemy = opposite(color);

  // Capture tracking
  let capturedPiece = s.board[move.to];
  if (move.ep) {
    const capSq = color === 'w' ? move.to + 8 : move.to - 8;
    capturedPiece = s.board[capSq];
    s.board[capSq] = null;
    delete s.effects[capSq];
  }
  if (capturedPiece) {
    if (record) s.captured[color].push(capturedPiece.type);
    delete s.effects[move.to];
  }

  // Move piece
  s.board[move.from] = null;
  const movedType = move.promotion ? move.promotion : piece.type;
  s.board[move.to] = { type: movedType, color };

  // Carry over piece effect (if cured and captured, breaks curse!)
  const prevFx = s.effects[move.from];
  delete s.effects[move.from];
  if (prevFx) {
    const nextFx = { ...prevFx, idle: 0 };
    if (capturedPiece && nextFx.cured) {
      nextFx.cured = false;
    }
    if (nextFx.cured || nextFx.paralyzed > 0) {
      s.effects[move.to] = nextFx;
    }
  }

  // Castling rook move
  if (move.castle) {
    const homeRank = color === 'w' ? 7 : 0;
    if (move.castle === 'K') {
      const rFrom = (homeRank << 3) | 7;
      const rTo = (homeRank << 3) | 5;
      s.board[rTo] = s.board[rFrom];
      s.board[rFrom] = null;
    } else {
      const rFrom = (homeRank << 3) | 0;
      const rTo = (homeRank << 3) | 3;
      s.board[rTo] = s.board[rFrom];
      s.board[rFrom] = null;
    }
  }

  // Update castling rights
  if (piece.type === 'k') {
    if (color === 'w') { s.castling.wK = false; s.castling.wQ = false; }
    else { s.castling.bK = false; s.castling.bQ = false; }
  }
  if (move.from === 63 || move.to === 63) s.castling.wK = false;
  if (move.from === 56 || move.to === 56) s.castling.wQ = false;
  if (move.from === 7 || move.to === 7) s.castling.bK = false;
  if (move.from === 0 || move.to === 0) s.castling.bQ = false;

  // En passant target
  if (move.doublePawn && !move.viaPortal) {
    s.ep = color === 'w' ? move.to + 8 : move.to - 8;
  } else {
    s.ep = -1;
  }

  // Clocks
  if (piece.type === 'p' || capturedPiece) s.halfmove = 0;
  else s.halfmove++;
  if (color === 'b') s.fullmove++;

  s.turn = enemy;
  if (!record) return;
  const key = positionKey(s);
  s.positionCounts[key] = (s.positionCounts[key] || 0) + 1;
}

// Search nodes share immutable scenery and omit game history bookkeeping.
export function searchChild(s, move) {
  const child = {
    ...s, board: s.board.slice(), castling: { ...s.castling }, effects: { ...s.effects }
  };
  applyMoveInPlace(child, move, false);
  return child;
}

/**
 * Generate strictly legal moves for side `color`.
 */
export function generateLegalMoves(s, color = s.turn, from = null) {
  const pseudo = generatePseudoMoves(s, color, from);
  // Only occupancy changes affect king safety on ordinary moves.
  const board = s.board.slice();
  const probe = { ...s, board };
  const king = findKing(s, color);
  const legal = [];
  for (let i = 0; i < pseudo.length; i++) {
    const m = pseudo[i];
    // Never capture a King directly unless variant lost king
    if (s.board[m.to]?.type === 'k') continue;
    if (m.ep || m.castle || s.effects[m.to] || s.effects[m.from]) {
      if (!isInCheck(searchChild(s, m), color)) legal.push(m);
      continue;
    }
    board[m.to] = board[m.from];
    board[m.from] = null;
    const target = m.piece === 'k' ? m.to : king;
    if (target < 0 || !isSquareAttacked(probe, target, opposite(color))) legal.push(m);
    board[m.from] = s.board[m.from];
    board[m.to] = s.board[m.to];
  }
  return legal;
}

/**
 * Format move to clean SAN (Standard Algebraic Notation)
 */
export function moveToSAN(s, move, allLegal = null) {
  if (move.castle === 'K') return 'O-O';
  if (move.castle === 'Q') return 'O-O-O';

  const p = s.board[move.from];
  if (!p) return `${sqToAlg(move.from)}-${sqToAlg(move.to)}`;

  let san = '';
  const typeLetter = p.type === 'p' ? '' :
    p.type === 'd' ? 'D' :
    p.type === 't' ? 'T' :
    p.type.toUpperCase();

  if (p.type === 'p') {
    if (move.captured || move.ep) {
      san += FILES[move.from & 7];
    }
  } else {
    san += typeLetter;
    // Disambiguation
    const legal = allLegal || generateLegalMoves(s);
    const samePiece = legal.filter(m =>
      m.to === move.to && m.from !== move.from && s.board[m.from]?.type === p.type
    );
    if (samePiece.length > 0) {
      const sameFile = samePiece.some(m => (m.from & 7) === (move.from & 7));
      const sameRank = samePiece.some(m => (m.from >> 3) === (move.from >> 3));
      if (!sameFile) san += FILES[move.from & 7];
      else if (!sameRank) san += RANKS[move.from >> 3];
      else san += sqToAlg(move.from);
    }
  }

  if (move.captured || move.ep) san += 'x';
  san += sqToAlg(move.to);
  if (move.promotion) san += '=' + move.promotion.toUpperCase();
  if (move.viaPortal !== undefined && move.viaPortal !== null) san += ' [P]';

  const after = searchChild(s, move);
  if (isInCheck(after, after.turn)) {
    const oppMoves = generateLegalMoves(after);
    san += oppMoves.length === 0 ? '#' : '+';
  }
  return san;
}

export function isInsufficientMaterial(s) {
  const pieces = [];
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p || p.type === 'k') continue;
    if ((p.type !== 'b' && p.type !== 'n') || pieces.length === 2) return false;
    pieces.push({ ...p, sq: i });
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
  if (pieces.length === 2 &&
      pieces[0].type === 'b' && pieces[1].type === 'b' &&
      pieces[0].color !== pieces[1].color &&
      isLightSquare(pieces[0].sq) === isLightSquare(pieces[1].sq)) {
    return true;
  }
  return false;
}

export function getGameStatus(s) {
  const wKing = findKing(s, 'w');
  const bKing = findKing(s, 'b');
  if (wKing < 0) return { over: true, winner: 'b', reason: 'White King eliminated!' };
  if (bKing < 0) return { over: true, winner: 'w', reason: 'Black King eliminated!' };

  const legal = generateLegalMoves(s, s.turn);
  const inCheck = isInCheck(s, s.turn);

  if (legal.length === 0) {
    if (inCheck) {
      return {
        over: true,
        winner: opposite(s.turn),
        reason: s.turn === 'w' ? 'Checkmate — Bot wins!' : 'Checkmate — You win!'
      };
    }
    return { over: true, winner: 'draw', reason: 'Stalemate — Draw' };
  }

  if (s.halfmove >= 100) {
    return { over: true, winner: 'draw', reason: 'Draw by 50-move rule' };
  }
  const key = positionKey(s);
  if ((s.positionCounts[key] || 0) >= 3) {
    return { over: true, winner: 'draw', reason: 'Draw by threefold repetition' };
  }
  if (isInsufficientMaterial(s)) {
    return { over: true, winner: 'draw', reason: 'Draw by insufficient material' };
  }

  return { over: false, winner: null, reason: null, inCheck };
}

export function moveKey(m) {
  return `${m.from}-${m.to}-${m.promotion || ''}-${m.viaPortal ?? ''}`;
}
