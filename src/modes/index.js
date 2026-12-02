// Register modes here. Adding a mode = write a mode object, add it to MODES.
import { classic } from './classic.js';
import { echo } from './echo.js';
import { shift } from './shift.js';

export const MODES = [classic, echo, shift];

export function getMode(id) {
  return MODES.find((m) => m.id === id) ?? classic;
}
