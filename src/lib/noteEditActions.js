export function replaceRange(value, start, end, insert) {
  const text = String(value ?? '');
  const from = Math.max(0, Math.min(start, text.length));
  const to = Math.max(from, Math.min(end, text.length));
  const next = text.slice(0, from) + insert + text.slice(to);
  return { next, start: from, end: from + insert.length };
}

export function wrapRange(value, start, end, before, after, fallback = '') {
  const text = String(value ?? '');
  const selected = text.slice(start, end) || fallback;
  const next = replaceRange(text, start, end, `${before}${selected}${after}`);
  if (selected) return next;
  const caret = next.start - after.length;
  return { next: next.next, start: caret, end: caret };
}

export function prefixCurrentLine(value, start, prefix) {
  const text = String(value ?? '');
  const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const lineEndIndex = text.indexOf('\n', start);
  const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex;
  const line = text.slice(lineStart, lineEnd).replace(/^(#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s+)/, '');
  const nextLine = `${prefix}${line}`;
  const next = text.slice(0, lineStart) + nextLine + text.slice(lineEnd);
  return { next, start: lineStart + nextLine.length, end: lineStart + nextLine.length };
}

export function insertBlock(value, start, end, block) {
  const text = String(value ?? '');
  const needsLead = start > 0 && text[start - 1] !== '\n';
  const needsTrail = end < text.length && text[end] !== '\n';
  const insert = `${needsLead ? '\n' : ''}${block}${needsTrail ? '\n' : ''}`;
  return replaceRange(text, start, end, insert);
}

const OPEN_TO_CLOSE = {
  '(': ')',
  '[': ']',
  '{': '}',
  '`': '`',
  '"': '"',
  "'": "'",
};

const CLOSERS = new Set(Object.values(OPEN_TO_CLOSE));

function isWordChar(ch) {
  return Boolean(ch) && /[\p{L}\p{N}_]/u.test(ch);
}

/** Obsidian-style pairing for (), [], {}, `, ", and '. Dollar signs are left alone. */
export function enclosedPairEdit(value, start, end, key) {
  const text = String(value ?? '');
  const from = Math.max(0, Math.min(start, text.length));
  const to = Math.max(from, Math.min(end, text.length));

  if (key === 'Backspace' && from === to && from > 0) {
    const open = text[from - 1];
    const close = OPEN_TO_CLOSE[open];
    if (close && text[from] === close) {
      return {
        next: text.slice(0, from - 1) + text.slice(from + 1),
        start: from - 1,
        end: from - 1,
      };
    }
    return null;
  }

  if (typeof key !== 'string' || key.length !== 1 || key === '$') return null;

  const close = OPEN_TO_CLOSE[key];
  if (close) {
    if (from !== to) {
      const selected = text.slice(from, to);
      return {
        next: text.slice(0, from) + key + selected + close + text.slice(to),
        start: from + 1,
        end: from + 1 + selected.length,
      };
    }
    if ((key === "'" || key === '"') && isWordChar(text[from - 1])) return null;
    return {
      next: text.slice(0, from) + key + close + text.slice(from),
      start: from + 1,
      end: from + 1,
    };
  }

  if (CLOSERS.has(key) && from === to && text[from] === key) {
    return { next: text, start: from + 1, end: from + 1 };
  }

  return null;
}

export function handleEnclosedPairKeyDown(event, apply) {
  if (event.defaultPrevented || event.isComposing || event.nativeEvent?.isComposing) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const el = event.currentTarget;
  if (!el || typeof el.selectionStart !== 'number') return false;
  const edit = enclosedPairEdit(el.value, el.selectionStart, el.selectionEnd ?? el.selectionStart, event.key);
  if (!edit) return false;
  event.preventDefault();
  apply(edit.next, edit.start, edit.end);
  const place = () => {
    if (!el.isConnected) return;
    el.setSelectionRange(edit.start, edit.end);
  };
  place();
  requestAnimationFrame(place);
  return true;
}

export function rangeFromSelection(source, selectedText) {
  const text = String(source ?? '');
  const selected = String(selectedText ?? '');
  if (!selected) return { start: text.length, end: text.length };
  const start = text.indexOf(selected);
  if (start < 0) return { start: text.length, end: text.length };
  return { start, end: start + selected.length };
}
