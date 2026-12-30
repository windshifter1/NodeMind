import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronRight,
  Clipboard,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Link,
  ListPlus,
  Paintbrush,
  Pilcrow,
  Scissors,
  TextSelect,
} from 'lucide-react';
import {
  insertBlock,
  prefixCurrentLine,
  replaceRange,
  wrapRange,
} from '@/lib/noteEditActions';

function MenuButton({ icon: Icon, label, chevron = false, active = false, onClick, onPointerEnter }) {
  return (
    <button
      type="button"
      className={`nm-context-menu__item${active ? ' is-active' : ''}`}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
    >
      {Icon ? <Icon size={15} strokeWidth={1.75} /> : <span className="nm-context-menu__icon-spacer" />}
      <span className="nm-context-menu__label">{label}</span>
      {chevron ? <ChevronRight size={14} strokeWidth={1.75} /> : null}
    </button>
  );
}

async function readClipboardText() {
  try {
    return await navigator.clipboard.readText();
  } catch {
    return '';
  }
}

async function writeClipboardText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function NoteContextMenu({ open, x = 0, y = 0, target, onClose }) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [submenu, setSubmenu] = useState(null);

  useEffect(() => {
    if (!open) setSubmenu(null);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(x, window.innerWidth - rect.width - 8));
    const top = Math.max(8, Math.min(y, window.innerHeight - rect.height - 8));
    setPos({ left, top });
  }, [open, x, y]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    const onDown = (e) => {
      if (e.target?.closest?.('[data-note-context-menu]')) return;
      onClose?.();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [open, onClose]);

  if (!open || !target) return null;

  const apply = (result) => {
    target.setText(result.next, { start: result.start, end: result.end });
    onClose?.();
  };

  const withRange = (fn) => {
    const text = target.getText();
    const range = target.getRange();
    apply(fn(text, range.start, range.end));
  };

  const runClipboard = async (action) => {
    const text = target.getText();
    const range = target.getRange();
    const selected = text.slice(range.start, range.end);
    if (action === 'copy' || action === 'cut') {
      const payload = selected || text;
      await writeClipboardText(payload);
      if (action === 'cut' && selected) apply(replaceRange(text, range.start, range.end, ''));
      else onClose?.();
      return;
    }
    const clip = await readClipboardText();
    apply(replaceRange(text, range.start, range.end, clip));
  };

  const formatItems = [
    { label: 'Bold', run: () => withRange((text, start, end) => wrapRange(text, start, end, '**', '**', '')) },
    { label: 'Italic', run: () => withRange((text, start, end) => wrapRange(text, start, end, '*', '*', '')) },
    { label: 'Strikethrough', run: () => withRange((text, start, end) => wrapRange(text, start, end, '~~', '~~', '')) },
    { label: 'Code', run: () => withRange((text, start, end) => wrapRange(text, start, end, '`', '`', '')) },
  ];
  const paragraphItems = [
    { label: 'Heading', run: () => withRange((text, start) => prefixCurrentLine(text, start, '## ')) },
    { label: 'Bullet list', run: () => withRange((text, start) => prefixCurrentLine(text, start, '- ')) },
    { label: 'Numbered list', run: () => withRange((text, start) => prefixCurrentLine(text, start, '1. ')) },
    { label: 'Quote', run: () => withRange((text, start) => prefixCurrentLine(text, start, '> ')) },
    { label: 'Body', run: () => withRange((text, start) => prefixCurrentLine(text, start, '')) },
  ];
  const insertItems = [
    { label: 'Horizontal rule', run: () => withRange((text, start, end) => insertBlock(text, start, end, '---')) },
    { label: 'Code block', run: () => withRange((text, start, end) => insertBlock(text, start, end, '```\n\n```')) },
    { label: 'Math', run: () => withRange((text, start, end) => wrapRange(text, start, end, '$', '$', '')) },
  ];
  const submenuItems = submenu === 'format' ? formatItems : submenu === 'paragraph' ? paragraphItems : insertItems;

  return createPortal(
    <div
      ref={menuRef}
      data-note-context-menu
      className="nm-context-menu"
      style={{ left: pos.left, top: pos.top }}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <MenuButton
        icon={Link}
        label="Add link"
        onPointerEnter={() => setSubmenu(null)}
        onClick={() => withRange((text, start, end) => wrapRange(text, start, end, '[[', ']]'))}
      />
      <MenuButton
        icon={ExternalLink}
        label="Add external link"
        onPointerEnter={() => setSubmenu(null)}
        onClick={() =>
          withRange((text, start, end) => {
            const label = text.slice(start, end) || 'link';
            return replaceRange(text, start, end, `[${label}](https://)`);
          })
        }
      />
      <div className="nm-context-menu__sep" />
      <MenuButton
        icon={TextSelect}
        label="Select all"
        onPointerEnter={() => setSubmenu(null)}
        onClick={() => {
          target.selectAll?.();
          onClose?.();
        }}
      />
      <div className="nm-context-menu__branch">
        <MenuButton
          icon={Paintbrush}
          label="Format"
          chevron
          active={submenu === 'format'}
          onPointerEnter={() => setSubmenu('format')}
          onClick={() => setSubmenu('format')}
        />
        <MenuButton
          icon={Pilcrow}
          label="Paragraph"
          chevron
          active={submenu === 'paragraph'}
          onPointerEnter={() => setSubmenu('paragraph')}
          onClick={() => setSubmenu('paragraph')}
        />
        <MenuButton
          icon={ListPlus}
          label="Insert"
          chevron
          active={submenu === 'insert'}
          onPointerEnter={() => setSubmenu('insert')}
          onClick={() => setSubmenu('insert')}
        />
        {submenu ? (
          <div className="nm-context-menu nm-context-menu__flyout">
            {submenuItems.map((item) => (
              <MenuButton key={item.label} label={item.label} onClick={item.run} />
            ))}
          </div>
        ) : null}
      </div>
      <div className="nm-context-menu__sep" />
      <MenuButton icon={Scissors} label="Cut" onPointerEnter={() => setSubmenu(null)} onClick={() => runClipboard('cut')} />
      <MenuButton icon={Copy} label="Copy" onPointerEnter={() => setSubmenu(null)} onClick={() => runClipboard('copy')} />
      <MenuButton
        icon={ClipboardPaste}
        label="Paste"
        onPointerEnter={() => setSubmenu(null)}
        onClick={() => runClipboard('paste')}
      />
      <MenuButton
        icon={Clipboard}
        label="Paste as plain text"
        onPointerEnter={() => setSubmenu(null)}
        onClick={() => runClipboard('paste')}
      />
    </div>,
    document.body
  );
}
