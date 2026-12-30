import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, FilePlus, Search, Shapes } from 'lucide-react';
import { typesForCategory } from '@/lib/nodeTypes';

export default function CanvasContextMenu({
  open,
  x = 0,
  y = 0,
  onClose,
  onAddNote,
  onAddKind,
  onSearch,
}) {
  const [otherOpen, setOtherOpen] = useState(false);
  useEffect(() => {
    if (!open) setOtherOpen(false);
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    const onDown = (e) => {
      if (e.target?.closest?.('[data-canvas-context-menu]')) return;
      onClose?.();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [open, onClose]);

  if (!open) return null;
  const others = [
    { id: 'reroute', label: 'Reroute' },
    ...typesForCategory('advanced').map((t) => ({ id: t.id, label: t.label })),
  ];

  return createPortal(
    <div
      data-canvas-context-menu
      className="fixed z-[90] min-w-[12.5rem] rounded-lg border border-nm-border bg-nm-panel py-1 shadow-lg"
      style={{ left: x, top: y }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-nm-text hover:bg-nm-hover"
        onClick={() => {
          onAddNote?.();
          onClose?.();
        }}
      >
        <FilePlus size={15} />
        Add note
      </button>
      <div className="relative">
        <button
          type="button"
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-nm-text hover:bg-nm-hover"
          onClick={() => setOtherOpen((v) => !v)}
        >
          <Shapes size={15} />
          <span className="flex-1">Add other node</span>
          <ChevronRight size={14} />
        </button>
        {otherOpen ? (
          <div className="absolute left-full top-0 ml-1 max-h-72 min-w-[11rem] overflow-auto rounded-lg border border-nm-border bg-nm-panel py-1 shadow-lg">
            {others.map((item) => (
              <button
                key={item.id}
                type="button"
                className="block w-full px-3 py-1.5 text-left text-sm text-nm-text hover:bg-nm-hover"
                onClick={() => {
                  onAddKind?.(item.id);
                  onClose?.();
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-nm-text hover:bg-nm-hover"
        onClick={() => {
          onSearch?.();
          onClose?.();
        }}
      >
        <Search size={15} />
        Search nodes
      </button>
    </div>,
    document.body
  );
}
