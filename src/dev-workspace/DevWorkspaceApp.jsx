/**
 * Router shell for /dev/* — lazy-loaded from App.jsx when dev workspace is enabled.
 */
import React from 'react';
import { devWorkspaceLabId } from '@/lib/appPath';
import '@/dev-workspace/dev-workspace.css';
import DevHub from '@/dev-workspace/DevHub';
import EdgeOrganiseCompare from '@/dev-workspace/labs/EdgeOrganiseCompare';

export default function DevWorkspaceApp({ pathRest = '' }) {
  const lab = devWorkspaceLabId(pathRest);
  if (lab === 'edge-organise') return <EdgeOrganiseCompare />;
  return <DevHub />;
}