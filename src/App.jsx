import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import Canvas from '@/pages/Canvas';
import { getAppPath, matchDevWorkspacePath } from '@/lib/appPath';
import { lockMobileViewport } from '@/lib/lockMobileViewport';
import TooltipLayer from '@/components/shell/TooltipLayer';

const DevWorkspaceApp = lazy(() => import('@/dev-workspace/DevWorkspaceApp'));

function isDevWorkspaceEnabled() {
  return import.meta.env.DEV || import.meta.env.VITE_DEV_WORKSPACE === 'true';
}

export default function App() {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
  const [path, setPath] = useState(() => getAppPath());

  useEffect(() => {
    return lockMobileViewport();
  }, []);

  useEffect(() => {
    const sync = () => setPath(getAppPath());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const devMatch = useMemo(() => matchDevWorkspacePath(path), [path]);
  const showDevWorkspace = isDevWorkspaceEnabled() && devMatch;

  const frame = (node) => (
    <>
      {node}
      {!showDevWorkspace ? <TooltipLayer /> : null}
    </>
  );

  if (showDevWorkspace) {
    return (
      <Suspense
        fallback={
          <div className="devws-root devws-layout">
            <p className="devws-subtitle">Loading developer workspace…</p>
          </div>
        }
      >
        <DevWorkspaceApp pathRest={devMatch.rest} />
      </Suspense>
    );
  }

  return frame(
    <div className="relative h-full w-full overflow-hidden bg-nm-canvas">
      <Canvas smoothStrokes />
      {offline ? (
        <div
          className="absolute z-[120] rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-700 shadow-lg backdrop-blur dark:text-amber-100"
          style={{
            right: 'calc(0.75rem + var(--safe-right))',
            bottom: 'calc(0.75rem + var(--safe-bottom))',
          }}
        >
          Offline mode
        </div>
      ) : null}
    </div>
  );
}