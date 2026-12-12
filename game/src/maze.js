// Maze generation and pathfinding for Turtle Tide Maze.
// A reef is a grid of cells; each cell knows which of its four walls stand.
// Generation is a seeded recursive backtracker, then a few walls are knocked
// down ("braiding") so the maze has loops and more than one way through.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Braid: remove ~9% of remaining interior walls to create loops.
  for (const cell of cells) {
    for (const d of DIRS) {
      const next = at(cell.x + d.dx, cell.y + d.dy);
      if (next && cell.walls[d.wall] && rng() < 0.09) {
        cell.walls[d.wall] = false;
        next.walls[d.opposite] = false;
      }
    }
  }
  return { cols, rows, cells, at };
}

export function openNeighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const next = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (next) out.push(next);
  }
  return out;
}

// Breadth-first distances from a cell; also returns parent links for paths.
export function bfs(maze, start) {
  const dist = new Map([[start, 0]]);
  const parent = new Map();
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    for (const next of openNeighbours(maze, cur)) {
      if (dist.has(next)) continue;
      dist.set(next, dist.get(cur) + 1);
      parent.set(next, cur);
      queue.push(next);
    }
  }
  return { dist, parent };
}

export function pathTo(parent, goal) {
  const path = [];
  let cur = goal;
  while (cur) { path.push(cur); cur = parent.get(cur); }
  return path.reverse();
}

// Pick the cell farthest (by maze distance) from `from`, skipping excluded cells.
export function farthestCell(maze, from, excluded = new Set()) {
  const { dist } = bfs(maze, from);
  let best = from, bestDist = -1;
  for (const [cell, d] of dist) {
    if (excluded.has(cell)) continue;
    if (d > bestDist) { best = cell; bestDist = d; }
  }
  return { cell: best, dist: bestDist };
}

// Scatter `count` pearls in far-apart dead ends / distant cells.
export function placePearls(maze, start, gate, count, seed) {
  const rng = makeRng(seed * 7919 + 13);
  const { dist } = bfs(maze, start);
  const candidates = maze.cells
    .filter((c) => c !== start && c !== gate && dist.get(c) > maze.cols * 0.55)
    .sort((a, b) => (dist.get(b) + rng() * 14) - (dist.get(a) + rng() * 14));
  const pearls = [];
  for (const c of candidates) {
    if (pearls.length >= count) break;
    if (pearls.some((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 7)) continue;
    pearls.push(c);
  }
  return pearls;
}
