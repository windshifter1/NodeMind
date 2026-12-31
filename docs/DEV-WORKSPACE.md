# Developer workspace (`/dev`)

Personal dashboard for **experiments only**. It does **not** ship in production builds.

## Enable

- **`npm run dev`** — always on.
- **Production preview with labs:** `VITE_DEV_WORKSPACE=true npm run build` then preview (not used for public deploy).

## Routes

| URL | Page |
|-----|------|
| `/dev` | Hub listing labs (`devManifest.js`) |
| `/dev/labs/edge-organise` | Compare legacy organise vs shipping edge-aware vs node-spread |
| `/dev/labs/colours` | Edit the current light and dark part colours |

## Add a lab

1. Create a component under `src/dev-workspace/labs/`.
2. Register it in [`devManifest.js`](../src/dev-workspace/devManifest.js).
3. Route in [`DevWorkspaceApp.jsx`](../src/dev-workspace/DevWorkspaceApp.jsx).

## Rules

- Product code (`src/pages`, `src/components`, `src/lib`) must **not** import from `src/dev-workspace/`.
- Labs may import `Canvas` and pass **props only** — do not fork layout engine into dev folders.
- Use `dev-workspace.css` styling — do not mimic shipped Noded chrome for the hub shell (dark dev banner is intentional).