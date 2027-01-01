/**
 * Vendored from Animated File Tree (Arunachalam, 21st.dev).
 * Source: https://21st.dev/@arunachalam/components/animated-file-tree
 * License: MIT
 * Local changes: JSX port, lucide-react icons, Noded tokens, controlled
 * folders, drag-and-drop rows, and React-node icons.
 */
import {
  Children,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { LayoutGroup, motion, MotionConfig, useReducedMotion } from 'framer-motion';
import { ChevronDown, ChevronRight, Folder, FolderOpen } from 'lucide-react';
import './animated-file-tree.css';

const TreeContext = createContext(null);

function useTreeContext() {
  const context = useContext(TreeContext);
  if (!context) throw new Error('Tree components must be rendered within a TreeView.');
  return context;
}

function isChildActive(child, selectedId) {
  if (!isValidElement(child)) return false;
  return child.props.id === selectedId ||
    Children.toArray(child.props.children).some((nested) => isChildActive(nested, selectedId));
}

function TreeIcon({ icon, className }) {
  if (!icon) return null;
  if (isValidElement(icon)) return <span className={className}>{icon}</span>;
  const Icon = icon;
  return <Icon className={className} size={16} strokeWidth={2} />;
}

export function TreeSvgLines({ offsets, selectedOffset, variant, activeColor, className }) {
  const reduceMotion = useReducedMotion();
  if (!offsets.length) return null;
  const last = offsets[offsets.length - 1];
  const curve = (y) => `Q0.5 ${y} 5.5 ${y} H11.5`;
  const activePath = selectedOffset === null ? null : `M0.5 0 V${selectedOffset - 5} ${curve(selectedOffset)}`;

  return (
    <svg
      aria-hidden="true"
      width="12"
      height={last + 1}
      viewBox={`0 0 12 ${last + 1}`}
      fill="none"
      className={`nm-file-tree__lines${className ? ` ${className}` : ''}`}
    >
      <path d={`M0.5 0 V${last - 5}`} stroke="currentColor" />
      {offsets.map((y, index) => (
        <path key={index} d={`M0.5 ${y - 5} ${curve(y)}`} stroke="currentColor" />
      ))}
      {variant === 'line' && activePath && (
        <motion.path
          data-slot="tree-active-line"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className={`nm-file-tree__active-line${activeColor ? ` ${activeColor}` : ''}`}
          initial={false}
          animate={{ d: activePath }}
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 450, damping: 35 }}
        />
      )}
    </svg>
  );
}

export function TreeList({ children, className, ...props }) {
  const containerRef = useRef(null);
  const [offsets, setOffsets] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const { selectedId, variant, activeColor } = useTreeContext();
  const reactActiveIndex = useMemo(
    () =>
      selectedId === null
        ? -1
        : Children.toArray(children)
            .filter(isValidElement)
            .findIndex((child) => isChildActive(child, selectedId)),
    [children, selectedId],
  );

  useLayoutEffect(() => {
    const list = containerRef.current;
    if (!list) return undefined;
    const rows = Array.from(list.children).filter((child) => child instanceof HTMLElement);
    const update = () => {
      const next = rows.map((row) => {
        const header = row.querySelector(':scope > [role="treeitem"]') ?? row;
        return row.offsetTop + header.offsetHeight / 2;
      });
      setOffsets((previous) =>
        previous.length === next.length && next.every((y, i) => previous[i] === y) ? previous : next,
      );
      const selected =
        selectedId == null
          ? -1
          : rows.findIndex((row) => {
              const header = row.querySelector(':scope > [role="treeitem"]') ?? row;
              if (header.getAttribute('data-tree-id') === selectedId) return true;
              return Boolean(row.querySelector(`[data-tree-id="${CSS.escape(selectedId)}"]`));
            });
      setActiveIndex(selected >= 0 ? selected : reactActiveIndex);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(list);
    rows.forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, [children, selectedId, reactActiveIndex]);

  return (
    <div
      ref={containerRef}
      role="group"
      className={`nm-file-tree__list${className ? ` ${className}` : ''}`}
      {...props}
    >
      <TreeSvgLines
        offsets={offsets}
        selectedOffset={offsets[activeIndex] ?? null}
        variant={variant}
        activeColor={activeColor}
      />
      {children}
    </div>
  );
}

function RowBackground({ id, selected = false }) {
  const { variant, hoveredId } = useTreeContext();
  const pill = selected && variant === 'pill';
  if (!pill && hoveredId !== id) return null;
  return (
    <motion.span
      aria-hidden="true"
      layoutId={pill ? 'tree-selected-pill' : 'tree-hover-pill'}
      className={`nm-file-tree__pill${pill ? ' nm-file-tree__pill--selected' : ''}`}
      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
    />
  );
}

function TreeBadge({ badge }) {
  return badge ? <span className="nm-file-tree__badge">{badge}</span> : null;
}

export const TreeItem = forwardRef(function TreeItem(
  {
    id,
    label,
    icon,
    badge,
    disabled,
    className,
    onClick,
    onMouseEnter,
    onMouseLeave,
    children,
    expanded = false,
    onExpandedChange,
    exiting = false,
    ...props
  },
  ref,
) {
  const { selectedId, variant, activeColor, onSelect, onHover, tabStop } = useTreeContext();
  const selected = selectedId === id;
  const kids = Children.toArray(children).filter(Boolean);
  const branch = kids.length > 0;
  const contentId = useId();

  const row = (
    <button
      {...props}
      ref={ref}
      data-tree-id={id}
      type="button"
      role="treeitem"
      aria-selected={selected}
      aria-expanded={branch ? expanded : undefined}
      aria-controls={branch ? contentId : undefined}
      aria-disabled={disabled}
      disabled={disabled}
      tabIndex={tabStop === id ? 0 : -1}
      onClick={(event) => {
        onClick?.(event);
        if (disabled || event.defaultPrevented) return;
        if (branch && event.target.closest?.('[data-tree-twist]')) {
          event.preventDefault();
          onExpandedChange?.(!expanded);
          return;
        }
        event.currentTarget.focus({ preventScroll: true });
        onSelect(id);
      }}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        if (!disabled) onHover(id);
      }}
      onMouseLeave={(event) => {
        onHover(null);
        onMouseLeave?.(event);
      }}
      className={`nm-file-tree__row${selected ? ' is-selected' : ''}${
        selected && variant === 'line' ? ' is-line-selected' : ''
      }${exiting ? ' is-exiting' : ''}${className ? ` ${className}` : ''}`}
    >
      <RowBackground id={id} selected={selected} />
      <TreeIcon
        icon={icon}
        className={`nm-file-tree__icon${selected && variant === 'line' && activeColor ? ` ${activeColor}` : ''}`}
      />
      <span className="nm-file-tree__label">{label}</span>
      <TreeBadge badge={badge} />
      {branch ? (
        <span
          data-tree-twist
          className="nm-file-tree__twist"
          aria-hidden="true"
        >
          <ChevronRight
            size={14}
            strokeWidth={2}
            className={`nm-file-tree__chevron${expanded ? ' is-open' : ''}`}
          />
        </span>
      ) : null}
    </button>
  );

  if (!branch) return row;

  return (
    <div role="none" className="nm-file-tree__branch">
      {row}
      <div
        id={contentId}
        role="group"
        aria-label={label}
        aria-hidden={!expanded}
        {...(expanded ? {} : { inert: '' })}
        className={`nm-file-tree__fold nm-file-tree__fold--nested${expanded ? ' is-open' : ''}`}
      >
        <div className="nm-file-tree__fold-inner">
          <TreeList role="none">{kids}</TreeList>
        </div>
      </div>
    </div>
  );
});

function TreeBranch({
  id,
  label,
  icon: CustomIcon,
  badge,
  defaultExpanded = false,
  expanded: expandedProp,
  onExpandedChange,
  children,
  disabled,
  className,
  section,
  exiting = false,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  ...props
}) {
  const [uncontrolled, setUncontrolled] = useState(defaultExpanded);
  const expanded = expandedProp ?? uncontrolled;
  const { onHover, tabStop } = useTreeContext();
  const contentId = useId();
  const Icon = CustomIcon ?? (expanded ? FolderOpen : Folder);

  const setExpanded = (next) => {
    const value = typeof next === 'function' ? next(expanded) : next;
    if (expandedProp === undefined) setUncontrolled(value);
    onExpandedChange?.(value);
  };

  return (
    <div role="none" className={`nm-file-tree__branch${className ? ` ${className}` : ''}`} {...props}>
      <button
        type="button"
        role="treeitem"
        data-tree-id={id}
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={contentId}
        aria-owns={expanded ? contentId : undefined}
        tabIndex={tabStop === id ? 0 : -1}
        disabled={disabled}
        draggable={draggable}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setExpanded((open) => !open);
        }}
        onMouseEnter={() => onHover(section || disabled ? null : id)}
        onMouseLeave={() => onHover(null)}
        className={`nm-file-tree__row${section ? ' nm-file-tree__row--section' : ''}${exiting ? ' is-exiting' : ''}`}
      >
        {!section && (
          <>
            <RowBackground id={id} />
            <TreeIcon icon={Icon} className="nm-file-tree__icon" />
          </>
        )}
        <span className="nm-file-tree__label">{label}</span>
        <TreeBadge badge={badge} />
        {section ? (
          <ChevronDown
            aria-hidden="true"
            size={14}
            strokeWidth={2}
            className={`nm-file-tree__chevron${expanded ? '' : ' is-collapsed'}`}
          />
        ) : (
          <ChevronRight
            aria-hidden="true"
            size={14}
            strokeWidth={2}
            className={`nm-file-tree__chevron${expanded ? ' is-open' : ''}`}
          />
        )}
      </button>
      <div
        id={contentId}
        role="group"
        aria-label={label}
        aria-hidden={!expanded}
        {...(expanded ? {} : { inert: '' })}
        className={`nm-file-tree__fold${section ? '' : ' nm-file-tree__fold--nested'}${
          expanded ? ' is-open' : ''
        }`}
      >
        <div className="nm-file-tree__fold-inner">
          <TreeList role="none">{children}</TreeList>
        </div>
      </div>
    </div>
  );
}

export function TreeFolder(props) {
  return <TreeBranch {...props} />;
}

export function TreeSection({ title, defaultExpanded = true, ...props }) {
  const id = useId();
  return <TreeBranch {...props} id={id} label={title} defaultExpanded={defaultExpanded} section />;
}

function visibleRows(root) {
  return Array.from(root.querySelectorAll('button[role="treeitem"]:not(:disabled)')).filter(
    (row) => !row.closest('[inert]'),
  );
}

function navigate(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const current = event.target;
  if (!(current instanceof HTMLButtonElement)) return;
  const rows = visibleRows(event.currentTarget);
  const index = rows.indexOf(current);
  if (index < 0) return;
  const expanded = current.getAttribute('aria-expanded');
  let next;
  switch (event.key) {
    case 'ArrowDown':
      next = rows[index + 1];
      break;
    case 'ArrowUp':
      next = rows[index - 1];
      break;
    case 'Home':
      next = rows[0];
      break;
    case 'End':
      next = rows.at(-1);
      break;
    case 'ArrowRight':
      if (expanded === 'false') current.click();
      else if (expanded === 'true' && current.nextElementSibling?.contains(rows[index + 1])) {
        next = rows[index + 1];
      }
      break;
    case 'ArrowLeft':
      if (expanded === 'true') current.click();
      else {
        const parent = current.closest('[role="group"]')?.previousElementSibling;
        if (parent instanceof HTMLButtonElement) next = parent;
      }
      break;
    default:
      return;
  }
  event.preventDefault();
  next?.focus();
}

export function TreeView({
  selectedId: controlled,
  defaultSelectedId,
  variant = 'line',
  activeColor = '',
  onSelect,
  children,
  className,
  onFocus,
  onKeyDown,
  ...props
}) {
  const root = useRef(null);
  const layoutId = useId();
  const [internal, setInternal] = useState(defaultSelectedId ?? null);
  const [hoveredId, onHover] = useState(null);
  const [tabStop, setTabStop] = useState(null);
  const selectedId = controlled ?? internal;

  useLayoutEffect(() => {
    if (!root.current) return;
    const rows = visibleRows(root.current);
    if (rows.some((row) => row.dataset.treeId === tabStop)) return;
    const entry = rows.find((row) => row.dataset.treeId === selectedId) ?? rows[0];
    setTabStop(entry?.dataset.treeId ?? null);
  }, [children, selectedId, tabStop]);

  const select = useCallback(
    (id) => {
      if (controlled === undefined) setInternal(id);
      onSelect?.(id);
    },
    [controlled, onSelect],
  );
  const context = useMemo(
    () => ({
      selectedId,
      hoveredId,
      tabStop,
      variant,
      activeColor,
      onSelect: select,
      onHover,
    }),
    [selectedId, hoveredId, tabStop, variant, activeColor, select],
  );

  return (
    <TreeContext.Provider value={context}>
      <MotionConfig reducedMotion="user">
        <LayoutGroup id={layoutId}>
          <nav
            {...props}
            ref={root}
            data-slot="animated-file-tree"
            role="tree"
            aria-orientation="vertical"
            onFocus={(event) => {
              if (event.target.dataset.treeId) setTabStop(event.target.dataset.treeId);
              onFocus?.(event);
            }}
            onKeyDown={(event) => {
              onKeyDown?.(event);
              navigate(event);
            }}
            className={`nm-file-tree${className ? ` ${className}` : ''}`}
          >
            {children}
          </nav>
        </LayoutGroup>
      </MotionConfig>
    </TreeContext.Provider>
  );
}
