// Connects the canvas game controller to React: keyboard, swipes, resizing,
// and a `ui` snapshot the HUD and overlay render from.
import { useEffect, useRef, useState } from 'react';
import { createController } from '../game/controller.js';

const KEY_DIRS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
};

const SWIPE_MIN_PX = 24;

export function useSnakeGame(mode, { skin, speedId, inputBlocked = false, onModeKey, onSpeedKey } = {}) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const ctlRef = useRef(null);
  const [ui, setUi] = useState(null);

  // Latest values for listeners that are attached once.
  const live = useRef({});
  live.current = { ui, onModeKey, onSpeedKey, inputBlocked };

  useEffect(() => {
    const ctl = createController(canvasRef.current, { onChange: setUi });
    ctlRef.current = ctl;
    ctl.setMode(mode);
    ctl.run();

    const ro = new ResizeObserver(([entry]) => ctl.resize(entry.contentRect.width));
    ro.observe(stageRef.current);

    if (new URLSearchParams(location.search).has('debug')) window.snake = ctl;

    return () => {
      ctl.destroy();
      ro.disconnect();
    };
    // The controller lives for the page's lifetime; mode changes go through setMode below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ctlRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    if (skin) ctlRef.current?.setSkin(skin);
  }, [skin]);

  useEffect(() => {
    if (speedId) ctlRef.current?.setSpeed(speedId);
  }, [speedId]);

  // Keyboard
  useEffect(() => {
    function onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Leave keys alone while a panel is open or someone is typing a name.
      if (live.current.inputBlocked || e.target.closest?.('input, textarea, [role="dialog"]')) return;
      const ctl = ctlRef.current;
      const dir = KEY_DIRS[e.key];
      if (dir) {
        e.preventDefault();
        ctl.turn(dir);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault(); // also stops Space from "clicking" a focused button
        ctl.primary();
      } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        ctl.pause();
      } else if (/^[1-9]$/.test(e.key) && live.current.ui?.phase !== 'playing') {
        live.current.onModeKey?.(Number(e.key) - 1);
      } else if ((e.key === '[' || e.key === ']') && live.current.ui?.phase !== 'playing') {
        live.current.onSpeedKey?.(e.key === ']' ? 1 : -1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Pause when the tab is hidden so you don't come back to a crash.
  useEffect(() => {
    const onVis = () => document.hidden && ctlRef.current?.pause();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Swipes on the stage turn; a tap is the same as Space.
  const touch = useRef(null);
  const stageHandlers = {
    onTouchStart(e) {
      const t = e.changedTouches[0];
      touch.current = { x: t.clientX, y: t.clientY, turned: false };
    },
    onTouchMove(e) {
      // Turn as soon as the swipe is clear, not on finger-up: feels much snappier.
      // Re-anchoring after each turn lets one continuous swipe chain turns.
      const s = touch.current;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;
      s.x = t.clientX;
      s.y = t.clientY;
      s.turned = true;
      ctlRef.current.turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    },
    onTouchEnd(e) {
      const s = touch.current;
      touch.current = null;
      if (s && !s.turned && !e.target.closest('button, input, form, a')) {
        e.preventDefault(); // no ghost click afterwards
        ctlRef.current.primary();
      }
    },
  };

  const actions = {
    primary: () => ctlRef.current?.primary(),
    pause: () => ctlRef.current?.pause(),
    getRun: () => ctlRef.current?.getRun(),
  };

  return { canvasRef, stageRef, stageHandlers, ui, actions };
}
