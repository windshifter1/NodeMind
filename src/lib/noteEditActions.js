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

export function rangeFromSelection(source, selectedText) {
  const text = String(source ?? '');
  const selected = String(selectedText ?? '');
  if (!selected) return { start: text.length, end: text.length };
  const start = text.indexOf(selected);
  if (start < 0) return { start: text.length, end: text.length };
  return { start, end: start + selected.length };
}
