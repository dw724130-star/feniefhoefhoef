/**
 * CheckmatePad — Original Retina SVG Chess Pieces, Fairy Pieces & Anomaly Graphics
 * Zero external image dependencies — crystal sharp on every iPad display.
 */

function piecePalette(color) {
  if (color === 'w') {
    return {
      fill: '#fffdf4',
      shade: '#e2dcd0',
      stroke: '#1c1e26',
      detail: '#2c3040'
    };
  }
  return {
    fill: '#202530',
    shade: '#13161f',
    stroke: '#0a0c12',
    detail: '#cfd6e6'
  };
}

const pieceCache = new Map();

export function getPieceSVG(type, color) {
  const key = color + type;
  if (!pieceCache.has(key)) pieceCache.set(key, drawPiece(type, color));
  return pieceCache.get(key);
}

function drawPiece(type, color) {
  const c = piecePalette(color);
  const sw = 1.95;

  if (type === 'p') {
    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">
      <circle cx="22.5" cy="12.5" r="5.2" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>
      <path d="M16.5 21.5c0-3 2.5-5 6-5s6 2 6 5c0 2-1.2 3.5-2.6 4.5 2.4 2 4.2 5.4 4.8 9.5H14.3c.6-4.1 2.4-7.5 4.8-9.5-1.4-1-2.6-2.5-2.6-4.5z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <rect x="11.5" y="35.5" width="22" height="4.5" rx="2" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>
    </svg>`;
  }

  if (type === 'r') {
    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">
      <path d="M11 9h5v4h4.5V9h4v4H29V9h5v8l-3 3v12l3 3.5V40H11v-4.5l3-3.5V20l-3-3V9z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <line x1="14" y1="20" x2="31" y2="20" stroke="${c.detail}" stroke-width="1.6"/>
      <line x1="14" y1="32" x2="31" y2="32" stroke="${c.detail}" stroke-width="1.6"/>
      <line x1="11" y1="36" x2="34" y2="36" stroke="${c.detail}" stroke-width="1.5"/>
    </svg>`;
  }

  if (type === 'n') {
    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">
      <path d="M10 39v-4h25v4z M14 35c1-5 5-8 9-12l-3 1-6 4c-4 1-7-4-5-7l7-10-1-6 6 4C33 9 37 20 34 35z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <circle cx="19.5" cy="17.2" r="1.4" fill="${c.detail}"/>
      <path d="M25 13Q33 18 30 31" fill="none" stroke="${c.detail}" stroke-width="1.5" stroke-linecap="round"/>
    </svg>`;
  }

  if (type === 'b') {
    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">
      <circle cx="22.5" cy="8.5" r="2.7" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>
      <path d="M15 32Q9 22 22.5 11Q36 22 30 32Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <path d="M27 17l-5 7M16 28h13" stroke="${c.detail}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M12 36.5c3.5-2.5 7-3.5 10.5-3.5s7 1 10.5 3.5l-1.8 3H13.8l-1.8-3z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
    </svg>`;
  }

  if (type === 'q') {
    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">
      <circle cx="8" cy="13" r="2.3" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>
      <circle cx="15" cy="9.5" r="2.3" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>
      <circle cx="22.5" cy="8" r="2.5" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>
      <circle cx="30" cy="9.5" r="2.3" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>
      <circle cx="37" cy="13" r="2.3" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>
      <path d="M11.5 33L8.5 15.5l6.5 9.5 1-13 6.5 11.5L29 12l1 13 6.5-9.5L33.5 33H11.5z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <rect x="11" y="33" width="23" height="3.2" rx="1.2" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>
      <rect x="9.5" y="36.2" width="26" height="3.8" rx="1.6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>
    </svg>`;
  }

  if (type === 'k') {
    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">
      <path d="M22.5 5.5v8M18.8 9.2h7.4" stroke="${c.stroke}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M22.5 14c-4.5-2.2-11.2.4-11.2 6.8 0 4.8 3.2 8.2 5.2 11.7h12c2-3.5 5.2-6.9 5.2-11.7 0-6.4-6.7-9-11.2-6.8z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <path d="M22.5 15v16" stroke="${c.detail}" stroke-width="1.6"/>
      <rect x="12" y="32.5" width="21" height="3.5" rx="1.3" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>
      <rect x="10" y="36" width="25" height="4" rx="1.8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}"/>
    </svg>`;
  }

  // DRAGON ('d'): Winged Bishop + Knight fairy piece!
  if (type === 'd') {
    const wing = color === 'w' ? '#ef476f' : '#9f1239';
    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">
      <path d="M6 19c4-7 11-9 16-5l-4 7-12-2zm33 0c-4-7-11-9-16-5l4 7 12-2z" fill="${wing}" stroke="${c.stroke}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M14 39h17v-3.5H14V39zm2-3.5c.8-5.5 2.4-9.5 4.8-13-2.5.4-4.8-.6-5.5-2.6-.7-1.9.7-4.2 3-5.8l-2-5 4.5 2.5L22.5 7l1.7 4.6 4.5-2.5-2 5c2.3 1.6 3.7 3.9 3 5.8-.7 2-3 3-5.5 2.6 2.4 3.5 4 7.5 4.8 13H16z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
      <circle cx="20.2" cy="17.5" r="1.4" fill="#ef476f"/>
      <circle cx="24.8" cy="17.5" r="1.4" fill="#ef476f"/>
    </svg>`;
  }

  // TROJAN HORSE ('t'): Armored wooden horse with secret hatch!
  if (type === 't') {
    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">
      <path d="M11 39h23v-3.5H11V39zm3.5-3.5c.5-4.5 2-8 5.2-10.2-2.2.8-5.4 1.6-7.6.2-1.7-1.1-1.8-3.4-.5-5.3 1.7-2.4 4.2-5 5.4-7.5l-1.5-3.5c2.7.5 4.6 1.8 5.7 3.2 4.5.3 8.8 3.2 10.6 8.3 1.3 3.8 1.2 9.4-.2 14.8H14.5z" fill="#d97706" stroke="#291604" stroke-width="${sw}" stroke-linejoin="round"/>
      <rect x="21" y="25" width="7" height="7" rx="1" fill="#fde68a" stroke="#291604" stroke-width="1.4"/>
      <circle cx="26" cy="28.5" r="0.9" fill="#291604"/>
      <circle cx="19.5" cy="17.2" r="1.4" fill="#fef3c7"/>
      <circle cx="15" cy="39.5" r="2.2" fill="#92400e" stroke="#291604" stroke-width="1.3"/>
      <circle cx="30" cy="39.5" r="2.2" fill="#92400e" stroke="#291604" stroke-width="1.3"/>
    </svg>`;
  }

  return '';
}

export function getGoldBlockerSVG(origType = 'p') {
  return `<svg viewBox="0 0 45 45" class="piece-svg gold-statue" aria-hidden="true">
    <defs>
      <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="50%" stop-color="#eab308"/>
        <stop offset="100%" stop-color="#a16207"/>
      </linearGradient>
    </defs>
    <rect x="8" y="34" width="29" height="6" rx="2" fill="url(#goldGrad)" stroke="#422006" stroke-width="2"/>
    <path d="M13 34l3-19 6.5-7 6.5 7 3 19H13z" fill="url(#goldGrad)" stroke="#422006" stroke-width="2" stroke-linejoin="round"/>
    <text x="22.5" y="28" text-anchor="middle" font-size="11" font-weight="800" fill="#422006" font-family="system-ui, sans-serif">${origType.toUpperCase()}</text>
    <path d="M12 12l2-4 2 4 4 2-4 2-2 4-2-4-4-2z" fill="#fef9c3"/>
  </svg>`;
}

export function getAnomalySVG(anomaly) {
  const kind = anomaly.kind;

  if (kind === 'scp-096') {
    const enraged = anomaly.state === 'enraged';
    return `<svg viewBox="0 0 45 45" class="anomaly-svg ${enraged ? 'enraged' : ''}" aria-hidden="true">
      <ellipse cx="22.5" cy="21" rx="11" ry="15" fill="${enraged ? '#fee2e2' : '#e2e8f0'}" stroke="${enraged ? '#dc2626' : '#0f172a'}" stroke-width="2.2"/>
      <ellipse cx="18" cy="17" rx="2.4" ry="3.2" fill="#0f172a"/>
      <ellipse cx="27" cy="17" rx="2.4" ry="3.2" fill="#0f172a"/>
      <ellipse cx="22.5" cy="29" rx="${enraged ? 5.5 : 3}" ry="${enraged ? 7.5 : 3.5}" fill="#0f172a"/>
      ${enraged ? '<path d="M8 8l6 6M37 8l-6 6" stroke="#dc2626" stroke-width="2.5"/>' : ''}
    </svg>`;
  }

  if (kind === 'locust') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg locust-pulse" aria-hidden="true">
      <ellipse cx="22.5" cy="23" rx="7" ry="13" fill="#65a30d" stroke="#1a2e05" stroke-width="2"/>
      <path d="M16 17L6 10M29 17l10-7M16 24L5 25M29 24l11 1M17 31L8 38M28 31l9 7" stroke="#bef264" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="19.5" cy="14" r="2" fill="#ef4444"/>
      <circle cx="25.5" cy="14" r="2" fill="#ef4444"/>
    </svg>`;
  }

  if (kind === 'boiled-one') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg" aria-hidden="true">
      <path d="M10 38c1-14 4-28 12.5-28S34 24 35 38H10z" fill="#7f1d1d" stroke="#fca5a5" stroke-width="2"/>
      <circle cx="18" cy="21" r="3.4" fill="#fef2f2"/>
      <circle cx="27" cy="21" r="3.4" fill="#fef2f2"/>
      <circle cx="18" cy="21" r="1.4" fill="#000"/>
      <circle cx="27" cy="21" r="1.4" fill="#000"/>
      <path d="M17 30q5.5 3.5 11 0" fill="none" stroke="#fecaca" stroke-width="2"/>
    </svg>`;
  }

  if (kind === 'scp-049') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg" aria-hidden="true">
      <path d="M11 38l4-24c2-6 13-6 15 0l4 24H11z" fill="#1e1b4b" stroke="#818cf8" stroke-width="2"/>
      <path d="M16 18c0-5 13-5 13 0l8 5-10 3c-4 1-11-2-11-8z" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8"/>
      <circle cx="21" cy="18.5" r="2.2" fill="#0f172a"/>
    </svg>`;
  }

  if (kind === 'scp-966') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg ghost-flicker" aria-hidden="true">
      <circle cx="22.5" cy="15" r="7" fill="none" stroke="#c084fc" stroke-width="2" stroke-dasharray="3 2"/>
      <path d="M14 38c1-10 3-15 8.5-15s7.5 5 8.5 15" fill="none" stroke="#c084fc" stroke-width="2" stroke-dasharray="3 2"/>
      <circle cx="20" cy="14" r="1.6" fill="#e879f9"/>
      <circle cx="25" cy="14" r="1.6" fill="#e879f9"/>
    </svg>`;
  }

  if (kind === 'malo') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg" aria-hidden="true">
      <path d="M12 14l4-8 6 7 6-7 4 8c2 5 2 14-3 21H16c-5-7-5-16-4-21z" fill="#0f172a" stroke="#94a3b8" stroke-width="2"/>
      <path d="M16 17c1-3 12-3 13 0l-2 11c-2 2-7 2-9 0l-2-11z" fill="#f1f5f9"/>
      <circle cx="19.5" cy="20" r="2.1" fill="#0f172a"/>
      <circle cx="25.5" cy="20" r="2.1" fill="#0f172a"/>
      <circle cx="19.5" cy="20" r="0.8" fill="#f8fafc"/>
      <circle cx="25.5" cy="20" r="0.8" fill="#f8fafc"/>
    </svg>`;
  }

  if (kind === 'deer') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg" aria-hidden="true">
      <path d="M16 18l-6-10M13 13l-5 1M29 18l6-10M32 13l5 1" stroke="#5eead4" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="22.5" cy="11" r="4" fill="none" stroke="#2dd4bf" stroke-width="1.8"/>
      <path d="M15 20h15l-4 17h-7l-4-17z" fill="#134e4a" stroke="#5eead4" stroke-width="2"/>
      <circle cx="19.5" cy="25" r="1.6" fill="#99f6e4"/>
      <circle cx="25.5" cy="25" r="1.6" fill="#99f6e4"/>
    </svg>`;
  }

  if (kind === 'waldo') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg waldo-subtle" aria-hidden="true">
      <rect x="11" y="22" width="23" height="16" rx="4" fill="#ffffff" stroke="#e11d48" stroke-width="2"/>
      <rect x="11" y="25" width="23" height="3.5" fill="#e11d48"/>
      <rect x="11" y="32" width="23" height="3.5" fill="#e11d48"/>
      <circle cx="22.5" cy="15" r="6.5" fill="#fde68a" stroke="#0f172a" stroke-width="1.6"/>
      <path d="M15.5 12c2-6 12-6 14 0H15.5z" fill="#e11d48"/>
      <circle cx="19.8" cy="15.5" r="2.2" fill="none" stroke="#0f172a" stroke-width="1.4"/>
      <circle cx="25.2" cy="15.5" r="2.2" fill="none" stroke="#0f172a" stroke-width="1.4"/>
    </svg>`;
  }

  if (kind === 'crack') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg" aria-hidden="true">
      <path d="M8 10l9 12-5 6 11 10M35 8l-9 14 6 6-7 10" fill="none" stroke="#f59e0b" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="34" cy="12" r="9" fill="#dc2626" stroke="#fef08a" stroke-width="1.6"/>
      <text x="34" y="16" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff" font-family="system-ui, sans-serif">${anomaly.countdown || 1}</text>
    </svg>`;
  }

  if (kind === 'scp-4000') {
    return `<svg viewBox="0 0 45 45" class="anomaly-svg" aria-hidden="true">
      <circle cx="22.5" cy="22.5" r="14" fill="#064e3b" stroke="#34d399" stroke-width="2.2" stroke-dasharray="4 2"/>
      <text x="22.5" y="28" text-anchor="middle" font-size="16" font-weight="800" fill="#a7f3d0" font-family="system-ui, sans-serif">?</text>
    </svg>`;
  }

  return `<svg viewBox="0 0 45 45" class="anomaly-svg" aria-hidden="true">
    <rect x="6" y="16" width="33" height="13" rx="2" fill="#000000" stroke="#a855f7" stroke-width="2"/>
  </svg>`;
}

/**
 * Generates a crisp stylized SVG avatar badge for each of the 36 games
 */
export function getGameAvatarSVG(game) {
  const accent = game.accent || '#6366f1';
  const glyphs = {
    'tony-normal': '♟',
    'mirrorfish': '🪞',
    'torturefish': '⚔',
    'blunderfish': '💥',
    'geometricfish': '½',
    'stockfish-tony': '⇄',
    'panicfish': '⚡',
    'tiredfish': '💤',
    'tony-gains': '📈',
    'drawfish': '0.0',
    'betafish': '#2',
    'clockfish': '⏱',
    'zebrafish': '◧',
    'simpfish': '♛',
    'checkfish': '+',
    'scaredfish': '♙!',
    'dragons-tony': '🐉',
    'portal-chess': '🌀',
    'infinite-pawns': '∞',
    'midas-touch': '✨',
    'sniper-bishops': '🎯',
    'catapult-chess': '🏹',
    'trojan-horse': '🐴',
    'scp-096': '096',
    'locust': '🦗',
    'boiled-one': '👁',
    'scp-049': '049',
    'scp-966': '966',
    'containment-breach': '☢',
    'malo': '🐺',
    'deer': '🦌',
    'waldo': '🔍',
    'dark': '🌑',
    'crack': '🦴',
    'scp-4000': '🎭',
    'scp-2521': '██'
  };
  const label = glyphs[game.id] || '♚';
  const fontSize = label.length >= 3 ? 13 : label.length === 2 ? 16 : 20;

  return `<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true">
    <defs>
      <linearGradient id="av-${game.id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${accent}"/>
        <stop offset="100%" stop-color="#111827"/>
      </linearGradient>
    </defs>
    <rect width="48" height="48" rx="13" fill="url(#av-${game.id})"/>
    <rect x="1.5" y="1.5" width="45" height="45" rx="11.5" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
    <text x="24" y="30" text-anchor="middle" font-size="${fontSize}" font-weight="800" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif">${label}</text>
  </svg>`;
}
