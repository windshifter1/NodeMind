import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import CanvasBoard from '@/components/canvas/CanvasBoard';
import DrawToolPill from '@/components/canvas/DrawToolPill';
import AppChrome from '@/components/shell/AppChrome';
import MobileNodeComposer from '@/components/canvas/MobileNodeComposer';
import AppSidebar from '@/components/shell/AppSidebar';
import NewNodeDock from '@/components/shell/NewNodeDock';
import NodeEditDialog from '@/components/canvas/NodeEditDialog';
import WorkspaceEditDialog from '@/components/canvas/WorkspaceEditDialog';
import TextExportDialog from '@/components/canvas/TextExportDialog';
import ShareCanvasDialog from '@/components/canvas/ShareCanvasDialog';
import ActionMenuDialog from '@/components/canvas/ActionMenuDialog';
import TerminalDialog from '@/components/canvas/TerminalDialog';
import SettingsDialog from '@/components/canvas/SettingsDialog';
import ConfirmDialog from '@/components/canvas/ConfirmDialog';
import NearbyShareDialog from '@/components/canvas/NearbyShareDialog';
import NearbyOfferDialog from '@/components/canvas/NearbyOfferDialog';
import SelectionOpMenu from '@/components/canvas/SelectionOpMenu';
import MathsCreditDialog from '@/components/canvas/MathsCreditDialog';
import CanvasContextMenu from '@/components/canvas/CanvasContextMenu';
import NoteFocusDialog from '@/components/canvas/NoteFocusDialog';
import { MentionDeck } from '@/react-bits';
import { LayerSwitcher } from '@/ui';
import { packVaultZip, vaultZipName } from '@/lib/vault/exportZip';
import { openVaultFolder, restoreGrantedVault, syncWorkspaceToVault } from '@/lib/vault/syncWorkspace';
import OnboardingTour from '@/components/onboarding/OnboardingTour';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { installLongPressContextMenu } from '@/lib/longPress';
import { subscribePalette } from '@/lib/palette';
import { useNearbyShare } from '@/hooks/useNearbyShare';
import {
  Copy,
  Download,
  Globe,
  Save,
  Share2,
  Upload,
  Wifi,
} from 'lucide-react';
import {
  LAYOUT_ON_ORIENTATION_CHANGE,
  MIN_ZOOM,
  MAX_ZOOM,
  autoOrganiseNodes,
  autoOrganiseSelectedNodes,
  connectedNodePositionAtSocket,
  connectedNodePositionAvoidingOverlap,
  freeNodePositionNear,
  nodeSizeForLayout,
  nodeWidthForTitle,
  TOP_BAR_HEIGHT,
  viewCenterWorld,
  workspaceNodesBounds,
  zoomToFrameBounds,
} from '@/lib/canvasConstants';
import {
  allowsMultipleInputs,
  displayNodeTitle,
  fieldsForKind,
  isMathNode,
  isRerouteNode,
  isSelectionOpNode,
  isSingleInputTransformNode,
  isUnitConvertNode,
  nodeTypeLabel,
  usesInputSlots,
  NODE_KIND,
} from '@/lib/nodeTypes';
import { nodeFillColor } from '@/lib/nodePalette';
import { nodeMatchesSearch, nodeTags, parseSearchQuery } from '@/lib/nodeTags';
import { evaluateMathGraph } from '@/lib/cas/evalGraph';
import { evaluateDataGraph } from '@/lib/dataEvalGraph';
import { parseNumericInput } from '@/lib/units';
import { normalizeBackgroundArt } from '@/lib/backgroundArt';
import {
  connectionInputSlot,
  connectionInputTarget,
  hasInboundEdge,
} from '@/lib/graphEdges';
import { hasInboundEdgeOnSlot } from '@/lib/substituteSlots';
import { isDesktopPlatform, shouldStartOnboarding } from '@/lib/onboarding';
import { readMathsCreditSeen, setMathsCreditSeen } from '@/lib/mathsCredit';
import { emitTutorial } from '@/lib/tutorialEvents';
import {
  applyA11yContrast,
  applyA11yFont,
  applyDensity,
  applyDocumentTheme,
  persistA11yContrast,
  persistA11yFont,
  persistDensity,
  persistTheme,
  readStoredA11yContrast,
  readStoredA11yFont,
  readStoredDensity,
  readStoredTheme,
  resolveTheme,
} from '@/lib/theme';
import { downloadBlob } from '@/lib/shareCanvas';
import {
  backupFileName,
  downloadFileName,
  packWorkspaceExport,
  packZipBackupExport,
  prepareBackupImport,
  prepareImportedWorkspaces,
} from '@/lib/workspaceBackup';

const MATH_SINGLE_INPUT_MESSAGE = 'This node accepts only one input';

function isCreditOpNode(node) {
  return node?.kind === NODE_KIND.MANIPULATION || node?.kind === NODE_KIND.EQUATION_OP;
}

function clampZoom(z) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

function RestoreScreen() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-nm-canvas text-sm" style={{ color: 'var(--nm-canvas-ink)' }}>
      Restoring canvases…
    </div>
  );
}

export default function Canvas(props = {}) {
  const workspaces = useWorkspaces();
  if (!workspaces.ready || !workspaces.active) {
    return <RestoreScreen />;
  }
  return <CanvasReady {...props} workspaces={workspaces} />;
}

function CanvasReady({
  edgeAwareLayout = true,
  edgeAwareMode = 'curve-fan',
  edgeCurveFan = false,
  smoothStrokes = false,
  workspaces,
} = {}) {
  const { state, dispatch, active, persistStatus, retrySave } = workspaces;
  const [paletteTick, setPaletteTick] = useState(0);
  useEffect(() => subscribePalette(() => setPaletteTick((tick) => tick + 1)), []);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [editingNodeId, setEditingNodeId] = useState(null);
  const [editingWorkspace, setEditingWorkspace] = useState(false);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [creatingParentId, setCreatingParentId] = useState(null);
  const [textExportOpen, setTextExportOpen] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const [shareCanvasOpen, setShareCanvasOpen] = useState(false);
  const [nearbyShareOpen, setNearbyShareOpen] = useState(false);
  const [nearbyShareScope, setNearbyShareScope] = useState('lan');
  const nearby = useNearbyShare({
    workspaceName: active.name,
    enabled: true,
    getPack: () => packWorkspaceExport(active),
  });
  const importFileRef = useRef(null);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsLaunch, setSettingsLaunch] = useState({ section: null, managedId: '' });
  const [selectedNodeIds, setSelectedNodeIds] = useState([]);
  const [selectionArmed, setSelectionArmed] = useState(false);
  const [nodeTheme, setNodeTheme] = useState(() => readStoredTheme());
  const [density, setDensity] = useState(() => readStoredDensity());
  const [a11yFont, setA11yFont] = useState(() => readStoredA11yFont());
  const [a11yContrast, setA11yContrast] = useState(() => readStoredA11yContrast());
  const [binVisible, setBinVisible] = useState(false);
  const [deletingWorkspace, setDeletingWorkspace] = useState(null);
  const [deletingFolder, setDeletingFolder] = useState(null);
  const [clearingContent, setClearingContent] = useState(false);
  const [exitingTreeIds, setExitingTreeIds] = useState([]);
  const exitTimerRef = useRef(0);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [mathsCreditOpen, setMathsCreditOpen] = useState(false);
  const [nodePicker, setNodePicker] = useState(null);
  const [selectionMenu, setSelectionMenu] = useState(null);
  const [socketHint, setSocketHint] = useState(null);
  const [spawnNodeIds, setSpawnNodeIds] = useState(() => new Set());
  const [spawnRipples, setSpawnRipples] = useState([]);
  const [drawMode, setDrawMode] = useState(false);
  const [nodeSearch, setNodeSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchPicks, setSearchPicks] = useState([]);
  const [canvasMenu, setCanvasMenu] = useState(null);
  const [focusNodeId, setFocusNodeId] = useState(null);
  const [isDesktop, setIsDesktop] = useState(() => isDesktopPlatform());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('noded-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileNodeComposer, setMobileNodeComposer] = useState(null);
  const socketHintTimerRef = useRef(null);
  const hadCreditOpRef = useRef(null);
  const knownNodeIdsRef = useRef(null);
  const spawnTimerRef = useRef([]);

  useEffect(() => {
    const mq = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    if (!mq) return undefined;
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (isDesktop) setMobileSidebarOpen(false);
  }, [isDesktop]);

  useEffect(() => installLongPressContextMenu(), []);

  useEffect(() => {
    applyDocumentTheme(nodeTheme);
    persistTheme(nodeTheme);
    if (nodeTheme !== 'system') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => applyDocumentTheme('system');
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, [nodeTheme]);

  useEffect(() => {
    applyDensity(density);
    persistDensity(density);
  }, [density]);

  useEffect(() => {
    applyA11yFont(a11yFont);
    persistA11yFont(a11yFont);
  }, [a11yFont]);

  useEffect(() => {
    applyA11yContrast(a11yContrast);
    persistA11yContrast(a11yContrast);
  }, [a11yContrast]);

  // Plop animation + subtle ripples when nodes appear.
  useEffect(() => {
    const ids = (active.nodes || []).map((n) => n.id);
    const next = new Set(ids);
    const tracked = knownNodeIdsRef.current;
    if (!tracked || tracked.workspaceId !== state.activeId) {
      knownNodeIdsRef.current = { workspaceId: state.activeId, ids: next };
      return;
    }
    const added = ids.filter((id) => !tracked.ids.has(id));
    knownNodeIdsRef.current = { workspaceId: state.activeId, ids: next };
    if (!added.length || added.length > 12) return;

    setSpawnNodeIds((prev) => {
      const merged = new Set(prev);
      added.forEach((id) => merged.add(id));
      return merged;
    });
    const ripples = added
      .map((id) => {
        const node = active.nodes.find((n) => n.id === id);
        if (!node) return null;
        return {
          key: `${id}-${Date.now()}`,
          x: node.x + nodeWidthForTitle(node.title || '') / 2,
          y: node.y + TOP_BAR_HEIGHT / 2,
        };
      })
      .filter(Boolean);
    if (ripples.length) {
      setSpawnRipples((prev) => [...prev, ...ripples]);
    }
    const t = window.setTimeout(() => {
      spawnTimerRef.current = spawnTimerRef.current.filter((id) => id !== t);
      setSpawnNodeIds((prev) => {
        const cleaned = new Set(prev);
        added.forEach((id) => cleaned.delete(id));
        return cleaned;
      });
    }, 820);
    spawnTimerRef.current.push(t);
  }, [active.nodes, state.activeId]);

  useEffect(() => {
    const timers = spawnTimerRef.current;
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, []);

  const clearSpawnRipple = useCallback((key) => {
    setSpawnRipples((prev) => prev.filter((r) => r.key !== key));
  }, []);

  // One-time credit popup after the first Manipulation / Solve node is added.
  // Scan every workspace so switching boards (or loading existing graphs) never retriggers it.
  useEffect(() => {
    const hasOp = (state.workspaces || []).some((ws) => (ws.nodes || []).some(isCreditOpNode));
    if (hadCreditOpRef.current === null) {
      hadCreditOpRef.current = hasOp;
      return;
    }
    if (!hadCreditOpRef.current && hasOp && !readMathsCreditSeen()) {
      setMathsCreditSeen(true);
      setMathsCreditOpen(true);
    }
    hadCreditOpRef.current = hasOp;
  }, [state.workspaces]);

  const closeMathsCredit = useCallback(() => {
    setMathsCreditSeen(true);
    setMathsCreditOpen(false);
  }, []);

  const showSocketHint = useCallback((nodeId, message = MATH_SINGLE_INPUT_MESSAGE) => {
    if (!nodeId) return;
    if (socketHintTimerRef.current) window.clearTimeout(socketHintTimerRef.current);
    setSocketHint({ nodeId, message, key: Date.now() });
    socketHintTimerRef.current = window.setTimeout(() => {
      setSocketHint(null);
      socketHintTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(
    () => () => {
      if (socketHintTimerRef.current) window.clearTimeout(socketHintTimerRef.current);
    },
    []
  );

  const mathInputBlockedIds = useMemo(() => {
    const blocked = new Set();
    (active.nodes || []).forEach((node) => {
      if (
        (isMathNode(node) || isSingleInputTransformNode(node)) &&
        !allowsMultipleInputs(node) &&
        !usesInputSlots(node) &&
        hasInboundEdge(active.edges, node.id)
      ) {
        blocked.add(node.id);
      }
    });
    return blocked;
  }, [active.nodes, active.edges]);

  const mathResults = useMemo(
    () => evaluateMathGraph(active.nodes, active.edges),
    [active.nodes, active.edges]
  );

  const dataResults = useMemo(
    () => evaluateDataGraph(active.nodes, active.edges, mathResults),
    [active.nodes, active.edges, mathResults]
  );

  const unitInboundNumberIds = useMemo(() => {
    const set = new Set();
    (active.nodes || []).forEach((node) => {
      if (!isUnitConvertNode(node)) return;
      (active.edges || []).forEach((edge) => {
        const source = edge.fromType === 'output' ? edge.fromNode : edge.toNode;
        const target = edge.fromType === 'output' ? edge.toNode : edge.fromNode;
        if (target !== node.id) return;
        const mr = mathResults.get(source);
        if (mr && Number.isFinite(parseNumericInput(mr.flat))) set.add(node.id);
      });
    });
    return set;
  }, [active.nodes, active.edges, mathResults]);

  useEffect(() => {
    if (!shouldStartOnboarding()) return undefined;
    // Wait a tick so toolbar / workspace targets are mounted and measured.
    const t = window.setTimeout(() => setOnboardingOpen(true), 450);
    return () => window.clearTimeout(t);
  }, []);

  // Tutorial starts on a fresh blank "Tutorial" board at the front of the bar.
  // Cleanup on close (Skip, Finish, unmount) always removes that board.
  const tutorialWorkspaceIdRef = useRef(null);
  useEffect(() => {
    if (!onboardingOpen) return undefined;
    dispatch({ type: 'DELETE_WORKSPACES_BY_PREFIX', prefix: 'w_tutorial_' });
    const tutorialId = `w_tutorial_${Date.now().toString(36)}`;
    tutorialWorkspaceIdRef.current = tutorialId;
    dispatch({
      type: 'ADD_WORKSPACE',
      prepend: true,
      workspace: {
        id: tutorialId,
        name: 'Tutorial',
        colour: '#6366f1',
        icon: 'note',
        orientation: 'horizontal',
        nodes: [],
        edges: [],
        nextZ: 1,
      },
    });
    window.requestAnimationFrame(() => {
      const scroller = document.querySelector('.nm-workspace-scroll-viewport');
      if (scroller) scroller.scrollLeft = 0;
    });
    return () => {
      if (tutorialWorkspaceIdRef.current === tutorialId) {
        tutorialWorkspaceIdRef.current = null;
      }
      dispatch({ type: 'DELETE_WORKSPACE', id: tutorialId });
    };
  }, [onboardingOpen, dispatch]);

  const finishOnboarding = useCallback(() => {
    tutorialWorkspaceIdRef.current = null;
    dispatch({ type: 'DELETE_WORKSPACES_BY_PREFIX', prefix: 'w_tutorial_' });
    setOnboardingOpen(false);
    setSettingsOpen(false);
  }, [dispatch]);

  const terminalTutorialWsIdRef = useRef(null);

  const deleteAllWorkspaces = useCallback(() => {
    tutorialWorkspaceIdRef.current = null;
    terminalTutorialWsIdRef.current = null;
    dispatch({ type: 'RESET_ALL_WORKSPACES' });
    setOnboardingOpen(false);
    setSettingsOpen(false);
    setTerminalOpen(false);
  }, [dispatch]);

  const beginTerminalTutorialWorkspace = useCallback(() => {
    // Replace any prior terminal-tutorial board so replay stays clean.
    const prior = terminalTutorialWsIdRef.current;
    if (prior) {
      terminalTutorialWsIdRef.current = null;
      dispatch({ type: 'DELETE_WORKSPACE', id: prior });
    }
    const tutorialId = `w_term_tutorial_${Date.now().toString(36)}`;
    terminalTutorialWsIdRef.current = tutorialId;
    dispatch({
      type: 'ADD_WORKSPACE',
      prepend: true,
      workspace: {
        id: tutorialId,
        name: 'Tutorial',
        colour: '#6366f1',
        icon: 'note',
        orientation: 'horizontal',
        nodes: [],
        edges: [],
        nextZ: 1,
        terminal: {
          lines: ['Tutorial started — follow the card below.'],
          history: [],
          cwdId: null,
          welcomeHidden: true,
        },
      },
    });
    window.requestAnimationFrame(() => {
      const scroller = document.querySelector('.nm-workspace-scroll-viewport');
      if (scroller) scroller.scrollLeft = 0;
    });
  }, [dispatch]);

  const endTerminalTutorialWorkspace = useCallback(() => {
    const tutorialId = terminalTutorialWsIdRef.current;
    terminalTutorialWsIdRef.current = null;
    if (tutorialId) {
      dispatch({ type: 'DELETE_WORKSPACE', id: tutorialId });
    }
  }, [dispatch]);

  const closeTerminal = useCallback(() => {
    setTerminalOpen(false);
  }, []);

  /** When an operation node is selected, highlight its stored selection on the upstream preview. */
  const ghostSelections = useMemo(() => {
    const map = new Map();
    if (!selectedNodeIds.length) return map;
    const byId = new Map(active.nodes.map((node) => [node.id, node]));
    selectedNodeIds.forEach((id) => {
      const node = byId.get(id);
      if (!isSelectionOpNode(node) || !node.selection) return;
      const edge = (active.edges || []).find((item) => {
        const target = item.fromType === 'output' ? item.toNode : item.fromNode;
        return target === id;
      });
      if (!edge) return;
      const sourceId = edge.fromType === 'output' ? edge.fromNode : edge.toNode;
      if (!sourceId || !byId.has(sourceId)) return;
      const sourceNode = byId.get(sourceId);
      // Prefer the most recently selected operation when several share a source.
      // Tint the upstream highlight with the previous node's outline colour.
      map.set(sourceId, {
        ...node.selection,
        color: sourceNode?.color || node.color || '#6366f1',
      });
    });
    return map;
  }, [selectedNodeIds, active.nodes, active.edges]);

  const closeNodePicker = useCallback(() => setNodePicker(null), []);

  const openNodePicker = useCallback((request) => {
    setNodePicker(request);
  }, []);

  const pickNodeType = useCallback(
    (kind) => {
      if (!nodePicker) return;
      const { source, x, y, fromNode, fromType, inputSlot, worldX, worldY, preferredModes } =
        nodePicker;
      const preferredMode = preferredModes?.[kind]?.[0];
      if (source === 'connected') {
        const dropX = Number.isFinite(worldX) ? worldX : x;
        const dropY = Number.isFinite(worldY) ? worldY : y;
        const sourceNode = active.nodes.find((node) => node.id === fromNode) || null;
        const pos = connectedNodePositionAtSocket(
          { x: dropX, y: dropY },
          fromType,
          active.orientation,
          fieldsForKind(kind),
          sourceNode
        );
        dispatch({
          type: 'ADD_CONNECTED_NODE',
          x: pos.x,
          y: pos.y,
          fromNode,
          fromType,
          inputSlot: inputSlot || null,
          kind,
          mode: preferredMode,
        });
        emitTutorial('canvas.node.create-connected');
      } else if (source === 'toolbar') {
        const stub = fieldsForKind(kind);
        const size = nodeSizeForLayout(stub);
        const boardRect = document.querySelector('[data-canvas-board]')?.getBoundingClientRect();
        const center = viewCenterWorld(pan, zoom, boardRect);
        const pos = freeNodePositionNear(
          active.nodes,
          center.x - size.width / 2,
          center.y - size.height / 2,
          stub
        );
        dispatch({ type: 'ADD_NODE', x: pos.x, y: pos.y, kind, mode: preferredMode });
        emitTutorial('toolbar.node.create');
      } else {
        dispatch({ type: 'ADD_NODE', x, y, kind, mode: preferredMode });
        emitTutorial('canvas.node.create-click');
      }
      setNodePicker(null);
    },
    [active.nodes, active.orientation, dispatch, nodePicker, pan, zoom]
  );

  const addNode = (x, y, anchor) =>
    openNodePicker({
      source: 'canvas',
      x,
      y,
      worldX: Number.isFinite(anchor?.worldX) ? anchor.worldX : x,
      worldY: Number.isFinite(anchor?.worldY) ? anchor.worldY : y,
      clientX: anchor?.clientX ?? window.innerWidth / 2,
      clientY: anchor?.clientY ?? window.innerHeight / 2,
    });
  const updateNode = (id, patch) => {
    if (patch && Object.prototype.hasOwnProperty.call(patch, 'origin')) {
      dispatch({
        type: 'UPDATE_WORKSPACE_META',
        id: active.id,
        patch: { originId: patch.origin ? id : active.originId === id ? null : active.originId },
      });
      const { origin, ...rest } = patch;
      if (Object.keys(rest).length) dispatch({ type: 'UPDATE_NODE', id, patch: rest });
      return;
    }
    dispatch({ type: 'UPDATE_NODE', id, patch });
  };

  const closeMobileNodeComposer = useCallback(() => setMobileNodeComposer(null), []);

  const openMobileNodeComposer = useCallback((nodeId, field = 'content') => {
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLElement && !activeEl.closest('.nm-mobile-node-composer')) {
      activeEl.blur();
    }
    setMobileNodeComposer({ nodeId, field, seq: Date.now() });
    setSelectedNodeIds([nodeId]);
  }, []);

  const mobileComposerNode = useMemo(() => {
    if (!mobileNodeComposer?.nodeId) return null;
    return active.nodes.find((n) => n.id === mobileNodeComposer.nodeId) ?? null;
  }, [active.nodes, mobileNodeComposer?.nodeId]);

  useEffect(() => {
    if (mobileNodeComposer && !mobileComposerNode) setMobileNodeComposer(null);
  }, [mobileNodeComposer, mobileComposerNode]);
  const deleteNode = (id) => dispatch({ type: 'DELETE_NODE', id });
  const deleteNodes = (ids) => {
    if (!ids?.length) return;
    dispatch({ type: 'DELETE_NODES', ids });
    setSelectedNodeIds((prev) => prev.filter((id) => !ids.includes(id)));
  };
  const addEdge = (fromNode, fromType, toNode, toType, slots = null) => {
    const fromSlot = slots?.fromSlot || null;
    const toSlot = slots?.toSlot || null;
    const inputTarget = connectionInputTarget(fromNode, fromType, toNode, toType);
    const targetNode = inputTarget
      ? active.nodes.find((node) => node.id === inputTarget)
      : null;
    const inputSlot = connectionInputSlot(fromType, toType, fromSlot, toSlot);
    if (targetNode && (isMathNode(targetNode) || isSingleInputTransformNode(targetNode))) {
      if (usesInputSlots(targetNode)) {
        if (!inputSlot || hasInboundEdgeOnSlot(active.edges, inputTarget, inputSlot)) {
          showSocketHint(inputTarget, 'This socket already has an input');
          return;
        }
      } else if (!allowsMultipleInputs(targetNode) && hasInboundEdge(active.edges, inputTarget)) {
        showSocketHint(inputTarget);
        return;
      }
    }
    dispatch({
      type: 'ADD_EDGE',
      fromNode,
      fromType,
      toNode,
      toType,
      fromSlot,
      toSlot,
    });
  };
  const deleteEdge = (id) => dispatch({ type: 'DELETE_EDGE', id });
  const bringToFront = (id) => dispatch({ type: 'BRING_TO_FRONT', id });
  const addConnectedNode = (x, y, fromNode, fromType, anchor) => {
    const from = active.nodes.find((node) => node.id === fromNode);
    const fromMath = from && isMathNode(from);
    const fromTransform = from && isSingleInputTransformNode(from);
    const inputSlot = anchor?.inputSlot || null;
    if ((fromMath || fromTransform) && fromType === 'input') {
      if (usesInputSlots(from)) {
        if (inputSlot && hasInboundEdgeOnSlot(active.edges, fromNode, inputSlot)) {
          showSocketHint(fromNode, 'This socket already has an input');
          return;
        }
      } else if (!allowsMultipleInputs(from) && hasInboundEdge(active.edges, fromNode)) {
        showSocketHint(fromNode);
        return;
      }
    }
    let initialCategory = 'text';
    let valuesOnly = false;

    if (fromMath && fromType === 'input') {
      initialCategory = 'math';
      valuesOnly = true;
    } else if (fromMath && fromType === 'output') {
      initialCategory = 'math';
    } else if (from?.kind === 'table' && fromType === 'output') {
      initialCategory = 'data';
    } else if (from?.kind === 'loadFile' && fromType === 'output') {
      initialCategory = 'media';
    }

    openNodePicker({
      source: 'connected',
      x,
      y,
      fromNode,
      fromType,
      inputSlot,
      worldX: anchor?.worldX,
      worldY: anchor?.worldY,
      clientX: anchor?.clientX ?? window.innerWidth / 2,
      clientY: anchor?.clientY ?? window.innerHeight / 2,
      initialCategory,
      valuesOnly,
    });
  };

  const closeSelectionMenu = useCallback(() => {
    setSelectionMenu((prev) => {
      try {
        prev?.clearSelection?.();
      } catch {
        /* ignore */
      }
      return null;
    });
  }, []);

  const handleSelectionMenu = useCallback((nodeId, payload) => {
    if (!payload || !payload.ops) {
      // Closing because a new selection is starting — leave highlight to the new drag.
      setSelectionMenu(null);
      return;
    }
    setSelectionMenu({ nodeId, ...payload });
  }, []);

  const pickSelectionOp = useCallback(
    (op, field) => {
      if (!selectionMenu || !op?.method) return;
      const sourceNode = active.nodes.find((node) => node.id === selectionMenu.nodeId);
      const clearSelection = selectionMenu.clearSelection;
      if (!sourceNode) {
        try {
          clearSelection?.();
        } catch {
          /* ignore */
        }
        setSelectionMenu(null);
        return;
      }
      const extra = { ...(op.extra || {}) };
      delete extra.needsField;
      delete extra.fieldPlaceholder;
      const isEquation = op.method === 'solveui';
      const kind = isEquation ? NODE_KIND.EQUATION_OP : NODE_KIND.MANIPULATION;
      const title = isEquation ? 'Solve' : 'Manipulation';
      const opId = op.id || `${op.method}:${op.label}`;
      const pos = connectedNodePositionAvoidingOverlap(
        active.nodes,
        sourceNode,
        'output',
        active.orientation,
        { kind, title }
      );
      dispatch({
        type: 'ADD_CONNECTED_NODE',
        x: pos.x,
        y: pos.y,
        fromNode: sourceNode.id,
        fromType: 'output',
        kind,
        fields: {
          title,
          method: op.method,
          opId,
          selection: {
            path: selectionMenu.selection?.path || [],
            issel: selectionMenu.selection?.issel || null,
            ...extra,
          },
          field: field || (isEquation && extra.arg != null ? String(extra.arg) : ''),
        },
      });
      try {
        clearSelection?.();
      } catch {
        /* ignore */
      }
      setSelectionMenu(null);
    },
    [active.nodes, active.orientation, dispatch, selectionMenu]
  );

  const createWorkspace = (workspace) => dispatch({ type: 'ADD_WORKSPACE', workspace });
  const selectWorkspace = (id) => dispatch({ type: 'SET_ACTIVE', id });
  const viewportCenterWorld = () => ({
    x: (window.innerWidth / 2 - pan.x) / zoom,
    y: (window.innerHeight / 2 - pan.y) / zoom,
  });
  const organiseOptions = edgeAwareLayout
    ? { edgeAwareLayout: true, edgeAwareMode: edgeAwareMode || 'curve-fan' }
    : {};
  const organiseWorkspaceNodes = (workspace, orientation = workspace.orientation, settings = workspace.layoutSettings) =>
    autoOrganiseNodes(
      workspace.nodes || [],
      workspace.edges || [],
      orientation,
      settings,
      viewportCenterWorld(),
      organiseOptions
    );
  const updateWorkspaceMeta = (id, patch) => {
    const shouldOrganise =
      patch.orientation &&
      patch.orientation !== active.orientation &&
      (patch.layoutOnOrientationChange || active.layoutOnOrientationChange) === LAYOUT_ON_ORIENTATION_CHANGE.AUTO;

    if (shouldOrganise) {
      dispatch({
        type: 'REPLACE_ACTIVE_WORKSPACE',
        workspace: {
          ...patch,
          nodes: organiseWorkspaceNodes(active, patch.orientation, patch.layoutSettings || active.layoutSettings),
        },
      });
      return;
    }

    dispatch({ type: 'UPDATE_WORKSPACE_META', id, patch });
  };
  const deleteWorkspace = (id) => dispatch({ type: 'DELETE_WORKSPACE', id });
  const removeTreeItem = useCallback((ids, commit) => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    window.clearTimeout(exitTimerRef.current);
    if (reduce) {
      commit();
      setExitingTreeIds([]);
      return;
    }
    setExitingTreeIds(ids);
    exitTimerRef.current = window.setTimeout(() => {
      commit();
      setExitingTreeIds([]);
    }, 280);
  }, []);
  const autoOrganise = () => {
    dispatch({
      type: 'REPLACE_ACTIVE_WORKSPACE',
      workspace: { nodes: organiseWorkspaceNodes(active) },
    });
  };
  const organiseSelected = () => {
    if (selectedNodeIds.length < 2) return;
    const selectedNodes = active.nodes.filter((n) => selectedNodeIds.includes(n.id));
    const bounds = workspaceNodesBounds(selectedNodes);
    const centre = bounds?.centroid || viewportCenterWorld();
    dispatch({
      type: 'REPLACE_ACTIVE_WORKSPACE',
      workspace: {
        nodes: autoOrganiseSelectedNodes(
          active.nodes,
          active.edges,
          selectedNodeIds,
          active.orientation,
          active.layoutSettings,
          centre,
          organiseOptions
        ),
      },
    });
  };

  useEffect(() => {
    setSelectedNodeIds([]);
    setSelectionArmed(false);
    setNodePicker(null);
    closeSelectionMenu();
    setDrawMode(active.activeLayer === 'draw');
    setCanvasMenu(null);
    setFocusNodeId(null);
  }, [state.activeId, closeSelectionMenu, active.activeLayer]);

  useEffect(() => {
    if (!active) return undefined;
    const id = window.setTimeout(() => {
      syncWorkspaceToVault(active).catch(() => {});
    }, 450);
    return () => window.clearTimeout(id);
  }, [active]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const imported = await restoreGrantedVault();
        if (cancelled || !imported?.nodes) return;
        dispatch({
          type: 'REPLACE_ACTIVE_WORKSPACE',
          workspace: {
            name: imported.name,
            colour: imported.colour,
            icon: imported.icon,
            orientation: imported.orientation,
            layoutOnOrientationChange: imported.layoutOnOrientationChange,
            layoutSettings: imported.layoutSettings,
            nodes: imported.nodes,
            edges: imported.edges,
            nextZ: imported.nextZ,
            terminal: imported.terminal,
            backgroundArt: imported.backgroundArt,
            originId: imported.originId || null,
            activeLayer: imported.activeLayer === 'draw' ? 'draw' : 'nodes',
          },
        });
      } catch {
        /* keep IndexedDB canvas */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'f' && e.key !== 'F') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
      const id = selectedNodeIds[0];
      if (!id) return;
      const node = active.nodes.find((n) => n.id === id);
      if (!node || node.kind === 'reroute') return;
      e.preventDefault();
      setFocusNodeId(id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNodeIds, active.nodes]);

  useEffect(() => {
    setSelectedNodeIds((ids) => ids.filter((id) => active.nodes.some((n) => n.id === id)));
  }, [active.nodes]);

  useEffect(() => {
    if (!selectionArmed) return undefined;
    const onPointerDown = (e) => {
      if (e.target.closest?.('[data-selection-arm-button]')) return;
      if (e.target.closest?.('[data-canvas-board]')) return;
      const ui = e.target.closest?.(
        'button, a, input, textarea, select, [role="button"], label, summary'
      );
      if (ui) setSelectionArmed(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [selectionArmed]);

  const handleExport = async () => {
    try {
      const blob = await packVaultZip(active);
      await downloadBlob(blob, vaultZipName(active.name), 'application/zip');
    } catch (err) {
      alert(err?.message || 'Export failed.');
    }
  };

  const handleExportJson = async () => {
    try {
      const payload = await packWorkspaceExport(active);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      await downloadBlob(blob, downloadFileName(active.name), 'application/json');
    } catch (err) {
      alert(err?.message || 'Export failed.');
    }
  };

  const handleExportAll = async () => {
    try {
      const blob = await packZipBackupExport(state);
      await downloadBlob(blob, backupFileName(), 'application/zip');
    } catch (err) {
      alert(err?.message || 'Backup failed.');
    }
  };

  const receivedPack = nearby.receivedPack;
  const clearReceived = nearby.clearReceived;
  useEffect(() => {
    if (!receivedPack) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const imported = await prepareImportedWorkspaces(receivedPack);
        if (cancelled) return;
        dispatch({ type: 'IMPORT_WORKSPACES', workspaces: imported.workspaces });
        clearReceived();
      } catch (err) {
        if (!cancelled) alert(err?.message || 'Could not import the received canvas.');
        clearReceived();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [receivedPack, clearReceived, dispatch]);

  const handleSendToDevice = async (peer) => {
    await nearby.sendToPeer(peer, () => packWorkspaceExport(active));
  };

  const handleImport = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    try {
      if (file.name.toLowerCase().endsWith('.zip') || file.type === 'application/zip') {
        const { readZipEntries } = await import('@/lib/zipArchive');
        const { importVaultFiles } = await import('@/lib/vault/exportZip');
        const entries = await readZipEntries(file);
        const names = [...entries.keys()].map((k) => String(k).replace(/\\/g, '/'));
        const looksLikeVault =
          names.some((k) => k === 'canvas.yaml' || k.endsWith('/canvas.yaml')) ||
          names.some((k) => k.endsWith('.md'));
        if (looksLikeVault) {
          const fileMap = new Map();
          entries.forEach((bytes, name) => {
            fileMap.set(String(name).replace(/\\/g, '/'), new TextDecoder().decode(bytes));
          });
          const ws = importVaultFiles(fileMap);
          dispatch({
            type: 'IMPORT_AS_WORKSPACE',
            data: {
              workspace: ws,
              nodes: ws.nodes,
              edges: ws.edges,
              nextZ: ws.nextZ,
              backgroundArt: ws.backgroundArt,
            },
          });
          return;
        }
      }
      if (file.name.toLowerCase().endsWith('.md')) {
        const { importVaultFiles } = await import('@/lib/vault/exportZip');
        const text = await file.text();
        const ws = importVaultFiles(
          new Map([
            ['canvas.yaml', '---\nnodemind: 1\nname: Imported note\n---\n'],
            [`nodes/${file.name.replace(/[^\w.-]+/g, '_')}`, text],
          ])
        );
        dispatch({
          type: 'IMPORT_AS_WORKSPACE',
          data: {
            workspace: ws,
            nodes: ws.nodes,
            edges: ws.edges,
            nextZ: ws.nextZ,
            backgroundArt: ws.backgroundArt,
          },
        });
        return;
      }
      const parsed = JSON.parse(await file.text());
      const imported = await prepareImportedWorkspaces(parsed);
      dispatch({ type: 'IMPORT_WORKSPACES', workspaces: imported.workspaces });
    } catch (err) {
      alert(err?.message || 'Could not import that file.');
    }
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    try {
      const imported = await prepareBackupImport(file, state.workspaces);
      if (!imported.workspaces.length) {
        alert(
          imported.skipped
            ? `Nothing new to import — ${imported.skipped} canvas${imported.skipped === 1 ? '' : 'es'} already present.`
            : 'Backup contains no canvases.'
        );
        return;
      }
      dispatch({ type: 'IMPORT_WORKSPACES', workspaces: imported.workspaces });
      if (imported.skipped) {
        alert(
          `Imported ${imported.workspaces.length} canvas${imported.workspaces.length === 1 ? '' : 'es'}. Skipped ${imported.skipped} duplicate${imported.skipped === 1 ? '' : 's'} (same name and contents).`
        );
      }
    } catch (err) {
      alert(err?.message || 'Could not import backup.');
    }
  };

  const handleClear = () => {
    setClearingContent(true);
  };

  const panRef = useRef(pan);
  panRef.current = pan;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const cameraAnimRef = useRef(0);

  useEffect(() => () => {
    if (cameraAnimRef.current) cancelAnimationFrame(cameraAnimRef.current);
  }, []);

  const animateCamera = useCallback((toPan, toZoom, duration = 250) => {
    if (cameraAnimRef.current) cancelAnimationFrame(cameraAnimRef.current);
    const fromPan = { ...panRef.current };
    const fromZoom = zoomRef.current;
    const start = performance.now();
    const easeOut = (t) => 1 - (1 - t) ** 3;

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const e = easeOut(t);
      setPan({
        x: fromPan.x + (toPan.x - fromPan.x) * e,
        y: fromPan.y + (toPan.y - fromPan.y) * e,
      });
      setZoom(fromZoom + (toZoom - fromZoom) * e);
      if (t < 1) cameraAnimRef.current = requestAnimationFrame(tick);
      else cameraAnimRef.current = 0;
    };
    cameraAnimRef.current = requestAnimationFrame(tick);
  }, []);

  const panToNode = useCallback((node) => {
    if (!node) return;
    const { width, height } = nodeSizeForLayout(node);
    const board = document.querySelector('[data-canvas-board]')?.getBoundingClientRect();
    const viewW = board?.width || window.innerWidth;
    const viewH = board?.height || window.innerHeight;
    const z = zoomRef.current;
    animateCamera(
      {
        x: viewW / 2 - (node.x + width / 2) * z,
        y: viewH / 2 - (node.y + height / 2) * z,
      },
      z
    );
  }, [animateCamera]);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setNodeSearch('');
    setSearchPicks([]);
  }, []);

  const searchItems = useMemo(
    () =>
      (active.nodes || [])
        .filter((node) => !isRerouteNode(node))
        .map((node) => ({
          id: node.id,
          name: displayNodeTitle(node),
          type: node.kind || 'note',
          typeLabel: nodeTypeLabel(node.kind),
          color: nodeFillColor(node, resolveTheme(nodeTheme)),
          keywords: `${node.content || ''} ${nodeTags(node).join(' ')}`,
        })),
    [active.nodes, nodeTheme, paletteTick]
  );

  const matchSearchItem = useCallback(
    (item, query) => {
      const node = (active.nodes || []).find((row) => row.id === item.id);
      return node ? nodeMatchesSearch(node, parseSearchQuery(query)) : false;
    },
    [active.nodes]
  );

  const handleSearchPicks = useCallback(
    (ids) => {
      const added = ids.find((id) => !searchPicks.includes(id));
      setSearchPicks(ids);
      setSelectedNodeIds(ids);
      if (!added) return;
      const target = (active.nodes || []).find((row) => row.id === added);
      if (!target) return;
      dispatch({ type: 'BRING_TO_FRONT', id: target.id });
      panToNode(target);
    },
    [active.nodes, dispatch, panToNode, searchPicks]
  );

  const recenterView = useCallback(() => {
    const nodes = active.nodes || [];
    const board = document.querySelector('[data-canvas-board]')?.getBoundingClientRect();
    const viewW = board?.width || window.innerWidth;
    const viewH = board?.height || window.innerHeight;
    if (!nodes.length) {
      animateCamera(panRef.current, 1);
      return;
    }
    const bounds = workspaceNodesBounds(nodes);
    const fitZoom = clampZoom(zoomToFrameBounds(bounds, viewW, viewH));
    animateCamera(
      { x: viewW / 2 - bounds.centroid.x * fitZoom, y: viewH / 2 - bounds.centroid.y * fitZoom },
      fitZoom
    );
  }, [active.nodes, animateCamera]);

  const editingNode = active.nodes.find((n) => n.id === editingNodeId) || null;

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('noded-sidebar-collapsed', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const addNodeFromChrome = (anchor) => {
    const clientX = anchor?.clientX ?? window.innerWidth / 2;
    const clientY = anchor?.clientY ?? 72;
    const rect = document.querySelector('[data-canvas-board]')?.getBoundingClientRect();
    const left = rect?.left ?? 0;
    const top = rect?.top ?? 0;
    openNodePicker({
      source: 'toolbar',
      x: -nodeWidthForTitle('') / 2,
      y: -TOP_BAR_HEIGHT / 2,
      worldX: (clientX - left - pan.x) / zoom,
      worldY: (clientY - top - pan.y) / zoom,
      clientX,
      clientY,
    });
  };

  const toolbarProps = {
    onClear: handleClear,
    onOpenShare: () => setShareMenuOpen(true),
    onOpenSave: () => setSaveMenuOpen(true),
    onOpenSearch: () => {
      setSearchPicks([]);
      setNodeSearch('');
      setSearchOpen(true);
    },
    onOpenTerminal: () => setTerminalOpen(true),
    onAutoOrganise: autoOrganise,
    onOrganiseSelected: organiseSelected,
    selectedCount: selectedNodeIds.length,
    selectionArmed,
    onToggleSelectionArm: () => setSelectionArmed((armed) => !armed),
    zoom,
    onRecenter: recenterView,
    drawMode,
    onToggleDrawMode: () => {
      setDrawMode((v) => {
        const next = !v;
        dispatch({
          type: 'UPDATE_WORKSPACE_META',
          id: active.id,
          patch: { activeLayer: next ? 'draw' : 'nodes' },
        });
        return next;
      });
    },
    backgroundArt: normalizeBackgroundArt(active.backgroundArt),
    onBackgroundArtChange: (patch) => dispatch({ type: 'UPDATE_BACKGROUND_ART', patch }),
  };

  const mobileChromeProps = {
    onOpenSidebar: () => setMobileSidebarOpen(true),
    ...toolbarProps,
    onAddNodeCenter: () => {
      openNodePicker({
        source: 'toolbar',
        sheet: true,
        x: -nodeWidthForTitle('') / 2,
        y: -TOP_BAR_HEIGHT / 2,
      });
    },
  };

  const shell = (
    <div className={`nm-shell${!isDesktop && mobileSidebarOpen ? ' nm-shell--menu-open' : ''}`}>
      <AppSidebar
        workspaces={state.workspaces}
        folders={state.folders || []}
        activeId={state.activeId}
        collapsed={sidebarCollapsed}
        overlay={false}
        push={!isDesktop}
        open={isDesktop || mobileSidebarOpen}
        onToggleCollapsed={toggleSidebarCollapsed}
        onClose={() => setMobileSidebarOpen(false)}
        onSelect={selectWorkspace}
        onCreate={(parentId) => {
          setCreatingParentId(typeof parentId === 'string' ? parentId : null);
          setCreatingWorkspace(true);
        }}
        onCreateFolder={(parentId) =>
          dispatch({
            type: 'ADD_FOLDER',
            name: 'Folder',
            parentId: typeof parentId === 'string' ? parentId : null,
          })
        }
        onMoveItem={(id, parentId) => dispatch({ type: 'MOVE_TREE_ITEM', id, parentId })}
        onOpenSettings={() => {
          setSettingsLaunch({ section: null, managedId: '' });
          setSettingsOpen(true);
        }}
        onOpenCanvasSettings={(id) => {
          setSettingsLaunch({ section: 'workspace', managedId: id });
          setSettingsOpen(true);
        }}
        onDeleteFolder={(id) => {
          const folder = (state.folders || []).find((item) => item.id === id);
          if (folder) setDeletingFolder(folder);
        }}
        onDeleteWorkspace={(ws) => setDeletingWorkspace(ws)}
        exitingIds={exitingTreeIds}
      />
      <div className="nm-shell__main">
        {!isDesktop && mobileSidebarOpen ? (
          <button
            type="button"
            className="nm-shell__menu-dismiss"
            aria-label="Close menu"
            onClick={() => setMobileSidebarOpen(false)}
          />
        ) : null}
        <AppChrome
          workspaceName={active.name}
          toolbarProps={toolbarProps}
          mobileProps={mobileChromeProps}
        />
      <div className="nm-shell__stage">
      {drawMode ? (
        <DrawToolPill
          backgroundArt={normalizeBackgroundArt(active.backgroundArt)}
          onBackgroundArtChange={(patch) => dispatch({ type: 'UPDATE_BACKGROUND_ART', patch })}
          onExit={() => {
            setDrawMode(false);
            dispatch({
              type: 'UPDATE_WORKSPACE_META',
              id: active.id,
              patch: { activeLayer: 'nodes' },
            });
          }}
        />
      ) : null}
      <CanvasBoard
        workspaceId={active.id}
        nodes={active.nodes}
        edges={active.edges}
        onAddNode={addNode}
        onUpdateNode={updateNode}
        onDeleteEdge={deleteEdge}
        onAddEdge={addEdge}
        onAddConnectedNode={addConnectedNode}
        onBringToFront={bringToFront}
        onOpenEdit={setEditingNodeId}
        onDeleteNode={deleteNode}
        onDeleteNodes={deleteNodes}
        selectedNodeIds={selectedNodeIds}
        onSelectionChange={setSelectedNodeIds}
        selectionArmed={selectionArmed}
        onSelectionArmConsumed={() => setSelectionArmed(false)}
        darkNodes={resolveTheme(nodeTheme) === 'dark'}
        spawnNodeIds={spawnNodeIds}
        spawnRipples={spawnRipples}
        onSpawnRippleEnd={clearSpawnRipple}
        zoom={zoom}
        setZoom={setZoom}
        pan={pan}
        setPan={setPan}
        orientation={active.orientation}
        edgeAwareLayout={edgeAwareLayout}
        edgeCurveFan={edgeCurveFan}
        heldConnection={
          nodePicker?.source === 'connected'
            ? {
                fromNode: nodePicker.fromNode,
                fromType: nodePicker.fromType,
                inputSlot: nodePicker.inputSlot || null,
                toWorldX: nodePicker.worldX,
                toWorldY: nodePicker.worldY,
              }
            : null
        }
        nodePicker={nodePicker}
        onPickerClose={closeNodePicker}
        onPickerSelect={pickNodeType}
        mathResults={mathResults}
        dataResults={dataResults}
        unitInboundNumberIds={unitInboundNumberIds}
        onSelectionMenu={handleSelectionMenu}
        ghostSelections={ghostSelections}
        mathInputBlockedIds={mathInputBlockedIds}
        socketHint={socketHint}
        drawMode={drawMode}
        backgroundArt={normalizeBackgroundArt(active.backgroundArt)}
        onBackgroundArtChange={(next) =>
          dispatch({ type: 'UPDATE_BACKGROUND_ART', patch: next })
        }
        smoothStrokes={smoothStrokes}
        onBinVisibleChange={setBinVisible}
        mobileComposerNodeId={mobileNodeComposer?.nodeId ?? null}
        onRequestMobileComposer={!isDesktop ? openMobileNodeComposer : undefined}
        searchQuery={nodeSearch}
        originId={active.originId || selectedNodeIds[0] || null}
        noteFocusOpen={!!focusNodeId}
        onMaximizeNode={(id) => {
          const node = active.nodes.find((n) => n.id === id);
          if (!node || node.kind === 'reroute') return;
          setFocusNodeId(id);
        }}
        onCanvasContextMenu={(info) => setCanvasMenu(info)}
      />
      <SelectionOpMenu
        open={!!selectionMenu}
        x={selectionMenu?.clientX ?? 0}
        y={selectionMenu?.clientY ?? 0}
        ops={selectionMenu?.ops || []}
        onClose={closeSelectionMenu}
        onPick={pickSelectionOp}
      />
      {isDesktop ? <NewNodeDock onAdd={addNodeFromChrome} lift={binVisible} /> : null}
      <div
        className="pointer-events-none absolute z-[45]"
        style={{
          right: 'calc(0.75rem + var(--safe-right))',
          bottom: isDesktop
            ? 'calc(4.75rem + var(--safe-bottom))'
            : 'calc(5.5rem + var(--safe-bottom))',
        }}
      >
        <LayerSwitcher
          layer={drawMode ? 'draw' : 'nodes'}
          onChange={(layer) => {
            const draw = layer === 'draw';
            setDrawMode(draw);
            if (draw) {
              dispatch({
                type: 'UPDATE_BACKGROUND_ART',
                patch: { tool: 'pen' },
              });
            }
            dispatch({
              type: 'UPDATE_WORKSPACE_META',
              id: active.id,
              patch: { activeLayer: draw ? 'draw' : 'nodes' },
            });
          }}
        />
      </div>
      {searchOpen ? (
        <div
          className={`absolute left-1/2 z-[46] flex -translate-x-1/2 items-start gap-2 ${
            isDesktop ? 'top-14 w-[min(24rem,90vw)]' : 'nm-canvas-search--mobile w-[min(24rem,calc(100vw-1.25rem))]'
          }`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <MentionDeck
            className="min-w-0 flex-1"
            items={searchItems}
            value={searchPicks}
            onChange={handleSearchPicks}
            onQueryChange={setNodeSearch}
            onEscape={closeSearch}
            matchItem={matchSearchItem}
            placeholder="Search nodes or #tags"
            ariaLabel="Search nodes or #tags"
            maxItems={999}
            side="bottom"
            showType
            showAt={false}
            autoFocus
            background="var(--nm-panel)"
            color="var(--nm-text)"
            accent="var(--nm-accent)"
            width="100%"
            radius={14}
          />
          <button
            type="button"
            className="mt-2 shrink-0 rounded-md px-2 py-1 text-xs text-nm-text-muted hover:bg-nm-hover hover:text-nm-text"
            onClick={closeSearch}
          >
            Close
          </button>
        </div>
      ) : null}
      <CanvasContextMenu
        open={!!canvasMenu}
        x={canvasMenu?.clientX ?? 0}
        y={canvasMenu?.clientY ?? 0}
        onClose={() => setCanvasMenu(null)}
        onAddNote={() => {
          if (!canvasMenu) return;
          dispatch({
            type: 'ADD_NODE',
            kind: NODE_KIND.NOTE,
            x: canvasMenu.worldX,
            y: canvasMenu.worldY,
          });
        }}
        onAddKind={(kind) => {
          if (!canvasMenu) return;
          dispatch({
            type: 'ADD_NODE',
            kind,
            x: canvasMenu.worldX,
            y: canvasMenu.worldY,
          });
        }}
        onSearch={() => {
          setSearchPicks([]);
          setNodeSearch('');
          setSearchOpen(true);
        }}
      />
      </div>
      <NoteFocusDialog
        node={active.nodes.find((n) => n.id === focusNodeId) || null}
        open={!!focusNodeId}
        onClose={() => setFocusNodeId(null)}
        onSave={updateNode}
      />

      <NodeEditDialog
        node={editingNode}
        open={!!editingNode}
        originId={active.originId}
        onClose={() => setEditingNodeId(null)}
        onSave={updateNode}
        onDelete={deleteNode}
      />

      <WorkspaceEditDialog
        workspace={active}
        open={editingWorkspace}
        mode="edit"
        onClose={() => setEditingWorkspace(false)}
        onSave={updateWorkspaceMeta}
        onDelete={(ws) => setDeletingWorkspace(ws)}
      />

      <WorkspaceEditDialog
        workspace={{
          id: 'new',
          name: `Canvas ${state.workspaces.length + 1}`,
          colour: '#6366f1',
          icon: 'note',
          orientation: 'horizontal',
          layoutOnOrientationChange: 'preserve',
        }}
        open={creatingWorkspace}
        mode="create"
        onClose={() => {
          setCreatingWorkspace(false);
          setCreatingParentId(null);
        }}
        onSave={(_, patch) => createWorkspace({ ...patch, parentId: creatingParentId })}
      />

      <TextExportDialog
        open={textExportOpen}
        onClose={() => setTextExportOpen(false)}
        workspaceName={active.name}
        nodes={active.nodes}
        edges={active.edges}
      />

      <ActionMenuDialog
        open={shareMenuOpen}
        onClose={() => setShareMenuOpen(false)}
        title="Share"
        icon={Share2}
        description="Send this canvas to another device, or share a canvas image."
        actions={[
          {
            id: 'nearby',
            label: 'Nearby devices',
            description: 'Share to Noded sessions on your local network',
            icon: Wifi,
            onClick: () => {
              setNearbyShareScope('lan');
              setNearbyShareOpen(true);
            },
          },
          {
            id: 'anywhere',
            label: 'Any device',
            description: 'Connect with a joining code over the internet',
            icon: Globe,
            onClick: () => {
              setNearbyShareScope('anywhere');
              setNearbyShareOpen(true);
            },
          },
          {
            id: 'system',
            label: isDesktop ? 'Share image' : 'Device share',
            description: isDesktop
              ? 'Capture as JPEG, PNG, PDF, or SVG'
              : 'Open the system share sheet with a canvas image',
            icon: Share2,
            onClick: () => setShareCanvasOpen(true),
          },
        ]}
      />

      <ActionMenuDialog
        open={saveMenuOpen}
        onClose={() => setSaveMenuOpen(false)}
        title="Save"
        icon={Save}
        description="Import or export this canvas as a Noded file."
        actions={[
          {
            id: 'import',
            label: 'Import',
            description: 'Load a canvas or backup from a file',
            icon: Upload,
            onClick: () => importFileRef.current?.click(),
          },
          {
            id: 'export',
            label: 'Export',
            description: 'Download this canvas as a vault zip of Markdown notes',
            icon: Download,
            onClick: () => {
              void handleExport();
            },
          },
          {
            id: 'copy',
            label: 'Copy text',
            description: 'Copy a text outline of this canvas',
            icon: Copy,
            onClick: () => setTextExportOpen(true),
          },
          {
            id: 'json',
            label: 'Export JSON',
            description: 'Legacy JSON workspace file',
            icon: Download,
            onClick: () => {
              void handleExportJson();
            },
          },
        ]}
      />

      <input
        ref={importFileRef}
        type="file"
        accept="application/json,application/zip,.zip,.json,.md,text/markdown"
        className="hidden"
        data-workspace-import
        onChange={handleImport}
      />

      <ShareCanvasDialog
        open={shareCanvasOpen}
        onClose={() => setShareCanvasOpen(false)}
        workspaceName={active.name}
        nodes={active.nodes}
        backgroundArt={normalizeBackgroundArt(active.backgroundArt)}
        pan={pan}
        zoom={zoom}
        setPan={(next) => {
          if (cameraAnimRef.current) {
            cancelAnimationFrame(cameraAnimRef.current);
            cameraAnimRef.current = 0;
          }
          setPan(next);
        }}
        setZoom={(next) => {
          if (cameraAnimRef.current) {
            cancelAnimationFrame(cameraAnimRef.current);
            cameraAnimRef.current = 0;
          }
          setZoom(next);
        }}
        darkNodes={resolveTheme(nodeTheme) === 'dark'}
      />

      {persistStatus.lastError && (
        <div
          className="absolute left-1/2 z-[120] flex max-w-[min(36rem,calc(100%-1.5rem))] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-100 shadow-lg backdrop-blur"
          style={{
            top: 'calc(4.75rem + var(--safe-top))',
          }}
        >
          <span className="text-center">{persistStatus.lastError}</span>
          <button
            type="button"
            onClick={handleExportAll}
            className="rounded-full border border-rose-300/40 px-2 py-0.5 text-[11px] font-semibold text-rose-50 transition hover:bg-rose-400/20"
          >
            Export backup
          </button>
          <button
            type="button"
            onClick={retrySave}
            className="rounded-full border border-rose-300/40 px-2 py-0.5 text-[11px] font-semibold text-rose-50 transition hover:bg-rose-400/20"
          >
            Retry
          </button>
        </div>
      )}

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        nodeTheme={nodeTheme}
        onThemeChange={setNodeTheme}
        density={density}
        onDensityChange={setDensity}
        a11yFont={a11yFont}
        onA11yFontChange={setA11yFont}
        a11yContrast={a11yContrast}
        onA11yContrastChange={setA11yContrast}
        workspaceCount={state.workspaces.length}
        workspaces={state.workspaces}
        folders={state.folders || []}
        activeWorkspaceId={state.activeId}
        onEditWorkspace={(id) => {
          if (id && id !== state.activeId) selectWorkspace(id);
          setSettingsOpen(false);
          setEditingWorkspace(true);
        }}
        onDeleteWorkspace={(ws) => {
          setSettingsOpen(false);
          setDeletingWorkspace(ws);
        }}
        onCreateFolder={(name) => dispatch({ type: 'ADD_FOLDER', name })}
        onRenameFolder={(id, name) => dispatch({ type: 'UPDATE_FOLDER', id, patch: { name } })}
        onDeleteFolder={(folder) => {
          setSettingsOpen(false);
          setDeletingFolder(folder);
        }}
        onMoveItem={(id, parentId) => dispatch({ type: 'MOVE_TREE_ITEM', id, parentId })}
        onDeleteAllWorkspaces={deleteAllWorkspaces}
        persistStatus={persistStatus}
        onExportAll={handleExportAll}
        onImportBackup={handleImportBackup}
        deviceName={nearby.deviceName}
        onDeviceNameChange={nearby.setDeviceName}
        initialSection={settingsLaunch.section}
        initialManagedId={settingsLaunch.managedId}
        onOpenVault={async () => {
          try {
            const result = await openVaultFolder(active);
            if (result.mode === 'bound') return;
            const ws = result.workspace;
            dispatch({
              type: 'IMPORT_AS_WORKSPACE',
              data: {
                workspace: ws,
                nodes: ws.nodes,
                edges: ws.edges,
                nextZ: ws.nextZ,
                backgroundArt: ws.backgroundArt,
              },
            });
          } catch (err) {
            if (err?.name !== 'AbortError') alert(err?.message || 'Could not open vault folder.');
          }
        }}
      />

      <ConfirmDialog
        open={!!deletingWorkspace}
        title="Delete canvas"
        body={
          deletingWorkspace
            ? `Delete "${deletingWorkspace.name || 'Untitled'}"? This removes the canvas and all of its nodes. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete canvas"
        hold
        holdLabel="Hold to delete"
        onClose={() => setDeletingWorkspace(null)}
        onConfirm={() => {
          const id = deletingWorkspace?.id;
          setDeletingWorkspace(null);
          if (id) removeTreeItem([id], () => deleteWorkspace(id));
        }}
      />

      <ConfirmDialog
        open={!!deletingFolder}
        title="Delete folder"
        body={
          deletingFolder
            ? `Delete "${deletingFolder.name || 'Folder'}"? Canvases and folders inside move up a level. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete folder"
        hold
        holdLabel="Hold to delete"
        onClose={() => setDeletingFolder(null)}
        onConfirm={() => {
          const id = deletingFolder?.id;
          setDeletingFolder(null);
          if (id) removeTreeItem([id], () => dispatch({ type: 'DELETE_FOLDER', id }));
        }}
      />

      <ConfirmDialog
        open={clearingContent}
        title="Clear canvas"
        body="Clear all nodes and connections in this canvas? The canvas itself is kept. This cannot be undone."
        confirmLabel="Clear canvas"
        hold
        holdLabel="Hold to clear"
        onClose={() => setClearingContent(false)}
        onConfirm={() => {
          dispatch({ type: 'CLEAR_CONTENT' });
          setClearingContent(false);
        }}
      />

      <NearbyShareDialog
        open={nearbyShareOpen}
        scope={nearbyShareScope}
        onClose={() => {
          setNearbyShareOpen(false);
          nearby.clearOutgoing();
        }}
        workspaceName={active.name}
        nearby={nearby}
        onSend={handleSendToDevice}
      />

      <NearbyOfferDialog offer={nearby.incoming} progress={nearby.incomingProgress} />

      <OnboardingTour open={onboardingOpen} onClose={finishOnboarding} />

      <MathsCreditDialog open={mathsCreditOpen} onClose={closeMathsCredit} />

      <TerminalDialog
        open={terminalOpen}
        onClose={closeTerminal}
        workspace={active}
        dispatch={dispatch}
        orientation={active.orientation}
        onArrange={autoOrganise}
        onExport={handleExport}
        onImport={() => {
          importFileRef.current?.click();
        }}
        onTutorialStart={beginTerminalTutorialWorkspace}
        onTutorialEnd={endTerminalTutorialWorkspace}
      />

      {!isDesktop ? (
        <MobileNodeComposer
          open={Boolean(mobileComposerNode)}
          node={mobileComposerNode}
          initialField={mobileNodeComposer?.field ?? 'content'}
          focusSeq={mobileNodeComposer?.seq ?? 0}
          onUpdate={(patch) => {
            if (mobileComposerNode) updateNode(mobileComposerNode.id, patch);
          }}
          onOpenEdit={(id) => {
            setEditingNodeId(id);
            closeMobileNodeComposer();
          }}
          onClose={closeMobileNodeComposer}
        />
      ) : null}
      </div>
    </div>
  );

  return shell;
}