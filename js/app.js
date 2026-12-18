/**
 * CheckmatePad — Main iPad-First SPA & Interactive Touch Board Controller
 */

import {
  FILES,
  RANKS,
  cloneState,
  applyMove,
  generateLegalMoves,
  isInCheck,
  findKing,
  getGameStatus,
  getSniperBishopTargets,
  moveToSAN,
  sqToAlg,
  isLightSquare,
  isSquareBlocked
} from './chess-core.js';

import { createClock } from './clock.js';
import { estimatedElo } from './difficulty.js';
import { engineClient } from './engine-client.js';
import { CATEGORIES, getGameById, getGamesByCategory } from './games-catalog.js';
import {
  createVariantSession,
  getVisibleSquares,
  getMidasTargets,
  applyMidasTouch,
  applySniperShot,
  computeCatapultTarget,
  applyCatapultLaunch,
  deployTrojanPawns,
  applyInfinitePawnSpawn,
  onAfterWhiteMove,
  onAfterBlackMove
} from './variant-engine.js';
import {
  getPieceSVG,
  getGoldBlockerSVG,
  getAnomalySVG
} from '../assets/pieces.js';
import { icon, getGameAvatarSVG } from '../assets/marks.js';
import { sound } from './sound.js';

// ==================== PERSISTENT PREFS ====================
const THEMES = ['classic', 'royal', 'emerald'];
const THEME_NAMES = { classic: 'Wood', royal: 'Royal Purple', emerald: 'Emerald' };

function loadBeaten() {
  try {
    const beaten = JSON.parse(localStorage.getItem('checkmatepad_beaten') || '{}');
    if (beaten['stockfish-tony']) beaten.switchfish = true;
    return beaten;
  }
  catch { return {}; }
}

function saveBeaten(map) {
  localStorage.setItem('checkmatepad_beaten', JSON.stringify(map));
}

// ==================== APP STATE ====================
const app = {
  themeIdx: Math.max(0, THEMES.indexOf(localStorage.getItem('checkmatepad_theme') || 'classic')),
  activeCat: 'all',
  searchQuery: '',
  beaten: loadBeaten(),

  // Active game session
  game: null,
  state: null,
  ctx: null,
  sessionToken: 0,
  busy: false,
  gameOver: false,
  selectedSq: null,
  legalForSelected: [],
  lastMove: null,
  movesLog: [], // array of { w: string, b?: string }
  undoStack: [],
  clockInterval: null,

  // Double-tap tracker
  lastTapSq: null,
  lastTapTime: 0,

  // Pointer drag / slingshot state
  drag: null // { kind: 'piece'|'catapult', fromSq, startX, startY, active, targetSq }
};

// ==================== DOM REFS ====================
const el = {
  homeView: document.getElementById('home-view'),
  playView: document.getElementById('play-view'),
  btnHomeNav: document.getElementById('btn-home-nav'),
  btnSound: document.getElementById('btn-sound'),
  btnTheme: document.getElementById('btn-theme'),
  topbarBadge: document.getElementById('topbar-badge'),
  searchInput: document.getElementById('search-input'),
  categoryTabs: document.getElementById('category-tabs'),
  catalogContainer: document.getElementById('catalog-container'),

  // Play view
  opponentAvatar: document.getElementById('opponent-avatar'),
  opponentName: document.getElementById('opponent-name'),
  opponentElo: document.getElementById('opponent-elo'),
  opponentThinking: document.getElementById('opponent-thinking'),
  capturedByBlack: document.getElementById('captured-by-black'),
  capturedByWhite: document.getElementById('captured-by-white'),
  turnPill: document.getElementById('turn-pill'),
  modeTip: document.getElementById('mode-tip'),

  boardFrame: document.getElementById('board-frame'),
  boardGrid: document.getElementById('board-grid'),
  boardFxLayer: document.getElementById('board-fx-layer'),
  dragGhost: document.getElementById('drag-ghost'),
  boardModal: document.getElementById('board-modal'),
  boardModalCard: document.getElementById('board-modal-card'),

  modeCategoryBadge: document.getElementById('mode-category-badge'),
  winBadge: document.getElementById('win-badge'),
  modeTitle: document.getElementById('mode-title'),
  modeDesc: document.getElementById('mode-desc'),
  telemetryBox: document.getElementById('telemetry-box'),
  actionDock: document.getElementById('action-dock'),
  dockLabel: document.getElementById('dock-label'),
  dockButtons: document.getElementById('dock-buttons'),
  eventBanner: document.getElementById('event-banner'),
  moveCount: document.getElementById('move-count'),
  moveList: document.getElementById('move-list'),

  btnNewGame: document.getElementById('btn-new-game'),
  btnUndo: document.getElementById('btn-undo'),
  btnResign: document.getElementById('btn-resign')
};

// ==================== INITIALIZATION ====================
const clock = createClock({
  w: document.getElementById('clock-w'),
  b: document.getElementById('clock-b')
}, loser => finishGame({
  winner: loser === 'w' ? 'b' : 'w',
  reason: loser === 'w' ? 'Your time ran out.' : 'Tony ran out of time.'
}));

function cancelTurn() {
  app.sessionToken++;
  engineClient.cancel();
  app.drag = null;
  el.dragGhost.hidden = true;
  clock.stop();
  stopClockFishTimer();
}

function init() {
  for (const node of document.querySelectorAll('[data-icon]')) node.innerHTML = icon(node.dataset.icon);
  document.querySelector('.pawn').innerHTML = getPieceSVG('p', 'w');
  applyTheme();
  updateSoundButton();
  const levels = document.querySelectorAll('[name=level]');
  const savedLevel = localStorage.getItem('checkmatepad_level');
  for (const option of levels) {
    const estimate = document.createElement('small');
    estimate.textContent = `≈${estimatedElo(option.value)} Elo`;
    option.parentElement.append(estimate);
    if (option.value === savedLevel) option.checked = true;
    option.addEventListener('change', () => localStorage.setItem('checkmatepad_level', option.value));
  }
  buildBoardSquares();
  bindGlobalEvents();
  handleRoute();
}

function applyTheme() {
  const theme = THEMES[app.themeIdx];
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('checkmatepad_theme', theme);
  el.btnTheme.title = `Board theme: ${THEME_NAMES[theme]}`;
  el.btnTheme.setAttribute('aria-label', el.btnTheme.title + '. Change theme');
}

function updateSoundButton() {
  el.btnSound.innerHTML = icon(sound.enabled ? 'sound' : 'mute');
  el.btnSound.setAttribute('aria-label', sound.enabled ? 'Sound On' : 'Sound Off');
}

function buildBoardSquares() {
  el.boardGrid.innerHTML = '';
  for (let sq = 0; sq < 64; sq++) {
    const r = sq >> 3;
    const c = sq & 7;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sq ${isLightSquare(sq) ? 'light' : 'dark'}`;
    btn.dataset.sq = String(sq);
    btn.setAttribute('aria-label', sqToAlg(sq));
    el.boardGrid.appendChild(btn);
  }
}

function bindGlobalEvents() {
  window.addEventListener('hashchange', handleRoute);

  el.btnHomeNav.addEventListener('click', () => {
    window.location.hash = '#/';
  });

  el.btnSound.addEventListener('click', () => {
    sound.toggle();
    updateSoundButton();
  });

  el.btnTheme.addEventListener('click', () => {
    app.themeIdx = (app.themeIdx + 1) % THEMES.length;
    applyTheme();
  });

  el.searchInput.addEventListener('input', (e) => {
    app.searchQuery = e.target.value.trim().toLowerCase();
    renderCatalog();
  });

  el.categoryTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.cat-tab');
    if (!tab) return;
    app.activeCat = tab.dataset.cat;
    for (const btn of el.categoryTabs.querySelectorAll('.cat-tab')) {
      const active = btn.dataset.cat === app.activeCat;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    renderCatalog();
  });

  el.btnNewGame.addEventListener('click', () => {
    if (!app.game) return;
    startGame(app.game, {
      dragonCount: app.ctx?.dragonCount || 1,
      infiniteMode: app.ctx?.infiniteMode || 'and'
    });
  });

  el.btnUndo.addEventListener('click', undoMove);
  el.btnResign.addEventListener('click', showResignModal);

  // Board Pointer Events (Unified iPad Touch + Apple Pencil + Mouse!)
  el.boardGrid.addEventListener('pointerdown', onBoardPointerDown);
  el.boardGrid.addEventListener('contextmenu', e => {
    if (app.game?.id === 'portal-chess') e.preventDefault();
  });
  el.boardGrid.addEventListener('click', e => {
    const button = e.target.closest('.sq');
    if (e.detail || !button || !el.boardModal.hidden) return;
    const rect = button.getBoundingClientRect();
    onBoardPointerDown({
      clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
      preventDefault() {}
    });
    onBoardPointerCancel();
  });
  window.addEventListener('pointermove', onBoardPointerMove);
  window.addEventListener('pointerup', onBoardPointerUp);
  window.addEventListener('pointercancel', onBoardPointerCancel);
}

// ==================== ROUTING ====================
function handleRoute() {
  const hash = window.location.hash || '#/';
  const match = hash.match(/^#\/play\/([a-z0-9-]+)$/i);
  if (match) {
    const game = getGameById(match[1].toLowerCase());
    if (game) {
      openPlayView(game);
      return;
    }
  }
  openHomeView();
}

function openHomeView() {
  cancelTurn();
  app.game = null;
  document.body.classList.remove('horror-mode');
  el.homeView.hidden = false;
  el.playView.hidden = true;
  el.btnHomeNav.hidden = true;
  el.topbarBadge.hidden = false;
  renderCatalog();
}

function openPlayView(game) {
  el.homeView.hidden = true;
  el.playView.hidden = false;
  window.scrollTo(0, 0);
  el.playView.style.setProperty('--variant', game.accent);
  el.btnHomeNav.hidden = false;
  el.topbarBadge.hidden = true;
  document.body.classList.toggle('horror-mode', game.category === 'horror');
  startGame(game);
}

// ==================== HOME CATALOG RENDERING ====================
function renderCatalog() {
  const q = app.searchQuery;
  const visibleCats = app.activeCat === 'all'
    ? CATEGORIES
    : CATEGORIES.filter(c => c.id === app.activeCat);

  let html = '';
  let totalShown = 0;

  for (const cat of visibleCats) {
    const list = getGamesByCategory(cat.id).filter(g => {
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.cardTitle.toLowerCase().includes(q) ||
        g.shortDesc.toLowerCase().includes(q) ||
        g.badge.toLowerCase().includes(q) ||
        cat.label.toLowerCase().includes(q)
      );
    });

    if (list.length === 0) continue;
    totalShown += list.length;

    for (const game of list) {
      const won = app.beaten[game.id];
      html += `<a class="game-card" href="#/play/${game.id}" style="--variant:${game.accent}">
        ${getGameAvatarSVG(game)}
        <div class="card-copy">
          <div class="card-meta">${cat.label}${won ? '<span class="beaten">Won</span>' : ''}</div>
          <h3 class="game-card-title" title="${escapeHtml(game.cardTitle)}">${escapeHtml(game.name)}</h3>
          <p>${escapeHtml(game.shortDesc)}</p>
          <span class="mini-badge">${escapeHtml(game.badge)}</span>
        </div>
        ${icon('arrow')}
      </a>`;
    }
  }

  document.getElementById('result-count').textContent = totalShown;
  if (totalShown === 0) {
    html = `<div class="empty-results">
      <h3>No matching games found</h3>
      <p>Try clearing your search or selecting "All".</p>
    </div>`;
  }

  el.catalogContainer.innerHTML = html;
}

// ==================== GAME SESSION LIFECYCLE ====================
function startGame(game, options = {}) {
  cancelTurn();
  app.game = game;
  const session = createVariantSession(game, options);
  app.state = session.state;
  app.ctx = session.ctx;
  const classic = game.id === 'tony-normal';
  app.level = document.querySelector('[name=level]:checked').value;
  const ms = classic ? Number(document.querySelector('[name=minutes]:checked').value) * 60000 : 0;
  clock.reset(ms ? { w: ms, b: ms } : null);
  app.busy = false;
  app.gameOver = false;
  app.selectedSq = null;
  app.legalForSelected = [];
  app.lastMove = null;
  app.movesLog = [];
  app.undoStack = [];
  app.drag = null;

  hideModal();
  clearFxLayer();

  // Populate static mode metadata
  const cat = CATEGORIES.find(c => c.id === game.category);
  el.modeCategoryBadge.textContent = cat?.label || game.category;
  el.modeTitle.textContent = classic ? 'Tony · ' + app.level : game.name;
  el.modeDesc.textContent = classic
    ? 'You play White · ' + (ms ? ms / 60000 + ' minutes per side' : 'Untimed')
    : game.rules;
  el.modeTip.textContent = game.tip;
  el.opponentAvatar.innerHTML = getGameAvatarSVG(game);
  el.winBadge.hidden = !app.beaten[game.id];
  showEventBanner('');

  if (game.id === 'clockfish') {
    startClockFishTimer();
  }

  renderAll();
}

function startClockFishTimer() {
  stopClockFishTimer();
  app.clockInterval = setInterval(() => {
    if (!app.game || app.game.id !== 'clockfish' || app.gameOver || app.busy || app.state?.turn !== 'w') return;
    const elapsed = Math.min(5, (Date.now() - app.ctx.turnStartTime) / 1000);
    const liveElo = Math.round(200 + (elapsed / 5) * 3400);
    const label = `ClockFish strength: ${liveElo} points · ${elapsed.toFixed(1)}s`;
    if (el.telemetryBox.textContent !== label) el.telemetryBox.textContent = label;
  }, 90);
}

function stopClockFishTimer() {
  if (app.clockInterval) {
    clearInterval(app.clockInterval);
    app.clockInterval = null;
  }
}

function pushUndoSnapshot() {
  app.undoStack.push({
    times: clock.snapshot(),
    state: cloneState(app.state),
    ctx: JSON.parse(JSON.stringify(app.ctx)),
    lastMove: app.lastMove ? { ...app.lastMove } : null,
    movesLog: app.movesLog.map(m => ({ ...m }))
  });
  if (app.undoStack.length > 40) app.undoStack.shift();
}

function undoMove() {
  if (!app.game || app.undoStack.length === 0) return;
  cancelTurn();
  app.busy = false;
  app.gameOver = false;
  hideModal();
  clearFxLayer();
  const snap = app.undoStack.pop();
  app.state = snap.state;
  clock.reset(snap.times);
  if (app.game.id === 'clockfish') startClockFishTimer();
  app.ctx = snap.ctx;
  app.ctx.turnStartTime = Date.now();
  app.lastMove = snap.lastMove;
  app.animatedMove = snap.lastMove;
  app.movesLog = snap.movesLog;
  app.selectedSq = null;
  app.legalForSelected = [];
  showEventBanner('Rewound to your previous turn.');
  renderAll();
}

// ==================== BOARD POINTER / IPAD TOUCH ENGINE ====================
function getSquareFromPoint(clientX, clientY) {
  const rect = el.boardGrid.getBoundingClientRect();
  if (clientX < rect.left || clientX >= rect.right || clientY < rect.top || clientY >= rect.bottom) {
    return -1;
  }
  const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
  const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
  if (row < 0 || row > 7 || col < 0 || col > 7) return -1;
  return (row << 3) | col;
}

function onBoardPointerDown(e) {
  if (!app.game || app.gameOver || app.busy || app.state.turn !== 'w') return;
  sound.unlock();
  const sq = getSquareFromPoint(e.clientX, e.clientY);
  if (sq < 0) return;

  if (app.game.id === 'portal-chess' && e.pointerType === 'mouse') {
    // Left-click still moves a selected piece or uses the chosen dock tool.
    const placeBlue = e.button === 0 && app.ctx.activeTool === 'move' &&
      app.selectedSq === null && !app.state.board[sq];
    if (e.button === 2 || placeBlue) {
      e.preventDefault();
      handleToolTap(sq, placeBlue ? 'portal-blue' : 'portal-orange');
      return;
    }
    if (e.button !== 0) return;
  }

  // 1. Catapult Slingshot Mode
  if (app.game.id === 'catapult-chess' && app.ctx.activeTool === 'catapult') {
    const p = app.state.board[sq];
    if (p && p.color === 'w' && p.type === 'p') {
      e.preventDefault();
      app.drag = {
        kind: 'catapult',
        fromSq: sq,
        startX: e.clientX,
        startY: e.clientY,
        active: true,
        targetSq: null
      };
      renderCatapultPreview(sq, sq, e.clientX, e.clientY);
    }
    return;
  }

  // 2. Special Single-Tap Tool Modes (Portals, Midas, Sniper, Spawn Pawn, Spot Waldo)
  if (app.ctx.activeTool !== 'move') {
    e.preventDefault();
    handleToolTap(sq);
    return;
  }

  // 3. Double-tap shortcut for Midas Touch / Sniper Bishops even while in Move mode!
  const now = Date.now();
  const isDoubleTap = app.lastTapSq === sq && (now - app.lastTapTime) < 380;
  app.lastTapSq = sq;
  app.lastTapTime = now;

  if (isDoubleTap && app.game.id === 'midas-touch') {
    if (tryMidasAt(sq)) return;
  }
  if (isDoubleTap && app.game.id === 'sniper-bishops') {
    if (trySniperAt(sq)) return;
  }

  // 4. Standard Move Mode: Prepare drag if touching a White piece
  const p = app.state.board[sq];
  if (p && p.color === 'w' && !app.state.effects[sq]?.paralyzed) {
    // Check if tapping a square that is ALREADY a legal destination (shouldn't happen for own piece)
    app.drag = {
      kind: 'piece',
      fromSq: sq,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      piece: p
    };
  }

  handleSquareTap(sq);
}

function onBoardPointerMove(e) {
  if (!app.drag) return;

  if (app.drag.kind === 'catapult') {
    e.preventDefault();
    const rect = el.boardGrid.getBoundingClientRect();
    const sqSize = rect.width / 8;
    const fromR = app.drag.fromSq >> 3;
    const fromC = app.drag.fromSq & 7;
    const originX = rect.left + (fromC + 0.5) * sqSize;
    const originY = rect.top + (fromR + 0.5) * sqSize;
    const pullDx = (e.clientX - originX) / sqSize;
    const pullDy = (e.clientY - originY) / sqSize;

    const targetSq = computeCatapultTarget(app.state, app.drag.fromSq, pullDx, pullDy);
    const changed = app.drag.targetSq !== targetSq;
    app.drag.targetSq = targetSq;
    renderCatapultPreview(app.drag.fromSq, targetSq, e.clientX, e.clientY);
    if (changed) renderBoard();
    return;
  }

  if (app.drag.kind === 'piece') {
    const dist = Math.hypot(e.clientX - app.drag.startX, e.clientY - app.drag.startY);
    if (!app.drag.active && dist > 10) {
      app.drag.active = true;
      if (app.selectedSq !== app.drag.fromSq) selectSquare(app.drag.fromSq);
      el.dragGhost.style.width = el.dragGhost.style.height = el.boardGrid.clientWidth / 8 + 'px';
      el.dragGhost.innerHTML = getPieceSVG(app.drag.piece.type, app.drag.piece.color);
      el.dragGhost.hidden = false;
      renderBoard();
    }
    if (app.drag.active) {
      e.preventDefault();
      el.dragGhost.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0) translate(-50%,-62%) scale(1.1)`;
    }
  }
}

function onBoardPointerUp(e) {
  if (!app.drag) return;
  const drag = app.drag;
  app.drag = null;

  if (drag.kind === 'catapult') {
    clearFxLayer();
    if (drag.targetSq !== null) {
      executeCatapult(drag.fromSq, drag.targetSq);
    } else {
      renderBoard();
    }
    return;
  }

  if (drag.kind === 'piece' && drag.active) {
    el.dragGhost.hidden = true;
    const dropSq = getSquareFromPoint(e.clientX, e.clientY);
    if (dropSq >= 0 && dropSq !== drag.fromSq) {
      const matched = findMatchingMove(dropSq);
      if (matched) {
        commitWhiteMove(matched, true);
        return;
      }
    }
    renderBoard();
  }
}

function onBoardPointerCancel() {
  if (!app.drag) return;
  app.drag = null;
  el.dragGhost.hidden = true;
  clearFxLayer();
  renderBoard();
}

function selectSquare(sq) {
  const p = app.state.board[sq];
  if (!p || p.color !== 'w') {
    app.selectedSq = null;
    app.legalForSelected = [];
    return;
  }
  app.selectedSq = sq;
  app.legalForSelected = generateLegalMoves(app.state, 'w', sq);
}

function findMatchingMove(targetSq) {
  // Match either final destination square OR portal entry square!
  const matches = app.legalForSelected.filter(m => m.to === targetSq || m.viaPortal === targetSq);
  if (matches.length === 0) return null;
  return matches;
}

function handleSquareTap(sq) {
  // If we already selected a piece, check if tapping a legal target
  if (app.selectedSq !== null) {
    const matches = findMatchingMove(sq);
    if (matches) {
      commitWhiteMove(matches);
      return;
    }
  }

  // Otherwise select piece on `sq` if it's White's
  const p = app.state.board[sq];
  if (p && p.color === 'w') {
    if (app.state.effects[sq]?.paralyzed > 0) {
      showEventBanner(`That piece is PARALYZED for ${app.state.effects[sq].paralyzed} more turn(s)!`);
      sound.horror();
      return;
    }
    if (app.selectedSq === sq) {
      app.selectedSq = null;
      app.legalForSelected = [];
    } else {
      selectSquare(sq);
    }
  } else {
    app.selectedSq = null;
    app.legalForSelected = [];
  }
  renderBoard();
  if (app.game.id === 'trojan-horse') renderActionDock();
}

// ==================== SPECIAL IPAD TOOL ACTIONS ====================
function handleToolTap(sq, tool = app.ctx.activeTool) {
  if (tool === 'portal-blue' || tool === 'portal-orange') {
    if (app.state.board[sq] || isSquareBlocked(app.state, sq)) {
      showEventBanner('Portals can only be placed on empty squares!');
      return;
    }
    if (tool === 'portal-blue') {
      if (app.state.portals.orange === sq) app.state.portals.orange = null;
      app.state.portals.blue = sq;
      showEventBanner(`Placed Blue Portal on ${sqToAlg(sq)}.`);
    } else {
      if (app.state.portals.blue === sq) app.state.portals.blue = null;
      app.state.portals.orange = sq;
      showEventBanner(`Placed Orange Portal on ${sqToAlg(sq)}.`);
    }
    sound.portal();
    if (app.state.portals.blue !== null && app.state.portals.orange !== null) {
      app.ctx.activeTool = 'move';
      app.ctx.telemetry = `Portals linked: ${sqToAlg(app.state.portals.blue)} ⇄ ${sqToAlg(app.state.portals.orange)}`;
    } else {
      app.ctx.telemetry = tool === 'portal-blue' ? 'Place the orange portal' : 'Place the blue portal';
    }
    if (app.selectedSq !== null) selectSquare(app.selectedSq);
    renderAll();
    return;
  }

  if (tool === 'midas') {
    if (!tryMidasAt(sq)) {
      showEventBanner('Tap a highlighted Black piece currently attacked by White!');
    }
    return;
  }

  if (tool === 'sniper') {
    if (!trySniperAt(sq)) {
      showEventBanner('Tap a highlighted Black piece diagonally attacked by your Bishop!');
    }
    return;
  }

  if (tool === 'spawn-pawn') {
    const endsTurn = app.ctx.infiniteMode === 'or' || app.ctx.mustPlacePawn;
    const res = applyInfinitePawnSpawn(app.state, sq, endsTurn);
    if (!res) {
      showEventBanner('Tap an empty square on ranks 2–6 (and ensure your King is safe)!');
      return;
    }
    if (!app.ctx.mustPlacePawn) {
      pushUndoSnapshot();
      app.movesLog.push({ w: res.san });
    } else {
      const last = app.movesLog[app.movesLog.length - 1];
      if (last) last.w += ` ${res.san}`;
    }
    app.state = res.state;
    app.ctx.mustPlacePawn = false;
    app.ctx.activeTool = 'move';
    sound.move();
    showEventBanner(res.event);
    renderAll();
    if (endsTurn) {
      triggerBotTurn();
    }
    return;
  }

  if (tool === 'spot-waldo') {
    const waldo = app.state.anomalies.find(a => a.kind === 'waldo');
    if (waldo && waldo.sq === sq) {
      app.state.anomalies = app.state.anomalies.filter(a => a.kind !== 'waldo');
      app.ctx.activeTool = 'move';
      sound.midas();
      showEventBanner(`Spotted Waldo on ${sqToAlg(sq)}! Banished from the board!`);
      renderAll();
    } else {
      showEventBanner(`Not Waldo on ${sqToAlg(sq)} — look closely for his red-and-white stripes!`);
      app.ctx.activeTool = 'move';
      renderAll();
    }
  }
}

function tryMidasAt(sq) {
  const res = applyMidasTouch(app.state, sq);
  if (!res) return false;
  pushUndoSnapshot();
  app.state = res.state;
  app.ctx.activeTool = 'move';
  app.selectedSq = null;
  app.legalForSelected = [];
  sound.midas();
  showEventBanner(res.event);
  renderAll();
  return true;
}

function trySniperAt(sq) {
  const res = applySniperShot(app.state, sq);
  if (!res) return false;
  pushUndoSnapshot();
  app.state = res.state;
  app.ctx.activeTool = 'move';
  app.selectedSq = null;
  app.legalForSelected = [];
  app.movesLog.push({ w: res.san });
  sound.sniper();
  flashSniperBeam(res.bishopSq, res.targetSq);
  showEventBanner(res.event);
  renderAll();
  triggerBotTurn();
  return true;
}

function executeCatapult(fromSq, targetSq) {
  const res = applyCatapultLaunch(app.state, fromSq, targetSq);
  if (!res) {
    showEventBanner('Cannot launch there (King would be in check or square blocked).');
    renderBoard();
    return;
  }
  pushUndoSnapshot();
  app.state = res.state;
  app.lastMove = { from: fromSq, to: targetSq };
  app.ctx.activeTool = 'move';
  app.movesLog.push({ w: res.san });
  sound.catapult();
  showEventBanner(res.event);
  renderAll();
  triggerBotTurn();
}

function unleashSelectedTrojan() {
  if (app.selectedSq === null) return;
  const p = app.state.board[app.selectedSq];
  if (!p || p.type !== 't' || p.color !== 'w') return;
  pushUndoSnapshot();
  const res = deployTrojanPawns(app.state, app.selectedSq, true);
  if (res.spawned.length === 0) {
    showEventBanner('No empty adjacent squares for Trojan pawns to emerge!');
    app.undoStack.pop();
    return;
  }
  res.state.turn = 'b';
  if (isInCheck(res.state, 'w')) {
    showEventBanner('Cannot unleash Trojan while leaving your King in check!');
    app.undoStack.pop();
    return;
  }
  app.state = res.state;
  app.movesLog.push({ w: `T@${sqToAlg(app.selectedSq)}+${res.spawned.length}P` });
  app.selectedSq = null;
  app.legalForSelected = [];
  sound.catapult();
  showEventBanner(`Unleashed Trojan Horse! ${res.spawned.length} White pawns burst onto the board!`);
  renderAll();
  triggerBotTurn();
}

// ==================== MOVE COMMIT & AI TURN PIPELINE ====================
function commitWhiteMove(matches, dropped = false) {
  // Check if promotion choice is needed
  if (matches.length > 1 && matches[0].promotion) {
    showPromotionModal(matches);
    return;
  }
  executeWhiteMove(matches[0], dropped);
}

async function executeWhiteMove(move, dropped = false) {
  const token = app.sessionToken;
  if (!clock.tick()) return;
  const preState = app.state;
  pushUndoSnapshot();

  const san = moveToSAN(preState, move);
  app.state = applyMove(app.state, move);
  clock.start('b');
  app.lastMove = { from: move.from, to: move.to, dropped };
  app.selectedSq = null;
  app.legalForSelected = [];
  app.movesLog.push({ w: app.game.id === 'scp-2521' && san.includes('+') ? '████+' : san });

  // Play crisp audio
  if (move.viaPortal !== undefined && move.viaPortal !== null) sound.portal();
  else if (isInCheck(app.state, 'b')) sound.check();
  else if (move.captured) sound.capture();
  else sound.move();

  // Check Infinite Pawns 'and' mode: player places 1 pawn before Black moves!
  if (app.game.id === 'infinite-pawns' && app.ctx.infiniteMode === 'and') {
    const statusMid = getGameStatus(app.state);
    if (!statusMid.over) {
      app.state.turn = 'w'; // keep turn briefly so player can place pawn
      app.ctx.mustPlacePawn = true;
      app.ctx.activeTool = 'spawn-pawn';
      showEventBanner('Now tap any highlighted square (ranks 2–6) to summon your bonus pawn!');
      renderAll();
      return;
    }
  }

  // Evaluate player move rank if MirrorFish or Tony Gains
  let evalInfo = null;
  if (app.game.id === 'mirrorfish' || app.game.id === 'tony-gains') {
    app.busy = true;
    renderAll();
    try {
      evalInfo = await engineClient.evaluatePlayerMove(preState, move, app.level);
    } catch {
      evalInfo = { rank: 1, total: 1, isBest: true };
    }
    if (token !== app.sessionToken) return;
  }

  // Apply post-White-move variant/horror rules
  const post = onAfterWhiteMove(app.state, app.ctx, move, evalInfo);
  app.state = post.state;
  if (post.events.length > 0) {
    showEventBanner(post.events[post.events.length - 1]);
    if (app.game.category === 'horror') sound.horror();
  }

  renderAll();

  const status = getGameStatus(app.state);
  if (status.over) {
    finishGame(status);
    return;
  }

  triggerBotTurn();
}

async function triggerBotTurn() {
  const token = app.sessionToken;
  app.busy = true;
  renderStatusStrips();

  // Brief natural delay so the user sees their own move clearly on iPad
  await new Promise(r => setTimeout(r, 180));
  if (token !== app.sessionToken) return;

  let aiResult;
  try {
    aiResult = await engineClient.chooseMove(app.state, {
      mode: app.game.aiMode,
      level: app.level,
      budget: clock.budget(),
      elo: app.ctx.elo,
      mirrorRank: app.ctx.lastMirrorRank,
      zebraColor: app.ctx.zebraNext,
      pawnsAsQueens: app.game.id === 'scaredfish'
    });
  } catch (err) {
    if (token !== app.sessionToken) return;
    console.error(err);
    app.busy = false;
    renderAll();
    return;
  }

  if (token !== app.sessionToken) return;
  app.busy = false;

  if (!aiResult || !aiResult.move) {
    const status = getGameStatus(app.state);
    finishGame(status.over ? status : { over: true, winner: 'w', reason: 'Bot has no legal moves — You win!' });
    return;
  }

  if (!clock.tick()) return;
  const blackMove = aiResult.move;
  const san = moveToSAN(app.state, blackMove);
  app.state = applyMove(app.state, blackMove);
  clock.start('w');
  app.lastMove = { from: blackMove.from, to: blackMove.to };

  const lastPair = app.movesLog[app.movesLog.length - 1];
  const displaySan = app.game.id === 'scp-2521' && (san.includes('+') || san.includes('x')) ? '██████' : san;
  if (lastPair && !lastPair.b) lastPair.b = displaySan;
  else app.movesLog.push({ w: '…', b: displaySan });

  // Sound
  if (blackMove.viaPortal !== undefined && blackMove.viaPortal !== null) sound.portal();
  else if (isInCheck(app.state, 'w')) sound.check();
  else if (blackMove.captured) sound.capture();
  else sound.move();

  // Post-Black-move variant/horror rules
  const post = onAfterBlackMove(app.state, app.ctx, blackMove, aiResult);
  app.state = post.state;
  if (post.events.length > 0) {
    showEventBanner(post.events[post.events.length - 1]);
    if (app.game.category === 'horror') sound.horror();
  } else if (aiResult.note && app.game.category === 'variant-bots') {
    showEventBanner(aiResult.note);
  }

  renderAll();

  const status = getGameStatus(app.state);
  if (status.over) {
    finishGame(status);
  }
}

function finishGame(status) {
  app.gameOver = true;
  app.busy = false;
  onBoardPointerCancel();
  cancelTurn();
  renderStatusStrips();

  if (status.winner === 'w') {
    sound.win();
    app.beaten[app.game.id] = true;
    saveBeaten(app.beaten);
    el.winBadge.hidden = false;
  } else if (status.winner === 'b') {
    sound.lose();
  }

  const title = status.winner === 'w' ? 'Victory!' : status.winner === 'b' ? 'Defeat' : 'Draw';
  showModal(`
    <h3>${title}</h3>
    <p>${escapeHtml(status.reason)}</p>
    <div class="modal-actions">
      <button type="button" class="modal-btn" id="modal-home">All Games</button>
      <button type="button" class="modal-btn primary" id="modal-rematch">Play Again</button>
    </div>
  `);
  document.getElementById('modal-home').onclick = () => { window.location.hash = '#/'; };
  document.getElementById('modal-rematch').onclick = () => startGame(app.game, {
    dragonCount: app.ctx?.dragonCount || 1,
    infiniteMode: app.ctx?.infiniteMode || 'and'
  });
}

// ==================== VISUAL FX (SNIPER BEAM & CATAPULT SLINGSHOT) ====================
function clearFxLayer() {
  el.boardFxLayer.innerHTML = '';
}

function sqCenterSvg(sq) {
  return {
    x: ((sq & 7) + 0.5) * 100,
    y: ((sq >> 3) + 0.5) * 100
  };
}

function flashSniperBeam(fromSq, toSq) {
  const a = sqCenterSvg(fromSq);
  const b = sqCenterSvg(toSq);
  el.boardFxLayer.innerHTML = `
    <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="var(--deep)" stroke-width="10" stroke-linecap="round" opacity="0.9"/>
    <circle cx="${b.x}" cy="${b.y}" r="36" fill="none" stroke="var(--tint)" stroke-width="6"/>
    <circle cx="${b.x}" cy="${b.y}" r="14" fill="var(--alert)"/>
  `;
  setTimeout(clearFxLayer, 420);
}

function renderCatapultPreview(fromSq, targetSq, clientX, clientY) {
  const rect = el.boardGrid.getBoundingClientRect();
  const a = sqCenterSvg(fromSq);
  const pullX = Math.max(0, Math.min(800, ((clientX - rect.left) / rect.width) * 800));
  const pullY = Math.max(0, Math.min(800, ((clientY - rect.top) / rect.height) * 800));

  let svg = `<line x1="${a.x}" y1="${a.y}" x2="${pullX}" y2="${pullY}" stroke="var(--porcelain)" stroke-width="8" stroke-dasharray="12 10" stroke-linecap="round"/>`;
  svg += `<circle cx="${pullX}" cy="${pullY}" r="14" fill="var(--variant)" opacity="0.85"/>`;

  if (targetSq !== null && targetSq !== fromSq) {
    const b = sqCenterSvg(targetSq);
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2 - 48;
    svg += `<path d="M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}" fill="none" stroke="var(--secondary)" stroke-width="9" stroke-linecap="round"/>`;
    svg += `<circle cx="${b.x}" cy="${b.y}" r="32" fill="var(--variant)" fill-opacity=".28" stroke="var(--variant)" stroke-width="6"/>`;
  }
  el.boardFxLayer.innerHTML = svg;
}

// ==================== MODALS ====================
function showModal(html) {
  onBoardPointerCancel();
  el.boardModalCard.innerHTML = html;
  el.boardModalCard.setAttribute('aria-label', el.boardModalCard.querySelector('h3').textContent);
  el.boardModal.hidden = false;
  el.boardGrid.inert = true;
  el.boardModalCard.querySelector('button')?.focus({ preventScroll: true });
}

function hideModal() {
  el.boardModal.hidden = true;
  el.boardGrid.inert = false;
}

function showResignModal() {
  if (!app.game || app.gameOver || !el.boardModal.hidden) return;
  showModal(`
    <h3>Resign Game?</h3>
    <p>Are you sure you want to resign against ${escapeHtml(app.ctx.opponentName)}?</p>
    <div class="modal-actions">
      <button type="button" class="modal-btn" id="resign-cancel">Cancel</button>
      <button type="button" class="modal-btn danger" id="resign-confirm">Resign</button>
    </div>
  `);
  document.getElementById('resign-cancel').onclick = hideModal;
  document.getElementById('resign-confirm').onclick = () => {
    hideModal();
    finishGame({ over: true, winner: 'b', reason: 'You resigned.' });
  };
}

function showPromotionModal(matches) {
  const buttons = ['q', 'r', 'b', 'n'].map(type =>
    `<button type="button" class="promo-btn" data-promo="${type}" aria-label="Promote to ${type}">${getPieceSVG(type, 'w')}</button>`
  ).join('');
  showModal(`
    <h3>Promote Pawn</h3>
    <p>Choose your piece.</p>
    <div class="promo-grid">${buttons}</div>
  `);
  for (const btn of el.boardModalCard.querySelectorAll('.promo-btn')) {
    btn.onclick = () => {
      const promo = btn.dataset.promo;
      const move = matches.find(m => m.promotion === promo) || matches[0];
      hideModal();
      executeWhiteMove(move);
    };
  }
}

// ==================== RENDERING ====================
function showEventBanner(msg) {
  if (!msg) {
    el.eventBanner.hidden = true;
    el.eventBanner.textContent = '';
  } else {
    el.eventBanner.hidden = false;
    el.eventBanner.textContent = msg;
  }
}

function renderAll() {
  renderStatusStrips();
  renderBoard();
  renderActionDock();
  renderMoveList();
}

function renderStatusStrips() {
  if (!app.game || !app.ctx) return;
  if (el.opponentName.textContent !== app.ctx.opponentName) el.opponentName.textContent = app.ctx.opponentName;
  el.opponentElo.textContent = `${app.level} · ≈${estimatedElo(app.level, app.game)} Elo`;
  el.opponentElo.title = 'Estimated base difficulty. Special rules and adaptive bots can change playing strength.';
  el.opponentThinking.textContent = app.busy
    ? 'Thinking…'
    : app.gameOver ? 'Game Over' : 'Waiting for your move';

  el.turnPill.textContent = app.gameOver ? 'Game over'
    : isInCheck(app.state, app.state.turn) ? (app.state.turn === 'w' ? 'Check!' : 'Bot in check')
    : app.busy
    ? 'Bot Turn'
    : app.ctx.mustPlacePawn ? 'Place Pawn!' : 'Your Turn';
  el.turnPill.classList.toggle('waiting', app.busy);
  el.turnPill.setAttribute('aria-live', 'polite');

  if (app.ctx.telemetry) {
    el.telemetryBox.hidden = false;
    el.telemetryBox.textContent = app.ctx.telemetry;
  } else {
    el.telemetryBox.hidden = true;
  }

  const values = { p: 1, n: 3, b: 3, r: 5, q: 9, t: 3, d: 7 };
  const edge = app.state.board.reduce((n, p) =>
    p ? n + (p.color === 'w' ? 1 : -1) * (values[p.type] || 0) : n, 0);
  for (const [side, node] of [['w', el.capturedByWhite], ['b', el.capturedByBlack]]) {
    const advantage = side === 'w' ? edge : -edge;
    const pieces = app.state.captured[side];
    const key = pieces.join('') + ':' + advantage;
    if (node.dataset.key === key) continue;
    node.dataset.key = key;
    node.innerHTML = pieces.map(t =>
      `<span class="cap-mini">${getPieceSVG(t, side === 'w' ? 'b' : 'w')}</span>`
    ).join('') + (advantage > 0 ? `<strong>+${advantage}</strong>` : '');
  }
}

function renderActionDock() {
  const id = app.game?.id;
  const tool = app.ctx?.activeTool || 'move';
  let buttons = [];
  let label = 'Game controls';

  if (id === 'portal-chess') {
    label = 'Portals · Left-click blue · Right-click orange';
    buttons = [
      { label: 'Move', active: tool === 'move', onClick: () => setTool('move') },
      { label: 'Blue Portal', cls: 'blue', active: tool === 'portal-blue', onClick: () => setTool('portal-blue') },
      { label: 'Orange Portal', cls: 'orange', active: tool === 'portal-orange', onClick: () => setTool('portal-orange') },
      {
        label: 'Clear',
        onClick: () => {
          app.state.portals = { blue: null, orange: null };
          if (app.selectedSq !== null) selectSquare(app.selectedSq);
          app.ctx.activeTool = 'move';
          app.ctx.telemetry = 'Portals cleared';
          renderAll();
        }
      }
    ];
  } else if (id === 'dragons-tony') {
    label = `Dragon Army (${app.ctx.dragonCount} Active)`;
    buttons = [
      {
        label: `+ Add Dragon (${app.ctx.dragonCount + 1})`,
        cls: 'orange',
        disabled: app.ctx.dragonCount >= 15,
        onClick: () => startGame(app.game, { dragonCount: Math.min(15, app.ctx.dragonCount + 1) })
      },
      {
        label: `- Remove Dragon`,
        disabled: app.ctx.dragonCount <= 1,
        onClick: () => startGame(app.game, { dragonCount: Math.max(1, app.ctx.dragonCount - 1) })
      }
    ];
  } else if (id === 'infinite-pawns') {
    label = 'Infinite Pawn Mode';
    buttons = [
      {
        label: app.ctx.infiniteMode === 'and' ? 'Mode: Move + Pawn' : 'Switch to: Move + Pawn',
        active: app.ctx.infiniteMode === 'and',
        onClick: () => startGame(app.game, { infiniteMode: 'and' })
      },
      {
        label: app.ctx.infiniteMode === 'or' ? 'Mode: Move OR Pawn' : 'Switch to: Move OR Pawn',
        active: app.ctx.infiniteMode === 'or',
        onClick: () => startGame(app.game, { infiniteMode: 'or' })
      },
      {
        label: 'Place Pawn',
        cls: 'green',
        active: tool === 'spawn-pawn',
        disabled: app.ctx.infiniteMode === 'and' && !app.ctx.mustPlacePawn,
        onClick: () => setTool(tool === 'spawn-pawn' ? 'move' : 'spawn-pawn')
      }
    ];
  } else if (id === 'midas-touch') {
    const count = getMidasTargets(app.state).length;
    label = `Midas Touch Powerup (${count} Target${count === 1 ? '' : 's'})`;
    buttons = [
      {
        label: tool === 'midas' ? 'Tap Gold Target… (Cancel)' : `Turn to Gold (${count})`,
        cls: 'gold',
        active: tool === 'midas',
        disabled: count === 0 && tool !== 'midas',
        onClick: () => setTool(tool === 'midas' ? 'move' : 'midas')
      }
    ];
  } else if (id === 'sniper-bishops') {
    const count = getSniperBishopTargets(app.state, 'w').size;
    label = `Sniper Bishops (${count} In Crosshairs)`;
    buttons = [
      {
        label: tool === 'sniper' ? 'Tap Target to Snipe… (Cancel)' : `Sniper Shot (${count})`,
        cls: 'green',
        active: tool === 'sniper',
        disabled: count === 0 && tool !== 'sniper',
        onClick: () => setTool(tool === 'sniper' ? 'move' : 'sniper')
      }
    ];
  } else if (id === 'catapult-chess') {
    label = 'Pawn Catapult Slingshot';
    buttons = [
      {
        label: tool === 'catapult' ? 'Drag Backward on a Pawn… (Cancel)' : 'Launch Pawn',
        cls: 'orange',
        active: tool === 'catapult',
        onClick: () => setTool(tool === 'catapult' ? 'move' : 'catapult')
      }
    ];
  } else if (id === 'trojan-horse') {
    const selIsTrojan = app.selectedSq !== null && app.state.board[app.selectedSq]?.type === 't';
    label = 'Trojan Horse Ambush';
    buttons = [
      {
        label: selIsTrojan ? 'Unleash Pawns Now!' : 'Select a Trojan Horse to Unleash',
        cls: 'orange',
        active: selIsTrojan,
        disabled: !selIsTrojan,
        onClick: unleashSelectedTrojan
      }
    ];
  } else if (id === 'waldo') {
    label = 'Spot Waldo Before He Reaches You';
    buttons = [
      {
        label: tool === 'spot-waldo' ? 'Tap Waldo on Board… (Cancel)' : 'Spot Waldo',
        cls: 'orange',
        active: tool === 'spot-waldo',
        onClick: () => setTool(tool === 'spot-waldo' ? 'move' : 'spot-waldo')
      }
    ];
  } else if (id === 'containment-breach') {
    label = 'Site-19 Containment Controls';
    const ready = app.ctx.containCooldown === 0 && app.ctx.containActiveTurns === 0;
    buttons = [
      {
        label: app.ctx.containActiveTurns > 0
          ? `Pulse Active (${app.ctx.containActiveTurns}t)`
          : ready ? 'Contain Pulse (Freeze Anomalies)' : `Recharging (${app.ctx.containCooldown}t)`,
        cls: 'blue',
        active: app.ctx.containActiveTurns > 0,
        disabled: !ready,
        onClick: () => {
          app.ctx.containActiveTurns = 2;
          app.ctx.containCooldown = 5;
          app.ctx.telemetry = 'Containment Pulse activated! Anomalies suppressed for 2 turns.';
          sound.portal();
          showEventBanner('Site-19 Containment Pulse suppressed all anomalies for 2 turns!');
          renderAll();
        }
      }
    ];
  }

  if (buttons.length === 0) {
    el.actionDock.hidden = true;
    return;
  }

  el.actionDock.hidden = false;
  el.dockLabel.textContent = label;
  el.dockButtons.innerHTML = '';
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `dock-btn ${b.cls || ''} ${b.active ? 'active' : ''}`;
    btn.textContent = b.label;
    if (b.active) btn.insertAdjacentHTML('afterbegin', icon('tick'));
    btn.disabled = !!b.disabled;
    btn.onclick = b.onClick;
    el.dockButtons.appendChild(btn);
  }
}

function setTool(tool) {
  app.ctx.activeTool = tool;
  app.selectedSq = null;
  app.legalForSelected = [];
  renderAll();
}

function renderBoard() {
  if (!app.state) return;
  const s = app.state;
  const tool = app.ctx.activeTool;

  // Precompute special highlight sets
  const legalTargets = new Set();
  const legalCaptures = new Set();
  for (const m of app.legalForSelected) {
    const dest = m.viaPortal !== undefined && m.viaPortal !== null ? m.viaPortal : m.to;
    if (m.captured || m.ep) legalCaptures.add(m.to);
    else legalTargets.add(m.to);
    if (dest !== m.to) legalTargets.add(dest);
  }

  const midasSet = tool === 'midas' ? new Set(getMidasTargets(s)) : null;
  const sniperSet = tool === 'sniper' ? new Set(getSniperBishopTargets(s, 'w').keys()) : null;
  const visibleSet = app.game.id === 'dark' ? getVisibleSquares(s) : null;

  const wCheckSq = isInCheck(s, 'w') ? findKing(s, 'w') : -1;
  const bCheckSq = isInCheck(s, 'b') ? findKing(s, 'b') : -1;

  const animate = app.lastMove && app.lastMove !== app.animatedMove && !app.lastMove.dropped &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  app.animatedMove = app.lastMove;
  const sqNodes = el.boardGrid.children;
  for (let sq = 0; sq < 64; sq++) {
    const node = sqNodes[sq];
    const r = sq >> 3;
    const c = sq & 7;
    const p = s.board[sq];
    const blocked = s.blocked[sq];
    const fx = s.effects[sq];
    const anomaly = s.anomalies.find(a => a.sq === sq);

    // Base classes
    let cls = `sq ${isLightSquare(sq) ? 'light' : 'dark'}`;
    if (sq === app.selectedSq) cls += ' selected';
    if (app.lastMove && (sq === app.lastMove.from || sq === app.lastMove.to)) cls += ' last-move';
    if (sq === wCheckSq || sq === bCheckSq) cls += ' in-check';
    if (blocked?.kind === 'void') cls += ' sq-void';
    if (fx?.paralyzed > 0) cls += ' paralyzed-sq';
    if (fx?.cured) cls += ' cured-sq';

    // Legal move markers
    if (legalCaptures.has(sq)) cls += ' legal-capture';
    else if (legalTargets.has(sq)) cls += ' legal-empty';

    // Special tool target highlights
    if (midasSet && midasSet.has(sq)) cls += ' target-gold';
    if (sniperSet && sniperSet.has(sq)) cls += ' target-sniper';
    if (tool === 'spawn-pawn' && r >= 1 && r <= 6 && !p && !isSquareBlocked(s, sq)) cls += ' target-spawn';
    if (app.drag?.kind === 'catapult' && app.drag.targetSq === sq) cls += ' target-catapult';

    // Fog of war ("The Void")
    const fogged = visibleSet && !visibleSet.has(sq);
    if (fogged) {
      cls += ' fogged';
      if (p && p.color === 'b' && ((sq + app.ctx.turnCounter) % 3 === 0)) cls += ' void-eyes';
    }

    if (node.className !== cls) node.className = cls;

    // Inner content
    let inner = '';
    if (c === 0) inner += `<span class="coord-rank">${RANKS[r]}</span>`;
    if (r === 7) inner += `<span class="coord-file">${FILES[c]}</span>`;

    // Portals
    if (s.portals.blue === sq) inner += `<span class="portal-ring blue"></span>`;
    if (s.portals.orange === sq) inner += `<span class="portal-ring orange"></span>`;

    // Gold Blocker
    if (blocked?.kind === 'gold') {
      inner += `<span class="piece-wrap">${getGoldBlockerSVG(blocked.origType)}</span>`;
    } else if (p) {
      const isDragSrc = app.drag?.kind === 'piece' && app.drag.active && app.drag.fromSq === sq;
      inner += `<span class="piece-wrap ${isDragSrc ? 'dragging-source' : ''}">${getPieceSVG(p.type, p.color)}</span>`;
    }

    // Anomaly overlay
    if (anomaly) {
      inner += `<span class="anomaly-wrap">${getAnomalySVG(anomaly)}</span>`;
    }

    // Status badges (Paralyzed / Cured)
    if (fx?.paralyzed > 0) {
      inner += `<span class="status-badge paralyzed">${icon('lock')}${fx.paralyzed}</span>`;
    } else if (fx?.cured) {
      inner += `<span class="status-badge cured" aria-label="Cured">C</span>`;
    }

    if (node.rendered === inner && node.fogged === !!fogged) continue;
    node.fogged = !!fogged;
    const capture = node.querySelector('.piece-wrap') !== null;
    node.rendered = inner;
    node.innerHTML = inner;
    const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king', t: 'Trojan', d: 'dragon' };
    const label = fogged ? 'hidden' : p ? (p.color === 'w' ? 'white ' : 'black ') + names[p.type] : 'empty';
    node.setAttribute('aria-label', sqToAlg(sq) + ', ' + label);
    if (animate && app.lastMove.to === sq && p && !fogged) {
      const from = app.lastMove.from;
      const x = ((from & 7) - c) * 100;
      const y = ((from >> 3) - r) * 100;
      node.querySelector('.piece-wrap')?.animate([
        { transform: `translate(${x}%,${y}%)`, zIndex: 8 },
        { transform: 'translate(0,0)', zIndex: 8 }
      ], { duration: capture ? 145 : 115, easing: 'ease-out' });
    }
  }
}

function renderMoveList() {
  const label = `${app.movesLog.length} move${app.movesLog.length === 1 ? '' : 's'}`;
  if (el.moveCount.textContent !== label) el.moveCount.textContent = label;
  const list = el.moveList;
  const count = app.movesLog.length;
  while (list.childElementCount > count * 3) list.lastChild.remove();
  let changed = false;
  for (let i = Math.max(0, list.childElementCount / 3 - 1); i < count; i++) {
    const move = app.movesLog[i];
    const cells = [(i + 1) + '.', move.w || '', move.b || ''];
    for (let j = 0; j < 3; j++) {
      let cell = list.children[i * 3 + j];
      if (!cell) {
        cell = document.createElement('span');
        cell.className = j ? 'move-cell' : 'move-num';
        list.appendChild(cell);
      }
      if (cell.textContent !== cells[j]) {
        cell.textContent = cells[j];
        changed = true;
      }
    }
  }
  if (changed) list.scrollTop = list.scrollHeight;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

init();
