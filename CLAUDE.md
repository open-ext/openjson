# OpenJSON - Chrome Extension

Beautiful JSON viewer for the browser. Automatically renders raw JSON as an interactive tree.

## Architecture

- `src/content/index.ts` — Entry point. Detects JSON pages and replaces DOM with viewer.
- `src/content/renderer.ts` — Recursive JSON tree renderer with collapse/expand, search, copy.
- `src/content/styles.css` — All styles (inlined by Vite into content.js).
- `src/popup/popup.ts` — Extension popup with settings (theme, expand depth, font size).
- `src/shared/types.ts` — Shared TypeScript types.
- `src/shared/storage.ts` — Chrome storage helpers.

## Build

```bash
npm install
npm run build
```

Output goes to `dist/`. Load as unpacked extension from `dist/`.

## Key Design Decisions

- **No external JSON parser** — uses native `JSON.parse`.
- **IIFE content script** — CSS inlined by Vite, single `content.js` file.
- **Guard against false positives** — multiple detection layers (content-type, URL hints, body structure).
- **Performance** — large JSON (>500KB) shows a warning with opt-in render.

## Features

- Collapse/expand tree nodes (default: 2 levels)
- Syntax highlighting (strings green, numbers blue, booleans orange, null gray italic, keys purple)
- Copy value on hover
- Copy JSON path on hover
- Search with ↑↓ navigation
- Collapse All / Expand All
- Raw JSON toggle
- Dark/light/auto theme
- Size info (key count + KB)
- URL bar with copy
