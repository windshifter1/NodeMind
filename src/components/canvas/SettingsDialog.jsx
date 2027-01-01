import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  Eye,
  Monitor,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Upload,
} from 'lucide-react';
import { descendantIds } from '@/lib/canvasTree';
import { BranchedMenu, GlideSelect, HoldButton, JellyRadio, SquishSwitch } from '@/react-bits';
import {
  readOnboardingReplayPending,
  setOnboardingCompleted,
  setOnboardingReplayPending,
} from '@/lib/onboarding';
import { emitTutorial } from '@/lib/tutorialEvents';
import { estimateStorage, formatBytes } from '@/lib/workspaceStore';
import {
  SettingsDialogBody,
  SettingsDialogFrame,
  SettingsNavSearch,
  SettingsPage,
  SettingsRow,
  SettingsSection,
} from '@/components/settings/SettingsChrome';

const SELECT_THEME = {
  size: 'sm',
  align: 'right',
  menuWidth: 220,
  surfaceColor: 'var(--nm-input)',
  highlightColor: 'var(--nm-hover-strong)',
  textColor: 'var(--nm-text)',
  accentColor: 'var(--nm-accent)',
};

function SettingsChoice({ options, value, onChange, ariaLabel }) {
  return (
    <div className="nm-settings-choice">
      <JellyRadio
        items={options.map((option) => ({
          value: option.value,
          label: option.label,
          icon: option.icon ? <option.icon size={14} strokeWidth={2} /> : null,
        }))}
        value={value}
        onChange={onChange}
        size="sm"
        ariaLabel={ariaLabel}
        chipColor="var(--nm-option)"
        activeColor="var(--nm-accent)"
        textColor="var(--nm-text)"
        activeTextColor="var(--nm-accent-ink)"
      />
    </div>
  );
}

function SettingsSelect({ value, onChange, options, ariaLabel }) {
  return (
    <GlideSelect
      {...SELECT_THEME}
      value={value}
      onChange={onChange}
      options={options}
      ariaLabel={ariaLabel}
    />
  );
}

function parentChoices(id, workspaces, folders) {
  const blocked = new Set([id, ...descendantIds(id, workspaces, folders)]);
  return [
    ...folders.filter((folder) => !blocked.has(folder.id)).map((folder) => ({ id: folder.id, label: folder.name })),
    ...workspaces.filter((ws) => !blocked.has(ws.id)).map((ws) => ({ id: ws.id, label: ws.name })),
  ];
}

const REPLAY_HELP =
  'Resets the first-run flag. After the tour shows again, this option turns itself off automatically.';

const NAV = [
  { id: 'style', label: 'Appearance', icon: Sun, group: 'Preferences' },
  { id: 'a11y', label: 'Accessibility', icon: Eye, group: 'Preferences' },
  { id: 'workspace', label: 'Canvas settings', icon: SlidersHorizontal, group: 'Workspace' },
  { id: 'data', label: 'Data & backup', icon: Database, group: 'Workspace' },
  { id: 'help', label: 'Help', icon: RotateCcw, group: 'Workspace' },
  { id: 'danger', label: 'Danger zone', icon: AlertTriangle, group: 'Workspace', danger: true },
];

export default function SettingsDialog({
  open,
  onClose,
  nodeTheme,
  onThemeChange,
  density = 'default',
  onDensityChange,
  a11yFont = 'default',
  onA11yFontChange,
  a11yContrast = 'default',
  onA11yContrastChange,
  workspaceCount = 1,
  workspaces = [],
  folders = [],
  activeWorkspaceId = '',
  onEditWorkspace,
  onDeleteWorkspace,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onMoveItem,
  onDeleteAllWorkspaces,
  persistStatus = {},
  onExportAll,
  onImportBackup,
  deviceName = '',
  onDeviceNameChange,
  onOpenVault,
  initialSection = '',
  initialManagedId = '',
}) {
  const [section, setSection] = useState('style');
  const [navQuery, setNavQuery] = useState('');
  const [openSections, setOpenSections] = useState([0, 1]);
  const [replayPending, setReplayPending] = useState(() => readOnboardingReplayPending());
  const [managedId, setManagedId] = useState(activeWorkspaceId);
  const [folderName, setFolderName] = useState('');
  const [estimate, setEstimate] = useState(null);
  const backupInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setReplayPending(readOnboardingReplayPending());
    setNavQuery('');
    if (initialSection) setSection(initialSection);
    setManagedId(initialManagedId || activeWorkspaceId);
  }, [open, activeWorkspaceId, initialSection, initialManagedId]);

  useEffect(() => {
    if (!open || section !== 'data') return undefined;
    let cancelled = false;
    estimateStorage().then((next) => {
      if (!cancelled) setEstimate(next);
    });
    return () => {
      cancelled = true;
    };
  }, [open, section, persistStatus.lastSavedAt, persistStatus.lastError]);

  const filteredNav = useMemo(() => {
    const q = navQuery.trim().toLowerCase();
    if (!q) return NAV;
    return NAV.filter((item) => item.label.toLowerCase().includes(q));
  }, [navQuery]);

  const navGroups = useMemo(() => {
    const map = new Map();
    filteredNav.forEach((item) => {
      const g = item.group || 'General';
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(item);
    });
    return [...map.entries()];
  }, [filteredNav]);

  const menuItems = useMemo(
    () =>
      navGroups.map(([group, items]) => ({
        label: group,
        children: items.map((item) => ({
          value: item.id,
          label: item.label,
          icon: <item.icon size={16} strokeWidth={2} />,
          danger: item.danger,
          onboarding: item.id === 'help' ? 'settings-help' : undefined,
        })),
      })),
    [navGroups],
  );

  useEffect(() => {
    setOpenSections(navGroups.map((_, index) => index));
  }, [navQuery, navGroups]);

  if (!open) return null;

  const wipeLabel = workspaceCount === 1 ? '1 canvas' : `${workspaceCount} canvases`;

  const setReplay = (enabled) => {
    setReplayPending(enabled);
    setOnboardingReplayPending(enabled);
    if (enabled) setOnboardingCompleted(false);
  };

  const themeOptions = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <SettingsDialogFrame open onClose={onClose}>
      <SettingsDialogBody
        sidebar={
          <>
            <SettingsNavSearch value={navQuery} onChange={setNavQuery} />
            <BranchedMenu
              items={menuItems}
              active={section}
              open={openSections}
              onSelect={(value) => {
                setSection(value);
                if (value === 'help') emitTutorial('settings.replay.find');
              }}
              onToggle={(index, isOpen) => {
                setOpenSections((prev) =>
                  isOpen ? [...new Set([...prev, index])] : prev.filter((item) => item !== index),
                );
              }}
              color="var(--nm-chrome-ink)"
              accentColor="var(--nm-branch-line)"
              lineColor="color-mix(in srgb, var(--nm-chrome-ink) 32%, transparent)"
              width={216}
              fontSize={13}
            />
          </>
        }
      >
        {section === 'style' && (
          <SettingsPage
            title="Appearance"
            description="Choose how Noded looks and how dense the chrome feels around your canvas."
          >
            <SettingsSection title="Theme">
              <SettingsRow
                label="Color mode"
                description="Light is the default. System follows this device."
              >
                <div data-onboarding="settings-theme">
                  <SettingsChoice
                    options={themeOptions}
                    value={nodeTheme}
                    ariaLabel="Color mode"
                    onChange={(value) => {
                      if (value !== nodeTheme) emitTutorial('settings.theme');
                      onThemeChange(value);
                    }}
                  />
                </div>
              </SettingsRow>
              <SettingsRow label="Density" description="Compact tightens toolbars, sidebar, and panels.">
                <SettingsChoice
                  options={[
                    { value: 'default', label: 'Default' },
                    { value: 'compact', label: 'Compact' },
                  ]}
                  value={density}
                  onChange={onDensityChange}
                  ariaLabel="Density"
                />
              </SettingsRow>
            </SettingsSection>
          </SettingsPage>
        )}

        {section === 'a11y' && (
          <SettingsPage
            title="Accessibility"
            description="Type size and contrast apply on this device and persist locally."
          >
            <SettingsSection>
              <SettingsRow label="Font size" description="Scales chrome, dialogs, and node text.">
                <SettingsChoice
                  options={[
                    { value: 'default', label: 'Default' },
                    { value: 'large', label: 'Large' },
                    { value: 'xl', label: 'Extra large' },
                  ]}
                  value={a11yFont}
                  onChange={onA11yFontChange}
                  ariaLabel="Font size"
                />
              </SettingsRow>
              <SettingsRow
                label="Contrast"
                description="High contrast strengthens text, borders, and the canvas grid."
              >
                <SettingsChoice
                  options={[
                    { value: 'default', label: 'Default' },
                    { value: 'high', label: 'High' },
                  ]}
                  value={a11yContrast}
                  onChange={onA11yContrastChange}
                  ariaLabel="Contrast"
                />
              </SettingsRow>
            </SettingsSection>
          </SettingsPage>
        )}

        {section === 'workspace' && (
          <SettingsPage
            title="Canvas settings"
            description="Edit or delete a canvas, and arrange canvases and folders."
          >
            <SettingsSection title="Canvas">
              <SettingsRow label="Canvas" description="Choose which canvas to edit or delete.">
                <SettingsSelect
                  ariaLabel="Canvas"
                  value={workspaces.some((ws) => ws.id === managedId) ? managedId : activeWorkspaceId}
                  onChange={setManagedId}
                  options={workspaces.map((ws) => ({ value: ws.id, label: ws.name }))}
                />
              </SettingsRow>
              <SettingsRow label="Edit canvas" description="Name, colour, icon, and layout.">
                <button
                  type="button"
                  data-onboarding="workspace-edit"
                  className="nm-settings-segmented__btn"
                  onClick={() => {
                    const id = workspaces.some((ws) => ws.id === managedId) ? managedId : activeWorkspaceId;
                    onEditWorkspace?.(id);
                    emitTutorial('workspace.edit.open');
                  }}
                >
                  Edit canvas
                </button>
              </SettingsRow>
              <SettingsRow label="Delete canvas" description="Removes the canvas and its nodes.">
                <button
                  type="button"
                  className="nm-settings-segmented__btn"
                  onClick={() => {
                    const ws = workspaces.find((item) => item.id === managedId) || workspaces.find((item) => item.id === activeWorkspaceId);
                    if (ws) onDeleteWorkspace?.(ws);
                  }}
                >
                  Delete canvas
                </button>
              </SettingsRow>
            </SettingsSection>

            <SettingsSection title="Folders">
              <SettingsRow label="New folder" description="Folders group canvases and other folders. They use a bold name and no icon.">
                <div className="flex gap-2">
                  <input
                    className="nm-settings-input"
                    value={folderName}
                    placeholder="Folder name"
                    onChange={(e) => setFolderName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="nm-settings-segmented__btn"
                    onClick={() => {
                      onCreateFolder?.(folderName.trim() || 'Folder');
                      setFolderName('');
                    }}
                  >
                    Create
                  </button>
                </div>
              </SettingsRow>
              {folders.map((folder) => (
                <SettingsRow key={folder.id} label={folder.name} description="Rename, nest, or remove this folder. Canvases inside move up a level.">
                  <div className="flex flex-col gap-2">
                    <input
                      className="nm-settings-input"
                      defaultValue={folder.name}
                      aria-label={`Rename ${folder.name}`}
                      onBlur={(e) => {
                        const next = e.target.value.trim();
                        if (next && next !== folder.name) onRenameFolder?.(folder.id, next);
                      }}
                    />
                    <SettingsSelect
                      ariaLabel={`Parent of ${folder.name}`}
                      value={folder.parentId || ''}
                      onChange={(value) => onMoveItem?.(folder.id, value || null)}
                      options={[
                        { value: '', label: 'Top level' },
                        ...parentChoices(folder.id, workspaces, folders).map((choice) => ({
                          value: choice.id,
                          label: choice.label,
                        })),
                      ]}
                    />
                    <button
                      type="button"
                      className="nm-settings-segmented__btn"
                      onClick={() => onDeleteFolder?.(folder)}
                    >
                      Delete folder
                    </button>
                  </div>
                </SettingsRow>
              ))}
            </SettingsSection>

            <SettingsSection title="Nesting">
              {workspaces.map((ws) => (
                <SettingsRow key={ws.id} label={ws.name} description="Place this canvas under a folder or another canvas.">
                  <SettingsSelect
                    ariaLabel={`Parent of ${ws.name}`}
                    value={ws.parentId || ''}
                    onChange={(value) => onMoveItem?.(ws.id, value || null)}
                    options={[
                      { value: '', label: 'Top level' },
                      ...parentChoices(ws.id, workspaces, folders).map((choice) => ({
                        value: choice.id,
                        label: choice.label,
                      })),
                    ]}
                  />
                </SettingsRow>
              ))}
            </SettingsSection>
          </SettingsPage>
        )}

        {section === 'data' && (
          <SettingsPage
            title="Data & backup"
            description="Canvases stay on this device in IndexedDB. Export before clearing browser data."
          >
            <SettingsSection>
              <SettingsRow label="Device name" description="Nearby sessions see this name when you share a canvas.">
                <input
                  value={deviceName}
                  onChange={(e) => onDeviceNameChange?.(e.target.value)}
                  maxLength={32}
                  className="nm-settings-input"
                />
              </SettingsRow>
              <SettingsRow label="Last saved">
                <span className="text-sm text-nm-text">
                  {persistStatus.lastSavedAt
                    ? new Date(persistStatus.lastSavedAt).toLocaleString()
                    : 'Not yet'}
                </span>
              </SettingsRow>
              <SettingsRow label="Storage for this site">
                <span className="text-sm text-nm-text">
                  {estimate ? `${formatBytes(estimate.usage)} of ${formatBytes(estimate.quota)}` : 'Measuring…'}
                </span>
              </SettingsRow>
              <SettingsRow label="Persistent storage">
                <span className="text-sm text-nm-text">
                  {persistStatus.persisted ? 'Requested' : 'Browser default'}
                </span>
              </SettingsRow>
            </SettingsSection>

            {persistStatus.lastError ? (
              <p className="mt-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                {persistStatus.lastError}
              </p>
            ) : null}

            <SettingsSection title="Vault">
              <SettingsRow
                label="Open vault folder"
                description="Desktop Chromium can keep write access across reloads. Other browsers use zip import/export and IndexedDB."
              >
                <button
                  type="button"
                  onClick={() => onOpenVault?.()}
                  className="nm-settings-segmented__btn"
                >
                  Open folder
                </button>
              </SettingsRow>
            </SettingsSection>

            <SettingsSection title="Backup">
              <SettingsRow label="Export" description="Zip of canvases and loaded files.">
                <button
                  type="button"
                  onClick={() => onExportAll?.()}
                  className="nm-settings-segmented__btn"
                >
                  <Download size={15} />
                  Export
                </button>
              </SettingsRow>
              <SettingsRow label="Import" description="Skips canvases that already match by name and contents.">
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="nm-settings-segmented__btn"
                >
                  <Upload size={15} />
                  Import
                </button>
              </SettingsRow>
            </SettingsSection>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/zip,.zip,application/json,.json"
              className="hidden"
              onChange={onImportBackup}
            />
          </SettingsPage>
        )}

        {section === 'help' && (
          <SettingsPage
            title="Help"
            description="First-run guidance for desktop and mobile. Open Terminal and run tutorial for commands."
          >
            <div data-onboarding="settings-help">
              <SettingsSection>
                <SettingsRow label="Replay onboarding on next reload" description={REPLAY_HELP}>
                  <SquishSwitch
                    checked={replayPending}
                    onChange={setReplay}
                    ariaLabel="Replay onboarding on next reload"
                    width={52}
                    height={28}
                    trackColor="var(--nm-border)"
                    trackOnColor="var(--nm-accent)"
                    thumbColor="var(--nm-elevated)"
                    thumbOnColor="var(--nm-accent-ink)"
                  />
                </SettingsRow>
              </SettingsSection>
            </div>
          </SettingsPage>
        )}

        {section === 'danger' && (
          <SettingsPage title="Danger zone" description="Permanent actions. They cannot be undone.">
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-400" />
                <div className="min-w-0">
                  <h4 className="text-sm font-medium text-nm-text">Delete all canvases</h4>
                  <p className="mt-1 text-xs leading-relaxed text-nm-text-muted">
                    Removes every canvas, including the Tutorial board and attached files, and starts a
                    blank canvas. Currently {wipeLabel}.
                  </p>
                </div>
              </div>

              <HoldButton
                className="nm-hold-confirm mt-3"
                size="sm"
                radius={8}
                holdTime={1200}
                resetAfter={0}
                backgroundColor="var(--nm-hover-strong)"
                fillColor="#e11d48"
                textColor="var(--nm-text)"
                fillTextColor="#ffffff"
                doneLabel="Deleted"
                onHold={() => onDeleteAllWorkspaces?.()}
              >
                Hold to delete all canvases
              </HoldButton>
            </div>
          </SettingsPage>
        )}
      </SettingsDialogBody>
    </SettingsDialogFrame>
  );
}