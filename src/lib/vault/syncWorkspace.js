import { importVaultFiles, workspaceToVaultEntries } from './exportZip.js';
import {
  ensureVaultPermission,
  fsAccessSupported,
  loadStoredVaultHandle,
  pickVaultDirectory,
  queryVaultPermission,
  readWorkspaceFromDirectory,
  vaultFileMapHasContent,
  writeWorkspaceToDirectory,
} from './fsAccess.js';
import { loadVaultMirror, saveVaultMirror } from './idbMirror.js';

export function vaultFilesFromWorkspace(workspace) {
  const files = {};
  workspaceToVaultEntries(workspace).forEach((entry) => {
    files[entry.name] = entry.data;
  });
  return files;
}

export async function mirrorWorkspaceToIdb(workspace) {
  if (!workspace) return;
  await saveVaultMirror(workspace.id, vaultFilesFromWorkspace(workspace));
}

export async function writeGrantedVaultFolder(workspace) {
  if (!workspace || !fsAccessSupported()) return { ok: false, reason: 'no-fsa' };
  const handle = await loadStoredVaultHandle();
  if (!handle) return { ok: false, reason: 'no-handle' };
  const allowed = await ensureVaultPermission(handle, 'readwrite');
  if (!allowed) return { ok: false, reason: 'permission' };
  await writeWorkspaceToDirectory(handle, workspace, workspaceToVaultEntries);
  return { ok: true, target: 'folder' };
}

export async function syncWorkspaceToVault(workspace) {
  if (!workspace) return { ok: false, reason: 'no-workspace' };
  await mirrorWorkspaceToIdb(workspace);
  if (!fsAccessSupported()) return { ok: true, target: 'idb' };
  const handle = await loadStoredVaultHandle();
  if (!handle) return { ok: true, target: 'idb' };
  const permission = await queryVaultPermission(handle, 'readwrite');
  if (permission !== 'granted') return { ok: true, target: 'idb', reason: 'permission' };
  await writeWorkspaceToDirectory(handle, workspace, workspaceToVaultEntries);
  return { ok: true, target: 'folder' };
}

export async function openVaultFolder(currentWorkspace) {
  const handle = await pickVaultDirectory();
  const fileMap = await readWorkspaceFromDirectory(handle);
  if (vaultFileMapHasContent(fileMap)) {
    return { mode: 'imported', workspace: importVaultFiles(fileMap) };
  }
  if (currentWorkspace) {
    await writeWorkspaceToDirectory(handle, currentWorkspace, workspaceToVaultEntries);
    await mirrorWorkspaceToIdb(currentWorkspace);
    return { mode: 'bound', workspace: currentWorkspace };
  }
  return { mode: 'imported', workspace: importVaultFiles(fileMap) };
}

export async function restoreGrantedVault() {
  if (!fsAccessSupported()) return null;
  const handle = await loadStoredVaultHandle();
  if (!handle) return null;
  const permission = await queryVaultPermission(handle, 'readwrite');
  if (permission !== 'granted') return null;
  try {
    const fileMap = await readWorkspaceFromDirectory(handle);
    if (!vaultFileMapHasContent(fileMap)) return null;
    return importVaultFiles(fileMap);
  } catch {
    return null;
  }
}

export async function restoreVaultFromMirror() {
  const mirror = await loadVaultMirror();
  if (!mirror?.files) return null;
  const fileMap = new Map(Object.entries(mirror.files));
  if (!fileMap.has('canvas.yaml') && ![...fileMap.keys()].some((k) => String(k).endsWith('.md'))) {
    return null;
  }
  return importVaultFiles(fileMap);
}

export { fsAccessSupported, loadStoredVaultHandle };
