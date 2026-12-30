/** Parchment palette anchors (60 / 30 / 10), lightened 30% from the original set. */

export const PARCHMENT_CANVAS = '#DBD6CF';
export const PARCHMENT_FRAME = '#C4C0B9';
export const PARCHMENT_STRONG = '#A19E98';

export const NODE_DEFAULT_FILL = PARCHMENT_FRAME;

const LEGACY_PARCHMENT = {
  '#aba59b': PARCHMENT_FRAME,
  '#cbc5bb': PARCHMENT_CANVAS,
  '#79746c': PARCHMENT_STRONG,
};

export function resolveParchmentColor(hex) {
  if (typeof hex !== 'string') return hex;
  return LEGACY_PARCHMENT[hex.trim().toLowerCase()] || hex;
}

export const NODE_MIN_W = 140;
export const NODE_MIN_H = 88;
export const NODE_MAX_W = 1600;
export const NODE_MAX_H = 1200;

export function clampNodeWidth(w) {
  const n = Number(w);
  if (!Number.isFinite(n)) return NODE_MIN_W;
  return Math.min(NODE_MAX_W, Math.max(NODE_MIN_W, Math.round(n)));
}

export function clampNodeHeight(h) {
  const n = Number(h);
  if (!Number.isFinite(n)) return NODE_MIN_H;
  return Math.min(NODE_MAX_H, Math.max(NODE_MIN_H, Math.round(n)));
}

export function optionalNodeSize(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return { r: 196, g: 192, b: 185 };
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function mixHex(baseHex, targetHex, amount) {
  const a = hexToRgb(baseHex);
  const b = hexToRgb(targetHex);
  const t = Math.max(0, Math.min(1, amount));
  return rgbToHex(
    a.r + (b.r - a.r) * t,
    a.g + (b.g - a.g) * t,
    a.b + (b.b - a.b) * t
  );
}

/** Darken fill toward parchment strong for borders/sockets (same family as frame→strong). */
export function nodeChromeShades(fillHex = NODE_DEFAULT_FILL) {
  const fill = typeof fillHex === 'string' && fillHex.startsWith('#') ? fillHex : NODE_DEFAULT_FILL;
  return {
    fill,
    border: mixHex(fill, PARCHMENT_STRONG, 0.55),
    socket: mixHex(fill, PARCHMENT_STRONG, 0.72),
  };
}

export function nodeFillColor(node) {
  if (node && typeof node.color === 'string' && node.color.startsWith('#')) {
    return resolveParchmentColor(node.color);
  }
  return NODE_DEFAULT_FILL;
}
