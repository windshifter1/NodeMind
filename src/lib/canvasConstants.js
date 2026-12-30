import { autoOrganiseGraph } from './layout/index.js';
import {
  EXPRESSION_NODE_BODY_HEIGHT,
  GRAPH_NODE_BASIC_BODY_HEIGHT,
  GRAPH_NODE_BODY_HEIGHT,
  MATH_NODE_BASIC_BODY_HEIGHT,
  MATH_NODE_BODY_HEIGHT,
  MATH_VIEW,
  displayNodeTitle,
  getMathView,
  isDefaultExprEqTitle,
  isExpressionNode,
  isGraphNode,
  isMathNode,
  isNodeBodyCollapsed,
  isSubstituteNode,
  normalizeNodeKind,
} from './nodeTypes.js';
import {
  migrateSubstituteEdges,
  normalizeSubstituteTexts,
  parseSlotId,
  substituteSlotOffsetY,
} from './substituteSlots.js';
import {
  graphSlotsBlockHeight,
  graphSocketOffsetY,
  isGraphSlotId,
  measureGraphSlotCenterFromNode,
  migrateGraphEdges,
  normalizeGraphExprs,
  parseGraphSlotId,
} from './graphSlots.js';
import { clampNodeHeight, clampNodeWidth, optionalNodeSize } from './nodePalette.js';

/** Graph full-view body: dynamic slots block + fixed plot panel. */
function estimateGraphFullBodyHeight(node) {
  const slotsH = graphSlotsBlockHeight(node, []);
  const plotH = Math.max(200, GRAPH_NODE_BODY_HEIGHT - 48);
  return Math.max(GRAPH_NODE_BODY_HEIGHT, slotsH + plotH + 24);
}

export const NODE_WIDTH = 180; // default (empty title) width
/** Typical Math node width; nodes grow with the equation up to 2× this. */
export const MATH_NODE_MIN_WIDTH = 260;
export const MATH_NODE_MAX_WIDTH = MATH_NODE_MIN_WIDTH * 2;
/** Horizontal chrome around the Math preview (body px-3 + preview padding). */
export const MATH_NODE_PREVIEW_PAD_X = 32;
/** Clear gap between a source output and the next node’s input (and vertical equivalent). */
export const NODE_CLEARANCE = 48;
export const TOP_BAR_HEIGHT = 44;
export const SOCKET_RADIUS = 8;

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 3;

export const GRAPH_ORIENTATIONS = {
  HORIZONTAL: 'horizontal',
  VERTICAL: 'vertical',
};

export const LAYOUT_ON_ORIENTATION_CHANGE = {
  PRESERVE: 'preserve',
  AUTO: 'auto',
};

export const LAYOUT_DENSITIES = {
  COMPACT: 'compact',
  DEFAULT: 'default',
  SPACIOUS: 'spacious',
  CUSTOM: 'custom',
};

export const DEFAULT_LAYOUT_SETTINGS = {
  horizontalSpacing: 220,
  verticalSpacing: 120,
  graphSpacing: 260,
  density: LAYOUT_DENSITIES.DEFAULT,
};

export function normalizeOrientation(value) {
  return value === GRAPH_ORIENTATIONS.VERTICAL ? GRAPH_ORIENTATIONS.VERTICAL : GRAPH_ORIENTATIONS.HORIZONTAL;
}

export function normalizeLayoutOnOrientationChange(value) {
  return value === LAYOUT_ON_ORIENTATION_CHANGE.AUTO
    ? LAYOUT_ON_ORIENTATION_CHANGE.AUTO
    : LAYOUT_ON_ORIENTATION_CHANGE.PRESERVE;
}

function numberOrDefault(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function layoutPresetForDensity(density) {
  if (density === LAYOUT_DENSITIES.COMPACT) {
    return { horizontalSpacing: 160, verticalSpacing: 80, graphSpacing: 180 };
  }
  if (density === LAYOUT_DENSITIES.SPACIOUS) {
    return { horizontalSpacing: 300, verticalSpacing: 170, graphSpacing: 360 };
  }
  if (density === LAYOUT_DENSITIES.CUSTOM) {
    return {
      horizontalSpacing: DEFAULT_LAYOUT_SETTINGS.horizontalSpacing,
      verticalSpacing: DEFAULT_LAYOUT_SETTINGS.verticalSpacing,
      graphSpacing: DEFAULT_LAYOUT_SETTINGS.graphSpacing,
    };
  }
  return {
    horizontalSpacing: DEFAULT_LAYOUT_SETTINGS.horizontalSpacing,
    verticalSpacing: DEFAULT_LAYOUT_SETTINGS.verticalSpacing,
    graphSpacing: DEFAULT_LAYOUT_SETTINGS.graphSpacing,
  };
}

export function layoutSettingsForDensity(density) {
  const next = Object.values(LAYOUT_DENSITIES).includes(density)
    ? density
    : LAYOUT_DENSITIES.DEFAULT;
  return {
    ...layoutPresetForDensity(next),
    density: next,
  };
}

export function normalizeLayoutSettings(settings = {}) {
  const density = Object.values(LAYOUT_DENSITIES).includes(settings.density)
    ? settings.density
    : LAYOUT_DENSITIES.DEFAULT;
  const preset = layoutPresetForDensity(density);

  if (density === LAYOUT_DENSITIES.CUSTOM) {
    return {
      horizontalSpacing: numberOrDefault(settings.horizontalSpacing, preset.horizontalSpacing),
      verticalSpacing: numberOrDefault(settings.verticalSpacing, preset.verticalSpacing),
      graphSpacing: numberOrDefault(settings.graphSpacing, preset.graphSpacing),
      density: LAYOUT_DENSITIES.CUSTOM,
    };
  }

  return {
    horizontalSpacing: numberOrDefault(settings.horizontalSpacing, preset.horizontalSpacing),
    verticalSpacing: numberOrDefault(settings.verticalSpacing, preset.verticalSpacing),
    graphSpacing: numberOrDefault(settings.graphSpacing, preset.graphSpacing),
    density,
  };
}

export function nodeWidthForTitle(title) {
  const t = title && title.length ? title : displayNodeTitle('note');
  return Math.max(180, Math.min(460, t.length * 7.5 + 96));
}

export function nodeHeightForLayout(nodeOrTitle = '') {
  if (typeof nodeOrTitle === 'object' && nodeOrTitle.kind === 'reroute') {
    return 28;
  }
  if (typeof nodeOrTitle === 'object' && isNodeBodyCollapsed(nodeOrTitle)) {
    return TOP_BAR_HEIGHT;
  }
  if (typeof nodeOrTitle === 'object' && isMathNode(nodeOrTitle)) {
    if (isGraphNode(nodeOrTitle)) {
      if (getMathView(nodeOrTitle) === MATH_VIEW.BASIC) {
        return TOP_BAR_HEIGHT + GRAPH_NODE_BASIC_BODY_HEIGHT;
      }
      // Full view: slots (with optional expanded chrome) + plot panel.
      // Exact height prefers DOM measurement via nodeSizeForLayout when mounted.
      return TOP_BAR_HEIGHT + estimateGraphFullBodyHeight(nodeOrTitle);
    }
    if (getMathView(nodeOrTitle) === MATH_VIEW.BASIC) {
      return TOP_BAR_HEIGHT + MATH_NODE_BASIC_BODY_HEIGHT;
    }
    if (isExpressionNode(nodeOrTitle)) {
      return TOP_BAR_HEIGHT + EXPRESSION_NODE_BODY_HEIGHT;
    }
    return TOP_BAR_HEIGHT + MATH_NODE_BODY_HEIGHT;
  }
  const content = typeof nodeOrTitle === 'object' ? nodeOrTitle.content || '' : '';
  const lineCount = Math.max(1, content.split('\n').length);
  const textHeight = Math.max(64, lineCount * 20) + 24;
  return TOP_BAR_HEIGHT + textHeight;
}

export function nodeSizeForLayout(nodeOrTitle = '') {
  const storedW =
    typeof nodeOrTitle === 'object' ? optionalNodeSize(nodeOrTitle.width) : null;
  const storedH =
    typeof nodeOrTitle === 'object' ? optionalNodeSize(nodeOrTitle.height) : null;
  if (typeof nodeOrTitle === 'object' && nodeOrTitle?.id && typeof document !== 'undefined') {
    const el = document.querySelector(`[data-note-node="${nodeOrTitle.id}"]`);
    if (el) {
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      if (width > 0 && height > 0) return { width, height };
    }
  }
  if (typeof nodeOrTitle === 'object' && nodeOrTitle.kind === 'reroute') {
    return { width: 28, height: 28 };
  }
  const title =
    typeof nodeOrTitle === 'object' ? displayNodeTitle(nodeOrTitle) : nodeOrTitle;
  let width = storedW ? clampNodeWidth(storedW) : nodeWidthForTitle(title);
  if (!storedW && typeof nodeOrTitle === 'object' && isMathNode(nodeOrTitle)) {
    width = isGraphNode(nodeOrTitle)
      ? MATH_NODE_MAX_WIDTH
      : Math.max(width, MATH_NODE_MIN_WIDTH);
  }
  return {
    width,
    height: storedH ? clampNodeHeight(storedH) : nodeHeightForLayout(nodeOrTitle),
  };
}

export function workspaceNodesBounds(nodes) {
  if (!nodes.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  nodes.forEach((node) => {
    const size = nodeSizeForLayout(node);
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + size.width);
    maxY = Math.max(maxY, node.y + size.height);
  });
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    centroid: { x: minX + width / 2, y: minY + height / 2 },
  };
}

export function zoomToFrameBounds(bounds, viewportW, viewportH, padding = 64) {
  const availW = Math.max(1, viewportW - padding * 2);
  const availH = Math.max(1, viewportH - padding * 2);
  const w = Math.max(bounds.width, 1);
  const h = Math.max(bounds.height, 1);
  return Math.min(availW / w, availH / h);
}

/**
 * World-space socket centre.
 * @param {{ inputSlot?: string|null, slotIndex?: number|null }} [opts]
 *   For Substitute input sockets, pass `inputSlot` (A / B0…) or `slotIndex`.
 */
export function socketWorld(
  node,
  type,
  orientation = GRAPH_ORIENTATIONS.HORIZONTAL,
  size = nodeSizeForLayout(node),
  opts = null
) {
  const o = normalizeOrientation(orientation);
  const slotIndex = (() => {
    // Body slot sockets only while a slotted Math node is in Full view.
    if (type !== 'input' || getMathView(node) !== MATH_VIEW.FULL) return null;
    if (Number.isFinite(opts?.slotIndex)) return opts.slotIndex;
    if (isSubstituteNode(node)) {
      const parsed = parseSlotId(opts?.inputSlot);
      if (!parsed) return null;
      return parsed.kind === 'A' ? 0 : parsed.index + 1;
    }
    if (isGraphNode(node)) {
      if (!isGraphSlotId(opts?.inputSlot)) return null;
      return parseGraphSlotId(opts.inputSlot);
    }
    return null;
  })();

  const slotTop = (index) =>
    isGraphNode(node)
      ? graphSocketOffsetY(node, index, { edges: opts?.edges, seriesBySlot: opts?.seriesBySlot })
      : substituteSlotOffsetY(index);

  const graphSlotY = (index) => {
    const slotId = isGraphSlotId(opts?.inputSlot) ? opts.inputSlot : null;
    const measured = slotId ? measureGraphSlotCenterFromNode(node.id, slotId) : null;
    if (measured != null) return node.y + measured;
    return node.y + TOP_BAR_HEIGHT + slotTop(index);
  };

  if (o === GRAPH_ORIENTATIONS.VERTICAL) {
    if (type === 'output') {
      return { x: node.x + size.width / 2, y: node.y + size.height };
    }
    if (slotIndex != null) {
      // Body-left slotted inputs even in vertical orientation.
      return {
        x: node.x,
        y: isGraphNode(node) ? graphSlotY(slotIndex) : node.y + TOP_BAR_HEIGHT + slotTop(slotIndex),
      };
    }
    return { x: node.x + size.width / 2, y: node.y };
  }

  if (type === 'output') {
    return { x: node.x + size.width, y: node.y + TOP_BAR_HEIGHT / 2 };
  }
  if (slotIndex != null) {
    return {
      x: node.x,
      y: isGraphNode(node) ? graphSlotY(slotIndex) : node.y + TOP_BAR_HEIGHT + slotTop(slotIndex),
    };
  }
  return { x: node.x, y: node.y + TOP_BAR_HEIGHT / 2 };
}

/** Cubic control points for a socket-to-socket edge (same coordinate space as inputs). */
export function bezierControls(
  x1,
  y1,
  x2,
  y2,
  reversed = false,
  orientation = GRAPH_ORIENTATIONS.HORIZONTAL,
  lateral = 0
) {
  const o = normalizeOrientation(orientation);
  // `reversed` means the path starts at an input socket (left/top) rather than an output.
  const startDir = reversed ? -1 : 1;
  const endDir = reversed ? 1 : -1;
  const lat = Number(lateral) || 0;

  if (o === GRAPH_ORIENTATIONS.VERTICAL) {
    const dist = Math.abs(y2 - y1);
    const dy = Math.max(60, dist * 0.5);
    const fan = lat * (dist < 160 ? 1.55 : 1.2);
    const against = (!reversed && y2 < y1) || (reversed && y2 > y1);
    if (against) {
      const dx = Math.max(50, dist * 0.35 + 40) + Math.abs(fan);
      return {
        x1,
        y1,
        cx1: x1 + dx + fan,
        cy1: y1 + startDir * dy,
        cx2: x2 + dx + fan,
        cy2: y2 + endDir * dy,
        x2,
        y2,
      };
    }
    return {
      x1,
      y1,
      cx1: x1 + fan,
      cy1: y1 + startDir * dy,
      cx2: x2 + fan,
      cy2: y2 + endDir * dy,
      x2,
      y2,
    };
  }

  const dist = Math.abs(x2 - x1);
  const dx = Math.max(60, dist * 0.5);
  // Amplify lateral fan near short spans so multi-input hubs stay readable.
  const fan = lat * (dist < 160 ? 1.55 : 1.2);
  const against = (!reversed && x2 < x1) || (reversed && x2 > x1);
  if (against) {
    // Keep socket exit/entry sides, but arc so the curve doesn’t look handle-reversed.
    const dy = Math.max(50, dist * 0.35 + 40) + Math.abs(fan);
    return {
      x1,
      y1,
      cx1: x1 + startDir * dx,
      cy1: y1 + dy + fan,
      cx2: x2 + endDir * dx,
      cy2: y2 + dy + fan,
      x2,
      y2,
    };
  }
  return {
    x1,
    y1,
    cx1: x1 + startDir * dx,
    cy1: y1 + fan,
    cx2: x2 + endDir * dx,
    cy2: y2 + fan,
    x2,
    y2,
  };
}

function formatBezierPath({ x1, y1, cx1, cy1, cx2, cy2, x2, y2 }) {
  return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}

export function bezierPath(
  x1,
  y1,
  x2,
  y2,
  reversed = false,
  orientation = GRAPH_ORIENTATIONS.HORIZONTAL,
  lateral = 0
) {
  return formatBezierPath(bezierControls(x1, y1, x2, y2, reversed, orientation, lateral));
}

/**
 * Build the cubic in world space, then map to screen — curve shape is zoom-invariant.
 * Used by the /dev edge-aware canvas; main app keeps screen-space beziers.
 */
export function bezierPathZoomStable(
  worldX1,
  worldY1,
  worldX2,
  worldY2,
  reversed = false,
  orientation = GRAPH_ORIENTATIONS.HORIZONTAL,
  lateral = 0,
  zoom = 1,
  pan = { x: 0, y: 0 }
) {
  const c = bezierControls(worldX1, worldY1, worldX2, worldY2, reversed, orientation, lateral);
  const z = zoom || 1;
  const px = pan?.x || 0;
  const py = pan?.y || 0;
  const mapX = (x) => x * z + px;
  const mapY = (y) => y * z + py;
  return formatBezierPath({
    x1: mapX(c.x1),
    y1: mapY(c.y1),
    cx1: mapX(c.cx1),
    cy1: mapY(c.cy1),
    cx2: mapX(c.cx2),
    cy2: mapY(c.cy2),
    x2: mapX(c.x2),
    y2: mapY(c.y2),
  });
}

export function connectedNodePositionAtSocket(
  point,
  fromType,
  orientation = GRAPH_ORIENTATIONS.HORIZONTAL,
  title = '',
  sourceNode = null
) {
  const o = normalizeOrientation(orientation);
  const size = nodeSizeForLayout(title);
  const sourceSize = sourceNode ? nodeSizeForLayout(sourceNode) : null;

  if (o === GRAPH_ORIENTATIONS.VERTICAL) {
    let x = point.x - size.width / 2;
    let y = fromType === 'output' ? point.y : point.y - size.height;
    if (sourceNode && sourceSize) {
      if (fromType === 'output') {
        y = Math.max(y, sourceNode.y + sourceSize.height + NODE_CLEARANCE);
      } else {
        y = Math.min(y, sourceNode.y - NODE_CLEARANCE - size.height);
      }
    }
    return { x, y };
  }

  let x = fromType === 'output' ? point.x : point.x - size.width;
  let y = point.y - TOP_BAR_HEIGHT / 2;
  if (sourceNode && sourceSize) {
    if (fromType === 'output') {
      x = Math.max(x, sourceNode.x + sourceSize.width + NODE_CLEARANCE);
    } else {
      x = Math.min(x, sourceNode.x - NODE_CLEARANCE - size.width);
    }
  }
  return { x, y };
}

/** World-space point at the centre of the visible canvas board. */
export function viewCenterWorld(pan, zoom, boardRect) {
  const left = boardRect?.left ?? 0;
  const top = boardRect?.top ?? 0;
  const width = boardRect?.width ?? (typeof window !== 'undefined' ? window.innerWidth : 0);
  const height = boardRect?.height ?? (typeof window !== 'undefined' ? window.innerHeight : 0);
  const z = zoom || 1;
  return {
    x: (width / 2 - (pan?.x || 0)) / z,
    y: (height / 2 - (pan?.y || 0)) / z,
  };
}

/**
 * Prefer (preferredX, preferredY); if that overlaps an existing node, return the
 * nearest free top-left on a spiral grid around that point.
 */
export function freeNodePositionNear(nodes, preferredX, preferredY, newNodeLike = '', padding = 24) {
  const size = nodeSizeForLayout(newNodeLike);
  const others = nodes || [];

  const overlaps = (x, y) =>
    others.some((node) => {
      const other = nodeSizeForLayout(node);
      return !(
        x + size.width + padding < node.x ||
        node.x + other.width + padding < x ||
        y + size.height + padding < node.y ||
        node.y + other.height + padding < y
      );
    });

  if (!overlaps(preferredX, preferredY)) {
    return { x: preferredX, y: preferredY };
  }

  const step = Math.max(48, Math.min(size.width, size.height) * 0.55);
  let best = null;
  let bestDist = Infinity;
  for (let ring = 1; ring <= 48; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dy = -ring; dy <= ring; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const x = preferredX + dx * step;
        const y = preferredY + dy * step;
        if (overlaps(x, y)) continue;
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          best = { x, y };
        }
      }
    }
    if (best) return best;
  }

  return { x: preferredX, y: preferredY };
}

/** Place a node off a socket, then stack along the cross-axis so it does not overlap existing nodes. */
export function connectedNodePositionAvoidingOverlap(
  nodes,
  sourceNode,
  fromType,
  orientation = GRAPH_ORIENTATIONS.HORIZONTAL,
  newNodeLike = ''
) {
  const o = normalizeOrientation(orientation);
  const size = nodeSizeForLayout(newNodeLike);
  const sourceSize = nodeSizeForLayout(sourceNode);
  const others = nodes || [];

  const overlaps = (x, y) =>
    others.some((node) => {
      const other = nodeSizeForLayout(node);
      return !(
        x + size.width + 24 < node.x ||
        node.x + other.width + 24 < x ||
        y + size.height + 24 < node.y ||
        node.y + other.height + 24 < y
      );
    });

  if (o === GRAPH_ORIENTATIONS.VERTICAL) {
    let x = sourceNode.x + (sourceSize.width - size.width) / 2;
    let y =
      fromType === 'output'
        ? sourceNode.y + sourceSize.height + NODE_CLEARANCE
        : sourceNode.y - NODE_CLEARANCE - size.height;
    while (overlaps(x, y)) x += Math.max(240, size.width + NODE_CLEARANCE);
    return { x, y };
  }

  let x =
    fromType === 'output'
      ? sourceNode.x + sourceSize.width + NODE_CLEARANCE
      : sourceNode.x - NODE_CLEARANCE - size.width;
  let y = sourceNode.y;
  while (overlaps(x, y)) y += Math.max(96, size.height + 24);
  return { x, y };
}

/** Push targets so each output→input edge keeps a clear forward gap (fixes backwards Math beziers). */
export function clearanceFixesForEdges(nodes, edges, orientation = GRAPH_ORIENTATIONS.HORIZONTAL) {
  const o = normalizeOrientation(orientation);
  const byId = new Map(nodes.map((node) => [node.id, { ...node }]));
  const fixes = new Map();

  const ordered = [...(edges || [])];
  // Multiple passes so chains of wide Math nodes separate cleanly.
  for (let pass = 0; pass < nodes.length; pass++) {
    let moved = false;
    ordered.forEach((edge) => {
      const sourceId = edge.fromType === 'output' ? edge.fromNode : edge.toNode;
      const targetId = edge.fromType === 'output' ? edge.toNode : edge.fromNode;
      const source = byId.get(sourceId);
      const target = byId.get(targetId);
      if (!source || !target) return;
      const sourceSize = nodeSizeForLayout(source);
      const targetSize = nodeSizeForLayout(target);

      if (o === GRAPH_ORIENTATIONS.VERTICAL) {
        const minY = source.y + sourceSize.height + NODE_CLEARANCE;
        if (target.y < minY) {
          target.y = minY;
          byId.set(targetId, target);
          fixes.set(targetId, { x: target.x, y: target.y });
          moved = true;
        }
        return;
      }

      const minX = source.x + sourceSize.width + NODE_CLEARANCE;
      if (target.x < minX) {
        target.x = minX;
        byId.set(targetId, target);
        fixes.set(targetId, { x: target.x, y: target.y });
        moved = true;
      }
    });
    if (!moved) break;
  }

  return [...fixes.entries()].map(([id, pos]) => ({ id, ...pos }));
}

export function nextChildGraphPosition(nodes, parentId, title = '', orientation = GRAPH_ORIENTATIONS.HORIZONTAL) {
  const o = normalizeOrientation(orientation);
  const parent = nodes.find((node) => node.id === parentId);
  const siblings = nodes.filter((node) => (node.parentId || null) === (parentId || null));
  const candidate = nodeSizeForLayout(title);

  if (o === GRAPH_ORIENTATIONS.VERTICAL) {
    const baseX = parent ? parent.x : 0;
    const baseY = parent ? parent.y + nodeHeightForLayout(parent) + 120 : 0;
    let x = baseX + Math.max(0, siblings.length) * 240;
    while (
      nodes.some((node) => {
        const size = nodeSizeForLayout(node);
        return Math.abs(node.x - x) < Math.max(candidate.width, size.width) + 24 &&
          Math.abs(node.y - baseY) < Math.max(candidate.height, size.height) + 64;
      })
    ) {
      x += 240;
    }
    return { x, y: baseY };
  }

  const baseX = parent ? parent.x + nodeWidthForTitle(parent.title) + 120 : 0;
  const baseY = parent ? parent.y : 0;
  let y = baseY + Math.max(0, siblings.length) * 96;
  while (
    nodes.some((node) => {
      const size = nodeSizeForLayout(node);
      return Math.abs(node.x - baseX) < Math.max(candidate.width, size.width) + 24 &&
        Math.abs(node.y - y) < Math.max(candidate.height, size.height) + 64;
    })
  ) {
    y += 96;
  }
  return { x: baseX, y };
}

export function layoutBranchByOrientation(nodes, rootId, origin, orientation = GRAPH_ORIENTATIONS.HORIZONTAL) {
  const o = normalizeOrientation(orientation);
  const byParent = new Map();
  nodes.forEach((node) => {
    const key = node.parentId || '';
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(node);
  });

  const updates = new Map([[rootId, origin]]);
  const walk = (id, crossStart) => {
    const kids = byParent.get(id) || [];
    kids.forEach((child, index) => {
      const parent = nodes.find((node) => node.id === id);
      const parentPos = updates.get(id) || origin;
      const pos = o === GRAPH_ORIENTATIONS.VERTICAL
        ? {
            x: crossStart + index * 240,
            y: parentPos.y + nodeHeightForLayout(parent) + 120,
          }
        : {
            x: parentPos.x + nodeWidthForTitle(parent?.title) + 120,
            y: crossStart + index * 96,
          };
      updates.set(child.id, pos);
      walk(child.id, o === GRAPH_ORIENTATIONS.VERTICAL ? pos.x : pos.y);
    });
  };
  walk(rootId, o === GRAPH_ORIENTATIONS.VERTICAL ? origin.x : origin.y);
  return nodes.map((node) => (updates.has(node.id) ? { ...node, ...updates.get(node.id) } : node));
}

export function autoOrganiseNodes(
  nodes,
  edges,
  orientation = GRAPH_ORIENTATIONS.HORIZONTAL,
  layoutSettings = {},
  centre = { x: 0, y: 0 },
  options = {}
) {
  if (!nodes.length) return nodes;

  const settings = normalizeLayoutSettings(layoutSettings);
  const graphOrientation = normalizeOrientation(orientation);
  const fixedIds = new Set(options.fixedIds || []);
  nodes.forEach((node) => {
    if (node.pinned) fixedIds.add(node.id);
  });

  return autoOrganiseGraph(nodes, edges, graphOrientation, settings, centre, {
    nodeSizeForLayout,
    fixedIds,
    preferredRootIds: options.preferredRootIds || [],
    fixComponentRoots: !!options.fixComponentRoots,
    edgeAwareLayout: !!options.edgeAwareLayout,
    edgeAwareMode: options.edgeAwareMode || null,
  }).nodes;
}

export function nodeLayoutRect(node) {
  const size = nodeSizeForLayout(node);
  return { minX: node.x, minY: node.y, maxX: node.x + size.width, maxY: node.y + size.height };
}

export function rectsIntersect(a, b) {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

export function autoOrganiseSelectedNodes(
  allNodes,
  allEdges,
  selectedIds,
  orientation = GRAPH_ORIENTATIONS.HORIZONTAL,
  layoutSettings = {},
  centre = { x: 0, y: 0 },
  options = {}
) {
  const idSet = new Set(selectedIds);
  const selected = allNodes.filter((n) => idSet.has(n.id));
  if (selected.length < 2) return allNodes;

  const internalEdges = allEdges.filter((e) => idSet.has(e.fromNode) && idSet.has(e.toNode));
  const arranged = autoOrganiseNodes(selected, internalEdges, orientation, layoutSettings, centre, {
    fixComponentRoots: true,
    preferredRootIds: selectedIds,
    edgeAwareLayout: !!options.edgeAwareLayout,
    edgeAwareMode: options.edgeAwareMode || null,
  });
  const posMap = new Map(arranged.map((n) => [n.id, { x: n.x, y: n.y }]));
  return allNodes.map((n) => (posMap.has(n.id) ? { ...n, ...posMap.get(n.id) } : n));
}

export function formatNodeId(num) {
  return String(num).padStart(3, '0');
}

export function maxNumericNodeId(nodes) {
  let max = 0;
  for (const node of nodes) {
    const match = String(node.id).match(/^0*(\d+)$/);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max;
}

export function nextNumericNodeId(nodes) {
  return formatNodeId(maxNumericNodeId(nodes) + 1);
}

export function allocateNumericNodeIds(nodes, count) {
  let next = maxNumericNodeId(nodes);
  const ids = [];
  for (let i = 0; i < count; i += 1) {
    next += 1;
    ids.push(formatNodeId(next));
  }
  return ids;
}

export function migrateWorkspaceNodeIds(workspace) {
  const nodes = workspace.nodes || [];
  const orientation = normalizeOrientation(workspace.orientation);
  const layoutOnOrientationChange = normalizeLayoutOnOrientationChange(workspace.layoutOnOrientationChange);
  const layoutSettings = normalizeLayoutSettings(workspace.layoutSettings);
  const withKinds = (list) =>
    list.map((node) => {
      const kind = normalizeNodeKind(node.kind);
      const next = { ...node, kind };
      if (kind === 'expression' && node.expr == null) next.expr = '';
      // Collapse legacy Equation kind; keep text so role can be re-derived.
      if (node.kind === 'equation') {
        next.kind = 'expression';
        if (next.expr == null) next.expr = '';
        if (isDefaultExprEqTitle(next.title) || next.title === 'Equation') {
          // Title will refresh on edit; keep Equation if content looks like one.
          const raw = String(next.expr || '');
          next.title = raw.includes('=') ? 'Equation' : 'Expression/Equation';
        }
      }
      if (kind === 'substitute') {
        const texts = normalizeSubstituteTexts(next);
        if (next.subA == null) next.subA = texts.subA;
        if (!Array.isArray(next.subB)) next.subB = texts.subB;
      }
      if (kind === 'graph') {
        if (next.xMin == null) next.xMin = '-10';
        if (next.xMax == null) next.xMax = '10';
        if (!Array.isArray(next.graphExprs)) next.graphExprs = normalizeGraphExprs(next);
      }
      if (isMathNode(next)) {
        const view = getMathView(next);
        next.mathView = view;
        next.collapsed = view === MATH_VIEW.COLLAPSED;
      }
      if (node.mode == null && node.field == null) return next;
      return next;
    });

  const finish = (list, edges) => {
    let nextNodes = withKinds(list);
    let nextEdges = edges || [];
    nextNodes = nextNodes.map((node) => {
      if (isSubstituteNode(node)) {
        const migrated = migrateSubstituteEdges(node, nextEdges);
        nextEdges = migrated.edges;
        return migrated.nodePatch ? { ...node, ...migrated.nodePatch } : node;
      }
      if (isGraphNode(node)) {
        const migrated = migrateGraphEdges(node, nextEdges);
        nextEdges = migrated.edges;
        return migrated.nodePatch ? { ...node, ...migrated.nodePatch } : node;
      }
      return node;
    });
    return {
      ...workspace,
      orientation,
      layoutOnOrientationChange,
      layoutSettings,
      nodes: nextNodes,
      edges: nextEdges,
    };
  };

  if (!nodes.length || nodes.every((node) => /^0*\d+$/.test(node.id))) {
    return finish(nodes, workspace.edges || []);
  }
  const idMap = new Map();
  const migratedNodes = nodes.map((node, index) => {
    const newId = formatNodeId(index + 1);
    idMap.set(node.id, newId);
    return { ...node, id: newId };
  });
  const migratedEdges = (workspace.edges || []).map((edge) => ({
    ...edge,
    fromNode: idMap.get(edge.fromNode) ?? edge.fromNode,
    toNode: idMap.get(edge.toNode) ?? edge.toNode,
  }));
  return finish(migratedNodes, migratedEdges);
}
