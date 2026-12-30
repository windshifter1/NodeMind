# UnifiedUI (`src/ui`)

One import surface for Noded chrome: **`import { ToolbarButton, IconButton, BottomSheet, DialogFrame, useLayoutMode } from '@/ui'`**

## Design rule

**Desktop Gen II is the visual reference** on all screen sizes. Mobile uses the same `--nm-*` tokens and matte elevated surfaces (`--nm-elevated`, `--nm-border`, `--nm-shadow`) — not a separate liquid-glass skin.

## Components

| Export | Use for |
|--------|---------|
| `ToolbarButton` | Desktop top bar tools |
| `IconButton` | Mobile chrome orbs and dock tools |
| `BottomSheet` | Mobile “Tools” / overflow menus |
| `CanvasSearchField` | Push sidebar canvas search |
| `DialogFrame`, `DialogBody`, … | Settings and dialog panels |
| `useLayoutMode` | `'wide' \| 'narrow'` in `AppChrome` |
| `LayerSwitcher` | Nodes / Draw segmented control on the canvas |

Implementation files live under `src/ui/components/`. Dialog markup source: `DialogChrome.jsx`.

## Shell entry point

[`AppChrome.jsx`](../src/components/shell/AppChrome.jsx) chooses wide (top bar + `Toolbar`) vs narrow (`MobileChrome`) using `useLayoutMode`.

## Adding a control

1. Prefer an existing primitive (`ToolbarButton` / `IconButton`).
2. Use classes from `gen-ii.css` / `tokens.css` — do not add new hex colours in chrome.
3. Document the pattern here if it is reusable.

See [`PRODUCT-PHILOSOPHY.md`](./PRODUCT-PHILOSOPHY.md).