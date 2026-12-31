import { paletteColour } from './palette.js';

/** Palette anchors: lighter green, sand, and sage emphasis. */

export const PARCHMENT_CANVAS = '#365143';
export const PARCHMENT_FRAME = '#E6D8BC';
export const PARCHMENT_STRONG = '#9AB1A5';

export const NODE_FILL_LIGHT = PARCHMENT_CANVAS;
export const NODE_FILL_DARK = PARCHMENT_FRAME;
export const NODE_DEFAULT_FILL = NODE_FILL_LIGHT;

const LEGACY_PARCHMENT = {
  '#aba59b': PARCHMENT_FRAME,
  '#cbc5bb': PARCHMENT_CANVAS,
  '#79746c': PARCHMENT_STRONG,
  '#c4c0b9': PARCHMENT_FRAME,
  '#dbd6cf': PARCHMENT_CANVAS,
  '#a19e98': PARCHMENT_STRONG,
};

const THEME_NODE_FILLS = new Set([
  NODE_FILL_LIGHT.toLowerCase(),
  NODE_FILL_DARK.toLowerCase(),
  '#273a30',
  ...Object.keys(LEGACY_PARCHMENT),
]);

export function readNodeTheme() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function defaultNodeFill(theme = readNodeTheme()) {
  return paletteColour(theme, 'nodes');
}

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
  if (h.length !== 6) return { r: 230, g: 216, b: 188 };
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

/** Mix fill toward the emphasis colour for borders and sockets. */
export function nodeChromeShades(fillHex = NODE_DEFAULT_FILL) {
  const fill = typeof fillHex === 'string' && fillHex.startsWith('#') ? fillHex : NODE_DEFAULT_FILL;
  return {
    fill,
    border: mixHex(fill, paletteColour(readNodeTheme(), 'accent'), 0.55),
    socket: mixHex(fill, paletteColour(readNodeTheme(), 'accent'), 0.72),
  };
}

export function nodeFillColor(node, theme = readNodeTheme()) {
  const raw = node && typeof node.color === 'string' ? node.color.trim() : '';
  if (!raw.startsWith('#')) return defaultNodeFill(theme);
  const key = raw.toLowerCase();
  if (THEME_NODE_FILLS.has(key)) return defaultNodeFill(theme);
  return resolveParchmentColor(raw);
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lin = (channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Ink that stays readable on a node fill, independent of the app theme. */
export function nodeInk(fillHex = defaultNodeFill()) {
  const fill = typeof fillHex === 'string' && fillHex.startsWith('#') ? fillHex : defaultNodeFill();
  const darkFill = relativeLuminance(fill) < 0.36;
  return darkFill
    ? {
        text: paletteColour('dark', 'text'),
        secondary: mixHex(paletteColour('dark', 'text'), fill, 0.18),
        muted: mixHex(paletteColour('dark', 'text'), fill, 0.28),
        faint: mixHex(paletteColour('dark', 'text'), fill, 0.36),
        hover: `color-mix(in srgb, ${paletteColour('dark', 'text')} 12%, transparent)`,
        input: `color-mix(in srgb, ${paletteColour('dark', 'text')} 10%, transparent)`,
        border: `color-mix(in srgb, ${paletteColour('dark', 'text')} 28%, transparent)`,
      }
    : {
        text: paletteColour('light', 'text'),
        secondary: mixHex(paletteColour('light', 'text'), fill, 0.18),
        muted: mixHex(paletteColour('light', 'text'), fill, 0.28),
        faint: mixHex(paletteColour('light', 'text'), fill, 0.36),
        hover: `color-mix(in srgb, ${paletteColour('light', 'text')} 10%, transparent)`,
        input: `color-mix(in srgb, #ffffff 42%, ${paletteColour('light', 'panels')})`,
        border: `color-mix(in srgb, ${paletteColour('light', 'text')} 24%, transparent)`,
      };
}
