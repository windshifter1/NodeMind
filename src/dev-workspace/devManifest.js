/**
 * Registry of labs in the /dev workspace. Add one object per experiment.
 * @typedef {{ id: string, title: string, description: string, route: string, status: 'wip' | 'stable' | 'archived' }} DevLabEntry
 */

/** @type {DevLabEntry[]} */
export const DEV_LABS = [
  {
    id: 'edge-organise',
    title: 'Edge-aware organise',
    description:
      'Compare production organise with curve-fan (old /dev) and node-spread (old /dev2). Same canvas engine — only layout/edge props change.',
    route: '/dev/labs/edge-organise',
    status: 'wip',
  },
];