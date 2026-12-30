import React, { useEffect, useState } from 'react';
import ShapeGrid from './ShapeGrid';

export const WORLD_CELL = 80;
export const CANVAS_EDGE_FADE = 0.5;

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readToken(name, fallback) {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function hexToRgba(color, alpha) {
  const raw = String(color || '').trim();
  let hex = raw.replace(/^#/, '');
  if (hex.length === 3 || hex.length === 4) hex = hex.replace(/./g, '$&$&');
  hex = hex.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(hex)) return raw;
  const value = parseInt(hex, 16);
  const r = value >> 16;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function readGridColors() {
  return {
    line: readToken('--nm-grid-line', '#a19e98'),
    hover: readToken('--nm-grid-hover', '#a19e98'),
  };
}

/**
 * Pan-synced React Bits Shape Grid.
 * Keeps the library glow, trail, and vignette; product settings stay
 * direction none, no click cascade, trail 0.1s.
 */
export default function ShapeGridBackground({ pan = { x: 0, y: 0 }, zoom = 1, paused = false }) {
  const [colors, setColors] = useState(readGridColors);
  const reduced = prefersReducedMotion();
  const z = zoom || 1;

  useEffect(() => {
    const sync = () => setColors(readGridColors());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-a11y-contrast'],
    });
    return () => observer.disconnect();
  }, []);

  return (
    <ShapeGrid
      className="pointer-events-none absolute inset-0 z-0"
      shape="square"
      cellSize={WORLD_CELL * z}
      lineWidth={1}
      direction="none"
      speed={0}
      lineColor={hexToRgba(colors.line, paused ? 0.12 : 0.28)}
      hoverColor={colors.hover}
      hoverFillColor={colors.hover}
      fillOpacity={0.15}
      radius={1.5}
      trail={0.1}
      glow={0.35}
      fade={CANVAS_EDGE_FADE}
      clickCascade={false}
      intro={!reduced}
      paused={paused || reduced}
      offsetX={-(pan?.x || 0)}
      offsetY={-(pan?.y || 0)}
    />
  );
}
