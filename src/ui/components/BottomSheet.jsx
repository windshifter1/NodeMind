/**
 * Bottom sheet overlay — same markup pattern as NodeTypeMenu (Gen II, not liquid glass).
 */
import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import IconButton from '@/ui/components/IconButton';

export default function BottomSheet({ open, onClose, title, children, className = '' }) {
  if (!open) return null;

  const ui = (
    <>
      <button
        type="button"
        className="nm-mobile__sheet-backdrop"
        style={{ position: 'fixed', zIndex: 60 }}
        aria-label="Close sheet"
        onClick={onClose}
      />
      <div
        className={`nm-mobile__sheet-host flex items-end justify-center ${className}`.trim()}
        style={{ position: 'fixed', zIndex: 70 }}
      >
        <div
          className="nm-mobile__sheet nm-mobile__chrome"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="nm-mobile__sheet-head">
            <p className="nm-mobile__sheet-title">{title}</p>
            <IconButton
              title="Close"
              className="nm-mobile__sheet-close"
              onClick={onClose}
              icon={<X size={16} strokeWidth={1.75} />}
            />
          </div>
          <div className="nm-mobile__sheet-grid">{children}</div>
        </div>
      </div>
    </>
  );

  return typeof document !== 'undefined' ? createPortal(ui, document.body) : ui;
}