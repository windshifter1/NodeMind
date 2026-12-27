/**
 * Maps lab mode ids to props passed into <Canvas />.
 * Keep experiment flags here — do not fork Canvas internals in dev-workspace.
 */

/** @typedef {'production' | 'curve-fan' | 'node-spread'} EdgeOrganiseModeId */

/** @type {Record<EdgeOrganiseModeId, { label: string, summary: string, canvasProps: object }>} */
export const EDGE_ORGANISE_MODES = {
  production: {
    label: 'Production',
    summary: 'Default shipping behaviour: standard auto-organise and edge routing.',
    canvasProps: {
      edgeAwareLayout: false,
      edgeAwareMode: null,
      edgeCurveFan: false,
    },
  },
  'curve-fan': {
    label: 'Curve fan (was /dev)',
    summary: 'Edge-aware layout with lateral curve fan so overlapping edge corridors bend apart.',
    canvasProps: {
      edgeAwareLayout: true,
      edgeAwareMode: 'curve-fan',
      edgeCurveFan: true,
    },
  },
  'node-spread': {
    label: 'Node spread (was /dev2)',
    summary: 'Edge-aware layout that moves nodes to open overlapping edge corridors (no curve fan).',
    canvasProps: {
      edgeAwareLayout: true,
      edgeAwareMode: 'node-spread',
      edgeCurveFan: false,
    },
  },
};

export const EDGE_ORGANISE_MODE_IDS = /** @type {const} */ (Object.keys(EDGE_ORGANISE_MODES));