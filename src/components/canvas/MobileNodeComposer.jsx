import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { SlidersHorizontal } from 'lucide-react';
import { displayNodeTitle, isNoteNode } from '@/lib/nodeTypes';
import { joinNoteMarkdown, splitNoteMarkdown, syncTitleIntoMarkdown } from '@/lib/markdownNote';
import { handleEnclosedPairKeyDown } from '@/lib/noteEditActions';
import { isMobileKeyboardOpen } from '@/lib/lockMobileViewport';
import ToolbarButton from '@/ui/components/ToolbarButton';
import './mobileNodeComposer.css';

const IOS_KEYBOARD_EASE = [0.32, 0.72, 0, 1];
const IOS_KEYBOARD_DURATION = 0.25;
const OPEN_GRACE_MS = 700;
const KEYBOARD_SETTLE_MS = 280;

function focusInput(el) {
  if (!el || typeof el.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    el.focus();
  }
}

function scheduleComposerFocus(el) {
  if (!el) return () => {};
  focusInput(el);
  const raf = requestAnimationFrame(() => focusInput(el));
  const timers = [0, 48, 120, 260].map((ms) => window.setTimeout(() => focusInput(el), ms));
  return () => {
    cancelAnimationFrame(raf);
    timers.forEach((id) => window.clearTimeout(id));
  };
}

export default function MobileNodeComposer({
  open,
  node,
  initialField = 'content',
  focusSeq = 0,
  onUpdate,
  onOpenEdit,
  onClose,
}) {
  const titleRef = useRef(null);
  const bodyRef = useRef(null);
  const sheetRef = useRef(null);
  const lastNodeRef = useRef(null);
  const openedAtRef = useRef(0);
  const keyboardSeenRef = useRef(false);
  const focusFieldRef = useRef(initialField);
  const dismissGuardRef = useRef(false);

  if (node) lastNodeRef.current = node;
  const displayNode = node ?? lastNodeRef.current;

  useEffect(() => {
    document.documentElement.classList.toggle('nm-node-composer-open', open);
    return () => document.documentElement.classList.remove('nm-node-composer-open');
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    openedAtRef.current = Date.now();
    keyboardSeenRef.current = false;
    focusFieldRef.current = initialField;
    dismissGuardRef.current = true;
    const guardTimer = window.setTimeout(() => {
      dismissGuardRef.current = false;
    }, OPEN_GRACE_MS);
    return () => window.clearTimeout(guardTimer);
  }, [open, initialField, node?.id, focusSeq]);

  useEffect(() => {
    if (!open || !displayNode) return undefined;
    focusFieldRef.current = initialField;
    const focusTitle = initialField === 'title' || !isNoteNode(displayNode);
    const el = focusTitle ? titleRef.current : bodyRef.current;
    return scheduleComposerFocus(el);
  }, [open, displayNode?.id, initialField, focusSeq]);

  const tryDismissAfterKeyboard = useCallback(() => {
    if (!open || dismissGuardRef.current) return;
    if (Date.now() - openedAtRef.current < OPEN_GRACE_MS) return;
    const inComposer = document.activeElement?.closest?.('.nm-mobile-node-composer');
    if (inComposer) return;

    const keyboardOpen = isMobileKeyboardOpen();
    if (keyboardOpen) keyboardSeenRef.current = true;
    if (!keyboardSeenRef.current) return;
    if (keyboardOpen) return;

    onClose?.();
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    let settleTimer = null;
    const onVv = () => {
      if (isMobileKeyboardOpen()) keyboardSeenRef.current = true;
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(tryDismissAfterKeyboard, KEYBOARD_SETTLE_MS);
    };
    window.visualViewport?.addEventListener('resize', onVv);
    return () => {
      window.visualViewport?.removeEventListener('resize', onVv);
      window.clearTimeout(settleTimer);
    };
  }, [open, tryDismissAfterKeyboard]);

  useEffect(() => {
    if (!open) return undefined;
    const onFocusIn = (event) => {
      if (event.target?.closest?.('.nm-mobile-node-composer')) {
        keyboardSeenRef.current = true;
      }
    };
    document.addEventListener('focusin', onFocusIn, true);
    return () => document.removeEventListener('focusin', onFocusIn, true);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (dismissGuardRef.current) return;
      if (event.target?.closest?.('.nm-mobile-node-composer')) return;
      if (event.target?.closest?.('[data-note-node]')) return;
      if (event.target?.closest?.('[data-mobile-chrome]')) return;
      const active = document.activeElement;
      if (active?.closest?.('.nm-mobile-node-composer')) {
        active.blur();
      }
      onClose?.();
    };
    const attachTimer = window.setTimeout(() => {
      document.addEventListener('pointerdown', onPointerDown, true);
    }, OPEN_GRACE_MS);
    return () => {
      window.clearTimeout(attachTimer);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [open, onClose]);

  const titleValue = displayNode
    ? isNoteNode(displayNode)
      ? splitNoteMarkdown(displayNode.content ?? '', displayNodeTitle(displayNode)).title
      : displayNode.title ?? ''
    : '';
  const noteBody = displayNode
    ? splitNoteMarkdown(displayNode.content ?? '', displayNodeTitle(displayNode)).body
    : '';

  const sheet = displayNode ? (
    <motion.div
      ref={sheetRef}
      className="nm-mobile-node-composer__sheet nm-mobile__chrome"
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.99 }}
      transition={{ duration: IOS_KEYBOARD_DURATION, ease: IOS_KEYBOARD_EASE }}
    >
      <div className="nm-mobile-node-composer__handle" aria-hidden />
      <div className="nm-mobile-node-composer__chips">
        <input
          ref={titleRef}
          type="text"
          enterKeyHint="done"
          value={titleValue}
          onChange={(e) => {
            if (!open) return;
            const title = e.target.value;
            if (isNoteNode(displayNode)) {
              onUpdate?.({
                title,
                content: syncTitleIntoMarkdown(displayNode.content, title),
              });
              return;
            }
            onUpdate?.({ title });
          }}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder={displayNodeTitle(displayNode)}
          aria-label="Node title"
          className="nm-mobile-node-composer__title"
        />
        <ToolbarButton
          title="Edit node"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => onOpenEdit?.(displayNode.id)}
          className="nm-mobile-node-composer__edit gap-1.5 px-3"
        >
          <SlidersHorizontal size={15} strokeWidth={1.75} />
          <span className="text-sm font-medium">Edit</span>
        </ToolbarButton>
      </div>
      {isNoteNode(displayNode) ? (
        <textarea
          ref={bodyRef}
          value={noteBody}
          onChange={(e) => {
            if (!open) return;
            const title = splitNoteMarkdown(
              displayNode.content ?? '',
              displayNodeTitle(displayNode)
            ).title;
            onUpdate?.({ content: joinNoteMarkdown(title, e.target.value), title });
          }}
          onKeyDown={(e) => {
            handleEnclosedPairKeyDown(e, (next) => {
              if (!open) return;
              const title = splitNoteMarkdown(
                displayNode.content ?? '',
                displayNodeTitle(displayNode)
              ).title;
              onUpdate?.({ content: joinNoteMarkdown(title, next), title });
            });
          }}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder="Write in Markdown…"
          aria-label="Note content"
          rows={3}
          className="nm-mobile-node-composer__body"
        />
      ) : null}
    </motion.div>
  ) : null;

  const ui = (
    <AnimatePresence mode="wait">
      {open && displayNode ? (
        <motion.div
          key={displayNode.id}
          className="nm-mobile-node-composer"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: IOS_KEYBOARD_EASE }}
        >
          {sheet}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(ui, document.body) : ui;
}