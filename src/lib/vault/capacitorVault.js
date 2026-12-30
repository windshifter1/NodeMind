/**
 * Capacitor / mobile folder access is best-effort.
 * Android WebView may expose the File System Access API; otherwise the app
 * keeps the IndexedDB mirror and zip import/export.
 */
export function capacitorVaultSupported() {
  return typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
}
