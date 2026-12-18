import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GAMES } from '../js/games-catalog.js';
import { getGameAvatarSVG } from '../assets/marks.js';
import { getPieceSVG, getGoldBlockerSVG } from '../assets/pieces.js';

test('every game has a distinct vector mark and accent', () => {
  const marks = GAMES.map(getGameAvatarSVG);
  assert.equal(new Set(marks).size, GAMES.length);
  assert.equal(new Set(GAMES.map(g => g.accent)).size, GAMES.length);
  for (const mark of marks) assert.match(mark, /<path d="M/);
});

test('piece drawings cover standard, fairy and gold states', () => {
  for (const type of 'pnbrqkdt') {
    for (const color of ['w', 'b', 'gold']) {
      const svg = color === 'gold' ? getGoldBlockerSVG(type) : getPieceSVG(type, color);
      assert.match(svg, /viewBox="0 0 48 48"/);
      assert.ok(svg.includes('piece-' + color));
      assert.doesNotMatch(svg, /undefined|<text/);
    }
  }
});

test('UI sources, move notation and event strings contain no emoji', () => {
  const files = ['index.html', 'manifest.json'];
  for (const folder of ['css', 'assets', 'js']) {
    for (const file of readdirSync(new URL('../' + folder, import.meta.url))) {
      if (/\.(js|css|svg)$/.test(file)) files.push(folder + '/' + file);
    }
  }
  for (const file of files) {
    const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u20E3\u2654-\u265F]/u, file);
  }
});
