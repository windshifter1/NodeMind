/**
 * Vault markdown / YAML / zip round-trip checks.
 * Run: node scripts/test-vault-roundtrip.mjs
 */
import { splitFrontmatter, joinFrontmatter } from '../src/lib/vault/frontmatter.js';
import {
  parseCanvasYaml,
  parseNodeMarkdown,
  serializeCanvasYaml,
  serializeNodeMarkdown,
} from '../src/lib/vault/nodeMarkdown.js';
import { importVaultFiles, workspaceToVaultEntries } from '../src/lib/vault/exportZip.js';
import { extractWikiLinks } from '../src/lib/vault/wikiLinks.js';
import { createZipBlob, readZipEntries } from '../src/lib/zipArchive.js';
import { joinNoteMarkdown, renderNoteMarkdown, splitNoteMarkdown } from '../src/lib/markdownNote.js';
import { nodeMatchesSearch, parseSearchQuery } from '../src/lib/nodeTags.js';

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

const sample = `---
nodemind: 1
id: node_magic
kind: note
title: Magic System
---

# Magic System

---

Costs **mana**. See [[Combat]].
`;

const split = splitFrontmatter(sample);
assert(split.data.id === 'node_magic', 'frontmatter id');
assert(split.body.includes('Costs'), 'frontmatter body');

const joined = joinFrontmatter({ id: 'n1', kind: 'note' }, '# Hello\n');
assert(joined.startsWith('---\n'), 'join starts with fence');

const parsed = parseNodeMarkdown(sample, 'fallback');
assert(parsed.node.id === 'node_magic', 'parse node id');
assert(parsed.node.title === 'Magic System', 'parse title');
assert(parsed.links.includes('Combat') === false, 'links come from frontmatter, not body');

const wiki = extractWikiLinks(parsed.node.content);
assert(wiki.includes('Combat'), 'wiki link from body');

const mdParts = splitNoteMarkdown(parsed.node.content, 'Text');
assert(mdParts.title === 'Magic System', 'markdown title');
assert(!mdParts.body.includes('# Magic System'), 'heading stays out of the body');
assert(joinNoteMarkdown(mdParts.title, mdParts.body).includes('# Magic System'), 'join restores heading');
const html = renderNoteMarkdown('Inline $a^2$ and $$b$$');
assert(html.includes('katex'), 'katex rendered');

const node = {
  id: 'node_magic',
  kind: 'note',
  title: 'Magic System',
  content: parsed.node.content,
  x: 40,
  y: 80,
  width: 240,
  height: 160,
  color: '#ABA59B',
  tags: ['lore'],
  z: 2,
};
const other = {
  id: 'node_combat',
  kind: 'note',
  title: 'Combat',
  content: '# Combat\n\n---\n\nRules.',
  x: 320,
  y: 80,
  color: '#ABA59B',
  z: 3,
};
const workspace = {
  name: 'Lore',
  colour: '#ABA59B',
  icon: 'note',
  orientation: 'horizontal',
  nextZ: 4,
  originId: 'node_magic',
  activeLayer: 'nodes',
  nodes: [node, other],
  edges: [
    {
      id: 'e1',
      fromNode: 'node_magic',
      fromType: 'output',
      toNode: 'node_combat',
      toType: 'input',
    },
  ],
  backgroundArt: { strokes: [] },
};

const serialized = serializeNodeMarkdown(node, workspace.edges);
assert(serialized.includes('size:'), 'size in frontmatter');
assert(serialized.includes('node_combat'), 'outgoing link');
const again = parseNodeMarkdown(serialized, '');
assert(again.node.width === 240 && again.node.height === 160, 'size round-trip');
assert(again.node.tags.includes('lore'), 'tags round-trip');

const canvasText = serializeCanvasYaml(workspace);
const canvas = parseCanvasYaml(canvasText);
assert(canvas.originId === 'node_magic', 'origin in canvas.yaml');
assert(Array.isArray(canvas.edges) && canvas.edges.length === 1, 'edges in canvas.yaml');

const entries = workspaceToVaultEntries(workspace);
const fileMap = new Map(entries.map((entry) => [entry.name, entry.data]));
const imported = importVaultFiles(fileMap);
assert(imported.nodes.length === 2, 'import node count');
assert(imported.edges.length === 1, 'import edges');
assert(imported.originId === 'node_magic', 'import origin');
assert(imported.nodes.find((n) => n.id === 'node_magic').width === 240, 'import size');

const nested = new Map();
fileMap.forEach((value, key) => nested.set(`Lore/${key}`, value));
const nestedImport = importVaultFiles(nested);
assert(nestedImport.nodes.length === 2, 'nested zip folder import');

const zipBlob = await createZipBlob(entries);
const zipEntries = await readZipEntries(zipBlob);
assert(zipEntries.has('canvas.yaml'), 'zip has canvas.yaml');
assert(zipEntries.has('nodes/node_magic.md'), 'zip has note file');

const wikiOnly = importVaultFiles(
  new Map([
    ['canvas.yaml', serializeCanvasYaml({ ...workspace, edges: [] })],
    [
      'nodes/node_magic.md',
      serializeNodeMarkdown({ ...node, content: '# Magic System\n\n---\n\nSee [[Combat]].\n' }, []),
    ],
    ['nodes/node_combat.md', serializeNodeMarkdown(other, [])],
  ])
);
assert(
  wikiOnly.edges.some((e) => e.fromNode === 'node_magic' && e.toNode === 'node_combat'),
  'wikilink merged into edges when canvas edges empty'
);

assert(nodeMatchesSearch(node, parseSearchQuery('#lore')), 'tag search');
assert(!nodeMatchesSearch(other, parseSearchQuery('#lore')), 'tag search miss');
assert(nodeMatchesSearch(node, parseSearchQuery('mana')), 'text search');

console.log('vault round-trip ok');
