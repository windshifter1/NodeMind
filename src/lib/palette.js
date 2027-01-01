/**
 * Live palette for the current light and dark parts.
 * Defaults match tokens.css. The /dev colour lab writes overrides here.
 */

const STORAGE_KEY = 'noded-dev-palette-v3';

export const PALETTE_PARTS = {
  light: [
    { id: 'sidebar', label: 'Sidebar', value: '#B6C3BA' },
    { id: 'canvas', label: 'Canvas', value: '#F4F5F4' },
    { id: 'nodes', label: 'Nodes', value: '#B6C3BA' },
    { id: 'text', label: 'Text', value: '#2C442C' },
    { id: 'accent', label: 'Accent', value: '#7A3B4E' },
    { id: 'panels', label: 'Panels', value: '#FFFFFF' },
    { id: 'grid', label: 'Grid', value: '#365143' },
  ],
  dark: [
    { id: 'sidebar', label: 'Sidebar', value: '#121A16' },
    { id: 'canvas', label: 'Canvas', value: '#16201B' },
    { id: 'nodes', label: 'Nodes', value: '#202E27' },
    { id: 'text', label: 'Text', value: '#E6D8BC' },
    { id: 'accent', label: 'Accent', value: '#C86D51' },
    { id: 'panels', label: 'Panels', value: '#1C2822' },
    { id: 'grid', label: 'Grid', value: '#FFFFFF' },
  ],
};

const WIRE = { light: '#8F9E96', dark: '#5C7367' };
const NODE_BORDER = { light: '#A3B3AA', dark: '#31443A' };

const APPLIED_TOKENS = [
  '--nm-page',
  '--nm-sidebar',
  '--nm-canvas',
  '--nm-node-bg',
  '--nm-text',
  '--nm-text-secondary',
  '--nm-text-muted',
  '--nm-text-faint',
  '--nm-text-subtle',
  '--nm-label',
  '--nm-canvas-ink',
  '--nm-option-text',
  '--nm-tooltip-text',
  '--nm-terminal-text',
  '--nm-accent',
  '--nm-accent-ink',
  '--nm-edge',
  '--nm-edge-pending',
  '--nm-elevated',
  '--nm-panel',
  '--nm-chrome',
  '--nm-header',
  '--nm-input',
  '--nm-option',
  '--nm-tooltip',
  '--nm-terminal-bg',
  '--nm-bin',
  '--nm-grid-line',
  '--nm-grid-hover',
  '--nm-base',
  '--nm-node-border',
];

const listeners = new Set();

function defaultsFor(theme) {
  return Object.fromEntries(PALETTE_PARTS[theme].map((part) => [part.id, part.value]));
}

export function defaultPalette() {
  return { light: defaultsFor('light'), dark: defaultsFor('dark') };
}

export function normalizeHex(input) {
  let hex = String(input || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.replace(/./g, (ch) => ch + ch);
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return `#${hex.toUpperCase()}`;
}

function hexToRgb(hex) {
  const value = normalizeHex(hex) || '#000000';
  const n = parseInt(value.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

export function mixHex(baseHex, targetHex, amount) {
  const a = hexToRgb(baseHex);
  const b = hexToRgb(targetHex);
  const t = Math.max(0, Math.min(1, amount));
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}

export function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex);
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0)) / 6;
  else if (max === gg) h = ((bb - rr) / d + 2) / 6;
  else h = ((rr - gg) / d + 4) / 6;
  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToHex(h, s, l) {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  if (ss === 0) {
    const v = ll * 255;
    return rgbToHex(v, v, v);
  }
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
  const p = 2 * ll - q;
  const hue = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  const hk = hh / 360;
  return rgbToHex(hue(hk + 1 / 3) * 255, hue(hk) * 255, hue(hk - 1 / 3) * 255);
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lin = (channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(a, b) {
  const left = relativeLuminance(a);
  const right = relativeLuminance(b);
  const hi = Math.max(left, right);
  const lo = Math.min(left, right);
  return (hi + 0.05) / (lo + 0.05);
}

function readStoredPalette() {
  const base = defaultPalette();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    for (const theme of ['light', 'dark']) {
      for (const part of PALETTE_PARTS[theme]) {
        const next = normalizeHex(parsed?.[theme]?.[part.id]);
        if (next) base[theme][part.id] = next;
      }
    }
  } catch {
    /* ignore */
  }
  return base;
}

let palette = typeof localStorage === 'undefined' ? defaultPalette() : readStoredPalette();

export function getPalette() {
  return palette;
}

export function paletteColour(theme, part) {
  const key = theme === 'dark' ? 'dark' : 'light';
  return palette[key][part] || defaultPalette()[key][part];
}

function activeTheme() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function setToken(name, value) {
  document.documentElement.style.setProperty(name, value);
}

export function applyPalette(theme = activeTheme()) {
  if (typeof document === 'undefined') return;
  const colours = palette[theme === 'dark' ? 'dark' : 'light'];
  const text = colours.text;
  const canvas = colours.canvas;
  setToken('--nm-base', colours.nodes);
  setToken('--nm-page', colours.sidebar);
  setToken('--nm-sidebar', colours.sidebar);
  setToken('--nm-canvas', canvas);
  setToken('--nm-node-bg', colours.nodes);
  setToken('--nm-text', text);
  setToken('--nm-canvas-ink', text);
  setToken('--nm-option-text', text);
  setToken('--nm-tooltip-text', text);
  setToken('--nm-terminal-text', text);
  setToken('--nm-text-secondary', mixHex(text, canvas, 0.18));
  setToken('--nm-text-muted', mixHex(text, canvas, 0.32));
  setToken('--nm-text-faint', mixHex(text, canvas, 0.4));
  setToken('--nm-text-subtle', mixHex(text, canvas, 0.48));
  setToken('--nm-label', mixHex(text, canvas, 0.32));
  setToken('--nm-accent', colours.accent);
  setToken('--nm-accent-ink', contrastRatio(colours.accent, '#1C2420') >= contrastRatio(colours.accent, '#F4EFE4') ? '#1C2420' : '#F4EFE4');
  setToken('--nm-edge', WIRE[theme === 'dark' ? 'dark' : 'light']);
  setToken('--nm-edge-pending', colours.accent);
  setToken('--nm-node-border', NODE_BORDER[theme === 'dark' ? 'dark' : 'light']);
  setToken('--nm-elevated', colours.panels);
  setToken('--nm-panel', colours.panels);
  setToken('--nm-chrome', colours.panels);
  setToken('--nm-header', mixHex(colours.panels, colours.sidebar, 0.45));
  setToken('--nm-input', colours.panels);
  setToken('--nm-option', colours.panels);
  setToken('--nm-tooltip', colours.panels);
  setToken('--nm-terminal-bg', colours.panels);
  setToken('--nm-bin', colours.panels);
  setToken('--nm-grid-line', colours.grid);
  setToken('--nm-grid-hover', colours.grid);
  document.documentElement.setAttribute('data-palette', String(Date.now()));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', colours.sidebar);
}

function emit() {
  listeners.forEach((listener) => listener(palette));
}

export function subscribePalette(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setPaletteColour(theme, part, hex) {
  const next = normalizeHex(hex);
  const key = theme === 'dark' ? 'dark' : 'light';
  if (!next || !palette[key] || !(part in palette[key])) return palette;
  palette = {
    ...palette,
    [key]: { ...palette[key], [part]: next },
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(palette));
  } catch {
    /* ignore */
  }
  applyPalette(activeTheme());
  emit();
  return palette;
}

export function resetPalette() {
  palette = defaultPalette();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (typeof document !== 'undefined') {
    APPLIED_TOKENS.forEach((name) => document.documentElement.style.removeProperty(name));
    document.documentElement.setAttribute('data-palette', String(Date.now()));
  }
  applyPalette(activeTheme());
  emit();
  return palette;
}
