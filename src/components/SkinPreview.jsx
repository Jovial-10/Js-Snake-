import { useEffect, useRef } from 'react';
import { createRenderer } from '../game/render.js';

// A tiny live board where a sample snake loops around, drawn by the real
// renderer, so the preview always matches the game exactly.
const SIZE = 8;
const LOOP = (() => {
  // Clockwise ring of cells one square in from the edge.
  const cells = [];
  for (let x = 1; x <= 6; x++) cells.push({ x, y: 1 });
  for (let y = 2; y <= 6; y++) cells.push({ x: 6, y });
  for (let x = 5; x >= 1; x--) cells.push({ x, y: 6 });
  for (let y = 5; y >= 2; y--) cells.push({ x: 1, y });
  return cells;
})();
const LENGTH = 11;

function dirBetween(a, b) {
  if (b.x > a.x) return 'right';
  if (b.x < a.x) return 'left';
  return b.y > a.y ? 'down' : 'up';
}

export default function SkinPreview({ skin }) {
  const canvasRef = useRef(null);
  const rendererRef = useRef(null);

  useEffect(() => {
    const renderer = createRenderer(canvasRef.current);
    rendererRef.current = renderer;
    renderer.resize(canvasRef.current.clientWidth);
    let raf;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const step = Math.floor(now / 140);
      const at = (k) => LOOP[((step - k) % LOOP.length + LOOP.length) % LOOP.length];
      const snake = Array.from({ length: LENGTH }, (_, k) => at(k));
      const fake = {
        size: SIZE,
        snake,
        dir: dirBetween(at(1), at(0)),
        food: { x: 3, y: 3 + (Math.floor(step / LOOP.length) % 2) },
        mode: { id: 'preview' },
        over: false,
        won: false,
      };
      renderer.draw(fake, { now });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    rendererRef.current?.setSkin(skin);
  }, [skin]);

  return <canvas ref={canvasRef} className="skin-preview" aria-label="Snake preview" />;
}
