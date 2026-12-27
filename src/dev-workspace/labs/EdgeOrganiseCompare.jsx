/**
 * Lab: compare production vs curve-fan vs node-spread organise modes.
 */
import React, { useState } from 'react';
import Canvas from '@/pages/Canvas';
import TooltipLayer from '@/components/shell/TooltipLayer';
import {
  EDGE_ORGANISE_MODE_IDS,
  EDGE_ORGANISE_MODES,
} from '@/dev-workspace/devCanvasPresets';
import { DevBackLink, DevWorkspaceBanner } from '@/dev-workspace/DevWorkspaceLayout';
import '@/dev-workspace/dev-workspace.css';

export default function EdgeOrganiseCompare() {
  const [modeId, setModeId] = useState('production');
  const mode = EDGE_ORGANISE_MODES[modeId];

  return (
    <div className="devws-lab-shell">
      <DevWorkspaceBanner />
      <header className="devws-lab-chrome">
        <DevBackLink />
        <h1 className="devws-title" style={{ fontSize: '1.125rem', margin: 0 }}>
          Edge-aware organise comparison
        </h1>
        <div className="devws-mode-tabs" role="tablist" aria-label="Organise mode">
          {EDGE_ORGANISE_MODE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={modeId === id}
              className={`devws-mode-tab${modeId === id ? ' devws-mode-tab--active' : ''}`}
              onClick={() => setModeId(id)}
            >
              {EDGE_ORGANISE_MODES[id].label}
            </button>
          ))}
        </div>
        <p className="devws-mode-summary">{mode.summary}</p>
      </header>
      <div className="devws-lab-canvas">
        <Canvas smoothStrokes {...mode.canvasProps} key={modeId} />
        <TooltipLayer />
      </div>
    </div>
  );
}