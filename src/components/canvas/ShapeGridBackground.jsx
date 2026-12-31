import React, { useEffect, useState } from 'react';
import ShapeGrid from './ShapeGrid';

export const WORLD_CELL = 80;
export const CANVAS_EDGE_FADE = 0.25;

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

const playedWorkspaces = new Set();
let introSerial = 0;

function isDarkTheme() {
  if (typeof document === 'undefined') return false;
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

function readGridColors() {
  const dark = isDarkTheme();
  return {
    line: readToken('--nm-grid-line', dark ? '#ffffff' : '#365143'),
    hover: readToken('--nm-grid-hover', dark ? '#ffffff' : '#365143'),
    idle: dark ? 0.05 : 0.08,
    paused: dark ? 0.03 : 0.04,
  };
}

/**
 * Pan-synced React Bits Shape Grid.
 * Keeps the pointer glow and trail. The intro pulse and ripples play once
 * when the page loads and once when a workspace is first opened.
 */
export default function ShapeGridBackground({
  pan = { x: 0, y: 0 },
  zoom = 1,
  paused = false,
  workspaceId = '',
}) {
  const [colors, setColors] = useState(readGridColors);
  const reduced = prefersReducedMotion();
  const z = zoom || 1;
  const [introRun, setIntroRun] = useState(0);

  useEffect(() => {
    if (reduced) {
      setIntroRun(0);
      return undefined;
    }
    if (!workspaceId || playedWorkspaces.has(workspaceId)) {
      setIntroRun(0);
      return undefined;
    }
    playedWorkspaces.add(workspaceId);
    const claimedAt = Date.now();
    introSerial += 1;
    setIntroRun(introSerial);
    const timer = window.setTimeout(() => setIntroRun(0), 1400);
    return () => {
      window.clearTimeout(timer);
      // A mount that ends before the ripple can paint must not consume the one allowed play.
      if (Date.now() - claimedAt < 80) playedWorkspaces.delete(workspaceId);
    };
  }, [workspaceId, reduced]);

  useEffect(() => {
    if (!introRun) return undefined;
    const timer = window.setTimeout(() => setIntroRun(0), 1400);
    return () => window.clearTimeout(timer);
  }, [introRun]);

  useEffect(() => {
    const sync = () => setColors(readGridColors());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-a11y-contrast', 'data-palette'],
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
      lineColor={hexToRgba(colors.line, paused ? colors.paused : colors.idle)}
      hoverColor={colors.hover}
      hoverFillColor={colors.hover}
      fillOpacity={0.15}
      radius={1.5}
      trail={0.1}
      glow={0.35}
      fade={CANVAS_EDGE_FADE}
      clickCascade={false}
      intro={introRun > 0 && !reduced}
      introKey={String(introRun)}
      paused={paused || reduced}
      offsetX={-(pan?.x || 0)}
      offsetY={-(pan?.y || 0)}
    />
  );
}
