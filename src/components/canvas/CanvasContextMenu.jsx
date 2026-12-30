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
      className="nm-context-menu"
      style={{ left: x, top: y }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="nm-context-menu__item"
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
          className="nm-context-menu__item"
          onClick={() => setOtherOpen((v) => !v)}
        >
          <Shapes size={15} />
          <span className="nm-context-menu__label">Add other node</span>
          <ChevronRight size={14} />
        </button>
        {otherOpen ? (
          <div className="nm-context-menu nm-context-menu__flyout max-h-72 overflow-auto">
            {others.map((item) => (
              <button
                key={item.id}
                type="button"
                className="nm-context-menu__item"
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
        className="nm-context-menu__item"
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
