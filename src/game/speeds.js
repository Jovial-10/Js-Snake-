// Game speeds. Speed only changes how long each move takes on screen; the
// rules are tick-based, so a run replays identically at any speed.
export const SPEEDS = [
  { id: 'slow', name: 'Slow', tickMs: 160 },
  { id: 'medium', name: 'Medium', tickMs: 125 },
  { id: 'fast', name: 'Fast', tickMs: 85 },
];

export const DEFAULT_SPEED = 'medium';

export function getSpeed(id) {
  return SPEEDS.find((s) => s.id === id) ?? SPEEDS.find((s) => s.id === DEFAULT_SPEED);
}

export const isSpeed = (id) => SPEEDS.some((s) => s.id === id);
