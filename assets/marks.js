// All icons use a shared 24-unit grid. Keep presentation independent of game rules.
const paths = {
  sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6 M22 9l-6 6',
  board: 'M3 3h18v18H3z M3 12h18 M12 3v18 M5 5h5v5H5z M14 14h5v5h-5z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  back: 'M21 12H4m7-7-7 7 7 7',
  undo: 'M9 4L3 10l6 6 M3 10h11q7 0 7 9',
  flag: 'M5 22V4c5-5 10 5 15 0v10c-5 5-10-5-15 0',
  new: 'M12 4v16M4 12h16',
  tick: 'M4 12l5 5L20 6',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
  'tony-normal': 'M4 4h3v4h3V4h4v4h3V4h3v7l-3 2v5H7v-5l-3-2z M5 21h14 M7 13h10',
  mirrorfish: 'M12 2v20M8 5 2 12l6 7z M16 5l6 7-6 7z',
  torturefish: 'M4 3l4 1 11 12-3 3L4 7z M14 20l6-6m-3 3 5 5 M15 8l3-4 3-1-1 4-3 3 M9 14l-4 5-2-2 4-5 M3 14l7 7 M6 18l-4 4',
  blunderfish: 'M11 2l3 6 7-3-3 7 4 5-7-1-4 6-2-7-7-1 6-5z M12 9v3m0 2v.1',
  geometricfish: 'M12 2 22 20H2z M7 11h10l-5 9z M10 15h4l-2-4z',
  'stockfish-tony': 'M3 8h17l-5-5 M21 16H4l5 5',
  panicfish: 'M14 2 4 14h7l-1 8L20 9h-7z',
  tiredfish: 'M3 12h18v9H3z M6 15v3 M9 9l4-6h-4 M15 5h5l-5 4h5',
  'tony-gains': 'M3 20v-5m5 5v-8m5 8v-5m6 5V9 M3 10l5-5 5 4 7-7m-5 0h5v5',
  drawfish: 'M3 7h18v3H3z M3 14h18v3H3z',
  betafish: 'M8 10V5L5 2m11 8V5l3-3 M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0 M9 12q2-4 5-1t-5 6h6',
  clockfish: 'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0 M12 6V2m-3 0h6m-3 12 4-4 M18 8l2-2',
  zebrafish: 'M3 3h18v18H3z M3 10l7-7M3 17 17 3M6 21 21 6m-8 15 8-8',
  simpfish: 'M3 6l5 5 4-8 4 8 5-5-3 11H6z M6 21h12',
  checkfish: 'M12 2v8M8 6h8M5 20h14 M6 17Q-2 5 12 12Q26 5 18 17z',
  scaredfish: 'M8 10a4 4 0 1 1 5 0l2 6 3 4H3l3-4z M20 3v7m0 4v.2',
  'dragons-tony': 'M3 16l7-8-1-5 6 4 6-3-3 6 4 4-5 1 2 5-9 1 4-5-3-2-5 5z M10 11h1',
  'portal-chess': 'M10 12a4 9 0 1 1-8 0 4 9 0 1 1 8 0M22 12a4 9 0 1 1-8 0 4 9 0 1 1 8 0 M6 12h12m-3-3 3 3-3 3',
  'infinite-pawns': 'M12 12C-1-7-1 31 12 12S25 31 12 12z',
  'midas-touch': 'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2z M4 3v4M2 5h4M20 17v4m-2-2h4',
  'sniper-bishops': 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0 M12 1v6m0 10v6M1 12h6m10 0h6 M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  'catapult-chess': 'M3 16Q9-5 21 8m-5 1 5-1-1-5 M3 21h12l-6-8z M5 18l15-4',
  'trojan-horse': 'M4 15l-2-5 6-7v4h6l5 4v5H6z M9 10v5m5-5v5 M9 20a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M20 20a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  'scp-096': 'M4 8Q5 1 12 2Q23 2 19 15Q12 29 5 15z M8 8v2m8-2v2 M10 16q2-7 4 0z',
  locust: 'M8 8Q12 1 16 8v9q-4 8-8 0z M8 9 3 5M8 13H2m6 4-5 4M16 9l5-4m-5 8h6m-6 4 5 4M12 9v11',
  'boiled-one': 'M2 12Q12-2 22 12Q12 26 2 12z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 10v4',
  'scp-049': 'M8 3h8v5h5v8h-5v5H8v-5H3V8h5z M10 12h4',
  'scp-966': 'M14 2a10 10 0 1 0 8 14Q9 18 14 2z M19 4v6m-3-3h6',
  'containment-breach': 'M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M12 6v6m0 4v.2',
  malo: 'M3 3l6 5h6l6-5-2 13-7 6-7-6z M7 12l3 2m4 0 3-2 M10 18h4',
  deer: 'M8 12l-5-5V2m5 8V4m8 8 5-5V2m-5 8V4 M7 12h10l-3 9h-4z M2 8l4 2m12 0 4-2',
  waldo: 'M16 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M14 15l7 7M4 8h10M4 12h10',
  dark: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 3v18 M12 6h6m-6 4h8m-8 4h8m-8 4h6',
  crack: 'M7 2l4 6-5 5 5 9 M16 2l-1 6 4 5-6 3 2 6',
  'scp-4000': 'M6 3h15v14H6z M3 7v14h14 M10 8h1m5 0h1m-7 4q3 4 7 0',
  'scp-2521': 'M2 4h20v3H2z M2 11h14v3H2z M2 18h19v3H2z'
};

export function icon(name) {
  return `<svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

export function getGameAvatarSVG(game) {
  return `<span class="sigil">${icon(game.id)}</span>`;
}
