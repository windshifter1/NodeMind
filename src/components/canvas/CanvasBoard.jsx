import React, { useRef, useState, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import NoteNode from './NoteNode';
import { TargetCursor } from '@/react-bits';
import NodeTypeMenu from './NodeTypeMenu';
import ShapeGridBackground, { CANVAS_EDGE_FADE } from './ShapeGridBackground';
import { shapeGridFadeMask } from './ShapeGrid';
import OriginFlags from './OriginFlags';
import { consumeNodePickerOpenSuppressed } from '@/lib/nodePickerGesture';
import BinIcon from './BinIcon';
import BackgroundDrawLayer from './BackgroundDrawLayer';
import {
  TOP_BAR_HEIGHT,
  MIN_ZOOM,
  MAX_ZOOM,
  bezierPath,
  bezierPathZoomStable,
  connectedNodePositionAtSocket,
  normalizeOrientation,
  nodeLayoutRect,
  nodeSizeForLayout,
  nodeWidthForTitle,
  rectsIntersect,
  socketWorld,
} from '@/lib/canvasConstants';
import { planEdgeDisplayOffsets } from '@/lib/layout/edgeAware';
import { emitTutorial } from '@/lib/tutorialEvents';
import { graphPlotSeriesBySlot } from '@/lib/graphSlots';
import useSpacePan from '@/hooks/useSpacePan';
import { normalizeBackgroundArt } from '@/lib/backgroundArt';
import { isDesktopPlatform } from '@/lib/onboarding';
import { longPressPending } from '@/lib/longPress';
import { clampNodeHeight, clampNodeWidth } from '@/lib/nodePalette';
import { nodeMatchesSearch, parseSearchQuery } from '@/lib/nodeTags';

function clampZoom(z) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

const PAN_DRAG_THRESHOLD = 3;

function isPointerOverEdge(edgeId, clientX, clientY) {
  const el = document.elementFromPoint(clientX, clientY);
  const hit = el?.closest?.('[data-edge-hit]');
  return hit?.getAttribute('data-edge-id') === edgeId;
}

export default function CanvasBoard({
  nodes,
  edges,
  onAddNode,
  onUpdateNode,
  onDeleteEdge,
  onAddEdge,
  onAddConnectedNode,
  onBringToFront,
  onOpenEdit,
  onDeleteNode,
  onDeleteNodes,
  selectedNodeIds = [],
  onSelectionChange,
  selectionArmed = false,
  onSelectionArmConsumed,
  darkNodes,
  spawnNodeIds = null,
  spawnRipples = null,
  onSpawnRippleEnd = null,
  zoom,
  setZoom,
  pan,
  setPan,
  orientation,
  heldConnection = null,
  nodePicker = null,
  onPickerClose,
  onPickerSelect,
  mathResults = null,
  dataResults = null,
  unitInboundNumberIds = null,
  onSelectionMenu,
  ghostSelections = null,
  mathInputBlockedIds = null,
  socketHint = null,
  drawMode = false,
  workspaceId = '',
  backgroundArt = null,
  onBackgroundArtChange,
  edgeAwareLayout = false,
  edgeCurveFan = false,
  smoothStrokes = false,
  onBinVisibleChange,
  mobileComposerNodeId = null,
  onRequestMobileComposer,
  onCanvasContextMenu,
  searchQuery = '',
  originId = null,
  onMaximizeNode,
  noteFocusOpen = false,
}) {
  const graphOrientation = normalizeOrientation(orientation);
  const edgeDisplay = edgeCurveFan
    ? planEdgeDisplayOffsets(edges, graphOrientation, nodes)
    : { offsets: new Map() };
  const [layoutEpoch, setLayoutEpoch] = useState(0);
  const [resizing, setResizing] = useState(null);
  const resizingRef = useRef(null);
  const edgeIdsRef = useRef(new Set());
  const [freshEdgeIds, setFreshEdgeIds] = useState(() => new Set());
  const parsedSearch = useMemo(() => parseSearchQuery(searchQuery), [searchQuery]);
  const [isDesktop, setIsDesktop] = useState(() => isDesktopPlatform());
  const boardRef = useRef(null);
  const pointers = useRef(new Map());
  const panState = useRef({
    panning: false,
    candidate: false,
    marquee: false,
    marqueing: false,
    button: 0,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    suppressContextMenu: false,
  });
  const pinch = useRef({ active: false, startDist: 0, startZoom: 1, midX: 0, midY: 0 });
  const suppressNextMouseAction = useRef(false);
  const postContextMenuSuppression = useRef(false);
  const suppressPrimaryUp = useRef(false);
  const suppressNextClick = useRef(false);
  const suppressionTimerRef = useRef(0);
  const desktopSelection = useRef(false);
  const selectionArmedRef = useRef(selectionArmed);
  selectionArmedRef.current = selectionArmed;
  const selectedNodeIdsRef = useRef(selectedNodeIds);
  selectedNodeIdsRef.current = selectedNodeIds;
  const pickerOpenRef = useRef(false);
  pickerOpenRef.current = !!nodePicker;
  const nodeDragMovedRef = useRef(false);
  const [textEditNodeId, setTextEditNodeId] = useState(null);
  const handleTextEditChange = useCallback((nodeId, editing) => {
    setTextEditNodeId((current) => {
      if (editing) return nodeId;
      return current === nodeId ? null : current;
    });
  }, []);
  const dragReleaseRef = useRef(null);
  const draggingNodeRef = useRef(null);

  const [marqueeRect, setMarqueeRect] = useState(null);
  const edgeClickRef = useRef(null);
  const edgeClickListenersRef = useRef(null);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const mathResultsRef = useRef(mathResults);
  mathResultsRef.current = mathResults;

  // Only bump the layout epoch so edges redraw when Math nodes resize.
  // Clearance / placement sorting runs once at selection-op creation (Canvas.jsx),
  // not continuously as equation width changes.
  const notifyLayoutChange = useCallback(() => {
    setLayoutEpoch((n) => n + 1);
  }, []);

  const [pending, setPending] = useState(null);
  const pendingRef = useRef(null);
  const [draggingNode, setDraggingNode] = useState(null);
  const [overBin, setOverBin] = useState(false);
  const overBinRef = useRef(false);
  const binRef = useRef(null);
  const binRectRef = useRef(null);
  const dragVisual = useRef({ raf: 0, ids: [], dx: 0, dy: 0, positions: {} });
  const readViewportSize = () => {
    const styles = getComputedStyle(document.documentElement);
    const frameH = Number.parseFloat(styles.getPropertyValue('--app-frame-height'));
    const frameW = Number.parseFloat(styles.getPropertyValue('--app-frame-width'));
    // Prefer locked frame size so the soft keyboard does not resize the board/chrome.
    const w = Math.round(
      Number.isFinite(frameW) && frameW >= 80 ? frameW : window.innerWidth
    );
    const h = Math.round(
      Number.isFinite(frameH) && frameH >= 80 ? frameH : window.innerHeight
    );
    return { w, h };
  };
  const [vp, setVp] = useState(() => readViewportSize());
  const [tutorialBinVisible, setTutorialBinVisible] = useState(false);

  useEffect(() => {
    const sync = () => {
      setTutorialBinVisible(document.body.dataset.tutorialHighlight === 'delete-bin');
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-tutorial-highlight'] });
    return () => mo.disconnect();
  }, []);

  const binVisible = Boolean(draggingNode || tutorialBinVisible);

  useEffect(() => {
    onBinVisibleChange?.(binVisible);
  }, [binVisible, onBinVisibleChange]);

  useEffect(() => {
    const mq = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    const update = () => {
      const desktop = mq?.matches || false;
      desktopSelection.current = desktop;
      setIsDesktop(desktop);
    };
    update();
    if (!mq?.addEventListener) return undefined;
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const isPrimaryPointerStart = (e) => {
    if (e.pointerType === 'mouse') return e.button === 0;
    return e.button === 0 || e.button === -1;
  };

  // Pan gestures: touch / primary (when not marquee), middle-mouse, or Space-to-pan (hook).
  // Right-click is reserved for context menus — it must not pan.
  const isCanvasPanPointerStart = (e) => {
    if (e.pointerType !== 'mouse') return e.button === 0 || e.button === -1;
    return e.button === 0 || e.button === 1;
  };

  const { spacePanCursor, isSpacePanArmed } = useSpacePan({
    boardRef,
    setPan,
    onPanGesture: () => emitTutorial('canvas.pan.space'),
  });

  /** Desktop always marquees on primary mouse; mobile only when Selection Mode is armed. */
  const shouldUseMarquee = (e) => {
    if (drawMode && normalizeBackgroundArt(backgroundArt).tool === 'pan') {
      return false;
    }
    if (selectionArmedRef.current) {
      return e.pointerType !== 'mouse' ? e.button === 0 || e.button === -1 : e.button === 0;
    }
    return e.pointerType === 'mouse' && e.button === 0 && desktopSelection.current;
  };

  const clearSuppressionTimer = () => {
    if (suppressionTimerRef.current) {
      window.clearTimeout(suppressionTimerRef.current);
      suppressionTimerRef.current = 0;
    }
  };

  const armPostContextMenuSuppression = useCallback(() => {
    postContextMenuSuppression.current = true;
    suppressPrimaryUp.current = false;
    clearSuppressionTimer();
    suppressionTimerRef.current = window.setTimeout(() => {
      postContextMenuSuppression.current = false;
      suppressPrimaryUp.current = false;
      suppressionTimerRef.current = 0;
    }, 4000);
  }, []);

  const isBoardEvent = (e) => boardRef.current?.contains(e.target);

  const clearEdgeClickListeners = useCallback(() => {
    const listeners = edgeClickListenersRef.current;
    if (!listeners) return;
    window.removeEventListener('pointermove', listeners.onMove);
    window.removeEventListener('pointerup', listeners.onFinish);
    window.removeEventListener('pointercancel', listeners.onFinish);
    edgeClickListenersRef.current = null;
  }, []);

  const updateMarqueeRect = useCallback((startX, startY, clientX, clientY) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMarqueeRect({
      left: Math.min(startX, clientX) - rect.left,
      top: Math.min(startY, clientY) - rect.top,
      width: Math.abs(clientX - startX),
      height: Math.abs(clientY - startY),
    });
  }, []);

  const shouldSuppressPrimaryPointer = (e, phase) => {
    if (!e || e.pointerType !== 'mouse' || e.button !== 0) return false;

    if (phase === 'up' && suppressPrimaryUp.current) {
      suppressPrimaryUp.current = false;
      suppressNextClick.current = true;
      if (postContextMenuSuppression.current) {
        postContextMenuSuppression.current = false;
        clearSuppressionTimer();
      }
      return true;
    }

    if (phase === 'down') {
      if (postContextMenuSuppression.current && !isBoardEvent(e)) {
        postContextMenuSuppression.current = false;
        clearSuppressionTimer();
        return false;
      }

      if (suppressNextMouseAction.current) {
        suppressNextMouseAction.current = false;
        suppressPrimaryUp.current = true;
        return true;
      }

      if (postContextMenuSuppression.current) {
        suppressPrimaryUp.current = true;
        return true;
      }
    }

    return false;
  };

  const cancelCanvasInteraction = useCallback(() => {
    pointers.current.clear();
    panState.current = {
      panning: false,
      candidate: false,
      marquee: false,
      marqueing: false,
      button: 0,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      moved: false,
      suppressContextMenu: false,
    };
    pinch.current.active = false;
    pendingRef.current = null;
    setPending(null);
    setMarqueeRect(null);
    clearEdgeClickListeners();
    edgeClickRef.current = null;
    setDraggingNode(null);
    overBinRef.current = false;
    setOverBin(false);
  }, [clearEdgeClickListeners]);

  // Center origin on mount
  useEffect(() => {
    setPan({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track viewport size (visualViewport is accurate in mobile PWAs)
  useEffect(() => {
    const onResize = () => setVp(readViewportSize());
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    const onBlur = () => {
      suppressNextMouseAction.current = true;
      cancelCanvasInteraction();
    };
    const onFocus = () => {
      suppressNextMouseAction.current = true;
      cancelCanvasInteraction();
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        suppressNextMouseAction.current = true;
        cancelCanvasInteraction();
      }
    };

    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [cancelCanvasInteraction]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return undefined;

    const blockGhostClick = (e) => {
      if (e.button !== 0 || !suppressNextClick.current) return;
      suppressNextClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    };

    board.addEventListener('click', blockGhostClick, true);
    return () => {
      board.removeEventListener('click', blockGhostClick, true);
      clearSuppressionTimer();
    };
  }, []);

  const screenToWorld = useCallback((clientX, clientY) => {
    const rect = boardRef.current.getBoundingClientRect();
    return {
      x: (clientX - rect.left - panRef.current.x) / zoomRef.current,
      y: (clientY - rect.top - panRef.current.y) / zoomRef.current,
    };
  }, []);

  const socketPoint = (node, type, overrides, inputSlot = null) => {
    const override = overrides?.get?.(node.id);
    const x = override ? override.x : node.x;
    const y = override ? override.y : node.y;
    const overridden = { ...node, x, y };
    return socketWorld(overridden, type, graphOrientation, nodeSizeForLayout(overridden), {
      inputSlot,
      edges: edgesRef.current,
      seriesBySlot: graphPlotSeriesBySlot(mathResultsRef.current?.get?.(node.id)),
    });
  };

  const socketScreen = (node, type, overrides, inputSlot = null) => {
    const point = socketPoint(node, type, overrides, inputSlot);
    const z = zoomRef.current || zoom;
    const p = panRef.current || pan;
    return { x: point.x * z + p.x, y: point.y * z + p.y };
  };

  const edgePath = (out, inp, reversed = false, lateral = 0) => {
    if (edgeAwareLayout) {
      // World-space cubic → screen: shape does not change with zoom.
      return bezierPathZoomStable(
        out.x,
        out.y,
        inp.x,
        inp.y,
        reversed,
        graphOrientation,
        lateral,
        zoom,
        pan
      );
    }
    return bezierPath(out.x, out.y, inp.x, inp.y, reversed, graphOrientation, lateral);
  };

  const updateDraggedEdges = useCallback(
    (overrides) => {
      const overrideMap = overrides instanceof Map ? overrides : new Map([[overrides.id, overrides]]);
      edgesRef.current.forEach((edge) => {
        if (!overrideMap.has(edge.fromNode) && !overrideMap.has(edge.toNode)) return;
        const from = nodesRef.current.find((n) => n.id === edge.fromNode);
        const to = nodesRef.current.find((n) => n.id === edge.toNode);
        if (!from || !to) return;
        let out, inp;
        if (edgeAwareLayout) {
          if (edge.fromType === 'output') {
            out = socketPoint(from, 'output', overrideMap);
            inp = socketPoint(to, 'input', overrideMap, edge.inputSlot || null);
          } else {
            out = socketPoint(to, 'output', overrideMap);
            inp = socketPoint(from, 'input', overrideMap, edge.inputSlot || null);
          }
        } else if (edge.fromType === 'output') {
          out = socketScreen(from, 'output', overrideMap);
          inp = socketScreen(to, 'input', overrideMap, edge.inputSlot || null);
        } else {
          out = socketScreen(to, 'output', overrideMap);
          inp = socketScreen(from, 'input', overrideMap, edge.inputSlot || null);
        }
        const lateral = edgeCurveFan ? edgeDisplay.offsets.get(edge.id) || 0 : 0;
        const d = edgePath(out, inp, false, lateral);
        boardRef.current
          ?.querySelectorAll(`[data-edge-id="${edge.id}"]`)
          .forEach((path) => path.setAttribute('d', d));
      });
    },
    [edgeAwareLayout, edgeCurveFan, edgeDisplay.offsets, graphOrientation, pan.x, pan.y, zoom]
  );

  const scheduleDragVisual = useCallback(
    (drag) => {
      dragVisual.current = { ...dragVisual.current, ...drag };
      if (dragVisual.current.raf) return;
      dragVisual.current.raf = requestAnimationFrame(() => {
        dragVisual.current.raf = 0;
        const { ids, dx, dy, positions } = dragVisual.current;
        const overrideMap = new Map();
        ids.forEach((id) => {
          const el = boardRef.current?.querySelector(`[data-note-node="${id}"]`);
          if (el) {
            el.style.transition = 'none';
            el.style.transform = `translate(${dx}px, ${dy}px)`;
          }
          const pos = positions[id];
          if (pos) overrideMap.set(id, { id, x: pos.finalX, y: pos.finalY });
        });
        updateDraggedEdges(overrideMap);
      });
    },
    [updateDraggedEdges]
  );

  useLayoutEffect(() => {
    const session = resizingRef.current;
    if (!session?.nextW || !session?.nextH) return;
    const el = boardRef.current?.querySelector(`[data-note-node="${session.nodeId}"]`);
    if (el) {
      el.classList.add('is-resizing');
      el.style.transition = 'none';
      el.style.width = `${session.nextW}px`;
      el.style.height = `${session.nextH}px`;
    }
    const node = nodesRef.current.find((n) => n.id === session.nodeId);
    if (node) updateDraggedEdges(new Map([[node.id, { id: node.id, x: node.x, y: node.y }]]));
  });

  useLayoutEffect(() => {
    if (!draggingNodeRef.current) return;
    const { ids, positions } = dragVisual.current;
    if (!ids?.length) return;
    const { dx, dy } = dragVisual.current;
    const overrideMap = new Map();
    ids.forEach((id) => {
      const el = boardRef.current?.querySelector(`[data-note-node="${id}"]`);
      if (el) {
        el.style.transition = 'none';
        el.style.transform = `translate(${dx}px, ${dy}px)`;
      }
      const pos = positions[id];
      if (pos) overrideMap.set(id, { id, x: pos.finalX, y: pos.finalY });
    });
    if (overrideMap.size) updateDraggedEdges(overrideMap);
  });

  const transferToCanvasInteraction = useCallback(
    (startX, startY, e) => {
      pointers.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        button: 0,
        pointerType: e.pointerType,
      });
      const useMarquee = shouldUseMarquee(e);
      const totalDx = e.clientX - startX;
      const totalDy = e.clientY - startY;
      const crossedThreshold = Math.abs(totalDx) + Math.abs(totalDy) > PAN_DRAG_THRESHOLD;
      panState.current = {
        panning: !useMarquee,
        candidate: useMarquee && !crossedThreshold,
        marquee: useMarquee,
        marqueing: useMarquee && crossedThreshold,
        button: 0,
        startX,
        startY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: crossedThreshold,
        suppressContextMenu: false,
      };
      try {
        boardRef.current?.setPointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      if (useMarquee && crossedThreshold) {
        updateMarqueeRect(startX, startY, e.clientX, e.clientY);
      }
    },
    [updateMarqueeRect]
  );

  const finishEdgeClick = useCallback(
    (e) => {
      const click = edgeClickRef.current;
      if (!click || e.pointerId !== click.pointerId) return;

      clearEdgeClickListeners();
      edgeClickRef.current = null;

      if (shouldSuppressPrimaryPointer(e, 'up')) return;
      if (click.transferredToCanvas) return;

      if (click.hadSelection) {
        onSelectionChange?.([]);
        return;
      }

      const dist =
        Math.abs(e.clientX - click.startX) + Math.abs(e.clientY - click.startY);
      const overEdge = isPointerOverEdge(click.edgeId, e.clientX, e.clientY);
      if (overEdge || dist <= PAN_DRAG_THRESHOLD) {
        onDeleteEdge(click.edgeId);
        emitTutorial('canvas.edge.delete');
      }
    },
    [clearEdgeClickListeners, onDeleteEdge, onSelectionChange]
  );

  const transferEdgeClickToCanvas = useCallback(
    (e) => {
      const click = edgeClickRef.current;
      if (!click || click.transferredToCanvas || e.pointerId !== click.pointerId) return;

      click.transferredToCanvas = true;
      clearEdgeClickListeners();
      edgeClickRef.current = null;
      transferToCanvasInteraction(click.startX, click.startY, e);
    },
    [clearEdgeClickListeners, transferToCanvasInteraction]
  );

  const startEdgeClick = useCallback(
    (edgeId, e) => {
      if (!isPrimaryPointerStart(e) || shouldSuppressPrimaryPointer(e, 'down')) return;
      e.stopPropagation();
      if (pickerOpenRef.current) onPickerClose?.();

      clearEdgeClickListeners();
      edgeClickRef.current = {
        edgeId,
        startX: e.clientX,
        startY: e.clientY,
        pointerId: e.pointerId,
        hadSelection: selectedNodeIdsRef.current.length > 0,
        transferredToCanvas: false,
      };

      const onMove = (moveEvent) => {
        const active = edgeClickRef.current;
        if (!active || active.transferredToCanvas || moveEvent.pointerId !== active.pointerId) return;

        const dist =
          Math.abs(moveEvent.clientX - active.startX) + Math.abs(moveEvent.clientY - active.startY);
        const overEdge = isPointerOverEdge(active.edgeId, moveEvent.clientX, moveEvent.clientY);
        if (!overEdge && dist > PAN_DRAG_THRESHOLD) {
          transferEdgeClickToCanvas(moveEvent);
        }
      };

      const onFinish = (upEvent) => {
        finishEdgeClick(upEvent);
      };

      edgeClickListenersRef.current = { onMove, onFinish };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onFinish);
      window.addEventListener('pointercancel', onFinish);
    },
    [clearEdgeClickListeners, finishEdgeClick, onPickerClose, transferEdgeClickToCanvas]
  );

  // --- Background pan / click-to-add / pinch ---
  const onPointerDown = (e) => {
    // Space-to-pan owns primary-button interaction while armed (see useSpacePan).
    if (isSpacePanArmed()) {
      cancelCanvasInteraction();
      return;
    }
    if (!isCanvasPanPointerStart(e) || (e.button === 0 && shouldSuppressPrimaryPointer(e, 'down'))) {
      cancelCanvasInteraction();
      return;
    }
    if (e.pointerType === 'mouse' && e.button === 1) e.preventDefault();
    try {
      boardRef.current.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, pointerType: e.pointerType });

    if (pointers.current.size === 1) {
      const useMarquee = shouldUseMarquee(e);
      const delayedMousePan = e.pointerType === 'mouse' && e.button === 1;
      panState.current = {
        panning: !delayedMousePan && !useMarquee,
        candidate: delayedMousePan || useMarquee,
        marquee: useMarquee,
        marqueing: false,
        button: e.button,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
        suppressContextMenu: false,
        tutorialPanEmitted: false,
        // Snapshot at gesture start so an empty-canvas tap closes the menu
        // instead of opening a new one at the same spot.
        pickerOpenAtStart: pickerOpenRef.current,
      };
      if (useMarquee) setMarqueeRect(null);
    } else if (pointers.current.size === 2) {
      // Multi-touch zoom: freeze any in-progress node drag so positions stay pinned.
      cancelNodeDrag();
      const pts = [...pointers.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinch.current = {
        active: true,
        startDist: dist,
        startZoom: zoomRef.current,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      panState.current.panning = false;
      panState.current.candidate = false;
    }
  };

  const onPointerMove = (e) => {
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pinch.current.active) {
      // Capture-phase touch handler owns pinch zoom (works with a finger on a node).
      return;
    }

    if ((panState.current.panning || panState.current.candidate) && pointers.current.size === 1) {
      const dx = e.clientX - panState.current.lastX;
      const dy = e.clientY - panState.current.lastY;
      const totalDx = e.clientX - panState.current.startX;
      const totalDy = e.clientY - panState.current.startY;
      const crossedThreshold = Math.abs(totalDx) + Math.abs(totalDy) > PAN_DRAG_THRESHOLD;

      if (panState.current.candidate && crossedThreshold) {
        if (panState.current.marquee) {
          panState.current.marqueing = true;
          panState.current.moved = true;
        } else {
          panState.current.candidate = false;
          panState.current.panning = true;
          panState.current.moved = true;
        }
      }

      if (panState.current.marqueing) {
        updateMarqueeRect(panState.current.startX, panState.current.startY, e.clientX, e.clientY);
      } else if (panState.current.panning) {
        if (Math.abs(dx) + Math.abs(dy) > PAN_DRAG_THRESHOLD) panState.current.moved = true;
        if (panState.current.button === 1) e.preventDefault();
        setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
        if (!panState.current.tutorialPanEmitted && (Math.abs(dx) > 0 || Math.abs(dy) > 0)) {
          panState.current.tutorialPanEmitted = true;
          if (panState.current.button === 1) emitTutorial('canvas.pan.middle');
          else emitTutorial('canvas.pan.touch');
        }
      }

      panState.current.lastX = e.clientX;
      panState.current.lastY = e.clientY;
    }
  };

  const onPointerUp = (e) => {
    if (shouldSuppressPrimaryPointer(e, 'up')) {
      pointers.current.delete(e.pointerId);
      if (pointers.current.size === 0) {
        panState.current.panning = false;
        panState.current.candidate = false;
        panState.current.marqueing = false;
        setMarqueeRect(null);
      }
      try {
        boardRef.current.releasePointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      return;
    }
    if (!pointers.current.has(e.pointerId)) return;
    const moved = panState.current.moved;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current.active = false;

    if (pointers.current.size === 1) {
      const rem = [...pointers.current.values()][0];
      panState.current = {
        panning: true,
        candidate: false,
        marquee: false,
        marqueing: false,
        button: rem.button,
        startX: rem.x,
        startY: rem.y,
        lastX: rem.x,
        lastY: rem.y,
        moved: true,
        suppressContextMenu: false,
      };
      setMarqueeRect(null);
    } else if (pointers.current.size === 0) {
      if (longPressPending()) {
        panState.current.panning = false;
        panState.current.candidate = false;
        panState.current.marqueing = false;
        setMarqueeRect(null);
        try {
          boardRef.current.releasePointerCapture(e.pointerId);
        } catch (err) {
          /* ignore */
        }
        return;
      }
      const wasMarquee = panState.current.marqueing;
      if (wasMarquee && onSelectionChange) {
        const rect = boardRef.current.getBoundingClientRect();
        const x1 = (Math.min(panState.current.startX, e.clientX) - rect.left - panRef.current.x) / zoomRef.current;
        const y1 = (Math.min(panState.current.startY, e.clientY) - rect.top - panRef.current.y) / zoomRef.current;
        const x2 = (Math.max(panState.current.startX, e.clientX) - rect.left - panRef.current.x) / zoomRef.current;
        const y2 = (Math.max(panState.current.startY, e.clientY) - rect.top - panRef.current.y) / zoomRef.current;
        const worldRect = { minX: x1, minY: y1, maxX: x2, maxY: y2 };
        const hits = nodesRef.current
          .filter((node) => rectsIntersect(nodeLayoutRect(node), worldRect))
          .map((node) => node.id);
        const prior = selectedNodeIdsRef.current;
        const additive = e.shiftKey || selectionArmedRef.current;
        if (additive) {
          onSelectionChange([...new Set([...prior, ...hits])]);
        } else {
          onSelectionChange(hits);
        }
        if (selectionArmedRef.current) onSelectionArmConsumed?.();
        if (additive && prior.length > 0 && hits.some((id) => !prior.includes(id))) {
          emitTutorial('canvas.select.marquee-add');
        }
        emitTutorial('canvas.select.marquee');
      } else if (panState.current.button === 0 && !moved && !pinch.current.active) {
        const hasSelection = selectedNodeIdsRef.current.length > 0;
        // Honour suppress if Escape/X closed the menu mid-gesture.
        const pickerWasOpen =
          panState.current.pickerOpenAtStart || consumeNodePickerOpenSuppressed();
        if (hasSelection) {
          onSelectionChange?.([]);
        }
        // Empty-canvas tap closes the add-node menu; pan/zoom/UI must not.
        if (pickerWasOpen) {
          onPickerClose?.();
        } else if (!hasSelection) {
          const w = screenToWorld(e.clientX, e.clientY);
          onAddNode(w.x - nodeWidthForTitle('') / 2, w.y - TOP_BAR_HEIGHT / 2, {
            clientX: e.clientX,
            clientY: e.clientY,
            worldX: w.x,
            worldY: w.y,
          });
        }
      }
      panState.current.panning = false;
      panState.current.candidate = false;
      panState.current.marqueing = false;
      setMarqueeRect(null);
      if (panState.current.suppressContextMenu) {
        window.setTimeout(() => {
          panState.current.suppressContextMenu = false;
        }, 500);
      }
    }
    try {
      boardRef.current.releasePointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
  };

  const onPointerCancel = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) cancelCanvasInteraction();
  };

  const onContextMenu = (e) => {
    e.preventDefault();
    armPostContextMenuSuppression();
    cancelCanvasInteraction();
    if (drawMode) return;
    const rect = boardRef.current?.getBoundingClientRect();
    const world = screenToWorld(e.clientX, e.clientY);
    onCanvasContextMenu?.({
      clientX: e.clientX,
      clientY: e.clientY,
      worldX: world.x,
      worldY: world.y,
      localX: e.clientX - (rect?.left || 0),
      localY: e.clientY - (rect?.top || 0),
    });
  };

  // --- Wheel zoom (non-passive) ---
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const handler = (e) => {
      if (e.target?.closest?.('[data-graph-plot]')) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const delta = -e.deltaY * 0.0015;
      const prevZoom = zoomRef.current;
      const newZoom = clampZoom(prevZoom * (1 + delta));
      const wx = (cx - panRef.current.x) / prevZoom;
      const wy = (cy - panRef.current.y) / prevZoom;
      setPan({ x: cx - wx * newZoom, y: cy - wy * newZoom });
      setZoom(newZoom);
      if (newZoom !== prevZoom) emitTutorial('canvas.zoom');
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [setPan, setZoom]);

  // --- Node dragging ---
  const selectNode = useCallback(
    (nodeId, e) => {
      if (e && !isPrimaryPointerStart(e)) return;
      if (pickerOpenRef.current) onPickerClose?.();
      const shiftKey = e?.shiftKey;
      const currentSelection = selectedNodeIdsRef.current;
      // Selection mode (mobile) toggles membership like Shift on desktop.
      const toggle = shiftKey || selectionArmedRef.current;

      if (toggle) {
        if (currentSelection.includes(nodeId)) {
          onSelectionChange?.(currentSelection.filter((id) => id !== nodeId));
          emitTutorial('canvas.select.shift-remove');
          emitTutorial('canvas.select.modify');
        } else {
          onSelectionChange?.([...currentSelection, nodeId]);
          emitTutorial('canvas.select.shift-add');
          emitTutorial('canvas.select.modify');
        }
      } else {
        onSelectionChange?.([nodeId]);
        emitTutorial('canvas.node.select');
      }
      onBringToFront(nodeId);
    },
    [onBringToFront, onPickerClose, onSelectionChange]
  );

  const startNodeDrag = useCallback(
    (nodeId, e, { armed = false, onRelease = null } = {}) => {
      if (!isPrimaryPointerStart(e) || shouldSuppressPrimaryPointer(e, 'down')) return;
      // Space-to-pan temporarily owns the primary pointer.
      if (isSpacePanArmed()) return;
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return;
      // Tapping/dragging a node dismisses the add-node menu.
      if (pickerOpenRef.current) onPickerClose?.();

      boardRef.current?.setAttribute('data-node-dragging', '');
      window.getSelection()?.removeAllRanges();

      const shiftKey = e.shiftKey;
      const currentSelection = selectedNodeIdsRef.current;
      let dragIds;
      let shiftToggleOff = false;
      // Title taps use an armed drag + click release. If Shift-add already
      // applied selection on pointerdown, skip the release toggle or it undoes the add.
      let releaseHandler = armed ? onRelease : null;

      const toggle = shiftKey || selectionArmedRef.current;
      if (toggle) {
        if (currentSelection.includes(nodeId)) {
          shiftToggleOff = true;
          dragIds = currentSelection.filter((id) => nodes.some((n) => n.id === id));
        } else {
          dragIds = [...currentSelection, nodeId];
          onSelectionChange?.(dragIds);
          emitTutorial('canvas.select.shift-add');
          emitTutorial('canvas.select.modify');
          releaseHandler = null;
        }
      } else if (currentSelection.includes(nodeId) && currentSelection.length > 1) {
        dragIds = currentSelection.filter((id) => nodes.some((n) => n.id === id));
      } else {
        onSelectionChange?.([nodeId]);
        dragIds = [nodeId];
        emitTutorial('canvas.node.select');
      }

      const origins = {};
      dragIds.forEach((id) => {
        const n = nodes.find((item) => item.id === id);
        if (n) origins[id] = { x: n.x, y: n.y };
      });

      dragIds.forEach((id) => onBringToFront(id));

      const positions = {};
      dragIds.forEach((id) => {
        positions[id] = { finalX: origins[id].x, finalY: origins[id].y };
      });

      nodeDragMovedRef.current = false;
      dragReleaseRef.current = releaseHandler;
      dragVisual.current = {
        raf: 0,
        ids: dragIds,
        dx: 0,
        dy: 0,
        positions,
      };
      binRectRef.current = null;
      const nextDrag = {
        ids: dragIds,
        nodeId,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origins,
        shiftToggleOff,
        armed,
      };
      draggingNodeRef.current = nextDrag;
      setDraggingNode(nextDrag);
    },
    [nodes, onBringToFront, onPickerClose, onSelectionChange, isSpacePanArmed]
  );

  const startNodeResize = useCallback(
    (nodeId, e) => {
      if (e.button !== 0 && e.button !== -1) return;
      e.preventDefault();
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const el = boardRef.current?.querySelector(`[data-note-node="${nodeId}"]`);
      const startW = el?.offsetWidth || 180;
      const startH = el?.offsetHeight || 120;
      try {
        e.currentTarget?.setPointerCapture?.(e.pointerId);
      } catch {
        /* ignore */
      }
      const session = {
        nodeId,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startW,
        startH,
      };
      if (el) {
        el.classList.add('is-resizing');
        el.style.transition = 'none';
      }
      resizingRef.current = session;
      setResizing(session);
      onBringToFront?.(nodeId);
    },
    [nodes, onBringToFront]
  );

  useEffect(() => {
    if (!resizing) return undefined;
    const onMove = (e) => {
      const session = resizingRef.current;
      if (!session) return;
      if (session.pointerId != null && e.pointerId !== session.pointerId) return;
      const dw = (e.clientX - session.startX) / zoomRef.current;
      const dh = (e.clientY - session.startY) / zoomRef.current;
      const width = clampNodeWidth(session.startW + dw);
      const height = clampNodeHeight(session.startH + dh);
      const el = boardRef.current?.querySelector(`[data-note-node="${session.nodeId}"]`);
      if (el) {
        el.classList.add('is-resizing');
        el.style.transition = 'none';
        el.style.width = `${width}px`;
        el.style.height = `${height}px`;
      }
      session.nextW = width;
      session.nextH = height;
      const node = nodesRef.current.find((n) => n.id === session.nodeId);
      if (node) updateDraggedEdges(new Map([[node.id, { id: node.id, x: node.x, y: node.y }]]));
    };
    const onUp = () => {
      const session = resizingRef.current;
      const el = session
        ? boardRef.current?.querySelector(`[data-note-node="${session.nodeId}"]`)
        : null;
      if (session?.nextW && session?.nextH) {
        onUpdateNode(session.nodeId, { width: session.nextW, height: session.nextH });
        notifyLayoutChange();
      } else if (el) {
        el.classList.remove('is-resizing');
        el.style.transition = '';
      }
      resizingRef.current = null;
      setResizing(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [resizing, onUpdateNode, notifyLayoutChange, updateDraggedEdges]);

  useEffect(() => {
    const next = new Set(edges.map((edge) => edge.id));
    const fresh = new Set();
    next.forEach((id) => {
      if (!edgeIdsRef.current.has(id) && edgeIdsRef.current.size) fresh.add(id);
    });
    edgeIdsRef.current = next;
    if (fresh.size) {
      setFreshEdgeIds(fresh);
      const t = window.setTimeout(() => setFreshEdgeIds(new Set()), 700);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [edges]);

  const cancelNodeDrag = useCallback(() => {
    const { ids } = dragVisual.current;
    boardRef.current?.removeAttribute('data-node-dragging');
    window.getSelection()?.removeAllRanges();
    dragReleaseRef.current = null;
    draggingNodeRef.current = null;
    if (dragVisual.current.raf) {
      cancelAnimationFrame(dragVisual.current.raf);
      dragVisual.current.raf = 0;
    }
    dragVisual.current = { raf: 0, ids: [], dx: 0, dy: 0, positions: {} };
    ids?.forEach((id) => {
      const el = boardRef.current?.querySelector(`[data-note-node="${id}"]`);
      if (el) {
        el.style.transform = '';
        el.style.transition = '';
      }
    });
    overBinRef.current = false;
    binRectRef.current = null;
    setOverBin(false);
    setDraggingNode(null);
  }, []);

  // Capture-phase multi-touch: pinch must work even when the first finger is on a node
  // (node handlers stopPropagation, so bubble pan/pinch never sees that pointer).
  const touchPointers = useRef(new Map());
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return undefined;

    const beginPinch = () => {
      if (touchPointers.current.size < 2) return;
      cancelNodeDrag();
      const pts = [...touchPointers.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinch.current = {
        active: true,
        startDist: dist || 1,
        startZoom: zoomRef.current,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      panState.current.panning = false;
      panState.current.candidate = false;
      panState.current.marqueing = false;
      setMarqueeRect(null);
    };

    const onDown = (e) => {
      if (e.pointerType === 'mouse') return;
      // Graph plot owns pinch/pan when the gesture is on the plot canvas.
      if (e.target?.closest?.('[data-graph-plot]')) return;
      touchPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPointers.current.size >= 2) beginPinch();
    };

    const onMove = (e) => {
      if (!touchPointers.current.has(e.pointerId)) return;
      touchPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pinch.current.active || touchPointers.current.size < 2) return;
      const pts = [...touchPointers.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / (pinch.current.startDist || 1);
      const prevZoom = zoomRef.current;
      const newZoom = clampZoom(pinch.current.startZoom * ratio);
      const rect = board.getBoundingClientRect();
      const cx = pinch.current.midX - rect.left;
      const cy = pinch.current.midY - rect.top;
      const wx = (cx - panRef.current.x) / prevZoom;
      const wy = (cy - panRef.current.y) / prevZoom;
      setPan({ x: cx - wx * newZoom, y: cy - wy * newZoom });
      setZoom(newZoom);
      if (newZoom !== prevZoom) emitTutorial('canvas.zoom.pinch');
      if (e.cancelable) e.preventDefault();
    };

    const onUp = (e) => {
      touchPointers.current.delete(e.pointerId);
      if (touchPointers.current.size < 2) pinch.current.active = false;
    };

    board.addEventListener('pointerdown', onDown, true);
    board.addEventListener('pointermove', onMove, true);
    board.addEventListener('pointerup', onUp, true);
    board.addEventListener('pointercancel', onUp, true);
    return () => {
      board.removeEventListener('pointerdown', onDown, true);
      board.removeEventListener('pointermove', onMove, true);
      board.removeEventListener('pointerup', onUp, true);
      board.removeEventListener('pointercancel', onUp, true);
      touchPointers.current.clear();
    };
  }, [cancelNodeDrag, setPan, setZoom]);

  useEffect(() => {
    if (!draggingNode) {
      draggingNodeRef.current = null;
      overBinRef.current = false;
      setOverBin(false);
      binRectRef.current = null;
      boardRef.current?.removeAttribute('data-node-dragging');
      return;
    }
    boardRef.current?.setAttribute('data-node-dragging', '');
    draggingNodeRef.current = draggingNode;

    const restoreDragOrigins = () => {
      const drag = draggingNodeRef.current;
      if (!drag) return;
      drag.ids.forEach((id) => {
        const el = boardRef.current?.querySelector(`[data-note-node="${id}"]`);
        if (el) {
          el.style.transform = '';
          el.style.transition = '';
        }
      });
    };

    const pinAndCancelDrag = () => {
      if (!draggingNodeRef.current) return;
      restoreDragOrigins();
      dragReleaseRef.current = null;
      draggingNodeRef.current = null;
      if (dragVisual.current.raf) {
        cancelAnimationFrame(dragVisual.current.raf);
        dragVisual.current.raf = 0;
      }
      dragVisual.current = { raf: 0, ids: [], dx: 0, dy: 0, positions: {} };
      overBinRef.current = false;
      binRectRef.current = null;
      setOverBin(false);
      setDraggingNode(null);
    };

    const onMove = (e) => {
      let drag = draggingNodeRef.current;
      if (!drag) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) selection.removeAllRanges();

      // Zoom / multi-touch owns the gesture — keep node world positions pinned.
      if (pinch.current.active) {
        pinAndCancelDrag();
        return;
      }

      const dist =
        Math.abs(e.clientX - drag.startX) + Math.abs(e.clientY - drag.startY);

      if (drag.armed) {
        if (dist <= PAN_DRAG_THRESHOLD) return;
        nodeDragMovedRef.current = true;
        drag = { ...drag, armed: false };
        draggingNodeRef.current = drag;
        setDraggingNode(drag);
      } else if (dist > PAN_DRAG_THRESHOLD) {
        nodeDragMovedRef.current = true;
      }

      if (nodeDragMovedRef.current) e.preventDefault();

      const dx = (e.clientX - drag.startX) / zoomRef.current;
      const dy = (e.clientY - drag.startY) / zoomRef.current;
      const positions = {};
      drag.ids.forEach((id) => {
        const origin = drag.origins[id];
        if (origin) positions[id] = { finalX: origin.x + dx, finalY: origin.y + dy };
      });
      scheduleDragVisual({ ids: drag.ids, dx, dy, positions });
      const el = binRef.current;
      if (el) {
        const r = binRectRef.current || el.getBoundingClientRect();
        binRectRef.current = r;
        const hit = 28;
        const inside =
          e.clientX >= r.left - hit &&
          e.clientX <= r.right + hit &&
          e.clientY >= r.top - hit &&
          e.clientY <= r.bottom + hit;
        overBinRef.current = inside;
        setOverBin((prev) => (prev === inside ? prev : inside));
      }
    };
    const onUp = (e) => {
      const drag = draggingNodeRef.current;
      if (dragVisual.current.raf) {
        cancelAnimationFrame(dragVisual.current.raf);
        dragVisual.current.raf = 0;
      }

      if (drag?.armed && !nodeDragMovedRef.current) {
        dragReleaseRef.current?.(e);
        dragReleaseRef.current = null;
        overBinRef.current = false;
        binRectRef.current = null;
        setOverBin(false);
        draggingNodeRef.current = null;
        setDraggingNode(null);
        return;
      }

      if (drag?.shiftToggleOff && !nodeDragMovedRef.current) {
        onSelectionChange?.(selectedNodeIdsRef.current.filter((id) => id !== drag.nodeId));
        emitTutorial('canvas.select.shift-remove');
        emitTutorial('canvas.select.modify');
        overBinRef.current = false;
        binRectRef.current = null;
        setOverBin(false);
        draggingNodeRef.current = null;
        setDraggingNode(null);
        return;
      }

      const { ids, positions } = dragVisual.current;
      if (overBinRef.current) {
        if (onDeleteNodes) onDeleteNodes(drag.ids);
        else drag.ids.forEach((id) => onDeleteNode(id));
        emitTutorial('canvas.node.delete-bin');
      } else if (nodeDragMovedRef.current) {
        drag.ids.forEach((id) => {
          const pos = positions[id];
          if (pos) onUpdateNode(id, { x: pos.finalX, y: pos.finalY });
        });
        emitTutorial('canvas.node.move');
      } else {
        drag.ids.forEach((id) => {
          const pos = positions[id];
          if (pos) onUpdateNode(id, { x: pos.finalX, y: pos.finalY });
        });
      }
      overBinRef.current = false;
      binRectRef.current = null;
      setOverBin(false);
      draggingNodeRef.current = null;
      dragReleaseRef.current = null;
      setDraggingNode(null);
      requestAnimationFrame(() => {
        ids.forEach((id) => {
          const el = boardRef.current?.querySelector(`[data-note-node="${id}"]`);
          if (el) {
            el.style.transform = '';
            el.style.transition = '';
          }
        });
      });
    };

    // Extra finger during a node drag means zoom/pan — cancel without committing.
    const onExtraPointerDown = (e) => {
      const drag = draggingNodeRef.current;
      if (!drag) return;
      if (e.pointerId === drag.pointerId) return;
      pinAndCancelDrag();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('pointerdown', onExtraPointerDown, true);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('pointerdown', onExtraPointerDown, true);
    };
  }, [draggingNode, onUpdateNode, onDeleteNode, onDeleteNodes, onSelectionChange, scheduleDragVisual]);

  // --- Socket connection drag ---
  const startConnect = useCallback(
    (nodeId, type, e, inputSlot = null) => {
      if (e && (!isPrimaryPointerStart(e) || shouldSuppressPrimaryPointer(e, 'down'))) return;
      if (isSpacePanArmed()) return;
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return;
      if (pickerOpenRef.current) onPickerClose?.();
      const point = socketWorld(node, type, graphOrientation, nodeSizeForLayout(node), {
        inputSlot,
        edges: edgesRef.current,
        seriesBySlot: graphPlotSeriesBySlot(mathResultsRef.current?.get?.(node.id)),
      });
      const fx = point.x * zoomRef.current + panRef.current.x;
      const fy = point.y * zoomRef.current + panRef.current.y;
      const p = { fromNode: nodeId, fromType: type, inputSlot: inputSlot || null, toX: fx, toY: fy };
      pendingRef.current = p;
      setPending(p);
    },
    [graphOrientation, nodes, isSpacePanArmed, onPickerClose]
  );

  useEffect(() => {
    if (!pending) return;
    const onMove = (e) => {
      const rect = boardRef.current.getBoundingClientRect();
      const p = {
        ...pendingRef.current,
        toX: e.clientX - rect.left,
        toY: e.clientY - rect.top,
      };
      pendingRef.current = p;
      setPending(p);
    };
    const onUp = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const socketEl = el && el.closest && el.closest('[data-socket]');
      const overNode = el && el.closest && el.closest('[data-note-node]');
      const cur = pendingRef.current;
      if (cur) {
        if (socketEl) {
          const toNode = socketEl.getAttribute('data-node-id');
          const toType = socketEl.getAttribute('data-socket-type');
          const toSlot = socketEl.getAttribute('data-socket-slot') || null;
          if (toNode && toType && toNode !== cur.fromNode && toType !== cur.fromType) {
            onAddEdge(cur.fromNode, cur.fromType, toNode, toType, {
              fromSlot: cur.inputSlot || null,
              toSlot,
            });
            emitTutorial('canvas.edge.create');
          }
        } else if (!overNode && !pickerOpenRef.current) {
          const w = screenToWorld(e.clientX, e.clientY);
          const fromNodeObj = nodesRef.current.find((n) => n.id === cur.fromNode);
          const pos = connectedNodePositionAtSocket(
            w,
            cur.fromType,
            graphOrientation,
            '',
            fromNodeObj || null
          );
          onAddConnectedNode(pos.x, pos.y, cur.fromNode, cur.fromType, {
            clientX: e.clientX,
            clientY: e.clientY,
            worldX: w.x,
            worldY: w.y,
            inputSlot: cur.inputSlot || null,
          });
        }
      }
      pendingRef.current = null;
      setPending(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending !== null]);

  const selectedSet = new Set(selectedNodeIds);
  const draggingSet = draggingNode ? new Set(draggingNode.ids) : null;
  const cursor =
    spacePanCursor ||
    (drawMode
      ? (() => {
          const tool = normalizeBackgroundArt(backgroundArt).tool;
          if (tool === 'pan') return panState.current.panning ? 'grabbing' : 'grab';
          if (tool === 'erase') return 'cell';
          if (tool === 'select') return 'default';
          return 'crosshair';
        })()
      : null) ||
    (marqueeRect ? 'crosshair' : panState.current.panning ? 'grabbing' : 'grab');
  const boardBackground = {
    backgroundColor: 'var(--nm-canvas)',
  };
  const graphFadeMask = shapeGridFadeMask(CANVAS_EDGE_FADE);
  const graphFadeStyle =
    graphFadeMask === 'none'
      ? null
      : {
          maskImage: graphFadeMask,
          WebkitMaskImage: graphFadeMask,
          maskComposite: 'intersect',
          WebkitMaskComposite: 'source-in',
        };

  return (
    <div
      ref={boardRef}
      data-canvas-board
      data-onboarding="canvas"
      className="absolute inset-0 overflow-hidden"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={onContextMenu}
      onAuxClick={(e) => {
        if (e.button === 1) e.preventDefault();
      }}
      style={{
        touchAction: 'none',
        cursor,
        ...boardBackground,
      }}
    >
      <ShapeGridBackground pan={pan} zoom={zoom} paused={drawMode} workspaceId={workspaceId} />
      <OriginFlags
        nodes={nodes}
        originId={originId}
        pan={pan}
        zoom={zoom}
        viewport={vp}
        onPanTo={(id) => {
          const node = nodes.find((n) => n.id === id);
          if (!node) return;
          const size = nodeSizeForLayout(node);
          setPan({
            x: vp.w / 2 - (node.x + size.width / 2) * zoom,
            y: vp.h / 2 - (node.y + size.height / 2) * zoom,
          });
        }}
      />
      <BackgroundDrawLayer
        art={backgroundArt}
        onChange={(next) => onBackgroundArtChange?.(next)}
        enabled={drawMode}
        pan={pan}
        zoom={zoom}
        spacePanArmed={isSpacePanArmed()}
        smoothStrokes={smoothStrokes}
      />
      <div
        className="absolute inset-0"
        style={{
          zIndex: 1,
          pointerEvents: 'none',
          ...graphFadeStyle,
        }}
      >
      {/* Edges layer (screen-space) */}
      <svg
        className="absolute inset-0"
        width={vp.w}
        height={vp.h}
        style={{ pointerEvents: drawMode ? 'none' : 'none', zIndex: 1 }}
      >
        {edges.map((edge) => {
          // layoutEpoch: recompute paths when Math nodes resize to fit equations
          void layoutEpoch;
          const from = nodes.find((n) => n.id === edge.fromNode);
          const to = nodes.find((n) => n.id === edge.toNode);
          if (!from || !to) return null;
          let out, inp;
          if (edgeAwareLayout) {
            if (edge.fromType === 'output') {
              out = socketPoint(from, 'output');
              inp = socketPoint(to, 'input', null, edge.inputSlot || null);
            } else {
              out = socketPoint(to, 'output');
              inp = socketPoint(from, 'input', null, edge.inputSlot || null);
            }
          } else if (edge.fromType === 'output') {
            out = socketScreen(from, 'output');
            inp = socketScreen(to, 'input', null, edge.inputSlot || null);
          } else {
            out = socketScreen(to, 'output');
            inp = socketScreen(from, 'input', null, edge.inputSlot || null);
          }
          const lateral = edgeCurveFan ? edgeDisplay.offsets.get(edge.id) || 0 : 0;
          const d = edgePath(out, inp, false, lateral);
          const drawing = freshEdgeIds.has(edge.id);
          const reduceMotion =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          return (
            <g key={edge.id}>
              <path
                data-edge-id={edge.id}
                d={d}
                fill="none"
                stroke="var(--nm-edge)"
                strokeWidth={2.5}
                strokeLinecap="round"
                pathLength={drawing && !reduceMotion ? 1 : undefined}
                strokeDasharray={drawing && !reduceMotion ? 1 : undefined}
                strokeDashoffset={drawing && !reduceMotion ? 1 : undefined}
                style={
                  drawing && !reduceMotion
                    ? { animation: 'nm-edge-draw 560ms ease forwards' }
                    : undefined
                }
              />
              <path
                data-edge-hit
                data-edge-id={edge.id}
                d={d}
                fill="none"
                stroke="transparent"
                strokeWidth={16}
                style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                onPointerDown={(e) => startEdgeClick(edge.id, e)}
              />
            </g>
          );
        })}
        {(() => {
          const live = pending;
          const held = !live ? heldConnection : null;
          const source = live || held;
          if (!source) return null;
          const fn = nodes.find((n) => n.id === source.fromNode);
          if (!fn) return null;
          if (edgeAwareLayout) {
            const from = socketPoint(fn, source.fromType, null, source.inputSlot || null);
            const toX = live ? (live.toX - pan.x) / zoom : held.toWorldX;
            const toY = live ? (live.toY - pan.y) / zoom : held.toWorldY;
            if (!Number.isFinite(toX) || !Number.isFinite(toY)) return null;
            return (
              <path
                d={edgePath(from, { x: toX, y: toY }, source.fromType === 'input')}
                fill="none"
                stroke="var(--nm-edge-pending)"
                strokeWidth={2.5}
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
            );
          }
          const from = socketScreen(fn, source.fromType, null, source.inputSlot || null);
          const toX = live ? live.toX : held.toWorldX * zoom + pan.x;
          const toY = live ? live.toY : held.toWorldY * zoom + pan.y;
          if (!Number.isFinite(toX) || !Number.isFinite(toY)) return null;
          return (
            <path
              d={bezierPath(from.x, from.y, toX, toY, source.fromType === 'input', graphOrientation)}
              fill="none"
              stroke="var(--nm-edge-pending)"
              strokeWidth={2.5}
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
          );
        })()}
      </svg>

      {/* Nodes layer (world-space, transformed) */}
      <div
        className="absolute top-0 left-0"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          zIndex: 2,
          pointerEvents: drawMode ? 'none' : 'auto',
        }}
      >
        {(spawnRipples || []).map((ripple) => (
          <React.Fragment key={ripple.key}>
            <div
              className="nm-liquid-ripple"
              style={{ left: ripple.x, top: ripple.y }}
              aria-hidden="true"
            />
            <div
              className="nm-liquid-ripple nm-liquid-ripple--delay"
              style={{ left: ripple.x, top: ripple.y }}
              aria-hidden="true"
              onAnimationEnd={() => onSpawnRippleEnd?.(ripple.key)}
            />
          </React.Fragment>
        ))}

        {nodes.map((node) => (
          <NoteNode
            key={node.id}
            node={node}
            pending={pending || heldConnection}
            orientation={graphOrientation}
            darkNodes={darkNodes}
            liquidSpawn={Boolean(spawnNodeIds?.has?.(node.id))}
            selected={selectedSet.has(node.id)}
            ghost={overBin && draggingSet?.has(node.id)}
            dimmed={!nodeMatchesSearch(node, parsedSearch)}
            mathResult={mathResults?.get?.(node.id) || null}
            dataResult={dataResults?.get?.(node.id) || null}
            hasInboundNumber={Boolean(unitInboundNumberIds?.has?.(node.id))}
            onUpdate={(patch) => onUpdateNode(node.id, patch)}
            onSelectNode={selectNode}
            onCancelNodeDrag={cancelNodeDrag}
            onStartNodeDrag={startNodeDrag}
            onStartNodeResize={startNodeResize}
            onMaximize={onMaximizeNode}
            onTextEditChange={handleTextEditChange}
            onStartConnect={startConnect}
            onOpenEdit={onOpenEdit}
            onRequestMobileComposer={onRequestMobileComposer}
            mobileComposerActive={mobileComposerNodeId === node.id}
            onLayoutChange={notifyLayoutChange}
            onSelectionMenu={
              onSelectionMenu
                ? (payload) => onSelectionMenu(node.id, payload)
                : undefined
            }
            ghostSelection={ghostSelections?.get?.(node.id) || null}
            inputBlocked={Boolean(mathInputBlockedIds?.has?.(node.id))}
            socketHint={socketHint?.nodeId === node.id ? socketHint : null}
            zoom={zoom}
            edges={edges}
          />
        ))}
      </div>
      </div>

      {nodePicker?.sheet && (
        <NodeTypeMenu
          key={`sheet-${nodePicker.source}`}
          open
          sheet
          onClose={onPickerClose}
          onSelect={onPickerSelect}
          allowedMathKinds={nodePicker?.allowedMathKinds ?? null}
          initialCategory={nodePicker?.initialCategory ?? 'text'}
          hideValueSources={!!nodePicker?.hideValueSources}
          valuesOnly={!!nodePicker?.valuesOnly}
        />
      )}

      {nodePicker && !nodePicker.sheet && (
        <NodeTypeMenu
          key={`fixed-${nodePicker.source}-${nodePicker.clientX}-${nodePicker.clientY}`}
          open
          fixed
          x={nodePicker.clientX ?? 0}
          y={nodePicker.clientY ?? 0}
          onClose={onPickerClose}
          onSelect={onPickerSelect}
          allowedMathKinds={nodePicker?.allowedMathKinds ?? null}
          initialCategory={nodePicker?.initialCategory ?? 'text'}
          hideValueSources={!!nodePicker?.hideValueSources}
          valuesOnly={!!nodePicker?.valuesOnly}
        />
      )}

      {marqueeRect && (
        <div
          className="absolute pointer-events-none border border-indigo-400 bg-indigo-400/10 z-40"
          style={{
            left: marqueeRect.left,
            top: marqueeRect.top,
            width: marqueeRect.width,
            height: marqueeRect.height,
          }}
        />
      )}

      {binVisible && (
        <div
          ref={binRef}
          data-onboarding="delete-bin"
          data-mobile-chrome={!isDesktop && !drawMode ? '' : undefined}
          className={`nm-bin absolute z-50 overflow-visible border bg-nm-bin shadow-xl backdrop-blur-md ${
            overBin ? 'is-hot' : ''
          }`}
          style={{
            pointerEvents: 'none',
            right: 'calc(12px + var(--safe-right))',
            bottom: 'calc(12px + var(--safe-bottom))',
            borderColor: overBin ? '#ef4444' : 'var(--nm-border)',
            backgroundColor: overBin ? 'rgba(239,68,68,0.2)' : 'var(--nm-bin)',
            color: overBin ? '#ef4444' : 'var(--nm-text-secondary)',
          }}
        >
          <span className="nm-dock-chip__inner transition-transform">
            <BinIcon open={overBin} size={18} />
          </span>
        </div>
      )}
      {noteFocusOpen ? null : (
        <TargetCursor
          container={boardRef}
          targetSelector=".nm-node-target"
          cursorColor="var(--nm-canvas-ink)"
          cursorColorOnTarget="var(--nm-canvas-ink)"
          blendMode="normal"
          paused={drawMode}
          centered={!!textEditNodeId}
          pinSelector=".nm-node-target[data-cursor-pinned]"
          hideDefaultCursor={!drawMode && !textEditNodeId}
          showLabel
        />
      )}
    </div>
  );
}