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
| Surfaces | Page `#EFEFF0`, elevated `#F9F9FA` — avoid pure `#ffffff` for large panels |
| Accent | `--nm-accent` (cool violet); semantic red/amber/green only when needed |
| Type | UI body font + JetBrains Mono for terminal |
| Radius | ~6–10px on chrome and dialogs |
| Icons | ~16–18px, 1.75 stroke |
| Motion | ~240ms `cubic-bezier(0.32, 0.72, 0, 1)` for drawers and keyboard-synced chrome |
| Canvas | Dot grid; empty canvas stays blank |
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
| Top bar (wide) / bottom workflow (narrow) | Draw, organise, share, save, terminal, zoom |
| Canvas | Graph only |
| Bottom-right + (wide) | New node |

---

## Dialogs

Settings, node edit, share, terminal, pickers: shared dialog tokens (`--nm-overlay`, `--nm-panel`, `--nm-border`). Add menus by copying an existing dialog pattern.

---

## Developer workspace (not shipped)

Experiments and WIP live under **`/dev`** in local builds only. See [`DEV-WORKSPACE.md`](./DEV-WORKSPACE.md). Do not link `/dev` from user-facing deploy docs.

---

## History log

### 2026-12 — Cleanup, UnifiedUI, dev workspace

- Removed static mockup routes (`/mockup1`–`8`, `/dev1`).
- Edge organise experiments moved to `/dev/labs/edge-organise`.
- Introduced `src/ui/` (UnifiedUI) and `AppChrome` single chrome entry.
- This file replaces `GEN-II-REBRAND-PLAN.md`.

### 2026-11-16 — Canvas noun, Gen II tokens

Light default surfaces; bottom-right + for new node.

### 2026-11-15 — Shell layout

Sidebar + top bar split; mobile drawer for canvases.