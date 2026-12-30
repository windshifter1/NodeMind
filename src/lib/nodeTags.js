import { extractTagsFromMarkdown } from './markdownNote.js';

export function nodeTags(node) {
  const listed = Array.isArray(node?.tags)
    ? node.tags.map((t) => String(t).replace(/^#/, '').trim().toLowerCase()).filter(Boolean)
    : [];
  const fromMd = extractTagsFromMarkdown(node?.content || '');
  return [...new Set([...listed, ...fromMd])];
}

export function parseSearchQuery(query) {
  const raw = String(query || '').trim();
  if (!raw) return { text: '', tags: [] };
  const tags = [];
  const textParts = [];
  raw.split(/\s+/).forEach((part) => {
    if (part.startsWith('#') && part.length > 1) tags.push(part.slice(1).toLowerCase());
    else if (part.startsWith('tag:') && part.length > 4) tags.push(part.slice(4).toLowerCase());
    else textParts.push(part);
  });
  return { text: textParts.join(' ').toLowerCase(), tags };
}

export function nodeMatchesSearch(node, parsed) {
  if (!parsed || (!parsed.text && !parsed.tags.length)) return true;
  const tags = nodeTags(node);
  if (parsed.tags.length && !parsed.tags.every((tag) => tags.includes(tag))) return false;
  if (!parsed.text) return true;
  const hay = `${node?.title || ''} ${node?.content || ''} ${tags.join(' ')}`.toLowerCase();
  return hay.includes(parsed.text);
}
