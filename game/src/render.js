// Canvas rendering for Turtle Tide Maze: a sunlit coral reef seen from above.
// Sand channels, coral walls, a swimming turtle, brine crabs, glowing pearls,
// a golden lagoon gate, and tide water that visibly floods the low cells.

export const CELL = 26;

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic per-cell decoration hash so the reef looks hand-scattered
// but never flickers between frames.
function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

const CORAL = ['#ef476f', '#f78c6b', '#ff9e6d', '#e85d75', '#f4a261'];

export function drawReef(ctx, game, now) {
  const { maze } = game;
  const W = maze.cols * CELL, H = maze.rows * CELL;
  // Sandy channel floor with a soft checker of warm tones.
  for (const cell of maze.cells) {
    const x = cell.x * CELL, y = cell.y * CELL;
    ctx.fillStyle = (cell.x + cell.y) % 2 ? '#f7e7ba' : '#f2dda6';
    ctx.fillRect(x, y, CELL, CELL);
    // Shells and pebbles scattered on the sand.
    const r = hash(cell.x, cell.y, game.seed);
    if (r > 0.72) {
      ctx.fillStyle = r > 0.9 ? '#ffb4a2' : '#e9c46a';
      ctx.beginPath();
      ctx.arc(x + 6 + r * 14, y + 7 + hash(cell.y, cell.x, 3) * 12, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Seaweed tufts near walls.
    if (r < 0.16) {
      ctx.strokeStyle = '#2a9d8f';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      const bx = x + 5 + r * 60, by = y + CELL - 4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(bx + i * 3, by);
        ctx.quadraticCurveTo(bx + i * 4 + Math.sin(now / 500 + cell.x) * 2, by - 6, bx + i * 5, by - 11);
        ctx.stroke();
      }
    }
  }
  // Flooded cells: translucent tide water with a shimmering edge.
  for (const cell of game.flooded) {
    const x = cell.x * CELL, y = cell.y * CELL;
    const grad = ctx.createLinearGradient(x, y, x, y + CELL);
    grad.addColorStop(0, 'rgba(17,138,178,0.55)');
    grad.addColorStop(1, 'rgba(7,59,76,0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, CELL, CELL);
    ctx.strokeStyle = 'rgba(190,242,255,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= CELL; i += 4) {
      const wy = y + 6 + Math.sin(now / 320 + (x + i) / 9) * 1.8;
      if (i === 0) ctx.moveTo(x + i, wy); else ctx.lineTo(x + i, wy);
    }
    ctx.stroke();
  }
  // The swimmer's breadcrumb trail of bubbles.
  ctx.fillStyle = 'rgba(17,138,178,0.35)';
  for (const cell of game.trail) {
    ctx.beginPath();
    ctx.arc(cell.x * CELL + CELL / 2, cell.y * CELL + CELL / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  drawGate(ctx, game, now);
  for (const pearl of game.pearls) if (!pearl.taken) drawPearl(ctx, pearl.cell, now);
  // Coral walls: thick rounded bars with a lighter crest and polyp dots.
  ctx.lineCap = 'round';
  for (const cell of maze.cells) {
    const x = cell.x * CELL, y = cell.y * CELL;
    const colour = CORAL[Math.floor(hash(cell.x, cell.y, 7) * CORAL.length)];
    const segments = [];
    if (cell.walls.n) segments.push([x, y, x + CELL, y]);
    if (cell.walls.w) segments.push([x, y, x, y + CELL]);
    if (cell.x === maze.cols - 1 && cell.walls.e) segments.push([x + CELL, y, x + CELL, y + CELL]);
    if (cell.y === maze.rows - 1 && cell.walls.s) segments.push([x, y + CELL, x + CELL, y + CELL]);
    for (const [x1, y1, x2, y2] of segments) {
      ctx.strokeStyle = '#c94f6d';
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = colour;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x1, y1 - 1); ctx.lineTo(x2, y2 - 1); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      ctx.beginPath(); ctx.arc(mx, my - 2, 1.7, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Click-to-swim target marker.
  if (game.clickTarget) {
    const cx = game.clickTarget.x * CELL + CELL / 2;
    const cy = game.clickTarget.y * CELL + CELL / 2;
    ctx.strokeStyle = '#118ab2';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 8 + Math.sin(now / 160) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const crab of game.crabs) drawCrab(ctx, crab, now);
  drawTurtle(ctx, game, now);
  // Soft vignette so the reef feels underwater at the edges.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(4,47,61,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function drawPearl(ctx, cell, now) {
  const cx = cell.x * CELL + CELL / 2;
  const cy = cell.y * CELL + CELL / 2 + Math.sin(now / 420 + cell.x * 2) * 2;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 15);
  glow.addColorStop(0, 'rgba(255,240,180,0.95)');
  glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
  // Open clam shell under the pearl.
  ctx.fillStyle = '#9d6bc9';
  ctx.beginPath(); ctx.ellipse(cx, cy + 6, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c39bd9';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 9, 4, 0, Math.PI, Math.PI * 2); ctx.fill();
  const ball = ctx.createRadialGradient(cx - 2, cy - 3, 1, cx, cy, 7);
  ball.addColorStop(0, '#ffffff');
  ball.addColorStop(0.6, '#ffe8f3');
  ball.addColorStop(1, '#f2a7c3');
  ctx.fillStyle = ball;
  ctx.beginPath(); ctx.arc(cx, cy, 6.4, 0, Math.PI * 2); ctx.fill();
}

function drawGate(ctx, game, now) {
  const cell = game.gate;
  const x = cell.x * CELL, y = cell.y * CELL;
  const open = game.pearls.every((p) => p.taken);
  // Lagoon pool.
  const pool = ctx.createRadialGradient(x + 13, y + 13, 2, x + 13, y + 13, 15);
  pool.addColorStop(0, open ? '#aef3e2' : '#7fc8bc');
  pool.addColorStop(1, open ? '#2ec4b6' : '#5aa79b');
  ctx.fillStyle = pool;
  roundedRect(ctx, x + 1, y + 1, CELL - 2, CELL - 2, 7);
  ctx.fill();
  // Golden arch.
  ctx.strokeStyle = open ? '#ffb703' : '#b08968';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x + 13, y + 16, 9.5, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 3.5, y + 16); ctx.lineTo(x + 3.5, y + 24);
  ctx.moveTo(x + 22.5, y + 16); ctx.lineTo(x + 22.5, y + 24);
  ctx.stroke();
  if (open) {
    // Sparkles spilling out of the open gate.
    ctx.fillStyle = '#fff3b0';
    for (let i = 0; i < 5; i++) {
      const a = now / 300 + i * 1.7;
      ctx.beginPath();
      ctx.arc(x + 13 + Math.cos(a) * 9, y + 12 + Math.sin(a * 1.3) * 7, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 11px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#073b4c';
    ctx.fillText('EXIT', x + 13, y + 12);
  } else {
    // Locked: a little padlock with the pearl count still needed.
    const left = game.pearls.filter((p) => !p.taken).length;
    ctx.fillStyle = '#6d4c41';
    roundedRect(ctx, x + 8, y + 12, 10, 8, 2);
    ctx.fill();
    ctx.strokeStyle = '#6d4c41';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + 13, y + 12, 4, Math.PI, 0); ctx.stroke();
    ctx.font = 'bold 10px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#073b4c';
    ctx.fillText(`${left} pearl${left > 1 ? 's' : ''}`, x + 13, y === 0 ? y + 24.5 : y + 9);
  }
}

function drawTurtle(ctx, game, now) {
  const px = game.player.px * CELL + CELL / 2;
  const py = game.player.py * CELL + CELL / 2;
  const angle = game.player.angle;
  const paddle = Math.sin(now / 130) * (game.player.moving ? 0.55 : 0.14);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  // Flippers.
  ctx.fillStyle = '#57a773';
  for (const [fx, fy, flip] of [[7, -10, 1], [7, 10, -1], [-8, -9, 1], [-8, 9, -1]]) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(flip * paddle * (fx > 0 ? 1 : -0.7));
    ctx.beginPath();
    ctx.ellipse(0, flip * 3.4, 6.4, 3.4, flip * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Head.
  ctx.fillStyle = '#74c69d';
  ctx.beginPath(); ctx.arc(13.5, 0, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#073b4c';
  ctx.beginPath(); ctx.arc(15.6, -2.1, 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(15.6, 2.1, 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,150,150,0.65)';
  ctx.beginPath(); ctx.arc(14.6, -3.8, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(14.6, 3.8, 1.7, 0, Math.PI * 2); ctx.fill();
  // Shell with a patterned dome.
  const shell = ctx.createRadialGradient(-2, -3, 2, 0, 0, 13);
  shell.addColorStop(0, '#95d5b2');
  shell.addColorStop(0.65, '#40916c');
  shell.addColorStop(1, '#1b4332');
  ctx.fillStyle = shell;
  ctx.beginPath(); ctx.ellipse(0, 0, 12.4, 10.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(216,243,220,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 0, 8.6, 7.2, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, 4.6, 3.8, 0, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 4.6, Math.sin(a) * 3.8);
    ctx.lineTo(Math.cos(a) * 8.6, Math.sin(a) * 7.2);
    ctx.stroke();
  }
  ctx.restore();
  if (game.player.invulnUntil > now) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px, py, 16 + Math.sin(now / 90) * 2, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawCrab(ctx, crab, now) {
  const px = crab.px * CELL + CELL / 2;
  const py = crab.py * CELL + CELL / 2;
  const wiggle = Math.sin(now / 110 + crab.phase) * 0.35;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(crab.angle);
  // Legs.
  ctx.strokeStyle = '#c1443c';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lx = -5 + i * 5;
      ctx.beginPath();
      ctx.moveTo(lx, side * 6);
      ctx.lineTo(lx - 3 + Math.sin(now / 90 + i * 2 + crab.phase) * 2, side * 12);
      ctx.stroke();
    }
  }
  // Claws, snapping.
  ctx.fillStyle = '#e4572e';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(10, side * 8);
    ctx.rotate(side * (0.5 + wiggle));
    ctx.beginPath(); ctx.ellipse(3.4, 0, 5.6, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7e7ba';
    ctx.beginPath(); ctx.ellipse(7.6, 0, 2.6, 1.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.restore();
  }
  // Body and grumpy eyes.
  const body = ctx.createRadialGradient(-2, -3, 2, 0, 0, 11);
  body.addColorStop(0, '#f2845c');
  body.addColorStop(1, '#c1443c');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 0, 10.6, 8.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8d2f28';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(6, -4.6); ctx.lineTo(9.4, -2.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, 4.6); ctx.lineTo(9.4, 2.4); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(7.6, -3.2, 2.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7.6, 3.2, 2.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#073b4c';
  ctx.beginPath(); ctx.arc(8.7, -3.2, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8.7, 3.2, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The side map: only explored cells are drawn, so it visibly fills in as
// Pip swims. Pearls and the gate appear once their cell has been seen.
export function drawMinimap(ctx, game, now) {
  const { maze } = game;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const cw = w / maze.cols, ch = h / maze.rows;
  ctx.fillStyle = '#06303e';
  ctx.fillRect(0, 0, w, h);
  for (const cell of maze.cells) {
    if (!game.explored.has(cell)) continue;
    const x = cell.x * cw, y = cell.y * ch;
    ctx.fillStyle = game.flooded.has(cell) ? '#118ab2' : '#f2dda6';
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = '#e85d75';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cw, y); }
    if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + ch); }
    if (cell.walls.e) { ctx.moveTo(x + cw, y); ctx.lineTo(x + cw, y + ch); }
    if (cell.walls.s) { ctx.moveTo(x, y + ch); ctx.lineTo(x + cw, y + ch); }
    ctx.stroke();
  }
  const dot = (cell, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(cell.x * cw + cw / 2, cell.y * ch + ch / 2, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const pearl of game.pearls) {
    if (!pearl.taken && game.explored.has(pearl.cell)) dot(pearl.cell, '#ff5d8f', 4 + Math.sin(now / 200) * 1.2);
  }
  if (game.explored.has(game.gate)) {
    dot(game.gate, '#ffb703', 5.5);
    ctx.fillStyle = '#073b4c';
    ctx.font = 'bold 9px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', game.gate.x * cw + cw / 2, game.gate.y * ch + ch / 2 + 3);
  }
  for (const crab of game.crabs) {
    if (game.explored.has(crab.cell)) dot(crab.cell, '#e4572e', 3.6);
  }
  // Pip, with a white ring so she is unmistakable.
  const px = game.player.px * cw + cw / 2;
  const py = game.player.py * ch + ch / 2;
  ctx.fillStyle = '#2a9d8f';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(px, py, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const pct = Math.round((game.explored.size / maze.cells.length) * 100);
  ctx.fillStyle = '#bfeef2';
  ctx.font = 'bold 12px Trebuchet MS, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}% charted`, w - 8, h - 8);
}
