// Canvas drawing. Reads game state; never changes it.
import { DIRS } from './engine.js';
import { ghostBodies } from './modes/echo.js';

const COLORS = {
  tileA: '#141a23',
  tileB: '#171e28',
  snake: '#5ee08a',
  head: '#b6ffcb',
  eye: '#0e1116',
  food: '#ff5d73',
  ghosts: ['#7aa2ff', '#c792ea', '#ffcb6b', '#89ddff', '#f78c6c'],
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize(cssSize) {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);
  }

  function draw(state, now) {
    const px = canvas.width;
    const cell = px / state.size;
    ctx.clearRect(0, 0, px, px);

    // Board
    for (let y = 0; y < state.size; y++) {
      for (let x = 0; x < state.size; x++) {
        ctx.fillStyle = (x + y) % 2 ? COLORS.tileA : COLORS.tileB;
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }

    // Echo ghosts
    if (state.mode.id === 'echo') {
      const { interval } = state.mode.config;
      for (const ghost of ghostBodies(state)) drawGhost(ghost, Math.floor(ghost.born / interval), cell, now);
    }

    // Food (gentle pulse)
    if (state.food) {
      const pulse = 1 + Math.sin(now / 180) * 0.08;
      const r = cell * 0.32 * pulse;
      ctx.fillStyle = COLORS.food;
      ctx.shadowColor = COLORS.food;
      ctx.shadowBlur = cell * 0.6;
      circle((state.food.x + 0.5) * cell, (state.food.y + 0.5) * cell, r);
      ctx.shadowBlur = 0;
    }

    // Snake
    const n = state.snake.length;
    state.snake.forEach((c, i) => {
      ctx.globalAlpha = state.over && !state.won ? 0.55 : 1;
      ctx.fillStyle = i === 0 ? COLORS.head : COLORS.snake;
      const shrink = i === 0 ? 0.06 : 0.1 + (i / n) * 0.08;
      roundRect(c.x * cell + cell * shrink, c.y * cell + cell * shrink, cell * (1 - 2 * shrink), cell * 0.22);
    });
    ctx.globalAlpha = 1;
    drawEyes(state, cell);
  }

  function drawGhost(ghost, index, cell, now) {
    // Color by spawn order so a ghost keeps its color as older ones drop off.
    const color = COLORS.ghosts[index % COLORS.ghosts.length];
    // Inactive ghosts blink faintly so you can see one is about to wake up.
    ctx.globalAlpha = ghost.active ? 0.42 : 0.12 + 0.1 * Math.abs(Math.sin(now / 90));
    ctx.fillStyle = color;
    ghost.cells.forEach((c, i) => {
      const s = i === 0 ? 0.08 : 0.16;
      roundRect(c.x * cell + cell * s, c.y * cell + cell * s, cell * (1 - 2 * s), cell * 0.25);
    });
    ctx.globalAlpha = 1;
  }

  function drawEyes(state, cell) {
    const h = state.snake[0];
    const d = DIRS[state.dir];
    const cx = (h.x + 0.5) * cell;
    const cy = (h.y + 0.5) * cell;
    // Perpendicular offset for the two eyes, pushed forward in the heading.
    const px = -d.y;
    const py = d.x;
    ctx.fillStyle = COLORS.eye;
    for (const side of [-1, 1]) {
      circle(cx + d.x * cell * 0.15 + px * side * cell * 0.18, cy + d.y * cell * 0.15 + py * side * cell * 0.18, cell * 0.07);
    }
  }

  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRect(x, y, size, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, r);
    ctx.fill();
  }

  return { draw, resize };
}
