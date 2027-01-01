/** Touch and pen holds stand in for a right-click. Mouse keeps the real button. */

export const LONG_PRESS_MS = 500;
export const LONG_PRESS_SLOP = 10;

let longPressAt = 0;
let holdReleased = false;
let dispatching = false;
let suppressNativeUntil = 0;

export function markLongPress() {
  longPressAt = performance.now();
  holdReleased = false;
}

export function longPressPending() {
  return longPressAt > 0 && performance.now() - longPressAt < 1200;
}

export function clearLongPress() {
  longPressAt = 0;
  holdReleased = false;
}

function isTouchLike(event) {
  return event.pointerType === 'touch' || event.pointerType === 'pen';
}

function isEditableTarget(target) {
  return !!target?.closest?.(
    'input, textarea, select, option, [contenteditable="true"], .hold-button',
  );
}

function dispatchContextMenu(target, clientX, clientY) {
  const node = target instanceof Element ? target : document.body;
  dispatching = true;
  suppressNativeUntil = performance.now() + 700;
  markLongPress();
  node.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX,
      clientY,
      button: 2,
      buttons: 2,
      view: window,
    }),
  );
  dispatching = false;
}

/** Install once. Returns a disposer. */
export function installLongPressContextMenu() {
  let timer = 0;
  let gesture = null;

  const clearTimer = () => {
    if (timer) window.clearTimeout(timer);
    timer = 0;
  };

  const cancel = () => {
    clearTimer();
    gesture = null;
  };

  const onPointerDown = (event) => {
    if (holdReleased && longPressPending()) clearLongPress();
    if (!isTouchLike(event) || !event.isPrimary) return;
    if (isEditableTarget(event.target)) {
      cancel();
      return;
    }
    gesture = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      target: event.target,
    };
    clearTimer();
    timer = window.setTimeout(() => {
      timer = 0;
      if (!gesture) return;
      const point = gesture;
      gesture = null;
      const hit = document.elementFromPoint(point.x, point.y) || point.target;
      if (isEditableTarget(hit)) return;
      dispatchContextMenu(hit, point.x, point.y);
    }, LONG_PRESS_MS);
  };

  const onPointerMove = (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.hypot(dx, dy) > LONG_PRESS_SLOP) cancel();
  };

  const onPointerUp = (event) => {
    if (gesture && event.pointerId === gesture.id) cancel();
    if (longPressPending()) holdReleased = true;
  };

  const onContextMenu = (event) => {
    if (dispatching) return;
    if (!event.isTrusted) return;
    if (performance.now() < suppressNativeUntil) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    // A native long-press menu arrived first. Keep our timer from opening a second one.
    if (gesture) {
      cancel();
      markLongPress();
    }
  };

  const onClickCapture = (event) => {
    if (!longPressPending()) return;
    event.preventDefault();
    event.stopPropagation();
  };

  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('pointermove', onPointerMove, true);
  window.addEventListener('pointerup', onPointerUp, true);
  window.addEventListener('pointercancel', onPointerUp, true);
  window.addEventListener('contextmenu', onContextMenu, true);
  window.addEventListener('click', onClickCapture, true);

  return () => {
    cancel();
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('pointermove', onPointerMove, true);
    window.removeEventListener('pointerup', onPointerUp, true);
    window.removeEventListener('pointercancel', onPointerUp, true);
    window.removeEventListener('contextmenu', onContextMenu, true);
    window.removeEventListener('click', onClickCapture, true);
  };
}
