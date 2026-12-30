/**
 * Vendored from React Bits Branched Menu (DavidHDev/react-bits).
 * Source: https://reactbits.dev/micro/branched-menu
 * Local changes: nested branches, folder rows, and controlled selection.
 */
import { isValidElement, useLayoutEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import './BranchedMenu.css';

const MARK = 16;

const renderIcon = (icon) =>
  isValidElement(icon) ? icon : <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} />;

function itemKey(item) {
  return item.value ?? item.label;
}

function childrenOf(item) {
  return Array.isArray(item?.children) ? item.children : null;
}

function containsValue(item, value) {
  if (!item || value == null) return false;
  if (itemKey(item) === value) return true;
  return (childrenOf(item) || []).some((child) => containsValue(child, value));
}

function BranchTree({
  items,
  depth,
  active,
  open,
  indent,
  trunk,
  radius,
  rowHeight,
  onSelect,
  onToggle,
}) {
  const treeRef = useRef(null);
  const rowRefs = useRef([]);
  const [paths, setPaths] = useState({ base: [], reach: [], height: 0, activeIndex: -1 });

  const r = Math.max(0, Math.min(radius, rowHeight / 2 - 2, indent - trunk - 8));
  const endX = Math.max(trunk, indent - 8);

  useLayoutEffect(() => {
    const tree = treeRef.current;
    if (!tree) return undefined;
    const measure = () => {
      const centers = items.map((_, index) => {
        const row = rowRefs.current[index];
        if (!row) return 0;
        return row.offsetTop + row.offsetHeight / 2;
      });
      const activeIndex = items.findIndex((item) => containsValue(item, active));
      const base = [];
      if (centers.length) {
        const last = centers[centers.length - 1];
        base.push(`M ${trunk} 0 V ${Math.max(0, last - r)}`);
        centers.forEach((y) => {
          base.push(`M ${trunk} ${y - r} A ${r} ${r} 0 0 0 ${trunk + r} ${y} H ${endX}`);
        });
      }
      const reach =
        activeIndex >= 0
          ? `M ${trunk} 0 V ${centers[activeIndex] - r} A ${r} ${r} 0 0 0 ${trunk + r} ${centers[activeIndex]} H ${endX}`
          : '';
      const reachLength =
        activeIndex >= 0
          ? centers[activeIndex] - r + (Math.PI * r) / 2 + Math.max(0, endX - trunk - r)
          : 0;
      setPaths({
        base,
        reach,
        reachLength,
        height: tree.offsetHeight,
        activeIndex,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(tree);
    return () => observer.disconnect();
  }, [items, active, open, trunk, indent, radius, rowHeight, r, endX]);

  return (
    <div ref={treeRef} className="branched-menu__tree" data-depth={depth}>
      <svg
        className="branched-menu__lines"
        width={indent}
        height={Math.max(paths.height, 1)}
        aria-hidden="true"
      >
        {paths.base.map((d) => (
          <path key={d} className="branched-menu__base" d={d} />
        ))}
        {paths.reach ? (
          <path
            className="branched-menu__reach"
            d={paths.reach}
            style={{
              strokeDasharray: paths.reachLength,
              strokeDashoffset: 0,
            }}
          />
        ) : null}
      </svg>
      {items.map((item, index) => {
        const kids = childrenOf(item);
        const key = itemKey(item);
        const isOpen = Boolean(kids && open.has(key));
        const selected = item.kind !== 'folder' && key === active;
        return (
          <div key={key} className="branched-menu__branch">
            <div
              ref={(el) => {
                rowRefs.current[index] = el;
              }}
              className="branched-menu__row"
            >
              <button
                type="button"
                className={`branched-menu__item${item.kind === 'folder' ? ' branched-menu__item--folder' : ''}`}
                data-kind={item.kind || 'item'}
                data-value={key}
                aria-current={selected ? 'true' : undefined}
                aria-expanded={kids ? isOpen : undefined}
                data-active={selected ? '' : undefined}
                draggable={item.draggable !== false}
                onDragStart={item.onDragStart}
                onDragOver={item.onDragOver}
                onDrop={item.onDrop}
                onClick={() => {
                  if (item.kind === 'folder') onToggle(key);
                  else onSelect(key, item);
                }}
              >
                {item.kind !== 'folder' && item.icon ? (
                  <span className="branched-menu__icon" aria-hidden="true">
                    {renderIcon(item.icon)}
                  </span>
                ) : null}
                <span className="branched-menu__label">{item.label}</span>
              </button>
              {kids ? (
                <button
                  type="button"
                  className="branched-menu__twist"
                  aria-label={isOpen ? `Collapse ${item.label}` : `Expand ${item.label}`}
                  aria-expanded={isOpen}
                  onClick={() => onToggle(key)}
                >
                  <span className="branched-menu__chevron" data-open={isOpen ? '' : undefined} aria-hidden="true">
                    <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={2} />
                  </span>
                </button>
              ) : null}
            </div>
            {kids && isOpen ? (
              <div className="branched-menu__nest">
                <BranchTree
                  items={kids}
                  depth={depth + 1}
                  active={active}
                  open={open}
                  indent={indent}
                  trunk={trunk}
                  radius={radius}
                  rowHeight={rowHeight}
                  onSelect={onSelect}
                  onToggle={onToggle}
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export default function BranchedMenu({
  items = [],
  active = '',
  openIds,
  defaultOpen = [],
  onSelect,
  onToggle,
  color = '#f5f5f5',
  accentColor = '#f5f5f5',
  lineColor = '#3f3f46',
  width = 240,
  rowHeight = 36,
  indent = 40,
  trunk = 14,
  radius = 10,
  lineWidth = 1.5,
  fontSize = 14,
  drawDuration = 400,
  foldDuration = 300,
  className = '',
}) {
  const [innerOpen, setInnerOpen] = useState(() => new Set(defaultOpen));
  const open = openIds ? new Set(openIds) : innerOpen;
  const navRef = useRef(null);
  const markerRef = useRef(null);

  const toggle = (key) => {
    const nextOpen = !open.has(key);
    if (!openIds) {
      setInnerOpen((prev) => {
        const next = new Set(prev);
        if (nextOpen) next.add(key);
        else next.delete(key);
        return next;
      });
    }
    onToggle?.(key, nextOpen);
  };

  useLayoutEffect(() => {
    const marker = markerRef.current;
    const nav = navRef.current;
    if (!marker || !nav) return;
    const row = [...nav.querySelectorAll('[data-value]')].find((el) => el.getAttribute('data-value') === active);
    if (!row) {
      marker.removeAttribute('data-on');
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    marker.style.top = `${rowBox.top - navBox.top + (rowBox.height - MARK) / 2}px`;
    marker.setAttribute('data-on', '');
  }, [active, items, openIds, fontSize, rowHeight]);

  return (
    <nav
      ref={navRef}
      className={`branched-menu${className ? ` ${className}` : ''}`}
      style={{
        '--bm-w': `${width}px`,
        '--bm-ink': color,
        '--bm-accent': accentColor,
        '--bm-line': lineColor,
        '--bm-font': `${fontSize}px`,
        '--bm-row': `${rowHeight}px`,
        '--bm-indent': `${indent}px`,
        '--bm-line-w': lineWidth,
        '--bm-draw': `${drawDuration}ms`,
        '--bm-fold': `${foldDuration}ms`,
      }}
    >
      <span ref={markerRef} className="branched-menu__marker" aria-hidden="true" />
      <BranchTree
        items={items}
        depth={0}
        active={active}
        open={open}
        indent={indent}
        trunk={trunk}
        radius={radius}
        rowHeight={rowHeight}
        onSelect={(value, item) => onSelect?.(value, item)}
        onToggle={toggle}
      />
    </nav>
  );
}
