/**
 * CSS `corner-shape: squircle` is superellipse exponent 4.
 * These paths draw the same corner on SVG and canvas, where border-radius stays circular.
 */

const EXPONENT = 4;
const STEPS = 10;

function cornerPoint(cx, cy, radius, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const px = cx + Math.sign(c || 1) * Math.abs(c) ** (2 / EXPONENT) * radius;
  const py = cy + Math.sign(s || 1) * Math.abs(s) ** (2 / EXPONENT) * radius;
  return [px, py];
}

function cornerPoints(cx, cy, radius, start, end) {
  const points = [];
  for (let i = 0; i <= STEPS; i += 1) {
    const angle = start + ((end - start) * i) / STEPS;
    points.push(cornerPoint(cx, cy, radius, angle));
  }
  return points;
}

export function squircleRadius(radius, scale = 1) {
  return Math.max(0, radius * scale);
}

export function readCornerScale() {
  if (typeof document === 'undefined') return 1;
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--nm-corner').trim();
  const scale = Number.parseFloat(raw);
  return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

export function squircleRectPoints(x, y, w, h, radius) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  if (r === 0) {
    return [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ];
  }
  return [
    ...cornerPoints(x + w - r, y + r, r, -Math.PI / 2, 0),
    ...cornerPoints(x + w - r, y + h - r, r, 0, Math.PI / 2).slice(1),
    ...cornerPoints(x + r, y + h - r, r, Math.PI / 2, Math.PI).slice(1),
    ...cornerPoints(x + r, y + r, r, Math.PI, (Math.PI * 3) / 2).slice(1),
  ];
}

export function squircleRectPath(x, y, w, h, radius) {
  const points = squircleRectPoints(x, y, w, h, radius);
  return `${points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point[0].toFixed(3)} ${point[1].toFixed(3)}`).join('')}Z`;
}

export function traceSquircleRect(ctx, x, y, w, h, radius) {
  const points = squircleRectPoints(x, y, w, h, radius);
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}
