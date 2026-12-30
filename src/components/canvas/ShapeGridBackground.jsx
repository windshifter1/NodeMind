import React, { useEffect, useRef } from 'react';

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Pan-synced line grid with a short hover trail.
 * Settings match the requested React Bits Shape Grid look
 * (direction none, no click cascade, trail 0.1s). Original canvas implementation.
 */
export default function ShapeGridBackground({ pan = { x: 0, y: 0 }, zoom = 1, paused = false }) {
  const canvasRef = useRef(null);
  const trailRef = useRef([]);
  const pointerRef = useRef(null);
  const rafRef = useRef(0);
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  panRef.current = pan;
  zoomRef.current = zoom;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const cell = 40;
    const trailMs = 100;
    const reduced = prefersReducedMotion();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const onMove = (e) => {
      if (reduced || paused) return;
      const rect = canvas.getBoundingClientRect();
      const point = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        t: performance.now(),
      };
      pointerRef.current = point;
      trailRef.current.push(point);
      if (trailRef.current.length > 24) trailRef.current.shift();
    };
    const host = canvas.parentElement;
    host?.addEventListener('pointermove', onMove);

    let hidden = typeof document !== 'undefined' && document.hidden;
    const onVis = () => {
      hidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);

    const lineColor = () => {
      const styles = getComputedStyle(document.documentElement);
      return styles.getPropertyValue('--nm-grid-line').trim() || '#79746C';
    };

    const worldCell = (screenX, screenY) => {
      const z = zoomRef.current || 1;
      const panNow = panRef.current || { x: 0, y: 0 };
      const wx = (screenX - panNow.x) / z;
      const wy = (screenY - panNow.y) / z;
      return {
        gx: Math.floor(wx / cell),
        gy: Math.floor(wy / cell),
      };
    };

    const drawGrid = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      const z = zoomRef.current || 1;
      const step = cell * z;
      if (step < 6) return step;
      const panNow = panRef.current || { x: 0, y: 0 };
      const ox = ((panNow.x % step) + step) % step;
      const oy = ((panNow.y % step) + step) % step;
      ctx.strokeStyle = lineColor();
      ctx.globalAlpha = paused ? 0.12 : 0.22;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = ox; x <= w; x += step) {
        ctx.moveTo(Math.round(x) + 0.5, 0);
        ctx.lineTo(Math.round(x) + 0.5, h);
      }
      for (let y = oy; y <= h; y += step) {
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(w, Math.round(y) + 0.5);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      return step;
    };

    if (paused || reduced) {
      drawGrid();
      const id = window.setInterval(drawGrid, 250);
      return () => {
        ro.disconnect();
        host?.removeEventListener('pointermove', onMove);
        document.removeEventListener('visibilitychange', onVis);
        window.clearInterval(id);
      };
    }

    const draw = (time) => {
      if (hidden) {
        rafRef.current = requestAnimationFrame(draw);
        return;
      }
      const step = drawGrid();
      const z = zoomRef.current || 1;
      const panNow = panRef.current || { x: 0, y: 0 };
      trailRef.current = trailRef.current.filter((p) => time - p.t < trailMs + 80);
      const seen = new Set();
      trailRef.current.forEach((p) => {
        const age = (time - p.t) / (trailMs + 80);
        const alpha = (1 - age) * 0.32;
        if (alpha <= 0.02) return;
        const { gx, gy } = worldCell(p.x, p.y);
        const key = `${gx}:${gy}`;
        if (seen.has(key)) return;
        seen.add(key);
        const left = gx * cell * z + panNow.x;
        const top = gy * cell * z + panNow.y;
        ctx.strokeStyle = lineColor();
        ctx.globalAlpha = alpha;
        ctx.strokeRect(left + 1, top + 1, Math.max(2, step - 2), Math.max(2, step - 2));
      });
      const hover = pointerRef.current;
      if (hover && time - hover.t < 400) {
        const { gx, gy } = worldCell(hover.x, hover.y);
        const left = gx * cell * z + panNow.x;
        const top = gy * cell * z + panNow.y;
        ctx.strokeStyle = lineColor();
        ctx.globalAlpha = 0.38;
        ctx.strokeRect(left + 1, top + 1, Math.max(2, step - 2), Math.max(2, step - 2));
      }
      ctx.globalAlpha = 1;
      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);

    return () => {
      ro.disconnect();
      host?.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      cancelAnimationFrame(rafRef.current);
    };
  }, [paused]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-0" aria-hidden />;
}
