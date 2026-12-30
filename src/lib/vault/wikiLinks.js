/** Collect `[[target]]` wikilink targets from markdown bodies. */

export function extractWikiLinks(content) {
  const ids = [];
  const re = /\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g;
  let match;
  while ((match = re.exec(String(content || '')))) {
    const target = match[1].trim();
    if (target && !ids.includes(target)) ids.push(target);
  }
  return ids;
}

export function mergeOutgoingLinks(explicit, wiki, nodeId) {
  const out = [];
  [...(explicit || []), ...(wiki || [])].forEach((id) => {
    const value = String(id || '').trim();
    if (!value || value === nodeId || out.includes(value)) return;
    out.push(value);
  });
  return out;
}
