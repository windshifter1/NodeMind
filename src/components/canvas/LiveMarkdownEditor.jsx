import React, { useEffect, useMemo, useRef, useState } from 'react';
import { setMarkdownTaskChecked } from '@/lib/markdownNote';
import { handleEnclosedPairKeyDown } from '@/lib/noteEditActions';
import NoteMarkdown from './NoteMarkdown';

function splitLines(value) {
  const text = String(value ?? '');
  return text.length ? text.split('\n') : [''];
}

function fenceFlags(lines) {
  let open = false;
  return lines.map((line) => {
    const fence = /^\s*```/.test(line);
    const inside = open || fence;
    if (fence) open = !open;
    return inside;
  });
}

function CaretInput({ value, inputRef, onChange, onKeyDown }) {
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(28, el.scrollHeight)}px`;
  }, [value, inputRef]);

  return (
    <textarea
      ref={inputRef}
      value={value}
      rows={1}
      spellCheck
      aria-label="Markdown source for the current line"
      className="nm-live-line__source"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}

/**
 * Obsidian Live Preview: the caret line shows Markdown syntax; every other
 * line is rendered. The document stays plain Markdown the whole time.
 */
export default function LiveMarkdownEditor({ value, onChange, autoFocus = false }) {
  const lines = useMemo(() => splitLines(value), [value]);
  const fences = useMemo(() => fenceFlags(lines), [lines]);
  const [active, setActive] = useState(0);
  const [caret, setCaret] = useState(0);
  const caretEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (active > lines.length - 1) setActive(Math.max(0, lines.length - 1));
  }, [active, lines.length]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    const pos = Math.max(0, Math.min(caret, el.value.length));
    const end =
      caretEndRef.current == null
        ? pos
        : Math.max(pos, Math.min(caretEndRef.current, el.value.length));
    caretEndRef.current = null;
    el.setSelectionRange(pos, end);
  }, [active, caret]);

  useEffect(() => {
    if (!autoFocus) return;
    inputRef.current?.focus();
  }, [autoFocus]);

  const commit = (nextLines, nextActive, nextCaret) => {
    onChange(nextLines.join('\n'));
    setActive(nextActive);
    setCaret(nextCaret);
  };

  const updateActive = (text) => {
    const next = lines.slice();
    next[active] = text.replace(/\n/g, '');
    onChange(next.join('\n'));
  };

  const onKeyDown = (e) => {
    const el = e.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (
      handleEnclosedPairKeyDown(e, (next, caretStart, caretEnd) => {
        if (next !== (lines[active] ?? '')) updateActive(next);
        caretEndRef.current = caretEnd;
        setCaret(caretStart);
      })
    ) {
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const current = lines[active] ?? '';
      const next = lines.slice();
      next[active] = current.slice(0, start);
      next.splice(active + 1, 0, current.slice(end));
      commit(next, active + 1, 0);
      return;
    }
    if (e.key === 'Backspace' && start === 0 && end === 0 && active > 0) {
      e.preventDefault();
      const prev = lines[active - 1] ?? '';
      const next = lines.slice();
      next[active - 1] = prev + (lines[active] ?? '');
      next.splice(active, 1);
      commit(next, active - 1, prev.length);
      return;
    }
    if (e.key === 'ArrowUp' && start === 0 && end === 0 && active > 0) {
      e.preventDefault();
      setActive(active - 1);
      setCaret((lines[active - 1] ?? '').length);
      return;
    }
    if (e.key === 'ArrowDown' && start === el.value.length && end === el.value.length && active < lines.length - 1) {
      e.preventDefault();
      setActive(active + 1);
      setCaret(0);
      return;
    }
    if (e.key === 'ArrowLeft' && start === 0 && end === 0 && active > 0) {
      e.preventDefault();
      setActive(active - 1);
      setCaret((lines[active - 1] ?? '').length);
      return;
    }
    if (e.key === 'ArrowRight' && start === el.value.length && end === el.value.length && active < lines.length - 1) {
      e.preventDefault();
      setActive(active + 1);
      setCaret(0);
    }
  };

  return (
    <div className="nm-live-editor" data-live-markdown="">
      {lines.map((line, index) => {
        const isActive = index === active;
        return (
          <div
            key={`line-${index}`}
            className={`nm-live-line${isActive ? ' is-active' : ''}`}
            onPointerDown={(e) => {
              if (isActive) return;
              if (e.target?.closest?.('.spring-check')) {
                e.stopPropagation();
                return;
              }
              e.preventDefault();
              setActive(index);
              setCaret(line.length);
            }}
          >
            {isActive ? (
              <CaretInput
                value={line}
                inputRef={inputRef}
                onChange={updateActive}
                onKeyDown={onKeyDown}
              />
            ) : fences[index] ? (
              <pre className="nm-live-line__code">{line || ' '}</pre>
            ) : line.trim() ? (
              <NoteMarkdown
                className="nm-note-md nm-live-line__preview"
                content={line}
                onTaskToggle={(_taskIndex, checked) => {
                  const next = lines.slice();
                  next[index] = setMarkdownTaskChecked(line, 0, checked);
                  onChange(next.join('\n'));
                }}
              />
            ) : (
              <div className="nm-live-line__empty" aria-hidden="true" />
            )}
          </div>
        );
      })}
    </div>
  );
}
