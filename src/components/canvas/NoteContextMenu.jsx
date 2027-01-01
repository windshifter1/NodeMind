import React, { useRef } from 'react';
import {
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
import {
  AnchoredContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '@/ui';

function MenuItem({ icon: Icon, label, onClick }) {
  return (
    <ContextMenuItem onClick={onClick}>
      {Icon ? <Icon size={15} strokeWidth={2} /> : <span className="nm-context-menu__icon-spacer" />}
      <span className="nm-context-menu__label">{label}</span>
    </ContextMenuItem>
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
  const snapRef = useRef(null);
  if (open && target) {
    if (!snapRef.current) {
      snapRef.current = { text: target.getText(), range: target.getRange() };
    }
  } else {
    snapRef.current = null;
  }

  if (!open || !target) return null;

  const snapshot = () => snapRef.current || { text: target.getText(), range: target.getRange() };

  const apply = (result) => {
    target.setText(result.next, { start: result.start, end: result.end });
    onClose?.();
  };

  const withRange = (fn) => {
    const { text, range } = snapshot();
    apply(fn(text, range.start, range.end));
  };

  const runClipboard = async (action) => {
    const { text, range } = snapshot();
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

  return (
    <AnchoredContextMenu open={open} x={x} y={y} onClose={onClose} finalFocus={false} data-note-context-menu>
      <MenuItem
        icon={Link}
        label="Add link"
        onClick={() => withRange((text, start, end) => wrapRange(text, start, end, '[[', ']]'))}
      />
      <MenuItem
        icon={ExternalLink}
        label="Add external link"
        onClick={() =>
          withRange((text, start, end) => {
            const label = text.slice(start, end) || 'link';
            return replaceRange(text, start, end, `[${label}](https://)`);
          })
        }
      />
      <ContextMenuSeparator />
      <MenuItem
        icon={TextSelect}
        label="Select all"
        onClick={() => {
          target.selectAll?.();
          onClose?.();
        }}
      />
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <Paintbrush size={15} strokeWidth={2} />
          <span className="nm-context-menu__label">Format</span>
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="nm-context-menu__flyout">
          {formatItems.map((item) => (
            <MenuItem key={item.label} label={item.label} onClick={item.run} />
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <Pilcrow size={15} strokeWidth={2} />
          <span className="nm-context-menu__label">Paragraph</span>
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="nm-context-menu__flyout">
          {paragraphItems.map((item) => (
            <MenuItem key={item.label} label={item.label} onClick={item.run} />
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <ListPlus size={15} strokeWidth={2} />
          <span className="nm-context-menu__label">Insert</span>
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="nm-context-menu__flyout">
          {insertItems.map((item) => (
            <MenuItem key={item.label} label={item.label} onClick={item.run} />
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuSeparator />
      <MenuItem icon={Scissors} label="Cut" onClick={() => runClipboard('cut')} />
      <MenuItem icon={Copy} label="Copy" onClick={() => runClipboard('copy')} />
      <MenuItem icon={ClipboardPaste} label="Paste" onClick={() => runClipboard('paste')} />
      <MenuItem icon={Clipboard} label="Paste as plain text" onClick={() => runClipboard('paste')} />
    </AnchoredContextMenu>
  );
}
