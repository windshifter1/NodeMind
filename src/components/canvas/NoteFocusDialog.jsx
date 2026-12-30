import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import LiveMarkdownEditor from './LiveMarkdownEditor';
import {
  ensureNoteMarkdown,
  joinNoteMarkdown,
  splitNoteMarkdown,
  syncTitleIntoMarkdown,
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
  }, [node?.id, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !node) return null;
  const parts = splitNoteMarkdown(draft, displayNodeTitle(node));

  const persist = (content, title) => {
    setDraft(content);
    onSave?.(node.id, { content, title });
  };

  return (
    <div
      className="nm-note-focus"
      role="dialog"
      aria-modal="true"
      aria-label="Maximise note"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <header className="nm-note-focus__head">
        {isNoteNode(node) ? (
          <input
            value={parts.title}
            onChange={(e) => persist(syncTitleIntoMarkdown(draft, e.target.value), e.target.value)}
            aria-label="Note title"
            className="nm-note-title nm-note-focus__title"
          />
        ) : (
          <h2 className="nm-note-focus__title">{parts.title}</h2>
        )}
        <button type="button" onClick={onClose} className="nm-dialog-close" title="Close">
          <X size={16} strokeWidth={1.75} />
        </button>
      </header>
      <div className="nm-note-focus__body">
        {isNoteNode(node) ? (
          <LiveMarkdownEditor
            value={parts.body}
            autoFocus
            onChange={(body) => persist(joinNoteMarkdown(parts.title, body), parts.title)}
          />
        ) : (
          <textarea
            value={draft}
            onChange={(e) => persist(e.target.value, parts.title)}
            className="nm-note-focus__plain"
          />
        )}
      </div>
    </div>
  );
}
