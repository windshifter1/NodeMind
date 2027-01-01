import React, { useRef, useEffect, useLayoutEffect, useState, useCallback, useMemo } from 'react';
import { ChevronDown, ChevronUp, Grip, Maximize2, Minus, Pin, SlidersHorizontal } from 'lucide-react';
import {
  clampNodeHeight,
  clampNodeWidth,
  nodeChromeShades,
  defaultNodeFill,
  nodeBodyFill,
  nodeFillColor,
  nodeInk,
  optionalNodeSize,
} from '@/lib/nodePalette';
import {
  joinNoteMarkdown,
  setMarkdownTaskChecked,
  splitNoteMarkdown,
  syncTitleIntoMarkdown,
} from '@/lib/markdownNote';
import NoteMarkdown from './NoteMarkdown';
import { isRerouteNode } from '@/lib/nodeTypes';
import {
  MATH_NODE_MAX_WIDTH,
  MATH_NODE_MIN_WIDTH,
  MATH_NODE_PREVIEW_PAD_X,
  nodeWidthForTitle,
  TOP_BAR_HEIGHT,
  SOCKET_RADIUS,
} from '@/lib/canvasConstants';
import { emitTutorial } from '@/lib/tutorialEvents';
import NoteContextMenu from './NoteContextMenu';
import { longPressPending } from '@/lib/longPress';
import { handleEnclosedPairKeyDown, rangeFromSelection } from '@/lib/noteEditActions';
import {
  displayNodeTitle,
  getMathView,
  isChartNode,
  isChecklistNode,
  isFileConverterNode,
  isGeometryNode,
  isGraphNode,
  isLoadFileNode,
  isMathNode,
  isNodeBodyCollapsed,
  isNoteNode,
  isStatsNode,
  isSubstituteNode,
  isTableNode,
  isUnitConvertNode,
  MATH_VIEW,
  mathViewLabel,
  nextMathViewPatch,
} from '@/lib/nodeTypes';
import {
  listSubstituteSlots,
  substituteSlotOffsetY,
} from '@/lib/substituteSlots';
import { listGraphSlots, graphSocketOffsetY, graphPlotSeriesBySlot, measureGraphSlotCenterFromNode } from '@/lib/graphSlots';
import MathNodeBody from './MathNodeBody';
import ChecklistNodeBody from './bodies/ChecklistNodeBody';
import UnitConvertNodeBody from './bodies/UnitConvertNodeBody';
import TableNodeBody from './bodies/TableNodeBody';
import ChartNodeBody from './bodies/ChartNodeBody';
import StatsNodeBody from './bodies/StatsNodeBody';
import LoadFileNodeBody from './bodies/LoadFileNodeBody';
import FileConverterNodeBody from './bodies/FileConverterNodeBody';
import GeometryNodeBody from './bodies/GeometryNodeBody';

const DOUBLE_TAP_MS = 450;

function titleCaretOffset(input, caret) {
  if (!input) return 4;
  const style = window.getComputedStyle(input);
  const canvas = titleCaretOffset.canvas || (titleCaretOffset.canvas = document.createElement('canvas'));
  const ctx = canvas.getContext('2d');
  if (!ctx) return 4;
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const text = input.value.slice(0, Math.max(0, caret));
  return 4 + ctx.measureText(text).width - input.scrollLeft;
}

function TitleRenameField({ inputRef, value, onChange, onCommit, onCancel }) {
  const [caret, setCaret] = useState(value.length);
  const [caretX, setCaretX] = useState(4);
  const skipCommitRef = useRef(false);
  const syncCaret = (el) => {
    if (!el) return;
    const next = el.selectionStart ?? el.value.length;
    setCaret(next);
    setCaretX(titleCaretOffset(el, next));
  };

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const next = input.selectionStart ?? input.value.length;
    setCaret(next);
    setCaretX(titleCaretOffset(input, next));
  }, [inputRef, value]);

  return (
    <span className="nm-note-title-edit">
      <input
        ref={inputRef}
        value={value}
        aria-label="Note title"
        onChange={(e) => {
          onChange(e.target.value);
          syncCaret(e.target);
        }}
        onSelect={(e) => syncCaret(e.currentTarget)}
        onKeyUp={(e) => syncCaret(e.currentTarget)}
        onClick={(e) => syncCaret(e.currentTarget)}
        onBlur={() => {
          if (skipCommitRef.current) {
            skipCommitRef.current = false;
            return;
          }
          onCommit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onCommit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            skipCommitRef.current = true;
            onCancel();
          }
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className="nm-note-title-input"
      />
      <span className="nm-note-title-caret" aria-hidden="true" style={{ left: caretX }}>
        _
      </span>
    </span>
  );
}

function Socket({
  type,
  color,
  nodeId,
  pending,
  orientation,
  onStartConnect,
  inputBlocked = false,
  inputSlot = null,
  top = null,
  dimmed = false,
}) {
  const pendingSlot = pending?.inputSlot || null;
  const slotConflict =
    type === 'input' &&
    inputSlot &&
    pending &&
    pending.fromType === 'input' &&
    pending.fromNode === nodeId &&
    pendingSlot === inputSlot;
  const isTarget =
    pending &&
    pending.fromNode !== nodeId &&
    pending.fromType !== type &&
    !(type === 'input' && inputBlocked) &&
    !slotConflict;
  const HIT = 36;
  const OUT = 28;
  const vertical = orientation === 'vertical' && top == null;
  const topPx = top != null ? top : TOP_BAR_HEIGHT / 2;
  const hitStyle = vertical
    ? {
        width: HIT,
        height: HIT,
        left: '50%',
        top: type === 'input' ? -OUT : 'auto',
        bottom: type === 'output' ? -OUT : 'auto',
        transform: 'translateX(-50%)',
      }
    : {
        width: HIT,
        height: HIT,
        left: type === 'input' ? -OUT : 'auto',
        right: type === 'output' ? -OUT : 'auto',
        top: topPx,
        transform: 'translateY(-50%)',
      };
  const visibleStyle = vertical
    ? {
        width: SOCKET_RADIUS * 2,
        height: SOCKET_RADIUS * 2,
        left: '50%',
        top: type === 'input' ? -SOCKET_RADIUS : 'auto',
        bottom: type === 'output' ? -SOCKET_RADIUS : 'auto',
        transform: 'translateX(-50%)',
      }
    : {
        width: SOCKET_RADIUS * 2,
        height: SOCKET_RADIUS * 2,
        left: type === 'input' ? -SOCKET_RADIUS : 'auto',
        right: type === 'output' ? -SOCKET_RADIUS : 'auto',
        top: topPx,
        transform: 'translateY(-50%)',
      };
  return (
    <>
      <div
        data-socket
        data-node-id={nodeId}
        data-socket-type={type}
        data-socket-slot={inputSlot || undefined}
        onPointerDown={(e) => {
          e.stopPropagation();
          onStartConnect(nodeId, type, e, inputSlot);
        }}
        className="absolute"
        style={{
          ...hitStyle,
          cursor: 'crosshair',
          zIndex: 20,
          opacity: dimmed ? 0.45 : 1,
        }}
      />
      <div
        data-socket-dot
        className="absolute rounded-full border-2 border-white transition-all"
        style={{
          ...visibleStyle,
          backgroundColor: color,
          boxShadow: isTarget
            ? `0 0 0 5px ${color}66`
            : `0 0 10px ${color}66, 0 1px 3px rgba(0,0,0,0.3)`,
          pointerEvents: 'none',
          zIndex: 21,
          opacity: dimmed ? 0.45 : 1,
        }}
      />
    </>
  );
}

export default function NoteNode({
  node,
  pending,
  orientation,
  darkNodes,
  liquidSpawn = false,
  selected,
  ghost,
  mathResult = null,
  dataResult = null,
  onUpdate,
  onSelectNode,
  onCancelNodeDrag,
  onStartNodeDrag,
  onStartNodeResize,
  onStartConnect,
  onOpenEdit,
  onRequestMobileComposer,
  mobileComposerActive = false,
  onLayoutChange,
  onSelectionMenu,
  ghostSelection = null,
  inputBlocked = false,
  socketHint = null,
  zoom = 1,
  edges = [],
  hasInboundNumber = false,
  dimmed = false,
  onMaximize,
  onTextEditChange,
}) {
  const nodeRef = useRef(null);
  const suppressCheckClickRef = useRef(false);
  const mathView = isMathNode(node) ? getMathView(node) : null;
  const bodyCollapsed = isNodeBodyCollapsed(node);
  const bodySlots = useMemo(() => {
    if (mathView !== MATH_VIEW.FULL) return [];
    if (isSubstituteNode(node)) return listSubstituteSlots(node, edges);
    if (isGraphNode(node)) return listGraphSlots(node, edges);
    return [];
  }, [node, edges, mathView]);
  const graphSeriesBySlot = useMemo(
    () => (isGraphNode(node) ? graphPlotSeriesBySlot(mathResult) : new Map()),
    [node, mathResult]
  );
  const slotOffsetY = (index) =>
    isGraphNode(node)
      ? graphSocketOffsetY(node, index, { edges, seriesBySlot: graphSeriesBySlot })
      : substituteSlotOffsetY(index);
  const [graphSlotTops, setGraphSlotTops] = useState({});
  const graphSlotTopsRef = useRef({});
  const textareaRef = useRef(null);
  const titleInputRef = useRef(null);
  const lastTitleTapRef = useRef(0);
  const titleSecondTapRef = useRef(false);
  const mobileTitleTapRef = useRef(null);
  const mobileBodyTapRef = useRef(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingBody, setEditingBody] = useState(false);
  const [finePointer, setFinePointer] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
  const noteTitle = (target) =>
    isNoteNode(target)
      ? splitNoteMarkdown(target.content, displayNodeTitle(target)).title
      : displayNodeTitle(target);
  const [titleDraft, setTitleDraft] = useState(() => noteTitle(node));
  const [noteMenu, setNoteMenu] = useState(null);
  const [mathPreviewWidth, setMathPreviewWidth] = useState(0);

  const handleMathPreviewMetrics = useCallback(({ width }) => {
    const next = Math.max(0, Number(width) || 0);
    setMathPreviewWidth((prev) => (prev === next ? prev : next));
  }, []);

  const storedWidth = optionalNodeSize(node.width);
  const storedHeight = optionalNodeSize(node.height);

  useLayoutEffect(() => {
    if (!storedHeight) return;
    const el = document.querySelector(`[data-note-node="${node.id}"]`);
    if (!el) return;
    el.classList.remove('is-resizing');
    el.style.transition = '';
  }, [node.id, storedHeight, node.width, node.height]);
  const nodeWidth = useMemo(() => {
    if (storedWidth) return clampNodeWidth(storedWidth);
    if (isRerouteNode(node)) return 28;
    const titleWidth = nodeWidthForTitle(editingTitle ? titleDraft : noteTitle(node));
    if (!isMathNode(node) || bodyCollapsed) return titleWidth;
    if (isGraphNode(node)) return MATH_NODE_MAX_WIDTH;
    const needed = mathPreviewWidth > 0 ? mathPreviewWidth + MATH_NODE_PREVIEW_PAD_X : 0;
    return Math.min(
      MATH_NODE_MAX_WIDTH,
      Math.max(MATH_NODE_MIN_WIDTH, titleWidth, needed)
    );
  }, [editingTitle, titleDraft, node, mathPreviewWidth, bodyCollapsed, storedWidth]);
  const fill = nodeFillColor(node, darkNodes ? 'dark' : 'light');
  const shades = nodeChromeShades(fill);
  const ink = nodeInk(fill);
  const noteParts = isNoteNode(node) ? splitNoteMarkdown(node.content, displayNodeTitle(node)) : null;

  useLayoutEffect(() => {
    if (!isGraphNode(node) || mathView !== MATH_VIEW.FULL || !bodySlots.length) {
      if (Object.keys(graphSlotTopsRef.current).length) {
        graphSlotTopsRef.current = {};
        setGraphSlotTops({});
      }
      return;
    }
    const next = {};
    bodySlots.forEach((slot) => {
      const y = measureGraphSlotCenterFromNode(node.id, slot.id);
      if (y != null) next[slot.id] = y;
    });
    const prev = graphSlotTopsRef.current;
    const keys = Object.keys(next);
    const same =
      keys.length === Object.keys(prev).length &&
      keys.every((id) => Math.abs((next[id] ?? 0) - (prev[id] ?? 0)) < 0.5);
    if (same) return;
    graphSlotTopsRef.current = next;
    setGraphSlotTops(next);
    onLayoutChange?.();
  }, [
    node.id,
    mathView,
    bodySlots,
    node.graphSlotOpts,
    node.graphExprs,
    mathResult,
    onLayoutChange,
  ]);

  useEffect(() => {
    if (!isMathNode(node)) return undefined;
    onLayoutChange?.();
    return undefined;
  }, [
    nodeWidth,
    node.kind,
    mathView,
    bodySlots.length,
    node.graphSlotOpts,
    node.graphExprs,
    onLayoutChange,
  ]);

  const autoResize = () => {
    const ta = textareaRef.current;
    if (ta && !bodyCollapsed && !storedHeight) {
      ta.style.height = 'auto';
      ta.style.height = Math.max(64, ta.scrollHeight) + 'px';
    }
  };

  useEffect(autoResize, [node.content, bodyCollapsed]);

  useEffect(() => {
    if (!editingTitle) setTitleDraft(noteTitle(node));
  }, [node.title, node.content, node.kind, editingTitle]);

  useEffect(() => {
    if (!isMathNode(node) || bodyCollapsed) setMathPreviewWidth(0);
  }, [node.kind, bodyCollapsed]);

  useEffect(() => {
    if (!editingTitle) return undefined;
    const input = titleInputRef.current;
    if (!input) return undefined;
    input.focus();
    const end = input.value.length;
    input.setSelectionRange(end, end);
    return undefined;
  }, [editingTitle]);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setFinePointer(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!editingBody) return undefined;
    const area = textareaRef.current;
    if (!area) return undefined;
    area.focus();
    return undefined;
  }, [editingBody]);

  useEffect(() => {
    const editing = editingTitle || editingBody;
    onTextEditChange?.(node.id, editing);
    return () => onTextEditChange?.(node.id, false);
  }, [editingTitle, editingBody, node.id, onTextEditChange]);

  const cancelTitleEdit = () => {
    setTitleDraft(noteTitle(node));
    setEditingTitle(false);
  };

  const commitTitle = () => {
    if (!editingTitle) return;
    const next = titleDraft.trim();
    setEditingTitle(false);
    if (next !== noteTitle(node)) {
      const patch = { title: next };
      if (isNoteNode(node)) patch.content = syncTitleIntoMarkdown(node.content, next);
      onUpdate(patch);
    }
    emitTutorial('node.rename');
  };

  const beginTitleEdit = () => {
    lastTitleTapRef.current = 0;
    onCancelNodeDrag?.();
    if (onRequestMobileComposer) {
      onRequestMobileComposer(node.id, 'title');
      return;
    }
    setEditingBody(false);
    setTitleDraft(noteTitle(node));
    setEditingTitle(true);
  };

  const beginBodyEdit = () => {
    onCancelNodeDrag?.();
    if (onRequestMobileComposer) {
      onRequestMobileComposer(node.id, 'content');
      return;
    }
    if (!isNoteNode(node) || isRerouteNode(node)) {
      const field = nodeRef.current?.querySelector('textarea, input:not([type="checkbox"]):not([type="radio"])');
      field?.focus();
      return;
    }
    setEditingTitle(false);
    setEditingBody(true);
  };

  const startLockedDrag = (e) => {
    if (editingTitle || editingBody) return;
    onStartNodeDrag?.(node.id, e, { armed: true });
  };

  const startButtonDrag = (e, onRelease) => {
    if (editingTitle || editingBody) return;
    e.stopPropagation();
    onStartNodeDrag?.(node.id, e, { armed: true, onRelease });
  };

  const handleTitlePointerDown = (e) => {
    if (editingTitle) return;
    e.stopPropagation();
    if (onRequestMobileComposer) {
      onCancelNodeDrag?.();
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        mobileTitleTapRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
        return;
      }
      const now = Date.now();
      const quickSecondTap = now - lastTitleTapRef.current < DOUBLE_TAP_MS;
      if (selected || quickSecondTap) {
        lastTitleTapRef.current = 0;
        beginTitleEdit();
        return;
      }
      lastTitleTapRef.current = now;
      onSelectNode?.(node.id, e);
      return;
    }
    const now = Date.now();
    if (now - lastTitleTapRef.current < DOUBLE_TAP_MS) {
      lastTitleTapRef.current = 0;
      titleSecondTapRef.current = true;
      onCancelNodeDrag?.();
      return;
    }
    lastTitleTapRef.current = now;
    titleSecondTapRef.current = false;
    startLockedDrag(e);
  };

  const handleTitlePointerUp = (e) => {
    if (onRequestMobileComposer && mobileTitleTapRef.current) {
      const tap = mobileTitleTapRef.current;
      mobileTitleTapRef.current = null;
      if (tap.pointerId !== e.pointerId || longPressPending()) return;
      if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) return;
      const now = Date.now();
      const quickSecondTap = now - lastTitleTapRef.current < DOUBLE_TAP_MS;
      if (selected || quickSecondTap) {
        lastTitleTapRef.current = 0;
        beginTitleEdit();
        return;
      }
      lastTitleTapRef.current = now;
      onSelectNode?.(node.id, e);
      return;
    }
    if (!titleSecondTapRef.current) return;
    titleSecondTapRef.current = false;
    e.preventDefault();
    e.stopPropagation();
    beginTitleEdit();
  };

  const handleTitleDoubleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    titleSecondTapRef.current = false;
    beginTitleEdit();
  };

  const borderW = 1;

  return (
    <div
      ref={nodeRef}
      data-note-node={node.id}
      data-node-squircle={isRerouteNode(node) ? undefined : '1'}
      data-node-sized={storedHeight ? '1' : undefined}
      data-liquid-spawn={liquidSpawn ? '1' : undefined}
      data-cursor-label={isRerouteNode(node) ? undefined : noteTitle(node)}
      data-cursor-pinned={(editingTitle || editingBody) && !isRerouteNode(node) ? '' : undefined}
      className={`absolute select-none overflow-visible${isRerouteNode(node) ? '' : ' nm-node-target'}`}
      onFocusCapture={(e) => {
        const field = e.target;
        if (!(field instanceof HTMLElement)) return;
        if (!field.matches('textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable="true"]')) return;
        onTextEditChange?.(node.id, true);
      }}
      onBlurCapture={(e) => {
        const field = e.target;
        if (!(field instanceof HTMLElement)) return;
        if (!field.matches('textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable="true"]')) return;
        requestAnimationFrame(() => {
          const active = document.activeElement;
          const root = nodeRef.current;
          const stillEditing =
            root &&
            active instanceof HTMLElement &&
            root.contains(active) &&
            active.matches('textarea, input:not([type="checkbox"]):not([type="radio"]), [contenteditable="true"]');
          if (stillEditing) return;
          setEditingBody(false);
          onTextEditChange?.(node.id, false);
        });
      }}
      onDoubleClick={(e) => {
        if (isRerouteNode(node) || onRequestMobileComposer) return;
        if (e.target?.closest?.('button, [data-socket], .spring-check, textarea, input')) return;
        e.preventDefault();
        if (e.target?.closest?.('.nm-note-title, [data-node-bar]')) {
          beginTitleEdit();
          return;
        }
        beginBodyEdit();
      }}
      onPointerDown={(e) => {
        if (isRerouteNode(node) || !finePointer || editingTitle || editingBody) return;
        if (e.target?.closest?.('button, input, textarea, select, a, [data-socket], .spring-check, [aria-label="Resize node"]')) return;
        if (e.target?.closest?.('[data-node-body], .nm-note-title')) return;
        e.stopPropagation();
        startLockedDrag(e);
      }}
      onContextMenu={(e) => {
        if (!isNoteNode(node) || isRerouteNode(node)) return;
        e.preventDefault();
        e.stopPropagation();
        const onTitle = !!e.target?.closest?.('.nm-note-title, [aria-label="Note title"]');
        setNoteMenu({ x: e.clientX, y: e.clientY, kind: onTitle && editingTitle ? 'title' : 'body' });
      }}
      style={{
        left: node.x,
        top: node.y,
        width: nodeWidth,
        height: storedHeight ? (bodyCollapsed ? TOP_BAR_HEIGHT : clampNodeHeight(storedHeight)) : undefined,
        overflow: 'visible',
        zIndex: node.z,
        '--nm-node-accent': fill,
        '--nm-text': ink.text,
        '--nm-node-chrome': ink.chrome,
        '--nm-text-secondary': ink.secondary,
        '--nm-text-muted': ink.muted,
        '--nm-text-faint': ink.faint,
        '--nm-hover': ink.hover,
        '--nm-input': ink.input,
        '--nm-border': ink.border,
        color: ink.text,
        borderWidth: borderW,
        borderStyle: 'solid',
        borderColor: selected
          ? 'var(--nm-accent)'
          : fill.toLowerCase() === defaultNodeFill(darkNodes ? 'dark' : 'light').toLowerCase()
            ? 'var(--nm-node-border)'
            : shades.border,
        backgroundColor: bodyCollapsed ? fill : nodeBodyFill(fill),
        opacity: ghost || dimmed ? 0.28 : 1,
        pointerEvents: dimmed ? 'none' : undefined,
        ...(storedHeight ? { display: 'flex', flexDirection: 'column' } : null),
        boxShadow: 'var(--nm-node-shadow)',
        backdropFilter: 'var(--nm-node-blur)',
        WebkitBackdropFilter: 'var(--nm-node-blur)',
        transition:
          'left 250ms ease, top 250ms ease, opacity 180ms ease, width 250ms ease, box-shadow 180ms ease, border-color 180ms ease, border-width 180ms ease',
      }}
    >
      {bodySlots.length > 0 ? (
        bodySlots.map((slot, index) => (
          <Socket
            key={slot.id}
            type="input"
            color={shades.socket}
            nodeId={node.id}
            pending={pending}
            orientation={orientation}
            onStartConnect={onStartConnect}
            inputBlocked={slot.connected}
            inputSlot={slot.id}
            top={
              isGraphNode(node) && graphSlotTops[slot.id] != null
                ? graphSlotTops[slot.id]
                : TOP_BAR_HEIGHT + slotOffsetY(index)
            }
            dimmed={slot.greyed}
          />
        ))
      ) : (
        <Socket
          type="input"
          color={shades.socket}
          nodeId={node.id}
          pending={pending}
          orientation={orientation}
          onStartConnect={onStartConnect}
          inputBlocked={inputBlocked}
          top={isRerouteNode(node) ? 14 : null}
        />
      )}

      <Socket
        type="output"
        color={shades.socket}
        nodeId={node.id}
        pending={pending}
        orientation={orientation}
        onStartConnect={onStartConnect}
        top={isRerouteNode(node) ? 14 : null}
      />

      {socketHint?.message && (
        <div
          key={socketHint.key || socketHint.message}
          role="status"
          className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium shadow-lg ${
            darkNodes
              ? 'bg-rose-500/95 text-white'
              : 'bg-rose-600 text-white'
          }`}
          style={{
            left: orientation === 'vertical' ? '50%' : -8,
            top: orientation === 'vertical' ? -36 : TOP_BAR_HEIGHT / 2,
            transform:
              orientation === 'vertical' ? 'translate(-50%, -100%)' : 'translate(-100%, -50%)',
            animation: 'nm-socket-hint 2.2s ease-out forwards',
          }}
        >
          {socketHint.message}
        </div>
      )}

      <div
        data-node-clip
        style={{
          display: storedHeight ? 'flex' : undefined,
          flexDirection: storedHeight ? 'column' : undefined,
          flex: storedHeight ? '1 1 auto' : undefined,
          minHeight: storedHeight ? 0 : undefined,
          height: storedHeight ? '100%' : undefined,
          overflow: 'hidden',
          borderRadius: 'inherit',
        }}
      >
      {!isRerouteNode(node) ? (
      <div
        data-node-bar
        className="relative flex items-center gap-1 px-2"
        style={{
          height: TOP_BAR_HEIGHT,
          cursor: editingTitle ? 'text' : 'default',
          backgroundColor: fill,
          borderBottom: bodyCollapsed ? 'none' : '1px solid var(--nm-node-border, var(--nm-border))',
          // The clip owns the corner. A radius here cuts the fill to a different curve.
          borderRadius: 0,
        }}
      >
        <button
          type="button"
          onPointerDown={(e) =>
            startButtonDrag(e, () => {
              if (isMathNode(node)) {
                onUpdate(nextMathViewPatch(node));
                return;
              }
              onUpdate({ collapsed: !node.collapsed });
            })
          }
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            if (isMathNode(node)) {
              onUpdate(nextMathViewPatch(node));
              return;
            }
            onUpdate({ collapsed: !node.collapsed });
          }}
          className="nm-node-chrome relative z-[21] rounded-md p-1 transition hover:bg-nm-hover active:scale-95"
          title={
            isMathNode(node)
              ? `View: ${mathViewLabel(mathView)} — click for ${mathViewLabel(
                  nextMathViewPatch(node).mathView
                )}`
              : node.collapsed
                ? 'Expand'
                : 'Collapse'
          }
        >
          {isMathNode(node) ? (
            mathView === MATH_VIEW.COLLAPSED ? (
              <ChevronUp size={16} />
            ) : mathView === MATH_VIEW.BASIC ? (
              <Minus size={16} />
            ) : (
              <ChevronDown size={16} />
            )
          ) : node.collapsed ? (
            <ChevronUp size={16} />
          ) : (
            <ChevronDown size={16} />
          )}
        </button>

        {onMaximize && isNoteNode(node) ? (
          <button
            type="button"
            aria-label="Maximise note"
            title="Maximise"
            className="nm-node-chrome relative z-[21] rounded-md p-1 transition hover:bg-nm-hover active:scale-95"
            onPointerDown={(e) => startButtonDrag(e, () => onMaximize(node.id))}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              onMaximize(node.id);
            }}
          >
            <Maximize2 size={14} strokeWidth={2} />
          </button>
        ) : null}

        {!isRerouteNode(node) && !finePointer ? (
          <button
            type="button"
            aria-label="Move node"
            title="Move node"
            className="nm-node-chrome relative z-[21] rounded-md p-1 transition hover:bg-nm-hover active:scale-95"
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              onStartNodeDrag?.(node.id, e);
            }}
          >
            <Grip size={14} strokeWidth={2} />
          </button>
        ) : null}

        {editingTitle ? (
          <TitleRenameField
            inputRef={titleInputRef}
            value={titleDraft}
            onChange={setTitleDraft}
            onCommit={commitTitle}
            onCancel={cancelTitleEdit}
          />
        ) : (
          <span
            className={
              isNoteNode(node)
                ? 'nm-note-title min-w-0 flex-1 truncate px-1'
                : 'nm-node-chrome flex-1 truncate px-1 text-sm font-medium'
            }
            onPointerDown={handleTitlePointerDown}
            onPointerUp={handleTitlePointerUp}
            onPointerCancel={() => {
              mobileTitleTapRef.current = null;
            }}
            onDoubleClick={handleTitleDoubleClick}
          >
            {noteTitle(node)}
          </span>
        )}

        {node.pinned && (
          <span
            className="nm-node-chrome relative z-[21] p-1"
            title="Position pinned"
          >
            <Pin size={14} />
          </span>
        )}

        <button
          type="button"
          onPointerDown={(e) => startButtonDrag(e, () => onOpenEdit(node.id))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            onOpenEdit(node.id);
          }}
          className="nm-node-chrome relative z-[21] rounded-md p-1 transition hover:bg-nm-hover active:scale-95"
          title="Edit colour & pin"
        >
          <SlidersHorizontal size={14} strokeWidth={2} />
        </button>

      </div>
      ) : null}

      {!bodyCollapsed && isMathNode(node) && !isUnitConvertNode(node) && !isGeometryNode(node) && (
        <MathNodeBody
          node={node}
          darkNodes={darkNodes}
          result={mathResult}
          onUpdate={onUpdate}
          applicableModes={mathResult?.applicableModes}
          applicableSelectionOps={mathResult?.applicableSelectionOps}
          onPreviewMetrics={handleMathPreviewMetrics}
          onSelectionMenu={onSelectionMenu}
          ghostSelection={ghostSelection}
          onSelectNode={onSelectNode}
          zoom={zoom}
          bodySlots={bodySlots}
          basicView={mathView === MATH_VIEW.BASIC}
        />
      )}

      {!bodyCollapsed && isUnitConvertNode(node) && (
        <UnitConvertNodeBody
          node={node}
          darkNodes={darkNodes}
          onUpdate={onUpdate}
          dataResult={dataResult}
          hasInboundNumber={hasInboundNumber}
        />
      )}

      {!bodyCollapsed && isGeometryNode(node) && (
        <GeometryNodeBody node={node} darkNodes={darkNodes} onUpdate={onUpdate} />
      )}

      {!bodyCollapsed && isChecklistNode(node) && (
        <ChecklistNodeBody node={node} darkNodes={darkNodes} onUpdate={onUpdate} />
      )}

      {!bodyCollapsed && isTableNode(node) && (
        <TableNodeBody node={node} darkNodes={darkNodes} onUpdate={onUpdate} />
      )}

      {!bodyCollapsed && isChartNode(node) && (
        <ChartNodeBody
          node={node}
          darkNodes={darkNodes}
          onUpdate={onUpdate}
          dataResult={dataResult}
        />
      )}

      {!bodyCollapsed && isStatsNode(node) && (
        <StatsNodeBody
          node={node}
          darkNodes={darkNodes}
          onUpdate={onUpdate}
          dataResult={dataResult}
        />
      )}

      {!bodyCollapsed && isLoadFileNode(node) && (
        <LoadFileNodeBody node={node} darkNodes={darkNodes} onUpdate={onUpdate} />
      )}

      {!bodyCollapsed && isFileConverterNode(node) && (
        <FileConverterNodeBody
          node={node}
          darkNodes={darkNodes}
          onUpdate={onUpdate}
          dataResult={dataResult}
        />
      )}

      {isRerouteNode(node) ? (
        <div className="flex h-7 w-7 items-center justify-center" aria-hidden="true" />
      ) : null}

      {!bodyCollapsed && isNoteNode(node) && !isRerouteNode(node) && (
        <div
          data-node-body
          className={`nm-node-scroll relative select-text px-3 pb-8 pt-2${onRequestMobileComposer ? ' cursor-text' : ''}`}
          style={
            storedHeight
              ? {
                  flex: '1 1 auto',
                  minHeight: 0,
                  height: Math.max(48, clampNodeHeight(storedHeight) - TOP_BAR_HEIGHT),
                  overflow: editingBody && !onRequestMobileComposer ? 'hidden' : 'auto',
                  backgroundColor: nodeBodyFill(fill),
                }
              : { backgroundColor: nodeBodyFill(fill) }
          }
          onPointerDown={(e) => {
            if (e.button !== 0 && e.button !== -1) return;
            if (mobileComposerActive) return;
            e.stopPropagation();
            const check = e.target?.closest?.('.spring-check');
            if (check) {
              if (onRequestMobileComposer || editingBody || !finePointer) return;
              suppressCheckClickRef.current = false;
              const startX = e.clientX;
              const startY = e.clientY;
              const onCheckMove = (ev) => {
                if (Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 3) {
                  suppressCheckClickRef.current = true;
                }
              };
              const onCheckUp = () => {
                window.removeEventListener('pointermove', onCheckMove);
                window.removeEventListener('pointerup', onCheckUp);
              };
              window.addEventListener('pointermove', onCheckMove);
              window.addEventListener('pointerup', onCheckUp);
              onStartNodeDrag?.(node.id, e, { armed: true });
              return;
            }
            if (onRequestMobileComposer) {
              e.preventDefault();
              if (e.pointerType === 'touch' || e.pointerType === 'pen') {
                mobileBodyTapRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
                return;
              }
              onRequestMobileComposer(node.id, 'content');
              return;
            }
            if (editingBody) return;
            if (finePointer) {
              startLockedDrag(e);
              return;
            }
            onCancelNodeDrag?.();
            onSelectNode?.(node.id, e);
          }}
          onPointerUp={(e) => {
            const tap = mobileBodyTapRef.current;
            if (!tap || tap.pointerId !== e.pointerId) return;
            mobileBodyTapRef.current = null;
            if (longPressPending()) return;
            if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) return;
            onRequestMobileComposer?.(node.id, 'content');
          }}
          onPointerCancel={() => {
            mobileBodyTapRef.current = null;
          }}
          onClickCapture={(e) => {
            if (!e.target?.closest?.('.spring-check') || !suppressCheckClickRef.current) return;
            e.preventDefault();
            e.stopPropagation();
            suppressCheckClickRef.current = false;
          }}
          onDoubleClick={(e) => {
            if (onRequestMobileComposer) return;
            if (e.target?.closest?.('.spring-check')) return;
            e.preventDefault();
            e.stopPropagation();
            beginBodyEdit();
          }}
        >
          {!editingBody || onRequestMobileComposer ? (
            <NoteMarkdown
              content={noteParts?.body || ''}
              onTaskToggle={(taskIndex, checked) => {
                const title = noteParts?.title || noteTitle(node);
                const body = setMarkdownTaskChecked(noteParts?.body || '', taskIndex, checked);
                onUpdate({ content: joinNoteMarkdown(title, body), title });
              }}
            />
          ) : (
            <textarea
              ref={textareaRef}
              value={noteParts?.body || ''}
              onChange={(e) => {
                const title = noteParts?.title || noteTitle(node);
                onUpdate({ content: joinNoteMarkdown(title, e.target.value), title });
              }}
              onKeyDown={(e) => {
                handleEnclosedPairKeyDown(e, (next) => {
                  const title = noteParts?.title || noteTitle(node);
                  onUpdate({ content: joinNoteMarkdown(title, next), title });
                });
              }}
              onInput={autoResize}
              placeholder="Write in Markdown…"
              className="nm-node-scroll w-full resize-none bg-transparent text-sm leading-relaxed text-nm-text outline-none placeholder:text-nm-text-muted"
              style={{
                minHeight: storedHeight ? '100%' : 88,
                height: storedHeight ? '100%' : undefined,
                overflow: storedHeight ? 'auto' : 'hidden',
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onBlur={() => setEditingBody(false)}
            />
          )}
        </div>
      )}
      </div>

      {!isRerouteNode(node) && !bodyCollapsed ? (
        <button
          type="button"
          aria-label="Resize node"
          className="absolute bottom-0 right-0 z-[23] h-5 w-5 cursor-nwse-resize [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartNodeResize?.(node.id, e);
          }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            className="absolute bottom-0.5 right-0.5 h-3 w-3"
            style={{ color: 'var(--nm-text)' }}
          >
            <path
              d="M2.1 8.4 L8.2 2.3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <path
              d="M4.8 9.6 L9.7 4.7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
          </svg>
        </button>
      ) : null}
      {isRerouteNode(node) ? (
        <button
          type="button"
          aria-label="Move node"
          title="Move node"
          className="absolute inset-0 z-[22] cursor-grab"
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartNodeDrag?.(node.id, e);
          }}
        />
      ) : null}
      {isNoteNode(node) && !isRerouteNode(node) ? (
        <NoteContextMenu
          open={!!noteMenu}
          x={noteMenu?.x}
          y={noteMenu?.y}
          target={
            noteMenu?.kind === 'title'
              ? {
                  getText: () => titleDraft,
                  getRange: () => ({
                    start: titleInputRef.current?.selectionStart ?? titleDraft.length,
                    end: titleInputRef.current?.selectionEnd ?? titleDraft.length,
                  }),
                  setText: (next) => {
                    setTitleDraft(next);
                    const title = next.trim() || noteTitle(node);
                    onUpdate?.({ title, content: syncTitleIntoMarkdown(node.content, title) });
                  },
                  selectAll: () => {
                    titleInputRef.current?.focus();
                    titleInputRef.current?.select();
                  },
                }
              : {
                  getText: () => noteParts?.body || '',
                  getRange: () => {
                    const ta = textareaRef.current;
                    if (ta) return { start: ta.selectionStart ?? 0, end: ta.selectionEnd ?? 0 };
                    return rangeFromSelection(noteParts?.body || '', window.getSelection()?.toString());
                  },
                  setText: (next) => {
                    const title = noteParts?.title || noteTitle(node);
                    onUpdate?.({ title, content: joinNoteMarkdown(title, next) });
                  },
                  selectAll: () => {
                    const ta = textareaRef.current;
                    if (ta) {
                      ta.focus();
                      ta.select();
                      return;
                    }
                    const doc = document.querySelector(`[data-note-node="${node.id}"] .nm-note-md`);
                    if (!doc) return;
                    const range = document.createRange();
                    range.selectNodeContents(doc);
                    const selection = window.getSelection();
                    selection?.removeAllRanges();
                    selection?.addRange(range);
                  },
                }
          }
          onClose={() => setNoteMenu(null)}
        />
      ) : null}
    </div>
  );
}
