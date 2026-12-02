// Canvas drawing. Reads game state, never changes it.
//
// Smooth movement: the game moves in whole cells 8 times a second, but we draw
// at 60fps. `alpha` (0..1) is how far we are between the previous tick and the
// current one, so the head glides into its new cell and the tail glides out.
import { DIRS } from './engine.js';
import { ghostBodies } from './modes/echo.js';

export const PALETTE = {
  boardTop: '#121a2b',
  boardBottom: '#0b101c',
  grid: 'rgba(255,255,255,0.035)',
  head: '#c9ffd9',
  tail: '#2fb36a',
  eye: '#08110c',
  food: '#ff5d7a',
  danger: '#ff5d7a',
  ghosts: ['#9aa8ff', '#e08bff', '#6fe3ff', '#ffc46b', '#ff8fb1'],
};

// Overshoots a little past 1, then settles. Clamped: at t=0 float error can dip below 0.
export const easeOutBack = (t) => Math.max(0, 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpPt = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let particles = [];
  let ripples = [];
  let lastNow = 0;
  let foodBornAt = 0;
  let lastFoodKey = '';

  function resize(cssSize) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);
  }

  // Effects are in board units (cells), so they survive canvas resizes.
  function burst(cell, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 2 + Math.random() * 3;
      particles.push({
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0,
        max: 0.45 + Math.random() * 0.25,
        size: 0.08 + Math.random() * 0.08,
        color,
      });
    }
  }

  function ripple(cell, color) {
    ripples.push({ x: cell.x + 0.5, y: cell.y + 0.5, t: 0, color });
  }

  function clearEffects() {
    particles = [];
    ripples = [];
  }

  function draw(game, { alpha = 1, prevSnake = null, now = 0, deathAt = 0 } = {}) {
    const dt = lastNow ? Math.min((now - lastNow) / 1000, 0.05) : 0;
    lastNow = now;
    const px = canvas.width;
    const cell = px / game.size;

    drawBoard(game.size, cell, px);

    if (game.mode.id === 'echo') drawGhosts(game, cell, alpha, now);

    drawFood(game, cell, now);

    const deadFor = deathAt ? (now - deathAt) / 1000 : 0;
    const points = bodyPath(game.snake, prevSnake, game.over ? 1 : alpha);
    drawSnake(points, cell, game, deadFor);

    drawEffects(cell, dt);
  }

  function drawBoard(size, cell, px) {
    const g = ctx.createLinearGradient(0, 0, 0, px);
    g.addColorStop(0, PALETTE.boardTop);
    g.addColorStop(1, PALETTE.boardBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, px, px);

    ctx.fillStyle = PALETTE.grid;
    const r = Math.max(1, cell * 0.06);
    for (let y = 1; y < size; y++) {
      for (let x = 1; x < size; x++) {
        ctx.beginPath();
        ctx.arc(x * cell, y * cell, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawFood(game, cell, now) {
    if (!game.food) return;
    const key = `${game.food.x},${game.food.y}`;
    if (key !== lastFoodKey) {
      lastFoodKey = key;
      foodBornAt = now;
    }
    const grow = Math.min(1, Math.max(0, (now - foodBornAt) / 280));
    const scale = easeOutBack(grow);
    const cx = (game.food.x + 0.5) * cell;
    const cy = (game.food.y + 0.5) * cell;

    // Halo
    const pulse = (Math.sin(now / 260) + 1) / 2;
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * (0.9 + pulse * 0.25) * scale);
    halo.addColorStop(0, 'rgba(255,93,122,0.35)');
    halo.addColorStop(1, 'rgba(255,93,122,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - cell * 1.3, cy - cell * 1.3, cell * 2.6, cell * 2.6);

    // Orb with a highlight
    const r = cell * 0.3 * scale;
    const orb = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
    orb.addColorStop(0, '#ffd0da');
    orb.addColorStop(0.35, PALETTE.food);
    orb.addColorStop(1, '#d13a5a');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0, r), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSnake(points, cell, game, deadFor) {
    const n = points.length;
    const width = cell * 0.68;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Soft glow under the whole body
    ctx.save();
    ctx.shadowColor = 'rgba(94,224,138,0.55)';
    ctx.shadowBlur = cell * 0.8;
    ctx.strokeStyle = 'rgba(94,224,138,0.25)';
    ctx.lineWidth = width;
    strokePath(points, cell);
    ctx.restore();

    // Body: one short stroke per segment so the color can fade head -> tail
    const dying = game.over && !game.won;
    for (let i = n - 1; i > 0; i--) {
      const t = i / Math.max(1, n - 1);
      ctx.strokeStyle = mix(PALETTE.head, PALETTE.tail, Math.min(1, t * 1.2));
      if (dying) ctx.strokeStyle = deathColor(ctx.strokeStyle, deadFor);
      ctx.lineWidth = width * (1 - t * 0.28);
      ctx.beginPath();
      ctx.moveTo((points[i].x + 0.5) * cell, (points[i].y + 0.5) * cell);
      ctx.lineTo((points[i - 1].x + 0.5) * cell, (points[i - 1].y + 0.5) * cell);
      ctx.stroke();
    }

    // Head + eyes
    const h = points[0];
    const hx = (h.x + 0.5) * cell;
    const hy = (h.y + 0.5) * cell;
    ctx.fillStyle = dying ? deathColor(PALETTE.head, deadFor) : PALETTE.head;
    ctx.beginPath();
    ctx.arc(hx, hy, width * 0.56, 0, Math.PI * 2);
    ctx.fill();

    const d = DIRS[game.dir];
    const sx = -d.y;
    const sy = d.x;
    ctx.fillStyle = PALETTE.eye;
    for (const side of [-1, 1]) {
      const ex = hx + d.x * cell * 0.14 + sx * side * cell * 0.17;
      const ey = hy + d.y * cell * 0.14 + sy * side * cell * 0.17;
      ctx.beginPath();
      if (dying) {
        // X eyes
        const k = cell * 0.06;
        ctx.strokeStyle = PALETTE.eye;
        ctx.lineWidth = cell * 0.04;
        ctx.moveTo(ex - k, ey - k);
        ctx.lineTo(ex + k, ey + k);
        ctx.moveTo(ex + k, ey - k);
        ctx.lineTo(ex - k, ey + k);
        ctx.stroke();
      } else {
        ctx.arc(ex, ey, cell * 0.075, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawGhosts(game, cell, alpha, now) {
    const { interval } = game.mode.config;
    const history = game.modeState.history;
    for (const ghost of ghostBodies(game)) {
      const color = PALETTE.ghosts[Math.floor(ghost.born / interval) % PALETTE.ghosts.length];
      const prev = ghost.age > 0 ? history[ghost.age - 1] : null;
      const points = bodyPath(ghost.cells, prev, game.over ? 1 : alpha);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = cell * 0.5;
      if (ghost.active) {
        ctx.globalAlpha = 0.38;
        ctx.shadowColor = color;
        ctx.shadowBlur = cell * 0.6;
      } else {
        // Waking up: faint and flickering, dashed outline
        ctx.globalAlpha = 0.15 + 0.15 * Math.abs(Math.sin(now / 110));
        ctx.setLineDash([cell * 0.18, cell * 0.22]);
        ctx.lineWidth = cell * 0.35;
      }
      strokePath(points, cell);
      ctx.restore();
    }
  }

  function drawEffects(cell, dt) {
    particles = particles.filter((p) => (p.life += dt) < p.max);
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.9;
      p.vy *= 0.9;
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * cell, p.y * cell, p.size * cell, 0, Math.PI * 2);
      ctx.fill();
    }
    ripples = ripples.filter((r) => (r.t += dt) < 0.7);
    for (const r of ripples) {
      const k = r.t / 0.7;
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = cell * 0.12 * (1 - k);
      ctx.beginPath();
      ctx.arc(r.x * cell, r.y * cell, cell * (0.4 + k * 2.4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function strokePath(points, cell) {
    ctx.beginPath();
    points.forEach((p, i) => {
      const x = (p.x + 0.5) * cell;
      const y = (p.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (points.length === 1) ctx.lineTo((points[0].x + 0.5) * cell + 0.01, (points[0].y + 0.5) * cell);
    ctx.stroke();
  }

  return { resize, draw, burst, ripple, clearEffects };
}

// The shape of a snake partway between two ticks: the head is between its old
// and new cell, the middle sits on whole cells, and the tail trails behind.
export function bodyPath(cur, prev, alpha) {
  if (!prev || alpha >= 1) return cur;
  const n = cur.length;
  const head = lerpPt(prev[0], cur[0], alpha);
  const path = [head, ...cur.slice(1)];
  const leftCell = prev[n - 1]; // undefined when the snake just grew
  if (leftCell) path.push(lerpPt(leftCell, cur[n - 1], alpha));
  return path;
}

function mix(a, b, t) {
  const pa = hex(a);
  const pb = hex(b);
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

function hex(c) {
  if (c.startsWith('rgb')) return c.match(/\d+/g).map(Number);
  const v = parseInt(c.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function deathColor(color, deadFor) {
  // Flash red, then settle into a dim grey-red.
  const flash = Math.max(0, 1 - deadFor / 0.35);
  const base = mix(color, '#5a3a44', 0.75);
  return mix(base, PALETTE.danger, flash);
}
