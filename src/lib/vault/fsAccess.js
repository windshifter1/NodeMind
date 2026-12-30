import { KV_STORE, openAppDb } from '../idb.js';

const HANDLE_KEY = 'vault-directory-handle';

export function fsAccessSupported() {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

async function withKv(mode, fn) {
  const db = await openAppDb();
  try {
    return await fn(db.transaction(KV_STORE, mode));
  } finally {
    db.close();
  }
}

export async function loadStoredVaultHandle() {
  try {
    return await withKv('readonly', (tx) => {
      return new Promise((resolve, reject) => {
        const req = tx.objectStore(KV_STORE).get(HANDLE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    });
  } catch {
    return null;
  }
}

export async function storeVaultHandle(handle) {
  if (!handle) return;
  await withKv('readwrite', (tx) => {
    tx.objectStore(KV_STORE).put(handle, HANDLE_KEY);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });
}

export async function clearStoredVaultHandle() {
  await withKv('readwrite', (tx) => {
    tx.objectStore(KV_STORE).delete(HANDLE_KEY);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });
}

export async function queryVaultPermission(handle, mode = 'readwrite') {
  if (!handle?.queryPermission) return 'denied';
  try {
    return await handle.queryPermission({ mode });
  } catch {
    return 'denied';
  }
}

export async function ensureVaultPermission(handle, mode = 'readwrite') {
  const current = await queryVaultPermission(handle, mode);
  if (current === 'granted') return true;
  if (!handle?.requestPermission) return false;
  try {
    return (await handle.requestPermission({ mode })) === 'granted';
  } catch {
    return false;
  }
}

export async function pickVaultDirectory() {
  if (!fsAccessSupported()) throw new Error('This browser cannot open a vault folder.');
  const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
  const ok = await ensureVaultPermission(handle, 'readwrite');
  if (!ok) throw new Error('Vault folder permission was not granted.');
  await storeVaultHandle(handle);
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* ignore */
  }
  return handle;
}

async function getDir(root, name, create) {
  return root.getDirectoryHandle(name, { create });
}

async function writeFile(dir, name, text) {
  const file = await dir.getFileHandle(name, { create: true });
  const writable = await file.createWritable();
  await writable.write(text);
  await writable.close();
}

async function readFileText(dir, name) {
  const file = await dir.getFileHandle(name);
  const blob = await file.getFile();
  return blob.text();
}

async function pruneNodeFiles(nodesDir, keepNames) {
  const keep = new Set(keepNames);
  const toDelete = [];
  for await (const [name, child] of nodesDir.entries()) {
    if (child.kind !== 'file' || !name.endsWith('.md')) continue;
    if (!keep.has(name)) toDelete.push(name);
  }
  for (const name of toDelete) {
    try {
      await nodesDir.removeEntry(name);
    } catch {
      /* ignore */
    }
  }
}

export async function writeWorkspaceToDirectory(handle, workspace, serialize) {
  const nodesDir = await getDir(handle, 'nodes', true);
  const drawDir = await getDir(handle, 'draw', true);
  const entries = serialize(workspace);
  const keepNodeFiles = [];
  for (const entry of entries) {
    const parts = entry.name.split('/');
    if (parts.length === 1) {
      await writeFile(handle, parts[0], entry.data);
    } else if (parts[0] === 'nodes') {
      await writeFile(nodesDir, parts[1], entry.data);
      keepNodeFiles.push(parts[1]);
    } else if (parts[0] === 'draw') {
      await writeFile(drawDir, parts[1], entry.data);
    }
  }
  await pruneNodeFiles(nodesDir, keepNodeFiles);
}

export async function readWorkspaceFromDirectory(handle) {
  const fileMap = new Map();
  try {
    fileMap.set('canvas.yaml', await readFileText(handle, 'canvas.yaml'));
  } catch {
    /* empty vault */
  }
  try {
    const drawDir = await handle.getDirectoryHandle('draw');
    fileMap.set('draw/background.json', await readFileText(drawDir, 'background.json'));
  } catch {
    /* optional */
  }
  try {
    const nodesDir = await handle.getDirectoryHandle('nodes');
    for await (const [name, child] of nodesDir.entries()) {
      if (child.kind !== 'file' || !name.endsWith('.md')) continue;
      const file = await child.getFile();
      fileMap.set(`nodes/${name}`, await file.text());
    }
  } catch {
    /* optional */
  }
  return fileMap;
}

export function vaultFileMapHasContent(fileMap) {
  if (!fileMap) return false;
  if (fileMap.get('canvas.yaml') || fileMap.get('canvas.yml')) return true;
  return [...fileMap.keys()].some((name) => String(name).endsWith('.md'));
}
