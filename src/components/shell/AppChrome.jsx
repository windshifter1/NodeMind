/**
 * Single entry for app chrome (top bar / mobile workflow bar).
 * Wide layout: nm-topbar + Toolbar. Narrow: MobileChrome (migrating to UnifiedUI reflow).
 */
import React from 'react';
import Toolbar from '@/components/canvas/Toolbar';
import MobileChrome from '@/components/canvas/MobileChrome';
import { useLayoutMode } from '@/ui';

export default function AppChrome({
  workspaceName,
  zoom,
  toolbarProps,
  mobileProps,
}) {
  const layoutMode = useLayoutMode();

  if (layoutMode === 'wide') {
    return (
      <header className="nm-topbar">
        <h1 className="nm-topbar__title">{workspaceName}</h1>
        <span className="nm-topbar__meta">{Math.round(zoom * 100)}%</span>
        <Toolbar {...toolbarProps} />
      </header>
    );
  }

  return <MobileChrome {...mobileProps} />;
}