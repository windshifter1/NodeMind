import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import LiveMarkdownEditor from './LiveMarkdownEditor';
import NoteContextMenu from './NoteContextMenu';
import {
  ensureNoteMarkdown,
  joinNoteMarkdown,
  setMarkdownTaskChecked,
  splitNoteMarkdown,
  syncTitleIntoMarkdown,
} from '@/lib/markdownNote';
import NoteMarkdown from './NoteMarkdown';
import { handleEnclosedPairKeyDown, rangeFromSelection } from '@/lib/noteEditActions';
import { displayNodeTitle, isNoteNode } from '@/lib/nodeTypes';
import { nodeFillColor, nodeInk } from '@/lib/nodePalette';

export default function NoteFocusDialog({ node, open, onClose, onSave }) {
  const [draft, setDraft] = useState('');
  const [titleDraft, setTitleDraft] = useState('');
  const [editingBody, setEditingBody] = useState(false);
  const [menu, setMenu] = useState(null);
  const titleRef = useRef(null);

  useEffect(() => {
    if (node && open) {
      const next = isNoteNode(node)
        ? ensureNoteMarkdown(node.content, displayNodeTitle(node))
        : node.content || '';
      setDraft(next);
      setTitleDraft(isNoteNode(node) ? splitNoteMarkdown(next, displayNodeTitle(node)).title : displayNodeTitle(node));
      setEditingBody(false);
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

  useEffect(() => {
    if (!open || !isNoteNode(node)) return undefined;
    const id = requestAnimationFrame(() => {
      const el = titleRef.current;
      if (!el) return;
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
    return () => cancelAnimationFrame(id);
  }, [open, node?.id]);

  if (!open || !node) return null;
  const parts = splitNoteMarkdown(draft, displayNodeTitle(node));
  const note = isNoteNode(node);

  const persist = (content, title) => {
    setDraft(content);
    onSave?.(node.id, { content, title });
  };

  const commitTitle = (value) => {
    setTitleDraft(value);
    const title = value.trim() || 'Text';
    persist(syncTitleIntoMarkdown(draft, title), title);
  };

  const fill = node ? nodeFillColor(node) : undefined;
  const ink = fill ? nodeInk(fill) : null;

  return (
    <div
      className="nm-note-focus"
      role="dialog"
      aria-modal="true"
      aria-label="Maximise note"
      style={
        fill && ink
          ? {
              '--nm-focus-paper': fill,
              '--nm-focus-ink': ink.text,
              '--nm-text': ink.text,
              '--nm-text-muted': ink.muted,
              background: fill,
              color: ink.text,
            }
          : undefined
      }
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        if (!note) return;
        e.preventDefault();
        e.stopPropagation();
        const onTitle = !!e.target?.closest?.('.nm-note-focus__title');
        setMenu({ x: e.clientX, y: e.clientY, kind: onTitle ? 'title' : 'body' });
      }}
    >
      <button type="button" onClick={onClose} className="nm-note-focus__close" title="Close" aria-label="Close">
        <X size={16} strokeWidth={1.75} />
      </button>
      <article className="nm-note-focus__page">
        {note ? (
          <input
            ref={titleRef}
            value={titleDraft}
            onFocus={() => setEditingBody(false)}
            onChange={(e) => commitTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setEditingBody(true);
              }
            }}
            aria-label="Note title"
            placeholder="Title"
            spellCheck
            className="nm-note-focus__title"
          />
        ) : (
          <h2 className="nm-note-focus__title">{parts.title}</h2>
        )}
        <hr className="nm-note-focus__rule" />
        <div className="nm-note-focus__body">
          {note && editingBody ? (
            <LiveMarkdownEditor
              value={parts.body}
              autoFocus
              onChange={(body) => {
                const title = titleDraft.trim() || parts.title;
                persist(joinNoteMarkdown(title, body), title);
              }}
            />
          ) : note ? (
            <div
              className="nm-note-focus__doc"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                if (e.target?.closest?.('.spring-check')) return;
                e.preventDefault();
                setEditingBody(true);
              }}
            >
              {parts.body.trim() ? (
                <NoteMarkdown
                  content={parts.body}
                  onTaskToggle={(taskIndex, checked) => {
                    const title = titleDraft.trim() || parts.title;
                    const body = setMarkdownTaskChecked(parts.body, taskIndex, checked);
                    persist(joinNoteMarkdown(title, body), title);
                  }}
                />
              ) : (
                <p className="nm-note-focus__placeholder">Write in Markdown…</p>
              )}
            </div>
          ) : (
            <textarea
              value={draft}
              onChange={(e) => persist(e.target.value, parts.title)}
              onKeyDown={(e) => {
                handleEnclosedPairKeyDown(e, (next) => persist(next, parts.title));
              }}
              className="nm-note-focus__plain"
            />
          )}
        </div>
      </article>
      <NoteContextMenu
        open={!!menu}
        x={menu?.x}
        y={menu?.y}
        target={
          menu?.kind === 'title'
            ? {
                getText: () => titleDraft,
                getRange: () => ({
                  start: titleRef.current?.selectionStart ?? titleDraft.length,
                  end: titleRef.current?.selectionEnd ?? titleDraft.length,
                }),
                setText: (next) => commitTitle(next),
                selectAll: () => {
                  titleRef.current?.focus();
                  titleRef.current?.select();
                },
              }
            : {
                getText: () => parts.body,
                getRange: () => {
                  const source = document.querySelector('.nm-note-focus .nm-live-line__source');
                  if (source) {
                    const lines = parts.body.split('\n');
                    const active = [...document.querySelectorAll('.nm-note-focus .nm-live-line')].findIndex((el) =>
                      el.classList.contains('is-active')
                    );
                    let offset = 0;
                    for (let i = 0; i < Math.max(0, active); i += 1) offset += (lines[i] ?? '').length + 1;
                    return {
                      start: offset + (source.selectionStart ?? 0),
                      end: offset + (source.selectionEnd ?? 0),
                    };
                  }
                  return rangeFromSelection(parts.body, window.getSelection()?.toString());
                },
                setText: (next) => {
                  const title = titleDraft.trim() || parts.title;
                  persist(joinNoteMarkdown(title, next), title);
                },
                selectAll: () => {
                  const doc = document.querySelector('.nm-note-focus__doc, .nm-note-focus .nm-live-editor');
                  if (!doc) return;
                  const range = document.createRange();
                  range.selectNodeContents(doc);
                  const selection = window.getSelection();
                  selection?.removeAllRanges();
                  selection?.addRange(range);
                },
              }
        }
        onClose={() => setMenu(null)}
      />
    </div>
  );
}
