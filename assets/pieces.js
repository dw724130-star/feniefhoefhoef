// Original 48-unit tournament set. Shared contours keep bases and stroke weights aligned.
const cache = new Map();
const shapes = {
  p: ['M13 36C13 31 15 29 19 26Q13 20 19 16A6 6 0 1 1 29 16Q35 20 29 26C33 29 35 31 35 36Z', 'M19 26Q24 25 29 26'],
  n: ['M11 36C12 31 20 29 22 21L15 24Q10 31 6 25L5 22 14 12 13 5 20 9C36 8 42 22 38 36Z',
    'M24 13Q35 16 34 32M9 23l1-1M15 16l3-1-2 2zM22 21l1-3'],
  b: ['M13 36Q19 33 17 29Q7 21 22 10A3.4 3.4 0 1 1 26 10Q41 21 31 29Q29 33 35 36Z',
    'M29 14l-6 8M17 29Q24 27 31 29M18 32h12'],
  r: ['M10 36L14 31V17L10 14V6H16V11H21V6H27V11H32V6H38V14L34 17V31L38 36Z',
    'M14 17H34M14 31H34M15 20H33'],
  q: ['M12 36Q15 31 11 23L6 14 16 22 15 10 21 21 24 7 27 21 33 10 32 22 42 14 37 23Q33 31 36 36Z',
    'M12 26Q24 22 36 26M13 30Q24 27 35 30M14 33Q24 31 34 33',
    [[6,12,2.3],[15,8,2.3],[24,5.5,2.4],[33,8,2.3],[42,12,2.3]]],
  k: ['M12 36C15 29 4 25 7 18Q10 11 19 16Q19 11 24 10Q29 11 29 16Q38 11 41 18C44 25 33 29 36 36Z',
    'M19 16Q23 19 24 26Q25 19 29 16M13 30Q24 25 35 30M13 33Q24 29 35 33', [], 'M24 3v8M20 6h8'],
  d: ['M11 36Q19 31 21 23L12 26 5 22 13 14 12 6 19 10 27 5 26 13Q37 8 43 10L36 18 42 17 36 25 41 24 36 36Z',
    'M25 15Q32 22 28 33M30 19l6-4M32 24l4-3M32 29l4-2M15 16l3-1-2 2zM10 21l1-1'],
  t: ['M10 34L14 26 9 28 5 22 14 12 13 5 21 10 29 10 34 15 39 34Z',
    'M15 16l3-1-2 2zM14 26l9-5M24 13l8 18M24 24v6M17 31h17M9 23l1-1']
};

export function getPieceSVG(type, color) {
  const key = color + type;
  if (cache.has(key)) return cache.get(key);
  if (!shapes[type]) return '';
  const [body, detail, beads = [], cross] = shapes[type];
  const width = type === 'p' ? 11 : type === 'b' ? 14 : 16;
  const base = type === 't'
    ? '<path d="M8 34h32v4H8z"/><circle cx="15" cy="40" r="3"/><circle cx="33" cy="40" r="3"/>'
    : `<path d="M${24-width} 42v-2q0-2 3-4h${width*2-6}q3 2 3 4v2z"/>`;
  const svg = `<svg viewBox="0 0 48 48" class="piece-svg piece-${color}" aria-hidden="true">
    <g fill="var(--piece-fill)" stroke="var(--piece-outline)" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
      ${cross ? `<path d="${cross}" stroke-width="2.7"/>` : ''}
      <path d="${body}"/>
      ${beads.map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}
      ${base}
      <path d="${detail} M${26-width} 36h${width*2-4}" fill="none" stroke="var(--piece-detail)" stroke-width="1.55"/>
    </g>
  </svg>`;
  cache.set(key, svg);
  return svg;
}

export function getGoldBlockerSVG(origType = 'p') {
  return getPieceSVG(origType, 'gold');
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
      <rect x="11" y="22" width="23" height="16" fill="#ffffff" stroke="#e11d48" stroke-width="2"/>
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
    <rect x="6" y="16" width="33" height="13" fill="#000000" stroke="#a855f7" stroke-width="2"/>
  </svg>`;
}

