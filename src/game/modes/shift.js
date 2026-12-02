// Shift: every food you eat turns the whole board a quarter turn clockwise.
// The arrow keys stay tied to the board, not the screen, so "up" always means
// "toward the board's top edge" wherever that edge has rotated to.
// Rotation is purely visual; the renderer reads `modeState.turns`.
export const shift = {
  id: 'shift',
  name: 'Shift',
  tagline: 'Every bite turns the world.',
  accent: '#ffb547',
  rules: [
    'Each orb rotates the board a quarter turn.',
    'Your keys stay tied to the board, not the screen.',
    'The glowing edge marks the board\u2019s true top.',
  ],

  init(state) {
    state.modeState = { turns: 0 };
  },

  onEat(state) {
    state.modeState.turns += 1; // never wraps, so CSS can animate forward forever
  },
};
