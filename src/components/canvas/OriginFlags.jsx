import React, { useMemo } from 'react';
import { nodeSizeForLayout } from '@/lib/canvasConstants';

function edgeSide(left, top, right, bottom, viewport) {
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const dx = cx - viewport.w / 2;
  const dy = cy - viewport.h / 2;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'top' : 'bottom';
}

export default function OriginFlags({ nodes, originId, pan, zoom, viewport, onPanTo }) {
  const flags = useMemo(() => {
    if (!originId || !viewport?.w) return [];
    const node = (nodes || []).find((n) => n.id === originId);
    if (!node) return [];
    const size = nodeSizeForLayout(node);
    const left = node.x * zoom + pan.x;
    const top = node.y * zoom + pan.y;
    const right = left + size.width * zoom;
    const bottom = top + size.height * zoom;
    const visible = right > 8 && bottom > 8 && left < viewport.w - 8 && top < viewport.h - 8;
    if (visible) return [];
    return [
      {
        id: node.id,
        side: edgeSide(left, top, right, bottom, viewport),
        title: node.title || 'Origin',
      },
    ];
  }, [nodes, originId, pan, zoom, viewport]);

  if (!flags.length) return null;
  return (
    <>
      {flags.map((flag) => {
        const style =
          flag.side === 'left'
            ? { left: 0, top: '42%' }
            : flag.side === 'right'
              ? { right: 0, top: '42%' }
              : flag.side === 'top'
                ? { top: 48, left: '46%' }
                : { bottom: 72, left: '46%' };
        return (
          <button
            key={flag.id}
            type="button"
            className="absolute z-[40] max-w-[9rem] truncate rounded-md border border-nm-border bg-nm-panel px-2 py-1 text-xs text-nm-text shadow"
            style={style}
            onClick={() => onPanTo?.(flag.id)}
            title="Pan to origin"
          >
            {flag.title}
          </button>
        );
      })}
    </>
  );
}
