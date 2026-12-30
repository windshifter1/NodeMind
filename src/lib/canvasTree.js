export function normalizeParentId(value) {
  return typeof value === 'string' && value ? value : null;
}

export function normalizeFolders(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const folders = [];
  for (const folder of raw) {
    if (!folder || typeof folder.id !== 'string' || !folder.id || seen.has(folder.id)) continue;
    seen.add(folder.id);
    folders.push({
      id: folder.id,
      name: String(folder.name || 'Folder').trim().slice(0, 80) || 'Folder',
      parentId: normalizeParentId(folder.parentId),
    });
  }
  return folders;
}

function nodeMap(workspaces, folders) {
  const map = new Map();
  for (const folder of folders) map.set(folder.id, { id: folder.id, parentId: folder.parentId, kind: 'folder' });
  for (const workspace of workspaces) {
    map.set(workspace.id, { id: workspace.id, parentId: normalizeParentId(workspace.parentId), kind: 'canvas' });
  }
  return map;
}

export function wouldCreateCycle(id, parentId, workspaces, folders) {
  if (!parentId) return false;
  if (parentId === id) return true;
  const map = nodeMap(workspaces, folders);
  let cursor = parentId;
  const seen = new Set();
  while (cursor) {
    if (cursor === id || seen.has(cursor)) return true;
    seen.add(cursor);
    cursor = map.get(cursor)?.parentId || null;
  }
  return false;
}

export function sanitizeTree(workspaces, folders) {
  const ids = new Set([...folders.map((folder) => folder.id), ...workspaces.map((workspace) => workspace.id)]);
  const cleanParent = (id, parentId) => {
    const next = normalizeParentId(parentId);
    if (!next || !ids.has(next) || next === id) return null;
    return next;
  };
  const nextFolders = folders.map((folder) => ({ ...folder, parentId: cleanParent(folder.id, folder.parentId) }));
  const nextWorkspaces = workspaces.map((workspace) => ({
    ...workspace,
    parentId: cleanParent(workspace.id, workspace.parentId),
  }));
  return {
    folders: nextFolders.map((folder) =>
      wouldCreateCycle(folder.id, folder.parentId, nextWorkspaces, nextFolders)
        ? { ...folder, parentId: null }
        : folder
    ),
    workspaces: nextWorkspaces.map((workspace) =>
      wouldCreateCycle(workspace.id, workspace.parentId, nextWorkspaces, nextFolders)
        ? { ...workspace, parentId: null }
        : workspace
    ),
  };
}

export function reparentChildren(workspaces, folders, removedId, nextParent) {
  const parentId = normalizeParentId(nextParent);
  return {
    workspaces: workspaces.map((workspace) =>
      workspace.parentId === removedId ? { ...workspace, parentId } : workspace
    ),
    folders: folders.map((folder) => (folder.parentId === removedId ? { ...folder, parentId } : folder)),
  };
}

export function buildCanvasTree(workspaces = [], folders = []) {
  const nodes = [
    ...folders.map((folder) => ({
      id: folder.id,
      kind: 'folder',
      name: folder.name,
      parentId: normalizeParentId(folder.parentId),
    })),
    ...workspaces.map((workspace) => ({
      id: workspace.id,
      kind: 'canvas',
      name: workspace.name,
      icon: workspace.icon,
      colour: workspace.colour,
      parentId: normalizeParentId(workspace.parentId),
    })),
  ];
  const byParent = new Map();
  for (const node of nodes) {
    const key = node.parentId || '';
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(node);
  }
  const attach = (parentId) =>
    (byParent.get(parentId || '') || []).map((node) => ({
      ...node,
      children: attach(node.id),
    }));
  return attach(null);
}

export function filterCanvasTree(nodes, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return nodes;
  const walk = (list) =>
    list
      .map((node) => {
        const children = walk(node.children || []);
        const match = String(node.name || '').toLowerCase().includes(q);
        if (!match && !children.length) return null;
        return { ...node, children };
      })
      .filter(Boolean);
  return walk(nodes);
}

export function ancestorIds(id, workspaces = [], folders = []) {
  const map = nodeMap(workspaces, folders);
  const ids = [];
  let cursor = map.get(id)?.parentId || null;
  const seen = new Set();
  while (cursor && !seen.has(cursor)) {
    ids.push(cursor);
    seen.add(cursor);
    cursor = map.get(cursor)?.parentId || null;
  }
  return ids;
}

export function descendantIds(id, workspaces = [], folders = []) {
  const tree = buildCanvasTree(workspaces, folders);
  const found = [];
  const walk = (nodes, collect) => {
    for (const node of nodes) {
      const next = collect || node.id === id;
      if (collect && node.id !== id) found.push(node.id);
      if (node.id === id) walk(node.children || [], true);
      else walk(node.children || [], next);
    }
  };
  walk(tree, false);
  return found;
}
