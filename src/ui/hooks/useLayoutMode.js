/**
 * Layout mode for adaptive chrome (wide desktop vs narrow touch).
 * Uses the same heuristic as onboarding — chrome reflow only, not a second UI skin.
 */
import { useEffect, useState } from 'react';
import { isDesktopPlatform } from '@/lib/onboarding';

export function useLayoutMode() {
  const [wide, setWide] = useState(() => isDesktopPlatform());

  useEffect(() => {
    const mq = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    if (!mq) return undefined;
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  return wide ? 'wide' : 'narrow';
}