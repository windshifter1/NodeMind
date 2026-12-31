/**
 * Lab: edit the current light and dark part colours.
 */
import React, { useEffect, useMemo, useState } from 'react';
import Canvas from '@/pages/Canvas';
import TooltipLayer from '@/components/shell/TooltipLayer';
import { applyDocumentTheme, persistTheme, readStoredTheme, resolveTheme } from '@/lib/theme';
import {
  PALETTE_PARTS,
  getPalette,
  hexToHsl,
  hslToHex,
  normalizeHex,
  resetPalette,
  setPaletteColour,
  subscribePalette,
} from '@/lib/palette';
import { DevBackLink, DevWorkspaceBanner } from '@/dev-workspace/DevWorkspaceLayout';
import '@/dev-workspace/dev-workspace.css';

function ColourRow({ theme, part, value, onChange }) {
  const [draft, setDraft] = useState(value);
  const hsl = useMemo(() => hexToHsl(value), [value]);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commitHex = (raw) => {
    setDraft(raw);
    const next = normalizeHex(raw);
    if (next) onChange(next);
  };

  return (
    <div className="devws-colour-row">
      <div className="devws-colour-row__head">
        <span className="devws-colour-swatch" style={{ background: value }} aria-hidden />
        <label className="devws-colour-label" htmlFor={`colour-${theme}-${part.id}`}>
          {part.label}
        </label>
        <input
          id={`colour-${theme}-${part.id}`}
          className="devws-colour-hex"
          value={draft}
          spellCheck={false}
          onChange={(event) => commitHex(event.target.value)}
          onBlur={() => setDraft(value)}
          aria-label={`${part.label} hex`}
        />
      </div>
      <label className="devws-colour-slider">
        <span>Saturation</span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(hsl.s)}
          onChange={(event) => onChange(hslToHex(hsl.h, Number(event.target.value), hsl.l))}
        />
        <span>{Math.round(hsl.s)}</span>
      </label>
      <label className="devws-colour-slider">
        <span>Lightness</span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(hsl.l)}
          onChange={(event) => onChange(hslToHex(hsl.h, hsl.s, Number(event.target.value)))}
        />
        <span>{Math.round(hsl.l)}</span>
      </label>
    </div>
  );
}

export default function ColourLab() {
  const [theme, setTheme] = useState(() => resolveTheme(readStoredTheme()));
  const [palette, setPalette] = useState(() => getPalette());
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => subscribePalette(setPalette), []);

  const showTheme = (next) => {
    setTheme(next);
    persistTheme(next);
    applyDocumentTheme(next);
    setPreviewKey((key) => key + 1);
  };

  return (
    <div className="devws-lab-shell">
      <DevWorkspaceBanner />
      <header className="devws-lab-chrome">
        <DevBackLink />
        <h1 className="devws-title" style={{ fontSize: '1.125rem', margin: 0 }}>
          Colour lab
        </h1>
        <p className="devws-mode-summary">
          Edit the current part colours. Hex codes, saturation, and lightness. Nothing else is added.
        </p>
      </header>
      <div className="devws-colour-body">
        <aside className="devws-colour-panel">
          <div className="devws-mode-tabs" role="tablist" aria-label="Theme colours">
            {['light', 'dark'].map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={theme === id}
                className={`devws-mode-tab${theme === id ? ' devws-mode-tab--active' : ''}`}
                onClick={() => showTheme(id)}
              >
                {id === 'light' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>
          {PALETTE_PARTS[theme].map((part) => (
            <ColourRow
              key={`${theme}-${part.id}`}
              theme={theme}
              part={part}
              value={palette[theme][part.id]}
              onChange={(hex) => setPaletteColour(theme, part.id, hex)}
            />
          ))}
          <button type="button" className="devws-mode-tab" onClick={() => resetPalette()}>
            Reset colours
          </button>
        </aside>
        <div className="devws-lab-canvas">
          <Canvas smoothStrokes key={previewKey} />
          <TooltipLayer />
        </div>
      </div>
    </div>
  );
}
