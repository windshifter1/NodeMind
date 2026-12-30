import MarkdownIt from 'markdown-it';
import katex from 'katex';

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  typographer: false,
});

function renderKatex(src, displayMode) {
  try {
    return katex.renderToString(String(src || ''), {
      displayMode,
      throwOnError: false,
      output: 'html',
    });
  } catch {
    return `<code>${escapeHtml(src)}</code>`;
  }
}

export function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function protectMath(source) {
  const blocks = [];
  let text = String(source || '');
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
    const i = blocks.length;
    blocks.push({ tex, display: true });
    return `@@NM_MATH_${i}@@`;
  });
  text = text.replace(/(^|[^$])\$([^$\n]+?)\$/g, (match, prefix, tex) => {
    const i = blocks.length;
    blocks.push({ tex, display: false });
    return `${prefix}@@NM_MATH_${i}@@`;
  });
  return { text, blocks };
}

function restoreMath(html, blocks) {
  return html.replace(/@@NM_MATH_(\d+)@@/g, (_, index) => {
    const block = blocks[Number(index)];
    if (!block) return '';
    return renderKatex(block.tex, block.display);
  });
}

/** First `# heading` plus optional `---` / `___` rule; remainder is body. */
export function splitNoteMarkdown(content, fallbackTitle = 'Text') {
  const raw = String(content || '');
  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/);
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i += 1;
  let title = fallbackTitle;
  let hasHeading = false;
  if (i < lines.length && /^#\s+/.test(lines[i])) {
    title = lines[i].replace(/^#\s+/, '').trim() || fallbackTitle;
    hasHeading = true;
    i += 1;
  }
  while (i < lines.length && !lines[i].trim()) i += 1;
  if (i < lines.length && /^(---|_{3,}|\*\*\*)$/.test(lines[i].trim())) {
    i += 1;
    while (i < lines.length && !lines[i].trim()) i += 1;
  }
  const body = lines.slice(i).join('\n');
  return { title, body, hasHeading, raw };
}

export function joinNoteMarkdown(title, body) {
  const heading = String(title || 'Text').trim() || 'Text';
  const rest = String(body ?? '').replace(/^\n+/, '');
  return rest ? `# ${heading}\n\n---\n\n${rest}` : `# ${heading}\n\n---\n\n`;
}

export function ensureNoteMarkdown(content, title = 'Text') {
  const raw = String(content || '');
  if (/^\s*#\s+/m.test(raw)) return raw;
  const heading = String(title || 'Text').trim() || 'Text';
  if (!raw.trim()) return joinNoteMarkdown(heading, '');
  return joinNoteMarkdown(heading, raw);
}

export function syncTitleIntoMarkdown(content, title) {
  const heading = String(title || 'Text').trim() || 'Text';
  const raw = String(content || '');
  if (!raw.trim()) return joinNoteMarkdown(heading, '');
  if (/^\s*#\s+/m.test(raw)) {
    return raw.replace(/^\s*#\s+.*$/m, `# ${heading}`);
  }
  return joinNoteMarkdown(heading, raw);
}

export function renderNoteMarkdown(content) {
  const { text, blocks } = protectMath(content);
  const html = md.render(text);
  return restoreMath(html, blocks);
}

export function renderNoteMarkdownInline(content) {
  const { text, blocks } = protectMath(content);
  const html = md.renderInline(text);
  return restoreMath(html, blocks);
}

const TASK_LINE = /^(\s*)([-*+])\s+\[([ xX])\](?:[ \t]+(.*)|[ \t]*)$/;
const TASK_MARK = /^(\s*[-*+]\s+\[)([ xX])(\].*)$/;

function isFenceLine(line) {
  return /^\s*```/.test(line);
}

/** Split note Markdown into rendered chunks and `- [ ]` / `- [x]` task rows. */
export function parseNoteMarkdownBlocks(content) {
  const lines = String(content || '').split('\n');
  const blocks = [];
  const pending = [];
  let fence = false;
  let taskIndex = 0;

  const flush = () => {
    if (!pending.length) return;
    blocks.push({ type: 'markdown', text: pending.join('\n') });
    pending.length = 0;
  };

  for (const line of lines) {
    if (isFenceLine(line)) fence = !fence;
    const match = !fence ? line.match(TASK_LINE) : null;
    if (!match) {
      pending.push(line);
      continue;
    }
    flush();
    blocks.push({
      type: 'task',
      index: taskIndex,
      checked: match[3] !== ' ',
      text: match[4] || '',
      indent: match[1].replace(/\t/g, '  ').length,
    });
    taskIndex += 1;
  }
  flush();
  return blocks;
}

/** Flip the nth task marker, writing `- [ ]` or `- [x]`. */
export function setMarkdownTaskChecked(content, taskIndex, checked) {
  const lines = String(content || '').split('\n');
  let fence = false;
  let seen = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (isFenceLine(lines[i])) fence = !fence;
    if (fence) continue;
    const match = lines[i].match(TASK_MARK);
    if (!match) continue;
    if (seen === taskIndex) {
      lines[i] = `${match[1]}${checked ? 'x' : ' '}${match[3]}`;
      return lines.join('\n');
    }
    seen += 1;
  }
  return String(content || '');
}

export function extractTagsFromMarkdown(content) {
  const tags = new Set();
  const re = /(^|\s)#([A-Za-z][\w/-]*)/g;
  let match;
  while ((match = re.exec(String(content || '')))) {
    tags.add(match[2].toLowerCase());
  }
  return [...tags];
}
