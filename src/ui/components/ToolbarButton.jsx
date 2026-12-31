/**
 * UnifiedUI toolbar control — matches desktop nm-toolbar__btn styling (Gen II).
 * Used in the top bar and anywhere a compact chrome button is needed.
 */
import React from 'react';

export default function ToolbarButton({
  children,
  onClick,
  title,
  'aria-label': ariaLabel,
  disabled = false,
  active = false,
  className = '',
  'data-selection-arm-button': selectionArmButton,
}) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      title={title}
      aria-label={ariaLabel || title}
      disabled={disabled}
      data-selection-arm-button={selectionArmButton ? '' : undefined}
      className={`nm-toolbar__btn inline-flex shrink-0 items-center justify-center rounded-md p-1.5 transition ${
        disabled
          ? 'cursor-not-allowed text-nm-text-subtle'
          : active
            ? 'bg-nm-hover-strong text-nm-text'
            : 'text-nm-text-secondary hover:bg-nm-hover hover:text-nm-text'
      } ${className}`}
    >
      {children}
    </button>
  );
}