import React from 'react';
import { Paintbrush, StickyNote } from 'lucide-react';

export default function LayerSwitcher({ layer = 'nodes', onChange, className = '' }) {
  const draw = layer === 'draw';
  return (
    <div
      className={`pointer-events-auto flex overflow-hidden rounded-lg border border-nm-border bg-nm-panel shadow-lg ${className}`.trim()}
      role="group"
      aria-label="Canvas layer"
      data-layer-switcher
    >
      <button
        type="button"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium ${
          !draw ? '' : 'text-nm-text-secondary hover:bg-nm-hover'
        }`}
        style={!draw ? { background: 'var(--nm-accent)', color: 'var(--nm-accent-ink)' } : undefined}
        aria-pressed={!draw}
        onClick={() => onChange?.('nodes')}
      >
        <StickyNote size={14} strokeWidth={1.75} />
        Nodes
      </button>
      <button
        type="button"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium ${
          draw ? '' : 'text-nm-text-secondary hover:bg-nm-hover'
        }`}
        style={draw ? { background: 'var(--nm-accent)', color: 'var(--nm-accent-ink)' } : undefined}
        aria-pressed={draw}
        onClick={() => onChange?.('draw')}
      >
        <Paintbrush size={14} strokeWidth={1.75} />
        Draw
      </button>
    </div>
  );
}
