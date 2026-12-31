/** Pathname relative to Vite `base` (e.g. `/`, `/dev/labs/edge-organise`). */
export function getAppPath() {
  const base = String(import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  let path = typeof window !== 'undefined' ? window.location.pathname : '/';
  if (base && path.startsWith(base)) {
    path = path.slice(base.length) || '/';
  }
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return path;
}

/**
 * Developer workspace routes (not shipped in production).
 * @returns {{ rest: string } | null}
 */
export function matchDevWorkspacePath(path = getAppPath()) {
  if (path === '/dev' || path.startsWith('/dev/')) {
    const rest = path === '/dev' ? '' : path.slice('/dev/'.length);
    return { rest };
  }
  return null;
}

/** @param {string} rest - segment after /dev/ */
export function devWorkspaceLabId(rest) {
  if (!rest) return 'hub';
  if (rest === 'labs/edge-organise' || rest.startsWith('labs/edge-organise/')) return 'edge-organise';
  if (rest === 'labs/colours' || rest.startsWith('labs/colours/')) return 'colours';
  return rest.split('/')[0] || 'hub';
}