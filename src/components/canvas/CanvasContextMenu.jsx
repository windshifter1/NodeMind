import React from 'react';
import { FilePlus, Search, Shapes } from 'lucide-react';
import { typesForCategory } from '@/lib/nodeTypes';
import {
  AnchoredContextMenu,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '@/ui';

export default function CanvasContextMenu({
  open,
  x = 0,
  y = 0,
  onClose,
  onAddNote,
  onAddKind,
  onSearch,
}) {
  if (!open) return null;
  const others = [
    { id: 'reroute', label: 'Reroute' },
    ...typesForCategory('advanced').map((t) => ({ id: t.id, label: t.label })),
  ];

  return (
    <AnchoredContextMenu open={open} x={x} y={y} onClose={onClose} data-canvas-context-menu>
      <ContextMenuItem
        onClick={() => {
          onAddNote?.();
          onClose?.();
        }}
      >
        <FilePlus size={15} />
        Add note
      </ContextMenuItem>
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <Shapes size={15} />
          <span className="nm-context-menu__label">Add other node</span>
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="nm-context-menu__flyout max-h-72 overflow-auto">
          {others.map((item) => (
            <ContextMenuItem
              key={item.id}
              onClick={() => {
                onAddKind?.(item.id);
                onClose?.();
              }}
            >
              {item.label}
            </ContextMenuItem>
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuItem
        onClick={() => {
          onSearch?.();
          onClose?.();
        }}
      >
        <Search size={15} />
        Search nodes
      </ContextMenuItem>
    </AnchoredContextMenu>
  );
}
