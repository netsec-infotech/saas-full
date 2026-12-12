# Evegah Ops — employee app design

High-fidelity design for the Evegah employee operations app (Android, 390 × 844), aligned with the live product at evegah.cloud: official logo, indigo + green palette, Plus Jakarta Sans, live ride/vehicle ID formats, packages, payment methods and rules.

- **132 screens** across Authentication, Dashboard, New Ride, Retain, Extend, Exchange, Return & Settlement, Battery, Vehicles, Maintenance, Transactions and Profile, plus Overview, User Flows and Developer Handoff boards.
- All people, riders and ride records are invented sample data.

## View it
- **On the live site:** https://evegah.cloud/employee-app-preview (served from `frontend/public/employee-app-preview/`; appears after the frontend is deployed).
- **Local preview:** `node serve.js` then open http://localhost:5178 — every module page shows all its screens; buttons jump between screens.
- **Figma:** see [figma-plugin/README.md](figma-plugin/README.md) — a private plugin that imports every screen into Figma with prototype links and re-themes the component library.

## Layout
| Path | What it is |
|---|---|
| `src/*.src.html` | Screen sources, one file per module. Line 1 is JSON metadata; each screen starts with `@@ id \| code title`. Shorthand macros (`[[f:…]]`, `[[btn:…]]`, `{ic:name}`) are expanded by `build.js`. |
| `root/project/evegah.css` | Base styles and design tokens (CSS variables). |
| `root/project/theme-v2.css` | v2 visual system: indigo cluster panels, energy ring, charge cells, route maps, product hero, floating nav. |
| `root/project/motion.js` | GSAP + Lenis motion layer for the preview (off with reduced motion or `?static`). |
| `assets/`, `vendor/` | Product cut-outs (Mink, Pro) and vendored GSAP / Lenis with licences. |
| `build.js` | Builds one flow file per module plus one file per screen into `root/project/` (design-canvas format) and writes `modules.json`. |
| `gen-pages.js` | Builds the Overview, Flows and Handoff boards and `extra.json`. |
| `index.js` | Writes `root/project/canvas.json` (pages and layout). |
| `preview.js`, `serve.js` | Static local preview in `preview/` (module pages, an All-screens gallery, docs boards) and a tiny server for it. |
| `export-preview.js` | Copies `preview/` into `frontend/public/employee-app-preview/` so the Next.js app serves it. |
| `figma-plugin/` | Figma importer plugin; `build-plugin.js` bundles the preview into `ui.html`. |
| `figma-state.json` | IDs of the variables and components in the Figma file. |

## Rebuild everything
```
node build.js && node gen-pages.js && node index.js && node preview.js && node export-preview.js && node figma-plugin/build-plugin.js
```
Requires Node 18+. No dependencies.
