// Pixel-art canvas drawing. Reads game state, never changes it.
//
// Everything is drawn on a small low-resolution canvas (8 pixels per square),
// then scaled up with smoothing off so the pixels stay crisp. A blurred copy
// of the bright layer is added on top for the neon glow.
import { DIRS } from './engine.js';
import { ghostBodies } from './modes/echo.js';
import { DEFAULT_SKIN, headColor, segmentStyle, mix } from './skins.js';

export const CELL_PX = 8;

export const PALETTE = {
  tileA: '#0f1524',
  tileB: '#121a2b',
  eye: '#08110c',
  food: '#ff5d7a',
  foodLight: '#ffc2cf',
  foodDark: '#c23356',
  tongue: '#ff5d7a',
  danger: '#ff5d7a',
  dead: '#4a3540',
  ghosts: ['#9aa8ff', '#e08bff', '#6fe3ff', '#ffc46b', '#ff8fb1'],
};

// 8x8 food sprite. X = body, H = highlight, D = shadow.
const FOOD_SPRITE = [
  '..XXXX..',
  '.XHHXXX.',
  'XHHXXXXX',
  'XHXXXXXX',
  'XXXXXXXX',
  'XXXXXXDX',
  '.XXXXDD.',
  '..XXXX..',
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const board = document.createElement('canvas'); // static checkerboard
  const sprites = document.createElement('canvas'); // everything that moves
  const glow = document.createElement('canvas'); // tiny copy, blurred when scaled up
  const sctx = sprites.getContext('2d');
  const gctx = glow.getContext('2d');

  let res = 0;
  let cssSize = 0;
  let skin = DEFAULT_SKIN;
  let particles = [];
  let ripples = [];
  let lastNow = 0;
  let foodKey = '';
  let foodBornAt = 0;

  function setSkin(next) {
    skin = next;
  }

  function resize(size) {
    cssSize = size;
    fitCanvas();
  }

  // Backing store is a whole multiple of the low-res board, so every game
  // pixel maps to the same number of screen pixels.
  function fitCanvas() {
    if (!res || !cssSize) return;
    const dpr = window.devicePixelRatio || 1;
    const k = Math.max(1, Math.round((cssSize * dpr) / res));
    if (canvas.width !== res * k) {
      canvas.width = res * k;
      canvas.height = res * k;
    }
  }

  function ensureSize(size) {
    if (res === size * CELL_PX) return;
    res = size * CELL_PX;
    sprites.width = sprites.height = res;
    glow.width = glow.height = res / 4;
    board.width = board.height = res;
    const bctx = board.getContext('2d');
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        bctx.fillStyle = (x + y) % 2 ? PALETTE.tileA : PALETTE.tileB;
        bctx.fillRect(x * CELL_PX, y * CELL_PX, CELL_PX, CELL_PX);
      }
    }
    fitCanvas();
  }

  // Effects are in board squares, so they don't depend on canvas size.
  function burst(cell, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 2.5 + Math.random() * 3;
      particles.push({
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0,
        max: 0.35 + Math.random() * 0.25,
        color,
      });
    }
  }

  function ripple(cell, color) {
    ripples.push({ x: cell.x, y: cell.y, t: 0, color });
  }

  function clearEffects() {
    particles = [];
    ripples = [];
  }

  function draw(game, { now = 0, deathAt = 0 } = {}) {
    ensureSize(game.size);
    const dt = lastNow ? Math.min((now - lastNow) / 1000, 0.05) : 0;
    lastNow = now;

    sctx.clearRect(0, 0, res, res);
    if (game.mode.id === 'echo') drawGhosts(game, now);
    drawFood(game, now);
    drawSnake(game, now, deathAt ? (now - deathAt) / 1000 : 0);
    drawEffects(dt);

    // Compose: board, glow, crisp sprites.
    const W = canvas.width;
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(board, 0, 0, W, W);

    gctx.clearRect(0, 0, glow.width, glow.height);
    gctx.imageSmoothingEnabled = true;
    gctx.drawImage(sprites, 0, 0, glow.width, glow.height);
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.7 + 0.1 * Math.sin(now / 300);
    ctx.drawImage(glow, 0, 0, W, W);
    // A second, wider and fainter halo
    ctx.globalAlpha = 0.35;
    ctx.drawImage(glow, -W * 0.015, -W * 0.015, W * 1.03, W * 1.03);

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprites, 0, 0, W, W);
  }

  // ---- Snake ----
  function drawSnake(game, now, deadFor) {
    const snake = game.snake;
    const n = snake.length;
    const dying = game.over && !game.won;
    const tint = (c) => (dying ? deathColor(c, deadFor) : c);

    // Tail first so the head draws on top.
    for (let i = n - 1; i >= 1; i--) {
      const { fill, accent } = segmentStyle(skin, i, n);
      block(snake[i], tint(fill));
      bridge(snake[i], snake[i - 1], tint(fill));
      if (accent) {
        // Scales: two darker pixels, alternating sides per segment.
        const o = i % 2 ? [2, 2, 5, 5] : [5, 2, 2, 5];
        px(snake[i].x * CELL_PX + o[0], snake[i].y * CELL_PX + o[1], tint(accent));
        px(snake[i].x * CELL_PX + o[2], snake[i].y * CELL_PX + o[3], tint(accent));
      }
    }

    // Head: a full 8x8 square with the corners clipped.
    const h = snake[0];
    const hx = h.x * CELL_PX;
    const hy = h.y * CELL_PX;
    sctx.fillStyle = tint(headColor(skin));
    sctx.fillRect(hx + 1, hy, 6, 8);
    sctx.fillRect(hx, hy + 1, 8, 6);

    drawFace(game, hx, hy, now, dying);
  }

  function drawFace(game, hx, hy, now, dying) {
    const d = DIRS[game.dir];
    // Eyes sit on the side of the head facing forward.
    let eyes;
    if (d.x === 1) eyes = [[5, 2], [5, 5]];
    else if (d.x === -1) eyes = [[2, 2], [2, 5]];
    else if (d.y === -1) eyes = [[2, 2], [5, 2]];
    else eyes = [[2, 5], [5, 5]];
    for (const [ex, ey] of eyes) {
      if (dying) {
        // X eyes: 3x3 pixel crosses
        for (const [dx, dy] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) px(hx + ex + dx, hy + ey + dy, PALETTE.eye);
      } else {
        px(hx + ex, hy + ey, PALETTE.eye);
      }
    }
    // Tongue flicks out now and then.
    if (!game.over && now % 1600 < 180) {
      sctx.fillStyle = PALETTE.tongue;
      if (d.x) sctx.fillRect(d.x > 0 ? hx + 8 : hx - 2, hy + 3, 2, 2);
      else sctx.fillRect(hx + 3, d.y > 0 ? hy + 8 : hy - 2, 2, 2);
    }
  }

  // 6x6 body square inset by one pixel.
  function block(c, color) {
    sctx.fillStyle = color;
    sctx.fillRect(c.x * CELL_PX + 1, c.y * CELL_PX + 1, 6, 6);
  }

  // A narrower 4-pixel joint across the gap between neighboring squares, so
  // the body reads as a chain of segments rather than one pipe.
  function bridge(a, b, color) {
    sctx.fillStyle = color;
    if (a.y === b.y) {
      const x = Math.min(a.x, b.x) * CELL_PX + 7;
      sctx.fillRect(x, a.y * CELL_PX + 2, 2, 4);
    } else {
      const y = Math.min(a.y, b.y) * CELL_PX + 7;
      sctx.fillRect(a.x * CELL_PX + 2, y, 4, 2);
    }
  }

  function px(x, y, color) {
    sctx.fillStyle = color;
    sctx.fillRect(x, y, 1, 1);
  }

  // ---- Food ----
  function drawFood(game, now) {
    if (!game.food) return;
    const key = `${game.food.x},${game.food.y}`;
    if (key !== foodKey) {
      foodKey = key;
      foodBornAt = now;
    }
    const fx = game.food.x * CELL_PX;
    const fy = game.food.y * CELL_PX;
    if (now - foodBornAt < 90) {
      // Pop-in: a small 4x4 seed first, then the full sprite.
      sctx.fillStyle = PALETTE.food;
      sctx.fillRect(fx + 2, fy + 2, 4, 4);
      return;
    }
    const colors = { X: PALETTE.food, H: PALETTE.foodLight, D: PALETTE.foodDark };
    FOOD_SPRITE.forEach((row, y) => {
      for (let x = 0; x < 8; x++) {
        const c = colors[row[x]];
        if (c) px(fx + x, fy + y, c);
      }
    });
  }

  // ---- Echo ghosts ----
  function drawGhosts(game, now) {
    const { interval } = game.mode.config;
    for (const ghost of ghostBodies(game)) {
      const color = PALETTE.ghosts[Math.floor(ghost.born / interval) % PALETTE.ghosts.length];
      if (ghost.active) {
        sctx.globalAlpha = 0.45;
        ghost.cells.forEach((c, i) => {
          block(c, color);
          if (i > 0) bridge(c, ghost.cells[i - 1], color);
        });
      } else {
        // Waking up: hollow, flickering outlines.
        sctx.globalAlpha = 0.25 + 0.25 * Math.abs(Math.sin(now / 110));
        sctx.strokeStyle = color;
        sctx.lineWidth = 1;
        for (const c of ghost.cells) sctx.strokeRect(c.x * CELL_PX + 1.5, c.y * CELL_PX + 1.5, 5, 5);
      }
      sctx.globalAlpha = 1;
    }
  }

  // ---- Particles & ripples ----
  function drawEffects(dt) {
    particles = particles.filter((p) => (p.life += dt) < p.max);
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.88;
      p.vy *= 0.88;
      sctx.globalAlpha = 1 - p.life / p.max;
      sctx.fillStyle = p.color;
      sctx.fillRect(Math.round(p.x * CELL_PX), Math.round(p.y * CELL_PX), 1, 1);
    }
    // Ripples grow as square pixel rings, one ring per frame-step.
    ripples = ripples.filter((r) => (r.t += dt) < 0.6);
    for (const r of ripples) {
      const k = r.t / 0.6;
      const grow = Math.round(k * 2.5 * CELL_PX);
      sctx.globalAlpha = 1 - k;
      sctx.strokeStyle = r.color;
      sctx.lineWidth = 1;
      sctx.strokeRect(r.x * CELL_PX - grow + 0.5, r.y * CELL_PX - grow + 0.5, CELL_PX + grow * 2 - 1, CELL_PX + grow * 2 - 1);
    }
    sctx.globalAlpha = 1;
  }

  return { resize, draw, burst, ripple, clearEffects, setSkin };
}

// Flash red, then settle into a dim grey-red.
function deathColor(color, deadFor) {
  const hex = color.startsWith('#') ? color : '#888888';
  const flash = Math.max(0, 1 - deadFor / 0.35);
  return mix(mix(hex, PALETTE.dead, 0.7), PALETTE.danger, flash);
}
