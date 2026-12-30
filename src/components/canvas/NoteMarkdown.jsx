import React, { useMemo } from 'react';
import { SpringCheck } from '@/react-bits';
import {
  parseNoteMarkdownBlocks,
  renderNoteMarkdown,
  renderNoteMarkdownInline,
} from '@/lib/markdownNote';

export default function NoteMarkdown({
  content,
  className = 'nm-note-md',
  onTaskToggle,
}) {
  const blocks = useMemo(() => parseNoteMarkdownBlocks(content), [content]);

  return (
    <div className={className}>
      {blocks.map((block, index) => {
        if (block.type === 'markdown') {
          if (!block.text.trim()) return null;
          return (
            <div
              key={`md-${index}`}
              dangerouslySetInnerHTML={{ __html: renderNoteMarkdown(block.text) }}
            />
          );
        }
        const label = block.text || (block.checked ? 'Completed task' : 'Task');
        return (
          <div
            key={`task-${block.index}`}
            className="nm-md-task"
            style={block.indent ? { paddingLeft: `${Math.min(block.indent, 8) * 0.55}em` } : undefined}
          >
            <SpringCheck
              className="nm-md-task__check"
              label={(
                <span
                  className="nm-md-task__label"
                  dangerouslySetInnerHTML={{
                    __html: renderNoteMarkdownInline(block.text) || ' ',
                  }}
                />
              )}
              checked={block.checked}
              onChange={(next) => onTaskToggle?.(block.index, next)}
              color="currentColor"
              fillColor="currentColor"
              checkColor="var(--nm-accent-ink)"
              boxSize={16}
              boxRadius={4}
              fontSize={14}
              strike="left"
              ariaLabel={label}
            />
          </div>
        );
      })}
    </div>
  );
}
