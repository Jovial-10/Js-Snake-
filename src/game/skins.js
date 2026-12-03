// Snake looks: a base color plus a pattern. Pure functions, shared by the game
// renderer and the customize preview.

export const SNAKE_COLORS = [
  { id: 'mint', name: 'Mint', hex: '#5ee08a' },
  { id: 'sky', name: 'Sky', hex: '#4fc3ff' },
  { id: 'violet', name: 'Violet', hex: '#a78bfa' },
  { id: 'amber', name: 'Amber', hex: '#ffb547' },
  { id: 'rose', name: 'Rose', hex: '#ff6b9a' },
  { id: 'frost', name: 'Frost', hex: '#dfe7ff' },
];

export const PATTERNS = [
  { id: 'solid', name: 'Solid' },
  { id: 'fade', name: 'Fade' },
  { id: 'stripes', name: 'Stripes' },
  { id: 'scales', name: 'Scales' },
  { id: 'rainbow', name: 'Rainbow' },
];

export const DEFAULT_SKIN = { color: 'mint', pattern: 'solid' };

// Accept anything (e.g. old or hand-edited localStorage) and return a valid skin.
export function normalizeSkin(skin) {
  const color = SNAKE_COLORS.some((c) => c.id === skin?.color) ? skin.color : DEFAULT_SKIN.color;
  const pattern = PATTERNS.some((p) => p.id === skin?.pattern) ? skin.pattern : DEFAULT_SKIN.pattern;
  return { color, pattern };
}

export function baseHex(skin) {
  return (SNAKE_COLORS.find((c) => c.id === skin.color) ?? SNAKE_COLORS[0]).hex;
}

// Head is a lighter tint of the base so it always stands out.
export function headColor(skin) {
  if (skin.pattern === 'rainbow') return '#ffffff';
  return mix(baseHex(skin), '#ffffff', 0.45);
}

// Color for body segment i (1 = right behind the head) of a snake of length n.
// `accent` is an optional second color for detail pixels.
export function segmentStyle(skin, i, n) {
  const base = baseHex(skin);
  switch (skin.pattern) {
    case 'fade':
      return { fill: mix(base, '#0b101c', Math.min(0.7, (i / Math.max(1, n - 1)) * 0.7)), accent: null };
    case 'stripes':
      return { fill: Math.floor((i - 1) / 2) % 2 ? mix(base, '#0b101c', 0.45) : base, accent: null };
    case 'scales':
      return { fill: base, accent: mix(base, '#0b101c', 0.4) };
    case 'rainbow':
      return { fill: `hsl(${(i * 22 + 130) % 360} 85% 62%)`, accent: null };
    default:
      return { fill: base, accent: null };
  }
}

export function mix(a, b, t) {
  const pa = rgb(a);
  const pb = rgb(b);
  const out = pa.map((v, k) => Math.round(v + (pb[k] - v) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function rgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
