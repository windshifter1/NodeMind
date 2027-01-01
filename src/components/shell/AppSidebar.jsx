import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  FolderPlus,
  PanelLeft,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { PRODUCT_NAME } from '@/lib/brand';
import WorkspaceIcon from '@/components/shell/WorkspaceIcon';
import { emitTutorial } from '@/lib/tutorialEvents';
import {
  CanvasSearchField,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  IconButton,
  TreeFolder,
  TreeItem,
  TreeList,
  TreeView,
} from '@/ui';
import {
  ancestorIds,
  buildCanvasTree,
  filterCanvasTree,
} from '@/lib/canvasTree';

function PushSidebarSearchToggle({ searchOpen, onToggle }) {
  return (
    <button
      type="button"
      className="nm-sidebar__search-btn"
      title={searchOpen ? 'Close search' : 'Search canvases'}
      aria-label={searchOpen ? 'Close search' : 'Search canvases'}
      aria-expanded={searchOpen}
      onClick={onToggle}
    >
      {searchOpen ? <X size={18} strokeWidth={2} /> : <Search size={18} strokeWidth={2} />}
    </button>
  );
}

function PushSidebarNew({ onClick }) {
  return (
    <button
      type="button"
      data-onboarding="workspace-create"
      title="New canvas"
      className="nm-sidebar__new nm-sidebar__new--solid"
      onClick={onClick}
    >
      <Plus size={18} strokeWidth={2.25} />
      <span>New canvas</span>
    </button>
  );
}

function PushSidebarSettingsOrb({ onClick }) {
  return (
    <IconButton
      title="Settings"
      orb
      data-onboarding="toolbar-settings"
      className="nm-sidebar__settings-orb nm-mobile__chrome"
      onClick={onClick}
      icon={<Settings size={18} strokeWidth={2} />}
    />
  );
}

function BrandMark({ className = '' }) {
  return (
    <svg
      className={className || undefined}
      width="26"
      height="26"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path d="M16 6v9.5M16 15.5 8 24M16 15.5l8 8.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="5.5" r="2.25" fill="currentColor" />
      <circle cx="7.6" cy="24.6" r="2.25" fill="currentColor" />
      <circle cx="24.4" cy="24.6" r="2.25" fill="currentColor" />
    </svg>
  );
}

function CanvasTreeItems({ nodes, openIds, onToggle, drag, exitingIds }) {
  return nodes.map((node) => {
    const dragProps = {
      draggable: true,
      onDragStart: (event) => drag.onDragStart(event, node.id),
      onDragOver: (event) => drag.onDragOver(event, node.id),
      onDrop: (event) => drag.onDrop(event, node.id),
    };
    if (node.kind === 'folder') {
      return (
        <TreeFolder
          key={node.id}
          id={node.id}
          label={node.name}
          expanded={openIds.includes(node.id)}
          onExpandedChange={(nextOpen) => onToggle(node.id, nextOpen)}
          exiting={exitingIds.includes(node.id)}
          {...dragProps}
        >
          <CanvasTreeItems
            nodes={node.children || []}
            openIds={openIds}
            onToggle={onToggle}
            drag={drag}
            exitingIds={exitingIds}
          />
        </TreeFolder>
      );
    }
    const kids = node.children || [];
    return (
      <TreeItem
        key={node.id}
        id={node.id}
        label={node.name}
        icon={<WorkspaceIcon icon={node.icon} colour={node.colour} size={16} strokeWidth={2} />}
        expanded={kids.length ? openIds.includes(node.id) : undefined}
        onExpandedChange={kids.length ? (nextOpen) => onToggle(node.id, nextOpen) : undefined}
        exiting={exitingIds.includes(node.id)}
        {...dragProps}
      >
        {kids.length ? (
          <CanvasTreeItems nodes={kids} openIds={openIds} onToggle={onToggle} drag={drag} exitingIds={exitingIds} />
        ) : null}
      </TreeItem>
    );
  });
}

function collectOpenIds(nodes, into = []) {
  for (const node of nodes) {
    if (node.kind === 'folder' || (node.children && node.children.length)) into.push(node.id);
    if (node.children?.length) collectOpenIds(node.children, into);
  }
  return into;
}

function resolveSidebarMenuTarget(event, folders) {
  const row = event.target.closest?.('[data-tree-id]');
  if (row) {
    const id = row.getAttribute('data-tree-id');
    if (folders.some((folder) => folder.id === id)) return { kind: 'folder', id };
    return { kind: 'canvas', id };
  }
  const rail = event.target.closest?.('[data-sidebar-canvas]');
  if (rail) return { kind: 'canvas', id: rail.getAttribute('data-sidebar-canvas') };
  if (event.target.closest?.('button, a, input, textarea, select, [role="button"]')) return null;
  return { kind: 'sidebar' };
}

function SidebarMenuItem({ icon: Icon, label, onClick }) {
  return (
    <ContextMenuItem onClick={onClick}>
      {Icon ? <Icon size={15} strokeWidth={2} /> : null}
      <span className="nm-context-menu__label">{label}</span>
    </ContextMenuItem>
  );
}

export default function AppSidebar({
  workspaces = [],
  folders = [],
  activeId,
  collapsed = false,
  overlay = false,
  push = false,
  open = true,
  onToggleCollapsed,
  onClose,
  onSelect,
  onCreate,
  onCreateFolder,
  onMoveItem,
  onOpenSettings,
  onOpenCanvasSettings,
  onDeleteFolder,
  onDeleteWorkspace,
  exitingIds = [],
}) {
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [openIds, setOpenIds] = useState([]);
  const [sidebarMenu, setSidebarMenu] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarMenuRef = useRef(null);
  const menuPointRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [railPhase, setRailPhase] = useState(() => (collapsed ? 'closed' : 'open'));
  const [textIn, setTextIn] = useState(false);
  const railCollapsedRef = useRef(collapsed);
  const searchInputRef = useRef(null);
  const dragIdRef = useRef(null);
  const isDrawer = overlay || push;

  useEffect(() => {
    const end = () => {
      dragIdRef.current = null;
      setDragging(false);
    };
    window.addEventListener('dragend', end);
    return () => window.removeEventListener('dragend', end);
  }, []);

  useEffect(() => {
    if (!isDrawer || !open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDrawer, open, onClose]);

  useEffect(() => {
    if (!open) {
      setSearchOpen(false);
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    if (!searchOpen) {
      searchInputRef.current?.blur();
      return undefined;
    }
    const id = window.setTimeout(() => {
      const el = searchInputRef.current;
      el?.focus();
      el?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    }, 80);
    return () => window.clearTimeout(id);
  }, [searchOpen]);

  useEffect(() => {
    if (!push || !searchOpen) return undefined;
    const vv = window.visualViewport;
    const onVv = () => {
      searchInputRef.current?.scrollIntoView?.({ block: 'nearest' });
    };
    vv?.addEventListener('resize', onVv);
    vv?.addEventListener('scroll', onVv);
    return () => {
      vv?.removeEventListener('resize', onVv);
      vv?.removeEventListener('scroll', onVv);
    };
  }, [push, searchOpen]);

  useEffect(() => {
    const parents = ancestorIds(activeId, workspaces, folders);
    if (!parents.length) return;
    setOpenIds((prev) => {
      const next = new Set(prev);
      parents.forEach((id) => next.add(id));
      return next.size === prev.length ? prev : [...next];
    });
  }, [activeId, workspaces, folders]);

  useEffect(() => {
    const wasCollapsed = railCollapsedRef.current;
    railCollapsedRef.current = collapsed;
    if (isDrawer) {
      setRailPhase('open');
      setTextIn(false);
      return undefined;
    }
    if (wasCollapsed === collapsed) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (collapsed) {
      setTextIn(false);
      if (reduce) {
        setRailPhase('closed');
        return undefined;
      }
      setRailPhase('closing');
      const id = window.setTimeout(() => setRailPhase('closed'), 260);
      return () => window.clearTimeout(id);
    }
    if (reduce) {
      setRailPhase('open');
      return undefined;
    }
    setRailPhase('opening');
    const id = window.setTimeout(() => {
      setRailPhase('open');
      setTextIn(true);
    }, 160);
    const clear = window.setTimeout(() => setTextIn(false), 420);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(clear);
    };
  }, [collapsed, isDrawer]);

  const railCollapsed = !isDrawer && (railPhase === 'closed' || railPhase === 'opening');
  const railNarrow = !isDrawer && railPhase !== 'open';
  const tree = useMemo(() => buildCanvasTree(workspaces, folders), [workspaces, folders]);
  const activeWorkspace = workspaces.find((workspace) => workspace.id === activeId);
  const railParentId = activeWorkspace?.parentId || null;
  const railWorkspaces = workspaces.filter((workspace) => (workspace.parentId || null) === railParentId);
  const filteredTree = useMemo(() => filterCanvasTree(tree, query), [tree, query]);
  const visibleOpenIds = query.trim() ? collectOpenIds(filteredTree) : openIds;

  const closeIfDrawer = () => {
    if (isDrawer) onClose?.();
  };

  const drag = {
    onDragStart: (event, id) => {
      dragIdRef.current = id;
      setDragging(true);
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
    },
    onDragOver: (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    },
    onDrop: (event, parentId) => {
      event.preventDefault();
      event.stopPropagation();
      const id = dragIdRef.current || event.dataTransfer.getData('text/plain');
      dragIdRef.current = null;
      setDragging(false);
      if (!id || id === parentId) return;
      onMoveItem?.(id, parentId);
      setOpenIds((prev) => (prev.includes(parentId) ? prev : [...prev, parentId]));
    },
  };

  const selectCanvas = (id) => {
    if (id !== activeId) emitTutorial('workspace.switch');
    onSelect?.(id);
    closeIfDrawer();
  };

  const expandParent = (id) => {
    if (!id) return;
    setOpenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const rememberMenuPoint = (event) => {
    const touch = event.touches?.[0] || event.changedTouches?.[0];
    menuPointRef.current = {
      x: touch ? touch.clientX : event.clientX,
      y: touch ? touch.clientY : event.clientY,
    };
  };

  const onSidebarContextMenuCapture = (event) => {
    rememberMenuPoint(event);
    const next = resolveSidebarMenuTarget(event, folders);
    sidebarMenuRef.current = next;
    setSidebarMenu(next);
    if (!next) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const handleMenuOpenChange = (next) => {
    if (next && !sidebarMenuRef.current) {
      const point = menuPointRef.current;
      const hit = point ? document.elementFromPoint(point.x, point.y) : null;
      const resolved = hit ? resolveSidebarMenuTarget({ target: hit }, folders) : null;
      if (!resolved) {
        setMenuOpen(false);
        return;
      }
      sidebarMenuRef.current = resolved;
      setSidebarMenu(resolved);
    }
    setMenuOpen(next);
    if (!next) {
      sidebarMenuRef.current = null;
      setSidebarMenu(null);
    }
  };

  const createChildFolder = (parentId) => {
    expandParent(parentId);
    onCreateFolder?.(parentId);
    closeIfDrawer();
  };

  const createChildCanvas = (parentId) => {
    expandParent(parentId);
    onCreate?.(parentId);
    closeIfDrawer();
  };

  return (
    <>
      {overlay ? (
        <button
          type="button"
          className={`nm-sidebar-backdrop ${open ? 'is-open' : ''}`}
          aria-label="Close sidebar"
          tabIndex={open ? 0 : -1}
          onClick={onClose}
        />
      ) : null}
      <ContextMenu open={menuOpen} onOpenChange={handleMenuOpenChange}>
      <ContextMenuTrigger
        render={
          <aside
            className={`nm-sidebar ${railNarrow ? 'nm-sidebar--narrow' : ''} ${railCollapsed ? 'nm-sidebar--collapsed' : ''} ${!isDrawer ? `nm-sidebar--${railPhase}` : ''} ${textIn ? 'nm-sidebar--text-in' : ''} ${overlay ? 'nm-sidebar--overlay' : ''} ${push ? 'nm-sidebar--push' : ''} ${isDrawer && open ? 'is-open' : ''}`}
            data-onboarding="workspace-bar"
            aria-label="Sidebar"
            aria-hidden={isDrawer && !open ? true : undefined}
            onContextMenuCapture={onSidebarContextMenuCapture}
            onPointerDownCapture={rememberMenuPoint}
            onTouchStartCapture={rememberMenuPoint}
          />
        }
      >
        {push ? (
          <div className="nm-sidebar__hero">
            <div className="nm-sidebar__product-lockup">
              <BrandMark className="nm-sidebar__brand-mark" />
              <h1 className="nm-sidebar__product" aria-label={PRODUCT_NAME}>
                Noded
              </h1>
            </div>
            <PushSidebarSearchToggle
              searchOpen={searchOpen}
              onToggle={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setQuery('');
              }}
            />
          </div>
        ) : (
          <div className="nm-sidebar__top">
            <div className="nm-sidebar__brand" title={PRODUCT_NAME}>
              <BrandMark />
              <span>{PRODUCT_NAME}</span>
            </div>
            <button
              type="button"
              className="nm-sidebar__iconbtn"
              title={overlay ? 'Close sidebar' : railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={overlay ? onClose : onToggleCollapsed}
            >
              {overlay || !railCollapsed ? <PanelLeftClose size={16} strokeWidth={2} /> : <PanelLeft size={16} strokeWidth={2} />}
            </button>
          </div>
        )}

        {push ? (
          <div className={`nm-sidebar__search-slot ${searchOpen ? 'is-open' : ''}`}>
            <div className="nm-sidebar__search-slot-inner">
              <CanvasSearchField
                inputRef={searchInputRef}
                className="nm-sidebar__mobile-search"
                placeholder="Search canvases"
                aria-label="Search canvases"
                value={query}
                onChange={setQuery}
                showCancelButton
                autoFocus={searchOpen}
                onCancel={() => {
                  setQuery('');
                  setSearchOpen(false);
                }}
              />
            </div>
          </div>
        ) : null}

        {push ? null : <div className="nm-sidebar__label">Canvases</div>}
        <div
          className="nm-sidebar__nav"
          aria-label="Canvases"
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={(event) => {
            if (event.target !== event.currentTarget) return;
            event.preventDefault();
            const id = dragIdRef.current || event.dataTransfer.getData('text/plain');
            dragIdRef.current = null;
            setDragging(false);
            if (id) onMoveItem?.(id, null);
          }}
        >
          {railCollapsed ? (
            railWorkspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                data-sidebar-canvas={ws.id}
                className={`nm-sidebar__item ${ws.id === activeId ? 'nm-sidebar__item--on' : ''}${exitingIds.includes(ws.id) ? ' is-exiting' : ''}`}
                title={ws.name}
                onClick={() => selectCanvas(ws.id)}
              >
                <WorkspaceIcon icon={ws.icon} colour={ws.colour} size={16} strokeWidth={2} />
                <span>{ws.name}</span>
              </button>
            ))
          ) : (
            <>
            {dragging ? (
              <div
                className="nm-sidebar__root-drop"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const id = dragIdRef.current || event.dataTransfer.getData('text/plain');
                  dragIdRef.current = null;
                  setDragging(false);
                  if (id) onMoveItem?.(id, null);
                }}
              >
                Drop here to move to the top level
              </div>
            ) : null}
            <TreeView
              className="nm-sidebar__tree"
              variant="line"
              selectedId={activeId}
              aria-label="Canvases"
              onSelect={(id) => {
                if (folders.some((folder) => folder.id === id)) return;
                selectCanvas(id);
              }}
            >
              <TreeList>
                <CanvasTreeItems
                  nodes={filteredTree}
                  openIds={visibleOpenIds}
                  onToggle={(id, nextOpen) => {
                    setOpenIds((prev) => {
                      const next = new Set(prev);
                      if (nextOpen) next.add(id);
                      else next.delete(id);
                      return [...next];
                    });
                  }}
                  drag={drag}
                  exitingIds={exitingIds}
                />
              </TreeList>
            </TreeView>
            </>
          )}
        </div>

        {push ? (
          <div className="nm-sidebar__dock">
            <PushSidebarNew
              onClick={() => {
                onCreate?.();
                closeIfDrawer();
              }}
            />
            <IconButton
              title="New folder"
              orb
              className="nm-sidebar__settings-orb nm-mobile__chrome"
              onClick={() => {
                onCreateFolder?.();
                closeIfDrawer();
              }}
              icon={<FolderPlus size={18} strokeWidth={2} />}
            />
            <PushSidebarSettingsOrb
              onClick={() => {
                onOpenSettings?.();
                emitTutorial('toolbar.settings.open');
                closeIfDrawer();
              }}
            />
          </div>
        ) : (
          <>
            <div className="nm-sidebar__actions">
              <button
                type="button"
                className="nm-sidebar__item"
                data-onboarding="workspace-create"
                title="New canvas"
                onClick={() => {
                  onCreate?.();
                  closeIfDrawer();
                }}
              >
                <Plus size={16} strokeWidth={2} />
                <span>New canvas</span>
              </button>
              <button
                type="button"
                className="nm-sidebar__item"
                title="New folder"
                onClick={() => {
                  onCreateFolder?.();
                  closeIfDrawer();
                }}
              >
                <FolderPlus size={16} strokeWidth={2} />
                <span>New folder</span>
              </button>
            </div>

            <div className="nm-sidebar__foot">
              <button
                type="button"
                className="nm-sidebar__item"
                data-onboarding="toolbar-settings"
                title="Settings"
                onClick={() => {
                  onOpenSettings?.();
                  emitTutorial('toolbar.settings.open');
                  closeIfDrawer();
                }}
              >
                <Settings size={16} strokeWidth={2} />
                <span>Settings</span>
              </button>
            </div>
          </>
        )}
      </ContextMenuTrigger>
      <ContextMenuContent side="bottom" align="start" sideOffset={2} alignOffset={0}>
        {sidebarMenu?.kind === 'folder' ? (
          <>
            <SidebarMenuItem
              icon={FolderPlus}
              label="New child folder"
              onClick={() => createChildFolder(sidebarMenu.id)}
            />
            <SidebarMenuItem
              icon={Plus}
              label="New child canvas"
              onClick={() => createChildCanvas(sidebarMenu.id)}
            />
            <SidebarMenuItem
              icon={Trash2}
              label="Delete"
              onClick={() => onDeleteFolder?.(sidebarMenu.id)}
            />
          </>
        ) : null}
        {sidebarMenu?.kind === 'canvas' ? (
          <>
            <SidebarMenuItem
              icon={Settings}
              label="Canvas settings"
              onClick={() => {
                onOpenCanvasSettings?.(sidebarMenu.id);
                closeIfDrawer();
              }}
            />
            <SidebarMenuItem
              icon={FolderPlus}
              label="New child folder"
              onClick={() => createChildFolder(sidebarMenu.id)}
            />
            <SidebarMenuItem
              icon={Plus}
              label="New child canvas"
              onClick={() => createChildCanvas(sidebarMenu.id)}
            />
            <SidebarMenuItem
              icon={Trash2}
              label="Delete"
              onClick={() => {
                const workspace = workspaces.find((item) => item.id === sidebarMenu.id);
                if (workspace) onDeleteWorkspace?.(workspace);
              }}
            />
          </>
        ) : null}
        {sidebarMenu?.kind === 'sidebar' ? (
          <>
            <SidebarMenuItem
              icon={FolderPlus}
              label="New folder"
              onClick={() => {
                onCreateFolder?.();
                closeIfDrawer();
              }}
            />
            <SidebarMenuItem
              icon={Plus}
              label="New canvas"
              onClick={() => {
                onCreate?.();
                closeIfDrawer();
              }}
            />
            <SidebarMenuItem
              icon={ChevronsUpDown}
              label="Expand all"
              onClick={() => setOpenIds(collectOpenIds(tree))}
            />
            <SidebarMenuItem
              icon={ChevronsDownUp}
              label="Collapse all"
              onClick={() => setOpenIds([])}
            />
          </>
        ) : null}
      </ContextMenuContent>
      </ContextMenu>
    </>
  );
}
