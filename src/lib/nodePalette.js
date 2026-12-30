/** Parchment palette anchors (60 / 30 / 10) — shade math for nodes. */

export const PARCHMENT_CANVAS = '#CBC5BB';
export const PARCHMENT_FRAME = '#ABA59B';
export const PARCHMENT_STRONG = '#79746C';

export const NODE_DEFAULT_FILL = PARCHMENT_FRAME;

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
  if (h.length !== 6) return { r: 171, g: 165, b: 155 };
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
  if (node && typeof node.color === 'string' && node.color.startsWith('#')) return node.color;
  return NODE_DEFAULT_FILL;
}
