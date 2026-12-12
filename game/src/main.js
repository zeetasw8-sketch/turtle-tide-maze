// Turtle Tide Maze — game logic.
// Pip the turtle must collect 3 tide pearls to unlock the golden lagoon
// gate, then escape before the rising tide floods the reef. Brine crabs
// patrol the channels; flooded cells slow Pip down. The side map fills in
// as she explores, and every run is timed and step-counted.

import { generateMaze, bfs, pathTo, farthestCell, placePearls, openNeighbours, makeRng, DIRS } from './maze.js';
import { drawReef, drawMinimap, CELL } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const COLS = 32, ROWS = 16;
const TIDE_SECONDS = 150;          // time for the tide to flood the whole reef
const $ = (id) => document.getElementById(id);
const canvas = $('maze'), ctx = canvas.getContext('2d');
const mini = $('minimap'), miniCtx = mini.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const game = {
  seed: Number(params.get('seed')) || Math.floor(Math.random() * 1e9),
  level: 1, score: 0, hearts: 3,
  state: 'title',           // title | playing | paused | won | lost
  maze: null, gate: null, pearls: [], crabs: [],
  player: null, explored: new Set(), flooded: new Set(), trail: [],
  steps: 0, elapsed: 0, tide: 0, clickTarget: null, path: [],
  floodOrder: [], best: Number(localStorage.getItem('turtle-tide-best')) || 0,
};

function newReef(level, seed) {
  game.level = level;
  game.seed = seed;
  game.maze = generateMaze(COLS, ROWS, seed + level * 1013904223);
  const start = game.maze.at(0, ROWS - 1);
  game.gate = farthestCell(game.maze, start).cell;
  game.pearls = placePearls(game.maze, start, game.gate, 3, seed + level)
    .map((cell) => ({ cell, taken: false }));
  game.player = {
    cell: start, px: start.x, py: start.y, angle: -Math.PI / 2,
    moving: false, invulnUntil: 0, from: null, to: null, t: 0,
  };
  const rng = makeRng(seed ^ 0x9e3779b9);
  const { dist } = bfs(game.maze, start);
  const crabCells = game.maze.cells
    .filter((c) => dist.get(c) > 16 && c !== game.gate)
    .sort(() => rng() - 0.5)
    .slice(0, 2 + Math.min(3, level - 1));
  game.crabs = crabCells.map((cell, i) => ({
    cell, px: cell.x, py: cell.y, angle: 0, phase: i * 2.1,
    from: null, to: null, t: 0, wait: rng() * 0.8,
  }));
  // Flood order: cells flood in waves from the bottom (sea) edge upward,
  // following maze distance from the sea so the water creeps through channels.
  const sea = game.maze.cells.filter((c) => c.y === ROWS - 1);
  const floodDist = new Map();
  const queue = [];
  for (const c of sea) { floodDist.set(c, 0); queue.push(c); }
  while (queue.length) {
    const cur = queue.shift();
    for (const next of openNeighbours(game.maze, cur)) {
      if (floodDist.has(next)) continue;
      floodDist.set(next, floodDist.get(cur) + 1);
      queue.push(next);
    }
  }
  game.floodOrder = [...game.maze.cells].sort((a, b) => floodDist.get(a) - floodDist.get(b));
  game.explored = new Set();
  game.flooded = new Set();
  game.trail = [];
  game.steps = 0;
  game.elapsed = 0;
  game.tide = 0;
  game.path = [];
  game.clickTarget = null;
  explore(start);
  updateHud();
}

function explore(cell) {
  game.explored.add(cell);
  for (const d of DIRS) {
    const n = game.maze.at(cell.x + d.dx, cell.y + d.dy);
    if (n) game.explored.add(n);
  }
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function updateHud() {
  $('hud-time').textContent = formatTime(game.elapsed);
  $('hud-steps').textContent = game.steps;
  $('hud-pearls').textContent = game.pearls.map((p) => (p.taken ? '●' : '○')).join(' ');
  $('hud-pearls').style.color = '#ff8fab';
  $('hud-level').textContent = game.level;
  $('hud-score').textContent = game.score;
  $('hearts').textContent = '♥ '.repeat(game.hearts).trim() || '—';
  $('best').textContent = game.best ? formatTime(game.best) : '—';
  const pct = Math.min(100, (game.tide / TIDE_SECONDS) * 100);
  $('tide-fill').style.width = pct + '%';
  $('tide-label').textContent =
    pct < 25 ? 'low — plenty of sand' :
    pct < 55 ? 'rising — channels filling' :
    pct < 82 ? 'high — swim, Pip, swim!' : 'FULL FLOOD — escape now!';
  const left = game.pearls.filter((p) => !p.taken).length;
  $('foot-status').textContent = game.state === 'won'
    ? 'Pip escaped to the lagoon! 🎉'
    : left > 0
      ? `Find ${left} more pearl${left > 1 ? 's' : ''} to open the gate.`
      : 'The gate is OPEN — swim to the golden EXIT!';
}

function showOverlay(title, text, stats, button) {
  $('ov-title').textContent = title;
  $('ov-text').innerHTML = text;
  $('ov-stats').textContent = stats;
  $('ov-button').textContent = button;
  $('overlay').classList.remove('hidden');
}
function hideOverlay() { $('overlay').classList.add('hidden'); }

function startRun() {
  game.score = 0;
  game.hearts = 3;
  newReef(1, Math.floor(Math.random() * 1e9));
  game.state = 'playing';
  hideOverlay();
  sfx.splash();
}

function winReef() {
  game.state = 'won';
  const timeBonus = Math.max(0, Math.round((TIDE_SECONDS - game.tide) * 4));
  const stepBonus = Math.max(0, 600 - game.steps * 2);
  const gained = 500 + timeBonus + stepBonus + game.hearts * 100;
  game.score += gained;
  if (!game.best || game.elapsed < game.best) {
    game.best = game.elapsed;
    localStorage.setItem('turtle-tide-best', String(game.best));
  }
  sfx.win();
  showOverlay(
    '🎉 Pip escaped!',
    `Through the golden gate and into the calm lagoon — reef ${game.level} complete with all 3 pearls. The next reef is bigger, with more crabs and a faster tide.`,
    `Time ${formatTime(game.elapsed)} · ${game.steps} steps · +${gained} points · Score ${game.score}`,
    `▶ Swim reef ${game.level + 1}`,
  );
  updateHud();
}

function loseHeart(reason) {
  game.hearts -= 1;
  updateHud();
  if (game.hearts <= 0) {
    game.state = 'lost';
    sfx.lose();
    showOverlay(
      '🌊 The tide wins…',
      `${reason} Pip washes back to the start of the reef, pearls and all. Chart the map, grab the pearls early, and don't dawdle in flooded channels.`,
      `Reached reef ${game.level} · Score ${game.score} · Best escape ${game.best ? formatTime(game.best) : '—'}`,
      '↻ Try again',
    );
  } else {
    sfx.crab();
    $('foot-status').textContent = `${reason} ${game.hearts} heart${game.hearts > 1 ? 's' : ''} left!`;
  }
}

// --- Movement -------------------------------------------------------------
const keys = new Set();
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'p') togglePause();
  if (k === 'm') toggleSound();
  if (k === 'r' && game.state !== 'title') { newReef(game.level, Math.floor(Math.random() * 1e9)); game.state = 'playing'; hideOverlay(); }
  if ((k === 'enter' || k === ' ') && game.state !== 'playing' && game.state !== 'paused') overlayAction();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function wantedDir() {
  if (keys.has('arrowup') || keys.has('w')) return DIRS[0];
  if (keys.has('arrowright') || keys.has('d')) return DIRS[1];
  if (keys.has('arrowdown') || keys.has('s')) return DIRS[2];
  if (keys.has('arrowleft') || keys.has('a')) return DIRS[3];
  return null;
}

canvas.addEventListener('click', (e) => {
  if (game.state !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const cx = Math.floor((e.clientX - rect.left) / rect.width * COLS);
  const cy = Math.floor((e.clientY - rect.top) / rect.height * ROWS);
  const target = game.maze.at(cx, cy);
  if (!target) return;
  const { parent } = bfs(game.maze, game.player.cell);
  const path = pathTo(parent, target);
  if (path.length > 1) {
    game.path = path.slice(1);
    game.clickTarget = target;
    sfx.click();
  }
});

function tryStep(dir) {
  const p = game.player;
  if (p.to) return;
  const cell = p.cell;
  if (cell.walls[dir.wall]) { sfx.bump(); return; }
  const next = game.maze.at(cell.x + dir.dx, cell.y + dir.dy);
  if (!next) return;
  p.from = cell; p.to = next; p.t = 0;
  p.angle = Math.atan2(dir.dy, dir.dx);
  p.moving = true;
}

function arrive(cell) {
  const p = game.player;
  p.cell = cell;
  game.steps += 1;
  explore(cell);
  if (!game.trail.includes(cell)) game.trail.push(cell);
  if (game.trail.length > 90) game.trail.shift();
  sfx.step();
  for (const pearl of game.pearls) {
    if (!pearl.taken && pearl.cell === cell) {
      pearl.taken = true;
      game.score += 150;
      const got = game.pearls.filter((x) => x.taken).length;
      sfx.pearl(got);
      if (got === game.pearls.length) {
        sfx.gateOpen();
        $('foot-status').textContent = '🔓 The lagoon gate is OPEN — swim to the golden EXIT!';
      } else {
        $('foot-status').textContent = `Pearl ${got} of 3! ${3 - got} to go.`;
      }
    }
  }
  if (cell === game.gate && game.pearls.every((x) => x.taken)) winReef();
  updateHud();
}

// --- Crabs ----------------------------------------------------------------
function updateCrabs(dt) {
  const rng = Math.random;
  for (const crab of game.crabs) {
    if (crab.to) {
      crab.t += dt * 2.6;
      const t = Math.min(1, crab.t);
      crab.px = crab.from.x + (crab.to.x - crab.from.x) * t;
      crab.py = crab.from.y + (crab.to.y - crab.from.y) * t;
      if (t >= 1) { crab.cell = crab.to; crab.from = crab.to = null; crab.wait = 0.25 + rng() * 0.7; }
      continue;
    }
    crab.wait -= dt;
    if (crab.wait > 0) continue;
    // Crabs drift toward Pip when she is near, otherwise wander.
    const { dist, parent } = bfs(game.maze, crab.cell);
    const near = dist.get(game.player.cell) <= 6;
    let next = null;
    if (near) {
      const path = pathTo(parent, game.player.cell);
      next = path[1] || null;
    }
    if (!next) {
      const options = openNeighbours(game.maze, crab.cell);
      next = options[Math.floor(rng() * options.length)];
    }
    if (next) {
      crab.from = crab.cell; crab.to = next; crab.t = 0;
      crab.angle = Math.atan2(next.y - crab.cell.y, next.x - crab.cell.x);
    }
  }
  // A crab touching Pip costs a heart (with brief invulnerability).
  const now = performance.now();
  const p = game.player;
  for (const crab of game.crabs) {
    const dx = crab.px - p.px, dy = crab.py - p.py;
    if (dx * dx + dy * dy < 0.42 && now > p.invulnUntil && game.state === 'playing') {
      p.invulnUntil = now + 2200;
      loseHeart('🦀 A brine crab pinched Pip!');
      break;
    }
  }
}

// --- Main loop ------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.state === 'playing') {
    game.elapsed += dt;
    game.tide += dt * (1 + (game.level - 1) * 0.16);
    const floodCount = Math.floor((game.tide / TIDE_SECONDS) * game.floodOrder.length);
    game.flooded = new Set(game.floodOrder.slice(0, floodCount));
    if (game.tide >= TIDE_SECONDS) {
      game.tide = TIDE_SECONDS * 0.55;   // the tide ebbs a little, at a price
      loseHeart('🌊 The reef flooded completely!');
    }
    const p = game.player;
    if (p.to) {
      const floodedHere = game.flooded.has(p.cell);
      const dash = keys.has('shift') ? 1.9 : 1;
      p.t += dt * 6.2 * dash * (floodedHere ? 0.55 : 1);
      const t = Math.min(1, p.t);
      p.px = p.from.x + (p.to.x - p.from.x) * t;
      p.py = p.from.y + (p.to.y - p.from.y) * t;
      if (t >= 1) { const cell = p.to; p.from = p.to = null; p.moving = false; arrive(cell); }
    } else {
      const dir = wantedDir();
      if (dir) { game.path = []; game.clickTarget = null; tryStep(dir); }
      else if (game.path.length) {
        const next = game.path.shift();
        const d = DIRS.find((dd) => p.cell.x + dd.dx === next.x && p.cell.y + dd.dy === next.y);
        if (d) tryStep(d);
        if (!game.path.length) game.clickTarget = null;
      }
    }
    updateCrabs(dt);
    if (Math.floor(game.elapsed * 10) !== Math.floor((game.elapsed - dt) * 10)) updateHud();
  }
  drawReef(ctx, game, now);
  drawMinimap(miniCtx, game, now);
  requestAnimationFrame(frame);
}

// --- Buttons --------------------------------------------------------------
function overlayAction() {
  if (game.state === 'won') {
    game.hearts = Math.min(3, game.hearts + 1);
    newReef(game.level + 1, Math.floor(Math.random() * 1e9));
    game.state = 'playing';
    hideOverlay();
    sfx.splash();
  } else {
    startRun();
  }
}
function togglePause() {
  if (game.state === 'playing') {
    game.state = 'paused';
    showOverlay('⏸ Paused', 'Pip floats and catches her breath. The tide waits for no turtle — well, except now.', `Time ${formatTime(game.elapsed)} · ${game.steps} steps`, '▶ Keep swimming');
  } else if (game.state === 'paused') {
    game.state = 'playing';
    hideOverlay();
  }
}
function toggleSound() {
  setMuted(!isMuted());
  $('btn-sound').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
}
$('ov-button').addEventListener('click', () => {
  if (game.state === 'paused') togglePause(); else overlayAction();
});
$('btn-new').addEventListener('click', () => { startRun(); });
$('btn-pause').addEventListener('click', togglePause);
$('btn-sound').addEventListener('click', toggleSound);

// --- Screenshot staging ---------------------------------------------------
// ?shot=start|play|deep|win&seed=N renders a deterministic, honest game
// state (real maze, real exploration) for the entry screenshots.
function stageShot(mode) {
  newReef(mode === 'deep' ? 3 : 1, game.seed);
  game.state = 'playing';
  hideOverlay();
  const start = game.player.cell;
  const swim = (target) => {
    const { parent } = bfs(game.maze, game.player.cell);
    for (const cell of pathTo(parent, target).slice(1)) {
      game.player.cell = cell;
      game.player.px = cell.x; game.player.py = cell.y;
      game.steps += 1;
      explore(cell);
      if (!game.trail.includes(cell)) game.trail.push(cell);
    }
  };
  if (mode === 'start') {
    game.state = 'title';
    showOverlay('Turtle Tide Maze',
      'You are <b>Pip the turtle</b>. The reef maze hides <b>3 glowing pearls</b> — gather them all to unlock the golden lagoon gate, then reach it before the rising tide floods your path. Watch out for the grumpy brine crabs!',
      '', '▶ Start swimming');
    explore(game.gate);
    for (const pearl of game.pearls) explore(pearl.cell);
  } else if (mode === 'play') {
    swim(game.pearls[0].cell);
    game.pearls[0].taken = true;
    game.score = 150;
    swim(game.maze.at(14, 8));
    game.elapsed = 38.4; game.tide = 42;
    game.player.angle = 0;
  } else if (mode === 'deep') {
    swim(game.pearls[0].cell); game.pearls[0].taken = true;
    swim(game.pearls[1].cell); game.pearls[1].taken = true;
    game.score = 300;
    swim(game.maze.at(22, 5));
    game.elapsed = 96.7; game.tide = 104;
    game.player.angle = -Math.PI / 2;
  } else if (mode === 'win') {
    for (const pearl of game.pearls) { swim(pearl.cell); pearl.taken = true; }
    swim(game.gate);
    game.score = 450;
    game.elapsed = 74.2; game.tide = 70;
    game.player.angle = -Math.PI / 2;
    winReef();
  }
  const floodCount = Math.floor((game.tide / TIDE_SECONDS) * game.floodOrder.length);
  game.flooded = new Set(game.floodOrder.slice(0, floodCount));
  updateHud();
}

if (shotMode) stageShot(shotMode);
else newReef(1, game.seed);
requestAnimationFrame(frame);
