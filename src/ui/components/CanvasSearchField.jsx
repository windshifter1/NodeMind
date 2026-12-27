/**
 * Canvas list search — matches desktop nm-sidebar__search styling.
 */
import React from 'react';
import { Search, X } from 'lucide-react';

export default function CanvasSearchField({
  value,
  onChange,
  placeholder = 'Search canvases',
  'aria-label': ariaLabel,
  className = '',
  inputRef,
  showCancelButton = false,
  onCancel,
  autoFocus = false,
}) {
  React.useEffect(() => {
    if (!autoFocus || !inputRef?.current) return undefined;
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [autoFocus, inputRef]);

  return (
    <div className={`nm-sidebar__search nm-sidebar__mobile-search ${className}`.trim()}>
      <Search size={16} strokeWidth={1.75} aria-hidden className="shrink-0" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        enterKeyHint="search"
      />
      {value && showCancelButton ? (
        <button
          type="button"
          className="nm-sidebar__iconbtn"
          title="Clear search"
          aria-label="Clear search"
          onClick={() => {
            onChange?.('');
            onCancel?.();
          }}
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      ) : null}
    </div>
  );
}