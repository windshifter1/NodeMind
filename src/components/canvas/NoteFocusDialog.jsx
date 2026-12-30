import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ensureNoteMarkdown,
  renderNoteMarkdown,
  splitNoteMarkdown,
} from '@/lib/markdownNote';
import { displayNodeTitle, isNoteNode } from '@/lib/nodeTypes';

export default function NoteFocusDialog({ node, open, onClose, onSave }) {
  const [draft, setDraft] = useState('');
  useEffect(() => {
    if (node && open) {
      setDraft(
        isNoteNode(node) ? ensureNoteMarkdown(node.content, displayNodeTitle(node)) : node.content || ''
      );
    }
  }, [node, open]);
  if (!open || !node) return null;
  const parts = splitNoteMarkdown(draft, displayNodeTitle(node));
  return (
    <div className="nm-dialog-root" role="dialog" aria-modal="true" aria-label="Maximise note">
      <div className="nm-dialog-overlay" onClick={onClose} />
      <div
        className="nm-dialog-panel flex max-h-[90vh] w-[min(56rem,94vw)] flex-col"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="nm-dialog-head">
          <h2>{parts.title}</h2>
          <div className="flex-1" />
          <button type="button" onClick={onClose} className="nm-dialog-close" title="Close">
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden p-4 md:grid-cols-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="min-h-[16rem] w-full resize-none rounded-lg border border-nm-border bg-nm-input p-3 font-mono text-sm text-nm-text outline-none"
          />
          <div className="min-h-[16rem] overflow-auto rounded-lg border border-nm-border p-3">
            <h1 className="nm-note-title">{parts.title}</h1>
            <hr className="nm-note-rule" />
            <div
              className="nm-note-md"
              dangerouslySetInnerHTML={{ __html: renderNoteMarkdown(parts.body) }}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-nm-border px-4 py-3">
          <button type="button" className="nm-settings-segmented__btn" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="nm-settings-segmented__btn"
            onClick={() => {
              onSave?.(node.id, { content: draft, title: parts.title });
              onClose?.();
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
