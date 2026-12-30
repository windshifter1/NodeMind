# Codebase map (start here)

This guide is for **you** reading the repo — not only for AI tools. Open files in the order below when learning how Noded works.

## Run locally

```bash
npm install
npm run dev
```

Product app: **/** (canvas). Developer labs: **/dev** (only when `npm run dev` or `VITE_DEV_WORKSPACE=true`).

## High-level flow

```
main.jsx          → loads global CSS + theme
App.jsx           → routing: / vs /dev
Canvas.jsx        → workspaces, toolbar, dialogs, canvas board
CanvasBoard.jsx   → pan/zoom, nodes, edges, selection
useWorkspaces.js  → all canvas data + localStorage / IndexedDB persistence
```

## Folders

| Path | What it is |
|------|------------|
| [`src/pages/Canvas.jsx`](../src/pages/Canvas.jsx) | Main app screen (large file — shell + logic). |
| [`src/components/canvas/`](../src/components/canvas/) | Nodes, board, dialogs, terminal. |
| [`src/components/shell/`](../src/components/shell/) | Sidebar, `AppChrome`, new-node dock. |
| [`src/ui/`](../src/ui/) | **UnifiedUI** — import chrome primitives from `@/ui`. |
| [`src/dev-workspace/`](../src/dev-workspace/) | **Not shipped** — `/dev` hub and labs. |
| [`src/lib/`](../src/lib/) | Layout engine, math, theme, persistence helpers. |
| [`src/lib/vault/`](../src/lib/vault/) | Markdown vault: YAML frontmatter, FSA folder, IndexedDB mirror, zip export. |
| [`src/hooks/`](../src/hooks/) | Shared React hooks (`useWorkspaces`, etc.). |
| [`docs/`](./) | Human docs (this file, philosophy, versioning). |

## Glossary

| Term in code | Meaning in product |
|--------------|-------------------|
| `workspace` | A saved canvas (name, nodes, edges, settings). |
| `active` | The workspace you are editing now. |
| `node` | A note, math block, or other block on the canvas. |

## Common tasks

| I want to… | Start in… |
|------------|-----------|
| Change toolbar / top bar | [`AppChrome.jsx`](../src/components/shell/AppChrome.jsx), [`Toolbar.jsx`](../src/components/canvas/Toolbar.jsx) |
| Add a dialog | [`SettingsChrome.jsx`](../src/components/settings/SettingsChrome.jsx) or `@/ui` |
| Change auto-layout | [`src/lib/layout/`](../src/lib/layout/) |
| Vault / Markdown notes | [`src/lib/vault/`](../src/lib/vault/), [`markdownNote.js`](../src/lib/markdownNote.js) |
| Canvas layers / search | [`LayerSwitcher.jsx`](../src/ui/components/LayerSwitcher.jsx), [`Canvas.jsx`](../src/pages/Canvas.jsx) |
| Add a dev experiment | [`devManifest.js`](../src/dev-workspace/devManifest.js) |
| Version / build number | [`version.json`](../version.json) via `node scripts/version.mjs` |

## Agents

Automated tools should also read [`AGENTS.md`](../AGENTS.md) and [`docs/PRODUCT-PHILOSOPHY.md`](./PRODUCT-PHILOSOPHY.md).