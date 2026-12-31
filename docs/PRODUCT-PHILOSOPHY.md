# Noded — product philosophy

Human-readable product direction for chrome, layout, and brand. For **where code lives**, start with [`CODEBASE.md`](./CODEBASE.md). For **UI components**, see [`UNIFIED-UI.md`](./UNIFIED-UI.md).

Public name: **Noded**. Repo and storage keys may still say `nodemind`. Integration branch: **`dev`**.

---

## North star

Noded is a **local graph for thinking**. One visual grammar inspired by Linear / Notion: calm chrome, the canvas is the hero.

**The canvas is the product.** Chrome is a quiet frame. Colour is a signal on nodes, not decoration in chrome.

---

## Visual grammar (desktop reference)

| Topic | Rule |
|-------|------|
| Surfaces | Sage sidebar and node headers, mist canvas, slightly lighter node bodies, pine text, and a faint grid. |
| Accent | `--nm-accent` (`#365143` in light) only on the active canvas row, layer switch, plus button, selected nodes, and live connectors |
| Type | UI body font + JetBrains Mono for terminal and markdown source |
| Radius | ~6–10px on chrome; notes use a squircle (`--nm-radius-node`) |
| Icons | ~16–18px, 1.75 stroke |
| Motion | ~240ms `cubic-bezier(0.32, 0.72, 0, 1)` for drawers and keyboard-synced chrome |
| Canvas | Pan-synced shape grid; empty canvas stays the 60% field |
| Product noun | **Canvas** / **Canvases** in UI (code may say `workspace`) |

**UnifiedUI** implements this grammar. Narrow viewports use the **same tokens** with reflow (see UNIFIED-UI.md). The old liquid-glass mobile stack has been removed.

---

## Shell layout

```
┌─────────────┬──────────────────────────────────────┐
│ Sidebar     │ Top bar: canvas name + workflow tools │
│ canvases    │──────────────────────────────────────│
│ settings    │              Canvas                  │
│             │                            [ + ]     │
└─────────────┴──────────────────────────────────────┘
```

| Region | Owns |
|--------|------|
| Left sidebar | Canvas list, new canvas, Settings |
| Top bar (wide) / bottom workflow (narrow) | Layer tools, organise, search, share, export, terminal, zoom |
| Canvas | Graph, notes, and draw strokes |
| Bottom-right (wide) | New node; Nodes / Draw layer switcher |

---

## Dialogs

Settings, node edit, share, terminal, pickers: shared dialog tokens (`--nm-overlay`, `--nm-panel`, `--nm-border`). Add menus by copying an existing dialog pattern.

---

## Developer workspace (not shipped)

Experiments and WIP live under **`/dev`** in local builds only. See [`DEV-WORKSPACE.md`](./DEV-WORKSPACE.md). Do not link `/dev` from user-facing deploy docs.

---

## History log

### 2026-12-30 — Parchment canvas and vault notes

- Recoloured chrome to the 60-30-10 parchment palette, with a derived dark companion.
- Notes are Markdown (KaTeX) cards; vault folders store `.md` + `canvas.yaml`.
- Draw vs Nodes layers, origin flags, edge draw animation, and F-to-maximise.

### 2026-12 — Cleanup, UnifiedUI, dev workspace

- Removed static mockup routes (`/mockup1`–`8`, `/dev1`).
- Edge organise experiments moved to `/dev/labs/edge-organise`.
- Introduced `src/ui/` (UnifiedUI) and `AppChrome` single chrome entry.
- This file replaces `GEN-II-REBRAND-PLAN.md`.

### 2026-11-16 — Canvas noun, Gen II tokens

Light default surfaces; bottom-right + for new node.

### 2026-11-15 — Shell layout

Sidebar + top bar split; mobile drawer for canvases.