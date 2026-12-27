/**
 * Compact icon control for mobile chrome and tool strips (Gen II tokens).
 */
import React from 'react';

export default function IconButton({
  title,
  active = false,
  primary = false,
  orb = false,
  className = '',
  onClick,
  disabled,
  children,
  icon,
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className={[
        'nm-mobile__btn',
        orb ? 'nm-mobile__orb' : '',
        primary ? 'nm-mobile__btn--primary' : '',
        active ? 'nm-mobile__btn--active' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {icon ?? children}
    </button>
  );
}