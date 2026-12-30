import React, { useState, useEffect } from 'react';
import { Flag, Pin, X } from 'lucide-react';
import OptionHelpRow from './OptionHelpRow';
import { emitTutorial } from '@/lib/tutorialEvents';
import { nodeTags } from '@/lib/nodeTags';
import { isNoteNode } from '@/lib/nodeTypes';
import { NODE_DEFAULT_FILL, resolveParchmentColor } from '@/lib/nodePalette';

const COLORS = [
  '#C4C0B9', '#DBD6CF', '#A19E98', '#AE8E80',
  '#97A38C', '#8D97A2', '#A28D97', '#849780',
  '#AD9770', '#8D8A85',
];

const PIN_HELP =
  'Pinned nodes stay in their current position when using Auto Organise or Auto Organise Selected. Other connected nodes will reorganise around them.';

export default function NodeEditDialog({
  node,
  open,
  onClose,
  onSave,
  onDelete,
  originId = null,
}) {
  const [color, setColor] = useState(NODE_DEFAULT_FILL);
  const [pinned, setPinned] = useState(false);
  const [origin, setOrigin] = useState(false);
  const [tagsText, setTagsText] = useState('');

  useEffect(() => {
    if (node) {
      setColor(resolveParchmentColor(node.color || NODE_DEFAULT_FILL));
      setPinned(!!node.pinned);
      setOrigin(originId === node.id);
      setTagsText(nodeTags(node).join(', '));
    }
  }, [node, originId]);

  if (!open || !node) return null;

  const close = () => {
    emitTutorial('node.edit.close');
    onClose();
  };

  const save = () => {
    const tags = tagsText
      .split(/[,\s]+/)
      .map((tag) => tag.replace(/^#/, '').trim().toLowerCase())
      .filter(Boolean);
    onSave(node.id, { color, pinned, origin, tags });
    close();
  };

  return (
    <div className="nm-dialog-root">
      <div className="nm-dialog-overlay" onClick={close} />
      <div
        className="nm-dialog-panel max-w-sm"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="nm-dialog-head">
          <h2>Edit node</h2>
          <div className="flex-1" />
          <button type="button" onClick={close} className="nm-dialog-close" title="Close">
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-4 sm:px-5 py-4">
          <OptionHelpRow
            icon={Pin}
            label="Pin node position"
            selected={pinned}
            onToggle={() => setPinned((value) => !value)}
            helpText={PIN_HELP}
            ariaLabel={pinned ? 'Unpin node position' : 'Pin node position'}
          />
          <OptionHelpRow
            icon={Flag}
            label="Origin flag"
            selected={origin}
            onToggle={() => setOrigin((value) => !value)}
            helpText="Show a screen-edge flag when this node is off-screen, so you can jump back to it."
            ariaLabel={origin ? 'Clear origin' : 'Set as origin'}
          />

          {isNoteNode(node) ? (
            <>
              <label className="mt-4 block text-sm font-medium text-nm-label" htmlFor="node-tags">
                Tags
              </label>
              <input
                id="node-tags"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="lore, mechanics"
                className="mt-2 mb-2 w-full rounded-md border border-nm-border bg-nm-input px-2 py-1.5 text-sm text-nm-text outline-none"
              />
            </>
          ) : null}

          <label className="mt-4 block text-sm font-medium text-nm-label">Card colour</label>
          <div className="flex flex-wrap gap-2 mt-2 mb-5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className="h-8 w-8 rounded-full border-2 shadow-sm transition-transform"
                style={{
                  backgroundColor: c,
                  borderColor: color === c ? 'var(--nm-accent)' : 'var(--nm-border-strong)',
                  transform: color === c ? 'scale(1.12)' : 'none',
                }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onDelete(node.id);
                close();
              }}
              className="text-sm font-medium text-red-500 transition hover:text-red-400"
            >
              Delete node
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={close}
                className="rounded-lg px-4 py-2 text-sm font-medium text-nm-text-faint transition hover:bg-nm-hover hover:text-nm-text"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={save}
                className="rounded-lg px-4 py-2 text-sm font-medium text-nm-accent-ink transition active:scale-95"
                style={{ backgroundColor: 'var(--nm-accent)', color: 'var(--nm-accent-ink)' }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
