# Evegah Ops Importer (private Figma plugin)

Imports the aligned Evegah Ops design (132 app screens + overview, flows and handoff boards) into your Figma file, with prototype links. Running your own development plugin is free and does not count against the Figma MCP limit.

## Install (once)
1. Open the **Figma desktop app** (development plugins don't run in the browser).
2. Open the file **Evegah Employee Operations App**.
3. Menu → **Plugins → Development → Import plugin from manifest…** and pick
   `design/evegah-ops-app/figma-plugin/manifest.json`.

## Run
1. Go to the page where the screens should go — e.g. **03–13 · App Screens**. (The Starter plan allows only 3 pages, so the plugin builds on the page you have open.)
2. Menu → **Plugins → Development → Evegah Ops Importer**.
3. Click **1 · Re-theme library to live brand**. This updates the existing colour variables to the live palette and the text styles to Plus Jakarta Sans, so the component library picks up the new look.
4. Leave all modules ticked (or pick some) and click **2 · Import selected screens**. It creates one section per module to the right of/below existing content. Expect a few minutes and about 7,000 layers.
5. Present the prototype: the page gets two flows, **Evegah Ops · from splash** and **Evegah Ops · Home**.

If something fails, the log in the plugin window shows the screen and the error message — copy it into an issue or send it to whoever maintains the plugin.

## What you get
- Each screen is a 390 × 844 frame built from real layers: frames with fills, borders, radii and shadows; editable text in Plus Jakarta Sans (falls back to Inter if the font isn't available); icons as vectors; the official logo as an image.
- Scrolling content areas are clipped and set to scroll vertically in the prototype.
- Buttons and links are connected to their target screens.
- Layers are absolutely positioned (no auto layout) and are not instances of the library components.
- The older Figma drafts of Authentication and Dashboard are left untouched; delete those sections if you no longer need them.

## Rebuild after design changes
From `design/evegah-ops-app`:
```
node build.js && node gen-pages.js && node index.js && node preview.js && node figma-plugin/build-plugin.js
```
Then re-run the plugin (Figma reloads `ui.html` each time it starts).
