import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

const FENCE = '---';

export function splitFrontmatter(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '');
  if (!raw.startsWith(`${FENCE}\n`) && !raw.startsWith(`${FENCE}\r\n`)) {
    return { data: {}, body: raw };
  }
  const nl = raw.startsWith(`${FENCE}\r\n`) ? '\r\n' : '\n';
  const rest = raw.slice(FENCE.length + nl.length);
  const close = rest.indexOf(`${nl}${FENCE}`);
  if (close < 0) return { data: {}, body: raw };
  const yamlText = rest.slice(0, close);
  let body = rest.slice(close + nl.length + FENCE.length);
  if (body.startsWith('\r\n')) body = body.slice(2);
  else if (body.startsWith('\n')) body = body.slice(1);
  let data = {};
  try {
    const parsed = parseYaml(yamlText);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed;
  } catch {
    data = {};
  }
  return { data, body };
}

export function joinFrontmatter(data, body) {
  const yamlText = stringifyYaml(data || {}, {
    lineWidth: 0,
    defaultKeyType: 'PLAIN',
    defaultStringType: 'PLAIN',
  }).trimEnd();
  const content = String(body || '');
  return `${FENCE}\n${yamlText}\n${FENCE}\n\n${content.replace(/^\n+/, '')}`;
}
