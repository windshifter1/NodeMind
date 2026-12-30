import { KV_STORE, withAppDb, kvGet, kvPut } from '../idb.js';

const MIRROR_KEY = 'vault-idb-mirror';

/** Persist a map of vault relative paths → file text for browsers without FSA. */
export async function saveVaultMirror(workspaceId, files) {
  const payload = {
    workspaceId: workspaceId || null,
    savedAt: new Date().toISOString(),
    files: files || {},
  };
  await withAppDb(async (db) => {
    await kvPut(db, MIRROR_KEY, payload);
  });
}

export async function loadVaultMirror() {
  try {
    return await withAppDb(async (db) => kvGet(db, MIRROR_KEY));
  } catch {
    return null;
  }
}

export { KV_STORE };
