import { createZipBlob } from '../zipArchive.js';
import {
  parseCanvasYaml,
  parseNodeMarkdown,
  serializeCanvasYaml,
  serializeNodeMarkdown,
} from './nodeMarkdown.js';
import { extractWikiLinks, mergeOutgoingLinks } from './wikiLinks.js';

export function normalizeVaultFileMap(fileMap) {
  const source = fileMap instanceof Map ? fileMap : new Map(Object.entries(fileMap || {}));
  const keys = [...source.keys()].map((k) => String(k).replace(/\\/g, '/'));
  if (keys.includes('canvas.yaml') || keys.includes('canvas.yml')) {
    const out = new Map();
    source.forEach((value, key) => out.set(String(key).replace(/\\/g, '/'), value));
    return out;
  }
  const yamlKey = keys.find((k) => k.endsWith('/canvas.yaml') || k.endsWith('/canvas.yml'));
  if (!yamlKey) {
    const out = new Map();
    source.forEach((value, key) => out.set(String(key).replace(/\\/g, '/'), value));
    return out;
  }
  const prefix = yamlKey.slice(0, yamlKey.lastIndexOf('/') + 1);
  const out = new Map();
  source.forEach((value, key) => {
    const name = String(key).replace(/\\/g, '/');
    if (name.startsWith(prefix)) out.set(name.slice(prefix.length), value);
  });
  return out;
}

export function vaultZipName(workspaceName) {
  const slug = String(workspaceName || 'canvas')
    .replace(/[^\w-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `${slug || 'canvas'}_vault.zip`;
}

export function workspaceToVaultEntries(workspace) {
  const nodes = workspace.nodes || [];
  const edges = workspace.edges || [];
  const entries = [
    { name: 'canvas.yaml', data: serializeCanvasYaml(workspace) },
    {
      name: 'draw/background.json',
      data: JSON.stringify(workspace.backgroundArt || {}, null, 2),
    },
  ];
  nodes.forEach((node) => {
    const safeId = String(node.id || 'node').replace(/[^\w.-]+/g, '_');
    entries.push({
      name: `nodes/${safeId}.md`,
      data: serializeNodeMarkdown(node, edges),
    });
  });
  return entries;
}

export async function packVaultZip(workspace) {
  return createZipBlob(workspaceToVaultEntries(workspace));
}

export function importVaultFiles(rawMap) {
  const fileMap = normalizeVaultFileMap(rawMap);
  const canvasText = fileMap.get('canvas.yaml') || fileMap.get('canvas.yml') || '';
  const canvas = parseCanvasYamlSafe(canvasText);
  const nodes = [];
  const linkHints = [];
  fileMap.forEach((text, name) => {
    if (!String(name).startsWith('nodes/') || !String(name).endsWith('.md')) return;
    const fallback = String(name).slice('nodes/'.length, -3);
    const parsed = parseNodeMarkdownSafe(text, fallback);
    if (!parsed.node.id) return;
    nodes.push(parsed.node);
    const wiki = extractWikiLinks(parsed.node.content);
    mergeOutgoingLinks(parsed.links, wiki, parsed.node.id).forEach((target) => {
      linkHints.push({ from: parsed.node.id, to: target });
    });
  });
  const nodeIds = new Set(nodes.map((n) => n.id));
  const titleToId = new Map(nodes.map((n) => [String(n.title || '').trim().toLowerCase(), n.id]));
  const resolveTarget = (target) => {
    if (nodeIds.has(target)) return target;
    return titleToId.get(String(target).trim().toLowerCase()) || null;
  };
  const edges = Array.isArray(canvas.edges) ? [...canvas.edges] : [];
  const seen = new Set(
    edges.map((e) => `${e.fromNode}->${e.toNode}`)
  );
  linkHints.forEach((hint, index) => {
    const to = resolveTarget(hint.to);
    if (!to || !nodeIds.has(hint.from) || hint.from === to) return;
    const key = `${hint.from}->${to}`;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push({
      id: `e_vault_${index}`,
      fromNode: hint.from,
      fromType: 'output',
      toNode: to,
      toType: 'input',
    });
  });
  let backgroundArt = {};
  const draw = fileMap.get('draw/background.json');
  if (draw) {
    try {
      backgroundArt = JSON.parse(draw);
    } catch {
      backgroundArt = {};
    }
  }
  return {
    name: canvas.name || 'Imported vault',
    colour: canvas.colour,
    icon: canvas.icon,
    orientation: canvas.orientation,
    layoutOnOrientationChange: canvas.layoutOnOrientationChange,
    layoutSettings: canvas.layoutSettings,
    nextZ: canvas.nextZ,
    originId: canvas.originId || null,
    activeLayer: canvas.activeLayer === 'draw' ? 'draw' : 'nodes',
    terminal: canvas.terminal,
    nodes,
    edges,
    backgroundArt,
  };
}

function parseCanvasYamlSafe(text) {
  try {
    return parseCanvasYaml(text);
  } catch {
    return {};
  }
}

function parseNodeMarkdownSafe(text, fallback) {
  try {
    return parseNodeMarkdown(text, fallback);
  } catch {
    return { node: { id: fallback }, links: [] };
  }
}
