import { ensureNoteMarkdown, splitNoteMarkdown } from '../markdownNote.js';
import { nodeTags } from '../nodeTags.js';
import { NODE_DEFAULT_FILL, optionalNodeSize } from '../nodePalette.js';
import { joinFrontmatter, splitFrontmatter } from './frontmatter.js';

export const VAULT_SCHEMA = 1;

function outgoingLinks(nodeId, edges) {
  const ids = [];
  (edges || []).forEach((edge) => {
    const fromIsOut = edge.fromType === 'output';
    const source = fromIsOut ? edge.fromNode : edge.toNode;
    const target = fromIsOut ? edge.toNode : edge.fromNode;
    if (source === nodeId && !ids.includes(target)) ids.push(target);
  });
  return ids;
}

function compactNodeFields(node) {
  const skip = new Set([
    'id',
    'x',
    'y',
    'width',
    'height',
    'kind',
    'title',
    'content',
    'color',
    'collapsed',
    'pinned',
    'parentId',
    'z',
    'createdAt',
    'updatedAt',
    'tags',
  ]);
  const extra = {};
  Object.keys(node || {}).forEach((key) => {
    if (skip.has(key)) return;
    extra[key] = node[key];
  });
  return extra;
}

export function serializeNodeMarkdown(node, edges = []) {
  const kind = node.kind || 'note';
  const title = (node.title || '').trim() || 'Text';
  const body =
    kind === 'note' ? ensureNoteMarkdown(node.content || '', title) : String(node.content || '');
  const sizeW = optionalNodeSize(node.width);
  const sizeH = optionalNodeSize(node.height);
  const data = {
    nodemind: VAULT_SCHEMA,
    id: node.id,
    kind,
    title,
    parent: node.parentId || null,
    position: { x: Number(node.x) || 0, y: Number(node.y) || 0 },
    tags: nodeTags(node),
    links: outgoingLinks(node.id, edges),
    color: node.color || null,
    collapsed: Boolean(node.collapsed),
    pinned: Boolean(node.pinned),
    z: typeof node.z === 'number' ? node.z : 1,
    updated: node.updatedAt || new Date().toISOString(),
  };
  if (sizeW || sizeH) {
    data.size = {};
    if (sizeW) data.size.w = sizeW;
    if (sizeH) data.size.h = sizeH;
  }
  const extra = compactNodeFields(node);
  if (Object.keys(extra).length) data.fields = extra;
  return joinFrontmatter(data, body);
}

export function parseNodeMarkdown(text, fallbackId = '') {
  const { data, body } = splitFrontmatter(text);
  const id = String(data.id || fallbackId || '').trim();
  const kind = String(data.kind || 'note');
  const pos = data.position && typeof data.position === 'object' ? data.position : {};
  const size = data.size && typeof data.size === 'object' ? data.size : {};
  const split = kind === 'note' ? splitNoteMarkdown(body, data.title || 'Text') : null;
  const node = {
    id,
    kind,
    title: (data.title || split?.title || 'Text').trim() || 'Text',
    content: kind === 'note' ? body : body,
    x: Number(pos.x) || 0,
    y: Number(pos.y) || 0,
    parentId: data.parent || null,
    color: typeof data.color === 'string' ? data.color : NODE_DEFAULT_FILL,
    collapsed: Boolean(data.collapsed),
    pinned: Boolean(data.pinned),
    z: Number(data.z) || 1,
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    updatedAt: data.updated || new Date().toISOString(),
    createdAt: data.created || data.updated || new Date().toISOString(),
  };
  if (optionalNodeSize(size.w)) node.width = optionalNodeSize(size.w);
  if (optionalNodeSize(size.h)) node.height = optionalNodeSize(size.h);
  if (data.fields && typeof data.fields === 'object') {
    Object.assign(node, data.fields);
  }
  return {
    node,
    links: Array.isArray(data.links) ? data.links.map(String) : [],
  };
}

export function serializeCanvasYaml(workspace) {
  const data = {
    nodemind: VAULT_SCHEMA,
    name: workspace.name || 'Untitled',
    colour: workspace.colour || NODE_DEFAULT_FILL,
    icon: workspace.icon || 'note',
    orientation: workspace.orientation || 'horizontal',
    layoutOnOrientationChange: workspace.layoutOnOrientationChange || 'preserve',
    layoutSettings: workspace.layoutSettings || {},
    nextZ: workspace.nextZ || 1,
    originId: workspace.originId || null,
    activeLayer: workspace.activeLayer === 'draw' ? 'draw' : 'nodes',
    edges: workspace.edges || [],
    terminal: workspace.terminal || {},
  };
  return joinFrontmatter(data, '');
}

export function parseCanvasYaml(text) {
  const { data } = splitFrontmatter(text.includes('---') ? text : `---\n${text}\n---\n`);
  return data && typeof data === 'object' ? data : {};
}
