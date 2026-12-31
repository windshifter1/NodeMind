/**
 * Single entry for app chrome (floating canvas tools / mobile workflow bar).
 * Wide layout: floating canvas name + Warm Tooltip utilities. Narrow: MobileChrome.
 */
import React, { useRef } from 'react';
import Toolbar from '@/components/canvas/Toolbar';
import MobileChrome from '@/components/canvas/MobileChrome';
import { VariableProximity, WarmTooltipGroup } from '@/react-bits';
import { useLayoutMode } from '@/ui';

export default function AppChrome({
  workspaceName,
  toolbarProps,
  mobileProps,
}) {
  const layoutMode = useLayoutMode();
  const titleRef = useRef(null);

  if (layoutMode === 'wide') {
    return (
      <div className="nm-float-chrome">
        <h1 ref={titleRef} className="nm-float-chrome__title">
          <VariableProximity
            label={workspaceName || 'Untitled'}
            containerRef={titleRef}
            radius={90}
            falloff="linear"
            smoothing={0.18}
            fromFontVariationSettings="'wght' 420, 'opsz' 14"
            toFontVariationSettings="'wght' 780, 'opsz' 36"
            fromColor="var(--nm-canvas-ink)"
            toColor="var(--nm-canvas-ink)"
            fontSize={15}
          />
        </h1>
        <WarmTooltipGroup delay={280} warmWindow={320} travel={280} lean={6}>
          <Toolbar {...toolbarProps} />
        </WarmTooltipGroup>
      </div>
    );
  }

  return <MobileChrome {...mobileProps} />;
}
