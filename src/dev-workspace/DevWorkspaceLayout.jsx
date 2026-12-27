/**
 * Shell for all /dev routes. Visually distinct from Noded product.
 * Imported only from DevWorkspaceApp.jsx — not from product code.
 */
import React from 'react';
import { ArrowLeft } from 'lucide-react';
import './dev-workspace.css';

export function DevWorkspaceBanner() {
  return (
    <div className="devws-banner" role="note">
      Developer workspace — not shipped in production builds
    </div>
  );
}

export function DevHubLayout({ children }) {
  return (
    <div className="devws-root">
      <DevWorkspaceBanner />
      <main className="devws-layout">{children}</main>
    </div>
  );
}

export function DevBackLink({ href = '/dev', children = 'Back to dev hub' }) {
  const base = String(import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const full = `${base}${href}`.replace(/([^:]\/)\/+/g, '$1');
  return (
    <a href={full} className="devws-back">
      <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
      {children}
    </a>
  );
}